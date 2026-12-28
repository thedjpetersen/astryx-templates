var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lab Sample Chain of Custody: who held each blood tube, minute by minute.
 *
 * Frame: LayoutHeader (mark, clock) | LayoutContent: every tube as a row on one
 * shared time axis, a bar per person who held it, a hatched hole where nobody
 * did, and the hour its result stops being good | LayoutPanel end 400: the
 * chosen tube, its label, its temperature, every handoff and the next one.
 *
 * Signing for a tube ends one person's bar and starts the next. Explaining a gap
 * keeps the hole on record but clears the warning. Time left, order and the
 * filter counts all come from the same handoffs.
 *
 * Responsive contract:
 * - >=1120px: rows and the chosen tube side by side.
 * - <1120px: a tube opens over the rows, with a way back.
 * - <720px: each row's bar moves under its name and the axis shows fewer hours.
 *
 * Container policy: hairline rows; the tube drawing is the only object with depth.
 *
 * Color policy: ink is the brand, so cap colors stay the loudest thing. Four pale
 * tones mark the four hands a tube passes through; red is only for gaps and lateness.
 *
 * Fixture policy: fixed tubes and people; the board is frozen at 1:30 PM.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, SearchIcon} from 'lucide-react';

// ============= TUBES =============

/** The four hands a tube passes through, in order. */
type Stage = 0 | 1 | 2 | 3;

const STAGES: {name: string; next: string; person: string}[] = [
  {name: 'Ward', next: 'Give to courier', person: 'Thandi Mbeki'},
  {name: 'Courier', next: 'Receive at front desk', person: 'Wei Chen'},
  {name: 'Front desk', next: 'Take to bench', person: 'Sam Okafor'},
  {name: 'Bench', next: 'Mark as tested', person: 'Elena Rivera'},
];

interface Hold {
  stage: Stage;
  who: string;
  /** Minutes after 7 AM. */
  from: number;
  to?: number;
}

type Cap = 'lavender' | 'blue' | 'green' | 'gray' | 'gold' | 'red';

interface Tube {
  id: string;
  test: string;
  person: string;
  cap: Cap;
  /** Minutes after the draw that the result stays good. */
  good: number;
  isCold: boolean;
  holds: Hold[];
  /** Temperature set points: minutes after 7 AM, °C. */
  temps: [number, number][];
  tested?: number;
  /** The ward has been asked for a new one. */
  isRedrawn?: boolean;
  /** Why nobody signed for it, once someone has said. */
  reason?: string;
}

const TUBES: Tube[] = [
  {id: '482135', test: 'Clotting time', person: 'Marta Ilves', cap: 'blue', good: 240, isCold: false, holds: [{stage: 0, who: 'Thandi Mbeki', from: 130, to: 155}, {stage: 1, who: 'Wei Chen', from: 155, to: 228}, {stage: 2, who: 'Sam Okafor', from: 286}], temps: [[130, 23], [155, 21.5], [228, 20.8], [258, 26.8], [286, 24.2], [330, 21.4], [390, 21.2]]},
  {id: '482190', test: 'Ammonia', person: 'Dev Kapoor', cap: 'lavender', good: 120, isCold: true, holds: [{stage: 0, who: 'Ana Brandt', from: 318, to: 334}, {stage: 1, who: 'Wei Chen', from: 334}], temps: [[318, 7.6], [334, 4.4], [390, 3.8]]},
  {id: '482163', test: 'Lactate', person: 'Ida Moreau', cap: 'gray', good: 240, isCold: true, holds: [{stage: 0, who: 'Thandi Mbeki', from: 216, to: 241}, {stage: 1, who: 'Wei Chen', from: 241, to: 292}, {stage: 2, who: 'Sam Okafor', from: 292}], temps: [[216, 7.2], [241, 4.6], [292, 4.1], [390, 4.4]]},
  {id: '482178', test: 'Potassium', person: 'Kofi Asante', cap: 'green', good: 240, isCold: false, holds: [{stage: 0, who: 'Ana Brandt', from: 262, to: 304}, {stage: 1, who: 'Lin Torres', from: 304}], temps: [[262, 23.4], [304, 21.8], [390, 20.6]]},
  {id: '482202', test: 'Troponin', person: 'Walter Brandt', cap: 'green', good: 240, isCold: false, holds: [{stage: 0, who: 'Thandi Mbeki', from: 352}], temps: [[352, 24], [390, 22.8]]},
  {id: '482118', test: 'Glucose', person: 'Noor Rahman', cap: 'gray', good: 480, isCold: false, holds: [{stage: 0, who: 'Thandi Mbeki', from: 88, to: 138}, {stage: 1, who: 'Lin Torres', from: 204, to: 262}, {stage: 2, who: 'Sam Okafor', from: 262, to: 300}, {stage: 3, who: 'Elena Rivera', from: 300}], temps: [[88, 23], [138, 22], [204, 23.8], [262, 21], [390, 21.4]]},
  {id: '482104', test: 'Parathyroid', person: 'Greta Holm', cap: 'lavender', good: 360, isCold: true, holds: [{stage: 0, who: 'Ana Brandt', from: 64, to: 92}, {stage: 1, who: 'Wei Chen', from: 92, to: 170}, {stage: 2, who: 'Sam Okafor', from: 170, to: 215}, {stage: 3, who: 'Elena Rivera', from: 215}], temps: [[64, 7], [92, 5], [130, 9.4], [150, 11.2], [170, 7.4], [215, 4.4], [390, 4]]},
  {id: '482151', test: 'Vancomycin level', person: 'Omar Haddad', cap: 'red', good: 360, isCold: false, holds: [{stage: 0, who: 'Ana Brandt', from: 182, to: 214}, {stage: 1, who: 'Lin Torres', from: 214, to: 268}, {stage: 2, who: 'Sam Okafor', from: 268, to: 322}, {stage: 3, who: 'Elena Rivera', from: 322}], temps: [[182, 23.5], [268, 21], [390, 21.6]]},
  {id: '482127', test: 'Thyroid', person: 'Lucia Ferro', cap: 'gold', good: 480, isCold: false, holds: [{stage: 0, who: 'Thandi Mbeki', from: 112, to: 146}, {stage: 1, who: 'Wei Chen', from: 146, to: 228}, {stage: 2, who: 'Sam Okafor', from: 228}], temps: [[112, 23], [228, 21.2], [390, 21]]},
  {id: '482096', test: 'Blood count', person: 'Peter Oyelaran', cap: 'lavender', good: 480, isCold: false, holds: [{stage: 0, who: 'Ana Brandt', from: 40, to: 70}, {stage: 1, who: 'Wei Chen', from: 70, to: 128}, {stage: 2, who: 'Sam Okafor', from: 128, to: 160}, {stage: 3, who: 'Elena Rivera', from: 160, to: 238}], temps: [[40, 23], [128, 21], [238, 21.4]], tested: 238},
  {id: '482089', test: 'Liver panel', person: 'Alma Reyes', cap: 'gold', good: 480, isCold: false, holds: [{stage: 0, who: 'Thandi Mbeki', from: 22, to: 58}, {stage: 1, who: 'Lin Torres', from: 58, to: 110}, {stage: 2, who: 'Sam Okafor', from: 110, to: 150}, {stage: 3, who: 'Elena Rivera', from: 150, to: 296}], temps: [[22, 24], [110, 21.6], [296, 21.2]], tested: 296},
];

