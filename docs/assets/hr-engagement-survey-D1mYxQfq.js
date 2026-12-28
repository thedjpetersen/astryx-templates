var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Engagement Survey: would people recommend working here, what moves that
 * answer, and which teams feel it.
 *
 * Frame: LayoutHeader 56 (survey picker, new plan) | LayoutContent, one column
 * (recommend gauge with its history, topics by team heatmap, comment themes,
 * plans) | LayoutPanel end 368 (the chosen square: how people answered and
 * what they wrote).
 *
 * Topics are sorted by how strongly they move the recommend score, so the top
 * left of the heatmap is where work pays off. Every square opens its own answer
 * spread and quotes. Teams with fewer than five answers stay locked and only
 * count toward company totals.
 *
 * Responsive contract:
 * - >=1140px: column with the panel.
 * - <1140px: the panel sits under the heatmap.
 * - <920px: the heatmap groups twelve teams into six departments.
 * - <720px: one column throughout.
 *
 * Fixture policy: fixed 2026 survey results. No clocks, randomness or network.
 */

import {Fragment, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {LockIcon, PlusIcon} from 'lucide-react';

// ============= SURVEY =============

type Survey = 'q2' | 'q1';
type TopicId = 'growth' | 'pay' | 'manager' | 'thanks' | 'balance' | 'mission' | 'team';

interface Topic {id: TopicId; label: string; question: string; /** 0 to 1, how closely it tracks the recommend score. */ pull: number; before: number; market: number}

/** Strongest pull first. */
const TOPICS: Topic[] = [
  {id: 'growth', label: 'Growth', question: 'I can see my next step here.', pull: 0.92, before: 3.5, market: 3.6},
  {id: 'pay', label: 'Pay', question: 'I understand how my pay is decided, and it is fair.', pull: 0.84, before: 3.4, market: 3.4},
  {id: 'manager', label: 'Managers', question: 'My manager helps me do my best work.', pull: 0.72, before: 4.1, market: 4.0},
  {id: 'thanks', label: 'Recognition', question: 'Good work gets noticed.', pull: 0.55, before: 3.5, market: 3.7},
  {id: 'balance', label: 'Workload', question: 'I can keep up this pace for a year.', pull: 0.48, before: 3.8, market: 3.8},
  {id: 'mission', label: 'Mission', question: 'I believe in what we are building.', pull: 0.3, before: 4.1, market: 3.9},
  {id: 'team', label: 'Teamwork', question: 'My team works well together.', pull: 0.2, before: 4.1, market: 4.1},
];

interface Team {id: string; label: string; dept: string; asked: number; answered: number; scores: Record<TopicId, number>}

type Row = [string, string, string, number, number, number, number, number, number, number, number, number];
// id, label, department, asked, answered, growth, pay, manager, thanks, balance, mission, team
const TEAMS: Team[] = ([
  ['platform', 'Platform', 'Eng', 16, 14, 3.3, 2.8, 4.2, 3.7, 3.4, 4.0, 4.3],
  ['product', 'Product', 'Eng', 19, 17, 3.5, 3.2, 4.4, 3.9, 3.7, 4.2, 4.3],
  ['infra', 'Infra', 'Eng', 17, 14, 3.2, 3.0, 4.1, 3.6, 3.1, 4.0, 4.0],
  ['design', 'Design', 'Design', 13, 12, 3.6, 3.3, 4.5, 4.0, 3.8, 4.3, 4.4],
  ['brand', 'Brand', 'Design', 5, 4, 3.4, 3.1, 4.2, 3.8, 3.6, 4.0, 4.1],
  ['sales', 'Sales', 'Sales', 16, 13, 3.3, 2.9, 4.2, 3.9, 3.0, 4.1, 4.0],
  ['marketing', 'Marketing', 'Sales', 10, 8, 3.4, 3.2, 4.3, 3.8, 3.6, 4.1, 4.2],
  ['support', 'Support', 'Sales', 8, 6, 3.3, 3.1, 4.4, 3.3, 3.5, 4.2, 4.1],
  ['office', 'Office', 'Ops', 11, 9, 3.5, 3.3, 4.3, 3.8, 3.9, 4.1, 4.2],
  ['it', 'IT', 'Ops', 5, 4, 3.2, 3.0, 4.1, 3.6, 3.5, 3.9, 4.0],
  ['finance', 'Finance', 'Finance', 8, 7, 3.4, 3.5, 3.6, 3.7, 3.6, 4.0, 4.1],
  ['people', 'People', 'People', 12, 10, 3.7, 3.4, 4.5, 4.0, 3.9, 4.4, 4.4],
] satisfies Row[]).map(([id, label, dept, asked, answered, growth, pay, manager, thanks, balance, mission, team]) => ({
  id, label, dept, asked, answered, scores: {growth, pay, manager, thanks, balance, mission, team},
}));

const ANSWERED = TEAMS.reduce((n, t) => n + t.answered, 0);
const ASKED = TEAMS.reduce((n, t) => n + t.asked, 0);
const HIDE_BELOW = 5;
const round1 = (n: number) => Math.round(n * 10) / 10;

function mean(teams: Team[], topic: TopicId): number {
  const people = teams.reduce((n, t) => n + t.answered, 0);
  return round1(teams.reduce((n, t) => n + t.scores[topic] * t.answered, 0) / people);
}

const COMPANY = Object.fromEntries(TOPICS.map(t => [t.id, mean(TEAMS, t.id)])) as Record<TopicId, number>;

/** Six departments for small screens; each clears the privacy limit. */
const DEPARTMENTS: Team[] = [...new Set(TEAMS.map(t => t.dept))].map(dept => {
  const teams = TEAMS.filter(t => t.dept === dept);
  return {
    id: \`dept-\${dept}\`, label: dept === 'Finance' ? 'Fin' : dept, dept,
    asked: teams.reduce((n, t) => n + t.asked, 0),
    answered: teams.reduce((n, t) => n + t.answered, 0),
    scores: Object.fromEntries(TOPICS.map(t => [t.id, mean(teams, t.id)])) as Record<TopicId, number>,
  };
});

function scoreOf(team: Team, topic: Topic, survey: Survey): number {
  return survey === 'q2' ? team.scores[topic.id] : round1(team.scores[topic.id] + topic.before - COMPANY[topic.id]);
}

/** Spread a team's answers over 1 to 5 so they average out to its score. */
function spread(score: number, people: number): number[] {
  const p = (score - 1) / 4;
  const weights = [1, 4, 6, 4, 1].map((c, k) => c * p ** k * (1 - p) ** (4 - k));
  const exact = weights.map(w => w * people);
  const out = exact.map(Math.floor);
  const order = exact.map((e, i) => ({i, rest: e - out[i]})).sort((a, b) => b.rest - a.rest);
  for (let k = 0; out.reduce((a, b) => a + b, 0) < people; k++) out[order[k % 5].i]++;
  return out;
}

const HISTORY = [
  {label: 'Q1 ’25', score: 12}, {label: 'Q2', score: 17}, {label: 'Q3', score: 21}, {label: 'Q4', score: 19}, {label: 'Q1 ’26', score: 24}, {label: 'Q2', score: 31},
];
const SPLIT: Record<Survey, {yes: number; maybe: number; no: number}> = {q2: {yes: 55, maybe: 45, no: 18}, q1: {yes: 50, maybe: 46, no: 22}};
const MARKET = 18;

const COPY: Record<Survey, {title: string; when: string}> = {
  q2: {title: 'More people would recommend us. Pay and growth still hold them back.', when: 'June 15 to 26'},
  q1: {title: 'Growth and pay did the most to hold people back.', when: 'March 9 to 20'},
};

interface Theme {topic: TopicId; label: string; good: number; mixed: number; bad: number}
const THEMES: Theme[] = [
  {topic: 'growth', label: 'What it takes to reach the next level', good: 3, mixed: 4, bad: 16},
  {topic: 'manager', label: 'One-on-ones that help', good: 15, mixed: 2, bad: 1},
  {topic: 'pay', label: 'Pay ranges nobody can see', good: 1, mixed: 3, bad: 12},
  {topic: 'team', label: 'Handing work between teams', good: 5, mixed: 5, bad: 2},
  {topic: 'balance', label: 'Too many meetings', good: 0, mixed: 2, bad: 7},
];

const QUOTES: Record<TopicId, string[]> = {
  growth: ['I still can’t tell what separates a level 4 from a level 5. The guide is from when we were 40 people.', 'I asked for a growth plan in March and I’m still waiting.'],
  pay: ['The ranges exist, but nobody will show them to us. Guessing where I sit is exhausting.', 'I found out what the role pays from our own job post.'],
  manager: ['My manager turned our one-on-ones into real coaching this spring. Best part of my week.', 'She remembers what I said I wanted and brings it up before I do.'],
  thanks: ['The Friday shout-outs are great. Quiet work like upgrades never makes the list.'],
  balance: ['Four meetings before lunch on Tuesdays. I do my actual work after six and it’s starting to show.', 'On-call every third week is too much for a team this size.'],
  mission: ['Customers write to thank us. I have never worked anywhere that happened.'],
  team: ['Handing work to platform got smoother this quarter. Handing it to design still stalls.'],
};

const LEADS = ['Dana Whitfield', 'Priya Raman', 'Sofia Ortiz', 'Jonah Fields', 'Omar Haddad'];
const WHEN = ['July 31', 'August 31', 'September 30'];
interface Plan {id: number; text: string; who: string; when: string; topic: TopicId; isDone: boolean}
const PLANS: Plan[] = [
  {id: 1, text: 'Show everyone the pay range for their level', who: 'Dana Whitfield', when: 'July 31', topic: 'pay', isDone: false},
  {id: 2, text: 'No meetings on Wednesdays', who: 'Priya Raman', when: 'July 31', topic: 'balance', isDone: true},
];

const signed = (n: number) => \`\${n > 0 ? '+' : n < 0 ? '−' : ''}\${Math.abs(n)}\`;
const signed1 = (n: number) => \`\${n > 0 ? '+' : n < 0 ? '−' : ''}\${Math.abs(n).toFixed(1)}\`;

// ============= STYLES =============

const MEDIUM = '@media (max-width: 919px)';
const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, height: 56, paddingInline: {default: 24, [NARROW]: 16}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  mark: {width: 26, height: 26, flexShrink: 0},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  page: {
    display: 'flex', flexDirection: 'column', gap: 36, maxWidth: 1060, marginInline: 'auto', boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '24px 48px', [NARROW]: '18px 40px'},
  },
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  h3: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  sectionTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBlockEnd: 14},

  // ---- hero ----
  hero: {display: 'grid', gridTemplateColumns: {default: '300px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 20, alignItems: 'center'},
  gauge: {display: 'block', width: '100%', maxWidth: 300, height: 'auto', marginInline: 'auto'},
  fill: {transition: {default: 'stroke-dasharray .6s cubic-bezier(.2,.8,.2,1)', [CALM]: 'none'}},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.22, fontWeight: 600, letterSpacing: '-0.022em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  heroLow: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', [MEDIUM]: 'minmax(0, 1fr)'}, gap: 28, marginBlockStart: 20, alignItems: 'end'},
  split: {display: 'flex', gap: 2, height: 32},
  splitPart: {display: 'flex', alignItems: 'center', paddingInlineStart: 10, borderRadius: 6, fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', boxSizing: 'border-box', transition: {default: 'width .4s', [CALM]: 'none'}},
  splitText: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 6},
  yes: {backgroundColor: 'var(--es-good)'},
  maybe: {backgroundColor: 'var(--es-mid)'},
  no: {backgroundColor: 'var(--es-bad)'},
  trend: {display: 'block', width: '100%', maxWidth: 380, height: 'auto'},

  // ---- heatmap ----
  map: {display: 'grid', gap: 3, alignItems: 'stretch'},
  colName: {display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBlockEnd: 6, fontSize: 12, lineHeight: '14px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  colNameStart: {justifyContent: 'flex-start'},
  topic: {display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5, minWidth: 0, paddingInlineEnd: 12, fontSize: 14, lineHeight: '18px', fontWeight: 500},
  pull: {display: 'block', height: 4, borderRadius: 2, backgroundColor: 'var(--es-brand)'},
  cell: {
    display: 'grid', placeItems: 'center', height: 44, minWidth: 0, padding: 0, border: 'none', borderRadius: 7, font: 'inherit', fontSize: 14, fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)', cursor: 'pointer',
    boxShadow: {default: 'none', [HOVER]: {default: 'none', ':hover': 'inset 0 0 0 1.5px var(--color-text-secondary)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2,
  },
  cellAll: {fontWeight: 700},
  cellOn: {boxShadow: {default: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-text-primary)', [HOVER]: {default: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-text-primary)', ':hover': '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-text-primary)'}}, zIndex: 1},
  locked: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 7, color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 1px var(--color-border)',
    backgroundImage: 'repeating-linear-gradient(135deg, var(--color-overlay-hover) 0 5px, transparent 5px 10px)',
  },
  lockedText: {writingMode: 'vertical-rl', fontSize: 13, lineHeight: '16px'},
  scale: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', flexWrap: 'wrap'},
  scaleBar: {width: 132, height: 10, borderRadius: 5, backgroundImage: 'linear-gradient(90deg, var(--es-bad), var(--es-mid), var(--es-good))'},

  // ---- themes ----
  pair: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.25fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 36},
  theme: {
    display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6, width: 'calc(100% + 20px)', boxSizing: 'border-box', paddingBlock: 9, paddingInline: 10, marginInline: -10, border: 'none', borderRadius: 10, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  themeTop: {display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, lineHeight: '20px', fontWeight: 500},
  bars: {display: 'grid', gridTemplateColumns: '1fr 1fr', height: 14},
  barsStart: {display: 'flex', justifyContent: 'flex-end', gap: 1.5, borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-text-secondary)', paddingInlineEnd: 1.5},
  barsEnd: {display: 'flex', gap: 1.5, paddingInlineStart: 1.5},
  bar: {display: 'block', height: 14, borderRadius: 3},

  // ---- plans ----
  plans: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column'},
  plan: {display: 'flex', alignItems: 'flex-start', gap: 10, paddingBlock: 10, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  planText: {flex: 1, minWidth: 0, fontSize: 15, lineHeight: '22px', fontWeight: 500},
  planDone: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', fontWeight: 400},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 26, padding: 24},
  panelInline: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  question: {margin: 0, marginBlockStart: 4, fontSize: 19, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em', textWrap: 'balance'},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 52, lineHeight: '56px', fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  bigRow: {display: 'flex', alignItems: 'flex-end', gap: 14},
  versus: {display: 'flex', flexDirection: 'column', paddingBlockEnd: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  answers: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) 20px', alignItems: 'center', columnGap: 12, rowGap: 6, fontSize: 13, lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},
  answerBar: {display: 'block', height: 18, borderRadius: 5, minWidth: 3, transition: {default: 'width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  end: {textAlign: 'end'},
  quotes: {display: 'flex', flexDirection: 'column', gap: 14, margin: 0, padding: 0, listStyle: 'none'},
  quote: {position: 'relative', margin: 0, fontSize: 15, lineHeight: '23px', textWrap: 'pretty', paddingInline: 14, paddingBlock: 12, borderRadius: 14, borderEndStartRadius: 4, backgroundColor: 'var(--es-tint)'},
  form: {display: 'flex', flexDirection: 'column', gap: 16, padding: 20},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  two: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12},
});

const ROOT = {
  '--es-brand': 'light-dark(#b1275f, #ff8fb6)',
  '--es-on': 'light-dark(#ffffff, #360a1c)',
  '--es-tint': 'light-dark(#fae3ec, #3c222d)',
  '--es-good': 'light-dark(#7ccbb5, #246f5f)',
  '--es-mid': 'light-dark(#eceae0, #35373c)',
  '--es-bad': 'light-dark(#f49a86, #99402f)',
  '--es-track': 'light-dark(#dbe2ea, #393c42)',
  height: '100dvh',
} as CSSProperties;

/** -1 worst to 1 best, blended through the neutral. */
function heat(t: number): string {
  const k = Math.max(-1, Math.min(1, t));
  return \`color-mix(in oklab, \${k < 0 ? 'var(--es-bad)' : 'var(--es-good)'} \${Math.round(Math.abs(k) * 100)}%, var(--es-mid))\`;
}

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7.5" fill="var(--es-brand)" />
      <path d="M5.5 16.5a7.5 7.5 0 0 1 15 0" fill="none" stroke="var(--es-on)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="m13 16.5 3.2-5" stroke="var(--es-on)" strokeWidth="2.2" strokeLinecap="round" /><circle cx="13" cy="16.5" r="2" fill="var(--es-on)" />
    </svg>
  );
}

function Gauge({score}: {score: number}) {
  const r = 118;
  const arc = Math.PI * r;
  const at = (n: number) => (n + 100) / 200;
  const point = (n: number, radius: number) => {
    const a = Math.PI * (1 - at(n));
    return {x: 150 + Math.cos(a) * radius, y: 146 - Math.sin(a) * radius};
  };
  const inner = point(MARKET, r - 16);
  const outer = point(MARKET, r + 16);
  const label = point(MARKET, r + 21);
  return (
    <svg viewBox="0 0 300 176" role="img" aria-label={\`Recommend score \${signed(score)}, on a scale from minus 100 to 100. Similar companies average \${signed(MARKET)}.\`} {...stylex.props(s.gauge)}>
      <g fill="none" strokeWidth="22" strokeLinecap="butt">
        <path d={\`M\${150 - r} 146A\${r} \${r} 0 0 1 \${150 + r} 146\`} stroke="var(--es-track)" />
        <path d={\`M\${150 - r} 146A\${r} \${r} 0 0 1 \${150 + r} 146\`} stroke="var(--es-brand)" strokeDasharray={\`\${at(score) * arc} \${arc}\`} {...stylex.props(s.fill)} />
      </g>
      <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="var(--color-text-primary)" strokeWidth="2.5" />
      <g fontFamily="var(--font-family-body)" fontSize="12" fill="var(--color-text-secondary)">
        <text x={label.x} y={label.y + 2} textAnchor="start">Others {signed(MARKET)}</text>
        <text x={150 - r} y="164" textAnchor="middle">−100</text>
        <text x={150 + r} y="164" textAnchor="middle">100</text>
      </g>
      <text x="150" y="128" textAnchor="middle" fontFamily="var(--font-family-heading)" fontSize="64" fontWeight="600" letterSpacing="-3" fill="var(--color-text-primary)">{signed(score)}</text>
      <text x="150" y="152" textAnchor="middle" fontFamily="var(--font-family-body)" fontSize="13" fill="var(--color-text-secondary)">recommend score</text>
    </svg>
  );
}

function Trend({count}: {count: number}) {
  const x = (i: number) => 22 + i * 59;
  const y = (n: number) => 74 - n * 1.75;
  const shown = HISTORY.slice(0, count);
  return (
    <svg viewBox="0 0 340 100" role="img" aria-label={\`Recommend score by quarter: \${shown.map(h => \`\${h.label} \${h.score}\`).join(', ')}\`} {...stylex.props(s.trend)}>
      <path d={HISTORY.map((h, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i)} \${y(h.score)}\`).join('')} fill="none" stroke="var(--es-track)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={shown.map((h, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i)} \${y(h.score)}\`).join('')} fill="none" stroke="var(--es-brand)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {HISTORY.map((h, i) => {
        const isNow = i === count - 1;
        return (
          <g key={i} fontFamily="var(--font-family-body)" fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
            {i < count && <circle cx={x(i)} cy={y(h.score)} r={isNow ? 5.5 : 3.5} fill="var(--es-brand)" stroke="var(--color-background-body)" strokeWidth="2" />}
            {i < count && <text x={x(i)} y={y(h.score) - 10} fontWeight={isNow ? 700 : 400} fill={isNow ? 'var(--color-text-primary)' : undefined}>{h.score}</text>}
            <text x={x(i)} y="96">{h.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

interface Picked {team: string; topic: TopicId}
type View = 'score' | 'market';

interface HeatProps {columns: Team[]; survey: Survey; view: View; picked: Picked; isPhone: boolean; onPick: (p: Picked) => void}

function Heatmap({columns, survey, view, picked, isPhone, onPick}: HeatProps) {
  const cols = isPhone ? '88px repeat(7, minmax(0, 1fr))' : '148px 64px repeat(12, minmax(0, 1fr))';
  const square = (topic: Topic, id: string, score: number, isAll: boolean, name: string) => {
    const isOn = picked.team === id && picked.topic === topic.id;
    const diff = round1(score - topic.market);
    return (
      <button
        key={id}
        type="button"
        aria-pressed={isOn}
        aria-label={\`\${topic.label}, \${name}: \${score.toFixed(1)} of 5, \${signed1(diff)} against similar companies\`}
        onClick={() => onPick({team: id, topic: topic.id})}
        {...stylex.props(s.cell, isAll && s.cellAll, isOn && s.cellOn)}
        style={{backgroundColor: heat(view === 'score' ? (score - 3.6) / 0.85 : diff / 0.7)}}>
        {view === 'score' ? score.toFixed(1) : diff === 0 ? '0' : signed1(diff)}
      </button>
    );
  };
  return (
    <>
      <div {...stylex.props(s.map)} style={{gridTemplateColumns: cols, gridTemplateRows: \`auto repeat(\${TOPICS.length}, auto)\`}}>
        <span {...stylex.props(s.colName, s.colNameStart)} style={{gridRow: 1, gridColumn: 1}}>{isPhone ? 'Effect' : 'Effect on the score'}</span>
        <span {...stylex.props(s.colName)} style={{gridRow: 1, gridColumn: 2}}>{isPhone ? 'All' : 'Everyone'}</span>
        {columns.map((t, c) => <span key={t.id} {...stylex.props(s.colName)} style={{gridRow: 1, gridColumn: c + 3, letterSpacing: isPhone ? '-0.03em' : undefined}}>{t.label}</span>)}
        {TOPICS.map((topic, r) => (
          <Fragment key={topic.id}>
            <span {...stylex.props(s.topic)} style={{gridRow: r + 2, gridColumn: 1}}>
              {topic.label}
              <span {...stylex.props(s.pull)} style={{width: \`\${topic.pull * 100}%\`}} />
            </span>
            <span style={{gridRow: r + 2, gridColumn: 2, display: 'grid'}}>{square(topic, 'all', survey === 'q2' ? COMPANY[topic.id] : topic.before, true, 'everyone')}</span>
            {columns.map((t, c) => t.answered < HIDE_BELOW ? null : (
              <span key={t.id} style={{gridRow: r + 2, gridColumn: c + 3, display: 'grid'}}>{square(topic, t.id, scoreOf(t, topic, survey), false, t.label)}</span>
            ))}
          </Fragment>
        ))}
        {columns.map((t, c) => t.answered >= HIDE_BELOW ? null : (
          <div key={t.id} {...stylex.props(s.locked)} style={{gridRow: '2 / -1', gridColumn: c + 3}}>
            <Icon icon={LockIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.lockedText)}>Fewer than 5 answers</span>
          </div>
        ))}
      </div>
      <div {...stylex.props(s.scale)}>
        <span>{view === 'score' ? '2.8' : 'Behind'}</span>
        <span {...stylex.props(s.scaleBar)} />
        <span>{view === 'score' ? '4.5 out of 5' : 'ahead of similar companies'}</span>
      </div>
    </>
  );
}

const ANSWERS = ['Strongly agree', 'Agree', 'Unsure', 'Disagree', 'Strongly disagree'];

interface PanelProps {picked: Picked; survey: Survey; isInline?: boolean; onPlan: (topic: TopicId) => void}

function Detail({picked, survey, isInline, onPlan}: PanelProps) {
  const topic = TOPICS.find(t => t.id === picked.topic) ?? TOPICS[0];
  const team = [...TEAMS, ...DEPARTMENTS].find(t => t.id === picked.team);
  const company = survey === 'q2' ? COMPANY[topic.id] : topic.before;
  const score = team == null ? company : scoreOf(team, topic, survey);
  const people = team?.answered ?? ANSWERED;
  const counts = spread(score, people).reverse();
  const most = Math.max(...counts);
  const change = round1(COMPANY[topic.id] - topic.before);
  return (
    <div {...stylex.props(s.panel, isInline && s.panelInline)}>
      <div>
        <div {...stylex.props(s.quiet)}>{topic.label}, {team == null ? 'everyone' : team.label}</div>
        <h2 {...stylex.props(s.question)}>“{topic.question}”</h2>
      </div>
      <div {...stylex.props(s.bigRow)}>
        <span {...stylex.props(s.big)} aria-live="polite">{score.toFixed(1)}</span>
        <span {...stylex.props(s.versus)}>
          <span>{team == null ? (survey === 'q2' ? \`\${change === 0 ? 'No change' : signed1(change)} since Q1\` : 'out of 5') : \`Everyone \${company.toFixed(1)}\`}</span>
          <span>Similar companies {topic.market.toFixed(1)}</span>
        </span>
      </div>
      <div {...stylex.props(s.answers)}>
        {ANSWERS.map((a, i) => (
          <Fragment key={a}>
            <span>{a}</span>
            <span {...stylex.props(s.answerBar)} style={{width: \`\${(counts[i] / most) * 100}%\`, backgroundColor: heat((2 - i) / 2)}} />
            <span {...stylex.props(s.end)}>{counts[i]}</span>
          </Fragment>
        ))}
      </div>
      <section aria-label="Comments">
        <h3 {...stylex.props(s.h3)} style={{marginBlockEnd: 12}}>In their words</h3>
        <ul {...stylex.props(s.quotes)}>{QUOTES[topic.id].map(q => <li key={q} {...stylex.props(s.quote)}>{q}</li>)}</ul>
      </section>
      <Button label={\`Make a plan for \${topic.label.toLowerCase()}\`} variant="primary" size="lg" width="100%" onClick={() => onPlan(topic.id)} />
    </div>
  );
}

function PlanForm({topic, onCancel, onSave}: {topic: TopicId; onCancel: () => void; onSave: (text: string, who: string, when: string, topic: TopicId) => void}) {
  const [text, setText] = useState('');
  const [who, setWho] = useState(LEADS[0]);
  const [when, setWhen] = useState(WHEN[1]);
  const [about, setAbout] = useState<string>(topic);
  const save = () => {
    if (text.trim() !== '') onSave(text.trim(), who, when, about as TopicId);
  };
  return (
    <div {...stylex.props(s.form)}>
      <TextInput label="What will change?" value={text} onChange={setText} onEnter={save} placeholder="One thing people will notice" hasAutoFocus />
      <Selector label="Topic" options={TOPICS.map(t => ({value: t.id, label: t.label}))} value={about} onChange={setAbout} />
      <div {...stylex.props(s.two)}>
        <Selector label="Who" options={LEADS} value={who} onChange={setWho} />
        <Selector label="By" options={WHEN} value={when} onChange={setWhen} />
      </div>
      <div {...stylex.props(s.formEnd)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label="Add plan" variant="primary" isDisabled={text.trim() === ''} onClick={save} />
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function EngagementSurvey() {
  const hasPanel = useMediaQuery('(min-width: 1140px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isCompact = useMediaQuery('(max-width: 919px)');
  const [survey, setSurvey] = useState<Survey>('q2');
  const [view, setView] = useState<View>('score');
  const [picked, setPicked] = useState<Picked>({team: 'platform', topic: 'pay'});
  const [plans, setPlans] = useState(PLANS);
  const [planFor, setPlanFor] = useState<TopicId | null>(null);

  const columns = isCompact ? DEPARTMENTS : TEAMS;
  const shownPick = picked.team === 'all' || columns.some(c => c.id === picked.team) ? picked : {...picked, team: isCompact ? \`dept-\${TEAMS.find(t => t.id === picked.team)?.dept ?? 'Eng'}\` : 'all'};
  const {yes, maybe, no} = SPLIT[survey];
  const score = Math.round(((yes - no) / ANSWERED) * 100);
  const before = survey === 'q2' ? HISTORY[4].score : HISTORY[3].score;
  const mostTheme = Math.max(...THEMES.flatMap(t => [t.good + t.mixed / 2, t.bad + t.mixed / 2]));
  const detail = <Detail picked={shownPick} survey={survey} isInline={!hasPanel} onPlan={setPlanFor} />;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <span {...stylex.props(s.brand)}><Mark />{isPhone ? 'Survey' : 'Engagement survey'}</span>
              <span {...stylex.props(s.gap)} />
              <SegmentedControl label="Survey" value={survey} onChange={v => setSurvey(v as Survey)}>
                <SegmentedControlItem value="q1" label={isPhone ? 'March' : 'March 2026'} />
                <SegmentedControlItem value="q2" label={isPhone ? 'June' : 'June 2026'} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section {...stylex.props(s.hero)} aria-label="Would you recommend working here?">
                <Gauge score={score} />
                <div>
                  <h1 {...stylex.props(s.title)}>{COPY[survey].title}</h1>
                  <p {...stylex.props(s.lead)}>{ANSWERED} of {ASKED} people answered, {COPY[survey].when}. Up {score - before} since the quarter before.</p>
                  <div {...stylex.props(s.heroLow)}>
                    <div>
                      <div {...stylex.props(s.split)}>
                        <span {...stylex.props(s.splitPart, s.yes)} style={{width: \`\${(yes / ANSWERED) * 100}%\`}}>{yes}</span>
                        <span {...stylex.props(s.splitPart, s.maybe)} style={{width: \`\${(maybe / ANSWERED) * 100}%\`}}>{maybe}</span>
                        <span {...stylex.props(s.splitPart, s.no)} style={{width: \`\${(no / ANSWERED) * 100}%\`}}>{no}</span>
                      </div>
                      <div {...stylex.props(s.splitText, s.quiet)}><span>Would recommend</span><span>Would not</span></div>
                    </div>
                    <Trend count={survey === 'q2' ? 6 : 5} />
                  </div>
                </div>
              </section>

              <section aria-label="Topics by team">
                <div {...stylex.props(s.sectionTop)}>
                  <h2 {...stylex.props(s.h2)}>What moves the score</h2>
                  <SegmentedControl label="Compare" value={view} onChange={v => setView(v as View)}>
                    <SegmentedControlItem value="score" label="Scores" />
                    <SegmentedControlItem value="market" label="Against others" />
                  </SegmentedControl>
                </div>
                <Heatmap columns={columns} survey={survey} view={view} picked={shownPick} isPhone={isCompact} onPick={setPicked} />
              </section>

              {!hasPanel && detail}

              <div {...stylex.props(s.pair)}>
                <section aria-label="Comment themes">
                  <div {...stylex.props(s.sectionTop)}>
                    <h2 {...stylex.props(s.h2)}>What people wrote about</h2>
                    <span {...stylex.props(s.quiet)}>Critical left, happy right</span>
                  </div>
                  {THEMES.map(t => (
                    <button key={t.label} type="button" onClick={() => setPicked({team: 'all', topic: t.topic})} aria-label={\`\${t.label}: \${t.bad} critical, \${t.mixed} mixed, \${t.good} happy\`} {...stylex.props(s.theme)}>
                      <span {...stylex.props(s.themeTop)}><span>{t.label}</span><span {...stylex.props(s.quiet, s.num)}>{t.good + t.mixed + t.bad}</span></span>
                      <span {...stylex.props(s.bars)}>
                        <span {...stylex.props(s.barsStart)}>
                          <span {...stylex.props(s.bar, s.no)} style={{width: \`\${(t.bad / mostTheme) * 100}%\`}} />
                          <span {...stylex.props(s.bar)} style={{width: \`\${(t.mixed / 2 / mostTheme) * 100}%\`, backgroundColor: 'var(--es-track)'}} />
                        </span>
                        <span {...stylex.props(s.barsEnd)}>
                          <span {...stylex.props(s.bar)} style={{width: \`\${(t.mixed / 2 / mostTheme) * 100}%\`, backgroundColor: 'var(--es-track)'}} />
                          <span {...stylex.props(s.bar, s.yes)} style={{width: \`\${(t.good / mostTheme) * 100}%\`}} />
                        </span>
                      </span>
                    </button>
                  ))}
                </section>
                <section aria-label="Plans">
                  <div {...stylex.props(s.sectionTop)}>
                    <h2 {...stylex.props(s.h2)}>Plans</h2>
                    <Button label="Add" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setPlanFor('growth')} />
                  </div>
                  <ul {...stylex.props(s.plans)}>
                    {plans.map(p => {
                      const isDone = p.isDone;
                      return (
                        <li key={p.id} {...stylex.props(s.plan)}>
                          <CheckboxInput label={\`Done: \${p.text}\`} isLabelHidden value={isDone} onChange={v => setPlans(prev => prev.map(x => (x.id === p.id ? {...x, isDone: v} : x)))} />
                          <div style={{flex: 1, minWidth: 0}}>
                            <div {...stylex.props(s.planText, isDone && s.planDone)}>{p.text}</div>
                            <div {...stylex.props(s.quiet)}>{TOPICS.find(t => t.id === p.topic)?.label}, {isDone ? 'done' : \`by \${p.when}\`}</div>
                          </div>
                          <Avatar name={p.who} size={32} tooltip={p.who} />
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            </div>
            <Dialog isOpen={planFor != null} onOpenChange={() => setPlanFor(null)} width={460} purpose="form">
              <DialogHeader title="New plan" onOpenChange={() => setPlanFor(null)} />
              {planFor != null && (
                <PlanForm topic={planFor} onCancel={() => setPlanFor(null)} onSave={(text, who, when, topic) => {
                  setPlans(prev => [{id: prev.length + 1, text, who, when, topic, isDone: false}, ...prev]);
                  setPlanFor(null);
                }} />
              )}
            </Dialog>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={368} padding={0} hasDivider label="Answers">{detail}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};