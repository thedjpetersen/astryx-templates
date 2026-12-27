var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dev Tool Landing — the home page for Quarry, a build tool that rebuilds only
 * what an edit touched and takes the rest from a shared cache.
 *
 * Frame: LayoutHeader (mark, links, source) | LayoutContent, one scrolling
 * page: headline, the pit and its terminal, a build-time band, the shared
 * cache grid, set-up files, three install steps, footer.
 *
 * The hero is a stone pit seen from above. Each block is one package: base
 * libraries sit low in front, apps sit high at the back. Edit a block and
 * everything that depends on it is cut again, in yellow. The terminal beside
 * it is the same machine: it accepts typed commands and moves the blocks.
 *
 * Responsive contract:
 * - >=960px: terminal left, pit right, headline on one line.
 * - 641-959px: columns stack, pit first.
 * - <=640px: the pit scales to the width, the cache grid shows five commits
 *   instead of nine, code wraps, links move to a menu.
 *
 * Container policy: the terminal and code are dark in both schemes because
 * that is what they are. Nothing else is boxed.
 *
 * Fixture policy: a fixed graph of 30 packages with fixed build times. Runs
 * are staged with timers after a press. No clocks or randomness.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {CheckIcon, CopyIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Pack {
  name: string;
  /** Milliseconds to build from nothing. */
  ms: number;
  needs: string[];
}

/** Back row to front row: apps, features, shared parts, core, base. */
const PIT: Pack[][] = [
  [
    {name: 'web', ms: 2900, needs: ['checkout', 'search', 'inbox', 'auth']},
    {name: 'admin', ms: 2300, needs: ['billing', 'tables', 'auth']},
    {name: 'mobile', ms: 3100, needs: ['inbox', 'search', 'auth']},
    {name: 'docs', ms: 1700, needs: ['editor', 'layout']},
    {name: 'cli', ms: 900, needs: ['config', 'http', 'log']},
    {name: 'api', ms: 2600, needs: ['auth', 'billing', 'db']},
  ],
  [
    {name: 'checkout', ms: 1500, needs: ['forms', 'session', 'state']},
    {name: 'search', ms: 1400, needs: ['tables', 'state']},
    {name: 'inbox', ms: 1300, needs: ['layout', 'session']},
    {name: 'billing', ms: 1600, needs: ['forms', 'charts']},
    {name: 'editor', ms: 2200, needs: ['forms', 'i18n']},
    {name: 'auth', ms: 1100, needs: ['session', 'crypto']},
  ],
  [
    {name: 'forms', ms: 1200, needs: ['ui-kit', 'i18n']},
    {name: 'charts', ms: 1800, needs: ['ui-kit', 'types']},
    {name: 'tables', ms: 1300, needs: ['ui-kit', 'icons']},
    {name: 'layout', ms: 700, needs: ['ui-kit', 'router']},
    {name: 'i18n', ms: 600, needs: ['utils']},
    {name: 'session', ms: 800, needs: ['http', 'state']},
  ],
  [
    {name: 'ui-kit', ms: 1900, needs: ['tokens', 'icons']},
    {name: 'icons', ms: 1000, needs: ['tokens']},
    {name: 'state', ms: 700, needs: ['types']},
    {name: 'router', ms: 600, needs: ['utils']},
    {name: 'http', ms: 800, needs: ['log', 'config']},
    {name: 'db', ms: 1400, needs: ['types', 'config']},
  ],
  [
    {name: 'tokens', ms: 300, needs: []},
    {name: 'utils', ms: 400, needs: []},
    {name: 'types', ms: 500, needs: []},
    {name: 'config', ms: 300, needs: []},
    {name: 'log', ms: 300, needs: []},
    {name: 'crypto', ms: 900, needs: []},
  ],
];
const PACKS = PIT.flat();
const PACK_BY_NAME = new Map(PACKS.map(pack => [pack.name, pack]));
const CORES = 4;
const seconds = (ms: number) => \`\${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)} s\`;
const COLD = PACKS.reduce((sum, pack) => sum + pack.ms, 0) / CORES;

/** The edited package and everything above it, in the order it must be cut. */
function touchedBy(name: string): string[] {
  const dirty = new Set([name]);
  for (const row of [...PIT].reverse()) {
    // Two passes so a package can also need a neighbour in its own row.
    for (let pass = 0; pass < 2; pass++) for (const pack of row) if (pack.needs.some(need => dirty.has(need))) dirty.add(pack.name);
  }
  return [...PIT].reverse().flatMap(row => row.filter(pack => dirty.has(pack.name)).map(pack => pack.name));
}
const costOf = (names: string[]) => names.reduce((sum, name) => sum + (PACK_BY_NAME.get(name)?.ms ?? 0), 0) / CORES;

const INSTALL = 'curl -fsSL quarry.dev/install | sh';

const FILES = {
  config: {
    label: 'Set up',
    title: 'Nine lines, then you are done',
    note: 'Quarry finds your packages from the files you have. You only name where they live and what you ship.',
    language: 'toml',
    code: '# quarry.toml\\n[repo]\\npackages = ["apps/*", "libs/*"]\\nship     = ["web", "admin", "api"]\\n\\n[build]\\ntarget = "es2024"\\n\\n[cache]\\nshare = "team"',
  },
  cache: {
    label: 'Share the cache',
    title: 'One bucket for the whole team',
    note: 'Point it at storage you own. Blocks are signed on the way in and checked on the way out.',
    language: 'toml',
    code: '# quarry.toml\\n[cache]\\nshare  = "team"\\nstore  = "s3://acme-builds/quarry"\\nkeep   = "30 days"\\n\\n[cache.sign]\\nkey    = "env:QUARRY_KEY"\\nstrict = true',
  },
  ci: {
    label: 'Run in CI',
    title: 'Two lines in the job you have',
    note: 'CI starts from the blocks your team already cut, so most pull requests only build what changed.',
    language: 'yaml',
    code: '# .github/workflows/check.yml\\njobs:\\n  check:\\n    runs-on: ubuntu-latest\\n    steps:\\n      - uses: actions/checkout@v5\\n      - uses: quarry-build/setup@v3\\n      - run: quarry build --since main\\n      - run: quarry test --since main',
  },
};
type FileId = keyof typeof FILES;

/** Who cut each commit first. 1 = cut here, 0 = came from the cache. */
const COMMITS = ['8fe1', 'a07c', '31bd', 'c94e', '5d20', 'e8a3', '17f6', 'b2c9', '604d'];
const MACHINES = [
  {name: 'Priya’s laptop', cut: [1, 0, 1, 0, 0, 1, 0, 0, 1]},
  {name: 'Tom’s laptop', cut: [0, 1, 0, 0, 1, 0, 1, 0, 0]},
  {name: 'CI', cut: [0, 0, 0, 1, 0, 0, 0, 1, 0]},
];

const STEPS = [
  {title: 'Install it', command: INSTALL},
  {title: 'Point it at your repo', command: 'quarry init'},
  {title: 'Build, then build again', command: 'quarry build'},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1A1B18, #FFC800)',
  '--color-text-accent': 'light-dark(#1A1B18, #FFD23B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1B18)',
  '--color-accent-muted': 'light-dark(rgba(26, 27, 24, 0.09), rgba(255, 200, 0, 0.14))',
  '--color-background-body': 'light-dark(#E8E9E5, #131412)',
  '--color-background-surface': 'light-dark(#E8E9E5, #131412)',
  '--color-text-primary': 'light-dark(#1A1B18, #ECEDE8)',
  '--color-text-secondary': 'light-dark(#565850, #A6A89F)',
  '--qy-hot': '#FFC800',
  '--qy-hot-left': '#DDA700',
  '--qy-hot-right': '#B58500',
  '--qy-top': 'light-dark(#FAFAF7, #53554F)',
  '--qy-left': 'light-dark(#CDCEC7, #363833)',
  '--qy-right': 'light-dark(#B1B3AA, #282A26)',
  '--qy-groove': 'light-dark(rgba(26, 27, 24, 0.16), rgba(0, 0, 0, 0.32))',
  '--qy-term': 'light-dark(#1A1B18, #1E201C)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 800, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  headline: {margin: 0, color: 'inherit', paddingBlockStart: {default: 28, [PHONE]: 20}, fontSize: {default: 'min(120px, 8.300vw)', [STACK]: 84, [PHONE]: 62}, lineHeight: {default: 1, [PHONE]: 0.94}, fontWeight: 850, letterSpacing: '-0.06em', textWrap: 'balance'},
  hero: {display: 'grid', gridTemplateColumns: {default: '500px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, gridTemplateAreas: {default: '"intro pit" "console pit"', [STACK]: '"intro" "pit" "console"'}, gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'}, columnGap: 28, marginBlockStart: {default: 24, [PHONE]: 16}, alignItems: 'start'},
  lede: {margin: 0, color: 'inherit', fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '26px'}, maxWidth: 460, textWrap: 'pretty'},
  install: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlock: 20,
    minHeight: 48,
    paddingInlineStart: 16,
    paddingInlineEnd: 14,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'var(--qy-hot)', ':hover': '#FFD63D'},
    color: '#1A1B18',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 15, [PHONE]: 13},
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineOffset: 2,
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
  },
  intro: {gridArea: 'intro', minWidth: 0},
  console: {gridArea: 'console', minWidth: 0},
  pit: {gridArea: 'pit', minWidth: 0},
  pitSvg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  pitNote: {margin: 0, marginBlockStart: {default: 4, [PHONE]: 12}, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textAlign: {default: 'end', [STACK]: 'start'}},
  block: {cursor: 'pointer', outlineWidth: 0, transitionProperty: 'transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)'},
  face: {transitionProperty: 'fill', transitionDuration: {default: '200ms', [REDUCED]: '0ms'}},
  flag: {fontFamily: 'var(--font-family-code)', fontSize: 16, fontWeight: 600, fill: '#1A1B18', pointerEvents: 'none'},

  // ---- terminal ----
  term: {display: 'flex', flexDirection: 'column', height: {default: 316, [PHONE]: 300}, borderRadius: 10, backgroundColor: 'var(--qy-term)', color: '#ECEDE8', colorScheme: 'dark', fontFamily: 'var(--font-family-code)', fontSize: 14, lineHeight: '22px', overflow: 'hidden', marginBlockStart: {default: 0, [STACK]: 20}},
  termLog: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 18, paddingBlockStart: 14, paddingBlockEnd: 4},
  line: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  lineCmd: {color: '#FFFFFF', marginBlockStart: 6},
  lineHot: {color: '#FFD23B'},
  lineDim: {color: '#A6A89F'},
  prompt: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 18, minHeight: 46, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'rgba(255,255,255,0.13)'},
  promptSign: {color: '#FFD23B'},
  promptInput: {flexGrow: 1, minWidth: 0, height: 44, borderWidth: 0, padding: 0, backgroundColor: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: {default: 14, [PHONE]: 16}, outlineWidth: 0, '::placeholder': {color: '#8B8D84'}},
  tries: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: 14},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 42}, lineHeight: {default: '58px', [PHONE]: '41px'}, fontWeight: 830, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 760},
  h3: {margin: 0, color: 'inherit', fontSize: 26, lineHeight: '30px', fontWeight: 750, letterSpacing: '-0.03em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 520, textWrap: 'pretty'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- time band ----
  band: {marginBlockStart: {default: 104, [PHONE]: 72}, paddingBlock: {default: 84, [PHONE]: 56}, backgroundColor: 'var(--qy-hot)', color: '#1A1B18', colorScheme: 'light'},
  bandTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 28, alignItems: 'end'},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12, fontWeight: 650},
  bars: {margin: 0, marginBlockStart: 44, padding: 0, listStyle: 'none', display: 'grid', gap: 22},
  barRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 16, rowGap: 6, alignItems: 'baseline'},
  barName: {fontSize: 17, fontWeight: 600},
  barTime: {fontSize: {default: 32, [PHONE]: 25}, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  barTrack: {gridColumn: '1 / -1', height: 26, backgroundColor: 'rgba(26,27,24,0.12)'},
  barFill: (scale: string, color: string) => ({height: '100%', width: scale, minWidth: 3, backgroundColor: color, transitionProperty: 'width', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}}),

  // ---- cache grid ----
  share: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'end'},
  grid: {display: 'grid', rowGap: 6},
  gridRow: {display: 'grid', gridTemplateColumns: {default: '128px repeat(9, minmax(0, 1fr))', [PHONE]: '84px repeat(5, minmax(0, 1fr))'}, columnGap: 6, alignItems: 'center'},
  gridName: {fontSize: {default: 15, [PHONE]: 14}, lineHeight: '19px', fontWeight: 600},
  gridHead: {fontFamily: 'var(--font-family-code)', fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'center'},
  cell: {height: {default: 68, [PHONE]: 48}, padding: 0, borderWidth: 0, borderRadius: 3, backgroundColor: 'var(--qy-top)', boxShadow: 'inset 0 -7px 0 var(--qy-left)', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 2, transform: {default: 'none', ':hover': 'translateY(-3px)'}, transitionProperty: 'transform', transitionDuration: {default: '140ms', [REDUCED]: '0ms'}},
  cellCut: {backgroundColor: 'var(--qy-hot)', boxShadow: 'inset 0 -7px 0 var(--qy-hot-left)'},
  cellOn: {outlineWidth: 2},
  lateCell: {display: {default: 'block', [PHONE]: 'none'}},
  gridSay: {marginBlockStart: 14, minHeight: 48, fontSize: 17},

  // ---- files ----
  files: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 24, marginBlockStart: 28, alignItems: 'start'},
  code: {colorScheme: 'dark', borderRadius: 'var(--radius-container)', overflow: 'hidden', backgroundColor: 'var(--qy-term)', '--color-background-card': 'var(--qy-term)', '--color-background-surface': 'var(--qy-term)', '--color-background-muted': 'var(--qy-term)'},

  steps: {margin: 0, marginBlockStart: 36, padding: 0, listStyle: 'none'},
  step: {display: 'grid', gridTemplateColumns: {default: '72px minmax(0, 1fr) auto', [PHONE]: '44px minmax(0, 1fr)'}, alignItems: 'center', columnGap: 12, rowGap: 4, paddingBlock: 16, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  stepNum: {fontSize: {default: 44, [PHONE]: 32}, lineHeight: 1, fontWeight: 830, letterSpacing: '-0.05em'},
  stepCopy: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, justifySelf: 'start', maxWidth: '100%', marginInlineStart: {default: 0, [PHONE]: -10}},

  // ---- footer ----
  footer: {marginBlockStart: {default: 128, [PHONE]: 84}},
  strata: {display: 'block', width: '100%', height: {default: 176, [PHONE]: 124}},
  footIn: {backgroundColor: '#1A1B18', color: '#ECEDE8', paddingBlockStart: 28, paddingBlockEnd: 32},
  footRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 24, rowGap: 6},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE PIT =============

const TILE_X = 58;
const TILE_Y = 31;
const RISE = 44;
const VIEW = {w: 700, h: 590};
/** Small uneven heights so the terraces look dug, not printed. */
const WOBBLE = [0.2, -0.1, 0.35, 0, 0.25, -0.15];

interface Spot {
  name: string;
  row: number;
  col: number;
  z: number;
}
const SPOTS: Spot[] = PIT.flatMap((row, r) => row.map((pack, c) => ({name: pack.name, row: r, col: c, z: (5 - r) * 0.92 + 0.35 + WOBBLE[(c * 2 + r) % 6]}))).sort((a, b) => a.row + a.col - (b.row + b.col));

function toScreen(x: number, y: number, z: number): [number, number] {
  return [VIEW.w / 2 - 28 + (x - y) * TILE_X, 240 + (x + y) * TILE_Y - z * RISE];
}
const polygon = (...points: [number, number][]) => points.map(([x, y]) => \`\${x.toFixed(1)},\${y.toFixed(1)}\`).join(' ');

function BlockShape({spot, isHot, delay, isNamed, onPick, onPeek}: {spot: Spot; isHot: boolean; delay: number; isNamed: boolean; onPick: (name: string) => void; onPeek: (name: string | null) => void}) {
  const {col, row, z, name} = spot;
  const gap = 0.03;
  const [x0, x1, y0, y1] = [col + gap, col + 1 - gap, row + gap, row + 1 - gap];
  const top = polygon(toScreen(x0, y0, z), toScreen(x1, y0, z), toScreen(x1, y1, z), toScreen(x0, y1, z));
  const left = polygon(toScreen(x0, y1, z), toScreen(x1, y1, z), toScreen(x1, y1, 0), toScreen(x0, y1, 0));
  const right = polygon(toScreen(x1, y1, z), toScreen(x1, y0, z), toScreen(x1, y0, 0), toScreen(x1, y1, 0));
  const grooves = [0.25, 0.5, 0.75].flatMap(k => [
    [toScreen(x0 + (x1 - x0) * k, y1, z - 0.16), toScreen(x0 + (x1 - x0) * k, y1, z - 0.62)],
    [toScreen(x1, y1 + (y0 - y1) * k, z - 0.16), toScreen(x1, y1 + (y0 - y1) * k, z - 0.62)],
  ]);
  const [fx, fy] = toScreen(col + 0.5, row + 0.5, z);
  const move: CSSProperties = {transform: isHot ? 'translateY(-13px)' : 'none', transitionDelay: \`\${delay}ms\`};
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={\`Edit \${name}\`}
      style={move}
      onClick={() => onPick(name)}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onPick(name);
        }
      }}
      onPointerEnter={() => onPeek(name)}
      onPointerLeave={() => onPeek(null)}
      onFocus={() => onPeek(name)}
      onBlur={() => onPeek(null)}
      {...stylex.props(s.block)}>
      <polygon points={left} fill={isHot ? 'var(--qy-hot-left)' : 'var(--qy-left)'} {...stylex.props(s.face)} />
      <polygon points={right} fill={isHot ? 'var(--qy-hot-right)' : 'var(--qy-right)'} {...stylex.props(s.face)} />
      <polygon points={top} fill={isHot ? 'var(--qy-hot)' : 'var(--qy-top)'} {...stylex.props(s.face)} />
      {grooves.map(([from, to], i) => (
        <line key={i} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="var(--qy-groove)" strokeWidth={2} strokeLinecap="round" />
      ))}
      {isNamed && <circle cx={fx} cy={fy} r={3.5} fill="#1A1B18" />}
    </g>
  );
}

function Flag({spot, isHot}: {spot: Spot; isHot: boolean}) {
  const [x, y0] = toScreen(spot.col + 0.5, spot.row + 0.5, spot.z);
  const y = y0 - (isHot ? 13 : 0);
  const w = spot.name.length * 9.7 + 18;
  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={y} y2={y - 66} stroke="var(--color-text-primary)" strokeWidth={2.5} />
      <rect x={x} y={y - 66} width={w} height={27} fill="#FFFFFF" stroke="#1A1B18" strokeWidth={2.5} />
      <text x={x + 9} y={y - 47} {...stylex.props(s.flag)}>
        {spot.name}
      </text>
    </g>
  );
}

// ============= TERMINAL =============

interface Line {
  text: string;
  end?: string;
  tone?: 'cmd' | 'hot' | 'dim';
}

function buildLines(names: string[]): Line[] {
  if (names.length === 0) return [{text: 'Nothing changed. 30 of 30 from cache', end: '0.04 s'}];
  const shown = names.length > 7 ? [...names.slice(0, 5)] : names;
  return [
    ...shown.map((name): Line => ({text: \`cut    \${name}\`, end: seconds((PACK_BY_NAME.get(name)?.ms ?? 0) / CORES), tone: 'hot'})),
    ...(names.length > shown.length ? [{text: \`cut    \${names.length - shown.length} more\`, tone: 'hot'} as Line] : []),
    ...(names.length < PACKS.length ? [{text: \`cache  \${PACKS.length - names.length} packages\`, tone: 'dim'} as Line] : []),
    {text: \`Done in \${seconds(costOf(names))}. From nothing it takes \${seconds(COLD)}.\`},
  ];
}

const FIRST = 'charts';
const HELP: Line[] = [
  {text: 'quarry touch <package>   edit one and build', tone: 'dim'},
  {text: 'quarry why <package>     what it needs, what needs it', tone: 'dim'},
  {text: 'quarry build             build what changed', tone: 'dim'},
  {text: 'quarry clean             drop the cache and build all', tone: 'dim'},
];

function Pit() {
  const [hot, setHot] = useState<string[]>(() => touchedBy(FIRST));
  const [edited, setEdited] = useState<string | null>(FIRST);
  const [peek, setPeek] = useState<string | null>(null);
  const [log, setLog] = useState<Line[]>([{text: \`quarry touch \${FIRST}\`, tone: 'cmd'}, ...buildLines(touchedBy(FIRST))]);
  const [queue, setQueue] = useState<Line[]>([]);
  const [draft, setDraft] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (queue.length === 0) return;
    const timer = setTimeout(() => {
      setLog(now => [...now, queue[0]].slice(-60));
      setQueue(now => now.slice(1));
    }, 110);
    return () => clearTimeout(timer);
  }, [queue]);
  useEffect(() => {
    logRef.current?.scrollTo({top: logRef.current.scrollHeight});
  }, [log]);

  const say = (command: string, lines: Line[]) => {
    setLog(now => [...now, ...queue, {text: command, tone: 'cmd'} as Line].slice(-60));
    setQueue(lines);
  };
  const touch = (name: string) => {
    const names = touchedBy(name);
    setHot(names);
    setEdited(name);
    say(\`quarry touch \${name}\`, buildLines(names));
  };
  const run = (raw: string) => {
    const text = raw.trim();
    if (text === '') return;
    const [verb, target] = text.replace(/^quarry\\s+/, '').split(/\\s+/);
    const pack = target ? PACK_BY_NAME.get(target) : undefined;
    if ((verb === 'touch' || verb === 'why') && !pack) {
      say(text, [{text: target ? \`No package called \${target}. Try ui-kit, http, or web.\` : \`Which package? For example: quarry \${verb} ui-kit\`, tone: 'dim'}]);
    } else if (verb === 'touch' && pack) {
      touch(pack.name);
    } else if (verb === 'why' && pack) {
      const above = touchedBy(pack.name).filter(name => name !== pack.name);
      setHot([]);
      setEdited(pack.name);
      say(text, [
        {text: \`needs      \${pack.needs.join(', ') || 'nothing'}\`, tone: 'dim'},
        {text: \`needed by  \${above.join(', ') || 'nothing'}\`, tone: 'dim'},
      ]);
    } else if (verb === 'build') {
      setHot([]);
      setEdited(null);
      say(text, buildLines([]));
    } else if (verb === 'clean') {
      const all = [...PIT].reverse().flatMap(row => row.map(item => item.name));
      setHot(all);
      setEdited(null);
      say(text, buildLines(all));
    } else if (verb === 'clear') {
      setQueue([]);
      setLog([]);
    } else if (verb === 'help' || verb === '--help') {
      say(text, HELP);
    } else {
      say(text, [{text: \`Unknown command. Here is what works:\`, tone: 'dim'}, ...HELP]);
    }
  };

  const flagName = peek ?? edited;
  const flagSpot = SPOTS.find(spot => spot.name === flagName);
  return (
    <div {...stylex.props(s.hero)}>
      <div {...stylex.props(s.intro)}>
        <p {...stylex.props(s.lede)}>Quarry knows what each edit touches. It rebuilds those packages and takes everything else from a cache your team shares.</p>
        <CopyLine text={INSTALL} />
      </div>
      <div {...stylex.props(s.console)}>
        <div {...stylex.props(s.term)}>
          <div ref={logRef} role="log" aria-label="Terminal" tabIndex={0} {...stylex.props(s.termLog)}>
            {log.map((line, i) => (
              <div key={i} {...stylex.props(s.line, line.tone === 'cmd' && s.lineCmd, line.tone === 'hot' && s.lineHot, line.tone === 'dim' && s.lineDim)}>
                <span>{line.tone === 'cmd' ? \`$ \${line.text}\` : line.text}</span>
                {line.end && <span {...stylex.props(s.num)}>{line.end}</span>}
              </div>
            ))}
          </div>
          <form
            onSubmit={event => {
              event.preventDefault();
              run(draft);
              setDraft('');
            }}
            {...stylex.props(s.prompt)}>
            <span aria-hidden {...stylex.props(s.promptSign)}>
              $
            </span>
            <input aria-label="Type a command" autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="quarry help" value={draft} onChange={event => setDraft(event.target.value)} {...stylex.props(s.promptInput)} />
          </form>
        </div>
        <div {...stylex.props(s.tries)}>
          {['quarry touch tokens', 'quarry why session', 'quarry clean'].map(command => (
            <Button key={command} label={command} onClick={() => run(command)} xstyle={s.mono} />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.pit)}>
        <svg viewBox={\`0 0 \${VIEW.w} \${VIEW.h}\`} aria-label="Thirty packages as stone blocks" role="group" {...stylex.props(s.pitSvg)}>
          {SPOTS.map(spot => {
            const at = hot.indexOf(spot.name);
            return <BlockShape key={spot.name} spot={spot} isHot={at >= 0} delay={at >= 0 ? at * 55 : 0} isNamed={spot.name === flagName} onPick={touch} onPeek={setPeek} />;
          })}
          {flagSpot && <Flag spot={flagSpot} isHot={hot.includes(flagSpot.name)} />}
        </svg>
        <p {...stylex.props(s.pitNote)}>Press a block to edit that package. Yellow is what gets built again.</p>
      </div>
    </div>
  );
}

// ============= PIECES =============

function QuarryMark() {
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden>
      <polygon points="13,1 25,7 13,13 1,7" fill="var(--qy-hot)" />
      <polygon points="1,9 12,14.5 12,23 1,17.5" fill="currentColor" />
      <polygon points="25,9 14,14.5 14,23 25,17.5" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

function useCopied(text: string): [boolean, () => void] {
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = () => {
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
  };
  return [isCopied, copy];
}

function CopyLine({text}: {text: string}) {
  const [isCopied, copy] = useCopied(text);
  return (
    <button type="button" aria-label={isCopied ? 'Copied' : \`Copy \${text}\`} onClick={copy} {...stylex.props(s.install)}>
      {text}
      <Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />
    </button>
  );
}

function TimeBand() {
  const [packs, setPacks] = useState(240);
  const rows = useMemo(() => {
    const all = packs * 0.33;
    return [
      {name: 'Build everything', time: all, color: '#1A1B18'},
      {name: 'Build by changed file', time: 2 + packs * 0.052, color: '#1A1B18'},
      {name: 'Quarry', time: 0.7 + Math.log10(packs) * 0.32, color: '#FFFFFF'},
    ].map(row => ({...row, width: \`\${Math.max(0.4, (row.time / all) * 100)}%\`}));
  }, [packs]);
  const clock = (time: number) => (time >= 60 ? \`\${Math.floor(time / 60)} m \${Math.round(time % 60)} s\` : \`\${time.toFixed(1)} s\`);
  return (
    <section aria-label="Build times" {...stylex.props(s.band)}>
      <div {...stylex.props(s.wrap)}>
        <div {...stylex.props(s.bandTop)}>
          <h2 {...stylex.props(s.h2)}>Your repo grows. The wait does not.</h2>
          <div>
            <div {...stylex.props(s.dialHead)}>
              <span>Packages in your repo</span>
              <span {...stylex.props(s.num)}>{packs}</span>
            </div>
            <Slider label="Packages in your repo" isLabelHidden valueDisplay="none" min={20} max={800} step={10} value={packs} onChange={setPacks} />
          </div>
        </div>
        <ul {...stylex.props(s.bars)}>
          {rows.map(row => (
            <li key={row.name} {...stylex.props(s.barRow)}>
              <span {...stylex.props(s.barName)}>{row.name}</span>
              <span {...stylex.props(s.barTime)}>{clock(row.time)}</span>
              <div {...stylex.props(s.barTrack)}>
                <div {...stylex.props(s.barFill(row.width, row.color))} />
              </div>
            </li>
          ))}
        </ul>
        <p style={{color: '#1A1B18'}} {...stylex.props(s.sub)}>
          One edited line in a shared library, on a laptop with four free cores.
        </p>
      </div>
    </section>
  );
}

function SharedCache() {
  const [at, setAt] = useState({machine: 2, commit: 2});
  const isCut = MACHINES[at.machine].cut[at.commit] === 1;
  const owner = MACHINES.find(machine => machine.cut[at.commit] === 1)?.name;
  return (
    <div {...stylex.props(s.share)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Cut once, used by everyone</h2>
        <p {...stylex.props(s.sub)}>The first machine to build a commit does the work. The next ones pick up the finished block.</p>
        <p role="status" style={{color: 'inherit'}} {...stylex.props(s.sub, s.gridSay)}>
          {isCut ? \`\${MACHINES[at.machine].name} built \${COMMITS[at.commit]} first. It took 9.4 s.\` : \`\${MACHINES[at.machine].name} got \${COMMITS[at.commit]} from \${owner} in 0.3 s.\`}
        </p>
      </div>
      <div role="group" aria-label="Who built each commit" {...stylex.props(s.grid)}>
        <div {...stylex.props(s.gridRow)}>
          <span />
          {COMMITS.map((commit, i) => (
            <span key={commit} {...stylex.props(s.gridHead, i > 4 && s.lateCell)}>
              {commit}
            </span>
          ))}
        </div>
        {MACHINES.map((machine, m) => (
          <div key={machine.name} {...stylex.props(s.gridRow)}>
            <span {...stylex.props(s.gridName)}>{machine.name}</span>
            {machine.cut.map((cut, c) => {
              const isOn = at.machine === m && at.commit === c;
              return <button key={COMMITS[c]} type="button" aria-pressed={isOn} aria-label={\`\${machine.name}, \${COMMITS[c]}, \${cut ? 'built here' : 'from cache'}\`} onClick={() => setAt({machine: m, commit: c})} {...stylex.props(s.cell, cut === 1 && s.cellCut, isOn && s.cellOn, c > 4 && s.lateCell)} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function StepRow({index, title, command}: {index: number; title: string; command: string}) {
  const [isCopied, copy] = useCopied(command);
  return (
    <li {...stylex.props(s.step)}>
      <span {...stylex.props(s.stepNum)}>{index}</span>
      <h3 {...stylex.props(s.h3)}>{title}</h3>
      <div {...stylex.props(s.stepCopy)}>
        <Button size="lg" variant="ghost" label={isCopied ? 'Copied' : \`Copy \${command}\`} onClick={copy} endContent={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />} xstyle={s.mono}>
          {command}
        </Button>
      </div>
    </li>
  );
}

// ============= PAGE =============

export default function DevtoolTerminalLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [file, setFile] = useState<FileId>('config');
  const timeRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<HTMLElement>(null);
  const startRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Speed', onClick: () => go(timeRef)},
    {label: 'Shared cache', onClick: () => go(cacheRef)},
    {label: 'Set up', onClick: () => go(startRef)},
  ];
  const open = FILES[file];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <QuarryMark />
                Quarry
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Install" onClick={() => go(startRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.wrap)}>
                <h1 {...stylex.props(s.headline)}>Only cut what changed</h1>
                <Pit />
              </section>

              <div ref={timeRef}>
                <TimeBand />
              </div>

              <section ref={cacheRef} {...stylex.props(s.wrap, s.section)}>
                <SharedCache />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <TabList value={file} onChange={value => setFile(value as FileId)} aria-label="Set-up files" hasDivider>
                  {(Object.keys(FILES) as FileId[]).map(id => (
                    <Tab key={id} value={id} label={FILES[id].label} />
                  ))}
                </TabList>
                <div {...stylex.props(s.files)}>
                  <div>
                    <h3 {...stylex.props(s.h3)}>{open.title}</h3>
                    <p {...stylex.props(s.sub)}>{open.note}</p>
                  </div>
                  <div {...stylex.props(s.code)}>
                    <CodeBlock key={file} code={open.code} language={open.language} hasCopyButton isWrapped={isPhone} width="100%" />
                  </div>
                </div>
              </section>

              <section ref={startRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Three commands to your first fast build</h2>
                <ol {...stylex.props(s.steps)}>
                  {STEPS.map((step, i) => (
                    <StepRow key={step.title} index={i + 1} title={step.title} command={step.command} />
                  ))}
                </ol>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <svg viewBox="0 0 1440 176" preserveAspectRatio="none" aria-hidden {...stylex.props(s.strata)}>
                <polygon points="0,64 210,64 210,34 520,34 520,72 860,72 860,20 1130,20 1130,52 1440,52 1440,177 0,177" fill="var(--qy-top)" />
                <polygon points="0,104 330,104 330,82 640,82 640,118 1010,118 1010,78 1440,78 1440,177 0,177" fill="var(--qy-left)" />
                <polygon points="0,142 150,142 150,126 760,126 760,150 1220,150 1220,122 1440,122 1440,177 0,177" fill="var(--qy-hot)" />
                <polygon points="0,162 480,162 480,150 900,150 900,172 1440,172 1440,177 0,177" fill="#1A1B18" />
              </svg>
              <div {...stylex.props(s.footIn)}>
                <div {...stylex.props(s.wrap, s.footRow)}>
                  <span>Quarry 3.2, MIT licence</span>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['Docs', 'Source', 'Releases', 'Chat', 'Security'].map(link => (
                      <a key={link} href="#devtool-terminal-landing" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};