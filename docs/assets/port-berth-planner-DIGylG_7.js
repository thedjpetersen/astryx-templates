var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Port Berth Planner: three days of ships along one container quay.
 *
 * Frame: LayoutHeader (mark, quay, publish) | LayoutContent: a berth diagram,
 * meters of quay across and hours down, with the tide drawn beside the clock and
 * cranes in use on the far side | LayoutPanel end 348: the chosen ship.
 *
 * Ships drag to a new place or time, or move with arrow keys. Time alongside is
 * worked out from moves and cranes. Each move rechecks overlap, water depth at
 * low tide, tide windows for sailing, and cranes, then updates every region.
 *
 * Responsive contract:
 * - >=1100px: diagram and ship side by side.
 * - <1100px: the ship moves under the diagram.
 * - <640px: the crane strip drops and the tide strip narrows; blocks show the
 *   ship's short name.
 *
 * Container policy: one full-bleed diagram; only ships are boxes.
 *
 * Color policy: tokens plus harbor navy for the chosen ship. Water uses one
 * blue. A problem is a red edge, a glyph on the ship, and a sentence.
 *
 * Fixture policy: fixed ships and a computed tide curve; no clock.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {CheckIcon, MinusIcon, PlusIcon, Undo2Icon} from 'lucide-react';

// ============= QUAY =============

const QUAY = 1200;
const HOURS = 72;
const CRANES = 9;
const CHANNEL = 12.2;
/** Meters kept free between two ships. */
const GAP = 15;

interface Berth {
  name: string;
  from: number;
  to: number;
  /** Water at the lowest tide, meters. */
  depth: number;
}

const BERTHS: Berth[] = [
  {name: 'Berth 1', from: 0, to: 340, depth: 15.5},
  {name: 'Berth 2', from: 340, to: 680, depth: 15.5},
  {name: 'Berth 3', from: 680, to: 950, depth: 13.5},
  {name: 'Berth 4', from: 950, to: 1200, depth: 11},
];

interface Ship {
  id: string;
  name: string;
  from: string;
  length: number;
  draft: number;
  moves: number;
  cranes: number;
  /** Hours after Thursday 6 AM that it reaches the pilot. */
  eta: number;
  /** Where its stern sits on the quay, or null while at anchor. */
  at: number | null;
  start: number;
}

const SHIPS: Ship[] = [
  {id: 'corsten', name: 'Corsten Reach', from: 'Singapore', length: 325, draft: 14.2, moves: 2180, cranes: 4, eta: 3, at: 5, start: 5},
  {id: 'baltic', name: 'Baltic Merit', from: 'Gdańsk', length: 260, draft: 11.8, moves: 1120, cranes: 2, eta: 6, at: 370, start: 8},
  {id: 'arna', name: 'Arna Trader', from: 'Bergen', length: 150, draft: 8.6, moves: 420, cranes: 1, eta: 1, at: 970, start: 2},
  {id: 'kestrel', name: 'Kestrel Bay', from: 'Lisbon', length: 230, draft: 11, moves: 940, cranes: 2, eta: 10, at: 690, start: 12},
  {id: 'tern', name: 'Tern Harbour', from: 'Tangier', length: 280, draft: 12.6, moves: 1400, cranes: 3, eta: 24, at: 380, start: 28},
  {id: 'sable', name: 'Sable Wind', from: 'Reykjavík', length: 190, draft: 9.8, moves: 610, cranes: 1, eta: 20, at: 970, start: 22},
  {id: 'voyager', name: 'Meridian Voyager', from: 'Colombo', length: 300, draft: 13.4, moves: 1680, cranes: 3, eta: 40, at: 20, start: 41},
  {id: 'norrvik', name: 'Norrvik Express', from: 'Shanghai', length: 318, draft: 14, moves: 1900, cranes: 5, eta: 50, at: 520, start: 52},
  {id: 'fen', name: 'Low Fen', from: 'Hull', length: 130, draft: 7.2, moves: 300, cranes: 1, eta: 48, at: 1020, start: 50},
  {id: 'orrin', name: 'Orrin Star', from: 'Valencia', length: 245, draft: 12.1, moves: 1050, cranes: 2, eta: 26, at: null, start: 26},
  {id: 'halden', name: 'Halden Spirit', from: 'Gothenburg', length: 170, draft: 9.1, moves: 480, cranes: 1, eta: 34, at: null, start: 34},
];

