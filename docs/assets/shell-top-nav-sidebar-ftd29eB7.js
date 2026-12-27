var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Solstice Cloud — two-level application shell for an infrastructure console.
 *
 * Frame: AppShell with both nav slots. The TopNav holds the things that are
 * true everywhere (project, section, region, search, account). The SideNav is
 * contextual: its groups are replaced whenever the section changes. The content
 * slot is a resource console: breadcrumb and header, a load map with one cell
 * per resource, a table, and a 328px inspector for the selected row.
 *
 * The region picker in the top bar filters every page and every sidebar count.
 *
 * Responsive contract:
 *   >=1280px  sidebar | table | docked inspector
 *   768-1279  inspector moves into a Drawer opened from a row
 *   <1024px   the region picker moves from the top bar to the table filters
 *   <768px    both nav levels share AppShell's drawer; rows show name, load
 *             and state only
 *
 * Fixture policy: load history is derived from each row's name. No clocks.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AppShell} from '@astryxdesign/core/AppShell';
import {Avatar} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {CommandPalette} from '@astryxdesign/core/CommandPalette';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {SideNav, SideNavItem, SideNavSection} from '@astryxdesign/core/SideNav';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {createStaticSource} from '@astryxdesign/core/Typeahead';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  GlobeIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type Region = 'us-east1' | 'us-west2' | 'eu-west1';
type State = 'healthy' | 'degraded' | 'stopped';

const REGIONS: Array<{id: Region; city: string}> = [
  {id: 'us-east1', city: 'Virginia'},
  {id: 'us-west2', city: 'Oregon'},
  {id: 'eu-west1', city: 'Dublin'},
];

interface Resource {
  name: string;
  spec: string;
  region: Region;
  /** Current utilisation, 0-100. */
  load: number;
  state: State;
  owner: string;
}

const r = (
  name: string,
  spec: string,
  region: Region,
  load: number,
  owner: string,
  state: State = 'healthy',
): Resource => ({name, spec, region, load, state, owner});

interface Destination {
  id: string;
  label: string;
  description: string;
  noun: string;
  specLabel: string;
  specs: string[];
  loadLabel: string;
  rows: Resource[];
}

interface NavGroup {
  title: string;
  items: Destination[];
}

interface Section {
  id: string;
  label: string;
  groups: NavGroup[];
}

const E: Region = 'us-east1';
const W: Region = 'us-west2';
const D: Region = 'eu-west1';

