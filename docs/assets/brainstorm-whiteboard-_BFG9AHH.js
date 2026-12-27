var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Scatter: a shared whiteboard, open on a session about beta feedback.
 *
 * Frame: an endless dotted canvas with floating islands. Board name top left,
 * people and votes top right, tools bottom centre, map bottom left, zoom
 * bottom right.
 *
 * Section counts are read from where notes sit, so dragging a note into
 * another section moves its count too.
 *
 * Interaction contract:
 *   V select   drag notes, drag empty space to select several, double click to write
 *   H hand     pan; scroll also pans, and pinch or Ctrl+scroll zooms
 *   S note     click to place, then type
 *   P pen      draw
 *   C arrow    drag from one note to another
 *   D dots     five votes; click a note to add or take back one
 *   arrows nudge, Delete removes, Ctrl or Cmd+Z undoes, Esc steps back
 *   Votes      opens the ranking; pick a row to fly to that note
 *
 * Responsive contract:
 *   >=900px  all islands
 *   <900px   the map and zoom island hide; one finger pans, two fingers zoom;
 *            the board opens on the first section instead of the whole canvas
 *
 * Fixture policy: fixed notes and people. No clock, no network. Paper colours
 * stay paper in dark mode, a step dimmer, always with dark ink.
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CopyIcon, MaximizeIcon, MinusIcon, PlusIcon, SendHorizontalIcon, Share2Icon, Trash2Icon, Undo2Icon, XIcon} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'marcus' | 'priya' | 'sofia' | 'jonah' | 'dana' | 'tom' | 'elena' | 'grace';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  wall: string;
  cut: 'short' | 'bun' | 'long' | 'curly';
  hasGlasses?: boolean;
  hasBeard?: boolean;
}

