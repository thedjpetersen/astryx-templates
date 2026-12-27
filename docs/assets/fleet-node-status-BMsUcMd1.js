var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fleet Node Status — availability console for 400 connected agent nodes.
 *
 * Frame: LayoutHeader (mark, title, view switch, refresh) | main column
 * (availability summary, filter row, then the Map, Table, or Owners view) |
 * node inspector (LayoutPanel end, 336px).
 *
 * The unit is one node, so the default view is a density map: one square per
 * node, grouped by region, platform, or owner. Filters dim squares instead of
 * removing them, so a node never changes position while you narrow down.
 *
 * Responsive contract:
 * - >=1100px: inspector docked at the end edge.
 * - <1100px: inspector opens in a Drawer when a node is picked.
 * - <=720px: map groups stack in one column and squares grow to 26px; the
 *   table keeps node, status, and heartbeat; the summary wraps to two rows.
 *
 * Container policy: map groups and the two activity lists are bordered panels
 * on the page; everything inside them is rows and squares, never cards.
 *
 * Status is never color alone: degraded squares are split diagonally, offline
 * squares are hollow, and draining squares are hatched.
 *
 * Fixture policy: nodes are generated at module scope from an integer hash.
 * No clocks, randomness, or network assets.
 */

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Pagination} from '@astryxdesign/core/Pagination';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleArrowUpIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCwIcon,
  SearchIcon,
  ServerOffIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Status = 'online' | 'degraded' | 'offline' | 'draining';
type Platform = 'DevVM' | 'DevGPU' | 'OnDemand' | 'Mac';

interface FleetNode {
  id: string;
  seed: number;
  region: string;
  platform: Platform;
  owner: string;
  status: Status;
  version: string;
  cpu: number;
  memory: number;
  disk: number;
  sessions: number;
  /** Seconds since the last heartbeat, at the frozen refresh instant. */
  heartbeat: number;
  uptimeHours: number;
  /** One entry per half hour over the last 24 hours, oldest first. */
  history: Status[];
}

interface FleetEvent {
  id: string;
  nodeId: string;
  text: string;
  when: string;
  status: Status;
}

const STATUSES: Status[] = ['online', 'degraded', 'offline', 'draining'];
const STATUS_LABEL: Record<Status, string> = {
  online: 'Online',
  degraded: 'Degraded',
  offline: 'Offline',
  draining: 'Draining',
};
const STATUS_MEANING: Record<Status, string> = {
  online: 'Heartbeat under 60s',
  degraded: 'Heartbeat 1 to 10m late',
  offline: 'No heartbeat for 10m',
  draining: 'Finishing work, taking no new sessions',
};

