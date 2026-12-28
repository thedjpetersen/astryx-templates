var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * SQL Query Workbench: write a query, run it for real, see the rows.
 *
 * Frame: LayoutHeader (mark, database, save, run) | LayoutPanel start 268:
 * tables with their columns, then saved queries | LayoutContent: query tabs,
 * an editor that grows with the query, and the result as a table, a chart or
 * both.
 *
 * Queries run. A small SQL engine in this file parses the text and reads the
 * fixture tables, so any edit gives its own answer: joins, where, group by,
 * having, order by, limit, case, casts and the usual functions. Mistakes point
 * at the word that caused them and suggest the closest name.
 *
 * Responsive contract:
 * - >=1200px: table and chart side by side.
 * - <1200px: one at a time.
 * - <900px: tables and saved queries open in a start Drawer.
 * - <=640px: the page scrolls as one column instead of splitting the height.
 *
 * Container policy: hairlines only; editor and results share one surface.
 *
 * Color policy: tokens plus one yellow for Run and the chart. Text that needs
 * the hue uses a darker ochre in light mode.
 *
 * Fixture policy: October 2026 at a bike share, made by a seeded generator.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {BookmarkIcon, CheckIcon, ChevronRightIcon, CopyIcon, DatabaseIcon, PlayIcon, PlusIcon, SearchIcon, Trash2Icon, XIcon} from 'lucide-react';

// ============= DATA =============

type Value = string | number | boolean | null;
type ValueType = 'number' | 'text' | 'date' | 'time' | 'boolean';

interface DataTable {
  name: string;
  columns: {name: string; type: ValueType}[];
  rows: Value[][];
}

const STATIONS: [string, string, number, number][] = [
  ['Ferry Terminal', 'Harbor', 34, 10],
  ['Union Square', 'Center', 40, 12],
  ['Botanic Garden', 'Hillside', 22, 6],
  ['Mill Street', 'Center', 26, 7],
  ['Fish Market', 'Harbor', 28, 8],
  ['Library Steps', 'University', 30, 8],
  ['Science Quad', 'University', 36, 9],
  ['Lighthouse Point', 'Harbor', 18, 3],
  ['Cedar Park', 'Hillside', 20, 4],
  ['Stadium North', 'Center', 32, 4],
  ['Bakery Row', 'Hillside', 16, 5],
  ['Canal Bridge', 'University', 24, 5],
];
const RAIN = [0, 0, 0.12, 0.4, 0, 0, 0, 0.05, 0.71, 0.33, 0, 0, 0, 0, 0.18, 0, 0, 0.92, 1.34, 0.26, 0, 0, 0, 0.08, 0, 0, 0.55, 0.61, 0, 0, 0.04];
const HOURLY = [1, 0, 0, 0, 0, 1, 4, 10, 15, 9, 6, 7, 9, 8, 7, 9, 13, 18, 14, 9, 6, 4, 3, 2];

function two(n: number): string {
  return String(n).padStart(2, '0');
}

