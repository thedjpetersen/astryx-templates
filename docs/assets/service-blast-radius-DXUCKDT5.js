var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Service Blast Radius — take any service down and watch the failure climb to
 * the people using the product, then see which fallback would have stopped it.
 *
 * Frame: LayoutHeader (mark, title, fail-several switch, clear) |
 * LayoutContent: the service graph, people at the top and data at the bottom,
 * over a timeline of when each service was hit | LayoutPanel end 360: the
 * impact, fallbacks to try, and every service ranked by its blast radius.
 *
 * Each edge says what share of a caller's requests need the service below it
 * and how long the caller takes to notice. A service's failure rate at any
 * second follows from its dependencies, so scrubbing time, adding a fallback,
 * and failing something else all recompute the same model.
 *
 * Interaction: click a service to fail it, again to bring it back. Hover shows
 * its direct links. Play replays the spread; the timeline can be dragged.
 *
 * Responsive contract:
 * - >=1080px: graph left, panel docked right.
 * - <1080px: one column, panel content below the graph.
 * - Narrow graphs switch to short names; at <=640px the whole graph still fits
 *   the screen, so nothing pans.
 *
 * Fixture policy: fixed services, traffic, shares, and delays. No clocks or
 * randomness; requestAnimationFrame only advances the replay.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {
  DatabaseIcon,
  GlobeIcon,
  HeadsetIcon,
  LandmarkIcon,
  PauseIcon,
  RotateCcwIcon,
  SmartphoneIcon,
  StoreIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Service {
  id: string;
  short: string;
  /** Row from the top, and position across it from 0 to 1. */
  row: number;
  x: number;
  icon?: LucideIcon;
  /** Requests a second, for the things people use directly. */
  traffic?: number;
}

// Positions keep long links in the gaps between the lower rows.
const SERVICES: Service[] = [
  {id: 'Web shop', short: 'Web', row: 0, x: 0.17, icon: GlobeIcon, traffic: 5200},
  {id: 'Mobile app', short: 'App', row: 0, x: 0.42, icon: SmartphoneIcon, traffic: 3800},
  {id: 'Seller hub', short: 'Sellers', row: 0, x: 0.67, icon: StoreIcon, traffic: 640},
  {id: 'Support desk', short: 'Support', row: 0, x: 0.9, icon: HeadsetIcon, traffic: 120},
  {id: 'storefront-api', short: 'store api', row: 1, x: 0.2},
  {id: 'mobile-api', short: 'app api', row: 1, x: 0.46},
  {id: 'seller-api', short: 'seller api', row: 1, x: 0.72},
  {id: 'recommendations', short: 'recs', row: 2, x: 0.084},
  {id: 'search', short: 'search', row: 2, x: 0.25},
  {id: 'catalog', short: 'catalog', row: 2, x: 0.417},
  {id: 'checkout', short: 'checkout', row: 2, x: 0.583},
  {id: 'accounts', short: 'accounts', row: 2, x: 0.75},
  {id: 'notifications', short: 'notify', row: 2, x: 0.916},
  {id: 'cart', short: 'cart', row: 3, x: 0.28},
  {id: 'payments', short: 'payments', row: 3, x: 0.53},
  {id: 'orders', short: 'orders', row: 3, x: 0.835},
  {id: 'pricing', short: 'pricing', row: 4, x: 0.22},
  {id: 'inventory', short: 'stock', row: 4, x: 0.64},
  {id: 'card-network', short: 'cards', row: 4, x: 0.835, icon: LandmarkIcon},
  {id: 'search-index', short: 'index', row: 5, x: 0.084, icon: DatabaseIcon},
  {id: 'cache', short: 'cache', row: 5, x: 0.417, icon: DatabaseIcon},
  {id: 'catalog-db', short: 'catalog db', row: 5, x: 0.25, icon: DatabaseIcon},
  {id: 'orders-db', short: 'orders db', row: 5, x: 0.583, icon: DatabaseIcon},
  {id: 'users-db', short: 'users db', row: 5, x: 0.75, icon: DatabaseIcon},
  {id: 'queue', short: 'queue', row: 5, x: 0.916, icon: DatabaseIcon},
];
const ROWS = 6;
const BY_ID = new Map(SERVICES.map(service => [service.id, service]));
const SURFACES = SERVICES.filter(service => service.traffic != null);
const INTERNAL = SERVICES.filter(service => service.traffic == null);
const TOTAL_TRAFFIC = SURFACES.reduce((a, service) => a + (service.traffic ?? 0), 0);

interface Edge {
  id: string;
  from: string;
  to: string;
  /** Share of the caller's requests that need this dependency. */
  share: number;
  /** Seconds until the caller's own requests start to fail. */
  delay: number;
  hasFallback: boolean;
}

const edge = (from: string, to: string, share: number, delay: number, hasFallback = false): Edge => ({
  id: \`\${from}>\${to}\`,
  from,
  to,
  share,
  delay,
  hasFallback,
});

const EDGES: Edge[] = [
  edge('Web shop', 'storefront-api', 1, 2),
  edge('Mobile app', 'mobile-api', 1, 3),
  edge('Seller hub', 'seller-api', 1, 2),
  edge('Support desk', 'accounts', 0.6, 6),
  edge('Support desk', 'orders', 0.8, 6),
  edge('storefront-api', 'catalog', 0.7, 4),
  edge('storefront-api', 'search', 0.35, 5),
  edge('storefront-api', 'recommendations', 0.4, 3, true),
  edge('storefront-api', 'cart', 0.3, 5),
  edge('storefront-api', 'checkout', 0.12, 8),
  edge('storefront-api', 'accounts', 0.5, 4),
  edge('mobile-api', 'catalog', 0.6, 6),
  edge('mobile-api', 'cart', 0.3, 7),
  edge('mobile-api', 'checkout', 0.15, 9),
  edge('mobile-api', 'accounts', 0.8, 5),
  edge('mobile-api', 'notifications', 0.1, 8, true),
  edge('seller-api', 'catalog', 0.5, 6),
  edge('seller-api', 'orders', 0.6, 5),
  edge('seller-api', 'accounts', 0.9, 4),
  edge('seller-api', 'payments', 0.2, 9),
  edge('recommendations', 'search-index', 0.7, 6),
  edge('recommendations', 'cache', 0.5, 2),
  edge('search', 'search-index', 1, 3),
  edge('search', 'catalog', 0.3, 7, true),
  edge('catalog', 'catalog-db', 0.4, 10),
  edge('catalog', 'cache', 0.9, 3, true),
  edge('checkout', 'cart', 1, 4),
  edge('checkout', 'payments', 0.95, 8),
  edge('checkout', 'orders', 1, 6),
  edge('accounts', 'cache', 0.8, 2),
  edge('accounts', 'users-db', 0.7, 8),
  edge('notifications', 'queue', 1, 12),
  edge('notifications', 'accounts', 0.4, 9, true),
  edge('cart', 'cache', 0.9, 2),
  edge('cart', 'pricing', 0.8, 6),
  edge('cart', 'inventory', 0.5, 7),
  edge('payments', 'card-network', 1, 14),
  edge('orders', 'orders-db', 1, 5),
  edge('orders', 'queue', 0.4, 12, true),
  edge('pricing', 'catalog-db', 0.5, 9),
  edge('pricing', 'cache', 0.6, 3, true),
  edge('inventory', 'orders-db', 0.9, 6),
];
const DEPENDENCIES = new Map(
  SERVICES.map(service => [service.id, EDGES.filter(item => item.from === service.id)]),
);
/** A fallback still loses a few requests while it kicks in. */
const FALLBACK_LEAK = 0.04;

// ============= MODEL =============

const carries = (item: Edge, fallbacks: string[]) =>
  item.share * (item.hasFallback || fallbacks.includes(item.id) ? FALLBACK_LEAK : 1);

/** Share of each service's requests failing, \`time\` seconds in. */
function failureAt(down: string[], fallbacks: string[], time: number): Map<string, number> {
  const memo = new Map<string, number>();
  const visit = (id: string, at: number): number => {
    if (at < 0) return 0;
    if (down.includes(id)) return 1;
    const key = \`\${id}@\${at}\`;
    const known = memo.get(key);
    if (known != null) return known;
    let ok = 1;
    for (const item of DEPENDENCIES.get(id) ?? []) {
      ok *= 1 - carries(item, fallbacks) * visit(item.to, at - item.delay);
    }
    memo.set(key, 1 - ok);
    return 1 - ok;
  };
  return new Map(SERVICES.map(service => [service.id, visit(service.id, time)]));
}

/** Second at which each service first feels it. Infinity when it never does. */
function arrivals(down: string[]): Map<string, number> {
  const memo = new Map<string, number>();
  const visit = (id: string): number => {
    if (down.includes(id)) return 0;
    const known = memo.get(id);
    if (known != null) return known;
    const first = Math.min(
      Infinity,
      ...(DEPENDENCIES.get(id) ?? []).map(item => visit(item.to) + item.delay),
    );
    memo.set(id, first);
    return first;
  };
  return new Map(SERVICES.map(service => [service.id, visit(service.id)]));
}

const SETTLED = 1000;

/** Share of all user requests that fail. */
function impactOf(levels: Map<string, number>): number {
  return (
    SURFACES.reduce((a, item) => a + (item.traffic ?? 0) * (levels.get(item.id) ?? 0), 0) /
    TOTAL_TRAFFIC
  );
}

/** A service counts as hit once one request in a hundred fails. */
const HIT = 0.01;
const percent = (level: number) => {
  const value = level * 100;
  return value > 0 && value < 1 ? '<1%' : \`\${Math.round(value)}%\`;
};
const whole = (n: number) => String(Math.round(n)).replace(/(\\d)(\\d{3})$/, '$1,$2');

// ============= STYLES =============

const PALETTE = {
  '--br-brand': 'light-dark(#D21F3C, #FF6B7D)',
  '--br-down': 'light-dark(#C5162F, #E5374F)',
  '--br-fill': 'light-dark(#FFC2C6, #7C2531)',
  '--br-ink': 'light-dark(#8E0F22, #FFB3BB)',
  '--br-edge': 'light-dark(#CBD4DC, #474D56)',
  '--br-safe': 'light-dark(#0B6B2B, #6FD58B)',
} as CSSProperties;

const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const flow = stylex.keyframes({to: {strokeDashoffset: -14}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 28},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto'},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-3)'},
  },
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  end: {textAlign: 'end'},

  // ---- graph ----
  graph: {position: 'relative'},
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none'},
  edge: {
    fill: 'none',
    stroke: 'var(--br-edge)',
    transitionProperty: 'opacity, stroke',
    transitionDuration: '140ms',
  },
  edgeLinked: {stroke: 'var(--color-text-primary)'},
  edgeFaded: {opacity: 0.25},
  // Moves from the failed service up to its caller.
  edgeFailing: {
    fill: 'none',
    stroke: 'var(--br-brand)',
    strokeDasharray: '8 6',
    animationName: {default: flow, [REDUCED]: 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  node: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: {default: 10, [COMPACT]: 8},
    backgroundColor: 'var(--color-background-card)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    transitionProperty: 'border-color, background-color, box-shadow, opacity',
    transitionDuration: '160ms',
    boxShadow: {default: 'var(--shadow-low)', ':hover': '0 0 0 2px var(--color-text-primary)'},
  },
  nodePeople: {borderRadius: {default: 22, [COMPACT]: 12}},
  nodeHit: {borderColor: 'var(--br-brand)'},
  nodeDown: {
    borderColor: 'var(--br-down)',
    backgroundColor: 'var(--br-down)',
    color: 'var(--color-on-dark)',
  },
  nodeFaded: {opacity: 0.45},
  gauge: {
    position: 'absolute',
    insetInlineStart: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'var(--br-fill)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  nodeName: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: {default: 13, [COMPACT]: 10},
    lineHeight: {default: '18px', [COMPACT]: '12px'},
    fontWeight: 600,
    whiteSpace: 'nowrap',
    letterSpacing: {default: 'normal', [COMPACT]: '-0.01em'},
  },
  nodeStatus: {
    position: 'relative',
    fontSize: {default: 12, [COMPACT]: 10},
    lineHeight: {default: '16px', [COMPACT]: '13px'},
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  statusHit: {color: 'var(--br-ink)', fontWeight: 600},
  statusDown: {color: 'inherit', fontWeight: 600},

  // ---- timeline ----
  timeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-5)',
    minHeight: 44,
  },
  timeline: {
    position: 'relative',
    flex: 1,
    minWidth: 0,
    height: 44,
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    userSelect: 'none',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 4,
  },
  rail: {
    position: 'absolute',
    insetInline: 0,
    top: 24,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-track)',
    overflow: 'hidden',
  },
  railFill: {height: '100%', backgroundColor: 'var(--br-brand)'},
  stop: {
    position: 'absolute',
    top: 16,
    width: 2,
    height: 8,
    marginInlineStart: -1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  stopHit: {backgroundColor: 'var(--br-brand)'},
  stopIcon: {
    position: 'absolute',
    top: 0,
    transform: 'translateX(-50%)',
    color: 'var(--color-text-secondary)',
    display: 'inline-flex',
  },
  stopIconHit: {color: 'var(--br-brand)'},
  thumb: {
    position: 'absolute',
    top: 17,
    width: 18,
    height: 18,
    borderRadius: 9,
    transform: 'translateX(-50%)',
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
  },
  time: {minWidth: 48, fontWeight: 600, fontSize: 15},

  // ---- side panel ----
  side: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  verdict: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600, textWrap: 'balance'},
  tally: {display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-2)'},
  big: {
    fontSize: 28,
    lineHeight: '36px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  hurt: {color: 'var(--br-brand)'},
  surface: {
    display: 'grid',
    gridTemplateColumns: '20px 92px minmax(0, 1fr) 40px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    minHeight: 28,
    fontSize: 13,
  },
  bar: {
    display: 'block',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  barFill: {
    display: 'block',
    height: '100%',
    backgroundColor: 'var(--br-brand)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  fallback: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 44,
    fontSize: 13,
    lineHeight: '18px',
  },
  fallbackText: {flex: 1, minWidth: 0},
  safe: {color: 'var(--br-safe)', fontWeight: 600},
  rank: {
    display: 'grid',
    gridTemplateColumns: '120px minmax(0, 1fr) 40px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: {default: 28, [COMPACT]: 40},
    paddingInline: 8,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  rankOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
});

// ============= HOOKS =============

function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (element == null) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

// ============= GRAPH =============

function Graph({
  levels,
  down,
  fallbacks,
  compact,
  onToggle,
}: {
  levels: Map<string, number>;
  down: string[];
  fallbacks: string[];
  compact: boolean;
  onToggle: (id: string) => void;
}) {
  const [ref, width] = useWidth(1000);
  const [hovered, setHovered] = useState<string | null>(null);
  const nodeWidth = compact ? 51 : Math.min(142, width / 6 - 10);
  // Long names and icons only fit in full-size boxes.
  const isTight = nodeWidth < 128;
  const nodeHeight = compact ? 36 : 46;
  const rowGap = compact ? 78 : 108;
  const height = rowGap * (ROWS - 1) + nodeHeight;
  const place = (service: Service) => ({
    x: Math.min(width - nodeWidth / 2, Math.max(nodeWidth / 2, service.x * width)),
    y: service.row * rowGap,
  });
  const linked = new Set(
    hovered == null
      ? []
      : EDGES.filter(item => item.from === hovered || item.to === hovered).flatMap(item => [
          item.from,
          item.to,
        ]),
  );

  return (
    <div ref={ref} style={{height}} {...stylex.props(s.graph)}>
      <svg aria-hidden="true" {...stylex.props(s.svg)}>
        {EDGES.map(item => {
          const from = place(BY_ID.get(item.from) ?? SERVICES[0]);
          const to = place(BY_ID.get(item.to) ?? SERVICES[0]);
          // Drawn from the dependency up, the way a failure travels.
          const y0 = to.y;
          const y1 = from.y + nodeHeight;
          const bend = Math.min(60, (y0 - y1) / 2);
          const reach = (nodeWidth / 2) * Math.sign(from.x - to.x);
          const path =
            from.y === to.y
              ? \`M\${to.x + reach},\${to.y + nodeHeight / 2}H\${from.x - reach}\`
              : \`M\${to.x},\${y0}C\${to.x},\${y0 - bend} \${from.x},\${y1 + bend} \${from.x},\${y1}\`;
          const isLinked = item.from === hovered || item.to === hovered;
          const load = carries(item, fallbacks) * (levels.get(item.to) ?? 0);
          const isSafe = item.hasFallback || fallbacks.includes(item.id);
          return (
            <g key={item.id}>
              <path
                d={path}
                strokeWidth={compact ? 1 : 1 + item.share}
                strokeDasharray={isSafe ? '2 4' : undefined}
                {...stylex.props(
                  s.edge,
                  isLinked && s.edgeLinked,
                  hovered != null && !isLinked && s.edgeFaded,
                )}
              />
              {load > HIT && (
                <path
                  d={path}
                  strokeWidth={(compact ? 1 : 1.5) + load * (compact ? 2 : 3.5)}
                  opacity={hovered != null && !isLinked ? 0.2 : 0.35 + load * 0.65}
                  {...stylex.props(s.edgeFailing)}
                />
              )}
            </g>
          );
        })}
      </svg>
      {SERVICES.map(service => {
        const {x, y} = place(service);
        const level = levels.get(service.id) ?? 0;
        const isDown = down.includes(service.id);
        const isHit = !isDown && level > HIT;
        const status = isDown ? 'Down' : isHit ? (compact ? percent(level) : \`\${percent(level)} failing\`) : 'OK';
        return (
          <button
            key={service.id}
            type="button"
            aria-pressed={isDown}
            aria-label={\`\${service.id}, \${status}\`}
            onClick={() => onToggle(service.id)}
            onPointerEnter={event => event.pointerType === 'mouse' && setHovered(service.id)}
            onPointerLeave={() => setHovered(null)}
            onFocus={event => event.currentTarget.matches(':focus-visible') && setHovered(service.id)}
            onBlur={() => setHovered(null)}
            style={{left: x - nodeWidth / 2, top: y, width: nodeWidth, height: nodeHeight}}
            {...stylex.props(
              s.node,
              service.traffic != null && s.nodePeople,
              isHit && s.nodeHit,
              isDown && s.nodeDown,
              hovered != null && hovered !== service.id && !linked.has(service.id) && s.nodeFaded,
            )}>
            {isHit && <span style={{width: \`\${level * 100}%\`}} {...stylex.props(s.gauge)} />}
            <span {...stylex.props(s.nodeName)}>
              {service.icon != null && !isTight && (
                <Icon icon={service.icon} size="xsm" color="inherit" />
              )}
              {isTight ? service.short : service.id}
            </span>
            <span {...stylex.props(s.nodeStatus, isHit && s.statusHit, isDown && s.statusDown)}>
              {status}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= TIMELINE =============

function Timeline({
  time,
  end,
  stops,
  levels,
  onScrub,
}: {
  time: number;
  end: number;
  stops: [Service, number][];
  levels: Map<string, number>;
  onScrub: (time: number) => void;
}) {
  const [ref, width] = useWidth(900);
  const left = (at: number) => \`\${(at / end) * 100}%\`;
  // Two apps can go down in the same second; keep their icons side by side.
  let lastIcon = -Infinity;
  const iconLeft = (at: number) => {
    lastIcon = Math.max((at / end) * width, lastIcon + 16);
    return lastIcon;
  };
  const scrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onScrub(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * end);
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const by = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5}[event.key];
    if (by == null) return;
    event.preventDefault();
    onScrub(Math.min(end, Math.max(0, Math.round(time) + by)));
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Seconds since the failure"
      aria-valuemin={0}
      aria-valuemax={end}
      aria-valuenow={Math.round(time)}
      aria-valuetext={\`\${Math.round(time)} seconds, \${percent(impactOf(levels))} of requests failing\`}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        scrub(event);
      }}
      onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && scrub(event)}
      {...stylex.props(s.timeline)}>
      {stops.map(([service, at]) =>
        service.icon != null && service.traffic != null ? (
          <span
            key={service.id}
            title={\`\${service.id}, \${at} s\`}
            style={{left: iconLeft(at)}}
            {...stylex.props(s.stopIcon, at <= time && s.stopIconHit)}>
            <Icon icon={service.icon} size="xsm" color="inherit" />
          </span>
        ) : (
          <span
            key={service.id}
            title={\`\${service.id}, \${at} s\`}
            style={{left: left(at)}}
            {...stylex.props(s.stop, at <= time && s.stopHit)}
          />
        ),
      )}
      <div {...stylex.props(s.rail)}>
        <div style={{width: left(time)}} {...stylex.props(s.railFill)} />
      </div>
      <div style={{left: left(time)}} {...stylex.props(s.thumb)} />
    </div>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--br-brand)" />
      <g fill="none" stroke="var(--color-background-card)" strokeWidth="1.8">
        <circle cx="14" cy="19" r="2.4" fill="var(--color-background-card)" />
        <path d="M9.2 14.5a6.6 6.6 0 0 1 9.6 0M6.2 11a11 11 0 0 1 15.6 0" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function namesOf(list: string[]): string {
  if (list.length === 1) return \`\${list[0]} is down\`;
  if (list.length === 2) return \`\${list[0]} and \${list[1]} are down\`;
  return \`\${list.length} services are down\`;
}

export default function ServiceBlastRadius() {
  const stacked = useMediaQuery('(max-width: 1079px)');
  const compact = useMediaQuery('(max-width: 640px)');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [down, setDown] = useState(['cache']);
  const [fallbacks, setFallbacks] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  /** null means the failure has finished spreading. */
  const [time, setTime] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const settled = useMemo(() => failureAt(down, fallbacks, SETTLED), [down, fallbacks]);
  const stops = useMemo(() => {
    const first = arrivals(down);
    return SERVICES.map((service): [Service, number] => [service, first.get(service.id) ?? Infinity])
      .filter(([service, at]) => at < Infinity && (settled.get(service.id) ?? 0) > HIT)
      .sort((a, b) => a[1] - b[1]);
  }, [down, settled]);
  // Long enough for every path to arrive, not only the first one.
  const end = useMemo(() => {
    const total = impactOf(settled);
    for (let at = 1; at < 90; at++) {
      if (impactOf(failureAt(down, fallbacks, at)) >= total - 0.0005) {
        return Math.max(10, at + 2, (stops.at(-1)?.[1] ?? 0) + 2);
      }
    }
    return 90;
  }, [down, fallbacks, settled, stops]);
  const now = Math.min(end, time ?? end);
  // Whole seconds are enough: every delay is a whole number.
  const second = Math.floor(now);
  const levels = useMemo(
    () => (second >= end ? settled : failureAt(down, fallbacks, second)),
    [down, fallbacks, second, end, settled],
  );

  useEffect(() => {
    if (!isPlaying) return;
    let previous = -1;
    let frame = requestAnimationFrame(function tick(stamp) {
      const step = previous < 0 ? 0 : (stamp - previous) / 1000;
      previous = stamp;
      // null means the replay already finished; a late frame must not restart it.
      setTime(current => (current == null ? null : Math.min(end, current + step * 7)));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, end]);
  useEffect(() => {
    if (isPlaying && time != null && time >= end) {
      setIsPlaying(false);
      setTime(null);
    }
  }, [isPlaying, time, end]);

  const replay = () => {
    if (reduced) {
      setTime(null);
      return;
    }
    setTime(0);
    setIsPlaying(true);
  };
  const toggle = (id: string) => {
    const next = down.includes(id)
      ? down.filter(item => item !== id)
      : isAdding
        ? [...down, id]
        : [id];
    setDown(next);
    if (next.length > 0) {
      replay();
    } else {
      setIsPlaying(false);
      setTime(null);
    }
  };

  const impact = impactOf(levels);
  const settledImpact = impactOf(settled);
  const hitCount = SERVICES.filter(service => (levels.get(service.id) ?? 0) > HIT).length;
  const checkout = levels.get('checkout') ?? 0;

  const options = useMemo(() => {
    if (down.length === 0) return [];
    return EDGES.filter(item => !item.hasFallback)
      // People cannot fall back to another app, so those edges stay as they are.
      .filter(item => BY_ID.get(item.from)?.traffic == null)
      .map(item => {
        const isOn = fallbacks.includes(item.id);
        const other = isOn ? fallbacks.filter(id => id !== item.id) : [...fallbacks, item.id];
        const gain = Math.abs(settledImpact - impactOf(failureAt(down, other, SETTLED)));
        return {item, isOn, gain};
      })
      .filter(option => option.isOn || option.gain > 0.005)
      .sort((a, b) => Number(b.isOn) - Number(a.isOn) || b.gain - a.gain)
      .slice(0, Math.max(4, fallbacks.length + 2));
  }, [down, fallbacks, settledImpact]);

  const ranking = useMemo(
    () =>
      INTERNAL.map(service => ({
        service,
        impact: impactOf(failureAt([service.id], fallbacks, SETTLED)),
      })).sort((a, b) => b.impact - a.impact),
    [fallbacks],
  );

  const side = (
    <div {...stylex.props(s.side)}>
      <div aria-live="polite">
        <h2 {...stylex.props(s.verdict)}>{down.length === 0 ? 'Everything is up' : namesOf(down)}</h2>
        {down.length === 0 && (
          <p {...stylex.props(s.note)}>Pick a service in the graph to take it down.</p>
        )}
        <div {...stylex.props(s.tally)}>
          <div>
            <div {...stylex.props(s.big, impact > HIT && s.hurt)}>{percent(impact)}</div>
            <div {...stylex.props(s.note, s.num)}>{whole(impact * TOTAL_TRAFFIC)} requests/s fail</div>
          </div>
          <div>
            <div {...stylex.props(s.big, checkout > HIT && s.hurt)}>{percent(checkout)}</div>
            <div {...stylex.props(s.note)}>of checkouts fail</div>
          </div>
        </div>
      </div>

      <div>
        <h2 {...stylex.props(s.sectionTitle)}>What people notice</h2>
        {SURFACES.map(service => {
          const level = levels.get(service.id) ?? 0;
          return (
            <div key={service.id} {...stylex.props(s.surface)}>
              {service.icon != null && <Icon icon={service.icon} size="sm" color="secondary" />}
              <span>{service.id}</span>
              <span {...stylex.props(s.bar)}>
                <span style={{width: \`\${level * 100}%\`}} {...stylex.props(s.barFill)} />
              </span>
              <span {...stylex.props(s.num, s.end)}>{percent(level)}</span>
            </div>
          );
        })}
      </div>

      {options.length > 0 && (
        <div>
          <h2 {...stylex.props(s.sectionTitle)}>Fallbacks to try</h2>
          {options.map(({item, isOn, gain}) => (
            <div key={item.id} {...stylex.props(s.fallback)}>
              <span {...stylex.props(s.fallbackText)}>
                {item.from} without {item.to}
                <br />
                <span {...stylex.props(s.num, isOn ? s.safe : s.note)}>
                  {isOn ? 'Saves' : 'Would save'} {whole(gain * TOTAL_TRAFFIC)} requests/s
                </span>
              </span>
              <Switch
                label={\`Let \${item.from} work without \${item.to}\`}
                isLabelHidden
                size="sm"
                value={isOn}
                onChange={() =>
                  setFallbacks(list =>
                    list.includes(item.id) ? list.filter(id => id !== item.id) : [...list, item.id],
                  )
                }
              />
            </div>
          ))}
        </div>
      )}

      <div>
        <h2 {...stylex.props(s.sectionTitle)}>Largest blast radius</h2>
        <p {...stylex.props(s.note)} style={{marginBottom: 4}}>
          Requests that fail when only this one is down
        </p>
        {ranking.map(({service, impact: reach}) => (
          <button
            key={service.id}
            type="button"
            aria-pressed={down.includes(service.id)}
            onClick={() => toggle(service.id)}
            {...stylex.props(s.rank, down.includes(service.id) && s.rankOn)}>
            <span>{service.id}</span>
            <span {...stylex.props(s.bar)}>
              <span style={{width: \`\${reach * 100}%\`}} {...stylex.props(s.barFill)} />
            </span>
            <span {...stylex.props(s.num, s.end)}>{percent(reach)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <Heading level={1} xstyle={s.title} style={{fontSize: 16, lineHeight: '24px'}}>
                Blast radius
              </Heading>
              <Switch
                label={compact ? 'Fail several' : 'Fail several at once'}
                size="sm"
                value={isAdding}
                onChange={setIsAdding}
              />
              <Button
                variant="ghost"
                size="sm"
                label={compact ? 'Clear' : 'Bring everything back'}
                isDisabled={down.length === 0}
                onClick={() => {
                  setDown([]);
                  setTime(null);
                  setIsPlaying(false);
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Service graph" {...stylex.props(s.panel)}>
                <Graph
                  levels={levels}
                  down={down}
                  fallbacks={fallbacks}
                  compact={compact}
                  onToggle={toggle}
                />
                <div {...stylex.props(s.timeRow)}>
                  {down.length === 0 ? (
                    <span {...stylex.props(s.note)}>
                      Lines join a service to what it needs. Dotted lines have a fallback.
                    </span>
                  ) : (
                    <>
                      <IconButton
                        variant="secondary"
                        size="sm"
                        label={isPlaying ? 'Pause' : 'Replay the spread'}
                        icon={<Icon icon={isPlaying ? PauseIcon : RotateCcwIcon} size="sm" />}
                        onClick={() => (isPlaying ? setIsPlaying(false) : replay())}
                      />
                      <Timeline
                        time={now}
                        end={end}
                        stops={stops}
                        levels={levels}
                        onScrub={value => {
                          setIsPlaying(false);
                          setTime(value);
                        }}
                      />
                      <span {...stylex.props(s.time, s.num, s.end)}>{second} s</span>
                    </>
                  )}
                </div>
                {down.length > 0 && (
                  <p {...stylex.props(s.note)}>
                    {hitCount} of {SERVICES.length} affected
                    {!compact && '. Dotted lines have a fallback.'}
                  </p>
                )}
              </section>
              {stacked && <section {...stylex.props(s.panel)}>{side}</section>}
            </div>
          </LayoutContent>
        }
        end={
          stacked ? undefined : (
            <LayoutPanel width={360} padding={5} hasDivider label="Impact">
              {side}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};