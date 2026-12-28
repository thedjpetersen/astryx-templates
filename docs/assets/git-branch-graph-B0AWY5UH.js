var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Branch Graph: the history of a repository drawn as lanes, with the diff of
 * the commit you pick.
 *
 * Frame: LayoutHeader (mark, repository, search, compare) | LayoutContent:
 * branch switches, then one 44px row per commit beside a single SVG of lanes
 * and curves | LayoutPanel end 500: the commit, its parents and its diff, or
 * the sum of a range.
 *
 * Lanes are computed, not drawn by hand: hiding a branch frees its lane and the
 * graph closes up. Comparing two commits walks the real parents to find what
 * one has that the other lacks, tints those rows and adds up their files.
 * Checking out moves HEAD; reverting puts a new commit on top of main.
 *
 * Responsive contract:
 * - >=1100px: history beside the commit.
 * - <1100px: the commit opens in an end Drawer.
 * - <=640px: rows grow to 60px and stack the author and time under the title;
 *   hash and line counts move to the commit.
 *
 * Container policy: rows with hairlines. A diff is the only box.
 *
 * Color policy: tokens, one indigo for the product, one ink per branch.
 *
 * Fixture policy: fixed commits with fixed relative times. Line counts are
 * counted from the patches.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {CheckIcon, ChevronRightIcon, CopyIcon, GitCompareArrowsIcon, SearchIcon, TagIcon, Trash2Icon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type BranchId = 'main' | 'streaming' | 'search' | 'token-refresh' | 'docs';

const BRANCHES: {id: BranchId; ink: string}[] = [
  {id: 'main', ink: 'var(--color-accent)'},
  {id: 'search', ink: 'var(--bg-search)'},
  {id: 'streaming', ink: 'var(--bg-streaming)'},
  {id: 'token-refresh', ink: 'var(--bg-token)'},
  {id: 'docs', ink: 'var(--bg-docs)'},
];

function inkOf(branch: BranchId): string {
  return BRANCHES.find(item => item.id === branch)!.ink;
}

interface Person {
  name: string;
  initials: string;
  hue: number;
}

const PEOPLE: Record<string, Person> = {
  dana: {name: 'Dana Okafor', initials: 'DO', hue: 265},
  ravi: {name: 'Ravi Menon', initials: 'RM', hue: 165},
  lena: {name: 'Lena Fischer', initials: 'LF', hue: 25},
  tomas: {name: 'Tomás Vidal', initials: 'TV', hue: 205},
};

interface FileChange {
  path: string;
  kind: 'added' | 'changed' | 'deleted';
  /** Unified rows: the first character is the sign. */
  patch: string;
}

interface Commit {
  sha: string;
  branch: BranchId;
  parents: string[];
  author: string;
  when: string;
  title: string;
  body?: string;
  tag?: string;
  files: FileChange[];
  isMine?: boolean;
}

const COMMITS: Commit[] = [
  {
    sha: 'a91f3c2',
    branch: 'search',
    parents: ['e5a90f4'],
    author: 'lena',
    when: '18 min ago',
    title: 'Rank newer sessions higher',
    body: 'Two sessions that match equally well now sort by when they were last used.',
    files: [
      {
        path: 'src/search/rank.ts',
        kind: 'changed',
        patch: \` export function rank(hits: Hit[], now: number): Hit[] {
-  return hits.sort((a, b) => b.score - a.score);
+  return hits
+    .map(hit => ({...hit, score: hit.score * freshness(hit.usedAt, now)}))
+    .sort((a, b) => b.score - a.score);
 }
+
+function freshness(usedAt: number, now: number): number {
+  return 1 / (1 + (now - usedAt) / WEEK_MS);
+}\`,
      },
      {
        path: 'test/search/rank.test.ts',
        kind: 'added',
        patch: \`+it('puts the newer of two equal hits first', () => {
+  const hits = rank([hit('old', 1, 0), hit('new', 1, 90)], 100);
+  expect(hits[0].id).toBe('new');
+});\`,
      },
    ],
  },
  {
    sha: 'c04e8b1',
    branch: 'main',
    parents: ['d21c6b7', '7be21d9'],
    author: 'dana',
    when: '1 hr ago',
    title: 'Merge streaming',
    body: 'Tool output now shows up while the tool is still running.',
    files: [],
  },
  {
    sha: '7be21d9',
    branch: 'streaming',
    parents: ['19f7ae3'],
    author: 'ravi',
    when: '2 hr ago',
    title: 'Drop events that arrive twice',
    body: 'A resumed stream replays its last few events. We keep the highest sequence number and skip anything at or below it.',
    files: [
      {
        path: 'src/stream/readEvents.ts',
        kind: 'changed',
        patch: \` let last = resumeFrom;
 for await (const event of source) {
+  if (event.seq <= last) continue;
   last = event.seq;
   yield event;
 }\`,
      },
      {
        path: 'test/stream/readEvents.test.ts',
        kind: 'changed',
        patch: \`+it('skips events it has already seen', async () => {
+  const seen = await collect(readEvents(from([4, 5, 5, 6]), 4));
+  expect(seen).toEqual([5, 6]);
+});\`,
      },
    ],
  },
  {
    sha: 'e5a90f4',
    branch: 'search',
    parents: ['f60a2e8'],
    author: 'lena',
    when: '3 hr ago',
    title: 'Highlight the match in each result',
    files: [
      {
        path: 'src/search/SearchResult.tsx',
        kind: 'changed',
        patch: \`-<p>{hit.snippet}</p>
+<p>
+  {split(hit.snippet, query).map((part, i) =>
+    part.isMatch ? <mark key={i}>{part.text}</mark> : part.text,
+  )}
+</p>\`,
      },
    ],
  },
  {
    sha: 'd21c6b7',
    branch: 'main',
    parents: ['4cd8e02'],
    author: 'tomas',
    when: '4 hr ago',
    title: 'Keep the session list for a minute',
    body: 'The sidebar asked for it on every click.',
    files: [
      {
        path: 'src/sessions/listSessions.ts',
        kind: 'changed',
        patch: \`+const KEEP_MS = 60_000;
+
 export function useSessions() {
-  return useQuery(['sessions'], listSessions);
+  return useQuery(['sessions'], listSessions, {staleTime: KEEP_MS});
 }\`,
      },
    ],
  },
  {
    sha: '19f7ae3',
    branch: 'streaming',
    parents: ['2ae9d41'],
    author: 'ravi',
    when: '5 hr ago',
    title: 'Pick up a stream after a reconnect',
    files: [
      {
        path: 'src/stream/openStream.ts',
        kind: 'changed',
        patch: \`-export function openStream(id: string) {
-  return fetch(\\\`/sessions/\\\${id}/events\\\`);
+export function openStream(id: string, after = 0) {
+  return fetch(\\\`/sessions/\\\${id}/events?after=\\\${after}\\\`);
 }\`,
      },
    ],
  },
  {
    sha: '4cd8e02',
    branch: 'main',
    parents: ['5b3c7d0', '83b0f6d'],
    author: 'dana',
    when: 'yesterday',
    title: 'Merge token refresh',
    tag: 'v2.4.1',
    files: [],
  },
  {
    sha: '83b0f6d',
    branch: 'token-refresh',
    parents: ['b8e14f9'],
    author: 'tomas',
    when: 'yesterday',
    title: 'Refresh tokens before they expire',
    files: [
      {
        path: 'src/auth/token.ts',
        kind: 'changed',
        patch: \`+const EARLY_MS = 30_000;
+
 export async function getToken(): Promise<string> {
-  if (current.expiresAt > Date.now()) return current.value;
+  if (current.expiresAt - EARLY_MS > Date.now()) return current.value;
   return refresh();
 }\`,
      },
    ],
  },
  {
    sha: 'f60a2e8',
    branch: 'search',
    parents: ['5b3c7d0'],
    author: 'lena',
    when: 'yesterday',
    title: 'Index titles and first messages',
    files: [
      {
        path: 'src/search/buildIndex.ts',
        kind: 'added',
        patch: \`+export function buildIndex(sessions: Session[]): Index {
+  const index: Index = new Map();
+  for (const session of sessions) {
+    for (const word of words(session.title, session.firstMessage)) {
+      add(index, word, session.id);
+    }
+  }
+  return index;
+}\`,
      },
    ],
  },
  {
    sha: '2ae9d41',
    branch: 'streaming',
    parents: ['6d92c1a'],
    author: 'ravi',
    when: '2 days ago',
    title: 'Send tool output as it arrives',
    files: [
      {
        path: 'server/runTool.ts',
        kind: 'changed',
        patch: \` const child = spawn(tool.command, tool.args);
-const output = await text(child.stdout);
-events.push({kind: 'tool_result', output});
+for await (const chunk of child.stdout) {
+  events.push({kind: 'tool_output', chunk: String(chunk)});
+}
+events.push({kind: 'tool_result', code: await exitOf(child)});\`,
      },
    ],
  },
  {
    sha: '5b3c7d0',
    branch: 'main',
    parents: ['97f0b3e'],
    author: 'dana',
    when: '2 days ago',
    title: 'Show who else is in a session',
    files: [
      {
        path: 'src/sessions/SessionHeader.tsx',
        kind: 'changed',
        patch: \` <header>
   <h1>{session.title}</h1>
+  <People ids={session.viewers} />
 </header>\`,
      },
      {
        path: 'src/sessions/People.tsx',
        kind: 'added',
        patch: \`+export function People({ids}: {ids: string[]}) {
+  return <ul>{ids.map(id => <Face key={id} id={id} />)}</ul>;
+}\`,
      },
    ],
  },
  {
    sha: 'b8e14f9',
    branch: 'token-refresh',
    parents: ['97f0b3e'],
    author: 'tomas',
    when: '3 days ago',
    title: 'Retry once after a 401',
    files: [
      {
        path: 'src/auth/request.ts',
        kind: 'changed',
        patch: \`-return fetch(url, withToken(init, await getToken()));
+const response = await fetch(url, withToken(init, await getToken()));
+if (response.status !== 401) return response;
+return fetch(url, withToken(init, await refresh()));\`,
      },
    ],
  },
  {
    sha: '6d92c1a',
    branch: 'streaming',
    parents: ['97f0b3e'],
    author: 'ravi',
    when: '3 days ago',
    title: 'Add an endpoint that streams events',
    files: [
      {
        path: 'server/routes/events.ts',
        kind: 'added',
        patch: \`+router.get('/sessions/:id/events', async (request, response) => {
+  response.type('text/event-stream');
+  for await (const event of events.follow(request.params.id)) {
+    response.write(\\\`data: \\\${JSON.stringify(event)}\\\\n\\\\n\\\`);
+  }
+});\`,
      },
    ],
  },
  {
    sha: '97f0b3e',
    branch: 'main',
    parents: ['0c7d5a8'],
    author: 'dana',
    when: '4 days ago',
    title: 'Release 2.4',
    tag: 'v2.4.0',
    files: [
      {
        path: 'package.json',
        kind: 'changed',
        patch: \` "name": "atlas",
-"version": "2.3.6",
+"version": "2.4.0",\`,
      },
    ],
  },
  {
    sha: '0c7d5a8',
    branch: 'main',
    parents: ['318ebf6'],
    author: 'tomas',
    when: '5 days ago',
    title: 'Give sessions their own table',
    files: [
      {
        path: 'db/0021_sessions.sql',
        kind: 'added',
        patch: \`+create table sessions (
+  id uuid primary key,
+  title text not null,
+  used_at timestamptz not null
+);\`,
      },
      {
        path: 'db/legacy_sessions.sql',
        kind: 'deleted',
        patch: \`-alter table users add column sessions jsonb;\`,
      },
    ],
  },
  {
    sha: '318ebf6',
    branch: 'main',
    parents: ['52bd9c4', 'aa5e207'],
    author: 'dana',
    when: '6 days ago',
    title: 'Merge the setup guide',
    files: [],
  },
  {
    sha: 'aa5e207',
    branch: 'docs',
    parents: ['1f08e6b'],
    author: 'lena',
    when: '6 days ago',
    title: 'Explain how to run it locally',
    files: [
      {
        path: 'docs/setup.md',
        kind: 'added',
        patch: \`+# Run Atlas on your machine
+
+Install Node 24 and pnpm, then run pnpm dev.\`,
      },
    ],
  },
  {
    sha: '52bd9c4',
    branch: 'main',
    parents: ['1f08e6b'],
    author: 'ravi',
    when: '7 days ago',
    title: 'Serve fonts ourselves',
    files: [
      {
        path: 'index.html',
        kind: 'changed',
        patch: \`-<link rel="stylesheet" href="//fonts.example/inter.css" />
+<link rel="stylesheet" href="/fonts/inter.css" />\`,
      },
    ],
  },
  {
    sha: '1f08e6b',
    branch: 'main',
    parents: [],
    author: 'dana',
    when: '8 days ago',
    title: 'Start the project',
    files: [
      {
        path: 'src/main.tsx',
        kind: 'added',
        patch: \`+import {createRoot} from 'react-dom/client';
+
+createRoot(document.getElementById('root')!).render(<App />);\`,
      },
    ],
  },
];

// ============= SYNTAX =============

type Tone = 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'call' | 'prop' | 'punct' | 'plain';
type Token = [tone: Tone, text: string];

const KEYWORDS = new Set(
  (
    'as async await break case catch class const continue default else export extends false finally for from function if ' +
    'implements import in instanceof interface let new null of return satisfies static switch this throw true try type typeof undefined void while yield'
  ).split(' '),
);
const LEXER =
  /(\\/\\*[\\s\\S]*?(?:\\*\\/|$)|\\/\\/[^\\n]*)|(\`(?:\\\\[\\s\\S]|[^\`\\\\])*(?:\`|$)|'(?:\\\\.|[^'\\\\\\n])*'?|"(?:\\\\.|[^"\\\\\\n])*"?)|(\\b\\d[\\d_]*(?:\\.\\d+)?\\b)|([A-Za-z_$][\\w$]*)|([^\\S\\n]+)|([^\\w\\s'"\`$]|\\n)/g;

/** Colors a piece of TypeScript. Good enough for a viewer; it does not parse. */
function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  let before = '';
  for (const match of code.matchAll(LEXER)) {
    const [text, comment, string, number, word] = match;
    const after = code.slice(match.index + text.length).trimStart()[0];
    let tone: Tone = 'punct';
    if (comment) tone = 'comment';
    else if (string) tone = after === ':' && before !== '?' ? 'prop' : 'string';
    else if (number) tone = 'number';
    else if (word) {
      if (before === '.') tone = after === '(' ? 'call' : 'prop';
      else if (KEYWORDS.has(word)) tone = 'keyword';
      else if (after === '(') tone = 'call';
      else if (/^[A-Z][a-z]/.test(word) || /^(string|number|boolean|unknown|never|any)$/.test(word)) tone = 'type';
      else tone = after === ':' ? 'prop' : 'plain';
    } else if (text.trim() === '') tone = 'plain';
    if (text.trim() !== '') before = text;
    tokens.push([tone, text]);
  }
  return tokens;
}

// ============= HISTORY =============

function countsOf(files: FileChange[]): {added: number; removed: number} {
  const rows = files.flatMap(file => file.patch.split('\\n'));
  return {added: rows.filter(row => row[0] === '+').length, removed: rows.filter(row => row[0] === '-').length};
}

/** The patch that undoes another one, with removals before additions as usual. */
function invert(patch: string): string {
  const rows: string[] = [];
  let added: string[] = [];
  for (const row of patch.split('\\n')) {
    if (row[0] === '-') added.push(\`+\${row.slice(1)}\`);
    else if (row[0] === '+') rows.push(\`-\${row.slice(1)}\`);
    else {
      rows.push(...added, row);
      added = [];
    }
  }
  return [...rows, ...added].join('\\n');
}

/** Everything you reach from a commit by following parents, itself included. */
function reach(commits: Commit[], sha: string): Set<string> {
  const seen = new Set<string>();
  const queue = [sha];
  while (queue.length > 0) {
    const next = queue.pop()!;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(commits.find(commit => commit.sha === next)?.parents ?? []));
  }
  return seen;
}

/** Commits the target has and the base does not. */
function rangeOf(commits: Commit[], base: string, target: string): Commit[] {
  const known = reach(commits, base);
  const wanted = reach(commits, target);
  return commits.filter(commit => wanted.has(commit.sha) && !known.has(commit.sha));
}

/**
 * Gives each visible branch the leftmost lane that is free from the row where
 * it is merged (or its newest commit) down to the row it was cut from.
 */
function lanesOf(rows: Commit[]): Map<BranchId, number> {
  const rowOf = new Map(rows.map((commit, i) => [commit.sha, i]));
  const lanes = new Map<BranchId, number>([['main', 0]]);
  const taken: {lane: number; from: number; to: number}[] = [];
  const spans = BRANCHES.filter(({id}) => id !== 'main').flatMap(({id}) => {
    const own = rows.flatMap((commit, i) => (commit.branch === id ? [i] : []));
    if (own.length === 0) return [];
    const merge = rows.findIndex(commit => commit.parents.slice(1).includes(rows[own[0]].sha));
    const fork = rowOf.get(rows[own.at(-1)!].parents[0]) ?? own.at(-1)!;
    return [{id, from: merge < 0 ? own[0] : merge, to: fork}];
  });
  for (const {id, from, to} of spans.sort((a, b) => a.from - b.from)) {
    let lane = 1;
    while (taken.some(item => item.lane === lane && item.from <= to && item.to >= from)) lane++;
    taken.push({lane, from, to});
    lanes.set(id, lane);
  }
  return lanes;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#5145CD, #ABA3FF)',
  '--color-text-accent': 'light-dark(#5145CD, #ABA3FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17104F)',
  '--color-accent-muted': 'light-dark(rgba(81, 69, 205, 0.09), rgba(171, 163, 255, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #131218)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131218)',
  '--color-text-secondary': 'light-dark(#5F5C70, #A5A2B5)',
  '--bg-panel': 'light-dark(#F9F8FC, #19181F)',
  '--bg-code': 'light-dark(#FFFFFF, #111016)',
  '--bg-search': 'light-dark(#C2417C, #F58BB9)',
  '--bg-streaming': 'light-dark(#0E7F8C, #5FD0DC)',
  '--bg-token': 'light-dark(#B25E09, #F6B15F)',
  '--bg-docs': 'light-dark(#3D7F2C, #93D37F)',
  '--bg-good': 'light-dark(#17794A, #64D39A)',
  '--bg-bad': 'light-dark(#C4213C, #FF8796)',
  '--bg-add': 'light-dark(#E9F8EF, #12281E)',
  '--bg-del': 'light-dark(#FDEEF0, #2D161B)',
  '--sx-comment': 'light-dark(#6B687C, #8F8CA0)',
  '--sx-string': 'light-dark(#1B6E3C, #93D9A6)',
  '--sx-number': 'light-dark(#A14408, #FFB784)',
  '--sx-keyword': 'light-dark(#8327A8, #D3A4FF)',
  '--sx-type': 'light-dark(#086A78, #76D4DE)',
  '--sx-call': 'light-dark(#1D55C4, #8FBAFF)',
  '--sx-prop': 'light-dark(#403D50, #CCC9DA)',
  '--sx-punct': 'light-dark(#5F5C70, #A5A2B5)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  search: {width: {default: 280, [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},

  // ---- branches ----
  branches: {
    position: 'sticky',
    top: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 52,
    paddingInline: {default: 20, [PHONE]: 16},
    overflowX: 'auto',
    scrollbarWidth: 'none',
    backgroundColor: 'var(--color-background-body)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  branch: {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    gap: 7,
    height: 30,
    paddingInlineStart: 10,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 15,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  branchOff: {color: 'var(--color-text-secondary)', borderStyle: 'dashed'},
  swatch: (color: string) => ({backgroundColor: color}),
  swatchBase: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  swatchOff: {opacity: 0.35},
  note: {marginInlineStart: 'auto', paddingInlineStart: 12, fontSize: 14, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  // ---- rows ----
  history: {position: 'relative', paddingBlock: 6},
  graph: {position: 'absolute', top: 6, insetInlineStart: {default: 8, [PHONE]: 4}, zIndex: 1, pointerEvents: 'none'},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  lead: (width: number) => ({paddingInlineStart: width}),
  row: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 76px 24px 72px 84px', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 16,
    alignItems: 'center',
    width: '100%',
    height: {default: 44, [PHONE]: 60},
    boxSizing: 'border-box',
    paddingBlock: 0,
    paddingInlineEnd: {default: 20, [PHONE]: 16},
    borderWidth: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowIn: {backgroundColor: 'var(--bg-panel)'},
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowFaded: {opacity: 0.35},
  rowMain: {display: 'block', minWidth: 0},
  rowTitle: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  rowName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  rowNameMerge: {color: 'var(--color-text-secondary)'},
  rowUnder: {display: {default: 'none', [PHONE]: 'block'}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  sha: {fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-secondary)'},
  when: {fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'end', whiteSpace: 'nowrap'},
  delta: {display: 'inline-flex', justifyContent: 'flex-end', gap: 6, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},
  good: {color: 'var(--bg-good)'},
  bad: {color: 'var(--bg-bad)'},
  ref: (color: string) => ({color, borderColor: color}),
  refBase: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
    height: 20,
    boxSizing: 'border-box',
    paddingInline: 7,
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: 5,
    fontSize: 12,
    fontWeight: 600,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
  },
  refHead: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  face: (bg: string, ink: string) => ({backgroundColor: bg, color: ink}),
  faceBase: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: '50%', fontSize: 10, fontWeight: 700, flexShrink: 0},

  // ---- commit ----
  panel: {paddingBlock: 24, paddingInline: {default: 24, [PHONE]: 16}, minHeight: '100%', boxSizing: 'border-box', backgroundColor: 'var(--bg-panel)'},
  panelTop: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 28, marginBlockEnd: 8, fontSize: 14},
  comparing: {marginInlineEnd: 'auto', color: 'var(--color-text-secondary)'},
  panelRefs: {display: 'flex', flexWrap: 'wrap', gap: 6, marginInlineStart: 6, marginInlineEnd: 'auto'},
  title: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', textWrap: 'balance'},
  by: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 10, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  byName: {color: 'var(--color-text-primary)', fontWeight: 600},
  body: {margin: 0, marginBlockStart: 14, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 18},
  section: {marginBlockStart: 26},
  sectionName: {fontSize: 15, lineHeight: '20px'},
  sectionBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 8},
  links: {margin: 0, padding: 0, listStyle: 'none'},
  link: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: 34,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  file: {marginBlockEnd: 8, borderRadius: 'var(--radius-element)', overflow: 'hidden', backgroundColor: 'var(--bg-code)', boxShadow: '0 0 0 1px var(--color-border)'},
  fileBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 40,
    paddingInlineStart: 10,
    paddingInlineEnd: 14,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  filePath: {flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'},
  folder: {color: 'var(--color-text-secondary)'},
  fileName: {fontWeight: 600},
  gone: {textDecorationLine: 'line-through'},
  chevron: {display: 'flex', transitionProperty: 'transform', transitionDuration: {default: '0.15s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  patch: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: 12.5, lineHeight: '20px'},
  line: {display: 'flex', paddingInlineEnd: 12},
  lineAdd: {backgroundColor: 'var(--bg-add)'},
  lineDel: {backgroundColor: 'var(--bg-del)'},
  sign: {width: 28, flexShrink: 0, textAlign: 'center', userSelect: 'none', color: 'var(--color-text-secondary)'},
  code: {minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  hint: {margin: 0, marginBlockStart: 14, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

const ink = stylex.create({
  comment: {color: 'var(--sx-comment)'},
  string: {color: 'var(--sx-string)'},
  number: {color: 'var(--sx-number)'},
  keyword: {color: 'var(--sx-keyword)'},
  type: {color: 'var(--sx-type)'},
  call: {color: 'var(--sx-call)'},
  prop: {color: 'var(--sx-prop)'},
  punct: {color: 'var(--sx-punct)'},
  plain: {color: 'var(--color-text-primary)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round">
        <path d="M10 10v8" />
        <path d="M10 18c0-4 8-3 8-7.500" opacity="0.6" />
      </g>
      <g fill="var(--color-on-accent)">
        <circle cx="10" cy="8" r="2.700" />
        <circle cx="10" cy="20" r="2.700" />
        <circle cx="18" cy="9" r="2.700" />
      </g>
    </svg>
  );
}

function Face({id}: {id: string}) {
  const person = PEOPLE[id];
  const bg = \`color-mix(in oklab, hsl(\${person.hue} 70% 50%) 24%, var(--color-background-body))\`;
  const text = \`color-mix(in oklab, hsl(\${person.hue} 70% 42%) 30%, var(--color-text-primary))\`;
  return (
    <span {...stylex.props(s.faceBase, s.face(bg, text))} role="img" aria-label={person.name}>
      {person.initials}
    </span>
  );
}

function Delta({files}: {files: FileChange[]}) {
  const {added, removed} = countsOf(files);
  if (added + removed === 0) return <span />;
  return (
    <span {...stylex.props(s.delta)} aria-label={\`\${added} added, \${removed} removed\`}>
      {added > 0 && <span {...stylex.props(s.good)}>+{added}</span>}
      {removed > 0 && <span {...stylex.props(s.bad)}>−{removed}</span>}
    </span>
  );
}

const LANE = 18;

function laneX(lane: number): number {
  return 16 + lane * LANE;
}

interface GraphProps {
  rows: Commit[];
  lanes: Map<BranchId, number>;
  rowHeight: number;
  marked: Set<string>;
  isFaded: (commit: Commit) => boolean;
}

/** All lanes, curves and dots of the visible history in one drawing. */
function Graph({rows, lanes, rowHeight, marked, isFaded}: GraphProps) {
  const rowOf = new Map(rows.map((commit, i) => [commit.sha, i]));
  const y = (row: number) => row * rowHeight + rowHeight / 2;
  const width = laneX(Math.max(...lanes.values())) + 12;
  const bend = rowHeight * 0.92;
  return (
    <svg width={width} height={rows.length * rowHeight} aria-hidden="true" {...stylex.props(s.graph)}>
      <g fill="none" strokeWidth="2.2" strokeLinecap="round">
        {rows.flatMap((commit, i) =>
          commit.parents.map((sha, n) => {
            const at = rowOf.get(sha);
            if (at === undefined) return null;
            const parent = rows[at];
            const [x1, x2] = [laneX(lanes.get(commit.branch)!), laneX(lanes.get(parent.branch)!)];
            const [y1, y2] = [y(i), y(at)];
            // A merge leaves its commit at once and runs down the other lane.
            // A branch runs down its own lane and joins the commit it was cut from.
            const isMerge = n > 0;
            const path =
              x1 === x2
                ? \`M\${x1} \${y1}V\${y2}\`
                : isMerge
                  ? \`M\${x1} \${y1}C\${x1} \${y1 + bend * 0.62} \${x2} \${y1 + bend * 0.38} \${x2} \${y1 + bend}V\${y2}\`
                  : \`M\${x1} \${y1}V\${y2 - bend}C\${x1} \${y2 - bend * 0.38} \${x2} \${y2 - bend * 0.62} \${x2} \${y2}\`;
            return <path key={\`\${commit.sha}-\${sha}\`} d={path} stroke={inkOf(isMerge ? parent.branch : commit.branch)} />;
          }),
        )}
      </g>
      {rows.map((commit, i) => {
        const color = inkOf(commit.branch);
        const cx = laneX(lanes.get(commit.branch)!);
        const isMerge = commit.parents.length > 1;
        return (
          <g key={commit.sha} opacity={isFaded(commit) ? 0.4 : 1}>
            <circle cx={cx} cy={y(i)} r="8" fill="var(--color-background-body)" />
            {marked.has(commit.sha) && <circle cx={cx} cy={y(i)} r="8.500" fill="none" stroke={color} strokeWidth="1.800" />}
            <circle cx={cx} cy={y(i)} r={isMerge ? 4 : 5} fill={isMerge ? 'var(--color-background-body)' : color} stroke={color} strokeWidth={isMerge ? 2.2 : 0} />
          </g>
        );
      })}
    </svg>
  );
}

interface RefsProps {
  commit: Commit;
  commits: Commit[];
  head: string;
}

/** Branch tips, tags, and where HEAD is. */
function Refs({commit, commits, head}: RefsProps) {
  const isTip = commits.find(item => item.branch === commit.branch)?.sha === commit.sha;
  const isMerged = commits.some(item => item.parents.slice(1).includes(commit.sha));
  return (
    <>
      {head === commit.sha && <span {...stylex.props(s.refBase, s.refHead)}>HEAD</span>}
      {isTip && !isMerged && <span {...stylex.props(s.refBase, s.ref(inkOf(commit.branch)))}>{commit.branch}</span>}
      {commit.tag && (
        <span {...stylex.props(s.refBase, s.ref('var(--color-text-secondary)'))}>
          <Icon icon={TagIcon} size="xsm" color="inherit" />
          {commit.tag}
        </span>
      )}
    </>
  );
}

function FileDiff({file, isFirst}: {file: FileChange; isFirst: boolean}) {
  const [isOpen, setIsOpen] = useState(isFirst);
  const slash = file.path.lastIndexOf('/') + 1;
  return (
    <div {...stylex.props(s.file)}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.fileBar)}>
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
        </span>
        <span {...stylex.props(s.filePath, file.kind === 'deleted' && s.gone)}>
          <span {...stylex.props(s.folder)}>{file.path.slice(0, slash)}</span>
          <span {...stylex.props(s.fileName)}>{file.path.slice(slash)}</span>
        </span>
        <Delta files={[file]} />
      </button>
      {isOpen && (
        <div {...stylex.props(s.patch)}>
          {file.patch.split('\\n').map((row, i) => (
            <div key={i} {...stylex.props(s.line, row[0] === '+' && s.lineAdd, row[0] === '-' && s.lineDel)}>
              <span {...stylex.props(s.sign)}>{row[0] === ' ' ? '' : row[0] === '-' ? '−' : '+'}</span>
              <span {...stylex.props(s.code)}>
                {row.length > 1
                  ? tokenize(row.slice(1)).map(([kind, text], n) => (
                      <span key={n} {...stylex.props(ink[kind])}>
                        {text}
                      </span>
                    ))
                  : ' '}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CommitLinks({commits, onPick}: {commits: Commit[]; onPick: (sha: string) => void}) {
  return (
    <ul {...stylex.props(s.links)}>
      {commits.map(commit => (
        <li key={commit.sha}>
          <button type="button" onClick={() => onPick(commit.sha)} {...stylex.props(s.link)}>
            <span {...stylex.props(s.swatchBase, s.swatch(inkOf(commit.branch)))} />
            <span {...stylex.props(s.rowName, s.filePath)}>{commit.title}</span>
            <span {...stylex.props(s.sha)}>{commit.sha}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface CommitPanelProps {
  commit: Commit;
  commits: Commit[];
  head: string;
  onPick: (sha: string) => void;
  onCheckout: () => void;
  onRevert: () => void;
  onDiscard: () => void;
  onClose?: () => void;
}

function CommitPanel({commit, commits, head, onPick, onCheckout, onRevert, onDiscard, onClose}: CommitPanelProps) {
  const {copy, isCopied} = useClipboard();
  const isMerge = commit.parents.length > 1;
  const mainTip = commits.find(item => item.branch === 'main')!;
  const isOnMain = reach(commits, mainTip.sha).has(commit.sha);
  const parents = commit.parents.map(sha => commits.find(item => item.sha === sha)!);
  const brought = isMerge ? rangeOf(commits, commit.parents[0], commit.parents[1]) : [];
  return (
    <article {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelTop)}>
        <span {...stylex.props(s.sha)}>{commit.sha}</span>
        <IconButton size="sm" variant="ghost" label={isCopied ? 'Copied' : 'Copy the hash'} icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />} onClick={() => void copy(commit.sha)} />
        <span {...stylex.props(s.panelRefs)}>
          <Refs commit={commit} commits={commits} head={head} />
        </span>
        {onClose && <IconButton variant="ghost" label="Close" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>
      <Heading level={2} xstyle={s.title}>
        {commit.title}
      </Heading>
      <div {...stylex.props(s.by)}>
        <Face id={commit.author} />
        <span>
          <span {...stylex.props(s.byName)}>{PEOPLE[commit.author].name}</span> on {commit.branch}, {commit.when}
        </span>
      </div>
      {commit.body && <p {...stylex.props(s.body)}>{commit.body}</p>}
      <div {...stylex.props(s.actions)}>
        <Button label={head === commit.sha ? 'Checked out' : 'Check out'} variant="secondary" isDisabled={head === commit.sha} onClick={onCheckout} />
        {commit.isMine ? (
          <Button label="Discard" variant="secondary" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={onDiscard} />
        ) : (
          !isMerge && isOnMain && commit.parents.length > 0 && <Button label="Revert on main" variant="secondary" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={onRevert} />
        )}
      </div>
      {commit.files.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionBar)}>
            <Heading level={3} xstyle={s.sectionName}>
              {commit.files.length === 1 ? '1 file' : \`\${commit.files.length} files\`}
            </Heading>
            {commit.files.length > 1 && <Delta files={commit.files} />}
          </div>
          {commit.files.map((file, i) => (
            <FileDiff key={file.path} file={file} isFirst={i < 2} />
          ))}
        </section>
      )}
      {brought.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionBar)}>
            <Heading level={3} xstyle={s.sectionName}>
              Brought in
            </Heading>
            <Delta files={brought.flatMap(item => item.files)} />
          </div>
          <CommitLinks commits={brought} onPick={onPick} />
        </section>
      )}
      {parents.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionBar)}>
            <Heading level={3} xstyle={s.sectionName}>
              {parents.length === 1 ? 'Parent' : 'Parents'}
            </Heading>
          </div>
          <CommitLinks commits={parents} onPick={onPick} />
        </section>
      )}
    </article>
  );
}

interface ComparePanelProps {
  base: Commit;
  target: Commit | undefined;
  range: Commit[];
  onSwap: () => void;
  onPick: (sha: string) => void;
  onClose: () => void;
}

function ComparePanel({base, target, range, onSwap, onPick, onClose}: ComparePanelProps) {
  // Several commits can touch one file; their patches stack under one path.
  const files: FileChange[] = [];
  for (const file of [...range].reverse().flatMap(commit => commit.files)) {
    const known = files.find(item => item.path === file.path);
    if (known) known.patch += \`\\n\${file.patch}\`;
    else files.push({...file});
  }
  return (
    <article {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelTop)}>
        <span {...stylex.props(s.comparing)}>Comparing</span>
        <IconButton variant="ghost" label="Stop comparing" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <Heading level={2} xstyle={s.title}>
        {!target ? 'Now pick a second commit' : range.length === 0 ? 'Nothing new' : range.length === 1 ? '1 commit apart' : \`\${range.length} commits apart\`}
      </Heading>
      <p {...stylex.props(s.hint)}>
        {!target
          ? \`You will see everything it has that “\${base.title}” does not.\`
          : range.length === 0
            ? \`“\${base.title}” already has everything in “\${target.title}”.\`
            : \`What “\${target.title}” has that “\${base.title}” does not.\`}
      </p>
      {target && (
        <div {...stylex.props(s.actions)}>
          <Button label="Swap sides" variant="secondary" icon={<Icon icon={GitCompareArrowsIcon} size="sm" />} onClick={onSwap} />
        </div>
      )}
      {range.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionBar)}>
            <Heading level={3} xstyle={s.sectionName}>
              {files.length === 1 ? '1 file' : \`\${files.length} files\`}
            </Heading>
            <Delta files={files} />
          </div>
          {files.map(file => (
            <FileDiff key={\`\${target?.sha}-\${file.path}\`} file={file} isFirst={files.length === 1} />
          ))}
        </section>
      )}
      {range.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionBar)}>
            <Heading level={3} xstyle={s.sectionName}>
              Commits
            </Heading>
          </div>
          <CommitLinks commits={range} onPick={onPick} />
        </section>
      )}
    </article>
  );
}

// ============= PAGE =============

export default function GitBranchGraphTemplate() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [commits, setCommits] = useState(COMMITS);
  const [head, setHead] = useState('c04e8b1');
  const [hidden, setHidden] = useState<BranchId[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('7be21d9');
  const [base, setBase] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);

  const rows = useMemo(() => commits.filter(commit => !hidden.includes(commit.branch)), [commits, hidden]);
  const lanes = useMemo(() => lanesOf(rows), [rows]);
  const lead = laneX(Math.max(...lanes.values())) + (isPhone ? 18 : 28);

  const needle = query.trim().toLowerCase();
  const matches = (commit: Commit) =>
    \`\${commit.sha} \${commit.title} \${commit.tag ?? ''} \${PEOPLE[commit.author].name} \${commit.files.map(file => file.path).join(' ')}\`.toLowerCase().includes(needle);
  const found = needle === '' ? rows : rows.filter(matches);

  const bySha = (sha: string | null) => commits.find(commit => commit.sha === sha);
  const range = base && target ? rangeOf(commits, base, target) : [];
  const inRange = new Set(range.map(commit => commit.sha));
  const marked = new Set(base ? [base, target ?? ''] : [selected]);

  const pick = (sha: string) => {
    if (base) {
      if (sha !== base) {
        setTarget(sha);
        setIsPanelOpen(true);
      }
      return;
    }
    setSelected(sha);
    setIsPanelOpen(true);
  };

  /** Jumps from a list in the panel, bringing back the branch if it is hidden. */
  const jump = (sha: string) => {
    const {branch} = bySha(sha)!;
    setHidden(all => all.filter(item => item !== branch));
    setBase(null);
    setTarget(null);
    setSelected(sha);
    requestAnimationFrame(() => list.current?.querySelector(\`[data-sha="\${sha}"]\`)?.scrollIntoView({block: 'nearest'}));
  };

  const revert = (commit: Commit) => {
    const sha = \`f\${commit.sha.slice(1, 6)}0\`;
    const tip = commits.find(item => item.branch === 'main')!;
    if (!commits.some(item => item.sha === sha)) {
      setCommits([
        {
          sha,
          branch: 'main',
          parents: [tip.sha],
          author: 'dana',
          when: 'just now',
          title: \`Revert “\${commit.title}”\`,
          files: commit.files.map(file => ({
            ...file,
            kind: file.kind === 'added' ? 'deleted' : file.kind === 'deleted' ? 'added' : 'changed',
            patch: invert(file.patch),
          })),
          isMine: true,
        },
        ...commits,
      ]);
      if (head === tip.sha) setHead(sha);
    }
    setSelected(sha);
  };

  const discard = (commit: Commit) => {
    const parent = commit.parents[0];
    // A later revert may sit on top of this one; hand it our parent.
    setCommits(all => all.filter(item => item.sha !== commit.sha).map(item => ({...item, parents: item.parents.map(sha => (sha === commit.sha ? parent : sha))})));
    if (head === commit.sha) setHead(parent);
    setSelected(parent);
  };

  const toggleCompare = (isOn: boolean) => {
    setBase(isOn ? selected : null);
    setTarget(null);
    setIsPanelOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
    const next = buttons[buttons.indexOf(event.target as HTMLButtonElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
    if (!isNarrow && !base) setSelected(next.dataset.sha!);
  };

  const shown = bySha(selected);
  const baseCommit = bySha(base);
  const close = isNarrow ? () => setIsPanelOpen(false) : undefined;
  const panel = baseCommit ? (
    <ComparePanel
      base={baseCommit}
      target={bySha(target)}
      range={range}
      onSwap={() => {
        setBase(target);
        setTarget(base);
      }}
      onPick={jump}
      onClose={() => toggleCompare(false)}
    />
  ) : (
    shown && (
      <CommitPanel
        key={shown.sha}
        commit={shown}
        commits={commits}
        head={head}
        onPick={jump}
        onCheckout={() => setHead(shown.sha)}
        onRevert={() => revert(shown)}
        onDiscard={() => discard(shown)}
        onClose={close}
      />
    )
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  atlas
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput label="Search commits" isLabelHidden placeholder="Search commits" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
              </div>
              <ToggleButton label="Compare" isPressed={base !== null} onPressedChange={toggleCompare} icon={<Icon icon={GitCompareArrowsIcon} size="sm" />} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="History">
            <div {...stylex.props(s.branches)} role="group" aria-label="Branches to show">
              {BRANCHES.map(branch => {
                const isOff = hidden.includes(branch.id);
                return (
                  <button
                    key={branch.id}
                    type="button"
                    disabled={branch.id === 'main'}
                    aria-pressed={!isOff}
                    title={branch.id === 'main' ? 'Always shown' : isOff ? \`Show \${branch.id}\` : \`Hide \${branch.id}\`}
                    onClick={() => {
                      setHidden(isOff ? hidden.filter(id => id !== branch.id) : [...hidden, branch.id]);
                      if (!isOff && shown?.branch === branch.id) setSelected(head);
                    }}
                    {...stylex.props(s.branch, isOff && s.branchOff)}>
                    <span {...stylex.props(s.swatchBase, s.swatch(branch.ink), isOff && s.swatchOff)} />
                    {branch.id}
                  </button>
                );
              })}
              <span {...stylex.props(s.note)} role="status">
                {baseCommit && !target ? 'Pick a second commit' : needle !== '' ? (found.length === 0 ? 'No match' : \`\${found.length} of \${rows.length} commits\`) : \`\${rows.length} commits\`}
              </span>
            </div>
            <div {...stylex.props(s.history)}>
              <Graph rows={rows} lanes={lanes} rowHeight={isPhone ? 60 : 44} marked={marked} isFaded={commit => needle !== '' && !matches(commit)} />
              <ul ref={list} onKeyDown={onKeyDown} {...stylex.props(s.rows)}>
                {rows.map(commit => {
                  const isOn = marked.has(commit.sha) && !(isNarrow && !isPanelOpen && !base);
                  const isFaded = needle !== '' && !matches(commit);
                  const author = PEOPLE[commit.author].name;
                  return (
                    <li key={commit.sha}>
                      <button
                        type="button"
                        data-sha={commit.sha}
                        aria-current={isOn || undefined}
                        onClick={() => pick(commit.sha)}
                        {...stylex.props(s.row, s.lead(lead), inRange.has(commit.sha) && s.rowIn, isOn && s.rowOn, isFaded && s.rowFaded)}>
                        <span {...stylex.props(s.rowMain)}>
                          <span {...stylex.props(s.rowTitle)}>
                            <Refs commit={commit} commits={commits} head={head} />
                            <span {...stylex.props(s.rowName, commit.parents.length > 1 && s.rowNameMerge)}>{commit.title}</span>
                          </span>
                          <span {...stylex.props(s.rowUnder)}>
                            {author}, {commit.when}
                          </span>
                        </span>
                        {!isPhone && (
                          <>
                            <Delta files={commit.files} />
                            <Face id={commit.author} />
                            <span {...stylex.props(s.sha)}>{commit.sha}</span>
                            <span {...stylex.props(s.when)}>{commit.when}</span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={500} padding={0} label="Commit" style={{backgroundColor: 'var(--bg-panel)'}}>
              {panel}
            </LayoutPanel>
          )
        }
      />
      {isNarrow && (
        <Drawer isOpen={isPanelOpen} onOpenChange={setIsPanelOpen} side="end" width={isPhone ? '100%' : 500} experimental={{isFullWidthOnMobile: true}} padding={0} label="Commit">
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};