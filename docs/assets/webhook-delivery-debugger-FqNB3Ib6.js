var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Webhook Delivery Debugger — find out why a webhook failed, then resend it.
 *
 * Frame: LayoutHeader (mark, title, clock) | endpoint rail (LayoutPanel start,
 * 264px) | delivery feed under a one-hour outcome chart | delivery inspector
 * (LayoutPanel end, 480px: Attempts, Payload, Signature).
 *
 * Three causes are planted in the hour: an ERP outage that answered 503, an
 * invoice payload whose \`tax\` field changed shape, and a billing endpoint that
 * verified with a retired secret. The inspector has a tool for each: a retry
 * timeline with the response to every attempt, a shape diff against the
 * last delivered payload, and a verifier that computes real HMAC-SHA256 in the page.
 *
 * Responsive contract:
 * - >=1240px: rail, feed, and inspector are docked.
 * - 940-1239px: the rail becomes a Selector above the feed.
 * - <940px: the inspector opens in a Drawer when a delivery is picked.
 * - <=600px: feed rows keep outcome, event, and time; attempts and duration
 *   leave the row and stay in the inspector.
 *
 * Container policy: panes and rows divided by hairlines, no cards. Payload,
 * response, and signature blocks are code surfaces that follow the scheme.
 *
 * Fixture policy: deliveries come from an integer hash at module scope. The
 * page opens at 14:30:00 and counts from mount; no wall clock or network.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  CopyIcon,
  RotateCwIcon,
  SearchIcon,
  SearchXIcon,
  SendIcon,
  ShieldCheckIcon,
  ShieldXIcon,
  XIcon,
} from 'lucide-react';

// ============= SHA-256 =============
// A compact synchronous implementation, so the verifier recomputes on every
// keystroke and works without a secure context.

const ROUND = (() => {
  const words: number[] = [];
  const primes: number[] = [];
  for (let n = 2; primes.length < 64; n++) {
    if (primes.every(p => n % p !== 0)) {
      primes.push(n);
      const root = Math.cbrt(n);
      words.push(((root - Math.floor(root)) * 4294967296) | 0);
    }
  }
  const initial = primes.slice(0, 8).map(p => {
    const root = Math.sqrt(p);
    return ((root - Math.floor(root)) * 4294967296) | 0;
  });
  return {words, initial};
})();

function sha256(bytes: Uint8Array): Uint8Array {
  const state = [...ROUND.initial];
  const length = Math.ceil((bytes.length + 9) / 64) * 64;
  const data = new Uint8Array(length);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(length - 4, bytes.length * 8);
  const turn = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Int32Array(64);
  for (let block = 0; block < length; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const b = w[i - 2];
      const s0 = turn(a, 7) ^ turn(a, 18) ^ (a >>> 3);
      const s1 = turn(b, 17) ^ turn(b, 19) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i++) {
      const s1 = turn(e, 6) ^ turn(e, 11) ^ turn(e, 25);
      const t1 = (h + s1 + ((e & f) ^ (~e & g)) + ROUND.words[i] + w[i]) | 0;
      const s0 = turn(a, 2) ^ turn(a, 13) ^ turn(a, 22);
      const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((value, i) => {
      state[i] = (state[i] + value) | 0;
    });
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  state.forEach((value, i) => outView.setInt32(i * 4, value));
  return out;
}

function hmac(secret: string, message: string): string {
  const encoder = new TextEncoder();
  let key = encoder.encode(secret);
  if (key.length > 64) key = sha256(key) as Uint8Array<ArrayBuffer>;
  const text = encoder.encode(message);
  const inner = new Uint8Array(64 + text.length).fill(0x36, 0, 64);
  const outer = new Uint8Array(96).fill(0x5c, 0, 64);
  key.forEach((byte, i) => {
    inner[i] ^= byte;
    outer[i] ^= byte;
  });
  inner.set(text, 64);
  outer.set(sha256(inner), 64);
  return Array.from(sha256(outer), byte => byte.toString(16).padStart(2, '0')).join('');
}

// ============= FIXTURES =============

type Json = string | number | boolean | null | Json[] | {[key: string]: Json};
type JsonRecord = {[key: string]: Json};
type Outcome = 'delivered' | 'retrying' | 'failed';
type EventType =
  | 'order.created'
  | 'order.shipped'
  | 'invoice.paid'
  | 'invoice.updated'
  | 'customer.updated'
  | 'refund.created';

interface Attempt {
  at: number;
  /** Zero means the endpoint never answered. */
  status: number;
  ms: number;
  isManual?: boolean;
}

interface Delivery {
  id: string;
  event: EventType;
  endpointId: string;
  at: number;
  payload: JsonRecord;
  attempts: Attempt[];
  nextAt: number | null;
  isSending: boolean;
  /** The secret the endpoint verified with, when it was not the current one. */
  usedOldSecret: boolean;
}

interface Endpoint {
  id: string;
  name: string;
  url: string;
  secret: string;
  oldSecret?: string;
  events: EventType[];
  isOn: boolean;
}

const hms = (h: number, m: number, sec = 0) => h * 3600 + m * 60 + sec;
const START = hms(14, 30);
const FROM = hms(13, 30);
const EPOCH = 1782864000;
const WAITS = [0, 10, 60, 180, 480];
const WAIT_LABELS = ['', '10s', '1m', '3m', '8m'];

const EVENTS: EventType[] = [
  'order.created',
  'order.shipped',
  'invoice.paid',
  'invoice.updated',
  'customer.updated',
  'refund.created',
];

const ENDPOINTS: Endpoint[] = [
  {
    id: 'orders',
    name: 'Order sync',
    url: 'https://hooks.fulfil.example/tideline',
    secret: 'whsec_3nQ8vLw2',
    events: ['order.created', 'order.shipped', 'refund.created'],
    isOn: true,
  },
  {
    id: 'billing',
    name: 'Billing bridge',
    url: 'https://billing.northpass.example/webhooks',
    secret: 'whsec_9kTz40Rb',
    oldSecret: 'whsec_1aFe77Uc',
    events: ['invoice.paid', 'refund.created'],
    isOn: true,
  },
  {
    id: 'erp',
    name: 'Legacy ERP',
    url: 'https://erp.oldmill.example/in/events',
    secret: 'whsec_7hGm15Xd',
    events: ['invoice.updated', 'order.created'],
    isOn: true,
  },
  {
    id: 'analytics',
    name: 'Analytics stream',
    url: 'https://collect.brightline.example/v2',
    secret: 'whsec_5cPy62Jq',
    events: ['customer.updated', 'order.shipped', 'invoice.paid'],
    isOn: true,
  },
];
const ENDPOINT = new Map(ENDPOINTS.map(item => [item.id, item]));

const OUTAGE = [hms(13, 52), hms(14, 21)];
const SECRET_LAG = [hms(14, 5), hms(14, 19)];
const TAX_CHANGE = hms(14, 8);

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const code = (seed: number) =>
  Math.floor(hash(seed) * 60466176)
    .toString(36)
    .padStart(5, '0');

function payloadOf(event: EventType, seed: number, at: number): JsonRecord {
  const h = (salt: number) => hash(seed * 31 + salt);
  const amount = 900 + Math.floor(h(1) * 240) * 50;
  const base: JsonRecord = {id: \`evt_\${code(seed)}\`, type: event, created: EPOCH + at};
  if (event === 'order.created' || event === 'order.shipped') {
    const lines = 1 + Math.floor(h(2) * 2);
    return {
      ...base,
      data: {
        id: \`ord_\${code(seed + 900)}\`,
        status: event === 'order.created' ? 'open' : 'shipped',
        currency: 'usd',
        total: amount * lines,
        items: Array.from({length: lines}, (_, i) => ({
          sku: ['FG-201', 'MP-044', 'NB-118'][Math.floor(h(3 + i) * 3)],
          quantity: 1 + Math.floor(h(6 + i) * 3),
        })),
        ...(event === 'order.shipped' ? {tracking: \`1Z\${code(seed + 40).toUpperCase()}\`} : {}),
      },
    };
  }
  if (event === 'invoice.updated' || event === 'invoice.paid') {
    const tax = Math.round(amount * 0.19);
    return {
      ...base,
      data: {
        id: \`inv_\${code(seed + 500)}\`,
        status: event === 'invoice.paid' ? 'paid' : 'open',
        currency: 'eur',
        subtotal: amount,
        tax:
          event === 'invoice.updated' && at >= TAX_CHANGE
            ? {amount: tax, rate: '0.19', country: 'DE'}
            : tax,
        customer: \`cus_\${code(seed + 77)}\`,
      },
    };
  }
  if (event === 'customer.updated') {
    return {
      ...base,
      data: {
        id: \`cus_\${code(seed + 77)}\`,
        email: 'accounts@juniperhale.example',
        locale: 'en-US',
        marketing: h(4) > 0.5,
      },
    };
  }
  return {
    ...base,
    data: {
      id: \`ref_\${code(seed + 12)}\`,
      amount,
      currency: 'usd',
      reason: h(5) > 0.5 ? 'damaged' : 'requested_by_customer',
    },
  };
}

/** What the endpoint answers at a given moment. */
function answerAt(
  delivery: Pick<Delivery, 'endpointId' | 'event' | 'payload'>,
  at: number,
): number {
  if (delivery.endpointId === 'erp') {
    if (at >= OUTAGE[0] && at < OUTAGE[1]) return at % 3 === 0 ? 0 : 503;
    const data = delivery.payload.data as JsonRecord;
    if (data.tax != null && typeof data.tax === 'object') return 400;
  }
  if (delivery.endpointId === 'billing' && at >= SECRET_LAG[0] && at < SECRET_LAG[1]) return 401;
  return delivery.endpointId === 'analytics' ? 202 : 200;
}

function buildDeliveries(): Delivery[] {
  const result: Delivery[] = [];
  const add = (seed: number, endpointId: string, event: EventType, at: number) => {
    const payload = payloadOf(event, seed, at);
    const draft = {endpointId, event, payload};
    const attempts: Attempt[] = [];
    let when = at;
    let nextAt: number | null = null;
    for (let i = 0; i < WAITS.length; i++) {
      when += WAITS[i];
      if (when > START) {
        nextAt = when;
        break;
      }
      const status = answerAt(draft, when);
      const roll = hash(seed * 7 + i);
      attempts.push({
        at: when,
        status,
        ms: status === 0 ? 10000 : Math.round((endpointId === 'erp' ? 420 : 60) + roll * 260),
      });
      if (status >= 200 && status < 300) break;
    }
    result.push({
      id: payload.id as string,
      event,
      endpointId,
      at,
      payload,
      attempts,
      nextAt,
      isSending: false,
      usedOldSecret: attempts.some(attempt => attempt.status === 401),
    });
  };
  const mix = ['orders', 'analytics', 'erp', 'billing', 'orders', 'analytics', 'erp', 'orders'];
  for (let i = 0; i < 108; i++) {
    const endpointId = mix[i % mix.length];
    const {events} = ENDPOINT.get(endpointId)!;
    const at = FROM + 12 + i * 32 + Math.floor(hash(i + 400) * 95);
    add(i + 1, endpointId, events[Math.floor(hash(i + 60) * events.length)], at);
  }
  // Pinned so the opening view shows the changed tax field mid-retry.
  add(301, 'erp', 'invoice.updated', hms(14, 24, 36));
  return result.sort((a, b) => b.at - a.at);
}

const INITIAL = buildDeliveries();
const FIRST_PICK = INITIAL.find(
  item => item.endpointId === 'erp' && item.attempts.some(attempt => attempt.status === 400),
)!.id;

function outcomeOf(delivery: Delivery): Outcome {
  const last = delivery.attempts.at(-1);
  if (last != null && last.status >= 200 && last.status < 300) return 'delivered';
  return delivery.nextAt != null || delivery.isSending ? 'retrying' : 'failed';
}

const OUTCOME_LABEL: Record<Outcome, string> = {
  delivered: 'Delivered',
  retrying: 'Retrying',
  failed: 'Failed',
};

const ANSWERS: Record<number, {text: string; body: string}> = {
  0: {text: 'Timed out', body: ''},
  200: {text: 'OK', body: '{"received": true}'},
  202: {text: 'Accepted', body: '{"queued": 1}'},
  400: {text: 'Bad Request', body: '{"error": "tax: expected integer, got object"}'},
  401: {text: 'Unauthorized', body: '{"error": "signature mismatch"}'},
  503: {text: 'Service Unavailable', body: '<h1>503 Service Unavailable</h1>'},
};

function diagnosis(delivery: Delivery): {text: string; tab?: string; action?: string} {
  const last = delivery.attempts.at(-1);
  const outcome = outcomeOf(delivery);
  if (outcome === 'delivered') {
    const count = delivery.attempts.length;
    return {
      text: count === 1 ? 'Delivered on the first attempt.' : \`Delivered on attempt \${count}.\`,
    };
  }
  if (last?.status === 400) {
    return {
      text: 'The endpoint rejected the tax field. Its shape changed at 14:08, so a resend will fail too.',
      tab: 'payload',
      action: 'Compare payloads',
    };
  }
  if (last?.status === 401) {
    return {
      text: 'The endpoint checked this with the secret you retired at 14:05. It has used the new one since 14:19.',
      tab: 'signature',
      action: 'Check signature',
    };
  }
  if (last == null) return {text: 'Waiting for the first attempt.'};
  return {
    text: 'The endpoint was down from 13:52 to 14:21. It is answering again, so a resend should work.',
  };
}

// ============= FORMAT =============

const pad = (value: number) => String(value).padStart(2, '0');
const clock = (at: number) =>
  \`\${pad(Math.floor(at / 3600))}:\${pad(Math.floor((at % 3600) / 60))}:\${pad(at % 60)}\`;
const span = (ms: number) => (ms < 1000 ? \`\${ms} ms\` : \`\${(ms / 1000).toFixed(1)} s\`);
const until = (seconds: number) =>
  seconds < 60 ? \`\${Math.max(0, seconds)}s\` : \`\${Math.floor(seconds / 60)}m \${pad(seconds % 60)}s\`;
const compact = (value: Json) => JSON.stringify(value);
const pretty = (value: Json) => JSON.stringify(value, null, 2);

// ============= STYLES =============

const PALETTE = {
  '--wh-brand': 'light-dark(#0E6E86, #63CDE4)',
  '--wh-brand-ink': 'light-dark(#FFFFFF, #04222B)',
  '--wh-delivered': 'light-dark(#2E9E62, #46B37A)',
  '--wh-delivered-fill': 'light-dark(#A5D8BC, #2C5C43)',
  '--wh-delivered-text': 'light-dark(#0B6E3B, #7FD9A6)',
  '--wh-delivered-soft': 'light-dark(#DDF3E6, #1D3A2A)',
  '--wh-retrying': 'light-dark(#EDA41B, #F0B54A)',
  '--wh-retrying-text': 'light-dark(#8A5300, #F0B54A)',
  '--wh-failed': 'light-dark(#D3203B, #FF6B7D)',
  '--wh-failed-text': 'light-dark(#B5152E, #FF8C9A)',
  '--wh-failed-soft': 'light-dark(#FCE4E7, #47202A)',
  '--wh-code': 'light-dark(#F8FAFC, #17171A)',
  '--wh-quiet': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.1))',
  '--wh-json-key': 'light-dark(#1D4E89, #8FC7FF)',
  '--wh-json-string': 'light-dark(#0B6E3B, #8FDBA8)',
  '--wh-json-number': 'light-dark(#9A4A00, #FFB673)',
  '--wh-json-word': 'light-dark(#7A35B8, #CDA5FF)',
} as CSSProperties;

const PHONE = '@media (max-width: 600px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const MONO = 'var(--font-family-code)';

const pulse = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.25},
  '100%': {opacity: 1},
});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  mono: {fontFamily: MONO, fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  now: {
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },

  // ---- endpoint rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 2, padding: 'var(--spacing-2)'},
  railRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    width: '100%',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  railOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  railHead: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  bad: {color: 'var(--wh-failed-text)', fontWeight: 600},
  health: {display: 'flex', gap: 2, height: 16},
  healthTick: {flexGrow: 1, flexBasis: 0, borderRadius: 1.5},

  // ---- feed ----
  feed: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  feedTop: {
    flexShrink: 0,
    paddingBlockStart: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  scopeRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 36,
  },
  // A small basis lets the URL truncate before the actions wrap.
  scopeText: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexBasis: 160,
    minWidth: 0,
  },
  scopeName: {fontSize: 18, lineHeight: '24px'},
  scopeUrl: {
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  chart: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 3,
    height: 72,
    marginBlockStart: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  column: {
    display: 'flex',
    flexDirection: 'column-reverse',
    gap: 1,
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderStartStartRadius: 3,
    borderStartEndRadius: 3,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  columnOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  columnDim: {opacity: 0.35},
  block: {width: '100%', height: 9, borderRadius: 2, flexShrink: 0},
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
  },
  search: {
    flexGrow: 1,
    flexBasis: {default: 140, [PHONE]: '100%'},
    minWidth: 0,
    order: {default: 0, [PHONE]: 1},
  },
  list: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '16px minmax(0, 1fr) 64px 76px 60px 64px',
      [PHONE]: '16px minmax(0, 1fr) 64px',
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    height: {default: 48, [PHONE]: 56},
    paddingBlock: 0,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    boxShadow: 'inset 2px 0 0 var(--wh-brand)',
  },
  rowText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  rowEvent: {fontFamily: MONO, fontSize: 12.5, color: 'var(--color-text-primary)'},
  rowMeta: {fontSize: 12, lineHeight: '16px'},
  wide: {display: {default: 'inline-flex', [PHONE]: 'none'}, alignItems: 'center', gap: 3},
  end: {textAlign: 'end', justifyContent: 'flex-end'},
  statusCode: {fontFamily: MONO, fontSize: 12.5},
  pip: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  pipFuture: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  pipBusy: {
    backgroundColor: 'var(--wh-retrying)',
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationIterationCount: 'infinite',
  },
  empty: {padding: 'var(--spacing-8)'},

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  inspectorTop: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    flexShrink: 0,
    paddingBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-5)',
  },
  inspectorHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  inspectorTitle: {fontFamily: MONO, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  inspectorMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  reason: {
    display: 'grid',
    gridTemplateColumns: '3px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    fontSize: 14,
    lineHeight: '20px',
    textWrap: 'pretty',
  },
  reasonBar: {borderRadius: 2},
  inspectorTabs: {
    flexShrink: 0,
    paddingInline: 'var(--spacing-3)',
    paddingBlockStart: 'var(--spacing-1)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: 'var(--spacing-5)',
  },

  // ---- retry timeline ----
  timeline: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))'},
  stop: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    paddingBlockStart: 22,
    paddingBlockEnd: 6,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover:not(:disabled)': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  stopOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  link: {
    position: 'absolute',
    insetBlockStart: 35,
    insetInlineStart: 'calc(-50% + 17px)',
    width: 'calc(100% - 34px)',
    height: 2,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  linkFuture: {
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(90deg, var(--color-border-emphasized) 0 4px, transparent 4px 8px)',
  },
  waitLabel: {
    position: 'absolute',
    insetBlockStart: 12,
    insetInlineStart: 'calc(-50% + 13px)',
    width: 'calc(100% - 26px)',
    fontSize: 11,
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  node: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
    color: 'var(--color-background-card)',
  },
  nodeFuture: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'transparent',
  },
  stopCode: {fontFamily: MONO, fontSize: 13, lineHeight: '18px', fontWeight: 600},
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)', minWidth: 0},
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    minHeight: 28,
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontSize: 14, lineHeight: '20px'},
  limit: {position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--wh-quiet)'},
  limitFill: {height: '100%', minWidth: 4, borderRadius: 4},

  // ---- code ----
  codeBlock: {
    margin: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--wh-code)',
    color: 'var(--color-text-secondary)',
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: '19px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  codeFlush: {paddingInline: 0},
  diffLine: {
    display: 'grid',
    gridTemplateColumns: '34px 14px minmax(0, 1fr)',
    paddingInlineEnd: 'var(--spacing-3)',
  },
  gutter: {
    textAlign: 'end',
    paddingInlineEnd: 'var(--spacing-2)',
    color: 'var(--color-text-disabled)',
    userSelect: 'none',
  },
  added: {backgroundColor: 'var(--wh-delivered-soft)'},
  removed: {backgroundColor: 'var(--wh-failed-soft)'},

  // ---- signature ----
  verdict: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--wh-failed-soft)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  verdictGood: {backgroundColor: 'var(--wh-delivered-soft)'},
  verdictTitle: {
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  digest: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 4,
    fontFamily: MONO,
    fontSize: {default: 12.5, [PHONE]: 11.5},
    lineHeight: '24px',
  },
  chunk: {
    borderRadius: 5,
    textAlign: 'center',
    backgroundColor: 'var(--wh-failed-soft)',
    color: 'var(--wh-failed-text)',
  },
  chunkGood: {
    backgroundColor: 'var(--wh-delivered-soft)',
    color: 'var(--wh-delivered-text)',
  },
  chunkPlain: {backgroundColor: 'var(--wh-quiet)', color: 'var(--color-text-primary)'},
  hint: {fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)', margin: 0},
  secretRow: {display: 'flex', alignItems: 'flex-end', gap: 'var(--spacing-2)'},
  grow: {flexGrow: 1, minWidth: 0},
});

const OUTCOME_FILL: Record<Outcome, string> = {
  delivered: 'var(--wh-delivered)',
  retrying: 'var(--wh-retrying)',
  failed: 'var(--wh-failed)',
};
/** Charts use a quieter green so the failures carry the eye. */
const CHART_FILL: Record<Outcome, string> = {
  ...OUTCOME_FILL,
  delivered: 'var(--wh-delivered-fill)',
};
const OUTCOME_TEXT: Record<Outcome, string> = {
  delivered: 'var(--color-text-secondary)',
  retrying: 'var(--wh-retrying-text)',
  failed: 'var(--wh-failed-text)',
};

// ============= SMALL PIECES =============

function HookMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--wh-brand)" />
      <g fill="none" stroke="var(--wh-brand-ink)" strokeWidth="2" strokeLinecap="round">
        <path d="M11 6.5v9a4 4 0 0 0 8 0V13" />
        <path d="M16.4 15.2L19 12.4l2.6 2.8" strokeLinejoin="round" />
      </g>
      <circle cx="11" cy="7" r="2" fill="var(--wh-brand-ink)" />
    </svg>
  );
}

/** Shape repeats what the color says: check, dashed ring, cross. */
function OutcomeGlyph({outcome}: {outcome: Outcome}) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={OUTCOME_LABEL[outcome]}>
      {outcome === 'retrying' ? (
        <circle
          cx="8"
          cy="8"
          r="6"
          fill="none"
          stroke={OUTCOME_FILL.retrying}
          strokeWidth="2.5"
          strokeDasharray="6.6 2.8"
        />
      ) : (
        <circle cx="8" cy="8" r="7.5" fill={OUTCOME_FILL[outcome]} />
      )}
      {outcome !== 'retrying' && (
        <path
          d={outcome === 'delivered' ? 'M4.8 8.2l2.2 2.2 4.2-4.6' : 'M5.5 5.5l5 5m0-5l-5 5'}
          fill="none"
          stroke="var(--color-background-card)"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

const isOk = (status: number) => status >= 200 && status < 300;

function AttemptPips({delivery}: {delivery: Delivery}) {
  const {attempts, nextAt, isSending} = delivery;
  return (
    <span
      role="img"
      aria-label={\`\${attempts.length} attempt\${attempts.length === 1 ? '' : 's'}\`}
      {...stylex.props(s.wide)}>
      {attempts.slice(-5).map((attempt, index) => (
        <span
          key={index}
          {...stylex.props(s.pip)}
          style={{
            backgroundColor: isOk(attempt.status) ? OUTCOME_FILL.delivered : OUTCOME_FILL.failed,
          }}
        />
      ))}
      {isSending ? (
        <span {...stylex.props(s.pip, s.pipBusy)} />
      ) : (
        nextAt != null && <span {...stylex.props(s.pip, s.pipFuture)} />
      )}
    </span>
  );
}

function CopyButton({text, label}: {text: string; label: string}) {
  const {copy, isCopied} = useClipboard();
  return (
    <IconButton
      label={isCopied ? 'Copied' : label}
      tooltip={isCopied ? 'Copied' : label}
      size="sm"
      variant="ghost"
      icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
      onClick={() => void copy(text)}
    />
  );
}

function paintJson(text: string): ReactNode[] {
  const pattern = /("(?:\\\\.|[^"\\\\])*")(\\s*:)?|(-?\\d+(?:\\.\\d+)?)|\\b(true|false|null)\\b/g;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const color =
      match[1] != null
        ? match[2] != null
          ? 'var(--wh-json-key)'
          : 'var(--wh-json-string)'
        : match[3] != null
          ? 'var(--wh-json-number)'
          : 'var(--wh-json-word)';
    parts.push(
      <span key={match.index} style={{color}}>
        {match[1] ?? match[0]}
      </span>,
    );
    if (match[2] != null) parts.push(match[2]);
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

// ============= ATTEMPTS =============

function AttemptsTab({delivery, now}: {delivery: Delivery; now: number}) {
  const {attempts, nextAt, isSending} = delivery;
  const [chosen, setChosen] = useState<number | null>(null);
  // Manual resends can push past five; the timeline then shows the latest five.
  const skip = Math.max(0, attempts.length + (isSending ? 1 : 0) - WAITS.length);
  const at = Math.min(chosen ?? attempts.length - 1, attempts.length - 1);
  const shown = attempts[at];
  const isDelivered = outcomeOf(delivery) === 'delivered';

  return (
    <>
      <section {...stylex.props(s.section)}>
        {!isDelivered && (
          <Heading level={3} xstyle={s.sectionTitle}>
            Retry schedule
          </Heading>
        )}
        <div {...stylex.props(s.timeline)}>
          {WAITS.map((_, slot) => {
            const index = slot + skip;
            const attempt = attempts[index];
            const isNext = attempt == null && index === attempts.length;
            const isBusy = isNext && isSending;
            const isScheduled = isNext && !isSending && nextAt != null;
            const isUnused = attempt == null && !isBusy && !isScheduled;
            if (isUnused && (isDelivered || nextAt == null)) return <span key={slot} />;
            const wait =
              index === 0
                ? null
                : attempt == null
                  ? WAIT_LABELS[slot]
                  : until(attempt.at - attempts[index - 1].at).replace(/m 00s$/, 'm');
            return (
              <button
                key={slot}
                type="button"
                disabled={attempt == null}
                aria-pressed={attempt != null && index === at}
                aria-label={
                  attempt == null
                    ? \`Attempt \${index + 1}, not sent yet\`
                    : \`Attempt \${index + 1}, \${attempt.status || 'no answer'} at \${clock(attempt.at)}\`
                }
                onClick={() => setChosen(index)}
                {...stylex.props(s.stop, attempt != null && index === at && s.stopOn)}>
                {slot > 0 && (
                  <>
                    <span {...stylex.props(s.waitLabel)}>{wait}</span>
                    <span {...stylex.props(s.link, attempt == null && s.linkFuture)} />
                  </>
                )}
                {attempt == null ? (
                  <span {...stylex.props(s.node, s.nodeFuture, isBusy && s.pipBusy)} />
                ) : (
                  <span
                    {...stylex.props(s.node)}
                    style={{
                      backgroundColor: isOk(attempt.status)
                        ? OUTCOME_FILL.delivered
                        : OUTCOME_FILL.failed,
                    }}>
                    <Icon icon={isOk(attempt.status) ? CheckIcon : XIcon} size="sm" />
                  </span>
                )}
                <span {...stylex.props(s.stopCode, attempt != null && s.strong)}>
                  {attempt == null
                    ? isBusy
                      ? 'Sending'
                      : isScheduled
                        ? 'Next'
                        : ''
                    : attempt.status === 0
                      ? 'Timeout'
                      : attempt.status}
                </span>
                <span>
                  {attempt != null
                    ? clock(attempt.at)
                    : isScheduled
                      ? \`in \${until(nextAt - now)}\`
                      : ''}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {shown != null && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              Attempt {at + 1}: {shown.status === 0 ? '' : \`\${shown.status} \`}
              {ANSWERS[shown.status].text}
            </Heading>
            <span>{shown.isManual === true ? 'Sent by you' : 'Automatic'}</span>
          </div>
          <div {...stylex.props(s.limit)}>
            <div
              {...stylex.props(s.limitFill)}
              style={{
                width: \`\${Math.min(100, (shown.ms / 10000) * 100)}%\`,
                backgroundColor: shown.status === 0 ? 'var(--wh-failed)' : 'var(--wh-brand)',
              }}
            />
          </div>
          <div {...stylex.props(s.sectionHead)} style={{minHeight: 0}}>
            <span>
              {shown.status === 0 ? 'Gave up after 10 s' : \`Answered in \${span(shown.ms)}\`}
            </span>
            <span>10 s limit</span>
          </div>
          {ANSWERS[shown.status].body !== '' && (
            <pre {...stylex.props(s.codeBlock)}>
              {ANSWERS[shown.status].body.startsWith('{')
                ? paintJson(ANSWERS[shown.status].body)
                : ANSWERS[shown.status].body}
            </pre>
          )}
        </section>
      )}
    </>
  );
}

// ============= PAYLOAD =============

interface DiffLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

const isRecord = (value: Json | undefined): value is JsonRecord =>
  value != null && typeof value === 'object' && !Array.isArray(value);
const kindOf = (value: Json) =>
  value === null ? 'null' : Array.isArray(value) ? 'list' : typeof value;

/**
 * Compares shape, not values. Two events of one type always differ in IDs and
 * amounts; what breaks a consumer is a field that changed type, appeared, or
 * went away, so only those lines are marked.
 */
function shapeDiff(
  before: JsonRecord | null,
  after: JsonRecord,
): {lines: DiffLine[]; fields: string[]} {
  const lines: DiffLine[] = [];
  const fields: string[] = [];
  const print = (
    value: Json,
    name: string,
    depth: number,
    comma: string,
    kind: DiffLine['kind'],
  ) => {
    const pad = '  '.repeat(depth);
    \`\${JSON.stringify(name)}: \${pretty(value)}\${comma}\`
      .split('\\n')
      .forEach(text => lines.push({kind, text: pad + text}));
  };
  const walk = (left: JsonRecord | null, right: JsonRecord, depth: number) => {
    const names = Object.keys(right);
    const gone = left == null ? [] : Object.keys(left).filter(name => !(name in right));
    for (const name of gone) {
      fields.push(name);
      print(left![name], name, depth, ',', 'removed');
    }
    names.forEach((name, index) => {
      const next = right[name];
      const prior = left?.[name];
      const comma = index < names.length - 1 ? ',' : '';
      if (isRecord(next) && isRecord(prior)) {
        lines.push({kind: 'same', text: \`\${'  '.repeat(depth)}\${JSON.stringify(name)}: {\`});
        walk(prior, next, depth + 1);
        lines.push({kind: 'same', text: \`\${'  '.repeat(depth)}}\${comma}\`});
      } else if (left == null || (prior !== undefined && kindOf(prior) === kindOf(next))) {
        print(next, name, depth, comma, 'same');
      } else {
        fields.push(name);
        if (prior !== undefined) print(prior, name, depth, comma, 'removed');
        print(next, name, depth, comma, 'added');
      }
    });
  };
  lines.push({kind: 'same', text: '{'});
  walk(before, after, 1);
  lines.push({kind: 'same', text: '}'});
  return {lines, fields};
}

function PayloadTab({
  delivery,
  baseline,
  view,
  onViewChange,
}: {
  delivery: Delivery;
  baseline: Delivery | undefined;
  view: string;
  onViewChange: (view: string) => void;
}) {
  const isComparing = view === 'compare' && baseline != null;
  const {lines, fields} = useMemo(
    () => shapeDiff(isComparing && baseline != null ? baseline.payload : null, delivery.payload),
    [delivery, baseline, isComparing],
  );
  let number = 0;
  const signs = {same: '', added: '+', removed: '−'};
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <SegmentedControl label="Payload view" size="sm" value={view} onChange={onViewChange}>
          <SegmentedControlItem value="payload" label="Payload" />
          <SegmentedControlItem value="compare" label="Compare" isDisabled={baseline == null} />
        </SegmentedControl>
        <CopyButton text={pretty(delivery.payload)} label="Copy payload" />
      </div>
      <p {...stylex.props(s.hint)}>
        {baseline == null
          ? \`No other \${delivery.event} has been delivered here yet.\`
          : isComparing
            ? \`Since \${baseline.id}, the last \${delivery.event} accepted here, \${
                fields.length === 0
                  ? 'no field changed type'
                  : \`\${fields.join(' and ')} changed type\`
              }.\`
            : \`Compare it with the last \${delivery.event} this endpoint accepted.\`}
      </p>
      <div {...stylex.props(s.codeBlock, s.codeFlush)}>
        {lines.map((line, index) => {
          if (line.kind !== 'removed') number++;
          return (
            <div
              key={index}
              {...stylex.props(
                s.diffLine,
                line.kind === 'added' && s.added,
                line.kind === 'removed' && s.removed,
              )}>
              <span aria-hidden="true" {...stylex.props(s.gutter)}>
                {line.kind === 'removed' ? '' : number}
              </span>
              <span>{signs[line.kind]}</span>
              <span>{paintJson(line.text)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ============= SIGNATURE =============

const BODY_FORMS = [
  {value: 'raw', label: 'Raw body, as sent'},
  {value: 'parsed', label: 'Parsed, then written out again'},
  {value: 'newline', label: 'With a newline at the end'},
];

function Digest({value, against}: {value: string; against?: string}) {
  return (
    <div {...stylex.props(s.digest)}>
      {Array.from({length: 8}, (_, index) => {
        const chunk = value.slice(index * 8, index * 8 + 8);
        const isSame = against?.slice(index * 8, index * 8 + 8) === chunk;
        return (
          <span
            key={index}
            {...stylex.props(s.chunk, isSame && s.chunkGood, against == null && s.chunkPlain)}>
            {chunk}
          </span>
        );
      })}
    </div>
  );
}

function SignatureTab({delivery, endpoint}: {delivery: Delivery; endpoint: Endpoint}) {
  const [secret, setSecret] = useState(
    delivery.usedOldSecret && outcomeOf(delivery) !== 'delivered'
      ? (endpoint.oldSecret ?? endpoint.secret)
      : endpoint.secret,
  );
  const [form, setForm] = useState('raw');
  const raw = compact(delivery.payload);
  const stamp = EPOCH + delivery.at;
  const checked = form === 'raw' ? raw : form === 'parsed' ? pretty(delivery.payload) : \`\${raw}\\n\`;
  const received = useMemo(
    () => hmac(endpoint.secret, \`\${stamp}.\${raw}\`),
    [endpoint.secret, stamp, raw],
  );
  const computed = useMemo(() => hmac(secret, \`\${stamp}.\${checked}\`), [secret, stamp, checked]);
  const isMatch = received === computed;
  const isWrongSecret = secret !== endpoint.secret;

  return (
    <>
      <div role="status" {...stylex.props(s.verdict, isMatch && s.verdictGood)}>
        <span style={{color: isMatch ? 'var(--wh-delivered-text)' : 'var(--wh-failed-text)'}}>
          <Icon icon={isMatch ? ShieldCheckIcon : ShieldXIcon} size="lg" />
        </span>
        <span>
          <span {...stylex.props(s.verdictTitle)}>
            {isMatch ? 'Signatures match' : 'Signatures do not match'}
          </span>
          <br />
          {isMatch
            ? 'This secret and body produce the signature we sent.'
            : isWrongSecret
              ? secret === endpoint.oldSecret
                ? 'This is the secret you retired at 14:05.'
                : 'This is not the secret for this endpoint.'
              : 'The secret is right. The body changed before it was checked.'}
        </span>
      </div>

      <div {...stylex.props(s.secretRow)}>
        <div {...stylex.props(s.grow)}>
          <TextInput
            label="Secret your endpoint uses"
            width="100%"
            value={secret}
            onChange={setSecret}
            autoComplete="off"
          />
        </div>
        <Button
          label="Use current"
          isDisabled={!isWrongSecret}
          onClick={() => setSecret(endpoint.secret)}
        />
      </div>
      <Selector
        label="Body your endpoint checks"
        width="100%"
        options={BODY_FORMS}
        value={form}
        onChange={setForm}
      />

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            We sent
          </Heading>
          <CopyButton text={\`t=\${stamp},v1=\${received}\`} label="Copy header" />
        </div>
        <Digest value={received} />
      </section>
      <section {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          Your endpoint gets
        </Heading>
        <Digest value={computed} against={received} />
        <p {...stylex.props(s.hint)}>HMAC-SHA256 of the timestamp, a period, and the body:</p>
        <div {...stylex.props(s.codeBlock)}>
          {stamp}.{checked.length > 120 ? \`\${checked.slice(0, 120)}…\` : checked}
        </div>
      </section>
    </>
  );
}

// ============= INSPECTOR =============

interface InspectorProps {
  delivery: Delivery;
  endpoint: Endpoint;
  baseline: Delivery | undefined;
  now: number;
  tab: string;
  payloadView: string;
  onTabChange: (tab: string) => void;
  onPayloadViewChange: (view: string) => void;
  onResend: (ids: string[]) => void;
  onClose?: () => void;
}

function Inspector(props: InspectorProps) {
  const {delivery, endpoint, baseline, now, tab, payloadView} = props;
  const outcome = outcomeOf(delivery);
  const reason = diagnosis(delivery);
  return (
    <div {...stylex.props(s.inspector)}>
      <div {...stylex.props(s.inspectorTop)}>
        <div {...stylex.props(s.inspectorHead)}>
          <OutcomeGlyph outcome={outcome} />
          <Heading
            level={2}
            xstyle={[s.inspectorTitle, s.ellipsis]}
            style={{marginInlineEnd: 'auto'}}>
            {delivery.event}
          </Heading>
          <Button
            label="Resend"
            variant="primary"
            size="sm"
            isLoading={delivery.isSending}
            isDisabled={!endpoint.isOn}
            icon={<Icon icon={RotateCwIcon} size="sm" />}
            onClick={() => props.onResend([delivery.id])}
          />
          {props.onClose != null && (
            <IconButton
              label="Close"
              size="sm"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={props.onClose}
            />
          )}
        </div>
        <div {...stylex.props(s.inspectorMeta)}>
          <span {...stylex.props(s.mono)} style={{fontSize: 12.5}}>
            {delivery.id}
          </span>
          <span>{endpoint.name}</span>
          <span>{clock(delivery.at)}</span>
        </div>
        <div {...stylex.props(s.reason)}>
          <span {...stylex.props(s.reasonBar)} style={{backgroundColor: OUTCOME_FILL[outcome]}} />
          <span>
            {endpoint.isOn || outcome === 'delivered'
              ? reason.text
              : 'This endpoint is paused, so nothing will be sent.'}
            {reason.action != null && reason.tab != null && tab !== reason.tab && (
              <span style={{display: 'block', marginBlockStart: 8}}>
                <Button
                  label={reason.action}
                  size="sm"
                  onClick={() => {
                    props.onTabChange(reason.tab!);
                    if (reason.tab === 'payload') props.onPayloadViewChange('compare');
                  }}
                />
              </span>
            )}
          </span>
        </div>
      </div>
      <div {...stylex.props(s.inspectorTabs)}>
        <TabList aria-label="Delivery" size="sm" value={tab} onChange={props.onTabChange}>
          <Tab value="attempts" label="Attempts" />
          <Tab value="payload" label="Payload" />
          <Tab value="signature" label="Signature" />
        </TabList>
      </div>
      <div key={\`\${delivery.id}-\${tab}\`} {...stylex.props(s.body)}>
        {tab === 'attempts' ? (
          <AttemptsTab delivery={delivery} now={now} />
        ) : tab === 'payload' ? (
          <PayloadTab
            delivery={delivery}
            baseline={baseline}
            view={payloadView}
            onViewChange={props.onPayloadViewChange}
          />
        ) : (
          <SignatureTab delivery={delivery} endpoint={endpoint} />
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

const BUCKETS = 30;
const BUCKET_SECONDS = 120;
const EVENT_OPTIONS = [
  {value: 'all', label: 'All events'},
  ...EVENTS.map(value => ({value, label: value})),
];

function DeliveryConsole() {
  const hasRail = useMediaQuery('(min-width: 1240px)', true);
  const isDocked = useMediaQuery('(min-width: 940px)', true);
  const toast = useToast();

  const [endpoints, setEndpoints] = useState(ENDPOINTS);
  const [deliveries, setDeliveries] = useState(INITIAL);
  const [now, setNow] = useState(START);
  const [endpointId, setEndpointId] = useState('all');
  const [outcome, setOutcome] = useState('all');
  const [event, setEvent] = useState('all');
  const [query, setQuery] = useState('');
  const [bucket, setBucket] = useState<number | null>(null);
  const [pickedId, setPickedId] = useState(FIRST_PICK);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [tab, setTab] = useState('attempts');
  const [payloadView, setPayloadView] = useState('payload');

  useEffect(() => {
    const timer = setInterval(() => setNow(value => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // One pass per second: retries that come due start sending, and anything
  // already sending gets its answer.
  useEffect(() => {
    const off = new Set(endpoints.filter(item => !item.isOn).map(item => item.id));
    setDeliveries(current => {
      if (!current.some(item => item.isSending || (item.nextAt != null && item.nextAt <= now))) {
        return current;
      }
      return current.map(item => {
        if (item.isSending) {
          const status = answerAt(item, now);
          const attempts = [
            ...item.attempts,
            {
              at: now,
              status,
              ms: 80 + Math.round(hash(now + item.at) * 240),
              isManual: item.nextAt == null,
            },
          ];
          const canRetry = !isOk(status) && item.nextAt != null && attempts.length < WAITS.length;
          return {
            ...item,
            isSending: false,
            attempts,
            nextAt: canRetry ? now + WAITS[attempts.length] : null,
          };
        }
        if (item.nextAt == null || item.nextAt > now) return item;
        return off.has(item.endpointId) ? {...item, nextAt: now + 60} : {...item, isSending: true};
      });
    });
  }, [now, endpoints]);

  const scoped = useMemo(
    () => deliveries.filter(item => endpointId === 'all' || item.endpointId === endpointId),
    [deliveries, endpointId],
  );
  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    return scoped.filter(item => {
      if (event !== 'all' && item.event !== event) return false;
      const text =
        \`\${item.id} \${item.event} \${ENDPOINT.get(item.endpointId)?.name} \${item.attempts.at(-1)?.status} \${compact(item.payload)}\`.toLowerCase();
      return words.every(word => text.includes(word));
    });
  }, [scoped, event, query]);
  const bucketOf = (item: Delivery) =>
    Math.min(BUCKETS - 1, Math.max(0, Math.floor((item.at - FROM) / BUCKET_SECONDS)));
  const visible = filtered.filter(
    item =>
      (outcome === 'all' || outcomeOf(item) === outcome) &&
      (bucket == null || bucketOf(item) === bucket),
  );

  const counts: Record<Outcome, number> = {delivered: 0, retrying: 0, failed: 0};
  for (const item of filtered) counts[outcomeOf(item)]++;
  const columns = Array.from({length: BUCKETS}, (_, index) =>
    filtered.filter(item => bucketOf(item) === index),
  );
  const failedIds = visible
    .filter(item => outcomeOf(item) === 'failed' && !item.isSending)
    .map(item => item.id);

  const picked = deliveries.find(item => item.id === pickedId) ?? deliveries[0];
  const pickedEndpoint = endpoints.find(item => item.id === picked.endpointId) ?? endpoints[0];
  const baseline = deliveries.find(
    item =>
      item.id !== picked.id &&
      item.endpointId === picked.endpointId &&
      item.event === picked.event &&
      outcomeOf(item) === 'delivered',
  );
  const scopeEndpoint = endpoints.find(item => item.id === endpointId);

  const pick = (id: string) => {
    setPickedId(id);
    setIsDrawerOpen(true);
  };
  const resend = (ids: string[]) => {
    const off = new Set(endpoints.filter(item => !item.isOn).map(item => item.id));
    setDeliveries(current =>
      current.map(item =>
        ids.includes(item.id) && !off.has(item.endpointId)
          ? {...item, isSending: true, nextAt: null}
          : item,
      ),
    );
    setTab('attempts');
    if (ids.length > 1) toast({body: \`Resending \${ids.length} deliveries\`, isAutoHide: true});
  };
  const sendTest = (endpoint: Endpoint) => {
    const seed = 1000 + deliveries.length;
    const type = endpoint.events[0];
    const payload = payloadOf(type, seed, now);
    const id = payload.id as string;
    setDeliveries(current => [
      {
        id,
        event: type,
        endpointId: endpoint.id,
        at: now,
        payload,
        attempts: [],
        nextAt: null,
        isSending: true,
        usedOldSecret: false,
      },
      ...current,
    ]);
    setOutcome('all');
    setEvent('all');
    setQuery('');
    setBucket(null);
    setTab('attempts');
    pick(id);
  };
  const reset = () => {
    setOutcome('all');
    setEvent('all');
    setQuery('');
    setBucket(null);
  };

  const healthOf = (id: string) => {
    const items = deliveries.filter(item => id === 'all' || item.endpointId === id);
    const good = items.filter(item => outcomeOf(item) === 'delivered').length;
    return {items, share: items.length === 0 ? 1 : good / items.length};
  };

  const inspector = (onClose?: () => void) => (
    <Inspector
      delivery={picked}
      endpoint={pickedEndpoint}
      baseline={baseline}
      now={now}
      tab={tab}
      payloadView={payloadView}
      onTabChange={setTab}
      onPayloadViewChange={setPayloadView}
      onResend={resend}
      onClose={onClose}
    />
  );

  const railItems = [{id: 'all', name: 'All endpoints', url: ''}, ...endpoints];

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <HookMark />
              <Heading level={1} xstyle={s.title}>
                Webhook deliveries
              </Heading>
              <span {...stylex.props(s.now)}>Jul 1, {clock(now)}</span>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={264} padding={0} role="navigation" label="Endpoints">
              <div {...stylex.props(s.rail)}>
                {railItems.map(item => {
                  const {items, share} = healthOf(item.id);
                  const isOn = endpoints.find(entry => entry.id === item.id)?.isOn ?? true;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={item.id === endpointId}
                      onClick={() => {
                        setEndpointId(item.id);
                        setBucket(null);
                      }}
                      {...stylex.props(s.railRow, item.id === endpointId && s.railOn)}>
                      <span {...stylex.props(s.railHead)}>
                        <span {...stylex.props(s.strong, s.ellipsis)}>{item.name}</span>
                        <span {...stylex.props(isOn && share < 0.8 && s.bad)}>
                          {isOn ? \`\${Math.round(share * 100)}%\` : 'Paused'}
                        </span>
                      </span>
                      <span aria-hidden="true" {...stylex.props(s.health)}>
                        {items
                          .slice(0, item.id === 'all' ? 36 : 18)
                          .reverse()
                          .map(entry => (
                            <span
                              key={entry.id}
                              {...stylex.props(s.healthTick)}
                              style={{backgroundColor: CHART_FILL[outcomeOf(entry)]}}
                            />
                          ))}
                      </span>
                      <span {...stylex.props(s.ellipsis)}>
                        {item.url === ''
                          ? \`\${items.length} deliveries in the last hour\`
                          : item.url.replace('https://', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" isScrollable={false}>
            <div {...stylex.props(s.feed)}>
              <div {...stylex.props(s.feedTop)}>
                <div {...stylex.props(s.scopeRow)}>
                  {hasRail ? (
                    <div {...stylex.props(s.scopeText)}>
                      <Heading level={2} xstyle={s.scopeName}>
                        {scopeEndpoint?.name ?? 'All endpoints'}
                      </Heading>
                      {scopeEndpoint != null && (
                        <span {...stylex.props(s.scopeUrl, s.ellipsis)}>{scopeEndpoint.url}</span>
                      )}
                    </div>
                  ) : (
                    <div {...stylex.props(s.grow)}>
                      <Selector
                        label="Endpoint"
                        isLabelHidden
                        width="100%"
                        value={endpointId}
                        onChange={setEndpointId}
                        options={railItems.map(item => ({
                          value: item.id,
                          label: \`\${item.name}, \${Math.round(healthOf(item.id).share * 100)}% delivered\`,
                        }))}
                      />
                    </div>
                  )}
                  {scopeEndpoint != null && (
                    <>
                      <Switch
                        label="Active"
                        value={scopeEndpoint.isOn}
                        onChange={isOn =>
                          setEndpoints(current =>
                            current.map(item => (item.id === endpointId ? {...item, isOn} : item)),
                          )
                        }
                      />
                      <Button
                        label="Send test"
                        size="sm"
                        isDisabled={!scopeEndpoint.isOn}
                        icon={<Icon icon={SendIcon} size="sm" />}
                        onClick={() => sendTest(scopeEndpoint)}
                      />
                    </>
                  )}
                  {failedIds.length > 0 && (
                    <Button
                      label={\`Resend \${failedIds.length} failed\`}
                      size="sm"
                      icon={<Icon icon={RotateCwIcon} size="sm" />}
                      onClick={() => resend(failedIds)}
                    />
                  )}
                </div>

                <div
                  role="group"
                  aria-label="Deliveries in the last hour, by two-minute interval"
                  {...stylex.props(s.chart)}>
                  {columns.map((items, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-pressed={bucket === index}
                      aria-label={\`\${clock(FROM + index * BUCKET_SECONDS).slice(0, 5)}, \${items.length} deliveries\`}
                      title={\`\${clock(FROM + index * BUCKET_SECONDS).slice(0, 5)}, \${items.length} deliveries\`}
                      onClick={() => setBucket(bucket === index ? null : index)}
                      {...stylex.props(
                        s.column,
                        bucket === index && s.columnOn,
                        bucket != null && bucket !== index && s.columnDim,
                      )}>
                      {(['delivered', 'retrying', 'failed'] as Outcome[]).flatMap(kind =>
                        items
                          .filter(item => outcomeOf(item) === kind)
                          .map(item => (
                            <span
                              key={item.id}
                              {...stylex.props(s.block)}
                              style={{backgroundColor: CHART_FILL[kind]}}
                            />
                          )),
                      )}
                    </button>
                  ))}
                </div>
                <div aria-hidden="true" {...stylex.props(s.axis)}>
                  <span>13:30</span>
                  <span>13:45</span>
                  <span>14:00</span>
                  <span>14:15</span>
                  <span>14:30</span>
                </div>

                <div {...stylex.props(s.filters)}>
                  <SegmentedControl label="Outcome" size="sm" value={outcome} onChange={setOutcome}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="failed" label={\`Failed \${counts.failed}\`} />
                    <SegmentedControlItem value="retrying" label={\`Retrying \${counts.retrying}\`} />
                  </SegmentedControl>
                  <div {...stylex.props(s.search)}>
                    <TextInput
                      label="Search deliveries"
                      isLabelHidden
                      hasClear
                      size="sm"
                      width="100%"
                      startIcon={SearchIcon}
                      placeholder="Search IDs and payloads"
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  <Selector
                    label="Event"
                    isLabelHidden
                    size="sm"
                    options={EVENT_OPTIONS}
                    value={event}
                    onChange={setEvent}
                  />
                </div>
              </div>

              <div {...stylex.props(s.list)}>
                {visible.length === 0 ? (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      isCompact
                      icon={<Icon icon={SearchXIcon} size="lg" />}
                      title="No deliveries match"
                      description="Try another time, outcome, or search."
                      actions={<Button label="Clear filters" size="sm" onClick={reset} />}
                    />
                  </div>
                ) : (
                  visible.map(item => {
                    const last = item.attempts.at(-1);
                    const kind = outcomeOf(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-delivery={item.id}
                        aria-current={isDocked && item.id === picked.id}
                        onClick={() => pick(item.id)}
                        {...stylex.props(s.row, isDocked && item.id === picked.id && s.rowOn)}>
                        <OutcomeGlyph outcome={kind} />
                        <span {...stylex.props(s.rowText)}>
                          <span {...stylex.props(s.rowEvent, s.ellipsis)}>{item.event}</span>
                          <span {...stylex.props(s.rowMeta, s.ellipsis)}>
                            {ENDPOINT.get(item.endpointId)?.name}, {item.id}
                          </span>
                        </span>
                        <span
                          {...stylex.props(s.wide, s.statusCode)}
                          style={{color: OUTCOME_TEXT[kind]}}>
                          {last == null ? '' : last.status === 0 ? 'timeout' : last.status}
                        </span>
                        <AttemptPips delivery={item} />
                        <span {...stylex.props(s.wide, s.end)}>
                          {last == null ? '' : span(last.ms)}
                        </span>
                        <span {...stylex.props(s.end)}>{clock(item.at)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={hasRail ? 480 : 420}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Delivery details"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {inspector()}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isDrawerOpen && !isDocked}
        onOpenChange={setIsDrawerOpen}
        width={480}
        padding={0}
        experimental={{isFullWidthOnMobile: true}}
        label="Delivery details">
        {inspector(() => setIsDrawerOpen(false))}
      </Drawer>
    </div>
  );
}

export default function WebhookDeliveryDebugger() {
  // Toasts sit at the start edge so they never cover the inspector.
  return (
    <LayerProvider toast={{position: 'bottomStart'}}>
      <DeliveryConsole />
    </LayerProvider>
  );
}
`;export{e as default};