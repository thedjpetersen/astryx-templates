var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Trial Site Monitor: is each hospital in a trial finding people fast enough?
 *
 * Frame: LayoutHeader (mark, trial, people so far) | LayoutContent: the whole trial
 * against its plan with a date it will finish, then every site as a small copy of
 * the same chart | LayoutPanel end 392: the chosen site, a pace to try, the rules it
 * broke and the questions still open about its records.
 *
 * Every chart shares one drawing. Behind is measured in weeks: how long ago the plan
 * expected today's count. Dragging a site's pace moves its own line and the finish
 * date of the trial. Accepting an answer closes that question everywhere.
 *
 * Responsive contract:
 * - >=1140px: charts and the chosen site side by side.
 * - <1140px: the chosen site opens over the charts, with a way back.
 * - <720px: sites go two across and the top chart drops every other month.
 *
 * Container policy: site charts sit straight on the page; a tint marks the chosen one.
 *
 * Color policy: burnt orange for the brand and anything forecast. Real counts are
 * ink, the plan is gray, and rose fills the gap when a site is behind.
 *
 * Fixture policy: an invented trial, frozen on July 1.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon} from 'lucide-react';

// ============= THE TRIAL =============

/** A rule in the trial plan that a site didn't follow. */
interface Slip {
  id: string;
  /** Months after January 1. */
  at: number;
  text: string;
  /** Serious ones go to the ethics board. */
  isSerious: boolean;
  isReported?: boolean;
}

interface Message {
  who: string;
  text: string;
}

interface Question {
  id: string;
  person: string;
  topic: string;
  /** Whose turn it is: the site owes an answer, or it answered and we decide. */
  state: 'asked' | 'answered' | 'closed';
  days: number;
  messages: Message[];
}

interface Site {
  id: string;
  place: string;
  lead: string;
  target: number;
  /** Month the site opened. */
  opened: number;
  /** People joined so far, every half month from January 1. */
  counts: number[];
  slips: Slip[];
  questions: Question[];
}

const NOW = 6;
/** Planned end of enrollment: September 30. */
const FINISH = 9;
const END = 12;
const ME = 'You';

