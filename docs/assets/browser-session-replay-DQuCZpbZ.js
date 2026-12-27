var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Browser Session Replay — scrub through what an agent's browser saw ("Rewind").
 *
 * Frame: top bar (56px) | player (browser chrome, 16:9 viewport, timeline,
 * transport) | step list (380px, 12 actions).
 *
 * The viewport is drawn, not captured: one function turns a moment in the
 * session into the page, the cursor and the agent's target. That makes every
 * position on the timeline a real frame, including the hover previews. The
 * session is still running, so the recorded edge keeps moving until step 12
 * lands.
 *
 * Responsive contract:
 * - >=1040px: player and step list sit side by side.
 * - <1040px: they stack. The player sticks to the top while steps scroll.
 * - <640px: the player runs edge to edge, speed becomes one cycling button,
 *   and skip-pauses moves out of the transport.
 *
 * Container policy: the player is the one media surface and stays dark in both
 * schemes. Everything around it follows the theme.
 *
 * Fixture policy: fixed step times in seconds from the session start. The
 * clock counts ticks and never reads the date.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {
  ArrowLeftIcon,
  CameraIcon,
  FlagIcon,
  GlobeIcon,
  HourglassIcon,
  KeyboardIcon,
  LockIcon,
  MousePointerClickIcon,
  PauseIcon,
  PlayIcon,
  RotateCwIcon,
  ScanTextIcon,
  SkipBackIcon,
  SkipForwardIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'open' | 'capture' | 'click' | 'type' | 'wait' | 'read';

interface Step {
  n: number;
  kind: Kind;
  action: string;
  start: number;
  end: number;
  target: string;
  result: string;
  fails?: boolean;
}

const STEPS: Step[] = [
  {n: 1, kind: 'open', action: 'Open the pricing page', start: 0, end: 2.4, target: 'northpeak.example/pricing', result: 'Loaded in 2.4s'},
  {n: 2, kind: 'capture', action: 'Capture the plans', start: 3, end: 3.6, target: 'Full page', result: '1280 × 720'},
  {n: 3, kind: 'click', action: 'Choose the Pro plan', start: 6, end: 7, target: 'button “Start with Pro”', result: 'Went to /new'},
  {n: 4, kind: 'type', action: 'Enter the team name', start: 9, end: 12, target: 'input “Team name”', result: 'Typed acme-team'},
  {n: 5, kind: 'click', action: 'Continue to checkout', start: 15, end: 16, target: 'button “Continue”', result: 'Went to /checkout'},
  {n: 6, kind: 'capture', action: 'Capture the checkout', start: 18.2, end: 18.8, target: 'Full page', result: '1280 × 720'},
  {n: 7, kind: 'wait', action: 'Wait for the payment form', start: 19, end: 35, target: '#payment', result: 'Timed out after 16s. The form never appeared.', fails: true},
  {n: 8, kind: 'open', action: 'Go back to pricing', start: 38, end: 40, target: 'northpeak.example/pricing', result: 'Loaded in 2.0s'},
  {n: 9, kind: 'click', action: 'Choose contact sales', start: 43, end: 44, target: 'button “Contact sales”', result: 'Went to /contact'},
  {n: 10, kind: 'read', action: 'Read the contact page', start: 45, end: 49, target: 'main', result: '412 characters'},
  {n: 11, kind: 'type', action: 'Fill in the request', start: 50, end: 55, target: 'form “Talk to sales”', result: '3 fields filled'},
  {n: 12, kind: 'click', action: 'Send the request', start: 57, end: 62, target: 'button “Send request”', result: 'Request received'},
];
const LENGTH = 62;
const LIVE_AT = 58.2;

const KIND_ICON: Record<Kind, typeof GlobeIcon> = {open: GlobeIcon, capture: CameraIcon, click: MousePointerClickIcon, type: KeyboardIcon, wait: HourglassIcon, read: ScanTextIcon};

/** Where the cursor rests, by second. Positions between rows are eased. */
const CURSOR: [number, number, number][] = [
  [0, 900, 420],
  [4.4, 900, 420],
  [6.4, 640, 604],
  [7.6, 640, 604],
  [9, 600, 342],
  [12.6, 600, 342],
  [15.3, 640, 560],
  [19.4, 640, 560],
  [22, 930, 400],
  [36, 930, 400],
  [38, 60, 100],
  [41, 60, 100],
  [43.4, 980, 604],
  [45, 980, 604],
  [46, 380, 300],
  [49, 420, 470],
  [50, 860, 262],
  [51.4, 860, 262],
  [52, 860, 348],
  [53.2, 860, 348],
  [53.8, 860, 440],
  [55.4, 860, 440],
  [57.4, 890, 578],
  [LENGTH, 890, 578],
];
const CLICKS = [6.6, 15.5, 43.6, 57.6];

const clock = (t: number) => \`\${Math.floor(t / 60)}:\${String(Math.floor(t % 60)).padStart(2, '0')}\`;
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const between = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const typed = (text: string, t: number, a: number, b: number) => text.slice(0, Math.round(between(t, a, b) * text.length));

function stepAt(t: number) {
  let current = STEPS[0];
  for (const step of STEPS) {
    if (step.start <= t + 0.001) {
      current = step;
    }
  }
  return current;
}

type PageId = 'pricing' | 'new' | 'checkout' | 'contact' | 'sent';
function pageAt(t: number): {id: PageId; path: string; isLoading: boolean} {
  if (t < 7) return {id: 'pricing', path: '/pricing', isLoading: t < 1.4};
  if (t < 16) return {id: 'new', path: '/new?plan=pro', isLoading: false};
  if (t < 39) return {id: 'checkout', path: '/checkout', isLoading: t > 19};
  if (t < 44) return {id: 'pricing', path: '/pricing', isLoading: false};
  if (t < 61) return {id: 'contact', path: '/contact', isLoading: t > 58};
  return {id: 'sent', path: '/contact/sent', isLoading: false};
}

/** The element the agent is acting on: x, y, width, height in page pixels. */
function targetAt(t: number): {box: [number, number, number, number]; label: string; isBad?: boolean} | null {
  const step = stepAt(t);
  if (t > step.end + 1) {
    return null;
  }
  switch (step.n) {
    case 3:
      return t < 7 ? {box: [500, 580, 280, 48], label: 'button'} : null;
    case 4:
      return {box: [420, 318, 440, 48], label: 'input'};
    case 5:
      return t < 16 ? {box: [420, 536, 440, 48], label: 'button'} : null;
    case 7:
      return {box: [700, 200, 440, 340], label: t >= 35 ? '#payment not found' : \`waiting for #payment, \${Math.floor(t - 19)}s\`, isBad: t >= 35};
    case 9:
      return t < 44 ? {box: [840, 580, 280, 48], label: 'button'} : null;
    case 10:
      return {box: [140, 180, 440, 360], label: 'main'};
    case 11:
      return {box: t < 51.6 ? [680, 238, 420, 48] : t < 53.4 ? [680, 324, 420, 48] : [680, 410, 420, 96], label: 'input'};
    case 12:
      return t < 61 ? {box: [680, 554, 420, 48], label: 'button'} : null;
    default:
      return null;
  }
}

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const STACKED = '@media (max-width: 1039px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const PLAYER_FOCUS = {default: 'none', ':focus-visible': '2px solid var(--p-accent)'};

/**
 * Rewind's raspberry. The --p-* values are the player: a media surface that
 * keeps its dark palette in both schemes, like a video.
 */
const theme = {
  '--color-accent': 'light-dark(#B4275A, #FF9CBB)',
  '--color-text-accent': 'light-dark(#9E1F4D, #FFB1C9)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0719)',
  '--color-accent-muted': 'light-dark(rgba(180, 39, 90, 0.08), rgba(255, 156, 187, 0.13))',
  '--color-background-body': 'light-dark(#F7F4F6, #121013)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B181C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B181C)',
  '--color-text-secondary': 'light-dark(#635860, #B0A6AD)',
  '--w-bad': 'light-dark(#B3261E, #FF9A90)',
  '--w-bad-wash': 'light-dark(rgba(179, 38, 30, 0.08), rgba(255, 154, 144, 0.12))',
  '--w-good': 'light-dark(#1B7A3D, #7DDB9C)',
  '--p-shell': '#17141A',
  '--p-raised': '#241F28',
  '--p-line': 'rgba(255, 255, 255, 0.12)',
  '--p-text': '#F3EFF4',
  '--p-quiet': '#ADA4B1',
  '--p-accent': '#FF87AC',
  '--p-block': '#7C7284',
  '--p-bad': '#FF7A6E',
} as CSSProperties;

const SITE = {bg: '#0F1822', panel: '#182431', line: '#2B3B4D', text: '#EAF1F8', quiet: '#93A5B8', brand: '#86D8F7', onBrand: '#0B2330', field: '#111C27'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bad: {color: 'var(--w-bad)'},
  good: {color: 'var(--w-good)'},
  at: (left: string) => ({insetInlineStart: left}),
  span: (left: string, width: string) => ({insetInlineStart: left, width}),

  // ---- frame ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, boxSizing: 'border-box', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: {default: 20, [PHONE]: 12}},
  mark: {width: 24, height: 24, flexShrink: 0},
  state: {display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', fontWeight: 500},
  page: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACKED]: 'minmax(0, 1fr)'}, height: '100%', minHeight: 0, overflowY: {default: 'hidden', [STACKED]: 'auto'}, alignContent: {default: 'stretch', [STACKED]: 'start'}},
  stage: {display: 'grid', alignContent: 'center', justifyItems: 'center', minWidth: 0, padding: {default: 24, [STACKED]: 16, [PHONE]: 0}, position: {default: 'static', [STACKED]: 'sticky'}, top: 0, zIndex: 2, backgroundColor: 'var(--color-background-body)'},

  // ---- player ----
  player: {width: {default: 'min(100%, calc((100dvh - 300px) * 16 / 9))', [STACKED]: '100%'}, minWidth: 0, borderRadius: {default: 'var(--radius-container)', [PHONE]: 0}, backgroundColor: 'var(--p-shell)', color: 'var(--p-text)', boxShadow: {default: '0 0 0 1px var(--p-line), 0 18px 48px -18px rgba(20, 10, 18, 0.5)', [PHONE]: 'none'}},
  chrome: {display: 'flex', alignItems: 'center', gap: 12, height: 44, paddingInline: 14, color: 'var(--p-quiet)'},
  address: {display: 'flex', alignItems: 'center', gap: 8, flexGrow: 1, minWidth: 0, height: 28, paddingInline: 12, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--p-raised)', color: 'var(--p-text)', fontSize: '0.8125rem'},
  view: {position: 'relative', display: 'block', width: '100%', aspectRatio: '16 / 9', backgroundColor: '#0F1822'},
  canvas: {display: 'block', width: '100%', height: '100%'},

  timeline: {position: 'relative', height: 44, marginInline: 18, marginTop: 18},
  track: {position: 'absolute', insetInline: 0, top: 10, height: 14, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.07)'},
  ahead: {position: 'absolute', top: 10, height: 14, insetInlineEnd: 0, borderStartEndRadius: 4, borderEndEndRadius: 4, backgroundImage: 'repeating-linear-gradient(115deg, rgba(255,255,255,0.13) 0 2px, transparent 2px 6px)', backgroundColor: 'var(--p-shell)'},
  block: {position: 'absolute', top: 10, height: 14, minWidth: 5, borderRadius: 3, backgroundColor: 'var(--p-block)', transitionProperty: 'background-color', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  blockOn: {backgroundColor: 'var(--p-accent)'},
  blockBad: {backgroundColor: 'var(--p-bad)'},
  head: {position: 'absolute', top: 5, width: 4, height: 24, marginInlineStart: -2, borderRadius: 2, backgroundColor: 'var(--p-text)', boxShadow: '0 0 0 2px var(--p-shell)', pointerEvents: 'none'},
  range: {position: 'absolute', insetInline: -8, width: 'calc(100% + 16px)', top: -4, height: 40, margin: 0, opacity: 0, cursor: 'pointer'},
  rangeFocus: {position: 'absolute', insetInline: -6, top: -4, height: 40, borderRadius: 8, pointerEvents: 'none', outline: {default: 'none', ':has(+ input:focus-visible)': '2px solid var(--p-accent)'}},
  mark15: {position: 'absolute', bottom: 0, transform: 'translateX(-50%)', fontSize: '0.75rem', lineHeight: '14px', color: 'var(--p-quiet)', fontVariantNumeric: 'tabular-nums'},
  markFirst: {transform: 'none'},
  flag: {position: 'absolute', top: -14, width: 24, height: 20, marginInlineStart: -3, display: 'grid', placeItems: 'center start', color: 'var(--p-accent)', outline: PLAYER_FOCUS},
  peek: {position: 'absolute', bottom: 46, width: 224, marginInlineStart: -112, borderRadius: 10, overflow: 'hidden', backgroundColor: 'var(--p-raised)', boxShadow: '0 0 0 1px var(--p-line), 0 10px 28px rgba(0, 0, 0, 0.5)', pointerEvents: 'none', zIndex: 3, display: {default: 'block', [PHONE]: 'none'}},
  peekText: {display: 'flex', justifyContent: 'space-between', gap: 8, paddingInline: 10, paddingBlock: 7, fontSize: '0.75rem', lineHeight: '16px'},

  transport: {display: 'flex', alignItems: 'center', gap: 4, minHeight: 52, paddingInline: {default: 10, [PHONE]: 6}, paddingBottom: 6},
  key: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 'var(--radius-full)', color: 'var(--p-text)', backgroundColor: {default: 'transparent', ':hover': 'var(--p-line)'}, outline: PLAYER_FOCUS, opacity: {default: 1, ':disabled': 0.35}, cursor: {default: 'pointer', ':disabled': 'default'}},
  keyMain: {backgroundColor: {default: 'var(--p-text)', ':hover': '#FFFFFF'}, color: 'var(--p-shell)'},
  time: {marginInlineStart: 8, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  pq: {color: 'var(--p-quiet)'},
  speeds: {display: 'flex', alignItems: 'center', padding: 2, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--p-raised)'},
  speed: {height: 28, minWidth: 36, paddingInline: 8, borderRadius: 'var(--radius-full)', textAlign: 'center', color: 'var(--p-quiet)', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', outline: PLAYER_FOCUS},
  speedOn: {backgroundColor: 'var(--p-shell)', color: 'var(--p-text)', fontWeight: 600},
  pill: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 32, paddingInline: 12, borderRadius: 'var(--radius-full)', color: 'var(--p-text)', backgroundColor: {default: 'transparent', ':hover': 'var(--p-line)'}, fontWeight: 500, whiteSpace: 'nowrap', outline: PLAYER_FOCUS},
  pillOn: {backgroundColor: 'var(--p-raised)'},
  dot: {width: 8, height: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--p-quiet)'},
  dotLive: {backgroundColor: 'var(--p-accent)'},
  dotPage: {backgroundColor: 'var(--color-accent)'},

  // ---- steps ----
  steps: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, backgroundColor: 'var(--color-background-surface)', borderInlineStartWidth: {default: 1, [STACKED]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)', borderTopWidth: {default: 0, [STACKED]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  goal: {paddingInline: {default: 20, [PHONE]: 16}, paddingTop: 18, paddingBottom: 14},
  toggles: {display: 'flex', flexWrap: 'wrap', columnGap: 20, rowGap: 8, marginTop: 14},
  list: {flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [STACKED]: 'visible'}, margin: 0, paddingInline: {default: 10, [PHONE]: 6}, paddingBottom: 20, listStyle: 'none'},
  step: {position: 'relative', display: 'grid', gridTemplateColumns: '18px 20px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, width: '100%', minHeight: 44, paddingInline: 10, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  stepWrap: {borderRadius: 'var(--radius-inner)'},
  stepOn: {backgroundColor: 'var(--color-accent-muted)'},
  stepBad: {backgroundColor: 'var(--w-bad-wash)'},
  stepAhead: {opacity: 0.55},
  kind: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)'},
  detail: {display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', columnGap: 10, rowGap: 4, margin: 0, paddingInlineStart: 68, paddingInlineEnd: 12, paddingBottom: 12, fontSize: '0.8125rem'},
  dd: {margin: 0, overflowWrap: 'anywhere'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.75rem'},
  progress: {position: 'absolute', insetInlineStart: 68, insetInlineEnd: 12, bottom: 4, height: 2, borderRadius: 1, backgroundColor: 'var(--color-border)', overflow: 'hidden'},
  progressFill: {display: 'block', height: '100%', backgroundColor: 'var(--color-accent)'},
  wide: (width: string) => ({width}),
});

// ============= VIEWPORT =============

const T = ({x, y, size = 16, tone = SITE.text, weight = 400, anchor = 'start', children}: {x: number; y: number; size?: number; tone?: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; children: string}) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} textAnchor={anchor} fill={tone}>
    {children}
  </text>
);

const Box = ({x, y, w, h, r = 12, fill = SITE.panel, line = SITE.line}: {x: number; y: number; w: number; h: number; r?: number; fill?: string; line?: string}) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={line} />;

function SiteButton({x, y, w, label, isBrand}: {x: number; y: number; w: number; label: string; isBrand?: boolean}) {
  return (
    <>
      <rect x={x} y={y} width={w} height="48" rx="10" fill={isBrand ? SITE.brand : 'none'} stroke={isBrand ? 'none' : SITE.line} strokeWidth="1.5" />
      <T x={x + w / 2} y={y + 30} size={17} weight={600} anchor="middle" tone={isBrand ? SITE.onBrand : SITE.text}>
        {label}
      </T>
    </>
  );
}

function SiteField({x, y, w, h = 48, label, value, isActive}: {x: number; y: number; w: number; h?: number; label: string; value: string[]; isActive: boolean}) {
  return (
    <>
      <T x={x} y={y - 10} size={14} tone={SITE.quiet}>
        {label}
      </T>
      <Box x={x} y={y} w={w} h={h} r={10} fill={SITE.field} line={isActive ? SITE.brand : SITE.line} />
      {value.map((line, i) => (
        <T key={i} x={x + 16} y={y + 30 + i * 24} size={17}>
          {line}
        </T>
      ))}
    </>
  );
}

const PLANS = [
  {name: 'Hobby', price: '$0', note: 'For side projects', items: ['1 seat', '100 GB transfer', 'Community help'], button: 'Start free'},
  {name: 'Pro', price: '$20', note: 'per seat each month', items: ['Unlimited seats', '1 TB transfer', 'Preview deploys'], button: 'Start with Pro'},
  {name: 'Enterprise', price: 'Custom', note: 'For larger teams', items: ['Single sign-on', '99.99% uptime', 'Named support'], button: 'Contact sales'},
];

function Pricing({t}: {t: number}) {
  return (
    <>
      <T x={640} y={142} size={38} weight={700} anchor="middle">
        Pick a plan, change it any time
      </T>
      <T x={640} y={178} size={18} tone={SITE.quiet} anchor="middle">
        Every plan includes previews, rollbacks and logs.
      </T>
      {PLANS.map((plan, i) => {
        const x = 140 + i * 340;
        const isBest = i === 1;
        return (
          <g key={plan.name} opacity={t < 1.4 ? between(t, 0.5 + i * 0.2, 1 + i * 0.2) : 1}>
            <Box x={x} y={222} w={320} h={430} r={18} line={isBest ? SITE.brand : SITE.line} />
            <T x={x + 20} y={262} size={18} weight={600} tone={isBest ? SITE.brand : SITE.text}>
              {plan.name}
            </T>
            <T x={x + 20} y={322} size={42} weight={700}>
              {plan.price}
            </T>
            <T x={x + 20} y={352} size={15} tone={SITE.quiet}>
              {plan.note}
            </T>
            <path d={\`M\${x + 20} 380h280\`} stroke={SITE.line} />
            {plan.items.map((item, j) => (
              <g key={item}>
                <path d={\`m\${x + 21} \${417 + j * 40} 5 5 9-10\`} fill="none" stroke={SITE.brand} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <T x={x + 48} y={423 + j * 40} size={17}>
                  {item}
                </T>
              </g>
            ))}
            <SiteButton x={x + 20} y={580} w={280} label={plan.button} isBrand={isBest} />
          </g>
        );
      })}
    </>
  );
}

function NewTeam({t}: {t: number}) {
  const name = typed('acme-team', t, 9.4, 11.8);
  return (
    <>
      <Box x={380} y={140} w={520} h={490} r={18} />
      <T x={420} y={204} size={30} weight={700}>
        Create your team
      </T>
      <T x={420} y={236} size={16} tone={SITE.quiet}>
        You can invite people after checkout.
      </T>
      <SiteField x={420} y={318} w={440} label="Team name" value={[name]} isActive={t > 9} />
      <T x={420} y={396} size={15} tone={SITE.quiet}>
        {name ? \`\${name}.northpeak.example\` : 'Your address will appear here'}
      </T>
      <path d="M420 430h440" stroke={SITE.line} />
      <T x={420} y={474} size={17}>
        Pro plan
      </T>
      <T x={860} y={474} size={17} anchor="end">
        $20 per seat
      </T>
      <SiteButton x={420} y={536} w={440} label="Continue" isBrand />
    </>
  );
}

function Checkout({t}: {t: number}) {
  const glow = 0.5 + Math.sin(t * 3) * 0.2;
  return (
    <>
      <T x={140} y={150} size={32} weight={700}>
        Checkout
      </T>
      <Box x={140} y={200} w={500} h={340} r={18} />
      <T x={170} y={246} size={18} weight={600}>
        Order summary
      </T>
      {[
        ['Pro plan', '$20.00'],
        ['Seats', '1'],
        ['Team', 'acme-team'],
      ].map(([label, value], i) => (
        <g key={label}>
          <T x={170} y={300 + i * 44} size={17} tone={SITE.quiet}>
            {label}
          </T>
          <T x={610} y={300 + i * 44} size={17} anchor="end">
            {value}
          </T>
        </g>
      ))}
      <path d="M170 424h440" stroke={SITE.line} />
      <T x={170} y={474} size={22} weight={700}>
        Due today
      </T>
      <T x={610} y={474} size={22} weight={700} anchor="end">
        $20.00
      </T>
      <Box x={700} y={200} w={440} h={340} r={18} />
      <T x={730} y={246} size={18} weight={600}>
        Payment
      </T>
      {[280, 344, 408].map((y, i) => (
        <rect key={y} x="730" y={y} width={i === 2 ? 180 : 380} height="44" rx="10" fill={SITE.line} opacity={glow} />
      ))}
      <g transform={\`translate(748 496) rotate(\${(t * 300) % 360})\`}>
        <circle r="10" fill="none" stroke={SITE.line} strokeWidth="3" />
        <path d="M0-10a10 10 0 0 1 10 10" fill="none" stroke={SITE.brand} strokeWidth="3" strokeLinecap="round" />
      </g>
      <T x={772} y={502} size={16} tone={SITE.quiet}>
        Loading the payment form
      </T>
    </>
  );
}

const CONTACT_COPY = ['Tell us what your team is building and', 'we will reply within one business day.', '', 'We can help with plans, invoices,', 'security reviews and moving from', 'another host.', '', 'For urgent problems with a live site,', 'use the support form instead.'];

function Contact({t}: {t: number}) {
  const read = between(t, 45, 48.6) * CONTACT_COPY.length;
  const message = typed('Checkout never loads for the Pro plan.|Can you start our trial another way?', t, 53.6, 54.9).split('|');
  return (
    <>
      <T x={150} y={226} size={38} weight={700}>
        Talk to sales
      </T>
      {CONTACT_COPY.map((line, i) => (
        <g key={i}>
          {line && t >= 45 && t < 50 && i < read && <rect x="144" y={254 + i * 29} width={line.length * 9.1 + 12} height="26" rx="4" fill={SITE.brand} opacity={i > read - 1 ? 0.34 : 0.16} />}
          <T x={150} y={273 + i * 29} size={18} tone={SITE.quiet}>
            {line}
          </T>
        </g>
      ))}
      <Box x={640} y={150} w={500} h={490} r={18} />
      <SiteField x={680} y={238} w={420} label="Name" value={[typed('Jo Park', t, 50.2, 51.2)]} isActive={t > 50 && t < 51.6} />
      <SiteField x={680} y={324} w={420} label="Work email" value={[typed('jo@acme.example', t, 52, 53.2)]} isActive={t >= 51.6 && t < 53.4} />
      <SiteField x={680} y={410} w={420} h={96} label="Message" value={message} isActive={t >= 53.4 && t < 56} />
      <SiteButton x={680} y={554} w={420} label={t > 57.8 ? 'Sending' : 'Send request'} isBrand />
    </>
  );
}

function Sent() {
  return (
    <>
      <circle cx="640" cy="270" r="44" fill={SITE.brand} opacity="0.16" />
      <path d="m620 271 14 14 28-31" fill="none" stroke={SITE.brand} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <T x={640} y={372} size={34} weight={700} anchor="middle">
        Request received
      </T>
      <T x={640} y={412} size={18} tone={SITE.quiet} anchor="middle">
        We will reply to jo@acme.example within one business day.
      </T>
    </>
  );
}

/** One frame of the session, drawn from a moment in time. */
function Viewport({t, showTargets, isSmall}: {t: number; showTargets: boolean; isSmall?: boolean}) {
  const page = pageAt(t);
  const target = showTargets ? targetAt(t) : null;
  const next = CURSOR.findIndex(row => row[0] > t);
  const from = CURSOR[next === -1 ? CURSOR.length - 1 : Math.max(0, next - 1)];
  const to = CURSOR[next === -1 ? CURSOR.length - 1 : next];
  const p = from === to ? 0 : ease((t - from[0]) / (to[0] - from[0]));
  const x = from[1] + (to[1] - from[1]) * p;
  const y = from[2] + (to[2] - from[2]) * p;
  const click = CLICKS.find(at => t >= at && t < at + 0.6);
  const shot = STEPS.find(step => step.kind === 'capture' && t >= step.start && t <= step.end + 0.9);
  // The tag hangs from the end corner so it never covers a field's own label.
  const right = target ? target.box[0] + target.box[2] + 6 : 0;
  const tag = target ? target.label.length * 8.4 + 24 : 0;
  const ink = target?.isBad ? '#FF7A6E' : '#FF87AC';
  return (
    <svg viewBox="0 0 1280 720" role={isSmall ? undefined : 'img'} aria-hidden={isSmall} aria-label={isSmall ? undefined : \`Browser at \${page.path}. \${stepAt(t).action}.\`} {...stylex.props(s.canvas)}>
      <rect width="1280" height="720" fill={SITE.bg} />
      <path d="M140 44l12-22 7 12 4-6 9 16z" fill={SITE.brand} />
      <T x={184} y={42} size={19} weight={700}>
        Northpeak
      </T>
      {['Product', 'Pricing', 'Docs'].map((label, i) => (
        <T key={label} x={880 + i * 92} y={41} size={16} tone={i === 1 && page.id === 'pricing' ? SITE.text : SITE.quiet}>
          {label}
        </T>
      ))}
      <path d="M0 64h1280" stroke={SITE.line} />
      {page.id === 'pricing' && <Pricing t={t} />}
      {page.id === 'new' && <NewTeam t={t} />}
      {page.id === 'checkout' && <Checkout t={t} />}
      {page.id === 'contact' && <Contact t={t} />}
      {page.id === 'sent' && <Sent />}

      {target && (
        <g>
          <rect x={target.box[0] - 6} y={target.box[1] - 6} width={target.box[2] + 12} height={target.box[3] + 12} rx="14" fill="none" stroke={ink} strokeWidth="3" strokeDasharray={target.isBad || target.label.startsWith('waiting') ? '10 7' : undefined} />
          {!isSmall && (
            <>
              <rect x={right - tag} y={target.box[1] - 40} width={tag} height="28" rx="8" fill={ink} />
              <T x={right - tag / 2} y={target.box[1] - 20} size={16} weight={600} anchor="middle" tone="#2A0713">
                {target.label}
              </T>
            </>
          )}
        </g>
      )}
      {shot && <path d="M28 108V84h24M1252 108V84h-24M28 676v24h24M1252 676v24h-24" fill="none" stroke="#FF87AC" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      {shot && t < shot.start + 0.4 && <rect width="1280" height="720" fill="#FFFFFF" opacity={0.4 * (1 - between(t, shot.start, shot.start + 0.4))} />}
      {click !== undefined && <circle cx={x} cy={y} r={10 + (t - click) * 60} fill="none" stroke="#FF87AC" strokeWidth="4" opacity={1 - (t - click) / 0.6} />}
      <path transform={\`translate(\${x} \${y}) scale(1.5)\`} d="M0 0v17l4.6-4.2 3 6.6 3-1.4-3-6.4H14z" fill="#FFFFFF" stroke="#1A1018" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function RewindMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M12 3a9 9 0 1 1-8.3 5.5" fill="none" strokeWidth="3.2" strokeLinecap="round" style={{stroke: 'var(--color-accent)'}} />
      <path d="M2 3.2v6.6h6.6z" style={{fill: 'var(--color-accent)'}} />
      <path d="M10 8.6v6.8l5.4-3.4z" style={{fill: 'var(--color-accent)'}} />
    </svg>
  );
}

interface TimelineProps {
  t: number;
  edge: number;
  current: number;
  flags: number[];
  onSeek: (t: number) => void;
}

function Timeline({t, edge, current, flags, onSeek}: TimelineProps) {
  const [hover, setHover] = useState<number | null>(null);
  const pct = (n: number) => \`\${(n / LENGTH) * 100}%\`;
  return (
    <div
      {...stylex.props(s.timeline)}
      onPointerMove={event => {
        const box = event.currentTarget.getBoundingClientRect();
        setHover(Math.min(edge, Math.max(0, ((event.clientX - box.left) / box.width) * LENGTH)));
      }}
      onPointerLeave={() => setHover(null)}>
      <div {...stylex.props(s.track)} />
      {STEPS.filter(step => step.start < edge).map(step => (
        <span key={step.n} {...stylex.props(s.block, step.fails && s.blockBad, step.n === current && !step.fails && s.blockOn, s.span(pct(step.start), \`max(5px, \${pct(Math.min(step.end, edge) - step.start)})\`))} />
      ))}
      {edge < LENGTH && <span {...stylex.props(s.ahead, s.span(pct(edge), pct(LENGTH - edge)))} />}
      {[0, 15, 30, 45, 60].map(n => (
        <span key={n} {...stylex.props(s.mark15, n === 0 && s.markFirst, s.at(pct(n)))}>
          {clock(n)}
        </span>
      ))}
      <span {...stylex.props(s.head, s.at(pct(t)))} />
      <span {...stylex.props(s.rangeFocus)} />
      <input type="range" aria-label="Position" aria-valuetext={\`\${clock(t)}, step \${current} of \${STEPS.length}\`} min={0} max={LENGTH} step={0.1} value={t} onChange={event => onSeek(Math.min(edge, Number(event.target.value)))} {...stylex.props(s.range)} />
      {flags.map(at => (
        <Tap key={at} xstyle={[s.flag, s.at(pct(at))]} aria-label={\`Go to flag at \${clock(at)}\`} onClick={() => onSeek(at)}>
          <Icon icon={FlagIcon} size="xsm" color="inherit" fill="currentColor" />
        </Tap>
      ))}
      {hover !== null && (
        <div aria-hidden="true" {...stylex.props(s.peek, s.at(\`clamp(112px, \${pct(hover)}, calc(100% - 112px))\`))}>
          <Viewport t={hover} showTargets isSmall />
          <div {...stylex.props(s.peekText)}>
            <span {...stylex.props(s.truncate)}>{stepAt(hover).action}</span>
            <span {...stylex.props(s.num, s.pq)}>{clock(hover)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function StepRow({step, t, edge, isCurrent, onPick}: {step: Step; t: number; edge: number; isCurrent: boolean; onPick: () => void}) {
  const isAhead = step.start > edge;
  const isPending = !isAhead && step.end > edge;
  const isBad = Boolean(step.fails);
  const row = useRef<HTMLLIElement>(null);
  const isStacked = useMediaQuery('(max-width: 1039px)');
  useEffect(() => {
    if (isCurrent && !isStacked) {
      row.current?.scrollIntoView({block: 'nearest'});
    }
  }, [isCurrent, isStacked]);
  return (
    <li ref={row} {...stylex.props(s.stepWrap, isCurrent && (isBad ? s.stepBad : s.stepOn), isAhead && s.stepAhead)}>
      <Tap xstyle={s.step} disabled={isAhead} aria-current={isCurrent ? 'step' : undefined} onClick={onPick}>
        <span {...stylex.props(s.small)} style={{textAlign: 'end'}}>
          {step.n}
        </span>
        <span {...stylex.props(s.kind, isBad && s.bad)}>
          <Icon icon={KIND_ICON[step.kind]} size="sm" color="inherit" />
        </span>
        <span {...stylex.props(s.truncate, isBad && s.bad)} style={{fontWeight: isCurrent ? 600 : 400}}>
          {step.action}
        </span>
        <span {...stylex.props(s.small, isBad && s.bad)}>{isPending ? 'Running' : isBad ? 'Failed' : clock(step.start)}</span>
        {isCurrent && t < step.end && !isBad && (
          <span {...stylex.props(s.progress)}>
            <span {...stylex.props(s.progressFill, s.wide(\`\${between(t, step.start, step.end) * 100}%\`))} />
          </span>
        )}
      </Tap>
      {isCurrent && (
        <dl {...stylex.props(s.detail)}>
          <dt {...stylex.props(s.quiet)}>Target</dt>
          <dd {...stylex.props(s.dd, s.mono)}>{step.target}</dd>
          <dt {...stylex.props(s.quiet)}>Result</dt>
          <dd {...stylex.props(s.dd)}>{isPending ? 'Waiting for the page' : step.result}</dd>
          <dt {...stylex.props(s.quiet)}>Took</dt>
          <dd {...stylex.props(s.dd, s.num)}>{(Math.min(step.end, edge) - step.start).toFixed(1)}s</dd>
        </dl>
      )}
    </li>
  );
}

// ============= PAGE =============

const SPEEDS = [1, 2, 4];

export default function BrowserSessionReplay() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [edge, setEdge] = useState(LIVE_AT);
  const [at, setAt] = useState(35);
  const [isLive, setIsLive] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [skipsPauses, setSkipsPauses] = useState(true);
  const [showTargets, setShowTargets] = useState(true);
  const [flags, setFlags] = useState<number[]>([35]);

  const t = isLive ? edge : Math.min(at, edge);
  const step = stepAt(t);
  const isRunning = edge < LENGTH;

  // The session keeps recording whether or not anyone is watching it.
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const timer = setInterval(() => setEdge(now => Math.min(LENGTH, now + 0.05)), 50);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (!isPlaying || isLive) {
      return undefined;
    }
    const timer = setInterval(() => {
      setAt(now => {
        const next = now + 0.05 * speed;
        if (skipsPauses) {
          const here = stepAt(next);
          const after = STEPS[here.n];
          // Keep a beat either side of each action so jumps stay readable.
          if (after && next > here.end + 0.9 && next < after.start - 0.6) {
            return after.start - 0.6;
          }
        }
        return next;
      });
    }, 50);
    return () => clearInterval(timer);
  }, [isPlaying, isLive, speed, skipsPauses]);

  useEffect(() => {
    if (isPlaying && at >= edge) {
      setIsPlaying(false);
      setIsLive(isRunning);
    }
  }, [at, edge, isPlaying, isRunning]);

  const seek = (next: number) => {
    setIsLive(false);
    setAt(Math.min(edge, Math.max(0, next)));
  };
  const go = (n: number) => {
    const next = STEPS[n - 1];
    if (next && next.start <= edge) {
      // Land where the step shows its outcome, or at the live edge.
      seek(Math.min(edge, next.end));
    }
  };
  const toggle = () => {
    if (isLive) {
      setAt(edge);
      setIsLive(false);
      return;
    }
    if (!isPlaying && t >= edge - 0.05) {
      setAt(0);
    }
    setIsPlaying(!isPlaying);
  };
  const flagged = flags.some(flag => Math.abs(flag - t) < 0.5);
  const toggleFlag = () => setFlags(flagged ? flags.filter(flag => Math.abs(flag - t) >= 0.5) : [...flags, Math.round(t * 10) / 10]);

  useHotkeys([
    {keys: 'space', onPress: toggle},
    {keys: 'left', onPress: () => go(step.n - 1)},
    {keys: 'right', onPress: () => go(step.n + 1)},
    {keys: 'f', onPress: toggleFlag},
  ]);

  const page = pageAt(t);
  const isMoving = isPlaying || isLive;
  const viewport = useMemo(() => <Viewport t={t} showTargets={showTargets} />, [t, showTargets]);
  const nextStep = STEPS[step.n];

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <RewindMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1} xstyle={s.grow}>
                Start a Pro trial for acme-team
              </Heading>
              <span role="status" {...stylex.props(s.state)}>
                {isRunning ? (
                  <>
                    <span {...stylex.props(s.dot, s.dotPage)} />
                    Recording
                  </>
                ) : (
                  <span {...stylex.props(s.good)}>Finished in {clock(LENGTH)}</span>
                )}
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.stage)}>
                <section aria-label="Player" {...stylex.props(s.player)}>
                  <div {...stylex.props(s.chrome)}>
                    <Icon icon={ArrowLeftIcon} size="sm" color="inherit" />
                    <Icon icon={RotateCwIcon} size="xsm" color="inherit" />
                    <span {...stylex.props(s.address)}>
                      <Icon icon={LockIcon} size="xsm" color="inherit" />
                      <span {...stylex.props(s.truncate)}>
                        northpeak.example<span {...stylex.props(s.pq)}>{page.path}</span>
                      </span>
                    </span>
                    <span {...stylex.props(s.num, s.pq)} style={{fontSize: '0.8125rem'}}>
                      {page.isLoading ? 'Loading' : 'Loaded'}
                    </span>
                  </div>
                  <div {...stylex.props(s.view)}>{viewport}</div>
                  <Timeline t={t} edge={edge} current={step.n} flags={flags} onSeek={seek} />
                  <div {...stylex.props(s.transport)}>
                    <Tap xstyle={s.key} aria-label="Previous step" disabled={step.n === 1} onClick={() => go(step.n - 1)}>
                      <Icon icon={SkipBackIcon} size="sm" color="inherit" />
                    </Tap>
                    <Tap xstyle={[s.key, s.keyMain]} aria-label={isMoving ? 'Pause' : 'Play'} onClick={toggle}>
                      <Icon icon={isMoving ? PauseIcon : PlayIcon} size="sm" color="inherit" fill="currentColor" />
                    </Tap>
                    <Tap xstyle={s.key} aria-label="Next step" disabled={!nextStep || nextStep.start > edge} onClick={() => go(step.n + 1)}>
                      <Icon icon={SkipForwardIcon} size="sm" color="inherit" />
                    </Tap>
                    <span {...stylex.props(s.time)}>
                      {clock(t)} <span {...stylex.props(s.pq)}>/ {clock(edge)}</span>
                    </span>
                    <span {...stylex.props(s.grow)} />
                    <Tooltip content={flagged ? 'Remove flag' : 'Flag this moment'}>
                      <Tap xstyle={s.key} aria-label={flagged ? 'Remove flag' : 'Flag this moment'} aria-pressed={flagged} onClick={toggleFlag}>
                        <Icon icon={FlagIcon} size="sm" color="inherit" fill={flagged ? 'currentColor' : 'none'} style={flagged ? {color: 'var(--p-accent)'} : undefined} />
                      </Tap>
                    </Tooltip>
                    {isPhone ? (
                      <Tap xstyle={[s.speed, s.speedOn]} aria-label={\`Speed \${speed} times\`} onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}>
                        {speed}×
                      </Tap>
                    ) : (
                      <span role="group" aria-label="Speed" {...stylex.props(s.speeds)}>
                        {SPEEDS.map(option => (
                          <Tap key={option} xstyle={[s.speed, speed === option && s.speedOn]} aria-pressed={speed === option} onClick={() => setSpeed(option)}>
                            {option}×
                          </Tap>
                        ))}
                      </span>
                    )}
                    {isRunning && (
                      <Tap
                        xstyle={[s.pill, isLive && s.pillOn]}
                        aria-pressed={isLive}
                        onClick={() => {
                          setIsPlaying(false);
                          setIsLive(true);
                        }}>
                        <span {...stylex.props(s.dot, isLive && s.dotLive)} />
                        {isLive ? 'Live' : 'Go live'}
                      </Tap>
                    )}
                  </div>
                </section>
              </div>

              <section aria-label="Steps" {...stylex.props(s.steps)}>
                <div {...stylex.props(s.goal)}>
                  <Heading level={2} style={{fontSize: '1.0625rem', lineHeight: '24px'}}>
                    Step {step.n} of {STEPS.length}
                  </Heading>
                  <div {...stylex.props(s.toggles)}>
                    <Switch label="Show targets" size="sm" value={showTargets} onChange={setShowTargets} />
                    <Switch label="Skip pauses" size="sm" value={skipsPauses} onChange={setSkipsPauses} />
                  </div>
                </div>
                <ol {...stylex.props(s.list)}>
                  {STEPS.map(item => (
                    <StepRow key={item.n} step={item} t={t} edge={edge} isCurrent={item.n === step.n} onPick={() => go(item.n)} />
                  ))}
                </ol>
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};