var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Certificate and Key Inventory — what expires next, and one click to rotate.
 *
 * Frame: LayoutHeader (mark, title) | main column (summary line, filters,
 * expiry horizon) | detail panel (LayoutPanel end, 380px).
 *
 * The horizon is table and timeline in one: every certificate or key is a row
 * whose bar runs from today to its expiry on a shared axis. The axis is a
 * square-root scale, so the next 30 days get as much room as the last six
 * months, and items past expiry sit in a zone to the left of today.
 *
 * Rotate starts a rollout in place: a replacement is issued, each deployment
 * picks it up in turn, and the old one is retired. The row, the detail panel,
 * and the summary all follow that one piece of state.
 *
 * Responsive contract:
 * - >=1140px: detail panel docked at the end edge.
 * - <1140px: the panel opens in a Drawer when a row is picked.
 * - <=680px: the bar moves under the name and the row button is dropped;
 *   rotation stays available in the drawer.
 *
 * Container policy: the horizon is one bordered panel with grouped rows.
 *
 * Fixture policy: today is Jul 1, 2026. Dates are day offsets from it, and
 * fingerprints come from an integer hash. No clocks, randomness, or network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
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
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  CopyIcon,
  RotateCwIcon,
  SearchIcon,
  SearchXIcon,
  Settings2Icon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'cert' | 'key';
type Status = 'expired' | 'soon' | 'healthy';

interface Asset {
  id: string;
  kind: Kind;
  name: string;
  issuer: string;
  algorithm: string;
  team: string;
  /** Days from Jul 1, 2026. Negative is the past. */
  issued: number;
  expires: number;
  isAuto: boolean;
  /** Why automatic renewal has not run, when it should have. */
  problem?: string;
  names: string[];
  hosts: string[];
  version: number;
}

interface Rollout {
  id: string;
  issuer: string;
  algorithm: string;
  /** 0 issuing, 1..n deploying to host n, n+1 retiring the old one. */
  step: number;
}

interface Issuer {
  name: string;
  days: number;
  root: string;
  intermediate: string;
  detail: string;
}

const CERT_ISSUERS: Issuer[] = [
  {
    name: 'Let’s Encrypt',
    days: 90,
    root: 'ISRG Root X2',
    intermediate: 'E8',
    detail: 'Free, renews by script',
  },
  {
    name: 'Amazon',
    days: 198,
    root: 'Amazon Root CA 3',
    intermediate: 'Amazon ECDSA 256 M04',
    detail: 'For AWS load balancers and CDN',
  },
  {
    name: 'DigiCert',
    days: 199,
    root: 'DigiCert Global Root G3',
    intermediate: 'DigiCert TLS ECC G3',
    detail: 'Company name is checked',
  },
  {
    name: 'Internal CA',
    days: 365,
    root: 'Tideline Root 2024',
    intermediate: 'Tideline Services 02',
    detail: 'Trusted inside the network only',
  },
];
const KEY_ISSUERS: Issuer[] = [
  {
    name: 'Key service',
    days: 180,
    root: 'Hardware module',
    intermediate: 'Key service',
    detail: 'Never leaves the hardware module',
  },
  {
    name: 'Secret store',
    days: 90,
    root: 'Secret store',
    intermediate: 'Service policy',
    detail: 'Read by services at start',
  },
];
const ISSUERS = [...CERT_ISSUERS, ...KEY_ISSUERS];
const issuerOf = (name: string) => ISSUERS.find(item => item.name === name) ?? ISSUERS[0];

const CERT_ALGORITHMS = ['ECDSA P-256', 'ECDSA P-384', 'RSA 3072'];
const KEY_ALGORITHMS = ['Ed25519', 'AES-256', 'HMAC-SHA256'];
const isWeak = (algorithm: string) => algorithm === 'RSA 1024' || algorithm === 'HMAC-SHA1';

const asset = (
  id: string,
  kind: Kind,
  name: string,
  issuer: string,
  algorithm: string,
  team: string,
  issued: number,
  expires: number,
  isAuto: boolean,
  hosts: string[],
  extra: Partial<Asset> = {},
): Asset => ({
  id,
  kind,
  name,
  issuer,
  algorithm,
  team,
  issued,
  expires,
  isAuto,
  hosts,
  names: kind === 'cert' ? [name] : [],
  version: 1,
  ...extra,
});

