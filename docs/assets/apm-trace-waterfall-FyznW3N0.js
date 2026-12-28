var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Distributed Trace Waterfall: one slow checkout request, followed across five
 * services, with the time the customer actually waited on drawn in solid color.
 *
 * Frame: LayoutHeader (mark, service, copy trace ID) | LayoutContent: what
 * happened and how unusual it was, where the time went, then the waterfall
 * under a time ruler | LayoutPanel end 380: the selected span.
 *
 * Every number is computed from the span list: the critical path walks back
 * from the end of the root span, so its pieces always add up to the total.
 * Drag across the overview to zoom. Arrow keys walk the tree.
 *
 * Responsive contract:
 * - >=1120px: waterfall and span details side by side.
 * - <1120px: choosing a span opens its details in a drawer.
 * - <=680px: each span name sits above its own full-width bar.
 *
 * Container policy: rows and one ruler on the page. No cards.
 *
 * Fixture policy: one trace captured July 2, 2026. No clocks or randomness.
 */

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  CopyIcon,
  SearchIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type ServiceId = 'gateway' | 'checkout' | 'payments' | 'inventory' | 'postgres';
const SERVICES: Record<ServiceId, {name: string; color: string; soft: string}> = {
  gateway: {name: 'gateway', color: 'var(--tw-gateway)', soft: 'var(--tw-gateway-soft)'},
  checkout: {name: 'checkout', color: 'var(--tw-checkout)', soft: 'var(--tw-checkout-soft)'},
  payments: {name: 'payments', color: 'var(--tw-payments)', soft: 'var(--tw-payments-soft)'},
  inventory: {name: 'inventory', color: 'var(--tw-inventory)', soft: 'var(--tw-inventory-soft)'},
  postgres: {name: 'postgres', color: 'var(--tw-postgres)', soft: 'var(--tw-postgres-soft)'},
};
const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[];

interface Span {
  id: string;
  parent: string | null;
  service: ServiceId;
  name: string;
  /** Milliseconds from the start of the trace. */
  start: number;
  took: number;
  error?: {title: string; stack: string};
  sql?: string;
  tags: Array<[string, string]>;
}

const TRACE_ID = '7f3a9c2e51b04d8a';

