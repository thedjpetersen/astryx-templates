var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Home Renovation & General Contractor — the site for Red Pencil Builders, a
 * crew of nine who redo old houses in Pittsburgh.
 *
 * Frame: LayoutHeader (mark, links, ask) | LayoutContent, one scrolling page:
 * the drag picture, the papers, the floor plan with its estimate and weeks, the
 * last five jobs, a measuring visit.
 *
 * The red pencil runs through all of it. It writes on the "before" rooms, it is
 * the handle you drag, and it hatches the rooms you pick on the floor plan. A
 * denser hatch means a bigger job.
 *
 * Responsive contract:
 * - >=1000px: words on the left, the drag picture to the right edge, plan and
 *   estimate side by side.
 * - 641-999px: everything stacks, the picture is full width.
 * - <=640px: the picture crops to a square, the weeks keep their bars, the job
 *   table becomes a list.
 *
 * Container policy: no cards. Ruled lines, one plan and one picture.
 *
 * Fixture policy: fixed rooms, prices and jobs. No clocks, randomness, or
 * photos. Both sides of each picture are drawn on the same corners, so they line up.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MenuIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type SceneId = 'kitchen' | 'bath' | 'attic';
const SCENES: {id: SceneId; name: string; where: string; facts: string}[] = [
  {id: 'kitchen', name: 'Kitchen', where: 'Holden Street, 1924 row house', facts: 'One wall out, one window wider. 11 weeks, $46,200.'},
  {id: 'bath', name: 'Bathroom', where: 'Beechwood Boulevard, 1951 brick', facts: 'Tub out, shower in, one leak found. 5 weeks, $27,900.'},
  {id: 'attic', name: 'Attic', where: 'Emerson Street, 1911 foursquare', facts: 'Two skylights and a warm floor. 9 weeks, $38,400.'},
];

type RoomId = 'kitchen' | 'bath' | 'powder' | 'living' | 'bedroom' | 'porch';
type Scope = 'light' | 'refit' | 'studs';
const SCOPES: {id: Scope; name: string; text: string}[] = [
  {id: 'light', name: 'Freshen', text: 'Paint, fixtures, no walls'},
  {id: 'refit', name: 'Refit', text: 'New everything, same layout'},
  {id: 'studs', name: 'Full gut', text: 'Walls move'},
];
interface Room {
  id: RoomId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** In thousands. */
  cost: Record<Scope, number>;
  weeks: Record<Scope, number>;
}
const ROOMS: Room[] = [
  {id: 'kitchen', name: 'Kitchen', x: 20, y: 20, w: 240, h: 180, cost: {light: 14, refit: 42, studs: 76}, weeks: {light: 3, refit: 8, studs: 12}},
  {id: 'powder', name: 'Half bath', x: 260, y: 20, w: 100, h: 100, cost: {light: 4, refit: 11, studs: 18}, weeks: {light: 1, refit: 3, studs: 4}},
  {id: 'bath', name: 'Bathroom', x: 360, y: 20, w: 240, h: 140, cost: {light: 8, refit: 24, studs: 38}, weeks: {light: 2, refit: 5, studs: 7}},
  {id: 'living', name: 'Living room', x: 20, y: 200, w: 340, h: 160, cost: {light: 6, refit: 16, studs: 34}, weeks: {light: 2, refit: 4, studs: 7}},
  {id: 'bedroom', name: 'Bedroom', x: 360, y: 160, w: 240, h: 200, cost: {light: 4, refit: 12, studs: 26}, weeks: {light: 1, refit: 3, studs: 6}},
  {id: 'porch', name: 'Porch', x: 20, y: 360, w: 580, h: 80, cost: {light: 5, refit: 18, studs: 34}, weeks: {light: 2, refit: 4, studs: 8}},
];

const PAPERS = [
  {name: 'Licensed', text: 'Pennsylvania PA148220, and we pull every permit in our own name.'},
  {name: 'Bonded', text: 'To $50,000. If we vanish, you are paid.'},
  {name: 'Insured', text: 'To $2 million, with your address on the certificate.'},
  {name: 'Lead-safe', text: 'Most houses here were painted before 1978. We test first.'},
];

const JOBS = [
  {where: 'Holden Street', what: 'Kitchen, one wall out', said: 10, took: 11, quote: 44800, paid: 46200},
  {where: 'Beechwood Boulevard', what: 'Bathroom', said: 5, took: 5, quote: 27900, paid: 27900},
  {where: 'Emerson Street', what: 'Attic to bedroom', said: 9, took: 9, quote: 38400, paid: 38400},
  {where: 'Fernwald Road', what: 'Porch, rebuilt', said: 6, took: 9, quote: 21000, paid: 21000},
  {where: 'Wightman Street', what: 'Kitchen and half bath', said: 12, took: 11, quote: 58300, paid: 57100},
];
const VISITS = ['Tue, Jan 12', 'Thu, Jan 14', 'Sat, Jan 16'];

const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
type Picked = Partial<Record<RoomId, Scope>>;

interface Plan {
  low: number;
  high: number;
  weeks: number;
  plans: number;
  bars: {room: Room; start: number; messy: number; end: number}[];
}
/** Paperwork first, then rooms two weeks apart. Two or more rooms share a dumpster. */
function planFor(picked: Picked): Plan {
  const rooms = ROOMS.filter(room => picked[room.id]);
  const hasStuds = rooms.some(room => picked[room.id] === 'studs');
  const plans = hasStuds ? 5 : 3;
  const sum = rooms.reduce((total, room) => total + room.cost[picked[room.id] as Scope], 0) * (rooms.length > 1 ? 0.94 : 1);
  const bars = rooms.map((room, i) => {
    const long = room.weeks[picked[room.id] as Scope];
    const start = plans + i * 2;
    return {room, start, messy: start + Math.ceil(long * 0.55), end: start + long};
  });
  return {low: Math.round(sum * 0.9) * 1000, high: Math.round(sum * 1.14) * 1000, weeks: Math.max(0, ...bars.map(bar => bar.end)), plans, bars};
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#BE2F27, #FF8A7A)',
  '--color-text-accent': 'light-dark(#B12A22, #FF9C8E)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35060A)',
  '--color-accent-muted': 'light-dark(rgba(190, 47, 39, 0.1), rgba(255, 138, 122, 0.17))',
  '--color-neutral': 'light-dark(rgba(38, 35, 30, 0.08), rgba(240, 234, 222, 0.12))',
  '--color-background-body': 'light-dark(#FAF9F6, #181715)',
  '--color-background-surface': 'light-dark(#FFFFFF, #24221F)',
  '--color-background-card': 'light-dark(#FFFFFF, #24221F)',
  '--color-text-primary': 'light-dark(#26231E, #F2EDE3)',
  '--color-text-secondary': 'light-dark(#665F54, #B6AE9F)',
  '--color-border': 'light-dark(rgba(38, 35, 30, 0.19), rgba(240, 234, 222, 0.2))',
  '--size-element-md': '40px',
  '--size-element-lg': '48px',
  '--text-label-size': '16px',
  '--text-body-size': '16px',
  '--rp-plan': 'light-dark(#EDEBE4, #211F1C)',
  '--rp-wall': 'light-dark(#26231E, #E9E3D7)',
  '--rp-thin': 'light-dark(#8C8475, #8F8778)',
  '--rp-wood': 'light-dark(#C9965B, #C08D54)',
  '--rp-gray': 'light-dark(#A39B8C, #6E675B)',
} as CSSProperties;