function tideAt(hour: number): number {
  return 2.4 + 1.9 * Math.cos((2 * Math.PI * (hour - 4)) / 12.42);
}

const LOW_TIDE = 0.5;

/** Hours alongside: 28 lifts an hour for each crane, plus 2 hours to tie up and let go. */
function stay(ship: Ship): number {
  return Math.ceil(ship.moves / (28 * ship.cranes)) + 2;
}

function depthUnder(ship: Ship): number {
  if (ship.at === null) return CHANNEL;
  const [bow, stern] = [ship.at + ship.length, ship.at];
  return Math.min(...BERTHS.filter(berth => berth.from < bow && berth.to > stern).map(berth => berth.depth));
}

function canSail(ship: Ship, hour: number): boolean {
  return CHANNEL + tideAt(hour) >= ship.draft + 1;
}

/** Stretches of the plan when the channel is too shallow for a ship. */
function shallowSpells(ship: Ship): [number, number][] {
  const found: [number, number][] = [];
  let open: number | null = null;
  for (let hour = 0; hour <= HOURS; hour += 0.25) {
    if (!canSail(ship, hour)) open ??= hour;
    else if (open !== null) {
      found.push([open, hour]);
      open = null;
    }
  }
  if (open !== null) found.push([open, HOURS]);
  return found;
}

function cranesAt(ships: Ship[], hour: number): number {
  return ships.reduce((sum, ship) => (ship.at !== null && hour >= ship.start && hour < ship.start + stay(ship) ? sum + ship.cranes : sum), 0);
}

function clashes(a: Ship, b: Ship): boolean {
  if (a.at === null || b.at === null || a.id === b.id) return false;
  const isBeside = a.at < b.at + b.length + GAP && b.at < a.at + a.length + GAP;
  const isDuring = a.start < b.start + stay(b) && b.start < a.start + stay(a);
  return isBeside && isDuring;
}