const DAY = 600;
/** 1:30 PM. */
const NOW = 390;
const START = 7 * 60;

// ============= RULES =============

interface Gap {
  from: number;
  to: number;
}

function gapOf(tube: Tube): Gap | null {
  for (let i = 1; i < tube.holds.length; i++) {
    const before = tube.holds[i - 1].to ?? NOW;
    if (tube.holds[i].from - before > 5) return {from: before, to: tube.holds[i].from};
  }
  return null;
}

function drawn(tube: Tube): number {
  return tube.holds[0].from;
}

/** Minutes until the result stops being good; negative once it has. */
function leftOf(tube: Tube): number {
  return drawn(tube) + tube.good - (tube.tested ?? NOW);
}

type Mood = 'done' | 'late' | 'gap' | 'soon' | 'fine';

function moodOf(tube: Tube): Mood {
  if (tube.tested !== undefined || tube.isRedrawn) return 'done';
  if (leftOf(tube) < 0) return 'late';
  if (gapOf(tube) && !tube.reason) return 'gap';
  return leftOf(tube) <= 70 ? 'soon' : 'fine';
}

function needsHelp(tube: Tube): boolean {
  const mood = moodOf(tube);
  return mood === 'late' || mood === 'soon' || (mood !== 'done' && Boolean(gapOf(tube)) && !tube.reason);
}

function bandOf(tube: Tube): [number, number] {
  return tube.isCold ? [2, 8] : [15, 25];
}

function tempsOf(tube: Tube): {at: number; t: number}[] {
  const last = tube.temps[tube.temps.length - 1][0];
  const first = tube.temps[0][0];
  const found: {at: number; t: number}[] = [];
  for (let at = first; at <= last; at += 4) {
    const next = Math.max(1, tube.temps.findIndex(([minute]) => minute >= at));
    const [m1, t1] = tube.temps[next - 1];
    const [m2, t2] = tube.temps[next];
    const share = (at - m1) / (m2 - m1);
    found.push({at, t: t1 + (t2 - t1) * (share * share * (3 - 2 * share)) + Math.sin(at * 0.9) * 0.12});
  }
  return found;
}

// ============= WORDS =============

