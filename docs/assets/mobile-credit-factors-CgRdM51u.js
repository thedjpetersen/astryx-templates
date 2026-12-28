var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Bellwether — Credit Factors. One score, taken apart, with a safe place to rehearse.
 *
 * Frame: 60px header · score dial · five factor rows · three tabs · a non-modal
 *   what-if sheet that leaves the dial in view.
 * Responsive contract: the dial scales with the column; from 480px up the column
 *   stays 430px wide and centered. The sheet matches the column width.
 * Container policy: dial on the bare stage, factors in one grouped list.
 * Fixture policy: 300 + five contributions = 713. What-if points are simple,
 *   fixed rules, and they vanish when the sheet closes.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  BellIcon,
  CalendarCheckIcon,
  ChevronDownIcon,
  CreditCardIcon,
  FileSearchIcon,
  GaugeIcon,
  HourglassIcon,
  LayersIcon,
  LineChartIcon,
  PercentIcon,
  SlidersHorizontalIcon,
  TrendingUpIcon,
  XIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';

const THEME = {
  '--brand': 'light-dark(#0B5C4A, #6FD8B8)',
  '--ring': 'light-dark(#0B5C4A, #6FD8B8)',
  '--strong': 'light-dark(#12806A, #4CC9A4)',
  '--fair': 'light-dark(#C27A00, #F2B33D)',
  '--weak': 'light-dark(#C4442F, #FF8A73)',
  '--strong-soft': 'light-dark(#CBE8DF, #1F4038)',
  '--fair-soft': 'light-dark(#F7E3BC, #46371A)',
  '--weak-soft': 'light-dark(#F8D5CD, #4A2720)',
  '--color-accent': 'light-dark(#0B5C4A, #6FD8B8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06251D)',
  '--color-accent-muted': 'light-dark(rgba(11,92,74,0.12), rgba(111,216,184,0.18))',
  '--stage': 'color-mix(in srgb, var(--brand) 3%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, var(--brand) 8%, var(--color-background-body))',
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

type FactorId = 'payment' | 'use' | 'age' | 'mix' | 'inquiries';

interface Factor {
  id: FactorId;
  name: string;
  icon: LucideIcon;
  weight: number;
  max: number;
  points: number;
  fact: string;
  advice: string;
  trend: number[];
}

const FACTORS: Factor[] = [
  {
    id: 'payment',
    name: 'Paying on time',
    icon: CalendarCheckIcon,
    weight: 35,
    max: 193,
    points: 185,
    fact: '115 of 120 payments',
    advice: 'Your strongest factor. Late marks from 2021 drop off next March.',
    trend: [92, 92, 93, 93, 94, 94, 95, 95, 95, 96, 96, 96],
  },
  {
    id: 'use',
    name: 'Credit used',
    icon: PercentIcon,
    weight: 30,
    max: 165,
    points: 91,
    fact: '$4,896 of $7,200',
    advice: 'The fastest way up. Getting under 30% usually helps within two months.',
    trend: [72, 70, 66, 63, 60, 58, 60, 57, 56, 54, 56, 55],
  },
  {
    id: 'age',
    name: 'Age of accounts',
    icon: HourglassIcon,
    weight: 15,
    max: 82,
    points: 68,
    fact: 'Average 6 yr 4 mo',
    advice: 'Your oldest card is 11 years old. Keeping it open protects this.',
    trend: [78, 78, 79, 79, 80, 80, 81, 81, 82, 82, 83, 83],
  },
  {
    id: 'mix',
    name: 'Types of credit',
    icon: LayersIcon,
    weight: 10,
    max: 55,
    points: 41,
    fact: '2 of 3 kinds',
    advice: 'You have cards and an auto loan. There’s no need to borrow just for this.',
    trend: [68, 68, 68, 75, 75, 75, 75, 75, 75, 75, 75, 75],
  },
  {
    id: 'inquiries',
    name: 'New applications',
    icon: FileSearchIcon,
    weight: 10,
    max: 55,
    points: 28,
    fact: '3 checks this year',
    advice: 'Each hard check fades after 12 months. The next one clears in September.',
    trend: [70, 70, 64, 64, 58, 58, 58, 51, 51, 51, 51, 51],
  },
];

const FLOOR = 300;
const RANGE = 550;
const SCORE = FLOOR + FACTORS.reduce((sum, f) => sum + f.points, 0); // 713
const HISTORY = [694, 695, 698, 700, 702, 703, 705, 706, 708, 710, 712, SCORE];
const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

interface Notice {
  id: string;
  icon: LucideIcon;
  title: string;
  when: string;
}

const NOTICES: Notice[] = [
  {id: 'a', icon: PercentIcon, title: 'You’re using 68% of your credit', when: '2 days ago'},
  {id: 'b', icon: FileSearchIcon, title: 'Apex Auto Finance checked your credit', when: '5 days ago'},
  {id: 'c', icon: TrendingUpIcon, title: 'Your score rose 1 point to 713', when: 'June 20'},
  {id: 'd', icon: CalendarCheckIcon, title: '24 months of payments on time', when: 'June 18'},
  {id: 'e', icon: CreditCardIcon, title: 'Horizon Visa raised your limit by $1,200', when: 'June 4'},
];

interface WhatIf {
  use: number;
  months: number;
  closeOldest: boolean;
}

const TODAY: WhatIf = {use: 68, months: 0, closeOldest: false};

function effects(w: WhatIf): Record<FactorId, number> {
  return {
    payment: Math.round(w.months / 3),
    use: Math.round((TODAY.use - w.use) * 0.6),
    age: w.closeOldest ? -9 : 0,
    mix: w.closeOldest ? -3 : 0,
    inquiries: Math.round(w.months * 0.75),
  };
}

type Grade = 'strong' | 'fair' | 'weak';
const gradeOf = (health: number): Grade => (health >= 80 ? 'strong' : health >= 54 ? 'fair' : 'weak');
const GRADE_WORD: Record<Grade, string> = {strong: 'Strong', fair: 'Fair', weak: 'Weak'};
const signed = (n: number) => (n > 0 ? \`+\${n}\` : \`−\${Math.abs(n)}\`);

function band(score: number): string {
  if (score >= 800) return 'Exceptional';
  if (score >= 740) return 'Very good';
  if (score >= 670) return 'Good';
  return 'Fair';
}

// ---------------------------------------------------------------------------
// SCORE DIAL — each factor owns an arc as wide as its weight, filled by health.
// ---------------------------------------------------------------------------

const CX = 179;
const CY = 158;
const SWEEP = 216;
const START = -108;

function polar(deg: number, r: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return {x: CX + r * Math.cos(a), y: CY + r * Math.sin(a)};
}

function arc(from: number, to: number, r: number): string {
  const p = polar(from, r);
  const q = polar(to, r);
  return \`M\${p.x.toFixed(2)} \${p.y.toFixed(2)}A\${r} \${r} 0 \${to - from > 180 ? 1 : 0} 1 \${q.x.toFixed(2)} \${q.y.toFixed(2)}\`;
}

const dial = stylex.create({
  wrap: {position: 'relative', flexShrink: 0, paddingInline: '16px'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  strong: {stroke: 'var(--strong)'},
  fair: {stroke: 'var(--fair)'},
  weak: {stroke: 'var(--weak)'},
  strongSoft: {stroke: 'var(--strong-soft)'},
  fairSoft: {stroke: 'var(--fair-soft)'},
  weakSoft: {stroke: 'var(--weak-soft)'},
  fill: {
    transitionProperty: 'stroke-dasharray, stroke',
    transitionDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  needle: {
    transformOrigin: \`\${CX}px \${CY}px\`,
    transitionProperty: 'transform',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  center: {
    position: 'absolute',
    insetInline: 0,
    bottom: '18px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  score: {
    fontSize: '72px',
    fontWeight: 700,
    lineHeight: 0.95,
    letterSpacing: '-0.05em',
    fontVariantNumeric: 'tabular-nums',
  },
  band: {marginTop: '6px', fontSize: '15px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  bandUp: {color: 'var(--color-text-success)'},
  bandDown: {color: 'var(--color-text-error)'},
});

const STROKE = {strong: dial.strong, fair: dial.fair, weak: dial.weak};
const STROKE_SOFT = {strong: dial.strongSoft, fair: dial.fairSoft, weak: dial.weakSoft};

function Dial({delta, active, onPick}: {delta: Record<FactorId, number>; active: FactorId | null; onPick: (id: FactorId) => void}) {
  const change = FACTORS.reduce((sum, f) => sum + delta[f.id], 0);
  const score = SCORE + change;
  const angle = (s: number) => START + ((s - FLOOR) / RANGE) * SWEEP;
  let cursor = START;
  return (
    <div {...stylex.props(dial.wrap)}>
      <svg
        viewBox="0 0 358 224"
        role="img"
        aria-label={\`Score \${score} of 850. \${FACTORS.map(f => \`\${f.name} \${Math.round((f.points / f.max) * 100)} percent\`).join(', ')}.\`}
        {...stylex.props(dial.svg)}>
        {FACTORS.map(f => {
          const span = (f.weight / 100) * SWEEP;
          const from = cursor + 1.6;
          const to = cursor + span - 1.6;
          cursor += span;
          const health = Math.min(100, ((f.points + delta[f.id]) / f.max) * 100);
          const grade = gradeOf(health);
          const length = ((to - from) * Math.PI * 128) / 180;
          const isDim = active != null && active !== f.id;
          return (
            <g key={f.id} opacity={isDim ? 0.35 : 1} onClick={() => onPick(f.id)} style={{cursor: 'pointer'}}>
              <path d={arc(from, to, 128)} fill="none" strokeWidth="26" {...stylex.props(STROKE_SOFT[grade])} />
              <path
                d={arc(from, to, 128)}
                fill="none"
                strokeWidth="26"
                {...stylex.props(dial.fill, STROKE[grade])}
                style={{strokeDasharray: \`\${(length * health) / 100} \${length + 1}\`}}
              />
            </g>
          );
        })}
        {[300, 850].map(s => {
          const p = polar(angle(s), 128);
          return (
            <text key={s} x={p.x} y={p.y + 24} textAnchor="middle" fontSize="12" fontWeight="500" fill="var(--color-text-secondary)">
              {s}
            </text>
          );
        })}
        {change !== 0 && (
          <path
            d={change > 0 ? arc(angle(SCORE), angle(score), 100) : arc(angle(score), angle(SCORE), 100)}
            fill="none"
            stroke={change > 0 ? 'var(--strong)' : 'var(--weak)'}
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}
        <g {...stylex.props(dial.needle)} style={{transform: \`rotate(\${angle(score)}deg)\`}}>
          <path d={\`M\${CX} \${CY - 108}l-8 15h16Z\`} fill="var(--color-text-primary)" />
        </g>
      </svg>
      <div {...stylex.props(dial.center)}>
        <span {...stylex.props(dial.score)}>{score}</span>
        <span {...stylex.props(dial.band, change > 0 && dial.bandUp, change < 0 && dial.bandDown)}>
          {change === 0 ? \`\${band(score)}, up 19 this year\` : \`\${band(score)}, \${signed(change)} from today\`}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// FACTOR LIST
// ---------------------------------------------------------------------------

const rows = stylex.create({
  group: {
    marginInline: '12px',
    marginTop: '14px',
    marginBottom: '12px',
    borderRadius: '24px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  next: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginInline: '12px',
    marginBottom: '20px',
    paddingBlock: '14px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '14px',
    borderRadius: '24px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  nextCopy: {flexGrow: 1, minWidth: 0},
  item: {
    borderTopWidth: {default: '1px', ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  head: {
    display: 'grid',
    gridTemplateColumns: '36px 1fr auto 20px',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '68px',
    paddingInline: '16px',
    outlineOffset: '-2px',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  icon: {display: 'grid', placeItems: 'center', width: '36px', height: '36px', borderRadius: '12px'},
  strong: {backgroundColor: 'var(--strong-soft)', color: 'var(--color-text-primary)'},
  fair: {backgroundColor: 'var(--fair-soft)', color: 'var(--color-text-primary)'},
  weak: {backgroundColor: 'var(--weak-soft)', color: 'var(--color-text-primary)'},
  name: {fontSize: '16px', fontWeight: 600, lineHeight: 1.3},
  meta: {fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.4, fontVariantNumeric: 'tabular-nums'},
  points: {textAlign: 'end', fontSize: '16px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  up: {color: 'var(--color-text-success)'},
  down: {color: 'var(--color-text-error)'},
  chev: {
    display: 'grid',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: '200ms',
  },
  chevOpen: {transform: 'rotate(180deg)'},
  detail: {paddingInline: '16px', paddingBottom: '18px', display: 'flex', flexDirection: 'column', gap: '14px'},
  advice: {margin: 0, fontSize: '15px', lineHeight: 1.45, textWrap: 'pretty'},
  trend: {display: 'block', width: '100%', height: '64px'},
  scale: {display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--color-text-secondary)'},
});

const TINT = {strong: rows.strong, fair: rows.fair, weak: rows.weak};

function Trend({values, grade}: {values: number[]; grade: Grade}) {
  const min = Math.min(...values) - 4;
  const max = Math.max(...values) + 4;
  const pts = values.map((v, i) => [4 + (i * 318) / 11, 58 - ((v - min) / (max - min)) * 50] as const);
  const d = pts.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');
  const last = pts[11];
  return (
    <div>
      <svg viewBox="0 0 326 64" aria-hidden {...stylex.props(rows.trend)}>
        <path d={d} fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" {...stylex.props(STROKE[grade])} />
        <circle cx={last[0]} cy={last[1]} r="4.5" fill="var(--color-background-card)" strokeWidth="3" {...stylex.props(STROKE[grade])} />
      </svg>
      <div {...stylex.props(rows.scale)}>
        <span>July</span>
        <span>
          {values[0]}% to {values[11]}% health
        </span>
        <span>June</span>
      </div>
    </div>
  );
}

const PAYDOWN = 2880; // from 68% to 28% of a $7,200 limit

function NextStep({onTry}: {onTry: () => void}) {
  return (
    <section {...stylex.props(rows.next)}>
      <div {...stylex.props(rows.nextCopy)}>
        <div {...stylex.props(rows.name)}>Your quickest win</div>
        <div {...stylex.props(rows.meta)}>Pay down \${PAYDOWN.toLocaleString('en-US')} for about 24 points</div>
      </div>
      <Button label="Try it" variant="secondary" style={{height: 44, flexShrink: 0}} onClick={onTry} />
    </section>
  );
}

function FactorList({delta, open, onToggle}: {delta: Record<FactorId, number>; open: FactorId | null; onToggle: (id: FactorId) => void}) {
  return (
    <section aria-label="What makes up your score" {...stylex.props(rows.group)}>
      {FACTORS.map(f => {
        const change = delta[f.id];
        const health = Math.min(100, ((f.points + change) / f.max) * 100);
        const grade = gradeOf(health);
        const isOpen = open === f.id;
        return (
          <div key={f.id} {...stylex.props(rows.item)}>
            <button type="button" aria-expanded={isOpen} {...stylex.props(shell.press, rows.head)} onClick={() => onToggle(f.id)}>
              <span {...stylex.props(rows.icon, TINT[grade])}>
                <Icon icon={f.icon} size="sm" />
              </span>
              <span>
                <div {...stylex.props(rows.name)}>{f.name}</div>
                <div {...stylex.props(rows.meta)}>{f.fact}</div>
              </span>
              <span {...stylex.props(rows.points)}>
                <div>
                  {f.points + change}
                  <span {...stylex.props(rows.meta)}> / {f.max}</span>
                </div>
                <div {...stylex.props(rows.meta, change > 0 && rows.up, change < 0 && rows.down)}>
                  {change === 0 ? GRADE_WORD[grade] : \`\${signed(change)} points\`}
                </div>
              </span>
              <span {...stylex.props(rows.chev, isOpen && rows.chevOpen)}>
                <Icon icon={ChevronDownIcon} size="sm" />
              </span>
            </button>
            {isOpen && (
              <div {...stylex.props(rows.detail)}>
                <p {...stylex.props(rows.advice)}>{f.advice}</p>
                <Trend values={f.trend} grade={grade} />
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

// ---------------------------------------------------------------------------
// HISTORY — one scrubber across twelve months of score.
// ---------------------------------------------------------------------------

const hist = stylex.create({
  lead: {paddingInline: '20px', paddingTop: '4px'},
  figure: {fontSize: '56px', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  chart: {
    display: 'block',
    width: '100%',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    borderRadius: '20px',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
  },
  healthRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 108px 40px',
    alignItems: 'center',
    gap: '12px',
    minHeight: '48px',
    paddingInline: '16px',
    fontSize: '15px',
    borderTopWidth: {default: '1px', ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  track: {height: '8px', borderRadius: '4px', backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  bar: {height: '100%', borderRadius: '4px', transitionProperty: 'width', transitionDuration: '200ms'},
  strong: {backgroundColor: 'var(--strong)'},
  fair: {backgroundColor: 'var(--fair)'},
  weak: {backgroundColor: 'var(--weak)'},
  end: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
});

const BAR = {strong: hist.strong, fair: hist.fair, weak: hist.weak};

function HistoryTab() {
  const [month, setMonth] = useState(11);
  const x = (i: number) => 28 + (i * 334) / 11;
  const y = (s: number) => 170 - ((s - 690) / 26) * 130;
  const d = HISTORY.map((s, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(1)} \${y(s).toFixed(1)}\`).join('');
  const clamp = (i: number) => Math.max(0, Math.min(11, i));
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setMonth(clamp(Math.round((((event.clientX - box.left) / box.width) * 390 - 28) / (334 / 11))));
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setMonth(m => clamp(m + (event.key === 'ArrowLeft' ? -1 : 1)));
  };
  return (
    <>
      <div {...stylex.props(hist.lead)}>
        <Text type="body" color="secondary">{\`\${MONTHS[month]} \${month < 6 ? 2025 : 2026}\`}</Text>
        <div {...stylex.props(hist.figure)}>{HISTORY[month]}</div>
      </div>
      <svg
        viewBox="0 0 390 212"
        role="slider"
        tabIndex={0}
        aria-label="Month"
        aria-valuemin={0}
        aria-valuemax={11}
        aria-valuenow={month}
        aria-valuetext={\`\${MONTHS[month]}, score \${HISTORY[month]}\`}
        {...stylex.props(hist.chart)}
        onKeyDown={onKey}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && move(event)}>
        {[690, 700, 710].map(s => (
          <g key={s}>
            <path d={\`M28 \${y(s)}H362\`} stroke="var(--color-border)" />
            <text x="28" y={y(s) - 6} fontSize="12" fill="var(--color-text-secondary)">
              {s}
            </text>
          </g>
        ))}
        <path d={d} fill="none" stroke="var(--strong)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
        <path d={\`M\${x(month)} 24V176\`} stroke="var(--color-text-primary)" strokeWidth="2" />
        <circle cx={x(month)} cy={y(HISTORY[month])} r="8" fill="var(--color-text-primary)" />
        <circle cx={x(month)} cy={y(HISTORY[month])} r="4" fill="var(--color-background-surface)" />
        {MONTHS.map((m, i) => (
          <text
            key={m}
            x={x(i)}
            y="200"
            textAnchor="middle"
            fontSize="12"
            fontWeight={i === month ? 700 : 500}
            fill={i === month ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
            {i % 2 === 1 || i === month ? m : ''}
          </text>
        ))}
      </svg>
      <section aria-label="Factor health that month" {...stylex.props(rows.group)}>
        {FACTORS.map(f => {
          const health = f.trend[month];
          return (
            <div key={f.id} {...stylex.props(hist.healthRow)}>
              <span>{f.name}</span>
              <div {...stylex.props(hist.track)}>
                <div {...stylex.props(hist.bar, BAR[gradeOf(health)])} style={{width: \`\${health}%\`}} />
              </div>
              <span {...stylex.props(hist.end)}>{health}%</span>
            </div>
          );
        })}
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// ALERTS
// ---------------------------------------------------------------------------

const alerts = stylex.create({
  row: {
    display: 'grid',
    gridTemplateColumns: '36px 1fr 10px',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '72px',
    paddingInline: '16px',
    outlineOffset: '-2px',
    borderTopWidth: {default: '1px', ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  icon: {
    display: 'grid',
    placeItems: 'center',
    width: '36px',
    height: '36px',
    borderRadius: '12px',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--brand)',
  },
  title: {fontSize: '15px', lineHeight: 1.35},
  unread: {fontWeight: 700},
  dot: {width: '10px', height: '10px', borderRadius: '5px', backgroundColor: 'var(--color-accent)'},
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '20px', minHeight: '44px'},
});

function AlertsTab({unread, onRead}: {unread: string[]; onRead: (ids: string[]) => void}) {
  return (
    <>
      <div {...stylex.props(alerts.bar)}>
        <Text type="body" color="secondary">
          {unread.length === 0 ? 'All read' : \`\${unread.length} unread\`}
        </Text>
        {unread.length > 0 && (
          <Button label="Mark all read" variant="ghost" style={{height: 44}} onClick={() => onRead(unread)} />
        )}
      </div>
      <div {...stylex.props(rows.group)}>
        {NOTICES.map(n => {
          const isUnread = unread.includes(n.id);
          return (
            <button
              key={n.id}
              type="button"
              aria-label={isUnread ? \`\${n.title}, unread. Mark as read\` : n.title}
              {...stylex.props(shell.press, alerts.row)}
              onClick={() => isUnread && onRead([n.id])}>
              <span {...stylex.props(alerts.icon)}>
                <Icon icon={n.icon} size="sm" />
              </span>
              <span>
                <div {...stylex.props(alerts.title, isUnread && alerts.unread)}>{n.title}</div>
                <div {...stylex.props(rows.meta)}>{n.when}</div>
              </span>
              {isUnread && <span {...stylex.props(alerts.dot)} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

type TabId = 'score' | 'history' | 'alerts';

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px'},
  levers: {display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '4px'},
  leverHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '15px', fontWeight: 600},
  leverValue: {fontVariantNumeric: 'tabular-nums'},
  switchRow: {minHeight: '44px', display: 'flex', alignItems: 'center'},
});

function BellMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <path d="M16 3c6 0 9 4.6 9 10.5 0 5 1.6 7.7 3.4 9.5H3.6C5.4 21.2 7 18.5 7 13.5 7 7.6 10 3 16 3Z" fill="var(--brand)" />
      <circle cx="16" cy="26.5" r="3.5" fill="var(--fair)" />
      <path d="M12 14l3 3.5 6-7" fill="none" stroke="var(--stage)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MobileCreditFactorsTemplate() {
  const [tab, setTab] = useState<TabId>('score');
  const [openFactor, setOpenFactor] = useState<FactorId | null>(null);
  const [unread, setUnread] = useState<string[]>(['a', 'b']);
  const [isTrying, setTrying] = useState(false);
  const [whatIf, setWhatIf] = useState<WhatIf>(TODAY);
  const {toast, show, clear} = useToast();

  const delta = effects(isTrying ? whatIf : TODAY);
  const toggle = (id: FactorId) => setOpenFactor(prev => (prev === id ? null : id));
  const read = (ids: string[]) => {
    const before = unread;
    setUnread(before.filter(id => !ids.includes(id)));
    show(ids.length === 1 ? 'Marked as read' : \`\${ids.length} marked as read\`, () => setUnread(before));
  };
  const isTouched = whatIf.use !== TODAY.use || whatIf.months !== 0 || whatIf.closeOldest;

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <BellMark />
          <Heading level={1}>{tab === 'score' ? 'Bellwether' : tab === 'history' ? 'History' : 'Alerts'}</Heading>
          <span {...stylex.props(screen.grow)} />
          {tab === 'score' && (
            <Button
              label="What if?"
              variant="primary"
              icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
              style={{height: 44, flexShrink: 0}}
              onClick={() => {
                setOpenFactor(null);
                setTrying(true);
              }}
            />
          )}
        </header>

        <div key={tab} {...stylex.props(shell.scroll)}>
          {tab === 'score' && (
            <>
              <Dial delta={delta} active={openFactor} onPick={toggle} />
              <FactorList delta={delta} open={openFactor} onToggle={toggle} />
              {!isTrying && (
                <NextStep
                  onTry={() => {
                    setOpenFactor(null);
                    setWhatIf({...TODAY, use: 28});
                    setTrying(true);
                  }}
                />
              )}
            </>
          )}
          {tab === 'history' && <HistoryTab />}
          {tab === 'alerts' && <AlertsTab unread={unread} onRead={read} />}
        </div>

        <ToastDock toast={toast} bottom={74} onClear={clear} />
        <TabBar<TabId>
          value={tab}
          onChange={setTab}
          tabs={[
            {id: 'score', label: 'Score', icon: GaugeIcon},
            {id: 'history', label: 'History', icon: LineChartIcon},
            {id: 'alerts', label: 'Alerts', icon: BellIcon, badge: unread.length},
          ]}
        />

        <BottomSheet
          label="What if"
          isOpen={isTrying}
          onOpenChange={setTrying}
          hasScrim={false}
          height="hug"
          style={{maxWidth: 430}}>
          <div {...stylex.props(screen.sheetHead)}>
            <Heading level={2}>What if you…</Heading>
            <span>
              {isTouched && (
                <Button label="Reset" variant="ghost" style={{height: 44}} onClick={() => setWhatIf(TODAY)} />
              )}
              <IconButton
                label="Close what if"
                variant="ghost"
                icon={<Icon icon={XIcon} size="md" />}
                style={{width: 44, height: 44}}
                onClick={() => setTrying(false)}
              />
            </span>
          </div>
          <div {...stylex.props(screen.levers)}>
            <div>
              <div {...stylex.props(screen.leverHead)}>
                <span>Used less of your limit</span>
                <span {...stylex.props(screen.leverValue)}>{whatIf.use}%</span>
              </div>
              <Slider
                label="Credit used"
                isLabelHidden
                min={8}
                max={68}
                step={10}
                value={whatIf.use}
                valueDisplay="none"
                formatValue={v => \`\${v}% of limit\`}
                onChange={(use: number) => setWhatIf({...whatIf, use})}
                containerStyle={{paddingBlock: 12}}
              />
            </div>
            <div>
              <div {...stylex.props(screen.leverHead)}>
                <span>Kept paying on time</span>
                <span {...stylex.props(screen.leverValue)}>
                  {whatIf.months === 0 ? 'Today' : \`\${whatIf.months} months\`}
                </span>
              </div>
              <Slider
                label="Months of on-time payments"
                isLabelHidden
                min={0}
                max={12}
                step={3}
                value={whatIf.months}
                valueDisplay="none"
                formatValue={v => \`\${v} months\`}
                onChange={(months: number) => setWhatIf({...whatIf, months})}
                containerStyle={{paddingBlock: 12}}
              />
            </div>
            <div {...stylex.props(screen.switchRow)}>
              <Switch
                label="Closed your oldest card"
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
                value={whatIf.closeOldest}
                onChange={closeOldest => setWhatIf({...whatIf, closeOldest})}
              />
            </div>
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};