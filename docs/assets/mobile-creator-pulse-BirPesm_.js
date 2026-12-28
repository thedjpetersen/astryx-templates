var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Glowline — Creator Pulse. One day of a creator's numbers on a scrubbable clock.
 *
 * Frame: 60px header · full-bleed scrub chart · moment chips · two readings and
 *   the post that led that hour · four tabs.
 * Responsive contract: the chart is drawn in a 390-unit viewBox and scales with
 *   the column; from 480px up the column stays 430px wide and centered.
 * Container policy: the chart sits straight on the stage, readings use cards.
 * Fixture policy: 24 hourly counts, frozen at 11 PM. Every number on every tab
 *   is derived from the playhead hour, so totals always reconcile.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  ActivityIcon,
  AtSignIcon,
  BellIcon,
  ClockIcon,
  GalleryVerticalEndIcon,
  TrendingUpIcon,
  UsersIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';

const THEME = {
  '--brand': 'light-dark(#6A2FE0, #BBA2FF)',
  '--ring': 'light-dark(#6A2FE0, #BBA2FF)',
  '--glow-a': 'light-dark(#7B3FF2, #9B6BFF)',
  '--glow-b': 'light-dark(#F0466E, #FF6F91)',
  '--ahead': 'light-dark(#C9C4DA, #4A4756)',
  '--color-accent': 'light-dark(#6A2FE0, #BBA2FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B0B45)',
  '--color-accent-muted': 'light-dark(rgba(106,47,224,0.12), rgba(187,162,255,0.18))',
  '--stage': 'color-mix(in srgb, var(--brand) 3%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, var(--brand) 7%, var(--color-background-body))',
} as CSSProperties;