const SITES: Site[] = [
  {
    id: 'omaha',
    place: 'Omaha',
    lead: 'Dr. Keller',
    target: 36,
    opened: 0.5,
    counts: [0, 0, 2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 31],
    slips: [{id: 'v1', at: 3.4, text: 'Week 4 visit was 5 days late', isSerious: false}],
    questions: [{id: 'q1', person: 'Person 014', topic: 'Weight on visit 3', state: 'answered', days: 2, messages: [{who: ME, text: 'Weight went from 148 lb to 184 lb in two weeks. Is that right?'}, {who: 'Omaha', text: 'Typed backwards. The chart says 148 lb. Fixed.'}]}],
  },
  {
    id: 'leeds',
    place: 'Leeds',
    lead: 'Dr. Ashworth',
    target: 32,
    opened: 1,
    counts: [0, 0, 0, 1, 3, 5, 8, 10, 13, 15, 18, 20, 21],
    slips: [],
    questions: [{id: 'q2', person: 'Person 031', topic: 'Missing photo of the skin', state: 'asked', days: 4, messages: [{who: ME, text: 'The visit 2 photo is missing. Can you upload it?'}]}],
  },
  {
    id: 'osaka',
    place: 'Osaka',
    lead: 'Dr. Tanaka',
    target: 34,
    opened: 0.5,
    counts: [0, 0, 1, 3, 5, 8, 10, 12, 14, 17, 19, 21, 22],
    slips: [{id: 'v2', at: 2.2, text: 'Cream kept 3 hours too warm', isSerious: false}],
    questions: [],
  },
  {
    id: 'lagos',
    place: 'Lagos',
    lead: 'Dr. Adeyemi',
    target: 40,
    opened: 1.5,
    counts: [0, 0, 0, 0, 2, 4, 7, 10, 13, 17, 21, 25, 28],
    slips: [{id: 'v3', at: 4.6, text: 'Blood test skipped at week 8', isSerious: false}],
    questions: [{id: 'q3', person: 'Person 052', topic: 'Start date', state: 'asked', days: 1, messages: [{who: ME, text: 'The first dose is dated before the consent form. Which date is right?'}]}],
  },
  {
    id: 'porto',
    place: 'Porto',
    lead: 'Dr. Sousa',
    target: 26,
    opened: 1,
    counts: [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 9],
    slips: [
      {id: 'v4', at: 3.1, text: 'Week 2 visit missed', isSerious: false},
      {id: 'v5', at: 4.23, text: 'Wrong strength given for one week', isSerious: true},
    ],
    questions: [
      {id: 'q4', person: 'Person 072', topic: 'Dose on May 8', state: 'answered', days: 3, messages: [{who: ME, text: 'The dose log shows 2% cream for May 8 to 14. The plan is 1%.'}, {who: 'Porto', text: 'Wrong tube was handed out. The person was told and had no rash. We now check tubes in pairs.'}]},
      {id: 'q5', person: 'Person 075', topic: 'Itch score', state: 'asked', days: 9, messages: [{who: ME, text: 'The itch score is 11 but the scale stops at 10.'}]},
    ],
  },
  {
    id: 'halifax',
    place: 'Halifax',
    lead: 'Dr. MacLeod',
    target: 24,
    opened: 2,
    counts: [0, 0, 0, 0, 0, 1, 2, 3, 3, 4, 4, 5, 5],
    slips: [],
    questions: [{id: 'q6', person: 'Person 081', topic: 'Other medicine', state: 'asked', days: 6, messages: [{who: ME, text: 'A steroid cream is listed as stopped, with no date. When did they stop?'}]}],
  },
  {
    id: 'pune',
    place: 'Pune',
    lead: 'Dr. Kulkarni',
    target: 30,
    opened: 1,
    counts: [0, 0, 0, 2, 4, 6, 8, 10, 11, 12, 12, 12, 13],
    slips: [
      {id: 'v6', at: 4.1, text: 'Consent form signed on an old version', isSerious: true, isReported: true},
      {id: 'v7', at: 5.5, text: 'Week 8 visit was 4 days late', isSerious: false},
    ],
    questions: [{id: 'q7', person: 'Person 094', topic: 'Consent form', state: 'answered', days: 5, messages: [{who: ME, text: 'Has everyone on the old form now signed the new one?'}, {who: 'Pune', text: 'All 12 have signed. We held new people back until that was done.'}]}],
  },
  {
    id: 'oslo',
    place: 'Oslo',
    lead: 'Dr. Dahl',
    target: 18,
    opened: 2.5,
    counts: [0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7],
    slips: [],
    questions: [],
  },
];

const TARGET = SITES.reduce((sum, one) => sum + one.target, 0);

// ============= WORKING IT OUT =============

interface Curve {
  target: number;
  counts: number[];
  /** Planned count at any month. */
  plan: (at: number) => number;
  /** People a month from here on. */
  pace: number;
}

function joined(counts: number[]): number {
  return counts[counts.length - 1];
}

/** The last two months, as people a month. */
function recentPace(site: Site): number {
  return (joined(site.counts) - site.counts[site.counts.length - 5]) / 2;
}

function planOf(site: Site, at: number): number {
  return site.target * Math.max(0, Math.min(1, (at - site.opened) / (FINISH - site.opened)));
}

function curveOf(site: Site, pace: number): Curve {
  return {target: site.target, counts: site.counts, plan: at => planOf(site, at), pace};
}

function trialCurve(paces: Record<string, number>): Curve {
  return {
    target: TARGET,
    counts: SITES[0].counts.map((_, i) => SITES.reduce((sum, site) => sum + site.counts[i], 0)),
    plan: at => SITES.reduce((sum, site) => sum + planOf(site, at), 0),
    pace: SITES.reduce((sum, site) => sum + paces[site.id], 0),
  };
}

