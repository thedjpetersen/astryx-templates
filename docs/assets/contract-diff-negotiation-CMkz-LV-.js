var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Negotiation Diff & Turn History. Two sides pass a contract back and forth.
 * This page shows whose turn it is, what the other side just changed, and how
 * near each number has come, then collects an answer for every change.
 *
 * Frame: LayoutHeader (mark, title, view, send) | turn strip, 2 lanes |
 * LayoutPanel start 264: clauses | LayoutContent: clause rows, their words
 * beside ours.
 *
 * Every round is kept, so picking an earlier one compares it with the round
 * before it. Only the newest round can be answered: accept their words, keep
 * ours, or counter with a third version. The answer becomes the next round.
 *
 * Responsive contract:
 * - >=1080px: clause list, two columns of text.
 * - 720-1079px: the clause list goes away, two columns stay.
 * - <720px: one column, with both sides' edits in the same paragraph.
 *
 * Fixture policy: one fictional negotiation. No clocks, randomness or network.
 */

import {useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckIcon, TriangleAlertIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type Side = 'us' | 'them';

const THEM = 'Skylark';
const ROUNDS: {side: Side; date: string}[] = [
  {side: 'them', date: '2 June'},
  {side: 'us', date: '11 June'},
  {side: 'them', date: '20 June'},
  {side: 'us', date: '1 July'},
  {side: 'them', date: '11 July'},
];
const NEWEST = ROUNDS.length;

interface Clause {
  id: string;
  name: string;
  /** The words from the round that last changed them, keyed by round. */
  words: Partial<Record<number, string>>;
  /** The number in dispute, where there is one. */
  numbers?: {unit: string; values: Partial<Record<number, number>>};
  /** A version halfway between the two, offered as a starting counter. */
  middle?: string;
  /** What they wrote next to their latest change. */
  reason?: string;
  isUnannounced?: boolean;
}

const CLAUSES: Clause[] = [
  {
    id: '4.2',
    name: 'Price increases',
    words: {
      1: 'Fees may rise once a year by no more than eight percent.',
      2: 'Fees may rise once a year by no more than three percent.',
      3: 'Fees may rise once a year by no more than six percent.',
      4: 'Fees may rise once a year by no more than four percent, with sixty days’ notice.',
      5: 'Fees may rise once a year by no more than five percent, with sixty days’ notice.',
    },
    numbers: {unit: '%', values: {1: 8, 2: 3, 3: 6, 4: 4, 5: 5}},
    middle: 'Fees may rise once a year by no more than four and a half percent, with sixty days’ notice.',
    reason: 'Our own hosting costs went up four percent last year.',
  },
  {
    id: '5.1',
    name: 'Uptime',
    words: {
      1: 'The Services will be up 99.5 percent of each month.',
      2: 'The Services will be up 99.95 percent of each month.',
      3: 'The Services will be up 99.9 percent of each month.',
    },
  },
  {
    id: '7.3',
    name: 'Breach notice',
    words: {
      1: 'Skylark will tell Kestrel of a data breach within seven days.',
      2: 'Skylark will tell Kestrel of a data breach within twenty-four hours.',
      3: 'Skylark will tell Kestrel of a data breach within five days.',
      4: 'Skylark will tell Kestrel of a data breach within forty-eight hours of finding it.',
      5: 'Skylark will tell Kestrel of a data breach within seventy-two hours of confirming it.',
    },
    numbers: {unit: 'hours', values: {1: 168, 2: 24, 3: 120, 4: 48, 5: 72}},
    middle: 'Skylark will tell Kestrel of a data breach within seventy-two hours of finding it.',
    reason: 'We need time to be sure it is real before we call you.',
  },
  {
    id: '9.1',
    name: 'Liability cap',
    words: {
      1: 'Each party’s total liability is limited to the fees paid in the three months before the claim.',
      2: 'Each party’s total liability is limited to the fees payable in the twenty-four months before the claim.',
      3: 'Each party’s total liability is limited to the fees paid in the six months before the claim.',
      4: 'Each party’s total liability is limited to the fees payable in the eighteen months before the claim.',
      5: 'Each party’s total liability is limited to the fees paid in the twelve months before the claim.',
    },
    numbers: {unit: 'months', values: {1: 3, 2: 24, 3: 6, 4: 18, 5: 12}},
    middle: 'Each party’s total liability is limited to the fees payable in the fifteen months before the claim.',
    reason: 'Twelve is the most our insurer will cover.',
  },
  {
    id: '9.2',
    name: 'Exceptions to the cap',
    words: {
      1: 'The cap does not apply to Kestrel’s payment obligations.',
      2: 'The cap does not apply to a breach of confidentiality, to a data breach, or to Skylark’s duties under Section 8.',
      3: 'The cap does not apply to Kestrel’s payment obligations or to a breach of confidentiality.',
      4: 'The cap does not apply to a breach of confidentiality, to a data breach, or to Skylark’s duties under Section 8.1.',
      5: 'The cap does not apply to Kestrel’s payment obligations, to a breach of confidentiality, or to Skylark’s duties under Section 8.1.',
    },
    middle: 'The cap does not apply to a breach of confidentiality or to Skylark’s duties under Section 8.1. For a data breach the cap is three times the fees payable in the twelve months before the claim.',
    reason: 'We can live with 8.1 if data breaches stay under the cap.',
  },
  {
    id: '11.2',
    name: 'Renewal',
    words: {
      1: 'The Agreement renews for two years unless either party gives one hundred and twenty days’ notice.',
      2: 'The Agreement renews for one year only if Kestrel confirms in writing.',
      3: 'The Agreement renews for one year unless either party gives ninety days’ notice.',
      4: 'The Agreement renews for one year unless either party gives thirty days’ notice.',
      5: 'The Agreement renews for one year unless either party gives sixty days’ notice.',
    },
    numbers: {unit: 'days', values: {1: 120, 3: 90, 4: 30, 5: 60}},
    middle: 'The Agreement renews for one year unless either party gives forty-five days’ notice.',
    reason: 'We plan capacity two months ahead.',
  },
  {
    id: '12.4',
    name: 'Assignment',
    words: {
      1: 'Neither party may assign this Agreement without the other’s written consent.',
      5: 'Neither party may assign this Agreement without the other’s written consent, except that Skylark may assign it to anyone who buys its business.',
    },
    middle: 'Neither party may assign this Agreement without the other’s written consent, except that either party may assign it to anyone who buys its whole business and is not a competitor of the other.',
    isUnannounced: true,
  },
  {
    id: '14.1',
    name: 'Governing law',
    words: {
      1: 'California law governs this Agreement.',
      2: 'Delaware law governs this Agreement.',
    },
  },
];

// ============= MODEL =============

type Answer = {kind: 'accept'} | {kind: 'keep'} | {kind: 'counter'; text: string};
type Answers = Record<string, Answer>;

/** The words that stood after a round. */
function wordsAt(clause: Clause, round: number): string {
  for (let step = round; step >= 1; step--) {
    const words = clause.words[step];
    if (words !== undefined) return words;
  }
  return '';
}
const changedIn = (round: number) => CLAUSES.filter(clause => clause.words[round] !== undefined);

interface Run {
  kind: 'same' | 'del' | 'ins';
  text: string;
}

/** Word-level redline. Short islands between two changes join the change. */
function redline(before: string, after: string): Run[] {
  const a = before === '' ? [] : before.split(' ');
  const b = after.split(' ');
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const chunks: {same: string[]; del: string[]; ins: string[]}[] = [{same: [], del: [], ins: []}];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const last = chunks[chunks.length - 1];
    if (i < a.length && j < b.length && a[i] === b[j]) {
      if (last.del.length + last.ins.length > 0) chunks.push({same: [a[i]], del: [], ins: []});
      else last.same.push(a[i]);
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) last.del.push(a[i++]);
    else last.ins.push(b[j++]);
  }
  return chunks.flatMap(chunk => [
    {kind: 'same' as const, text: chunk.same.join(' ')},
    {kind: 'del' as const, text: chunk.del.join(' ')},
    {kind: 'ins' as const, text: chunk.ins.join(' ')},
  ]).filter(run => run.text !== '');
}

