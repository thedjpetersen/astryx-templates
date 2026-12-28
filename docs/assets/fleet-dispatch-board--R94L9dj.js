var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fleet Dispatch Board: which truck takes which load, without breaking the law.
 *
 * Frame: LayoutHeader (time, what is booked, undo) | start 316: loads that need
 * a truck | center: the highways, every driver and every load on them | end 396:
 * drivers, each with the three clocks that limit their day.
 *
 * Pick a load and the drivers sort themselves: nearest legal one first, the rest
 * with the reason they cannot. The rings show what the trip would use before you
 * commit. Give it away and the truck, its clocks and the day all move.
 *
 * Responsive contract:
 * - >1180px: loads, map, drivers.
 * - 761-1180px: the map sits above loads and drivers, side by side.
 * - <=760px: the map on top, then one list. Picking a load turns to drivers.
 *
 * Container policy: rows in the side columns. Only the map carries markers.
 *
 * Color policy: tokens, burnt orange for the load in hand, green for booked.
 *
 * Fixture policy: real highway geometry, fixed loads and clocks. Now is 9:40 AM.
 * Times assume 55 mph and 45 minutes at each dock.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Undo2Icon, XIcon} from 'lucide-react';

// ============= ROADS =============

/** Latitude, longitude, and which side the label goes on. No label, no dot. */
const PLACES = {
  dallas: {name: 'Dallas', at: [32.78, -96.8], side: 'end'},
  fortworth: {name: 'Fort Worth', at: [32.75, -97.33], side: 'start'},
  hillsboro: {name: 'Hillsboro', at: [32.01, -97.13], side: 'start'},
  waco: {name: 'Waco', at: [31.55, -97.15], side: 'start'},
  temple: {name: 'Temple', at: [31.1, -97.34], side: 'start'},
  austin: {name: 'Austin', at: [30.27, -97.74], side: 'start'},
  sanmarcos: {name: '', at: [29.88, -97.94], side: 'start'},
  sanantonio: {name: 'San Antonio', at: [29.42, -98.49], side: 'start'},
  corsicana: {name: 'Corsicana', at: [32.09, -96.47], side: 'end'},
  madisonville: {name: 'Madisonville', at: [30.95, -95.91], side: 'end'},
  conroe: {name: '', at: [30.31, -95.46], side: 'end'},
  houston: {name: 'Houston', at: [29.76, -95.37], side: 'end'},
  galveston: {name: 'Galveston', at: [29.3, -94.8], side: 'end'},
  columbus: {name: 'Columbus', at: [29.7, -96.54], side: 'below'},
  brenham: {name: '', at: [30.17, -96.4], side: 'end'},
  beaumont: {name: 'Beaumont', at: [30.08, -94.1], side: 'above'},
  lakecharles: {name: '', at: [30.22, -93.3], side: 'above'},
  tyler: {name: 'Tyler', at: [32.35, -95.3], side: 'above'},
  shreveport: {name: 'Shreveport', at: [32.52, -93.75], side: 'above'},
  threerivers: {name: '', at: [28.46, -98.18], side: 'end'},
  corpus: {name: 'Corpus Christi', at: [27.8, -97.4], side: 'start'},
  west20: {name: '', at: [32.4, -101.2], side: 'end'},
  west10: {name: '', at: [30.5, -101.2], side: 'end'},
  east10: {name: '', at: [30.2, -92.9], side: 'end'},
  east20: {name: '', at: [32.55, -92.9], side: 'end'},
  south35: {name: '', at: [27.6, -99.9], side: 'end'},
  north35: {name: '', at: [33.7, -97.13], side: 'end'},
  northdal: {name: '', at: [33.7, -96.62], side: 'end'},
} as const;
type PlaceId = keyof typeof PLACES;

const ROADS: {id: string; shield?: string; isMinor?: boolean; at?: [PlaceId, PlaceId]; stops: PlaceId[]}[] = [
  {id: 'i35', shield: '35', at: ['temple', 'austin'], stops: ['north35', 'fortworth', 'hillsboro', 'waco', 'temple', 'austin', 'sanmarcos', 'sanantonio', 'south35']},
  {id: 'i35e', stops: ['northdal', 'dallas', 'hillsboro']},
  {id: 'i45', shield: '45', at: ['corsicana', 'madisonville'], stops: ['dallas', 'corsicana', 'madisonville', 'conroe', 'houston', 'galveston']},
  {id: 'i10', shield: '10', at: ['sanantonio', 'columbus'], stops: ['west10', 'sanantonio', 'columbus', 'houston', 'beaumont', 'lakecharles', 'east10']},
  {id: 'i20', shield: '20', at: ['tyler', 'shreveport'], stops: ['west20', 'fortworth', 'dallas', 'tyler', 'shreveport', 'east20']},
  {id: 'i37', shield: '37', at: ['threerivers', 'corpus'], stops: ['sanantonio', 'threerivers', 'corpus']},
  {id: 'us290', isMinor: true, stops: ['austin', 'brenham', 'houston']},
];

const SCALE = 138;
const MAP_W = 760;
const MAP_H = 850;
const xy = (lat: number, lon: number): [number, number] => [(lon + 99.3) * 0.857 * SCALE, (33.6 - lat) * SCALE];
const spot = (id: PlaceId): [number, number] => xy(PLACES[id].at[0], PLACES[id].at[1]);

