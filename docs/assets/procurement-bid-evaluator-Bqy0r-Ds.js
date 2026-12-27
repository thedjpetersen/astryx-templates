var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Procurement Bid Evaluator — five sealed bids, six things to weigh, and one
 * recommendation. Moving a weight re-ranks the bids while you hold it, and the
 * page says how far each weight can move before somebody else wins.
 *
 * Frame: LayoutHeader (mark, title, recommend) |
 * LayoutPanel start 328: presets and one slider per criterion |
 * LayoutContent: the ranking with score make-up and price range on one row per
 * bid, then the side-by-side comparison in the same order.
 *
 * Weights always add up to 100: raising one takes from the others in
 * proportion. Scores are the mean of three reviewers. Any score opens to show
 * all three, and yours can be changed there, which re-ranks the bids too.
 *
 * Responsive contract:
 * - >=1100px: weights docked left, everything else in the main column.
 * - 720-1099px: weights move under the ranking in two columns.
 * - <720px: one column. Rows drop the price range, and the comparison shows
 *   two bids at a time: the leader and the one you picked.
 *
 * Fixture policy: fixed bids, scores, and notes. No clocks or randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ArrowDownIcon, ArrowUpIcon, CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

type CriterionId = 'features' | 'security' | 'rollout' | 'support' | 'price' | 'company';

const CRITERIA: {id: CriterionId; name: string}[] = [
  {id: 'features', name: 'Features'},
  {id: 'security', name: 'Security'},
  {id: 'rollout', name: 'Rollout'},
  {id: 'support', name: 'Support'},
  {id: 'price', name: 'Price'},
  {id: 'company', name: 'Company'},
];

type Weights = Record<CriterionId, number>;

const PRESETS: {id: string; name: string; weights: Weights}[] = [
  {
    id: 'agreed',
    name: 'As agreed',
    weights: {features: 25, security: 20, rollout: 15, support: 10, price: 20, company: 10},
  },
  {
    id: 'security',
    name: 'Security first',
    weights: {features: 20, security: 40, rollout: 10, support: 10, price: 12, company: 8},
  },
  {
    id: 'price',
    name: 'Price first',
    weights: {features: 15, security: 12, rollout: 10, support: 6, price: 51, company: 6},
  },
];
const AGREED = PRESETS[0].weights;
const MAX_WEIGHT = 60;

const REVIEWERS = ['You', 'Omar', 'Beth'];

interface Mark {
  fact: string;
  /** You, Omar, Beth. */
  scores: [number, number, number];
  note: string;
}

interface Bid {
  id: string;
  name: string;
  /** Five-year price in thousands of dollars, as bid and at worst. */
  bid: number;
  worst: number;
  risk: string;
  openItem: string | null;
  marks: Record<CriterionId, Mark>;
}

const BUDGET = 2200;

