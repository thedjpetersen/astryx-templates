var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Loan Covenant Monitor — a finance team checks the six promises in a credit
 * agreement and tests what would break them.
 *
 * Frame: LayoutHeader (mark, borrower, certificate date) | LayoutContent:
 * verdict, stress bench, breach alerts, gauge wall, earnings room chart.
 *
 * One set of loan inputs drives everything. The bench changes earnings, debt,
 * rates, and capital spending; every gauge, alert, cure amount, and break point
 * is recomputed from it. Cash moves with earnings, interest, and spending.
 *
 * Responsive contract:
 * - >=1024px: sliders four-up, gauges three-up.
 * - <1024px: sliders and gauges two-up.
 * - <=640px: scenarios become a Selector, sliders stack, gauges stay two-up at
 *   a smaller size and drop the history bars. Nothing pans sideways.
 *
 * Container policy: bordered panels for the bench, each gauge, and the chart.
 *
 * Fixture policy: June 30, 2026 inputs and eight fixed quarters. No clocks or
 * randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckIcon, TriangleAlertIcon} from 'lucide-react';

// ============= MODEL =============
// Millions of dollars, twelve months to June 30, 2026.

const BASE = {
  ebitda: 38.4,
  seniorDebt: 88.9,
  totalDebt: 151.2,
  cash: 11.5,
  interest: 13.1,
  amortization: 4.3,
  capex: 9.8,
  taxes: 3.2,
  revolverLeft: 12.8,
};
const COMMITMENTS = 105;
const FEE_PER_COVENANT = COMMITMENTS * 1_000_000 * 0.00125;
const NEW_DEBT_RATE = 0.085;

interface Stress {
  /** Change in earnings, percent. */
  earnings: number;
  /** New senior debt, millions. */
  debt: number;
  /** Rate rise on floating debt, basis points. */
  rate: number;
  /** Capital spending, millions. */
  capex: number;
}

const CALM: Stress = {earnings: 0, debt: 0, rate: 0, capex: BASE.capex};

const SCENARIOS = [
  {id: 'today', label: 'Today', stress: CALM, cause: ''},
  {id: 'customer', label: 'Lose a customer', stress: {...CALM, earnings: -10}, cause: 'Losing our largest customer'},
  {id: 'rates', label: 'Rates rise', stress: {...CALM, rate: 250}, cause: 'A 2.5 point rate rise'},
  {id: 'acquire', label: 'Buy a rival', stress: {...CALM, earnings: 6, debt: 24, capex: 12.5}, cause: 'Buying a rival with new debt'},
  {id: 'recession', label: 'Recession', stress: {...CALM, earnings: -26, rate: 50, capex: 7}, cause: 'A recession'},
];

type CovenantId = 'leverage' | 'coverage' | 'fixed' | 'senior' | 'liquidity' | 'capex';

function measure(stress: Stress) {
  const ebitda = BASE.ebitda * (1 + stress.earnings / 100);
  const interest =
    BASE.interest + stress.debt * NEW_DEBT_RATE + ((BASE.seniorDebt + stress.debt) * stress.rate) / 10_000;
  const cash =
    BASE.cash + (ebitda - BASE.ebitda) - (interest - BASE.interest) - (stress.capex - BASE.capex);
  const netDebt = BASE.totalDebt + stress.debt - cash;
  const netSenior = BASE.seniorDebt + stress.debt - cash;
  const values: Record<CovenantId, number> = {
    leverage: netDebt / ebitda,
    coverage: ebitda / interest,
    fixed: (ebitda - stress.capex - BASE.taxes) / (interest + BASE.amortization),
    senior: netSenior / ebitda,
    liquidity: cash + BASE.revolverLeft,
    capex: stress.capex,
  };
  return {values, ebitda, interest, netDebt, netSenior};
}

