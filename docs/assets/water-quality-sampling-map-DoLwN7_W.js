var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Water Quality Sampling Map: nine sampling sites on one river, every two weeks.
 *
 * Frame: LayoutHeader (mark, river, sampling day) | LayoutContent: measure tabs,
 * the river drawn from headwater to mouth and colored by result, the same reading
 * plotted by distance downstream, then the lab log | LayoutPanel end 360: one
 * site, with a gauge for each measure and the warning sign.
 *
 * One table of results feeds the river color, the downstream plot, the gauges
 * and the log. Entering the result the lab still owes recolors the river below
 * that site, and posting a warning puts a sign on the map.
 *
 * Responsive contract:
 * - >=1100px: river and site side by side.
 * - <1100px: the site moves under the plot, before the log.
 * - <640px: the river turns to run down the screen; the log drops who and when.
 *
 * Container policy: hairlines between regions, no cards.
 *
 * Color policy: deep teal for actions. River blue is fine, amber is close to the
 * limit, crimson is over; site markers also change shape.
 *
 * Fixture policy: fixed results for eight sampling days, April to July 2026.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronLeftIcon, ChevronRightIcon, TriangleAlertIcon} from 'lucide-react';

// ============= MEASURES =============

type Measure = 'ecoli' | 'nitrate' | 'oxygen' | 'cloud' | 'ph';

interface MeasureInfo {
  name: string;
  /** Full name in a sentence. */
  long: string;
  unit: string;
  min?: number;
  max?: number;
  /** Ends of the gauge and the plot. */
  scale: [number, number];
  digits: number;
  why: string;
}

const MEASURES: Record<Measure, MeasureInfo> = {
  ecoli: {name: 'E. coli', long: 'E. coli', unit: 'per 100 mL', max: 320, scale: [0, 960], digits: 0, why: 'Bacteria from sewage or livestock. Above 320 people shouldn’t swim.'},
  nitrate: {name: 'Nitrate', long: 'Nitrate', unit: 'mg/L', max: 10, scale: [0, 20], digits: 1, why: 'Washes off fertilized fields. Above 10 it isn’t safe to drink.'},
  oxygen: {name: 'Oxygen', long: 'Dissolved oxygen', unit: 'mg/L', min: 5, scale: [0, 12], digits: 1, why: 'Below 5 trout and mayflies start to die.'},
  cloud: {name: 'Cloudiness', long: 'Cloudiness', unit: 'NTU', max: 25, scale: [0, 80], digits: 0, why: 'Mud in the water. Above 25 it smothers fish eggs.'},
  ph: {name: 'pH', long: 'pH', unit: '', min: 6.5, max: 8.5, scale: [5, 10], digits: 1, why: 'River life does best between 6.5 and 8.5.'},
};

const MEASURE_IDS = Object.keys(MEASURES) as Measure[];

type State = 'fine' | 'near' | 'over' | 'waiting';

function stateOf(measure: Measure, value: number | null): State {
  if (value === null) return 'waiting';
  const {min, max} = MEASURES[measure];
  if ((max !== undefined && value > max) || (min !== undefined && value < min)) return 'over';
  if (measure === 'ph') return value > 8.2 || value < 6.8 ? 'near' : 'fine';
  if (max !== undefined && value > max * 0.8) return 'near';
  if (min !== undefined && value < min * 1.2) return 'near';
  return 'fine';
}

// ============= RIVER =============

type Spot = [number, number];

interface Site {
  id: string;
  name: string;
  /** In a 1000 by 460 drawing, source on the left. */
  spot: Spot;
  /** Miles from the source, or null for a side stream. */
  mile: number | null;
  /** Where the name sits on a wide map. */
  label: 'above' | 'below' | 'left';
  about: string;
  crew: string;
  taken: string;
  /** Results on the latest day. */
  base: Record<Measure, number>;
}

