// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * KPI Strip — a few numbers on one surface, each with its last twelve weeks.
 * Pointing at any trend (or using the arrow keys on it) reads every metric at
 * that same week, so the numbers can be compared at one moment.
 *
 * Layout follows the block's own width, not the screen: side by side from
 * 560px, stacked with the trend beside the number below that. Pass `metrics`
 * and `periods` to use your own data; each series is oldest first.
 */

import {
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {ArrowDownIcon, ArrowUpIcon} from 'lucide-react';

export interface KpiMetric {
  label: string;
  /** One value per period, oldest first. */
  values: number[];
  /** Printed around the value, such as `$` and `K`. */
  prefix?: string;
  suffix?: string;
  /** Which way is good news. */
  better: 'up' | 'down';
}

const PERIODS = [
  'Apr 20', 'Apr 27', 'May 4', 'May 11', 'May 18', 'May 25',
  'Jun 1', 'Jun 8', 'Jun 15', 'Jun 22', 'Jun 29', 'Jul 6',
];

const METRICS: KpiMetric[] = [
  {
    label: 'Pipeline',
    values: [298, 305, 322, 318, 331, 347, 342, 360, 374, 369, 381, 428],
    prefix: '$',
    suffix: 'K',
    better: 'up',
  },
  {
    label: 'Open tickets',
    values: [141, 148, 139, 152, 160, 158, 171, 166, 175, 189, 193, 184],
    better: 'down',
  },
  {
    label: 'Late replies',
    values: [12, 9, 11, 8, 6, 7, 5, 4, 6, 3, 4, 7],
    better: 'down',
  },
];

const PALETTE = {
  '--kpi-line': 'light-dark(#2F6BDE, #82B1FF)',
  '--kpi-good': 'light-dark(#0E7038, #74D79B)',
  '--kpi-bad': 'light-dark(#B3261E, #FF9A8F)',
} as CSSProperties;

const WIDE = '@container (min-width: 560px)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {containerType: 'inline-size', width: '100%'},
  strip: {
    display: 'grid',
    gridAutoFlow: {default: 'row', [WIDE]: 'column'},
    gridAutoColumns: 'minmax(0, 1fr)',
  },
  cell: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 44%', [WIDE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderWidth: 0,
    borderTopWidth: {default: 1, ':first-child': 0, [WIDE]: 0},
    borderInlineStartWidth: {default: 0, [WIDE]: {default: 1, ':first-child': 0}},
  },
  value: {
    display: 'flex',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-2)',
    marginBlockStart: 2,
    color: 'var(--color-text-primary)',
    fontSize: 28,
    lineHeight: '34px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  change: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    fontSize: 13,
    lineHeight: '20px',
    letterSpacing: 'normal',
  },
  good: {color: 'var(--kpi-good)'},
  bad: {color: 'var(--kpi-bad)'},
  flat: {color: 'var(--color-text-secondary)'},
  plot: {
    position: 'relative',
    height: 44,
    borderRadius: 6,
    cursor: 'crosshair',
    touchAction: 'pan-y',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  svg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  guide: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  dot: {
    position: 'absolute',
    width: 9,
    height: 9,
    marginInlineStart: -4.5,
    marginBlockStart: -4.5,
    borderRadius: 5,
    backgroundColor: 'var(--kpi-line)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
  },
});

const HEIGHT = 44;

/** Heights in pixels from the top, with room for the line and the dot. */
function heightsOf(values: number[]): number[] {
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  return values.map(value => 6 + (1 - (value - low) / span) * (HEIGHT - 12));
}

function Trend({metric, periods, at, isScrubbing, onScrub}: {
  metric: KpiMetric;
  periods: string[];
  at: number;
  isScrubbing: boolean;
  onScrub: (index: number | null) => void;
}) {
  const last = metric.values.length - 1;
  const heights = heightsOf(metric.values);
  const line = heights.map((y, i) => `${i === 0 ? 'M' : 'L'}${(i / last) * 100} ${y}`).join('');
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    onScrub(Math.max(0, Math.min(last, Math.round(share * last))));
  };
  const key = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) return;
    event.preventDefault();
    onScrub(Math.max(0, Math.min(last, at + step)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`${metric.label} by week`}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={at}
      aria-valuetext={`${periods[at]}, ${printed(metric, at)}`}
      onPointerDown={move}
      onPointerMove={move}
      onPointerLeave={() => onScrub(null)}
      onKeyDown={key}
      onBlur={() => onScrub(null)}
      {...stylex.props(s.plot)}>
      <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.svg)}>
        <path d={`${line}V${HEIGHT}H0Z`} fill="var(--kpi-line)" fillOpacity="0.1" />
        <path
          d={line}
          fill="none"
          stroke="var(--kpi-line)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {isScrubbing && <span style={{left: `${(at / last) * 100}%`}} {...stylex.props(s.guide)} />}
      <span style={{left: `${(at / last) * 100}%`, top: heights[at]}} {...stylex.props(s.dot)} />
    </div>
  );
}

function printed(metric: KpiMetric, at: number): string {
  return `${metric.prefix ?? ''}${metric.values[at].toLocaleString('en-US')}${metric.suffix ?? ''}`;
}

/** Change on the week before, as a percentage or null for the first week. */
function changeAt(metric: KpiMetric, at: number): number | null {
  if (at === 0 || metric.values[at - 1] === 0) return null;
  return Math.round((metric.values[at] / metric.values[at - 1] - 1) * 100);
}

export default function KpiStrip({metrics = METRICS, periods = PERIODS}: {
  metrics?: KpiMetric[];
  periods?: string[];
}) {
  const [scrub, setScrub] = useState<number | null>(null);
  const at = scrub ?? periods.length - 1;
  return (
    <div style={PALETTE} {...stylex.props(s.root)}>
      <Card padding={0}>
        <div {...stylex.props(s.strip)}>
          {metrics.map(metric => {
            const change = changeAt(metric, at);
            const isUp = (change ?? 0) > 0;
            const isFlat = change === 0;
            const isGood = isUp === (metric.better === 'up');
            return (
              <div key={metric.label} {...stylex.props(s.cell)}>
                <div>
                  <Text type="supporting" color="secondary">
                    {scrub == null ? metric.label : `${metric.label}, ${periods[at]}`}
                  </Text>
                  <div {...stylex.props(s.value)}>
                    {printed(metric, at)}
                    {change != null && (
                      <span {...stylex.props(s.change, isFlat ? s.flat : isGood ? s.good : s.bad)}>
                        {!isFlat && <Icon icon={isUp ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" />}
                        {Math.abs(change)}%
                      </span>
                    )}
                  </div>
                </div>
                <Trend metric={metric} periods={periods} at={at} isScrubbing={scrub != null} onScrub={setScrub} />
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
