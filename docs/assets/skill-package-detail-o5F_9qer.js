var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Skillyard, a registry page for one installable agent skill.
 *
 * Frame: Layout height="fill". A 60px header holds the mark and the path.
 * The page below is one scroll: identity and install command, then a code
 * browser or the version history beside a 296px facts column.
 *
 * The history is computed. Each version stores its real files, and the
 * inline diffs, line counts and changed-file letters all come from running
 * a line diff between neighbours. Picking a version swaps the files on
 * screen, the install command and the tab list together.
 *
 * Interaction contract:
 *   runner      rewrites the install command; Copy puts it on the clipboard
 *   line number highlights the line; shift extends the range
 *   version     opens its diff; "Use this version" pins the workspace to it
 *   visibility  asks before going public, because copies cannot be recalled
 *
 * Responsive contract:
 *   >=1000px  files or history | 296px facts column
 *   <1000px   facts move below; <640px the install runner becomes a menu,
 *             code scrolls sideways under a fixed gutter, and diffs keep one
 *             line-number column instead of two
 *
 * Fixture policy: fixed files, dates and install counts.
 */

import {useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Token} from '@astryxdesign/core/Token';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CalendarClockIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  FileSearchIcon,
  GlobeIcon,
  LockIcon,
  MessageSquareIcon,
  SquareTerminalIcon,
  TerminalIcon,
} from 'lucide-react';

// ============= PACKAGE FILES =============

type Lang = 'md' | 'sh' | 'yaml' | 'json';

interface PackageFile {
  path: string;
  isExecutable?: boolean;
  text: string;
}

