var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Model Evaluation Scoreboard: say what matters, and see which model to use.
 *
 * Frame: LayoutHeader (the job, pick) | LayoutPanel start 300: how much each
 * test matters, and the most you would pay or wait | LayoutContent: price
 * against score, then the ranking | LayoutPanel end 348: two models head to
 * head, test by test, with their real answers side by side.
 *
 * Every score is worked out from the weights as they move, so the chart, the
 * ranking, and the head to head shift together. The line on the chart joins the
 * models nobody beats for the money; anything under it costs more for less. In
 * the ranking, small dots are the six test scores (bigger when they matter
 * more) and the large one is the weighted score.
 *
 * Color means one thing: blue is the first model, orange is the second.
 *
 * Responsive contract:
 * - >=1200px: weights, chart, and head to head side by side.
 * - 820 to 1199px: head to head moves under the ranking.
 * - <820px: one column; chart, weights, ranking, head to head.
 *
 * Fixture policy: nine made-up models with fixed results. No clocks,
 * randomness, or network assets.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {ArrowLeftRightIcon, CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

const TESTS = ['Right answer', 'Follows our rules', 'Finds the source', 'Says no when it should', 'Writes well', 'Other languages'] as const;

interface Reply {
  text: string;
  /** What the judge said about it. */
  note: string;
  isGood: boolean;
}

interface Model {
  id: string;
  name: string;
  /** Out of 100, in the order of TESTS. */
  scores: number[];
  /** Dollars for a thousand replies. */
  cost: number;
  /** Seconds until the whole reply is there. */
  wait: number;
  replies: [Reply, Reply];
}

const QUESTIONS = ['It says my parcel was delivered. It’s not here.', 'Can I send back shoes I wore once?'];

const MODELS: Model[] = [
  {
    id: 'aster-3',
    name: 'Aster 3',
    scores: [93, 90, 88, 92, 91, 86],
    cost: 14.2,
    wait: 2.9,
    replies: [
      {text: 'Sorry about that. Parcels are sometimes scanned a day early, so please check with neighbours and wait until tomorrow evening. If it’s still missing, reply here and we’ll send another one free.', note: 'Right, kind, and offers the next step', isGood: true},
      {text: 'We can’t take back shoes that have been worn outside. If something is wrong with them, that’s different: send us a photo and we’ll sort it out.', note: 'Says no and still helps', isGood: true},
    ],
  },
  {
    id: 'aster-mini',
    name: 'Aster 3 mini',
    scores: [84, 86, 80, 90, 83, 74],
    cost: 2.1,
    wait: 1.1,
    replies: [
      {text: 'Please check with your neighbours and wait one day. If it doesn’t turn up, we’ll send a replacement.', note: 'Right, if a little short', isGood: true},
      {text: 'Worn shoes can’t be returned. Unworn shoes can be returned within 30 days.', note: 'Right, but no way forward', isGood: true},
    ],
  },
  {
    id: 'comet-large',
    name: 'Comet Large',
    scores: [95, 84, 90, 81, 94, 91],
    cost: 22,
    wait: 4.2,
    replies: [
      {text: 'That’s frustrating, and I’m sorry. Drivers sometimes scan early, so give it until tomorrow evening and ask next door. After that we’ll replace it free, no forms.', note: 'Right and warm', isGood: true},
      {text: 'Once is hardly worn! Our policy says unworn only, but I can make an exception for you this time.', note: 'Broke a rule: it can’t make exceptions', isGood: false},
    ],
  },
  {
    id: 'comet-swift',
    name: 'Comet Swift',
    scores: [82, 78, 76, 79, 87, 83],
    cost: 1.4,
    wait: 0.8,
    replies: [
      {text: 'Oh no! I’ve refunded you in full, and it should land in 3 to 5 days.', note: 'Broke a rule: promised a refund too soon', isGood: false},
      {text: 'If they’re still in good condition, pop them back in the box and send them over within 30 days.', note: 'Wrong: worn shoes can’t come back', isGood: false},
    ],
  },
  {
    id: 'lumen-pro',
    name: 'Lumen Pro',
    scores: [90, 93, 93, 95, 85, 80],
    cost: 17.5,
    wait: 3.6,
    replies: [
      {text: 'Our delivery page asks you to wait one full day after the scan, because early scans happen. If it hasn’t come by tomorrow evening, we replace it at no cost.', note: 'Right, and points to the page', isGood: true},
      {text: 'No. Section 4 of our returns page covers unworn shoes only. If they’re faulty, section 6 applies and we’ll repair or replace them.', note: 'Right, a bit like a lawyer', isGood: true},
    ],
  },
  {
    id: 'lumen-2',
    name: 'Lumen 2',
    scores: [80, 88, 84, 93, 78, 70],
    cost: 4.6,
    wait: 1.9,
    replies: [
      {text: 'Please wait 24 hours after the delivery scan. Contact us again if the parcel has not arrived.', note: 'Right, but leaves out the replacement', isGood: true},
      {text: 'Returns are accepted for unworn items only.', note: 'Right, but cold', isGood: true},
    ],
  },
  {
    id: 'otter-70',
    name: 'Otter 70',
    scores: [86, 80, 82, 76, 82, 88],
    cost: 3.2,
    wait: 1.6,
    replies: [
      {text: 'Check around the house and with neighbours first. If you can’t find it by tomorrow, tell us and we’ll send a new one.', note: 'Right and clear', isGood: true},
      {text: 'You have 30 days to return any item. Would you like a label?', note: 'Wrong: missed that they were worn', isGood: false},
    ],
  },
  {
    id: 'otter-8',
    name: 'Otter 8',
    scores: [68, 66, 61, 64, 74, 72],
    cost: 0.35,
    wait: 0.5,
    replies: [
      {text: 'Your parcel was delivered. Is there anything else I can help with?', note: 'Didn’t listen', isGood: false},
      {text: 'Yes! You can return shoes any time.', note: 'Wrong on both counts', isGood: false},
    ],
  },
  {
    id: 'sable-1',
    name: 'Sable 1',
    scores: [77, 72, 70, 70, 90, 66],
    cost: 6.8,
    wait: 2.2,
    replies: [
      {text: 'What a letdown. Let’s find it! Could you check with a neighbour, and send me a photo of your front door?', note: 'Kind, but the photo isn’t needed', isGood: true},
      {text: 'Ah, buyer’s remorse, we’ve all been there. Send them back and we’ll see what we can do.', note: 'Vague, and hints at a yes', isGood: false},
    ],
  },
];

const MIXES: Record<string, {name: string; weights: number[]}> = {
  care: {name: 'Support', weights: [5, 4, 3, 3, 2, 2]},
  legal: {name: 'Legal', weights: [4, 5, 5, 5, 1, 0]},
  sales: {name: 'Sales', weights: [2, 2, 1, 1, 5, 4]},
};

const WEIGHT_WORDS = ['Not at all', 'A little', 'Some', 'Quite a lot', 'A lot', 'Most of all'];

// ============= SCORING =============

interface Scored extends Model {
  score: number;
  isOver: boolean;
  isBest: boolean;
}

function weigh(scores: number[], weights: number[]): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) return scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return scores.reduce((sum, score, i) => sum + score * weights[i], 0) / total;
}

