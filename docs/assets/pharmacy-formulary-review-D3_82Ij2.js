var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pharmacy Formulary Review: a committee decides what patients pay for each drug.
 *
 * Frame: LayoutHeader (mark, which kind of drug) | LayoutContent: one row per drug
 * with its trial result and cost on shared axes and a four-step tier picker, then
 * the shelves those picks add up to | LayoutPanel end 360: what the change costs,
 * anything unfair about it, and the committee's vote around the table.
 *
 * Tiers and "try another first" rules are the only inputs. People moving between
 * drugs, plan spend and the fairness check are worked out from them. Changing the
 * proposal clears the vote, because people voted on something else.
 *
 * Responsive contract:
 * - >=1140px: comparison and vote side by side.
 * - <1140px: the vote moves under the shelves.
 * - <760px: a row stacks its result, cost and tier; shelves go two by two.
 *
 * Container policy: hairline rows; shelves are drawn as ledges, not cards.
 *
 * Color policy: forest green for the brand and the committee's picks. Cost is
 * ochre, benefit is ink, so the two axes never read as one scale.
 *
 * Fixture policy: invented drugs, trials and prices; fixed committee.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Undo2Icon} from 'lucide-react';

// ============= DRUGS =============

type Tier = 1 | 2 | 3 | 4;
type Form = 'pill' | 'capsule' | 'pen' | 'drip';

interface Drug {
  id: string;
  name: string;
  isGeneric: boolean;
  form: Form;
  how: string;
  /** Trial result with its likely range. */
  effect: number;
  low: number;
  high: number;
  /** Of 100 people, how many stop because of side effects. */
  quit: number;
  /** What the plan pays a year after rebates, dollars. */
  cost: number;
  patients: number;
  tier: Tier;
  /** Patients must try a tier 1 drug before this one is paid for. */
  isStepped: boolean;
  tint: string;
}

interface DrugClass {
  id: string;
  name: string;
  /** What the effect number counts. */
  measure: string;
  ticks: number[];
  drugs: Drug[];
}

