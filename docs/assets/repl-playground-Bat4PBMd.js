var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * REPL Playground: write JavaScript, TypeScript or SQL, run it, and keep
 * talking to it from the console.
 *
 * Frame: LayoutHeader (mark, snippet, copy, run) | LayoutPanel start 236:
 * snippets, plus the tables when the snippet is SQL | LayoutContent: the
 * editor | LayoutPanel end 540: console with filters, output, a prompt, and
 * how long the last runs took.
 *
 * The code really runs. JavaScript runs in a Web Worker that is stopped after
 * three seconds, so an endless loop cannot freeze the page. TypeScript has its
 * types removed first. SQL runs on a small engine over two fixed tables. The
 * prompt shares scope with the last run, and an error marks its line.
 *
 * Responsive contract:
 * - >=1180px: snippets, code and console side by side.
 * - 760-1179px: snippets move into a menu in the header.
 * - <760px: code and console take turns; running switches to the console.
 * - Code and tables scroll inside their own regions, never the page.
 *
 * Container policy: panes with hairlines. Tables are the only boxes.
 *
 * Color policy: tokens plus one amber for the product. Syntax and value inks
 * have a light and a dark value.
 *
 * Fixture policy: fixed snippets and tables. Durations are measured, because
 * they belong to the run and not to the fixture.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {CheckIcon, ChevronRightIcon, CopyIcon, PlayIcon, PlusIcon, SquareIcon, Trash2Icon, Undo2Icon} from 'lucide-react';

// ============= SNIPPETS =============

type Language = 'js' | 'ts' | 'sql';

const LANGUAGE_NAME: Record<Language, string> = {js: 'JavaScript', ts: 'TypeScript', sql: 'SQL'};

interface Snippet {
  id: string;
  name: string;
  language: Language;
  code: string;
}

