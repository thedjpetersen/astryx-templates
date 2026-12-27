var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Diff Compare Viewer: a pull request open for review ("Splice").
 *
 * Frame: header 68 (title, branches, review action) | tool bar 44 (progress,
 * comments, split/unified) | file rail 252 | diff (fill).
 *
 * Responsive contract:
 * - >=1100px: file rail and split diff.
 * - 760-1099px: the rail moves into a Drawer behind the file count.
 * - <760px: always unified, with one line-number gutter instead of two. The
 *   split/unified control is hidden because two panes cannot be read here.
 * - Long lines wrap inside their cell. The page never scrolls sideways.
 *
 * Container policy: files are full-bleed sections with sticky headers. Comment
 * threads are the only bordered objects, so they stand out from code.
 *
 * Fixture policy: each file is one annotated listing (" ", "+", "-"). Line
 * numbers, counts, hidden context, split pairing and word highlights are all
 * computed from it, so applying a suggestion updates every one of them.
 */

import {Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, CopyIcon, FilesIcon, GitPullRequestIcon, MessageSquareIcon, PlusIcon, UnfoldVerticalIcon} from 'lucide-react';

// ============= FIXTURES =============

type Tone = 'blue' | 'teal' | 'orange' | 'pink' | 'green' | 'purple';
const PEOPLE = {
  me: {name: 'Kofi Mensah', tone: 'blue'},
  ines: {name: 'Inês Duarte', tone: 'orange'},
  noor: {name: 'Noor Haddad', tone: 'teal'},
} satisfies Record<string, {name: string; tone: Tone}>;
type PersonId = keyof typeof PEOPLE;

interface SourceFile {
  path: string;
  status: 'modified' | 'added' | 'deleted';
  listing: string;
}