const SITES: Site[] = [
  {id: 'A1', name: 'Headwater', spot: [86, 120], mile: 1, label: 'below', about: 'Spring-fed, no roads or farms upstream. The clean water everything else is compared with.', crew: 'Noor', taken: '7:05 AM', base: {ecoli: 22, nitrate: 0.8, oxygen: 9.8, cloud: 2, ph: 7.1}},
  {id: 'A2', name: 'Mill bridge', spot: [262, 186], mile: 6, label: 'above', about: 'Forty feet below the old mill dam, on the left bank.', crew: 'Noor', taken: '7:48 AM', base: {ecoli: 64, nitrate: 1.6, oxygen: 9.1, cloud: 5, ph: 7.3}},
  {id: 'F1', name: 'Fox Brook', spot: [300, 352], mile: null, label: 'below', about: 'Drains 900 acres of corn and a dairy before it joins the river.', crew: 'Noor', taken: '8:20 AM', base: {ecoli: 610, nitrate: 11.8, oxygen: 6.2, cloud: 31, ph: 7.6}},
  {id: 'A3', name: 'Ford Lane', spot: [452, 232], mile: 11, label: 'above', about: 'Half a mile below Fox Brook, where the two waters have mixed.', crew: 'Noor', taken: '8:41 AM', base: {ecoli: 410, nitrate: 6.2, oxygen: 7.4, cloud: 18, ph: 7.5}},
  {id: 'A4', name: 'Town beach', spot: [582, 176], mile: 15, label: 'above', about: 'Swimming area. Sampled at knee depth beside the lifeguard stand.', crew: 'Elias', taken: '9:02 AM', base: {ecoli: 285, nitrate: 4.9, oxygen: 7.1, cloud: 12, ph: 7.6}},
  {id: 'A5', name: 'Below the plant', spot: [702, 244], mile: 19, label: 'below', about: 'Three hundred feet below the outfall of the sewage treatment plant.', crew: 'Elias', taken: '9:26 AM', base: {ecoli: 540, nitrate: 7.7, oxygen: 4.6, cloud: 16, ph: 7.2}},
  {id: 'Q1', name: 'Quarry Run', spot: [768, 76], mile: null, label: 'left', about: 'Comes off the limestone quarry. Turns gray after rain.', crew: 'Elias', taken: '9:50 AM', base: {ecoli: 48, nitrate: 1.1, oxygen: 8.9, cloud: 44, ph: 8.9}},
  {id: 'A6', name: 'Delta road', spot: [836, 232], mile: 25, label: 'above', about: 'Last bridge before the marsh. Tide reaches here in spring.', crew: 'Elias', taken: '10:15 AM', base: {ecoli: 230, nitrate: 5.1, oxygen: 6.3, cloud: 27, ph: 8}},
  {id: 'A7', name: 'River mouth', spot: [932, 330], mile: 30, label: 'below', about: 'Taken from the harbor master’s jetty on the outgoing tide.', crew: 'Elias', taken: '10:44 AM', base: {ecoli: 160, nitrate: 4.2, oxygen: 7, cloud: 19, ph: 7.8}},
];

const SITE_BY_ID = new Map(SITES.map(site => [site.id, site]));

/** Lengths of water that take the color of the site at their head. */
interface Reach {
  site: string;
  spots: Spot[];
  width: number;
}

const REACHES: Reach[] = [
  {site: 'F1', width: 6, spots: [[128, 418], [206, 400], [300, 352], [346, 292], [392, 246]]},
  {site: 'Q1', width: 5, spots: [[842, 14], [800, 40], [768, 76], [768, 140], [786, 212], [778, 238]]},
  {site: 'A1', width: 6, spots: [[14, 82], [86, 120], [146, 118], [204, 158], [262, 186]]},
  {site: 'A2', width: 8, spots: [[262, 186], [312, 206], [348, 238], [392, 246]]},
  {site: 'A3', width: 11, spots: [[392, 246], [452, 232], [510, 200], [582, 176]]},
  {site: 'A4', width: 12, spots: [[582, 176], [632, 172], [658, 206]]},
  {site: 'A5', width: 14, spots: [[658, 206], [702, 244], [742, 250], [778, 238]]},
  {site: 'A6', width: 16, spots: [[778, 238], [836, 232], [882, 268], [932, 330]]},
  {site: 'A7', width: 20, spots: [[932, 330], [962, 374], [1000, 410], [1040, 440]]},
];

const PLANT: Spot = [656, 252];
const PLANT_MILE = 17.6;
const JOINS = [
  {name: 'Fox Brook', mile: 9.4},
  {name: 'Quarry Run', mile: 22.4},
];

function smooth(spots: Spot[]): Spot[] {
  const found: Spot[] = [];
  const steps = 12;
  for (let i = 0; i < spots.length - 1; i++) {
    const [a, b, c, d] = [spots[Math.max(0, i - 1)], spots[i], spots[i + 1], spots[Math.min(spots.length - 1, i + 2)]];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      found.push([at(0), at(1)]);
    }
  }
  found.push(spots[spots.length - 1]);
  return found;
}

// ============= SAMPLING DAYS =============

const DAYS = ['Apr 2', 'Apr 16', 'Apr 30', 'May 14', 'May 28', 'Jun 11', 'Jun 25', 'Jul 9'];
const LATEST = DAYS.length - 1;
/** Rain washes more off the land: 1 is an ordinary summer day. */
const RUNOFF = [0.5, 0.62, 1.55, 0.84, 0.5, 0.66, 0.9, 1];
const RAIN = ['', '', 'Heavy rain the night before', '', '', '', 'Light rain', ''];

function pastValue(site: Site, measure: Measure, day: number): number {
  const base = site.base[measure];
  if (day === LATEST) return base;
  const drift = 1 + (((day * 7 + site.spot[0]) % 11) - 5) / 60;
  const digits = MEASURES[measure].digits;
  const raw = measure === 'oxygen' ? base + (1 - RUNOFF[day]) * 1.6 : measure === 'ph' ? base + (RUNOFF[day] - 1) * 0.25 : base * RUNOFF[day] * drift;
  return Number(raw.toFixed(digits));
}

/** The lab still owes the beach result on the latest day. */
const OWED = {site: 'A4', measure: 'ecoli' as Measure};

type Entered = number | null;

function valueAt(site: Site, measure: Measure, day: number, entered: Entered): number | null {
  if (day === LATEST && site.id === OWED.site && measure === OWED.measure) return entered;
  return pastValue(site, measure, day);
}

// ============= WORDS =============

function show(measure: Measure, value: number | null): string {
  if (value === null) return 'Waiting';
  return value.toFixed(MEASURES[measure].digits);
}

