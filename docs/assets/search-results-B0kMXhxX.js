var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Corestack documentation search.
 *
 * Frame: Layout height="fill". A 60px header holds the mark and the query.
 * Below it: 240px facet rail | ranked results | 460px page preview.
 *
 * The search is real. Every keystroke stems the query, scores the 18-page
 * corpus (title, then headings, then body), counts each facet against the
 * query, and repairs terms the docs never use ("webhok" finds "webhook").
 * The strip on each result is a map of the page: one tick per match, placed
 * where the match sits, so a page about the topic looks different from a page
 * that mentions it once.
 *
 * Interaction contract:
 *   /              focus the query
 *   up, down       move through results while typing
 *   section link   opens the preview at that heading
 *   n of m arrows  step through matches inside the previewed page
 *
 * Responsive contract:
 *   >=1180px  rail | results | preview
 *   >=820px   rail | results; a result opens the preview in a Drawer
 *   <820px    results only; filters open in a Drawer; the header wraps the
 *             query onto its own row
 *
 * Fixture policy: fixed pages and dates, "today" is 30 June 2026.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Pagination} from '@astryxdesign/core/Pagination';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  BookOpenIcon,
  BracesIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CornerDownRightIcon,
  LifeBuoyIcon,
  LinkIcon,
  MessagesSquareIcon,
  SearchIcon,
  SearchXIcon,
  SlidersHorizontalIcon,
  TagIcon,
  XIcon,
} from 'lucide-react';

// ============= CORPUS =============

type DocType = 'guide' | 'reference' | 'runbook' | 'changelog' | 'community';
type Product = 'Events' | 'Payments' | 'Connect' | 'Platform';
type Age = 'month' | 'quarter' | 'year';

interface Section {
  heading: string;
  text: string;
  code?: string;
}

interface Doc {
  id: string;
  title: string;
  path: string;
  type: DocType;
  product: Product;
  /** ISO day. */
  updated: string;
  sections: Section[];
}

const TODAY = Date.UTC(2026, 5, 30);

