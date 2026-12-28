var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Headcount Planning: who joins when, what it costs by March, and which role
 * requests still fit.
 *
 * Frame: LayoutHeader 56 (department, new request) | LayoutContent, one column
 * (money left with its spending curve, hiring timeline by department)
 * | LayoutPanel end 368 (requests to decide, or the chosen role).
 *
 * A role costs money only from its start date to the end of the plan in March,
 * so dates and dollars are the same lever. Dragging a start date, approving a
 * request or accepting a later start all recompute the curve, the money left
 * and every request that no longer fits.
 *
 * Responsive contract:
 * - >=1140px: column with the panel.
 * - <1140px: requests sit between the money and the timeline; a chosen role
 *   opens in a bottom sheet.
 * - <720px: role names move above their bars and months become initials.
 *
 * Fixture policy: today is fixed at July 6, 2026. No clocks, randomness or network.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ChevronDownIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= THE PLAN =============
// Time is counted in months from July 1, 2026. The plan ends March 31, 2027.

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
const END = 9;
const TODAY = 0.17;
const SNAP = 0.25;
const BUDGET = 1800;

type Dept = 'Engineering' | 'Design' | 'Sales' | 'Operations' | 'Finance' | 'People';
const DEPTS: {name: Dept; now: number}[] = [
  {name: 'Engineering', now: 52}, {name: 'Sales', now: 34}, {name: 'Design', now: 18}, {name: 'Operations', now: 16}, {name: 'People', now: 12}, {name: 'Finance', now: 8},
];
const NOW_TOTAL = DEPTS.reduce((n, d) => n + d.now, 0);

type State = 'approved' | 'waiting' | 'declined';
interface Role {
  id: string; title: string; level: string; dept: Dept; place: string; stage: string; recruiter: string;
  /** Yearly cost with benefits, in $k. */
  yearly: number;
  start: number;
  state: State;
  who?: string;
  why?: string;
}

type Row = [string, string, Dept, string, string, string, number, number];
// title, level, department, place, stage, recruiter, yearly $k, start month
const APPROVED: Row[] = [
  ['Staff Product Engineer', 'L6', 'Engineering', 'San Francisco', 'Offer out', 'Ruth Okafor', 312, 1],
  ['Reliability Engineer', 'L5', 'Engineering', 'Remote', 'Offer out', 'Maya Chen', 248, 1.5],
  ['Senior Backend Engineer', 'L5', 'Engineering', 'San Francisco', 'Onsite', 'Maya Chen', 268, 3],
  ['Engineering Manager', 'M1', 'Engineering', 'San Francisco', 'Screening', 'Ruth Okafor', 275, 3.5],
  ['Infra Engineer', 'L4', 'Engineering', 'Lisbon', 'Onsite', 'Leo Barros', 226, 4],
  ['Platform Engineer', 'L4', 'Engineering', 'Remote', 'Screening', 'Maya Chen', 214, 6.25],
  ['Frontend Engineer', 'L4', 'Engineering', 'Remote', 'Sourcing', 'Maya Chen', 202, 6.5],
  ['Account Executive, Europe', 'L4', 'Sales', 'Lisbon', 'Offer out', 'Leo Barros', 210, 2.25],
  ['Enterprise Account Executive', 'L5', 'Sales', 'Remote', 'Onsite', 'Ruth Okafor', 240, 3.25],
  ['Sales Engineer', 'L4', 'Sales', 'San Francisco', 'Screening', 'Ruth Okafor', 198, 4.25],
  ['Lifecycle Marketer', 'L4', 'Sales', 'Remote', 'Screening', 'Maya Chen', 186, 6],
  ['Product Designer', 'L4', 'Design', 'Lisbon', 'Screening', 'Leo Barros', 172, 2.5],
  ['Brand Designer', 'L3', 'Design', 'San Francisco', 'Sourcing', 'Ruth Okafor', 148, 3],
  ['Workplace Coordinator', 'L3', 'Operations', 'San Francisco', 'Sourcing', 'Ruth Okafor', 118, 2.75],
  ['Technical Recruiter', 'L4', 'People', 'Lisbon', 'Screening', 'Leo Barros', 107, 3.75],
  ['Senior Accountant', 'L4', 'Finance', 'Remote', 'Offer out', 'Maya Chen', 156, 1.25],
];

