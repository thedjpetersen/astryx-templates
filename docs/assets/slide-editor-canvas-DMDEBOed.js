var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slide Editor: move, size, and restyle the things on a slide by hand.
 *
 * Frame: LayoutHeader (mark, deck, undo and redo, present) | LayoutPanel start
 * 188 (every slide, drawn live) | LayoutContent: the slide, with a bar of
 * things to add under it | LayoutPanel end 284: what is selected, or the slide.
 *
 * Objects drag and resize with the pointer and snap to the edges and middles of
 * the slide and of each other, with a line to show what they met. Double-click
 * text to write in place. Every change, however small, can be undone, and one
 * drag is one step.
 *
 * Responsive contract:
 * - >=1080px: slides, stage, and settings side by side.
 * - <1080px: slides become a strip on top, then the stage, the bar, and the
 *   settings, all in one scroll. Handles keep a finger-sized target.
 *
 * Color: chrome is tokens with one blue for selection, so it never reads as
 * part of a slide. Slides keep the deck's own colors in both schemes.
 *
 * Fixture policy: one launch deck for a folding bike. No clocks, randomness, or
 * network images; every picture is drawn here.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {
  AlignCenterHorizontalIcon,
  AlignCenterIcon,
  AlignCenterVerticalIcon,
  AlignEndHorizontalIcon,
  AlignEndVerticalIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignStartHorizontalIcon,
  AlignStartVerticalIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleIcon,
  CopyIcon,
  ImageIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  SquareIcon,
  Trash2Icon,
  TypeIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';

// ============= DOCUMENT =============

type ArtId = 'bike' | 'folded' | 'street' | 'wheel';
type Align = 'start' | 'center' | 'end';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Positions are in slide units: every slide is 960 by 540. */
interface Obj extends Box {
  id: string;
  kind: 'text' | 'box' | 'circle' | 'picture';
  fill: string;
  opacity: number;
  radius: number;
  text: string;
  size: number;
  isBold: boolean;
  align: Align;
  art: ArtId;
}

interface SlideDoc {
  id: string;
  paper: string;
  objects: Obj[];
}

const TANGERINE = '#FF5B22';
const INK = '#1C1613';
const SHELL = '#FFF0E4';
const SKY = '#BCDDF2';
const NAVY = '#1E3A5C';
const WHITE = '#FFFFFF';
const DECK_COLORS = [
  {name: 'Tangerine', value: TANGERINE},
  {name: 'Ink', value: INK},
  {name: 'Navy', value: NAVY},
  {name: 'Sky', value: SKY},
  {name: 'Shell', value: SHELL},
  {name: 'White', value: WHITE},
];

function make(id: string, kind: Obj['kind'], box: [number, number, number, number], more: Partial<Obj>): Obj {
  const [x, y, w, h] = box;
  return {
    id,
    kind,
    x,
    y,
    w,
    h,
    fill: INK,
    opacity: 100,
    radius: 0,
    text: '',
    size: 24,
    isBold: false,
    align: 'start',
    art: 'bike',
    ...more,
  };
}

const DECK: SlideDoc[] = [
  {
    id: 's1',
    paper: TANGERINE,
    objects: [
      make('s1a', 'circle', [520, 40, 460, 460], {fill: SHELL}),
      make('s1b', 'picture', [500, 170, 420, 290], {fill: 'none', art: 'bike'}),
      make('s1c', 'text', [60, 170, 460, 170], {text: 'A bike for\\nthe last mile', size: 72, isBold: true}),
      make('s1d', 'text', [62, 360, 400, 34], {text: 'Spring launch plan', size: 24}),
      make('s1e', 'text', [60, 56, 200, 34], {text: 'Tern One', size: 24, isBold: true}),
    ],
  },
  {
    id: 's2',
    paper: SKY,
    objects: [
      make('s2a', 'picture', [0, 250, 960, 290], {fill: 'none', art: 'street'}),
      make('s2b', 'text', [60, 60, 800, 130], {
        text: 'Most trips in town are\\nunder three miles',
        size: 54,
        isBold: true,
        fill: NAVY,
      }),
    ],
  },
  {
    id: 's3',
    paper: SHELL,
    objects: [
      make('s3a', 'text', [60, 60, 520, 64], {text: 'Folds in eight seconds', size: 46, isBold: true}),
      make('s3b', 'box', [60, 160, 400, 320], {fill: SKY, radius: 24}),
      make('s3c', 'picture', [90, 186, 340, 236], {fill: 'none', art: 'bike'}),
      make('s3d', 'box', [500, 160, 400, 320], {fill: TANGERINE, radius: 24}),
      make('s3e', 'picture', [572, 180, 256, 236], {fill: 'none', art: 'folded'}),
      make('s3f', 'text', [84, 432, 200, 32], {text: 'Riding', size: 22, isBold: true, fill: NAVY}),
      make('s3g', 'text', [524, 432, 200, 32], {text: 'In your hand', size: 22, isBold: true}),
    ],
  },
  {
    id: 's4',
    paper: WHITE,
    objects: [
      make('s4a', 'text', [60, 60, 700, 64], {text: 'Four cities, one month', size: 46, isBold: true}),
      make('s4b', 'box', [60, 170, 198, 290], {fill: TANGERINE, radius: 20}),
      make('s4c', 'box', [274, 170, 198, 290], {fill: SKY, radius: 20}),
      make('s4d', 'box', [488, 170, 198, 290], {fill: SHELL, radius: 20}),
      make('s4e', 'box', [702, 170, 198, 290], {fill: NAVY, radius: 20}),
      make('s4f', 'text', [80, 190, 160, 70], {text: 'Lisbon\\nMay 4', size: 24, isBold: true}),
      make('s4g', 'text', [294, 190, 160, 70], {text: 'Ghent\\nMay 11', size: 24, isBold: true, fill: NAVY}),
      make('s4h', 'text', [508, 190, 160, 70], {text: 'Kyoto\\nMay 18', size: 24, isBold: true}),
      make('s4i', 'text', [722, 190, 160, 70], {text: 'Oakland\\nMay 25', size: 24, isBold: true, fill: WHITE}),
    ],
  },
  {
    id: 's5',
    paper: NAVY,
    objects: [
      make('s5a', 'picture', [560, 100, 340, 340], {fill: 'none', art: 'wheel'}),
      make('s5b', 'text', [60, 190, 500, 150], {
        text: 'Ride one\\non May 4',
        size: 68,
        isBold: true,
        fill: WHITE,
      }),
      make('s5c', 'text', [62, 356, 420, 34], {text: 'Praça do Comércio, 10 in the morning', size: 22, fill: SKY}),
    ],
  },
];

// ============= PICTURES =============

const ART: Record<ArtId, {name: string; draw: ReactNode; box: string}> = {
  bike: {
    name: 'Bike',
    box: '0 0 340 236',
    draw: (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="66" cy="172" r="46" stroke={INK} strokeWidth="9" />
        <circle cx="272" cy="172" r="46" stroke={INK} strokeWidth="9" />
        <circle cx="66" cy="172" r="7" fill={INK} />
        <circle cx="272" cy="172" r="7" fill={INK} />
        <path d="M66 172 L134 132 L238 120" stroke={NAVY} strokeWidth="15" />
        <path d="M66 172 L142 178 L134 132" stroke={NAVY} strokeWidth="8" />
        <path d="M134 132 L114 50" stroke={INK} strokeWidth="8" />
        <path d="M92 48 h46" stroke={INK} strokeWidth="13" />
        <path d="M272 172 L238 120 L222 32" stroke={NAVY} strokeWidth="11" />
        <path d="M222 32 l-20 -8 M222 32 l24 -10" stroke={INK} strokeWidth="9" />
        <circle cx="142" cy="178" r="15" stroke={INK} strokeWidth="6" />
        <path d="M142 178 l22 20 M156 200 h18" stroke={INK} strokeWidth="6" />
      </g>
    ),
  },
  folded: {
    name: 'Folded bike',
    box: '0 0 280 250',
    draw: (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="164" cy="176" r="46" stroke={INK} strokeWidth="9" />
        <circle cx="108" cy="182" r="46" stroke={INK} strokeWidth="9" />
        <circle cx="108" cy="182" r="7" fill={INK} />
        <path d="M108 182 L176 132 L128 100" stroke={SHELL} strokeWidth="15" />
        <path d="M128 100 L196 176" stroke={SHELL} strokeWidth="11" />
        <path d="M176 132 L176 62" stroke={INK} strokeWidth="8" />
        <path d="M154 58 h46" stroke={INK} strokeWidth="13" />
        <path d="M196 176 L210 96 l16 -6" stroke={INK} strokeWidth="8" />
        <circle cx="136" cy="196" r="14" stroke={INK} strokeWidth="6" />
      </g>
    ),
  },
  street: {
    name: 'Street',
    box: '0 0 960 290',
    draw: (
      <g>
        {[
          [0, 120, 110, '#8FBEDD'],
          [118, 70, 96, '#A5CCE6'],
          [222, 140, 130, '#8FBEDD'],
          [360, 40, 104, '#7FB2D4'],
          [472, 110, 140, '#A5CCE6'],
          [620, 64, 92, '#8FBEDD'],
          [720, 126, 124, '#7FB2D4'],
          [852, 88, 108, '#A5CCE6'],
        ].map(([x, y, w, color]) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height="200" fill={String(color)} />
            {[0, 1, 2].map(i => (
              <rect key={i} x={Number(x) + 16 + i * 28} y={Number(y) + 20} width="14" height="20" fill={SHELL} opacity="0.8" />
            ))}
          </g>
        ))}
        <rect y="236" width="960" height="54" fill={NAVY} />
        <path d="M0 263 H960" stroke={SHELL} strokeWidth="4" strokeDasharray="36 26" />
        <g transform="translate(560 128) scale(0.62)" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="66" cy="172" r="46" stroke={INK} strokeWidth="10" fill={SHELL} />
          <circle cx="272" cy="172" r="46" stroke={INK} strokeWidth="10" fill={SHELL} />
          <path d="M66 172 L134 132 L238 120" stroke={TANGERINE} strokeWidth="18" />
          <path d="M134 132 L114 50 M92 48 h46" stroke={INK} strokeWidth="11" />
          <path d="M272 172 L238 120 L222 32" stroke={TANGERINE} strokeWidth="13" />
          <path d="M202 24 L222 32 l24 -10" stroke={INK} strokeWidth="10" />
        </g>
      </g>
    ),
  },
  wheel: {
    name: 'Wheel',
    box: '0 0 340 340',
    draw: (
      <g fill="none">
        <circle cx="170" cy="170" r="152" stroke={TANGERINE} strokeWidth="26" />
        <circle cx="170" cy="170" r="128" stroke={SKY} strokeWidth="6" />
        {Array.from({length: 18}, (_, i) => (
          <path key={i} d="M170 170 V44" stroke={SKY} strokeWidth="3" transform={\`rotate(\${i * 20} 170 170)\`} />
        ))}
        <circle cx="170" cy="170" r="20" fill={TANGERINE} />
      </g>
    ),
  },
};

// ============= GEOMETRY =============

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const CORNERS: Handle[] = ['nw', 'ne', 'se', 'sw'];
const SMALLEST = 16;

interface Guides {
  x?: number;
  y?: number;
}

/** The nearest line any of these edges could move to, if one is close enough. */
function snap(edges: number[], lines: number[], reach: number): {shift: number; line: number} | undefined {
  let best: {shift: number; line: number} | undefined;
  for (const edge of edges) {
    for (const line of lines) {
      const shift = line - edge;
      if (Math.abs(shift) <= reach && (!best || Math.abs(shift) < Math.abs(best.shift))) best = {shift, line};
    }
  }
  return best;
}

function linesFor(slide: SlideDoc, id: string): {x: number[]; y: number[]} {
  const x = [0, 60, 480, 900, 960];
  const y = [0, 60, 270, 480, 540];
  for (const obj of slide.objects) {
    if (obj.id === id) continue;
    x.push(obj.x, obj.x + obj.w / 2, obj.x + obj.w);
    y.push(obj.y, obj.y + obj.h / 2, obj.y + obj.h);
  }
  return {x, y};
}

function moved(from: Box, dx: number, dy: number, lines: {x: number[]; y: number[]}, reach: number) {
  const x = from.x + dx;
  const y = from.y + dy;
  const sx = snap([x, x + from.w / 2, x + from.w], lines.x, reach);
  const sy = snap([y, y + from.h / 2, y + from.h], lines.y, reach);
  const box: Box = {...from, x: Math.round(x + (sx?.shift ?? 0)), y: Math.round(y + (sy?.shift ?? 0))};
  const guides: Guides = {x: sx?.line, y: sy?.line};
  return {box, guides};
}

function resized(
  from: Box,
  handle: Handle,
  dx: number,
  dy: number,
  lines: {x: number[]; y: number[]},
  reach: number,
) {
  let [left, right, top, bottom] = [from.x, from.x + from.w, from.y, from.y + from.h];
  const guides: Guides = {};
  if (handle.includes('w') || handle.includes('e')) {
    const isLeft = handle.includes('w');
    const edge = (isLeft ? left : right) + dx;
    const hit = snap([edge], lines.x, reach);
    guides.x = hit?.line;
    if (isLeft) left = Math.min(edge + (hit?.shift ?? 0), right - SMALLEST);
    else right = Math.max(edge + (hit?.shift ?? 0), left + SMALLEST);
  }
  if (handle.includes('n') || handle.includes('s')) {
    const isTop = handle.includes('n');
    const edge = (isTop ? top : bottom) + dy;
    const hit = snap([edge], lines.y, reach);
    guides.y = hit?.line;
    if (isTop) top = Math.min(edge + (hit?.shift ?? 0), bottom - SMALLEST);
    else bottom = Math.max(edge + (hit?.shift ?? 0), top + SMALLEST);
  }
  const box: Box = {
    x: Math.round(left),
    y: Math.round(top),
    w: Math.round(right - left),
    h: Math.round(bottom - top),
  };
  return {box, guides};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 639px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F5EFF, #7DA2FF)',
  '--color-text-accent': 'light-dark(#1F5EFF, #8FB0FF)',
  '--color-icon-accent': 'light-dark(#1F5EFF, #8FB0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #071434)',
  '--color-accent-muted': 'light-dark(#E6EDFF, #22304F)',
  '--color-background-body': 'light-dark(#EDEEF1, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1E22)',
  '--color-border': 'light-dark(#E1E2E7, #33353B)',
} as CSSProperties;

/** Selection is drawn over slides, which do not change with the scheme. */
const SELECT = '#1F5EFF';
const GUIDE = '#E5178F';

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
  header: {display: 'flex', alignItems: 'center', gap: 6, height: 56, paddingInline: {default: 16, [PHONE]: 12}},
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 6},
  h1: {
    margin: 0,
    flexGrow: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  // ---- slides ----
  film: {
    display: 'flex',
    flexDirection: {default: 'column', [NARROW]: 'row'},
    alignItems: {default: 'stretch', [NARROW]: 'flex-start'},
    gap: 12,
    padding: {default: 14, [NARROW]: 12},
    overflowX: {default: 'visible', [NARROW]: 'auto'},
    scrollbarWidth: 'none',
    backgroundColor: 'var(--color-background-surface)',
  },
  frame: {
    position: 'relative',
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: {default: '18px 1fr', [NARROW]: '1fr'},
    columnGap: 6,
    width: {default: 'auto', [NARROW]: 124},
  },
  frameNo: {
    display: {default: 'block', [NARROW]: 'none'},
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  frameNoOn: {color: 'var(--color-text-primary)', fontWeight: 650},
  thumb: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    overflow: 'hidden',
    cursor: 'pointer',
    textAlign: 'start',
    backgroundColor: 'transparent',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': {default: '0 0 0 1px var(--color-border)', [HOVER]: '0 0 0 2px var(--color-border-emphasized)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  thumbOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  frameMenu: {
    position: 'absolute',
    insetInlineEnd: 5,
    insetBlockEnd: 5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
  },
  addSlide: {paddingInlineStart: {default: 24, [NARROW]: 0}},

  // ---- paper: every size inside is in slide units, 960 wide ----
  paper: {
    '--u': 'calc(100cqw / 960)',
    containerType: 'inline-size',
    position: 'relative',
    display: 'block',
    width: '100%',
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    fontFamily: 'Figtree, "Helvetica Neue", Arial, sans-serif',
  },
  paint: (color: string) => ({backgroundColor: color}),
  place: (x: number, y: number, w: number, h: number) => ({
    insetInlineStart: \`\${(x / 960) * 100}%\`,
    insetBlockStart: \`\${(y / 540) * 100}%\`,
    width: \`\${(w / 960) * 100}%\`,
    height: \`\${(h / 540) * 100}%\`,
  }),
  obj: {position: 'absolute', display: 'block'},
  see: (opacity: number) => ({opacity: opacity / 100}),
  round: (radius: number) => ({borderRadius: \`calc(\${radius} * var(--u))\`}),
  circle: {borderRadius: '50%'},
  art: {display: 'block', width: '100%', height: '100%'},
  words: {
    whiteSpace: 'pre-wrap',
    lineHeight: 1.08,
    overflowWrap: 'break-word',
  },
  type: (size: number, color: string, align: Align, weight: number) => ({
    fontSize: \`calc(\${size} * var(--u))\`,
    letterSpacing: size > 36 ? '-0.025em' : '0',
    color,
    textAlign: align,
    fontWeight: weight,
  }),
  hidden: {visibility: 'hidden'},

  // ---- stage ----
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    minHeight: {default: '100%', [NARROW]: 0},
    boxSizing: 'border-box',
    gap: 20,
    paddingInline: {default: 40, [PHONE]: 12},
    paddingBlock: {default: 24, [NARROW]: 16},
    backgroundColor: 'var(--color-background-body)',
  },
  center: {display: 'flex', flexDirection: 'column', justifyContent: 'center', flexGrow: 1, width: '100%', maxWidth: 1040},
  sheet: {position: 'relative', width: '100%', userSelect: 'none', WebkitUserSelect: 'none'},
  sheetPaper: {
    borderRadius: 4,
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(15, 20, 40, 0.14), 0 16px 44px rgba(15, 20, 40, 0.16)',
  },
  over: {position: 'absolute', inset: 0, containerType: 'inline-size', '--u': 'calc(100cqw / 960)'},
  hit: {
    position: 'absolute',
    cursor: 'pointer',
    touchAction: 'manipulation',
    boxShadow: {default: 'none', ':hover': {default: 'none', [HOVER]: \`0 0 0 1.5px \${SELECT}\`}},
    outline: {default: 'none', ':focus-visible': \`2px solid \${SELECT}\`},
    outlineOffset: 2,
  },
  hitOn: {cursor: 'move', touchAction: 'none', boxShadow: \`0 0 0 2px \${SELECT}\`},
  ring: {position: 'absolute', pointerEvents: 'none', zIndex: 2},
  handle: {
    position: 'absolute',
    width: 11,
    height: 11,
    boxSizing: 'border-box',
    marginInlineStart: -5.5,
    marginBlockStart: -5.5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    boxShadow: \`0 0 0 1.5px \${SELECT}, 0 1px 3px rgba(0, 0, 0, 0.3)\`,
    pointerEvents: 'auto',
    touchAction: 'none',
    '::after': {content: '""', position: 'absolute', inset: {default: -5, [NARROW]: -13}},
  },
  handleAt: (x: string, y: string, cursor: string) => ({insetInlineStart: x, insetBlockStart: y, cursor}),
  sizeTag: {
    position: 'absolute',
    insetBlockStart: 'calc(100% + 12px)',
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    paddingInline: 7,
    borderRadius: 5,
    backgroundColor: SELECT,
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  guideX: {position: 'absolute', insetBlock: -14, width: 1.5, marginInlineStart: -0.75, backgroundColor: GUIDE, pointerEvents: 'none', zIndex: 3},
  guideY: {position: 'absolute', insetInline: -14, height: 1.5, marginBlockStart: -0.75, backgroundColor: GUIDE, pointerEvents: 'none', zIndex: 3},
  guideXAt: (x: number) => ({insetInlineStart: \`\${(x / 960) * 100}%\`}),
  guideYAt: (y: number) => ({insetBlockStart: \`\${(y / 540) * 100}%\`}),
  write: {
    position: 'absolute',
    userSelect: 'text',
    WebkitUserSelect: 'text',
    zIndex: 4,
    boxSizing: 'border-box',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    fontFamily: 'Figtree, "Helvetica Neue", Arial, sans-serif',
    boxShadow: \`0 0 0 2px \${SELECT}\`,
    outline: 'none',
  },

  // ---- add bar ----
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)',
  },

  // ---- settings ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 22,
    padding: 16,
    paddingBlockEnd: 32,
    backgroundColor: 'var(--color-background-surface)',
  },
  sideTop: {display: 'flex', alignItems: 'center', gap: 2, marginInlineEnd: -6},
  h2: {
    margin: 0,
    flexGrow: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  set: {display: 'flex', flexDirection: 'column', gap: 10},
  label: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  aligns: {display: 'flex', justifyContent: 'space-between', marginInline: -4},
  nums: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  num: {
    display: 'grid',
    gridTemplateColumns: '26px 1fr',
    alignItems: 'center',
    height: 34,
    borderRadius: 'var(--radius-element)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    outline: {default: 'none', ':focus-within': '2px solid var(--color-accent)'},
    outlineOffset: -1,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  numName: {textAlign: 'center'},
  numInput: {
    width: '100%',
    minWidth: 0,
    height: '100%',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    appearance: 'textfield',
  },
  swatches: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6},
  swatch: {
    position: 'relative',
    display: 'block',
    width: '100%',
    aspectRatio: '1',
    padding: 0,
    borderWidth: 0,
    borderRadius: '50%',
    cursor: 'pointer',
    boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.4)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)', ':focus-within': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  swatchOn: {
    boxShadow:
      'inset 0 0 0 1px rgba(128, 128, 128, 0.4), 0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)',
  },
  swatchAny: {
    backgroundImage: 'conic-gradient(#F2553D, #F5C33B, #57B65F, #3FA7E0, #7A5BE0, #E0559B, #F2553D)',
  },
  colorInput: {position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, padding: 0, borderWidth: 0, cursor: 'pointer'},
  layers: {listStyle: 'none', margin: 0, marginInline: -8, padding: 0},
  layer: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 36,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  layerOn: {backgroundColor: 'var(--color-accent-muted)'},
  layerName: {minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},

  // ---- present ----
  show: {
    position: 'fixed',
    inset: 0,
    zIndex: 50,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: '#000000',
    color: '#FFFFFF',
    colorScheme: 'dark',
    outline: 'none',
  },
  showSlide: {width: 'min(100vw, calc(100dvh * 16 / 9))', cursor: 'pointer'},
  showBar: {
    position: 'absolute',
    insetBlockEnd: 16,
    insetInlineEnd: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    paddingInlineStart: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(24, 24, 28, 0.86)',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="1" y="3" width="26" height="22" rx="6" fill="#FF5B22" />
      <circle cx="9.5" cy="17" r="4.5" fill="none" stroke="#FFF0E4" strokeWidth="2.4" />
      <circle cx="18.5" cy="17" r="4.5" fill="none" stroke="#FFF0E4" strokeWidth="2.4" />
      <path d="M9.5 17 L13 10.5 h5 l0.5 6.5" fill="none" stroke="#FFF0E4" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

function nameOf(obj: Obj): string {
  if (obj.kind === 'text') return obj.text.replace(/\\n/g, ' ') || 'Empty text';
  if (obj.kind === 'picture') return ART[obj.art].name;
  return obj.kind === 'box' ? 'Box' : 'Circle';
}

const KIND_ICON = {text: TypeIcon, box: SquareIcon, circle: CircleIcon, picture: ImageIcon};

function ObjView({obj, isHidden = false}: {obj: Obj; isHidden?: boolean}) {
  if (obj.kind === 'text') {
    return (
      <span
        {...stylex.props(
          s.obj,
          s.words,
          s.place(obj.x, obj.y, obj.w, obj.h),
          s.see(obj.opacity),
          s.type(obj.size, obj.fill, obj.align, obj.isBold ? 700 : 400),
          isHidden && s.hidden,
        )}>
        {obj.text}
      </span>
    );
  }
  if (obj.kind === 'picture') {
    return (
      <span {...stylex.props(s.obj, s.place(obj.x, obj.y, obj.w, obj.h), s.see(obj.opacity))}>
        <svg viewBox={ART[obj.art].box} aria-hidden="true" {...stylex.props(s.art)}>
          {ART[obj.art].draw}
        </svg>
      </span>
    );
  }
  return (
    <span
      {...stylex.props(
        s.obj,
        s.place(obj.x, obj.y, obj.w, obj.h),
        s.paint(obj.fill),
        s.see(obj.opacity),
        obj.kind === 'box' && s.round(obj.radius),
        obj.kind === 'circle' && s.circle,
      )}
    />
  );
}

function Paper({slide, writing}: {slide: SlideDoc; writing?: string | null}) {
  return (
    <span {...stylex.props(s.paper, s.paint(slide.paper))}>
      {slide.objects.map(obj => (
        <ObjView key={obj.id} obj={obj} isHidden={obj.id === writing} />
      ))}
    </span>
  );
}

function Num({name, label, value, onChange}: {name: string; label: string; value: number; onChange: (value: number) => void}) {
  return (
    <label {...stylex.props(s.num)}>
      <span aria-hidden="true" {...stylex.props(s.numName)}>
        {name}
      </span>
      <input
        type="number"
        aria-label={label}
        value={value}
        onChange={event => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
        {...stylex.props(s.numInput)}
      />
    </label>
  );
}

function isDeckColor(value: string): boolean {
  return DECK_COLORS.some(color => color.value === value);
}

function Colors({label, value, onChange}: {label: string; value: string; onChange: (value: string) => void}) {
  const isCustom = !isDeckColor(value);
  return (
    <div role="group" aria-label={label} {...stylex.props(s.swatches)}>
      {DECK_COLORS.map(color => (
        <button
          key={color.value}
          type="button"
          title={color.name}
          aria-label={color.name}
          aria-pressed={value === color.value}
          {...stylex.props(s.swatch, s.paint(color.value), value === color.value && s.swatchOn)}
          onClick={() => onChange(color.value)}
        />
      ))}
      <label title="Any color" {...stylex.props(s.swatch, s.swatchAny, isCustom && s.swatchOn)}>
        <input
          type="color"
          aria-label="Any color"
          value={value.toLowerCase()}
          onChange={event => onChange(event.target.value.toUpperCase())}
          {...stylex.props(s.colorInput)}
        />
      </label>
    </div>
  );
}

function handleSpot(handle: Handle): [string, string, string] {
  const x = handle.includes('w') ? '0%' : handle.includes('e') ? '100%' : '50%';
  const y = handle.includes('n') ? '0%' : handle.includes('s') ? '100%' : '50%';
  return [x, y, \`\${handle}-resize\`];
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, [role="radio"], [role="menu"]') !== null;
}

interface Gesture {
  id: string;
  handle?: Handle;
  from: Box;
  startX: number;
  startY: number;
  scale: number;
  key: string;
}

// ============= PAGE =============

export default function SlideEditorCanvas() {
  const [deck, setDeck] = useState(DECK);
  const [past, setPast] = useState<SlideDoc[][]>([]);
  const [future, setFuture] = useState<SlideDoc[][]>([]);
  const [at, setAt] = useState(2);
  const [chosen, setChosen] = useState<string | null>('s3a');
  const [writing, setWriting] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guides>({});
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [isShowing, setIsShowing] = useState(false);
  const lastKey = useRef('');
  const made = useRef(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery('(min-width: 1080px)');

  const index = Math.min(at, deck.length - 1);
  const slide = deck[index];
  const obj = slide.objects.find(item => item.id === chosen);

  /** Edits that share a key, like one drag or one slider, undo together. */
  function edit(key: string, next: SlideDoc[]) {
    if (key !== lastKey.current) {
      setPast(all => [...all, deck]);
      lastKey.current = key;
    }
    setFuture([]);
    setDeck(next);
  }

  function editSlide(key: string, change: (slide: SlideDoc) => SlideDoc) {
    edit(
      key,
      deck.map(item => (item.id === slide.id ? change(item) : item)),
    );
  }

  function editObj(key: string, id: string, patch: Partial<Obj>) {
    editSlide(\`\${key}-\${id}\`, item => ({
      ...item,
      objects: item.objects.map(one => (one.id === id ? {...one, ...patch} : one)),
    }));
  }

  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    setFuture([deck, ...future]);
    setDeck(last);
    setWriting(null);
    lastKey.current = '';
  }

  function redo() {
    const [next, ...rest] = future;
    if (!next) return;
    setFuture(rest);
    setPast([...past, deck]);
    setDeck(next);
    lastKey.current = '';
  }

  function newId(): string {
    made.current += 1;
    return \`new\${made.current}\`;
  }

  function goTo(next: number) {
    if (next < 0 || next >= deck.length) return;
    setAt(next);
    setChosen(null);
    setWriting(null);
  }

  function add(kind: Obj['kind'], art: ArtId = 'bike') {
    const id = newId();
    const shift = (made.current % 5) * 12;
    const box: Record<Obj['kind'], [number, number, number, number]> = {
      text: [330 + shift, 240 + shift, 300, 52],
      box: [380 + shift, 170 + shift, 200, 200],
      circle: [380 + shift, 170 + shift, 200, 200],
      picture: [310 + shift, 150 + shift, 340, 240],
    };
    const isDark = slide.paper === NAVY || slide.paper === INK;
    const fill = kind === 'text' ? (isDark ? WHITE : INK) : slide.paper === TANGERINE ? NAVY : TANGERINE;
    editSlide(\`add-\${id}\`, item => ({
      ...item,
      objects: [
        ...item.objects,
        make(id, kind, box[kind], {fill, art, text: kind === 'text' ? 'New text' : '', size: 40, isBold: true}),
      ],
    }));
    setChosen(id);
    setWriting(kind === 'text' ? id : null);
  }

  function copy(source: Obj) {
    const id = newId();
    editSlide(\`copy-\${id}\`, item => ({
      ...item,
      objects: [...item.objects, {...source, id, x: source.x + 24, y: source.y + 24}],
    }));
    setChosen(id);
  }

  function remove(id: string) {
    editSlide(\`remove-\${id}\`, item => ({...item, objects: item.objects.filter(one => one.id !== id)}));
    setChosen(null);
    setWriting(null);
  }

  function restack(id: string, by: 1 | -1) {
    const from = slide.objects.findIndex(one => one.id === id);
    const to = from + by;
    if (to < 0 || to >= slide.objects.length) return;
    const next = [...slide.objects];
    [next[from], next[to]] = [next[to], next[from]];
    editSlide(\`stack-\${past.length}\`, item => ({...item, objects: next}));
  }

  function addSlide() {
    const id = newId();
    const next = [...deck];
    next.splice(index + 1, 0, {
      id,
      paper: SHELL,
      objects: [make(\`\${id}t\`, 'text', [60, 60, 700, 64], {text: 'New slide', size: 46, isBold: true})],
    });
    edit(\`slide-\${id}\`, next);
    setAt(index + 1);
    setChosen(null);
  }

  function copySlide() {
    const id = newId();
    const next = [...deck];
    next.splice(index + 1, 0, {
      ...slide,
      id,
      objects: slide.objects.map(one => ({...one, id: \`\${id}-\${one.id}\`})),
    });
    edit(\`slide-\${id}\`, next);
    goTo(index);
    setAt(index + 1);
  }

  function moveSlide(by: 1 | -1) {
    const next = [...deck];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    edit(\`order-\${past.length}\`, next);
    setAt(index + by);
  }

  function removeSlide() {
    edit(
      \`drop-\${slide.id}\`,
      deck.filter(item => item.id !== slide.id),
    );
    setAt(Math.max(0, index - 1));
    setChosen(null);
  }

  function begin(event: ReactPointerEvent<HTMLElement>, target: Obj, handle?: Handle) {
    if (event.button !== 0 || !sheetRef.current) return;
    event.stopPropagation();
    setChosen(target.id);
    if (writing && writing !== target.id) setWriting(null);
    sheetRef.current.setPointerCapture(event.pointerId);
    made.current += 1;
    setGesture({
      id: target.id,
      handle,
      from: {x: target.x, y: target.y, w: target.w, h: target.h},
      startX: event.clientX,
      startY: event.clientY,
      scale: 960 / sheetRef.current.getBoundingClientRect().width,
      key: \`drag\${made.current}\`,
    });
  }

  function drag(event: ReactPointerEvent<HTMLElement>) {
    if (!gesture) return;
    const rawX = event.clientX - gesture.startX;
    const rawY = event.clientY - gesture.startY;
    // A click is not a drag: let go of tiny movements until one has started.
    if (Math.hypot(rawX, rawY) < 3 && !lastKey.current.startsWith(gesture.key)) return;
    const lines = event.altKey ? {x: [], y: []} : linesFor(slide, gesture.id);
    const reach = 6 * gesture.scale;
    const dx = rawX * gesture.scale;
    const dy = rawY * gesture.scale;
    const {box, guides: met} = gesture.handle
      ? resized(gesture.from, gesture.handle, dx, dy, lines, reach)
      : moved(gesture.from, dx, dy, lines, reach);
    setGuides(met);
    editObj(gesture.key, gesture.id, box);
  }

  function finish() {
    setGesture(null);
    setGuides({});
    lastKey.current = '';
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const isMod = event.metaKey || event.ctrlKey;
      if (isShowing) {
        if (event.key === 'Escape') setIsShowing(false);
        else if (event.key === 'ArrowRight' || event.key === ' ') goTo(index + 1);
        else if (event.key === 'ArrowLeft') goTo(index - 1);
        else return;
        event.preventDefault();
        return;
      }
      if (isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (isMod && key === 'z') {
        if (event.shiftKey) redo();
        else undo();
      } else if (isMod && key === 'd' && obj) {
        copy(obj);
      } else if (isMod) {
        return;
      } else if (key === 'escape') {
        setChosen(null);
      } else if (key === 't') {
        add('text');
      } else if (key === 'r') {
        add('box');
      } else if (key === 'o') {
        add('circle');
      } else if (obj && (key === 'delete' || key === 'backspace')) {
        remove(obj.id);
      } else if (obj?.kind === 'text' && key === 'enter') {
        setWriting(obj.id);
      } else if (obj && key.startsWith('arrow')) {
        const step = event.shiftKey ? 10 : 1;
        const dx = key === 'arrowright' ? step : key === 'arrowleft' ? -step : 0;
        const dy = key === 'arrowdown' ? step : key === 'arrowup' ? -step : 0;
        editObj('nudge', obj.id, {x: obj.x + dx, y: obj.y + dy});
      } else {
        return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const film = (
    <div {...stylex.props(s.film)}>
      {deck.map((item, i) => {
        const isOn = i === index;
        return (
          <div key={item.id} {...stylex.props(s.frame)}>
            <span {...stylex.props(s.frameNo, isOn && s.frameNoOn)}>{i + 1}</span>
            <button
              type="button"
              aria-label={\`Slide \${i + 1}\`}
              aria-current={isOn ? 'true' : undefined}
              {...stylex.props(s.thumb, isOn && s.thumbOn)}
              onClick={() => goTo(i)}>
              <Paper slide={item} />
            </button>
            {isOn && (
              <span {...stylex.props(s.frameMenu)}>
                <MoreMenu
                  label={\`Slide \${i + 1} actions\`}
                  size="sm"
                  variant="secondary"
                  items={[
                    {label: 'Duplicate', icon: CopyIcon, onClick: copySlide},
                    {
                      label: 'Move earlier',
                      icon: ArrowUpIcon,
                      isDisabled: i === 0,
                      onClick: () => moveSlide(-1),
                    },
                    {
                      label: 'Move later',
                      icon: ArrowDownIcon,
                      isDisabled: i === deck.length - 1,
                      onClick: () => moveSlide(1),
                    },
                    {type: 'divider'},
                    {label: 'Delete', icon: Trash2Icon, isDisabled: deck.length === 1, onClick: removeSlide},
                  ]}
                />
              </span>
            )}
          </div>
        );
      })}
      <div {...stylex.props(s.addSlide)}>
        <Button
          label="Add slide"
          width={isWide ? '100%' : undefined}
          icon={<Icon icon={PlusIcon} size="sm" />}
          onClick={addSlide}
        />
      </div>
    </div>
  );

  const bar = (
    <div role="toolbar" aria-label="Add to this slide" {...stylex.props(s.bar)}>
      <Button
        label="Text"
        variant="ghost"
        tooltip="Add text (T)"
        icon={<Icon icon={TypeIcon} size="sm" />}
        onClick={() => add('text')}
      />
      <Button
        label="Box"
        variant="ghost"
        tooltip="Add a box (R)"
        icon={<Icon icon={SquareIcon} size="sm" />}
        onClick={() => add('box')}
      />
      <Button
        label="Circle"
        variant="ghost"
        tooltip="Add a circle (O)"
        isIconOnly={!isWide}
        icon={<Icon icon={CircleIcon} size="sm" />}
        onClick={() => add('circle')}
      />
      <DropdownMenu
        placement="above"
        button={{label: 'Picture', variant: 'ghost', icon: <Icon icon={ImageIcon} size="sm" />}}
        items={(Object.keys(ART) as ArtId[]).map(id => ({
          label: ART[id].name,
          onClick: () => add('picture', id),
        }))}
      />
    </div>
  );

  const stage = (
    <div {...stylex.props(s.stage)} onPointerDown={() => setChosen(null)}>
      <div {...stylex.props(s.center)}>
        <div
          ref={sheetRef}
          {...stylex.props(s.sheet)}
          onPointerMove={drag}
          onPointerUp={finish}
          onPointerCancel={finish}
          onDoubleClick={() => {
            // The drag holds the pointer, so the second click lands here.
            if (obj?.kind === 'text') setWriting(obj.id);
          }}>
          <div {...stylex.props(s.sheetPaper)}>
            <Paper slide={slide} writing={writing} />
          </div>
          <div {...stylex.props(s.over)}>
            {slide.objects.map(item => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={nameOf(item)}
                aria-pressed={item.id === chosen}
                {...stylex.props(
                  s.hit,
                  s.place(item.x, item.y, item.w, item.h),
                  item.id === chosen && s.hitOn,
                )}
                onFocus={() => setChosen(item.id)}
                onPointerDown={event => begin(event, item)}
              />
            ))}
            {obj && writing !== obj.id && (
              <div {...stylex.props(s.ring, s.place(obj.x, obj.y, obj.w, obj.h))}>
                {(isWide ? HANDLES : CORNERS).map(handle => {
                  const [x, y, cursor] = handleSpot(handle);
                  return (
                    <span
                      key={handle}
                      data-handle={handle}
                      {...stylex.props(s.handle, s.handleAt(x, y, cursor))}
                      onPointerDown={event => begin(event, obj, handle)}
                    />
                  );
                })}
                {gesture && (
                  <span {...stylex.props(s.sizeTag)}>
                    {gesture.handle ? \`\${obj.w} × \${obj.h}\` : \`\${obj.x}, \${obj.y}\`}
                  </span>
                )}
              </div>
            )}
            {guides.x !== undefined && <span {...stylex.props(s.guideX, s.guideXAt(guides.x))} />}
            {guides.y !== undefined && <span {...stylex.props(s.guideY, s.guideYAt(guides.y))} />}
            {obj && writing === obj.id && (
              <textarea
                autoFocus
                aria-label="Text"
                value={obj.text}
                onFocus={event => event.target.select()}
                onChange={event => editObj('text', obj.id, {text: event.target.value})}
                onPointerDown={event => event.stopPropagation()}
                onBlur={() => setWriting(null)}
                onKeyDown={event => {
                  if (event.key === 'Escape') setWriting(null);
                }}
                {...stylex.props(
                  s.write,
                  s.words,
                  s.place(obj.x, obj.y, obj.w, obj.h),
                  s.type(obj.size, obj.fill, obj.align, obj.isBold ? 700 : 400),
                )}
              />
            )}
          </div>
        </div>
      </div>
      <div onPointerDown={event => event.stopPropagation()}>{bar}</div>
    </div>
  );

  const layers = (
    <div {...stylex.props(s.set)}>
      <p {...stylex.props(s.label)}>
        {slide.objects.length === 0 ? 'Nothing on this slide yet' : 'On this slide, front to back'}
      </p>
      <ul {...stylex.props(s.layers)}>
        {[...slide.objects].reverse().map(item => (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === chosen}
                {...stylex.props(s.layer, item.id === chosen && s.layerOn)}
                onClick={() => setChosen(item.id)}>
              <Icon icon={KIND_ICON[item.kind]} size="sm" color="secondary" />
              <span {...stylex.props(s.layerName)}>{nameOf(item)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const alignTo = (patch: Partial<Obj>) => obj && editObj(\`align\${past.length}\`, obj.id, patch);

  const settings = obj ? (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideTop)}>
        <h2 {...stylex.props(s.h2)}>{nameOf(obj)}</h2>
        <IconButton
          label="Duplicate"
          tooltip="Duplicate"
          variant="ghost"
          icon={<Icon icon={CopyIcon} size="sm" />}
          onClick={() => copy(obj)}
        />
        <IconButton
          label="Delete"
          tooltip="Delete"
          variant="ghost"
          icon={<Icon icon={Trash2Icon} size="sm" />}
          onClick={() => remove(obj.id)}
        />
      </div>
      <div {...stylex.props(s.set)}>
        <div role="group" aria-label="Line up on the slide" {...stylex.props(s.aligns)}>
          {[
            {label: 'Left', icon: AlignStartVerticalIcon, patch: {x: 60}},
            {label: 'Center', icon: AlignCenterVerticalIcon, patch: {x: Math.round(480 - obj.w / 2)}},
            {label: 'Right', icon: AlignEndVerticalIcon, patch: {x: 900 - obj.w}},
            {label: 'Top', icon: AlignStartHorizontalIcon, patch: {y: 60}},
            {label: 'Middle', icon: AlignCenterHorizontalIcon, patch: {y: Math.round(270 - obj.h / 2)}},
            {label: 'Bottom', icon: AlignEndHorizontalIcon, patch: {y: 480 - obj.h}},
          ].map(item => (
            <IconButton
              key={item.label}
              label={item.label}
              tooltip={item.label}
              variant="ghost"
              icon={<Icon icon={item.icon} size="sm" />}
              onClick={() => alignTo(item.patch)}
            />
          ))}
        </div>
        <div {...stylex.props(s.nums)}>
          <Num name="X" label="Left" value={obj.x} onChange={x => editObj('x', obj.id, {x})} />
          <Num name="Y" label="Top" value={obj.y} onChange={y => editObj('y', obj.id, {y})} />
          <Num
            name="W"
            label="Width"
            value={obj.w}
            onChange={w => editObj('w', obj.id, {w: Math.max(1, w)})}
          />
          <Num
            name="H"
            label="Height"
            value={obj.h}
            onChange={h => editObj('h', obj.id, {h: Math.max(1, h)})}
          />
        </div>
      </div>
      {obj.kind === 'text' && (
        <div {...stylex.props(s.set)}>
          <Slider
            label="Text size"
            min={12}
            max={120}
            step={2}
            value={obj.size}
            valueDisplay="text"
            onChange={(size: number) => editObj('size', obj.id, {size})}
          />
          <SegmentedControl
            label="Weight"
            layout="fill"
            value={obj.isBold ? 'bold' : 'regular'}
            onChange={value => editObj('bold', obj.id, {isBold: value === 'bold'})}>
            <SegmentedControlItem value="regular" label="Regular" />
            <SegmentedControlItem value="bold" label="Bold" />
          </SegmentedControl>
          <SegmentedControl
            label="Text alignment"
            layout="fill"
            value={obj.align}
            onChange={value => editObj('textalign', obj.id, {align: value as Align})}>
            <SegmentedControlItem value="start" label="Left" isLabelHidden icon={<Icon icon={AlignLeftIcon} size="sm" />} />
            <SegmentedControlItem value="center" label="Center" isLabelHidden icon={<Icon icon={AlignCenterIcon} size="sm" />} />
            <SegmentedControlItem value="end" label="Right" isLabelHidden icon={<Icon icon={AlignRightIcon} size="sm" />} />
          </SegmentedControl>
        </div>
      )}
      {obj.kind !== 'picture' && (
        <div {...stylex.props(s.set)}>
          <p {...stylex.props(s.label)}>Color</p>
          <Colors label="Color" value={obj.fill} onChange={fill => editObj('fill', obj.id, {fill})} />
        </div>
      )}
      <div {...stylex.props(s.set)}>
        {obj.kind === 'box' && (
          <Slider
            label="Rounded corners"
            min={0}
            max={80}
            value={obj.radius}
            valueDisplay="text"
            onChange={(radius: number) => editObj('radius', obj.id, {radius})}
          />
        )}
        <Slider
          label="Opacity"
          min={10}
          max={100}
          step={5}
          value={obj.opacity}
          valueDisplay="text"
          formatValue={value => \`\${value}%\`}
          onChange={(opacity: number) => editObj('opacity', obj.id, {opacity})}
        />
      </div>
      <div {...stylex.props(s.pair)}>
        <Button
          label="Forward"
          icon={<Icon icon={ArrowUpIcon} size="sm" />}
          isDisabled={slide.objects[slide.objects.length - 1].id === obj.id}
          onClick={() => restack(obj.id, 1)}
        />
        <Button
          label="Back"
          icon={<Icon icon={ArrowDownIcon} size="sm" />}
          isDisabled={slide.objects[0].id === obj.id}
          onClick={() => restack(obj.id, -1)}
        />
      </div>
      {layers}
    </div>
  ) : (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideTop)}>
        <h2 {...stylex.props(s.h2)}>Slide {index + 1}</h2>
      </div>
      <div {...stylex.props(s.set)}>
        <p {...stylex.props(s.label)}>Background</p>
        <Colors
          label="Background"
          value={slide.paper}
          onChange={paper => editSlide(\`paper-\${slide.id}\`, item => ({...item, paper}))}
        />
      </div>
      {layers}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <h1 {...stylex.props(s.h1)}>Tern One launch</h1>
              <IconButton
                label="Undo"
                tooltip="Undo"
                variant="ghost"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                isDisabled={past.length === 0}
                onClick={undo}
              />
              <IconButton
                label="Redo"
                tooltip="Redo"
                variant="ghost"
                icon={<Icon icon={Redo2Icon} size="sm" />}
                isDisabled={future.length === 0}
                onClick={redo}
              />
              <Button
                label="Present"
                variant="primary"
                icon={<Icon icon={PlayIcon} size="sm" color="inherit" />}
                onClick={() => {
                  setChosen(null);
                  setIsShowing(true);
                }}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={196} padding={0} role="navigation" label="Slides">
              {film}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Slide">
            {!isWide && film}
            {stage}
            {!isWide && settings}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={284} padding={0} role="complementary" label="Settings">
              {settings}
            </LayoutPanel>
          ) : undefined
        }
      />
      {isShowing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Presenting"
          tabIndex={-1}
          ref={node => node?.focus()}
          {...stylex.props(s.show)}>
          <div {...stylex.props(s.showSlide)} onClick={() => goTo(index + 1)}>
            <Paper slide={slide} />
          </div>
          <div {...stylex.props(s.showBar)}>
            {index + 1} of {deck.length}
            <IconButton
              label="Previous slide"
              variant="ghost"
              isDisabled={index === 0}
              icon={<Icon icon={ChevronLeftIcon} size="sm" />}
              onClick={() => goTo(index - 1)}
            />
            <IconButton
              label="Next slide"
              variant="ghost"
              isDisabled={index === deck.length - 1}
              icon={<Icon icon={ChevronRightIcon} size="sm" />}
              onClick={() => goTo(index + 1)}
            />
            <IconButton
              label="Stop presenting"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setIsShowing(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};