const DOCS: Doc[] = [
  {
    id: 'retry-schedule',
    title: 'How webhook retries work',
    path: 'Events / Webhooks',
    type: 'guide',
    product: 'Events',
    updated: '2026-06-24',
    sections: [
      {
        heading: 'When a delivery is retried',
        text: 'Corestack retries a webhook when your endpoint returns anything outside the 2xx range, or takes longer than 10 seconds to answer. Redirects count as failures. A retry sends the same event ID and the same payload, with a fresh signature.',
      },
      {
        heading: 'The retry schedule',
        text: 'Live mode makes up to 16 attempts over 72 hours. The first retry comes after 30 seconds and the gap doubles until it reaches six hours. Test mode retries three times over an hour.',
        code: 'attempt   1    2    3    4    5    6   ...  16\\nwait      0s   30s  1m   2m   4m   8m  ...  6h',
      },
      {
        heading: 'Stop retries early',
        text: 'Return 410 Gone to end retries for one event. To pause a whole endpoint, disable it in the dashboard: queued webhooks wait up to seven days and are sent in order when you turn it back on.',
      },
    ],
  },
  {
    id: 'verify-signatures',
    title: 'Verify webhook signatures',
    path: 'Events / Webhooks',
    type: 'guide',
    product: 'Events',
    updated: '2026-05-19',
    sections: [
      {
        heading: 'Read the signature header',
        text: 'Every webhook carries a Corestack-Signature header with a timestamp and one or more signatures. Compute an HMAC over the timestamp and the raw body, then compare it in constant time.',
        code: "const event = corestack.webhooks.verify(\\n  request.rawBody,\\n  request.headers['corestack-signature'],\\n  process.env.ENDPOINT_SECRET,\\n);",
      },
      {
        heading: 'Allow for clock drift',
        text: 'Reject timestamps older than five minutes to block replays. Retries are signed again when they are sent, so a late retry still carries a current timestamp.',
      },
      {
        heading: 'Roll a secret',
        text: 'Both the old and new secret sign each delivery for 24 hours after you roll. Accept either one during that window.',
      },
    ],
  },
  {
    id: 'endpoint-api',
    title: 'The webhook endpoint object',
    path: 'API / Webhook endpoints',
    type: 'reference',
    product: 'Events',
    updated: '2026-06-11',
    sections: [
      {
        heading: 'Attributes',
        text: 'url is where events are sent. enabled_events lists the event types you receive. status is enabled, disabled, or suspended after 72 hours without a successful delivery.',
      },
      {
        heading: 'retry_policy',
        text: 'Controls retries for this endpoint. max_attempts accepts 1 to 16. backoff is exponential or linear. Changing the policy affects new events only, not retries already queued.',
        code: '{\\n  "id": "we_1Qk7",\\n  "url": "https://example.com/hooks",\\n  "retry_policy": {\\n    "max_attempts": 16,\\n    "backoff": "exponential"\\n  }\\n}',
      },
      {
        heading: 'Update an endpoint',
        text: 'POST /v2/webhook_endpoints/:id accepts url, enabled_events and retry_policy. Fields you leave out keep their value.',
      },
    ],
  },
  {
    id: 'idempotent-handlers',
    title: 'Handle duplicate events safely',
    path: 'Events / Best practices',
    type: 'guide',
    product: 'Events',
    updated: '2026-04-30',
    sections: [
      {
        heading: 'Expect the same event twice',
        text: 'Delivery is at least once. A webhook that timed out may have been processed before the retry arrives, so your handler has to be idempotent.',
      },
      {
        heading: 'Store the event ID',
        text: 'Insert event.id into a table with a unique constraint before doing any work. If the insert fails, you have seen the event: return 200 and stop.',
        code: 'INSERT INTO processed_events (event_id)\\nVALUES ($1)\\nON CONFLICT DO NOTHING\\nRETURNING event_id;',
      },
      {
        heading: 'Do slow work later',
        text: 'Acknowledge first, then queue the job. Handlers that call other services inline are the usual reason a retry fires.',
      },
    ],
  },
  {
    id: 'delivery-backlog',
    title: 'Clear a webhook delivery backlog',
    path: 'Runbooks / Events',
    type: 'runbook',
    product: 'Events',
    updated: '2026-06-02',
    sections: [
      {
        heading: 'Confirm the backlog',
        text: 'Open Events, then Deliveries, and filter by pending. More than 1,000 pending webhooks for one endpoint means it is failing faster than retries can drain.',
      },
      {
        heading: 'Slow the queue down',
        text: 'Lower max_attempts to 4 so old retries expire, or set a delivery rate limit on the endpoint. Both changes apply within a minute.',
      },
      {
        heading: 'Replay what was lost',
        text: 'Once the endpoint is healthy, replay the window with the CLI. Replays skip events that were already delivered.',
        code: 'corestack events replay \\\\\\n  --endpoint we_1Qk7 \\\\\\n  --from 2026-06-01T08:00Z --to 2026-06-01T11:30Z',
      },
    ],
  },
  {
    id: 'failed-payments',
    title: 'Retry failed subscription payments',
    path: 'Payments / Subscriptions',
    type: 'guide',
    product: 'Payments',
    updated: '2026-06-18',
    sections: [
      {
        heading: 'Smart retries',
        text: 'When a renewal is declined, Corestack picks the retry time from the decline code and the card network. You can set between one and eight retries over two months.',
      },
      {
        heading: 'Hard declines',
        text: 'Lost, stolen and closed cards are never retried. Ask the customer for a new payment method instead.',
      },
      {
        heading: 'Know what happened',
        text: 'Listen for the invoice.payment_failed webhook. next_attempt is null on the last retry, which is your cue to cancel or pause the subscription.',
      },
    ],
  },
  {
    id: 'changelog-backoff',
    title: 'Configurable backoff for webhook endpoints',
    path: 'Changelog / June 2026',
    type: 'changelog',
    product: 'Events',
    updated: '2026-06-11',
    sections: [
      {
        heading: 'What changed',
        text: 'You can now choose linear or exponential backoff per webhook endpoint, and cap retries between 1 and 16 attempts. Existing endpoints keep exponential backoff.',
      },
      {
        heading: 'What to do',
        text: 'Nothing, unless you pinned an API version older than 2025-11. Those versions ignore retry_policy.',
      },
    ],
  },
  {
    id: 'question-localhost',
    title: 'Why do my local webhooks retry forever?',
    path: 'Community / Events',
    type: 'community',
    product: 'Events',
    updated: '2026-03-08',
    sections: [
      {
        heading: 'Question',
        text: 'I forward events to localhost with the CLI and see the same webhook every minute, even though my server logs a 200.',
      },
      {
        heading: 'Accepted answer',
        text: 'Your framework sends 200 only after the handler returns, and yours waits on a debugger. The CLI gives up after 10 seconds and schedules a retry. Respond first, or pass --no-retry while you step through code.',
      },
    ],
  },
  {
    id: 'timeouts',
    title: 'Timeouts and backoff in the SDKs',
    path: 'Platform / SDKs',
    type: 'reference',
    product: 'Platform',
    updated: '2026-05-06',
    sections: [
      {
        heading: 'Automatic retries',
        text: 'The SDKs retry connection errors, 409 and 5xx responses twice with jitter. Requests that write data send an idempotency key so a retry cannot charge a customer twice.',
      },
      {
        heading: 'Change the defaults',
        text: 'Set maxRetries and timeout on the client, or per request. Set maxRetries to 0 if you already retry in your own job queue.',
        code: 'const corestack = new Corestack(apiKey, {\\n  maxRetries: 3,\\n  timeout: 20_000,\\n});',
      },
    ],
  },
  {
    id: 'idempotency-keys',
    title: 'Idempotency keys',
    path: 'API / Making requests',
    type: 'reference',
    product: 'Platform',
    updated: '2026-02-20',
    sections: [
      {
        heading: 'Send a key',
        text: 'Add an Idempotency-Key header to any POST. If the connection drops, retry with the same key and you get the original response back.',
      },
      {
        heading: 'How long keys last',
        text: 'Keys are kept for 24 hours. Reusing a key with different parameters returns a 400.',
      },
    ],
  },
  {
    id: 'connect-events',
    title: 'Receive events for connected accounts',
    path: 'Connect / Webhooks',
    type: 'guide',
    product: 'Connect',
    updated: '2026-04-14',
    sections: [
      {
        heading: 'One endpoint for every account',
        text: 'Create a webhook endpoint with connect set to true. Each event has an account field that says which connected account it belongs to.',
      },
      {
        heading: 'Failures on one account',
        text: 'Retries are tracked per event, so one slow account does not hold back webhooks for the others.',
      },
    ],
  },
  {
    id: 'event-types',
    title: 'Event types',
    path: 'API / Events',
    type: 'reference',
    product: 'Events',
    updated: '2026-06-25',
    sections: [
      {
        heading: 'Payments',
        text: 'payment.succeeded, payment.failed, payment.refunded and payment.disputed. The payload holds the full payment object at the time of the event.',
      },
      {
        heading: 'Endpoints',
        text: 'webhook_endpoint.suspended is sent by email as well, because the endpoint that would receive it is the one that stopped answering.',
      },
    ],
  },
  {
    id: 'signature-mismatch',
    title: 'Signature mismatch after a proxy change',
    path: 'Runbooks / Events',
    type: 'runbook',
    product: 'Events',
    updated: '2025-12-04',
    sections: [
      {
        heading: 'Symptoms',
        text: 'Every webhook fails verification with a 400 at the same moment, usually after a proxy or framework upgrade that parses and re-serialises JSON.',
      },
      {
        heading: 'Fix',
        text: 'Verify against the raw request body. Failed deliveries are still inside the retry window, so nothing is lost once verification passes again.',
      },
    ],
  },
  {
    id: 'payout-schedule',
    title: 'Payout schedules and holidays',
    path: 'Payments / Payouts',
    type: 'guide',
    product: 'Payments',
    updated: '2026-01-29',
    sections: [
      {
        heading: 'Standard timing',
        text: 'Payouts arrive two business days after a payment settles. A bank holiday in either country moves the payout to the next business day.',
      },
      {
        heading: 'Failed payouts',
        text: 'A payout rejected by the bank is returned to your balance and tried again on the next schedule once you correct the account number.',
      },
    ],
  },
  {
    id: 'rate-limits',
    title: 'Rate limits',
    path: 'API / Making requests',
    type: 'reference',
    product: 'Platform',
    updated: '2026-05-27',
    sections: [
      {
        heading: 'Limits by key',
        text: 'Live keys allow 100 reads and 100 writes a second. Test keys allow 25 of each.',
      },
      {
        heading: 'When you hit one',
        text: 'You get a 429 with a Retry-After header. Wait that long, then retry with jitter so your workers do not all come back at once.',
      },
    ],
  },
  {
    id: 'question-order',
    title: 'Are webhooks delivered in order?',
    path: 'Community / Events',
    type: 'community',
    product: 'Events',
    updated: '2026-05-30',
    sections: [
      {
        heading: 'Question',
        text: 'I sometimes get payment.refunded before payment.succeeded. Can I ask for ordered delivery?',
      },
      {
        heading: 'Accepted answer',
        text: 'No. Retries and parallel workers both reorder webhooks. Treat the event as a hint, fetch the payment by ID, and act on its current state.',
      },
    ],
  },
  {
    id: 'onboarding-accounts',
    title: 'Onboard a connected account',
    path: 'Connect / Accounts',
    type: 'guide',
    product: 'Connect',
    updated: '2026-06-05',
    sections: [
      {
        heading: 'Create an onboarding link',
        text: 'Links work once and expire after an hour. If the person leaves partway, create a new link and they continue where they stopped.',
      },
      {
        heading: 'Know when it is done',
        text: 'Wait for the account.updated webhook with payouts_enabled set to true before you send money.',
      },
    ],
  },
  {
    id: 'changelog-api-keys',
    title: 'Restricted API keys leave beta',
    path: 'Changelog / May 2026',
    type: 'changelog',
    product: 'Platform',
    updated: '2026-05-12',
    sections: [
      {
        heading: 'What changed',
        text: 'Restricted keys can now be limited to one resource and to read or write. Rotating a restricted key leaves the old one valid for up to seven days.',
      },
    ],
  },
];

