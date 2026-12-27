var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Chat with Tool Stream — watch an agent work through a CI failure ("Relay").
 *
 * Frame: top bar (56px) | conversation column (max 760px) with a pinned
 * composer | tool-call panel (328px). A run is a group of tool calls. It
 * collapses to a pile with a latency strip and opens to a waterfall, where
 * each call opens again to its arguments and output.
 *
 * One clock drives everything. A call's state (waiting, running, done, failed,
 * stopped) is derived from how far its run has got, so the waterfall, the
 * panel totals and the queue can never disagree.
 *
 * Responsive contract:
 * - >=1160px: conversation and tool-call panel side by side.
 * - <1160px: the panel moves into a Drawer behind the "Tool calls" button.
 * - <640px: call rows drop the waterfall track and keep the duration, and the
 *   model picker leaves the top bar.
 *
 * Container policy: runs, the queue and the composer are surfaces. Messages
 * from the agent are plain text on the page.
 *
 * Fixture policy: fixed commands, outputs and durations. The clock only counts
 * elapsed ticks; it never reads the date.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  ChevronsUpIcon,
  CopyIcon,
  FileCodeIcon,
  GanttChartIcon,
  PlayIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'shell' | 'edit' | 'search';

interface Call {
  kind: Kind;
  tool: string;
  target: string;
  /** Seconds after the run began. */
  start: number;
  took: number;
  fails?: boolean;
  args: Record<string, string | number | boolean>;
  output: string;
}

interface Script {
  calls: Call[];
  reply: string;
}

const SCRIPTS: Record<string, Script> = {
  diagnose: {
    calls: [
      {
        kind: 'shell',
        tool: 'bash',
        target: 'gh run view 4128 --log-failed',
        start: 0,
        took: 1.6,
        args: {command: 'gh run view 4128 --log-failed', timeout_ms: 30000},
        output: 'build  Install dependencies  ERR_PNPM_OUTDATED_LOCKFILE\\nbuild  Install dependencies  Cannot install with "frozen-lockfile"\\nbuild  Process completed with exit code 1.',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'gh run list --workflow deploy.yml --limit 5',
        start: 0,
        took: 0.9,
        args: {command: 'gh run list --workflow deploy.yml --limit 5', timeout_ms: 30000},
        output: 'failure  deploy  #4128  main  2m14s\\nfailure  deploy  #4127  main  2m09s\\nfailure  deploy  #4126  main  2m11s\\nsuccess  deploy  #4125  main  8m47s\\nsuccess  deploy  #4124  main  8m52s',
      },
      {
        kind: 'search',
        tool: 'grep',
        target: 'node-version in .github/workflows',
        start: 1.7,
        took: 0.3,
        args: {pattern: 'node-version', path: '.github/workflows', line_numbers: true},
        output: 'deploy.yml:18:        node-version: 20.x\\ndeploy.yml:64:        node-version: 20.x',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'docker run --rm ci-runner:latest node --version',
        start: 1.7,
        took: 4.2,
        args: {command: 'docker run --rm ci-runner:latest node --version', timeout_ms: 60000},
        output: 'v20.19.0',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'pnpm install --frozen-lockfile',
        start: 6,
        took: 12.8,
        fails: true,
        args: {command: 'pnpm install --frozen-lockfile', cwd: 'services/checkout', timeout_ms: 120000},
        output: 'ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with "frozen-lockfile"\\nbecause pnpm-lock.yaml is not up to date with package.json\\n\\nNode v20.19.0 resolved pnpm 8.15.4\\nLockfile was written by pnpm 9.1.0 on Node v22.3.0',
      },
    ],
    reply: '',
  },
  fix: {
    calls: [
      {
        kind: 'edit',
        tool: 'edit_file',
        target: '.github/workflows/deploy.yml',
        start: 0,
        took: 2.1,
        args: {path: '.github/workflows/deploy.yml', find: 'node-version: 20.x', replace: 'node-version-file: .nvmrc', replace_all: true},
        output: '@@ jobs.build.steps @@\\n-        node-version: 20.x\\n+        node-version-file: .nvmrc\\n@@ jobs.deploy.steps @@\\n-        node-version: 20.x\\n+        node-version-file: .nvmrc',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'actionlint .github/workflows/deploy.yml',
        start: 2.2,
        took: 0.7,
        args: {command: 'actionlint .github/workflows/deploy.yml', timeout_ms: 30000},
        output: 'deploy.yml: 0 problems',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'act -j build --container ci-runner:node22',
        start: 3,
        took: 21.4,
        args: {command: 'act -j build --container ci-runner:node22', timeout_ms: 180000},
        output: 'build  Set up Node        v22.3.0 from .nvmrc\\nbuild  Install packages   lockfile is up to date\\nbuild  Install packages   done in 9.8s using pnpm 9.1.0\\nbuild  Compile            done in 7.2s\\nbuild  Job succeeded',
      },
    ],
    reply: 'The build job passes locally on Node 22.3.0, and the lockfile installs without changes. Both jobs now read the version from .nvmrc, so they cannot drift apart again. The edit is on your branch and not pushed yet.',
  },
  badge: {
    calls: [
      {
        kind: 'search',
        tool: 'grep',
        target: 'node 20 in README.md',
        start: 0,
        took: 0.4,
        args: {pattern: 'node[ -]?20', path: 'README.md', ignore_case: true},
        output: 'README.md:6:![node 20](docs/badges/node-20.svg)',
      },
      {
        kind: 'edit',
        tool: 'edit_file',
        target: 'README.md',
        start: 0.5,
        took: 1.8,
        args: {path: 'README.md', find: 'node-20.svg', replace: 'node-22.svg', replace_all: false},
        output: '@@ README.md:6 @@\\n-![node 20](docs/badges/node-20.svg)\\n+![node 22](docs/badges/node-22.svg)',
      },
    ],
    reply: 'The README badge now says Node 22. I used the badge file that was already in docs/badges.',
  },
  pr: {
    calls: [
      {
        kind: 'shell',
        tool: 'bash',
        target: 'git push -u origin fix/node-version-file',
        start: 0,
        took: 2.6,
        args: {command: 'git push -u origin fix/node-version-file', timeout_ms: 60000},
        output: 'branch fix/node-version-file set up to track origin/fix/node-version-file',
      },
      {
        kind: 'shell',
        tool: 'bash',
        target: 'gh pr create --fill --draft',
        start: 2.7,
        took: 1.9,
        args: {command: 'gh pr create --fill --draft', timeout_ms: 30000},
        output: 'Created draft pull request #912\\nRead the Node version from .nvmrc in deploy.yml',
      },
    ],
    reply: 'Draft pull request #912 is open with the workflow change. CI starts when you mark it ready for review.',
  },
  look: {
    calls: [
      {
        kind: 'search',
        tool: 'grep',
        target: 'engines, packageManager in package.json',
        start: 0,
        took: 0.4,
        args: {pattern: 'engines|packageManager', path: 'services/checkout/package.json', line_numbers: true},
        output: 'package.json:9:  "packageManager": "pnpm@9.1.0"\\npackage.json:41:  "engines": {"node": ">=22"}',
      },
    ],
    reply: 'I checked package.json against that. It already asks for Node 22 and pnpm 9.1.0, which matches the fix, so nothing else has to change.',
  },
};

