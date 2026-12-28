var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Review Queue: a stack of pull requests, the checks on each, and the diff you
 * comment on and give a verdict to.
 *
 * Frame: LayoutHeader (mark, repository, position in the queue, diff mode) |
 * LayoutPanel start 328: the stack drawn as a rail down to main, other
 * reviews, then the files of the open pull request | LayoutContent: title,
 * checks, verdict, and every file of the diff in one scroll.
 *
 * One state drives it all. A verdict moves the pull request out of the count
 * and offers the next one; an approved run at the bottom of the stack becomes
 * mergeable; a failed check can run again; comments anchor to a line, take
 * replies and resolve.
 *
 * Responsive contract:
 * - >=1100px: queue beside the diff, split or unified.
 * - <1100px: the queue moves to a start Drawer and the diff is always unified.
 * - <=640px: the verdict buttons sit in a bar under the diff. Code wraps at
 *   every width, so the page never scrolls sideways.
 *
 * Container policy: hairlines and one frame per file. No cards.
 *
 * Color policy: tokens plus one ink blue for the product. Green and red are
 * kept for added and removed lines, checks and verdicts.
 *
 * Fixture policy: fixed patches; every line count is counted from them.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  FileDiffIcon,
  GitMergeIcon,
  ListIcon,
  RotateCwIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type CheckState = 'pass' | 'fail' | 'running' | 'queued';
type Verdict = 'approved' | 'changes';
type DiffMode = 'split' | 'unified';

interface Person {
  name: string;
  initials: string;
  hue: number;
}

const PEOPLE: Record<string, Person> = {
  me: {name: 'Dana Okafor', initials: 'DO', hue: 215},
  priya: {name: 'Priya Raman', initials: 'PR', hue: 320},
  jonas: {name: 'Jonas Weber', initials: 'JW', hue: 35},
  mei: {name: 'Mei Tanaka', initials: 'MT', hue: 165},
};

interface Check {
  name: string;
  state: CheckState;
  note: string;
  /** Shown when the check is opened. */
  log: string[];
}

interface FileChange {
  path: string;
  patch: string;
}

interface PullRequest {
  id: number;
  title: string;
  author: string;
  branch: string;
  base: string;
  opened: string;
  summary: string;
  isStacked: boolean;
  checks: Check[];
  files: FileChange[];
}

const PASSING: Check[] = [
  {name: 'Types', state: 'pass', note: '14 s', log: ['tsc --noEmit', 'No errors in 318 files']},
  {name: 'Unit', state: 'pass', note: '1 min 8 s', log: ['vitest run', '412 passed in 46 files']},
  {name: 'End to end', state: 'pass', note: '4 min 2 s', log: ['playwright test', '38 passed']},
];

