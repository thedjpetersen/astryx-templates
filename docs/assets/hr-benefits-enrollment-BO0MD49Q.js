var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Benefits Enrollment: an employee picks next year's plans and watches the
 * paycheck change.
 *
 * Frame: LayoutHeader 56 (mark, deadline) | LayoutContent, one step at a time
 * (household, medical, dental and vision, savings, review) with a step rail on
 * top and Back / Continue pinned below | LayoutPanel end 356 (the pay stub).
 *
 * The household sets the price tier, the tier sets every premium, and one pay
 * function turns all elections into the stub. The medical step also prices a
 * whole year: premiums plus the care costs of a light, typical or heavy year,
 * run through each plan's deductible, cost share and yearly cap.
 *
 * Responsive contract:
 * - >=1100px: step content with the pay stub panel.
 * - <1100px: the stub folds into the bottom bar and opens as a sheet.
 * - <720px: plan columns stack and every row carries its own label.
 *
 * Fixture policy: fixed 2026 plan year, no clocks, no randomness, no network.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {
  ArrowRightIcon,
  BabyIcon,
  CheckIcon,
  ChevronUpIcon,
  EyeIcon,
  HeartPulseIcon,
  PencilIcon,
  PiggyBankIcon,
  SmileIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react';

// ============= PLANS =============
// Prices are per paycheck, 24 paychecks a year, by who is covered.

const PAYCHECKS = 24;
const GROSS = 7600;

type Tier = 'self' | 'spouse' | 'kids' | 'family';
type Care = 'light' | 'typical' | 'heavy';
type MedicalId = 'ppo' | 'hmo' | 'saver';
type DentalId = 'plus' | 'basic' | 'none';
type VisionId = 'yes' | 'none';

const TIER_LABEL: Record<Tier, string> = {
  self: 'just you',
  spouse: 'you and Kofi',
  kids: 'you and Ama',
  family: 'all three of you',
};

interface MedicalPlan {
  id: MedicalId;
  name: string;
  pitch: string;
  price: Record<Tier, number>;
  /** One person, then two or more. */
  deductible: [number, number];
  cap: [number, number];
  /** What you pay of each bill after the deductible. */
  share: number;
  seed: [number, number];
  doctors: string;
  visit: string;
  specialist: string;
  emergency: string;
}

const MEDICAL: MedicalPlan[] = [
  {
    id: 'ppo', name: 'Meridian PPO', pitch: 'See anyone, no referrals',
    price: {self: 78, spouse: 168, kids: 142, family: 236},
    deductible: [500, 1000], cap: [2000, 4000], share: 0.15, seed: [0, 0],
    doctors: 'Any doctor in the US', visit: '$25', specialist: '$45', emergency: '$250',
  },
  {
    id: 'hmo', name: 'Cascade HMO', pitch: 'Flat fees, one main doctor',
    price: {self: 62, spouse: 134, kids: 112, family: 188},
    deductible: [0, 0], cap: [3250, 6500], share: 0.12, seed: [0, 0],
    doctors: 'Cascade network only', visit: '$15', specialist: '$35, with referral', emergency: '$150',
  },
  {
    id: 'saver', name: 'Meridian Saver', pitch: 'Low premium, comes with an HSA',
    price: {self: 30, spouse: 68, kids: 56, family: 96},
    deductible: [1800, 3600], cap: [5000, 10000], share: 0.2, seed: [600, 1200],
    doctors: 'Any doctor in the US', visit: '20% after deductible', specialist: '20% after deductible', emergency: '20% after deductible',
  },
];

const DENTAL: {id: DentalId; name: string; note: string; price: Record<Tier, number>}[] = [
  {id: 'plus', name: 'Brightside Plus', note: 'Cleanings free, crowns at 80%, $1,500 toward braces', price: {self: 9, spouse: 18, kids: 16, family: 25}},
  {id: 'basic', name: 'Brightside Basic', note: 'Cleanings free, fillings at 80%', price: {self: 4, spouse: 8, kids: 7, family: 12}},
  {id: 'none', name: 'No dental', note: 'You can add it again next July', price: {self: 0, spouse: 0, kids: 0, family: 0}},
];

const VISION: {id: VisionId; name: string; note: string; price: Record<Tier, number>}[] = [
  {id: 'yes', name: 'Lumen Vision', note: 'Yearly exam and $180 for frames or contacts', price: {self: 3, spouse: 6, kids: 5, family: 8}},
  {id: 'none', name: 'No vision', note: 'You can add it again next July', price: {self: 0, spouse: 0, kids: 0, family: 0}},
];

const CARE: Record<Care, {label: string; bills: number; extra: number}> = {
  light: {label: 'A few checkups', bills: 900, extra: 1.05},
  typical: {label: 'A normal year', bills: 6000, extra: 1.1},
  heavy: {label: 'Surgery or a baby', bills: 42000, extra: 0.45},
};

const HSA_LIMIT: [number, number] = [4400, 8750];
const FSA_LIMIT = 3400;

interface Choices {
  hasSpouse: boolean;
  hasChild: boolean;
  medical: MedicalId;
  dental: DentalId;
  vision: VisionId;
  /** Yearly dollars into the HSA (Saver) or FSA (everything else). */
  health: number;
  /** Percent of pay. */
  retire: number;
}

const THIS_YEAR: Choices = {hasSpouse: true, hasChild: false, medical: 'ppo', dental: 'plus', vision: 'yes', health: 0, retire: 5};
const START: Choices = {hasSpouse: true, hasChild: true, medical: 'hmo', dental: 'plus', vision: 'yes', health: 1200, retire: 6};

// ============= THE MATH =============

function tierOf(c: Choices): Tier {
  if (c.hasSpouse && c.hasChild) return 'family';
  if (c.hasSpouse) return 'spouse';
  return c.hasChild ? 'kids' : 'self';
}

function peopleOf(c: Choices): number {
  return 1 + (c.hasSpouse ? 1 : 0) + (c.hasChild ? 1 : 0);
}

function planOf(id: MedicalId): MedicalPlan {
  return MEDICAL.find(p => p.id === id) ?? MEDICAL[0];
}

function yearCost(plan: MedicalPlan, c: Choices, care: Care) {
  const people = peopleOf(c);
  const size = people > 1 ? 1 : 0;
  const {bills, extra} = CARE[care];
  const total = Math.round(bills * (1 + extra * (people - 1) * 0.5));
  const deductible = Math.min(total, plan.deductible[size]);
  const paid = Math.min(plan.cap[size], deductible + plan.share * (total - deductible));
  const premium = plan.price[tierOf(c)] * PAYCHECKS;
  const care$ = Math.max(0, Math.round(paid) - plan.seed[size]);
  return {premium, care: care$, total: premium + care$};
}

function yearCosts(c: Choices, care: Care) {
  return MEDICAL.map(p => yearCost(p, c, care));
}

type LineId = 'medical' | 'dental' | 'vision' | 'health' | 'retire' | 'tax';

function payOf(c: Choices): {lines: Record<LineId, number>; home: number} {
  const tier = tierOf(c);
  const medical = planOf(c.medical).price[tier];
  const dental = DENTAL.find(d => d.id === c.dental)?.price[tier] ?? 0;
  const vision = VISION.find(v => v.id === c.vision)?.price[tier] ?? 0;
  const health = c.health / PAYCHECKS;
  const retire = (GROSS * c.retire) / 100;
  const beforeTax = medical + dental + vision + health;
  const tax = (GROSS - beforeTax - retire) * 0.235 + (GROSS - beforeTax) * 0.0765;
  const lines = {medical, dental, vision, health, retire, tax};
  return {lines, home: GROSS - beforeTax - retire - tax};
}

const usd = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;
const signed = (n: number) => \`\${n < 0 ? '−' : '+'}\${usd(Math.abs(n))}\`;

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  gap: {flex: 1},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},

  frame: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {
    maxWidth: 980,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '24px 40px', [NARROW]: '16px 28px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },

  // ---- steps ----
  steps: {display: 'flex', gap: {default: 10, [NARROW]: 6}, margin: 0, padding: 0, listStyle: 'none'},
  step: {flex: 1, minWidth: 0},
  stepBtn: {
    display: 'block',
    width: '100%',
    padding: 0,
    paddingBlockEnd: 4,
    border: 'none',
    background: 'none',
    font: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    color: 'var(--color-text-secondary)',
    cursor: {default: 'pointer', ':disabled': 'default'},
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  stepNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  stepBar: {display: 'block', height: 4, borderRadius: 2, marginBlockEnd: 8, backgroundColor: 'var(--color-border-emphasized)', transition: {default: 'background-color .25s', [CALM]: 'none'}},
  stepBarOn: {backgroundColor: 'var(--be-brand)'},
  stepText: {display: {default: 'flex', [NARROW]: 'none'}, alignItems: 'center', gap: 5, whiteSpace: 'nowrap'},

  stepSmall: {display: {default: 'none', [NARROW]: 'block'}, marginBlockEnd: -12},

  intro: {display: 'flex', flexDirection: 'column', gap: 4},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 30, [NARROW]: 26}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  lead: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', maxWidth: 620},
  ask: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8},
  askText: {fontSize: 14, fontWeight: 500},

  // ---- plan comparison ----
  compare: {
    display: 'grid',
    gridTemplateColumns: {default: '132px repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'auto auto auto repeat(6, auto) auto', [NARROW]: 'none'},
    columnGap: 10,
    rowGap: {default: 0, [NARROW]: 12},
  },
  col: {
    display: 'grid',
    gridRow: {default: '1 / -1', [NARROW]: 'auto'},
    gridTemplateRows: {default: 'subgrid', [NARROW]: 'none'},
  },
  names: {display: {default: 'grid', [NARROW]: 'none'}},
  nameCell: {display: 'flex', alignItems: 'center', minHeight: 44, fontSize: 13, color: 'var(--color-text-secondary)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  nameTop: {gridRow: '1 / span 2'},
  nameYear: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', paddingBlock: 10, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  plan: {
    position: 'relative',
    padding: 0,
    margin: 0,
    border: 'none',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 16,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'inset 0 0 0 1px var(--color-border)', [HOVER]: {default: 'inset 0 0 0 1px var(--color-border)', ':hover': 'inset 0 0 0 1px var(--color-border-emphasized)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transition: {default: 'box-shadow .15s', [CALM]: 'none'},
  },
  planOn: {boxShadow: {default: 'inset 0 0 0 2px var(--be-brand)', [HOVER]: {default: 'inset 0 0 0 2px var(--be-brand)', ':hover': 'inset 0 0 0 2px var(--be-brand)'}}},
  planTop: {display: 'flex', flexDirection: 'column', paddingInline: 16, paddingBlockStart: 16},
  planName: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 16, lineHeight: '22px', fontWeight: 600},
  planPrice: {display: 'flex', alignItems: 'baseline', gap: 6, paddingInline: 16, paddingBlockStart: 12},
  price: {fontFamily: 'var(--font-family-heading)', fontSize: 34, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  year: {display: 'flex', flexDirection: 'column', gap: 6, paddingInline: 16, paddingBlock: 14},
  yearRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, fontSize: 13, lineHeight: '18px', flexWrap: 'wrap'},
  yearTotal: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  best: {color: 'var(--be-brand-text)', fontWeight: 600},
  track: {display: 'flex', gap: 2, height: 10},
  seg: {display: 'block', borderRadius: 3, transition: {default: 'width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  segPremium: {backgroundColor: 'var(--be-brand)'},
  segCare: {backgroundColor: 'var(--be-care)'},
  cell: {display: 'flex', alignItems: 'center', justifyContent: {default: 'flex-start', [NARROW]: 'space-between'}, gap: 12, minHeight: {default: 44, [NARROW]: 36}, marginInline: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 14, lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},
  cellLabel: {display: {default: 'none', [NARROW]: 'inline'}, fontSize: 13, color: 'var(--color-text-secondary)'},
  planEnd: {padding: 16, paddingBlockStart: 8},
  pick: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, borderRadius: 18, fontSize: 14, fontWeight: 600, backgroundColor: 'var(--color-neutral)'},
  pickOn: {backgroundColor: 'var(--be-brand)', color: 'var(--be-on-brand)'},
  legend: {display: 'flex', alignItems: 'center', gap: 6},
  dot: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},

  // ---- option rows ----
  group: {display: 'flex', flexDirection: 'column', gap: 10},
  groupHead: {display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  options: {borderRadius: 16, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 16,
    paddingBlock: 14,
    border: 'none',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  radio: {width: 20, height: 20, flexShrink: 0, borderRadius: 10, boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)', display: 'grid', placeItems: 'center'},
  radioOn: {backgroundColor: 'var(--be-brand)', color: 'var(--be-on-brand)', boxShadow: 'none'},
  optText: {flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'},
  optName: {fontSize: 15, lineHeight: '22px', fontWeight: 600},
  optPrice: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  person: {display: 'flex', alignItems: 'center', gap: 14, paddingInline: 16, paddingBlock: 14, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  face: {width: 40, height: 40, borderRadius: 20, display: 'grid', placeItems: 'center', flexShrink: 0, backgroundColor: 'var(--be-tint)', color: 'var(--be-brand-text)'},

  // ---- savings ----
  save: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', display: 'flex', flexDirection: 'column', gap: 14},
  saveTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16},
  saveBig: {fontFamily: 'var(--font-family-heading)', fontSize: 28, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  match: {display: 'grid', gridTemplateColumns: 'repeat(13, 1fr)', gap: 3},
  matchCell: {height: 22, borderRadius: 4, backgroundColor: 'var(--color-overlay-pressed)'},
  matchYou: {backgroundColor: 'var(--be-brand)'},
  matchBoth: {backgroundColor: 'var(--be-brand)', boxShadow: 'inset 0 -8px 0 var(--be-care)'},
  matchMiss: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--be-care)'},

  // ---- review ----
  reviewRow: {display: 'flex', alignItems: 'center', gap: 14, paddingInline: 16, paddingBlock: 12, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  done: {display: 'flex', alignItems: 'center', gap: 16, padding: 20, borderRadius: 16, backgroundColor: 'var(--be-tint)'},
  doneIcon: {width: 44, height: 44, flexShrink: 0, borderRadius: 22, display: 'grid', placeItems: 'center', backgroundColor: 'var(--be-brand)', color: 'var(--be-on-brand)'},

  // ---- bottom bar ----
  bar: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  barPay: {display: 'flex', flexDirection: 'column', padding: 0, border: 'none', background: 'none', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 4},
  barHome: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 18, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- pay stub ----
  stub: {display: 'flex', flexDirection: 'column', gap: 18, padding: 24},
  stubSheet: {paddingBlockStart: 8},
  home: {fontFamily: 'var(--font-family-heading)', fontSize: 46, lineHeight: '52px', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  ribbon: {display: 'flex', gap: 2, height: 28},
  lines: {margin: 0, display: 'flex', flexDirection: 'column'},
  line: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) 62px 56px', alignItems: 'center', columnGap: 10, minHeight: 34, fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  lineEnd: {textAlign: 'end', margin: 0},
  lineTotal: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginBlockStart: 6, paddingBlockStart: 6, fontWeight: 600},
  down: {color: 'var(--be-brand-text)'},
  note: {margin: 0, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

const ROOT = {
  '--be-brand': 'light-dark(#0b7a5b, #3ecf9f)',
  '--be-on-brand': 'light-dark(#ffffff, #06281d)',
  '--be-brand-text': 'light-dark(#08634a, #63ddb3)',
  '--be-care': 'light-dark(#a5dcc6, #1f6a51)',
  '--be-tint': 'light-dark(#dcf3e9, #173a2e)',
  '--be-save': 'light-dark(#2f6fd0, #7eb0f7)',
  '--be-later': 'light-dark(#c9821a, #edb45a)',
  '--be-tax': 'light-dark(#b4bfca, #5c626c)',
  height: '100dvh',
} as CSSProperties;

const LINE_COLOR: Record<LineId | 'home', string> = {
  home: 'var(--be-brand)',
  medical: 'var(--be-save)',
  dental: 'var(--be-save)',
  vision: 'var(--be-save)',
  health: 'var(--be-later)',
  retire: 'var(--be-later)',
  tax: 'var(--be-tax)',
};

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--be-brand)" />
      <path d="M14 21.5c-4.6-3-7.2-5.7-7.2-8.9a3.8 3.8 0 0 1 7.2-1.7 3.8 3.8 0 0 1 7.2 1.7c0 3.2-2.6 5.9-7.2 8.9Z" fill="var(--be-on-brand)" />
      <path d="M8.5 14.2h3l1.5-2.7 2.2 4.6 1.4-1.9h3" fill="none" stroke="var(--be-brand)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const STEPS = ['Household', 'Medical', 'Dental and vision', 'Savings', 'Review'];

function StepRail({step, reached, onStep}: {step: number; reached: number; onStep: (i: number) => void}) {
  return (
    <ol {...stylex.props(s.steps)} aria-label="Enrollment steps">
      {STEPS.map((label, i) => (
        <li key={label} {...stylex.props(s.step)}>
          <button
            type="button"
            disabled={i > reached}
            aria-label={\`Step \${i + 1}, \${label}\`}
            aria-current={i === step ? 'step' : undefined}
            onClick={() => onStep(i)}
            {...stylex.props(s.stepBtn, i === step && s.stepNow)}>
            <span {...stylex.props(s.stepBar, i <= step && s.stepBarOn)} />
            <span {...stylex.props(s.stepText)}>
              {i < step && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
              {label}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Option({name, note, price, isOn, onPick}: {name: string; note: string; price: string; isOn: boolean; onPick: () => void}) {
  return (
    <button type="button" role="radio" aria-checked={isOn} onClick={onPick} {...stylex.props(s.option)}>
      <span {...stylex.props(s.radio, isOn && s.radioOn)}>{isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>
      <span {...stylex.props(s.optText)}>
        <span {...stylex.props(s.optName)}>{name}</span>
        <span {...stylex.props(s.quiet)}>{note}</span>
      </span>
      <span {...stylex.props(s.optPrice)}>{price}</span>
    </button>
  );
}

const ROWS: {label: string; value: (p: MedicalPlan, size: 0 | 1) => string}[] = [
  {label: 'Deductible', value: (p, z) => (p.deductible[z] === 0 ? 'None' : usd(p.deductible[z]))},
  {label: 'Most you’d pay', value: (p, z) => \`\${usd(p.cap[z])} a year\`},
  {label: 'Doctors', value: p => p.doctors},
  {label: 'Regular visit', value: p => p.visit},
  {label: 'Specialist', value: p => p.specialist},
  {label: 'Emergency room', value: p => p.emergency},
];

function PlanCompare({choices, care, onPick}: {choices: Choices; care: Care; onPick: (id: MedicalId) => void}) {
  const tier = tierOf(choices);
  const size = peopleOf(choices) > 1 ? 1 : 0;
  const costs = yearCosts(choices, care);
  const most = Math.max(...costs.map(c => c.total));
  const least = Math.min(...costs.map(c => c.total));
  return (
    <div role="radiogroup" aria-label="Medical plan" {...stylex.props(s.compare)}>
      <div aria-hidden {...stylex.props(s.col, s.names)}>
        <div {...stylex.props(s.nameTop)} />
        <div {...stylex.props(s.nameYear)}>
          <span>Your whole year</span>
        </div>
        {ROWS.map(r => <div key={r.label} {...stylex.props(s.nameCell)}>{r.label}</div>)}
        <div />
      </div>
      {MEDICAL.map((plan, i) => {
        const isOn = choices.medical === plan.id;
        const cost = costs[i];
        const isBest = cost.total === least;
        return (
          <button key={plan.id} type="button" role="radio" aria-checked={isOn} onClick={() => onPick(plan.id)} {...stylex.props(s.col, s.plan, isOn && s.planOn)}>
            <span {...stylex.props(s.planTop)}>
              <span {...stylex.props(s.planName)}>{plan.name}</span>
              <span {...stylex.props(s.quiet)}>{plan.pitch}</span>
            </span>
            <span {...stylex.props(s.planPrice)}>
              <span {...stylex.props(s.price)}>{usd(plan.price[tier])}</span>
              <span {...stylex.props(s.quiet)}>a paycheck</span>
            </span>
            <span {...stylex.props(s.year)}>
              <span {...stylex.props(s.track)}>
                <span {...stylex.props(s.seg, s.segPremium)} style={{width: \`\${(cost.premium / most) * 100}%\`}} />
                <span {...stylex.props(s.seg, s.segCare)} style={{width: \`\${(cost.care / most) * 100}%\`}} />
              </span>
              <span {...stylex.props(s.yearRow)}>
                <span {...stylex.props(s.yearTotal)}>{usd(cost.total)} a year</span>
                <span {...stylex.props(s.quiet, isBest && s.best)}>
                  {isBest ? 'Lowest' : \`\${usd(cost.total - least)} more\`}
                </span>
              </span>
            </span>
            {ROWS.map(r => (
              <span key={r.label} {...stylex.props(s.cell)}>
                <span {...stylex.props(s.cellLabel)}>{r.label}</span>
                <span>{r.value(plan, size)}</span>
              </span>
            ))}
            <span {...stylex.props(s.planEnd)}>
              <span {...stylex.props(s.pick, isOn && s.pickOn)}>
                {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                {isOn ? 'Your pick' : 'Choose'}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PayStub({choices, isSheet}: {choices: Choices; isSheet?: boolean}) {
  const now = payOf(choices);
  const before = payOf(THIS_YEAR);
  const diff = Math.round(now.home) - Math.round(before.home);
  const isSaver = choices.medical === 'saver';
  const rows: {id: LineId; label: string}[] = [
    {id: 'medical', label: 'Medical'},
    {id: 'dental', label: 'Dental'},
    {id: 'vision', label: 'Vision'},
    {id: 'health', label: isSaver ? 'HSA' : 'FSA'},
    {id: 'retire', label: '401(k)'},
    {id: 'tax', label: 'Taxes'},
  ];
  const share = (n: number) => ({width: \`\${(n / GROSS) * 100}%\`});
  const {medical, dental, vision, health, retire, tax} = now.lines;
  return (
    <div {...stylex.props(s.stub, isSheet && s.stubSheet)}>
      <div>
        <div {...stylex.props(s.quiet)}>Take home, from August 15</div>
        <div {...stylex.props(s.home)} aria-live="polite">{usd(now.home)}</div>
        <div {...stylex.props(s.quiet)}>
          {diff === 0 ? 'Same as your paycheck now' : \`\${usd(Math.abs(diff))} \${diff < 0 ? 'less' : 'more'} than your paycheck now\`}
        </div>
      </div>
      <div {...stylex.props(s.ribbon)} role="img" aria-label={\`Of \${usd(GROSS)}, you take home \${usd(now.home)}\`}>
        <span {...stylex.props(s.seg)} style={{...share(now.home), backgroundColor: LINE_COLOR.home}} />
        <span {...stylex.props(s.seg)} style={{...share(medical + dental + vision), backgroundColor: LINE_COLOR.medical}} />
        <span {...stylex.props(s.seg)} style={{...share(health + retire), backgroundColor: LINE_COLOR.retire}} />
        <span {...stylex.props(s.seg)} style={{...share(tax), backgroundColor: LINE_COLOR.tax}} />
      </div>
      <dl {...stylex.props(s.lines)}>
        <div {...stylex.props(s.line)}>
          <span />
          <dt>Gross pay</dt>
          <dd {...stylex.props(s.lineEnd)}>{usd(GROSS)}</dd>
          <span {...stylex.props(s.lineEnd, s.quiet)}>vs now</span>
        </div>
        {rows.map(r => {
          const change = Math.round(now.lines[r.id]) - Math.round(before.lines[r.id]);
          return (
            <div key={r.id} {...stylex.props(s.line)}>
              <span {...stylex.props(s.dot)} style={{backgroundColor: LINE_COLOR[r.id]}} />
              <dt>{r.label}</dt>
              <dd {...stylex.props(s.lineEnd)}>{now.lines[r.id] === 0 ? '$0' : \`−\${usd(now.lines[r.id])}\`}</dd>
              <span {...stylex.props(s.lineEnd, s.quiet, change < 0 && s.down)}>{change === 0 ? '' : signed(change)}</span>
            </div>
          );
        })}
        <div {...stylex.props(s.line, s.lineTotal)}>
          <span {...stylex.props(s.dot)} style={{backgroundColor: LINE_COLOR.home}} />
          <dt>Take home</dt>
          <dd {...stylex.props(s.lineEnd)}>{usd(now.home)}</dd>
          <span {...stylex.props(s.lineEnd, s.quiet)}>{diff === 0 ? '' : signed(diff)}</span>
        </div>
      </dl>
      <p {...stylex.props(s.note)}>
        Kestrel also puts in {usd((GROSS * Math.min(4, choices.retire)) / 100)} a paycheck for your retirement
        {isSaver ? \` and \${usd(planOf('saver').seed[peopleOf(choices) > 1 ? 1 : 0])} a year for your HSA.\` : '.'}
      </p>
    </div>
  );
}

function RetireGrid({percent}: {percent: number}) {
  return (
    <div {...stylex.props(s.match)} role="img" aria-label={\`You save \${percent} percent. Kestrel matches the first 4 percent.\`}>
      {Array.from({length: 13}, (_, i) => {
        const isYou = i < percent;
        const isMatched = i < 4;
        return <span key={i} {...stylex.props(s.matchCell, isYou && s.matchYou, isYou && isMatched && s.matchBoth, !isYou && isMatched && s.matchMiss)} />;
      })}
    </div>
  );
}

// ============= PAGE =============

export default function BenefitsEnrollment() {
  const hasPanel = useMediaQuery('(min-width: 1100px)');
  const [step, setStep] = useState(1);
  const [reached, setReached] = useState(1);
  const [care, setCare] = useState<Care>('typical');
  const [choices, setChoices] = useState<Choices>(START);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isStubOpen, setIsStubOpen] = useState(false);

  const tier = tierOf(choices);
  const size = peopleOf(choices) > 1 ? 1 : 0;
  const pay = useMemo(() => payOf(choices), [choices]);
  const isSaver = choices.medical === 'saver';
  const healthMax = isSaver ? HSA_LIMIT[size] - planOf('saver').seed[size] : FSA_LIMIT;

  const change = (patch: Partial<Choices>) => {
    setIsSubmitted(false);
    setChoices(prev => {
      const next = {...prev, ...patch};
      const z = peopleOf(next) > 1 ? 1 : 0;
      const max = next.medical === 'saver' ? HSA_LIMIT[z] - planOf('saver').seed[z] : FSA_LIMIT;
      return {...next, health: Math.min(next.health, Math.floor(max / 50) * 50)};
    });
  };
  const go = (to: number) => {
    setStep(to);
    setReached(r => Math.max(r, to));
  };

  const dental = DENTAL.find(d => d.id === choices.dental) ?? DENTAL[0];
  const vision = VISION.find(v => v.id === choices.vision) ?? VISION[0];
  const perCheck = (n: number) => (n === 0 ? '$0' : \`\${usd(n)} a paycheck\`);

  const summary: {label: string; value: string; price: string; step: number}[] = [
    {label: 'Covered', value: ['You', choices.hasSpouse && 'Kofi', choices.hasChild && 'Ama'].filter(Boolean).join(', '), price: '', step: 0},
    {label: 'Medical', value: planOf(choices.medical).name, price: perCheck(planOf(choices.medical).price[tier]), step: 1},
    {label: 'Dental', value: dental.name, price: perCheck(dental.price[tier]), step: 2},
    {label: 'Vision', value: vision.name, price: perCheck(vision.price[tier]), step: 2},
    {label: isSaver ? 'HSA' : 'FSA', value: \`\${usd(choices.health)} a year\`, price: perCheck(choices.health / PAYCHECKS), step: 3},
    {label: '401(k)', value: \`\${choices.retire}% of pay\`, price: perCheck((GROSS * choices.retire) / 100), step: 3},
  ];

  let body: ReactNode;
  if (step === 0) {
    body = (
      <>
        <div {...stylex.props(s.intro)}>
          <h1 {...stylex.props(s.title)}>Who are you covering?</h1>
          <p {...stylex.props(s.lead)}>Congratulations on Ama. Because she was born July 1, you can add her to every plan from the day of her birth.</p>
        </div>
        <div {...stylex.props(s.options)}>
          <div {...stylex.props(s.person)}>
            <span {...stylex.props(s.face)}><Icon icon={UserIcon} color="inherit" /></span>
            <span {...stylex.props(s.optText)}><span {...stylex.props(s.optName)}>Nadia Osei</span><span {...stylex.props(s.quiet)}>You</span></span>
            <span {...stylex.props(s.quiet)}>Always covered</span>
          </div>
          <div {...stylex.props(s.person)}>
            <span {...stylex.props(s.face)}><Icon icon={UsersIcon} color="inherit" /></span>
            <span {...stylex.props(s.optText)}><span {...stylex.props(s.optName)}>Kofi Osei</span><span {...stylex.props(s.quiet)}>Spouse, born 1991</span></span>
            <CheckboxInput label="Cover Kofi" isLabelHidden value={choices.hasSpouse} onChange={v => change({hasSpouse: v})} />
          </div>
          <div {...stylex.props(s.person)}>
            <span {...stylex.props(s.face)}><Icon icon={BabyIcon} color="inherit" /></span>
            <span {...stylex.props(s.optText)}><span {...stylex.props(s.optName)}>Ama Osei</span><span {...stylex.props(s.quiet)}>Daughter, born July 1. Birth certificate received</span></span>
            <CheckboxInput label="Cover Ama" isLabelHidden value={choices.hasChild} onChange={v => change({hasChild: v})} />
          </div>
        </div>
      </>
    );
  } else if (step === 1) {
    body = (
      <>
        <div {...stylex.props(s.intro)}>
          <h1 {...stylex.props(s.title)}>Pick your medical plan</h1>
          <p {...stylex.props(s.lead)}>Prices cover {TIER_LABEL[tier]}.</p>
        </div>
        <div {...stylex.props(s.ask)}>
          <span {...stylex.props(s.askText)}>What kind of year do you expect?</span>
          <SegmentedControl label="Expected care" value={care} onChange={v => setCare(v as Care)}>
            <SegmentedControlItem value="light" label="Checkups" />
            <SegmentedControlItem value="typical" label="Normal" />
            <SegmentedControlItem value="heavy" label="Surgery" />
          </SegmentedControl>
          <span {...stylex.props(s.gap, s.wide)} />
          <span {...stylex.props(s.quiet, s.legend)}>
            <span {...stylex.props(s.dot, s.segPremium)} />Paychecks
            <span {...stylex.props(s.dot, s.segCare)} style={{marginInlineStart: 10}} />Care bills
          </span>
        </div>
        <PlanCompare choices={choices} care={care} onPick={medical => change({medical})} />
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <div {...stylex.props(s.intro)}>
          <h1 {...stylex.props(s.title)}>Teeth and eyes</h1>
          <p {...stylex.props(s.lead)}>Prices are per paycheck and cover {TIER_LABEL[tier]}.</p>
        </div>
        <section {...stylex.props(s.group)}>
          <h2 {...stylex.props(s.groupHead)}><Icon icon={SmileIcon} size="sm" />Dental</h2>
          <div role="radiogroup" aria-label="Dental plan" {...stylex.props(s.options)}>
            {DENTAL.map(d => <Option key={d.id} name={d.name} note={d.note} price={usd(d.price[tier])} isOn={choices.dental === d.id} onPick={() => change({dental: d.id})} />)}
          </div>
        </section>
        <section {...stylex.props(s.group)}>
          <h2 {...stylex.props(s.groupHead)}><Icon icon={EyeIcon} size="sm" />Vision</h2>
          <div role="radiogroup" aria-label="Vision plan" {...stylex.props(s.options)}>
            {VISION.map(v => <Option key={v.id} name={v.name} note={v.note} price={usd(v.price[tier])} isOn={choices.vision === v.id} onPick={() => change({vision: v.id})} />)}
          </div>
        </section>
      </>
    );
  } else if (step === 3) {
    body = (
      <>
        <div {...stylex.props(s.intro)}>
          <h1 {...stylex.props(s.title)}>Set money aside before tax</h1>
          <p {...stylex.props(s.lead)}>Both come out before income tax, so your paycheck drops by less than you save.</p>
        </div>
        <section {...stylex.props(s.save)}>
          <div {...stylex.props(s.saveTop)}>
            <div>
              <h2 {...stylex.props(s.groupHead)}><Icon icon={HeartPulseIcon} size="sm" />{isSaver ? 'Health savings account' : 'Flexible spending account'}</h2>
              <p {...stylex.props(s.note)}>{isSaver ? 'Yours to keep, even if you leave. It rolls over every year.' : 'For copays, glasses and prescriptions. Use it by July 31, 2027.'}</p>
            </div>
            <div {...stylex.props(s.saveBig)}>{usd(choices.health)}</div>
          </div>
          <Slider label="Yearly amount" isLabelHidden min={0} max={Math.floor(healthMax / 50) * 50} step={50} value={choices.health} valueDisplay="none" formatValue={usd} onChange={(health: number) => change({health})} />
          <div {...stylex.props(s.yearRow)}>
            <span {...stylex.props(s.quiet, s.num)}>{perCheck(choices.health / PAYCHECKS)}</span>
            <span {...stylex.props(s.quiet, s.num)}>Limit {usd(healthMax)}</span>
          </div>
        </section>
        <section {...stylex.props(s.save)}>
          <div {...stylex.props(s.saveTop)}>
            <div>
              <h2 {...stylex.props(s.groupHead)}><Icon icon={PiggyBankIcon} size="sm" />401(k)</h2>
              <p {...stylex.props(s.note)}>
                {choices.retire < 4
                  ? \`Kestrel matches up to 4%. You are leaving \${usd(((4 - choices.retire) / 100) * GROSS * PAYCHECKS)} a year behind.\`
                  : \`You get the full match, \${usd(0.04 * GROSS * PAYCHECKS)} a year.\`}
              </p>
            </div>
            <div {...stylex.props(s.saveBig)}>{choices.retire}%</div>
          </div>
          <RetireGrid percent={choices.retire} />
          <Slider label="Percent of pay" isLabelHidden min={0} max={13} step={1} value={choices.retire} valueDisplay="none" formatValue={v => \`\${v}%\`} onChange={(retire: number) => change({retire: retire})} />
          <div {...stylex.props(s.yearRow)}>
            <span {...stylex.props(s.quiet, s.num)}>{perCheck((GROSS * choices.retire) / 100)}</span>
            <span {...stylex.props(s.quiet, s.num)}>{choices.retire === 13 ? 'As much as the yearly limit allows' : \`\${usd((GROSS * choices.retire * PAYCHECKS) / 100)} a year from you\`}</span>
          </div>
        </section>
      </>
    );
  } else {
    body = (
      <>
        <div {...stylex.props(s.intro)}>
          <h1 {...stylex.props(s.title)}>{isSubmitted ? 'You’re enrolled' : 'Check everything once'}</h1>
          <p {...stylex.props(s.lead)}>{isSubmitted ? 'Change your mind any time before July 15 at 11:59 PM.' : 'Coverage starts August 1. After July 15 you can only change it if your family or job changes.'}</p>
        </div>
        {isSubmitted && (
          <div {...stylex.props(s.done)} role="status">
            <span {...stylex.props(s.doneIcon)}><Icon icon={CheckIcon} color="inherit" /></span>
            <div>
              <div {...stylex.props(s.optName)}>Your elections are in</div>
              <div {...stylex.props(s.quiet)}>Insurance cards arrive in the mail before August 1.</div>
            </div>
          </div>
        )}
        <div {...stylex.props(s.options)}>
          {summary.map(r => (
            <div key={r.label} {...stylex.props(s.reviewRow)}>
              <span {...stylex.props(s.optText)}><span {...stylex.props(s.quiet)}>{r.label}</span><span {...stylex.props(s.optName)}>{r.value}</span></span>
              <span {...stylex.props(s.quiet, s.num)}>{r.price}</span>
              <Button label={\`Change \${r.label}\`} isIconOnly variant="ghost" size="sm" icon={<Icon icon={PencilIcon} size="sm" />} onClick={() => go(r.step)} />
            </div>
          ))}
        </div>
      </>
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Kestrel Benefits</span>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.quiet)}>12 days left<span {...stylex.props(s.wide)}>, closes July 15</span></span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div key={step} {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.page)}>
                  <StepRail step={step} reached={reached} onStep={go} />
                  <div {...stylex.props(s.quiet, s.stepSmall)}>Step {step + 1} of {STEPS.length}, {STEPS[step].toLowerCase()}</div>
                  {body}
                </div>
              </div>
              <div {...stylex.props(s.bar)}>
                {!hasPanel && (
                  <button type="button" aria-label="Show your paycheck" onClick={() => setIsStubOpen(true)} {...stylex.props(s.barPay)}>
                    <span {...stylex.props(s.quiet)}>Take home</span>
                    <span {...stylex.props(s.barHome)}>{usd(pay.home)}<Icon icon={ChevronUpIcon} size="sm" color="secondary" /></span>
                  </button>
                )}
                <span {...stylex.props(s.gap)} />
                {step > 0 && <Button label="Back" variant="ghost" size="lg" onClick={() => go(step - 1)} />}
                {isLast ? (
                  <Button label={isSubmitted ? 'Submitted' : 'Submit elections'} variant="primary" size="lg" isDisabled={isSubmitted} onClick={() => setIsSubmitted(true)} />
                ) : (
                  <Button label="Continue" variant="primary" size="lg" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => go(step + 1)} />
                )}
              </div>
            </div>
            <BottomSheet label="Your paycheck" padding={0} isOpen={isStubOpen && !hasPanel} onOpenChange={setIsStubOpen}>
              <PayStub choices={choices} isSheet />
            </BottomSheet>
          </LayoutContent>
        }
        end={hasPanel ? (
          <LayoutPanel width={356} padding={0} hasDivider label="Your paycheck">
            <div style={{padding: '24px 24px 0'}}><Heading level={2}>Your paycheck</Heading></div>
            <PayStub choices={choices} />
          </LayoutPanel>
        ) : undefined}
      />
    </div>
  );
}
`;export{e as default};