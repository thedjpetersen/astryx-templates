var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Compensation Bands: where every person sits in their pay range, and what it
 * costs to fix the ones who fell out of it.
 *
 * Frame: LayoutHeader 56 (job family, location) | LayoutContent, one column
 * (range chart, raise proposals against a budget) | LayoutPanel end 372 (the
 * selected person: pay, raise preview, equity vesting).
 *
 * All levels share one salary axis, so overlap between ranges is visible.
 * Dragging the raise slider moves the person's dot on the chart before anything
 * is proposed. Approving a proposal changes their salary, their place in the
 * range and the money left.
 *
 * Responsive contract:
 * - >=1100px: chart column with the person panel.
 * - <1100px: the person sits between the chart and the proposals.
 * - <720px: level names move above their bars and the axis shows fewer ticks.
 *
 * Fixture policy: fixed July 2026 salaries, no clocks, no randomness, no network.
 */

import {useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {ArrowRightIcon, CheckIcon, XIcon} from 'lucide-react';

// ============= RANGES =============

type LevelId = 'L3' | 'L4' | 'L5' | 'L6' | 'L7';
type PlaceId = 'sf' | 'remote' | 'lisbon';
type FamilyId = 'eng' | 'design';

const LEVELS: LevelId[] = ['L7', 'L6', 'L5', 'L4', 'L3'];

const TITLES: Record<FamilyId, Record<LevelId, string>> = {
  eng: {L3: 'Engineer', L4: 'Senior Engineer', L5: 'Staff Engineer', L6: 'Senior Staff', L7: 'Principal'},
  design: {L3: 'Designer', L4: 'Senior Designer', L5: 'Staff Designer', L6: 'Senior Staff', L7: 'Principal'},
};

/** San Francisco engineering. Other places and design scale from it. */
const BASE: Record<LevelId, {min: number; max: number; market: number}> = {
  L3: {min: 128, max: 156, market: 145},
  L4: {min: 148, max: 185, market: 172},
  L5: {min: 170, max: 212, market: 201},
  L6: {min: 195, max: 240, market: 226},
  L7: {min: 228, max: 285, market: 257},
};
const PLACE_FACTOR: Record<PlaceId, number> = {sf: 1, remote: 0.9, lisbon: 0.55};
const PLACE_LABEL: Record<PlaceId, string> = {sf: 'San Francisco', remote: 'Remote US', lisbon: 'Lisbon'};
const FAMILY_FACTOR: Record<FamilyId, number> = {eng: 1, design: 0.92};

interface Range {min: number; mid: number; max: number; low: number; market: number; high: number}

function rangeOf(family: FamilyId, place: PlaceId, level: LevelId): Range {
  const f = PLACE_FACTOR[place] * FAMILY_FACTOR[family] * 1000;
  const near = (n: number) => Math.round((n * f) / 500) * 500;
  const b = BASE[level];
  const min = near(b.min);
  const max = near(b.max);
  const market = near(b.market);
  return {min, max, mid: (min + max) / 2, market, low: Math.round(market * 0.92), high: Math.round(market * 1.09)};
}

// ============= PEOPLE =============

interface Grant {start: number; value: number}
interface Person {id: string; name: string; family: FamilyId; place: PlaceId; level: LevelId; pay: number; since: number; grants: Grant[]}

type Row = [string, FamilyId, PlaceId, LevelId, number, number, number, number?];
// name, family, place, level, salary in $k, joined, first grant in $k, refresh grant in $k
const ROWS: Row[] = [
  ['Grace Liu', 'eng', 'sf', 'L3', 139.5, 2024.25, 60],
  ['Noah Alvarez', 'eng', 'sf', 'L3', 131, 2025.5, 64],
  ['Yuki Mori', 'eng', 'sf', 'L3', 147, 2023.5, 56, 30],
  ['Ben Adler', 'eng', 'sf', 'L3', 123.5, 2024.75, 60],
  ['Hannah Kim', 'eng', 'sf', 'L4', 171, 2022.75, 90, 70],
  ['Caleb Nguyen', 'eng', 'sf', 'L4', 157.5, 2024, 96],
  ['June Park', 'eng', 'sf', 'L4', 163, 2023.75, 92],
  ['Ravi Menon', 'eng', 'sf', 'L4', 170, 2022, 84, 60],
  ['Iris Cole', 'eng', 'sf', 'L4', 181.5, 2021.5, 80, 75],
  ['Lena Fischer', 'eng', 'sf', 'L5', 196, 2021.75, 140, 120],
  ['Oskar Lindgren', 'eng', 'sf', 'L5', 188, 2022.5, 150, 80],
  ['Ruth Bennett', 'eng', 'sf', 'L5', 164.5, 2023, 150],
  ['Theo Grant', 'eng', 'sf', 'L5', 205, 2021, 130, 140],
  ['Marcus Webb', 'eng', 'sf', 'L6', 218.4, 2021.25, 180, 220],
  ['Nadia Osei', 'eng', 'sf', 'L6', 189, 2022.25, 190, 160],
  ['Victor Adeyemi', 'eng', 'sf', 'L6', 246.5, 2020.5, 160, 260],
  ['Elias Thorn', 'eng', 'sf', 'L7', 262, 2020, 260, 340],
  ['Mei Sato', 'eng', 'sf', 'L7', 241, 2023.25, 380, 180],
  ['Tessa Bright', 'eng', 'remote', 'L3', 124.5, 2025, 56],
  ['Sam Whitaker', 'eng', 'remote', 'L4', 151, 2023.5, 84, 50],
  ['Noor Rahman', 'eng', 'remote', 'L4', 158.5, 2022.5, 80, 60],
  ['Derek Boone', 'eng', 'remote', 'L5', 172, 2022, 130, 90],
  ['Ada Kowalski', 'eng', 'remote', 'L5', 149, 2024.25, 140],
  ['Ines Duarte', 'eng', 'remote', 'L6', 203, 2021.5, 170, 180],
  ['Rafael Costa', 'eng', 'lisbon', 'L3', 78, 2024.5, 34],
  ['Lucie Marchand', 'eng', 'lisbon', 'L4', 89.5, 2023.25, 48],
  ['Leo Martins', 'eng', 'lisbon', 'L4', 97, 2022, 44, 36],
  ['Claire Fontaine', 'eng', 'lisbon', 'L5', 92, 2022.75, 72],
  ['Marta Silva', 'eng', 'lisbon', 'L6', 121, 2021.25, 96, 90],
  ['Ingrid Solberg', 'design', 'sf', 'L3', 126, 2024.75, 52],
  ['Diego Paz', 'design', 'sf', 'L4', 149, 2023.5, 78],
  ['Tessa Nguyen', 'design', 'sf', 'L4', 133, 2024, 80],
  ['Sofia Ortiz', 'design', 'sf', 'L6', 206, 2020.75, 150, 170],
  ['Amir Shah', 'design', 'remote', 'L4', 140, 2023, 70],
  ['Britt Sanders', 'design', 'remote', 'L5', 162, 2022.25, 110, 60],
  ['Joana Reis', 'design', 'lisbon', 'L4', 84, 2022.5, 40],
  ['Hugo Matos', 'design', 'lisbon', 'L5', 101, 2021.75, 58, 40],
];

const PEOPLE: Person[] = ROWS.map(([name, family, place, level, pay, since, first, refresh]) => ({
  id: name.toLowerCase().replace(' ', '-'),
  name, family, place, level, since,
  pay: pay * 1000,
  grants: [{start: since, value: first * 1000}, ...(refresh == null ? [] : [{start: 2025.75, value: refresh * 1000}])],
}));

const NOW = 2026.5;
const BUDGET = 60000;

/** Four years, a quarter of it on the first anniversary, then every quarter. */
function vestedBy(grants: Grant[], year: number): number {
  return grants.reduce((sum, g) => {
    const age = Math.floor((year - g.start) * 4 + 0.001) / 4;
    return sum + (age < 1 ? 0 : g.value * Math.min(1, age / 4));
  }, 0);
}

const usd = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;
const short = (n: number) => \`$\${Math.round(n / 1000)}k\`;

type Spot = 'below' | 'in' | 'above';
function spotOf(pay: number, r: Range): Spot {
  if (pay < r.min) return 'below';
  return pay > r.max ? 'above' : 'in';
}

function whereText(pay: number, r: Range, level: LevelId): string {
  const spot = spotOf(pay, r);
  if (spot === 'below') return \`\${usd(r.min - pay)} below the \${level} range\`;
  if (spot === 'above') return \`\${usd(pay - r.max)} above the \${level} range\`;
  return \`\${Math.round(((pay - r.min) / (r.max - r.min)) * 100)}% of the way through the \${level} range\`;
}

/** Vertical offsets that keep neighboring dots from covering each other. */
function lanesOf(people: Person[], at: (n: number) => number, gapPct: number): Map<string, number> {
  const last = [-99, -99, -99];
  const offsets = [0, 16, -16];
  const out = new Map<string, number>();
  for (const p of [...people].sort((a, b) => a.pay - b.pay)) {
    const x = at(p.pay);
    const free = last.findIndex(l => x - l >= gapPct);
    const lane = free === -1 ? 0 : free;
    last[lane] = x;
    out.set(p.id, offsets[lane]);
  }
  return out;
}

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, minHeight: 56, boxSizing: 'border-box', paddingInline: {default: 24, [NARROW]: 16}, paddingBlock: 10},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  mark: {width: 26, height: 26, flexShrink: 0},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  page: {
    display: 'flex', flexDirection: 'column', gap: 32, maxWidth: 1060, marginInline: 'auto', boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '26px 48px', [NARROW]: '18px 40px'},
  },
  top: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 4},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyBar: {width: 22, height: 10, borderRadius: 3, backgroundColor: 'var(--cb-band)'},

  // ---- chart ----
  chart: {borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', paddingInline: {default: 20, [NARROW]: 14}, paddingBlock: '8px 14px', marginBlockStart: 16},
  row: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, alignItems: 'center'},
  rowName: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row'}, alignItems: 'baseline', columnGap: 6, paddingBlockStart: {default: 0, [NARROW]: 12}},
  level: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  lane: {position: 'relative', height: {default: 84, [NARROW]: 70}},
  tickLine: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)'},
  band: {position: 'absolute', insetBlockStart: 'calc(50% - 22px)', height: 44, borderRadius: 10, backgroundColor: 'var(--cb-band)'},
  mid: {position: 'absolute', insetBlockStart: 'calc(50% - 22px)', height: 44, width: 2, marginInlineStart: -1, backgroundColor: 'var(--cb-mid)'},
  edge: {position: 'absolute', insetBlockEnd: 1, fontSize: 12, lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', transform: 'translateX(-50%)', display: {default: 'block', [NARROW]: 'none'}},
  market: {position: 'absolute', insetBlockStart: 'calc(50% - 31px)', height: 3, borderRadius: 2, backgroundColor: 'var(--cb-market)'},
  marketMid: {position: 'absolute', insetBlockStart: 'calc(50% - 34px)', width: 9, height: 9, marginInlineStart: -4.5, transform: 'rotate(45deg)', borderRadius: 2, backgroundColor: 'var(--cb-market)', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  dot: {
    position: 'absolute', width: 16, height: 16, marginInlineStart: -8, marginBlockStart: -8, padding: 0, border: 'none', borderRadius: 8, cursor: 'pointer',
    backgroundColor: 'var(--cb-brand)', boxShadow: '0 0 0 2px var(--color-background-surface)',
    transform: {default: 'none', [HOVER]: {default: 'none', ':hover': 'scale(1.25)'}},
    transition: {default: 'left .25s cubic-bezier(.2,.7,.2,1), transform .12s', [CALM]: 'none'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3,
  },
  dotBelow: {backgroundColor: 'var(--cb-below)'},
  dotAbove: {backgroundColor: 'var(--cb-above)'},
  dotOn: {width: 22, height: 22, marginInlineStart: -11, marginBlockStart: -11, borderRadius: 11, zIndex: 2, boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-text-primary)'},
  ghost: {position: 'absolute', width: 14, height: 14, marginInlineStart: -7, marginBlockStart: -7, borderRadius: 7, boxShadow: 'inset 0 0 0 2px var(--color-text-secondary)', pointerEvents: 'none'},
  trail: {position: 'absolute', height: 2, marginBlockStart: -1, backgroundColor: 'var(--color-text-secondary)', pointerEvents: 'none'},
  axis: {position: 'relative', height: 22, marginBlockStart: 4},
  axisText: {position: 'absolute', transform: 'translateX(-50%)', fontSize: 12, lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  empty: {position: 'absolute', insetBlockStart: 'calc(50% - 9px)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', transform: 'translateX(-50%)', whiteSpace: 'nowrap'},

  // ---- proposals ----
  budget: {display: 'flex', flexDirection: 'column', gap: 8, marginBlock: '10px 14px'},
  budgetTrack: {display: 'flex', gap: 2, height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: 'var(--color-overlay-pressed)'},
  budgetPart: {height: '100%', transition: {default: 'width .3s', [CALM]: 'none'}},
  spent: {backgroundColor: 'var(--cb-brand)'},
  asked: {backgroundImage: 'repeating-linear-gradient(135deg, var(--cb-brand) 0 4px, var(--cb-band) 4px 8px)'},
  over: {color: 'var(--color-text-error)', fontWeight: 600},
  list: {margin: 0, padding: 0, listStyle: 'none', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  item: {display: 'flex', alignItems: 'center', gap: 12, paddingInline: 16, paddingBlock: 12, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  itemText: {flex: 1, minWidth: 0},
  itemName: {padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'inherit', cursor: 'pointer', textAlign: 'start', borderRadius: 4, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, textDecoration: {default: 'none', ':hover': 'underline'}},
  move: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  delta: {width: 104, textAlign: 'end', fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [NARROW]: 'none'}},
  nothing: {margin: 0, padding: 20, borderRadius: 16, backgroundColor: 'var(--color-overlay-hover)', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- person ----
  person: {display: 'flex', flexDirection: 'column', gap: 24, padding: 24},
  personInline: {borderRadius: 16, padding: {default: 20, [NARROW]: 16}, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  personTop: {display: 'flex', alignItems: 'center', gap: 12},
  personName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 600},
  pay: {fontFamily: 'var(--font-family-heading)', fontSize: 42, lineHeight: '48px', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  where: {fontSize: 14, lineHeight: '20px', fontWeight: 500},
  whereBelow: {color: 'var(--cb-below-text)'},
  whereAbove: {color: 'var(--cb-above-text)'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, margin: 0},
  factValue: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  raise: {display: 'flex', flexDirection: 'column', gap: 12},
  raiseTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  raiseBig: {fontSize: 17, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  snaps: {display: 'flex', flexWrap: 'wrap', gap: 6},
  vest: {display: 'block', width: '100%', height: 'auto', touchAction: 'pan-y', cursor: 'crosshair'},
});

const ROOT = {
  '--cb-brand': 'light-dark(#2757d6, #84a7ff)',
  '--cb-band': 'light-dark(#d8e2fb, #2a3557)',
  '--cb-mid': 'light-dark(#9db4ee, #4c62a3)',
  '--cb-below': 'light-dark(#d13a2f, #ff867a)',
  '--cb-below-text': 'light-dark(#a8241b, #ff9f95)',
  '--cb-above': 'light-dark(#c07a00, #f0b13f)',
  '--cb-above-text': 'light-dark(#875300, #f5c164)',
  '--cb-market': 'light-dark(#475463, #b7bec7)',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7.5" fill="var(--cb-brand)" />
      <g fill="var(--color-background-surface)">
        <rect x="5" y="7" width="11" height="3" rx="1.5" opacity=".55" />
        <rect x="8" y="11.5" width="11" height="3" rx="1.5" opacity=".55" />
        <rect x="11" y="16" width="10" height="3" rx="1.5" opacity=".55" />
        <circle cx="9" cy="8.5" r="2.4" /><circle cx="15" cy="13" r="2.4" /><circle cx="18" cy="17.5" r="2.4" />
      </g>
    </svg>
  );
}

interface ChartProps {
  people: Person[];
  family: FamilyId;
  place: PlaceId;
  picked: Person | undefined;
  preview: number;
  isPhone: boolean;
  onPick: (id: string) => void;
}

function RangeChart({people, family, place, picked, preview, isPhone, onPick}: ChartProps) {
  const ranges = LEVELS.map(l => rangeOf(family, place, l));
  const lo = Math.min(...ranges.map(r => r.min)) * 0.94;
  const hi = Math.max(...ranges.map(r => r.max)) * 1.03;
  const at = (n: number) => ((n - lo) / (hi - lo)) * 100;
  const step = (place === 'lisbon' ? 10000 : 20000) * (isPhone ? 2 : 1);
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t < hi; t += step) ticks.push(t);
  return (
    <div {...stylex.props(s.chart)}>
      {LEVELS.map((level, i) => {
        const r = ranges[i];
        const here = people.filter(p => p.level === level);
        const lanes = lanesOf(here, at, isPhone ? 5.5 : 2.4);
        return (
          <div key={level} {...stylex.props(s.row)}>
            <div {...stylex.props(s.rowName)}>
              <span {...stylex.props(s.level)}>{level}</span>
              <span {...stylex.props(s.quiet)}>{TITLES[family][level]}</span>
            </div>
            <div {...stylex.props(s.lane)}>
              {ticks.map(t => <span key={t} {...stylex.props(s.tickLine)} style={{left: \`\${at(t)}%\`}} />)}
              <span {...stylex.props(s.band)} style={{left: \`\${at(r.min)}%\`, width: \`\${at(r.max) - at(r.min)}%\`}} />
              <span {...stylex.props(s.mid)} style={{left: \`\${at(r.mid)}%\`}} />
              <span {...stylex.props(s.market)} style={{left: \`\${at(r.low)}%\`, width: \`\${at(r.high) - at(r.low)}%\`}} />
              <span {...stylex.props(s.marketMid)} style={{left: \`\${at(r.market)}%\`}} />
              <span {...stylex.props(s.edge)} style={{left: \`\${at(r.min)}%\`}}>{short(r.min)}</span>
              <span {...stylex.props(s.edge)} style={{left: \`\${at(r.max)}%\`}}>{short(r.max)}</span>
              {here.length === 0 && <span {...stylex.props(s.empty)} style={{left: \`\${at(r.mid)}%\`}}>Nobody yet</span>}
              {here.map(p => {
                const isOn = picked?.id === p.id;
                const pay = isOn ? preview : p.pay;
                const spot = spotOf(pay, r);
                const isBelow = spot === 'below';
                const isAbove = spot === 'above';
                const top = \`calc(50% + \${lanes.get(p.id) ?? 0}px)\`;
                const hasMoved = isOn && preview !== p.pay;
                return (
                  <span key={p.id}>
                    {hasMoved && <span {...stylex.props(s.trail)} style={{top, left: \`\${at(p.pay)}%\`, width: \`\${at(pay) - at(p.pay)}%\`}} />}
                    {hasMoved && <span {...stylex.props(s.ghost)} style={{top, left: \`\${at(p.pay)}%\`}} />}
                    <Tooltip content={\`\${p.name}, \${usd(pay)}\`} delay={80}>
                      <button
                        type="button"
                        aria-pressed={isOn}
                        aria-label={\`\${p.name}, \${level}, \${usd(pay)}, \${whereText(pay, r, level)}\`}
                        onClick={() => onPick(p.id)}
                        {...stylex.props(s.dot, isBelow && s.dotBelow, isAbove && s.dotAbove, isOn && s.dotOn)}
                        style={{top, left: \`\${at(pay)}%\`}}
                      />
                    </Tooltip>
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
      <div {...stylex.props(s.row)}>
        <span />
        <div {...stylex.props(s.axis)}>
          {ticks.map(t => <span key={t} {...stylex.props(s.axisText)} style={{left: \`\${at(t)}%\`}}>{short(t)}</span>)}
        </div>
      </div>
    </div>
  );
}

const VEST = {w: 324, h: 150, top: 12, bottom: 24, from: 2022, to: 2030};

function VestingChart({person}: {person: Person}) {
  const ref = useRef<SVGSVGElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const total = person.grants.reduce((n, g) => n + g.value, 0);
  const x = (year: number) => ((year - VEST.from) / (VEST.to - VEST.from)) * VEST.w;
  const y = (n: number) => VEST.top + (1 - n / total) * (VEST.h - VEST.top - VEST.bottom);
  const path = (from: number, to: number) => {
    let d = \`M\${x(from)} \${y(0)}V\${y(vestedBy(person.grants, from))}\`;
    for (let q = from + 0.25; q <= to + 0.001; q += 0.25) d += \`H\${x(q)}V\${y(vestedBy(person.grants, q))}\`;
    return \`\${d}V\${y(0)}Z\`;
  };
  const year = scrub ?? NOW;
  const value = vestedBy(person.grants, year);
  const quarter = Math.floor((year % 1) * 4) + 1;
  const onMove = (e: ReactPointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (box == null) return;
    const raw = VEST.from + ((e.clientX - box.left) / box.width) * (VEST.to - VEST.from);
    setScrub(Math.min(VEST.to, Math.max(VEST.from, Math.round(raw * 4) / 4)));
  };
  return (
    <section aria-label="Equity vesting">
      <div {...stylex.props(s.raiseTop)}>
        <h3 {...stylex.props(s.h2)} style={{fontSize: 15}}>Equity</h3>
        <span {...stylex.props(s.quiet, s.num)}>{usd(value)} of {usd(total)} vested {scrub == null ? 'so far' : \`by Q\${quarter} \${Math.floor(year)}\`}</span>
      </div>
      <svg ref={ref} viewBox={\`0 0 \${VEST.w} \${VEST.h}\`} role="img" aria-label={\`\${usd(vestedBy(person.grants, NOW))} vested of \${usd(total)}\`} onPointerMove={onMove} onPointerLeave={() => setScrub(null)} {...stylex.props(s.vest)}>
        <path d={path(VEST.from, VEST.to)} fill="var(--cb-band)" />
        <path d={path(VEST.from, NOW)} fill="var(--cb-brand)" />
        <line x1="0" x2={VEST.w} y1={y(0)} y2={y(0)} stroke="var(--color-border-emphasized)" />
        <line x1={x(year)} x2={x(year)} y1="4" y2={y(0)} stroke="var(--color-text-primary)" strokeWidth="1.5" />
        <circle cx={x(year)} cy={y(value)} r="4.5" fill="var(--color-text-primary)" stroke="var(--color-background-surface)" strokeWidth="2" />
        <g fontSize="12" fill="var(--color-text-secondary)" fontFamily="var(--font-family-body)">
          <text x="0" y={VEST.h - 6}>2022</text>
          <text x={x(2024)} y={VEST.h - 6} textAnchor="middle">2024</text>
          <text x={x(2026.5)} y={VEST.h - 6} textAnchor="middle" fill="var(--color-text-primary)" fontWeight="600">Today</text>
          <text x={x(2028)} y={VEST.h - 6} textAnchor="middle">2028</text>
          <text x={VEST.w} y={VEST.h - 6} textAnchor="end">2030</text>
        </g>
      </svg>
    </section>
  );
}

interface PersonProps {
  person: Person;
  preview: number;
  proposed: number | undefined;
  isInline?: boolean;
  onPreview: (n: number) => void;
  onPropose: () => void;
}

function PersonDetail({person, preview, proposed, isInline, onPreview, onPropose}: PersonProps) {
  const r = rangeOf(person.family, person.place, person.level);
  const spot = spotOf(person.pay, r);
  const isBelow = spot === 'below';
  const isAbove = spot === 'above';
  const change = preview - person.pay;
  const top = Math.max(r.max, person.pay);
  const snaps = [
    {label: 'Minimum', to: r.min},
    {label: 'Midpoint', to: r.mid},
    {label: 'Market', to: r.market},
  ].filter(x => x.to > person.pay && x.to <= r.max);
  return (
    <div {...stylex.props(s.person, isInline && s.personInline)}>
      <div {...stylex.props(s.personTop)}>
        <Avatar name={person.name} size={48} />
        <div>
          <h2 {...stylex.props(s.personName)}>{person.name}</h2>
          <div {...stylex.props(s.quiet)}>{person.level} {TITLES[person.family][person.level]}, since {Math.floor(person.since)}</div>
        </div>
      </div>
      <div>
        <div {...stylex.props(s.pay)}>{usd(person.pay)}</div>
        <div {...stylex.props(s.where, isBelow && s.whereBelow, isAbove && s.whereAbove)}>{whereText(person.pay, r, person.level)}</div>
      </div>
      <dl {...stylex.props(s.facts)}>
        <div><dt {...stylex.props(s.quiet)}>Of midpoint</dt><dd {...stylex.props(s.factValue)}>{Math.round((person.pay / r.mid) * 100)}%</dd></div>
        <div><dt {...stylex.props(s.quiet)}>Of market</dt><dd {...stylex.props(s.factValue)}>{Math.round((person.pay / r.market) * 100)}%</dd></div>
        <div><dt {...stylex.props(s.quiet)}>Range</dt><dd {...stylex.props(s.factValue)}>{short(r.min).replace('k', '')}–{short(r.max).slice(1)}</dd></div>
      </dl>
      {isAbove ? (
        <p {...stylex.props(s.nothing)}>Already past the top of the range. The next raise needs a promotion or a new range.</p>
      ) : (
        <section {...stylex.props(s.raise)} aria-label="Raise">
          <div {...stylex.props(s.raiseTop)}>
            <h3 {...stylex.props(s.h2)} style={{fontSize: 15}}>Try a raise</h3>
            <span {...stylex.props(s.raiseBig)}>{change === 0 ? 'No change' : \`\${usd(preview)}, up \${((change / person.pay) * 100).toFixed(1)}%\`}</span>
          </div>
          <Slider label="New salary" isLabelHidden min={person.pay} max={top} step={500} value={preview} valueDisplay="none" formatValue={usd} onChange={(n: number) => onPreview(n)} />
          <div {...stylex.props(s.snaps)}>
            {snaps.map(x => <Button key={x.label} label={x.label} size="sm" variant="secondary" onClick={() => onPreview(x.to)} />)}
          </div>
          <Button label={proposed == null ? 'Propose raise' : proposed === preview ? 'Proposed' : 'Update proposal'} variant="primary" size="lg" width="100%" isDisabled={change === 0 || proposed === preview} onClick={onPropose} />
        </section>
      )}
      <VestingChart key={person.id} person={person} />
    </div>
  );
}

// ============= PAGE =============

export default function CompensationBands() {
  const hasPanel = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [people, setPeople] = useState(PEOPLE);
  const [family, setFamily] = useState<FamilyId>('eng');
  const [place, setPlace] = useState<PlaceId>('sf');
  const [pickedId, setPickedId] = useState('nadia-osei');
  const [previews, setPreviews] = useState<Record<string, number>>({'nadia-osei': 206000});
  const [asks, setAsks] = useState<{id: string; to: number}[]>([{id: 'june-park', to: 168000}]);
  const [spent, setSpent] = useState(9500);

  const shown = useMemo(() => people.filter(p => p.family === family && p.place === place), [people, family, place]);
  const picked = shown.find(p => p.id === pickedId) ?? shown[0];
  const preview = picked == null ? 0 : Math.max(picked.pay, previews[picked.id] ?? asks.find(a => a.id === picked.id)?.to ?? picked.pay);
  const byId = (id: string) => people.find(p => p.id === id);

  const below = shown.filter(p => p.pay < rangeOf(p.family, p.place, p.level).min);
  const toFix = below.filter(p => !asks.some(a => a.id === p.id));
  const fixCost = toFix.reduce((n, p) => n + rangeOf(p.family, p.place, p.level).min - p.pay, 0);
  const asked = asks.reduce((n, a) => n + a.to - (byId(a.id)?.pay ?? a.to), 0);
  const left = BUDGET - spent - asked;
  const isOver = left < 0;
  const scale = Math.max(BUDGET, spent + asked);

  const propose = (id: string, to: number) => setAsks(prev => [...prev.filter(a => a.id !== id), {id, to}]);
  const approve = (id: string, to: number) => {
    const from = byId(id)?.pay ?? to;
    setPeople(prev => prev.map(p => (p.id === id ? {...p, pay: to} : p)));
    setSpent(n => n + to - from);
    setAsks(prev => prev.filter(a => a.id !== id));
  };
  const pick = (id: string) => {
    const p = byId(id);
    if (p == null) return;
    setFamily(p.family);
    setPlace(p.place);
    setPickedId(id);
  };

  const detail = picked == null ? null : (
    <PersonDetail
      person={picked}
      preview={preview}
      proposed={asks.find(a => a.id === picked.id)?.to}
      isInline={!hasPanel}
      onPreview={n => setPreviews(prev => ({...prev, [picked.id]: n}))}
      onPropose={() => propose(picked.id, preview)}
    />
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <span {...stylex.props(s.brand)}><Mark />Pay ranges</span>
              <span {...stylex.props(s.gap)} />
              <Selector label="Job family" isLabelHidden width={140} value={family} onChange={v => setFamily(v as FamilyId)} options={[{value: 'eng', label: 'Engineering'}, {value: 'design', label: 'Design'}]} />
              <SegmentedControl label="Location" value={place} onChange={v => setPlace(v as PlaceId)}>
                <SegmentedControlItem value="sf" label={isPhone ? 'SF' : 'San Francisco'} />
                <SegmentedControlItem value="remote" label={isPhone ? 'Remote' : 'Remote US'} />
                <SegmentedControlItem value="lisbon" label="Lisbon" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section>
                <div {...stylex.props(s.top)}>
                  <h1 {...stylex.props(s.title)}>
                    {below.length === 0
                      ? \`Everyone in \${PLACE_LABEL[place]} is at or above their range\`
                      : \`\${below.length} of \${shown.length} \${below.length === 1 ? 'is' : 'are'} paid below their range\`}
                  </h1>
                  {toFix.length > 0 && (
                    <Button label={\`Bring \${toFix.length === 1 ? toFix[0].name.split(' ')[0] : 'them'} up for \${usd(fixCost)}\`} variant="secondary" onClick={() => setAsks(prev => [...prev, ...toFix.map(p => ({id: p.id, to: rangeOf(p.family, p.place, p.level).min}))])} />
                  )}
                </div>
                <div {...stylex.props(s.legend)} style={{marginBlockStart: 10}}>
                  <span {...stylex.props(s.key)}><span {...stylex.props(s.keyBar)} />Our range</span>
                  <span {...stylex.props(s.key)}>
                    <svg width="24" height="10" aria-hidden><rect y="3.5" width="24" height="3" rx="1.5" fill="var(--cb-market)" /><rect x="8.5" y="1.5" width="7" height="7" rx="1.5" transform="rotate(45 12 5)" fill="var(--cb-market)" /></svg>
                    Market, middle half and median
                  </span>
                  <span {...stylex.props(s.key)}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--cb-brand)" /></svg>In range</span>
                  <span {...stylex.props(s.key)}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--cb-below)" /></svg>Below range</span>
                  <span {...stylex.props(s.key)}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill="var(--cb-above)" /></svg>Above range</span>
                </div>
                <RangeChart people={shown} family={family} place={place} picked={picked} preview={preview} isPhone={isPhone} onPick={setPickedId} />
              </section>

              {!hasPanel && detail}

              <section aria-label="Raise proposals">
                <h2 {...stylex.props(s.h2)}>Raise proposals</h2>
                <div {...stylex.props(s.budget)}>
                  <div {...stylex.props(s.budgetTrack)} role="img" aria-label={\`\${usd(spent)} approved and \${usd(asked)} proposed of a \${usd(BUDGET)} budget\`}>
                    <span {...stylex.props(s.budgetPart, s.spent)} style={{width: \`\${(spent / scale) * 100}%\`}} />
                    <span {...stylex.props(s.budgetPart, s.asked)} style={{width: \`\${(asked / scale) * 100}%\`}} />
                  </div>
                  <div {...stylex.props(s.raiseTop)}>
                    <span {...stylex.props(s.quiet, s.num)}>{usd(spent)} approved, {usd(asked)} proposed</span>
                    <span {...stylex.props(s.quiet, s.num, isOver && s.over)}>{isOver ? \`\${usd(-left)} over budget\` : \`\${usd(left)} left of \${usd(BUDGET)}\`}</span>
                  </div>
                </div>
                {asks.length === 0 ? (
                  <p {...stylex.props(s.nothing)}>Nothing waiting. Pick someone on the chart to propose a raise.</p>
                ) : (
                  <ul {...stylex.props(s.list)}>
                    {asks.map(a => {
                      const p = byId(a.id);
                      return p == null ? null : (
                        <li key={a.id} {...stylex.props(s.item)}>
                          <Avatar name={p.name} size={36} />
                          <div {...stylex.props(s.itemText)}>
                            <button type="button" onClick={() => pick(p.id)} {...stylex.props(s.itemName)}>{p.name}</button>
                            <div {...stylex.props(s.move)}>{usd(p.pay)}<Icon icon={ArrowRightIcon} size="xsm" color="inherit" />{usd(a.to)}</div>
                          </div>
                          <div {...stylex.props(s.delta)}>
                            <div>+{usd(a.to - p.pay)}</div>
                            <div {...stylex.props(s.quiet)}>{(((a.to - p.pay) / p.pay) * 100).toFixed(1)}%</div>
                          </div>
                          <Button label="Approve" variant="secondary" icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={() => approve(a.id, a.to)} />
                          <IconButton label={\`Remove \${p.name}\`} variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setAsks(prev => prev.filter(x => x.id !== a.id))} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        end={hasPanel ? (
          <LayoutPanel width={372} padding={0} hasDivider label="Selected person">
            {detail}
          </LayoutPanel>
        ) : undefined}
      />
    </div>
  );
}
`;export{e as default};