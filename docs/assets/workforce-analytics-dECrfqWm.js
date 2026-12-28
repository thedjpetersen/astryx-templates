var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel Workforce: one page on who joined, who left, and why.
 *
 * Frame: LayoutHeader 56 (mark, time span, download) | LayoutPanel start 252
 * (departments, each a filter with its own line) | LayoutContent (a headline,
 * the people chart, then leaving, mix and pay side by side).
 *
 * Every dot is a person. The main chart climbs one dot for each hire and drops
 * one for each exit, so 118 to 140 is a staircase you can count.
 *
 * Responsive contract:
 * - >=1000px: departments in a rail, three charts across.
 * - <1000px: departments become a menu in the header row.
 * - <760px: the three charts stack; the people chart shows every other month.
 *
 * Fixture policy: every total is summed from the department table below, for
 * August 2025 to July 2026. No clocks, no network.
 */

import {useCallback, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {DownloadIcon} from 'lucide-react';

// ============= DATA =============

const MONTHS = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
const LONG = ['August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June', 'July'];
const AHEAD = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LEVELS = ['Directors', 'Managers', 'Senior', 'Everyone else'];

type Mix = [women: number, men: number, nonbinary: number];

interface Exit {
  name: string;
  role: string;
  month: number;
  why: 'Pay' | 'Manager' | 'Moved away' | 'School';
  /** We tried to keep them. */
  isLoss: boolean;
}

interface Dept {
  id: string;
  name: string;
  start: number;
  joins: number[];
  exits: Exit[];
  /** Headcount planned for December. */
  plan: number;
  mix: Mix[];
  /** Monthly cost per person, in thousands. */
  cost: number;
  /** Percent above or below the market middle, by level. */
  pay: number[];
  headline: string;
}

const DEPTS: Dept[] = [
  {id: 'eng', name: 'Engineering', start: 41, joins: [1, 2, 1, 0, 1, 2, 1, 1, 1, 1, 1, 1], plan: 59, cost: 19.2, pay: [2, -2, -7, -4], mix: [[1, 3, 0], [2, 5, 0], [5, 12, 1], [9, 13, 1]], exits: [{name: 'Dana Kessler', role: 'Staff Engineer', month: 3, why: 'Pay', isLoss: true}, {name: 'Rui Costa', role: 'Engineer', month: 8, why: 'Moved away', isLoss: false}], headline: 'Senior engineers are paid 7% under the market'},
  {id: 'design', name: 'Product', start: 15, joins: [0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0], plan: 20, cost: 16.5, pay: [4, 3, 1, 0], mix: [[1, 1, 0], [2, 1, 0], [3, 2, 0], [5, 3, 0]], exits: [{name: 'Milo Brandt', role: 'Product Designer', month: 6, why: 'School', isLoss: false}], headline: 'Steady, fairly paid, and nearly full'},
  {id: 'sales', name: 'Sales', start: 31, joins: [1, 0, 1, 0, 0, 2, 1, 0, 1, 0, 1, 0], plan: 38, cost: 15.4, pay: [1, -3, -9, -6], mix: [[0, 2, 0], [1, 3, 0], [4, 6, 0], [9, 8, 1]], exits: [{name: 'Priyanka Rao', role: 'Senior Account Executive', month: 2, why: 'Pay', isLoss: true}, {name: 'Cole Maddox', role: 'Sales Rep', month: 5, why: 'Manager', isLoss: true}, {name: 'Irene Vasquez', role: 'Senior Account Executive', month: 9, why: 'Pay', isLoss: true}, {name: 'Tom Achterberg', role: 'Sales Rep', month: 10, why: 'Moved away', isLoss: false}], headline: 'Half of everyone who left was in Sales'},
  {id: 'marketing', name: 'Marketing', start: 14, joins: [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], plan: 17, cost: 13.4, pay: [5, 2, 2, -1], mix: [[1, 0, 0], [1, 1, 0], [3, 1, 0], [6, 3, 0]], exits: [{name: 'Lucy Tran', role: 'Content Lead', month: 7, why: 'Pay', isLoss: true}], headline: 'One hire from plan'},
  {id: 'people', name: 'People', start: 7, joins: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], plan: 9, cost: 12.9, pay: [3, 1, 2, 1], mix: [[1, 0, 0], [1, 0, 0], [1, 1, 0], [3, 1, 0]], exits: [], headline: 'A small team that nobody leaves'},
  {id: 'ops', name: 'Operations', start: 10, joins: [0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], plan: 13, cost: 12.3, pay: [2, 0, -2, -1], mix: [[0, 1, 0], [1, 0, 0], [1, 2, 0], [4, 3, 0]], exits: [], headline: 'Nobody has left in a year'},
];

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const exitsIn = (depts: Dept[], month: number) => depts.flatMap(d => d.exits).filter(e => e.month === month);
const joinsIn = (depts: Dept[], month: number) => sum(depts.map(d => d.joins[month]));

