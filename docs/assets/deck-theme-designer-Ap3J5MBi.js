var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Deck Theme Designer: set the look of a whole deck once, and watch six of its
 * slides change as you do it.
 *
 * Frame: LayoutHeader (mark, theme, undo, shuffle, apply) | LayoutPanel start
 * 332: colors, type, shape, and extras | LayoutContent: one large slide with
 * five around it, then how easy the colors are to read.
 *
 * Every slide is drawn from the same dozen theme values, so nothing is a
 * picture. Changing one color, the type size, the corners, or the spacing
 * redraws all six at once. Readability is worked out from the real colors, and
 * a pair that fails can be fixed in one press.
 *
 * Responsive contract:
 * - >=1000px: controls beside the slides; the large slide takes two columns.
 * - <1000px: the large slide stays pinned to the top, the rest become a strip,
 *   and the controls scroll under them.
 *
 * Color: chrome is ink on paper so only the slides carry color. The deck's own
 * colors are the document, so they are the same in light and dark.
 *
 * Fixture policy: one deck for a night train company. No clocks, randomness, or
 * network images. Shuffle walks a fixed list.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ShuffleIcon, Undo2Icon, WandSparklesIcon} from 'lucide-react';

// ============= THEME =============

type ColorRole = 'paper' | 'ink' | 'accent' | 'second';
type PairId = 'plain' | 'story' | 'poster' | 'ticket';
type Density = 'tight' | 'regular' | 'airy';
type Cover = 'paper' | 'accent' | 'ink';

interface Theme {
  name: string;
  colors: Record<ColorRole, string>;
  pair: PairId;
  /** Type size, as a percentage of the default. */
  size: number;
  /** Corner radius, in slide units. */
  radius: number;
  density: Density;
  cover: Cover;
  hasNumbers: boolean;
  hasLogo: boolean;
}

const PALETTES: {name: string; colors: Record<ColorRole, string>}[] = [
  {name: 'Nightfall', colors: {paper: '#F5F1E8', ink: '#14213D', accent: '#2B4BD0', second: '#FFB238'}},
  {name: 'Ember', colors: {paper: '#FFF4EA', ink: '#2B1410', accent: '#C8391A', second: '#FFC49B'}},
  {name: 'Meadow', colors: {paper: '#F3F6EC', ink: '#16291C', accent: '#2C7446', second: '#E9D54A'}},
  {name: 'Last train', colors: {paper: '#121624', ink: '#F1EEE4', accent: '#FFB238', second: '#6C7BFF'}},
  {name: 'Rosewood', colors: {paper: '#FBF0F2', ink: '#360C1D', accent: '#AE2350', second: '#93BCE2'}},
  {name: 'Newsprint', colors: {paper: '#FFFFFF', ink: '#121212', accent: '#D90B00', second: '#D8D8D4'}},
];

const PAIRS: Record<PairId, {name: string; head: string; body: string; weight: number; track: string}> = {
  plain: {
    name: 'Plain',
    head: 'Figtree, "Helvetica Neue", Arial, sans-serif',
    body: 'Figtree, "Helvetica Neue", Arial, sans-serif',
    weight: 700,
    track: '-0.025em',
  },
  story: {
    name: 'Story',
    head: '"Iowan Old Style", "Palatino Linotype", Georgia, serif',
    body: 'Figtree, "Helvetica Neue", Arial, sans-serif',
    weight: 500,
    track: '-0.015em',
  },
  poster: {
    name: 'Poster',
    head: '"Avenir Next Condensed", "Arial Narrow", "DejaVu Sans Condensed", sans-serif',
    body: '"Avenir Next", Figtree, Arial, sans-serif',
    weight: 800,
    track: '-0.01em',
  },
  ticket: {
    name: 'Ticket',
    head: 'Menlo, "DejaVu Sans Mono", Consolas, monospace',
    body: 'Menlo, "DejaVu Sans Mono", Consolas, monospace',
    weight: 700,
    track: '-0.05em',
  },
};

const DENSITY: Record<Density, {pad: number; gap: number}> = {
  tight: {pad: 40, gap: 12},
  regular: {pad: 60, gap: 20},
  airy: {pad: 84, gap: 30},
};

const START: Theme = {
  name: 'Nightfall',
  colors: PALETTES[0].colors,
  pair: 'plain',
  size: 100,
  radius: 18,
  density: 'regular',
  cover: 'ink',
  hasNumbers: true,
  hasLogo: true,
};

