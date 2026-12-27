var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * CPU Flame Graph — find where a service spends its CPU, then try making one
 * function faster and see what the whole request would gain.
 *
 * Frame: LayoutHeader (mark, title, search, release comparison) |
 * LayoutContent: flame graph, then the function table | LayoutPanel end 340:
 * the selected frame (self and total time, speed-up slider, callers, callees).
 *
 * One tree drives everything. Every width is a sum of self time below a frame,
 * so shortening a function in the inspector re-lays the graph and leaves the
 * saved time as an empty hatched strip on the right.
 *
 * Interaction: click or Enter zooms to a frame, Escape zooms out, arrow keys
 * walk the stack. Hover reads a frame without selecting it.
 *
 * Responsive contract:
 * - >=1080px: graph and table left, inspector docked right.
 * - <1080px: one column, inspector between the graph and the table.
 * - <=640px: rows grow from 26px to 36px, search takes its own header line,
 *   the table keeps function and self time only.
 *
 * Container policy: bordered panels for the graph and the table, rows inside.
 *
 * Fixture policy: a fixed stack tree with self times in milliseconds for this
 * release and the last one. Totals are always derived. No clocks or randomness.
 */

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronRightIcon, SearchIcon, ZoomOutIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'app' | 'package' | 'runtime';

interface Raw {
  name: string;
  kind: Kind;
  where: string;
  self: number;
  /** Self time in the last release, when it was not about the same. */
  was?: number;
  children: Raw[];
}

const app = (name: string, where: string, self: number, children: Raw[] = [], was?: number): Raw => ({
  name,
  kind: 'app',
  where,
  self,
  was,
  children,
});
const pkg = (name: string, where: string, self: number, children: Raw[] = [], was?: number): Raw => ({
  name,
  kind: 'package',
  where,
  self,
  was,
  children,
});
const node = (name: string, self: number, children: Raw[] = [], was?: number): Raw => ({
  name,
  kind: 'runtime',
  where: 'Node.js',
  self,
  was,
  children,
});

const PROFILE = app('checkout-api', 'server.ts:1', 0, [
  app('handleCheckout', 'checkout/handler.ts:42', 40, [
    app('priceCart', 'pricing/price.ts:31', 38, [
      app('applyPromotions', 'pricing/promotions.ts:58', 52, [
        app('matchRules', 'pricing/promotions.ts:91', 96, [
          app('compileRule', 'pricing/rules.ts:14', 210, [node('new RegExp', 268, [], 34)], 26),
        ]),
        pkg('sortBy', 'lodash 4.17', 44, [app('byPriority', 'pricing/promotions.ts:120', 36)]),
      ]),
      app('computeTax', 'pricing/tax.ts:22', 30, [
        app('lookupRate', 'pricing/tax.ts:67', 44, [node('Map.get', 18)]),
        app('roundMoney', 'pricing/money.ts:8', 22, [pkg('Decimal.toFixed', 'decimal.js 10.4', 58)]),
      ]),
      app('convertCurrency', 'pricing/money.ts:40', 16, [pkg('Decimal.mul', 'decimal.js 10.4', 40)]),
    ]),
    app('validateCart', 'cart/validate.ts:9', 26, [
      pkg('parseSchema', 'zod 3.23', 64, [
        pkg('ZodObject.parse', 'zod 3.23', 118, [
          pkg('ZodArray.parse', 'zod 3.23', 96, [
            pkg('ZodString.parse', 'zod 3.23', 82, [node('RegExp.exec', 74)]),
          ]),
        ]),
      ]),
      app('checkStock', 'cart/stock.ts:17', 18, [
        app('inventory.batchGet', 'clients/inventory.ts:33', 24, [
          pkg('encodeRequest', 'protobufjs 7.2', 38),
          pkg('decodeResponse', 'protobufjs 7.2', 72, [node('Buffer.toString', 84)]),
        ]),
      ]),
    ]),
    app('chargeCard', 'payments/charge.ts:77', 22, [
      app('signRequest', 'payments/sign.ts:12', 20, [node('createHmac', 92)]),
      node('https.request', 34, [node('TLSSocket.write', 86, [node('encrypt', 120)])]),
      app('parseCharge', 'payments/charge.ts:140', 16, [node('JSON.parse', 40)]),
    ]),
    app('renderReceipt', 'receipt/render.tsx:5', 28, [
      pkg('renderToString', 'react-dom 19', 90, [
        pkg('renderElement', 'react-dom 19', 104, [
          pkg('renderElement', 'react-dom 19', 84, [pkg('escapeHtml', 'react-dom 19', 126, [], 71)]),
        ]),
      ]),
      node('JSON.stringify', 88),
    ]),
    app('authenticate', 'auth/session.ts:18', 14, [
      pkg('verifyToken', 'jsonwebtoken 9.0', 30, [
        node('createVerify', 168, [], 271),
        node('JSON.parse', 22),
      ]),
      app('loadSession', 'auth/session.ts:51', 12, [
        pkg('redis.get', 'ioredis 5.4', 26, [pkg('parseReply', 'ioredis 5.4', 44)]),
      ]),
    ]),
    app('saveOrder', 'orders/save.ts:12', 24, [
      pkg('pg.query', 'pg 8.12', 42, [
        pkg('serialize', 'pg 8.12', 58),
        pkg('parseRow', 'pg 8.12', 94, [node('Date.parse', 52)]),
      ]),
      pkg('buildInsert', 'knex 3.1', 48, [pkg('escapeValue', 'knex 3.1', 66)]),
    ]),
  ]),
  node('Garbage collection', 214, [], 168),
  app('logRequest', 'middleware/log.ts:7', 18, [
    pkg('pino.write', 'pino 9.3', 36, [node('JSON.stringify', 52)]),
  ]),
]);
const CHECKOUTS = 120;