const SECTIONS: Section[] = [
  {
    id: 'compute',
    label: 'Compute',
    groups: [
      {
        title: 'Virtual machines',
        items: [
          {
            id: 'instances', label: 'Instances', noun: 'instance', specLabel: 'Machine', loadLabel: 'CPU',
            description: 'Machines serving production traffic, updated every minute.',
            specs: ['n2-standard-4', 'n2-standard-8', 'c3-highcpu-16'],
            rows: [
              r('api-prod-01', 'n2-standard-8', E, 62, 'API'),
              r('api-prod-02', 'n2-standard-8', E, 58, 'API'),
              r('api-prod-03', 'n2-standard-8', E, 94, 'API', 'degraded'),
              r('api-prod-04', 'n2-standard-8', W, 49, 'API'),
              r('api-prod-05', 'n2-standard-8', D, 53, 'API'),
              r('checkout-01', 'c3-highcpu-16', E, 71, 'Payments'),
              r('checkout-02', 'c3-highcpu-16', W, 66, 'Payments'),
              r('checkout-03', 'c3-highcpu-16', D, 38, 'Payments'),
              r('search-index-01', 'c3-highcpu-16', E, 82, 'Search'),
              r('search-index-02', 'c3-highcpu-16', D, 77, 'Search'),
              r('batch-nightly', 'n2-standard-4', W, 0, 'Data', 'stopped'),
              r('mail-relay-01', 'n2-standard-4', E, 12, 'Platform'),
              r('mail-relay-02', 'n2-standard-4', D, 9, 'Platform'),
              r('staging-web', 'n2-standard-4', W, 21, 'Platform'),
            ],
          },
          {
            id: 'groups', label: 'Instance groups', noun: 'group', specLabel: 'Size', loadLabel: 'Capacity',
            description: 'Managed groups that scale and replace their own machines.',
            specs: ['2–6 machines', '4–12 machines', '8–40 machines'],
            rows: [
              r('api-prod', '4–12 machines', E, 58, 'API'),
              r('checkout', '4–12 machines', W, 64, 'Payments'),
              r('search-index', '2–6 machines', D, 91, 'Search', 'degraded'),
              r('image-resize', '8–40 machines', E, 34, 'Media'),
              r('staging', '2–6 machines', W, 17, 'Platform'),
            ],
          },
          {
            id: 'gpu', label: 'GPU nodes', noun: 'node', specLabel: 'Accelerator', loadLabel: 'GPU',
            description: 'Reserved accelerators for training and inference.',
            specs: ['4 × L4', '8 × A100', '8 × H100'],
            rows: [
              r('embed-serving-01', '4 × L4', E, 73, 'Search'),
              r('embed-serving-02', '4 × L4', D, 69, 'Search'),
              r('ranker-train', '8 × H100', W, 98, 'ML'),
              r('sandbox-gpu', '4 × L4', W, 0, 'ML', 'stopped'),
            ],
          },
        ],
      },
      {
        title: 'Limits',
        items: [
          {
            id: 'quotas', label: 'Quotas', noun: 'request', specLabel: 'Limit', loadLabel: 'Used',
            description: 'How close each region is to its ceiling.',
            specs: ['512 vCPU', '1,024 vCPU', '32 GPU'],
            rows: [
              r('vcpu-us-east1', '1,024 vCPU', E, 81, 'Platform'),
              r('vcpu-us-west2', '512 vCPU', W, 44, 'Platform'),
              r('vcpu-eu-west1', '512 vCPU', D, 52, 'Platform'),
              r('gpu-us-west2', '32 GPU', W, 96, 'ML', 'degraded'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'storage',
    label: 'Storage',
    groups: [
      {
        title: 'Object storage',
        items: [
          {
            id: 'buckets', label: 'Buckets', noun: 'bucket', specLabel: 'Class', loadLabel: 'Quota used',
            description: '84.2 TB held across three regions.',
            specs: ['Standard', 'Infrequent', 'Archive'],
            rows: [
              r('acme-uploads', 'Standard', E, 67, 'Media'),
              r('acme-invoices', 'Infrequent', E, 23, 'Payments'),
              r('acme-audit-log', 'Archive', D, 41, 'Security'),
              r('acme-ml-datasets', 'Standard', W, 92, 'ML', 'degraded'),
              r('acme-web-assets', 'Standard', D, 18, 'Platform'),
            ],
          },
        ],
      },
      {
        title: 'Block and file',
        items: [
          {
            id: 'volumes', label: 'Volumes', noun: 'volume', specLabel: 'Disk', loadLabel: 'Used',
            description: 'Disks attached to running machines.',
            specs: ['256 GB SSD', '1 TB SSD', '4 TB HDD'],
            rows: [
              r('pg-primary-data', '1 TB SSD', E, 79, 'Data'),
              r('pg-replica-data', '1 TB SSD', W, 79, 'Data'),
              r('search-index-data', '1 TB SSD', D, 88, 'Search', 'degraded'),
              r('ci-cache', '256 GB SSD', E, 55, 'Platform'),
              r('cold-exports', '4 TB HDD', W, 31, 'Data'),
            ],
          },
          {
            id: 'shares', label: 'File shares', noun: 'share', specLabel: 'Tier', loadLabel: 'Used',
            description: 'Network file systems mounted by several machines.',
            specs: ['Basic', 'Regional'],
            rows: [
              r('design-library', 'Regional', E, 46, 'Media'),
              r('render-scratch', 'Basic', W, 62, 'Media'),
              r('legacy-home', 'Basic', E, 0, 'Platform', 'stopped'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'networking',
    label: 'Networking',
    groups: [
      {
        title: 'Traffic',
        items: [
          {
            id: 'balancers', label: 'Load balancers', noun: 'balancer', specLabel: 'Type', loadLabel: 'Capacity',
            description: 'Public entry points and where they send traffic.',
            specs: ['HTTPS', 'TCP', 'Internal'],
            rows: [
              r('www-front', 'HTTPS', E, 48, 'Platform'),
              r('api-front', 'HTTPS', E, 72, 'API'),
              r('api-front-eu', 'HTTPS', D, 39, 'API'),
              r('checkout-front', 'HTTPS', W, 61, 'Payments'),
              r('postgres-internal', 'Internal', E, 27, 'Data'),
            ],
          },
          {
            id: 'nat', label: 'NAT gateways', noun: 'gateway', specLabel: 'Addresses', loadLabel: 'Ports used',
            description: 'Outbound addresses for private machines.',
            specs: ['2 addresses', '4 addresses'],
            rows: [
              r('nat-us-east1', '4 addresses', E, 93, 'Platform', 'degraded'),
              r('nat-us-west2', '2 addresses', W, 51, 'Platform'),
              r('nat-eu-west1', '2 addresses', D, 36, 'Platform'),
            ],
          },
        ],
      },
      {
        title: 'Private network',
        items: [
          {
            id: 'subnets', label: 'Subnets', noun: 'subnet', specLabel: 'Range', loadLabel: 'Addresses used',
            description: 'Address ranges inside the acme-prod network.',
            specs: ['10.0.0.0/20', '10.1.0.0/20', '10.2.0.0/22'],
            rows: [
              r('prod-us-east1', '10.0.0.0/20', E, 64, 'Platform'),
              r('prod-us-west2', '10.1.0.0/20', W, 28, 'Platform'),
              r('prod-eu-west1', '10.2.0.0/22', D, 57, 'Platform'),
            ],
          },
          {
            id: 'vpn', label: 'VPN tunnels', noun: 'tunnel', specLabel: 'Peer', loadLabel: 'Bandwidth',
            description: 'Encrypted links to offices and data centres.',
            specs: ['Fremont DC', 'Dublin office'],
            rows: [
              r('fremont-a', 'Fremont DC', W, 42, 'Platform'),
              r('fremont-b', 'Fremont DC', W, 0, 'Platform', 'stopped'),
              r('dublin-office', 'Dublin office', D, 19, 'Platform'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'observe',
    label: 'Observability',
    groups: [
      {
        title: 'Reliability',
        items: [
          {
            id: 'slo', label: 'Service levels', noun: 'objective', specLabel: 'Target', loadLabel: 'Budget spent',
            description: 'Error budget spent in the last 28 days.',
            specs: ['99.5%', '99.9%', '99.95%'],
            rows: [
              r('api-availability', '99.95%', E, 88, 'API', 'degraded'),
              r('checkout-latency', '99.9%', E, 34, 'Payments'),
              r('search-freshness', '99.5%', D, 47, 'Search'),
              r('web-availability', '99.9%', W, 11, 'Platform'),
            ],
          },
          {
            id: 'uptime', label: 'Uptime checks', noun: 'check', specLabel: 'Every', loadLabel: 'Timeout used',
            description: 'Public pages probed from outside the network.',
            specs: ['1 minute', '5 minutes'],
            rows: [
              r('www-home', '1 minute', E, 14, 'Platform'),
              r('api-healthz', '1 minute', E, 22, 'API'),
              r('checkout-start', '1 minute', D, 31, 'Payments'),
              r('status-page', '5 minutes', W, 9, 'Platform'),
            ],
          },
        ],
      },
      {
        title: 'Telemetry',
        items: [
          {
            id: 'logs', label: 'Log streams', noun: 'stream', specLabel: 'Kept for', loadLabel: 'Daily quota',
            description: 'Structured logs and how much of the quota they take.',
            specs: ['7 days', '30 days', '1 year'],
            rows: [
              r('nginx-access', '7 days', E, 76, 'Platform'),
              r('checkout-events', '30 days', E, 45, 'Payments'),
              r('audit-trail', '1 year', D, 12, 'Security'),
              r('debug-verbose', '7 days', W, 0, 'Platform', 'stopped'),
            ],
          },
        ],
      },
    ],
  },
];

const PROJECTS = [
  {id: 'acme-prod', detail: 'Serving customers'},
  {id: 'acme-staging', detail: 'Rehearsal for production'},
] as const;
type ProjectId = (typeof PROJECTS)[number]['id'];

const STATE_LABEL: Record<State, string> = {healthy: 'Healthy', degraded: 'Needs attention', stopped: 'Stopped'};

const allDestinations = SECTIONS.flatMap(section =>
  section.groups.flatMap(group => group.items.map(item => ({section, group, item}))),
);

/** 24 hourly samples ending at the current load, seeded by the row's name. */
function history(resource: Resource): number[] {
  const seed = [...resource.name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return Array.from({length: 24}, (_, i) => {
    if (resource.state === 'stopped') return i < 9 ? 14 + ((seed + i * 5) % 9) : 0;
    const wave = Math.sin((i + (seed % 7)) / 3.1) * 9 + (((seed * (i + 3)) % 11) - 5);
    const climb = resource.state === 'degraded' ? (i - 23) * 1.6 : 0;
    return i === 23 ? resource.load : Math.max(2, Math.min(100, resource.load + wave + climb));
  });
}

type Store = Record<string, Resource[]>;

/** Staging runs the same shapes, smaller and mostly idle. */
const INITIAL_STORES: Record<ProjectId, Store> = {
  'acme-prod': Object.fromEntries(allDestinations.map(({item}) => [item.id, item.rows])),
  'acme-staging': Object.fromEntries(
    allDestinations.map(({item}) => [
      item.id,
      item.rows
        .filter((_, i) => i % 2 === 0)
        .map(row => ({
          ...row,
          name: row.name.includes('prod') ? row.name.replace('prod', 'staging') : \`\${row.name}-staging\`,
          load: Math.round(row.load * 0.4),
          state: row.state === 'stopped' ? 'stopped' : 'healthy',
        })),
    ]),
  ),
};

// ============= STYLES =============

/**
 * Scheme-aware brand values live here because the StyleX build downlevels
 * light-dark() literals into an undefined polyfill.
 */
const BRAND_VARS = {
  '--sol-brand': 'light-dark(#C24E0C, #FF9D57)',
  '--sol-brand-soft': 'light-dark(rgba(194, 78, 12, 0.10), rgba(255, 157, 87, 0.15))',
  '--sol-on-brand': 'light-dark(#FFFFFF, #2B1204)',
  '--sol-heat-0': 'light-dark(#F6E4D6, #37291F)',
  '--sol-heat-1': 'light-dark(#F2C6A0, #5E3D25)',
  '--sol-heat-2': 'light-dark(#EE9F62, #94562B)',
  '--sol-heat-3': 'light-dark(#DB6F28, #D67934)',
  '--sol-heat-4': 'light-dark(#A83A05, #FFB27A)',
} as CSSProperties;

const BRAND = 'var(--sol-brand)';
const PHONE = '@media (max-width: 767px)';
const UNDOCKED = '@media (max-width: 1279px)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {display: 'contents', fontSize: '0.875rem', lineHeight: '20px'},
  mark: {width: 26, height: 26, display: 'block'},
  navItems: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    gap: 2,
    marginInlineStart: {default: 8, [PHONE]: 0},
  },
  wideOnly: {display: {default: 'inline-flex', '@media (max-width: 1023px)': 'none'}},
  narrowOnly: {display: {default: 'none', '@media (max-width: 1023px)': 'inline-flex'}},
  notPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  switcher: {padding: 4, width: 256},
  product: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
  },
  grow: {flexGrow: 1, minWidth: 0},

  project: {display: 'flex', alignItems: 'center', gap: 10, paddingInline: 8, paddingBlock: 6},
  projectGlyph: {width: 28, height: 28, flexShrink: 0},
  navSlot: {
    position: 'relative',
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: -2,
      top: '50%',
      width: 3,
      height: 0,
      borderRadius: 'var(--radius-full)',
      backgroundColor: BRAND,
      transform: 'translateY(-50%)',
      transitionProperty: 'height',
      transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
      zIndex: 1,
    },
  },
  navSlotOn: {'::before': {height: 16}},
  navMeta: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},

  body: {display: 'flex', height: '100%', minHeight: 0},
  main: {
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
    overflowY: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 16},
    paddingTop: {default: 20, [PHONE]: 16},
    paddingBottom: 40,
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  head: {display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginTop: 10},
  title: {fontSize: '1.375rem', lineHeight: '28px', letterSpacing: '-0.015em'},

  map: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    rowGap: 14,
  },
  mapHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.8125rem'},
  mapCells: {display: 'flex', gap: 3, height: 36},
  cell: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 6,
    padding: 0,
    borderWidth: 0,
    borderRadius: 5,
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
    opacity: {default: 1, ':hover': 0.8},
  },
  cellFill: (color: string) => ({backgroundColor: color}),
  cellOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary), inset 0 0 0 4px var(--color-background-surface)'},
  cellOff: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
  },
  cellNone: {
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
    paddingInline: 10,
    borderRadius: 5,
    backgroundColor: 'var(--color-background-muted)',
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
  },
  secondary: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  ramp: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  rampCells: {display: 'inline-flex', gap: 2},
  rampCell: {width: 14, height: 8, borderRadius: 2},

  tools: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  cols: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 16,
    gridTemplateColumns: {
      default: 'minmax(0, 1.5fr) minmax(0, 1fr) 88px 136px 132px',
      '@media (max-width: 1023px)': 'minmax(0, 1.5fr) 88px 136px 132px',
      [PHONE]: 'minmax(0, 1fr) 124px',
    },
  },
  tableHead: {
    height: 32,
    fontSize: '0.75rem',
    color: 'var(--color-text-secondary)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    paddingInline: 10,
    marginInline: -10,
  },
  row: {
    width: 'calc(100% + 20px)',
    marginInline: -10,
    minHeight: {default: 44, [PHONE]: 56},
    paddingInline: 10,
    paddingBlock: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {default: 'var(--sol-brand-soft)', ':hover': 'var(--sol-brand-soft)'},
    borderRadius: 'var(--radius-inner)',
    borderBottomColor: 'transparent',
  },
  mono: {
    fontFamily: 'var(--font-family-code)',
    fontSize: '0.8125rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  hidePhone: {display: {default: 'block', [PHONE]: 'none'}},
  hideTablet: {display: {default: 'block', '@media (max-width: 1023px)': 'none'}},
  phoneSub: {display: {default: 'none', [PHONE]: 'flex'}, marginTop: 2},
  load: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, fontVariantNumeric: 'tabular-nums'},
  loadNumber: {width: 34, textAlign: 'end', fontWeight: 500},
  hot: {color: BRAND, fontWeight: 600},
  end: {textAlign: 'end'},
  state: {display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap', fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  stateBad: {color: BRAND, fontWeight: 500},
  empty: {paddingBlock: 48},

  inspector: {
    display: {default: 'flex', [UNDOCKED]: 'none'},
    width: 328,
    flexShrink: 0,
    boxSizing: 'border-box',
    overflowY: 'auto',
    flexDirection: 'column',
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    padding: 20,
  },
  inspectorBody: {display: 'flex', flexDirection: 'column', gap: 24},
  inspectorHead: {display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 20},
  inspectorName: {fontFamily: 'var(--font-family-code)', fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600, margin: 0, overflowWrap: 'anywhere'},
  drawerBody: {paddingBlock: 4},
  big: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: '2rem',
    lineHeight: '36px',
    fontWeight: 600,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  columns: {display: 'flex', alignItems: 'flex-end', gap: 2, height: 88, marginTop: 12},
  column: {flexGrow: 1, borderRadius: 2, minHeight: 2},
  columnHeight: (pct: number) => ({height: \`\${pct}%\`}),
  axis: {display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  advice: {
    paddingBlock: 12,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--sol-brand-soft)',
    fontSize: '0.8125rem',
    lineHeight: '19px',
  },
  facts: {display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr)', rowGap: 10, margin: 0, fontSize: '0.8125rem'},
  fact: {margin: 0},
  form: {display: 'flex', flexDirection: 'column', gap: 16},
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const HEAT = ['var(--sol-heat-0)', 'var(--sol-heat-1)', 'var(--sol-heat-2)', 'var(--sol-heat-3)', 'var(--sol-heat-4)'];
const heat = (load: number) => HEAT[load >= 85 ? 4 : load >= 65 ? 3 : load >= 45 ? 2 : load >= 25 ? 1 : 0];

// ============= PIECES =============

/** A sun sitting on the horizon. */
function SolsticeMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" style={{fill: BRAND}} />
      <g strokeWidth="2" strokeLinecap="round" fill="none" style={{stroke: 'var(--sol-on-brand)'}}>
        <path d="M6 18.5h14M13 5.6v1.8M6.9 8.6l1.3 1.3M19.1 8.6l-1.3 1.3" />
      </g>
      <path d="M8.6 15.8a4.4 4.4 0 0 1 8.8 0z" style={{fill: 'var(--sol-on-brand)'}} />
    </svg>
  );
}

function StateMark({state}: {state: State}) {
  return (
    <span {...stylex.props(s.state, state === 'degraded' && s.stateBad)}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        {state === 'healthy' && <circle cx="5" cy="5" r="4" style={{fill: 'var(--color-success)'}} />}
        {state === 'degraded' && <path d="M5 .8 9.6 9H.4z" fill="currentColor" />}
        {state === 'stopped' && <rect x="1.5" y="1.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      </svg>
      {STATE_LABEL[state]}
    </span>
  );
}

function LoadSpark({resource}: {resource: Resource}) {
  const d = history(resource)
    .map((v, i) => \`\${i ? 'L' : 'M'}\${(i * (64 / 23)).toFixed(1)} \${(19 - v * 0.18).toFixed(1)}\`)
    .join('');
  return (
    <svg width="64" height="20" viewBox="0 0 64 20" aria-hidden="true">
      <path
        d={d}
        fill="none"
        strokeWidth="1.5"
        strokeLinejoin="round"
        style={{stroke: resource.state === 'degraded' ? BRAND : 'var(--color-icon-secondary)'}}
      />
    </svg>
  );
}

function LoadMap({rows, selected, onSelect}: {rows: Resource[]; selected: string | null; onSelect: (name: string) => void}) {
  return (
    <div {...stylex.props(s.map)}>
      {REGIONS.map(region => {
        const own = rows.filter(row => row.region === region.id);
        const active = own.filter(row => row.state !== 'stopped');
        const mean = active.length ? Math.round(active.reduce((sum, row) => sum + row.load, 0) / active.length) : null;
        return (
          <div key={region.id}>
            <div {...stylex.props(s.mapHead)}>
              <Text weight="medium">{region.city}</Text>
              <span {...stylex.props(s.secondary)}>{mean === null ? region.id : \`\${mean}% average\`}</span>
            </div>
            <div {...stylex.props(s.mapCells)}>
              {own.length === 0 && <span {...stylex.props(s.cellNone)}>None here</span>}
              {own.map(row => (
                <button
                  key={row.name}
                  type="button"
                  title={\`\${row.name} · \${row.state === 'stopped' ? 'stopped' : \`\${row.load}%\`}\`}
                  aria-label={\`\${row.name}, \${row.state === 'stopped' ? 'stopped' : \`\${row.load}%\`}\`}
                  aria-pressed={row.name === selected}
                  onClick={() => onSelect(row.name)}
                  {...stylex.props(
                    s.cell,
                    row.state === 'stopped' ? s.cellOff : s.cellFill(heat(row.load)),
                    row.name === selected && s.cellOn,
                  )}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Inspector({
  resource,
  destination,
  onChange,
}: {
  resource: Resource;
  destination: Destination;
  onChange: (change: Partial<Resource>) => void;
}) {
  const samples = history(resource);
  const isStopped = resource.state === 'stopped';
  const region = REGIONS.find(item => item.id === resource.region);
  return (
    <div {...stylex.props(s.inspectorBody)}>
      <div>
        <HStack gap={2} style={{justifyContent: 'space-between', alignItems: 'baseline'}}>
          <Text color="secondary">{destination.loadLabel}</Text>
          <Text type="supporting">Last 24 hours</Text>
        </HStack>
        <span {...stylex.props(s.big)}>{isStopped ? 'Off' : \`\${resource.load}%\`}</span>
        <div role="img" aria-label={\`\${destination.loadLabel} over the last 24 hours, peaking at \${Math.round(Math.max(...samples))} percent\`} {...stylex.props(s.columns)}>
          {samples.map((value, i) => (
            <span key={i} {...stylex.props(s.column, s.columnHeight(value), s.cellFill(value === 0 ? 'var(--color-border)' : heat(value)))} />
          ))}
        </div>
        <div {...stylex.props(s.axis)}><span>24h ago</span><span>Now</span></div>
      </div>
      {resource.state === 'degraded' && (
        <div {...stylex.props(s.advice)}>
          {destination.loadLabel} has climbed for a day and is close to its limit. Restarting moves work to the other {destination.noun}s while this one recovers.
        </div>
      )}
      <HStack gap={2}>
        {isStopped ? (
          <Button label="Start" variant="primary" size="sm" icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} onClick={() => onChange({state: 'healthy', load: 18})} />
        ) : (
          <>
            <Button label="Restart" variant={resource.state === 'degraded' ? 'primary' : 'secondary'} size="sm" icon={<Icon icon={RotateCwIcon} size="sm" color="inherit" />} onClick={() => onChange({state: 'healthy', load: Math.min(resource.load, 41)})} />
            <Button label="Stop" variant="secondary" size="sm" icon={<Icon icon={PauseIcon} size="sm" color="inherit" />} onClick={() => onChange({state: 'stopped', load: 0})} />
          </>
        )}
      </HStack>
      <dl {...stylex.props(s.facts)}>
        <dt {...stylex.props(s.secondary)}>{destination.specLabel}</dt>
        <dd {...stylex.props(s.fact)}>{resource.spec}</dd>
        <dt {...stylex.props(s.secondary)}>Region</dt>
        <dd {...stylex.props(s.fact)}>{region?.city} ({resource.region})</dd>
        <dt {...stylex.props(s.secondary)}>Owned by</dt>
        <dd {...stylex.props(s.fact)}>{resource.owner}</dd>
        <dt {...stylex.props(s.secondary)}>Peak today</dt>
        <dd {...stylex.props(s.fact)}>{Math.round(Math.max(...samples))}%</dd>
      </dl>
    </div>
  );
}

function CreateDialog({destination, isOpen, onClose, onCreate, taken}: {destination: Destination; isOpen: boolean; onClose: () => void; onCreate: (resource: Resource) => void; taken: string[]}) {
  const [name, setName] = useState('');
  const [region, setRegion] = useState<string>(E);
  const [spec, setSpec] = useState(destination.specs[0]);
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const error = !/^[a-z][a-z0-9-]{2,}$/.test(name)
    ? 'Use at least 3 lowercase letters, numbers or dashes'
    : taken.includes(name)
      ? 'That name is already in use'
      : null;
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={440} purpose="form">
      <Layout
        header={<DialogHeader title={\`New \${destination.noun}\`} onOpenChange={open => !open && onClose()} />}
        content={
          <LayoutContent>
      <div {...stylex.props(s.form)}>
        <TextInput label="Name" placeholder="web-prod-01" value={name} onChange={setName} status={wasSubmitted && error ? {type: 'error', message: error} : undefined} />
        <Selector label="Region" value={region} onChange={setRegion} options={REGIONS.map(item => ({value: item.id, label: \`\${item.city} (\${item.id})\`}))} />
        <Selector label={destination.specLabel} value={spec} onChange={setSpec} options={destination.specs.map(item => ({value: item, label: item}))} />
        <div {...stylex.props(s.formFoot)}>
          <Button label="Cancel" variant="ghost" onClick={onClose} />
          <Button
            label={\`Create \${destination.noun}\`}
            variant="primary"
            onClick={() => {
              setWasSubmitted(true);
              if (!error) onCreate({name, spec, region: region as Region, load: 6, state: 'healthy', owner: 'Platform'});
            }}
          />
        </div>
      </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}

// ============= PAGE =============

export default function ShellTopNavSidebarTemplate() {
  const [projectId, setProjectId] = useState<ProjectId>('acme-prod');
  const [stores, setStores] = useState(INITIAL_STORES);
  const store = stores[projectId];
  const setStore = (change: (store: Store) => Store) =>
    setStores(prev => ({...prev, [projectId]: change(prev[projectId])}));
  const [destinationId, setDestinationId] = useState('instances');
  const [region, setRegion] = useState<Region | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>('api-prod-03');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const isUndocked = useMediaQuery('(max-width: 1279px)');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsPaletteOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const current = allDestinations.find(({item}) => item.id === destinationId) ?? allDestinations[0];
  const {section, group, item: destination} = current;
  const inRegion = (id: string) => store[id].filter(row => region === null || row.region === region);
  const regional = inRegion(destination.id);
  const rows = regional.filter(
    row =>
      (stateFilter === 'all' || row.state === stateFilter) &&
      \`\${row.name} \${row.spec} \${row.owner}\`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = store[destination.id].find(row => row.name === selectedName) ?? null;

  const go = (id: string, name: string | null = null) => {
    setDestinationId(id);
    setSelectedName(name);
    setIsDrawerOpen(name !== null);
    setQuery('');
    setStateFilter('all');
  };
  const select = (name: string) => {
    setSelectedName(name);
    setIsDrawerOpen(true);
  };
  const change = (patch: Partial<Resource>) =>
    setStore(prev => ({
      ...prev,
      [destination.id]: prev[destination.id].map(row => (row.name === selectedName ? {...row, ...patch} : row)),
    }));

  const searchSource = useMemo(
    () =>
      createStaticSource([
        ...allDestinations.map(({section: sec, item}) => ({id: \`page:\${item.id}\`, label: \`\${sec.label} / \${item.label}\`})),
        ...allDestinations.flatMap(({item}) => store[item.id].map(row => ({id: \`row:\${item.id}:\${row.name}\`, label: \`\${row.name} · \${item.label}\`}))),
      ]),
    [store],
  );

  // Sits in the top bar when there is room, otherwise with the table filters.
  const regionPicker = (
    <DropdownMenu
      button={{
        label: region ? (REGIONS.find(item => item.id === region)?.city ?? region) : 'All regions',
        variant: 'ghost',
        icon: <Icon icon={GlobeIcon} size="sm" />,
      }}
      menuWidth={208}
      items={[
        {label: 'All regions', onClick: () => setRegion(null), endContent: region === null ? <Icon icon={CheckIcon} size="sm" /> : undefined},
        {type: 'divider'},
        ...REGIONS.map(item => ({
          label: item.city,
          description: item.id,
          onClick: () => setRegion(item.id),
          endContent: region === item.id ? <Icon icon={CheckIcon} size="sm" /> : undefined,
        })),
      ]}
    />
  );

  const topNav = (
    <TopNav
      label="Solstice Cloud"
      heading={
        <TopNavHeading
          logo={<SolsticeMark />}
          heading="Solstice"
          menu={
            <div {...stylex.props(s.switcher)}>
              {PROJECTS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === projectId}
                  onClick={() => {
                    setProjectId(item.id);
                    setSelectedName(null);
                    setIsDrawerOpen(false);
                  }}
                  {...stylex.props(s.product)}>
                  <span {...stylex.props(s.grow)}>
                    <Text weight="medium" display="block">{item.id}</Text>
                    <Text type="supporting" display="block">{item.detail}</Text>
                  </span>
                  {item.id === projectId && <Icon icon={CheckIcon} size="sm" />}
                </button>
              ))}
            </div>
          }
        />
      }
      startContent={
        <div {...stylex.props(s.navItems)}>
          {SECTIONS.map(item => (
            <TopNavItem
              key={item.id}
              label={item.label}
              href={\`#\${item.id}\`}
              isSelected={item.id === section.id}
              onClick={event => {
                event.preventDefault();
                go(item.groups[0].items[0].id);
              }}
            />
          ))}
        </div>
      }
      endContent={
        <>
          <span {...stylex.props(s.wideOnly)}>{regionPicker}</span>
          <span {...stylex.props(s.wideOnly)}>
            <Button label="Search" variant="secondary" icon={<Icon icon={SearchIcon} size="sm" />} endContent={<Kbd keys="mod+k" />} onClick={() => setIsPaletteOpen(true)} />
          </span>
          <span {...stylex.props(s.narrowOnly)}>
            <IconButton label="Search" variant="ghost" icon={<Icon icon={SearchIcon} size="sm" />} onClick={() => setIsPaletteOpen(true)} />
          </span>
          <Avatar name="Dana Whitfield" size={32} tooltip />
        </>
      }
    />
  );

  const sideNav = (
    <SideNav
      header={
        <div {...stylex.props(s.project)}>
          <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.projectGlyph)}>
            <rect width="28" height="28" rx="8" style={{fill: 'var(--sol-brand-soft)'}} />
            <path d="M14 7.2 20 10.6v6.8L14 20.8 8 17.4v-6.8zM8 10.6l6 3.4 6-3.4M14 14v6.8" fill="none" strokeWidth="1.6" strokeLinejoin="round" style={{stroke: BRAND}} />
          </svg>
          <VStack gap={0}>
            <Text weight="semibold">{projectId}</Text>
            <Text type="supporting">{section.label}</Text>
          </VStack>
        </div>
      }>
      {section.groups.map(navGroup => (
        <SideNavSection key={navGroup.title} title={navGroup.title}>
          {navGroup.items.map(item => {
            const isActive = item.id === destination.id;
            const own = inRegion(item.id);
            const hasTrouble = own.some(row => row.state === 'degraded');
            return (
              <div key={item.id} {...stylex.props(s.navSlot, isActive && s.navSlotOn)}>
                <SideNavItem
                  label={item.label}
                  isSelected={isActive}
                  onClick={() => go(item.id)}
                  endContent={
                    <span {...stylex.props(s.navMeta)}>
                      {hasTrouble && (
                        <svg width="8" height="8" viewBox="0 0 10 10" role="img" aria-label="Needs attention">
                          <path d="M5 .8 9.6 9H.4z" style={{fill: BRAND}} />
                        </svg>
                      )}
                      {own.length}
                    </span>
                  }
                />
              </div>
            );
          })}
        </SideNavSection>
      ))}
    </SideNav>
  );

  return (
    <div {...stylex.props(s.root)} style={BRAND_VARS}>
      <AppShell topNav={topNav} sideNav={sideNav} contentPadding={0}>
        <div {...stylex.props(s.body)}>
          <div {...stylex.props(s.main)}>
            <div>
              <Breadcrumbs label="Location">
                <BreadcrumbItem href={\`#\${section.id}\`} onClick={event => { event.preventDefault(); go(section.groups[0].items[0].id); }}>
                  {section.label}
                </BreadcrumbItem>
                <BreadcrumbItem href={\`#\${group.items[0].id}\`} onClick={event => { event.preventDefault(); go(group.items[0].id); }}>
                  {group.title}
                </BreadcrumbItem>
                <BreadcrumbItem isCurrent>{destination.label}</BreadcrumbItem>
              </Breadcrumbs>
              <header {...stylex.props(s.head)}>
                <div {...stylex.props(s.grow)}>
                  <Heading level={1} xstyle={s.title}>{destination.label}</Heading>
                  <Text color="secondary">{destination.description}</Text>
                </div>
                <Button label={\`New \${destination.noun}\`} variant="primary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsCreating(true)} />
              </header>
            </div>

            <LoadMap rows={regional} selected={selectedName} onSelect={select} />

            <section aria-label={destination.label}>
              <div {...stylex.props(s.tools)}>
                <TextInput label={\`Filter \${destination.label.toLowerCase()}\`} isLabelHidden hasClear startIcon={SearchIcon} placeholder="Filter by name, type or owner" value={query} onChange={setQuery} width={248} />
                <SegmentedControl label="State" value={stateFilter} onChange={setStateFilter}>
                  <SegmentedControlItem value="all" label={\`All \${regional.length}\`} />
                  <SegmentedControlItem value="degraded" label={\`Attention \${regional.filter(row => row.state === 'degraded').length}\`} />
                  <SegmentedControlItem value="stopped" label={\`Stopped \${regional.filter(row => row.state === 'stopped').length}\`} />
                </SegmentedControl>
                <span {...stylex.props(s.narrowOnly)}>{regionPicker}</span>
                <span {...stylex.props(s.grow)} />
                <span {...stylex.props(s.ramp, s.notPhone)}>
                  {destination.loadLabel}
                  <span {...stylex.props(s.rampCells)}>
                    {HEAT.map(color => <span key={color} {...stylex.props(s.rampCell, s.cellFill(color))} />)}
                  </span>
                  100%
                </span>
              </div>
              <div style={{marginTop: 12}}>
                <div aria-hidden="true" {...stylex.props(s.cols, s.tableHead)}>
                  <span>Name</span>
                  <span {...stylex.props(s.hideTablet)}>{destination.specLabel}</span>
                  <span {...stylex.props(s.hidePhone)}>Owner</span>
                  <span {...stylex.props(s.end)}>{destination.loadLabel}</span>
                  <span {...stylex.props(s.hidePhone)}>State</span>
                </div>
                {rows.map(row => (
                  <button key={row.name} type="button" aria-pressed={row.name === selectedName} onClick={() => select(row.name)} {...stylex.props(s.cols, s.row, row.name === selectedName && s.rowOn)}>
                    <span {...stylex.props(s.grow)}>
                      <span {...stylex.props(s.mono)} style={{display: 'block'}}>{row.name}</span>
                      <span {...stylex.props(s.phoneSub)}><StateMark state={row.state} /></span>
                    </span>
                    <span {...stylex.props(s.secondary, s.hideTablet)}>{row.spec}</span>
                    <span {...stylex.props(s.secondary, s.hidePhone)}>{row.owner}</span>
                    <span {...stylex.props(s.load)}>
                      <LoadSpark resource={row} />
                      <span {...stylex.props(s.loadNumber, row.state === 'degraded' && s.hot)}>{row.state === 'stopped' ? 'Off' : \`\${row.load}%\`}</span>
                    </span>
                    <span {...stylex.props(s.hidePhone)}><StateMark state={row.state} /></span>
                  </button>
                ))}
                {rows.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      isCompact
                      title={\`No \${destination.noun}s match\`}
                      description={region ? 'Try another region or clear the filters.' : 'Clear the filters to see them all.'}
                      actions={<Button label="Clear filters" variant="secondary" size="sm" onClick={() => { setQuery(''); setStateFilter('all'); setRegion(null); }} />}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>

          {selected && (
            <aside aria-label={\`\${selected.name} details\`} {...stylex.props(s.inspector)}>
              <div {...stylex.props(s.inspectorHead)}>
                <div {...stylex.props(s.grow)}>
                  <h2 {...stylex.props(s.inspectorName)}>{selected.name}</h2>
                  <StateMark state={selected.state} />
                </div>
                <IconButton label="Close details" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setSelectedName(null)} />
              </div>
              <Inspector resource={selected} destination={destination} onChange={change} />
            </aside>
          )}
        </div>
      </AppShell>

      <Drawer isOpen={isUndocked && isDrawerOpen && selected !== null} onOpenChange={setIsDrawerOpen} label={selected?.name ?? 'Details'} width={360}>
        {selected && (
          <Layout
            header={<DrawerHeader title={selected.name} subtitle={STATE_LABEL[selected.state]} onOpenChange={setIsDrawerOpen} hasDivider />}
            content={
              <LayoutContent>
            <div {...stylex.props(s.drawerBody)}>
              <Inspector resource={selected} destination={destination} onChange={change} />
            </div>
              </LayoutContent>
            }
          />
        )}
      </Drawer>
      <CommandPalette
        isOpen={isPaletteOpen}
        onOpenChange={setIsPaletteOpen}
        searchSource={searchSource}
        label="Search Solstice"
        onValueChange={value => {
          const [, id, name] = value.split(':');
          go(id, name ?? null);
          setIsPaletteOpen(false);
        }}
      />
      <CreateDialog
        key={destination.id}
        destination={destination}
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        taken={store[destination.id].map(row => row.name)}
        onCreate={resource => {
          setStore(prev => ({...prev, [destination.id]: [resource, ...prev[destination.id]]}));
          setSelectedName(resource.name);
          setRegion(null);
          setIsCreating(false);
        }}
      />
    </div>
  );
}
`;export{e as default};