/** Month the target is reached at this pace; Infinity if it never is. */
function finishOf(curve: Curve): number {
  const left = curve.target - joined(curve.counts);
  if (left <= 0) return NOW;
  return curve.pace > 0 ? NOW + left / curve.pace : Infinity;
}

/** Weeks since the plan expected today's count; below zero is ahead. */
function weeksBehind(curve: Curve): number {
  const count = joined(curve.counts);
  let at = 0;
  while (at < FINISH && curve.plan(at) < count) at += 0.05;
  return Math.round((NOW - at) * 4.35);
}

// ============= WORDS =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dateWord(at: number): string {
  const month = Math.floor(at);
  const day = Math.max(1, Math.min(30, Math.round((at - month) * 30) + 1));
  return \`\${MONTHS[month % 12]} \${day}\${month >= 12 ? \`, \${2026 + Math.floor(month / 12)}\` : ''}\`;
}

function behindWord(weeks: number): string {
  if (Math.abs(weeks) <= 1) return 'On plan';
  return \`\${Math.abs(weeks)} weeks \${weeks > 0 ? 'behind' : 'ahead'}\`;
}

function finishWord(curve: Curve): string {
  const at = finishOf(curve);
  return at > 36 ? 'Won’t get there at this pace' : \`Reaches \${curve.target} on \${dateWord(at)}\`;
}

function people(count: number, one = 'person', many = 'people'): string {
  return \`\${count} \${count === 1 ? one : many}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#AD4310, #FFB084)',
  '--color-text-accent': 'light-dark(#AD4310, #FFB084)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B1503)',
  '--color-accent-muted': 'light-dark(#FCF0E9, #331E13)',
  '--color-background-body': 'light-dark(#FFFFFF, #141110)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141110)',
  '--color-text-secondary': 'light-dark(#68605B, #B0A6A0)',
  '--trial-plan': 'light-dark(#B9B0AA, #6B625C)',
  '--trial-behind': 'light-dark(#F9D9D9, #4C2325)',
  '--trial-behind-ink': 'light-dark(#B02A37, #FF99A0)',
  '--trial-ahead': 'light-dark(#DDEFE3, #1B3A28)',
  '--trial-ahead-ink': 'light-dark(#1F6B40, #86D6A6)',
  '--trial-grid': 'light-dark(#EFEBE8, #26211E)',
  '--trial-said': 'light-dark(#F5F2F0, #221D1A)',
} as CSSProperties;

const NO_END = '@media (max-width: 1139px)';
const PHONE = '@media (max-width: 719px)';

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
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  about: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  late: {color: 'var(--trial-behind-ink)'},
  early: {color: 'var(--trial-ahead-ink)'},

  // ---- whole trial ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0, boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18},
  headline: {margin: 0, fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', textWrap: 'balance'},
  chart: {position: 'relative', height: 236, marginBlockStart: 12, touchAction: 'pan-y'},
  svg: {display: 'block', position: 'absolute', inset: 0, overflow: 'visible', fontFamily: 'inherit', userSelect: 'none'},

  // ---- sites ----
  sitesHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBlockStart: 22, marginBlockEnd: 6},
  sites: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 6, [PHONE]: 4}, rowGap: 6, marginInline: -12, flexGrow: 1},
  site: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 172,
    paddingInline: 12,
    paddingBlock: 12,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  siteOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  siteTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 6, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  siteCount: {fontSize: 13, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  siteFoot: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  mini: {display: 'block', flexGrow: 1, width: '100%', height: 92, minHeight: 92, marginBlock: 8},
  key: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyItem: {display: 'flex', alignItems: 'center', columnGap: 7, whiteSpace: 'nowrap'},

  // ---- chosen site ----
  side: {boxSizing: 'border-box', width: '100%', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18, maxWidth: {default: 'none', [NO_END]: 600}},
  back: {marginInlineStart: -8, marginBlockEnd: 8},
  siteName: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  section: {marginBlockStart: 22, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sectionHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8, marginBlockEnd: 6},
  pace: {marginBlockStart: 16},
  paceTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, lineHeight: '20px', marginBlockEnd: 4},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  slip: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 48, fontSize: 14, lineHeight: '20px'},
  question: {paddingBlock: 12, borderTopWidth: {default: 1, ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  topic: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  said: {marginBlockStart: 8, paddingBlock: 9, paddingInline: 12, borderRadius: 10, backgroundColor: 'var(--trial-said)', fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  saidMine: {backgroundColor: 'transparent', paddingInline: 0, paddingBlock: 0},
  acts: {display: 'flex', alignItems: 'flex-end', gap: 8, marginBlockStart: 10},
  grow: {flexGrow: 1, minWidth: 0},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 20.500c5 0 5-6 8-8s4-4.500 8-4.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.250" strokeLinecap="round" />
      <path d="M6 20.500 22 14" stroke="var(--color-on-accent)" strokeOpacity="0.5" strokeWidth="1.500" strokeDasharray="2 2.500" strokeLinecap="round" />
      <circle cx="22" cy="8" r="2.250" fill="var(--color-on-accent)" />
    </svg>
  );
}

function SlipMark({isSerious, x = 7, y = 7}: {isSerious: boolean; x?: number; y?: number}) {
  return <path d={\`M\${x} \${y - 5}l5 5-5 5-5-5Z\`} fill={isSerious ? 'var(--trial-behind-ink)' : 'var(--color-background-body)'} stroke={isSerious ? 'var(--trial-behind-ink)' : 'var(--color-text-secondary)'} strokeWidth="1.500" strokeLinejoin="round" />;
}

interface Shape {
  plan: string;
  real: string;
  gap: string;
  ahead: string;
  forecast: string;
  tip: [number, number];
}

/** The one drawing behind every chart: plan, real count, the gap between, and the forecast. */
function shapeOf(curve: Curve, x: (at: number) => number, y: (count: number) => number): Shape {
  const steps = Array.from({length: 37}, (_, i) => i / 4);
  const plan = \`\${steps.map((at, i) => \`\${i ? 'L' : 'M'}\${x(at).toFixed(1)} \${y(curve.plan(at)).toFixed(1)}\`).join('')}H\${x(END)}\`;
  const real = curve.counts.map((count, i) => \`\${i ? 'L' : 'M'}\${x(i / 2).toFixed(1)} \${y(count).toFixed(1)}\`).join('');
  const back = curve.counts.map((_, i) => curve.counts.length - 1 - i);
  const edge = (pick: (count: number, planned: number) => number) =>
    \`\${curve.counts.map((count, i) => \`\${i ? 'L' : 'M'}\${x(i / 2).toFixed(1)} \${y(pick(count, curve.plan(i / 2))).toFixed(1)}\`).join('')}\${back.map(i => \`L\${x(i / 2).toFixed(1)} \${y(curve.plan(i / 2)).toFixed(1)}\`).join('')}Z\`;
  const finish = finishOf(curve);
  const stop = Math.min(END, finish);
  const count = Math.min(curve.target, joined(curve.counts) + curve.pace * (stop - NOW));
  return {plan, real, gap: edge(Math.min), ahead: edge(Math.max), forecast: \`M\${x(NOW)} \${y(joined(curve.counts))}L\${x(stop)} \${y(count)}\`, tip: [x(stop), y(count)]};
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

interface BigChartProps {
  curve: Curve;
  height: number;
  label: string;
  slips?: Slip[];
}

function BigChart({curve, height, label, slips}: BigChartProps) {
  const [attach, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const isTight = width < 560;
  const left = 30;
  const right = width - 8;
  const top = 24;
  const bottom = height - 26;
  const x = (at: number) => left + (at / END) * (right - left);
  const y = (count: number) => bottom - (count / (curve.target * 1.04)) * (bottom - top);
  const shape = shapeOf(curve, x, y);
  const finish = finishOf(curve);
  const isLate = finish > FINISH + 0.1;
  const step = curve.target > 100 ? 60 : curve.target > 25 ? 10 : 6;
  const lines = Array.from({length: Math.floor(curve.target / step) + 1}, (_, i) => i * step);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left - left) / (right - left)) * END;
    setHover(at < 0 || at > NOW ? null : Math.round(at * 2) / 2);
  };
  const months = MONTHS.map((name, i) => ({name, i})).filter(({i}) => !isTight || i % 2 === 0);
  const flag = \`\${dateWord(finish)}\`;
  const flagEnd = Math.min(right, shape.tip[0] + 34);
  return (
    <div ref={attach} onPointerMove={move} onPointerLeave={() => setHover(null)} {...stylex.props(s.chart)} style={{height}}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} {...stylex.props(s.svg)}>
          {lines.map(count => (
            <g key={count}>
              <path d={\`M\${left} \${y(count)}H\${right}\`} stroke="var(--trial-grid)" />
              <text x={left - 8} y={y(count) + 4} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
                {count}
              </text>
            </g>
          ))}
          {months.map(({name, i}) => (
            <text key={name} x={x(i)} y={height - 6} fontSize="12" textAnchor={i === 0 ? 'start' : 'middle'} fill="var(--color-text-secondary)">
              {name}
            </text>
          ))}
          <path d={shape.gap} fill="var(--trial-behind)" />
          <path d={shape.ahead} fill="var(--trial-ahead)" />
          <path d={shape.plan} fill="none" stroke="var(--trial-plan)" strokeWidth="2" />
          <path d={\`M\${x(NOW)} \${top}V\${bottom}\`} stroke="var(--color-border-emphasized)" strokeDasharray="2 3" />
          <text x={x(NOW)} y={top - 8} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
            Today
          </text>
          <path d={shape.forecast} fill="none" stroke="var(--color-accent)" strokeWidth="2.500" strokeDasharray="6 5" strokeLinecap="round" />
          <path d={shape.real} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(NOW)} cy={y(joined(curve.counts))} r="4.500" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="2" />
          {finish <= END && (
            <>
              <circle cx={shape.tip[0]} cy={shape.tip[1]} r="5" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2.500" />
              <text x={flagEnd} y={shape.tip[1] - 12} fontSize="13" fontWeight="600" textAnchor="end" fill="var(--color-text-accent)">
                {flag}
              </text>
            </>
          )}
          {isLate && !isTight && (
            <text x={x(FINISH) - 8} y={y(curve.target) + 18} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)" stroke="var(--color-background-body)" strokeWidth="4" style={{paintOrder: 'stroke'}}>
              Plan
            </text>
          )}
          {slips?.map(slip => <SlipMark key={slip.id} isSerious={slip.isSerious} x={x(slip.at)} y={bottom} />)}
          {hover !== null && (
            <>
              <path d={\`M\${x(hover)} \${top}V\${bottom}\`} stroke="var(--color-text-primary)" strokeOpacity="0.4" />
              <circle cx={x(hover)} cy={y(curve.counts[hover * 2])} r="4.500" fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth="2" />
              <g transform={\`translate(\${Math.max(left, Math.min(right - 170, x(hover) - 85))} 0)\`}>
                <rect width="170" height="24" rx="6" fill="var(--color-text-primary)" />
                <text x="85" y="16.500" fontSize="13" textAnchor="middle" fill="var(--color-background-body)">
                  {dateWord(hover)}: {curve.counts[hover * 2]}, plan {Math.round(curve.plan(hover))}
                </text>
              </g>
            </>
          )}
        </svg>
      )}
    </div>
  );
}

function MiniChart({site, curve}: {site: Site; curve: Curve}) {
  // Every small chart shares one scale, so a tall line really is more people.
  const x = (at: number) => 2 + (at / END) * 236;
  const y = (count: number) => 82 - (count / 42) * 78;
  const shape = shapeOf(curve, x, y);
  return (
    <svg viewBox="0 0 240 92" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.mini)}>
      <path d="M2 82H238" stroke="var(--color-border-emphasized)" vectorEffect="non-scaling-stroke" />
      <path d={shape.gap} fill="var(--trial-behind)" />
      <path d={shape.ahead} fill="var(--trial-ahead)" />
      <path d={shape.plan} fill="none" stroke="var(--trial-plan)" strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
      <path d={shape.forecast} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <path d={shape.real} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.250" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {site.slips.map(slip => (
        <SlipMark key={slip.id} isSerious={slip.isSerious} x={x(slip.at)} y={82} />
      ))}
    </svg>
  );
}

// ============= CHOSEN SITE =============

interface DetailProps {
  site: Site;
  pace: number;
  onPace: (pace: number) => void;
  onReport: (slipId: string) => void;
  onQuestion: (id: string, patch: Partial<Question>) => void;
  onBack?: () => void;
}

function QuestionItem({question, onChange}: {question: Question; onChange: (patch: Partial<Question>) => void}) {
  const [reply, setReply] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const last = question.messages[question.messages.length - 1];
  const wasNudged = question.state === 'asked' && last.text.startsWith('Reminder');
  const send = () => {
    if (!reply.trim()) return;
    onChange({state: 'asked', days: 0, messages: [...question.messages, {who: ME, text: reply.trim()}]});
    setReply('');
    setIsAsking(false);
  };
  return (
    <li {...stylex.props(s.question)}>
      <div {...stylex.props(s.sectionHead)}>
        <span {...stylex.props(s.topic)}>{question.topic}</span>
        <span {...stylex.props(s.note, question.state === 'asked' && question.days > 7 && s.late)}>{question.days === 0 ? 'Asked today' : question.state === 'answered' ? 'Answered' : \`Waiting \${people(question.days, 'day', 'days')}\`}</span>
      </div>
      <span {...stylex.props(s.note)}>{question.person}</span>
      {question.messages.slice(-2).map((message, i) => (
        <div key={i} {...stylex.props(s.said, message.who === ME && s.saidMine)}>
          {message.text}
        </div>
      ))}
      {question.state === 'answered' && !isAsking && (
        <div {...stylex.props(s.acts)}>
          <Button label="Accept" variant="primary" size="sm" onClick={() => onChange({state: 'closed'})} />
          <Button label="Ask again" variant="secondary" size="sm" onClick={() => setIsAsking(true)} />
        </div>
      )}
      {isAsking && (
        <div {...stylex.props(s.acts)}>
          <div {...stylex.props(s.grow)}>
            <TextInput label="Your question" isLabelHidden placeholder="What’s still unclear?" size="sm" width="100%" hasAutoFocus value={reply} onChange={setReply} onEnter={send} />
          </div>
          <Button label="Send" variant="primary" size="sm" isDisabled={!reply.trim()} onClick={send} />
        </div>
      )}
      {question.state === 'asked' && question.days > 0 && (
        <div {...stylex.props(s.acts)}>
          <Button label={wasNudged ? 'Reminder sent' : 'Send a reminder'} variant="secondary" size="sm" isDisabled={wasNudged} onClick={() => onChange({messages: [...question.messages, {who: ME, text: 'Reminder: we still need this one.'}]})} />
        </div>
      )}
    </li>
  );
}

function Detail({site, pace, onPace, onReport, onQuestion, onBack}: DetailProps) {
  const curve = curveOf(site, pace);
  const usual = recentPace(site);
  const isLate = finishOf(curve) > FINISH + 0.1;
  const open = site.questions.filter(one => one.state !== 'closed');
  const top = useRef<HTMLDivElement>(null);
  const isOver = onBack !== undefined;
  // Opening over the charts keeps their scroll position, so start this page from its top.
  useEffect(() => {
    if (isOver) top.current?.scrollIntoView({block: 'start'});
  }, [isOver]);
  return (
    <div ref={top} {...stylex.props(s.side)}>
      {onBack && <Button label="All sites" variant="ghost" size="sm" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} xstyle={s.back} />}
      <Heading level={2} xstyle={s.siteName}>
        {site.place}
      </Heading>
      <p {...stylex.props(s.about)}>
        {site.lead}, {joined(site.counts)} of {site.target} people
      </p>
      <BigChart curve={curve} height={190} label={\`\${site.place} against its plan\`} slips={site.slips} />
      <div {...stylex.props(s.pace)}>
        <div {...stylex.props(s.paceTop)}>
          <span {...stylex.props(s.strong)}>{pace === usual ? \`\${pace} a month lately\` : \`If it were \${pace} a month\`}</span>
          <span {...stylex.props(isLate ? s.late : s.early)} aria-live="polite">
            {finishOf(curve) > 36 ? 'Never gets there' : dateWord(finishOf(curve))}
          </span>
        </div>
        <Slider label="People a month" isLabelHidden min={0} max={10} step={0.5} value={pace} valueDisplay="none" onChange={onPace} width="100%" />
      </div>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Questions
          </Heading>
          <span {...stylex.props(s.note)}>{open.length > 0 ? \`\${open.length} open\` : 'None open'}</span>
        </div>
        {open.length === 0 && <p {...stylex.props(s.about)}>Every record from {site.place} is settled.</p>}
        <ul {...stylex.props(s.list)}>
          {open.map(question => (
            <QuestionItem key={question.id} question={question} onChange={patch => onQuestion(question.id, patch)} />
          ))}
        </ul>
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Rules broken
          </Heading>
          <span {...stylex.props(s.note)}>{site.slips.length}</span>
        </div>
        {site.slips.length === 0 && <p {...stylex.props(s.about)}>None so far.</p>}
        <ul {...stylex.props(s.list)}>
          {site.slips.map(slip => (
            <li key={slip.id} {...stylex.props(s.slip)}>
              <svg width="14" height="14" role="img" aria-label={slip.isSerious ? 'Serious' : 'Minor'}>
                <SlipMark isSerious={slip.isSerious} />
              </svg>
              <span>
                {slip.text}
                <br />
                <span {...stylex.props(s.note)}>
                  {dateWord(slip.at)}
                  {slip.isSerious ? ', serious' : ''}
                </span>
              </span>
              {slip.isSerious && (slip.isReported ? <span {...stylex.props(s.note)}>Reported</span> : <Button label="Report" variant="secondary" size="sm" tooltip="Send to the ethics board" onClick={() => onReport(slip.id)} />)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function TrialSiteMonitor() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [sites, setSites] = useState(SITES);
  const [paces, setPaces] = useState<Record<string, number>>(() => Object.fromEntries(SITES.map(one => [one.id, recentPace(one)])));
  const [selectedId, setSelectedId] = useState('porto');
  const [isOpen, setIsOpen] = useState(false);
  const [order, setOrder] = useState('behind');

  const trial = trialCurve(paces);
  const finish = finishOf(trial);
  const lateWeeks = Math.round((finish - FINISH) * 4.35);
  const site = sites.find(one => one.id === selectedId)!;
  const openCount = sites.reduce((sum, one) => sum + one.questions.filter(q => q.state !== 'closed').length, 0);
  const isTried = sites.some(one => paces[one.id] !== recentPace(one));
  const shown = [...sites].sort((a, b) => (order === 'name' ? a.place.localeCompare(b.place) : weeksBehind(curveOf(b, 0)) - weeksBehind(curveOf(a, 0))));

  const change = (patch: (one: Site) => Partial<Site>) => setSites(list => list.map(one => (one.id === selectedId ? {...one, ...patch(one)} : one)));

  const detail = (
    <Detail
      key={selectedId}
      site={site}
      pace={paces[selectedId]}
      onPace={pace => setPaces(all => ({...all, [selectedId]: pace}))}
      onReport={id => change(one => ({slips: one.slips.map(slip => (slip.id === id ? {...slip, isReported: true} : slip))}))}
      onQuestion={(id, patch) => change(one => ({questions: one.questions.map(q => (q.id === id ? {...q, ...patch} : q))}))}
      onBack={hasEnd ? undefined : () => setIsOpen(false)}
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
                Eczema cream trial
              </Heading>
              <span {...stylex.props(s.headerNote)} aria-live="polite">
                <span {...stylex.props(s.strong)}>{openCount}</span> {openCount === 1 ? 'question' : 'questions'} open
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Sites">
            {!hasEnd && isOpen ? (
              detail
            ) : (
              <div {...stylex.props(s.center)}>
                <Heading level={2} xstyle={s.headline}>
                  {finishWord(trial)}
                  {finish <= 36 && Math.abs(lateWeeks) >= 1 ? \`, \${people(Math.abs(lateWeeks), 'week', 'weeks')} \${lateWeeks > 0 ? 'late' : 'early'}\` : ''}
                </Heading>
                <p {...stylex.props(s.about)}>
                  {joined(trial.counts)} people have joined. {isTried ? \`At the paces you’re trying, \${trial.pace} a month.\` : \`Lately \${trial.pace} a month.\`}
                </p>
                <BigChart curve={trial} height={isPhone ? 210 : 248} label="Whole trial against its plan" />
                <div {...stylex.props(s.sitesHead)}>
                  <Heading level={2} xstyle={s.sectionTitle}>
                    {sites.length} sites
                  </Heading>
                  <SegmentedControl label="Order" size="sm" value={order} onChange={setOrder}>
                    <SegmentedControlItem value="behind" label="Behind first" />
                    <SegmentedControlItem value="name" label="A to Z" />
                  </SegmentedControl>
                </div>
                <div {...stylex.props(s.sites)}>
                  {shown.map(one => {
                    const curve = curveOf(one, paces[one.id]);
                    const weeks = weeksBehind(curve);
                    const waiting = one.questions.filter(q => q.state !== 'closed').length;
                    return (
                      <button
                        key={one.id}
                        type="button"
                        aria-current={(hasEnd && one.id === selectedId) || undefined}
                        onClick={() => {
                          setSelectedId(one.id);
                          setIsOpen(true);
                        }}
                        {...stylex.props(s.site, hasEnd && one.id === selectedId && s.siteOn)}
                      >
                        <span {...stylex.props(s.siteTop)}>
                          {one.place}
                          <span {...stylex.props(s.siteCount)}>
                            {joined(one.counts)} of {one.target}
                          </span>
                        </span>
                        <MiniChart site={one} curve={curve} />
                        <span {...stylex.props(s.siteFoot)}>
                          <span {...stylex.props(weeks > 1 && s.late, weeks < -1 && s.early)}>{behindWord(weeks)}</span>
                          {waiting > 0 && <span>{people(waiting, 'question', 'questions')}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.key)}>
                  <span {...stylex.props(s.keyItem)}>
                    <svg width="18" height="4" aria-hidden="true">
                      <path d="M1 2h16" stroke="var(--color-text-primary)" strokeWidth="2.500" strokeLinecap="round" />
                    </svg>
                    Joined
                  </span>
                  <span {...stylex.props(s.keyItem)}>
                    <svg width="18" height="4" aria-hidden="true">
                      <path d="M1 2h16" stroke="var(--trial-plan)" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    Plan
                  </span>
                  <span {...stylex.props(s.keyItem)}>
                    <svg width="18" height="4" aria-hidden="true">
                      <path d="M1 2h16" stroke="var(--color-accent)" strokeWidth="2.500" strokeDasharray="5 3.500" />
                    </svg>
                    At this pace
                  </span>
                  <span {...stylex.props(s.keyItem)}>
                    <svg width="14" height="14" aria-hidden="true">
                      <SlipMark isSerious={false} />
                    </svg>
                    Rule broken
                  </span>
                  <span {...stylex.props(s.keyItem)}>
                    <svg width="14" height="14" aria-hidden="true">
                      <SlipMark isSerious />
                    </svg>
                    Serious
                  </span>
                </div>
              </div>
            )}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={392} padding={0} label="Chosen site">
              {detail}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};