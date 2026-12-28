var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cold Chain Excursion Console: decide what happens to medicine that got warm.
 *
 * Frame: LayoutHeader (mark, count waiting) | LayoutPanel start 304: shipments
 * waiting for a decision, then decided ones | LayoutContent: the temperature
 * record against the 2 to 8 °C band, with time out of range adding up under it |
 * LayoutPanel end 356: what the rules say, and the decision.
 *
 * Every number comes from the readings: peak, minutes out of range, budget left
 * and the suggested decision. Signing moves the shipment to Decided, and going
 * against the suggestion needs a written reason first.
 *
 * Responsive contract:
 * - >=1200px: queue, chart and decision side by side.
 * - <1200px: the decision moves under the chart.
 * - <860px: the queue becomes a picker above the chart.
 * - The chart measures its own width and drops to fewer time labels on a phone.
 *
 * Container policy: hairlines between regions; only the choices are boxes.
 *
 * Color policy: one glacier blue. Blue-green shades the safe band, amber is time
 * above it, violet is freezing. Each also carries a word on the chart.
 *
 * Fixture policy: fixed readings built from a few set points; no clock.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= SHIPMENTS =============

type Choice = 'release' | 'hold' | 'destroy';
type Probe = 'product' | 'air';

interface Leg {
  name: string;
  /** Minutes after pickup. */
  until: number;
}

interface Shipment {
  id: string;
  what: string;
  amount: string;
  value: number;
  route: string;
  /** Pickup, minutes after midnight on the day given. */
  pickup: number;
  day: string;
  legs: Leg[];
  /** Product probe set points: minute, °C. */
  points: [number, number][];
  /** Minutes with no readings. */
  gap?: [number, number];
  /** Minutes above 8 °C the maker allows over the product's life. */
  budget: number;
  /** Minutes used before this trip. */
  used: number;
  /** Above this the product is lost at once. */
  ceiling: number;
  canFreeze: boolean;
  decided?: {choice: Choice; by: string; reason?: string};
}

const SHIPMENTS: Shipment[] = [
  {
    id: 'FC-0412',
    what: 'Insulin pens',
    amount: '4,800 pens',
    value: 312000,
    route: 'Rotterdam to Newark',
    pickup: 6 * 60,
    day: 'Tue, Oct 20',
    legs: [{name: 'Truck', until: 210}, {name: 'Airport', until: 390}, {name: 'Flight', until: 870}, {name: 'Customs', until: 1080}, {name: 'Truck', until: 1260}],
    points: [[0, 4.6], [210, 5.1], [250, 6.8], [285, 9.4], [320, 11.8], [350, 10.1], [390, 7.2], [470, 4.9], [870, 4.2], [930, 5.8], [985, 8.6], [1010, 8.9], [1040, 7.4], [1120, 5.2], [1260, 4.8]],
    budget: 240,
    used: 30,
    ceiling: 25,
    canFreeze: false,
  },
  {
    id: 'FC-0398',
    what: 'Measles vaccine',
    amount: '9,200 doses',
    value: 184000,
    route: 'Brussels to Nairobi',
    pickup: 14 * 60,
    day: 'Mon, Oct 19',
    legs: [{name: 'Truck', until: 150}, {name: 'Airport', until: 420}, {name: 'Flight', until: 960}, {name: 'Tarmac', until: 1140}, {name: 'Truck', until: 1320}],
    points: [[0, 5.0], [150, 5.4], [420, 5.0], [960, 5.6], [1000, 9.2], [1050, 13.6], [1100, 14.9], [1150, 12.4], [1200, 8.8], [1240, 6.6], [1320, 5.4]],
    budget: 240,
    used: 90,
    ceiling: 20,
    canFreeze: true,
  },
  {
    id: 'FC-0405',
    what: 'Hepatitis B vaccine',
    amount: '6,000 doses',
    value: 96000,
    route: 'Leiden to Oslo',
    pickup: 5 * 60 + 30,
    day: 'Wed, Oct 21',
    legs: [{name: 'Truck', until: 300}, {name: 'Ferry', until: 660}, {name: 'Truck', until: 840}],
    points: [[0, 4.4], [300, 3.9], [360, 2.6], [410, 0.8], [440, -0.9], [470, -1.4], [505, 0.4], [560, 2.4], [660, 3.8], [840, 4.6]],
    budget: 180,
    used: 0,
    ceiling: 25,
    canFreeze: false,
  },
  {
    id: 'FC-0388',
    what: 'Cancer antibody',
    amount: '640 vials',
    value: 1420000,
    route: 'Basel to Chicago',
    pickup: 9 * 60,
    day: 'Tue, Oct 20',
    legs: [{name: 'Truck', until: 120}, {name: 'Airport', until: 360}, {name: 'Flight', until: 960}, {name: 'Truck', until: 1080}],
    points: [[0, 4.8], [120, 5.0], [240, 5.6], [300, 8.4], [330, 9.6], [370, 9.1], [410, 7.0], [500, 4.8], [960, 4.4], [1080, 5.0]],
    gap: [600, 690],
    budget: 120,
    used: 45,
    ceiling: 15,
    canFreeze: false,
  },
  {
    id: 'FC-0371',
    what: 'Growth hormone',
    amount: '1,150 cartridges',
    value: 208000,
    route: 'Copenhagen to Toronto',
    pickup: 7 * 60,
    day: 'Sun, Oct 18',
    legs: [{name: 'Truck', until: 90}, {name: 'Airport', until: 300}, {name: 'Flight', until: 800}, {name: 'Truck', until: 930}],
    points: [[0, 4.2], [90, 4.8], [180, 7.2], [215, 8.7], [240, 8.2], [280, 6.0], [360, 4.6], [800, 4.4], [930, 5.0]],
    budget: 180,
    used: 0,
    ceiling: 25,
    canFreeze: false,
    decided: {choice: 'release', by: 'Mirela Kovač'},
  },
  {
    id: 'FC-0360',
    what: 'Eye injection',
    amount: '900 syringes',
    value: 765000,
    route: 'Dublin to Dallas',
    pickup: 11 * 60,
    day: 'Fri, Oct 16',
    legs: [{name: 'Truck', until: 100}, {name: 'Airport', until: 420}, {name: 'Flight', until: 1020}, {name: 'Truck', until: 1140}],
    points: [[0, 5.2], [100, 5.6], [200, 9.8], [280, 17.2], [340, 21.4], [400, 16.0], [450, 9.6], [500, 6.4], [1020, 4.8], [1140, 5.0]],
    budget: 120,
    used: 20,
    ceiling: 18,
    canFreeze: false,
    decided: {choice: 'destroy', by: 'Jonah Pell'},
  },
];