type Item =
  | {id: string; kind: 'you'; text: string}
  | {id: string; kind: 'say'; text: string; isFresh?: boolean}
  | {id: string; kind: 'think'; took: string; text: string}
  | {id: string; kind: 'run'; script: string};

const OPENING: Item[] = [
  {id: 'i1', kind: 'you', text: 'Deploys of checkout-service have failed three times today. Find out why and fix it.'},
  {id: 'r1', kind: 'run', script: 'diagnose'},
  {id: 'i2', kind: 'say', text: 'Installs fail before any code runs. The workflow pins Node 20, which brings pnpm 8, but the lockfile was written by pnpm 9 on Node 22. Deploy #4126 is the first one after the lockfile was regenerated.'},
  {
    id: 'i3',
    kind: 'think',
    took: '6s',
    text: 'The version is written in both the build and deploy jobs. Changing one would let them drift apart. Reading .nvmrc in both keeps a single source. Running the build job in a container is cheaper than a full pipeline and proves the step that broke.',
  },
  {id: 'i4', kind: 'say', text: 'I will point both jobs at .nvmrc and run the build job in a container to confirm it.'},
  {id: 'r2', kind: 'run', script: 'fix'},
];

const QUEUE = [
  {id: 'q1', text: 'Update the Node badge in the README too'},
  {id: 'q2', text: 'Then open a draft pull request'},
];

const KINDS: Record<Kind, {label: string; color: string}> = {
  shell: {label: 'Shell', color: 'var(--color-accent)'},
  edit: {label: 'Edit', color: 'var(--r-edit)'},
  search: {label: 'Search', color: 'var(--r-search)'},
};

const WINDOW = 200000;
const CONTEXT = [
  {id: 'messages', label: 'Messages', tokens: 25500, compacted: 6100, color: 'var(--color-accent)'},
  {id: 'files', label: 'Files', tokens: 22100, compacted: 22100, color: 'var(--r-search)'},
  {id: 'tools', label: 'Tool results', tokens: 18700, compacted: 2400, color: 'var(--r-edit)'},
  {id: 'system', label: 'System prompt', tokens: 9400, compacted: 9400, color: 'var(--r-slate)'},
  {id: 'skills', label: 'Skills', tokens: 6200, compacted: 6200, color: 'var(--r-plum)'},
];

const scriptFor = (text: string) => {
  const ask = text.toLowerCase();
  if (/badge|readme/.test(ask)) return 'badge';
  if (/pull request|\\bpr\\b|push/.test(ask)) return 'pr';
  return 'look';
};

// ============= CLOCK =============

type Phase = 'waiting' | 'running' | 'done' | 'failed' | 'stopped';

const lengthOf = (calls: Call[]) => Math.max(...calls.map(call => call.start + call.took));

/** Everything a row needs to know, from the run's elapsed seconds alone. */
function phaseOf(call: Call, elapsed: number, isStopped: boolean): {phase: Phase; seconds: number} {
  if (elapsed < call.start) {
    return {phase: isStopped ? 'stopped' : 'waiting', seconds: 0};
  }
  if (elapsed < call.start + call.took) {
    return {phase: isStopped ? 'stopped' : 'running', seconds: elapsed - call.start};
  }
  return {phase: call.fails ? 'failed' : 'done', seconds: call.took};
}