interface Covenant {
  id: CovenantId;
  name: string;
  /** What the ratio is, in words. */
  meaning: string;
  /** Whether the limit is the most or the least allowed. */
  kind: 'max' | 'min';
  limit: number;
  unit: 'x' | '$';
  /** Gauge scale. */
  scale: [number, number];
  /** Eight quarters to Q2 2026, with the limit that applied in each. */
  history: number[];
  limits: number[];
  waived?: number;
}

const QUARTERS = ['Q3 2024', 'Q4 2024', 'Q1 2025', 'Q2 2025', 'Q3 2025', 'Q4 2025', 'Q1 2026', 'Q2 2026'];

const COVENANTS: Covenant[] = [
  {id: 'leverage', name: 'Net leverage', meaning: 'Net debt to earnings', kind: 'max', limit: 4, unit: 'x', scale: [2.5, 5.5], history: [4.12, 4.21, 4.31, 4.08, 3.94, 3.86, 3.71, 3.64], limits: [4.5, 4.5, 4.25, 4.25, 4.25, 4.25, 4, 4], waived: 2},
  {id: 'coverage', name: 'Interest coverage', meaning: 'Earnings to interest', kind: 'min', limit: 2.5, unit: 'x', scale: [1.5, 4], history: [2.61, 2.55, 2.53, 2.64, 2.7, 2.78, 2.88, 2.93], limits: [2.25, 2.25, 2.25, 2.25, 2.5, 2.5, 2.5, 2.5]},
  {id: 'fixed', name: 'Fixed charge coverage', meaning: 'Earnings after spending and tax to fixed payments', kind: 'min', limit: 1.2, unit: 'x', scale: [0.8, 2], history: [1.28, 1.24, 1.22, 1.27, 1.33, 1.38, 1.42, 1.46], limits: [1.1, 1.1, 1.1, 1.1, 1.2, 1.2, 1.2, 1.2]},
  {id: 'senior', name: 'Senior leverage', meaning: 'Net senior debt to earnings', kind: 'max', limit: 3, unit: 'x', scale: [1, 4], history: [2.48, 2.52, 2.61, 2.44, 2.31, 2.2, 2.09, 2.02], limits: [3.25, 3.25, 3.25, 3.25, 3, 3, 3, 3]},
  {id: 'liquidity', name: 'Liquidity', meaning: 'Cash and unused credit line', kind: 'min', limit: 10, unit: '$', scale: [0, 36], history: [16.2, 14.8, 13.9, 17.1, 19.4, 21.6, 23, 24.3], limits: [10, 10, 10, 10, 10, 10, 10, 10]},
  {id: 'capex', name: 'Capital spending', meaning: 'Spent on plants and equipment, 12 months', kind: 'max', limit: 12, unit: '$', scale: [4, 18], history: [8.1, 8.4, 9, 9.2, 8.8, 9.1, 9.6, 9.8], limits: [11, 11, 11, 11, 12, 12, 12, 12]},
];

const TODAY = measure(CALM).values;
const MAX_FALL = 50;

