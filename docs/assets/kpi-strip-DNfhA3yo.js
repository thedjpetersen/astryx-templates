var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * KPI Strip — four headline numbers for the top of any dashboard, each with its
 * trend, its change, and whether that change is good news.
 *
 * Anatomy: range and comparison controls | four metric cells that act as tabs |
 * the chosen metric drawn against the comparison period, with a readout that
 * follows the pointer or arrow keys.
 *
 * Every number comes from one daily series per metric, so changing the range or
 * the comparison recomputes totals, changes, sparklines, and the chart. Refunds
 * are marked lower-is-better, so a fall reads as good.
 *
 * Responsive contract: sized by its container, not the viewport.
 * - >=720px: four cells in a row.
 * - <720px: cells two by two; controls stack full width.
 *
 * Fixture policy: 500 fixed days ending June 30, 2026. No clocks, randomness, or
 * network assets. To reuse it, replace METRICS and \`daily\`.
 */

import {useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';

// ============= DATA =============

type MetricId = 'revenue' | 'orders' | 'conversion' | 'refunds';

interface Metric {
  id: MetricId;
  label: string;
  /** Whether a period is the sum or the average of its days. */
  roll: 'sum' | 'mean';
  goodWhen: 'up' | 'down';
  format: (value: number) => string;
}

function compact(value: number): string {
  if (value >= 1_000_000) return \`\${(value / 1_000_000).toFixed(2)}M\`;
  if (value >= 100_000) return \`\${Math.round(value / 1000)}K\`;
  if (value >= 10_000) return \`\${(value / 1000).toFixed(1)}K\`;
  return Math.round(value).toLocaleString('en-US');
}

const METRICS: Metric[] = [
  {id: 'revenue', label: 'Revenue', roll: 'sum', goodWhen: 'up', format: value => \`$\${compact(value)}\`},
  {id: 'orders', label: 'Orders', roll: 'sum', goodWhen: 'up', format: compact},
  {id: 'conversion', label: 'Conversion', roll: 'mean', goodWhen: 'up', format: value => \`\${value.toFixed(2)}%\`},
  {id: 'refunds', label: 'Refund rate', roll: 'mean', goodWhen: 'down', format: value => \`\${value.toFixed(2)}%\`},
];

const DAY_COUNT = 500;
const LAST_DAY = Date.UTC(2026, 5, 30);

function noise(index: number, salt: number): number {
  const raw = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw) - 0.5;
}
const daily: Record<MetricId, number[]> = {revenue: [], orders: [], conversion: [], refunds: []};
for (let i = 0; i < DAY_COUNT; i++) {
  const progress = i / DAY_COUNT;
  const weekday = new Date(LAST_DAY - (DAY_COUNT - 1 - i) * 86_400_000).getUTCDay();
  const week = [1.12, 0.9, 0.92, 0.95, 1, 1.13, 1.18][weekday];
  const season = 1 + 0.05 * Math.sin((i - 478) / 21);
  const orders = (186 + 96 * progress) * week * season * (1 + noise(i, 1) * 0.12);
  daily.orders.push(Math.round(orders));
  daily.revenue.push(orders * (68 + 7 * progress + noise(i, 2) * 5));
  daily.conversion.push(3.32 - 0.24 * progress ** 3 + noise(i, 3) * 0.24 + 0.06 * Math.sin(i / 17));
  daily.refunds.push(2.35 - 0.62 * progress + noise(i, 4) * 0.36 + 0.08 * Math.sin(i / 13));
}

/** Whole weeks, so weekends line up with weekends in the comparison. */
const RANGES = [
  {id: '7', days: 7, bin: 1, label: '7 days'},
  {id: '28', days: 28, bin: 1, label: '4 weeks'},
  {id: '84', days: 84, bin: 7, label: '12 weeks'},
];
type Range = (typeof RANGES)[number];

const COMPARISONS = [
  {value: 'before', label: 'Previous period'},
  {value: 'year', label: 'Same time last year'},
];

function roll(values: number[], how: Metric['roll']): number {
  const sum = values.reduce((a, b) => a + b, 0);
  return how === 'sum' ? sum : sum / values.length;
}
interface Reading {
  now: number;
  before: number;
  /** Change against the comparison, as a share. */
  change: number;
  points: number[];
  pointsBefore: number[];
}
function read(metric: Metric, range: Range, comparison: string): Reading {
  const series = daily[metric.id];
  const shift = comparison === 'year' ? 364 : range.days;
  const slice = (offset: number) => series.slice(DAY_COUNT - offset - range.days, DAY_COUNT - offset);
  const bins = (days: number[]) =>
    Array.from({length: range.days / range.bin}, (_, i) => roll(days.slice(i * range.bin, (i + 1) * range.bin), metric.roll));
  const now = roll(slice(0), metric.roll);
  const before = roll(slice(shift), metric.roll);
  return {now, before, change: now / before - 1, points: bins(slice(0)), pointsBefore: bins(slice(shift))};
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dateLabel(daysAgo: number): string {
  const date = new Date(LAST_DAY - daysAgo * 86_400_000);
  return \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\`;
}
function binLabel(range: Range, index: number, shift = 0): string {
  const end = range.days - 1 - index * range.bin + shift;
  const first = dateLabel(end);
  if (range.bin === 1) return first;
  return \`\${first} to \${dateLabel(end - range.bin + 1)}\`;
}

// ============= STYLES =============

const SLIM = '@container (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--ks-line': 'light-dark(#3B5BDB, #8DA6FF)',
  '--ks-before': 'light-dark(#A8B3C2, #5D636D)',
  '--ks-good': 'light-dark(#12703A, #6BDB98)',
  '--ks-good-soft': 'light-dark(#DDF3E4, #1B3626)',
  '--ks-bad': 'light-dark(#B3261E, #FF9C93)',
  '--ks-bad-soft': 'light-dark(#FCE3E0, #46201D)',
} as CSSProperties;

const s = stylex.create({
  root: {
    containerType: 'inline-size',
    width: '100%',
    boxSizing: 'border-box',
    padding: 'var(--spacing-4)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  strip: {maxWidth: 1200, marginInline: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  controls: {
    display: 'flex',
    flexDirection: {default: 'row', [SLIM]: 'column'},
    alignItems: {default: 'center', [SLIM]: 'stretch'},
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
  },
  range: {width: {default: 300, [SLIM]: '100%'}},
  compare: {width: {default: 208, [SLIM]: '100%'}},
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  cells: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [SLIM]: 'repeat(2, minmax(0, 1fr))'},
    gap: 1,
    backgroundColor: 'var(--color-border)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  cell: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    minWidth: 0,
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [SLIM]: 'var(--spacing-3)'},
    borderWidth: 0,
    backgroundColor: 'var(--color-background-card)',
    backgroundImage: {
      default: 'none',
      ':hover': {default: 'none', [HOVER]: 'linear-gradient(var(--color-overlay-hover), var(--color-overlay-hover))'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  marker: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    height: 3,
    backgroundColor: 'var(--ks-line)',
    transform: 'scaleX(0)',
    transitionProperty: 'transform',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  markerOn: {transform: 'scaleX(1)'},
  label: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', fontWeight: 500},
  labelOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  figures: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 'var(--spacing-2)', rowGap: 2, marginBlockStart: 2},
  value: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [SLIM]: 26},
    lineHeight: {default: '38px', [SLIM]: '34px'},
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  change: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    height: 22,
    paddingInlineStart: 6,
    paddingInlineEnd: 8,
    borderRadius: 'var(--radius-full)',
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  good: {backgroundColor: 'var(--ks-good-soft)', color: 'var(--ks-good)'},
  bad: {backgroundColor: 'var(--ks-bad-soft)', color: 'var(--ks-bad)'},
  flat: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  arrow: {width: 10, height: 10},
  arrowDown: {transform: 'rotate(180deg)'},
  spark: {display: 'block', width: '100%', height: 36, marginBlockStart: 'var(--spacing-3)', overflow: 'visible'},
  line: {fill: 'none', stroke: 'var(--ks-before)', strokeWidth: 1.75, vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round', strokeLinecap: 'round'},
  lineOn: {stroke: 'var(--ks-line)', strokeWidth: 2},
  lineBefore: {strokeDasharray: '3 4', strokeWidth: 1.5},

  // ---- detail ----
  detail: {padding: {default: 'var(--spacing-5)', [SLIM]: 'var(--spacing-4)'}},
  readout: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-5)',
    rowGap: 2,
    minHeight: {default: 24, [SLIM]: 46},
    fontSize: 14,
    lineHeight: '22px',
    fontVariantNumeric: 'tabular-nums',
  },
  key: {display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)', whiteSpace: 'nowrap'},
  keyLine: {width: 16, height: 2, borderRadius: 1, backgroundColor: 'var(--ks-line)'},
  keyBefore: {backgroundColor: 'transparent', backgroundImage: 'repeating-linear-gradient(90deg, var(--ks-before) 0 4px, transparent 4px 7px)'},
  keyValue: {fontWeight: 600},
  muted: {color: 'var(--color-text-secondary)'},
  plot: {
    position: 'relative',
    height: {default: 220, [SLIM]: 180},
    marginBlockStart: 'var(--spacing-4)',
    marginInlineStart: 52,
    touchAction: 'pan-y',
    cursor: 'crosshair',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  plotSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  grid: {stroke: 'var(--color-border)', strokeWidth: 1, vectorEffect: 'non-scaling-stroke'},
  tick: {
    position: 'absolute',
    insetInlineStart: -52,
    width: 44,
    transform: 'translateY(-50%)',
    textAlign: 'end',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  cursor: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-text-secondary)', pointerEvents: 'none'},
  dot: {
    position: 'absolute',
    width: 10,
    height: 10,
    marginInlineStart: -5,
    marginBlockStart: -5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ks-line)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
    pointerEvents: 'none',
  },
  dotBefore: {backgroundColor: 'var(--ks-before)'},
  dates: {
    display: 'flex',
    justifyContent: 'space-between',
    marginInlineStart: 52,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
});

// ============= PARTS =============

function pathOf(points: number[], low: number, high: number, height: number): string {
  return points
    .map((value, i) => {
      const x = (i / (points.length - 1)) * 100;
      const y = height - ((value - low) / (high - low)) * height;
      return \`\${i === 0 ? 'M' : 'L'}\${x.toFixed(2)} \${y.toFixed(2)}\`;
    })
    .join('');
}

function Change({metric, change}: {metric: Metric; change: number}) {
  const isFlat = Math.abs(change) < 0.0005;
  const isUp = change > 0;
  const isGood = isUp === (metric.goodWhen === 'up');
  const words = isFlat ? 'no change' : \`\${isUp ? 'up' : 'down'} \${Math.abs(change * 100).toFixed(1)} percent\`;
  return (
    <span aria-label={words} {...stylex.props(s.change, isFlat ? s.flat : isGood ? s.good : s.bad)}>
      {!isFlat && (
        <svg viewBox="0 0 10 10" aria-hidden="true" {...stylex.props(s.arrow, !isUp && s.arrowDown)}>
          <path d="M5 8.5v-7M2 4.5l3-3 3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {Math.abs(change * 100).toFixed(1)}%
    </span>
  );
}

interface CellProps {
  metric: Metric;
  reading: Reading;
  isOn: boolean;
  panelId: string;
  onPick: () => void;
  onStep: (step: number) => void;
}

function MetricCell({metric, reading, isOn, panelId, onPick, onStep}: CellProps) {
  const low = Math.min(...reading.points);
  const high = Math.max(...reading.points);
  return (
    <button
      type="button"
      role="tab"
      id={\`\${panelId}-\${metric.id}\`}
      aria-selected={isOn}
      aria-controls={panelId}
      tabIndex={isOn ? 0 : -1}
      onClick={onPick}
      onKeyDown={event => {
        if (event.key === 'ArrowRight') onStep(1);
        if (event.key === 'ArrowLeft') onStep(-1);
      }}
      {...stylex.props(s.cell)}>
      <span aria-hidden="true" {...stylex.props(s.marker, isOn && s.markerOn)} />
      <span {...stylex.props(s.label, isOn && s.labelOn)}>{metric.label}</span>
      <span {...stylex.props(s.figures)}>
        <span {...stylex.props(s.value)}>{metric.format(reading.now)}</span>
        <Change metric={metric} change={reading.change} />
      </span>
      <svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.spark)}>
        <path d={pathOf(reading.points, low, high, 36)} {...stylex.props(s.line, isOn && s.lineOn)} />
      </svg>
    </button>
  );
}

/** A round step that gives about three grid lines. */
function niceTicks(low: number, high: number): number[] {
  const rough = (high - low) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * power >= rough) ?? 10) * power;
  const ticks: number[] = [];
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  for (let i = first; i <= last; i++) ticks.push(i * step);
  return ticks;
}
function tickLabel(metric: Metric, value: number, step: number): string {
  if (metric.roll === 'mean') return \`\${value.toFixed(Math.round(step * 100) % 10 === 0 ? 1 : 2)}%\`;
  const short = value >= 1000 ? \`\${(value / 1000).toFixed(step % 1000 === 0 ? 0 : 1)}K\` : String(Math.round(value));
  return metric.id === 'revenue' ? \`$\${short}\` : short;
}

interface DetailProps {
  metric: Metric;
  reading: Reading;
  range: Range;
  comparison: string;
}

function Comparison({metric, reading, range, comparison}: DetailProps) {
  const [active, setActive] = useState<number | null>(null);
  const count = reading.points.length;
  const all = [...reading.points, ...reading.pointsBefore];
  const ticks = niceTicks(Math.min(...all), Math.max(...all));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const step = ticks[1] - ticks[0];
  const top = (value: number) => \`\${100 - ((value - low) / (high - low)) * 100}%\`;
  const index = active === null ? null : Math.min(active, count - 1);
  const shift = comparison === 'year' ? 364 : range.days;

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    setActive(Math.min(count - 1, Math.max(0, Math.round(share * (count - 1)))));
  };
  const step1 = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setActive(current => Math.min(count - 1, Math.max(0, (current ?? count - 1) + move)));
  };

  return (
    <>
      <div {...stylex.props(s.readout)}>
        <span {...stylex.props(s.key)}>
          <span aria-hidden="true" {...stylex.props(s.keyLine)} />
          <span {...stylex.props(s.muted)}>{index === null ? \`Last \${range.label}\` : binLabel(range, index)}</span>
          <span {...stylex.props(s.keyValue)}>{metric.format(index === null ? reading.now : reading.points[index])}</span>
        </span>
        <span {...stylex.props(s.key)}>
          <span aria-hidden="true" {...stylex.props(s.keyLine, s.keyBefore)} />
          <span {...stylex.props(s.muted)}>
            {index === null
              ? comparison === 'year'
                ? 'Same time last year'
                : \`\${range.label} before\`
              : binLabel(range, index, shift)}
          </span>
          <span {...stylex.props(s.keyValue)}>{metric.format(index === null ? reading.before : reading.pointsBefore[index])}</span>
        </span>
      </div>
      <div
        role="group"
        tabIndex={0}
        aria-label={\`\${metric.label} by \${range.bin === 1 ? 'day' : \`\${range.bin} days\`}. Use the arrow keys to read each point.\`}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={step1}
        {...stylex.props(s.plot)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.plotSvg)}>
          {ticks.map(value => {
            const y = 100 - ((value - low) / (high - low)) * 100;
            return <line key={value} x1="0" x2="100" y1={y} y2={y} {...stylex.props(s.grid)} />;
          })}
          <path d={pathOf(reading.pointsBefore, low, high, 100)} {...stylex.props(s.line, s.lineBefore)} />
          <path d={pathOf(reading.points, low, high, 100)} {...stylex.props(s.line, s.lineOn)} />
        </svg>
        {ticks.map(value => (
          <span key={value} aria-hidden="true" style={{top: top(value)}} {...stylex.props(s.tick)}>
            {tickLabel(metric, value, step)}
          </span>
        ))}
        {index !== null && (
          <>
            <span style={{left: \`\${(index / (count - 1)) * 100}%\`}} {...stylex.props(s.cursor)} />
            <span
              style={{left: \`\${(index / (count - 1)) * 100}%\`, top: top(reading.pointsBefore[index])}}
              {...stylex.props(s.dot, s.dotBefore)}
            />
            <span style={{left: \`\${(index / (count - 1)) * 100}%\`, top: top(reading.points[index])}} {...stylex.props(s.dot)} />
          </>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.dates)}>
        <span>{dateLabel(range.days - 1)}</span>
        <span>{dateLabel(Math.floor(range.days / 2))}</span>
        <span>{dateLabel(0)}</span>
      </div>
    </>
  );
}

// ============= BLOCK =============

export default function KpiStrip() {
  const id = useId();
  const [rangeId, setRangeId] = useState('28');
  const [comparison, setComparison] = useState('before');
  const [metricId, setMetricId] = useState<MetricId>('revenue');

  const range = RANGES.find(item => item.id === rangeId) ?? RANGES[1];
  const readings = METRICS.map(metric => ({metric, reading: read(metric, range, comparison)}));
  const chosen = readings.find(item => item.metric.id === metricId) ?? readings[0];
  const panelId = \`\${id}-detail\`;

  const stepTo = (from: number, step: number) => {
    const next = METRICS[(from + step + METRICS.length) % METRICS.length];
    setMetricId(next.id);
    document.getElementById(\`\${panelId}-\${next.id}\`)?.focus();
  };

  return (
    <section aria-label="Key numbers" {...stylex.props(s.root)} style={brandVars}>
      <div {...stylex.props(s.strip)}>
        <div {...stylex.props(s.controls)}>
          <div {...stylex.props(s.range)}>
            <SegmentedControl value={rangeId} onChange={setRangeId} label="Range" layout="fill">
              {RANGES.map(item => (
                <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
              ))}
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.compare)}>
            <Selector label="Compare with" isLabelHidden width="100%" value={comparison} onChange={setComparison} options={COMPARISONS} />
          </div>
        </div>

        <div {...stylex.props(s.panel)}>
          <div role="tablist" aria-label="Metric" {...stylex.props(s.cells)}>
            {readings.map(({metric, reading}, index) => (
              <MetricCell
                key={metric.id}
                metric={metric}
                reading={reading}
                isOn={metric.id === metricId}
                panelId={panelId}
                onPick={() => setMetricId(metric.id)}
                onStep={step => stepTo(index, step)}
              />
            ))}
          </div>
          <div role="tabpanel" id={panelId} aria-labelledby={\`\${panelId}-\${metricId}\`} {...stylex.props(s.detail)}>
            <Comparison key={\`\${metricId}\${rangeId}\`} metric={chosen.metric} reading={chosen.reading} range={range} comparison={comparison} />
          </div>
        </div>
      </div>
    </section>
  );
}
`;export{e as default};