interface Frame {
  id: number;
  name: string;
  kind: Kind;
  where: string;
  depth: number;
  parent: number | null;
  children: number[];
  self: number;
  was: number;
  wasTotal: number;
}

/** Depth-first, so a frame's id is always larger than its parent's. */
const FRAMES: Frame[] = [];
(function flatten(raw: Raw, parent: number | null, depth: number): number {
  const id = FRAMES.length;
  // Small fixed drift, so unchanged functions are not suspiciously identical.
  const drift = 1 + ((id * 7) % 5) / 100 - 0.02;
  const frame: Frame = {
    id,
    name: raw.name,
    kind: raw.kind,
    where: raw.where,
    depth,
    parent,
    children: [],
    self: raw.self,
    was: raw.was ?? Math.round(raw.self * drift),
    wasTotal: 0,
  };
  FRAMES.push(frame);
  frame.children = raw.children.map(child => flatten(child, id, depth + 1));
  frame.wasTotal = frame.was + frame.children.reduce((a, child) => a + FRAMES[child].wasTotal, 0);
  return id;
})(PROFILE, null, 0);
const DEPTH = Math.max(...FRAMES.map(frame => frame.depth)) + 1;

// ============= MODEL =============

/** Percent of self time removed, by function name. */
type Speedups = Record<string, number>;

interface Box {
  start: number;
  self: number;
  total: number;
}

function measure(speedups: Speedups): Box[] {
  const boxes: Box[] = FRAMES.map(frame => {
    const self = frame.self * (1 - (speedups[frame.name] ?? 0) / 100);
    return {start: 0, self, total: self};
  });
  for (let id = FRAMES.length - 1; id > 0; id--) {
    boxes[FRAMES[id].parent ?? 0].total += boxes[id].total;
  }
  for (const frame of FRAMES) {
    let cursor = boxes[frame.id].start;
    for (const child of frame.children) {
      boxes[child].start = cursor;
      cursor += boxes[child].total;
    }
  }
  return boxes;
}

const ORIGINAL = measure({});
const FULL = ORIGINAL[0].total;

function stackOf(id: number): number[] {
  const stack: number[] = [];
  for (let at: number | null = id; at != null; at = FRAMES[at].parent) stack.unshift(at);
  return stack;
}

function isInside(id: number, ancestor: number): boolean {
  return stackOf(id).includes(ancestor);
}

interface FunctionRow {
  name: string;
  kind: Kind;
  where: string;
  ids: number[];
  self: number;
  total: number;
  was: number;
}

/** One row per function. Recursive calls count once toward total time. */
function functionRows(boxes: Box[]): FunctionRow[] {
  const rows = new Map<string, FunctionRow>();
  for (const frame of FRAMES) {
    if (frame.id === 0) continue;
    const row = rows.get(frame.name) ?? {
      name: frame.name,
      kind: frame.kind,
      where: frame.where,
      ids: [],
      self: 0,
      total: 0,
      was: 0,
    };
    row.ids.push(frame.id);
    row.self += boxes[frame.id].self;
    row.was += frame.was;
    const isNested = stackOf(frame.parent ?? 0).some(id => FRAMES[id].name === frame.name);
    if (!isNested) row.total += boxes[frame.id].total;
    rows.set(frame.name, row);
  }
  return [...rows.values()];
}