/** Headcount at the end of each month. */
function trail(depts: Dept[]): number[] {
  let now = sum(depts.map(d => d.start));
  return MONTHS.map((_, m) => (now += joinsIn(depts, m) - exitsIn(depts, m).length));
}

/** Exits a year as a share of average headcount. */
function leaving(depts: Dept[], from: number): number {
  const line = trail(depts).slice(from);
  const gone = depts.flatMap(d => d.exits).filter(e => e.month >= from).length;
  return (gone / (sum(line) / line.length)) * (12 / line.length) * 100;
}

const percent = (n: number) => \`\${n.toFixed(1).replace('.0', '')}%\`;
const signed = (n: number) => (n > 0 ? \`+\${n}\` : n < 0 ? \`-\${Math.abs(n)}\` : '0');
const plural = (n: number, one: string, many: string) => \`\${n} \${n === 1 ? one : many}\`;

// ============= STYLES =============

const SMALL = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [SMALL]: 16}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- departments ----
  rail: {listStyle: 'none', margin: 0, padding: 12, display: 'flex', flexDirection: 'column', gap: 2},
  dept: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, width: '100%', minHeight: 56, paddingInline: 12, borderWidth: 0, borderRadius: 14, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  deptOn: {backgroundColor: 'var(--wa-tint)'},
  deptName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  deptNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  spark: {width: 62, height: 26, overflow: 'visible'},

  // ---- headline ----
  page: {boxSizing: 'border-box', maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 36, [SMALL]: 16}, paddingBlock: {default: '28px 48px', [SMALL]: '18px 36px'}},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 36, [SMALL]: 29}, lineHeight: 1.18, fontWeight: 600, letterSpacing: '-0.035em', textWrap: 'balance'},
  stats: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, auto)', [SMALL]: '1fr 1fr'}, justifyContent: {default: 'start', [SMALL]: 'stretch'}, columnGap: {default: 44, [SMALL]: 16}, rowGap: 14, margin: 0, marginBlockStart: 18},
  stat: {display: 'flex', flexDirection: 'column-reverse'},
  statValue: {margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  statNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  card: {backgroundColor: 'var(--color-background-surface)', borderRadius: 18, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', padding: {default: 22, [SMALL]: 16}, boxSizing: 'border-box', minWidth: 0},
  hero: {marginBlockStart: 24},
  cardTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 18, rowGap: 4, marginBlockEnd: 12},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  readout: {marginInlineStart: {default: 'auto', [SMALL]: 0}, width: {default: 'auto', [SMALL]: '100%'}, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  keys: {display: 'inline-flex', gap: 14},
  key: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  dot: {width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', flexShrink: 0},
  dotOut: {borderWidth: 1.75, borderStyle: 'solid', borderColor: 'var(--wa-out)'},
  chart: {display: 'block', width: '100%', overflow: 'visible'},
  axis: {fontSize: 13, fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  axisOn: {fill: 'var(--color-text-primary)', fontWeight: 600},
  end: {fontSize: 15, fontWeight: 600, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  band: {cursor: 'pointer', outline: 'none', fill: {default: 'transparent', ':focus-visible': 'var(--color-overlay-hover)'}},

  // ---- three charts ----
  trio: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', '@media (max-width: 1180px)': 'repeat(2, minmax(0, 1fr))', [SMALL]: 'minmax(0, 1fr)'}, gap: 16, marginBlockStart: 16},
  lead: {margin: 0, marginBlockStart: 2, marginBlockEnd: 14, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  rows: {listStyle: 'none', margin: 0, padding: 0, position: 'relative'},
  bar: {display: 'grid', gridTemplateColumns: '124px minmax(0, 1fr) 46px', columnGap: 10, alignItems: 'center', minHeight: 34, fontSize: 14, lineHeight: '20px'},
  barName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  barTrack: {position: 'relative', height: 14},
  barFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 4, backgroundColor: 'var(--wa-soft)', transition: {default: 'width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  barHot: {backgroundColor: 'var(--color-accent)'},
  barMean: {position: 'absolute', insetBlock: -10, width: 0, borderInlineStartWidth: 1.5, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--wa-line)'},
  barValue: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  exit: {display: 'grid', gridTemplateColumns: '9px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 52, fontSize: 14, lineHeight: '20px', borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  exitName: {display: 'block', fontWeight: 600},
  mixRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: 12, paddingBlock: 6},
  mixName: {gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', marginBlockEnd: 5, fontVariantNumeric: 'tabular-nums'},
  crowd: {display: 'flex', flexWrap: 'wrap', gap: 3, alignContent: 'flex-start'},
  crowdEnd: {justifyContent: 'flex-end'},
  mixEnds: {display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 12, fontSize: 14, lineHeight: '20px', fontWeight: 600, marginBlockEnd: 6},
  payLane: {position: 'relative', height: 34},
  payLine: {position: 'absolute', insetInline: 0, insetBlockStart: 16, height: 2, borderRadius: 1, backgroundColor: 'var(--wa-track)'},
  payMid: {position: 'absolute', insetInlineStart: '50%', insetBlock: 0, width: 0, borderInlineStartWidth: 1.5, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--wa-line)'},
  payGap: {position: 'absolute', insetBlockStart: 14, height: 6, borderRadius: 3, transition: {default: 'left .35s, width .35s', [CALM]: 'none'}},
  payDot: {position: 'absolute', insetBlockStart: 9, width: 16, height: 16, marginInlineStart: -8, borderRadius: '50%', boxShadow: '0 0 0 3px var(--color-background-surface)', transition: {default: 'left .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  hot: {color: 'var(--wa-hot)'},
  payEnds: {display: 'grid', gridTemplateColumns: '124px minmax(0, 1fr) 46px', columnGap: 10, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', marginBlockStart: 6},
  payEndsIn: {display: 'flex', justifyContent: 'space-between'},
});

const ROOT = {
  '--color-accent': 'light-dark(#6B2C91, #D0A0F2)',
  '--wa-soft': 'light-dark(#C9AEDB, #5B4070)',
  '--wa-tint': 'light-dark(#ECE0F4, #33253F)',
  '--wa-out': 'light-dark(#C2461A, #FF9468)',
  '--wa-hot': 'light-dark(#A8380F, #FF9F78)',
  '--wa-line': 'light-dark(#8D9AAB, #757D88)',
  '--wa-track': 'light-dark(#DCE3EC, #393B42)',
  '--wa-men': 'light-dark(#8FA3BA, #6C7A8C)',
  '--wa-nb': 'light-dark(#D9A02B, #E8B64C)',
  '--wa-grid': 'light-dark(#E8EDF4, #2B2C31)',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)"><circle cx="7.500" cy="19.500" r="2.300" /><circle cx="14" cy="19.500" r="2.300" /><circle cx="14" cy="13.500" r="2.300" /><circle cx="20.500" cy="19.500" r="2.300" /><circle cx="20.500" cy="13.500" r="2.300" /><circle cx="20.500" cy="7.500" r="2.300" /></g>
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

function Spark({depts, isOn}: {depts: Dept[]; isOn: boolean}) {
  const line = [sum(depts.map(d => d.start)), ...trail(depts)];
  const low = Math.min(...line);
  const high = Math.max(...line);
  const x = (i: number) => (i / (line.length - 1)) * 58 + 1;
  const y = (n: number) => 22 - ((n - low) / Math.max(1, high - low)) * 18;
  return (
    <svg viewBox="0 0 62 26" aria-hidden {...stylex.props(s.spark)}>
      <path d={line.map((n, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)} \${y(n).toFixed(1)}\`).join('')} fill="none" stroke={isOn ? 'var(--color-accent)' : 'var(--wa-line)'} strokeWidth="1.750" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(line.length - 1)} cy={y(line[line.length - 1])} r="2.600" fill={isOn ? 'var(--color-accent)' : 'var(--wa-line)'} />
    </svg>
  );
}

interface StairsProps {
  depts: Dept[];
  from: number;
  picked: number;
  onPick: (month: number) => void;
}

function Stairs({depts, from, picked, onPick}: StairsProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const line = trail(depts);
  const first = from === 0 ? sum(depts.map(d => d.start)) : line[from - 1];
  const plan = sum(depts.map(d => d.plan));
  const months = MONTHS.slice(from);
  const slots = months.length + AHEAD.length;
  const padStart = isTight ? 34 : 44;
  const padEnd = isTight ? 30 : 46;
  const slot = (width - padStart - padEnd) / slots;
  const top = Math.max(plan, ...line, first) + 1;
  const low = Math.min(first, ...line.slice(from)) - 1;
  // Small teams get a shorter chart rather than a stretched one.
  const H = Math.max(150, Math.min(isTight ? 236 : 304, (top - low) * 18 + 10));
  const unit = Math.min(18, (H - 10) / (top - low));
  const y = (n: number) => H - (n - low) * unit;
  const x = (i: number) => padStart + i * slot;
  const r = Math.min(6.5, unit * 0.44, slot / 5);
  const stepSize = [1, 2, 5, 10, 20].find(n => (top - low) / n <= 5) ?? 50;
  const ticks = Array.from({length: Math.floor(top / stepSize) + 1}, (_, i) => i * stepSize).filter(n => n > low && n <= top);
  const today = line[line.length - 1];

  let path = \`M\${padStart} \${y(first)}\`;
  const people: {key: string; cx: number; cy: number; isOut: boolean; month: number}[] = [];
  months.forEach((_, i) => {
    const m = from + i;
    const before = m === 0 ? first : line[m - 1];
    const joins = joinsIn(depts, m);
    const outs = exitsIn(depts, m).length;
    const mid = x(i) + slot * 0.42;
    const isBoth = joins > 0 && outs > 0;
    for (let n = 0; n < joins; n++) people.push({key: \`in-\${m}-\${n}\`, cx: mid - (isBoth ? r * 1.25 : 0), cy: y(before + n + 0.5), isOut: false, month: m});
    for (let n = 0; n < outs; n++) people.push({key: \`out-\${m}-\${n}\`, cx: mid + (isBoth ? r * 1.25 : 0), cy: y(before + joins - n - 0.5), isOut: true, month: m});
    path += \`H\${mid + (isBoth ? r * 2.6 : r * 1.4)}V\${y(line[m])}\`;
  });
  const todayX = x(months.length);
  path += \`H\${todayX}\`;

  return (
    <div ref={attach} style={{minHeight: H + 30}}>
      {width > 0 && (
        <svg height={H + 30} role="group" aria-label={\`Headcount from \${first} to \${today}, plan \${plan} by December\`} {...stylex.props(s.chart)}>
          {ticks.map(n => (
            <g key={n}>
              <path d={\`M\${padStart} \${y(n)}H\${width - padEnd}\`} stroke="var(--wa-grid)" />
              <text x={padStart - 12} y={y(n) + 4.5} textAnchor="end" {...stylex.props(s.axis)}>{n}</text>
            </g>
          ))}
          <rect x={x(picked - from) - 1} y={0} width={slot} height={H} rx={8} fill="var(--wa-tint)" opacity={0.75} />
          <path d={\`M\${todayX} \${y(today)}L\${x(slots)} \${y(plan)}\`} fill="none" stroke="var(--wa-line)" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
          <circle cx={x(slots)} cy={y(plan)} r={4.5} fill="var(--color-background-surface)" stroke="var(--wa-line)" strokeWidth={2} />
          <text x={x(slots) + 10} y={y(plan) + 5} {...stylex.props(s.end)}>{plan}</text>
          <path d={path} fill="none" stroke="var(--wa-soft)" strokeWidth={2} strokeLinejoin="round" />
          {people.map(p => p.isOut ? <circle key={p.key} cx={p.cx} cy={p.cy} r={r - 0.8} fill="var(--color-background-surface)" stroke="var(--wa-out)" strokeWidth={1.75} /> : <circle key={p.key} cx={p.cx} cy={p.cy} r={r} fill="var(--color-accent)" />)}
          <circle cx={todayX} cy={y(today)} r={4.5} fill="var(--color-text-primary)" />
          <text x={todayX + (isTight ? 0 : 4)} y={y(today) + 24} textAnchor={isTight ? 'middle' : 'start'} {...stylex.props(s.end)}>{today}{isTight ? '' : ' today'}</text>
          {[...months, ...AHEAD].map((name, i) => (isTight && i % 3 !== 0 ? null : <text key={i} x={x(i) + (i < months.length ? slot * 0.42 : slot / 2)} y={H + 22} textAnchor="middle" {...stylex.props(s.axis, from + i === picked && s.axisOn)} opacity={i < months.length ? 1 : 0.75}>{name}</text>))}
          {months.map((_, i) => (
            <rect
              key={i}
              x={x(i)}
              y={0}
              width={slot}
              height={H + 28}
              rx={8}
              role="button"
              tabIndex={0}
              aria-label={\`\${LONG[from + i]}: \${joinsIn(depts, from + i)} joined, \${exitsIn(depts, from + i).length} left\`}
              onPointerEnter={() => onPick(from + i)}
              onClick={() => onPick(from + i)}
              onFocus={() => onPick(from + i)}
              {...stylex.props(s.band)}
            />
          ))}
        </svg>
      )}
    </div>
  );
}

function Crowd({count, color, isEnd, extra = 0}: {count: number; color: string; isEnd: boolean; extra?: number}) {
  return (
    <span aria-hidden {...stylex.props(s.crowd, isEnd && s.crowdEnd)}>
      {Array.from({length: count + extra}, (_, i) => <span key={i} {...stylex.props(s.dot)} style={{backgroundColor: i < count ? color : 'var(--wa-nb)'}} />)}
    </span>
  );
}

function RateRow({name, rate, most, mean, isHot}: {name: string; rate: number; most: number; mean: number; isHot: boolean}) {
  return (
    <li {...stylex.props(s.bar)}>
      <span {...stylex.props(s.barName)}>{name}</span>
      <span {...stylex.props(s.barTrack)}>
        <span {...stylex.props(s.barFill, isHot && s.barHot)} style={{width: \`\${(rate / most) * 100}%\`}} />
        <span {...stylex.props(s.barMean)} style={{left: \`\${(mean / most) * 100}%\`}} />
      </span>
      <span {...stylex.props(s.barValue)}>{percent(rate)}</span>
    </li>
  );
}

function PayRow({name, gap}: {name: string; gap: number}) {
  const isLow = gap <= -4;
  const at = 50 + (gap / 12) * 50;
  const ink = isLow ? 'var(--wa-out)' : 'var(--color-accent)';
  return (
    <li {...stylex.props(s.bar)}>
      <span {...stylex.props(s.barName)}>{name}</span>
      <span {...stylex.props(s.payLane)}>
        <span {...stylex.props(s.payLine)} />
        <span {...stylex.props(s.payMid)} />
        <span {...stylex.props(s.payGap)} style={{left: \`\${Math.min(50, at)}%\`, width: \`\${Math.abs(at - 50)}%\`, backgroundColor: ink, opacity: 0.35}} />
        <span {...stylex.props(s.payDot)} style={{left: \`\${at}%\`, backgroundColor: ink}} />
      </span>
      <span {...stylex.props(s.barValue, isLow && s.hot)}>{signed(Math.round(gap))}%</span>
    </li>
  );
}

// ============= PAGE =============

const headOf = (d: Dept) => trail([d])[11];
const payOf = (d: Dept) => sum(d.mix.map((m, i) => sum(m) * d.pay[i])) / headOf(d);

export default function WorkforceAnalytics() {
  const hasRail = useMediaQuery('(min-width: 1000px)');
  const isSmall = useMediaQuery('(max-width: 759px)');
  const [deptId, setDeptId] = useState('all');
  const [span, setSpan] = useState('12');
  const [picked, setPicked] = useState(11);

  const one = DEPTS.find(d => d.id === deptId);
  const depts = one ? [one] : DEPTS;
  const from = span === '6' ? 6 : 0;
  const line = trail(depts);
  const now = line[11];
  const plan = sum(depts.map(d => d.plan));
  const gained = now - line[8];
  const gone = depts.flatMap(d => d.exits).filter(e => e.month >= from);
  const lost = gone.filter(e => e.isLoss).length;
  const rate = leaving(depts, from);
  const allRate = leaving(DEPTS, from);
  const cost = sum(depts.map(d => headOf(d) * d.cost));
  const mix = LEVELS.map((_, i) => [0, 1, 2].map(k => sum(depts.map(d => d.mix[i][k]))));
  const women = sum(mix.map(m => m[0]));
  const topWomen = mix[0][0];
  const topAll = sum(mix[0]);
  const month = Math.max(picked, from);
  const joined = joinsIn(depts, month);
  const left = exitsIn(depts, month);
  const byRate = [...DEPTS].sort((a, b) => leaving([b], from) - leaving([a], from));
  const most = Math.max(...byRate.map(d => leaving([d], from)), 1);
  const lowPay = one ? LEVELS.filter((_, i) => one.pay[i] <= -4) : DEPTS.filter(d => payOf(d) <= -4).map(d => d.name);

  const download = () => {
    const rows = [['Department', 'Month', 'Joined', 'Left', 'Headcount'], ...depts.flatMap(d => MONTHS.map((m, i) => [d.name, \`\${m} \${i < 5 ? 2025 : 2026}\`, d.joins[i], exitsIn([d], i).length, trail([d])[i]]).slice(from))];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\\n')], {type: 'text/csv'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kestrel-workforce.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={2} xstyle={s.brand}>Workforce</Heading>
              <span {...stylex.props(s.gap)} />
              <SegmentedControl label="Time span" value={span} onChange={setSpan}>
                <SegmentedControlItem value="6" label={isSmall ? '6 mo' : '6 months'} />
                <SegmentedControlItem value="12" label={isSmall ? '12 mo' : '12 months'} />
              </SegmentedControl>
              <Button label="Download" variant="ghost" isIconOnly={isSmall} icon={<Icon icon={DownloadIcon} size="sm" />} onClick={download} />
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={252} padding={0} label="Departments">
              <ul {...stylex.props(s.rail)}>
                {[{id: 'all', name: 'Everyone', list: DEPTS}, ...DEPTS.map(d => ({id: d.id, name: d.name, list: [d]}))].map(row => {
                  const isOn = row.id === deptId;
                  const count = trail(row.list)[11];
                  return (
                    <li key={row.id}>
                      <button type="button" aria-pressed={isOn} onClick={() => setDeptId(row.id)} {...stylex.props(s.dept, isOn && s.deptOn)}>
                        <span style={{minWidth: 0}}><span {...stylex.props(s.deptName)}>{row.name}</span><span {...stylex.props(s.deptNote)}>{plural(count, 'person', 'people')}</span></span>
                        <Spark depts={row.list} isOn={isOn} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              {!hasRail && <div style={{marginBlockEnd: 16}}><Selector label="Department" isLabelHidden width="100%" value={deptId} onChange={setDeptId} options={[{value: 'all', label: 'Everyone'}, ...DEPTS.map(d => ({value: d.id, label: d.name}))]} /></div>}
              <h1 {...stylex.props(s.title)}>{one ? one.headline : 'Kestrel is growing, but Sales keeps losing people'}</h1>
              <dl {...stylex.props(s.stats)}>
                <div {...stylex.props(s.stat)}><dt {...stylex.props(s.statNote)}>people, {gained === 0 ? 'same as April' : \`\${signed(gained)} since April\`}</dt><dd {...stylex.props(s.statValue)}>{now}</dd></div>
                <div {...stylex.props(s.stat)}><dt {...stylex.props(s.statNote)}>leave in a year</dt><dd {...stylex.props(s.statValue)}>{percent(rate)}</dd></div>
                <div {...stylex.props(s.stat)}><dt {...stylex.props(s.statNote)}>women</dt><dd {...stylex.props(s.statValue)}>{Math.round((women / now) * 100)}%</dd></div>
                <div {...stylex.props(s.stat)}><dt {...stylex.props(s.statNote)}>pay a month</dt><dd {...stylex.props(s.statValue)}>{cost >= 1000 ? \`$\${(cost / 1000).toFixed(2)}M\` : \`$\${Math.round(cost)}K\`}</dd></div>
              </dl>

              <section {...stylex.props(s.card, s.hero)}>
                <div {...stylex.props(s.cardTop)}>
                  <h2 {...stylex.props(s.h2)}>{plan - now === 0 ? 'At plan' : \`\${plan - now} more to hire by December\`}</h2>
                  <span {...stylex.props(s.keys)}>
                    <span {...stylex.props(s.key)}><span {...stylex.props(s.dot)} style={{backgroundColor: 'var(--color-accent)'}} />Joined</span>
                    <span {...stylex.props(s.key)}><span {...stylex.props(s.dot, s.dotOut)} />Left</span>
                  </span>
                  <span {...stylex.props(s.readout)}>{LONG[month]}: {joined === 0 ? 'nobody' : joined} joined, {left.length === 0 ? 'nobody left' : \`\${left.map(e => e.name).join(' and ')} left\`}</span>
                </div>
                <Stairs depts={depts} from={from} picked={month} onPick={setPicked} />
              </section>

              <div {...stylex.props(s.trio)}>
                <section {...stylex.props(s.card)}>
                  <h2 {...stylex.props(s.h2)}>{gone.length === 0 ? 'Nobody left' : \`\${plural(gone.length, 'person', 'people')} left\`}</h2>
                  <p {...stylex.props(s.lead)}>{gone.length === 0 ? \`The company average is \${percent(allRate)} a year.\` : lost === 0 ? 'None were people we tried to keep.' : \`We tried to keep \${lost} of them.\`}</p>
                  {one && gone.length > 0 ? (
                    <ul {...stylex.props(s.rows)}>
                      {gone.map(e => (
                        <li key={e.name} {...stylex.props(s.exit)}>
                          <span {...stylex.props(s.dot, !e.isLoss && s.dotOut)} style={e.isLoss ? {backgroundColor: 'var(--wa-out)'} : undefined} />
                          <span><span {...stylex.props(s.exitName)}>{e.name}</span><span {...stylex.props(s.quiet)}>{e.role}, {LONG[e.month]}</span></span>
                          <span>{e.why}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <>
                      <ul {...stylex.props(s.rows)}>
                        {byRate.map(d => {
                          const its = leaving([d], from);
                          const isHot = one ? d.id === one.id : its > allRate * 1.4;
                          return (
                            <RateRow key={d.id} name={d.name} rate={its} most={most} mean={allRate} isHot={isHot} />
                          );
                        })}
                      </ul>
                      <p {...stylex.props(s.quiet)} style={{marginBlockStart: 10}}>The dashed line is the company, at {percent(allRate)} a year.</p>
                    </>
                  )}
                </section>

                <section {...stylex.props(s.card)}>
                  <h2 {...stylex.props(s.h2)}>{topWomen} of {topAll} {topAll === 1 ? 'director is a woman' : topWomen === 1 ? 'directors is a woman' : 'directors are women'}</h2>
                  <p {...stylex.props(s.lead)}>{women} of {now} across every level.</p>
                  <div {...stylex.props(s.mixEnds)}><span style={{textAlign: 'end'}}>Women</span><span>Men</span></div>
                  {mix.map((m, i) => (
                    <div key={LEVELS[i]} {...stylex.props(s.mixRow)}>
                      <span {...stylex.props(s.mixName)}><span>{m[0]}</span><span>{LEVELS[i]}</span><span>{m[1]}</span></span>
                      <Crowd count={m[0]} color="var(--color-accent)" isEnd />
                      <Crowd count={m[1]} extra={m[2]} color="var(--wa-men)" isEnd={false} />
                    </div>
                  ))}
                  {sum(mix.map(m => m[2])) > 0 && <p {...stylex.props(s.quiet)} style={{marginBlockStart: 8, display: 'flex', alignItems: 'center', gap: 6}}><span {...stylex.props(s.dot)} style={{backgroundColor: 'var(--wa-nb)'}} />{plural(sum(mix.map(m => m[2])), 'person is', 'people are')} nonbinary</p>}
                </section>

                <section {...stylex.props(s.card)}>
                  <h2 {...stylex.props(s.h2)}>{lowPay.length === 0 ? 'Pay keeps up with the market' : \`\${lowPay.length} \${one ? (lowPay.length === 1 ? 'level is' : 'levels are') : lowPay.length === 1 ? 'department is' : 'departments are'} paid too little\`}</h2>
                  <p {...stylex.props(s.lead)}>Against the middle of the market for the same jobs.</p>
                  <ul {...stylex.props(s.rows)}>
                    {one ? LEVELS.map((name, i) => <PayRow key={name} name={name} gap={one.pay[i]} />) : [...DEPTS].sort((a, b) => payOf(a) - payOf(b)).map(d => <PayRow key={d.id} name={d.name} gap={payOf(d)} />)}
                  </ul>
                  <div {...stylex.props(s.payEnds)} aria-hidden><span /><span {...stylex.props(s.payEndsIn)}><span>-12%</span><span>Market</span><span>+12%</span></span><span /></div>
                </section>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};