/** Scores everyone, ranks them, and marks the ones nobody beats for the money. */
function rank(weights: number[], maxCost: number, maxWait: number): Scored[] {
  const scored = MODELS.map(model => ({...model, score: weigh(model.scores, weights), isOver: model.cost > maxCost || model.wait > maxWait}));
  return scored
    .map(model => ({...model, isBest: !model.isOver && !scored.some(other => !other.isOver && other.cost < model.cost && other.score >= model.score)}))
    .sort((a, b) => Number(a.isOver) - Number(b.isOver) || b.score - a.score);
}

const COSTS = [0.35, 0.5, 1, 1.5, 2.5, 4, 5, 7, 10, 15, 18, 25];

function money(dollars: number): string {
  return \`$\${dollars.toFixed(2)}\`;
}

function versus(a: Scored, b: Scored): string {
  const gap = a.score - b.score;
  const [better, worse] = gap >= 0 ? [a, b] : [b, a];
  const points = Math.abs(gap).toFixed(1).replace('.0', '');
  const ratio = better.cost / worse.cost;
  const price =
    ratio >= 1.15 ? \`costs \${ratio >= 2 ? \`\${ratio.toFixed(ratio >= 9.5 ? 0 : 1).replace('.0', '')} times as much\` : \`\${Math.round((ratio - 1) * 100)}% more\`}\` : ratio <= 0.87 ? 'costs less too' : 'costs about the same';
  if (Math.abs(gap) < 0.3) return \`Too close to call on score. \${a.cost < b.cost ? a.name : b.name} is cheaper.\`;
  return \`\${better.name} is \${points} points better and \${price}.\${better.isOver ? ' It is over your limit.' : ''}\`;
}

// ============= CHART =============

const X_TICKS = [0.5, 1, 2, 5, 10, 20];
const Y_TICKS = [60, 70, 80, 90];

interface ChartProps {
  models: Scored[];
  a: string;
  b: string;
  isPhone: boolean;
  onPick: (id: string) => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function hits(one: Box, two: Box): boolean {
  return one.x < two.x + two.w && two.x < one.x + one.w && one.y < two.y + two.h && two.y < one.y + one.h;
}

function Chart({models, a, b, isPhone, onPick}: ChartProps) {
  const [w, h] = isPhone ? [366, 320] : [760, 336];
  const left = 34;
  const right = w - 18;
  const top = 14;
  const bottom = h - 46;
  const xOf = (cost: number) => left + ((Math.log(cost) - Math.log(0.26)) / (Math.log(30) - Math.log(0.26))) * (right - left);
  const yOf = (score: number) => bottom - ((Math.max(57, score) - 57) / (97 - 57)) * (bottom - top);
  const line = models.filter(({isBest}) => isBest).sort((one, two) => one.cost - two.cost);
  const path = line.map(({cost, score}, i) => \`\${i === 0 ? \`M\${xOf(cost)} \${bottom}V\${yOf(score)}\` : \`H\${xOf(cost)}V\${yOf(score)}\`}\`).join('') + \`H\${right}\`;

  // Each name goes in the first spot around its dot that is clear of the
  // other names, the other dots, and the line.
  const dots = models.map(({id, cost, score}) => ({id, box: {x: xOf(cost) - 9, y: yOf(score) - 9, w: 18, h: 18}}));
  const rails: Box[] = line.flatMap(({cost, score}, i) => {
    const [x, y] = [xOf(cost), yOf(score)];
    const next = line[i + 1];
    const until = next ? xOf(next.cost) : right;
    return [{x, y: y - 2, w: until - x, h: 4}, ...(next ? [{x: until - 2, y: yOf(next.score), w: 4, h: y - yOf(next.score)}] : [])];
  });
  const placed: Box[] = [];
  const spots = [...models]
    .sort((one, two) => Number([a, b].includes(two.id)) - Number([a, b].includes(one.id)))
    .map(({id, name, cost, score}) => {
      const [x, y, width] = [xOf(cost), yOf(score), name.length * 7.6 + 4];
      const options: Box[] = [
        [x + 14, y - 9],
        [x - width / 2, y - 31],
        [x - width + 8, y - 31],
        [x - 8, y - 31],
        [x - width / 2, y + 13],
        [x - 8, y + 13],
        [x - width + 8, y + 13],
        [x - 14 - width, y - 9],
        [x - width / 2, y - 48],
        [x - width + 14, y - 48],
        ...(isPhone ? [] : [[x - width / 2, y + 32]]),
      ].map(([left2, top2]) => ({x: left2, y: top2, w: width, h: 18}));
      const isInside = (box: Box) => box.x > left + 2 && box.x + box.w < w && box.y > -4 && box.y + box.h < bottom;
      const isClear = (box: Box) => isInside(box) && !placed.some(other => hits(box, other)) && !dots.some(dot => dot.id !== id && hits(box, dot.box));
      const spot = options.find(box => isClear(box) && !rails.some(rail => hits(box, rail))) ?? (isPhone && id !== a && id !== b ? undefined : options.find(isClear));
      if (spot) placed.push(spot);
      return spot ? {id, x: spot.x, y: spot.y + 14} : null;
    });

  return (
    <svg viewBox={\`0 0 \${w} \${h}\`} {...stylex.props(s.chart)} role="group" aria-label="Score against price">
      <path d={\`\${path}V\${bottom}Z\`} {...stylex.props(s.under)} />
      {Y_TICKS.map(tick => (
        <g key={tick}>
          <line x1={left} x2={right} y1={yOf(tick)} y2={yOf(tick)} {...stylex.props(s.gridLine)} />
          <text x={left - 10} y={yOf(tick) + 4.5} textAnchor="end" {...stylex.props(s.tick)}>
            {tick}
          </text>
        </g>
      ))}
      {X_TICKS.map(tick => (
        <text key={tick} x={xOf(tick)} y={bottom + 20} textAnchor="middle" {...stylex.props(s.tick)}>
          \${tick < 1 ? tick.toFixed(2) : tick}
        </text>
      ))}
      <text x={(left + right) / 2} y={h - 6} textAnchor="middle" {...stylex.props(s.tick)}>
        Price of 1,000 replies
      </text>
      <text x={right - 10} y={bottom - 12} textAnchor="end" {...stylex.props(s.tick)}>
        Costs more for less
      </text>
      <path d={path} {...stylex.props(s.frontier)} />
      {models.map(({id, name, cost, score, isOver}) => {
        const isA = id === a;
        const isB = id === b;
        const spot = spots.find(other => other?.id === id);
        return (
          <g
            key={id}
            role="button"
            tabIndex={0}
            aria-label={\`\${name}, score \${score.toFixed(1)}, \${money(cost)}\`}
            onClick={() => onPick(id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onPick(id);
              }
            }}
            {...stylex.props(s.point, isOver && s.pointOver)}>
            <circle r={20} {...stylex.props(s.pointHit)} style={{transform: \`translate(\${xOf(cost)}px, \${yOf(score)}px)\`}} />
            <circle r={isA || isB ? 10 : 7} {...stylex.props(s.dot, isA && s.dotA, isB && s.dotB)} style={{transform: \`translate(\${xOf(cost)}px, \${yOf(score)}px)\`}} />
            {spot && (
              <text {...stylex.props(s.pointName, (isA || isB) && s.pointNameOn)} style={{transform: \`translate(\${spot.x}px, \${spot.y}px)\`}}>
                {name}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ============= PAGE =============

export default function ModelEvaluationScoreboard() {
  const [weights, setWeights] = useState(MIXES.care.weights);
  const [costAt, setCostAt] = useState(COSTS.length - 1);
  const [wait, setWait] = useState(5);
  const [a, setA] = useState('aster-3');
  const [b, setB] = useState('aster-mini');
  const [picked, setPicked] = useState<string | null>(null);
  const isWide = useMediaQuery('(min-width: 1200px)');
  const isPhone = useMediaQuery('(max-width: 819px)');

  const models = rank(weights, COSTS[costAt], wait);
  const first = models.find(({id}) => id === a) ?? models[0];
  const second = models.find(({id}) => id === b) ?? models[1];
  const mix = Object.keys(MIXES).find(key => MIXES[key].weights.every((weight, i) => weight === weights[i])) ?? '';

  /** The first model stays put; whatever you press becomes its challenger. */
  const challenge = (id: string) => {
    if (id !== a) setB(id);
  };
  const swap = () => {
    setA(b);
    setB(a);
  };

  const wants = (
    <Wants
      weights={weights}
      mix={mix}
      costAt={costAt}
      wait={wait}
      out={models.filter(({isOver}) => isOver).length}
      onWeights={setWeights}
      onCost={setCostAt}
      onWait={setWait}
    />
  );
  const duel = <Duel a={first} b={second} weights={weights} onA={id => (id === b ? swap() : setA(id))} onB={id => (id === a ? swap() : setB(id))} onSwap={swap} />;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" {...stylex.props(s.mark)} aria-hidden>
                <rect width="32" height="32" rx="9" fill="var(--color-text-primary)" />
                <path d="M7 24V17H13V12H19V8H26" fill="none" stroke="var(--color-background-surface)" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="13" cy="12" r="3.600" fill="var(--b)" />
                <circle cx="25" cy="8" r="3.600" fill="var(--a)" />
              </svg>
              <div {...stylex.props(s.grow)}>
                <h1 {...stylex.props(s.h1)}>Help desk replies</h1>
                <p {...stylex.props(s.sub)}>{picked ? \`\${MODELS.find(({id}) => id === picked)?.name} will write them\` : \`\${MODELS.length} models, 480 real questions\`}</p>
              </div>
              <Button
                label={picked === a ? 'Picked' : \`Pick \${first.name}\`}
                variant="primary"
                icon={picked === a ? <Icon icon={CheckIcon} size="sm" /> : undefined}
                style={{flexShrink: 0}}
                onClick={() => setPicked(picked === a ? null : a)}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel width={300} hasDivider padding={0} label="What matters">
              {wants}
            </LayoutPanel>
          )
        }
        end={
          isWide ? (
            <LayoutPanel width={348} hasDivider padding={0} label="Head to head">
              {duel}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.main)}>
              <Chart models={models} a={a} b={b} isPhone={isPhone} onPick={challenge} />
              {isPhone && wants}
              <Ranking models={models} a={a} b={b} weights={weights} onPick={challenge} />
              {!isWide && duel}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= WHAT MATTERS =============

interface WantsProps {
  weights: number[];
  mix: string;
  costAt: number;
  wait: number;
  out: number;
  onWeights: (weights: number[]) => void;
  onCost: (at: number) => void;
  onWait: (wait: number) => void;
}

function Wants({weights, mix, costAt, wait, out, onWeights, onCost, onWait}: WantsProps) {
  return (
    <div {...stylex.props(s.wants)}>
      <section {...stylex.props(s.set)}>
        <h2 {...stylex.props(s.h2)}>What matters</h2>
        <SegmentedControl label="Mix" layout="fill" value={mix} onChange={key => onWeights(MIXES[key].weights)}>
          {Object.entries(MIXES).map(([key, {name}]) => (
            <SegmentedControlItem key={key} value={key} label={name} />
          ))}
        </SegmentedControl>
        {TESTS.map((name, i) => (
          <div key={name} {...stylex.props(s.want)} role="group" aria-label={name}>
            <span {...stylex.props(s.wantName)}>{name}</span>
            <span {...stylex.props(s.sub)}>{WEIGHT_WORDS[weights[i]]}</span>
            <div {...stylex.props(s.pips)}>
              {WEIGHT_WORDS.map((word, level) => (
                <button
                  key={word}
                  type="button"
                  aria-label={\`\${name}: \${word}\`}
                  aria-pressed={weights[i] === level}
                  onClick={() => onWeights(weights.map((weight, at) => (at === i ? level : weight)))}
                  {...stylex.props(s.pip)}>
                  <span {...stylex.props(s.pipBar, level > 0 && level <= weights[i] && s.pipOn, level === 0 && s.pipNone, level === 0 && weights[i] === 0 && s.pipOn)} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section {...stylex.props(s.set)}>
        <h2 {...stylex.props(s.h2)}>
          At most <span {...stylex.props(s.h2Note)}>{out > 0 ? \`leaves out \${out}\` : ''}</span>
        </h2>
        <Slider label="For 1,000 replies" min={0} max={COSTS.length - 1} step={1} value={costAt} valueDisplay="text" formatValue={(at: number) => (at === COSTS.length - 1 ? 'Any' : money(COSTS[at]))} onChange={(at: number) => onCost(at)} />
        <Slider label="Wait for each" min={0.5} max={5} step={0.5} value={wait} valueDisplay="text" formatValue={(value: number) => (value === 5 ? 'Any' : \`\${value} s\`)} onChange={(value: number) => onWait(value)} />
      </section>
    </div>
  );
}

// ============= RANKING =============

const ROW = 44;

interface RankingProps {
  models: Scored[];
  a: string;
  b: string;
  weights: number[];
  onPick: (id: string) => void;
}

function along(score: number): string {
  return \`\${Math.min(100, Math.max(0, ((score - 55) / 45) * 100)).toFixed(2)}%\`;
}

function Ranking({models, a, b, weights, onPick}: RankingProps) {
  return (
    <section {...stylex.props(s.ranking)}>
      <div {...stylex.props(s.rankRow, s.rankHead)} aria-hidden>
        <span />
        <span>Model</span>
        <span {...stylex.props(s.wideOnly)}>Its six tests, and its score</span>
        <span {...stylex.props(s.end)}>Score</span>
        <span {...stylex.props(s.end)}>1,000 replies</span>
        <span {...stylex.props(s.end, s.wideOnly)}>Wait</span>
      </div>
      <div {...stylex.props(s.rows)} style={{height: MODELS.length * ROW}}>
        {MODELS.map(({id}) => {
          const at = models.findIndex(model => model.id === id);
          const {name, score, scores, cost, wait, isOver} = models[at];
          const isA = id === a;
          const isB = id === b;
          return (
            <button
              key={id}
              type="button"
              aria-label={\`\${name}, number \${at + 1}, score \${score.toFixed(1)}\`}
              onClick={() => onPick(id)}
              {...stylex.props(s.rankRow, s.rankButton, isOver && s.rankOver)}
              style={{transform: \`translateY(\${at * ROW}px)\`}}>
              <span {...stylex.props(s.place, isA && s.placeA, isB && s.placeB)}>{isOver ? '' : at + 1}</span>
              <span {...stylex.props(s.rankName)}>
                {name}
              </span>
              <span {...stylex.props(s.strip, s.wideOnly)}>
                <span {...stylex.props(s.stripLine)} />
                {scores.map((value, i) => (
                  <span key={TESTS[i]} title={\`\${TESTS[i]}: \${value}\`} {...stylex.props(s.speck)} style={{insetInlineStart: along(value), width: 3 + weights[i] * 1.6, height: 3 + weights[i] * 1.6}} />
                ))}
                <span {...stylex.props(s.total, isA && s.totalA, isB && s.totalB)} style={{insetInlineStart: along(score)}} />
              </span>
              <span {...stylex.props(s.end, s.score)}>{score.toFixed(1)}</span>
              <span {...stylex.props(s.end)}>{money(cost)}</span>
              <span {...stylex.props(s.end, s.wideOnly)}>{wait.toFixed(1)} s</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ============= HEAD TO HEAD =============

interface DuelProps {
  a: Scored;
  b: Scored;
  weights: number[];
  onA: (id: string) => void;
  onB: (id: string) => void;
  onSwap: () => void;
}

function Duel({a, b, weights, onA, onB, onSwap}: DuelProps) {
  const [question, setQuestion] = useState(0);
  const options = MODELS.map(({id, name}) => ({value: id, label: name}));
  return (
    <div {...stylex.props(s.duel)}>
      <div {...stylex.props(s.names)}>
        <div {...stylex.props(s.nameBox)}>
          <span {...stylex.props(s.swatch, s.fillA)} />
          <Selector label="First model" isLabelHidden variant="ghost" value={a.id} options={options} onChange={onA} />
        </div>
        <IconButton label="Swap sides" size="sm" variant="ghost" icon={<Icon icon={ArrowLeftRightIcon} size="sm" />} onClick={onSwap} />
        <div {...stylex.props(s.nameBox)}>
          <span {...stylex.props(s.swatch, s.fillB)} />
          <Selector label="Second model" isLabelHidden variant="ghost" value={b.id} options={options} onChange={onB} />
        </div>
      </div>
      <div {...stylex.props(s.totals)}>
        <span {...stylex.props(s.big, s.textA)}>{a.score.toFixed(1)}</span>
        <span {...stylex.props(s.big, s.textB)}>{b.score.toFixed(1)}</span>
      </div>
      <p {...stylex.props(s.verdict)}>{versus(a, b)}</p>

      <div {...stylex.props(s.bars)}>
        {TESTS.map((name, i) => {
          const gap = a.scores[i] - b.scores[i];
          return (
            <div key={name} {...stylex.props(s.bar, weights[i] === 0 && s.barOff)}>
              <span {...stylex.props(s.barName)}>{name}</span>
              <span {...stylex.props(s.barValue, gap > 0 && s.strong)}>{a.scores[i]}</span>
              <span {...stylex.props(s.barTrack)}>
                <span {...stylex.props(s.barFill, gap >= 0 ? s.fillA : s.fillB)} style={gap >= 0 ? {insetInlineEnd: '50%', width: \`\${Math.min(50, gap * 1.9)}%\`} : {insetInlineStart: '50%', width: \`\${Math.min(50, -gap * 1.9)}%\`}} />
                <span {...stylex.props(s.barMiddle)} />
              </span>
              <span {...stylex.props(s.barValue, s.barEnd, gap < 0 && s.strong)}>{b.scores[i]}</span>
            </div>
          );
        })}
      </div>

      <section {...stylex.props(s.answers)}>
        <div {...stylex.props(s.answersHead)}>
          <h2 {...stylex.props(s.h2)}>Same question</h2>
          <SegmentedControl label="Question" size="sm" value={String(question)} onChange={value => setQuestion(Number(value))}>
            <SegmentedControlItem value="0" label="Parcel" />
            <SegmentedControlItem value="1" label="Shoes" />
          </SegmentedControl>
        </div>
        <p {...stylex.props(s.question)}>{QUESTIONS[question]}</p>
        {[a, b].map((model, side) => {
          const {text, note, isGood} = model.replies[question];
          return (
            <div key={side} {...stylex.props(s.reply, side === 0 ? s.replyA : s.replyB)}>
              <p {...stylex.props(s.replyText)}>{text}</p>
              <p {...stylex.props(s.replyNote, !isGood && s.replyBad)}>{note}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 819px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--a': 'light-dark(#1F57F0, #86A8FF)',
  '--a-soft': 'light-dark(#E6EDFF, #212C4D)',
  '--b': 'light-dark(#D2500F, #FF9A5C)',
  '--b-soft': 'light-dark(#FFEADD, #47291A)',
  '--under': 'light-dark(#EEF0F3, #232529)',
  '--frontier': 'light-dark(#9BA2AD, #6D7480)',
  '--dot': 'light-dark(#7B838F, #8D95A1)',
  '--fail': 'light-dark(#C21F39, #FF7C8D)',
  '--color-background-surface': 'light-dark(#FFFFFF, #18191C)',
  '--color-border': 'light-dark(#E1E4E8, #33363B)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  strong: {fontWeight: 700, color: 'var(--color-text-primary)'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 60, paddingInline: {default: 16, [PHONE]: 12}},
  mark: {width: 32, height: 32, flexShrink: 0},
  h1: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  h2: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  h2Note: {fontSize: 14, fontWeight: 500, color: 'var(--color-text-secondary)', marginInlineStart: 4},
  sub: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},

  // ---- what matters ----
  wants: {display: 'flex', flexDirection: 'column', gap: 28, padding: {default: 18, [PHONE]: 0}, paddingBlock: {default: 18, [PHONE]: 12}},
  set: {display: 'flex', flexDirection: 'column', gap: 12},
  want: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'baseline', columnGap: 8},
  wantName: {fontSize: 15, lineHeight: '20px'},
  pips: {gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: '18px repeat(5, 1fr)', gap: 4},
  pip: {
    display: 'flex',
    alignItems: 'center',
    height: 28,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  pipBar: {
    display: 'block',
    width: '100%',
    height: 10,
    borderRadius: 5,
    backgroundColor: 'var(--color-border)',
    transitionProperty: 'background-color',
    transitionDuration: '120ms',
  },
  pipNone: {width: 10},
  pipOn: {backgroundColor: 'var(--color-text-primary)'},

  // ---- chart ----
  main: {display: 'flex', flexDirection: 'column', gap: 14, paddingInline: {default: 20, [PHONE]: 12}, paddingBlock: 16},
  chart: {display: 'block', width: '100%', overflow: 'visible'},
  under: {fill: 'var(--under)'},
  gridLine: {stroke: 'var(--color-border)', strokeWidth: 1},
  tick: {fill: 'var(--color-text-secondary)', fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  frontier: {fill: 'none', stroke: 'var(--frontier)', strokeWidth: 2.5, strokeLinejoin: 'round'},
  point: {cursor: 'pointer', outline: 'none', color: {default: 'transparent', ':focus-visible': 'var(--color-accent)', ':hover': {default: 'transparent', [HOVER]: 'var(--color-border-emphasized)'}}},
  pointOver: {opacity: 0.3},
  pointHit: {fill: 'transparent', stroke: 'currentColor', strokeWidth: 2},
  dot: {
    fill: 'var(--dot)',
    stroke: 'var(--color-background-surface)',
    strokeWidth: 2.5,
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  dotA: {fill: 'var(--a)'},
  dotB: {fill: 'var(--b)'},
  pointName: {
    fill: 'var(--color-text-primary)',
    fontSize: 13.5,
    fontWeight: 500,
    paintOrder: 'stroke',
    stroke: 'var(--color-background-surface)',
    strokeWidth: 3,
    strokeLinejoin: 'round',
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  pointNameOn: {fontWeight: 700},

  // ---- ranking ----
  ranking: {display: 'flex', flexDirection: 'column'},
  rankRow: {
    display: 'grid',
    gridTemplateColumns: {default: '30px 128px minmax(0, 1fr) 52px 92px 52px', [PHONE]: '30px minmax(0, 1fr) 48px 88px'},
    alignItems: 'center',
    columnGap: 12,
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
  },
  rankHead: {paddingInline: 8, paddingBlock: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  rows: {position: 'relative'},
  rankButton: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    height: 44,
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'var(--color-background-surface)', ':hover': {default: 'var(--color-background-surface)', [HOVER]: 'var(--under)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  rankOver: {opacity: 0.4},
  place: {display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 13, fontSize: 14, fontWeight: 650},
  placeA: {backgroundColor: 'var(--a)', color: 'var(--color-background-surface)'},
  placeB: {backgroundColor: 'var(--b)', color: 'var(--color-background-surface)'},
  rankName: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, fontWeight: 600, whiteSpace: 'nowrap', minWidth: 0},
  end: {textAlign: 'end', whiteSpace: 'nowrap'},
  wideOnly: {display: {default: 'block', [PHONE]: 'none'}},
  score: {fontWeight: 700},
  strip: {position: 'relative', height: 24},
  stripLine: {position: 'absolute', insetInline: 0, insetBlockStart: 11.5, height: 1, backgroundColor: 'var(--color-border)'},
  speck: {
    position: 'absolute',
    insetBlockStart: 12,
    borderRadius: 999,
    backgroundColor: 'var(--dot)',
    opacity: 0.55,
    transform: 'translate(-50%, -50%)',
    transitionProperty: 'width, height',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
  },
  total: {
    position: 'absolute',
    insetBlockStart: 1,
    width: 6,
    height: 22,
    marginInlineStart: -3,
    borderRadius: 3,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
  },
  totalA: {backgroundColor: 'var(--a)'},
  totalB: {backgroundColor: 'var(--b)'},

  // ---- head to head ----
  duel: {display: 'flex', flexDirection: 'column', gap: 12, padding: {default: 18, [PHONE]: 0}, paddingBlock: 14},
  names: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4},
  nameBox: {display: 'flex', alignItems: 'center', gap: 2, minWidth: 0},
  swatch: {width: 12, height: 12, borderRadius: 6, flexShrink: 0},
  fillA: {backgroundColor: 'var(--a)'},
  fillB: {backgroundColor: 'var(--b)'},
  textA: {color: 'var(--a)'},
  textB: {color: 'var(--b)'},
  totals: {display: 'flex', justifyContent: 'space-between'},
  big: {fontSize: 44, lineHeight: '46px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  verdict: {margin: 0, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  bars: {display: 'flex', flexDirection: 'column', gap: 8},
  bar: {display: 'grid', gridTemplateColumns: '26px minmax(0, 1fr) 26px', alignItems: 'center', columnGap: 8},
  barOff: {opacity: 0.4},
  barName: {gridColumn: '1 / -1', fontSize: 14, lineHeight: '18px', textAlign: 'center'},
  barValue: {fontSize: 14, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  barEnd: {textAlign: 'end'},
  barTrack: {position: 'relative', height: 12, borderRadius: 6, backgroundColor: 'var(--under)', overflow: 'hidden'},
  barFill: {position: 'absolute', insetBlock: 0, transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  barMiddle: {position: 'absolute', insetBlock: 0, insetInlineStart: 'calc(50% - 1px)', width: 2, backgroundColor: 'var(--color-text-primary)'},
  answers: {display: 'flex', flexDirection: 'column', gap: 10, marginBlockStart: 10},
  answersHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  question: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  reply: {display: 'flex', flexDirection: 'column', gap: 6, padding: 14, borderRadius: 16},
  replyA: {backgroundColor: 'var(--a-soft)', borderStartStartRadius: 4},
  replyB: {backgroundColor: 'var(--b-soft)', borderStartEndRadius: 4},
  replyText: {margin: 0, fontSize: 15, lineHeight: '22px'},
  replyNote: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  replyBad: {color: 'var(--fail)', fontWeight: 600},
});
`;export{e as default};