const KIND_LABEL: Record<Kind, string> = {
  app: 'Your code',
  package: 'Packages',
  runtime: 'Node.js',
};

const ms = (n: number) => (n >= 1000 ? \`\${(n / 1000).toFixed(2)} s\` : \`\${Math.round(n)} ms\`);
const share = (n: number) => {
  const percent = (n / FULL) * 100;
  return percent >= 10 ? \`\${Math.round(percent)}%\` : \`\${percent.toFixed(1)}%\`;
};
const signed = (n: number) =>
  Math.abs(n) < 0.5 ? 'Same' : \`\${n > 0 ? '+' : '−'}\${ms(Math.abs(n))}\`;

/** Red for slower than the last release, blue for faster, gray for the same. */
function diffColor(now: number, was: number): string {
  const change = was === 0 ? 0 : (now - was) / was;
  const strength = Math.min(1, Math.max(0, Math.abs(change) - 0.03) / 0.6);
  const hue = change > 0 ? 'var(--fl-slow)' : 'var(--fl-fast)';
  return \`color-mix(in srgb, \${hue} \${Math.round(strength * 100)}%, var(--fl-same))\`;
}

// ============= STYLES =============

const PALETTE = {
  '--fl-brand': 'light-dark(#D9480F, #FF8A4C)',
  '--fl-app': 'light-dark(#FFB37A, #A34A17)',
  '--fl-package': 'light-dark(#FFDDA3, #6E4D17)',
  '--fl-runtime': 'light-dark(#D5DCE3, #454B54)',
  '--fl-ink': 'light-dark(#2B1608, #FFF3E8)',
  '--fl-slow': 'light-dark(#FF9C94, #A8323A)',
  '--fl-fast': 'light-dark(#9CC4FF, #2A5DAF)',
  '--fl-same': 'light-dark(#E4E8EC, #3C4047)',
  '--fl-gap': 'light-dark(#FFFFFF, #1F1F22)',
  '--fl-hatch': 'light-dark(rgba(24, 58, 84, 0.16), rgba(226, 234, 242, 0.16))',
  '--fl-up': 'light-dark(#B3122D, #FF8C9A)',
  '--fl-down': 'light-dark(#0B6B2B, #6FD58B)',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {marginInlineEnd: 'auto', minWidth: 0},
  search: {width: {default: 240, [COMPACT]: '100%'}},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1400,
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
  code: {fontFamily: 'var(--font-family-code)'},
  slower: {color: 'var(--fl-up)'},
  faster: {color: 'var(--fl-down)'},

  // ---- breadcrumb and readout ----
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 34,
    marginBlockEnd: 'var(--spacing-3)',
  },
  crumbs: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 2,
    minWidth: 0,
    marginInlineEnd: 'auto',
  },
  graphTitle: {marginInlineEnd: 'var(--spacing-3)'},
  crumb: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 28,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  crumbOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  minimap: {
    display: {default: 'block', [COMPACT]: 'none'},
    width: 176,
    height: 34,
    flexShrink: 0,
    borderRadius: 4,
    overflow: 'visible',
  },
  readout: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-3)',
    minHeight: {default: 24, [COMPACT]: 44},
    marginBlockStart: 'var(--spacing-3)',
  },
  readoutName: {fontFamily: 'var(--font-family-code)', fontSize: 13, fontWeight: 600},
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    marginInlineStart: {default: 'auto', [COMPACT]: 0},
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 12, height: 12, borderRadius: 3},

  // ---- flame graph ----
  ruler: {
    position: 'relative',
    height: 20,
    fontSize: 11,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  tick: {position: 'absolute', top: 0, transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  tickFirst: {transform: 'none'},
  tickLast: {transform: 'translateX(-100%)'},
  flame: {
    '--row': {default: '26px', [COMPACT]: '36px'},
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 6,
    transitionProperty: 'height',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  },
  cell: {
    position: 'absolute',
    height: 'var(--row)',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'left, width, top, opacity',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  },
  // Neighbors of the zoomed frame can slide into view as it gets shorter.
  outside: {opacity: 0, pointerEvents: 'none'},
  // The gap between cells lives inside the cell, so widths stay exact.
  fill: {
    position: 'absolute',
    inset: '0 1px 1px 0',
    display: 'flex',
    alignItems: 'center',
    minWidth: 1,
    paddingInline: 6,
    borderRadius: 3,
    overflow: 'hidden',
    color: 'var(--fl-ink)',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 11.5, [COMPACT]: 12},
    whiteSpace: 'nowrap',
    transitionProperty: 'background-color, opacity, box-shadow',
    transitionDuration: '140ms',
    filter: {default: 'none', ':is(button:hover > *)': 'brightness(1.06) saturate(1.15)'},
  },
  fillThin: {paddingInline: 0},
  fillOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)'},
  fillFocus: {
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: -2,
  },
  faded: {opacity: 0.22},
  above: {opacity: 0.55},
  cellTime: {
    marginInlineStart: 'auto',
    paddingInlineStart: 10,
    opacity: 0.72,
    fontVariantNumeric: 'tabular-nums',
  },
  saved: {
    position: 'absolute',
    bottom: 0,
    insetInlineEnd: 0,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingBlockStart: 4,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--fl-hatch) 0 1px, transparent 1px 7px)',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--fl-down)',
    whiteSpace: 'nowrap',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  },
  savedLabel: {paddingInline: 6, borderRadius: 4, backgroundColor: 'var(--color-background-card)'},

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  fnName: {
    margin: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    overflowWrap: 'anywhere',
  },
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-3)'},
  big: {
    fontSize: 24,
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  split: {
    display: 'flex',
    gap: 1,
    height: 12,
    marginBlockStart: 'var(--spacing-2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  splitPart: {minWidth: 1, height: '100%'},
  whatIf: {
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
  },
  whatIfHead: {display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600, marginBlockEnd: 8},
  whatIfResult: {display: 'flex', alignItems: 'center', gap: 4, minHeight: 28, marginBlockStart: 'var(--spacing-2)', fontSize: 13, lineHeight: '20px'},
  linkTitle: {fontSize: 13, lineHeight: '20px', fontWeight: 600, margin: 0, marginBlockEnd: 4},
  link: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: {default: 32, [COMPACT]: 40},
    paddingBlock: 0,
    paddingInline: 8,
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
  linkName: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  meter: {
    width: 64,
    height: 6,
    flexShrink: 0,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-muted)',
  },
  meterFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--fl-brand)'},

  // ---- function table ----
  tableHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-3)',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1.4fr) minmax(0, 1fr) minmax(80px, 1fr) 72px 72px 84px',
      [COMPACT]: 'minmax(0, 1fr) 72px 72px',
    },
    columnGap: 'var(--spacing-4)',
    alignItems: 'center',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    minHeight: {default: 34, [COMPACT]: 40},
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 6,
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
  },
  rowButton: {
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  rowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  rowHead: {minHeight: 28, fontSize: 12, color: 'var(--color-text-secondary)'},
  wideOnly: {display: {default: 'block', [COMPACT]: 'none'}},
  end: {textAlign: 'end'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  quiet: {color: 'var(--color-text-secondary)'},
  empty: {paddingBlock: 'var(--spacing-6)', textAlign: 'center'},
});

// ============= FLAME GRAPH =============

const TICK_STEPS = [5, 10, 20, 50, 100, 200, 500, 1000];

function Ruler({span}: {span: number}) {
  const step = TICK_STEPS.find(candidate => span / candidate <= 5.5) ?? 2000;
  const ticks = Array.from({length: Math.floor(span / step) + 1}, (_, i) => i * step);
  return (
    <div aria-hidden="true" {...stylex.props(s.ruler)}>
      {ticks.map(tick => (
        <span
          key={tick}
          style={{left: \`\${(tick / span) * 100}%\`}}
          {...stylex.props(
            s.tick,
            tick === 0 && s.tickFirst,
            tick / span > 0.97 && s.tickLast,
          )}>
          {tick === 0 ? '0' : ms(tick)}
        </span>
      ))}
    </div>
  );
}

function Minimap({zoomId, boxes}: {zoomId: number; boxes: Box[]}) {
  const rowHeight = 34 / DEPTH;
  const zoomed = boxes[zoomId];
  return (
    <svg
      viewBox={\`0 0 \${FULL} 34\`}
      preserveAspectRatio="none"
      aria-hidden="true"
      {...stylex.props(s.minimap)}>
      {FRAMES.map(frame => (
        <rect
          key={frame.id}
          x={boxes[frame.id].start}
          y={frame.depth * rowHeight}
          width={boxes[frame.id].total}
          height={rowHeight - 0.4}
          fill={\`var(--fl-\${frame.kind})\`}
          opacity={isInside(frame.id, zoomId) ? 1 : 0.3}
        />
      ))}
      {zoomId !== 0 && (
        <rect
          x={zoomed.start}
          y={0}
          width={zoomed.total}
          height={34}
          fill="none"
          stroke="var(--color-text-primary)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--fl-brand)" />
      <g fill="var(--color-background-card)">
        <rect x="6" y="7" width="16" height="3.6" rx="1" />
        <rect x="6" y="12.2" width="10.5" height="3.6" rx="1" opacity="0.85" />
        <rect x="8" y="17.4" width="5" height="3.6" rx="1" opacity="0.7" />
      </g>
    </svg>
  );
}

export default function CpuFlameGraph() {
  const stacked = useMediaQuery('(max-width: 1079px)');
  const compact = useMediaQuery('(max-width: 640px)');
  const [zoomId, setZoomId] = useState(0);
  const [selectedId, setSelectedId] = useState(
    () => FRAMES.find(frame => frame.name === 'compileRule')?.id ?? 0,
  );
  const [hoverId, setHoverId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [isComparing, setIsComparing] = useState(false);
  const [speedups, setSpeedups] = useState<Speedups>({});
  const [sort, setSort] = useState('self');
  const flameRef = useRef<HTMLDivElement>(null);

  const boxes = useMemo(() => measure(speedups), [speedups]);
  const rows = useMemo(() => functionRows(boxes), [boxes]);
  const needle = query.trim().toLowerCase();
  const matches = (frame: {name: string; where: string}) =>
    needle === '' || \`\${frame.name} \${frame.where}\`.toLowerCase().includes(needle);
  const matchCount = rows.filter(matches).length;

  const zoomStack = stackOf(zoomId);
  const span = ORIGINAL[zoomId].total;
  const zoomBox = boxes[zoomId];
  const saved = span - zoomBox.total;
  const visibleDepth = Math.max(
    ...FRAMES.filter(frame => isInside(frame.id, zoomId)).map(frame => frame.depth),
  ) + 1;

  const zoomTo = (id: number) => {
    setZoomId(id);
    setSelectedId(id);
    setHoverId(null);
  };
  const zoomOut = () => zoomId !== 0 && zoomTo(FRAMES[zoomId].parent ?? 0);

  const focusFrame = (id: number | null | undefined) => {
    if (id == null) return;
    setSelectedId(id);
    flameRef.current?.querySelector<HTMLElement>(\`[data-frame="\${id}"]\`)?.focus();
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const frame = FRAMES[selectedId];
    const siblings = frame.parent == null ? [] : FRAMES[frame.parent].children;
    const at = siblings.indexOf(selectedId);
    const isAtTop = selectedId === zoomId;
    const moves: Record<string, () => void> = {
      ArrowUp: () => focusFrame(frame.parent),
      ArrowDown: () =>
        focusFrame([...frame.children].sort((a, b) => boxes[b].total - boxes[a].total)[0]),
      ArrowLeft: () => !isAtTop && focusFrame(siblings[at - 1]),
      ArrowRight: () => !isAtTop && focusFrame(siblings[at + 1]),
      Escape: zoomOut,
    };
    const move = moves[event.key];
    if (move == null) return;
    event.preventDefault();
    move();
  };

  const selected = FRAMES[selectedId];
  const selectedBox = boxes[selectedId];
  const reading = FRAMES[hoverId ?? selectedId];
  const readingBox = boxes[reading.id];
  const selectedRow = rows.find(row => row.name === selected.name);
  const speedup = speedups[selected.name] ?? 0;
  const perCheckout = boxes[0].total / CHECKOUTS;
  const perCheckoutBefore = FULL / CHECKOUTS;
  const hasSpeedups = Object.values(speedups).some(value => value > 0);
  const sorted = rows
    .filter(matches)
    .sort((a, b) =>
      sort === 'change'
        ? b.self - b.was - (a.self - a.was)
        : sort === 'total'
          ? b.total - a.total
          : b.self - a.self,
    );
  const tallest = Math.max(1, ...rows.map(row => (sort === 'total' ? row.total : row.self)));

  const timeOrChange = (id: number) => {
    if (!isComparing) return ms(boxes[id].total);
    const delta = boxes[id].total - FRAMES[id].wasTotal;
    return (
      <span {...stylex.props(delta > 5 ? s.slower : delta < -5 ? s.faster : s.quiet)}>
        {signed(delta)}
      </span>
    );
  };

  const frameLink = (id: number) => (
    <button key={id} type="button" onClick={() => setSelectedId(id)} {...stylex.props(s.link)}>
      <span {...stylex.props(s.linkName)}>{FRAMES[id].name}</span>
      <span {...stylex.props(s.meter)}>
        <span
          style={{width: \`\${(boxes[id].total / Math.max(1, boxes[selected.parent ?? 0].total)) * 100}%\`}}
          {...stylex.props(s.meterFill)}
        />
      </span>
      <span {...stylex.props(s.num, s.end)} style={{minWidth: 56}}>
        {timeOrChange(id)}
      </span>
    </button>
  );

  const inspector = (
    <div {...stylex.props(s.inspector)}>
      <div>
        <h2 {...stylex.props(s.fnName)}>{selected.name}</h2>
        <p {...stylex.props(s.note)}>{selected.where}</p>
      </div>

      <div>
        <div {...stylex.props(s.pair)}>
          <div>
            <div {...stylex.props(s.note)}>Its own work</div>
            <div {...stylex.props(s.big)}>{ms(selectedBox.self)}</div>
          </div>
          <div>
            <div {...stylex.props(s.note)}>With what it calls</div>
            <div {...stylex.props(s.big)}>{ms(selectedBox.total)}</div>
          </div>
        </div>
        <div aria-hidden="true" {...stylex.props(s.split)}>
          <span
            style={{flexGrow: Math.max(0.001, selectedBox.self), backgroundColor: 'var(--fl-brand)'}}
            {...stylex.props(s.splitPart)}
          />
          {selected.children.map(child => (
            <span
              key={child}
              style={{flexGrow: boxes[child].total, backgroundColor: \`var(--fl-\${FRAMES[child].kind})\`}}
              {...stylex.props(s.splitPart)}
            />
          ))}
        </div>
        <p {...stylex.props(s.note)} style={{marginTop: 8}}>
          {share(selectedBox.total)} of the profile
          {isComparing && (
            <>
              {', '}
              {signed(selectedBox.total - selected.wasTotal).toLowerCase()} since the last release
            </>
          )}
        </p>
      </div>

      {selectedId !== 0 && (
        <div {...stylex.props(s.whatIf)}>
          <div {...stylex.props(s.whatIfHead)}>
            <span>If it did less work</span>
            <span {...stylex.props(s.num)}>{speedup === 0 ? '0%' : \`−\${speedup}%\`}</span>
          </div>
          <Slider
            label={\`Reduce the self time of \${selected.name}\`}
            isLabelHidden
            min={0}
            max={100}
            step={5}
            value={speedup}
            valueDisplay="none"
            formatValue={value => \`\${value}% less\`}
            onChange={(value: number) => setSpeedups(current => ({...current, [selected.name]: value}))}
          />
          <div {...stylex.props(s.whatIfResult, s.num)}>
            {hasSpeedups ? (
              <>
                {perCheckoutBefore.toFixed(1)} ms per checkout would be{' '}
                <strong {...stylex.props(s.faster)}>{perCheckout.toFixed(1)} ms</strong>
                <Button
                  variant="ghost"
                  size="sm"
                  label="Undo"
                  tooltip="Put every function back to its measured time"
                  style={{marginInlineStart: 4}}
                  onClick={() => setSpeedups({})}
                />
              </>
            ) : (
              <span {...stylex.props(s.quiet)}>
                Each checkout takes {perCheckoutBefore.toFixed(1)} ms of CPU
              </span>
            )}
          </div>
        </div>
      )}

      {selected.parent != null && (
        <div>
          <h3 {...stylex.props(s.linkTitle)}>Called by</h3>
          {(selectedRow?.ids ?? [selectedId])
            .map(id => FRAMES[id].parent)
            .filter((id): id is number => id != null && FRAMES[id].name !== selected.name)
            .map(frameLink)}
        </div>
      )}
      {selected.children.length > 0 && (
        <div>
          <h3 {...stylex.props(s.linkTitle)}>Calls</h3>
          {[...selected.children].sort((a, b) => boxes[b].total - boxes[a].total).map(frameLink)}
        </div>
      )}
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
                <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  checkout-api
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Find a function"
                  isLabelHidden
                  size="sm"
                  width="100%"
                  placeholder="Find a function or package"
                  startIcon={SearchIcon}
                  hasClear
                  value={query}
                  onChange={setQuery}
                />
              </div>
              <Switch
                label={compact ? 'Compare with last release' : 'Compare with the last release'}
                size="sm"
                value={isComparing}
                onChange={value => {
                  setIsComparing(value);
                  setSort(value ? 'change' : 'self');
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Flame graph" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.bar)}>
                  {zoomId === 0 ? (
                    <div {...stylex.props(s.crumbs)}>
                      <h2 {...stylex.props(s.sectionTitle, s.graphTitle)}>Where the CPU time goes</h2>
                      <span {...stylex.props(s.note)}>
                        {compact ? 'Tap a frame to zoom in' : 'Click a frame to zoom in'}
                      </span>
                    </div>
                  ) : (
                  <nav aria-label="Zoomed stack" {...stylex.props(s.crumbs)}>
                    {zoomStack.map((id, i) => (
                      <span key={id} style={{display: 'inline-flex', alignItems: 'center'}}>
                        {i > 0 && <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />}
                        <button
                          type="button"
                          aria-current={id === zoomId ? 'true' : undefined}
                          onClick={() => zoomTo(id)}
                          {...stylex.props(s.crumb, id === zoomId && s.crumbOn)}>
                          {FRAMES[id].name}
                        </button>
                      </span>
                    ))}
                  </nav>
                  )}
                  {zoomId !== 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      label="Zoom out"
                      icon={<Icon icon={ZoomOutIcon} size="sm" />}
                      onClick={zoomOut}
                    />
                  )}
                  {zoomId !== 0 && <Minimap zoomId={zoomId} boxes={boxes} />}
                </div>

                <Ruler span={span} />
                <div
                  ref={flameRef}
                  role="tree"
                  aria-label="Stack frames, widest is slowest"
                  onKeyDown={onKeyDown}
                  onPointerLeave={() => setHoverId(null)}
                  style={{height: \`calc(var(--row) * \${visibleDepth})\`}}
                  {...stylex.props(s.flame)}>
                  {FRAMES.map(frame => {
                    const box = boxes[frame.id];
                    const isAbove = frame.id !== zoomId && zoomStack.includes(frame.id);
                    const left = isAbove ? 0 : ((box.start - zoomBox.start) / span) * 100;
                    const width = isAbove ? 100 : (box.total / span) * 100;
                    const isVisible = isAbove || isInside(frame.id, zoomId);
                    const isMatch = matches(frame);
                    const isSelected = selected.name === frame.name && frame.id !== 0;
                    // Phones are about a third as wide, so labels need a bigger share.
                    const labelFloor = compact ? 12.5 : 4.6;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        role="treeitem"
                        data-frame={frame.id}
                        tabIndex={frame.id === selectedId ? 0 : -1}
                        aria-level={frame.depth + 1}
                        aria-selected={frame.id === selectedId}
                        aria-hidden={!isVisible}
                        aria-label={\`\${frame.name}, \${ms(box.total)} total, \${ms(box.self)} own work\`}
                        onClick={() => zoomTo(frame.id)}
                        onPointerEnter={() => setHoverId(frame.id)}
                        style={{
                          left: \`\${left}%\`,
                          width: \`\${width}%\`,
                          top: \`calc(var(--row) * \${frame.depth})\`,
                        }}
                        {...stylex.props(s.cell, !isVisible && s.outside)}>
                        <span
                          style={{
                            backgroundColor: isComparing
                              ? diffColor(box.total, frame.wasTotal)
                              : \`var(--fl-\${frame.kind})\`,
                          }}
                          {...stylex.props(
                            s.fill,
                            s.fillFocus,
                            width < labelFloor && s.fillThin,
                            isSelected && s.fillOn,
                            isAbove && s.above,
                            !isMatch && s.faded,
                          )}>
                          {width >= labelFloor && <span {...stylex.props(s.clip)}>{frame.name}</span>}
                          {width >= (compact ? 55 : 17) && (
                            <span {...stylex.props(s.cellTime)}>
                              {isComparing ? signed(box.total - frame.wasTotal) : ms(box.total)}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                  <div aria-hidden="true" style={{
                      width: \`\${(saved / span) * 100}%\`,
                      top: \`calc(var(--row) * \${FRAMES[zoomId].depth})\`,
                    }}
                    {...stylex.props(s.saved)}>
                    {saved / span > (compact ? 0.24 : 0.09) && (
                      <span {...stylex.props(s.savedLabel)}>{ms(saved)} saved</span>
                    )}
                  </div>
                </div>

                <div {...stylex.props(s.readout)}>
                  <span {...stylex.props(s.readoutName)}>{reading.name}</span>
                  <span {...stylex.props(s.note, s.num)}>
                    {ms(readingBox.total)} ({share(readingBox.total)}), {ms(readingBox.self)} its own
                  </span>
                  <span {...stylex.props(s.legend)}>
                    {(isComparing
                      ? [
                          ['Slower', 'var(--fl-slow)'],
                          ['Same', 'var(--fl-same)'],
                          ['Faster', 'var(--fl-fast)'],
                        ]
                      : (['app', 'package', 'runtime'] as Kind[]).map(kind => [
                          KIND_LABEL[kind],
                          \`var(--fl-\${kind})\`,
                        ])
                    ).map(([label, color]) => (
                      <span key={label} {...stylex.props(s.legendItem)}>
                        <span style={{backgroundColor: color}} {...stylex.props(s.swatch)} />
                        {label}
                      </span>
                    ))}
                  </span>
                </div>
              </section>

              {stacked && <section {...stylex.props(s.panel)}>{inspector}</section>}

              <section {...stylex.props(s.panel)}>
                <div {...stylex.props(s.tableHead)}>
                  <h2 {...stylex.props(s.sectionTitle)}>
                    {needle === '' ? 'Functions' : \`\${matchCount} matching function\${matchCount === 1 ? '' : 's'}\`}
                  </h2>
                  <SegmentedControl label="Sort functions by" size="sm" value={sort} onChange={setSort}>
                    <SegmentedControlItem value="self" label="Own work" />
                    <SegmentedControlItem value="total" label="Total" />
                    {isComparing && <SegmentedControlItem value="change" label="Change" />}
                  </SegmentedControl>
                </div>
                <div {...stylex.props(s.row, s.rowHead)}>
                  <span>Function</span>
                  <span {...stylex.props(s.wideOnly)}>Source</span>
                  <span {...stylex.props(s.wideOnly)} />
                  <span {...stylex.props(s.end)}>Own work</span>
                  <span {...stylex.props(s.end)}>Total</span>
                  <span {...stylex.props(s.end, s.wideOnly)}>Since last</span>
                </div>
                {sorted.slice(0, 14).map(row => {
                  const delta = row.self - row.was;
                  return (
                    <button
                      key={row.name}
                      type="button"
                      aria-pressed={row.name === selected.name}
                      onClick={() => {
                        const widest = [...row.ids].sort((a, b) => boxes[b].total - boxes[a].total)[0];
                        if (!isInside(widest, zoomId)) setZoomId(0);
                        setSelectedId(widest);
                      }}
                      {...stylex.props(s.row, s.rowButton, row.name === selected.name && s.rowOn)}>
                      <span {...stylex.props(s.clip, s.code)} style={{fontSize: 12}}>
                        {row.name}
                      </span>
                      <span {...stylex.props(s.clip, s.quiet, s.wideOnly)}>{row.where}</span>
                      <span {...stylex.props(s.wideOnly)}>
                        <span
                          style={{
                            display: 'block',
                            height: 8,
                            width: \`\${((sort === 'total' ? row.total : row.self) / tallest) * 100}%\`,
                          }}
                          {...stylex.props(s.meterFill)}
                        />
                      </span>
                      <span {...stylex.props(s.end, s.num)}>{ms(row.self)}</span>
                      <span {...stylex.props(s.end, s.num, s.quiet)}>{ms(row.total)}</span>
                      <span
                        {...stylex.props(
                          s.end,
                          s.num,
                          s.wideOnly,
                          delta > 10 ? s.slower : delta < -10 ? s.faster : s.quiet,
                        )}>
                        {signed(delta)}
                      </span>
                    </button>
                  );
                })}
                {sorted.length === 0 && (
                  <div {...stylex.props(s.note, s.empty)}>
                    <p style={{margin: '0 0 12px'}}>Nothing in this profile matches “{query.trim()}”.</p>
                    <Button variant="secondary" size="sm" label="Clear search" onClick={() => setQuery('')} />
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          stacked ? undefined : (
            <LayoutPanel width={340} padding={5} hasDivider label="Selected frame">
              {inspector}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};