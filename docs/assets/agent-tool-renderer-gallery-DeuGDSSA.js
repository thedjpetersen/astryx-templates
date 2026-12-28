var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agent Tool Renderer Gallery: six ways to show what a tool gave back, met in
 * the order one agent used them to find out why signups fell on Tuesday.
 *
 * Frame: LayoutHeader (mark, state of every result) | LayoutPanel start 232:
 * the renderers, following the scroll | LayoutContent: one 840px column of
 * steps, each a sentence and a result (table, chart, file tree, change,
 * terminal, web page).
 *
 * Every result shares one frame: what ran, how long it took, and a switch to
 * the data the tool returned. The header puts all six into working, finished,
 * or failed; trying one again fixes only that one. Tables sort, the chart
 * reads out under the pointer, the tree opens, changes can be kept or undone.
 *
 * Responsive contract:
 * - >=1000px: list of renderers beside the column.
 * - <1000px: the list becomes a strip above the column.
 * - <=640px: the table drops visits, changes show in one column, and code
 *   scrolls sideways inside its own frame.
 *
 * Container policy: each tool result is one bordered frame. Nothing else is.
 *
 * Fixture policy: one session from July 22, 2026. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {
  BracesIcon,
  CheckIcon,
  ChevronRightIcon,
  PlayIcon,
  RotateCcwIcon,
  TriangleAlertIcon,
  Undo2Icon,
} from 'lucide-react';

// ============= FIXTURES =============

type ToolId = 'table' | 'chart' | 'tree' | 'change' | 'terminal' | 'page';
type RunState = 'working' | 'done' | 'failed';

interface Tool {
  id: ToolId;
  name: string;
  /** What the agent says before it runs. */
  said: string;
  ran: string;
  took: string;
  working: string;
  failed: string;
}

const TOOLS: Tool[] = [
  {
    id: 'table',
    name: 'Table',
    said: 'I will start with the numbers. How many people who began signing up last week finished?',
    ran: 'Queried signups by day',
    took: '212 ms',
    working: 'Reading 2.1 million rows',
    failed: 'The database closed the connection after 30 s.',
  },
  {
    id: 'chart',
    name: 'Chart',
    said: 'Tuesday is far below the rest, and visits were normal. When did it start?',
    ran: 'Drew finished signups by hour',
    took: '1.4 s',
    working: 'Working out a usual Tuesday',
    failed: 'There were no signups to draw between 10 AM and 1 PM.',
  },
  {
    id: 'tree',
    name: 'File tree',
    said: 'It falls off right after the 10 AM release. Here is what that release touched.',
    ran: 'Listed apps/web/signup',
    took: '38 ms',
    working: 'Listing files',
    failed: 'This device cannot see apps/web. Attach one that can.',
  },
  {
    id: 'change',
    name: 'Change',
    said: 'The new postcode field only accepts five digits, so anyone outside the US is stuck. This lets each country have its own rule.',
    ran: 'Edited 3 files',
    took: '2.6 s',
    working: 'Writing the change',
    failed: 'PostcodeField.tsx changed while I was editing it.',
  },
  {
    id: 'terminal',
    name: 'Terminal',
    said: 'Now the tests for that folder.',
    ran: 'pnpm test signup',
    took: '6.8 s',
    working: 'Running 41 tests',
    failed: 'The command was stopped after 2 minutes without output.',
  },
  {
    id: 'page',
    name: 'Web page',
    said: 'Last check. I opened the preview and signed up with a London address.',
    ran: 'Opened the preview and signed up',
    took: '4.1 s',
    working: 'Waiting for the page',
    failed: 'The preview has gone to sleep. Wake it and try again.',
  },
];
const TOOL_IDS = TOOLS.map(tool => tool.id);

interface Day {
  day: string;
  visits: number;
  started: number;
  finished: number;
}
const DAYS: Day[] = [
  {day: 'Wed, Jul 15', visits: 4210, started: 1188, finished: 974},
  {day: 'Thu, Jul 16', visits: 4356, started: 1231, finished: 1022},
  {day: 'Fri, Jul 17', visits: 4022, started: 1094, finished: 886},
  {day: 'Sat, Jul 18', visits: 2871, started: 702, finished: 583},
  {day: 'Sun, Jul 19', visits: 2954, started: 741, finished: 600},
  {day: 'Mon, Jul 20', visits: 4490, started: 1267, finished: 1039},
  {day: 'Tue, Jul 21', visits: 4381, started: 1240, finished: 446},
];
type SortKey = keyof Day | 'rate';
const rateOf = (day: Day) => day.finished / day.started;

/** Finished signups per hour, midnight to 11 PM. The two lines share a day. */
const USUAL = [
  12, 8, 6, 5, 6, 11, 22, 38, 54, 66, 71, 74, 72, 70, 71, 69, 64, 58, 52, 47, 43, 36, 27, 18,
];
const TUESDAY = [
  11, 9, 5, 6, 7, 10, 24, 36, 60, 68, 46, 22, 16, 14, 16, 15, 13, 14, 13, 11, 10, 9, 6, 5,
];
const RELEASE = 10;

interface Entry {
  path: string;
  name: string;
  depth: number;
  isFolder?: boolean;
  /** Lines added and removed by the release. */
  delta?: [number, number];
  note?: string;
}
const ENTRIES: Entry[] = [
  {path: 'signup', name: 'signup', depth: 0, isFolder: true},
  {path: 'signup/fields', name: 'fields', depth: 1, isFolder: true},
  {
    path: 'signup/fields/EmailField.tsx',
    name: 'EmailField.tsx',
    depth: 2,
    note: 'Last changed in April',
  },
  {
    path: 'signup/fields/PostcodeField.tsx',
    name: 'PostcodeField.tsx',
    depth: 2,
    delta: [24, 9],
    note: 'Now tests for exactly five digits',
  },
  {
    path: 'signup/fields/PostcodeField.test.tsx',
    name: 'PostcodeField.test.tsx',
    depth: 2,
    delta: [8, 0],
    note: 'Only tries 94107',
  },
  {path: 'signup/steps', name: 'steps', depth: 1, isFolder: true},
  {path: 'signup/steps/Account.tsx', name: 'Account.tsx', depth: 2, note: 'Last changed in June'},
  {
    path: 'signup/steps/Address.tsx',
    name: 'Address.tsx',
    depth: 2,
    delta: [6, 11],
    note: 'Uses the new field',
  },
  {path: 'signup/steps/Payment.tsx', name: 'Payment.tsx', depth: 2, note: 'Last changed in May'},
  {path: 'signup/index.tsx', name: 'index.tsx', depth: 1, note: 'Last changed in March'},
];

