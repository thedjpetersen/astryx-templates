var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * CLI Node Doctor: find out why a machine's agent node is unwell, and fix it.
 *
 * Frame: LayoutHeader (mark, machine picker, check again) | LayoutContent: the
 * verdict, the network route with its slow hop, then the checks grouped by
 * area | LayoutPanel end 440: the same run as the CLI printed it.
 *
 * Every repair runs in the terminal and changes what is on the left: the check
 * passes, the slow hop leaves the route, new pings drop, and the verdict is recounted.
 *
 * Responsive contract:
 * - >=1080px: checks and terminal side by side, each scrolling on its own.
 * - <1080px: one scrolling column, terminal last.
 * - <=600px: the route turns vertical, and repair commands sit above their
 *   buttons.
 *
 * Container policy: rows with hairlines. Only an open problem gets a surface.
 *
 * Color policy: the terminal reproduces stdout, so it stays dark in both
 * schemes with its own literal palette. Everything else uses tokens.
 *
 * Fixture policy: invented machines, fixed ping history. Timers only pace the
 * demo; no clocks, randomness, or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {CheckIcon, CopyIcon, LaptopIcon, RotateCwIcon, WrenchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Result = 'pass' | 'warn' | 'fail' | 'skip';
type Live = Result | 'running' | 'queued';

interface Fix {
  command: string;
  why: string;
  action: string;
  output: string;
  /** What the check says once the repair has run. */
  after: string;
}

interface Check {
  id: string;
  group: string;
  name: string;
  says: string;
  result: Result;
  ms: number;
  fix?: Fix;
}

interface Hop {
  to: string;
  detail: string;
  ms: number;
  /** The repair that takes this hop out of the route. */
  removedBy?: string;
}

interface NodeFixture {
  id: string;
  os: string;
  folder: string;
  checkedAt: string;
  usualMs: number;
  hops: Hop[];
  pings: number[];
  checks: Check[];
}

const VERSION = '1.2.3';

const NODES: NodeFixture[] = [
  {
    id: 'mac-studio',
    os: 'macOS 15.2',
    folder: '~/dev/atlas',
    checkedAt: '3:42 PM',
    usualMs: 92,
    hops: [
      {to: 'Office proxy', detail: 'fwdproxy:8080', ms: 378, removedBy: 'proxy'},
      {to: 'Relay gateway', detail: 'us-west', ms: 41},
      {to: 'Atlas agent', detail: 'session 3f1c', ms: 27},
    ],
    pings: [
      88, 91, 94, 86, 90, 97, 92, 89, 93, 88, 95, 90, 87, 96, 91, 94, 118, 240, 391, 438, 452, 429,
      447, 460, 441, 446,
    ],
    checks: [
      {id: 'auth', group: 'Connection', name: 'Signed in', says: 'dana@atlas.dev, good for 29 more days', result: 'pass', ms: 142},
      {id: 'gateway', group: 'Connection', name: 'Gateway answers', says: 'us-west replied in 41 ms', result: 'pass', ms: 188},
      {
        id: 'proxy',
        group: 'Connection',
        name: 'Proxy',
        says: 'Relay traffic goes through the office proxy and back',
        result: 'warn',
        ms: 512,
        fix: {
          command: 'relay config set no_proxy relay.atlas.dev',
          why: 'The proxy started inspecting this traffic at 3:21 PM. Relay already encrypts it, so it can go direct.',
          action: 'Skip the proxy',
          output: 'no_proxy now includes relay.atlas.dev',
          after: 'Relay traffic skips the proxy',
        },
      },
      {id: 'runtime', group: 'Machine', name: 'Node.js', says: 'Version 24.1, needs 22 or later', result: 'pass', ms: 36},
      {
        id: 'service',
        group: 'Machine',
        name: 'Background service',
        says: 'Stopped at 3:38 PM and did not come back',
        result: 'fail',
        ms: 74,
        fix: {
          command: 'relay service restart',
          why: 'It ran out of file handles during a large checkout. A restart also raises the limit to 65,536.',
          action: 'Restart it',
          output: 'relayd started, pid 48213',
          after: 'Running, pid 48213',
        },
      },
      {id: 'disk', group: 'Machine', name: 'Disk space', says: '212 GB free', result: 'pass', ms: 9},
      {id: 'git', group: 'Workspace', name: 'Git access', says: 'Can read and push to acme/atlas', result: 'pass', ms: 264},
      {
        id: 'skills',
        group: 'Workspace',
        name: 'Skills',
        says: '2 of 14 are out of date',
        result: 'warn',
        ms: 121,
        fix: {
          command: 'relay skills update',
          why: 'deploy-preview and pr-review have newer versions. Sessions that are already open keep the old ones.',
          action: 'Update both',
          output: 'updated deploy-preview, pr-review',
          after: 'All 14 are current',
        },
      },
      {id: 'browser', group: 'Workspace', name: 'Browser control', says: 'Not set up. You only need it for web tasks.', result: 'skip', ms: 4},
    ],
  },
  {
    id: 'build-linux-04',
    os: 'Ubuntu 24.04',
    folder: '/srv/atlas',
    checkedAt: '3:40 PM',
    usualMs: 34,
    hops: [
      {to: 'Relay gateway', detail: 'us-east', ms: 12},
      {to: 'Atlas agent', detail: 'session 9ab2', ms: 21},
    ],
    pings: [
      33, 35, 34, 32, 36, 34, 33, 38, 34, 35, 33, 32, 34, 37, 33, 34, 36, 33, 32, 35, 34, 33, 36, 34,
      32, 33,
    ],
    checks: [
      {id: 'auth', group: 'Connection', name: 'Signed in', says: 'Service account build-04', result: 'pass', ms: 58},
      {id: 'gateway', group: 'Connection', name: 'Gateway answers', says: 'us-east replied in 12 ms', result: 'pass', ms: 61},
      {id: 'proxy', group: 'Connection', name: 'Proxy', says: 'None, traffic goes direct', result: 'pass', ms: 8},
      {id: 'runtime', group: 'Machine', name: 'Node.js', says: 'Version 24.1, needs 22 or later', result: 'pass', ms: 22},
      {id: 'service', group: 'Machine', name: 'Background service', says: 'Running for 41 days', result: 'pass', ms: 31},
      {id: 'disk', group: 'Machine', name: 'Disk space', says: '1.4 TB free', result: 'pass', ms: 7},
      {id: 'git', group: 'Workspace', name: 'Git access', says: 'Can read acme/atlas', result: 'pass', ms: 90},
      {id: 'skills', group: 'Workspace', name: 'Skills', says: 'All 9 are current', result: 'pass', ms: 48},
      {id: 'browser', group: 'Workspace', name: 'Browser control', says: 'Headless Chrome is ready', result: 'pass', ms: 210},
    ],
  },
  {
    id: 'design-mbp',
    os: 'macOS 15.1',
    folder: '~/work/site',
    checkedAt: '9:12 AM',
    usualMs: 64,
    hops: [
      {to: 'Relay gateway', detail: 'us-west', ms: 38},
      {to: 'Site agent', detail: 'session 71de', ms: 29},
    ],
    pings: [
      61, 66, 63, 65, 62, 68, 64, 63, 67, 62, 65, 64, 70, 66, 63, 64, 61, 65, 67, 63, 66, 64, 62, 65,
      68, 67,
    ],
    checks: [
      {
        id: 'auth',
        group: 'Connection',
        name: 'Signed in',
        says: 'The sign-in expired this morning',
        result: 'fail',
        ms: 95,
        fix: {
          command: 'relay login --device',
          why: 'Sign-ins last 30 days. This opens your browser and picks up where the node left off.',
          action: 'Sign in again',
          output: 'signed in as priya@atlas.dev',
          after: 'priya@atlas.dev, good for 30 more days',
        },
      },
      {id: 'gateway', group: 'Connection', name: 'Gateway answers', says: 'us-west replied in 38 ms', result: 'pass', ms: 72},
      {id: 'proxy', group: 'Connection', name: 'Proxy', says: 'None, traffic goes direct', result: 'pass', ms: 8},
      {id: 'runtime', group: 'Machine', name: 'Node.js', says: 'Version 22.9, needs 22 or later', result: 'pass', ms: 40},
      {id: 'service', group: 'Machine', name: 'Background service', says: 'Running, waiting for a sign-in', result: 'pass', ms: 38},
      {id: 'disk', group: 'Machine', name: 'Disk space', says: '88 GB free', result: 'pass', ms: 10},
      {id: 'git', group: 'Workspace', name: 'Git access', says: 'Can read and push to acme/site', result: 'pass', ms: 231},
      {id: 'skills', group: 'Workspace', name: 'Skills', says: 'All 6 are current', result: 'pass', ms: 64},
      {id: 'browser', group: 'Workspace', name: 'Browser control', says: 'Chrome is connected', result: 'pass', ms: 118},
    ],
  },
];

const GROUPS = ['Connection', 'Machine', 'Workspace'];
const NODE_OPTIONS = NODES.map(node => ({value: node.id, label: node.id}));

interface LogLine {
  kind: 'cmd' | 'out' | 'gap' | Result;
  text: string;
  note?: string;
}

function checkLine(check: Check): LogLine {
  return {kind: check.result, text: check.name, note: check.says};
}

function summaryLine(checks: Check[]): LogLine {
  const failed = checks.filter(c => c.result === 'fail').length;
  const warned = checks.filter(c => c.result === 'warn').length;
  if (failed + warned === 0) return {kind: 'pass', text: 'Everything works'};
  return {kind: failed > 0 ? 'fail' : 'warn', text: \`\${failed} failed, \${warned} warned\`};
}

function firstLog(node: NodeFixture): LogLine[] {
  return [
    {kind: 'cmd', text: 'relay doctor'},
    {kind: 'out', text: \`relay \${VERSION} on \${node.id}, \${node.folder}\`},
    {kind: 'gap', text: ''},
    ...node.checks.map(checkLine),
    {kind: 'gap', text: ''},
    summaryLine(node.checks),
  ];
}

function withRepairs(node: NodeFixture, fixed: string[]): Check[] {
  return node.checks.map(check =>
    check.fix && fixed.includes(\`\${node.id}/\${check.id}\`)
      ? {...check, result: 'pass' as const, says: check.fix.after}
      : check,
  );
}

function plural(n: number, one: string, many: string): string {
  return \`\${n}\\u00a0\${n === 1 ? one : many}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0F6B5C, #7ADCC6)',
  '--color-text-accent': 'light-dark(#0F6B5C, #7ADCC6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04251F)',
  '--color-accent-muted': 'light-dark(rgba(15, 107, 92, 0.09), rgba(122, 220, 198, 0.14))',
  '--color-background-body': 'light-dark(#F6F8F7, #101413)',
  '--color-background-surface': 'light-dark(#FFFFFF, #181D1C)',
  '--color-text-secondary': 'light-dark(#53625E, #A1AEAA)',
  '--nd-good': 'light-dark(#177A4B, #63D297)',
  '--nd-warn': 'light-dark(#A96500, #F2B84B)',
  '--nd-warn-wash': 'light-dark(#FFF6E4, #2A2418)',
  '--nd-bad': 'light-dark(#C32638, #FF8490)',
  '--nd-bad-wash': 'light-dark(#FDEFF0, #2F1C1E)',
  '--nd-idle': 'light-dark(#B9C3C0, #46504D)',
} as CSSProperties;

/** Scheme-locked on purpose: this is a picture of someone's terminal. */
const TERM = {
  pass: '#63D297',
  warn: '#F2B84B',
  fail: '#FF8490',
  skip: '#7F8E8A',
  cmd: '#FFFFFF',
  out: '#A1AEAA',
  gap: '#A1AEAA',
} satisfies Record<LogLine['kind'], string>;

const STACKED = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 600px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const settle = stylex.keyframes({from: {opacity: 0, transform: 'scale(0.6)'}, to: {opacity: 1, transform: 'scale(1)'}});
const blink = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0}, '100%': {opacity: 1}});
const travel = stylex.keyframes({from: {insetInlineStart: '0%'}, to: {insetInlineStart: '100%'}});
const travelDown = stylex.keyframes({from: {top: '0%'}, to: {top: '100%'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  main: {
    maxWidth: 780,
    marginInline: 'auto',
    paddingBlock: {default: 40, [PHONE]: 24},
    paddingInline: {default: 40, [PHONE]: 16},
  },

  // ---- verdict ----
  verdict: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  verdictText: {flexGrow: 1, flexBasis: 320, minWidth: 0},
  verdictTitle: {
    fontSize: {default: 30, [PHONE]: 25},
    lineHeight: {default: '37px', [PHONE]: '31px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  verdictNote: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },

  // ---- route ----
  route: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    marginBlockStart: {default: 52, [PHONE]: 28},
  },
  stop: {
    display: 'flex',
    flexDirection: {default: 'column', [PHONE]: 'row'},
    alignItems: {default: 'flex-start', [PHONE]: 'center'},
    gap: {default: 10, [PHONE]: 14},
    flexShrink: 0,
    // The label may run past the dot, under the line that follows it.
    width: {default: 14, [PHONE]: 'auto'},
  },
  stopLast: {width: 'auto'},
  stopDot: {
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: '50%',
    borderWidth: 4,
    borderStyle: 'solid',
    borderColor: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-body)',
    flexShrink: 0,
  },
  stopHere: {backgroundColor: 'var(--color-text-primary)'},
  stopName: {display: 'block', fontSize: 14, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap'},
  stopDetail: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  leg: {
    position: 'relative',
    flexGrow: {default: 1, [PHONE]: 0},
    flexBasis: {default: 0, [PHONE]: 'auto'},
    minWidth: {default: 108, [PHONE]: 'auto'},
    height: {default: 14, [PHONE]: 44},
    marginInlineStart: {default: 4, [PHONE]: 6},
    marginInlineEnd: {default: 4, [PHONE]: 0},
    flexShrink: 0,
  },
  legSlow: {flexGrow: {default: 2.6, [PHONE]: 0}, height: {default: 14, [PHONE]: 76}},
  legLine: {
    position: 'absolute',
    insetInlineStart: 0,
    insetInlineEnd: {default: 0, [PHONE]: 'auto'},
    top: {default: 6, [PHONE]: 4},
    bottom: {default: 'auto', [PHONE]: 4},
    height: {default: 2, [PHONE]: 'auto'},
    width: {default: 'auto', [PHONE]: 2},
    borderRadius: 2,
    backgroundColor: 'var(--nd-idle)',
  },
  legLineSlow: {backgroundColor: 'var(--nd-warn)'},
  packet: {
    position: 'absolute',
    width: 8,
    height: 8,
    marginInlineStart: {default: -4, [PHONE]: -3},
    marginBlockStart: {default: -3, [PHONE]: -4},
    top: 0,
    insetInlineStart: 0,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent)',
    animationName: {default: travel, [PHONE]: travelDown, [REDUCED]: 'none'},
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
  },
  packetSlow: {backgroundColor: 'var(--nd-warn)'},
  packetPace: (seconds: string) => ({animationDuration: seconds}),
  legMs: {
    position: 'absolute',
    top: {default: -20, [PHONE]: '50%'},
    transform: {default: 'none', [PHONE]: 'translateY(-50%)'},
    insetInlineStart: {default: 0, [PHONE]: 21},
    insetInlineEnd: {default: 0, [PHONE]: 'auto'},
    textAlign: 'center',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  legMsSlow: {color: 'var(--nd-warn)'},

  // ---- pings ----
  pings: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 24,
    marginBlockStart: 32,
    paddingBlockEnd: 32,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  pingChart: {flexGrow: 1, minWidth: 0, height: 56, display: 'block', overflow: 'visible'},
  pingNow: {flexShrink: 0, textAlign: 'end'},
  pingValue: {display: 'block', fontSize: 24, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  pingValueSlow: {color: 'var(--nd-warn)'},
  pingUsual: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- checks ----
  group: {marginBlockStart: 28},
  groupName: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 4},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'start',
    paddingBlock: 11,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: {default: 'var(--color-border)', ':last-child': 'transparent'},
  },
  rowOpen: {
    marginInline: {default: -16, [PHONE]: -8},
    paddingInline: {default: 16, [PHONE]: 8},
    paddingBlock: 16,
    marginBlock: 6,
    borderBottomColor: 'transparent',
    borderRadius: 'var(--radius-element)',
  },
  rowFail: {backgroundColor: 'var(--nd-bad-wash)'},
  rowWarn: {backgroundColor: 'var(--nd-warn-wash)'},
  rowText: {
    display: 'grid',
    gridTemplateColumns: {default: '180px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 16,
    fontSize: 14,
    lineHeight: '20px',
  },
  rowName: {fontWeight: 600},
  rowSays: {color: 'var(--color-text-secondary)'},
  rowSaysOpen: {color: 'var(--color-text-primary)'},
  rowTime: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  dimmed: {opacity: 0.5},
  glyph: {display: 'block', width: 20, height: 20},
  glyphIn: {
    animationName: {default: settle, [REDUCED]: 'none'},
    animationDuration: '0.22s',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1.3)',
  },
  spinner: {
    transformOrigin: 'center',
    transformBox: 'fill-box',
    animationName: {default: spin, [REDUCED]: 'none'},
    animationDuration: '0.8s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  repair: {gridColumn: {default: '2 / -1', [PHONE]: '1 / -1'}, marginBlockStart: 8},
  repairWhy: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  repairBar: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'center', [PHONE]: 'stretch'},
    gap: 8,
    marginBlockStart: 12,
  },
  command: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    minWidth: 0,
    minHeight: 32,
    paddingInlineStart: 12,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-background-surface)',
  },
  commandText: {
    flexGrow: 1,
    minWidth: 0,
    paddingBlock: 6,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    overflowWrap: 'anywhere',
  },

  // ---- terminal ----
  terminal: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: {default: '100%', [STACKED]: 'auto'},
    boxSizing: 'border-box',
    colorScheme: 'dark',
    backgroundColor: '#0B1211',
    color: '#DDE6E3',
    paddingBlock: 20,
    paddingInline: {default: 24, [PHONE]: 16},
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '21px',
  },
  termHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockEnd: 14,
    color: '#A1AEAA',
  },
  termCopy: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    minHeight: 28,
    paddingInline: 10,
    marginInlineEnd: -10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.08)'},
    color: '#DDE6E3',
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #7ADCC6'},
  },
  termLine: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', overflowWrap: 'anywhere'},
  termGap: {height: 12},
  termName: {color: '#DDE6E3'},
  termNote: {color: '#8D9B97'},
  termCmd: {color: '#FFFFFF', fontWeight: 600},
  termInk: (color: string) => ({color}),
  caret: {
    width: 8,
    height: 16,
    marginBlockStart: 8,
    backgroundColor: '#DDE6E3',
    animationName: {default: blink, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationTimingFunction: 'steps(1, end)',
    animationIterationCount: 'infinite',
  },
});

// ============= PIECES =============

function RelayMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M5 15h4.200l2.300-6.500 4.200 11 2.500-6.500H23"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.200"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const GLYPH_WORDS: Record<Live, string> = {
  pass: 'Passed',
  warn: 'Warning',
  fail: 'Failed',
  skip: 'Skipped',
  running: 'Checking',
  queued: 'Not checked yet',
};

function CheckGlyph({state}: {state: Live}) {
  const label = GLYPH_WORDS[state];
  if (state === 'running') {
    return (
      <svg viewBox="0 0 20 20" role="img" aria-label={label} {...stylex.props(s.glyph)}>
        <circle cx="10" cy="10" r="7" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="2" />
        <path d="M10 3a7 7 0 0 1 7 7" fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="round" />
        <g {...stylex.props(s.spinner)}>
          <circle cx="10" cy="10" r="8" fill="none" />
          <path d="M10 17a7 7 0 0 1-7-7" fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (state === 'queued' || state === 'skip') {
    return (
      <svg viewBox="0 0 20 20" role="img" aria-label={label} {...stylex.props(s.glyph)}>
        <circle cx="10" cy="10" r="7" fill="none" stroke="var(--nd-idle)" strokeWidth="2" strokeDasharray={state === 'queued' ? '2.200 2.200' : undefined} />
        {state === 'skip' && <path d="M7 10h6" stroke="var(--color-text-secondary)" strokeWidth="2" strokeLinecap="round" />}
      </svg>
    );
  }
  const ink = state === 'pass' ? 'var(--nd-good)' : state === 'warn' ? 'var(--nd-warn)' : 'var(--nd-bad)';
  return (
    <svg viewBox="0 0 20 20" role="img" aria-label={label} {...stylex.props(s.glyph, s.glyphIn)}>
      {state === 'warn' ? (
        <path d="M10 2.300 18.200 16.600a1 1 0 0 1-.9 1.500H2.700a1 1 0 0 1-.9-1.500z" fill={ink} />
      ) : (
        <circle cx="10" cy="10" r="8" fill={ink} />
      )}
      {state === 'pass' && (
        <path d="m6.500 10.300 2.400 2.400 4.700-5" fill="none" stroke="var(--color-background-body)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {state === 'warn' && (
        <path d="M10 7.600v4M10 14.600v.1" stroke="var(--color-background-body)" strokeWidth="1.900" strokeLinecap="round" />
      )}
      {state === 'fail' && (
        <path d="m7.200 7.200 5.600 5.600m0-5.600-5.600 5.600" stroke="var(--color-background-body)" strokeWidth="1.900" strokeLinecap="round" />
      )}
    </svg>
  );
}

function Route({node, fixed}: {node: NodeFixture; fixed: string[]}) {
  const hops = node.hops.filter(hop => !hop.removedBy || !fixed.includes(\`\${node.id}/\${hop.removedBy}\`));
  const stops = [{to: node.id, detail: node.os}, ...hops];
  return (
    <div {...stylex.props(s.route)} role="img" aria-label={\`Route: \${stops.map(stop => stop.to).join(', then ')}\`}>
      {stops.map((stop, i) => {
        const hop = hops[i];
        const ms = hop?.ms ?? 0;
        const isSlow = ms > 150;
        const pace = \`\${(0.9 + ms / 110).toFixed(1)}s\`;
        return (
          <span key={stop.to} style={{display: 'contents'}}>
            <span {...stylex.props(s.stop, !hop && s.stopLast)}>
              <span {...stylex.props(s.stopDot, i === 0 && s.stopHere)} />
              <span>
                <span {...stylex.props(s.stopName)}>{stop.to}</span>
                <span {...stylex.props(s.stopDetail)}>{stop.detail}</span>
              </span>
            </span>
            {hop && (
              <span {...stylex.props(s.leg, isSlow && s.legSlow)}>
                <span {...stylex.props(s.legLine, isSlow && s.legLineSlow)}>
                  <span {...stylex.props(s.packet, isSlow && s.packetSlow, s.packetPace(pace))} />
                </span>
                <span {...stylex.props(s.legMs, isSlow && s.legMsSlow)}>{ms} ms</span>
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

function Pings({values, usual}: {values: number[]; usual: number}) {
  const now = values[values.length - 1];
  const top = Math.max(usual * 1.6, ...values);
  const isSlow = now > usual * 1.8;
  const usualY = 56 - (usual / top) * 56;
  return (
    <div {...stylex.props(s.pings)}>
      <svg
        viewBox={\`0 0 \${values.length * 10} 56\`}
        preserveAspectRatio="none"
        role="img"
        aria-label={\`Last \${values.length} pings. Now \${now} ms, usually \${usual} ms.\`}
        {...stylex.props(s.pingChart)}>
        {values.map((ms, i) => {
          const height = Math.max(3, (ms / top) * 56);
          return (
            <rect
              key={i}
              x={i * 10 + 1.5}
              y={56 - height}
              width={7}
              height={height}
              rx={1}
              fill={ms > usual * 1.8 ? 'var(--nd-warn)' : 'var(--color-accent)'}
              opacity={i === values.length - 1 ? 1 : 0.55}
            />
          );
        })}
        <line x1={0} x2={values.length * 10} y1={usualY} y2={usualY} stroke="var(--color-text-secondary)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      </svg>
      <div {...stylex.props(s.pingNow)}>
        <span {...stylex.props(s.pingValue, isSlow && s.pingValueSlow)}>{now} ms</span>
        <span {...stylex.props(s.pingUsual)}>usually {usual} ms</span>
      </div>
    </div>
  );
}

function CopyCommand({text}: {text: string}) {
  const {copy, isCopied} = useCopied();
  return (
    <IconButton
      label={isCopied ? 'Copied' : 'Copy command'}
      variant="ghost"
      icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
      onClick={() => copy(text)}
    />
  );
}

function useCopied() {
  const {copy} = useClipboard();
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = window.setTimeout(() => setIsCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [isCopied]);
  return {
    isCopied,
    copy: (text: string) => {
      void copy(text);
      setIsCopied(true);
    },
  };
}

interface CheckRowProps {
  check: Check;
  state: Live;
  isBusy: boolean;
  isFixing: boolean;
  onFix: () => void;
}

function CheckRow({check, state, isBusy, isFixing, onFix}: CheckRowProps) {
  const needsFix = check.fix !== undefined && (state === 'warn' || state === 'fail' || isFixing);
  return (
    <li {...stylex.props(s.row, needsFix && s.rowOpen, needsFix && (check.result === 'fail' ? s.rowFail : s.rowWarn))}>
      <CheckGlyph key={state} state={state} />
      <span {...stylex.props(s.rowText, state === 'queued' && s.dimmed)}>
        <span {...stylex.props(s.rowName)}>{check.name}</span>
        <span {...stylex.props(s.rowSays, needsFix && s.rowSaysOpen)}>
          {state === 'queued' ? 'Waiting' : state === 'running' && !isFixing ? 'Checking' : check.says}
        </span>
      </span>
      <span {...stylex.props(s.rowTime)}>{state === 'queued' || state === 'running' ? '' : \`\${check.ms} ms\`}</span>
      {needsFix && check.fix && (
        <div {...stylex.props(s.repair)}>
          <p {...stylex.props(s.repairWhy)}>{check.fix.why}</p>
          <div {...stylex.props(s.repairBar)}>
            <div {...stylex.props(s.command)}>
              <code {...stylex.props(s.commandText)}>{check.fix.command}</code>
              <CopyCommand text={check.fix.command} />
            </div>
            <Button label={check.fix.action} variant="secondary" isLoading={isFixing} isDisabled={isBusy && !isFixing} onClick={onFix} />
          </div>
        </div>
      )}
    </li>
  );
}

const TERM_SIGN: Record<LogLine['kind'], string> = {
  pass: '✓',
  warn: '!',
  fail: '✗',
  skip: '-',
  cmd: '$',
  out: '',
  gap: '',
};

function Terminal({node, log}: {node: NodeFixture; log: LogLine[]}) {
  const {copy, isCopied} = useCopied();
  const endRef = useRef<HTMLDivElement>(null);
  const firstCount = useRef(log.length);
  useEffect(() => {
    if (log.length === firstCount.current) return;
    const panel = endRef.current?.closest('[data-terminal]')?.parentElement;
    if (panel && panel.scrollHeight > panel.clientHeight && getComputedStyle(panel).overflowY === 'auto') {
      panel.scrollTop = panel.scrollHeight;
    }
  }, [log.length]);
  const plain = log.map(line => \`\${TERM_SIGN[line.kind]} \${line.text}\${line.note ? \`: \${line.note}\` : ''}\`.trim()).join('\\n');
  return (
    <div data-terminal {...stylex.props(s.terminal)} role="log" aria-label={\`Terminal on \${node.id}\`}>
      <div {...stylex.props(s.termHead)}>
        <span>{node.id}</span>
        <button type="button" {...stylex.props(s.termCopy)} onClick={() => copy(plain)}>
          <Icon icon={isCopied ? CheckIcon : CopyIcon} size="xsm" color="inherit" />
          {isCopied ? 'Copied' : 'Copy report'}
        </button>
      </div>
      {log.map((line, i) =>
        line.kind === 'gap' ? (
          <div key={i} {...stylex.props(s.termGap)} />
        ) : (
          <div key={i} {...stylex.props(s.termLine)}>
            <span {...stylex.props(s.termInk(TERM[line.kind]))}>{TERM_SIGN[line.kind]}</span>
            {line.note ? (
              <span>
                <span {...stylex.props(s.termName)}>{line.text}</span>{' '}
                <span {...stylex.props(s.termNote)}>{line.note}</span>
              </span>
            ) : (
              <span {...stylex.props(line.kind === 'cmd' ? s.termCmd : s.termInk(TERM[line.kind]))}>{line.text}</span>
            )}
          </div>
        ),
      )}
      <div ref={endRef} {...stylex.props(s.caret)} />
    </div>
  );
}

// ============= PAGE =============

const AFTER_REPAIR_PINGS = [131, 84, 71, 69, 70, 68];

export default function CliNodeDoctor() {
  const isStacked = useMediaQuery(STACKED.replace('@media ', ''));
  const [nodeId, setNodeId] = useState('mac-studio');
  const [fixed, setFixed] = useState<string[]>([]);
  /** Index of the check being run, or null when the run is over. */
  const [step, setStep] = useState<number | null>(null);
  /** Repairs waiting to run; the first one is running. */
  const [repairs, setRepairs] = useState<string[]>([]);
  const [log, setLog] = useState<LogLine[]>(() => firstLog(NODES[0]));

  const node = NODES.find(n => n.id === nodeId)!;
  const checks = withRepairs(node, fixed);
  const isRunning = step !== null;
  const fixingId = repairs[0];
  const isBusy = isRunning || fixingId !== undefined;

  useEffect(() => {
    if (step === null) return undefined;
    const timer = window.setTimeout(() => {
      const check = checks[step];
      const isLast = step === checks.length - 1;
      setLog(lines => [
        ...lines,
        checkLine(check),
        ...(isLast ? [{kind: 'gap', text: ''} as LogLine, summaryLine(checks)] : []),
      ]);
      setStep(isLast ? null : step + 1);
    }, 180 + Math.min(420, checks[step].ms));
    return () => window.clearTimeout(timer);
    // \`checks\` only changes when a repair lands, and repairs wait for the run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (fixingId === undefined) return undefined;
    const fix = node.checks.find(c => c.id === fixingId)!.fix!;
    const name = node.checks.find(c => c.id === fixingId)!.name;
    setLog(lines => [...lines, {kind: 'gap', text: ''}, {kind: 'cmd', text: fix.command}]);
    const timer = window.setTimeout(() => {
      setLog(lines => [...lines, {kind: 'out', text: fix.output}, {kind: 'pass', text: name, note: fix.after}]);
      setFixed(keys => [...keys, \`\${node.id}/\${fixingId}\`]);
      setRepairs(queue => queue.slice(1));
    }, 1300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixingId]);

  const pickNode = (id: string) => {
    setNodeId(id);
    setStep(null);
    setRepairs([]);
    const next = NODES.find(n => n.id === id)!;
    setLog(firstLog({...next, checks: withRepairs(next, fixed)}));
  };

  const runAgain = () => {
    setLog(lines => [...lines, {kind: 'gap', text: ''}, {kind: 'cmd', text: 'relay doctor'}]);
    setStep(0);
  };

  const failed = checks.filter(c => c.result === 'fail').length;
  const warned = checks.filter(c => c.result === 'warn').length;
  const fixable = checks.filter(c => c.fix && c.result !== 'pass');
  const isFast = fixed.includes(\`\${node.id}/proxy\`);
  const pings = isFast ? [...node.pings.slice(AFTER_REPAIR_PINGS.length), ...AFTER_REPAIR_PINGS] : node.pings;

  let title = \`\${node.id} is healthy\`;
  if (isRunning) title = \`Checking \${node.id}\`;
  else if (failed > 0 && warned > 0) title = \`\${node.id} has \${plural(failed, 'problem', 'problems')} and \${plural(warned, 'warning', 'warnings')}\`;
  else if (failed > 0) title = \`\${node.id} has \${plural(failed, 'problem', 'problems')}\`;
  else if (warned > 0) title = \`\${node.id} works, with \${plural(warned, 'warning', 'warnings')}\`;

  let note = \`All \${checks.length} checks were run at \${node.checkedAt}.\`;
  if (isRunning) note = \`Check \${step + 1} of \${checks.length}: \${checks[step].name}\`;
  else if (failed > 0) note = 'Agents cannot start new work here until it is fixed.';
  else if (warned > 0) note = 'Agents can work here, but not at their best.';

  const terminal = <Terminal key={node.id} node={node} log={log} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <RelayMark />
                <Heading level={1} xstyle={s.brandName}>
                  Doctor
                </Heading>
              </div>
              <Selector
                label="Machine"
                isLabelHidden
                variant="ghost"
                options={NODE_OPTIONS}
                value={nodeId}
                onChange={pickNode}
                startIcon={LaptopIcon}
              />
              <Button
                label="Check again"
                variant="secondary"
                icon={<Icon icon={RotateCwIcon} size="sm" />}
                isIconOnly={isStacked}
                isDisabled={isBusy}
                onClick={runAgain}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Checks">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.verdict)}>
                <div {...stylex.props(s.verdictText)} aria-live="polite">
                  <Heading level={2} xstyle={s.verdictTitle}>
                    {title}
                  </Heading>
                  <p {...stylex.props(s.verdictNote)}>{note}</p>
                </div>
                {fixable.length > 1 && (
                  <Button
                    label={\`Fix all \${fixable.length}\`}
                    variant="primary"
                    size="lg"
                    icon={<Icon icon={WrenchIcon} size="sm" />}
                    isDisabled={isBusy}
                    onClick={() => setRepairs(fixable.map(c => c.id))}
                  />
                )}
              </div>

              <Route node={node} fixed={fixed} />
              <Pings values={pings} usual={node.usualMs} />

              {GROUPS.map(group => (
                <section key={group} {...stylex.props(s.group)}>
                  <Heading level={3} xstyle={s.groupName}>
                    {group}
                  </Heading>
                  <ul {...stylex.props(s.rows)}>
                    {checks.map((check, i) => {
                      if (check.group !== group) return null;
                      const isFixing = fixingId === check.id;
                      let state: Live = check.result;
                      if (isFixing || step === i) state = 'running';
                      else if (step !== null && i > step) state = 'queued';
                      return (
                        <CheckRow
                          key={check.id}
                          check={check}
                          state={state}
                          isBusy={isBusy}
                          isFixing={isFixing}
                          onFix={() => setRepairs([check.id])}
                        />
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
            {isStacked && terminal}
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel width={440} padding={0} label="Terminal" style={{backgroundColor: '#0B1211'}}>
              {terminal}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};