const INITIAL: Asset[] = [
  asset(
    'status',
    'cert',
    'status.tideline.dev',
    'Let’s Encrypt',
    'ECDSA P-256',
    'Reliability',
    -94,
    -4,
    true,
    ['Status page', 'CDN, all regions'],
    {
      problem: 'The DNS check has failed since June 1.',
    },
  ),
  asset(
    'sftp',
    'key',
    'Partner SFTP host key',
    'Secret store',
    'RSA 1024',
    'Payments',
    -371,
    -11,
    false,
    ['sftp-1', 'sftp-2'],
  ),
  asset(
    'api',
    'cert',
    'api.tideline.dev',
    'DigiCert',
    'ECDSA P-256',
    'Edge',
    -190,
    8,
    false,
    ['Load balancer, Virginia', 'Load balancer, Ireland', 'Load balancer, Mumbai', 'API gateway'],
    {
      names: ['api.tideline.dev', 'api.eu.tideline.dev', 'uploads.tideline.dev'],
    },
  ),
  asset(
    'webhook',
    'key',
    'Webhook signing key',
    'Secret store',
    'HMAC-SHA1',
    'Payments',
    -76,
    14,
    false,
    ['webhook-sender', 'billing-worker', 'replay-tool'],
  ),
  asset(
    'checkout',
    'cert',
    'pay.tideline.dev',
    'DigiCert',
    'ECDSA P-384',
    'Payments',
    -178,
    21,
    false,
    ['Load balancer, Virginia', 'Load balancer, Ireland', 'Checkout web'],
    {
      names: ['pay.tideline.dev', 'js.tideline.dev'],
    },
  ),
  asset(
    'grafana',
    'cert',
    'metrics.corp.tideline.dev',
    'Internal CA',
    'RSA 3072',
    'Reliability',
    -338,
    27,
    true,
    ['Metrics web', 'Alert manager'],
    {
      problem: 'Renewal has waited for approval since June 28.',
    },
  ),
  asset(
    'docs',
    'cert',
    'docs.tideline.dev',
    'Let’s Encrypt',
    'ECDSA P-256',
    'Edge',
    -45,
    45,
    true,
    ['CDN, all regions'],
  ),
  asset(
    'session',
    'key',
    'Session token key',
    'Key service',
    'Ed25519',
    'Identity',
    -122,
    58,
    true,
    ['auth-api', 'auth-worker', 'admin-web'],
  ),
  asset(
    'www',
    'cert',
    'www.tideline.dev',
    'Let’s Encrypt',
    'ECDSA P-256',
    'Edge',
    -17,
    73,
    true,
    ['CDN, all regions', 'Marketing web'],
    {
      names: ['www.tideline.dev', 'tideline.dev'],
    },
  ),
  asset(
    'login',
    'cert',
    'login.tideline.dev',
    'Amazon',
    'ECDSA P-256',
    'Identity',
    -103,
    95,
    true,
    ['Load balancer, Virginia', 'Load balancer, Ireland'],
  ),
  asset(
    'backup',
    'key',
    'Backup encryption key',
    'Key service',
    'AES-256',
    'Data',
    -63,
    117,
    true,
    ['backup-runner', 'restore-runner'],
  ),
  asset('assets', 'cert', 'assets.tideline.dev', 'Amazon', 'ECDSA P-256', 'Edge', -52, 146, true, [
    'CDN, all regions',
  ]),
  asset(
    'deploy',
    'key',
    'Release signing key',
    'Key service',
    'Ed25519',
    'Reliability',
    -9,
    171,
    true,
    ['build-runner', 'package-registry'],
  ),
  asset(
    'mesh',
    'cert',
    'Service mesh, production',
    'Internal CA',
    'ECDSA P-256',
    'Reliability',
    -158,
    207,
    true,
    ['Cluster, Virginia', 'Cluster, Ireland', 'Cluster, Mumbai'],
    {
      names: ['*.svc.prod.tideline'],
    },
  ),
  asset(
    'ledger',
    'cert',
    'ledger.corp.tideline.dev',
    'Internal CA',
    'ECDSA P-384',
    'Payments',
    -91,
    274,
    true,
    ['ledger-api', 'ledger-reports'],
  ),
  asset(
    'lake',
    'cert',
    'lake.corp.tideline.dev',
    'Internal CA',
    'ECDSA P-256',
    'Data',
    -24,
    341,
    true,
    ['Warehouse gateway', 'Import workers'],
  ),
];
const TEAMS = ['Edge', 'Payments', 'Identity', 'Data', 'Reliability'];

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

function fingerprintOf(item: Asset): string {
  const seed = [...item.id].reduce((acc, letter) => acc * 31 + letter.charCodeAt(0), item.version);
  return Array.from({length: 4}, (_, index) =>
    hash(seed + index * 101)
      .toString(16)
      .padStart(8, '0'),
  )
    .join('')
    .toUpperCase()
    .replace(/(.{2})(?=.)/g, '$1:');
}