const FILES: SourceFile[] = [
  {
    path: 'src/retry/policy.ts',
    status: 'modified',
    listing: \`
 import {type RetryContext} from './context';
 import {isRetryableStatus} from './status';
+import {jitterFor} from './jitter';
 
-const MAX_ATTEMPTS = 3;
+const MAX_ATTEMPTS = 5;
+const BASE_DELAY_MS = 200;
+const MAX_DELAY_MS = 8_000;
 
 export interface RetryDecision {
   shouldRetry: boolean;
   delayMs: number;
   // Why we stopped. Shown in the request log.
   reason?: 'attempts' | 'status' | 'aborted';
 }
 
 const STOP: RetryDecision = {shouldRetry: false, delayMs: 0};
 
 // Read the server's own advice, if it sent any.
 export function retryAfterMs(headers: Headers): number | null {
   const value = headers.get('retry-after');
   if (value === null) {
     return null;
   }
   const seconds = Number(value);
   return Number.isFinite(seconds) ? seconds * 1_000 : null;
 }
 
 export function decideRetry(ctx: RetryContext, attempt: number): RetryDecision {
   if (ctx.signal?.aborted) {
     return {...STOP, reason: 'aborted'};
   }
   if (attempt >= MAX_ATTEMPTS) {
     return {...STOP, reason: 'attempts'};
   }
-  if (!isRetryableStatus(ctx.status)) {
+  if (!isRetryableStatus(ctx.status, ctx.method)) {
     return {...STOP, reason: 'status'};
   }
-  // Wait the same time between attempts.
-  return {shouldRetry: true, delayMs: 500};
+  // Double the wait each time, and spread clients out so they
+  // do not all come back in the same second.
+  const advised = retryAfterMs(ctx.headers);
+  const backoff = BASE_DELAY_MS * 2 ** (attempt - 1);
+  const delayMs = backoff + jitterFor(ctx.requestId, attempt);
+  return {shouldRetry: true, delayMs: advised ?? delayMs};
 }\`,
  },
  {
    path: 'src/retry/jitter.ts',
    status: 'added',
    listing: \`
+// Spread retries over a fifth of the delay. Same input, same answer.
+export function jitterFor(requestId: string, attempt: number): number {
+  let hash = attempt;
+  for (const char of requestId) {
+    hash = (hash * 31 + char.charCodeAt(0)) % 997;
+  }
+  return Math.round((hash / 997) * 0.2 * 200 * attempt);
+}\`,
  },
  {
    path: 'src/retry/fixed-delay.ts',
    status: 'deleted',
    listing: \`
-import {sleep} from '../time';
-
-export async function fixedDelay(ms = 500): Promise<void> {
-  await sleep(ms);
-}\`,
  },
  {
    path: 'tests/retry/policy.test.ts',
    status: 'modified',
    listing: \`
 import {describe, expect, it} from 'vitest';
 import {decideRetry} from '../../src/retry/policy';
 import {contextFor} from './fixtures';
 
 describe('decideRetry', () => {
   it('stops when the caller aborts', () => {
     const ctx = contextFor({status: 503, aborted: true});
     expect(decideRetry(ctx, 1).reason).toBe('aborted');
   });
 
-  it('waits 500 ms between attempts', () => {
+  it('doubles the wait between attempts', () => {
     const ctx = contextFor({status: 503});
-    expect(decideRetry(ctx, 1).delayMs).toBe(500);
+    const waits = [1, 2, 3].map(n => decideRetry(ctx, n).delayMs);
+    expect(waits[1]).toBeGreaterThan(waits[0] * 1.5);
+    expect(waits[2]).toBeGreaterThan(waits[1] * 1.5);
+  });
+
+  it('prefers the delay the server asked for', () => {
+    const ctx = contextFor({status: 429, retryAfter: '3'});
+    expect(decideRetry(ctx, 1).delayMs).toBe(3_000);
   });
 });\`,
  },
];

interface Comment {
  who: PersonId;
  when: string;
  text: string;
  /** Replacement for the commented line. */
  suggestion?: string;
}
type Side = 'old' | 'new';
interface Thread {
  id: string;
  path: string;
  side: Side;
  line: number;
  isResolved?: boolean;
  isApplied?: boolean;
  comments: Comment[];
}
const THREADS: Thread[] = [
  {
    id: 'cap',
    path: 'src/retry/policy.ts',
    side: 'new',
    line: 42,
    comments: [
      {
        who: 'noor',
        when: '2 hours ago',
        text: 'MAX_DELAY_MS is declared but never used. Five attempts stay under it today, but the next person who raises the limit gets a wait with no ceiling.',
        suggestion: '  const delayMs = Math.min(backoff + jitterFor(ctx.requestId, attempt), MAX_DELAY_MS);',
      },
      {who: 'ines', when: '1 hour ago', text: 'Good catch. I had the cap in an earlier version and lost it in a rebase.'},
    ],
  },
  {
    id: 'hash',
    path: 'src/retry/jitter.ts',
    side: 'new',
    line: 3,
    isResolved: true,
    comments: [
      {who: 'noor', when: 'Yesterday', text: 'Why not Math.random()?'},
      {who: 'ines', when: 'Yesterday', text: 'The tests need the same answer every run, and support can work out the exact wait from a request id.'},
    ],
  },
  {
    id: 'magic',
    path: 'src/retry/jitter.ts',
    side: 'new',
    line: 7,
    comments: [{who: 'noor', when: '2 hours ago', text: 'Can this 200 come from BASE_DELAY_MS? They will drift apart otherwise.'}],
  },
];

// ============= DIFF MODEL =============

type Mark = ' ' | '+' | '-';
interface Line {
  mark: Mark;
  text: string;
  old?: number;
  new?: number;
  /** Characters that changed inside a replaced line. */
  changed?: [number, number];
}
type Chunk = {kind: 'lines'; lines: Line[]} | {kind: 'gap'; key: string; lines: Line[]};
const CONTEXT = 3;

const words = (text: string) => text.match(/\\w+|\\s+|[^\\w\\s]/g) ?? [];

/** Trim the shared start and end; what is left is what changed. */
function changedRange(a: string, b: string): {a: [number, number]; b: [number, number]} | null {
  const x = words(a);
  const y = words(b);
  let head = 0;
  while (head < x.length && head < y.length && x[head] === y[head]) head++;
  let tail = 0;
  while (tail < x.length - head && tail < y.length - head && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
  const chars = (w: string[], from: number, to: number) => w.slice(from, to).join('').length;
  const start = chars(x, 0, head);
  const shared = (start + chars(x, x.length - tail, x.length)) / Math.max(a.trim().length, b.trim().length);
  // Two lines with little in common are a rewrite. Marking words there is noise.
  if (shared < 0.45) return null;
  return {a: [start, a.length - chars(x, x.length - tail, x.length)], b: [start, b.length - chars(y, y.length - tail, y.length)]};
}

function parse(listing: string): Line[] {
  let o = 0;
  let n = 0;
  const lines: Line[] = listing
    .replace(/^\\n/, '')
    .split('\\n')
    .map(raw => {
      const mark = (raw[0] ?? ' ') as Mark;
      return {mark, text: raw.slice(1), old: mark === '+' ? undefined : ++o, new: mark === '-' ? undefined : ++n};
    });
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].mark !== '-') continue;
    let j = i;
    while (lines[j]?.mark === '-') j++;
    for (let k = 0; i + k < j && lines[j + k]?.mark === '+'; k++) {
      const range = changedRange(lines[i + k].text, lines[j + k].text);
      if (!range) continue;
      lines[i + k].changed = range.a;
      lines[j + k].changed = range.b;
    }
    i = j;
  }
  return lines;
}

/** Unchanged lines more than three away from a change are folded into a gap. */
function chunk(path: string, lines: Line[]): Chunk[] {
  const isNear = lines.map((_, i) => lines.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some(l => l.mark !== ' '));
  const out: Chunk[] = [];
  lines.forEach((line, i) => {
    const kind = isNear[i] ? 'lines' : 'gap';
    const tail = out[out.length - 1];
    if (tail?.kind === kind) tail.lines.push(line);
    else out.push(kind === 'lines' ? {kind, lines: [line]} : {kind, key: \`\${path}:\${line.new}\`, lines: [line]});
  });
  return out;
}

/** Side by side: a run of removals is lined up with the additions after it. */
function pair(lines: Line[]): [Line | null, Line | null][] {
  const out: [Line | null, Line | null][] = [];
  for (let i = 0; i < lines.length; ) {
    if (lines[i].mark === ' ') {
      out.push([lines[i], lines[i]]);
      i++;
      continue;
    }
    const removed: Line[] = [];
    const added: Line[] = [];
    while (lines[i]?.mark === '-') removed.push(lines[i++]);
    while (lines[i]?.mark === '+') added.push(lines[i++]);
    for (let k = 0; k < Math.max(removed.length, added.length); k++) out.push([removed[k] ?? null, added[k] ?? null]);
  }
  return out;
}

const count = (lines: Line[], mark: Mark) => lines.filter(l => l.mark === mark).length;

// ============= HIGHLIGHTING =============

type Syntax = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'call';
const SCANNER = /(\\/\\/.*$)|('[^']*')|(\\b\\d[\\d_.]*\\b)|(\\b(?:import|from|const|let|export|function|return|if|for|of|interface|type|async|await|true|false|null)\\b)|(\\b(?:number|string|boolean|void)\\b|\\b[A-Z][a-z]\\w*\\b)|(\\b\\w+(?=\\())/g;
const GROUPS: Syntax[] = ['comment', 'string', 'number', 'keyword', 'type', 'call'];

function scan(text: string): {text: string; syntax: Syntax}[] {
  const out: {text: string; syntax: Syntax}[] = [];
  let at = 0;
  for (const m of text.matchAll(SCANNER)) {
    if (m.index > at) out.push({text: text.slice(at, m.index), syntax: 'plain'});
    out.push({text: m[0], syntax: GROUPS[m.slice(1).findIndex(g => g !== undefined)]});
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({text: text.slice(at), syntax: 'plain'});
  return out;
}

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/** StyleX drops light-dark() inside rules, so Splice's own ink is set on the root. */
const theme = {
  '--color-accent': 'light-dark(#5140B8, #B6ABFF)',
  '--color-text-accent': 'light-dark(#5140B8, #B6ABFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #170F47)',
  '--color-accent-muted': 'light-dark(rgba(81, 64, 184, 0.09), rgba(182, 171, 255, 0.15))',
  '--ground': 'light-dark(#F5F5F8, #161618)',
  '--add-line': 'light-dark(#E8F7ED, #15291C)',
  '--add-gutter': 'light-dark(#CFEFDA, #1C3B28)',
  '--add-word': 'light-dark(#A6E3BB, #2B6641)',
  '--add-ink': 'light-dark(#17713D, #74D49A)',
  '--del-line': 'light-dark(#FDECEB, #331A1B)',
  '--del-gutter': 'light-dark(#F9D6D3, #4A2324)',
  '--del-word': 'light-dark(#F6B5B0, #853436)',
  '--del-ink': 'light-dark(#B3261E, #FF9A94)',
  '--mod-ink': 'light-dark(#96690A, #E8BE5A)',
  '--syn-keyword': 'light-dark(#8030A8, #D7A9FF)',
  '--syn-string': 'light-dark(#8F4700, #F2B880)',
  '--syn-number': 'light-dark(#0A5AA8, #8FC6FF)',
  '--syn-type': 'light-dark(#0B656C, #7ED7DA)',
  '--syn-call': 'light-dark(#2B4FB0, #A3BCFF)',
} as CSSProperties;

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', margin: 0, borderWidth: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  fixed: {flexShrink: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 68, boxSizing: 'border-box', paddingInline: {default: 20, [PHONE]: 14}, paddingBlock: 10},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 600, textWrap: 'pretty'},
  number: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sub: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 7, rowGap: 2, fontSize: '0.8125rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  branch: {fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', paddingInline: 6, borderRadius: 4, color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  verdicts: {display: 'flex', alignItems: 'center', gap: 6},
  verdict: {position: 'relative', display: 'inline-flex'},
  verdictMark: {position: 'absolute', insetInlineEnd: -3, bottom: -3, display: 'grid', placeItems: 'center', width: 14, height: 14, borderRadius: 'var(--radius-full)', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  verdictInk: (bg: string) => ({backgroundColor: bg, color: 'var(--color-background-surface)'}),
  review: {display: 'flex', flexDirection: 'column', gap: 12},
  choice: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10, alignItems: 'center', width: '100%', height: 34, paddingInline: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  choiceOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  radio: {width: 14, height: 14, boxSizing: 'border-box', borderRadius: 'var(--radius-full)', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  radioOn: {borderWidth: 4.5, borderColor: 'var(--color-accent)'},

  // ---- tool bar ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 44, paddingInline: {default: 20, [PHONE]: 8}, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  progress: {display: 'flex', gap: 2, width: {default: 120, [PHONE]: 56}, height: 6},
  progressPart: (grow: number) => ({flexGrow: grow, flexBasis: 0, minWidth: 4, borderRadius: 2}),
  progressOn: {backgroundColor: 'var(--color-accent)'},
  progressOff: {backgroundColor: 'var(--color-border-emphasized)'},
  jump: {display: 'flex', alignItems: 'center', gap: 2, marginInlineStart: 'auto'},
  jumpText: {marginInlineEnd: 4},

  // ---- file rail ----
  rail: {height: '100%', boxSizing: 'border-box', overflowY: 'auto', paddingBlock: 10, paddingInline: 8, backgroundColor: 'var(--color-background-surface)'},
  folder: {display: 'flex', alignItems: 'center', height: 28, paddingInline: 8, marginBlockStart: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  railFile: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 8, width: '100%', height: 32, paddingInline: 8, borderRadius: 'var(--radius-inner)', fontSize: '0.8125rem', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  railViewed: {color: 'var(--color-text-secondary)'},
  railOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  openCount: {display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-accent)', fontVariantNumeric: 'tabular-nums'},
  railTotal: {display: 'flex', gap: 8, paddingInline: 8, paddingBlockEnd: 6, fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- files ----
  scroll: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--ground)', overflowAnchor: 'none'},
  file: {marginBlockEnd: 14, backgroundColor: 'var(--color-background-surface)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  fileHead: {position: 'sticky', top: 0, zIndex: 3, display: 'flex', alignItems: 'center', gap: 8, height: 40, paddingInlineStart: 8, paddingInlineEnd: {default: 16, [PHONE]: 10}, backgroundColor: 'var(--color-background-surface)', borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)', marginBlockStart: -1},
  path: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', direction: 'rtl', textAlign: 'start'},
  pathText: {unicodeBidi: 'plaintext'},
  added: {color: 'var(--add-ink)'},
  removed: {color: 'var(--del-ink)'},
  stats: {display: 'inline-flex', gap: 6, fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', flexShrink: 0},
  code: {fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px', fontVariantLigatures: 'none'},
  uni: {display: 'grid', gridTemplateColumns: {default: '46px 46px 20px minmax(0, 1fr)', [PHONE]: '38px 16px minmax(0, 1fr)'}},
  split: {display: 'grid', gridTemplateColumns: '46px 20px minmax(0, 1fr) 46px 20px minmax(0, 1fr)'},
  no: {display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', width: '100%', boxSizing: 'border-box', paddingInlineEnd: 8, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', userSelect: 'none'},
  noTap: {position: 'relative', color: {default: 'var(--color-text-secondary)', ':hover': 'transparent', ':focus-visible': 'transparent'}, '--plus': {default: '0', ':hover': '1', ':focus-visible': '1'}},
  noPlus: {position: 'absolute', insetInlineEnd: 4, top: 1, display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 4, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', opacity: 'var(--plus)'},
  sign: {textAlign: 'center', userSelect: 'none', color: 'var(--color-text-secondary)'},
  text: {minWidth: 0, paddingInlineEnd: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', tabSize: 2},
  /** Wrapped lines continue two characters inside the line they belong to. */
  hang: (indent: number) => ({paddingInlineStart: \`\${indent + 2}ch\`, textIndent: \`\${-indent - 2}ch\`}),
  seam: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  addLine: {backgroundColor: 'var(--add-line)'},
  addNo: {backgroundColor: 'var(--add-gutter)'},
  addSign: {backgroundColor: 'var(--add-line)', color: 'var(--add-ink)'},
  addWord: {backgroundColor: 'var(--add-word)', borderRadius: 2},
  delLine: {backgroundColor: 'var(--del-line)'},
  delNo: {backgroundColor: 'var(--del-gutter)'},
  delSign: {backgroundColor: 'var(--del-line)', color: 'var(--del-ink)'},
  delWord: {backgroundColor: 'var(--del-word)', borderRadius: 2},
  blank: {gridColumn: 'span 3', backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 5px, var(--color-border) 5px 6px)'},
  gap: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 30, paddingInline: 14, fontSize: '0.75rem', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-accent)'}, backgroundColor: 'var(--ground)', borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)'},
  // syntax
  comment: {color: 'var(--color-text-secondary)'},
  string: {color: 'var(--syn-string)'},
  numeral: {color: 'var(--syn-number)'},
  keyword: {color: 'var(--syn-keyword)'},
  type: {color: 'var(--syn-type)'},
  call: {color: 'var(--syn-call)'},

  // ---- threads ----
  threadRow: {display: 'flex', paddingBlock: 10, paddingInline: {default: 14, [PHONE]: 10}, backgroundColor: 'var(--ground)', borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)', scrollMarginBlock: 120},
  threadRight: {paddingInlineStart: 'calc(50% + 14px)'},
  threadLeft: {paddingInlineEnd: 'calc(50% + 14px)'},
  thread: {width: '100%', maxWidth: 680, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)', overflow: 'hidden'},
  threadHot: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 1px var(--color-accent)'},
  remark: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10, paddingInline: 14, paddingBlockStart: 12},
  remarkHead: {display: 'flex', alignItems: 'baseline', gap: 8, fontSize: '0.8125rem', lineHeight: '20px'},
  remarkText: {margin: 0, fontSize: '0.875rem', lineHeight: '21px'},
  proposal: {marginBlockStart: 8, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-inner)', overflow: 'hidden'},
  proposalHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, paddingInlineStart: 10, paddingInlineEnd: 4, fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  proposalLine: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', paddingBlock: 2},
  threadFoot: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 14, paddingBlock: 12},
  replyBox: {flexGrow: 1, minWidth: 0, height: 32, boxSizing: 'border-box', paddingInline: 12, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', ':focus': 'var(--color-accent)'}, borderRadius: 'var(--radius-element)', outline: 'none', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: {default: '0.8125rem', [PHONE]: '1rem'}, '::placeholder': {color: 'var(--color-text-secondary)'}},
  resolved: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 36, paddingInline: 14, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  draft: {display: 'flex', flexDirection: 'column', gap: 8, padding: 12},
  draftFoot: {display: 'flex', gap: 6},
  end: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBlockStart: 10, paddingBlockEnd: 36, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
});

const SYNTAX_STYLE = {plain: null, comment: s.comment, string: s.string, number: s.numeral, keyword: s.keyword, type: s.type, call: s.call};
const toneVars = (tone: Tone) => ({'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`}) as CSSProperties;
const Face = ({id}: {id: PersonId}) => <Avatar name={PEOPLE[id].name} size={24} alt="" style={toneVars(PEOPLE[id].tone)} />;

