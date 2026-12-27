var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Activation review: an analytics notebook.
 *
 * Frame: Layout height="fill". 56px header | 264px outline rail | one 880px
 * document column of cells (text, inputs, SQL, chart, table).
 *
 * The SQL runs. A small interpreter below handles SELECT, WHERE, GROUP BY,
 * ORDER BY and LIMIT over two fixture tables and over the result of any other
 * SQL cell, so editing a query changes the chart beneath it. Cells run in
 * dependency order, not page order, which is why reordering is always safe.
 *
 * Interaction contract:
 *   Cmd/Ctrl+Enter     run the focused SQL cell and everything that reads it
 *   changing an input  reruns the cells that use it
 *   editing SQL        marks that cell and its readers stale until they run
 *   drag in outline    reorders cells; Alt+Up / Alt+Down does the same
 *   Report view        hides code and controls for reading
 *
 * Responsive contract:
 *   >=1080px  outline rail | document
 *   <1080px   document only; cell menus still move cells
 *   <640px    page name shortens; chart redraws at its real width; code and
 *             wide results scroll inside their own cell
 *
 * Fixture policy: fixed rows, no clock, no randomness.
 */

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChartLineIcon,
  CheckIcon,
  CircleAlertIcon,
  CodeIcon,
  DatabaseIcon,
  GripVerticalIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  TableIcon,
  Trash2Icon,
  TypeIcon,
} from 'lucide-react';

// ============= WAREHOUSE =============

type Value = string | number | null;
type Row = Record<string, Value>;
interface Frame {
  columns: string[];
  rows: Row[];
}

const WEEKS = [
  '2026-05-04',
  '2026-05-11',
  '2026-05-18',
  '2026-05-25',
  '2026-06-01',
  '2026-06-08',
  '2026-06-15',
  '2026-06-22',
];
const REGIONS = ['AMER', 'EMEA', 'APAC'];

/** Weekly signups by region, then activation rate in tenths of a percent. */
const SIGNUPS: Record<string, Record<string, {signups: number[]; rate: number[]}>> = {
  self_serve: {
    AMER: {
      signups: [612, 634, 655, 641, 688, 702, 731, 764],
      rate: [351, 358, 356, 372, 391, 412, 426, 441],
    },
    EMEA: {
      signups: [418, 431, 440, 452, 447, 471, 489, 503],
      rate: [338, 341, 352, 350, 377, 398, 407, 419],
    },
    APAC: {
      signups: [254, 261, 249, 278, 290, 301, 322, 340],
      rate: [322, 318, 327, 331, 329, 341, 338, 346],
    },
  },
  sales_assisted: {
    AMER: {
      signups: [104, 98, 112, 107, 115, 109, 121, 118],
      rate: [558, 561, 549, 566, 571, 578, 569, 584],
    },
    EMEA: {
      signups: [71, 76, 69, 74, 81, 77, 83, 86],
      rate: [532, 541, 538, 529, 546, 551, 560, 556],
    },
    APAC: {
      signups: [38, 35, 41, 44, 39, 47, 45, 52],
      rate: [512, 520, 507, 524, 518, 531, 527, 535],
    },
  },
};

const STEPS = [
  'Create a workspace',
  'Connect a source',
  'Run a first report',
  'Invite a teammate',
  'Run three reports',
];
const STEP_KEEP: Record<string, number[]> = {
  AMER: [0.962, 0.811, 0.874, 0.668, 0.951],
  EMEA: [0.957, 0.794, 0.861, 0.641, 0.944],
  APAC: [0.948, 0.752, 0.838, 0.566, 0.929],
};
const STEP_START: Record<string, number> = {AMER: 3526, EMEA: 2362, APAC: 1531};

const TABLES: Record<string, Frame> = {
  signups: {
    columns: ['cohort_week', 'week_no', 'channel', 'region', 'signups', 'activated'],
    rows: Object.entries(SIGNUPS).flatMap(([channel, regions]) =>
      Object.entries(regions).flatMap(([region, data]) =>
        WEEKS.map((week, i) => ({
          cohort_week: week,
          week_no: i + 1,
          channel,
          region,
          signups: data.signups[i],
          activated: Math.round((data.signups[i] * data.rate[i]) / 1000),
        })),
      ),
    ),
  },
  onboarding: {
    columns: ['step_no', 'step', 'region', 'entered', 'completed'],
    rows: REGIONS.flatMap(region => {
      let entered = STEP_START[region];
      return STEPS.map((step, i) => {
        const completed = Math.round(entered * STEP_KEEP[region][i]);
        const row = {step_no: i + 1, step, region, entered, completed};
        entered = completed;
        return row;
      });
    }),
  },
};

interface Params {
  regions: string[];
  weeks: string;
}

// ============= SQL =============

class SqlError extends Error {
  start: number;
  end: number;
  constructor(message: string, start: number, end: number) {
    super(message);
    this.start = start;
    this.end = end;
  }
}

type TokenKind = 'word' | 'number' | 'string' | 'param' | 'symbol' | 'comment' | 'space' | 'bad';
interface SqlToken {
  kind: TokenKind;
  text: string;
  start: number;
}

const LEX =
  /(--[^\\n]*)|(\\s+)|('(?:[^']|'')*')|(\\{\\{\\s*\\w+\\s*\\}\\})|(\\d+(?:\\.\\d+)?)|([A-Za-z_]\\w*)|(<=|>=|<>|!=|[=<>+\\-*/(),;])|([\\s\\S])/g;
const KINDS: TokenKind[] = [
  'comment',
  'space',
  'string',
  'param',
  'number',
  'word',
  'symbol',
  'bad',
];

function lex(sql: string): SqlToken[] {
  return [...sql.matchAll(LEX)].map(match => ({
    kind: KINDS[match.slice(1).findIndex(group => group !== undefined)],
    text: match[0],
    start: match.index,
  }));
}

const KEYWORDS = new Set(
  'select from where group by order limit as and or not in asc desc'.split(' '),
);
const AGGREGATES = new Set(['sum', 'count', 'avg', 'min', 'max']);
const SCALARS = new Set(['round', 'upper', 'lower']);

type Expr = {at: SqlToken} & (
  | {op: 'value'; value: Value}
  | {op: 'param'; name: string}
  | {op: 'column'; name: string}
  | {op: 'star'}
  | {op: 'not'; arg: Expr}
  | {op: 'binary'; symbol: string; left: Expr; right: Expr}
  | {op: 'in'; left: Expr; list: Expr[]}
  | {op: 'call'; name: string; args: Expr[]}
);

interface Select {
  items: Array<{expr: Expr; name: string}>;
  from: SqlToken;
  where: Expr | null;
  groupBy: Expr[];
  orderBy: Array<{expr: Expr; isDesc: boolean}>;
  limit: number | null;
}

