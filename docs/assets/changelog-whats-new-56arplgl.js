var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Changelog What's New — a year of releases for Splay, a drawing tool for
 * people who design screens.
 *
 * Frame: LayoutHeader (mark, links, open) | LayoutContent, one scrolling
 * page: the year at a glance, filters that stay in reach, the releases, and a
 * way to hear about the next one.
 *
 * Every big release can be used on the page. Drag the box and it snaps, pull a
 * corner and see its curve, change the bounce and play it. Say which version
 * you have and the page marks what is new to you.
 *
 * Responsive contract:
 * - >=1000px: dates in a left column that follows you, releases right.
 * - 641-999px: dates sit above each release.
 * - <=640px: demos crop to their subject, search drops under the filters, links move
 *   to a menu.
 *
 * Container policy: only the demos are framed. Changes are plain lines of text
 * with the kind of change in front.
 *
 * Fixture policy: ten fixed releases from 2026. No clocks or randomness; the
 * spring only moves when you press play.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, LinkIcon, MenuIcon, PlayIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'new' | 'better' | 'fixed';
type Demo = 'snap' | 'corner' | 'contrast' | 'spring';
interface Change {
  kind: Kind;
  text: string;
}
interface Release {
  version: string;
  date: string;
  /** Day of the year, for the strip at the top. */
  day: number;
  title: string;
  lead: string;
  demo?: Demo;
  changes: Change[];
}
const KIND_NAME: Record<Kind, string> = {new: 'New', better: 'Better', fixed: 'Fixed'};
const RELEASES: Release[] = [
  {
    version: '4.6', date: '15 December', day: 349, title: 'Things line up', demo: 'snap',
    lead: 'Move a shape and it finds the edges and middles around it. Pink lines show what it lined up with, and how far away that is.',
    changes: [
      {kind: 'new', text: 'Shapes snap to the edges and middles of their neighbours'},
      {kind: 'new', text: 'Hold Option to see every distance at once'},
      {kind: 'better', text: 'Arrow keys now move by the grid you set, not always by one'},
      {kind: 'better', text: 'Guides stay sharp when you zoom past 800%'},
      {kind: 'fixed', text: 'Locked layers no longer pull on things you drag'},
    ],
  },
  {
    version: '4.5', date: '18 November', day: 322, title: 'Corners with no corner in them', demo: 'corner',
    lead: 'A plain rounded corner turns all at once. A smooth one eases into it, the way a phone’s does. The pink comb shows how sharply the edge is bending.',
    changes: [
      {kind: 'new', text: 'Smooth corners on any shape, from none to full'},
      {kind: 'new', text: 'Show the comb with Shift C'},
      {kind: 'better', text: 'Smooth corners export as real curves to SVG and PDF'},
      {kind: 'fixed', text: 'A radius bigger than its shape no longer turns it inside out'},
    ],
  },
  {
    version: '4.4', date: '21 October', day: 294, title: 'Words pick their own ink', demo: 'contrast',
    lead: 'Tie the text colour to what is behind it. Change the background and the words shift just far enough to stay readable.',
    changes: [
      {kind: 'new', text: 'Text colour can follow its background'},
      {kind: 'new', text: 'Choose how strict to be, per file or per layer'},
      {kind: 'better', text: 'The picker marks colours that would be hard to read'},
      {kind: 'fixed', text: 'Wide-gamut colours no longer dull when pasted'},
      {kind: 'fixed', text: 'Eyedropper works on a second display'},
    ],
  },
  {
    version: '4.3', date: '16 September', day: 259, title: 'Two hundred people, one file',
    lead: 'We rebuilt how a file is shared. It opens in under a second and stays quick with a whole company inside.',
    changes: [
      {kind: 'better', text: 'Large files open four times faster'},
      {kind: 'better', text: 'Cursors no longer stutter past forty people'},
      {kind: 'new', text: 'Follow someone by pressing their face'},
      {kind: 'fixed', text: 'Undo only takes back your own changes'},
    ],
  },
  {
    version: '4.2', date: '12 August', day: 224, title: 'Motion you can feel', demo: 'spring',
    lead: 'Set how far something overshoots and how long it takes. The curve is the movement, so what you see is what ships.',
    changes: [
      {kind: 'new', text: 'Springs, set by bounce and time instead of stiffness and mass'},
      {kind: 'new', text: 'Copy any spring as CSS, Swift, or Kotlin'},
      {kind: 'better', text: 'Previews respect the reduced motion setting'},
      {kind: 'fixed', text: 'Loops no longer skip a frame at the join'},
    ],
  },
  {
    version: '4.1', date: '8 July', day: 189, title: 'A quieter inspector',
    lead: 'The panel on the right now shows what you have set and hides what you have not. It is a third shorter for most layers.',
    changes: [
      {kind: 'better', text: 'Empty settings fold away until you need them'},
      {kind: 'better', text: 'Type a sum in any number box, such as 320/3'},
      {kind: 'fixed', text: 'Tab moves in the order you see'},
    ],
  },
  {
    version: '4.0', date: '3 June', day: 154, title: 'Splay for the browser',
    lead: 'The whole app now runs in a tab. Files made in version 3 open as they were, and version 3 can still read them.',
    changes: [
      {kind: 'new', text: 'Open any file in the browser, no install'},
      {kind: 'new', text: 'Work on a train and it catches up later'},
      {kind: 'new', text: 'Plug-ins run in their own room and must ask to leave it'},
      {kind: 'better', text: 'One shortcut list for Mac, Windows, and the web'},
      {kind: 'fixed', text: 'Fonts load before the page does'},
      {kind: 'fixed', text: 'Print has margins again'},
    ],
  },
  {
    version: '3.9', date: '22 April', day: 112, title: 'Tables that behave',
    lead: 'Draw a table once and drag the columns. Rows keep their height and text wraps where you would expect.',
    changes: [
      {kind: 'new', text: 'Tables, with columns that stretch, hug, or hold'},
      {kind: 'better', text: 'Paste from a spreadsheet and keep the widths'},
      {kind: 'fixed', text: 'Dividers line up at half pixels'},
    ],
  },
  {
    version: '3.8', date: '11 March', day: 70, title: 'Find it again',
    lead: 'Search now looks inside every file you can open: layer names, words, and colours.',
    changes: [
      {kind: 'new', text: 'Search across files with Command K'},
      {kind: 'new', text: 'Look for a colour and see where it is used'},
      {kind: 'fixed', text: 'Archived files stay out of the way'},
    ],
  },
  {
    version: '3.7', date: '28 January', day: 28, title: 'Small repairs',
    lead: 'We spent January on the list of things that annoyed you. This is the part that fits on a page.',
    changes: [
      {kind: 'fixed', text: 'Double-click selects the word, not the word and a space'},
      {kind: 'fixed', text: 'Dragging a guide off the page removes it'},
      {kind: 'fixed', text: 'Copy as PNG keeps clear backgrounds clear'},
      {kind: 'better', text: 'Quitting is instant'},
    ],
  },
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ALL_CHANGES = RELEASES.flatMap(release => release.changes);

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C4006F, #FF7CBE)',
  '--color-text-accent': 'light-dark(#C4006F, #FF8FC8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35001E)',
  '--color-accent-muted': 'light-dark(rgba(196, 0, 111, 0.1), rgba(255, 124, 190, 0.16))',
  '--color-neutral': 'light-dark(rgba(18, 18, 23, 0.07), rgba(236, 236, 242, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #0F0F12)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1A1F)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1A1F)',
  '--color-text-primary': 'light-dark(#121217, #ECECF2)',
  '--color-text-secondary': 'light-dark(#5D5D69, #9F9FAD)',
  '--color-border': 'light-dark(rgba(18, 18, 23, 0.13), rgba(236, 236, 242, 0.15))',
  '--color-track': 'light-dark(rgba(18, 18, 23, 0.18), rgba(236, 236, 242, 0.24))',
  '--text-label-size': '15px',
  '--sp-stage': 'light-dark(#F1F1F4, #18181D)',
  '--sp-dot': 'light-dark(#CFCFD8, #34343D)',
  '--sp-shape': 'light-dark(#FFFFFF, #2B2B33)',
  '--sp-line': 'light-dark(#B9B9C6, #565662)',
  '--sp-ink': 'light-dark(#121217, #ECECF2)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1232, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1160, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, marginInlineEnd: 'auto', fontSize: 20, fontWeight: 680, letterSpacing: '-0.035em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {paddingBlockStart: {default: 56, [PHONE]: 24}},
  heroIn: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 32, flexWrap: 'wrap'},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 92, [STACK]: 76, [PHONE]: 52}, lineHeight: 0.94, fontWeight: 620, letterSpacing: '-0.065em'},
  mine: {display: 'grid', gap: 8, width: {default: 270, [PHONE]: '100%'}},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 650},
  pink: {color: 'var(--color-text-accent)', fontWeight: 650},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- the year ----
  year: {position: 'relative', height: {default: 148, [PHONE]: 112}, marginBlockStart: {default: 44, [PHONE]: 30}, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  bar: {position: 'absolute', insetBlockEnd: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6, width: {default: 60, [PHONE]: 30}, height: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', font: 'inherit', fontSize: {default: 15, [PHONE]: 14}, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', transform: 'translateX(-50%)', borderRadius: 6, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineColor: 'var(--color-accent)', outlineOffset: 2},
  barMine: {color: 'var(--color-text-accent)', fontWeight: 650},
  bricks: {display: 'grid', gap: {default: 3, [PHONE]: 2}, width: {default: 34, [PHONE]: 20}},
  brick: {height: {default: 13, [PHONE]: 9}, borderRadius: 2, backgroundColor: {default: 'var(--color-track)', ':is(button:hover *)': 'var(--color-text-primary)'}, transitionProperty: 'background-color', transitionDuration: '160ms'},
  brickMine: {backgroundColor: {default: 'var(--color-accent)', ':is(button:hover *)': 'var(--color-text-primary)'}},
  months: {display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', marginBlockStart: 8, color: 'var(--color-text-secondary)', fontSize: 15},
  month: {visibility: {default: 'visible', [PHONE]: 'hidden'}},
  monthKept: {visibility: 'visible'},

  // ---- filters ----
  bar2: {position: 'sticky', insetBlockStart: 0, zIndex: 3, marginBlockStart: {default: 44, [PHONE]: 30}, backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  filters: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, paddingBlock: 12},
  kinds: {display: 'flex', gap: 4, marginInlineStart: -12},
  count: {marginInlineStart: 6, opacity: 0.7, fontVariantNumeric: 'tabular-nums'},
  search: {width: {default: 260, [PHONE]: '100%'}},

  // ---- releases ----
  release: {display: 'grid', gridTemplateColumns: {default: '184px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 12, paddingBlockStart: {default: 80, [PHONE]: 52}, scrollMarginBlockStart: 40},
  when: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 96, alignSelf: 'start', display: {default: 'block', [STACK]: 'flex'}, gap: 12, alignItems: 'baseline'},
  version: {fontSize: {default: 34, [STACK]: 24}, lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  title: {margin: 0, color: 'inherit', fontSize: {default: 42, [PHONE]: 32}, lineHeight: 1.06, fontWeight: 600, letterSpacing: '-0.048em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 12, marginBlockEnd: 22, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 640, textWrap: 'pretty'},
  changes: {margin: 0, padding: 0, listStyle: 'none'},
  change: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', columnGap: 16, paddingBlock: 6},
  mark: {backgroundColor: 'var(--color-accent-muted)', color: 'inherit', borderRadius: 3},
  here: {display: 'flex', alignItems: 'center', gap: 16, marginBlockStart: {default: 80, [PHONE]: 52}, color: 'var(--color-text-accent)', fontWeight: 650},
  hereLine: {flexGrow: 1, height: 2, backgroundColor: 'var(--color-accent)'},
  empty: {paddingBlock: 96},

  // ---- demos ----
  stage: {position: 'relative', overflow: 'hidden', marginBlockEnd: 24, borderRadius: 10, backgroundColor: 'var(--sp-stage)'},
  svg: {display: 'block', width: '100%', height: 'auto', touchAction: 'pan-y'},
  drag: {cursor: {default: 'grab', ':active': 'grabbing'}, touchAction: 'none', outlineStyle: 'none'},
  focus: {opacity: {default: 0, ':is(g:focus-visible > *)': 1}},
  panel: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr)) auto', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 14, alignItems: 'center', paddingInline: {default: 24, [PHONE]: 18}, paddingBlock: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  panelPair: {gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12, marginBlockEnd: 2, fontSize: 16},
  hint: {paddingInline: {default: 24, [PHONE]: 18}, paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},
  poster: {display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: {default: 330, [PHONE]: 280}, padding: {default: 32, [PHONE]: 20}},
  posterBig: {fontSize: {default: 124, [STACK]: 96, [PHONE]: 66}, lineHeight: 0.88, fontWeight: 700, letterSpacing: '-0.07em'},
  posterFoot: {display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: 18},

  // ---- end ----
  end: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 440px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 28, alignItems: 'end', marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlockStart: {default: 64, [PHONE]: 44}, paddingBlockEnd: {default: 88, [PHONE]: 60}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 42}, lineHeight: 1, fontWeight: 610, letterSpacing: '-0.058em', textWrap: 'balance'},
  form: {display: 'grid', gap: 14},
  formRow: {display: 'flex', gap: 8, alignItems: 'flex-start'},
  grow: {flexGrow: 1, minWidth: 0},
  footer: {display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, paddingBlockEnd: 40, color: 'var(--color-text-secondary)', fontSize: 16},
  smooth: {transitionProperty: 'fill, background-color, color', transitionDuration: {default: '160ms', [REDUCED]: '0ms'}},
});