function problemsOf(ship: Ship, ships: Ship[]): string[] {
  if (ship.at === null) return [];
  const found: string[] = [];
  const end = ship.start + stay(ship);
  for (const other of ships) {
    if (!clashes(ship, other)) continue;
    const later = Math.min(end, other.start + stay(other));
    const sooner = Math.max(ship.start, other.start);
    found.push(\`Shares the quay with \${other.name} from \${when(sooner)} to \${when(later)}.\`);
  }
  const spare = depthUnder(ship) + LOW_TIDE - ship.draft;
  if (spare < 0.3) found.push(\`Would touch bottom at low tide. It needs \${(0.3 - spare).toFixed(1)} m more water.\`);
  if (ship.start < ship.eta) found.push(\`Isn’t here yet. It reaches the pilot \${when(ship.eta)}.\`);
  if (!canSail(ship, ship.start)) found.push(\`Tide is too low to come in \${when(ship.start)}.\`);
  if (end <= HOURS && !canSail(ship, end)) found.push(\`Tide is too low to leave \${when(end)}.\`);
  for (let hour = ship.start; hour < Math.min(end, HOURS); hour += 0.5) {
    const total = cranesAt(ships, hour);
    if (total > CRANES) {
      found.push(\`The quay would need \${total} cranes \${when(hour)}. It has \${CRANES}.\`);
      break;
    }
  }
  return found;
}

/** The nearest clear place and time, counting an hour of delay as 40 m of quay. */
function clearSlot(ship: Ship, ships: Ship[]): Ship | null {
  const others = ships.filter(one => one.id !== ship.id);
  let best: {ship: Ship; cost: number} | null = null;
  for (let start = Math.ceil(ship.eta * 2) / 2; start < HOURS - 4; start += 0.5) {
    for (let at = 0; at + ship.length <= QUAY; at += 5) {
      const cost = Math.abs(start - ship.start) * 40 + (ship.at === null ? 0 : Math.abs(at - ship.at));
      if (best && cost >= best.cost) continue;
      const moved = {...ship, at, start};
      if (problemsOf(moved, [...others, moved]).length === 0) best = {ship: moved, cost};
    }
  }
  return best?.ship ?? null;
}

// ============= WORDS =============

const DAYS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon'];

/** Hour zero is Thursday 6 AM. */
function clock(hour: number): string {
  const total = Math.round((hour + 6) * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return \`\${h % 12 === 0 ? 12 : h % 12}\${m ? \`:\${String(m).padStart(2, '0')}\` : ''} \${h < 12 ? 'AM' : 'PM'}\`;
}

function when(hour: number): string {
  return \`\${DAYS[Math.floor((hour + 6) / 24)]} \${clock(hour)}\`;
}

function berthsOf(ship: Ship): string {
  if (ship.at === null) return 'At anchor';
  const names = BERTHS.filter(berth => berth.from < ship.at! + ship.length && berth.to > ship.at!).map(berth => berth.name.slice(6));
  return names.length === 1 ? \`Berth \${names[0]}\` : \`Berths \${names.join(' and ')}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#143A66, #9CC6F5)',
  '--color-text-accent': 'light-dark(#143A66, #9CC6F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1F38)',
  '--color-accent-muted': 'light-dark(#E7EEF6, #1A2C41)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1317)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F1317)',
  '--color-text-secondary': 'light-dark(#55606D, #A2ADBA)',
  '--port-water': 'light-dark(#EEF5F9, #0C151C)',
  '--port-tide': 'light-dark(#B5D9EA, #1F4A60)',
  '--port-tide-line': 'light-dark(#3D8DB0, #63B4D6)',
  '--port-grid': 'light-dark(#D6E3EB, #1D2932)',
  '--port-quay': 'light-dark(#DDE1E5, #2A3138)',
  '--port-ship': 'light-dark(#FFFFFF, #1B242D)',
  '--port-hull': 'light-dark(#8FA3B8, #5C7189)',
  '--port-box': 'light-dark(#D98C4A, #C27E42)',
  '--port-bad': 'light-dark(#B8261C, #FF9A8F)',
  '--port-bad-wash': 'light-dark(#FFF3F1, #351C1C)',
  '--port-shallow': 'light-dark(rgba(20, 58, 102, 0.16), rgba(156, 198, 245, 0.16))',
} as CSSProperties;

const NO_END = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  fixed: {flexShrink: 0},

  // ---- anchorage ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  anchor: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12, minHeight: 40},
  anchorTitle: {fontSize: 15, lineHeight: '20px', marginInlineEnd: 4},
  waiting: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  waitingOn: {borderStyle: 'solid', borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  waitingNote: {fontWeight: 400, color: 'var(--color-text-secondary)'},

  // ---- diagram ----
  diagram: {position: 'relative', flexGrow: 1, minHeight: {default: 640, [PHONE]: 560}, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  ship: {
    position: 'absolute',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--port-hull)',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: 'var(--port-ship)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: {default: 'grab', ':active': 'grabbing'},
    touchAction: 'none',
    boxShadow: {default: 'var(--shadow-low)', ':hover': 'var(--shadow-med)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  shipAt: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  shipBad: {borderColor: 'var(--port-bad)', backgroundColor: 'var(--port-bad-wash)'},
  shipOn: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 1.5px var(--color-accent), var(--shadow-med)', zIndex: 2},
  hull: {display: 'block', position: 'absolute', insetInlineStart: 0, insetBlockStart: 0},
  shipWords: {position: 'absolute', insetInline: {default: 10, [PHONE]: 3}, insetBlockStart: {default: 32, [PHONE]: 24}},
  shipName: {display: 'flex', alignItems: 'center', gap: 5, fontSize: {default: 14, [PHONE]: 12}, lineHeight: {default: '19px', [PHONE]: '16px'}, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden'},
  shipNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},

  // ---- ship panel ----
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20, borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sideInner: {maxWidth: {default: 'none', [NO_END]: 520}},
  name: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  problems: {margin: 0, marginBlockStart: 14, padding: 0, listStyle: 'none', display: 'grid', gap: 8},
  problem: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 8, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  clear: {color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 14},
  art: {marginBlockStart: 22, height: 132},
  rows: {margin: 0, marginBlockStart: 14},
  fact: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 44, fontSize: 14, lineHeight: '20px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  factValue: {margin: 0, fontWeight: 600, whiteSpace: 'nowrap'},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  stepValue: {minWidth: 76, textAlign: 'center', fontWeight: 600},
  hint: {margin: 0, marginBlockStart: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8 22V8.500M8 8.500 20.500 7M8 8.500h13M13 8.500v13M18.500 8.500v5" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="16.200" y="13.500" width="4.600" height="3.600" fill="var(--color-on-accent)" />
      <path d="M5.500 22h17" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  );
}

function AlertGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Problem" style={{flexShrink: 0}}>
      <path d="M7 1.200 13.300 12.300H.700z" fill="var(--port-bad)" stroke="var(--port-bad)" strokeWidth="1" strokeLinejoin="round" />
      <path d="M7 5.200v3.300M7 10.300v.200" stroke="var(--port-ship)" strokeWidth="1.500" strokeLinecap="round" />
    </svg>
  );
}

/** The ship from above, bow to the right, with one stack for every crane bay. */
function Hull({width, ship, isOn}: {width: number; ship: Ship; isOn: boolean}) {
  const height = 26;
  const bays = Math.max(0, Math.floor((width - 42) / 13));
  return (
    <svg width={width} height={height} {...stylex.props(s.hull)} aria-hidden="true">
      <path d={\`M4 5h\${width - 26}Q\${width - 10} 5 \${width - 5} 13Q\${width - 10} 21 \${width - 22} 21H4Z\`} fill={isOn ? 'var(--color-accent)' : 'var(--port-hull)'} />
      {Array.from({length: bays}, (_, i) => (
        <rect key={i} x={18 + i * 13} y="8" width="10" height="10" rx="1" fill={(i * 7 + ship.length) % 3 === 0 ? 'var(--port-ship)' : 'var(--port-box)'} opacity={(i * 7 + ship.length) % 3 === 0 ? 0.75 : 0.95} />
      ))}
      <rect x="8" y="8" width="6" height="10" rx="1" fill="var(--port-ship)" />
    </svg>
  );
}

function useSize(): [(element: HTMLElement | null) => void, number, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize([Math.floor(box.width), Math.floor(box.height)]);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size[0], size[1]];
}

interface DiagramProps {
  ships: Ship[];
  problems: Map<string, string[]>;
  selected: Ship;
  onSelect: (id: string) => void;
  onMove: (id: string, at: number, start: number, isFirst: boolean) => void;
}

function Diagram({ships, problems, selected, onSelect, onMove}: DiagramProps) {
  const [attach, width, height] = useSize();
  const drag = useRef<{id: string; x: number; y: number; at: number; start: number; hasMoved: boolean} | null>(null);
  const isTight = width < 620;
  const left = isTight ? 50 : 62;
  const tideWidth = isTight ? 30 : 88;
  const craneWidth = isTight ? 0 : 84;
  const quayLeft = left + tideWidth;
  const quayWidth = width - quayLeft - (isTight ? 10 : craneWidth + 20);
  const top = 58;
  const bottom = height - 14;
  const x = (meter: number) => quayLeft + (meter / QUAY) * quayWidth;
  const y = (hour: number) => top + (hour / HOURS) * (bottom - top);
  const tideX = (hour: number) => left + 4 + ((tideAt(hour) - 0.5) / 3.8) * (tideWidth - 10);
  const curve = Array.from({length: HOURS * 2 + 1}, (_, i) => \`L\${tideX(i / 2).toFixed(1)} \${y(i / 2).toFixed(1)}\`).join('');
  const spells = shallowSpells(selected);
  const craneLeft = width - craneWidth - 6;
  const craneX = (count: number) => craneLeft + (count / 12) * craneWidth;
  const ticks = Array.from({length: HOURS / 6 + 1}, (_, i) => i * 6);

  const start = (event: PointerEvent<HTMLButtonElement>, ship: Ship) => {
    onSelect(ship.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {id: ship.id, x: event.clientX, y: event.clientY, at: ship.at!, start: ship.start, hasMoved: false};
  };
  const move = (event: PointerEvent<HTMLButtonElement>, ship: Ship) => {
    const from = drag.current;
    if (!from || from.id !== ship.id) return;
    const at = Math.round((from.at + ((event.clientX - from.x) / quayWidth) * QUAY) / 5) * 5;
    const hour = Math.round((from.start + ((event.clientY - from.y) / (bottom - top)) * HOURS) * 2) / 2;
    if (at === ship.at && hour === ship.start) return;
    onMove(ship.id, at, hour, !from.hasMoved);
    from.hasMoved = true;
  };
  const nudge = (event: KeyboardEvent<HTMLButtonElement>, ship: Ship) => {
    const step = {ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5]}[event.key];
    if (!step) return;
    event.preventDefault();
    onMove(ship.id, ship.at! + step[0], ship.start + step[1], true);
  };

  return (
    <div ref={attach} {...stylex.props(s.diagram)} role="group" aria-label="Berth diagram, meters of quay across and hours down">
      {width > 0 && (
        <>
          <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
            <defs>
              <pattern id="port-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <path d="M0 0V7" stroke="var(--port-shallow)" strokeWidth="5" />
              </pattern>
            </defs>
            <rect x={quayLeft} y={top} width={quayWidth} height={bottom - top} fill="var(--port-water)" />
            {BERTHS.map((berth, i) => (
              <g key={berth.name}>
                <rect x={x(berth.from) + (i ? 1 : 0)} y="14" width={x(berth.to) - x(berth.from) - (i ? 1 : 0)} height="38" fill="var(--port-quay)" />
                <text x={(x(berth.from) + x(berth.to)) / 2} y="30" fontSize={isTight ? 12 : 13} fontWeight="600" textAnchor="middle" fill="var(--color-text-primary)">
                  {berth.name}
                </text>
                <text x={(x(berth.from) + x(berth.to)) / 2} y="45" fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
                  {isTight ? \`\${berth.depth} m\` : \`\${berth.depth} m deep\`}
                </text>
                {i > 0 && <path d={\`M\${x(berth.from)} \${top}V\${bottom}\`} stroke="var(--port-grid)" strokeWidth="1.500" />}
              </g>
            ))}
            <rect x={quayLeft} y="52" width={quayWidth} height="4" fill="var(--port-hull)" />

            {ticks.map(hour => {
              const isDay = (hour + 6) % 24 === 0;
              return (
                <g key={hour}>
                  <path d={\`M\${left} \${y(hour)}H\${isTight ? quayLeft + quayWidth : craneLeft + craneWidth}\`} stroke={isDay ? 'var(--color-border-emphasized)' : 'var(--port-grid)'} />
                  {hour < HOURS && (
                    <text x={left - 8} y={y(hour) + (hour === 0 ? 11 : 4)} fontSize="12" textAnchor="end" fontWeight={isDay || hour === 0 ? 700 : 400} fill={isDay || hour === 0 ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
                      {isDay || hour === 0 ? DAYS[Math.floor((hour + 6) / 24)] : clock(hour)}
                    </text>
                  )}
                </g>
              );
            })}

            <path d={\`M\${left} \${y(0)}\${curve}L\${left} \${y(HOURS)}Z\`} fill="var(--port-tide)" />
            <path d={\`M\${curve.slice(1)}\`} fill="none" stroke="var(--port-tide-line)" strokeWidth="1.500" />
            {!isTight && (
              <text x={left} y="45" fontSize="12" fill="var(--color-text-secondary)">
                Tide
              </text>
            )}

            {spells.map(([from, to]) => (
              <g key={from}>
                <rect x={left} y={y(from)} width={quayLeft + quayWidth - left} height={y(to) - y(from)} fill="url(#port-hatch)" />
              </g>
            ))}

            {!isTight && (
              <>
                <text x={craneLeft} y="45" fontSize="12" fill="var(--color-text-secondary)">
                  Cranes, {CRANES} max
                </text>
                {Array.from({length: HOURS}, (_, hour) => {
                  const count = cranesAt(ships, hour + 0.25);
                  return count > 0 ? <rect key={hour} x={craneLeft} y={y(hour) + 0.5} width={craneX(count) - craneLeft} height={y(1) - y(0) - 1} fill={count > CRANES ? 'var(--port-bad)' : 'var(--port-hull)'} /> : null;
                })}
                <path d={\`M\${craneX(CRANES)} \${top}V\${bottom}\`} stroke="var(--color-text-primary)" strokeDasharray="3 3" />
              </>
            )}
          </svg>

          {ships.map(ship => {
            if (ship.at === null) return null;
            const isOn = ship.id === selected.id;
            const isBad = (problems.get(ship.id) ?? []).length > 0;
            const wide = x(ship.at + ship.length) - x(ship.at);
            const until = Math.min(HOURS, ship.start + stay(ship));
            const tall = y(until) - y(ship.start);
            const words = ship.name.split(' ');
            const label = isTight ? (words[0].length > 3 ? words[0] : words[1]) : ship.name;
            return (
              <button
                key={ship.id}
                type="button"
                aria-pressed={isOn}
                aria-label={\`\${ship.name}, \${berthsOf(ship)}, \${when(ship.start)} to \${when(ship.start + stay(ship))}\${isBad ? ', has a problem' : ''}. Arrow keys move it.\`}
                onPointerDown={event => start(event, ship)}
                onPointerMove={event => move(event, ship)}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                onFocus={() => onSelect(ship.id)}
                onKeyDown={event => nudge(event, ship)}
                {...stylex.props(s.ship, s.shipAt(x(ship.at), y(ship.start), wide, tall), isBad && s.shipBad, isOn && s.shipOn)}
              >
                <Hull width={wide} ship={ship} isOn={isOn} />
                <span {...stylex.props(s.shipWords)}>
                  <span {...stylex.props(s.shipName)}>
                    {isBad && <AlertGlyph />}
                    {label}
                  </span>
                  {!isTight && tall > 76 && (
                    <span {...stylex.props(s.shipNote)}>
                      {wide > 112 ? \`\${ship.cranes} \${ship.cranes === 1 ? 'crane' : 'cranes'}, \${stay(ship)} h\` : \`\${stay(ship)} hours\`}
                    </span>
                  )}
                  {!isTight && tall > 96 && <span {...stylex.props(s.shipNote)}>{wide > 150 ? \`Leaves \${when(ship.start + stay(ship))}\` : wide > 112 ? \`Leaves \${clock(ship.start + stay(ship))}\` : \`To \${clock(ship.start + stay(ship))}\`}</span>}
                </span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}

/** The ship at its berth from the side, at low and high tide. */
function Keel({ship}: {ship: Ship}) {
  const [attach, width] = useSize();
  const depth = depthUnder(ship);
  const height = 132;
  const scale = 4.1;
  const bed = height - 16;
  const low = bed - (depth + LOW_TIDE) * scale;
  const high = bed - (depth + 4.3) * scale;
  const keel = low + ship.draft * scale;
  const spare = depth + LOW_TIDE - ship.draft;
  const long = Math.min(width - 104, (ship.length / 335) * (width - 104));
  const isBad = spare < 0.3 && ship.at !== null;
  const bays = Math.floor((long - 58) / 15);
  return (
    <div ref={attach} {...stylex.props(s.art)}>
      {width > 0 && (
        <svg width={width} height={height} style={{display: 'block', fontFamily: 'inherit'}} role="img" aria-label={\`\${spare.toFixed(1)} meters under the keel at low tide\`}>
          <rect x="0" y={high} width={width} height={low - high} fill="var(--port-water)" />
          <rect x="0" y={low} width={width} height={bed - low} fill="var(--port-tide)" opacity="0.55" />
          <path d={\`M0 \${high}H\${width}\`} stroke="var(--port-tide-line)" strokeDasharray="4 4" />
          {Array.from({length: Math.max(0, bays)}, (_, i) => (
            <g key={i}>
              {Array.from({length: 2 + ((i * 5 + ship.length) % 3)}, (_, j) => (
                <rect key={j} x={38 + i * 15} y={low - 11 - j * 6.500 - 6} width="13.500" height="5.500" fill={(i + j * 2) % 3 ? 'var(--port-box)' : 'var(--port-hull)'} />
              ))}
            </g>
          ))}
          <path d={\`M18 \${low - 11}V\${low - 38}h12V\${low - 11}z\`} fill="var(--port-hull)" />
          <path d={\`M10 \${low - 11}H\${10 + long}L\${long - 4} \${keel}H18Z\`} fill={isBad ? 'var(--port-bad)' : 'var(--color-accent)'} />
          <path d={\`M0 \${low}H\${width}\`} stroke="var(--port-tide-line)" strokeWidth="1.500" />
          <rect x="0" y={bed} width={width} height="16" fill="var(--port-quay)" />
          <g fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
            <text x={width - 6} y={high - 5}>
              High tide
            </text>
            <text x={width - 6} y={low + 14}>
              Low tide
            </text>
            <text x={width - 6} y={bed + 12}>
              Seabed
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}

interface ShipPanelProps {
  ship: Ship;
  problems: string[];
  hasSlot: boolean;
  onChange: (patch: Partial<Ship>) => void;
  onClear: () => void;
}

function ShipPanel({ship, problems, hasSlot, onChange, onClear}: ShipPanelProps) {
  const isWaiting = ship.at === null;
  const spare = depthUnder(ship) + LOW_TIDE - ship.draft;
  return (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideInner)}>
        <Heading level={2} xstyle={s.name}>
          {ship.name}
        </Heading>
        <span {...stylex.props(s.note)}>
          From {ship.from}, {ship.length} m long
        </span>
        <ul {...stylex.props(s.problems)} aria-live="polite">
          {isWaiting && (
            <li {...stylex.props(s.problem, s.clear)}>
              <Icon icon={AnchorGlyph} size="sm" />
              Has no berth yet. It reaches the pilot {when(ship.eta)}.
            </li>
          )}
          {!isWaiting && problems.length === 0 && (
            <li {...stylex.props(s.problem, s.clear)}>
              <Icon icon={CheckIcon} size="sm" />
              Clear of other ships, with enough water and cranes.
            </li>
          )}
          {problems.map(problem => (
            <li key={problem} {...stylex.props(s.problem)}>
              <span style={{paddingBlockStart: 3}}>
                <AlertGlyph />
              </span>
              {problem}
            </li>
          ))}
        </ul>
        {(isWaiting || problems.length > 0) && (
          <div {...stylex.props(s.actions)}>
            <Button label={isWaiting ? 'Find it a berth' : 'Move to a clear slot'} variant="primary" isDisabled={!hasSlot} tooltip={hasSlot ? undefined : 'No clear slot in these three days'} onClick={onClear} />
          </div>
        )}
        {!isWaiting && (
          <>
            <Keel ship={ship} />
            <p {...stylex.props(s.hint)}>{spare < 0 ? \`\${Math.abs(spare).toFixed(1)} m too deep for this berth at low tide.\` : \`\${spare.toFixed(1)} m of water under the keel at low tide.\`}</p>
          </>
        )}
        <dl {...stylex.props(s.rows)}>
          <div {...stylex.props(s.fact)}>
            <dt>Cranes</dt>
            <dd {...stylex.props(s.factValue, s.stepper)}>
              <IconButton label="One crane fewer" variant="ghost" size="sm" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={ship.cranes <= 1} onClick={() => onChange({cranes: ship.cranes - 1})} />
              <span {...stylex.props(s.stepValue)}>{ship.cranes}</span>
              <IconButton label="One crane more" variant="ghost" size="sm" icon={<Icon icon={PlusIcon} size="sm" />} isDisabled={ship.cranes >= Math.floor(ship.length / 60)} onClick={() => onChange({cranes: ship.cranes + 1})} />
            </dd>
          </div>
          <div {...stylex.props(s.fact)}>
            <dt>Comes in</dt>
            <dd {...stylex.props(s.factValue, s.stepper)}>
              <IconButton label="30 minutes earlier" variant="ghost" size="sm" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={isWaiting || ship.start <= 0} onClick={() => onChange({start: ship.start - 0.5})} />
              <span {...stylex.props(s.stepValue)}>{isWaiting ? 'Not set' : when(ship.start)}</span>
              <IconButton label="30 minutes later" variant="ghost" size="sm" icon={<Icon icon={PlusIcon} size="sm" />} isDisabled={isWaiting || ship.start >= HOURS - 4} onClick={() => onChange({start: ship.start + 0.5})} />
            </dd>
          </div>
          {[
            ['Leaves', isWaiting ? 'Not set' : when(ship.start + stay(ship))],
            ['Time alongside', \`\${stay(ship)} hours\`],
            ['Containers to move', ship.moves.toLocaleString('en-US')],
            ['Where', isWaiting ? 'At anchor' : \`\${berthsOf(ship)}, \${ship.at} to \${ship.at! + ship.length} m\`],
          ].map(([name, value]) => (
            <div key={name} {...stylex.props(s.fact)}>
              <dt>{name}</dt>
              <dd {...stylex.props(s.factValue)}>{value}</dd>
            </div>
          ))}
        </dl>
        <p {...stylex.props(s.hint)}>Drag a ship to move it, or use the arrow keys. The striped hours are too shallow for {ship.name} to sail.</p>
      </div>
    </div>
  );
}

function AnchorGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="3.500" r="1.750" />
      <path d="M8 5.250V14M5.500 7.500h5M2.500 9.500c.500 3 2.500 4.500 5.500 4.500s5-1.500 5.500-4.500" />
    </svg>
  );
}

// ============= PAGE =============

export default function PortBerthPlanner() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [ships, setShips] = useState(SHIPS);
  const [selectedId, setSelectedId] = useState('norrvik');
  const [past, setPast] = useState<Ship[][]>([]);
  const [published, setPublished] = useState<Ship[] | null>(null);

  const problems = useMemo(() => new Map(ships.map(ship => [ship.id, problemsOf(ship, ships)])), [ships]);
  const ship = ships.find(one => one.id === selectedId)!;
  const mine = problems.get(ship.id)!;
  const slot = useMemo(() => (ship.at === null || mine.length > 0 ? clearSlot(ship, ships) : null), [ship, ships, mine]);
  const troubled = ships.filter(one => problems.get(one.id)!.length > 0).length;
  const waiting = ships.filter(one => one.at === null);
  const isPublished = published === ships;

  const change = (id: string, patch: Partial<Ship>, isFirst = true) => {
    if (isFirst) setPast(list => [...list.slice(-19), ships]);
    setShips(list => list.map(one => (one.id === id ? {...one, ...patch} : one)));
  };
  const move = (id: string, at: number, start: number, isFirst: boolean) => {
    const moving = ships.find(one => one.id === id)!;
    change(id, {at: Math.max(0, Math.min(QUAY - moving.length, at)), start: Math.max(0, Math.min(HOURS - 4, start))}, isFirst);
  };
  const undo = () => {
    setShips(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };

  const panel = <ShipPanel ship={ship} problems={mine} hasSlot={slot !== null} onChange={patch => change(ship.id, patch)} onClear={() => slot && change(ship.id, {at: slot.at, start: slot.start})} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  North quay
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {isPublished ? 'Plan sent to pilots' : troubled > 0 ? \`\${troubled} \${troubled === 1 ? 'ship needs' : 'ships need'} fixing\` : 'Jul 16 to 19, all clear'}
                </span>
              </div>
              <span {...stylex.props(s.fixed)}>
                <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              </span>
              <span {...stylex.props(s.fixed)}>
                <Button label={isPublished ? 'Sent' : 'Send plan'} variant="primary" isDisabled={troubled > 0 || isPublished} onClick={() => setPublished(ships)} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Berth plan">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.anchor)}>
                <Heading level={2} xstyle={s.anchorTitle}>
                  At anchor
                </Heading>
                {waiting.length === 0 && <span {...stylex.props(s.note)}>Nobody. Every ship has a berth.</span>}
                {waiting.map(one => (
                  <button key={one.id} type="button" aria-pressed={one.id === selectedId} onClick={() => setSelectedId(one.id)} {...stylex.props(s.waiting, one.id === selectedId && s.waitingOn)}>
                    {one.name}
                    <span {...stylex.props(s.waitingNote)}>{when(one.eta)}</span>
                  </button>
                ))}
              </div>
              <Diagram ships={ships} problems={problems} selected={ship} onSelect={setSelectedId} onMove={move} />
              {!hasEnd && panel}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={348} padding={0} label="Ship">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};