var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Context Compaction Inspector — check what a summary kept and what it lost ("Distill").
 *
 * Frame: top bar (56px) | token flow (before and after bars on one scale,
 * joined by ribbons) | tabs over a two-column comparison or the context tree.
 *
 * Every summary line knows which messages it came from. Selecting a line
 * filters the messages to its sources, and a message no line cites is marked
 * as missing. Keeping one word for word adds its tokens back, and the flow,
 * the totals and the tree all move with it.
 *
 * Responsive contract:
 * - >=900px: messages and summary sit side by side and scroll separately.
 * - <900px: they become separate tabs; selecting a line opens its messages.
 * - <640px: the flow drops its inline labels and relies on the category grid,
 *   which goes from six columns to two.
 *
 * Container policy: the flow sits on the page. The two compared texts share
 * one surface split by a hairline; rows are never cards.
 *
 * Fixture policy: fixed token counts that add up. Before is 148,231 and after
 * is 42,118 when nothing extra is kept.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, ChevronRightIcon, LinkIcon, PinIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type CategoryId = 'system' | 'skills' | 'files' | 'tools' | 'summary' | 'messages';

const CATEGORIES: {id: CategoryId; label: string; before: number; after: number; note: string; color: string}[] = [
  {id: 'system', label: 'System prompt', before: 4096, after: 4096, note: 'Unchanged', color: 'var(--d-system)'},
  {id: 'skills', label: 'Skills', before: 6210, after: 6210, note: 'Unchanged', color: 'var(--d-skills)'},
  {id: 'files', label: 'Files', before: 22340, after: 8146, note: 'Old revisions dropped', color: 'var(--d-files)'},
  {id: 'tools', label: 'Tool results', before: 58905, after: 2418, note: 'Last result kept', color: 'var(--d-tools)'},
  {id: 'summary', label: 'Summary', before: 0, after: 8884, note: 'Written by compaction', color: 'var(--color-accent)'},
  {id: 'messages', label: 'Messages', before: 56680, after: 12364, note: 'Last 29 kept', color: 'var(--d-messages)'},
];
const BEFORE = CATEGORIES.reduce((sum, category) => sum + category.before, 0);
/** How the 8,884 summary tokens divide between their two sources. */
const SUMMARY_FROM = {tools: 3180, messages: 5704};

interface Message {
  id: string;
  from: 'Dana' | 'Agent' | 'Tool';
  text: string;
  more?: string;
  tokens: number;
}