// ---------------------------------------------------------------------------
// PHONE STAGE — edge-to-edge on a phone, a hairlined 430px column on desktop.
// ---------------------------------------------------------------------------

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--page)',
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    WebkitFontSmoothing: 'antialiased',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  press: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.3,
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px) scale(0.97)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    minWidth: '44px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127,127,127,0.22)'},
    },
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time; a new one replaces the last, and each leaves on its own. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({id: seq.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function ToastDock({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.press, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TAB BAR
// ---------------------------------------------------------------------------

const tabStyles = stylex.create({
  bar: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    paddingInline: '8px',
    paddingBottom: 'env(safe-area-inset-bottom)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  tab: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    height: '60px',
    borderRadius: '14px',
    fontSize: '11px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--brand)'},
  badge: {
    position: 'absolute',
    top: '6px',
    insetInlineStart: 'calc(50% + 6px)',
    minWidth: '18px',
    height: '18px',
    paddingInline: '5px',
    borderRadius: '9px',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: '18px',
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
});

interface TabDef<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function TabBar<T extends string>({tabs, value, onChange}: {tabs: TabDef<T>[]; value: T; onChange: (id: T) => void}) {
  return (
    <nav aria-label="Sections" {...stylex.props(tabStyles.bar)}>
      {tabs.map(tab => {
        const isOn = tab.id === value;
        const badge = tab.badge ?? 0;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isOn ? 'page' : undefined}
            aria-label={badge > 0 ? \`\${tab.label}, \${badge} new\` : tab.label}
            {...stylex.props(shell.press, tabStyles.tab, isOn && tabStyles.tabOn)}
            onClick={() => onChange(tab.id)}>
            <Icon icon={tab.icon} size="md" />
            <span>{tab.label}</span>
            {badge > 0 && <span {...stylex.props(tabStyles.badge)}>{badge}</span>}
          </button>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

const NOW = 23;
const VIEWS = [
  300, 260, 220, 180, 180, 200, 340, 480, 570, 650, 700, 760, 810, 770, 730, 690, 830, 950, 1240, 2180, 1870, 1420,
  1060, 590,
];
const FOLLOWS = [2, 1, 0, -1, 0, 1, 3, 5, 6, 7, 8, 9, 10, 8, 7, 6, 9, 12, 18, 64, 41, 27, 15, 6];
const FOLLOWERS_AT_MIDNIGHT = 48000;

type PostId = 'golden' | 'studio' | 'night' | 'older';

interface Post {
  id: PostId;
  title: string;
  hour: number;
  posted: string;
}

const POSTS: Post[] = [
  {id: 'night', title: 'Night reel: pulse check', hour: 19, posted: 'Reel, 7:14 PM'},
  {id: 'studio', title: 'Studio collab teaser', hour: 9, posted: 'Video, 9:12 AM'},
  {id: 'golden', title: 'Golden hour warmup', hour: 7, posted: 'Photo set, 7:02 AM'},
  {id: 'older', title: 'Everything older', hour: 0, posted: '212 posts'},
];

/** How each hour's views split across posts. Shares in a row always sum to 1. */
function shares(hour: number): Record<PostId, number> {
  if (hour < 7) return {golden: 0, studio: 0, night: 0, older: 1};
  if (hour < 9) return {golden: 0.7, studio: 0, night: 0, older: 0.3};
  if (hour < 19) return {golden: 0.2, studio: 0.6, night: 0, older: 0.2};
  return {golden: 0.05, studio: 0.15, night: 0.7, older: 0.1};
}

interface Moment {
  hour: number;
  label: string;
  detail: string;
  icon: LucideIcon;
  post: PostId;
}

const MOMENTS: Moment[] = [
  {hour: 7, label: 'First post', detail: 'Golden hour warmup went out', icon: ClockIcon, post: 'golden'},
  {hour: 16, label: 'Mention', detail: '@wavetable tagged you', icon: AtSignIcon, post: 'studio'},
  {hour: 19, label: 'Reel drop', detail: 'Night reel took off', icon: TrendingUpIcon, post: 'night'},
];

interface AlertItem {
  id: string;
  hour: number;
  title: string;
  detail: string;
}

const ALERTS: AlertItem[] = [
  {id: 'views', hour: 19, title: 'Views nearly doubled at 7 PM', detail: '2,180 in an hour, up from 1,240'},
  {id: 'mention', hour: 16, title: '@wavetable mentioned you', detail: 'They have 212,000 followers'},
];

const CITIES = [
  {name: 'Atlanta', share: 18},
  {name: 'London', share: 11},
  {name: 'Lagos', share: 9},
  {name: 'Toronto', share: 6},
];

function sumTo(values: number[], hour: number): number {
  return values.slice(0, hour + 1).reduce((a, b) => a + b, 0);
}

function postViews(id: PostId, hour: number): number {
  let total = 0;
  for (let h = 0; h <= hour; h += 1) total += VIEWS[h] * shares(h)[id];
  return Math.round(total);
}

function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return \`\${h} \${hour < 12 ? 'AM' : 'PM'}\`;
}

const fmt = (n: number) => n.toLocaleString('en-US');

// ---------------------------------------------------------------------------
// ARTWORK — three original thumbnails, plus a stack for the archive.
// ---------------------------------------------------------------------------

function PostArt({id, size}: {id: PostId; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden style={{display: 'block', flexShrink: 0, borderRadius: size * 0.24}}>
      {id === 'golden' && (
        <>
          <rect width="64" height="64" fill="#FFB45E" />
          <rect width="64" height="26" fill="#FF8F6B" />
          <circle cx="40" cy="30" r="13" fill="#FFF0C2" />
          <path d="M0 44c14-12 26-8 36-2s18 4 28-4v26H0Z" fill="#B5486B" />
          <path d="M0 54c16-9 30-6 64-1v11H0Z" fill="#5C2A57" />
        </>
      )}
      {id === 'studio' && (
        <>
          <rect width="64" height="64" fill="#123A46" />
          <rect x="6" y="8" width="52" height="34" rx="6" fill="#1D5A66" />
          {[14, 22, 9, 28, 18, 24, 11].map((h, i) => (
            <rect key={i} x={11 + i * 6.4} y={25 - h / 2} width="3.4" height={h} rx="1.7" fill={i % 2 ? '#7CF0D2' : '#F6D365'} />
          ))}
          <circle cx="20" cy="53" r="5" fill="#F6D365" />
          <circle cx="44" cy="53" r="5" fill="#7CF0D2" />
        </>
      )}
      {id === 'night' && (
        <>
          <rect width="64" height="64" fill="#1A0B3B" />
          <circle cx="32" cy="32" r="22" fill="#4A1D96" />
          <circle cx="32" cy="32" r="14" fill="#F0466E" />
          <path d="M4 34h16l5-12 7 24 7-30 5 18h16" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'older' && (
        <>
          <rect width="64" height="64" fill="var(--color-background-muted)" />
          <rect x="18" y="12" width="28" height="6" rx="3" fill="var(--color-data-gray-2)" />
          <rect x="14" y="21" width="36" height="6" rx="3" fill="var(--color-data-gray-3)" />
          <rect x="10" y="30" width="44" height="24" rx="6" fill="var(--color-data-neutral)" />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCRUB CHART
// ---------------------------------------------------------------------------

const W = 390;
const PAD = 32;
const TOP = 66;
const BASE = 206;
const xAt = (hour: number) => PAD + (hour * (W - PAD * 2)) / 23;
const yAt = (views: number) => BASE - (views / 2180) * (BASE - TOP);

/** Monotone cubic: smooth between hours, and never higher or lower than the data. */
const LINE = (() => {
  const step = xAt(1) - xAt(0);
  const ys = VIEWS.map(yAt);
  const slope = ys.slice(1).map((y, i) => y - ys[i]);
  const tangent = ys.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === 23) return slope[22];
    const [l, r] = [slope[i - 1], slope[i]];
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  });
  let d = \`M\${xAt(0)} \${ys[0].toFixed(1)}\`;
  for (let i = 0; i < 23; i += 1) {
    const c1 = \`\${(xAt(i) + step / 3).toFixed(1)} \${(ys[i] + tangent[i] / 3).toFixed(1)}\`;
    const c2 = \`\${(xAt(i + 1) - step / 3).toFixed(1)} \${(ys[i + 1] - tangent[i + 1] / 3).toFixed(1)}\`;
    d += \`C\${c1} \${c2} \${xAt(i + 1).toFixed(1)} \${ys[i + 1].toFixed(1)}\`;
  }
  return d;
})();
const AREA = \`\${LINE}L\${xAt(23)} \${BASE}L\${xAt(0)} \${BASE}Z\`;

const chart = stylex.create({
  wrap: {
    position: 'relative',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    userSelect: 'none',
    borderRadius: '20px',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '-2px',
  },
  svg: {display: 'block', width: '100%', height: 'auto'},
  stopA: {stopColor: 'var(--glow-a)'},
  stopB: {stopColor: 'var(--glow-b)'},
  thumb: {
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'ease-out',
  },
});

function ScrubChart({hour, onScrub}: {hour: number; onScrub: (hour: number) => void}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = ref.current?.getBoundingClientRect();
    if (box == null) return;
    const x = ((event.clientX - box.left) / box.width) * W;
    onScrub(Math.max(0, Math.min(23, Math.round(((x - PAD) / (W - PAD * 2)) * 23))));
  };
  const onKey = (event: KeyboardEvent) => {
    const jump: Record<string, number> = {ArrowLeft: hour - 1, ArrowRight: hour + 1, Home: 0, End: 23};
    const next = jump[event.key];
    if (next == null) return;
    event.preventDefault();
    onScrub(Math.max(0, Math.min(23, next)));
  };
  const x = xAt(hour);
  const y = yAt(VIEWS[hour]);
  const flagX = Math.max(46, Math.min(W - 46, x));
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Time of day"
      aria-valuemin={0}
      aria-valuemax={23}
      aria-valuenow={hour}
      aria-valuetext={\`\${hourLabel(hour)}, \${fmt(VIEWS[hour])} views that hour\`}
      {...stylex.props(chart.wrap)}
      onKeyDown={onKey}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        fromPointer(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
      }}>
      <svg viewBox={\`0 0 \${W} 262\`} aria-hidden {...stylex.props(chart.svg)}>
        <defs>
          <linearGradient id="glow-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0.15" {...stylex.props(chart.stopA)} />
            <stop offset="0.85" {...stylex.props(chart.stopB)} />
          </linearGradient>
          <linearGradient id="glow-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
          </linearGradient>
          <mask id="glow-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height="262">
            <rect width={x} height={BASE} y="0" fill="url(#glow-fade)" />
          </mask>
          <clipPath id="glow-past">
            <rect width={x} height="262" />
          </clipPath>
        </defs>

        {[0, 6, 12, 18, 23].map(h => (
          <text
            key={h}
            x={xAt(h)}
            y="252"
            textAnchor={h === 0 ? 'start' : h === 23 ? 'end' : 'middle'}
            fontSize="12"
            fontWeight="500"
            fill="var(--color-text-secondary)">
            {hourLabel(h)}
          </text>
        ))}
        <path d={\`M\${PAD} \${BASE}H\${W - PAD}\`} stroke="var(--color-border-emphasized)" />
        {VIEWS.map((_, h) => (
          <path key={h} d={\`M\${xAt(h)} \${BASE}v\${h % 6 === 0 ? 7 : 4}\`} stroke="var(--color-border-emphasized)" />
        ))}

        <path d={AREA} fill="url(#glow-line)" mask="url(#glow-mask)" />
        <path d={LINE} fill="none" stroke="var(--ahead)" strokeWidth="2.5" strokeLinecap="round" />
        <path d={LINE} fill="none" stroke="url(#glow-line)" strokeWidth="4" strokeLinecap="round" clipPath="url(#glow-past)" />

        {MOMENTS.filter(m => m.hour !== hour).map(m => (
          <circle
            key={m.hour}
            cx={xAt(m.hour)}
            cy={yAt(VIEWS[m.hour])}
            r="5"
            fill="var(--stage)"
            stroke={m.hour < hour ? 'url(#glow-line)' : 'var(--color-data-neutral)'}
            strokeWidth="3"
          />
        ))}

        <g {...stylex.props(chart.thumb)} style={{transform: \`translateX(\${x}px)\`}}>
          <path d={\`M0 42V\${BASE}\`} stroke="var(--color-text-primary)" strokeWidth="2" />
          <circle cy={y} r="8" fill="var(--color-text-primary)" />
          <circle cy={y} r="4" fill="var(--color-background-surface)" />
          <g transform={\`translate(0 \${BASE})\`}>
            <rect x="-22" y="-14" width="44" height="28" rx="14" fill="var(--color-text-primary)" />
            <path d="M-6-4v8M0-4v8M6-4v8" stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
        <g {...stylex.props(chart.thumb)} style={{transform: \`translateX(\${flagX}px)\`}}>
          <rect x="-34" y="12" width="68" height="30" rx="15" fill="var(--color-text-primary)" />
          <text y="32" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-background-surface)">
            {hourLabel(hour)}
          </text>
        </g>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PULSE TAB
// ---------------------------------------------------------------------------

const pulse = stylex.create({
  hero: {paddingInline: '20px', paddingTop: '4px'},
  label: {fontSize: '15px', color: 'var(--color-text-secondary)', fontWeight: 500},
  figure: {
    marginTop: '2px',
    fontSize: '64px',
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: '-0.045em',
    fontVariantNumeric: 'tabular-nums',
  },
  chips: {display: 'flex', gap: '8px', paddingInline: '16px', marginTop: '10px'},
  chip: {
    flexGrow: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    height: '44px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  chipOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  cards: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', paddingInline: '16px', marginTop: '16px'},
  card: {
    minWidth: 0,
    padding: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  stat: {
    marginTop: '2px',
    fontSize: '26px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  small: {fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.4, fontVariantNumeric: 'tabular-nums'},
  up: {color: 'var(--color-text-success)', fontWeight: 600},
  spark: {display: 'block', width: '100%', height: '28px', marginTop: '10px'},
  lead: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    marginInline: '16px',
    marginTop: '12px',
    marginBottom: '20px',
    padding: '12px',
    paddingInlineEnd: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    fontSize: '16px',
    fontWeight: 600,
    lineHeight: 1.3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

function FollowerSpark({hour}: {hour: number}) {
  return (
    <svg viewBox="0 0 144 28" preserveAspectRatio="none" aria-hidden {...stylex.props(pulse.spark)}>
      {FOLLOWS.map((n, h) => {
        const height = Math.max(2, (Math.max(0, n) / 64) * 28);
        return (
          <rect
            key={h}
            x={h * 6}
            y={28 - height}
            width="4"
            height={height}
            rx="1.5"
            fill={h <= hour ? 'var(--glow-a)' : 'var(--ahead)'}
          />
        );
      })}
    </svg>
  );
}

function PaceSpark({hour}: {hour: number}) {
  const typical = 749; // 17,980 over 24 hours
  const ratio = Math.min(1, VIEWS[hour] / 2180);
  return (
    <svg viewBox="0 0 144 28" preserveAspectRatio="none" aria-hidden {...stylex.props(pulse.spark)}>
      <rect y="10" width="144" height="12" rx="6" fill="var(--ahead)" opacity="0.5" />
      <rect y="10" width={Math.max(12, ratio * 144)} height="12" rx="6" fill="var(--glow-b)" />
      <rect x={(typical / 2180) * 144 - 1} y="4" width="2" height="24" fill="var(--color-text-primary)" />
    </svg>
  );
}

function leaderAt(hour: number): Post {
  const split = shares(hour);
  return POSTS.reduce((best, post) => (split[post.id] > split[best.id] ? post : best), POSTS[3]);
}

function PulseTab({hour, onScrub}: {hour: number; onScrub: (hour: number) => void}) {
  const views = sumTo(VIEWS, hour);
  const gained = sumTo(FOLLOWS, hour);
  const leader = leaderAt(hour);
  const moment = MOMENTS.find(m => m.hour === hour);
  const pace = VIEWS[hour] / 749;
  return (
    <>
      <section aria-label="Views" {...stylex.props(pulse.hero)}>
        <div {...stylex.props(pulse.label)}>Views by {hourLabel(hour)}</div>
        <div {...stylex.props(pulse.figure)}>{fmt(views)}</div>
      </section>
      <ScrubChart hour={hour} onScrub={onScrub} />
      <div role="group" aria-label="Jump to a moment" {...stylex.props(pulse.chips)}>
        {MOMENTS.map(m => {
          const isOn = m.hour === hour;
          return (
            <button
              key={m.hour}
              type="button"
              aria-pressed={isOn}
              aria-label={\`\${m.label}, \${hourLabel(m.hour)}\`}
              {...stylex.props(shell.press, pulse.chip, isOn && pulse.chipOn)}
              onClick={() => onScrub(isOn ? NOW : m.hour)}>
              <Icon icon={m.icon} size="sm" />
              {m.label}
            </button>
          );
        })}
      </div>
      <div {...stylex.props(pulse.cards)}>
        <section {...stylex.props(pulse.card)}>
          <div {...stylex.props(pulse.small)}>Followers</div>
          <div {...stylex.props(pulse.stat)}>{fmt(FOLLOWERS_AT_MIDNIGHT + gained)}</div>
          <div {...stylex.props(pulse.small, pulse.up)}>+{gained} since midnight</div>
          <FollowerSpark hour={hour} />
        </section>
        <section {...stylex.props(pulse.card)}>
          <div {...stylex.props(pulse.small)}>This hour</div>
          <div {...stylex.props(pulse.stat)}>{fmt(VIEWS[hour])}</div>
          <div {...stylex.props(pulse.small)}>{pace.toFixed(1)}× your average</div>
          <PaceSpark hour={hour} />
        </section>
      </div>
      <section {...stylex.props(pulse.lead)}>
        <PostArt id={leader.id} size={60} />
        <div {...stylex.props(pulse.grow)}>
          <div {...stylex.props(pulse.small)}>{moment != null ? moment.detail : \`Leading at \${hourLabel(hour)}\`}</div>
          <div {...stylex.props(pulse.title)}>{leader.title}</div>
          <div {...stylex.props(pulse.small)}>{fmt(postViews(leader.id, hour))} views so far</div>
        </div>
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// OTHER TABS
// ---------------------------------------------------------------------------

const list = stylex.create({
  head: {paddingInline: '20px', paddingTop: '4px', paddingBottom: '16px'},
  stack: {display: 'flex', flexDirection: 'column', gap: '12px', paddingInline: '16px', paddingBottom: '24px'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '14px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  rowTop: {display: 'flex', justifyContent: 'space-between', gap: '12px'},
  value: {fontSize: '16px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  track: {
    height: '8px',
    marginTop: '10px',
    borderRadius: '4px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-muted)',
  },
  fill: {
    height: '100%',
    borderRadius: '4px',
    backgroundImage: 'linear-gradient(90deg, var(--glow-a), var(--glow-b))',
    transitionProperty: 'width',
    transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  bands: {
    padding: '18px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  band: {display: 'grid', gridTemplateColumns: '104px 1fr 44px', alignItems: 'center', gap: '12px', height: '44px', fontSize: '14px'},
  bandFill: {height: '20px', minWidth: '4px', borderRadius: '6px', backgroundColor: 'var(--glow-a)'},
  bandPeak: {backgroundColor: 'var(--glow-b)'},
  bandAhead: {backgroundColor: 'var(--ahead)'},
  end: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  alert: {display: 'flex', gap: '14px', padding: '16px', borderRadius: '22px', backgroundColor: 'var(--color-background-card)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  alertIcon: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--brand)',
  },
  empty: {paddingTop: '96px', paddingInline: '24px'},
});

function PostsTab({hour}: {hour: number}) {
  const total = sumTo(VIEWS, hour);
  return (
    <>
      <div {...stylex.props(list.head)}>
        <Text type="body" color="secondary">
          Where {fmt(total)} views came from by {hourLabel(hour)}
        </Text>
      </div>
      <div {...stylex.props(list.stack)}>
        {POSTS.map(post => {
          const views = postViews(post.id, hour);
          const isLive = post.hour <= hour;
          return (
            <div key={post.id} {...stylex.props(list.row)}>
              <PostArt id={post.id} size={56} />
              <div {...stylex.props(pulse.grow)}>
                <div {...stylex.props(list.rowTop)}>
                  <span {...stylex.props(pulse.title)}>{post.title}</span>
                  <span {...stylex.props(list.value)}>{isLive ? fmt(views) : '–'}</span>
                </div>
                <div {...stylex.props(pulse.small)}>{isLive ? post.posted : \`Goes out at \${hourLabel(post.hour)}\`}</div>
                <div {...stylex.props(list.track)}>
                  <div {...stylex.props(list.fill)} style={{width: \`\${(views / total) * 100}%\`}} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function AudienceTab({hour}: {hour: number}) {
  const bands = [0, 4, 8, 12, 16, 20].map(start => ({
    start,
    gained: FOLLOWS.slice(start, start + 4).reduce((sum, n, i) => (start + i <= hour ? sum + n : sum), 0),
  }));
  const peak = Math.max(...bands.map(b => b.gained));
  const gained = sumTo(FOLLOWS, hour);
  return (
    <>
      <div {...stylex.props(list.head)}>
        <Text type="body" color="secondary">
          {fmt(FOLLOWERS_AT_MIDNIGHT + gained)} followers by {hourLabel(hour)}
        </Text>
      </div>
      <div {...stylex.props(list.stack)}>
        <section aria-label="New followers through the day" {...stylex.props(list.bands)}>
          <Heading level={2}>{\`+\${gained} today\`}</Heading>
          {bands.map(b => {
            const isAhead = b.start > hour;
            const isPeak = !isAhead && b.gained === peak && peak > 0;
            return (
              <div key={b.start} {...stylex.props(list.band)}>
                <span>
                  {hourLabel(b.start)} to {hourLabel((b.start + 4) % 24).replace(' ', '\\u00A0')}
                </span>
                <span>
                  <div
                    {...stylex.props(list.bandFill, isPeak && list.bandPeak, isAhead && list.bandAhead)}
                    style={{width: isAhead ? 4 : \`\${(Math.max(0, b.gained) / 103) * 100}%\`}}
                  />
                </span>
                <span {...stylex.props(list.end)}>{isAhead ? '–' : \`+\${b.gained}\`}</span>
              </div>
            );
          })}
        </section>
        <section aria-label="Where followers are" {...stylex.props(list.bands)}>
          <Heading level={2}>Where they are</Heading>
          {CITIES.map(city => (
            <div key={city.name} {...stylex.props(list.band)}>
              <span>{city.name}</span>
              <span>
                <div {...stylex.props(list.bandFill)} style={{width: \`\${(city.share / 18) * 100}%\`}} />
              </span>
              <span {...stylex.props(list.end)}>{city.share}%</span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function AlertsTab({open, onReview}: {open: AlertItem[]; onReview: (alert: AlertItem) => void}) {
  if (open.length === 0) {
    return (
      <div {...stylex.props(list.empty)}>
        <EmptyState title="You’re caught up" description="We’ll tell you when something moves your numbers." />
      </div>
    );
  }
  return (
    <div {...stylex.props(list.stack)}>
      {open.map(alert => (
        <div key={alert.id} {...stylex.props(list.alert)}>
          <span {...stylex.props(list.alertIcon)}>
            <Icon icon={alert.id === 'views' ? TrendingUpIcon : AtSignIcon} size="md" />
          </span>
          <div {...stylex.props(pulse.grow)}>
            <Text type="body" weight="semibold">
              {alert.title}
            </Text>
            <div {...stylex.props(pulse.small)}>{alert.detail}</div>
            <Button
              label={\`See \${hourLabel(alert.hour)} on the chart\`}
              variant="secondary"
              style={{height: 44, marginTop: 12}}
              onClick={() => onReview(alert)}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

type TabId = 'pulse' | 'posts' | 'audience' | 'alerts';
const TITLES: Record<TabId, string> = {pulse: 'Pulse', posts: 'Posts', audience: 'Audience', alerts: 'Alerts'};

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '64px', paddingInline: '20px'},
  grow: {flexGrow: 1},
  now: {
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--brand)',
    backgroundColor: 'var(--color-accent-muted)',
  },
});

function GlowlineMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="glow-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7B3FF2" />
          <stop offset="1" stopColor="#F0466E" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="16" fill="url(#glow-mark)" />
      <path d="M6 18h5l3-7 4 12 3.5-9 1.5 4h3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MobileCreatorPulseTemplate() {
  const [tab, setTab] = useState<TabId>('pulse');
  const [hour, setHour] = useState(NOW);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const {toast, show, clear} = useToast();
  const open = ALERTS.filter(a => !reviewed.includes(a.id));

  const review = (alert: AlertItem) => {
    const before = reviewed;
    setReviewed([...before, alert.id]);
    setHour(alert.hour);
    setTab('pulse');
    show('Alert reviewed', () => setReviewed(before));
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <GlowlineMark />
          <Heading level={1}>{TITLES[tab]}</Heading>
          <span {...stylex.props(screen.grow)} />
          {hour !== NOW && tab !== 'alerts' && (
            <button type="button" {...stylex.props(shell.press, screen.now)} onClick={() => setHour(NOW)}>
              Back to now
            </button>
          )}
          <Avatar name="Imani Cole" size={36} />
        </header>
        <div key={tab} {...stylex.props(shell.scroll)}>
          {tab === 'pulse' && <PulseTab hour={hour} onScrub={setHour} />}
          {tab === 'posts' && <PostsTab hour={hour} />}
          {tab === 'audience' && <AudienceTab hour={hour} />}
          {tab === 'alerts' && <AlertsTab open={open} onReview={review} />}
        </div>
        <ToastDock toast={toast} bottom={74} onClear={clear} />
        <TabBar<TabId>
          value={tab}
          onChange={setTab}
          tabs={[
            {id: 'pulse', label: 'Pulse', icon: ActivityIcon},
            {id: 'posts', label: 'Posts', icon: GalleryVerticalEndIcon},
            {id: 'audience', label: 'Audience', icon: UsersIcon},
            {id: 'alerts', label: 'Alerts', icon: BellIcon, badge: open.length},
          ]}
        />
      </main>
    </div>
  );
}
`;export{e as default};