// ============= DATES =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dateOf(offset: number): string {
  const date = new Date(Date.UTC(2026, 6, 1 + offset));
  const year = date.getUTCFullYear();
  return \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\${year === 2026 ? '' : \`, \${year}\`}\`;
}

const statusOf = (item: Asset): Status =>
  item.expires < 0 ? 'expired' : item.expires <= 30 ? 'soon' : 'healthy';

const days = (count: number) => \`\${count} day\${count === 1 ? '' : 's'}\`;

/** Automatic renewal runs 30 days before expiry. */
const RENEW_LEAD = 30;

// ============= HORIZON SCALE =============

const PAST_SHARE = 9;
const HORIZON = 365;
const TICKS = [
  {at: 7, label: '7 days'},
  {at: 30, label: '30 days'},
  {at: 90, label: '3 months'},
  {at: 180, label: '6 months'},
  {at: 365, label: '1 year'},
];

/** Percent across the horizon: a fixed past zone, then a square-root scale. */
function position(offset: number): number {
  if (offset < 0) return PAST_SHARE * (1 - Math.min(1, Math.sqrt(-offset / 20)) * 0.85);
  return PAST_SHARE + Math.sqrt(Math.min(1, offset / HORIZON)) * (99 - PAST_SHARE);
}

// ============= STYLES =============

const PALETTE = {
  '--ck-brand': 'light-dark(#8E2C74, #EFA0D4)',
  '--ck-brand-ink': 'light-dark(#FFFFFF, #33082A)',
  '--ck-healthy': 'light-dark(#DDB9D3, #6B3F5F)',
  '--ck-healthy-end': 'light-dark(#8E2C74, #EFA0D4)',
  '--ck-soon': 'light-dark(#F3C56B, #8A6320)',
  '--ck-soon-end': 'light-dark(#C27A00, #F2BC55)',
  '--ck-soon-text': 'light-dark(#8A5300, #F2BC55)',
  '--ck-expired': 'light-dark(#D3203B, #FF6B7D)',
  '--ck-expired-text': 'light-dark(#B5152E, #FF8C9A)',
  '--ck-expired-zone': 'light-dark(rgba(211, 32, 59, 0.07), rgba(255, 107, 125, 0.12))',
  '--ck-good': 'light-dark(#1F9D5B, #55C389)',
  '--ck-quiet': 'light-dark(rgba(5, 54, 89, 0.08), rgba(242, 244, 246, 0.1))',
} as CSSProperties;

const PHONE = '@media (max-width: 680px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const MONO = 'var(--font-family-code)';

const pulse = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.3},
  '100%': {opacity: 1},
});

const ROW_COLUMNS = '24px minmax(180px, 252px) minmax(0, 1fr) 76px 96px';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  today: {fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1200,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },
  lead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    minHeight: 36,
  },
  leadText: {
    fontSize: {default: 24, [PHONE]: 21},
    lineHeight: {default: '32px', [PHONE]: '28px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  toolbar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  search: {
    flexGrow: 1,
    flexBasis: {default: 180, [PHONE]: 150},
    minWidth: 0,
    order: {default: 0, [PHONE]: 1},
  },
  teamFilter: {order: {default: 0, [PHONE]: 2}},

  // ---- horizon ----
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  axis: {
    display: 'grid',
    gridTemplateColumns: {default: ROW_COLUMNS, [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-3)',
    alignItems: 'end',
    height: 40,
    paddingInline: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-4)'},
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  axisTrack: {
    position: 'relative',
    height: 24,
    gridColumn: {default: 3, [PHONE]: 1},
    fontVariantNumeric: 'tabular-nums',
  },
  axisLabel: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  axisLast: {transform: 'translateX(-100%)'},
  axisMinor: {display: {default: 'inline', [PHONE]: 'none'}},
  group: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 36,
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  groupTitle: {fontSize: 13, lineHeight: '20px', fontWeight: 600},
  groupEnd: {marginInlineStart: 'auto'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: ROW_COLUMNS, [PHONE]: '24px minmax(0, 1fr) auto'},
    gridTemplateRows: {default: '52px', [PHONE]: '44px 16px'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    paddingBlockEnd: {default: 0, [PHONE]: 'var(--spacing-3)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  rowOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    boxShadow: 'inset 2px 0 0 var(--ck-brand)',
  },
  // One real button per row; its ::after stretches the target over the row.
  rowButton: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    width: '100%',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      outline: 'none',
    },
    ':focus-visible::after': {outline: FOCUS, outlineOffset: -2},
  },
  rowName: {fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--color-text-primary)'},
  weak: {color: 'var(--ck-expired-text)', fontWeight: 600},
  track: {
    position: 'relative',
    alignSelf: 'stretch',
    gridColumn: {default: 3, [PHONE]: '1 / -1'},
    gridRow: {default: 1, [PHONE]: 2},
  },
  zone: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    width: \`\${PAST_SHARE}%\`,
    backgroundColor: 'var(--ck-expired-zone)',
  },
  gridLine: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)'},
  todayLine: {
    position: 'absolute',
    insetBlock: 0,
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-text-primary)',
  },
  bar: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 5px)',
    height: 10,
    minWidth: 6,
    borderStartEndRadius: 5,
    borderEndEndRadius: 5,
    borderInlineEndWidth: 4,
    borderInlineEndStyle: 'solid',
    boxSizing: 'border-box',
    transitionProperty: 'width, background-color, border-color',
    transitionDuration: {default: 'var(--duration-slow)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  barHealthy: {backgroundColor: 'var(--ck-healthy)', borderInlineEndColor: 'var(--ck-healthy-end)'},
  barSoon: {backgroundColor: 'var(--ck-soon)', borderInlineEndColor: 'var(--ck-soon-end)'},
  barExpired: {
    borderInlineEndWidth: 0,
    borderInlineStartWidth: 4,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--ck-expired)',
    borderRadius: 0,
    borderStartStartRadius: 5,
    borderEndStartRadius: 5,
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--ck-expired) 0 2px, transparent 2px 5px)',
  },
  renewTick: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 4px)',
    width: 8,
    height: 8,
    marginInlineStart: -4,
    boxSizing: 'border-box',
    borderRadius: 4,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--ck-healthy-end)',
    backgroundColor: 'var(--color-background-card)',
  },
  left: {
    textAlign: 'end',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-primary)',
    gridColumn: {default: 4, [PHONE]: 3},
    gridRow: 1,
  },
  leftSoon: {color: 'var(--ck-soon-text)', fontWeight: 600},
  leftExpired: {color: 'var(--ck-expired-text)', fontWeight: 600},
  // Above the stretched row target.
  rowAction: {
    position: 'relative',
    zIndex: 1,
    display: {default: 'flex', [PHONE]: 'none'},
    justifyContent: 'flex-end',
  },
  auto: {fontSize: 12, whiteSpace: 'nowrap'},
  progress: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 5px)',
    display: 'flex',
    gap: 3,
    height: 10,
  },
  progressPart: {flexGrow: 1, borderRadius: 3, backgroundColor: 'var(--ck-quiet)'},
  progressDone: {backgroundColor: 'var(--ck-good)'},
  progressNow: {
    backgroundColor: 'var(--ck-good)',
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '0.8s',
    animationIterationCount: 'infinite',
  },
  empty: {
    padding: 'var(--spacing-8)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  key: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-1)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  keyTick: {position: 'static', marginInlineStart: 0},

  // ---- detail ----
  detail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  detailBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-6)',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: 'var(--spacing-5)',
  },
  detailTop: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 28},
  detailKind: {fontSize: 13, color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  detailName: {
    fontSize: 18,
    lineHeight: '24px',
    marginBlockStart: 'var(--spacing-3)',
    overflowWrap: 'anywhere',
  },
  detailStatus: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  life: {
    position: 'relative',
    height: 12,
    borderRadius: 6,
    marginBlockStart: 'var(--spacing-4)',
    backgroundColor: 'var(--ck-quiet)',
  },
  lifeUsed: {
    height: '100%',
    borderStartStartRadius: 6,
    borderEndStartRadius: 6,
    backgroundColor: 'var(--ck-healthy)',
  },
  lifeSoon: {backgroundColor: 'var(--ck-soon)'},
  lifeExpired: {backgroundColor: 'var(--ck-expired)', borderRadius: 6},
  lifeNow: {
    position: 'absolute',
    insetBlock: -4,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-primary)',
  },
  lifeEnds: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  problem: {
    display: 'grid',
    gridTemplateColumns: '3px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-4)',
    fontSize: 13,
    lineHeight: '20px',
  },
  problemBar: {borderRadius: 2, backgroundColor: 'var(--ck-soon-end)'},
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontSize: 14, lineHeight: '20px'},

  // ---- chain ----
  chain: {display: 'flex', flexDirection: 'column'},
  link: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 36,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  linkLine: {
    position: 'absolute',
    insetInlineStart: 9,
    insetBlockStart: 26,
    width: 2,
    height: 20,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  linkNode: {
    width: 16,
    height: 16,
    marginInlineStart: 2,
    boxSizing: 'border-box',
    borderRadius: 5,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-card)',
  },
  linkLeaf: {borderColor: 'var(--ck-brand)', backgroundColor: 'var(--ck-brand)'},

  host: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    fontSize: 13,
    color: 'var(--color-text-primary)',
  },
  hostDot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0, backgroundColor: 'var(--ck-good)'},
  hostOld: {backgroundColor: 'var(--color-border-emphasized)'},
  hostBad: {backgroundColor: 'var(--ck-expired)'},
  hostState: {marginInlineStart: 'auto', fontSize: 12, color: 'var(--color-text-secondary)'},
  facts: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: 'var(--spacing-4)',
    margin: 0,
    fontSize: 13,
    lineHeight: '28px',
    color: 'var(--color-text-secondary)',
  },
  factValue: {
    margin: 0,
    textAlign: 'end',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  finger: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: '18px',
    overflowWrap: 'anywhere',
    color: 'var(--color-text-secondary)',
  },
  actions: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-5)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  rolling: {fontSize: 14, lineHeight: '32px', fontWeight: 600},

  // ---- rotate dialog ----
  form: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  options: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  option: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  optionOn: {
    borderColor: 'var(--ck-brand)',
    boxShadow: 'inset 0 0 0 1px var(--ck-brand)',
  },
  radio: {
    width: 18,
    height: 18,
    boxSizing: 'border-box',
    borderRadius: 9,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  radioOn: {borderWidth: 5.5, borderColor: 'var(--ck-brand)'},
  compare: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  compareTrack: {position: 'relative', height: 20},
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

const BAR_STYLE = {healthy: s.barHealthy, soon: s.barSoon, expired: s.barExpired};
const LEFT_STYLE = {healthy: null, soon: s.leftSoon, expired: s.leftExpired};

// ============= GLYPHS =============

function RingMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--ck-brand)" />
      <g fill="none" stroke="var(--ck-brand-ink)" strokeWidth="2" strokeLinecap="round">
        <circle cx="11.5" cy="11.5" r="4.5" />
        <path d="M14.8 14.8L21 21M18 18l2-2" />
      </g>
    </svg>
  );
}

function KindGlyph({kind}: {kind: Kind}) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      role="img"
      aria-label={kind === 'cert' ? 'Certificate' : 'Key'}>
      <rect width="24" height="24" rx="7" fill="var(--ck-quiet)" />
      <g
        fill="none"
        stroke="var(--color-text-secondary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round">
        {kind === 'cert' ? (
          <>
            <path d="M10.5 15.5h-4v-9h11v4" />
            <path d="M9 9.5h5" />
            <circle cx="15" cy="14" r="2.4" />
            <path d="M13.6 16.2V19l1.4-.9 1.4.9v-2.8" />
          </>
        ) : (
          <>
            <circle cx="9" cy="15" r="2.7" />
            <path d="M11 13l6-6M14.6 9.4l1.9 1.9" />
          </>
        )}
      </g>
    </svg>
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

// ============= HORIZON =============

function HorizonGrid() {
  return (
    <>
      <span {...stylex.props(s.zone)} />
      {TICKS.map(tick => (
        <span
          key={tick.at}
          {...stylex.props(s.gridLine)}
          style={{insetInlineStart: \`\${position(tick.at)}%\`}}
        />
      ))}
    </>
  );
}

function HorizonBar({expires, isAuto}: {expires: number; isAuto: boolean}) {
  const status = expires < 0 ? 'expired' : expires <= 30 ? 'soon' : 'healthy';
  const end = position(expires);
  const isPast = expires < 0;
  return (
    <>
      <span
        {...stylex.props(s.bar, BAR_STYLE[status])}
        style={{
          insetInlineStart: \`\${isPast ? end : PAST_SHARE}%\`,
          width: \`\${Math.abs(end - PAST_SHARE)}%\`,
        }}
      />
      {isAuto && expires > RENEW_LEAD && (
        <span
          {...stylex.props(s.renewTick)}
          style={{insetInlineStart: \`\${position(expires - RENEW_LEAD)}%\`}}
        />
      )}
      <span {...stylex.props(s.todayLine)} style={{insetInlineStart: \`\${PAST_SHARE}%\`}} />
    </>
  );
}

function rolloutText(rollout: Rollout, item: Asset): string {
  if (rollout.step === 0) return 'Issuing';
  if (rollout.step > item.hosts.length) return 'Retiring old';
  return \`\${rollout.step} of \${item.hosts.length}\`;
}

function AssetRow({
  item,
  rollout,
  isPicked,
  onPick,
  onRotate,
}: {
  item: Asset;
  rollout: Rollout | undefined;
  isPicked: boolean;
  onPick: () => void;
  onRotate: () => void;
}) {
  const status = statusOf(item);
  return (
    <div {...stylex.props(s.row, isPicked && s.rowOn)}>
      <KindGlyph kind={item.kind} />
      <button type="button" aria-current={isPicked} onClick={onPick} {...stylex.props(s.rowButton)}>
        <span {...stylex.props(s.rowName, s.ellipsis)}>{item.name}</span>
        <span {...stylex.props(s.ellipsis)}>
          {item.issuer},{' '}
          <span {...stylex.props(isWeak(item.algorithm) && s.weak)}>
            {item.algorithm}
            {isWeak(item.algorithm) && ' is weak'}
          </span>
        </span>
      </button>
      <span aria-hidden="true" {...stylex.props(s.track)}>
        <HorizonGrid />
        {rollout == null ? (
          <HorizonBar expires={item.expires} isAuto={item.isAuto} />
        ) : (
          <>
            <span {...stylex.props(s.todayLine)} style={{insetInlineStart: \`\${PAST_SHARE}%\`}} />
            <span
              {...stylex.props(s.progress)}
              style={{insetInlineStart: \`\${PAST_SHARE + 1}%\`, insetInlineEnd: '1%'}}>
              {['issue', ...item.hosts, 'retire'].map((name, index) => (
                <span
                  key={name}
                  {...stylex.props(
                    s.progressPart,
                    index < rollout.step && s.progressDone,
                    index === rollout.step && s.progressNow,
                  )}
                />
              ))}
            </span>
          </>
        )}
      </span>
      <span {...stylex.props(s.left, rollout == null && LEFT_STYLE[status])}>
        {rollout != null
          ? rolloutText(rollout, item)
          : item.expires < 0
            ? \`\${days(-item.expires)} ago\`
            : item.expires === 0
              ? 'Today'
              : days(item.expires)}
      </span>
      <span {...stylex.props(s.rowAction)}>
        {rollout != null ? (
          <span {...stylex.props(s.auto)}>Rotating</span>
        ) : status !== 'healthy' ? (
          <Button
            label="Rotate"
            size="sm"
            icon={<Icon icon={RotateCwIcon} size="sm" />}
            onClick={onRotate}
          />
        ) : (
          <span {...stylex.props(s.auto)}>
            {item.isAuto ? \`Renews \${dateOf(item.expires - RENEW_LEAD).split(',')[0]}\` : 'By hand'}
          </span>
        )}
      </span>
    </div>
  );
}

// ============= DETAIL PANEL =============

interface DetailProps {
  item: Asset;
  rollout: Rollout | undefined;
  onAuto: (isAuto: boolean) => void;
  onRotate: () => void;
  onConfigure: () => void;
  onClose?: () => void;
}

function Detail({item, rollout, onAuto, onRotate, onConfigure, onClose}: DetailProps) {
  const status = statusOf(item);
  const issuer = issuerOf(item.issuer);
  const length = item.expires - item.issued;
  const used = Math.min(100, Math.max(0, (-item.issued / length) * 100));
  const fingerprint = fingerprintOf(item);
  const chain: {name: string; role: string}[] = [
    {name: issuer.root, role: item.kind === 'cert' ? 'Root' : 'Source'},
    {name: issuer.intermediate, role: item.kind === 'cert' ? 'Intermediate' : 'Access'},
    {name: item.name, role: 'This one'},
  ];

  return (
    <div {...stylex.props(s.detail)}>
      <div {...stylex.props(s.detailBody)}>
        <section>
          <div {...stylex.props(s.detailTop)}>
            <KindGlyph kind={item.kind} />
            <span {...stylex.props(s.detailKind)}>
              {item.kind === 'cert' ? 'Certificate' : 'Key'}, {item.team}
            </span>
            {onClose != null && (
              <IconButton
                label="Close"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={onClose}
              />
            )}
          </div>
          <Heading level={2} xstyle={s.detailName}>
            {item.name}
          </Heading>
          <div {...stylex.props(s.detailStatus)}>
            {item.expires < 0 ? 'Expired ' : 'Expires in '}
            <span {...stylex.props(s.strong, LEFT_STYLE[status])}>
              {item.expires < 0 ? \`\${days(-item.expires)} ago\` : days(item.expires)}
            </span>
          </div>
          <div {...stylex.props(s.life)}>
            <div
              {...stylex.props(
                s.lifeUsed,
                status === 'soon' && s.lifeSoon,
                status === 'expired' && s.lifeExpired,
              )}
              style={{width: \`\${used}%\`}}
            />
            {status !== 'expired' && (
              <span {...stylex.props(s.lifeNow)} style={{insetInlineStart: \`\${used}%\`}} />
            )}
          </div>
          <div {...stylex.props(s.lifeEnds)}>
            <span>Issued {dateOf(item.issued)}</span>
            <span>
              {item.expires < 0 ? 'Expired' : 'Expires'} {dateOf(item.expires)}
            </span>
          </div>
          {item.problem != null && (
            <div {...stylex.props(s.problem)}>
              <span {...stylex.props(s.problemBar)} />
              <span>{item.problem} Rotate it by hand to stay covered.</span>
            </div>
          )}
        </section>

        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              In use on
            </Heading>
            <span>
              {rollout == null
                ? \`\${item.hosts.length} place\${item.hosts.length === 1 ? '' : 's'}\`
                : \`\${Math.min(item.hosts.length, Math.max(0, rollout.step - 1))} of \${item.hosts.length} updated\`}
            </span>
          </div>
          <div>
            {item.hosts.map((host, index) => {
              const isUpdated = rollout != null && rollout.step > index + 1;
              const isNow = rollout != null && rollout.step === index + 1;
              return (
                <div key={host} {...stylex.props(s.host)}>
                  <span
                    {...stylex.props(
                      s.hostDot,
                      rollout != null && !isUpdated && !isNow && s.hostOld,
                      isNow && s.progressNow,
                      rollout == null && status === 'expired' && s.hostBad,
                    )}
                  />
                  <span {...stylex.props(s.ellipsis)}>{host}</span>
                  <span {...stylex.props(s.hostState)}>
                    {rollout == null
                      ? status === 'expired'
                        ? 'Failing'
                        : ''
                      : isUpdated
                        ? 'New'
                        : isNow
                          ? 'Updating'
                          : 'Old'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section {...stylex.props(s.section)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            {item.kind === 'cert' ? 'Chain of trust' : 'Where it lives'}
          </Heading>
          <div {...stylex.props(s.chain)}>
            {chain.map((node, index) => (
              <div key={node.role} {...stylex.props(s.link)}>
                <span {...stylex.props(s.linkNode, index === 2 && s.linkLeaf)} />
                {index < 2 && <span {...stylex.props(s.linkLine)} />}
                <span {...stylex.props(s.ellipsis, index === 2 && s.strong)}>{node.name}</span>
                <span>{node.role}</span>
              </div>
            ))}
          </div>
        </section>

        <section {...stylex.props(s.section)}>
          <Switch
            label="Renew automatically"
            labelPosition="start"
            labelSpacing="spread"
            width="100%"
            value={item.isAuto}
            onChange={onAuto}
          />
          <dl {...stylex.props(s.facts)}>
            <dt>Algorithm</dt>
            <dd {...stylex.props(s.factValue, isWeak(item.algorithm) && s.weak)}>
              {item.algorithm}
              {isWeak(item.algorithm) && ', weak'}
            </dd>
            <dt>Issued by</dt>
            <dd {...stylex.props(s.factValue)}>{item.issuer}</dd>
            {item.names.length > 0 && (
              <>
                <dt>Covers</dt>
                <dd {...stylex.props(s.factValue)}>
                  {item.names.map(name => (
                    <div key={name}>{name}</div>
                  ))}
                </dd>
              </>
            )}
          </dl>
          <div {...stylex.props(s.finger)}>
            <span>
              {fingerprint.slice(0, 24)}
              <wbr />
              {fingerprint.slice(24)}
            </span>
            <CopyButton text={fingerprint} label="Copy fingerprint" />
          </div>
        </section>
      </div>
      <div {...stylex.props(s.actions)}>
        {rollout != null ? (
          <span role="status" {...stylex.props(s.rolling)}>
            {rollout.step === 0
              ? 'Issuing a replacement'
              : rollout.step > item.hosts.length
                ? 'Retiring the old one'
                : \`Updating \${item.hosts[rollout.step - 1]}\`}
          </span>
        ) : (
          <>
            <Button
              label="Rotate now"
              variant="primary"
              width="100%"
              icon={<Icon icon={RotateCwIcon} size="sm" />}
              onClick={onRotate}
            />
            <IconButton
              label="Rotate with other settings"
              tooltip="Rotate with other settings"
              icon={<Icon icon={Settings2Icon} size="sm" />}
              onClick={onConfigure}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ============= ROTATE DIALOG =============

/** A weak algorithm is never carried into the replacement. */
function strongAlgorithm(item: Asset): string {
  if (!isWeak(item.algorithm)) return item.algorithm;
  return item.algorithm.startsWith('HMAC') ? 'HMAC-SHA256' : 'Ed25519';
}

function RotateForm({
  item,
  onCancel,
  onRotate,
}: {
  item: Asset;
  onCancel: () => void;
  onRotate: (issuer: string, algorithm: string) => void;
}) {
  const issuers = item.kind === 'cert' ? CERT_ISSUERS : KEY_ISSUERS;
  const algorithms = item.kind === 'cert' ? CERT_ALGORITHMS : KEY_ALGORITHMS;
  const [issuer, setIssuer] = useState(item.issuer);
  const [algorithm, setAlgorithm] = useState(strongAlgorithm(item));
  const next = issuerOf(issuer);
  const bars: [string, number, ReactNode][] = [
    ['Now', item.expires, item.expires < 0 ? 'Expired' : dateOf(item.expires)],
    ['After', next.days, dateOf(next.days)],
  ];
  return (
    <div {...stylex.props(s.form)}>
      <div role="radiogroup" aria-label="Issued by" {...stylex.props(s.options)}>
        {issuers.map(option => {
          const isOn = option.name === issuer;
          return (
            <button
              key={option.name}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => setIssuer(option.name)}
              {...stylex.props(s.option, isOn && s.optionOn)}>
              <span {...stylex.props(s.radio, isOn && s.radioOn)} />
              <span>
                <span {...stylex.props(s.strong)}>{option.name}</span>
                <br />
                {option.detail}
              </span>
              <span>{days(option.days)}</span>
            </button>
          );
        })}
      </div>
      <Selector
        label="Algorithm"
        width="100%"
        options={algorithms.map(value => ({value, label: value}))}
        value={algorithm}
        onChange={setAlgorithm}
      />
      <div {...stylex.props(s.compare)}>
        {bars.map(([label, expires, text]) => (
          <CompareRow key={label} label={label} expires={expires} text={text} />
        ))}
      </div>
      <div {...stylex.props(s.formActions)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label="Rotate now" variant="primary" onClick={() => onRotate(issuer, algorithm)} />
      </div>
    </div>
  );
}

function CompareRow({label, expires, text}: {label: string; expires: number; text: ReactNode}) {
  return (
    <>
      <span>{label}</span>
      <span aria-hidden="true" {...stylex.props(s.compareTrack)}>
        <HorizonGrid />
        <HorizonBar expires={expires} isAuto={false} />
      </span>
      <span {...stylex.props(s.strong)}>{text}</span>
    </>
  );
}

// ============= PAGE =============

const GROUPS: {id: string; title: string; has: (item: Asset) => boolean}[] = [
  {id: 'expired', title: 'Expired', has: item => item.expires < 0},
  {id: 'soon', title: 'Within 30 days', has: item => item.expires >= 0 && item.expires <= 30},
  {id: 'quarter', title: 'Within 3 months', has: item => item.expires > 30 && item.expires <= 90},
  {id: 'later', title: 'Later', has: item => item.expires > 90},
];

const SHOW_OPTIONS = [
  {value: 'all', label: 'Any state'},
  {value: 'due', label: 'Due now'},
  {value: 'manual', label: 'Renewed by hand'},
  {value: 'weak', label: 'Weak algorithm'},
];
const TEAM_OPTIONS = [
  {value: 'all', label: 'All teams'},
  ...TEAMS.map(value => ({value, label: value})),
];

function headline(expired: number, soon: number): string {
  if (expired === 0 && soon === 0) return 'Nothing expires in the next 30 days';
  const first = expired === 0 ? '' : \`\${expired} \${expired === 1 ? 'has' : 'have'} expired\`;
  const second = soon === 0 ? '' : \`\${soon} \${soon === 1 ? 'expires' : 'expire'} within 30 days\`;
  return first !== '' && second !== '' ? \`\${first} and \${second}\` : first || second;
}

function Inventory() {
  const isDocked = useMediaQuery('(min-width: 1140px)', true);
  const toast = useToast();

  const [assets, setAssets] = useState(INITIAL);
  const [rollouts, setRollouts] = useState<Rollout[]>([]);
  const [kind, setKind] = useState('all');
  const [team, setTeam] = useState('all');
  const [show, setShow] = useState('all');
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState('api');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [configuring, setConfiguring] = useState<string | null>(null);
  /** What each rollout replaced, kept until the whole batch is done. */
  const replaced = useRef<Asset[]>([]);

  // Each tick moves every rollout one step; finished ones swap in the
  // replacement, and the last one to finish offers an undo for the batch.
  useEffect(() => {
    if (rollouts.length === 0) return;
    const timer = setTimeout(() => {
      const isDone = (rollout: Rollout) => {
        const item = assets.find(entry => entry.id === rollout.id);
        return item == null || rollout.step > item.hosts.length;
      };
      const finished = rollouts.filter(isDone);
      setRollouts(current =>
        current
          .filter(entry => !finished.some(done => done.id === entry.id))
          .map(entry => ({...entry, step: entry.step + 1})),
      );
      if (finished.length === 0) return;
      replaced.current.push(...assets.filter(item => finished.some(done => done.id === item.id)));
      setAssets(current =>
        current.map(item => {
          const rollout = finished.find(done => done.id === item.id);
          if (rollout == null) return item;
          return {
            ...item,
            issuer: rollout.issuer,
            algorithm: rollout.algorithm,
            issued: 0,
            expires: issuerOf(rollout.issuer).days,
            problem: undefined,
            version: item.version + 1,
          };
        }),
      );
      // A bulk rotation reports once, when its last rollout lands.
      if (finished.length < rollouts.length) return;
      const before = replaced.current;
      replaced.current = [];
      const dismiss = toast({
        body:
          before.length === 1
            ? \`\${before[0].name} is good until \${dateOf(issuerOf(finished[0].issuer).days)}\`
            : \`\${before.length} replaced in \${new Set(before.flatMap(item => item.hosts)).size} places\`,
        isAutoHide: true,
        endContent: (
          <Button
            label="Undo"
            size="sm"
            variant="ghost"
            onClick={() => {
              setAssets(current =>
                current.map(item => before.find(old => old.id === item.id) ?? item),
              );
              dismiss();
            }}
          />
        ),
      });
    }, 620);
    return () => clearTimeout(timer);
  }, [rollouts, assets, toast]);

  const visible = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    return assets
      .filter(item => {
        if (kind !== 'all' && item.kind !== kind) return false;
        if (team !== 'all' && item.team !== team) return false;
        if (show === 'due' && statusOf(item) === 'healthy') return false;
        if (show === 'manual' && item.isAuto) return false;
        if (show === 'weak' && !isWeak(item.algorithm)) return false;
        const text =
          \`\${item.name} \${item.names.join(' ')} \${item.issuer} \${item.algorithm} \${item.team} \${item.hosts.join(' ')}\`.toLowerCase();
        return words.every(word => text.includes(word));
      })
      .sort((a, b) => a.expires - b.expires);
  }, [assets, kind, team, show, query]);

  const expired = assets.filter(item => statusOf(item) === 'expired').length;
  const soon = assets.filter(item => statusOf(item) === 'soon').length;
  const due = visible.filter(
    item => statusOf(item) !== 'healthy' && !rollouts.some(entry => entry.id === item.id),
  );
  const picked = assets.find(item => item.id === pickedId) ?? assets[0];
  const configured = assets.find(item => item.id === configuring);

  const rotate = (items: Asset[], issuer?: string, algorithm?: string) =>
    setRollouts(current => [
      ...current.filter(entry => !items.some(item => item.id === entry.id)),
      ...items.map(item => ({
        id: item.id,
        issuer: issuer ?? item.issuer,
        algorithm: algorithm ?? strongAlgorithm(item),
        step: 0,
      })),
    ]);
  const reset = () => {
    setKind('all');
    setTeam('all');
    setShow('all');
    setQuery('');
  };

  const detail = (onClose?: () => void) => (
    <Detail
      key={picked.id}
      item={picked}
      rollout={rollouts.find(entry => entry.id === picked.id)}
      onAuto={isAuto =>
        setAssets(current =>
          current.map(item => (item.id === picked.id ? {...item, isAuto} : item)),
        )
      }
      onRotate={() => rotate([picked])}
      onConfigure={() => setConfiguring(picked.id)}
      onClose={onClose}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <RingMark />
              <Heading level={1} xstyle={s.title}>
                Certificates and keys
              </Heading>
              <span {...stylex.props(s.today)}>Jul 1, 2026</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.lead)}>
                <Heading level={2} xstyle={s.leadText}>
                  {headline(expired, soon)}
                </Heading>
                {due.length > 1 && (
                  <Button
                    label={\`Rotate all \${due.length}\`}
                    variant="primary"
                    icon={<Icon icon={RotateCwIcon} size="sm" />}
                    onClick={() => rotate(due)}
                  />
                )}
              </div>

              <div {...stylex.props(s.toolbar)}>
                <SegmentedControl label="Kind" size="sm" value={kind} onChange={setKind}>
                  <SegmentedControlItem value="all" label="All" />
                  <SegmentedControlItem value="cert" label="Certificates" />
                  <SegmentedControlItem value="key" label="Keys" />
                </SegmentedControl>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search"
                    isLabelHidden
                    hasClear
                    size="sm"
                    width="100%"
                    startIcon={SearchIcon}
                    placeholder="Search names and places"
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                <Selector
                  label="State"
                  isLabelHidden
                  size="sm"
                  options={SHOW_OPTIONS}
                  value={show}
                  onChange={setShow}
                />
                <div {...stylex.props(s.teamFilter)}>
                  <Selector
                    label="Team"
                    isLabelHidden
                    size="sm"
                    options={TEAM_OPTIONS}
                    value={team}
                    onChange={setTeam}
                  />
                </div>
              </div>

              <section aria-label="Expiry horizon" {...stylex.props(s.panel)}>
                <div aria-hidden="true" {...stylex.props(s.axis)}>
                  <span {...stylex.props(s.axisTrack)}>
                    <span
                      {...stylex.props(s.axisLabel, s.strong)}
                      style={{insetInlineStart: \`\${PAST_SHARE}%\`}}>
                      Today
                    </span>
                    {TICKS.map(tick => (
                      <span
                        key={tick.at}
                        {...stylex.props(
                          s.axisLabel,
                          tick.at === 365 && s.axisLast,
                          (tick.at === 7 || tick.at === 180) && s.axisMinor,
                        )}
                        style={{insetInlineStart: \`\${tick.at === 365 ? 100 : position(tick.at)}%\`}}>
                        {tick.label}
                      </span>
                    ))}
                  </span>
                </div>
                {visible.length === 0 ? (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      isCompact
                      icon={<Icon icon={SearchXIcon} size="lg" />}
                      title="Nothing matches"
                      description="Try another team, state, or search."
                      actions={<Button label="Clear filters" size="sm" onClick={reset} />}
                    />
                  </div>
                ) : (
                  GROUPS.map(group => {
                    const items = visible.filter(group.has);
                    if (items.length === 0) return null;
                    return (
                      <div key={group.id}>
                        <div {...stylex.props(s.group)}>
                          <Heading level={3} xstyle={s.groupTitle}>
                            {group.title}
                          </Heading>
                          <span>{items.length}</span>
                        </div>
                        {items.map(item => (
                          <AssetRow
                            key={item.id}
                            item={item}
                            rollout={rollouts.find(entry => entry.id === item.id)}
                            isPicked={isDocked && item.id === picked.id}
                            onPick={() => {
                              setPickedId(item.id);
                              setIsDrawerOpen(true);
                            }}
                            onRotate={() => rotate([item])}
                          />
                        ))}
                      </div>
                    );
                  })
                )}
                <div {...stylex.props(s.key)}>
                  <span {...stylex.props(s.keyItem)}>
                    <span {...stylex.props(s.renewTick, s.keyTick)} />
                    Renews by itself here
                  </span>
                  <span>Near dates are drawn wider than far ones.</span>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={380}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Details"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {detail()}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isDrawerOpen && !isDocked}
        onOpenChange={setIsDrawerOpen}
        width={400}
        padding={0}
        experimental={{isFullWidthOnMobile: true}}
        label="Details">
        {detail(() => setIsDrawerOpen(false))}
      </Drawer>
      <Dialog
        isOpen={configured != null}
        onOpenChange={isOpen => !isOpen && setConfiguring(null)}
        purpose="form"
        width={480}>
        <Layout
          header={
            <DialogHeader
              title="Rotate"
              subtitle={configured?.name}
              hasDivider
              onOpenChange={() => setConfiguring(null)}
            />
          }
          content={
            <LayoutContent>
              {configured != null && (
                <RotateForm
                  key={configured.id}
                  item={configured}
                  onCancel={() => setConfiguring(null)}
                  onRotate={(issuer, algorithm) => {
                    rotate([configured], issuer, algorithm);
                    setConfiguring(null);
                  }}
                />
              )}
            </LayoutContent>
          }
        />
      </Dialog>
    </div>
  );
}

export default function CertKeyInventory() {
  // Toasts sit at the start edge so they never cover the rotate button.
  return (
    <LayerProvider toast={{position: 'bottomStart'}}>
      <Inventory />
    </LayerProvider>
  );
}
`;export{e as default};