/** Same rides every time: a small linear congruential generator. */
function makeRides(): Value[][] {
  let state = 20261001;
  const next = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  const pick = (weights: number[]) => {
    let left = next() * weights.reduce((sum, weight) => sum + weight, 0);
    for (let i = 0; i < weights.length; i++) {
      left -= weights[i];
      if (left <= 0) return i;
    }
    return weights.length - 1;
  };
  const popularity = STATIONS.map(station => station[3]);
  const rows: Value[][] = [];
  for (let day = 1; day <= 31; day++) {
    // October 1, 2026 is a Thursday.
    const isWeekend = [0, 6].includes((day + 3) % 7);
    const count = Math.round((isWeekend ? 52 : 44) * (1 - Math.min(0.7, RAIN[day - 1] * 0.75)) * (0.88 + next() * 0.24));
    const times = Array.from({length: count}, () => pick(isWeekend ? HOURLY.map((weight, hour) => (hour < 9 ? weight * 0.3 : hour < 16 ? weight * 1.7 : weight)) : HOURLY) * 60 + Math.floor(next() * 60)).sort((a, b) => a - b);
    for (const time of times) {
      const isMember = next() < (isWeekend ? 0.45 : 0.74);
      const isElectric = next() < 0.38;
      const minutes = Math.round((4 + next() * (isMember ? 13 : 30)) * (isElectric ? 0.8 : 1) * 10) / 10;
      rows.push([rows.length + 1, \`2026-10-\${two(day)} \${two(Math.floor(time / 60))}:\${two(time % 60)}\`, minutes, pick(popularity) + 1, pick(popularity) + 1, isMember ? 'member' : 'visitor', isElectric]);
    }
  }
  return rows;
}

const DATABASE: DataTable[] = [
  {
    name: 'rides',
    columns: [
      {name: 'id', type: 'number'},
      {name: 'started_at', type: 'time'},
      {name: 'minutes', type: 'number'},
      {name: 'from_station', type: 'number'},
      {name: 'to_station', type: 'number'},
      {name: 'rider', type: 'text'},
      {name: 'is_electric', type: 'boolean'},
    ],
    rows: makeRides(),
  },
  {
    name: 'stations',
    columns: [
      {name: 'id', type: 'number'},
      {name: 'name', type: 'text'},
      {name: 'district', type: 'text'},
      {name: 'docks', type: 'number'},
    ],
    rows: STATIONS.map(([name, district, docks], i) => [i + 1, name, district, docks]),
  },
  {
    name: 'weather',
    columns: [
      {name: 'day', type: 'date'},
      {name: 'high_f', type: 'number'},
      {name: 'rain_in', type: 'number'},
    ],
    rows: RAIN.map((rain, i) => [\`2026-10-\${two(i + 1)}\`, Math.round(69 - i * 0.4 - rain * 5 + ((i * 7) % 5)), rain]),
  },
];

// ============= SQL: READING =============

class SqlError extends Error {
  /** Where in the text the problem starts, and how long it is. */
  constructor(
    message: string,
    readonly at: number,
    readonly size: number,
  ) {
    super(message);
  }
}

interface Word {
  kind: 'word' | 'number' | 'string' | 'sign' | 'end';
  text: string;
  at: number;
}

type Expr =
  | {kind: 'value'; value: Value; at: number}
  | {kind: 'column'; table: string | null; name: string; at: number; size: number}
  | {kind: 'call'; name: string; args: Expr[]; isDistinct: boolean; isStar: boolean; at: number}
  | {kind: 'binary'; op: string; left: Expr; right: Expr; at: number}
  | {kind: 'not'; arg: Expr; at: number}
  | {kind: 'negative'; arg: Expr; at: number}
  | {kind: 'in'; arg: Expr; list: Expr[]; at: number}
  | {kind: 'null'; arg: Expr; isNot: boolean; at: number}
  | {kind: 'cast'; arg: Expr; to: string; at: number}
  | {kind: 'case'; arms: {when: Expr; then: Expr}[]; otherwise: Expr | null; at: number};

interface Item {
  expr: Expr | null;
  /** Table alias for \`t.*\`, or null for a plain \`*\`. */
  starOf?: string | null;
  alias: string | null;
}

interface Source {
  table: DataTable;
  alias: string;
  on: Expr | null;
  isLeft: boolean;
}

interface Statement {
  items: Item[];
  sources: Source[];
  where: Expr | null;
  groups: Expr[];
  having: Expr | null;
  orders: {expr: Expr; isDown: boolean}[];
  limit: number | null;
  isDistinct: boolean;
}

const RESERVED = new Set(['select', 'from', 'where', 'group', 'having', 'order', 'limit', 'join', 'left', 'inner', 'on', 'as', 'and', 'or', 'not', 'asc', 'desc', 'by', 'case', 'when', 'then', 'else', 'end', 'in', 'is', 'like', 'ilike', 'between', 'distinct']);
const TOKEN = /\\s+|--[^\\n]*|('(?:[^']|'')*')|(\\d+(?:\\.\\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(::|<=|>=|<>|!=|\\|\\||[-+*/%(),.<>=;])/y;

function readWords(sql: string): Word[] {
  const words: Word[] = [];
  let at = 0;
  while (at < sql.length) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(sql);
    if (!match) throw new SqlError(sql[at] === "'" ? 'This text is missing its closing quote.' : \`SQL can’t start a word with \${sql[at]}.\`, at, sql[at] === "'" ? sql.length - at : 1);
    if (match[1]) words.push({kind: 'string', text: match[1].slice(1, -1).replaceAll("''", "'"), at});
    else if (match[2]) words.push({kind: 'number', text: match[2], at});
    else if (match[3]) words.push({kind: 'word', text: match[3], at});
    else if (match[4]) words.push({kind: 'sign', text: match[4], at});
    at += match[0].length;
  }
  return [...words, {kind: 'end', text: '', at: sql.length}];
}

function closest(name: string, names: string[]): string | null {
  const distance = (a: string, b: string) => {
    let row = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      row = next;
    }
    return row[b.length];
  };
  const best = [...names].sort((a, b) => distance(name, a) - distance(name, b))[0];
  return best && distance(name, best) <= Math.max(2, Math.floor(name.length / 3)) ? best : null;
}

const FUNCTIONS = ['count', 'sum', 'avg', 'min', 'max', 'median', 'round', 'abs', 'upper', 'lower', 'length', 'coalesce', 'date_trunc', 'hour', 'dayname'];
const TOTALS = new Set(['count', 'sum', 'avg', 'min', 'max', 'median']);

class Parser {
  private index = 0;
  private readonly words: Word[];

  constructor(sql: string) {
    this.words = readWords(sql);
  }

  private get now(): Word {
    return this.words[this.index];
  }
  private is(text: string): boolean {
    return (this.now.kind === 'word' || this.now.kind === 'sign') && this.now.text.toLowerCase() === text;
  }
  private take(text: string): boolean {
    if (!this.is(text)) return false;
    this.index++;
    return true;
  }
  private expect(text: string, after: string): void {
    if (!this.take(text)) this.fail(\`Expected \${text} \${after}\`);
  }
  private fail(message: string): never {
    const {text, at, kind} = this.now;
    throw new SqlError(kind === 'end' ? \`\${message}, but the query ends here.\` : \`\${message}, not \${text}.\`, at, Math.max(1, text.length));
  }
  private name(what: string): Word {
    if (this.now.kind !== 'word' || RESERVED.has(this.now.text.toLowerCase())) this.fail(\`Expected \${what}\`);
    return this.words[this.index++];
  }

  statement(): Statement {
    if (!this.take('select')) this.fail('A query starts with select');
    const isDistinct = this.take('distinct');
    const items: Item[] = [];
    do items.push(this.item());
    while (this.take(','));
    this.expect('from', 'after the columns');
    const sources = [this.source(null, false)];
    for (;;) {
      const isLeft = this.take('left');
      if (!isLeft) this.take('inner');
      if (!this.take('join')) {
        if (isLeft) this.fail('Expected join after left');
        break;
      }
      const joined = this.source(null, isLeft);
      this.expect('on', 'after the joined table');
      sources.push({...joined, on: this.expr()});
    }
    const where = this.take('where') ? this.expr() : null;
    const groups: Expr[] = [];
    if (this.take('group')) {
      this.expect('by', 'after group');
      do groups.push(this.expr());
      while (this.take(','));
    }
    const having = this.take('having') ? this.expr() : null;
    const orders: Statement['orders'] = [];
    if (this.take('order')) {
      this.expect('by', 'after order');
      do {
        const expr = this.expr();
        const isDown = this.take('desc');
        if (!isDown) this.take('asc');
        orders.push({expr, isDown});
      } while (this.take(','));
    }
    let limit: number | null = null;
    if (this.take('limit')) {
      if (this.now.kind !== 'number') this.fail('Expected a number after limit');
      limit = Number(this.words[this.index++].text);
    }
    this.take(';');
    if (this.now.kind !== 'end') this.fail('Expected the query to end');
    return {items, sources, where, groups, having, orders, limit, isDistinct};
  }

  private item(): Item {
    if (this.take('*')) return {expr: null, starOf: null, alias: null};
    const ahead = this.words[this.index + 1];
    if (this.now.kind === 'word' && ahead.text === '.' && this.words[this.index + 2]?.text === '*') {
      const starOf = this.now.text;
      this.index += 3;
      return {expr: null, starOf, alias: null};
    }
    const expr = this.expr();
    if (this.take('as')) return {expr, alias: this.name('a name after as').text};
    const isAlias = this.now.kind === 'word' && !RESERVED.has(this.now.text.toLowerCase());
    return {expr, alias: isAlias ? this.words[this.index++].text : null};
  }

  private source(on: Expr | null, isLeft: boolean): Source {
    const word = this.name('a table name');
    const table = DATABASE.find(one => one.name === word.text.toLowerCase());
    if (!table) {
      const names = DATABASE.map(one => one.name);
      const near = closest(word.text.toLowerCase(), names);
      throw new SqlError(\`There is no table called \${word.text}. \${near ? \`Did you mean \${near}?\` : \`There are \${names.join(', ')}.\`}\`, word.at, word.text.length);
    }
    this.take('as');
    const hasAlias = this.now.kind === 'word' && !RESERVED.has(this.now.text.toLowerCase());
    return {table, alias: hasAlias ? this.words[this.index++].text.toLowerCase() : table.name, on, isLeft};
  }

  private expr(): Expr {
    let left = this.both();
    while (this.is('or')) {
      const {at} = this.words[this.index++];
      left = {kind: 'binary', op: 'or', left, right: this.both(), at};
    }
    return left;
  }
  private both(): Expr {
    let left = this.negated();
    while (this.is('and')) {
      const {at} = this.words[this.index++];
      left = {kind: 'binary', op: 'and', left, right: this.negated(), at};
    }
    return left;
  }
  private negated(): Expr {
    const {at} = this.now;
    return this.take('not') ? {kind: 'not', arg: this.negated(), at} : this.compared();
  }
  private compared(): Expr {
    const left = this.added();
    const {at, text} = this.now;
    if (['=', '<', '>', '<=', '>=', '<>', '!='].includes(text) && this.now.kind === 'sign') {
      this.index++;
      return {kind: 'binary', op: text === '!=' ? '<>' : text, left, right: this.added(), at};
    }
    if (this.take('is')) {
      const isNot = this.take('not');
      this.expect('null', 'after is');
      return {kind: 'null', arg: left, isNot, at};
    }
    const isNot = this.take('not');
    const wrap = (expr: Expr): Expr => (isNot ? {kind: 'not', arg: expr, at} : expr);
    if (this.is('like') || this.is('ilike')) {
      const op = this.words[this.index++].text.toLowerCase();
      return wrap({kind: 'binary', op, left, right: this.added(), at});
    }
    if (this.take('between')) {
      const low = this.added();
      this.expect('and', 'between the two ends');
      const high = this.added();
      return wrap({kind: 'binary', op: 'and', at, left: {kind: 'binary', op: '>=', left, right: low, at}, right: {kind: 'binary', op: '<=', left, right: high, at}});
    }
    if (this.take('in')) {
      this.expect('(', 'after in');
      const list: Expr[] = [];
      do list.push(this.expr());
      while (this.take(','));
      this.expect(')', 'after the list');
      return wrap({kind: 'in', arg: left, list, at});
    }
    if (isNot) this.fail('Expected in, like or between after not');
    return left;
  }
  private added(): Expr {
    let left = this.multiplied();
    while (this.is('+') || this.is('-') || this.is('||')) {
      const {at, text} = this.words[this.index++];
      left = {kind: 'binary', op: text, left, right: this.multiplied(), at};
    }
    return left;
  }
  private multiplied(): Expr {
    let left = this.single();
    while (this.is('*') || this.is('/') || this.is('%')) {
      const {at, text} = this.words[this.index++];
      left = {kind: 'binary', op: text, left, right: this.single(), at};
    }
    return left;
  }
  private single(): Expr {
    const {at} = this.now;
    if (this.take('-')) return {kind: 'negative', arg: this.single(), at};
    let expr = this.primary();
    while (this.take('::')) expr = {kind: 'cast', arg: expr, to: this.name('a type after ::').text.toLowerCase(), at};
    return expr;
  }
  private primary(): Expr {
    const word = this.now;
    const {at} = word;
    if (word.kind === 'number' || word.kind === 'string') {
      this.index++;
      return {kind: 'value', value: word.kind === 'number' ? Number(word.text) : word.text, at};
    }
    if (this.take('(')) {
      const inner = this.expr();
      this.expect(')', 'to close the bracket');
      return inner;
    }
    if (this.take('case')) {
      const arms: {when: Expr; then: Expr}[] = [];
      while (this.take('when')) {
        const when = this.expr();
        this.expect('then', 'after when');
        arms.push({when, then: this.expr()});
      }
      if (arms.length === 0) this.fail('Expected when after case');
      const otherwise = this.take('else') ? this.expr() : null;
      this.expect('end', 'to finish the case');
      return {kind: 'case', arms, otherwise, at};
    }
    const first = this.name('a column or value');
    const lower = first.text.toLowerCase();
    if (lower === 'null' || lower === 'true' || lower === 'false') return {kind: 'value', value: lower === 'null' ? null : lower === 'true', at};
    if (this.take('(')) {
      if (!FUNCTIONS.includes(lower)) {
        const near = closest(lower, FUNCTIONS);
        throw new SqlError(\`There is no function called \${first.text}.\${near ? \` Did you mean \${near}?\` : ''}\`, at, first.text.length);
      }
      const isStar = this.take('*');
      const isDistinct = this.take('distinct');
      const args: Expr[] = [];
      if (!isStar && !this.is(')')) {
        do args.push(this.expr());
        while (this.take(','));
      }
      this.expect(')', \`to close \${lower}\`);
      if (args.length === 0 && !isStar) throw new SqlError(\`\${lower} needs something inside its brackets.\`, at, first.text.length);
      return {kind: 'call', name: lower, args, isDistinct, isStar, at};
    }
    if (this.take('.')) {
      const second = this.name('a column name after the dot');
      return {kind: 'column', table: lower, name: second.text.toLowerCase(), at, size: second.at + second.text.length - at};
    }
    return {kind: 'column', table: null, name: lower, at, size: first.text.length};
  }
}

// ============= SQL: RUNNING =============

/** One joined row: a slice per source, or null where a left join found nothing. */
type Joined = (Value[] | null)[];

interface ResultColumn {
  name: string;
  type: ValueType;
  /** Decimal places that every number in the column shows. */
  digits: number;
}

interface Result {
  columns: ResultColumn[];
  rows: Value[][];
  /** Rows read from the tables. */
  read: number;
}

function same(a: Expr, b: Expr): boolean {
  const strip = (expr: Expr) => JSON.stringify(expr, (key, value: unknown) => (key === 'at' || key === 'size' ? undefined : value));
  return strip(a) === strip(b);
}

function childrenOf(expr: Expr): Expr[] {
  if (expr.kind === 'call') return expr.args;
  if (expr.kind === 'binary') return [expr.left, expr.right];
  if (expr.kind === 'in') return [expr.arg, ...expr.list];
  if (expr.kind === 'case') return [...expr.arms.flatMap(arm => [arm.when, arm.then]), ...(expr.otherwise ? [expr.otherwise] : [])];
  if (expr.kind === 'value' || expr.kind === 'column') return [];
  return [expr.arg];
}

function hasTotal(expr: Expr): boolean {
  return (expr.kind === 'call' && TOTALS.has(expr.name)) || childrenOf(expr).some(hasTotal);
}

function compare(a: Value, b: Value): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function utcOf(text: string): Date {
  const [year, month, day] = text.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function truncate(unit: string, text: string, at: number): string {
  if (unit === 'hour') return \`\${text.slice(0, 13)}:00\`;
  if (unit === 'day') return text.slice(0, 10);
  if (unit === 'month') return \`\${text.slice(0, 7)}-01\`;
  if (unit === 'week') {
    const date = utcOf(text);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  throw new SqlError(\`date_trunc takes 'hour', 'day', 'week' or 'month'.\`, at, 10);
}

class Runner {
  constructor(private readonly sources: Source[]) {}

  /** Finds which source and position a column name means. */
  locate(expr: Extract<Expr, {kind: 'column'}>): [number, number] {
    const found: [number, number][] = [];
    this.sources.forEach((source, i) => {
      if (expr.table !== null && source.alias !== expr.table) return;
      const position = source.table.columns.findIndex(column => column.name === expr.name);
      if (position >= 0) found.push([i, position]);
    });
    if (found.length === 1) return found[0];
    if (found.length > 1) throw new SqlError(\`\${expr.name} is in more than one table. Write \${this.sources[found[0][0]].alias}.\${expr.name} or \${this.sources[found[1][0]].alias}.\${expr.name}.\`, expr.at, expr.size);
    if (expr.table !== null && !this.sources.some(source => source.alias === expr.table)) {
      throw new SqlError(\`The query has no table called \${expr.table}. It has \${this.sources.map(source => source.alias).join(' and ')}.\`, expr.at, expr.table.length);
    }
    const names = this.sources.filter(source => expr.table === null || source.alias === expr.table).flatMap(source => source.table.columns.map(column => column.name));
    const near = closest(expr.name, names);
    throw new SqlError(\`There is no column called \${expr.name}.\${near ? \` Did you mean \${near}?\` : ''}\`, expr.at, expr.size);
  }

  /** Walks an expression once so mistakes show up even when there are no rows. */
  check(expr: Expr): void {
    if (expr.kind === 'column') this.locate(expr);
    childrenOf(expr).forEach(child => this.check(child));
  }

  value(expr: Expr, group: Joined[]): Value {
    switch (expr.kind) {
      case 'value':
        return expr.value;
      case 'column': {
        const [source, position] = this.locate(expr);
        return group[0]?.[source]?.[position] ?? null;
      }
      case 'negative': {
        const value = this.value(expr.arg, group);
        return value === null ? null : -Number(value);
      }
      case 'not': {
        const value = this.value(expr.arg, group);
        return value === null ? null : !value;
      }
      case 'null':
        return (this.value(expr.arg, group) === null) !== expr.isNot;
      case 'in': {
        const value = this.value(expr.arg, group);
        return value === null ? null : expr.list.some(item => compare(this.value(item, group), value) === 0);
      }
      case 'case': {
        const arm = expr.arms.find(one => this.value(one.when, group) === true);
        return arm ? this.value(arm.then, group) : expr.otherwise ? this.value(expr.otherwise, group) : null;
      }
      case 'cast': {
        const value = this.value(expr.arg, group);
        if (value === null) return null;
        if (expr.to === 'date') return String(value).slice(0, 10);
        if (expr.to === 'text' || expr.to === 'varchar') return String(value);
        if (expr.to === 'int' || expr.to === 'integer') return Math.round(Number(value));
        if (expr.to === 'numeric' || expr.to === 'float' || expr.to === 'double') return Number(value);
        throw new SqlError(\`Can’t turn a value into \${expr.to}. Try date, text, int or numeric.\`, expr.at, 1);
      }
      case 'binary':
        return this.binary(expr, group);
      case 'call':
        return TOTALS.has(expr.name) ? this.total(expr, group) : this.call(expr, group);
    }
  }

  private binary(expr: Extract<Expr, {kind: 'binary'}>, group: Joined[]): Value {
    const left = this.value(expr.left, group);
    if (expr.op === 'and') return left === false ? false : this.value(expr.right, group);
    if (expr.op === 'or') return left === true ? true : this.value(expr.right, group);
    const right = this.value(expr.right, group);
    if (left === null || right === null) return null;
    if (expr.op === '||') return \`\${left}\${right}\`;
    if (expr.op === 'like' || expr.op === 'ilike') {
      const pattern = String(right).replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&').replaceAll('%', '.*').replaceAll('_', '.');
      return new RegExp(\`^\${pattern}$\`, expr.op === 'ilike' ? 'i' : '').test(String(left));
    }
    const order = compare(left, right);
    if (expr.op === '=') return order === 0;
    if (expr.op === '<>') return order !== 0;
    if (expr.op === '<') return order < 0;
    if (expr.op === '>') return order > 0;
    if (expr.op === '<=') return order <= 0;
    if (expr.op === '>=') return order >= 0;
    const a = Number(left);
    const b = Number(right);
    if (Number.isNaN(a) || Number.isNaN(b)) throw new SqlError(\`\${expr.op} needs numbers on both sides.\`, expr.at, 1);
    if (expr.op === '+') return a + b;
    if (expr.op === '-') return a - b;
    if (expr.op === '*') return a * b;
    if (b === 0) return null;
    return expr.op === '/' ? a / b : a % b;
  }

  private call(expr: Extract<Expr, {kind: 'call'}>, group: Joined[]): Value {
    const args = expr.args.map(arg => this.value(arg, group));
    if (expr.name === 'coalesce') return args.find(arg => arg !== null) ?? null;
    if (args[0] === null || args[0] === undefined) return null;
    const text = String(args[0]);
    if (expr.name === 'round') {
      const scale = 10 ** Number(args[1] ?? 0);
      return Math.round(Number(args[0]) * scale) / scale;
    }
    if (expr.name === 'abs') return Math.abs(Number(args[0]));
    if (expr.name === 'upper') return text.toUpperCase();
    if (expr.name === 'lower') return text.toLowerCase();
    if (expr.name === 'length') return text.length;
    if (expr.name === 'hour') return Number(text.slice(11, 13));
    if (expr.name === 'dayname') return DAY_NAMES[utcOf(text).getUTCDay()];
    return args[1] === null || args[1] === undefined ? null : truncate(text, String(args[1]), expr.at);
  }

  private total(expr: Extract<Expr, {kind: 'call'}>, group: Joined[]): Value {
    if (expr.isStar) return group.length;
    if (hasTotal(expr.args[0])) throw new SqlError(\`\${expr.name} can’t hold another total.\`, expr.at, expr.name.length);
    let values = group.map(row => this.value(expr.args[0], [row])).filter(value => value !== null);
    if (expr.isDistinct) values = [...new Set(values)];
    if (expr.name === 'count') return values.length;
    if (values.length === 0) return null;
    if (expr.name === 'min' || expr.name === 'max') return values.reduce((best, value) => (compare(value, best) < 0 === (expr.name === 'min') ? value : best));
    const numbers = values.map(Number);
    if (numbers.some(Number.isNaN)) throw new SqlError(\`\${expr.name} needs numbers.\`, expr.at, expr.name.length);
    if (expr.name === 'median') {
      const sorted = numbers.sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    }
    const sum = numbers.reduce((left, right) => left + right, 0);
    return expr.name === 'sum' ? Math.round(sum * 1e6) / 1e6 : sum / numbers.length;
  }
}

function typeOf(values: Value[]): ValueType {
  const known = values.filter(value => value !== null);
  if (known.length > 0 && known.every(value => typeof value === 'number')) return 'number';
  if (known.length > 0 && known.every(value => typeof value === 'boolean')) return 'boolean';
  if (known.length > 0 && known.every(value => /^\\d{4}-\\d\\d-\\d\\d$/.test(String(value)))) return 'date';
  if (known.length > 0 && known.every(value => /^\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d$/.test(String(value)))) return 'time';
  return 'text';
}

function runSql(sql: string): Result {
  const query = new Parser(sql).statement();
  const runner = new Runner(query.sources);

  // Write every star out as columns.
  const items = query.items.flatMap((item): {expr: Expr; name: string}[] => {
    if (item.expr === null) {
      const from = query.sources.filter(source => item.starOf == null || source.alias === item.starOf.toLowerCase());
      if (from.length === 0) throw new SqlError(\`The query has no table called \${item.starOf}.\`, 0, 1);
      return from.flatMap(source => source.table.columns.map(column => ({expr: {kind: 'column' as const, table: source.alias, name: column.name, at: 0, size: 1}, name: column.name})));
    }
    const {expr} = item;
    return [{expr, name: item.alias ?? (expr.kind === 'column' || expr.kind === 'call' ? expr.name : 'value')}];
  });
  items.forEach(item => runner.check(item.expr));

  // \`group by 1\` and \`order by total\` can mean something in the select list.
  const resolve = (expr: Expr): Expr => {
    if (expr.kind === 'value' && typeof expr.value === 'number') {
      const item = items[expr.value - 1];
      if (!item) throw new SqlError(\`There is no column number \${expr.value}. The query returns \${items.length}.\`, expr.at, String(expr.value).length);
      return item.expr;
    }
    if (expr.kind === 'column' && expr.table === null) {
      const named = items.find(item => item.name.toLowerCase() === expr.name);
      if (named) return named.expr;
    }
    runner.check(expr);
    return expr;
  };
  const groups = query.groups.map(resolve);
  const orders = query.orders.map(order => ({...order, expr: resolve(order.expr)}));
  if (query.where) {
    runner.check(query.where);
    if (hasTotal(query.where)) throw new SqlError('where runs before totals exist. Use having for this.', query.where.at, 1);
  }
  if (query.having) runner.check(query.having);

  const isGrouped = groups.length > 0 || query.having !== null || items.some(item => hasTotal(item.expr));
  if (isGrouped) {
    const settle = (expr: Expr): void => {
      if (groups.some(group => same(group, expr)) || (expr.kind === 'call' && TOTALS.has(expr.name))) return;
      if (expr.kind === 'column') throw new SqlError(\`Add \${expr.name} to group by, or wrap it in a total like max(\${expr.name}).\`, expr.at, expr.size);
      childrenOf(expr).forEach(settle);
    };
    items.forEach(item => settle(item.expr));
    orders.forEach(order => settle(order.expr));
  }

  let joined: Joined[] = query.sources[0].table.rows.map(row => [row]);
  let read = joined.length;
  for (const source of query.sources.slice(1)) {
    runner.check(source.on!);
    read += source.table.rows.length;
    if (joined.length * source.table.rows.length > 600000) throw new SqlError('This join would compare too many rows. Filter one side first.', source.on!.at, 1);
    joined = joined.flatMap(row => {
      const matches = source.table.rows.map((other): Joined => [...row, other]).filter(pair => runner.value(source.on!, [pair]) === true);
      return matches.length === 0 && source.isLeft ? [[...row, null]] : matches;
    });
  }
  const kept = query.where ? joined.filter(row => runner.value(query.where!, [row]) === true) : joined;

  let sets: Joined[][];
  if (!isGrouped) sets = kept.map(row => [row]);
  else if (groups.length === 0) sets = [kept];
  else {
    const byKey = new Map<string, Joined[]>();
    for (const row of kept) {
      const key = JSON.stringify(groups.map(group => runner.value(group, [row])));
      const set = byKey.get(key);
      if (set) set.push(row);
      else byKey.set(key, [row]);
    }
    sets = [...byKey.values()];
  }
  if (query.having) sets = sets.filter(set => runner.value(query.having!, set) === true);

  let output = sets.map(set => ({row: items.map(item => runner.value(item.expr, set)), keys: orders.map(order => runner.value(order.expr, set))}));
  if (query.isDistinct) {
    const seen = new Set<string>();
    output = output.filter(({row}) => {
      const key = JSON.stringify(row);
      return seen.has(key) ? false : Boolean(seen.add(key));
    });
  }
  output.sort((a, b) => {
    for (let i = 0; i < orders.length; i++) {
      const order = compare(a.keys[i], b.keys[i]);
      if (order !== 0) return a.keys[i] === null || b.keys[i] === null ? order : orders[i].isDown ? -order : order;
    }
    return 0;
  });
  const rows = output.slice(0, query.limit ?? undefined).map(({row}) => row);
  const columns = items.map((item, i) => {
    const values = rows.map(row => row[i]);
    return {name: item.name, type: typeOf(values), digits: Math.max(0, ...values.map(value => (typeof value === 'number' ? (String(Math.round(value * 1e4) / 1e4).split('.')[1] ?? '').length : 0)))};
  });
  return {columns, rows, read};
}

// ============= QUERIES =============

interface Saved {
  id: string;
  name: string;
  sql: string;
}

const STARTERS: Saved[] = [
  {
    id: 'busiest',
    name: 'Busiest stations',
    sql: \`-- Where October's rides started
select s.name as station,
       count(*) as rides,
       round(avg(r.minutes), 1) as avg_minutes
from rides r
join stations s on s.id = r.from_station
group by s.name
order by rides desc\`,
  },
  {
    id: 'rain',
    name: 'Rides and rain by day',
    sql: \`select w.day,
       count(*) as rides,
       w.rain_in
from weather w
join rides r on r.started_at::date = w.day
group by w.day, w.rain_in
order by w.day\`,
  },
  {
    id: 'hours',
    name: 'Rides by hour',
    sql: \`select hour(started_at) as hour,
       count(*) as rides
from rides
where rider = 'member'
group by hour
order by hour\`,
  },
  {
    id: 'district',
    name: 'Electric share by district',
    sql: \`select s.district,
       count(*) as rides,
       round(100 * avg(case when r.is_electric then 1 else 0 end), 1)
         as electric_pct
from rides r
join stations s on s.id = r.from_station
group by s.district
order by electric_pct desc\`,
  },
  {
    id: 'long',
    name: 'Longest visitor rides',
    sql: \`select started_at, minutes, from_station, to_station
from rides
where rider = 'visitor'
  and minutes > 30
order by minutes desc
limit 50\`,
  },
];

interface Outcome {
  sql: string;
  result: Result | null;
  error: {message: string; at: number; size: number} | null;
}

function runQuery(sql: string): Outcome {
  try {
    return {sql, result: runSql(sql), error: null};
  } catch (error) {
    if (!(error instanceof SqlError)) throw error;
    return {sql, result: null, error: {message: error.message, at: error.at, size: error.size}};
  }
}

interface QueryTab {
  id: string;
  name: string;
  sql: string;
  outcome: Outcome | null;
}

function tabFrom(saved: Saved): QueryTab {
  return {id: saved.id, name: saved.name, sql: saved.sql, outcome: runQuery(saved.sql)};
}

// ============= WORDS =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDay(text: string): string {
  return \`\${MONTHS[Number(text.slice(5, 7)) - 1]} \${Number(text.slice(8, 10))}\`;
}

function showValue(value: Value, column: ResultColumn): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value !== 'number') return value;
  if (column.name.endsWith('id') || column.name === 'hour') return String(value);
  return value.toLocaleString('en-US', {minimumFractionDigits: column.digits, maximumFractionDigits: column.digits});
}

type Paint = 'keyword' | 'function' | 'string' | 'number' | 'comment' | null;
const PAINTABLE = /(--[^\\n]*)|('(?:[^']|'')*'?)|([A-Za-z_][A-Za-z0-9_]*)|(\\d+(?:\\.\\d+)?)|(\\s+|.)/gy;

function paint(sql: string): {text: string; paint: Paint}[] {
  return [...sql.matchAll(PAINTABLE)].map(match => {
    const text = match[0];
    const lower = text.toLowerCase();
    if (match[1]) return {text, paint: 'comment'};
    if (match[2]) return {text, paint: 'string'};
    if (match[3]) return {text, paint: RESERVED.has(lower) ? 'keyword' : FUNCTIONS.includes(lower) && /^\\s*\\(/.test(sql.slice(match.index + text.length)) ? 'function' : null};
    return {text, paint: match[4] ? 'number' : null};
  });
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#7D5C00, #FFD447)',
  '--color-text-accent': 'light-dark(#7D5C00, #FFD447)',
  '--color-on-accent': 'light-dark(#FFFFFF, #241B00)',
  '--color-accent-muted': 'light-dark(rgba(196, 148, 0, 0.13), rgba(255, 212, 71, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #141311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141311)',
  '--color-text-secondary': 'light-dark(#635E54, #ABA69B)',
  '--wb-yellow': '#FFD01F',
  '--wb-on-yellow': '#221A00',
  '--wb-rail': 'light-dark(#FAF9F6, #100F0D)',
  '--wb-bar': 'light-dark(#E8B400, #E6BC2E)',
  '--wb-bar-soft': 'light-dark(#F6E2A0, #5E4D17)',
  '--wb-keyword': 'light-dark(#8B5A00, #FFCB45)',
  '--wb-function': 'light-dark(#1D5FA8, #8EC2FF)',
  '--wb-string': 'light-dark(#1C7447, #82D6A5)',
  '--wb-number': 'light-dark(#A2391F, #FFA98F)',
  '--wb-comment': 'light-dark(#7A756B, #8D887E)',
  '--wb-bad': 'light-dark(#C22A2A, #FF928C)',
  '--wb-bad-wash': 'light-dark(#FFF0EF, #331B1A)',
} as CSSProperties;

/** Run is the one solid yellow control, in both modes. */
const YELLOW = {'--color-accent': 'var(--wb-yellow)', '--color-on-accent': 'var(--wb-on-yellow)'} as CSSProperties;

const ONE_VIEW = '@media (max-width: 1199px)';
const NO_RAIL = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 640px)';
const LINE = 22;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},

  // ---- rail ----
  rail: {paddingBlock: 14},
  railTitle: {fontSize: 13, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)', paddingInline: 20, paddingBlockEnd: 4},
  railGap: {paddingBlockStart: 22},
  list: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 32,
    paddingInline: 12,
    paddingBlock: 5,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  itemOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  field: {minHeight: 28, paddingInlineStart: 34, paddingBlock: 3},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  strong: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)', fontWeight: 400},
  end: {marginInlineStart: 'auto', fontSize: 13, whiteSpace: 'nowrap'},
  chevron: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: '0.15s'},
  chevronOpen: {transform: 'rotate(90deg)'},
  savedRow: {position: 'relative', display: 'flex', alignItems: 'center'},
  savedDelete: {position: 'absolute', insetInlineEnd: 4, opacity: {default: 0, ':hover': 1, ':focus-within': 1, '@media (hover: none)': 1}},
  undo: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingInline: 20, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- tabs ----
  work: {display: 'flex', flexDirection: 'column', height: {default: '100%', [PHONE]: 'auto'}, minHeight: '100%'},
  tabs: {display: 'flex', alignItems: 'stretch', flexShrink: 0, overflowX: 'auto', backgroundColor: 'var(--wb-rail)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', scrollbarWidth: 'none'},
  tab: {display: 'flex', alignItems: 'center', flexShrink: 0, height: 40, paddingInlineEnd: 6, borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)', boxSizing: 'border-box'},
  tabOn: {backgroundColor: 'var(--color-background-body)', boxShadow: 'inset 0 2px 0 var(--wb-bar)'},
  tabButton: {
    height: '100%',
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 14,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  tabButtonOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  tabAdd: {display: 'flex', alignItems: 'center', paddingInline: 8},

  // ---- editor ----
  editor: {position: 'relative', display: 'flex', flexShrink: 0, maxHeight: {default: '44vh', [PHONE]: 'none'}, overflow: 'auto', paddingBlock: 14},
  gutter: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 1,
    flexShrink: 0,
    width: {default: 52, [PHONE]: 36},
    paddingInlineEnd: {default: 16, [PHONE]: 10},
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--wb-comment)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: \`\${LINE}px\`,
    textAlign: 'end',
    userSelect: 'none',
  },
  gutterBad: {color: 'var(--wb-bad)', fontWeight: 700},
  sheet: {position: 'relative', flexGrow: 1},
  code: {margin: 0, minWidth: '100%', width: 'max-content', boxSizing: 'border-box', paddingInlineEnd: 24, fontFamily: 'var(--font-family-code)', fontSize: 14, lineHeight: \`\${LINE}px\`, whiteSpace: 'pre', tabSize: 2, pointerEvents: 'none'},
  input: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'transparent',
    caretColor: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 14,
    lineHeight: \`\${LINE}px\`,
    whiteSpace: 'pre',
    tabSize: 2,
  },
  ink: (color: string) => ({color}),
  keyword: {fontWeight: 600},
  mistake: {textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationColor: 'var(--wb-bad)', textUnderlineOffset: 4, backgroundColor: 'var(--wb-bad-wash)'},

  // ---- results ----
  results: {flexGrow: 1, flexShrink: 1, flexBasis: {default: 0, [PHONE]: 'auto'}, minHeight: 0, display: 'flex', flexDirection: 'column', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  resultBar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, flexShrink: 0, paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 10, minHeight: 52, boxSizing: 'border-box'},
  count: {fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'},
  countNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  filter: {width: {default: 180, [PHONE]: 120}},
  split: {flexGrow: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  splitTwo: {gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1fr)'},
  gridWrap: {overflow: 'auto', minHeight: 0, minWidth: 0},
  table: {width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 14, lineHeight: '20px'},
  th: {position: 'sticky', top: 0, zIndex: 1, padding: 0, backgroundColor: 'var(--color-background-body)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', textAlign: 'start', fontWeight: 400, whiteSpace: 'nowrap'},
  thButton: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    width: '100%',
    height: 36,
    lineHeight: '36px',
    paddingInline: {default: 20, [PHONE]: 16},
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  right: {justifyContent: 'flex-end', textAlign: 'end'},
  arrow: {width: 10, color: 'var(--color-text-accent)', textAlign: 'center'},
  td: {paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 7, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', whiteSpace: 'nowrap'},
  tdNull: {color: 'var(--color-text-secondary)', fontStyle: 'italic'},
  tr: {backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  more: {margin: 0, paddingInline: 20, paddingBlock: 12, fontSize: 13, color: 'var(--color-text-secondary)'},
  error: {margin: {default: 20, [PHONE]: 16}, paddingInline: 16, paddingBlock: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--wb-bad-wash)', color: 'var(--wb-bad)', fontSize: 15, lineHeight: '22px'},
  errorLine: {display: 'block', fontSize: 13, lineHeight: '18px', opacity: 0.85},
  empty: {display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingBlock: 40, paddingInline: 24},

  // ---- chart ----
  chart: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, overflow: 'auto', paddingBlock: 8, paddingInline: {default: 20, [PHONE]: 16}},
  chartSplit: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  axes: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, color: 'var(--color-text-secondary)', marginInlineStart: -8, marginBlockEnd: 6},
  bars: {display: 'flex', flexDirection: 'column', gap: 5, paddingBlockEnd: 12},
  bar: {display: 'grid', gridTemplateColumns: 'minmax(70px, 130px) minmax(0, 1fr)', columnGap: 12, alignItems: 'center', fontSize: 13, lineHeight: '20px'},
  barTrack: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  barFill: (width: string) => ({width, minWidth: 2, height: 18, borderRadius: 3, backgroundColor: 'var(--wb-bar)', flexShrink: 0}),
  plot: {position: 'relative', flexGrow: 1, minHeight: 220},
  svg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  axisText: {fontSize: 12, fill: 'var(--color-text-secondary)'},
  hotText: {fontSize: 13, fontWeight: 600, fill: 'var(--color-text-primary)'},

  dialogBody: {paddingBlock: 16},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const PAINT_INK: Record<Exclude<Paint, null>, string> = {
  keyword: 'var(--wb-keyword)',
  function: 'var(--wb-function)',
  string: 'var(--wb-string)',
  number: 'var(--wb-number)',
  comment: 'var(--wb-comment)',
};

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--wb-yellow)" />
      <g fill="none" stroke="var(--wb-on-yellow)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7.500 9.500 4.500 4.500-4.500 4.500" />
        <path d="M14.500 18.500h6" />
      </g>
    </svg>
  );
}

interface EditorProps {
  sql: string;
  error: Outcome['error'];
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (sql: string) => void;
  onRun: () => void;
}

function Editor({sql, error, inputRef, onChange, onRun}: EditorProps) {
  const lines = Math.max(8, sql.split('\\n').length + 1);
  const badLine = error ? sql.slice(0, error.at).split('\\n').length : 0;
  // Split painted words where the mistake starts and ends.
  let at = 0;
  const pieces = paint(sql).flatMap(piece => {
    const from = at;
    at += piece.text.length;
    if (!error) return [{...piece, isBad: false}];
    const start = Math.min(Math.max(error.at - from, 0), piece.text.length);
    const end = Math.min(Math.max(error.at + error.size - from, 0), piece.text.length);
    return [
      {text: piece.text.slice(0, start), paint: piece.paint, isBad: false},
      {text: piece.text.slice(start, end), paint: piece.paint, isBad: true},
      {text: piece.text.slice(end), paint: piece.paint, isBad: false},
    ].filter(part => part.text !== '');
  });
  return (
    <div {...stylex.props(s.editor)}>
      <div {...stylex.props(s.gutter)} aria-hidden="true">
        {Array.from({length: lines}, (_, i) => (
          <div key={i} {...stylex.props(i + 1 === badLine && s.gutterBad)}>
            {i + 1}
          </div>
        ))}
      </div>
      <div {...stylex.props(s.sheet)}>
        <pre {...stylex.props(s.code)} aria-hidden="true" style={{minHeight: lines * LINE}}>
          {pieces.map((piece, i) => (
            <span key={i} {...stylex.props(piece.paint !== null && s.ink(PAINT_INK[piece.paint]), piece.paint === 'keyword' && s.keyword, piece.isBad && s.mistake)}>
              {piece.text}
            </span>
          ))}
        </pre>
        <textarea
          ref={inputRef}
          aria-label="SQL"
          value={sql}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={event => onChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              onRun();
            }
          }}
          {...stylex.props(s.input)}
        />
      </div>
    </div>
  );
}

const ROW_CAP = 200;

function ResultTable({result, needle}: {result: Result; needle: string}) {
  const [sort, setSort] = useState<{index: number; isDown: boolean} | null>(null);
  const matching = needle === '' ? result.rows : result.rows.filter(row => row.some((value, i) => showValue(value, result.columns[i]).toLowerCase().includes(needle)));
  const rows = sort ? [...matching].sort((a, b) => compare(a[sort.index], b[sort.index]) * (sort.isDown ? -1 : 1)) : matching;
  const cycle = (index: number) => {
    if (sort?.index !== index) setSort({index, isDown: result.columns[index].type === 'number'});
    else setSort(sort.isDown === (result.columns[index].type === 'number') ? {index, isDown: !sort.isDown} : null);
  };
  if (rows.length === 0) {
    return (
      <div {...stylex.props(s.empty)}>
        <EmptyState title={needle ? 'No rows match' : 'No rows'} description={needle ? 'Clear the filter to see them all.' : 'The query ran, but nothing passed its conditions.'} />
      </div>
    );
  }
  return (
    <div {...stylex.props(s.gridWrap)} tabIndex={0} role="group" aria-label="Rows">
      <table {...stylex.props(s.table)}>
        <thead>
          <tr>
            {result.columns.map((column, i) => (
              <th key={i} scope="col" aria-sort={sort?.index === i ? (sort.isDown ? 'descending' : 'ascending') : 'none'} {...stylex.props(s.th)}>
                <button type="button" onClick={() => cycle(i)} {...stylex.props(s.thButton, column.type === 'number' && s.right)}>
                  {column.name}
                  {sort?.index === i && <span {...stylex.props(s.arrow)}>{sort.isDown ? '↓' : '↑'}</span>}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, ROW_CAP).map((row, n) => (
            <tr key={n} {...stylex.props(s.tr)}>
              {row.map((value, i) => (
                <td key={i} {...stylex.props(s.td, result.columns[i].type === 'number' && s.right, value === null && s.tdNull)}>
                  {showValue(value, result.columns[i])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > ROW_CAP && <p {...stylex.props(s.more)}>Showing the first {ROW_CAP} rows. Copying takes all {rows.length.toLocaleString('en-US')}.</p>}
    </div>
  );
}

function useSize(): [(element: HTMLElement | null) => void, {width: number; height: number}] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({width: 0, height: 0});
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      setSize({width: Math.floor(width), height: Math.floor(height)});
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size];
}

interface Point {
  label: string;
  value: number;
  text: string;
}

function Columns({points}: {points: Point[]}) {
  const [attach, {width, height}] = useSize();
  const [hovered, setHovered] = useState<number | null>(null);
  const top = Math.max(1, ...points.map(point => point.value));
  const bottom = height - 24;
  const slot = width / points.length;
  const bar = Math.max(2, slot - Math.min(4, slot * 0.25));
  const y = (value: number) => bottom - (Math.max(0, value) / top) * (bottom - 26);
  const peak = points.reduce((best, point, i) => (point.value > points[best].value ? i : best), 0);
  const shown = hovered ?? peak;
  const every = Math.ceil(points.length / Math.max(2, Math.floor(width / 62)));
  return (
    <div ref={attach} {...stylex.props(s.plot)}>
      {width > 0 && height > 0 && (
        <svg {...stylex.props(s.svg)} style={{position: 'absolute', inset: 0}} role="img" aria-label={\`Column chart, highest \${points[peak].text} at \${points[peak].label}\`} onPointerLeave={() => setHovered(null)}>
          <line x1="0" x2={width} y1={bottom + 0.5} y2={bottom + 0.5} stroke="var(--color-border-emphasized)" />
          {points.map((point, i) => (
            <g key={i} onPointerEnter={() => setHovered(i)}>
              <rect x={i * slot} y="0" width={slot} height={bottom} fill="transparent" />
              <rect x={i * slot + (slot - bar) / 2} y={y(point.value)} width={bar} height={Math.max(1, bottom - y(point.value))} rx={Math.min(3, bar / 3)} fill={i === shown ? 'var(--wb-bar)' : 'var(--wb-bar-soft)'} />
              {i % every === 0 && (
                <text x={i * slot + slot / 2} y={height - 6} textAnchor={i === 0 && slot < 40 ? 'start' : 'middle'} {...stylex.props(s.axisText)}>
                  {point.label}
                </text>
              )}
            </g>
          ))}
          <text x={Math.min(width - 60, Math.max(60, shown * slot + slot / 2))} y={y(points[shown].value) - 8} textAnchor="middle" pointerEvents="none" {...stylex.props(s.hotText)}>
            {points[shown].label}: {points[shown].text}
          </text>
        </svg>
      )}
    </div>
  );
}

function ResultChart({result, isBeside}: {result: Result; isBeside: boolean}) {
  const numbers = result.columns.map((column, i) => ({column, i})).filter(({column}) => column.type === 'number');
  const firstText = result.columns.findIndex(column => column.type !== 'number');
  const [picks, setPicks] = useState<{x: number; y: number} | null>(null);
  const x = picks?.x ?? Math.max(0, firstText);
  const y = picks?.y ?? numbers.find(({i, column}) => i !== x && !column.name.endsWith('id'))?.i ?? numbers[0]?.i ?? -1;

  if (y < 0 || result.rows.length === 0 || result.columns.length < 2) {
    return (
      <div {...stylex.props(s.chart, isBeside && s.chartSplit)}>
        <div {...stylex.props(s.empty)}>
          <EmptyState title="Nothing to draw" description="A chart needs a column of numbers and one to spread them over." />
        </div>
      </div>
    );
  }
  const across = result.columns[x];
  const isNamed = across.type === 'text' || across.type === 'boolean';
  const cap = isNamed ? 24 : 80;
  const points: Point[] = result.rows.slice(0, cap).map(row => ({
    label: (across.type === 'date' || across.type === 'time') && row[x] !== null ? shortDay(String(row[x])) : showValue(row[x], across),
    value: Number(row[y] ?? 0),
    text: showValue(row[y], result.columns[y]),
  }));
  const top = Math.max(1, ...points.map(point => point.value));
  return (
    <div {...stylex.props(s.chart, isBeside && s.chartSplit)}>
      <div {...stylex.props(s.axes)}>
        <Selector label="Values" isLabelHidden size="sm" variant="ghost" value={String(y)} options={numbers.map(({column, i}) => ({value: String(i), label: column.name}))} onChange={value => setPicks({x, y: Number(value)})} />
        by
        <Selector label="Across" isLabelHidden size="sm" variant="ghost" value={String(x)} options={result.columns.map((column, i) => ({value: String(i), label: column.name}))} onChange={value => setPicks({x: Number(value), y})} />
      </div>
      {isNamed ? (
        <div {...stylex.props(s.bars)}>
          {points.map((point, i) => (
            <div key={i} {...stylex.props(s.bar)}>
              <span {...stylex.props(s.clip)} title={point.label}>
                {point.label}
              </span>
              <span {...stylex.props(s.barTrack)}>
                <span {...stylex.props(s.barFill(\`calc((100% - 52px) * \${(Math.max(0, point.value) / top).toFixed(4)})\`))} />
                {point.text}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Columns points={points} />
      )}
      {result.rows.length > cap && <p {...stylex.props(s.more)}>Drawing the first {cap} rows.</p>}
    </div>
  );
}

type ViewId = 'both' | 'table' | 'chart';

interface ResultsProps {
  outcome: Outcome | null;
  isStale: boolean;
  canSplit: boolean;
}

function Results({outcome, isStale, canSplit}: ResultsProps) {
  const [view, setView] = useState<ViewId>('both');
  const [filter, setFilter] = useState('');
  const [copied, setCopied] = useState<Result | null>(null);
  if (!outcome) {
    return (
      <section {...stylex.props(s.results)}>
        <div {...stylex.props(s.empty)}>
          <EmptyState title="No result yet" description="Write a query, then press Run or Ctrl+Enter." />
        </div>
      </section>
    );
  }
  if (outcome.error || !outcome.result) {
    const {message, at} = outcome.error!;
    return (
      <section {...stylex.props(s.results)}>
        <div {...stylex.props(s.error)} role="alert">
          {message}
          <span {...stylex.props(s.errorLine)}>Line {outcome.sql.slice(0, at).split('\\n').length}</span>
        </div>
      </section>
    );
  }
  const {result} = outcome;
  const shown = !canSplit && view === 'both' ? 'table' : view;
  const copy = () => {
    const cell = (value: Value) => (value === null ? '' : /[",\\n]/.test(String(value)) ? \`"\${String(value).replaceAll('"', '""')}"\` : String(value));
    const csv = [result.columns.map(column => column.name), ...result.rows].map(row => row.map(cell).join(',')).join('\\n');
    void navigator.clipboard?.writeText(csv).catch(() => undefined);
    setCopied(result);
  };
  return (
    <section {...stylex.props(s.results)} aria-label="Result">
      <div {...stylex.props(s.resultBar)}>
        <Heading level={2} xstyle={s.count}>
          {result.rows.length.toLocaleString('en-US')} {result.rows.length === 1 ? 'row' : 'rows'}
        </Heading>
        <span {...stylex.props(s.countNote)} aria-live="polite">
          {isStale ? 'Edited since this ran' : \`from \${result.read.toLocaleString('en-US')} read\`}
        </span>
        {shown !== 'chart' && (
          <div {...stylex.props(s.filter)}>
            <TextInput label="Filter rows" isLabelHidden size="sm" placeholder="Filter rows" startIcon={SearchIcon} value={filter} onChange={setFilter} hasClear />
          </div>
        )}
        <IconButton label={copied === result ? 'Copied' : 'Copy as CSV'} size="sm" variant="ghost" icon={<Icon icon={copied === result ? CheckIcon : CopyIcon} size="sm" />} onClick={copy} />
        <SegmentedControl label="Result view" size="sm" value={shown} onChange={value => setView(value as ViewId)}>
          <SegmentedControlItem value="table" label="Table" />
          <SegmentedControlItem value="chart" label="Chart" />
          {canSplit && <SegmentedControlItem value="both" label="Both" />}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.split, shown === 'both' && s.splitTwo)}>
        {shown !== 'chart' && <ResultTable result={result} needle={filter.trim().toLowerCase()} />}
        {shown !== 'table' && <ResultChart result={result} isBeside={shown === 'both'} />}
      </div>
    </section>
  );
}

interface BrowserProps {
  saved: Saved[];
  openId: string;
  onInsert: (text: string) => void;
  onPreview: (table: string) => void;
  onOpen: (saved: Saved) => void;
  onSaved: (saved: Saved[]) => void;
}

function Browser({saved, openId, onInsert, onPreview, onOpen, onSaved}: BrowserProps) {
  const [open, setOpen] = useState<string[]>(['rides', 'stations']);
  const [removed, setRemoved] = useState<{query: Saved; index: number} | null>(null);
  return (
    <div {...stylex.props(s.rail)}>
      <Heading level={2} xstyle={s.railTitle}>
        Tables
      </Heading>
      <ul {...stylex.props(s.list)}>
        {DATABASE.map(table => {
          const isOpen = open.includes(table.name);
          return (
            <li key={table.name}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter(name => name !== table.name) : [...open, table.name])} {...stylex.props(s.item)}>
                <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                  <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />
                </span>
                <span {...stylex.props(s.strong)}>{table.name}</span>
                <span {...stylex.props(s.soft, s.end)}>{table.rows.length.toLocaleString('en-US')} rows</span>
              </button>
              {isOpen && (
                <ul {...stylex.props(s.list)} style={{paddingInline: 0, paddingBlockEnd: 4}}>
                  {table.columns.map(column => (
                    <li key={column.name}>
                      <button type="button" title={\`Insert \${column.name}\`} onClick={() => onInsert(column.name)} {...stylex.props(s.item, s.field)}>
                        <span {...stylex.props(s.clip)}>{column.name}</span>
                        <span {...stylex.props(s.soft, s.end)}>{column.type}</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <button type="button" onClick={() => onPreview(table.name)} {...stylex.props(s.item, s.field)}>
                      <span style={{color: 'var(--color-text-accent)'}}>Show the rows</span>
                    </button>
                  </li>
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <Heading level={2} xstyle={[s.railTitle, s.railGap]}>
        Saved queries
      </Heading>
      <ul {...stylex.props(s.list)}>
        {saved.map((query, index) => (
          <li key={query.id} {...stylex.props(s.savedRow)}>
            <button type="button" aria-current={query.id === openId || undefined} onClick={() => onOpen(query)} {...stylex.props(s.item, query.id === openId && s.itemOn)}>
              <span {...stylex.props(s.clip)}>{query.name}</span>
            </button>
            <span {...stylex.props(s.savedDelete)}>
              <IconButton
                label={\`Delete \${query.name}\`}
                size="sm"
                variant="ghost"
                icon={<Icon icon={Trash2Icon} size="sm" color="secondary" />}
                onClick={() => {
                  setRemoved({query, index});
                  onSaved(saved.filter(one => one.id !== query.id));
                }}
              />
            </span>
          </li>
        ))}
      </ul>
      {removed && (
        <div {...stylex.props(s.undo)} role="status">
          <span {...stylex.props(s.clip)}>Deleted {removed.query.name}</span>
          <Button
            label="Undo"
            size="sm"
            variant="ghost"
            onClick={() => {
              onSaved([...saved.slice(0, removed.index), removed.query, ...saved.slice(removed.index)]);
              setRemoved(null);
            }}
          />
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function SqlQueryWorkbench() {
  const canSplit = !useMediaQuery(ONE_VIEW.replace('@media ', ''));
  const hasRail = !useMediaQuery(NO_RAIL.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [saved, setSaved] = useState(STARTERS);
  const firstTabs = useMemo(() => STARTERS.slice(0, 2).map(tabFrom), []);
  const [tabs, setTabs] = useState<QueryTab[]>(firstTabs);
  const [tabId, setTabId] = useState('busiest');
  const [serial, setSerial] = useState(1);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [saveName, setSaveName] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const openTab = useRef<HTMLDivElement>(null);

  const tab = tabs.find(one => one.id === tabId) ?? tabs[0];
  const original = saved.find(query => query.id === tab.id);
  const isEdited = original !== undefined && original.sql !== tab.sql;
  // A tab opened from the list can land outside a narrow tab strip.
  useEffect(() => {
    openTab.current?.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }, [tabId]);
  const patch = (change: Partial<QueryTab>) => setTabs(list => list.map(one => (one.id === tab.id ? {...one, ...change} : one)));
  const run = () => patch({outcome: runQuery(tab.sql)});

  const addTab = (next: QueryTab) => {
    setTabs([...tabs, next]);
    setTabId(next.id);
    setSerial(serial + 1);
    setIsBrowsing(false);
  };
  const openSaved = (query: Saved) => {
    if (tabs.some(one => one.id === query.id)) setTabId(query.id);
    else addTab(tabFrom(query));
    setIsBrowsing(false);
  };
  const blank = (): QueryTab => ({id: \`tab-\${serial}\`, name: 'New query', sql: '', outcome: null});
  const closeTab = (id: string) => {
    const index = tabs.findIndex(one => one.id === id);
    const left = tabs.filter(one => one.id !== id);
    if (left.length === 0) {
      const next = blank();
      setTabs([next]);
      setTabId(next.id);
      setSerial(serial + 1);
      return;
    }
    setTabs(left);
    if (id === tab.id) setTabId(left[Math.min(index, left.length - 1)].id);
  };
  const insert = (text: string) => {
    const element = input.current;
    const start = element?.selectionStart ?? tab.sql.length;
    const end = element?.selectionEnd ?? start;
    patch({sql: tab.sql.slice(0, start) + text + tab.sql.slice(end)});
    setIsBrowsing(false);
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + text.length, start + text.length);
    });
  };
  const preview = (table: string) => {
    const sql = \`select *\\nfrom \${table}\\nlimit 100\`;
    addTab({id: \`tab-\${serial}\`, name: table, sql, outcome: runQuery(sql)});
  };
  const save = () => {
    // A saved query keeps its name; a new one needs one first.
    if (original) setSaved(saved.map(query => (query.id === original.id ? {...query, sql: tab.sql} : query)));
    else setSaveName(tab.name === 'New query' ? '' : tab.name);
  };
  const saveAs = () => {
    const name = (saveName ?? '').trim();
    if (name === '') return;
    setSaved([...saved, {id: tab.id, name, sql: tab.sql}]);
    patch({name});
    setSaveName(null);
  };

  const browser = <Browser saved={saved} openId={tab.id} onInsert={insert} onPreview={preview} onOpen={openSaved} onSaved={setSaved} />;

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
                  Harbor Bikes
                </Heading>
              </div>
              {!hasRail && <IconButton label="Tables and saved queries" variant="ghost" icon={<Icon icon={DatabaseIcon} size="sm" />} onClick={() => setIsBrowsing(true)} />}
              {isPhone ? (
                <IconButton label="Save" variant="ghost" isDisabled={tab.sql.trim() === '' || (original !== undefined && !isEdited)} icon={<Icon icon={BookmarkIcon} size="sm" />} onClick={save} />
              ) : (
                <Button label={original && !isEdited ? 'Saved' : 'Save'} variant="ghost" isDisabled={tab.sql.trim() === '' || (original !== undefined && !isEdited)} icon={<Icon icon={BookmarkIcon} size="sm" />} onClick={save} />
              )}
              <span style={YELLOW}>
                <Button label="Run" variant="primary" isDisabled={tab.sql.trim() === ''} tooltip="Ctrl+Enter" icon={<Icon icon={PlayIcon} size="sm" />} onClick={run} />
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={268} padding={0} label="Tables and saved queries" style={{backgroundColor: 'var(--wb-rail)'}}>
              {browser}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={isPhone} role="main" label="Query">
            <div {...stylex.props(s.work)}>
              <div {...stylex.props(s.tabs)} role="group" aria-label="Open queries">
                {tabs.map(one => {
                  const isOn = one.id === tab.id;
                  return (
                    <div key={one.id} ref={isOn ? openTab : undefined} {...stylex.props(s.tab, isOn && s.tabOn)}>
                      <button type="button" aria-current={isOn || undefined} onClick={() => setTabId(one.id)} {...stylex.props(s.tabButton, isOn && s.tabButtonOn)}>
                        {one.name}
                      </button>
                      <IconButton label={\`Close \${one.name}\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="xsm" color="secondary" />} onClick={() => closeTab(one.id)} />
                    </div>
                  );
                })}
                <div {...stylex.props(s.tabAdd)}>
                  <IconButton label="New query" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => addTab(blank())} />
                </div>
              </div>
              <Editor key={tab.id} sql={tab.sql} error={tab.outcome?.sql === tab.sql ? tab.outcome.error : null} inputRef={input} onChange={sql => patch({sql})} onRun={run} />
              <Results key={\`\${tab.id}-result\`} outcome={tab.outcome} isStale={tab.outcome !== null && tab.outcome.sql !== tab.sql} canSplit={canSplit} />
            </div>
          </LayoutContent>
        }
      />
      {!hasRail && (
        <Drawer isOpen={isBrowsing} onOpenChange={setIsBrowsing} side="start" width={300} padding={0} label="Tables and saved queries">
          {browser}
        </Drawer>
      )}
      <Dialog isOpen={saveName !== null} onOpenChange={isOpen => !isOpen && setSaveName(null)} width={400} purpose="form">
        <DialogHeader title="Save query" onOpenChange={() => setSaveName(null)} />
        <div {...stylex.props(s.dialogBody)}>
          <TextInput label="Name" width="100%" hasAutoFocus value={saveName ?? ''} onChange={setSaveName} onEnter={saveAs} placeholder="Weekend rides" />
        </div>
        <div {...stylex.props(s.dialogActions)}>
          <Button label="Cancel" variant="ghost" onClick={() => setSaveName(null)} />
          <Button label="Save" variant="primary" isDisabled={(saveName ?? '').trim() === ''} onClick={saveAs} />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};