function clock(at: number): string {
  const total = START + at;
  const hour = Math.floor(total / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(total % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function hourWord(at: number): string {
  const hour = Math.floor((START + at) / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function span(minutes: number): string {
  const whole = Math.abs(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

function leftWord(tube: Tube): string {
  if (tube.tested !== undefined) return 'Tested';
  if (tube.isRedrawn) return 'New draw';
  const left = leftOf(tube);
  return left < 0 ? \`\${span(left)} late\` : \`\${span(left)} left\`;
}

function idWord(id: string): string {
  return \`\${id.slice(0, 3)} \${id.slice(3)}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1D2935, #E6EBF0)',
  '--color-text-accent': 'light-dark(#1D2935, #E6EBF0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #131920)',
  '--color-accent-muted': 'light-dark(#EEF2F5, #20272F)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1317)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F1317)',
  '--color-text-secondary': 'light-dark(#5A6672, #A0ABB6)',
  '--hand-0': 'light-dark(#FADFD3, #533325)',
  '--hand-1': 'light-dark(#D3E5FA, #21405F)',
  '--hand-2': 'light-dark(#D8ECD2, #294A2A)',
  '--hand-3': 'light-dark(#E5DDF8, #43366A)',
  '--lab-grid': 'light-dark(#EBEEF1, #1E252C)',
  '--lab-safe': 'light-dark(#E8F3EF, #142A26)',
  '--lab-safe-ink': 'light-dark(#1D6B57, #7ACDB5)',
  '--lab-red': 'light-dark(#C2352B, #FF8F85)',
  '--lab-red-soft': 'light-dark(#FDECEA, #3D1F1D)',
  '--lab-amber': 'light-dark(#8A5200, #F2BA66)',
  '--cap-lavender': 'light-dark(#8E6BC4, #A585DA)',
  '--cap-blue': 'light-dark(#6CB3E4, #6CB3E4)',
  '--cap-green': 'light-dark(#3E9B5B, #52B470)',
  '--cap-gray': 'light-dark(#8A939C, #98A2AC)',
  '--cap-gold': 'light-dark(#D9A62E, #E0B347)',
  '--cap-red': 'light-dark(#CB4038, #DE5A51)',
  '--tube-glass': 'light-dark(#F1F5F8, #28313A)',
  '--tube-edge': 'light-dark(#C5CED6, #4A5662)',
  '--tube-blood': 'light-dark(#9E1F2B, #B3323D)',
} as CSSProperties;

const HANDS = ['var(--hand-0)', 'var(--hand-1)', 'var(--hand-2)', 'var(--hand-3)'];

const MOOD_INK: Record<Mood, string> = {
  done: 'var(--color-text-secondary)',
  late: 'var(--lab-red)',
  gap: 'var(--color-text-primary)',
  soon: 'var(--lab-amber)',
  fine: 'var(--color-text-primary)',
};

const NO_END = '@media (max-width: 1119px)';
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
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', marginInlineStart: 'auto'},
  ink: (color: string) => ({color}),
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- rows ----
  board: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box', paddingBlockEnd: 16},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 14},
  search: {width: {default: 240, [PHONE]: '100%'}, marginInlineStart: {default: 'auto', [PHONE]: 0}},
  axisRow: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    display: 'grid',
    gridTemplateColumns: {default: '208px minmax(0, 1fr) 112px', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 16,
    paddingInline: {default: 24, [PHONE]: 16},
    height: 30,
    alignItems: 'end',
    backgroundColor: 'var(--color-background-body)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  axis: {position: 'relative', height: 30, gridColumn: {default: 2, [PHONE]: 1}},
  hour: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockEnd: 6, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'}),
  hourMid: {transform: 'translateX(-50%)'},
  hourEnd: {transform: 'translateX(-100%)'},
  nowFlag: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockEnd: 4, transform: 'translateX(-50%)', paddingInline: 7, borderRadius: 5, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: 12, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'}),
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '208px minmax(0, 1fr) 112px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 16,
    rowGap: 8,
    alignItems: 'center',
    width: '100%',
    minHeight: 60,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: {default: 0, [PHONE]: 12},
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  who: {display: 'flex', alignItems: 'center', columnGap: 12, minWidth: 0},
  name: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  person: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  left: {fontSize: 14, lineHeight: '20px', fontWeight: 600, textAlign: 'end', whiteSpace: 'nowrap', gridColumn: {default: 3, [PHONE]: 2}, gridRow: 1},
  trackCell: {position: 'relative', alignSelf: {default: 'stretch', [PHONE]: 'auto'}, height: {default: 'auto', [PHONE]: 28}, gridColumn: {default: 2, [PHONE]: '1 / -1'}, gridRow: {default: 1, [PHONE]: 2}, minWidth: 0},
  gridLine: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 1, backgroundColor: 'var(--lab-grid)'}),
  nowLine: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 1.5, marginInlineStart: -0.75, backgroundColor: 'var(--color-accent)', opacity: 0.55}),
  bar: (left: string, width: string, color: string) => ({
    position: 'absolute',
    insetBlockStart: 'calc(50% - 13px)',
    insetInlineStart: left,
    width,
    height: 26,
    boxSizing: 'border-box',
    borderInlineEndWidth: 1.5,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-background-body)',
    backgroundColor: color,
    fontSize: 12,
    lineHeight: '26px',
    paddingInlineStart: 6,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  }),
  barFirst: {borderStartStartRadius: 6, borderEndStartRadius: 6},
  barLast: {borderStartEndRadius: 6, borderEndEndRadius: 6},
  hole: (left: string, width: string) => ({
    position: 'absolute',
    insetBlockStart: 'calc(50% - 13px)',
    insetInlineStart: left,
    width,
    height: 26,
    boxSizing: 'border-box',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--lab-red)',
    backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 4px, var(--lab-red-soft) 4px 8px)',
  }),
  holeKnown: {borderColor: 'var(--color-text-secondary)', backgroundImage: 'none'},
  goodUntil: (left: string, color: string) => ({position: 'absolute', insetBlockStart: 'calc(50% - 18px)', insetInlineStart: left, width: 2, height: 36, marginInlineStart: -1, borderRadius: 1, backgroundColor: color}),
  spare: (left: string, width: string, color: string) => ({position: 'absolute', insetBlockStart: 'calc(50% - 1px)', insetInlineStart: left, width, height: 2, backgroundImage: \`repeating-linear-gradient(90deg, \${color} 0 3px, transparent 3px 7px)\`, opacity: 0.75}),
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 16, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'flex', alignItems: 'center', columnGap: 6, whiteSpace: 'nowrap'},
  swatch: (color: string) => ({width: 16, height: 12, borderRadius: 3, backgroundColor: color}),
  swatchHole: {width: 16, height: 12, boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--lab-red)'},
  swatchEnd: {width: 2, height: 14, borderRadius: 1, backgroundColor: 'var(--color-text-secondary)'},

  // ---- the tube ----
  detail: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  detailBody: {flexGrow: 1, paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 18, paddingBlockEnd: 20, width: '100%', maxWidth: {default: 'none', [NO_END]: 620}, boxSizing: 'border-box'},
  back: {marginBlockEnd: 10, marginInlineStart: -8},
  tube: {display: 'block', width: '100%', height: 'auto', maxWidth: 460},
  detailName: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', marginBlockStart: 14},
  about: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  alert: {marginBlockStart: 12, paddingBlock: 10, paddingInline: 12, borderRadius: 10, backgroundColor: 'var(--lab-red-soft)', fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  alertHead: {fontWeight: 600, color: 'var(--lab-red)'},
  section: {marginBlockStart: 20},
  sectionHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8, marginBlockEnd: 6},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  svg: {display: 'block', width: '100%', overflow: 'visible', fontFamily: 'inherit'},
  handoff: {position: 'relative', display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) 92px', columnGap: 12, alignItems: 'center', minHeight: 52},
  handDot: (color: string) => ({width: 14, height: 14, borderRadius: 7, backgroundColor: color, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', zIndex: 1}),
  thread: {position: 'absolute', insetInlineStart: 6.5, insetBlockStart: 33, height: 38, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  gapRow: {position: 'relative', display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 52, fontSize: 14, lineHeight: '20px'},
  gapDot: {width: 14, height: 14, boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--lab-red)', borderRadius: 7},
  gapDotKnown: {borderColor: 'var(--color-text-secondary)'},
  next: {position: 'sticky', insetBlockEnd: 0, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 14, display: 'grid', gap: 8, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},

  // ---- signing ----
  dialogBody: {paddingInline: 20, paddingBlockStart: 4, paddingBlockEnd: 20, display: 'grid', gap: 18},
  swap: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 20px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', color: 'var(--color-text-secondary)'},
  swapSide: (color: string) => ({paddingBlock: 10, paddingInline: 12, borderRadius: 10, backgroundColor: color, color: 'var(--color-text-primary)'}),
  checks: {display: 'grid', gap: 10},
  padHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 28, marginBlockEnd: 6},
  pad: {
    display: 'block',
    width: '100%',
    height: 120,
    boxSizing: 'border-box',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 10,
    backgroundColor: 'var(--color-accent-muted)',
    touchAction: 'none',
    cursor: 'crosshair',
  },
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M11 7.500v10a3 3 0 0 0 6 0v-10" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
      <path d="M9 7.500h10" stroke="var(--color-on-accent)" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M12 14h4v3.500a2 2 0 0 1-4 0Z" fill="var(--cap-red)" />
    </svg>
  );
}

function TubeGlyph({cap}: {cap: Cap}) {
  return (
    <svg width="16" height="36" viewBox="0 0 16 36" aria-hidden="true" style={{flexShrink: 0}}>
      <path d="M3.500 10v19a4.500 4.500 0 0 0 9 0V10Z" fill="var(--tube-glass)" stroke="var(--tube-edge)" />
      <path d="M4 18h8v11a4 4 0 0 1-8 0Z" fill="var(--tube-blood)" />
      <rect x="1.500" y="1" width="13" height="10" rx="2.500" fill={\`var(--cap-\${cap})\`} />
    </svg>
  );
}

/** Bars from the digits, the way the printed label carries the same number. */
function bars(id: string): {x: number; w: number}[] {
  const found: {x: number; w: number}[] = [];
  let x = 0;
  for (let i = 0; i < 26; i++) {
    const digit = Number(id[i % id.length]) + i * 3;
    const w = 1 + (digit % 3) * 0.9;
    found.push({x, w});
    x += w + 1.2 + ((digit >> 1) % 3) * 0.8;
  }
  return found;
}

function BigTube({tube}: {tube: Tube}) {
  const lines = bars(tube.id);
  const wide = lines[lines.length - 1].x + 3;
  return (
    <svg viewBox="0 0 352 84" role="img" aria-label={\`Tube \${idWord(tube.id)} with a \${tube.cap} cap\`} {...stylex.props(s.tube)}>
      <path d="M52 14h262a28 28 0 0 1 0 56H52Z" fill="var(--tube-glass)" stroke="var(--tube-edge)" strokeWidth="1.500" />
      <path d="M150 17h163a25 25 0 0 1 0 50H150Z" fill="var(--tube-blood)" />
      <path d="M58 21h252" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
      <rect x="4" y="6" width="54" height="72" rx="9" fill={\`var(--cap-\${tube.cap})\`} />
      <path d="M14 14v56M23 14v56M32 14v56M41 14v56" stroke="#000000" strokeOpacity="0.14" strokeWidth="2.500" strokeLinecap="round" />
      <rect x="84" y="13" width="172" height="58" fill="#FFFFFF" stroke="var(--tube-edge)" strokeWidth="1.500" />
      <text x="94" y="28" fontSize="11.500" fontWeight="600" fill="#1D2935">
        {tube.person}
      </text>
      <text x="246" y="28" fontSize="11.500" textAnchor="end" fill="#1D2935">
        {idWord(tube.id)}
      </text>
      <g transform={\`translate(94 35) scale(\${152 / wide} 1)\`}>
        {lines.map(line => (
          <rect key={line.x} x={line.x} width={line.w} height="28" fill="#1D2935" />
        ))}
      </g>
    </svg>
  );
}

/** A steady scrawl made from the letters of a name: tall loops for capitals, a flat run for the rest. */
function scrawl(name: string): string {
  let x = 3;
  let d = \`M\${x} 17\`;
  name.split(' ').forEach((part, word) => {
    const code = part.charCodeAt(0);
    const tall = 2 + (code % 4);
    // Three ways to start a capital, so no two signatures open alike.
    const capital = [
      \`C\${x + 2} \${tall} \${x + 13} \${tall - 3} \${x + 9} 12S\${x + 1} 25 \${x + 7} 24S\${x + 13} 17 \${x + 16} 16\`,
      \`C\${x + 6} 14 \${x + 10} \${tall} \${x + 6} \${tall}S\${x + 3} 24 \${x + 5} 24S\${x + 12} \${tall + 2} \${x + 13} \${tall + 3}S\${x + 10} 23 \${x + 16} 16\`,
      \`C\${x + 14} \${tall - 2} \${x + 14} \${tall + 1} \${x + 6} \${tall + 3}S\${x + 2} 13 \${x + 9} 13S\${x + 1} 25 \${x + 7} 24S\${x + 14} 18 \${x + 16} 16\`,
    ][(code + part.length) % 3];
    d += capital;
    x += 16;
    const run = Math.min(4, part.length - 1);
    for (let i = 1; i <= run; i++) {
      const letter = part.charCodeAt(i);
      const wide = 4 + (letter % 3);
      const isLoop = 'bdfhklt'.includes(part[i]);
      const rise = isLoop ? 13 : 2.5 + (letter % 2) - i * 0.5;
      d += \`c\${wide * 0.3} \${-rise} \${wide * 0.8} \${-rise} \${wide * 0.6} 0s\${wide * 0.2} \${2 + (letter % 2)} \${wide * 0.4} \${0.4 - word * 0.3}\`;
      x += wide;
    }
  });
  return \`\${d}q5 2 \${Math.max(5, 88 - x)} -4\`;
}

function Signature({name}: {name: string}) {
  return (
    <svg width="92" height="28" viewBox="0 0 92 28" role="img" aria-label={\`Signed by \${name}\`}>
      <path d={scrawl(name)} fill="none" stroke="var(--color-text-primary)" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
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

function TempChart({tube}: {tube: Tube}) {
  const [attach, width] = useWidth();
  const readings = tempsOf(tube);
  const [low, high] = bandOf(tube);
  const height = 118;
  const left = 30;
  const top = 8;
  const bottom = 92;
  const min = low - 2;
  const max = Math.max(high + 3, ...readings.map(one => one.t + 1));
  const first = readings[0].at;
  const last = Math.max(readings[readings.length - 1].at, first + 20);
  const x = (at: number) => left + ((at - first) / (last - first)) * (width - left - 4);
  const y = (t: number) => bottom - ((t - min) / (max - min)) * (bottom - top);
  const line = readings.map((one, i) => \`\${i ? 'L' : 'M'}\${x(one.at).toFixed(1)} \${y(one.t).toFixed(1)}\`).join('');
  const hot = readings.filter(one => one.t > high);
  return (
    <div ref={attach}>
      {width > 0 && (
        <svg height={height} role="img" aria-label={\`Temperature from \${clock(first)} to \${clock(last)}\`} {...stylex.props(s.svg)}>
          <rect x={left} y={y(high)} width={width - left - 4} height={y(low) - y(high)} fill="var(--lab-safe)" />
          {[low, high].map(t => (
            <text key={t} x={left - 6} y={y(t) + 4} fontSize="12" textAnchor="end" fill="var(--lab-safe-ink)" fontWeight="600">
              {t}°
            </text>
          ))}
          {tube.holds.slice(1).map(hold => (
            <path key={hold.from} d={\`M\${x(hold.from)} \${top}V\${bottom}\`} stroke="var(--color-border-emphasized)" strokeDasharray="2 3" />
          ))}
          <path d={line} fill="none" stroke="var(--color-text-primary)" strokeWidth="2" strokeLinejoin="round" />
          {hot.length > 1 && <path d={hot.map((one, i) => \`\${i ? 'L' : 'M'}\${x(one.at).toFixed(1)} \${y(one.t).toFixed(1)}\`).join('')} fill="none" stroke="var(--lab-red)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
          <text x={left} y={height - 6} fontSize="12" fill="var(--color-text-secondary)">
            {clock(first)}
          </text>
          <text x={width - 4} y={height - 6} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
            {tube.tested === undefined ? 'Now' : clock(last)}
          </text>
        </svg>
      )}
    </div>
  );
}

// ============= ROW =============

function pct(at: number): string {
  return \`\${(at / DAY) * 100}%\`;
}

const HOURS = [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600];

function Track({tube, width}: {tube: Tube; width: number}) {
  const gap = gapOf(tube);
  const deadline = drawn(tube) + tube.good;
  const color = moodOf(tube) === 'late' ? 'var(--lab-red)' : moodOf(tube) === 'soon' ? 'var(--lab-amber)' : 'var(--color-text-secondary)';
  const end = tube.tested ?? NOW;
  const from = Math.min(deadline, end);
  return (
    <span {...stylex.props(s.trackCell)}>
      {HOURS.map(at => (
        <span key={at} {...stylex.props(s.gridLine(pct(at)))} />
      ))}
      {tube.tested === undefined && <span {...stylex.props(s.spare(pct(from), pct(Math.abs(deadline - end)), color))} />}
      {tube.holds.map((hold, i) => {
        // A bar that begins this minute still needs a sliver to be seen.
        const wide = Math.max(7, (hold.to ?? NOW) - hold.from);
        const room = (wide / DAY) * width;
        const word = STAGES[hold.stage].name;
        const isLast = i === tube.holds.length - 1;
        return (
          <span key={hold.stage} {...stylex.props(s.bar(pct(hold.from), pct(wide), HANDS[hold.stage]), i === 0 && s.barFirst, isLast && s.barLast)}>
            {room > word.length * 6.6 + 14 ? word : ''}
          </span>
        );
      })}
      {gap && <span {...stylex.props(s.hole(pct(gap.from), pct(gap.to - gap.from)), Boolean(tube.reason) && s.holeKnown)} />}
      <span {...stylex.props(s.nowLine(pct(NOW)))} />
      {tube.tested === undefined && <span {...stylex.props(s.goodUntil(pct(deadline), color))} />}
    </span>
  );
}

// ============= SIGNING =============

interface SignProps {
  tube: Tube;
  onClose: () => void;
  onSign: () => void;
}

function SignDialog({tube, onClose, onSign}: SignProps) {
  const from = tube.holds[tube.holds.length - 1];
  const to = STAGES[from.stage + 1];
  const [isSealed, setIsSealed] = useState(false);
  const [isMatched, setIsMatched] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);
  const [isTyped, setIsTyped] = useState(false);
  const pen = useRef(false);
  const isSigned = strokes.length > 0 || isTyped;

  const spot = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return \`\${(event.clientX - box.left).toFixed(1)} \${(event.clientY - box.top).toFixed(1)}\`;
  };
  const down = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pen.current = true;
    const place = spot(event);
    setIsTyped(false);
    setStrokes(list => [...list, \`M\${place}l0.1 0\`]);
  };
  const drag = (event: PointerEvent<SVGSVGElement>) => {
    if (!pen.current) return;
    const place = spot(event);
    setStrokes(list => [...list.slice(0, -1), \`\${list[list.length - 1]}L\${place}\`]);
  };
  const missing = !isSealed || !isMatched ? 'Check the tube first.' : !isSigned ? \`\${to.person} still has to sign.\` : '';

  return (
    <Dialog isOpen onOpenChange={onClose} width={440} purpose="form" aria-label="Sign for this tube">
      <DialogHeader title={\`Sign for \${tube.test.toLowerCase()}\`} subtitle={\`Tube \${idWord(tube.id)}, \${tube.person}\`} onOpenChange={onClose} />
      <div {...stylex.props(s.dialogBody)}>
        <div {...stylex.props(s.swap)}>
          <div {...stylex.props(s.swapSide(HANDS[from.stage]))}>
            <span {...stylex.props(s.name)}>{from.who}</span>
            <span {...stylex.props(s.note)}>{STAGES[from.stage].name}</span>
          </div>
          <Icon icon={ArrowRightIcon} size="sm" color="inherit" />
          <div {...stylex.props(s.swapSide(HANDS[from.stage + 1]))}>
            <span {...stylex.props(s.name)}>{to.person}</span>
            <span {...stylex.props(s.note)}>{to.name}</span>
          </div>
        </div>
        <div {...stylex.props(s.checks)}>
          <CheckboxInput label="The seal is unbroken" value={isSealed} onChange={setIsSealed} />
          <CheckboxInput label={\`The label says \${tube.person}\`} value={isMatched} onChange={setIsMatched} />
        </div>
        <div>
          <div {...stylex.props(s.padHead)}>
            <span {...stylex.props(s.name)}>{to.person} signs here</span>
            {isSigned ? (
              <Button
                label="Clear"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStrokes([]);
                  setIsTyped(false);
                }}
              />
            ) : (
              <Button label="Use saved" variant="ghost" size="sm" onClick={() => setIsTyped(true)} />
            )}
          </div>
          <svg role="img" aria-label={isSigned ? 'Signed' : 'Empty signature box'} onPointerDown={down} onPointerMove={drag} onPointerUp={() => (pen.current = false)} {...stylex.props(s.pad)}>
            <path d="M20 92H380" stroke="var(--color-border-emphasized)" />
            {strokes.map((d, i) => (
              <path key={i} d={d} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.250" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {isTyped && <path d={scrawl(to.person)} transform="translate(24 30) scale(2.400)" fill="none" stroke="var(--color-text-primary)" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        </div>
        <div {...stylex.props(s.checks)}>
          <Button label={\`Hand over at \${clock(NOW)}\`} variant="primary" size="lg" width="100%" isDisabled={missing !== ''} onClick={onSign} />
          {missing && <span {...stylex.props(s.note)}>{missing}</span>}
        </div>
      </div>
    </Dialog>
  );
}

// ============= DETAIL =============

interface DetailProps {
  tube: Tube;
  onBack?: () => void;
  onNext: () => void;
  onExplain: (reason: string) => void;
  onRedraw: () => void;
}

function Detail({tube, onBack, onNext, onExplain, onRedraw}: DetailProps) {
  const [reason, setReason] = useState('');
  const gap = gapOf(tube);
  const mood = moodOf(tube);
  const current = tube.holds[tube.holds.length - 1];
  const [low, high] = bandOf(tube);
  const peak = Math.max(...tempsOf(tube).map(one => one.t));
  const isOpenGap = gap !== null && !tube.reason;
  const top = useRef<HTMLDivElement>(null);
  const isOver = onBack !== undefined;
  // Opening over the rows keeps their scroll position, so start this page from its top.
  useEffect(() => {
    if (isOver) top.current?.scrollIntoView({block: 'start'});
  }, [isOver]);

  return (
    <div ref={top} {...stylex.props(s.detail)}>
      <div {...stylex.props(s.detailBody)}>
        {onBack && <Button label="All tubes" variant="ghost" size="sm" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} xstyle={s.back} />}
        <BigTube tube={tube} />
        <Heading level={2} xstyle={s.detailName}>
          {tube.test}
        </Heading>
        <p {...stylex.props(s.about)}>
          Drawn at {clock(drawn(tube))}. Good until {clock(drawn(tube) + tube.good)}.
        </p>
        {mood === 'late' && (
          <div {...stylex.props(s.alert)}>
            <span {...stylex.props(s.alertHead)}>{span(leftOf(tube))} too old.</span> Testing it now could give a wrong result. Ask the ward for a new draw.
          </div>
        )}

        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              Temperature
            </Heading>
            <span {...stylex.props(s.note, peak > high && s.ink('var(--lab-red)'))}>{peak > high + 0.3 ? \`Reached \${peak.toFixed(1)} °C\` : \`Stayed \${low} to \${high} °C\`}</span>
          </div>
          <TempChart tube={tube} />
        </section>

        <section {...stylex.props(s.section)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Who held it
          </Heading>
          <ol {...stylex.props(s.list)}>
            {tube.holds.map((hold, i) => {
              const isGapHere = gap !== null && i > 0 && tube.holds[i - 1].to === gap.from;
              return (
                <li key={hold.stage}>
                  {isGapHere && gap && (
                    <div {...stylex.props(s.gapRow)}>
                      <span {...stylex.props(s.gapDot, Boolean(tube.reason) && s.gapDotKnown)} />
                      <span {...stylex.props(s.thread)} />
                      <span>
                        <span {...stylex.props(s.name, isOpenGap && s.ink('var(--lab-red)'))}>Nobody for {span(gap.to - gap.from)}</span>
                        <span {...stylex.props(s.note)}>{tube.reason ? \`“\${tube.reason}”\` : \`\${clock(gap.from)} to \${clock(gap.to)}\`}</span>
                      </span>
                    </div>
                  )}
                  <div {...stylex.props(s.handoff)}>
                    <span {...stylex.props(s.handDot(HANDS[hold.stage]))} />
                    {i < tube.holds.length - 1 && <span {...stylex.props(s.thread)} />}
                    <span>
                      <span {...stylex.props(s.name)}>{hold.who}</span>
                      <span {...stylex.props(s.person)}>
                        {STAGES[hold.stage].name}, {clock(hold.from)}
                      </span>
                    </span>
                    <Signature name={hold.who} />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      <div {...stylex.props(s.next)}>
        {tube.tested !== undefined ? (
          <span {...stylex.props(s.about)}>Tested at {clock(tube.tested)}. Nothing left to do.</span>
        ) : tube.isRedrawn ? (
          <span {...stylex.props(s.about)}>The ward was asked for a new draw at {clock(NOW)}.</span>
        ) : mood === 'late' ? (
          <Button label="Ask for a new draw" variant="primary" size="lg" width="100%" onClick={onRedraw} />
        ) : isOpenGap ? (
          <>
            <TextArea label="Where was it?" placeholder="Left in the pickup box on 4B…" rows={2} width="100%" value={reason} onChange={setReason} />
            <Button label="Save what happened" variant="primary" size="lg" width="100%" isDisabled={reason.trim().length < 8} onClick={() => onExplain(reason.trim())} />
          </>
        ) : (
          <Button label={STAGES[current.stage].next} variant="primary" size="lg" width="100%" onClick={onNext} />
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

type View = 'all' | 'help' | 'open' | 'done';

const EMPTY: Record<View, string> = {
  all: 'No tube has that name or number.',
  help: 'Every open tube is on time and accounted for.',
  open: 'Nothing is on its way.',
  done: 'Nothing has been tested yet.',
};

function inView(tube: Tube, view: View): boolean {
  if (view === 'help') return needsHelp(tube);
  if (view === 'open') return tube.tested === undefined;
  return view === 'all' || tube.tested !== undefined;
}

export default function LabSampleChainOfCustody() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [tubes, setTubes] = useState(TUBES);
  const [selectedId, setSelectedId] = useState('482135');
  const [isOpen, setIsOpen] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [attach, width] = useWidth();

  const tube = tubes.find(one => one.id === selectedId)!;
  const words = query.trim().toLowerCase();
  const shown = tubes
    .filter(one => inView(one, view) && (!words || \`\${one.test} \${one.person} \${one.id} \${idWord(one.id)}\`.toLowerCase().includes(words)))
    .sort((a, b) => Number(a.tested !== undefined) - Number(b.tested !== undefined) || leftOf(a) - leftOf(b));
  const helpCount = tubes.filter(needsHelp).length;
  const openCount = tubes.filter(one => one.tested === undefined).length;

  const change = (patch: Partial<Tube>) => setTubes(list => list.map(one => (one.id === selectedId ? {...one, ...patch} : one)));
  const next = () => {
    const current = tube.holds[tube.holds.length - 1];
    if (current.stage < 3) {
      setIsSigning(true);
      return;
    }
    change({tested: NOW, holds: tube.holds.map(hold => (hold === current ? {...hold, to: NOW} : hold))});
  };
  const sign = () => {
    const current = tube.holds[tube.holds.length - 1];
    const stage = (current.stage + 1) as Stage;
    change({holds: [...tube.holds.slice(0, -1), {...current, to: NOW}, {stage, who: STAGES[stage].person, from: NOW}]});
    setIsSigning(false);
  };

  const detail = <Detail key={tube.id} tube={tube} onBack={hasEnd ? undefined : () => setIsOpen(false)} onNext={next} onExplain={reason => change({reason})} onRedraw={() => change({isRedrawn: true})} />;
  const hours = isPhone ? [0, 180, 600] : HOURS.filter(at => at % 120 === 0 && Math.abs(at - NOW) > 45);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Tube tracker
              </Heading>
              <span {...stylex.props(s.headerNote)}>{isPhone ? clock(NOW) : \`Thu, Apr 9, \${clock(NOW)}\`}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Tubes">
            {!hasEnd && isOpen ? (
              detail
            ) : (
              <div {...stylex.props(s.board)}>
                <div {...stylex.props(s.tools)}>
                  <SegmentedControl label="Show" value={view} onChange={value => setView(value as View)} layout={isPhone ? 'fill' : 'hug'}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="help" label={\`At risk \${helpCount}\`} />
                    <SegmentedControlItem value="open" label={\`Open \${openCount}\`} />
                    {isPhone ? null : <SegmentedControlItem value="done" label="Tested" />}
                  </SegmentedControl>
                  <div {...stylex.props(s.search)}>
                    <TextInput label="Find a tube" isLabelHidden placeholder="Name, test or number" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
                  </div>
                </div>
                <div {...stylex.props(s.axisRow)}>
                  <div ref={attach} {...stylex.props(s.axis)}>
                    {hours.map(at => (
                      <span key={at} {...stylex.props(s.hour(pct(at)), at !== 0 && s.hourMid, at === DAY && s.hourEnd)}>
                        {hourWord(at)}
                      </span>
                    ))}
                    <span {...stylex.props(s.nowFlag(pct(NOW)))}>{clock(NOW)}</span>
                  </div>
                </div>
                {shown.length === 0 ? (
                  <EmptyState title={words ? 'No match' : 'All clear'} description={words ? EMPTY.all : EMPTY[view]} actions={<Button label="Show all tubes" variant="secondary" onClick={() => {
                    setView('all');
                    setQuery('');
                  }} />} />
                ) : (
                  <ul {...stylex.props(s.list)}>
                    {shown.map(one => (
                      <li key={one.id}>
                        <button
                          type="button"
                          aria-current={(hasEnd && one.id === selectedId) || undefined}
                          onClick={() => {
                            setSelectedId(one.id);
                            setIsOpen(true);
                          }}
                          {...stylex.props(s.row, hasEnd && one.id === selectedId && s.rowOn)}
                        >
                          <span {...stylex.props(s.who)}>
                            <TubeGlyph cap={one.cap} />
                            <span>
                              <span {...stylex.props(s.name)}>{one.test}</span>
                              <span {...stylex.props(s.person)}>{one.person}</span>
                            </span>
                          </span>
                          <Track tube={one} width={width} />
                          <span {...stylex.props(s.left, s.ink(MOOD_INK[moodOf(one)]))}>{leftWord(one)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div {...stylex.props(s.legend)}>
                  {STAGES.map((stage, i) => (
                    <span key={stage.name} {...stylex.props(s.legendItem)}>
                      <span {...stylex.props(s.swatch(HANDS[i]))} />
                      {stage.name}
                    </span>
                  ))}
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatchHole)} />
                    Nobody signed
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatchEnd)} />
                    Good until
                  </span>
                </div>
              </div>
            )}
            {isSigning && <SignDialog tube={tube} onClose={() => setIsSigning(false)} onSign={sign} />}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={400} padding={0} label="Chosen tube">
              {detail}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};