/** A person drawn as an SVG data URI, so Astryx Avatar can show it at any size. */
function portrait({skin, hair, shirt, wall, cut, hasGlasses, hasBeard}: Look): string {
  const back = {
    short: '',
    curly: '',
    bun: \`<circle cx="204" cy="52" r="28" fill="\${hair}"/>\`,
    long: \`<path d="M124 160C112 80 150 46 202 46C258 46 290 84 277 166C282 222 292 262 280 300H122C110 260 124 212 124 160Z" fill="\${hair}"/>\`,
  }[cut];
  const front = {
    short: \`<path d="M134 150C122 82 156 50 206 52C254 54 280 86 266 150C262 124 254 112 242 104C214 98 178 100 156 106C144 116 138 130 134 150Z" fill="\${hair}"/>\`,
    bun: \`<path d="M135 146C128 84 158 56 202 56C248 56 274 86 265 146C258 116 236 92 202 90C166 92 142 116 135 146Z" fill="\${hair}"/>\`,
    long: \`<path d="M133 168C126 98 156 62 186 62C184 96 160 118 133 168ZM182 60C236 52 272 92 267 170C258 132 222 116 182 60Z" fill="\${hair}"/>\`,
    curly: \`<g fill="\${hair}"><circle cx="148" cy="112" r="24"/><circle cx="160" cy="82" r="27"/><circle cx="192" cy="64" r="28"/><circle cx="226" cy="68" r="27"/><circle cx="250" cy="92" r="25"/><circle cx="258" cy="120" r="19"/></g>\`,
  }[cut];
  const beard = hasBeard ? \`<path d="M138 156C138 206 164 243 200 243C236 243 262 206 262 156C256 180 246 188 232 184C220 176 180 176 168 184C154 188 144 180 138 156Z" fill="\${hair}" opacity=".92"/>\` : '';
  const glasses = hasGlasses ? '<g stroke="#26201D" stroke-width="5" fill="none"><rect x="151" y="138" width="43" height="31" rx="12"/><rect x="206" y="138" width="43" height="31" rx="12"/><path d="M194 150Q200 146 206 150"/></g>' : '';
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="70 26 260 260"><path d="M70 26h260v260H70z" fill="\${wall}"/>\${back}<path d="M22 400C28 326 86 298 156 282H244C314 298 372 326 378 400Z" fill="\${shirt}"/><path d="M168 210H232L236 280C222 304 178 304 164 280Z" fill="\${skin}"/><path d="M168 214H232L234 244C214 260 186 260 167 244Z" opacity=".16"/><path d="M138 140C138 92 164 72 200 72S262 92 262 140C262 198 236 236 200 236S138 198 138 140Z" fill="\${skin}"/>\${beard}\${front}<g fill="#1C1512"><ellipse cx="173" cy="152" rx="6" ry="7"/><ellipse cx="227" cy="152" rx="6" ry="7"/></g><path d="M180 199Q200 212 220 199" stroke="\${hasBeard ? '#D79A85' : '#8A3B33'}" stroke-width="5" fill="none" stroke-linecap="round"/>\${glasses}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

interface Person {
  name: string;
  first: string;
  src: string;
}

const PEOPLE: Record<PersonId, Person> = {
  marcus: {name: 'Marcus Webb', first: 'Marcus', src: portrait({skin: '#9A6544', hair: '#1E1613', shirt: '#2D6F78', wall: '#EBDCC4', cut: 'short', hasGlasses: true, hasBeard: true})},
  priya: {name: 'Priya Raman', first: 'Priya', src: portrait({skin: '#B98058', hair: '#231815', shirt: '#C2553D', wall: '#C9D9D2', cut: 'long'})},
  sofia: {name: 'Sofia Ortiz', first: 'Sofia', src: portrait({skin: '#E0AC85', hair: '#5A3420', shirt: '#E6B84C', wall: '#C9D3E6', cut: 'bun'})},
  jonah: {name: 'Jonah Fields', first: 'Jonah', src: portrait({skin: '#F0C6A4', hair: '#A65F2D', shirt: '#4B5B8C', wall: '#E8D3CB', cut: 'curly'})},
  dana: {name: 'Dana Whitfield', first: 'Dana', src: portrait({skin: '#EEC3A6', hair: '#C9A463', shirt: '#8A4A66', wall: '#D8E0D0', cut: 'long'})},
  tom: {name: 'Tom Okafor', first: 'Tom', src: portrait({skin: '#6E4530', hair: '#17110F', shirt: '#5E8A52', wall: '#E4DAEA', cut: 'short'})},
  elena: {name: 'Elena Vasquez', first: 'Elena', src: portrait({skin: '#D29C74', hair: '#38221A', shirt: '#6B6FB0', wall: '#F0D9C6', cut: 'curly', hasGlasses: true})},
  grace: {name: 'Grace Lin', first: 'Grace', src: portrait({skin: '#F1CDAA', hair: '#1B1719', shirt: '#3F8C7A', wall: '#DCE3EE', cut: 'bun'})},
};

const ME: PersonId = 'marcus';

function who(id: PersonId): string {
  return id === ME ? 'You' : PEOPLE[id].first;
}

function Face({id, size = 24}: {id: PersonId; size?: AvatarSize}) {
  return <Avatar name={PEOPLE[id].name} src={PEOPLE[id].src} size={size} />;
}

// ============= BOARD =============

type Paper = 'yellow' | 'pink' | 'blue' | 'green' | 'violet';
const PAPERS: Paper[] = ['yellow', 'pink', 'blue', 'green', 'violet'];

interface Note {
  id: string;
  x: number;
  y: number;
  paper: Paper;
  by: PersonId;
  text: string;
  /** Votes from everyone but you. */
  votes: number;
  isMine: boolean;
}

interface Link {
  id: string;
  from: string;
  to: string;
}

type Point = [x: number, y: number];

interface Board {
  notes: Note[];
  links: Link[];
  strokes: Point[][];
}

interface Section {
  id: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tint: string;
}

const NOTE = 168;

const SECTIONS: Section[] = [
  {id: 'plans', title: 'Which plan do I need?', x: 0, y: 116, w: 600, h: 440, tint: 'var(--tint-a)'},
  {id: 'imports', title: 'Slow imports', x: 660, y: 116, w: 412, h: 440, tint: 'var(--tint-b)'},
  {id: 'phone', title: 'On the phone', x: 1132, y: 116, w: 412, h: 440, tint: 'var(--tint-c)'},
  {id: 'first', title: 'Try first', x: 358, y: 656, w: 828, h: 256, tint: 'var(--tint-d)'},
];

const START: Board = {
  notes: [
    {id: 'a1', x: 28, y: 172, paper: 'yellow', by: 'sofia', text: '“Is Team for two people or for twenty?”', votes: 2, isMine: false},
    {id: 'a2', x: 216, y: 172, paper: 'yellow', by: 'elena', text: 'Solo can export. Team can too, but the page never says so', votes: 0, isMine: false},
    {id: 'a3', x: 404, y: 172, paper: 'pink', by: 'jonah', text: 'Three people bought Company by mistake', votes: 1, isMine: false},
    {id: 'a4', x: 28, y: 360, paper: 'blue', by: 'marcus', text: 'Show the price per person, not the total', votes: 0, isMine: true},
    {id: 'a5', x: 216, y: 360, paper: 'green', by: 'sofia', text: 'Nine in ten picked right once they saw a table', votes: 1, isMine: false},
    {id: 'b1', x: 688, y: 172, paper: 'pink', by: 'grace', text: '“My file sat there and I had no idea if it was working”', votes: 3, isMine: false},
    {id: 'b2', x: 876, y: 172, paper: 'pink', by: 'tom', text: 'Dates arrive as plain text', votes: 0, isMine: false},
    {id: 'b3', x: 688, y: 360, paper: 'green', by: 'grace', text: 'Half as long since last week', votes: 0, isMine: false},
    {id: 'b4', x: 876, y: 360, paper: 'blue', by: 'marcus', text: 'Let people close the tab while it runs', votes: 1, isMine: false},
    {id: 'c1', x: 1160, y: 172, paper: 'yellow', by: 'elena', text: '“I only ever look at it on the train”', votes: 1, isMine: false},
    {id: 'c2', x: 1160, y: 360, paper: 'yellow', by: 'priya', text: '“Reading is enough. I never edit on my phone”', votes: 0, isMine: false},
    {id: 'd1', x: 446, y: 716, paper: 'green', by: 'sofia', text: 'A comparison table on the pricing page', votes: 5, isMine: false},
    {id: 'd2', x: 688, y: 716, paper: 'violet', by: 'grace', text: 'Import in the background, then send an email', votes: 3, isMine: true},
    {id: 'd3', x: 930, y: 716, paper: 'blue', by: 'priya', text: 'A Monday email with the week’s numbers', votes: 2, isMine: false},
  ],
  links: [
    {id: 'l1', from: 'a5', to: 'd1'},
    {id: 'l2', from: 'b4', to: 'd2'},
    {id: 'l3', from: 'c2', to: 'd3'},
  ],
  strokes: [],
};

const VOTES = 5;
const WORLD = {x: 0, y: 0, w: 1544, h: 912};
const FIRST_LOOK = {x: 0, y: 40, w: 412, h: 520};

const CURSORS: Array<{by: PersonId; x: number; y: number; ink: string}> = [
  {by: 'sofia', x: 1102, y: 838, ink: 'var(--who-sofia)'},
  {by: 'jonah', x: 1352, y: 566, ink: 'var(--who-jonah)'},
];

const THREAD: Array<{by: PersonId; text: string}> = [
  {by: 'grace', text: 'This one came up eleven times. Same people who asked for a progress bar.'},
  {by: 'tom', text: 'A bar is easy. I would rather they did not have to watch it.'},
];

type Tool = 'select' | 'hand' | 'note' | 'pen' | 'arrow' | 'dots';

const TOOLS: Array<{id: Tool; label: string; key: string}> = [
  {id: 'select', label: 'Select', key: 'V'},
  {id: 'hand', label: 'Hand', key: 'H'},
  {id: 'note', label: 'Note', key: 'S'},
  {id: 'pen', label: 'Pen', key: 'P'},
  {id: 'arrow', label: 'Arrow', key: 'C'},
  {id: 'dots', label: 'Vote', key: 'D'},
];

const HINTS: Partial<Record<Tool, string>> = {
  note: 'Click where the note should go',
  arrow: 'Drag from one note to another',
  pen: 'Draw anywhere',
};

interface Camera {
  x: number;
  y: number;
  zoom: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Frames a box inside the view, clear of the islands. */
function frame(box: Box, width: number, height: number): Camera {
  const isSmall = width < 900;
  const [top, bottom, side] = isSmall ? [76, 100, 16] : [88, 100, 48];
  const zoom = clamp(Math.min((width - side * 2) / box.w, (height - top - bottom) / box.h), 0.1, 1.2);
  return {zoom, x: (width - box.w * zoom) / 2 - box.x * zoom, y: top + (height - top - bottom - box.h * zoom) / 2 - box.y * zoom};
}

function linkPath(from: Note, to: Note): {line: string; head: string} {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const half = NOTE / 2;
  const isVertical = Math.abs(dy) >= Math.abs(dx);
  const way = isVertical ? Math.sign(dy) || 1 : Math.sign(dx) || 1;
  const [x0, y0] = isVertical ? [from.x + half, from.y + half + way * (half + 6)] : [from.x + half + way * (half + 6), from.y + half];
  const [x1, y1] = isVertical ? [to.x + half, to.y + half - way * (half + 10)] : [to.x + half - way * (half + 10), to.y + half];
  const pull = Math.max(40, (isVertical ? Math.abs(y1 - y0) : Math.abs(x1 - x0)) * 0.5) * way;
  const line = isVertical ? \`M\${x0} \${y0}C\${x0} \${y0 + pull} \${x1} \${y1 - pull} \${x1} \${y1}\` : \`M\${x0} \${y0}C\${x0 + pull} \${y0} \${x1 - pull} \${y1} \${x1} \${y1}\`;
  const head = isVertical ? \`M\${x1 - 9} \${y1 - 11 * way}L\${x1} \${y1}L\${x1 + 9} \${y1 - 11 * way}\` : \`M\${x1 - 11 * way} \${y1 - 9}L\${x1} \${y1}L\${x1 - 11 * way} \${y1 + 9}\`;
  return {line, head};
}

function strokePath(points: Point[]): string {
  return points.map(([x, y], i) => \`\${i === 0 ? 'M' : 'L'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');
}

function isInside(note: Note, section: Section): boolean {
  const cx = note.x + NOTE / 2;
  const cy = note.y + NOTE / 2;
  return cx >= section.x && cx <= section.x + section.w && cy >= section.y && cy <= section.y + section.h;
}

function totalVotes(note: Note): number {
  return note.votes + (note.isMine ? 1 : 0);
}

// ============= STYLES =============

const VARS = {
  '--ink': 'light-dark(#7A3FF2, #B79BFF)',
  '--on-ink': 'light-dark(#FFFFFF, #1E0F45)',
  '--ink-soft': 'light-dark(#EFE8FE, #352A55)',
  '--board': 'light-dark(#F5F5F7, #161618)',
  '--dots': 'light-dark(#CFCFD8, #38383E)',
  '--paper-yellow': 'light-dark(#FFE48F, #E8C96A)',
  '--paper-pink': 'light-dark(#FFC7D6, #E5A3B6)',
  '--paper-blue': 'light-dark(#C3DEFF, #9BBDE6)',
  '--paper-green': 'light-dark(#C6EDC4, #9CCB9A)',
  '--paper-violet': 'light-dark(#DDD1FF, #BBAAE8)',
  '--tint-a': 'light-dark(#FFF6DC, #2A2618)',
  '--tint-b': 'light-dark(#FDEBF0, #2D2024)',
  '--tint-c': 'light-dark(#E8F2FE, #1C2530)',
  '--tint-d': 'light-dark(#E9F7E8, #1C281D)',
  '--marker': 'light-dark(#4A4A55, #C9C9D2)',
  '--who-sofia': 'light-dark(#C4400A, #FF9A62)',
  '--who-jonah': 'light-dark(#0B6E9C, #63C1EC)',
} as CSSProperties;

const INK = '#2A2420';
const SMALL = '@media (max-width: 899px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const drift = stylex.keyframes({
  from: {transform: 'translate(0, 0)'},
  to: {transform: 'translate(18px, -12px)'},
});

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--board)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  stage: {position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none', userSelect: 'none', backgroundImage: 'radial-gradient(circle, var(--dots) 1.2px, transparent 1.4px)', outline: 'none'},
  grab: {cursor: 'grab'},
  cross: {cursor: 'crosshair'},
  world: {position: 'absolute', top: 0, insetInlineStart: 0, width: 0, height: 0, transformOrigin: '0 0'},
  ink: {position: 'absolute', top: 0, insetInlineStart: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none'},
  headline: {position: 'absolute', marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: 52, lineHeight: '64px', letterSpacing: '-0.03em', whiteSpace: 'nowrap', pointerEvents: 'none'},
  headlineSmall: {fontSize: 36, top: 40},

  section: {position: 'absolute', borderRadius: 20, boxSizing: 'border-box', borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent'},
  sectionOver: {borderColor: 'var(--ink)'},
  sectionHead: {display: 'flex', alignItems: 'baseline', gap: 10, paddingInline: 26, paddingTop: 14, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: 21, lineHeight: '30px'},
  sectionCount: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  box: (x: number, y: number, w: number, h: number) => ({insetInlineStart: x, top: y, width: w, height: h}),
  fill: (color: string) => ({backgroundColor: color}),
  place: (x: number, y: number) => ({transform: \`translate(\${x}px, \${y}px)\`}),

  note: {position: 'absolute', top: 0, insetInlineStart: 0, width: NOTE, height: NOTE, boxSizing: 'border-box', padding: 14, paddingBottom: 10, display: 'flex', flexDirection: 'column', borderRadius: 4, color: INK, cursor: 'inherit', boxShadow: '0 1px 1px rgba(30, 20, 10, 0.12), 0 6px 14px rgba(30, 20, 10, 0.12)', outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'}, outlineOffset: 3},
  noteOn: {outline: '3px solid var(--ink)', outlineOffset: 3},
  noteLifted: {boxShadow: '0 2px 2px rgba(30, 20, 10, 0.12), 0 18px 34px rgba(30, 20, 10, 0.24)', zIndex: 3},
  noteText: {flexGrow: 1, minHeight: 0, overflow: 'hidden', fontSize: 17, lineHeight: '22px', fontWeight: 500, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap'},
  noteEmpty: {opacity: 0.55},
  noteInput: {flexGrow: 1, minHeight: 0, width: '100%', padding: 0, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: INK, fontFamily: 'inherit', fontSize: 17, lineHeight: '22px', fontWeight: 500, userSelect: 'text'},
  noteFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 22, fontSize: 13.5, lineHeight: '22px'},
  votes: {display: 'inline-flex', alignItems: 'center', gap: 3},
  dot: {width: 11, height: 11, borderRadius: '50%', backgroundColor: 'rgba(42, 36, 32, 0.42)'},
  dotMine: {backgroundColor: '#6A2BE8'},

  cursor: {position: 'absolute', top: 0, insetInlineStart: 0, pointerEvents: 'none', zIndex: 4},
  cursorDrift: {display: 'block', animationName: {default: drift, [CALM]: 'none'}, animationDuration: '3.6s', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out'},
  cursorArt: {display: 'block', width: 26, height: 26},
  cursorName: {display: 'inline-block', marginInlineStart: 18, marginTop: -4, paddingInline: 10, height: 26, lineHeight: '26px', borderRadius: 13, color: 'var(--board)', fontSize: 14, fontWeight: 600},
  pin: {position: 'absolute', top: 0, insetInlineStart: 0, padding: 4, borderWidth: 0, borderRadius: '50% 50% 50% 4px', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', lineHeight: 0, cursor: 'pointer', zIndex: 4, outline: RING, outlineOffset: 2},
  marquee: {position: 'absolute', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--ink)', backgroundColor: 'var(--ink-soft)', opacity: 0.6, pointerEvents: 'none', zIndex: 5},

  // ---- islands ----
  island: {position: 'absolute', display: 'flex', alignItems: 'center', gap: 8, height: 48, paddingInline: 8, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', zIndex: 10},
  topStart: {top: 16, insetInlineStart: 16, paddingInlineEnd: 16},
  topEnd: {top: 16, insetInlineEnd: 16},
  bottomEnd: {bottom: 16, insetInlineEnd: 16, gap: 2, fontVariantNumeric: 'tabular-nums', display: {default: 'flex', [SMALL]: 'none'}},
  mark: {display: 'block', width: 32, height: 32, flexShrink: 0},
  name: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem', whiteSpace: 'nowrap'},
  zoom: {width: 52, height: 32, padding: 0, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', outline: RING},

  tray: {position: 'absolute', bottom: 16, insetInlineStart: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'flex-end', height: 64, paddingInline: 8, gap: {default: 4, [SMALL]: 0}, borderRadius: 20, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', zIndex: 10},
  tool: {position: 'relative', display: 'grid', placeItems: 'center', alignSelf: 'center', width: {default: 52, [SMALL]: 44}, height: 48, padding: 0, borderWidth: 0, borderRadius: 14, backgroundColor: HOVER_FILL, color: 'inherit', cursor: 'pointer', outline: RING, outlineOffset: -2},
  toolOn: {backgroundColor: {default: 'var(--ink-soft)', [HOVER]: {default: 'var(--ink-soft)', ':hover': 'var(--ink-soft)'}}, color: 'var(--ink)'},
  toolArt: {display: 'block', width: 34, height: 34},
  rule: {alignSelf: 'center', width: 1, height: 32, backgroundColor: 'var(--color-border)', marginInline: 4},
  hint: {position: 'absolute', bottom: 92, insetInlineStart: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, height: 40, paddingInline: 14, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', whiteSpace: 'nowrap', zIndex: 10},
  swatch: {width: 24, height: 24, padding: 0, borderWidth: 0, borderRadius: 6, cursor: 'pointer', boxShadow: 'inset 0 0 0 1px rgba(30, 20, 10, 0.14)', outline: RING, outlineOffset: 2},
  swatchOn: {boxShadow: '0 0 0 2px var(--color-background-popover), 0 0 0 4px var(--ink)'},
  ballot: {display: 'flex', gap: 5},
  ballotDot: {width: 14, height: 14, borderRadius: '50%', boxSizing: 'border-box', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--ink)'},
  ballotFull: {backgroundColor: 'var(--ink)'},
  noteBar: {position: 'absolute', display: 'flex', alignItems: 'center', gap: 8, height: 44, paddingInline: 10, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', transform: 'translate(-50%, -100%)', zIndex: 9},
  at: (x: number, y: number) => ({insetInlineStart: x, top: y}),

  // ---- map, ranking, thread ----
  map: {position: 'absolute', bottom: 16, insetInlineStart: 16, width: 184, height: 116, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', overflow: 'hidden', cursor: 'pointer', zIndex: 10, touchAction: 'none', display: {default: 'block', [SMALL]: 'none'}},
  mapArt: {display: 'block', width: '100%', height: '100%'},
  panel: {position: 'absolute', top: 76, insetInlineEnd: 16, width: 320, maxWidth: 'calc(100% - 32px)', maxHeight: 'calc(100% - 180px)', overflowY: 'auto', boxSizing: 'border-box', padding: 16, paddingBottom: 8, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', zIndex: 11},
  panelHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4},
  rank: {display: 'grid', gridTemplateColumns: '12px minmax(0, 1fr) 24px', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 56, paddingBlock: 8, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  rankPaper: {width: 12, height: 32, borderRadius: 3},
  rankCount: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.25rem', textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  thread: {position: 'absolute', width: 292, boxSizing: 'border-box', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', zIndex: 11},
  comment: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10},
  strong: {fontWeight: 600},
  replyRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 6},
});

// ============= DRAWINGS =============

function ScatterMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="3" y="4" width="14" height="14" rx="2.5" fill="var(--paper-yellow)" />
      <rect x="15" y="9" width="14" height="14" rx="2.5" fill="var(--paper-pink)" transform="rotate(8 22 16)" />
      <rect x="6" y="15" width="14" height="14" rx="2.5" fill="var(--ink)" transform="rotate(-8 13 22)" />
    </svg>
  );
}

/** Tools are drawn as the objects they are. */
function ToolArt({tool, paper}: {tool: Tool; paper: Paper}) {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" {...stylex.props(s.toolArt)}>
      {tool === 'select' && <path d="M10 6L26 17.5L18.4 19L22 26.6L18.6 28.2L15 20.6L10 25.8Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />}
      {tool === 'hand' && <path d="M11.5 18V9.8A1.9 1.9 0 0 1 15.3 9.8V16V7.4A1.9 1.9 0 0 1 19.1 7.4V16V9A1.9 1.9 0 0 1 22.9 9V17.5V12.4A1.8 1.8 0 0 1 26.5 12.4V20C26.5 25 23.3 28 18.8 28C15 28 13 26.2 11.2 23.2L7.7 17.6A1.9 1.9 0 0 1 10.8 15.6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}
      {tool === 'note' && (
        <g>
          <rect x="7" y="9" width="20" height="20" rx="3" fill="var(--paper-pink)" transform="rotate(-9 17 19)" />
          <rect x="7" y="6" width="21" height="21" rx="3" fill={\`var(--paper-\${paper})\`} stroke="rgba(30, 20, 10, 0.14)" />
          <path d="M17.5 12V21M13 16.5H22" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {tool === 'pen' && (
        <g>
          <path d="M12 34V17L17 6L22 17V34Z" fill="var(--color-background-muted)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M15 10.5L17 6L19 10.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 23H22" stroke="var(--ink)" strokeWidth="4" />
        </g>
      )}
      {tool === 'arrow' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 25C15 25 14 10 25 10M20.5 5.5L25.5 10L20.5 14.5" />
          <circle cx="7" cy="25" r="1.4" fill="currentColor" />
        </g>
      )}
      {tool === 'dots' && (
        <g>
          <circle cx="12" cy="13" r="5.5" fill="var(--ink)" />
          <circle cx="22.5" cy="16" r="5.5" fill="var(--ink)" opacity="0.7" />
          <circle cx="15" cy="23.5" r="5.5" fill="var(--ink)" opacity="0.45" />
        </g>
      )}
    </svg>
  );
}

/** Marker sketches that were on the board when you joined. */
function Sketches({hasUnderline}: {hasUnderline: boolean}) {
  return (
    <g fill="none" stroke="var(--marker)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M412 372C460 369 520 371 566 370C568 420 566 470 567 520C516 523 460 521 411 522C413 472 410 420 412 372Z" />
      <path d="M463 372C464 420 462 470 464 521M515 371C514 420 516 470 515 521M412 408C462 406 516 409 566 407" />
      <path d="M426 437L434 445L448 428M477 437L485 445L499 428M529 437L537 445L551 428M477 482L485 490L499 473M529 482L537 490L551 473M431 481L444 481" stroke="var(--ink)" />
      <path d="M1372 196C1372 184 1380 178 1392 178C1420 177 1450 177 1474 178C1488 178 1496 186 1496 198C1497 290 1497 390 1496 490C1496 504 1488 511 1476 511C1448 512 1420 512 1394 511C1380 511 1373 503 1373 490C1372 392 1371 294 1372 196Z" />
      <path d="M1418 196H1450M1392 232H1440M1392 254H1474M1392 274H1462" />
      <path d="M1394 398C1408 380 1418 392 1430 366C1442 340 1456 356 1474 320" stroke="var(--ink)" />
      <path d="M1392 424H1476M1392 448H1476M1392 472H1448" />
      {hasUnderline && <path d="M138 76C210 81 300 70 378 75" stroke="var(--ink)" strokeWidth="5" />}
    </g>
  );
}

// ============= PIECES =============

interface NoteCardProps {
  note: Note;
  isSelected: boolean;
  isLifted: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onSelect: () => void;
  onText: (text: string) => void;
  onDone: () => void;
}

function NoteCard({note, isSelected, isLifted, isEditing, onEdit, onSelect, onText, onDone}: NoteCardProps) {
  const total = totalVotes(note);
  return (
    <div
      data-note={note.id}
      role="button"
      tabIndex={0}
      aria-label={\`Note by \${who(note.by)}: \${note.text || 'empty'}. \${total} votes\`}
      aria-pressed={isSelected}
      onFocus={event => event.target === event.currentTarget && event.currentTarget.matches(':focus-visible') && onSelect()}
      onKeyDown={event => {
        if (event.key === 'Enter' && !isEditing) {
          event.preventDefault();
          onEdit();
        }
      }}
      {...stylex.props(s.note, s.fill(\`var(--paper-\${note.paper})\`), s.place(note.x, note.y), isSelected && s.noteOn, isLifted && s.noteLifted)}>
      {isEditing ? (
        <textarea
          autoFocus
          aria-label="Note text"
          value={note.text}
          placeholder="Write something"
          onFocus={event => event.currentTarget.setSelectionRange(note.text.length, note.text.length)}
          onChange={event => onText(event.target.value)}
          onBlur={onDone}
          onKeyDown={event => {
            event.stopPropagation();
            if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) onDone();
          }}
          {...stylex.props(s.noteInput)}
        />
      ) : (
        <span {...stylex.props(s.noteText, note.text === '' && s.noteEmpty)}>{note.text || 'Write something'}</span>
      )}
      <span {...stylex.props(s.noteFoot)}>
        <span>{who(note.by)}</span>
        <span {...stylex.props(s.votes)}>
          {Array.from({length: total}, (_, i) => (
            <span key={i} {...stylex.props(s.dot, note.isMine && i === 0 && s.dotMine)} />
          ))}
        </span>
      </span>
    </div>
  );
}

function Ranking({notes, onPick, onClose}: {notes: Note[]; onPick: (note: Note) => void; onClose: () => void}) {
  const ranked = notes.filter(note => totalVotes(note) > 0).sort((a, b) => totalVotes(b) - totalVotes(a));
  return (
    <section aria-label="Votes" {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelHead)}>
        <Heading level={2}>Votes</Heading>
        <IconButton label="Close" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      {ranked.length === 0 && <EmptyState isCompact title="No votes yet" description="Press D, then click a note." />}
      {ranked.map(note => (
        <button key={note.id} type="button" onClick={() => onPick(note)} {...stylex.props(s.rank)}>
          <span {...stylex.props(s.rankPaper, s.fill(\`var(--paper-\${note.paper})\`))} />
          <span>{note.text || 'Empty note'}</span>
          <span {...stylex.props(s.rankCount)}>{totalVotes(note)}</span>
        </button>
      ))}
    </section>
  );
}

function Thread({x, y, onClose}: {x: number; y: number; onClose: () => void}) {
  const [comments, setComments] = useState(THREAD);
  const [text, setText] = useState('');
  const send = () => {
    if (text.trim() === '') return;
    setComments(list => [...list, {by: ME, text: text.trim()}]);
    setText('');
  };
  return (
    <div role="dialog" aria-label="Comments" onKeyDown={event => event.key === 'Escape' && onClose()} {...stylex.props(s.thread, s.at(x, y))}>
      {comments.map(comment => (
        <div key={comment.text} {...stylex.props(s.comment)}>
          <Face id={comment.by} size={24} />
          <span>
            <span {...stylex.props(s.strong)}>{who(comment.by)}</span> {comment.text}
          </span>
        </div>
      ))}
      <div {...stylex.props(s.replyRow)}>
        <TextInput label="Reply" isLabelHidden placeholder="Reply" value={text} onChange={setText} onEnter={send} width="100%" />
        <IconButton label="Send" variant="secondary" isDisabled={text.trim() === ''} icon={<Icon icon={SendHorizontalIcon} size="sm" />} onClick={send} />
      </div>
    </div>
  );
}

// ============= CANVAS =============

type Gesture =
  | {kind: 'pan'; from: Camera; x: number; y: number}
  | {kind: 'pinch'; from: Camera; span: number; x: number; y: number}
  | {kind: 'move'; ids: string[]; before: Board; x: number; y: number; hasMoved: boolean}
  | {kind: 'marquee'; x: number; y: number}
  | {kind: 'draw'}
  | {kind: 'link'; from: string};

const PIN: Point = [838, 156];

function Whiteboard() {
  const toast = useToast();
  const isSmall = useMediaQuery('(max-width: 899px)');
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastTap = useRef({id: '', at: 0});
  const nextId = useRef(1);

  const [board, setBoard] = useState<Board>(START);
  const [past, setPast] = useState<Board[]>([]);
  const [camera, setCamera] = useState<Camera>({x: 0, y: 0, zoom: 1});
  const [size, setSize] = useState({w: 0, h: 0});
  const [tool, setTool] = useState<Tool>('select');
  const [paper, setPaper] = useState<Paper>('yellow');
  const [selected, setSelected] = useState<string[]>([]);
  const [lifted, setLifted] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [stroke, setStroke] = useState<Point[] | null>(null);
  const [loose, setLoose] = useState<{from: string; at: Point} | null>(null);
  const [isRanking, setIsRanking] = useState(false);
  const [isThreadOpen, setIsThreadOpen] = useState(false);

  const votesLeft = VOTES - board.notes.filter(note => note.isMine).length;

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return undefined;
    let hasFramed = false;
    const measure = () => {
      const {width, height} = element.getBoundingClientRect();
      setSize({w: width, h: height});
      if (!hasFramed && width > 0) {
        hasFramed = true;
        setCamera(frame(width < 900 ? FIRST_LOOK : WORLD, width, height));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const zoomAt = useCallback((x: number, y: number, factor: number) => {
    setCamera(cam => {
      const zoom = clamp(cam.zoom * factor, 0.1, 3);
      const ratio = zoom / cam.zoom;
      return {zoom, x: x - (x - cam.x) * ratio, y: y - (y - cam.y) * ratio};
    });
  }, []);

  // React attaches wheel passively, and the page must not scroll or zoom.
  useEffect(() => {
    const element = stage.current;
    if (!element) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) zoomAt(event.clientX - box.left, event.clientY - box.top, Math.exp(-event.deltaY * 0.008));
      else setCamera(cam => ({...cam, x: cam.x - event.deltaX, y: cam.y - event.deltaY}));
    };
    element.addEventListener('wheel', onWheel, {passive: false});
    return () => element.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const change = useCallback(
    (next: Board) => {
      setPast(list => [...list.slice(-40), board]);
      setBoard(next);
    },
    [board],
  );

  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setBoard(last);
    setPast(past.slice(0, -1));
    setSelected([]);
    setEditing(null);
  };

  const flyTo = (box: Box) => {
    const goal = frame(box, size.w, size.h);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCamera(goal);
      return;
    }
    const from = camera;
    let start = 0;
    const step = (now: number) => {
      if (start === 0) start = now;
      const t = clamp((now - start) / 380, 0, 1);
      const eased = 1 - (1 - t) ** 3;
      setCamera({x: from.x + (goal.x - from.x) * eased, y: from.y + (goal.y - from.y) * eased, zoom: from.zoom + (goal.zoom - from.zoom) * eased});
      if (t < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  };

  const toWorld = (event: ReactPointerEvent): Point => {
    const box = stage.current?.getBoundingClientRect();
    return [(event.clientX - (box?.left ?? 0) - camera.x) / camera.zoom, (event.clientY - (box?.top ?? 0) - camera.y) / camera.zoom];
  };

  const noteAt = ([x, y]: Point): Note | undefined => [...board.notes].reverse().find(note => x >= note.x && x <= note.x + NOTE && y >= note.y && y <= note.y + NOTE);

  const patchNotes = (ids: string[], patch: Partial<Note>) => change({...board, notes: board.notes.map(note => (ids.includes(note.id) ? {...note, ...patch} : note))});

  const removeSelected = () => {
    if (selected.length === 0) return;
    change({...board, notes: board.notes.filter(note => !selected.includes(note.id)), links: board.links.filter(link => !selected.includes(link.from) && !selected.includes(link.to))});
    setSelected([]);
  };

  const addNote = (x: number, y: number, text = '', color = paper): string => {
    const id = \`n\${nextId.current++}\`;
    change({...board, notes: [...board.notes, {id, x, y, paper: color, by: ME, text, votes: 0, isMine: false}]});
    setSelected([id]);
    return id;
  };

  const toggleVote = (note: Note) => {
    if (!note.isMine && votesLeft === 0) {
      toast({body: 'All five votes are placed. Take one back first.', uniqueID: 'votes'});
      return;
    }
    patchNotes([note.id], {isMine: !note.isMine});
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('textarea') || target.closest('[data-pin]')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, [event.clientX, event.clientY]);
    setIsThreadOpen(false);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {kind: 'pinch', from: camera, span: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2};
      setLifted([]);
      setMarquee(null);
      setStroke(null);
      return;
    }

    const at = toWorld(event);
    const note = noteAt(at);
    if (editing && note?.id !== editing) setEditing(null);

    if (tool === 'hand' || event.button === 1) {
      gesture.current = {kind: 'pan', from: camera, x: event.clientX, y: event.clientY};
      return;
    }
    if (tool === 'note') {
      event.preventDefault();
      setEditing(addNote(at[0] - NOTE / 2, at[1] - NOTE / 2));
      setTool('select');
      return;
    }
    if (tool === 'pen') {
      gesture.current = {kind: 'draw'};
      setStroke([at]);
      return;
    }
    if (tool === 'arrow') {
      if (!note) return;
      gesture.current = {kind: 'link', from: note.id};
      setLoose({from: note.id, at});
      return;
    }
    if (tool === 'dots') {
      if (note) toggleVote(note);
      return;
    }
    if (note) {
      const isDouble = lastTap.current.id === note.id && event.timeStamp - lastTap.current.at < 360;
      lastTap.current = {id: note.id, at: event.timeStamp};
      if (isDouble) {
        event.preventDefault();
        setSelected([note.id]);
        setEditing(note.id);
        return;
      }
      const ids = event.shiftKey ? [...new Set([...selected, note.id])] : selected.includes(note.id) ? selected : [note.id];
      setSelected(ids);
      gesture.current = {kind: 'move', ids, before: board, x: at[0], y: at[1], hasMoved: false};
      return;
    }
    setSelected([]);
    if (event.pointerType === 'touch') gesture.current = {kind: 'pan', from: camera, x: event.clientX, y: event.clientY};
    else gesture.current = {kind: 'marquee', x: at[0], y: at[1]};
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, [event.clientX, event.clientY]);
    const now = gesture.current;
    if (!now) return;
    const at = toWorld(event);
    if (now.kind === 'pan') {
      setCamera({...now.from, x: now.from.x + event.clientX - now.x, y: now.from.y + event.clientY - now.y});
    } else if (now.kind === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const zoom = clamp((now.from.zoom * Math.hypot(a[0] - b[0], a[1] - b[1])) / now.span, 0.1, 3);
      const ratio = zoom / now.from.zoom;
      setCamera({zoom, x: (a[0] + b[0]) / 2 - (now.x - now.from.x) * ratio, y: (a[1] + b[1]) / 2 - (now.y - now.from.y) * ratio});
    } else if (now.kind === 'move') {
      const dx = at[0] - now.x;
      const dy = at[1] - now.y;
      if (!now.hasMoved && Math.hypot(dx, dy) * camera.zoom < 4) return;
      now.hasMoved = true;
      setLifted(now.ids);
      setBoard({...now.before, notes: now.before.notes.map(note => (now.ids.includes(note.id) ? {...note, x: note.x + dx, y: note.y + dy} : note))});
    } else if (now.kind === 'marquee') {
      const box = {x: Math.min(now.x, at[0]), y: Math.min(now.y, at[1]), w: Math.abs(at[0] - now.x), h: Math.abs(at[1] - now.y)};
      setMarquee(box);
      setSelected(board.notes.filter(note => note.x < box.x + box.w && note.x + NOTE > box.x && note.y < box.y + box.h && note.y + NOTE > box.y).map(note => note.id));
    } else if (now.kind === 'draw') {
      setStroke(points => (points ? [...points, at] : [at]));
    } else if (now.kind === 'link') {
      setLoose({from: now.from, at});
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    const now = gesture.current;
    gesture.current = null;
    setLifted([]);
    setMarquee(null);
    if (!now) return;
    if (now.kind === 'move' && now.hasMoved) setPast(list => [...list.slice(-40), now.before]);
    if (now.kind === 'draw') {
      if (stroke && stroke.length > 1) change({...board, strokes: [...board.strokes, stroke]});
      setStroke(null);
    }
    if (now.kind === 'link') {
      const target = noteAt(toWorld(event));
      const isNew = target && target.id !== now.from && !board.links.some(link => link.from === now.from && link.to === target.id);
      if (isNew) change({...board, links: [...board.links, {id: \`k\${nextId.current++}\`, from: now.from, to: target.id}]});
      setLoose(null);
    }
  };

  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea')) return;
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const picked = TOOLS.find(item => item.key.toLowerCase() === key);
    if (picked) setTool(picked.id);
    if (key === 'escape') {
      setTool('select');
      setSelected([]);
      setIsRanking(false);
      setIsThreadOpen(false);
    }
    if (key === 'delete' || key === 'backspace') removeSelected();
    const nudges: Record<string, Point> = {arrowleft: [-8, 0], arrowright: [8, 0], arrowup: [0, -8], arrowdown: [0, 8]};
    const nudge = nudges[key];
    if (nudge && selected.length > 0) {
      event.preventDefault();
      change({...board, notes: board.notes.map(note => (selected.includes(note.id) ? {...note, x: note.x + nudge[0], y: note.y + nudge[1]} : note))});
    }
  };
  const keyHandler = useRef(onKey);
  useEffect(() => {
    keyHandler.current = onKey;
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keyHandler.current(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const byId = (id: string) => board.notes.find(note => note.id === id);
  const only = selected.length > 0 && lifted.length === 0 && marquee === null && editing === null ? board.notes.filter(note => selected.includes(note.id)) : [];
  const barX = only.length > 0 ? ((Math.min(...only.map(n => n.x)) + Math.max(...only.map(n => n.x)) + NOTE) / 2) * camera.zoom + camera.x : 0;
  const barY = only.length > 0 ? Math.min(...only.map(n => n.y)) * camera.zoom + camera.y - 14 : 0;
  const overSection = lifted.length > 0 ? SECTIONS.find(section => board.notes.some(note => lifted.includes(note.id) && isInside(note, section))) : undefined;
  const looseFrom = loose ? byId(loose.from) : undefined;
  const loosePath = loose && looseFrom ? linkPath(looseFrom, {...looseFrom, x: loose.at[0] - NOTE / 2, y: loose.at[1] - NOTE / 2}) : null;
  const looseEnd = loose ? \`M\${(looseFrom?.x ?? 0) + NOTE / 2} \${(looseFrom?.y ?? 0) + NOTE / 2}L\${loose.at[0]} \${loose.at[1]}\` : '';
  const view = {x: -camera.x / camera.zoom, y: -camera.y / camera.zoom, w: size.w / camera.zoom, h: size.h / camera.zoom};
  const mapLeft = clamp(view.x, -110, WORLD.w + 100);
  const mapTop = clamp(view.y, -90, WORLD.h + 80);
  const mapView = {x: mapLeft, y: mapTop, w: Math.max(10, Math.min(view.x + view.w, WORLD.w + 110) - mapLeft), h: Math.max(10, Math.min(view.y + view.h, WORLD.h + 90) - mapTop)};
  const grid = 28 * camera.zoom * (camera.zoom < 0.45 ? 3 : 1);
  const threadX = clamp(PIN[0] * camera.zoom + camera.x + 44, 16, Math.max(16, size.w - 308));
  const threadY = clamp(PIN[1] * camera.zoom + camera.y - 8, 76, Math.max(76, size.h - 320));

  const moveMap = (event: ReactPointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = Math.max((WORLD.w + 240) / box.width, (WORLD.h + 200) / box.height);
    const x = WORLD.w / 2 + (event.clientX - box.left - box.width / 2) * scale;
    const y = WORLD.h / 2 + (event.clientY - box.top - box.height / 2) * scale;
    setCamera(cam => ({...cam, x: size.w / 2 - x * cam.zoom, y: size.h / 2 - y * cam.zoom}));
  };

  const share = () => {
    void navigator.clipboard?.writeText('scatter.example/beta-feedback').catch(() => undefined);
    toast({body: 'Link copied'});
  };

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <div
        ref={stage}
        role="application"
        aria-label="Whiteboard"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{backgroundSize: \`\${grid}px \${grid}px\`, backgroundPosition: \`\${camera.x}px \${camera.y}px\`}}
        {...stylex.props(s.stage, tool === 'hand' && s.grab, (tool === 'note' || tool === 'pen' || tool === 'arrow') && s.cross)}>
        <div style={{transform: \`translate(\${camera.x}px, \${camera.y}px) scale(\${camera.zoom})\`, visibility: size.w === 0 ? 'hidden' : 'visible'}} {...stylex.props(s.world)}>
          <h1 {...stylex.props(s.headline, isSmall && s.headlineSmall)}>What 214 people told us</h1>
          {SECTIONS.map(section => {
            const count = board.notes.filter(note => isInside(note, section)).length;
            return (
              <section key={section.id} aria-label={section.title} {...stylex.props(s.section, s.fill(section.tint), s.box(section.x, section.y, section.w, section.h), overSection?.id === section.id && s.sectionOver)}>
                <div {...stylex.props(s.sectionHead)}>
                  {section.title} <span {...stylex.props(s.sectionCount)}>{count}</span>
                </div>
              </section>
            );
          })}
          <svg aria-hidden="true" {...stylex.props(s.ink)}>
            <Sketches hasUnderline={!isSmall} />
            <g fill="none" stroke="var(--marker)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              {board.links.map(link => {
                const from = byId(link.from);
                const to = byId(link.to);
                if (!from || !to) return null;
                const path = linkPath(from, to);
                return <path key={link.id} d={path.line + path.head} />;
              })}
            </g>
            <g fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              {board.strokes.map((points, i) => (
                <path key={i} d={strokePath(points)} />
              ))}
              {stroke && <path d={strokePath(stroke)} />}
            </g>
          </svg>
          {board.notes.map(note => (
            <NoteCard
              key={note.id}
              note={note}
              isSelected={selected.includes(note.id)}
              isLifted={lifted.includes(note.id)}
              isEditing={editing === note.id}
              onEdit={() => setEditing(note.id)}
              onSelect={() => setSelected([note.id])}
              onText={text => setBoard(current => ({...current, notes: current.notes.map(item => (item.id === note.id ? {...item, text} : item))}))}
              onDone={() => setEditing(current => (current === note.id ? null : current))}
            />
          ))}
          {loosePath && (
            <svg aria-hidden="true" {...stylex.props(s.ink)}>
              <path d={looseEnd} fill="none" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="2 9" />
            </svg>
          )}
          <button type="button" data-pin aria-label="Two comments from Grace and Tom" aria-expanded={isThreadOpen} onClick={() => setIsThreadOpen(!isThreadOpen)} {...stylex.props(s.pin, s.place(PIN[0], PIN[1]))}>
            <Face id="grace" size={32} />
          </button>
          {CURSORS.map(cursor => (
            <span key={cursor.by} aria-hidden="true" {...stylex.props(s.cursor, s.place(cursor.x, cursor.y))}>
              <span {...stylex.props(s.cursorDrift)}>
                <svg viewBox="0 0 26 26" {...stylex.props(s.cursorArt)}>
                  <path d="M4 3L22 11L14 13.6L10.6 21.6Z" fill={cursor.ink} stroke="var(--board)" strokeWidth="2" strokeLinejoin="round" />
                </svg>
                <span {...stylex.props(s.cursorName, s.fill(cursor.ink))}>{PEOPLE[cursor.by].first}</span>
              </span>
            </span>
          ))}
          {marquee && <span {...stylex.props(s.marquee, s.box(marquee.x, marquee.y, marquee.w, marquee.h))} />}
        </div>
      </div>

      <header {...stylex.props(s.island, s.topStart)}>
        <ScatterMark />
        <span {...stylex.props(s.name)}>Beta feedback</span>
      </header>
      <div {...stylex.props(s.island, s.topEnd)}>
        {!isSmall && (
          <AvatarGroup size={28 as AvatarSize} aria-label="On the board now">
            {(['marcus', 'sofia', 'jonah', 'grace'] as PersonId[]).map(id => (
              <Face key={id} id={id} size={32} />
            ))}
          </AvatarGroup>
        )}
        <Button label="Votes" variant={isRanking ? 'secondary' : 'ghost'} onClick={() => setIsRanking(!isRanking)} />
        {isSmall ? <IconButton label="Share" variant="primary" icon={<Icon icon={Share2Icon} size="sm" color="inherit" />} onClick={share} /> : <Button label="Share" variant="primary" onClick={share} />}
      </div>

      {only.length > 0 && tool === 'select' && (
        <div role="toolbar" aria-label="Selected notes" {...stylex.props(s.noteBar, s.at(clamp(barX, 150, Math.max(150, size.w - 150)), Math.max(124, barY)))}>
          {PAPERS.map(color => (
            <button key={color} type="button" aria-label={\`Make \${color}\`} aria-pressed={only.every(note => note.paper === color)} onClick={() => patchNotes(selected, {paper: color})} {...stylex.props(s.swatch, s.fill(\`var(--paper-\${color})\`), only.every(note => note.paper === color) && s.swatchOn)} />
          ))}
          {only.length === 1 && <IconButton label="Duplicate" variant="ghost" size="sm" icon={<Icon icon={CopyIcon} size="sm" />} onClick={() => addNote(only[0].x + 28, only[0].y + 28, only[0].text, only[0].paper)} />}
          <IconButton label="Delete" variant="ghost" size="sm" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={removeSelected} />
        </div>
      )}

      {isRanking && (
        <Ranking
          notes={board.notes}
          onClose={() => setIsRanking(false)}
          onPick={note => {
            setSelected([note.id]);
            setTool('select');
            if (isSmall) setIsRanking(false);
            flyTo({x: note.x - 260, y: note.y - 160, w: NOTE + 520, h: NOTE + 320});
          }}
        />
      )}
      {isThreadOpen && <Thread x={threadX} y={threadY} onClose={() => setIsThreadOpen(false)} />}

      {tool === 'dots' && (
        <div role="status" {...stylex.props(s.hint)}>
          <span aria-hidden="true" {...stylex.props(s.ballot)}>
            {Array.from({length: VOTES}, (_, i) => (
              <span key={i} {...stylex.props(s.ballotDot, i < votesLeft && s.ballotFull)} />
            ))}
          </span>
          {votesLeft === 0 ? 'No votes left' : \`\${votesLeft} \${votesLeft === 1 ? 'vote' : 'votes'} left\`}
        </div>
      )}
      {HINTS[tool] && (
        <div {...stylex.props(s.hint)}>
          {tool === 'note' &&
            PAPERS.map(color => (
              <button key={color} type="button" aria-label={\`Use \${color}\`} aria-pressed={paper === color} onClick={() => setPaper(color)} {...stylex.props(s.swatch, s.fill(\`var(--paper-\${color})\`), paper === color && s.swatchOn)} />
            ))}
          <span role="status">{HINTS[tool]}</span>
        </div>
      )}

      <div role="toolbar" aria-label="Tools" {...stylex.props(s.tray)}>
        {TOOLS.map(item => (
          <Tooltip key={item.id} content={\`\${item.label}, \${item.key}\`}>
            <button type="button" aria-label={item.label} aria-pressed={tool === item.id} onClick={() => setTool(item.id)} {...stylex.props(s.tool, tool === item.id && s.toolOn)}>
              <ToolArt tool={item.id} paper={paper} />
            </button>
          </Tooltip>
        ))}
        <span aria-hidden="true" {...stylex.props(s.rule)} />
        <span style={{alignSelf: 'center'}}>
          <IconButton label="Undo" tooltip="Undo" variant="ghost" isDisabled={past.length === 0} icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />
        </span>
      </div>

      <div {...stylex.props(s.map)}>
        <svg
          viewBox={\`-120 -100 \${WORLD.w + 240} \${WORLD.h + 200}\`}
          role="img"
          aria-label="Map of the board. Click to move."
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            moveMap(event);
          }}
          onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && moveMap(event)}
          {...stylex.props(s.mapArt)}>
          {SECTIONS.map(section => (
            <rect key={section.id} x={section.x} y={section.y} width={section.w} height={section.h} rx="24" fill={section.tint} />
          ))}
          {board.notes.map(note => (
            <rect key={note.id} x={note.x} y={note.y} width={NOTE} height={NOTE} rx="10" fill={\`var(--paper-\${note.paper})\`} />
          ))}
          <rect x={mapView.x} y={mapView.y} width={mapView.w} height={mapView.h} rx="90" fill="none" stroke="var(--ink)" strokeWidth="16" />
        </svg>
      </div>
      <div {...stylex.props(s.island, s.bottomEnd)}>
        <IconButton label="Zoom out" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomAt(size.w / 2, size.h / 2, 0.8)} />
        <button type="button" aria-label="Zoom to 100%" onClick={() => zoomAt(size.w / 2, size.h / 2, 1 / camera.zoom)} {...stylex.props(s.zoom)}>
          {Math.round(camera.zoom * 100)}%
        </button>
        <IconButton label="Zoom in" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomAt(size.w / 2, size.h / 2, 1.25)} />
        <IconButton label="See everything" tooltip="See everything" variant="ghost" icon={<Icon icon={MaximizeIcon} size="sm" />} onClick={() => flyTo(WORLD)} />
      </div>
    </div>
  );
}

export default function BrainstormWhiteboard() {
  return (
    <ToastViewport position="bottomStart" inset={{bottom: 148}}>
      <Whiteboard />
    </ToastViewport>
  );
}
`;export{e as default};