const MESSAGES: Message[] = [
  {id: 'm-018', from: 'Dana', text: 'Can you rerun the BM25 baseline on the refreshed corpus and compare MRR@10 against the hybrid retriever?', tokens: 214},
  {id: 'm-019', from: 'Agent', text: 'BM25 on corpus v3 scores MRR@10 0.512, down 0.014 from v2. The hybrid retriever holds at 0.598.', more: 'The drop is spread across 41 of the 50 query groups, so it is not one bad bucket. Hybrid absorbs it because the dense side ignores repeated text.', tokens: 1892},
  {id: 'm-021', from: 'Tool', text: 'bm25_eval.py --corpus v3 --k 10', more: 'queries 2,000   hits@10 1,388   mrr@10 0.512\\nqueries 2,000   hits@10 1,571   mrr@10 0.598  (hybrid)\\nper-group table follows, 50 rows', tokens: 9418},
  {id: 'm-024', from: 'Dana', text: 'The drop is probably the near-duplicate pages we imported. Draft a dedupe pass before scoring.', tokens: 186},
  {id: 'm-025', from: 'Agent', text: 'I drafted scripts/dedupe.py. It uses MinHash over 5-word shingles with a 0.92 threshold and excludes flagged pages.', more: 'Excluding is safer than merging here. Merged pages would inherit the wrong anchors and break the click labels.', tokens: 2431},
  {id: 'm-026', from: 'Tool', text: 'dedupe.py --dry-run --threshold 0.92', more: 'pages read     60,204\\npages flagged   3,481\\nlargest cluster   212  (release notes, 2019 to 2024)', tokens: 11260},
  {id: 'm-041', from: 'Dana', text: 'Annotation disagreements are climbing again. Pull the ten worst kappa items so we can tighten the guide.', tokens: 205},
  {id: 'm-042', from: 'Agent', text: 'The ten lowest items sit between kappa 0.31 and 0.44. Eight of them are passages that only answer part of the question.', more: 'Proposed wording for guide v3: a passage earns partial credit when it answers at least one clause of the question without contradicting another.', tokens: 2087},
  {id: 'm-057', from: 'Agent', text: 'retrieval-eval.ipynb now sweeps k over 5, 10 and 20 and writes per-query reciprocal rank to eval_runs/.', more: 'Runs are named by date and configuration hash. Older runs in the same folder use the previous naming and are not comparable.', tokens: 1764},
  {id: 'm-089', from: 'Dana', text: 'Let us set the bar. We ship the hybrid retriever if MRR@10 is at least 0.61 on the deduped corpus with guide v3 labels.', tokens: 231},
  {id: 'm-090', from: 'Agent', text: 'Noted. We are 0.012 short. The reranker ablation says most of the headroom is in the top 20 candidates.', more: 'Widening the pool to 100 and reranking to 10 is the cheapest next experiment. I queued it behind the sweep.', tokens: 1508},
  {id: 'm-118', from: 'Dana', text: 'Please do not touch the staging index until Friday. Priya is demoing from it.', tokens: 164},
  {id: 'm-134', from: 'Dana', text: 'Before we scale the sweep, check the query sampler. The tail buckets look thin in last night’s run.', tokens: 198},
  {id: 'm-135', from: 'Agent', text: 'Confirmed. Buckets 8 to 10 were short by about 40% after the refresh. I patched the stratifier and restarted the sweep.', tokens: 1655},
  {id: 'm-207', from: 'Tool', text: 'sweep.py --configs 24 --corpus v3-dedup', more: 'hybrid + rerank   0.607\\nhybrid            0.601\\ndense only        0.574\\nbm25              0.526\\n20 more rows', tokens: 14220},
  {id: 'm-208', from: 'Agent', text: 'The sweep finished across 24 configurations. Hybrid with a cross-encoder reranker is best at MRR@10 0.607.', tokens: 2244},
  {id: 'm-266', from: 'Agent', text: 'The reranker adds 84 ms at p95, which is 22 ms over the search budget.', more: 'Reranking 50 candidates instead of 100 brings it to 47 ms and costs 0.002 MRR.', tokens: 1120},
];
const COLLAPSED = 340;

interface Line {
  id: string;
  text: string;
  sources: string[];
}

const SUMMARY: {title: string; lines: Line[]}[] = [
  {
    title: 'Findings',
    lines: [
      {id: 'f1', text: 'Refreshing the corpus to v3 dropped the BM25 baseline to MRR@10 0.512. The hybrid retriever held at 0.598.', sources: ['m-018', 'm-019', 'm-021']},
      {id: 'f2', text: 'Near-duplicate imports caused most of that drop. scripts/dedupe.py flags 3,481 of 60,204 pages at a 0.92 threshold.', sources: ['m-024', 'm-025', 'm-026']},
      {id: 'f3', text: 'Annotators disagree most on partial answers, with kappa between 0.31 and 0.44. Guide v3 adds partial credit.', sources: ['m-041', 'm-042']},
      {id: 'f4', text: 'The query sampler was about 40% short in buckets 8 to 10 after the refresh. It is patched and the sweep was rerun.', sources: ['m-134', 'm-135']},
      {id: 'f5', text: 'Best result so far is hybrid with a cross-encoder reranker, at MRR@10 0.607 across 24 configurations.', sources: ['m-207', 'm-208']},
    ],
  },
  {
    title: 'Decisions',
    lines: [
      {id: 'd1', text: 'Ship the hybrid retriever when MRR@10 reaches 0.61 on the deduped corpus with guide v3 labels.', sources: ['m-089']},
      {id: 'd2', text: 'Dedupe runs before every scoring pass. Flagged pages are excluded, not merged.', sources: ['m-025']},
    ],
  },
  {
    title: 'Still open',
    lines: [{id: 'o1', text: 'Most of the remaining headroom is in the top 20 candidates. The wider-pool experiment is queued.', sources: ['m-090']}],
  },
];
const LINES = SUMMARY.flatMap(section => section.lines);
const CITED = new Set(LINES.flatMap(line => line.sources));

