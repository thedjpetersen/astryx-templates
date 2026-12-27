var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Attribution Sankey with What-If — move the weekly ad budget between channels
 * and watch visits, entry pages, and purchases re-flow.
 *
 * Frame: LayoutHeader (mark, title, reset) | LayoutContent: headline numbers,
 * Sankey, response curves | LayoutPanel end 340: budget sliders.
 *
 * One model drives everything. Spend goes in, a channel × entry × outcome
 * tensor comes out, and every number, ribbon, and curve is a sum over it. That
 * is why tracing "Bought" can show the exact slice of each ribbon that ends in
 * a purchase. The curve dots can be dragged and set the same budget as the
 * sliders.
 *
 * Responsive contract:
 * - >=1080px: diagram and curves left, budget panel docked right.
 * - <1080px: one column, budget between the diagram and the curves.
 * - <=640px: node labels move from the gutters onto the ribbons (on a plate),
 *   headline numbers go two-up, curves go two-up. Nothing pans sideways.
 *
 * Container policy: bordered panels for the diagram and curves; rows inside.
 *
 * Fixture policy: fixed response curves, landing mix, and conversion rates.
 * No clocks or randomness; requestAnimationFrame only eases between states.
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
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {RotateCcwIcon, SparklesIcon} from 'lucide-react';

// ============= MODEL =============

interface Channel {
  id: string;
  label: string;
  /** Baseline weekly spend, thousands of dollars. */
  spend: number;
  /** Weekly visits the channel could reach with unlimited spend. */
  ceiling: number;
  /** Spend at which it reaches half of that. */
  half: number;
  /** Share of visits landing on each entry page. */
  mix: [number, number, number, number];
  /** Multiplier on purchase and cart rates. */
  intent: number;
}

const MAX_SPEND = 40;

const CHANNELS: Channel[] = [
  {id: 'search', label: 'Paid search', spend: 18, ceiling: 42000, half: 20, mix: [0.56, 0.16, 0.1, 0.18], intent: 1.3},
  {id: 'social', label: 'Paid social', spend: 22, ceiling: 52000, half: 26, mix: [0.22, 0.3, 0.2, 0.28], intent: 0.65},
  {id: 'video', label: 'Video', spend: 10, ceiling: 30000, half: 24, mix: [0.12, 0.52, 0.32, 0.04], intent: 0.5},
  {id: 'retargeting', label: 'Retargeting', spend: 6, ceiling: 16000, half: 7, mix: [0.62, 0.06, 0.02, 0.3], intent: 1.9},
  {id: 'email', label: 'Email', spend: 4, ceiling: 15000, half: 3.5, mix: [0.24, 0.08, 0.26, 0.42], intent: 1.7},
  // Nobody pays for direct visits, but they rise and fall with social and video.
  {id: 'direct', label: 'Direct', spend: 0, ceiling: 0, half: 1, mix: [0.3, 0.52, 0.1, 0.08], intent: 1.5},
];
const PAID = CHANNELS.slice(0, 5);
const SOCIAL = 1;
const VIDEO = 2;
const RETARGETING = 3;
const DIRECT = 5;

const ENTRIES = ['Product page', 'Home page', 'Guides', 'Sale page'];
const OUTCOMES = ['Bought', 'Left a cart', 'Joined the list', 'Left'];
const BOUGHT = 0;
/** Purchase, cart, and list rates per entry page. The rest leave. */
const RATES: [number, number, number][] = [
  [0.075, 0.17, 0.05],
  [0.035, 0.08, 0.07],
  [0.015, 0.03, 0.16],
  [0.11, 0.22, 0.03],
];
const ORDER_VALUE = 68;
const RETARGETING_REACH = 0.18;

/** flows[channel][entry][outcome], in weekly visits. */
type Flows = number[][][];

function visitsFor(spend: number[]): number[] {
  const visits = PAID.map((channel, i) => (channel.ceiling * spend[i]) / (spend[i] + channel.half));
  visits[DIRECT] = 6200 + 0.07 * visits[SOCIAL] + 0.12 * visits[VIDEO];
  // Retargeting can only reach people who already came from somewhere else.
  const others = visits.reduce((a, b) => a + b, 0) - visits[RETARGETING];
  visits[RETARGETING] = Math.min(visits[RETARGETING], others * RETARGETING_REACH);
  return visits;
}