function parseSql(sql: string): Select {
  const tokens = lex(sql).filter(t => t.kind !== 'space' && t.kind !== 'comment');
  const end: SqlToken = {kind: 'symbol', text: '', start: sql.trimEnd().length};
  let i = 0;
  const peek = () => tokens[i] ?? end;
  const isNext = (text: string) => peek().text.toLowerCase() === text;
  const fail = (message: string, token = peek()): never => {
    throw new SqlError(message, token.start, token.start + Math.max(1, token.text.length));
  };
  const accept = (text: string) => (isNext(text) ? Boolean(++i) : false);
  const expect = (text: string) =>
    accept(text) ||
    fail(
      peek() === end
        ? \`The query ends early. Expected \${text.toUpperCase()}.\`
        : \`Expected \${text.toUpperCase()} here, found “\${peek().text}”.\`,
    );

  function primary(): Expr {
    const at = peek();
    i++;
    if (at.kind === 'number') {
      return {at, op: 'value', value: Number(at.text)};
    }
    if (at.kind === 'string') {
      return {at, op: 'value', value: at.text.slice(1, -1).replaceAll("''", "'")};
    }
    if (at.kind === 'param') {
      return {at, op: 'param', name: at.text.replace(/[{}\\s]/g, '')};
    }
    if (at.text === '*') {
      return {at, op: 'star'};
    }
    if (at.text === '(') {
      const inner = or();
      expect(')');
      return inner;
    }
    if (at.kind === 'word' && !KEYWORDS.has(at.text.toLowerCase())) {
      if (!accept('(')) {
        return {at, op: 'column', name: at.text};
      }
      const name = at.text.toLowerCase();
      if (!AGGREGATES.has(name) && !SCALARS.has(name)) {
        fail(\`There is no function called \${at.text}.\`, at);
      }
      const args = [or()];
      while (accept(',')) {
        args.push(or());
      }
      expect(')');
      return {at, op: 'call', name, args};
    }
    i--;
    return fail(at === end ? 'The query ends early.' : \`Did not expect “\${at.text}” here.\`);
  }
  const chain =
    (next: () => Expr, symbols: string[]): (() => Expr) =>
    () => {
      let left = next();
      while (symbols.includes(peek().text.toLowerCase())) {
        const at = peek();
        i++;
        left = {at, op: 'binary', symbol: at.text.toLowerCase(), left, right: next()};
      }
      return left;
    };
  const product = chain(primary, ['*', '/']);
  const sum = chain(product, ['+', '-']);
  function compare(): Expr {
    const at = peek();
    if (accept('not')) {
      return {at, op: 'not', arg: compare()};
    }
    const left = sum();
    const isNegated = accept('not');
    if (accept('in')) {
      expect('(');
      const list = [or()];
      while (accept(',')) {
        list.push(or());
      }
      expect(')');
      const test: Expr = {at, op: 'in', left, list};
      return isNegated ? {at, op: 'not', arg: test} : test;
    }
    const symbol = peek();
    if (['=', '<>', '!=', '<', '>', '<=', '>='].includes(symbol.text)) {
      i++;
      return {at: symbol, op: 'binary', symbol: symbol.text, left, right: sum()};
    }
    return left;
  }
  const and = chain(compare, ['and']);
  function or(): Expr {
    return chain(and, ['or'])();
  }
  const listOf = <T,>(read: () => T): T[] => {
    const list = [read()];
    while (accept(',')) {
      list.push(read());
    }
    return list;
  };

  expect('select');
  const items = listOf(() => {
    const expr = or();
    let name = expr.op === 'column' ? expr.name : expr.op === 'call' ? expr.name : 'value';
    if (accept('as')) {
      name = peek().kind === 'word' ? peek().text : fail('Name the column after AS.');
      i++;
    }
    return {expr, name};
  });
  expect('from');
  const from = peek().kind === 'word' ? peek() : fail('Name a table after FROM.');
  i++;
  const where = accept('where') ? or() : null;
  const groupBy = accept('group') && expect('by') ? listOf(or) : [];
  const orderBy =
    accept('order') && expect('by')
      ? listOf(() => {
          const expr = or();
          const isDesc = accept('desc');
          if (!isDesc) {
            accept('asc');
          }
          return {expr, isDesc};
        })
      : [];
  let limit: number | null = null;
  if (accept('limit')) {
    limit = peek().kind === 'number' ? Number(peek().text) : fail('LIMIT needs a number.');
    i++;
  }
  accept(';');
  if (peek() !== end) {
    fail(\`Did not expect “\${peek().text}” here.\`);
  }
  return {items, from, where, groupBy, orderBy, limit};
}

function hasAggregate(expr: Expr): boolean {
  switch (expr.op) {
    case 'call':
      return AGGREGATES.has(expr.name) || expr.args.some(hasAggregate);
    case 'binary':
      return hasAggregate(expr.left) || hasAggregate(expr.right);
    case 'not':
      return hasAggregate(expr.arg);
    case 'in':
      return hasAggregate(expr.left);
    default:
      return false;
  }
}

function compareValues(a: Value, b: Value): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''));
}

function runSql(sql: string, tables: Record<string, Frame>, params: Params): Frame {
  const query = parseSql(sql);
  const table = tables[query.from.text];
  const at = (token: SqlToken, message: string) =>
    new SqlError(message, token.start, token.start + token.text.length);
  if (!table) {
    throw at(
      query.from,
      \`There is no table called \${query.from.text}. Try \${Object.keys(tables).join(', ')}.\`,
    );
  }

  const paramValues = (expr: Expr): Value[] | null => {
    if (expr.op !== 'param') {
      return null;
    }
    if (expr.name === 'regions') {
      return params.regions;
    }
    if (expr.name === 'weeks') {
      return [Number(params.weeks)];
    }
    throw at(expr.at, \`There is no input called \${expr.name}. Try regions or weeks.\`);
  };

  function evaluate(expr: Expr, row: Row, group: Row[]): Value {
    switch (expr.op) {
      case 'value':
        return expr.value;
      case 'param':
        return paramValues(expr)![0] ?? null;
      case 'star':
        throw at(expr.at, 'Use * only on its own or inside COUNT.');
      case 'column':
        if (!(expr.name in row)) {
          if (table.columns.includes(expr.name)) {
            return null;
          }
          throw at(expr.at, \`\${query.from.text} has no column called \${expr.name}.\`);
        }
        return row[expr.name];
      case 'not':
        return evaluate(expr.arg, row, group) ? 0 : 1;
      case 'in': {
        const left = evaluate(expr.left, row, group);
        const list = expr.list.flatMap(x => paramValues(x) ?? [evaluate(x, row, group)]);
        return list.includes(left) ? 1 : 0;
      }
      case 'binary': {
        const a = evaluate(expr.left, row, group);
        if (expr.symbol === 'and') {
          return a && evaluate(expr.right, row, group) ? 1 : 0;
        }
        if (expr.symbol === 'or') {
          return a || evaluate(expr.right, row, group) ? 1 : 0;
        }
        const b = evaluate(expr.right, row, group);
        switch (expr.symbol) {
          case '+':
            return Number(a) + Number(b);
          case '-':
            return Number(a) - Number(b);
          case '*':
            return Number(a) * Number(b);
          case '/':
            return Number(b) === 0 ? null : Number(a) / Number(b);
          case '=':
            return a === b ? 1 : 0;
          case '<>':
          case '!=':
            return a !== b ? 1 : 0;
          case '<':
            return compareValues(a, b) < 0 ? 1 : 0;
          case '>':
            return compareValues(a, b) > 0 ? 1 : 0;
          case '<=':
            return compareValues(a, b) <= 0 ? 1 : 0;
          default:
            return compareValues(a, b) >= 0 ? 1 : 0;
        }
      }
      case 'call': {
        const [arg, digits] = expr.args;
        if (!AGGREGATES.has(expr.name)) {
          const value = evaluate(arg, row, group);
          if (expr.name === 'round') {
            const scale = 10 ** (digits ? Number(evaluate(digits, row, group)) : 0);
            return value === null ? null : Math.round(Number(value) * scale) / scale;
          }
          return expr.name === 'upper' ? String(value).toUpperCase() : String(value).toLowerCase();
        }
        if (expr.name === 'count' && arg.op === 'star') {
          return group.length;
        }
        const values = group.map(x => evaluate(arg, x, [x])).filter(x => x !== null);
        if (expr.name === 'count') {
          return values.length;
        }
        if (values.length === 0) {
          return null;
        }
        if (expr.name === 'min' || expr.name === 'max') {
          const sorted = [...values].sort(compareValues);
          return expr.name === 'min' ? sorted[0] : sorted[sorted.length - 1];
        }
        const total = values.reduce<number>((sum, x) => sum + Number(x), 0);
        return expr.name === 'sum' ? total : total / values.length;
      }
    }
  }

  const items = query.items.flatMap(item =>
    item.expr.op === 'star'
      ? table.columns.map(name => ({
          expr: {at: item.expr.at, op: 'column', name} as Expr,
          name,
        }))
      : [item],
  );
  // Resolve every name once, so an empty result still reports a typo.
  const probe: Row = Object.fromEntries(table.columns.map(name => [name, 0]));
  items.forEach(item => evaluate(item.expr, probe, [probe]));

  const {where} = query;
  if (where) {
    evaluate(where, probe, [probe]);
  }
  const kept = where ? table.rows.filter(row => evaluate(where, row, [row])) : table.rows;
  // GROUP BY 1 means the first selected column; an alias works too.
  const keys = query.groupBy.map(expr =>
    expr.op === 'value'
      ? (items[Number(expr.value) - 1]?.expr ?? expr)
      : expr.op === 'column' && !table.columns.includes(expr.name)
        ? (items.find(item => item.name === expr.name)?.expr ?? expr)
        : expr,
  );
  let groups: Row[][];
  if (keys.length > 0) {
    const byKey = new Map<string, Row[]>();
    for (const row of kept) {
      const key = JSON.stringify(keys.map(expr => evaluate(expr, row, [row])));
      byKey.set(key, [...(byKey.get(key) ?? []), row]);
    }
    groups = [...byKey.values()];
  } else if (items.some(item => hasAggregate(item.expr))) {
    groups = [kept];
  } else {
    groups = kept.map(row => [row]);
  }

  let output = groups.map(group => {
    const first = group[0] ?? {};
    const row: Row = Object.fromEntries(
      items.map(item => [item.name, evaluate(item.expr, first, group)]),
    );
    const order = query.orderBy.map(({expr}) =>
      expr.op === 'value'
        ? row[items[Number(expr.value) - 1]?.name]
        : expr.op === 'column' && expr.name in row
          ? row[expr.name]
          : evaluate(expr, first, group),
    );
    return {row, order};
  });
  output = [...output].sort((a, b) => {
    for (let i = 0; i < a.order.length; i++) {
      const d = compareValues(a.order[i], b.order[i]);
      if (d !== 0) {
        return query.orderBy[i].isDesc ? -d : d;
      }
    }
    return 0;
  });
  return {
    columns: items.map(item => item.name),
    rows: output.slice(0, query.limit ?? undefined).map(x => x.row),
  };
}

/** Names a query reads: its table, and any inputs. */
function readsOf(sql: string): {table: string | null; params: string[]} {
  const tokens = lex(sql).filter(t => t.kind !== 'space' && t.kind !== 'comment');
  const from = tokens.findIndex(t => t.text.toLowerCase() === 'from');
  return {
    table: from >= 0 ? (tokens[from + 1]?.text ?? null) : null,
    params: tokens.filter(t => t.kind === 'param').map(t => t.text.replace(/[{}\\s]/g, '')),
  };
}

// ============= NOTEBOOK =============

type Cell = {id: string} & (
  | {kind: 'text'; markdown: string}
  | {kind: 'inputs'}
  | {kind: 'sql'; name: string; sql: string}
  | {kind: 'chart'; title: string; source: string; metric: string; mark: 'line' | 'bar'}
  | {kind: 'table'; title: string; source: string}
);
type CellKind = Cell['kind'];

const INITIAL_CELLS: Cell[] = [
  {
    id: 'intro',
    kind: 'text',
    markdown:
      '## Did the new invite step help?\\n\\nOn May 25 we moved *Invite a teammate* into the first session. This notebook checks whether more new workspaces reach **activation**: three reports run within seven days of signing up.',
  },
  {id: 'inputs', kind: 'inputs'},
  {
    id: 'trend',
    kind: 'chart',
    title: 'Activation by signup week',
    source: 'cohorts',
    metric: 'activation_pct',
    mark: 'line',
  },
  {
    id: 'cohorts',
    kind: 'sql',
    name: 'cohorts',
    sql: \`-- Week-one activation for each signup cohort
SELECT
  cohort_week,
  channel,
  SUM(signups) AS signups,
  SUM(activated) AS activated,
  ROUND(100 * SUM(activated) / SUM(signups), 1) AS activation_pct
FROM signups
WHERE region IN ({{regions}})
  AND week_no > 8 - {{weeks}}
GROUP BY cohort_week, channel
ORDER BY cohort_week, channel DESC\`,
  },
  {
    id: 'why',
    kind: 'text',
    markdown:
      '## Where people stop\\n\\nThe same signups, followed through onboarding. Each step counts only the workspaces that finished the one before it.',
  },
  {
    id: 'steps',
    kind: 'sql',
    name: 'steps',
    sql: \`SELECT
  step,
  SUM(entered) AS entered,
  SUM(completed) AS completed,
  ROUND(100 * SUM(completed) / SUM(entered), 1) AS finish_pct
FROM onboarding
WHERE region IN ({{regions}})
GROUP BY step
ORDER BY MIN(step_no)\`,
  },
  {id: 'funnel', kind: 'table', title: 'Onboarding steps', source: 'steps'},
  {
    id: 'next',
    kind: 'text',
    markdown:
      '## Recommendation\\n\\nIt helped. Self-serve activation has risen every week since the change, while sales-assisted signups, who never saw the new step, barely moved.\\n\\n- Keep the invite step where it is for AMER and EMEA.\\n- Hold it back in APAC until the invite email is translated. It is the weakest step there by a wide margin.\\n- Look at *Connect a source* next. It loses more people than any step except the invite.',
  },
];

const KIND_META: Record<CellKind, {label: string; icon: typeof CodeIcon}> = {
  text: {label: 'Text', icon: TypeIcon},
  inputs: {label: 'Inputs', icon: SlidersHorizontalIcon},
  sql: {label: 'SQL', icon: DatabaseIcon},
  chart: {label: 'Chart', icon: ChartLineIcon},
  table: {label: 'Table', icon: TableIcon},
};

function titleOf(cell: Cell): string {
  switch (cell.kind) {
    case 'text':
      return cell.markdown.split('\\n')[0].replace(/^#+\\s*/, '') || 'Empty text';
    case 'inputs':
      return 'Inputs';
    case 'sql':
      return cell.name;
    default:
      return cell.title;
  }
}

/** IDs of the cells this one reads. */
function parentsOf(cell: Cell, cells: Cell[]): string[] {
  const bySqlName = (name: string | null) =>
    cells.filter(c => c.kind === 'sql' && c.name === name && c.id !== cell.id).map(c => c.id);
  if (cell.kind === 'sql') {
    const reads = readsOf(cell.sql);
    const inputs = reads.params.length > 0 ? cells.filter(c => c.kind === 'inputs') : [];
    return [...inputs.map(c => c.id), ...bySqlName(reads.table)];
  }
  return cell.kind === 'chart' || cell.kind === 'table' ? bySqlName(cell.source) : [];
}

/** The given cells and everything downstream, parents first. */
function downstream(roots: string[], cells: Cell[]): string[] {
  const reached = new Set(roots);
  for (let changed = true; changed; ) {
    changed = false;
    for (const cell of cells) {
      if (!reached.has(cell.id) && parentsOf(cell, cells).some(id => reached.has(id))) {
        reached.add(cell.id);
        changed = true;
      }
    }
  }
  const ordered: string[] = [];
  const visit = (id: string, path: string[]) => {
    const cell = cells.find(c => c.id === id);
    if (!cell || ordered.includes(id) || path.includes(id)) {
      return;
    }
    parentsOf(cell, cells).forEach(parent => visit(parent, [...path, id]));
    if (reached.has(id)) {
      ordered.push(id);
    }
  };
  cells.forEach(cell => visit(cell.id, []));
  return ordered;
}

interface Output {
  frame: Frame | null;
  error: {message: string; start: number; end: number} | null;
}
type Outputs = Record<string, Output>;

function execute(cell: Cell, cells: Cell[], outputs: Outputs, params: Params): Output {
  if (cell.kind !== 'sql') {
    return {frame: null, error: null};
  }
  const tables = {...TABLES};
  for (const other of cells) {
    const frame = outputs[other.id]?.frame;
    if (other.kind === 'sql' && other.id !== cell.id && frame) {
      tables[other.name] = frame;
    }
  }
  try {
    return {frame: runSql(cell.sql, tables, params), error: null};
  } catch (error) {
    if (error instanceof SqlError) {
      return {frame: null, error: {message: error.message, start: error.start, end: error.end}};
    }
    throw error;
  }
}

const INITIAL_PARAMS: Params = {regions: REGIONS, weeks: '8'};

// ============= FORMAT =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatValue(value: Value | undefined, column: string): string {
  if (value === null || value === undefined) {
    return '–';
  }
  if (typeof value === 'number') {
    return column.endsWith('_pct')
      ? \`\${value.toFixed(1)}%\`
      : value.toLocaleString('en-US', {maximumFractionDigits: 2});
  }
  return value;
}
function shortLabel(value: Value): string {
  const day = /^\\d{4}-(\\d\\d)-(\\d\\d)$/.exec(String(value));
  return day ? \`\${MONTHS[Number(day[1]) - 1]} \${Number(day[2])}\` : String(value);
}
function humanise(name: string): string {
  const text = name.replace(/_pct$/, ' rate').replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
const isNumeric = (frame: Frame, column: string) =>
  frame.rows.length > 0 && frame.rows.every(row => row[column] === null || typeof row[column] === 'number');

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--nb-brand': 'light-dark(#A62B63, #F48FB9)',
  '--nb-brand-wash': 'light-dark(rgba(166, 43, 99, 0.07), rgba(244, 143, 185, 0.12))',
  '--nb-series-1': 'light-dark(#B52F6C, #F07FAE)',
  '--nb-series-2': 'light-dark(#1C7C91, #54BFD6)',
  '--nb-series-3': 'light-dark(#8A6D1B, #D9B64C)',
  '--nb-bar': 'light-dark(rgba(166, 43, 99, 0.16), rgba(244, 143, 185, 0.24))',
  '--nb-code': 'light-dark(#FAFBFD, #19191C)',
  '--nb-hairline': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.07))',
  '--nb-keyword': 'light-dark(#A62B63, #F48FB9)',
  '--nb-function': 'light-dark(#1A5FB4, #86B7F5)',
  '--nb-string': 'light-dark(#8A4B08, #F0B775)',
  '--nb-number': 'light-dark(#5A2CC9, #BBA6FF)',
  '--nb-param': 'light-dark(#0F6B57, #6FD6BC)',
  '--nb-param-wash': 'light-dark(rgba(15, 107, 87, 0.1), rgba(111, 214, 188, 0.14))',
} as CSSProperties;
const SERIES = ['var(--nb-series-1)', 'var(--nb-series-2)', 'var(--nb-series-3)'];

const FOCUS = '2px solid var(--color-accent)';
const PHONE = '@media (max-width: 639px)';
const TOUCH = '@media (hover: none)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', fontSize: 14},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  brandMark: {width: 26, height: 26, flexShrink: 0, color: 'var(--nb-brand)'},
  title: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-2)', minWidth: 0, marginInlineEnd: 'auto'},
  titleSub: {
    display: {default: 'inline', [PHONE]: 'none'},
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  kernel: {
    display: {default: 'inline-flex', '@media (max-width: 819px)': 'none'},
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  // ---- outline ----
  outline: {position: 'relative', listStyle: 'none', margin: 0, padding: 0},
  outlineArcs: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, pointerEvents: 'none', overflow: 'visible'},
  arc: {fill: 'none', stroke: 'var(--color-border-emphasized)', strokeWidth: 1.5},
  arcOn: {stroke: 'var(--nb-brand)'},
  railTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  outlineRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    width: 'calc(100% - 22px)',
    height: 32,
    marginInlineStart: 22,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  outlineRowOn: {backgroundColor: 'var(--color-overlay-pressed)', color: 'var(--color-text-primary)'},
  outlineDragged: {opacity: 0.4},
  outlineDrop: {boxShadow: '0 -2px 0 0 var(--nb-brand)'},
  outlineText: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: 12},
  schema: {marginBlockStart: 'var(--spacing-6)'},
  schemaTable: {marginBlockEnd: 'var(--spacing-4)'},
  schemaName: {
    display: 'flex',
    justifyContent: 'space-between',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '22px',
    color: 'var(--color-text-primary)',
  },
  schemaMeta: {color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'},
  schemaColumns: {
    margin: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },
  // ---- document ----
  scroller: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)', scrollbarGutter: 'stable'},
  document: {
    maxWidth: 936,
    marginInline: 'auto',
    paddingBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-12)',
    paddingInlineStart: {default: 40, [PHONE]: 'var(--spacing-3)'},
    paddingInlineEnd: {default: 40, [PHONE]: 'var(--spacing-3)'},
  },
  cell: {position: 'relative', marginBlockEnd: 'var(--spacing-4)', scrollMarginBlock: 'var(--spacing-5)'},
  gutter: {
    position: 'absolute',
    insetBlockStart: 4,
    insetInlineStart: -34,
    display: {default: 'block', [PHONE]: 'none'},
    opacity: {default: 0, ':is(:hover > *)': 1, ':focus-within': 1, [TOUCH]: 1},
  },
  frame: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  frameOn: {borderColor: 'var(--color-border-emphasized)'},
  frameError: {borderColor: 'var(--color-error)'},
  cellHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 40,
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  cellName: {
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  push: {marginInlineEnd: 'auto'},
  meta: {fontSize: 12, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  stale: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 20,
    paddingInline: 7,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-warning-muted)',
    color: 'var(--color-text-warning)',
    fontSize: 12,
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  // ---- text cell ----
  textCell: {
    display: 'flow-root',
    paddingBlock: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    maxWidth: 720,
  },
  textMenu: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineEnd: 6,
    opacity: {default: 0, ':is(:hover > *)': 1, ':focus-within': 1, [TOUCH]: 1},
  },
  editActions: {display: 'flex', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-2)'},
  // ---- inputs cell ----
  inputs: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-6)',
    rowGap: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
  },
  input: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 13},
  inputName: {color: 'var(--nb-param)', fontFamily: 'var(--font-family-code)', fontSize: 12},
  // ---- editor ----
  editor: {
    display: 'flex',
    backgroundColor: 'var(--nb-code)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--nb-hairline)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
  },
  lineNumbers: {
    flexShrink: 0,
    width: 40,
    margin: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-3)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '21px',
    textAlign: 'end',
    color: 'var(--color-text-disabled)',
    userSelect: 'none',
  },
  codeScroll: {flexGrow: 1, minWidth: 0, overflowX: 'auto', outline: {default: 'none', ':focus-within': '2px solid var(--nb-brand)'}, outlineOffset: -2},
  // The textarea sits on the highlighted text and shares its metrics exactly.
  codeStack: {display: 'grid', width: 'max-content', minWidth: '100%'},
  codeLayer: {
    gridArea: '1 / 1',
    margin: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    letterSpacing: 'normal',
    tabSize: 2,
    whiteSpace: 'pre',
    color: 'var(--color-text-primary)',
  },
  codeInput: {
    width: '100%',
    height: '100%',
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'transparent',
    caretColor: 'var(--color-text-primary)',
    outline: 'none',
    '::selection': {backgroundColor: 'var(--nb-bar)', color: 'transparent'},
  },
  synKeyword: {color: 'var(--nb-keyword)', fontWeight: 600},
  synFunction: {color: 'var(--nb-function)'},
  synString: {color: 'var(--nb-string)'},
  synNumber: {color: 'var(--nb-number)'},
  synComment: {color: 'var(--color-text-secondary)', fontStyle: 'italic'},
  synParam: {color: 'var(--nb-param)', backgroundColor: 'var(--nb-param-wash)', borderRadius: 3},
  synError: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'wavy',
    textDecorationColor: 'var(--color-error)',
    textUnderlineOffset: 4,
  },
  problem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--nb-hairline)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  // ---- grid ----
  gridScroll: {
    overflowX: 'auto',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grid: {width: '100%', borderCollapse: 'collapse', fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  busy: {opacity: 0.45},
  th: {
    height: 34,
    padding: 0,
    fontWeight: 500,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 28,
    marginInline: {default: 4, [PHONE]: 0},
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  td: {
    height: 34,
    paddingBlock: 0,
    paddingInline: {default: 'var(--spacing-3)', [PHONE]: 'var(--spacing-2)'},
    whiteSpace: 'nowrap',
    color: 'var(--color-text-primary)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--nb-hairline)',
  },
  end: {textAlign: 'end'},
  barCell: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 'var(--spacing-3)'},
  barTrack: {display: {default: 'block', [PHONE]: 'none'}, width: 140, height: 8, borderRadius: 2, backgroundColor: 'var(--nb-hairline)', overflow: 'hidden'},
  barFill: {height: '100%', borderRadius: 2, backgroundColor: 'var(--nb-series-1)'},
  barFillQuiet: {opacity: 0.45},
  barValue: {minWidth: 46, textAlign: 'end'},
  low: {fontWeight: 600},
  gridFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 38,
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 6,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  // ---- chart ----
  chartBody: {paddingInline: 'var(--spacing-3)', paddingBlockEnd: 'var(--spacing-3)'},
  readouts: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-6)', rowGap: 'var(--spacing-2)', paddingBlock: 'var(--spacing-2)'},
  readoutName: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--color-text-secondary)'},
  swatch: {width: 8, height: 8, borderRadius: 2},
  readoutValue: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    fontSize: 22,
    lineHeight: '30px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  readoutNote: {fontSize: 12, fontWeight: 400, color: 'var(--color-text-secondary)'},
  plot: {display: 'block', width: '100%', cursor: 'crosshair', touchAction: 'pan-y'},
  axisText: {fontSize: 11, fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  gridline: {stroke: 'var(--nb-hairline)'},
  cursorLine: {stroke: 'var(--color-border-emphasized)'},
  // ---- insert ----
  insert: {
    display: 'flex',
    justifyContent: 'center',
    height: 0,
    position: 'relative',
    insetBlockStart: -8,
    zIndex: 2,
    opacity: {default: 0, ':hover': 1, ':focus-within': 1},
    // A taller invisible target around the zero-height row.
    '::before': {content: '""', position: 'absolute', insetInline: 0, insetBlock: -10},
  },
  insertLine: {position: 'absolute', insetInline: 0, height: 1, backgroundColor: 'var(--nb-brand)', opacity: 0.4},
  insertButton: {position: 'relative', transform: 'translateY(-14px)', height: 28, backgroundColor: 'var(--color-background-surface)', borderRadius: 'var(--radius-full)'},
  addEnd: {display: 'flex', justifyContent: 'center', marginBlockStart: 'var(--spacing-5)'},
  note: {padding: 'var(--spacing-4)', fontSize: 13, color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

/** Two linked cells, one feeding the other. */
function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" fill="none" aria-hidden {...stylex.props(s.brandMark)}>
      <rect x="2" y="2" width="16" height="9" rx="3" fill="currentColor" />
      <rect x="8" y="15" width="16" height="9" rx="3" fill="currentColor" opacity={0.45} />
      <path d="M5 13v3.5A3 3 0 0 0 8 19.5" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
}

function HighlightedSql({sql, error}: {sql: string; error: Output['error']}) {
  return (
    <>
      {lex(sql).map((token, i, all) => {
        const word = token.text.toLowerCase();
        const isCall =
          token.kind === 'word' && (AGGREGATES.has(word) || SCALARS.has(word)) && all[i + 1]?.text === '(';
        const isBad = error !== null && token.start < error.end && token.start + token.text.length > error.start;
        return (
          <span
            key={token.start}
            {...stylex.props(
              token.kind === 'word' && KEYWORDS.has(word) && s.synKeyword,
              isCall && s.synFunction,
              token.kind === 'string' && s.synString,
              token.kind === 'number' && s.synNumber,
              token.kind === 'comment' && s.synComment,
              token.kind === 'param' && s.synParam,
              isBad && s.synError,
            )}>
            {token.text}
          </span>
        );
      })}
      {'\\n'}
    </>
  );
}

function SqlEditor({
  name,
  sql,
  error,
  onChange,
  onRun,
}: {
  name: string;
  sql: string;
  error: Output['error'];
  onChange: (sql: string) => void;
  onRun: () => void;
}) {
  const lines = sql.split('\\n').length;
  return (
    <div {...stylex.props(s.editor)}>
      <pre aria-hidden {...stylex.props(s.lineNumbers)}>
        {Array.from({length: lines}, (_, i) => i + 1).join('\\n')}
      </pre>
      <div {...stylex.props(s.codeScroll)}>
        <div {...stylex.props(s.codeStack)}>
          <pre aria-hidden {...stylex.props(s.codeLayer)}>
            <HighlightedSql sql={sql} error={error} />
          </pre>
          <textarea
            aria-label={\`SQL for \${name}\`}
            aria-invalid={error !== null}
            value={sql}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            onChange={event => onChange(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                onRun();
              }
            }}
            {...stylex.props(s.codeLayer, s.codeInput)}
          />
        </div>
      </div>
    </div>
  );
}

const PREVIEW_ROWS = 5;

function ResultGrid({
  frame,
  label,
  isBusy,
  hasBars,
  limit = Infinity,
}: {
  frame: Frame;
  label: string;
  isBusy: boolean;
  /** Draw rates as bars and point out the lowest. */
  hasBars: boolean;
  limit?: number;
}) {
  const [sort, setSort] = useState<{column: string; isDesc: boolean} | null>(null);
  const [isAll, setIsAll] = useState(false);
  const active = sort && frame.columns.includes(sort.column) ? sort : null;
  const rows = active
    ? [...frame.rows].sort(
        (a, b) => compareValues(a[active.column], b[active.column]) * (active.isDesc ? -1 : 1),
      )
    : frame.rows;
  const shown = isAll ? rows : rows.slice(0, limit);
  const numeric = new Set(frame.columns.filter(column => isNumeric(frame, column)));
  if (frame.rows.length === 0) {
    return <div {...stylex.props(s.note)}>No rows. Turn a region on, or loosen the WHERE clause.</div>;
  }
  return (
    <>
      <div {...stylex.props(s.gridScroll)}>
        <table aria-label={label} aria-busy={isBusy} {...stylex.props(s.grid, isBusy && s.busy)}>
          <thead>
            <tr>
              {frame.columns.map(column => {
                const isActive = active?.column === column;
                return (
                  <th
                    key={column}
                    scope="col"
                    aria-sort={isActive ? (active.isDesc ? 'descending' : 'ascending') : undefined}
                    {...stylex.props(s.th, numeric.has(column) && s.end)}>
                    <button
                      type="button"
                      onClick={() => setSort({column, isDesc: isActive ? !active.isDesc : false})}
                      {...stylex.props(s.sort)}>
                      {hasBars ? humanise(column) : column}
                      {isActive && (
                        <Icon icon={active.isDesc ? ArrowDownIcon : ArrowUpIcon} size="xsm" color="inherit" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr key={i}>
                {frame.columns.map(column => {
                  const value = row[column];
                  if (hasBars && column.endsWith('_pct') && typeof value === 'number') {
                    const isLowest = value === Math.min(...frame.rows.map(r => Number(r[column])));
                    return (
                      <td key={column} {...stylex.props(s.td)}>
                        <div {...stylex.props(s.barCell)}>
                          <div {...stylex.props(s.barTrack)}>
                            <div
                              style={{width: \`\${Math.min(100, value)}%\`}}
                              {...stylex.props(s.barFill, !isLowest && s.barFillQuiet)}
                            />
                          </div>
                          <span {...stylex.props(s.barValue, isLowest && s.low)}>
                            {formatValue(value, column)}
                          </span>
                        </div>
                      </td>
                    );
                  }
                  return (
                    <td key={column} {...stylex.props(s.td, numeric.has(column) && s.end)}>
                      {formatValue(value, column)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <div {...stylex.props(s.gridFoot)}>
          <span {...stylex.props(s.push)}>
            {isAll ? \`All \${rows.length} rows\` : \`First \${limit} of \${rows.length} rows\`}
          </span>
          <Button
            size="sm"
            variant="ghost"
            label={isAll ? 'Show fewer' : 'Show all'}
            onClick={() => setIsAll(!isAll)}
          />
        </div>
      )}
    </>
  );
}

/** Round axis ticks. Bars start at zero; lines may start higher. */
function axisTicks(values: number[], fromZero: boolean): number[] {
  const high = Math.max(...values, 1);
  const low = fromZero ? 0 : Math.min(...values);
  const rough = (high - low || high) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find(x => x * power >= rough) ?? 10) * power;
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({length: last - first + 1}, (_, i) => (first + i) * step);
}

const CHART_HEIGHT = 232;
const PAD = {top: 10, right: 8, bottom: 24, left: 40};

function Chart({frame, metric, mark, isBusy}: {frame: Frame; metric: string; mark: 'line' | 'bar'; isBusy: boolean}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(830);
  const [hovered, setHovered] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    setWidth(box.clientWidth);
    return () => observer.disconnect();
  }, []);

  const [xColumn, seriesColumn] = frame.columns.filter(column => !isNumeric(frame, column));
  const xs = [...new Set(frame.rows.map(row => row[xColumn]))];
  const names = seriesColumn ? [...new Set(frame.rows.map(row => String(row[seriesColumn])))] : [humanise(metric)];
  const series = names.slice(0, SERIES.length).map((name, i) => ({
    name,
    color: SERIES[i],
    values: xs.map(x => {
      const row = frame.rows.find(r => r[xColumn] === x && (!seriesColumn || String(r[seriesColumn]) === name));
      const value = row?.[metric];
      return typeof value === 'number' ? value : null;
    }),
  }));
  const ticks = axisTicks(
    series.flatMap(x => x.values.filter(v => v !== null)),
    mark === 'bar',
  );
  const floor = ticks[0];
  const top = ticks[ticks.length - 1];
  const innerWidth = Math.max(40, width - PAD.left - PAD.right);
  const innerHeight = CHART_HEIGHT - PAD.top - PAD.bottom;
  const slot = innerWidth / xs.length;
  const px = (i: number) => PAD.left + slot * (i + 0.5);
  const py = (value: number) => PAD.top + innerHeight * (1 - (value - floor) / (top - floor));
  const focus = hovered !== null && hovered < xs.length ? hovered : xs.length - 1;
  const labelEvery = Math.ceil(xs.length / Math.max(1, Math.floor(innerWidth / 56)));

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.floor((event.clientX - box.left - PAD.left) / slot);
    setHovered(Math.max(0, Math.min(xs.length - 1, i)));
  };

  return (
    <div {...stylex.props(isBusy && s.busy)}>
      <div aria-live="polite" {...stylex.props(s.readouts)}>
        {series.map(({name, color, values}) => {
          const now = values[focus];
          const first = values[0];
          const change = now !== null && first !== null ? now - first : null;
          return (
            <div key={name}>
              <div {...stylex.props(s.readoutName)}>
                <span style={{backgroundColor: color}} {...stylex.props(s.swatch)} />
                {humanise(name)}
              </div>
              <div {...stylex.props(s.readoutValue)}>
                {formatValue(now, metric)}
                <span {...stylex.props(s.readoutNote)}>
                  {focus === 0 || change === null
                    ? shortLabel(xs[focus])
                    : \`\${shortLabel(xs[focus])}, \${change >= 0 ? 'up' : 'down'} \${
                        metric.endsWith('_pct')
                          ? \`\${Math.abs(change).toFixed(1)} points\`
                          : Math.abs(change).toLocaleString('en-US')
                      } since \${shortLabel(xs[0])}\`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div ref={boxRef}>
        <svg
          width={width}
          height={CHART_HEIGHT}
          role="img"
          aria-label={\`\${humanise(metric)} by \${humanise(xColumn ?? 'row')}, \${series
            .map(x => \`\${humanise(x.name)} ends at \${formatValue(x.values[xs.length - 1], metric)}\`)
            .join(', ')}\`}
          onPointerMove={onMove}
          onPointerLeave={() => setHovered(null)}
          {...stylex.props(s.plot)}>
          {ticks.map(tick => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={py(tick)}
                y2={py(tick)}
                {...stylex.props(s.gridline)}
              />
              <text x={PAD.left - 8} y={py(tick) + 4} textAnchor="end" {...stylex.props(s.axisText)}>
                {tick.toLocaleString('en-US', {maximumFractionDigits: 1})}
                {metric.endsWith('_pct') ? '%' : ''}
              </text>
            </g>
          ))}
          {(mark === 'line' || hovered !== null) && (
            <line
              x1={px(focus)}
              x2={px(focus)}
              y1={PAD.top}
              y2={PAD.top + innerHeight}
              {...stylex.props(s.cursorLine)}
            />
          )}
          {xs.map((x, i) =>
            (xs.length - 1 - i) % labelEvery === 0 ? (
              <text key={String(x)} x={px(i)} y={CHART_HEIGHT - 6} textAnchor="middle" {...stylex.props(s.axisText)}>
                {shortLabel(x)}
              </text>
            ) : null,
          )}
          {series.map(({name, color, values}, k) =>
            mark === 'line' ? (
              <g key={name}>
                <path
                  d={values
                    .map((v, i) => (v === null ? '' : \`\${i === 0 || values[i - 1] === null ? 'M' : 'L'}\${px(i)} \${py(v)}\`))
                    .join('')}
                  fill="none"
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  style={{stroke: color}}
                />
                {values.map((v, i) =>
                  v === null ? null : (
                    <circle
                      key={i}
                      cx={px(i)}
                      cy={py(v)}
                      r={i === focus ? 5 : 3}
                      strokeWidth={2}
                      style={{fill: color, stroke: 'var(--color-background-card)'}}
                    />
                  ),
                )}
              </g>
            ) : (
              values.map((v, i) => {
                if (v === null) {
                  return null;
                }
                const barWidth = Math.min(28, (slot * 0.7) / series.length);
                return (
                  <rect
                    key={\`\${name}\${i}\`}
                    x={px(i) + (k - series.length / 2) * barWidth + 1}
                    y={py(v)}
                    width={Math.max(1, barWidth - 2)}
                    height={PAD.top + innerHeight - py(v)}
                    rx={2}
                    style={{fill: color, opacity: hovered === null || i === hovered ? 1 : 0.5}}
                  />
                );
              })
            ),
          )}
        </svg>
      </div>
    </div>
  );
}

function Outline({
  cells,
  activeId,
  stale,
  outputs,
  onPick,
  onMove,
}: {
  cells: Cell[];
  activeId: string | null;
  stale: Set<string>;
  outputs: Outputs;
  onPick: (id: string) => void;
  onMove: (id: string, to: number) => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const ROW = 32;
  const y = (id: string) => cells.findIndex(cell => cell.id === id) * ROW + ROW / 2;
  return (
    <ol {...stylex.props(s.outline)}>
      <svg width={24} height={cells.length * ROW} aria-hidden {...stylex.props(s.outlineArcs)}>
        {cells.flatMap(cell =>
          parentsOf(cell, cells).map(parent => {
            const from = y(parent);
            const to = y(cell.id);
            const reach = Math.max(2, 18 - Math.abs(to - from) / 10);
            return (
              <path
                key={\`\${parent}>\${cell.id}\`}
                d={\`M22 \${from}C\${reach - 8} \${from} \${reach - 8} \${to} 22 \${to}\`}
                {...stylex.props(s.arc, (parent === activeId || cell.id === activeId) && s.arcOn)}
              />
            );
          }),
        )}
      </svg>
      {cells.map((cell, i) => (
        <li key={cell.id}>
          <button
            type="button"
            draggable
            aria-current={cell.id === activeId ? 'true' : undefined}
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
            onClick={() => onPick(cell.id)}
            onKeyDown={event => {
              if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
                event.preventDefault();
                onMove(cell.id, i + (event.key === 'ArrowUp' ? -1 : 1));
              }
            }}
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', cell.id);
              setDragged(cell.id);
            }}
            onDragOver={event => {
              if (dragged) {
                event.preventDefault();
                setOver(i);
              }
            }}
            onDrop={event => {
              event.preventDefault();
              if (dragged) {
                const from = cells.findIndex(c => c.id === dragged);
                onMove(dragged, from < i ? i - 1 : i);
              }
            }}
            onDragEnd={() => {
              setDragged(null);
              setOver(null);
            }}
            {...stylex.props(
              s.outlineRow,
              cell.id === activeId && s.outlineRowOn,
              cell.id === dragged && s.outlineDragged,
              dragged !== null && over === i && s.outlineDrop,
            )}>
            <Icon icon={KIND_META[cell.kind].icon} size="xsm" color="secondary" />
            <span {...stylex.props(s.outlineText, cell.kind === 'sql' && s.mono)}>{titleOf(cell)}</span>
            {outputs[cell.id]?.error ? (
              <Icon icon={CircleAlertIcon} size="xsm" color="error" label="Failed" />
            ) : (
              stale.has(cell.id) && <span {...stylex.props(s.stale)}>Stale</span>
            )}
          </button>
        </li>
      ))}
    </ol>
  );
}

// ============= PAGE =============

type View = 'notebook' | 'report';
const STEP_MS = 320;

export default function NotebookReportTemplate() {
  const hasRail = useMediaQuery('(min-width: 1080px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [cells, setCells] = useState(INITIAL_CELLS);
  const [params, setParams] = useState(INITIAL_PARAMS);
  const [outputs, setOutputs] = useState<Outputs>(() => {
    const first: Outputs = {};
    for (const id of downstream(INITIAL_CELLS.map(cell => cell.id), INITIAL_CELLS)) {
      const cell = INITIAL_CELLS.find(c => c.id === id)!;
      first[id] = execute(cell, INITIAL_CELLS, first, INITIAL_PARAMS);
    }
    return first;
  });
  const [stale, setStale] = useState<Set<string>>(new Set());
  const [running, setRunning] = useState<Set<string>>(new Set());
  const [view, setView] = useState<View>('notebook');
  const [activeId, setActiveId] = useState<string | null>('trend');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nextId, setNextId] = useState(1);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Timers read the latest notebook, not the one from when the run began.
  const latest = useRef({cells, params, outputs});
  useEffect(() => {
    latest.current = {cells, params, outputs};
  });
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const isNotebook = view === 'notebook';
  const sources = cells.filter(cell => cell.kind === 'sql').map(cell => cell.name);

  const run = (roots: string[], inCells = cells) => {
    timers.current.forEach(window.clearTimeout);
    // A new run also picks up anything an interrupted one left behind.
    const order = downstream([...roots, ...running], inCells).filter(
      id => inCells.find(cell => cell.id === id)?.kind !== 'text',
    );
    setRunning(new Set(order));
    timers.current = order.map((id, i) =>
      window.setTimeout(() => {
        const now = latest.current;
        const cell = now.cells.find(c => c.id === id);
        if (cell) {
          const next = {...now.outputs, [id]: execute(cell, now.cells, now.outputs, now.params)};
          latest.current = {...now, outputs: next};
          setOutputs(next);
        }
        const without = (set: Set<string>) => new Set([...set].filter(x => x !== id));
        setStale(without);
        setRunning(without);
      }, STEP_MS * (i + 1)),
    );
  };

  const changeParams = (next: Params) => {
    setParams(next);
    run(cells.filter(cell => cell.kind === 'inputs').map(cell => cell.id));
  };
  const update = (id: string, change: (cell: Cell) => Cell) =>
    setCells(previous => previous.map(cell => (cell.id === id ? change(cell) : cell)));
  const editSql = (id: string, sql: string) => {
    const next = cells.map(cell => (cell.id === id && cell.kind === 'sql' ? {...cell, sql} : cell));
    setCells(next);
    setStale(previous => new Set([...previous, ...downstream([id], next)]));
  };
  const move = (id: string, to: number) =>
    setCells(previous => {
      const target = Math.max(0, Math.min(previous.length - 1, to));
      const rest = previous.filter(cell => cell.id !== id);
      const moved = previous.find(cell => cell.id === id);
      return moved ? [...rest.slice(0, target), moved, ...rest.slice(target)] : previous;
    });
  const insert = (kind: 'text' | 'sql' | 'chart' | 'table', at: number) => {
    const id = \`new-\${nextId}\`;
    const source = sources[0] ?? 'cohorts';
    const cell: Cell =
      kind === 'text'
        ? {id, kind, markdown: ''}
        : kind === 'sql'
          ? {
              id,
              kind,
              name: \`query_\${nextId}\`,
              sql: 'SELECT\\n  region,\\n  SUM(signups) AS signups,\\n  SUM(activated) AS activated\\nFROM signups\\nGROUP BY region\\nORDER BY signups DESC',
            }
          : kind === 'chart'
            ? {id, kind, title: 'New chart', source, metric: 'signups', mark: 'bar'}
            : {id, kind, title: 'New table', source};
    const next = [...cells.slice(0, at), cell, ...cells.slice(at)];
    setNextId(nextId + 1);
    setCells(next);
    setActiveId(id);
    if (kind === 'text') {
      setEditingId(id);
    } else {
      setStale(previous => new Set([...previous, id]));
      latest.current = {...latest.current, cells: next};
      run([id], next);
    }
  };
  const remove = (id: string) => {
    const next = cells.filter(cell => cell.id !== id);
    const orphans = downstream([id], cells).filter(x => x !== id);
    setCells(next);
    setOutputs(({[id]: _gone, ...rest}) => rest);
    setStale(previous => new Set([...previous, ...orphans].filter(x => x !== id)));
  };

  const pick = (id: string) => {
    setActiveId(id);
    scrollerRef.current?.querySelector(\`[data-cell="\${id}"]\`)?.scrollIntoView({block: 'start'});
  };

  const failed = cells.filter(cell => outputs[cell.id]?.error).length;
  const kernel =
    running.size > 0
      ? \`Running, \${running.size} to go\`
      : failed > 0
        ? \`\${failed} \${failed === 1 ? 'cell' : 'cells'} failed\`
        : stale.size > 0
          ? \`\${stale.size} \${stale.size === 1 ? 'cell is' : 'cells are'} stale\`
          : 'Up to date';

  const insertMenu = (at: number, size: 'sm' | 'md') => (
    <DropdownMenu
      button={{
        label: 'Add cell',
        size,
        variant: 'secondary',
        icon: <Icon icon={PlusIcon} size="sm" />,
      }}
      items={(['text', 'sql', 'chart', 'table'] as const).map(kind => ({
        label: KIND_META[kind].label,
        icon: KIND_META[kind].icon,
        onClick: () => insert(kind, at),
      }))}
    />
  );

  const menu = (cell: Cell, i: number) => (
    <MoreMenu
      size="sm"
      variant="ghost"
      label={\`\${titleOf(cell)} options\`}
      items={[
        ...(cell.kind === 'text'
          ? [{label: 'Edit text', icon: PencilIcon, onClick: () => setEditingId(cell.id)}]
          : []),
        {label: 'Move up', icon: ArrowUpIcon, isDisabled: i === 0, onClick: () => move(cell.id, i - 1)},
        {
          label: 'Move down',
          icon: ArrowDownIcon,
          isDisabled: i === cells.length - 1,
          onClick: () => move(cell.id, i + 1),
        },
        {type: 'divider' as const},
        {
          label: 'Delete cell',
          icon: Trash2Icon,
          variant: 'destructive' as const,
          onClick: () => remove(cell.id),
        },
      ]}
    />
  );

  /** Header shared by every framed cell. */
  const head = (cell: Cell, i: number, middle: ReactNode, end?: ReactNode) => (
    <div {...stylex.props(s.cellHead)}>
      <Icon icon={KIND_META[cell.kind].icon} size="sm" color="secondary" />
      <span {...stylex.props(s.cellName, cell.kind === 'sql' && s.mono)}>{titleOf(cell)}</span>
      {middle}
      <span {...stylex.props(s.push)} />
      {running.has(cell.id) ? (
        <Spinner size="sm" aria-label="Running" />
      ) : (
        stale.has(cell.id) && isNotebook && <span {...stylex.props(s.stale)}>Stale</span>
      )}
      {end}
      {isNotebook && menu(cell, i)}
    </div>
  );

  const renderCell = (cell: Cell, i: number) => {
    const source =
      cell.kind === 'chart' || cell.kind === 'table'
        ? cells.find(c => c.kind === 'sql' && c.name === cell.source)
        : undefined;
    const frame = source ? outputs[source.id]?.frame : null;
    const isBusy = running.has(cell.id);
    const sourcePicker =
      cell.kind === 'chart' || cell.kind === 'table' ? (
        isNotebook && !isPhone ? (
          <Selector
            size="sm"
            variant="ghost"
            label="Read from"
            isLabelHidden
            value={cell.source}
            options={sources.map(name => ({value: name, label: name}))}
            onChange={name => update(cell.id, c => ({...c, source: name}) as Cell)}
          />
        ) : null
      ) : null;
    const unavailable = (
      <div {...stylex.props(s.problem)}>
        <Icon icon={CircleAlertIcon} size="sm" color="secondary" />
        {source
          ? \`\${'source' in cell ? cell.source : ''} has no result yet. Fix or run it first.\`
          : 'Pick a query to read from.'}
      </div>
    );

    switch (cell.kind) {
      case 'text':
        return editingId === cell.id && isNotebook ? (
          <div {...stylex.props(s.textCell)}>
            <TextArea
              label="Text, in Markdown"
              value={cell.markdown}
              hasAutoFocus
              rows={6}
              placeholder="## Heading"
              onChange={markdown => update(cell.id, c => ({...c, markdown}) as Cell)}
            />
            <div {...stylex.props(s.editActions)}>
              <Button size="sm" variant="primary" label="Done" onClick={() => setEditingId(null)} />
            </div>
          </div>
        ) : (
          <div
            onDoubleClick={() => isNotebook && setEditingId(cell.id)}
            {...stylex.props(s.textCell)}>
            <Markdown headingLevelStart={2}>{cell.markdown || '*Empty text*'}</Markdown>
            {isNotebook && <div {...stylex.props(s.textMenu)}>{menu(cell, i)}</div>}
          </div>
        );
      case 'inputs':
        return (
          <div {...stylex.props(s.frame, activeId === cell.id && s.frameOn)}>
            {head(cell, i, null)}
            <div {...stylex.props(s.inputs)}>
              <div role="group" aria-label="Regions" {...stylex.props(s.input)}>
                <span {...stylex.props(isNotebook && s.inputName)}>{isNotebook ? 'regions' : 'Regions'}</span>
                {REGIONS.map(region => {
                  const isOn = params.regions.includes(region);
                  return (
                    <ToggleButton
                      key={region}
                      size="sm"
                      label={region}
                      isPressed={isOn}
                      icon={isOn ? <Icon icon={CheckIcon} size="xsm" /> : undefined}
                      onPressedChange={() =>
                        changeParams({
                          ...params,
                          regions: REGIONS.filter(r => (r === region ? !isOn : params.regions.includes(r))),
                        })
                      }
                    />
                  );
                })}
              </div>
              <div {...stylex.props(s.input)}>
                <span {...stylex.props(isNotebook && s.inputName)}>{isNotebook ? 'weeks' : 'Weeks'}</span>
                <SegmentedControl
                  size="sm"
                  label="Weeks to include"
                  style={{fontSize: 13}}
                  value={params.weeks}
                  onChange={weeks => changeParams({...params, weeks})}>
                  <SegmentedControlItem value="4" label="Last 4" />
                  <SegmentedControlItem value="6" label="Last 6" />
                  <SegmentedControlItem value="8" label="All 8" />
                </SegmentedControl>
              </div>
            </div>
          </div>
        );
      case 'sql': {
        const output = outputs[cell.id];
        return (
          <div
            {...stylex.props(
              s.frame,
              activeId === cell.id && s.frameOn,
              output?.error != null && s.frameError,
            )}>
            {head(
              cell,
              i,
              output?.frame && (
                <span {...stylex.props(s.meta)}>
                  {output.frame.rows.length} {output.frame.rows.length === 1 ? 'row' : 'rows'}
                </span>
              ),
              <Button
                size="sm"
                variant="ghost"
                label="Run"
                icon={<Icon icon={PlayIcon} size="sm" />}
                tooltip="Run this cell and its readers (⌘↵)"
                onClick={() => run([cell.id])}
              />,
            )}
            <SqlEditor
              name={cell.name}
              sql={cell.sql}
              error={stale.has(cell.id) ? null : (output?.error ?? null)}
              onChange={sql => editSql(cell.id, sql)}
              onRun={() => run([cell.id])}
            />
            {output?.error ? (
              <div role="alert" {...stylex.props(s.problem)}>
                <Icon icon={CircleAlertIcon} size="sm" color="error" />
                {output.error.message}
              </div>
            ) : (
              output?.frame && (
                <ResultGrid
                  frame={output.frame}
                  label={\`\${cell.name} result\`}
                  isBusy={isBusy}
                  hasBars={false}
                  limit={PREVIEW_ROWS}
                />
              )
            )}
          </div>
        );
      }
      case 'chart': {
        const metrics = frame ? frame.columns.filter(column => isNumeric(frame, column)) : [];
        const metric = metrics.includes(cell.metric) ? cell.metric : metrics[0];
        const marks = (
          <SegmentedControl
            size="sm"
            label="Chart type"
            style={{fontSize: 13}}
            value={cell.mark}
            onChange={mark => update(cell.id, c => ({...c, mark}) as Cell)}>
            <SegmentedControlItem value="line" label="Line" />
            <SegmentedControlItem value="bar" label="Bar" />
          </SegmentedControl>
        );
        return (
          <div {...stylex.props(s.frame, activeId === cell.id && s.frameOn)}>
            {head(
              cell,
              i,
              sourcePicker,
              !isPhone && metric ? (
                <>
                  <Selector
                    size="sm"
                    variant="ghost"
                    label="Measure"
                    isLabelHidden
                    value={metric}
                    options={metrics.map(name => ({value: name, label: humanise(name)}))}
                    onChange={name => update(cell.id, c => ({...c, metric: name}) as Cell)}
                  />
                  {marks}
                </>
              ) : null,
            )}
            {frame && metric && frame.rows.length > 0 ? (
              <div {...stylex.props(s.chartBody)}>
                <Chart frame={frame} metric={metric} mark={cell.mark} isBusy={isBusy} />
              </div>
            ) : frame ? (
              <div {...stylex.props(s.note)}>Nothing to plot. Turn a region on above.</div>
            ) : (
              unavailable
            )}
          </div>
        );
      }
      default:
        return (
          <div {...stylex.props(s.frame, activeId === cell.id && s.frameOn)}>
            {head(cell, i, sourcePicker)}
            {frame ? (
              <ResultGrid frame={frame} label={cell.title} isBusy={isBusy} hasBars />
            ) : (
              unavailable
            )}
          </div>
        );
    }
  };

  const visible = isNotebook ? cells : cells.filter(cell => cell.kind !== 'sql');
  const schema = useMemo(() => Object.entries(TABLES), []);

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <div {...stylex.props(s.title)}>
                <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Activation review
                </Heading>
                <span {...stylex.props(s.titleSub)}>Growth, June 2026</span>
              </div>
              <span role="status" {...stylex.props(s.kernel)}>
                {running.size > 0 && <Spinner size="sm" aria-label="Running" />}
                {kernel}
              </span>
              <SegmentedControl
                size="sm"
                label="View"
                style={{fontSize: 13}}
                value={view}
                onChange={value => setView(value as View)}>
                <SegmentedControlItem value="notebook" label={isPhone ? 'Edit' : 'Notebook'} />
                <SegmentedControlItem value="report" label={isPhone ? 'Read' : 'Report'} />
              </SegmentedControl>
              {isPhone ? (
                <IconButton
                  size="sm"
                  variant="primary"
                  label="Run all"
                  icon={<Icon icon={PlayIcon} size="sm" />}
                  onClick={() => run(cells.map(cell => cell.id))}
                />
              ) : (
                <Button
                  size="sm"
                  variant="primary"
                  label="Run all"
                  icon={<Icon icon={PlayIcon} size="sm" />}
                  onClick={() => run(cells.map(cell => cell.id))}
                />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasRail && isNotebook ? (
            <LayoutPanel hasDivider width={264} padding={4} role="complementary" label="Outline">
              <h2 {...stylex.props(s.railTitle)}>Outline</h2>
              <Outline
                cells={cells}
                activeId={activeId}
                stale={stale}
                outputs={outputs}
                onPick={pick}
                onMove={move}
              />
              <section {...stylex.props(s.schema)}>
                <h2 {...stylex.props(s.railTitle)}>Tables you can query</h2>
                {schema.map(([name, table]) => (
                  <div key={name} {...stylex.props(s.schemaTable)}>
                    <div {...stylex.props(s.schemaName)}>
                      {name}
                      <span {...stylex.props(s.schemaMeta)}>{table.rows.length} rows</span>
                    </div>
                    <p {...stylex.props(s.schemaColumns)}>{table.columns.join(', ')}</p>
                  </div>
                ))}
              </section>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div ref={scrollerRef} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.document)}>
                {visible.map((cell, i) => (
                  <div key={cell.id}>
                    {isNotebook && i > 0 && (
                      <div {...stylex.props(s.insert)}>
                        <span {...stylex.props(s.insertLine)} />
                        <span {...stylex.props(s.insertButton)}>{insertMenu(i, 'sm')}</span>
                      </div>
                    )}
                    <section
                      data-cell={cell.id}
                      aria-label={titleOf(cell)}
                      onFocusCapture={() => setActiveId(cell.id)}
                      onPointerDownCapture={() => setActiveId(cell.id)}
                      {...stylex.props(s.cell)}>
                      {isNotebook && (
                        <div {...stylex.props(s.gutter)}>
                          <DropdownMenu
                            button={{
                              label: \`Move \${titleOf(cell)}\`,
                              size: 'sm',
                              variant: 'ghost',
                              isIconOnly: true,
                              icon: <Icon icon={GripVerticalIcon} size="sm" color="secondary" />,
                            }}
                            hasChevron={false}
                            items={[
                              {label: 'Move to top', isDisabled: i === 0, onClick: () => move(cell.id, 0)},
                              {label: 'Move up', isDisabled: i === 0, onClick: () => move(cell.id, i - 1)},
                              {
                                label: 'Move down',
                                isDisabled: i === cells.length - 1,
                                onClick: () => move(cell.id, i + 1),
                              },
                              {
                                label: 'Move to bottom',
                                isDisabled: i === cells.length - 1,
                                onClick: () => move(cell.id, cells.length - 1),
                              },
                            ]}
                          />
                        </div>
                      )}
                      {renderCell(cell, i)}
                    </section>
                  </div>
                ))}
                {isNotebook && <div {...stylex.props(s.addEnd)}>{insertMenu(cells.length, 'md')}</div>}
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};