const TYPES: Record<DocType, {label: string; icon: typeof BookOpenIcon}> = {
  guide: {label: 'Guides', icon: BookOpenIcon},
  reference: {label: 'API reference', icon: BracesIcon},
  runbook: {label: 'Runbooks', icon: LifeBuoyIcon},
  changelog: {label: 'Changelog', icon: TagIcon},
  community: {label: 'Community', icon: MessagesSquareIcon},
};
const TYPE_ORDER = Object.keys(TYPES) as DocType[];
const PRODUCT_ORDER: Product[] = ['Events', 'Payments', 'Connect', 'Platform'];
const AGES: Record<Age, {label: string; days: number}> = {
  month: {label: 'Past month', days: 31},
  quarter: {label: 'Past 3 months', days: 92},
  year: {label: 'Past year', days: 366},
};
const AGE_ORDER = Object.keys(AGES) as Age[];
const SUGGESTED = [
  'webhook retries',
  'verify signature',
  'idempotency',
  'rate limit',
  'payout holidays',
];
const PAGE_SIZE = 6;

// ============= SEARCH =============

const WORD = /[A-Za-z0-9]+/g;

function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.endsWith('ies') || w.endsWith('ied')) {
    w = \`\${w.slice(0, -3)}y\`;
  } else if (w.length > 5 && w.endsWith('ing')) {
    w = w.slice(0, -3);
  } else if (w.length > 4 && w.endsWith('ed')) {
    w = w.slice(0, -2);
  } else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) {
    w = w.slice(0, -1);
  }
  return w.length > 4 && w.endsWith('e') ? w.slice(0, -1) : w;
}

const wordsOf = (text: string) => text.match(WORD) ?? [];
const docText = (doc: Doc) =>
  [doc.title, ...doc.sections.flatMap(x => [x.heading, x.text, x.code ?? ''])].join(' ');

/** Every stem the docs use, with a real word to show for it. */
const VOCABULARY = new Map(
  DOCS.flatMap(doc => wordsOf(docText(doc)).map(word => [stem(word), word.toLowerCase()] as const)),
);

/** Edit distance, abandoned once it cannot beat \`limit\`. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) {
    return limit + 1;
  }
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return row[b.length];
}

type Matcher = (word: string) => boolean;

interface Query {
  terms: string[];
  matches: Matcher;
  /** Set when a term was repaired. */
  corrected: string | null;
}

const STOP_WORDS = new Set(['a', 'an', 'and', 'the', 'to', 'of', 'in', 'my', 'how', 'do', 'for', 'is']);

function parseQuery(input: string): Query {
  const raw = wordsOf(input);
  const kept = raw.filter(word => !STOP_WORDS.has(word.toLowerCase()));
  let repaired = false;
  const shown: string[] = [];
  const terms = (kept.length > 0 ? kept : raw).map(word => {
    const term = stem(word);
    const known = [...VOCABULARY.keys()].some(v => v.startsWith(term));
    if (known || term.length < 4) {
      shown.push(word);
      return term;
    }
    let best = term;
    let bestDistance = 3;
    for (const candidate of VOCABULARY.keys()) {
      const d = distance(term, candidate, 2);
      if (d < bestDistance) {
        best = candidate;
        bestDistance = d;
      }
    }
    if (best !== term) {
      repaired = true;
    }
    shown.push(best === term ? word : (VOCABULARY.get(best) ?? best));
    return best;
  });
  return {
    terms,
    corrected: repaired ? shown.join(' ') : null,
    matches: word => {
      const s = stem(word);
      return terms.some(term => s === term || (term.length >= 3 && s.startsWith(term)));
    },
  };
}

interface Hit {
  doc: Doc;
  score: number;
  /** Position of each match, as a fraction of the page. */
  ticks: number[];
  best: Section;
  matchedHeadings: string[];
}

function search(query: Query): Hit[] {
  if (query.terms.length === 0) {
    return [];
  }
  const count = (text: string) => wordsOf(text).filter(query.matches).length;
  return DOCS.flatMap(doc => {
    const text = docText(doc);
    const stems = wordsOf(text).map(stem);
    const covered = query.terms.filter(term =>
      stems.some(s => s === term || (term.length >= 3 && s.startsWith(term))),
    ).length;
    if (covered === 0) {
      return [];
    }
    const ticks = [...text.matchAll(WORD)]
      .filter(match => query.matches(match[0]))
      .map(match => match.index / text.length);
    const sections = doc.sections.map(section => ({
      section,
      heading: count(section.heading),
      body: count(section.text),
    }));
    const best = [...sections].sort((a, b) => b.body + b.heading - a.body - a.heading)[0];
    const score =
      (count(doc.title) * 8 +
        sections.reduce((sum, x) => sum + x.heading * 4 + Math.min(x.body, 4), 0)) *
      (covered / query.terms.length) ** 2;
    return [
      {
        doc,
        score,
        ticks,
        best: best.section,
        matchedHeadings: sections.filter(x => x.heading + x.body > 0).map(x => x.section.heading),
      },
    ];
  }).sort((a, b) => b.score - a.score);
}

const ageInDays = (iso: string) => (TODAY - Date.parse(\`\${iso}T00:00:00Z\`)) / 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}\${year === 2026 ? '' : \`, \${year}\`}\`;
}

interface Filters {
  types: DocType[];
  products: Product[];
  age: Age | null;
}
const NO_FILTERS: Filters = {types: [], products: [], age: null};

function passes(doc: Doc, filters: Filters, skip?: keyof Filters): boolean {
  return (
    (skip === 'types' || filters.types.length === 0 || filters.types.includes(doc.type)) &&
    (skip === 'products' ||
      filters.products.length === 0 ||
      filters.products.includes(doc.product)) &&
    (skip === 'age' || !filters.age || ageInDays(doc.updated) <= AGES[filters.age].days)
  );
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--sr-brand': 'light-dark(#C2410C, #FB9A5B)',
  '--sr-brand-wash': 'light-dark(rgba(194, 65, 12, 0.07), rgba(251, 154, 91, 0.08))',
  '--sr-mark': 'light-dark(#FFE3A3, #5F4508)',
  '--sr-mark-now': 'light-dark(#FFB454, #A86B00)',
  '--sr-map': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.1))',
  '--sr-code': 'light-dark(#F6F8FB, #17171A)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const PHONE = '@media (max-width: 819px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', fontSize: 14},
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '224px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minWidth: 0},
  brandMark: {width: 26, height: 26, flexShrink: 0, color: 'var(--sr-brand)'},
  brandSub: {fontSize: 13, color: 'var(--color-text-secondary)'},
  query: {
    maxWidth: 720,
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: 2},
  },
  hints: {
    display: {default: 'flex', '@media (max-width: 1179px)': 'none'},
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  // ---- facets ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)'},
  facetTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  facetRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: {default: 32, [PHONE]: 44},
  },
  facetCount: {
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  facetZero: {color: 'var(--color-text-disabled)'},
  // ---- results ----
  column: {
    height: '100%',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
  },
  columnInner: {
    maxWidth: 800,
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-2)'},
  },
  columnCentered: {marginInline: 'auto'},
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 32,
    paddingInline: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-2)',
  },
  summary: {
    margin: 0,
    marginInlineEnd: 'auto',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-2)',
  },
  list: {listStyle: 'none', margin: 0, padding: 0},
  result: {
    position: 'relative',
    borderRadius: 'var(--radius-element)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    scrollMarginBlock: 'var(--spacing-4)',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  resultOn: {backgroundColor: 'var(--sr-brand-wash)'},
  resultTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  resultPath: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    marginInlineEnd: 'auto',
  },
  resultDate: {whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  resultTitle: {
    display: 'block',
    width: '100%',
    marginBlock: 'var(--spacing-1)',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    textAlign: 'start',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: 'none',
    // The title is the control; its hit area is the whole row.
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'var(--radius-element)',
      outline: {default: 'none', ':focus-visible': FOCUS},
    },
  },
  resultText: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: {default: 2, [PHONE]: 3},
    overflow: 'hidden',
    margin: 0,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  resultFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-2)',
    minHeight: 24,
  },
  jumps: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-1)', minWidth: 0, flexGrow: 1},
  jump: {
    position: 'relative',
    zIndex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    height: {default: 24, [PHONE]: 32},
    paddingInline: 'var(--spacing-2)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-background-muted)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  jumpText: {overflow: 'hidden', textOverflow: 'ellipsis'},
  map: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    alignSelf: 'flex-end',
    height: 24,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  mapTrack: {fill: 'var(--sr-map)'},
  mapTick: {fill: 'var(--sr-brand)'},
  mark: {
    borderRadius: 3,
    paddingInline: 1,
    marginInline: -1,
    backgroundColor: {
      default: 'var(--sr-mark)',
      ':is([data-now="true"])': 'var(--sr-mark-now)',
    },
    color: 'var(--color-text-primary)',
    boxDecorationBreak: 'clone',
  },
  pager: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: 'var(--spacing-5)',
  },
  suggestions: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 'var(--spacing-2)',
  },
  empty: {display: 'grid', placeItems: 'center', minHeight: 440},
  // ---- preview ----
  preview: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  previewBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    minHeight: 48,
    paddingInlineStart: 'var(--spacing-5)',
    paddingInlineEnd: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  previewCount: {marginInlineEnd: 'auto'},
  article: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingBlock: 'var(--spacing-5)',
    paddingInline: 'var(--spacing-5)',
  },
  articlePath: {fontSize: 13, color: 'var(--color-text-secondary)'},
  articleTitle: {
    margin: 0,
    marginBlockStart: 'var(--spacing-1)',
    fontSize: 24,
    lineHeight: '30px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    textWrap: 'balance',
    color: 'var(--color-text-primary)',
  },
  articleMeta: {
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  section: {marginBlockStart: 'var(--spacing-6)', scrollMarginBlockStart: 'var(--spacing-4)'},
  sectionTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  prose: {
    margin: 0,
    fontSize: 14,
    lineHeight: '23px',
    color: 'var(--color-text-primary)',
    textWrap: 'pretty',
  },
  code: {
    margin: 0,
    marginBlockStart: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--sr-code)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    overflowX: 'auto',
    whiteSpace: 'pre',
  },
  drawerFill: {height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0},
  drawerHead: {
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  drawerBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: 'var(--spacing-4)',
  },
});

// ============= PIECES =============

/** Three offset strata: a stack of cores. */
function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" fill="none" aria-hidden {...stylex.props(s.brandMark)}>
      <path d="M13 2 24 8 13 14 2 8Z" fill="currentColor" />
      <path
        d="M4.2 12.1 2 13.3l11 6 11-6-2.2-1.2L13 16.9Z"
        fill="currentColor"
        opacity={0.62}
      />
      <path
        d="M4.2 17.4 2 18.6l11 6 11-6-2.2-1.2L13 22.2Z"
        fill="currentColor"
        opacity={0.32}
      />
    </svg>
  );
}

function Highlight({text, matches}: {text: string; matches: Matcher}) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(WORD)) {
    if (matches(match[0])) {
      parts.push(text.slice(cursor, match.index));
      parts.push(
        <mark key={match.index} {...stylex.props(s.mark)}>
          {match[0]}
        </mark>,
      );
      cursor = match.index + match[0].length;
    }
  }
  parts.push(text.slice(cursor));
  return <>{parts}</>;
}

/** Where on the page the matches fall, top of the page at the left. */
function MatchMap({ticks}: {ticks: number[]}) {
  const label = \`\${ticks.length} \${ticks.length === 1 ? 'match' : 'matches'}\`;
  return (
    <span {...stylex.props(s.map)}>
      {label}
      <svg width={64} height={12} aria-hidden>
        <rect y={3} width={64} height={6} rx={3} {...stylex.props(s.mapTrack)} />
        {ticks.map(tick => (
          <rect
            key={tick}
            x={1 + tick * 60}
            y={1}
            width={2}
            height={10}
            rx={1}
            {...stylex.props(s.mapTick)}
          />
        ))}
      </svg>
    </span>
  );
}

function FacetRow({
  label,
  count,
  isOn,
  onToggle,
}: {
  label: string;
  count: number;
  isOn: boolean;
  onToggle: () => void;
}) {
  return (
    <div {...stylex.props(s.facetRow)}>
      <CheckboxInput size="sm" label={label} value={isOn} onChange={onToggle} />
      <span {...stylex.props(s.facetCount, count === 0 && s.facetZero)}>{count}</span>
    </div>
  );
}

function ResultRow({
  hit,
  isOn,
  jumpCount,
  matches,
  onOpen,
}: {
  hit: Hit;
  isOn: boolean;
  jumpCount: number;
  matches: Matcher;
  onOpen: (heading?: string) => void;
}) {
  const {doc} = hit;
  return (
    <li
      data-result={doc.id}
      aria-current={isOn ? 'true' : undefined}
      {...stylex.props(s.result, isOn && s.resultOn)}>
      <div {...stylex.props(s.resultTop)}>
        <Icon icon={TYPES[doc.type].icon} size="xsm" color="secondary" />
        <span {...stylex.props(s.resultPath)}>{doc.path}</span>
        <span {...stylex.props(s.resultDate)}>{formatDay(doc.updated)}</span>
      </div>
      <button type="button" onClick={() => onOpen()} {...stylex.props(s.resultTitle)}>
        <Highlight text={doc.title} matches={matches} />
      </button>
      <p {...stylex.props(s.resultText)}>
        <Highlight text={hit.best.text} matches={matches} />
      </p>
      <div {...stylex.props(s.resultFoot)}>
        <div {...stylex.props(s.jumps)}>
          {hit.matchedHeadings.slice(0, jumpCount).map(heading => (
            <button
              key={heading}
              type="button"
              onClick={() => onOpen(heading)}
              {...stylex.props(s.jump)}>
              <Icon icon={CornerDownRightIcon} size="xsm" color="secondary" />
              <span {...stylex.props(s.jumpText)}>{heading}</span>
            </button>
          ))}
        </div>
        <MatchMap ticks={hit.ticks} />
      </div>
    </li>
  );
}

function Preview({
  hit,
  matches,
  heading,
  closeButton,
}: {
  hit: Hit;
  matches: Matcher;
  /** Heading to land on, with a counter so repeat clicks scroll again. */
  heading: {name: string; nonce: number} | null;
  closeButton?: ReactNode;
}) {
  const {doc} = hit;
  const articleRef = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const total = hit.ticks.length;

  const step = (index: number) => {
    const next = (index + total) % total;
    const marks = articleRef.current?.querySelectorAll('mark');
    setCurrent(next + 1);
    marks?.forEach((mark, i) => mark.setAttribute('data-now', String(i === next)));
    marks?.[next]?.scrollIntoView({block: 'center'});
  };

  useEffect(() => {
    const article = articleRef.current;
    if (!article) {
      return;
    }
    if (heading) {
      const target = [...article.querySelectorAll<HTMLElement>('section')].find(
        node => node.dataset.heading === heading.name,
      );
      if (target) {
        article.scrollTop = target.offsetTop - article.offsetTop - 16;
      }
    } else {
      article.scrollTop = 0;
    }
  }, [heading, doc.id]);

  useEffect(() => {
    if (!isCopied) {
      return;
    }
    const timer = window.setTimeout(() => setIsCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [isCopied]);

  return (
    <div {...stylex.props(s.preview)}>
      <div {...stylex.props(s.previewBar)}>
        <span aria-live="polite" {...stylex.props(s.previewCount)}>
          {current === 0
            ? \`\${total} \${total === 1 ? 'match' : 'matches'}\`
            : \`Match \${current} of \${total}\`}
        </span>
        <IconButton
          size="sm"
          variant="ghost"
          label="Previous match"
          icon={<Icon icon={ChevronUpIcon} size="sm" />}
          onClick={() => step(current === 0 ? total - 1 : current - 2)}
        />
        <IconButton
          size="sm"
          variant="ghost"
          label="Next match"
          icon={<Icon icon={ChevronDownIcon} size="sm" />}
          onClick={() => step(current)}
        />
        <Button
          size="sm"
          variant="secondary"
          style={{flexShrink: 0}}
          label={isCopied ? 'Copied' : 'Copy link'}
          icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" />}
          onClick={() => {
            void navigator.clipboard?.writeText(\`https://docs.corestack.dev/\${doc.id}\`).catch(() => {});
            setIsCopied(true);
          }}
        />
        {closeButton}
      </div>
      <article ref={articleRef} {...stylex.props(s.article)}>
        <div {...stylex.props(s.articlePath)}>{doc.path}</div>
        <h2 {...stylex.props(s.articleTitle)}>
          <Highlight text={doc.title} matches={matches} />
        </h2>
        <div {...stylex.props(s.articleMeta)}>Updated {formatDay(doc.updated)}</div>
        {doc.sections.map(section => (
          <section key={section.heading} data-heading={section.heading} {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>
              <Highlight text={section.heading} matches={matches} />
            </h3>
            <p {...stylex.props(s.prose)}>
              <Highlight text={section.text} matches={matches} />
            </p>
            {section.code && (
              <pre tabIndex={0} {...stylex.props(s.code)}>
                <Highlight text={section.code} matches={matches} />
              </pre>
            )}
          </section>
        ))}
      </article>
    </div>
  );
}

// ============= PAGE =============

type Sort = 'relevance' | 'newest';

export default function SearchResultsTemplate() {
  const hasRail = useMediaQuery('(min-width: 820px)');
  const hasPreview = useMediaQuery('(min-width: 1180px)');
  const inputRef = useRef<HTMLInputElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState('webhook retries');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>('relevance');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [heading, setHeading] = useState<{name: string; nonce: number} | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const query = useMemo(() => parseQuery(input), [input]);
  const all = useMemo(() => search(query), [query]);
  const hits = useMemo(() => {
    const kept = all.filter(hit => passes(hit.doc, filters));
    return sort === 'newest'
      ? [...kept].sort((a, b) => b.doc.updated.localeCompare(a.doc.updated))
      : kept;
  }, [all, filters, sort]);

  const visible = hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = hits.find(hit => hit.doc.id === selectedId) ?? visible[0];
  const hasQuery = query.terms.length > 0;

  const resetTo = () => {
    setPage(1);
    setSelectedId(null);
    setHeading(null);
    columnRef.current?.scrollTo({top: 0});
  };
  const changeInput = (value: string) => {
    setInput(value);
    resetTo();
  };
  const changeFilters = (next: Filters) => {
    setFilters(next);
    resetTo();
  };
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter(x => x !== value) : [...list, value];

  const open = (id: string, name?: string) => {
    setSelectedId(id);
    setHeading(previous => (name ? {name, nonce: (previous?.nonce ?? 0) + 1} : null));
    if (!hasPreview) {
      setIsPreviewOpen(true);
    }
  };

  const onQueryKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && selected) {
      open(selected.doc.id);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();
    const from = hits.findIndex(hit => hit.doc.id === selected?.doc.id);
    const to = Math.max(0, Math.min(hits.length - 1, from + (event.key === 'ArrowDown' ? 1 : -1)));
    const target = hits[to];
    if (!target) {
      return;
    }
    setPage(Math.floor(to / PAGE_SIZE) + 1);
    setSelectedId(target.doc.id);
    setHeading(null);
  };

  // Keep the arrow-key selection in view.
  useEffect(() => {
    if (selectedId) {
      columnRef.current
        ?.querySelector(\`[data-result="\${selectedId}"]\`)
        ?.scrollIntoView({block: 'nearest'});
    }
  }, [selectedId]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === '/' && !target.matches('input, textarea, [contenteditable]')) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pool = hasQuery ? all.map(hit => hit.doc) : DOCS;
  const countFor = (skip: keyof Filters, test: (doc: Doc) => boolean) =>
    pool.filter(doc => passes(doc, filters, skip) && test(doc)).length;
  const activeCount = filters.types.length + filters.products.length + (filters.age ? 1 : 0);

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section>
        <h2 {...stylex.props(s.facetTitle)}>Type</h2>
        {TYPE_ORDER.map(type => (
          <FacetRow
            key={type}
            label={TYPES[type].label}
            count={countFor('types', doc => doc.type === type)}
            isOn={filters.types.includes(type)}
            onToggle={() => changeFilters({...filters, types: toggle(filters.types, type)})}
          />
        ))}
      </section>
      <section>
        <h2 {...stylex.props(s.facetTitle)}>Product</h2>
        {PRODUCT_ORDER.map(product => (
          <FacetRow
            key={product}
            label={product}
            count={countFor('products', doc => doc.product === product)}
            isOn={filters.products.includes(product)}
            onToggle={() =>
              changeFilters({...filters, products: toggle(filters.products, product)})
            }
          />
        ))}
      </section>
      <section>
        <h2 {...stylex.props(s.facetTitle)}>Updated</h2>
        {AGE_ORDER.map(age => (
          <FacetRow
            key={age}
            label={AGES[age].label}
            count={countFor('age', doc => ageInDays(doc.updated) <= AGES[age].days)}
            isOn={filters.age === age}
            onToggle={() => changeFilters({...filters, age: filters.age === age ? null : age})}
          />
        ))}
      </section>
    </div>
  );

  const suggestions = (
    <div {...stylex.props(s.suggestions)}>
      {SUGGESTED.map(text => (
        <Button key={text} size="sm" variant="secondary" label={text} onClick={() => changeInput(text)} />
      ))}
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BrandMark />
                <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Corestack
                </Heading>
                <span {...stylex.props(s.brandSub)}>Docs</span>
              </div>
              <div role="search" {...stylex.props(s.query)}>
                <TextInput
                  ref={inputRef}
                  label="Search the docs"
                  isLabelHidden
                  size="lg"
                  width="100%"
                  value={input}
                  onChange={changeInput}
                  onKeyDown={onQueryKey}
                  placeholder="Search the docs"
                  startIcon={SearchIcon}
                  hasClear
                  autoComplete="off"
                />
              </div>
              <div {...stylex.props(s.hints)}>
                <Kbd keys="/" /> search <Kbd keys="up" />
                <Kbd keys="down" /> move
              </div>
              {!hasRail && (
                <Button
                  size="md"
                  variant="secondary"
                  label={activeCount > 0 ? \`Filters (\${activeCount})\` : 'Filters'}
                  icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                  onClick={() => setIsFiltersOpen(true)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={240} padding={4} role="complementary" label="Filters">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div ref={columnRef} {...stylex.props(s.column)}>
              <div {...stylex.props(s.columnInner, !selected && s.columnCentered)}>
                {!hasQuery ? (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={SearchIcon} size="lg" color="secondary" />}
                      title="What are you looking for?"
                      description={\`Search \${DOCS.length} pages, or start with one of these.\`}
                      actions={suggestions}
                    />
                  </div>
                ) : (
                  <>
                    <div {...stylex.props(s.toolbar)}>
                      <p aria-live="polite" {...stylex.props(s.summary)}>
                        <span {...stylex.props(s.strong)}>
                          {hits.length} {hits.length === 1 ? 'page' : 'pages'}
                        </span>
                        {query.corrected && (
                          <>
                            {' for '}
                            <span {...stylex.props(s.strong)}>{query.corrected}</span>
                          </>
                        )}
                      </p>
                      <SegmentedControl
                        size="sm"
                        style={{fontSize: 13}}
                        label="Sort results"
                        value={sort}
                        onChange={value => {
                          setSort(value as Sort);
                          resetTo();
                        }}>
                        <SegmentedControlItem value="relevance" label="Best match" />
                        <SegmentedControlItem value="newest" label="Newest" />
                      </SegmentedControl>
                    </div>
                    {activeCount > 0 && (
                      <div {...stylex.props(s.chips)}>
                        {filters.types.map(type => (
                          <Token
                            key={type}
                            size="sm"
                            label={TYPES[type].label}
                            onRemove={() =>
                              changeFilters({...filters, types: toggle(filters.types, type)})
                            }
                          />
                        ))}
                        {filters.products.map(product => (
                          <Token
                            key={product}
                            size="sm"
                            label={product}
                            onRemove={() =>
                              changeFilters({
                                ...filters,
                                products: toggle(filters.products, product),
                              })
                            }
                          />
                        ))}
                        {filters.age && (
                          <Token
                            size="sm"
                            label={AGES[filters.age].label}
                            onRemove={() => changeFilters({...filters, age: null})}
                          />
                        )}
                      </div>
                    )}
                    {hits.length === 0 ? (
                      <div {...stylex.props(s.empty)}>
                        <EmptyState
                          icon={<Icon icon={SearchXIcon} size="lg" color="secondary" />}
                          title={
                            all.length > 0 ? 'No pages match these filters' : \`Nothing found for “\${input}”\`
                          }
                          description={
                            all.length > 0
                              ? \`\${all.length} pages match without them.\`
                              : 'Try fewer words, or one of these searches.'
                          }
                          actions={
                            all.length > 0 ? (
                              <Button
                                label="Clear filters"
                                variant="secondary"
                                onClick={() => changeFilters(NO_FILTERS)}
                              />
                            ) : (
                              suggestions
                            )
                          }
                        />
                      </div>
                    ) : (
                      <ol {...stylex.props(s.list)}>
                        {visible.map(hit => (
                          <ResultRow
                            key={hit.doc.id}
                            hit={hit}
                            matches={query.matches}
                            jumpCount={hasRail ? 2 : 1}
                            isOn={hasPreview && hit.doc.id === selected?.doc.id}
                            onOpen={name => open(hit.doc.id, name)}
                          />
                        ))}
                      </ol>
                    )}
                    {hits.length > PAGE_SIZE && (
                      <div {...stylex.props(s.pager)}>
                        <Pagination
                          size="sm"
                          page={page}
                          pageSize={PAGE_SIZE}
                          totalItems={hits.length}
                          label="Result pages"
                          onChange={next => {
                            resetTo();
                            setPage(next);
                          }}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            {!hasRail && (
              <Drawer
                isOpen={isFiltersOpen}
                onOpenChange={setIsFiltersOpen}
                side="end"
                width={320}
                padding={0}
                label="Filters">
                <div {...stylex.props(s.drawerFill)}>
                  <div {...stylex.props(s.drawerHead)}>
                    <DrawerHeader
                      title="Filters"
                      subtitle={hasQuery ? \`\${hits.length} pages match\` : undefined}
                      onOpenChange={setIsFiltersOpen}
                    />
                  </div>
                  <div {...stylex.props(s.drawerBody)}>{rail}</div>
                </div>
              </Drawer>
            )}
            {!hasPreview && (
              <Drawer
                isOpen={isPreviewOpen && Boolean(selected)}
                onOpenChange={setIsPreviewOpen}
                side="end"
                width={520}
                experimental={{isFullWidthOnMobile: true}}
                padding={0}
                label={selected ? selected.doc.title : 'Page preview'}>
                {selected && (
                  <Preview
                    key={\`\${selected.doc.id}:\${query.terms.join()}\`}
                    hit={selected}
                    matches={query.matches}
                    heading={heading}
                    closeButton={
                      <IconButton
                        size="sm"
                        variant="ghost"
                        label="Close page preview"
                        icon={<Icon icon={XIcon} size="sm" />}
                        onClick={() => setIsPreviewOpen(false)}
                      />
                    }
                  />
                )}
              </Drawer>
            )}
          </LayoutContent>
        }
        end={
          hasPreview && hasQuery && selected ? (
            <LayoutPanel
              hasDivider
              width={460}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Page preview">
              <Preview
                key={\`\${selected.doc.id}:\${query.terms.join()}\`}
                hit={selected}
                matches={query.matches}
                heading={heading}
              />
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};