function show(covenant: Covenant, value: number): string {
  if (covenant.unit === 'x') return \`\${value.toFixed(2)}×\`;
  return value < 0 ? \`−$\${Math.abs(value).toFixed(1)}M\` : \`$\${value.toFixed(1)}M\`;
}
/** Room left before the limit, as a share of the limit. Negative is a breach. */
function roomOf(covenant: Covenant, value: number): number {
  const gap = covenant.kind === 'max' ? covenant.limit - value : value - covenant.limit;
  return gap / covenant.limit;
}
type Status = 'ok' | 'tight' | 'breach';
function statusOf(room: number): Status {
  if (room < 0) return 'breach';
  return room < 0.1 ? 'tight' : 'ok';
}
/** Smallest fall in earnings that breaks the covenant, other stresses held. */
function breakPoint(covenant: Covenant, stress: Stress): number | null {
  for (let fall = 0; fall <= MAX_FALL; fall += 0.5) {
    if (roomOf(covenant, measure({...stress, earnings: -fall}).values[covenant.id]) < 0) return fall;
  }
  return null;
}
/** What it would take to get back inside the limit. */
function cureFor(covenant: Covenant, stress: Stress): string {
  const m = measure(stress);
  const amount = (value: number) => \`$\${(Math.ceil(value * 10) / 10).toFixed(1)}M\`;
  switch (covenant.id) {
    case 'leverage':
      return \`Paying down \${amount(m.netDebt - covenant.limit * m.ebitda)} fixes it.\`;
    case 'senior':
      return \`Paying down \${amount(m.netSenior - covenant.limit * m.ebitda)} of senior debt fixes it.\`;
    case 'coverage':
      return \`It needs \${amount(covenant.limit * m.interest - m.ebitda)} more earnings.\`;
    case 'fixed':
      return \`Cutting \${amount(covenant.limit * (m.interest + BASE.amortization) + stress.capex + BASE.taxes - m.ebitda)} of spending fixes it.\`;
    case 'liquidity':
      return \`It needs \${amount(covenant.limit - m.values.liquidity)} more cash.\`;
    case 'capex':
      return \`Cutting \${amount(stress.capex - covenant.limit)} of spending fixes it.\`;
  }
}
function signed(value: number, digits = 0): string {
  if (Math.abs(value) < 0.05) return '0';
  return \`\${value > 0 ? '+' : '−'}\${Math.abs(value).toFixed(digits)}\`;
}
function listOf(names: string[]): string {
  if (names.length < 2) return names.join('');
  return \`\${names.slice(0, -1).join(', ')} and \${names[names.length - 1]}\`;
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const NARROW = '@media (max-width: 1023px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--lc-brand': 'light-dark(#1F3A5F, #A9C4E8)',
  '--lc-on-brand': 'light-dark(#FFFFFF, #0E1B2C)',
  '--lc-ok': 'light-dark(#12803C, #5CD68A)',
  '--lc-tight': 'light-dark(#9A5B00, #F5B83D)',
  '--lc-breach': 'light-dark(#C4271F, #FF8B82)',
  '--lc-ok-zone': 'light-dark(#CFE9D8, #22462F)',
  '--lc-breach-zone': 'light-dark(#F6C9C5, #5A2724)',
  '--lc-bar': 'light-dark(#B9C5D3, #575B63)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  headerNote: {
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    minWidth: 0,
  },
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: {default: '36px', [COMPACT]: '32px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  ok: {color: 'var(--lc-ok)'},
  tight: {color: 'var(--lc-tight)'},
  breach: {color: 'var(--lc-breach)'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  sectionTitle: {fontSize: 15, lineHeight: '24px', fontWeight: 600, margin: 0},

  // ---- bench ----
  sliders: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [NARROW]: 'repeat(2, minmax(0, 1fr))',
      [COMPACT]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-5)',
  },
  sliderHead: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
    marginBlockEnd: 6,
  },
  sliderValue: {fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- alerts ----
  alerts: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-error-muted)',
    color: 'var(--color-text-error)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  alertsSent: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  alertList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    flexGrow: 1,
    flexBasis: 280,
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
  },
  alert: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-2)', fontVariantNumeric: 'tabular-nums'},
  alertIcon: {display: 'inline-flex', height: 20, alignItems: 'center', flexShrink: 0},
  alertName: {fontWeight: 600},

  // ---- gauges ----
  wall: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(3, minmax(0, 1fr))',
      [NARROW]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
  },
  card: {
    display: 'grid',
    gridTemplateColumns: {default: '172px minmax(0, 1fr)', '@media (max-width: 1180px)': 'minmax(0, 1fr)'},
    gridTemplateRows: 'auto 1fr',
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-2)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-3)'},
  },
  cardHead: {gridColumn: '1 / -1'},
  cardName: {
    fontSize: {default: 15, [COMPACT]: 14},
    lineHeight: '20px',
    fontWeight: 600,
    margin: 0,
  },
  cardMeaning: {
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    margin: 0,
    display: {default: 'block', [COMPACT]: 'none'},
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  gauge: {display: 'block', width: '100%', maxWidth: 200, marginInline: 'auto', overflow: 'visible'},
  zoneOk: {fill: 'none', stroke: 'var(--lc-ok-zone)', strokeWidth: 14},
  zoneBreach: {fill: 'none', stroke: 'var(--lc-breach-zone)', strokeWidth: 14},
  needle: {
    stroke: 'var(--color-text-primary)',
    strokeWidth: 4,
    strokeLinecap: 'round',
    transformOrigin: '100px 100px',
    transformBox: 'view-box',
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  shift: {fill: 'none', strokeWidth: 3, strokeLinecap: 'round'},
  shiftOk: {stroke: 'var(--lc-ok)'},
  shiftTight: {stroke: 'var(--lc-tight)'},
  shiftBreach: {stroke: 'var(--lc-breach)'},
  todayDot: {fill: 'var(--color-background-card)', stroke: 'var(--color-text-secondary)', strokeWidth: 2},
  gaugeValue: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 30,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
    fill: 'var(--color-text-primary)',
  },
  gaugeValueBreach: {fill: 'var(--lc-breach)'},
  facts: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: {default: 'stretch', '@media (max-width: 1180px)': 'center'},
    minWidth: 0,
  },
  room: {fontSize: 14, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  limit: {
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  history: {display: {default: 'block', '@media (max-width: 1180px)': 'none'}, marginBlockStart: 'var(--spacing-3)'},
  historySvg: {display: 'block', width: '100%', height: 36, overflow: 'visible'},
  bar: {fill: 'var(--lc-bar)'},
  barOn: {fill: 'var(--color-text-secondary)'},
  barBreach: {fill: 'var(--lc-breach)'},
  barLimit: {stroke: 'var(--color-text-primary)', strokeWidth: 1.5},
  historyNote: {
    fontSize: 12,
    lineHeight: '16px',
    marginBlockStart: 6,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- earnings room ----
  roomRows: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'var(--spacing-4)',
  },
  roomRow: {
    display: 'grid',
    gridTemplateColumns: {default: '180px minmax(0, 1fr) 72px', [COMPACT]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: {default: 2, [COMPACT]: 6},
    fontSize: 14,
    lineHeight: '20px',
  },
  roomTrack: {
    position: 'relative',
    height: 14,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--lc-breach-zone)',
    gridRow: {default: 'auto', [COMPACT]: 2},
    gridColumn: {default: 'auto', [COMPACT]: '1 / -1'},
  },
  roomFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--lc-ok-zone)',
    transitionProperty: 'width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  roomNow: {
    position: 'absolute',
    insetBlock: {default: -4, [COMPACT]: -3},
    width: 3,
    marginInlineStart: -1.5,
    borderRadius: 2,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--color-background-card)',
  },
  roomEnd: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  // ---- waiver ----
  waiver: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  waiverList: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  fee: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  feeValue: {fontSize: 20, lineHeight: '28px', fontWeight: 600},
  footer: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

const TEXT = {ok: s.ok, tight: s.tight, breach: s.breach};
const SHIFT = {ok: s.shiftOk, tight: s.shiftTight, breach: s.shiftBreach};

// ============= GAUGE =============

function polar(radius: number, share: number): [number, number] {
  const angle = Math.PI * (1 - share);
  return [100 + radius * Math.cos(angle), 100 - radius * Math.sin(angle)];
}
function arc(radius: number, from: number, to: number): string {
  const [x0, y0] = polar(radius, Math.min(from, to));
  const [x1, y1] = polar(radius, Math.max(from, to));
  return \`M\${x0.toFixed(2)} \${y0.toFixed(2)}A\${radius} \${radius} 0 0 1 \${x1.toFixed(2)} \${y1.toFixed(2)}\`;
}
function shareOf(covenant: Covenant, value: number): number {
  const [low, high] = covenant.scale;
  return Math.min(0.985, Math.max(0.015, (value - low) / (high - low)));
}

/** Two zones split at the limit, a needle for the test, a ring for today. */
function HeadroomGauge({covenant, value, status}: {covenant: Covenant; value: number; status: Status}) {
  const limit = shareOf(covenant, covenant.limit);
  const now = shareOf(covenant, value);
  const today = shareOf(covenant, TODAY[covenant.id]);
  const isMax = covenant.kind === 'max';
  const gap = 0.012;
  const hasMoved = Math.abs(now - today) > 0.012;
  const [dotX, dotY] = polar(62, today);
  return (
    <svg
      viewBox="0 6 200 104"
      role="img"
      aria-label={\`\${covenant.name} \${show(covenant, value)}, limit \${show(covenant, covenant.limit)}\`}
      {...stylex.props(s.gauge)}>
      <path d={arc(82, 0, limit - gap)} {...stylex.props(isMax ? s.zoneOk : s.zoneBreach)} />
      <path d={arc(82, limit + gap, 1)} {...stylex.props(isMax ? s.zoneBreach : s.zoneOk)} />
      {hasMoved && <path d={arc(62, today, now)} {...stylex.props(s.shift, SHIFT[status])} />}
      {hasMoved && <circle cx={dotX} cy={dotY} r={4} {...stylex.props(s.todayDot)} />}
      <line
        x1={6}
        x2={30}
        y1={100}
        y2={100}
        style={{transform: \`rotate(\${now * 180}deg)\`}}
        {...stylex.props(s.needle)}
      />
      <text
        x={100}
        y={100}
        textAnchor="middle"
        {...stylex.props(s.gaugeValue, status === 'breach' && s.gaugeValueBreach)}>
        {show(covenant, value)}
      </text>
    </svg>
  );
}

/** Eight quarters against the limit that applied at the time. */
function QuarterBars({covenant}: {covenant: Covenant}) {
  const [active, setActive] = useState<number | null>(null);
  const top = Math.max(...covenant.history, ...covenant.limits) * 1.04;
  const width = 160;
  const slot = width / QUARTERS.length;
  const index = active ?? QUARTERS.length - 1;
  const isWaived = covenant.waived === index;
  return (
    <div {...stylex.props(s.history)}>
      <svg
        viewBox={\`0 0 \${width} 36\`}
        preserveAspectRatio="none"
        aria-hidden="true"
        onPointerLeave={() => setActive(null)}
        {...stylex.props(s.historySvg)}>
        {covenant.history.map((value, i) => {
          const height = (value / top) * 36;
          const y = 36 - (covenant.limits[i] / top) * 36;
          const isBad = roomOf({...covenant, limit: covenant.limits[i]}, value) < 0;
          return (
            <g key={QUARTERS[i]} onPointerEnter={() => setActive(i)}>
              <rect x={i * slot} y={0} width={slot} height={36} fill="transparent" />
              <rect
                x={i * slot + 3}
                y={36 - height}
                width={slot - 6}
                height={height}
                rx={2}
                {...stylex.props(s.bar, active === i && s.barOn, isBad && s.barBreach)}
              />
              <line x1={i * slot} x2={(i + 1) * slot} y1={y} y2={y} {...stylex.props(s.barLimit)} />
            </g>
          );
        })}
      </svg>
      <div {...stylex.props(s.historyNote)}>
        {QUARTERS[index]}, {show(covenant, covenant.history[index])}
        {isWaived ? ', waived' : ''}
      </div>
    </div>
  );
}

// ============= WAIVER =============

interface Waiver {
  ids: CovenantId[];
}

interface WaiverDialogProps {
  breached: Covenant[];
  cause: string;
  onClose: () => void;
  onSend: (ids: CovenantId[]) => void;
}

function WaiverDialog({breached, cause, onClose, onSend}: WaiverDialogProps) {
  const [ids, setIds] = useState(breached.map(covenant => covenant.id));
  const [reason, setReason] = useState(
    cause ? \`\${cause} would take us past the limit. We expect to be back inside it within two quarters.\` : '',
  );
  return (
    <Dialog isOpen onOpenChange={onClose} width={480} purpose="form" aria-label="Ask for a waiver">
      <Layout
        header={<DialogHeader title="Ask for a waiver" subtitle="Stonebriar Bank votes within 10 days" onOpenChange={onClose} />}
        content={
          <LayoutContent>
            <div {...stylex.props(s.waiver)}>
              <div {...stylex.props(s.waiverList)}>
                {breached.map(covenant => (
                  <CheckboxInput
                    key={covenant.id}
                    label={covenant.name}
                    description={\`Limit \${show(covenant, covenant.limit)}\`}
                    value={ids.includes(covenant.id)}
                    onChange={isOn =>
                      setIds(current => (isOn ? [...current, covenant.id] : current.filter(id => id !== covenant.id)))
                    }
                  />
                ))}
              </div>
              <TextArea label="Reason" rows={3} value={reason} onChange={setReason} width="100%" />
              <div {...stylex.props(s.fee)}>
                <span>
                  Fee
                  <span {...stylex.props(s.note)}> 0.125% of \${COMMITMENTS}M for each</span>
                </span>
                <span {...stylex.props(s.feeValue)}>\${(ids.length * FEE_PER_COVENANT).toLocaleString('en-US')}</span>
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <div {...stylex.props(s.footer)}>
              <Button label="Cancel" variant="secondary" onClick={onClose} />
              <Button
                label="Send request"
                variant="primary"
                isDisabled={ids.length === 0 || reason.trim() === ''}
                onClick={() => onSend(ids)}
              />
            </div>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

// ============= PAGE =============

export default function LoanCovenantMonitor() {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [stress, setStress] = useState<Stress>(SCENARIOS[1].stress);
  const [isAsking, setIsAsking] = useState(false);
  const [waiver, setWaiver] = useState<Waiver | null>(null);

  const {values} = measure(stress);
  const scenario = SCENARIOS.find(
    item =>
      item.stress.earnings === stress.earnings &&
      item.stress.debt === stress.debt &&
      item.stress.rate === stress.rate &&
      item.stress.capex === stress.capex,
  );
  const rows = COVENANTS.map(covenant => {
    const room = roomOf(covenant, values[covenant.id]);
    return {covenant, value: values[covenant.id], room, status: statusOf(room), fall: breakPoint(covenant, stress)};
  });
  const breached = rows.filter(row => row.status === 'breach');
  const closest = rows.reduce((a, b) => (b.room < a.room ? b : a));
  const byRoom = [...rows].sort((a, b) => (a.fall ?? 99) - (b.fall ?? 99));
  const uncovered = breached.filter(row => !waiver?.ids.includes(row.covenant.id));
  const isToday = scenario?.id === 'today';

  const set = (patch: Partial<Stress>) => setStress(current => ({...current, ...patch}));
  const pickScenario = (id: string) => {
    const next = SCENARIOS.find(item => item.id === id);
    if (next) setStress(next.stress);
  };

  const dials = [
    {
      key: 'earnings',
      label: 'Earnings',
      shown: stress.earnings === 0 ? 'No change' : \`\${signed(stress.earnings)}%\`,
      min: -40,
      max: 20,
      step: 1,
      value: stress.earnings,
      onChange: (value: number) => set({earnings: value}),
    },
    {
      key: 'debt',
      label: 'New senior debt',
      shown: stress.debt === 0 ? 'None' : \`$\${stress.debt}M\`,
      min: 0,
      max: 40,
      step: 1,
      value: stress.debt,
      onChange: (value: number) => set({debt: value}),
    },
    {
      key: 'rate',
      label: 'Interest rates',
      shown: stress.rate === 0 ? 'No change' : \`\${signed(stress.rate / 100, 2)} pts\`,
      min: 0,
      max: 400,
      step: 25,
      value: stress.rate,
      onChange: (value: number) => set({rate: value}),
    },
    {
      key: 'capex',
      label: 'Capital spending',
      shown: \`$\${stress.capex.toFixed(1)}M\`,
      min: 4,
      max: 16,
      step: 0.1,
      value: stress.capex,
      onChange: (value: number) => set({capex: Math.round(value * 10) / 10}),
    },
  ];

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--lc-brand)" />
                <path d="M6.5 18.5a7.5 7.5 0 0 1 15 0" fill="none" stroke="var(--lc-on-brand)" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M14 18.5l3.6-4.6" stroke="var(--lc-on-brand)" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isCompact ? 'Harlan covenants' : 'Harlan Fabrication covenants'}
                </Heading>
              </div>
              <span {...stylex.props(s.headerNote)}>{isCompact ? 'Due Aug 14' : 'Certificate due August 14'}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div aria-live="polite">
                <h2 {...stylex.props(s.headline)}>
                  {breached.length === 0 ? (
                    <span {...stylex.props(s.ok)}>
                      {isToday ? 'All six covenants hold today' : 'All six covenants hold in this test'}
                    </span>
                  ) : (
                    <>
                      {scenario && !isToday ? scenario.cause : 'This test'} would{' '}
                      <span {...stylex.props(s.breach)}>
                        break {breached.length > 2 ? \`\${breached.length} covenants\` : listOf(breached.map(row => row.covenant.name.toLowerCase()))}
                      </span>
                    </>
                  )}
                </h2>
                <p {...stylex.props(s.note)}>
                  {breached.length === 0
                    ? \`\${closest.covenant.name} is closest, with \${Math.round(closest.room * 100)}% of room.\`
                    : 'All six hold today. The ring on each gauge marks where it stands now.'}
                </p>
              </div>

              <section aria-label="Stress test" {...stylex.props(s.panel)}>
                {isCompact ? (
                  <Selector
                    label="Scenario"
                    isLabelHidden
                    width="100%"
                    value={scenario?.id}
                    placeholder="Your own test"
                    onChange={pickScenario}
                    options={SCENARIOS.map(item => ({value: item.id, label: item.label}))}
                  />
                ) : (
                  <SegmentedControl value={scenario?.id ?? ''} onChange={pickScenario} label="Scenario" size="sm">
                    {SCENARIOS.map(item => (
                      <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                    ))}
                  </SegmentedControl>
                )}
                <div {...stylex.props(s.sliders)}>
                  {dials.map(dial => (
                    <div key={dial.key}>
                      <div aria-hidden="true" {...stylex.props(s.sliderHead)}>
                        <span>{dial.label}</span>
                        <span {...stylex.props(s.sliderValue)}>{dial.shown}</span>
                      </div>
                      <Slider
                        label={dial.label}
                        isLabelHidden
                        valueDisplay="none"
                        width="100%"
                        min={dial.min}
                        max={dial.max}
                        step={dial.step}
                        value={dial.value}
                        formatValue={() => dial.shown}
                        onChange={dial.onChange}
                      />
                    </div>
                  ))}
                </div>
              </section>

              {waiver && (
                <div role="status" {...stylex.props(s.alerts, s.alertsSent)}>
                  <div {...stylex.props(s.alertList)}>
                    <div {...stylex.props(s.alert)}>
                      <span {...stylex.props(s.alertIcon)}>
                        <Icon icon={CheckIcon} size="sm" color="inherit" />
                      </span>
                      <span>
                        Waiver request sent to Stonebriar Bank for{' '}
                        {listOf(COVENANTS.filter(item => waiver.ids.includes(item.id)).map(item => item.name.toLowerCase()))}.
                        Fee \${(waiver.ids.length * FEE_PER_COVENANT).toLocaleString('en-US')}.
                      </span>
                    </div>
                  </div>
                  <Button label="Withdraw" variant="secondary" size="sm" onClick={() => setWaiver(null)} />
                </div>
              )}

              {uncovered.length > 0 && (
                <div role="alert" {...stylex.props(s.alerts)}>
                  <ul {...stylex.props(s.alertList)}>
                    {uncovered.map(row => (
                      <li key={row.covenant.id} {...stylex.props(s.alert)}>
                        <span {...stylex.props(s.alertIcon)}>
                          <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
                        </span>
                        <span>
                          <span {...stylex.props(s.alertName)}>
                            {row.covenant.name} {show(row.covenant, row.value)}
                          </span>
                          , {row.covenant.kind === 'max' ? 'over' : 'under'} the {show(row.covenant, row.covenant.limit)} limit.{' '}
                          {cureFor(row.covenant, stress)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button label="Ask for a waiver" variant="primary" onClick={() => setIsAsking(true)} />
                </div>
              )}

              <section aria-label="Covenants" {...stylex.props(s.wall)}>
                {rows.map(({covenant, value, room, status}) => (
                  <article key={covenant.id} {...stylex.props(s.panel, s.card)}>
                    <div {...stylex.props(s.cardHead)}>
                      <h3 {...stylex.props(s.cardName)}>{covenant.name}</h3>
                      <p title={covenant.meaning} {...stylex.props(s.cardMeaning)}>
                        {covenant.meaning}
                      </p>
                    </div>
                    <HeadroomGauge covenant={covenant} value={value} status={status} />
                    <div {...stylex.props(s.facts)}>
                      <span {...stylex.props(s.room, TEXT[status])}>
                        {status === 'breach'
                          ? \`\${Math.max(1, Math.round(-room * 100))}% \${covenant.kind === 'max' ? 'over' : 'short'}\`
                          : room < 0.01
                            ? 'Under 1% room'
                            : \`\${Math.round(room * 100)}% room\`}
                      </span>
                      <span {...stylex.props(s.limit)}>
                        {covenant.kind === 'max' ? 'At most' : 'At least'} {show(covenant, covenant.limit)}
                      </span>
                      <QuarterBars covenant={covenant} />
                    </div>
                  </article>
                ))}
              </section>

              <section aria-label="How far earnings can fall" {...stylex.props(s.panel)}>
                <h2 {...stylex.props(s.sectionTitle)}>How far earnings can fall</h2>
                <p {...stylex.props(s.note)}>
                  Before each covenant breaks, with your other settings kept. The line marks this test.
                </p>
                <div {...stylex.props(s.roomRows)}>
                  {byRoom.map(({covenant, fall}) => {
                    const reach = fall ?? MAX_FALL;
                    const now = Math.min(MAX_FALL, Math.max(0, -stress.earnings));
                    const isPast = fall !== null && now >= fall;
                    return (
                      <div key={covenant.id} {...stylex.props(s.roomRow)}>
                        <span>{covenant.name}</span>
                        <div {...stylex.props(s.roomTrack)}>
                          <div style={{width: \`\${(reach / MAX_FALL) * 100}%\`}} {...stylex.props(s.roomFill)} />
                          <div style={{insetInlineStart: \`\${(now / MAX_FALL) * 100}%\`}} {...stylex.props(s.roomNow)} />
                        </div>
                        <span {...stylex.props(s.roomEnd, isPast && s.breach)}>
                          {fall === null ? 'Any' : \`\${fall}%\`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </LayoutContent>
        }
      />
      {isAsking && (
        <WaiverDialog
          breached={uncovered.map(row => row.covenant)}
          cause={scenario?.cause ?? ''}
          onClose={() => setIsAsking(false)}
          onSend={ids => {
            setWaiver({ids: [...(waiver?.ids ?? []), ...ids]});
            setIsAsking(false);
          }}
        />
      )}
    </div>
  );
}
`;export{e as default};