const BIDS: Bid[] = [
  {
    id: 'novora',
    name: 'Novora',
    bid: 1840,
    worst: 2100,
    risk: 'Extra charge past 400 buses',
    openItem: null,
    marks: {
      features: {fact: '42 of 44 needs', scores: [9.5, 9, 8.5], note: 'Live arrivals worked on every test bus.'},
      security: {fact: 'SOC 2, yearly', scores: [7, 8, 7.5], note: 'No single sign-on for drivers until spring.'},
      rollout: {fact: '14 weeks', scores: [8, 8, 8], note: 'They install at our depots at night.'},
      support: {fact: 'Day and night', scores: [8.5, 9, 8], note: 'Answered our test calls in under 2 minutes.'},
      price: {fact: '$1.84M', scores: [8, 8, 8], note: 'Fixed for five years up to 400 buses.'},
      company: {fact: '11 years', scores: [8, 7.5, 8.5], note: 'Runs in 30 cities of our size.'},
    },
  },
  {
    id: 'kestrel',
    name: 'Kestrel',
    bid: 2260,
    worst: 2350,
    risk: 'Little, most is fixed',
    openItem: 'Insurance has expired',
    marks: {
      features: {fact: '40 of 44 needs', scores: [8, 9, 8.5], note: 'No way to message riders on a detour.'},
      security: {fact: 'SOC 2 and FedRAMP', scores: [9.5, 9.5, 9.5], note: 'The strongest answer in the round.'},
      rollout: {fact: '18 weeks', scores: [7, 8, 7.5], note: 'Needs one bus out of service at a time.'},
      support: {fact: 'Day and night', scores: [8.5, 8.5, 8.5], note: 'A named engineer for our account.'},
      price: {fact: '$2.26M', scores: [5, 7, 6], note: 'Over the budget before any extras.'},
      company: {fact: '19 years', scores: [9, 8, 8.5], note: 'Two transit agencies gave strong references.'},
    },
  },
  {
    id: 'halden',
    name: 'Halden',
    bid: 1880,
    worst: 2140,
    risk: 'Data fees can rise each year',
    openItem: null,
    marks: {
      features: {fact: '37 of 44 needs', scores: [7.5, 7, 8], note: 'Reports are basic and exported by hand.'},
      security: {fact: 'SOC 2, yearly', scores: [8, 8, 8], note: 'Clean report with no exceptions.'},
      rollout: {fact: '12 weeks', scores: [8.5, 8, 7.5], note: 'Uses the antennas we already have.'},
      support: {fact: '6 AM to 10 PM', scores: [7, 8, 7.5], note: 'No cover for the night buses.'},
      price: {fact: '$1.88M', scores: [8, 8, 8], note: 'Data fees are only fixed for two years.'},
      company: {fact: '7 years', scores: [7, 7, 7], note: 'Bought by a larger firm last year.'},
    },
  },
  {
    id: 'atlas',
    name: 'Atlas',
    bid: 1520,
    worst: 2020,
    risk: 'Installation billed by the hour',
    openItem: null,
    marks: {
      features: {fact: '33 of 44 needs', scores: [6, 7, 6.5], note: 'Arrival times drift when buses bunch up.'},
      security: {fact: 'SOC 2, first year', scores: [5, 8, 6.5], note: 'Reviewers read the first report differently.'},
      rollout: {fact: '10 weeks', scores: [8.5, 8.5, 8.5], note: 'The driver plugs it in. No depot work.'},
      support: {fact: '6 AM to 10 PM', scores: [7, 7, 7], note: 'Email first, then a call back.'},
      price: {fact: '$1.52M', scores: [9.5, 9.5, 9.5], note: 'The lowest bid by $60,000.'},
      company: {fact: '5 years', scores: [6, 7, 6.5], note: 'Largest customer has 90 buses.'},
    },
  },
  {
    id: 'orbitline',
    name: 'Orbitline',
    bid: 1580,
    worst: 2460,
    risk: 'Hardware is priced later',
    openItem: 'No SOC 2 report',
    marks: {
      features: {fact: '35 of 44 needs', scores: [7, 7.5, 6.5], note: 'Good maps, weak fault alerts.'},
      security: {fact: 'Report expected in May', scores: [5, 6, 5.5], note: 'Cannot sign without the report.'},
      rollout: {fact: '22 weeks', scores: [6, 6, 6], note: 'New hardware has not shipped yet.'},
      support: {fact: 'Weekdays', scores: [6, 6, 6], note: 'Weekend faults wait until Monday.'},
      price: {fact: '$1.58M', scores: [9, 9, 9], note: 'Low, but hardware is not included.'},
      company: {fact: '3 years', scores: [5, 6, 5.5], note: 'Still funded by investors.'},
    },
  },
];

// ============= MODEL =============

