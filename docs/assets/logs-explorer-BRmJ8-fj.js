var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Logs Explorer — production log search for an on-call engineer.
 *
 * Frame: LayoutHeader (product mark, environment, live tail) | facet rail
 * (LayoutPanel start, 236px) | workspace (query bar, severity histogram that
 * doubles as a time scrubber, then a dense log stream or its pattern rollup).
 *
 * Responsive contract:
 * - >=1000px: facet rail is docked; stream rows are one 28px line with time,
 *   severity, service, message, host, and duration columns.
 * - 700-999px: the rail moves into a Drawer behind the Filters button; the
 *   host column drops.
 * - <700px: rows become two lines (meta, then message, clamped to two lines);
 *   the query bar takes its own row; the expanded payload stacks.
 * - Only the stream scrolls. Nothing pans horizontally at any width.
 *
 * Container policy: rows and hairlines, no cards. The expanded payload is the
 * only inset surface.
 *
 * Fixture policy: one hour of logs is generated at module scope from an
 * integer hash. Live tail moves a virtual clock through that fixed hour, so
 * every run shows the same lines. No clocks, randomness, or network assets.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  FilterIcon,
  ListFilterIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  SearchXIcon,
  TimerIcon,
  WaypointsIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Level = 'error' | 'warn' | 'info' | 'debug';
type JsonValue = string | number | boolean | null | {[key: string]: JsonValue};

interface LogRow {
  id: string;
  /** Milliseconds since midnight UTC. */
  t: number;
  level: Level;
  service: string;
  message: string;
  pattern: string;
  host: string;
  region: string;
  version: string;
  traceId: string;
  durationMs: number | null;
  status: number | null;
  extra: {[key: string]: JsonValue};
}

interface LogTemplate {
  service: string;
  level: Level;
  /** Relative weight in steady state, and during the billing incident. */
  weight: [number, number];
  pattern: string;
  /** Duration range in ms; null for lines that do not time anything. */
  duration: [number, number] | null;
  status?: number;
  extra?: (h: (salt: number) => number) => {[key: string]: JsonValue};
}

const LEVELS: Level[] = ['error', 'warn', 'info', 'debug'];
const LEVEL_LABEL: Record<Level, string> = {
  error: 'Error',
  warn: 'Warn',
  info: 'Info',
  debug: 'Debug',
};
const SERVICES = ['api-gateway', 'billing', 'auth', 'worker', 'webhooks'];
const REGIONS = ['us-east-1', 'us-west-2', 'eu-west-1'];

const TEMPLATES: LogTemplate[] = [
  {
    service: 'api-gateway',
    level: 'info',
    weight: [22, 14],
    pattern: 'GET /v1/projects/{id} 200 OK',
    duration: [18, 96],
    status: 200,
    extra: h => ({
      http: {method: 'GET', route: '/v1/projects/:id', bytes: 820 + Math.floor(h(4) * 9000)},
    }),
  },
  {
    service: 'api-gateway',
    level: 'info',
    weight: [12, 7],
    pattern: 'POST /v1/deployments 201 Created',
    duration: [84, 240],
    status: 201,
    extra: h => ({
      http: {method: 'POST', route: '/v1/deployments', bytes: 310 + Math.floor(h(4) * 900)},
    }),
  },
  {
    service: 'api-gateway',
    level: 'warn',
    weight: [2, 9],
    pattern: 'upstream billing exceeded 1500ms latency budget',
    duration: [1510, 2900],
    status: 200,
    extra: () => ({upstream: {service: 'billing', budget_ms: 1500, retries: 1}}),
  },
  {
    service: 'api-gateway',
    level: 'error',
    weight: [0, 8],
    pattern: 'POST /v1/invoices/{id}/pay 504 Gateway Timeout',
    duration: [5000, 5040],
    status: 504,
    extra: () => ({
      http: {method: 'POST', route: '/v1/invoices/:id/pay', bytes: 0},
      error: {kind: 'UpstreamTimeout', message: 'billing did not respond in 5000ms'},
    }),
  },
  {
    service: 'billing',
    level: 'info',
    weight: [11, 5],
    pattern: 'charge succeeded for inv_{id}',
    duration: [180, 420],
    status: 200,
    extra: h => ({
      payment: {
        amount_cents: 1900 + Math.floor(h(5) * 48000),
        currency: 'usd',
        attempt: 1,
        captured: true,
      },
    }),
  },
  {
    service: 'billing',
    level: 'warn',
    weight: [1, 10],
    pattern: 'connection pool saturated: 20/20 in use, waiters queued',
    duration: null,
    extra: h => ({db: {pool: 'billing-primary', in_use: 20, max: 20, waiting: 3 + Math.floor(h(6) * 40)}}),
  },
  {
    service: 'billing',
    level: 'error',
    weight: [0, 15],
    pattern: 'charge failed for inv_{id}: could not acquire connection within 3000ms',
    duration: [3000, 3060],
    status: 503,
    extra: h => ({
      db: {pool: 'billing-primary', in_use: 20, max: 20, waiting: 12 + Math.floor(h(6) * 30)},
      error: {
        kind: 'PoolTimeoutError',
        message: 'could not acquire connection within 3000ms',
        retryable: true,
      },
    }),
  },
  {
    service: 'auth',
    level: 'debug',
    weight: [14, 8],
    pattern: 'token cache hit for sess_{id}',
    duration: [1, 4],
    extra: () => ({cache: {name: 'session-tokens', hit: true, ttl_s: 840}}),
  },
  {
    service: 'auth',
    level: 'info',
    weight: [8, 5],
    pattern: 'session refreshed for user u_{id}',
    duration: [12, 48],
    status: 200,
    extra: () => ({session: {provider: 'okta', mfa: true}}),
  },
  {
    service: 'auth',
    level: 'warn',
    weight: [2, 1],
    pattern: 'rate limit at 85% for key ak_{id}',
    duration: null,
    extra: () => ({limit: {window_s: 60, used: 510, max: 600}}),
  },
  {
    service: 'worker',
    level: 'info',
    weight: [9, 6],
    pattern: 'job invoice-sync-{id} completed',
    duration: [900, 4100],
    extra: h => ({job: {queue: 'invoices', attempt: 1, rows: 40 + Math.floor(h(7) * 700)}}),
  },
  {
    service: 'worker',
    level: 'debug',
    weight: [7, 5],
    pattern: 'job usage-rollup-{id} dequeued',
    duration: null,
    extra: h => ({job: {queue: 'usage', attempt: 1, lag_ms: Math.floor(h(7) * 900)}}),
  },
  {
    service: 'worker',
    level: 'error',
    weight: [0.7, 3],
    pattern: 'job usage-rollup-{id} failed: table usage_daily is locked',
    duration: [2000, 2300],
    extra: () => ({
      job: {queue: 'usage', attempt: 2, max_attempts: 5},
      error: {kind: 'LockTimeout', message: 'table usage_daily is locked', retryable: true},
    }),
  },
  {
    service: 'webhooks',
    level: 'info',
    weight: [8, 5],
    pattern: 'delivered invoice.paid to endpoint we_{id}',
    duration: [90, 460],
    status: 200,
    extra: () => ({webhook: {event: 'invoice.paid', attempt: 1}}),
  },
  {
    service: 'webhooks',
    level: 'warn',
    weight: [1.5, 3],
    pattern: 'slow delivery to endpoint we_{id}, scheduling retry',
    duration: [2100, 3900],
    status: 200,
    extra: () => ({webhook: {event: 'invoice.payment_failed', attempt: 2, backoff_s: 30}}),
  },
];

