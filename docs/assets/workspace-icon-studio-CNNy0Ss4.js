var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Workspace Icon Studio: draw the icon a workspace wears everywhere, and see it
 * everywhere while you do.
 *
 * Frame: LayoutHeader (saved icon, undo, shuffle, download, save), a stage with
 * the icon and its small sizes, a shelf of places it appears, and a 356px
 * LayoutPanel of controls.
 *
 * One function turns a design into SVG. The stage, every preview, the control
 * tiles and the downloaded file all use that same SVG, so nothing can disagree.
 * Colors that hide the symbol are caught by measuring contrast, with one click
 * to fix them. Saving updates the icon in the header.
 *
 * Responsive contract:
 * - >1000px: stage and shelf on the left, controls on the right.
 * - <=1000px: one scroll. A short stage stays pinned to the top while you work
 *   through the controls, then the places it appears.
 *
 * Theme: the studio is neutral so the icon owns the color. The sidebar previews
 * show light and dark together, whatever the page is using.
 *
 * Fixture policy: fixed symbols and palettes. Shuffle walks a fixed sequence.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useToast} from '@astryxdesign/core/Toast';
import {
  DownloadIcon,
  Grid3x3Icon,
  HashIcon,
  PlusIcon,
  Redo2Icon,
  ShuffleIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';

// ============= DRAWING =============

type ShapeId = 'squircle' | 'circle' | 'rounded' | 'hexagon' | 'scallop' | 'leaf';
type FillId = 'solid' | 'fade' | 'glow' | 'split' | 'rings' | 'rays';
type Points = [number, number][];

const round = (value: number) => Math.round(value * 100) / 100;
const linePath = (points: Points) =>
  \`M\${points.map(([x, y]) => \`\${round(x)} \${round(y)}\`).join('L')}Z\`;

function around(count: number, radius: (angle: number) => number): Points {
  return Array.from({length: count}, (_, at) => {
    const angle = (at / count) * Math.PI * 2 - Math.PI / 2;
    const r = radius(angle);
    return [60 + r * Math.cos(angle), 60 + r * Math.sin(angle)];
  });
}

/** Corners cut back by \`cut\` and joined with a curve through the old corner. */
function softCorners(points: Points, cut: number): string {
  const parts = points.map((point, at) => {
    const before = points[(at + points.length - 1) % points.length];
    const after = points[(at + 1) % points.length];
    const toward = (to: [number, number]) => {
      const length = Math.hypot(to[0] - point[0], to[1] - point[1]);
      const share = cut / length;
      return \`\${round(point[0] + (to[0] - point[0]) * share)} \${round(point[1] + (to[1] - point[1]) * share)}\`;
    };
    return \`\${at === 0 ? 'M' : 'L'}\${toward(before)}Q\${round(point[0])} \${round(point[1])} \${toward(after)}\`;
  });
  return \`\${parts.join('')}Z\`;
}

const superellipse = (angle: number) => {
  const power = 4.6;
  return (
    60 / (Math.abs(Math.cos(angle)) ** power + Math.abs(Math.sin(angle)) ** power) ** (1 / power)
  );
};

const SHAPES: {id: ShapeId; name: string; path: string}[] = [
  {id: 'squircle', name: 'Squircle', path: linePath(around(120, superellipse))},
  {id: 'circle', name: 'Circle', path: linePath(around(120, () => 60))},
  {
    id: 'rounded',
    name: 'Rounded square',
    path: 'M16 0H104Q120 0 120 16V104Q120 120 104 120H16Q0 120 0 104V16Q0 0 16 0Z',
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    path: softCorners(
      around(6, () => 62),
      14,
    ),
  },
  {
    id: 'scallop',
    name: 'Scallop',
    path: linePath(around(240, angle => 52.5 + 7.5 * Math.abs(Math.cos(angle * 5)))),
  },
  {
    id: 'leaf',
    name: 'Leaf',
    path: 'M60 0H104Q120 0 120 16V60A60 60 0 0 1 60 120H16Q0 120 0 104V60A60 60 0 0 1 60 0Z',
  },
];

/** Drawn on 24 by 24. INK is the symbol’s color and CUT is what shows through. */
const SYMBOLS: {id: string; name: string; art: string}[] = [
  {
    id: 'leaf',
    name: 'Leaf',
    art: '<path d="M20.6 3.4C10.8 2.8 4 6.8 4 13.6c0 4 2.8 6.4 7 6.4 7.4 0 10.5-7.2 9.6-16.600z" fill="INK"/><path d="M3.6 21C6.5 15.6 10 11.8 15.4 8.8" fill="none" stroke="CUT" stroke-width="1.7" stroke-linecap="round"/><path d="M3.2 21.600l2.3-3.6" stroke="INK" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'mountain',
    name: 'Mountain',
    art: '<path d="M2.5 19.500L9.2 6.2 13 13l2.3-3.4 6.2 9.900z" fill="INK" stroke="INK" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.4 10.600l1.8 1.4 1.9-1.3" fill="none" stroke="CUT" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'tent',
    name: 'Tent',
    art: '<path d="M12 4.500L3 19.500h18z" fill="INK" stroke="INK" stroke-width="2" stroke-linejoin="round"/><path d="M12 11.500L8.8 20.500h6.400z" fill="CUT"/>',
  },
  {
    id: 'sun',
    name: 'Sun',
    art: '<circle cx="12" cy="12" r="4.8" fill="INK"/><path d="M12 1.800v2.400M12 19.800v2.400M1.8 12h2.400M19.8 12h2.400M4.8 4.800l1.7 1.700M17.5 17.500l1.7 1.700M4.8 19.200l1.7-1.700M17.5 6.500l1.7-1.7" stroke="INK" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    id: 'moon',
    name: 'Moon',
    art: '<path d="M20.6 14.800A9 9 0 0 1 9.2 3.400a9 9 0 1 0 11.4 11.400z" fill="INK"/>',
  },
  {
    id: 'flower',
    name: 'Flower',
    art: '<g fill="INK"><circle cx="12" cy="6.3" r="4"/><circle cx="17.4" cy="10.2" r="4"/><circle cx="15.3" cy="16.6" r="4"/><circle cx="8.7" cy="16.6" r="4"/><circle cx="6.6" cy="10.2" r="4"/></g><circle cx="12" cy="12" r="2.7" fill="CUT"/>',
  },
  {
    id: 'wave',
    name: 'Waves',
    art: '<path d="M2.5 7.500c3.2-3 6.3-3 9.5 0s6.3 3 9.5 0M2.5 12.500c3.2-3 6.3-3 9.5 0s6.3 3 9.5 0M2.5 17.500c3.2-3 6.3-3 9.5 0s6.3 3 9.5 0" fill="none" stroke="INK" stroke-width="2.4" stroke-linecap="round"/>',
  },
  {
    id: 'bolt',
    name: 'Bolt',
    art: '<path d="M13.4 3L5.2 13.400h5.600L9.9 21l8.9-11h-6z" fill="INK" stroke="INK" stroke-width="1.6" stroke-linejoin="round"/>',
  },
  {
    id: 'spark',
    name: 'Spark',
    art: '<path d="M12 1.800c.9 6.3 3.9 9.3 10.2 10.2-6.3.9-9.3 3.9-10.2 10.200C11.1 15.9 8.1 12.9 1.8 12 8.1 11.1 11.1 8.1 12 1.800z" fill="INK"/>',
  },
  {
    id: 'paw',
    name: 'Paw',
    art: '<g fill="INK"><ellipse cx="8.7" cy="6.2" rx="2.2" ry="3"/><ellipse cx="15.3" cy="6.2" rx="2.2" ry="3"/><ellipse cx="4.2" cy="11.3" rx="2" ry="2.6"/><ellipse cx="19.8" cy="11.3" rx="2" ry="2.6"/><path d="M12 11c2.9 0 6 3.7 6 6.5 0 2-1.5 3-3.2 3-1.2 0-1.8-.5-2.8-.5s-1.6.5-2.8.5c-1.7 0-3.2-1-3.2-3C6 14.7 9.1 11 12 11z"/></g>',
  },
  {
    id: 'flame',
    name: 'Flame',
    art: '<path d="M12.4 1.800c.6 4.3 6.4 6.3 6.4 12.700a6.8 6.8 0 0 1-13.6 0c0-3 1.4-5 2.9-6.6.3 1.7.9 2.7 2 3.3.1-3.7.6-6.6 2.3-9.400z" fill="INK"/><path d="M12.2 13.200c.3 1.5 2.3 2.2 2.3 4.200a2.5 2.5 0 0 1-5 0c0-1.7 1.5-2.5 2.7-4.200z" fill="CUT"/>',
  },
];

interface Design {
  shape: ShapeId;
  /** A symbol id, or \`letters\`. */
  symbol: string;
  letters: string;
  fill: FillId;
  colors: [string, string];
  ink: string;
  angle: number;
  /** Percent of the icon the symbol covers. */
  size: number;
}

const FILLS: {id: FillId; name: string}[] = [
  {id: 'solid', name: 'Solid'},
  {id: 'fade', name: 'Fade'},
  {id: 'glow', name: 'Glow'},
  {id: 'split', name: 'Split'},
  {id: 'rings', name: 'Rings'},
  {id: 'rays', name: 'Rays'},
];

function backdrop({fill, colors, angle}: Design): string {
  const [a, b] = colors;
  const turn = (angle * Math.PI) / 180;
  const dx = Math.cos(turn);
  const dy = Math.sin(turn);
  const base = \`<rect width="120" height="120" fill="\${a}"/>\`;
  if (fill === 'fade') {
    return \`<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="\${round(60 - 64 * dx)}" y1="\${round(60 - 64 * dy)}" x2="\${round(60 + 64 * dx)}" y2="\${round(60 + 64 * dy)}"><stop stop-color="\${a}"/><stop offset="1" stop-color="\${b}"/></linearGradient><rect width="120" height="120" fill="url(#g)"/>\`;
  }
  if (fill === 'glow') {
    return \`<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="\${round(60 + 44 * dx)}" cy="\${round(60 + 44 * dy)}" r="96"><stop stop-color="\${b}"/><stop offset="1" stop-color="\${a}"/></radialGradient><rect width="120" height="120" fill="url(#g)"/>\`;
  }
  if (fill === 'split') {
    return \`\${base}<rect x="60" y="-60" width="120" height="240" fill="\${b}" transform="rotate(\${angle} 60 60)"/>\`;
  }
  if (fill === 'rings') {
    const rings = [105, 75, 45, 15]
      .map(
        r =>
          \`<circle cx="\${round(60 + 46 * dx)}" cy="\${round(60 + 46 * dy)}" r="\${r}" fill="none" stroke="\${b}" stroke-width="15" opacity=".7"/>\`,
      )
      .join('');
    return base + rings;
  }
  if (fill === 'rays') {
    const rays = Array.from(
      {length: 10},
      (_, at) =>
        \`<path d="M60 60L\${round(60 + 120 * Math.cos(0.1571))} \${round(60 - 120 * Math.sin(0.1571))}V\${round(60 + 120 * Math.sin(0.1571))}Z" transform="rotate(\${angle + at * 36} 60 60)"/>\`,
    ).join('');
    return \`\${base}<g fill="\${b}" opacity=".7">\${rays}</g>\`;
  }
  return base;
}

function drawSymbol(design: Design): string {
  if (design.symbol === 'letters') {
    const text = (design.letters || 'F').replace(/[<>&"]/g, '');
    const px = round(design.size * (text.length > 1 ? 0.92 : 1.24));
    return \`<text x="60" y="\${round(60 + px * 0.355)}" text-anchor="middle" font-family="Figtree, 'Avenir Next', 'Segoe UI', 'Noto Sans', sans-serif" font-weight="800" font-size="\${px}" fill="\${design.ink}">\${text}</text>\`;
  }
  const symbol = SYMBOLS.find(item => item.id === design.symbol) ?? SYMBOLS[0];
  const scale = round((design.size * 1.2) / 24);
  const art = symbol.art.replaceAll('INK', design.ink).replaceAll('CUT', design.colors[0]);
  return \`<g transform="translate(\${round(60 - 12 * scale)} \${round(60 - 12 * scale)}) scale(\${scale})">\${art}</g>\`;
}

function draw(design: Design, hasSymbol = true): string {
  const shape = SHAPES.find(item => item.id === design.shape) ?? SHAPES[0];
  return \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="512" height="512"><clipPath id="c"><path d="\${shape.path}"/></clipPath><g clip-path="url(#c)">\${backdrop(design)}\${hasSymbol ? drawSymbol(design) : ''}</g></svg>\`;
}

const toSrc = (svg: string) => \`data:image/svg+xml;utf8,\${encodeURIComponent(svg)}\`;

// ============= COLOR =============

const PALETTES: {name: string; colors: [string, string]; ink: string}[] = [
  {name: 'Fern', colors: ['#17694A', '#45A35F'], ink: '#FFFFFF'},
  {name: 'Lake', colors: ['#0B4F86', '#2E93BC'], ink: '#FFFFFF'},
  {name: 'Dusk', colors: ['#46278A', '#D2507E'], ink: '#FFFFFF'},
  {name: 'Ember', colors: ['#B3301A', '#D9661F'], ink: '#FFF6E5'},
  {name: 'Night', colors: ['#12162E', '#3B4C9C'], ink: '#FFE59A'},
  {name: 'Berry', colors: ['#7F1645', '#DB4C80'], ink: '#FFE9F1'},
  {name: 'Honey', colors: ['#F6C443', '#FBE59B'], ink: '#4A2C08'},
  {name: 'Meadow', colors: ['#DDEBB2', '#A5CB6A'], ink: '#23411C'},
  {name: 'Ink', colors: ['#15171C', '#4C525E'], ink: '#FFFFFF'},
  {name: 'Chalk', colors: ['#FFFFFF', '#D5DCE5'], ink: '#1C2128'},
];

function light(hex: string): number {
  const parts = [1, 3, 5].map(at => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}

function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The worst case the symbol sits on. */
function clearness(design: Design, ink: string): number {
  const under = design.fill === 'solid' ? [design.colors[0]] : design.colors;
  return Math.min(...under.map(color => contrast(color, ink)));
}

// ============= FIXTURES =============

const WORKSPACE = 'Fernway';

const FIRST: Design = {
  shape: 'squircle',
  symbol: 'leaf',
  letters: 'F',
  fill: 'rays',
  colors: ['#17694A', '#45A35F'],
  ink: '#FFFFFF',
  angle: 20,
  size: 62,
};

const SAVED: Design = {...FIRST, symbol: 'letters', fill: 'solid', angle: 0, size: 60};

const NEIGHBORS: {name: string; design: Design}[] = [
  {
    name: 'Personal',
    design: {
      ...FIRST,
      shape: 'circle',
      symbol: 'moon',
      fill: 'fade',
      colors: ['#12162E', '#3B4C9C'],
      ink: '#FFE59A',
      angle: 90,
      size: 56,
    },
  },
  {
    name: 'Tool library',
    design: {
      ...FIRST,
      shape: 'rounded',
      symbol: 'bolt',
      fill: 'solid',
      colors: ['#F6C443', '#FBE59B'],
      ink: '#4A2C08',
      angle: 0,
      size: 60,
    },
  },
  {
    name: 'River watch',
    design: {
      ...FIRST,
      symbol: 'wave',
      fill: 'fade',
      colors: ['#0B4F86', '#2E93BC'],
      ink: '#FFFFFF',
      angle: 60,
      size: 60,
    },
  },
];

function shuffled(design: Design, turn: number): Design {
  const palette = PALETTES[(turn * 3 + 1) % PALETTES.length];
  return {
    ...design,
    shape: SHAPES[(turn * 5 + 2) % SHAPES.length].id,
    symbol: SYMBOLS[(turn * 4 + 3) % SYMBOLS.length].id,
    fill: FILLS[(turn * 5 + 1) % FILLS.length].id,
    colors: palette.colors,
    ink: palette.ink,
    angle: (turn * 75 + 45) % 360,
    size: 56 + ((turn * 5) % 14),
  };
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1000px)';
const PHONE = '@media (max-width: 620px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#17191E, #F2F3F5)',
  '--color-text-accent': 'light-dark(#17191E, #F2F3F5)',
  '--color-icon-accent': 'light-dark(#17191E, #F2F3F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17191E)',
  '--color-accent-muted': 'light-dark(#17191E12, #F2F3F51C)',
  '--color-background-body': 'light-dark(#EEEFF2, #0F1013)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1C20)',
  '--color-text-primary': 'light-dark(#17191E, #F0F1F3)',
  '--color-text-secondary': 'light-dark(#5B606B, #A7ACB7)',
  '--color-border': 'light-dark(#DFE1E6, #2B2E35)',
  '--color-border-emphasized': 'light-dark(#C4C8D0, #474C56)',
  '--is-dot': 'light-dark(#CFD2D9, #2A2D34)',
  '--is-tile': 'light-dark(#F1F2F5, #25282E)',
  '--is-warn': 'light-dark(#FDF0D5, #3A2E12)',
  '--is-guide': 'light-dark(#E0457B, #FF7FA8)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 36},
  title: {margin: 0, marginInlineStart: 4, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  grow: {flexGrow: 1, minWidth: 0},
  wideOnly: {display: {default: 'contents', [PHONE]: 'none'}},
  phoneOnly: {display: {default: 'none', [PHONE]: 'contents'}},
  img: (px: number) => ({display: 'block', width: px, height: px, flexShrink: 0}),

  // ---- work area ----
  work: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: {default: '100%', [STACK]: 'auto'},
    minWidth: 0,
  },
  stage: {
    position: {default: 'relative', [STACK]: 'sticky'},
    top: 0,
    zIndex: 2,
    flexGrow: 1,
    display: 'grid',
    placeItems: 'center',
    minHeight: {default: 300, [STACK]: 176},
    backgroundColor: 'var(--color-background-body)',
    backgroundImage: 'radial-gradient(var(--is-dot) 1.2px, transparent 1.4px)',
    backgroundSize: '22px 22px',
    backgroundPosition: 'center',
    overflow: 'hidden',
    borderBottomWidth: {default: 0, [STACK]: 1},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  ladder: {display: 'flex', alignItems: 'flex-end', gap: {default: 44, [STACK]: 22}},
  hero: {
    position: 'relative',
    width: {default: 300, [STACK]: 132},
    height: {default: 300, [STACK]: 132},
  },
  heroImg: {
    display: 'block',
    width: '100%',
    height: '100%',
    filter: 'drop-shadow(0 18px 30px #00000030)',
  },
  guides: {
    position: 'absolute',
    inset: '-12%',
    width: '124%',
    height: '124%',
    pointerEvents: 'none',
  },
  small: {display: 'flex', alignItems: 'flex-end', gap: {default: 28, [STACK]: 16}},
  sized: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
  },
  guideButton: {position: 'absolute', insetBlockStart: 12, insetInlineEnd: 12},

  // ---- shelf ----
  shelf: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr 1fr 1fr', [STACK]: '1fr 1fr', [PHONE]: '1fr'},
    gap: 14,
    flexShrink: 0,
    padding: {default: '0 24px 24px', [STACK]: 16},
  },
  place: {
    display: 'flex',
    flexDirection: 'column',
    height: 262,
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: 16,
    boxShadow: '0 0 0 1px var(--color-border)',
  },
  lightPlace: {backgroundColor: '#F7F7F9', color: '#1B1D22'},
  darkPlace: {backgroundColor: '#191B20', color: '#ECEDF0'},
  sideRows: {display: 'flex', flexDirection: 'column', gap: 2, padding: 10},
  sideRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 38,
    paddingInline: 8,
    borderRadius: 10,
  },
  sideRowOnLight: {backgroundColor: '#E6E7EC', fontWeight: 600},
  sideRowOnDark: {backgroundColor: '#2C2F37', fontWeight: 600},
  sideSub: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 32,
    paddingInlineStart: 12,
    opacity: 0.72,
  },

  phone: {
    position: 'relative',
    padding: '0 18px',
    backgroundImage: 'linear-gradient(170deg, #3E6E8E, #B98B86 62%, #E7B98C)',
    color: '#FFFFFF',
  },
  apps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '14px 10px',
    paddingTop: 22,
  },
  app: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 5,
    fontSize: 12,
    lineHeight: '15px',
    fontWeight: 500,
  },
  ghost: {width: 52, height: 52, borderRadius: 13, backgroundColor: '#FFFFFF38'},
  ghostName: {width: 34, height: 6, marginTop: 4, borderRadius: 3, backgroundColor: '#FFFFFF4D'},

  browser: {backgroundColor: '#D9DCE3', color: '#1B1D22'},
  tabs: {display: 'flex', gap: 2, padding: '8px 8px 0'},
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
    height: 34,
    boxSizing: 'border-box',
    paddingInline: 10,
    borderStartStartRadius: 10,
    borderStartEndRadius: 10,
    fontSize: 13,
  },
  tabOn: {backgroundColor: '#FFFFFF', flexShrink: 0},
  tabOff: {flexGrow: 1, opacity: 0.6},
  web: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    flexGrow: 1,
    padding: 18,
    backgroundColor: '#FFFFFF',
  },
  message: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 10},
  messageName: {display: 'block', fontWeight: 650},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  // ---- controls ----
  panel: {
    backgroundColor: 'var(--color-background-surface)',
    display: {default: 'block', [STACK]: 'none'},
  },
  inline: {
    display: {default: 'none', [STACK]: 'block'},
    backgroundColor: 'var(--color-background-surface)',
  },
  controls: {
    display: 'flex',
    flexDirection: 'column',
    gap: 26,
    padding: {default: 20, [PHONE]: 16},
  },
  group: {margin: 0, padding: 0, borderWidth: 0, minWidth: 0},
  legend: {padding: 0, marginBottom: 10, fontWeight: 650},
  tiles: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8},
  tile: {
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '1',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'var(--is-tile)',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    boxShadow: {
      default: 'none',
      ':hover': {default: 'none', [HOVER]: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  tileOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  letter: {fontSize: 17, fontWeight: 800},
  under: {marginTop: 12},
  swatches: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8},
  swatch: {
    display: 'grid',
    placeItems: 'center',
    height: 42,
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  swatchColors: (image: string) => ({
    backgroundImage: image,
    boxShadow: 'inset 0 0 0 1px #0000001A',
  }),
  swatchOn: {
    boxShadow:
      'inset 0 0 0 2px var(--color-accent), inset 0 0 0 4px var(--color-background-surface)',
  },
  swatchDot: (color: string) => ({width: 12, height: 12, borderRadius: 99, backgroundColor: color}),
  own: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 12},
  ownLabel: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingInline: 8,
    borderRadius: 12,
    backgroundColor: 'var(--is-tile)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-within': '2px solid var(--color-accent)'},
    whiteSpace: 'nowrap',
  },
  ownDot: (color: string) => ({
    width: 22,
    height: 22,
    flexShrink: 0,
    borderRadius: 7,
    backgroundColor: color,
    boxShadow: 'inset 0 0 0 1px #00000024',
  }),
  ownInput: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
  },
  warn: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingInlineStart: 12,
    paddingInlineEnd: 8,
    paddingBlock: 8,
    borderRadius: 12,
    backgroundColor: 'var(--is-warn)',
  },
  sliders: {display: 'flex', flexDirection: 'column', gap: 18},
});

// ============= PIECES =============

function Pic({svg, px}: {svg: string; px: number}) {
  return <img src={toSrc(svg)} alt="" {...stylex.props(s.img(px))} />;
}

function Group({title, children}: {title: string; children: ReactNode}) {
  return (
    <fieldset {...stylex.props(s.group)}>
      <legend {...stylex.props(s.legend)}>{title}</legend>
      {children}
    </fieldset>
  );
}

function Tile({
  name,
  isOn,
  onPick,
  children,
}: {
  name: string;
  isOn: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-pressed={isOn}
      onClick={onPick}
      {...stylex.props(s.tile, isOn && s.tileOn)}>
      {children}
    </button>
  );
}

function OwnColor({
  name,
  value,
  onPick,
}: {
  name: string;
  value: string;
  onPick: (color: string) => void;
}) {
  return (
    <label {...stylex.props(s.ownLabel)}>
      <span {...stylex.props(s.ownDot(value))} />
      {name}
      <input
        type="color"
        value={value}
        onChange={event => onPick(event.target.value.toUpperCase())}
        {...stylex.props(s.ownInput)}
      />
    </label>
  );
}

function Controls({
  design,
  onChange,
}: {
  design: Design;
  /** \`isSlide\` marks a drag, which counts as one step for undo. */
  onChange: (next: Partial<Design>, isSlide?: boolean) => void;
}) {
  const isClear = clearness(design, design.ink) >= 3;
  const better =
    clearness(design, '#FFFFFF') >= clearness(design, '#17191E') ? '#FFFFFF' : '#17191E';
  return (
    <div {...stylex.props(s.controls)}>
      <Group title="Shape">
        <div {...stylex.props(s.tiles)}>
          {SHAPES.map(shape => (
            <Tile
              key={shape.id}
              name={shape.name}
              isOn={design.shape === shape.id}
              onPick={() => onChange({shape: shape.id})}>
              <svg width="28" height="28" viewBox="0 0 120 120" aria-hidden="true">
                <path d={shape.path} fill="currentColor" />
              </svg>
            </Tile>
          ))}
        </div>
      </Group>

      <Group title="Symbol">
        <div {...stylex.props(s.tiles)}>
          {SYMBOLS.map(symbol => (
            <Tile
              key={symbol.id}
              name={symbol.name}
              isOn={design.symbol === symbol.id}
              onPick={() => onChange({symbol: symbol.id})}>
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                aria-hidden="true"
                dangerouslySetInnerHTML={{
                  __html: symbol.art
                    .replaceAll('INK', 'currentColor')
                    .replaceAll('"CUT"', '"var(--is-tile)"'),
                }}
              />
            </Tile>
          ))}
          <Tile
            name="Letters"
            isOn={design.symbol === 'letters'}
            onPick={() => onChange({symbol: 'letters'})}>
            <span {...stylex.props(s.letter)}>{design.letters || 'F'}</span>
          </Tile>
        </div>
        {design.symbol === 'letters' && (
          <div {...stylex.props(s.under)}>
            <TextInput
              label="Letters"
              isLabelHidden
              width="100%"
              placeholder="One or two letters"
              value={design.letters}
              onChange={text => onChange({letters: text.slice(0, 2)}, true)}
            />
          </div>
        )}
      </Group>

      <Group title="Color">
        <div {...stylex.props(s.swatches)}>
          {PALETTES.map(({name, colors, ink}) => {
            const isOn = design.colors.join() === colors.join() && design.ink === ink;
            const image = \`linear-gradient(120deg, \${colors[0]} 50%, \${colors[1]} 50%)\`;
            return (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={isOn}
                onClick={() => onChange({colors, ink})}
                {...stylex.props(s.swatch, s.swatchColors(image), isOn && s.swatchOn)}>
                <span {...stylex.props(s.swatchDot(ink))} />
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.own)}>
          <OwnColor
            name="First"
            value={design.colors[0]}
            onPick={color => onChange({colors: [color, design.colors[1]]}, true)}
          />
          <OwnColor
            name="Second"
            value={design.colors[1]}
            onPick={color => onChange({colors: [design.colors[0], color]}, true)}
          />
          <OwnColor name="Symbol" value={design.ink} onPick={ink => onChange({ink}, true)} />
        </div>
        {!isClear && (
          <div role="status" {...stylex.props(s.warn)}>
            <span {...stylex.props(s.grow)}>The symbol is hard to see on this.</span>
            {design.ink !== better && (
              <Button
                label="Fix"
                size="sm"
                variant="primary"
                onClick={() => onChange({ink: better})}
              />
            )}
          </div>
        )}
      </Group>

      <Group title="Fill">
        <div {...stylex.props(s.tiles)}>
          {FILLS.map(fill => (
            <Tile
              key={fill.id}
              name={fill.name}
              isOn={design.fill === fill.id}
              onPick={() => onChange({fill: fill.id})}>
              <Pic svg={draw({...design, shape: 'rounded', fill: fill.id}, false)} px={32} />
            </Tile>
          ))}
        </div>
      </Group>

      <div {...stylex.props(s.sliders)}>
        <Slider
          label="Symbol size"
          width="100%"
          min={36}
          max={84}
          valueDisplay="text"
          formatValue={value => \`\${value}%\`}
          value={design.size}
          onChange={(size: number) => onChange({size}, true)}
        />
        <Slider
          label="Angle"
          width="100%"
          min={0}
          max={360}
          step={5}
          valueDisplay="text"
          formatValue={value => \`\${value}°\`}
          isDisabled={design.fill === 'solid'}
          value={design.angle}
          onChange={(angle: number) => onChange({angle}, true)}
        />
      </div>
    </div>
  );
}

function SidebarPlace({svg, isDark}: {svg: string; isDark: boolean}) {
  return (
    <div
      role="img"
      aria-label={isDark ? 'In a dark sidebar' : 'In a light sidebar'}
      {...stylex.props(s.place, isDark ? s.darkPlace : s.lightPlace)}>
      <div {...stylex.props(s.sideRows)}>
        <div {...stylex.props(s.sideRow)}>
          <Pic svg={draw(NEIGHBORS[0].design)} px={24} />
          {NEIGHBORS[0].name}
        </div>
        <div {...stylex.props(s.sideRow, isDark ? s.sideRowOnDark : s.sideRowOnLight)}>
          <Pic svg={svg} px={24} />
          {WORKSPACE}
        </div>
        <div {...stylex.props(s.sideSub)}>
          <Icon icon={HashIcon} size="sm" color="inherit" />
          trail repairs
        </div>
        <div {...stylex.props(s.sideSub)}>
          <Icon icon={HashIcon} size="sm" color="inherit" />
          spring planting
        </div>
        {NEIGHBORS.slice(1).map(item => (
          <div key={item.name} {...stylex.props(s.sideRow)}>
            <Pic svg={draw(item.design)} px={24} />
            {item.name}
          </div>
        ))}
      </div>
    </div>
  );
}

function PhonePlace({design}: {design: Design}) {
  // Phones cut every icon to their own shape, so this one ignores yours.
  const svg = draw({...design, shape: 'squircle'});
  return (
    <div
      role="img"
      aria-label="On a phone, cut to the phone’s own shape"
      {...stylex.props(s.place, s.phone)}>
      <div {...stylex.props(s.apps)}>
        {Array.from({length: 12}, (_, at) => (
          <div key={at} {...stylex.props(s.app)}>
            {at === 5 ? (
              <>
                <Pic svg={svg} px={52} />
                {WORKSPACE}
              </>
            ) : (
              <>
                <div {...stylex.props(s.ghost)} />
                <div {...stylex.props(s.ghostName)} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function BrowserPlace({svg}: {svg: string}) {
  return (
    <div
      role="img"
      aria-label="In a browser tab and beside a message"
      {...stylex.props(s.place, s.browser)}>
      <div {...stylex.props(s.tabs)}>
        <div {...stylex.props(s.tab, s.tabOn)}>
          <Pic svg={svg} px={16} />
          {WORKSPACE}
          <Icon icon={XIcon} size="xsm" color="inherit" />
        </div>
        <div {...stylex.props(s.tab, s.tabOff)}>
          <span {...stylex.props(s.cut)}>Weather</span>
          <span {...stylex.props(s.grow)} />
          <Icon icon={PlusIcon} size="xsm" color="inherit" />
        </div>
      </div>
      <div {...stylex.props(s.web)}>
        <div {...stylex.props(s.message)}>
          <Pic svg={svg} px={32} />
          <span>
            <span {...stylex.props(s.messageName)}>{WORKSPACE}</span>
            The bridge at mile 4 is safe again. I told the weekend crew.
          </span>
        </div>
        <div {...stylex.props(s.message)}>
          <Pic svg={svg} px={32} />
          <span>
            <span {...stylex.props(s.messageName)}>{WORKSPACE}</span>
            Rain on Saturday, so planting moves to Sunday at 9.
          </span>
        </div>
      </div>
    </div>
  );
}

function Guides() {
  return (
    <svg viewBox="0 0 124 124" aria-hidden="true" {...stylex.props(s.guides)}>
      <g fill="none" strokeWidth=".4" style={{stroke: 'var(--is-guide)'}}>
        <path d="M62 0V124M0 62H124M12 0V124M112 0V124M0 12H124M0 112H124" />
        <circle cx="62" cy="62" r="50" />
        <circle cx="62" cy="62" r="31" />
      </g>
    </svg>
  );
}

// ============= PAGE =============

export default function WorkspaceIconStudio() {
  const toast = useToast();
  const [past, setPast] = useState<Design[]>([]);
  const [design, setDesign] = useState(FIRST);
  const [future, setFuture] = useState<Design[]>([]);
  const [saved, setSaved] = useState(SAVED);
  const [turn, setTurn] = useState(0);
  const [hasGuides, setHasGuides] = useState(false);
  /** Which field the last drag touched, so a drag is one undo step. */
  const [sliding, setSliding] = useState<string | null>(null);

  const svg = useMemo(() => draw(design), [design]);
  const isSaved = JSON.stringify(design) === JSON.stringify(saved);

  function change(next: Partial<Design>, isSlide = false) {
    const field = isSlide ? Object.keys(next).join() : null;
    if (field === null || field !== sliding) setPast(all => [...all.slice(-49), design]);
    setSliding(field);
    setFuture([]);
    setDesign({...design, ...next});
  }

  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    setFuture([design, ...future]);
    setDesign(last);
    setSliding(null);
  }

  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast([...past, design]);
    setDesign(next);
    setSliding(null);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
      if (event.target instanceof HTMLInputElement && event.target.type === 'text') return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function shuffle() {
    change(shuffled(design, turn));
    setTurn(turn + 1);
  }

  function give(href: string, ending: string) {
    const link = document.createElement('a');
    link.href = href;
    link.download = \`\${WORKSPACE.toLowerCase()}-icon.\${ending}\`;
    link.click();
  }

  function downloadPng() {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      canvas.getContext('2d')?.drawImage(image, 0, 0, 1024, 1024);
      give(canvas.toDataURL('image/png'), 'png');
    };
    image.src = toSrc(svg);
  }

  function save() {
    const before = saved;
    setSaved(design);
    const dismiss = toast({
      body: \`Everyone in \${WORKSPACE} sees the new icon now\`,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setSaved(before);
            dismiss();
          }}
        />
      ),
    });
  }

  const controls = <Controls design={design} onChange={change} />;

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <Pic svg={draw(saved)} px={30} />
              <h1 {...stylex.props(s.title)}>{WORKSPACE}</h1>
              <span {...stylex.props(s.grow)} />
              <IconButton
                label="Undo"
                variant="ghost"
                isDisabled={past.length === 0}
                icon={<Icon icon={Undo2Icon} size="sm" />}
                onClick={undo}
              />
              <span {...stylex.props(s.wideOnly)}>
                <IconButton
                  label="Redo"
                  variant="ghost"
                  isDisabled={future.length === 0}
                  icon={<Icon icon={Redo2Icon} size="sm" />}
                  onClick={redo}
                />
                <Button
                  label="Shuffle"
                  variant="secondary"
                  icon={<Icon icon={ShuffleIcon} size="sm" />}
                  onClick={shuffle}
                />
              </span>
              <span {...stylex.props(s.phoneOnly)}>
                <IconButton
                  label="Shuffle"
                  variant="ghost"
                  icon={<Icon icon={ShuffleIcon} size="sm" />}
                  onClick={shuffle}
                />
              </span>
              <DropdownMenu
                alignment="end"
                hasChevron={false}
                button={{
                  label: 'Download',
                  variant: 'ghost',
                  isIconOnly: true,
                  icon: <Icon icon={DownloadIcon} size="sm" />,
                }}
                items={[
                  {
                    label: 'SVG',
                    description: 'Sharp at any size',
                    onClick: () => give(toSrc(svg), 'svg'),
                  },
                  {label: 'PNG', description: '1024 by 1024', onClick: downloadPng},
                ]}
              />
              <Button label="Save" variant="primary" isDisabled={isSaved} onClick={save} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} label="Preview">
            <div {...stylex.props(s.work)}>
              <div {...stylex.props(s.stage)}>
                <div {...stylex.props(s.ladder)}>
                  <div {...stylex.props(s.hero)}>
                    <img src={toSrc(svg)} alt={\`\${WORKSPACE} icon\`} {...stylex.props(s.heroImg)} />
                    {hasGuides && <Guides />}
                  </div>
                  <div {...stylex.props(s.small)}>
                    {[64, 32, 16].map(px => (
                      <div key={px} {...stylex.props(s.sized)}>
                        <Pic svg={svg} px={px} />
                        {px}
                      </div>
                    ))}
                  </div>
                </div>
                <span {...stylex.props(s.guideButton)}>
                  <ToggleButton
                    label="Guides"
                    isIconOnly
                    icon={<Icon icon={Grid3x3Icon} size="sm" />}
                    isPressed={hasGuides}
                    onPressedChange={setHasGuides}
                  />
                </span>
              </div>
              <div {...stylex.props(s.inline)}>{controls}</div>
              <div {...stylex.props(s.shelf)}>
                <SidebarPlace svg={svg} isDark={false} />
                <SidebarPlace svg={svg} isDark />
                <PhonePlace design={design} />
                <BrowserPlace svg={svg} />
              </div>
            </div>
          </LayoutContent>
        }
        end={
          <LayoutPanel
            label="Controls"
            width={356}
            padding={0}
            hasDivider
            isScrollable
            xstyle={s.panel}>
            {controls}
          </LayoutPanel>
        }
      />
    </div>
  );
}
`;export{e as default};