const CLASSES: DrugClass[] = [
  {
    id: 'migraine',
    name: 'Migraine prevention',
    measure: 'Migraine days avoided a month',
    ticks: [0, 1, 2, 3],
    drugs: [
      {id: 'topralin', name: 'Topralin', isGeneric: true, form: 'pill', how: 'Daily pill', effect: 1.2, low: 0.7, high: 1.7, quit: 19, cost: 120, patients: 1840, tier: 1, isStepped: false, tint: 'var(--pill-1)'},
      {id: 'betanol', name: 'Betanol', isGeneric: true, form: 'pill', how: 'Daily pill', effect: 1.1, low: 0.5, high: 1.6, quit: 8, cost: 90, patients: 1420, tier: 1, isStepped: false, tint: 'var(--pill-2)'},
      {id: 'quilepant', name: 'Quilepant', isGeneric: false, form: 'capsule', how: 'Daily capsule', effect: 1.7, low: 1.3, high: 2.1, quit: 5, cost: 7900, patients: 380, tier: 2, isStepped: false, tint: 'var(--pill-3)'},
      {id: 'zelmorix', name: 'Zelmorix', isGeneric: false, form: 'pen', how: 'Monthly pen', effect: 1.9, low: 1.5, high: 2.3, quit: 3, cost: 5200, patients: 610, tier: 3, isStepped: true, tint: 'var(--pill-4)'},
      {id: 'neurotol', name: 'Neurotol', isGeneric: false, form: 'drip', how: 'Every 3 months', effect: 1.6, low: 0.9, high: 2.2, quit: 4, cost: 3100, patients: 290, tier: 3, isStepped: true, tint: 'var(--pill-5)'},
      {id: 'avenzo', name: 'Avenzo', isGeneric: false, form: 'pen', how: 'Monthly pen', effect: 2.1, low: 1.7, high: 2.5, quit: 3, cost: 4300, patients: 240, tier: 4, isStepped: true, tint: 'var(--pill-6)'},
    ],
  },
  {
    id: 'cholesterol',
    name: 'High cholesterol',
    measure: 'Drop in bad cholesterol, percent',
    ticks: [0, 20, 40, 60],
    drugs: [
      {id: 'atorvil', name: 'Atorvil', isGeneric: true, form: 'pill', how: 'Daily pill', effect: 43, low: 40, high: 46, quit: 5, cost: 45, patients: 9200, tier: 1, isStepped: false, tint: 'var(--pill-2)'},
      {id: 'rosuvel', name: 'Rosuvel', isGeneric: true, form: 'pill', how: 'Daily pill', effect: 48, low: 45, high: 51, quit: 5, cost: 60, patients: 6100, tier: 1, isStepped: false, tint: 'var(--pill-1)'},
      {id: 'ezetol', name: 'Ezetol', isGeneric: true, form: 'pill', how: 'Daily pill', effect: 18, low: 15, high: 21, quit: 4, cost: 85, patients: 2400, tier: 2, isStepped: false, tint: 'var(--pill-3)'},
      {id: 'bempado', name: 'Bempado', isGeneric: false, form: 'capsule', how: 'Daily capsule', effect: 21, low: 17, high: 25, quit: 9, cost: 4600, patients: 310, tier: 3, isStepped: true, tint: 'var(--pill-5)'},
      {id: 'evolar', name: 'Evolar', isGeneric: false, form: 'pen', how: 'Twice-monthly pen', effect: 59, low: 55, high: 63, quit: 2, cost: 5400, patients: 480, tier: 3, isStepped: true, tint: 'var(--pill-4)'},
    ],
  },
  {
    id: 'psoriasis',
    name: 'Psoriasis',
    measure: 'People with clear skin, of 100',
    ticks: [0, 20, 40, 60],
    drugs: [
      {id: 'metholex', name: 'Metholex', isGeneric: true, form: 'pill', how: 'Weekly pill', effect: 18, low: 13, high: 24, quit: 12, cost: 160, patients: 880, tier: 1, isStepped: false, tint: 'var(--pill-1)'},
      {id: 'apremor', name: 'Apremor', isGeneric: false, form: 'pill', how: 'Twice-daily pill', effect: 20, low: 15, high: 26, quit: 7, cost: 14200, patients: 260, tier: 2, isStepped: false, tint: 'var(--pill-5)'},
      {id: 'adalira', name: 'Adalira', isGeneric: true, form: 'pen', how: 'Twice-monthly pen', effect: 37, low: 31, high: 43, quit: 4, cost: 6900, patients: 540, tier: 2, isStepped: true, tint: 'var(--pill-2)'},
      {id: 'secuvia', name: 'Secuvia', isGeneric: false, form: 'pen', how: 'Monthly pen', effect: 49, low: 43, high: 55, quit: 3, cost: 21800, patients: 330, tier: 3, isStepped: true, tint: 'var(--pill-4)'},
      {id: 'guselmo', name: 'Guselmo', isGeneric: false, form: 'pen', how: 'Every 2 months', effect: 54, low: 48, high: 60, quit: 2, cost: 19600, patients: 210, tier: 4, isStepped: true, tint: 'var(--pill-6)'},
    ],
  },
];

const TIERS: {tier: Tier; pays: number; pull: number}[] = [
  // Pull: how much a tier draws people towards the drugs on it.
  {tier: 1, pays: 5, pull: 1.35},
  {tier: 2, pays: 30, pull: 1},
  {tier: 3, pays: 65, pull: 0.66},
  {tier: 4, pays: 150, pull: 0.38},
];

const STEP_PULL = 0.7;

type Vote = 'yes' | 'no';

interface Member {
  id: string;
  name: string;
  role: string;
  /** Sits out this class because of a tie to one of its makers. */
  isOut?: string;
}

const MEMBERS: Member[] = [
  {id: 'm1', name: 'Hana Park', role: 'Family doctor'},
  {id: 'm2', name: 'Luis Ortega', role: 'Nerve doctor'},
  {id: 'm3', name: 'Joy Adeyemi', role: 'Pharmacist'},
  {id: 'm4', name: 'Per Lund', role: 'Pharmacist', isOut: 'migraine'},
  {id: 'm5', name: 'Rita Bose', role: 'Chair'},
  {id: 'm6', name: 'Cal Whitman', role: 'Budget'},
  {id: 'm7', name: 'Nadia Faris', role: 'Nurse'},
  {id: 'm8', name: 'Ed Molina', role: 'Patient member'},
  {id: 'm9', name: 'Tove Dahl', role: 'Ethics'},
];

