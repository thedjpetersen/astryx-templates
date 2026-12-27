var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Artifact Pin Dock — everything an agent session made, pinned in one row ("Moor").
 *
 * Frame: pin row (52px) | viewer sheet (title bar, then the artifact) |
 * data sources panel docked to the bottom edge.
 *
 * The three regions share one state. A check that finishes in a pull request
 * redraws the ring on its pin, and running a data source changes the numbers
 * inside the pinned dashboard.
 *
 * Responsive contract:
 * - >=1000px: a pull request shows its files and its checks side by side.
 * - <1000px: checks move above the files in one column.
 * - <720px: pins and sources keep only what identifies them. The pin row
 *   scrolls sideways, source commands and run history drop into the expanded
 *   row, and the sources panel starts closed.
 *
 * Container policy: the viewer is the only sheet. Checks, files and sources are
 * hairline rows; the merge box is the one framed block because it is a decision.
 *
 * Fixture policy: fixed diffs, check times and run durations. Totals such as
 * lines changed and checks passed are counted from the rows.
 */

import {useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ChartColumnIcon,
  CheckIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  DownloadIcon,
  FileTextIcon,
  LinkIcon,
  PlayIcon,
  PlusIcon,
  TableIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PinId = 'dashboard' | 'summary' | 'pr-482' | 'pr-519' | 'accounts';
type PrId = 'pr-482' | 'pr-519';

interface Pin {
  id: PinId;
  label: string;
  made: string;
  file?: string;
}

const PINS: Pin[] = [
  {id: 'pr-482', label: 'PR 482', made: 'Opened Jul 1'},
  {id: 'pr-519', label: 'PR 519', made: 'Opened Jul 2'},
  {id: 'dashboard', label: 'q2-dashboard.html', made: 'Written Jul 2, 9:18 AM', file: 'q2-dashboard.html'},
  {id: 'summary', label: 'revenue-summary.md', made: 'Written Jul 2, 9:26 AM', file: 'revenue-summary.md'},
  {id: 'accounts', label: 'at-risk.csv', made: 'Written Jul 2, 9:31 AM', file: 'at-risk.csv'},
];

type CheckState = 'pass' | 'run' | 'fail';
interface Check {
  name: string;
  state: CheckState;
  time: string;
  log?: string;
}

interface ChangedFile {
  path: string;
  add: number;
  del: number;
  patch: string;
}

interface PullRequest {
  title: string;
  repo: string;
  number: number;
  author: string;
  from: string;
  into: string;
  body: string;
  reviewers: {name: string; verdict: 'approved' | 'waiting'}[];
  files: ChangedFile[];
}

const PULLS: Record<PrId, PullRequest> = {
  'pr-482': {
    title: 'Retry failed webhook deliveries',
    repo: 'acme/api',
    number: 482,
    author: 'Alice Devlin',
    from: 'webhook-retry',
    into: 'main',
    body: 'A delivery that times out or returns a 5xx is now tried up to five times, waiting longer each time. After the fifth failure it moves to the dead letter queue, where support can replay it.',
    reviewers: [
      {name: 'Rui Chen', verdict: 'approved'},
      {name: 'Mina Okada', verdict: 'waiting'},
    ],
    files: [
      {
        path: 'src/webhooks/dispatcher.ts',
        add: 64,
        del: 31,
        patch: '@@ -41,7 +41,10 @@ export async function dispatch(event: WebhookEvent) {\\n   const body = serialize(event);\\n-  const response = await post(event.url, body);\\n-  if (!response.ok) throw new DeliveryError(response);\\n+  const response = await withRetry(() => post(event.url, body), {\\n+    attempts: 5,\\n+    shouldRetry: isTransient,\\n+  });\\n   await markDelivered(event.id, response.status);\\n }',
      },
      {
        path: 'src/webhooks/retry.ts',
        add: 88,
        del: 0,
        patch: '@@ -0,0 +1,9 @@\\n+/** Waits 1, 4, 16, 64 seconds, each with up to 20% jitter. */\\n+export async function withRetry<T>(run: () => Promise<T>, options: RetryOptions) {\\n+  for (let attempt = 1; ; attempt += 1) {\\n+    const result = await settle(run);\\n+    if (result.ok) return result.value;\\n+    if (attempt === options.attempts || !options.shouldRetry(result.error)) throw result.error;\\n+    await sleep(backoff(attempt));\\n+  }\\n+}',
      },
      {
        path: 'src/webhooks/dead-letter.ts',
        add: 41,
        del: 12,
        patch: '@@ -18,6 +18,8 @@ export async function park(event: WebhookEvent, error: Error) {\\n   await queue.send({\\n     id: event.id,\\n-    reason: error.message,\\n+    reason: describe(error),\\n+    attempts: event.attempts,\\n+    replayable: isTransient(error),\\n   });\\n }',
      },
      {
        path: 'test/webhooks/retry.test.ts',
        add: 73,
        del: 4,
        patch: "@@ -9,4 +9,11 @@ describe('withRetry', () => {\\n+  it('stops after five attempts', async () => {\\n+    const run = vi.fn().mockRejectedValue(new TimeoutError());\\n+    await expect(withRetry(run, options)).rejects.toThrow(TimeoutError);\\n+    expect(run).toHaveBeenCalledTimes(5);\\n+  });\\n+\\n+  it('does not retry a 4xx', async () => {",
      },
      {
        path: 'config/webhooks.yaml',
        add: 6,
        del: 2,
        patch: '@@ -3,5 +3,9 @@ webhooks:\\n   timeout_ms: 8000\\n-  retry: false\\n-  alert_on_failure: true\\n+  retry:\\n+    attempts: 5\\n+    base_ms: 1000\\n+    jitter: 0.2\\n+  dead_letter_queue: webhooks-dlq\\n+  alert_after: 5',
      },
    ],
  },
  'pr-519': {
    title: 'Backfill audit events for billing exports',
    repo: 'acme/api',
    number: 519,
    author: 'Rui Chen',
    from: 'audit-backfill',
    into: 'main',
    body: 'Exports created before May have no audit trail. This adds a one-time job that rebuilds those events from the export log, 500 rows at a time.',
    reviewers: [
      {name: 'Alice Devlin', verdict: 'approved'},
      {name: 'Mina Okada', verdict: 'approved'},
    ],
    files: [
      {
        path: 'jobs/backfill-audit-events.ts',
        add: 96,
        del: 0,
        patch: '@@ -0,0 +1,7 @@\\n+export async function backfillAuditEvents(since: string) {\\n+  for await (const batch of exportsSince(since, {size: 500})) {\\n+    const events = batch.filter(row => !row.auditId).map(toAuditEvent);\\n+    await audit.insert(events, {onConflict: "ignore"});\\n+    log.info("audit backfill", {rows: events.length});\\n+  }\\n+}',
      },
      {
        path: 'src/billing/export.ts',
        add: 18,
        del: 27,
        patch: '@@ -72,6 +72,5 @@ export async function createExport(input: ExportInput) {\\n-  const row = await db.exports.insert(input);\\n-  await audit.record("export.created", row.id);\\n+  const row = await withAudit("export.created", () => db.exports.insert(input));\\n   return row;\\n }',
      },
      {
        path: 'test/billing/export.test.ts',
        add: 14,
        del: 13,
        patch: "@@ -30,5 +30,5 @@ it('records who created an export', async () => {\\n-  expect(audit.record).toHaveBeenCalled();\\n+  expect(await audit.find(row.id)).toMatchObject({actor: 'u_19'});\\n });",
      },
    ],
  },
};

const CHECKS: Record<PrId, Check[]> = {
  'pr-482': [
    {name: 'Webhook replay', state: 'fail', time: '2m 14s', log: "replay › parks a delivery after five timeouts\\n\\n  expected queue 'webhooks-dlq' to have length 1\\n  received                                    0\\n\\n  Queue was created 40 ms after the assertion ran.\\n  1 failed, 47 passed"},
    {name: 'End to end, Chrome', state: 'run', time: '6m 02s so far'},
    {name: 'End to end, Safari', state: 'run', time: '5m 48s so far'},
    {name: 'Unit tests', state: 'pass', time: '1m 36s'},
    {name: 'Types', state: 'pass', time: '41s'},
    {name: 'Lint', state: 'pass', time: '18s'},
    {name: 'Build', state: 'pass', time: '2m 09s'},
    {name: 'API contract', state: 'pass', time: '33s'},
    {name: 'Migration dry run', state: 'pass', time: '52s'},
    {name: 'Bundle size', state: 'pass', time: '12s'},
    {name: 'Dependency audit', state: 'pass', time: '26s'},
    {name: 'Secrets scan', state: 'pass', time: '9s'},
  ],
  'pr-519': [
    {name: 'Unit tests', state: 'pass', time: '1m 28s'},
    {name: 'Types', state: 'pass', time: '39s'},
    {name: 'Lint', state: 'pass', time: '17s'},
    {name: 'Build', state: 'pass', time: '2m 04s'},
    {name: 'API contract', state: 'pass', time: '31s'},
    {name: 'Backfill dry run', state: 'pass', time: '3m 40s'},
    {name: 'Dependency audit', state: 'pass', time: '25s'},
    {name: 'Secrets scan', state: 'pass', time: '8s'},
  ],
};

type SourceId = 'orders' | 'metrics' | 'churn';
interface Run {
  ms: number;
  ok: boolean;
}
interface Source {
  id: SourceId;
  name: string;
  does: 'Reads' | 'Writes';
  target: string;
  command: string;
  cadence: string;
  history: Run[];
  next: Run;
  output: string;
  nextOutput: string;
}

const passes = (...ms: number[]): Run[] => ms.map(value => ({ms: value, ok: true}));

const SOURCES: Source[] = [
  {
    id: 'orders',
    name: 'Orders feed',
    does: 'Reads',
    target: 'warehouse.orders',
    command: 'python fetch_orders.py --json',
    cadence: 'Every 5 min',
    history: passes(431, 398, 405, 520, 387, 402, 611, 396, 409, 433, 401, 412),
    next: {ms: 398, ok: true},
    output: 'connected to warehouse.orders\\nread 40,382 rows since Apr 1\\nlatest order 9:36 AM',
    nextOutput: 'connected to warehouse.orders\\nread 40,561 rows since Apr 1\\nlatest order 9:41 AM',
  },
  {
    id: 'metrics',
    name: 'Delivery metrics',
    does: 'Writes',
    target: 'metrics.webhooks',
    command: 'node push_metrics.js',
    cadence: 'Every 15 min',
    history: [...passes(1120, 1080, 1204, 1096, 1132, 1088, 1410, 1105, 1121, 1098), {ms: 2260, ok: false}, {ms: 2310, ok: false}],
    next: {ms: 1104, ok: true},
    output: 'Error: ECONNRESET writing to metrics.acme.internal:8125\\n    at flushBatch (push_metrics.js:81)\\nretry 3 of 3 failed, 2 weeks not written',
    nextOutput: 'connected to metrics.acme.internal:8125\\nwrote 2 missing weeks\\nwrote 1 current week',
  },
  {
    id: 'churn',
    name: 'At-risk accounts',
    does: 'Reads',
    target: 'crm.accounts',
    command: 'bq query --use_legacy_sql=false < at_risk.sql',
    cadence: 'Hourly',
    history: passes(3820, 3710, 3904, 3688, 4012, 3755, 3801, 3790, 3866, 3722, 3841, 3794),
    next: {ms: 3812, ok: true},
    output: 'scanned 1.2 GB\\n8 accounts at or above 0.60',
    nextOutput: 'scanned 1.2 GB\\n8 accounts at or above 0.60, no change',
  },
];

/** Orders per week, 13 weeks from Apr 1. The last week is still filling. */
const WEEKS = [2790, 2861, 2904, 3012, 2988, 3105, 3190, 3244, 3180, 3321, 3402, 3476, 2909];
const LAST_WEEK_AFTER = 3088;
/** Webhook deliveries that landed, percent. The last two weeks are missing until metrics are written. */
const DELIVERED = [97.2, 97.4, 96.9, 97.1, 96.4, 95.8, 96.1, 97.0, 97.8, 98.3, 98.9, 99.2, 99.4];

const ACCOUNTS = [
  ['Halden Systems', 'Enterprise', '0.86', '$84,000'],
  ['Larkspur Health', 'Enterprise', '0.81', '$61,200'],
  ['Junipero Foods', 'Growth', '0.74', '$22,800'],
  ['Tidewater Labs', 'Growth', '0.70', '$19,400'],
  ['Saltmarsh Media', 'Starter', '0.66', '$4,800'],
  ['Pinegrove Schools', 'Growth', '0.64', '$17,900'],
  ['Ostrava Rail', 'Enterprise', '0.62', '$48,500'],
  ['Bexley Optics', 'Starter', '0.60', '$3,600'],
];

const FILE_TEXT: Record<'dashboard' | 'summary' | 'accounts', string> = {
  dashboard:
    '<main class="q2">\\n  <header>\\n    <h1>Q2 launch review</h1>\\n    <p data-source="orders" data-field="updated_at"></p>\\n  </header>\\n\\n  <figure class="weekly">\\n    <figcaption>Orders each week</figcaption>\\n    <bar-chart data-source="orders" x="week" y="count"></bar-chart>\\n  </figure>\\n\\n  <figure class="delivery">\\n    <figcaption>Webhooks delivered</figcaption>\\n    <line-chart data-source="metrics" x="week" y="delivered" min="95" max="100"></line-chart>\\n  </figure>\\n</main>',
  summary:
    '# Q2 revenue summary\\n\\nNet revenue reached **$4.82M**, up 12.4% on Q1. Two thirds of that growth came from accounts that joined before April.\\n\\n## What moved\\n\\n- Orders passed 3,400 a week in the last full week of June.\\n- Monthly churn fell from 2.2% to **1.9%**.\\n- Partner billing slipped to July. It waits on webhook retries in PR 482.\\n\\n## Before the review\\n\\n1. Confirm June refunds with finance by July 8.\\n2. Call the three enterprise accounts in \`at-risk.csv\`.',
  accounts: \`account,plan,risk,annual_value\\n\${ACCOUNTS.map(row => row.join(',').replace(/\\$(\\d+),(\\d+)/, '$1$2').toLowerCase()).join('\\n')}\`,
};

const full = (n: number) => n.toLocaleString('en-US');
const took = (ms: number) => (ms < 1000 ? \`\${ms} ms\` : \`\${(ms / 1000).toFixed(1)} s\`);
const isPull = (id: PinId): id is PrId => id === 'pr-482' || id === 'pr-519';
const count = (checks: Check[], state: CheckState) => checks.filter(check => check.state === state).length;

// ============= STYLES =============

const PHONE = '@media (max-width: 719px)';
const NARROW = '@media (max-width: 999px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Harbor blue marks the selected pin and primary actions. Check colors stay green, amber and red. */
const theme = {
  '--color-accent': 'light-dark(#1F4F9E, #8DB4F2)',
  '--color-text-accent': 'light-dark(#1A4489, #A9C6F6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1B33)',
  '--color-accent-muted': 'light-dark(rgba(31, 79, 158, 0.09), rgba(141, 180, 242, 0.14))',
  '--color-background-body': 'light-dark(#E9EDF2, #0E1116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #181C22)',
  '--color-background-card': 'light-dark(#FFFFFF, #181C22)',
  '--color-text-secondary': 'light-dark(#4F5B69, #A3AEBB)',
  '--m-pass': 'light-dark(#1C7A45, #4CC184)',
  '--m-run': 'light-dark(#C07A00, #EDB04A)',
  '--m-fail': 'light-dark(#C22F33, #F0787A)',
  '--m-pass-wash': 'light-dark(rgba(28, 122, 69, 0.08), rgba(76, 193, 132, 0.10))',
  '--m-fail-wash': 'light-dark(rgba(194, 47, 51, 0.07), rgba(240, 120, 122, 0.11))',
  '--m-merged': 'light-dark(#6B3FA8, #B594E8)',
  '--m-track': 'light-dark(#D3DAE3, #343C47)',
} as CSSProperties;

const breathe = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.35}, '100%': {opacity: 1}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(4px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  pass: {color: 'var(--m-pass)'},
  run: {color: 'var(--m-run)'},
  fail: {color: 'var(--m-fail)'},
  merged: {color: 'var(--m-merged)'},

  // ---- pin row ----
  dock: {display: 'flex', alignItems: 'center', height: 52, gap: 6, paddingInlineStart: {default: 18, [PHONE]: 14}, paddingInlineEnd: 10},
  mark: {width: 24, height: 24, flexShrink: 0, marginInlineEnd: 8},
  pins: {display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, flexGrow: 1, overflowX: 'auto', scrollbarWidth: 'none', paddingBlock: 6},
  pin: {position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0, height: 36, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  pinOn: {color: 'var(--color-text-primary)', backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}, boxShadow: '0 0 0 1.5px var(--color-accent)'},
  pinTab: {display: 'flex', alignItems: 'center', gap: 8, height: 36, paddingInlineStart: 12, paddingInlineEnd: 14, borderRadius: 'var(--radius-full)', fontWeight: 500, whiteSpace: 'nowrap'},
  pinTabOn: {paddingInlineEnd: 34},
  pinOff: {position: 'absolute', insetInlineEnd: 6, top: 6, display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  pulse: {animationName: {default: breathe, [CALM]: 'none'}, animationDuration: '1600ms', animationIterationCount: 'infinite'},

  // ---- viewer ----
  stage: {height: '100%', boxSizing: 'border-box', paddingInline: {default: 10, [PHONE]: 0}},
  sheet: {display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', borderStartStartRadius: {default: 14, [PHONE]: 0}, borderStartEndRadius: {default: 14, [PHONE]: 0}, borderEndStartRadius: {default: 14, [PHONE]: 0}, borderEndEndRadius: {default: 14, [PHONE]: 0}, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  sheetBar: {display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minHeight: 52, paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  body: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  code: {paddingBlock: 12, paddingInline: {default: 12, [PHONE]: 0}},
  reading: {maxWidth: 680, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: 36, [PHONE]: 24}, fontSize: '0.9375rem', lineHeight: '26px'},

  // ---- pull request ----
  pull: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 348px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28, maxWidth: 1160, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: 28, [PHONE]: 20}},
  pullMain: {minWidth: 0, order: {default: 0, [NARROW]: 1}},
  pullHead: {gridColumn: '1 / -1', minWidth: 0},
  pullTitle: {fontSize: {default: '1.625rem', [PHONE]: '1.375rem'}, lineHeight: {default: '34px', [PHONE]: '30px'}, fontWeight: 600, letterSpacing: '-0.015em', margin: 0, textWrap: 'balance'},
  pullMeta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6, marginTop: 10, color: 'var(--color-text-secondary)'},
  state: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInlineStart: 8, paddingInlineEnd: 11, borderRadius: 'var(--radius-full)', color: 'var(--color-background-surface)', fontWeight: 600, fontSize: '0.8125rem'},
  stateOpen: {backgroundColor: 'var(--m-pass)'},
  stateMerged: {backgroundColor: 'var(--m-merged)'},
  branch: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', color: 'var(--color-text-accent)'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '25px', maxWidth: 640, textWrap: 'pretty'},
  sectionHead: {display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 28, paddingBottom: 8},
  rows: {listStyle: 'none', margin: 0, padding: 0, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  row: {borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  file: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto 84px', alignItems: 'center', columnGap: 10, width: '100%', minHeight: 42, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  filePhone: {gridTemplateColumns: '16px minmax(0, 1fr) auto'},
  chevron: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  patch: {margin: 0, marginBottom: 12, paddingBlock: 6, overflowX: 'auto', borderRadius: 'var(--radius-inner)', boxShadow: 'inset 0 0 0 1px var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px'},
  patchInner: {minWidth: 'max-content'},
  line: {display: 'block', paddingInline: 12, whiteSpace: 'pre'},
  lineAdd: {color: 'var(--m-pass)', backgroundColor: 'var(--m-pass-wash)'},
  lineDel: {color: 'var(--m-fail)', backgroundColor: 'var(--m-fail-wash)'},
  lineHunk: {color: 'var(--color-text-secondary)'},

  // ---- merge box ----
  aside: {minWidth: 0},
  box: {borderRadius: 'var(--radius-container)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', overflow: 'hidden'},
  boxHead: {display: 'flex', alignItems: 'center', gap: 14, paddingInline: 16, paddingBlock: 14},
  boxTitle: {fontSize: '0.9375rem', lineHeight: '20px', fontWeight: 600},
  checks: {listStyle: 'none', margin: 0, padding: 0, paddingBlock: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  check: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 32, paddingInline: 16},
  log: {margin: 0, marginInline: 12, marginBlock: 4, padding: 12, borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--m-fail-wash)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '18px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  more: {marginInlineStart: 44, marginBottom: 6, height: 28, color: 'var(--color-text-accent)', fontWeight: 500},
  boxFoot: {display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  reviewer: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- dashboard artifact ----
  board: {maxWidth: 1000, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: 32, [PHONE]: 22}},
  figures: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 20, marginTop: 22, marginBottom: 32},
  figure: {fontSize: {default: '1.875rem', [PHONE]: '1.5rem'}, lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  charts: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 3fr) minmax(0, 2fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 40},
  bars: {position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 6, height: 190, marginTop: 14},
  bar: {flexGrow: 1, flexBasis: 0, borderRadius: 3, backgroundColor: 'var(--color-accent)', opacity: 0.55, transitionProperty: 'height', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  barLast: {opacity: 1},
  axis: {display: 'flex', justifyContent: 'space-between', marginTop: 8},
  gap: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14, paddingBlock: 8, paddingInlineStart: 14, paddingInlineEnd: 8, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--m-fail-wash)', color: 'var(--m-fail)', fontWeight: 500},

  // ---- csv artifact ----
  sheetTable: {width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums'},
  th: {position: 'sticky', top: 0, height: 40, paddingInline: {default: 24, [PHONE]: 12}, textAlign: 'start', fontWeight: 500, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-background-surface)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border-emphasized)'},
  td: {height: 42, paddingInline: {default: 24, [PHONE]: 12}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  right: {textAlign: 'end'},

  // ---- data sources ----
  panel: {paddingInline: {default: 10, [PHONE]: 0}},
  panelHead: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 44, paddingInline: {default: 24, [PHONE]: 16}, boxSizing: 'border-box'},
  flip: {transform: 'rotate(180deg)'},
  sources: {listStyle: 'none', margin: 0, padding: 0, paddingBottom: 10, maxHeight: '46dvh', overflowY: 'auto', animationName: {default: rise, [CALM]: 'none'}, animationDuration: '200ms', animationTimingFunction: EASE},
  source: {position: 'relative', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sourceRow: {display: 'grid', gridTemplateColumns: '16px 172px minmax(0, 1fr) 108px 96px 124px', alignItems: 'center', columnGap: 16, width: '100%', minHeight: 48, boxSizing: 'border-box', paddingInlineStart: 24, paddingInlineEnd: 108, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  sourceRowPhone: {gridTemplateColumns: '16px minmax(0, 1fr)', columnGap: 10, minHeight: 58, paddingInlineStart: 16, paddingInlineEnd: 100},
  sourceRun: {position: 'absolute', insetInlineEnd: 16, top: 10},
  sourceRunPhone: {top: 15},
  strip: {display: 'flex', alignItems: 'flex-end', gap: 2, height: 22},
  tick: {width: 6, borderRadius: 1.5, backgroundColor: 'var(--m-pass)', opacity: 0.55, transformOrigin: 'bottom'},
  tickLast: {opacity: 1},
  tickFail: {backgroundColor: 'var(--m-fail)', opacity: 1},
  output: {margin: 0, marginInlineStart: {default: 56, [PHONE]: 16}, marginInlineEnd: {default: 24, [PHONE]: 16}, marginBottom: 12, padding: 12, borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '19px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  outputMeta: {display: 'block', marginBottom: 6, color: 'var(--color-text-secondary)'},
  high: (height: string) => ({height}),
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function MoorMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="1" y="1" width="22" height="22" rx="7" style={{fill: 'var(--color-accent)'}} />
      <path d="M7 6.5h10M8.6 6.5v7.2a3.4 3.4 0 0 0 6.8 0V6.5M4.8 18.2h14.4" fill="none" style={{stroke: 'var(--color-on-accent)'}} strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

/** One arc per check state, so the ring reads the same at 16px on a pin and at 44px in the merge box. */
function CheckRing({checks, isMerged, size}: {checks: Check[]; isMerged: boolean; size: number}) {
  const passed = count(checks, 'pass');
  const running = count(checks, 'run');
  const failed = count(checks, 'fail');
  if (isMerged) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0}}>
        <circle cx="8" cy="8" r="8" style={{fill: 'var(--m-merged)'}} />
        <path d="M5.3 5v6M5.3 5.6c.5 2.3 2 3 5 3" fill="none" style={{stroke: 'var(--color-background-surface)'}} strokeWidth="1.1" />
        <path d="M5.3 4.7h.01M5.3 11.3h.01M10.7 8.6h.01" fill="none" style={{stroke: 'var(--color-background-surface)'}} strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  const parts = [
    {n: passed, color: 'var(--m-pass)', pulse: false},
    {n: running, color: 'var(--m-run)', pulse: true},
    {n: failed, color: 'var(--m-fail)', pulse: false},
  ].filter(part => part.n > 0);
  const gap = parts.length > 1 ? 5 : 0;
  let at = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0, transform: 'rotate(-90deg)'}}>
      {parts.map(part => {
        const share = (part.n / checks.length) * 100;
        const start = at;
        at += share;
        return <circle key={part.color} cx="8" cy="8" r="6.4" fill="none" pathLength="100" strokeWidth={size > 24 ? 2 : 2.8} strokeDasharray={gap === 0 ? undefined : \`\${Math.max(share - gap, 2)} 100\`} strokeDashoffset={-start - gap / 2} style={{stroke: part.color}} {...stylex.props(part.pulse && s.pulse)} />;
      })}
    </svg>
  );
}

function CheckGlyph({state}: {state: CheckState}) {
  if (state === 'run') {
    return <Spinner size="sm" aria-label="Running" />;
  }
  return (
    <span {...stylex.props(state === 'pass' ? s.pass : s.fail)} style={{display: 'grid', placeItems: 'center'}}>
      <Icon icon={state === 'pass' ? CheckIcon : XIcon} size="sm" color="inherit" />
    </span>
  );
}

/** Five blocks split between added and removed lines. */
function DiffBlocks({add, del}: {add: number; del: number}) {
  const green = del === 0 ? 5 : Math.min(4, Math.max(1, Math.round((add / (add + del)) * 5)));
  return (
    <svg width="38" height="8" viewBox="0 0 38 8" aria-hidden="true">
      {[0, 1, 2, 3, 4].map(i => (
        <rect key={i} x={i * 8} width="6" height="8" rx="1.5" style={{fill: i < green ? 'var(--m-pass)' : 'var(--m-fail)'}} />
      ))}
    </svg>
  );
}

function Patch({text}: {text: string}) {
  return (
    <pre {...stylex.props(s.patch)}>
      <span {...stylex.props(s.patchInner)} style={{display: 'block'}}>
        {text.split('\\n').map((line, index) => (
          <span key={index} {...stylex.props(s.line, line.startsWith('@@') && s.lineHunk, line.startsWith('+') && s.lineAdd, line.startsWith('-') && s.lineDel)}>
            {line || ' '}
          </span>
        ))}
      </span>
    </pre>
  );
}

// ============= PULL REQUEST =============

function MergeBox({pull, checks, isMerged, onRerun, onMerge}: {pull: PullRequest; checks: Check[]; isMerged: boolean; onRerun: (name: string) => void; onMerge: () => void}) {
  const [showAll, setShowAll] = useState(false);
  const [openLog, setOpenLog] = useState<string | null>(null);
  const passed = count(checks, 'pass');
  const failed = count(checks, 'fail');
  const running = count(checks, 'run');
  const waiting = pull.reviewers.filter(reviewer => reviewer.verdict === 'waiting');
  const attention = checks.filter(check => check.state !== 'pass');
  const shown = showAll ? checks : [...attention, ...checks.filter(check => check.state === 'pass').slice(0, Math.max(0, 5 - attention.length))];
  const hidden = checks.length - shown.length;
  const title = isMerged ? 'Merged into main' : failed > 0 ? \`\${failed} check failed\` : running > 0 ? \`\${running} still running\` : 'All checks passed';
  return (
    <aside aria-label="Checks" {...stylex.props(s.aside)}>
      <div {...stylex.props(s.box)}>
        <div {...stylex.props(s.boxHead)} role="status">
          <CheckRing checks={checks} isMerged={isMerged} size={44} />
          <div>
            <div {...stylex.props(s.boxTitle)}>{title}</div>
            <div {...stylex.props(s.small)}>
              {passed} of {checks.length} passed{running > 0 && failed > 0 ? \`, \${running} running\` : ''}
            </div>
          </div>
        </div>
        <ul {...stylex.props(s.checks)}>
          {shown.map(check => (
            <li key={check.name}>
              <div {...stylex.props(s.check)}>
                <CheckGlyph state={check.state} />
                <span {...stylex.props(s.truncate, check.state === 'fail' && s.strong)}>{check.name}</span>
                {check.state === 'fail' ? (
                  <span style={{display: 'flex', gap: 4}}>
                    <Button label={openLog === check.name ? 'Hide log' : 'Log'} size="sm" variant="ghost" aria-expanded={openLog === check.name} onClick={() => setOpenLog(openLog === check.name ? null : check.name)} />
                    <Button label="Rerun" size="sm" onClick={() => onRerun(check.name)} />
                  </span>
                ) : (
                  <span {...stylex.props(s.small, s.num)}>{check.time}</span>
                )}
              </div>
              {openLog === check.name && check.state === 'fail' && <pre {...stylex.props(s.log)}>{check.log}</pre>}
            </li>
          ))}
          {(hidden > 0 || showAll) && (
            <li>
              <Tap xstyle={s.more} onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show fewer' : \`Show \${hidden} more that passed\`}
              </Tap>
            </li>
          )}
        </ul>
        <div {...stylex.props(s.boxFoot)}>
          {pull.reviewers.map(reviewer => (
            <div key={reviewer.name} {...stylex.props(s.reviewer)}>
              <Avatar name={reviewer.name} size={24} />
              <span {...stylex.props(s.grow, s.truncate)}>{reviewer.name}</span>
              <span {...stylex.props(s.small, reviewer.verdict === 'approved' && s.pass)}>{reviewer.verdict === 'approved' ? 'Approved' : 'Not reviewed yet'}</span>
            </div>
          ))}
          <Button
            label={isMerged ? 'Merged' : failed + running > 0 ? 'Merge when checks pass' : waiting.length > 0 ? \`Merge without \${waiting[0].name.split(' ')[0]}\` : 'Merge'}
            variant={isMerged || failed + running > 0 ? 'secondary' : 'primary'}
            width="100%"
            isDisabled={isMerged || failed + running > 0}
            onClick={onMerge}
          />
        </div>
      </div>
    </aside>
  );
}

function PullView({id, checks, isMerged, onRerun, onMerge}: {id: PrId; checks: Check[]; isMerged: boolean; onRerun: (name: string) => void; onMerge: () => void}) {
  const pull = PULLS[id];
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [openFile, setOpenFile] = useState<string | null>(pull.files[0].path);
  const add = pull.files.reduce((sum, file) => sum + file.add, 0);
  const del = pull.files.reduce((sum, file) => sum + file.del, 0);
  return (
    <div {...stylex.props(s.pull)}>
      <header {...stylex.props(s.pullHead)}>
        <h2 {...stylex.props(s.pullTitle)}>{pull.title}</h2>
        <div {...stylex.props(s.pullMeta)}>
          <span {...stylex.props(s.state, isMerged ? s.stateMerged : s.stateOpen)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              {isMerged && <circle cx="6" cy="6" r="2" fill="currentColor" />}
            </svg>
            {isMerged ? 'Merged' : 'Open'}
          </span>
          {!isPhone && <Avatar name={pull.author} size={24} />}
          <span>
            <span style={{color: 'var(--color-text-primary)', fontWeight: 500}}>{pull.author}</span> {isMerged ? 'merged' : 'wants to merge'} <span {...stylex.props(s.branch)}>{pull.from}</span> into <span {...stylex.props(s.branch)}>{pull.into}</span>
          </span>
        </div>
      </header>
      <div {...stylex.props(s.pullMain)}>
        <p {...stylex.props(s.prose)}>{pull.body}</p>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={4} accessibilityLevel={3}>
            {pull.files.length} files
          </Heading>
          <span {...stylex.props(s.num)}>
            <span {...stylex.props(s.pass)}>+{add}</span> <span {...stylex.props(s.fail)}>−{del}</span>
          </span>
        </div>
        <ul {...stylex.props(s.rows)}>
          {pull.files.map(file => {
            const isOpen = openFile === file.path;
            return (
              <li key={file.path} {...stylex.props(s.row)}>
                <Tap xstyle={[s.file, isPhone && s.filePhone]} aria-expanded={isOpen} onClick={() => setOpenFile(isOpen ? null : file.path)}>
                  <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                    <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                  </span>
                  <span {...stylex.props(s.mono, s.truncate)}>{isPhone ? file.path.split('/').pop() : file.path}</span>
                  {!isPhone && <DiffBlocks add={file.add} del={file.del} />}
                  <span {...stylex.props(s.num)} style={{textAlign: 'end', paddingInlineEnd: 4}}>
                    <span {...stylex.props(s.pass)}>+{file.add}</span> {file.del > 0 && <span {...stylex.props(s.fail)}>−{file.del}</span>}
                  </span>
                </Tap>
                {isOpen && <Patch text={file.patch} />}
              </li>
            );
          })}
        </ul>
      </div>
      <MergeBox pull={pull} checks={checks} isMerged={isMerged} onRerun={onRerun} onMerge={onMerge} />
    </div>
  );
}

// ============= FILE ARTIFACTS =============

function Dashboard({ordersFresh, metricsFresh, isRunning, onRunMetrics}: {ordersFresh: boolean; metricsFresh: boolean; isRunning: boolean; onRunMetrics: () => void}) {
  const weeks = ordersFresh ? [...WEEKS.slice(0, -1), LAST_WEEK_AFTER] : WEEKS;
  const top = 3600;
  const total = weeks.reduce((sum, n) => sum + n, 0);
  const known = metricsFresh ? DELIVERED : DELIVERED.slice(0, -2);
  const x = (i: number) => (i / (DELIVERED.length - 1)) * 300;
  const y = (value: number) => 170 - ((value - 95) / 5) * 150;
  const path = known.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)} \${y(value).toFixed(1)}\`).join(' ');
  return (
    <div {...stylex.props(s.board)}>
      <h2 {...stylex.props(s.pullTitle)}>Q2 launch review</h2>
      <div {...stylex.props(s.small)} style={{marginTop: 4}} role="status">
        Orders as of {ordersFresh ? '9:41' : '9:36'} AM
      </div>
      <div {...stylex.props(s.figures)}>
        <div>
          <div {...stylex.props(s.quiet)}>Orders this quarter</div>
          <div {...stylex.props(s.figure)}>{full(total)}</div>
        </div>
        <div>
          <div {...stylex.props(s.quiet)}>Net revenue</div>
          <div {...stylex.props(s.figure)}>$4.82M</div>
        </div>
        <div>
          <div {...stylex.props(s.quiet)}>Webhooks delivered</div>
          <div {...stylex.props(s.figure)}>{known[known.length - 1].toFixed(1)}%</div>
        </div>
      </div>
      <div {...stylex.props(s.charts)}>
        <section>
          <Heading level={4} accessibilityLevel={3}>
            Orders each week
          </Heading>
          <div {...stylex.props(s.bars)} role="img" aria-label={\`Weekly orders, ending at \${full(weeks[weeks.length - 1])} so far this week\`}>
            {weeks.map((value, i) => (
              <span key={i} title={\`Week \${i + 1}: \${full(value)}\`} {...stylex.props(s.bar, i === weeks.length - 1 && s.barLast, s.high(\`\${(value / top) * 100}%\`))} />
            ))}
          </div>
          <div {...stylex.props(s.axis, s.small)}>
            <span>Apr 1</span>
            <span>{full(weeks[weeks.length - 1])} so far this week</span>
          </div>
        </section>
        <section>
          <Heading level={4} accessibilityLevel={3}>
            Webhooks delivered
          </Heading>
          <svg viewBox="0 0 330 190" role="img" aria-label="Share of webhooks delivered each week" style={{display: 'block', width: '100%', height: 190, marginTop: 14}} preserveAspectRatio="none">
            {[95, 97.5, 100].map(line => (
              <line key={line} x1="0" x2="330" y1={y(line)} y2={y(line)} style={{stroke: 'var(--color-border)'}} vectorEffect="non-scaling-stroke" />
            ))}
            {!metricsFresh && <rect x={x(10)} y="10" width={330 - x(10)} height="160" style={{fill: 'var(--m-fail-wash)'}} />}
            <path d={path} fill="none" style={{stroke: 'var(--m-pass)'}} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {metricsFresh ? (
            <div {...stylex.props(s.axis, s.small)}>
              <span>Apr 1</span>
              <span>99.4% this week</span>
            </div>
          ) : (
            <div {...stylex.props(s.gap)}>
              <span {...stylex.props(s.grow)}>Two weeks were not written</span>
              <Button label="Run again" size="sm" isLoading={isRunning} onClick={onRunMetrics} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function AccountsTable() {
  return (
    <table {...stylex.props(s.sheetTable)}>
      <thead>
        <tr>
          {['Account', 'Plan', 'Risk', 'Annual value'].map((head, i) => (
            <th key={head} {...stylex.props(s.th, i > 1 && s.right)}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ACCOUNTS.map(row => (
          <tr key={row[0]}>
            {row.map((cell, i) => (
              <td key={i} {...stylex.props(s.td, i > 1 && s.right, i === 0 && s.strong, i === 1 && s.quiet)}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ============= DATA SOURCES =============

function RunStrip({runs}: {runs: Run[]}) {
  const longest = Math.max(...runs.map(run => run.ms));
  const failed = runs.filter(run => !run.ok).length;
  return (
    <span {...stylex.props(s.strip)} role="img" aria-label={failed === 0 ? \`Last \${runs.length} runs passed\` : \`\${failed} of the last \${runs.length} runs failed\`}>
      {runs.map((run, i) => (
        <span key={i} {...stylex.props(s.tick, i === runs.length - 1 && s.tickLast, !run.ok && s.tickFail, s.high(\`\${Math.max(22, (run.ms / longest) * 100)}%\`))} />
      ))}
    </span>
  );
}

function SourceRow({source, runs, isOpen, isRunning, isPhone, hasRun, onToggle, onRun}: {source: Source; runs: Run[]; isOpen: boolean; isRunning: boolean; isPhone: boolean; hasRun: boolean; onToggle: () => void; onRun: () => void}) {
  const last = runs[runs.length - 1];
  const result = (
    <span {...stylex.props(s.num, last.ok ? s.quiet : s.fail, !last.ok && s.strong)}>
      {isRunning ? 'Running' : last.ok ? \`Passed in \${took(last.ms)}\` : \`Failed in \${took(last.ms)}\`}
    </span>
  );
  return (
    <li {...stylex.props(s.source)}>
      <Tap xstyle={[s.sourceRow, isPhone && s.sourceRowPhone]} aria-expanded={isOpen} onClick={onToggle}>
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
        </span>
        {isPhone ? (
          <span style={{minWidth: 0}}>
            <span {...stylex.props(s.strong, s.truncate)} style={{display: 'block'}}>
              {source.name}
            </span>
            {result}
          </span>
        ) : (
          <>
            <span style={{minWidth: 0}} {...stylex.props(s.strong, s.truncate)}>
              {source.name}
            </span>
            <span {...stylex.props(s.mono, s.quiet, s.truncate)}>{source.command}</span>
            <span {...stylex.props(s.quiet)}>{source.cadence}</span>
            <RunStrip runs={runs} />
            {result}
          </>
        )}
      </Tap>
      <span {...stylex.props(s.sourceRun, isPhone && s.sourceRunPhone)}>
        <Button label="Run" aria-label={\`Run \${source.name}\`} size="sm" icon={<Icon icon={PlayIcon} size="xsm" color="inherit" />} isLoading={isRunning} onClick={onRun} />
      </span>
      {isOpen && (
        <pre {...stylex.props(s.output)}>
          <span {...stylex.props(s.outputMeta)}>
            {isPhone && \`$ \${source.command}\\n\${source.cadence}\\n\`}
            {source.does} {source.target}
          </span>
          {hasRun ? source.nextOutput : source.output}
        </pre>
      )}
    </li>
  );
}

// ============= PAGE =============

const RUN_MS = 1100;

export default function ArtifactPinDock() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [pinned, setPinned] = useState<PinId[]>(PINS.map(pin => pin.id));
  const [active, setActive] = useState<PinId>('pr-482');
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const [checks, setChecks] = useState(CHECKS);
  const [merged, setMerged] = useState<PrId[]>([]);
  const [history, setHistory] = useState<Record<SourceId, Run[]>>(() => Object.fromEntries(SOURCES.map(source => [source.id, source.history])) as Record<SourceId, Run[]>);
  const [ran, setRan] = useState<SourceId[]>([]);
  const [running, setRunning] = useState<SourceId[]>([]);
  const [panel, setPanel] = useState<boolean | null>(null);
  const [openSource, setOpenSource] = useState<SourceId | null>(null);
  const timers = useRef<number[]>([]);
  const tabs = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const {copy, isCopied} = useClipboard();

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  const isPanelOpen = panel ?? !isPhone;
  const pin = PINS.find(item => item.id === active);
  const open = pinned.map(id => PINS.find(item => item.id === id)).filter(item => item !== undefined);
  const loose = PINS.filter(item => !pinned.includes(item.id));
  const failing = SOURCES.filter(source => !history[source.id][history[source.id].length - 1].ok);

  const show = (id: PinId) => {
    setActive(id);
    setView('preview');
  };
  const unpin = (id: PinId) => {
    const at = pinned.indexOf(id);
    const rest = pinned.filter(other => other !== id);
    setPinned(rest);
    if (id === active && rest.length > 0) {
      show(rest[Math.min(at, rest.length - 1)]);
    }
    const label = PINS.find(item => item.id === id)?.label;
    const dismiss = toast({
      body: \`Unpinned \${label}\`,
      uniqueID: 'unpin',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setPinned(pinned);
            show(id);
            dismiss();
          }}
        />
      ),
    });
  };
  const rerun = (id: PrId, name: string) => {
    const set = (match: (check: Check) => boolean, next: Partial<Check>) => setChecks(now => ({...now, [id]: now[id].map(check => (match(check) ? {...check, ...next} : check))}));
    set(check => check.name === name, {state: 'run', time: 'Just started'});
    later(() => set(check => check.name === name, {state: 'pass', time: '2m 20s'}), 1600);
    later(() => set(check => check.name === 'End to end, Chrome', {state: 'pass', time: '6m 31s'}), 2600);
    later(() => set(check => check.name === 'End to end, Safari', {state: 'pass', time: '6m 44s'}), 3300);
  };
  const run = (id: SourceId) => {
    const source = SOURCES.find(item => item.id === id);
    if (!source || running.includes(id)) return;
    setRunning(now => [...now, id]);
    later(() => {
      setRunning(now => now.filter(other => other !== id));
      setRan(now => (now.includes(id) ? now : [...now, id]));
      setHistory(now => ({...now, [id]: [...now[id].slice(1), source.next]}));
    }, RUN_MS);
  };
  const onTabKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = pinned[(pinned.indexOf(active) + step + pinned.length) % pinned.length];
    show(next);
    tabs.current?.querySelector<HTMLButtonElement>(\`[data-pin="\${next}"]\`)?.focus();
  };
  const download = () => {
    if (!pin?.file || isPull(pin.id)) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([FILE_TEXT[pin.id]], {type: 'text/plain'}));
    link.download = pin.file;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const glyph = (id: PinId): ReactNode => (isPull(id) ? <CheckRing checks={checks[id]} isMerged={merged.includes(id)} size={16} /> : <Icon icon={id === 'dashboard' ? ChartColumnIcon : id === 'summary' ? FileTextIcon : TableIcon} size="sm" color="inherit" />);
  const summary = (id: PinId) => {
    if (!isPull(id)) return '';
    if (merged.includes(id)) return ', merged';
    return \`, \${count(checks[id], 'pass')} of \${checks[id].length} checks passed\`;
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.dock)}>
              <MoorMark />
              <h1 style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', margin: 0}}>Pinned artifacts</h1>
              <div ref={tabs} role="tablist" aria-label="Pinned artifacts" onKeyDown={onTabKey} {...stylex.props(s.pins)} style={{paddingInline: 2}}>
                {open.map(item => {
                  const isOn = item.id === active;
                  return (
                    <span key={item.id} role="presentation" {...stylex.props(s.pin, isOn && s.pinOn)}>
                      <Tap xstyle={[s.pinTab, isOn && s.pinTabOn]} role="tab" data-pin={item.id} id={\`pin-\${item.id}\`} aria-controls="viewer" aria-selected={isOn} aria-label={\`\${item.label}\${summary(item.id)}\`} tabIndex={isOn ? 0 : -1} onClick={() => show(item.id)}>
                        {glyph(item.id)}
                        {item.label}
                      </Tap>
                      {isOn && (
                        <Tap xstyle={s.pinOff} aria-label={\`Unpin \${item.label}\`} onClick={() => unpin(item.id)}>
                          <Icon icon={XIcon} size="xsm" color="inherit" />
                        </Tap>
                      )}
                    </span>
                  );
                })}
              </div>
              {loose.length > 0 && (
                <DropdownMenu
                  button={{label: 'Pin an artifact', variant: 'ghost', isIconOnly: true, icon: <Icon icon={PlusIcon} size="sm" />}}
                  hasChevron={false}
                  alignment="end"
                  menuWidth={260}
                  items={loose.map(item => ({
                    id: item.id,
                    label: item.label,
                    description: item.made,
                    onClick: () => {
                      setPinned([...pinned, item.id]);
                      show(item.id);
                    },
                  }))}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.stage)}>
              <section id="viewer" role="tabpanel" aria-labelledby={\`pin-\${active}\`} {...stylex.props(s.sheet)}>
                {pinned.length === 0 || !pin ? (
                  <div style={{margin: 'auto', padding: 32}}>
                    <EmptyState title="Nothing is pinned" description="Pin a file or pull request from this session to keep it here." actions={<Button label="Pin all five" onClick={() => setPinned(PINS.map(item => item.id))} />} />
                  </div>
                ) : (
                  <>
                    <div {...stylex.props(s.sheetBar)}>
                      <span {...stylex.props(s.grow, s.truncate)}>
                        {isPull(pin.id) ? (
                          <span {...stylex.props(s.strong)}>
                            {PULLS[pin.id].repo} #{PULLS[pin.id].number}
                          </span>
                        ) : (
                          <span {...stylex.props(s.strong)}>{pin.label}</span>
                        )}
                        {!isPhone && <span {...stylex.props(s.quiet)}>&ensp;{pin.made}</span>}
                      </span>
                      {pin.file && (
                        <SegmentedControl label="View" size="sm" value={view} onChange={next => setView(next as 'preview' | 'code')}>
                          <SegmentedControlItem value="preview" label="Preview" />
                          <SegmentedControlItem value="code" label={pin.id === 'summary' ? 'Markdown' : pin.id === 'accounts' ? 'CSV' : 'Code'} />
                        </SegmentedControl>
                      )}
                      <span style={{display: 'flex'}}>
                        <IconButton label={isCopied ? 'Link copied' : 'Copy link'} tooltip={isCopied ? 'Link copied' : 'Copy link'} variant="ghost" icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" />} onClick={() => copy(\`https://moor.acme.dev/q2-launch-review/\${pin.id}\`)} />
                        {pin.file && <IconButton label="Download" tooltip="Download" variant="ghost" icon={<Icon icon={DownloadIcon} size="sm" />} onClick={download} />}
                      </span>
                    </div>
                    <div key={\`\${pin.id}-\${view}\`} tabIndex={0} {...stylex.props(s.body)}>
                      {isPull(pin.id) ? (
                        <PullView id={pin.id} checks={checks[pin.id]} isMerged={merged.includes(pin.id)} onRerun={name => isPull(pin.id) && rerun(pin.id, name)} onMerge={() => isPull(pin.id) && setMerged([...merged, pin.id])} />
                      ) : view === 'code' ? (
                        <div {...stylex.props(s.code)}>
                          <CodeBlock code={FILE_TEXT[pin.id]} language={pin.id === 'dashboard' ? 'html' : pin.id === 'summary' ? 'markdown' : 'plaintext'} hasLineNumbers hasLanguageLabel={false} container="section" width="100%" isWrapped={isPhone} />
                        </div>
                      ) : pin.id === 'dashboard' ? (
                        <Dashboard ordersFresh={ran.includes('orders')} metricsFresh={ran.includes('metrics')} isRunning={running.includes('metrics')} onRunMetrics={() => run('metrics')} />
                      ) : pin.id === 'summary' ? (
                        <div {...stylex.props(s.reading)}>
                          <Markdown headingLevelStart={2}>{FILE_TEXT.summary}</Markdown>
                        </div>
                      ) : (
                        <AccountsTable />
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={0} hasDivider={false}>
            <section aria-label="Data sources" {...stylex.props(s.panel)}>
              <Tap xstyle={s.panelHead} aria-expanded={isPanelOpen} onClick={() => setPanel(!isPanelOpen)}>
                <span {...stylex.props(s.strong)}>Data sources</span>
                <span {...stylex.props(s.grow, s.truncate, failing.length > 0 ? s.fail : s.quiet)}>{failing.length > 0 ? \`\${failing[0].name} is failing\` : \`\${SOURCES.length} up to date\`}</span>
                <span {...stylex.props(s.chevron, isPanelOpen && s.flip)}>
                  <Icon icon={ChevronUpIcon} size="sm" color="inherit" />
                </span>
              </Tap>
              {isPanelOpen && (
                <ul {...stylex.props(s.sources)}>
                  {SOURCES.map(source => (
                    <SourceRow key={source.id} source={source} runs={history[source.id]} isOpen={openSource === source.id} isRunning={running.includes(source.id)} isPhone={isPhone} hasRun={ran.includes(source.id)} onToggle={() => setOpenSource(openSource === source.id ? null : source.id)} onRun={() => run(source.id)} />
                  ))}
                </ul>
              )}
            </section>
          </LayoutFooter>
        }
      />
    </div>
  );
}
`;export{e as default};