const ANSWER_NAME: Record<Answer['kind'], string> = {
  accept: 'You accepted their words',
  keep: 'You kept your words',
  counter: 'You sent a counter',
};

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-us': 'light-dark(#0E6B77, #7FD0D8)',
  '--cw-us-bg': 'light-dark(#DDEFF1, #1B3539)',
  '--cw-them': 'light-dark(#B4500F, #FFB07A)',
  '--cw-them-bg': 'light-dark(#FCE9DB, #40291A)',
  '--cw-soft': 'light-dark(#DFECEF, #1D3235)',
  '--cw-done': 'light-dark(#0B6B3A, #83DEA8)',
} as CSSProperties;

const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 719px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';
const STRIP = {height: 92, them: 26, us: 66};

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-body)',
  },
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  // ---- turn strip ----
  strip: {
    display: 'grid',
    gridTemplateColumns: {default: '88px minmax(0, 1fr)', [PHONE]: '62px minmax(0, 1fr)'},
    marginBlockStart: 'var(--spacing-3)',
    marginBlockEnd: 'calc(-1 * var(--spacing-1))',
  },
  lanes: {position: 'relative', height: STRIP.height, fontWeight: 600},
  lane: {position: 'absolute', transform: 'translateY(-50%)'},
  laneThem: {top: STRIP.them, color: 'var(--cw-them)'},
  laneUs: {top: STRIP.us, color: 'var(--cw-us)'},
  field: {position: 'relative', height: STRIP.height},
  path: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  pathLine: {fill: 'none', stroke: 'var(--color-border-emphasized)', strokeWidth: 2},
  pathNext: {strokeDasharray: '3 5'},
  stop: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 36,
    paddingInlineStart: 4,
    paddingInlineEnd: {default: 'var(--spacing-3)', [PHONE]: 4},
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    transform: 'translate(-18px, -50%)',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: RING,
  },
  stopAt: (left: string, top: number) => ({insetInlineStart: left, top}),
  stopOnUs: {backgroundColor: 'var(--cw-us-bg)', color: 'var(--color-text-primary)', fontWeight: 600},
  stopOnThem: {backgroundColor: 'var(--cw-them-bg)', color: 'var(--color-text-primary)', fontWeight: 600},
  stopNext: {cursor: 'default', color: 'var(--color-text-primary)', fontWeight: 600},
  disc: {display: 'grid', placeItems: 'center', width: 28, height: 28, boxSizing: 'border-box', borderRadius: 'var(--radius-full)', fontSize: 13, fontWeight: 600, color: 'var(--color-background-body)'},
  discUs: {backgroundColor: 'var(--cw-us)'},
  discThem: {backgroundColor: 'var(--cw-them)'},
  discNext: {backgroundColor: 'transparent', color: 'var(--cw-us)', borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--cw-us)'},
  stopText: {display: {default: 'inline', [PHONE]: 'none'}},
  // ---- clause list ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-3)'},
  groupTitle: {display: 'flex', justifyContent: 'space-between', margin: 0, marginBlockEnd: 'var(--spacing-1)', paddingInline: 'var(--spacing-3)', fontSize: 14, lineHeight: '24px', fontWeight: 600},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) 18px',
    alignItems: 'center',
    columnGap: 'var(--spacing-1)',
    width: '100%',
    minHeight: 40,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  rowStill: {cursor: 'default', color: 'var(--color-text-secondary)', backgroundColor: 'transparent'},
  number: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  doneIcon: {display: 'grid', color: 'var(--cw-done)'},
  // ---- diff ----
  scroller: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', backgroundColor: 'var(--color-background-surface)'},
  column: {
    maxWidth: 1104,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockEnd: 'var(--spacing-8)',
  },
  heads: {
    position: 'sticky',
    top: -1,
    zIndex: 1,
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-7)',
    paddingBlock: 'var(--spacing-3)',
    fontWeight: 600,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  headsOne: {gridTemplateColumns: 'minmax(0, 1fr)'},
  headUs: {color: 'var(--cw-us)'},
  headThem: {color: 'var(--cw-them)'},
  clause: {
    paddingBlock: 'var(--spacing-5)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    scrollMarginBlockStart: 45,
  },
  clauseTop: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 44, marginBlockEnd: 'var(--spacing-1)'},
  clauseName: {margin: 0, flex: 1, minWidth: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600},
  clauseNumber: {marginInlineEnd: 'var(--spacing-2)', fontWeight: 400},
  sides: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 'var(--spacing-7)'},
  words: {margin: 0, fontFamily: SERIF, fontSize: 17, lineHeight: '29px', textWrap: 'pretty'},
  cut: {textDecorationLine: 'line-through', textDecorationThickness: 1.5},
  added: {textDecorationLine: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 4},
  byUs: {color: 'var(--cw-us)'},
  byThem: {color: 'var(--cw-them)'},
  reason: {margin: 0, marginBlockStart: 'var(--spacing-2)', fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  alert: {display: 'flex', alignItems: 'flex-start', gap: 6, margin: 0, marginBlockStart: 'var(--spacing-2)', fontSize: 14, lineHeight: '21px', fontWeight: 500, color: 'var(--cw-them)'},
  alertIcon: {display: 'grid', height: 21, alignItems: 'center'},
  answers: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-4)'},
  answered: {display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, marginInlineEnd: 'var(--spacing-2)', fontWeight: 600, color: 'var(--cw-done)'},
  counter: {display: 'grid', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-4)'},
  counterShown: {marginBlockStart: 'var(--spacing-4)', padding: 'var(--spacing-4)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--cw-us-bg)'},
  counterTitle: {marginBlockEnd: 2, fontWeight: 600, color: 'var(--cw-us)'},
  // ---- gap ----
  gap: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', flexShrink: 0},
  gapChart: {width: 116, height: 40, display: 'block', overflow: 'visible'},
  gapNumbers: {display: 'grid', minWidth: 66, fontSize: 13, lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'end'},
  gapLine: {fill: 'none', strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round'},
  sent: {display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--cw-done)', whiteSpace: 'nowrap'},
  fade: {transitionProperty: 'opacity', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  hideNarrow: {display: {default: 'block', [NARROW]: 'none'}},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M20.5 10.6A7 7 0 1 0 20.5 19.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.6" cy="15" r="2.3" fill="var(--color-on-accent)" />
    </svg>
  );
}