type Mark = ' ' | '+' | '-';
/** A line of code. The second string of each pair says whether it is marked. */
interface Line {
  mark: Mark;
  bits: Array<[string, boolean?]>;
}
interface FileChange {
  path: string;
  start: number;
  lines: Line[];
}
const CHANGES: FileChange[] = [
  {
    path: 'fields/PostcodeField.tsx',
    start: 11,
    lines: [
      {mark: ' ', bits: [['export function PostcodeField({country, value, onChange}: Props) {']]},
      {
        mark: '-',
        bits: [['  const isValid = '], ['/^\\\\d{5}$/', true], ['.test('], ['value', true], [');']],
      },
      {
        mark: '+',
        bits: [
          ['  const isValid = '],
          ['patternFor(country)', true],
          ['.test('],
          ['value.trim()', true],
          [');'],
        ],
      },
      {mark: ' ', bits: [['  return (']]},
      {mark: ' ', bits: [['    <TextInput']]},
      {mark: '-', bits: [['      label="'], ['ZIP code', true], ['"']]},
      {mark: '+', bits: [['      label="'], ['Postcode', true], ['"']]},
      {mark: ' ', bits: [['      value={value}']]},
      {mark: ' ', bits: [['      onChange={onChange}']]},
    ],
  },
  {
    path: 'fields/postcodes.ts',
    start: 1,
    lines: [
      {mark: '+', bits: [['const PATTERNS: Record<string, RegExp> = {']]},
      {mark: '+', bits: [['  US: /^\\\\d{5}(-\\\\d{4})?$/,']]},
      {mark: '+', bits: [['  GB: /^[A-Z]{1,2}\\\\d[A-Z\\\\d]? ?\\\\d[A-Z]{2}$/i,']]},
      {mark: '+', bits: [['  CA: /^[A-Z]\\\\d[A-Z] ?\\\\d[A-Z]\\\\d$/i,']]},
      {mark: '+', bits: [['};']]},
      {mark: '+', bits: [['']]},
      {mark: '+', bits: [['// Any other country only needs something typed in.']]},
      {mark: '+', bits: [['export const patternFor = (country: string) =>']]},
      {mark: '+', bits: [['  PATTERNS[country] ?? /\\\\S/;']]},
    ],
  },
  {
    path: 'fields/PostcodeField.test.tsx',
    start: 18,
    lines: [
      {mark: ' ', bits: [["test('accepts a US ZIP', () => {"]]},
      {mark: ' ', bits: [["  expect(check('US', '94107')).toBe(true);"]]},
      {mark: ' ', bits: [['});']]},
      {mark: '+', bits: [["test('accepts a London postcode', () => {"]]},
      {mark: '+', bits: [["  expect(check('GB', 'SW1A 1AA')).toBe(true);"]]},
      {mark: '+', bits: [['});']]},
    ],
  },
];

type Shade = 'plain' | 'dim' | 'good' | 'name' | 'info';
const OUTPUT: Array<Array<[string, Shade]>> = [
  [
    ['$ ', 'dim'],
    ['pnpm test signup', 'name'],
  ],
  [['', 'plain']],
  [
    [' PASS ', 'good'],
    ['fields/EmailField.test.tsx', 'plain'],
    ['  12 tests', 'dim'],
  ],
  [
    [' PASS ', 'good'],
    ['fields/PostcodeField.test.tsx', 'plain'],
    ['  9 tests', 'dim'],
  ],
  [
    ['   ✓ ', 'good'],
    ['accepts a US ZIP', 'dim'],
  ],
  [
    ['   ✓ ', 'good'],
    ['accepts a London postcode', 'dim'],
  ],
  [
    ['   ✓ ', 'good'],
    ['accepts a Toronto postcode', 'dim'],
  ],
  [
    ['   ✓ ', 'good'],
    ['asks for something when it is empty', 'dim'],
  ],
  [
    [' PASS ', 'good'],
    ['steps/Address.test.tsx', 'plain'],
    ['  14 tests', 'dim'],
  ],
  [
    [' PASS ', 'good'],
    ['steps/Payment.test.tsx', 'plain'],
    ['  6 tests', 'dim'],
  ],
  [['', 'plain']],
  [
    ['Tests  ', 'dim'],
    ['41 passed', 'good'],
    [', 41 in all', 'plain'],
  ],
  [
    ['Time   ', 'dim'],
    ['6.82 s', 'info'],
  ],
];
const SHORT_OUTPUT = 4;