const secs = (n: number) => (n >= 60 ? \`\${Math.floor(n / 60)}m \${Math.round(n % 60)}s\` : \`\${n.toFixed(1)}s\`);
const kilo = (n: number) => \`\${(n / 1000).toFixed(1)}K\`;

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Relay's cobalt, a cool page, and one hue per kind of tool. */
const theme = {
  '--color-accent': 'light-dark(#3355D8, #9DB1FF)',
  '--color-text-accent': 'light-dark(#2A48BD, #B3C2FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1540)',
  '--color-accent-muted': 'light-dark(rgba(51, 85, 216, 0.09), rgba(157, 177, 255, 0.14))',
  '--color-background-body': 'light-dark(#F5F6FA, #101116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1C23)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1C23)',
  '--color-text-secondary': 'light-dark(#555C6E, #A7ADBD)',
  '--r-inset': 'light-dark(#F5F6FA, #121319)',
  '--r-plate': 'light-dark(#E6E9F2, #262932)',
  '--r-turn': 'light-dark(#E3E8FA, #252B42)',
  '--r-edit': 'light-dark(#B25A00, #F2B266)',
  '--r-search': 'light-dark(#0B7F78, #5FD0C6)',
  '--r-slate': 'light-dark(#7C8498, #858DA1)',
  '--r-plum': 'light-dark(#8A4BC2, #CDA3F5)',
  '--r-bad': 'light-dark(#C4243C, #FF8F9B)',
  '--r-good': 'light-dark(#1B7A3D, #7DDB9C)',
  '--r-add': 'light-dark(rgba(26, 138, 62, 0.12), rgba(74, 200, 116, 0.15))',
  '--r-cut': 'light-dark(rgba(200, 40, 60, 0.10), rgba(250, 110, 125, 0.14))',
} as CSSProperties;

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  bad: {color: 'var(--r-bad)'},
  good: {color: 'var(--r-good)'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem'},
  num: {fontVariantNumeric: 'tabular-nums', textAlign: 'end', whiteSpace: 'nowrap'},
  fill: (color: string) => ({backgroundColor: color}),
  wide: (width: string) => ({width}),
  span: (left: string, width: string) => ({insetInlineStart: left, width}),

  // ---- top bar ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, boxSizing: 'border-box', paddingInlineStart: 20, paddingInlineEnd: 12},
  mark: {width: 24, height: 24, flexShrink: 0},
  meter: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, paddingInline: 10, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontVariantNumeric: 'tabular-nums', fontWeight: 500},
  meterCard: {display: 'flex', flexDirection: 'column', gap: 12, padding: 16},
  stack: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--color-border)'},
  stackPart: {height: '100%', transitionProperty: 'width', transitionDuration: {default: '420ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  legend: {display: 'grid', gridTemplateColumns: '10px 1fr auto', alignItems: 'center', columnGap: 10, rowGap: 8},
  swatch: {width: 10, height: 10, borderRadius: 3},

  // ---- conversation ----
  column: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingTop: 20, paddingBottom: 24, maskImage: 'linear-gradient(to bottom, transparent 0, black 24px)'},
  lane: {display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 760, marginInline: 'auto', width: '100%'},
  item: {animationName: {default: rise, [CALM]: 'none'}, animationDuration: '260ms', animationTimingFunction: EASE},
  you: {alignSelf: 'flex-end', maxWidth: '82%', paddingBlock: 10, paddingInline: 14, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--r-turn)', overflowWrap: 'anywhere'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty'},
  think: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, marginInlineStart: -6, paddingInline: 6, borderRadius: 'var(--radius-inner)', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},
  thought: {margin: 0, marginTop: 6, paddingInlineStart: 14, boxShadow: 'inset 2px 0 0 var(--color-border-emphasized)', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- run pile ----
  pile: {position: 'relative', paddingBottom: 0},
  pileShut: {paddingBottom: 10},
  plate: {position: 'absolute', height: 24, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--r-plate)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  plateNear: {bottom: 5, insetInline: 10},
  plateFar: {bottom: 0, insetInline: 22, opacity: 0.6},
  runCard: {position: 'relative', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border), 0 1px 2px var(--color-shadow)', overflow: 'hidden'},
  runHead: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: 48, paddingInline: 14, boxSizing: 'border-box', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  chevron: {display: 'grid', placeItems: 'center', flexShrink: 0, color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  strip: {display: 'flex', alignItems: 'center', gap: 2, width: {default: 168, [PHONE]: 72}, height: 8, flexShrink: 0},
  stripPart: {height: 8, minWidth: 3, borderRadius: 2},

  calls: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingBlock: 6},
  call: {display: 'grid', gridTemplateColumns: {default: '18px 48px minmax(0, 1fr) 168px 48px', [PHONE]: '18px minmax(0, 1fr) 48px'}, alignItems: 'center', columnGap: 10, width: '100%', height: {default: 36, [PHONE]: 44}, paddingInline: 14, boxSizing: 'border-box', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  callOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  desk: {display: {default: 'block', [PHONE]: 'none'}},
  track: {display: {default: 'block', [PHONE]: 'none'}, position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--color-overlay-hover)'},
  trackBar: {position: 'absolute', insetBlock: 0, minWidth: 4, borderRadius: 4},
  live: {opacity: 0.72},
  glyph: {display: 'grid', placeItems: 'center', width: 18, height: 18, flexShrink: 0},
  ring: {width: 16, height: 16, animationName: {default: spin, [CALM]: 'none'}, animationDuration: '900ms', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},

  detail: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 12, paddingInlineStart: {default: 42, [PHONE]: 14}, paddingInlineEnd: 14, paddingTop: 10, paddingBottom: 14},
  detailHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, marginBottom: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontWeight: 500},
  block: {margin: 0, paddingBlock: 10, paddingInline: 12, maxHeight: 220, overflow: 'auto', borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--r-inset)', boxShadow: 'inset 0 0 0 1px var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  blockBad: {boxShadow: 'inset 0 0 0 1px var(--r-bad)'},
  line: {display: 'block', marginInline: -12, paddingInline: 12, minHeight: 20},
  lineAdd: {backgroundColor: 'var(--r-add)', color: 'var(--r-good)'},
  lineCut: {backgroundColor: 'var(--r-cut)', color: 'var(--r-bad)'},
  key: {color: 'var(--color-text-accent)'},
  str: {color: 'var(--r-search)'},
  lit: {color: 'var(--r-edit)'},

  // ---- composer ----
  foot: {flexShrink: 0, paddingInline: {default: 24, [PHONE]: 12}, paddingBottom: {default: 20, [PHONE]: 12}},
  footLane: {maxWidth: 760, marginInline: 'auto'},
  queue: {marginInline: 14, paddingTop: 4, paddingBottom: 6, borderStartStartRadius: 'var(--radius-element)', borderStartEndRadius: 'var(--radius-element)', backgroundColor: 'var(--r-plate)'},
  queueRow: {display: 'flex', alignItems: 'center', gap: 8, minHeight: {default: 34, [PHONE]: 40}, paddingInlineStart: 14, paddingInlineEnd: 6},
  queueNo: {width: 14, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem'},
  box: {position: 'relative', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 14px var(--color-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 14px var(--color-shadow)'}},
  field: {display: 'block', width: '100%', height: 48, boxSizing: 'border-box', paddingInline: 16, paddingTop: 14, paddingBottom: 4, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '22px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  boxFoot: {display: 'flex', alignItems: 'center', gap: 6, paddingInline: 10, paddingBottom: 10},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, minWidth: 0, paddingInlineStart: 10, paddingInlineEnd: 3, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-overlay-hover)', fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  chipX: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'}},

  // ---- tool-call panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 16, height: '100%', boxSizing: 'border-box', paddingBlock: 20, paddingInline: 16, overflowY: 'auto'},
  totals: {display: 'flex', alignItems: 'baseline', gap: 6, paddingInline: 8},
  total: {fontSize: '1.5rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  filters: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingInline: 8},
  filter: {display: 'inline-flex', alignItems: 'center', gap: 6, height: {default: 28, [PHONE]: 40}, paddingInline: 10, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums'},
  filterOn: {backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 1px var(--color-accent)', color: 'var(--color-text-accent)'},
  traceRow: {display: 'block', width: '100%', paddingBlock: 9, paddingInline: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  traceTop: {display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6},
  traceTrack: {display: 'block', height: 4, borderRadius: 2, backgroundColor: 'var(--color-border)', overflow: 'hidden'},
  traceBar: {display: 'block', height: '100%', minWidth: 3, borderRadius: 2},
  runLabel: {paddingInline: 8, paddingTop: 10, paddingBottom: 2, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  empty: {paddingInline: 8, color: 'var(--color-text-secondary)'},
  drawerHead: {paddingInline: 24, paddingTop: 16},
  drawer: {display: 'flex', flexDirection: 'column', height: '100%'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function RelayMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="2" y="3" width="12" height="5" rx="2.5" style={{fill: 'var(--color-accent)'}} opacity="0.4" />
      <rect x="6" y="9.5" width="12" height="5" rx="2.5" style={{fill: 'var(--color-accent)'}} opacity="0.7" />
      <rect x="10" y="16" width="12" height="5" rx="2.5" style={{fill: 'var(--color-accent)'}} />
    </svg>
  );
}

const PHASE_WORD: Record<Phase, string> = {waiting: 'Waiting', running: 'Running', done: 'Finished', failed: 'Failed', stopped: 'Stopped'};

function PhaseGlyph({phase}: {phase: Phase}) {
  return (
    <span role="img" aria-label={PHASE_WORD[phase]} {...stylex.props(s.glyph)}>
      {phase === 'running' ? (
        <svg viewBox="0 0 16 16" {...stylex.props(s.ring)}>
          <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" style={{stroke: 'var(--color-border-emphasized)'}} />
          <path d="M8 2a6 6 0 0 1 6 6" fill="none" strokeWidth="2" strokeLinecap="round" style={{stroke: 'var(--color-accent)'}} />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {phase === 'done' && <path d="m3.5 8.5 3 3 6-7" style={{stroke: 'var(--r-good)'}} />}
          {phase === 'failed' && <path d="m4 4 8 8M12 4l-8 8" style={{stroke: 'var(--r-bad)'}} />}
          {phase === 'waiting' && <circle cx="8" cy="8" r="5.5" strokeDasharray="1.5 3" style={{stroke: 'var(--color-text-secondary)'}} />}
          {phase === 'stopped' && <rect x="4" y="4" width="8" height="8" rx="1.5" style={{stroke: 'var(--color-text-secondary)'}} />}
        </svg>
      )}
    </span>
  );
}

const barColor = (call: Call, phase: Phase) => (phase === 'failed' ? 'var(--r-bad)' : phase === 'stopped' ? 'var(--r-slate)' : KINDS[call.kind].color);

function CopyButton({text, label}: {text: string; label: string}) {
  const {copy, isCopied} = useClipboard();
  return <IconButton size="sm" variant="ghost" label={isCopied ? 'Copied' : label} tooltip={isCopied ? 'Copied' : label} icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="xsm" color="inherit" />} onClick={() => void copy(text)} />;
}

function Args({args}: {args: Call['args']}) {
  const entries = Object.entries(args);
  return (
    <pre tabIndex={0} aria-label="Arguments" {...stylex.props(s.block)}>
      {'{\\n'}
      {entries.map(([key, value], i) => (
        <span key={key}>
          {'  '}
          <span {...stylex.props(s.key)}>"{key}"</span>
          {': '}
          <span {...stylex.props(typeof value === 'string' ? s.str : s.lit)}>{JSON.stringify(value)}</span>
          {i < entries.length - 1 ? ',\\n' : '\\n'}
        </span>
      ))}
      {'}'}
    </pre>
  );
}

function Output({call, phase, seconds}: {call: Call; phase: Phase; seconds: number}) {
  if (seconds === 0) {
    return <div {...stylex.props(s.quiet)}>{phase === 'waiting' ? 'Starts when the call before it finishes.' : 'Stopped before it started.'}</div>;
  }
  const isPartial = phase === 'running' || phase === 'stopped';
  const lines = isPartial ? call.output.split('\\n').slice(0, 1) : call.output.split('\\n');
  const isDiff = call.kind === 'edit';
  return (
    <pre tabIndex={0} aria-label="Output" {...stylex.props(s.block, phase === 'failed' && s.blockBad)}>
      {lines.map((line, i) => (
        <span key={i} {...stylex.props(s.line, isDiff && line.startsWith('+') && s.lineAdd, isDiff && line.startsWith('-') && s.lineCut)}>
          {line}
        </span>
      ))}
      {isPartial && <span {...stylex.props(s.line, s.quiet)}>{phase === 'running' ? '…' : \`Stopped after \${secs(seconds)}\`}</span>}
    </pre>
  );
}

interface RunProps {
  id: string;
  script: string;
  elapsed: number;
  isStopped: boolean;
  isOpen: boolean;
  onToggle: () => void;
  openCall: string | null;
  onOpenCall: (id: string | null) => void;
}

function RunPile({id, script, elapsed, isStopped, isOpen, onToggle, openCall, onOpenCall}: RunProps) {
  const {calls} = SCRIPTS[script];
  const total = lengthOf(calls);
  const states = calls.map(call => phaseOf(call, elapsed, isStopped));
  const isLive = states.some(state => state.phase === 'running' || state.phase === 'waiting');
  const failed = states.filter(state => state.phase === 'failed').length;
  const span = Math.min(elapsed, total);
  // While live, the waterfall grows with the run instead of revealing its end.
  const scale = isLive || isStopped ? Math.max(span, 6) : total;
  const ended = states.filter(state => state.phase === 'done' || state.phase === 'failed').length;

  return (
    <div {...stylex.props(s.pile, !isOpen && calls.length > 1 && s.pileShut)}>
      {!isOpen && calls.length > 2 && <span {...stylex.props(s.plate, s.plateFar)} />}
      {!isOpen && calls.length > 1 && <span {...stylex.props(s.plate, s.plateNear)} />}
      <div {...stylex.props(s.runCard)}>
        <Tap xstyle={s.runHead} aria-expanded={isOpen} onClick={onToggle}>
          <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
            <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
          </span>
          <span {...stylex.props(s.grow, s.truncate)}>
            <span {...stylex.props(s.strong)}>
              {isLive ? \`Running call \${Math.min(ended + 1, calls.length)} of \${calls.length}\` : isStopped ? \`Stopped at call \${ended + 1} of \${calls.length}\` : \`Ran \${calls.length} \${calls.length === 1 ? 'tool call' : 'tool calls'}\`}
            </span>
            {failed > 0 && <span {...stylex.props(s.bad)}>&ensp;{failed} failed</span>}
          </span>
          {!isOpen && (
            <span aria-hidden="true" {...stylex.props(s.strip)}>
              {calls.map((call, i) => (
                <span key={i} {...stylex.props(s.stripPart, s.fill(barColor(call, states[i].phase)), s.wide(\`\${(states[i].seconds / total) * 100}%\`))} />
              ))}
            </span>
          )}
          <span {...stylex.props(s.num, s.quiet)}>{secs(span)}</span>
        </Tap>
        {isOpen && (
          <div {...stylex.props(s.calls)}>
            {calls.map((call, i) => {
              const {phase, seconds} = states[i];
              const callId = \`\${id}:\${i}\`;
              const isCallOpen = openCall === callId;
              return (
                <div key={callId} id={\`call-\${id}-\${i}\`}>
                  <Tap xstyle={[s.call, isCallOpen && s.callOn]} aria-expanded={isCallOpen} onClick={() => onOpenCall(isCallOpen ? null : callId)}>
                    <PhaseGlyph phase={phase} />
                    <span {...stylex.props(s.desk, s.quiet)}>{KINDS[call.kind].label}</span>
                    <span {...stylex.props(s.mono, s.truncate, phase === 'waiting' && s.quiet)}>{call.target}</span>
                    <span aria-hidden="true" {...stylex.props(s.track)}>
                      {seconds > 0 && <span {...stylex.props(s.trackBar, phase === 'running' && s.live, s.fill(barColor(call, phase)), s.span(\`\${(call.start / scale) * 100}%\`, \`\${(seconds / scale) * 100}%\`))} />}
                    </span>
                    <span {...stylex.props(s.num, phase === 'failed' ? s.bad : s.quiet)}>{seconds > 0 ? secs(seconds) : ''}</span>
                  </Tap>
                  {isCallOpen && (
                    <div {...stylex.props(s.detail)}>
                      <div>
                        <div {...stylex.props(s.detailHead)}>
                          Arguments for {call.tool}
                          <CopyButton text={JSON.stringify(call.args, null, 2)} label="Copy arguments" />
                        </div>
                        <Args args={call.args} />
                      </div>
                      <div>
                        <div {...stylex.props(s.detailHead)}>
                          {phase === 'failed' ? 'Error output' : 'Output'}
                          {(phase === 'done' || phase === 'failed') && <CopyButton text={call.output} label="Copy output" />}
                        </div>
                        <Output call={call} phase={phase} seconds={seconds} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Thought({took, text}: {took: string; text: string}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <Tap xstyle={s.think} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        Thought for {took}
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <Icon icon={ChevronRightIcon} size="xsm" color="inherit" />
        </span>
      </Tap>
      {isOpen && <p {...stylex.props(s.thought)}>{text}</p>}
    </div>
  );
}

/** Reveals a fresh reply word by word; the full text is there for readers of the log. */
function Reply({text, isFresh}: {text: string; isFresh?: boolean}) {
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const words = text.split(' ');
  const [shown, setShown] = useState(isFresh ? 0 : words.length);
  const isStreaming = !isCalm && shown < words.length;
  useEffect(() => {
    if (!isStreaming) {
      return undefined;
    }
    const timer = setTimeout(() => setShown(shown + 1), 38);
    return () => clearTimeout(timer);
  }, [isStreaming, shown]);
  return (
    <p {...stylex.props(s.prose)}>
      {isStreaming ? words.slice(0, shown).join(' ') : text}
      {isStreaming && <span aria-hidden="true" style={{opacity: 0}}>{\` \${words.slice(shown).join(' ')}\`}</span>}
    </p>
  );
}

function ContextMeter({isCompacted, onCompact}: {isCompacted: boolean; onCompact: () => void}) {
  const parts = CONTEXT.map(part => ({...part, now: isCompacted ? part.compacted : part.tokens}));
  const used = parts.reduce((sum, part) => sum + part.now, 0);
  const share = used / WINDOW;
  const around = 2 * Math.PI * 7;
  return (
    <Popover
      label="Context window"
      width={300}
      padding={0}
      alignment="end"
      content={
        <div {...stylex.props(s.meterCard)}>
          <div>
            <div {...stylex.props(s.strong)}>{Math.round(share * 100)}% of the context window</div>
            <div {...stylex.props(s.small)}>
              {used.toLocaleString('en-US')} of {WINDOW.toLocaleString('en-US')} tokens
            </div>
          </div>
          <div aria-hidden="true" {...stylex.props(s.stack)}>
            {parts.map(part => (
              <span key={part.id} {...stylex.props(s.stackPart, s.fill(part.color), s.wide(\`\${(part.now / WINDOW) * 100}%\`))} />
            ))}
          </div>
          <div {...stylex.props(s.legend)}>
            {parts.map(part => (
              <div key={part.id} style={{display: 'contents'}}>
                <span {...stylex.props(s.swatch, s.fill(part.color))} />
                <span>{part.label}</span>
                <span {...stylex.props(s.num, s.quiet)}>{kilo(part.now)}</span>
              </div>
            ))}
          </div>
          <Button label={isCompacted ? 'Compacted' : 'Compact messages and tool results'} size="sm" variant="secondary" isDisabled={isCompacted} onClick={onCompact} />
        </div>
      }>
      {trigger => (
        <Tap {...trigger} xstyle={s.meter} aria-label={\`Context window \${Math.round(share * 100)}% full\`}>
          <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
            <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" style={{stroke: 'var(--color-border-emphasized)'}} />
            <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" strokeDasharray={\`\${share * around} \${around}\`} transform="rotate(-90 9 9)" style={{stroke: 'var(--color-accent)'}} />
          </svg>
          {Math.round(share * 100)}%
        </Tap>
      )}
    </Popover>
  );
}

interface TraceEntry {
  id: string;
  run: number;
  call: Call;
  phase: Phase;
  seconds: number;
}

function TracePanel({entries, onOpen}: {entries: TraceEntry[]; onOpen: (id: string) => void}) {
  const [order, setOrder] = useState('time');
  const [kinds, setKinds] = useState<Kind[]>([]);
  const total = entries.reduce((sum, entry) => sum + entry.seconds, 0);
  const longest = Math.max(...entries.map(entry => entry.seconds), 1);
  const visible = entries.filter(entry => kinds.length === 0 || kinds.includes(entry.call.kind));
  const sorted = order === 'slow' ? [...visible].sort((a, b) => b.seconds - a.seconds) : visible;
  return (
    <div {...stylex.props(s.panel)}>
      <div>
        <div {...stylex.props(s.totals)}>
          <span {...stylex.props(s.total)}>{secs(total)}</span>
          <span {...stylex.props(s.quiet)}>
            across {entries.length} {entries.length === 1 ? 'call' : 'calls'}
          </span>
        </div>
      </div>
      <div {...stylex.props(s.filters)} role="group" aria-label="Filter by tool">
        {(Object.keys(KINDS) as Kind[]).map(kind => {
          const isOn = kinds.includes(kind);
          return (
            <Tap key={kind} xstyle={[s.filter, isOn && s.filterOn]} aria-pressed={isOn} onClick={() => setKinds(isOn ? kinds.filter(k => k !== kind) : [...kinds, kind])}>
              <span {...stylex.props(s.swatch, s.fill(KINDS[kind].color))} />
              {KINDS[kind].label}
              <span {...stylex.props(s.quiet)}>{entries.filter(entry => entry.call.kind === kind).length}</span>
            </Tap>
          );
        })}
      </div>
      <div style={{paddingInline: 8}}>
        <SegmentedControl label="Order" size="sm" layout="fill" value={order} onChange={setOrder}>
          <SegmentedControlItem value="time" label="In order" />
          <SegmentedControlItem value="slow" label="Slowest" />
        </SegmentedControl>
      </div>
      <div>
        {sorted.length === 0 && <p {...stylex.props(s.empty)}>No calls of this kind yet.</p>}
        {sorted.map((entry, i) => (
          <div key={entry.id}>
            {order === 'time' && entry.run !== sorted[i - 1]?.run && <div {...stylex.props(s.runLabel)}>Run {entry.run}</div>}
            <Tap xstyle={s.traceRow} onClick={() => onOpen(entry.id)}>
              <span {...stylex.props(s.traceTop)}>
                <span {...stylex.props(s.grow, s.truncate, s.mono)}>{entry.call.target}</span>
                <span {...stylex.props(s.num, s.small, entry.phase === 'failed' && s.bad)}>{entry.phase === 'waiting' ? 'Waiting' : entry.phase === 'stopped' ? 'Stopped' : secs(entry.seconds)}</span>
              </span>
              <span {...stylex.props(s.traceTrack)}>
                <span {...stylex.props(s.traceBar, s.fill(barColor(entry.call, entry.phase)), s.wide(\`\${(entry.seconds / longest) * 100}%\`))} />
              </span>
            </Tap>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function AiChatToolStream() {
  const isWide = useMediaQuery('(min-width: 1160px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [items, setItems] = useState<Item[]>(OPENING);
  const [active, setActive] = useState<{run: string; script: string; elapsed: number} | null>({run: 'r2', script: 'fix', elapsed: 11.8});
  const [stopped, setStopped] = useState<Record<string, number>>({});
  const [shut, setShut] = useState<string[]>(['r1']);
  const [openCall, setOpenCall] = useState<string | null>('r2:2');
  const [queue, setQueue] = useState(QUEUE);
  const [isPaused, setIsPaused] = useState(false);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState(['deploy.yml', '.nvmrc']);
  const [model, setModel] = useState('steady');
  const [isCompacted, setIsCompacted] = useState(false);
  const [isTraceOpen, setIsTraceOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const isFollowing = useRef(true);
  const nextId = useRef(10);

  // One tick for every live thing on the page.
  const isRunning = active !== null;
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const timer = setInterval(() => setActive(now => now && {...now, elapsed: now.elapsed + 0.1}), 100);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (active && active.elapsed >= lengthOf(SCRIPTS[active.script].calls)) {
      const {script, run} = active;
      setActive(null);
      setItems(now => [...now, {id: \`\${run}-reply\`, kind: 'say', text: SCRIPTS[script].reply, isFresh: true}]);
    }
  }, [active]);

  const start = useCallback((text: string) => {
    const n = nextId.current++;
    const script = scriptFor(text);
    const run = \`r\${n}\`;
    isFollowing.current = true;
    setItems(now => [...now, {id: \`y\${n}\`, kind: 'you', text}, {id: run, kind: 'run', script}]);
    setActive({run, script, elapsed: 0});
  }, []);

  // The next follow-up goes out once the current run has answered.
  const next = queue[0];
  useEffect(() => {
    if (isRunning || isPaused || !next) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setQueue(now => now.slice(1));
      start(next.text);
    }, 2600);
    return () => clearTimeout(timer);
  }, [isRunning, isPaused, next, start]);

  useEffect(() => {
    if (log.current && isFollowing.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [items, active, queue]);

  useEffect(() => {
    if (target) {
      document.getElementById(\`call-\${target.replace(':', '-')}\`)?.scrollIntoView({block: 'center'});
      setTarget(null);
    }
  }, [target]);

  const stop = () => {
    if (active) {
      setStopped({...stopped, [active.run]: active.elapsed});
      setActive(null);
      setIsPaused(queue.length > 0);
      setItems([...items, {id: \`\${active.run}-stop\`, kind: 'say', text: 'Stopped. Edits that finished are kept, and nothing was pushed.'}]);
    }
  };

  const send = () => {
    const text = draft.trim();
    if (!text) {
      return;
    }
    setDraft('');
    if (isRunning || (next && !isPaused)) {
      setQueue([...queue, {id: \`q\${nextId.current++}\`, text}]);
    } else {
      start(text);
      setIsPaused(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  const elapsedOf = (run: string) => (active?.run === run ? active.elapsed : (stopped[run] ?? Infinity));
  const runs = items.filter((item): item is Extract<Item, {kind: 'run'}> => item.kind === 'run');
  const entries: TraceEntry[] = runs.flatMap((run, r) => SCRIPTS[run.script].calls.map((call, i) => ({id: \`\${run.id}:\${i}\`, run: r + 1, call, ...phaseOf(call, elapsedOf(run.id), run.id in stopped)})));

  const reveal = (id: string) => {
    isFollowing.current = false;
    setShut(shut.filter(run => run !== id.split(':')[0]));
    setOpenCall(id);
    setTarget(id);
    setIsTraceOpen(false);
  };

  const render = (item: Item): ReactNode => {
    switch (item.kind) {
      case 'you':
        return item.text;
      case 'say':
        return <Reply text={item.text} isFresh={item.isFresh} />;
      case 'think':
        return <Thought took={item.took} text={item.text} />;
      case 'run':
        return (
          <RunPile
            id={item.id}
            script={item.script}
            elapsed={elapsedOf(item.id)}
            isStopped={item.id in stopped}
            isOpen={!shut.includes(item.id)}
            onToggle={() => setShut(shut.includes(item.id) ? shut.filter(id => id !== item.id) : [...shut, item.id])}
            openCall={openCall}
            onOpenCall={id => {
              isFollowing.current = false;
              setOpenCall(id);
            }}
          />
        );
    }
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <RelayMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1} xstyle={s.grow}>
                checkout-service deploy failure
              </Heading>
              <ContextMeter isCompacted={isCompacted} onCompact={() => setIsCompacted(true)} />
              {!isWide && <IconButton label="Tool calls" tooltip="Tool calls" variant="ghost" icon={<Icon icon={GanttChartIcon} size="sm" color="inherit" />} onClick={() => setIsTraceOpen(true)} />}
              {!isPhone && (
                <Selector
                  label="Model"
                  isLabelHidden
                  size="sm"
                  variant="ghost"
                  value={model}
                  onChange={setModel}
                  options={[
                    {value: 'steady', label: 'Relay Steady', description: 'Checks its work before moving on'},
                    {value: 'swift', label: 'Relay Swift', description: 'Fewer checks, faster turns'},
                  ]}
                />
              )}
            </div>
          </LayoutHeader>
        }
        end={
          isWide ? (
            <LayoutPanel width={328} padding={0} hasDivider isScrollable={false} label="Tool calls">
              <TracePanel entries={entries} onOpen={reveal} />
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.column)}>
              <div
                ref={log}
                {...stylex.props(s.log)}
                onScroll={event => {
                  const el = event.currentTarget;
                  isFollowing.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
                }}>
                <div {...stylex.props(s.lane)}>
                  {items.map(item => (
                    <div key={item.id} {...stylex.props(s.item, item.kind === 'you' && s.you)}>
                      {render(item)}
                    </div>
                  ))}
                </div>
              </div>
              <div {...stylex.props(s.foot)}>
                <div {...stylex.props(s.footLane)}>
                  {queue.length > 0 && (
                    <div role="group" aria-label="Queued messages" {...stylex.props(s.queue)}>
                      {queue.map((entry, i) => (
                        <div key={entry.id} {...stylex.props(s.queueRow)}>
                          <span {...stylex.props(s.queueNo)}>{i + 1}</span>
                          <span {...stylex.props(s.grow, s.truncate)}>{entry.text}</span>
                          {i === 0 && isPaused && <Button size="sm" variant="ghost" label="Resume" icon={<Icon icon={PlayIcon} size="xsm" color="inherit" />} onClick={() => setIsPaused(false)} />}
                          {i > 0 && <IconButton size="sm" variant="ghost" label="Send this first" tooltip="Send this first" icon={<Icon icon={ChevronsUpIcon} size="sm" color="inherit" />} onClick={() => setQueue([entry, ...queue.filter(other => other.id !== entry.id)])} />}
                          <IconButton size="sm" variant="ghost" label={\`Remove \${entry.text}\`} icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => setQueue(queue.filter(other => other.id !== entry.id))} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div {...stylex.props(s.box)}>
                    <textarea aria-label="Message Relay" placeholder={isRunning ? 'Queue a follow-up' : 'Ask Relay to do something'} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} {...stylex.props(s.field)} />
                    <div {...stylex.props(s.boxFoot)}>
                      {files.map(file => (
                        <span key={file} {...stylex.props(s.chip)}>
                          <Icon icon={FileCodeIcon} size="xsm" color="inherit" />
                          <span {...stylex.props(s.truncate)}>{file}</span>
                          <Tap xstyle={s.chipX} aria-label={\`Remove \${file}\`} onClick={() => setFiles(files.filter(other => other !== file))}>
                            <Icon icon={XIcon} size="xsm" color="inherit" />
                          </Tap>
                        </span>
                      ))}
                      <span {...stylex.props(s.grow)} />
                      {isRunning && <IconButton label="Stop" tooltip="Stop" variant="secondary" size={isPhone ? 'lg' : 'md'} icon={<Icon icon={SquareIcon} size="xsm" color="inherit" fill="currentColor" />} onClick={stop} />}
                      <IconButton label={isRunning ? 'Queue message' : 'Send'} variant="primary" size={isPhone ? 'lg' : 'md'} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} isDisabled={draft.trim() === ''} onClick={send} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
      {!isWide && (
        <Drawer isOpen={isTraceOpen} onOpenChange={setIsTraceOpen} label="Tool calls" width={360} padding={0}>
          <div {...stylex.props(s.drawer)}>
            <DrawerHeader xstyle={s.drawerHead} title="Tool calls" onOpenChange={setIsTraceOpen} />
            <TracePanel entries={entries} onOpen={reveal} />
          </div>
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};