const NEEDED = 5;

// ============= WORKING IT OUT =============

interface Pick {
  tier: Tier;
  isStepped: boolean;
}

type Picks = Record<string, Pick>;

function picksOf(one: DrugClass): Picks {
  return Object.fromEntries(one.drugs.map(drug => [drug.id, {tier: drug.tier, isStepped: drug.isStepped}]));
}

function pull(pick: Pick): number {
  return TIERS[pick.tier - 1].pull * (pick.isStepped ? STEP_PULL : 1);
}

/** People on each drug once the new tiers have had a year to act. */
function peopleOn(group: DrugClass, picks: Picks): Record<string, number> {
  const raw = group.drugs.map(drug => (drug.patients * pull(picks[drug.id])) / pull(drug));
  const total = group.drugs.reduce((sum, drug) => sum + drug.patients, 0);
  const scale = total / raw.reduce((sum, value) => sum + value, 0);
  return Object.fromEntries(group.drugs.map((drug, i) => [drug.id, Math.round(raw[i] * scale)]));
}

function spendOf(group: DrugClass, people: Record<string, number>): number {
  return group.drugs.reduce((sum, drug) => sum + people[drug.id] * drug.cost, 0);
}

interface Problem {
  text: string;
  isBlocking: boolean;
  drugs: string[];
}

