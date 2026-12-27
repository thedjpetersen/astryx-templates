var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * pulse-web: a repository file browser with a code, rendered and history view.
 *
 * Frame: Layout height="fill". 52px header | 272px file tree | file pane |
 * 288px "about this file" rail.
 *
 * Every number comes from the file text. Each file carries its past versions
 * as small edits; the page rebuilds each version, diffs neighbours line by
 * line, and derives the history counts, the diff view, the blame column and
 * each author's share from that. Restoring a version adds a new one and all
 * four update.
 *
 * Interaction contract:
 *   t                      jump to file search; matched letters are marked
 *   arrow keys in tree     move, expand, collapse; Enter opens
 *   click a line number    selects it; Shift+click extends the range
 *   click a history entry  opens that change as a diff
 *
 * Responsive contract:
 *   >=1200px  tree | file | about rail
 *   >=768px   tree | file; the version list moves into the History view
 *   <768px    one pane at a time: tree, then file with a back button; blame
 *             is hidden and long lines scroll inside the code pane
 *
 * Fixture policy: fixed text and dates, no clock, no network.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  GitBranchIcon,
  LinkIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= REPOSITORY =============

type Language = 'tsx' | 'ts' | 'json' | 'md' | 'csv' | 'svg' | 'yml';
type Author = 'Priya Nair' | 'Tom Alder' | 'Mei Santos' | 'Jonas Weil' | 'You';

interface Change {
  id: string;
  message: string;
  author: Author;
  /** ISO day. */
  date: string;
  /**
   * How to get from this version back to the one before it: replace the first
   * string with the second. An empty list means the file was created here.
   */
  undo: Array<[string, string]>;
}

interface RepoFile {
  path: string;
  language: Language;
  content: string;
  /** Newest first. */
  changes: Change[];
}

