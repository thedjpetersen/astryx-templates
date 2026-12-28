var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Spend Policies: move a line, see last month's purchases change sides.
 *
 * Frame: LayoutHeader 56 | LayoutPanel start 216 (four policies) |
 * LayoutContent (approval lines over a dot plot of June purchases, price caps,
 * receipts, blocked shops, publish bar) | LayoutPanel end 372 (try a purchase
 * and watch the route it takes).
 *
 * One function decides what happens to a purchase. The dots, the counts, the
 * publish bar and the try-out all call it, so what you test is what you ship.
 * The purchase you try is also drawn on the plot as a ring.
 *
 * Responsive contract:
 * - >=1180px: policies, builder and try-out side by side.
 * - 760-1179px: the try-out follows the builder in one scroll.
 * - <760px: policies become tabs, cap rows stack.
 *
 * Fixture policy: June 2026 purchases come from a fixed formula, no clocks,
 * no randomness, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {BanIcon, CheckIcon, LaptopIcon, MonitorIcon, PlaneIcon, UtensilsIcon, XIcon, type LucideIcon} from 'lucide-react';

// ============= POLICIES =============

type PolicyId = 'travel' | 'meals' | 'software' | 'equipment';

interface Cap {
  id: string;
  name: string;
  per: string;
  max: number;
  isHard: boolean;
}

interface Policy {
  id: PolicyId;
  name: string;
  /** Up to this, no one has to look. */
  auto: number;
  /** Above this, Finance looks too. */
  finance: number;
  receiptOver: number;
  needsReceipt: boolean;
  caps: Cap[];
  blocked: string[];
}

const ICON: Record<PolicyId, LucideIcon> = {travel: PlaneIcon, meals: UtensilsIcon, software: LaptopIcon, equipment: MonitorIcon};

const SHOPS: Record<PolicyId, string[]> = {
  travel: ['First class', 'Party buses', 'Resorts', 'Travel insurance'],
  meals: ['Bars', 'Liquor stores', 'Gift cards', 'Meal kits'],
  software: ['App stores', 'Games', 'Crypto', 'Streaming'],
  equipment: ['Resale sites', 'Phone cases', 'Gift cards', 'Game consoles'],
};

const START: Policy[] = [
  {id: 'travel', name: 'Travel', auto: 250, finance: 2000, receiptOver: 25, needsReceipt: true, caps: [{id: 'hotel', name: 'Hotel', per: 'a night', max: 275, isHard: false}, {id: 'flight', name: 'Flight', per: 'one way', max: 650, isHard: false}, {id: 'ride', name: 'Taxi or ride', per: 'a trip', max: 90, isHard: false}], blocked: ['First class', 'Party buses']},
  {id: 'meals', name: 'Meals', auto: 75, finance: 1000, receiptOver: 25, needsReceipt: true, caps: [{id: 'team', name: 'Team dinner', per: 'a person', max: 75, isHard: false}, {id: 'client', name: 'Client meal', per: 'a person', max: 120, isHard: false}, {id: 'solo', name: 'Meal on the road', per: 'a meal', max: 40, isHard: false}], blocked: ['Liquor stores', 'Gift cards']},
  {id: 'software', name: 'Software', auto: 50, finance: 1500, receiptOver: 100, needsReceipt: false, caps: [{id: 'tool', name: 'New tool', per: 'a month', max: 200, isHard: true}, {id: 'seat', name: 'Extra seat', per: 'a month', max: 45, isHard: false}], blocked: ['Games', 'Crypto', 'Streaming']},
  {id: 'equipment', name: 'Equipment', auto: 150, finance: 2500, receiptOver: 50, needsReceipt: true, caps: [{id: 'laptop', name: 'Laptop', per: 'each', max: 2600, isHard: true}, {id: 'monitor', name: 'Monitor', per: 'each', max: 600, isHard: false}, {id: 'chair', name: 'Chair', per: 'each', max: 450, isHard: false}], blocked: ['Resale sites', 'Gift cards']},
];

/** Center and spread of June purchases on the log scale, and how many. */
const JUNE: Record<PolicyId, [mid: number, spread: number, count: number]> = {travel: [2.32, 0.5, 74], meals: [1.78, 0.36, 88], software: [1.95, 0.52, 46], equipment: [2.4, 0.46, 38]};