const REGIONS = [
  {id: 'prn0', name: 'Prineville', size: 96},
  {id: 'ftw3', name: 'Fort Worth', size: 84},
  {id: 'lla1', name: 'Luleå', size: 72},
  {id: 'ash2', name: 'Ashburn', size: 60},
  {id: 'dub4', name: 'Dublin', size: 48},
  {id: 'sin5', name: 'Singapore', size: 40},
];
const REGION_NAME = new Map(REGIONS.map(r => [r.id, r.name]));
const PLATFORMS: Platform[] = ['DevVM', 'DevGPU', 'OnDemand', 'Mac'];
const PLATFORM_PREFIX: Record<Platform, string> = {
  DevVM: 'devvm',
  DevGPU: 'devgpu',
  OnDemand: 'od-',
  Mac: 'mac-',
};
const OWNERS = [
  'Jia Chen',
  'Priya Raman',
  'Marcus Okafor',
  'Sofia Lindqvist',
  'Tomás Herrera',
  'Hana Watanabe',
  'Elias Berg',
  'Noor Haddad',
  'Grace Mbeki',
  'Owen Doyle',
];
const LATEST = '1.42.3';
const VERSIONS = [LATEST, '1.42.1', '1.41.0'];

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function buildFleet(): FleetNode[] {
  const nodes: FleetNode[] = [];
  for (const region of REGIONS) {
    for (let i = 0; i < region.size; i++) {
      const seed = nodes.length;
      const h = (salt: number) => hash(seed * 53 + salt * 6151);
      // One Luleå rack lost its uplink, so its failures sit side by side.
      const isBadRack = region.id === 'lla1' && i >= 25 && i < 36;
      const p = h(1);
      const status: Status = isBadRack
        ? p < 0.55
          ? 'offline'
          : 'degraded'
        : p < 0.012
          ? 'offline'
          : p < 0.045
            ? 'degraded'
            : p < 0.062
              ? 'draining'
              : 'online';
      const platformRoll = h(2);
      const platform: Platform =
        platformRoll < 0.46
          ? 'DevVM'
          : platformRoll < 0.68
            ? 'DevGPU'
            : platformRoll < 0.9
              ? 'OnDemand'
              : 'Mac';
      const versionRoll = h(3);
      const history = Array.from({length: 48}, (_, slot): Status => {
        const isRecent = slot >= 48 - Math.ceil((isBadRack ? 0.12 : h(4)) * 18);
        if (status !== 'online' && isRecent) return slot >= 47 ? status : 'degraded';
        return hash(seed * 97 + slot * 13) < 0.012 ? 'degraded' : 'online';
      });
      history[47] = status;
      nodes.push({
        id: \`\${PLATFORM_PREFIX[platform]}\${2100 + seed * 7}.\${region.id}\`,
        seed,
        region: region.id,
        platform,
        owner: OWNERS[Math.floor(h(5) ** 1.3 * OWNERS.length)],
        status,
        version: versionRoll < 0.61 ? LATEST : versionRoll < 0.89 ? VERSIONS[1] : VERSIONS[2],
        cpu: status === 'offline' ? 0 : Math.round(8 + 82 * h(6) ** 1.6),
        memory: status === 'offline' ? 0 : Math.round(22 + 66 * h(7)),
        disk: Math.round(18 + 70 * h(8)),
        sessions: status === 'offline' ? 0 : Math.floor(h(9) * 6),
        heartbeat:
          status === 'online' || status === 'draining'
            ? 2 + Math.floor(h(10) * 50)
            : status === 'degraded'
              ? 70 + Math.floor(h(10) * 420)
              : 660 + Math.floor(h(10) * (isBadRack ? 60 : 9000)),
        uptimeHours: status === 'offline' ? 0 : 3 + Math.floor(h(11) * 640),
        history,
      });
    }
  }
  return nodes;
}

const FLEET = buildFleet();
const RACK = FLEET.filter(n => n.region === 'lla1' && n.status === 'offline');
const STRAYS = FLEET.filter(n => n.region !== 'lla1' && n.status !== 'online');

const INITIAL_EVENTS: FleetEvent[] = [
  ...[...RACK, STRAYS[0], STRAYS[1]]
    .sort((a, b) => a.heartbeat - b.heartbeat)
    .slice(0, 4)
    .map(node => ({
      id: \`lost-\${node.id}\`,
      nodeId: node.id,
      text: node.status === 'offline' ? 'Heartbeat lost' : \`Marked \${node.status}\`,
      when: ago(node.heartbeat),
      status: node.status,
    })),
  {id: 'up-1', nodeId: FLEET[12].id, text: \`Upgraded to \${LATEST}\`, when: '41m', status: 'online'},
  {id: 'up-2', nodeId: FLEET[118].id, text: 'Reconnected', when: '58m', status: 'online'},
];

function ago(seconds: number): string {
  if (seconds < 60) return \`\${seconds}s\`;
  if (seconds < 3600) return \`\${Math.floor(seconds / 60)}m\`;
  return \`\${Math.floor(seconds / 3600)}h \${Math.floor((seconds % 3600) / 60)}m\`;
}

function uptime(hours: number): string {
  if (hours === 0) return 'Down';
  return hours < 24 ? \`\${hours}h\` : \`\${Math.floor(hours / 24)}d \${hours % 24}h\`;
}

// ============= STYLES =============

/** Scheme-aware pairs, set on the page root and read through var() below. */
const PALETTE = {
  '--fl-brand': 'light-dark(#4B3FD6, #A79CFF)',
  '--fl-brand-ink': 'light-dark(#FFFFFF, #17133D)',
  '--fl-online': 'light-dark(#58B977, #2E8B4F)',
  '--fl-degraded': 'light-dark(#EFA91A, #F0B429)',
  '--fl-offline': 'light-dark(#D91E3C, #FF5A70)',
  '--fl-draining': 'light-dark(#8593A3, #828B96)',
  '--fl-draining-soft': 'light-dark(#D5DCE4, #3E4349)',
  '--fl-quiet': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.09))',
  '--fl-heat-1': 'light-dark(#DDDAFB, #37326F)',
  '--fl-heat-2': 'light-dark(#B9B2F6, #4E469C)',
  '--fl-heat-3': 'light-dark(#8E83EE, #6C60CC)',
  '--fl-heat-4': 'light-dark(#6155DE, #8D82EE)',
  '--fl-heat-5': 'light-dark(#3A2EB3, #C5BEFF)',
} as CSSProperties;

const COMPACT = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const breathe = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.25},
  '100%': {opacity: 1},
});
const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  // ---- header ----
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
  },
  views: {
    flexBasis: {default: 'auto', [COMPACT]: '100%'},
    order: {default: 0, [COMPACT]: 1},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  titleBlock: {display: 'flex', flexDirection: 'column', minWidth: 0, marginInlineEnd: 'auto'},
  caption: {
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  spinning: {
    display: 'inline-flex',
    animationName: {default: spin, [REDUCED]: 'none'},
    animationDuration: '0.7s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },

  // ---- column ----
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  summary: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [COMPACT]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-3)',
    alignItems: 'end',
  },
  availability: {
    fontSize: 40,
    lineHeight: '44px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  availabilityUnit: {fontSize: 24, color: 'var(--color-text-secondary)', marginInlineStart: 2},
  availabilityNote: {
    minWidth: 164,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  meter: {
    display: 'flex',
    gap: 2,
    height: 10,
    borderRadius: 3,
    backgroundColor: 'var(--fl-quiet)',
    marginBlockEnd: 'var(--spacing-1)',
  },
  meterPart: {
    height: '100%',
    minWidth: 4,
    borderRadius: 3,
    transitionProperty: 'flex-grow, opacity',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  counters: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [COMPACT]: 'repeat(2, minmax(0, 1fr))',
    },
    marginInline: -8,
  },
  counter: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minWidth: 0,
    minHeight: {default: 36, [COMPACT]: 44},
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  counterOn: {backgroundColor: 'var(--color-overlay-pressed)', color: 'var(--color-text-primary)'},
  counterValue: {
    fontSize: 18,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  counterLabel: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  toolbar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  search: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: {default: 200, [COMPACT]: 'calc(100% - 148px)'},
    minWidth: 0,
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-1)',
    minHeight: 24,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  matchNote: {
    display: 'inline-flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginInlineEnd: 'auto',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },

  // ---- density map ----
  groups: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      '@media (max-width: 860px)': 'minmax(0, 1fr)',
    },
    gap: 'var(--spacing-3)',
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-card)',
  },
  groupBody: {padding: 'var(--spacing-3)', paddingBlockStart: 0},
  panelHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 40,
    paddingInline: 'var(--spacing-3)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  panelTitle: {fontSize: 13, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  panelEnd: {marginInlineStart: 'auto', whiteSpace: 'nowrap'},
  panelAlert: {color: 'var(--color-text-error)', fontWeight: 600},
  cells: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fill, minmax(18px, 1fr))',
      [COMPACT]: 'repeat(auto-fill, minmax(26px, 1fr))',
    },
    gap: 3,
  },
  cell: {
    display: 'block',
    width: '100%',
    aspectRatio: '1',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    cursor: 'pointer',
    transform: {default: 'none', ':hover': 'scale(1.18)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '120ms', [REDUCED]: '0s'},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 1,
  },
  // Flat neutral, not opacity: a faded hot square would read as a cool one.
  cellDim: {backgroundColor: 'var(--fl-quiet)'},
  cellPicked: {
    boxShadow:
      '0 0 0 2px var(--color-background-card), 0 0 0 4px var(--color-text-primary)',
    zIndex: 1,
  },
  cellBusy: {
    animationName: {default: breathe, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationIterationCount: 'infinite',
  },
  swatch: {width: 12, height: 12, borderRadius: 3, flexShrink: 0, display: 'inline-block'},
  online: {backgroundColor: 'var(--fl-online)'},
  degraded: {
    backgroundImage:
      'linear-gradient(135deg, var(--fl-degraded) 0 50%, color-mix(in srgb, var(--fl-degraded) 45%, var(--color-background-card)) 50% 100%)',
  },
  offline: {
    backgroundColor: 'color-mix(in srgb, var(--fl-offline) 14%, var(--color-background-card))',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--fl-offline)',
  },
  draining: {
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--fl-draining) 0 2px, var(--fl-draining-soft) 2px 5px)',
  },

  hoverCard: {
    position: 'fixed',
    zIndex: 40,
    width: 232,
    padding: 'var(--spacing-3)',
    borderRadius: 10,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  mono: {fontFamily: 'var(--font-family-code)', fontVariantNumeric: 'tabular-nums'},
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},
  hoverRow: {display: 'flex', justifyContent: 'space-between', gap: 'var(--spacing-3)'},

  // ---- lists below the map ----
  lists: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      '@media (max-width: 860px)': 'minmax(0, 1fr)',
    },
    alignItems: 'start',
    gap: 'var(--spacing-3)',
  },
  listRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: '100%',
    minHeight: {default: 36, [COMPACT]: 44},
    paddingBlock: 0,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  listRowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  track: {
    flexGrow: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--fl-quiet)',
  },
  trackFill: {
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'width',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
  },
  eventNode: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  end: {marginInlineStart: 'auto', whiteSpace: 'nowrap', textAlign: 'end'},

  // ---- table ----
  tableWrap: {overflow: 'hidden'},
  table: {width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 13},
  th: {
    height: 36,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-3)',
    textAlign: 'start',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sortButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 28,
    marginInline: -6,
    paddingBlock: 0,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  tr: {
    height: {default: 36, [COMPACT]: 44},
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  trOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  td: {
    paddingBlock: 0,
    paddingInline: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  nodeButton: {
    maxWidth: '100%',
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  secondary: {'@media (max-width: 720px)': {display: 'none'}},
  statusText: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    verticalAlign: 'middle',
  },
  usage: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  usageValue: {width: 32, textAlign: 'end'},
  tableFoot: {display: 'flex', justifyContent: 'center', padding: 'var(--spacing-3)'},

  // ---- owners ----
  ownerRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px 132px minmax(0, 1fr) 104px',
      [COMPACT]: '28px minmax(0, 1fr) auto',
    },
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
  },
  ownerCells: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 2,
    gridColumn: {default: 'auto', [COMPACT]: '2 / -1'},
    gridRow: {default: 'auto', [COMPACT]: '2'},
  },
  ownerCell: {width: 10, height: 10, borderRadius: 2},

  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  inspectorHead: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-2)'},
  inspectorId: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 15,
    lineHeight: '24px',
    marginBlockEnd: 'var(--spacing-1)',
    fontWeight: 600,
    overflowWrap: 'anywhere',
  },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 24,
    paddingInline: 'var(--spacing-2)',
    borderRadius: 6,
    backgroundColor: 'var(--fl-quiet)',
    color: 'var(--color-text-primary)',
    fontSize: 12,
    fontWeight: 600,
  },
  section: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  sectionHead: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontWeight: 600, color: 'var(--color-text-primary)'},
  strip: {display: 'flex', gap: 1.5, height: 28},
  stripSlot: {flexGrow: 1, flexBasis: 0, borderRadius: 1.5},
  stripAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    color: 'var(--color-text-secondary)',
  },
  gauge: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr) 40px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    height: 32,
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  spark: {width: '100%', height: 24, display: 'block', overflow: 'visible'},
  facts: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: 'var(--spacing-4)',
    margin: 0,
    fontSize: 13,
    lineHeight: '28px',
  },
  factLabel: {color: 'var(--color-text-secondary)'},
  factValue: {
    margin: 0,
    textAlign: 'end',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  actions: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-2)'},
  wide: {gridColumnStart: 1, gridColumnEnd: -1},
  drawerBody: {padding: 'var(--spacing-5)'},
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

const STATUS_STYLE = {
  online: s.online,
  degraded: s.degraded,
  offline: s.offline,
  draining: s.draining,
};
const STATUS_FILL: Record<Status, string> = {
  online: 'var(--fl-online)',
  degraded: 'var(--fl-degraded)',
  offline: 'var(--fl-offline)',
  draining: 'var(--fl-draining)',
};

// ============= COLOR SCALES =============

type ColorBy = 'status' | 'cpu' | 'version';

const VERSION_FILL: Record<string, string> = {
  [VERSIONS[0]]: 'var(--fl-heat-5)',
  [VERSIONS[1]]: 'var(--fl-heat-3)',
  [VERSIONS[2]]: 'var(--fl-degraded)',
};

function cpuFill(cpu: number): string {
  return \`var(--fl-heat-\${Math.min(5, 1 + Math.floor(cpu / 20))})\`;
}

/** Null means the square draws its status texture instead of a flat fill. */
function scaleFill(node: FleetNode, colorBy: ColorBy): string | null {
  if (colorBy === 'status' || node.status === 'offline') return null;
  return colorBy === 'cpu' ? cpuFill(node.cpu) : VERSION_FILL[node.version];
}

// ============= SMALL PIECES =============

/** Product mark: a rack of nodes with one lit. */
function FleetMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--fl-brand)" />
      <g fill="var(--fl-brand-ink)">
        <rect x="7" y="7" width="6" height="6" rx="1.6" />
        <rect x="15" y="7" width="6" height="6" rx="1.6" opacity="0.5" />
        <rect x="7" y="15" width="6" height="6" rx="1.6" opacity="0.5" />
        <rect x="15" y="15" width="6" height="6" rx="1.6" />
      </g>
    </svg>
  );
}

function StatusSwatch({status}: {status: Status}) {
  return <span aria-hidden="true" {...stylex.props(s.swatch, STATUS_STYLE[status])} />;
}

function Sparkline({node, metric, tick}: {node: FleetNode; metric: number; tick: number}) {
  const points = useMemo(() => {
    const base = [node.cpu, node.memory, node.disk][metric];
    const swing = [16, 5, 1.2][metric];
    return Array.from({length: 32}, (_, i) => {
      const noise = hash(node.seed * 211 + metric * 977 + i + tick) - 0.5;
      const value = i === 31 ? base : base + noise * swing * 2;
      return Math.min(100, Math.max(0, value));
    });
  }, [node, metric, tick]);
  const line = points.map((v, i) => \`\${(i / 31) * 100},\${22 - (v / 100) * 20}\`).join(' ');
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.spark)}>
      <polygon points={\`0,24 \${line} 100,24\`} fill="var(--fl-brand)" opacity="0.12" />
      <polyline
        points={line}
        fill="none"
        stroke="var(--fl-brand)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// ============= DENSITY MAP =============

interface CellProps {
  node: FleetNode;
  colorBy: ColorBy;
  isDim: boolean;
  isPicked: boolean;
  isBusy: boolean;
  isTabStop: boolean;
  onPick: (id: string) => void;
  onHover: (id: string | null, element: HTMLElement | null) => void;
}

const NodeCell = memo(function NodeCell({
  node,
  colorBy,
  isDim,
  isPicked,
  isBusy,
  isTabStop,
  onPick,
  onHover,
}: CellProps) {
  const fill = isDim ? null : scaleFill(node, colorBy);
  return (
    <button
      type="button"
      data-cell={node.id}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={\`\${node.id}, \${STATUS_LABEL[node.status]}, \${node.owner}\`}
      aria-pressed={isPicked}
      onClick={() => onPick(node.id)}
      onPointerEnter={event =>
        event.pointerType === 'mouse' && onHover(node.id, event.currentTarget)
      }
      onPointerLeave={() => onHover(null, null)}
      onFocus={event =>
        event.currentTarget.matches(':focus-visible') && onHover(node.id, event.currentTarget)
      }
      onBlur={() => onHover(null, null)}
      {...stylex.props(
        s.cell,
        isDim ? s.cellDim : fill == null && STATUS_STYLE[node.status],
        isPicked && s.cellPicked,
        isBusy && s.cellBusy,
      )}
      style={fill == null ? undefined : {backgroundColor: fill}}
    />
  );
});

/** Arrow keys walk the squares; up and down go to the nearest square by eye. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (!event.key.startsWith('Arrow')) return;
  const cells = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-cell]')];
  const index = cells.indexOf(event.target as HTMLElement);
  if (index < 0) return;
  event.preventDefault();
  if (event.key === 'ArrowLeft') cells[Math.max(0, index - 1)].focus();
  if (event.key === 'ArrowRight') cells[Math.min(cells.length - 1, index + 1)].focus();
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  const sign = event.key === 'ArrowDown' ? 1 : -1;
  const from = cells[index].getBoundingClientRect();
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const cell of cells) {
    const rect = cell.getBoundingClientRect();
    const dy = (rect.top - from.top) * sign;
    if (dy < from.height / 2) continue;
    const score = dy + Math.abs(rect.left - from.left) * 2;
    if (score < bestScore) {
      best = cell;
      bestScore = score;
    }
  }
  best?.focus();
}

function HoverCard({node, anchor, tick}: {node: FleetNode; anchor: DOMRect; tick: number}) {
  const width = 232;
  const left = Math.min(
    window.innerWidth - width - 8,
    Math.max(8, anchor.left + anchor.width / 2 - width / 2),
  );
  const isBelow = anchor.top < 180;
  return (
    <div
      role="tooltip"
      {...stylex.props(s.hoverCard)}
      style={{
        left,
        top: isBelow ? anchor.bottom + 8 : undefined,
        bottom: isBelow ? undefined : window.innerHeight - anchor.top + 8,
      }}>
      <div {...stylex.props(s.mono, s.strong)}>{node.id}</div>
      <div {...stylex.props(s.hoverRow)}>
        <span {...stylex.props(s.statusText)}>
          <StatusSwatch status={node.status} />
          {STATUS_LABEL[node.status]}
        </span>
        <span>{ago(heartbeatOf(node, tick))} ago</span>
      </div>
      <div {...stylex.props(s.hoverRow)}>
        <span>{node.owner}</span>
        <span {...stylex.props(s.mono)}>{node.version}</span>
      </div>
      <div {...stylex.props(s.hoverRow)}>
        <span>CPU {node.cpu}%</span>
        <span>{node.sessions === 1 ? '1 session' : \`\${node.sessions} sessions\`}</span>
      </div>
    </div>
  );
}

/** Healthy nodes report again on refresh; unhealthy ones just get older. */
function heartbeatOf(node: FleetNode, tick: number): number {
  if (tick === 0 || node.heartbeat === 0) return node.heartbeat;
  if (node.status === 'degraded' || node.status === 'offline') return node.heartbeat + tick * 15;
  return 2 + Math.floor(hash(node.seed * 7 + tick * 31) * 40);
}

// ============= INSPECTOR =============

function NodeInspector({
  node,
  tick,
  isBusy,
  onClose,
  onRestart,
  onDrain,
  onUpgrade,
}: {
  node: FleetNode;
  tick: number;
  isBusy: boolean;
  onClose?: () => void;
  onRestart: () => void;
  onDrain: () => void;
  onUpgrade: () => void;
}) {
  const healthy = node.history.filter(slot => slot === 'online' || slot === 'draining').length;
  const metrics: [string, number][] = [
    ['CPU', node.cpu],
    ['Memory', node.memory],
    ['Disk', node.disk],
  ];
  const facts: [string, string][] = [
    ['Owner', node.owner],
    ['Region', \`\${REGION_NAME.get(node.region) ?? ''} (\${node.region})\`],
    ['Platform', node.platform],
    ['Agent', node.version === LATEST ? \`\${node.version}, latest\` : node.version],
    ['Last heartbeat', \`\${ago(heartbeatOf(node, tick))} ago\`],
    ['Uptime', uptime(node.uptimeHours)],
    ['Active sessions', String(node.sessions)],
  ];
  return (
    <div {...stylex.props(s.inspector)}>
      <div>
        <div {...stylex.props(s.inspectorHead)}>
          <Heading level={2} xstyle={s.inspectorId}>
            {node.id}
          </Heading>
          {onClose != null && (
            <span {...stylex.props(s.end)}>
              <IconButton
                label="Close"
                size="sm"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={onClose}
              />
            </span>
          )}
        </div>
        <span {...stylex.props(s.statusPill)}>
          <StatusSwatch status={node.status} />
          {isBusy ? 'Restarting' : STATUS_LABEL[node.status]}
        </span>
      </div>

      <div {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <span {...stylex.props(s.sectionTitle)}>Last 24 hours</span>
          <span>{((healthy / node.history.length) * 100).toFixed(1)}% healthy</span>
        </div>
        <div
          role="img"
          aria-label={\`\${healthy} of \${node.history.length} half-hour checks were healthy\`}
          {...stylex.props(s.strip)}>
          {node.history.map((slot, i) => (
            <span
              key={i}
              {...stylex.props(s.stripSlot)}
              style={{backgroundColor: STATUS_FILL[slot]}}
            />
          ))}
        </div>
        <div aria-hidden="true" {...stylex.props(s.stripAxis)}>
          <span>24h ago</span>
          <span>12h</span>
          <span>Now</span>
        </div>
      </div>

      <div>
        {metrics.map(([label, value], i) => (
          <div key={label} {...stylex.props(s.gauge)}>
            <span>{label}</span>
            {node.status === 'offline' && i < 2 ? (
              <span>No data</span>
            ) : (
              <Sparkline node={node} metric={i} tick={tick} />
            )}
            <span {...stylex.props(s.strong, s.end)}>
              {node.status === 'offline' && i < 2 ? '–' : \`\${value}%\`}
            </span>
          </div>
        ))}
      </div>

      <dl {...stylex.props(s.facts)}>
        {facts.map(([label, value]) => [
          <dt key={label} {...stylex.props(s.factLabel)}>
            {label}
          </dt>,
          <dd key={\`\${label}-v\`} {...stylex.props(s.factValue)}>
            {value}
          </dd>,
        ])}
      </dl>

      <div {...stylex.props(s.actions)}>
        <Button
          label="Restart"
          variant={node.status === 'online' ? 'secondary' : 'primary'}
          isDisabled={isBusy}
          icon={<Icon icon={RotateCwIcon} size="sm" />}
          onClick={onRestart}
        />
        <Button
          label={node.status === 'draining' ? 'Resume' : 'Drain'}
          isDisabled={isBusy || node.status === 'offline'}
          icon={<Icon icon={PowerIcon} size="sm" />}
          onClick={onDrain}
        />
        {node.version !== LATEST && (
          <div {...stylex.props(s.wide)}>
            <Button
              label={\`Upgrade to \${LATEST}\`}
              width="100%"
              isDisabled={isBusy || node.status === 'offline'}
              icon={<Icon icon={CircleArrowUpIcon} size="sm" />}
              onClick={onUpgrade}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ============= TABLE =============

type SortKey = 'status' | 'id' | 'owner' | 'version' | 'cpu' | 'heartbeat' | 'uptimeHours';
const COLUMNS: {key: SortKey; label: string; width?: number; isSecondary?: boolean}[] = [
  {key: 'id', label: 'Node'},
  {key: 'status', label: 'Status', width: 116},
  {key: 'owner', label: 'Owner', width: 148, isSecondary: true},
  {key: 'version', label: 'Agent', width: 88, isSecondary: true},
  {key: 'cpu', label: 'CPU', width: 136, isSecondary: true},
  {key: 'uptimeHours', label: 'Uptime', width: 96, isSecondary: true},
  {key: 'heartbeat', label: 'Heartbeat', width: 104},
];
const STATUS_RANK: Record<Status, number> = {offline: 0, degraded: 1, draining: 2, online: 3};
const ROWS_PER_PAGE = 20;

function NodeTable({
  nodes,
  pickedId,
  tick,
  onPick,
}: {
  nodes: FleetNode[];
  pickedId: string;
  tick: number;
  onPick: (id: string) => void;
}) {
  const [sort, setSort] = useState<{key: SortKey; isAscending: boolean}>({
    key: 'status',
    isAscending: true,
  });
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => {
    const read = (node: FleetNode) =>
      sort.key === 'status' ? STATUS_RANK[node.status] : node[sort.key];
    return [...nodes].sort((a, b) => {
      const x = read(a);
      const y = read(b);
      const order = x < y ? -1 : x > y ? 1 : a.seed - b.seed;
      return sort.isAscending ? order : -order;
    });
  }, [nodes, sort]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / ROWS_PER_PAGE));
  const current = Math.min(page, pageCount);

  return (
    <div {...stylex.props(s.panel, s.tableWrap)}>
      <table {...stylex.props(s.table)}>
        <thead>
          <tr>
            {COLUMNS.map(column => {
              const isSorted = sort.key === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    isSorted ? (sort.isAscending ? 'ascending' : 'descending') : undefined
                  }
                  {...stylex.props(s.th, column.isSecondary === true && s.secondary)}
                  style={{width: column.width}}>
                  <button
                    type="button"
                    onClick={() => {
                      setSort({key: column.key, isAscending: isSorted ? !sort.isAscending : true});
                      setPage(1);
                    }}
                    {...stylex.props(s.sortButton)}>
                    {column.label}
                    {isSorted &&
                      (sort.isAscending ? (
                        <ArrowUpIcon size={12} aria-hidden="true" />
                      ) : (
                        <ArrowDownIcon size={12} aria-hidden="true" />
                      ))}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE).map(node => (
            <tr
              key={node.id}
              onClick={() => onPick(node.id)}
              {...stylex.props(s.tr, node.id === pickedId && s.trOn)}>
              <td {...stylex.props(s.td)}>
                <button type="button" {...stylex.props(s.nodeButton)}>
                  {node.id}
                </button>
              </td>
              <td {...stylex.props(s.td)}>
                <span {...stylex.props(s.statusText)}>
                  <StatusSwatch status={node.status} />
                  {STATUS_LABEL[node.status]}
                </span>
              </td>
              <td {...stylex.props(s.td, s.secondary)}>{node.owner}</td>
              <td {...stylex.props(s.td, s.secondary, s.mono)} style={{fontSize: 12}}>
                {node.version}
              </td>
              <td {...stylex.props(s.td, s.secondary)}>
                {node.status === 'offline' ? (
                  'No data'
                ) : (
                  <span {...stylex.props(s.usage)}>
                    <span {...stylex.props(s.track)}>
                      <span
                        {...stylex.props(s.trackFill)}
                        style={{
                          display: 'block',
                          width: \`\${node.cpu}%\`,
                          backgroundColor: 'var(--fl-brand)',
                        }}
                      />
                    </span>
                    <span {...stylex.props(s.usageValue)}>{node.cpu}%</span>
                  </span>
                )}
              </td>
              <td {...stylex.props(s.td, s.secondary)}>{uptime(node.uptimeHours)}</td>
              <td {...stylex.props(s.td)}>{ago(heartbeatOf(node, tick))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {pageCount > 1 && (
        <div {...stylex.props(s.tableFoot)}>
          <Pagination
            size="sm"
            page={current}
            onChange={setPage}
            totalItems={sorted.length}
            pageSize={ROWS_PER_PAGE}
          />
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

type GroupBy = 'region' | 'platform' | 'owner';

const GROUP_OPTIONS = [
  {value: 'region', label: 'Group by region'},
  {value: 'platform', label: 'Group by platform'},
  {value: 'owner', label: 'Group by owner'},
];
const COLOR_OPTIONS = [
  {value: 'status', label: 'Color by status'},
  {value: 'cpu', label: 'Color by CPU'},
  {value: 'version', label: 'Color by agent'},
];
const PLATFORM_OPTIONS = [
  {value: 'all', label: 'All platforms'},
  ...PLATFORMS.map(value => ({value, label: value})),
];

export default function FleetNodeStatus() {
  const isDocked = useMediaQuery('(min-width: 1100px)', true);
  const isCompact = useMediaQuery('(max-width: 720px)');

  const [nodes, setNodes] = useState(FLEET);
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [view, setView] = useState('map');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [platform, setPlatform] = useState('all');
  const [version, setVersion] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<GroupBy>('region');
  const [colorBy, setColorBy] = useState<ColorBy>('status');
  const [pickedId, setPickedId] = useState(RACK[0].id);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [tick, setTick] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hover, setHover] = useState<{id: string; anchor: DOMRect} | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const byId = useMemo(() => new Map(nodes.map(node => [node.id, node])), [nodes]);
  const picked = byId.get(pickedId) ?? nodes[0];

  // Everything except status, so the status counters keep honest totals.
  const scoped = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    return nodes.filter(node => {
      if (platform !== 'all' && node.platform !== platform) return false;
      if (version != null && node.version !== version) return false;
      if (owner != null && node.owner !== owner) return false;
      const haystack =
        \`\${node.id} \${node.owner} \${node.platform} \${node.version} \${REGION_NAME.get(node.region)}\`.toLowerCase();
      return words.every(word => haystack.includes(word));
    });
  }, [nodes, query, platform, version, owner]);
  const visible = useMemo(
    () => (status == null ? scoped : scoped.filter(node => node.status === status)),
    [scoped, status],
  );
  const visibleIds = useMemo(() => new Set(visible.map(node => node.id)), [visible]);
  const isFiltered = visible.length !== nodes.length;

  const counts = useMemo(() => {
    const result: Record<Status, number> = {online: 0, degraded: 0, offline: 0, draining: 0};
    for (const node of scoped) result[node.status]++;
    return result;
  }, [scoped]);
  const reporting = scoped.length - counts.offline - counts.degraded;
  const availability = scoped.length === 0 ? 0 : (reporting / scoped.length) * 100;

  const groups = useMemo(() => {
    const keys =
      groupBy === 'region'
        ? REGIONS.map(r => r.id)
        : groupBy === 'platform'
          ? PLATFORMS
          : OWNERS;
    return keys
      .map(key => ({
        key,
        title: groupBy === 'region' ? (REGION_NAME.get(key) ?? key) : key,
        nodes: nodes.filter(node => node[groupBy] === key),
      }))
      .filter(group => group.nodes.length > 0);
  }, [nodes, groupBy]);

  const log = (nodeId: string, text: string, next: Status) =>
    setEvents(current => [
      {id: \`live-\${current.length}\`, nodeId, text, when: 'now', status: next},
      ...current,
    ]);
  const patch = (id: string, change: Partial<FleetNode>) =>
    setNodes(current => current.map(node => (node.id === id ? {...node, ...change} : node)));

  const pick = useCallback((id: string) => {
    setPickedId(id);
    setIsDrawerOpen(true);
  }, []);
  const onHover = useCallback((id: string | null, element: HTMLElement | null) => {
    setHover(id == null || element == null ? null : {id, anchor: element.getBoundingClientRect()});
  }, []);

  const restart = () => {
    const {id, seed} = picked;
    setBusyIds(current => [...current, id]);
    timers.current.push(
      setTimeout(() => {
        setBusyIds(current => current.filter(busy => busy !== id));
        setNodes(current =>
          current.map(node =>
            node.id === id
              ? {
                  ...node,
                  status: 'online',
                  heartbeat: 1,
                  uptimeHours: 1,
                  sessions: 0,
                  cpu: 6 + Math.round(hash(seed) * 10),
                  memory: 18 + Math.round(hash(seed + 1) * 12),
                  history: [...node.history.slice(1), 'online'],
                }
              : node,
          ),
        );
        log(id, 'Restarted', 'online');
      }, 1600),
    );
  };
  const drain = () => {
    const next: Status = picked.status === 'draining' ? 'online' : 'draining';
    patch(picked.id, {status: next, history: [...picked.history.slice(0, -1), next]});
    log(picked.id, next === 'draining' ? 'Drain started' : 'Resumed', next);
  };
  const upgrade = () => {
    patch(picked.id, {version: LATEST});
    log(picked.id, \`Upgraded to \${LATEST}\`, picked.status);
  };
  const refresh = () => {
    setIsRefreshing(true);
    timers.current.push(
      setTimeout(() => {
        setIsRefreshing(false);
        setTick(n => n + 1);
      }, 700),
    );
  };
  const reset = () => {
    setQuery('');
    setStatus(null);
    setPlatform('all');
    setVersion(null);
    setOwner(null);
  };

  const inspector = (onClose?: () => void) => (
    <NodeInspector
      node={picked}
      tick={tick}
      isBusy={busyIds.includes(picked.id)}
      onClose={onClose}
      onRestart={restart}
      onDrain={drain}
      onUpgrade={upgrade}
    />
  );
  const tabStopId = visibleIds.has(pickedId) ? pickedId : visible[0]?.id;
  const hoveredNode = hover == null ? undefined : byId.get(hover.id);

  const legend =
    colorBy === 'status'
      ? STATUSES.map(value => ({
          key: value,
          label: isCompact ? STATUS_LABEL[value] : STATUS_MEANING[value],
          swatch: <StatusSwatch status={value} />,
        }))
      : colorBy === 'cpu'
        ? [0, 20, 40, 60, 80].map(value => ({
            key: String(value),
            label: value === 80 ? '80%+' : \`\${value}–\${value + 20}%\`,
            swatch: (
              <span {...stylex.props(s.swatch)} style={{backgroundColor: cpuFill(value)}} />
            ),
          }))
        : VERSIONS.map(value => ({
            key: value,
            label: value,
            swatch: (
              <span {...stylex.props(s.swatch)} style={{backgroundColor: VERSION_FILL[value]}} />
            ),
          }));

  const mapView = (
    <>
      <div
        role="group"
        aria-label="Fleet map. Use arrow keys to move between nodes."
        onKeyDown={moveFocus}
        {...stylex.props(s.groups)}>
        {groups.map(group => {
          const down = group.nodes.filter(
            node => node.status === 'offline' || node.status === 'degraded',
          ).length;
          const matching = group.nodes.filter(node => visibleIds.has(node.id)).length;
          return (
            <section key={group.key} aria-label={group.title} {...stylex.props(s.panel)}>
              <div {...stylex.props(s.panelHead)}>
                <Heading level={3} xstyle={s.panelTitle}>
                  {group.title}
                </Heading>
                {groupBy === 'region' && <span {...stylex.props(s.mono)}>{group.key}</span>}
                <span {...stylex.props(s.panelEnd)}>
                  {isFiltered ? (
                    <span {...stylex.props(matching > 0 && s.strong)}>{matching} of </span>
                  ) : (
                    down > 0 && (
                      <span {...stylex.props(down / group.nodes.length > 0.1 && s.panelAlert)}>
                        {down} unhealthy
                        {', '}
                      </span>
                    )
                  )}
                  {group.nodes.length} nodes
                </span>
              </div>
              <div {...stylex.props(s.groupBody)}>
                <div {...stylex.props(s.cells)}>
                  {group.nodes.map(node => (
                    <NodeCell
                      key={node.id}
                      node={node}
                      colorBy={colorBy}
                      isDim={!visibleIds.has(node.id)}
                      isPicked={node.id === pickedId}
                      isBusy={busyIds.includes(node.id)}
                      isTabStop={node.id === tabStopId}
                      onPick={pick}
                      onHover={onHover}
                    />
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div {...stylex.props(s.lists)}>
        <section aria-label="Agent versions" {...stylex.props(s.panel, s.tableWrap)}>
          <div {...stylex.props(s.panelHead)}>
            <Heading level={3} xstyle={s.panelTitle}>
              Agent versions
            </Heading>
            <span {...stylex.props(s.panelEnd)}>{LATEST} is latest</span>
          </div>
          {VERSIONS.map(value => {
            const count = nodes.filter(node => node.version === value).length;
            const share = (count / nodes.length) * 100;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={version === value}
                onClick={() => setVersion(version === value ? null : value)}
                {...stylex.props(s.listRow, version === value && s.listRowOn)}>
                <span {...stylex.props(s.mono, s.strong)} style={{fontSize: 12, width: 48}}>
                  {value}
                </span>
                <span {...stylex.props(s.track)}>
                  <span
                    {...stylex.props(s.trackFill)}
                    style={{
                      display: 'block',
                      width: \`\${share}%\`,
                      backgroundColor: VERSION_FILL[value],
                    }}
                  />
                </span>
                <span {...stylex.props(s.end)} style={{width: 80}}>
                  {count} ({share.toFixed(0)}%)
                </span>
              </button>
            );
          })}
        </section>
        <section aria-label="Recent changes" {...stylex.props(s.panel, s.tableWrap)}>
          <div {...stylex.props(s.panelHead)}>
            <Heading level={3} xstyle={s.panelTitle}>
              Recent changes
            </Heading>
          </div>
          {events.slice(0, 5).map(event => (
            <button
              key={event.id}
              type="button"
              onClick={() => pick(event.nodeId)}
              {...stylex.props(s.listRow)}>
              <StatusSwatch status={event.status} />
              <span {...stylex.props(s.eventNode)}>{event.nodeId}</span>
              <span {...stylex.props(s.counterLabel)}>{event.text}</span>
              <span {...stylex.props(s.end)}>{event.when}</span>
            </button>
          ))}
        </section>
      </div>
    </>
  );

  const ownersView = (
    <div {...stylex.props(s.panel, s.tableWrap)}>
      <div {...stylex.props(s.panelHead)}>
        <Heading level={3} xstyle={s.panelTitle}>
          Owners
        </Heading>
        <span {...stylex.props(s.panelEnd)}>Least healthy first</span>
      </div>
      {OWNERS.map(name => {
        const mine = visible.filter(node => node.owner === name);
        const healthy = mine.filter(
          node => node.status === 'online' || node.status === 'draining',
        ).length;
        return {name, mine, share: mine.length === 0 ? 1 : healthy / mine.length};
      })
        .filter(row => row.mine.length > 0)
        .sort((a, b) => a.share - b.share || b.mine.length - a.mine.length)
        .map(({name, mine, share}) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setOwner(name);
              setView('map');
            }}
            aria-label={\`Show \${name}'s \${mine.length} nodes on the map\`}
            {...stylex.props(s.listRow, s.ownerRow)}>
            <Avatar name={name} size={24} />
            <span {...stylex.props(s.strong, s.counterLabel)}>{name}</span>
            <span {...stylex.props(s.ownerCells)}>
              {[...mine]
                .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status])
                .map(node => (
                  <span
                    key={node.id}
                    {...stylex.props(s.ownerCell, STATUS_STYLE[node.status])}
                    style={node.status === 'offline' ? {borderWidth: 1.5} : undefined}
                  />
                ))}
            </span>
            <span {...stylex.props(s.end)}>
              <span {...stylex.props(s.strong)}>{(share * 100).toFixed(0)}%</span> of{' '}
              {mine.length}
            </span>
          </button>
        ))}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <FleetMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} style={{fontSize: 16, lineHeight: '20px'}}>
                  Agent fleet
                </Heading>
                <span {...stylex.props(s.caption)}>
                  {nodes.length} nodes, refreshed {tick === 0 ? '12s ago' : 'just now'}
                </span>
              </div>
              <div {...stylex.props(s.views)}>
                <SegmentedControl
                  label="View"
                  layout={isCompact ? 'fill' : 'hug'}
                  value={view}
                  onChange={setView}>
                  <SegmentedControlItem value="map" label="Map" />
                  <SegmentedControlItem value="table" label="Table" />
                  <SegmentedControlItem value="owners" label="Owners" />
                </SegmentedControl>
              </div>
              <IconButton
                label="Refresh"
                tooltip="Refresh"
                variant="ghost"
                isDisabled={isRefreshing}
                icon={
                  <span {...stylex.props(isRefreshing && s.spinning)}>
                    <Icon icon={RefreshCwIcon} size="sm" />
                  </span>
                }
                onClick={refresh}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" onScroll={() => setHover(null)}>
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.summary)}>
                <div>
                  <div {...stylex.props(s.availability)}>
                    {scoped.length === 0 ? '–' : availability.toFixed(1)}
                    <span {...stylex.props(s.availabilityUnit)}>%</span>
                  </div>
                  <div {...stylex.props(s.availabilityNote)}>
                    {reporting} of {scoped.length} nodes healthy
                  </div>
                </div>
                <div>
                  <div aria-hidden="true" {...stylex.props(s.meter)}>
                    {STATUSES.map(value =>
                      counts[value] === 0 ? null : (
                        <span
                          key={value}
                          {...stylex.props(s.meterPart)}
                          style={{
                            flexGrow: counts[value],
                            backgroundColor: STATUS_FILL[value],
                            opacity: status == null || status === value ? 1 : 0.25,
                          }}
                        />
                      ),
                    )}
                  </div>
                  <div role="group" aria-label="Filter by status" {...stylex.props(s.counters)}>
                    {STATUSES.map(value => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={status === value}
                        onClick={() => setStatus(status === value ? null : value)}
                        {...stylex.props(s.counter, status === value && s.counterOn)}>
                        <StatusSwatch status={value} />
                        <span {...stylex.props(s.counterValue)}>{counts[value]}</span>
                        <span {...stylex.props(s.counterLabel)}>{STATUS_LABEL[value]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div {...stylex.props(s.toolbar)}>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search nodes"
                    isLabelHidden
                    hasClear
                    width="100%"
                    startIcon={SearchIcon}
                    placeholder={isCompact ? 'Search nodes' : 'Search by node, owner, or region'}
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                <Selector
                  label="Platform"
                  isLabelHidden
                  options={PLATFORM_OPTIONS}
                  value={platform}
                  onChange={setPlatform}
                />
                {view === 'map' && (
                  <>
                    <Selector
                      label="Group by"
                      isLabelHidden
                      options={GROUP_OPTIONS}
                      value={groupBy}
                      onChange={value => setGroupBy(value as GroupBy)}
                    />
                    <Selector
                      label="Color by"
                      isLabelHidden
                      options={COLOR_OPTIONS}
                      value={colorBy}
                      onChange={value => setColorBy(value as ColorBy)}
                    />
                  </>
                )}
              </div>

              {(view === 'map' || isFiltered) && (
                <div {...stylex.props(s.legend)}>
                  {isFiltered && (
                    <span role="status" {...stylex.props(s.matchNote)}>
                      {visible.length} of {nodes.length} nodes match
                      {owner != null && (
                        <Token size="sm" label={owner} onRemove={() => setOwner(null)} />
                      )}
                      {version != null && (
                        <Token size="sm" label={version} onRemove={() => setVersion(null)} />
                      )}
                      <Button label="Clear filters" size="sm" variant="ghost" onClick={reset} />
                    </span>
                  )}
                  {view === 'map' &&
                    legend.map(item => (
                      <span key={item.key} {...stylex.props(s.legendItem)}>
                        {item.swatch}
                        {item.label}
                      </span>
                    ))}
                </div>
              )}

              {visible.length === 0 ? (
                <div {...stylex.props(s.panel)} style={{padding: 'var(--spacing-8)'}}>
                  <EmptyState
                    icon={<Icon icon={ServerOffIcon} size="lg" />}
                    title="No nodes match"
                    description="Try another search, or clear the filters."
                    actions={<Button label="Clear filters" onClick={reset} />}
                  />
                </div>
              ) : view === 'map' ? (
                mapView
              ) : view === 'table' ? (
                <NodeTable nodes={visible} pickedId={pickedId} tick={tick} onPick={pick} />
              ) : (
                ownersView
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={336}
              padding={5}
              role="complementary"
              label="Node details"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {inspector()}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isDrawerOpen && !isDocked}
        onOpenChange={setIsDrawerOpen}
        width={340}
        padding={0}
        label="Node details">
        <div {...stylex.props(s.drawerBody)}>{inspector(() => setIsDrawerOpen(false))}</div>
      </Drawer>
      {hover != null && hoveredNode != null && (
        <HoverCard node={hoveredNode} anchor={hover.anchor} tick={tick} />
      )}
    </div>
  );
}
`;export{e as default};