function flowsFor(spend: number[]): Flows {
  const visits = visitsFor(spend);
  return CHANNELS.map((channel, c) =>
    channel.mix.map((share, e) => {
      const n = visits[c] * share;
      const [buy, cart, list] = RATES[e];
      const bought = n * buy * channel.intent;
      const carts = n * cart * channel.intent;
      const joined = n * list;
      return [bought, carts, joined, n - bought - carts - joined];
    }),
  );
}

interface Match {
  channel?: number;
  entry?: number;
  outcome?: number;
}

function sum(flows: Flows, {channel, entry, outcome}: Match = {}): number {
  let total = 0;
  for (let c = 0; c < flows.length; c++) {
    if (channel != null && c !== channel) continue;
    for (let e = 0; e < flows[c].length; e++) {
      if (entry != null && e !== entry) continue;
      for (let o = 0; o < flows[c][e].length; o++) {
        if (outcome != null && o !== outcome) continue;
        total += flows[c][e][o];
      }
    }
  }
  return total;
}

function purchasesFor(spend: number[]): number {
  return sum(flowsFor(spend), {outcome: BOUGHT});
}

function withSpend(spend: number[], index: number, value: number): number[] {
  return spend.map((n, i) => (i === index ? value : n));
}

function nextThousand(spend: number[], index: number): number {
  return purchasesFor(withSpend(spend, index, spend[index] + 1)) - purchasesFor(spend);
}

const BASE_SPEND = PAID.map(channel => channel.spend);
const BASE_TOTAL = BASE_SPEND.reduce((a, b) => a + b, 0);
const BASE_FLOWS = flowsFor(BASE_SPEND);

/** Moves one budget and spreads the difference over the others by size. */
function moveLocked(spend: number[], index: number, value: number, total: number): number[] {
  const next = withSpend(spend, index, value);
  for (let pass = 0; pass < 6; pass++) {
    const gap = total - next.reduce((a, b) => a + b, 0);
    if (Math.abs(gap) < 0.001) break;
    const open = next
      .map((n, i) => i)
      .filter(i => i !== index && (gap > 0 ? next[i] < MAX_SPEND : next[i] > 0));
    if (open.length === 0) break;
    const weight = open.reduce((a, i) => a + next[i], 0);
    for (const i of open) {
      const share = weight > 0 ? next[i] / weight : 1 / open.length;
      next[i] = Math.min(MAX_SPEND, Math.max(0, next[i] + gap * share));
    }
  }
  // If the others hit a limit, the moved budget gives back what is left over.
  const gap = total - next.reduce((a, b) => a + b, 0);
  next[index] = Math.min(MAX_SPEND, Math.max(0, next[index] + gap));
  return next;
}