const SKILL_4 = \`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request, or when a scheduled run finds one that has waited for
more than a day.

## Steps

1. Run \\\`scripts/fetch-diff.sh <number>\\\` to get the diff and the
   description. Stop if the pull request is a draft.
2. Read \\\`checks.yaml\\\`. Apply every check whose \\\`paths\\\` match.
3. Post one inline comment per finding. Quote the line, say what
   breaks, and suggest a change.
4. Finish with a summary of at most five sentences.

## What not to do

- Do not approve or merge. A person does that.
- Do not repeat what the linter already says.
- Do not comment on code the pull request did not touch.
\`;

const SKILL_3 = \`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request.

## Steps

1. Run \\\`scripts/fetch-diff.sh <number>\\\` to get the diff and the
   description.
2. Read \\\`checks.yaml\\\`. Apply every check whose \\\`paths\\\` match.
3. Post one inline comment per finding. Quote the line, say what
   breaks, and suggest a change.
4. Finish with a summary.

## What not to do

- Do not approve or merge. A person does that.
- Do not repeat what the linter already says.
\`;

const SKILL_2 = \`---
name: pr-review
description: Review an open pull request against the team checklist.
---

# PR review

Use this skill when someone asks for a review of an open pull
request.

## Steps

1. Run \\\`scripts/fetch-diff.sh <number>\\\` to get the diff and the
   description.
2. Work through the checklist below.
3. Post one inline comment per finding.
4. Finish with a summary.

## Checklist

- Correctness: does the change do what the title says?
- Tests: new behavior needs new coverage.
- Naming: no abbreviations in exported names.
\`;

const FETCH_4 = \`#!/usr/bin/env bash
# Prints the description and diff of one pull request.
set -euo pipefail

pr="\\\${1:?usage: fetch-diff.sh <number>}"
max_files="$(jq -r .maxFiles config.json)"

if [[ "$(gh pr view "$pr" --json isDraft -q .isDraft)" == "true" ]]; then
  echo "pull request $pr is a draft, skipping" >&2
  exit 3
fi

files="$(gh pr view "$pr" --json files -q '.files | length')"
if (( files > max_files )); then
  echo "$files files is over the limit of $max_files" >&2
  exit 4
fi

gh pr view "$pr" --json title,body
gh pr diff "$pr"
\`;

const FETCH_2 = \`#!/usr/bin/env bash
# Prints the description and diff of one pull request.
set -euo pipefail

pr="$1"

gh pr view "$pr" --json title,body
gh pr diff "$pr"
\`;

const CHECKS_4 = \`# A check runs when a changed file matches one of its paths.
checks:
  - id: correctness
    paths: ["**/*"]
    ask: Does the change do what the title says?

  - id: tests
    paths: ["src/**"]
    ask: Is every new branch covered by a test?

  - id: migrations
    paths: ["db/migrate/**"]
    ask: Can this run while the old version still serves traffic?
    severity: blocking

  - id: public-api
    paths: ["src/api/**"]
    ask: Would an existing client keep working?
    severity: blocking
\`;

const CHECKS_3 = \`# A check runs when a changed file matches one of its paths.
checks:
  - id: correctness
    paths: ["**/*"]
    ask: Does the change do what the title says?

  - id: tests
    paths: ["src/**"]
    ask: Is every new branch covered by a test?

  - id: migrations
    paths: ["db/**"]
    ask: Is there a way back?
\`;

const CONFIG_4 = \`{
  "maxFiles": 60,
  "maxComments": 12,
  "skipDrafts": true
}
\`;

const CONFIG_2 = \`{
  "maxFiles": 40
}
\`;

interface Version {
  id: string;
  date: string;
  author: string;
  note: string;
  files: PackageFile[];
}

/** Newest first. */
const VERSIONS: Version[] = [
  {
    id: '3.2.0',
    date: '26 June 2026',
    author: 'Jane Park',
    note: 'Skips drafts, stops at large pull requests, and checks migrations for safe rollout.',
    files: [
      {path: 'SKILL.md', text: SKILL_4},
      {path: 'scripts/fetch-diff.sh', isExecutable: true, text: FETCH_4},
      {path: 'checks.yaml', text: CHECKS_4},
      {path: 'config.json', text: CONFIG_4},
    ],
  },
  {
    id: '3.1.0',
    date: '2 June 2026',
    author: 'Omar Said',
    note: 'Moves the checklist into checks.yaml, so each team can have its own.',
    files: [
      {path: 'SKILL.md', text: SKILL_3},
      {path: 'scripts/fetch-diff.sh', isExecutable: true, text: FETCH_2},
      {path: 'checks.yaml', text: CHECKS_3},
      {path: 'config.json', text: CONFIG_2},
    ],
  },
  {
    id: '3.0.0',
    date: '11 May 2026',
    author: 'Jane Park',
    note: 'First version that comments inline instead of in one long message.',
    files: [
      {path: 'SKILL.md', text: SKILL_2},
      {path: 'scripts/fetch-diff.sh', isExecutable: true, text: FETCH_2},
      {path: 'config.json', text: CONFIG_2},
    ],
  },
];

// ============= DIFF =============

interface DiffLine {
  kind: 'same' | 'add' | 'del' | 'skip';
  text: string;
  oldNo?: number;
  newNo?: number;
}

interface FileDiff {
  path: string;
  letter: 'A' | 'M' | 'D';
  added: number;
  removed: number;
  lines: DiffLine[];
}

const linesOf = (text: string) => (text ? text.replace(/\\n$/, '').split('\\n') : []);

/** Longest common subsequence over lines, folded to three lines of context. */
function diffText(before: string, after: string): DiffLine[] {
  const a = linesOf(before);
  const b = linesOf(after);
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const all: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      all.push({kind: 'same', text: a[i], oldNo: ++i, newNo: ++j});
    } else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) {
      all.push({kind: 'del', text: a[i], oldNo: ++i});
    } else {
      all.push({kind: 'add', text: b[j], newNo: ++j});
    }
  }
  const keep = all.map((_, at) => all.slice(Math.max(0, at - 3), at + 4).some(line => line.kind !== 'same'));
  const folded: DiffLine[] = [];
  let hidden = 0;
  all.forEach((line, at) => {
    if (keep[at]) {
      if (hidden > 0) folded.push({kind: 'skip', text: \`\${hidden} unchanged \${hidden === 1 ? 'line' : 'lines'}\`});
      hidden = 0;
      folded.push(line);
    } else {
      hidden++;
    }
  });
  if (hidden > 0) folded.push({kind: 'skip', text: \`\${hidden} unchanged \${hidden === 1 ? 'line' : 'lines'}\`});
  return folded;
}

function diffVersions(before: Version | undefined, after: Version): FileDiff[] {
  const paths = [...new Set([...after.files, ...(before?.files ?? [])].map(file => file.path))];
  return paths.flatMap(path => {
    const old = before?.files.find(file => file.path === path);
    const now = after.files.find(file => file.path === path);
    if (old?.text === now?.text) return [];
    const lines = diffText(old?.text ?? '', now?.text ?? '');
    return [
      {
        path,
        letter: !old ? ('A' as const) : !now ? ('D' as const) : ('M' as const),
        added: lines.filter(line => line.kind === 'add').length,
        removed: lines.filter(line => line.kind === 'del').length,
        lines,
      },
    ];
  });
}

const CHANGES: Record<string, FileDiff[]> = Object.fromEntries(
  VERSIONS.map((version, index) => [version.id, diffVersions(VERSIONS[index + 1], version)]),
);

// ============= SYNTAX =============

type Ink = 'key' | 'string' | 'comment' | 'variable' | 'number' | 'heading';

const GRAMMAR: Record<Lang, Array<[Ink, RegExp]>> = {
  md: [
    ['heading', /^#{1,3} .+/],
    ['key', /^(name|description)(?=:)/],
    ['comment', /^---$/],
    ['string', /\`[^\`]+\`/],
    ['variable', /^\\s*(\\d+\\.|-)(?= )/],
  ],
  sh: [
    ['comment', /^#.*/],
    ['string', /"[^"]*"|'[^']*'/],
    ['key', /\\b(if|then|fi|exit|set|echo)\\b/],
    ['variable', /\\$\\{?[\\w:?]+\\}?/],
    ['number', /\\b\\d+\\b/],
  ],
  yaml: [
    ['comment', /^#.*/],
    ['string', /"[^"]*"/],
    ['key', /\\b[\\w-]+(?=:)/],
    ['variable', /\\bblocking\\b/],
  ],
  json: [
    ['key', /"[^"]+"(?=:)/],
    ['number', /\\b\\d+\\b/],
    ['variable', /\\b(true|false)\\b/],
  ],
};

const langOf = (path: string) => path.split('.').pop() as Lang;

/** Splits a line at the earliest match each time, so rules never overlap. */
function tokenize(line: string, lang: Lang): Array<{text: string; ink?: Ink}> {
  const out: Array<{text: string; ink?: Ink}> = [];
  let rest = line;
  let isStart = true;
  while (rest) {
    let best: {at: number; text: string; ink: Ink} | null = null;
    for (const [ink, pattern] of GRAMMAR[lang]) {
      if (!isStart && pattern.source.startsWith('^')) continue;
      const match = pattern.exec(rest);
      if (match && match[0] && (!best || match.index < best.at)) best = {at: match.index, text: match[0], ink};
    }
    if (!best) {
      out.push({text: rest});
      break;
    }
    if (best.at > 0) out.push({text: rest.slice(0, best.at)});
    out.push({text: best.text, ink: best.ink});
    rest = rest.slice(best.at + best.text.length);
    isStart = false;
  }
  return out;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#51650B, #C6DC62)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A2100)',
  '--color-text-accent': 'light-dark(#51650B, #C6DC62)',
  '--sk-soft': 'light-dark(rgba(81, 101, 11, 0.09), rgba(198, 220, 98, 0.12))',
  '--sk-line': 'light-dark(#EEF3D6, #33381F)',
  '--sk-panel': 'light-dark(#F6F8F9, #18191A)',
  '--sk-add': 'light-dark(#E2F5E6, #17321F)',
  '--sk-del': 'light-dark(#FCE8E9, #3B1D21)',
  '--sk-add-ink': 'light-dark(#13743A, #74D391)',
  '--sk-del-ink': 'light-dark(#B4232F, #FF98A0)',
  '--sk-mod-ink': 'light-dark(#8A5A00, #F0C05A)',
  '--sk-key': 'light-dark(#7A3AB0, #CDA2F5)',
  '--sk-string': 'light-dark(#0B6B57, #7FD6BE)',
  '--sk-comment': 'light-dark(#64737F, #8C949D)',
  '--sk-variable': 'light-dark(#A8480B, #F5A86C)',
  '--sk-number': 'light-dark(#1A5BB8, #8DBBFF)',
  '--sk-heading': 'light-dark(#51650B, #C6DC62)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const MONO = 'var(--font-family-code)';

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-5)', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 17, fontWeight: 600},
  brandMark: {width: 28, height: 28},
  scroller: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)'},
  column: {
    maxWidth: 1160,
    marginInline: 'auto',
    paddingBlockStart: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'},
    paddingBlockEnd: 'var(--spacing-12)',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
  },
  // ---- identity ----
  identity: {
    display: 'grid',
    gridTemplateColumns: {default: '72px minmax(0, 1fr) auto', [PHONE]: '56px minmax(0, 1fr)'},
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    rowGap: 'var(--spacing-4)',
    alignItems: 'center',
  },
  glyph: {display: 'block', width: '100%', height: 'auto'},
  nameRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 'var(--spacing-3)', rowGap: 'var(--spacing-1)'},
  name: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 24},
    lineHeight: '34px',
    fontWeight: 650,
    letterSpacing: '-0.015em',
  },
  description: {
    margin: 0,
    marginBlockStart: 2,
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    fontSize: {default: 16, [PHONE]: 15},
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  enable: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  // ---- install ----
  install: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    alignItems: 'center',
    marginBlockStart: 'var(--spacing-6)',
    minHeight: 52,
    paddingInline: 'var(--spacing-2)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--sk-panel)',
  },
  installPhone: {gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 'var(--spacing-1)', paddingBlock: 'var(--spacing-2)'},
  command: {
    paddingInline: 'var(--spacing-4)',
    fontFamily: MONO,
    fontSize: 14,
    lineHeight: '24px',
    whiteSpace: 'nowrap',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  commandPhone: {gridColumn: '1 / -1', paddingInline: 'var(--spacing-2)', fontSize: 12},
  prompt: {marginInlineEnd: 10, color: 'var(--sk-comment)', userSelect: 'none'},
  // ---- body ----
  body: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 296px', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-10)',
    rowGap: 'var(--spacing-8)',
    alignItems: 'start',
    marginBlockStart: 'var(--spacing-5)',
  },
  panel: {paddingBlockStart: 'var(--spacing-4)'},
  // ---- code browser ----
  browser: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    overflow: 'hidden',
  },
  strip: {
    display: 'flex',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    backgroundColor: 'var(--sk-panel)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  fileTab: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
    height: 42,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: MONO,
    fontSize: 13,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  fileTabOn: {
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 2px 0 var(--color-accent)',
  },
  fileMark: {
    display: 'inline-grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    borderRadius: 4,
    fontFamily: MONO,
    fontSize: 10,
    fontWeight: 700,
    flexShrink: 0,
  },
  fileBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 48,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  push: {marginInlineStart: 'auto'},
  code: {margin: 0, paddingBlock: 'var(--spacing-3)', overflowX: 'auto', fontFamily: MONO, fontSize: 13, lineHeight: '22px'},
  codeInner: {display: 'block', width: 'max-content', minWidth: '100%'},
  codeLine: {display: 'flex', whiteSpace: 'pre'},
  codeLineOn: {backgroundColor: 'var(--sk-line)'},
  gutter: {
    position: 'sticky',
    insetInlineStart: 0,
    flexShrink: 0,
    width: {default: 56, [PHONE]: 42},
    paddingBlock: 0,
    paddingInlineStart: 0,
    paddingInlineEnd: {default: 18, [PHONE]: 12},
    borderWidth: 0,
    backgroundColor: 'var(--color-background-surface)',
    color: {default: 'var(--sk-comment)', ':hover': 'var(--color-text-primary)'},
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: '22px',
    textAlign: 'end',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  gutterOn: {backgroundColor: 'var(--sk-line)', color: 'var(--color-text-primary)'},
  codeText: {paddingInlineEnd: 'var(--spacing-5)'},
  reading: {paddingBlock: 'var(--spacing-5)', paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  // ---- history ----
  history: {listStyle: 'none', margin: 0, padding: 0},
  version: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-6)',
  },
  spine: {
    position: 'absolute',
    insetInlineStart: 11,
    insetBlockStart: 26,
    insetBlockEnd: 0,
    width: 2,
    backgroundColor: 'var(--color-border)',
  },
  node: {
    width: 12,
    height: 12,
    marginBlockStart: 8,
    marginInlineStart: 6,
    boxSizing: 'border-box',
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-surface)',
  },
  nodeOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  versionHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 28},
  versionId: {margin: 0, fontSize: 17, lineHeight: '28px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  note: {margin: 0, marginBlockStart: 2, maxWidth: 600, fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},
  files: {
    display: 'grid',
    marginBlockStart: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    overflow: 'hidden',
  },
  fileDiff: {borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', minWidth: 0},
  fileHead: {
    display: 'grid',
    gridTemplateColumns: '16px 14px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    width: '100%',
    minHeight: {default: 40, [PHONE]: 46},
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    backgroundColor: {default: 'var(--sk-panel)', [HOVER]: {default: 'var(--sk-panel)', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: MONO,
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  chevron: {
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
    color: 'var(--color-text-secondary)',
  },
  chevronOn: {transform: 'rotate(90deg)'},
  letter: {fontWeight: 700},
  path: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  counts: {display: 'inline-flex', gap: 'var(--spacing-2)', fontVariantNumeric: 'tabular-nums'},
  addInk: {color: 'var(--sk-add-ink)'},
  delInk: {color: 'var(--sk-del-ink)'},
  diff: {
    margin: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    overflowX: 'auto',
    fontFamily: MONO,
    fontSize: 12.5,
    lineHeight: '21px',
  },
  diffAdd: {backgroundColor: 'var(--sk-add)'},
  diffDel: {backgroundColor: 'var(--sk-del)'},
  diffNo: {
    flexShrink: 0,
    width: {default: 40, [PHONE]: 34},
    paddingInlineEnd: 10,
    boxSizing: 'border-box',
    textAlign: 'end',
    fontSize: 12,
    color: 'var(--sk-comment)',
    userSelect: 'none',
  },
  diffOld: {display: {default: 'block', [PHONE]: 'none'}},
  sign: {flexShrink: 0, width: 18, userSelect: 'none'},
  skip: {
    display: 'block',
    paddingBlock: 3,
    paddingInlineStart: {default: 98, [PHONE]: 52},
    backgroundColor: 'var(--sk-panel)',
    color: 'var(--sk-comment)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 12,
  },
  // ---- facts ----
  side: {display: 'grid', gap: 'var(--spacing-7)'},
  sideTitle: {margin: 0, marginBlockEnd: 'var(--spacing-2)', fontSize: 15, lineHeight: '22px', fontWeight: 600},
  big: {display: 'block', fontSize: 24, lineHeight: '30px', fontWeight: 650, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},
  spark: {display: 'block', width: '100%', height: 64, marginBlockStart: 'var(--spacing-2)', overflow: 'visible', touchAction: 'pan-y'},
  trigger: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 52,
  },
  triggerSub: {display: 'block', fontSize: 13, color: 'var(--color-text-secondary)'},
  permission: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 30},
  facts: {display: 'grid', gridTemplateColumns: '88px minmax(0, 1fr)', rowGap: 'var(--spacing-2)', margin: 0},
  factKey: {margin: 0, color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  visibility: {margin: 0, marginBlockEnd: 'var(--spacing-3)', textWrap: 'pretty', color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 9.500 14 6l7 3.500v9L14 22l-7-3.500Z M7 9.500l7 3.500 7-3.500M14 13v9" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.800" strokeLinejoin="round" />
    </svg>
  );
}

function SkillGlyph() {
  return (
    <svg viewBox="0 0 72 72" aria-hidden {...stylex.props(s.glyph)}>
      <rect width="72" height="72" rx="18" fill="#2A3208" />
      <g fill="none" stroke="#C6DC62" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="24" cy="20" r="5" />
        <circle cx="24" cy="52" r="5" />
        <path d="M24 25v22M48 41V30c0-5-3-9-9-9h-4M39 16l-5 5 5 5" />
        <path d="M41 51l5 5 10-11" stroke="#F4F8DC" />
      </g>
    </svg>
  );
}

const FILE_MARKS: Record<Lang, {text: string; tone: string}> = {
  md: {text: 'M', tone: 'blue'},
  sh: {text: '$', tone: 'green'},
  yaml: {text: 'Y', tone: 'pink'},
  json: {text: '{}', tone: 'orange'},
};

function FileMark({path}: {path: string}) {
  const {text, tone} = FILE_MARKS[langOf(path)];
  return (
    <span
      aria-hidden
      {...stylex.props(s.fileMark)}
      style={{backgroundColor: \`var(--color-background-\${tone})\`, color: \`var(--color-text-\${tone})\`}}>
      {text}
    </span>
  );
}

function CodeText({line, lang}: {line: string; lang: Lang}): ReactNode {
  if (!line) return '\\u200b';
  return tokenize(line, lang).map((token, index) =>
    token.ink ? (
      <span key={index} style={{color: \`var(--sk-\${token.ink})\`, fontWeight: token.ink === 'heading' ? 700 : undefined}}>
        {token.text}
      </span>
    ) : (
      token.text
    ),
  );
}

function CopyButton({text, label}: {text: string; label: string}) {
  const {copy, isCopied} = useClipboard({announce: 'Copied'});
  return (
    <IconButton
      variant="ghost"
      label={isCopied ? 'Copied' : label}
      tooltip={isCopied ? 'Copied' : label}
      icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color={isCopied ? 'accent' : 'primary'} />}
      onClick={() => void copy(text)}
    />
  );
}

function CodeBrowser({version}: {version: Version}) {
  const [path, setPath] = useState('SKILL.md');
  const [mode, setMode] = useState<'code' | 'read'>('code');
  const [range, setRange] = useState<[number, number] | null>(null);
  const file = version.files.find(item => item.path === path) ?? version.files[0];
  const lang = langOf(file.path);
  const lines = linesOf(file.text);
  const isReading = lang === 'md' && mode === 'read';
  const [from, to] = range ? [Math.min(...range), Math.max(...range)] : [0, 0];

  const pickLine = (event: MouseEvent, number: number) => {
    if (event.shiftKey && range) setRange([range[0], number]);
    else setRange(range && from === number && to === number ? null : [number, number]);
  };

  return (
    <div {...stylex.props(s.browser)}>
      <div role="tablist" aria-label="Files" {...stylex.props(s.strip)}>
        {version.files.map(item => (
          <button
            key={item.path}
            type="button"
            role="tab"
            aria-selected={item.path === file.path}
            onClick={() => {
              setPath(item.path);
              setRange(null);
            }}
            {...stylex.props(s.fileTab, item.path === file.path && s.fileTabOn)}>
            <FileMark path={item.path} />
            {item.path}
          </button>
        ))}
      </div>
      <div {...stylex.props(s.fileBar)}>
        {range ? (
          <span>
            {from === to ? \`Line \${from}\` : \`Lines \${from} to \${to}\`}
          </span>
        ) : (
          <span>
            {lines.length} lines{file.isExecutable ? ', executable' : ''}
          </span>
        )}
        <span {...stylex.props(s.push)} />
        {lang === 'md' && (
          <SegmentedControl size="sm" label="Show as" value={mode} onChange={value => setMode(value as 'code' | 'read')}>
            <SegmentedControlItem value="code" label="Code" />
            <SegmentedControlItem value="read" label="Preview" />
          </SegmentedControl>
        )}
        <CopyButton
          text={range ? lines.slice(from - 1, to).join('\\n') : file.text}
          label={range ? 'Copy selected lines' : 'Copy file'}
        />
      </div>
      {isReading ? (
        <div {...stylex.props(s.reading)}>
          <Markdown>{file.text.replace(/^---[\\s\\S]*?---\\n+/, '')}</Markdown>
        </div>
      ) : (
        <pre {...stylex.props(s.code)}>
          <code {...stylex.props(s.codeInner)}>
            {lines.map((line, index) => {
              const number = index + 1;
              const isOn = number >= from && number <= to;
              return (
                <span key={number} {...stylex.props(s.codeLine, isOn && s.codeLineOn)}>
                  <button
                    type="button"
                    tabIndex={number === (range ? from : 1) ? 0 : -1}
                    aria-label={\`Line \${number}\`}
                    aria-pressed={isOn}
                    onClick={event => pickLine(event, number)}
                    {...stylex.props(s.gutter, isOn && s.gutterOn)}>
                    {number}
                  </button>
                  <span {...stylex.props(s.codeText)}>
                    <CodeText line={line} lang={lang} />
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      )}
    </div>
  );
}

const LETTERS = {
  A: {label: 'Added', color: 'var(--sk-add-ink)'},
  M: {label: 'Changed', color: 'var(--sk-mod-ink)'},
  D: {label: 'Removed', color: 'var(--sk-del-ink)'},
};

function FileDiffRow({diff, isFirst}: {diff: FileDiff; isFirst: boolean}) {
  const [isOpen, setIsOpen] = useState(isFirst);
  const lang = langOf(diff.path);
  const letter = LETTERS[diff.letter];
  return (
    <div {...stylex.props(s.fileDiff)}>
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.fileHead)}>
        <ChevronRightIcon size={15} {...stylex.props(s.chevron, isOpen && s.chevronOn)} />
        <span title={letter.label} aria-label={letter.label} {...stylex.props(s.letter)} style={{color: letter.color}}>
          {diff.letter}
        </span>
        <span {...stylex.props(s.path)}>{diff.path}</span>
        <span {...stylex.props(s.counts)}>
          {diff.added > 0 && <span {...stylex.props(s.addInk)}>+{diff.added}</span>}
          {diff.removed > 0 && <span {...stylex.props(s.delInk)}>−{diff.removed}</span>}
        </span>
      </button>
      {isOpen && (
        <pre tabIndex={0} aria-label={\`Changes to \${diff.path}\`} {...stylex.props(s.diff)}>
          <code {...stylex.props(s.codeInner)}>
            {diff.lines.map((line, index) =>
              line.kind === 'skip' ? (
                <span key={index} {...stylex.props(s.skip)}>
                  {line.text}
                </span>
              ) : (
                <span
                  key={index}
                  {...stylex.props(s.codeLine, line.kind === 'add' && s.diffAdd, line.kind === 'del' && s.diffDel)}>
                  <span {...stylex.props(s.diffNo, s.diffOld)}>{line.oldNo}</span>
                  <span {...stylex.props(s.diffNo)}>{line.newNo}</span>
                  <span {...stylex.props(s.sign, line.kind === 'add' && s.addInk, line.kind === 'del' && s.delInk)}>
                    {line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ''}
                  </span>
                  <span {...stylex.props(s.codeText)}>
                    <CodeText line={line.text} lang={lang} />
                  </span>
                </span>
              ),
            )}
          </code>
        </pre>
      )}
    </div>
  );
}

const INSTALLS = [
  212, 240, 226, 251, 268, 260, 244, 281, 302, 296, 318, 341, 330, 352, 377, 361, 390, 402, 388, 431,
  446, 470, 462, 495, 528, 561,
];

function InstallTrend() {
  const [at, setAt] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const shown = at ?? INSTALLS.length - 1;
  const x = (i: number) => (i / (INSTALLS.length - 1)) * 100;
  const y = (v: number) => 100 - ((v - 150) / (580 - 150)) * 100;
  const line = INSTALLS.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(2)} \${y(v).toFixed(2)}\`).join('');
  const track = (event: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setAt(Math.round(share * (INSTALLS.length - 1)));
  };
  const weeksAgo = INSTALLS.length - 1 - shown;
  return (
    <section>
      <h2 {...stylex.props(s.sideTitle)}>Installs</h2>
      <span {...stylex.props(s.big)}>{INSTALLS[shown]}</span>
      <span {...stylex.props(s.quiet)}>
        {weeksAgo === 0 ? 'this week' : weeksAgo === 1 ? 'last week' : \`\${weeksAgo} weeks ago\`}
      </span>
      <svg
        ref={ref}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="img"
        aria-label="Weekly installs grew from 212 to 561 in six months"
        onPointerMove={track}
        onPointerLeave={() => setAt(null)}
        {...stylex.props(s.spark)}>
        <path d={\`\${line}L100 100L0 100Z\`} fill="var(--sk-soft)" />
        <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {/* A zero-length round stroke stays circular in a stretched viewBox. */}
        <path
          d={\`M\${x(shown)} \${y(INSTALLS[shown])}h0.001\`}
          stroke="var(--color-accent)"
          strokeWidth="9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </section>
  );
}

// ============= PAGE =============

const NAME = 'corestack/pr-review';
const RUNNERS = ['npm', 'pnpm', 'bun', 'curl'] as const;
type Runner = (typeof RUNNERS)[number];

const COMMANDS: Record<Runner, (version: string) => string> = {
  npm: version => \`npx skillyard add \${NAME}@\${version}\`,
  pnpm: version => \`pnpm dlx skillyard add \${NAME}@\${version}\`,
  bun: version => \`bunx skillyard add \${NAME}@\${version}\`,
  curl: version => \`curl -fsSL skillyard.example/\${NAME}/\${version} | sh\`,
};

const TRIGGERS: Array<{id: string; icon: IconType; title: string; detail: string}> = [
  {id: 'command', icon: SquareTerminalIcon, title: '/pr-review', detail: 'In any chat'},
  {id: 'schedule', icon: CalendarClockIcon, title: 'Weekdays at 9:00', detail: 'For reviews older than a day'},
];

const PERMISSIONS: Array<{icon: IconType; text: string}> = [
  {icon: FileSearchIcon, text: 'Read files in the repository'},
  {icon: TerminalIcon, text: 'Run gh and jq'},
  {icon: MessageSquareIcon, text: 'Comment on pull requests'},
];

export default function SkillPackageDetail() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const latest = VERSIONS[0].id;
  const [versionId, setVersionId] = useState(latest);
  const [pinned, setPinned] = useState(latest);
  const [tab, setTab] = useState<'files' | 'versions'>('files');
  const [runner, setRunner] = useState<Runner>('npm');
  const [isEnabled, setIsEnabled] = useState(true);
  const [triggers, setTriggers] = useState<string[]>(['command']);
  const [isPublic, setIsPublic] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [openVersions, setOpenVersions] = useState<string[]>([latest]);

  const version = VERSIONS.find(item => item.id === versionId)!;
  const command = COMMANDS[runner](versionId);
  const size = useMemo(
    () => (version.files.reduce((sum, file) => sum + file.text.length, 0) / 1024).toFixed(1),
    [version],
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <span {...stylex.props(s.brand)}>
                <BrandMark />
                {!isPhone && 'Skillyard'}
              </span>
              <Breadcrumbs label="Path">
                <BreadcrumbItem href="#skill-package-detail">Skills</BreadcrumbItem>
                <BreadcrumbItem href="#skill-package-detail">corestack</BreadcrumbItem>
                <BreadcrumbItem isCurrent>pr-review</BreadcrumbItem>
              </Breadcrumbs>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.column)}>
                <header {...stylex.props(s.identity)}>
                  <SkillGlyph />
                  <div>
                    <div {...stylex.props(s.nameRow)}>
                      <h1 {...stylex.props(s.name)}>pr-review</h1>
                      <Token
                        size="sm"
                        color={isPublic ? 'green' : 'default'}
                        label={isPublic ? 'Public' : 'Private'}
                        icon={<Icon icon={isPublic ? GlobeIcon : LockIcon} size="xsm" color="inherit" />}
                      />
                    </div>
                    {!isPhone && (
                      <p {...stylex.props(s.description)}>
                        Reviews an open pull request against your team’s checklist and comments inline.
                      </p>
                    )}
                    {isPhone && <span {...stylex.props(s.quiet)}>by corestack</span>}
                  </div>
                  {isPhone && (
                    <p {...stylex.props(s.description)}>
                      Reviews an open pull request against your team’s checklist and comments inline.
                    </p>
                  )}
                  <div {...stylex.props(s.enable)}>
                    <Switch
                      label={isEnabled ? 'Enabled' : 'Disabled'}
                      labelPosition={isPhone ? 'end' : 'start'}
                      value={isEnabled}
                      onChange={setIsEnabled}
                    />
                  </div>
                </header>

                <div {...stylex.props(s.install, isPhone && s.installPhone)}>
                  {isPhone ? (
                    <Selector
                      label="Runner"
                      isLabelHidden
                      size="sm"
                      width={96}
                      value={runner}
                      onChange={value => setRunner(value as Runner)}
                      options={[...RUNNERS]}
                    />
                  ) : (
                    <SegmentedControl label="Runner" value={runner} onChange={value => setRunner(value as Runner)}>
                      {RUNNERS.map(item => (
                        <SegmentedControlItem key={item} value={item} label={item} />
                      ))}
                    </SegmentedControl>
                  )}
                  {isPhone && <CopyButton text={command} label="Copy command" />}
                  <code {...stylex.props(s.command, isPhone && s.commandPhone)}>
                    {!isPhone && (
                      <span aria-hidden {...stylex.props(s.prompt)}>
                        $
                      </span>
                    )}
                    {command}
                  </code>
                  {!isPhone && <CopyButton text={command} label="Copy command" />}
                </div>

                <div {...stylex.props(s.body)}>
                  <div>
                    <TabList
                      value={tab}
                      onChange={value => setTab(value as 'files' | 'versions')}
                      hasDivider
                      aria-label="Package">
                      <Tab value="files" label="Files" endContent={<Token size="sm" label={String(version.files.length)} />} />
                      <Tab value="versions" label="Versions" endContent={<Token size="sm" label={String(VERSIONS.length)} />} />
                    </TabList>
                    <div {...stylex.props(s.panel)}>
                      {tab === 'files' ? (
                        <CodeBrowser version={version} />
                      ) : (
                        <ol {...stylex.props(s.history)}>
                          {VERSIONS.map((item, index) => {
                            const changes = CHANGES[item.id];
                            const isOpen = openVersions.includes(item.id);
                            const added = changes.reduce((sum, change) => sum + change.added, 0);
                            const removed = changes.reduce((sum, change) => sum + change.removed, 0);
                            return (
                              <li key={item.id} {...stylex.props(s.version)}>
                                {index < VERSIONS.length - 1 && <span {...stylex.props(s.spine)} />}
                                <span {...stylex.props(s.node, item.id === pinned && s.nodeOn)} />
                                <div>
                                  <div {...stylex.props(s.versionHead)}>
                                    <h3 {...stylex.props(s.versionId)}>{item.id}</h3>
                                    {item.id === pinned && <Token size="sm" label="In use" />}
                                    <span {...stylex.props(s.quiet)}>
                                      {item.date} by {item.author}
                                    </span>
                                  </div>
                                  <p {...stylex.props(s.note)}>{item.note}</p>
                                  <div {...stylex.props(s.versionHead)} style={{marginBlockStart: 8, marginInlineStart: -8}}>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      label={isOpen ? 'Hide changes' : 'Show changes'}
                                      icon={
                                        <Icon
                                          icon={ChevronRightIcon}
                                          size="sm"
                                          xstyle={isOpen ? s.chevronOn : undefined}
                                        />
                                      }
                                      endContent={
                                        <span {...stylex.props(s.counts)}>
                                          <span {...stylex.props(s.addInk)}>+{added}</span>
                                          {removed > 0 && <span {...stylex.props(s.delInk)}>−{removed}</span>}
                                        </span>
                                      }
                                      onClick={() =>
                                        setOpenVersions(list =>
                                          isOpen ? list.filter(id => id !== item.id) : [...list, item.id],
                                        )
                                      }
                                    />
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      label="View files"
                                      onClick={() => {
                                        setVersionId(item.id);
                                        setTab('files');
                                      }}
                                    />
                                    {item.id !== pinned && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        label="Use this version"
                                        onClick={() => {
                                          setPinned(item.id);
                                          setVersionId(item.id);
                                        }}
                                      />
                                    )}
                                  </div>
                                  {isOpen && (
                                    <div {...stylex.props(s.files)}>
                                      {changes.map((change, at) => (
                                        <FileDiffRow key={change.path} diff={change} isFirst={at === 0} />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  </div>

                  <aside {...stylex.props(s.side)}>
                    <section>
                      <h2 {...stylex.props(s.sideTitle)}>Version</h2>
                      <Selector
                        label="Version"
                        isLabelHidden
                        width="100%"
                        value={versionId}
                        onChange={setVersionId}
                        options={VERSIONS.map(item => ({
                          value: item.id,
                          label: item.id === latest ? \`\${item.id} (latest)\` : item.id,
                          description: item.date,
                        }))}
                      />
                      {versionId !== pinned ? (
                        <p {...stylex.props(s.visibility)} style={{marginBlock: '8px 0'}}>
                          You are browsing {versionId}. Your workspace uses {pinned}.
                        </p>
                      ) : (
                        pinned !== latest && (
                          <p {...stylex.props(s.visibility)} style={{marginBlock: '8px 0'}}>
                            Your workspace uses this version. {latest} is available.
                          </p>
                        )
                      )}
                    </section>
                    <InstallTrend />
                    <section>
                      <h2 {...stylex.props(s.sideTitle)}>Runs when</h2>
                      {TRIGGERS.map(trigger => (
                        <div key={trigger.id} {...stylex.props(s.trigger)}>
                          <Icon icon={trigger.icon} size="sm" color="secondary" />
                          <span>
                            {trigger.title}
                            <span {...stylex.props(s.triggerSub)}>{trigger.detail}</span>
                          </span>
                          <Switch
                            label={trigger.title}
                            isLabelHidden
                            size="sm"
                            isDisabled={!isEnabled}
                            value={isEnabled && triggers.includes(trigger.id)}
                            onChange={isOn =>
                              setTriggers(list =>
                                isOn ? [...list, trigger.id] : list.filter(id => id !== trigger.id),
                              )
                            }
                          />
                        </div>
                      ))}
                    </section>
                    <section>
                      <h2 {...stylex.props(s.sideTitle)}>Allowed to</h2>
                      {PERMISSIONS.map(permission => (
                        <div key={permission.text} {...stylex.props(s.permission)}>
                          <Icon icon={permission.icon} size="sm" color="secondary" />
                          {permission.text}
                        </div>
                      ))}
                    </section>
                    <section>
                      <h2 {...stylex.props(s.sideTitle)}>Details</h2>
                      <dl {...stylex.props(s.facts)}>
                        <dt {...stylex.props(s.factKey)}>Published</dt>
                        <dd {...stylex.props(s.factValue)}>{version.date}</dd>
                        <dt {...stylex.props(s.factKey)}>Size</dt>
                        <dd {...stylex.props(s.factValue)}>
                          {size} KB in {version.files.length} files
                        </dd>
                        <dt {...stylex.props(s.factKey)}>License</dt>
                        <dd {...stylex.props(s.factValue)}>MIT</dd>
                      </dl>
                    </section>
                    <section>
                      <h2 {...stylex.props(s.sideTitle)}>Visibility</h2>
                      <p {...stylex.props(s.visibility)}>
                        {isPublic
                          ? 'Anyone can find and install this skill.'
                          : 'Only people at corestack can find and install this skill.'}
                      </p>
                      {!isPublic && (
                        <Button
                          variant="secondary"
                          label="Make public"
                          icon={<Icon icon={GlobeIcon} size="sm" />}
                          onClick={() => setIsAsking(true)}
                        />
                      )}
                    </section>
                  </aside>
                </div>
              </div>
            </div>
            <AlertDialog
              isOpen={isAsking}
              onOpenChange={setIsAsking}
              title="Make pr-review public?"
              description="Anyone will be able to read all three versions and install them. You can stop new installs later, but copies people already have stay with them."
              actionLabel="Make public"
              actionVariant="primary"
              onAction={() => {
                setIsPublic(true);
                setIsAsking(false);
              }}
            />
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};