const LOW = 2;
const HIGH = 8;
const STEP = 10;

interface Reading {
  at: number;
  /** Product probe, °C; null when the logger was silent. */
  product: number | null;
  air: number | null;
}

function between(points: [number, number][], at: number): number {
  const next = points.findIndex(([minute]) => minute >= at);
  if (next <= 0) return points[Math.max(0, next)][1];
  const [m1, t1] = points[next - 1];
  const [m2, t2] = points[next];
  const share = (at - m1) / (m2 - m1);
  // Ease between set points so the trace bends like a real probe.
  return t1 + (t2 - t1) * (share * share * (3 - 2 * share));
}

function readingsOf(shipment: Shipment): Reading[] {
  const end = shipment.points[shipment.points.length - 1][0];
  return Array.from({length: end / STEP + 1}, (_, i) => {
    const at = i * STEP;
    if (shipment.gap && at > shipment.gap[0] && at < shipment.gap[1]) return {at, product: null, air: null};
    const wobble = Math.sin(i * 1.7) * 0.16 + Math.sin(i * 0.53) * 0.12;
    const product = between(shipment.points, at) + wobble * 0.5;
    // Air leads the product by half an hour and swings further.
    const lead = between(shipment.points, Math.min(end, at + 30));
    const air = 5 + (lead - 5) * 1.35 + wobble * 2.6;
    return {at, product: Math.round(product * 10) / 10, air: Math.round(air * 10) / 10};
  });
}

interface Findings {
  readings: Reading[];
  end: number;
  peak: number;
  low: number;
  /** Minutes above 8 °C on this trip. */
  warm: number;
  frozen: number;
  total: number;
  silent: number;
  /** Running minutes above 8 °C, counting earlier trips. */
  running: number[];
  suggestion: Choice;
  why: string;
}