/** The document crossing the table: each turn lands in its side's lane. */
function TurnStrip({picked, isSent, onPick}: {picked: number; isSent: boolean; onPick: (round: number) => void}) {
  const stops = [...ROUNDS, {side: 'us' as const, date: isSent ? 'Today' : 'Your turn'}];
  const xOf = (index: number) => 4 + (index / (stops.length - 1)) * 82;
  const yOf = (side: Side) => (side === 'us' ? STRIP.us : STRIP.them);
  return (
    <div {...stylex.props(s.strip)}>
      <div aria-hidden {...stylex.props(s.lanes)}>
        <span {...stylex.props(s.lane, s.laneThem)}>{THEM}</span>
        <span {...stylex.props(s.lane, s.laneUs)}>Us</span>
      </div>
      <div {...stylex.props(s.field)}>
        <svg viewBox={\`0 0 100 \${STRIP.height}\`} preserveAspectRatio="none" aria-hidden {...stylex.props(s.path)}>
          {stops.slice(1).map((stop, index) => {
            const from = stops[index];
            const middle = (xOf(index) + xOf(index + 1)) / 2;
            return (
              <path
                key={index}
                d={\`M\${xOf(index)} \${yOf(from.side)}C\${middle} \${yOf(from.side)} \${middle} \${yOf(stop.side)} \${xOf(index + 1)} \${yOf(stop.side)}\`}
                vectorEffect="non-scaling-stroke"
                {...stylex.props(s.pathLine, index === stops.length - 2 && !isSent && s.pathNext)}
              />
            );
          })}
        </svg>
        {stops.map((stop, index) => {
          const round = index + 1;
          const left = \`\${xOf(index)}%\`;
          const top = yOf(stop.side);
          const isNext = round > NEWEST;
          const isOn = round === picked;
          if (isNext) {
            return (
              <span key={round} {...stylex.props(s.stop, s.stopNext, s.stopAt(left, top))}>
                <span {...stylex.props(s.disc, isSent ? s.discUs : s.discNext)}>{round}</span>
                <span {...stylex.props(s.stopText)}>{stop.date}</span>
              </span>
            );
          }
          return (
            <button
              key={round}
              type="button"
              aria-pressed={isOn}
              aria-label={\`Round \${round}, \${stop.side === 'us' ? 'us' : THEM}, \${stop.date}\`}
              onClick={() => onPick(round)}
              {...stylex.props(s.stop, isOn && (stop.side === 'us' ? s.stopOnUs : s.stopOnThem), s.stopAt(left, top))}>
              <span {...stylex.props(s.disc, stop.side === 'us' ? s.discUs : s.discThem)}>{round}</span>
              <span {...stylex.props(s.stopText)}>{stop.date}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Both sides' numbers over the rounds, closing in on each other. */
function GapChart({clause, until}: {clause: Clause; until: number}) {
  if (!clause.numbers) return null;
  const {unit, values} = clause.numbers;
  const points = Object.entries(values)
    .map(([round, value]) => ({round: Number(round), value: value ?? 0}))
    .filter(point => point.round <= until);
  const all = Object.values(values).filter(value => value !== undefined);
  const low = Math.min(...all);
  const high = Math.max(...all);
  const x = (round: number) => 6 + ((round - 1) / (NEWEST - 1)) * 104;
  const y = (value: number) => 34 - ((value - low) / (high - low)) * 28;
  const last = (side: Side) => [...points].reverse().find(point => ROUNDS[point.round - 1].side === side)?.value;
  const us = last('us');
  const them = last('them');
  const label = (value: number) => (unit === '%' ? \`\${value}%\` : \`\${value} \${unit}\`);
  return (
    <div {...stylex.props(s.gap)}>
      <svg viewBox="0 0 116 40" role="img" aria-label={\`We are at \${us ?? 'no number'}, \${THEM} is at \${them ?? 'no number'}\`} {...stylex.props(s.gapChart)}>
        {(['them', 'us'] as const).map(side => {
          const mine = points.filter(point => ROUNDS[point.round - 1].side === side);
          const color = side === 'us' ? 'var(--cw-us)' : 'var(--cw-them)';
          return (
            <g key={side}>
              <path d={mine.map((point, index) => \`\${index === 0 ? 'M' : 'L'}\${x(point.round)} \${y(point.value)}\`).join('')} stroke={color} {...stylex.props(s.gapLine)} />
              {mine.map((point, index) => (
                <circle key={point.round} cx={x(point.round)} cy={y(point.value)} r={index === mine.length - 1 ? 4.5 : 2.5} fill={color} />
              ))}
            </g>
          );
        })}
      </svg>
      <span {...stylex.props(s.gapNumbers)}>
        {[{side: 'us', value: us}, {side: 'them', value: them}]
          .filter(entry => entry.value !== undefined)
          .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
          .map(entry => <span key={entry.side} {...stylex.props(entry.side === 'us' ? s.byUs : s.byThem)}>{label(entry.value ?? 0)}</span>)}
      </span>
    </div>
  );
}

function Words({before, after, show, side}: {before: string; after: string; show: 'before' | 'after' | 'both'; side: Side}) {
  const runs = redline(before, after).filter(run => run.kind === 'same' || show === 'both' || (show === 'before' ? run.kind === 'del' : run.kind === 'ins'));
  const byAuthor = side === 'us' ? s.byUs : s.byThem;
  return (
    <p {...stylex.props(s.words)}>
      {runs.map((run, index) => {
        const gap = index < runs.length - 1 ? ' ' : '';
        if (run.kind === 'del') return <span key={index}><del {...stylex.props(s.cut, byAuthor)}>{run.text}</del>{gap}</span>;
        if (run.kind === 'ins') return <span key={index}><ins {...stylex.props(s.added, byAuthor)}>{run.text}</ins>{gap}</span>;
        return <span key={index}>{run.text}{gap}</span>;
      })}
    </p>
  );
}

// ============= PAGE =============

export default function ContractDiffNegotiation() {
  const isNarrow = useMediaQuery('(max-width: 1079px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [round, setRound] = useState(NEWEST);
  const [view, setView] = useState('beside');
  const [answers, setAnswers] = useState<Answers>({'4.2': {kind: 'accept'}});
  const [countering, setCountering] = useState<{id: string; text: string} | null>(null);
  const [isSent, setIsSent] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isLive = round === NEWEST;
  const side = ROUNDS[round - 1].side;
  const isBeside = view === 'beside' && !isPhone && round > 1;
  const changes = changedIn(round);
  const newest = changedIn(NEWEST);
  const agreed = CLAUSES.filter(clause => clause.words[NEWEST] === undefined);
  const left = newest.filter(clause => answers[clause.id] === undefined).length;

  function answer(id: string, value: Answer | undefined) {
    setAnswers(({[id]: _gone, ...rest}) => (value === undefined ? rest : {...rest, [id]: value}));
    setCountering(null);
  }
  function pickRound(next: number) {
    setRound(next);
    setCountering(null);
    scrollRef.current?.scrollTo({top: 0});
  }
  function jump(id: string) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = () => scrollRef.current?.querySelector(\`[data-clause="\${id}"]\`)?.scrollIntoView({block: 'start', behavior: calm ? 'auto' : 'smooth'});
    if (isLive) go();
    else {
      setRound(NEWEST);
      requestAnimationFrame(() => requestAnimationFrame(go));
    }
  }

  function answerArea(clause: Clause) {
    const given = answers[clause.id];
    if (countering?.id === clause.id) {
      return (
        <div {...stylex.props(s.counter)}>
          <TextArea label="Your counter" rows={3} value={countering.text} onChange={text => setCountering({id: clause.id, text})} hasAutoFocus />
          <div {...stylex.props(s.answers)} style={{marginBlockStart: 0}}>
            <Button variant="primary" label="Use this counter" isDisabled={countering.text.trim() === ''} onClick={() => answer(clause.id, {kind: 'counter', text: countering.text.trim()})} />
            <Button variant="ghost" label="Cancel" onClick={() => setCountering(null)} />
          </div>
        </div>
      );
    }
    if (given) {
      return (
        <>
          {given.kind === 'counter' ? (
            <div {...stylex.props(s.counterShown)}>
              <div {...stylex.props(s.counterTitle)}>Your counter</div>
              <Words before={wordsAt(clause, NEWEST)} after={given.text} show="both" side="us" />
            </div>
          ) : null}
          <div {...stylex.props(s.answers)}>
            <span {...stylex.props(s.answered)}><Icon icon={CheckIcon} size="sm" color="inherit" />{given.kind === 'counter' && !isSent ? 'Ready to send' : ANSWER_NAME[given.kind]}</span>
            {isSent ? null : <Button variant="ghost" label="Undo" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => answer(clause.id, undefined)} />}
          </div>
        </>
      );
    }
    return (
      <div {...stylex.props(s.answers)}>
        <Button variant="secondary" label="Accept theirs" onClick={() => answer(clause.id, {kind: 'accept'})} />
        <Button variant="secondary" label="Keep ours" onClick={() => answer(clause.id, {kind: 'keep'})} />
        <Button variant="secondary" label="Counter" onClick={() => setCountering({id: clause.id, text: clause.middle ?? wordsAt(clause, NEWEST)})} />
      </div>
    );
  }

  const whose = (value: number) => (ROUNDS[value - 1].side === 'us' ? 'ours' : \`from \${THEM}\`);

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.title)}>
                <h1 {...stylex.props(s.titleName)}>Skylark Cloud agreement</h1>
                <div {...stylex.props(s.quiet)}>For Kestrel Labs</div>
              </div>
              {isPhone ? null : (
                <SegmentedControl label="View" size="sm" value={view} onChange={setView}>
                  <SegmentedControlItem value="beside" label="Side by side" />
                  <SegmentedControlItem value="inline" label="Inline" />
                </SegmentedControl>
              )}
              {isSent ? (
                <span {...stylex.props(s.sent)}><Icon icon={CheckIcon} size="sm" color="inherit" />Round 6 sent</span>
              ) : (
                <Button variant="primary" label={left > 0 ? \`\${left} left\` : 'Send round 6'} isDisabled={left > 0} onClick={() => setIsSent(true)} />
              )}
            </div>
            <TurnStrip picked={round} isSent={isSent} onPick={pickRound} />
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider padding={0} width={264} label="Clauses">
              <div {...stylex.props(s.rail)}>
                <section>
                  <h2 {...stylex.props(s.groupTitle)}>Changed by {THEM}<span {...stylex.props(s.number)}>{newest.length}</span></h2>
                  {newest.map(clause => (
                    <button key={clause.id} type="button" onClick={() => jump(clause.id)} {...stylex.props(s.row)}>
                      <span {...stylex.props(s.number)}>{clause.id}</span>
                      {clause.name}
                      {answers[clause.id] ? <span {...stylex.props(s.doneIcon)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span> : <span />}
                    </button>
                  ))}
                </section>
                <section>
                  <h2 {...stylex.props(s.groupTitle)}>Already agreed<span {...stylex.props(s.number)}>{agreed.length}</span></h2>
                  {agreed.map(clause => (
                    <div key={clause.id} {...stylex.props(s.row, s.rowStill)}>
                      <span {...stylex.props(s.number)}>{clause.id}</span>
                      {clause.name}
                    </div>
                  ))}
                </section>
              </div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={scrollRef} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.column)}>
                <div {...stylex.props(s.heads, !isBeside && s.headsOne)}>
                  {isBeside ? <span {...stylex.props(ROUNDS[round - 2].side === 'us' ? s.headUs : s.headThem)}>Round {round - 1}, {whose(round - 1)}</span> : null}
                  <span {...stylex.props(side === 'us' ? s.headUs : s.headThem)}>Round {round}, {whose(round)}</span>
                </div>
                {changes.map(clause => {
                  const before = round > 1 ? wordsAt(clause, round - 1) : '';
                  const after = wordsAt(clause, round);
                  return (
                    <section key={clause.id} data-clause={clause.id} {...stylex.props(s.clause)}>
                      <div {...stylex.props(s.clauseTop)}>
                        <h2 {...stylex.props(s.clauseName)}><span {...stylex.props(s.number, s.clauseNumber)}>{clause.id}</span>{clause.name}</h2>
                        <GapChart clause={clause} until={round} />
                      </div>
                      {round === 1 ? <p {...stylex.props(s.words)}>{after}</p> : isBeside ? (
                        <div {...stylex.props(s.sides)}>
                          <Words before={before} after={after} show="before" side={side} />
                          <div>
                            <Words before={before} after={after} show="after" side={side} />
                            {isLive && clause.reason ? <p {...stylex.props(s.reason)}>“{clause.reason}”</p> : null}
                          </div>
                        </div>
                      ) : (
                        <>
                          <Words before={before} after={after} show="both" side={side} />
                          {isLive && clause.reason ? <p {...stylex.props(s.reason)}>“{clause.reason}”</p> : null}
                        </>
                      )}
                      {isLive && clause.isUnannounced ? (
                        <p {...stylex.props(s.alert)}>
                          <span {...stylex.props(s.alertIcon)}><Icon icon={TriangleAlertIcon} size="sm" color="inherit" /></span>
                          {THEM} did not mention this change in their note.
                        </p>
                      ) : null}
                      {isLive ? answerArea(clause) : null}
                    </section>
                  );
                })}
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};