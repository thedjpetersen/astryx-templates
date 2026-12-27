var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-inline-expansion.tsx
 * @input Deterministic fixtures only (payments gateway routes with 24 hourly
 *   buckets derived from a fixed diurnal curve; no clocks, no randomness)
 * @output Endpoint registry: a dense 44px table whose rows open in place to
 *   show the route's hourly traffic, runtime facts, and related routes
 * @position Page template; emitted by \`astryx template table-inline-expansion\`
 *
 * Frame: header (brand, title, New endpoint) | one scroller holding a KPI
 * strip, a filter bar, and the full-bleed table with a sticky header row.
 *
 * Rows and cells are Astryx Table parts used standalone (their documented
 * unthemed mode) inside a plain table, so the header can stick to the page
 * scroller and this file owns the 44px grid.
 *
 * Expansion contract: every route owns two table rows. The second is a
 * colSpan panel that animates its grid track 0fr -> 1fr, stays mounted, and is
 * inert while closed. Any number of routes can be open. Clicking the row or
 * its chevron toggles it; a related route opens and scrolls to that row.
 *
 * State contract: search, method, and status filter the rows AND the KPI
 * strip. Deprecate/Restore and New endpoint change the same row state, so the
 * strip always describes what the table shows.
 *
 * Responsive contract:
 * - > 1120px: all columns; the panel is chart | facts side by side.
 * - 721-1120px: Owner and the traffic sparkline drop; both live in the panel.
 * - <= 720px: each route is a two-line row (path, then requests and P95) with
 *   status on the right; the KPI strip is 2x2 and the panel is one column.
 *
 * Container policy: rows and rules, no cards. Fixture policy: fixed data.
 */

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {StatusDot, type StatusDotVariant} from '@astryxdesign/core/StatusDot';
import {
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  TerminalIcon,
  TriangleAlertIcon,
} from 'lucide-react';

// ============= DATA =============

type Method = 'GET' | 'POST' | 'DELETE';
type Status = 'live' | 'beta' | 'degraded' | 'deprecated';
type SortKey = 'path' | 'requests' | 'errorRate' | 'p95';

interface Endpoint {
  id: string;
  method: Method;
  path: string;
  requests: number;
  errorRate: number;
  p50: number;
  p95: number;
  p99: number;
  /** P95 objective in ms; null when the route carries no commitment. */
  objective: number | null;
  status: Status;
  /** Status to return to when a deprecated route is restored. */
  restoreTo: Status;
  owner: string;
  description: string;
  auth: string;
  rateLimit: string;
  cache: string;
  regions: string;
  release: string;
  availability: string;
  related: string[];
  incident?: {fromHour: number; note: string};
}

const METHODS: Method[] = ['GET', 'POST', 'DELETE'];
const OWNERS = ['Payments Core', 'Checkout', 'Identity', 'Ledger', 'Platform'];

const STATUS: Record<Status, {label: string; dot: StatusDotVariant}> = {
  live: {label: 'Live', dot: 'success'},
  beta: {label: 'Beta', dot: 'accent'},
  degraded: {label: 'Degraded', dot: 'warning'},
  deprecated: {label: 'Deprecated', dot: 'neutral'},
};

const SEED: Endpoint[] = [
  {
    id: 'charges-create',
    method: 'POST',
    path: '/v1/charges',
    requests: 812440,
    errorRate: 0.31,
    p50: 168,
    p95: 342,
    p99: 611,
    objective: 400,
    status: 'live',
    restoreTo: 'live',
    owner: 'Payments Core',
    description:
      'Creates a charge against a saved payment method or a one-time token. Amounts are in the smallest currency unit, and charges capture immediately unless capture=false is passed.',
    auth: 'Secret key',
    rateLimit: '600 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-28.1',
    availability: '99.95%',
    related: ['charges-get', 'refunds-create'],
  },
  {
    id: 'charges-get',
    method: 'GET',
    path: '/v1/charges/:id',
    requests: 1204118,
    errorRate: 0.04,
    p50: 31,
    p95: 88,
    p99: 140,
    objective: 120,
    status: 'live',
    restoreTo: 'live',
    owner: 'Payments Core',
    description:
      'Retrieves one charge with its capture state, refund history, and risk outcome. Safe to poll: responses carry strong ETags.',
    auth: 'Secret or restricted key',
    rateLimit: '1,200 / min per key',
    cache: '15 s at the edge',
    regions: 'us-east-1, eu-west-1, ap-southeast-2',
    release: '2026-06-28.1',
    availability: '99.99%',
    related: ['charges-create', 'balance-list'],
  },
  {
    id: 'webhooks-test',
    method: 'POST',
    path: '/v1/webhooks/test',
    requests: 18046,
    errorRate: 4.62,
    p50: 390,
    p95: 1280,
    p99: 1910,
    objective: 800,
    status: 'degraded',
    restoreTo: 'degraded',
    owner: 'Platform',
    description:
      'Sends a signed test event to a registered webhook endpoint and reports the delivery result inline.',
    auth: 'Secret key',
    rateLimit: '60 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1, eu-west-1',
    release: '2026-05-30.4',
    availability: '99.9%',
    related: ['intents-create'],
    incident: {
      fromHour: 15,
      note: 'Upstream timeouts in eu-west-1 since 15:00 UTC. Deliveries retry for up to 30 minutes.',
    },
  },
  {
    id: 'refunds-create',
    method: 'POST',
    path: '/v1/refunds',
    requests: 96512,
    errorRate: 0.72,
    p50: 205,
    p95: 410,
    p99: 720,
    objective: 500,
    status: 'live',
    restoreTo: 'live',
    owner: 'Payments Core',
    description:
      'Refunds a captured charge in full or in part. Partial refunds can repeat until the captured amount is used up, and each one emits a refund.updated webhook when it settles.',
    auth: 'Secret key',
    rateLimit: '300 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-14.3',
    availability: '99.95%',
    related: ['charges-get'],
  },
  {
    id: 'customers-get',
    method: 'GET',
    path: '/v1/customers/:id',
    requests: 688204,
    errorRate: 0.09,
    p50: 28,
    p95: 74,
    p99: 121,
    objective: 100,
    status: 'live',
    restoreTo: 'live',
    owner: 'Identity',
    description:
      'Retrieves a customer with their default payment method, billing address, and tax status. Personal fields are redacted for keys without the customers:read scope.',
    auth: 'Secret or restricted key',
    rateLimit: '1,200 / min per key',
    cache: '30 s at the edge',
    regions: 'us-east-1, eu-west-1, ap-southeast-2',
    release: '2026-06-21.2',
    availability: '99.99%',
    related: ['tokens-delete'],
  },
  {
    id: 'intents-create',
    method: 'POST',
    path: '/v1/payment_intents',
    requests: 154882,
    errorRate: 1.24,
    p50: 240,
    p95: 505,
    p99: 890,
    objective: null,
    status: 'beta',
    restoreTo: 'beta',
    owner: 'Checkout',
    description:
      'Tracks one payment through authentication, authorization, and capture. Replaces direct charges in markets that require strong customer authentication.',
    auth: 'Secret key',
    rateLimit: '300 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-30.1',
    availability: 'No commitment in beta',
    related: ['charges-create', 'intents-confirm'],
  },
  {
    id: 'intents-confirm',
    method: 'POST',
    path: '/v1/payment_intents/:id/confirm',
    requests: 131407,
    errorRate: 1.61,
    p50: 310,
    p95: 640,
    p99: 1120,
    objective: null,
    status: 'beta',
    restoreTo: 'beta',
    owner: 'Checkout',
    description:
      'Confirms an intent and returns either a final status or the next customer action, such as a bank challenge.',
    auth: 'Secret or publishable key',
    rateLimit: '300 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-30.1',
    availability: 'No commitment in beta',
    related: ['intents-create'],
  },
  {
    id: 'balance-list',
    method: 'GET',
    path: '/v1/balance_transactions',
    requests: 421730,
    errorRate: 0.11,
    p50: 52,
    p95: 132,
    p99: 214,
    objective: 200,
    status: 'live',
    restoreTo: 'live',
    owner: 'Ledger',
    description:
      'Lists the ledger entries behind an account balance: charges, refunds, fees, and payouts. Cursor pagination returns up to 100 entries a page.',
    auth: 'Secret or restricted key',
    rateLimit: '600 / min per key',
    cache: '60 s at the edge',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-21.2',
    availability: '99.95%',
    related: ['charges-get', 'payouts-list'],
  },
  {
    id: 'payouts-list',
    method: 'GET',
    path: '/v1/payouts',
    requests: 58310,
    errorRate: 0.07,
    p50: 47,
    p95: 118,
    p99: 196,
    objective: 200,
    status: 'live',
    restoreTo: 'live',
    owner: 'Ledger',
    description:
      'Lists bank payouts with their arrival date and settlement status, newest first.',
    auth: 'Secret or restricted key',
    rateLimit: '600 / min per key',
    cache: '60 s at the edge',
    regions: 'us-east-1, eu-west-1',
    release: '2026-06-21.2',
    availability: '99.95%',
    related: ['balance-list'],
  },
  {
    id: 'disputes-evidence',
    method: 'POST',
    path: '/v1/disputes/:id/evidence',
    requests: 7204,
    errorRate: 0.43,
    p50: 280,
    p95: 590,
    p99: 940,
    objective: 700,
    status: 'live',
    restoreTo: 'live',
    owner: 'Ledger',
    description:
      'Attaches evidence files to an open dispute. Files are virus-scanned before the request returns.',
    auth: 'Secret key',
    rateLimit: '120 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1',
    release: '2026-06-14.3',
    availability: '99.9%',
    related: ['charges-get'],
  },
  {
    id: 'tokens-delete',
    method: 'DELETE',
    path: '/v1/tokens/:id',
    requests: 2310,
    errorRate: 0.02,
    p50: 22,
    p95: 61,
    p99: 95,
    objective: null,
    status: 'deprecated',
    restoreTo: 'live',
    owner: 'Identity',
    description:
      'Detaches a saved card token. Existing integrations keep working until the sunset date of January 1, 2027.',
    auth: 'Secret key',
    rateLimit: '120 / min per key',
    cache: 'None, mutating',
    regions: 'us-east-1',
    release: '2025-11-08.2',
    availability: 'Best effort',
    related: ['customers-get'],
  },
];

// Share of a day's traffic per UTC hour, before per-route variation.
const DIURNAL = [
  34, 29, 26, 25, 28, 36, 48, 61, 74, 86, 93, 97, 99, 100, 98, 95, 91, 86, 79,
  71, 63, 55, 47, 40,
];

interface Hour {
  requests: number;
  errors: number;
  p95: number;
}

/** Stable pseudo-noise in 0..1 so each route gets its own fixed curve. */
function noise(seed: number, index: number) {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function hourly(endpoint: Endpoint): Hour[] {
  const seed = endpoint.path.length * 7 + endpoint.p95;
  const shift = Math.floor(noise(seed, 40) * 9) - 4;
  const load = DIURNAL.map(
    (_, i) => DIURNAL[(i + shift + 24) % 24] * (0.8 + noise(seed, i) * 0.4),
  );
  const loadSum = load.reduce((a, b) => a + b, 0);
  const from = endpoint.incident?.fromHour ?? 24;
  const failing = load.map(
    (v, i) => v * (0.5 + noise(seed + 3, i)) * (i >= from ? 7 : 1),
  );
  const failSum = failing.reduce((a, b) => a + b, 0);
  const totalErrors = (endpoint.requests * endpoint.errorRate) / 100;
  return load.map((v, i) => ({
    requests: Math.round((endpoint.requests * v) / loadSum),
    errors: Math.round((totalErrors * failing[i]) / failSum),
    p95: Math.round(
      endpoint.p95 *
        (0.78 + (v / 110) * 0.2 + noise(seed + 9, i) * 0.12) *
        (endpoint.incident ? (i >= from ? 1.12 : 0.52) : 1),
    ),
  }));
}

const count = (n: number) => Math.round(n).toLocaleString('en-US');
const compact = (n: number) =>
  n >= 1e6
    ? \`\${(n / 1e6).toFixed(2)}M\`
    : n >= 1e4
      ? \`\${Math.round(n / 1e3)}K\`
      : count(n);
const isOverObjective = (e: Endpoint) =>
  e.objective != null && e.p95 > e.objective && e.status !== 'deprecated';

// ============= STYLES =============

const PHONE = '@media (max-width: 720px)';
const MID = '@media (max-width: 1120px)';
const HOVER = '@media (hover: hover)';
const STILL = '@media (prefers-reduced-motion: reduce)';

// Product hues live in inline custom properties on the root: the StyleX CSS
// pass rewrites a light-dark() literal into a fallback that ignores the
// page's own color-scheme, while an inline var keeps the native function.
const HUES = {
  '--tie-brand': 'light-dark(#5546D6, #A79CFF)',
  '--tie-brand-soft': 'light-dark(#C9C4F3, #4A4670)',
  '--tie-panel': 'light-dark(#F7F8FB, #18181A)',
} as CSSProperties;
const BRAND = 'var(--tie-brand)';
const BRAND_SOFT = 'var(--tie-brand-soft)';
const PANEL = 'var(--tie-panel)';
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const flash = stylex.keyframes({
  from: {backgroundColor: 'var(--color-accent-muted)'},
  to: {backgroundColor: 'transparent'},
});

const s = stylex.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '14px',
    lineHeight: '20px',
  },
  gutter: {paddingInline: {default: '24px', [PHONE]: '16px'}},

  // Header
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    height: '56px',
  },
  mark: {width: '28px', height: '28px', flexShrink: 0, color: BRAND},
  titleBlock: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '10px',
    minWidth: 0,
    flexGrow: 1,
  },
  title: {fontSize: '17px', lineHeight: '24px', letterSpacing: '-0.01em'},
  subtle: {
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  hidePhone: {display: {default: null, [PHONE]: 'none'}},

  // KPI strip
  kpis: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  kpi: {
    position: 'relative',
    paddingBlock: {default: '18px', [PHONE]: '12px'},
    paddingInline: {default: '24px', [PHONE]: '16px'},
    minWidth: 0,
    borderInlineStartWidth: {default: '1px', ':first-child': 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  // On the 2x2 phone grid the third cell starts a row.
  kpiThird: {
    borderInlineStartWidth: {default: '1px', [PHONE]: 0},
  },
  kpiLower: {
    borderBlockStartWidth: {default: 0, [PHONE]: '1px'},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  kpiLabel: {
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  kpiValue: {
    marginBlockStart: '4px',
    fontSize: {default: '24px', [PHONE]: '20px'},
    lineHeight: {default: '30px', [PHONE]: '26px'},
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  kpiNote: {
    fontSize: '12px',
    lineHeight: '16px',
    marginBlockStart: '2px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  warnText: {color: 'var(--color-text-warning)'},

  // Filter bar
  bar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    paddingBlock: '12px',
  },
  search: {
    width: {default: '260px', [PHONE]: '100%'},
    flexShrink: 0,
  },
  spacer: {flexGrow: 1},

  // Table
  table: {tableLayout: 'fixed', width: '100%', borderCollapse: 'separate', borderSpacing: 0},
  th: {
    textAlign: 'start',
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: '34px',
    paddingBlock: 0,
    paddingInline: '12px',
    fontSize: '12px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    height: '24px',
    marginInline: '-6px',
    paddingInline: '6px',
    borderWidth: 0,
    borderRadius: '6px',
    font: 'inherit',
    cursor: 'pointer',
    color: {default: 'inherit', ':hover': 'var(--color-text-primary)'},
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  sortOn: {color: 'var(--color-text-primary)'},
  end: {textAlign: 'end'},

  row: {
    cursor: 'pointer',
    scrollMarginBlockStart: '40px',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
  },
  rowOpen: {
    backgroundColor: {default: PANEL, ':hover': PANEL},
  },
  rowFlash: {
    animationName: {default: flash, [STILL]: 'none'},
    animationDuration: '1200ms',
  },
  td: {
    height: {default: '44px', [PHONE]: '60px'},
    paddingBlock: 0,
    paddingInline: '12px',
    fontSize: '13px',
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    verticalAlign: 'middle',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tdOpen: {borderBlockEndColor: 'transparent'},
  tdFirst: {
    paddingInlineStart: {default: '18px', [PHONE]: '8px'},
    paddingInlineEnd: 0,
    overflow: 'visible',
  },
  tdLast: {paddingInlineEnd: {default: '24px', [PHONE]: '16px'}},
  chevron: {
    display: 'inline-flex',
    transitionProperty: 'transform',
    transitionDuration: {default: '200ms', [STILL]: '0ms'},
    transitionTimingFunction: EASE,
  },
  chevronOpen: {transform: 'rotate(90deg)'},

  route: {display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0},
  method: {
    flexShrink: 0,
    width: '52px',
    paddingBlock: '1px',
    borderRadius: '5px',
    fontFamily: 'var(--font-family-code)',
    fontSize: '10.5px',
    lineHeight: '16px',
    fontWeight: 600,
    letterSpacing: '0.02em',
    textAlign: 'center',
  },
  GET: {
    color: 'var(--color-text-blue)',
    backgroundColor: 'var(--color-background-blue)',
  },
  POST: {
    color: 'var(--color-text-green)',
    backgroundColor: 'var(--color-background-green)',
  },
  DELETE: {
    color: 'var(--color-text-red)',
    backgroundColor: 'var(--color-background-red)',
  },
  path: {
    fontFamily: 'var(--font-family-code)',
    fontSize: '12.5px',
    lineHeight: '20px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  param: {color: BRAND},
  pathOff: {
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
    textDecorationColor: 'var(--color-border-emphasized)',
  },
  second: {
    marginBlockStart: '2px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },

  spark: {display: 'block', width: '100%', height: '24px', color: BRAND},
  sparkOff: {color: 'var(--color-text-disabled)'},

  status: {display: 'inline-flex', alignItems: 'center', gap: '8px'},

  // Latency range: P50 to P95 on a log scale, objective as a tick.
  latency: {display: 'flex', alignItems: 'center', gap: '12px'},
  range: {
    position: 'relative',
    height: '4px',
    flexGrow: 1,
    borderRadius: '2px',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  rangeFill: {
    position: 'absolute',
    insetBlock: 0,
    borderRadius: '2px',
    backgroundColor: BRAND,
  },
  rangeWarn: {backgroundColor: 'var(--color-warning)'},
  rangeOff: {backgroundColor: 'var(--color-text-disabled)'},
  rangeTick: {
    position: 'absolute',
    insetBlock: '-4px',
    width: '2px',
    marginInlineStart: '-1px',
    borderRadius: '1px',
    backgroundColor: 'var(--color-text-secondary)',
  },
  ms: {width: '64px', textAlign: 'end', flexShrink: 0},

  // Expansion panel
  panelCell: {padding: 0, backgroundColor: PANEL},
  reveal: {
    display: 'grid',
    gridTemplateRows: '0fr',
    opacity: 0,
    transitionProperty: 'grid-template-rows, opacity',
    transitionDuration: {default: '280ms', [STILL]: '0ms'},
    transitionTimingFunction: EASE,
  },
  revealOpen: {gridTemplateRows: '1fr', opacity: 1},
  clip: {overflow: 'hidden', minHeight: 0},
  panel: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1.5fr) minmax(280px, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: '48px',
    rowGap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: '24px',
    paddingInlineStart: {default: '62px', [PHONE]: '16px'},
    paddingInlineEnd: {default: '24px', [PHONE]: '16px'},
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  lead: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: '16px',
  },
  prose: {
    margin: 0,
    flexGrow: 1,
    flexBasis: '320px',
    maxWidth: '68ch',
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  actions: {
    display: 'flex',
    gap: '8px',
    marginInlineStart: {default: 'auto', [PHONE]: 0},
  },
  incident: {
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    paddingBlock: '8px',
    paddingInline: '12px',
    borderRadius: 'var(--radius-inner)',
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-warning)',
    backgroundColor: 'var(--color-warning-muted)',
  },
  incidentIcon: {display: 'inline-flex', paddingBlockStart: '2px'},

  // Hourly chart
  chartHead: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    marginBlockEnd: '14px',
  },
  readout: {
    flexGrow: 1,
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  readoutValue: {color: 'var(--color-text-primary)', fontWeight: 600},
  plot: {
    position: 'relative',
    display: 'flex',
    alignItems: 'stretch',
    height: '112px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  slot: {
    display: 'flex',
    alignItems: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    paddingInline: {default: '2px', [PHONE]: '1px'},
  },
  barFill: {
    width: '100%',
    minHeight: '2px',
    borderStartStartRadius: '3px',
    borderStartEndRadius: '3px',
    backgroundColor: BRAND,
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '240ms', [STILL]: '0ms'},
    transitionTimingFunction: EASE,
  },
  barDim: {backgroundColor: BRAND_SOFT},
  barWarn: {backgroundColor: 'var(--color-warning)'},
  threshold: {
    position: 'absolute',
    insetInline: 0,
    height: 0,
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  thresholdLabel: {
    position: 'absolute',
    insetInlineStart: 0,
    bottom: '3px',
    paddingInlineEnd: '6px',
    fontSize: '11px',
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    backgroundColor: PANEL,
  },
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: '6px',
    fontSize: '11px',
    lineHeight: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  facts: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr)',
    margin: 0,
    alignContent: 'start',
    fontSize: '13px',
    lineHeight: '20px',
  },
  dt: {
    paddingBlock: '5px',
    color: 'var(--color-text-secondary)',
  },
  dd: {margin: 0, paddingBlock: '5px', fontVariantNumeric: 'tabular-nums'},

  related: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
  },
  relatedLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    minWidth: 0,
    maxWidth: '100%',
    height: '32px',
    paddingInlineStart: '6px',
    paddingInlineEnd: '10px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border)',
      ':hover': {[HOVER]: 'var(--color-border-emphasized)'},
    },
    borderRadius: 'var(--radius-inner)',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-surface)',
    cursor: 'pointer',
    outlineWidth: '2px',
    outlineOffset: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },

  empty: {paddingBlock: '72px', paddingInline: '16px'},
  foot: {
    paddingBlock: '14px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },

  form: {display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px'},
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: '8px'},
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

// ============= PIECES =============

/** Gateway mark: one inbound line fanning out to three routes. */
function GatewayMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="currentColor" />
      <g
        fill="none"
        stroke="var(--color-background-surface)"
        strokeWidth="2"
        strokeLinecap="round">
        <path d="M6.5 14h15" />
        <path d="M11 14c3.5 0 4-6 10.5-6" />
        <path d="M11 14c3.5 0 4 6 10.5 6" />
      </g>
    </svg>
  );
}

function MethodTag({method}: {method: Method}) {
  return <span {...stylex.props(s.method, s[method])}>{method}</span>;
}

/** Route path with \`:params\` picked out in the brand hue. */
function RoutePath({path, isOff}: {path: string; isOff?: boolean}) {
  return (
    <span title={path} {...stylex.props(s.path, isOff && s.pathOff)}>
      {path.split(/(:[a-z_]+)/).map((part, i) =>
        part.startsWith(':') ? (
          <span key={i} {...stylex.props(!isOff && s.param)}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </span>
  );
}

function StatusCell({status}: {status: Status}) {
  const meta = STATUS[status];
  return (
    <span {...stylex.props(s.status)}>
      <StatusDot
        variant={meta.dot}
        label={meta.label}
        isPulsing={status === 'degraded'}
        style={status === 'beta' ? {backgroundColor: BRAND} : undefined}
      />
      <span aria-hidden="true">{meta.label}</span>
    </span>
  );
}

function Sparkline({hours, isOff}: {hours: Hour[]; isOff: boolean}) {
  const max = Math.max(...hours.map(h => h.requests), 1);
  const points = hours.map(
    (h, i) => [(i / (hours.length - 1)) * 100, 22 - (h.requests / max) * 19] as const,
  );
  const line = points.map(([x, y]) => \`\${x.toFixed(1)},\${y.toFixed(1)}\`).join(' ');
  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      aria-hidden="true"
      {...stylex.props(s.spark, isOff && s.sparkOff)}>
      <polygon points={\`0,24 \${line} 100,24\`} fill="currentColor" opacity="0.12" />
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Position on a 20 ms to 2 s log scale, in percent. */
const latencyPos = (ms: number) =>
  Math.min(100, Math.max(0, (Math.log(ms / 20) / Math.log(100)) * 100));

function LatencyRange({endpoint}: {endpoint: Endpoint}) {
  const {p50, p95, objective} = endpoint;
  if (p95 === 0) {
    return <span {...stylex.props(s.subtle)}>No traffic</span>;
  }
  const from = latencyPos(p50);
  return (
    <span {...stylex.props(s.latency)}>
      <span
        role="img"
        aria-label={\`P50 \${p50} ms, P95 \${p95} ms\${objective ? \`, objective \${objective} ms\` : ''}\`}
        {...stylex.props(s.range)}>
        <span
          {...stylex.props(
            s.rangeFill,
            isOverObjective(endpoint) && s.rangeWarn,
            endpoint.status === 'deprecated' && s.rangeOff,
          )}
          style={{insetInlineStart: \`\${from}%\`, width: \`\${latencyPos(p95) - from}%\`}}
        />
        {objective != null && (
          <span
            {...stylex.props(s.rangeTick)}
            style={{insetInlineStart: \`\${latencyPos(objective)}%\`}}
          />
        )}
      </span>
      <span {...stylex.props(s.ms)}>{count(p95)} ms</span>
    </span>
  );
}

type Metric = 'requests' | 'errors' | 'p95';

function HourlyChart({endpoint, hours}: {endpoint: Endpoint; hours: Hour[]}) {
  const [metric, setMetric] = useState<Metric>(
    endpoint.incident ? 'errors' : 'requests',
  );
  const [active, setActive] = useState<number | null>(null);
  const values = hours.map(h => h[metric]);
  const threshold = metric === 'p95' ? endpoint.objective : null;
  const max = Math.max(...values, threshold ?? 0, 1) * 1.06;
  const from = endpoint.incident?.fromHour ?? 24;

  const total =
    metric === 'requests'
      ? count(endpoint.requests)
      : metric === 'errors'
        ? count((endpoint.requests * endpoint.errorRate) / 100)
        : \`\${count(endpoint.p95)} ms\`;
  const unit = {requests: 'requests', errors: 'failed', p95: 'at P95'}[metric];
  const shown =
    active == null
      ? total
      : \`\${count(values[active])}\${metric === 'p95' ? ' ms' : ''}\`;
  const when =
    active == null
      ? 'over 24 hours'
      : \`at \${String(active).padStart(2, '0')}:00 UTC\`;

  return (
    <div>
      <div {...stylex.props(s.chartHead)}>
        <div {...stylex.props(s.readout)}>
          <span {...stylex.props(s.readoutValue)}>{shown}</span> {unit} {when}
        </div>
        <SegmentedControl
          label="Chart metric"
          size="sm"
          value={metric}
          onChange={value => setMetric(value as Metric)}>
          <SegmentedControlItem value="requests" label="Traffic" />
          <SegmentedControlItem value="errors" label="Errors" />
          <SegmentedControlItem value="p95" label="Latency" />
        </SegmentedControl>
      </div>
      <div
        role="img"
        aria-label={\`Hourly chart: \${total} \${unit} over 24 hours\`}
        onPointerLeave={() => setActive(null)}
        {...stylex.props(s.plot)}>
        {values.map((value, i) => {
          const isWarn =
            threshold != null ? value > threshold : metric === 'errors' && i >= from;
          return (
            <span
              key={i}
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
              {...stylex.props(s.slot)}>
              <span
                {...stylex.props(
                  s.barFill,
                  active != null && active !== i && s.barDim,
                  isWarn && (active == null || active === i) && s.barWarn,
                )}
                style={{height: \`\${(value / max) * 100}%\`}}
              />
            </span>
          );
        })}
        {threshold != null && (
          <span
            {...stylex.props(s.threshold)}
            style={{bottom: \`\${(threshold / max) * 100}%\`}}>
            <span {...stylex.props(s.thresholdLabel)}>
              Objective {threshold} ms
            </span>
          </span>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.axis)}>
        {['00:00', '06:00', '12:00', '18:00', '23:00'].map(label => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}

function Fact({label, children}: {label: string; children: ReactNode}) {
  return (
    <>
      <dt {...stylex.props(s.dt)}>{label}</dt>
      <dd {...stylex.props(s.dd)}>{children}</dd>
    </>
  );
}

function CopyCurl({endpoint}: {endpoint: Endpoint}) {
  const [isCopied, setIsCopied] = useState(false);
  const copy = () => {
    const command = \`curl -X \${endpoint.method} "$GATEWAY_URL\${endpoint.path}" -H "Authorization: Bearer $GATEWAY_KEY"\`;
    void navigator.clipboard?.writeText(command).catch(() => {});
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1600);
  };
  return (
    <Button
      label={isCopied ? 'Copied' : 'Copy cURL'}
      size="sm"
      variant="secondary"
      icon={<Icon icon={isCopied ? CheckIcon : TerminalIcon} size="sm" />}
      onClick={copy}
    />
  );
}

function EndpointPanel({
  endpoint,
  hours,
  related,
  isPhone,
  onJump,
  onToggleDeprecated,
}: {
  endpoint: Endpoint;
  hours: Hour[];
  related: Endpoint[];
  isPhone: boolean;
  onJump: (id: string) => void;
  onToggleDeprecated: (id: string) => void;
}) {
  const isDeprecated = endpoint.status === 'deprecated';
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.lead)}>
        <p {...stylex.props(s.prose)}>{endpoint.description}</p>
        <div {...stylex.props(s.actions)}>
          <CopyCurl endpoint={endpoint} />
          <Button
            label={isDeprecated ? 'Restore' : 'Deprecate'}
            size="sm"
            variant="ghost"
            icon={
              <Icon
                icon={isDeprecated ? ArchiveRestoreIcon : ArchiveIcon}
                size="sm"
              />
            }
            onClick={() => onToggleDeprecated(endpoint.id)}
          />
        </div>
      </div>
      {endpoint.incident && !isDeprecated && (
        <div {...stylex.props(s.incident)}>
          <span {...stylex.props(s.incidentIcon)}>
            <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
          </span>
          {endpoint.incident.note}
        </div>
      )}
      <HourlyChart endpoint={endpoint} hours={hours} />
      <dl {...stylex.props(s.facts)}>
        {isPhone && <Fact label="Error rate">{endpoint.errorRate.toFixed(2)}%</Fact>}
        <Fact label="Owner">{endpoint.owner}</Fact>
        <Fact label="Auth">{endpoint.auth}</Fact>
        <Fact label="Rate limit">{endpoint.rateLimit}</Fact>
        <Fact label="Cache">{endpoint.cache}</Fact>
        <Fact label="Regions">{endpoint.regions}</Fact>
        <Fact label="Availability">{endpoint.availability}</Fact>
        <Fact label="Release">{endpoint.release}</Fact>
      </dl>
      {related.length > 0 && (
        <div {...stylex.props(s.related)}>
          <span {...stylex.props(s.subtle)}>Used with</span>
          {related.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => onJump(item.id)}
              {...stylex.props(s.relatedLink)}>
              <MethodTag method={item.method} />
              <RoutePath path={item.path} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  note,
  isWarn,
  position,
}: {
  label: string;
  value: string;
  note: string;
  isWarn?: boolean;
  position: number;
}) {
  return (
    <div
      {...stylex.props(
        s.kpi,
        position === 2 && s.kpiThird,
        position >= 2 && s.kpiLower,
      )}>
      <div {...stylex.props(s.kpiLabel)}>{label}</div>
      <div {...stylex.props(s.kpiValue)}>{value}</div>
      <div {...stylex.props(s.kpiNote, isWarn && s.warnText)}>{note}</div>
    </div>
  );
}

function NewEndpointDialog({
  isOpen,
  existing,
  onOpenChange,
  onCreate,
}: {
  isOpen: boolean;
  existing: Endpoint[];
  onOpenChange: (isOpen: boolean) => void;
  onCreate: (method: Method, path: string, owner: string) => void;
}) {
  const [method, setMethod] = useState<Method>('GET');
  const [path, setPath] = useState('/v1/');
  const [owner, setOwner] = useState(OWNERS[0]);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const clean = path.trim();
    if (!/^\\/v\\d+(\\/[a-z_]+|\\/:[a-z_]+)+$/.test(clean)) {
      setError('Use a versioned path in lowercase, such as /v1/payouts/:id.');
      return;
    }
    if (existing.some(e => e.method === method && e.path === clean)) {
      setError(\`\${method} \${clean} is already registered.\`);
      return;
    }
    onCreate(method, clean, owner);
    setPath('/v1/');
    setError(null);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      width={440}
      purpose="form">
      <DialogHeader
        title="New endpoint"
        subtitle="Registers a beta route with no traffic."
        onOpenChange={onOpenChange}
      />
      <form
        {...stylex.props(s.form)}
        onSubmit={event => {
          event.preventDefault();
          submit();
        }}>
        <SegmentedControl
          label="Method"
          layout="fill"
          value={method}
          onChange={value => setMethod(value as Method)}>
          {METHODS.map(m => (
            <SegmentedControlItem key={m} value={m} label={m} />
          ))}
        </SegmentedControl>
        <TextInput
          label="Path"
          value={path}
          hasAutoFocus
          onChange={value => {
            setPath(value);
            setError(null);
          }}
          status={error ? {type: 'error', message: error} : undefined}
        />
        <Selector
          label="Owner"
          options={OWNERS}
          value={owner}
          onChange={setOwner}
        />
        <div {...stylex.props(s.formActions)}>
          <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button label="Add endpoint" variant="primary" type="submit" />
        </div>
      </form>
    </Dialog>
  );
}

// ============= PAGE =============

export default function TableInlineExpansionTemplate() {
  const [endpoints, setEndpoints] = useState(SEED);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(
    () => new Set(['charges-create']),
  );
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState<'all' | Method>('all');
  const [status, setStatus] = useState<string>('all');
  const [sort, setSort] = useState<{key: SortKey; isDesc: boolean} | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [message, setMessage] = useState('');
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const isPhone = useMediaQuery('(max-width: 720px)');
  const isMid = useMediaQuery('(max-width: 1120px)');
  const columnCount = isPhone ? 3 : isMid ? 6 : 8;

  const hoursById = useMemo(
    () => new Map(endpoints.map(e => [e.id, hourly(e)])),
    [endpoints],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = endpoints.filter(
      e =>
        (method === 'all' || e.method === method) &&
        (status === 'all' || e.status === status) &&
        \`\${e.method} \${e.path} \${e.owner}\`.toLowerCase().includes(needle),
    );
    if (!sort) return rows;
    const direction = sort.isDesc ? -1 : 1;
    return [...rows].sort((a, b) => {
      const [x, y] = [a[sort.key], b[sort.key]];
      return (typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y)) * direction;
    });
  }, [endpoints, method, query, sort, status]);

  const totals = useMemo(() => {
    const requests = visible.reduce((sum, e) => sum + e.requests, 0);
    const errors = visible.reduce((sum, e) => sum + (e.requests * e.errorRate) / 100, 0);
    return {
      requests,
      errors,
      over: visible.filter(isOverObjective),
      tracked: visible.filter(e => e.objective != null && e.status !== 'deprecated'),
      serving: visible.filter(e => e.status !== 'deprecated').length,
      beta: visible.filter(e => e.status === 'beta').length,
      deprecated: visible.filter(e => e.status === 'deprecated').length,
    };
  }, [visible]);

  const toggle = (id: string) =>
    setOpenIds(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const isAllOpen = visible.length > 0 && visible.every(e => openIds.has(e.id));

  const clearFilters = () => {
    setQuery('');
    setMethod('all');
    setStatus('all');
  };

  const jumpTo = (id: string) => {
    if (!visible.some(e => e.id === id)) clearFilters();
    setOpenIds(prev => new Set(prev).add(id));
    setFlashId(id);
    // Two frames: filters may need to re-render before the row exists.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        rowRefs.current.get(id)?.scrollIntoView({block: 'start', behavior: 'smooth'}),
      ),
    );
  };

  const toggleDeprecated = (id: string) => {
    const target = endpoints.find(e => e.id === id);
    if (!target) return;
    const isDeprecated = target.status === 'deprecated';
    setEndpoints(prev =>
      prev.map(e =>
        e.id === id
          ? {...e, status: isDeprecated ? e.restoreTo : 'deprecated'}
          : e,
      ),
    );
    setMessage(
      \`\${target.method} \${target.path} \${isDeprecated ? 'restored' : 'deprecated'}.\`,
    );
  };

  const create = (newMethod: Method, path: string, owner: string) => {
    const id = \`\${newMethod}-\${path}\`;
    setEndpoints(prev => [
      {
        id,
        method: newMethod,
        path,
        owner,
        requests: 0,
        errorRate: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        objective: null,
        status: 'beta',
        restoreTo: 'beta',
        description:
          'Newly registered route. It starts receiving traffic after its first deploy.',
        auth: 'Secret key',
        rateLimit: '60 / min per key',
        cache: 'None',
        regions: 'us-east-1',
        release: 'Not deployed',
        availability: 'No commitment in beta',
        related: [],
      },
      ...prev,
    ]);
    clearFilters();
    setSort(null);
    setOpenIds(prev => new Set(prev).add(id));
    setFlashId(id);
    setIsCreating(false);
    setMessage(\`\${newMethod} \${path} added.\`);
  };

  const sortHeader = (key: SortKey, label: string) => {
    const isOn = sort?.key === key;
    return (
      <button
        type="button"
        onClick={() =>
          setSort(isOn ? (sort.isDesc ? {key, isDesc: false} : null) : {key, isDesc: true})
        }
        {...stylex.props(s.sort, isOn && s.sortOn)}>
        {label}
        {isOn && (
          <Icon icon={sort.isDesc ? ArrowDownIcon : ArrowUpIcon} size="xsm" color="inherit" />
        )}
      </button>
    );
  };
  const ariaSort = (key: SortKey) =>
    sort?.key === key ? (sort.isDesc ? 'descending' : 'ascending') : undefined;

  const onRowClick = (event: MouseEvent<HTMLElement>, id: string) => {
    if ((event.target as HTMLElement).closest('button, a')) return;
    if (window.getSelection()?.toString()) return;
    toggle(id);
  };

  const errorRate = totals.requests ? (totals.errors / totals.requests) * 100 : 0;

  return (
    <div {...stylex.props(s.root)} style={HUES}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header, s.gutter)}>
              <GatewayMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Endpoints
                </Heading>
                <span {...stylex.props(s.subtle, s.hidePhone)}>
                  Payments gateway, production
                </span>
              </div>
              <span {...stylex.props(s.subtle, s.hidePhone)}>
                24 hours to Jul 1, 00:00 UTC
              </span>
              <Button
                label="New endpoint"
                variant="primary"
                size="sm"
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={() => setIsCreating(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} label="Endpoint registry">
            <div {...stylex.props(s.kpis)}>
              <Kpi
                position={0}
                label="Requests"
                value={compact(totals.requests)}
                note={\`\${visible.length} of \${endpoints.length} routes\`}
              />
              <Kpi
                position={1}
                label="Error rate"
                value={totals.requests ? \`\${errorRate.toFixed(2)}%\` : '–'}
                note={\`\${count(totals.errors)} failed\`}
              />
              <Kpi
                position={2}
                label="Within latency objective"
                value={
                  totals.tracked.length === 0
                    ? '–'
                    : \`\${totals.tracked.length - totals.over.length} of \${totals.tracked.length}\`
                }
                note={
                  totals.tracked.length === 0
                    ? 'No route here has one'
                    : totals.over.length === 0
                    ? 'All on target'
                    : totals.over.length === 1
                      ? \`\${totals.over[0].path} is over\`
                      : \`\${totals.over.length} routes are over\`
                }
                isWarn={totals.over.length > 0}
              />
              <Kpi
                position={3}
                label="In service"
                value={String(totals.serving)}
                note={\`\${totals.beta} beta, \${totals.deprecated} deprecated\`}
              />
            </div>

            <div {...stylex.props(s.bar, s.gutter)}>
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Search routes"
                  isLabelHidden
                  size="sm"
                  width="100%"
                  placeholder="Search path or owner"
                  startIcon={SearchIcon}
                  value={query}
                  hasClear
                  onChange={setQuery}
                />
              </div>
              <SegmentedControl
                label="Method"
                size="sm"
                value={method}
                onChange={value => setMethod(value as 'all' | Method)}>
                <SegmentedControlItem value="all" label="All" />
                {METHODS.map(m => (
                  <SegmentedControlItem key={m} value={m} label={m} />
                ))}
              </SegmentedControl>
              <Selector
                label="Status"
                isLabelHidden
                size="sm"
                width={isPhone ? 124 : 148}
                value={status}
                onChange={setStatus}
                options={[
                  {value: 'all', label: 'Any status'},
                  ...(Object.keys(STATUS) as Status[]).map(key => ({
                    value: key,
                    label: STATUS[key].label,
                  })),
                ]}
              />
              <div {...stylex.props(s.spacer)} />
              {!isPhone && (
                <Button
                  label={isAllOpen ? 'Collapse all' : 'Expand all'}
                  size="sm"
                  variant="ghost"
                  isDisabled={visible.length === 0}
                  icon={
                    <Icon
                      icon={isAllOpen ? ChevronsDownUpIcon : ChevronsUpDownIcon}
                      size="sm"
                    />
                  }
                  onClick={() =>
                    setOpenIds(isAllOpen ? new Set() : new Set(visible.map(e => e.id)))
                  }
                />
              )}
            </div>

            {visible.length === 0 ? (
              <div {...stylex.props(s.empty)}>
                <EmptyState
                  title="No routes match"
                  description="Try a different path, method, or status."
                  icon={<Icon icon={SearchXIcon} size="lg" />}
                  actions={
                    <Button label="Clear filters" variant="secondary" onClick={clearFilters} />
                  }
                />
              </div>
            ) : (
              <>
                <table aria-label="Gateway endpoints" {...stylex.props(s.table)}>
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell
                        xstyle={[s.th, s.tdFirst]}
                        style={{width: isPhone ? 40 : 50}}>
                        <span {...stylex.props(s.srOnly)}>Details</span>
                      </TableHeaderCell>
                      <TableHeaderCell xstyle={s.th} aria-sort={ariaSort('path')}>
                        {sortHeader('path', 'Route')}
                      </TableHeaderCell>
                      {!isMid && (
                        <TableHeaderCell xstyle={s.th} style={{width: 148}}>
                          Traffic
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell
                          xstyle={[s.th, s.end]}
                          style={{width: 116}}
                          aria-sort={ariaSort('requests')}>
                          {sortHeader('requests', 'Requests')}
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell
                          xstyle={[s.th, s.end]}
                          style={{width: 104}}
                          aria-sort={ariaSort('errorRate')}>
                          {sortHeader('errorRate', 'Errors')}
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell
                          xstyle={[s.th, s.end]}
                          style={{width: isMid ? 180 : 224}}
                          aria-sort={ariaSort('p95')}>
                          {sortHeader('p95', 'P95 latency')}
                        </TableHeaderCell>
                      )}
                      <TableHeaderCell
                        xstyle={[s.th, (isPhone || isMid) && s.tdLast]}
                        style={{width: isPhone ? 124 : 136}}>
                        Status
                      </TableHeaderCell>
                      {!isMid && (
                        <TableHeaderCell xstyle={[s.th, s.tdLast]} style={{width: 156}}>
                          Owner
                        </TableHeaderCell>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map(endpoint => {
                      const isOpen = openIds.has(endpoint.id);
                      const isOff = endpoint.status === 'deprecated';
                      const hours = hoursById.get(endpoint.id) ?? [];
                      const panelId = \`route-\${endpoint.id}\`;
                      const cell = [s.td, isOpen && s.tdOpen];
                      const isNoisy = endpoint.errorRate >= 1;
                      return [
                        <TableRow
                          key={endpoint.id}
                          ref={node => {
                            if (node) rowRefs.current.set(endpoint.id, node);
                            else rowRefs.current.delete(endpoint.id);
                          }}
                          onClick={event => onRowClick(event, endpoint.id)}
                          onAnimationEnd={() => setFlashId(null)}
                          xstyle={[
                            s.row,
                            isOpen && s.rowOpen,
                            flashId === endpoint.id && s.rowFlash,
                          ]}>
                          <TableCell xstyle={[...cell, s.tdFirst]}>
                            <IconButton
                              label={\`\${isOpen ? 'Collapse' : 'Expand'} \${endpoint.method} \${endpoint.path}\`}
                              size="sm"
                              variant="ghost"
                              aria-expanded={isOpen}
                              aria-controls={panelId}
                              icon={
                                <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                                  <Icon icon={ChevronRightIcon} size="sm" />
                                </span>
                              }
                              onClick={() => toggle(endpoint.id)}
                            />
                          </TableCell>
                          <TableCell xstyle={cell}>
                            <div {...stylex.props(s.route)}>
                              <MethodTag method={endpoint.method} />
                              <RoutePath path={endpoint.path} isOff={isOff} />
                            </div>
                            {isPhone && (
                              <div {...stylex.props(s.second)}>
                                {compact(endpoint.requests)} requests,{' '}
                                <span {...stylex.props(isOverObjective(endpoint) && s.warnText)}>
                                  {count(endpoint.p95)} ms
                                </span>
                              </div>
                            )}
                          </TableCell>
                          {!isMid && (
                            <TableCell xstyle={cell}>
                              <Sparkline hours={hours} isOff={isOff} />
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={[...cell, s.end]}>
                              {count(endpoint.requests)}
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={[...cell, s.end, isNoisy && s.warnText]}>
                              {endpoint.errorRate.toFixed(2)}%
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={[...cell, s.end]}>
                              <LatencyRange endpoint={endpoint} />
                            </TableCell>
                          )}
                          <TableCell xstyle={[...cell, (isPhone || isMid) && s.tdLast]}>
                            <StatusCell status={endpoint.status} />
                          </TableCell>
                          {!isMid && (
                            <TableCell xstyle={[...cell, s.tdLast]}>{endpoint.owner}</TableCell>
                          )}
                        </TableRow>,
                        <TableRow key={\`\${endpoint.id}-panel\`} id={panelId}>
                          <TableCell colSpan={columnCount} xstyle={s.panelCell}>
                            <div
                              inert={!isOpen}
                              {...stylex.props(s.reveal, isOpen && s.revealOpen)}>
                              <div {...stylex.props(s.clip)}>
                                <EndpointPanel
                                  endpoint={endpoint}
                                  hours={hours}
                                  isPhone={isPhone}
                                  related={endpoint.related.flatMap(
                                    id => endpoints.find(e => e.id === id) ?? [],
                                  )}
                                  onJump={jumpTo}
                                  onToggleDeprecated={toggleDeprecated}
                                />
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>,
                      ];
                    })}
                  </TableBody>
                </table>
                <div {...stylex.props(s.foot, s.gutter)}>
                  Latency bars run from P50 to P95. The tick marks the route’s P95
                  objective.
                </div>
              </>
            )}
            <div role="status" {...stylex.props(s.srOnly)}>
              {message}
            </div>
          </LayoutContent>
        }
      />
      <NewEndpointDialog
        isOpen={isCreating}
        existing={endpoints}
        onOpenChange={setIsCreating}
        onCreate={create}
      />
    </div>
  );
}
`;export{e as default};