/** Gives each $500 to whichever channel buys the most with it. */
function bestSplit(total: number): number[] {
  let spend = PAID.map(() => 0);
  for (let left = total; left > 0.001; left -= 0.5) {
    const step = Math.min(0.5, left);
    let best = spend;
    let bestScore = -1;
    for (let i = 0; i < spend.length; i++) {
      if (spend[i] + step > MAX_SPEND) continue;
      const candidate = withSpend(spend, i, spend[i] + step);
      const score = purchasesFor(candidate);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    spend = best;
  }
  return spend;
}

// ============= FORMAT =============

const whole = (n: number) =>
  Math.round(n)
    .toString()
    .replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
const short = (n: number) =>
  n >= 99950 ? \`\${Math.round(n / 1000)}k\` : n >= 1000 ? \`\${(n / 1000).toFixed(1)}k\` : whole(n);
const dollars = (thousands: number) => (thousands < 0.05 ? '$0' : \`$\${thousands.toFixed(1)}k\`);

function change(now: number, before: number): string | null {
  const percent = ((now - before) / before) * 100;
  if (Math.abs(percent) < 0.05) return null;
  const digits = Math.abs(percent) < 10 ? 1 : 0;
  return \`\${percent > 0 ? '+' : '−'}\${Math.abs(percent).toFixed(digits)}%\`;
}

// ============= STYLES =============

const PALETTE = {
  '--sk-brand': 'light-dark(#0B7A5C, #46C79C)',
  '--sk-brand-soft': 'light-dark(rgba(11, 122, 92, 0.1), rgba(70, 199, 156, 0.14))',
  '--sk-flow': 'light-dark(rgba(24, 58, 84, 0.1), rgba(226, 234, 242, 0.1))',
  '--sk-flow-hover': 'light-dark(rgba(24, 58, 84, 0.18), rgba(226, 234, 242, 0.18))',
  '--sk-node': 'light-dark(#33485A, #B9C2CB)',
  '--sk-up': 'light-dark(#0B6B2B, #6FD58B)',
  '--sk-down': 'light-dark(#B3122D, #FF8C9A)',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 1079px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto'},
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
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  up: {color: 'var(--sk-up)'},
  down: {color: 'var(--sk-down)'},

  // ---- headline numbers ----
  metrics: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))'},
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
  },
  metricLabel: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  metricLine: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 'var(--spacing-2)'},
  metricValue: {
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: '36px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  delta: {fontSize: 13, lineHeight: '20px', fontWeight: 500, fontVariantNumeric: 'tabular-nums'},

  // ---- sankey ----
  readout: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-4)',
  },
  readoutName: {display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  // On phones the numbers always take a second line, so tracing never reflows.
  readoutNote: {flexBasis: {default: 'auto', [COMPACT]: '100%'}},
  swatch: {
    width: 10,
    height: 10,
    flexShrink: 0,
    borderRadius: 3,
    backgroundColor: 'var(--sk-brand)',
  },
  stage: {position: 'relative', width: '100%'},
  svg: {display: 'block', width: '100%', overflow: 'visible', touchAction: 'pan-y'},
  ribbon: {
    fill: {default: 'var(--sk-flow)', ':hover': 'var(--sk-flow-hover)'},
    cursor: 'pointer',
    transitionProperty: 'fill',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
  },
  trace: {fill: 'var(--sk-brand)', pointerEvents: 'none', opacity: 0.88},
  node: {cursor: 'pointer', outline: 'none'},
  nodeBar: {fill: 'var(--sk-node)'},
  nodeBarOn: {fill: 'var(--sk-brand)'},
  nodeHit: {
    fill: 'transparent',
    stroke: {default: 'transparent', ':is(:focus-visible > *)': 'var(--color-accent)'},
    strokeWidth: 2,
  },
  nodeName: {
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: 13, [COMPACT]: 12},
    fontWeight: 600,
    fill: 'var(--color-text-primary)',
  },
  nodeValue: {
    fontFamily: 'var(--font-family-body)',
    fontSize: {default: 12, [COMPACT]: 11},
    fontVariantNumeric: 'tabular-nums',
    fill: 'var(--color-text-secondary)',
  },
  plate: {fill: 'var(--color-background-card)', opacity: 0.86, pointerEvents: 'none'},
  fillUp: {fill: 'var(--sk-up)'},
  fillDown: {fill: 'var(--sk-down)'},

  // ---- budget ----
  budget: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  budgetHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  total: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  rows: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      '@media (min-width: 720px) and (max-width: 1079px)': 'repeat(2, minmax(0, 1fr))',
    },
    columnGap: 'var(--spacing-7)',
    rowGap: 'var(--spacing-5)',
  },
  rowHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
    marginBlockEnd: 6,
  },
  rowName: {fontWeight: 500, marginInlineEnd: 'auto'},
  rowValue: {fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  rowNote: {
    marginBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  actions: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},

  // ---- response curves ----
  curves: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(5, minmax(0, 1fr))',
      [STACKED]: 'repeat(auto-fill, minmax(140px, 1fr))',
    },
    gap: 'var(--spacing-5)',
    marginBlockStart: 'var(--spacing-4)',
  },
  curveName: {fontSize: 13, lineHeight: '20px', fontWeight: 500},
  curveValue: {
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  curveSvg: {
    display: 'block',
    width: '100%',
    height: 92,
    marginBlockStart: 'var(--spacing-2)',
    overflow: 'visible',
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    userSelect: 'none',
  },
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

/** Eases a list of numbers toward its target, or snaps under reduced motion. */
function useGlide(target: number[]): number[] {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [value, setValue] = useState(target);
  const current = useRef(target);
  const key = target.join();
  useEffect(() => {
    const goal = key.split(',').map(Number);
    const from = current.current;
    if (from.join() === key) return;
    const apply = (next: number[]) => {
      current.current = next;
      setValue(next);
    };
    if (reduced) {
      apply(goal);
      return;
    }
    let start = -1;
    let frame = requestAnimationFrame(function tick(now) {
      if (start < 0) start = now;
      const t = Math.min(1, (now - start) / 260);
      const eased = 1 - (1 - t) ** 3;
      apply(goal.map((n, i) => (t === 1 ? n : from[i] + (n - from[i]) * eased)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, reduced]);
  return value;
}

// ============= SANKEY =============

interface Node {
  column: 0 | 1 | 2;
  index: number;
  label: string;
  x: number;
  y: number;
  height: number;
  value: number;
  labelY: number;
}

interface Ribbon {
  key: string;
  match: Match;
  path: string;
  trace: string | null;
}

const BAR = 8;
const NODE_GAP = 18;
/** Room above the nodes for the column names. */
const HEAD = 24;

function band(x0: number, y0: number, x1: number, y1: number, thickness: number): string {
  const mid = (x0 + x1) / 2;
  return (
    \`M\${x0},\${y0}C\${mid},\${y0} \${mid},\${y1} \${x1},\${y1}V\${y1 + thickness}\` +
    \`C\${mid},\${y1 + thickness} \${mid},\${y0 + thickness} \${x0},\${y0 + thickness}Z\`
  );
}

/** Which flows count as traced: a value matches when no given field differs. */
function overlap(a: Match, b: Match): Match | null {
  const merged: Match = {...a};
  for (const field of ['channel', 'entry', 'outcome'] as const) {
    if (b[field] == null) continue;
    if (merged[field] != null && merged[field] !== b[field]) return null;
    merged[field] = b[field];
  }
  return merged;
}

function layoutSankey(
  flows: Flows,
  trace: Match,
  width: number,
  height: number,
  gutter: [number, number],
) {
  const total = sum(flows);
  // Fixed scale: spending less really does make a smaller diagram.
  const capacity = Math.max(sum(BASE_FLOWS) * 1.06, total);
  const scale = (height - HEAD - NODE_GAP * (CHANNELS.length - 1)) / capacity;
  const xs = [gutter[0], (gutter[0] + width - gutter[1]) / 2 - BAR / 2, width - gutter[1] - BAR];

  const makeColumn = (column: 0 | 1 | 2, labels: string[], field: keyof Match): Node[] => {
    const gap = (NODE_GAP * (CHANNELS.length - 1)) / (labels.length - 1);
    let y = HEAD;
    let lastLabel = -Infinity;
    return labels.map((label, index) => {
      const value = sum(flows, {[field]: index});
      const size = value * scale;
      const labelY = Math.max(y + size / 2, lastLabel + 32, HEAD + 12);
      lastLabel = labelY;
      const node = {column, index, label, x: xs[column], y, height: Math.max(1, size), value, labelY};
      y += size + gap;
      return node;
    });
  };

  const nodes: [Node[], Node[], Node[]] = [
    makeColumn(0, CHANNELS.map(channel => channel.label), 'channel'),
    makeColumn(1, ENTRIES, 'entry'),
    makeColumn(2, OUTCOMES, 'outcome'),
  ];

  const ribbons: Ribbon[] = [];
  const connect = (from: Node[], to: Node[], fromField: keyof Match, toField: keyof Match) => {
    const outY = from.map(node => node.y);
    const inY = to.map(node => node.y);
    for (const a of from) {
      for (const b of to) {
        const match: Match = {[fromField]: a.index, [toField]: b.index};
        const thickness = sum(flows, match) * scale;
        const y0 = outY[a.index];
        const y1 = inY[b.index];
        outY[a.index] += thickness;
        inY[b.index] += thickness;
        if (thickness < 0.05) continue;
        const shared = overlap(match, trace);
        const traced = shared == null ? 0 : sum(flows, shared) * scale;
        ribbons.push({
          key: \`\${fromField}\${a.index}-\${b.index}\`,
          match,
          path: band(a.x + BAR, y0, b.x, y1, thickness),
          trace: traced < 0.05 ? null : band(a.x + BAR, y0, b.x, y1, Math.max(0.75, traced)),
        });
      }
    }
  };
  connect(nodes[0], nodes[1], 'channel', 'entry');
  connect(nodes[1], nodes[2], 'entry', 'outcome');
  return {nodes: nodes.flat(), ribbons};
}

const COLUMN_NAMES = ['Channel', 'Entry page', 'Outcome'];
const FIELD = ['channel', 'entry', 'outcome'] as const;

function nameOf(match: Match): string {
  return [
    match.channel != null && CHANNELS[match.channel].label,
    match.entry != null && ENTRIES[match.entry],
    match.outcome != null && OUTCOMES[match.outcome],
  ]
    .filter(Boolean)
    .join(' → ');
}

function sameMatch(a: Match, b: Match): boolean {
  return FIELD.every(field => a[field] === b[field]);
}

function Sankey({flows, compact}: {flows: Flows; compact: boolean}) {
  const [ref, width] = useWidth(820);
  const [pinned, setPinned] = useState<Match>({outcome: BOUGHT});
  const [hovered, setHovered] = useState<Match | null>(null);
  const trace = hovered ?? pinned;
  const height = compact ? 460 : 430;
  const gutter: [number, number] = compact ? [0, 0] : [104, 124];
  const {nodes, ribbons} = layoutSankey(flows, trace, width, height, gutter);
  const pin = (match: Match) =>
    setPinned(current => (sameMatch(current, match) ? {outcome: BOUGHT} : match));

  const visits = sum(flows, trace);
  const bought = sum(flows, {...trace, outcome: trace.outcome ?? BOUGHT});
  const before = sum(BASE_FLOWS, trace);
  const shift = change(visits, before);

  return (
    <section aria-label="Where visits go" {...stylex.props(s.panel)}>
      <div aria-live="polite" {...stylex.props(s.readout)}>
        <h2 {...stylex.props(s.sectionTitle, s.readoutName)}>
          <span {...stylex.props(s.swatch)} />
          {nameOf(trace)}
        </h2>
        <span {...stylex.props(s.note, s.readoutNote)}>
          {whole(visits)} of {short(sum(flows))} visits
          {trace.outcome == null &&
            visits > 0 &&
            \`, \${whole(bought)} bought (\${((bought / visits) * 100).toFixed(1)}%)\`}
          {shift != null && \`, \${shift} against the current plan\`}
        </span>
      </div>
      <div ref={ref} {...stylex.props(s.stage)}>
        <svg
          height={height}
          viewBox={\`0 0 \${width} \${height}\`}
          role="group"
          aria-label="Sankey diagram from channels through entry pages to outcomes"
          onPointerLeave={() => setHovered(null)}
          {...stylex.props(s.svg)}>
          {COLUMN_NAMES.map((name, column) => {
            const node = nodes.find(item => item.column === column);
            const toStart = compact ? column === 2 : column === 0;
            return (
              <text
                key={name}
                x={(node?.x ?? 0) + (toStart ? BAR : 0)}
                y={12}
                textAnchor={toStart ? 'end' : 'start'}
                {...stylex.props(s.nodeValue)}>
                {name}
              </text>
            );
          })}
          {ribbons.map(ribbon => (
            <path
              key={ribbon.key}
              d={ribbon.path}
              onPointerEnter={event => event.pointerType === 'mouse' && setHovered(ribbon.match)}
              onClick={() => pin(ribbon.match)}
              {...stylex.props(s.ribbon)}>
              <title>{nameOf(ribbon.match)}</title>
            </path>
          ))}
          {ribbons.map(
            ribbon =>
              ribbon.trace != null && (
                <path key={ribbon.key} d={ribbon.trace} {...stylex.props(s.trace)} />
              ),
          )}
          {/* All plates go down before any label, so none can cover a neighbor's text. */}
          {nodes.map(node => {
            if (!compact && node.column !== 1) return null;
            const delta = change(node.value, sum(BASE_FLOWS, {[FIELD[node.column]]: node.index}));
            const valueChars = short(node.value).length + (delta == null ? 0 : delta.length + 1);
            const plateWidth = compact
              ? Math.max(node.label.length * 5 + 28, valueChars * 6 + 12)
              : Math.max(node.label.length * 7.2, valueChars * 7) + 14;
            return (
              <rect
                key={\`\${node.column}-\${node.index}\`}
                x={node.column === 2 ? node.x - 5 - plateWidth : node.x + BAR + 5}
                y={node.labelY - 18}
                width={plateWidth}
                height={36}
                rx={6}
                {...stylex.props(s.plate)}
              />
            );
          })}
          {nodes.map(node => {
            const match: Match = {[FIELD[node.column]]: node.index};
            const isOn = trace[FIELD[node.column]] === node.index;
            const delta = change(node.value, sum(BASE_FLOWS, match));
            const outside = !compact && node.column !== 1;
            const toStart = outside ? node.column === 0 : node.column === 2;
            const textX = toStart ? node.x - 10 : node.x + BAR + 10;
            const labelWidth = outside ? 96 : 100;
            const top = Math.min(node.y, node.labelY - 18);
            const bottom = Math.max(node.y + node.height, node.labelY + 18);
            const choose = (event: ReactKeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              pin(match);
            };
            return (
              <g
                key={\`\${node.column}-\${node.index}\`}
                role="button"
                tabIndex={0}
                aria-pressed={sameMatch(pinned, match)}
                aria-label={\`\${node.label}, \${whole(node.value)} visits\`}
                onClick={() => pin(match)}
                onKeyDown={choose}
                onPointerEnter={event => event.pointerType === 'mouse' && setHovered(match)}
                {...stylex.props(s.node)}>
                <rect
                  x={toStart ? textX - labelWidth : node.x - 4}
                  y={top}
                  width={labelWidth + BAR + 14}
                  height={bottom - top}
                  rx={6}
                  {...stylex.props(s.nodeHit)}
                />
                <rect
                  x={node.x}
                  y={node.y}
                  width={BAR}
                  height={node.height}
                  rx={2}
                  {...stylex.props(s.nodeBar, isOn && s.nodeBarOn)}
                />
                <text
                  x={textX}
                  y={node.labelY - 3}
                  textAnchor={toStart ? 'end' : 'start'}
                  {...stylex.props(s.nodeName)}>
                  {node.label}
                </text>
                <text
                  x={textX}
                  y={node.labelY + 13}
                  textAnchor={toStart ? 'end' : 'start'}
                  {...stylex.props(s.nodeValue)}>
                  {short(node.value)}
                  {delta != null && (
                    <tspan
                      dx={5}
                      {...stylex.props(delta.startsWith('+') === (node.label !== 'Left') ? s.fillUp : s.fillDown)}>
                      {delta}
                    </tspan>
                  )}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

// ============= RESPONSE CURVES =============

const CURVE_H = 92;

function ResponseCurve({
  index,
  spend,
  peak,
  onChange,
}: {
  index: number;
  spend: number[];
  peak: number;
  onChange: (value: number) => void;
}) {
  const [ref, width] = useWidth(150);
  const channel = PAID[index];
  // Purchases this channel adds, with every other budget held where it is.
  const floor = purchasesFor(withSpend(spend, index, 0));
  const gain = (value: number) => purchasesFor(withSpend(spend, index, value)) - floor;
  const x = (value: number) => (value / MAX_SPEND) * width;
  const y = (value: number) => CURVE_H - 1 - (value / peak) * (CURVE_H - 10);
  const points = Array.from({length: 41}, (_, i) => \`\${x(i)},\${y(gain(i))}\`);
  const now = spend[index];
  const passed = Array.from({length: 21}, (_, i) => (now * i) / 20).map(v => \`\${x(v)},\${y(gain(v))}\`);

  const scrub = (event: ReactPointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    onChange(Math.round(Math.min(1, Math.max(0, share)) * MAX_SPEND * 2) / 2);
  };

  return (
    <div>
      <div {...stylex.props(s.curveName)}>{channel.label}</div>
      <div {...stylex.props(s.curveValue)}>
        {whole(gain(now))} for {dollars(now)}
      </div>
      <div ref={ref}>
        <svg
          viewBox={\`0 0 \${width} \${CURVE_H}\`}
          aria-hidden="true"
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            scrub(event);
          }}
          onPointerMove={event =>
            event.currentTarget.hasPointerCapture(event.pointerId) && scrub(event)
          }
          {...stylex.props(s.curveSvg)}>
          <rect width={width} height={CURVE_H} fill="transparent" />
          <polygon
            points={\`0,\${CURVE_H - 1} \${passed.join(' ')} \${x(now)},\${CURVE_H - 1}\`}
            fill="var(--sk-brand-soft)"
          />
          <line x1={0} x2={width} y1={CURVE_H - 0.5} y2={CURVE_H - 0.5} stroke="var(--color-border-emphasized)" />
          <polyline points={points.join(' ')} fill="none" stroke="var(--color-border-emphasized)" strokeWidth={2} />
          <polyline points={passed.join(' ')} fill="none" stroke="var(--sk-brand)" strokeWidth={2.5} />
          <line
            x1={x(channel.spend)}
            x2={x(channel.spend)}
            y1={CURVE_H - 7}
            y2={CURVE_H}
            stroke="var(--color-text-primary)"
            strokeWidth={2}
          />
          <circle
            cx={x(now)}
            cy={y(gain(now))}
            r={6}
            fill="var(--sk-brand)"
            stroke="var(--color-background-card)"
            strokeWidth={2.5}
          />
        </svg>
      </div>
    </div>
  );
}

// ============= PAGE =============

function Metric({
  label,
  value,
  delta,
  lowerIsBetter = false,
}: {
  label: string;
  value: string;
  delta: string | null;
  lowerIsBetter?: boolean;
}) {
  const isGood = delta != null && delta.startsWith('+') !== lowerIsBetter;
  return (
    <div>
      <div {...stylex.props(s.metricLabel)}>{label}</div>
      <div {...stylex.props(s.metricLine)}>
        <span {...stylex.props(s.metricValue)}>{value}</span>
        {delta != null && <span {...stylex.props(s.delta, isGood ? s.up : s.down)}>{delta}</span>}
      </div>
    </div>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--sk-brand)" />
      <g fill="none" stroke="var(--color-background-card)" strokeLinecap="round">
        <path d="M7 9.5c7 0 7 4.5 14 4.5" strokeWidth="4" />
        <path d="M7 19.5c7 0 7-3 14-3" strokeWidth="2" opacity="0.75" />
      </g>
    </svg>
  );
}

export default function AttributionSankeyWhatIf() {
  const compact = useMediaQuery('(max-width: 640px)');
  const stacked = useMediaQuery('(max-width: 1079px)');
  const [target, setTarget] = useState(BASE_SPEND);
  const [isLocked, setIsLocked] = useState(true);
  const spend = useGlide(target);
  const flows = useMemo(() => flowsFor(spend), [spend]);

  const total = target.reduce((a, b) => a + b, 0);
  const isChanged = target.some((n, i) => Math.abs(n - BASE_SPEND[i]) > 0.01);
  const setBudget = (index: number, value: number) =>
    setTarget(current =>
      isLocked
        ? moveLocked(current, index, value, current.reduce((a, b) => a + b, 0))
        : withSpend(current, index, value),
    );

  const purchases = sum(flows, {outcome: BOUGHT});
  const basePurchases = sum(BASE_FLOWS, {outcome: BOUGHT});
  const spendNow = spend.reduce((a, b) => a + b, 0);
  const costPer = purchases > 0 ? (spendNow * 1000) / purchases : 0;
  const baseCostPer = (BASE_TOTAL * 1000) / basePurchases;
  const revenue = (purchases * ORDER_VALUE) / 1000;
  const next = target.map((_, i) => nextThousand(target, i));
  const bestNext = Math.max(...next);
  const peak = Math.max(
    ...PAID.map((_, i) => purchasesFor(withSpend(spend, i, MAX_SPEND)) - purchasesFor(withSpend(spend, i, 0))),
  );

  const budget = (
    <div {...stylex.props(s.budget)}>
      <div>
        <div {...stylex.props(s.budgetHead)}>
          <h2 {...stylex.props(s.sectionTitle)}>Weekly budget</h2>
          <span {...stylex.props(s.total)}>{dollars(total)}</span>
        </div>
        <p {...stylex.props(s.note)}>Move a slider to see where the visits go.</p>
      </div>
      <Switch
        label="Keep the total fixed"
        labelPosition="start"
        labelSpacing="spread"
        value={isLocked}
        onChange={setIsLocked}
      />
      <div {...stylex.props(s.rows)}>
        {PAID.map((channel, i) => {
          const diff = target[i] - BASE_SPEND[i];
          return (
            <div key={channel.id}>
              <div {...stylex.props(s.rowHead)}>
                <span {...stylex.props(s.rowName)}>{channel.label}</span>
                {Math.abs(diff) >= 0.05 && (
                  <span {...stylex.props(s.note)}>
                    {diff > 0 ? '+' : '−'}
                    {dollars(Math.abs(diff))}
                  </span>
                )}
                <span {...stylex.props(s.rowValue)}>{dollars(target[i])}</span>
              </div>
              <Slider
                label={\`\${channel.label} weekly budget\`}
                isLabelHidden
                min={0}
                max={MAX_SPEND}
                step={0.5}
                value={Math.round(target[i] * 2) / 2}
                valueDisplay="none"
                formatValue={dollars}
                onChange={(value: number) => setBudget(i, value)}
              />
              <div {...stylex.props(s.rowNote)}>
                Next $1k buys{' '}
                <span {...stylex.props(next[i] === bestNext && s.up)}>
                  {next[i] < 0.5 ? 'nothing more' : \`\${Math.round(next[i])} purchases\`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div {...stylex.props(s.actions)}>
        <Button
          variant="primary"
          label="Find the best split"
          icon={<Icon icon={SparklesIcon} size="sm" />}
          onClick={() => setTarget(bestSplit(total))}
        />
        <Button
          variant="secondary"
          label="Pause paid social"
          isDisabled={target[SOCIAL] === 0}
          onClick={() => setBudget(SOCIAL, 0)}
        />
      </div>
      <p {...stylex.props(s.note)}>
        Retargeting only reaches people who already visited. Direct visits rise and fall with paid
        social and video.
      </p>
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
                Attribution
              </Heading>
              <Button
                variant="ghost"
                size="sm"
                label={compact ? 'Reset' : 'Back to the current plan'}
                icon={<Icon icon={RotateCcwIcon} size="sm" />}
                isDisabled={!isChanged}
                onClick={() => setTarget(BASE_SPEND)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.metrics)}>
                <Metric label="Purchases a week" value={whole(purchases)} delta={change(purchases, basePurchases)} />
                <Metric
                  label="Cost per purchase"
                  value={\`$\${costPer.toFixed(2)}\`}
                  delta={change(costPer, baseCostPer)}
                  lowerIsBetter
                />
                <Metric
                  label="Revenue"
                  value={\`$\${whole(revenue)}k\`}
                  delta={change(purchases, basePurchases)}
                />
                <Metric
                  label="Left without buying"
                  value={\`\${(100 - (purchases / sum(flows)) * 100).toFixed(1)}%\`}
                  delta={null}
                />
              </div>
              <Sankey flows={flows} compact={compact} />
              {stacked && <div {...stylex.props(s.panel)}>{budget}</div>}
              <section {...stylex.props(s.panel)}>
                <h2 {...stylex.props(s.sectionTitle)}>Purchases as spend grows</h2>
                <p {...stylex.props(s.note)}>
                  Drag a dot to set that budget. The tick marks the current plan.
                </p>
                <div {...stylex.props(s.curves)}>
                  {PAID.map((channel, i) => (
                    <ResponseCurve
                      key={channel.id}
                      index={i}
                      spend={spend}
                      peak={peak}
                      onChange={value => setBudget(i, value)}
                    />
                  ))}
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        end={
          stacked ? undefined : (
            <LayoutPanel width={340} padding={5} hasDivider label="Weekly budget">
              {budget}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};