const PULLS: PullRequest[] = [
  {
    id: 484,
    title: 'Show delivery attempts in the dashboard',
    author: 'priya',
    branch: 'webhooks/attempts-ui',
    base: 'webhooks/backoff',
    opened: '40 min ago',
    summary: 'Lists every attempt of a delivery with its status and when the next one runs.',
    isStacked: true,
    checks: [
      {name: 'Types', state: 'queued', note: 'waits for #483', log: ['Starts when the checks of #483 finish']},
      {name: 'Unit', state: 'queued', note: 'waits for #483', log: ['Starts when the checks of #483 finish']},
    ],
    files: [
      {
        path: 'web/deliveries/AttemptList.tsx',
        patch: \`@@ 1 1
-import {formatTime} from '../time';
+import {formatTime, formatWait} from '../time';
 import type {Attempt} from '../api';
 
 export function AttemptList({attempts}: {attempts: Attempt[]}) {
-  if (attempts.length === 0) return null;
+  if (attempts.length === 0) return <p>Not sent yet</p>;
   return (
     <ol>
       {attempts.map(attempt => (
         <li key={attempt.id}>
-          {formatTime(attempt.sentAt)}
+          <time>{formatTime(attempt.sentAt)}</time>
+          <StatusCode code={attempt.status} />
+          {attempt.nextAt && <span>Next in {formatWait(attempt.nextAt)}</span>}
         </li>
       ))}
     </ol>\`,
      },
    ],
  },
  {
    id: 483,
    title: 'Back off failed deliveries exponentially',
    author: 'priya',
    branch: 'webhooks/backoff',
    base: 'webhooks/signature',
    opened: '1 hr ago',
    summary: 'Waits twice as long after each failure, with jitter, and gives up after a day.',
    isStacked: true,
    checks: [
      PASSING[0],
      {
        name: 'Unit',
        state: 'fail',
        note: '1 failed',
        log: ['backoff.test.ts > caps the wait at six hours', 'Expected 21600000, received 22118400', '411 passed, 1 failed'],
      },
      {name: 'End to end', state: 'pass', note: '3 min 51 s', log: ['playwright test', '38 passed']},
    ],
    files: [
      {
        path: 'src/webhooks/backoff.ts',
        patch: \`@@ 1 1
-const WAIT_MS = 60_000;
+const FIRST_WAIT_MS = 30_000;
+const LONGEST_WAIT_MS = 6 * 60 * 60 * 1000;
+const JITTER = 0.2;
 
-export function nextWait(): number {
-  return WAIT_MS;
+export function nextWait(attempt: number, random = Math.random): number {
+  const wait = Math.min(FIRST_WAIT_MS * 2 ** attempt, LONGEST_WAIT_MS);
+  return Math.round(wait * (1 + JITTER * (random() - 0.5)));
 }\`,
      },
      {
        path: 'src/webhooks/retryJob.ts',
        patch: \`@@ 22 22
   const attempts = await countAttempts(delivery.id);
-  if (attempts >= 5) {
+  if (attempts >= 5 && now - delivery.createdAt > ONE_DAY_MS) {
     await markFailed(delivery.id);
     return;
   }
-  await enqueue(delivery, {delay: nextWait()});
+  await enqueue(delivery, {delay: nextWait(attempts)});
 }\`,
      },
    ],
  },
  {
    id: 482,
    title: 'Verify webhook signatures in constant time',
    author: 'priya',
    branch: 'webhooks/signature',
    base: 'webhooks/attempts',
    opened: '3 hr ago',
    summary: 'Compares digests with timingSafeEqual, rejects stale timestamps, and accepts the old secret for a day after a rotation.',
    isStacked: true,
    checks: [
      PASSING[0],
      PASSING[1],
      {name: 'End to end', state: 'running', note: '31 of 38', log: ['playwright test', '31 passed, 7 left']},
      {name: 'Bundle size', state: 'pass', note: '+0.4 kB', log: ['server.js 218.1 kB, was 217.7 kB']},
    ],
    files: [
      {
        path: 'src/webhooks/verify.ts',
        patch: \`@@ 1 1
-import {createHmac} from 'node:crypto';
+import {createHmac, timingSafeEqual} from 'node:crypto';
+import {parseHeader} from './header';
 
+const TOLERANCE_SECONDS = 300;
+
-export function verify(body: string, header: string, secret: string) {
-  const digest = createHmac('sha256', secret).update(body).digest('hex');
-  return digest === header;
+export function verify(body: Buffer, header: string, secrets: string[], now: number) {
+  const {timestamp, signature} = parseHeader(header);
+  if (Math.abs(now - timestamp) > TOLERANCE_SECONDS) return 'stale';
+
+  const given = Buffer.from(signature, 'hex');
+  const isMatch = secrets.some(secret => {
+    const digest = createHmac('sha256', secret).update(body).digest();
+    return digest.length === given.length && timingSafeEqual(digest, given);
+  });
+  return isMatch ? 'ok' : 'mismatch';
 }\`,
      },
      {
        path: 'src/webhooks/receive.ts',
        patch: \`@@ 31 31
 export async function receive(request: Request, account: Account) {
-  const body = await request.text();
+  const body = Buffer.from(await request.arrayBuffer());
   const header = request.headers.get('relay-signature') ?? '';
-  if (!verify(body, header, account.webhookSecret)) {
-    return new Response('Bad signature', {status: 400});
+  const result = verify(body, header, activeSecrets(account), clock.seconds());
+  if (result !== 'ok') {
+    metrics.count('webhook.rejected', {reason: result});
+    return new Response('Bad signature', {status: 401});
   }
   await events.append(account.id, JSON.parse(body.toString()));\`,
      },
      {
        path: 'test/webhooks/verify.test.ts',
        patch: \`@@ 12 12
 describe('verify', () => {
   it('accepts a signed body', () => {
-    expect(verify(BODY, sign(BODY, SECRET), SECRET)).toBe(true);
+    expect(verify(BODY, sign(BODY, SECRET, 1000), [SECRET], 1000)).toBe('ok');
+  });
+
+  it('accepts the previous secret after a rotation', () => {
+    expect(verify(BODY, sign(BODY, OLD, 1000), [SECRET, OLD], 1000)).toBe('ok');
+  });
+
+  it('rejects a timestamp older than five minutes', () => {
+    expect(verify(BODY, sign(BODY, SECRET, 1000), [SECRET], 1301)).toBe('stale');
   });
 });\`,
      },
    ],
  },
  {
    id: 481,
    title: 'Store one row per delivery attempt',
    author: 'priya',
    branch: 'webhooks/attempts',
    base: 'main',
    opened: 'yesterday',
    summary: 'Moves the attempt count out of deliveries so each try keeps its own status and time.',
    isStacked: true,
    checks: PASSING,
    files: [
      {
        path: 'db/migrations/0093_attempts.ts',
        patch: \`@@ 0 1
+export async function up(db: Database) {
+  await db.schema.createTable('delivery_attempts', table => {
+    table.uuid('id').primaryKey();
+    table.uuid('delivery_id').references('deliveries.id').index();
+    table.integer('status').notNull();
+    table.timestamp('sent_at').notNull();
+  });
+}\`,
      },
      {
        path: 'src/webhooks/deliver.ts',
        patch: \`@@ 48 48
   const response = await send(delivery);
-  await db.deliveries.update(delivery.id, {attempts: delivery.attempts + 1});
+  await db.attempts.insert({deliveryId: delivery.id, status: response.status, sentAt: now});
   return response.ok;
 }\`,
      },
    ],
  },
  {
    id: 477,
    title: 'Name the account column in CSV exports',
    author: 'jonas',
    branch: 'jonas/export-columns',
    base: 'main',
    opened: 'yesterday',
    summary: 'Customers kept asking what “acct” means.',
    isStacked: false,
    checks: PASSING,
    files: [
      {
        path: 'src/exports/columns.ts',
        patch: \`@@ 7 7
 export const COLUMNS = [
   {key: 'id', header: 'Payment'},
-  {key: 'accountName', header: 'acct'},
-  {key: 'amount', header: 'amt'},
+  {key: 'accountName', header: 'Account'},
+  {key: 'amount', header: 'Amount'},
   {key: 'createdAt', header: 'Date'},
 ];\`,
      },
    ],
  },
  {
    id: 469,
    title: 'Remove the old CSV importer',
    author: 'mei',
    branch: 'mei/drop-importer',
    base: 'main',
    opened: '3 days ago',
    summary: 'Nobody has used it since May. The new importer covers every format it read.',
    isStacked: false,
    checks: [PASSING[0], PASSING[1]],
    files: [
      {
        path: 'src/imports/index.ts',
        patch: \`@@ 1 1
 import {readTable} from './readTable';
-import {readLegacyCsv} from './legacy';
 
 export function read(file: Upload) {
-  if (file.version === 1) return readLegacyCsv(file);
   return readTable(file);
 }\`,
      },
    ],
  },
];

interface Thread {
  id: string;
  pull: number;
  path: string;
  line: number;
  isResolved: boolean;
  messages: {who: string; at: string; text: string}[];
}

const THREADS: Thread[] = [
  {
    id: 't1',
    pull: 482,
    path: 'src/webhooks/verify.ts',
    line: 6,
    isResolved: false,
    messages: [
      {who: 'jonas', at: '2 hr ago', text: 'When would there be more than one secret?'},
      {who: 'priya', at: '1 hr ago', text: 'For a day after a rotation. The old one stays valid so nobody drops events while they update.'},
    ],
  },
  {
    id: 't2',
    pull: 482,
    path: 'src/webhooks/receive.ts',
    line: 37,
    isResolved: true,
    messages: [{who: 'mei', at: '2 hr ago', text: 'Our docs say 400 for this. I will update them to 401.'}],
  },
  {
    id: 't3',
    pull: 483,
    path: 'src/webhooks/backoff.ts',
    line: 7,
    isResolved: false,
    messages: [{who: 'jonas', at: '25 min ago', text: 'Jitter goes on after the cap, so the longest wait can pass six hours. That is the failing test.'}],
  },
];

const FIRST_VERDICTS: Record<number, Verdict> = {481: 'approved', 469: 'changes'};

// ============= DIFF =============

type LineKind = 'same' | 'add' | 'del';
interface DiffLine {
  kind: LineKind;
  text: string;
  before: number | null;
  after: number | null;
  /** The stretches that changed when the line replaces another one. */
  marks: [from: number, to: number][];
}

type Range = [from: number, to: number];

/**
 * Compares two lines word by word. Returns the stretches that differ, or null
 * when the lines share too little to read as one line edited into the other.
 */
function compareLines(before: string, after: string): {before: Range[]; after: Range[]} | null {
  const a = before.match(/\\w+|\\s+|[^\\w\\s]/g) ?? [];
  const b = after.match(/\\w+|\\s+|[^\\w\\s]/g) ?? [];
  const best = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + a[i].length : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  if ((2 * best[0][0]) / Math.max(1, before.length + after.length) < 0.5) return null;
  const marks = {before: [] as Range[], after: [] as Range[]};
  const push = (ranges: Range[], from: number, length: number) => {
    const last = ranges.at(-1);
    if (last && last[1] === from) last[1] = from + length;
    else ranges.push([from, from + length]);
  };
  let [i, j, atA, atB] = [0, 0, 0, 0];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      atA += a[i++].length;
      atB += b[j++].length;
    } else if (j === b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) {
      push(marks.before, atA, a[i].length);
      atA += a[i++].length;
    } else {
      push(marks.after, atB, b[j].length);
      atB += b[j++].length;
    }
  }
  // Indentation on its own is not worth pointing at.
  const isWorthMarking = (line: string) => ([from, to]: Range) => line.slice(from, to).trim() !== '';
  return {before: marks.before.filter(isWorthMarking(before)), after: marks.after.filter(isWorthMarking(after))};
}

function parsePatch(patch: string): DiffLine[] {
  const [header, ...rows] = patch.split('\\n');
  let [, before, after] = header.split(' ').map(Number);
  const lines = rows.map((row): DiffLine => {
    const kind: LineKind = row[0] === '+' ? 'add' : row[0] === '-' ? 'del' : 'same';
    return {
      kind,
      text: row.slice(1),
      before: kind === 'add' ? null : before++,
      after: kind === 'del' ? null : after++,
      marks: [],
    };
  });
  for (const {dels, adds} of blocksOf(lines)) {
    for (const [del, add] of pairUp(dels, adds)) {
      const marks = del && add && compareLines(del.text, add.text);
      if (!marks) continue;
      del.marks = marks.before;
      add.marks = marks.after;
    }
  }
  return lines;
}

interface Block {
  same: DiffLine | null;
  dels: DiffLine[];
  adds: DiffLine[];
}

/** Groups neighbouring removals and additions, so they can sit side by side. */
function blocksOf(lines: DiffLine[]): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  for (const line of lines) {
    if (line.kind === 'same') {
      blocks.push({same: line, dels: [], adds: []});
      open = null;
      continue;
    }
    if (!open) {
      open = {same: null, dels: [], adds: []};
      blocks.push(open);
    }
    (line.kind === 'del' ? open.dels : open.adds).push(line);
  }
  return blocks;
}

type Pair = [before: DiffLine | null, after: DiffLine | null];

/** Puts an edited line next to its old version and fills the gaps in order. */
function pairUp(dels: DiffLine[], adds: DiffLine[]): Pair[] {
  const pairs: Pair[] = [];
  let [doneDels, doneAdds] = [0, 0];
  const fill = (toDel: number, toAdd: number) => {
    for (; doneDels < toDel || doneAdds < toAdd; ) {
      pairs.push([doneDels < toDel ? dels[doneDels++] : null, doneAdds < toAdd ? adds[doneAdds++] : null]);
    }
  };
  dels.forEach((del, i) => {
    const match = adds.findIndex((add, j) => j >= doneAdds && del.text.trim() !== '' && compareLines(del.text, add.text) !== null);
    if (match < 0) return;
    fill(i, match);
    fill(i + 1, match + 1);
  });
  fill(dels.length, adds.length);
  return pairs;
}

function splitRows(lines: DiffLine[]): Pair[] {
  return blocksOf(lines).flatMap(({same, dels, adds}): Pair[] => (same ? [[same, same]] : pairUp(dels, adds)));
}

const DIFFS = new Map(PULLS.flatMap(pull => pull.files.map(file => [\`\${pull.id}:\${file.path}\`, parsePatch(file.patch)] as const)));

function linesOf(pull: PullRequest, file: FileChange): DiffLine[] {
  return DIFFS.get(\`\${pull.id}:\${file.path}\`)!;
}

function countsOf(lines: DiffLine[]): {added: number; removed: number} {
  return {added: lines.filter(l => l.kind === 'add').length, removed: lines.filter(l => l.kind === 'del').length};
}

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

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#2B55D4, #97B3FF)',
  '--color-text-accent': 'light-dark(#2B55D4, #97B3FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1B4D)',
  '--color-accent-muted': 'light-dark(rgba(43, 85, 212, 0.08), rgba(151, 179, 255, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #111318)',
  '--color-background-surface': 'light-dark(#FFFFFF, #111318)',
  '--color-text-secondary': 'light-dark(#5A6272, #A2A9B8)',
  '--rq-panel': 'light-dark(#F7F8FB, #171A21)',
  '--rq-good': 'light-dark(#17794A, #64D39A)',
  '--rq-bad': 'light-dark(#C4213C, #FF8796)',
  '--rq-merged': 'light-dark(#7A3FC4, #C3A0FF)',
  '--rq-add': 'light-dark(#E9F8EF, #13291F)',
  '--rq-add-no': 'light-dark(#D3F0DE, #1A3A2A)',
  '--rq-add-mark': 'light-dark(#ADE5C2, #225C3F)',
  '--rq-del': 'light-dark(#FDEEF0, #2E171C)',
  '--rq-del-no': 'light-dark(#FADDE1, #421E26)',
  '--rq-del-mark': 'light-dark(#F7BFC7, #6E2A37)',
  '--rq-blank': 'light-dark(#F7F8FB, #15181E)',
  '--sx-comment': 'light-dark(#667085, #8D95A5)',
  '--sx-string': 'light-dark(#1B6E3C, #93D9A6)',
  '--sx-number': 'light-dark(#A14408, #FFB784)',
  '--sx-keyword': 'light-dark(#8327A8, #D3A4FF)',
  '--sx-type': 'light-dark(#086A78, #76D4DE)',
  '--sx-call': 'light-dark(#1D55C4, #8FBAFF)',
  '--sx-prop': 'light-dark(#3B4454, #C6CEDC)',
  '--sx-punct': 'light-dark(#5A6272, #A2A9B8)',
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
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  repo: {color: 'var(--color-text-secondary)', fontSize: 14, marginInlineEnd: 'auto', display: {default: 'block', [PHONE]: 'none'}},
  push: {marginInlineStart: 'auto'},

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', minHeight: '100%', paddingBlock: 20, boxSizing: 'border-box'},
  queueTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingInline: 16, minHeight: 32, marginBlockEnd: 8},
  queueName: {fontSize: 15, lineHeight: '20px'},
  queueGap: {marginBlockStart: 24},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  pull: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) 16px',
    columnGap: 10,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 16,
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
  pullOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  pullTitle: {display: 'block', fontWeight: 500, textWrap: 'pretty'},
  pullTitleOn: {fontWeight: 650},
  pullMeta: {display: 'flex', gap: 8, marginBlockStart: 2, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  rail: {position: 'absolute', insetInlineStart: 25, top: 0, bottom: 0, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  railFirst: {top: 20},
  node: {position: 'relative', zIndex: 1, marginBlockStart: 2, display: 'block'},
  trunk: {display: 'flex', alignItems: 'center', gap: 10, position: 'relative', paddingInline: 16, minHeight: 28, fontSize: 13, color: 'var(--color-text-secondary)'},
  trunkRail: {bottom: 14},
  end: {marginBlockStart: 3, display: 'flex'},
  good: {color: 'var(--rq-good)'},
  bad: {color: 'var(--rq-bad)'},
  strong: {fontWeight: 600},

  fileLink: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    minHeight: 34,
    boxSizing: 'border-box',
    paddingInline: 16,
    paddingBlock: 4,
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
  fileSeen: {color: 'var(--color-text-secondary)'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  delta: {display: 'inline-flex', gap: 6, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},

  // ---- pull request ----
  body: {maxWidth: 1240, marginInline: 'auto', paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 24, paddingBlockEnd: 96},
  top: {display: 'flex', alignItems: 'flex-start', gap: 20},
  topMain: {flexGrow: 1, minWidth: 0},
  title: {fontSize: {default: 24, [PHONE]: 20}, lineHeight: {default: '30px', [PHONE]: '26px'}, letterSpacing: '-0.015em', textWrap: 'balance'},
  byline: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2, marginBlockStart: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  branch: {fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-primary)', overflowWrap: 'anywhere'},
  summary: {margin: 0, marginBlockStart: 12, maxWidth: '68ch', fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  request: {margin: 0, marginBlockStart: 12, maxWidth: '68ch', paddingBlock: 10, paddingInline: 14, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rq-del)', fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  actions: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 8, flexShrink: 0},
  bar: {display: 'flex', alignItems: 'center', gap: 8, width: '100%'},
  barGrow: {flexGrow: 1},
  said: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap'},

  checks: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 18},
  check: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 32,
    paddingInlineStart: 10,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 16,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  checkOn: {borderColor: 'var(--color-text-primary)'},
  checkNote: {color: 'var(--color-text-secondary)', fontSize: 13},
  log: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBlockStart: 10,
    paddingBlock: 12,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--rq-panel)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    overflowWrap: 'anywhere',
  },

  filesBar: {
    position: 'sticky',
    top: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlockStart: 24,
    minHeight: 48,
    backgroundColor: 'var(--color-background-body)',
    fontSize: 14,
  },
  steps: {display: 'flex', gap: 3, width: 96},
  step: {flexGrow: 1, height: 6, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'},
  stepDone: {backgroundColor: 'var(--color-accent)'},

  file: {marginBlockEnd: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 10, scrollMarginTop: 56, overflow: 'clip'},
  fileBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingInlineStart: 6,
    paddingInlineEnd: 14,
    backgroundColor: 'var(--rq-panel)',
  },
  fold: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexGrow: 1,
    minWidth: 0,
    minHeight: 32,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chevron: {display: 'flex', transitionProperty: 'transform', transitionDuration: {default: '0.15s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  chevronShut: {transform: 'rotate(-90deg)'},
  folder: {color: 'var(--color-text-secondary)', display: {default: 'inline', [PHONE]: 'none'}},

  code: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
  },
  row: {display: 'flex', position: 'relative'},
  half: {display: 'flex', width: '50%', minWidth: 0, boxSizing: 'border-box'},
  halfNext: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  halfBlank: {backgroundColor: 'var(--rq-blank)'},
  add: {backgroundColor: 'var(--rq-add)'},
  del: {backgroundColor: 'var(--rq-del)'},
  no: {
    width: {default: 48, [PHONE]: 38},
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingInlineEnd: 10,
    textAlign: 'end',
    color: 'var(--color-text-secondary)',
    userSelect: 'none',
  },
  noAdd: {backgroundColor: 'var(--rq-add-no)'},
  noDel: {backgroundColor: 'var(--rq-del-no)'},
  noOld: {display: {default: 'block', [PHONE]: 'none'}},
  noButton: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    borderWidth: 0,
    paddingBlock: 0,
    paddingInlineStart: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-accent)'}},
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    cursor: 'pointer',
    color: {default: 'var(--color-text-secondary)', [HOVER]: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-on-accent)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  noButtonAdd: {backgroundColor: {default: 'var(--rq-add-no)', [HOVER]: {default: 'var(--rq-add-no)', ':hover': 'var(--color-accent)'}}},
  text: {flexGrow: 1, minWidth: 0, paddingInlineStart: 12, paddingInlineEnd: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  markAdd: {backgroundColor: 'var(--rq-add-mark)', borderRadius: 3},
  markDel: {backgroundColor: 'var(--rq-del-mark)', borderRadius: 3},

  // ---- threads ----
  thread: {
    marginBlock: 8,
    marginInlineStart: {default: 60, [PHONE]: 12},
    marginInlineEnd: 12,
    maxWidth: 640,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: 'var(--color-background-body)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  threadSplit: {marginInlineStart: {default: 'calc(50% + 12px)', [NARROW]: 60}},
  message: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10, paddingInline: 14, paddingBlockStart: 12},
  messageWho: {fontWeight: 600},
  messageAt: {color: 'var(--color-text-secondary)', fontSize: 13, marginInlineStart: 8},
  messageText: {margin: 0, marginBlockStart: 2, textWrap: 'pretty'},
  threadEnd: {display: 'flex', gap: 4, paddingInline: 38, paddingBlock: 8},
  compose: {padding: 12, display: 'flex', flexDirection: 'column', gap: 10},
  composeEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  shut: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 36,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },

  // ---- people ----
  face: (bg: string, ink: string, size: number) => ({backgroundColor: bg, color: ink, width: size, height: size}),
  faceBase: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', fontSize: 10, fontWeight: 700, flexShrink: 0},
  drawer: {backgroundColor: 'var(--rq-panel)', minHeight: '100%'},
  dialogBody: {display: 'flex', flexDirection: 'column', gap: 16, paddingInline: 20, paddingBlockEnd: 20},
});

const tone = stylex.create({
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
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 17 7 3.500 7-3.500" opacity="0.5" />
        <path d="m7 13 7 3.500 7-3.500" opacity="0.75" />
        <path d="m14 5.500 7 3.500-7 3.500L7 9z" />
      </g>
    </svg>
  );
}

function Face({id, size = 24}: {id: string; size?: number}) {
  const person = PEOPLE[id];
  const bg = \`color-mix(in oklab, hsl(\${person.hue} 70% 50%) 24%, var(--color-background-body))\`;
  const ink = \`color-mix(in oklab, hsl(\${person.hue} 70% 42%) 30%, var(--color-text-primary))\`;
  return (
    <span {...stylex.props(s.faceBase, s.face(bg, ink, size))} role="img" aria-label={person.name}>
      {person.initials}
    </span>
  );
}

const CHECK_WORD: Record<CheckState, string> = {pass: 'Passed', fail: 'Failed', running: 'Running', queued: 'Waiting'};

function CheckGlyph({state}: {state: CheckState}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label={CHECK_WORD[state]} style={{flexShrink: 0, alignSelf: 'center'}}>
      {state === 'pass' && <path d="m2.500 7.500 3 3 6-7" fill="none" stroke="var(--rq-good)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      {state === 'fail' && <path d="m3 3 8 8m0-8-8 8" fill="none" stroke="var(--rq-bad)" strokeWidth="2" strokeLinecap="round" />}
      {state === 'queued' && <circle cx="7" cy="7" r="5.500" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeDasharray="2.200 2.120" />}
      {state === 'running' && (
        <g fill="none" stroke="var(--color-accent)" strokeWidth="2">
          <circle cx="7" cy="7" r="5.500" opacity="0.25" />
          <path d="M7 1.500A5.500 5.500 0 0 1 12.500 7" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 7 7" to="360 7 7" dur="1s" repeatCount="indefinite" />
          </path>
        </g>
      )}
    </svg>
  );
}

function Delta({lines}: {lines: DiffLine[]}) {
  const {added, removed} = countsOf(lines);
  return (
    <span {...stylex.props(s.delta)} aria-label={\`\${added} added, \${removed} removed\`}>
      {added > 0 && <span {...stylex.props(s.good)}>+{added}</span>}
      {removed > 0 && <span {...stylex.props(s.bad)}>−{removed}</span>}
    </span>
  );
}

/** One rail node: hollow while it waits for you, filled once you gave a verdict. */
function StackNode({verdict, isOn}: {verdict: Verdict | undefined; isOn: boolean}) {
  const ink = verdict === 'approved' ? 'var(--rq-good)' : verdict === 'changes' ? 'var(--rq-bad)' : isOn ? 'var(--color-accent)' : 'var(--color-text-secondary)';
  return (
    <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true" {...stylex.props(s.node)}>
      <circle cx="10" cy="9" r="8" fill="var(--rq-panel)" />
      {verdict ? (
        <>
          <circle cx="10" cy="9" r="7" fill={ink} />
          <path
            d={verdict === 'approved' ? 'm7 9.200 2.100 2.100 4-4.400' : 'M7.500 6.500l5 5m0-5-5 5'}
            fill="none"
            stroke="var(--rq-panel)"
            strokeWidth="1.700"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <circle cx="10" cy="9" r="5" fill={isOn ? ink : 'var(--rq-panel)'} stroke={ink} strokeWidth="2" />
      )}
    </svg>
  );
}

interface CodeTextProps {
  line: DiffLine;
}

function CodeText({line}: CodeTextProps) {
  const markStyle = line.kind === 'add' ? s.markAdd : s.markDel;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [kind, text] of tokenize(line.text)) {
    const start = at;
    at += text.length;
    // Cut the token wherever a changed stretch starts or ends inside it.
    const cuts = [start, ...line.marks.flat().filter(cut => cut > start && cut < at), at];
    for (let i = 0; i < cuts.length - 1; i++) {
      const isMarked = line.marks.some(([from, to]) => cuts[i] >= from && cuts[i] < to);
      parts.push(
        <span key={cuts[i]} {...stylex.props(tone[kind], isMarked && markStyle)}>
          {line.text.slice(cuts[i], cuts[i + 1])}
        </span>,
      );
    }
  }
  return <span {...stylex.props(s.text)}>{parts.length > 0 ? parts : ' '}</span>;
}

interface ComposerProps {
  label: string;
  placeholder: string;
  onSend: (text: string) => void;
  onCancel: () => void;
}

function Composer({label, placeholder, onSend, onCancel}: ComposerProps) {
  const [text, setText] = useState('');
  return (
    <div {...stylex.props(s.compose)}>
      <TextArea label={label} isLabelHidden placeholder={placeholder} rows={3} hasAutoFocus value={text} onChange={setText} />
      <div {...stylex.props(s.composeEnd)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label="Comment" variant="primary" isDisabled={text.trim() === ''} onClick={() => onSend(text.trim())} />
      </div>
    </div>
  );
}

interface ThreadBoxProps {
  thread: Thread;
  isSplit: boolean;
  onReply: (text: string) => void;
  onResolve: () => void;
}

function ThreadBox({thread, isSplit, onReply, onResolve}: ThreadBoxProps) {
  const [isReplying, setIsReplying] = useState(false);
  if (thread.isResolved) {
    return (
      <div {...stylex.props(s.thread, isSplit && s.threadSplit)}>
        <button type="button" onClick={onResolve} {...stylex.props(s.shut)}>
          <Icon icon={CheckIcon} size="sm" />
          <span {...stylex.props(s.clip)}>
            Resolved: {thread.messages[0].text}
          </span>
        </button>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.thread, isSplit && s.threadSplit)} role="group" aria-label={\`Comments on line \${thread.line}\`}>
      {thread.messages.map((message, i) => (
        <div key={i} {...stylex.props(s.message)}>
          <Face id={message.who} />
          <div>
            <span {...stylex.props(s.messageWho)}>{PEOPLE[message.who].name}</span>
            <span {...stylex.props(s.messageAt)}>{message.at}</span>
            <p {...stylex.props(s.messageText)}>{message.text}</p>
          </div>
        </div>
      ))}
      {isReplying ? (
        <Composer
          label="Reply"
          placeholder="Write a reply"
          onCancel={() => setIsReplying(false)}
          onSend={text => {
            onReply(text);
            setIsReplying(false);
          }}
        />
      ) : (
        <div {...stylex.props(s.threadEnd)}>
          <Button size="sm" variant="ghost" label="Reply" onClick={() => setIsReplying(true)} />
          <Button size="sm" variant="ghost" label="Resolve" onClick={onResolve} />
        </div>
      )}
    </div>
  );
}

interface FileDiffProps {
  pull: PullRequest;
  file: FileChange;
  mode: DiffMode;
  isSeen: boolean;
  threads: Thread[];
  onSeen: (isSeen: boolean) => void;
  onComment: (line: number, text: string) => void;
  onReply: (thread: string, text: string) => void;
  onResolve: (thread: string) => void;
}

function FileDiff({pull, file, mode, isSeen, threads, onSeen, onComment, onReply, onResolve}: FileDiffProps) {
  const [isShut, setIsShut] = useState(isSeen);
  const [draftLine, setDraftLine] = useState<number | null>(null);
  const lines = linesOf(pull, file);
  const slash = file.path.lastIndexOf('/') + 1;
  const isSplit = mode === 'split';

  const numberButton = (line: DiffLine) => (
    <button
      type="button"
      title="Comment on this line"
      aria-label={\`Comment on line \${line.after}\`}
      onClick={() => setDraftLine(line.after)}
      {...stylex.props(s.no, s.noButton, line.kind === 'add' && s.noButtonAdd)}>
      {line.after}
    </button>
  );

  const below = (line: number | null) => {
    if (line === null) return null;
    return (
      <>
        {threads
          .filter(thread => thread.line === line)
          .map(thread => (
            <ThreadBox key={thread.id} thread={thread} isSplit={isSplit} onReply={text => onReply(thread.id, text)} onResolve={() => onResolve(thread.id)} />
          ))}
        {draftLine === line && (
          <div {...stylex.props(s.thread, isSplit && s.threadSplit)}>
            <Composer
              label={\`Comment on line \${line}\`}
              placeholder={\`Comment on line \${line}\`}
              onCancel={() => setDraftLine(null)}
              onSend={text => {
                onComment(line, text);
                setDraftLine(null);
              }}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <section id={fileAnchor(file.path)} aria-label={file.path} {...stylex.props(s.file)}>
      <div {...stylex.props(s.fileBar)}>
        <button type="button" aria-expanded={!isShut} onClick={() => setIsShut(!isShut)} {...stylex.props(s.fold)}>
          <span {...stylex.props(s.chevron, isShut && s.chevronShut)}>
            <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
          </span>
          <span {...stylex.props(s.clip)}>
            <span {...stylex.props(s.folder)}>{file.path.slice(0, slash)}</span>
            <span {...stylex.props(s.strong)}>{file.path.slice(slash)}</span>
          </span>
        </button>
        <Delta lines={lines} />
        <CheckboxInput
          label="Viewed"
          size="sm"
          value={isSeen}
          onChange={checked => {
            onSeen(checked);
            setIsShut(checked);
          }}
        />
      </div>
      {!isShut && (
        <div {...stylex.props(s.code)}>
          {isSplit
            ? splitRows(lines).map(([left, right], i) => (
                <div key={i}>
                  <div {...stylex.props(s.row)}>
                    <div {...stylex.props(s.half, left?.kind === 'del' && s.del, !left && s.halfBlank)}>
                      <span {...stylex.props(s.no, left?.kind === 'del' && s.noDel)}>{left?.before}</span>
                      {left && <CodeText line={left} />}
                    </div>
                    <div {...stylex.props(s.half, s.halfNext, right?.kind === 'add' && s.add, !right && s.halfBlank)}>
                      {right && numberButton(right)}
                      {right && <CodeText line={right} />}
                    </div>
                  </div>
                  {below(right?.after ?? null)}
                </div>
              ))
            : lines.map((line, i) => (
                <div key={i}>
                  <div {...stylex.props(s.row, line.kind === 'add' && s.add, line.kind === 'del' && s.del)}>
                    <span {...stylex.props(s.no, s.noOld, line.kind === 'add' && s.noAdd, line.kind === 'del' && s.noDel)}>{line.before}</span>
                    {line.after === null ? <span {...stylex.props(s.no, s.noDel)} /> : numberButton(line)}
                    <CodeText line={line} />
                  </div>
                  {below(line.after)}
                </div>
              ))}
        </div>
      )}
    </section>
  );
}

function fileAnchor(path: string): string {
  return \`file-\${path.replace(/[^a-z0-9]+/gi, '-')}\`;
}

function worstOf(checks: Check[]): CheckState {
  return (['fail', 'running', 'queued'] as const).find(state => checks.some(check => check.state === state)) ?? 'pass';
}

const VERDICT_WORD: Record<Verdict, string> = {approved: 'Approved', changes: 'Changes requested'};

interface QueueProps {
  pulls: PullRequest[];
  selected: PullRequest;
  checks: Record<number, Check[]>;
  verdicts: Record<number, Verdict>;
  seen: string[];
  mergeable: PullRequest[];
  onSelect: (id: number) => void;
  onMerge: () => void;
  onFile: (path: string) => void;
}

function Queue({pulls, selected, checks, verdicts, seen, mergeable, onSelect, onMerge, onFile}: QueueProps) {
  const stack = pulls.filter(pull => pull.isStacked);
  const others = pulls.filter(pull => !pull.isStacked);

  const row = (pull: PullRequest, i: number, isStacked: boolean) => {
    const isOn = pull.id === selected.id;
    const verdict = verdicts[pull.id];
    return (
      <li key={pull.id}>
        <button type="button" aria-current={isOn || undefined} onClick={() => onSelect(pull.id)} {...stylex.props(s.pull, isOn && s.pullOn)}>
          {isStacked && <span {...stylex.props(s.rail, i === 0 && s.railFirst)} />}
          {isStacked ? <StackNode verdict={verdict} isOn={isOn} /> : <Face id={pull.author} size={20} />}
          <span>
            <span {...stylex.props(s.pullTitle, isOn && s.pullTitleOn)}>{pull.title}</span>
            <span {...stylex.props(s.pullMeta)}>
              <span>#{pull.id}</span>
              {verdict ? <span>{VERDICT_WORD[verdict]}</span> : <Delta lines={pull.files.flatMap(file => linesOf(pull, file))} />}
            </span>
          </span>
          <span {...stylex.props(s.end)}>
            <CheckGlyph state={worstOf(checks[pull.id])} />
          </span>
        </button>
      </li>
    );
  };

  return (
    <nav aria-label="Reviews" {...stylex.props(s.queue)}>
      {stack.length > 0 && (
        <>
          <div {...stylex.props(s.queueTop)}>
            <Heading level={2} xstyle={s.queueName}>
              Priya’s stack
            </Heading>
            {mergeable.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                label={\`Merge \${mergeable.length}\`}
                tooltip={\`Merge \${mergeable.map(pull => \`#\${pull.id}\`).join(', ')} into main\`}
                icon={<Icon icon={GitMergeIcon} size="sm" />}
                onClick={onMerge}
              />
            )}
          </div>
          <ul {...stylex.props(s.list)}>{stack.map((pull, i) => row(pull, i, true))}</ul>
          <div {...stylex.props(s.trunk)}>
            <span {...stylex.props(s.rail, s.trunkRail)} />
            <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true" {...stylex.props(s.node)}>
              <rect x="4" y="3" width="12" height="12" rx="3" fill="var(--rq-merged)" />
            </svg>
            main
          </div>
        </>
      )}
      <div {...stylex.props(s.queueTop, s.queueGap)}>
        <Heading level={2} xstyle={s.queueName}>
          Other reviews
        </Heading>
      </div>
      <ul {...stylex.props(s.list)}>{others.map((pull, i) => row(pull, i, false))}</ul>
      <div {...stylex.props(s.queueTop, s.queueGap)}>
        <Heading level={2} xstyle={s.queueName}>
          Files in #{selected.id}
        </Heading>
      </div>
      <ul {...stylex.props(s.list)}>
        {selected.files.map(file => {
          const isSeen = seen.includes(\`\${selected.id}:\${file.path}\`);
          return (
            <li key={file.path}>
              <button type="button" title={file.path} onClick={() => onFile(file.path)} {...stylex.props(s.fileLink, isSeen && s.fileSeen)}>
                <Icon icon={isSeen ? CheckIcon : FileDiffIcon} size="sm" color="secondary" />
                <span {...stylex.props(s.clip)}>{file.path.slice(file.path.lastIndexOf('/') + 1)}</span>
                <Delta lines={linesOf(selected, file)} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// ============= PAGE =============

export default function CodeReviewDiffQueueTemplate() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [pulls, setPulls] = useState(PULLS);
  const [selectedId, setSelectedId] = useState(482);
  const [mode, setMode] = useState<DiffMode>('split');
  const [checks, setChecks] = useState<Record<number, Check[]>>(() => Object.fromEntries(PULLS.map(pull => [pull.id, pull.checks])));
  const [verdicts, setVerdicts] = useState<Record<number, Verdict>>(FIRST_VERDICTS);
  const [threads, setThreads] = useState(THREADS);
  const [seen, setSeen] = useState<string[]>([]);
  const [openCheck, setOpenCheck] = useState<string | null>(null);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [ask, setAsk] = useState('');
  const [requests, setRequests] = useState<Record<number, string>>({
    469: 'The March exports still link to this importer. Move them first.',
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const settle = (id: number, name: string, result: Pick<Check, 'state' | 'note' | 'log'>) =>
    setChecks(all => ({...all, [id]: all[id].map(check => (check.name === name ? {...check, ...result} : check))}));

  // The one check that is still running when the page opens finishes on its own.
  useEffect(() => {
    const pending = timers.current;
    pending.push(setTimeout(() => settle(482, 'End to end', {state: 'pass', note: '4 min 11 s', log: ['playwright test', '38 passed']}), 9000));
    return () => pending.forEach(clearTimeout);
  }, []);

  const pull = pulls.find(item => item.id === selectedId) ?? pulls[0];
  const waiting = pulls.filter(item => !verdicts[item.id]);
  // Stacks are reviewed from the bottom up, then everything else.
  const nextUp =
    [...waiting].reverse().find(item => item.isStacked && item.id !== pull.id) ?? waiting.find(item => item.id !== pull.id);

  const mergeable = useMemo(() => {
    const run: PullRequest[] = [];
    for (const item of [...pulls].filter(entry => entry.isStacked).reverse()) {
      if (verdicts[item.id] !== 'approved' || worstOf(checks[item.id]) !== 'pass') break;
      run.push(item);
    }
    return run;
  }, [pulls, verdicts, checks]);

  const select = (id: number) => {
    setSelectedId(id);
    setOpenCheck(null);
    setIsQueueOpen(false);
  };

  const merge = () => {
    const gone = mergeable.map(item => item.id);
    const left = pulls.filter(item => !gone.includes(item.id));
    setPulls(left);
    if (gone.includes(selectedId)) select((nextUp ?? left[0]).id);
  };

  const rerun = (name: string) => {
    const id = pull.id;
    settle(id, name, {state: 'running', note: 'just started', log: ['Running again on the same commit']});
    timers.current.push(
      setTimeout(() => {
        const failing = pull.checks.find(check => check.name === name)!;
        // Same commit, same result: a rerun does not fix a real failure.
        settle(id, name, failing.state === 'fail' ? failing : {state: 'pass', note: failing.note, log: failing.log});
      }, 1800),
    );
  };

  const reply = (id: string, text: string) =>
    setThreads(all => all.map(item => (item.id === id ? {...item, messages: [...item.messages, {who: 'me', at: 'just now', text}]} : item)));

  const setVerdict = (verdict: Verdict | null) =>
    setVerdicts(all => {
      const {[pull.id]: _old, ...rest} = all;
      return verdict ? {...rest, [pull.id]: verdict} : rest;
    });

  const goToFile = (path: string) => {
    setIsQueueOpen(false);
    requestAnimationFrame(() => document.getElementById(fileAnchor(path))?.scrollIntoView({block: 'start'}));
  };

  const verdict = verdicts[pull.id];
  const openThreads = threads.filter(item => item.pull === pull.id && !item.isResolved).length;
  const seenCount = pull.files.filter(file => seen.includes(\`\${pull.id}:\${file.path}\`)).length;
  const shownCheck = checks[pull.id].find(check => check.name === openCheck);
  const activeMode: DiffMode = isNarrow ? 'unified' : mode;

  const queue = (
    <Queue
      pulls={pulls}
      selected={pull}
      checks={checks}
      verdicts={verdicts}
      seen={seen}
      mergeable={mergeable}
      onSelect={select}
      onMerge={merge}
      onFile={goToFile}
    />
  );

  const verdictControls = verdict ? (
    <>
      <span {...stylex.props(s.said, verdict === 'approved' ? s.good : s.bad, isPhone && s.barGrow)}>
        <Icon icon={verdict === 'approved' ? CheckIcon : XIcon} size="sm" color="inherit" />
        {VERDICT_WORD[verdict]}
      </span>
      <Button label="Undo" variant="ghost" onClick={() => setVerdict(null)} />
      {nextUp && (
        <Button label={\`Review #\${nextUp.id}\`} variant="primary" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => select(nextUp.id)} />
      )}
    </>
  ) : (
    <>
      <Button
        label="Request changes"
        variant="secondary"
        width={isPhone ? '100%' : undefined}
        onClick={() => {
          setAsk('');
          setIsAsking(true);
        }}
      />
      <Button label="Approve" variant="primary" width={isPhone ? '100%' : undefined} icon={<Icon icon={CheckIcon} size="sm" />} onClick={() => setVerdict('approved')} />
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              {isNarrow && <IconButton label="Open the queue" variant="ghost" icon={<Icon icon={ListIcon} size="sm" />} onClick={() => setIsQueueOpen(true)} />}
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  {waiting.length === 0 ? 'All reviewed' : \`\${waiting.length} to review\`}
                </Heading>
              </div>
              <span {...stylex.props(s.repo)}>relay/api</span>
              {isPhone && <span {...stylex.props(s.push)} />}
              <Face id="me" size={28} />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={328} padding={0} label="Reviews" style={{backgroundColor: 'var(--rq-panel)'}}>
              {queue}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent key={pull.id} padding={0} role="main" label={\`Pull request \${pull.id}\`}>
            <div {...stylex.props(s.body)}>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.topMain)}>
                  <Heading level={2} xstyle={s.title}>
                    {pull.title}
                  </Heading>
                  <div {...stylex.props(s.byline)}>
                    <Face id={pull.author} size={20} />
                    <span>
                      {PEOPLE[pull.author].name} opened #{pull.id} {pull.opened}
                    </span>
                    <span {...stylex.props(s.branch)}>
                      {pull.branch} → {pulls.some(item => item.branch === pull.base) ? pull.base : 'main'}
                    </span>
                  </div>
                </div>
                <div {...stylex.props(s.actions)}>{verdictControls}</div>
              </div>
              <p {...stylex.props(s.summary)}>{pull.summary}</p>
              {verdict === 'changes' && requests[pull.id] && (
                <p {...stylex.props(s.request)}>
                  <span {...stylex.props(s.strong)}>You asked:</span> {requests[pull.id]}
                </p>
              )}
              <div {...stylex.props(s.checks)} role="group" aria-label="Checks">
                {checks[pull.id].map(check => (
                  <button
                    key={check.name}
                    type="button"
                    aria-expanded={openCheck === check.name}
                    onClick={() => setOpenCheck(openCheck === check.name ? null : check.name)}
                    {...stylex.props(s.check, openCheck === check.name && s.checkOn)}>
                    <CheckGlyph state={check.state} />
                    {check.name}
                    <span {...stylex.props(s.checkNote)}>{check.note}</span>
                  </button>
                ))}
              </div>
              {shownCheck && (
                <div {...stylex.props(s.log)}>
                  <div>
                    {shownCheck.log.map((text, i) => (
                      <div key={i}>{text}</div>
                    ))}
                  </div>
                  {(shownCheck.state === 'pass' || shownCheck.state === 'fail') && (
                    <Button size="sm" variant="secondary" label="Run again" icon={<Icon icon={RotateCwIcon} size="sm" />} onClick={() => rerun(shownCheck.name)} />
                  )}
                </div>
              )}

              <div {...stylex.props(s.filesBar)}>
                <span {...stylex.props(s.strong)}>
                  {seenCount} of {pull.files.length} {pull.files.length === 1 ? 'file' : 'files'} viewed
                </span>
                <span {...stylex.props(s.steps)} aria-hidden="true">
                  {pull.files.map(file => (
                    <span key={file.path} {...stylex.props(s.step, seen.includes(\`\${pull.id}:\${file.path}\`) && s.stepDone)} />
                  ))}
                </span>
                {!isNarrow && (
                  <span {...stylex.props(s.push)}>
                    <SegmentedControl label="Diff layout" size="sm" value={mode} onChange={value => setMode(value as DiffMode)}>
                      <SegmentedControlItem value="split" label="Split" />
                      <SegmentedControlItem value="unified" label="Unified" />
                    </SegmentedControl>
                  </span>
                )}
              </div>
              {pull.files.map(file => {
                const key = \`\${pull.id}:\${file.path}\`;
                return (
                  <FileDiff
                    key={key}
                    pull={pull}
                    file={file}
                    mode={activeMode}
                    isSeen={seen.includes(key)}
                    threads={threads.filter(item => item.pull === pull.id && item.path === file.path)}
                    onSeen={isSeen => setSeen(all => (isSeen ? [...all, key] : all.filter(item => item !== key)))}
                    onComment={(line, text) =>
                      setThreads(all => [
                        ...all,
                        {id: \`new-\${all.length}\`, pull: pull.id, path: file.path, line, isResolved: false, messages: [{who: 'me', at: 'just now', text}]},
                      ])
                    }
                    onReply={reply}
                    onResolve={id => setThreads(all => all.map(item => (item.id === id ? {...item, isResolved: !item.isResolved} : item)))}
                  />
                );
              })}
              {waiting.length === 0 && <EmptyState isCompact title="That was the last one" description="Nothing is waiting for your review." />}
            </div>
          </LayoutContent>
        }
        footer={
          isPhone ? (
            <LayoutFooter hasDivider>
              <div {...stylex.props(s.bar)}>{verdictControls}</div>
            </LayoutFooter>
          ) : undefined
        }
      />
      {isNarrow && (
        <Drawer isOpen={isQueueOpen} onOpenChange={setIsQueueOpen} side="start" width={328} padding={0} label="Reviews">
          <div {...stylex.props(s.drawer)}>{queue}</div>
        </Drawer>
      )}
      <Dialog isOpen={isAsking} onOpenChange={setIsAsking} purpose="form" width={480}>
        <DialogHeader title="Request changes" onOpenChange={setIsAsking} />
        <div {...stylex.props(s.dialogBody)}>
          <TextArea
            label={\`What should \${PEOPLE[pull.author].name.split(' ')[0]} change?\`}
            description={openThreads > 0 ? \`Your summary goes out with \${openThreads === 1 ? '1 open comment' : \`\${openThreads} open comments\`}.\` : undefined}
            rows={4}
            hasAutoFocus
            value={ask}
            onChange={setAsk}
          />
          <div {...stylex.props(s.composeEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAsking(false)} />
            <Button
              label="Request changes"
              variant="primary"
              isDisabled={ask.trim() === ''}
              onClick={() => {
                setRequests(all => ({...all, [pull.id]: ask.trim()}));
                setVerdict('changes');
                setIsAsking(false);
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};