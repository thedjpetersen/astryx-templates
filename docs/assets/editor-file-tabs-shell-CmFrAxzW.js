var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Editor Shell: a code editor you can type in, with its file tree, tabs,
 * minimap, problems and command bar.
 *
 * Frame: LayoutHeader (mark, project, command bar, save) | LayoutPanel start
 * 256: search in files over the file tree | LayoutContent: tabs, path with the
 * symbol under the cursor, editor with minimap, problems | LayoutFooter:
 * branch, problem counts, cursor, language.
 *
 * The text is the state. Typing colors it, marks the tab, draws change bars
 * against the last commit, and checks it again: unused or missing imports,
 * unclosed brackets, \`any\`, and leftover logs. Problems jump to their line and
 * most can be fixed in place; saving updates the letters in the tree.
 *
 * Responsive contract:
 * - >=900px: tree beside the editor.
 * - <900px: the tree opens in a start Drawer and the minimap goes away.
 * - <=640px: problems start closed; the footer keeps counts and cursor.
 * - Tabs and code scroll inside their own regions, never the page.
 *
 * Container policy: panes with hairlines, no cards.
 *
 * Color policy: tokens plus one ember for the product. Syntax inks have a
 * light and a dark value and are shared by the code and the minimap.
 *
 * Fixture policy: fixed files. Problems and changes are computed from them.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CommandPalette} from '@astryxdesign/core/CommandPalette';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {createStaticSource} from '@astryxdesign/core/Typeahead';
import {ChevronDownIcon, ChevronRightIcon, GitBranchIcon, PanelLeftIcon, SaveIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const HEAD_FILES: Record<string, string> = {
  'src/editor/Editor.tsx': \`import {useDraft} from './useDraft';
import {Toolbar} from './Toolbar';
import type {Note} from '../store/notes';

export function Editor({note}: {note: Note}) {
  const draft = useDraft(note);
  return (
    <article className="editor">
      <Toolbar status={draft.status} />
      <textarea
        aria-label={note.title}
        value={draft.text}
        onChange={event => draft.edit(event.target.value)}
        onBlur={draft.flush}
      />
    </article>
  );
}
\`,
  'src/editor/Toolbar.tsx': \`import type {Status} from './useDraft';

const WORDS: Record<Status, string> = {
  saved: 'Saved',
  typing: 'Not saved yet',
  saving: 'Saving',
  failed: 'Could not save',
};

export function Toolbar({status}: {status: Status}) {
  return (
    <header className="toolbar">
      <output data-status={status}>{WORDS[status]}</output>
    </header>
  );
}
\`,
  'src/editor/useDraft.ts': \`import {useCallback, useRef, useState} from 'react';
import {saveNote, type Note} from '../store/notes';

const SAVE_AFTER_MS = 2000;

export type Status = 'saved' | 'typing' | 'saving' | 'failed';

interface Draft {
  text: string;
  status: Status;
  edit: (text: string) => void;
  flush: () => Promise<void>;
}

/** Keeps a note editable while it saves in the background. */
export function useDraft(note: Note): Draft {
  const [text, setText] = useState(note.text);
  const [status, setStatus] = useState<Status>('saved');
  const latest = useRef(note.text);
  const timer = useRef<number>(undefined);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    setStatus('saving');
    try {
      await saveNote({...note, text: latest.current});
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }, [note]);

  const edit = useCallback(
    (next: string) => {
      latest.current = next;
      setText(next);
      setStatus('typing');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_AFTER_MS);
    },
    [flush],
  );

  return {text, status, edit, flush};
}
\`,
  'src/store/notes.ts': \`export interface Note {
  id: string;
  title: string;
  text: string;
  editedAt: number;
}

const notes = new Map<string, Note>();

export function readNote(id: string): Note | undefined {
  return notes.get(id);
}

export async function saveNote(note: Note): Promise<void> {
  const response = await fetch(\\\`/api/notes/\\\${note.id}\\\`, {
    method: 'PUT',
    body: JSON.stringify(note),
  });
  if (!response.ok) throw new Error(response.statusText);
  notes.set(note.id, note);
}
\`,
  'src/store/search.ts': \`import {readNote, type Note} from './notes';

export function search(ids: string[], query: string): Note[] {
  const words = query.toLowerCase().split(' ');
  return ids
    .map(readNote)
    .filter(note => note !== undefined)
    .filter(note => words.every(word => note.text.toLowerCase().includes(word)));
}
\`,
  'src/main.tsx': \`import {createRoot} from 'react-dom/client';
import {Editor} from './editor/Editor';
import {readNote} from './store/notes';

const note = readNote(location.hash.slice(1));
const root = createRoot(document.getElementById('root')!);

root.render(note ? <Editor note={note} /> : <p>Pick a note</p>);
\`,
  'package.json': \`{
  "name": "lumen-notes",
  "private": true,
  "scripts": {
    "dev": "vite",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  }
}
\`,
  'README.md': \`# Lumen Notes

A small notebook that saves while you type.

Run it with pnpm dev, then open localhost:5173.
\`,
};

/** What is on disk now: two files changed since the commit and one is new. */
const DISK_FILES: Record<string, string> = {
  ...HEAD_FILES,
  'src/editor/useDraft.ts': HEAD_FILES['src/editor/useDraft.ts']
    .replace('{useCallback, useRef, useState}', '{useCallback, useEffect, useRef, useState}')
    .replace("'../store/notes';\\n", "'../store/notes';\\nimport {debounce} from './debounce';\\n")
    .replace('2000', '600')
    .replace('} catch {\\n', "} catch (error: any) {\\n      console.log('save failed', error);\\n")
    .replace(
      '  return {text',
      \`  // Leaving the page should never lose the last few words.
  useEffect(() => {
    const onLeave = () => void flush();
    window.addEventListener('pagehide', onLeave);
    return () => window.removeEventListener('pagehide', onLeave);
  }, [flush]);

  return {text\`,
    ),
  'src/store/search.ts': HEAD_FILES['src/store/search.ts'].replace(".split(' ')", '.split(/\\\\s+/)').replace('{readNote, type Note}', '{readNote, saveNote, type Note}'),
  'test/useDraft.test.ts': \`import {expect, it} from 'vitest';
import {useDraft} from '../src/editor/useDraft';

it('starts out saved', () => {
  const draft = renderHook(() => useDraft(NOTE));
  expect(draft.status).toBe('saved');
});
\`,
};

const PATHS = Object.keys(DISK_FILES).sort((a, b) => a.localeCompare(b));
const FIRST_TABS = ['src/editor/useDraft.ts', 'src/editor/Editor.tsx', 'src/store/notes.ts'];
const LANGUAGES: Record<string, string> = {ts: 'TypeScript', tsx: 'TypeScript JSX', json: 'JSON', md: 'Markdown'};

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function extensionOf(path: string): string {
  return path.slice(path.lastIndexOf('.') + 1);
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

/** The tokens of a file, one list per line. */
function tokenizeLines(path: string, text: string): Token[][] {
  if (extensionOf(path) === 'md') return text.split('\\n').map(row => (row === '' ? [] : [[row.startsWith('#') ? 'keyword' : 'plain', row]]));
  const rows: Token[][] = [[]];
  for (const [tone, chunk] of tokenize(text)) {
    chunk.split('\\n').forEach((part, i) => {
      if (i > 0) rows.push([]);
      if (part !== '') rows.at(-1)!.push([tone, part]);
    });
  }
  return rows;
}

// ============= CHECKS =============

interface Problem {
  path: string;
  level: 'error' | 'warning';
  message: string;
  /** Offsets into the file. */
  from: number;
  to: number;
  fix?: {label: string; from: number; to: number; insert: string};
}

function resolves(from: string, target: string, paths: string[]): boolean {
  const parts = from.split('/').slice(0, -1);
  for (const step of target.split('/')) {
    if (step === '..') parts.pop();
    else if (step !== '.') parts.push(step);
  }
  const path = parts.join('/');
  return paths.some(item => item === path || item === \`\${path}.ts\` || item === \`\${path}.tsx\`);
}

function lineBounds(text: string, at: number): [from: number, to: number] {
  const end = text.indexOf('\\n', at);
  return [text.lastIndexOf('\\n', at - 1) + 1, end < 0 ? text.length : end + 1];
}

function checkFile(path: string, text: string): Problem[] {
  if (!/^tsx?$/.test(extensionOf(path))) return [];
  const problems: Problem[] = [];
  const add = (level: Problem['level'], message: string, from: number, to: number, fix?: Problem['fix']) =>
    problems.push({path, level, message, from, to, fix});
  const wholeLine = (at: number, label: string) => {
    const [from, to] = lineBounds(text, at);
    return {label, from, to, insert: ''};
  };

  // Only names outside strings and comments count as uses.
  const words = new Map<string, number>();
  const open: {mark: string; at: number}[] = [];
  let at = 0;
  let isBalanced = true;
  for (const [tone, chunk] of tokenize(text)) {
    if (tone !== 'comment' && tone !== 'string') {
      if (/^[\\w$]/.test(chunk)) words.set(chunk, (words.get(chunk) ?? 0) + 1);
      if (isBalanced && '([{'.includes(chunk)) open.push({mark: chunk, at});
      if (isBalanced && ')]}'.includes(chunk)) {
        const last = open.pop();
        if (!last || '([{'.indexOf(last.mark) !== ')]}'.indexOf(chunk)) {
          if (last) add('error', \`This \${last.mark} is never closed\`, last.at, last.at + 1);
          else add('error', \`Nothing opens this \${chunk}\`, at, at + 1);
          // One mistake throws off everything after it, so report only the first.
          isBalanced = false;
          open.length = 0;
        }
      }
    }
    at += chunk.length;
  }
  for (const {mark, at: from} of open.slice(-1)) add('error', \`This \${mark} is never closed\`, from, from + 1);

  for (const match of text.matchAll(/^import (?:type )?\\{([^}]*)\\} from '([^']+)';/gm)) {
    const [statement, names, target] = match;
    if (target.startsWith('.') && !resolves(path, target, PATHS)) {
      const from = match.index + statement.lastIndexOf(\`'\${target}'\`);
      add('error', \`There is no file at \${target}\`, from, from + target.length + 2, wholeLine(match.index, 'Remove import'));
      continue;
    }
    const parts = names.split(',').map(part => part.trim()).filter(part => part !== '');
    for (const part of parts) {
      const name = part.replace(/^type /, '');
      if ((words.get(name) ?? 0) > 1) continue;
      const from = match.index + statement.indexOf(name);
      const fix =
        parts.length === 1
          ? wholeLine(match.index, 'Remove import')
          : {
              label: 'Remove import',
              from: match.index + statement.indexOf('{') + 1,
              to: match.index + statement.indexOf('}'),
              insert: parts.filter(item => item !== part).join(', '),
            };
      add('warning', \`\${name} is imported but not used\`, from, from + name.length, fix);
    }
  }
  for (const match of text.matchAll(/: any\\b/g)) {
    add('warning', 'any turns type checking off here', match.index + 2, match.index + 5, {label: 'Use unknown', from: match.index + 2, to: match.index + 5, insert: 'unknown'});
  }
  for (const match of text.matchAll(/console\\.log\\(/g)) {
    add('warning', 'A log was left behind', match.index, match.index + 11, wholeLine(match.index, 'Remove line'));
  }
  return problems.sort((a, b) => a.from - b.from);
}

type Change = 'added' | 'edited' | 'removed-above';

/** Marks the lines of \`now\` that differ from \`before\`, using a line LCS. */
function changesBetween(before: string | undefined, now: string): Map<number, Change> {
  const marks = new Map<number, Change>();
  if (before === now) return marks;
  const b = now.split('\\n');
  if (before === undefined) {
    b.forEach((_, i) => marks.set(i, 'added'));
    return marks;
  }
  const a = before.split('\\n');
  const best = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  }
  let [i, j] = [0, 0];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    let gone = 0;
    const start = j;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) break;
      if (j === b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) {
        i++;
        gone++;
      } else j++;
    }
    if (start === j) marks.set(Math.min(j, b.length - 1), 'removed-above');
    for (let row = start; row < j; row++) marks.set(row, row - start < gone ? 'edited' : 'added');
  }
  return marks;
}

interface Symbol {
  name: string;
  line: number;
}

function symbolsOf(path: string, text: string): Symbol[] {
  if (!/^tsx?$/.test(extensionOf(path))) return [];
  return text.split('\\n').flatMap((row, line) => {
    const match = /^(?:export )?(?:async )?(?:function|interface|type|const) (\\w+)/.exec(row) ?? /^ {2}const (\\w+) = useCallback/.exec(row);
    return match ? [{name: match[1], line}] : [];
  });
}

function positionOf(text: string, offset: number): {line: number; column: number} {
  const head = text.slice(0, offset);
  const line = head.split('\\n').length - 1;
  return {line, column: offset - (head.lastIndexOf('\\n') + 1)};
}

function offsetOf(text: string, line: number): number {
  return text.split('\\n').slice(0, line).join('\\n').length + (line > 0 ? 1 : 0);
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#B23E14, #FFA47A)',
  '--color-text-accent': 'light-dark(#B23E14, #FFA47A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1204)',
  '--color-accent-muted': 'light-dark(rgba(178, 62, 20, 0.09), rgba(255, 164, 122, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #17171A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #17171A)',
  '--color-text-secondary': 'light-dark(#625C58, #A6A3A0)',
  '--ed-side': 'light-dark(#F7F5F3, #1D1D21)',
  '--ed-line': 'light-dark(#F7F5F3, #1F1F24)',
  '--ed-guide': 'light-dark(#E7E2DE, #2E2E35)',
  '--ed-select': 'light-dark(rgba(178, 62, 20, 0.18), rgba(255, 164, 122, 0.24))',
  '--ed-error': 'light-dark(#C4213C, #FF8796)',
  '--ed-warning': 'light-dark(#8F5B00, #F2C265)',
  '--ed-added': 'light-dark(#1E8A4F, #5CC98C)',
  '--ed-edited': 'light-dark(#2F6FD6, #7FB0FF)',
  '--sx-comment': 'light-dark(#706A65, #8F8C8A)',
  '--sx-string': 'light-dark(#1B6E3C, #93D9A6)',
  '--sx-number': 'light-dark(#A14408, #FFB784)',
  '--sx-keyword': 'light-dark(#8327A8, #D3A4FF)',
  '--sx-type': 'light-dark(#086A78, #76D4DE)',
  '--sx-call': 'light-dark(#1D55C4, #8FBAFF)',
  '--sx-prop': 'light-dark(#453F3B, #D0CCC8)',
  '--sx-punct': 'light-dark(#625C58, #A6A3A0)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const TOUCH = '@media (pointer: coarse)';
const ROW = 21;
const CODE_TOP = 10;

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
  brand: {display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, flexBasis: 0, minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  headerEnd: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},
  finder: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: 420,
    maxWidth: '100%',
    height: 32,
    paddingInlineStart: 12,
    paddingInlineEnd: 6,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'var(--ed-side)', [HOVER]: {default: 'var(--ed-side)', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  grow: {flexGrow: 1},

  // ---- files ----
  side: {display: 'flex', flexDirection: 'column', minHeight: '100%', paddingBlock: 12, boxSizing: 'border-box', backgroundColor: 'var(--ed-side)'},
  sideSearch: {paddingInline: 12, marginBlockEnd: 10},
  tree: {margin: 0, padding: 0, listStyle: 'none'},
  node: (depth: number) => ({paddingInlineStart: 12 + depth * 16}),
  nodeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    width: '100%',
    height: {default: 28, [TOUCH]: 40},
    boxSizing: 'border-box',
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
  nodeOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  letter: {marginInlineStart: 'auto', fontSize: 13, fontWeight: 600, flexShrink: 0},
  error: {color: 'var(--ed-error)'},
  warning: {color: 'var(--ed-warning)'},
  added: {color: 'var(--ed-added)'},
  edited: {color: 'var(--ed-edited)'},
  hitFile: {display: 'block', marginBlockStart: 12, paddingInline: 12, fontSize: 14, fontWeight: 600, lineHeight: '24px'},
  hit: {
    display: 'flex',
    gap: 10,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 4,
    paddingInline: 12,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  hitNo: {color: 'var(--color-text-secondary)'},
  hitMark: {backgroundColor: 'var(--ed-select)', borderRadius: 2},
  sideNote: {margin: 0, paddingInline: 12, paddingBlock: 12, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- tabs ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0},
  tabs: {display: 'flex', flexShrink: 0, height: 38, overflowX: 'auto', scrollbarWidth: 'none', backgroundColor: 'var(--ed-side)', boxShadow: 'inset 0 -1px 0 var(--color-border)'},
  tab: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    paddingInlineEnd: 6,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
  },
  tabOn: {backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', boxShadow: 'inset 0 2px 0 var(--color-accent)'},
  tabName: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    height: '100%',
    paddingInlineStart: 14,
    paddingInlineEnd: 4,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'inherit', [HOVER]: {default: 'inherit', ':hover': 'var(--color-text-primary)'}},
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  tabClose: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  dot: {width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--color-accent)'},
  path: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    height: 30,
    paddingInline: 16,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  pathNow: {color: 'var(--color-text-primary)'},

  // ---- editor ----
  editor: {display: 'flex', flexGrow: 1, minHeight: 0},
  scroll: {flexGrow: 1, minWidth: 0, overflow: 'auto', overscrollBehavior: 'contain'},
  sheet: {display: 'flex', minHeight: '100%', minWidth: 'max-content', fontFamily: 'var(--font-family-code)', fontSize: {default: 13, [TOUCH]: 16}, lineHeight: '21px'},
  gutter: {position: 'sticky', insetInlineStart: 0, zIndex: 2, flexShrink: 0, width: {default: 60, [PHONE]: 46}, paddingBlock: CODE_TOP, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-secondary)', fontSize: 13, userSelect: 'none'},
  no: {position: 'relative', height: ROW, paddingInlineEnd: 16, textAlign: 'end'},
  noOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  bar: {position: 'absolute', insetInlineEnd: 5, top: 0, bottom: 0, width: 3},
  barAdded: {backgroundColor: 'var(--ed-added)'},
  barEdited: {backgroundColor: 'var(--ed-edited)'},
  barGone: {bottom: 'auto', top: -2, height: 4, width: 8, backgroundColor: 'var(--ed-error)'},
  text: {position: 'relative', flexGrow: 1, paddingBlock: CODE_TOP, whiteSpace: 'pre', tabSize: 2},
  row: {height: ROW, paddingInlineEnd: 40, borderRadius: 3},
  rowOn: {backgroundColor: 'var(--ed-line)'},
  guide: {boxShadow: 'inset 1px 0 0 var(--ed-guide)'},
  waveError: {textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationColor: 'var(--ed-error)', textDecorationThickness: 1.5, textUnderlineOffset: 3, textDecorationSkipInk: 'none'},
  waveWarning: {textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationColor: 'var(--ed-warning)', textDecorationThickness: 1.5, textUnderlineOffset: 3, textDecorationSkipInk: 'none'},
  input: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    margin: 0,
    paddingBlock: CODE_TOP,
    paddingInline: 0,
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'transparent',
    caretColor: 'var(--color-accent)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    letterSpacing: 'inherit',
    whiteSpace: 'pre',
    tabSize: 2,
    outline: 'none',
    '::selection': {backgroundColor: 'var(--ed-select)', color: 'transparent'},
  },
  map: {
    position: 'relative',
    flexShrink: 0,
    width: 96,
    padding: 0,
    borderWidth: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    cursor: 'pointer',
    display: {default: 'block', [NARROW]: 'none'},
  },
  mapSvg: {position: 'absolute', top: 0, insetInlineStart: 0},

  // ---- problems ----
  problems: {flexShrink: 0, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  problemsBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 40,
    paddingInline: 16,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  count: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  problemList: {margin: 0, padding: 0, paddingBlockEnd: 8, listStyle: 'none', maxHeight: 190, overflowY: 'auto'},
  problem: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineEnd: 12, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  problemJump: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    minWidth: 0,
    minHeight: 34,
    paddingInlineStart: 16,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  problemFix: {fontSize: 14, color: 'var(--color-text-accent)'},
  problemAt: {flexShrink: 0, color: 'var(--color-text-secondary)', fontSize: 13},
  chevron: {display: 'flex', transitionProperty: 'transform', transitionDuration: {default: '0.15s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  chevronShut: {transform: 'rotate(-90deg)'},
  empty: {display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1},

  // ---- footer ----
  footer: {display: 'flex', alignItems: 'center', gap: 18, paddingInline: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  footerItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  footerWide: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  push: {marginInlineStart: 'auto'},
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
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m10 8.500-4 5.500 4 5.500" />
        <path d="m18 8.500 4 5.500-4 5.500" />
        <path d="M14 9v10" opacity="0.6" />
      </g>
    </svg>
  );
}

const FILE_INK: Record<string, string> = {ts: 'var(--sx-call)', tsx: 'var(--sx-type)', json: 'var(--ed-warning)', md: 'var(--color-text-secondary)'};

/** A page with a folded corner, inked by language. */
function FileGlyph({path}: {path: string}) {
  const color = FILE_INK[extensionOf(path)] ?? 'var(--color-text-secondary)';
  return (
    <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M2.500 1.250h5.250l3.750 3.750v8.250a1.500 1.500 0 0 1-1.500 1.500h-7.500A1.500 1.500 0 0 1 1 13.250V2.750a1.500 1.500 0 0 1 1.500-1.500z" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M3.750 8.500h5M3.750 11.250h3" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function LevelGlyph({level}: {level: Problem['level']}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label={level === 'error' ? 'Error' : 'Warning'} style={{flexShrink: 0}}>
      {level === 'error' ? (
        <>
          <circle cx="7" cy="7" r="6.500" fill="var(--ed-error)" />
          <path d="m4.800 4.800 4.400 4.400m0-4.400L4.800 9.200" stroke="var(--color-background-body)" strokeWidth="1.600" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M7 1.500 13 12.250H1z" fill="var(--ed-warning)" stroke="var(--ed-warning)" strokeLinejoin="round" />
          <path d="M7 5.500v3m0 1.900v.1" stroke="var(--color-background-body)" strokeWidth="1.500" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

interface CodeRowProps {
  tokens: Token[];
  /** Problem stretches in this line, as columns. */
  waves: {from: number; to: number; level: Problem['level']}[];
}

function CodeRow({tokens, waves}: CodeRowProps) {
  const parts: ReactNode[] = [];
  let at = 0;
  tokens.forEach(([tone, text], n) => {
    const start = at;
    at += text.length;
    if (n === 0 && text.trim() === '') {
      // Two columns per level, each with its indent guide.
      for (let i = 0; i < text.length; i += 2) {
        parts.push(
          <span key={\`g\${i}\`} {...stylex.props(s.guide)}>
            {text.slice(i, i + 2)}
          </span>,
        );
      }
      return;
    }
    const cuts = [start, ...waves.flatMap(({from, to}) => [from, to]).filter(cut => cut > start && cut < at), at].sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const wave = waves.find(({from, to}) => cuts[i] >= from && cuts[i] < to);
      parts.push(
        <span key={cuts[i]} {...stylex.props(ink[tone], wave?.level === 'error' && s.waveError, wave?.level === 'warning' && s.waveWarning)}>
          {text.slice(cuts[i] - start, cuts[i + 1] - start)}
        </span>,
      );
    }
  });
  return parts;
}

interface MinimapProps {
  rows: Token[][];
  problems: {line: number; level: Problem['level']}[];
  view: {top: number; height: number};
  onScroll: (top: number) => void;
}

const MAP_ROW = 4;

function Minimap({rows, problems, view, onScroll}: MinimapProps) {
  const scale = MAP_ROW / ROW;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={event => {
        const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
        onScroll(y / scale - view.height / 2);
      }}
      {...stylex.props(s.map)}>
      <svg width="96" height={rows.length * MAP_ROW + 16} {...stylex.props(s.mapSvg)}>
        <rect x="0" y={view.top * scale} width="96" height={view.height * scale + 4} fill="var(--color-overlay-hover)" />
        {problems.map(({line, level}, i) => (
          <rect key={i} x="0" y={line * MAP_ROW + 1.5} width="96" height="3.500" fill={level === 'error' ? 'var(--ed-error)' : 'var(--ed-warning)'} opacity="0.35" />
        ))}
        {rows.map((tokens, line) => {
          let column = 0;
          return tokens.map(([tone, text], i) => {
            const x = 8 + column * 1.1;
            column += text.length;
            if (text.trim() === '') return null;
            return <rect key={\`\${line}-\${i}\`} x={x} y={line * MAP_ROW + 2} width={text.length * 1.1} height="2" fill={tone === 'plain' ? 'var(--color-text-primary)' : \`var(--sx-\${tone})\`} opacity="0.7" />;
          });
        })}
      </svg>
    </button>
  );
}

interface EditorProps {
  path: string;
  text: string;
  head: string | undefined;
  problems: Problem[];
  cursor: number;
  isWide: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onChange: (text: string) => void;
  onCursor: (offset: number) => void;
}

function CodeEditor({path, text, head, problems, cursor, isWide, inputRef, scrollRef, onChange, onCursor}: EditorProps) {
  const [view, setView] = useState({top: 0, height: 540});
  const rows = useMemo(() => tokenizeLines(path, text), [path, text]);
  const changes = useMemo(() => changesBetween(head, text), [head, text]);
  const located = problems.map(problem => ({...problem, ...positionOf(text, problem.from)}));
  const cursorLine = positionOf(text, cursor).line;

  const measure = (element: HTMLDivElement | null) => {
    if (element && (element.scrollTop !== view.top || element.clientHeight !== view.height)) setView({top: element.scrollTop, height: element.clientHeight});
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const input = event.currentTarget;
    // insertText keeps the browser's own undo history intact.
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      document.execCommand('insertText', false, '  ');
    } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      const [from] = lineBounds(text, input.selectionStart);
      const before = text.slice(from, input.selectionStart);
      const indent = /^ */.exec(before)![0] + (/[{([]$/.test(before) ? '  ' : '');
      document.execCommand('insertText', false, \`\\n\${indent}\`);
    } else if (event.key === 'Escape') {
      input.blur();
    }
  };

  return (
    <div {...stylex.props(s.editor)}>
      <div
        ref={element => {
          scrollRef.current = element;
          measure(element);
        }}
        onScroll={event => measure(event.currentTarget)}
        {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.sheet)}>
          <div {...stylex.props(s.gutter)} aria-hidden="true">
            {rows.map((_, i) => {
              const change = changes.get(i);
              const level = located.find(item => item.line === i)?.level;
              return (
                <div key={i} {...stylex.props(s.no, i === cursorLine && s.noOn, level === 'error' && s.error, level === 'warning' && s.warning)}>
                  {i + 1}
                  {change && <span {...stylex.props(s.bar, change === 'added' && s.barAdded, change === 'edited' && s.barEdited, change === 'removed-above' && s.barGone)} />}
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.text)}>
            <div aria-hidden="true">
              {rows.map((tokens, i) => (
                <div key={i} {...stylex.props(s.row, i === cursorLine && s.rowOn)}>
                  <CodeRow
                    tokens={tokens}
                    waves={located.filter(item => item.line === i).map(item => ({from: item.column, to: item.column + item.to - item.from, level: item.level}))}
                  />
                </div>
              ))}
            </div>
            <textarea
              ref={inputRef}
              aria-label={\`\${nameOf(path)}, press Escape to leave the editor\`}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={text}
              onChange={event => onChange(event.target.value)}
              onSelect={event => onCursor(event.currentTarget.selectionStart)}
              onKeyDown={onKeyDown}
              {...stylex.props(s.input)}
            />
          </div>
        </div>
      </div>
      {isWide && <Minimap rows={rows} problems={located} view={view} onScroll={top => scrollRef.current?.scrollTo({top})} />}
    </div>
  );
}

type GitLetter = 'A' | 'M' | null;

interface FilesProps {
  active: string | null;
  texts: Record<string, string>;
  problems: Problem[];
  letterOf: (path: string) => GitLetter;
  onOpen: (path: string, line?: number) => void;
}

function Files({active, texts, problems, letterOf, onOpen}: FilesProps) {
  const [shut, setShut] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  const folder = (prefix: string, depth: number): ReactNode => {
    const inside = PATHS.filter(path => path.startsWith(prefix)).map(path => path.slice(prefix.length));
    const folders = [...new Set(inside.filter(path => path.includes('/')).map(path => path.slice(0, path.indexOf('/'))))];
    const files = inside.filter(path => !path.includes('/'));
    return (
      <ul {...stylex.props(s.tree)}>
        {folders.map(name => {
          const path = \`\${prefix}\${name}/\`;
          const isShut = shut.includes(path);
          return (
            <li key={name}>
              <button type="button" aria-expanded={!isShut} onClick={() => setShut(isShut ? shut.filter(item => item !== path) : [...shut, path])} {...stylex.props(s.nodeRow, s.node(depth))}>
                <span {...stylex.props(s.chevron, isShut && s.chevronShut)}>
                  <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                </span>
                {name}
              </button>
              {!isShut && folder(path, depth + 1)}
            </li>
          );
        })}
        {files.map(name => {
          const path = \`\${prefix}\${name}\`;
          const letter = letterOf(path);
          const own = problems.filter(problem => problem.path === path);
          const hasError = own.some(problem => problem.level === 'error');
          return (
            <li key={name}>
              <button type="button" aria-current={path === active || undefined} onClick={() => onOpen(path)} {...stylex.props(s.nodeRow, s.node(depth), path === active && s.nodeOn)}>
                <FileGlyph path={path} />
                <span {...stylex.props(s.clip, hasError ? s.error : letter === 'A' ? s.added : letter === 'M' && s.edited)}>{name}</span>
                {letter && (
                  <span title={letter === 'A' ? 'New file' : 'Changed since the last commit'} {...stylex.props(s.letter, letter === 'A' ? s.added : s.edited)}>
                    {letter}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const hits = needle === '' ? [] : PATHS.map(path => ({path, rows: texts[path].split('\\n').flatMap((row, line) => (row.toLowerCase().includes(needle) ? [{row, line}] : []))})).filter(({rows}) => rows.length > 0);

  return (
    <nav aria-label="Files" {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideSearch)}>
        <TextInput label="Search in files" isLabelHidden size="sm" placeholder="Search in files" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
      </div>
      {needle === '' ? (
        folder('', 0)
      ) : hits.length === 0 ? (
        <p {...stylex.props(s.sideNote)}>No file contains “{query.trim()}”.</p>
      ) : (
        hits.map(({path, rows}) => (
          <section key={path} aria-label={path}>
            <span {...stylex.props(s.hitFile)}>{nameOf(path)}</span>
            {rows.map(({row, line}) => {
              const at = row.toLowerCase().indexOf(needle);
              // Keep the match in view even in a narrow list.
              const from = Math.max(row.length - row.trimStart().length, at - 14);
              return (
                <button key={line} type="button" onClick={() => onOpen(path, line)} {...stylex.props(s.hit)}>
                  <span {...stylex.props(s.hitNo)}>{line + 1}</span>
                  <span {...stylex.props(s.clip)}>
                    {row.slice(from, at)}
                    <span {...stylex.props(s.hitMark)}>{row.slice(at, at + needle.length)}</span>
                    {row.slice(at + needle.length)}
                  </span>
                </button>
              );
            })}
          </section>
        ))
      )}
    </nav>
  );
}

// ============= PAGE =============

export default function EditorFileTabsShellTemplate() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [texts, setTexts] = useState(DISK_FILES);
  const [saved, setSaved] = useState(DISK_FILES);
  const [tabs, setTabs] = useState(FIRST_TABS);
  const [active, setActive] = useState<string | null>(FIRST_TABS[0]);
  const [cursors, setCursors] = useState<Record<string, number>>(() => ({[FIRST_TABS[0]]: offsetOf(DISK_FILES[FIRST_TABS[0]], 17) + 16}));
  const [problemsChoice, setAreProblemsOpen] = useState<boolean | null>(null);
  const areProblemsOpen = problemsChoice ?? !isPhone;
  const [isFilesOpen, setIsFilesOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const problems = useMemo(() => PATHS.flatMap(path => checkFile(path, texts[path])), [texts]);
  const errors = problems.filter(problem => problem.level === 'error').length;
  const warnings = problems.length - errors;
  const dirty = PATHS.filter(path => texts[path] !== saved[path]);
  const text = active ? texts[active] : '';
  const cursor = Math.min((active && cursors[active]) || 0, text.length);
  const position = positionOf(text, cursor);
  const symbols = active ? symbolsOf(active, text) : [];
  const symbol = symbols.filter(item => item.line <= position.line).at(-1);

  const letterOf = (path: string): GitLetter => (HEAD_FILES[path] === undefined ? 'A' : HEAD_FILES[path] !== saved[path] ? 'M' : null);

  const edit = (path: string, next: string) => setTexts(all => ({...all, [path]: next}));

  const save = (paths: string[]) => setSaved(all => ({...all, ...Object.fromEntries(paths.map(path => [path, texts[path]]))}));

  const goTo = (path: string, offset: number) => {
    setTabs(all => (all.includes(path) ? all : [...all, path]));
    setActive(path);
    setCursors(all => ({...all, [path]: offset}));
    setIsFilesOpen(false);
    // The editor for a newly opened file mounts first.
    requestAnimationFrame(() => {
      const line = positionOf(texts[path], offset).line;
      scroller.current?.scrollTo({top: Math.max(0, line * ROW - scroller.current.clientHeight / 2)});
      input.current?.focus({preventScroll: true});
      input.current?.setSelectionRange(offset, offset);
    });
  };

  const open = (path: string, line?: number) => {
    if (line === undefined) {
      setTabs(all => (all.includes(path) ? all : [...all, path]));
      setActive(path);
      setIsFilesOpen(false);
    } else goTo(path, offsetOf(texts[path], line));
  };

  const close = (path: string) => {
    const at = tabs.indexOf(path);
    const left = tabs.filter(item => item !== path);
    setTabs(left);
    if (path === active) setActive(left[Math.max(0, at - 1)] ?? null);
  };

  const applyFix = ({path, fix}: Problem) => {
    if (fix) edit(path, texts[path].slice(0, fix.from) + fix.insert + texts[path].slice(fix.to));
  };

  useHotkeys([
    {keys: 'mod+s', allowInInputs: true, onPress: () => active && save([active])},
    {keys: 'mod+k', allowInInputs: true, onPress: () => setIsPaletteOpen(true)},
  ]);

  const palette = createStaticSource([
    ...PATHS.map(path => ({id: \`file:\${path}\`, label: path})),
    ...symbols.map(item => ({id: \`line:\${item.line}\`, label: \`Go to \${item.name}\`})),
    {id: 'do:save', label: 'Save all files'},
    {id: 'do:fix', label: 'Fix every problem in this file'},
    {id: 'do:problems', label: areProblemsOpen ? 'Hide problems' : 'Show problems'},
    {id: 'do:close', label: 'Close this file'},
  ]);

  const pick = (value: string) => {
    const at = value.indexOf(':');
    const target = value.slice(at + 1);
    setIsPaletteOpen(false);
    if (value.startsWith('file:')) open(target);
    if (value.startsWith('line:') && active) goTo(active, offsetOf(text, Number(target)));
    if (target === 'save') save(dirty);
    if (target === 'problems') setAreProblemsOpen(!areProblemsOpen);
    if (target === 'close' && active) close(active);
    if (target === 'fix' && active) {
      // From the end, so earlier offsets stay right.
      const fixed = problems.filter(item => item.path === active && item.fix).reduceRight((all, {fix}) => all.slice(0, fix!.from) + fix!.insert + all.slice(fix!.to), text);
      edit(active, fixed);
    }
  };

  const files = <Files active={active} texts={texts} problems={problems} letterOf={letterOf} onOpen={open} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              {isNarrow && <IconButton label="Show files" variant="ghost" icon={<Icon icon={PanelLeftIcon} size="sm" />} onClick={() => setIsFilesOpen(true)} />}
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  lumen-notes
                </Heading>
              </div>
              {isPhone ? (
                <IconButton label="Find a file or command" variant="ghost" icon={<Icon icon={SearchIcon} size="sm" />} onClick={() => setIsPaletteOpen(true)} />
              ) : (
                <button type="button" onClick={() => setIsPaletteOpen(true)} {...stylex.props(s.finder)}>
                  <Icon icon={SearchIcon} size="sm" color="secondary" />
                  <span {...stylex.props(s.grow)}>Find a file or command</span>
                  <Kbd keys="mod+k" />
                </button>
              )}
              <div {...stylex.props(s.headerEnd)}>
                <Button
                  label={dirty.length > 1 ? \`Save \${dirty.length} files\` : 'Save'}
                  variant={dirty.length > 0 ? 'primary' : 'secondary'}
                  isDisabled={dirty.length === 0}
                  icon={<Icon icon={SaveIcon} size="sm" />}
                  onClick={() => save(dirty)}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={256} padding={0} label="Files" style={{backgroundColor: 'var(--ed-side)'}}>
              {files}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Editor">
            <div {...stylex.props(s.main)}>
              {tabs.length > 0 && (
                <div {...stylex.props(s.tabs)} role="tablist" aria-label="Open files">
                  {tabs.map(path => {
                    const isOn = path === active;
                    const isDirty = dirty.includes(path);
                    return (
                      <div key={path} role="presentation" {...stylex.props(s.tab, isOn && s.tabOn)}>
                        <button type="button" role="tab" aria-selected={isOn} title={path} onClick={() => setActive(path)} {...stylex.props(s.tabName)}>
                          <FileGlyph path={path} />
                          {nameOf(path)}
                          {isDirty && <span {...stylex.props(s.dot)} role="img" aria-label="Not saved" />}
                        </button>
                        <button type="button" aria-label={\`Close \${nameOf(path)}\`} onClick={() => close(path)} {...stylex.props(s.tabClose)}>
                          <Icon icon={XIcon} size="xsm" color="inherit" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {active ? (
                <>
                  <div {...stylex.props(s.path)}>
                    {active.split('/').map((part, i) => (
                      <span key={i} {...stylex.props(s.footerItem)}>
                        {i > 0 && <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />}
                        {part}
                      </span>
                    ))}
                    {symbol && (
                      <span {...stylex.props(s.footerItem, s.pathNow)}>
                        <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />
                        {symbol.name}
                      </span>
                    )}
                  </div>
                  <CodeEditor
                    key={active}
                    path={active}
                    text={text}
                    head={HEAD_FILES[active]}
                    problems={problems.filter(problem => problem.path === active)}
                    cursor={cursor}
                    isWide={!isNarrow}
                    inputRef={input}
                    scrollRef={scroller}
                    onChange={next => edit(active, next)}
                    onCursor={offset => setCursors(all => ({...all, [active]: offset}))}
                  />
                </>
              ) : (
                <div {...stylex.props(s.empty)}>
                  <EmptyState title="No file is open" description="Pick one from the tree, or find it by name." actions={<Button label="Find a file" variant="secondary" onClick={() => setIsPaletteOpen(true)} />} />
                </div>
              )}
              <section aria-label="Problems" {...stylex.props(s.problems)}>
                <button type="button" aria-expanded={areProblemsOpen} onClick={() => setAreProblemsOpen(!areProblemsOpen)} {...stylex.props(s.problemsBar)}>
                  <span {...stylex.props(s.chevron, !areProblemsOpen && s.chevronShut)}>
                    <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                  </span>
                  {problems.length === 0 ? 'No problems' : 'Problems'}
                  {problems.length > 0 && <span {...stylex.props(s.count)}>{problems.length}</span>}
                </button>
                {areProblemsOpen && problems.length > 0 && (
                  <ul {...stylex.props(s.problemList)}>
                    {problems.map(problem => {
                      const at = positionOf(texts[problem.path], problem.from);
                      return (
                        <li key={\`\${problem.path}:\${problem.from}:\${problem.message}\`} {...stylex.props(s.problem)}>
                          <button type="button" onClick={() => goTo(problem.path, problem.from)} {...stylex.props(s.problemJump)}>
                            <LevelGlyph level={problem.level} />
                            <span {...stylex.props(s.clip)}>{problem.message}</span>
                            <span {...stylex.props(s.problemAt)}>
                              {isPhone && problem.path === active ? \`line \${at.line + 1}\` : \`\${nameOf(problem.path)}:\${at.line + 1}\`}
                            </span>
                          </button>
                          {problem.fix && <Button size="sm" variant="ghost" label={isPhone ? 'Fix' : problem.fix.label} xstyle={s.problemFix} onClick={() => applyFix(problem)} />}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={2}>
            <div {...stylex.props(s.footer)}>
              <span {...stylex.props(s.footerItem)}>
                <Icon icon={GitBranchIcon} size="xsm" color="secondary" />
                save-on-leave
              </span>
              <span role="status">
                {errors === 0 ? 'No errors' : errors === 1 ? '1 error' : \`\${errors} errors\`}
                {warnings > 0 && \`, \${warnings === 1 ? '1 warning' : \`\${warnings} warnings\`}\`}
              </span>
              <span {...stylex.props(s.push)} />
              {active && (
                <>
                  <span>
                    {position.line + 1}:{position.column + 1}
                  </span>
                  <span {...stylex.props(s.footerItem, s.footerWide)}>2 spaces</span>
                  <span {...stylex.props(s.footerItem, s.footerWide)}>{LANGUAGES[extensionOf(active)]}</span>
                </>
              )}
            </div>
          </LayoutFooter>
        }
      />
      {isNarrow && (
        <Drawer isOpen={isFilesOpen} onOpenChange={setIsFilesOpen} side="start" width={300} padding={0} label="Files">
          {files}
        </Drawer>
      )}
      <CommandPalette isOpen={isPaletteOpen} onOpenChange={setIsPaletteOpen} searchSource={palette} onValueChange={pick} label="Find a file or command" />
    </div>
  );
}
`;export{e as default};