type MyScores = Record<string, number>;
const cellKey = (bid: string, criterion: CriterionId) => \`\${bid}/\${criterion}\`;

function scoresOf(bid: Bid, criterion: CriterionId, mine: MyScores): number[] {
  const [own, ...others] = bid.marks[criterion].scores;
  return [mine[cellKey(bid.id, criterion)] ?? own, ...others];
}
function meanOf(bid: Bid, criterion: CriterionId, mine: MyScores): number {
  const list = scoresOf(bid, criterion, mine);
  return list.reduce((total, score) => total + score, 0) / list.length;
}

function bestMean(criterion: CriterionId, mine: MyScores): number {
  return Math.max(...BIDS.map(bid => meanOf(bid, criterion, mine)));
}
function isSame(a: Weights, b: Weights): boolean {
  return CRITERIA.every(item => Math.abs(a[item.id] - b[item.id]) < 0.01);
}

/** Sets one weight and shares the rest out in the proportions they had. */
function withWeight(weights: Weights, id: CriterionId, value: number): Weights {
  const rest = 100 - weights[id];
  const factor = rest > 0 ? (100 - value) / rest : 0;
  const next = {...weights};
  for (const criterion of CRITERIA) next[criterion.id] = weights[criterion.id] * factor;
  next[id] = value;
  return next;
}

/** Whole percentages that still add up to 100. */
function wholeWeights(weights: Weights): Weights {
  const next = {...weights};
  let left = 100;
  for (const criterion of CRITERIA) {
    next[criterion.id] = Math.floor(weights[criterion.id] + 1e-6);
    left -= next[criterion.id];
  }
  const byRemainder = [...CRITERIA].sort((a, b) => (weights[b.id] % 1) - (weights[a.id] % 1));
  for (let i = 0; i < left; i++) next[byRemainder[i].id] += 1;
  return next;
}

interface Ranked {
  bid: Bid;
  total: number;
}
function rank(weights: Weights, mine: MyScores): Ranked[] {
  return BIDS.map(bid => ({
    bid,
    total: CRITERIA.reduce(
      (total, criterion) => total + (meanOf(bid, criterion.id, mine) * weights[criterion.id]) / 10,
      0,
    ),
  })).sort((a, b) => b.total - a.total);
}

interface Flip {
  value: number;
  isUp: boolean;
  winner: Bid;
}
/** The nearest value of one weight at which a different bid would win. */
function flipOf(weights: Weights, id: CriterionId, mine: MyScores, leader: Bid): Flip | null {
  const here = Math.round(weights[id]);
  for (let step = 1; step <= MAX_WEIGHT; step++) {
    for (const value of [here + step, here - step]) {
      if (value < 0 || value > MAX_WEIGHT) continue;
      const first = rank(withWeight(weights, id, value), mine)[0].bid;
      if (first !== leader) return {value, isUp: value > here, winner: first};
    }
  }
  return null;
}

const millions = (thousands: number) => \`$\${(thousands / 1000).toFixed(2)}M\`;
const tenth = (score: number) => score.toFixed(1);

// ============= STYLES =============

const PALETTE = {
  '--pb-brand': 'light-dark(#B4430B, #FFA873)',
  '--pb-on-brand': 'light-dark(#FFFFFF, #3A1503)',
  '--pb-select': 'light-dark(#FBEDE3, #3A2618)',
  '--pb-features': 'light-dark(#3E5BD0, #8EA5FF)',
  '--pb-security': 'light-dark(#0C7A8C, #56C7DA)',
  '--pb-rollout': 'light-dark(#3D8B45, #7DCF86)',
  '--pb-support': 'light-dark(#B57A0C, #EEBB55)',
  '--pb-price': 'light-dark(#C8472C, #FF9479)',
  '--pb-company': 'light-dark(#8A44A8, #D397EA)',
  '--pb-bad': 'light-dark(#B3261E, #FF9A8F)',
  '--pb-good': 'light-dark(#0F6E3B, #74D79B)',
} as CSSProperties;

const PHONE = '@media (max-width: 719px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const ROW = 60;
const RANK_GRID = '24px 104px minmax(0, 1fr) 48px 224px 56px';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', color: 'var(--color-text-primary)'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 28, height: 28, flexShrink: 0},
  spring: {flex: 1},
  picked: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: 'var(--pb-good)', whiteSpace: 'nowrap'},
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bad: {color: 'var(--pb-bad)'},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1180,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  lead: {
    margin: 0,
    fontSize: {default: 28, [PHONE]: 24},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    fontWeight: 600,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  leadNote: {margin: 0, marginBlockStart: 2, fontSize: 14, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  card: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  cardPad: {padding: 'var(--spacing-4)'},

  // ---- weights ----
  weights: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  sectionTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28},
  sectionTitle: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  presets: {display: 'flex', gap: 6, flexWrap: 'wrap'},
  preset: {
    height: {default: 32, [PHONE]: 40},
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  presetOn: {borderColor: 'var(--pb-brand)', backgroundColor: 'var(--pb-select)', fontWeight: 600},
  sliders: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', '@media (min-width: 720px) and (max-width: 1099px)': 'repeat(2, minmax(0, 1fr))'},
    columnGap: 'var(--spacing-6)',
    rowGap: 'var(--spacing-3)',
  },
  weight: {minHeight: 78, borderRadius: 8},
  weightTop: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  swatch: {width: 12, height: 12, borderRadius: 4, backgroundColor: 'var(--c)', flexShrink: 0},
  weightValue: {marginInlineStart: 'auto', fontVariantNumeric: 'tabular-nums'},
  weightWas: {fontWeight: 400, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- ranking ----
  rankHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: RANK_GRID,
    columnGap: 'var(--spacing-4)',
    alignItems: 'end',
    paddingInline: 'var(--spacing-4)',
    paddingBlock: '12px 8px',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rankList: {position: 'relative', height: ROW * 5},
  rankRow: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'grid',
    gridTemplateColumns: {default: RANK_GRID, [PHONE]: '16px 72px minmax(0, 1fr) 40px'},
    columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
    alignItems: 'center',
    width: '100%',
    height: ROW,
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 0,
    borderWidth: 0,
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-background-muted)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
    transition: {default: 'transform 320ms cubic-bezier(0.3, 0.7, 0.2, 1)', [REDUCED]: 'none'},
  },
  rankRowOn: {backgroundColor: 'var(--pb-select)'},
  rankNumber: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  name: {display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, fontSize: {default: 15, [PHONE]: 14}},
  move: {display: 'inline-flex', alignItems: 'center', fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  moveUp: {color: 'var(--pb-good)'},
  moveDown: {color: 'var(--pb-bad)'},
  bar: {display: 'flex', gap: 2, height: 20, borderRadius: 6, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  part: {
    height: '100%',
    backgroundColor: 'var(--c)',
    transitionProperty: 'width, opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  partFaded: {opacity: 0.22},
  total: {fontSize: 18, fontWeight: 600, textAlign: 'end', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em'},
  range: {position: 'relative', height: ROW, marginInlineStart: 'var(--spacing-2)', display: {default: 'block', [PHONE]: 'none'}},
  budget: {position: 'absolute', insetBlock: 0, width: 0, borderInlineStartWidth: 1, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--color-text-secondary)'},
  span: {position: 'absolute', top: 24, height: 12, borderRadius: 6, backgroundColor: 'color-mix(in srgb, var(--color-text-secondary) 32%, transparent)'},
  spanOver: {backgroundColor: 'color-mix(in srgb, var(--pb-bad) 38%, transparent)'},
  spanDot: {position: 'absolute', insetInlineStart: 0, top: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: 'var(--color-text-primary)'},
  worst: {display: {default: 'block', [PHONE]: 'none'}, textAlign: 'end', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  budgetLabel: {position: 'relative', height: 20, marginInlineStart: 'var(--spacing-2)'},
  budgetText: {position: 'absolute', transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},

  // ---- comparison ----
  table: {display: 'grid', columnGap: 0},
  headCell: {
    paddingInline: 12,
    paddingBlock: 12,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rowCell: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: 'var(--spacing-4) 8px',
    minHeight: 56,
    fontSize: 14,
    fontWeight: 600,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  cell: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 8,
    width: '100%',
    minHeight: 56,
    paddingInline: 12,
    paddingBlock: 6,
    borderWidth: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  cellOn: {backgroundColor: 'var(--pb-select)'},
  cellPlain: {display: 'flex', alignItems: 'center', cursor: 'default'},
  score: {fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  scoreBest: {color: 'var(--c)'},
  split: {textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationThickness: 1, textUnderlineOffset: 4, textDecorationColor: 'var(--pb-bad)'},
  fact: {color: 'var(--color-text-secondary)'},

  // ---- score popover ----
  pop: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  popTitle: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  person: {display: 'flex', justifyContent: 'space-between', fontSize: 14, lineHeight: '24px'},

  // ---- recommend ----
  dialogBody: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--spacing-3)', margin: 0},
  factBig: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em'},
  actions: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

const toneOf = (id: CriterionId) => ({'--c': \`var(--pb-\${id})\`}) as CSSProperties;

// ============= WEIGHTS =============

function WeightsPanel({weights, mine, leader, onWeights, onFocus}: {
  weights: Weights;
  mine: MyScores;
  leader: Bid;
  onWeights: (weights: Weights) => void;
  onFocus: (id: CriterionId | null) => void;
}) {
  const shown = wholeWeights(weights);
  return (
    <section aria-label="Weights" {...stylex.props(s.weights)}>
      <h2 {...stylex.props(s.sectionTitle)}>What matters</h2>
      <div role="group" aria-label="Presets" {...stylex.props(s.presets)}>
        {PRESETS.map(preset => {
          const isOn = isSame(preset.weights, weights);
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => onWeights(preset.weights)}
              {...stylex.props(s.preset, isOn && s.presetOn)}>
              {preset.name}
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.sliders)}>
        {CRITERIA.map(criterion => {
          const flip = flipOf(weights, criterion.id, mine, leader);
          const agreed = AGREED[criterion.id];
          return (
            <div
              key={criterion.id}
              style={toneOf(criterion.id)}
              onPointerEnter={() => onFocus(criterion.id)}
              onPointerLeave={() => onFocus(null)}
              {...stylex.props(s.weight)}>
              <div {...stylex.props(s.weightTop)}>
                <span {...stylex.props(s.swatch)} />
                {criterion.name}
                <span {...stylex.props(s.weightValue)}>
                  {shown[criterion.id] !== agreed && (
                    <span {...stylex.props(s.weightWas)}>was {agreed}%&ensp;</span>
                  )}
                  {shown[criterion.id]}%
                </span>
              </div>
              <Slider
                label={\`\${criterion.name} weight\`}
                isLabelHidden
                min={0}
                max={MAX_WEIGHT}
                value={Math.round(weights[criterion.id])}
                valueDisplay="none"
                formatValue={value => \`\${value}%\`}
                onChange={(value: number) => onWeights(withWeight(weights, criterion.id, value))}
              />
              <p {...stylex.props(s.note, s.num)}>
                {flip == null
                  ? \`\${leader.name} wins at any weight\`
                  : \`\${flip.winner.name} wins \${flip.isUp ? 'from' : 'at'} \${flip.value}%\${flip.isUp ? '' : ' or less'}\`}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ============= RANKING =============

const PRICE_MIN = 1480;
const PRICE_MAX = 2500;
const priceAt = (thousands: number) => ((thousands - PRICE_MIN) / (PRICE_MAX - PRICE_MIN)) * 100;

function Ranking({ranked, weights, mine, focus, pickedId, onPick}: {
  ranked: Ranked[];
  weights: Weights;
  mine: MyScores;
  focus: CriterionId | null;
  pickedId: string | null;
  onPick: (id: string) => void;
}) {
  const agreedOrder = rank(AGREED, {}).map(item => item.bid.id);
  return (
    <section aria-label="Ranking" {...stylex.props(s.card)}>
      <div {...stylex.props(s.rankHead)}>
        <span />
        <span {...stylex.props(s.note)}>Bid</span>
        <span {...stylex.props(s.note)}>Where the points come from</span>
        <span {...stylex.props(s.note)} style={{textAlign: 'end'}}>Score</span>
        <span {...stylex.props(s.note, s.budgetLabel)}>
          Price
          <span style={{left: \`\${priceAt(BUDGET)}%\`}} {...stylex.props(s.budgetText)}>
            Budget {millions(BUDGET)}
          </span>
        </span>
        <span {...stylex.props(s.note, s.num)} style={{textAlign: 'end'}}>At worst</span>
      </div>
      <div {...stylex.props(s.rankList)}>
        {/* Rows keep their place in the DOM so a change of rank can glide. */}
        {BIDS.map(bid => {
          const place = ranked.findIndex(item => item.bid === bid);
          const total = ranked[place].total;
          const move = agreedOrder.indexOf(bid.id) - place;
          const isOver = bid.worst > BUDGET;
          return (
            <button
              key={bid.id}
              type="button"
              aria-pressed={bid.id === pickedId}
              aria-label={\`Number \${place + 1}, \${bid.name}, \${tenth(total)} points, \${millions(bid.bid)}\`}
              onClick={() => onPick(bid.id)}
              style={{transform: \`translateY(\${place * ROW}px)\`}}
              {...stylex.props(s.rankRow, bid.id === pickedId && s.rankRowOn)}>
              <span {...stylex.props(s.rankNumber)}>{place + 1}</span>
              <span {...stylex.props(s.name)}>
                {bid.name}
                {move !== 0 && (
                  <span {...stylex.props(s.move, move > 0 ? s.moveUp : s.moveDown)}>
                    <Icon icon={move > 0 ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" />
                    {Math.abs(move)}
                  </span>
                )}
              </span>
              <span {...stylex.props(s.bar)}>
                {CRITERIA.map(criterion => (
                  <span
                    key={criterion.id}
                    style={{
                      ...toneOf(criterion.id),
                      width: \`\${(meanOf(bid, criterion.id, mine) * weights[criterion.id]) / 10}%\`,
                    }}
                    {...stylex.props(s.part, focus != null && focus !== criterion.id && s.partFaded)}
                  />
                ))}
              </span>
              <span {...stylex.props(s.total)}>{tenth(total)}</span>
              <span {...stylex.props(s.range)}>
                <span style={{left: \`\${priceAt(BUDGET)}%\`}} {...stylex.props(s.budget)} />
                <span
                  style={{left: \`\${priceAt(bid.bid)}%\`, width: \`\${priceAt(bid.worst) - priceAt(bid.bid)}%\`}}
                  {...stylex.props(s.span, isOver && s.spanOver)}>
                  <span {...stylex.props(s.spanDot)} />
                </span>
              </span>
              <span {...stylex.props(s.worst, isOver && s.bad)}>{millions(bid.worst)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ============= COMPARISON =============

function ScoreDetail({bid, criterion, mine, onScore}: {
  bid: Bid;
  criterion: {id: CriterionId; name: string};
  mine: MyScores;
  onScore: (score: number) => void;
}) {
  const scores = scoresOf(bid, criterion.id, mine);
  const mark = bid.marks[criterion.id];
  const spread = Math.max(...scores) - Math.min(...scores);
  return (
    <div style={{...PALETTE, ...toneOf(criterion.id)}} {...stylex.props(s.pop)}>
      <div>
        <h3 {...stylex.props(s.popTitle)}>
          {bid.name}, {criterion.name.toLowerCase()}
        </h3>
        <p {...stylex.props(s.note)}>{mark.note}</p>
      </div>
      <div>
        {REVIEWERS.map((person, i) => (
          <div key={person} {...stylex.props(s.person)}>
            <span>{person}</span>
            <span {...stylex.props(s.num)} style={{fontWeight: 600}}>{tenth(scores[i])}</span>
          </div>
        ))}
        {spread >= 2 && (
          <p {...stylex.props(s.note, s.bad)}>Reviewers are {tenth(spread).replace('.0', '')} points apart.</p>
        )}
      </div>
      <Slider
        label="Change your score"
        min={0}
        max={10}
        step={0.5}
        value={scores[0]}
        valueDisplay="none"
        onChange={(value: number) => onScore(value)}
      />
    </div>
  );
}

function Comparison({bids, mine, pickedId, isPhone, onScore}: {
  bids: Bid[];
  mine: MyScores;
  pickedId: string | null;
  isPhone: boolean;
  onScore: (bid: Bid, criterion: CriterionId, score: number) => void;
}) {
  const columns = \`\${isPhone ? '104px' : '136px'} repeat(\${bids.length}, minmax(0, 1fr))\`;
  return (
    <section aria-label="Side by side" {...stylex.props(s.card)}>
      <div style={{gridTemplateColumns: columns}} {...stylex.props(s.table)}>
        <span {...stylex.props(s.headCell)} style={{paddingInlineStart: 16}}>
          <span {...stylex.props(s.note)}>Mean score</span>
        </span>
        {bids.map(bid => (
          <span key={bid.id} {...stylex.props(s.headCell, bid.id === pickedId && !isPhone && s.cellOn)}>
            {bid.name}
          </span>
        ))}
      </div>
      {CRITERIA.map(criterion => {
        const best = bestMean(criterion.id, mine);
        return (
          <div key={criterion.id} style={{...toneOf(criterion.id), gridTemplateColumns: columns}} {...stylex.props(s.table)}>
            <span {...stylex.props(s.rowCell)}>
              <span {...stylex.props(s.swatch)} />
              {criterion.name}
            </span>
            {bids.map(bid => {
              const scores = scoresOf(bid, criterion.id, mine);
              const mean = meanOf(bid, criterion.id, mine);
              const isSplit = Math.max(...scores) - Math.min(...scores) >= 2;
              return (
                <Popover
                  key={bid.id}
                  label={\`\${bid.name}, \${criterion.name}\`}
                  width={288}
                  placement="below"
                  content={
                    <ScoreDetail
                      bid={bid}
                      criterion={criterion}
                      mine={mine}
                      onScore={score => onScore(bid, criterion.id, score)}
                    />
                  }>
                  {trigger => (
                    <button
                      type="button"
                      {...trigger}
                      aria-label={\`\${bid.name}, \${criterion.name}: \${tenth(mean)}. \${bid.marks[criterion.id].fact}\${isSplit ? '. Reviewers disagree' : ''}\`}
                      {...stylex.props(s.cell, bid.id === pickedId && !isPhone && s.cellOn)}>
                      <span {...stylex.props(s.score, mean === best && s.scoreBest, isSplit && s.split)}>
                        {tenth(mean)}
                      </span>
                      <span {...stylex.props(s.fact)}>{bid.marks[criterion.id].fact}</span>
                    </button>
                  )}
                </Popover>
              );
            })}
          </div>
        );
      })}
      {(['Could add cost', 'Still missing'] as const).map(title => (
        <div key={title} style={{gridTemplateColumns: columns}} {...stylex.props(s.table)}>
          <span {...stylex.props(s.rowCell)}>{title}</span>
          {bids.map(bid => {
            const isMissing = title === 'Still missing';
            const text = isMissing ? (bid.openItem ?? 'Nothing') : bid.risk;
            return (
              <span
                key={bid.id}
                {...stylex.props(s.cell, s.cellPlain, bid.id === pickedId && !isPhone && s.cellOn)}>
                <span {...stylex.props(isMissing && bid.openItem != null ? s.bad : s.fact)}>{text}</span>
              </span>
            );
          })}
        </div>
      ))}
    </section>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--pb-brand)" />
      <g fill="none" stroke="var(--pb-on-brand)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 7v14M10.5 21h7M7 10.5l14-2.4" />
        <path d="M4.8 16.4L7 10.5l2.2 5.9a2.6 2.6 0 0 1-4.4 0ZM18.8 14L21 8.1l2.2 5.9a2.6 2.6 0 0 1-4.4 0Z" />
      </g>
    </svg>
  );
}

export default function ProcurementBidEvaluator() {
  const isDocked = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [weights, setWeights] = useState<Weights>(AGREED);
  const [mine, setMine] = useState<MyScores>({});
  const [focus, setFocus] = useState<CriterionId | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);

  const ranked = rank(weights, mine);
  const [first, second] = ranked;
  const margin = first.total - second.total;
  const sent = BIDS.find(bid => bid.id === sentId);

  // The weight with the least room to move is the one worth arguing about.
  const closest = CRITERIA.map(criterion => ({criterion, flip: flipOf(weights, criterion.id, mine, first.bid)}))
    .filter((item): item is {criterion: (typeof CRITERIA)[number]; flip: Flip} => item.flip != null)
    .sort(
      (a, b) =>
        Math.abs(a.flip.value - weights[a.criterion.id]) - Math.abs(b.flip.value - weights[b.criterion.id]),
    )[0];

  const compared = isPhone
    ? [first.bid, BIDS.find(bid => bid.id === pickedId && bid !== first.bid) ?? second.bid]
    : ranked.map(item => item.bid);

  const send = () => {
    if (reason.trim() === '') {
      setIsReasonMissing(true);
      return;
    }
    setSentId(first.bid.id);
    setIsDialogOpen(false);
  };

  const panel = (
    <WeightsPanel weights={weights} mine={mine} leader={first.bid} onWeights={setWeights} onFocus={setFocus} />
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1}>
                Bus tracking bids
              </Heading>
              <span {...stylex.props(s.spring)} />
              {sent != null ? (
                <>
                  <span {...stylex.props(s.picked)}>
                    <Icon icon={CheckIcon} size="sm" color="inherit" />
                    {isPhone ? sent.name : \`\${sent.name} recommended\`}
                  </span>
                  <Button variant="secondary" label="Undo" onClick={() => setSentId(null)} />
                </>
              ) : (
                <Button
                  variant="primary"
                  label={isPhone ? 'Recommend' : \`Recommend \${first.bid.name}\`}
                  onClick={() => {
                    setIsReasonMissing(false);
                    setIsDialogOpen(true);
                  }}
                />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isDocked ? (
            <LayoutPanel width={328} padding={4} hasDivider label="Weights">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div aria-live="polite">
                <h2 {...stylex.props(s.lead)}>
                  {margin < 0.05
                    ? \`\${first.bid.name} and \${second.bid.name} are level\`
                    : \`\${first.bid.name} leads by \${tenth(margin)} points\`}
                </h2>
                <p {...stylex.props(s.leadNote)}>
                  {closest == null
                    ? 'No single weight changes the winner.'
                    : \`\${closest.flip.winner.name} wins if \${closest.criterion.name.toLowerCase()} \${closest.flip.isUp ? 'rises' : 'drops'} to \${closest.flip.value}%.\`}
                </p>
              </div>
              <Ranking
                ranked={ranked}
                weights={weights}
                mine={mine}
                focus={focus}
                pickedId={pickedId}
                onPick={id => setPickedId(id === pickedId ? null : id)}
              />
              {!isDocked && <div {...stylex.props(s.card, s.cardPad)}>{panel}</div>}
              <Comparison
                bids={compared}
                mine={mine}
                pickedId={pickedId}
                isPhone={isPhone}
                onScore={(bid, criterion, score) => setMine(list => ({...list, [cellKey(bid.id, criterion)]: score}))}
              />
            </div>
          </LayoutContent>
        }
      />

      <Dialog isOpen={isDialogOpen} onOpenChange={setIsDialogOpen} width={480} purpose="form">
        <Layout
          height="auto"
          header={
            <DialogHeader title={\`Recommend \${first.bid.name}\`} onOpenChange={open => setIsDialogOpen(open)} />
          }
          content={
            <LayoutContent>
              <div style={PALETTE} {...stylex.props(s.dialogBody)}>
                <dl {...stylex.props(s.facts)}>
                  <div>
                    <dt {...stylex.props(s.note)}>Score</dt>
                    <dd {...stylex.props(s.factBig)}>{tenth(first.total)}</dd>
                  </div>
                  <div>
                    <dt {...stylex.props(s.note)}>Price</dt>
                    <dd {...stylex.props(s.factBig)}>{millions(first.bid.bid)}</dd>
                  </div>
                  <div>
                    <dt {...stylex.props(s.note)}>Worst case</dt>
                    <dd {...stylex.props(s.factBig, first.bid.worst > BUDGET && s.bad)}>
                      {millions(first.bid.worst)}
                    </dd>
                  </div>
                </dl>
                {first.bid.openItem != null && (
                  <Banner
                    status="warning"
                    title={first.bid.openItem}
                    description="They cannot sign until this is fixed."
                  />
                )}
                <TextArea
                  label="Why this bid"
                  placeholder={\`\${first.bid.name} beats \${second.bid.name} because\`}
                  rows={3}
                  value={reason}
                  onChange={value => setReason(value)}
                  status={
                    isReasonMissing && reason.trim() === ''
                      ? {type: 'error', message: 'The board needs a reason'}
                      : undefined
                  }
                />
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider>
              <div {...stylex.props(s.actions)}>
                <Button variant="secondary" label="Cancel" onClick={() => setIsDialogOpen(false)} />
                <Button variant="primary" label="Send to the board" onClick={send} />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>
    </div>
  );
}
`;export{e as default};