const COAST = ([[27.3, -97.35], [27.75, -97.2], [28.1, -96.85], [28.4, -96.35], [28.65, -95.95], [28.95, -95.25], [29.3, -94.72], [29.52, -94.4], [29.68, -93.9], [29.76, -93.3], [29.6, -92.6]] as const).map(([lat, lon]) => xy(lat, lon));
const SABINE = ([[29.7, -93.88], [30.1, -93.72], [30.6, -93.68], [31.1, -93.54], [31.6, -93.82], [31.99, -94.04], [33.7, -94.04]] as const).map(([lat, lon]) => xy(lat, lon));

type XY = [number, number];

/** The bend between two towns depends on the towns either side of them. */
function bend(points: readonly XY[], i: number): [XY, XY] {
  const [a, b, c, e] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  return [
    [b[0] + (c[0] - a[0]) / 7, b[1] + (c[1] - a[1]) / 7],
    [c[0] - (e[0] - b[0]) / 7, c[1] - (e[1] - b[1]) / 7],
  ];
}
const put = (points: XY[]): string => points.map(([x, y]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`).join(' ');

/** A road through its towns without corners. */
function curveThrough(points: readonly XY[]): string {
  return points.slice(1).reduce((d, point, i) => \`\${d}C\${put([...bend(points, i), point])}\`, \`M\${put([points[0]])}\`);
}

/** A trip, bending exactly where the roads under it bend. */
function tripPath(stops: PlaceId[]): string {
  let d = \`M\${put([spot(stops[0])])}\`;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [from, to] = [stops[i], stops[i + 1]];
    for (const road of ROADS) {
      const at = road.stops.indexOf(from);
      const points = road.stops.map(spot);
      if (at >= 0 && road.stops[at + 1] === to) {
        d += \`C\${put([...bend(points, at), spot(to)])}\`;
        break;
      }
      if (at > 0 && road.stops[at - 1] === to) {
        const [first, second] = bend(points, at - 1);
        d += \`C\${put([second, first, spot(to)])}\`;
        break;
      }
    }
  }
  return d;
}

function milesBetween(a: PlaceId, b: PlaceId): number {
  const [x1, y1] = spot(a);
  const [x2, y2] = spot(b);
  return (Math.hypot(x2 - x1, y2 - y1) / SCALE) * 69 * 1.08;
}

/** The shortest way by highway. */
function routeOf(from: PlaceId, to: PlaceId): {stops: PlaceId[]; miles: number} {
  const best: Partial<Record<PlaceId, {miles: number; via: PlaceId | null}>> = {[from]: {miles: 0, via: null}};
  const open: PlaceId[] = [from];
  while (open.length > 0) {
    open.sort((a, b) => (best[a]?.miles ?? 0) - (best[b]?.miles ?? 0));
    const here = open.shift() as PlaceId;
    if (here === to) break;
    for (const road of ROADS) {
      const i = road.stops.indexOf(here);
      if (i < 0) continue;
      for (const near of [road.stops[i - 1], road.stops[i + 1]]) {
        if (!near) continue;
        const miles = (best[here]?.miles ?? 0) + milesBetween(here, near);
        if (miles < (best[near]?.miles ?? Infinity)) {
          best[near] = {miles, via: here};
          open.push(near);
        }
      }
    }
  }
  const stops: PlaceId[] = [to];
  while (stops[0] !== from) {
    const via = best[stops[0]]?.via;
    if (!via) break;
    stops.unshift(via);
  }
  return {stops, miles: Math.round(best[to]?.miles ?? 0)};
}

// ============= FIXTURES =============

type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

type Trailer = 'van' | 'reefer' | 'flatbed';

const TRAILERS: Record<Trailer, string> = {van: 'Dry van', reefer: 'Reefer', flatbed: 'Flatbed'};

interface Load {
  id: string;
  what: string;
  from: PlaceId;
  to: PlaceId;
  trailer: Trailer;
  pounds: number;
  pay: number;
  /** Latest pickup, in minutes after midnight. */
  by: number;
}

const LOADS: Load[] = [
  {id: 'l1', what: 'Paper towels', from: 'dallas', to: 'houston', trailer: 'van', pounds: 18400, pay: 980, by: 11 * 60 + 30},
  {id: 'l2', what: 'Frozen dinners', from: 'shreveport', to: 'sanantonio', trailer: 'reefer', pounds: 39800, pay: 1690, by: 12 * 60},
  {id: 'l3', what: 'Steel pipe', from: 'houston', to: 'sanantonio', trailer: 'flatbed', pounds: 44100, pay: 1060, by: 12 * 60 + 30},
  {id: 'l4', what: 'Milk', from: 'sanantonio', to: 'waco', trailer: 'reefer', pounds: 41200, pay: 870, by: 11 * 60},
  {id: 'l5', what: 'Tires', from: 'temple', to: 'fortworth', trailer: 'van', pounds: 22600, pay: 640, by: 13 * 60},
  {id: 'l6', what: 'Coffee', from: 'galveston', to: 'houston', trailer: 'van', pounds: 36500, pay: 380, by: 14 * 60},
];

interface Driver {
  id: string;
  name: string;
  src: string;
  truck: string;
  trailer: Trailer;
  at: PlaceId;
  /** Hours left: driving today, on shift today, this week. */
  clocks: [number, number, number];
}

const DRIVERS: Driver[] = [
  {id: 'rosa', name: 'Rosa Delgado', src: portrait('#FFD8C9', '#C98F63', '#2A1C14', '#B4402F', 'long'), truck: '114', trailer: 'van', at: 'hillsboro', clocks: [9.5, 12, 41]},
  {id: 'earl', name: 'Earl Jackson', src: portrait('#CFE6D8', '#7A4E31', '#3A3835', '#17603F', 'short'), truck: '207', trailer: 'reefer', at: 'tyler', clocks: [11, 14, 62]},
  {id: 'lena', name: 'Lena Fischer', src: portrait('#E4DAFB', '#F6D5BE', '#D9A94A', '#6B3FC4', 'bun'), truck: '122', trailer: 'reefer', at: 'sanmarcos', clocks: [7.4, 9.2, 22]},
  {id: 'marcus', name: 'Marcus Cole', src: portrait('#D2EEF0', '#8A5A3A', '#16110F', '#0F7480', 'curly'), truck: '301', trailer: 'flatbed', at: 'beaumont', clocks: [8.1, 10, 33]},
  {id: 'priya', name: 'Priya Nair', src: portrait('#FBE7B2', '#B97B4F', '#1F1714', '#A86A00', 'bob'), truck: '118', trailer: 'van', at: 'austin', clocks: [8.6, 11, 31]},
  {id: 'joe', name: 'Joe Tran', src: portrait('#D6E4FF', '#E6B48E', '#1B1512', '#2F55D4', 'short'), truck: '109', trailer: 'van', at: 'columbus', clocks: [3.6, 5.4, 12]},
];

const CLOCKS = [
  {id: 'drive', name: 'Drive', most: 11},
  {id: 'shift', name: 'Shift', most: 14},
  {id: 'week', name: 'Week', most: 70},
];

const NOW = 9 * 60 + 40;
const DAY_END = 24 * 60;
const MPH = 55;
const DOCK = 45;

function clockTime(minutes: number): string {
  const total = Math.round(minutes / 5) * 5;
  const hour = Math.floor(total / 60) % 24;
  return \`\${((hour + 11) % 12) + 1}:\${String(total % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}
function hours(value: number): string {
  const minutes = Math.round((value * 60) / 5) * 5;
  const whole = Math.floor(minutes / 60);
  if (whole === 0) return \`\${minutes} min\`;
  return minutes % 60 === 0 ? \`\${whole} h\` : \`\${whole} h \${minutes % 60} min\`;
}
function dollars(amount: number): string {
  return \`$\${amount.toLocaleString('en-US')}\`;
}
const firstName = (driver: Driver): string => driver.name.split(' ')[0];

interface Leg {
  load: Load;
  /** Empty miles to reach the pickup. */
  empty: {stops: PlaceId[]; miles: number};
  full: {stops: PlaceId[]; miles: number};
  leaves: number;
  arrives: number;
  done: number;
}

interface Standing {
  at: PlaceId;
  clock: number;
  left: [number, number, number];
  legs: Leg[];
}

function addLeg(standing: Standing, load: Load): Standing {
  const empty = routeOf(standing.at, load.from);
  const full = routeOf(load.from, load.to);
  const arrives = standing.clock + (empty.miles / MPH) * 60;
  const done = arrives + DOCK + (full.miles / MPH) * 60 + DOCK;
  const drive = (empty.miles + full.miles) / MPH;
  const shift = (done - standing.clock) / 60;
  const [a, b, c] = standing.left;
  return {at: load.to, clock: done, left: [a - drive, b - shift, c - shift], legs: [...standing.legs, {load, empty, full, leaves: standing.clock, arrives, done}]};
}

interface Offer {
  after: Standing;
  leg: Leg;
  /** Why not, if not. */
  no: string | null;
  late: number;
}

function offerFor(driver: Driver, standing: Standing, load: Load): Offer {
  const after = addLeg(standing, load);
  const leg = after.legs[after.legs.length - 1];
  const short = after.left.findIndex(value => value < 0);
  let no: string | null = null;
  if (driver.trailer !== load.trailer) no = \`Pulls a \${TRAILERS[driver.trailer].toLowerCase()}\`;
  else if (short >= 0) no = \`\${hours(-after.left[short])} short on \${['driving time', 'shift time', 'hours this week'][short]}\`;
  return {after, leg, no, late: Math.max(0, leg.arrives - load.by)};
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#B93C0B, #FF9A63)',
  '--color-text-accent': 'light-dark(#B93C0B, #FF9A63)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1206)',
  '--color-background-body': 'light-dark(#FFFFFF, #131614)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131614)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C201D)',
  '--color-background-popover': 'light-dark(#FFFFFF, #232825)',
  '--color-text-primary': 'light-dark(#1A1F1B, #EBEEEB)',
  '--color-text-secondary': 'light-dark(#5C645E, #A3ABA5)',
  '--color-border': 'light-dark(#E2E5E0, #2C322E)',
  '--fd-land': 'light-dark(#EEF0E8, #1B201D)',
  '--fd-east': 'light-dark(#E6E9DF, #171C19)',
  '--fd-water': 'light-dark(#C6DCE6, #10262F)',
  '--fd-shore': 'light-dark(#D8E7EC, #15303A)',
  '--fd-line': 'light-dark(#B7BDAE, #3E4741)',
  '--fd-road': 'light-dark(#FFFFFF, #4A544D)',
  '--fd-casing': 'light-dark(#C5CBBD, #0E110F)',
  '--fd-booked': 'light-dark(#1C7A4C, #58C890)',
  '--fd-track': 'light-dark(#E3E6E0, #333A35)',
  '--fd-low': 'light-dark(#C5322A, #FF8A80)',
  '--fd-soft': 'light-dark(#FFF1E9, #33211A)',
  '--fd-use': 'light-dark(#F2B695, #8A4A2B)',
} as CSSProperties;

const NARROW = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 760px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const march = stylex.keyframes({to: {strokeDashoffset: -18}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  header: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px'},
  time: {fontSize: 15, color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  booked: {display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 15, whiteSpace: 'nowrap'},
  bookedSum: {fontSize: 17, fontWeight: 650, color: 'var(--fd-booked)'},

  // ---- shared lists ----
  column: {paddingBlock: 18, paddingInline: {default: 12, [PHONE]: 8}, boxSizing: 'border-box'},
  columnHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingInline: 10, marginBlockEnd: 8, minHeight: 24},
  sub: {fontSize: 16, lineHeight: '22px'},
  list: {margin: 0, padding: 0, listStyle: 'none'},

  // ---- loads ----
  load: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) auto',
    columnGap: 10,
    width: '100%',
    paddingBlock: 13,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  loadOn: {backgroundColor: {default: 'var(--fd-soft)', ':hover': 'var(--fd-soft)'}, boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  way: {gridRow: '1 / 3', position: 'relative'},
  loadPlace: {fontSize: 15, lineHeight: '22px', fontWeight: 600},
  loadPay: {fontSize: 15, lineHeight: '22px', fontWeight: 600, textAlign: 'end'},
  end: {textAlign: 'end'},
  loadFacts: {gridColumn: '2 / -1', display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  push: {marginInlineStart: 'auto'},

  // ---- map ----
  map: {position: 'relative', height: {default: '100%', [NARROW]: 420, [PHONE]: 296}, overflow: 'hidden', backgroundColor: 'var(--fd-land)', flexShrink: 0},
  mapSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  roadLabel: {fontSize: 14, fontWeight: 550, fill: 'var(--color-text-secondary)', stroke: 'var(--fd-land)', strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round'},
  bigLabel: {fontSize: 16, fontWeight: 650, fill: 'var(--color-text-primary)'},
  region: {fontSize: 15, fontStyle: 'italic', fill: 'var(--color-text-secondary)'},
  empty: {animationName: {default: march, [STILL]: 'none'}, animationDuration: '0.9s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  pin: {cursor: 'pointer', outline: 'none'},

  // ---- drivers ----
  driver: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlock: 13, paddingInline: 10},
  driverLine: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  driverNo: {opacity: 0.62},
  driverName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  clocks: {display: 'flex', gap: 8},
  clock: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, width: 40, fontSize: 12, lineHeight: '15px', color: 'var(--color-text-secondary)'},
  offer: {gridColumn: '2 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBlockStart: 10},
  no: {gridColumn: '2 / -1', display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 6, fontSize: 13.5, lineHeight: '18px'},
  late: {color: 'var(--fd-low)'},
  day: {gridColumn: '1 / -1', marginBlockStart: 12},
  dayBar: {position: 'relative', height: 26, borderRadius: 7, backgroundColor: 'var(--fd-track)', overflow: 'hidden'},
  dayPart: (left: string, width: string) => ({left, width}),
  dayPartBase: {position: 'absolute', insetBlock: 0, display: 'flex', alignItems: 'center', paddingInline: 8, boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 600, backgroundColor: 'var(--fd-booked)'},
  dayText: {color: 'var(--color-background-body)'},
  dayEmpty: {position: 'absolute', insetBlock: 0, backgroundImage: 'repeating-linear-gradient(115deg, var(--fd-booked) 0 2px, transparent 2px 6px)', opacity: 0.6},
  dayLimit: (left: string) => ({left}),
  dayLimitBase: {position: 'absolute', insetBlock: 0, width: 2, backgroundColor: 'var(--fd-low)'},
  dayFoot: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 4, fontSize: 12.5, lineHeight: '17px', color: 'var(--color-text-secondary)'},

  // ---- narrow ----
  stacked: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  halves: {display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'}},
  view: {display: 'flex', paddingBlock: 12, paddingInline: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  grow: {flex: 1},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M10.5 22L12.5 6M17.5 22L15.5 6" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 8v2.5M14 13v3M14 18.5v3" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Side views, so a glance tells them apart. */
function TrailerGlyph({trailer}: {trailer: Trailer}) {
  return (
    <svg width="34" height="16" viewBox="0 0 34 16" role="img" aria-label={TRAILERS[trailer]} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      {trailer === 'flatbed' ? <path d="M1 10.5h22M4 10V7h15v3" /> : <rect x="1" y="2.5" width="22" height="9" rx="1" />}
      {trailer === 'reefer' && <path d="M12 4.5v5M9.8 5.7l4.4 2.6M14.2 5.7L9.8 8.3" strokeWidth="1.1" />}
      <path d="M25 11.5V5.5h4l3.5 3.2v2.8z" />
      <g fill="var(--color-background-body)">
        <circle cx="5" cy="13" r="1.9" />
        <circle cx="19" cy="13" r="1.9" />
        <circle cx="29" cy="13" r="1.9" />
      </g>
    </svg>
  );
}

/** One legal clock. Solid is what is left; the pale part is what this trip takes. */
function ClockRing({name, most, left, after}: {name: string; most: number; left: number; after: number | null}) {
  const radius = 15;
  const around = Math.PI * 2 * radius;
  const shown = Math.max(0, after ?? left);
  const isLow = shown / most < 0.15;
  const arc = (value: number) => \`\${(around * Math.min(1, Math.max(0, value) / most)).toFixed(1)} \${around.toFixed(1)}\`;
  return (
    <span {...stylex.props(s.clock)}>
      <svg width="38" height="38" viewBox="0 0 38 38" role="img" aria-label={\`\${name}: \${hours(left)} left of \${most}\${after === null ? '' : \`, \${after < 0 ? 'not enough' : \`\${hours(after)} after this load\`}\`}\`}>
        <circle cx="19" cy="19" r={radius} fill="none" stroke="var(--fd-track)" strokeWidth="4.5" />
        {after !== null && <circle cx="19" cy="19" r={radius} fill="none" stroke="var(--fd-use)" strokeWidth="4.5" strokeDasharray={arc(left)} transform="rotate(-90 19 19)" />}
        {shown > 0 && <circle cx="19" cy="19" r={radius} fill="none" stroke={isLow ? 'var(--fd-low)' : 'var(--color-text-primary)'} strokeWidth="4.5" strokeDasharray={arc(shown)} transform="rotate(-90 19 19)" />}
        <text x="19" y="19" dy="0.36em" textAnchor="middle" fontSize="12.5" fontWeight="650" fill={isLow ? 'var(--fd-low)' : 'var(--color-text-primary)'}>
          {shown >= 10 ? Math.round(shown) : shown.toFixed(1).replace('.0', '')}
        </text>
      </svg>
      {name}
    </span>
  );
}

function LoadRow({load, isOn, onPick}: {load: Load; isOn: boolean; onPick: () => void}) {
  const {miles} = routeOf(load.from, load.to);
  return (
    <li>
      <button type="button" aria-pressed={isOn} onClick={onPick} {...stylex.props(s.load, isOn && s.loadOn)}>
        <svg width="14" height="44" viewBox="0 0 14 44" aria-hidden="true" {...stylex.props(s.way)}>
          <path d="M7 15v14" stroke="var(--fd-line)" strokeWidth="2" strokeDasharray="1.5 4" strokeLinecap="round" />
          <circle cx="7" cy="11" r="4" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2.5" />
          <rect x="3" y="29" width="8" height="8" rx="2" fill="var(--color-accent)" />
        </svg>
        <span {...stylex.props(s.loadPlace)}>{PLACES[load.from].name}</span>
        <span {...stylex.props(s.loadPay)}>{dollars(load.pay)}</span>
        <span {...stylex.props(s.loadPlace)}>{PLACES[load.to].name}</span>
        <span {...stylex.props(s.small, s.end)}>{miles} miles</span>
        <span {...stylex.props(s.loadFacts)}>
          <TrailerGlyph trailer={load.trailer} />
          {load.what}
          <span {...stylex.props(s.push)}>By {clockTime(load.by)}</span>
        </span>
      </button>
    </li>
  );
}

/** The rest of today, from now to midnight. The red line is where the shift must end. */
function DayStrip({standing, limit}: {standing: Standing; limit: number}) {
  const at = (minutes: number) => ((minutes - NOW) / (DAY_END - NOW)) * 100;
  const last = standing.legs[standing.legs.length - 1];
  return (
    <div {...stylex.props(s.day)}>
      <div {...stylex.props(s.dayBar)}>
        {standing.legs.map(leg => (
          <span key={leg.load.id}>
            <span {...stylex.props(s.dayEmpty, s.dayPart(\`\${at(leg.leaves)}%\`, \`\${at(leg.arrives) - at(leg.leaves)}%\`))} />
            <span {...stylex.props(s.dayPartBase, s.dayPart(\`\${at(leg.arrives)}%\`, \`\${at(leg.done) - at(leg.arrives)}%\`), s.dayText)}>{leg.load.what}</span>
          </span>
        ))}
        {limit < DAY_END && <span title="The shift must end here" {...stylex.props(s.dayLimitBase, s.dayLimit(\`\${at(limit)}%\`))} />}
      </div>
      <div {...stylex.props(s.dayFoot)}>
        <span>Now</span>
        <span>
          Free in {PLACES[last.load.to].name} at {clockTime(last.done)}
        </span>
      </div>
    </div>
  );
}

interface DriverRowProps {
  driver: Driver;
  standing: Standing;
  offer: Offer | null;
  load: Load | null;
  isFirst: boolean;
  isBest: boolean;
  onHover: (id: string | null) => void;
  onGive: () => void;
}

function DriverRow({driver, standing, offer, load, isFirst, isBest, onHover, onGive}: DriverRowProps) {
  const isOut = offer !== null && offer.no !== null;
  const place = PLACES[standing.at].name || 'San Marcos';
  return (
    <li onPointerEnter={() => onHover(driver.id)} onPointerLeave={() => onHover(null)} {...stylex.props(s.driver, !isFirst && s.driverLine)}>
      <Avatar name={driver.name} src={driver.src} size={40} tooltip={false} />
      <div>
        <div {...stylex.props(s.driverName)}>{driver.name}</div>
        <div {...stylex.props(s.small)}>
          {standing.legs.length > 0 ? 'Next free in' : 'In'} {place}
        </div>
      </div>
      <div {...stylex.props(s.clocks, isOut && s.driverNo)}>
        {CLOCKS.map((clock, i) => (
          <ClockRing key={clock.id} name={clock.name} most={clock.most} left={standing.left[i]} after={offer && offer.no === null ? offer.after.left[i] : null} />
        ))}
      </div>
      {offer && offer.no === null && load && (
        <div {...stylex.props(s.offer)}>
          <span>
            <span {...stylex.props(s.strong)}>{offer.leg.empty.miles < 3 ? 'Already there' : \`\${offer.leg.empty.miles} miles away\`}</span>
            <br />
            <span {...stylex.props(s.small, offer.late > 0 && s.late)}>{offer.late > 0 ? \`\${hours(offer.late / 60)} late, at \${clockTime(offer.leg.arrives)}\` : \`Loads at \${clockTime(offer.leg.arrives)}\`}</span>
          </span>
          <Button label={\`Give to \${firstName(driver)}\`} variant={isBest ? 'primary' : 'secondary'} onClick={onGive} />
        </div>
      )}
      {isOut && (
        <div {...stylex.props(s.no, s.soft)}>
          <Icon icon={XIcon} size="xsm" color="inherit" />
          {offer.no}
        </div>
      )}
      {!offer && standing.legs.length > 0 && <DayStrip standing={standing} limit={NOW + driver.clocks[1] * 60} />}
    </li>
  );
}

function Shield({x, y, scale, number}: {x: number; y: number; scale: number; number: string}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${scale}) translate(-12 -12)\`} aria-hidden="true">
      <path d="M3 2.5c3 1.4 6 1.2 9-.6 3 1.8 6 2 9 .6 2.6 5 3 14-9 20C0 16.5.4 7.5 3 2.5z" fill="#2A4E9B" stroke="#FFFFFF" strokeWidth="1.6" />
      <path d="M3 2.5c3 1.4 6 1.2 9-.6 3 1.8 6 2 9 .6l1.2 4.3H1.8z" fill="#C0392B" />
      <text x="12" y="17.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#FFFFFF">
        {number}
      </text>
    </g>
  );
}

function PlaceLabel({id, isBig, scale}: {id: PlaceId; isBig: boolean; scale: number}) {
  const place = PLACES[id];
  const [x, y] = spot(id);
  const [dx, dy, anchor] = place.side === 'end' ? [13, 5, 'start' as const] : place.side === 'start' ? [-13, 5, 'end' as const] : place.side === 'above' ? [0, -15, 'middle' as const] : [0, 25, 'middle' as const];
  return (
    <text x={dx} y={dy} transform={\`translate(\${x} \${y}) scale(\${scale})\`} textAnchor={anchor} {...stylex.props(s.roadLabel, isBig && s.bigLabel)}>
      {place.name}
    </text>
  );
}

interface CorridorMapProps {
  loads: Load[];
  load: Load | null;
  offer: Offer | null;
  offerId: string | null;
  standings: Record<string, Standing>;
  /** Width over height of the frame, when it is a close-up. */
  frame: number | null;
  onPick: (id: string) => void;
}

const BIG_PLACES: PlaceId[] = ['dallas', 'fortworth', 'austin', 'sanantonio', 'houston'];

/** Small screens: just the part of the map this trip needs. */
function closeUp(frame: number, stops: PlaceId[]): {x: number; y: number; width: number; height: number} {
  const points = stops.map(spot);
  const [left, right] = [Math.min(...points.map(point => point[0])) - 95, Math.max(...points.map(point => point[0])) + 95];
  const [top, bottom] = [Math.min(...points.map(point => point[1])) - 60, Math.max(...points.map(point => point[1])) + 55];
  const width = Math.max(right - left, (bottom - top) * frame, 400);
  const height = width / frame;
  return {x: (left + right) / 2 - width / 2, y: (top + bottom) / 2 - height / 2, width, height};
}
const roadPath = (stops: PlaceId[]) => curveThrough(stops.map(spot));

function CorridorMap({loads, load, offer, offerId, standings, frame, onPick}: CorridorMapProps) {
  const trip = load ? routeOf(load.from, load.to) : null;
  const view = frame !== null ? closeUp(frame, [...(trip?.stops ?? (['fortworth', 'shreveport', 'sanantonio', 'galveston'] as const)), ...(offer?.leg.empty.stops ?? [])]) : {x: -50, y: 0, width: MAP_W, height: MAP_H};
  // Up close the marks keep their size however close the map is.
  const ends: PlaceId[] = load ? [load.from, load.to, ...(offer?.leg.empty.stops.slice(0, 1) ?? [])] : [];
  const k = frame === null ? 1 : view.width / (frame > 2 ? 980 : 450);
  const hasLabel = (id: PlaceId) => {
    if (!PLACES[id].name) return false;
    if (frame === null) return true;
    const [x, y] = spot(id);
    const reach = PLACES[id].name.length * 9 * k + 14 * k;
    const isIn = (PLACES[id].side === 'start' ? x - reach > view.x : x + reach < view.x + view.width) && y < view.y + view.height - 24 * k;
    return isIn && (BIG_PLACES.includes(id) || ends.includes(id));
  };
  return (
    <svg viewBox={\`\${view.x} \${view.y} \${view.width} \${view.height}\`} preserveAspectRatio={frame === null ? 'xMidYMid slice' : 'xMidYMid meet'} role="group" aria-label="Highways, drivers and loads" {...stylex.props(s.mapSvg)}>
      <rect x="-900" y="-900" width="2600" height="2700" fill="var(--fd-land)" />
      <path d={\`\${curveThrough(SABINE)}L1700 -20L1700 900Z\`} fill="var(--fd-east)" />
      <path d={curveThrough(SABINE)} fill="none" stroke="var(--fd-line)" strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" />
      <path d={\`\${curveThrough(COAST)}L1700 560V1800H200Z\`} fill="var(--fd-water)" />
      <path d={curveThrough(COAST)} fill="none" stroke="var(--fd-shore)" strokeWidth="9" />
      <text x="560" y="760" textAnchor="middle" {...stylex.props(s.region)}>
        Gulf of Mexico
      </text>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {ROADS.map(road => (
          <path key={road.id} d={roadPath(road.stops)} stroke="var(--fd-casing)" strokeWidth={(road.isMinor ? 5 : 9) * k} />
        ))}
        {ROADS.map(road => (
          <path key={road.id} d={roadPath(road.stops)} stroke="var(--fd-road)" strokeWidth={(road.isMinor ? 2.6 : 5.6) * k} />
        ))}
        {DRIVERS.flatMap(driver =>
          standings[driver.id].legs.map(leg => (
            <g key={leg.load.id} opacity={load ? 0.55 : 1}>
              <path d={tripPath(leg.empty.stops)} stroke="var(--fd-booked)" strokeWidth="3.5" strokeDasharray="1 8" />
              <path d={tripPath(leg.full.stops)} stroke="var(--fd-booked)" strokeWidth="5.6" />
            </g>
          )),
        )}
        {offer && offer.leg.empty.miles > 2 && <path d={tripPath(offer.leg.empty.stops)} stroke="var(--color-accent)" strokeWidth="4" strokeDasharray="2 7" {...stylex.props(s.empty)} />}
        {trip && (
          <>
            <path d={tripPath(trip.stops)} stroke="var(--fd-land)" strokeWidth={12 * k} />
            <path d={tripPath(trip.stops)} stroke="var(--color-accent)" strokeWidth={7 * k} />
          </>
        )}
      </g>
      {ROADS.map(road => {
        if (!road.shield || !road.at) return null;
        const [x1, y1] = spot(road.at[0]);
        const [x2, y2] = spot(road.at[1]);
        return <Shield key={road.id} x={(x1 + x2) / 2} y={(y1 + y2) / 2} scale={k} number={road.shield} />;
      })}
      {(Object.keys(PLACES) as PlaceId[]).map(id => {
        if (!PLACES[id].name) return null;
        const [x, y] = spot(id);
        return <circle key={id} cx={x} cy={y} r={(BIG_PLACES.includes(id) ? 5 : 3.6) * k} fill="var(--color-background-body)" stroke="var(--color-text-secondary)" strokeWidth={2 * k} />;
      })}
      {loads.map(item => {
        const [x, y] = spot(item.from);
        const isOn = item.id === load?.id;
        return (
          <g
            key={item.id}
            role="button"
            tabIndex={0}
            aria-label={\`\${item.what}, \${PLACES[item.from].name} to \${PLACES[item.to].name}\`}
            aria-pressed={isOn}
            onClick={() => onPick(item.id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onPick(item.id);
              }
            }}
            {...stylex.props(s.pin)}>
            <g transform={\`translate(\${x} \${y}) scale(\${k})\`}>
            <circle r="20" fill="transparent" />
            <rect x="-9" y="-9" width="18" height="18" rx="5" fill={isOn ? 'var(--color-accent)' : 'var(--color-background-body)'} stroke="var(--color-accent)" strokeWidth="3" />
            {isOn && <path d="M0-4.5v9M-4 0l4 4 4-4" stroke="var(--color-on-accent)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
            </g>
          </g>
        );
      })}
      {load && <circle cx={spot(load.to)[0]} cy={spot(load.to)[1]} r={8 * k} fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth={4.5 * k} />}
      {DRIVERS.map(driver => {
        const [px, py] = spot(driver.at);
        // Stand beside the road, on the side away from the town's name.
        const side = PLACES[driver.at].side;
        const [dx, dy] = side === 'start' ? [25, 0] : side === 'end' ? [-25, 0] : side === 'above' ? [0, 27] : [0, -27];
        const isBusy = standings[driver.id].legs.length > 0;
        const isOffered = driver.id === offerId;
        const ink = isOffered ? 'var(--color-accent)' : isBusy ? 'var(--fd-booked)' : 'var(--color-text-primary)';
        return (
          <g key={driver.id} transform={\`translate(\${px} \${py}) scale(\${frame === null ? 1 : k * 0.82})\`} role="img" aria-label={\`\${driver.name}, \${isBusy ? 'on a load' : 'free'}\`}>
            <circle cx={dx} cy={dy} r="19" fill="var(--color-background-body)" stroke={ink} strokeWidth={isOffered ? 4 : 2.5} />
            <image href={driver.src} x={dx - 16} y={dy - 16} width="32" height="32" clipPath="circle(16px at 16px 16px)" />
          </g>
        );
      })}
      {(Object.keys(PLACES) as PlaceId[]).map(id => hasLabel(id) && <PlaceLabel key={id} id={id} isBig={BIG_PLACES.includes(id)} scale={k} />)}
    </svg>
  );
}

// ============= PAGE =============

type Given = {loadId: string; driverId: string};

export default function FleetDispatchBoard() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [given, setGiven] = useState<Given[]>([{loadId: 'l3', driverId: 'marcus'}]);
  const [loadId, setLoadId] = useState<string | null>('l1');
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [view, setView] = useState('loads');

  const standings = useMemo(() => {
    const all: Record<string, Standing> = {};
    for (const driver of DRIVERS) {
      let standing: Standing = {at: driver.at, clock: NOW, left: driver.clocks, legs: []};
      for (const item of given) {
        const load = LOADS.find(entry => entry.id === item.loadId);
        if (item.driverId === driver.id && load) standing = addLeg(standing, load);
      }
      all[driver.id] = standing;
    }
    return all;
  }, [given]);

  const waiting = LOADS.filter(load => !given.some(item => item.loadId === load.id));
  const load = waiting.find(item => item.id === loadId) ?? null;
  const booked = LOADS.reduce((total, item) => total + (given.some(entry => entry.loadId === item.id) ? item.pay : 0), 0);

  const offers = useMemo(() => {
    const rows = DRIVERS.map(driver => ({driver, offer: load ? offerFor(driver, standings[driver.id], load) : null}));
    if (!load) return rows;
    const rank = (offer: Offer | null) => (offer === null || offer.no !== null ? 1e6 : 0) + (offer?.late ?? 0) * 10 + (offer?.leg.empty.miles ?? 0);
    return rows.sort((a, b) => rank(a.offer) - rank(b.offer));
  }, [load, standings]);

  const best = offers.find(row => row.offer !== null && row.offer.no === null) ?? null;
  const hovered = offers.find(row => row.driver.id === hoverId && row.offer !== null && row.offer.no === null) ?? null;
  const pointed = hovered ?? best;
  const canCount = offers.filter(row => row.offer !== null && row.offer.no === null).length;

  const pick = (id: string) => {
    setLoadId(id === loadId ? null : id);
    if (id !== loadId) setView('drivers');
  };
  const give = (driverId: string) => {
    if (!load) return;
    setGiven([...given, {loadId: load.id, driverId}]);
    setLoadId(null);
    setHoverId(null);
  };
  const undo = () => {
    const last = given[given.length - 1];
    setGiven(given.slice(0, -1));
    if (last) setLoadId(last.loadId);
  };

  const loadList = (
    <div {...stylex.props(s.column)}>
      <div {...stylex.props(s.columnHead)}>
        <Heading level={2} xstyle={s.sub}>
          Needs a truck
        </Heading>
        <span {...stylex.props(s.soft)}>{waiting.length}</span>
      </div>
      {waiting.length === 0 ? (
        <EmptyState isCompact title="Every load has a truck" />
      ) : (
        <ul {...stylex.props(s.list)}>
          {waiting.map(item => (
            <LoadRow key={item.id} load={item} isOn={item.id === load?.id} onPick={() => pick(item.id)} />
          ))}
        </ul>
      )}
    </div>
  );

  const driverList = (
    <div {...stylex.props(s.column)}>
      <div {...stylex.props(s.columnHead)}>
        <Heading level={2} xstyle={s.sub}>
          {load ? (canCount === 0 ? 'No one can take this today' : \`\${canCount} can take it\`) : 'Drivers'}
        </Heading>
        <span {...stylex.props(s.soft)}>Hours left</span>
      </div>
      <ul {...stylex.props(s.list)}>
        {offers.map(({driver, offer}, i) => (
          <DriverRow key={driver.id} driver={driver} standing={standings[driver.id]} offer={offer} load={load} isFirst={i === 0} isBest={driver.id === best?.driver.id} onHover={setHoverId} onGive={() => give(driver.id)} />
        ))}
      </ul>
    </div>
  );

  const map = (
    <div {...stylex.props(s.map)}>
      <CorridorMap loads={waiting} load={load} offer={pointed?.offer ?? null} offerId={pointed?.driver.id ?? null} standings={standings} frame={isPhone ? 390 / 296 : isNarrow ? 2.4 : null} onPick={pick} />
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
                Dispatch
              </Heading>
              <span {...stylex.props(s.time)}>{isPhone ? '9:40 AM' : 'Tuesday, 9:40 AM'}</span>
              {given.length > 1 && <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />}
              <span {...stylex.props(s.booked)}>
                <span {...stylex.props(s.bookedSum)}>{dollars(booked)}</span>
                booked
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel width={316} hasDivider padding={0} label="Loads">
              {loadList}
            </LayoutPanel>
          )
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={396} hasDivider padding={0} label="Drivers">
              {driverList}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Map">
            {isNarrow ? (
              <div {...stylex.props(s.stacked)}>
                {map}
                {isPhone ? (
                  <>
                    <div {...stylex.props(s.view)}>
                      <SegmentedControl label="List" layout="fill" value={view} onChange={setView} xstyle={s.grow}>
                        <SegmentedControlItem value="loads" label={\`Loads, \${waiting.length}\`} />
                        <SegmentedControlItem value="drivers" label="Drivers" />
                      </SegmentedControl>
                    </div>
                    {view === 'loads' ? loadList : driverList}
                  </>
                ) : (
                  <div {...stylex.props(s.halves)}>
                    {loadList}
                    {driverList}
                  </div>
                )}
              </div>
            ) : (
              map
            )}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};