const RAW: Record<ToolId, object> = {
  table: {
    tool: 'query_db',
    sql: 'SELECT day, visits, started, finished FROM signup_days ORDER BY day',
    rows: DAYS.slice(-2),
    more_rows: 5,
  },
  chart: {
    tool: 'draw_chart',
    kind: 'line',
    x: 'hour',
    series: [
      {name: 'Tuesday', values: TUESDAY.slice(8, 13)},
      {name: 'Usual', values: USUAL.slice(8, 13)},
    ],
    events: [{hour: RELEASE, name: 'release 418'}],
  },
  tree: {
    tool: 'list_files',
    root: 'apps/web/signup',
    files: ENTRIES.filter(entry => entry.delta).map(entry => ({
      path: entry.path,
      added: entry.delta?.[0],
      removed: entry.delta?.[1],
    })),
  },
  change: {
    tool: 'edit_file',
    files: CHANGES.map(change => change.path),
    added: 14,
    removed: 2,
  },
  terminal: {
    tool: 'run_command',
    command: 'pnpm test signup',
    exit_code: 0,
    lines: OUTPUT.length,
    duration_ms: 6820,
  },
  page: {
    tool: 'open_page',
    url: 'https://pr-2207.preview.harborline.dev/signup',
    status: 200,
    clicked: 'Continue',
    console_errors: 0,
  },
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#4A4FC4, #ABB1FF)',
  '--color-text-accent': 'light-dark(#4A4FC4, #ABB1FF)',
  '--color-icon-accent': 'light-dark(#4A4FC4, #ABB1FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #15174A)',
  '--color-accent-muted': 'light-dark(rgba(74, 79, 196, 0.09), rgba(171, 177, 255, 0.14))',
  '--color-background-body': 'light-dark(#F6F6F9, #0F0F14)',
  '--color-background-surface': 'light-dark(#FFFFFF, #16161C)',
  '--color-background-card': 'light-dark(#FFFFFF, #16161C)',
  '--color-text-secondary': 'light-dark(#5F6070, #AEAFBF)',
  '--color-border': 'light-dark(#E5E5EC, #2C2C37)',
  '--color-border-emphasized': 'light-dark(#CBCBD6, #494957)',
  '--fc-good': 'light-dark(#1C7A4B, #6FD6A2)',
  '--fc-good-soft': 'light-dark(#E7F6ED, #132C20)',
  '--fc-good-mark': 'light-dark(#B7E6CB, #21573D)',
  '--fc-bad': 'light-dark(#BE2F2B, #FF968F)',
  '--fc-bad-soft': 'light-dark(#FDECEB, #351A1B)',
  '--fc-bad-mark': 'light-dark(#F8C9C6, #6B2C2D)',
  '--fc-usual': 'light-dark(#A3A4B5, #74758A)',
  '--fc-string': 'light-dark(#8A5207, #E9BC77)',
  '--fc-word': 'light-dark(#4A4FC4, #ABB1FF)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- list of renderers ----
  rail: {padding: 14, display: 'grid', gap: 2, alignContent: 'start'},
  railItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    minHeight: 44,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  railOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  railGlyph: {width: 26, height: 26, flexShrink: 0, color: 'var(--color-text-secondary)'},
  railGlyphOn: {color: 'var(--color-accent)'},
  strip: {
    display: 'flex',
    gap: 2,
    overflowX: 'auto',
    scrollbarWidth: 'none',
    paddingInline: 10,
    paddingBlock: 6,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
    flexShrink: 0,
  },

  // ---- column ----
  body: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden'},
  column: {
    boxSizing: 'border-box',
    maxWidth: 888,
    marginInline: 'auto',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockStart: {default: 28, [PHONE]: 20},
    paddingBlockEnd: 120,
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  step: {marginBlockStart: 26, scrollMarginBlockStart: 20},
  said: {margin: 0, maxWidth: 680, fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},

  // ---- the shared frame ----
  frame: {
    marginBlockStart: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    minHeight: 42,
    paddingInlineStart: 14,
    paddingInlineEnd: 6,
    backgroundColor: 'var(--color-background-body)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  barState: {display: 'inline-flex', width: 16, justifyContent: 'center', flexShrink: 0},
  good: {color: 'var(--fc-good)'},
  bad: {color: 'var(--fc-bad)'},
  barText: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: 550,
  },
  barCode: {fontFamily: 'var(--font-family-code)', fontSize: 13},
  quiet: {
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  barEnd: {marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 4},
  raw: {padding: 12},
  waiting: {padding: 16, display: 'grid', gap: 10},
  bone: {
    display: 'block',
    height: 12,
    borderRadius: 6,
    backgroundColor: 'var(--color-border)',
    animationName: {
      default: stylex.keyframes({'0%, 100%': {opacity: 1}, '50%': {opacity: 0.42}}),
      [REDUCED]: 'none',
    },
    animationDuration: '1500ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  broken: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: 'var(--fc-bad-soft)',
    fontSize: 14,
    lineHeight: '20px',
  },
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingInline: 14,
    paddingBlock: 6,
    boxSizing: 'border-box',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },

  footText: {flexGrow: 1, flexBasis: {default: 0, [PHONE]: '100%'}, minWidth: 0},

  // ---- table ----
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  th: {
    padding: 0,
    textAlign: 'end',
    fontWeight: 400,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  start: {textAlign: 'start'},
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingInline: {default: 14, [PHONE]: 10},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  sortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  td: {
    height: 36,
    paddingBlock: 0,
    paddingInline: {default: 14, [PHONE]: 10},
    textAlign: 'end',
    whiteSpace: 'nowrap',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  low: {backgroundColor: 'var(--fc-bad-soft)'},
  wideOnly: {display: {default: 'table-cell', [PHONE]: 'none'}},
  rate: {display: 'inline-flex', alignItems: 'center', gap: {default: 10, [PHONE]: 4}},
  rateTrack: {
    position: 'relative',
    width: {default: 120, [PHONE]: 34},
    height: 6,
    borderRadius: 3,
    backgroundColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  rateFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3},
  rateText: {width: 34, textAlign: 'end'},

  // ---- chart ----
  chart: {padding: 16},
  chartTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 18,
    rowGap: 2,
    minHeight: 24,
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  chartSum: {marginInlineStart: {default: 'auto', [PHONE]: 0}},
  chartKey: {display: 'inline-flex', alignItems: 'center', gap: 7},
  chartDash: {width: 14, height: 3, borderRadius: 2},
  plot: {
    position: 'relative',
    height: {default: 190, [PHONE]: 160},
    marginBlockStart: 10,
    touchAction: 'pan-y',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  plotSvg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  dot: {
    position: 'absolute',
    width: 9,
    height: 9,
    marginInlineStart: -4.5,
    marginBlockStart: -4.5,
    borderRadius: 5,
    boxShadow: '0 0 0 2px var(--color-background-surface)',
    pointerEvents: 'none',
  },
  hair: {
    position: 'absolute',
    insetBlock: 0,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    pointerEvents: 'none',
  },
  release: {
    position: 'absolute',
    insetBlockStart: 0,
    paddingInlineStart: 7,
    fontSize: 13,
    lineHeight: '17px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  plotAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },

  // ---- tree ----
  tree: {listStyle: 'none', margin: 0, padding: 6},
  node: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    width: '100%',
    minHeight: 32,
    paddingInlineEnd: 10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  nodeOn: {backgroundColor: 'var(--color-accent-muted)'},
  nodeGuide: {
    alignSelf: 'stretch',
    width: 18,
    marginInlineStart: 8,
    marginInlineEnd: -8,
    flexShrink: 0,
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  twist: {
    display: 'inline-flex',
    width: 16,
    justifyContent: 'center',
    flexShrink: 0,
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  twistOpen: {transform: 'rotate(90deg)'},
  fileGlyph: {width: 16, height: 16, flexShrink: 0},
  nodeName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  nodeChanged: {fontWeight: 600},
  delta: {
    marginInlineStart: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
  },
  deltaBar: {display: {default: 'inline-flex', [PHONE]: 'none'}, gap: 2},
  deltaCell: {width: 8, height: 8, borderRadius: 2, backgroundColor: 'var(--color-border)'},
  deltaAdd: {backgroundColor: 'var(--fc-good)'},
  deltaCut: {backgroundColor: 'var(--fc-bad)'},

  // ---- change ----
  tabs: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    padding: 6,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  tabList: {
    display: 'flex',
    gap: 2,
    overflowX: 'auto',
    scrollbarWidth: 'none',
    flexGrow: 1,
    minWidth: 0,
  },
  tab: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 30,
    paddingInline: 10,
    flexShrink: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  tabOn: {
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },
  code: {
    overflowX: 'auto',
    paddingBlock: 6,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '22px',
  },
  codeFade: {opacity: 0.45},
  lines: {display: 'grid', minWidth: 'max-content'},
  linesSplit: {gridTemplateColumns: '1fr 1fr', minWidth: 0},
  line: {display: 'flex', minHeight: 22, paddingInlineEnd: 14, whiteSpace: 'pre'},
  lineSplit: {
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    minWidth: 0,
  },
  lineAdd: {backgroundColor: 'var(--fc-good-soft)'},
  lineCut: {backgroundColor: 'var(--fc-bad-soft)'},
  lineNone: {backgroundColor: 'var(--color-background-body)'},
  num: {
    width: 40,
    flexShrink: 0,
    paddingInlineEnd: 10,
    boxSizing: 'border-box',
    textAlign: 'end',
    color: 'var(--color-text-secondary)',
    userSelect: 'none',
  },
  sign: {width: 18, flexShrink: 0, userSelect: 'none'},
  markAdd: {backgroundColor: 'var(--fc-good-mark)', borderRadius: 3},
  markCut: {backgroundColor: 'var(--fc-bad-mark)', borderRadius: 3},
  word: {color: 'var(--fc-word)'},
  string: {color: 'var(--fc-string)'},
  remark: {color: 'var(--color-text-secondary)'},

  // ---- terminal: dark in both schemes, like a terminal ----
  term: {
    padding: 14,
    paddingInline: 16,
    backgroundColor: '#14151C',
    color: '#E4E5EE',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '21px',
    overflowX: 'auto',
    whiteSpace: 'pre',
  },
  termLine: {display: 'block', minHeight: 21},
  termDim: {color: '#9A9CB2'},
  termGood: {color: '#7EDDAA'},
  termName: {color: '#FFFFFF', fontWeight: 600},
  termInfo: {color: '#AEB4FF'},
  caret: {
    display: 'inline-block',
    width: 8,
    height: 15,
    verticalAlign: -3,
    backgroundColor: '#AEB4FF',
  },

  // ---- web page ----
  browser: {padding: {default: 16, [PHONE]: 10}, backgroundColor: 'var(--color-background-body)'},
  window: {
    borderRadius: 10,
    overflow: 'hidden',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)',
    backgroundColor: 'var(--color-background-surface)',
  },
  address: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingInline: 12,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  light: {width: 9, height: 9, borderRadius: 5, backgroundColor: 'var(--color-border-emphasized)'},
  url: {
    marginInlineStart: 8,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  site: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 0.8fr)', [PHONE]: 'minmax(0, 1fr)'},
    minHeight: 268,
  },
  siteForm: {padding: {default: 26, [PHONE]: 18}, display: 'grid', gap: 12, alignContent: 'center'},
  siteTitle: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 650},
  siteLabel: {display: 'grid', gap: 4, fontSize: 13, lineHeight: '18px'},
  siteBox: {
    display: 'flex',
    alignItems: 'center',
    minHeight: 34,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 7,
    fontSize: 14,
  },
  siteBoxBad: {borderColor: 'var(--fc-bad)'},
  siteButton: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: 7,
    backgroundColor: '#1F5F4A',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 600,
  },
  siteButtonOff: {backgroundColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
  tap: {
    position: 'absolute',
    insetInlineEnd: 34,
    insetBlockStart: 14,
    width: 26,
    height: 26,
  },
  siteArt: {display: {default: 'block', [PHONE]: 'none'}, width: '100%', height: '100%'},
});

// ============= PIECES =============

function MarkGlyph() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <path d="M14 5.5 21.5 10 14 14.5 6.5 10 14 5.5Z" />
        <path d="M6.5 12.2 13.2 16.2v6.3L6.5 18.4v-6.2Z" opacity="0.72" />
        <path d="M21.5 12.2 14.8 16.2v6.3l6.7-4.1v-6.2Z" opacity="0.46" />
      </g>
    </svg>
  );
}

/** A tiny drawing of each result, so the list reads without its labels. */
function ToolGlyph({id, isOn}: {id: ToolId; isOn: boolean}) {
  const line = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg
      viewBox="0 0 26 26"
      aria-hidden="true"
      {...stylex.props(s.railGlyph, isOn && s.railGlyphOn)}>
      <rect x="2.5" y="4" width="21" height="18" rx="4" fill="currentColor" opacity="0.1" />
      <rect x="2.5" y="4" width="21" height="18" rx="4" {...line} />
      {id === 'table' && <path d="M2.5 10h21M2.5 16h21M10 10v12" {...line} />}
      {id === 'chart' && <path d="m6 17 4-5 4 2.5L20 8.5" {...line} />}
      {id === 'tree' && <path d="M7 8.5h5M9 8.5V17.5h3M9 13h3M15 13h4M15 17.5h4" {...line} />}
      {id === 'change' && <path d="M7 9.8h5M9.5 7.3v5M14.5 16.6h5M7 16.6h3M16 9.8h3.5" {...line} />}
      {id === 'terminal' && <path d="m7 9.5 3.2 3.2L7 16M13 16.5h5.5" {...line} />}
      {id === 'page' && <path d="M2.5 9.5h21M6 6.8h.01M8.8 6.8h.01M7 13.5h6M7 17h9" {...line} />}
    </svg>
  );
}