const FILES: RepoFile[] = [
  {
    path: 'src/components/TrendChart.tsx',
    language: 'tsx',
    content: \`import {useMemo, useState} from 'react';

import {formatCompact} from '../lib/format';
import {linearScale} from '../lib/scales';

interface TrendChartProps {
  label: string;
  points: number[];
  width?: number;
  height?: number;
}

/** A single-series trend line for the overview cards. */
export function TrendChart({
  label,
  points,
  width = 320,
  height = 96,
}: TrendChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  const {path, x, y} = useMemo(() => {
    const max = Math.max(...points, 1);
    const x = linearScale([0, points.length - 1], [4, width - 4]);
    const y = linearScale([0, max], [height - 4, 4]);
    const path = points
      .map((value, i) => \\\`\\\${i === 0 ? 'M' : 'L'}\\\${x(i)} \\\${y(value)}\\\`)
      .join('');
    return {path, x, y};
  }, [points, width, height]);

  const shown = hovered ?? points.length - 1;

  return (
    <figure>
      <figcaption>
        {label}: {formatCompact(points[shown])}
      </figcaption>
      <svg
        viewBox={\\\`0 0 \\\${width} \\\${height}\\\`}
        role="img"
        aria-label={\\\`\\\${label}, latest \\\${formatCompact(points.at(-1) ?? 0)}\\\`}
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setHovered(Math.round(ratio * (points.length - 1)));
        }}
        onPointerLeave={() => setHovered(null)}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth={2} />
        <circle cx={x(shown)} cy={y(points[shown])} r={4} />
      </svg>
    </figure>
  );
}
\`,
    changes: [
      {
        id: 'c4f19a2',
        message: 'Read the value under the pointer',
        author: 'Priya Nair',
        date: '2026-06-24',
        undo: [
          ["import {useMemo, useState} from 'react';", "import {useMemo} from 'react';"],
          ['  const [hovered, setHovered] = useState<number | null>(null);\\n\\n', ''],
          ['  const shown = hovered ?? points.length - 1;\\n\\n', ''],
          ['{formatCompact(points[shown])}', '{formatCompact(points.at(-1) ?? 0)}'],
          [
            \`
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setHovered(Math.round(ratio * (points.length - 1)));
        }}
        onPointerLeave={() => setHovered(null)}>\`,
            '>',
          ],
          ['        <circle cx={x(shown)} cy={y(points[shown])} r={4} />\\n', ''],
          ['const {path, x, y} = useMemo', 'const path = useMemo'],
          ['    const path = points\\n', '    return points\\n'],
          [".join('');\\n    return {path, x, y};", ".join('');"],
        ],
      },
      {
        id: '8be0d17',
        message: 'Describe the chart to screen readers',
        author: 'Mei Santos',
        date: '2026-05-13',
        undo: [
          [
            \`
        role="img"
        aria-label={\\\`\\\${label}, latest \\\${formatCompact(points.at(-1) ?? 0)}\\\`}\`,
            '',
          ],
          ['    <figure>\\n      <figcaption>\\n', '    <div>\\n      <p>\\n'],
          ['      </figcaption>\\n', '      </p>\\n'],
          ['    </figure>\\n', '    </div>\\n'],
        ],
      },
      {
        id: '51aa6c0',
        message: 'Move scale maths into lib/scales',
        author: 'Tom Alder',
        date: '2026-03-30',
        undo: [
          ["import {linearScale} from '../lib/scales';\\n", ''],
          [
            'const x = linearScale([0, points.length - 1], [4, width - 4]);',
            'const x = (i: number) => 4 + (i * (width - 8)) / (points.length - 1);',
          ],
          [
            'const y = linearScale([0, max], [height - 4, 4]);',
            'const y = (v: number) => height - 4 - (v * (height - 8)) / max;',
          ],
        ],
      },
      {id: '0d72e3b', message: 'Add TrendChart', author: 'Tom Alder', date: '2026-02-11', undo: []},
    ],
  },
  {
    path: 'src/components/FilterBar.tsx',
    language: 'tsx',
    content: \`const RANGES = ['24h', '7d', '30d', '90d'] as const;
export type Range = (typeof RANGES)[number];

interface FilterBarProps {
  value: Range;
  onChange: (range: Range) => void;
}

/** Time range shared by every dashboard page. */
export function FilterBar({value, onChange}: FilterBarProps) {
  return (
    <div role="radiogroup" aria-label="Time range">
      {RANGES.map(range => (
        <button
          key={range}
          type="button"
          role="radio"
          aria-checked={range === value}
          onClick={() => onChange(range)}>
          {range}
        </button>
      ))}
    </div>
  );
}
\`,
    changes: [
      {
        id: 'e90b4c8',
        message: 'Let the page own the range',
        author: 'Jonas Weil',
        date: '2026-06-09',
        undo: [
          ['const RANGES', "import {useState} from 'react';\\n\\nconst RANGES"],
          ['  value: Range;\\n', ''],
          ['{value, onChange}: FilterBarProps) {\\n', "{onChange}: FilterBarProps) {\\n  const [value, setValue] = useState<Range>('7d');\\n"],
          ['onClick={() => onChange(range)}>', 'onClick={() => {\\n            setValue(range);\\n            onChange(range);\\n          }}>'],
        ],
      },
      {id: '7c31f02', message: 'Add FilterBar', author: 'Priya Nair', date: '2026-02-18', undo: []},
    ],
  },
  {
    path: 'src/lib/scales.ts',
    language: 'ts',
    content: \`type Range = [from: number, to: number];

/** Maps a number from one range onto another. */
export function linearScale(domain: Range, range: Range) {
  const span = domain[1] - domain[0] || 1;
  return (value: number) =>
    range[0] + ((value - domain[0]) / span) * (range[1] - range[0]);
}

/** Round axis ticks that cover 0 to max. */
export function ticks(max: number, count = 4): number[] {
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= rough);
  return Array.from({length: count + 1}, (_, i) => i * (step ?? rough));
}
\`,
    changes: [
      {
        id: 'a7d5512',
        message: 'Handle a flat series without dividing by zero',
        author: 'Mei Santos',
        date: '2026-04-21',
        undo: [['const span = domain[1] - domain[0] || 1;', 'const span = domain[1] - domain[0];']],
      },
      {id: '51aa6c0', message: 'Move scale maths into lib/scales', author: 'Tom Alder', date: '2026-03-30', undo: []},
    ],
  },
  {
    path: 'src/lib/format.ts',
    language: 'ts',
    content: \`const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** 12840 becomes 12.8K. */
export const formatCompact = (value: number) => compact.format(value);
\`,
    changes: [
      {id: '0d72e3b', message: 'Add TrendChart', author: 'Tom Alder', date: '2026-02-11', undo: []},
    ],
  },
  {
    path: 'src/App.tsx',
    language: 'tsx',
    content: \`import {useState} from 'react';

import {FilterBar, type Range} from './components/FilterBar';
import {TrendChart} from './components/TrendChart';
import {useMetrics} from './useMetrics';

export function App() {
  const [range, setRange] = useState<Range>('7d');
  const metrics = useMetrics(range);

  return (
    <main>
      <FilterBar value={range} onChange={setRange} />
      {metrics.map(metric => (
        <TrendChart key={metric.id} {...metric} />
      ))}
    </main>
  );
}
\`,
    changes: [
      {
        id: 'e90b4c8',
        message: 'Let the page own the range',
        author: 'Jonas Weil',
        date: '2026-06-09',
        undo: [['<FilterBar value={range} onChange={setRange} />', '<FilterBar onChange={setRange} />']],
      },
      {id: '7c31f02', message: 'Add FilterBar', author: 'Priya Nair', date: '2026-02-18', undo: []},
    ],
  },
  {
    path: 'docs/deploying.md',
    language: 'md',
    content: \`# Deploying

Merging to \\\`main\\\` deploys to staging. Production is a manual step.

## Ship to production

1. Open the latest green build on \\\`main\\\`.
2. Check the staging dashboard for five minutes.
3. Run \\\`pnpm release\\\` and approve the prompt.

## Roll back

Run \\\`pnpm release --to <version>\\\`. A rollback takes about 40 seconds
and does not touch stored data.
\`,
    changes: [
      {
        id: '2f6e9d4',
        message: 'Document how to roll back',
        author: 'Jonas Weil',
        date: '2026-05-28',
        undo: [
          ['\\n## Roll back\\n\\nRun \`pnpm release --to <version>\`. A rollback takes about 40 seconds\\nand does not touch stored data.\\n', ''],
        ],
      },
      {id: 'b18c7e5', message: 'Add a deploy guide', author: 'Tom Alder', date: '2026-04-02', undo: []},
    ],
  },
  {
    path: 'data/plans.csv',
    language: 'csv',
    content: \`plan,seats,retention_days,price_usd
Starter,5,30,0
Team,25,90,49
Business,100,365,249
Enterprise,1000,730,1200
\`,
    changes: [
      {
        id: 'd3407fa',
        message: 'Double Team retention',
        author: 'Mei Santos',
        date: '2026-06-17',
        undo: [['Team,25,90,49', 'Team,25,45,49']],
      },
      {id: '19ce8b6', message: 'Add plan data', author: 'Mei Santos', date: '2026-01-22', undo: []},
    ],
  },
  {
    path: 'public/logo.svg',
    language: 'svg',
    content: \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect width="96" height="96" rx="24" fill="#2F7D4F" />
  <path
    d="M16 52h16l8-24 14 42 9-18h17"
    fill="none"
    stroke="#FFFFFF"
    stroke-width="7"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>
\`,
    changes: [
      {
        id: '6a2d0b9',
        message: 'Soften the logo corners',
        author: 'Priya Nair',
        date: '2026-04-08',
        undo: [
          ['rx="24"', 'rx="8"'],
          ['\\n    stroke-linecap="round"\\n    stroke-linejoin="round"', ''],
        ],
      },
      {id: '19ce8b6', message: 'Add the logo', author: 'Priya Nair', date: '2026-01-22', undo: []},
    ],
  },
  {
    path: '.github/workflows/ci.yml',
    language: 'yml',
    content: \`name: CI
on: [push, pull_request]

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm check
      - run: pnpm build
\`,
    changes: [
      {
        id: 'f05b1c3',
        message: 'Stop hung builds after ten minutes',
        author: 'Jonas Weil',
        date: '2026-03-19',
        undo: [['    timeout-minutes: 10\\n', '']],
      },
      {id: '19ce8b6', message: 'Set up CI', author: 'Jonas Weil', date: '2026-01-22', undo: []},
    ],
  },
  {
    path: 'pulse.config.json',
    language: 'json',
    content: \`{
  "apiBaseUrl": "https://api.pulse.example/v2",
  "refreshSeconds": 30,
  "features": {
    "hoverReadout": true,
    "denseTables": false,
    "csvExport": true
  },
  "retention": {
    "rawEventsDays": 30,
    "rollupsDays": 365
  }
}
\`,
    changes: [
      {
        id: 'c4f19a2',
        message: 'Turn on the hover readout',
        author: 'Priya Nair',
        date: '2026-06-24',
        undo: [['    "hoverReadout": true,\\n', '']],
      },
      {
        id: '3e8f7a1',
        message: 'Refresh twice as often',
        author: 'Tom Alder',
        date: '2026-04-16',
        undo: [['"refreshSeconds": 30', '"refreshSeconds": 60']],
      },
      {id: '19ce8b6', message: 'Add runtime config', author: 'Tom Alder', date: '2026-01-22', undo: []},
    ],
  },
  {
    path: 'README.md',
    language: 'md',
    content: \`# pulse-web

The dashboard for Pulse, our product analytics service.

## Run it

1. Install dependencies with \\\`pnpm install\\\`.
2. Start the app with \\\`pnpm dev\\\`.
3. Open http://localhost:3000.

You need Node 22 or later.

## Find your way around

- **src/components**: charts and controls
- **src/lib**: scales and number formatting
- **pulse.config.json**: API address and feature switches
- **docs/deploying.md**: how a change reaches production
\`,
    changes: [
      {
        id: '2f6e9d4',
        message: 'Point to the deploy guide',
        author: 'Jonas Weil',
        date: '2026-05-28',
        undo: [
          ['- **docs/deploying.md**: how a change reaches production\\n', ''],
          ['Node 22', 'Node 20'],
        ],
      },
      {id: '19ce8b6', message: 'First commit', author: 'Tom Alder', date: '2026-01-22', undo: []},
    ],
  },
];

const FIRST_OPEN = 'src/components/TrendChart.tsx';

// ============= HISTORY =============

const linesOf = (text: string) => (text === '' ? [] : text.replace(/\\n$/, '').split('\\n'));

interface DiffLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
  /** Line number before and after the change, starting at 1. */
  before: number | null;
  after: number | null;
}

/** Line diff by longest common subsequence. */
function diffLines(a: string[], b: string[]): DiffLine[] {
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] =
        a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({kind: 'same', text: a[i], before: ++i, after: ++j});
    } else if (i < a.length && (j === b.length || table[i + 1][j] >= table[i][j + 1])) {
      out.push({kind: 'removed', text: a[i], before: ++i, after: null});
    } else {
      out.push({kind: 'added', text: b[j], before: null, after: ++j});
    }
  }
  return out;
}

interface Version extends Change {
  content: string;
  diff: DiffLine[];
  added: number;
  removed: number;
}

/** Newest first. */
function versionsOf(file: RepoFile): Version[] {
  let content = file.content;
  return file.changes.map(change => {
    const now = content;
    const before = change.undo.reduce((text, [from, to]) => text.replace(from, () => to), now);
    content = before;
    const diff = diffLines(change.undo.length > 0 ? linesOf(before) : [], linesOf(now));
    return {
      ...change,
      content: now,
      diff,
      added: diff.filter(line => line.kind === 'added').length,
      removed: diff.filter(line => line.kind === 'removed').length,
    };
  });
}

/** For each line of the newest version, the change that last touched it. */
function blameOf(versions: Version[]): Version[] {
  let blame: Version[] = [];
  for (const version of [...versions].reverse()) {
    blame = version.diff
      .filter(line => line.kind !== 'removed')
      .map(line => (line.kind === 'same' && line.before ? blame[line.before - 1] : version));
  }
  return blame;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatDay = (iso: string) => {
  const [, month, day] = iso.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}\`;
};
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const plural = (n: number, word: string) => \`\${n} \${word}\${n === 1 ? '' : 's'}\`;

// ============= SYNTAX =============

type TokenKind = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'call' | 'key';
interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS =
  'import|from|export|const|type|interface|function|return|as|typeof|null|true|false|if|else|new|default';
const GRAMMAR: Record<Language, Array<[TokenKind, RegExp]>> = {
  tsx: [
    ['comment', /\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*/],
    ['string', /'(?:[^'\\\\\\n]|\\\\.)*'|"[^"\\n]*"|\`(?:[^\`\\\\]|\\\\.)*\`/],
    ['keyword', new RegExp(\`\\\\b(?:\${KEYWORDS})\\\\b\`)],
    ['type', /(?<!\\w)<\\/?[A-Za-z]\\w*(?=[\\s>/])|\\b[A-Z]\\w*\\b/],
    ['call', /\\b\\w+(?=\\()/],
    ['key', /\\b[\\w-]+(?==["{])/],
    ['number', /\\b\\d+(?:\\.\\d+)?\\b/],
  ],
  ts: [],
  json: [
    ['key', /"[^"]*"(?=\\s*:)/],
    ['string', /"[^"]*"/],
    ['keyword', /\\b(?:true|false|null)\\b/],
    ['number', /\\b\\d+(?:\\.\\d+)?\\b/],
  ],
  yml: [
    ['comment', /#[^\\n]*/],
    ['key', /[\\w-]+(?=:(?:\\s|$))/],
    ['number', /\\b\\d+\\b/],
  ],
  md: [
    ['keyword', /^#{1,6} [^\\n]*/m],
    ['string', /\`[^\`\\n]*\`/],
    ['type', /\\*\\*[^*\\n]*\\*\\*/],
    ['number', /^(?:\\d+\\.|-)(?= )/m],
  ],
  svg: [
    ['keyword', /<\\/?[a-z]+|\\/?>/],
    ['string', /"[^"]*"/],
    ['key', /[\\w-]+(?==)/],
  ],
  csv: [
    ['key', /^plan,[^\\n]*/],
    ['number', /\\b\\d+\\b/],
  ],
};
GRAMMAR.ts = GRAMMAR.tsx;

/** Tokenises the whole text, then cuts it into lines, so multi-line tokens keep their colour. */
function highlight(text: string, language: Language): Token[][] {
  const rules = GRAMMAR[language];
  const flags = rules.some(([, rule]) => rule.multiline) ? 'gm' : 'g';
  const combined = new RegExp(rules.map(([, rule]) => \`(\${rule.source})\`).join('|'), flags);
  const lines: Token[][] = [[]];
  const push = (kind: TokenKind, chunk: string) => {
    chunk.split('\\n').forEach((part, i) => {
      if (i > 0) {
        lines.push([]);
      }
      if (part !== '') {
        lines[lines.length - 1].push({kind, text: part});
      }
    });
  };
  let cursor = 0;
  for (const match of text.matchAll(combined)) {
    push('plain', text.slice(cursor, match.index));
    push(rules[match.slice(1).findIndex(group => group !== undefined)][0], match[0]);
    cursor = match.index + match[0].length;
  }
  push('plain', text.slice(cursor));
  return lines;
}

/** Things worth jumping to: declarations in code, headings in Markdown, top-level keys in config. */
function symbolsOf(file: RepoFile): Array<{name: string; line: number}> {
  const rule =
    file.language === 'md'
      ? /^#{1,3} (.+)$/
      : file.language === 'json'
        ? /^ {2}"(\\w+)"/
        : file.language === 'yml'
          ? /^ {0,2}([\\w-]+):/
          : /^(?:export )?(?:const|function|interface|type) (\\w+)/;
  return linesOf(file.content).flatMap((text, i) => {
    const match = rule.exec(text);
    return match ? [{name: match[1], line: i + 1}] : [];
  });
}

// ============= TREE =============

interface TreeRow {
  path: string;
  name: string;
  depth: number;
  file: RepoFile | null;
}

function treeRows(files: RepoFile[], open: Set<string>): TreeRow[] {
  const rows: TreeRow[] = [];
  const walk = (prefix: string, depth: number) => {
    const inside = files.filter(file => file.path.startsWith(prefix));
    const folders = [
      ...new Set(
        inside
          .map(file => file.path.slice(prefix.length))
          .filter(rest => rest.includes('/'))
          .map(rest => rest.slice(0, rest.indexOf('/'))),
      ),
    ].sort();
    for (const name of folders) {
      const path = \`\${prefix}\${name}\`;
      rows.push({path, name, depth, file: null});
      if (open.has(path)) {
        walk(\`\${path}/\`, depth + 1);
      }
    }
    inside
      .filter(file => !file.path.slice(prefix.length).includes('/'))
      .sort((a, b) => a.path.localeCompare(b.path))
      .forEach(file => rows.push({path: file.path, name: nameOf(file.path), depth, file}));
  };
  walk('', 0);
  return rows;
}

const parentsOf = (path: string) =>
  path
    .split('/')
    .slice(0, -1)
    .map((_, i, parts) => parts.slice(0, i + 1).join('/'));

/** Letters of \`query\` found in order in \`path\`, preferring the file name. */
function fuzzy(path: string, query: string): {score: number; at: number[]} | null {
  const text = path.toLowerCase();
  const letters = query.toLowerCase().replace(/\\s/g, '');
  const from = text.lastIndexOf('/') + 1;
  for (const start of [from, 0]) {
    const whole = text.indexOf(letters, start);
    if (whole >= 0) {
      return {score: whole - (start === from ? 1000 : 0), at: [...letters].map((_, i) => whole + i)};
    }
  }
  for (const start of [from, 0]) {
    const at: number[] = [];
    let cursor = start;
    for (const letter of letters) {
      const next = text.indexOf(letter, cursor);
      if (next < 0) {
        break;
      }
      at.push(next);
      cursor = next + 1;
    }
    if (at.length === letters.length) {
      return {score: at[at.length - 1] - at[0] + (start === from ? 0 : 500), at};
    }
  }
  return null;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--fb-brand': 'light-dark(#2F7D4F, #6CCB8F)',
  '--fb-brand-wash': 'light-dark(rgba(47, 125, 79, 0.1), rgba(108, 203, 143, 0.13))',
  '--fb-line': 'light-dark(#FFF4CF, #302B16)',
  '--fb-mark': 'light-dark(#BFE8CD, #235A38)',
  '--fb-hairline': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.07))',
  '--fb-guide': 'light-dark(rgba(5, 54, 89, 0.13), rgba(242, 244, 246, 0.13))',
  '--fb-added': 'light-dark(#E3F6E8, #14301E)',
  '--fb-added-edge': 'light-dark(#2F9E54, #3FB56A)',
  '--fb-removed': 'light-dark(#FDE9EA, #3A181C)',
  '--fb-removed-edge': 'light-dark(#D5404E, #E8606C)',
  '--fb-keyword': 'light-dark(#A1326B, #F090BD)',
  '--fb-type': 'light-dark(#1A5FB4, #86B7F5)',
  '--fb-string': 'light-dark(#8A4B08, #F0B775)',
  '--fb-number': 'light-dark(#5A2CC9, #BBA6FF)',
  '--fb-call': 'light-dark(#0F6B57, #6FD6BC)',
  '--fb-age-0': 'light-dark(#1F7A45, #6CCB8F)',
  '--fb-age-1': 'light-dark(#6DB487, #438A5F)',
  '--fb-age-2': 'light-dark(#AFD5BD, #2E5A40)',
  '--fb-age-3': 'light-dark(#DCE9E0, #28362D)',
  '--fb-priya': 'light-dark(#B4552D, #EE9A72)',
  '--fb-tom': 'light-dark(#2C6CB8, #7FB2F0)',
  '--fb-mei': 'light-dark(#8A3FA8, #CE93E8)',
  '--fb-jonas': 'light-dark(#8A6D1B, #D9B64C)',
  '--fb-you': 'light-dark(#1F7A45, #6CCB8F)',
} as CSSProperties;

const AUTHOR_COLOR: Record<Author, string> = {
  'Priya Nair': 'var(--fb-priya)',
  'Tom Alder': 'var(--fb-tom)',
  'Mei Santos': 'var(--fb-mei)',
  'Jonas Weil': 'var(--fb-jonas)',
  You: 'var(--fb-you)',
};
const FILE_COLOR: Record<Language, string> = {
  tsx: 'var(--fb-type)',
  ts: 'var(--fb-type)',
  json: 'var(--fb-jonas)',
  md: 'var(--color-text-secondary)',
  csv: 'var(--fb-call)',
  svg: 'var(--fb-priya)',
  yml: 'var(--fb-mei)',
};

const FOCUS = '2px solid var(--color-accent)';
const PHONE = '@media (max-width: 767px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', fontSize: 14},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 28, minWidth: 0},
  brandMark: {width: 26, height: 26, flexShrink: 0},
  owner: {fontSize: 14, color: 'var(--color-text-secondary)'},
  branch: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    marginInlineStart: 'auto',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  // ---- tree ----
  treePane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  treeSearch: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', padding: 'var(--spacing-3)'},
  grow: {flexGrow: 1, minWidth: 0},
  tree: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 'var(--spacing-2)',
    paddingBlockEnd: 'var(--spacing-4)',
  },
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    height: {default: 30, [PHONE]: 44},
    paddingBlock: 0,
    paddingInlineEnd: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: {default: 13, [PHONE]: 15},
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--fb-brand-wash)', fontWeight: 600},
  guide: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--fb-guide)'},
  chevron: {display: 'inline-flex', width: 12, flexShrink: 0},
  chevronOpen: {transform: 'rotate(90deg)'},
  rowName: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rowMeta: {
    flexShrink: 0,
    fontSize: 12,
    fontWeight: 400,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  found: {height: 46, alignItems: 'center'},
  foundText: {display: 'flex', flexDirection: 'column', minWidth: 0, flexGrow: 1},
  foundPath: {fontSize: 12, fontWeight: 400, color: 'var(--color-text-secondary)'},
  mark: {backgroundColor: 'var(--fb-mark)', color: 'inherit', borderRadius: 2},
  // ---- file pane ----
  pane: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  tabs: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexShrink: 0,
    overflowX: 'auto',
    scrollbarWidth: 'none',
    backgroundColor: 'var(--color-background-body)',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
  },
  tab: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    height: 36,
    paddingInlineEnd: 4,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
  },
  tabOn: {
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 2px 0 var(--fb-brand)',
  },
  tabButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: '100%',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 4,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  tabClose: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  bar: {
    display: 'flex',
    flexShrink: 0,
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 48,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  crumbs: {
    minWidth: 0,
    marginInlineEnd: 'auto',
    flexBasis: {default: 'auto', [PHONE]: 'calc(100% - 44px)'},
  },
  body: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'auto', outline: 'none'},
  // ---- code ----
  code: {
    width: 'max-content',
    minWidth: '100%',
    paddingBlock: 'var(--spacing-2)',
    paddingBlockEnd: 72,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
    tabSize: 2,
  },
  line: {display: 'flex', minHeight: 21, scrollMarginBlock: 80},
  lineOn: {backgroundColor: 'var(--fb-line)'},
  lineGroup: {boxShadow: 'inset 0 1px 0 var(--fb-hairline)'},
  blame: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    width: 268,
    flexShrink: 0,
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-3)',
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'var(--font-family-body)',
    fontSize: 12,
    lineHeight: '21px',
    textAlign: 'start',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  blameText: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  blameDate: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  age: {width: 3, flexShrink: 0},
  lineNo: {
    width: {default: 52, [PHONE]: 40},
    flexShrink: 0,
    paddingBlock: 0,
    paddingInlineStart: 0,
    paddingInlineEnd: 'var(--spacing-3)',
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '21px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    cursor: 'pointer',
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  text: {whiteSpace: 'pre', paddingInlineStart: 'var(--spacing-2)', paddingInlineEnd: 'var(--spacing-5)', color: 'var(--color-text-primary)'},
  tComment: {color: 'var(--color-text-secondary)', fontStyle: 'italic'},
  tString: {color: 'var(--fb-string)'},
  tNumber: {color: 'var(--fb-number)'},
  tKeyword: {color: 'var(--fb-keyword)'},
  tType: {color: 'var(--fb-type)'},
  tCall: {color: 'var(--fb-call)'},
  tKey: {color: 'var(--fb-type)'},
  selection: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 'var(--spacing-4)',
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  selectionCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    paddingBlock: 6,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    pointerEvents: 'auto',
  },
  bodyWrap: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column'},
  // ---- rendered ----
  rendered: {maxWidth: 760, paddingBlock: 'var(--spacing-6)', paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'}},
  checker: {
    display: 'grid',
    placeItems: 'center',
    height: '100%',
    minHeight: 320,
    backgroundImage:
      'conic-gradient(var(--fb-hairline) 25%, transparent 0 50%, var(--fb-hairline) 0 75%, transparent 0)',
    backgroundSize: '24px 24px',
  },
  table: {borderCollapse: 'collapse', fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  cell: {
    paddingBlock: 'var(--spacing-2)',
    paddingInlineEnd: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    textAlign: 'start',
    whiteSpace: 'nowrap',
  },
  cellHead: {fontWeight: 500, fontSize: 13, color: 'var(--color-text-secondary)'},
  cellEnd: {textAlign: 'end'},
  settings: {margin: 0, display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 'var(--spacing-6)'},
  settingName: {
    paddingBlock: 'var(--spacing-2)',
    color: 'var(--color-text-secondary)',
  },
  settingValue: {
    margin: 0,
    paddingBlock: 'var(--spacing-2)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    overflowWrap: 'anywhere',
  },
  settingGroup: {
    gridColumn: '1 / -1',
    marginBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-1)',
    fontWeight: 600,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  // ---- history ----
  changeHead: {
    position: 'sticky',
    insetInlineStart: 0,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
  },
  changeText: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  changeTitle: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600, color: 'var(--color-text-primary)'},
  changeMeta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 'var(--spacing-2)', fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  diffAdded: {backgroundColor: 'var(--fb-added)', boxShadow: 'inset 3px 0 0 var(--fb-added-edge)'},
  diffRemoved: {backgroundColor: 'var(--fb-removed)', boxShadow: 'inset 3px 0 0 var(--fb-removed-edge)'},
  diffNo: {
    width: {default: 44, [PHONE]: 32},
    flexShrink: 0,
    paddingInlineEnd: 'var(--spacing-2)',
    fontSize: 12,
    textAlign: 'end',
    color: 'var(--color-text-secondary)',
    userSelect: 'none',
  },
  diffSign: {width: 20, flexShrink: 0, textAlign: 'center', color: 'var(--color-text-secondary)', userSelect: 'none'},
  gap: {
    paddingBlock: 'var(--spacing-1)',
    paddingInlineStart: {default: 116, [PHONE]: 92},
    fontFamily: 'var(--font-family-body)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-muted)',
  },
  // ---- about rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)'},
  railTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  versions: {listStyle: 'none', margin: 0, marginInline: 'calc(-1 * var(--spacing-2))', padding: 0},
  version: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    padding: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  versionOn: {backgroundColor: 'var(--fb-brand-wash)'},
  versionMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginBlockStart: 2,
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  plus: {color: 'var(--color-text-success)'},
  minus: {color: 'var(--color-text-error)'},
  share: {display: 'flex', gap: 2, height: 8, marginBlockEnd: 'var(--spacing-2)', borderRadius: 4, overflow: 'hidden'},
  shareRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 26,
    fontSize: 13,
    color: 'var(--color-text-primary)',
  },
  swatch: {width: 8, height: 8, borderRadius: 2, flexShrink: 0},
  shareValue: {marginInlineStart: 'auto', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  symbol: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    width: 'calc(100% + 2 * var(--spacing-2))',
    height: 28,
    marginInline: 'calc(-1 * var(--spacing-2))',
    paddingInline: 'var(--spacing-2)',
    alignItems: 'center',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  symbolName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: 12},
  versionStrip: {paddingInline: 'var(--spacing-4)', paddingBlock: 'var(--spacing-2)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  empty: {display: 'grid', placeItems: 'center', height: '100%', minHeight: 320},
});

// ============= PIECES =============

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="26" height="26" rx="7" style={{fill: 'var(--fb-brand)'}} />
      <path
        d="M4.5 14h4.2L11 7.5l3.8 11.5 2.4-5h4.3"
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{stroke: 'var(--color-background-surface)'}}
      />
    </svg>
  );
}

/** A page with a folded corner, tinted by language. */
function FileGlyph({language}: {language: Language}) {
  return (
    <svg width={14} height={16} viewBox="0 0 14 16" aria-hidden style={{color: FILE_COLOR[language], flexShrink: 0}}>
      <path d="M3 1h5l4 4v8.5A1.5 1.5 0 0 1 10.5 15h-7A1.5 1.5 0 0 1 2 13.5V2a1 1 0 0 1 1-1Z" fill="currentColor" opacity={0.18} />
      <path
        d="M8 1H3.500A1.500 1.500 0 0 0 2 2.500v11A1.500 1.500 0 0 0 3.500 15h7a1.500 1.500 0 0 0 1.500-1.500V5L8 1Zm0 0v4h4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Tokens({tokens}: {tokens: Token[]}) {
  return (
    <span {...stylex.props(s.text)}>
      {tokens.map((token, i) => (
        <span
          key={i}
          {...stylex.props(
            token.kind === 'comment' && s.tComment,
            token.kind === 'string' && s.tString,
            token.kind === 'number' && s.tNumber,
            token.kind === 'keyword' && s.tKeyword,
            token.kind === 'type' && s.tType,
            token.kind === 'call' && s.tCall,
            token.kind === 'key' && s.tKey,
          )}>
          {token.text}
        </span>
      ))}
    </span>
  );
}

function FileTree({
  files,
  open,
  selected,
  onToggle,
  onOpen,
}: {
  files: RepoFile[];
  open: Set<string>;
  selected: string;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
}) {
  const rows = treeRows(files, open);
  const [focused, setFocused] = useState(selected);
  const treeRef = useRef<HTMLDivElement>(null);
  const tabStop = rows.some(row => row.path === focused) ? focused : rows[0]?.path;

  const go = (path: string | undefined) => {
    if (path) {
      setFocused(path);
      treeRef.current?.querySelector<HTMLElement>(\`[data-path="\${path}"]\`)?.focus();
    }
  };
  const onKey = (event: KeyboardEvent, row: TreeRow, i: number) => {
    const isOpen = open.has(row.path);
    const actions: Record<string, () => void> = {
      ArrowDown: () => go(rows[i + 1]?.path),
      ArrowUp: () => go(rows[i - 1]?.path),
      Home: () => go(rows[0]?.path),
      End: () => go(rows[rows.length - 1]?.path),
      ArrowRight: () => (row.file ? undefined : isOpen ? go(rows[i + 1]?.path) : onToggle(row.path)),
      ArrowLeft: () =>
        !row.file && isOpen ? onToggle(row.path) : go(parentsOf(row.path).at(-1)),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  };

  return (
    <div ref={treeRef} role="tree" aria-label="Files" {...stylex.props(s.tree)}>
      {rows.map((row, i) => {
        const isOpen = open.has(row.path);
        const isOn = row.path === selected;
        return (
          <button
            key={row.path}
            type="button"
            role="treeitem"
            data-path={row.path}
            aria-level={row.depth + 1}
            aria-expanded={row.file ? undefined : isOpen}
            aria-selected={isOn}
            tabIndex={row.path === tabStop ? 0 : -1}
            onFocus={() => setFocused(row.path)}
            onKeyDown={event => onKey(event, row, i)}
            onClick={() => (row.file ? onOpen(row.path) : onToggle(row.path))}
            style={{paddingInlineStart: 6 + row.depth * 16}}
            {...stylex.props(s.row, isOn && s.rowOn)}>
            {Array.from({length: row.depth}, (_, level) => (
              <span key={level} style={{insetInlineStart: 12 + level * 16}} {...stylex.props(s.guide)} />
            ))}
            <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
              {!row.file && <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />}
            </span>
            {row.file ? (
              <FileGlyph language={row.file.language} />
            ) : (
              <Icon icon={isOpen ? FolderOpenIcon : FolderIcon} size="sm" color="secondary" />
            )}
            <span {...stylex.props(s.rowName)}>{row.name}</span>
            {row.file && <span {...stylex.props(s.rowMeta)}>{formatDay(row.file.changes[0].date)}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Marked({text, offset, at}: {text: string; offset: number; at: number[]}) {
  return (
    <>
      {[...text].map((letter, i) =>
        at.includes(i + offset) ? (
          <mark key={i} {...stylex.props(s.mark)}>
            {letter}
          </mark>
        ) : (
          letter
        ),
      )}
    </>
  );
}

function SearchHits({files, query, onOpen}: {files: RepoFile[]; query: string; onOpen: (path: string) => void}) {
  const hits = files
    .flatMap(file => {
      const match = fuzzy(file.path, query);
      return match ? [{file, ...match}] : [];
    })
    .sort((a, b) => a.score - b.score);
  if (hits.length === 0) {
    return (
      <div {...stylex.props(s.tree)}>
        <EmptyState isCompact title="No matching files" description="Try part of a file or folder name." />
      </div>
    );
  }
  return (
    <div {...stylex.props(s.tree)}>
      {hits.map(({file, at}) => {
        const name = nameOf(file.path);
        const start = file.path.length - name.length;
        return (
          <button
            key={file.path}
            type="button"
            onClick={() => onOpen(file.path)}
            style={{paddingInlineStart: 8}}
            {...stylex.props(s.row, s.found)}>
            <FileGlyph language={file.language} />
            <span {...stylex.props(s.foundText)}>
              <span {...stylex.props(s.rowName)}>
                <Marked text={name} offset={start} at={at} />
              </span>
              {start > 0 && (
                <span {...stylex.props(s.rowName, s.foundPath)}>
                  <Marked text={file.path.slice(0, start - 1)} offset={0} at={at} />
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function VersionList({
  versions,
  selectedId,
  onPick,
}: {
  versions: Version[];
  selectedId: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <ol {...stylex.props(s.versions)}>
      {versions.map(version => (
        <li key={version.id}>
          <button
            type="button"
            aria-current={version.id === selectedId ? 'true' : undefined}
            onClick={() => onPick(version.id)}
            {...stylex.props(s.version, version.id === selectedId && s.versionOn)}>
            <Avatar name={version.author} size={20} />
            <span>
              {version.message}
              <span {...stylex.props(s.versionMeta)}>
                {formatDay(version.date)}
                <span {...stylex.props(s.plus)}>+{version.added}</span>
                {version.removed > 0 && <span {...stylex.props(s.minus)}>−{version.removed}</span>}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const CONTEXT = 3;

function DiffView({
  version,
  language,
  isLatest,
  onRestore,
}: {
  version: Version;
  language: Language;
  isLatest: boolean;
  onRestore: () => void;
}) {
  const near = version.diff.map((_, i) =>
    version.diff.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some(line => line.kind !== 'same'),
  );
  // Colour each side from its own full text, so multi-line tokens stay right.
  const after = highlight(version.content, language);
  const before = highlight(
    version.diff.filter(line => line.kind !== 'added').map(line => line.text).join('\\n'),
    language,
  );
  const rows: ReactNode[] = [];
  for (let i = 0; i < version.diff.length; i++) {
    if (!near[i]) {
      const next = near.indexOf(true, i);
      const end = next < 0 ? version.diff.length : next;
      rows.push(
        <div key={\`gap\${i}\`} {...stylex.props(s.gap)}>
          {plural(end - i, 'unchanged line')}
        </div>,
      );
      i = end - 1;
      continue;
    }
    const line = version.diff[i];
    rows.push(
      <div
        key={i}
        {...stylex.props(s.line, line.kind === 'added' && s.diffAdded, line.kind === 'removed' && s.diffRemoved)}>
        <span {...stylex.props(s.diffNo)}>{line.before}</span>
        <span {...stylex.props(s.diffNo)}>{line.after}</span>
        <span {...stylex.props(s.diffSign)}>
          {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ''}
        </span>
        <Tokens tokens={(line.after ? after[line.after - 1] : before[(line.before ?? 1) - 1]) ?? []} />
      </div>,
    );
  }
  return (
    <>
      <div {...stylex.props(s.changeHead)}>
        <Avatar name={version.author} size="sm" />
        <div {...stylex.props(s.changeText)}>
          <h2 {...stylex.props(s.changeTitle)}>{version.message}</h2>
          <div {...stylex.props(s.changeMeta)}>
            <span>
              {version.author}, {formatDay(version.date)}
            </span>
            <span {...stylex.props(s.mono)}>{version.id}</span>
            <span {...stylex.props(s.plus)}>+{version.added}</span>
            {version.removed > 0 && <span {...stylex.props(s.minus)}>−{version.removed}</span>}
          </div>
        </div>
        {!isLatest && (
          <Button
            size="sm"
            variant="secondary"
            label="Restore this version"
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={onRestore}
          />
        )}
      </div>
      <div {...stylex.props(s.code)}>{rows}</div>
    </>
  );
}

type Json = string | number | boolean | null | {[key: string]: Json};

function JsonSettings({value}: {value: {[key: string]: Json}}) {
  return (
    <dl {...stylex.props(s.settings)}>
      {Object.entries(value).map(([key, entry]) =>
        entry !== null && typeof entry === 'object' ? (
          <div key={key} style={{display: 'contents'}}>
            <dt {...stylex.props(s.settingGroup)}>{key}</dt>
            {Object.entries(entry).map(([inner, leaf]) => (
              <div key={inner} style={{display: 'contents'}}>
                <dt {...stylex.props(s.settingName)}>{inner}</dt>
                <dd {...stylex.props(s.settingValue)}>{String(leaf)}</dd>
              </div>
            ))}
          </div>
        ) : (
          <div key={key} style={{display: 'contents'}}>
            <dt {...stylex.props(s.settingName)}>{key}</dt>
            <dd {...stylex.props(s.settingValue)}>{String(entry)}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

const canRender = (file: RepoFile) => ['md', 'json', 'csv', 'svg'].includes(file.language);

function Rendered({file}: {file: RepoFile}) {
  if (file.language === 'svg') {
    return (
      <div {...stylex.props(s.checker)}>
        <img
          src={\`data:image/svg+xml,\${encodeURIComponent(file.content)}\`}
          alt={nameOf(file.path)}
          width={192}
          height={192}
        />
      </div>
    );
  }
  if (file.language === 'csv') {
    const [header, ...rows] = linesOf(file.content).map(line => line.split(','));
    return (
      <div {...stylex.props(s.rendered)}>
        <table {...stylex.props(s.table)}>
          <thead>
            <tr>
              {header.map((name, i) => (
                <th key={name} scope="col" {...stylex.props(s.cell, s.cellHead, i > 0 && s.cellEnd)}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row[0]}>
                {row.map((value, i) => (
                  <td key={i} {...stylex.props(s.cell, i > 0 && s.cellEnd)}>
                    {i > 0 ? Number(value).toLocaleString('en-US') : value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.rendered)}>
      {file.language === 'json' ? (
        <JsonSettings value={JSON.parse(file.content)} />
      ) : (
        <Markdown headingLevelStart={2}>{file.content}</Markdown>
      )}
    </div>
  );
}

function ageOf(iso: string): string {
  const days = (Date.UTC(2026, 5, 30) - Date.parse(\`\${iso}T00:00:00Z\`)) / 86_400_000;
  return \`var(--fb-age-\${days < 31 ? 0 : days < 92 ? 1 : days < 130 ? 2 : 3})\`;
}

function CodeView({
  file,
  blame,
  selection,
  onSelect,
  onOpenVersion,
}: {
  file: RepoFile;
  /** Null hides the blame column. */
  blame: Version[] | null;
  selection: [number, number] | null;
  onSelect: (line: number, isRange: boolean) => void;
  onOpenVersion: (id: string) => void;
}) {
  const lines = useMemo(() => highlight(file.content.replace(/\\n$/, ''), file.language), [file]);
  return (
    <div {...stylex.props(s.code)}>
      {lines.map((tokens, i) => {
        const line = i + 1;
        const isOn = selection !== null && line >= selection[0] && line <= selection[1];
        const version = blame?.[i];
        const isFirst = version !== undefined && blame?.[i - 1]?.id !== version.id;
        return (
          <div
            key={line}
            data-line={line}
            {...stylex.props(s.line, isFirst && i > 0 && s.lineGroup, isOn && s.lineOn)}>
            {version && (
              <>
                {isFirst ? (
                  <button
                    type="button"
                    title={\`\${version.message} (\${version.id})\`}
                    onClick={() => onOpenVersion(version.id)}
                    {...stylex.props(s.blame)}>
                    <span {...stylex.props(s.blameText)}>{version.message}</span>
                    <span {...stylex.props(s.blameDate)}>{formatDay(version.date)}</span>
                  </button>
                ) : (
                  <span {...stylex.props(s.blame)} aria-hidden />
                )}
                <span style={{backgroundColor: ageOf(version.date)}} {...stylex.props(s.age)} />
              </>
            )}
            <button
              type="button"
              aria-label={\`Line \${line}\`}
              aria-pressed={isOn}
              onClick={event => onSelect(line, event.shiftKey)}
              {...stylex.props(s.lineNo)}>
              {line}
            </button>
            <Tokens tokens={tokens} />
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

type View = 'code' | 'rendered' | 'history';

export default function FileBrowserPreviewTemplate() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const hasRail = useMediaQuery('(min-width: 1200px)');
  const [files, setFiles] = useState(FILES);
  const [path, setPath] = useState(FIRST_OPEN);
  const [tabs, setTabs] = useState([FIRST_OPEN, 'pulse.config.json', 'README.md']);
  const [openFolders, setOpenFolders] = useState(
    () => new Set(['src', 'src/components', 'src/lib', 'docs', 'public']),
  );
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('code');
  const [versionId, setVersionId] = useState<string | null>(null);
  const [hasBlame, setHasBlame] = useState(true);
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [isFileShown, setIsFileShown] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const file = files.find(f => f.path === path);
  const versions = useMemo(() => (file ? versionsOf(file) : []), [file]);
  const blame = useMemo(() => blameOf(versions), [versions]);
  const version = versions.find(v => v.id === versionId) ?? versions[0];
  const activeView: View = view === 'rendered' && file && !canRender(file) ? 'code' : view;

  const open = (next: string) => {
    setPath(next);
    setTabs(previous => (previous.includes(next) ? previous : [...previous, next]));
    setOpenFolders(previous => new Set([...previous, ...parentsOf(next)]));
    setSelection(null);
    setVersionId(null);
    setQuery('');
    setIsFileShown(true);
    bodyRef.current?.scrollTo({top: 0, left: 0});
  };
  const closeTab = (closing: string) => {
    const next = tabs.filter(tab => tab !== closing);
    setTabs(next);
    if (closing === path) {
      setPath(next[Math.min(tabs.indexOf(closing), next.length - 1)] ?? '');
      setSelection(null);
      setVersionId(null);
    }
  };
  const openVersion = (id: string) => {
    setVersionId(id);
    setView('history');
    bodyRef.current?.scrollTo({top: 0, left: 0});
  };
  const jumpTo = (line: number) => {
    setView('code');
    setSelection([line, line]);
    requestAnimationFrame(() =>
      bodyRef.current?.querySelector(\`[data-line="\${line}"]\`)?.scrollIntoView({block: 'nearest'}),
    );
  };
  const restore = (from: Version) => {
    if (!file) {
      return;
    }
    const id = \`9b\${file.changes.length}e4d1\`;
    setFiles(previous =>
      previous.map(f =>
        f.path === file.path
          ? {
              ...f,
              content: from.content,
              changes: [
                {
                  id,
                  message: \`Restore the \${formatDay(from.date)} version\`,
                  author: 'You',
                  date: '2026-06-30',
                  undo: [[from.content, f.content]],
                },
                ...f.changes,
              ],
            }
          : f,
      ),
    );
    setVersionId(id);
    setSelection(null);
  };
  const copy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(key);
  };
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const download = () => {
    if (!file) {
      return;
    }
    const link = document.createElement('a');
    link.href = \`data:text/plain;charset=utf-8,\${encodeURIComponent(file.content)}\`;
    link.download = nameOf(file.path);
    link.click();
  };

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        event.key === 't' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !target.matches('input, textarea')
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tree = (
    <div {...stylex.props(s.treePane)}>
      <div {...stylex.props(s.treeSearch)}>
        <div {...stylex.props(s.grow)}>
          <TextInput
            ref={searchRef}
            label="Go to file"
            isLabelHidden
            size={isPhone ? 'lg' : 'md'}
            width="100%"
            placeholder="Go to file"
            startIcon={SearchIcon}
            hasClear
            value={query}
            onChange={setQuery}
            onKeyDown={event => {
              if (event.key === 'Enter' && query) {
                const best = files
                  .flatMap(f => {
                    const match = fuzzy(f.path, query);
                    return match ? [{path: f.path, score: match.score}] : [];
                  })
                  .sort((a, b) => a.score - b.score)[0];
                if (best) {
                  open(best.path);
                }
              } else if (event.key === 'Escape') {
                setQuery('');
              }
            }}
          />
        </div>
        {!isPhone && query === '' && <Kbd keys="t" />}
      </div>
      {query.trim() ? (
        <SearchHits files={files} query={query} onOpen={open} />
      ) : (
        <FileTree
          files={files}
          open={openFolders}
          selected={path}
          onOpen={open}
          onToggle={folder =>
            setOpenFolders(previous => {
              const next = new Set(previous);
              if (!next.delete(folder)) {
                next.add(folder);
              }
              return next;
            })
          }
        />
      )}
    </div>
  );

  const lineCount = file ? linesOf(file.content).length : 0;
  const shares = (Object.keys(AUTHOR_COLOR) as Author[])
    .map(author => ({author, lines: blame.filter(v => v.author === author).length}))
    .filter(share => share.lines > 0)
    .sort((a, b) => b.lines - a.lines);
  const symbols = file ? symbolsOf(file) : [];

  const about = file && (
    <div {...stylex.props(s.rail)}>
      <section>
        <h2 {...stylex.props(s.railTitle)}>History</h2>
        <VersionList
          versions={versions}
          selectedId={activeView === 'history' ? version.id : null}
          onPick={openVersion}
        />
      </section>
      <section>
        <h2 {...stylex.props(s.railTitle)}>Who wrote these {lineCount} lines</h2>
        <div aria-hidden {...stylex.props(s.share)}>
          {shares.map(({author, lines}) => (
            <span key={author} style={{flexGrow: lines, backgroundColor: AUTHOR_COLOR[author]}} />
          ))}
        </div>
        {shares.map(({author, lines}) => (
          <div key={author} {...stylex.props(s.shareRow)}>
            <span style={{backgroundColor: AUTHOR_COLOR[author]}} {...stylex.props(s.swatch)} />
            {author}
            <span {...stylex.props(s.shareValue)}>{lines}</span>
          </div>
        ))}
      </section>
      {symbols.length > 0 && (
        <section>
          <h2 {...stylex.props(s.railTitle)}>In this file</h2>
          {symbols.map(({name, line}) => (
            <button key={line} type="button" onClick={() => jumpTo(line)} {...stylex.props(s.symbol)}>
              <span {...stylex.props(s.symbolName, file.language !== 'md' && s.mono)}>{name}</span>
              <span {...stylex.props(s.rowMeta)}>{line}</span>
            </button>
          ))}
        </section>
      )}
    </div>
  );

  const parts = path.split('/');
  const pane = (
    <div {...stylex.props(s.pane)}>
      {tabs.length > 0 && (
        <div role="group" aria-label="Open files" {...stylex.props(s.tabs)}>
          {tabs.map(tab => {
            const tabFile = files.find(f => f.path === tab);
            return (
              <div key={tab} {...stylex.props(s.tab, tab === path && s.tabOn)}>
                <button
                  type="button"
                  aria-current={tab === path ? 'true' : undefined}
                  onClick={() => open(tab)}
                  {...stylex.props(s.tabButton)}>
                  {tabFile && <FileGlyph language={tabFile.language} />}
                  {nameOf(tab)}
                </button>
                <button
                  type="button"
                  aria-label={\`Close \${nameOf(tab)}\`}
                  onClick={() => closeTab(tab)}
                  {...stylex.props(s.tabClose)}>
                  <Icon icon={XIcon} size="xsm" color="inherit" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {!file ? (
        <div {...stylex.props(s.empty)}>
          <EmptyState
            icon={<Icon icon={FileIcon} size="lg" color="secondary" />}
            title="No file open"
            description="Pick one from the tree, or press t to search."
          />
        </div>
      ) : (
        <>
          <div {...stylex.props(s.bar)}>
            {isPhone && (
              <IconButton
                size="sm"
                variant="ghost"
                label="Back to files"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={() => setIsFileShown(false)}
              />
            )}
            <div {...stylex.props(s.crumbs)}>
              <Breadcrumbs>
                {parts.map((part, i) => (
                  <BreadcrumbItem
                    key={part}
                    isCurrent={i === parts.length - 1}
                    onClick={
                      i < parts.length - 1
                        ? () => {
                            const folder = parts.slice(0, i + 1).join('/');
                            setOpenFolders(previous => new Set([...previous, folder]));
                            setQuery('');
                            setIsFileShown(false);
                          }
                        : undefined
                    }>
                    {part}
                  </BreadcrumbItem>
                ))}
              </Breadcrumbs>
            </div>
            {activeView === 'code' && !isPhone && (
              <ToggleButton
                size="sm"
                label="Blame"
                isPressed={hasBlame}
                onPressedChange={() => setHasBlame(!hasBlame)}
              />
            )}
            <SegmentedControl
              size="sm"
              label="View"
              style={{fontSize: 13}}
              value={activeView}
              onChange={value => {
                setView(value as View);
                bodyRef.current?.scrollTo({top: 0, left: 0});
              }}>
              <SegmentedControlItem value="code" label="Code" />
              {canRender(file) ? <SegmentedControlItem value="rendered" label="Rendered" /> : null}
              <SegmentedControlItem value="history" label="History" />
            </SegmentedControl>
            <IconButton
              size="sm"
              variant="ghost"
              label={copied === 'file' ? 'Copied' : 'Copy file'}
              tooltip={copied === 'file' ? 'Copied' : 'Copy file'}
              icon={<Icon icon={copied === 'file' ? CheckIcon : CopyIcon} size="sm" />}
              onClick={() => copy('file', file.content)}
            />
            <IconButton
              size="sm"
              variant="ghost"
              label="Download file"
              tooltip="Download file"
              icon={<Icon icon={DownloadIcon} size="sm" />}
              onClick={download}
            />
          </div>
          <div {...stylex.props(s.bodyWrap)}>
            <div ref={bodyRef} tabIndex={0} role="region" aria-label={nameOf(path)} {...stylex.props(s.body)}>
              {activeView === 'code' ? (
                <CodeView
                  file={file}
                  blame={hasBlame && !isPhone ? blame : null}
                  selection={selection}
                  onOpenVersion={openVersion}
                  onSelect={(line, isRange) =>
                    setSelection(previous =>
                      isRange && previous
                        ? [Math.min(previous[0], line), Math.max(previous[1], line)]
                        : previous?.[0] === line && previous[1] === line
                          ? null
                          : [line, line],
                    )
                  }
                />
              ) : activeView === 'rendered' ? (
                <Rendered file={file} />
              ) : (
                <>
                  {!hasRail && (
                    <div {...stylex.props(s.versionStrip)}>
                      <VersionList versions={versions} selectedId={version.id} onPick={openVersion} />
                    </div>
                  )}
                  <DiffView
                    version={version}
                    language={file.language}
                    isLatest={version === versions[0]}
                    onRestore={() => restore(version)}
                  />
                </>
              )}
            </div>
            {activeView === 'code' && selection && (
              <div {...stylex.props(s.selection)}>
                <div {...stylex.props(s.selectionCard)}>
                  {selection[0] === selection[1]
                    ? \`Line \${selection[0]}\`
                    : \`Lines \${selection[0]} to \${selection[1]}\`}
                  <Button
                    size="sm"
                    variant="ghost"
                    label={copied === 'link' ? 'Copied' : 'Copy link'}
                    icon={<Icon icon={copied === 'link' ? CheckIcon : LinkIcon} size="sm" />}
                    onClick={() =>
                      copy('link', \`https://git.pulse.example/pulse-web/\${path}#L\${selection[0]}-L\${selection[1]}\`)
                    }
                  />
                  <IconButton
                    size="sm"
                    variant="ghost"
                    label="Clear selection"
                    icon={<Icon icon={XIcon} size="sm" />}
                    onClick={() => setSelection(null)}
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <span {...stylex.props(s.owner)}>pulse /</span>
              <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                pulse-web
              </Heading>
              <span {...stylex.props(s.branch)}>
                <Icon icon={GitBranchIcon} size="sm" color="secondary" />
                main
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={272} padding={0} isScrollable={false} role="navigation" label="Files">
              {tree}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            {isPhone && !isFileShown ? tree : pane}
          </LayoutContent>
        }
        end={
          hasRail && file ? (
            <LayoutPanel hasDivider width={288} padding={4} role="complementary" label="About this file">
              {about}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};