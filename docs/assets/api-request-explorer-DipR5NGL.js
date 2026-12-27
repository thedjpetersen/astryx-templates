var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * API Request Explorer — an API client with a response inspector.
 *
 * Frame: LayoutHeader (mark, title, environment) | collection sidebar
 * (LayoutPanel start, 256px: Collection and History) | request bar across the
 * top | request editor and response inspector side by side below it.
 *
 * The requests run against a small in-file server, so edits have consequences:
 * drop the Authorization header and it answers 401, break the JSON and it
 * answers 400, remove a required field and it answers 422, change \`limit\` or
 * \`status\` and the list changes. Every response carries its latency phases,
 * which draw as one bar above the body and as a waterfall under Timing.
 *
 * Responsive contract:
 * - >=1180px: sidebar docked; request and response split the width.
 * - 860-1179px: sidebar moves into a Drawer; the split stays.
 * - <860px: request stacks above response and the page scrolls as one column.
 * - <=560px: the host prefix leaves the request bar and Send takes a full row.
 *
 * Container policy: panes divided by hairlines, no cards. The body editor and
 * the JSON inspector are code surfaces that follow the active color scheme.
 *
 * Fixture policy: fixed records and arithmetic latency. The clock starts at
 * 10:42 and moves a fixed step per send. No randomness or network calls.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  PanelLeftIcon,
  SearchIcon,
  SendIcon,
  Trash2Icon,
  Undo2Icon,
  UnplugIcon,
  WandSparklesIcon,
} from 'lucide-react';

// ============= TYPES AND FIXTURES =============

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type Json = string | number | boolean | null | Json[] | {[key: string]: Json};
type EnvId = 'dev' | 'staging' | 'prod';

interface Pair {
  key: string;
  value: string;
  isOn: boolean;
}

interface Draft {
  method: Method;
  path: string;
  params: Pair[];
  headers: Pair[];
  body: string;
}

interface SavedRequest extends Draft {
  id: string;
  name: string;
  folder: string;
}

interface Phases {
  dns: number;
  connect: number;
  tls: number;
  server: number;
  download: number;
}

interface ApiResponse {
  status: number;
  headers: [string, string][];
  body: Json;
  phases: Phases;
  total: number;
  bytes: number;
}

interface Sent {
  id: number;
  requestId: string;
  draft: Draft;
  env: EnvId;
  at: number;
  response: ApiResponse;
}

const METHODS: Method[] = ['GET', 'POST', 'PATCH', 'DELETE'];

const ENVIRONMENTS: Record<EnvId, {label: string; host: string; key: string; delay: number}> = {
  dev: {label: 'Development', host: 'localhost:4010', key: 'tk_dev_8h2k', delay: 0},
  staging: {label: 'Staging', host: 'api.staging.tideline.dev', key: 'tk_test_51Qx', delay: 46},
  prod: {label: 'Production', host: 'api.tideline.dev', key: 'tk_live_9mPv', delay: 28},
};

const pair = (key: string, value: string, isOn = true): Pair => ({key, value, isOn});
const AUTH = pair('Authorization', 'Bearer {{api_key}}');
const VERSION = pair('Tideline-Version', '2026-06-01');
const JSON_TYPE = pair('Content-Type', 'application/json');
const pretty = (value: Json) => JSON.stringify(value, null, 2);

const REQUESTS: SavedRequest[] = [
  {
    id: 'list-customers',
    name: 'List customers',
    folder: 'Customers',
    method: 'GET',
    path: '/v1/customers',
    params: [pair('limit', '3'), pair('status', 'active'), pair('expand', 'balance', false)],
    headers: [AUTH, VERSION],
    body: '',
  },
  {
    id: 'create-customer',
    name: 'Create a customer',
    folder: 'Customers',
    method: 'POST',
    path: '/v1/customers',
    params: [],
    headers: [AUTH, VERSION, JSON_TYPE, pair('Idempotency-Key', 'cus-7731')],
    body: pretty({
      name: 'Saltmarsh Books',
      email: 'accounts@saltmarsh.example',
      currency: 'gbp',
      metadata: {source: 'partner', tier: 2},
    }),
  },
  {
    id: 'get-customer',
    name: 'Retrieve a customer',
    folder: 'Customers',
    method: 'GET',
    path: '/v1/customers/cus_Lp83',
    params: [],
    headers: [AUTH, VERSION],
    body: '',
  },
  {
    id: 'delete-customer',
    name: 'Delete a customer',
    folder: 'Customers',
    method: 'DELETE',
    path: '/v1/customers/cus_Tn20',
    params: [],
    headers: [AUTH, VERSION],
    body: '',
  },
  {
    id: 'list-payments',
    name: 'List payments',
    folder: 'Payments',
    method: 'GET',
    path: '/v1/payments',
    params: [pair('limit', '4'), pair('status', 'failed', false)],
    headers: [AUTH, VERSION],
    body: '',
  },
  {
    id: 'create-payment',
    name: 'Create a payment',
    folder: 'Payments',
    method: 'POST',
    path: '/v1/payments',
    params: [],
    headers: [AUTH, VERSION, JSON_TYPE, pair('Idempotency-Key', 'pay-20918')],
    body: pretty({
      amount: 4200,
      currency: 'usd',
      customer: 'cus_Lp83',
      capture: true,
      description: 'Field guide, second edition',
    }),
  },
  {
    id: 'update-payment',
    name: 'Update a payment',
    folder: 'Payments',
    method: 'PATCH',
    path: '/v1/payments/pay_4Kd1',
    params: [],
    headers: [AUTH, VERSION, JSON_TYPE],
    body: pretty({metadata: {order: 'A-1182'}}),
  },
  {
    id: 'create-refund',
    name: 'Refund a payment',
    folder: 'Payments',
    method: 'POST',
    path: '/v1/refunds',
    params: [],
    headers: [AUTH, VERSION, JSON_TYPE],
    body: pretty({payment: 'pay_4Kd1', amount: 1500, reason: 'requested_by_customer'}),
  },
];
const FOLDERS = ['Customers', 'Payments'];

type JsonRecord = {[key: string]: Json};

const customer = (
  id: string,
  name: string,
  email: string,
  currency: string,
  status: string,
  balance: number,
  country: string,
): JsonRecord => ({
  id,
  object: 'customer',
  name,
  email,
  currency,
  status,
  balance,
  address: {country, city: null},
  created: 1782864000 - balance * 7,
});

const CUSTOMERS: JsonRecord[] = [
  customer('cus_Lp83', 'Juniper & Hale', 'ap@juniperhale.example', 'usd', 'active', 12800, 'US'),
  customer('cus_Qr57', 'Osprey Outfitters', 'billing@osprey.example', 'cad', 'active', 0, 'CA'),
  customer(
    'cus_Tn20',
    'Kiln Street Ceramics',
    'hello@kilnst.example',
    'gbp',
    'past_due',
    4650,
    'GB',
  ),
  customer('cus_Wb14', 'Lantern Labs', 'finance@lantern.example', 'eur', 'active', 31200, 'DE'),
  customer('cus_Yd66', 'Marrow & Sons', 'office@marrow.example', 'usd', 'active', 910, 'US'),
];

const payment = (
  id: string,
  amount: number,
  currency: string,
  status: string,
  who: string,
  brand: string,
  last4: string,
): JsonRecord => ({
  id,
  object: 'payment',
  amount,
  currency,
  status,
  customer: who,
  method: {type: 'card', brand, last4},
  failure_code: status === 'failed' ? 'card_declined' : null,
});

const PAYMENTS: JsonRecord[] = [
  payment('pay_4Kd1', 4200, 'usd', 'succeeded', 'cus_Lp83', 'visa', '4242'),
  payment('pay_4Kc8', 18900, 'eur', 'succeeded', 'cus_Wb14', 'mastercard', '0921'),
  payment('pay_4Kb3', 2650, 'gbp', 'failed', 'cus_Tn20', 'visa', '0341'),
  payment('pay_4Ka9', 7300, 'cad', 'succeeded', 'cus_Qr57', 'amex', '1004'),
  payment('pay_4K90', 1100, 'usd', 'failed', 'cus_Yd66', 'visa', '9995'),
];

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  400: 'Bad Request',
  401: 'Unauthorized',
  404: 'Not Found',
  405: 'Method Not Allowed',
  422: 'Unprocessable',
};

// ============= FIXTURE SERVER =============

function substitute(text: string, env: EnvId): string {
  return text.replaceAll('{{api_key}}', ENVIRONMENTS[env].key);
}

function queryOf(draft: Draft): string {
  const active = draft.params.filter(item => item.isOn && item.key.trim() !== '');
  if (active.length === 0) return '';
  return \`?\${active
    .map(item => \`\${encodeURIComponent(item.key)}=\${encodeURIComponent(item.value)}\`)
    .join('&')}\`;
}

function urlOf(draft: Draft, env: EnvId): string {
  const scheme = env === 'dev' ? 'http' : 'https';
  return \`\${scheme}://\${ENVIRONMENTS[env].host}\${draft.path}\${queryOf(draft)}\`;
}

/** Null when the text parses, otherwise a message that names the line. */
function jsonProblem(text: string): string | null {
  if (text.trim() === '') return null;
  try {
    JSON.parse(text);
    return null;
  } catch (error) {
    const message = String(error);
    const at = /position (\\d+)/.exec(message);
    const line =
      at == null ? text.split('\\n').length : text.slice(0, Number(at[1])).split('\\n').length;
    return \`Line \${line} is not valid JSON\`;
  }
}

const problem = (type: string, message: string, param?: string): Json => ({
  error: {type, message, ...(param == null ? {} : {param})},
});

function answer(draft: Draft, env: EnvId): {status: number; body: Json; work: number} {
  const param = (key: string) =>
    draft.params.find(item => item.isOn && item.key.trim() === key)?.value;
  const header = (key: string) =>
    draft.headers.find(item => item.isOn && item.key.trim().toLowerCase() === key)?.value;

  if (substitute(header('authorization') ?? '', env) !== \`Bearer \${ENVIRONMENTS[env].key}\`) {
    return {
      status: 401,
      work: 6,
      body: problem('authentication_error', 'Send an API key in the Authorization header.'),
    };
  }

  let sent: JsonRecord = {};
  if (draft.method === 'POST' || draft.method === 'PATCH') {
    const wrong = jsonProblem(draft.body);
    if (wrong != null) {
      return {status: 400, work: 8, body: problem('invalid_json', \`\${wrong}.\`)};
    }
    sent = draft.body.trim() === '' ? {} : (JSON.parse(draft.body) as JsonRecord);
  }

  const [, version, resource, id, ...rest] = draft.path.split('/');
  const table = resource === 'customers' ? CUSTOMERS : resource === 'payments' ? PAYMENTS : null;
  if (version !== 'v1' || rest.length > 0 || (table == null && resource !== 'refunds')) {
    return {status: 404, work: 5, body: problem('route_not_found', \`No route for \${draft.path}.\`)};
  }

  if (resource === 'refunds') {
    if (draft.method !== 'POST') {
      return {status: 405, work: 5, body: problem('method_not_allowed', 'Refunds accept POST.')};
    }
    const target = PAYMENTS.find(item => item.id === sent.payment);
    if (target == null) {
      return {
        status: 422,
        work: 31,
        body: problem('invalid_request', 'Choose a payment to refund.', 'payment'),
      };
    }
    const amount = typeof sent.amount === 'number' ? sent.amount : (target.amount as number);
    if (amount > (target.amount as number)) {
      return {
        status: 422,
        work: 34,
        body: problem('invalid_request', \`The most you can refund is \${target.amount}.\`, 'amount'),
      };
    }
    return {
      status: 201,
      work: 212,
      body: {
        id: 're_8Vn2',
        object: 'refund',
        amount,
        currency: target.currency,
        payment: target.id,
        reason: sent.reason ?? null,
        status: 'pending',
      },
    };
  }

  const rows = table ?? [];
  const noun = resource === 'customers' ? 'customer' : 'payment';
  if (id != null && id !== '') {
    const found = rows.find(item => item.id === id);
    if (found == null) {
      return {
        status: 404,
        work: 19,
        body: problem('resource_missing', \`No \${noun} has the ID \${id}.\`, 'id'),
      };
    }
    if (draft.method === 'DELETE') {
      return {status: 200, work: 88, body: {id: found.id, object: noun, deleted: true}};
    }
    if (draft.method === 'GET') return {status: 200, work: 41, body: found};
    return {status: 200, work: 97, body: {...found, ...sent}};
  }

  if (draft.method === 'GET') {
    const limit = Math.max(1, Math.min(100, Number(param('limit') ?? 10) || 10));
    const status = param('status');
    const expand = param('expand');
    const matching = rows.filter(item => status == null || item.status === status);
    const data = matching.slice(0, limit).map(item => {
      if (expand !== 'balance' || typeof item.balance !== 'number') return item;
      return {...item, balance: {amount: item.balance, currency: item.currency, pending: 0}};
    });
    return {
      status: 200,
      work: 58 + data.length * 9 + (expand === 'balance' ? 64 : 0),
      body: {object: 'list', data, has_more: matching.length > data.length, url: draft.path},
    };
  }
  if (draft.method !== 'POST') {
    return {
      status: 405,
      work: 5,
      body: problem('method_not_allowed', \`Add a \${noun} ID to the path.\`),
    };
  }
  const required = noun === 'customer' ? ['name', 'email'] : ['amount', 'currency', 'customer'];
  const missing = required.find(key => sent[key] == null || sent[key] === '');
  if (missing != null) {
    return {
      status: 422,
      work: 24,
      body: problem('invalid_request', \`The \${missing} field is required.\`, missing),
    };
  }
  return {
    status: 201,
    work: noun === 'payment' ? 286 : 118,
    body: {
      id: noun === 'payment' ? 'pay_4Kf2' : 'cus_Zc91',
      object: noun,
      ...sent,
      status: noun === 'payment' ? 'succeeded' : 'active',
      created: 1782902520,
    },
  };
}

function respond(draft: Draft, env: EnvId, turn: number): ApiResponse {
  const {status, body, work} = answer(draft, env);
  const {delay} = ENVIRONMENTS[env];
  const wobble = (salt: number) => ((turn * 37 + salt * 53) % 23) - 8;
  // The first send in an environment opens the connection; later ones reuse it.
  const isWarm = turn % 4 !== 1;
  const phases: Phases = {
    dns: isWarm || env === 'dev' ? 0 : 4 + Math.round(delay / 8),
    connect: isWarm ? 0 : 3 + Math.round(delay / 3),
    tls: isWarm || env === 'dev' ? 0 : 9 + Math.round(delay / 2),
    server: Math.max(4, work + Math.round(delay * 0.7) + wobble(1)),
    download: 2 + ((turn * 5) % 6),
  };
  const requestId = \`req_\${((turn * 7919 + work * 131) % 1679616).toString(36).padStart(4, '0')}\`;
  return {
    status,
    body,
    phases,
    total: phases.dns + phases.connect + phases.tls + phases.server + phases.download,
    bytes: new TextEncoder().encode(JSON.stringify(body)).length,
    headers: [
      ['content-type', 'application/json; charset=utf-8'],
      ['tideline-version', '2026-06-01'],
      ['request-id', requestId],
      ['ratelimit-limit', '100'],
      ['ratelimit-remaining', String(100 - (turn % 40))],
      ['cache-control', 'no-store'],
      ...(status === 401 ? ([['www-authenticate', 'Bearer']] as [string, string][]) : []),
    ],
  };
}

const CLOCK_START = 10 * 3600 + 42 * 60;
const CLOCK_STEP = 47;
const draftOf = ({method, path, params, headers, body}: Draft): Draft => ({
  method,
  path,
  params,
  headers,
  body,
});

function seedHistory(): Sent[] {
  const byId = new Map(REQUESTS.map(item => [item.id, item]));
  const withoutAuth = (id: string) => {
    const draft = draftOf(byId.get(id)!);
    return {
      ...draft,
      headers: draft.headers.map(h => (h.key === AUTH.key ? {...h, isOn: false} : h)),
    };
  };
  const steps: [string, Draft | null][] = [
    ['list-customers', withoutAuth('list-customers')],
    ['list-customers', null],
    ['get-customer', {...draftOf(byId.get('get-customer')!), path: '/v1/customers/cus_Zz00'}],
    ['get-customer', null],
    ['create-payment', null],
    ['list-payments', null],
    ['list-customers', null],
    ['create-refund', null],
    ['list-customers', null],
    ['list-customers', null],
    ['list-payments', null],
    ['list-customers', null],
    ['list-customers', null],
  ];
  return steps
    .map(([requestId, override], index): Sent => {
      const draft = override ?? draftOf(byId.get(requestId)!);
      const turn = index + 1;
      return {
        id: turn,
        requestId,
        draft,
        env: 'staging',
        at: CLOCK_START - (steps.length - index) * 131,
        response: respond(draft, 'staging', turn),
      };
    })
    .reverse();
}

const SEED = seedHistory();

// ============= FORMAT =============

const pad = (value: number) => String(value).padStart(2, '0');
const clock = (seconds: number) =>
  \`\${pad(Math.floor(seconds / 3600))}:\${pad(Math.floor((seconds % 3600) / 60))}:\${pad(seconds % 60)}\`;
const size = (bytes: number) => (bytes < 1000 ? \`\${bytes} B\` : \`\${(bytes / 1000).toFixed(1)} kB\`);

const PHASES: {id: keyof Phases; label: string; fill: string}[] = [
  {id: 'dns', label: 'DNS', fill: 'var(--ax-phase-dns)'},
  {id: 'connect', label: 'Connect', fill: 'var(--ax-phase-connect)'},
  {id: 'tls', label: 'TLS', fill: 'var(--ax-phase-tls)'},
  {id: 'server', label: 'Server', fill: 'var(--ax-phase-server)'},
  {id: 'download', label: 'Download', fill: 'var(--ax-phase-download)'},
];

// ============= STYLES =============

const PALETTE = {
  '--ax-brand': 'light-dark(#C2410C, #FF8B52)',
  '--ax-brand-ink': 'light-dark(#FFFFFF, #2B0E00)',
  '--ax-get': 'light-dark(#0B7A3B, #5FD08B)',
  '--ax-post': 'light-dark(#1F5FD0, #7DB2FF)',
  '--ax-patch': 'light-dark(#8A5300, #F0B54A)',
  '--ax-delete': 'light-dark(#C0182F, #FF8492)',
  '--ax-staging': 'light-dark(#E08A00, #F0B54A)',
  '--ax-json-key': 'light-dark(#1D4E89, #8FC7FF)',
  '--ax-json-string': 'light-dark(#0B6E3B, #8FDBA8)',
  '--ax-json-number': 'light-dark(#9A4A00, #FFB673)',
  '--ax-json-word': 'light-dark(#7A35B8, #CDA5FF)',
  '--ax-code': 'light-dark(#F8FAFC, #17171A)',
  '--ax-phase-dns': 'light-dark(#8AA0B4, #7D8A97)',
  '--ax-phase-connect': 'light-dark(#5B9BD8, #5E9FDC)',
  '--ax-phase-tls': 'light-dark(#8B7BE0, #9A8CEB)',
  '--ax-phase-server': 'light-dark(#E8590C, #FF8B52)',
  '--ax-phase-download': 'light-dark(#2F9E6E, #4FBE8D)',
  '--ax-quiet': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.1))',
  '--ax-find': 'light-dark(#FFE8A3, #6B5200)',
} as CSSProperties;

const STACKED = '@media (max-width: 859px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const MONO = 'var(--font-family-code)';

const sweep = stylex.keyframes({
  from: {transform: 'translateX(-100%)'},
  to: {transform: 'translateX(400%)'},
});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  mono: {fontFamily: MONO, fontVariantNumeric: 'tabular-nums'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  envOption: {display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  envDot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0},

  // ---- sidebar ----
  sidebar: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  sideTop: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2)',
    padding: 'var(--spacing-3)',
  },
  sideList: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 'var(--spacing-2)',
    paddingBlockEnd: 'var(--spacing-4)',
  },
  folder: {
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
    paddingInline: 'var(--spacing-2)',
    paddingBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-1)',
  },
  sideRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    width: '100%',
    height: {default: 32, [STACKED]: 44},
    paddingBlock: 0,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  sideRowOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  method: {
    width: 42,
    flexShrink: 0,
    fontFamily: MONO,
    fontSize: 10.5,
    fontWeight: 700,
    letterSpacing: '0.01em',
  },
  dirty: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
    marginInlineStart: 'auto',
    backgroundColor: 'var(--ax-brand)',
  },
  historyRow: {height: 48},
  historyText: {display: 'flex', flexDirection: 'column', minWidth: 0, flexGrow: 1},
  historyMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 400,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  historyPath: {fontFamily: MONO, fontSize: 12, lineHeight: '18px'},
  sideNote: {
    padding: 'var(--spacing-5)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },

  // ---- request bar ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: {default: '100%', [STACKED]: 'auto'},
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  top: {
    flexShrink: 0,
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  nameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    minHeight: 28,
    marginBlockEnd: 'var(--spacing-2)',
  },
  name: {fontSize: 18, lineHeight: '24px', marginInlineEnd: 'auto'},
  nameFolder: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  bar: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  address: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: {default: 0, [PHONE]: '100%'},
    minWidth: 0,
    height: 44,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    outline: {default: 'none', ':has(input:focus-visible)': FOCUS},
    outlineOffset: -1,
  },
  verb: {
    appearance: 'none',
    height: '100%',
    paddingBlock: 0,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 30,
    borderWidth: 0,
    borderStartStartRadius: 11,
    borderEndStartRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: MONO,
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -3,
  },
  verbWrap: {position: 'relative', height: '100%', flexShrink: 0},
  verbChevron: {
    position: 'absolute',
    insetInlineEnd: 10,
    insetBlockStart: 14,
    pointerEvents: 'none',
    color: 'var(--color-text-secondary)',
  },
  host: {
    display: {default: 'inline', [PHONE]: 'none'},
    flexShrink: 0,
    paddingInlineStart: 'var(--spacing-3)',
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    lineHeight: '24px',
    fontFamily: MONO,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  path: {
    flexGrow: 1,
    minWidth: 60,
    height: '100%',
    paddingBlock: 0,
    paddingInlineStart: {default: 0, [PHONE]: 'var(--spacing-1)'},
    paddingInlineEnd: 'var(--spacing-3)',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: MONO,
    fontSize: {default: 13, [PHONE]: 16},
    outline: 'none',
  },
  addressEnd: {flexShrink: 0, paddingInlineEnd: 'var(--spacing-2)'},
  send: {
    height: 44,
    width: {default: 116, [PHONE]: '100%'},
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ax-brand)',
    backgroundImage: {
      default: 'none',
      ':hover': 'linear-gradient(var(--color-overlay-hover), var(--color-overlay-hover))',
      ':active': 'linear-gradient(var(--color-overlay-pressed), var(--color-overlay-pressed))',
    },
    color: 'var(--ax-brand-ink)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },

  // ---- panes ----
  split: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 5fr) minmax(0, 6fr)',
      [STACKED]: 'minmax(0, 1fr)',
    },
    flexGrow: 1,
    minHeight: 0,
  },
  pane: {display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0},
  paneEnd: {
    borderInlineStartWidth: {default: 1, [STACKED]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    borderBlockStartWidth: {default: 0, [STACKED]: 1},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  tabs: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    height: 48,
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tabCount: {
    fontSize: 12,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflow: 'auto'},

  // ---- key and value rows ----
  pairHead: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 2fr) minmax(0, 3fr) 40px',
    alignItems: 'center',
    height: 32,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  pairRow: {height: {default: 40, [STACKED]: 48}},
  pairCheck: {display: 'flex', justifyContent: 'center'},
  pairInput: {
    width: '100%',
    height: '100%',
    minWidth: 0,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: MONO,
    fontSize: {default: 12.5, [PHONE]: 16},
    textOverflow: 'ellipsis',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
    '::placeholder': {color: 'var(--color-text-disabled)'},
  },
  pairOff: {color: 'var(--color-text-disabled)'},
  preview: {
    padding: 'var(--spacing-4)',
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },

  // ---- code surfaces ----
  editor: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    minHeight: {default: '100%', [STACKED]: 220},
    paddingBlock: 'var(--spacing-3)',
    backgroundColor: 'var(--ax-code)',
    fontFamily: MONO,
    fontSize: 12.5,
    lineHeight: '20px',
  },
  gutter: {
    textAlign: 'end',
    paddingInlineEnd: 'var(--spacing-3)',
    color: 'var(--color-text-disabled)',
    userSelect: 'none',
    whiteSpace: 'pre',
    fontVariantNumeric: 'tabular-nums',
  },
  editorStack: {position: 'relative', minWidth: 0},
  editorPaint: {
    margin: 0,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    paddingInlineEnd: 'var(--spacing-3)',
    color: 'var(--color-text-secondary)',
    minHeight: 20,
  },
  editorInput: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    paddingBlock: 0,
    paddingInlineStart: 0,
    paddingInlineEnd: 'var(--spacing-3)',
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'transparent',
    caretColor: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    outline: 'none',
  },
  editorFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    minHeight: 44,
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  bad: {color: 'var(--ax-delete)', fontWeight: 600},
  snippet: {
    margin: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    minHeight: {default: '100%', [STACKED]: 0},
    boxSizing: 'border-box',
    backgroundColor: 'var(--ax-code)',
    color: 'var(--color-text-primary)',
    fontFamily: MONO,
    fontSize: 12.5,
    lineHeight: '20px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  note: {
    padding: 'var(--spacing-8)',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
  },

  // ---- response ----
  result: {
    flexShrink: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  resultLine: {
    display: 'flex',
    alignItems: 'baseline',
    columnGap: 'var(--spacing-4)',
    fontSize: 13,
    lineHeight: '24px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  status: {fontSize: 18, fontWeight: 600, marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  good: {color: 'var(--ax-get)'},
  phases: {
    display: 'flex',
    gap: 2,
    height: 10,
    marginBlockStart: 'var(--spacing-2)',
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--ax-quiet)',
  },
  phase: {
    height: '100%',
    minWidth: 3,
    borderRadius: 2,
    transitionProperty: 'flex-grow',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  sweep: {
    width: '25%',
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--ax-phase-server)',
    animationName: {default: sweep, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  phaseKey: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    minHeight: 20,
    marginBlockStart: 6,
    fontSize: 12,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  phaseItem: {display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap'},
  swatch: {width: 8, height: 8, borderRadius: 2, flexShrink: 0},
  tools: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    marginInlineStart: 'auto',
    minWidth: 0,
  },
  find: {width: {default: 148, [PHONE]: 92}, minWidth: 0},
  lines: {
    paddingBlock: 'var(--spacing-3)',
    minHeight: {default: '100%', [STACKED]: 0},
    boxSizing: 'border-box',
    backgroundColor: 'var(--ax-code)',
    fontFamily: MONO,
    fontSize: 12.5,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  line: {
    display: 'grid',
    gridTemplateColumns: '44px 18px minmax(0, 1fr)',
    paddingInlineEnd: 'var(--spacing-4)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  lineText: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  fold: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 20,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  found: {backgroundColor: 'var(--ax-find)', borderRadius: 3},
  headerRow: {
    display: 'grid',
    gridTemplateColumns: {default: '184px minmax(0, 1fr)', [PHONE]: '148px minmax(0, 1fr)'},
    columnGap: 'var(--spacing-3)',
    alignItems: 'baseline',
    paddingBlock: 9,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontFamily: MONO,
    fontSize: 12.5,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  headerName: {color: 'var(--color-text-secondary)'},

  // ---- timing ----
  timing: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-6)',
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  fall: {
    display: 'grid',
    gridTemplateColumns: '76px minmax(0, 1fr) 60px',
    alignItems: 'center',
    height: 32,
    columnGap: 'var(--spacing-3)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  fallTrack: {
    position: 'relative',
    height: 14,
    borderRadius: 3,
    backgroundColor: 'var(--ax-quiet)',
  },
  fallBar: {position: 'absolute', insetBlock: 0, minWidth: 3, borderRadius: 3},
  end: {textAlign: 'end'},
  sectionTitle: {fontSize: 14, lineHeight: '20px', marginBlockEnd: 'var(--spacing-1)'},
  sectionNote: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  sends: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 'var(--spacing-1)',
    height: 96,
    marginBlockStart: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  sendBar: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    maxWidth: 40,
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderStartStartRadius: 4,
    borderStartEndRadius: 4,
    backgroundColor: 'var(--ax-phase-server)',
    opacity: {default: 0.4, ':hover': 0.75},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  sendBarOn: {opacity: 1},
  sendBarBad: {
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--ax-delete) 0 3px, transparent 3px 6px)',
  },
  sendsAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  empty: {padding: 'var(--spacing-8)', margin: 'auto'},
});

const METHOD_COLOR: Record<Method, string> = {
  GET: 'var(--ax-get)',
  POST: 'var(--ax-post)',
  PATCH: 'var(--ax-patch)',
  DELETE: 'var(--ax-delete)',
};
const ENV_COLOR: Record<EnvId, string> = {
  dev: 'var(--color-text-secondary)',
  staging: 'var(--ax-staging)',
  prod: 'var(--ax-delete)',
};

// ============= SMALL PIECES =============

function ExplorerMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--ax-brand)" />
      <g
        fill="none"
        stroke="var(--ax-brand-ink)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M7 11h13l-3.4-3.4" />
        <path d="M21 17H8l3.4 3.4" opacity="0.65" />
      </g>
    </svg>
  );
}

function MethodTag({method}: {method: Method}) {
  return (
    <span {...stylex.props(s.method)} style={{color: METHOD_COLOR[method]}}>
      {method === 'DELETE' ? 'DEL' : method}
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

/** Colors JSON-like text by token; anything unrecognized stays neutral. */
function paintJson(text: string): ReactNode[] {
  const pattern = /("(?:\\\\.|[^"\\\\])*")(\\s*:)?|(-?\\d+(?:\\.\\d+)?)|\\b(true|false|null)\\b/g;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const color =
      match[1] != null
        ? match[2] != null
          ? 'var(--ax-json-key)'
          : 'var(--ax-json-string)'
        : match[3] != null
          ? 'var(--ax-json-number)'
          : 'var(--ax-json-word)';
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

// ============= REQUEST EDITOR =============

function PairEditor({
  pairs,
  noun,
  onChange,
}: {
  pairs: Pair[];
  noun: string;
  onChange: (pairs: Pair[]) => void;
}) {
  // One blank row is always present; typing in it adds a real pair.
  const rows = [...pairs, {key: '', value: '', isOn: false}];
  const edit = (index: number, change: Partial<Pair>) =>
    onChange(
      index === pairs.length
        ? [...pairs, {key: '', value: '', isOn: true, ...change}]
        : pairs.map((item, at) => (at === index ? {...item, ...change} : item)),
    );
  return (
    <div>
      <div aria-hidden="true" {...stylex.props(s.pairHead)}>
        <span />
        <span style={{paddingInlineStart: 8}}>Name</span>
        <span style={{paddingInlineStart: 8}}>Value</span>
      </div>
      {rows.map((item, index) => {
        const isBlank = index === pairs.length;
        const name = isBlank ? \`New \${noun}\` : item.key || \`\${noun} \${index + 1}\`;
        return (
          <div key={index} {...stylex.props(s.pairHead, s.pairRow)}>
            <span {...stylex.props(s.pairCheck)}>
              {!isBlank && (
                <CheckboxInput
                  size="sm"
                  label={\`Send \${name}\`}
                  isLabelHidden
                  value={item.isOn}
                  onChange={isOn => edit(index, {isOn})}
                />
              )}
            </span>
            <input
              aria-label={\`\${name} name\`}
              value={item.key}
              placeholder={isBlank ? 'Add new' : 'Name'}
              spellCheck={false}
              autoCapitalize="off"
              onChange={event => edit(index, {key: event.target.value})}
              {...stylex.props(s.pairInput, !item.isOn && !isBlank && s.pairOff)}
            />
            <input
              aria-label={\`\${name} value\`}
              value={item.value}
              placeholder={isBlank ? '' : 'Value'}
              spellCheck={false}
              autoCapitalize="off"
              onChange={event => edit(index, {value: event.target.value})}
              {...stylex.props(s.pairInput, !item.isOn && !isBlank && s.pairOff)}
            />
            {!isBlank && (
              <IconButton
                label={\`Remove \${name}\`}
                size="sm"
                variant="ghost"
                icon={<Icon icon={Trash2Icon} size="sm" color="secondary" />}
                onClick={() => onChange(pairs.filter((_, at) => at !== index))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function BodyEditor({value, onChange}: {value: string; onChange: (value: string) => void}) {
  const wrong = jsonProblem(value);
  const lines = value.split('\\n').length;
  return (
    <>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.editor)}>
          <div aria-hidden="true" {...stylex.props(s.gutter)}>
            {Array.from({length: lines}, (_, index) => index + 1).join('\\n')}
          </div>
          <div {...stylex.props(s.editorStack)}>
            <pre aria-hidden="true" {...stylex.props(s.editorPaint)}>
              {paintJson(value)}
              {'\\n'}
            </pre>
            <textarea
              aria-label="Request body"
              value={value}
              spellCheck={false}
              autoCapitalize="off"
              onChange={event => onChange(event.target.value)}
              {...stylex.props(s.editorInput)}
            />
          </div>
        </div>
      </div>
      <div {...stylex.props(s.editorFoot)}>
        <span role="status" {...stylex.props(s.grow, wrong != null && s.bad)}>
          {wrong ?? (value.trim() === '' ? 'No body' : 'Valid JSON')}
        </span>
        <Button
          label="Format"
          size="sm"
          variant="ghost"
          isDisabled={wrong != null || value.trim() === ''}
          icon={<Icon icon={WandSparklesIcon} size="sm" />}
          onClick={() => onChange(pretty(JSON.parse(value) as Json))}
        />
      </div>
    </>
  );
}

type Language = 'curl' | 'js' | 'python';

function snippetOf(draft: Draft, env: EnvId, language: Language): string {
  const url = urlOf(draft, env);
  const headers = draft.headers.filter(item => item.isOn && item.key.trim() !== '');
  const hasBody = draft.method !== 'GET' && draft.method !== 'DELETE' && draft.body.trim() !== '';
  if (language === 'curl') {
    return [
      \`curl\${draft.method === 'GET' ? '' : \` -X \${draft.method}\`} "\${url}"\`,
      ...headers.map(item => \`  -H "\${item.key}: \${substitute(item.value, env)}"\`),
      ...(hasBody ? [\`  -d '\${draft.body}'\`] : []),
    ].join(' \\\\\\n');
  }
  if (language === 'js') {
    return [
      \`const response = await fetch("\${url}", {\`,
      \`  method: "\${draft.method}",\`,
      '  headers: {',
      ...headers.map(item => \`    "\${item.key}": "\${substitute(item.value, env)}",\`),
      '  },',
      ...(hasBody ? [\`  body: JSON.stringify(\${draft.body.replaceAll('\\n', '\\n  ')}),\`] : []),
      '});',
      'const data = await response.json();',
    ].join('\\n');
  }
  return [
    'import requests',
    '',
    \`response = requests.\${draft.method.toLowerCase()}(\`,
    \`    "\${url}",\`,
    '    headers={',
    ...headers.map(item => \`        "\${item.key}": "\${substitute(item.value, env)}",\`),
    '    },',
    ...(hasBody ? [\`    data='''\${draft.body}''',\`] : []),
    ')',
    'data = response.json()',
  ].join('\\n');
}

// ============= RESPONSE INSPECTOR =============

interface JsonLine {
  path: string;
  depth: number;
  name: string | null;
  text: string;
  value?: Json;
  /** Set on lines that open an object or array. */
  size?: string;
  hasComma: boolean;
}

function flatten(root: Json, folded: Set<string>): JsonLine[] {
  const lines: JsonLine[] = [];
  const walk = (
    value: Json,
    path: string,
    depth: number,
    name: string | null,
    hasComma: boolean,
  ) => {
    if (value == null || typeof value !== 'object') {
      lines.push({path, depth, name, text: JSON.stringify(value), value, hasComma});
      return;
    }
    const isList = Array.isArray(value);
    const entries: [string, Json][] = isList
      ? value.map((item, index) => [String(index), item])
      : Object.entries(value);
    const [open, close] = isList ? '[]' : '{}';
    if (entries.length === 0) {
      lines.push({path, depth, name, text: \`\${open}\${close}\`, hasComma});
      return;
    }
    const noun = isList ? 'item' : 'field';
    const count = \`\${entries.length} \${noun}\${entries.length === 1 ? '' : 's'}\`;
    if (folded.has(path)) {
      lines.push({path, depth, name, text: \`\${open}…\${close}\`, size: count, hasComma});
      return;
    }
    lines.push({path, depth, name, text: open, size: count, hasComma: false});
    entries.forEach(([key, item], index) =>
      walk(
        item,
        isList ? \`\${path}[\${key}]\` : \`\${path}.\${key}\`,
        depth + 1,
        isList ? null : key,
        index < entries.length - 1,
      ),
    );
    lines.push({path: \`\${path}/end\`, depth, name: null, text: close, hasComma});
  };
  walk(root, '$', 0, null, false);
  return lines;
}

function JsonInspector({body, find}: {body: Json; find: string}) {
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const lines = useMemo(() => flatten(body, folded), [body, folded]);
  const needle = find.trim().toLowerCase();
  const toggle = (path: string) =>
    setFolded(current => {
      const next = new Set(current);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  const mark = (text: string) =>
    needle !== '' && text.toLowerCase().includes(needle) ? s.found : null;

  return (
    <div {...stylex.props(s.lines)}>
      {lines.map((line, index) => {
        const isFolded = folded.has(line.path);
        const color =
          typeof line.value === 'string'
            ? 'var(--ax-json-string)'
            : typeof line.value === 'number'
              ? 'var(--ax-json-number)'
              : line.value !== undefined
                ? 'var(--ax-json-word)'
                : undefined;
        return (
          <div key={line.path} {...stylex.props(s.line)}>
            <span aria-hidden="true" {...stylex.props(s.gutter)}>
              {index + 1}
            </span>
            {line.size == null ? (
              <span />
            ) : (
              <button
                type="button"
                aria-expanded={!isFolded}
                aria-label={\`\${line.name ?? 'Response'}, \${line.size}\`}
                onClick={() => toggle(line.path)}
                {...stylex.props(s.fold)}>
                <Icon icon={isFolded ? ChevronRightIcon : ChevronDownIcon} size="xsm" />
              </button>
            )}
            <span
              {...stylex.props(s.lineText)}
              style={{paddingInlineStart: \`\${line.depth * 2 + 1}ch\`}}>
              {line.name != null && (
                <>
                  <span {...stylex.props(mark(line.name))} style={{color: 'var(--ax-json-key)'}}>
                    "{line.name}"
                  </span>
                  {': '}
                </>
              )}
              <span
                {...stylex.props(line.value === undefined ? null : mark(line.text))}
                style={{color}}>
                {line.text}
              </span>
              {line.hasComma && ','}
              {isFolded && <span> {line.size}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function countMatches(body: Json, find: string): number {
  const needle = find.trim().toLowerCase();
  if (needle === '') return 0;
  return flatten(body, new Set()).filter(
    line =>
      (line.name != null && line.name.toLowerCase().includes(needle)) ||
      (line.value !== undefined && line.text.toLowerCase().includes(needle)),
  ).length;
}

function TimingView({
  sent,
  sends,
  onRestore,
}: {
  sent: Sent;
  sends: Sent[];
  onRestore: (sent: Sent) => void;
}) {
  const {phases, total} = sent.response;
  const share = Math.round((phases.server / total) * 100);
  const isReused = phases.connect === 0;
  const recent = sends.slice(0, 16).reverse();
  const max = Math.max(...recent.map(item => item.response.total));
  let offset = 0;
  return (
    <div {...stylex.props(s.timing)}>
      <section>
        <Heading level={3} xstyle={s.sectionTitle}>
          Where the time went
        </Heading>
        <p {...stylex.props(s.sectionNote)}>
          The server took {share}% of {total} ms.{' '}
          {isReused ? 'The connection was already open.' : 'This send opened a new connection.'}
        </p>
        <div style={{marginBlockStart: 12}}>
          {PHASES.map(phase => {
            const start = offset;
            offset += phases[phase.id];
            return (
              <div key={phase.id} {...stylex.props(s.fall)}>
                <span>{phase.label}</span>
                <span {...stylex.props(s.fallTrack)}>
                  {phases[phase.id] > 0 && (
                    <span
                      {...stylex.props(s.fallBar)}
                      style={{
                        insetInlineStart: \`\${(start / total) * 100}%\`,
                        width: \`\${(phases[phase.id] / total) * 100}%\`,
                        backgroundColor: phase.fill,
                      }}
                    />
                  )}
                </span>
                <span {...stylex.props(s.end, phases[phase.id] > 0 && s.strong)}>
                  {phases[phase.id]} ms
                </span>
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <Heading level={3} xstyle={s.sectionTitle}>
          Recent sends
        </Heading>
        <p {...stylex.props(s.sectionNote)}>Pick one to bring back its request and response.</p>
        <div {...stylex.props(s.sends)}>
          {recent.map(item => (
            <button
              key={item.id}
              type="button"
              title={\`\${item.response.status}, \${item.response.total} ms at \${clock(item.at)}\`}
              aria-label={\`\${item.response.status}, \${item.response.total} milliseconds at \${clock(item.at)}\`}
              aria-pressed={item.id === sent.id}
              onClick={() => onRestore(item)}
              {...stylex.props(
                s.sendBar,
                item.response.status >= 400 && s.sendBarBad,
                item.id === sent.id && s.sendBarOn,
              )}
              style={{height: \`\${Math.max(8, (item.response.total / max) * 100)}%\`}}
            />
          ))}
        </div>
        <div {...stylex.props(s.sendsAxis)}>
          <span>{recent.length > 0 && clock(recent[0].at)}</span>
          <span>slowest {max} ms</span>
        </div>
      </section>
    </div>
  );
}

function ResponsePane({
  sent,
  sends,
  env,
  isSending,
  onRestore,
}: {
  sent: Sent | undefined;
  env: EnvId;
  sends: Sent[];
  isSending: boolean;
  onRestore: (sent: Sent) => void;
}) {
  const [tab, setTab] = useState('body');
  const [find, setFind] = useState('');

  if (sent == null && !isSending) {
    return (
      <div {...stylex.props(s.empty)}>
        <EmptyState
          icon={<Icon icon={UnplugIcon} size="lg" />}
          title="No response yet"
          description="Send the request to see its status, timing, and body."
        />
      </div>
    );
  }
  const response = sent?.response;
  const isGood = response != null && response.status < 400;
  const matches = response == null ? 0 : countMatches(response.body, find);

  return (
    <>
      <div {...stylex.props(s.result)}>
        <div role="status" {...stylex.props(s.resultLine)}>
          {isSending || response == null || sent == null ? (
            <span {...stylex.props(s.status)}>Sending…</span>
          ) : (
            <>
              <span {...stylex.props(s.status, isGood ? s.good : s.bad)}>
                {response.status} {STATUS_TEXT[response.status]}
              </span>
              <span {...stylex.props(s.strong)}>{response.total} ms</span>
              <span>{size(response.bytes)}</span>
              <span>
                {sent.env === env
                  ? clock(sent.at)
                  : \`from \${ENVIRONMENTS[sent.env].label.toLowerCase()}\`}
              </span>
            </>
          )}
        </div>
        <div aria-hidden="true" {...stylex.props(s.phases)}>
          {isSending || response == null ? (
            <span {...stylex.props(s.sweep)} />
          ) : (
            PHASES.filter(phase => response.phases[phase.id] > 0).map(phase => (
              <span
                key={phase.id}
                {...stylex.props(s.phase)}
                style={{flexGrow: response.phases[phase.id], backgroundColor: phase.fill}}
              />
            ))
          )}
        </div>
        <div {...stylex.props(s.phaseKey)}>
          {!isSending &&
            response != null &&
            PHASES.filter(phase => response.phases[phase.id] > 0).map(phase => (
              <span key={phase.id} {...stylex.props(s.phaseItem)}>
                <span {...stylex.props(s.swatch)} style={{backgroundColor: phase.fill}} />
                {phase.label} {response.phases[phase.id]} ms
              </span>
            ))}
        </div>
      </div>
      <div {...stylex.props(s.tabs)}>
        <TabList aria-label="Response" size="sm" value={tab} onChange={setTab}>
          <Tab value="body" label="Body" />
          <Tab value="headers" label="Headers" />
          <Tab value="timing" label="Timing" />
        </TabList>
        {tab === 'body' && response != null && (
          <div {...stylex.props(s.tools)}>
            <div {...stylex.props(s.find)}>
              <TextInput
                label={find === '' ? 'Find in body' : \`Find in body, \${matches} found\`}
                isLabelHidden
                hasClear
                size="sm"
                width="100%"
                startIcon={SearchIcon}
                placeholder="Find"
                value={find}
                onChange={setFind}
              />
            </div>
            {find.trim() !== '' && <span {...stylex.props(s.tabCount)}>{matches}</span>}
            <CopyButton text={pretty(response.body)} label="Copy body" />
          </div>
        )}
      </div>
      <div {...stylex.props(s.scroll)} style={{opacity: isSending ? 0.4 : 1}}>
        {response == null || sent == null ? null : tab === 'body' ? (
          <JsonInspector key={sent.id} body={response.body} find={find} />
        ) : tab === 'headers' ? (
          response.headers.map(([name, value]) => (
            <div key={name} {...stylex.props(s.headerRow)}>
              <span {...stylex.props(s.headerName)}>{name}</span>
              <span>{value}</span>
            </div>
          ))
        ) : (
          <TimingView sent={sent} sends={sends} onRestore={onRestore} />
        )}
      </div>
    </>
  );
}

// ============= PAGE =============

function toDrafts(requests: SavedRequest[]): Record<string, Draft> {
  return Object.fromEntries(requests.map(item => [item.id, draftOf(item)]));
}

export default function ApiRequestExplorer() {
  const isDocked = useMediaQuery('(min-width: 1180px)', true);

  const [saved, setSaved] = useState(() => toDrafts(REQUESTS));
  const [drafts, setDrafts] = useState(() => toDrafts(REQUESTS));
  const [requestId, setRequestId] = useState('list-customers');
  const [env, setEnv] = useState<EnvId>('staging');
  const [history, setHistory] = useState(SEED);
  const [shownId, setShownId] = useState<number | null>(SEED[0].id);
  const [sidebarTab, setSidebarTab] = useState('collection');
  const [sideQuery, setSideQuery] = useState('');
  const [isSideOpen, setIsSideOpen] = useState(false);
  const [editorTab, setEditorTab] = useState('params');
  const [language, setLanguage] = useState<Language>('curl');
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const request = REQUESTS.find(item => item.id === requestId) ?? REQUESTS[0];
  const draft = drafts[requestId];
  const isDirty = (id: string) => JSON.stringify(drafts[id]) !== JSON.stringify(saved[id]);
  const sends = history.filter(item => item.requestId === requestId);
  const shown = history.find(item => item.id === shownId);

  const edit = (change: Partial<Draft>) =>
    setDrafts(current => ({...current, [requestId]: {...current[requestId], ...change}}));

  const open = (id: string) => {
    clearTimeout(timer.current);
    setIsSending(false);
    setRequestId(id);
    setShownId(history.find(item => item.requestId === id)?.id ?? null);
    const {method} = drafts[id];
    setEditorTab(method === 'POST' || method === 'PATCH' ? 'body' : 'params');
    setIsSideOpen(false);
  };

  const restore = (item: Sent) => {
    setRequestId(item.requestId);
    setDrafts(current => ({...current, [item.requestId]: item.draft}));
    setEnv(item.env);
    setShownId(item.id);
    setIsSideOpen(false);
  };

  const send = () => {
    if (isSending) return;
    const turn = Math.max(...history.map(item => item.id)) + 1;
    const response = respond(draft, env, turn);
    const item: Sent = {
      id: turn,
      requestId,
      draft,
      env,
      at: CLOCK_START + (turn - SEED.length) * CLOCK_STEP,
      response,
    };
    setIsSending(true);
    timer.current = setTimeout(
      () => {
        setIsSending(false);
        setHistory(current => [item, ...current]);
        setShownId(item.id);
      },
      Math.min(900, 300 + response.total * 1.5),
    );
  };

  const isWrite = draft.method !== 'GET';
  const requestSend = () => (env === 'prod' && isWrite ? setIsConfirming(true) : send());

  const words = sideQuery.trim().toLowerCase();
  const matchesSide = (text: string) => text.toLowerCase().includes(words);
  const listed = REQUESTS.filter(item =>
    matchesSide(\`\${item.name} \${drafts[item.id].method} \${drafts[item.id].path} \${item.folder}\`),
  );
  const pastSends = history.filter(item =>
    matchesSide(\`\${item.draft.method} \${item.draft.path} \${item.response.status}\`),
  );

  const activeParams = draft.params.filter(item => item.isOn && item.key.trim() !== '').length;
  const activeHeaders = draft.headers.filter(item => item.isOn && item.key.trim() !== '').length;
  const snippet = snippetOf(draft, env, language);
  const canHaveBody = draft.method === 'POST' || draft.method === 'PATCH';

  const sidebar = (
    <div {...stylex.props(s.sidebar)}>
      <div {...stylex.props(s.sideTop)}>
        <SegmentedControl
          label="Sidebar"
          size="sm"
          layout="fill"
          value={sidebarTab}
          onChange={setSidebarTab}>
          <SegmentedControlItem value="collection" label="Collection" />
          <SegmentedControlItem value="history" label="History" />
        </SegmentedControl>
        <TextInput
          label={sidebarTab === 'collection' ? 'Search requests' : 'Search history'}
          isLabelHidden
          hasClear
          size="sm"
          width="100%"
          startIcon={SearchIcon}
          placeholder="Search"
          value={sideQuery}
          onChange={setSideQuery}
        />
      </div>
      <nav aria-label="Requests" {...stylex.props(s.sideList)}>
        {sidebarTab === 'collection'
          ? FOLDERS.map(folder => {
              const items = listed.filter(item => item.folder === folder);
              if (items.length === 0) return null;
              return (
                <div key={folder}>
                  <Heading level={2} xstyle={s.folder}>
                    {folder}
                  </Heading>
                  {items.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={item.id === requestId}
                      onClick={() => open(item.id)}
                      {...stylex.props(s.sideRow, item.id === requestId && s.sideRowOn)}>
                      <MethodTag method={drafts[item.id].method} />
                      <span {...stylex.props(s.ellipsis)}>{item.name}</span>
                      {isDirty(item.id) && (
                        <span
                          role="img"
                          aria-label="Not saved"
                          title="Not saved"
                          {...stylex.props(s.dirty)}
                        />
                      )}
                    </button>
                  ))}
                </div>
              );
            })
          : pastSends.map(item => (
              <button
                key={item.id}
                type="button"
                aria-current={item.id === shownId}
                onClick={() => restore(item)}
                {...stylex.props(s.sideRow, s.historyRow, item.id === shownId && s.sideRowOn)}>
                <MethodTag method={item.draft.method} />
                <span {...stylex.props(s.historyText)}>
                  <span {...stylex.props(s.historyPath, s.ellipsis)}>{item.draft.path}</span>
                  <span {...stylex.props(s.historyMeta)}>
                    <span {...stylex.props(item.response.status >= 400 && s.bad)}>
                      {item.response.status}
                    </span>
                    <span>{item.response.total} ms</span>
                    <span>{clock(item.at)}</span>
                  </span>
                </span>
              </button>
            ))}
        {(sidebarTab === 'collection' ? listed : pastSends).length === 0 && (
          <div {...stylex.props(s.sideNote)}>Nothing matches “{sideQuery.trim()}”.</div>
        )}
      </nav>
    </div>
  );

  return (
    <div
      {...stylex.props(s.page)}
      style={PALETTE}
      onKeyDown={event => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          requestSend();
        }
      }}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              {!isDocked && (
                <IconButton
                  label="Open requests"
                  variant="ghost"
                  icon={<Icon icon={PanelLeftIcon} size="sm" />}
                  onClick={() => setIsSideOpen(true)}
                />
              )}
              <ExplorerMark />
              <Heading level={1} xstyle={s.title}>
                Tideline API
              </Heading>
              <Selector
                label="Environment"
                isLabelHidden
                width={164}
                value={env}
                onChange={value => setEnv(value as EnvId)}
                options={(Object.keys(ENVIRONMENTS) as EnvId[]).map(id => ({
                  value: id,
                  label: ENVIRONMENTS[id].label,
                }))}
                renderValue={option => (
                  <span {...stylex.props(s.envOption)}>
                    <span
                      {...stylex.props(s.envDot)}
                      style={{backgroundColor: ENV_COLOR[option.value as EnvId]}}
                    />
                    {option.label}
                  </span>
                )}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={256}
              padding={0}
              isScrollable={false}
              label="Requests"
              role="complementary">
              {sidebar}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.nameRow)}>
                  <Heading level={2} xstyle={[s.name, s.ellipsis]}>
                    {request.name}
                  </Heading>
                  {isDirty(requestId) && (
                    <>
                      <IconButton
                        label="Revert to saved"
                        tooltip="Revert to saved"
                        size="sm"
                        variant="ghost"
                        icon={<Icon icon={Undo2Icon} size="sm" />}
                        onClick={() =>
                          setDrafts(current => ({...current, [requestId]: saved[requestId]}))
                        }
                      />
                      <Button
                        label="Save"
                        size="sm"
                        onClick={() => setSaved(current => ({...current, [requestId]: draft}))}
                      />
                    </>
                  )}
                </div>
                <form
                  {...stylex.props(s.bar)}
                  onSubmit={event => {
                    event.preventDefault();
                    requestSend();
                  }}>
                  <div {...stylex.props(s.address)}>
                    <span {...stylex.props(s.verbWrap)}>
                      <select
                        aria-label="Method"
                        value={draft.method}
                        onChange={event => edit({method: event.target.value as Method})}
                        {...stylex.props(s.verb)}
                        style={{color: METHOD_COLOR[draft.method]}}>
                        {METHODS.map(method => (
                          <option key={method} value={method}>
                            {method}
                          </option>
                        ))}
                      </select>
                      <span {...stylex.props(s.verbChevron)}>
                        <Icon icon={ChevronDownIcon} size="xsm" />
                      </span>
                    </span>
                    <span {...stylex.props(s.host)}>{ENVIRONMENTS[env].host}</span>
                    <input
                      aria-label="Path"
                      value={draft.path}
                      spellCheck={false}
                      autoCapitalize="off"
                      onChange={event => edit({path: event.target.value})}
                      {...stylex.props(s.path)}
                    />
                    <span {...stylex.props(s.addressEnd)}>
                      <CopyButton text={urlOf(draft, env)} label="Copy URL" />
                    </span>
                  </div>
                  <button type="submit" aria-busy={isSending} {...stylex.props(s.send)}>
                    <Icon icon={SendIcon} size="sm" />
                    {isSending ? 'Sending' : 'Send'}
                  </button>
                </form>
              </div>

              <div {...stylex.props(s.split)}>
                <section aria-label="Request" {...stylex.props(s.pane)}>
                  <div {...stylex.props(s.tabs)}>
                    <TabList
                      aria-label="Request"
                      size="sm"
                      value={editorTab}
                      onChange={setEditorTab}>
                      <Tab
                        value="params"
                        label="Params"
                        endContent={<span {...stylex.props(s.tabCount)}>{activeParams}</span>}
                      />
                      <Tab
                        value="headers"
                        label="Headers"
                        endContent={<span {...stylex.props(s.tabCount)}>{activeHeaders}</span>}
                      />
                      <Tab value="body" label="Body" />
                      <Tab value="code" label="Code" />
                    </TabList>
                  </div>
                  {editorTab === 'params' && (
                    <div {...stylex.props(s.scroll)}>
                      <PairEditor
                        key={requestId}
                        noun="parameter"
                        pairs={draft.params}
                        onChange={params => edit({params})}
                      />
                      <div {...stylex.props(s.preview)}>
                        {draft.path}
                        <span {...stylex.props(s.strong)}>{queryOf(draft)}</span>
                      </div>
                    </div>
                  )}
                  {editorTab === 'headers' && (
                    <div {...stylex.props(s.scroll)}>
                      <PairEditor
                        key={requestId}
                        noun="header"
                        pairs={draft.headers}
                        onChange={headers => edit({headers})}
                      />
                      <div {...stylex.props(s.preview)}>
                        {'{{api_key}}'} is{' '}
                        <span {...stylex.props(s.strong)}>{ENVIRONMENTS[env].key}</span> in{' '}
                        {ENVIRONMENTS[env].label.toLowerCase()}
                      </div>
                    </div>
                  )}
                  {editorTab === 'body' &&
                    (canHaveBody ? (
                      <BodyEditor value={draft.body} onChange={body => edit({body})} />
                    ) : (
                      <div {...stylex.props(s.note)}>
                        {draft.method} requests are sent without a body.
                      </div>
                    ))}
                  {editorTab === 'code' && (
                    <>
                      <div {...stylex.props(s.scroll)}>
                        <pre {...stylex.props(s.snippet)}>{snippet}</pre>
                      </div>
                      <div {...stylex.props(s.editorFoot)}>
                        <SegmentedControl
                          label="Language"
                          size="sm"
                          value={language}
                          onChange={value => setLanguage(value as Language)}>
                          <SegmentedControlItem value="curl" label="cURL" />
                          <SegmentedControlItem value="js" label="JavaScript" />
                          <SegmentedControlItem value="python" label="Python" />
                        </SegmentedControl>
                        <span style={{marginInlineStart: 'auto'}}>
                          <CopyButton text={snippet} label="Copy code" />
                        </span>
                      </div>
                    </>
                  )}
                </section>
                <section aria-label="Response" {...stylex.props(s.pane, s.paneEnd)}>
                  <ResponsePane
                    sent={shown}
                    sends={sends}
                    env={env}
                    isSending={isSending}
                    onRestore={restore}
                  />
                </section>
              </div>
            </div>
          </LayoutContent>
        }
      />
      <Drawer
        isOpen={isSideOpen && !isDocked}
        onOpenChange={setIsSideOpen}
        side="start"
        width={300}
        padding={0}
        label="Requests">
        {sidebar}
      </Drawer>
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={\`Send \${draft.method} to production?\`}
        description={\`This changes live data at \${ENVIRONMENTS.prod.host}\${draft.path}.\`}
        actionLabel="Send request"
        onAction={() => {
          setIsConfirming(false);
          send();
        }}
      />
    </div>
  );
}
`;export{e as default};