var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Terminal Workspace: a shell whose commands really run against a small
 * project, next to the code they act on.
 *
 * Frame: LayoutHeader (mark, project, branch, command bar, split) |
 * LayoutContent: session tabs, scrollback as one block per command, prompt |
 * LayoutPanel end 592, resizable: file tabs, source or the live diff |
 * LayoutFooter: branch, changed files, last test run.
 *
 * Everything reads one project. The test run fails and marks the line at fault
 * in the source; fixing it there changes \`git status\`, reloads the dev server,
 * makes the next test run pass and turns the suggested command into a commit.
 *
 * Responsive contract:
 * - >=1000px: terminal and code side by side; the code can be hidden.
 * - <1000px: one pane at a time, switched from the header.
 * - Output wraps, so scrollback never scrolls sideways. Suggested commands
 *   scroll in their own row.
 *
 * Container policy: panes with hairlines. Failed commands get a tinted block.
 *
 * Color policy: tokens plus one mint for the shell. The terminal follows the
 * color scheme; its ANSI inks have a light and a dark value.
 *
 * Fixture policy: a fixed file tree and command table. Durations are part of
 * the fixtures, never measured.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CommandPalette} from '@astryxdesign/core/CommandPalette';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ResizeHandle, useResizable} from '@astryxdesign/core/Resizable';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {createStaticSource} from '@astryxdesign/core/Typeahead';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  Columns2Icon,
  CopyIcon,
  FileCodeIcon,
  GitBranchIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';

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

// ============= PROJECT =============

const BROKEN = '  return Math.min(BASE_MS * attempt, MAX_MS);';
const FIXED = '  return Math.min(BASE_MS * 2 ** (attempt - 1), MAX_MS);';
const FAULTY_LINE = 6;

const FILES: Record<string, string> = {
  'package.json': \`{
  "name": "orbit-console",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "lint": "eslint src"
  }
}\`,
  'src/api.ts': \`import {retry} from './retry';

export async function loadOrbits(signal?: AbortSignal) {
  return retry(async () => {
    const response = await fetch('/api/orbits', {signal});
    if (!response.ok) throw new Error(response.statusText);
    return response.json();
  });
}\`,
  'src/retry.ts': \`const BASE_MS = 500;
const MAX_MS = 30_000;

/** How long to wait before the next try. */
export function waitFor(attempt: number): number {
\${BROKEN}
}

export async function retry<T>(run: () => Promise<T>, tries = 5) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= tries) throw error;
      await sleep(waitFor(attempt));
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(done => setTimeout(done, ms));
}\`,
  'test/retry.test.ts': \`import {describe, expect, it} from 'vitest';
import {retry, waitFor} from '../src/retry';

describe('waitFor', () => {
  it('starts at half a second', () => {
    expect(waitFor(1)).toBe(500);
  });

  it('doubles after every try', () => {
    expect(waitFor(3)).toBe(2000);
  });

  it('never waits longer than 30 seconds', () => {
    expect(waitFor(100)).toBe(30_000);
  });
});\`,
};

interface World {
  isFixed: boolean;
  isCommitted: boolean;
  isPushed: boolean;
  message: string;
  tests: 'unknown' | 'failed' | 'passed';
}

const FIRST_WORLD: World = {isFixed: false, isCommitted: false, isPushed: false, message: '', tests: 'failed'};

function readFile(path: string, world: World): string | undefined {
  const file = FILES[path];
  return path === 'src/retry.ts' && world.isFixed ? file.replace(BROKEN, FIXED) : file;
}

function isDirty(world: World): boolean {
  return world.isFixed && !world.isCommitted;
}

// ============= SHELL =============

type Ink = Tone | 'dim' | 'good' | 'bad' | 'warn' | 'info' | 'strong';
type Span = [ink: Ink, text: string];
type Line = Span[];

/** Reads one line of output where {good|text} colors a stretch. */
function line(source: string): Line {
  return source
    .split(/(\\{\\w+\\|[^}]*\\})/)
    .filter(part => part !== '')
    .map((part): Span => {
      const match = /^\\{(\\w+)\\|([^}]*)\\}$/.exec(part);
      return match ? [match[1] as Ink, match[2]] : ['plain', part];
    });
}

function lines(source: string): Line[] {
  return source.split('\\n').map(line);
}

function sourceLines(path: string, code: string): Line[] {
  if (!/\\.(ts|json)$/.test(path)) return lines(code);
  const result: Line[] = [[]];
  for (const [tone, text] of tokenize(code)) {
    text.split('\\n').forEach((part, i) => {
      if (i > 0) result.push([]);
      if (part !== '') result.at(-1)!.push([tone, part]);
    });
  }
  return result;
}

const DIFF = lines(\`{strong|src/retry.ts}
{info|@@ -5,3 +5,3 @@}
 export function waitFor(attempt: number): number {
{bad|-\${BROKEN}}
{good|+\${FIXED}}
 }\`);

const DEV_LOG = lines(\`
  {good|VITE v8.3.5}  ready in 412 ms

  ➜  Local:   {info|http://localhost:5173/}
  ➜  Network: {dim|use --host to expose}

{dim|10:41:07} GET /             {good|200}  4 ms
{dim|10:41:07} GET /src/main.tsx {good|200}  11 ms
{dim|10:41:09} GET /api/orbits   {bad|503}  38 ms
{dim|10:41:10} GET /api/orbits   {good|200}  42 ms\`);

interface Result {
  lines: Line[];
  exit: number;
  ms: number;
  world?: Partial<World>;
  /** Side effects on the workspace itself. */
  effect?: 'clear' | 'dev' | {open: string};
}

function say(text: string, exit = 0, ms = 6): Result {
  return {lines: text === '' ? [] : lines(text), exit, ms};
}

const COMMANDS: [name: string, what: string][] = [
  ['pnpm test', 'Run the tests'],
  ['pnpm build', 'Build for production'],
  ['pnpm dev', 'Start the dev server'],
  ['pnpm lint', 'Check the code style'],
  ['git status', 'See what changed'],
  ['git diff', 'See the change itself'],
  ['git commit -am "Double the wait"', 'Commit the change'],
  ['git push', 'Push the branch'],
  ['git log --oneline', 'Read the history'],
  ['cat src/retry.ts', 'Print a file'],
  ['rg waitFor', 'Search the code'],
  ['ls', 'List files'],
  ['history', 'Commands you ran'],
  ['clear', 'Clear the screen'],
];

function runTests(world: World): Result {
  const head = \`{info| RUN } v4.1.0

{good| ✓} test/api.test.ts {dim|(14 tests)} 212 ms
{good| ✓} test/session.test.ts {dim|(9 tests)} 148 ms\`;
  if (world.isFixed) {
    return {
      lines: lines(\`\${head}
{good| ✓} test/retry.test.ts {dim|(3 tests)} 12 ms

{strong|Tests}  {good|26 passed}\`),
      exit: 0,
      ms: 1840,
      world: {tests: 'passed'},
    };
  }
  return {
    lines: lines(\`\${head}
{bad| ✗ test/retry.test.ts} {dim|(3 tests)} 31 ms
   {bad|waitFor > doubles after every try}
   expected {good|2000}, received {bad|1500}
   {dim|at} test/retry.test.ts:10:24

{strong|Tests}  {bad|1 failed}, {good|25 passed}\`),
    exit: 1,
    ms: 1910,
    world: {tests: 'failed'},
  };
}

function gitLog(world: World): Line[] {
  const own = world.isCommitted ? [\`{warn|8c1f0ae} \${world.message}\`] : [];
  return [...own, '{warn|41d77b2} Retry failed requests', '{warn|e90a3c5} Load orbits from the API', '{warn|07b6d18} First commit'].map(line);
}

function git(args: string[], world: World): Result {
  const [action, ...rest] = args;
  switch (action) {
    case 'status':
      return isDirty(world)
        ? say(\`On branch {strong|retry-backoff}\\n\\nChanged, not committed:\\n  {bad|modified: src/retry.ts}\`, 0, 14)
        : say(
            world.isCommitted && !world.isPushed
              ? 'On branch {strong|retry-backoff}\\nAhead of origin by 1 commit. Nothing to commit.'
              : 'On branch {strong|retry-backoff}\\nNothing to commit.',
            0,
            12,
          );
    case 'diff':
      return isDirty(world) ? {lines: DIFF, exit: 0, ms: 11} : say('{dim|No changes}', 0, 9);
    case 'log':
      return {lines: gitLog(world), exit: 0, ms: 9};
    case 'branch':
      return say('  main\\n{good|* retry-backoff}', 0, 7);
    case 'add':
      return say('');
    case 'commit': {
      if (!isDirty(world)) return say('Nothing to commit.', 1, 10);
      const quoted = /["'](.+?)["']/.exec(rest.join(' '));
      const message = quoted?.[1] ?? '';
      if (message === '') return say('{bad|error:} add a message with -m "…"', 1, 8);
      return {
        lines: lines(\`[retry-backoff {warn|8c1f0ae}] \${message}\\n 1 file changed, {good|1 line added}, {bad|1 line removed}\`),
        exit: 0,
        ms: 63,
        world: {isCommitted: true, message},
      };
    }
    case 'push':
      return world.isCommitted && !world.isPushed
        ? {
            lines: lines(\`To github.com:orbit/console.git\\n   41d77b2..{warn|8c1f0ae}  retry-backoff → retry-backoff\`),
            exit: 0,
            ms: 1320,
            world: {isPushed: true},
          }
        : say('Everything is up to date.', 0, 840);
    default:
      return say(\`{bad|git:} '\${action ?? ''}' is not one of the git commands here\`, 1);
  }
}

function pnpm(args: string[], world: World): Result {
  const name = args[0] === 'run' ? args[1] : args[0];
  switch (name) {
    case 'test':
      return runTests(world);
    case 'build':
      return say('{info|vite} building for production\\n{dim|dist/index.html}        0.42 kB\\n{dim|dist/assets/index.js}   148.20 kB\\n{good|✓} built in 1.31 s', 0, 1690);
    case 'lint':
      return say('{good|✓} No problems in 2 files', 0, 940);
    case 'dev':
      return {lines: lines('{dim|Running in the dev server tab}'), exit: 0, ms: 30, effect: 'dev'};
    default:
      return say(\`{bad|ERR_PNPM_NO_SCRIPT} Missing script: \${name ?? ''}\`, 1, 310);
  }
}

function execute(command: string, world: World, past: string[]): Result {
  const [program, ...args] = command.trim().split(/\\s+/);
  const path = (args[0] ?? '').replace(/^\\.\\//, '').replace(/\\/$/, '');
  switch (program) {
    case 'git':
      return git(args, world);
    case 'pnpm':
    case 'npm':
      return pnpm(args, world);
    case 'ls': {
      const prefix = path === '' || path === '.' ? '' : \`\${path}/\`;
      const names = [...new Set(Object.keys(FILES).filter(file => file.startsWith(prefix)).map(file => file.slice(prefix.length).replace(/\\/.*/, '/')))];
      return names.length > 0 ? say(names.map(name => (name.endsWith('/') ? \`{info|\${name}}\` : name)).join('\\n')) : say(\`{bad|ls:} \${path}: No such file or directory\`, 1);
    }
    case 'cat': {
      const code = readFile(path, world);
      return code === undefined ? say(\`{bad|cat:} \${path}: No such file or directory\`, 1) : {lines: sourceLines(path, code), exit: 0, ms: 5};
    }
    case 'open':
      return FILES[path] ? {lines: [], exit: 0, ms: 5, effect: {open: path}} : say(\`{bad|open:} \${path}: No such file\`, 1);
    case 'rg':
    case 'grep': {
      const needle = (args.find(arg => !arg.startsWith('-')) ?? '').replace(/["']/g, '');
      if (needle === '') return say('{bad|rg:} what should I look for?', 2);
      const found = Object.keys(FILES).flatMap((file): Line[] => {
        const hits = readFile(file, world)!.split('\\n').flatMap((text, i): Line[] => {
          const at = text.indexOf(needle);
          if (at < 0) return [];
          return [[['dim', \`\${String(i + 1).padStart(3)}: \`], ['plain', text.slice(0, at)], ['bad', needle], ['plain', text.slice(at + needle.length)]]];
        });
        return hits.length > 0 ? [[['info', file]], ...hits] : [];
      });
      return {lines: found, exit: found.length > 0 ? 0 : 1, ms: 18};
    }
    case 'pwd':
      return say('/home/mira/orbit-console');
    case 'whoami':
      return say('mira');
    case 'echo':
      return say(args.join(' ').replace(/["']/g, ''));
    case 'history':
      return say(past.map((item, i) => \`{dim|\${String(i + 1).padStart(3)}}  \${item}\`).join('\\n'));
    case 'help':
      return say(COMMANDS.map(([name, what]) => \`\${name.padEnd(36)}{dim|\${what}}\`).join('\\n'));
    case 'clear':
      return {lines: [], exit: 0, ms: 0, effect: 'clear'};
    default:
      return say(\`{bad|zsh:} command not found: \${program}\\n{dim|Try} help\`, 127, 4);
  }
}

/** What you would most likely type next. */
function suggestionsFor(world: World): string[] {
  if (!world.isFixed) return ['pnpm test', 'cat src/retry.ts', 'git status', 'ls'];
  if (world.tests !== 'passed') return ['pnpm test', 'git diff', 'git status'];
  if (!world.isCommitted) return ['git commit -am "Double the wait"', 'git diff', 'pnpm lint'];
  if (!world.isPushed) return ['git push', 'git log --oneline', 'pnpm build'];
  return ['git log --oneline', 'pnpm build', 'pnpm dev'];
}

function formatMs(ms: number): string {
  return ms < 1000 ? \`\${ms} ms\` : \`\${(ms / 1000).toFixed(1)} s\`;
}

// ============= SESSIONS =============

interface Block {
  id: number;
  command: string;
  lines: Line[];
  /** Lines printed so far. The block is running until all of them are. */
  shown: number;
  exit: number;
  ms: number;
}

interface Session {
  id: string;
  name: string;
  isServer: boolean;
  isStopped: boolean;
  hasNews: boolean;
  blocks: Block[];
}

function finished(id: number, command: string, result: Result): Block {
  return {id, command, lines: result.lines, shown: result.lines.length, exit: result.exit, ms: result.ms};
}

const FIRST_SESSIONS: Session[] = [
  {
    id: 'shell-1',
    name: 'zsh',
    isServer: false,
    isStopped: false,
    hasNews: false,
    blocks: [
      finished(1, 'git log --oneline', {lines: gitLog(FIRST_WORLD), exit: 0, ms: 9}),
      finished(4, 'rg waitFor', execute('rg waitFor', FIRST_WORLD, [])),
      finished(2, 'pnpm test', runTests(FIRST_WORLD)),
    ],
  },
  {
    id: 'dev',
    name: 'Dev server',
    isServer: true,
    isStopped: false,
    hasNews: false,
    blocks: [{id: 3, command: 'pnpm dev', lines: DEV_LOG, shown: DEV_LOG.length, exit: 0, ms: 0}],
  },
];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B7A62, #6FE3C1)',
  '--color-text-accent': 'light-dark(#0B7A62, #6FE3C1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281F)',
  '--color-accent-muted': 'light-dark(rgba(11, 122, 98, 0.09), rgba(111, 227, 193, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #101514)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101514)',
  '--color-text-secondary': 'light-dark(#55635F, #9DABA7)',
  '--tw-term': 'light-dark(#F8FAF9, #0B0F0E)',
  '--tw-bad-block': 'light-dark(#FDF0EF, #221413)',
  '--tw-good': 'light-dark(#18763F, #7FD99A)',
  '--tw-bad': 'light-dark(#C22B22, #FF8F85)',
  '--tw-warn': 'light-dark(#8D5B00, #F0C063)',
  '--tw-info': 'light-dark(#1A63B8, #85BEFF)',
  '--tw-find': 'light-dark(#FFE28A, #6B5208)',
  '--tw-find-on': 'light-dark(#FFB43B, #C98A00)',
  '--sx-comment': 'light-dark(#5F6F6A, #8B9A95)',
  '--sx-string': 'light-dark(#1B6E3C, #93D9A6)',
  '--sx-number': 'light-dark(#A14408, #FFB784)',
  '--sx-keyword': 'light-dark(#8327A8, #D3A4FF)',
  '--sx-type': 'light-dark(#086A78, #76D4DE)',
  '--sx-call': 'light-dark(#1A58B4, #8FBAFF)',
  '--sx-prop': 'light-dark(#33413D, #C7D3CF)',
  '--sx-punct': 'light-dark(#55635F, #9DABA7)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const TOUCH = '@media (pointer: coarse)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const blink = stylex.keyframes({'0%, 45%': {opacity: 1}, '55%, 100%': {opacity: 0.35}});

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
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  branch: {display: {default: 'inline-flex', [NARROW]: 'none'}, alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--color-text-secondary)'},
  push: {marginInlineStart: 'auto'},
  finder: {display: 'inline-flex', alignItems: 'center', gap: 28},

  // ---- tabs ----
  pane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  term: {backgroundColor: 'var(--tw-term)'},
  strip: {
    display: 'flex',
    alignItems: 'stretch',
    flexShrink: 0,
    height: 40,
    paddingInlineStart: 8,
    paddingInlineEnd: 8,
    gap: 2,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
  },
  tabs: {display: 'flex', gap: 2, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none'},
  tab: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
    height: 39,
    paddingInline: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', [HOVER]: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  tabOn: {
    color: 'var(--color-text-primary)',
    fontWeight: 600,
    boxShadow: 'inset 0 -2px 0 var(--color-accent)',
  },
  stripEnd: {display: 'flex', alignItems: 'center', gap: 2, marginInlineStart: 'auto'},
  stripAdd: {display: 'flex', alignItems: 'center'},
  dot: {width: 7, height: 7, borderRadius: '50%', flexShrink: 0},
  dotLive: {backgroundColor: 'var(--tw-good)'},
  dotOff: {backgroundColor: 'var(--color-border-emphasized)'},
  dotNews: {backgroundColor: 'var(--tw-warn)'},

  // ---- scrollback ----
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBlock: 12, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  block: {
    position: 'relative',
    paddingBlock: 10,
    paddingInline: {default: 20, [PHONE]: 16},
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
  },
  blockBad: {backgroundColor: 'var(--tw-bad-block)', boxShadow: 'inset 3px 0 0 var(--tw-bad)'},
  blockTop: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 28},
  arrow: {color: 'var(--color-accent)', fontWeight: 700},
  command: {flexGrow: 1, minWidth: 0, margin: 0, fontFamily: 'var(--font-family-code)', fontSize: 14, lineHeight: '21px', letterSpacing: 'normal', fontWeight: 700, overflowWrap: 'anywhere'},
  blockNote: {fontSize: 12, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  blockNoteBad: {color: 'var(--tw-bad)'},
  tools: {display: 'flex', gap: 0, opacity: {default: 1, [HOVER]: {default: 0, ':focus-within': 1}}, transitionProperty: 'opacity', transitionDuration: '0.12s'},
  toolsOn: {opacity: 1},
  out: {marginBlockStart: 2, paddingInlineStart: {default: 20, [PHONE]: 0}, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  running: {animationName: blink, animationDuration: '1.2s', animationIterationCount: {default: 'infinite', [CALM]: 1}},
  nothing: {paddingBlock: 40, paddingInline: 20, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  findBar: {display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, paddingBlock: 6, paddingInline: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  findInput: {flexGrow: 1, maxWidth: 280, minWidth: 0},
  findCount: {fontSize: 13, color: 'var(--color-text-secondary)', minWidth: 58, whiteSpace: 'nowrap'},
  found: {backgroundColor: 'var(--tw-find)', borderRadius: 2},
  foundOn: {backgroundColor: 'var(--tw-find-on)'},

  // ---- prompt ----
  prompt: {
    flexShrink: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
    paddingBlockStart: 10,
    paddingBlockEnd: 12,
  },
  chips: {display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 2},
  chip: {
    flexShrink: 0,
    height: 28,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 14,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  chipFirst: {borderColor: 'transparent', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-text-accent)'},
  entry: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 6, paddingInline: {default: 20, [PHONE]: 16}, fontFamily: 'var(--font-family-code)', fontSize: {default: 14, [TOUCH]: 16}, lineHeight: '24px'},
  entryBox: {position: 'relative', flexGrow: 1, minWidth: 0, overflow: 'hidden'},
  ghost: {position: 'absolute', inset: 0, paddingBlock: 4, whiteSpace: 'pre', color: 'var(--color-text-secondary)', pointerEvents: 'none'},
  ghostHidden: {visibility: 'hidden'},
  input: {
    position: 'relative',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 4,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    caretColor: 'var(--color-accent)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: '24px',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  stopped: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingInline: 20, fontSize: 14},

  // ---- code ----
  code: {flexGrow: 1, minHeight: 0, overflow: 'auto', paddingBlock: 12, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '21px', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  codeRow: {display: 'flex', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  codeBad: {backgroundColor: 'var(--tw-bad-block)'},
  codeNew: {backgroundColor: 'var(--color-accent-muted)'},
  codeNo: {width: 48, flexShrink: 0, boxSizing: 'border-box', paddingInlineEnd: 16, textAlign: 'end', color: 'var(--color-text-secondary)', userSelect: 'none'},
  codeText: {flexGrow: 1, minWidth: 0, paddingInlineEnd: 16},
  lens: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 6,
    paddingInlineStart: 48,
    paddingInlineEnd: 16,
    paddingBlock: 6,
    backgroundColor: 'var(--tw-bad-block)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  lensText: {color: 'var(--tw-bad)', fontWeight: 600},

  // ---- footer ----
  footer: {display: 'flex', alignItems: 'center', gap: 18, paddingInline: {default: 12, [PHONE]: 8}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  footerItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  footerWide: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  good: {color: 'var(--tw-good)'},
  bad: {color: 'var(--tw-bad)'},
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
  plain: {color: 'inherit'},
  dim: {color: 'var(--color-text-secondary)'},
  good: {color: 'var(--tw-good)'},
  bad: {color: 'var(--tw-bad)'},
  warn: {color: 'var(--tw-warn)'},
  info: {color: 'var(--tw-info)'},
  strong: {fontWeight: 700},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 9.500 5 4.500-5 4.500" />
        <path d="M15.500 19H20" opacity="0.65" />
      </g>
    </svg>
  );
}

interface FoundRange {
  from: number;
  to: number;
  isCurrent: boolean;
}

function LineText({spans, found = []}: {spans: Line; found?: FoundRange[]}) {
  let at = 0;
  const parts: ReactNode[] = [];
  for (const [kind, text] of spans) {
    const start = at;
    at += text.length;
    const cuts = [start, ...found.flatMap(({from, to}) => [from, to]).filter(cut => cut > start && cut < at), at];
    for (let i = 0; i < cuts.length - 1; i++) {
      const hit = found.find(({from, to}) => cuts[i] >= from && cuts[i] < to);
      parts.push(
        <span key={cuts[i]} data-current={hit?.isCurrent || undefined} {...stylex.props(ink[kind], hit !== undefined && s.found, hit?.isCurrent === true && s.foundOn)}>
          {text.slice(cuts[i] - start, cuts[i + 1] - start)}
        </span>,
      );
    }
  }
  return parts.length > 0 ? parts : ' ';
}

function textOf(spans: Line): string {
  return spans.map(([, text]) => text).join('');
}

interface CommandBlockProps {
  block: Block;
  isServer: boolean;
  isStopped: boolean;
  foundIn: (line: number) => FoundRange[];
  onRepeat: () => void;
}

function CommandBlock({block, isServer, isStopped, foundIn, onRepeat}: CommandBlockProps) {
  const {copy, isCopied} = useClipboard();
  const [isOver, setIsOver] = useState(false);
  const isRunning = block.shown < block.lines.length;
  const isBad = !isRunning && block.exit !== 0;
  const note = isRunning ? 'running' : isServer ? (isStopped ? 'stopped' : 'running') : isBad ? \`exit \${block.exit} after \${formatMs(block.ms)}\` : formatMs(block.ms);
  return (
    <section
      aria-label={block.command}
      onPointerEnter={() => setIsOver(true)}
      onPointerLeave={() => setIsOver(false)}
      {...stylex.props(s.block, isBad && s.blockBad)}>
      <div {...stylex.props(s.blockTop)}>
        <span {...stylex.props(s.arrow)} aria-hidden="true">
          ❯
        </span>
        <h3 {...stylex.props(s.command)}>{block.command}</h3>
        {!isRunning && (
          <span {...stylex.props(s.tools, isOver && s.toolsOn)}>
            <IconButton
              size="sm"
              variant="ghost"
              label={isCopied ? 'Copied' : 'Copy the output'}
              icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
              onClick={() => void copy(block.lines.map(textOf).join('\\n'))}
            />
            {!isServer && <IconButton size="sm" variant="ghost" label="Run it again" icon={<Icon icon={RotateCwIcon} size="sm" />} onClick={onRepeat} />}
          </span>
        )}
        <span {...stylex.props(s.blockNote, isBad && s.blockNoteBad, isRunning && s.running)}>{note}</span>
      </div>
      {block.shown > 0 && (
        <div {...stylex.props(s.out)}>
          {block.lines.slice(0, block.shown).map((spans, i) => (
            <div key={i}>
              <LineText spans={spans} found={foundIn(i)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

interface PromptProps {
  suggestions: string[];
  past: string[];
  isBusy: boolean;
  onRun: (command: string) => void;
  onStop: () => void;
}

function Prompt({suggestions, past, isBusy, onRun, onStop}: PromptProps) {
  const [text, setText] = useState('');
  const [back, setBack] = useState(0);
  const known = [...suggestions, ...[...past].reverse(), ...COMMANDS.map(([name]) => name)];
  const rest = text === '' ? '' : (known.find(item => item.startsWith(text) && item !== text)?.slice(text.length) ?? '');

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const isAtEnd = event.currentTarget.selectionStart === text.length;
    if (event.key === 'Enter' && text.trim() !== '' && !isBusy) {
      onRun(text.trim());
      setText('');
      setBack(0);
    } else if ((event.key === 'Tab' || (event.key === 'ArrowRight' && isAtEnd)) && rest !== '') {
      event.preventDefault();
      setText(text + rest);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = Math.min(Math.max(back + (event.key === 'ArrowUp' ? 1 : -1), 0), past.length);
      setBack(next);
      setText(next === 0 ? '' : past[past.length - next]);
    } else if (event.key === 'c' && event.ctrlKey) {
      if (isBusy) onStop();
      else setText('');
    }
  };

  return (
    <div {...stylex.props(s.prompt)}>
      <div {...stylex.props(s.chips)} role="group" aria-label="Suggested commands">
        {suggestions.map((command, i) => (
          <button key={command} type="button" disabled={isBusy} onClick={() => onRun(command)} {...stylex.props(s.chip, i === 0 && s.chipFirst)}>
            {command}
          </button>
        ))}
      </div>
      <div {...stylex.props(s.entry)}>
        <span {...stylex.props(s.arrow)} aria-hidden="true">
          ❯
        </span>
        <div {...stylex.props(s.entryBox)}>
          <span {...stylex.props(s.ghost)} aria-hidden="true">
            <span {...stylex.props(s.ghostHidden)}>{text}</span>
            {rest}
          </span>
          <input
            aria-label="Command"
            placeholder="Type a command, or help"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={text}
            onChange={event => setText(event.target.value)}
            onKeyDown={onKeyDown}
            {...stylex.props(s.input)}
          />
        </div>
        {isBusy && <IconButton size="sm" variant="ghost" label="Stop" icon={<Icon icon={SquareIcon} size="sm" />} onClick={onStop} />}
      </div>
    </div>
  );
}

interface CodePaneProps {
  world: World;
  file: string;
  onFile: (file: string) => void;
  onFix: () => void;
}

const CHANGES = 'Changes';
const OPEN_FILES = ['src/retry.ts', 'test/retry.test.ts'];

function CodePane({world, file, onFile, onFix}: CodePaneProps) {
  const tabs = OPEN_FILES.includes(file) || file === CHANGES ? OPEN_FILES : [...OPEN_FILES, file];
  const isChanges = file === CHANGES;
  const rows = isChanges ? DIFF : sourceLines(file, readFile(file, world)!);
  const isFaulty = file === 'src/retry.ts' && !world.isFixed && world.tests === 'failed';
  return (
    <div {...stylex.props(s.pane)}>
      <div {...stylex.props(s.strip)}>
        <div {...stylex.props(s.tabs)} role="tablist" aria-label="Files">
          {[...tabs, CHANGES].map(name => (
            <button key={name} type="button" role="tab" aria-selected={name === file} title={name} onClick={() => onFile(name)} {...stylex.props(s.tab, name === file && s.tabOn)}>
              {name !== CHANGES && <Icon icon={FileCodeIcon} size="sm" color="secondary" />}
              {name.slice(name.lastIndexOf('/') + 1)}
              {name === 'src/retry.ts' && isDirty(world) && <span {...stylex.props(s.dot, s.dotNews)} role="img" aria-label="Changed" />}
              {name === CHANGES && isDirty(world) && <span>1</span>}
            </button>
          ))}
        </div>
      </div>
      {isChanges && !isDirty(world) ? (
        <p {...stylex.props(s.nothing)}>No changes since the last commit.</p>
      ) : (
        <div {...stylex.props(s.code)} tabIndex={0} role="tabpanel" aria-label={file}>
          {rows.map((spans, i) => {
            const isHere = file === 'src/retry.ts' && i + 1 === FAULTY_LINE;
            return (
              <div key={i}>
                <div {...stylex.props(s.codeRow, isHere && isFaulty && s.codeBad, isHere && isDirty(world) && s.codeNew)}>
                  <span {...stylex.props(s.codeNo)}>{isChanges ? '' : i + 1}</span>
                  <span {...stylex.props(s.codeText)}>
                    <LineText spans={spans} />
                  </span>
                </div>
                {isHere && isFaulty && (
                  <div {...stylex.props(s.lens)}>
                    <span {...stylex.props(s.lensText)}>The third try should wait 2000 ms, not 1500</span>
                    <Button size="sm" variant="secondary" label="Double it each time" onClick={onFix} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function CodingTerminalWorkspaceTemplate() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [world, setWorld] = useState(FIRST_WORLD);
  const [sessions, setSessions] = useState(FIRST_SESSIONS);
  const [sessionId, setSessionId] = useState('shell-1');
  const [past, setPast] = useState(['git log --oneline', 'rg waitFor', 'pnpm test']);
  const [file, setFile] = useState('src/retry.ts');
  const [isSplit, setIsSplit] = useState(true);
  const [narrowPane, setNarrowPane] = useState('terminal');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isFinding, setIsFinding] = useState(false);
  const [needle, setNeedle] = useState('');
  const [foundAt, setFoundAt] = useState(0);
  const nextId = useRef(10);
  const scroller = useRef<HTMLDivElement>(null);
  const codePanel = useResizable({defaultSize: 592, minSize: 380, maxSize: 760});

  const session = sessions.find(item => item.id === sessionId) ?? sessions[0];
  const running = session.blocks.find(block => block.shown < block.lines.length);

  const updateSession = (id: string, change: (item: Session) => Partial<Session>) =>
    setSessions(all => all.map(item => (item.id === id ? {...item, ...change(item)} : item)));

  // Prints running commands line by line.
  const isAnyRunning = sessions.some(item => item.blocks.some(block => block.shown < block.lines.length));
  useEffect(() => {
    if (!isAnyRunning) return;
    const timer = setInterval(() => {
      setSessions(all =>
        all.map(item => ({
          ...item,
          blocks: item.blocks.map(block => (block.shown < block.lines.length ? {...block, shown: block.shown + 1} : block)),
        })),
      );
    }, 55);
    return () => clearInterval(timer);
  }, [isAnyRunning]);

  const printed = session.blocks.reduce((total, block) => total + block.shown + 1, 0);
  useEffect(() => {
    if (!isFinding) scroller.current?.scrollTo({top: scroller.current.scrollHeight});
  }, [printed, sessionId, isFinding]);

  const showSession = (id: string) => {
    setSessionId(id);
    setNarrowPane('terminal');
    setFoundAt(0);
    updateSession(id, () => ({hasNews: false}));
  };

  const openFile = (path: string) => {
    setFile(path);
    setIsSplit(true);
    setNarrowPane('code');
  };

  const startServer = () => {
    updateSession('dev', item =>
      item.isStopped ? {isStopped: false, blocks: [...item.blocks, {id: nextId.current++, command: 'pnpm dev', lines: DEV_LOG.slice(0, 5), shown: 0, exit: 0, ms: 0}]} : {},
    );
    showSession('dev');
  };

  const run = (command: string) => {
    const target = session.isServer ? sessions[0].id : session.id;
    const result = execute(command, world, [...past, command]);
    setPast(all => [...all, command]);
    setNarrowPane('terminal');
    if (target !== session.id) showSession(target);
    if (result.effect === 'clear') {
      updateSession(target, () => ({blocks: []}));
      return;
    }
    const block: Block = {id: nextId.current++, command, lines: result.lines, shown: 0, exit: result.exit, ms: result.ms};
    updateSession(target, item => ({blocks: [...item.blocks, block]}));
    if (result.world) setWorld(all => ({...all, ...result.world}));
    if (result.effect === 'dev') startServer();
    else if (result.effect) openFile(result.effect.open);
  };

  const stop = () =>
    updateSession(session.id, item => ({
      blocks: item.blocks.map(block => (block.shown < block.lines.length ? {...block, lines: [...block.lines.slice(0, block.shown), line('{dim|^C}')], shown: block.shown + 1, exit: 130} : block)),
    }));

  const fix = () => {
    setWorld(all => ({...all, isFixed: true, tests: 'unknown'}));
    updateSession('dev', item => {
      if (item.isStopped) return {};
      const blocks = item.blocks.map((block, i) =>
        i === item.blocks.length - 1 ? {...block, lines: [...block.lines, line('{dim|10:52:36} {info|reload} src/retry.ts  {good|38 ms}')]} : block,
      );
      return {blocks, hasNews: sessionId !== 'dev'};
    });
  };

  const addSession = () => {
    const count = sessions.filter(item => !item.isServer).length + 1;
    const id = \`shell-\${nextId.current++}\`;
    setSessions(all => [...all, {id, name: \`zsh \${count}\`, isServer: false, isStopped: false, hasNews: false, blocks: []}]);
    showSession(id);
  };

  const closeSession = (id: string) => {
    setSessions(all => all.filter(item => item.id !== id));
    if (id === sessionId) showSession('shell-1');
  };

  // ---- find in scrollback ----
  const matches = useMemo(() => {
    const query = needle.toLowerCase();
    if (!isFinding || query === '') return [];
    return session.blocks.flatMap(block =>
      block.lines.flatMap((spans, row) => {
        const text = textOf(spans).toLowerCase();
        const hits: {block: number; row: number; from: number; to: number}[] = [];
        for (let at = text.indexOf(query); at >= 0; at = text.indexOf(query, at + query.length)) {
          hits.push({block: block.id, row, from: at, to: at + query.length});
        }
        return hits;
      }),
    );
  }, [session, needle, isFinding]);
  const current = matches.length === 0 ? -1 : Math.min(foundAt, matches.length - 1);
  useEffect(() => {
    if (current >= 0) scroller.current?.querySelector('[data-current]')?.scrollIntoView({block: 'nearest'});
  }, [current, needle]);
  const step = (by: number) => setFoundAt((current + by + matches.length) % Math.max(1, matches.length));

  useHotkeys([
    {keys: 'mod+k', allowInInputs: true, onPress: () => setIsPaletteOpen(true)},
    {keys: 'mod+f', allowInInputs: true, onPress: () => setIsFinding(true)},
  ]);

  const palette = useMemo(
    () =>
      createStaticSource([
        ...COMMANDS.map(([name, what]) => ({id: \`run:\${name}\`, label: \`\${what}: \${name}\`})),
        ...sessions.map(item => ({id: \`tab:\${item.id}\`, label: \`Go to \${item.name}\`})),
        ...Object.keys(FILES).map(path => ({id: \`file:\${path}\`, label: \`Open \${path}\`})),
        {id: 'new:', label: 'New terminal'},
        {id: 'find:', label: 'Find in the output'},
      ]),
    [sessions],
  );

  const pick = (value: string) => {
    const [kind, ...rest] = value.split(':');
    const target = rest.join(':');
    setIsPaletteOpen(false);
    if (kind === 'run') run(target);
    if (kind === 'tab') showSession(target);
    if (kind === 'file') openFile(target);
    if (kind === 'new') addSession();
    if (kind === 'find') setIsFinding(true);
  };

  const terminal = (
    <div {...stylex.props(s.pane, s.term)}>
      <div {...stylex.props(s.strip)}>
        <div {...stylex.props(s.tabs)} role="tablist" aria-label="Terminals">
          {sessions.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={item.id === session.id} onClick={() => showSession(item.id)} {...stylex.props(s.tab, item.id === session.id && s.tabOn)}>
              {item.isServer && <span {...stylex.props(s.dot, item.isStopped ? s.dotOff : item.hasNews ? s.dotNews : s.dotLive)} role="img" aria-label={item.isStopped ? 'Stopped' : item.hasNews ? 'New output' : 'Running'} />}
              {item.name}
            </button>
          ))}
        </div>
        <span {...stylex.props(s.stripAdd)}>
          <IconButton size="sm" variant="ghost" label="New terminal" icon={<Icon icon={PlusIcon} size="sm" />} onClick={addSession} />
        </span>
        <span {...stylex.props(s.stripEnd)}>
          <IconButton size="sm" variant="ghost" label="Find in the output" icon={<Icon icon={SearchIcon} size="sm" />} onClick={() => setIsFinding(!isFinding)} />
          {!session.isServer && session.id !== 'shell-1' && (
            <IconButton size="sm" variant="ghost" label={\`Close \${session.name}\`} icon={<Icon icon={XIcon} size="sm" />} onClick={() => closeSession(session.id)} />
          )}
        </span>
      </div>
      {isFinding && (
        <div {...stylex.props(s.findBar)} role="search">
          <div {...stylex.props(s.findInput)}>
            <TextInput
              label="Find in the output"
              isLabelHidden
              size="sm"
              placeholder="Find in the output"
              hasAutoFocus
              value={needle}
              onEnter={() => step(1)}
              onChange={value => {
                setNeedle(value);
                setFoundAt(0);
              }}
            />
          </div>
          <span {...stylex.props(s.findCount)} role="status">
            {needle === '' ? '' : matches.length === 0 ? 'No match' : \`\${current + 1} of \${matches.length}\`}
          </span>
          <IconButton size="sm" variant="ghost" label="Previous match" isDisabled={matches.length === 0} icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => step(-1)} />
          <IconButton size="sm" variant="ghost" label="Next match" isDisabled={matches.length === 0} icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => step(1)} />
          <IconButton size="sm" variant="ghost" label="Close find" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsFinding(false)} />
        </div>
      )}
      <div ref={scroller} {...stylex.props(s.scroll)} role="tabpanel" aria-label={session.name} tabIndex={0}>
        {session.blocks.map((block, i) => (
          <CommandBlock
            key={block.id}
            block={block}
            isServer={session.isServer}
            isStopped={session.isStopped || i < session.blocks.length - 1}
            foundIn={row => matches.flatMap((hit, n) => (hit.block === block.id && hit.row === row ? [{from: hit.from, to: hit.to, isCurrent: n === current}] : []))}
            onRepeat={() => run(block.command)}
          />
        ))}
        {session.blocks.length === 0 && <p {...stylex.props(s.nothing)}>Nothing here yet. Run something below.</p>}
      </div>
      {session.isServer ? (
        <div {...stylex.props(s.prompt)}>
          <div {...stylex.props(s.stopped)}>
            <span>{session.isStopped ? 'The dev server is stopped' : 'Serving localhost:5173'}</span>
            {session.isStopped ? (
              <Button label="Start" variant="primary" onClick={startServer} />
            ) : (
              <Button label="Stop" variant="secondary" icon={<Icon icon={SquareIcon} size="sm" />} onClick={() => updateSession('dev', () => ({isStopped: true}))} />
            )}
          </div>
        </div>
      ) : (
        <Prompt key={session.id} suggestions={suggestionsFor(world)} past={past} isBusy={running !== undefined} onRun={run} onStop={stop} />
      )}
    </div>
  );

  const code = <CodePane world={world} file={file} onFile={setFile} onFix={fix} />;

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
                  orbit-console
                </Heading>
              </div>
              <span {...stylex.props(s.branch)}>
                <Icon icon={GitBranchIcon} size="sm" color="secondary" />
                retry-backoff
              </span>
              <span {...stylex.props(s.push)} />
              {isPhone ? (
                <IconButton label="Run a command" variant="ghost" icon={<Icon icon={SearchIcon} size="sm" />} onClick={() => setIsPaletteOpen(true)} />
              ) : (
                <Button label="Run a command" variant="secondary" icon={<Icon icon={SearchIcon} size="sm" />} endContent={<Kbd keys="mod+k" />} onClick={() => setIsPaletteOpen(true)} />
              )}
              {isNarrow ? (
                <SegmentedControl label="Pane" value={narrowPane} onChange={setNarrowPane}>
                  <SegmentedControlItem value="terminal" label={isPhone ? 'Shell' : 'Terminal'} />
                  <SegmentedControlItem value="code" label="Code" />
                </SegmentedControl>
              ) : (
                <ToggleButton label="Show the code" isIconOnly isPressed={isSplit} onPressedChange={setIsSplit} icon={<Icon icon={Columns2Icon} size="sm" />} />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Terminal">
            {isNarrow && narrowPane === 'code' ? code : terminal}
          </LayoutContent>
        }
        end={
          !isNarrow && isSplit ? (
            <>
              <ResizeHandle hasDivider isReversed isAlwaysVisible={false} resizable={codePanel.props} label="Resize the code" />
              <LayoutPanel padding={0} isScrollable={false} resizable={codePanel.props} label="Code">
                {code}
              </LayoutPanel>
            </>
          ) : undefined
        }
        footer={
          <LayoutFooter hasDivider padding={2}>
            <div {...stylex.props(s.footer)} role="status">
              <span {...stylex.props(s.footerItem, s.footerWide)}>{world.isPushed ? 'Pushed to origin' : world.isCommitted ? '1 commit to push' : 'Up to date with origin'}</span>
              <span {...stylex.props(s.footerItem)}>{isDirty(world) ? '1 changed file' : 'No changes'}</span>
              {world.tests === 'unknown' ? (
                <span>Tests not run since the change</span>
              ) : (
                <span {...stylex.props(world.tests === 'passed' ? s.good : s.bad)}>{world.tests === 'passed' ? '26 tests pass' : '1 test fails'}</span>
              )}
            </div>
          </LayoutFooter>
        }
      />
      <CommandPalette isOpen={isPaletteOpen} onOpenChange={setIsPaletteOpen} searchSource={palette} onValueChange={pick} label="Run a command" />
    </div>
  );
}
`;export{e as default};