const VERSIONS: Record<string, string> = {
  'api-gateway': '4.18.2',
  billing: '2.31.0',
  auth: '7.4.1',
  worker: '1.92.5',
  webhooks: '3.0.8',
};

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const MIN = 60_000;
const START = 14 * 60 * MIN;
/** The virtual "now" when the page opens. Live tail runs on from here. */
const OPEN_AT = START + 30 * MIN;
const SCRIPT_END = START + 60 * MIN;
const INCIDENT: [number, number] = [START + 23.4 * MIN, START + 28.6 * MIN];

function buildLogs(): LogRow[] {
  const rows: LogRow[] = [];
  let t = START;
  for (let i = 0; t < SCRIPT_END; i++) {
    const h = (salt: number) => hash(i * 31 + salt * 7919);
    const isIncident = t > INCIDENT[0] && t < INCIDENT[1];
    t += Math.round((200 + 2000 * h(1)) / (isIncident ? 2.3 : 1));
    // The incident leaves a thin tail of failures behind it.
    const column = isIncident || (t > INCIDENT[1] && h(9) < 0.16) ? 1 : 0;
    const total = TEMPLATES.reduce((sum, tpl) => sum + tpl.weight[column], 0);
    let pick = h(2) * total;
    const template =
      TEMPLATES.find(tpl => (pick -= tpl.weight[column]) < 0) ?? TEMPLATES[0];
    const region = REGIONS[Math.floor(h(3) ** 1.5 * REGIONS.length)];
    const id = (1000 + Math.floor(h(8) * 89000)).toString(36).padStart(4, '0');
    const range = template.duration;
    rows.push({
      id: \`log-\${i}\`,
      t,
      level: template.level,
      service: template.service,
      message: template.pattern.replace('{id}', id),
      pattern: template.pattern,
      host: \`\${template.service.slice(0, 3)}-\${region.slice(3, 5)}\${1 + Math.floor(h(10) * 6)}\`,
      region,
      version: VERSIONS[template.service],
      traceId: Math.floor(h(11) * 0xffffffff)
        .toString(16)
        .padStart(8, '0'),
      durationMs: range == null ? null : Math.round(range[0] + (range[1] - range[0]) * h(12)),
      status: template.status ?? null,
      extra: template.extra?.(h) ?? {},
    });
  }
  return rows;
}

const ALL_LOGS = buildLogs();

const RANGES = [
  {value: '5', label: '5m', minutes: 5, bucket: 5_000},
  {value: '15', label: '15m', minutes: 15, bucket: 15_000},
  {value: '30', label: '30m', minutes: 30, bucket: 30_000},
];

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

function clock(t: number, hasMs = false): string {
  const base = \`\${pad(Math.floor(t / 3_600_000))}:\${pad(Math.floor(t / MIN) % 60)}:\${pad(
    Math.floor(t / 1000) % 60,
  )}\`;
  return hasMs ? \`\${base}.\${pad(t % 1000, 3)}\` : base;
}

function formatDuration(ms: number): string {
  return ms >= 1000 ? \`\${(ms / 1000).toFixed(2)}s\` : \`\${ms}ms\`;
}

const integer = new Intl.NumberFormat('en-US');

// ============= FILTERING =============

const FILTER_KEYS = [
  'level',
  'service',
  'region',
  'host',
  'version',
  'status',
  'trace_id',
  'pattern',
] as const;
type FilterKey = (typeof FILTER_KEYS)[number];
interface Filter {
  key: FilterKey;
  value: string;
}

function valueOf(row: LogRow, key: FilterKey): string {
  switch (key) {
    case 'trace_id':
      return row.traceId;
    case 'status':
      return String(row.status ?? '');
    default:
      return row[key];
  }
}

/** Values of one key are OR-ed together; different keys are AND-ed. */
function matches(row: LogRow, filters: Filter[], text: string, skip?: FilterKey): boolean {
  for (const key of FILTER_KEYS) {
    if (key === skip) continue;
    const wanted = filters.filter(f => f.key === key);
    if (wanted.length > 0 && !wanted.some(f => f.value === valueOf(row, key))) return false;
  }
  if (text === '') return true;
  const haystack = \`\${row.message} \${row.service} \${row.host} \${row.traceId}\`.toLowerCase();
  return text
    .toLowerCase()
    .split(/\\s+/)
    .every(word => haystack.includes(word));
}

/** Splits a typed query into \`key:value\` filters and leftover free text. */
function parseQuery(query: string): {filters: Filter[]; text: string} {
  const filters: Filter[] = [];
  const words: string[] = [];
  for (const word of query.trim().split(/\\s+/)) {
    const [key, ...rest] = word.split(':');
    const value = rest.join(':');
    if (value !== '' && (FILTER_KEYS as readonly string[]).includes(key)) {
      filters.push({key: key as FilterKey, value});
    } else if (word !== '') {
      words.push(word);
    }
  }
  return {filters, text: words.join(' ')};
}

// ============= STYLES =============

const NARROW = '@media (max-width: 699px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const BRAND = 'var(--lx-brand)';

/**
 * Scheme-aware pairs live on the page root as custom properties, because some
 * StyleX pipelines downlevel light-dark() inside stylex.create.
 */
const PALETTE = {
  '--lx-brand': 'light-dark(#0B7A75, #4FD1C5)',
  '--lx-brand-soft': 'light-dark(#7FB9B5, #3C7F7A)',
  '--lx-brand-wash': 'light-dark(rgba(11, 122, 117, 0.08), rgba(79, 209, 197, 0.12))',
  '--lx-flash': 'light-dark(rgba(11, 122, 117, 0.2), rgba(79, 209, 197, 0.22))',
  '--lx-hairline': 'light-dark(rgba(5, 54, 89, 0.06), rgba(242, 244, 246, 0.06))',
  '--lx-quiet': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.09))',
  '--lx-inset': 'light-dark(#F6F8FB, #18181A)',
  '--lx-error-solid': 'light-dark(#D5152F, #D92C45)',
  '--lx-error-row': 'light-dark(rgba(227, 25, 59, 0.045), rgba(245, 57, 79, 0.08))',
  '--lx-error-row-hover': 'light-dark(rgba(227, 25, 59, 0.09), rgba(245, 57, 79, 0.14))',
  '--lx-mark': 'light-dark(#FFE58A, #6B5300)',
  '--lx-key': 'light-dark(#0B5F5B, #7FDDD3)',
  '--lx-string': 'light-dark(#8A4B08, #F0B775)',
  '--lx-number': 'light-dark(#5A2CC9, #BBA6FF)',
  '--lx-atom': 'light-dark(#B0205E, #FF9BC4)',
} as CSSProperties;

const LEVEL_FILL: Record<Level, string> = {
  error: 'var(--color-error)',
  warn: 'var(--color-warning)',
  info: 'light-dark(#8FB4E8, #4A73AE)',
  debug: 'light-dark(#CFD8E3, #444A54)',
};

const flash = stylex.keyframes({
  from: {backgroundColor: 'var(--lx-flash)'},
  to: {backgroundColor: 'transparent'},
});
const pulse = stylex.keyframes({
  '0%': {transform: 'scale(1)', opacity: 0.7},
  '100%': {transform: 'scale(2.6)', opacity: 0},
});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  mark: {width: 28, height: 28, flexShrink: 0, color: BRAND},
  titleBlock: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    minWidth: 0,
    marginInlineEnd: 'auto',
  },
  env: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  nowClock: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'inline', [NARROW]: 'none'},
  },
  tail: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 32,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  tailOn: {
    borderColor: BRAND,
    color: BRAND,
    backgroundColor: 'var(--lx-brand-wash)',
  },
  liveDot: {
    position: 'relative',
    width: 8,
    height: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'currentColor',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'var(--radius-full)',
      backgroundColor: 'currentColor',
      animationName: {default: pulse, [REDUCED]: 'none'},
      animationDuration: '1.6s',
      animationIterationCount: 'infinite',
      animationTimingFunction: 'ease-out',
    },
  },

  // ---- facets ----
  drawerHead: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  facets: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  facetHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
    marginBlockEnd: 'var(--spacing-1)',
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  textButton: {
    paddingBlock: 2,
    paddingInline: 'var(--spacing-1)',
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  facetRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    minHeight: {default: 30, '@media (max-width: 999px)': 40},
  },
  facetCount: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  facetTrack: {
    width: 32,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'var(--lx-quiet)',
  },
  facetFill: {height: '100%', borderRadius: 2},

  // ---- workspace ----
  workspace: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  queryBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
  },
  queryInput: {flexGrow: 1, flexShrink: 1, flexBasis: {default: 280, [NARROW]: 'calc(100% - 48px)'}, minWidth: 0},
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-3)',
  },

  // ---- histogram ----
  histogram: {
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  histogramHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-1)',
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  total: {fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)'},
  legend: {
    display: {default: 'inline-flex', [NARROW]: 'none'},
    gap: 'var(--spacing-3)',
    marginInlineStart: 'auto',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 8, height: 8, borderRadius: 2, flexShrink: 0},
  plot: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-end',
    height: {default: 84, [NARROW]: 64},
    cursor: 'crosshair',
    touchAction: 'pan-y',
    userSelect: 'none',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  gridline: {
    position: 'absolute',
    insetInline: 0,
    height: 1,
    backgroundColor: 'var(--color-border)',
    pointerEvents: 'none',
  },
  bucket: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    display: 'flex',
    flexDirection: 'column-reverse',
    paddingInline: {default: 1, [NARROW]: 0.5},
    gap: 1,
  },
  bucketHover: {backgroundColor: 'var(--color-overlay-pressed)'},
  segment: {width: '100%', borderRadius: 1, flexShrink: 0},
  shade: {
    position: 'absolute',
    insetBlock: 0,
    backgroundColor: 'color-mix(in srgb, var(--color-background-surface) 72%, transparent)',
    pointerEvents: 'none',
  },
  selection: {
    position: 'absolute',
    insetBlock: 0,
    borderInlineWidth: 1,
    borderInlineStyle: 'solid',
    borderInlineColor: BRAND,
    backgroundColor: 'var(--lx-brand-wash)',
    pointerEvents: 'none',
  },
  handle: {
    position: 'absolute',
    top: '50%',
    width: 10,
    height: 26,
    marginBlockStart: -13,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-surface)',
    borderRadius: 5,
    backgroundColor: BRAND,
    cursor: 'ew-resize',
    pointerEvents: 'auto',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  handleStart: {insetInlineStart: -6},
  handleEnd: {insetInlineEnd: -6},
  tick: {position: 'absolute', top: 4},
  axis: {
    position: 'relative',
    height: 20,
    fontFamily: 'var(--font-family-code)',
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  readout: {
    position: 'absolute',
    top: -6,
    zIndex: 3,
    display: 'grid',
    gridTemplateColumns: 'auto auto',
    columnGap: 'var(--spacing-3)',
    rowGap: 2,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 8,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  readoutTitle: {
    gridColumnStart: 1,
    gridColumnEnd: -1,
    fontFamily: 'var(--font-family-code)',
    color: 'var(--color-text-primary)',
  },
  readoutValue: {textAlign: 'end', color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- stream ----
  stream: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', position: 'relative'},
  columnsHead: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: 28,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    display: {default: 'grid', [NARROW]: 'none'},
  },
  columns: {
    gridTemplateColumns: {
      default: '14px 92px 50px 104px minmax(0, 1fr) 72px 64px',
      '@media (max-width: 999px)': '14px 92px 50px 104px minmax(0, 1fr) 64px',
    },
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    paddingInline: 'var(--spacing-4)',
  },
  row: {
    display: 'grid',
    width: '100%',
    minHeight: 28,
    paddingBlock: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--lx-hairline)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '18px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowNarrow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    rowGap: 2,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-4)',
  },
  rowError: {
    backgroundColor: {
      default: 'var(--lx-error-row)',
      ':hover': 'var(--lx-error-row-hover)',
    },
  },
  rowOpen: {backgroundColor: 'var(--color-overlay-pressed)'},
  rowNew: {
    animationName: {default: flash, [REDUCED]: 'none'},
    animationDuration: '1.4s',
    animationTimingFunction: 'ease-out',
  },
  chevron: {
    display: 'inline-flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  chevronOpen: {transform: 'rotate(90deg)'},
  time: {color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  service: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  message: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  messageNarrow: {
    flexBasis: '100%',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    overflow: 'hidden',
    overflowWrap: 'anywhere',
  },
  host: {color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  duration: {textAlign: 'end', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  durationNarrow: {marginInlineStart: 'auto'},
  durationSlow: {color: 'var(--color-text-warning)', fontWeight: 600},
  mark2: {
    borderRadius: 2,
    backgroundColor: 'var(--lx-mark)',
    color: 'inherit',
  },

  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 18,
    borderRadius: 4,
    fontFamily: 'var(--font-family-body)',
    fontSize: 11,
    fontWeight: 600,
    flexShrink: 0,
  },
  pillError: {backgroundColor: 'var(--lx-error-solid)', color: '#fff'},
  pillWarn: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  pillInfo: {backgroundColor: 'var(--color-info-muted)', color: 'var(--color-text-info)'},
  pillDebug: {
    backgroundColor: 'var(--lx-quiet)',
    color: 'var(--color-text-secondary)',
  },

  // ---- payload ----
  payload: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1.15fr) minmax(0, 1fr)',
      '@media (max-width: 999px)': 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-4)',
    paddingInlineStart: {default: 42, [NARROW]: 'var(--spacing-4)'},
    backgroundColor: 'var(--lx-inset)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  payloadHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    marginBlockEnd: 'var(--spacing-1)',
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  json: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  jsonLine: {display: 'flex', alignItems: 'flex-start', minWidth: 0},
  jsonToggle: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  jsonKey: {color: 'var(--lx-key)', whiteSpace: 'nowrap'},
  jsonText: {overflowWrap: 'anywhere', minWidth: 0},
  jsonString: {color: 'var(--lx-string)'},
  jsonNumber: {color: 'var(--lx-number)'},
  jsonAtom: {color: 'var(--lx-atom)'},
  jsonFilter: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    marginInlineStart: 'var(--spacing-1)',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    flexShrink: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: {default: 'var(--color-text-disabled)', ':hover': 'var(--color-text-primary)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  span: {
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr) 56px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    height: 24,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  spanTrack: {
    position: 'relative',
    height: 10,
    borderRadius: 3,
    backgroundColor: 'var(--lx-quiet)',
  },
  spanBar: {position: 'absolute', insetBlock: 0, minWidth: 3, borderRadius: 3},
  cause: {
    display: 'flex',
    flexDirection: 'column',
    marginBlockEnd: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 8,
    backgroundColor: 'var(--color-error-muted)',
    color: 'var(--color-text-error)',
    fontSize: 13,
    lineHeight: '20px',
  },
  causeKind: {fontWeight: 600},
  payloadActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'var(--spacing-3)',
  },

  // ---- patterns ----
  patternRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: '56px 120px 50px 104px minmax(0, 1fr)',
      [NARROW]: '44px 50px minmax(0, 1fr) 72px',
    },
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-1)',
    alignItems: 'center',
    minHeight: 40,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: {default: 0, [NARROW]: 'var(--spacing-2)'},
  },
  patternCount: {fontWeight: 600, fontSize: 13, textAlign: 'end'},
  patternText: {
    gridColumn: {default: 'auto', [NARROW]: '1 / -1'},
    gridRow: {default: 'auto', [NARROW]: '2'},
    overflowWrap: 'anywhere',
  },
  patternSpark: {
    order: {default: 0, [NARROW]: 1},
    display: 'flex',
    alignItems: 'flex-end',
    gap: 1,
    height: 22,
  },
  patternVar: {
    borderRadius: 3,
    paddingInline: 3,
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
  },
  older: {display: 'flex', justifyContent: 'center', paddingBlock: 'var(--spacing-4)'},
  empty: {paddingBlock: 'var(--spacing-8)'},
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

const PILL_STYLE = {
  error: s.pillError,
  warn: s.pillWarn,
  info: s.pillInfo,
  debug: s.pillDebug,
};

// ============= SMALL PIECES =============

/** Product mark: log lines feeding a lit marker. */
function LogMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="currentColor" />
      <g
        stroke="light-dark(#fff, #10201F)"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none">
        <path d="M7 9.5h9M7 14h14M7 18.5h6" />
      </g>
      <circle cx="19.5" cy="18.5" r="2.2" fill="light-dark(#FFD25E, #7A3B00)" />
    </svg>
  );
}

function SeverityPill({level}: {level: Level}) {
  return <span {...stylex.props(s.pill, PILL_STYLE[level])}>{LEVEL_LABEL[level]}</span>;
}

function Highlighted({text, query}: {text: string; query: string}) {
  const words = query.split(/\\s+/).filter(Boolean);
  if (words.length === 0) return text;
  const escaped = words.map(w => w.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'));
  return text.split(new RegExp(\`(\${escaped.join('|')})\`, 'gi')).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} {...stylex.props(s.mark2)}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

// ============= HISTOGRAM SCRUBBER =============

interface Bucket {
  start: number;
  counts: Record<Level, number>;
  total: number;
}
type TimeWindow = [number, number];

function HistogramScrubber({
  buckets,
  bucketMs,
  selection,
  onSelect,
}: {
  buckets: Bucket[];
  bucketMs: number;
  selection: TimeWindow | null;
  onSelect: (next: TimeWindow | null) => void;
}) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const anchor = useRef<number | null>(null);
  const didDrag = useRef(false);

  const first = buckets[0].start;
  const last = buckets[buckets.length - 1].start + bucketMs;
  const max = Math.max(4, ...buckets.map(b => b.total));
  const fraction = (t: number) => Math.min(1, Math.max(0, (t - first) / (last - first)));

  const indexAt = (clientX: number) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (rect == null) return 0;
    const raw = Math.floor(((clientX - rect.left) / rect.width) * buckets.length);
    return Math.min(buckets.length - 1, Math.max(0, raw));
  };
  const span = (a: number, b: number): TimeWindow => [
    buckets[Math.min(a, b)].start,
    buckets[Math.max(a, b)].start + bucketMs,
  ];

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const index = indexAt(event.clientX);
    const side = (event.target as HTMLElement).dataset.side;
    if (side != null && selection != null) {
      // Grabbing a handle anchors the drag on the opposite edge.
      const opposite = side === 'start' ? selection[1] - bucketMs : selection[0];
      anchor.current = Math.round((opposite - first) / bucketMs);
      didDrag.current = true;
    } else {
      anchor.current = index;
      didDrag.current = false;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const index = indexAt(event.clientX);
    setHover(index);
    if (anchor.current == null) return;
    if (index !== anchor.current) didDrag.current = true;
    if (didDrag.current) onSelect(span(anchor.current, index));
  };
  const onPointerUp = () => {
    // A plain click selects one bucket, or clears an existing selection.
    if (anchor.current != null && !didDrag.current) {
      onSelect(selection == null ? span(anchor.current, anchor.current) : null);
    }
    anchor.current = null;
  };
  const nudge = (side: 'start' | 'end') => (event: ReactKeyboardEvent) => {
    if (selection == null) return;
    const step = event.key === 'ArrowLeft' ? -bucketMs : event.key === 'ArrowRight' ? bucketMs : 0;
    if (event.key === 'Escape') onSelect(null);
    if (step === 0) return;
    event.preventDefault();
    const next: TimeWindow = [...selection];
    if (side === 'start') {
      next[0] = Math.min(selection[1] - bucketMs, Math.max(first, selection[0] + step));
    } else {
      next[1] = Math.max(selection[0] + bucketMs, Math.min(last, selection[1] + step));
    }
    onSelect(next);
  };

  const hovered = hover == null ? null : buckets[hover];
  // Ticks sit on whole minutes, so labels stay true while the window slides.
  const tickStep = Math.round((last - first) / MIN / 5) * MIN;
  const ticks: number[] = [];
  for (let t = Math.ceil(first / tickStep) * tickStep; t <= last; t += tickStep) ticks.push(t);

  return (
    <div>
      <div
        ref={plotRef}
        role="group"
        aria-label="Log volume by severity. Drag to select a time window."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          anchor.current = null;
        }}
        onPointerLeave={() => setHover(null)}
        {...stylex.props(s.plot)}>
        <span {...stylex.props(s.gridline)} style={{bottom: '50%'}} />
        <span {...stylex.props(s.gridline)} style={{bottom: '100%'}} />
        {buckets.map((bucket, i) => (
          <div key={bucket.start} {...stylex.props(s.bucket, hover === i && s.bucketHover)}>
            {LEVELS.map(level =>
              bucket.counts[level] === 0 ? null : (
                <span
                  key={level}
                  {...stylex.props(s.segment)}
                  style={{
                    height: \`calc(\${(bucket.counts[level] / max) * 100}% - 1px)\`,
                    backgroundColor: LEVEL_FILL[level],
                  }}
                />
              ),
            )}
          </div>
        ))}
        {selection != null && (
          <>
            <span
              {...stylex.props(s.shade)}
              style={{insetInlineStart: 0, width: \`\${fraction(selection[0]) * 100}%\`}}
            />
            <span
              {...stylex.props(s.shade)}
              style={{insetInlineEnd: 0, width: \`\${(1 - fraction(selection[1])) * 100}%\`}}
            />
            <div
              {...stylex.props(s.selection)}
              style={{
                insetInlineStart: \`\${fraction(selection[0]) * 100}%\`,
                width: \`\${(fraction(selection[1]) - fraction(selection[0])) * 100}%\`,
              }}>
              <button
                type="button"
                data-side="start"
                aria-label={\`Window start, \${clock(selection[0])}. Use arrow keys to move.\`}
                onKeyDown={nudge('start')}
                {...stylex.props(s.handle, s.handleStart)}
              />
              <button
                type="button"
                data-side="end"
                aria-label={\`Window end, \${clock(selection[1])}. Use arrow keys to move.\`}
                onKeyDown={nudge('end')}
                {...stylex.props(s.handle, s.handleEnd)}
              />
            </div>
          </>
        )}
        {hovered != null && hover != null && (
          <div
            {...stylex.props(s.readout)}
            style={
              hover < buckets.length / 2
                ? {insetInlineStart: \`calc(\${((hover + 1) / buckets.length) * 100}% + 8px)\`}
                : {insetInlineEnd: \`calc(\${(1 - hover / buckets.length) * 100}% + 8px)\`}
            }>
            <span {...stylex.props(s.readoutTitle)}>
              {clock(hovered.start)} – {clock(hovered.start + bucketMs)}
            </span>
            {LEVELS.map(level => [
              <span key={level} {...stylex.props(s.legendItem)}>
                <span {...stylex.props(s.swatch)} style={{backgroundColor: LEVEL_FILL[level]}} />
                {LEVEL_LABEL[level]}
              </span>,
              <span key={\`\${level}-n\`} {...stylex.props(s.readoutValue)}>
                {hovered.counts[level]}
              </span>,
            ])}
          </div>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {ticks.map(t => (
          <span
            key={t}
            {...stylex.props(s.tick)}
            style={{
              insetInlineStart: \`\${fraction(t) * 100}%\`,
              transform: \`translateX(\${fraction(t) < 0.04 ? 0 : fraction(t) > 0.96 ? -100 : -50}%)\`,
            }}>
            {clock(t).slice(0, 5)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= PAYLOAD INSPECTOR =============

function toJson(row: LogRow): {[key: string]: JsonValue} {
  return {
    timestamp: \`2026-07-01T\${clock(row.t, true)}Z\`,
    level: row.level,
    service: row.service,
    host: row.host,
    region: row.region,
    version: row.version,
    trace_id: row.traceId,
    ...(row.status == null ? null : {status: row.status}),
    ...(row.durationMs == null ? null : {duration_ms: row.durationMs}),
    ...row.extra,
  };
}

function JsonLeaf({value}: {value: Exclude<JsonValue, object>}) {
  const tone =
    typeof value === 'string' ? s.jsonString : typeof value === 'number' ? s.jsonNumber : s.jsonAtom;
  return <span {...stylex.props(s.jsonText, tone)}>{JSON.stringify(value)}</span>;
}

function JsonTree({
  name,
  value,
  depth,
  onFilter,
}: {
  name: string;
  value: JsonValue;
  depth: number;
  onFilter: (filter: Filter) => void;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const indent = {paddingInlineStart: depth * 16 + 16};

  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value);
    return (
      <>
        <div {...stylex.props(s.jsonLine)} style={{paddingInlineStart: depth * 16}}>
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(open => !open)}
            {...stylex.props(s.jsonToggle)}>
            <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
              <ChevronRightIcon size={14} aria-hidden="true" />
            </span>
            <span {...stylex.props(s.jsonKey)}>{name}</span>
            <span>{isOpen ? '\\u00a0{' : \`\\u00a0{ \${keys.length} \${keys.length === 1 ? 'field' : 'fields'} }\`}</span>
          </button>
        </div>
        {isOpen && (
          <>
            {keys.map(key => (
              <JsonTree
                key={key}
                name={key}
                value={value[key]}
                depth={depth + 1}
                onFilter={onFilter}
              />
            ))}
            <div style={indent}>{'}'}</div>
          </>
        )}
      </>
    );
  }

  const isFilterable = depth === 0 && (FILTER_KEYS as readonly string[]).includes(name);
  return (
    <div {...stylex.props(s.jsonLine)} style={indent}>
      <span {...stylex.props(s.jsonKey)}>{name}</span>
      <span>:&nbsp;</span>
      <JsonLeaf value={value} />
      {isFilterable && (
        <button
          type="button"
          title={\`Filter to \${name}:\${String(value)}\`}
          aria-label={\`Filter to \${name} \${String(value)}\`}
          onClick={() => onFilter({key: name as FilterKey, value: String(value)})}
          {...stylex.props(s.jsonFilter)}>
          <ListFilterIcon size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface Span {
  name: string;
  start: number;
  length: number;
  isSelf: boolean;
}

/** Derives a plausible request waterfall that ends in the logged operation. */
function traceSpans(row: LogRow): Span[] {
  const own = row.durationMs ?? 40;
  const seed = Number.parseInt(row.traceId.slice(0, 4), 16);
  const gateway = 6 + Math.round(hash(seed) * 10);
  const authMs = 9 + Math.round(hash(seed + 1) * 22);
  const total = gateway + authMs + own;
  const chain =
    row.service === 'api-gateway'
      ? [
          {name: 'api-gateway', start: 0, length: total, isSelf: true},
          {name: 'auth', start: gateway, length: authMs, isSelf: false},
          {name: 'billing', start: gateway + authMs, length: own, isSelf: false},
        ]
      : [
          {name: 'api-gateway', start: 0, length: total, isSelf: false},
          {name: 'auth', start: gateway, length: authMs, isSelf: row.service === 'auth'},
          ...(row.service === 'auth'
            ? []
            : [{name: row.service, start: gateway + authMs, length: own, isSelf: true}]),
        ];
  if (row.service === 'billing') {
    chain.push({
      name: 'postgres',
      start: gateway + authMs + own * 0.04,
      length: own * 0.93,
      isSelf: false,
    });
  }
  return chain;
}

function PayloadInspector({
  row,
  onFilter,
  onContext,
}: {
  row: LogRow;
  onFilter: (filter: Filter) => void;
  onContext: (row: LogRow) => void;
}) {
  const [isCopied, setIsCopied] = useState(false);
  const json = useMemo(() => toJson(row), [row]);
  const spans = useMemo(() => traceSpans(row), [row]);
  const cause = row.extra.error ?? null;
  const total = Math.max(...spans.map(span => span.start + span.length));

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({...json, message: row.message}, null, 2));
      setIsCopied(true);
    } catch {
      setIsCopied(false);
    }
  };

  return (
    <div role="region" aria-label="Log payload" {...stylex.props(s.payload)}>
      <div style={{minWidth: 0}}>
        <div {...stylex.props(s.payloadHead)}>
          Payload
          <Button
            label={isCopied ? 'Copied' : 'Copy JSON'}
            size="sm"
            variant="ghost"
            icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="xsm" />}
            onClick={() => void copy()}
          />
        </div>
        <div {...stylex.props(s.json)}>
          {Object.keys(json).map(key => (
            <JsonTree key={key} name={key} value={json[key]} depth={0} onFilter={onFilter} />
          ))}
        </div>
      </div>
      <div style={{minWidth: 0}}>
        {cause !== null && typeof cause === 'object' && (
          <div {...stylex.props(s.cause)}>
            <span {...stylex.props(s.causeKind)}>{String(cause.kind)}</span>
            <span>
              {String(cause.message)}
              {cause.retryable === true && '. Safe to retry.'}
            </span>
          </div>
        )}
        <div {...stylex.props(s.payloadHead)}>
          Trace {row.traceId}
          <span {...stylex.props(s.host)}>{formatDuration(Math.round(total))}</span>
        </div>
        {spans.map(span => (
          <div key={span.name} {...stylex.props(s.span)}>
            <span {...stylex.props(s.service)}>{span.name}</span>
            <span {...stylex.props(s.spanTrack)}>
              <span
                {...stylex.props(s.spanBar)}
                style={{
                  insetInlineStart: \`\${(span.start / total) * 100}%\`,
                  width: \`\${(span.length / total) * 100}%\`,
                  backgroundColor: span.isSelf ? LEVEL_FILL[row.level] : 'var(--lx-brand-soft)',
                }}
              />
            </span>
            <span {...stylex.props(s.duration)}>{formatDuration(Math.round(span.length))}</span>
          </div>
        ))}
        <div {...stylex.props(s.payloadActions)}>
          <Button
            label="Show surrounding logs"
            size="sm"
            icon={<Icon icon={TimerIcon} size="xsm" />}
            onClick={() => onContext(row)}
          />
          <Button
            label="Filter to this pattern"
            size="sm"
            icon={<Icon icon={WaypointsIcon} size="xsm" />}
            onClick={() => onFilter({key: 'pattern', value: row.pattern})}
          />
        </div>
      </div>
    </div>
  );
}

// ============= FACET RAIL =============

const FACETS: {key: 'level' | 'service' | 'region'; title: string; values: string[]}[] = [
  {key: 'level', title: 'Severity', values: LEVELS},
  {key: 'service', title: 'Service', values: SERVICES},
  {key: 'region', title: 'Region', values: REGIONS},
];

function FacetRail({
  rows,
  filters,
  text,
  onToggle,
  onClear,
}: {
  rows: LogRow[];
  filters: Filter[];
  text: string;
  onToggle: (filter: Filter) => void;
  onClear: (key: FilterKey) => void;
}) {
  return (
    <div {...stylex.props(s.facets)}>
      {FACETS.map(facet => {
        // Counts ignore the facet's own selection, so unchecked values still
        // say how many lines checking them would add.
        const pool = rows.filter(row => matches(row, filters, text, facet.key));
        const counts = facet.values.map(
          value => pool.filter(row => valueOf(row, facet.key) === value).length,
        );
        const max = Math.max(1, ...counts);
        const isActive = filters.some(f => f.key === facet.key);
        return (
          <section key={facet.key} aria-label={facet.title}>
            <div {...stylex.props(s.facetHead)}>
              {facet.title}
              {isActive && (
                <button
                  type="button"
                  aria-label={\`Clear \${facet.title} filter\`}
                  onClick={() => onClear(facet.key)}
                  {...stylex.props(s.textButton)}>
                  Clear
                </button>
              )}
            </div>
            {facet.values.map((value, i) => (
              <div key={value} {...stylex.props(s.facetRow)}>
                <CheckboxInput
                  size="sm"
                  label={facet.key === 'level' ? LEVEL_LABEL[value as Level] : value}
                  value={filters.some(f => f.key === facet.key && f.value === value)}
                  onChange={() => onToggle({key: facet.key, value})}
                />
                <span {...stylex.props(s.facetCount)}>
                  {integer.format(counts[i])}
                  <span aria-hidden="true" {...stylex.props(s.facetTrack)}>
                    <span
                      {...stylex.props(s.facetFill)}
                      style={{
                        display: 'block',
                        width: \`\${(counts[i] / max) * 100}%\`,
                        backgroundColor:
                          facet.key === 'level'
                            ? LEVEL_FILL[value as Level]
                            : 'var(--lx-brand-soft)',
                      }}
                    />
                  </span>
                </span>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

// ============= PATTERNS =============

const SPARK_BINS = 24;

function PatternList({
  rows,
  from,
  to,
  onPick,
}: {
  rows: LogRow[];
  from: number;
  to: number;
  onPick: (pattern: string) => void;
}) {
  const patterns = useMemo(() => {
    const groups = new Map<string, {sample: LogRow; count: number; bins: number[]}>();
    for (const row of rows) {
      let group = groups.get(row.pattern);
      if (group == null) {
        group = {sample: row, count: 0, bins: new Array<number>(SPARK_BINS).fill(0)};
        groups.set(row.pattern, group);
      }
      group.count++;
      const bin = Math.floor(((row.t - from) / (to - from)) * SPARK_BINS);
      group.bins[Math.min(SPARK_BINS - 1, Math.max(0, bin))]++;
    }
    return [...groups.values()].sort((a, b) => b.count - a.count);
  }, [rows, from, to]);

  return patterns.map(({sample, count, bins}) => {
    const max = Math.max(...bins);
    return (
      <button
        key={sample.pattern}
        type="button"
        onClick={() => onPick(sample.pattern)}
        {...stylex.props(s.row, s.patternRow)}>
        <span {...stylex.props(s.patternCount)}>{integer.format(count)}</span>
        <span aria-hidden="true" {...stylex.props(s.patternSpark)}>
          {bins.map((n, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: n === 0 ? 1 : \`\${Math.max(12, (n / max) * 100)}%\`,
                borderRadius: 1,
                backgroundColor: n === 0 ? 'var(--color-border)' : LEVEL_FILL[sample.level],
              }}
            />
          ))}
        </span>
        <SeverityPill level={sample.level} />
        <span {...stylex.props(s.service)}>{sample.service}</span>
        <span {...stylex.props(s.patternText)}>
          {sample.pattern.split('{id}').map((part, i) => (
            <span key={i}>
              {i > 0 && <span {...stylex.props(s.patternVar)}>id</span>}
              {part}
            </span>
          ))}
        </span>
      </button>
    );
  });
}

// ============= PAGE =============

const PAGE_SIZE = 120;
const TAIL_TICK_MS = 900;
const TAIL_STEP = 1_500;

const FIRST_ERROR = [...ALL_LOGS]
  .reverse()
  .find(row => row.t <= OPEN_AT && row.level === 'error');

export default function LogsExplorer() {
  const isNarrow = useMediaQuery('(max-width: 699px)');
  const isRailDocked = useMediaQuery('(min-width: 1000px)', true);

  const [now, setNow] = useState(OPEN_AT);
  const [isTailing, setIsTailing] = useState(false);
  const [rangeValue, setRangeValue] = useState('15');
  const [view, setView] = useState('stream');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selection, setSelection] = useState<TimeWindow | null>(null);
  const [openId, setOpenId] = useState<string | null>(FIRST_ERROR?.id ?? null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [isRailOpen, setIsRailOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const range = RANGES.find(r => r.value === rangeValue) ?? RANGES[1];

  useEffect(() => {
    if (!isTailing) return;
    const timer = setInterval(() => {
      setNow(current => Math.min(SCRIPT_END, current + TAIL_STEP));
    }, TAIL_TICK_MS);
    return () => clearInterval(timer);
  }, [isTailing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === '/' && !/^(INPUT|TEXTAREA)$/.test(target.tagName)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Buckets align to absolute time so bars slide, not reshuffle, while tailing.
  const bucketCount = (range.minutes * MIN) / range.bucket;
  const lastBucket = Math.ceil(now / range.bucket);
  const from = (lastBucket - bucketCount) * range.bucket;

  const inRange = useMemo(
    () => ALL_LOGS.filter(row => row.t >= from && row.t <= now),
    [from, now],
  );
  const text = useMemo(() => parseQuery(query).text, [query]);
  const matched = useMemo(
    () => inRange.filter(row => matches(row, filters, text)),
    [inRange, filters, text],
  );
  const buckets = useMemo(() => {
    const list: Bucket[] = Array.from({length: bucketCount}, (_, i) => ({
      start: from + i * range.bucket,
      counts: {error: 0, warn: 0, info: 0, debug: 0},
      total: 0,
    }));
    for (const row of matched) {
      const bucket = list[Math.min(bucketCount - 1, Math.floor((row.t - from) / range.bucket))];
      bucket.counts[row.level]++;
      bucket.total++;
    }
    return list;
  }, [matched, from, range.bucket, bucketCount]);
  const results = useMemo(
    () =>
      (selection == null
        ? matched
        : matched.filter(row => row.t >= selection[0] && row.t < selection[1])
      )
        .slice()
        .reverse(),
    [matched, selection],
  );

  const errorCount = results.filter(row => row.level === 'error').length;
  const durations = results
    .flatMap(row => (row.durationMs == null ? [] : [row.durationMs]))
    .sort((a, b) => a - b);
  const p95 = durations[Math.floor(durations.length * 0.95)];

  const showTop = useCallback(() => {
    setLimit(PAGE_SIZE);
    streamRef.current?.scrollTo({top: 0});
  }, []);
  const addFilter = useCallback(
    (filter: Filter) => {
      setFilters(current =>
        current.some(f => f.key === filter.key && f.value === filter.value)
          ? current
          : [...current, filter],
      );
      setView('stream');
      showTop();
    },
    [showTop],
  );
  const toggleFilter = (filter: Filter) => {
    setFilters(current =>
      current.some(f => f.key === filter.key && f.value === filter.value)
        ? current.filter(f => f.key !== filter.key || f.value !== filter.value)
        : [...current, filter],
    );
    showTop();
  };
  const commitQuery = () => {
    const parsed = parseQuery(query);
    parsed.filters.forEach(addFilter);
    setQuery(parsed.text);
  };
  const reset = () => {
    setFilters([]);
    setQuery('');
    setSelection(null);
    showTop();
  };
  const toggleTail = () => {
    if (!isTailing) {
      setSelection(null);
      setOpenId(null);
      setView('stream');
      showTop();
    }
    setIsTailing(on => !on);
  };
  const showContext = (row: LogRow) => {
    setIsTailing(false);
    setFilters([]);
    setQuery('');
    const start = Math.floor((row.t - range.bucket) / range.bucket) * range.bucket;
    setSelection([Math.max(from, start), start + 3 * range.bucket]);
  };

  const hasFilters = filters.length > 0 || selection != null;
  const rail = (
    <FacetRail
      rows={
        selection == null
          ? inRange
          : inRange.filter(row => row.t >= selection[0] && row.t < selection[1])
      }
      filters={filters}
      text={text}
      onToggle={toggleFilter}
      onClear={key => setFilters(current => current.filter(f => f.key !== key))}
    />
  );

  const renderRow = (row: LogRow): ReactNode => {
    const isOpen = openId === row.id;
    const isNew = isTailing && row.t > now - TAIL_STEP;
    const duration = row.durationMs == null ? '' : formatDuration(row.durationMs);
    const isSlow = (row.durationMs ?? 0) >= 1500;
    const shared = [
      row.level === 'error' && s.rowError,
      isOpen && s.rowOpen,
      isNew && s.rowNew,
    ];
    return (
      <div key={row.id}>
        {isNarrow ? (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpenId(isOpen ? null : row.id)}
            {...stylex.props(s.row, s.rowNarrow, ...shared)}>
            <SeverityPill level={row.level} />
            <span {...stylex.props(s.time)}>{clock(row.t)}</span>
            <span {...stylex.props(s.service)}>{row.service}</span>
            <span {...stylex.props(s.duration, s.durationNarrow, isSlow && s.durationSlow)}>
              {duration}
            </span>
            <span {...stylex.props(s.messageNarrow)}>
              <Highlighted text={row.message} query={text} />
            </span>
          </button>
        ) : (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpenId(isOpen ? null : row.id)}
            {...stylex.props(s.row, s.columns, ...shared)}>
            <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
              <ChevronRightIcon size={14} aria-hidden="true" />
            </span>
            <span {...stylex.props(s.time)}>{clock(row.t, true)}</span>
            <SeverityPill level={row.level} />
            <span {...stylex.props(s.service)}>{row.service}</span>
            <span {...stylex.props(s.message)}>
              <Highlighted text={row.message} query={text} />
            </span>
            {isRailDocked && <span {...stylex.props(s.host)}>{row.host}</span>}
            <span {...stylex.props(s.duration, isSlow && s.durationSlow)}>{duration}</span>
          </button>
        )}
        {isOpen && <PayloadInspector row={row} onFilter={addFilter} onContext={showContext} />}
      </div>
    );
  };

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <LogMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Logs
                </Heading>
                <span {...stylex.props(s.env)}>acme / production</span>
              </div>
              <span {...stylex.props(s.nowClock)}>Jul 1, {clock(now)} UTC</span>
              <button
                type="button"
                aria-pressed={isTailing}
                onClick={toggleTail}
                {...stylex.props(s.tail, isTailing && s.tailOn)}>
                {isTailing ? (
                  <span aria-hidden="true" {...stylex.props(s.liveDot)} />
                ) : (
                  <PlayIcon size={13} aria-hidden="true" />
                )}
                Live tail
                {isTailing && <PauseIcon size={13} aria-hidden="true" />}
              </button>
            </div>
          </LayoutHeader>
        }
        start={
          isRailDocked ? (
            <LayoutPanel hasDivider width={236} padding={4} role="complementary" label="Filters">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.workspace)}>
              <div {...stylex.props(s.queryBar)}>
                <div {...stylex.props(s.queryInput)}>
                  <TextInput
                    ref={searchRef}
                    label="Search logs"
                    isLabelHidden
                    hasClear
                    width="100%"
                    startIcon={SearchIcon}
                    placeholder={isNarrow ? 'Search logs' : 'Search, or type service:billing and press Enter'}
                    value={query}
                    onChange={value => {
                      setQuery(value);
                      setLimit(PAGE_SIZE);
                    }}
                    onEnter={commitQuery}
                  />
                </div>
                {!isRailDocked && (
                  <IconButton
                    label="Filters"
                    icon={<Icon icon={FilterIcon} size="sm" />}
                    onClick={() => setIsRailOpen(true)}
                  />
                )}
                <SegmentedControl
                  label="View"
                  size={isNarrow ? 'sm' : 'md'}
                  value={view}
                  onChange={setView}>
                  <SegmentedControlItem value="stream" label="Stream" />
                  <SegmentedControlItem value="patterns" label="Patterns" />
                </SegmentedControl>
                <SegmentedControl
                  label="Time range"
                  size={isNarrow ? 'sm' : 'md'}
                  value={rangeValue}
                  onChange={value => {
                    setRangeValue(value);
                    setSelection(null);
                    showTop();
                  }}>
                  {RANGES.map(r => (
                    <SegmentedControlItem key={r.value} value={r.value} label={r.label} />
                  ))}
                </SegmentedControl>
              </div>

              {hasFilters && (
                <div {...stylex.props(s.chips)}>
                  {selection != null && (
                    <Token
                      size="sm"
                      color="teal"
                      label={\`\${clock(selection[0])} – \${clock(selection[1])}\`}
                      onRemove={() => setSelection(null)}
                    />
                  )}
                  {filters.map(filter => (
                    <Token
                      key={\`\${filter.key}:\${filter.value}\`}
                      size="sm"
                      label={\`\${filter.key}:\${filter.value}\`}
                      onRemove={() => toggleFilter(filter)}
                    />
                  ))}
                  <button type="button" onClick={reset} {...stylex.props(s.textButton)}>
                    Clear all
                  </button>
                </div>
              )}

              <div {...stylex.props(s.histogram)}>
                <div {...stylex.props(s.histogramHead)}>
                  <span>
                    <span {...stylex.props(s.total)}>{integer.format(results.length)}</span> logs
                  </span>
                  <span>
                    {integer.format(errorCount)} {errorCount === 1 ? 'error' : 'errors'}
                    {results.length > 0 && \` (\${((errorCount / results.length) * 100).toFixed(1)}%)\`}
                  </span>
                  {p95 != null && <span>p95 {formatDuration(p95)}</span>}
                  <span {...stylex.props(s.legend)}>
                    {LEVELS.map(level => (
                      <span key={level} {...stylex.props(s.legendItem)}>
                        <span
                          {...stylex.props(s.swatch)}
                          style={{backgroundColor: LEVEL_FILL[level]}}
                        />
                        {LEVEL_LABEL[level]}
                      </span>
                    ))}
                  </span>
                </div>
                <HistogramScrubber
                  buckets={buckets}
                  bucketMs={range.bucket}
                  selection={selection}
                  onSelect={next => {
                    setIsTailing(false);
                    setSelection(next);
                    showTop();
                  }}
                />
              </div>

              <div ref={streamRef} {...stylex.props(s.stream)}>
                {results.length === 0 ? (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={SearchXIcon} size="lg" />}
                      title="No logs match"
                      description="Remove a filter, or widen the time range."
                      actions={<Button label="Clear all filters" onClick={reset} />}
                    />
                  </div>
                ) : view === 'patterns' ? (
                  <PatternList
                    rows={results}
                    from={selection?.[0] ?? from}
                    to={selection?.[1] ?? from + bucketCount * range.bucket}
                    onPick={pattern => addFilter({key: 'pattern', value: pattern})}
                  />
                ) : (
                  <>
                    <div {...stylex.props(s.columnsHead, s.columns)}>
                      <span />
                      <span>Time</span>
                      <span>Severity</span>
                      <span>Service</span>
                      <span>Message</span>
                      {isRailDocked && <span>Host</span>}
                      <span {...stylex.props(s.duration)}>Duration</span>
                    </div>
                    {results.slice(0, limit).map(renderRow)}
                    {results.length > limit && (
                      <div {...stylex.props(s.older)}>
                        <Button
                          label={\`Load older logs (\${integer.format(results.length - limit)} left)\`}
                          onClick={() => setLimit(n => n + PAGE_SIZE)}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
              <div role="status" {...stylex.props(s.srOnly)}>
                {isTailing ? 'Live tail on' : \`\${results.length} logs shown\`}
              </div>
            </div>

            <Drawer
              isOpen={isRailOpen && !isRailDocked}
              onOpenChange={setIsRailOpen}
              side="start"
              width={300}
              padding={0}
              label="Filters">
              <div {...stylex.props(s.drawerHead)}>
                <DrawerHeader title="Filters" onOpenChange={setIsRailOpen} />
              </div>
              <div style={{padding: 'var(--spacing-4)'}}>{rail}</div>
            </Drawer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};