// ============= DECIDING =============

type Outcome = 'auto' | 'manager' | 'finance' | 'declined';

interface Purchase {
  amount: number;
  capId: string;
  hasReceipt: boolean;
}

function outcomeOf(p: Policy, amount: number, cap?: Cap): Outcome {
  if (cap && cap.isHard && amount > cap.max) return 'declined';
  if (amount > p.finance) return 'finance';
  if (amount > p.auto || (cap && amount > cap.max)) return 'manager';
  return 'auto';
}

const usd = (n: number) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0});

// ============= LOG SCALE =============

const LOW = 1;
const HIGH = 4;
const place = (amount: number) => Math.min(1, Math.max(0, (Math.log10(Math.max(10, amount)) - LOW) / (HIGH - LOW)));

function amountAt(v: number): number {
  const raw = 10 ** (LOW + (v / 300) * (HIGH - LOW));
  const step = raw < 100 ? 5 : raw < 1000 ? 25 : 250;
  return Math.max(10, Math.round(raw / step) * step);
}
const slideOf = (amount: number) => Math.round(place(amount) * 300);

/** One key press can land on the same round number. Then move a full step instead. */
function nudge(current: number, v: number): number {
  const next = amountAt(v);
  const was = slideOf(current);
  if (next !== current || v === was) return next;
  let to = v;
  while (to > 0 && to < 300 && amountAt(to) === current) to += v > was ? 1 : -1;
  return amountAt(to);
}

const BINS = 46;

/** A fixed bell of purchases, stacked into columns. */
function dotsOf(id: PolicyId): {amount: number; bin: number; level: number}[] {
  const [mid, spread, count] = JUNE[id];
  const stacks = new Array<number>(BINS).fill(0);
  return Array.from({length: count}, (_, i) => {
    const u = ((i + 1) * 0.6180339887) % 1;
    const z = Math.log(Math.max(0.004, u) / Math.max(0.004, 1 - u)) / 1.7;
    const log = Math.min(3.96, Math.max(1.02, mid + z * spread));
    const bin = Math.min(BINS - 1, Math.floor(((log - LOW) / (HIGH - LOW)) * BINS));
    const amount = 10 ** (LOW + ((bin + 0.5) / BINS) * (HIGH - LOW));
    stacks[bin] += 1;
    return {amount, bin, level: stacks[bin] - 1};
  });
}

const DOTS: Record<PolicyId, ReturnType<typeof dotsOf>> = {travel: dotsOf('travel'), meals: dotsOf('meals'), software: dotsOf('software'), equipment: dotsOf('equipment')};

function countsOf(p: Policy): Record<Outcome, number> {
  const counts: Record<Outcome, number> = {auto: 0, manager: 0, finance: 0, declined: 0};
  for (const d of DOTS[p.id]) counts[outcomeOf(p, d.amount)] += 1;
  return counts;
}

function changesBetween(a: Policy, b: Policy): number {
  let n = 0;
  if (a.auto !== b.auto) n += 1;
  if (a.finance !== b.finance) n += 1;
  if (a.needsReceipt !== b.needsReceipt || a.receiptOver !== b.receiptOver) n += 1;
  if (a.blocked.join() !== b.blocked.join()) n += 1;
  return n + b.caps.filter((c, i) => c.max !== a.caps[i].max || c.isHard !== a.caps[i].isHard).length;
}

// ============= STYLES =============