const DISPLAY = 'Rockwell, "Zilla Slab", "Roboto Slab", "American Typewriter", Georgia, serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--color-background-body)', borderBlockEndWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', minHeight: 48, paddingInline: {default: 0, '@media (max-width: 1271px)': 20, [PHONE]: 4}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontFamily: DISPLAY, fontSize: {default: 23, [PHONE]: 21}, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},
  cta: {paddingInline: 22},
  wide: {width: {default: 'auto', [PHONE]: '100%'}},

  // ---- the picture ----
  hero: {display: 'grid', gridTemplateColumns: {default: 'minmax(36px, 1fr) minmax(0, 390px) minmax(0, 810px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'stretch', paddingBlockStart: {default: 14, [PHONE]: 4}},
  words: {gridColumn: {default: 2, [STACK]: 1}, display: 'flex', flexDirection: 'column', alignItems: 'start', paddingInlineEnd: {default: 44, [STACK]: 36, [PHONE]: 20}, paddingInlineStart: {default: 0, [STACK]: 36, [PHONE]: 20}, paddingBlockEnd: {default: 0, [STACK]: 28}},
  h1: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 600, fontSize: {default: 'clamp(50px, 4.7vw, 66px)', [STACK]: 60, [PHONE]: 45}, lineHeight: 1, letterSpacing: '-0.038em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 20, marginBlockEnd: 26, fontSize: 18, lineHeight: '28px', textWrap: 'pretty', maxWidth: 460},
  note: {marginBlockStart: {default: 'auto', [STACK]: 26}, paddingBlockStart: 20},
  noteName: {fontFamily: DISPLAY, fontWeight: 600, fontSize: 21, lineHeight: '28px'},
  show: {gridColumn: {default: '3 / 5', [STACK]: 1}},
  drag: {position: 'relative', height: {default: 600, [STACK]: 'min(66vw, 600px)', [PHONE]: 400}, overflow: 'hidden', touchAction: 'pan-y', userSelect: 'none', cursor: 'ew-resize'},
  side: {position: 'absolute', inset: 0},
  sideArt: {display: 'block', width: '100%', height: '100%'},
  line: {position: 'absolute', insetBlock: 0, width: 0},
  handle: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: -26,
    width: 52,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'ew-resize',
    touchAction: 'none',
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: '#FFFFFF',
    outlineOffset: -6,
  },
  handleArt: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  tag: {position: 'absolute', insetBlockStart: 16, paddingInline: 14, minHeight: 34, display: 'flex', alignItems: 'center', borderRadius: 4, fontWeight: 600, pointerEvents: 'none', backgroundColor: '#FAF7F0', color: '#26231E'},
  tagA: {insetInlineStart: 16},
  tagB: {insetInlineEnd: 16},
  tabs: {marginBlockStart: 14, paddingInline: {default: 0, [STACK]: 36, [PHONE]: 20}},

  // ---- papers ----
  papers: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 36, rowGap: 24, marginBlockStart: {default: 64, [PHONE]: 48}},
  paper: {display: 'grid', gridTemplateColumns: '30px minmax(0, 1fr)', columnGap: 10},
  strong: {fontFamily: DISPLAY, fontWeight: 700, fontSize: 21, lineHeight: '28px', letterSpacing: '-0.015em'},
  quiet: {color: 'var(--color-text-secondary)'},

  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontFamily: DISPLAY, fontWeight: 600, fontSize: {default: 54, [PHONE]: 38}, lineHeight: 1.03, letterSpacing: '-0.036em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 18, lineHeight: '28px', color: 'var(--color-text-secondary)', maxWidth: 580, textWrap: 'pretty'},
  body: {margin: 0, fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},

  // ---- the plan ----
  estimate: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 6fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 32, marginBlockStart: {default: 40, [PHONE]: 26}, alignItems: 'start'},
  plan: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--rp-plan)', borderRadius: 6},
  room: {cursor: 'pointer', outlineStyle: 'none'},
  roomFill: {fill: {default: 'transparent', ':is(g:hover > *)': 'var(--color-accent-muted)'}, strokeWidth: {default: 0, ':is(g:focus-visible > *)': 5}, stroke: 'var(--color-accent)'},
  list: {display: 'grid'},
  line2: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto 44px', [PHONE]: 'minmax(0, 1fr) 44px'}, columnGap: 10, rowGap: 6, alignItems: 'center', paddingBlock: 12, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  scope: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}},
  empty: {minHeight: 120, display: 'grid', alignContent: 'center', color: 'var(--color-text-secondary)', fontSize: 18},
  range: {fontFamily: DISPLAY, fontWeight: 600, fontSize: {default: 44, [PHONE]: 34}, lineHeight: 1.1, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', marginBlockStart: 24},

  // ---- the weeks ----
  weeks: {marginBlockStart: {default: 44, [PHONE]: 32}},
  weekRow: {display: 'grid', gridTemplateColumns: {default: '120px minmax(0, 1fr)', [PHONE]: '92px minmax(0, 1fr)'}, alignItems: 'center', columnGap: 12},
  lane: {position: 'relative', height: 42, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  bar: {position: 'absolute', insetBlock: 7, borderRadius: 3, transitionProperty: 'inset-inline-start, width', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}},
  barPlans: {backgroundColor: 'var(--rp-gray)'},
  barMessy: {backgroundColor: 'var(--color-accent)'},
  barFinish: {backgroundColor: 'var(--rp-wood)'},
  scale: {position: 'relative', height: 26},
  scaleNum: {position: 'absolute', transform: 'translateX(-50%)', fontSize: 15, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 26, rowGap: 6, marginBlockStart: 16},
  keyItem: {display: 'flex', alignItems: 'center', gap: 9},
  keyDot: {width: 18, height: 12, borderRadius: 2},

  // ---- jobs ----
  jobs: {marginBlockStart: {default: 34, [PHONE]: 20}},
  job: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 3fr) minmax(0, 4fr)', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 24, rowGap: 2, alignItems: 'baseline', paddingBlock: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  jobWhere: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  over: {color: 'var(--color-text-accent)', fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- visit ----
  visit: {marginBlockStart: {default: 120, [PHONE]: 80}, backgroundColor: 'var(--rp-plan)', paddingBlock: {default: 84, [PHONE]: 52}},
  visitIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 30, alignItems: 'start'},
  form: {display: 'grid', gap: 18},
  foot: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 32, rowGap: 8, paddingBlock: 36, color: 'var(--color-text-secondary)'},
});

// ============= RED PENCIL =============

const HAND = '"Bradley Hand", "Segoe Print", "Marker Felt", "Comic Sans MS", cursive';