type Ask = [string, string, Dept, string, number, number, string, string];
const ASKS: Ask[] = [
  ['Security Engineer', 'L5', 'Engineering', 'Remote', 288, 4, 'Tom Okonkwo', 'Two enterprise deals need a security review we can’t staff.'],
  ['Sales Development Rep', 'L2', 'Sales', 'San Francisco', 132, 2, 'Jonah Fields', 'Inbound leads wait three days for a first reply.'],
  ['Product Designer, Growth', 'L4', 'Design', 'Lisbon', 178, 3, 'Sofia Ortiz', 'Onboarding has had no designer since April.'],
  ['Machine Learning Engineer', 'L5', 'Engineering', 'San Francisco', 246, 3, 'Priya Raman', 'Search ranking is one person’s side project.'],
  ['Field Marketer', 'L4', 'Sales', 'Lisbon', 175, 6, 'Jonah Fields', 'We sponsor six European events next spring.'],
];

const ROLES: Role[] = [
  ...APPROVED.map(([title, level, dept, place, stage, recruiter, yearly, start], i): Role => ({id: \`r\${i}\`, title, level, dept, place, stage, recruiter, yearly, start, state: 'approved'})),
  ...ASKS.map(([title, level, dept, place, yearly, start, who, why], i): Role => ({id: \`a\${i}\`, title, level, dept, place, stage: 'Not open yet', recruiter: 'Not assigned', yearly, start, state: 'waiting', who, why})),
];

const costBy = (r: Role, month: number) => (r.yearly / 12) * Math.max(0, month - r.start);
const sumBy = (roles: Role[], month: number) => roles.reduce((n, r) => n + costBy(r, month), 0);
const cost = (r: Role) => costBy(r, END);

function money(k: number): string {
  const n = Math.abs(k);
  return n >= 999.5 ? \`$\${(n / 1000).toFixed(2)}M\` : \`$\${Math.round(n)}k\`;
}

function dateOf(month: number): string {
  const m = Math.min(END - 1, Math.floor(month + 0.001));
  return \`\${MONTHS[m]} \${Math.min(28, Math.round((month - m) * 28) + 1)}\`;
}

/** First month the running total passes the budget, or null. */
function runsOut(roles: Role[]): number | null {
  for (let m = 0; m <= END; m += 0.05) if (sumBy(roles, m) > BUDGET) return m;
  return null;
}

/** Earliest start that still fits the money left. */
function fitStart(r: Role, left: number): number | null {
  if (left <= 0) return null;
  const at = Math.ceil((END - (left * 12) / r.yearly) / SNAP) * SNAP;
  return at <= END - 1 && at > r.start ? at : null;
}

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 24, [NARROW]: 16}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  mark: {width: 26, height: 26, flexShrink: 0},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  bad: {color: 'var(--color-text-error)'},

  page: {
    display: 'flex', flexDirection: 'column', gap: 32, maxWidth: 1080, marginInline: 'auto', boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '24px 48px', [NARROW]: '18px 40px'},
  },
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},

  // ---- money ----
  hero: {display: 'grid', gridTemplateColumns: {default: '300px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 18, alignItems: 'center'},
  left: {margin: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  leftBig: {display: 'block', fontSize: 56, lineHeight: '60px'},
  leftText: {display: 'block', fontSize: 20, lineHeight: '26px', letterSpacing: '-0.015em'},
  heroText: {margin: 0, marginBlockStart: 10, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  curve: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},

  // ---- timeline ----
  sectionTop: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockEnd: 12},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  swatch: {width: 20, height: 10, borderRadius: 3},
  gantt: {borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', overflow: 'hidden'},
  row: {display: 'grid', gridTemplateColumns: {default: '224px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, alignItems: 'center', paddingInline: {default: '0 12px', [NARROW]: '12px'}},
  months: {borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', position: 'relative'},
  monthRow: {display: 'grid', gridTemplateColumns: 'repeat(9, minmax(0, 1fr))'},
  monthName: {paddingBlock: 8, paddingInlineStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'transparent', whiteSpace: 'nowrap'},
  monthFirst: {color: 'var(--color-text-primary)', fontWeight: 600, borderInlineStartColor: 'var(--color-border)'},
  group: {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%', boxSizing: 'border-box', paddingInline: {default: 14, [NARROW]: 12}, height: 38, border: 'none', font: 'inherit', fontSize: 14, fontWeight: 600, color: 'inherit', textAlign: 'start', cursor: 'pointer',
    backgroundColor: {default: 'var(--color-overlay-hover)', [HOVER]: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -3,
  },
  chevron: {display: 'grid', transition: {default: 'transform .15s', [CALM]: 'none'}},
  chevronShut: {transform: 'rotate(-90deg)'},
  role: {position: 'relative', minHeight: 38},
  roleOn: {backgroundColor: 'var(--hp-tint)'},
  roleName: {
    display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0, height: {default: 38, [NARROW]: 28}, boxSizing: 'border-box', paddingInlineStart: {default: 36, [NARROW]: 0}, paddingBlockStart: {default: 9, [NARROW]: 8}, paddingInlineEnd: 8, border: 'none', background: 'none', font: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', whiteSpace: 'nowrap',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -3, borderRadius: 8,
    textDecoration: {default: 'none', ':hover': 'underline'},
  },
  lane: {position: 'relative', height: 38},
  grid: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)'},
  today: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)', pointerEvents: 'none', opacity: 0.55},
  search: {position: 'absolute', insetBlockStart: 8, height: 22, display: 'flex', alignItems: 'center', paddingInlineStart: 8, boxSizing: 'border-box', borderStartStartRadius: 6, borderEndStartRadius: 6, fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'hidden', backgroundColor: 'var(--hp-search)', color: 'var(--color-text-primary)'},
  paid: {
    position: 'absolute', insetBlockStart: 8, height: 22, display: 'flex', alignItems: 'center', gap: 7, paddingInlineStart: 9, boxSizing: 'border-box', borderStartEndRadius: 6, borderEndEndRadius: 6, fontSize: 12, lineHeight: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
    backgroundColor: 'var(--hp-paid)', color: 'var(--hp-on)', cursor: {default: 'grab', ':active': 'grabbing'}, touchAction: 'pan-y', userSelect: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2,
  },
  grip: {width: 3, height: 12, borderRadius: 2, backgroundColor: 'currentColor', opacity: 0.55, flexShrink: 0},
  maybeSearch: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--hp-line)', color: 'var(--color-text-secondary)'},
  maybePaid: {backgroundColor: 'transparent', color: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 1.5px var(--hp-line)', backgroundImage: 'repeating-linear-gradient(135deg, var(--hp-search) 0 5px, transparent 5px 10px)'},

  // ---- requests ----
  panel: {display: 'flex', flexDirection: 'column', gap: 16, padding: 24},
  panelInline: {padding: 0},
  asks: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10},
  ask: {padding: 16, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', display: 'flex', flexDirection: 'column', gap: 10},
  askTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12},
  askName: {padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 4, textDecoration: {default: 'none', ':hover': 'underline'}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  askCost: {fontSize: 15, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  why: {margin: 0, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  acts: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6},
  settled: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingInline: 16, paddingBlock: 8, borderRadius: 16, backgroundColor: 'var(--color-overlay-hover)', fontSize: 14, lineHeight: '20px'},

  // ---- one role ----
  roleTitle: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em'},
  shift: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 12, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  shiftText: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  shiftDate: {fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  facts: {margin: 0, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 20, rowGap: 12, fontSize: 14, lineHeight: '20px'},
  fact: {margin: 0, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},

  form: {display: 'flex', flexDirection: 'column', gap: 16, padding: 20},
  two: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const ROOT = {
  '--hp-brand': 'light-dark(#a35f00, #f3b94d)',
  '--hp-paid': 'light-dark(#eeb03d, #e0a336)',
  '--hp-on': 'light-dark(#2a1900, #221500)',
  '--hp-search': 'light-dark(#fae3b4, #4d3b19)',
  '--hp-line': 'light-dark(#c98d2a, #a77c2f)',
  '--hp-tint': 'light-dark(#fdf4df, #2f2819)',
  '--hp-over': 'light-dark(#d13a2f, #ff867a)',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7.5" fill="var(--hp-paid)" />
      <g fill="var(--hp-on)"><rect x="5" y="6.5" width="9" height="3.5" rx="1.750" /><rect x="8.5" y="11.250" width="11" height="3.5" rx="1.750" /><rect x="13" y="16" width="8" height="3.5" rx="1.750" /></g>
    </svg>
  );
}

const WIDE = {w: 640, h: 210, left: 6, right: 58, top: 16, bottom: 26};
const SMALL = {w: 358, h: 210, left: 1, right: 52, top: 16, bottom: 26};

function Curve({approved, waiting, isSmall}: {approved: Role[]; waiting: Role[]; isSmall: boolean}) {
  const CV = isSmall ? SMALL : WIDE;
  const all = [...approved, ...waiting];
  const top = Math.max(BUDGET * 1.12, sumBy(all, END) * 1.04);
  const x = (m: number) => CV.left + (m / END) * (CV.w - CV.left - CV.right);
  const y = (k: number) => CV.h - CV.bottom - (k / top) * (CV.h - CV.top - CV.bottom);
  const steps = Array.from({length: END * 4 + 1}, (_, i) => i / 4);
  const line = (roles: Role[]) => steps.map((m, i) => \`\${i === 0 ? 'M' : 'L'}\${x(m).toFixed(1)} \${y(sumBy(roles, m)).toFixed(1)}\`).join('');
  const floor = \`L\${x(END)} \${y(0)}L\${x(0)} \${y(0)}Z\`;
  const out = runsOut(all);
  const base = sumBy(approved, END);
  const full = sumBy(all, END);
  const isApart = y(base) - y(full) > 16;
  return (
    <svg viewBox={\`0 0 \${CV.w} \${CV.h}\`} role="img" aria-label={\`Approved roles cost \${money(base)} by March, \${money(full)} with every request, against a \${money(BUDGET)} budget.\`} {...stylex.props(s.curve)}>
      <defs>
        <pattern id="hp-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill="var(--hp-search)" /></pattern>
        <clipPath id="hp-over"><rect x="0" y="0" width={CV.w} height={y(BUDGET)} /></clipPath>
      </defs>
      {MONTHS.map((m, i) => (
        <g key={m}>
          <line x1={x(i)} x2={x(i)} y1={CV.top} y2={y(0)} stroke="var(--color-border)" strokeWidth="1" />
          <text x={x(i) + 4} y={CV.h - 8} fontSize="13" fill="var(--color-text-secondary)" fontFamily="var(--font-family-body)">{isSmall && i % 2 === 1 ? '' : m}</text>
        </g>
      ))}
      <path d={\`\${line(all)}\${floor}\`} fill="url(#hp-hatch)" />
      <path d={line(all)} fill="none" stroke="var(--hp-line)" strokeWidth="1.5" strokeDasharray="5 4" />
      <path d={\`\${line(approved)}\${floor}\`} fill="var(--hp-paid)" />
      <g clipPath="url(#hp-over)"><path d={line(all)} fill="none" stroke="var(--hp-over)" strokeWidth="3" /></g>
      <line x1={CV.left} x2={x(END)} y1={y(BUDGET)} y2={y(BUDGET)} stroke="var(--color-text-primary)" strokeWidth="1.5" />
      <line x1={CV.left} x2={x(END)} y1={y(0)} y2={y(0)} stroke="var(--color-border-emphasized)" />
      <g fontSize="13" fontFamily="var(--font-family-body)" fill="var(--color-text-primary)">
        <text x={CV.left} y={y(BUDGET) - 7} fontWeight="600">Budget {money(BUDGET)}</text>
        <text x={x(END) + 6} y={y(base) + 5} fontWeight="600">{money(base)}</text>
        {isApart && <text x={x(END) + 6} y={y(full) + 5} fill="var(--color-text-secondary)">{money(full)}</text>}
      </g>
      {out != null && (
        <g>
          <circle cx={x(out)} cy={y(BUDGET)} r="5.5" fill="var(--hp-over)" stroke="var(--color-background-body)" strokeWidth="2" />
          <text x={x(out) - 10} y={y(BUDGET) - 8} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--hp-over)" fontFamily="var(--font-family-body)">Runs out {dateOf(out)}</text>
        </g>
      )}
    </svg>
  );
}

interface BarProps {role: Role; isPhone: boolean; onMove: (start: number) => void; onPick: () => void}

function RoleBar({role, isPhone, onMove, onPick}: BarProps) {
  const lane = useRef<HTMLDivElement>(null);
  const drag = useRef<{x: number; start: number} | null>(null);
  const isWaiting = role.state === 'waiting';
  const pct = (m: number) => \`\${(m / END) * 100}%\`;
  const clamp = (n: number) => Math.min(END - 0.5, Math.max(0.5, Math.round(n / SNAP) * SNAP));
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {x: e.clientX, start: role.start};
    onPick();
  };
  const onDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current == null || lane.current == null) return;
    const next = clamp(drag.current.start + ((e.clientX - drag.current.x) / lane.current.clientWidth) * END);
    if (next !== role.start) onMove(next);
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onMove(clamp(role.start + (e.key === 'ArrowRight' ? SNAP : -SNAP)));
  };
  const months = END - role.start;
  const room = months * (isPhone ? 38 : 88);
  return (
    <div ref={lane} {...stylex.props(s.lane)}>
      {MONTHS.map((m, i) => i % 3 === 0 && i > 0 ? <span key={m} {...stylex.props(s.grid)} style={{left: pct(i)}} /> : null)}
      <div {...stylex.props(s.search, isWaiting && s.maybeSearch)} style={{left: pct(TODAY), width: \`calc(\${pct(role.start - TODAY)} - 2px)\`}}>{(role.start - TODAY) * (isPhone ? 38 : 88) > 66 ? (isWaiting ? 'Requested' : role.stage) : ''}</div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={\`Start date for \${role.title}\`}
        aria-valuemin={0.5}
        aria-valuemax={END - 0.5}
        aria-valuenow={role.start}
        aria-valuetext={\`\${dateOf(role.start)}, costs \${money(cost(role))} by March\`}
        onPointerDown={onDown}
        onPointerMove={onDrag}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={onKey}
        {...stylex.props(s.paid, isWaiting && s.maybePaid)}
        style={{left: pct(role.start), width: pct(months)}}>
        <span {...stylex.props(s.grip)} />
        {room > 118 ? \`\${dateOf(role.start)}, \${money(cost(role))}\` : room > 58 ? money(cost(role)) : ''}
      </div>
      <span {...stylex.props(s.today)} style={{left: pct(TODAY)}} />
    </div>
  );
}

interface RequestProps {role: Role; left: number; onState: (state: State) => void; onStart: (n: number) => void; onPick: () => void}

function Request({role, left, onState, onStart, onPick}: RequestProps) {
  if (role.state !== 'waiting') {
    return (
      <li {...stylex.props(s.settled)}>
        <span>{role.title}<br /><span {...stylex.props(s.quiet)}>{role.state === 'approved' ? \`Approved, starts \${dateOf(role.start)}\` : 'Declined'}</span></span>
        <Button label="Undo" variant="ghost" onClick={() => onState('waiting')} />
      </li>
    );
  }
  const over = cost(role) - left;
  const isOver = over > 0.5;
  const fit = isOver ? fitStart(role, left) : null;
  return (
    <li {...stylex.props(s.ask)}>
      <div>
        <div {...stylex.props(s.askTop)}>
          <button type="button" onClick={onPick} {...stylex.props(s.askName)}>{role.title}</button>
          <span {...stylex.props(s.askCost)}>{money(cost(role))}</span>
        </div>
        <div {...stylex.props(s.askTop, s.quiet)}>
          <span>{role.who}, for {dateOf(role.start)}</span>
          <span {...stylex.props(isOver && s.bad)}>{isOver ? \`\${money(over)} too much\` : 'Fits'}</span>
        </div>
      </div>
      <p {...stylex.props(s.why)}>{role.why}</p>
      <div {...stylex.props(s.acts)}>
        {fit == null ? (
          <Button label="Approve" variant={isOver ? 'secondary' : 'primary'} onClick={() => onState('approved')} />
        ) : (
          <Button label={\`Approve for \${dateOf(fit)}\`} variant="primary" onClick={() => { onStart(fit); onState('approved'); }} />
        )}
        <Button label="Decline" variant="ghost" onClick={() => onState('declined')} />
      </div>
    </li>
  );
}

function RoleDetail({role, onBack, onMove}: {role: Role; onBack?: () => void; onMove: (n: number) => void}) {
  const later = role.start + 1 <= END - 0.5;
  return (
    <>
      {onBack != null && <div><Button label="Requests" variant="ghost" size="sm" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={onBack} style={{marginInlineStart: -8}} /></div>}
      <div>
        <h2 {...stylex.props(s.roleTitle)}>{role.title}</h2>
        <div {...stylex.props(s.quiet)}>{role.level}, {role.dept}, {role.place}</div>
      </div>
      <div {...stylex.props(s.shift)}>
        <IconButton label="A week earlier" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={role.start <= 0.5} onClick={() => onMove(role.start - SNAP)} />
        <span {...stylex.props(s.shiftText)} aria-live="polite"><span {...stylex.props(s.quiet)}>Starts</span><span {...stylex.props(s.shiftDate)}>{dateOf(role.start)}</span></span>
        <IconButton label="A week later" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} isDisabled={role.start >= END - 0.5} onClick={() => onMove(role.start + SNAP)} />
      </div>
      <dl {...stylex.props(s.facts)}>
        <dt>Cost by March</dt><dd {...stylex.props(s.fact)}><strong>{money(cost(role))}</strong></dd>
        <dt>Cost for a full year</dt><dd {...stylex.props(s.fact)}>{money(role.yearly)}</dd>
        <dt>Stage</dt><dd {...stylex.props(s.fact)}>{role.stage}</dd>
        <dt>{role.who == null ? 'Recruiter' : 'Asked by'}</dt><dd {...stylex.props(s.fact)}>{role.who ?? role.recruiter}</dd>
      </dl>
      {later && <Button label={\`Wait a month, save \${money(role.yearly / 12)}\`} variant="secondary" size="lg" width="100%" onClick={() => onMove(role.start + 1)} />}
    </>
  );
}

function RequestForm({onCancel, onSave}: {onCancel: () => void; onSave: (title: string, dept: Dept, yearly: number, start: number, why: string) => void}) {
  const [title, setTitle] = useState('');
  const [dept, setDept] = useState<string>('Engineering');
  const [yearly, setYearly] = useState('180');
  const [start, setStart] = useState('4');
  const [why, setWhy] = useState('');
  const amount = Number(yearly.replace(/[^0-9.]/g, ''));
  const isBadAmount = !(amount >= 40 && amount <= 900);
  const isReady = title.trim() !== '' && why.trim() !== '' && !isBadAmount;
  return (
    <div {...stylex.props(s.form)}>
      <TextInput label="Role" value={title} onChange={setTitle} placeholder="Data Analyst" hasAutoFocus />
      <Selector label="Department" options={DEPTS.map(d => d.name)} value={dept} onChange={setDept} />
      <div {...stylex.props(s.two)}>
        <TextInput label="Yearly cost, $k" value={yearly} onChange={setYearly} status={isBadAmount ? {type: 'error', message: 'Between 40 and 900'} : undefined} />
        <Selector label="Starts" options={MONTHS.slice(1).map((m, i) => ({value: String(i + 1), label: \`\${m} 1\`}))} value={start} onChange={setStart} />
      </div>
      <TextInput label="Why now?" value={why} onChange={setWhy} placeholder="What stays undone without them" />
      <div {...stylex.props(s.formEnd)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label="Send request" variant="primary" isDisabled={!isReady} onClick={() => onSave(title.trim(), dept as Dept, amount, Number(start), why.trim())} />
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function HeadcountPlanning() {
  const hasPanel = useMediaQuery('(min-width: 1140px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isSmall = useMediaQuery('(max-width: 919px)');
  const [roles, setRoles] = useState(ROLES);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [shut, setShut] = useState<string[]>([]);
  const [isAsking, setIsAsking] = useState(false);

  const approved = roles.filter(r => r.state === 'approved');
  const waiting = roles.filter(r => r.state === 'waiting');
  const requests = roles.filter(r => r.id.startsWith('a'));
  const left = BUDGET - sumBy(approved, END);
  const asked = sumBy(waiting, END);
  const isOver = left < 0;
  const picked = roles.find(r => r.id === pickedId);
  const patch = (id: string, change: Partial<Role>) => setRoles(prev => prev.map(r => (r.id === id ? {...r, ...change} : r)));

  const story = waiting.length === 0
    ? \`Every request is decided.\`
    : asked > left
      ? \`\${waiting.length === 1 ? 'The last request asks' : \`The \${waiting.length} requests ask\`} for \${money(asked)}\${left <= 0 ? ' on top' : \`, \${money(Math.round(asked) - Math.round(left))} more than there is\`}.\`
      : \`\${waiting.length === 1 ? 'The last request' : \`All \${waiting.length} requests\`} would fit, using \${money(asked)}.\`;

  const order: Record<State, number> = {waiting: 0, approved: 1, declined: 2};
  const panel = (
    <div {...stylex.props(s.panel, !hasPanel && s.panelInline)}>
      {picked != null && hasPanel ? (
        <RoleDetail role={picked} onBack={() => setPickedId(null)} onMove={start => patch(picked.id, {start})} />
      ) : (
        <>
          <h2 {...stylex.props(s.h2)}>{waiting.length === 0 ? 'No requests waiting' : \`\${waiting.length} \${waiting.length === 1 ? 'request' : 'requests'} to decide\`}</h2>
          <ul {...stylex.props(s.asks)}>
            {[...requests].sort((a, b) => order[a.state] - order[b.state]).map(r => (
              <Request key={r.id} role={r} left={left} onState={state => patch(r.id, {state})} onStart={start => patch(r.id, {start})} onPick={() => setPickedId(r.id)} />
            ))}
          </ul>
        </>
      )}
    </div>
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <span {...stylex.props(s.brand)}><Mark />{isPhone ? 'Headcount' : 'Headcount plan'}</span>
              <span {...stylex.props(s.gap)} />
              {!isPhone && <Selector label="Department" isLabelHidden width={180} value={filter} onChange={setFilter} options={[{value: 'all', label: 'All departments'}, ...DEPTS.map(d => ({value: d.name, label: d.name}))]} />}
              <Button label="Request a role" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsAsking(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section {...stylex.props(s.hero)} aria-label="Hiring budget">
                <div>
                  <h1 {...stylex.props(s.left)} aria-live="polite">
                    <span {...stylex.props(s.leftBig, isOver && s.bad)}>{money(left)}</span>
                    <span {...stylex.props(s.leftText)}>{isOver ? 'over budget by March' : 'left to hire with by March'}</span>
                  </h1>
                  <p {...stylex.props(s.heroText)}>{NOW_TOTAL} people today, {NOW_TOTAL + approved.length} by the end of March. {story}</p>
                </div>
                <Curve approved={approved} waiting={waiting} isSmall={isSmall} />
              </section>

              {!hasPanel && panel}

              <section aria-label="Hiring timeline">
                <div {...stylex.props(s.sectionTop)}>
                  <h2 {...stylex.props(s.h2)}>Who starts when</h2>
                  <span {...stylex.props(s.key)}><span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--hp-search)'}} />Hiring</span>
                  <span {...stylex.props(s.key)}><span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--hp-paid)'}} />On payroll</span>
                  <span {...stylex.props(s.key)}><span {...stylex.props(s.swatch, s.maybePaid)} />Requested</span>
                  <span {...stylex.props(s.gap)} />
                  {!isPhone && <span {...stylex.props(s.quiet)}>Drag a bar to move its start</span>}
                </div>
                <div {...stylex.props(s.gantt)}>
                  <div {...stylex.props(s.row, s.months)}>
                    {!isPhone && <span />}
                    <div {...stylex.props(s.monthRow)}>
                      {MONTHS.map((m, i) => {
                        const isFirst = i % 3 === 0;
                        return <span key={m} {...stylex.props(s.monthName, isFirst && s.monthFirst)}>{m}{!isPhone && i === 0 ? ' 2026' : !isPhone && i === 6 ? ' 2027' : ''}</span>;
                      })}
                    </div>
                  </div>
                  {DEPTS.filter(d => filter === 'all' || filter === d.name).map(d => {
                    const mine = roles.filter(r => r.dept === d.name && r.state !== 'declined');
                    const isShut = shut.includes(d.name);
                    const joining = mine.filter(r => r.state === 'approved').length;
                    return (
                      <div key={d.name}>
                        <button type="button" aria-expanded={!isShut} onClick={() => setShut(prev => (isShut ? prev.filter(x => x !== d.name) : [...prev, d.name]))} {...stylex.props(s.group)}>
                          <span {...stylex.props(s.chevron, isShut && s.chevronShut)}><Icon icon={ChevronDownIcon} size="sm" color="secondary" /></span>
                          {d.name}
                          <span {...stylex.props(s.gap)} />
                          <span {...stylex.props(s.quiet, s.num)}>{d.now} today, {d.now + joining} by March</span>
                        </button>
                        {!isShut && mine.map(r => {
                          const isOn = r.id === pickedId;
                          return (
                            <div key={r.id} {...stylex.props(s.row, s.role, isOn && s.roleOn)}>
                              <button type="button" aria-pressed={isOn} onClick={() => setPickedId(isOn ? null : r.id)} {...stylex.props(s.roleName)}>{r.title}</button>
                              <RoleBar role={r} isPhone={isPhone} onMove={start => patch(r.id, {start})} onPick={() => hasPanel && setPickedId(r.id)} />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
            <BottomSheet label="Role" height="hug" isOpen={picked != null && !hasPanel} onOpenChange={() => setPickedId(null)}>
              {picked != null && <div {...stylex.props(s.panel, s.panelInline)}><RoleDetail role={picked} onMove={start => patch(picked.id, {start})} /></div>}
            </BottomSheet>
            <Dialog isOpen={isAsking} onOpenChange={setIsAsking} width={460} purpose="form">
              <DialogHeader title="Request a role" onOpenChange={setIsAsking} />
              <RequestForm onCancel={() => setIsAsking(false)} onSave={(title, dept, yearly, start, why) => {
                setRoles(prev => [...prev, {id: \`a\${prev.length}\`, title, level: 'Level to be set', dept, place: 'Any office', stage: 'Not open yet', recruiter: 'Not assigned', yearly, start, state: 'waiting', who: 'You', why}]);
                setPickedId(null);
                setIsAsking(false);
              }} />
            </Dialog>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={368} padding={0} hasDivider label="Requests">{panel}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};