const NARROW = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const INSET = 10;

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  // ---- policies ----
  list: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row'}, gap: {default: 2, [NARROW]: 4}, marginInline: {default: 0, [NARROW]: -4}, padding: {default: 12, [NARROW]: 0}, overflowX: {default: 'visible', [NARROW]: 'auto'}},
  policy: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 12, [NARROW]: 7},
    minHeight: {default: 44, [NARROW]: 36},
    paddingInline: 12,
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    fontSize: {default: 15, [NARROW]: 14},
    textAlign: 'start',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  policyIcon: {display: {default: 'grid', [NARROW]: 'none'}},
  policyOn: {backgroundColor: {default: 'var(--sp-tint)', [HOVER]: {default: 'var(--sp-tint)', ':hover': 'var(--sp-tint)'}}, color: 'var(--color-accent)', fontWeight: 600},
  dirty: {width: 8, height: 8, borderRadius: 4, marginInlineStart: 'auto', backgroundColor: 'var(--sp-manager)'},

  // ---- page ----
  frame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {maxWidth: 860, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '14px 32px'}, display: 'flex', flexDirection: 'column', gap: 32},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em'},
  say: {margin: 0, marginBlockStart: 8, fontSize: {default: 18, [NARROW]: 16}, lineHeight: 1.5, color: 'var(--color-text-secondary)', maxWidth: 640, textWrap: 'pretty', fontVariantNumeric: 'tabular-nums'},
  sayMoney: {color: 'var(--color-text-primary)', fontWeight: 600},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},

  // ---- plot ----
  board: {display: 'flex', flexDirection: 'column', gap: 0, paddingInline: {default: 20, [NARROW]: 10}, paddingBlock: 18, borderRadius: 18, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  zones: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginBlockEnd: 18, paddingInline: 4},
  zone: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 10, alignItems: 'baseline'},
  zoneCount: {fontFamily: 'var(--font-family-heading)', fontSize: 30, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  zoneName: {fontSize: 14, lineHeight: '18px', fontWeight: 500, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  plot: {position: 'relative', height: 156, '--sp-dot-gap': {default: '14px', [NARROW]: '8px'}},
  wash: {position: 'absolute', insetBlock: 0, transition: {default: 'left .12s, width .12s', [CALM]: 'none'}},
  washAuto: {backgroundColor: 'var(--sp-auto-wash)', borderRadius: '8px 0 0 8px'},
  washManager: {backgroundColor: 'var(--sp-manager-wash)'},
  washFinance: {backgroundColor: 'var(--sp-finance-wash)', borderRadius: '0 8px 8px 0'},
  dot: {position: 'absolute', width: {default: 12, [NARROW]: 6}, height: {default: 12, [NARROW]: 6}, borderRadius: 6, transform: 'translateX(-50%)', transition: {default: 'background-color .25s', [CALM]: 'none'}},
  dotAuto: {backgroundColor: 'var(--color-accent)'},
  dotManager: {backgroundColor: 'var(--sp-manager)'},
  dotFinance: {backgroundColor: 'var(--sp-finance)'},
  wall: {position: 'absolute', insetBlockStart: 0, insetBlockEnd: -8, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)'},
  wallTag: {position: 'absolute', insetBlockStart: -2, insetInlineStart: 6, paddingInline: 7, borderRadius: 6, fontSize: 13, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap', backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)', fontVariantNumeric: 'tabular-nums'},
  wallTagStart: {insetInlineStart: 'auto', insetInlineEnd: 6},
  ring: {position: 'absolute', insetBlockEnd: 6, width: 22, height: 22, boxSizing: 'border-box', borderRadius: 11, borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--color-text-primary)', transform: 'translateX(-50%)', transition: {default: 'left .15s', [CALM]: 'none'}},
  axis: {position: 'relative', height: 20, marginBlockStart: 2},
  axisTick: {position: 'absolute', transform: 'translateX(-50%)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  // ---- rules ----
  rules: {borderRadius: 18, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  rule: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 14, rowGap: 10, minHeight: 60, boxSizing: 'border-box', paddingInline: 20, paddingBlock: 12, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  ruleName: {fontSize: 15, lineHeight: '20px', fontWeight: 600, width: {default: 136, [NARROW]: '100%'}},
  ruleText: {fontSize: 14, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  block: {display: 'flex', flexDirection: 'column', gap: 12},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, paddingInline: 13, border: 'none', borderRadius: 17, font: 'inherit', fontSize: 14, color: 'var(--color-text-secondary)', backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  chipOn: {color: 'var(--sp-no)', fontWeight: 600, backgroundColor: 'var(--sp-no-wash)', boxShadow: 'none'},

  // ---- try it ----
  side: {display: 'flex', flexDirection: 'column', gap: 20, padding: 24},
  sideIn: {padding: 0, paddingBlockStart: 4},
  form: {display: 'flex', flexDirection: 'column', gap: 16},
  tryAmount: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 40, lineHeight: '46px', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  verdict: {display: 'flex', flexDirection: 'column', gap: 18, padding: 20, borderRadius: 18, transition: {default: 'background-color .25s', [CALM]: 'none'}},
  verdictText: {fontFamily: 'var(--font-family-heading)', fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em', textWrap: 'balance'},
  route: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column'},
  hop: {position: 'relative', display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 52},
  hopLine: {position: 'absolute', insetInlineStart: 15, insetBlockStart: 43, width: 2, height: 18, backgroundColor: 'currentColor', opacity: 0.35},
  hopDot: {width: 32, height: 32, borderRadius: 16, display: 'grid', placeItems: 'center', color: 'var(--sp-on)'},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  hopName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},

  bar: {display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  barText: {flex: 1, minWidth: 200, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
});

const ROOT = {
  '--color-accent': 'light-dark(#0A6787, #7CCBE8)',
  '--sp-on': 'light-dark(#FFFFFF, #0B1C24)',
  '--sp-tint': 'light-dark(#DCEEF5, #16303B)',
  '--sp-auto-wash': 'light-dark(#E3F1F7, #15282F)',
  '--sp-manager': 'light-dark(#C77A12, #EDB057)',
  '--sp-manager-text': 'light-dark(#8C5000, #EDB057)',
  '--sp-manager-wash': 'light-dark(#FBF0DC, #30271A)',
  '--sp-finance': 'light-dark(#7A4FB0, #BE9DEB)',
  '--sp-finance-wash': 'light-dark(#EFE8F8, #2A2238)',
  '--sp-no': 'light-dark(#A32638, #FF9DA6)',
  '--sp-no-wash': 'light-dark(#FBE4E7, #3B1E23)',
  height: '100dvh',
} as CSSProperties;

const TONE: Record<Outcome, {ink: string; wash: string; text: string}> = {
  auto: {ink: 'var(--color-accent)', wash: 'var(--sp-auto-wash)', text: 'var(--color-accent)'},
  manager: {ink: 'var(--sp-manager)', wash: 'var(--sp-manager-wash)', text: 'var(--sp-manager-text)'},
  finance: {ink: 'var(--sp-finance)', wash: 'var(--sp-finance-wash)', text: 'var(--sp-finance)'},
  declined: {ink: 'var(--sp-no)', wash: 'var(--sp-no-wash)', text: 'var(--sp-no)'},
};

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 10h14M7 18h14" stroke="var(--sp-on)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17.500" cy="10" r="3" fill="var(--sp-on)" />
      <circle cx="10.500" cy="18" r="3" fill="var(--sp-on)" />
    </svg>
  );
}

const at = (share: number) => \`calc(\${INSET}px + \${share} * (100% - \${INSET * 2}px))\`;

function ApprovalPlot({policy, trying, onChange}: {policy: Policy; trying: number; onChange: (patch: Partial<Policy>) => void}) {
  const counts = countsOf(policy);
  const a = place(policy.auto);
  const f = place(policy.finance);
  return (
    <div {...stylex.props(s.board)}>
      <div {...stylex.props(s.zones)}>
        <div {...stylex.props(s.zone)}><span {...stylex.props(s.zoneCount)} style={{color: TONE.auto.ink}}>{counts.auto}</span><span {...stylex.props(s.zoneName)}>pay themselves</span></div>
        <div {...stylex.props(s.zone)}><span {...stylex.props(s.zoneCount)} style={{color: TONE.manager.text}}>{counts.manager}</span><span {...stylex.props(s.zoneName)}>go to a manager</span></div>
        <div {...stylex.props(s.zone)}><span {...stylex.props(s.zoneCount)} style={{color: TONE.finance.ink}}>{counts.finance}</span><span {...stylex.props(s.zoneName)}>go to Finance too</span></div>
      </div>
      <div {...stylex.props(s.plot)} role="img" aria-label={\`\${DOTS[policy.id].length} purchases in June by size\`}>
        <span {...stylex.props(s.wash, s.washAuto)} style={{left: 0, width: at(a)}} />
        <span {...stylex.props(s.wash, s.washManager)} style={{left: at(a), width: \`calc(\${f - a} * (100% - \${INSET * 2}px))\`}} />
        <span {...stylex.props(s.wash, s.washFinance)} style={{left: at(f), right: 0}} />
        {DOTS[policy.id].map((d, i) => {
          const outcome = outcomeOf(policy, d.amount);
          return <span key={i} {...stylex.props(s.dot, outcome === 'auto' && s.dotAuto, outcome === 'manager' && s.dotManager, outcome === 'finance' && s.dotFinance)} style={{left: at(place(d.amount)), bottom: \`calc(8px + \${d.level} * var(--sp-dot-gap))\`}} />;
        })}
        <span {...stylex.props(s.ring)} style={{left: at(place(trying))}} />
        <span {...stylex.props(s.wall)} style={{left: at(a)}}><span {...stylex.props(s.wallTag, s.wallTagStart)}>{usd(policy.auto)}</span></span>
        <span {...stylex.props(s.wall)} style={{left: at(f)}}><span {...stylex.props(s.wallTag)}>{usd(policy.finance)}</span></span>
      </div>
      <Slider
        label="Approval lines"
        isLabelHidden
        min={0}
        max={300}
        step={1}
        minStepsBetweenThumbs={20}
        value={[slideOf(policy.auto), slideOf(policy.finance)]}
        valueDisplay="none"
        formatValue={v => usd(amountAt(v))}
        onChange={(v: [number, number]) => {
          const next: Partial<Policy> = {};
          if (v[0] !== slideOf(policy.auto)) next.auto = nudge(policy.auto, v[0]);
          if (v[1] !== slideOf(policy.finance)) next.finance = nudge(policy.finance, v[1]);
          onChange(next);
        }}
      />
      <div aria-hidden {...stylex.props(s.axis)}>
        {[20, 100, 1000, 5000].map(n => <span key={n} {...stylex.props(s.axisTick)} style={{left: at(place(n))}}>{usd(n)}</span>)}
      </div>
    </div>
  );
}

interface Hop {
  name: string;
  note: string;
  person?: string;
  tone: Outcome;
}

function TryIt({policy, purchase, onChange, isInline}: {policy: Policy; purchase: Purchase; onChange: (patch: Partial<Purchase>) => void; isInline: boolean}) {
  const cap = policy.caps.find(c => c.id === purchase.capId);
  const {amount, hasReceipt} = purchase;
  const shop = purchase.capId.startsWith('shop:') ? purchase.capId.slice(5) : '';
  const isBlockedShop = policy.blocked.includes(shop);
  const outcome = isBlockedShop ? 'declined' : outcomeOf(policy, amount, cap);
  const isOverCap = Boolean(cap && amount > cap.max);
  const lacksReceipt = policy.needsReceipt && amount > policy.receiptOver && !hasReceipt;
  const tone = TONE[outcome];

  const hops: Hop[] = [{name: 'Jo taps the card', note: \`\${cap ? cap.name : shop || 'Something else'}, \${usd(amount)}\`, tone: 'auto'}];
  if (outcome === 'declined') {
    hops.push({name: 'Card is declined', note: cap ? \`\${cap.name} stops at \${usd(cap.max)} \${cap.per}\` : \`\${shop} is on the never list\`, tone: 'declined'});
  } else {
    if (lacksReceipt) hops.push({name: 'Jo gets a text', note: \`Send a receipt, it’s over \${usd(policy.receiptOver)}\`, tone: 'manager'});
    if (outcome !== 'auto') hops.push({name: 'Maya approves', note: isOverCap && cap ? \`\${usd(amount - cap.max)} over the \${cap.name.toLowerCase()} cap\` : \`Over \${usd(policy.auto)}\`, person: 'Maya Ortiz', tone: 'manager'});
    if (outcome === 'finance') hops.push({name: 'Dana approves', note: \`Over \${usd(policy.finance)}\`, person: 'Dana Whitfield', tone: 'finance'});
    hops.push({name: 'Goes to the books', note: 'Coded and synced on its own', tone: 'auto'});
  }
  let verdict = 'Pays itself. No one has to look.';
  if (outcome === 'manager') verdict = 'Goes to Jo’s manager.';
  if (outcome === 'finance') verdict = 'Goes to the manager, then Finance.';
  if (outcome === 'declined') verdict = 'Declined at the register.';

  return (
    <div {...stylex.props(s.side, isInline && s.sideIn)}>
      <h2 {...stylex.props(s.h2)}>Try a purchase</h2>
      <div {...stylex.props(s.form)}>
        <Selector label="What Jo buys" value={purchase.capId} width="100%" options={[...policy.caps.map(c => ({value: c.id, label: \`\${c.name}, \${c.per}\`})), ...SHOPS[policy.id].map(name => ({value: \`shop:\${name}\`, label: name})), {value: 'other', label: 'Something else'}]} onChange={capId => onChange({capId})} />
        <div>
          <span {...stylex.props(s.big)}>{usd(amount)}</span>
          <Slider label="Amount" isLabelHidden min={0} max={300} step={1} value={slideOf(amount)} valueDisplay="none" formatValue={v => usd(amountAt(v))} onChange={(v: number) => onChange({amount: nudge(amount, v)})} />
        </div>
        <Switch label="Jo adds a receipt" labelPosition="start" labelSpacing="spread" width="100%" value={hasReceipt} onChange={v => onChange({hasReceipt: v})} />
      </div>
      <div aria-live="polite" {...stylex.props(s.verdict)} style={{backgroundColor: tone.wash}}>
        <span {...stylex.props(s.verdictText)} style={{color: tone.text}}>{verdict}</span>
        <ol {...stylex.props(s.route)}>
          {hops.map((h, i) => (
            <li key={h.name} {...stylex.props(s.hop)}>
              {h.person ? <Avatar name={h.person} size={32} /> : (
                <span {...stylex.props(s.hopDot)} style={{backgroundColor: TONE[h.tone].ink}}><Icon icon={h.tone === 'declined' ? XIcon : CheckIcon} size="sm" color="inherit" /></span>
              )}
              <span {...stylex.props(s.stack)}><span {...stylex.props(s.hopName)}>{h.name}</span><span {...stylex.props(s.quiet, s.num)}>{h.note}</span></span>
              {i < hops.length - 1 && <span {...stylex.props(s.hopLine)} />}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function SpendPolicies() {
  const hasTry = useMediaQuery('(min-width: 1180px)');
  const hasRail = useMediaQuery('(min-width: 760px)');
  const [live, setLive] = useState(START);
  const [drafts, setDrafts] = useState(START);
  const [selected, setSelected] = useState<PolicyId>('travel');
  const [published, setPublished] = useState<PolicyId | null>(null);
  const [purchase, setPurchase] = useState<Purchase>({amount: 325, capId: 'hotel', hasReceipt: false});

  const index = drafts.findIndex(p => p.id === selected);
  const policy = drafts[index];
  const current = live[index];
  const changed = changesBetween(current, policy);
  const before = countsOf(current);
  const after = countsOf(policy);
  const moved = after.auto - before.auto;

  const patch = (change: Partial<Policy>) => {
    setPublished(null);
    setDrafts(prev => prev.map(p => (p.id === selected ? {...p, ...change} : p)));
  };
  const patchCap = (id: string, change: Partial<Cap>) => patch({caps: policy.caps.map(c => (c.id === id ? {...c, ...change} : c))});
  const pick = (id: PolicyId) => {
    const to = drafts.find(p => p.id === id);
    setSelected(id);
    setPublished(null);
    if (to) setPurchase({amount: Math.round((to.caps[0].max * 1.2) / 5) * 5, capId: to.caps[0].id, hasReceipt: false});
  };

  const rail = (
    <nav aria-label="Policies" {...stylex.props(s.list)}>
      {drafts.map((p, i) => (
        <button key={p.id} type="button" aria-current={p.id === selected ? 'page' : undefined} onClick={() => pick(p.id)} {...stylex.props(s.policy, p.id === selected && s.policyOn)}>
          <span {...stylex.props(s.policyIcon)}><Icon icon={ICON[p.id]} size="sm" color="inherit" /></span>
          {p.name}
          {changesBetween(live[i], p) > 0 && <span role="img" aria-label="Not published" {...stylex.props(s.dirty)} />}
        </button>
      ))}
    </nav>
  );
  const tryIt = <TryIt policy={policy} purchase={purchase} onChange={change => setPurchase({...purchase, ...change})} isInline={!hasTry} />;

  let barText = 'Everything here is live.';
  if (published === selected) barText = \`\${policy.name} is live for all 140 people.\`;
  if (changed > 0) {
    barText = \`\${changed} \${changed === 1 ? 'change' : 'changes'} not published.\`;
    if (moved !== 0) barText += \` In June, \${Math.abs(moved)} \${moved > 0 ? 'more' : 'fewer'} purchases would have paid themselves.\`;
  }

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Spend policies</span>
            </div>
          </LayoutHeader>
        }
        start={hasRail ? <LayoutPanel width={216} padding={0} hasDivider label="Policies">{rail}</LayoutPanel> : undefined}
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div key={selected} {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.page)}>
                  {!hasRail && rail}
                  <div>
                    <h1 {...stylex.props(s.title)}>{policy.name}</h1>
                    <p {...stylex.props(s.say)}>
                      Up to <span {...stylex.props(s.sayMoney)}>{usd(policy.auto)}</span> pays itself. Up to <span {...stylex.props(s.sayMoney)}>{usd(policy.finance)}</span> goes to a manager. Anything bigger goes to Finance too.
                    </p>
                  </div>

                  <section {...stylex.props(s.block)}>
                    <h2 {...stylex.props(s.h2)}>June’s {DOTS[policy.id].length} purchases, by who approves</h2>
                    <ApprovalPlot policy={policy} trying={purchase.amount} onChange={patch} />
                  </section>

                  <section {...stylex.props(s.block)}>
                    <h2 {...stylex.props(s.h2)}>Price caps</h2>
                    <div {...stylex.props(s.rules)}>
                      {policy.caps.map(c => (
                        <div key={c.id} {...stylex.props(s.rule)}>
                          <span {...stylex.props(s.ruleName)}>{c.name}</span>
                          <NumberInput label={\`\${c.name} cap\`} isLabelHidden value={c.max} min={5} max={10000} step={5} units="USD" width={124} onChange={(max: number) => patchCap(c.id, {max})} />
                          <span {...stylex.props(s.ruleText)}>{c.per}</span>
                          <span {...stylex.props(s.gap)} />
                          <SegmentedControl label={\`Over the \${c.name.toLowerCase()} cap\`} size="sm" value={c.isHard ? 'decline' : 'ask'} onChange={v => patchCap(c.id, {isHard: v === 'decline'})}>
                            <SegmentedControlItem value="ask" label="Ask manager" />
                            <SegmentedControlItem value="decline" label="Decline" />
                          </SegmentedControl>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section {...stylex.props(s.block)}>
                    <h2 {...stylex.props(s.h2)}>Receipts</h2>
                    <div {...stylex.props(s.rules)}>
                      <div {...stylex.props(s.rule)}>
                        <span {...stylex.props(s.ruleName)}>Ask above</span>
                        <NumberInput label="Ask for a receipt above" isLabelHidden isDisabled={!policy.needsReceipt} value={policy.receiptOver} min={0} max={1000} step={5} units="USD" width={124} onChange={(receiptOver: number) => patch({receiptOver})} />
                        <span {...stylex.props(s.gap)} />
                        <Switch label="Ask for receipts" isLabelHidden value={policy.needsReceipt} onChange={needsReceipt => patch({needsReceipt})} />
                      </div>
                    </div>
                  </section>

                  <section {...stylex.props(s.block)}>
                    <h2 {...stylex.props(s.h2)}>Never allowed</h2>
                    <div {...stylex.props(s.chips)}>
                      {SHOPS[policy.id].map(shop => {
                        const isOn = policy.blocked.includes(shop);
                        return (
                          <button key={shop} type="button" aria-pressed={isOn} onClick={() => patch({blocked: SHOPS[policy.id].filter(x => (x === shop ? !isOn : policy.blocked.includes(x)))})} {...stylex.props(s.chip, isOn && s.chipOn)}>
                            {isOn && <Icon icon={BanIcon} size="sm" color="inherit" />}
                            {shop}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  {!hasTry && tryIt}
                </div>
              </div>
              <div {...stylex.props(s.bar)}>
                <span role="status" {...stylex.props(s.barText)}>{barText}</span>
                {changed > 0 && <Button label="Undo changes" variant="ghost" size="lg" onClick={() => setDrafts(prev => prev.map(p => (p.id === selected ? current : p)))} />}
                <Button
                  label="Publish"
                  variant="primary"
                  size="lg"
                  isDisabled={changed === 0}
                  onClick={() => {
                    setLive(prev => prev.map(p => (p.id === selected ? policy : p)));
                    setPublished(selected);
                  }}
                />
              </div>
            </div>
          </LayoutContent>
        }
        end={hasTry ? <LayoutPanel width={372} padding={0} hasDivider label="Try a purchase">{tryIt}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};