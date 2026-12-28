var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shared File Viewer: one file from an agent's workspace, opened from a link by
 * someone who has never seen the workspace.
 *
 * Frame: a bar with the file, who can see it, and the link. Below it, an outline
 * on the left, the page in the middle, and a 300px version rail on the right
 * when it is open.
 *
 * Read shows the page. Source has line numbers: click one, or shift-click a
 * second, and the link in the bar points at those lines. Raw is the file as is.
 * Any version can be opened, and each one can show what it changed.
 *
 * Responsive contract:
 * - >1120px: outline, page and versions side by side.
 * - 761 to 1120px: the outline hides.
 * - <=760px: the view switch moves under the file name, and versions open in a
 *   drawer.
 *
 * Fixture policy: one runbook in four fixed versions. No clocks, randomness, or
 * network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, DownloadIcon, HistoryIcon, LinkIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const FILE = 'rollback.md';
const FOLDER = 'orchard/runbooks';
const HOME = 'https://relay.example/s/7fk2';

const V4 = \`# Roll back a deploy

Use this when a deploy to the storefront makes things worse and you want the last good version back. It takes about four minutes.

## Before you start

- You need the \\\`deployer\\\` role. Ask in #storefront if you do not have it.
- Tell the on-call engineer first. They may already be on it.
- Do not roll back past a database migration. Read the last section instead.

## Find the last good version

\\\`\\\`\\\`sh
relay deploys list --service storefront --limit 5
\\\`\\\`\\\`

Pick the newest row that says \\\`healthy\\\`. Copy its version, which looks like \\\`v412\\\`.

## Roll back

\\\`\\\`\\\`sh
relay deploys rollback storefront --to v412
\\\`\\\`\\\`

The command moves traffic in three steps and waits a minute between them.

| Step | Traffic on v412 | Stop if |
| --- | --- | --- |
| 1 | 10% | Errors go above 1% |
| 2 | 50% | Checkout slows past 2 seconds |
| 3 | 100% | Anything looks wrong |

## Check that it worked

1. Open the storefront and add something to the cart.
2. Watch the error graph for five minutes.
3. Post in #storefront that you are done, with the version you went back to.

## If there was a migration

Stop. Rolling back the code will not bring the old tables back, and the old code may not understand the new ones. Page the data team and keep the current version running.
\`;

function swap(text: string, pairs: [string, string][]): string {
  return pairs.reduce((all, [from, to]) => all.replace(from, to), text);
}

const V3 = swap(V4, [
  ['- Do not roll back past a database migration. Read the last section instead.\\n', ''],
  [
    \`
## If there was a migration

Stop. Rolling back the code will not bring the old tables back, and the old code may not understand the new ones. Page the data team and keep the current version running.
\`,
    '',
  ],
]);
const V2 = swap(V3, [
  ['It takes about four minutes.', 'It takes about ten minutes.'],
  ['The command moves traffic in three steps and waits a minute between them.', 'The command moves traffic in two steps and waits four minutes between them.'],
  ['| 1 | 10% | Errors go above 1% |\\n| 2 | 50% | Checkout slows past 2 seconds |\\n| 3 | 100% | Anything looks wrong |', '| 1 | 50% | Errors go above 1% |\\n| 2 | 100% | Anything looks wrong |'],
]);
const V1 = swap(V2, [
  ['- Tell the on-call engineer first. They may already be on it.\\n', ''],
  ['3. Post in #storefront that you are done, with the version you went back to.\\n', ''],
]);

interface Version {
  id: number;
  what: string;
  who: string;
  isAgent: boolean;
  when: string;
  text: string;
}

const VERSIONS: Version[] = [
  {id: 4, what: 'Warn about migrations', who: 'Moss', isAgent: true, when: 'Today, 9:12 AM', text: V4},
  {id: 3, what: 'Three traffic steps instead of two', who: 'Priya Raman', isAgent: false, when: 'Jul 9, 4:40 PM', text: V3},
  {id: 2, what: 'Say who to tell', who: 'Moss', isAgent: true, when: 'Jul 9, 11:05 AM', text: V2},
  {id: 1, what: 'First draft', who: 'Moss', isAgent: true, when: 'Jul 8, 2:18 PM', text: V1},
];

const PEOPLE = [
  {name: 'Priya Raman', can: 'Owner'},
  {name: 'Jonah Reyes', can: 'Can edit'},
  {name: 'Anyone with the link', can: 'Can view'},
];

// ============= LOGIC =============

interface Line {
  text: string;
  kind: 'same' | 'added' | 'removed';
  /** Line number in this version. Removed lines have none. */
  no: number | null;
}

/** Longest common run of lines between two versions. */
function compare(before: string, after: string): Line[] {
  const a = before.trimEnd().split('\\n');
  const b = after.trimEnd().split('\\n');
  const best = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  const out: Line[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({text: b[j], kind: 'same', no: j + 1});
      i++;
      j++;
    } else if (i < a.length && (j >= b.length || best[i + 1][j] >= best[i][j + 1])) {
      out.push({text: a[i], kind: 'removed', no: null});
      i++;
    } else {
      out.push({text: b[j], kind: 'added', no: j + 1});
      j++;
    }
  }
  return out;
}

function plain(text: string): Line[] {
  return text
    .trimEnd()
    .split('\\n')
    .map((line, i) => ({text: line, kind: 'same', no: i + 1}));
}

function changeCount(version: Version): {added: number; removed: number} {
  const before = VERSIONS.find(item => item.id === version.id - 1);
  if (!before) return {added: plain(version.text).length, removed: 0};
  const lines = compare(before.text, version.text);
  return {
    added: lines.filter(line => line.kind === 'added').length,
    removed: lines.filter(line => line.kind === 'removed').length,
  };
}

type Block =
  | {kind: 'h1' | 'h2' | 'p'; text: string; line: number}
  | {kind: 'ul' | 'ol'; items: string[]; line: number}
  | {kind: 'code'; text: string; line: number}
  | {kind: 'table'; head: string[]; rows: string[][]; line: number};

/** Just enough Markdown for this file, keeping each block's first line number. */
function parse(text: string): Block[] {
  const lines = text.trimEnd().split('\\n');
  const out: Block[] = [];
  const cells = (row: string) =>
    row
      .split('|')
      .slice(1, -1)
      .map(cell => cell.trim());
  let i = 0;
  while (i < lines.length) {
    const line = i + 1;
    const row = lines[i];
    if (row === '') {
      i++;
    } else if (row.startsWith('## ')) {
      out.push({kind: 'h2', text: row.slice(3), line});
      i++;
    } else if (row.startsWith('# ')) {
      out.push({kind: 'h1', text: row.slice(2), line});
      i++;
    } else if (row.startsWith('\`\`\`')) {
      const body: string[] = [];
      i++;
      while (!lines[i].startsWith('\`\`\`')) body.push(lines[i++]);
      i++;
      out.push({kind: 'code', text: body.join('\\n'), line});
    } else if (row.startsWith('|')) {
      const rows: string[] = [];
      while (lines[i]?.startsWith('|')) rows.push(lines[i++]);
      out.push({kind: 'table', head: cells(rows[0]), rows: rows.slice(2).map(cells), line});
    } else if (/^(- |\\d+\\. )/.test(row)) {
      const kind = row.startsWith('- ') ? 'ul' : 'ol';
      const items: string[] = [];
      while (i < lines.length && /^(- |\\d+\\. )/.test(lines[i])) {
        items.push(lines[i++].replace(/^(- |\\d+\\. )/, ''));
      }
      out.push({kind, items, line});
    } else {
      out.push({kind: 'p', text: row, line});
      i++;
    }
  }
  return out;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const WIDE = '@media (max-width: 1120px)';
const PHONE = '@media (max-width: 760px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#2F4DA0, #A3B8FF)',
  '--color-text-accent': 'light-dark(#2F4DA0, #A3B8FF)',
  '--color-icon-accent': 'light-dark(#2F4DA0, #A3B8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #111B3D)',
  '--color-accent-muted': 'light-dark(#E5EAF9, #262F4D)',
  '--color-background-body': 'light-dark(#F1F1EF, #141416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1D20)',
  '--color-background-popover': 'light-dark(#FFFFFF, #242428)',
  '--color-text-primary': 'light-dark(#1B1C20, #E8E8EA)',
  '--color-text-secondary': 'light-dark(#5E606A, #A5A7B0)',
  '--color-border': 'light-dark(#E2E2DF, #303036)',
  '--color-border-emphasized': 'light-dark(#C6C6C2, #494951)',
  '--color-neutral': 'light-dark(#E6E6E3, #2D2D32)',
  '--sf-paper': 'light-dark(#FFFFFF, #1D1D20)',
  '--sf-inset': 'light-dark(#F5F5F3, #151517)',
  '--sf-pick': 'light-dark(#FFF3C9, #3B3518)',
  '--sf-pick-ink': 'light-dark(#7A5B00, #F0D172)',
  '--sf-add': 'light-dark(#E1F3E5, #1A3222)',
  '--sf-add-ink': 'light-dark(#1C6B35, #7BD699)',
  '--sf-cut': 'light-dark(#FBE5E3, #432220)',
  '--sf-cut-ink': 'light-dark(#A92B21, #FF9F96)',
  '--sf-mark': 'light-dark(#2F4DA0, #A3B8FF)',
  '--sf-string': 'light-dark(#1C6B35, #7BD699)',
} as CSSProperties;

const s = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: 1.45,
  },

  // ---- bar ----
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '10px 12px',
    flexShrink: 0,
    paddingBlock: {default: 12, [PHONE]: 10},
    paddingInline: {default: 20, [PHONE]: 16},
    backgroundColor: 'var(--color-background-surface)',
    borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)',
  },
  file: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  fileText: {minWidth: 0},
  fileName: {margin: 0, fontSize: 16, lineHeight: 1.3, fontWeight: 650},
  fileFrom: {color: 'var(--color-text-secondary)', fontSize: 13},
  svg: {display: 'block', flexShrink: 0},
  grow: {flex: 1, minWidth: 0},
  views: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  onlyWide: {display: {default: 'contents', [PHONE]: 'none'}},

  // ---- access ----
  access: {display: 'grid', gap: 12},
  accessTitle: {fontWeight: 650, fontSize: 15},
  person: {display: 'flex', justifyContent: 'space-between', gap: 12},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- body ----
  body: {display: 'flex', flex: 1, minHeight: 0},
  scroll: {
    flex: 1,
    minWidth: 0,
    overflowY: 'auto',
    paddingBlock: {default: 28, [PHONE]: 0},
    paddingInline: {default: 28, [PHONE]: 0},
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: '188px minmax(0, 760px)', [WIDE]: 'minmax(0, 760px)'},
    justifyContent: 'center',
    gap: 36,
  },
  columnsFull: {gridTemplateColumns: 'minmax(0, 980px)'},
  outline: {
    position: 'sticky',
    top: 0,
    display: {default: 'grid', [WIDE]: 'none'},
    alignSelf: 'start',
    gap: 2,
    paddingTop: 48,
  },
  outlineLink: {
    padding: '6px 10px',
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: 1.35,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  outlineOn: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- paper ----
  paper: {
    minWidth: 0,
    minHeight: {default: 'auto', [PHONE]: '100%'},
    borderRadius: {default: 6, [PHONE]: 0},
    backgroundColor: 'var(--sf-paper)',
    boxShadow: {default: 'var(--shadow-low)', [PHONE]: 'none'},
  },
  prose: {
    paddingBlock: {default: '56px 72px', [PHONE]: '24px 64px'},
    paddingInline: {default: 72, [PHONE]: 20},
    fontSize: 16,
    lineHeight: 1.65,
  },
  h1: {margin: 0, fontSize: {default: 34, [PHONE]: 28}, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.022em'},
  h2: {margin: '40px 0 0', fontSize: 21, lineHeight: 1.3, fontWeight: 650, letterSpacing: '-0.01em', scrollMarginTop: 24},
  p: {margin: '14px 0 0', fontSize: 16, lineHeight: 1.65, textWrap: 'pretty'},
  list: {margin: '12px 0 0', paddingInlineStart: 22},
  bullets: {listStyleType: 'disc'},
  numbers: {listStyleType: 'decimal'},
  li: {marginTop: 6, paddingInlineStart: 4},
  inline: {
    paddingBlock: 2,
    paddingInline: 5,
    borderRadius: 4,
    backgroundColor: 'var(--sf-inset)',
    fontFamily: 'var(--font-family-code)',
    fontSize: '0.88em',
    whiteSpace: 'nowrap',
  },
  command: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingBlock: 8,
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    borderRadius: 8,
    backgroundColor: 'var(--sf-inset)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 14,
  },
  commandText: {flex: 1, minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.55},
  tableWrap: {marginTop: 16, overflowX: 'auto'},
  table: {width: '100%', borderCollapse: 'collapse', fontSize: 15, lineHeight: 1.4},
  th: {
    padding: '8px 12px 8px 0',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    fontWeight: 550,
    textAlign: 'start',
  },
  td: {
    padding: '10px 12px 10px 0',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- source ----
  source: {
    paddingBlock: 12,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
  },
  line: {
    display: 'grid',
    alignItems: 'start',
    gridTemplateColumns: {default: '60px 18px minmax(0, 1fr)', [PHONE]: '44px 14px minmax(0, 1fr)'},
    paddingInlineEnd: 20,
  },
  lineAdded: {backgroundColor: 'var(--sf-add)'},
  lineRemoved: {backgroundColor: 'var(--sf-cut)'},
  linePicked: {backgroundColor: 'var(--sf-pick)'},
  no: {
    padding: 0,
    paddingInlineEnd: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {
      default: 'var(--color-text-secondary)',
      ':hover': {default: null, [HOVER]: 'var(--color-text-primary)'},
    },
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'end',
    verticalAlign: 'top',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  noPicked: {color: 'var(--sf-pick-ink)', fontWeight: 700},
  sign: {userSelect: 'none'},
  signAdded: {color: 'var(--sf-add-ink)'},
  signRemoved: {color: 'var(--sf-cut-ink)'},
  code: {minHeight: 22, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  mark: {color: 'var(--sf-mark)', fontWeight: 650},
  string: {color: 'var(--sf-string)'},
  raw: {
    margin: 0,
    paddingBlock: {default: 28, [PHONE]: 20},
    paddingInline: {default: 32, [PHONE]: 16},
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },

  // ---- versions ----
  rail: {
    display: 'flex',
    flexDirection: 'column',
    width: 300,
    flexShrink: 0,
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
    borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)',
  },
  railTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingInlineStart: 20,
    paddingInlineEnd: 10,
  },
  drawerTop: {paddingBlock: '16px 12px', paddingInline: '20px 12px'},
  railTitle: {margin: 0, fontSize: 15, fontWeight: 650},
  railSwitch: {paddingInline: 20, paddingBottom: 12},
  versions: {margin: 0, padding: '0 8px 16px', listStyle: 'none'},
  version: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    gap: 10,
    width: '100%',
    padding: 0,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  versionOn: {backgroundColor: 'var(--color-accent-muted)'},
  stem: {position: 'relative', alignSelf: 'stretch'},
  versionText: {display: 'block', paddingBlock: 11},
  versionWhat: {display: 'block', fontWeight: 600, textWrap: 'pretty'},
  versionMeta: {display: 'block', marginTop: 2, fontSize: 13, color: 'var(--color-text-secondary)'},
  counts: {fontVariantNumeric: 'tabular-nums', fontWeight: 600},
  add: {color: 'var(--sf-add-ink)'},
  cut: {color: 'var(--sf-cut-ink)'},
  stemLine: {
    position: 'absolute',
    insetBlock: 0,
    left: 9,
    width: 2,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  stemFirst: {top: 20},
  stemLast: {bottom: 'auto', height: 20},
  stemDot: {
    position: 'absolute',
    top: 14,
    left: 4,
    width: 12,
    height: 12,
    boxSizing: 'border-box',
    borderRadius: 9,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 2px var(--color-text-secondary)',
  },
  stemDotOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},

  // ---- old version note ----
  old: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 12px',
    flexShrink: 0,
    minHeight: 44,
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlock: 6,
    boxSizing: 'border-box',
    backgroundColor: 'var(--sf-pick)',
    color: 'var(--sf-pick-ink)',
    fontWeight: 550,
  },
  oldAct: {
    padding: '4px 2px',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 650,
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
  },
});

// ============= PIECES =============

function FileGlyph() {
  return (
    <svg width="30" height="36" viewBox="0 0 30 36" aria-hidden {...stylex.props(s.svg)}>
      <path d="M4 1h15l10 10v21a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" fill="var(--color-accent)" />
      <path d="M19 1l10 10h-7a3 3 0 0 1-3-3z" fill="var(--color-on-accent)" opacity="0.45" />
      <path
        d="M7 27v-8l3.5 4L14 19v8M20 19v7.5m-2.8-2.7L20 26.6l2.8-2.8"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Splits on backticks, so every odd piece is code. */
function Inline({text}: {text: string}) {
  return (
    <>
      {text.split('\`').map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} {...stylex.props(s.inline)}>
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

function CopyButton({text, label}: {text: string; label: string}) {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = window.setTimeout(() => setIsCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [isCopied]);
  return (
    <Button
      label={isCopied ? 'Copied' : 'Copy'}
      aria-label={isCopied ? 'Copied' : label}
      size="sm"
      variant="ghost"
      onClick={() => {
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        setIsCopied(true);
      }}
    />
  );
}

function Reader({blocks}: {blocks: Block[]}) {
  return (
    <article {...stylex.props(s.prose)}>
      {blocks.map(block => {
        const id = \`sf-\${block.line}\`;
        switch (block.kind) {
          case 'h1':
            return (
              <h2 key={id} {...stylex.props(s.h1)}>
                {block.text}
              </h2>
            );
          case 'h2':
            return (
              <h3 key={id} id={id} {...stylex.props(s.h2)}>
                {block.text}
              </h3>
            );
          case 'p':
            return (
              <p key={id} {...stylex.props(s.p)}>
                <Inline text={block.text} />
              </p>
            );
          case 'code':
            return (
              <div key={id} {...stylex.props(s.command)}>
                <code {...stylex.props(s.commandText)}>{block.text}</code>
                <CopyButton text={block.text} label={\`Copy \${block.text}\`} />
              </div>
            );
          case 'table':
            return (
              <div key={id} {...stylex.props(s.tableWrap)}>
                <table {...stylex.props(s.table)}>
                  <thead>
                    <tr>
                      {block.head.map(cell => (
                        <th key={cell} {...stylex.props(s.th)}>
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map(row => (
                      <tr key={row.join()}>
                        {row.map((cell, i) => (
                          <td key={i} {...stylex.props(s.td)}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default: {
            const items = block.items.map(item => (
              <li key={item} {...stylex.props(s.li)}>
                <Inline text={item} />
              </li>
            ));
            return block.kind === 'ul' ? (
              <ul key={id} {...stylex.props(s.list, s.bullets)}>
                {items}
              </ul>
            ) : (
              <ol key={id} {...stylex.props(s.list, s.numbers)}>
                {items}
              </ol>
            );
          }
        }
      })}
    </article>
  );
}

function SourceText({text}: {text: string}) {
  const mark = /^(#+ |- |\\d+\\. |\`\`\`\\w*)/.exec(text)?.[0] ?? '';
  const isHeading = mark.startsWith('#');
  if (isHeading) return <span {...stylex.props(s.mark)}>{text}</span>;
  return (
    <>
      <span {...stylex.props(s.mark)}>{mark}</span>
      {text
        .slice(mark.length)
        .split(/(\`[^\`]+\`)/)
        .map((part, i) => (
          <span key={i} {...stylex.props(i % 2 === 1 && s.string)}>
            {part}
          </span>
        ))}
    </>
  );
}

function Source({
  lines,
  range,
  onPick,
}: {
  lines: Line[];
  range: [number, number] | null;
  onPick: (no: number, isRange: boolean) => void;
}) {
  return (
    <div {...stylex.props(s.source)}>
      {lines.map((line, i) => {
        const no = line.no;
        const isPicked = no !== null && range !== null && no >= range[0] && no <= range[1];
        return (
          <div
            key={i}
            {...stylex.props(
              s.line,
              line.kind === 'added' && s.lineAdded,
              line.kind === 'removed' && s.lineRemoved,
              isPicked && s.linePicked,
            )}>
            {no === null ? (
              <span />
            ) : (
              <button
                type="button"
                aria-label={\`Link to line \${no}\`}
                aria-pressed={isPicked}
                onClick={(event: MouseEvent) => onPick(no, event.shiftKey)}
                {...stylex.props(s.no, isPicked && s.noPicked)}>
                {no}
              </button>
            )}
            <span
              {...stylex.props(
                s.sign,
                line.kind === 'added' && s.signAdded,
                line.kind === 'removed' && s.signRemoved,
              )}>
              {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ''}
            </span>
            <span {...stylex.props(s.code)}>
              <SourceText text={line.text} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function VersionList({
  openId,
  isShowingChanges,
  onOpen,
  onShowChanges,
}: {
  openId: number;
  isShowingChanges: boolean;
  onOpen: (id: number) => void;
  onShowChanges: (isOn: boolean) => void;
}) {
  return (
    <>
      <div {...stylex.props(s.railSwitch)}>
        <Switch
          label="Show what changed"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={isShowingChanges}
          onChange={onShowChanges}
        />
      </div>
      <ul {...stylex.props(s.versions)}>
        {VERSIONS.map((version, i) => {
          const isOn = version.id === openId;
          const count = changeCount(version);
          return (
            <li key={version.id}>
              <button
                type="button"
                aria-current={isOn}
                onClick={() => onOpen(version.id)}
                {...stylex.props(s.version, isOn && s.versionOn)}>
                <span {...stylex.props(s.stem)}>
                  <span
                    {...stylex.props(
                      s.stemLine,
                      i === 0 && s.stemFirst,
                      i === VERSIONS.length - 1 && s.stemLast,
                    )}
                  />
                  <span {...stylex.props(s.stemDot, isOn && s.stemDotOn)} />
                </span>
                <span {...stylex.props(s.versionText)}>
                  <span {...stylex.props(s.versionWhat)}>{version.what}</span>
                  <span {...stylex.props(s.versionMeta)}>
                    {version.who}
                    {version.isAgent ? ' (agent)' : ''}, {version.when}
                  </span>
                  <span {...stylex.props(s.versionMeta, s.counts)}>
                    <span {...stylex.props(s.add)}>+{count.added}</span>{' '}
                    {count.removed > 0 && <span {...stylex.props(s.cut)}>−{count.removed}</span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ============= PAGE =============

type View = 'read' | 'source' | 'raw';

export default function SharedFileViewer() {
  const isPhone = useMediaQuery('(max-width: 760px)');
  const [view, setView] = useState<View>('read');
  const [versionId, setVersionId] = useState(VERSIONS[0].id);
  const [isShowingChanges, setIsShowingChanges] = useState(false);
  const [isRailOpen, setIsRailOpen] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [hasAsked, setHasAsked] = useState(false);
  const [section, setSection] = useState<number | null>(null);
  // Set by an outline click, cleared by the reader's own scrolling.
  const isJumping = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);

  const version = VERSIONS.find(item => item.id === versionId) ?? VERSIONS[0];
  const before = VERSIONS.find(item => item.id === version.id - 1);
  const isLatest = version.id === VERSIONS[0].id;
  const blocks = useMemo(() => parse(version.text), [version]);
  const lines = useMemo(
    () => (isShowingChanges && before ? compare(before.text, version.text) : plain(version.text)),
    [version, before, isShowingChanges],
  );
  const heads = blocks.flatMap(block =>
    block.kind === 'h2' ? [{text: block.text, line: block.line}] : [],
  );
  const activeHead = section ?? heads[0]?.line;

  const link =
    HOME +
    (isLatest ? '' : \`?v=\${version.id}\`) +
    (range === null ? '' : range[0] === range[1] ? \`#L\${range[0]}\` : \`#L\${range[0]}-L\${range[1]}\`);

  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = window.setTimeout(() => setIsCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [isCopied]);

  function openVersion(id: number) {
    setVersionId(id);
    setRange(null);
    setSection(null);
    isJumping.current = false;
    setIsDrawerOpen(false);
    scroller.current?.scrollTo({top: 0});
  }
  function changeView(next: string) {
    setView(next as View);
    if (next !== 'source') setIsShowingChanges(false);
    if (next !== 'source') setRange(null);
    scroller.current?.scrollTo({top: 0});
  }
  function showChanges(isOn: boolean) {
    setIsShowingChanges(isOn);
    if (isOn) setView('source');
    setIsDrawerOpen(false);
  }
  function pick(no: number, isRange: boolean) {
    setIsCopied(false);
    if (isRange && range) setRange([Math.min(range[0], no), Math.max(range[1], no)]);
    else if (range && range[0] === no && range[1] === no) setRange(null);
    else setRange([no, no]);
  }
  function jump(line: number) {
    setSection(line);
    isJumping.current = true;
    document.getElementById(\`sf-\${line}\`)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }
  function watch() {
    const box = scroller.current;
    if (!box || view !== 'read' || isJumping.current) return;
    const top = box.getBoundingClientRect().top + 96;
    const passed = heads.filter(head => {
      const node = document.getElementById(\`sf-\${head.line}\`);
      return node !== null && node.getBoundingClientRect().top < top;
    });
    const isAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    const now = isAtEnd ? heads[heads.length - 1] : passed[passed.length - 1];
    setSection(now?.line ?? null);
  }

  const linkLabel = isCopied
    ? 'Copied'
    : range === null
      ? 'Copy link'
      : range[0] === range[1]
        ? \`Copy link to line \${range[0]}\`
        : \`Copy link to lines \${range[0]} to \${range[1]}\`;

  const versions = (
    <VersionList
      openId={version.id}
      isShowingChanges={isShowingChanges}
      onOpen={openVersion}
      onShowChanges={showChanges}
    />
  );

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <header {...stylex.props(s.bar)}>
        <div {...stylex.props(s.file)}>
          <FileGlyph />
          <div {...stylex.props(s.fileText)}>
            <h1 {...stylex.props(s.fileName)}>{FILE}</h1>
            <div {...stylex.props(s.fileFrom)}>{FOLDER}</div>
          </div>
        </div>
        <span {...stylex.props(s.onlyWide)}>
          <AccessPill hasAsked={hasAsked} onAsk={() => setHasAsked(true)} />
        </span>
        <span {...stylex.props(s.grow)} />
        <div {...stylex.props(s.views)}>
          <SegmentedControl
            label="View"
            layout={isPhone ? 'fill' : 'hug'}
            value={view}
            onChange={changeView}>
            <SegmentedControlItem value="read" label="Read" />
            <SegmentedControlItem value="source" label="Source" />
            <SegmentedControlItem value="raw" label="Raw" />
          </SegmentedControl>
        </div>
        <IconButton
          label="Versions"
          tooltip="Versions"
          variant={isRailOpen && !isPhone ? 'secondary' : 'ghost'}
          aria-pressed={isPhone ? isDrawerOpen : isRailOpen}
          icon={<Icon icon={HistoryIcon} size="sm" />}
          onClick={() => (isPhone ? setIsDrawerOpen(true) : setIsRailOpen(!isRailOpen))}
        />
        <span {...stylex.props(s.onlyWide)}>
          <IconButton
            label={\`Download \${FILE}\`}
            tooltip="Download"
            variant="ghost"
            href={\`data:text/markdown;charset=utf-8,\${encodeURIComponent(version.text)}\`}
            icon={<Icon icon={DownloadIcon} size="sm" />}
          />
        </span>
        <Button
          label={isPhone && !isCopied ? (range === null ? 'Copy link' : 'Copy line link') : linkLabel}
          variant="primary"
          icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" color="inherit" />}
          onClick={() => {
            void navigator.clipboard?.writeText(link).catch(() => undefined);
            setIsCopied(true);
          }}
        />
      </header>

      {!isLatest && (
        <div role="status" {...stylex.props(s.old)}>
          <span>
            This is version {version.id}, from {version.when}.
          </span>
          <button type="button" onClick={() => openVersion(VERSIONS[0].id)} {...stylex.props(s.oldAct)}>
            Open the latest
          </button>
        </div>
      )}

      <div {...stylex.props(s.body)}>
        <main
          ref={scroller}
          onScroll={watch}
          onWheel={() => {
            isJumping.current = false;
          }}
          onTouchMove={() => {
            isJumping.current = false;
          }}
          {...stylex.props(s.scroll)}>
          <div {...stylex.props(s.columns, view !== 'read' && s.columnsFull)}>
            {view === 'read' && (
              <nav aria-label="Outline" {...stylex.props(s.outline)}>
                {heads.map(head => (
                  <button
                    key={head.line}
                    type="button"
                    aria-current={head.line === activeHead}
                    onClick={() => jump(head.line)}
                    {...stylex.props(s.outlineLink, head.line === activeHead && s.outlineOn)}>
                    {head.text}
                  </button>
                ))}
              </nav>
            )}
            <div {...stylex.props(s.paper)}>
              {view === 'read' && <Reader blocks={blocks} />}
              {view === 'source' && <Source lines={lines} range={range} onPick={pick} />}
              {view === 'raw' && <pre {...stylex.props(s.raw)}>{version.text}</pre>}
            </div>
          </div>
        </main>

        {isRailOpen && !isPhone && (
          <aside aria-labelledby="sf-versions" {...stylex.props(s.rail)}>
            <div {...stylex.props(s.railTop)}>
              <h2 id="sf-versions" {...stylex.props(s.railTitle)}>
                Versions
              </h2>
              <IconButton
                label="Close versions"
                variant="ghost"
                size="sm"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setIsRailOpen(false)}
              />
            </div>
            {versions}
          </aside>
        )}
      </div>

      {isPhone && (
        <Drawer
          isOpen={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          label="Versions"
          width={330}
          padding={0}>
          <div {...stylex.props(s.drawerTop)}>
            <DrawerHeader title="Versions" onOpenChange={setIsDrawerOpen} />
          </div>
          {versions}
          <div {...stylex.props(s.railSwitch)}>
            <AccessPill hasAsked={hasAsked} onAsk={() => setHasAsked(true)} />
          </div>
        </Drawer>
      )}
    </div>
  );
}

function AccessPill({hasAsked, onAsk}: {hasAsked: boolean; onAsk: () => void}) {
  return (
    <Popover
      placement="below"
      alignment="start"
      width={300}
      label="Who can open this file"
      content={
        <div {...stylex.props(s.access)}>
          <span {...stylex.props(s.accessTitle)}>Who can open this file</span>
          {PEOPLE.map(person => (
            <div key={person.name} {...stylex.props(s.person)}>
              <span>{person.name}</span>
              <span {...stylex.props(s.quiet)}>{person.can}</span>
            </div>
          ))}
          <Button
            label={hasAsked ? 'Priya has your request' : 'Ask to edit'}
            variant="secondary"
            isDisabled={hasAsked}
            onClick={onAsk}
          />
        </div>
      }>
      <Button
        label="Anyone with the link can view"
        size="sm"
        variant="secondary"
        icon={
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M1.7 8h12.6M8 1.7c2 1.7 2.9 3.8 2.9 6.3S10 12.6 8 14.3C6 12.6 5.1 10.5 5.1 8S6 3.4 8 1.7Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            />
          </svg>
        }
      />
    </Popover>
  );
}
`;export{e as default};