const SNIPPETS: Snippet[] = [
  {
    id: 'cart',
    name: 'Price a cart',
    language: 'ts',
    code: \`interface Item {
  name: string;
  cents: number;
  count: number;
}

const cart: Item[] = [
  {name: 'Beans, 1 kg', cents: 2400, count: 2},
  {name: 'Paper filters', cents: 650, count: 3},
  {name: 'Grinder', cents: 12900, count: 1},
];

function money(cents: number): string {
  return '$' + (cents / 100).toFixed(2);
}

const lines = cart.map(({name, cents, count}) => ({
  name,
  count,
  total: money(cents * count),
}));
console.table(lines);

let sum = 0;
for (const item of cart) sum += item.cents * item.count;
const discount = sum > 15_000 ? 0.1 : 0;

console.log('Before discount', money(sum));
console.info({pay: money(sum * (1 - discount)), discount, cart});

if (cart.length < 4) {
  console.warn('Shipping is free from 4 items');
}\`,
  },
  {
    id: 'broken',
    name: 'Read a cut-off reply',
    language: 'ts',
    code: \`type Reply = {id: string; tokens: number};

// The connection dropped before the last brace arrived.
const chunks: string[] = ['{"id": "msg_41",', ' "tokens": 128'];

function parse(body: string): Reply {
  return JSON.parse(body) as Reply;
}

console.log('Received', chunks.join('').length, 'characters');
const reply = parse(chunks.join(''));
console.log(reply.id);\`,
  },
  {
    id: 'race',
    name: 'Race three servers',
    language: 'js',
    code: \`const wait = ms => new Promise(done => setTimeout(done, ms));

async function ask(server, ms) {
  await wait(ms);
  console.log(server, 'answered');
  return server;
}

const answers = [
  ask('Oregon', 180),
  ask('Dublin', 60),
  ask('Osaka', 120),
];

Promise.race(answers).then(first => {
  console.info('Using', first);
});

console.log('Asked', answers.length, 'servers');\`,
  },
  {
    id: 'group',
    name: 'Group by month',
    language: 'js',
    code: \`const visits = [
  {day: '2026-05-02', pages: 14},
  {day: '2026-05-19', pages: 9},
  {day: '2026-06-03', pages: 22},
  {day: '2026-06-21', pages: 17},
  {day: '2026-07-01', pages: 31},
];

const months = Map.groupBy(visits, visit => visit.day.slice(0, 7));

for (const [month, days] of months) {
  const pages = days.reduce((sum, day) => sum + day.pages, 0);
  console.log(month, pages);
}

console.log(months);\`,
  },
  {
    id: 'best',
    name: 'Best customers',
    language: 'sql',
    code: \`-- Who spent the most on orders we shipped?
SELECT
  customers.name,
  customers.city,
  count(*) AS orders,
  sum(total) AS spent
FROM orders
JOIN customers ON customers.id = orders.customer_id
WHERE status = 'shipped'
GROUP BY customers.id
ORDER BY spent DESC
LIMIT 5;\`,
  },
  {
    id: 'big',
    name: 'Large open orders',
    language: 'sql',
    code: \`SELECT id, placed_on, total
FROM orders
WHERE status <> 'shipped' AND total >= 80
ORDER BY placed_on;\`,
  },
];

const BLANK: Record<Language, string> = {
  js: "console.log('Hello');",
  ts: "const name: string = 'world';\\nconsole.log('Hello', name);",
  sql: 'SELECT * FROM customers;',
};

type Cell = string | number | null;
type Row = Record<string, Cell>;

const TABLES: Record<string, Row[]> = {
  customers: [
    {id: 1, name: 'Aster Coffee', city: 'Portland'},
    {id: 2, name: 'Blue Door', city: 'Oakland'},
    {id: 3, name: 'Corner Table', city: 'Seattle'},
    {id: 4, name: 'Daybreak', city: 'Portland'},
    {id: 5, name: 'Elm & Oak', city: 'Boise'},
  ],
  orders: (
    [
      [101, 1, 96.5, 'shipped', '2026-06-02'],
      [102, 3, 42, 'shipped', '2026-06-03'],
      [103, 2, 180, 'shipped', '2026-06-05'],
      [104, 1, 64.25, 'shipped', '2026-06-09'],
      [105, 4, 212, 'packing', '2026-06-11'],
      [106, 5, 38, 'shipped', '2026-06-12'],
      [107, 2, 74.5, 'shipped', '2026-06-15'],
      [108, 3, 129, 'shipped', '2026-06-18'],
      [109, 1, 88, 'packing', '2026-06-20'],
      [110, 4, 51.75, 'shipped', '2026-06-21'],
      [111, 5, 140, 'returned', '2026-06-24'],
      [112, 3, 23, 'packing', '2026-06-26'],
    ] as const
  ).map(([id, customer_id, total, status, placed_on]) => ({id, customer_id, total, status, placed_on})),
};

// ============= VALUES =============

/** A value that crossed over from the worker, ready to draw. */
interface Value {
  kind: 'string' | 'number' | 'boolean' | 'empty' | 'function' | 'symbol' | 'object' | 'array' | 'error';
  text: string;
  /** Members of objects, arrays, maps and sets. */
  items?: [name: string, value: Value][];
  /** Members that were left out because there are too many. */
  more?: number;
}

type Level = 'log' | 'info' | 'warn' | 'error' | 'table' | 'input' | 'result';

interface Entry {
  id: number;
  level: Level;
  values: Value[];
  /** Milliseconds since the run started. */
  at: number;
  line?: number;
}

function valueOfCell(cell: Cell): Value {
  if (cell === null) return {kind: 'empty', text: 'null'};
  return typeof cell === 'number' ? {kind: 'number', text: String(cell)} : {kind: 'string', text: cell};
}

function plain(text: string): Value {
  return {kind: 'string', text};
}

// ============= JAVASCRIPT =============

type WorkerMessage =
  | {type: 'entry'; level: Level; values: Value[]; at: number; line?: number}
  | {type: 'done'; ms: number};

/**
 * Runs inside the worker. Scripts are loaded with importScripts, so their
 * top-level names stay in scope for the prompt.
 */
const WORKER = \`
const later = setTimeout;
const drop = clearTimeout;
const waiting = new Set();
let started = 0;
let epoch = 0;
self.setTimeout = (run, ms, ...rest) => {
  const id = later(() => { waiting.delete(id); try { run(...rest); } catch (error) { fail(error); } settle(); }, ms);
  waiting.add(id);
  return id;
};
self.clearTimeout = id => { waiting.delete(id); drop(id); settle(); };
const now = () => performance.now() - started;
const settle = () => {
  const mine = epoch;
  const ms = now();
  later(() => { if (mine === epoch && waiting.size === 0) { epoch++; postMessage({type: 'done', ms}); } }, 0);
};
const show = (value, depth = 0, seen = []) => {
  if (value === null || value === undefined) return {kind: 'empty', text: String(value)};
  const type = typeof value;
  if (type === 'string') return {kind: 'string', text: value};
  if (type === 'number' || type === 'bigint') return {kind: 'number', text: Object.is(value, -0) ? '-0' : String(value) + (type === 'bigint' ? 'n' : '')};
  if (type === 'boolean') return {kind: 'boolean', text: String(value)};
  if (type === 'symbol') return {kind: 'symbol', text: String(value)};
  if (type === 'function') return {kind: 'function', text: (value.name || 'anonymous') + '()'};
  if (value instanceof Error) return {kind: 'error', text: value.name + ': ' + value.message};
  if (value instanceof Date) return {kind: 'string', text: isNaN(value) ? 'Invalid Date' : value.toISOString()};
  if (value instanceof RegExp) return {kind: 'symbol', text: String(value)};
  if (seen.includes(value)) return {kind: 'symbol', text: 'itself'};
  const isList = Array.isArray(value) || ArrayBuffer.isView(value);
  const name = value.constructor?.name ?? 'Object';
  let members;
  if (isList) members = Array.from(value, (item, i) => [String(i), item]);
  else if (value instanceof Map) members = [...value].map(([key, item]) => [typeof key === 'string' ? key : show(key, 9).text, item]);
  else if (value instanceof Set) members = [...value].map((item, i) => [String(i), item]);
  else members = Object.entries(value);
  const text = isList ? (name === 'Array' ? '' : name + ' ') + '(' + members.length + ')' : value instanceof Map || value instanceof Set ? name + '(' + members.length + ')' : name === 'Object' ? '' : name;
  if (depth > 5) return {kind: 'symbol', text: text || 'Object'};
  const items = members.slice(0, 100).map(([key, item]) => [key, show(item, depth + 1, [...seen, value])]);
  return {kind: isList || value instanceof Set ? 'array' : 'object', text, items, more: members.length - items.length};
};
const send = (level, values, line) => postMessage({type: 'entry', level, values, at: now(), line});
let script = 'none';
const lineOf = error => {
  const spot = String(error?.stack ?? '').split(script + ':')[1];
  return spot ? parseInt(spot, 10) : undefined;
};
const fail = (error, line = lineOf(error)) => {
  const value = show(error instanceof Error ? error : new Error('Threw ' + show(error).text));
  send('error', [{...value, text: value.text.replace(/Failed to execute 'importScripts'[^:]*: /, '')}], line);
};
// A script that does not parse only reports its line on the error event.
self.addEventListener('error', event => {
  event.preventDefault();
  fail(event.error, event.filename === script ? event.lineno : undefined);
  settle();
});
self.console = {
  log: (...all) => send('log', all.map(item => show(item))),
  info: (...all) => send('info', all.map(item => show(item))),
  debug: (...all) => send('log', all.map(item => show(item))),
  warn: (...all) => send('warn', all.map(item => show(item))),
  error: (...all) => send('error', all.map(item => show(item))),
  table: value => send(value && typeof value === 'object' ? 'table' : 'log', [show(value)]),
};
self.addEventListener('unhandledrejection', event => { event.preventDefault(); fail(event.reason); settle(); });
self.onmessage = ({data}) => {
  epoch++;
  started = performance.now();
  if (data.isScript) {
    script = data.url;
    importScripts(data.url);
    settle();
    return;
  }
  try {
    send('result', [show((0, eval)(data.code))]);
  } catch (error) {
    fail(error);
  }
  settle();
};
\`;

const LONGEST_RUN_MS = 3000;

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

const SQL_WORDS = new Set('and as asc avg between by count desc distinct from group having in inner is join like limit lower max min not null on or order round select sum upper where'.split(' '));
const SQL_CALLS = new Set(['avg', 'count', 'lower', 'max', 'min', 'round', 'sum', 'upper', 'length']);
const SQL_LEXER = /(--[^\\n]*)|('(?:[^']|'')*'?)|(\\d+(?:\\.\\d+)?)|([A-Za-z_]\\w*)|(\\s+)|(<>|<=|>=|!=|[^\\s])/g;

function tokenizeSql(code: string): Token[] {
  return [...code.matchAll(SQL_LEXER)].map(([text, comment, string, number, word, space]): Token => {
    if (comment) return ['comment', text];
    if (string) return ['string', text];
    if (number) return ['number', text];
    if (word) return [SQL_CALLS.has(text.toLowerCase()) ? 'call' : SQL_WORDS.has(text.toLowerCase()) ? 'keyword' : 'plain', text];
    return [space ? 'plain' : 'punct', text];
  });
}

function tokensOf(language: Language, code: string): Token[] {
  return language === 'sql' ? tokenizeSql(code) : tokenize(code);
}

// ============= TYPES =============

/**
 * Blanks out TypeScript syntax so the rest runs as JavaScript. Every removed
 * character becomes a space, which keeps line numbers right. It covers
 * interfaces, type aliases, annotations, assertions and type arguments.
 */
function removeTypes(code: string): string {
  const out = [...code];
  const words: {text: string; at: number}[] = [];
  let at = 0;
  for (const [tone, text] of tokenize(code)) {
    if (tone !== 'comment' && text.trim() !== '') words.push({text, at});
    at += text.length;
  }
  const blank = (from: number, to: number) => {
    for (let i = from; i < to; i++) if (out[i] !== '\\n') out[i] = ' ';
  };
  const startOf = (i: number) => words[i]?.at ?? code.length;
  const openers = '([{<';
  const closers = ')]}>';
  /** First index from \`i\` at the outer level whose word is one of \`stops\`. */
  const skip = (i: number, stops: string[]): number => {
    let depth = 0;
    for (; i < words.length; i++) {
      const {text} = words[i];
      // The > of an arrow closes nothing.
      const isArrow = text === '>' && words[i - 1]?.text === '=';
      if (depth === 0 && stops.includes(text)) return i;
      if (openers.includes(text)) depth++;
      else if (closers.includes(text) && !isArrow) depth--;
      if (depth < 0) return i;
    }
    return i;
  };
  const isArrowAt = (i: number) => words[i]?.text === '=' && words[i + 1]?.text === '>';

  for (let i = 0; i < words.length; i++) {
    const {text} = words[i];
    const next = words[i + 1]?.text ?? '';
    const before = words[i - 1]?.text ?? '';
    if ((text === 'interface' || text === 'type') && /^[A-Z]/.test(next)) {
      const end = text === 'interface' ? skip(skip(i, ['{']) + 1, []) + 1 : skip(i, [';']) + 1;
      blank(startOf(i), end > words.length ? code.length : words[end - 1].at + 1);
      i = end - 1;
    } else if ((text === 'as' || text === 'satisfies') && /[\\w)\\]}]/.test(before) && before !== 'import') {
      const end = skip(i + 1, [';', ',', ')', ']', '}', '.', '=', '?', ':', '&', '+', '-', '*', '/']);
      blank(startOf(i), startOf(end));
    } else if (/^(const|let|var)$/.test(text)) {
      const named = /^[{[]/.test(next) ? skip(i + 2, []) + 1 : i + 2;
      if (words[named]?.text === ':') blank(startOf(named), startOf(skip(named + 1, ['=', ';'])));
    } else if (text === '<' && /^[\\w$]+$/.test(before) && code[words[i].at - 1]?.trim() !== '') {
      const end = skip(i + 1, []);
      if (words[end]?.text === '>' && words[end + 1]?.text === '(') blank(startOf(i), startOf(end) + 1);
    } else if (text === '!' && /[\\w)\\]]$/.test(before) && /^[.,;)\\][]/.test(next)) {
      blank(startOf(i), startOf(i) + 1);
    } else if (text === '(' && !/^(if|for|while|switch)$/.test(before) && before !== '?') {
      const end = skip(i + 1, []);
      let after = end + 1;
      if (words[after]?.text === ':') {
        const stop = skip(after + 1, ['{', '=', ';', ',']);
        if (words[stop]?.text === '{' || isArrowAt(stop)) after = stop;
      }
      const isSignature = isArrowAt(after) || (words[after]?.text === '{' && /^[\\w$>)]/.test(before));
      if (!isSignature) continue;
      if (after > end + 1) blank(startOf(end + 1), startOf(after));
      for (let p = i + 1; p < end; ) {
        const colon = skip(p, [':', '=', ',']);
        const stop = colon < end && words[colon].text === ':' ? skip(colon + 1, ['=', ',']) : colon;
        if (colon < end && words[colon].text === ':') {
          const from = words[colon - 1].text === '?' ? colon - 1 : colon;
          blank(startOf(from), Math.min(startOf(stop), startOf(end)));
        }
        p = skip(stop, [',']) + 1;
      }
    }
  }
  return out.join('');
}

// ============= SQL =============

type Expression =
  | {op: 'cell'; value: Cell}
  | {op: 'column'; name: string; at: number}
  | {op: 'all'}
  | {op: 'not' | 'missing'; of: Expression}
  | {op: 'in'; of: Expression; list: Expression[]}
  | {op: 'call'; name: string; args: Expression[]; isDistinct: boolean; at: number}
  | {op: 'pair'; sign: string; left: Expression; right: Expression};

class SqlError extends Error {
  constructor(
    message: string,
    readonly at: number,
  ) {
    super(message);
  }
}

const TOTALS = new Set(['count', 'sum', 'avg', 'min', 'max']);

function hasTotal(expression: Expression): boolean {
  if (expression.op === 'call') return TOTALS.has(expression.name) || expression.args.some(hasTotal);
  if (expression.op === 'pair') return hasTotal(expression.left) || hasTotal(expression.right);
  return expression.op === 'not' || expression.op === 'missing' || expression.op === 'in' ? hasTotal(expression.of) : false;
}

function evaluate(expression: Expression, rows: Row[]): Cell {
  switch (expression.op) {
    case 'cell':
      return expression.value;
    case 'all':
      return rows.length;
    case 'column': {
      const row = rows[0];
      if (!row) return null;
      if (expression.name in row) return row[expression.name];
      throw new SqlError(\`There is no column called \${expression.name}\`, expression.at);
    }
    case 'not':
      return evaluate(expression.of, rows) ? 0 : 1;
    case 'missing':
      return evaluate(expression.of, rows) === null ? 1 : 0;
    case 'in': {
      const value = evaluate(expression.of, rows);
      return expression.list.some(item => evaluate(item, rows) === value) ? 1 : 0;
    }
    case 'call': {
      const {name, args, isDistinct, at} = expression;
      if (TOTALS.has(name)) {
        if (name === 'count' && args[0]?.op === 'all') return rows.length;
        if (!args[0]) throw new SqlError(\`\${name}() needs a column\`, at);
        let cells = rows.map(row => evaluate(args[0], [row])).filter(cell => cell !== null);
        if (isDistinct) cells = [...new Set(cells)];
        if (name === 'count') return cells.length;
        if (cells.length === 0) return null;
        const sorted = [...cells].sort(compareCells);
        if (name === 'min') return sorted[0];
        if (name === 'max') return sorted[sorted.length - 1];
        const sum = cells.reduce<number>((all, cell) => all + Number(cell), 0);
        return name === 'sum' ? sum : sum / cells.length;
      }
      const [first, second] = args.map(arg => evaluate(arg, rows));
      if (first === null || first === undefined) return null;
      if (name === 'round') return Number(Number(first).toFixed(Number(second ?? 0)));
      if (name === 'upper') return String(first).toUpperCase();
      if (name === 'lower') return String(first).toLowerCase();
      if (name === 'length') return String(first).length;
      throw new SqlError(\`There is no function called \${name}\`, at);
    }
    case 'pair': {
      const left = evaluate(expression.left, rows);
      const {sign} = expression;
      if (sign === 'and') return left && evaluate(expression.right, rows) ? 1 : 0;
      if (sign === 'or') return left || evaluate(expression.right, rows) ? 1 : 0;
      const right = evaluate(expression.right, rows);
      if (left === null || right === null) return null;
      const order = compareCells(left, right);
      if (sign === '=') return order === 0 ? 1 : 0;
      if (sign === '<>' || sign === '!=') return order !== 0 ? 1 : 0;
      if (sign === '<') return order < 0 ? 1 : 0;
      if (sign === '>') return order > 0 ? 1 : 0;
      if (sign === '<=') return order <= 0 ? 1 : 0;
      if (sign === '>=') return order >= 0 ? 1 : 0;
      if (sign === 'like') {
        const pattern = String(right).replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&').replace(/%/g, '.*').replace(/_/g, '.');
        return new RegExp(\`^\${pattern}$\`, 'i').test(String(left)) ? 1 : 0;
      }
      const [a, b] = [Number(left), Number(right)];
      if (sign === '+') return a + b;
      if (sign === '-') return a - b;
      if (sign === '*') return a * b;
      return b === 0 ? null : a / b;
    }
  }
}

function compareCells(a: Cell, b: Cell): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

/** Runs one SELECT over the two tables: joins, filters, groups, sorts, cuts. */
function runSql(code: string): {columns: string[]; rows: Cell[][]} {
  const words: {text: string; low: string; at: number}[] = [];
  let at = 0;
  for (const [tone, text] of tokenizeSql(code)) {
    if (tone !== 'comment' && text.trim() !== '') words.push({text, low: text.toLowerCase(), at});
    at += text.length;
  }
  let i = 0;
  const here = () => words[i]?.at ?? code.trimEnd().length;
  const peek = () => words[i]?.low ?? '';
  const take = (word: string) => (peek() === word ? Boolean(++i) : false);
  const need = (word: string) => {
    if (!take(word)) throw new SqlError(\`Expected \${word.toUpperCase()}\${words[i] ? \` before \${words[i].text}\` : ' at the end'}\`, here());
  };
  const name = (): string => {
    if (!/^[a-z_]/.test(peek()) || SQL_WORDS.has(peek())) throw new SqlError(words[i] ? \`Expected a name, found \${words[i].text}\` : 'The query stops too early', here());
    return words[i++].text;
  };
  const listOf = <T,>(read: () => T): T[] => {
    const items = [read()];
    while (take(',')) items.push(read());
    return items;
  };

  const value = (): Expression => {
    const word = words[i];
    if (!word) throw new SqlError('The query stops too early', here());
    if (take('(')) {
      const inner = either();
      need(')');
      return inner;
    }
    if (take('*')) return {op: 'all'};
    if (take('null')) return {op: 'cell', value: null};
    if (take('-')) return {op: 'pair', sign: '-', left: {op: 'cell', value: 0}, right: value()};
    if (word.text[0] === "'") {
      i++;
      return {op: 'cell', value: word.text.slice(1, -1).replace(/''/g, "'")};
    }
    if (/^\\d/.test(word.text)) {
      i++;
      return {op: 'cell', value: Number(word.text)};
    }
    if (words[i + 1]?.text === '(') {
      i += 2;
      const isDistinct = take('distinct');
      const args = peek() === ')' ? [] : listOf(either);
      need(')');
      return {op: 'call', name: word.low, args, isDistinct, at: word.at};
    }
    const first = name();
    return {op: 'column', name: take('.') ? \`\${first}.\${peek() === '*' ? words[i++].text : name()}\` : first, at: word.at};
  };
  const chain = (next: () => Expression, signs: string[]) => (): Expression => {
    let left = next();
    while (signs.includes(peek())) left = {op: 'pair', sign: words[i++].low, left, right: next()};
    return left;
  };
  const sum = chain(chain(value, ['*', '/']), ['+', '-']);
  const test = (): Expression => {
    if (take('not')) return {op: 'not', of: test()};
    const left = sum();
    if (take('is')) {
      const isNot = take('not');
      need('null');
      return isNot ? {op: 'not', of: {op: 'missing', of: left}} : {op: 'missing', of: left};
    }
    const isNot = take('not');
    let result = left;
    if (take('in')) {
      need('(');
      result = {op: 'in', of: left, list: listOf(value)};
      need(')');
    } else if (take('between')) {
      const low = sum();
      need('and');
      result = {op: 'pair', sign: 'and', left: {op: 'pair', sign: '>=', left, right: low}, right: {op: 'pair', sign: '<=', left, right: sum()}};
    } else if (['=', '<>', '!=', '<', '>', '<=', '>=', 'like'].includes(peek())) {
      result = {op: 'pair', sign: words[i++].low, left, right: sum()};
    }
    return isNot ? {op: 'not', of: result} : result;
  };
  const either = chain(chain(test, ['and']), ['or']);
  const table = (): Row[] => {
    const from = here();
    const target = name();
    if (!TABLES[target]) throw new SqlError(\`There is no table called \${target}\`, from);
    return TABLES[target].map(row => Object.fromEntries(Object.entries(row).flatMap(([key, cell]) => [[key, cell], [\`\${target}.\${key}\`, cell]])));
  };

  need('select');
  const isDistinct = take('distinct');
  const picks = listOf(() => {
    const from = here();
    const expression = either();
    const label = code.slice(from, words[i - 1].at + words[i - 1].text.length);
    const hasAlias = take('as') || (/^[a-z_]\\w*$/.test(peek()) && !SQL_WORDS.has(peek()));
    return {expression, name: hasAlias ? name() : label.replace(/^\\w+\\./, '')};
  });
  need('from');
  let rows = table();
  while (take('inner') || peek() === 'join') {
    need('join');
    const other = table();
    need('on');
    const match = either();
    // The first table wins when both have a column with the same name.
    rows = rows.flatMap(left => other.map(right => ({...right, ...left}))).filter(row => evaluate(match, [row]));
  }
  const where = take('where') ? either() : null;
  if (where) rows = rows.filter(row => evaluate(where, [row]));
  let groupBy: Expression[] | null = null;
  if (take('group')) {
    need('by');
    groupBy = listOf(sum);
  }
  const having = take('having') ? either() : null;
  const orderBy: {expression: Expression; isDown: boolean}[] = [];
  if (take('order')) {
    need('by');
    orderBy.push(
      ...listOf(() => {
        const expression = sum();
        const isDown = take('desc');
        if (!isDown) take('asc');
        return {expression, isDown};
      }),
    );
  }
  let limit = Infinity;
  if (take('limit')) limit = Number(words[i++]?.text ?? 0);
  take(';');
  if (i < words.length) throw new SqlError(\`Did not expect \${words[i].text} here\`, here());

  let groups: Row[][];
  if (groupBy) {
    const byKey = new Map<string, Row[]>();
    for (const row of rows) {
      const key = JSON.stringify(groupBy.map(expression => evaluate(expression, [row])));
      byKey.set(key, [...(byKey.get(key) ?? []), row]);
    }
    groups = [...byKey.values()];
  } else groups = picks.some(({expression}) => hasTotal(expression)) ? [rows] : rows.map(row => [row]);
  if (having) groups = groups.filter(group => evaluate(having, group));

  const isAll = ({op, ...rest}: Expression) => op === 'all' || (op === 'column' && 'name' in rest && rest.name.endsWith('.*'));
  const columns = picks.flatMap(pick => (isAll(pick.expression) ? Object.keys(rows[0] ?? {}).filter(key => !key.includes('.')) : [pick.name]));
  let result = groups.map(group => {
    const cells = picks.flatMap(({expression}) => (isAll(expression) ? columns.filter(key => key in (group[0] ?? {})).map(key => group[0][key]) : [evaluate(expression, group)]));
    // Aliases can be used to sort.
    const known: Row = {...group[0], ...Object.fromEntries(columns.map((key, n) => [key, cells[n]]))};
    const keys = orderBy.map(({expression}) => evaluate(expression, [known, ...group.slice(1)]));
    return {cells, keys};
  });
  if (orderBy.length > 0) {
    result.sort((a, b) => {
      for (let n = 0; n < orderBy.length; n++) {
        const order = compareCells(a.keys[n], b.keys[n]);
        if (order !== 0) return orderBy[n].isDown ? -order : order;
      }
      return 0;
    });
  }
  if (isDistinct) {
    const seen = new Set<string>();
    result = result.filter(({cells}) => !seen.has(JSON.stringify(cells)) && Boolean(seen.add(JSON.stringify(cells))));
  }
  return {columns, rows: result.slice(0, limit).map(({cells}) => cells)};
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#8A5700, #FFC94D)',
  '--color-text-accent': 'light-dark(#8A5700, #FFC94D)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2E1D00)',
  '--color-accent-muted': 'light-dark(rgba(190, 125, 0, 0.13), rgba(255, 201, 77, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #161512)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161512)',
  '--color-text-secondary': 'light-dark(#666054, #ABA596)',
  '--rp-side': 'light-dark(#FAF8F3, #1C1B17)',
  '--rp-brand': 'light-dark(#FFC533, #FFC94D)',
  '--rp-line': 'light-dark(#FAF7EF, #1E1D18)',
  '--rp-select': 'light-dark(rgba(230, 160, 0, 0.28), rgba(255, 201, 77, 0.24))',
  '--rp-bad': 'light-dark(#C22B22, #FF8F85)',
  '--rp-bad-bg': 'light-dark(#FDF0EE, #2A1714)',
  '--rp-warn': 'light-dark(#8A5700, #F2C265)',
  '--rp-warn-bg': 'light-dark(#FDF6E3, #272010)',
  '--rp-info': 'light-dark(#1A63B8, #85BEFF)',
  '--sx-comment': 'light-dark(#736D60, #969080)',
  '--sx-string': 'light-dark(#1B6E3C, #93D9A6)',
  '--sx-number': 'light-dark(#A14408, #FFB784)',
  '--sx-keyword': 'light-dark(#8327A8, #D3A4FF)',
  '--sx-type': 'light-dark(#086A78, #76D4DE)',
  '--sx-call': 'light-dark(#1D55C4, #8FBAFF)',
  '--sx-prop': 'light-dark(#48433A, #D3CDBE)',
  '--sx-punct': 'light-dark(#666054, #ABA596)',
} as CSSProperties;

const MEDIUM = '@media (max-width: 1179px)';
const NARROW = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const TOUCH = '@media (pointer: coarse)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  language: {fontSize: 14, color: 'var(--color-text-secondary)', display: {default: 'inline', [MEDIUM]: 'none'}},
  push: {marginInlineStart: 'auto'},
  switcher: {width: {default: 'auto', [NARROW]: '100%'}, order: {default: 0, [NARROW]: 1}},

  // ---- snippets ----
  side: {minHeight: '100%', paddingBlock: 16, boxSizing: 'border-box'},
  sideBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, paddingInlineStart: 20, paddingInlineEnd: 12, marginBlockEnd: 4},
  sideName: {fontSize: 15, lineHeight: '20px'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  snippet: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 36,
    paddingInline: 20,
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
  snippetOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  tag: {flexShrink: 0, width: 28, fontFamily: 'var(--font-family-code)', fontSize: 12, fontWeight: 700},
  tagTs: {color: 'var(--sx-call)'},
  tagJs: {color: 'var(--color-text-accent)'},
  tagSql: {color: 'var(--sx-type)'},
  edited: {width: 7, height: 7, marginInlineStart: 'auto', borderRadius: '50%', flexShrink: 0, backgroundColor: 'var(--color-accent)'},
  table: {marginBlockStart: 14, paddingInline: 20, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '20px'},
  tableName: {fontWeight: 700},
  tableColumns: {color: 'var(--color-text-secondary)', overflowWrap: 'anywhere'},
  gap: {marginBlockStart: 24},

  // ---- editor ----
  scroll: {height: '100%', overflow: 'auto'},
  sheet: {display: 'flex', minHeight: '100%', minWidth: 'max-content', fontFamily: 'var(--font-family-code)', fontSize: {default: 14, [TOUCH]: 16}, lineHeight: '23px'},
  gutter: {position: 'sticky', insetInlineStart: 0, zIndex: 2, width: {default: 56, [NARROW]: 44}, flexShrink: 0, paddingBlock: 14, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-secondary)', fontSize: 13, textAlign: 'end', userSelect: 'none'},
  no: {height: 23, paddingInlineEnd: 16},
  noBad: {color: 'var(--rp-bad)', fontWeight: 700},
  text: {position: 'relative', flexGrow: 1, paddingBlock: 14, whiteSpace: 'pre', tabSize: 2},
  row: {height: 23, paddingInlineEnd: 40},
  rowBad: {backgroundColor: 'var(--rp-bad-bg)'},
  input: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    margin: 0,
    paddingBlock: 14,
    paddingInline: 0,
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'transparent',
    caretColor: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    letterSpacing: 'inherit',
    whiteSpace: 'pre',
    tabSize: 2,
    outline: 'none',
    '::selection': {backgroundColor: 'var(--rp-select)', color: 'transparent'},
  },

  // ---- console ----
  console: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--rp-side)'},
  consoleBar: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, minHeight: 48, paddingInlineStart: 8, paddingInlineEnd: 8, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  filter: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', [HOVER]: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  filterOn: {color: 'var(--color-text-primary)', fontWeight: 600, backgroundColor: 'var(--color-accent-muted)'},
  output: {flexGrow: 1, minHeight: 0, overflowY: 'auto', fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '21px', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  entry: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto', columnGap: 10, paddingBlock: 8, paddingInline: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  entryWarn: {backgroundColor: 'var(--rp-warn-bg)'},
  entryBad: {backgroundColor: 'var(--rp-bad-bg)', color: 'var(--rp-bad)'},
  entryInput: {borderBottomWidth: 0, paddingBlockEnd: 0, fontWeight: 700},
  entryMark: {textAlign: 'center', fontWeight: 700, color: 'var(--color-text-secondary)'},
  markWarn: {color: 'var(--rp-warn)'},
  markBad: {color: 'var(--rp-bad)'},
  markInfo: {color: 'var(--rp-info)'},
  entryAt: {fontSize: 12, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  entryBody: {minWidth: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  values: {display: 'flex', flexWrap: 'wrap', columnGap: 10, alignItems: 'flex-start'},
  jump: {
    display: 'block',
    marginBlockStart: 4,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    fontWeight: 600,
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  quiet: {margin: 0, padding: 20, fontFamily: 'var(--font-family-body)', fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- values ----
  tree: {minWidth: 0, maxWidth: '100%'},
  treeHead: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 4,
    maxWidth: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chevron: {display: 'flex', marginBlockStart: 4, flexShrink: 0, transitionProperty: 'transform', transitionDuration: {default: '0.12s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  members: {paddingInlineStart: 16},
  member: {display: 'flex', columnGap: 8, alignItems: 'flex-start', paddingInlineStart: 6, boxShadow: 'inset 1px 0 0 var(--color-border)'},
  key: {color: 'var(--sx-prop)', flexShrink: 0},
  dim: {color: 'var(--color-text-secondary)'},
  string: {color: 'var(--sx-string)'},
  number: {color: 'var(--sx-number)'},
  word: {color: 'var(--sx-keyword)'},
  gridBox: {width: 'fit-content', maxWidth: '100%', overflowX: 'auto', borderRadius: 8, backgroundColor: 'var(--color-background-body)', boxShadow: '0 0 0 1px var(--color-border)', margin: 1},
  grid: {borderCollapse: 'collapse', minWidth: 160, whiteSpace: 'nowrap'},
  th: {paddingBlock: 6, paddingInline: 12, textAlign: 'start', fontWeight: 700, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  td: {paddingBlock: 4, paddingInline: 12},
  right: {textAlign: 'end'},
  gridNote: {marginBlockStart: 6, fontSize: 13, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'},

  // ---- prompt ----
  prompt: {display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minHeight: 46, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)', fontFamily: 'var(--font-family-code)', fontSize: {default: 14, [TOUCH]: 16}},
  promptMark: {width: 16, textAlign: 'center', fontWeight: 700, color: 'var(--color-text-accent)'},
  promptInput: {
    flexGrow: 1,
    minWidth: 0,
    height: 44,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    caretColor: 'var(--color-accent)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  timing: {display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, minHeight: 40, paddingInline: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, color: 'var(--color-text-secondary)'},
  timingNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 20, marginInlineStart: 'auto'},
  bar: (height: string) => ({height}),
  barBase: {width: 7, minHeight: 2, borderRadius: 2, backgroundColor: 'var(--color-border-emphasized)'},
  barLast: {backgroundColor: 'var(--color-accent)'},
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
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--rp-brand)" />
      <g fill="none" stroke="#2E1D00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.500 11.500A7.500 7.500 0 1 0 21.500 15" />
        <path d="M21 7v4.500h-4.500" />
      </g>
      <path d="m12.250 11 5 3.250-5 3.250z" fill="#2E1D00" stroke="#2E1D00" strokeLinejoin="round" />
    </svg>
  );
}

function LanguageTag({language}: {language: Language}) {
  return <span {...stylex.props(s.tag, language === 'ts' && s.tagTs, language === 'js' && s.tagJs, language === 'sql' && s.tagSql)}>{language.toUpperCase()}</span>;
}

/** One line that stands for a whole value, as in \`{sum: 12, items: (3)}\`. */
function Summary({value, isNested}: {value: Value; isNested: boolean}): ReactNode {
  if (!value.items) return <Scalar value={value} isQuoted />;
  if (isNested) return <span {...stylex.props(s.dim)}>{value.text || '{…}'}</span>;
  const shown = value.items.slice(0, 4);
  const isList = value.kind === 'array';
  const [open, close] = isList ? '[]' : '{}';
  return (
    <span>
      {value.text && <span {...stylex.props(s.dim)}>{value.text} </span>}
      {open}
      {shown.map(([name, item], i) => (
        <span key={name}>
          {i > 0 && ', '}
          {!isList && <span {...stylex.props(s.key)}>{name}: </span>}
          <Summary value={item} isNested />
        </span>
      ))}
      {value.items.length > shown.length && ', …'}
      {close}
    </span>
  );
}

function Scalar({value, isQuoted}: {value: Value; isQuoted: boolean}) {
  const {kind, text} = value;
  if (kind === 'string') return isQuoted ? <span {...stylex.props(s.string)}>'{text}'</span> : <span>{text}</span>;
  return <span {...stylex.props(kind === 'number' && s.number, kind === 'boolean' && s.word, (kind === 'empty' || kind === 'function' || kind === 'symbol') && s.dim)}>{text}</span>;
}

function ValueView({value, isTop = false}: {value: Value; isTop?: boolean}) {
  const [isOpen, setIsOpen] = useState(false);
  if (!value.items) return <Scalar value={value} isQuoted={!isTop} />;
  return (
    <div {...stylex.props(s.tree)}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.treeHead)}>
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />
        </span>
        <span>
          <Summary value={value} isNested={false} />
        </span>
      </button>
      {isOpen && (
        <div {...stylex.props(s.members)}>
          {value.items.map(([name, item]) => (
            <div key={name} {...stylex.props(s.member)}>
              <span {...stylex.props(s.key)}>{name}:</span>
              <ValueView value={item} />
            </div>
          ))}
          {Boolean(value.more) && <div {...stylex.props(s.dim)}>and {value.more} more</div>}
        </div>
      )}
    </div>
  );
}

function TableView({value}: {value: Value}) {
  const rows = value.items ?? [];
  const names = [...new Set(rows.flatMap(([, row]) => row.items?.map(([name]) => name) ?? []))];
  const columns = names.length > 0 ? names : ['value'];
  const cellOf = (row: Value, column: string) => (names.length > 0 ? row.items?.find(([name]) => name === column)?.[1] : row);
  const isNumeric = (column: string) => rows.every(([, row]) => cellOf(row, column)?.kind === 'number');
  return (
    <>
      <div {...stylex.props(s.gridBox)} tabIndex={0} role="group" aria-label="Table">
        <table {...stylex.props(s.grid)}>
          <thead>
            <tr>
              {columns.map(column => (
                <th key={column} scope="col" {...stylex.props(s.th, isNumeric(column) && s.right)}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, row]) => (
              <tr key={key}>
                {columns.map(column => {
                  const cell = cellOf(row, column);
                  return (
                    <td key={column} {...stylex.props(s.td, isNumeric(column) && s.right)}>
                      {cell && (cell.items ? <Summary value={cell} isNested={false} /> : <Scalar value={cell} isQuoted={false} />)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div {...stylex.props(s.gridNote)}>{rows.length === 1 ? '1 row' : \`\${rows.length} rows\`}</div>
    </>
  );
}

const MARKS: Record<Level, string> = {log: '', table: '', info: 'i', warn: '!', error: '×', input: '›', result: '←'};

function formatMs(ms: number): string {
  if (ms < 1) return \`\${ms.toFixed(2)} ms\`;
  return ms < 1000 ? \`\${ms.toFixed(ms < 10 ? 1 : 0)} ms\` : \`\${(ms / 1000).toFixed(1)} s\`;
}

function EntryView({entry, onLine}: {entry: Entry; onLine: (line: number) => void}) {
  const {level, values, at, line} = entry;
  return (
    <div {...stylex.props(s.entry, level === 'warn' && s.entryWarn, level === 'error' && s.entryBad, level === 'input' && s.entryInput)}>
      <span aria-label={level} {...stylex.props(s.entryMark, level === 'warn' && s.markWarn, level === 'error' && s.markBad, level === 'info' && s.markInfo)}>
        {MARKS[level]}
      </span>
      <div {...stylex.props(s.entryBody)}>
        {level === 'table' ? (
          <TableView value={values[0]} />
        ) : (
          <div {...stylex.props(s.values)}>
            {values.map((value, i) => (
              <ValueView key={i} value={value} isTop={level !== 'result'} />
            ))}
          </div>
        )}
        {line !== undefined && (
          <button type="button" onClick={() => onLine(line)} {...stylex.props(s.jump)}>
            Go to line {line}
          </button>
        )}
      </div>
      {level !== 'input' && <span {...stylex.props(s.entryAt)}>{formatMs(at)}</span>}
    </div>
  );
}

interface EditorProps {
  snippet: Snippet;
  badLine: number | undefined;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (code: string) => void;
}

function Editor({snippet, badLine, inputRef, onChange}: EditorProps) {
  const {code, language} = snippet;
  const rows = useMemo(() => {
    const result: Token[][] = [[]];
    for (const [tone, text] of tokensOf(language, code)) {
      text.split('\\n').forEach((part, i) => {
        if (i > 0) result.push([]);
        if (part !== '') result.at(-1)!.push([tone, part]);
      });
    }
    return result;
  }, [language, code]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const field = event.currentTarget;
    // insertText keeps the browser's own undo history intact.
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      document.execCommand('insertText', false, '  ');
    } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      const before = code.slice(code.lastIndexOf('\\n', field.selectionStart - 1) + 1, field.selectionStart);
      document.execCommand('insertText', false, \`\\n\${/^ */.exec(before)![0]}\${/[{([]$/.test(before) ? '  ' : ''}\`);
    } else if (event.key === 'Escape') field.blur();
  };

  return (
    <div {...stylex.props(s.scroll)}>
      <div {...stylex.props(s.sheet)}>
        <div {...stylex.props(s.gutter)} aria-hidden="true">
          {rows.map((_, i) => (
            <div key={i} {...stylex.props(s.no, i + 1 === badLine && s.noBad)}>
              {i + 1}
            </div>
          ))}
        </div>
        <div {...stylex.props(s.text)}>
          <div aria-hidden="true">
            {rows.map((tokens, i) => (
              <div key={i} {...stylex.props(s.row, i + 1 === badLine && s.rowBad)}>
                {tokens.map(([tone, text], n) => (
                  <span key={n} {...stylex.props(ink[tone])}>
                    {text}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <textarea
            ref={inputRef}
            aria-label={\`\${snippet.name}, press Escape to leave the editor\`}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={code}
            onChange={event => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            {...stylex.props(s.input)}
          />
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

type Filter = 'all' | 'warn' | 'error';

/** The live side of a run: the worker, its deadline and what to do next. */
interface Session {
  worker: Worker;
  urls: string[];
  deadline: ReturnType<typeof setTimeout> | undefined;
  snippet: string;
  /** Output is dropped while a snippet is replayed only to restore its scope. */
  isQuiet: boolean;
  /** Prompt answers do not count as runs. */
  isTimed: boolean;
  next: (() => void) | null;
}

export default function ReplPlaygroundTemplate() {
  const isMedium = useMediaQuery(MEDIUM.replace('@media ', ''));
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const {copy, isCopied} = useClipboard();
  const [snippets, setSnippets] = useState(SNIPPETS);
  const [snippetId, setSnippetId] = useState('cart');
  const [outputs, setOutputs] = useState<Record<string, Entry[]>>({});
  const [times, setTimes] = useState<Record<string, number[]>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [prompt, setPrompt] = useState('');
  const [asked, setAsked] = useState<string[]>([]);
  const [back, setBack] = useState(0);
  const [pane, setPane] = useState('code');
  const session = useRef<Session | null>(null);
  const nextId = useRef(1);
  const input = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLDivElement>(null);

  const snippet = snippets.find(item => item.id === snippetId)!;
  const entries = outputs[snippetId] ?? [];
  const runs = times[snippetId] ?? [];

  const add = useCallback((id: string, entry: Omit<Entry, 'id'>) => {
    const full = {...entry, id: nextId.current++};
    setOutputs(all => ({...all, [id]: [...(all[id] ?? []), full]}));
  }, []);

  const end = useCallback(() => {
    const live = session.current;
    session.current = null;
    if (live) {
      clearTimeout(live.deadline);
      live.worker.terminate();
      live.urls.forEach(url => URL.revokeObjectURL(url));
    }
    setIsRunning(false);
  }, []);

  /** Starts a fresh worker for a snippet. */
  const begin = useCallback(
    (id: string): Session => {
      end();
      const url = URL.createObjectURL(new Blob([WORKER], {type: 'text/javascript'}));
      const live: Session = {worker: new Worker(url), urls: [url], deadline: undefined, snippet: id, isQuiet: false, isTimed: true, next: null};
      live.worker.onmessage = ({data}: MessageEvent<WorkerMessage>) => {
        if (data.type === 'entry') {
          if (!live.isQuiet) add(id, data);
          return;
        }
        clearTimeout(live.deadline);
        setIsRunning(false);
        const {next, isTimed} = live;
        live.isQuiet = false;
        live.isTimed = false;
        live.next = null;
        if (next) next();
        else if (isTimed) setTimes(all => ({...all, [id]: [...(all[id] ?? []), data.ms].slice(-12)}));
      };
      session.current = live;
      return live;
    },
    [add, end],
  );

  const send = useCallback(
    (live: Session, code: string, isScript: boolean) => {
      setIsRunning(true);
      live.deadline = setTimeout(() => {
        add(live.snippet, {level: 'error', values: [{kind: 'error', text: 'Stopped after 3 seconds. Is there a loop that never ends?'}], at: LONGEST_RUN_MS});
        end();
      }, LONGEST_RUN_MS);
      if (!isScript) {
        live.worker.postMessage({isScript, code});
        return;
      }
      const url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}));
      live.urls.push(url);
      live.worker.postMessage({isScript, url});
    },
    [add, end],
  );

  const query = useCallback(
    (id: string, code: string, isTimed: boolean) => {
      const from = performance.now();
      try {
        const {columns, rows} = runSql(code);
        const at = performance.now() - from;
        const items = rows.map((cells, i): [string, Value] => [String(i), {kind: 'object', text: '', items: cells.map((cell, n) => [columns[n], valueOfCell(cell)])}]);
        add(id, rows.length === 0 ? {level: 'log', values: [plain('No rows match')], at} : {level: 'table', values: [{kind: 'array', text: '', items}], at});
        if (isTimed) setTimes(all => ({...all, [id]: [...(all[id] ?? []), at].slice(-12)}));
      } catch (error) {
        const {message} = error as Error;
        const line = isTimed && error instanceof SqlError ? code.slice(0, error.at).split('\\n').length : undefined;
        add(id, {level: 'error', values: [{kind: 'error', text: message}], at: performance.now() - from, line});
      }
    },
    [add],
  );

  const run = useCallback(
    ({id, language, code}: Snippet) => {
      setOutputs(all => ({...all, [id]: []}));
      if (language === 'sql') query(id, code, true);
      else send(begin(id), language === 'ts' ? removeTypes(code) : code, true);
    },
    [begin, query, send],
  );

  // The first snippet runs once so the console has something to show.
  useEffect(() => {
    run(SNIPPETS[0]);
    return end;
  }, [run, end]);

  useEffect(() => {
    output.current?.scrollTo({top: output.current.scrollHeight});
  }, [entries.length]);

  const start = () => {
    setPane('console');
    setFilter('all');
    run(snippet);
  };

  const ask = (text: string) => {
    add(snippetId, {level: 'input', values: [plain(text)], at: 0});
    setAsked(all => [...all, text]);
    setBack(0);
    setPrompt('');
    setFilter('all');
    if (snippet.language === 'sql') {
      query(snippetId, text, false);
      return;
    }
    const isStatement = /^(const|let|var|function|class|async function|if|for|while|try|throw)\\b/.test(text);
    const code = snippet.language === 'ts' ? removeTypes(text) : text;
    const evaluateIt = () => session.current && send(session.current, text.startsWith('{') ? \`(\${code})\` : code, isStatement);
    if (session.current?.snippet === snippetId) {
      evaluateIt();
      return;
    }
    // Another snippet ran since, so replay this one quietly to get its names back.
    const live = begin(snippetId);
    live.isQuiet = true;
    live.next = evaluateIt;
    send(live, snippet.language === 'ts' ? removeTypes(snippet.code) : snippet.code, true);
  };

  const pick = (id: string) => {
    if (isRunning) end();
    setSnippetId(id);
    setFilter('all');
    setPane('code');
  };

  const create = (language: Language) => {
    const id = \`new-\${nextId.current++}\`;
    const count = snippets.filter(item => item.id.startsWith('new-')).length + 1;
    setSnippets(all => [...all, {id, name: count === 1 ? 'Untitled' : \`Untitled \${count}\`, language, code: BLANK[language]}]);
    pick(id);
  };

  const original = SNIPPETS.find(item => item.id === snippetId)?.code ?? BLANK[snippet.language];
  const edit = (code: string) => setSnippets(all => all.map(item => (item.id === snippetId ? {...item, code} : item)));

  const goToLine = (line: number) => {
    setPane('code');
    requestAnimationFrame(() => {
      const from = snippet.code.split('\\n').slice(0, line - 1).join('\\n').length + (line > 1 ? 1 : 0);
      input.current?.focus({preventScroll: true});
      input.current?.setSelectionRange(from, from);
      input.current?.closest('div')?.children[0]?.children[line - 1]?.scrollIntoView({block: 'nearest'});
    });
  };

  useHotkeys([{keys: 'mod+enter', allowInInputs: true, onPress: start}]);

  const bad = [...entries].reverse().find(entry => entry.line !== undefined);
  const countOf = (level: Level) => entries.filter(entry => entry.level === level).length;
  const shown = filter === 'all' ? entries : entries.filter(entry => entry.level === filter);
  const last = runs.at(-1);
  const firstQuestion = entries.findIndex(entry => entry.level === 'input');
  const hasFailed = (firstQuestion < 0 ? entries : entries.slice(0, firstQuestion)).some(entry => entry.level === 'error');

  const newMenu = (
    <DropdownMenu
      button={{label: 'New snippet', isIconOnly: true, size: 'sm', variant: 'ghost', icon: <Icon icon={PlusIcon} size="sm" />}}
      hasChevron={false}
      items={(['js', 'ts', 'sql'] as const).map(language => ({label: LANGUAGE_NAME[language], onClick: () => create(language)}))}
    />
  );

  const consolePane = (
    <div {...stylex.props(s.console)}>
      <div {...stylex.props(s.consoleBar)} role="group" aria-label="Show">
        {(
          [
            ['all', 'All', entries.filter(entry => entry.level !== 'input').length],
            ['warn', 'Warnings', countOf('warn')],
            ['error', 'Errors', countOf('error')],
          ] as const
        ).map(([id, name, count]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} {...stylex.props(s.filter, filter === id && s.filterOn)}>
            {name}
            <span {...stylex.props(id === 'error' && count > 0 && s.markBad, id === 'warn' && count > 0 && s.markWarn)}>{count}</span>
          </button>
        ))}
        <span {...stylex.props(s.push)}>
          <IconButton label="Clear the console" size="sm" variant="ghost" isDisabled={entries.length === 0} icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => setOutputs(all => ({...all, [snippetId]: []}))} />
        </span>
      </div>
      <div ref={output} {...stylex.props(s.output)} role="log" aria-label="Console" tabIndex={0}>
        {shown.map(entry => (
          <EntryView key={entry.id} entry={entry} onLine={goToLine} />
        ))}
        {shown.length === 0 && !isRunning && (
          <p {...stylex.props(s.quiet)}>{filter === 'all' ? 'Run the snippet to see what it prints.' : filter === 'warn' ? 'No warnings.' : 'No errors.'}</p>
        )}
      </div>
      <div {...stylex.props(s.prompt)}>
        <span {...stylex.props(s.promptMark)} aria-hidden="true">
          ›
        </span>
        <input
          aria-label="Ask the console"
          placeholder={snippet.language === 'sql' ? 'SELECT count(*) FROM orders' : snippetId === 'cart' ? 'Try money(sum)' : 'Type an expression'}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={prompt}
          onChange={event => setPrompt(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && prompt.trim() !== '' && !isRunning) ask(prompt.trim());
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault();
              const next = Math.min(Math.max(back + (event.key === 'ArrowUp' ? 1 : -1), 0), asked.length);
              setBack(next);
              setPrompt(next === 0 ? '' : asked[asked.length - next]);
            }
          }}
          {...stylex.props(s.promptInput)}
        />
      </div>
      <div {...stylex.props(s.timing)} role="status">
        <span {...stylex.props(s.timingNow)}>{isRunning ? 'Running' : last === undefined ? 'Not run yet' : hasFailed ? \`Failed after \${formatMs(last)}\` : \`Finished in \${formatMs(last)}\`}</span>
        {runs.length > 1 && (
          <span {...stylex.props(s.bars)} role="img" aria-label={\`Last \${runs.length} runs\`}>
            {runs.map((ms, i) => (
              <span key={i} title={formatMs(ms)} {...stylex.props(s.barBase, s.bar(\`\${(ms / Math.max(...runs)) * 100}%\`), i === runs.length - 1 && s.barLast)} />
            ))}
          </span>
        )}
      </div>
    </div>
  );

  const editor = <Editor key={snippetId} snippet={snippet} badLine={bad?.line} inputRef={input} onChange={edit} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                {isMedium ? (
                  <>
                    <VisuallyHidden>
                      <h1>{snippet.name}</h1>
                    </VisuallyHidden>
                    <DropdownMenu
                      button={{label: snippet.name, variant: 'ghost'}}
                      menuMaxHeight={480}
                      items={[
                        ...snippets.map(item => ({label: item.name, icon: <LanguageTag language={item.language} />, onClick: () => pick(item.id)})),
                        {type: 'divider' as const},
                        ...(['js', 'ts', 'sql'] as const).map(language => ({label: \`New \${LANGUAGE_NAME[language]}\`, icon: <Icon icon={PlusIcon} size="sm" />, onClick: () => create(language)})),
                      ]}
                    />
                  </>
                ) : (
                  <Heading level={1} xstyle={s.brandName}>
                    {snippet.name}
                  </Heading>
                )}
              </div>
              <span {...stylex.props(s.language)}>{LANGUAGE_NAME[snippet.language]}</span>
              <span {...stylex.props(s.push)} />
              {snippet.code !== original && !isNarrow && <Button label="Undo my edits" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => edit(original)} />}
              <IconButton label={isCopied ? 'Copied' : 'Copy the code'} variant="ghost" icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />} onClick={() => void copy(snippet.code)} />
              {isRunning ? (
                <Button label="Stop" variant="secondary" icon={<Icon icon={SquareIcon} size="sm" />} onClick={end} />
              ) : (
                <Button label="Run" variant="primary" tooltip="Ctrl or ⌘ and Enter" icon={<Icon icon={PlayIcon} size="sm" />} onClick={start} />
              )}
              {isNarrow && (
                <div {...stylex.props(s.switcher)}>
                  <SegmentedControl label="Pane" layout="fill" value={pane} onChange={setPane}>
                    <SegmentedControlItem value="code" label="Code" />
                    <SegmentedControlItem value="console" label="Console" />
                  </SegmentedControl>
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isMedium ? undefined : (
            <LayoutPanel hasDivider width={236} padding={0} label="Snippets" style={{backgroundColor: 'var(--rp-side)'}}>
              <div {...stylex.props(s.side)}>
                <div {...stylex.props(s.sideBar)}>
                  <Heading level={2} xstyle={s.sideName}>
                    Snippets
                  </Heading>
                  {newMenu}
                </div>
                <ul {...stylex.props(s.list)}>
                  {snippets.map(item => {
                    const isEdited = item.code !== (SNIPPETS.find(first => first.id === item.id)?.code ?? item.code);
                    return (
                      <li key={item.id}>
                        <button type="button" aria-current={item.id === snippetId || undefined} onClick={() => pick(item.id)} {...stylex.props(s.snippet, item.id === snippetId && s.snippetOn)}>
                          <LanguageTag language={item.language} />
                          <span {...stylex.props(s.clip)}>{item.name}</span>
                          {isEdited && <span {...stylex.props(s.edited)} role="img" aria-label="Edited" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {snippet.language === 'sql' && (
                  <section {...stylex.props(s.gap)}>
                    <div {...stylex.props(s.sideBar)}>
                      <Heading level={2} xstyle={s.sideName}>
                        Tables
                      </Heading>
                    </div>
                    {Object.entries(TABLES).map(([name, rows]) => (
                      <div key={name} {...stylex.props(s.table)}>
                        <div {...stylex.props(s.tableName)}>{name}</div>
                        <div {...stylex.props(s.tableColumns)}>{Object.keys(rows[0]).join(', ')}</div>
                      </div>
                    ))}
                  </section>
                )}
              </div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label={isNarrow && pane === 'console' ? 'Console' : 'Code'}>
            {isNarrow && pane === 'console' ? consolePane : editor}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={isMedium ? 400 : 540} padding={0} isScrollable={false} label="Console">
              {consolePane}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};