/** Shuffle walks this list, so the same presses always give the same looks. */
const SHUFFLES: Partial<Theme>[] = [
  {name: 'Last train', colors: PALETTES[3].colors, pair: 'poster', radius: 0, density: 'tight', cover: 'accent', size: 110},
  {name: 'Meadow', colors: PALETTES[2].colors, pair: 'story', radius: 34, density: 'airy', cover: 'accent', size: 95},
  {name: 'Newsprint', colors: PALETTES[5].colors, pair: 'ticket', radius: 0, density: 'regular', cover: 'paper', size: 90},
  {name: 'Rosewood', colors: PALETTES[4].colors, pair: 'plain', radius: 40, density: 'regular', cover: 'ink', size: 105},
  {name: 'Ember', colors: PALETTES[1].colors, pair: 'story', radius: 8, density: 'tight', cover: 'accent', size: 110},
];

// ============= COLOR MATH =============

function channels(hex: string): number[] {
  return [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
}

function toHex(values: number[]): string {
  return \`#\${values.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}\`.toUpperCase();
}

function mix(a: string, b: string, share: number): string {
  const [from, to] = [channels(a), channels(b)];
  return toHex(from.map((value, i) => value + (to[i] - value) * share));
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(value => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Whichever of ink or paper is easier to read on this color. */
function textOn(color: string, theme: Theme): string {
  const {ink, paper} = theme.colors;
  return contrast(color, ink) >= contrast(color, paper) ? ink : paper;
}

function themeVars(theme: Theme): CSSProperties {
  const {paper, ink, accent, second} = theme.colors;
  const pair = PAIRS[theme.pair];
  const cover = theme.colors[theme.cover];
  return {
    '--t-paper': paper,
    '--t-ink': ink,
    '--t-accent': accent,
    '--t-second': second,
    '--t-on-accent': textOn(accent, theme),
    '--t-on-second': textOn(second, theme),
    '--t-soft': mix(paper, ink, 0.08),
    '--t-faded': mix(ink, paper, 0.28),
    '--t-cover': cover,
    '--t-on-cover': textOn(cover, theme),
    '--t-head': pair.head,
    '--t-body': pair.body,
    '--t-weight': pair.weight,
    '--t-track': pair.track,
    '--t-size': theme.size / 100,
    '--t-radius': theme.radius,
    '--t-pad': DENSITY[theme.density].pad,
    '--t-gap': DENSITY[theme.density].gap,
  } as CSSProperties;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1B1B1F, #F2F1EE)',
  '--color-text-accent': 'light-dark(#1B1B1F, #F2F1EE)',
  '--color-icon-accent': 'light-dark(#1B1B1F, #F2F1EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17171A)',
  '--color-accent-muted': 'light-dark(#E9E8E4, #35353A)',
  '--color-background-body': 'light-dark(#E8E7E3, #111113)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1C1F)',
  '--color-border': 'light-dark(#DEDDD8, #333338)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- header ----
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 60,
    paddingInline: {default: 16, [PHONE]: 12},
  },
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 4},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  sub: {
    margin: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  // ---- controls ----
  controls: {
    display: 'flex',
    flexDirection: 'column',
    gap: 26,
    paddingInline: 18,
    paddingBlockStart: 18,
    paddingBlockEnd: 40,
    backgroundColor: 'var(--color-background-surface)',
  },
  set: {display: 'flex', flexDirection: 'column', gap: 12},
  h2: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  palettes: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8},
  palette: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 'var(--radius-element)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  chip: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-end',
    height: 48,
    marginBlockEnd: 5,
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border)',
      ':hover': {
        default: 'inset 0 0 0 1px var(--color-border)',
        [HOVER]: 'inset 0 0 0 1px var(--color-border-emphasized)',
      },
    },
  },
  chipRing: {
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.35)',
  },
  chipRingOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent), inset 0 0 0 4px var(--color-background-surface)'},
  chipBar: {flexGrow: 1},
  chipInk: {height: '46%'},
  chipAccent: {height: '74%'},
  chipSecond: {height: '30%'},
  paint: (color: string) => ({backgroundColor: color}),
  on: {fontWeight: 650},
  wells: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  well: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '28px 1fr',
    alignItems: 'center',
    columnGap: 10,
    padding: 7,
    borderRadius: 'var(--radius-element)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    outline: {default: 'none', ':focus-within': '2px solid var(--color-accent)'},
    cursor: 'pointer',
  },
  wellDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.45)',
  },
  wellName: {display: 'block', fontSize: 14, lineHeight: '18px'},
  wellHex: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    fontFamily: 'var(--font-family-code)',
    color: 'var(--color-text-secondary)',
  },
  wellInput: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    padding: 0,
    borderWidth: 0,
    opacity: 0,
    cursor: 'pointer',
  },
  pairs: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8},
  pair: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    paddingBlock: 8,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  pairOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)', fontWeight: 650},
  sample: (family: string, weight: number, track: string) => ({
    fontFamily: family,
    fontWeight: weight,
    letterSpacing: track,
    fontSize: 26,
    lineHeight: '34px',
  }),
  label: {margin: 0, marginBlockEnd: 6, fontSize: 14, lineHeight: '20px'},

  // ---- preview ----
  preview: {
    boxSizing: 'border-box',
    minHeight: '100%',
    padding: {default: 24, [NARROW]: 0},
    backgroundColor: 'var(--color-background-body)',
  },
  board: {
    display: {default: 'grid', [NARROW]: 'block'},
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 18,
    maxWidth: 1240,
    marginInline: 'auto',
  },
  tile: {
    position: 'relative',
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    overflow: 'hidden',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: 'transparent',
    boxShadow: {
      default: '0 1px 2px rgba(0, 0, 0, 0.10), 0 4px 14px rgba(0, 0, 0, 0.08)',
      ':hover': {
        default: '0 1px 2px rgba(0, 0, 0, 0.10), 0 4px 14px rgba(0, 0, 0, 0.08)',
        [HOVER]: '0 2px 4px rgba(0, 0, 0, 0.12), 0 12px 28px rgba(0, 0, 0, 0.18)',
      },
    },
    transitionProperty: 'box-shadow',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  big: {
    gridColumn: 'span 2',
    gridRow: 'span 2',
    borderRadius: {default: 10, [NARROW]: 0},
    cursor: 'default',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.12), 0 18px 48px rgba(0, 0, 0, 0.18)',
  },
  pinned: {position: 'sticky', insetBlockStart: 0, zIndex: 2, maxWidth: 720, marginInline: 'auto', boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)'},
  strip: {
    display: 'flex',
    gap: 10,
    padding: 12,
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  stripTile: {width: 148, flexShrink: 0},

  // ---- readability ----
  read: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: '1fr'},
    columnGap: 18,
    rowGap: 12,
    width: '100%',
    maxWidth: 1240,
    marginInline: 'auto',
    marginBlockStart: {default: 26, [NARROW]: 0},
  },
  readHead: {gridColumn: '1 / -1', margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  check: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  checkArt: {
    display: 'grid',
    placeItems: 'center',
    width: 52,
    height: 40,
    flexShrink: 0,
    borderRadius: 'var(--radius-element)',
    fontSize: 18,
    fontWeight: 650,
    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.3)',
  },
  textColor: (color: string) => ({color}),
  checkText: {flexGrow: 1, minWidth: 0},
  checkName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  checkSay: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  bad: {color: 'var(--color-text-error)', fontWeight: 600},

  // ---- a slide: every size is in slide units, 960 wide ----
  slide: {
    '--u': 'calc(100cqw / 960)',
    containerType: 'inline-size',
    position: 'relative',
    display: 'block',
    width: '100%',
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    lineHeight: 1.3,
    backgroundColor: 'var(--t-paper)',
    color: 'var(--t-ink)',
    fontFamily: 'var(--t-body)',
  },
  slideFill: {aspectRatio: {default: 'auto', [NARROW]: '16 / 9'}, height: {default: '100%', [NARROW]: 'auto'}},
  inner: {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    padding: 'calc(var(--t-pad) * var(--u))',
    gap: 'calc(var(--t-gap) * var(--u))',
  },
  cover: {backgroundColor: 'var(--t-cover)', color: 'var(--t-on-cover)'},
  accentPaper: {backgroundColor: 'var(--t-accent)', color: 'var(--t-on-accent)'},
  secondPaper: {backgroundColor: 'var(--t-second)', color: 'var(--t-on-second)'},
  coverArt: {position: 'absolute', insetInlineEnd: 0, insetBlock: 0, width: '46%', height: '100%'},
  head: {
    display: 'block',
    margin: 0,
    fontFamily: 'var(--t-head)',
    fontWeight: 'var(--t-weight)',
    letterSpacing: 'var(--t-track)',
    lineHeight: 1.04,
    textWrap: 'balance',
  },
  type: (size: number) => ({fontSize: \`calc(\${size} * var(--u) * var(--t-size))\`}),
  faded: {color: 'var(--t-faded)'},
  end: {marginBlockStart: 'auto'},
  mid: {marginBlock: 'auto'},
  half: {width: '54%'},
  coverText: {display: 'flex', flexDirection: 'column', gap: 'calc(var(--t-gap) * var(--u))'},
  row: {display: 'flex', alignItems: 'center', gap: 'calc(var(--t-gap) * 2 * var(--u))'},
  ring: {width: '34%', flexShrink: 0, aspectRatio: '1'},
  bars: {display: 'flex', alignItems: 'flex-end', flexGrow: 1, minHeight: 0, gap: 'calc(var(--t-gap) * var(--u))'},
  bar: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    boxSizing: 'border-box',
    padding: 'calc(14 * var(--u))',
    borderRadius: 'calc(var(--t-radius) * var(--u)) calc(var(--t-radius) * var(--u)) 0 0',
    backgroundColor: 'var(--t-soft)',
    fontWeight: 700,
  },
  barOn: {backgroundColor: 'var(--t-accent)', color: 'var(--t-on-accent)'},
  tall: (share: number) => ({height: \`\${share}%\`}),
  labels: {display: 'flex', gap: 'calc(var(--t-gap) * var(--u))'},
  barLabel: {flexGrow: 1, flexBasis: 0, paddingInlineStart: 'calc(14 * var(--u))'},
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 'calc(var(--t-gap) * var(--u))',
    flexGrow: 1,
    minHeight: 0,
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(8 * var(--u))',
    overflow: 'hidden',
    borderRadius: 'calc(var(--t-radius) * var(--u))',
    backgroundColor: 'var(--t-soft)',
  },
  cardArt: {display: 'block', width: '100%', flexGrow: 1, minHeight: 0},
  cardText: {paddingInline: 'calc(20 * var(--u))', paddingBlockEnd: 'calc(18 * var(--u))'},
  strong: {display: 'block', fontWeight: 700, lineHeight: 1.25},
  block: {display: 'block'},
  steps: {display: 'flex', flexDirection: 'column', gap: 'calc(var(--t-gap) * 0.7 * var(--u))', flexGrow: 1},
  step: {
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(20 * var(--u))',
    flexGrow: 1,
    paddingInline: 'calc(20 * var(--u))',
    borderRadius: 'calc(var(--t-radius) * var(--u))',
    backgroundColor: 'var(--t-soft)',
  },
  stepOn: {backgroundColor: 'var(--t-second)', color: 'var(--t-on-second)'},
  stepWhen: {width: 'calc(130 * var(--u) * var(--t-size))', flexShrink: 0, fontWeight: 700},
  logo: {
    position: 'absolute',
    insetInlineStart: 'calc(var(--t-pad) * var(--u))',
    insetBlockStart: 'calc(var(--t-pad) * var(--u))',
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(10 * var(--u))',
    fontWeight: 700,
  },
  logoSvg: {width: 'calc(30 * var(--u))', height: 'calc(30 * var(--u))'},
  number: {
    position: 'absolute',
    insetInlineEnd: 'calc(26 * var(--u))',
    insetBlockEnd: 'calc(18 * var(--u))',
    fontVariantNumeric: 'tabular-nums',
    opacity: 0.75,
  },
});

// ============= SLIDES =============

function Logo() {
  return (
    <span {...stylex.props(s.logo, s.type(18))}>
      <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.logoSvg)}>
        <path d="M15 2 a13 13 0 1 0 13 13 a10 10 0 0 1 -13 -13 z" fill="currentColor" />
      </svg>
      Nocturne
    </span>
  );
}

function CoverSlide({theme}: {theme: Theme}) {
  const hill = theme.cover === 'accent' ? 'var(--t-ink)' : 'var(--t-accent)';
  return (
    <span {...stylex.props(s.inner, s.cover)}>
      <svg viewBox="0 0 440 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.coverArt)}>
        <circle cx="300" cy="150" r="74" fill="var(--t-second)" />
        <path d="M0 540 Q 90 270 230 326 T 440 290 V540 Z" fill={hill} opacity="0.55" />
        <path d="M40 540 Q 150 392 290 420 T 440 390 V540 Z" fill={hill} />
        <g transform="translate(66 398)">
          <rect width="420" height="58" rx={Math.min(29, 6 + theme.radius)} fill="var(--t-second)" />
          {[0, 1, 2, 3, 4, 5].map(i => (
            <rect key={i} x={28 + i * 60} y="16" width="38" height="20" rx={Math.min(10, theme.radius / 2)} fill="var(--t-cover)" />
          ))}
        </g>
      </svg>
      {theme.hasLogo && <Logo />}
      <span {...stylex.props(s.end, s.half, s.coverText)}>
        <span {...stylex.props(s.head, s.type(76))}>Sleep here, wake there</span>
        <span {...stylex.props(s.block, s.type(22))}>Our plan for night trains in 2027</span>
      </span>
    </span>
  );
}

function NumberSlide() {
  return (
    <span {...stylex.props(s.inner)}>
      <span {...stylex.props(s.row, s.mid)}>
        <svg viewBox="0 0 200 200" aria-hidden="true" {...stylex.props(s.ring)}>
          <circle cx="100" cy="100" r="82" fill="none" stroke="var(--t-soft)" strokeWidth="32" />
          <circle
            cx="100"
            cy="100"
            r="82"
            fill="none"
            stroke="var(--t-accent)"
            strokeWidth="32"
            pathLength="100"
            strokeDasharray="92 100"
            transform="rotate(-90 100 100)"
          />
        </svg>
        <span>
          <span {...stylex.props(s.head, s.type(150))}>92%</span>
          <span {...stylex.props(s.block, s.type(28))}>of riders slept for five hours or more</span>
        </span>
      </span>
    </span>
  );
}

function ChartSlide() {
  const bars = [
    {label: '2023', value: '84k', share: 26},
    {label: '2024', value: '127k', share: 40},
    {label: '2025', value: '160k', share: 50},
    {label: '2026', value: '318k', share: 100},
  ];
  return (
    <span {...stylex.props(s.inner)}>
      <span {...stylex.props(s.head, s.type(44))}>Bookings doubled in a year</span>
      <span {...stylex.props(s.bars)}>
        {bars.map((bar, i) => (
          <span key={bar.label} {...stylex.props(s.bar, s.tall(bar.share), s.type(24), i === 3 && s.barOn)}>
            {bar.value}
          </span>
        ))}
      </span>
      <span {...stylex.props(s.labels)}>
        {bars.map(bar => (
          <span key={bar.label} {...stylex.props(s.barLabel, s.faded, s.type(18))}>
            {bar.label}
          </span>
        ))}
      </span>
    </span>
  );
}

function QuoteSlide() {
  return (
    <span {...stylex.props(s.inner, s.accentPaper)}>
      <span {...stylex.props(s.head, s.mid, s.type(60))}>
        “I went to bed in Lyon and woke up beside the sea.”
      </span>
      <span {...stylex.props(s.block, s.type(20))}>Camille, 34, on the Naples sleeper</span>
    </span>
  );
}

function RoutesSlide() {
  const routes = [
    {name: 'Lyon to Naples', when: 'April'},
    {name: 'Vienna to Gdańsk', when: 'June'},
    {name: 'Porto to Paris', when: 'September'},
  ];
  return (
    <span {...stylex.props(s.inner)}>
      <span {...stylex.props(s.head, s.type(44))}>Three new routes</span>
      <span {...stylex.props(s.cards)}>
        {routes.map((route, i) => (
          <span key={route.name} {...stylex.props(s.card)}>
            <svg viewBox="0 0 260 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.cardArt)}>
              <rect width="260" height="170" fill={i === 1 ? 'var(--t-second)' : i === 2 ? 'var(--t-ink)' : 'var(--t-accent)'} />
              <circle cx={[190, 70, 130][i]} cy={[54, 60, 84][i]} r={[26, 34, 44][i]} fill={i === 1 ? 'var(--t-accent)' : 'var(--t-second)'} />
              <path
                d={['M0 130 Q60 60 130 112 T260 90 V170 H0Z', 'M0 120 L60 80 L120 130 L190 74 L260 124 V170 H0Z', 'M0 134 H260 V170 H0Z'][i]}
                fill={i === 1 ? 'var(--t-ink)' : 'var(--t-paper)'}
                opacity="0.88"
              />
            </svg>
            <span {...stylex.props(s.cardText)}>
              <span {...stylex.props(s.strong, s.type(22))}>{route.name}</span>
              <span {...stylex.props(s.block, s.faded, s.type(18))}>{route.when}</span>
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

function StepsSlide() {
  const steps = [
    ['January', 'Buy 14 sleeping cars'],
    ['March', 'Train 60 night crew'],
    ['April', 'First train leaves Lyon'],
  ];
  return (
    <span {...stylex.props(s.inner)}>
      <span {...stylex.props(s.head, s.type(44))}>Before the summer</span>
      <span {...stylex.props(s.steps)}>
        {steps.map(([when, what], i) => (
          <span key={when} {...stylex.props(s.step, s.type(24), i === 2 && s.stepOn)}>
            <span {...stylex.props(s.stepWhen)}>{when}</span>
            {what}
          </span>
        ))}
      </span>
    </span>
  );
}

const SLIDES: {name: string; Art: (props: {theme: Theme}) => ReactNode}[] = [
  {name: 'Cover', Art: CoverSlide},
  {name: 'One number', Art: NumberSlide},
  {name: 'Quote', Art: QuoteSlide},
  {name: 'Chart', Art: ChartSlide},
  {name: 'Three cards', Art: RoutesSlide},
  {name: 'Steps', Art: StepsSlide},
];

function Slide({index, theme, isBig = false}: {index: number; theme: Theme; isBig?: boolean}) {
  const {Art} = SLIDES[index];
  return (
    <span {...stylex.props(s.slide, isBig && s.slideFill)}>
      <Art theme={theme} />
      {theme.hasNumbers && index > 0 && (
        <span {...stylex.props(s.number, s.type(15), index === 2 && s.accentPaper)}>{index + 1}</span>
      )}
    </span>
  );
}

// ============= PIECES =============

const ROLES: {id: ColorRole; name: string}[] = [
  {id: 'paper', name: 'Paper'},
  {id: 'ink', name: 'Text'},
  {id: 'accent', name: 'Main'},
  {id: 'second', name: 'Second'},
];

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M0 6 a6 6 0 0 1 6 -6 h8 v14 h-14 z" fill="#2B4BD0" />
      <path d="M14 0 h8 a6 6 0 0 1 6 6 v8 h-14 z" fill="#FFB238" />
      <path d="M0 14 h14 v14 h-8 a6 6 0 0 1 -6 -6 z" fill="#E2532F" />
      <circle cx="21" cy="21" r="7" fill="#2C7446" />
    </svg>
  );
}

function sameColors(a: Record<ColorRole, string>, b: Record<ColorRole, string>): boolean {
  return ROLES.every(({id}) => a[id].toUpperCase() === b[id].toUpperCase());
}

/** Moves the main color toward the text color until it can be read on paper. */
function fixAccent(theme: Theme): string {
  const {accent, ink, paper} = theme.colors;
  for (let share = 0.05; share <= 1; share += 0.05) {
    const next = mix(accent, ink, share);
    if (contrast(next, paper) >= 4.5) return next;
  }
  return ink;
}

// ============= PAGE =============

export default function DeckThemeDesigner() {
  const [history, setHistory] = useState<{theme: Theme; field: string}[]>([{theme: START, field: ''}]);
  const [applied, setApplied] = useState<Theme>(START);
  const [big, setBig] = useState(0);
  const [turn, setTurn] = useState(0);
  const isWide = useMediaQuery('(min-width: 1000px)');

  const theme = history[history.length - 1].theme;
  const isApplied = applied === theme;

  /** Dragging one control is one step to undo, however far it moves. */
  function change(field: string, patch: Partial<Theme>) {
    setHistory(all => {
      const last = all[all.length - 1];
      const next = {field, theme: {...last.theme, ...patch}};
      return last.field === field && all.length > 1 && last.theme !== applied
        ? [...all.slice(0, -1), next]
        : [...all, next];
    });
  }

  function paint(role: ColorRole, value: string) {
    change(\`color-\${role}\`, {colors: {...theme.colors, [role]: value.toUpperCase()}});
  }

  const checks = [
    {
      name: 'Text on paper',
      front: theme.colors.ink,
      back: theme.colors.paper,
      fix: undefined,
    },
    {
      name: 'Main on paper',
      front: theme.colors.accent,
      back: theme.colors.paper,
      fix: () => paint('accent', fixAccent(theme)),
    },
    {
      name: 'Text on main',
      front: textOn(theme.colors.accent, theme),
      back: theme.colors.accent,
      fix: () => paint('accent', fixAccent(theme)),
    },
  ];

  const controls = (
    <div {...stylex.props(s.controls)}>
      <section aria-labelledby="set-colors" {...stylex.props(s.set)}>
        <h2 id="set-colors" {...stylex.props(s.h2)}>
          Colors
        </h2>
        <div {...stylex.props(s.palettes)}>
          {PALETTES.map(palette => {
            const isOn = sameColors(palette.colors, theme.colors);
            return (
              <button
                key={palette.name}
                type="button"
                aria-pressed={isOn}
                {...stylex.props(s.palette, isOn && s.on)}
                onClick={() => change(\`palette-\${palette.name}\`, {name: palette.name, colors: palette.colors})}>
                <span {...stylex.props(s.chip, s.paint(palette.colors.paper))}>
                  <span {...stylex.props(s.chipBar, s.chipInk, s.paint(palette.colors.ink))} />
                  <span {...stylex.props(s.chipBar, s.chipAccent, s.paint(palette.colors.accent))} />
                  <span {...stylex.props(s.chipBar, s.chipSecond, s.paint(palette.colors.second))} />
                  <span {...stylex.props(s.chipRing, isOn && s.chipRingOn)} />
                </span>
                {palette.name}
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.wells)}>
          {ROLES.map(role => (
            <label key={role.id} {...stylex.props(s.well)}>
              <span {...stylex.props(s.wellDot, s.paint(theme.colors[role.id]))} />
              <span>
                <span {...stylex.props(s.wellName)}>{role.name}</span>
                <span {...stylex.props(s.wellHex)}>{theme.colors[role.id]}</span>
              </span>
              <input
                type="color"
                aria-label={\`\${role.name} color\`}
                value={theme.colors[role.id].toLowerCase()}
                onChange={event => paint(role.id, event.target.value)}
                {...stylex.props(s.wellInput)}
              />
            </label>
          ))}
        </div>
      </section>

      <section aria-labelledby="set-type" {...stylex.props(s.set)}>
        <h2 id="set-type" {...stylex.props(s.h2)}>
          Type
        </h2>
        <div {...stylex.props(s.pairs)}>
          {(Object.keys(PAIRS) as PairId[]).map(id => {
            const pair = PAIRS[id];
            const isOn = theme.pair === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isOn}
                {...stylex.props(s.pair, isOn && s.pairOn)}
                onClick={() => change(\`pair-\${id}\`, {pair: id})}>
                <span aria-hidden="true" {...stylex.props(s.sample(pair.head, pair.weight, pair.track))}>
                  Ag
                </span>
                {pair.name}
              </button>
            );
          })}
        </div>
        <Slider
          label="Size"
          min={80}
          max={120}
          step={5}
          value={theme.size}
          valueDisplay="text"
          formatValue={value => \`\${value}%\`}
          onChange={(size: number) => change('size', {size})}
        />
      </section>

      <section aria-labelledby="set-shape" {...stylex.props(s.set)}>
        <h2 id="set-shape" {...stylex.props(s.h2)}>
          Shape
        </h2>
        <Slider
          label="Rounded corners"
          min={0}
          max={40}
          step={2}
          value={theme.radius}
          valueDisplay="text"
          formatValue={value => (value === 0 ? 'Square' : \`\${value}\`)}
          onChange={(radius: number) => change('radius', {radius})}
        />
        <div>
          <p {...stylex.props(s.label)}>Space</p>
          <SegmentedControl
            label="Space"
            layout="fill"
            value={theme.density}
            onChange={value => change('density', {density: value as Density})}>
            <SegmentedControlItem value="tight" label="Tight" />
            <SegmentedControlItem value="regular" label="Regular" />
            <SegmentedControlItem value="airy" label="Airy" />
          </SegmentedControl>
        </div>
        <div>
          <p {...stylex.props(s.label)}>Cover color</p>
          <SegmentedControl
            label="Cover color"
            layout="fill"
            value={theme.cover}
            onChange={value => {
              change('cover', {cover: value as Cover});
              setBig(0);
            }}>
            <SegmentedControlItem value="ink" label="Text" />
            <SegmentedControlItem value="accent" label="Main" />
            <SegmentedControlItem value="paper" label="Paper" />
          </SegmentedControl>
        </div>
      </section>

      <section aria-labelledby="set-extras" {...stylex.props(s.set)}>
        <h2 id="set-extras" {...stylex.props(s.h2)}>
          On every slide
        </h2>
        <Switch
          label="Slide numbers"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={theme.hasNumbers}
          onChange={hasNumbers => change('numbers', {hasNumbers})}
        />
        <Switch
          label="Logo on the cover"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={theme.hasLogo}
          onChange={hasLogo => change('logo', {hasLogo})}
        />
        <TextInput label="Theme name" value={theme.name} onChange={name => change('name', {name})} />
      </section>
    </div>
  );

  const readability = (
    <section aria-label="Readability" {...stylex.props(s.read)}>
      <h2 {...stylex.props(s.readHead)}>Can people read it?</h2>
      {checks.map(check => {
        const ratio = contrast(check.front, check.back);
        const verdict = ratio >= 4.5 ? 'Easy to read' : ratio >= 3 ? 'Large text only' : 'Too faint';
        return (
          <div key={check.name} {...stylex.props(s.check)}>
            <span
              aria-hidden="true"
              {...stylex.props(s.checkArt, s.paint(check.back), s.textColor(check.front))}>
              Aa
            </span>
            <span {...stylex.props(s.checkText)}>
              <span {...stylex.props(s.checkName)}>{check.name}</span>
              <span {...stylex.props(s.checkSay, ratio < 4.5 && s.bad)}>
                {verdict}, {ratio.toFixed(1)} to 1
              </span>
            </span>
            {ratio < 4.5 && check.fix && (
              <Button
                label="Fix"
                aria-label={\`Fix \${check.name.toLowerCase()}\`}
                icon={<Icon icon={WandSparklesIcon} size="sm" />}
                onClick={check.fix}
              />
            )}
          </div>
        );
      })}
    </section>
  );

  const rest = SLIDES.map((_, index) => index).filter(index => index !== big);

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>{theme.name || 'Untitled theme'}</h1>
                <p aria-live="polite" {...stylex.props(s.sub)}>
                  {isApplied ? isWide ? 'On all 24 slides of 2027 plan' : 'On all 24 slides' : 'Not on the deck yet'}
                </p>
              </div>
              <IconButton
                label="Undo"
                tooltip="Undo"
                variant="ghost"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                isDisabled={history.length === 1}
                onClick={() => setHistory(all => all.slice(0, -1))}
              />
              <IconButton
                label="Shuffle"
                tooltip="Shuffle"
                variant="ghost"
                icon={<Icon icon={ShuffleIcon} size="sm" />}
                onClick={() => {
                  change(\`shuffle-\${turn}\`, SHUFFLES[turn % SHUFFLES.length]);
                  setTurn(turn + 1);
                }}
              />
              <Button
                label={isApplied ? 'Applied' : isWide ? 'Apply to 24 slides' : 'Apply'}
                variant="primary"
                icon={isApplied && isWide ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
                isDisabled={isApplied}
                onClick={() => setApplied(theme)}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={332} padding={0} role="complementary" label="Theme">
              {controls}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Slides">
            <div {...stylex.props(s.preview)} style={themeVars(theme)}>
              <div {...stylex.props(s.board)}>
                <div
                  role="img"
                  aria-label={\`\${SLIDES[big].name}, large\`}
                  {...stylex.props(s.tile, s.big, !isWide && s.pinned)}>
                  <Slide index={big} theme={theme} isBig />
                </div>
                {isWide ? (
                  rest.map(index => (
                    <button
                      key={index}
                      type="button"
                      aria-label={\`Show \${SLIDES[index].name} large\`}
                      {...stylex.props(s.tile)}
                      onClick={() => setBig(index)}>
                      <Slide index={index} theme={theme} />
                    </button>
                  ))
                ) : (
                  <>
                    <div {...stylex.props(s.strip)}>
                      {rest.map(index => (
                        <button
                          key={index}
                          type="button"
                          aria-label={\`Show \${SLIDES[index].name} large\`}
                          {...stylex.props(s.tile, s.stripTile)}
                          onClick={() => setBig(index)}>
                          <Slide index={index} theme={theme} />
                        </button>
                      ))}
                    </div>
                    {controls}
                    <div {...stylex.props(s.controls)}>{readability}</div>
                  </>
                )}
              </div>
              {isWide && readability}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};