const SPANS: Span[] = [
  {
    id: 'root',
    parent: null,
    service: 'gateway',
    name: 'POST /checkout',
    start: 0,
    took: 842,
    tags: [
      ['http.method', 'POST'],
      ['http.route', '/api/v1/checkout'],
      ['http.status_code', '200'],
      ['region', 'us-east-1'],
      ['version', 'gateway@2026.06.30'],
    ],
  },
  {
    id: 'route',
    parent: 'root',
    service: 'gateway',
    name: 'match route',
    start: 1,
    took: 6,
    tags: [
      ['route.match', 'checkout:8443'],
      ['tls.version', '1.3'],
    ],
  },
  {
    id: 'checkout',
    parent: 'root',
    service: 'checkout',
    name: 'POST /checkout',
    start: 8,
    took: 827,
    tags: [
      ['http.status_code', '200'],
      ['order.id', 'ord_9f27c1e4'],
      ['cart.items', '3'],
      ['version', 'checkout@4.18.2'],
    ],
  },
  {
    id: 'auth',
    parent: 'checkout',
    service: 'checkout',
    name: 'verify session',
    start: 10,
    took: 12,
    tags: [
      ['session.id', 'ses_c2d84a1b'],
      ['auth.method', 'jwt'],
    ],
  },
  {
    id: 'cart',
    parent: 'checkout',
    service: 'postgres',
    name: 'SELECT cart_items',
    start: 12,
    took: 9,
    sql: 'SELECT sku, qty, unit_cents\\nFROM cart_items\\nWHERE cart_id = $1',
    tags: [
      ['db.name', 'shop'],
      ['db.rows', '3'],
    ],
  },
  {
    id: 'reserve',
    parent: 'checkout',
    service: 'inventory',
    name: 'POST /reserve',
    start: 25,
    took: 74,
    tags: [
      ['http.status_code', '200'],
      ['reservation.id', 'rsv_51b8d902'],
      ['warehouse', 'ewr-04'],
      ['version', 'inventory@2.9.0'],
    ],
  },
  {
    id: 'stock',
    parent: 'reserve',
    service: 'postgres',
    name: 'SELECT stock_levels',
    start: 31,
    took: 38,
    sql: 'SELECT sku, qty\\nFROM stock_levels\\nWHERE sku = ANY($1)\\nFOR UPDATE',
    tags: [
      ['db.name', 'warehouse'],
      ['db.rows', '3'],
      ['db.lock_wait_ms', '22'],
    ],
  },
  {
    id: 'hold',
    parent: 'reserve',
    service: 'postgres',
    name: 'INSERT reservations',
    start: 71,
    took: 19,
    sql: 'INSERT INTO reservations (order_id, sku, qty)\\nVALUES ($1, $2, $3)',
    tags: [
      ['db.name', 'warehouse'],
      ['db.rows', '3'],
    ],
  },
  {
    id: 'charge',
    parent: 'checkout',
    service: 'payments',
    name: 'POST /charge',
    start: 106,
    took: 484,
    tags: [
      ['http.status_code', '201'],
      ['charge.id', 'chg_e07b3f55'],
      ['charge.amount', '148.50 USD'],
      ['version', 'payments@7.2.1'],
    ],
  },
  {
    id: 'intent',
    parent: 'charge',
    service: 'postgres',
    name: 'INSERT payment_intents',
    start: 114,
    took: 22,
    sql: "INSERT INTO payment_intents (charge_id, state)\\nVALUES ($1, 'pending')",
    tags: [
      ['db.name', 'payments'],
      ['db.rows', '1'],
    ],
  },
  {
    id: 'fraud',
    parent: 'charge',
    service: 'payments',
    name: 'score for fraud',
    start: 138,
    took: 96,
    tags: [
      ['fraud.score', '0.04'],
      ['fraud.model', 'shield-12'],
    ],
  },
  {
    id: 'try1',
    parent: 'charge',
    service: 'payments',
    name: 'authorize card, try 1',
    start: 138,
    took: 201,
    error: {
      title: 'Northpay did not answer within 200 ms',
      stack: \`UpstreamTimeout: POST northpay/authorize
  PspClient.authorize  psp/client.go:214
  Charge.run           charge/run.go:88
  PostCharge           handlers.go:141
caused by: i/o timeout
  pool us-east-1a, 48 of 48 in use\`,
    },
    tags: [
      ['peer.service', 'northpay'],
      ['http.status_code', '504'],
      ['error.type', 'UpstreamTimeout'],
      ['pool.in_use', '48 of 48'],
      ['retry.attempt', '1 of 3'],
    ],
  },
  {
    id: 'wait',
    parent: 'charge',
    service: 'payments',
    name: 'wait before retry',
    start: 339,
    took: 32,
    tags: [
      ['retry.policy', 'exponential'],
      ['retry.backoff_ms', '32'],
    ],
  },
  {
    id: 'try2',
    parent: 'charge',
    service: 'payments',
    name: 'authorize card, try 2',
    start: 371,
    took: 188,
    tags: [
      ['peer.service', 'northpay'],
      ['http.status_code', '200'],
      ['psp.auth_code', 'A6K42Q'],
      ['retry.attempt', '2 of 3'],
    ],
  },
  {
    id: 'settle',
    parent: 'charge',
    service: 'postgres',
    name: 'UPDATE payment_intents',
    start: 563,
    took: 17,
    sql: "UPDATE payment_intents\\nSET state = 'authorized'\\nWHERE charge_id = $1",
    tags: [
      ['db.name', 'payments'],
      ['db.rows', '1'],
    ],
  },
  {
    id: 'order',
    parent: 'checkout',
    service: 'postgres',
    name: 'INSERT orders',
    start: 596,
    took: 88,
    sql: 'INSERT INTO orders (id, user_id, total_cents)\\nVALUES ($1, $2, $3)',
    tags: [
      ['db.name', 'shop'],
      ['db.rows', '1'],
      ['db.lock_wait_ms', '61'],
    ],
  },
  {
    id: 'commit',
    parent: 'checkout',
    service: 'inventory',
    name: 'POST /commit',
    start: 688,
    took: 104,
    tags: [
      ['http.status_code', '200'],
      ['reservation.id', 'rsv_51b8d902'],
      ['version', 'inventory@2.9.0'],
    ],
  },
  {
    id: 'committed',
    parent: 'commit',
    service: 'postgres',
    name: 'UPDATE reservations',
    start: 699,
    took: 51,
    sql: "UPDATE reservations\\nSET state = 'committed'\\nWHERE order_id = $1",
    tags: [
      ['db.name', 'warehouse'],
      ['db.rows', '3'],
    ],
  },
  {
    id: 'publish',
    parent: 'checkout',
    service: 'checkout',
    name: 'publish order.confirmed',
    start: 690,
    took: 44,
    tags: [
      ['messaging.system', 'kafka'],
      ['messaging.topic', 'orders.confirmed.v2'],
    ],
  },
  {
    id: 'render',
    parent: 'checkout',
    service: 'checkout',
    name: 'write response',
    start: 798,
    took: 31,
    tags: [
      ['response.bytes', '2914'],
      ['content.type', 'application/json'],
    ],
  },
];

const spanOf = (id: string) => SPANS.find(span => span.id === id) as Span;
const ROOT = spanOf('root');
const TOTAL = ROOT.took;
const endOf = (span: Span) => span.start + span.took;
const childrenOf = (id: string) => SPANS.filter(span => span.parent === id);

function depthOf(span: Span): number {
  return span.parent === null ? 0 : 1 + depthOf(spanOf(span.parent));
}

/** Requests to this endpoint in the last hour, in 50 ms steps from 100 ms. */
const HISTOGRAM = [
  12, 86, 241, 398, 442, 371, 262, 168, 104, 71, 48, 33, 24, 17, 12, 9, 7, 5, 4, 3, 2,
];
const HIST_START = 100;
const HIST_STEP = 50;
const HIST_TOTAL = HISTOGRAM.reduce((sum, count) => sum + count, 0);
const HIST_END = HIST_START + HISTOGRAM.length * HIST_STEP;

function percentile(share: number): number {
  let seen = 0;
  for (let i = 0; i < HISTOGRAM.length; i++) {
    if (seen + HISTOGRAM[i] >= share * HIST_TOTAL) {
      const inside = (share * HIST_TOTAL - seen) / HISTOGRAM[i];
      return Math.round(HIST_START + (i + inside) * HIST_STEP);
    }
    seen += HISTOGRAM[i];
  }
  return HIST_END;
}
const FASTER = HISTOGRAM.reduce(
  (sum, count, i) => (HIST_START + (i + 1) * HIST_STEP <= TOTAL ? sum + count : sum),
  0,
);
const FASTER_SHARE = Math.floor((FASTER / HIST_TOTAL) * 100);

// ============= CRITICAL PATH =============

interface Piece {
  span: string;
  from: number;
  to: number;
}

/** Walks back from the end of a span, always into the child that finished last. */
function walkBack(span: Span, until: number, out: Piece[]) {
  let cursor = Math.min(endOf(span), until);
  const kids = childrenOf(span.id).sort((a, b) => endOf(b) - endOf(a));
  for (const kid of kids) {
    if (kid.start >= cursor) continue;
    const kidEnd = Math.min(endOf(kid), cursor);
    if (endOf(kid) > cursor) continue;
    if (cursor > kidEnd) out.push({span: span.id, from: kidEnd, to: cursor});
    walkBack(kid, kidEnd, out);
    cursor = kid.start;
  }
  if (cursor > span.start) out.push({span: span.id, from: span.start, to: cursor});
}
const PATH: Piece[] = [];
walkBack(ROOT, TOTAL, PATH);
PATH.reverse();

const lengthOf = (pieces: Piece[]) => pieces.reduce((sum, piece) => sum + piece.to - piece.from, 0);
const waitedOn = (id: string) => lengthOf(PATH.filter(piece => piece.span === id));
const waitedOnService = (id: ServiceId) =>
  lengthOf(PATH.filter(piece => spanOf(piece.span).service === id));

/** A span is on the path when it or anything under it was waited on. */
function isOnPath(span: Span): boolean {
  return waitedOn(span.id) > 0 || childrenOf(span.id).some(isOnPath);
}
/** Solid stretches of a bar: its own pieces and those of everything below. */
function solidPieces(span: Span): Piece[] {
  const ids = new Set<string>();
  const add = (one: Span) => {
    ids.add(one.id);
    childrenOf(one.id).forEach(add);
  };
  add(span);
  const merged: Piece[] = [];
  for (const piece of PATH) {
    if (!ids.has(piece.span)) continue;
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.to - piece.from) < 0.01) last.to = piece.to;
    else merged.push({...piece});
  }
  return merged;
}

const LOST = spanOf('try1').took + spanOf('wait').took;

// ============= HELPERS =============

const ms = (value: number) => \`\${Math.round(value)} ms\`;

function ticksFor(from: number, to: number, most: number): number[] {
  const steps = [5, 10, 20, 50, 100, 200, 400];
  const step = steps.find(size => (to - from) / size <= most) ?? 400;
  const out: number[] = [];
  for (let at = Math.ceil(from / step) * step; at < to - (to - from) * 0.06; at += step) out.push(at);
  return out;
}

function matches(span: Span, query: string): boolean {
  if (query === '') return true;
  const text = [span.name, span.service, ...span.tags.flat()].join(' ').toLowerCase();
  return query
    .toLowerCase()
    .split(/\\s+/)
    .every(word => text.includes(word));
}

/** Depth-first rows. Parents of a match stay so the tree still reads. */
function rowsFor(
  closed: ReadonlySet<string>,
  keep: (span: Span) => boolean,
): Array<{span: Span; isMatch: boolean}> {
  const holds = (span: Span): boolean => keep(span) || childrenOf(span.id).some(holds);
  const out: Array<{span: Span; isMatch: boolean}> = [];
  const visit = (span: Span) => {
    if (!holds(span)) return;
    out.push({span, isMatch: keep(span)});
    if (!closed.has(span.id)) childrenOf(span.id).forEach(visit);
  };
  visit(ROOT);
  return out;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 680px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#4B3BB3, #B9AEFF)',
  '--color-text-accent': 'light-dark(#4B3BB3, #B9AEFF)',
  '--color-icon-accent': 'light-dark(#4B3BB3, #B9AEFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B1246)',
  '--color-accent-muted': 'light-dark(rgba(75, 59, 179, 0.09), rgba(185, 174, 255, 0.15))',
  '--color-background-body': 'light-dark(#F5F6F8, #0E1014)',
  '--color-background-surface': 'light-dark(#FFFFFF, #15181E)',
  '--color-background-card': 'light-dark(#FFFFFF, #15181E)',
  '--color-text-secondary': 'light-dark(#59616E, #A3ABB8)',
  '--color-border': 'light-dark(#E3E6EB, #2A2F38)',
  '--color-border-emphasized': 'light-dark(#C9CED7, #434A57)',
  '--tw-gateway': 'light-dark(#5E6B80, #A9B5C9)',
  '--tw-gateway-soft': 'light-dark(#D5DAE2, #363E4B)',
  '--tw-checkout': 'light-dark(#2A6BDB, #74A7FF)',
  '--tw-checkout-soft': 'light-dark(#CBDCF8, #223A63)',
  '--tw-payments': 'light-dark(#C9640A, #FFAA5C)',
  '--tw-payments-soft': 'light-dark(#F8DCC0, #553413)',
  '--tw-inventory': 'light-dark(#1F8455, #62CF9A)',
  '--tw-inventory-soft': 'light-dark(#C6E8D7, #17422F)',
  '--tw-postgres': 'light-dark(#9A3F97, #E293DF)',
  '--tw-postgres-soft': 'light-dark(#EFD2EE, #492547)',
  '--tw-bad': 'light-dark(#C22A2A, #FF8E88)',
  '--tw-bad-soft': 'light-dark(#FDECEB, #3A1C1D)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    // Lines the mark up with the page text below it.
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  main: {backgroundColor: 'var(--color-background-surface)', minHeight: '100%'},
  pad: {paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},

  // ---- what happened ----
  story: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 40,
    rowGap: 'var(--spacing-4)',
    paddingBlockStart: {default: 24, [PHONE]: 18},
  },
  storyText: {flexGrow: 1, flexBasis: 320, maxWidth: 520},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  textLink: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    cursor: 'pointer',
    borderRadius: 3,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  hist: {width: {default: 330, [PHONE]: '100%'}, position: 'relative'},
  histSvg: {display: 'block', width: '100%', height: 48},
  histBar: {fill: 'var(--color-border-emphasized)'},
  histBarOn: {fill: 'var(--color-accent)'},
  histAxis: {
    position: 'relative',
    height: 18,
    marginBlockStart: 4,
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  histLabel: {position: 'absolute', whiteSpace: 'nowrap', transform: 'translateX(-50%)'},
  histNow: {color: 'var(--color-text-accent)', fontWeight: 650},

  // ---- where the time went ----
  split: {marginBlockStart: 'var(--spacing-5)'},
  splitBar: {display: 'flex', gap: 2, height: 12},
  splitPart: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  faded: {opacity: 0.28},
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 4,
    marginBlockStart: 6,
    marginInlineStart: -8,
  },
  legendItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    minHeight: 32,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  legendOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  legendMs: {color: 'var(--color-text-secondary)', fontWeight: 400},
  swatch: {width: 9, height: 9, borderRadius: 2.5, flexShrink: 0},

  // ---- tools ----
  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  search: {width: {default: 260, [PHONE]: '100%'}},
  toolsEnd: {marginInlineStart: 'auto'},

  // ---- waterfall ----
  sticky: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  lanes: {
    display: 'grid',
    gridTemplateColumns: {default: '272px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-3)',
  },
  overviewHint: {
    display: {default: 'block', [PHONE]: 'none'},
    alignSelf: 'center',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  overview: {
    position: 'relative',
    height: 44,
    borderRadius: 6,
    backgroundColor: 'var(--color-background-body)',
    cursor: 'col-resize',
    touchAction: 'none',
    userSelect: 'none',
    overflow: 'hidden',
  },
  overviewSvg: {display: 'block', width: '100%', height: '100%', pointerEvents: 'none'},
  shade: {
    position: 'absolute',
    insetBlock: 0,
    backgroundColor: 'var(--color-background-surface)',
    opacity: 0.72,
    pointerEvents: 'none',
  },
  window: {
    position: 'absolute',
    insetBlock: 0,
    boxSizing: 'border-box',
    borderInlineWidth: 2,
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-accent)',
    borderBlockWidth: 0,
    pointerEvents: 'none',
  },
  ruler: {
    position: 'relative',
    height: 26,
    fontSize: 12,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    gridColumn: {default: '2', [PHONE]: '1'},
  },
  tick: {position: 'absolute', whiteSpace: 'nowrap', paddingInlineStart: 5},
  rows: {position: 'relative', margin: 0, padding: 0, paddingBlockEnd: 40},
  row: {
    minHeight: {default: 32, [PHONE]: 50},
    alignItems: 'center',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowFaded: {opacity: 0.45},
  name: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    height: {default: 32, [PHONE]: 26},
    fontSize: 14,
  },
  guide: {
    alignSelf: 'stretch',
    width: 16,
    flexShrink: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    marginInlineStart: 8,
    marginInlineEnd: -8,
  },
  twist: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 24,
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  twistOpen: {transform: 'rotate(90deg)'},
  nameText: {
    marginInlineStart: 8,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  nameBad: {color: 'var(--tw-bad)', fontWeight: 600},
  lane: {
    position: 'relative',
    height: {default: 32, [PHONE]: 20},
    marginBlockEnd: {default: 0, [PHONE]: 6},
    overflow: 'hidden',
  },
  gridline: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border)',
  },
  bar: {
    position: 'absolute',
    insetBlockStart: {default: 9, [PHONE]: 3},
    height: 14,
    minWidth: 3,
    borderRadius: 3,
    overflow: 'hidden',
  },
  solid: {position: 'absolute', insetBlock: 0},
  took: {
    position: 'absolute',
    insetBlockStart: {default: 7, [PHONE]: 1},
    paddingInline: 7,
    fontSize: 12,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
  },
  tookIn: {color: 'var(--color-background-surface)', fontWeight: 600},
  key: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 18,
    rowGap: 4,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 7},
  keyBar: {width: 22, height: 9, borderRadius: 2.5},

  // ---- span details ----
  detail: {display: 'flex', flexDirection: 'column', gap: 26, padding: 'var(--spacing-5)'},
  detailService: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  detailTop: {display: 'flex', alignItems: 'flex-start', gap: 8},
  h2: {
    margin: 0,
    marginBlockStart: 2,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '27px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    overflowWrap: 'anywhere',
  },
  h3: {margin: 0, marginBlockEnd: 6, fontSize: 14, lineHeight: '20px', fontWeight: 650},
  place: {
    position: 'relative',
    height: 10,
    marginBlockStart: 14,
    borderRadius: 3,
    backgroundColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  placeBar: {position: 'absolute', insetBlock: 0, minWidth: 3, borderRadius: 3},
  facts: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    columnGap: 12,
    margin: 0,
    marginBlockStart: 12,
  },
  factName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  factValue: {
    margin: 0,
    fontSize: 18,
    lineHeight: '26px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  bad: {
    padding: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--tw-bad-soft)',
  },
  badTitle: {
    margin: 0,
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 650,
    color: 'var(--tw-bad)',
  },
  stack: {
    margin: 0,
    marginBlockStart: 8,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '19px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  tags: {margin: 0},
  tag: {
    display: 'grid',
    gridTemplateColumns: '144px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 6,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '19px',
  },
  tagKey: {color: 'var(--color-text-secondary)', overflowWrap: 'anywhere'},
  tagValue: {
    margin: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    overflowWrap: 'anywhere',
  },
  linkList: {listStyle: 'none', margin: 0, padding: 0, marginInline: -8},
  link: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 34,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  linkName: {
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  linkMs: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  copyCode: {fontFamily: 'var(--font-family-code)', fontSize: 13},
  hideOnPhone: {display: {default: 'inline', [PHONE]: 'none'}},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <rect x="6" y="7.5" width="13" height="3.2" rx="1.6" />
        <rect x="10" y="12.4" width="8" height="3.2" rx="1.6" opacity="0.62" />
        <rect x="14.5" y="17.3" width="7.5" height="3.2" rx="1.6" />
      </g>
    </svg>
  );
}

function Swatch({service}: {service: ServiceId}) {
  return (
    <span
      aria-hidden="true"
      {...stylex.props(s.swatch)}
      style={{backgroundColor: SERVICES[service].color}}
    />
  );
}

/** How long this endpoint usually takes, with this request marked. */
function UsualTime() {
  const tallest = Math.max(...HISTOGRAM);
  const at = (value: number) => ((value - HIST_START) / (HIST_END - HIST_START)) * 100;
  const own = Math.floor((TOTAL - HIST_START) / HIST_STEP);
  return (
    <figure
      {...stylex.props(s.hist)}
      style={{margin: 0}}
      aria-label={\`Half of requests finish in \${percentile(0.5)} ms. This one took \${TOTAL} ms, slower than \${FASTER_SHARE}% of them.\`}>
      <svg
        viewBox={\`0 0 \${HISTOGRAM.length * 10} 48\`}
        preserveAspectRatio="none"
        aria-hidden="true"
        {...stylex.props(s.histSvg)}>
        {HISTOGRAM.map((count, i) => {
          const height = Math.max(1.5, Math.sqrt(count / tallest) * 44);
          return (
            <rect
              key={i}
              x={i * 10 + 1}
              width={8}
              y={48 - height}
              height={height}
              rx="1"
              {...stylex.props(s.histBar)}
            />
          );
        })}
        <rect x={own * 10 + 1} width={8} height={48} rx="1" {...stylex.props(s.histBarOn)} />
      </svg>
      <div aria-hidden="true" {...stylex.props(s.histAxis)}>
        <span {...stylex.props(s.histLabel)} style={{insetInlineStart: \`\${at(percentile(0.5))}%\`}}>
          Usually {percentile(0.5)} ms
        </span>
        <span
          {...stylex.props(s.histLabel, s.histNow)}
          style={{insetInlineStart: \`\${at(HIST_START + (own + 0.5) * HIST_STEP)}%\`}}>
          This one
        </span>
      </div>
    </figure>
  );
}

interface OverviewProps {
  range: [number, number];
  onRange: (range: [number, number]) => void;
}

/** The whole trace in 44px. Dragging across it sets the visible window. */
function Overview({range, onRange}: OverviewProps) {
  const origin = useRef<number | null>(null);
  const isZoomed = range[0] > 0 || range[1] < TOTAL;
  const msAt = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    return share * TOTAL;
  };
  return (
    <div
      role="img"
      aria-label={\`Showing \${ms(range[0])} to \${ms(range[1])} of the trace\`}
      {...stylex.props(s.overview)}
      onPointerDown={event => {
        origin.current = msAt(event);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (origin.current === null) return;
        const here = msAt(event);
        const from = Math.min(origin.current, here);
        const to = Math.max(origin.current, here);
        if (to - from >= 20) onRange([from, to]);
      }}
      onPointerUp={() => {
        origin.current = null;
      }}
      onDoubleClick={() => onRange([0, TOTAL])}>
      <svg
        viewBox={\`0 0 \${TOTAL} \${SPANS.length * 2 + 4}\`}
        preserveAspectRatio="none"
        aria-hidden="true"
        {...stylex.props(s.overviewSvg)}>
        {SPANS.map((span, i) => (
          <rect
            key={span.id}
            x={span.start}
            y={2.3 + i * 2}
            width={Math.max(span.took, 3)}
            height={1.4}
            style={{fill: span.error ? 'var(--tw-bad)' : SERVICES[span.service].color}}
          />
        ))}
      </svg>
      {isZoomed && (
        <>
          <span
            {...stylex.props(s.shade)}
            style={{insetInlineStart: 0, width: \`\${(range[0] / TOTAL) * 100}%\`}}
          />
          <span
            {...stylex.props(s.shade)}
            style={{insetInlineEnd: 0, width: \`\${(1 - range[1] / TOTAL) * 100}%\`}}
          />
          <span
            {...stylex.props(s.window)}
            style={{
              insetInlineStart: \`\${(range[0] / TOTAL) * 100}%\`,
              width: \`\${((range[1] - range[0]) / TOTAL) * 100}%\`,
            }}
          />
        </>
      )}
    </div>
  );
}

interface RowProps {
  span: Span;
  range: [number, number];
  ticks: number[];
  isOn: boolean;
  isTabStop: boolean;
  isMatch: boolean;
  isClosed: boolean;
  onSelect: () => void;
  onToggle: () => void;
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void;
}

function SpanRow({
  span,
  range,
  ticks,
  isOn,
  isTabStop,
  isMatch,
  isClosed,
  onSelect,
  onToggle,
  onKey,
}: RowProps) {
  const depth = depthOf(span);
  const hasKids = childrenOf(span.id).length > 0;
  const size = range[1] - range[0];
  const at = (value: number) => ((value - range[0]) / size) * 100;
  const left = at(span.start);
  const right = at(endOf(span));
  const seenLeft = Math.max(left, 0);
  const seenRight = Math.min(right, 100);
  const isSeen = right > 0 && left < 100;
  const isWideBar = seenRight - seenLeft > 14;
  const isLate = seenRight > 88;
  const service = SERVICES[span.service];
  const color = span.error ? 'var(--tw-bad)' : service.color;
  const solids = solidPieces(span);
  const isSolid = solids.length > 0;
  const labelIn = isWideBar && isSolid && Math.abs(solids[0].from - span.start) < 1;

  let label: CSSProperties = {insetInlineStart: \`\${seenRight}%\`};
  if (isWideBar) label = {insetInlineStart: \`\${seenLeft}%\`};
  else if (isLate) label = {insetInlineEnd: \`\${100 - seenLeft}%\`};

  return (
    <div
      role="treeitem"
      id={\`span-\${span.id}\`}
      aria-level={depth + 1}
      aria-selected={isOn}
      aria-expanded={hasKids ? !isClosed : undefined}
      aria-label={\`\${span.name}, \${service.name}, \${ms(span.took)}\${span.error ? ', failed' : ''}\`}
      tabIndex={isTabStop ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKey}
      {...stylex.props(s.lanes, s.pad, s.row, isOn && s.rowOn, !isMatch && s.rowFaded)}>
      <span {...stylex.props(s.name)}>
        {Array.from({length: depth}, (_, i) => (
          <span key={i} {...stylex.props(s.guide)} />
        ))}
        <span
          {...stylex.props(s.twist, hasKids && !isClosed && s.twistOpen)}
          onClick={event => {
            if (!hasKids) return;
            event.stopPropagation();
            onToggle();
          }}>
          {hasKids && (
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              <path
                d="M4.5 2.75 7.75 6 4.5 9.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
        <Swatch service={span.service} />
        <span {...stylex.props(s.nameText, span.error && s.nameBad)}>{span.name}</span>
      </span>
      <span {...stylex.props(s.lane)}>
        {ticks.map(tick => (
          <span
            key={tick}
            {...stylex.props(s.gridline)}
            style={{insetInlineStart: \`\${at(tick)}%\`}}
          />
        ))}
        {isSeen && (
          <>
            <span
              {...stylex.props(s.bar)}
              style={{
                insetInlineStart: \`\${left}%\`,
                width: \`\${right - left}%\`,
                backgroundColor: service.soft,
              }}>
              {solids.map(piece => (
                <span
                  key={piece.from}
                  {...stylex.props(s.solid)}
                  style={{
                    insetInlineStart: \`\${((piece.from - span.start) / span.took) * 100}%\`,
                    width: \`\${((piece.to - piece.from) / span.took) * 100}%\`,
                    backgroundColor: color,
                  }}
                />
              ))}
            </span>
            <span {...stylex.props(s.took, labelIn && s.tookIn)} style={label}>
              {ms(span.took)}
            </span>
          </>
        )}
      </span>
    </div>
  );
}

interface DetailProps {
  span: Span;
  onSelect: (id: string) => void;
  onZoom: () => void;
}

function SpanDetail({span, onSelect, onZoom}: DetailProps) {
  const service = SERVICES[span.service];
  const kids = childrenOf(span.id);
  const waited = waitedOn(span.id);
  const color = span.error ? 'var(--tw-bad)' : service.color;
  const near = [...(span.parent ? [spanOf(span.parent)] : []), ...kids];
  return (
    <div {...stylex.props(s.detail)}>
      <section aria-label="Span">
        <div {...stylex.props(s.detailTop)}>
          <div {...stylex.props(s.grow)}>
            <span {...stylex.props(s.detailService)}>
              <Swatch service={span.service} />
              {service.name}
            </span>
            <h2 {...stylex.props(s.h2)}>{span.name}</h2>
          </div>
          <IconButton
            label="Zoom to this span"
            tooltip="Zoom to this span"
            variant="ghost"
            icon={<Icon icon={ZoomInIcon} size="sm" />}
            onClick={onZoom}
          />
        </div>
        <div aria-hidden="true" {...stylex.props(s.place)}>
          <span
            {...stylex.props(s.placeBar)}
            style={{
              insetInlineStart: \`\${(span.start / TOTAL) * 100}%\`,
              width: \`\${(span.took / TOTAL) * 100}%\`,
              backgroundColor: color,
            }}
          />
        </div>
        <dl {...stylex.props(s.facts)}>
          <div>
            <dt {...stylex.props(s.factName)}>Took</dt>
            <dd {...stylex.props(s.factValue)}>{ms(span.took)}</dd>
          </div>
          <div>
            <dt {...stylex.props(s.factName)}>Started at</dt>
            <dd {...stylex.props(s.factValue)}>{ms(span.start)}</dd>
          </div>
          <div>
            <dt {...stylex.props(s.factName)}>Held things up</dt>
            <dd {...stylex.props(s.factValue)}>{ms(waited)}</dd>
          </div>
        </dl>
      </section>
      {span.error && (
        <section aria-label="Error" {...stylex.props(s.bad)}>
          <p {...stylex.props(s.badTitle)}>{span.error.title}</p>
          <pre {...stylex.props(s.stack)}>{span.error.stack}</pre>
        </section>
      )}
      {span.sql && (
        <section aria-label="Query">
          <h3 {...stylex.props(s.h3)}>Query</h3>
          <CodeBlock code={span.sql} language="sql" size="sm" isWrapped hasCopyButton={false} />
        </section>
      )}
      <section aria-label="Attributes">
        <h3 {...stylex.props(s.h3)}>Attributes</h3>
        <dl {...stylex.props(s.tags)}>
          {span.tags.map(([key, value]) => (
            <div key={key} {...stylex.props(s.tag)}>
              <dt {...stylex.props(s.tagKey)}>{key}</dt>
              <dd {...stylex.props(s.tagValue)}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label="Related spans">
        <h3 {...stylex.props(s.h3)}>
          {span.parent === null ? 'Calls' : kids.length > 0 ? 'Called by, and calls' : 'Called by'}
        </h3>
        <ul {...stylex.props(s.linkList)}>
          {near.map(other => (
            <li key={other.id}>
              <button type="button" {...stylex.props(s.link)} onClick={() => onSelect(other.id)}>
                <Swatch service={other.service} />
                <span {...stylex.props(s.linkName, other.error && s.nameBad)}>{other.name}</span>
                <span {...stylex.props(s.linkMs)}>{ms(other.took)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function ApmTraceWaterfallTemplate() {
  const isWide = useMediaQuery('(min-width: 1120px)');
  const isPhone = useMediaQuery('(max-width: 680px)');
  const [selected, setSelected] = useState('try1');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [service, setService] = useState<ServiceId | null>(null);
  const [query, setQuery] = useState('');
  const [isPathOnly, setIsPathOnly] = useState(false);
  const [range, setRange] = useState<[number, number]>([0, TOTAL]);
  const [isCopied, setIsCopied] = useState(false);

  const rows = useMemo(
    () =>
      rowsFor(
        closed,
        span =>
          matches(span, query.trim()) &&
          (service === null || span.service === service) &&
          (!isPathOnly || isOnPath(span)),
      ),
    [closed, query, service, isPathOnly],
  );
  const ticks = ticksFor(range[0], range[1], isPhone ? 4 : 9);
  const isZoomed = range[0] > 0 || range[1] < TOTAL;
  const current = spanOf(selected);
  const focusable = rows.some(row => row.span.id === selected) ? selected : rows[0]?.span.id;

  const select = (id: string) => {
    // Open every parent so a jump always lands on a visible row.
    setClosed(prev => {
      const next = new Set(prev);
      for (let at = spanOf(id).parent; at !== null; at = spanOf(at).parent) next.delete(at);
      return next;
    });
    setSelected(id);
    if (!isWide) setIsDrawerOpen(true);
  };
  const toggle = (id: string) =>
    setClosed(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const focusRow = (id: string) => {
    setSelected(id);
    document.getElementById(\`span-\${id}\`)?.focus();
  };
  const onKey = (span: Span) => (event: KeyboardEvent<HTMLDivElement>) => {
    const index = rows.findIndex(row => row.span.id === span.id);
    const hasKids = childrenOf(span.id).length > 0;
    let target: string | null = null;
    if (event.key === 'ArrowDown') target = rows[index + 1]?.span.id ?? null;
    else if (event.key === 'ArrowUp') target = rows[index - 1]?.span.id ?? null;
    else if (event.key === 'ArrowRight') {
      if (hasKids && closed.has(span.id)) toggle(span.id);
      else if (hasKids) target = rows[index + 1]?.span.id ?? null;
    } else if (event.key === 'ArrowLeft') {
      if (hasKids && !closed.has(span.id)) toggle(span.id);
      else target = span.parent;
    } else if (event.key === 'Enter' || event.key === ' ') select(span.id);
    else return;
    event.preventDefault();
    if (target) focusRow(target);
  };
  const zoomTo = (span: Span) => {
    const pad = Math.max(span.took * 0.15, 10);
    setRange([Math.max(0, span.start - pad), Math.min(TOTAL, endOf(span) + pad)]);
    setIsDrawerOpen(false);
  };
  const clear = () => {
    setQuery('');
    setService(null);
    setIsPathOnly(false);
  };

  const detail = <SpanDetail span={current} onSelect={select} onZoom={() => zoomTo(current)} />;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Spanline
                </Heading>
              </div>
              <Button
                label={isCopied ? 'Copied trace ID' : \`Copy trace ID \${TRACE_ID}\`}
                variant="ghost"
                icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
                onClick={() => {
                  void navigator.clipboard?.writeText(TRACE_ID).catch(() => undefined);
                  setIsCopied(true);
                }}>
                {isCopied ? 'Copied' : <span {...stylex.props(s.copyCode)}>{TRACE_ID}</span>}
              </Button>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Trace">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.pad)}>
                <div {...stylex.props(s.story)}>
                  <div {...stylex.props(s.storyText)}>
                    <h1 {...stylex.props(s.h1)}>This checkout took {TOTAL} ms</h1>
                    <p {...stylex.props(s.lead)}>
                      The first card authorization{' '}
                      <button
                        type="button"
                        {...stylex.props(s.textLink)}
                        onClick={() => select('try1')}>
                        timed out
                      </button>
                      , and trying again cost the customer {LOST} ms. {FASTER_SHARE}% of checkouts
                      in the last hour were faster.
                    </p>
                  </div>
                  <UsualTime />
                </div>
                <section aria-label="Where the time went" {...stylex.props(s.split)}>
                  <div aria-hidden="true" {...stylex.props(s.splitBar)}>
                    {SERVICE_IDS.map(id => (
                      <span
                        key={id}
                        {...stylex.props(
                          s.splitPart,
                          service !== null && service !== id && s.faded,
                        )}
                        style={{
                          flexGrow: waitedOnService(id),
                          flexBasis: 0,
                          backgroundColor: SERVICES[id].color,
                        }}
                      />
                    ))}
                  </div>
                  <div {...stylex.props(s.legend)}>
                    {SERVICE_IDS.map(id => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={service === id}
                        {...stylex.props(s.legendItem, service === id && s.legendOn)}
                        onClick={() => setService(service === id ? null : id)}>
                        <Swatch service={id} />
                        {SERVICES[id].name}
                        <span {...stylex.props(s.legendMs)}>{ms(waitedOnService(id))}</span>
                      </button>
                    ))}
                  </div>
                </section>
                <div {...stylex.props(s.tools)}>
                  <div {...stylex.props(s.search)}>
                    <TextInput
                      label="Find a span"
                      isLabelHidden
                      width="100%"
                      placeholder="Find a span"
                      startIcon={SearchIcon}
                      hasClear
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  <Switch
                    label="Only what held it up"
                    value={isPathOnly}
                    onChange={setIsPathOnly}
                  />
                  <div {...stylex.props(s.toolsEnd)}>
                    {isZoomed ? (
                      <Button
                        label="Show whole trace"
                        size="sm"
                        icon={<Icon icon={ZoomOutIcon} size="sm" />}
                        onClick={() => setRange([0, TOTAL])}
                      />
                    ) : (
                      <span {...stylex.props(s.key)}>
                        <span {...stylex.props(s.keyItem)}>
                          <span
                            {...stylex.props(s.keyBar)}
                            style={{backgroundColor: 'var(--tw-gateway)'}}
                          />
                          Customer waited
                        </span>
                        <span {...stylex.props(s.keyItem)}>
                          <span
                            {...stylex.props(s.keyBar)}
                            style={{backgroundColor: 'var(--tw-gateway-soft)'}}
                          />
                          Ran alongside
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.sticky)}>
                <div {...stylex.props(s.lanes, s.pad)}>
                  <span {...stylex.props(s.overviewHint)}>Drag across to zoom in</span>
                  <Overview range={range} onRange={setRange} />
                  <div aria-hidden="true" {...stylex.props(s.ruler)}>
                    {ticks.map(tick => (
                      <span
                        key={tick}
                        {...stylex.props(s.tick)}
                        style={{
                          insetInlineStart: \`\${((tick - range[0]) / (range[1] - range[0])) * 100}%\`,
                          paddingInlineStart: tick === range[0] ? 0 : undefined,
                        }}>
                        {tick} ms
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {rows.length === 0 ? (
                <EmptyState
                  title="No spans match"
                  description="Try a service name, a route, or part of an attribute."
                  actions={
                    <Button
                      label="Show all spans"
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={clear}
                    />
                  }
                />
              ) : (
                <div role="tree" aria-label="Spans" {...stylex.props(s.rows)}>
                  {rows.map(({span, isMatch}) => (
                    <SpanRow
                      key={span.id}
                      span={span}
                      range={range}
                      ticks={ticks}
                      isOn={span.id === selected}
                      isTabStop={span.id === focusable}
                      isMatch={isMatch}
                      isClosed={closed.has(span.id)}
                      onSelect={() => select(span.id)}
                      onToggle={() => toggle(span.id)}
                      onKey={onKey(span)}
                    />
                  ))}
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel
              hasDivider
              width={380}
              padding={0}
              role="complementary"
              label="Span details">
              {detail}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          label="Span details"
          width={400}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}>
          <div style={{display: 'flex', justifyContent: 'flex-end', padding: '12px 12px 0'}}>
            <IconButton
              label="Close"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setIsDrawerOpen(false)}
            />
          </div>
          {detail}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};