// ============= DEMO: SNAPPING =============

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const NEIGHBOURS: Box[] = [
  {x: 40, y: 56, w: 130, h: 130},
  {x: 360, y: 70, w: 120, h: 250},
  {x: 60, y: 262, w: 176, h: 76},
];
const REACH = 7;

/** The closest edge or middle of a neighbour, if one is within reach. */
function snapAxis(start: number, size: number, targets: number[]): {start: number; line: number | null} {
  let best = {start, line: null as number | null, gap: REACH};
  for (const offset of [0, size / 2, size]) {
    for (const target of targets) {
      const gap = Math.abs(start + offset - target);
      if (gap < best.gap) best = {start: target - offset, line: target, gap};
    }
  }
  return best;
}

function SnapDemo() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [box, setBox] = useState<Box>({x: 208, y: 70, w: 116, h: 92});
  const svg = useRef<SVGSVGElement>(null);
  const grip = useRef<{dx: number; dy: number} | null>(null);
  const xs = NEIGHBOURS.flatMap(item => [item.x, item.x + item.w / 2, item.x + item.w]);
  const ys = NEIGHBOURS.flatMap(item => [item.y, item.y + item.h / 2, item.y + item.h]);

  const place = (x: number, y: number) => {
    const across = snapAxis(x, box.w, xs);
    const down = snapAxis(y, box.h, ys);
    setBox({...box, x: Math.round(Math.max(4, Math.min(516 - box.w, across.start))), y: Math.round(Math.max(4, Math.min(396 - box.h, down.start)))});
  };
  const point = (event: PointerEvent<SVGGElement>) => {
    const matrix = svg.current?.getScreenCTM()?.inverse();
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return {x: at.x, y: at.y};
  };
  const lift = (event: PointerEvent<SVGGElement>) => {
    const at = point(event);
    grip.current = {dx: at.x - box.x, dy: at.y - box.y};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<SVGGElement>) => {
    if (!grip.current) return;
    const at = point(event);
    place(at.x - grip.current.dx, at.y - grip.current.dy);
  };
  const nudge = (event: KeyboardEvent<SVGGElement>) => {
    const step = {ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8]}[event.key];
    if (!step) return;
    event.preventDefault();
    place(box.x + step[0], box.y + step[1]);
  };

  // Lines are drawn from where the box is now, so they are always true.
  const upright = xs.filter((x, i) => xs.indexOf(x) === i && [box.x, box.x + box.w / 2, box.x + box.w].some(edge => Math.abs(edge - x) < 0.6));
  const level = ys.filter((y, i) => ys.indexOf(y) === i && [box.y, box.y + box.h / 2, box.y + box.h].some(edge => Math.abs(edge - y) < 0.6));
  const right = NEIGHBOURS[1];
  const gap = right.x - (box.x + box.w);
  const middle = Math.max(right.y, Math.min(right.y + right.h, box.y + box.h / 2));
  const isBeside = gap > 26 && box.y + box.h > right.y && box.y < right.y + right.h;

  return (
    <div {...stylex.props(s.stage)}>
      <svg ref={svg} viewBox={isPhone ? '0 0 520 400' : '-190 0 900 400'} {...stylex.props(s.svg)}>
        <pattern id="sp-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1.1" fill="var(--sp-dot)" />
        </pattern>
        <rect x="-190" width="900" height="400" fill="url(#sp-dots)" />
        <g fill="var(--sp-shape)" stroke="var(--sp-line)" strokeWidth="1.5">
          <circle cx={105} cy={121} r={65} />
          <rect x={360} y={70} width={120} height={250} rx={18} />
          <rect x={60} y={262} width={176} height={76} rx={38} />
        </g>
        <g fill="var(--sp-line)">
          <rect x={380} y={92} width={80} height={66} rx={8} />
          <rect x={380} y={176} width={80} height={8} rx={4} />
          <rect x={380} y={194} width={56} height={8} rx={4} />
          <circle cx={98} cy={300} r={20} />
          <rect x={132} y={296} width={72} height={8} rx={4} />
        </g>
        <g stroke="var(--color-accent)" strokeWidth="1.5">
          {upright.map(x => (
            <line key={x} x1={x} x2={x} y1={0} y2={400} />
          ))}
          {level.map(y => (
            <line key={y} x1={-190} x2={710} y1={y} y2={y} />
          ))}
        </g>
        {isBeside && (
          <g>
            <path d={\`M\${box.x + box.w} \${middle}H\${right.x}M\${box.x + box.w + 1} \${middle - 6}v12M\${right.x - 1} \${middle - 6}v12\`} stroke="var(--color-accent)" strokeWidth="1.5" fill="none" />
            <rect x={box.x + box.w + gap / 2 - 17} y={middle - 12} width="34" height="24" rx="5" fill="var(--color-accent)" />
            <text x={box.x + box.w + gap / 2} y={middle + 5.5} textAnchor="middle" fontSize="15" fontWeight="650" fill="var(--color-on-accent)">
              {gap}
            </text>
          </g>
        )}
        <g role="button" tabIndex={0} aria-label={\`Box at \${box.x}, \${box.y}. Drag it or use the arrow keys\`} onPointerDown={lift} onPointerMove={move} onPointerUp={() => (grip.current = null)} onPointerCancel={() => (grip.current = null)} onKeyDown={nudge} {...stylex.props(s.drag)}>
          <rect x={box.x - 7} y={box.y - 7} width={box.w + 14} height={box.h + 14} rx={8} fill="none" stroke="var(--color-text-primary)" strokeWidth="2" {...stylex.props(s.focus)} />
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={4} fill="var(--sp-ink)" />
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={4} fill="none" stroke="var(--color-accent)" strokeWidth="2" />
          {[0, 1].flatMap(i => [0, 1].map(j => <rect key={\`\${i}\${j}\`} x={box.x + i * box.w - 5} y={box.y + j * box.h - 5} width="10" height="10" rx="1.5" fill="#FFFFFF" stroke="var(--color-accent)" strokeWidth="2" />))}
        </g>
      </svg>
      <div {...stylex.props(s.hint)}>Drag the box with the pink edge. {upright.length + level.length > 0 ? \`Lined up on \${upright.length + level.length === 1 ? 'one side' : \`\${upright.length + level.length} sides\`}.\` : 'Not lined up with anything yet.'}</div>
    </div>
  );
}

// ============= DEMO: CORNERS =============

type Pt = [number, number];
const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** One corner as a cubic. Smoothing starts the turn earlier and spreads it out. */
function cornerCurve(radius: number, smooth: number): [Pt, Pt, Pt, Pt] {
  const reach = radius * (1 + smooth * 0.75);
  const pull = 0.4477 - smooth * 0.2;
  return [[-reach, 0], [-reach * pull, 0], [0, reach * pull], [0, reach]];
}

/** Lines standing on the curve, as long as the curve is sharp. */
function comb(curve: [Pt, Pt, Pt, Pt]): {from: Pt; to: Pt}[] {
  const [a, b, c, d] = curve;
  return Array.from({length: 33}, (_, i) => {
    const t = i / 32;
    const ab = mix(a, b, t);
    const bc = mix(b, c, t);
    const cd = mix(c, d, t);
    const p = mix(ab, bc, t);
    const q = mix(bc, cd, t);
    const at = mix(p, q, t);
    const dx = 3 * (q[0] - p[0]);
    const dy = 3 * (q[1] - p[1]);
    const ddx = 6 * (cd[0] - 2 * bc[0] + ab[0]);
    const ddy = 6 * (cd[1] - 2 * bc[1] + ab[1]);
    const speed = Math.hypot(dx, dy);
    const bend = Math.abs(dx * ddy - dy * ddx) / speed ** 3;
    const length = 9 + bend * 5200;
    return {from: at, to: [at[0] + (dy / speed) * length, at[1] - (dx / speed) * length]};
  });
}

function CornerDemo() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [radius, setRadius] = useState(84);
  const [smooth, setSmooth] = useState(70);
  const curve = cornerCurve(radius, smooth / 100);
  const [a, b, c, d] = curve;
  const size = 300;
  const p = ([x, y]: Pt) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`;
  // The same corner, turned a quarter each time around a square.
  const turn = (pt: Pt, i: number): Pt => {
    const [x, y] = [pt[0] + size / 2, pt[1] - size / 2];
    return ([[x, y], [-y, x], [-x, -y], [y, -x]] as Pt[])[i];
  };
  const outline = [0, 1, 2, 3].map(i => \`\${i === 0 ? 'M' : 'L'}\${p(turn(a, i))}C\${p(turn(b, i))} \${p(turn(c, i))} \${p(turn(d, i))}\`).join('') + 'Z';
  const teeth = comb(curve);
  const crest = \`M\${teeth.map(tooth => p(turn(tooth.to, 0))).join('L')}\`;
  return (
    <div {...stylex.props(s.stage)}>
      <svg viewBox={isPhone ? '-215 -260 430 440' : '-430 -250 860 430'} role="img" aria-label={\`A square with \${radius} point corners, \${smooth}% smooth\`} {...stylex.props(s.svg)}>
        <path d={outline} fill="var(--sp-ink)" />
        <g stroke="var(--color-accent)" strokeWidth="1.3" fill="none">
          {teeth.map((tooth, i) => (
            <path key={i} d={\`M\${p(turn(tooth.from, 0))}L\${p(turn(tooth.to, 0))}\`} />
          ))}
          <path d={crest} strokeWidth="2.4" />
        </g>
        {[a, d].map((end, i) => {
          const at = turn(end, 0);
          return <circle key={i} cx={at[0]} cy={at[1]} r="5.5" fill="#FFFFFF" stroke="var(--color-accent)" strokeWidth="2" />;
        })}
      </svg>
      <div {...stylex.props(s.panel, s.panelPair)}>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Radius</span>
            <span {...stylex.props(s.strong, s.num)}>{radius}</span>
          </div>
          <Slider label="Radius" isLabelHidden valueDisplay="none" min={16} max={84} value={radius} onChange={setRadius} />
        </div>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Smooth</span>
            <span {...stylex.props(s.strong, s.num)}>{smooth}%</span>
          </div>
          <Slider label="Smooth" isLabelHidden valueDisplay="none" min={0} max={100} value={smooth} onChange={setSmooth} formatValue={value => \`\${value}%\`} />
        </div>
      </div>
    </div>
  );
}

// ============= DEMO: INK =============

function hslToRgb(h: number, sat: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const f = (n: number) => l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)];
}
function brightness(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Walk the ink away from the paper until it can be read. */
function inkFor(hue: number, paper: number, target: number): {light: number; ratio: number} {
  const base = brightness(hslToRgb(hue, 0.78, paper));
  const isDarker = contrast(base, 0) > contrast(base, 1);
  for (let step = 0; step <= 100; step++) {
    const light = isDarker ? paper - (step / 100) * paper : paper + (step / 100) * (1 - paper);
    const ratio = contrast(base, brightness(hslToRgb(hue, 0.78, light)));
    if (ratio >= target) return {light, ratio};
  }
  return {light: isDarker ? 0 : 1, ratio: contrast(base, isDarker ? 0 : 1)};
}

function ContrastDemo() {
  const [hue, setHue] = useState(152);
  const [paper, setPaper] = useState(62);
  const [target, setTarget] = useState('4.5');
  const ink = inkFor(hue, paper / 100, Number(target));
  const back = \`hsl(\${hue} 78% \${paper}%)\`;
  const front = \`hsl(\${hue} 78% \${(ink.light * 100).toFixed(0)}%)\`;
  return (
    <div {...stylex.props(s.stage)}>
      <div style={{backgroundColor: back, color: front}} {...stylex.props(s.poster, s.smooth)}>
        <span {...stylex.props(s.posterBig)}>
          Open
          <br />
          late
        </span>
        <span {...stylex.props(s.posterFoot, s.num)}>
          <span>Thursday until midnight</span>
          <span>{ink.ratio.toFixed(1)} to 1</span>
        </span>
      </div>
      <div {...stylex.props(s.panel)}>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Background hue</span>
            <span {...stylex.props(s.strong, s.num)}>{hue}°</span>
          </div>
          <Slider label="Background hue" isLabelHidden valueDisplay="none" min={0} max={359} value={hue} onChange={setHue} formatValue={value => \`\${value}°\`} />
        </div>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Lightness</span>
            <span {...stylex.props(s.strong, s.num)}>{paper}%</span>
          </div>
          <Slider label="Background lightness" isLabelHidden valueDisplay="none" min={8} max={94} value={paper} onChange={setPaper} formatValue={value => \`\${value}%\`} />
        </div>
        <SegmentedControl label="How strict" value={target} onChange={setTarget}>
          <SegmentedControlItem value="4.5" label="Clear" />
          <SegmentedControlItem value="7" label="Clearer" />
        </SegmentedControl>
      </div>
    </div>
  );
}

// ============= DEMO: SPRING =============

/** Where a spring is, from 0 to 1, a share of the way through its time. */
function spring(t: number, bounce: number): number {
  const damping = 1 - bounce * 0.86;
  const speed = 9;
  if (damping >= 0.999) return 1 - Math.exp(-speed * t) * (1 + speed * t);
  const wave = speed * Math.sqrt(1 - damping * damping) * 1.55;
  return 1 - Math.exp(-damping * speed * t) * (Math.cos(wave * t) + ((damping * speed) / wave) * Math.sin(wave * t));
}

function SpringDemo() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [bounce, setBounce] = useState(55);
  const [time, setTime] = useState(900);
  const [at, setAt] = useState(1);
  const frame = useRef(0);
  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);
  const play = () => {
    window.cancelAnimationFrame(frame.current);
    let begin = 0;
    const tick = (now: number) => {
      begin ||= now;
      const share = Math.min(1, (now - begin) / time);
      setAt(share);
      if (share < 1) frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
  };
  const w = isPhone ? 260 : 540;
  const h = 142;
  const y = (value: number) => 284 - value * h;
  const curve = \`M\${Array.from({length: 181}, (_, i) => \`\${(40 + (i / 180) * w).toFixed(1)} \${y(spring(i / 180, bounce / 100)).toFixed(1)}\`).join('L')}\`;
  const value = spring(at, bounce / 100);
  const lift = 40 + w + (isPhone ? 46 : 130);
  return (
    <div {...stylex.props(s.stage)}>
      <svg viewBox={isPhone ? '0 -22 400 352' : '0 -22 860 352'} role="img" aria-label={\`A spring with \${bounce}% bounce over \${time} milliseconds\`} {...stylex.props(s.svg)}>
        <g stroke="var(--sp-line)" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round">
          <line x1="40" x2={lift + (isPhone ? 34 : 60)} y1={y(1)} y2={y(1)} />
          <line x1="40" x2={lift + (isPhone ? 34 : 60)} y1={y(0)} y2={y(0)} />
        </g>
        <path d={curve} fill="none" stroke="var(--sp-ink)" strokeWidth="3.5" strokeLinejoin="round" />
        <line x1={40 + at * w} x2={lift} y1={y(value)} y2={y(value)} stroke="var(--color-accent)" strokeWidth="1.5" />
        <circle cx={40 + at * w} cy={y(value)} r="7" fill="#FFFFFF" stroke="var(--color-accent)" strokeWidth="3" />
        <rect x={lift - 34} y={y(value) - 34} width="68" height="68" rx="20" fill="var(--color-accent)" />
      </svg>
      <div {...stylex.props(s.panel)}>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Bounce</span>
            <span {...stylex.props(s.strong, s.num)}>{bounce}%</span>
          </div>
          <Slider label="Bounce" isLabelHidden valueDisplay="none" min={0} max={100} value={bounce} onChange={setBounce} onChangeEnd={play} formatValue={number => \`\${number}%\`} />
        </div>
        <div>
          <div {...stylex.props(s.dialHead)}>
            <span>Time</span>
            <span {...stylex.props(s.strong, s.num)}>{time} ms</span>
          </div>
          <Slider label="Time" isLabelHidden valueDisplay="none" min={200} max={2000} step={50} value={time} onChange={setTime} onChangeEnd={play} formatValue={number => \`\${number} ms\`} />
        </div>
        <Button size="lg" variant="primary" label="Play" icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} onClick={play} />
      </div>
    </div>
  );
}

const DEMOS: Record<Demo, () => ReactNode> = {snap: SnapDemo, corner: CornerDemo, contrast: ContrastDemo, spring: SpringDemo};

// ============= RELEASES =============

/** The change with the searched words marked. */
function Marked({text, query}: {text: string; query: string}) {
  const at = query === '' ? -1 : text.toLowerCase().indexOf(query);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark {...stylex.props(s.mark)}>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

function ReleaseEntry({release, changes, query, isNew, entryRef}: {release: Release; changes: Change[]; query: string; isNew: boolean; entryRef: (element: HTMLElement | null) => void}) {
  const Picture = release.demo ? DEMOS[release.demo] : null;
  return (
    <article ref={entryRef} {...stylex.props(s.release)}>
      <div {...stylex.props(s.when)}>
        <div {...stylex.props(s.version)}>{release.version}</div>
        <div {...stylex.props(s.quiet)}>{release.date}</div>
        {isNew && <div {...stylex.props(s.pink)}>New to you</div>}
      </div>
      <div>
        <h2 {...stylex.props(s.title)}>
          <Marked text={release.title} query={query} />
        </h2>
        <p {...stylex.props(s.lead)}>{release.lead}</p>
        {Picture && <Picture />}
        <ul {...stylex.props(s.changes)}>
          {changes.map(change => (
            <li key={change.text} {...stylex.props(s.change)}>
              <span {...stylex.props(change.kind === 'new' ? s.pink : s.quiet)}>{KIND_NAME[change.kind]}</span>
              <span>
                <Marked text={change.text} query={query} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function Subscribe() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [often, setOften] = useState('each');
  const [isDone, setDone] = useState(false);
  const [isCopied, setCopied] = useState(false);
  const submit = () => {
    if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setDone(true);
    else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
  };
  const copy = () => {
    void navigator.clipboard?.writeText('https://splay.example/changes.xml').catch(() => undefined);
    setCopied(true);
  };
  return (
    <div {...stylex.props(s.form)}>
      {isDone ? (
        <p role="status" style={{margin: 0}} {...stylex.props(s.lead)}>
          Done. {email.trim()} gets a note {often === 'each' ? 'with each release' : 'on the first of the month'}, with a demo you can play with.
        </p>
      ) : (
        <>
          <SegmentedControl label="How often" size="lg" layout="fill" value={often} onChange={setOften}>
            <SegmentedControlItem value="each" label="Each release" />
            <SegmentedControlItem value="month" label="Once a month" />
          </SegmentedControl>
          <div {...stylex.props(s.formRow)}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                type="email"
                size="lg"
                label="Your email"
                isLabelHidden
                placeholder="you@studio.com"
                value={email}
                onChange={value => {
                  setEmail(value);
                  setError('');
                }}
                onEnter={submit}
                status={error ? {type: 'error', message: error} : undefined}
                width="100%"
              />
            </div>
            <Button size="lg" variant="primary" label="Tell me" onClick={submit} />
          </div>
        </>
      )}
      <div>
        <Button variant="ghost" label={isCopied ? 'Feed link copied' : 'Copy the feed link'} icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" color="inherit" />} onClick={copy} style={{marginInlineStart: -12}} />
      </div>
    </div>
  );
}

// ============= PAGE =============

function SplayMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 21 3 5.5M12 21 21 5.5M12 21V3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="12" cy="20.5" r="3" fill="var(--color-accent)" />
    </svg>
  );
}

export default function ChangelogWhatsNew() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [mine, setMine] = useState('4.2');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [query, setQuery] = useState('');
  const entries = useRef(new Map<string, HTMLElement>());
  const endRef = useRef<HTMLElement>(null);

  const words = query.trim().toLowerCase();
  const mineAt = RELEASES.findIndex(release => release.version === mine);
  const missed = RELEASES.slice(0, mineAt);
  const missedChanges = missed.reduce((sum, release) => sum + release.changes.length, 0);
  const shown = RELEASES.map((release, at) => {
    const isWhole = words !== '' && \`\${release.title} \${release.version}\`.toLowerCase().includes(words);
    return {release, at, changes: release.changes.filter(change => (kind === 'all' || change.kind === kind) && (words === '' || isWhole || change.text.toLowerCase().includes(words)))};
  }).filter(item => item.changes.length > 0);
  // The line sits above the version you have, or above the next older one that matches.
  const hereAt = mineAt > 0 ? shown.findIndex(item => item.at >= mineAt) : -1;

  const clear = () => {
    setKind('all');
    setQuery('');
  };
  const jump = (version: string) => {
    clear();
    window.requestAnimationFrame(() => entries.current.get(version)?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  };
  const links = [
    {label: 'Get updates', onClick: () => endRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'})},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <SplayMark />
                Splay
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label={\`Update to \${RELEASES[0].version}\`} isDisabled={mine === RELEASES[0].version} onClick={() => setMine(RELEASES[0].version)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.wrap, s.hero)}>
                <div {...stylex.props(s.heroIn)}>
                  <h1 {...stylex.props(s.h1)}>What’s new</h1>
                  <div {...stylex.props(s.mine)}>
                    <Selector label="The version you have" size="lg" value={mine} onChange={value => setMine(value)} options={RELEASES.map(release => ({value: release.version, label: \`Splay \${release.version}\`}))} width="100%" />
                    <span aria-live="polite">
                      {missed.length === 0 ? (
                        <span {...stylex.props(s.quiet)}>You have everything on this page</span>
                      ) : (
                        <>
                          <span {...stylex.props(s.pink)}>{missedChanges} changes</span> since then
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <div {...stylex.props(s.year)}>
                  {RELEASES.map((release, at) => {
                    const isMissed = at < mineAt;
                    return (
                      <button key={release.version} type="button" aria-label={\`Go to \${release.version}, \${release.date}, \${release.changes.length} changes\`} onClick={() => jump(release.version)} style={{insetInlineStart: \`\${(release.day / 365) * 100}%\`}} {...stylex.props(s.bar, isMissed && s.barMine)}>
                        {release.version}
                        <span {...stylex.props(s.bricks)}>
                          {release.changes.map(change => (
                            <span key={change.text} {...stylex.props(s.brick, isMissed && s.brickMine)} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div aria-hidden {...stylex.props(s.months)}>
                  {MONTHS.map((month, i) => (
                    <span key={month} {...stylex.props(s.month, i % 3 === 0 && s.monthKept)}>
                      {month}
                    </span>
                  ))}
                </div>
              </section>

              <div {...stylex.props(s.bar2)}>
                <div {...stylex.props(s.wrap, s.filters)}>
                  <div role="group" aria-label="Kind of change" {...stylex.props(s.kinds)}>
                    {(['all', 'new', 'better', 'fixed'] as const).map(item => {
                      const isOn = kind === item;
                      const name = item === 'all' ? 'All' : KIND_NAME[item];
                      const count = item === 'all' ? ALL_CHANGES.length : ALL_CHANGES.filter(change => change.kind === item).length;
                      return (
                        <Button key={item} size="lg" variant={isOn ? 'secondary' : 'ghost'} aria-pressed={isOn} label={\`\${name}, \${count}\`} onClick={() => setKind(item)}>
                          {name}
                          <span {...stylex.props(s.count)}>{count}</span>
                        </Button>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.search)}>
                    <TextInput size="lg" label="Search changes" isLabelHidden placeholder="Search changes" startIcon={SearchIcon} hasClear value={query} onChange={value => setQuery(value)} width="100%" />
                  </div>
                </div>
              </div>

              <div {...stylex.props(s.wrap)}>
                {shown.map(({release, at, changes}, i) => (
                  <div key={release.version}>
                    {i === hereAt && (
                      <div {...stylex.props(s.here)}>
                        <span {...stylex.props(s.hereLine)} />
                        You have {mine}
                        <span {...stylex.props(s.hereLine)} />
                      </div>
                    )}
                    <ReleaseEntry
                      release={release}
                      changes={changes}
                      query={words}
                      isNew={at < mineAt}
                      entryRef={element => {
                        if (element) entries.current.set(release.version, element);
                        else entries.current.delete(release.version);
                      }}
                    />
                  </div>
                ))}
                {shown.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState title={\`Nothing about “\${query.trim()}” this year\`} description="It may be older. Version 3.6 and before are in the archive." actions={<Button size="lg" label="Show everything" onClick={clear} />} />
                  </div>
                )}

                <section ref={endRef} {...stylex.props(s.end)}>
                  <h2 {...stylex.props(s.h2)}>The next one is in January</h2>
                  <Subscribe />
                </section>
                <footer {...stylex.props(s.footer)}>
                  <span>Splay is made by nineteen people in Utrecht.</span>
                  <span>Older versions stay free to download.</span>
                </footer>
              </div>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};