function study(shipment: Shipment): Findings {
  const readings = readingsOf(shipment);
  const known = readings.map(one => one.product).filter((t): t is number => t !== null);
  const peak = Math.max(...known);
  const low = Math.min(...known);
  let sum = shipment.used;
  const running = readings.map(one => {
    if (one.product !== null && one.product > HIGH) sum += STEP;
    return sum;
  });
  const warm = sum - shipment.used;
  const frozen = known.filter(t => t < 0).length * STEP;
  const silent = shipment.gap ? shipment.gap[1] - shipment.gap[0] : 0;
  let suggestion: Choice = 'release';
  let why = \`\${minutes(shipment.budget - sum)} of its warm allowance is left.\`;
  if (peak > shipment.ceiling) {
    suggestion = 'destroy';
    why = \`It reached \${peak.toFixed(1)} °C. Above \${shipment.ceiling} °C it can’t be used.\`;
  } else if (frozen > 0 && !shipment.canFreeze) {
    suggestion = 'destroy';
    why = \`It froze for \${minutes(frozen)}. This product can’t be used after freezing.\`;
  } else if (sum > shipment.budget) {
    suggestion = 'hold';
    why = \`It is \${minutes(sum - shipment.budget)} over its warm allowance. Ask the maker for stability data.\`;
  } else if (silent > 0) {
    suggestion = 'hold';
    why = \`The logger went silent for \${minutes(silent)}. Get the missing readings first.\`;
  }
  return {readings, end: readings[readings.length - 1].at, peak, low, warm, frozen, total: sum, silent, running, suggestion, why};
}

// ============= WORDS =============

function minutes(value: number): string {
  const whole = Math.abs(Math.round(value));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

function clock(shipment: Shipment, at: number): string {
  const total = (shipment.pickup + at) % 1440;
  const hour = Math.floor(total / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(total % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function degrees(value: number): string {
  return value.toFixed(1).replace('-', '−');
}

function money(value: number): string {
  return value >= 1000000 ? \`$\${(value / 1000000).toFixed(2)}M\` : \`$\${Math.round(value / 1000)}K\`;
}

const CHOICE_WORD: Record<Choice, {verb: string; done: string; means: string}> = {
  release: {verb: 'Release', done: 'Released', means: 'Goes on to the pharmacy'},
  hold: {verb: 'Hold', done: 'On hold', means: 'Stays in the cold room for now'},
  destroy: {verb: 'Destroy', done: 'Destroyed', means: 'Sent to waste, claim opened'},
};

const CHOICES: Choice[] = ['release', 'hold', 'destroy'];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B5CAD, #86BFFF)',
  '--color-text-accent': 'light-dark(#0B5CAD, #86BFFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04223F)',
  '--color-accent-muted': 'light-dark(#E8F1FB, #14283C)',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1216)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0E1216)',
  '--color-text-secondary': 'light-dark(#55606C, #A1ACB8)',
  '--cold-safe': 'light-dark(#DDF1EC, #11312E)',
  '--cold-safe-ink': 'light-dark(#14705F, #6FD6BF)',
  '--cold-warm': 'light-dark(#F2A33A, #E09A3B)',
  '--cold-warm-soft': 'light-dark(#FCE7C6, #48320F)',
  '--cold-warm-ink': 'light-dark(#8F4E00, #FFC477)',
  '--cold-ice': 'light-dark(#7B6BE0, #A498FF)',
  '--cold-air': 'light-dark(#A9B4C0, #56626E)',
  '--cold-grid': 'light-dark(#E6EAEE, #20272E)',
  '--cold-stop': 'light-dark(#B3261E, #FF9C92)',
} as CSSProperties;

const CHOICE_INK: Record<Choice, string> = {
  release: 'var(--cold-safe-ink)',
  hold: 'var(--cold-warm-ink)',
  destroy: 'var(--cold-stop)',
};

const NO_END = '@media (max-width: 1199px)';
const NO_START = '@media (max-width: 859px)';
const PHONE = '@media (max-width: 560px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},
  headerWide: {display: {default: 'inline', [PHONE]: 'none'}},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  // ---- queue ----
  groupHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 6},
  groupTitle: {fontSize: 15, lineHeight: '20px'},
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  list: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 72px',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  ink: (color: string) => ({color}),
  quiet: {margin: 0, paddingInline: 20, paddingBlock: 6, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- record ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  picker: {display: {default: 'none', [NO_START]: 'block'}, paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 14},
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 4},
  topWords: {flexGrow: 1, flexBasis: 260, minWidth: 0},
  name: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  about: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  facts: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'},
    columnGap: 16,
    rowGap: 12,
    margin: 0,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 14,
  },
  fact: {display: 'flex', flexDirection: 'column-reverse'},
  factValue: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  factName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  chartWrap: {display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: {default: 480, [PHONE]: 460}, paddingInlineStart: {default: 12, [PHONE]: 4}, paddingInlineEnd: {default: 24, [PHONE]: 12}, paddingBlockEnd: 16},
  chart: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 0,
    borderRadius: 8,
    touchAction: 'pan-y',
    cursor: 'crosshair',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  svg: {display: 'block', position: 'absolute', inset: 0, fontFamily: 'inherit', userSelect: 'none'},

  // ---- decision ----
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18, borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sideInner: {maxWidth: {default: 'none', [NO_END]: 560}},
  verdict: {fontSize: 20, lineHeight: '27px', fontWeight: 600, letterSpacing: '-0.01em', margin: 0, marginBlockStart: 6},
  why: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  rules: {margin: 0, marginBlockStart: 16, padding: 0, listStyle: 'none'},
  rule: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 8, alignItems: 'center', paddingBlock: 9, fontSize: 14, lineHeight: '20px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  ruleValue: {fontWeight: 600, whiteSpace: 'nowrap'},
  choices: {display: 'grid', gap: 8, marginBlockStart: 10},
  choice: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 56,
    boxSizing: 'border-box',
    paddingInline: 14,
    paddingBlock: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  choiceOn: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 1px var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  section: {marginBlockStart: 22},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  reason: {marginBlockStart: 12},
  sign: {marginBlockStart: 14, display: 'grid', gap: 8},
  signed: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, marginBlockStart: 10},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 5.500v17M6.700 9.700l14.600 8.600M21.300 9.700 6.700 18.300" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3" fill="var(--color-accent)" stroke="var(--color-on-accent)" strokeWidth="1.750" />
    </svg>
  );
}

function RuleGlyph({state}: {state: 'pass' | 'fail' | 'ask'}) {
  const ink = {pass: 'var(--cold-safe-ink)', fail: 'var(--cold-stop)', ask: 'var(--cold-warm-ink)'}[state];
  const d = {pass: 'm4.200 7.200 1.900 1.900 3.600-4', fail: 'm4.800 4.800 4.400 4.400m0-4.400-4.400 4.400', ask: 'M7 3.800v3.900M7 10v.200'}[state];
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" role="img" aria-label={{pass: 'Pass', fail: 'Fail', ask: 'Check'}[state]}>
      <circle cx="7" cy="7" r="6.500" fill={ink} />
      <path d={d} fill="none" stroke="var(--color-background-body)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A thumbnail of the trace against the safe band. */
function Spark({findings}: {findings: Findings}) {
  const x = (at: number) => 1 + (at / findings.end) * 70;
  const y = (t: number) => 30 - ((Math.max(-3, Math.min(18, t)) + 3) / 21) * 28;
  const known = findings.readings.filter(one => one.product !== null);
  const line = known.map((one, i) => \`\${i ? 'L' : 'M'}\${x(one.at).toFixed(1)} \${y(one.product!).toFixed(1)}\`).join('');
  const isCold = findings.low < 0;
  return (
    <svg width="72" height="32" aria-hidden="true">
      <rect x="0" y={y(HIGH)} width="72" height={y(LOW) - y(HIGH)} rx="1.500" fill="var(--cold-safe)" />
      <path d={line} fill="none" stroke={isCold ? 'var(--cold-ice)' : 'var(--cold-warm)'} strokeWidth="1.750" strokeLinejoin="round" />
    </svg>
  );
}

function useSize(): [(element: HTMLElement | null) => void, number, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize([Math.floor(box.width), Math.floor(box.height)]);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size[0], size[1]];
}

interface RecordProps {
  shipment: Shipment;
  findings: Findings;
  probe: Probe;
}

/** Runs of consecutive readings on one side of a limit. */
function spans(readings: Reading[], isOut: (t: number) => boolean): Reading[][] {
  const found: Reading[][] = [];
  let open: Reading[] = [];
  for (const one of readings) {
    if (one.product !== null && isOut(one.product)) open.push(one);
    else if (open.length > 0) {
      found.push(open);
      open = [];
    }
  }
  if (open.length > 0) found.push(open);
  return found;
}

function RecordChart({shipment, findings, probe}: RecordProps) {
  const [attach, width, height] = useSize();
  const {readings, end, running} = findings;
  const warmSpans = spans(readings, t => t > HIGH);
  const worst = readings.reduce((best, one) => (one.product !== null && Math.abs(one.product - 5) > Math.abs((best.product ?? 5) - 5) ? one : best));
  const [at, setAt] = useState(worst.at);
  const index = Math.round(at / STEP);
  const now = readings[index];

  const isTight = width < 560;
  const left = isTight ? 40 : 52;
  const plotWidth = width - left - 4;
  const legsHeight = 28;
  const meterHeight = isTight ? 92 : 104;
  const tempTop = legsHeight + 10;
  const tempBottom = height - meterHeight - 58;
  const meterTop = height - meterHeight - 6;
  const meterBottom = height - 28;
  const airs = readings.map(one => one.air ?? 5);
  const top = Math.max(14, Math.ceil(Math.max(findings.peak, ...airs) + 1));
  const bottom = Math.min(0, Math.floor(Math.min(findings.low, ...airs)));
  const x = (minute: number) => left + (minute / end) * plotWidth;
  const y = (t: number) => tempBottom - ((Math.max(bottom, Math.min(top, t)) - bottom) / (top - bottom)) * (tempBottom - tempTop);
  const meterMax = Math.max(shipment.budget * 1.15, findings.total * 1.12);
  const m = (value: number) => meterBottom - (value / meterMax) * (meterBottom - meterTop - 22);
  const isOver = findings.total > shipment.budget;

  const path = (key: 'product' | 'air') => {
    let d = '';
    let isPen = false;
    for (const one of readings) {
      const t = one[key];
      if (t === null) {
        isPen = false;
        continue;
      }
      d += \`\${isPen ? 'L' : 'M'}\${x(one.at).toFixed(1)} \${y(t).toFixed(1)}\`;
      isPen = true;
    }
    return d;
  };
  const area = (span: Reading[], limit: number) => {
    const first = span[0].at - STEP / 2;
    const final = span[span.length - 1].at + STEP / 2;
    return \`M\${x(first)} \${y(limit)}\${span.map(one => \`L\${x(one.at)} \${y(one.product!)}\`).join('')}L\${x(final)} \${y(limit)}Z\`;
  };
  const step = \`M\${x(0)} \${m(shipment.used)}\${running.map((value, i) => \`L\${x(i * STEP)} \${m(value)}\`).join('')}\`;

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const minute = ((event.clientX - box.left - left) / plotWidth) * end;
    setAt(Math.max(0, Math.min(end, Math.round(minute / STEP) * STEP)));
  };
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.key === 'ArrowRight' ? STEP : event.key === 'ArrowLeft' ? -STEP : 0;
    if (!by) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(end, at + by * (event.shiftKey ? 6 : 1))));
  };

  const shownTemp = probe === 'air' ? now.air : now.product;
  const flagWidth = 132;
  const flagX = Math.max(left, Math.min(width - flagWidth, x(at) - flagWidth / 2));
  const gridTemps = [-4, 0, 2, 8, 15, 20, 25].filter((t, i, all) => t >= bottom && t < top && all.indexOf(t) === i);
  const every = isTight ? 360 : 180;
  const hours = Array.from({length: Math.floor(end / every) + 1}, (_, i) => i * every);

  return (
    <div
      ref={attach}
      role="slider"
      tabIndex={0}
      aria-label="Time on the temperature record"
      aria-valuemin={0}
      aria-valuemax={end}
      aria-valuenow={at}
      aria-valuetext={\`\${clock(shipment, at)}, \${shownTemp === null ? 'no reading' : \`\${shownTemp.toFixed(1)} °C\`}\`}
      onPointerMove={move}
      onPointerDown={move}
      onKeyDown={nudge}
      {...stylex.props(s.chart)}
    >
      {width > 0 && height > 260 && (
        <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
          {shipment.legs.map((leg, i) => {
            const start = i ? shipment.legs[i - 1].until : 0;
            const wide = x(leg.until) - x(start);
            return (
              <g key={i}>
                <rect x={x(start) + 1} y="0" width={wide - 2} height="22" rx="5" fill={leg.name === 'Flight' ? 'var(--color-accent-muted)' : 'var(--cold-grid)'} />
                {wide > leg.name.length * (isTight ? 6.3 : 7) + (isTight ? 2 : 8) && (
                  <text x={x(start) + wide / 2} y="15" fontSize={isTight ? 11 : 12} textAnchor="middle" fill="var(--color-text-primary)">
                    {leg.name}
                  </text>
                )}
                {i > 0 && <path d={\`M\${x(start)} 24V\${meterBottom}\`} stroke="var(--cold-grid)" />}
              </g>
            );
          })}

          <rect x={left} y={y(HIGH)} width={plotWidth} height={y(LOW) - y(HIGH)} fill="var(--cold-safe)" />
          {gridTemps.map(t => (
            <g key={t}>
              {t !== LOW && t !== HIGH && <path d={\`M\${left} \${y(t)}H\${width - 4}\`} stroke="var(--cold-grid)" />}
              <text x={left - 8} y={y(t) + 4} fontSize="12" textAnchor="end" fill={t === LOW || t === HIGH ? 'var(--cold-safe-ink)' : 'var(--color-text-secondary)'} fontWeight={t === LOW || t === HIGH ? 700 : 400}>
                {String(t).replace('-', '−')}°
              </text>
            </g>
          ))}
          <text x={left + 8} y={y(LOW) - 8} fontSize="12" fill="var(--cold-safe-ink)">
            Safe, 2 to 8 °C
          </text>
          {shipment.ceiling < top && (
            <>
              <path d={\`M\${left} \${y(shipment.ceiling)}H\${width - 4}\`} stroke="var(--cold-stop)" strokeDasharray="5 4" strokeWidth="1.250" />
              <text x={width - 12} y={y(shipment.ceiling) - 6} fontSize="12" textAnchor="end" fill="var(--cold-stop)">
                Lost above {shipment.ceiling} °C
              </text>
            </>
          )}
          {shipment.gap && (
            <>
              <rect x={x(shipment.gap[0])} y={tempTop} width={x(shipment.gap[1]) - x(shipment.gap[0])} height={tempBottom - tempTop} fill="var(--cold-grid)" opacity="0.7" />
              <text x={(x(shipment.gap[0]) + x(shipment.gap[1])) / 2} y={tempTop + 18} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
                No data
              </text>
            </>
          )}

          <text x={left + 8} y={tempTop + 14} fontSize="12" fill="var(--color-text-secondary)">
            Faint line: {probe === 'air' ? 'product' : 'air around the box'}
          </text>

          {warmSpans.map((span, i) => (
            <path key={i} d={area(span, HIGH)} fill="var(--cold-warm)" opacity="0.5" />
          ))}
          {spans(readings, t => t < LOW).map((span, i) => (
            <path key={i} d={area(span, LOW)} fill="var(--cold-ice)" opacity="0.4" />
          ))}
          <path d={path('air')} fill="none" stroke={probe === 'air' ? 'var(--color-accent)' : 'var(--cold-air)'} strokeWidth={probe === 'air' ? 2 : 1.25} strokeLinejoin="round" />
          <path d={path('product')} fill="none" stroke={probe === 'product' ? 'var(--color-text-primary)' : 'var(--cold-air)'} strokeWidth={probe === 'product' ? 2.25 : 1.25} strokeLinejoin="round" />

          <text x={left} y={meterTop + 4} fontSize="13" fontWeight="600" fill="var(--color-text-primary)">
            Time spent above 8 °C
          </text>
          <path d={\`\${step}L\${x(end)} \${meterBottom}L\${x(0)} \${meterBottom}Z\`} fill="var(--cold-warm-soft)" />
          <path d={step} fill="none" stroke="var(--cold-warm)" strokeWidth="2" strokeLinejoin="round" />
          <path d={\`M\${left} \${m(shipment.budget)}H\${width - 4}\`} stroke={isOver ? 'var(--cold-stop)' : 'var(--color-text-secondary)'} strokeDasharray="5 4" strokeWidth="1.250" />
          <text x={left + 6} y={m(shipment.budget) - 6} fontSize="12" fill={isOver ? 'var(--cold-stop)' : 'var(--color-text-secondary)'}>
            Allowed {minutes(shipment.budget)}
          </text>
          <path d={\`M\${left} \${meterBottom}H\${width - 4}\`} stroke="var(--color-border-emphasized)" />
          {hours.map((minute, i) => (
            <text key={minute} x={x(minute)} y={height - 8} fontSize="12" textAnchor={i === 0 ? 'start' : x(minute) > width - 40 ? 'end' : 'middle'} fill="var(--color-text-secondary)">
              {clock(shipment, minute)}
            </text>
          ))}

          <path d={\`M\${x(at)} \${tempTop}V\${meterBottom}\`} stroke="var(--color-accent)" strokeWidth="1.250" />
          {shownTemp !== null && <circle cx={x(at)} cy={y(shownTemp)} r="5" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2.250" />}
          <circle cx={x(at)} cy={m(running[index])} r="4" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2" />
          <g transform={\`translate(\${flagX} \${tempBottom + 8})\`}>
            <rect width={flagWidth} height="26" rx="6" fill="var(--color-accent)" />
            <text x={flagWidth / 2} y="17.500" fontSize="13" textAnchor="middle" fill="var(--color-on-accent)">
              <tspan fontWeight="700">{shownTemp === null ? 'No data' : \`\${degrees(shownTemp)}°\`}</tspan>
              <tspan dx="7">{clock(shipment, at)}</tspan>
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}

interface DecisionProps {
  shipment: Shipment;
  findings: Findings;
  onSign: (choice: Choice, reason: string) => void;
  onReopen: () => void;
}

function Decision({shipment, findings, onSign, onReopen}: DecisionProps) {
  const [choice, setChoice] = useState<Choice>(findings.suggestion);
  const [reason, setReason] = useState('');
  const isAgainst = choice !== findings.suggestion;
  const isReady = !isAgainst || reason.trim().length >= 12;
  const left = shipment.budget - findings.total;
  const rules: {name: string; value: string; state: 'pass' | 'fail' | 'ask'}[] = [
    {name: \`Stayed under \${shipment.ceiling} °C\`, value: \`\${findings.peak.toFixed(1)} °C peak\`, state: findings.peak > shipment.ceiling ? 'fail' : 'pass'},
    {name: shipment.canFreeze ? 'Freezing is harmless' : 'Never froze', value: \`\${degrees(findings.low)} °C low\`, state: findings.frozen > 0 && !shipment.canFreeze ? 'fail' : 'pass'},
    {name: 'Within warm allowance', value: left >= 0 ? \`\${minutes(left)} left\` : \`\${minutes(left)} over\`, state: left < 0 ? 'fail' : 'pass'},
    {name: 'Readings complete', value: findings.silent ? \`\${minutes(findings.silent)} missing\` : 'All there', state: findings.silent ? 'ask' : 'pass'},
  ];

  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideInner)}>
        <Heading level={2} xstyle={s.sectionTitle}>
          What the rules say
        </Heading>
        <p {...stylex.props(s.verdict, s.ink(CHOICE_INK[findings.suggestion]))}>{CHOICE_WORD[findings.suggestion].verb} it</p>
        <p {...stylex.props(s.why)}>{findings.why}</p>
        <ul {...stylex.props(s.rules)}>
          {rules.map(rule => (
            <li key={rule.name} {...stylex.props(s.rule)}>
              <RuleGlyph state={rule.state} />
              <span>{rule.name}</span>
              <span {...stylex.props(s.ruleValue)}>{rule.value}</span>
            </li>
          ))}
        </ul>

        <section {...stylex.props(s.section)} aria-label="Decision" aria-live="polite">
          <Heading level={2} xstyle={s.sectionTitle}>
            {shipment.decided ? 'Decision' : 'Your decision'}
          </Heading>
          {shipment.decided ? (
            <div {...stylex.props(s.signed)}>
              <div>
                <p {...stylex.props(s.verdict, s.ink(CHOICE_INK[shipment.decided.choice]))}>{CHOICE_WORD[shipment.decided.choice].done}</p>
                <p {...stylex.props(s.why)}>
                  Signed by {shipment.decided.by}. {CHOICE_WORD[shipment.decided.choice].means}.
                </p>
                {shipment.decided.reason && <p {...stylex.props(s.why)}>“{shipment.decided.reason}”</p>}
              </div>
              <Button label="Reopen" variant="secondary" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={onReopen} />
            </div>
          ) : (
            <>
              <div {...stylex.props(s.choices)} role="radiogroup" aria-label="Your decision">
                {CHOICES.map(one => (
                  <button key={one} type="button" role="radio" aria-checked={choice === one} onClick={() => setChoice(one)} {...stylex.props(s.choice, choice === one && s.choiceOn)}>
                    <span {...stylex.props(s.ink(CHOICE_INK[one]))}>
                      <Icon icon={one === 'release' ? CheckIcon : one === 'hold' ? PauseGlyph : XIcon} size="sm" />
                    </span>
                    <span>
                      <span {...stylex.props(s.rowName)}>{CHOICE_WORD[one].verb}</span>
                      <span {...stylex.props(s.rowNote)}>{CHOICE_WORD[one].means}</span>
                    </span>
                  </button>
                ))}
              </div>
              {isAgainst && (
                <div {...stylex.props(s.reason)}>
                  <TextArea label="Why go against the rules?" placeholder="What did you check, and who agreed?" rows={3} value={reason} onChange={setReason} width="100%" />
                </div>
              )}
              <div {...stylex.props(s.sign)}>
                <Button label={\`Sign and \${CHOICE_WORD[choice].verb.toLowerCase()}\`} variant="primary" size="lg" width="100%" isDisabled={!isReady} onClick={() => onSign(choice, isAgainst ? reason.trim() : '')} />
                <span {...stylex.props(s.note)}>{isReady ? \`Worth \${money(shipment.value)}. You sign as Priya Raman.\` : 'Add a sentence on why before you sign.'}</span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function PauseGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5.500 3.500v9M10.500 3.500v9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function ColdChainExcursionConsole() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const hasStart = !useMediaQuery(NO_START.replace('@media ', ''));
  const [shipments, setShipments] = useState(SHIPMENTS);
  const [selectedId, setSelectedId] = useState('FC-0398');
  const [probe, setProbe] = useState<Probe>('product');

  const studies = useMemo(() => new Map(SHIPMENTS.map(one => [one.id, study(one)])), []);
  const shipment = shipments.find(one => one.id === selectedId)!;
  const findings = studies.get(selectedId)!;
  const open = shipments.filter(one => !one.decided);
  const closed = shipments.filter(one => one.decided);

  const decide = (decided: Shipment['decided']) => setShipments(list => list.map(one => (one.id === selectedId ? {...one, decided} : one)));

  const rows = (group: Shipment[]) => (
    <ul {...stylex.props(s.list)}>
      {group.map(one => {
        const found = studies.get(one.id)!;
        const note = one.decided ? CHOICE_WORD[one.decided.choice].done : found.low < 0 ? \`Froze, \${degrees(found.low)} °C\` : \`\${minutes(found.warm)} warm\`;
        return (
          <li key={one.id}>
            <button type="button" aria-current={one.id === selectedId || undefined} onClick={() => setSelectedId(one.id)} {...stylex.props(s.row, one.id === selectedId && s.rowOn)}>
              <span>
                <span {...stylex.props(s.rowName)}>{one.what}</span>
                <span {...stylex.props(s.rowNote)}>{one.route}</span>
                <span {...stylex.props(s.rowNote, one.decided && s.ink(CHOICE_INK[one.decided.choice]))}>{note}</span>
              </span>
              <Spark findings={found} />
            </button>
          </li>
        );
      })}
    </ul>
  );

  const decision = (
    <Decision
      key={\`\${shipment.id}-\${shipment.decided ? 'closed' : 'open'}\`}
      shipment={shipment}
      findings={findings}
      onSign={(choice, reason) => decide({choice, by: 'Priya Raman', reason: reason || undefined})}
      onReopen={() => decide(undefined)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Temperature review
              </Heading>
              <span {...stylex.props(s.headerNote)} aria-live="polite">
                {open.length === 0 ? 'Nothing waiting' : \`\${open.length} waiting\`}
                {open.length > 0 && <span {...stylex.props(s.headerWide)}>, worth {money(open.reduce((sum, one) => sum + one.value, 0))}</span>}
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          hasStart ? (
            <LayoutPanel hasDivider width={304} padding={0} label="Shipments">
              <div {...stylex.props(s.groupHead)}>
                <Heading level={2} xstyle={s.groupTitle}>
                  Needs a decision
                </Heading>
                <span {...stylex.props(s.note)}>{open.length}</span>
              </div>
              {open.length > 0 ? rows(open) : <p {...stylex.props(s.quiet)}>Every shipment has been decided.</p>}
              <div {...stylex.props(s.groupHead)}>
                <Heading level={2} xstyle={s.groupTitle}>
                  Decided this week
                </Heading>
                <span {...stylex.props(s.note)}>{closed.length}</span>
              </div>
              {closed.length > 0 ? rows(closed) : <p {...stylex.props(s.quiet)}>None yet.</p>}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Temperature record">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.picker)}>
                <Selector
                  label="Shipment"
                  isLabelHidden
                  width="100%"
                  value={selectedId}
                  onChange={setSelectedId}
                  options={[...open, ...closed].map(one => ({value: one.id, label: \`\${one.what}, \${one.decided ? CHOICE_WORD[one.decided.choice].done.toLowerCase() : 'needs a decision'}\`}))}
                />
              </div>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.topWords)}>
                  <Heading level={2} xstyle={s.name}>
                    {shipment.what}
                  </Heading>
                  <p {...stylex.props(s.about)}>
                    {shipment.route}, picked up {shipment.day}
                  </p>
                </div>
                <SegmentedControl label="Probe" value={probe} onChange={value => setProbe(value as Probe)}>
                  <SegmentedControlItem value="product" label="Product" />
                  <SegmentedControlItem value="air" label="Air" />
                </SegmentedControl>
              </div>
              <dl {...stylex.props(s.facts)}>
                {[
                  ['Warmest', \`\${findings.peak.toFixed(1)} °C\`],
                  ['Coldest', \`\${degrees(findings.low)} °C\`],
                  ['Above 8 °C this trip', minutes(findings.warm)],
                  ['In the box', shipment.amount],
                ].map(([name, value]) => (
                  <div key={name} {...stylex.props(s.fact)}>
                    <dt {...stylex.props(s.factName)}>{name}</dt>
                    <dd {...stylex.props(s.factValue)}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div {...stylex.props(s.chartWrap)}>
                <RecordChart key={shipment.id} shipment={shipment} findings={findings} probe={probe} />
              </div>
              {!hasEnd && decision}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={356} padding={0} label="Decision">
              {decision}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};