// ============= DOMAIN GLYPHS =============

/** A square with what happened to the file: a dot, a plus or a minus. */
function StatusGlyph({status}: {status: SourceFile['status']}) {
  const ink = {modified: 'var(--mod-ink)', added: 'var(--add-ink)', deleted: 'var(--del-ink)'}[status];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label={status} style={{flexShrink: 0}}>
      <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="none" stroke={ink} strokeWidth="1.500" />
      {status === 'modified' ? <circle cx="8" cy="8" r="2.200" fill={ink} /> : <path d={status === 'added' ? 'M8 5v6M5 8h6' : 'M5 8h6'} stroke={ink} strokeWidth="1.600" strokeLinecap="round" />}
    </svg>
  );
}

const Stats = ({lines}: {lines: Line[]}) => (
  <span {...stylex.props(s.stats)}>
    {count(lines, '+') > 0 && <span {...stylex.props(s.added)}>{\`+\${count(lines, '+')}\`}</span>}
    {count(lines, '-') > 0 && <span {...stylex.props(s.removed)}>{\`−\${count(lines, '-')}\`}</span>}
  </span>
);

// ============= CODE =============

/** Syntax color and word highlight are independent, so tokens split at the edges. */
function CodeText({line}: {line: Pick<Line, 'text' | 'mark' | 'changed'>}) {
  const [from, to] = line.changed ?? [0, 0];
  let at = 0;
  return scan(line.text).flatMap((token, i) => {
    const start = at;
    at += token.text.length;
    const cuts = [start, Math.min(Math.max(from, start), at), Math.min(Math.max(to, start), at), at];
    return [0, 1, 2].map(k => {
      const text = line.text.slice(cuts[k], cuts[k + 1]);
      return (
        text && (
          <span key={\`\${i}-\${k}\`} {...stylex.props(SYNTAX_STYLE[token.syntax], k === 1 && (line.mark === '+' ? s.addWord : s.delWord))}>
            {text}
          </span>
        )
      );
    });
  });
}

function LineNo({value, line, side, onComment}: {value?: number; line: Line; side: Side; onComment?: (side: Side, no: number) => void}) {
  const tint = line.mark === '+' ? s.addNo : line.mark === '-' ? s.delNo : null;
  if (!value || !onComment) return <span {...stylex.props(s.no, tint)}>{value}</span>;
  return (
    // Only changed lines are tab stops. Context lines still take a click.
    <button type="button" tabIndex={line.mark === ' ' ? -1 : 0} aria-label={\`Comment on line \${value}\`} onClick={() => onComment(side, value)} {...stylex.props(s.tap, s.no, tint, s.noTap)}>
      {value}
      <span {...stylex.props(s.noPlus)}>
        <Icon icon={PlusIcon} size="xsm" color="inherit" />
      </span>
    </button>
  );
}

function SignAndText({line, hasSeam}: {line: Line; hasSeam?: boolean}) {
  return (
    <>
      <span {...stylex.props(s.sign, line.mark === '+' && s.addSign, line.mark === '-' && s.delSign, hasSeam && s.fixed)}>{line.mark === '-' ? '−' : line.mark}</span>
      <span {...stylex.props(s.text, s.hang(line.text.search(/\\S|$/)), line.mark === '+' && s.addLine, line.mark === '-' && s.delLine)}>
        <CodeText line={line} />
      </span>
    </>
  );
}

// ============= THREADS =============

function ThreadCard({thread, isHot, onReply, onResolve, onApply}: {thread: Thread; isHot: boolean; onReply: (text: string) => void; onResolve: (isResolved: boolean) => void; onApply: (suggestion: string) => void}) {
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  if (thread.isResolved && !isOpen)
    return (
      <div {...stylex.props(s.thread)}>
        <button type="button" aria-expanded={false} onClick={() => setIsOpen(true)} {...stylex.props(s.tap, s.resolved)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
          <span {...stylex.props(s.grow, s.truncate)}>{thread.isApplied ? 'Suggestion applied' : \`Resolved: \${thread.comments[0].text}\`}</span>
          <span>{thread.comments.length}</span>
          <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
        </button>
      </div>
    );
  const send = () => {
    if (!text.trim()) return;
    onReply(text.trim());
    setText('');
  };
  return (
    <div {...stylex.props(s.thread, isHot && s.threadHot)}>
      {thread.comments.map((c, i) => (
        <div key={i} {...stylex.props(s.remark)}>
          <Face id={c.who} />
          <div style={{minWidth: 0}}>
            <div {...stylex.props(s.remarkHead)}>
              <span {...stylex.props(s.strong)}>{c.who === 'me' ? 'You' : PEOPLE[c.who].name}</span>
              <span {...stylex.props(s.small)}>{c.when}</span>
            </div>
            <p {...stylex.props(s.remarkText)}>{c.text}</p>
            {c.suggestion && (
              <div {...stylex.props(s.proposal)}>
                <div {...stylex.props(s.proposalHead)}>
                  <span {...stylex.props(s.grow)}>Suggested change</span>
                  {!thread.isApplied && <Button size="sm" variant="ghost" xstyle={s.fixed} label="Apply" onClick={() => onApply(c.suggestion!)} />}
                </div>
                <div {...stylex.props(s.code, s.proposalLine, s.addLine)}>
                  <span {...stylex.props(s.sign, s.addSign)}>+</span>
                  <span {...stylex.props(s.text, s.hang(0))}>
                    <CodeText line={{mark: '+', text: c.suggestion.trimStart()}} />
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
      <div {...stylex.props(s.threadFoot)}>
        <input aria-label="Reply" placeholder="Reply" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} {...stylex.props(s.replyBox)} />
        {text.trim() ? <Button variant="primary" xstyle={s.fixed} label="Reply" onClick={send} /> : <Button xstyle={s.fixed} label={thread.isResolved ? 'Reopen' : 'Resolve'} onClick={() => { onResolve(!thread.isResolved); setIsOpen(false); }} />}
      </div>
    </div>
  );
}

function DraftCard({where, onAdd, onCancel}: {where: string; onAdd: (text: string) => void; onCancel: () => void}) {
  const [text, setText] = useState('');
  return (
    <div {...stylex.props(s.thread, s.draft)}>
      <TextArea label={\`Comment on \${where}\`} rows={3} hasAutoFocus value={text} onChange={setText} width="100%" />
      <div {...stylex.props(s.draftFoot)}>
        <Button size="sm" variant="primary" label="Comment" isDisabled={!text.trim()} onClick={() => onAdd(text.trim())} />
        <Button size="sm" variant="ghost" label="Cancel" onClick={onCancel} />
      </div>
    </div>
  );
}

// ============= FILE =============

interface Anchor {
  path: string;
  side: Side;
  line: number;
}

function FileDiff({file, lines, isSplit, isPhone, isViewed, isFolded, draft, renderThreads, onFold, onViewed, onCopy, onComment}: {
  file: SourceFile;
  lines: Line[];
  isSplit: boolean;
  isPhone: boolean;
  isViewed: boolean;
  isFolded: boolean;
  draft: Anchor | null;
  renderThreads: (side: Side, line: number) => ReactNode;
  onFold: () => void;
  onViewed: (isViewed: boolean) => void;
  onCopy: () => void;
  onComment: (side: Side, line: number) => void;
}) {
  const [shown, setShown] = useState<string[]>([]);
  const chunks = useMemo(() => chunk(file.path, lines), [file.path, lines]);
  // One empty pane tells you nothing, so new and deleted files are always unified.
  const isPaired = isSplit && file.status === 'modified';

  const wrap = (line: Line) => {
    const side: Side = line.mark === '-' ? 'old' : 'new';
    const no = line.mark === '-' ? line.old! : line.new!;
    const body = renderThreads(side, no);
    const hasDraft = draft?.side === side && draft.line === no;
    return (body || hasDraft) && <div {...stylex.props(s.threadRow, isPaired && (side === 'new' ? s.threadRight : s.threadLeft))}>{body}</div>;
  };

  const drawLines = (list: Line[]) =>
    isPaired
      ? pair(list).map(([a, b], i) => (
          <Fragment key={i}>
            <div {...stylex.props(s.code, s.split)}>
              {a ? (
                <>
                  <LineNo value={a.old} line={a} side="old" onComment={a.mark === '-' ? onComment : undefined} />
                  <SignAndText line={a} />
                </>
              ) : (
                <span {...stylex.props(s.blank)} />
              )}
              {b ? (
                <>
                  <LineNo value={b.new} line={b} side="new" onComment={onComment} />
                  <SignAndText line={b} hasSeam />
                </>
              ) : (
                <span {...stylex.props(s.blank)} />
              )}
            </div>
            {a && a.mark === '-' && wrap(a)}
            {b && wrap(b)}
          </Fragment>
        ))
      : list.map((line, i) => (
          <Fragment key={i}>
            <div {...stylex.props(s.code, s.uni)}>
              {isPhone ? (
                <LineNo value={line.new ?? line.old} line={line} side={line.mark === '-' ? 'old' : 'new'} onComment={onComment} />
              ) : (
                <>
                  <LineNo value={line.old} line={line} side="old" onComment={line.mark === '-' ? onComment : undefined} />
                  <LineNo value={line.new} line={line} side="new" onComment={onComment} />
                </>
              )}
              <SignAndText line={line} />
            </div>
            {wrap(line)}
          </Fragment>
        ));

  return (
    <section data-file={file.path} aria-label={file.path} {...stylex.props(s.file)}>
      <header {...stylex.props(s.fileHead)}>
        <IconButton size="sm" variant="ghost" label={isFolded ? 'Unfold file' : 'Fold file'} icon={<Icon icon={isFolded ? ChevronRightIcon : ChevronDownIcon} size="sm" />} onClick={onFold} />
        <StatusGlyph status={file.status} />
        <span {...stylex.props(s.path, s.truncate)}>
          <bdi {...stylex.props(s.pathText)}>{file.path}</bdi>
        </span>
        {!isPhone && <IconButton size="sm" variant="ghost" label="Copy path" tooltip="Copy path" icon={<Icon icon={CopyIcon} size="sm" />} onClick={onCopy} />}
        <span {...stylex.props(s.grow)} />
        <Stats lines={lines} />
        <span {...stylex.props(s.fixed)}>
          <CheckboxInput size="sm" label="Viewed" value={isViewed} onChange={onViewed} />
        </span>
      </header>
      {!isFolded &&
        chunks.map((c, i) =>
          c.kind === 'lines' || shown.includes(c.key) ? (
            <Fragment key={i}>{drawLines(c.lines)}</Fragment>
          ) : (
            <button key={i} type="button" onClick={() => setShown(x => [...x, c.key])} {...stylex.props(s.tap, s.gap)}>
              <Icon icon={UnfoldVerticalIcon} size="xsm" color="inherit" />
              {\`Show \${c.lines.length} unchanged lines\`}
            </button>
          ),
        )}
    </section>
  );
}

// ============= REVIEW =============

type Verdict = 'comment' | 'approve' | 'changes';
const VERDICTS: {id: Verdict; name: string; done: string; ink: string}[] = [
  {id: 'approve', name: 'Approve', done: 'You approved this', ink: 'var(--add-ink)'},
  {id: 'changes', name: 'Ask for changes', done: 'You asked for changes', ink: 'var(--del-ink)'},
  {id: 'comment', name: 'Only comment', done: 'You commented', ink: 'var(--color-text-secondary)'},
];

function ReviewForm({pending, onSubmit}: {pending: number; onSubmit: (verdict: Verdict) => void}) {
  const [verdict, setVerdict] = useState<Verdict>(pending ? 'changes' : 'approve');
  const [note, setNote] = useState('');
  return (
    <div {...stylex.props(s.review)}>
      <div role="radiogroup" aria-label="Verdict">
        {VERDICTS.map(v => (
          <button key={v.id} type="button" role="radio" aria-checked={v.id === verdict} onClick={() => setVerdict(v.id)} {...stylex.props(s.tap, s.choice, v.id === verdict && s.choiceOn)}>
            <span {...stylex.props(s.radio, v.id === verdict && s.radioOn)} />
            {v.name}
          </button>
        ))}
      </div>
      <TextArea label="Summary" isOptional rows={3} value={note} onChange={setNote} width="100%" />
      {verdict === 'approve' && pending > 0 && <span {...stylex.props(s.small)}>{\`\${pending} comment\${pending === 1 ? ' is' : 's are'} still open.\`}</span>}
      <Button variant="primary" label="Send review" onClick={() => onSubmit(verdict)} />
    </div>
  );
}

// ============= PAGE =============

export default function DiffViewerPage() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const showToast = useToast();

  const [files, setFiles] = useState(FILES);
  const [threads, setThreads] = useState(THREADS);
  const [view, setView] = useState<'split' | 'unified'>('split');
  const [viewed, setViewed] = useState<string[]>([]);
  const [folded, setFolded] = useState<string[]>([]);
  const [draft, setDraft] = useState<Anchor | null>(null);
  const [hotId, setHotId] = useState<string | null>(null);
  const [activePath, setActivePath] = useState(FILES[0].path);
  const [isRailOpen, setIsRailOpen] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [commits, setCommits] = useState(3);
  const pane = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => files.map(f => ({file: f, lines: parse(f.listing)})), [files]);
  const allLines = parsed.flatMap(p => p.lines);
  const pending = threads.filter(t => !t.isResolved);
  const patchThread = (id: string, patch: (t: Thread) => Partial<Thread>) => setThreads(all => all.map(t => (t.id === id ? {...t, ...patch(t)} : t)));

  const goTo = (path: string) => {
    setActivePath(path);
    setIsRailOpen(false);
    pane.current?.querySelector(\`[data-file="\${path}"]\`)?.scrollIntoView({block: 'start'});
  };
  const goToThread = (by: 1 | -1) => {
    if (!pending.length) return;
    const at = pending.findIndex(t => t.id === hotId);
    const next = pending[at < 0 ? (by > 0 ? 0 : pending.length - 1) : (at + by + pending.length) % pending.length];
    setHotId(next.id);
    setFolded(f => f.filter(p => p !== next.path));
    // The file may have been folded a moment ago, so wait for it to be drawn.
    requestAnimationFrame(() => requestAnimationFrame(() => pane.current?.querySelector(\`[data-thread="\${next.id}"]\`)?.scrollIntoView({block: 'center'})));
  };

  const apply = (thread: Thread, suggestion: string) => {
    const before = {files, threads, commits};
    setFiles(all =>
      all.map(f => {
        if (f.path !== thread.path) return f;
        const lines = parse(f.listing);
        return {...f, listing: lines.map(l => (l.new === thread.line ? \`+\${suggestion}\` : l.mark + l.text)).join('\\n')};
      }),
    );
    patchThread(thread.id, () => ({isResolved: true, isApplied: true}));
    setCommits(n => n + 1);
    const dismiss = showToast({
      body: \`Committed to retry-backoff\`,
      uniqueID: 'diff-apply',
      endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setFiles(before.files); setThreads(before.threads); setCommits(before.commits); dismiss(); }} />,
    });
  };

  const markViewed = (path: string, isViewed: boolean) => {
    setViewed(v => (isViewed ? [...v, path] : v.filter(p => p !== path)));
    setFolded(f => (isViewed ? [...f.filter(p => p !== path), path] : f.filter(p => p !== path)));
  };

  const folders = [...new Set(files.map(f => f.path.slice(0, f.path.lastIndexOf('/'))))];
  const rail = (
    <nav aria-label="Changed files" {...stylex.props(s.rail)}>
      <div {...stylex.props(s.railTotal)}>
        <span {...stylex.props(s.grow)}>{\`\${files.length} files\`}</span>
        <Stats lines={allLines} />
      </div>
      {folders.map(folder => (
        <Fragment key={folder}>
          <div {...stylex.props(s.folder)}>{folder}</div>
          {parsed
            .filter(p => p.file.path.slice(0, p.file.path.lastIndexOf('/')) === folder)
            .map(({file, lines}) => {
              const openHere = pending.filter(t => t.path === file.path).length;
              return (
                <button key={file.path} type="button" aria-current={activePath === file.path || undefined} onClick={() => goTo(file.path)} {...stylex.props(s.tap, s.railFile, activePath === file.path && s.railOn, viewed.includes(file.path) && s.railViewed)}>
                  {viewed.includes(file.path) ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : <StatusGlyph status={file.status} />}
                  <span {...stylex.props(s.truncate)}>{file.path.split('/').pop()}</span>
                  {openHere > 0 ? (
                    <span role="img" aria-label={\`\${openHere} open\`} {...stylex.props(s.openCount)}>
                      <Icon icon={MessageSquareIcon} size="xsm" color="inherit" />
                      {openHere}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Stats lines={lines} />
                </button>
              );
            })}
        </Fragment>
      ))}
    </nav>
  );

  const verdictInfo = VERDICTS.find(v => v.id === verdict);

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.header)}>
              {!isPhone && <Icon icon={GitPullRequestIcon} size="md" color="success" />}
              <div {...stylex.props(s.grow)}>
                <h1 {...stylex.props(s.title)}>
                  Back off between retries <span {...stylex.props(s.number)}>#482</span>
                </h1>
                <div {...stylex.props(s.sub)}>
                  {!isPhone && <span>{\`\${PEOPLE.ines.name}, \${commits} commits\`}</span>}
                  <span {...stylex.props(s.branch)}>retry-backoff</span>
                  <Icon icon={ArrowLeftIcon} size="xsm" color="inherit" style={{transform: 'scaleX(-1)'}} aria-label="into" />
                  <span {...stylex.props(s.branch)}>main</span>
                  {!isPhone && (
                    <span {...stylex.props(s.added)} style={{display: 'inline-flex', alignItems: 'center', gap: 4, marginInlineStart: 6}}>
                      <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      12 checks passed
                    </span>
                  )}
                </div>
              </div>
              {!isPhone && (
                <span {...stylex.props(s.verdicts)}>
                  <span title="Noor asked for changes" {...stylex.props(s.verdict)}>
                    <Face id="noor" />
                    <span {...stylex.props(s.verdictMark, s.verdictInk('var(--del-ink)'))}>
                      <svg width="8" height="8" viewBox="0 0 8 8" role="img" aria-label="Noor asked for changes">
                        <path d="M4 1.200v3.200M4 6.500v.1" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
                      </svg>
                    </span>
                  </span>
                  <span title={verdictInfo?.done ?? 'Your review is pending'} {...stylex.props(s.verdict)}>
                    <Face id="me" />
                    {verdictInfo && (
                      <span {...stylex.props(s.verdictMark, s.verdictInk(verdictInfo.ink))}>
                        <svg width="8" height="8" viewBox="0 0 8 8" role="img" aria-label={verdictInfo.done}>
                          <path d={verdict === 'approve' ? 'M1.500 4.200l1.800 1.700 3.200-3.700' : verdict === 'changes' ? 'M4 1.200v3.200M4 6.500v.1' : 'M1.500 4h5'} fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    )}
                  </span>
                </span>
              )}
              <Popover
                isOpen={isReviewing}
                onOpenChange={setIsReviewing}
                alignment="end"
                width={320}
                padding={4}
                label="Finish your review"
                content={
                  <ReviewForm
                    key={String(isReviewing)}
                    pending={pending.length}
                    onSubmit={v => {
                      setVerdict(v);
                      setIsReviewing(false);
                      showToast({body: \`\${VERDICTS.find(x => x.id === v)!.done}. Inês was notified.\`, uniqueID: 'diff-review'});
                    }}
                  />
                }>
                <Button variant={verdict ? 'secondary' : 'primary'} xstyle={s.fixed} label={verdict ? 'Review again' : 'Review'} />
              </Popover>
            </div>
            <div {...stylex.props(s.bar)}>
              {isNarrow && <Button size="sm" variant="ghost" label={\`\${files.length} files\`} icon={<Icon icon={FilesIcon} size="sm" />} onClick={() => setIsRailOpen(true)} />}
              <span aria-hidden="true" {...stylex.props(s.progress)}>
                {parsed.map(({file, lines}) => (
                  <span key={file.path} {...stylex.props(s.progressPart(count(lines, '+') + count(lines, '-')), viewed.includes(file.path) ? s.progressOn : s.progressOff)} />
                ))}
              </span>
              <span {...stylex.props(s.soft)}>{isPhone ? \`\${viewed.length}/\${files.length}\` : \`\${viewed.length} of \${files.length} viewed\`}</span>
              <span {...stylex.props(s.jump)}>
                <span {...stylex.props(s.jumpText, pending.length === 0 && s.soft)}>{pending.length ? \`\${pending.length} open\${isPhone ? '' : \` comment\${pending.length === 1 ? '' : 's'}\`}\` : 'All comments resolved'}</span>
                <IconButton size="sm" variant="ghost" label="Previous comment" tooltip="Previous comment" isDisabled={!pending.length} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={() => goToThread(-1)} />
                <IconButton size="sm" variant="ghost" label="Next comment" tooltip="Next comment" isDisabled={!pending.length} icon={<Icon icon={ArrowDownIcon} size="sm" />} onClick={() => goToThread(1)} />
              </span>
              {!isPhone && (
                <SegmentedControl size="sm" label="Layout" value={view} onChange={v => setView(v as 'split' | 'unified')}>
                  <SegmentedControlItem value="split" label="Split" />
                  <SegmentedControlItem value="unified" label="Unified" />
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel width={252} padding={0} hasDivider isScrollable={false}>
              {rail}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div
              ref={pane}
              onScroll={e => {
                const top = e.currentTarget.getBoundingClientRect().top + 60;
                const sections = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-file]')];
                const current = sections.filter(el => el.getBoundingClientRect().top <= top).pop()?.dataset.file;
                if (current && current !== activePath) setActivePath(current);
              }}
              {...stylex.props(s.scroll)}>
              {parsed.map(({file, lines}) => (
                <FileDiff
                  key={file.path}
                  file={file}
                  lines={lines}
                  isSplit={view === 'split' && !isPhone}
                  isPhone={isPhone}
                  isViewed={viewed.includes(file.path)}
                  isFolded={folded.includes(file.path)}
                  draft={draft?.path === file.path ? draft : null}
                  onFold={() => setFolded(f => (f.includes(file.path) ? f.filter(p => p !== file.path) : [...f, file.path]))}
                  onViewed={v => markViewed(file.path, v)}
                  onCopy={() => {
                    void navigator.clipboard?.writeText(file.path).catch(() => undefined);
                    showToast({body: 'Path copied', uniqueID: 'diff-copy'});
                  }}
                  onComment={(side, line) => setDraft({path: file.path, side, line})}
                  renderThreads={(side, line) => {
                    const here = threads.filter(t => t.path === file.path && t.side === side && t.line === line);
                    const isDrafting = draft?.path === file.path && draft.side === side && draft.line === line;
                    if (!here.length && !isDrafting) return null;
                    return (
                      <div style={{display: 'flex', flexDirection: 'column', gap: 8, width: '100%', minWidth: 0}}>
                        {here.map(t => (
                          <div key={t.id} data-thread={t.id}>
                            <ThreadCard
                              thread={t}
                              isHot={t.id === hotId}
                              onReply={text => patchThread(t.id, x => ({comments: [...x.comments, {who: 'me', when: 'Just now', text}]}))}
                              onResolve={isResolved => patchThread(t.id, () => ({isResolved}))}
                              onApply={text => apply(t, text)}
                            />
                          </div>
                        ))}
                        {isDrafting && (
                          <DraftCard
                            where={\`line \${line}\`}
                            onCancel={() => setDraft(null)}
                            onAdd={text => {
                              setThreads(all => [...all, {id: \`t\${all.length}\`, path: file.path, side, line, comments: [{who: 'me', when: 'Just now', text}]}]);
                              setDraft(null);
                            }}
                          />
                        )}
                      </div>
                    );
                  }}
                />
              ))}
              <div {...stylex.props(s.end)}>{viewed.length === files.length ? 'You have seen every file.' : \`\${files.length - viewed.length} files left to view\`}</div>
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isRailOpen && isNarrow} onOpenChange={setIsRailOpen} side="start" width={300} padding={0} label="Changed files">
        {rail}
      </Drawer>
    </div>
  );
}
`;export{e as default};