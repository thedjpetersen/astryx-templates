var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Navbars & Flyouts — three ways into Tessel, a shop that sells eight
 * handmade tiles.
 *
 * Frame: LayoutHeader (name, Desktop / Phone) | LayoutContent, one scroll of
 * three working site fronts. Phone view stands all three side by side.
 *
 * Bars:
 * - Glide: one panel slides and resizes between four menus. The help menu
 *   works out how many boxes you need.
 * - Unfold: the bar itself opens. Pointing at a tile lays it across the page.
 * - Rooms: a utility row over a row of rooms, each menu a small shopping list.
 *
 * Behaviour, shared through \`useFlyout\`: a mouse opens on hover and closes
 * after a short grace period; touch, pen and keyboard open on press. Arrow
 * Down moves into the panel, Escape closes it and focuses the trigger, a press
 * outside closes it. The sample box is one list, shown in all three bars.
 *
 * Responsive contract:
 * - >=1000px: Desktop or Phone, chosen in the header.
 * - <1000px: always the phone bars, because five links and a panel do not fit.
 *   Glide drills down a level, Unfold fills the screen, Rooms is an accordion.
 *
 * Container policy: each site front is framed once. Menus hold rows and
 * swatches, never cards.
 *
 * Fixture policy: fixed tiles, prices and rooms. Tile art is SVG patterns. No
 * clocks, randomness or network assets.
 */

import {useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, MenuIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type TileId = 'zellige' | 'herringbone' | 'terrazzo' | 'penny' | 'kitkat' | 'checker' | 'scallop' | 'hexagon';
type RoomId = 'kitchen' | 'bathroom' | 'hallway' | 'outside';

interface TileInfo {
  id: TileId;
  name: string;
  from: string;
  price: number;
  rooms: RoomId[];
}

const TILES: TileInfo[] = [
  {id: 'zellige', name: 'Zellige', from: 'Glazed by hand in Fez, so no two match', price: 94, rooms: ['kitchen', 'bathroom']},
  {id: 'scallop', name: 'Scallop', from: 'Pressed in Porto, one mould since 1961', price: 88, rooms: ['bathroom', 'kitchen']},
  {id: 'terrazzo', name: 'Terrazzo', from: 'Marble chips from Verona, set in lime', price: 76, rooms: ['hallway', 'kitchen', 'outside']},
  {id: 'penny', name: 'Penny round', from: 'Unglazed porcelain, safe when wet', price: 62, rooms: ['bathroom', 'outside']},
  {id: 'herringbone', name: 'Herringbone', from: 'Red clay from Siena, wood fired', price: 71, rooms: ['hallway', 'outside']},
  {id: 'kitkat', name: 'Kit-kat', from: 'Finger tiles from Seto, Japan', price: 118, rooms: ['bathroom', 'kitchen']},
  {id: 'checker', name: 'Checker', from: 'Encaustic cement, colour all the way through', price: 69, rooms: ['hallway', 'kitchen']},
  {id: 'hexagon', name: 'Hexagon', from: 'Bluestone from Hainaut, sawn and honed', price: 82, rooms: ['outside', 'hallway']},
];
const tile = (id: TileId) => TILES.find(item => item.id === id) as TileInfo;

const ROOMS: {id: RoomId; name: string; note: string; wall: TileId; floor: TileId}[] = [
  {id: 'kitchen', name: 'Kitchen', note: 'Wipes clean, stands up to heat', wall: 'zellige', floor: 'checker'},
  {id: 'bathroom', name: 'Bathroom', note: 'Holds its grip when wet', wall: 'scallop', floor: 'penny'},
  {id: 'hallway', name: 'Hallway', note: 'Hides boots, dogs and bicycles', wall: 'kitkat', floor: 'terrazzo'},
  {id: 'outside', name: 'Outside', note: 'Survives ten winters of frost', wall: 'herringbone', floor: 'hexagon'},
];

const COMPANY = [
  {name: 'The eight workshops', note: 'Who makes what, and where'},
  {name: 'Showrooms', note: 'Ghent, Lyon and Utrecht'},
  {name: 'Fitters we trust', note: '140 of them, by town'},
  {name: 'Seconds', note: 'Slightly wrong, half the price'},
];

const MENUS = [
  {id: 'tiles', name: 'Tiles', width: 640, height: 374},
  {id: 'rooms', name: 'Rooms', width: 560, height: 480},
  {id: 'help', name: 'How much do I need?', width: 400, height: 222},
  {id: 'company', name: 'Company', width: 336, height: 288},
] as const;
type MenuId = (typeof MENUS)[number]['id'];

const BOX_LIMIT = 5;
const BOX_SIZE = 0.5;
const SPARE = 1.1;

const euro = (value: number) => \`€\${value.toLocaleString('en-GB', {maximumFractionDigits: 0})}\`;

// ============= TILE ART =============

const pick = (colors: string[], index: number) => colors[(index * 7 + (index >> 2) * 3) % colors.length];
const GREENS = ['#1C6B52', '#23785D', '#175C46', '#2C8769', '#1F7157'];
const CLAYS = ['#C25A3A', '#B54E31', '#CE6A47', '#A94529'];
const BLUES = ['#3463B4', '#2B549D', '#4474C6'];
const BUTTERS = ['#F5D886', '#EFCB6B', '#F9E3A3', '#F2D178'];
const TEALS = ['#7FC4C0', '#69B2B0', '#94D2CC'];
const STONES = ['#8C93A8', '#7D8499', '#9CA3B6'];
const CHIPS = ['#D9694B', '#3C6E63', '#E3B04B', '#7B5E9A', '#3F5F92', '#B9A58F'];
const CHIP_SHAPES = ['M6 8l9-4 6 7-5 8-9-2z', 'M34 4l8 3 1 8-9 2-4-7z', 'M62 10l10-3 5 9-8 6-8-4z', 'M20 28l7-4 8 6-3 8-10-1z', 'M48 26l11 1 3 8-7 7-9-6z', 'M74 34l8 3-1 10-10 1-3-8z', 'M4 40l8-3 6 8-6 7-8-4z', 'M30 50l10-3 7 7-6 9-11-5z', 'M58 54l8-3 6 6-4 9-10-3z', 'M10 66l9-2 4 9-8 6-7-5z', 'M44 74l9-4 6 6-3 7-11 0z', 'M74 70l8-2 3 9-7 5-7-5z', 'M26 74l5 2-1 6-7 0z', 'M46 12l4 1-1 5-5-1z', 'M16 56l4 2-2 4-4-2z'];
const FOUR = [0, 1, 2, 3];

/** One repeat of each tile, drawn at its own size. */
const REPEATS: Record<TileId, {width: number; height: number; turn?: number; art: ReactNode}> = {
  zellige: {
    width: 80,
    height: 80,
    art: (
      <>
        <rect width="80" height="80" fill="#E9E4D6" />
        {FOUR.flatMap(row => FOUR.map(col => <rect key={\`\${row}\${col}\`} x={col * 20 + 0.6} y={row * 20 + 0.6} width="18.800" height="18.800" rx="0.800" fill={pick(GREENS, row * 5 + col * 3)} />))}
      </>
    ),
  },
  herringbone: {
    width: 64,
    height: 64,
    turn: 45,
    art: (
      <>
        <rect width="64" height="64" fill="#F0DDCB" />
        {FOUR.flatMap(step =>
          [0, -64].flatMap(shift => [
            <rect key={\`h\${step}\${shift}\`} x={step * 16 + shift + 0.8} y={step * 16 + 0.8} width="30.400" height="14.400" fill={pick(CLAYS, step + 1)} />,
            <rect key={\`v\${step}\${shift}\`} x={((step + 3) % 4) * 16 + 0.8} y={step * 16 + shift + 0.8} width="14.400" height="30.400" fill={pick(CLAYS, step + 6)} />,
          ]),
        )}
      </>
    ),
  },
  terrazzo: {
    width: 88,
    height: 86,
    art: (
      <>
        <rect width="88" height="86" fill="#EDEAE4" />
        {CHIP_SHAPES.map((shape, index) => <path key={shape} d={shape} fill={CHIPS[index % CHIPS.length]} />)}
      </>
    ),
  },
  penny: {
    width: 60,
    height: 34.64,
    art: (
      <>
        <rect width="60" height="34.640" fill="#DCE5F3" />
        {[[0, 0], [20, 0], [40, 0], [60, 0], [10, 17.32], [30, 17.32], [50, 17.32], [0, 34.64], [20, 34.64], [40, 34.64], [60, 34.64]].map(([x, y]) => <circle key={\`\${x}.\${y}\`} cx={x} cy={y} r="9" fill={BLUES[(Math.round(x / 10) + (y === 17.32 ? 1 : 0)) % 3 === 0 ? 0 : x === 20 || x === 30 ? 1 : 2]} />)}
      </>
    ),
  },
  kitkat: {
    width: 72,
    height: 88,
    art: (
      <>
        <rect width="72" height="88" fill="#FFFDF5" />
        {Array.from({length: 9}, (_, col) => [0, 44].map(y => <rect key={\`\${col}\${y}\`} x={col * 8 + 0.6} y={y + 0.8} width="6.800" height="42.400" rx="1.400" fill={pick(BUTTERS, col + y)} />))}
      </>
    ),
  },
  checker: {
    width: 56,
    height: 56,
    art: (
      <>
        <rect width="56" height="56" fill="#F3C6D0" />
        <path d="M0 0h28v28H0zM28 28h28v28H28z" fill="#5D1A3F" />
        <path d="M28 0v56M0 28h56M0 0h56M0 0v56" stroke="#FBEFF1" strokeWidth="0.800" />
      </>
    ),
  },
  scallop: {
    width: 40,
    height: 40,
    art: (
      <>
        {[[0, 60], [20, 60], [40, 60], [-20, 40], [20, 40], [60, 40], [0, 20], [40, 20], [20, 0], [-20, 0], [60, 0], [0, -20], [40, -20]].map(([x, y], index) => (y % 40 === 0 ? x % 40 !== 0 : x % 40 === 0) && <circle key={\`\${x}.\${y}\`} cx={x} cy={y} r="20" fill={y % 40 === 0 ? TEALS[0] : TEALS[index % 2 === 0 ? 1 : 1]} stroke="#F1F8F7" strokeWidth="1.400" />)}
      </>
    ),
  },
  hexagon: {
    width: 69.28,
    height: 60,
    art: (
      <>
        <rect width="69.280" height="60" fill="#D9DCE6" />
        {[[0, 0, 0], [34.64, 0, 1], [69.28, 0, 0], [17.32, 30, 2], [51.96, 30, 0], [-17.32, 30, 0], [0, 60, 0], [34.64, 60, 1], [69.28, 60, 0]].map(([x, y, tone]) => <path key={\`\${x}.\${y}\`} transform={\`translate(\${x} \${y})\`} d="M0-19 16.450-9.500v19L0 19-16.450 9.500v-19Z" fill={STONES[tone]} />)}
      </>
    ),
  },
};

function TileArt({id, scale = 1}: {id: TileId; scale?: number}) {
  const key = useId();
  const repeat = REPEATS[id];
  return (
    <svg aria-hidden="true" width="100%" height="100%" {...stylex.props(s.art)}>
      <defs>
        <pattern id={key} width={repeat.width} height={repeat.height} patternUnits="userSpaceOnUse" patternTransform={\`scale(\${scale}) rotate(\${repeat.turn ?? 0})\`}>{repeat.art}</pattern>
      </defs>
      <rect width="100%" height="100%" fill={\`url(#\${key})\`} />
    </svg>
  );
}

const FURNITURE: Record<RoomId, ReactNode> = {
  kitchen: (
    <>
      <path d="M0 64h200v8H0z" fill="#F7F2E8" />
      <path d="M0 72h200v34H0z" fill="#5D1A3F" />
      <path d="M50 72v34M100 72v34M150 72v34" stroke="#7D3259" strokeWidth="2" />
      <path d="M118 64v-22q0-9 9-9t9 9v4" stroke="#D8B25A" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M34 44h32v20H34z" fill="#E9684A" /><path d="M30 42h40M66 50h10v8H66" stroke="#E9684A" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  bathroom: (
    <>
      <path d="M34 66h136q0 34-30 34H64q-30 0-30-34Z" fill="#FFFFFF" />
      <path d="M26 60h152v8H26z" fill="#FFFFFF" />
      <path d="M60 100l-6 10M144 100l6 10M156 60V32q0-8-8-8t-8 8" stroke="#D8B25A" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  hallway: (
    <>
      <path d="M22 18h54v88H22z" fill="#1F5F4C" /><path d="M30 26h38v30H30zM30 64h38v34H30z" fill="#2B7862" /><circle cx="68" cy="66" r="3" fill="#D8B25A" />
      <path d="M104 78h74v7h-74zM110 85v21M172 85v21" fill="#8A5A3A" stroke="#8A5A3A" strokeWidth="5" />
      <path d="M116 78V62h16v16M136 78V66h14v12" fill="#E9684A" />
    </>
  ),
  outside: (
    <>
      <path d="M126 40h30l-5 26h-20z" fill="#1F5F4C" /><path d="M141 42q-22-10-20-32 18 6 20 28 2-22 22-26 0 20-22 30Z" fill="#3C8F6E" />
      <path d="M118 62h46l-6 44h-34z" fill="#F7F2E8" />
      <path d="M30 60h60v6H30zM36 66l-6 40M84 66l6 40M36 86h50" stroke="#5D1A3F" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
};

function RoomArt({id}: {id: RoomId}) {
  const room = ROOMS.find(item => item.id === id) as (typeof ROOMS)[number];
  return (
    <span {...stylex.props(s.room)}>
      <span {...stylex.props(s.roomWall)}><TileArt id={room.wall} scale={0.42} /></span>
      <span {...stylex.props(s.roomFloor)}><TileArt id={room.floor} scale={0.42} /></span>
      <svg viewBox="0 0 200 122" preserveAspectRatio="xMidYMax slice" aria-hidden="true" {...stylex.props(s.furniture)}>{FURNITURE[id]}</svg>
    </span>
  );
}

function Logo() {
  return (
    <span {...stylex.props(s.logo)}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M0 0h11v11H0z" fill="var(--color-accent)" />
        <path d="M13 0h11a11 11 0 0 1-11 11Z" fill="var(--ts-pink)" />
        <path d="M0 24a11 11 0 0 1 11-11v11Z" fill="var(--ts-pink)" />
        <path d="M13 13h11v11H13z" fill="var(--color-accent)" />
      </svg>
      Tessel
    </span>
  );
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#5D1A3F, #F3C6D0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0F27)',
  '--color-text-accent': 'light-dark(#5D1A3F, #F3C6D0)',
  '--color-background-body': 'light-dark(#F7F4F6, #151115)',
  '--color-background-surface': 'light-dark(#FFFFFF, #201A20)',
  '--color-background-popover': 'light-dark(#FFFFFF, #272027)',
  '--ts-pink': 'light-dark(#E58FA5, #B65A78)',
  '--ts-plum': 'light-dark(#5D1A3F, #4A1532)',
} as CSSProperties;

const REDUCED = '@media (prefers-reduced-motion: reduce)';
const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';
const GLIDE = 'cubic-bezier(0.3, 0.9, 0.3, 1)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  top: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  title: {margin: 0, marginInlineEnd: 'auto', color: 'inherit', fontSize: 18, lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.02em'},
  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingBlockEnd: 72},
  phones: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, 390px)', '@media (max-width: 1290px)': '390px', '@media (max-width: 430px)': 'minmax(0, 1fr)'}, justifyContent: {default: 'space-between', '@media (max-width: 1290px)': 'center'}},
  caption: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 16, rowGap: 2, paddingBlockStart: 24, paddingBlockEnd: 16},
  captionLater: {paddingBlockStart: {default: 72, [NARROW]: 56}},
  captionPhone: {minHeight: 80, boxSizing: 'border-box', alignContent: 'start'},
  captionName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  small: {fontSize: 14, lineHeight: '20px'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- frame ----
  site: {position: 'relative', height: 640, overflow: 'hidden', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)'},
  sitePhone: {height: 720, borderRadius: 32},
  art: {display: 'block'},
  fill: {position: 'absolute', inset: 0},
  logo: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 21, lineHeight: '24px', fontWeight: 800, letterSpacing: '-0.04em'},
  bar: {position: 'relative', zIndex: 3, display: 'flex', alignItems: 'center', gap: 4, height: 72, boxSizing: 'border-box', paddingInlineStart: 24, paddingInlineEnd: 20, backgroundColor: 'var(--color-background-surface)'},
  barPhone: {height: 64, paddingInlineStart: 18, paddingInlineEnd: 12},
  push: {marginInlineEnd: 'auto'},
  gap: {marginInlineEnd: 28},
  tab: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    fontWeight: 550,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  tabOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  chevron: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: {default: '180ms', [REDUCED]: '0ms'}},
  chevronOn: {transform: 'rotate(180deg)'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    boxSizing: 'border-box',
    padding: 8,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  rowOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  grow: {flexGrow: 1, minWidth: 0},
  name: {display: 'block', fontWeight: 650},
  swatch: {display: 'block', width: 56, height: 56, flexShrink: 0, borderRadius: 8, overflow: 'hidden'},
  swatchSmall: {width: 40, height: 40, borderRadius: 6},

  // ---- glide ----
  strips: {position: 'absolute', insetInline: 0, insetBlockStart: 72, insetBlockEnd: 148, display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))'},
  stripsPhone: {insetBlockStart: 64, insetBlockEnd: 236, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'},
  strip: {minWidth: 0, overflow: 'hidden'},
  lead: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 148, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 24, paddingInline: 32},
  leadPhone: {height: 236, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 16, paddingInline: 18},
  leadTitle: {margin: 0, color: 'inherit', fontSize: 52, lineHeight: '54px', fontWeight: 800, letterSpacing: '-0.045em', textWrap: 'balance'},
  leadTitlePhone: {fontSize: 38, lineHeight: '40px'},
  panel: {
    position: 'absolute',
    zIndex: 4,
    insetBlockStart: 78,
    insetInlineStart: 0,
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-high)',
    transitionProperty: 'transform, width, height, opacity, visibility',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: GLIDE,
  },
  panelAt: (left: number, width: number, height: number) => ({transform: \`translateX(\${left}px)\`, width, height}),
  panelShut: {opacity: 0, visibility: 'hidden', pointerEvents: 'none'},
  page: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, boxSizing: 'border-box', padding: 16, transitionProperty: 'opacity, transform, visibility', transitionDuration: {default: '220ms', [REDUCED]: '0ms'}, transitionTimingFunction: GLIDE},
  pageSize: (width: number, height: number) => ({width, height}),
  pageBefore: {opacity: 0, visibility: 'hidden', transform: 'translateX(-48px)'},
  pageAfter: {opacity: 0, visibility: 'hidden', transform: 'translateX(48px)'},
  tileGrid: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 8, rowGap: 0},
  panelFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 8, paddingBlockStart: 12, paddingInline: 8, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  roomGrid: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 4},
  roomLink: {display: 'block'},
  room: {position: 'relative', display: 'block', aspectRatio: '200 / 122', borderRadius: 10, overflow: 'hidden', marginBlockEnd: 8},
  roomWall: {position: 'absolute', insetInline: 0, insetBlockStart: 0, height: '80%'},
  roomFloor: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: '20%'},
  furniture: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  sums: {display: 'flex', flexDirection: 'column', gap: 16, padding: 8},
  sizes: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12},
  answer: {fontSize: 40, lineHeight: '42px', fontWeight: 800, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},

  // ---- unfold ----
  slab: {position: 'absolute', zIndex: 3, insetBlockStart: 20, insetInline: 20, borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', overflow: 'hidden'},
  slabPhone: {insetBlockStart: 12, insetInline: 12, borderRadius: 22},
  slabBar: {height: 64, borderRadius: 20},
  fold: {display: 'grid', gridTemplateRows: '0fr', transitionProperty: 'grid-template-rows, visibility', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transitionTimingFunction: GLIDE, visibility: 'hidden'},
  foldOpen: {gridTemplateRows: '1fr', visibility: 'visible'},
  foldInner: {minHeight: 0, overflow: 'hidden'},
  unfoldGrid: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', columnGap: 40, paddingBlockStart: 20, paddingBlockEnd: 24, paddingInline: 24},
  bigNames: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoFlow: 'row', columnGap: 24, margin: 0, padding: 0, listStyle: 'none'},
  bigName: {display: 'block', width: '100%', paddingBlock: 6, paddingInline: 0, borderWidth: 0, backgroundColor: 'transparent', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, font: 'inherit', fontSize: 34, lineHeight: '40px', fontWeight: 750, letterSpacing: '-0.035em', textAlign: 'start', cursor: 'pointer', borderRadius: 6, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)'},
  bigNameOn: {color: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}},
  detail: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, paddingInlineStart: 32, borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  detailActions: {display: 'flex', gap: 8, marginBlockStart: 'auto', paddingBlockStart: 16},
  sign: {position: 'absolute', zIndex: 1, insetInlineStart: 20, insetBlockEnd: 20, paddingBlock: 18, paddingInline: 24, borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)', maxWidth: 420},
  signPhone: {insetInlineStart: 12, insetInlineEnd: 12, insetBlockEnd: 12},

  // ---- rooms ----
  utility: {position: 'relative', zIndex: 5, display: 'flex', alignItems: 'center', gap: 20, height: 40, boxSizing: 'border-box', paddingInline: 24, backgroundColor: 'var(--ts-plum)', color: '#FFFFFF', colorScheme: 'dark', fontSize: 14, lineHeight: '20px'},
  utilityPhone: {paddingInline: 18},
  open: {display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap'},
  plain: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 4, borderRadius: 4, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: 3},
  search: {width: 220},
  sheet: {position: 'absolute', zIndex: 4, insetInline: 0, insetBlockStart: 112, backgroundColor: 'var(--color-background-popover)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', boxShadow: 'var(--shadow-high)', transitionProperty: 'opacity, transform, visibility', transitionDuration: {default: '180ms', [REDUCED]: '0ms'}, transitionTimingFunction: GLIDE},
  sheetShut: {opacity: 0, visibility: 'hidden', transform: 'translateY(-8px)'},
  sheetGrid: {display: 'grid', gridTemplateColumns: '380px minmax(0, 1fr)', columnGap: 32, padding: 24, alignItems: 'start'},
  sheetRoom: {fontSize: 24, lineHeight: '30px', fontWeight: 750, letterSpacing: '-0.03em', margin: 0, color: 'inherit'},
  shopRow: {display: 'flex', alignItems: 'center', gap: 14, paddingBlock: 10, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  empty: {paddingBlock: 24},
  half: {position: 'absolute', insetInline: 0, insetBlockStart: 112, insetBlockEnd: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)'},
  halfPhone: {insetBlockStart: 104, gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr) auto'},
  halfText: {display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 20, paddingInline: 40},
  halfTextPhone: {order: 1, gap: 14, paddingInline: 18, paddingBlock: 24},

  // ---- phone menus ----
  drawer: {position: 'absolute', zIndex: 6, inset: 0, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-background-surface)', transitionProperty: 'transform, visibility', transitionDuration: {default: '280ms', [REDUCED]: '0ms'}, transitionTimingFunction: GLIDE},
  drawerShut: {transform: 'translateX(100%)', visibility: 'hidden'},
  drawerBody: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden'},
  level: {position: 'absolute', inset: 0, boxSizing: 'border-box', overflowY: 'auto', paddingInline: 10, paddingBlockEnd: 20, transitionProperty: 'transform, opacity, visibility', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}, transitionTimingFunction: GLIDE},
  levelBefore: {transform: 'translateX(-30%)', opacity: 0, visibility: 'hidden'},
  levelAfter: {transform: 'translateX(100%)', opacity: 0, visibility: 'hidden'},
  bigRow: {minHeight: 56, fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  phoneFold: {maxHeight: 632, overflowY: 'auto', paddingInline: 18, paddingBlockEnd: 18},
  accordion: {paddingInline: 18, overflowY: 'auto', flexGrow: 1},
  accordionItem: {borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  accordionName: {display: 'flex', alignItems: 'center', minHeight: 56, fontSize: 20, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  count: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 20, height: 20, boxSizing: 'border-box', paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 13, lineHeight: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
});

// ============= FLYOUT BEHAVIOUR =============

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled])';

/** Hover for mice, press for everything else, one menu open at a time. */
function useFlyout(initial: string | null = null) {
  const [open, setOpen] = useState(initial);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const justHovered = useRef(false);

  useEffect(() => {
    if (open === null) return;
    const press = (event: globalThis.PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    // On the document, because a hovered menu opens without taking focus.
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      root.current?.querySelector<HTMLElement>(\`[data-menu="\${open}"]\`)?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const stay = () => window.clearTimeout(timer.current);

  return {
    open,
    setOpen,
    root,
    panel,
    trigger: (id: string) => ({
      'data-menu': id,
      'aria-expanded': open === id,
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        stay();
        justHovered.current = open !== id;
        setOpen(id);
      },
      onClick: () => {
        // The hover that came with this click already opened the menu.
        setOpen(open === id && !justHovered.current ? null : id);
        justHovered.current = false;
      },
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        setOpen(id);
        window.setTimeout(() => panel.current?.querySelector<HTMLElement>(\`[data-page="\${id}"]\`)?.querySelector<HTMLElement>(FOCUSABLE)?.focus(), 60);
      },
    }),
    area: {
      onPointerEnter: stay,
      onPointerLeave: (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' || root.current?.contains(document.activeElement?.closest('input') ?? null)) return;
        stay();
        timer.current = window.setTimeout(() => setOpen(null), 260);
      },
    },
  };
}

/** Phone menus: focus moves in on open and back to the menu button on close. */
function usePhoneMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const change = (next: boolean) => {
    setIsOpen(next);
    window.setTimeout(() => (next ? shut : button).current?.focus(), 60);
  };
  return {
    isOpen,
    button,
    shut,
    change,
    keys: {
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'Escape' && isOpen) change(false);
      },
    },
  };
}

// ============= SHARED PARTS =============

interface Shop {
  samples: TileId[];
  toggleSample: (id: TileId) => void;
  go: (place: string) => void;
}
interface BarProps {
  shop: Shop;
}

function Chevron({isOn}: {isOn: boolean}) {
  return <span {...stylex.props(s.chevron, isOn && s.chevronOn)}><Icon icon={ChevronDownIcon} size="xsm" color="inherit" /></span>;
}

function SampleButton({shop, isCompact = false}: BarProps & {isCompact?: boolean}) {
  const count = shop.samples.length;
  return (
    <button type="button" aria-label={\`Sample box, \${count} of \${BOX_LIMIT}\`} onClick={() => shop.go('The sample box')} {...stylex.props(s.tab)}>
      {isCompact ? 'Samples' : 'Sample box'}
      <span {...stylex.props(s.count)}>{count}</span>
    </button>
  );
}

function AddSample({shop, id}: BarProps & {id: TileId}) {
  const isIn = shop.samples.includes(id);
  return (
    <Button
      label={isIn ? \`\${tile(id).name}: remove the sample\` : \`\${tile(id).name}: add a sample\`}
      variant={isIn ? 'ghost' : 'secondary'}
      size="sm"
      icon={<Icon icon={isIn ? CheckIcon : PlusIcon} size="xsm" color="inherit" />}
      onClick={() => shop.toggleSample(id)}>
      {isIn ? 'Added' : 'Sample'}
    </Button>
  );
}

function TileRow({info, onPress, isSmall = false}: {info: TileInfo; onPress: () => void; isSmall?: boolean}) {
  return (
    <button type="button" onClick={onPress} {...stylex.props(s.row)}>
      <span {...stylex.props(s.swatch, isSmall && s.swatchSmall)}><TileArt id={info.id} scale={isSmall ? 0.5 : 0.62} /></span>
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.name)}>{info.name}</span>
        <span {...stylex.props(s.quiet, s.small, s.num)}>{euro(info.price)} per m²</span>
      </span>
    </button>
  );
}

function RoomLinks({shop}: BarProps) {
  return ROOMS.map(room => (
    <button key={room.id} type="button" onClick={() => shop.go(room.name)} {...stylex.props(s.row, s.roomLink)}>
      <RoomArt id={room.id} />
      <span {...stylex.props(s.name)}>{room.name}</span>
      <span {...stylex.props(s.quiet, s.small)}>{room.note}</span>
    </button>
  ));
}

/** Boxes hold half a square metre; the sum adds a tenth for cuts. */
function BoxSums() {
  const [wide, setWide] = useState('3.2');
  const [high, setHigh] = useState('0.6');
  const area = Number(wide.replace(',', '.')) * Number(high.replace(',', '.'));
  const isGood = Number.isFinite(area) && area > 0 && area < 1000;
  const boxes = isGood ? Math.ceil((area * SPARE) / BOX_SIZE) : 0;
  return (
    <div {...stylex.props(s.sums)}>
      <div {...stylex.props(s.sizes)}>
        <TextInput label="Width in metres" size="lg" width="100%" value={wide} onChange={setWide} />
        <TextInput label="Height in metres" size="lg" width="100%" value={high} onChange={setHigh} />
      </div>
      <div aria-live="polite">
        <div {...stylex.props(s.answer)}>{isGood ? \`\${boxes} \${boxes === 1 ? 'box' : 'boxes'}\` : 'No sum yet'}</div>
        <p {...stylex.props(s.quiet)}>{isGood ? \`For \${area.toLocaleString('en-GB', {maximumFractionDigits: 2})} m², plus a tenth for cuts and breakages.\` : 'Type both sizes as numbers, like 2.4.'}</p>
      </div>
      <p {...stylex.props(s.quiet, s.small)}>From {euro(boxes * BOX_SIZE * 62)} in Penny round to {euro(boxes * BOX_SIZE * 118)} in Kit-kat.</p>
    </div>
  );
}

function CompanyLinks({shop}: BarProps) {
  return COMPANY.map(item => (
    <button key={item.name} type="button" onClick={() => shop.go(item.name)} {...stylex.props(s.row)}>
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.name)}>{item.name}</span>
        <span {...stylex.props(s.quiet, s.small)}>{item.note}</span>
      </span>
    </button>
  ));
}

function MenuPage({id, shop}: BarProps & {id: MenuId}) {
  if (id === 'tiles') return TILES.map(info => <TileRow key={info.id} info={info} onPress={() => shop.go(info.name)} />);
  if (id === 'rooms') return <RoomLinks shop={shop} />;
  if (id === 'help') return <BoxSums />;
  return <CompanyLinks shop={shop} />;
}

// ============= GLIDE =============

function GlideFront({isPhone}: {isPhone: boolean}) {
  return (
    <div {...stylex.props(s.strips, isPhone && s.stripsPhone)}>
      {TILES.map(info => <div key={info.id} {...stylex.props(s.strip)}><TileArt id={info.id} scale={isPhone ? 0.8 : 1.3} /></div>)}
    </div>
  );
}

function GlideBar({shop}: BarProps) {
  const flyout = useFlyout('tiles');
  const [left, setLeft] = useState(148);
  const at = MENUS.findIndex(menu => menu.id === flyout.open);
  const last = useRef(0);
  useEffect(() => {
    if (at >= 0) last.current = at;
  }, [at]);
  const shown = MENUS[at >= 0 ? at : last.current];

  useEffect(() => {
    const trigger = flyout.root.current?.querySelector<HTMLElement>(\`[data-menu="\${flyout.open}"]\`);
    if (!trigger) return;
    const menu = MENUS.find(item => item.id === flyout.open);
    const room = (flyout.root.current?.clientWidth ?? 0) - (menu?.width ?? 0) - 16;
    setLeft(Math.max(16, Math.min(room, trigger.offsetLeft - 8)));
  }, [flyout.open, flyout.root]);

  return (
    <div {...stylex.props(s.site)}>
      <div ref={flyout.root} {...flyout.area}>
        <nav aria-label="Glide" {...stylex.props(s.bar)}>
          <span {...stylex.props(s.gap)}><Logo /></span>
          {MENUS.map(menu => (
            <button key={menu.id} type="button" {...flyout.trigger(menu.id)} {...stylex.props(s.tab, flyout.open === menu.id && s.tabOn)}>
              {menu.name}
              <Chevron isOn={flyout.open === menu.id} />
            </button>
          ))}
          <span {...stylex.props(s.push)} />
          <SampleButton shop={shop} />
          <Button label="Visit a showroom" variant="primary" size="lg" onClick={() => shop.go('Showrooms')} />
        </nav>
        <div ref={flyout.panel} {...stylex.props(s.panel, s.panelAt(left, shown.width, shown.height), flyout.open === null && s.panelShut)}>
          {MENUS.map((menu, index) => {
            const now = at >= 0 ? at : last.current;
            return (
              <div key={menu.id} data-page={menu.id} inert={flyout.open !== menu.id} {...stylex.props(s.page, s.pageSize(menu.width, menu.height), index < now && s.pageBefore, index > now && s.pageAfter)}>
                <div {...stylex.props(menu.id === 'tiles' && s.tileGrid, menu.id === 'rooms' && s.roomGrid)}><MenuPage id={menu.id} shop={shop} /></div>
                {menu.id === 'tiles' && (
                  <div {...stylex.props(s.panelFoot)}>
                    <span {...stylex.props(s.quiet)}>Five samples, free, in the post tomorrow</span>
                    <Button label="Order samples" variant="secondary" onClick={() => shop.go('The sample box')} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <GlideFront isPhone={false} />
      <div {...stylex.props(s.lead)}>
        <h3 {...stylex.props(s.leadTitle, s.push)}>Eight tiles. All of them good</h3>
        <Button label="See them on a wall" variant="secondary" size="lg" onClick={() => shop.go('Rooms')} />
      </div>
    </div>
  );
}

function GlidePhone({shop}: BarProps) {
  const menu = usePhoneMenu();
  const [level, setLevel] = useState<MenuId | null>(null);
  const [last, setLast] = useState<MenuId>('tiles');
  return (
    <div {...menu.keys} {...stylex.props(s.site, s.sitePhone)}>
      <nav aria-label="Glide, phone" {...stylex.props(s.bar, s.barPhone)}>
        <span {...stylex.props(s.push)}><Logo /></span>
        <SampleButton shop={shop} isCompact />
        <IconButton ref={menu.button} label="Open menu" variant="ghost" size="lg" icon={<Icon icon={MenuIcon} size="sm" />} onClick={() => menu.change(true)} />
      </nav>
      <GlideFront isPhone />
      <div {...stylex.props(s.lead, s.leadPhone)}>
        <h3 {...stylex.props(s.leadTitle, s.leadTitlePhone)}>Eight tiles. All of them good</h3>
        <Button label="See them on a wall" variant="secondary" size="lg" onClick={() => shop.go('Rooms')} />
      </div>
      <div role="dialog" aria-label="Menu" inert={!menu.isOpen} {...stylex.props(s.drawer, !menu.isOpen && s.drawerShut)}>
        <div {...stylex.props(s.bar, s.barPhone)}>
          {level === null ? <Logo /> : <Button label="Back" variant="ghost" size="lg" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setLevel(null)} />}
          <span {...stylex.props(s.push)} />
          <IconButton ref={menu.shut} label="Close menu" variant="ghost" size="lg" icon={<Icon icon={XIcon} size="sm" />} onClick={() => menu.change(false)} />
        </div>
        <div {...stylex.props(s.drawerBody)}>
          <div inert={level !== null} {...stylex.props(s.level, level !== null && s.levelBefore)}>
            {MENUS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setLast(item.id);
                  setLevel(item.id);
                }}
                {...stylex.props(s.row, s.bigRow)}>
                <span {...stylex.props(s.grow)}>{item.name}</span>
                <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
              </button>
            ))}
          </div>
          <div inert={level === null} {...stylex.props(s.level, level === null && s.levelAfter)}><MenuPage id={last} shop={shop} /></div>
        </div>
      </div>
    </div>
  );
}

// ============= UNFOLD =============

function useLaid() {
  const [laid, setLaid] = useState<TileId>('scallop');
  return {laid, setLaid, info: tile(laid)};
}

function Sign({info, isPhone = false}: {info: TileInfo; isPhone?: boolean}) {
  return (
    <div {...stylex.props(s.sign, isPhone && s.signPhone)}>
      <h3 {...stylex.props(s.sheetRoom)}>{info.name}</h3>
      <p {...stylex.props(s.quiet)}>{info.from}</p>
    </div>
  );
}

function UnfoldBar({shop}: BarProps) {
  const flyout = useFlyout();
  const {laid, setLaid, info} = useLaid();
  const isOpen = flyout.open === 'tiles';
  return (
    <div {...stylex.props(s.site)}>
      <div {...stylex.props(s.fill)}><TileArt id={laid} scale={2.2} /></div>
      <div ref={flyout.root} {...flyout.area} {...stylex.props(s.slab)}>
        <nav aria-label="Unfold" {...stylex.props(s.bar, s.slabBar)}>
          <span {...stylex.props(s.gap)}><Logo /></span>
          <button type="button" {...flyout.trigger('tiles')} {...stylex.props(s.tab, isOpen && s.tabOn)}>
            Lay a tile
            <Chevron isOn={isOpen} />
          </button>
          {['Showrooms', 'Fitters', 'Seconds'].map(place => (
            <button key={place} type="button" onClick={() => shop.go(place)} onPointerEnter={() => flyout.setOpen(null)} {...stylex.props(s.tab)}>{place}</button>
          ))}
          <span {...stylex.props(s.push)} />
          <SampleButton shop={shop} />
        </nav>
        <div ref={flyout.panel} inert={!isOpen} {...stylex.props(s.fold, isOpen && s.foldOpen)}>
          <div {...stylex.props(s.foldInner)}>
            <div data-page="tiles" {...stylex.props(s.unfoldGrid)}>
              <ul {...stylex.props(s.bigNames)}>
                {TILES.map(item => (
                  <li key={item.id}>
                    <button type="button" aria-pressed={laid === item.id} onPointerEnter={() => setLaid(item.id)} onFocus={() => setLaid(item.id)} onClick={() => setLaid(item.id)} {...stylex.props(s.bigName, laid === item.id && s.bigNameOn)}>{item.name}</button>
                  </li>
                ))}
              </ul>
              <div aria-live="polite" {...stylex.props(s.detail)}>
                <span {...stylex.props(s.answer)}>{euro(info.price)}</span>
                <span {...stylex.props(s.quiet)}>per m²</span>
                <p {...stylex.props(s.quiet)} style={{marginBlockStart: 8}}>{info.from}</p>
                <div {...stylex.props(s.detailActions)}>
                  <Button label={\`See \${info.name}\`} variant="primary" size="lg" onClick={() => shop.go(info.name)} />
                  <Button label={shop.samples.includes(laid) ? 'Sample added' : 'Add a sample'} variant="secondary" size="lg" onClick={() => shop.toggleSample(laid)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Sign info={info} />
    </div>
  );
}

function UnfoldPhone({shop}: BarProps) {
  const menu = usePhoneMenu();
  const {laid, setLaid, info} = useLaid();
  return (
    <div {...menu.keys} {...stylex.props(s.site, s.sitePhone)}>
      <div {...stylex.props(s.fill)}><TileArt id={laid} scale={1.5} /></div>
      <div {...stylex.props(s.slab, s.slabPhone)}>
        <nav aria-label="Unfold, phone" {...stylex.props(s.bar, s.barPhone)}>
          <span {...stylex.props(s.push)}><Logo /></span>
          <SampleButton shop={shop} isCompact />
          <IconButton ref={menu.button} label={menu.isOpen ? 'Close menu' : 'Open menu'} aria-expanded={menu.isOpen} variant="ghost" size="lg" icon={<Icon icon={menu.isOpen ? XIcon : MenuIcon} size="sm" />} onClick={() => menu.change(!menu.isOpen)} />
        </nav>
        <div inert={!menu.isOpen} {...stylex.props(s.fold, menu.isOpen && s.foldOpen)}>
          <div {...stylex.props(s.foldInner)}>
            <div {...stylex.props(s.phoneFold)}>
              {TILES.map(item => (
                <button key={item.id} type="button" aria-pressed={laid === item.id} onClick={() => setLaid(item.id)} {...stylex.props(s.bigName, laid === item.id && s.bigNameOn)}>{item.name}</button>
              ))}
              <div {...stylex.props(s.detailActions)}>
                <Button label={shop.samples.includes(laid) ? 'Sample added' : 'Add a sample'} variant="primary" size="lg" onClick={() => shop.toggleSample(laid)} />
                <Button label="Showrooms" variant="secondary" size="lg" onClick={() => shop.go('Showrooms')} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {!menu.isOpen && <Sign info={info} isPhone />}
    </div>
  );
}

// ============= ROOMS =============

function ShoppingList({shop, tiles}: BarProps & {tiles: TileInfo[]}) {
  return (
    <ul {...stylex.props(s.list)}>
      {tiles.map(info => (
        <li key={info.id} {...stylex.props(s.shopRow)}>
          <span {...stylex.props(s.swatch, s.swatchSmall)}><TileArt id={info.id} scale={0.5} /></span>
          <span {...stylex.props(s.grow)}>
            <button type="button" onClick={() => shop.go(info.name)} {...stylex.props(s.plain, s.name)}>{info.name}</button>
            <span {...stylex.props(s.quiet, s.small, s.num)}>{euro(info.price)} per m²</span>
          </span>
          <AddSample shop={shop} id={info.id} />
        </li>
      ))}
    </ul>
  );
}

function Utility({shop, isPhone = false}: BarProps & {isPhone?: boolean}) {
  return (
    <div {...stylex.props(s.utility, isPhone && s.utilityPhone)} style={{'--color-success': '#7FDC9A'} as CSSProperties}>
      <span {...stylex.props(s.open, s.push)}><StatusDot variant="success" label="Open" />Ghent is open until 18:00</span>
      {!isPhone && <button type="button" onClick={() => shop.go('Fitters')} {...stylex.props(s.plain)}>Find a fitter</button>}
      {!isPhone && <button type="button" onClick={() => shop.go('Your orders')} {...stylex.props(s.plain)}>Your orders</button>}
      <button type="button" onClick={() => shop.go('A call to the shop')} {...stylex.props(s.plain)}>{isPhone ? 'Call us' : '+32 9 555 01 48'}</button>
    </div>
  );
}

function RoomsFront({shop, isPhone = false}: BarProps & {isPhone?: boolean}) {
  return (
    <div {...stylex.props(s.half, isPhone && s.halfPhone)}>
      <div {...stylex.props(s.halfText, isPhone && s.halfTextPhone)}>
        <h3 {...stylex.props(s.leadTitle, isPhone && s.leadTitlePhone)}>Start with the room, not the tile</h3>
        <Button label="Take the two-minute quiz" variant="primary" size="lg" onClick={() => shop.go('The quiz')} />
      </div>
      <div><TileArt id="herringbone" scale={isPhone ? 1 : 1.7} /></div>
    </div>
  );
}

function RoomsBar({shop}: BarProps) {
  const flyout = useFlyout();
  const [query, setQuery] = useState('');
  const [last, setLast] = useState<RoomId>('kitchen');
  const room = ROOMS.find(item => item.id === (flyout.open ?? last));
  const isSearch = flyout.open === 'search';
  const words = query.trim().toLowerCase();
  const found = TILES.filter(info => words === '' || \`\${info.name} \${info.from}\`.toLowerCase().includes(words));
  const list = isSearch ? found : TILES.filter(info => room !== undefined && info.rooms.includes(room.id));

  return (
    <div {...stylex.props(s.site)}>
      <Utility shop={shop} />
      <div ref={flyout.root} {...flyout.area}>
        <nav aria-label="Rooms" {...stylex.props(s.bar)}>
          <span {...stylex.props(s.gap)}><Logo /></span>
          {ROOMS.map(item => {
            const trigger = flyout.trigger(item.id);
            return (
              <button
                key={item.id}
                type="button"
                {...trigger}
                onPointerEnter={event => {
                  trigger.onPointerEnter(event);
                  setLast(item.id);
                }}
                {...stylex.props(s.tab, flyout.open === item.id && s.tabOn)}>
                {item.name}
              </button>
            );
          })}
          <span {...stylex.props(s.push)} />
          <span {...stylex.props(s.search)}>
            <TextInput
              label="Search tiles"
              isLabelHidden
              size="lg"
              width="100%"
              placeholder="Search tiles"
              hasClear
              value={query}
              data-menu="search"
              onFocus={() => flyout.setOpen('search')}
              onChange={value => {
                setQuery(value);
                flyout.setOpen('search');
              }}
            />
          </span>
          <SampleButton shop={shop} />
        </nav>
        <div ref={flyout.panel} inert={flyout.open === null} {...stylex.props(s.sheet, flyout.open === null && s.sheetShut)}>
          <div data-page={flyout.open ?? last} {...stylex.props(s.sheetGrid)}>
            {isSearch || room === undefined ? (
              <div aria-live="polite">
                <h3 {...stylex.props(s.sheetRoom)}>{found.length === 1 ? '1 tile' : \`\${found.length} tiles\`}</h3>
                <p {...stylex.props(s.quiet)}>{words === '' ? 'Try a place, a colour or a shape.' : \`Matching “\${query.trim()}”\`}</p>
              </div>
            ) : (
              <div>
                <RoomArt id={room.id} />
                <h3 {...stylex.props(s.sheetRoom)}>{room.name}</h3>
                <p {...stylex.props(s.quiet)}>{room.note}</p>
              </div>
            )}
            {list.length > 0 ? <ShoppingList shop={shop} tiles={list.slice(0, 4)} /> : <p {...stylex.props(s.quiet, s.empty)}>We only make eight, and none of them is that. Try “marble” or “Japan”.</p>}
          </div>
        </div>
      </div>
      <RoomsFront shop={shop} />
    </div>
  );
}

function RoomsPhone({shop}: BarProps) {
  const menu = usePhoneMenu();
  const [open, setOpen] = useState<RoomId | null>('kitchen');
  return (
    <div {...menu.keys} {...stylex.props(s.site, s.sitePhone)}>
      <Utility shop={shop} isPhone />
      <nav aria-label="Rooms, phone" {...stylex.props(s.bar, s.barPhone)}>
        <span {...stylex.props(s.push)}><Logo /></span>
        <SampleButton shop={shop} isCompact />
        <IconButton ref={menu.button} label="Open menu" variant="ghost" size="lg" icon={<Icon icon={MenuIcon} size="sm" />} onClick={() => menu.change(true)} />
      </nav>
      <RoomsFront shop={shop} isPhone />
      <div role="dialog" aria-label="Menu" inert={!menu.isOpen} {...stylex.props(s.drawer, !menu.isOpen && s.drawerShut)}>
        <div {...stylex.props(s.bar, s.barPhone)}>
          <span {...stylex.props(s.push)}><Logo /></span>
          <SampleButton shop={shop} isCompact />
          <IconButton ref={menu.shut} label="Close menu" variant="ghost" size="lg" icon={<Icon icon={XIcon} size="sm" />} onClick={() => menu.change(false)} />
        </div>
        <div {...stylex.props(s.accordion)}>
          {ROOMS.map(room => (
            <div key={room.id} {...stylex.props(s.accordionItem)}>
              <Collapsible isOpen={open === room.id} onOpenChange={next => setOpen(next ? room.id : null)} trigger={<span {...stylex.props(s.accordionName)}>{room.name}</span>}>
                <ShoppingList shop={shop} tiles={TILES.filter(info => info.rooms.includes(room.id))} />
              </Collapsible>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

const BARS = [
  {id: 'glide', name: 'Glide', note: 'One panel slides between menus and takes the size of each.', short: 'Drills down a level at a time.', Desktop: GlideBar, Phone: GlidePhone},
  {id: 'unfold', name: 'Unfold', note: 'The bar opens. Point at a tile and the whole page is laid with it.', short: 'Opens over the page and lays the tile you press.', Desktop: UnfoldBar, Phone: UnfoldPhone},
  {id: 'rooms', name: 'Rooms', note: 'A utility row on top, then a menu for each room that you can order from.', short: 'One room open at a time, samples on every row.', Desktop: RoomsBar, Phone: RoomsPhone},
];

function Showcase() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 999px)');
  const [view, setView] = useState('desktop');
  const [samples, setSamples] = useState<TileId[]>(['terrazzo', 'penny']);
  const isPhone = isNarrow || view === 'phone';
  const say = (body: string) => toast({body, uniqueID: 'shop', collisionBehavior: 'overwrite'});

  const shop: Shop = {
    samples,
    go: place => say(\`\${place} would open here\`),
    toggleSample: id => {
      if (samples.includes(id)) return setSamples(samples.filter(item => item !== id));
      if (samples.length === BOX_LIMIT) return say(\`The box holds \${BOX_LIMIT}. Take one out first\`);
      setSamples([...samples, id]);
    },
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.top)}>
              <h1 {...stylex.props(s.title)}>Tessel navigation</h1>
              {!isNarrow && (
                <SegmentedControl label="View" value={view} onChange={setView}>
                  <SegmentedControlItem value="desktop" label="Desktop" />
                  <SegmentedControlItem value="phone" label="Phone" />
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.wrap, isPhone && s.phones)}>
              {BARS.map(({id, name, note, short, Desktop, Phone}, index) => (
                <section key={id} aria-label={name}>
                  <div {...stylex.props(s.caption, index > 0 && (!isPhone || isNarrow) && s.captionLater, isPhone && s.captionPhone)}>
                    <h2 {...stylex.props(s.captionName)}>{name}</h2>
                    <p {...stylex.props(s.quiet)}>{isPhone ? short : note}</p>
                  </div>
                  {isPhone ? <Phone shop={shop} /> : <Desktop shop={shop} />}
                </section>
              ))}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

export default function MarketingNavbarFlyouts() {
  return (
    <ToastViewport position="bottomStart">
      <Showcase />
    </ToastViewport>
  );
}
`;export{e as default};