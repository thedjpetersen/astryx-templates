var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Open Source Project Landing — the home page for tessera, a small state
 * library for React that redraws only what changed.
 *
 * Frame: LayoutHeader (mark, links, star) | LayoutContent, one scrolling page:
 * the mosaic, the install strip joined to it, code and timings side by side,
 * releases, the people wall, footer.
 *
 * The hero is a mosaic of a fish, and every tile is one value in a store.
 * Press a tile with tessera and that tile draws. Switch to React context,
 * press again, and every tile on the wall draws. The people wall reuses the
 * tile: one for everyone who has sent a change, and an empty one for you.
 *
 * Responsive contract:
 * - >=1040px: headline beside the mosaic, code beside timings.
 * - 641-1039px: headline above the mosaic, code above timings.
 * - <=640px: a cropped mosaic, releases in two columns, links move to a menu.
 *
 * Container policy: no cards. Code sits in its own block, everything else is
 * tiles and rules.
 *
 * Fixture policy: fixed timings, releases, and people. Tile wobble comes from
 * a fixed hash. No network, clocks, or randomness.
 */

import {memo, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {CheckIcon, CopyIcon, MenuIcon, StarIcon} from 'lucide-react';

// ============= FIXTURES =============

const STARS = 18_412;

const MANAGERS = [
  {id: 'npm', command: 'npm install tessera'},
  {id: 'pnpm', command: 'pnpm add tessera'},
  {id: 'yarn', command: 'yarn add tessera'},
  {id: 'bun', command: 'bun add tessera'},
];

type Lib = 'tessera' | 'selector' | 'context';
const LIBS: Record<Lib, {label: string; code: string; note: string}> = {
  tessera: {
    label: 'tessera',
    code: \`import {tile, useTile} from 'tessera';

const count = tile((id: string) => 0);

function Quantity({id}: {id: string}) {
  const [n, setN] = useTile(count(id));
  return <Stepper value={n} onChange={setN} />;
}\`,
    note: 'One row changes, one row draws. There is no provider and nothing to memoize.',
  },
  selector: {
    label: 'A selector store',
    code: \`import {createStore, useStore} from 'some-store';

const store = createStore(set => ({
  counts: {} as Record<string, number>,
  setCount: (id: string, n: number) =>
    set(s => ({counts: {...s.counts, [id]: n}})),
}));

function Quantity({id}: {id: string}) {
  const n = useStore(store, s => s.counts[id] ?? 0);
  const setCount = useStore(store, s => s.setCount);
  return <Stepper value={n} onChange={v => setCount(id, v)} />;
}\`,
    note: 'One row draws, but every row runs its selector first to find out that it should not.',
  },
  context: {
    label: 'React context',
    code: \`const Counts = createContext<Value | null>(null);

function CountsProvider({children}: Props) {
  const [counts, setCounts] = useState<Numbers>({});
  const value = useMemo(() => ({counts, setCounts}), [counts]);
  return <Counts value={value}>{children}</Counts>;
}

function Quantity({id}: {id: string}) {
  const {counts, setCounts} = use(Counts)!;
  return (
    <Stepper
      value={counts[id] ?? 0}
      onChange={n => setCounts(c => ({...c, [id]: n}))}
    />
  );
}\`,
    note: 'Every row draws, every time. For a theme or a signed-in user that is fine, and you do not need us.',
  },
};
const LIB_ORDER: Lib[] = ['tessera', 'selector', 'context'];

type Test = 'one' | 'all' | 'start';
/** Milliseconds, middle of 200 runs with 10,000 rows on a mid-range phone. */
const TESTS: Record<Test, {label: string; times: Record<Lib, number>; note: string}> = {
  one: {label: 'Change one', times: {tessera: 0.04, selector: 1.9, context: 42.6}, note: 'This is what we built it for. A frame is 16.7 ms.'},
  all: {label: 'Change all', times: {tessera: 41.2, selector: 43.8, context: 42.6}, note: 'If everything changes, everything draws. Nobody wins this one.'},
  start: {label: 'First draw', times: {tessera: 61.3, selector: 54.9, context: 47.5}, note: 'We lose here. Ten thousand small stores take longer to set up than one big one.'},
};

const RELEASES = [
  {version: '4.2', when: 'December', name: 'Undo', notes: ['Any tile can remember where it has been. Call undo() on one, or on a whole group.', 'The inspector shows which tile caused a draw.', '180 bytes, and none if you never import it.']},
  {version: '4.1', when: 'October', name: 'Tiles that wait', notes: ['A tile can hold a promise and work with Suspense.', 'Two components asking for the same tile share one request.']},
  {version: '4.0', when: 'August', name: 'Families', notes: ['tile() takes a function, so ten thousand rows need one line.', 'Breaking: the old family() helper is gone. A script rewrites it for you.', 'Node 18 is no longer tested.']},
  {version: '3.6', when: 'May', name: 'Quieter servers', notes: ['Server rendering no longer warns about tiles read before they are set.', 'Four memory leaks fixed, all found by one person.']},
  {version: '3.5', when: 'March', name: 'Groups', notes: ['Change many tiles in one step with group().', 'Listeners hear about a group once.']},
  {version: '3.4', when: 'January', name: 'Smaller', notes: ['From 2.4 kB to 1.7 kB.', 'Types check about a third faster.']},
];

type Kind = 'code' | 'docs' | 'words';
const KINDS: Record<Kind, string> = {code: 'Code', docs: 'Docs', words: 'Translations'};

const FIRST = ['Ana', 'Kofi', 'Yuki', 'Priya', 'Lars', 'Sofia', 'Diego', 'Mei', 'Tomás', 'Amara', 'Jonas', 'Hana', 'Mateo', 'Ingrid', 'Ravi', 'Clara', 'Emeka', 'Nadia'];
const LAST = ['Ferreira', 'Mensah', 'Tanaka', 'Raman', 'Nygaard', 'Petrova', 'Alvarez', 'Chu', 'Ribeiro', 'Diallo', 'Weber', 'Kim', 'Rossi'];
const DEEDS: Record<Kind, string[]> = {
  code: ['Fixed a leak when a list unmounts', 'Made undo work inside groups', 'Taught the inspector to sort', 'Stopped a double draw in strict mode', 'Rewrote the scheduler, twice', 'Found the bug in our own benchmark'],
  docs: ['Wrote the page on testing', 'Fixed a typo on the first line', 'Drew every diagram in the guide', 'Rewrote the upgrade notes in plain words'],
  words: ['Portuguese, start to finish', 'Japanese, start to finish', 'Half of the Polish guide', 'Keeps the Spanish pages current'],
};

const scatter = (n: number) => {
  const value = Math.sin(n * 91.7 + 4.1) * 43758.5453;
  return value - Math.floor(value);
};

const PEOPLE = Array.from({length: 167}, (_, i) => {
  const roll = scatter(i + 40);
  const kind: Kind = roll > 0.42 ? 'code' : roll > 0.16 ? 'docs' : 'words';
  return {
    id: i,
    name: \`\${FIRST[(i * 5) % FIRST.length]} \${LAST[(i * 7 + Math.floor(i / 13)) % LAST.length]}\`,
    kind,
    changes: Math.max(1, Math.round(212 / (1 + i * 0.62))),
    deed: DEEDS[kind][Math.floor(scatter(i + 900) * DEEDS[kind].length)],
    color: Math.floor(scatter(i + 300) * 5),
  };
});

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C4361C, #FF8D73)',
  '--color-text-accent': 'light-dark(#B52F16, #FF9E87)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35090F)',
  '--color-accent-muted': 'light-dark(rgba(196, 54, 28, 0.1), rgba(255, 141, 115, 0.16))',
  '--color-background-body': 'light-dark(#FCF8FA, #160E17)',
  '--color-background-surface': 'light-dark(#FFFFFF, #251928)',
  '--color-background-card': 'light-dark(#FFFFFF, #251928)',
  '--color-text-secondary': 'light-dark(#65556A, #B9A9BD)',
  '--ts-plum': 'light-dark(#3C1240, #2A0D2E)',
  '--ts-w1': 'light-dark(#4D1D52, #38143D)',
  '--ts-w2': 'light-dark(#5F2A65, #451B4A)',
  '--ts-w3': 'light-dark(#743A7A, #56265B)',
  '--ts-w4': 'light-dark(#8D5192, #6A3570)',
  '--ts-coral': '#F2634A',
  '--ts-rust': '#C9402B',
  '--ts-ochre': '#F4B53F',
  '--ts-pink': '#F9BFC6',
  '--ts-cream': '#FDF1E3',
  '--ts-teal': '#2FA79C',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const drew = stylex.keyframes({'0%': {opacity: 0.95}, '100%': {opacity: 0}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--ts-plum)', color: '#FFFFFF'},
  header: {colorScheme: 'dark', display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 720, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- mosaic ----
  hero: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--ts-plum)', color: '#FFFFFF', height: {default: 640, [STACK]: 'auto'}},
  art: {position: {default: 'absolute', [STACK]: 'relative'}, insetBlock: 0, insetInlineStart: {default: 'max(560px, calc(50% - 150px))', [STACK]: 0}, display: 'block', width: {default: 1120, [STACK]: '100%'}, height: {default: 640, [STACK]: 480, [PHONE]: 330}, marginBlockStart: {default: 0, [STACK]: 20, [PHONE]: 18}, cursor: 'pointer', touchAction: 'manipulation'},
  flash: {fill: '#FFFFFF', stroke: '#FFFFFF', strokeWidth: 3, pointerEvents: 'none', opacity: 0, animationName: drew, animationDuration: {default: '900ms', [STILL]: '400ms'}, animationTimingFunction: 'ease-out'},
  say: {position: 'relative', pointerEvents: 'none', paddingBlockStart: {default: 76, [STACK]: 28, [PHONE]: 12}},
  sayIn: {pointerEvents: 'auto', maxWidth: 540},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 76, [PHONE]: 50}, lineHeight: {default: '75px', [PHONE]: '49px'}, fontWeight: 740, letterSpacing: '-0.06em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 22, [PHONE]: 14}, color: 'rgba(255, 255, 255, 0.86)', fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '25px'}, maxWidth: 430, textWrap: 'pretty'},
  try: {colorScheme: 'dark', display: 'grid', justifyItems: 'start', gap: 10, marginBlockStart: {default: 34, [PHONE]: 18}},
  readout: {display: 'flex', alignItems: 'baseline', gap: 12, minHeight: 72},
  readNum: {fontSize: {default: 72, [PHONE]: 52}, lineHeight: 1, fontWeight: 740, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  readText: {color: 'rgba(255, 255, 255, 0.86)', fontSize: 17},

  // ---- install ----
  strip: {backgroundColor: 'var(--ts-coral)', color: '#2A0A10'},
  stripIn: {colorScheme: 'light', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 14, paddingBlock: {default: 20, [PHONE]: 18}},
  install: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 12},
  command: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 48, paddingInline: 18, borderWidth: 0, borderRadius: 8, backgroundColor: '#2A0A10', color: '#FFFFFF', fontFamily: 'var(--font-family-code)', fontSize: {default: 17, [PHONE]: 16}, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: '#FFFFFF'},
  facts: {display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 2, fontSize: 16, fontWeight: 600},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 860},
  headRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 660},
  num: {fontVariantNumeric: 'tabular-nums'},
  textLink: {color: 'var(--color-text-accent)', fontWeight: 620, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},

  // ---- compare ----
  compare: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.12fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 48, marginBlockStart: 36, alignItems: 'start'},
  codeSide: {display: 'grid', gap: 16, minWidth: 0},
  codeNote: {margin: 0, color: 'inherit', fontSize: 18, lineHeight: '27px', textWrap: 'pretty', maxWidth: 560},
  codeAfter: {marginBlockStart: 18},
  codeBox: {minHeight: {default: 400, [STACK]: 0}},
  timing: {display: 'grid', gap: 22},
  bar2: {display: 'grid', gap: 6, width: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 6, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 4},
  barHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  barTime: {fontSize: 27, lineHeight: '32px', fontWeight: 720, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  tiles: {display: 'grid', gridTemplateColumns: 'repeat(32, minmax(0, 1fr))', gap: {default: 3, [PHONE]: 2}},
  bit: {aspectRatio: '1', borderRadius: 2, backgroundColor: 'var(--color-border)'},
  bitOn: {backgroundColor: 'var(--ts-w4)'},
  bitOurs: {backgroundColor: 'var(--ts-coral)'},

  // ---- releases ----
  releases: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [STACK]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 4, rowGap: 4, marginBlockStart: 36},
  release: {
    display: 'grid',
    justifyItems: 'start',
    gap: 2,
    padding: 16,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': {default: 'var(--color-accent-muted)', '@media (hover: hover)': 'var(--color-overlay-pressed)'}},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  releaseOn: {backgroundColor: {default: 'var(--ts-coral)', ':hover': 'var(--ts-coral)'}, color: '#2A0A10'},
  version: {fontSize: {default: 46, [PHONE]: 36}, lineHeight: 1.05, fontWeight: 740, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  notes: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 300px) minmax(0, 720px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 14, marginBlockStart: 32, minHeight: {default: 156, [PHONE]: 0}},
  notesName: {margin: 0, color: 'inherit', fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.042em'},
  noteList: {margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 10, fontSize: 18, lineHeight: '27px'},

  // ---- people ----
  wall: {display: 'grid', gridTemplateColumns: {default: 'repeat(24, minmax(0, 1fr))', [STACK]: 'repeat(16, minmax(0, 1fr))', [PHONE]: 'repeat(10, minmax(0, 1fr))'}, gap: 4, marginBlockStart: 32},
  person: {aspectRatio: '1', padding: 0, borderWidth: 0, borderRadius: 3, cursor: 'pointer', color: '#2A0A10', fontFamily: 'inherit', fontSize: {default: 14, [PHONE]: 12}, fontWeight: 700, letterSpacing: '-0.02em', transitionProperty: 'opacity, transform', transitionDuration: {default: '160ms', [STILL]: '0ms'}, outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  personOn: {outlineWidth: 3},
  dim: {opacity: 0.16},
  c0: {backgroundColor: 'var(--ts-coral)'},
  c1: {backgroundColor: 'var(--ts-ochre)'},
  c2: {backgroundColor: 'var(--ts-pink)'},
  c3: {backgroundColor: 'var(--ts-teal)'},
  c4: {backgroundColor: 'var(--ts-w4)', color: '#FFFFFF'},
  you: {backgroundColor: 'transparent', color: 'var(--color-text-accent)', borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--color-accent)'},
  who: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 16, rowGap: 2, marginBlockStart: 22, minHeight: 60},
  whoName: {fontSize: {default: 30, [PHONE]: 25}, lineHeight: '38px', fontWeight: 690, letterSpacing: '-0.04em'},
  whoText: {fontSize: 18, lineHeight: '27px'},

  // ---- footer ----
  foot: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: 'var(--ts-plum)', color: '#FFFFFF'},
  frieze: {display: 'block', width: '100%', height: 72},
  footIn: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 28, paddingBlock: {default: 56, [PHONE]: 40}},
  footLead: {margin: 0, color: 'inherit', fontSize: {default: 40, [PHONE]: 30}, lineHeight: 1.05, fontWeight: 720, letterSpacing: '-0.05em', maxWidth: 620, textWrap: 'balance'},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 6, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE MOSAIC =============

const TILE = 20;
const COLS = 56;
const ROWS = 32;

/** What the picture is at a point. The fish faces left. */
function pictureAt(x: number, y: number): string | null {
  const noseX = 128;
  const length = 480;
  const midY = 322 + Math.sin((x - noseX) / 190) * 16;
  const t = (x - noseX) / length;
  const dy = y - midY;
  const bodyHalf = t > 0 && t < 1 ? 148 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) + 20 * t : 0;

  // Eye
  const eye = Math.hypot(x - (noseX + 82), dy + 34);
  if (eye < 11) return '--ts-plum';
  if (eye < 30) return '--ts-cream';

  if (bodyHalf && Math.abs(dy) < bodyHalf) {
    const gill = Math.abs(x - (noseX + 150 - Math.pow(dy / 58, 2) * 8));
    if (gill < 11) return '--ts-cream';
    if (dy > bodyHalf * 0.56) return dy > bodyHalf * 0.8 ? '--ts-cream' : '--ts-pink';
    if (x > noseX + 168) {
      const bend = x - Math.pow(dy / 40, 2) * 7;
      const band = Math.floor((bend - noseX - 168) / 40);
      if (band % 2 === 1 && dy < bodyHalf * 0.44) return '--ts-ochre';
      return dy < -bodyHalf * 0.55 ? '--ts-rust' : '--ts-coral';
    }
    return dy < -bodyHalf * 0.5 ? '--ts-rust' : '--ts-coral';
  }

  // Tail
  const tail = x - (noseX + length - 16);
  if (tail > 0 && tail < 176) {
    const half = 24 + tail * 0.88;
    const notch = Math.max(0, (tail - 58) * 0.72);
    if (Math.abs(dy) < half && Math.abs(dy) >= notch) return Math.abs(dy) > half - 24 ? '--ts-ochre' : tail % 60 < 24 ? '--ts-pink' : '--ts-teal';
  }
  // Fins, above and below
  const topHalf = 148 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, t)), 0.62))), 0.8) + 20 * t;
  if (t > 0.26 && t < 0.86 && dy < 0 && -dy < topHalf + 74 * Math.sin((Math.PI * (t - 0.26)) / 0.6)) return Math.floor((x + dy * 0.4) / 30) % 2 ? '--ts-teal' : '--ts-ochre';
  if (t > 0.4 && t < 0.7 && dy > 0 && dy < topHalf + 56 * Math.sin((Math.PI * (t - 0.4)) / 0.3)) return '--ts-teal';

  // Bubbles
  for (const [bx, by, r] of [[150, 176, 14], [122, 116, 22], [166, 62, 14]]) {
    const far = Math.hypot(x - bx, y - by);
    if (far < r) return '--ts-pink';
  }
  return null;
}

const MOSAIC = Array.from({length: COLS * ROWS}, (_, id) => {
  const col = id % COLS;
  const row = Math.floor(id / COLS);
  const x = col * TILE + TILE / 2;
  const y = row * TILE + TILE / 2;
  const wobble = (n: number) => (scatter(id * 9 + n) - 0.5) * 3.4;
  const r = TILE / 2 - 1.1;
  const points = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([dx, dy], i) => \`\${(x + dx + wobble(i)).toFixed(1)},\${(y + dy + wobble(i + 4)).toFixed(1)}\`).join(' ');
  const part = pictureAt(x, y);
  const wave = Math.sin(x * 0.012 + Math.sin(y * 0.018) * 2.2 + y * 0.034) + (scatter(id + 77) - 0.5) * 0.9;
  const water = wave > 0.85 ? '--ts-w4' : wave > 0.25 ? '--ts-w3' : wave > -0.45 ? '--ts-w2' : '--ts-w1';
  // The left edge is still being laid.
  const isLaid = part !== null || scatter(id + 5000) < (x - 66) / 170;
  return {id, points, fill: \`var(\${part ?? water})\`, isLaid};
}).filter(tile => tile.isLaid);

const PAINT = ['--ts-cream', '--ts-ochre', '--ts-teal', '--ts-coral'];

const Tiles = memo(function Tiles({painted}: {painted: Record<number, number>}) {
  return (
    <g>
      {MOSAIC.map(tile => (
        <polygon key={tile.id} data-tile={tile.id} points={tile.points} fill={painted[tile.id] ? \`var(\${PAINT[(painted[tile.id] - 1) % PAINT.length]})\` : tile.fill} />
      ))}
    </g>
  );
});

type Way = 'tessera' | 'context';
interface Press {
  tick: number;
  id: number;
  way: Way;
}

function Mosaic({painted, press, onPress, isPhone}: {painted: Record<number, number>; press: Press | null; onPress: (id: number) => void; isPhone: boolean}) {
  const press1 = (event: MouseEvent<SVGSVGElement>) => {
    const id = (event.target as Element).getAttribute('data-tile');
    if (id) onPress(Number(id));
  };
  const lit = press ? (press.way === 'tessera' ? MOSAIC.filter(tile => tile.id === press.id) : MOSAIC) : [];
  return (
    <svg viewBox={isPhone ? '20 60 780 540' : '0 0 1120 640'} preserveAspectRatio={isPhone ? 'xMidYMid slice' : 'xMinYMid slice'} role="img" aria-label={\`Mosaic of a fish, \${MOSAIC.length.toLocaleString('en-US')} tiles\`} onClick={press1} {...stylex.props(s.art)}>
      <Tiles painted={painted} />
      {press && (
        <g key={press.tick}>
          {lit.map(tile => (
            <polygon key={tile.id} points={tile.points} {...stylex.props(s.flash)} />
          ))}
        </g>
      )}
    </svg>
  );
}

function TesseraMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <polygon points="1,2 12.5,1 13,12 1.5,13" fill="var(--ts-ochre)" />
      <polygon points="15,1 27,2 26,13 15.5,12.5" fill="var(--ts-pink)" />
      <polygon points="2,15 12.5,15.5 12,27 1,26" fill="var(--ts-teal)" />
      <polygon points="16.5,16.5 28,15 27,28 15.5,27" fill="var(--ts-coral)" />
    </svg>
  );
}

// ============= SECTIONS =============

function Install() {
  const [manager, setManager] = useState('npm');
  const [isCopied, setIsCopied] = useState(false);
  const command = MANAGERS.find(item => item.id === manager)?.command ?? '';
  useEffect(() => {
    if (!isCopied) return;
    const timer = window.setTimeout(() => setIsCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [isCopied]);
  return (
    <div {...stylex.props(s.strip)}>
      <div style={{'--color-text-secondary': '#4A0F12', '--color-background-muted': 'rgba(42, 10, 16, 0.12)'} as CSSProperties} {...stylex.props(s.wrap, s.stripIn)}>
        <div {...stylex.props(s.install)}>
          <SegmentedControl label="Package manager" value={manager} onChange={setManager}>
            {MANAGERS.map(item => (
              <SegmentedControlItem key={item.id} value={item.id} label={item.id} />
            ))}
          </SegmentedControl>
          <button type="button" aria-label={isCopied ? 'Copied' : \`Copy \${command}\`} onClick={() => (void navigator.clipboard?.writeText(command).catch(() => {}), setIsCopied(true))} {...stylex.props(s.command)}>
            {command}
            <Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />
          </button>
        </div>
        <div {...stylex.props(s.facts)}>
          <span>1.7 kB</span>
          <span>No dependencies</span>
          <span>MIT</span>
          <span>Works with React 18 and 19</span>
        </div>
      </div>
    </div>
  );
}

function Compare() {
  const [lib, setLib] = useState<Lib>('tessera');
  const [test, setTest] = useState<Test>('one');
  const {times, note} = TESTS[test];
  const most = Math.max(...Object.values(times));
  const BITS = 32;
  return (
    <div {...stylex.props(s.compare)}>
      <div {...stylex.props(s.codeSide)}>
        <TabList value={lib} onChange={value => setLib(value as Lib)} aria-label="Library">
          {LIB_ORDER.map(id => (
            <Tab key={id} value={id} label={LIBS[id].label} />
          ))}
        </TabList>
        <div {...stylex.props(s.codeBox)}>
          <CodeBlock key={lib} code={LIBS[lib].code} language="tsx" hasLanguageLabel={false} hasCopyButton width="100%" />
          <p {...stylex.props(s.codeNote, s.codeAfter)}>{LIBS[lib].note}</p>
        </div>
      </div>
      <div {...stylex.props(s.timing)}>
        <SegmentedControl label="Test" value={test} onChange={value => setTest(value as Test)}>
          {(Object.keys(TESTS) as Test[]).map(id => (
            <SegmentedControlItem key={id} value={id} label={TESTS[id].label} />
          ))}
        </SegmentedControl>
        {LIB_ORDER.map(id => {
          const on = Math.max(1, Math.round((times[id] / most) * BITS));
          const isBest = times[id] === Math.min(...Object.values(times));
          return (
            <button key={id} type="button" aria-pressed={lib === id} onClick={() => setLib(id)} {...stylex.props(s.bar2)}>
              <span {...stylex.props(s.barHead)}>
                <span {...stylex.props(lib === id && s.strong)}>
                  {LIBS[id].label}
                  {isBest ? ', fastest' : ''}
                </span>
                <span {...stylex.props(s.barTime)}>{times[id]} ms</span>
              </span>
              <span aria-hidden {...stylex.props(s.tiles)}>
                {Array.from({length: BITS}, (_, i) => (
                  <span key={i} {...stylex.props(s.bit, i < on && s.bitOn, i < on && id === 'tessera' && s.bitOurs)} />
                ))}
              </span>
            </button>
          );
        })}
        <p role="status" {...stylex.props(s.codeNote)}>
          {note}
        </p>
      </div>
    </div>
  );
}

function Releases() {
  const [open, setOpen] = useState(RELEASES[0].version);
  const release = RELEASES.find(item => item.version === open) ?? RELEASES[0];
  return (
    <>
      <div {...stylex.props(s.releases)}>
        {RELEASES.map(item => (
          <button key={item.version} type="button" aria-pressed={item.version === open} onClick={() => setOpen(item.version)} {...stylex.props(s.release, item.version === open && s.releaseOn)}>
            <span {...stylex.props(s.version)}>{item.version}</span>
            <span>{item.when}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" {...stylex.props(s.notes)}>
        <h3 {...stylex.props(s.notesName)}>{release.name}</h3>
        <ul {...stylex.props(s.noteList)}>
          {release.notes.map(note => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

const TILE_COLORS = [s.c0, s.c1, s.c2, s.c3, s.c4];

function People() {
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [picked, setPicked] = useState<number | 'you'>('you');
  const person = PEOPLE.find(item => item.id === picked);
  const count = kind === 'all' ? PEOPLE.length : PEOPLE.filter(item => item.kind === kind).length;
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <h2 {...stylex.props(s.h2)}>
          <span {...stylex.props(s.num)}>{count}</span> people laid these tiles
        </h2>
        <SegmentedControl label="Kind of help" value={kind} onChange={value => setKind(value as Kind | 'all')}>
          <SegmentedControlItem value="all" label="All" />
          {(Object.keys(KINDS) as Kind[]).map(id => (
            <SegmentedControlItem key={id} value={id} label={KINDS[id]} />
          ))}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.wall)}>
        {PEOPLE.map(item => {
          const isDim = kind !== 'all' && item.kind !== kind;
          const isOn = item.id === picked;
          const initials = item.name
            .split(' ')
            .map(word => word[0])
            .join('');
          const color = TILE_COLORS[item.color];
          return (
            <button key={item.id} type="button" aria-pressed={isOn} aria-label={item.name} disabled={isDim} onClick={() => setPicked(item.id)} {...stylex.props(s.person, color, isDim && s.dim, isOn && s.personOn)}>
              {initials}
            </button>
          );
        })}
        <button type="button" aria-pressed={picked === 'you'} aria-label="An empty tile for you" onClick={() => setPicked('you')} {...stylex.props(s.person, s.you)}>
          You
        </button>
      </div>
      <div role="status" {...stylex.props(s.who)}>
        {person ? (
          <>
            <span {...stylex.props(s.whoName)}>{person.name}</span>
            <span {...stylex.props(s.whoText)}>
              {person.deed}. {person.changes === 1 ? 'One change so far.' : \`\${person.changes} changes so far.\`}
            </span>
          </>
        ) : (
          <>
            <span {...stylex.props(s.whoName)}>One is empty</span>
            <span {...stylex.props(s.whoText)}>
              There are{' '}
              <a href="#open-source-project-landing" {...stylex.props(s.textLink)}>
                23 small jobs
              </a>{' '}
              marked for a first change, and someone answers within a day.
            </span>
          </>
        )}
      </div>
    </>
  );
}

function Frieze() {
  const colors = ['--ts-coral', '--ts-ochre', '--ts-pink', '--ts-teal', '--ts-cream', '--ts-w4'];
  return (
    <svg aria-hidden {...stylex.props(s.frieze)}>
      <defs>
        <pattern id="ts-frieze" width="288" height="72" patternUnits="userSpaceOnUse">
          {Array.from({length: 48}, (_, i) => {
            const x = (i % 12) * 24;
            const y = Math.floor(i / 12) * 24;
            const isStep = (i % 12) % 4 === Math.floor(i / 12) || (i % 12) % 4 === 3 - Math.floor(i / 12);
            return <rect key={i} x={x + 1} y={y + 1} width={22} height={22} rx={2} fill={\`var(\${isStep ? colors[Math.floor((i % 12) / 4)] : i % 2 ? '--ts-w2' : '--ts-w3'})\`} />;
          })}
        </pattern>
      </defs>
      <rect width="100%" height="72" fill="url(#ts-frieze)" />
    </svg>
  );
}

// ============= PAGE =============

export default function OpenSourceProjectLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [isStarred, setIsStarred] = useState(false);
  const [way, setWay] = useState<Way>('tessera');
  const [painted, setPainted] = useState<Record<number, number>>({});
  const [press, setPress] = useState<Press | null>(null);
  const compareRef = useRef<HTMLElement>(null);
  const releaseRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Compare', onClick: () => go(compareRef)},
    {label: 'Releases', onClick: () => go(releaseRef)},
    {label: 'People', onClick: () => go(peopleRef)},
  ];
  const pressTile = (id: number) => {
    setPainted(now => ({...now, [id]: (now[id] ?? 0) + 1}));
    setPress(now => ({tick: (now?.tick ?? 0) + 1, id, way}));
  };
  const drawn = press ? (press.way === 'tessera' ? 1 : MOSAIC.length) : 0;
  const onPlum = {'--color-text-primary': '#FFFFFF', '--color-accent': '#FFFFFF', '--color-on-accent': '#3C1240'} as CSSProperties;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div style={onPlum} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <TesseraMark />
                tessera
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" aria-pressed={isStarred} label={\`\${isStarred ? 'Starred' : 'Star'} \${(STARS + (isStarred ? 1 : 0)).toLocaleString('en-US')}\`} icon={<StarIcon size={16} fill={isStarred ? 'currentColor' : 'none'} aria-hidden />} onClick={() => setIsStarred(!isStarred)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                {!isPhone && <Mosaic painted={painted} press={press} onPress={pressTile} isPhone={false} />}
                <div {...stylex.props(s.wrap, s.say)}>
                  <div {...stylex.props(s.sayIn)}>
                    <h1 {...stylex.props(s.headline)}>Change one tile, draw one tile</h1>
                    <p {...stylex.props(s.lede)}>State for React where each value stands alone. Press a tile and count what had to draw.</p>
                    {isPhone && <Mosaic painted={painted} press={press} onPress={pressTile} isPhone />}
                    <div {...stylex.props(s.try)}>
                      <SegmentedControl label="How the wall is wired" value={way} onChange={value => setWay(value as Way)}>
                        <SegmentedControlItem value="tessera" label="With tessera" />
                        <SegmentedControlItem value="context" label="With React context" />
                      </SegmentedControl>
                      <div role="status" {...stylex.props(s.readout)}>
                        <span {...stylex.props(s.readNum)}>{drawn.toLocaleString('en-US')}</span>
                        <span {...stylex.props(s.readText)}>
                          of {MOSAIC.length.toLocaleString('en-US')} tiles drew
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
              <Install />

              <section ref={compareRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>The same row of a cart, three ways</h2>
                <Compare />
              </section>

              <section ref={releaseRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Six releases this year</h2>
                <Releases />
              </section>

              <section ref={peopleRef} {...stylex.props(s.wrap, s.section)}>
                <People />
              </section>
            </main>

            <footer {...stylex.props(s.foot)}>
              <Frieze />
              <div {...stylex.props(s.wrap, s.footIn)}>
                <p {...stylex.props(s.footLead)}>Free forever. 214 people and three companies pay for the time it takes.</p>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Docs', 'Source', 'Chat', 'Sponsor', 'License'].map(link => (
                    <a key={link} href="#open-source-project-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};