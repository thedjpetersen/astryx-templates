var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * LIMS Plate Workbench: turn 96 readings into results a scientist can sign.
 *
 * Frame: LayoutHeader (mark, plate, Sign) | LayoutContent: what needs a look, the
 * plate with every well's number, then all results on one line against the normal
 * range | LayoutPanel end 428: the standard curve with the chosen well on it, both
 * readings of that sample, and a dilution to try next time.
 *
 * The curve is fitted here, from whichever standards are switched on. Leaving a bad
 * one out bends the curve and every result on the plate moves with it. A sample's
 * result is the average of the wells still in use.
 *
 * Responsive contract:
 * - >=1140px: plate and curve side by side.
 * - <1140px: the curve moves under the plate.
 * - <720px: wells drop their numbers and rely on shade; the plate fits the width.
 *
 * Container policy: the plate is drawn as an object; everything else is hairlines.
 *
 * Color policy: plum for the brand and the reading ramp. Teal marks controls, red
 * marks a problem, always with a shape as well (a cross, a link, an arrow).
 *
 * Fixture policy: readings are generated from fixed formulas; nothing is random.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';

// ============= THE PLATE =============

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const COLS = Array.from({length: 12}, (_, i) => i + 1);

type Kind = 'standard' | 'control' | 'sample' | 'empty';

interface Well {
  id: string;
  row: number;
  col: number;
  kind: Kind;
  /** Which standard, control or sample; both wells of a pair share it. */
  group: string;
  name: string;
  /** Light absorbed; 0 when the well is empty. */
  light: number;
  /** Known amount, for standards and controls, ng/mL. */
  known?: number;
}

const LEVELS = [100, 50, 25, 12.5, 6.25, 3.13, 1.56, 0];
const CONTROLS = [
  {name: 'Low control', known: 45},
  {name: 'Middle control', known: 180},
  {name: 'High control', known: 520},
];
/** Every sample and control was thinned one part in ten before it was read. */
const THINNED = 10;
const NORMAL: [number, number] = [30, 300];

/** The real curve behind the fixture; the page never sees these numbers. */
function readOut(amount: number): number {
  if (amount <= 0) return 0.06;
  return 3.4 + (0.06 - 3.4) / (1 + (amount / 22) ** 1.15);
}

function jitter(seed: number, size: number): number {
  return 1 + Math.sin(seed * 12.9898) * size;
}

/** True amounts of the 32 samples, ng/mL. */
const AMOUNTS = [86, 142, 24, 210, 64, 330, 118, 47, 175, 52, 260, 94, 1450, 38, 128, 72, 410, 156, 18, 230, 81, 104, 290, 61, 190, 33, 620, 112, 148, 76, 1880, 58];