function limitWords(measure: Measure): string {
  const {min, max, unit} = MEASURES[measure];
  const tail = unit ? \` \${unit}\` : '';
  if (min !== undefined && max !== undefined) return \`\${min} to \${max}\${tail}\`;
  return min !== undefined ? \`at least \${min}\${tail}\` : \`up to \${max}\${tail}\`;
}

function verdict(site: Site, day: number, entered: Entered): {text: string; state: State} {
  const over = MEASURE_IDS.filter(measure => stateOf(measure, valueAt(site, measure, day, entered)) === 'over');
  const waiting = MEASURE_IDS.filter(measure => valueAt(site, measure, day, entered) === null);
  if (over.length > 0) return {state: 'over', text: \`\${over.map((measure, i) => (i === 0 || measure === 'ecoli' || measure === 'ph' ? MEASURES[measure].long : MEASURES[measure].long.toLowerCase())).join(' and ')} \${over.length === 1 ? 'is' : 'are'} past the limit.\`};
  if (waiting.length > 0) return {state: 'waiting', text: \`The lab still owes the \${MEASURES[waiting[0]].long} result.\`};
  return {state: 'fine', text: 'Every result is within limits.'};
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0B5F6B, #7FD3E0)',
  '--color-text-accent': 'light-dark(#0B5F6B, #7FD3E0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #03262C)',
  '--color-accent-muted': 'light-dark(#E4F2F3, #14323A)',
  '--color-background-body': 'light-dark(#FFFFFF, #101415)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101415)',
  '--color-text-secondary': 'light-dark(#54616A, #A1ADB4)',
  '--wat-ground': 'light-dark(#F1F3EA, #161B18)',
  '--wat-basin': 'light-dark(#E6EBDA, #1D2420)',
  '--wat-line': 'light-dark(#D3DAC2, #2C352E)',
  '--wat-field': 'light-dark(#E9DFB4, #37341F)',
  '--wat-town': 'light-dark(#CFCDC2, #3E433F)',
  '--wat-wood': 'light-dark(#C3D3AE, #2C3D2E)',
  '--wat-rock': 'light-dark(#D8D5CC, #34383A)',
  '--wat-sea': 'light-dark(#CBE2EC, #0D2530)',
  '--wat-fine': 'light-dark(#2F86C4, #58ADE6)',
  '--wat-near': 'light-dark(#D9890B, #F0B03E)',
  '--wat-over': 'light-dark(#C0233F, #FF7F92)',
  '--wat-waiting': 'light-dark(#7D8B94, #83919A)',
  '--wat-over-ink': 'light-dark(#B01C37, #FF97A6)',
  '--wat-near-ink': 'light-dark(#8A5400, #F3BD5E)',
  '--wat-safe': 'light-dark(#D6EAF5, #17313F)',
  '--wat-track': 'light-dark(#EBEDEE, #262C2F)',
  '--wat-halo': 'light-dark(rgba(255, 255, 255, 0.9), rgba(12, 16, 17, 0.86))',
} as CSSProperties;

const STATE_INK: Record<State, string> = {fine: 'var(--wat-fine)', near: 'var(--wat-near)', over: 'var(--wat-over)', waiting: 'var(--wat-waiting)'};
const STATE_TEXT: Record<State, string> = {fine: 'var(--color-text-primary)', near: 'var(--wat-near-ink)', over: 'var(--wat-over-ink)', waiting: 'var(--color-text-secondary)'};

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
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  day: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0},
  dayWord: {minWidth: 60, textAlign: 'center', fontSize: 15, lineHeight: '20px', fontWeight: 600},

  // ---- measures ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  tabs: {paddingInline: {default: 16, [PHONE]: 8}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', minWidth: 0},
  why: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, margin: 0, paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 12, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  whyCount: {fontWeight: 600},

  // ---- map ----
  map: {position: 'relative', flexGrow: 1, flexShrink: 0, height: {default: 372, [PHONE]: 520}, backgroundColor: 'var(--wat-ground)', overflow: 'hidden'},
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  site: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    transform: 'translate(-50%, -50%)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  siteAt: (left: number, top: number) => ({left, top}),
  siteOn: {zIndex: 2},
  tag: {
    position: 'absolute',
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    paddingInline: 7,
    paddingBlock: 1,
    borderRadius: 6,
    backgroundColor: 'var(--wat-halo)',
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  tagOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', zIndex: 2},
  tagAbove: {transform: 'translate(-50%, -100%)'},
  tagBelow: {transform: 'translate(-50%, 0)'},
  tagRight: {transform: 'translate(0, -50%)'},
  tagLeft: {transform: 'translate(-100%, -50%)'},
  tagValue: {fontWeight: 700},
  ink: (color: string) => ({color}),
  legend: {position: 'absolute', insetInlineStart: {default: 20, [PHONE]: 'auto'}, insetInlineEnd: {default: 'auto', [PHONE]: 12}, insetBlockEnd: {default: 16, [PHONE]: 12}, display: 'grid', gap: 3, margin: 0, padding: 0, listStyle: 'none', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- downstream ----
  section: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sectionHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  plot: {marginBlockStart: 6, height: 176},

  // ---- log ----
  table: {width: '100%', marginBlockStart: 8, marginBlockEnd: 24, borderCollapse: 'collapse', fontSize: 14, lineHeight: '20px'},
  th: {paddingBlock: 6, paddingInlineEnd: 12, fontSize: 13, fontWeight: 400, textAlign: 'start', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  td: {height: 44, paddingInlineEnd: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', whiteSpace: 'nowrap'},
  num: {textAlign: 'end'},
  last: {paddingInlineEnd: 0},
  wide: {display: {default: 'table-cell', [PHONE]: 'none'}},
  link: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', textDecorationLine: {default: 'none', ':hover': 'underline'}, borderRadius: 3, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  bold: {fontWeight: 600},

  // ---- site ----
  side: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20, borderTopWidth: {default: 0, [NO_END]: 1}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sideInner: {maxWidth: {default: 'none', [NO_END]: 560}},
  name: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},
  about: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  verdict: {margin: 0, marginBlockStart: 14, fontSize: 15, lineHeight: '21px', fontWeight: 600, textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
  gauges: {margin: 0, marginBlockStart: 18, padding: 0, listStyle: 'none'},
  gauge: {
    display: 'block',
    width: 'calc(100% + 24px)',
    marginInline: -12,
    paddingInline: 12,
    paddingBlock: 9,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  gaugeOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  gaugeHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 14, lineHeight: '20px'},
  gaugeName: {fontWeight: 600},
  gaugeTrack: {position: 'relative', display: 'block', height: 10, marginBlockStart: 6, marginBlockEnd: 5, borderRadius: 3, backgroundColor: 'var(--wat-track)'},
  gaugeSafe: (left: string, width: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width, borderRadius: 3, backgroundColor: 'var(--wat-safe)'}),
  gaugeMark: (left: string, ink: string) => ({insetInlineStart: left, backgroundColor: ink}),
  gaugeMarkBase: {position: 'absolute', insetBlock: -3, width: 5, marginInlineStart: -2.5, borderRadius: 2.5, boxShadow: '0 0 0 2px var(--color-background-body)'},
  history: {marginBlockStart: 20, paddingBlockStart: 18, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 5, height: 84, marginBlockStart: 10, position: 'relative'},
  barHit: {
    display: 'flex',
    alignItems: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 3,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  bar: (height: string, ink: string) => ({width: '100%', height, backgroundColor: ink, borderRadius: '3px 3px 0 0'}),
  barDim: {opacity: 0.45},
  limit: (bottom: string) => ({position: 'absolute', insetInline: 0, insetBlockEnd: bottom, borderTopWidth: 1.5, borderTopStyle: 'dashed', borderTopColor: 'var(--color-text-primary)', pointerEvents: 'none'}),
  barEnds: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 5, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},

  // ---- result form ----
  form: {display: 'grid', gap: 12, paddingInline: 16, paddingBlockStart: 8},
  dialogHead: {paddingInline: 16, paddingBlockStart: 16, paddingBlockEnd: 4},
  dialogActions: {display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 16},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8 5.500c0 5 6 5.500 6 10v7M20 5.500c0 5-6 5.500-6 10" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="14" cy="15.500" r="2.900" fill="var(--color-accent)" stroke="var(--color-on-accent)" strokeWidth="1.900" />
    </svg>
  );
}

/** Round when fine, a diamond when close, a square when over, hollow when waiting. */
function SiteMarker({state, isOn, size}: {state: State; isOn: boolean; size: number}) {
  const ink = STATE_INK[state];
  const paper = 'var(--color-background-surface)';
  return (
    <svg width={size} height={size} viewBox="-15 -15 30 30" aria-hidden="true">
      {isOn && <circle r="14" fill="var(--color-accent)" opacity="0.22" />}
      {state === 'fine' && <circle r="7.500" fill={ink} stroke={paper} strokeWidth="2.500" />}
      {state === 'near' && <path d="M0-10 10 0 0 10-10 0z" fill={ink} stroke={paper} strokeWidth="2.500" strokeLinejoin="round" />}
      {state === 'over' && (
        <>
          <rect x="-8" y="-8" width="16" height="16" rx="3" fill={ink} stroke={paper} strokeWidth="2.500" />
          <path d="M0-4v4.500M0 3.800v.200" stroke={paper} strokeWidth="2.200" strokeLinecap="round" />
        </>
      )}
      {state === 'waiting' && <circle r="7" fill={paper} stroke={ink} strokeWidth="3" />}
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

const BASIN: Spot[] = [[30, 40], [180, 28], [360, 70], [560, 60], [690, 20], [860, 4], [930, 90], [980, 220], [990, 320], [900, 400], [720, 360], [560, 330], [420, 410], [220, 446], [70, 440], [40, 330], [60, 210], [30, 40]];
/** One height line on the hill the river starts from. */
function contour(radius: number, step: number): Spot[] {
  return Array.from({length: 60}, (_, i): Spot => {
    const angle = (i / 60) * Math.PI * 2;
    const wobble = 1 + Math.sin(angle * 2 + 1) * 0.14 + Math.sin(angle * 3 + 2) * 0.08;
    return [176 + step * 6 + Math.cos(angle) * radius * wobble, 98 - step * 3 + Math.sin(angle) * radius * wobble * 0.46];
  });
}

const WOODS: Spot[] = Array.from({length: 58}, (_, i): Spot => [44 + ((i * 53) % 236), 34 + ((i * 37) % 60) + ((i * 53) % 236) * 0.12]);
const FIELDS: [number, number, number, number][] = [[150, 300, 70, 44], [226, 276, 54, 50], [96, 352, 78, 36], [190, 410, 90, 26], [352, 340, 62, 40], [74, 300, 60, 40]];
const HOUSES: Spot[] = Array.from({length: 30}, (_, i): Spot => [512 + ((i * 29) % 130), 88 + ((i * 17) % 62)]);

interface RiverProps {
  measure: Measure;
  day: number;
  entered: Entered;
  signs: Set<string>;
  selectedId: string;
  onSelect: (id: string) => void;
}

function River({measure, day, entered, signs, selectedId, onSelect}: RiverProps) {
  const [attach, width, height] = useSize();
  const isTurned = width < 560;
  // On a phone the source goes to the top and the river runs down.
  const place = ([x, y]: Spot): Spot => (isTurned ? [((470 - y) / 480) * width, (x / 1000) * (height - 30) + 10] : [(x / 1000) * width, (y / 460) * height]);
  const trace = (spots: Spot[]) =>
    spots
      .map(place)
      .map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`)
      .join('');
  const bulk = isTurned ? 0.72 : Math.min(1.2, width / 840);
  const reading = (id: string) => valueAt(SITE_BY_ID.get(id)!, measure, day, entered);
  const [plantX, plantY] = place(PLANT);

  return (
    <div ref={attach} {...stylex.props(s.map)} role="group" aria-label="Map of the river, colored by result">
      {width > 0 && (
        <>
          <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
            <path d={\`\${trace(smooth(BASIN))}Z\`} fill="var(--wat-basin)" stroke="var(--wat-line)" strokeWidth="1.500" strokeDasharray="6 5" />
            {[150, 118, 86, 54].map((radius, k) => (
              <path key={radius} d={\`\${trace(contour(radius, k))}Z\`} fill="none" stroke="var(--wat-line)" strokeWidth="1.250" />
            ))}
            <path d={\`\${trace(smooth([[1080, 270], [968, 318], [930, 372], [950, 430], [900, 500], [1080, 520]]))}Z\`} fill="var(--wat-sea)" />
            {FIELDS.map(([x, y, w, h], i) => {
              const [a, b] = [place([x, y]), place([x + w, y + h])];
              const [left, top] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
              const [wide, tall] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
              return (
                <g key={i}>
                  <rect x={left} y={top} width={wide} height={tall} rx="3" fill="var(--wat-field)" />
                  <path d={Array.from({length: 4}, (_, j) => \`M\${left + 4} \${top + ((j + 1) * tall) / 5}h\${Math.max(0, wide - 8)}\`).join('')} stroke="var(--wat-line)" />
                </g>
              );
            })}
            {WOODS.map((spot, i) => {
              const [x, y] = place(spot);
              return <path key={i} d={\`M\${x} \${y - 6}l4.500 8h-9z\`} fill="var(--wat-wood)" />;
            })}
            {HOUSES.map((spot, i) => {
              const [x, y] = place(spot);
              return <rect key={i} x={x - 3} y={y - 3} width={5 + (i % 3) * 2} height="6" rx="1" fill="var(--wat-town)" />;
            })}
            {[[824, 46], [806, 70], [846, 72], [828, 96]].map(([qx, qy], i) => {
              const [x, y] = place([qx, qy]);
              return <path key={i} d={\`M\${x - 8} \${y + 5}l5-10 7 2 5 8z\`} fill="var(--wat-rock)" stroke="var(--wat-line)" />;
            })}

            {REACHES.map(reach => (
              <path key={\`edge-\${reach.site}\`} d={trace(smooth(reach.spots))} fill="none" stroke="var(--wat-basin)" strokeWidth={reach.width * bulk + 5} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {REACHES.map(reach => {
              const state = stateOf(measure, reading(reach.site));
              return <path key={reach.site} d={trace(smooth(reach.spots))} fill="none" stroke={STATE_INK[state]} strokeWidth={reach.width * bulk} strokeLinecap="round" strokeLinejoin="round" />;
            })}

            <g transform={\`translate(\${plantX} \${plantY})\`}>
              <path d={isTurned ? 'M0 0L18-2' : 'M0 0L4-34'} stroke="var(--color-text-secondary)" strokeWidth="2" strokeDasharray="3 3" />
              <rect x="-12" y="-9" width="24" height="18" rx="3" fill="var(--color-background-surface)" stroke="var(--color-text-secondary)" strokeWidth="1.500" />
              <circle cx="-5" cy="0" r="4" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" />
              <circle cx="5" cy="0" r="4" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" />
              {!isTurned && (
                <text x="-19" y="5" fontSize="13" textAnchor="end" fill="var(--color-text-secondary)">
                  Treatment plant
                </text>
              )}
            </g>
            {!isTurned && (
              <g fontSize="13" fill="var(--color-text-secondary)">
                <text x={place([92, 292])[0]} y={place([92, 292])[1]}>
                  Farmland
                </text>
                <text x={place([850, 58])[0] + 16} y={place([850, 58])[1]}>
                  Quarry
                </text>
              </g>
            )}
          </svg>

          {SITES.map(site => {
            const value = reading(site.id);
            const state = stateOf(measure, value);
            const isOn = site.id === selectedId;
            const [x, y] = place(site.spot);
            const isAbove = site.label === 'above';
            const isBeside = isTurned || site.label === 'left';
            const toLeft = isTurned ? x > width * 0.62 : isBeside;
            const tagX = isBeside ? (toLeft ? x - 17 : x + 17) : x;
            const tagY = isBeside ? y : isAbove ? y - 17 : y + 17;
            return (
              <div key={site.id}>
                <span {...stylex.props(s.tag, s.siteAt(isBeside ? tagX : Math.max(62, Math.min(width - 66, tagX)), tagY), !isBeside && isAbove && s.tagAbove, !isBeside && !isAbove && s.tagBelow, toLeft && s.tagLeft, isBeside && !toLeft && s.tagRight, isOn && s.tagOn)} aria-hidden="true">
                  {signs.has(site.id) && (
                    <span style={{alignSelf: 'center', display: 'inline-flex'}}>
                      <Icon icon={TriangleAlertIcon} size="xsm" />
                    </span>
                  )}
                  {site.name}
                  <span {...stylex.props(s.tagValue, !isOn && s.ink(STATE_TEXT[state]))}>{value === null ? '?' : show(measure, value)}</span>
                </span>
                <button type="button" aria-pressed={isOn} aria-label={\`\${site.name}, \${MEASURES[measure].long} \${show(measure, value)}\${signs.has(site.id) ? ', warning posted' : ''}\`} onClick={() => onSelect(site.id)} {...stylex.props(s.site, s.siteAt(x, y), isOn && s.siteOn)}>
                  <SiteMarker state={state} isOn={isOn} size={34} />
                </button>
              </div>
            );
          })}
          <ul {...stylex.props(s.legend)} aria-label="Colors">
            {(['fine', 'near', 'over'] as State[]).map(state => (
              <li key={state} {...stylex.props(s.legendItem)}>
                <SiteMarker state={state} isOn={false} size={18} />
                {{fine: 'Within limit', near: 'Close to it', over: 'Past it', waiting: ''}[state]}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

interface DownstreamProps {
  measure: Measure;
  day: number;
  entered: Entered;
  selectedId: string;
  onSelect: (id: string) => void;
}

function Downstream({measure, day, entered, selectedId, onSelect}: DownstreamProps) {
  const [attach, width] = useSize();
  const info = MEASURES[measure];
  const height = 176;
  const isTight = width < 560;
  const sites = SITES.filter(site => site.mile !== null);
  const values = sites.map(site => valueAt(site, measure, day, entered));
  const left = 34;
  const [low, high] = [info.scale[0], Math.max(info.scale[1] * (measure === 'ecoli' ? 0.72 : measure === 'cloud' ? 0.6 : 1), ...values.map(value => (value ?? 0) * 1.1))];
  const x = (mile: number) => left + (mile / 31) * (width - left - 14);
  const y = (value: number) => height - 26 - ((value - low) / (high - low)) * (height - 50);
  const known = sites.map((site, i) => ({site, value: values[i]})).filter((one): one is {site: Site; value: number} => one.value !== null);
  const safeTop = y(info.max ?? high);
  const safeBottom = y(info.min ?? low);
  return (
    <div ref={attach} {...stylex.props(s.plot)}>
      {width > 0 && (
        <svg width={width} height={height} style={{display: 'block', fontFamily: 'inherit', overflow: 'visible'}} role="group" aria-label={\`\${info.long} by miles from the source\`}>
          <rect x={left} y={safeTop} width={width - left} height={safeBottom - safeTop} fill="var(--wat-safe)" opacity="0.75" />
          {[info.min, info.max].map(limit =>
            limit === undefined ? null : (
              <g key={limit}>
                <path d={\`M\${left} \${y(limit)}H\${width}\`} stroke="var(--color-text-primary)" strokeDasharray="4 4" />
                <text x={left - 7} y={y(limit) + 4} fontSize="12" fontWeight="600" textAnchor="end" fill="var(--color-text-primary)">
                  {limit}
                </text>
              </g>
            ),
          )}
          {[...JOINS, {name: 'Plant outfall', mile: PLANT_MILE}].map(join => (
            <g key={join.name}>
              <path d={\`M\${x(join.mile)} 18V\${height - 26}\`} stroke="var(--color-border-emphasized)" strokeDasharray="2 3" />
              <text x={x(join.mile)} y="11" fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
                {isTight ? join.name.split(' ')[0] : join.name}
              </text>
            </g>
          ))}
          <path d={\`M\${left} \${height - 26}H\${width}\`} stroke="var(--color-border-emphasized)" />
          {[0, 10, 20, 30].map(mile => (
            <text key={mile} x={x(mile)} y={height - 8} fontSize="12" textAnchor={mile === 0 ? 'start' : mile === 30 ? 'end' : 'middle'} fill="var(--color-text-secondary)">
              {mile === 0 ? 'Source' : \`\${mile} mi\`}
            </text>
          ))}
          <path d={known.map(({site, value}, i) => \`\${i ? 'L' : 'M'}\${x(site.mile!)} \${y(value)}\`).join('')} fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.750" strokeLinejoin="round" />
          {sites.map((site, i) => {
            const value = values[i];
            const state = stateOf(measure, value);
            const top = value === null ? height - 26 : y(value);
            const isOn = site.id === selectedId;
            return (
              <g key={site.id} onClick={() => onSelect(site.id)} style={{cursor: 'pointer'}}>
                <title>{\`\${site.name}: \${show(measure, value)} \${info.unit}\`}</title>
                <circle cx={x(site.mile!)} cy={top} r="16" fill="transparent" />
                <g transform={\`translate(\${x(site.mile!) - 13} \${top - 13})\`}>
                  <SiteMarker state={state} isOn={isOn} size={26} />
                </g>
                {isOn && (
                  <text x={x(site.mile!)} y={top - 14} fontSize="13" fontWeight="700" textAnchor="middle" fill={STATE_TEXT[state]} stroke="var(--wat-halo)" strokeWidth="4" paintOrder="stroke">
                    {value === null ? 'Waiting' : show(measure, value)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function Gauge({measure, value}: {measure: Measure; value: number | null}) {
  const info = MEASURES[measure];
  const [low, high] = info.scale;
  const share = (at: number) => \`\${Math.max(0, Math.min(100, ((at - low) / (high - low)) * 100))}%\`;
  const from = info.min ?? low;
  const to = info.max ?? high;
  return (
    <span {...stylex.props(s.gaugeTrack)}>
      <span {...stylex.props(s.gaugeSafe(share(from), \`\${((to - from) / (high - low)) * 100}%\`))} />
      {value !== null && <span {...stylex.props(s.gaugeMarkBase, s.gaugeMark(share(value), STATE_INK[stateOf(measure, value)]))} />}
    </span>
  );
}

// ============= PAGE =============

export default function WaterQualitySamplingMap() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [measure, setMeasure] = useState<Measure>('ecoli');
  const [day, setDay] = useState(LATEST);
  const [siteId, setSiteId] = useState('A4');
  const [entered, setEntered] = useState<Entered>(null);
  const [signs, setSigns] = useState<Set<string>>(new Set(['F1']));
  const [isEntering, setIsEntering] = useState(false);
  const [draft, setDraft] = useState('');

  const site = SITE_BY_ID.get(siteId)!;
  const info = MEASURES[measure];
  const finding = verdict(site, day, entered);
  const isLatest = day === LATEST;
  const over = useMemo(() => SITES.filter(one => stateOf(measure, valueAt(one, measure, day, entered)) === 'over'), [measure, day, entered]);
  const hasSign = signs.has(site.id);
  const typed = Number(draft);
  const isValid = draft.trim() !== '' && Number.isFinite(typed) && typed >= 0 && typed <= 5000;

  const toggleSign = () => {
    const next = new Set(signs);
    if (hasSign) next.delete(site.id);
    else next.add(site.id);
    setSigns(next);
  };
  const save = () => {
    if (!isValid) return;
    setEntered(Math.round(typed));
    setSiteId(OWED.site);
    setMeasure(OWED.measure);
    setIsEntering(false);
    setDraft('');
  };

  const history = DAYS.map((_, i) => valueAt(site, measure, i, entered));
  const tallest = Math.max((info.max ?? info.min ?? 1) * 1.25, ...history.map(value => value ?? 0));

  const panel = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideInner)}>
        <Heading level={2} xstyle={s.name}>
          {site.name}
        </Heading>
        <p {...stylex.props(s.about)}>{site.about}</p>
        <p {...stylex.props(s.verdict, s.ink(STATE_TEXT[finding.state]))} aria-live="polite">
          {finding.text}
        </p>
        <div {...stylex.props(s.actions)}>
          {isLatest && site.id === OWED.site && entered === null && <Button label="Enter lab result" variant="primary" onClick={() => setIsEntering(true)} />}
          {isLatest && (finding.state === 'over' || hasSign) && <Button label={hasSign ? 'Take the sign down' : 'Post a warning sign'} variant={hasSign ? 'secondary' : 'primary'} onClick={toggleSign} />}
        </div>
        <ul {...stylex.props(s.gauges)}>
          {MEASURE_IDS.map(one => {
            const value = valueAt(site, one, day, entered);
            return (
              <li key={one}>
                <button type="button" aria-pressed={one === measure} onClick={() => setMeasure(one)} {...stylex.props(s.gauge, one === measure && s.gaugeOn)}>
                  <span {...stylex.props(s.gaugeHead)}>
                    <span {...stylex.props(s.gaugeName)}>{MEASURES[one].long}</span>
                    <span {...stylex.props(s.gaugeName, s.ink(STATE_TEXT[stateOf(one, value)]))}>{show(one, value)}</span>
                  </span>
                  <Gauge measure={one} value={value} />
                  <span {...stylex.props(s.small)}>Should be {limitWords(one)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <section {...stylex.props(s.history)} aria-label="Since April">
          <Heading level={3} xstyle={s.sectionTitle}>
            {info.long} here since April
          </Heading>
          <div {...stylex.props(s.bars)}>
            {history.map((value, i) => {
              const ink = STATE_INK[stateOf(measure, value)];
              return (
                <button key={DAYS[i]} type="button" aria-pressed={i === day} aria-label={\`\${DAYS[i]}, \${show(measure, value)}\`} title={\`\${DAYS[i]}: \${show(measure, value)}\`} onClick={() => setDay(i)} {...stylex.props(s.barHit)}>
                  <span {...stylex.props(s.bar(\`\${value === null ? 3 : Math.max(3, (value / tallest) * 100)}%\`, ink), i !== day && s.barDim)} />
                </button>
              );
            })}
            <span {...stylex.props(s.limit(\`\${((info.max ?? info.min ?? 0) / tallest) * 100}%\`))} />
          </div>
          <div {...stylex.props(s.barEnds)} aria-hidden="true">
            <span>{DAYS[0]}</span>
            <span>{DAYS[LATEST]}</span>
          </div>
        </section>
      </div>
    </div>
  );

  const log = (
    <section {...stylex.props(s.section)} aria-label="Lab log">
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2} xstyle={s.sectionTitle}>
          Lab log, {DAYS[day]}
        </Heading>
        <span {...stylex.props(s.small)}>{isLatest && entered === null ? '44 of 45 results in' : 'All 45 results in'}</span>
      </div>
      <table {...stylex.props(s.table)}>
        <thead>
          <tr>
            <th scope="col" {...stylex.props(s.th)}>Site</th>
            <th scope="col" {...stylex.props(s.th, s.wide)}>Bottle</th>
            <th scope="col" {...stylex.props(s.th, s.wide)}>Taken</th>
            <th scope="col" {...stylex.props(s.th, s.num)}>{info.name}</th>
            <th scope="col" {...stylex.props(s.th, s.num, s.last)}>Lab</th>
          </tr>
        </thead>
        <tbody>
          {SITES.map((one, i) => {
            const value = valueAt(one, measure, day, entered);
            const isOwed = isLatest && one.id === OWED.site && entered === null;
            const isOn = one.id === siteId;
            return (
              <tr key={one.id}>
                <td {...stylex.props(s.td)}>
                  <button type="button" onClick={() => setSiteId(one.id)} aria-current={isOn || undefined} {...stylex.props(s.link, isOn && s.ink('var(--color-text-accent)'))}>
                    {one.name}
                  </button>
                </td>
                <td {...stylex.props(s.td, s.wide)}>
                  {one.id}-{String(day * SITES.length + i + 1).padStart(3, '0')}
                </td>
                <td {...stylex.props(s.td, s.wide)}>
                  {one.taken}, {one.crew}
                </td>
                <td {...stylex.props(s.td, s.num, s.bold, s.ink(STATE_TEXT[stateOf(measure, value)]))}>{show(measure, value)}</td>
                <td {...stylex.props(s.td, s.num, s.last)}>{isOwed ? <Button label="Enter result" variant="secondary" size="sm" onClick={() => setIsEntering(true)} /> : <span {...stylex.props(s.small)}>Checked</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );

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
                  Alder River
                </Heading>
                <span {...stylex.props(s.note)}>{RAIN[day] || '9 sites, source to sea'}</span>
              </div>
              <div {...stylex.props(s.day)}>
                <IconButton label="Earlier sampling day" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={day === 0} onClick={() => setDay(day - 1)} />
                <span {...stylex.props(s.dayWord)} aria-live="polite">
                  {DAYS[day]}
                </span>
                <IconButton label="Later sampling day" variant="ghost" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={isLatest} onClick={() => setDay(day + 1)} />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="River">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.tabs)}>
                <TabList value={measure} onChange={value => setMeasure(value as Measure)} aria-label="Measure" overflow="scroll">
                  {MEASURE_IDS.map(one => (
                    <Tab key={one} value={one} label={MEASURES[one].name} />
                  ))}
                </TabList>
              </div>
              <p {...stylex.props(s.why)}>
                <span>{info.why}</span>
                <span {...stylex.props(s.whyCount, over.length > 0 && s.ink('var(--wat-over-ink)'))} aria-live="polite">
                  {over.length === 0 ? 'No site is past the limit' : \`\${over.length} of \${SITES.length} sites past the limit\`}
                </span>
              </p>
              <River measure={measure} day={day} entered={entered} signs={isLatest ? signs : new Set()} selectedId={siteId} onSelect={setSiteId} />
              <section {...stylex.props(s.section)} aria-label="Going downstream">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.sectionTitle}>
                    {info.long} going downstream
                  </Heading>
                  <span {...stylex.props(s.small)}>{info.unit || 'Acid to alkaline'}</span>
                </div>
                <Downstream measure={measure} day={day} entered={entered} selectedId={siteId} onSelect={setSiteId} />
              </section>
              {!hasEnd && panel}
              {log}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={360} padding={0} label="Site">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isEntering} onOpenChange={setIsEntering} width={420} padding={0} purpose="form">
        <div {...stylex.props(s.dialogHead)}>
          <DialogHeader title="Town beach, E. coli" subtitle={\`Sampled \${DAYS[LATEST]} at 9:02 AM by Elias\`} onOpenChange={setIsEntering} />
        </div>
        <div {...stylex.props(s.form)}>
          <TextInput
            label="Lab result, per 100 mL"
            value={draft}
            onChange={setDraft}
            onEnter={save}
            placeholder="285"
            width="100%"
            hasAutoFocus
            status={draft.trim() !== '' && !isValid ? {type: 'error', message: 'Enter a number from 0 to 5,000.'} : isValid && typed > 320 ? {type: 'warning', message: 'That is past the swimming limit of 320.'} : undefined}
          />
        </div>
        <div {...stylex.props(s.dialogActions)}>
          <Button label="Cancel" variant="ghost" onClick={() => setIsEntering(false)} />
          <Button label="Save result" variant="primary" isDisabled={!isValid} onClick={save} />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};