const TREE: Record<CategoryId, {label: string; tokens: number}[]> = {
  system: [
    {label: 'Base instructions', tokens: 2310},
    {label: 'Tool definitions', tokens: 1786},
  ],
  skills: [
    {label: 'research-workflow', tokens: 2748},
    {label: 'eval-checklist', tokens: 2058},
    {label: 'citation-style', tokens: 1404},
  ],
  files: [
    {label: 'notebooks/retrieval-eval.ipynb', tokens: 3912},
    {label: 'corpus/annotation-guide.md', tokens: 2516},
    {label: 'scripts/dedupe.py', tokens: 1718},
  ],
  tools: [{label: 'pytest eval/, latest run', tokens: 2418}],
  summary: [
    {label: 'Findings', tokens: 5102},
    {label: 'Decisions', tokens: 2371},
    {label: 'Still open', tokens: 1411},
  ],
  messages: [
    {label: 'Eval harness debugging, m-341 to m-356', tokens: 5206},
    {label: 'Corpus refresh planning, m-357 to m-364', tokens: 4090},
    {label: 'Next steps, m-365 to m-369', tokens: 3068},
  ],
};

const full = (n: number) => n.toLocaleString('en-US');
const kilo = (n: number) => (n < 1000 ? String(n) : \`\${(n / 1000).toFixed(1)}K\`);
const categoryOf = (message: Message): CategoryId => (message.from === 'Tool' ? 'tools' : 'messages');

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const NARROW = '@media (max-width: 899px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Distill's teal is reserved for the summary; every other source has its own hue. */
const theme = {
  '--color-accent': 'light-dark(#0A7268, #5CCFC0)',
  '--color-text-accent': 'light-dark(#086057, #7ADBCE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04201C)',
  '--color-accent-muted': 'light-dark(rgba(10, 114, 104, 0.09), rgba(92, 207, 192, 0.13))',
  '--color-background-body': 'light-dark(#F3F6F5, #101312)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1E1D)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1E1D)',
  '--color-text-secondary': 'light-dark(#53625F, #A5B1AE)',
  '--d-system': 'light-dark(#6F7F86, #8B9BA2)',
  '--d-skills': 'light-dark(#7F5DB3, #9778CF)',
  '--d-files': 'light-dark(#A96A1C, #C98F45)',
  '--d-tools': 'light-dark(#3F76BD, #5B8FD6)',
  '--d-messages': 'light-dark(#AE4A74, #CF6E98)',
  '--d-lost': 'light-dark(#A4480B, #FFB583)',
  '--d-lost-wash': 'light-dark(rgba(196, 92, 20, 0.10), rgba(255, 165, 105, 0.13))',
} as CSSProperties;

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', textAlign: 'end', whiteSpace: 'nowrap'},
  fill: (color: string) => ({backgroundColor: color}),
  wide: (width: string) => ({width}),
  span: (left: string, width: string) => ({insetInlineStart: left, width}),

  // ---- frame ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, boxSizing: 'border-box', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 14},
  mark: {width: 24, height: 24, flexShrink: 0},
  page: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflowY: {default: 'hidden', [NARROW]: 'auto'}},

  // ---- token flow ----
  flow: {flexShrink: 0, paddingInline: {default: 24, [PHONE]: 16}, paddingTop: {default: 20, [PHONE]: 16}, paddingBottom: 18},
  headline: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, rowGap: 0, marginBottom: 14},
  big: {fontSize: '1.75rem', lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  bars: {position: 'relative'},
  band: {position: 'relative', height: 30, borderRadius: 8, overflow: 'hidden'},
  bandAfter: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  part: {position: 'absolute', insetBlock: 0, display: 'flex', alignItems: 'center', overflow: 'hidden', boxShadow: 'inset -1.5px 0 0 var(--color-background-body)', transitionProperty: 'opacity, inset-inline-start, width', transitionDuration: {default: '420ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  partText: {paddingInline: 10, fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-background-surface)', whiteSpace: 'nowrap', display: {default: 'inline', [PHONE]: 'none'}, fontVariantNumeric: 'tabular-nums'},
  dim: {opacity: 0.28},
  ribbons: {display: 'block', width: '100%', height: {default: 56, [PHONE]: 40}},
  ribbon: {transitionProperty: 'opacity', transitionDuration: {default: '200ms', [CALM]: '0ms'}},
  freed: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  key: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [NARROW]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 4, marginTop: 12, marginInline: -10},
  keyItem: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr)', columnGap: 8, paddingBlock: 6, paddingInline: 10, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  keyOn: {backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  swatch: {width: 10, height: 10, marginTop: 5, borderRadius: 3},

  // ---- tabs and split ----
  tabs: {display: 'flex', alignItems: 'center', flexShrink: 0, paddingInline: {default: 14, [PHONE]: 6}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  split: {flexGrow: 1, minHeight: {default: 0, [NARROW]: 'auto'}, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 7fr)', [NARROW]: 'minmax(0, 1fr)'}, backgroundColor: 'var(--color-background-surface)'},
  side: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0},
  sideEnd: {borderInlineStartWidth: {default: 1, [NARROW]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 10, boxSizing: 'border-box', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  search: {flexGrow: 1, flexBasis: 160, minWidth: 140},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}},
  source: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, paddingInlineStart: 12, paddingInlineEnd: 4, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontWeight: 500},
  sourceX: {display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},

  // ---- messages ----
  message: {position: 'relative', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  messageOn: {backgroundColor: 'var(--color-accent-muted)'},
  messageHead: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', columnGap: 12, width: '100%', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: {default: 64, [PHONE]: 60}, paddingBlock: 12, boxSizing: 'border-box', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem'},
  clamp: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'},
  meta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginTop: 4},
  lost: {color: 'var(--d-lost)', fontWeight: 600},
  linked: {color: 'var(--color-text-accent)', fontWeight: 500},
  more: {margin: 0, paddingInlineStart: {default: 88, [PHONE]: 16}, paddingInlineEnd: {default: 64, [PHONE]: 16}, paddingBottom: 14, color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap', textWrap: 'pretty'},
  pin: {position: 'absolute', top: 10, insetInlineEnd: {default: 18, [PHONE]: 10}, display: 'grid', placeItems: 'center', width: {default: 32, [PHONE]: 40}, height: {default: 32, [PHONE]: 40}, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  pinOn: {color: 'var(--color-on-accent)', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}},

  // ---- summary ----
  doc: {paddingInline: {default: 14, [PHONE]: 6}, paddingBlock: 14, maxWidth: 720},
  sectionTitle: {paddingInline: 10, paddingTop: 12, paddingBottom: 4},
  line: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 14, alignItems: 'start', width: '100%', paddingInline: 10, paddingBlock: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontSize: '0.9375rem', lineHeight: '24px'},
  lineOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 3px 0 0 var(--color-accent)'},
  cites: {display: 'inline-flex', alignItems: 'center', gap: 5, height: 24, color: 'var(--color-text-secondary)', fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums'},
  notice: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginInline: {default: 24, [PHONE]: 16}, marginTop: 18, paddingBlock: 8, paddingInlineStart: 14, paddingInlineEnd: 8, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--d-lost-wash)', color: 'var(--d-lost)', fontWeight: 500, maxWidth: 672, boxSizing: 'border-box'},
  kept: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'start', paddingInline: 10, paddingBlock: 6, fontSize: '0.9375rem', lineHeight: '24px'},

  // ---- context tree ----
  tree: {flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}, backgroundColor: 'var(--color-background-surface)', paddingBlock: 12},
  treeInner: {maxWidth: 960, marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 8}},
  node: {display: 'grid', gridTemplateColumns: {default: '16px minmax(0, 1fr) minmax(0, 300px) 64px 44px', [PHONE]: '16px minmax(0, 1fr) 72px 48px'}, alignItems: 'center', columnGap: {default: 14, [PHONE]: 10}, width: '100%', minHeight: 44, paddingInline: 10, boxSizing: 'border-box', borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  nodeOn: {backgroundColor: 'var(--color-accent-muted)'},
  leaf: {minHeight: 36, backgroundColor: 'transparent'},
  meter: {height: 8, borderRadius: 4, backgroundColor: 'var(--color-overlay-hover)', overflow: 'hidden'},
  meterFill: {display: 'block', height: '100%', minWidth: 2, borderRadius: 4, transitionProperty: 'width', transitionDuration: {default: '420ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  faded: {opacity: 0.55},
  share: {display: {default: 'block', [PHONE]: 'none'}},
  chevron: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function DistillMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M2 3h20l-7.5 9H9.5z" style={{fill: 'var(--color-accent)'}} opacity="0.38" />
      <path d="M9.5 12h5v6.5a2.5 2.5 0 0 1-5 0z" style={{fill: 'var(--color-accent)'}} />
    </svg>
  );
}

type Totals = Record<CategoryId, number>;

/** Lays categories end to end on the shared 0..BEFORE scale, as percentages. */
function layOut(key: 'before' | 'after', totals: Totals) {
  let at = 0;
  return Object.fromEntries(
    CATEGORIES.map(category => {
      const size = key === 'before' ? category.before : totals[category.id];
      const slot = {x: (at / BEFORE) * 100, w: (size / BEFORE) * 100, tokens: size};
      at += size;
      return [category.id, slot];
    }),
  ) as Record<CategoryId, {x: number; w: number; tokens: number}>;
}

const ribbon = (a0: number, a1: number, b0: number, b1: number) => \`M\${a0} 0 L\${a1} 0 C\${a1} 50 \${b1} 50 \${b1} 100 L\${b0} 100 C\${b0} 50 \${a0} 50 \${a0} 0Z\`;

function TokenFlow({totals, active, onPick, keptCount}: {totals: Totals; active: CategoryId | null; onPick: (id: CategoryId | null) => void; keptCount: number}) {
  const top = layOut('before', totals);
  const bottom = layOut('after', totals);
  const after = Object.values(totals).reduce((sum, n) => sum + n, 0);
  const freed = BEFORE - after;
  const isLit = (id: CategoryId) => active === null || active === id;
  const toolsShare = (SUMMARY_FROM.tools / BEFORE) * 100;
  const toggle = (id: CategoryId) => onPick(active === id ? null : id);
  return (
    <section aria-label="Token flow" {...stylex.props(s.flow)}>
      <div {...stylex.props(s.headline)} role="status">
        <span {...stylex.props(s.big)}>{full(after)} tokens</span>
        <span {...stylex.props(s.quiet)}>
          down from {full(BEFORE)}, {Math.round((freed / BEFORE) * 100)}% smaller
          {keptCount > 0 && \`, with \${keptCount} kept word for word\`}
        </span>
      </div>
      <div {...stylex.props(s.bars)}>
        <div aria-hidden="true" {...stylex.props(s.band)}>
          {CATEGORIES.filter(category => category.before > 0).map(category => (
            <div key={category.id} onClick={() => toggle(category.id)} {...stylex.props(s.part, s.fill(category.color), s.span(\`\${top[category.id].x}%\`, \`\${top[category.id].w}%\`), !isLit(category.id) && s.dim)}>
              {top[category.id].w > 12 && isLit(category.id) && <span {...stylex.props(s.partText)}>{category.label}</span>}
            </div>
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.ribbons)}>
          {/* What the summary condensed: wide where it left, narrow where it landed. */}
          {(['tools', 'messages'] as const).map(id => {
            const from = top[id];
            const kept = bottom[id].w;
            const start = bottom.summary.x + (id === 'messages' ? toolsShare : 0);
            const end = id === 'tools' ? bottom.summary.x + toolsShare : bottom.summary.x + bottom.summary.w;
            return <path key={id} d={ribbon(from.x + kept, from.x + from.w, start, end)} style={{fill: 'var(--color-accent)'}} opacity={active === 'summary' || active === id ? 0.34 : active ? 0.05 : 0.15} {...stylex.props(s.ribbon)} />;
          })}
          {CATEGORIES.filter(category => category.before > 0).map(category => {
            const from = top[category.id];
            const to = bottom[category.id];
            return <path key={category.id} d={ribbon(from.x, from.x + to.w, to.x, to.x + to.w)} style={{fill: category.color}} opacity={active === null ? 0.42 : isLit(category.id) ? 0.62 : 0.08} {...stylex.props(s.ribbon)} />;
          })}
        </svg>
        <div aria-hidden="true" {...stylex.props(s.band, s.bandAfter)}>
          {CATEGORIES.map(category => (
            <div key={category.id} onClick={() => toggle(category.id)} {...stylex.props(s.part, s.fill(category.color), s.span(\`\${bottom[category.id].x}%\`, \`\${bottom[category.id].w}%\`), !isLit(category.id) && s.dim)} />
          ))}
          <span {...stylex.props(s.freed, s.wide(\`\${(freed / BEFORE) * 100}%\`))}>{full(freed)} tokens freed</span>
        </div>
      </div>
      <div role="group" aria-label="Categories" {...stylex.props(s.key)}>
        {CATEGORIES.map(category => (
          <Tap key={category.id} xstyle={[s.keyItem, active === category.id && s.keyOn]} aria-pressed={active === category.id} onClick={() => toggle(category.id)}>
            <span {...stylex.props(s.swatch, s.fill(category.color))} />
            <span style={{minWidth: 0}}>
              <span {...stylex.props(s.strong, s.truncate)} style={{display: 'block'}}>
                {category.label}
              </span>
              <span {...stylex.props(s.small, s.truncate)} style={{display: 'block'}}>
                {category.before === 0 ? \`new, \${kilo(totals[category.id])}\` : category.before === totals[category.id] ? \`\${kilo(category.before)}, unchanged\` : \`\${kilo(category.before)} to \${kilo(totals[category.id])}\`}
              </span>
            </span>
          </Tap>
        ))}
      </div>
    </section>
  );
}

function MessageRow({message, isOn, isKept, onSelect, onKeep}: {message: Message; isOn: boolean; isKept: boolean; onSelect: () => void; onKeep: () => void}) {
  const cites = LINES.filter(line => line.sources.includes(message.id)).length;
  return (
    <li {...stylex.props(s.message, isOn && s.messageOn)}>
      <Tap xstyle={s.messageHead} aria-expanded={isOn} onClick={onSelect}>
        <span {...stylex.props(s.strong)}>{message.from}</span>
        <span>
          <span {...stylex.props(message.from === 'Tool' && s.mono, !isOn && s.clamp)}>{message.text}</span>
          <span {...stylex.props(s.small, s.meta)}>
            {message.id}
            <span>{full(message.tokens)} tokens</span>
            {isKept ? (
              <span {...stylex.props(s.linked)}>Kept word for word</span>
            ) : cites === 0 ? (
              <span {...stylex.props(s.lost)}>Not in summary</span>
            ) : (
              <span>
                In {cites} summary {cites === 1 ? 'line' : 'lines'}
              </span>
            )}
          </span>
        </span>
      </Tap>
      <Tap xstyle={[s.pin, isKept && s.pinOn]} aria-pressed={isKept} aria-label={\`Keep \${message.id} word for word\`} title={isKept ? 'Stop keeping word for word' : 'Keep word for word'} onClick={onKeep}>
        <Icon icon={PinIcon} size="sm" color="inherit" />
      </Tap>
      {isOn && message.more && <p {...stylex.props(s.more, message.from === 'Tool' && s.mono)}>{message.more}</p>}
    </li>
  );
}

function ContextTree({totals, kept, active}: {totals: Totals; kept: Message[]; active: CategoryId | null}) {
  const [shut, setShut] = useState<CategoryId[]>(['system', 'skills', 'tools']);
  const after = Object.values(totals).reduce((sum, n) => sum + n, 0);
  const longest = Math.max(...Object.values(totals));
  return (
    <div {...stylex.props(s.tree)}>
      <div {...stylex.props(s.treeInner)}>
        {CATEGORIES.map(category => {
          const isOpen = active === category.id || !shut.includes(category.id);
          const extra = kept.filter(message => categoryOf(message) === category.id).map(message => ({label: \`\${message.id}, kept word for word\`, tokens: message.tokens}));
          return (
            <div key={category.id}>
              <Tap xstyle={[s.node, active === category.id && s.nodeOn]} aria-expanded={isOpen} onClick={() => setShut(isOpen ? [...shut, category.id] : shut.filter(id => id !== category.id))}>
                <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                  <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                </span>
                <span {...stylex.props(s.truncate)}>
                  <span {...stylex.props(s.strong)}>{category.label}</span>
                  <span {...stylex.props(s.small)}>&ensp;{category.note}</span>
                </span>
                <span {...stylex.props(s.meter)}>
                  <span {...stylex.props(s.meterFill, s.fill(category.color), s.wide(\`\${(totals[category.id] / longest) * 100}%\`))} />
                </span>
                <span {...stylex.props(s.num, s.strong)}>{full(totals[category.id])}</span>
                <span {...stylex.props(s.num, s.quiet, s.share)}>{Math.round((totals[category.id] / after) * 100)}%</span>
              </Tap>
              {isOpen &&
                [...TREE[category.id], ...extra].map(leaf => (
                  <div key={leaf.label} {...stylex.props(s.node, s.leaf)}>
                    <span />
                    <span {...stylex.props(s.truncate, s.quiet)}>{leaf.label}</span>
                    <span {...stylex.props(s.meter)}>
                      <span {...stylex.props(s.meterFill, s.faded, s.fill(category.color), s.wide(\`\${(leaf.tokens / longest) * 100}%\`))} />
                    </span>
                    <span {...stylex.props(s.num, s.quiet)}>{full(leaf.tokens)}</span>
                    <span {...stylex.props(s.num, s.quiet, s.share)}>{Math.round((leaf.tokens / after) * 100)}%</span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============= PAGE =============

type Filter = 'all' | 'lost' | 'kept';

export default function CompactionInspector() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [tab, setTab] = useState('compare');
  const [active, setActive] = useState<CategoryId | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [lineId, setLineId] = useState<string | null>(null);
  const [messageId, setMessageId] = useState<string | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const toast = useToast();

  const keptMessages = MESSAGES.filter(message => kept.includes(message.id));
  const totals = useMemo(
    () => Object.fromEntries(CATEGORIES.map(category => [category.id, category.after + MESSAGES.filter(m => kept.includes(m.id) && categoryOf(m) === category.id).reduce((sum, m) => sum + m.tokens, 0)])) as Totals,
    [kept],
  );
  const lost = MESSAGES.filter(message => !CITED.has(message.id) && !kept.includes(message.id));
  const changes = kept.filter(id => !saved.includes(id)).length + saved.filter(id => !kept.includes(id)).length;
  const line = LINES.find(item => item.id === lineId);

  const visible = MESSAGES.filter(message => {
    if (line) {
      return line.sources.includes(message.id);
    }
    if (active === 'tools' && message.from !== 'Tool') return false;
    if (active === 'messages' && message.from === 'Tool') return false;
    if (filter === 'lost' && !lost.includes(message)) return false;
    if (filter === 'kept' && !kept.includes(message.id)) return false;
    return \`\${message.text} \${message.more ?? ''} \${message.id} \${message.from}\`.toLowerCase().includes(query.trim().toLowerCase());
  });

  const keep = (id: string) => setKept(kept.includes(id) ? kept.filter(other => other !== id) : [...kept, id]);
  const showLost = () => {
    setLineId(null);
    setQuery('');
    setActive(null);
    setFilter('lost');
    if (isNarrow) {
      setTab('messages');
    }
  };
  const save = () => {
    setSaved(kept);
    toast({body: \`Compaction updated. The next turn starts at \${full(Object.values(totals).reduce((sum, n) => sum + n, 0))} tokens.\`});
  };

  const current = isNarrow ? (tab === 'compare' ? 'summary' : tab) : tab === 'context' ? 'context' : 'compare';

  const messages = (
    <section aria-label="Collapsed messages" {...stylex.props(s.side)}>
      <div {...stylex.props(s.tools)}>
        {line ? (
          <span {...stylex.props(s.source)}>
            {line.sources.length} {line.sources.length === 1 ? 'message' : 'messages'} behind this line
            <Tap xstyle={s.sourceX} aria-label="Show all messages" onClick={() => setLineId(null)}>
              <Icon icon={XIcon} size="xsm" color="inherit" />
            </Tap>
          </span>
        ) : (
          <>
            <div {...stylex.props(s.search)}>
              <TextInput label="Search messages" isLabelHidden size="sm" placeholder={\`Search \${MESSAGES.length} of \${COLLAPSED}\`} startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
            </div>
            <SegmentedControl label="Show" size="sm" value={filter} onChange={next => setFilter(next as Filter)}>
              <SegmentedControlItem value="all" label="All" />
              <SegmentedControlItem value="lost" label={\`Missing \${lost.length}\`} />
              <SegmentedControlItem value="kept" label={\`Kept \${kept.length}\`} />
            </SegmentedControl>
          </>
        )}
      </div>
      <div {...stylex.props(s.scroll)}>
        {visible.length === 0 ? (
          <div style={{padding: 40}}>
            <EmptyState
              title={filter === 'lost' && query === '' ? 'Nothing is missing' : filter === 'kept' && query === '' ? 'Nothing kept yet' : 'No messages match'}
              description={filter === 'lost' && query === '' ? 'Every message shown here is in the summary or kept word for word.' : filter === 'kept' && query === '' ? 'Use the pin on a message to keep it word for word.' : 'Try a different word or show all messages.'}
              actions={
                <Button
                  label="Show all messages"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                    setActive(null);
                  }}
                />
              }
            />
          </div>
        ) : (
          <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
            {visible.map(message => (
              <MessageRow key={message.id} message={message} isOn={messageId === message.id} isKept={kept.includes(message.id)} onSelect={() => setMessageId(messageId === message.id ? null : message.id)} onKeep={() => keep(message.id)} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );

  const summary = (
    <section aria-label="Summary" {...stylex.props(s.side, s.sideEnd)}>
      <div {...stylex.props(s.scroll)}>
        {lost.length > 0 && (
          <div {...stylex.props(s.notice)}>
            <span {...stylex.props(s.grow)}>
              {lost.length} {lost.length === 1 ? 'message is' : 'messages are'} not in this summary
            </span>
            <Button label="Review" size="sm" variant="secondary" onClick={showLost} />
          </div>
        )}
        <div {...stylex.props(s.doc)}>
          {SUMMARY.map(section => (
            <div key={section.title}>
              <Heading level={4} accessibilityLevel={3} xstyle={s.sectionTitle}>
                {section.title}
              </Heading>
              {section.lines.map(item => {
                const isOn = lineId === item.id || (messageId !== null && item.sources.includes(messageId));
                return (
                  <Tap
                    key={item.id}
                    xstyle={[s.line, isOn && s.lineOn]}
                    aria-pressed={lineId === item.id}
                    aria-label={\`\${item.text} From \${item.sources.length} \${item.sources.length === 1 ? 'message' : 'messages'}.\`}
                    onClick={() => {
                      setMessageId(null);
                      setLineId(lineId === item.id ? null : item.id);
                      if (isNarrow && lineId !== item.id) {
                        setTab('messages');
                      }
                    }}>
                    <span style={{textWrap: 'pretty'}}>{item.text}</span>
                    <span {...stylex.props(s.cites)}>
                      <Icon icon={LinkIcon} size="xsm" color="inherit" />
                      {item.sources.length}
                    </span>
                  </Tap>
                );
              })}
            </div>
          ))}
          {keptMessages.length > 0 && (
            <div>
              <Heading level={4} accessibilityLevel={3} xstyle={s.sectionTitle}>
                Kept word for word
              </Heading>
              {keptMessages.map(message => (
                <div key={message.id} {...stylex.props(s.kept)}>
                  <span>
                    <span {...stylex.props(s.strong)}>{message.from}:</span> {message.text}
                  </span>
                  <span {...stylex.props(s.small)} style={{lineHeight: '24px'}}>
                    +{full(message.tokens)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <DistillMark />
              <span {...stylex.props(s.grow, s.truncate)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1} style={{display: 'inline'}}>
                  Retrieval eval deep-dive
                </Heading>
                {!isNarrow && <span {...stylex.props(s.quiet)}>&ensp;{COLLAPSED} messages compacted Jun 24 at 2:32 PM</span>}
              </span>
              <Button
                label={changes === 0 ? 'Up to date' : \`Save \${changes} \${changes === 1 ? 'change' : 'changes'}\`}
                variant={changes === 0 ? 'secondary' : 'primary'}
                isDisabled={changes === 0}
                icon={<Icon icon={CheckIcon} size="sm" color="inherit" />}
                onClick={save}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.page)}>
              <TokenFlow
                totals={totals}
                active={active}
                keptCount={kept.length}
                onPick={id => {
                  setActive(id);
                  setLineId(null);
                }}
              />
              <div {...stylex.props(s.tabs)}>
                <TabList value={current} onChange={setTab} aria-label="Views">
                  {isNarrow ? <Tab value="summary" label="Summary" /> : <Tab value="compare" label="Compare" />}
                  {isNarrow ? <Tab value="messages" label="Messages" /> : null}
                  <Tab value="context" label="Context now" />
                </TabList>
              </div>
              {current === 'context' ? (
                <ContextTree totals={totals} kept={keptMessages} active={active} />
              ) : (
                <div {...stylex.props(s.split)}>
                  {current !== 'summary' && messages}
                  {current !== 'messages' && summary}
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};