function buildPlate(): Well[] {
  const wells: Well[] = [];
  ROWS.forEach((letter, row) => {
    COLS.forEach(col => {
      const id = \`\${letter}\${col}\`;
      const seed = row * 12 + col;
      if (col <= 2) {
        // C2 is the pipetting slip: it reads far below its twin.
        const light = id === 'C2' ? 0.98 : readOut(LEVELS[row]) * jitter(seed, 0.022);
        wells.push({id, row, col, kind: 'standard', group: \`std\${row}\`, name: LEVELS[row] === 0 ? 'Blank' : \`Standard \${row + 1}\`, light, known: LEVELS[row]});
      } else if (col === 3 && row < 6) {
        const control = CONTROLS[Math.floor(row / 2)];
        wells.push({id, row, col, kind: 'control', group: \`ctl\${Math.floor(row / 2)}\`, name: control.name, light: readOut(control.known / THINNED) * jitter(seed, 0.025), known: control.known});
      } else if (col >= 4 && col <= 11) {
        const index = Math.floor((col - 4) / 2) * 8 + row;
        const isSlip = id === 'E7' || id === 'B11';
        const light = readOut(AMOUNTS[index] / THINNED) * (isSlip ? 0.62 : jitter(seed, 0.024));
        wells.push({id, row, col, kind: 'sample', group: \`smp\${index + 1}\`, name: \`Sample \${index + 1}\`, light});
      } else {
        wells.push({id, row, col, kind: 'empty', group: id, name: 'Empty', light: 0});
      }
    });
  });
  return wells;
}

const PLATE = buildPlate();

// ============= THE CURVE =============

interface Curve {
  floor: number;
  top: number;
  middle: number;
  slope: number;
  /** 0 to 1: how closely the standards sit on the line. */
  match: number;
}

function lightAt(curve: Curve, amount: number): number {
  if (amount <= 0) return curve.floor;
  return curve.top + (curve.floor - curve.top) / (1 + (amount / curve.middle) ** curve.slope);
}

function amountAt(curve: Curve, light: number): number {
  if (light <= curve.floor * 1.02) return 0;
  if (light >= curve.top * 0.995) return Infinity;
  return curve.middle * ((curve.floor - curve.top) / (light - curve.top) - 1) ** (1 / curve.slope);
}

/** Fit an S-shaped curve: try each ceiling, straighten the rest into a line, keep the closest. */
function fitCurve(off: Set<string>): Curve {
  const used = PLATE.filter(well => well.kind === 'standard' && !off.has(well.id));
  const blanks = used.filter(well => well.known === 0);
  const floor = blanks.length > 0 ? blanks.reduce((sum, well) => sum + well.light, 0) / blanks.length : 0.06;
  const points = used.filter(well => (well.known ?? 0) > 0);
  const mean = used.reduce((sum, well) => sum + well.light, 0) / Math.max(1, used.length);
  const spread = used.reduce((sum, well) => sum + (well.light - mean) ** 2, 0);
  let best: Curve = {floor, top: 3.4, middle: 22, slope: 1.15, match: 0};
  let least = Infinity;
  for (let top = 2.9; top <= 4.4; top += 0.05) {
    const line = points.filter(well => well.light > floor && well.light < top).map(well => ({x: Math.log(well.known ?? 1), y: Math.log((well.light - floor) / (top - well.light))}));
    if (line.length < 3) continue;
    const mx = line.reduce((sum, one) => sum + one.x, 0) / line.length;
    const my = line.reduce((sum, one) => sum + one.y, 0) / line.length;
    const slope = line.reduce((sum, one) => sum + (one.x - mx) * (one.y - my), 0) / line.reduce((sum, one) => sum + (one.x - mx) ** 2, 0);
    const curve: Curve = {floor, top, slope, middle: Math.exp(mx - my / slope), match: 0};
    const miss = used.reduce((sum, well) => sum + (well.light - lightAt(curve, well.known ?? 0)) ** 2, 0);
    if (miss < least) {
      least = miss;
      best = {...curve, match: 1 - miss / spread};
    }
  }
  return best;
}

// ============= RESULTS =============

interface Result {
  group: string;
  name: string;
  kind: Kind;
  wells: Well[];
  /** Average of the wells in use, ng/mL; Infinity when it is off the top of the curve. */
  value: number;
  /** How far apart the pair is, as a share of their average. */
  apart: number;
  known?: number;
}

const TOP_LEVEL = LEVELS[0];

function valueOf(curve: Curve, well: Well): number {
  const amount = amountAt(curve, well.light);
  if (well.kind === 'standard') return amount;
  return amount > TOP_LEVEL ? Infinity : amount * THINNED;
}

function resultsOf(curve: Curve, off: Set<string>): Map<string, Result> {
  const found = new Map<string, Result>();
  for (const well of PLATE) {
    if (well.kind === 'empty' || found.has(well.group)) continue;
    const wells = PLATE.filter(one => one.group === well.group);
    const values = wells.filter(one => !off.has(one.id)).map(one => valueOf(curve, one));
    const value = values.length > 0 ? values.reduce((sum, one) => sum + one, 0) / values.length : NaN;
    const apart = values.length === 2 && Number.isFinite(value) && value > 0 ? Math.abs(values[0] - values[1]) / value : 0;
    found.set(well.group, {group: well.group, name: well.name, kind: well.kind, wells, value, apart, known: well.known});
  }
  return found;
}

interface Problem {
  group: string;
  wellId: string;
  text: string;
}

function problemsOf(curve: Curve, results: Map<string, Result>, off: Set<string>, again: Record<string, number>): Problem[] {
  const found: Problem[] = [];
  for (const result of results.values()) {
    if (result.kind === 'standard' && (result.known ?? 0) > 2) {
      const lights = result.wells.filter(well => !off.has(well.id));
      const gap = lights.length === 2 ? Math.abs(lights[0].light - lights[1].light) / ((lights[0].light + lights[1].light) / 2) : 0;
      if (gap > 0.2) {
        const worst = lights.reduce((a, b) => (Math.abs(a.light - lightAt(curve, a.known ?? 0)) > Math.abs(b.light - lightAt(curve, b.known ?? 0)) ? a : b));
        found.push({group: result.group, wellId: worst.id, text: \`\${worst.id} off the curve\`});
      }
    }
    if (result.kind !== 'sample' || again[result.group]) continue;
    if (result.value === Infinity) found.push({group: result.group, wellId: result.wells[0].id, text: \`\${result.name} too strong\`});
    else if (result.apart > 0.25) found.push({group: result.group, wellId: result.wells[0].id, text: \`\${result.name} disagrees\`});
  }
  // Standards first: fixing one can change every result below it.
  return found.sort((a, b) => Number(b.group.startsWith('std')) - Number(a.group.startsWith('std')));
}

// ============= WORDS =============

function amountWord(value: number): string {
  if (value === Infinity) return 'Too strong';
  if (Number.isNaN(value)) return 'None';
  return value >= 100 ? Math.round(value).toLocaleString('en-US') : value.toFixed(value >= 10 ? 0 : 1);
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#8A2470, #F0A3DA)',
  '--color-text-accent': 'light-dark(#8A2470, #F0A3DA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0A2E)',
  '--color-accent-muted': 'light-dark(#FAEBF6, #371B30)',
  '--color-background-body': 'light-dark(#FFFFFF, #131014)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131014)',
  '--color-text-secondary': 'light-dark(#665D66, #ADA3AD)',
  '--heat-low': 'light-dark(#FBE9F4, #2E1C2B)',
  '--heat-high': 'light-dark(#7A1761, #E67FC8)',
  '--heat-ink-low': 'light-dark(#0A1317, #FFFFFF)',
  '--heat-ink-high': 'light-dark(#FFFFFF, #0F000B)',
  '--plate-body': 'light-dark(#F7F5F8, #1D191F)',
  '--plate-edge': 'light-dark(#D3CCD5, #423A45)',
  '--plate-well': 'light-dark(#FFFFFF, #131014)',
  '--plate-teal': 'light-dark(#BFE5E1, #1D4F4B)',
  '--plate-teal-ink': 'light-dark(#0B625B, #7FD8CF)',
  '--plate-red': 'light-dark(#C0312B, #FF9189)',
  '--plate-red-soft': 'light-dark(#FDECEA, #40201F)',
  '--plate-normal': 'light-dark(#E6F3F1, #15302E)',
} as CSSProperties;

const NO_END = '@media (max-width: 1139px)';
const PHONE = '@media (max-width: 719px)';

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
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', marginInlineEnd: 'auto', display: {default: 'inline', [PHONE]: 'none'}},
  sign: {marginInlineStart: 'auto'},
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},

  // ---- plate ----
  center: {display: 'flex', flexDirection: 'column', minHeight: {default: '100%', [NO_END]: 0}, minWidth: 0, boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 16},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBlockEnd: 12},
  problems: {display: 'flex', flexWrap: 'wrap', gap: 8, marginInlineEnd: 'auto'},
  problem: {
    display: 'flex',
    alignItems: 'center',
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'var(--plate-red-soft)',
    color: 'var(--plate-red)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1px var(--plate-red)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  clear: {fontSize: 14, lineHeight: '32px', color: 'var(--plate-teal-ink)', fontWeight: 600},
  plate: {display: 'block', width: '100%', height: 'auto', maxHeight: {default: 'calc(100dvh - 318px)', [NO_END]: 'none'}, borderRadius: 12, fontFamily: 'inherit', userSelect: 'none', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  well: {cursor: 'pointer'},
  key: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6, marginBlockStart: 12, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyItem: {display: 'flex', alignItems: 'center', columnGap: 7, whiteSpace: 'nowrap'},
  ramp: {width: 88, height: 10, borderRadius: 5, backgroundImage: 'linear-gradient(90deg in oklab, var(--heat-low), var(--heat-high))'},

  // ---- results line ----
  strip: {marginBlockStart: 'auto', paddingBlockStart: 18},
  svg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', fontFamily: 'inherit'},

  // ---- curve ----
  curve: {maxWidth: 440},
  sideWrap: {borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 18, maxWidth: {default: 'none', [NO_END]: 560}},
  sideHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8, marginBlockEnd: 10},
  picked: {marginBlockStart: 20, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  big: {margin: 0, marginBlockStart: 2, fontSize: 28, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.02em'},
  unit: {fontSize: 14, fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  bad: {color: 'var(--plate-red)'},
  pair: {margin: 0, marginBlockStart: 12, padding: 0, listStyle: 'none'},
  reading: {display: 'grid', gridTemplateColumns: '40px 76px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 44, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  strong: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},
  struck: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  again: {marginBlockStart: 18},
  againRow: {display: 'flex', alignItems: 'center', columnGap: 10, marginBlockStart: 8},
  againWords: {margin: 0, marginBlockStart: 8, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  grow: {flexGrow: 1, minWidth: 0},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      {[8, 14, 20].map((x, i) =>
        [8, 14, 20].map((y, j) => <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="2.200" fill="var(--color-on-accent)" opacity={[0.45, 0.7, 1][(i + j) % 3]} />),
      )}
    </svg>
  );
}

type View = 'result' | 'light' | 'kind';

const PITCH = 62;
const LEFT = 44;
const HEAD = 34;
const RADIUS = 26;

/** 0 to 1 along the ramp. */
function heatOf(well: Well, curve: Curve, view: View): number {
  if (view === 'light') return Math.min(1, well.light / 3.3);
  const value = valueOf(curve, well) * (well.kind === 'standard' ? THINNED : 1);
  if (value === Infinity) return 1;
  return Math.max(0, Math.min(1, Math.log10(Math.max(10, value) / 10) / 2));
}

function wellWord(well: Well, curve: Curve, view: View): string {
  if (well.kind === 'empty') return '';
  if (view === 'light') return well.light.toFixed(2);
  if (view === 'kind') return well.kind === 'standard' ? (well.known === 0 ? '0' : String(well.known)) : well.kind === 'control' ? well.name[0] : well.group.slice(3);
  const value = valueOf(curve, well);
  return value === Infinity ? 'High' : value === 0 ? '0' : amountWord(value);
}

interface PlateProps {
  curve: Curve;
  view: View;
  off: Set<string>;
  selected: Well;
  flagged: Set<string>;
  isSmall: boolean;
  onPick: (id: string) => void;
}

function Plate({curve, view, off, selected, flagged, isSmall, onPick}: PlateProps) {
  const width = LEFT + 12 * PITCH + 16;
  const height = HEAD + 8 * PITCH + 16;
  const at = (well: Well) => ({x: LEFT + (well.col - 0.5) * PITCH, y: HEAD + (well.row + 0.5) * PITCH});
  const move = (event: KeyboardEvent<SVGSVGElement>) => {
    const by = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]}[event.key];
    if (!by) return;
    event.preventDefault();
    const row = Math.max(0, Math.min(7, selected.row + by[0]));
    const col = Math.max(1, Math.min(12, selected.col + by[1]));
    onPick(\`\${ROWS[row]}\${col}\`);
  };
  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} role="application" aria-label={\`Plate. \${selected.id} chosen, \${selected.name}. Arrow keys move between wells.\`} tabIndex={0} onKeyDown={move} {...stylex.props(s.plate)}>
      {/* The clipped corner marks A1, as on a real plate. */}
      <path d={\`M26 1H\${width - 14}a13 13 0 0 1 13 13V\${height - 14}a13 13 0 0 1-13 13H14A13 13 0 0 1 1 \${height - 14}V26Z\`} fill="var(--plate-body)" stroke="var(--plate-edge)" strokeWidth="1.500" />
      {COLS.map(col => (
        <text key={col} x={LEFT + (col - 0.5) * PITCH} y="24" fontSize={isSmall ? 20 : 14} textAnchor="middle" fill={selected.col === col ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'} fontWeight={selected.col === col ? 700 : 400}>
          {col}
        </text>
      ))}
      {ROWS.map((letter, row) => (
        <text key={letter} x="25" y={HEAD + (row + 0.5) * PITCH + 5} fontSize={isSmall ? 20 : 14} textAnchor="middle" fill={selected.row === row ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'} fontWeight={selected.row === row ? 700 : 400}>
          {letter}
        </text>
      ))}
      {PLATE.filter(well => flagged.has(well.group) && well.kind === 'sample' && well.col % 2 === 0).map(well => {
        const spot = at(well);
        return <path key={well.id} d={\`M\${spot.x} \${spot.y}h\${PITCH}\`} stroke="var(--plate-red)" strokeWidth="6" />;
      })}
      {PLATE.map(well => {
        const spot = at(well);
        const isOff = off.has(well.id);
        const heat = heatOf(well, curve, view);
        const isEmpty = well.kind === 'empty';
        const isTeal = view === 'kind' && well.kind === 'control';
        const isPlain = view === 'kind' && well.kind === 'sample';
        const fill = isEmpty ? 'var(--plate-well)' : isTeal ? 'var(--plate-teal)' : isPlain ? 'var(--plate-well)' : view === 'kind' ? 'color-mix(in oklab, var(--heat-high) 22%, var(--heat-low))' : \`color-mix(in oklab, var(--heat-high) \${Math.round(heat * 100)}%, var(--heat-low))\`;
        const isDark = !isEmpty && view !== 'kind' && heat > 0.64;
        const isPicked = well.id === selected.id;
        const isTwin = !isPicked && well.group === selected.group && !isEmpty;
        const isFlagged = flagged.has(well.group) && (well.kind === 'sample' || flagged.has(well.id));
        return (
          <g key={well.id} transform={\`translate(\${spot.x} \${spot.y})\`} onClick={() => onPick(well.id)} {...stylex.props(s.well)}>
            <title>{\`\${well.id}, \${well.name}\`}</title>
            <circle r={RADIUS + 4} fill="transparent" />
            {(isPicked || isTwin) && <circle r={RADIUS + 3.5} fill="var(--plate-body)" stroke="var(--color-text-primary)" strokeWidth={isPicked ? 3 : 1.5} strokeDasharray={isTwin ? '4 3' : undefined} />}
            <circle r={RADIUS} style={{fill}} stroke={isFlagged ? 'var(--plate-red)' : 'var(--plate-edge)'} strokeWidth={isFlagged ? 3 : 1} strokeDasharray={isEmpty ? '3 3' : undefined} opacity={isOff ? 0.35 : 1} />
            {!isSmall && !isOff && (
              <text y="5" fontSize="14" fontWeight="600" textAnchor="middle" fill={isDark ? 'var(--heat-ink-high)' : isTeal ? 'var(--plate-teal-ink)' : view === 'kind' ? 'var(--color-text-primary)' : 'var(--heat-ink-low)'}>
                {wellWord(well, curve, view)}
              </text>
            )}
            {isOff && <path d="m-10-10 20 20m0-20-20 20" stroke="var(--color-text-primary)" strokeWidth="2.500" strokeLinecap="round" />}
          </g>
        );
      })}
    </svg>
  );
}

interface CurveProps {
  curve: Curve;
  off: Set<string>;
  selected: Well;
  /** Amount in the well if it is thinned differently next time. */
  ghost?: number;
  onPick: (id: string) => void;
}

function CurveChart({curve, off, selected, ghost, onPick}: CurveProps) {
  const width = 380;
  const height = 262;
  const left = 30;
  const right = 372;
  const top = 10;
  const bottom = 224;
  const low = Math.log10(1);
  const high = Math.log10(260);
  const x = (amount: number) => left + ((Math.log10(Math.max(1, Math.min(260, amount))) - low) / (high - low)) * (right - left);
  const y = (light: number) => bottom - (light / 3.85) * (bottom - top);
  const line = Array.from({length: 61}, (_, i) => {
    const amount = 10 ** (low + ((high - low) * i) / 60);
    return \`\${i ? 'L' : 'M'}\${x(amount).toFixed(1)} \${y(lightAt(curve, amount)).toFixed(1)}\`;
  }).join('');
  const read = amountAt(curve, selected.light);
  const isStrong = selected.kind !== 'standard' && read > TOP_LEVEL;
  const standards = PLATE.filter(well => well.kind === 'standard' && (well.known ?? 0) > 0);
  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label={\`Standard curve, match \${(curve.match * 100).toFixed(1)} percent\`} {...stylex.props(s.svg)}>
      {[0, 1, 2, 3].map(value => (
        <g key={value}>
          <path d={\`M\${left} \${y(value)}H\${right}\`} stroke="var(--color-border)" />
          <text x={left - 8} y={y(value) + 4} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
            {value}
          </text>
        </g>
      ))}
      <rect x={x(TOP_LEVEL)} y={top} width={right - x(TOP_LEVEL)} height={bottom - top} fill="var(--plate-red-soft)" opacity="0.6" />
      {[1, 3, 10, 30, 100].map(value => (
        <text key={value} x={x(value)} y={bottom + 18} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
          {value}
        </text>
      ))}
      <text x={(left + right) / 2} y={height - 4} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
        ng/mL in the well
      </text>
      <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="2.250" />
      {selected.kind !== 'empty' && selected.light > curve.floor * 1.1 && (
        <path d={\`M\${left} \${y(selected.light)}H\${x(read)}V\${bottom}\`} fill="none" stroke="var(--color-text-primary)" strokeWidth="1.250" strokeDasharray="4 3" />
      )}
      {standards.map(well => {
        const isOff = off.has(well.id);
        const isMe = well.id === selected.id;
        const cx = x(well.known ?? 1);
        const cy = y(well.light);
        return (
          <g key={well.id} onClick={() => onPick(well.id)} {...stylex.props(s.well)}>
            <title>{well.id}</title>
            <circle cx={cx} cy={cy} r="11" fill="transparent" />
            {isOff ? <path d={\`m\${cx - 4} \${cy - 4} 8 8m0-8-8 8\`} stroke="var(--color-text-secondary)" strokeWidth="1.750" strokeLinecap="round" /> : <circle cx={cx} cy={cy} r={isMe ? 6 : 4.5} fill={isMe ? 'var(--color-text-primary)' : 'var(--color-background-body)'} stroke={isMe ? 'var(--color-text-primary)' : 'var(--color-accent)'} strokeWidth="2" />}
          </g>
        );
      })}
      {(selected.kind === 'sample' || selected.kind === 'control') && <circle cx={x(read)} cy={y(selected.light)} r="6.500" fill={isStrong ? 'var(--plate-red)' : 'var(--color-text-primary)'} stroke="var(--color-background-body)" strokeWidth="2" />}
      <text x={right - 6} y={bottom - 8} fontSize="12" textAnchor="end" fill="var(--plate-red)" stroke="var(--color-background-body)" strokeWidth="4" style={{paintOrder: 'stroke'}}>
        Too strong
      </text>
      {ghost !== undefined && (
        <>
          <circle cx={x(ghost)} cy={y(lightAt(curve, ghost))} r="7" fill="var(--color-background-body)" stroke="var(--color-text-primary)" strokeWidth="2" strokeDasharray="3 2.500" />
          <text x={x(ghost) - 13} y={y(lightAt(curve, ghost)) - 4} fontSize="12" fontWeight="600" textAnchor="end" fill="var(--color-text-primary)">
            Next time
          </text>
        </>
      )}
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

/** Drawings with words in them are drawn at their real width, so text never shrinks. */
function Measured({height, children}: {height: number; children: (width: number) => ReactNode}) {
  const [attach, width] = useWidth();
  return (
    <div ref={attach} style={{height}}>
      {width > 0 && children(width)}
    </div>
  );
}

interface StripProps {
  results: Result[];
  selectedGroup: string;
  width: number;
  onPick: (id: string) => void;
}

/** Every sample on one log line, so the odd ones stand apart. */
function ResultStrip({results, selectedGroup, width, onPick}: StripProps) {
  const x = (value: number) => 8 + (Math.log10(Math.max(10, Math.min(1400, value)) / 10) / Math.log10(140)) * (width - 16);
  const lanes = new Map<number, number>();
  const spots = [...results]
    .sort((a, b) => a.value - b.value)
    .map(result => {
      const cx = x(result.value === Infinity ? 1300 : result.value);
      const slot = Math.round(cx / 13);
      const lane = lanes.get(slot) ?? 0;
      lanes.set(slot, lane + 1);
      return {result, cx, cy: 46 - lane * 13};
    });
  return (
    <svg viewBox={\`0 0 \${width} 78\`} role="img" aria-label="All sample results" {...stylex.props(s.svg)}>
      <rect x={x(NORMAL[0])} y="2" width={x(NORMAL[1]) - x(NORMAL[0])} height="54" rx="4" fill="var(--plate-normal)" />
      <text x={x(NORMAL[0]) + 8} y="17" fontSize="12" fill="var(--plate-teal-ink)">
        Normal
      </text>
      <path d={\`M8 56H\${width - 8}\`} stroke="var(--color-border-emphasized)" />
      {[10, 30, 100, 300, 1000].map(value => (
        <text key={value} x={x(value)} y="73" fontSize="12" textAnchor={value === 10 ? 'start' : 'middle'} fill="var(--color-text-secondary)">
          {value.toLocaleString('en-US')}
        </text>
      ))}
      {spots.map(({result, cx, cy}) => {
        const isMe = result.group === selectedGroup;
        return (
          <g key={result.group} onClick={() => onPick(result.wells[0].id)} {...stylex.props(s.well)}>
            <title>{\`\${result.name}, \${amountWord(result.value)}\`}</title>
            <circle cx={cx} cy={cy} r={isMe ? 6.5 : 5} fill={isMe ? 'var(--color-text-primary)' : result.value === Infinity ? 'var(--plate-red)' : 'var(--color-accent)'} stroke="var(--color-background-body)" strokeWidth="1.500" />
          </g>
        );
      })}
    </svg>
  );
}

// ============= PAGE =============

const THINNINGS = [20, 50, 100, 200];

export default function LimsPlateWorkbench() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [view, setView] = useState<View>('result');
  const [offList, setOffList] = useState<string[]>([]);
  const [again, setAgain] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState('C2');
  const [thin, setThin] = useState(50);
  const [isSigned, setIsSigned] = useState(false);

  const off = useMemo(() => new Set(offList), [offList]);
  const curve = useMemo(() => fitCurve(off), [off]);
  const results = useMemo(() => resultsOf(curve, off), [curve, off]);
  const problems = problemsOf(curve, results, off, again);
  const flagged = new Set(problems.flatMap(one => [one.group, one.wellId]));
  const selected = PLATE.find(one => one.id === selectedId)!;
  const result = results.get(selected.group);
  const samples = [...results.values()].filter(one => one.kind === 'sample');
  const isStrong = result?.value === Infinity;
  const isApart = selected.kind === 'sample' && (result?.apart ?? 0) > 0.25;
  const canRepeat = selected.kind === 'sample' && !isSigned;
  // Past the top of the curve the reading only gives a floor, so plan from the raw estimate.
  const estimate = Math.min(3000, amountAt(curve, selected.light) * THINNED);
  const ghost = canRepeat && (isStrong || again[selected.group]) ? estimate / thin : undefined;
  const againCount = Object.keys(again).length;

  const toggle = (id: string) => setOffList(list => (list.includes(id) ? list.filter(one => one !== id) : [...list, id]));
  const landing = ghost === undefined ? '' : ghost > TOP_LEVEL ? 'Still too strong.' : ghost < 3 ? 'Too weak to read well.' : 'Lands on the good part of the curve.';

  const side = (
    <div {...stylex.props(s.sideWrap)}>
      <div {...stylex.props(s.side)}>
        <div {...stylex.props(s.sideHead)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            Standard curve
          </Heading>
          <span {...stylex.props(s.note, curve.match < 0.99 && s.bad)} aria-live="polite">
            {(curve.match * 100).toFixed(1)}% match
          </span>
        </div>
        <div {...stylex.props(s.curve)}>
          <CurveChart curve={curve} off={off} selected={selected} ghost={ghost} onPick={setSelectedId} />
        </div>

        <section aria-live="polite" {...stylex.props(s.picked)}>
          <Heading level={2} xstyle={s.sectionTitle}>
            {selected.name}
          </Heading>
          {result ? (
            <>
              <p {...stylex.props(s.big, isStrong && s.bad)}>
                {isStrong ? 'Over 1,000' : amountWord(result.value)} <span {...stylex.props(s.unit)}>ng/mL{result.known !== undefined ? \`, should be \${result.known}\` : ''}</span>
              </p>
              {isApart && <span {...stylex.props(s.note, s.bad)}>The two wells are {Math.round(result.apart * 100)}% apart.</span>}
              <ul {...stylex.props(s.pair)}>
                {result.wells.map(well => {
                  const isOff = off.has(well.id);
                  return (
                    <li key={well.id} {...stylex.props(s.reading)}>
                      <span {...stylex.props(s.strong)}>{well.id}</span>
                      <span {...stylex.props(s.soft)}>{well.light.toFixed(2)} light</span>
                      <span {...stylex.props(isOff && s.struck)}>{valueOf(curve, well) === Infinity ? 'Too strong' : \`\${amountWord(valueOf(curve, well))} ng/mL\`}</span>
                      <Switch label={\`Use \${well.id}\`} isLabelHidden value={!isOff} isDisabled={isSigned} onChange={() => toggle(well.id)} />
                    </li>
                  );
                })}
              </ul>
              {canRepeat && (
                <div {...stylex.props(s.again)}>
                  <Heading level={3} xstyle={s.sectionTitle}>
                    Run it again, one part in
                  </Heading>
                  <div {...stylex.props(s.againRow)}>
                    <div {...stylex.props(s.grow)}>
                      <SegmentedControl label="Thin it to one part in" layout="fill" size="sm" value={String(thin)} onChange={value => setThin(Number(value))}>
                        {THINNINGS.map(one => (
                          <SegmentedControlItem key={one} value={String(one)} label={String(one)} />
                        ))}
                      </SegmentedControl>
                    </div>
                    {again[selected.group] ? (
                      <Button
                        label="Take off"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setAgain(all => {
                            const next = {...all};
                            delete next[selected.group];
                            return next;
                          })
                        }
                      />
                    ) : (
                      <Button label="Add" variant={isStrong ? 'primary' : 'secondary'} size="sm" isDisabled={ghost !== undefined && ghost > TOP_LEVEL} onClick={() => setAgain(all => ({...all, [selected.group]: thin}))} />
                    )}
                  </div>
                  <p {...stylex.props(s.againWords)}>
                    {again[selected.group] ? \`On the next plate, one part in \${again[selected.group]}.\` : landing || 'Goes on the next plate.'}
                  </p>
                </div>
              )}
            </>
          ) : (
            <p {...stylex.props(s.againWords)}>Nothing was put in {selected.id}.</p>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Plate 214
              </Heading>
              <span {...stylex.props(s.headerNote)}>Iron stores (ferritin), read Mon, Jun 8</span>
              <span {...stylex.props(s.sign)}>
                {isSigned ? <Button label="Signed. Reopen" variant="secondary" onClick={() => setIsSigned(false)} /> : <Button label="Sign results" variant="primary" isDisabled={problems.length > 0} onClick={() => setIsSigned(true)} />}
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Plate">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.tools)}>
                <div {...stylex.props(s.problems)}>
                  {problems.map(problem => (
                    <button key={problem.wellId} type="button" onClick={() => setSelectedId(problem.wellId)} {...stylex.props(s.problem)}>
                      {problem.text}
                    </button>
                  ))}
                  {problems.length === 0 && <span {...stylex.props(s.clear)}>{isSigned ? 'Signed by Elena Rivera' : 'Nothing left to look at'}</span>}
                </div>
                <SegmentedControl label="Show in each well" value={view} onChange={value => setView(value as View)} layout={isPhone ? 'fill' : 'hug'}>
                  <SegmentedControlItem value="result" label="Result" />
                  <SegmentedControlItem value="light" label="Light" />
                  <SegmentedControlItem value="kind" label="What’s in it" />
                </SegmentedControl>
              </div>
              <Plate curve={curve} view={view} off={off} selected={selected} flagged={flagged} isSmall={isPhone} onPick={setSelectedId} />
              <div {...stylex.props(s.key)}>
                {view === 'kind' ? (
                  <span>Columns 1 and 2 are standards, 3 is controls, the rest are samples in pairs.</span>
                ) : (
                  <span {...stylex.props(s.keyItem)}>
                    {view === 'light' ? 'Clear' : '10'}
                    <span {...stylex.props(s.ramp)} />
                    {view === 'light' ? 'Dark' : '1,000 ng/mL'}
                  </span>
                )}
                <span {...stylex.props(s.keyItem)}>
                  <svg width="14" height="14" aria-hidden="true">
                    <circle cx="7" cy="7" r="5.500" fill="none" stroke="var(--plate-red)" strokeWidth="2.500" />
                  </svg>
                  Needs a look
                </span>
                <span {...stylex.props(s.keyItem)}>
                  <svg width="12" height="12" aria-hidden="true">
                    <path d="m2 2 8 8m0-8-8 8" stroke="var(--color-text-primary)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Left out
                </span>
              </div>
              <section {...stylex.props(s.strip)}>
                <div {...stylex.props(s.sideHead)}>
                  <Heading level={2} xstyle={s.sectionTitle}>
                    All {samples.length} samples
                  </Heading>
                  <span {...stylex.props(s.note)}>{againCount > 0 ? \`\${againCount} to run again\` : 'ng/mL'}</span>
                </div>
                <Measured height={78}>{width => <ResultStrip results={samples.filter(one => !Number.isNaN(one.value))} selectedGroup={selected.group} width={width} onPick={setSelectedId} />}</Measured>
              </section>
            </div>
            {!hasEnd && side}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={428} padding={0} label="Curve and chosen well">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};