function Note({x, y, children, turn = -4, size = 27}: {x: number; y: number; children: string; turn?: number; size?: number}) {
  const half = children.length * size * 0.29 + 10;
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${turn})\`}>
      <rect x={-half} y={-size} width={half * 2} height={size * 1.45} rx="4" fill="#FFF9EC" opacity="0.9" />
      <text textAnchor="middle" fontFamily={HAND} fontSize={size} fontWeight="700" fill="#BE2F27">
        {children}
      </text>
    </g>
  );
}
const MARK = {stroke: '#CF3328', strokeWidth: 6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

// ============= SIX PICTURES =============
// All 1000 by 640. The floor starts at y 470 on both sides of each pair.

const DOTS = Array.from({length: 84}, (_, i) => [(i % 14) * 74 + (Math.floor(i / 14) % 2) * 37 + 10, Math.floor(i / 14) * 76 + 30]);
const CHECKS = Array.from({length: 44}, (_, i) => [(i % 11) * 100 - (Math.floor(i / 11) % 2) * 50 - 20, 470 + Math.floor(i / 11) * 44]);

function KitchenBefore() {
  return (
    <>
      <rect width="1000" height="470" fill="#D8C187" />
      <g fill="#C2A764">
        {DOTS.map(dot => (
          <path key={dot.join()} d={\`M\${dot[0]} \${dot[1]}q8-12 16 0q-8 12-16 0Zm8-14v28\`} />
        ))}
      </g>
      <rect y="470" width="1000" height="170" fill="#B9A077" />
      <g fill="#9C825A">
        {CHECKS.map(tile => (
          <rect key={tile.join()} x={tile[0]} y={tile[1]} width="50" height="44" />
        ))}
      </g>
      <rect width="1000" height="22" fill="#C9B277" />
      <rect x="300" y="22" width="330" height="20" rx="4" fill="#B8B4A4" />
      <rect x="312" y="40" width="306" height="13" rx="6" fill="#F4FBE6" />
      <path d="M700 0c30 40-10 70 24 96 20 16 4 40 14 52h22c-4-40 30-60 10-90-14-20 6-40 0-58Z" fill="#A98C4C" opacity="0.55" />
      <g fill="#6F4A2D">
        <rect x="50" y="66" width="330" height="150" />
        <rect x="50" y="338" width="570" height="132" />
      </g>
      <g fill="#825937" stroke="#53351E" strokeWidth="4">
        <rect x="60" y="76" width="96" height="130" />
        <rect x="272" y="76" width="96" height="130" />
        <rect x="60" y="350" width="88" height="106" />
        <rect x="160" y="350" width="80" height="106" />
        <rect x="400" y="350" width="98" height="106" />
        <rect x="510" y="350" width="98" height="106" />
      </g>
      <rect x="166" y="76" width="96" height="130" fill="#3F2814" />
      <path d="M180 200v-36h22v36ZM208 200v-54h16v54ZM230 200v-30h20v30Z" fill="#C8B48A" />
      <g transform="rotate(9 166 76)">
        <rect x="166" y="78" width="94" height="130" fill="#825937" stroke="#53351E" strokeWidth="4" />
        <circle cx="248" cy="180" r="5" fill="#C9A24A" />
      </g>
      <g fill="#C9A24A">
        <circle cx="146" cy="190" r="5" />
        <circle cx="284" cy="190" r="5" />
        <circle cx="138" cy="370" r="5" />
        <circle cx="170" cy="370" r="5" />
        <circle cx="488" cy="370" r="5" />
        <circle cx="520" cy="370" r="5" />
      </g>
      <rect x="44" y="322" width="582" height="18" fill="#C6AE86" />
      <rect x="252" y="306" width="136" height="164" fill="#EDE5D0" />
      <path d="M252 306h136v-24H252Z" fill="#D8CDB2" />
      <path d="M270 374h100v72H270Z" fill="#3A332B" />
      <path d="M272 304h34M332 304h34" stroke="#2B2622" strokeWidth="7" strokeLinecap="round" />
      <path d="M284 296v-26h42v26Z" fill="#8E3B2C" />
      <path d="M326 280h22" stroke="#8E3B2C" strokeWidth="6" strokeLinecap="round" />
      <rect x="430" y="104" width="136" height="136" fill="#F1ECDD" />
      <rect x="440" y="114" width="116" height="116" fill="#A9BFC4" />
      <path d="M498 114v116M440 172h116" stroke="#F1ECDD" strokeWidth="6" />
      <path d="M436 104c4 50 24 60 52 62-20-14-28-34-28-62ZM560 104c-4 50-24 60-52 62 20-14 28-34 28-62Z" fill="#E9A6A0" />
      <path d="M470 322v-34c0-14 26-14 26 0v8" stroke="#A7A59C" strokeWidth="8" fill="none" />
      <path d="M526 322c0-12 6-18 20-18s20 6 20 18ZM532 304c0-10 28-10 28 0M540 294c0-8 14-8 14 0" fill="#B9C7C4" stroke="#8FA09C" strokeWidth="3" />
      <path d="M72 322v-30h26v30ZM106 322v-46h20v46ZM134 322v-24h34v24Z" fill="#8A7B53" />
      <rect x="640" y="150" width="118" height="320" rx="12" fill="#E5D9BA" />
      <path d="M640 262h118" stroke="#C3B48E" strokeWidth="5" />
      <path d="M744 200v44M744 280v60" stroke="#A89871" strokeWidth="8" strokeLinecap="round" />
      <path d="M660 176h34v26h-34ZM664 218h22v26h-22Z" fill="#FFF7E2" />
      <path d="M700 178h26v34h-26Z" fill="#E1927F" />
      <rect x="790" width="210" height="470" fill="#CDB377" />
      <path d="M790 0h12v470h-12Z" fill="#B0945A" />
      <path d="M850 120h84v100h-84Z" fill="#F6EED8" />
      <path d="M850 120h84v28h-84Z" fill="#7C94A0" />
      <path d="M860 160h64M860 176h64M860 192h64M860 208h40" stroke="#C6B78F" strokeWidth="5" />

      <path d="M822 60 966 430M970 64 818 426" {...MARK} />
      <Note x={848} y={292} turn={-7}>
        this wall goes
      </Note>
      <path d="M420 88c50-26 130-24 160 4 24 50 20 130-6 164-46 20-120 18-154-4-24-40-22-120 0-164Z" {...MARK} />
      <path d="M600 170h32m-12-12 14 12-14 12M400 170h-30m12-12-14 12 14 12" {...MARK} />
      <Note x={414} y={58} turn={-3}>
        much wider
      </Note>
      <Note x={312} y={246} turn={4}>
        hinge again?
      </Note>
    </>
  );
}

const PLANKS = [470, 492, 520, 554, 594];
function KitchenAfter() {
  return (
    <>
      <rect width="1000" height="470" fill="#F2ECE0" />
      <rect x="780" width="220" height="470" fill="#E7DECD" />
      <rect y="470" width="1000" height="170" fill="#CB9D66" />
      {PLANKS.map((y, i) => (
        <path key={y} d={\`M0 \${y}h1000M\${120 + i * 90} \${y}v26M\${520 + i * 60} \${y}v26M\${860 - i * 70} \${y}v30\`} stroke="#B2844F" strokeWidth="3" />
      ))}

      {/* what the wall was hiding */}
      <rect x="826" y="96" width="140" height="190" fill="#26302C" />
      <rect x="834" y="104" width="124" height="174" fill="#CBE2DF" />
      <path d="M834 230c30-24 60-10 124-30v78H834Z" fill="#7FA57F" />
      <path d="M896 104v174M834 190h124" stroke="#26302C" strokeWidth="5" />
      <path d="M822 380c0-18 10-24 26-24h120c18 0 26 8 32 20v94H822Z" fill="#C66B45" />
      <path d="M808 398c0-16 32-16 32 0v72h-32ZM836 420h164v26H836Z" fill="#A95636" />
      <path d="M876 372h46v44h-46Z" fill="#F0D9A6" transform="rotate(-8 899 394)" />
      <rect x="770" width="34" height="470" fill="#C99A62" />
      <rect x="770" width="230" height="40" fill="#C99A62" />
      <path d="M770 40h230" stroke="#A97D48" strokeWidth="4" />

      {/* window, three times wider */}
      <rect x="398" y="70" width="352" height="222" fill="#26302C" />
      <rect x="408" y="80" width="332" height="202" fill="#D5EAEA" />
      <circle cx="668" cy="130" r="26" fill="#FBE8B4" />
      <path d="M408 214c50-50 90-20 130-34s90-50 202-6v108H408Z" fill="#9BBD96" />
      <path d="M408 250c80-34 180-10 332-28v60H408Z" fill="#6E9A72" />
      <path d="M470 282v-90" stroke="#5A4630" strokeWidth="7" />
      <circle cx="470" cy="170" r="42" fill="#5E8B62" />
      <circle cx="446" cy="190" r="24" fill="#6E9A72" />
      <path d="M518 80v202M630 80v202" stroke="#26302C" strokeWidth="7" />

      {/* tile, shelves, hood */}
      <rect x="50" y="70" width="348" height="256" fill="#D4DFD0" />
      <path d={Array.from({length: 10}, (_, i) => \`M50 \${96 + i * 26}h348\`).join('') + Array.from({length: 13}, (_, i) => \`M\${76 + i * 26} 70v256\`).join('')} stroke="#C1D0BE" strokeWidth="3" />
      <path d="M94 122h26v26H94ZM198 200h26v26h-26ZM328 148h26v26h-26ZM146 252h26v26h-26ZM354 252h26v26h-26Z" fill="#BFD1BD" />
      <path d="M256 0h110v120l26 60H230l26-60Z" fill="#FBF7EE" />
      <path d="M230 180h162v14H230Z" fill="#C99A62" />
      <path d="M62 170h150v11H62ZM62 242h150v11H62Z" fill="#B98549" />
      <path d="M74 170c0-26 40-26 40 0ZM80 156c0-22 28-22 28 0Z" fill="#FFFDF6" />
      <path d="M128 170v-30h22v30ZM156 170v-22h18v22ZM180 170v-40h14v40Z" fill="#C66B45" />
      <path d="M78 242v-34h26v34ZM112 242v-26h22v26Z" fill="#FFFDF6" />
      <path d="M160 242v-20h30v20Z" fill="#2F5D4E" />
      <path d="M176 222c-22-4-24-26-20-34 14 4 20 18 20 34Zm0 0c18-6 22-24 18-34-14 6-18 20-18 34Z" fill="#5E8B62" />

      {/* green cabinets, stone top */}
      <rect x="50" y="338" width="700" height="132" fill="#2F5D4E" />
      <g fill="none" stroke="#24493D" strokeWidth="4">
        <path d="M60 350h80v108H60ZM150 350h84v108h-84ZM400 350h110v108H400ZM520 350h110v108H520ZM640 350h100v108H640Z" />
      </g>
      <path d="M88 366h26M178 366h28M440 366h30M560 366h30M676 366h28" stroke="#D3A650" strokeWidth="7" strokeLinecap="round" />
      <rect x="44" y="322" width="712" height="17" fill="#FFFDF8" />
      <rect x="244" y="316" width="146" height="154" fill="#C9CDCB" />
      <path d="M262 380h110v66H262Z" fill="#2D3331" />
      <path d="M262 366h110" stroke="#8D9492" strokeWidth="7" strokeLinecap="round" />
      <path d="M266 314h102" stroke="#2D3331" strokeWidth="7" strokeLinecap="round" />
      <path d="M286 306v-28h50v28ZM280 278h62" fill="#3F6E8A" stroke="#3F6E8A" strokeWidth="7" strokeLinecap="round" />
      <path d="M570 322v-44c0-24 38-24 38 0v10" stroke="#D3A650" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M684 322v-30h36v30Z" fill="#C66B45" />
      <path d="M702 292c-30-8-30-40-22-54 18 10 24 34 22 54Zm0 0c26-10 28-38 20-52-18 10-22 34-20 52Z" fill="#4F7F58" />

      {/* island */}
      <ellipse cx="520" cy="606" rx="300" ry="16" fill="#5A3A1C" opacity="0.25" />
      <path d="M262 430h500v18H262Z" fill="#FFFDF8" />
      <path d="M280 448h464v152H280Z" fill="#B98549" />
      <path d={Array.from({length: 11}, (_, i) => \`M\${322 + i * 38} 448v152\`).join('')} stroke="#A17139" strokeWidth="4" />
      {[380, 512, 644].map(x => (
        <g key={x}>
          <path d={\`M\${x - 26} 624l8-100M\${x + 26} 624l-8-100M\${x - 22} 578h44\`} stroke="#26302C" strokeWidth="6" strokeLinecap="round" />
          <rect x={x - 32} y="510" width="64" height="16" rx="8" fill="#C66B45" />
        </g>
      ))}
      <path d="M470 430c-2-26 84-26 82 0Z" fill="#3F6E8A" />
      <path d="M484 412a13 11 0 1 1 26 0ZM510 410a14 12 0 1 1 27 0ZM498 404a12 11 0 1 1 25 0Z" fill="#F2C641" />
      <path d="M430 0v120M612 0v120" stroke="#26302C" strokeWidth="4" />
      <path d="M392 158c0-26 16-40 38-40s38 14 38 40ZM574 158c0-26 16-40 38-40s38 14 38 40Z" fill="#D3A650" />
      <ellipse cx="430" cy="159" rx="20" ry="6" fill="#FFF3CF" />
      <ellipse cx="612" cy="159" rx="20" ry="6" fill="#FFF3CF" />
    </>
  );
}

function BathBefore() {
  return (
    <>
      <rect width="1000" height="230" fill="#E4DAC6" />
      <rect y="230" width="1000" height="240" fill="#E3AFAF" />
      <path d={Array.from({length: 5}, (_, i) => \`M0 \${278 + i * 48}h1000\`).join('') + Array.from({length: 21}, (_, i) => \`M\${i * 48} 230v240\`).join('')} stroke="#CF9697" strokeWidth="3" />
      <rect y="222" width="1000" height="18" fill="#6B2F3A" />
      <rect y="470" width="1000" height="170" fill="#D9D2C6" />
      <g fill="#A9A093">
        {CHECKS.map(tile => (
          <rect key={tile.join()} x={tile[0]} y={tile[1] + 10} width="22" height="22" />
        ))}
      </g>
      <path d="M300 0c10 50-30 60-10 110 10 26-8 50 10 80h30c-12-30 14-60 0-96-12-30 16-50 6-94Z" fill="#BBA878" opacity="0.6" />
      <rect x="110" y="70" width="190" height="136" fill="#D9D6CE" stroke="#A9A598" strokeWidth="8" />
      <path d="M130 90 200 190M170 84l84 112" stroke="#F4F6F4" strokeWidth="9" />
      <path d="M236 74 212 120l22 20-18 58" stroke="#7E7A6E" strokeWidth="3" fill="none" />
      <g fill="#FFF4CF">
        <circle cx="130" cy="52" r="13" />
        <circle cx="180" cy="52" r="13" />
        <circle cx="230" cy="52" r="13" />
      </g>
      <circle cx="280" cy="52" r="13" fill="#7E7A6E" />
      <path d="M90 330h232v140H90Z" fill="#B7A07C" />
      <path d="M100 346h100v112H100ZM212 346h100v112H212Z" fill="none" stroke="#94805E" strokeWidth="5" />
      <path d="M78 306h256v26H78Z" fill="#E9C9C6" />
      <path d="M190 306v-22h34" stroke="#A6A39A" strokeWidth="9" fill="none" />
      <path d="M110 306v-26h18v26ZM136 306v-16h22v16ZM270 306v-34h16v34Z" fill="#7C94A0" />
      <path d="M404 300h132v66H404Z" fill="#E9C9C6" />
      <path d="M394 366h152c0 44-22 60-40 64v40h-72v-40c-18-4-40-20-40-64Z" fill="#E9C9C6" />
      <path d="M390 360h160v14H390Z" fill="#D4AAA8" />
      <path d="M600 392h400v78H600Z" fill="#E9C9C6" />
      <path d="M590 378h410v20H590Z" fill="#F2DAD7" />
      <path d="M580 60h420" stroke="#A6A39A" strokeWidth="8" />
      <path d="M740 60c10 100-14 200 6 340h254V60Z" fill="#8FB0A3" />
      <path d="M784 60c6 120-10 220 2 340M836 60c6 120-10 220 2 340M890 60c6 120-10 220 2 340M944 60c6 120-10 220 2 340" stroke="#74978A" strokeWidth="8" fill="none" />
      <path d="M660 60v220M660 96h34" stroke="#A6A39A" strokeWidth="9" fill="none" />
      <path d="M344 470v-120" stroke="#A6A39A" strokeWidth="10" />
      <path d="M344 392c8 12 12 18 12 26a12 12 0 0 1-24 0c0-8 4-14 12-26Z" fill="#5E93B8" />
      <path d="M318 500h56l-8 54h-40Z" fill="#C2574A" />

      <path d="M586 372c80-30 330-30 402 4 10 40 6 76-8 104-90 22-310 20-392-4-10-30-12-70-2-104Z" {...MARK} />
      <Note x={778} y={352} turn={-4}>
        tub out, shower in
      </Note>
      <circle cx="346" cy="424" r="48" {...MARK} />
      <Note x={452} y={536} turn={3}>
        found your leak
      </Note>
      <path d="M392 92h120v104H392Z" {...MARK} strokeDasharray="18 14" />
      <Note x={452} y={156} turn={-5}>
        window
      </Note>
    </>
  );
}

function BathAfter() {
  return (
    <>
      <rect width="1000" height="470" fill="#EFEAE0" />
      <rect y="470" width="1000" height="170" fill="#DCD5C8" />
      <g>
        {CHECKS.map((tile, i) => (
          <g key={tile.join()}>
            <path d={\`M\${tile[0] + 8} \${tile[1] + 10}l12-5 7 9-10 7Z\`} fill={['#C66B45', '#5F7F6E', '#8C8475'][i % 3]} />
            <path d={\`M\${tile[0] + 56} \${tile[1] + 28}l9-3 6 7-9 5Z\`} fill={['#8C8475', '#C99A62', '#5F7F6E'][i % 3]} />
          </g>
        ))}
      </g>
      <rect x="386" y="86" width="140" height="150" fill="#C99A62" />
      <rect x="396" y="96" width="120" height="130" fill="#D5EAEA" />
      <path d="M396 184c30-26 70-8 120-24v66H396Z" fill="#8DB18C" />
      <path d="M456 96v130" stroke="#C99A62" strokeWidth="6" />

      {/* vanity */}
      <circle cx="206" cy="150" r="88" fill="#D3A650" />
      <circle cx="206" cy="150" r="80" fill="#DDE9E6" />
      <path d="M156 184 236 90l16 10-86 98ZM184 204l72-80 6 8-68 78Z" fill="#F7FBF9" />
      <path d="M84 168h16v-40H84ZM312 168h16v-40h-16Z" fill="#D3A650" />
      <path d="M78 128c0-34 28-34 28 0ZM306 128c0-34 28-34 28 0Z" fill="#FFF3CF" />
      <path d="M78 330h256v84H78Z" fill="#C08C53" />
      <path d="M206 330v84M92 372h100M220 372h100" stroke="#A17139" strokeWidth="4" />
      <path d="M136 352h22M254 352h22" stroke="#D3A650" strokeWidth="7" strokeLinecap="round" />
      <path d="M70 312h272v20H70Z" fill="#FFFDF8" />
      <path d="M150 312c0-28 112-28 112 0Z" fill="#FFFDF8" stroke="#DED7C9" strokeWidth="3" />
      <path d="M206 252v24h20" stroke="#D3A650" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M288 312v-36h20v36Z" fill="#C66B45" />
      <path d="M104 444h204v12H104Z" fill="#C08C53" />
      <path d="M120 444v-22h70v22ZM200 444v-14h70v14Z" fill="#FFFDF8" />

      {/* toilet, new and quiet */}
      <path d="M410 300h112v72H410Z" fill="#FFFDF8" />
      <path d="M402 370h128c0 40-18 54-34 58v42h-60v-42c-16-4-34-18-34-58Z" fill="#FFFDF8" />
      <path d="M400 362h132v12H400Z" fill="#E4DDCF" />

      {/* shower */}
      <rect x="590" width="410" height="470" fill="#8FAE9C" />
      <path d={Array.from({length: 8}, (_, i) => \`M590 \${58 * i + 30}h410\`).join('') + Array.from({length: 19}, (_, i) => \`M\${590 + i * 23} 0v470\`).join('')} stroke="#7F9F8D" strokeWidth="3" />
      <path d="M613 30h23v58h-23ZM705 146h23v58h-23ZM843 30h23v58h-23ZM912 204h23v58h-23ZM751 262h23v58h-23ZM659 320h23v58h-23Z" fill="#A3BEAE" />
      <path d="M846 0v52" stroke="#D3A650" strokeWidth="10" />
      <ellipse cx="846" cy="58" rx="66" ry="10" fill="#D3A650" />
      <path d="M800 84v60M826 84v110M852 84v80M876 84v120M896 84v50" stroke="#E9F4F2" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      <path d="M936 214h40v70h-40Z" fill="#6E8E7C" />
      <path d="M944 284v-36h12v36ZM960 284v-26h10v26Z" fill="#FFFDF8" />
      <path d="M760 392h240v78H760Z" fill="#7C9B8A" />
      <path d="M752 380h248v16H752Z" fill="#FFFDF8" />
      <path d="M906 380v-22h64v22Z" fill="#C66B45" />
      <rect x="600" y="40" width="130" height="436" fill="#EAF6F4" opacity="0.4" />
      <path d="M600 40v436M730 40v436M600 42h130" stroke="#D3A650" strokeWidth="6" fill="none" />
      <path d="M622 90 700 60M622 124l78-30" stroke="#FFFFFF" strokeWidth="7" opacity="0.6" />

      <path d="M352 470v-52h56v52Z" fill="#C66B45" />
      <path d="M380 418c-40-20-46-80-34-110 26 24 38 66 34 110Zm0 0c-6-50 4-100 26-124 16 36 6 88-26 124Zm0 0c26-36 44-46 66-50-6 30-30 48-66 50Z" fill="#4F7F58" />
      <path d="M420 540h210l30 54H390Z" fill="#C66B45" />
      <path d="M432 552h188M406 582h240" stroke="#F0D9A6" strokeWidth="5" />
    </>
  );
}

const ROOF = 'M0 400 500 20l500 380V470H0Z';
function AtticBefore() {
  return (
    <>
      <rect width="1000" height="640" fill="#4B3A2B" />
      <path d={ROOF} fill="#7B5D42" />
      <path d="M90 390 170 318v152H90ZM230 296l80-62v236h-80ZM374 178l80-60v352h-80ZM548 118l80 60v292h-80ZM692 234l80 62v174h-80ZM832 318l80 72v80h-80Z" fill="#E3A7AE" />
      <path d="M110 420q20-16 40 0t20 14M250 340q20-16 40 0M394 240q20-16 40 0M394 340q20-16 40 0M568 230q20-16 40 0M568 350q20-16 40 0M712 330q20-16 40 0M850 420q20-16 40 0" stroke="#CC858E" strokeWidth="5" fill="none" />
      <path d="M0 400 500 20l500 380M170 470V292M340 470V160M500 470V20M660 470V160M830 470V292" stroke="#5B412A" strokeWidth="20" fill="none" />
      <path d="M340 190h320" stroke="#5B412A" strokeWidth="18" />
      <path d="M0 470h1000v170H0Z" fill="#6B4E35" />
      <path d="M0 500h1000M0 546h1000M0 598h1000" stroke="#533A25" strokeWidth="6" />
      <path d="M430 262h140v116H430Z" fill="#2F2A26" />
      <path d="M438 270h124v100H438Z" fill="#A9BFC4" />
      <path d="M500 270v100M438 320h124" stroke="#5B412A" strokeWidth="7" />
      <path d="M476 0v110" stroke="#1E1A16" strokeWidth="4" />
      <circle cx="476" cy="128" r="17" fill="#FFE8A0" />
      <circle cx="476" cy="128" r="70" fill="#FFE8A0" opacity="0.16" />
      <path d="M110 420h140v110H110Z" fill="#B78B55" />
      <path d="M110 420h140v26H110ZM172 420h16v110h-16Z" fill="#A17741" />
      <path d="M150 336h110v84H150Z" fill="#C79C66" />
      <path d="M196 336h16v84h-16Z" fill="#A17741" />
      <path d="M280 450h120v84H280Z" fill="#A9793F" />
      <path d="M690 560 740 330l60 230Z" fill="#46694C" />
      <path d="M734 560h18v26h-18Z" fill="#3A2A1C" />
      <path d="M716 440l50 10M706 490l76 14M724 392l26 6" stroke="#D3A650" strokeWidth="5" />
      <path d="M850 440h70v74h-70ZM846 514v60M924 514v60M850 440v-90h70v90" stroke="#8E3B2C" strokeWidth="9" fill="#B45A45" />

      <path d="M588 92 742 210l-34 62-158-118Z" {...MARK} strokeDasharray="20 14" />
      <Note x={694} y={122} turn={36}>
        skylight
      </Note>
      <path d="M84 324c60-20 180-16 220 10 30 70 110 100 118 200-90 24-260 26-330 6-20-60-26-150-8-216Z" {...MARK} />
      <Note x={204} y={300} turn={-5}>
        all of this, out
      </Note>
      <Note x={500} y={430} turn={2}>
        head room: 7 ft 4
      </Note>
    </>
  );
}

function AtticAfter() {
  return (
    <>
      <rect width="1000" height="640" fill="#DED6C6" />
      <path d={ROOF} fill="#F6F1E6" />
      <path d="M0 400 500 20v40L0 440ZM1000 400 500 20v40l500 380Z" fill="#E6DECE" />
      <path d="M340 190h320" stroke="#C99A62" strokeWidth="22" />
      <path d="M0 470h1000v170H0Z" fill="#CB9D66" />
      {PLANKS.map((y, i) => (
        <path key={y} d={\`M0 \${y}h1000M\${160 + i * 80} \${y}v26M\${560 + i * 50} \${y}v26\`} stroke="#B2844F" strokeWidth="3" />
      ))}

      {/* skylight and the light it lets in */}
      <path d="M590 96 744 214l-34 58-156-116Z" fill="#26302C" />
      <path d="M592 108 732 216l-24 42-140-104Z" fill="#BFE0EA" />
      <path d="M612 150c12-12 30-8 34 4 14-6 26 4 24 16-20 8-50-2-58-20Z" fill="#FFFFFF" />
      <path d="M568 154 708 258 560 600H330Z" fill="#FFF6D6" opacity="0.42" />

      <path d="M424 250h152v130H424Z" fill="#C99A62" />
      <path d="M434 260h132v110H434Z" fill="#D5EAEA" />
      <path d="M434 330c40-30 80-6 132-22v62H434Z" fill="#8DB18C" />
      <path d="M500 260v110" stroke="#C99A62" strokeWidth="7" />

      {/* bed under the slope */}
      <path d="M60 372h20v170H60Z" fill="#A97D48" />
      <path d="M70 446h330v84H70Z" fill="#FFFDF8" />
      <path d="M180 432h222c10 0 16 6 16 16v90H180Z" fill="#C66B45" />
      <path d="M180 460h238M180 492h238M230 432v106M300 432v106M368 432v106" stroke="#AE5635" strokeWidth="4" />
      <path d="M84 446c0-34 96-34 92 0ZM84 430c0-30 76-30 74 0Z" fill="#E9F0EC" />
      <path d="M80 538h14v30H80ZM394 538h14v30h-14Z" fill="#A97D48" />

      {/* desk and shelf */}
      <path d="M640 392h210v13H640Z" fill="#B98549" />
      <path d="M654 405v130M836 405v130" stroke="#26302C" strokeWidth="8" />
      <path d="M680 392v-60h90v60Z" fill="#26302C" />
      <path d="M686 338h78v44h-78Z" fill="#8FAE9C" />
      <path d="M810 392v-52l-28-28" stroke="#D3A650" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M764 318l30-26 12 14-28 26Z" fill="#D3A650" />
      <path d="M706 450h84v16h-84ZM714 466l-10 80M782 466l10 80" stroke="#2F5D4E" strokeWidth="8" fill="#2F5D4E" />
      <path d="M872 440h110v110H872Z" fill="#C99A62" />
      <path d="M882 450h90v42h-90ZM882 500h90v42h-90Z" fill="#8C6334" />
      <path d="M888 492v-32h12v32ZM902 492v-26h10v26ZM914 492v-34h12v34ZM930 492v-24h14v24ZM888 542v-24h34v24Z" fill="#E9A05A" />
      <path d="M948 542v-32h16v32ZM926 542v-28h16v28Z" fill="#3F6E8A" />
      <path d="M900 440v-28h40v28Z" fill="#FFFDF8" />
      <path d="M920 412c-32-8-32-48-22-62 20 12 26 38 22 62Zm0 0c4-36 22-52 40-56 4 30-14 50-40 56Z" fill="#4F7F58" />
      <path d="M440 562h260l40 52H400Z" fill="#5F7F6E" />
      <path d="M452 574h238M424 602h292" stroke="#DDE7DC" strokeWidth="5" />
    </>
  );
}

const PAIRS: Record<SceneId, {before: () => ReactNode; after: () => ReactNode}> = {
  kitchen: {before: KitchenBefore, after: KitchenAfter},
  bath: {before: BathBefore, after: BathAfter},
  attic: {before: AtticBefore, after: AtticAfter},
};

function DragPicture({id}: {id: SceneId}) {
  const [at, setAt] = useState(52);
  const boxRef = useRef<HTMLDivElement>(null);
  const isHeld = useRef(false);
  const {before: Before, after: After} = PAIRS[id];

  const move = (event: PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (box) setAt(Math.round(Math.max(3, Math.min(97, ((event.clientX - box.left) / box.width) * 100)) * 10) / 10);
  };
  const press = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100};
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setAt(value => Math.max(3, Math.min(97, value + step)));
  };
  return (
    <div
      ref={boxRef}
      onPointerDown={event => {
        isHeld.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => {
        if (isHeld.current) move(event);
      }}
      onPointerUp={() => {
        isHeld.current = false;
      }}
      onPointerCancel={() => {
        isHeld.current = false;
      }}
      {...stylex.props(s.drag)}
    >
      <div {...stylex.props(s.side)}>
        <svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.sideArt)}>
          <After />
        </svg>
      </div>
      <div style={{clipPath: \`inset(0 \${100 - at}% 0 0)\`}} {...stylex.props(s.side)}>
        <svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.sideArt)}>
          <Before />
        </svg>
      </div>
      {at > 18 && <span {...stylex.props(s.tag, s.tagA)}>Before</span>}
      {at < 82 && <span {...stylex.props(s.tag, s.tagB)}>After</span>}
      <div style={{insetInlineStart: \`\${at}%\`}} {...stylex.props(s.line)}>
        <button type="button" role="slider" aria-label={\`\${id}, before to after\`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at)} onKeyDown={press} {...stylex.props(s.handle)}>
          <svg viewBox="0 0 52 600" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.handleArt)}>
            {/* a carpenter's pencil, point down */}
            <path d="M26-200v1200" stroke="#FFFFFF" strokeWidth="4" />
            <g style={{filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.35))'}}>
              <path d="M12 190h28v178H12Z" fill="#BE2F27" />
              <path d="M12 190h9v178h-9Z" fill="#D9483E" />
              <path d="M12 190h28v-16H12Z" fill="#26231E" />
              <path d="M12 368h28l-14 46Z" fill="#E8C594" />
              <path d="M21.500 399h9L26 414Z" fill="#26231E" />
              <path d="m8 260-12 14 12 14M44 260l12 14-12 14" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </button>
      </div>
    </div>
  );
}

// ============= THE FLOOR PLAN =============

const FURNITURE: Record<RoomId, ReactNode> = {
  kitchen: <path d="M30 30h150v34H30ZM30 64v80h34V64M80 38h44v18H80ZM38 84h18v18H38ZM38 110h18v18H38ZM118 110h80v44h-80Z" />,
  powder: <path d="M272 30h30v26h-30ZM326 34a14 12 0 1 1 0 26a14 12 0 1 1 0-26" />,
  bath: <path d="M500 30h90v44h-90ZM512 38h60a12 14 0 0 1 0 28h-60ZM374 30h60v28h-60ZM396 36h16v14h-16ZM452 34h30v14h-30ZM467 48a14 16 0 1 1 0 32a14 16 0 1 1 0-32" />,
  living: <path d="M40 220h44v110H40ZM40 220h14v110H40ZM104 246h52v58h-52ZM250 214h84v18h-84ZM200 312h70v36h-70Z" />,
  bedroom: <path d="M500 220h92v110h-92ZM566 228h20v42h-20ZM566 280h20v42h-20ZM374 176h34v90h-34ZM566 196h26v18h-26ZM566 336h26v16h-26Z" />,
  porch: <path d="M60 382h40v36H60ZM120 382h40v36h-40ZM480 384h84v26h-84Z" />,
};

function FloorPlan({picked, onToggle}: {picked: Picked; onToggle: (id: RoomId) => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const big = isPhone ? 1.45 : 1;
  return (
    <svg viewBox="0 0 620 460" role="group" aria-label="Floor plan, press rooms to add them" {...stylex.props(s.plan)}>
      <defs>
        {[
          ['light', 22, 3],
          ['refit', 13, 4],
          ['studs', 8, 4.5],
        ].map(hatch => (
          <pattern key={hatch[0]} id={\`rp-\${hatch[0]}\`} width={hatch[1]} height={hatch[1]} patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
            <path d={\`M0 0V\${hatch[1]}\`} stroke="var(--color-accent)" strokeWidth={hatch[2]} opacity="0.75" />
          </pattern>
        ))}
      </defs>
      {ROOMS.map(room => {
        const scope = picked[room.id];
        return (
          <g
            key={room.id}
            role="button"
            tabIndex={0}
            aria-pressed={scope !== undefined}
            aria-label={room.name}
            onClick={() => onToggle(room.id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onToggle(room.id);
              }
            }}
            {...stylex.props(s.room)}
          >
            <rect x={room.x + 3} y={room.y + 3} width={room.w - 6} height={room.h - 6} {...stylex.props(s.roomFill)} />
            {scope && <rect x={room.x} y={room.y} width={room.w} height={room.h} fill={\`url(#rp-\${scope})\`} pointerEvents="none" />}
          </g>
        );
      })}
      <g pointerEvents="none">
        <g fill="none" stroke="var(--rp-thin)" strokeWidth="2">
          {ROOMS.map(room => (
            <g key={room.id}>{FURNITURE[room.id]}</g>
          ))}
          <path d="M270 134v56M282 134v56M294 134v56M306 134v56M318 134v56M330 134v56M264 134h76v56h-76Z" />
        </g>
        <g fill="none" stroke="var(--rp-wall)" strokeWidth="9">
          <path d="M20 20h580v340H20ZM20 200h80M150 200h210M260 20v60M260 116v84M360 20v90M360 146v30M360 230v130M260 120h46M344 120h16M360 160h70M476 160h124" />
        </g>
        <path d="M20 360v80h580v-80M200 440h140" fill="none" stroke="var(--rp-wall)" strokeWidth="4" />
        <path d="M90 20h90M440 20h80M600 220v80M60 360h90" stroke="var(--rp-plan)" strokeWidth="4" />
        <path d="M180 360h66" stroke="var(--rp-plan)" strokeWidth="11" />
        <path d="M180 360a66 66 0 0 1 66-0M180 360v-50a50 50 0 0 1 50 50" fill="none" stroke="var(--rp-thin)" strokeWidth="2" />
        {ROOMS.map(room => {
          const x = room.x + room.w / 2;
          const y = room.y + room.h / 2 + (room.id === 'kitchen' ? 62 : room.id === 'powder' ? 26 : room.id === 'bath' ? 42 : 0);
          const half = (room.name.length * 4.9 + 11) * big;
          return (
            <g key={room.id}>
              <rect x={x - half} y={y - 14 * big} width={half * 2} height={28 * big} rx="3" fill={picked[room.id] ? 'var(--color-accent)' : 'var(--rp-plan)'} />
              <text x={x} y={y + 6 * big} textAnchor="middle" fontSize={17 * big} fontWeight="600" fontFamily="var(--font-family-body)" fill={picked[room.id] ? 'var(--color-on-accent)' : 'var(--color-text-primary)'}>
                {room.name}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function Weeks({plan}: {plan: Plan}) {
  const span = Math.max(12, plan.weeks + 1);
  const at = (week: number) => \`\${(week / span) * 100}%\`;
  const ticks = Array.from({length: Math.floor(span / 4) + 1}, (_, i) => i * 4).filter(week => week <= span);
  const first = plan.bars[0];
  return (
    <div {...stylex.props(s.weeks)}>
      <div {...stylex.props(s.weekRow)}>
        <span>Plans, permits</span>
        <div {...stylex.props(s.lane)}>
          <span style={{insetInlineStart: 0, width: at(plan.plans)}} {...stylex.props(s.bar, s.barPlans)} />
        </div>
      </div>
      {plan.bars.map(bar => (
        <div key={bar.room.id} {...stylex.props(s.weekRow)}>
          <span>{bar.room.name}</span>
          <div {...stylex.props(s.lane)}>
            <span style={{insetInlineStart: at(bar.start), width: at(bar.messy - bar.start)}} {...stylex.props(s.bar, s.barMessy)} />
            <span style={{insetInlineStart: at(bar.messy), width: at(bar.end - bar.messy)}} {...stylex.props(s.bar, s.barFinish)} />
          </div>
        </div>
      ))}
      <div {...stylex.props(s.weekRow)}>
        <span />
        <div {...stylex.props(s.scale)}>
          {ticks.map(week => (
            <span key={week} style={{insetInlineStart: at(week)}} {...stylex.props(s.scaleNum)}>
              {week === 0 ? 'Week 0' : week}
            </span>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.keys)}>
        <span {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyDot, s.barPlans)} /> Paperwork
        </span>
        <span {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyDot, s.barMessy)} /> Loud and dusty
        </span>
        <span {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.keyDot, s.barFinish)} /> Finishing
        </span>
      </div>
      {first && (
        <p {...stylex.props(s.body)} style={{marginBlockStart: 14}}>
          You get the {first.room.name.toLowerCase()} back in week {first.end}, and we are out of your house in week {plan.weeks}.
        </p>
      )}
    </div>
  );
}

// ============= PAGE =============

function Pencil() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <path d="M20 2 28 10 11 27 3 19Z" fill="var(--color-accent)" />
      <path d="M3 19 11 27 0 30Z" fill="var(--rp-wood)" />
      <path d="m1.200 26 2.800 2.800L0 30Z" fill="var(--color-text-primary)" />
    </svg>
  );
}
function Tick() {
  return (
    <svg width="28" height="26" viewBox="0 0 28 26" fill="none" aria-hidden>
      <path d="M3 14c4 2 6 5 8 9C13 14 18 7 26 2" stroke="var(--color-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SmbHomeRenovationContractor() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [sceneId, setSceneId] = useState<SceneId>('kitchen');
  const [picked, setPicked] = useState<Picked>({kitchen: 'studs', powder: 'light'});
  const [day, setDay] = useState(VISITS[0]);
  const [name, setName] = useState('');
  const [street, setStreet] = useState('');
  const [error, setError] = useState('');
  const [isAsked, setAsked] = useState(false);
  const planRef = useRef<HTMLElement>(null);
  const jobsRef = useRef<HTMLElement>(null);
  const visitRef = useRef<HTMLElement>(null);

  const scene = SCENES.find(item => item.id === sceneId) ?? SCENES[0];
  const plan = planFor(picked);
  const rooms = ROOMS.filter(room => picked[room.id]);
  const toggle = (id: RoomId) =>
    setPicked(before => {
      const next = {...before};
      if (next[id]) delete next[id];
      else next[id] = 'refit';
      return next;
    });
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const ask = () => {
    if (name.trim() === '' || street.trim() === '') setError('We need a name and a street to find you');
    else setAsked(true);
  };
  const links = [
    {label: 'Estimate', onClick: () => go(planRef)},
    {label: 'Recent jobs', onClick: () => go(jobsRef)},
  ];
  const summary = rooms.map(room => \`\${room.name.toLowerCase()} (\${SCOPES.find(item => item.id === picked[room.id])?.name.toLowerCase()})\`).join(', ');

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Pencil />
                Red Pencil Builders
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              {!isPhone && <Button variant="primary" label="Book a visit" xstyle={s.cta} onClick={() => go(visitRef)} />}
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, size: 'lg', variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={[...links, {label: 'Book a visit', onClick: () => go(visitRef)}]} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.words)}>
                  <h1 {...stylex.props(s.h1)}>First we draw on your walls</h1>
                  <p {...stylex.props(s.lede)}>Then we take them down, if that is the plan. Nine of us redo kitchens, baths and attics in Pittsburgh’s old houses. Drag the pencil.</p>
                  <Button size="lg" variant="primary" label="Price your house" xstyle={s.cta} onClick={() => go(planRef)} />
                  <div aria-live="polite" {...stylex.props(s.note)}>
                    <div {...stylex.props(s.noteName)}>{scene.where}</div>
                    <div {...stylex.props(s.quiet)}>{scene.facts}</div>
                  </div>
                </div>
                <div {...stylex.props(s.show)}>
                  <DragPicture key={sceneId} id={sceneId} />
                  <div {...stylex.props(s.tabs)}>
                    <SegmentedControl size="lg" layout={isPhone ? 'fill' : 'hug'} label="Room" value={sceneId} onChange={value => setSceneId(value as SceneId)}>
                      {SCENES.map(item => (
                        <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                      ))}
                    </SegmentedControl>
                  </div>
                </div>
              </section>

              <section aria-label="License and insurance" {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.papers)}>
                  {PAPERS.map(paper => (
                    <div key={paper.name} {...stylex.props(s.paper)}>
                      <Tick />
                      <div>
                        <div {...stylex.props(s.strong)}>{paper.name}</div>
                        <div {...stylex.props(s.quiet)}>{paper.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section ref={planRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Mark up your own house</h2>
                <p {...stylex.props(s.sub)}>Press the rooms you want done, then say how far to go. It is a real range, from what our last thirty jobs cost.</p>
                <div {...stylex.props(s.estimate)}>
                  <FloorPlan picked={picked} onToggle={toggle} />
                  <div>
                    {rooms.length === 0 ? (
                      <div {...stylex.props(s.empty)}>No rooms yet. Press one on the plan.</div>
                    ) : (
                      <div {...stylex.props(s.list)}>
                        {rooms.map(room => (
                          <div key={room.id} {...stylex.props(s.line2)}>
                            <span {...stylex.props(s.strong)}>{room.name}</span>
                            <div {...stylex.props(s.scope)}>
                              <SegmentedControl size="lg" layout={isPhone ? 'fill' : 'hug'} label={\`How far to go in the \${room.name.toLowerCase()}\`} value={picked[room.id] ?? 'refit'} onChange={value => setPicked(before => ({...before, [room.id]: value as Scope}))}>
                                {SCOPES.map(item => (
                                  <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                                ))}
                              </SegmentedControl>
                            </div>
                            <Button size="lg" variant="ghost" isIconOnly label={\`Remove \${room.name}\`} icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => toggle(room.id)} />
                          </div>
                        ))}
                      </div>
                    )}
                    {rooms.length > 0 && (
                      <div aria-live="polite">
                        <div {...stylex.props(s.range)}>
                          {money(plan.low)} to {money(plan.high)}
                        </div>
                        <div {...stylex.props(s.quiet)}>{rooms.length > 1 ? 'Includes 6% off, because the rooms share one dumpster and one permit.' : 'Add a second room and both cost 6% less.'}</div>
                        <Weeks plan={plan} />
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section ref={jobsRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>The last five, good and bad</h2>
                <p {...stylex.props(s.sub)}>What we said, and what happened. The porch had to wait for lumber, and that was on us.</p>
                <div {...stylex.props(s.jobs)}>
                  {JOBS.map(job => {
                    const isLate = job.took > job.said;
                    const isOver = job.paid > job.quote;
                    return (
                      <div key={job.where} {...stylex.props(s.job)}>
                        <div {...stylex.props(s.jobWhere)}>
                          <span {...stylex.props(s.strong)}>{job.where}</span>
                          <br />
                          <span {...stylex.props(s.quiet)}>{job.what}</span>
                        </div>
                        <div {...stylex.props(s.num)}>
                          <span {...stylex.props(isLate && s.over)}>{job.took} weeks</span>
                          <br />
                          <span {...stylex.props(s.quiet)}>we said {job.said}</span>
                        </div>
                        <div {...stylex.props(s.num)}>
                          <span {...stylex.props(isOver && s.over)}>{money(job.paid)}</span>
                          <br />
                          <span {...stylex.props(s.quiet)}>quoted {money(job.quote)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section ref={visitRef} {...stylex.props(s.visit)}>
                <div {...stylex.props(s.wrap, s.visitIn)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>{isAsked ? \`See you \${day.split(',')[0] === 'Sat' ? 'Saturday' : day.split(',')[0] === 'Tue' ? 'Tuesday' : 'Thursday'}, \${name.trim().split(' ')[0]}\` : 'Dana will come and measure'}</h2>
                    <p {...stylex.props(s.sub)}>{isAsked ? \`\${day} at 5:30, \${street.trim()}. Dana drives the red van and takes her shoes off.\` : 'An hour, free, with the actual pencil. You get a fixed quote within a week, and it does not change unless you do.'}</p>
                  </div>
                  {isAsked ? (
                    <div role="status" {...stylex.props(s.form)} style={{justifyItems: 'start'}}>
                      <p {...stylex.props(s.body)}>{rooms.length > 0 ? \`She has your list: \${summary}. We guessed \${money(plan.low)} to \${money(plan.high)}, and she will tell you which end.\` : 'You have not marked any rooms, which is fine. She will walk round with you.'}</p>
                      <Button size="lg" variant="secondary" label="Change the day" xstyle={s.cta} onClick={() => setAsked(false)} />
                    </div>
                  ) : (
                    <div {...stylex.props(s.form)}>
                      <SegmentedControl size="lg" layout="fill" label="Day" value={day} onChange={setDay}>
                        {VISITS.map(item => (
                          <SegmentedControlItem key={item} value={item} label={item} />
                        ))}
                      </SegmentedControl>
                      <TextInput
                        size="lg"
                        label="Your name"
                        width="100%"
                        value={name}
                        onChange={value => {
                          setName(value);
                          setError('');
                        }}
                      />
                      <TextInput
                        size="lg"
                        label="Street address"
                        width="100%"
                        value={street}
                        onChange={value => {
                          setStreet(value);
                          setError('');
                        }}
                        onEnter={ask}
                        status={error ? {type: 'error', message: error} : undefined}
                      />
                      <div>
                        <Button size="lg" variant="primary" label="Ask Dana to come" xstyle={[s.cta, s.wide]} onClick={ask} />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.wrap, s.foot)}>
              <span>Red Pencil Builders, 5820 Butler Street, Pittsburgh</span>
              <span>(412) 555-0177, weekdays 7 to 4</span>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};