function problemsOf(group: DrugClass, picks: Picks): Problem[] {
  const found: Problem[] = [];
  const hasFirst = group.drugs.some(drug => picks[drug.id].tier === 1);
  if (!hasFirst && group.drugs.some(drug => picks[drug.id].isStepped)) {
    found.push({text: 'Some patients must try a tier 1 drug first, but there isn’t one.', isBlocking: true, drugs: []});
  }
  for (const drug of group.drugs) {
    const better = group.drugs.find(other => other.effect >= drug.effect && other.cost < drug.cost * 0.85 && picks[other.id].tier > picks[drug.id].tier);
    if (better) found.push({text: \`\${drug.name} costs more than \${better.name} and works no better, yet patients pay less for it.\`, isBlocking: false, drugs: [drug.id, better.id]});
  }
  return found;
}

// ============= WORDS =============

function money(value: number): string {
  if (value >= 1000000) return \`$\${(value / 1000000).toFixed(2)}M\`;
  return value >= 100000 ? \`$\${Math.round(value / 1000)}K\` : \`$\${value.toLocaleString('en-US')}\`;
}

function signed(value: number): string {
  return \`\${value < 0 ? '−' : '+'}\${money(Math.abs(value))}\`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0])
    .join('');
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1F6B45, #7FD3A5)',
  '--color-text-accent': 'light-dark(#1F6B45, #7FD3A5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #082417)',
  '--color-accent-muted': 'light-dark(#E8F3EC, #17301F)',
  '--color-background-body': 'light-dark(#FFFFFF, #101311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101311)',
  '--color-text-secondary': 'light-dark(#59645D, #A3AEA7)',
  '--rx-grid': 'light-dark(#EAEDEB, #1F2521)',
  '--rx-cost': 'light-dark(#D9A441, #C9943A)',
  '--rx-cost-track': 'light-dark(#F5F1E8, #211E16)',
  '--rx-range': 'light-dark(#C4CEC8, #46524B)',
  '--rx-red': 'light-dark(#B3322A, #FF9A90)',
  '--rx-red-soft': 'light-dark(#FCECE9, #3A1F1C)',
  '--rx-ledge': 'light-dark(#D6DDD8, #333D37)',
  '--pill-1': 'light-dark(#E9B949, #E0B04A)',
  '--pill-2': 'light-dark(#8FB7DD, #7FA9D2)',
  '--pill-3': 'light-dark(#E08A6B, #D98264)',
  '--pill-4': 'light-dark(#7E9C6B, #8FAE7B)',
  '--pill-5': 'light-dark(#B08BC9, #B492CC)',
  '--pill-6': 'light-dark(#4FA3A0, #5FB3B0)',
  '--pill-shell': 'light-dark(#F4F1EA, #D9D5CB)',
  '--pill-edge': 'light-dark(rgba(30, 40, 34, 0.28), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const NO_END = '@media (max-width: 1139px)';
const PHONE = '@media (max-width: 759px)';
const COLUMNS = '172px minmax(0, 1fr) 150px 168px';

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
  ink: (color: string) => ({color}),
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  about: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- comparison ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  head: {
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    alignItems: 'end',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockStart: 18,
    paddingBlockEnd: 8,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  headName: {fontSize: 13, lineHeight: '18px', fontWeight: 600},
  headWide: {display: {default: 'block', [PHONE]: 'none'}},
  axis: {position: 'relative', height: 18, marginBlockStart: 4},
  tick: (left: string) => ({position: 'absolute', insetInlineStart: left, transform: 'translateX(-50%)', fontSize: 12, lineHeight: '18px', color: 'var(--color-text-secondary)'}),
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: COLUMNS, [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 24,
    rowGap: 10,
    alignItems: 'center',
    minHeight: 74,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: {default: 0, [PHONE]: 14},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  rowMoved: {backgroundColor: 'var(--color-accent-muted)'},
  who: {display: 'flex', alignItems: 'center', columnGap: 12, minWidth: 0},
  name: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  line: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  plot: {position: 'relative', alignSelf: {default: 'stretch', [PHONE]: 'auto'}, height: {default: 'auto', [PHONE]: 34}, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}},
  grid: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 1, backgroundColor: 'var(--rx-grid)'}),
  range: (left: string, width: string) => ({position: 'absolute', insetBlockStart: 'calc(50% - 4px)', insetInlineStart: left, width, height: 8, borderRadius: 4, backgroundColor: 'var(--rx-range)'}),
  effect: (left: string) => ({position: 'absolute', insetBlockStart: 'calc(50% - 7px)', insetInlineStart: left, width: 14, height: 14, marginInlineStart: -7, borderRadius: 7, backgroundColor: 'var(--color-text-primary)', boxShadow: '0 0 0 2px var(--color-background-body)'}),
  effectWord: (left: string) => ({position: 'absolute', insetBlockStart: 'calc(50% - 10px)', insetInlineStart: left, paddingInlineStart: 10, fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'}),
  cost: {textAlign: {default: 'start', [PHONE]: 'end'}},
  costTrack: {position: 'relative', height: 6, marginBlockStart: 6, borderRadius: 3, backgroundColor: 'var(--rx-cost-track)', overflow: 'hidden', minWidth: {default: 0, [PHONE]: 96}},
  costFill: (width: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, minWidth: 3, borderRadius: 3, backgroundColor: 'var(--rx-cost)'}),
  tiers: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  tier: {
    position: 'relative',
    height: 36,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tierOn: {borderColor: 'transparent', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  tierWas: {borderStyle: 'dashed', borderColor: 'var(--color-accent)'},
  locked: {cursor: 'default', pointerEvents: 'none'},

  // ---- shelves ----
  shelves: {display: 'flex', flexDirection: 'column', flexGrow: 1, paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 20, paddingBlockEnd: 24},
  shelfHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginBlockEnd: 12},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  shelfGrid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 20, rowGap: 20},
  shelf: {display: 'flex', flexDirection: 'column', minHeight: {default: 178, [PHONE]: 128}},
  stock: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', alignContent: 'flex-end', justifyContent: 'center', gap: 14, flexGrow: 1, paddingInline: 6, paddingBlockEnd: 6},
  item: {display: 'flex', flexDirection: 'column', alignItems: 'center', rowGap: 4, fontSize: 13, lineHeight: '16px'},
  ledge: {height: 5, borderRadius: 2, backgroundColor: 'var(--rx-ledge)', marginBlockEnd: 8},
  shelfName: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, lineHeight: '20px', fontWeight: 600},

  // ---- decision ----
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18, maxWidth: {default: 'none', [NO_END]: 560}},
  sideWrap: {borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  section: {marginBlockStart: 24},
  big: {margin: 0, marginBlockStart: 2, fontSize: 28, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.02em'},
  compare: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 10, rowGap: 6, alignItems: 'center', marginBlockStart: 12, fontSize: 13, lineHeight: '18px'},
  compareTrack: {height: 14, borderRadius: 3, backgroundColor: 'var(--rx-cost-track)', overflow: 'hidden'},
  compareFill: (width: string, opacity: number) => ({
    height: '100%',
    width,
    opacity,
    borderRadius: 3,
    backgroundColor: 'var(--rx-cost)',
    transitionProperty: 'width',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  }),
  problem: {marginBlockStart: 12, paddingBlock: 10, paddingInline: 12, borderRadius: 10, backgroundColor: 'var(--rx-red-soft)', fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  steps: {display: 'grid', rowGap: 2, marginBlockStart: 6},
  step: {display: 'flex', alignItems: 'center', minHeight: 36},
  sectionHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', columnGap: 8, minHeight: 28, marginInlineEnd: -8},

  // ---- table ----
  table: {position: 'relative', height: 176, marginBlockStart: 10, maxWidth: 340, marginInline: 'auto'},
  tableTop: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  seat: (left: string, top: string) => ({
    position: 'absolute',
    insetInlineStart: left,
    insetBlockStart: top,
    width: 40,
    height: 40,
    marginInlineStart: -20,
    marginBlockStart: -20,
    padding: 0,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 20,
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': '0 0 0 3px var(--color-overlay-hover)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  }),
  yes: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  no: {backgroundColor: 'var(--rx-red)', borderColor: 'var(--rx-red)', color: 'var(--color-background-body)'},
  out: {borderStyle: 'dashed', color: 'var(--color-text-disabled)', cursor: 'default'},
  tally: {position: 'absolute', insetInline: 0, insetBlockEnd: 14, textAlign: 'center', pointerEvents: 'none'},
  tallyBig: {display: 'block', fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em'},
  actions: {display: 'grid', gap: 8, marginBlockStart: 14},
  done: {marginBlockStart: 14, paddingBlock: 12, paddingInline: 14, borderRadius: 10, backgroundColor: 'var(--color-accent-muted)'},
  reopen: {marginBlockStart: 10},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 12h16M6 20.500h16" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
      <rect x="8" y="6.500" width="4" height="4" rx="1" fill="var(--color-on-accent)" />
      <circle cx="17.500" cy="8.300" r="2.200" fill="var(--color-on-accent)" />
      <rect x="13.500" y="15" width="7" height="4" rx="2" fill="var(--color-on-accent)" />
    </svg>
  );
}

function DrugShape({drug, size = 36}: {drug: Drug; size?: number}) {
  const edge = {stroke: 'var(--pill-edge)', strokeWidth: 1};
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{flexShrink: 0}}>
      {drug.form === 'pill' && (
        <>
          <circle cx="18" cy="18" r="12.500" fill={drug.tint} {...edge} />
          <path d="M9 18h18" stroke="var(--pill-edge)" strokeWidth="1.500" />
          <path d="M10.500 12.500a9.500 9.500 0 0 1 9-4" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {drug.form === 'capsule' && (
        <g transform="rotate(-35 18 18)">
          <rect x="4" y="11.500" width="28" height="13" rx="6.500" fill="var(--pill-shell)" {...edge} />
          <path d="M18 11.500h7.500a6.500 6.500 0 0 1 0 13H18Z" fill={drug.tint} />
          <path d="M9 14.500h17" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {drug.form === 'pen' && (
        <g transform="rotate(40 18 18)">
          <rect x="13.500" y="2" width="9" height="25" rx="3" fill="var(--pill-shell)" {...edge} />
          <path d="M13.500 12h9v12a3 3 0 0 1-3 3h-3a3 3 0 0 1-3-3Z" fill={drug.tint} />
          <path d="M16 27h4v3h-4ZM18 30v4" stroke="var(--pill-edge)" strokeWidth="1.200" fill="var(--pill-shell)" />
          <rect x="16" y="5" width="4" height="4" rx="1" fill={drug.tint} />
        </g>
      )}
      {drug.form === 'drip' && (
        <>
          <path d="M10 4h16v17a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5Z" fill="var(--pill-shell)" {...edge} />
          <path d="M10.500 12h15v9a4.500 4.500 0 0 1-4.500 4.500h-6a4.500 4.500 0 0 1-4.500-4.500Z" fill={drug.tint} />
          <path d="M18 26v7M15 1.500h6" stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

// ============= COMPARISON =============

interface RowProps {
  drug: Drug;
  pick: Pick;
  scale: number;
  ticks: number[];
  maxCost: number;
  isLocked: boolean;
  onTier: (tier: Tier) => void;
}

function pct(value: number, scale: number): string {
  return \`\${(value / scale) * 100}%\`;
}

function DrugRow({drug, pick, scale, ticks, maxCost, isLocked, onTier}: RowProps) {
  const isMoved = pick.tier !== drug.tier;
  return (
    <li {...stylex.props(s.row, isMoved && s.rowMoved)}>
      <div {...stylex.props(s.who)}>
        <DrugShape drug={drug} />
        <div>
          <span {...stylex.props(s.name)}>{drug.name}</span>
          <span {...stylex.props(s.line)}>{drug.isGeneric ? \`Generic, \${drug.how.toLowerCase()}\` : drug.how}</span>
        </div>
      </div>
      <div role="img" aria-label={\`Trial result \${drug.effect}, likely between \${drug.low} and \${drug.high}\`} {...stylex.props(s.plot)}>
        {ticks.map(tick => (
          <span key={tick} {...stylex.props(s.grid(pct(tick, scale)))} />
        ))}
        <span {...stylex.props(s.range(pct(drug.low, scale), pct(drug.high - drug.low, scale)))} />
        <span {...stylex.props(s.effect(pct(drug.effect, scale)))} />
        <span {...stylex.props(s.effectWord(pct(drug.high, scale)))}>{drug.effect}</span>
      </div>
      <div {...stylex.props(s.cost)}>
        <span {...stylex.props(s.name)}>{money(drug.cost)}</span>
        <div {...stylex.props(s.costTrack)}>
          <div {...stylex.props(s.costFill(pct(drug.cost, maxCost)))} />
        </div>
      </div>
      <div role="radiogroup" aria-label={\`Tier for \${drug.name}\`} {...stylex.props(s.tiers)}>
        {TIERS.map(({tier}) => (
          <button
            key={tier}
            type="button"
            role="radio"
            aria-checked={pick.tier === tier}
            aria-label={\`Tier \${tier}\${drug.tier === tier ? ', today' : ''}\`}
            onClick={() => onTier(tier)}
            {...stylex.props(s.tier, pick.tier === tier && s.tierOn, isMoved && drug.tier === tier && s.tierWas, isLocked && s.locked)}
          >
            {tier}
          </button>
        ))}
      </div>
    </li>
  );
}

// ============= COMMITTEE =============

interface CommitteeProps {
  classId: string;
  votes: Record<string, Vote>;
  isLocked: boolean;
  onVote: (id: string) => void;
}

/** Seats around half a table, chair in the middle. */
function Committee({classId, votes, isLocked, onVote}: CommitteeProps) {
  const yes = Object.values(votes).filter(one => one === 'yes').length;
  const seats = MEMBERS.map((member, i) => {
    const angle = Math.PI - (i / (MEMBERS.length - 1)) * Math.PI;
    return {member, left: \`\${50 + Math.cos(angle) * 43}%\`, top: \`\${152 - Math.sin(angle) * 128}px\`};
  });
  return (
    <div {...stylex.props(s.table)}>
      <svg viewBox="0 0 312 176" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.tableTop)}>
        <path d="M58 170V152a98 88 0 0 1 196 0V170Z" fill="var(--color-accent-muted)" />
      </svg>
      {seats.map(({member, left, top}) => {
        const vote = votes[member.id];
        const isOut = member.isOut === classId;
        return (
          <button
            key={member.id}
            type="button"
            title={isOut ? \`\${member.name} advises one of the makers and sits this out\` : \`\${member.name}, \${member.role.toLowerCase()}\`}
            aria-label={\`\${member.name}, \${member.role}: \${isOut ? 'sitting out' : vote === 'yes' ? 'for' : vote === 'no' ? 'against' : 'has not voted'}\`}
            disabled={isOut || isLocked}
            onClick={() => onVote(member.id)}
            {...stylex.props(s.seat(left, top), vote === 'yes' && s.yes, vote === 'no' && s.no, isOut && s.out)}
          >
            {initials(member.name)}
          </button>
        );
      })}
      <div {...stylex.props(s.tally)}>
        <span {...stylex.props(s.tallyBig)}>{yes}</span>
        <span {...stylex.props(s.note)}>for, {NEEDED} needed</span>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface Draft {
  picks: Picks;
  votes: Record<string, Vote>;
  isApproved: boolean;
  isCleared: boolean;
}

const DRAFTS: Record<string, Draft> = Object.fromEntries(
  CLASSES.map(one => [
    one.id,
    {
      // The migraine proposal arrives with one move already made and three votes in.
      picks: one.id === 'migraine' ? {...picksOf(one), avenzo: {tier: 2 as Tier, isStepped: true}} : picksOf(one),
      votes: one.id === 'migraine' ? ({m1: 'yes', m2: 'yes', m6: 'no'} as Record<string, Vote>) : {},
      isApproved: false,
      isCleared: false,
    },
  ]),
);

export default function PharmacyFormularyReview() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [classId, setClassId] = useState('migraine');
  const [drafts, setDrafts] = useState(DRAFTS);

  const group = CLASSES.find(one => one.id === classId)!;
  const draft = drafts[classId];
  const {picks, votes, isApproved} = draft;
  const today = picksOf(group);
  const people = peopleOn(group, picks);
  const before = spendOf(group, peopleOn(group, today));
  const after = spendOf(group, people);
  const problems = problemsOf(group, picks);
  const moved = group.drugs.filter(drug => picks[drug.id].tier !== drug.tier || picks[drug.id].isStepped !== drug.isStepped);
  const pays = (tier: Tier) => TIERS[tier - 1].pays;
  const payMore = group.drugs.filter(drug => pays(picks[drug.id].tier) > pays(drug.tier)).reduce((sum, drug) => sum + drug.patients, 0);
  const payLess = group.drugs.filter(drug => pays(picks[drug.id].tier) < pays(drug.tier)).reduce((sum, drug) => sum + drug.patients, 0);
  const yes = Object.values(votes).filter(one => one === 'yes').length;
  const isBlocked = problems.some(one => one.isBlocking);
  const scale = group.ticks[group.ticks.length - 1] * 1.06;
  const maxCost = Math.max(...group.drugs.map(drug => drug.cost));
  const biggest = Math.max(before, after);

  const change = (patch: Partial<Draft>) => setDrafts(all => ({...all, [classId]: {...all[classId], ...patch}}));
  const pick = (id: string, patch: Partial<Pick>) => change({picks: {...picks, [id]: {...picks[id], ...patch}}, votes: {}, isCleared: Object.keys(votes).length > 0 || draft.isCleared});
  const vote = (id: string) => {
    const next = {...votes};
    if (!next[id]) next[id] = 'yes';
    else if (next[id] === 'yes') next[id] = 'no';
    else delete next[id];
    change({votes: next, isCleared: false});
  };

  const steppable = group.drugs.filter(drug => picks[drug.id].tier !== 1);
  const firsts = group.drugs.filter(drug => picks[drug.id].tier === 1).map(drug => drug.name);

  const side = (
    <div {...stylex.props(s.sideWrap)}>
      <div {...stylex.props(s.side)}>
        <section aria-live="polite">
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={2} xstyle={s.sectionTitle}>
              What the plan would spend
            </Heading>
            {moved.length > 0 && !isApproved && <Button label="Reset" variant="ghost" size="sm" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => change({picks: today, votes: {}, isCleared: false})} />}
          </div>
          <p {...stylex.props(s.big, after < before && s.ink('var(--color-text-accent)'))}>{after === before ? 'No change' : \`\${signed(after - before)} a year\`}</p>
          <div {...stylex.props(s.compare)}>
            <span>Today</span>
            <div {...stylex.props(s.compareTrack)}>
              <div {...stylex.props(s.compareFill(pct(before, biggest), 0.45))} />
            </div>
            <span>{money(before)}</span>
            <span>New</span>
            <div {...stylex.props(s.compareTrack)}>
              <div {...stylex.props(s.compareFill(pct(after, biggest), 1))} />
            </div>
            <span>{money(after)}</span>
          </div>
          {(payMore > 0 || payLess > 0) && (
            <p {...stylex.props(s.about)} style={{marginBlockStart: 12}}>
              {[payLess > 0 && \`\${payLess.toLocaleString('en-US')} people pay less\`, payMore > 0 && \`\${payMore.toLocaleString('en-US')} pay more\`].filter(Boolean).join(' and ')} at the counter.
            </p>
          )}
          {problems.map(problem => (
            <div key={problem.text} {...stylex.props(s.problem)}>
              {problem.text}
            </div>
          ))}
        </section>

        <section {...stylex.props(s.section)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Try {firsts.length === 0 ? 'a tier 1 drug' : firsts.length === 1 ? firsts[0] : \`\${firsts.slice(0, -1).join(', ')} or \${firsts[firsts.length - 1]}\`} before
          </Heading>
          <div {...stylex.props(s.steps)}>
            {steppable.map(drug => (
              <div key={drug.id} {...stylex.props(s.step)}>
                <Switch label={drug.name} labelPosition="start" labelSpacing="spread" width="100%" value={picks[drug.id].isStepped} isDisabled={isApproved} onChange={isStepped => pick(drug.id, {isStepped})} />
              </div>
            ))}
          </div>
        </section>

        <section {...stylex.props(s.section)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Vote
          </Heading>
          <Committee classId={classId} votes={votes} isLocked={isApproved} onVote={vote} />
          {isApproved ? (
            <div {...stylex.props(s.done)} aria-live="polite">
              <span {...stylex.props(s.name)}>Approved, {yes} for</span>
              <span {...stylex.props(s.note)}>Patients get a letter 60 days before anything changes.</span>
              <div {...stylex.props(s.reopen)}>
                <Button label="Reopen" variant="secondary" size="sm" onClick={() => change({isApproved: false})} />
              </div>
            </div>
          ) : (
            <div {...stylex.props(s.actions)}>
              <Button label="Approve this list" variant="primary" size="lg" width="100%" isDisabled={yes < NEEDED || isBlocked} onClick={() => change({isApproved: true})} />
              <span {...stylex.props(s.note)}>
                {isBlocked ? 'Fix the problem above first.' : draft.isCleared ? 'The proposal changed, so everyone votes again.' : yes < NEEDED ? 'Press a seat for yes, again for no.' : 'There are enough votes.'}
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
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
                Drug list
              </Heading>
              <Selector label="Kind of drug" isLabelHidden value={classId} onChange={setClassId} width={220} options={CLASSES.map(one => ({value: one.id, label: one.name}))} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Comparison">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.head)}>
                <span {...stylex.props(s.headName, s.headWide)}>Drug</span>
                <div>
                  <span {...stylex.props(s.headName)}>{group.measure}</span>
                  <div {...stylex.props(s.axis)}>
                    {group.ticks.map(tick => (
                      <span key={tick} {...stylex.props(s.tick(pct(tick, scale)))}>
                        {tick}
                      </span>
                    ))}
                  </div>
                </div>
                <span {...stylex.props(s.headName, s.headWide)}>Cost a year</span>
                <span {...stylex.props(s.headName, s.headWide)}>Tier</span>
              </div>
              <ul {...stylex.props(s.list)}>
                {group.drugs.map(drug => (
                  <DrugRow key={drug.id} drug={drug} pick={picks[drug.id]} scale={scale} ticks={group.ticks} maxCost={maxCost} isLocked={isApproved} onTier={tier => pick(drug.id, {tier, ...(tier === 1 ? {isStepped: false} : null)})} />
                ))}
              </ul>
              <section {...stylex.props(s.shelves)}>
                <div {...stylex.props(s.shelfHead)}>
                  <Heading level={2} xstyle={s.sectionTitle}>
                    What patients would pay
                  </Heading>
                  <span {...stylex.props(s.note)}>People on each tier after a year</span>
                </div>
                <div {...stylex.props(s.shelfGrid)}>
                  {TIERS.map(({tier, pays: price}) => {
                    const stock = group.drugs.filter(drug => picks[drug.id].tier === tier);
                    return (
                      <div key={tier} {...stylex.props(s.shelf)}>
                        <div {...stylex.props(s.stock)}>
                          {stock.map(drug => (
                            <div key={drug.id} {...stylex.props(s.item)}>
                              <DrugShape drug={drug} size={hasEnd ? 68 : 48} />
                              {drug.name}
                            </div>
                          ))}
                          {stock.length === 0 && <span {...stylex.props(s.note)}>Empty</span>}
                        </div>
                        <div {...stylex.props(s.ledge)} />
                        <div {...stylex.props(s.shelfName)}>
                          <span>\${price} a month</span>
                        </div>
                        <span {...stylex.props(s.note)}>
                          Tier {tier}, {stock.reduce((sum, drug) => sum + people[drug.id], 0).toLocaleString('en-US')} people
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
              {!hasEnd && side}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={360} padding={0} label="Decision">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};