const WORDS = /(\\/\\/.*$|'[^']*'|"[^"]*"|\\b(?:export|const|function|return|string)\\b)/g;

/** Enough colour to read by: words, strings, and remarks. */
function Colored({text}: {text: string}) {
  return (
    <>
      {text.split(WORDS).map((part, i) => {
        if (part.startsWith('//')) {
          return (
            <span key={i} {...stylex.props(s.remark)}>
              {part}
            </span>
          );
        }
        const isString = /^['"].*['"]$/.test(part);
        const isWord = i % 2 === 1 && !isString;
        return (
          <span key={i} {...stylex.props(isString && s.string, isWord && s.word)}>
            {part}
          </span>
        );
      })}
    </>
  );
}

function DayTable() {
  const [sort, setSort] = useState<{key: SortKey; isUp: boolean}>({key: 'day', isUp: true});
  const valueOf = (day: Day) =>
    sort.key === 'rate' ? rateOf(day) : sort.key === 'day' ? DAYS.indexOf(day) : day[sort.key];
  const rows = [...DAYS].sort((a, b) => {
    const by = Number(valueOf(a)) - Number(valueOf(b));
    return sort.isUp ? by : -by;
  });
  const columns: Array<{key: SortKey; name: string; isWide?: boolean}> = [
    {key: 'day', name: 'Day'},
    {key: 'visits', name: 'Visits', isWide: true},
    {key: 'started', name: 'Started'},
    {key: 'finished', name: 'Finished'},
    {key: 'rate', name: 'Of those who started'},
  ];
  const isPhone = useMediaQuery('(max-width: 640px)');
  return (
    <>
      <table {...stylex.props(s.table)}>
        <thead>
          <tr>
            {columns.map(column => {
              const isOn = sort.key === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={isOn ? (sort.isUp ? 'ascending' : 'descending') : 'none'}
                  {...stylex.props(
                    s.th,
                    column.key === 'day' && s.start,
                    column.isWide && s.wideOnly,
                  )}>
                  <button
                    type="button"
                    {...stylex.props(s.sort, isOn && s.sortOn)}
                    onClick={() =>
                      setSort({key: column.key, isUp: isOn ? !sort.isUp : column.key === 'day'})
                    }>
                    {column.key === 'rate' && isPhone ? 'Rate' : column.name}
                    {isOn && (
                      <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
                        <path
                          d={sort.isUp ? 'M1 5.5 4 2l3 3.5' : 'M1 2.5 4 6l3-3.5'}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(day => {
            const rate = rateOf(day);
            const isLow = rate < 0.6;
            return (
              <tr key={day.day} {...stylex.props(isLow && s.low)}>
                <td {...stylex.props(s.td, s.start)}>{day.day}</td>
                <td {...stylex.props(s.td, s.wideOnly)}>{day.visits.toLocaleString('en-US')}</td>
                <td {...stylex.props(s.td)}>{day.started.toLocaleString('en-US')}</td>
                <td {...stylex.props(s.td)}>{day.finished.toLocaleString('en-US')}</td>
                <td {...stylex.props(s.td)}>
                  <span {...stylex.props(s.rate)}>
                    <span aria-hidden="true" {...stylex.props(s.rateTrack)}>
                      <span
                        {...stylex.props(s.rateFill)}
                        style={{
                          width: \`\${rate * 100}%\`,
                          backgroundColor: isLow ? 'var(--fc-bad)' : 'var(--color-accent)',
                        }}
                      />
                    </span>
                    <span {...stylex.props(s.rateText, isLow && s.bad)}>
                      {Math.round(rate * 100)}%
                    </span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div {...stylex.props(s.foot)} style={{borderBlockStartWidth: 0}}>
        7 rows from signup_days
      </div>
    </>
  );
}

const hourName = (hour: number) => \`\${hour % 12 === 0 ? 12 : hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;

function HourChart() {
  const [at, setAt] = useState<number | null>(null);
  const top = 100;
  const last = USUAL.length - 1;
  const x = (hour: number) => (hour / last) * 100;
  const y = (value: number) => (1 - value / top) * 100;
  const path = (values: number[]) =>
    values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i)} \${y(value)}\`).join('');
  const missing = USUAL.reduce(
    (sum, value, hour) => sum + (hour >= RELEASE ? value - TUESDAY[hour] : 0),
    0,
  );
  const line = {
    fill: 'none',
    strokeWidth: 2.2,
    strokeLinejoin: 'round',
    vectorEffect: 'non-scaling-stroke',
  } as const;
  return (
    <div {...stylex.props(s.chart)}>
      <div {...stylex.props(s.chartTop)}>
        <span {...stylex.props(s.chartKey)}>
          <span {...stylex.props(s.chartDash)} style={{backgroundColor: 'var(--color-accent)'}} />
          Tuesday{at !== null && \` \${TUESDAY[at]}\`}
        </span>
        <span {...stylex.props(s.chartKey)}>
          <span {...stylex.props(s.chartDash)} style={{backgroundColor: 'var(--fc-usual)'}} />
          Usual Tuesday{at !== null && \` \${USUAL[at]}\`}
        </span>
        <span {...stylex.props(s.quiet, s.chartSum)}>
          {at === null ? \`About \${missing} signups lost\` : \`\${hourName(at)} hour\`}
        </span>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Finished signups by hour"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={at ?? RELEASE}
        aria-valuetext={\`\${hourName(at ?? RELEASE)}: \${TUESDAY[at ?? RELEASE]} on Tuesday, usually \${USUAL[at ?? RELEASE]}\`}
        {...stylex.props(s.plot)}
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const share = (event.clientX - box.left) / box.width;
          setAt(Math.min(last, Math.max(0, Math.round(share * last))));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={event => {
          const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          if (by === 0) return;
          event.preventDefault();
          setAt(Math.min(last, Math.max(0, (at ?? RELEASE) + by)));
        }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          {...stylex.props(s.plotSvg)}>
          {[0, 50, 100].map(tick => (
            <path
              key={tick}
              d={\`M0 \${tick}H100\`}
              vectorEffect="non-scaling-stroke"
              style={{stroke: 'var(--color-border)', strokeWidth: 1}}
            />
          ))}
          <path
            d={\`\${path(USUAL)}\${TUESDAY.map((_, i) => \`L\${x(last - i)} \${y(TUESDAY[last - i])}\`).join('')}Z\`}
            style={{fill: 'var(--color-accent)', opacity: 0.08}}
          />
          <path
            d={\`M\${x(RELEASE)} 0V100\`}
            vectorEffect="non-scaling-stroke"
            strokeDasharray="3 3"
            style={{stroke: 'var(--color-accent)', strokeWidth: 1.4}}
          />
          <path d={path(USUAL)} {...line} style={{stroke: 'var(--fc-usual)'}} />
          <path d={path(TUESDAY)} {...line} style={{stroke: 'var(--color-accent)'}} />
        </svg>
        <span
          {...stylex.props(s.release)}
          style={{
            insetInlineStart: \`\${x(RELEASE)}%\`,
            visibility: at === null ? 'visible' : 'hidden',
          }}>
          Release 418
        </span>
        {at !== null && (
          <>
            <span {...stylex.props(s.hair)} style={{insetInlineStart: \`\${x(at)}%\`}} />
            <span
              {...stylex.props(s.dot)}
              style={{
                insetInlineStart: \`\${x(at)}%\`,
                insetBlockStart: \`\${y(USUAL[at])}%\`,
                backgroundColor: 'var(--fc-usual)',
              }}
            />
            <span
              {...stylex.props(s.dot)}
              style={{
                insetInlineStart: \`\${x(at)}%\`,
                insetBlockStart: \`\${y(TUESDAY[at])}%\`,
                backgroundColor: 'var(--color-accent)',
              }}
            />
          </>
        )}
      </div>
      <div aria-hidden="true" {...stylex.props(s.plotAxis)}>
        <span>12 AM</span>
        <span>6 AM</span>
        <span>12 PM</span>
        <span>6 PM</span>
        <span>11 PM</span>
      </div>
    </div>
  );
}

function FileGlyph({isFolder, isChanged}: {isFolder: boolean; isChanged: boolean}) {
  const color = isChanged ? 'var(--color-accent)' : 'var(--color-text-secondary)';
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(s.fileGlyph)} style={{color}}>
      {isFolder ? (
        <path
          d="M1.8 4.2c0-.8.6-1.4 1.4-1.4h2.9l1.5 1.7h5.2c.8 0 1.4.6 1.4 1.4v5.9c0 .8-.6 1.4-1.4 1.4H3.2c-.8 0-1.4-.6-1.4-1.4V4.2Z"
          fill="currentColor"
          opacity="0.55"
        />
      ) : (
        <path
          d="M4 1.8h5l3.2 3.2v8c0 .7-.5 1.2-1.2 1.2H4c-.7 0-1.2-.5-1.2-1.2V3c0-.7.5-1.2 1.2-1.2ZM9 1.8V5h3.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function FileTree({onSeeFix}: {onSeeFix: () => void}) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [picked, setPicked] = useState('signup/fields/PostcodeField.tsx');
  const visible = ENTRIES.filter(entry =>
    [...closed].every(folder => !entry.path.startsWith(\`\${folder}/\`)),
  );
  const current = ENTRIES.find(entry => entry.path === picked);
  return (
    <>
      <ul {...stylex.props(s.tree)}>
        {visible.map(entry => {
          const isOpen = !closed.has(entry.path);
          const cells = entry.delta
            ? Math.round((entry.delta[0] / (entry.delta[0] + entry.delta[1])) * 5)
            : 0;
          return (
            <li key={entry.path}>
              <button
                type="button"
                aria-expanded={entry.isFolder ? isOpen : undefined}
                aria-pressed={entry.isFolder ? undefined : picked === entry.path}
                {...stylex.props(s.node, picked === entry.path && s.nodeOn)}
                onClick={() => {
                  if (!entry.isFolder) {
                    setPicked(entry.path);
                    return;
                  }
                  setClosed(prev => {
                    const next = new Set(prev);
                    if (!next.delete(entry.path)) next.add(entry.path);
                    return next;
                  });
                }}>
                {Array.from({length: entry.depth}, (_, i) => (
                  <span key={i} {...stylex.props(s.nodeGuide)} />
                ))}
                <span {...stylex.props(s.twist, entry.isFolder && isOpen && s.twistOpen)}>
                  {entry.isFolder && <Icon icon={ChevronRightIcon} size="xsm" color="inherit" />}
                </span>
                <FileGlyph isFolder={Boolean(entry.isFolder)} isChanged={Boolean(entry.delta)} />
                <span {...stylex.props(s.nodeName, entry.delta && s.nodeChanged)}>
                  {entry.name}
                </span>
                {entry.delta && (
                  <span {...stylex.props(s.delta)}>
                    <span {...stylex.props(s.good)}>+{entry.delta[0]}</span>
                    {entry.delta[1] > 0 && <span {...stylex.props(s.bad)}>−{entry.delta[1]}</span>}
                    <span aria-hidden="true" {...stylex.props(s.deltaBar)}>
                      {[0, 1, 2, 3, 4].map(i => (
                        <span
                          key={i}
                          {...stylex.props(s.deltaCell, i < cells ? s.deltaAdd : s.deltaCut)}
                        />
                      ))}
                    </span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div {...stylex.props(s.foot)}>
        <span {...stylex.props(s.grow)}>{current?.note}</span>
        {current?.name === 'PostcodeField.tsx' && (
          <Button label="See the fix" size="sm" onClick={onSeeFix} />
        )}
      </div>
    </>
  );
}

interface Placed {
  line: Line | null;
  num: number | null;
}

/** Pairs each removed line with the one that replaced it. */
function pairUp(change: FileChange): Array<[Placed, Placed]> {
  const rows: Array<[Placed, Placed]> = [];
  const none: Placed = {line: null, num: null};
  let left = change.start;
  let right = change.start;
  let cuts: Placed[] = [];
  const flush = () => {
    for (const cut of cuts) rows.push([cut, none]);
    cuts = [];
  };
  for (const line of change.lines) {
    if (line.mark === '-') cuts.push({line, num: left++});
    else if (line.mark === '+') rows.push([cuts.shift() ?? none, {line, num: right++}]);
    else {
      flush();
      rows.push([
        {line, num: left++},
        {line, num: right++},
      ]);
    }
  }
  flush();
  return rows;
}

function CodeLine({place, isSplit}: {place: Placed; isSplit: boolean}) {
  const mark = place.line?.mark ?? ' ';
  return (
    <span
      {...stylex.props(
        s.line,
        isSplit && s.lineSplit,
        mark === '+' && s.lineAdd,
        mark === '-' && s.lineCut,
        place.line === null && s.lineNone,
      )}>
      <span {...stylex.props(s.num)}>{place.num}</span>
      <span {...stylex.props(s.sign, mark === '+' && s.good, mark === '-' && s.bad)}>
        {mark === '-' ? '−' : mark}
      </span>
      <span>
        {place.line?.bits.map(([text, isMarked], i) => (
          <span
            key={i}
            {...stylex.props(
              isMarked && mark === '+' && s.markAdd,
              isMarked && mark === '-' && s.markCut,
            )}>
            <Colored text={text} />
          </span>
        ))}
      </span>
    </span>
  );
}

function ChangeView() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [file, setFile] = useState(0);
  const [isSplitOn, setIsSplitOn] = useState(false);
  const [verdict, setVerdict] = useState<'kept' | 'undone' | null>(null);
  const change = CHANGES[file];
  const isSplit = isSplitOn && !isPhone;
  let left = change.start;
  let right = change.start;
  return (
    <>
      <div {...stylex.props(s.tabs)}>
        <div role="group" aria-label="Files" {...stylex.props(s.tabList)}>
          {CHANGES.map((item, i) => (
            <button
              key={item.path}
              type="button"
              aria-pressed={i === file}
              {...stylex.props(s.tab, i === file && s.tabOn)}
              onClick={() => setFile(i)}>
              {item.path.replace('fields/', '')}
              <span {...stylex.props(s.good)}>
                +{item.lines.filter(line => line.mark === '+').length}
              </span>
              {item.lines.some(line => line.mark === '-') && (
                <span {...stylex.props(s.bad)}>
                  −{item.lines.filter(line => line.mark === '-').length}
                </span>
              )}
            </button>
          ))}
        </div>
        {!isPhone && (
          <Button
            label={isSplit ? 'One column' : 'Side by side'}
            size="sm"
            variant="ghost"
            onClick={() => setIsSplitOn(!isSplitOn)}
          />
        )}
      </div>
      <div
        role="region"
        aria-label={\`Changes to \${change.path}\`}
        tabIndex={0}
        {...stylex.props(s.code, verdict === 'undone' && s.codeFade)}>
        <div {...stylex.props(s.lines, isSplit && s.linesSplit)}>
          {isSplit
            ? pairUp(change).flatMap(([before, after], i) => [
                <CodeLine key={\`a\${i}\`} place={before} isSplit />,
                <CodeLine key={\`b\${i}\`} place={after} isSplit />,
              ])
            : change.lines.map((line, i) => {
                const num = line.mark === '-' ? left++ : right++;
                if (line.mark === ' ') left++;
                return <CodeLine key={i} place={{line, num}} isSplit={false} />;
              })}
        </div>
      </div>
      <div {...stylex.props(s.foot)}>
        <span role="status" {...stylex.props(s.footText)}>
          {verdict === null && '14 lines added and 2 removed in 3 files'}
          {verdict === 'kept' && 'Kept. All three files are saved.'}
          {verdict === 'undone' && 'Undone. The files are as they were.'}
        </span>
        {verdict === null ? (
          <>
            <Button
              label="Undo"
              size="sm"
              icon={<Icon icon={Undo2Icon} size="sm" />}
              onClick={() => setVerdict('undone')}
            />
            <Button
              label="Keep"
              size="sm"
              variant="primary"
              icon={<Icon icon={CheckIcon} size="sm" />}
              onClick={() => setVerdict('kept')}
            />
          </>
        ) : (
          <Button label="Change my mind" size="sm" onClick={() => setVerdict(null)} />
        )}
      </div>
    </>
  );
}

function shadeOf(shade: Shade) {
  if (shade === 'dim') return s.termDim;
  if (shade === 'good') return s.termGood;
  if (shade === 'name') return s.termName;
  if (shade === 'info') return s.termInfo;
  return null;
}

function TermText({text, shade}: {text: string; shade: Shade}) {
  const color = shadeOf(shade);
  return <span {...stylex.props(color)}>{text}</span>;
}

function Terminal() {
  const [isAll, setIsAll] = useState(true);
  /** Lines printed so far while running again. */
  const [printed, setPrinted] = useState<number | null>(null);
  useEffect(() => {
    if (printed === null) return undefined;
    const timer = window.setTimeout(
      () => setPrinted(printed >= OUTPUT.length ? null : printed + 1),
      printed === 1 ? 700 : 190,
    );
    return () => window.clearTimeout(timer);
  }, [printed]);
  const lines =
    printed !== null
      ? OUTPUT.slice(0, printed)
      : isAll
        ? OUTPUT
        : [...OUTPUT.slice(0, 1), ...OUTPUT.slice(-SHORT_OUTPUT + 1)];
  return (
    <>
      <div role="region" aria-label="Command output" tabIndex={0} {...stylex.props(s.term)}>
        {lines.map((line, i) => (
          <span key={i} {...stylex.props(s.termLine)}>
            {line.map(([text, shade], j) => (
              <TermText key={j} text={text} shade={shade} />
            ))}
          </span>
        ))}
        {printed !== null && <span aria-hidden="true" {...stylex.props(s.caret)} />}
      </div>
      <div {...stylex.props(s.foot)}>
        <span {...stylex.props(s.footText)}>
          {printed !== null ? 'Running again' : 'Finished without errors'}
        </span>
        <Button
          label={isAll ? 'Show less' : \`Show all \${OUTPUT.length} lines\`}
          size="sm"
          variant="ghost"
          isDisabled={printed !== null}
          onClick={() => setIsAll(!isAll)}
        />
        <Button
          label="Run again"
          size="sm"
          icon={<Icon icon={PlayIcon} size="sm" />}
          isDisabled={printed !== null}
          onClick={() => {
            setIsAll(true);
            setPrinted(1);
          }}
        />
      </div>
    </>
  );
}

/** The page the agent saw, redrawn. Before and after the fix. */
function WebPage() {
  const [view, setView] = useState('after');
  const isFixed = view === 'after';
  return (
    <>
      <div {...stylex.props(s.browser)}>
        <div {...stylex.props(s.window)}>
          <div {...stylex.props(s.address)}>
            <span {...stylex.props(s.light)} />
            <span {...stylex.props(s.light)} />
            <span {...stylex.props(s.light)} />
            <span {...stylex.props(s.url)}>
              {isFixed ? 'pr-2207.preview.harborline.dev/signup' : 'harborline.dev/signup'}
            </span>
          </div>
          <div
            role="img"
            aria-label={
              isFixed
                ? 'The signup form accepts SW1A 1AA and Continue can be pressed'
                : 'The signup form refuses SW1A 1AA and Continue is grayed out'
            }
            {...stylex.props(s.site)}>
            <div {...stylex.props(s.siteForm)}>
              <p {...stylex.props(s.siteTitle)}>Where should we ship to?</p>
              <span {...stylex.props(s.siteLabel)}>
                Country
                <span {...stylex.props(s.siteBox)}>United Kingdom</span>
              </span>
              <span {...stylex.props(s.siteLabel)}>
                {isFixed ? 'Postcode' : 'ZIP code'}
                <span {...stylex.props(s.siteBox, !isFixed && s.siteBoxBad)}>SW1A 1AA</span>
                {!isFixed && <span {...stylex.props(s.bad)}>Enter a five digit ZIP code</span>}
              </span>
              <span {...stylex.props(s.siteButton, !isFixed && s.siteButtonOff)}>
                Continue
                {isFixed && (
                  <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.tap)}>
                    <path
                      d="M6 3.5 21 12l-6.6 1.7L11 20 6 3.5Z"
                      fill="#4A4FC4"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
            </div>
            <svg
              viewBox="0 0 300 270"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              {...stylex.props(s.siteArt)}>
              <rect width="300" height="270" fill="#CFE3D8" />
              <circle cx="222" cy="66" r="30" fill="#F6C667" />
              <path d="M0 176c44-30 92-34 142-12s104 20 158-8v114H0V176Z" fill="#7FB79B" />
              <path d="M0 212c60-20 118-14 168 4s92 14 132 0v54H0v-58Z" fill="#1F5F4A" />
              <g>
                <path d="M106 118h84v70h-84z" fill="#E8B47C" />
                <path d="M106 118h84l-12-18h-60l-12 18Z" fill="#F3CB9C" />
                <path d="M141 100h14v40h-14z" fill="#B97A3C" />
                <path d="M118 166h26v6h-26zM118 176h16v5h-16z" fill="#B97A3C" />
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div {...stylex.props(s.foot)}>
        <span {...stylex.props(s.footText)}>
          {isFixed ? 'The London address went through' : 'What people saw on Tuesday'}
        </span>
        <div style={{width: 176}}>
          <SegmentedControl
            label="Which page"
            layout="fill"
            size="sm"
            value={view}
            onChange={setView}>
            <SegmentedControlItem value="before" label="Before" />
            <SegmentedControlItem value="after" label="After" />
          </SegmentedControl>
        </div>
      </div>
    </>
  );
}

interface FrameProps {
  tool: Tool;
  state: RunState;
  onRetry: () => void;
  children: ReactNode;
}

function ResultFrame({tool, state, onRetry, children}: FrameProps) {
  const [isRaw, setIsRaw] = useState(false);
  return (
    <div {...stylex.props(s.frame)}>
      <div {...stylex.props(s.bar)}>
        <span
          {...stylex.props(s.barState, state === 'done' && s.good, state === 'failed' && s.bad)}>
          {state === 'working' && <Spinner size="sm" />}
          {state === 'done' && <Icon icon={CheckIcon} size="sm" color="inherit" />}
          {state === 'failed' && <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />}
        </span>
        <span {...stylex.props(s.barText, tool.id === 'terminal' && s.barCode)}>
          {state === 'done' ? tool.ran : tool.working}
        </span>
        <span {...stylex.props(s.barEnd)}>
          {state === 'done' && <span {...stylex.props(s.quiet)}>{tool.took}</span>}
          <IconButton
            label={isRaw ? 'Show the result' : 'Show the data behind it'}
            tooltip={isRaw ? 'Show the result' : 'Show the data behind it'}
            size="sm"
            variant={isRaw ? 'secondary' : 'ghost'}
            isDisabled={state !== 'done'}
            icon={<Icon icon={BracesIcon} size="sm" />}
            onClick={() => setIsRaw(!isRaw)}
          />
        </span>
      </div>
      {state === 'working' && (
        <div {...stylex.props(s.waiting)}>
          {[62, 88, 47].map(width => (
            <span key={width} {...stylex.props(s.bone)} style={{width: \`\${width}%\`}} />
          ))}
        </div>
      )}
      {state === 'failed' && (
        <div {...stylex.props(s.broken)}>
          <span {...stylex.props(s.grow)}>{tool.failed}</span>
          <Button
            label="Try again"
            size="sm"
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={onRetry}
          />
        </div>
      )}
      {state === 'done' && isRaw && (
        <div {...stylex.props(s.raw)}>
          <CodeBlock
            code={JSON.stringify(RAW[tool.id], null, 2)}
            language="json"
            size="sm"
            width="100%"
            isWrapped
            hasLanguageLabel={false}
          />
        </div>
      )}
      {state === 'done' && !isRaw && children}
    </div>
  );
}

// ============= PAGE =============

export default function AgentToolRendererGalleryTemplate() {
  const isWide = useMediaQuery('(min-width: 1000px)');
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const scroller = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState<RunState>('done');
  const [own, setOwn] = useState<Partial<Record<ToolId, RunState>>>({});
  const [active, setActive] = useState<ToolId>('table');

  // The list follows the scroll: the last step whose top has passed is active.
  const follow = () => {
    const box = scroller.current;
    if (!box) return;
    const line = box.getBoundingClientRect().top + box.clientHeight * 0.34;
    const isEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    const passed = TOOL_IDS.filter(
      id => (document.getElementById(\`step-\${id}\`)?.getBoundingClientRect().top ?? 1e6) <= line,
    );
    const next = isEnd ? TOOL_IDS[TOOL_IDS.length - 1] : (passed[passed.length - 1] ?? 'table');
    if (next !== active) setActive(next);
  };
  const go = (id: ToolId) =>
    document
      .getElementById(\`step-\${id}\`)
      ?.scrollIntoView({behavior: isStill ? 'auto' : 'smooth', block: 'start'});

  const views: Record<ToolId, ReactNode> = {
    table: <DayTable />,
    chart: <HourChart />,
    tree: <FileTree onSeeFix={() => go('change')} />,
    change: <ChangeView />,
    terminal: <Terminal />,
    page: <WebPage />,
  };
  const list = TOOLS.map(tool => (
    <button
      key={tool.id}
      type="button"
      aria-current={active === tool.id ? 'true' : undefined}
      {...stylex.props(s.railItem, active === tool.id && s.railOn)}
      onClick={() => go(tool.id)}>
      <ToolGlyph id={tool.id} isOn={active === tool.id} />
      {tool.name}
    </button>
  ));

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <MarkGlyph />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Facet
                </Heading>
              </div>
              <SegmentedControl
                label="State of every result"
                value={all}
                onChange={value => {
                  setAll(value as RunState);
                  setOwn({});
                }}>
                <SegmentedControlItem value="working" label="Working" />
                <SegmentedControlItem value="done" label="Done" />
                <SegmentedControlItem value="failed" label="Failed" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={232} padding={0} role="navigation" label="Renderers">
              <div {...stylex.props(s.rail)}>{list}</div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Tool results" isScrollable={false}>
            <div {...stylex.props(s.body)}>
              {!isWide && (
                <nav aria-label="Renderers" {...stylex.props(s.strip)}>
                  {list}
                </nav>
              )}
              <div ref={scroller} {...stylex.props(s.scroll)} onScroll={follow}>
                <div {...stylex.props(s.column)}>
                  <h1 {...stylex.props(s.h1)}>Why did signups drop on Tuesday?</h1>
                  {TOOLS.map(tool => (
                    <section
                      key={tool.id}
                      id={\`step-\${tool.id}\`}
                      aria-label={tool.name}
                      {...stylex.props(s.step)}>
                      <p {...stylex.props(s.said)}>{tool.said}</p>
                      <ResultFrame
                        tool={tool}
                        state={own[tool.id] ?? all}
                        onRetry={() => {
                          setOwn(prev => ({...prev, [tool.id]: 'working'}));
                          window.setTimeout(
                            () => setOwn(prev => ({...prev, [tool.id]: 'done'})),
                            1100,
                          );
                        }}>
                        {views[tool.id]}
                      </ResultFrame>
                    </section>
                  ))}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};