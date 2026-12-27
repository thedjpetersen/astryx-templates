var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Chat Compaction Inspector — a long agent chat that shows where its memory was folded ("Pleat").
 *
 * Frame: top bar (52px) with a context gauge | transcript and composer | inspector
 * panel (560px) for the fold you opened.
 *
 * Each compaction is a pleated line across the transcript. Messages above it
 * turn quiet because the agent only has their summary. The inspector shows the
 * savings as a waterfall, then every item that was summarized, dropped, added
 * or kept. Restoring an item puts its tokens back in the waterfall, in the
 * pleat, and in the gauge.
 *
 * Responsive contract:
 * - >=1100px: transcript and inspector sit side by side. The inspector starts open.
 * - <1100px: the inspector is a drawer opened from a pleat, full width on phones.
 *   Following a summary line back to its message closes the drawer first.
 *
 * Container policy: transcript turns are plain text, and only the user's turns
 * carry a fill. Context items are hairline rows with a diff gutter, never cards.
 *
 * Fixture policy: fixed token counts. Before, after and every waterfall step are
 * summed from the item rows.
 */

import {useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {ArrowUpIcon, ChevronRightIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const WINDOW = 200000;

type Kind = 'messages' | 'tools' | 'files' | 'notes' | 'base';
type Fate = 'summarized' | 'dropped' | 'added' | 'kept';

interface Entry {
  id: string;
  kind: Kind;
  fate: Fate;
  name: string;
  tokens: number;
  /** What the item held, shown when the row is opened. */
  peek: string;
}

interface Line {
  text: string;
  from: string[];
}

interface Fold {
  id: 'first' | 'second';
  title: string;
  when: string;
  covers: string;
  count: number;
  entries: Entry[];
  summary: {title: string; lines: Line[]}[];
}

const KIND_LABEL: Record<Kind, string> = {messages: 'Messages', tools: 'Tool results', files: 'Files', notes: 'Notes', base: 'Always loaded'};
const FATES: {id: Fate; label: string; note: string}[] = [
  {id: 'summarized', label: 'Summarized', note: 'Replaced by the summary'},
  {id: 'dropped', label: 'Dropped', note: 'Not in the summary'},
  {id: 'added', label: 'Added', note: 'Written by this compaction'},
  {id: 'kept', label: 'Kept as is', note: 'Unchanged'},
];

const FIRST: Fold = {
  id: 'first',
  title: 'First compaction',
  when: '9:48 AM',
  covers: 'Messages 1 to 42',
  count: 42,
  entries: [
    {id: 'a1', kind: 'messages', fate: 'summarized', name: 'Messages 1 to 42', tokens: 36072, peek: 'Schema review, three shard key options, the decision to hash customer_id, and the plan for the shadow write phase.'},
    {id: 'a2', kind: 'tools', fate: 'summarized', name: 'psql, 25 results', tokens: 22384, peek: 'Row counts per tenant, two EXPLAIN plans, and index sizes for orders and order_lines.'},
    {id: 'a3', kind: 'notes', fate: 'summarized', name: 'notes/plan-draft.md', tokens: 2300, peek: 'First draft of the cutover plan. Its three phases are in the summary.'},
    {id: 'a4', kind: 'files', fate: 'dropped', name: 'orders/schema-v1.sql', tokens: 6912, peek: 'CREATE TABLE orders (id bigserial PRIMARY KEY, customer_id bigint, region text, …)\\nReplaced by schema-v2.sql, which stays loaded.'},
    {id: 'a5', kind: 'files', fate: 'dropped', name: 'runbooks/shard-backfill.md', tokens: 3806, peek: 'Step 6 says to pause the billing export before the backfill starts. That step is not in the summary.'},
    {id: 'a6', kind: 'notes', fate: 'dropped', name: 'notes/decisions.md, old copy', tokens: 1120, peek: 'An earlier version of the file rewritten below.'},
    {id: 'a7', kind: 'messages', fate: 'added', name: 'Summary of messages 1 to 42', tokens: 3910, peek: 'Open the Summary tab to read it in full.'},
    {id: 'a8', kind: 'notes', fate: 'added', name: 'notes/decisions.md', tokens: 940, peek: 'Hash customer_id into 64 logical shards. Shadow writes for one week. Cut over region by region.'},
    {id: 'a9', kind: 'messages', fate: 'kept', name: 'Messages 43 to 120', tokens: 28660, peek: 'The most recent messages are always kept word for word.'},
    {id: 'a10', kind: 'files', fate: 'kept', name: 'orders/schema-v2.sql', tokens: 7148, peek: 'The current schema, edited 6 minutes before compaction.'},
    {id: 'a11', kind: 'tools', fate: 'kept', name: 'Web lookups, 4 results', tokens: 4118, peek: 'Postgres docs on logical replication slots and declarative partitioning.'},
    {id: 'a12', kind: 'base', fate: 'kept', name: 'Tool definitions', tokens: 3480, peek: 'Loaded on every turn.'},
    {id: 'a13', kind: 'base', fate: 'kept', name: 'System prompt', tokens: 2140, peek: 'Loaded on every turn.'},
    {id: 'a14', kind: 'base', fate: 'kept', name: 'sql-migration skill', tokens: 1860, peek: 'Loaded while the task touches SQL.'},
  ],
  summary: [
    {
      title: 'Decided',
      lines: [
        {text: 'Shard orders by a hash of customer_id into 64 logical shards. Region was rejected because the EU holds 61% of rows.', from: ['m3', 'm4']},
        {text: 'Run shadow writes for one full week before any reads move.', from: ['m5', 'm6']},
      ],
    },
    {
      title: 'Learned',
      lines: [
        {text: 'Twelve customers own 18% of all orders. They need their own shards.', from: ['m2']},
        {text: 'order_lines must move with orders. The join runs on every checkout.', from: ['m4']},
      ],
    },
    {title: 'Still open', lines: [{text: 'Who approves the cutover window for the EU region.', from: ['m6']}]},
  ],
};

const SECOND: Fold = {
  id: 'second',
  title: 'Second compaction',
  when: '11:16 AM',
  covers: 'Messages 43 to 96',
  count: 54,
  entries: [
    {id: 'b1', kind: 'messages', fate: 'summarized', name: 'Messages 43 to 96', tokens: 19870, peek: 'Shadow writer implementation, the replication lag scare, and the first two backfill rehearsals.'},
    {id: 'b2', kind: 'messages', fate: 'summarized', name: 'Summary of messages 1 to 42', tokens: 3910, peek: 'Folded into the new summary.'},
    {id: 'b3', kind: 'tools', fate: 'summarized', name: 'psql and bash, 27 results', tokens: 26340, peek: 'Replication lag samples, backfill timings per shard, and one failed dry run.'},
    {id: 'b4', kind: 'files', fate: 'dropped', name: 'logs/backfill-rehearsal.log', tokens: 9310, peek: 'shard 17   412,008 rows   3m 51s\\nshard 18   398,114 rows   3m 44s\\nshard 41   retried twice, lock timeout'},
    {id: 'b5', kind: 'tools', fate: 'dropped', name: 'Web lookups, 4 results', tokens: 4118, peek: 'Postgres docs on logical replication slots and declarative partitioning.'},
    {id: 'b6', kind: 'messages', fate: 'added', name: 'Summary of messages 1 to 96', tokens: 4620, peek: 'Open the Summary tab to read it in full.'},
    {id: 'b7', kind: 'messages', fate: 'kept', name: 'Messages 97 to 120', tokens: 8790, peek: 'The most recent messages are always kept word for word.'},
    {id: 'b8', kind: 'files', fate: 'kept', name: 'orders/schema-v2.sql', tokens: 7148, peek: 'The current schema.'},
    {id: 'b9', kind: 'base', fate: 'kept', name: 'Tool definitions', tokens: 3480, peek: 'Loaded on every turn.'},
    {id: 'b10', kind: 'base', fate: 'kept', name: 'System prompt', tokens: 2140, peek: 'Loaded on every turn.'},
    {id: 'b11', kind: 'base', fate: 'kept', name: 'sql-migration skill', tokens: 1860, peek: 'Loaded while the task touches SQL.'},
    {id: 'b12', kind: 'notes', fate: 'kept', name: 'notes/decisions.md', tokens: 940, peek: 'Hash customer_id into 64 logical shards. Shadow writes for one week. Cut over region by region.'},
  ],
  summary: [
    {
      title: 'Decided',
      lines: [
        {text: 'Shard by a hash of customer_id into 64 logical shards, with dedicated shards for the twelve largest customers.', from: ['m3', 'm4']},
        {text: 'Backfill four shards at a time. Eight pushed replication lag past 30 seconds.', from: ['m8']},
      ],
    },
    {title: 'Learned', lines: [{text: 'Shard 41 needed two retries because a nightly report holds a lock until 2:10 AM.', from: ['m8', 'm9']}]},
    {title: 'Still open', lines: [{text: 'Who approves the cutover window for the EU region.', from: ['m6']}]},
  ],
};

const FOLDS = {first: FIRST, second: SECOND};
type FoldId = keyof typeof FOLDS;

interface Turn {
  id: string;
  n: number;
  who: 'you' | 'agent';
  text: string;
}

const EARLY: Turn[] = [
  {id: 'm1', n: 1, who: 'you', text: 'We need to split the orders database before the holiday peak. Can you look at the schema and tell me what we are dealing with?'},
  {id: 'm2', n: 2, who: 'agent', text: 'The orders table has 412 million rows and grows by about 1.1 million a day. The load is uneven: twelve customers own 18% of all rows, and the EU region alone holds 61%.'},
  {id: 'm3', n: 11, who: 'you', text: 'So sharding by region is out. What about customer?'},
  {id: 'm4', n: 12, who: 'agent', text: 'Hashing customer_id into 64 logical shards spreads the load within 6% of even, once the twelve largest customers get shards of their own. order_lines has to move too, because every checkout joins the two.'},
  {id: 'm5', n: 40, who: 'you', text: 'Good. How long do we run both databases before we trust the new one?'},
  {id: 'm6', n: 41, who: 'agent', text: 'One full week of shadow writes, so we see a weekend and a billing run. After that we move reads one region at a time. Someone still needs to approve the window for the EU.'},
];
const MIDDLE: Turn[] = [
  {id: 'm7', n: 88, who: 'you', text: 'How did the second backfill rehearsal go?'},
  {id: 'm8', n: 89, who: 'agent', text: 'It finished in 3 hours 52 minutes with four shards running at a time. Eight at a time pushed replication lag past 30 seconds. Shard 41 retried twice on a lock timeout.'},
  {id: 'm9', n: 94, who: 'agent', text: 'I found the lock. The nightly revenue report holds it until 2:10 AM, so I moved the backfill start to 2:30.'},
];
const LATE: Turn[] = [
  {id: 'm10', n: 119, who: 'you', text: 'Schedule the real backfill for tonight, then.'},
  {id: 'm11', n: 120, who: 'agent', text: 'It is scheduled for 2:30 AM with four shards at a time. I will stop it if replication lag stays above 20 seconds for a full minute.'},
];

const full = (n: number) => n.toLocaleString('en-US');
const kilo = (n: number) => \`\${(n / 1000).toFixed(n < 10000 ? 1 : 0)}K\`;
const isGone = (entry: Entry) => entry.fate === 'summarized' || entry.fate === 'dropped';
const sum = (entries: Entry[]) => entries.reduce((total, entry) => total + entry.tokens, 0);

function measure(fold: Fold, restored: string[]) {
  const before = sum(fold.entries.filter(entry => entry.fate !== 'added'));
  const added = sum(fold.entries.filter(entry => entry.fate === 'added'));
  const gone = fold.entries.filter(entry => isGone(entry) && !restored.includes(entry.id));
  return {before, added, gone, after: before - sum(gone) + added};
}

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Plum marks the fold and everything the compaction wrote. */
const theme = {
  '--color-accent': 'light-dark(#8A2F62, #EFA6CC)',
  '--color-text-accent': 'light-dark(#7B2756, #F4BAD8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35102A)',
  '--color-accent-muted': 'light-dark(rgba(138, 47, 98, 0.09), rgba(239, 166, 204, 0.13))',
  '--color-background-body': 'light-dark(#FBF8F9, #141113)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D191C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D191C)',
  '--color-text-secondary': 'light-dark(#66575F, #B3A5AD)',
  '--p-turn': 'light-dark(#F0E8EC, #2B2429)',
  '--p-freed': 'light-dark(#E3CBD7, #573747)',
  '--p-gone': 'light-dark(#A9342F, #F2918C)',
  '--p-gone-wash': 'light-dark(rgba(169, 52, 47, 0.06), rgba(242, 145, 140, 0.09))',
  '--p-new': 'light-dark(#2B7248, #7CCB9A)',
  '--p-new-wash': 'light-dark(rgba(43, 114, 72, 0.07), rgba(124, 203, 154, 0.10))',
} as CSSProperties;

const pulse = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.45}, '100%': {opacity: 1}});
const flash = stylex.keyframes({
  '0%': {backgroundColor: 'var(--color-accent-muted)', boxShadow: '0 0 0 8px var(--color-accent-muted)'},
  '60%': {backgroundColor: 'var(--color-accent-muted)', boxShadow: '0 0 0 8px var(--color-accent-muted)'},
  '100%': {backgroundColor: 'transparent', boxShadow: '0 0 0 8px transparent'},
});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'end'},

  // ---- top bar ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: {default: 20, [PHONE]: 16}},
  mark: {width: 24, height: 24, flexShrink: 0},
  gauge: {display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', fontSize: '0.8125rem'},
  gaugeTrack: {width: {default: 132, [PHONE]: 56}, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--p-turn)'},
  gaugeFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '600ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},

  // ---- transcript ----
  chat: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBlock: 24},
  column: {maxWidth: 680, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  turns: {display: 'flex', flexDirection: 'column', gap: 18},
  turn: {position: 'relative', fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty', borderRadius: 'var(--radius-element)'},
  agent: {maxWidth: 600},
  you: {alignSelf: 'flex-end', maxWidth: '84%', paddingBlock: 10, paddingInline: 15, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--p-turn)'},
  folded: {color: 'var(--color-text-secondary)'},
  foldedYou: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  flash: {animationName: flash, animationDuration: '1800ms', animationFillMode: 'backwards'},
  thinking: {color: 'var(--color-text-secondary)', animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1400ms', animationIterationCount: 'infinite'},

  // ---- pleat ----
  pleat: {marginBlock: 28},
  pleatEdge: {display: 'block', width: '100%', height: 9, color: 'var(--color-accent)'},
  pleatEdgeFail: {color: 'var(--p-gone)'},
  pleatBody: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 10, paddingBlock: 12},
  pleatText: {flexGrow: 1, flexBasis: 210, minWidth: 0},
  pair: {display: 'grid', rowGap: 4, width: 176, flexShrink: 0, flexGrow: {default: 0, [PHONE]: 1}},
  pairRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 36px', alignItems: 'center', columnGap: 8, fontSize: '0.75rem', lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  pairBar: {height: 8, borderRadius: 2.5, backgroundColor: 'var(--p-freed)'},
  pairAfter: {backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},

  // ---- composer ----
  foot: {flexShrink: 0, paddingBottom: 18},
  box: {display: 'flex', alignItems: 'flex-end', gap: 8, padding: 8, paddingInlineStart: 16, borderRadius: 24, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 16px rgba(0, 0, 0, 0.05)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 16px rgba(0, 0, 0, 0.05)'}},
  field: {flexGrow: 1, minWidth: 0, height: 24, marginBlock: 4, padding: 0, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '24px', '::placeholder': {color: 'var(--color-text-secondary)'}},

  // ---- inspector ----
  panel: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  panelHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 52, flexShrink: 0, paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 10},
  panelBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  lead: {paddingInline: {default: 24, [PHONE]: 16}, paddingBottom: 18},
  big: {fontSize: '1.875rem', lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},

  // ---- waterfall ----
  fall: {marginTop: 18, marginInline: -8},
  step: {display: 'grid', gridTemplateColumns: {default: '104px minmax(0, 1fr) 72px', [PHONE]: '94px minmax(0, 1fr) 64px'}, alignItems: 'center', columnGap: 12, width: '100%', height: 30, paddingInline: 8, boxSizing: 'border-box', borderRadius: 'var(--radius-inner)', fontSize: '0.8125rem'},
  stepTap: {backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  stepOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  track: {position: 'relative', height: '100%'},
  slab: {position: 'absolute', top: 7, height: 16, minWidth: 2, borderRadius: 3, backgroundColor: 'var(--color-accent)', transitionProperty: 'width, inset-inline-start', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  slabGone: {backgroundColor: 'var(--p-freed)'},
  drop: {position: 'absolute', top: -7, width: 1, height: 14, backgroundColor: 'var(--color-border-emphasized)', transitionProperty: 'inset-inline-start', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  at: (left: string, width: string) => ({insetInlineStart: left, width}),
  from: (left: string) => ({insetInlineStart: left}),
  wide: (width: string) => ({width}),

  // ---- items ----
  tabs: {position: 'sticky', top: 0, zIndex: 1, backgroundColor: 'var(--color-background-surface)', paddingInline: {default: 14, [PHONE]: 6}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  group: {display: 'flex', alignItems: 'baseline', gap: 10, paddingInline: {default: 24, [PHONE]: 16}, paddingTop: 18, paddingBottom: 6},
  items: {listStyle: 'none', margin: 0, padding: 0},
  item: {position: 'relative'},
  itemRow: {display: 'grid', gridTemplateColumns: '12px minmax(0, 1fr) 60px', alignItems: 'start', paddingBlock: 10, columnGap: 10, width: '100%', minHeight: 40, boxSizing: 'border-box', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: {default: 118, [PHONE]: 112}, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  itemRowPlain: {paddingInlineEnd: {default: 24, [PHONE]: 16}},
  isGone: {backgroundColor: {default: 'var(--p-gone-wash)', ':hover': 'var(--color-overlay-hover)'}},
  isNew: {backgroundColor: {default: 'var(--p-new-wash)', ':hover': 'var(--color-overlay-hover)'}},
  itemName: {minWidth: 0, overflowWrap: 'anywhere'},
  sign: {fontWeight: 600, textAlign: 'center'},
  signGone: {color: 'var(--p-gone)'},
  signNew: {color: 'var(--p-new)'},
  struck: {textDecorationLine: 'line-through', textDecorationColor: 'var(--p-gone)', textDecorationThickness: 1},
  restore: {position: 'absolute', top: 6, insetInlineEnd: {default: 20, [PHONE]: 12}},
  peek: {margin: 0, paddingInlineStart: {default: 46, [PHONE]: 38}, paddingInlineEnd: 24, paddingBlock: 10, color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', textWrap: 'pretty'},
  empty: {paddingInline: 24, paddingBlock: 24, color: 'var(--color-text-secondary)'},

  // ---- summary ----
  doc: {paddingInline: {default: 14, [PHONE]: 6}, paddingBlock: 6, paddingBottom: 28},
  docTitle: {paddingInline: 10, paddingTop: 16, paddingBottom: 2},
  line: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 16px', columnGap: 12, width: '100%', paddingInline: 10, paddingBlock: 7, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'}, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty'},
  lineGo: {display: 'grid', placeItems: 'center', height: 24, color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function PleatMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M3 5.5 9 3v15.5L3 21z" style={{fill: 'var(--color-accent)'}} />
      <path d="M9 3l6 2.5V21l-6-2.5z" style={{fill: 'var(--color-accent)'}} opacity="0.45" />
      <path d="M15 5.5 21 3v15.5L15 21z" style={{fill: 'var(--color-accent)'}} opacity="0.75" />
    </svg>
  );
}

/** A pleated edge: the paper above this line has been folded away. */
function PleatEdge({id, isFailed}: {id: string; isFailed: boolean}) {
  return (
    <svg aria-hidden="true" {...stylex.props(s.pleatEdge, isFailed && s.pleatEdgeFail)}>
      <defs>
        <pattern id={id} width="14" height="9" patternUnits="userSpaceOnUse">
          <path d={isFailed ? 'M0 4.5h7' : 'M0 7.5 7 1.5 14 7.5'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </pattern>
      </defs>
      <rect width="100%" height="9" fill={\`url(#\${id})\`} />
    </svg>
  );
}

function Pleat({fold, restored, status, isOpen, onInspect, onRetry}: {fold: Fold; restored: string[]; status: 'done' | 'failed' | 'busy'; isOpen: boolean; onInspect: () => void; onRetry: () => void}) {
  const {before, after} = measure(fold, restored);
  return (
    <section aria-label={fold.title} {...stylex.props(s.pleat)}>
      <PleatEdge id={\`pleat-\${fold.id}\`} isFailed={status !== 'done'} />
      <div {...stylex.props(s.pleatBody)} role="status">
        <div {...stylex.props(s.pleatText)}>
          <div {...stylex.props(s.strong)}>{status === 'done' ? \`\${full(before - after)} tokens freed\` : status === 'busy' ? \`Summarizing \${fold.count} messages\` : 'Compaction timed out'}</div>
          <div {...stylex.props(s.small)}>{status === 'done' ? \`\${fold.covers} are now a summary\` : status === 'busy' ? 'The chat stays open while this runs' : 'The summary took longer than 30 seconds. Nothing was removed.'}</div>
        </div>
        {status === 'done' && (
          <div {...stylex.props(s.pair)} role="img" aria-label={\`\${full(before)} tokens before, \${full(after)} after\`}>
            <div {...stylex.props(s.pairRow)}>
              <span {...stylex.props(s.pairBar)} />
              <span {...stylex.props(s.num)}>{kilo(before)}</span>
            </div>
            <div {...stylex.props(s.pairRow)}>
              <span {...stylex.props(s.pairBar, s.pairAfter, s.wide(\`\${(after / before) * 100}%\`))} />
              <span {...stylex.props(s.num)}>{kilo(after)}</span>
            </div>
          </div>
        )}
        {status === 'done' && <Button label={isOpen ? 'Inspecting' : 'Inspect'} size="sm" aria-pressed={isOpen} onClick={onInspect} />}
        {status === 'failed' && <Button label="Try again" size="sm" onClick={onRetry} />}
        {status === 'busy' && <Spinner size="sm" aria-label="Compacting" />}
      </div>
      <PleatEdge id={\`pleat-\${fold.id}-end\`} isFailed={status !== 'done'} />
    </section>
  );
}

function Waterfall({fold, restored, kind, onKind}: {fold: Fold; restored: string[]; kind: Kind | null; onKind: (kind: Kind | null) => void}) {
  const {before, added, gone, after} = measure(fold, restored);
  const share = (n: number) => \`\${(n / before) * 100}%\`;
  let level = before;
  const steps = (['messages', 'tools', 'files', 'notes'] as Kind[])
    .filter(id => fold.entries.some(entry => entry.kind === id && isGone(entry)))
    .map(id => {
      const size = sum(gone.filter(entry => entry.kind === id));
      level -= size;
      return {id, size, left: level};
    });
  return (
    <div {...stylex.props(s.fall)}>
      <div {...stylex.props(s.step)}>
        <span {...stylex.props(s.strong)}>Before</span>
        <span {...stylex.props(s.track)}>
          <span {...stylex.props(s.slab, s.at('0%', '100%'))} />
        </span>
        <span {...stylex.props(s.num, s.strong)}>{full(before)}</span>
      </div>
      {steps.map(step => (
        <Tap key={step.id} xstyle={[s.step, s.stepTap, kind === step.id && s.stepOn]} aria-pressed={kind === step.id} aria-label={\`\${KIND_LABEL[step.id]}, \${full(step.size)} tokens removed. Show only these.\`} onClick={() => onKind(kind === step.id ? null : step.id)}>
          <span>{KIND_LABEL[step.id]}</span>
          <span {...stylex.props(s.track)}>
            <span {...stylex.props(s.slab, s.slabGone, s.at(share(step.left), share(step.size)))} />
            <span {...stylex.props(s.drop, s.from(share(step.left + step.size)))} />
          </span>
          <span {...stylex.props(s.num)}>{step.size === 0 ? '0' : \`−\${full(step.size)}\`}</span>
        </Tap>
      ))}
      <div {...stylex.props(s.step)}>
        <span>Summary</span>
        <span {...stylex.props(s.track)}>
          <span {...stylex.props(s.slab, s.at(share(level), share(added)))} />
          <span {...stylex.props(s.drop, s.from(share(level)))} />
        </span>
        <span {...stylex.props(s.num)}>+{full(added)}</span>
      </div>
      <div {...stylex.props(s.step)}>
        <span {...stylex.props(s.strong)}>After</span>
        <span {...stylex.props(s.track)}>
          <span {...stylex.props(s.slab, s.at('0%', share(after)))} />
          <span {...stylex.props(s.drop, s.from(share(after)))} />
        </span>
        <span {...stylex.props(s.num, s.strong)}>{full(after)}</span>
      </div>
    </div>
  );
}

function ItemRow({entry, isRestored, isOpen, onToggle, onRestore}: {entry: Entry; isRestored: boolean; isOpen: boolean; onToggle: () => void; onRestore: () => void}) {
  const gone = isGone(entry);
  const isOut = gone && !isRestored;
  const sign = isOut ? '−' : entry.fate === 'added' ? '+' : '';
  return (
    <li {...stylex.props(s.item)}>
      <Tap xstyle={[s.itemRow, !gone && s.itemRowPlain, isOut && s.isGone, entry.fate === 'added' && s.isNew]} aria-expanded={isOpen} onClick={onToggle}>
        <span aria-hidden="true" {...stylex.props(s.sign, isOut ? s.signGone : s.signNew)}>
          {sign}
        </span>
        <span {...stylex.props(s.itemName, isOut && s.struck)}>{entry.name}</span>
        <span {...stylex.props(s.num, s.quiet)}>{full(entry.tokens)}</span>
      </Tap>
      {gone && (
        <span {...stylex.props(s.restore)}>
          <Button label={isRestored ? 'Undo' : 'Restore'} aria-label={\`\${isRestored ? 'Remove again' : 'Restore'}: \${entry.name}\`} size="sm" variant={isRestored ? 'secondary' : 'ghost'} icon={isRestored ? <Icon icon={Undo2Icon} size="xsm" color="inherit" /> : undefined} onClick={onRestore} />
        </span>
      )}
      {isOpen && <p {...stylex.props(s.peek)}>{entry.peek}</p>}
    </li>
  );
}

function Inspector({fold, restored, onRestore, onClose, onFollow}: {fold: Fold; restored: string[]; onRestore: (id: string) => void; onClose: () => void; onFollow: (turnId: string) => void}) {
  const [tab, setTab] = useState('items');
  const [kind, setKind] = useState<Kind | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const {before, after} = measure(fold, restored);
  const back = fold.entries.filter(entry => restored.includes(entry.id));
  const shown = fold.entries.filter(entry => kind === null || entry.kind === kind);
  return (
    <section aria-label={fold.title} {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelHead)}>
        <span {...stylex.props(s.grow, s.truncate)}>
          <span {...stylex.props(s.strong)}>{fold.title}</span>
          <span {...stylex.props(s.quiet)}>&ensp;{fold.when}</span>
        </span>
        <IconButton label="Close inspector" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div {...stylex.props(s.panelBody)}>
        <div {...stylex.props(s.lead)}>
          <div role="status">
            <div {...stylex.props(s.big)}>{full(before - after)} tokens freed</div>
            <div {...stylex.props(s.quiet)}>
              {Math.round(((before - after) / before) * 100)}% smaller
              {back.length > 0 && \`, with \${back.length} \${back.length === 1 ? 'item' : 'items'} restored\`}
            </div>
          </div>
          <Waterfall fold={fold} restored={restored} kind={kind} onKind={next => {
            setKind(next);
            setTab('items');
          }} />
        </div>
        <div {...stylex.props(s.tabs)}>
          <TabList value={tab} onChange={setTab} aria-label="Inspector">
            <Tab value="items" label={kind ? \`\${KIND_LABEL[kind]} only\` : \`\${fold.entries.length} items\`} />
            <Tab value="summary" label="Summary" />
          </TabList>
        </div>
        {tab === 'items' ? (
          <div style={{paddingBottom: 28}}>
            {FATES.map(fate => {
              const rows = shown.filter(entry => entry.fate === fate.id);
              if (rows.length === 0) return null;
              return (
                <div key={fate.id}>
                  <div {...stylex.props(s.group)}>
                    <Heading level={4} accessibilityLevel={3}>
                      {fate.label}
                    </Heading>
                    <span {...stylex.props(s.small)}>{fate.note}</span>
                  </div>
                  <ul {...stylex.props(s.items)}>
                    {rows.map(entry => (
                      <ItemRow key={entry.id} entry={entry} isRestored={restored.includes(entry.id)} isOpen={open === entry.id} onToggle={() => setOpen(open === entry.id ? null : entry.id)} onRestore={() => onRestore(entry.id)} />
                    ))}
                  </ul>
                </div>
              );
            })}
            {kind && (
              <div style={{padding: '16px 24px 0'}}>
                <Button label="Show all items" size="sm" onClick={() => setKind(null)} />
              </div>
            )}
          </div>
        ) : (
          <div {...stylex.props(s.doc)}>
            {fold.summary.map(section => (
              <div key={section.title}>
                <Heading level={4} accessibilityLevel={3} xstyle={s.docTitle}>
                  {section.title}
                </Heading>
                {section.lines.map(line => (
                  <Tap key={line.text} xstyle={s.line} title="Show in chat" onClick={() => onFollow(line.from[0])}>
                    <span>{line.text}</span>
                    <span {...stylex.props(s.lineGo)}>
                      <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                    </span>
                  </Tap>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function AiChatCompactionInspector() {
  const isWide = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [openFold, setOpenFold] = useState<FoldId | null | undefined>(undefined);
  const [restored, setRestored] = useState<string[]>([]);
  const [second, setSecond] = useState<'failed' | 'busy' | 'done'>('failed');
  const [sent, setSent] = useState<Turn[]>([]);
  const [isThinking, setThinking] = useState(false);
  const [draft, setDraft] = useState('');
  const [lit, setLit] = useState<{id: string; at: number} | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  // Open on arrival where it has its own column, closed where it would cover the chat.
  const current = openFold === undefined ? (isWide ? 'first' : null) : openFold;

  const secondNow = measure(SECOND, restored);
  const restoredFirst = sum(FIRST.entries.filter(entry => restored.includes(entry.id)));
  const typed = sent.reduce((total, turn) => total + Math.round(turn.text.length / 4) + 20, 0);
  const used = (second === 'done' ? secondNow.after : secondNow.before) + restoredFirst + typed;

  const toggleRestore = (id: string) => setRestored(now => (now.includes(id) ? now.filter(other => other !== id) : [...now, id]));
  const retry = () => {
    setSecond('busy');
    later(() => setSecond('done'), 1800);
  };
  const follow = (id: string) => {
    if (!isWide) {
      setOpenFold(null);
    }
    later(() => {
      setLit(now => ({id, at: (now?.at ?? 0) + 1}));
      log.current?.querySelector(\`[data-turn="\${id}"]\`)?.scrollIntoView({block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }, isWide ? 0 : 260);
  };

  // Start at the latest turn, then follow new ones.
  useEffect(() => {
    const node = log.current;
    node?.scrollTo({top: node.scrollHeight, behavior: sent.length === 0 ? 'instant' : 'smooth'});
  }, [sent.length, isThinking]);

  const send = () => {
    const text = draft.trim();
    if (!text || isThinking) return;
    setDraft('');
    const n = 121 + sent.length;
    setSent(now => [...now, {id: \`s\${n}\`, n, who: 'you', text}]);
    setThinking(true);
    later(() => {
      setThinking(false);
      setSent(now => [...now, {id: \`s\${n + 1}\`, n: n + 1, who: 'agent', text: second === 'done' ? 'I have the summary of messages 1 to 96 and everything after that. The backfill still starts at 2:30 AM with four shards at a time.' : 'I have the summary of messages 1 to 42 and everything after that. The backfill still starts at 2:30 AM with four shards at a time.'}]);
    }, 1100);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  const firstFolded = !restored.includes('a1');
  const middleFolded = second === 'done' && !restored.includes('b1');
  const turns = (list: Turn[], isFolded: boolean) => (
    <div {...stylex.props(s.turns)}>
      {list.map(turn => (
        <div key={turn.id === lit?.id ? \`\${turn.id}-\${lit.at}\` : turn.id} data-turn={turn.id} {...stylex.props(s.turn, turn.who === 'you' ? s.you : s.agent, isFolded && s.folded, isFolded && turn.who === 'you' && s.foldedYou, lit?.id === turn.id && s.flash)}>
          {turn.text}
        </div>
      ))}
    </div>
  );

  const inspector = current && <Inspector key={current} fold={FOLDS[current]} restored={restored} onRestore={toggleRestore} onClose={() => setOpenFold(null)} onFollow={follow} />;

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <PleatMark />
              <span {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Orders database sharding
                </Heading>
              </span>
              <span {...stylex.props(s.gauge)} role="status" aria-label={\`Context: \${full(used)} of \${full(WINDOW)} tokens used\`}>
                <span {...stylex.props(s.gaugeTrack)}>
                  <span {...stylex.props(s.gaugeFill, s.wide(\`\${(used / WINDOW) * 100}%\`))} />
                </span>
                {kilo(used)} {isPhone ? '' : \`of \${WINDOW / 1000}K tokens\`}
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.chat)}>
              <div ref={log} tabIndex={0} role="log" aria-label="Conversation" {...stylex.props(s.log)}>
                <div {...stylex.props(s.column)}>
                  {turns(EARLY, firstFolded)}
                  <Pleat fold={FIRST} restored={restored} status="done" isOpen={current === 'first'} onInspect={() => setOpenFold(current === 'first' ? null : 'first')} onRetry={retry} />
                  {turns(MIDDLE, middleFolded)}
                  <Pleat fold={SECOND} restored={restored} status={second} isOpen={current === 'second'} onInspect={() => setOpenFold(current === 'second' ? null : 'second')} onRetry={retry} />
                  {turns([...LATE, ...sent], false)}
                  {isThinking && (
                    <div {...stylex.props(s.turn, s.thinking)} style={{marginTop: 18}} role="status">
                      Thinking
                    </div>
                  )}
                </div>
              </div>
              <div {...stylex.props(s.foot)}>
                <div {...stylex.props(s.column)}>
                  <div {...stylex.props(s.box)}>
                    <textarea aria-label="Message" rows={1} placeholder="Reply" value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onKey} {...stylex.props(s.field)} />
                    <IconButton label="Send" variant="primary" isDisabled={draft.trim() === '' || isThinking} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} onClick={send} />
                  </div>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isWide && inspector ? (
            <LayoutPanel width={560} padding={0} hasDivider isScrollable={false} label="Compaction">
              {inspector}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer isOpen={current !== null} onOpenChange={isOpen => !isOpen && setOpenFold(null)} label="Compaction" width={560} experimental={{isFullWidthOnMobile: true}} padding={0}>
          {inspector}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};