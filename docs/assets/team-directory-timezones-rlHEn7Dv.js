var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Team directory for people in seven cities, ordered by where the sun is.
 *
 * Frame: Layout with a 60px bar, a scrolling main column (world map, then one
 * 48px lane per person on a shared 24 hour axis), and a 336px panel that finds
 * a time for whoever is picked. Lanes run west to east, so working hours form
 * a staircase and overlap shows up as a vertical band.
 *
 * One value drives everything: the minute being looked at. The map's night
 * shadow, city times, clocks, lanes, and the suggested times all read it.
 *
 * Interaction contract:
 *   time line     drag or arrow keys, on the axis or anywhere on the lanes
 *   person        click to add to or remove from the meeting
 *   city          click on the map to show only that city
 *   suggestions   ranked by who is awake, working, and free; click to look at
 *                 one, hold it to block that time on everyone's lane
 *
 * Responsive contract:
 *   >=1080px  main column beside the panel
 *   <1080px   the panel opens in a bottom sheet from a bar at the bottom
 *   <720px    a lane moves under its name; city chips on the map show time only
 *
 * Fixture policy: it is Wednesday 8 July, 15:00 in Oslo. The sun is computed
 * from that date. Coastline: Natural Earth 110m (public domain), simplified.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= CITIES AND PEOPLE =============

const CITIES = {
  sf: {name: 'San Francisco', lon: -122.4, lat: 37.8, offset: -420},
  toronto: {name: 'Toronto', lon: -79.4, lat: 43.7, offset: -240},
  lisbon: {name: 'Lisbon', lon: -9.1, lat: 38.7, offset: 60},
  oslo: {name: 'Oslo', lon: 10.7, lat: 59.9, offset: 120},
  nairobi: {name: 'Nairobi', lon: 36.8, lat: -1.3, offset: 180},
  bengaluru: {name: 'Bengaluru', lon: 77.6, lat: 13, offset: 330},
  tokyo: {name: 'Tokyo', lon: 139.7, lat: 35.7, offset: 540},
};
type CityId = keyof typeof CITIES;
const CITY_IDS = Object.keys(CITIES) as CityId[];
const HOME: CityId = 'oslo';
const HOME_OFFSET = CITIES[HOME].offset;

interface Block {
  from: number;
  to: number;
  name: string;
  isHold?: boolean;
}

interface Person {
  id: string;
  name: string;
  role: string;
  city: CityId;
  /** Working hours in local minutes. */
  hours: [number, number];
  /** Meetings in local minutes. */
  busy: Block[];
  knows: string;
  tone: number;
  away?: string;
}

const h = (hours: number) => hours * 60;

const PEOPLE: Person[] = [
  {id: 'marcus', name: 'Marcus Webb', role: 'Platform lead', city: 'sf', hours: [h(8), h(16)], busy: [{from: h(9), to: h(10), name: 'Tile review'}], knows: 'tiles go postgres', tone: 2},
  {id: 'grace', name: 'Grace Park', role: 'Product designer', city: 'sf', hours: [h(9), h(17)], busy: [{from: h(11), to: h(12), name: 'Icon crit'}], knows: 'icons figma motion', tone: 1},
  {id: 'theo', name: 'Theo Brandt', role: 'Support lead', city: 'sf', hours: [h(7), h(15)], busy: [], knows: 'support training', tone: 5},
  {id: 'noor', name: 'Noor Rahimi', role: 'Platform engineer', city: 'toronto', hours: [h(8.5), h(16.5)], busy: [{from: h(10), to: h(11), name: 'Deploy window'}], knows: 'go terraform sync', tone: 4},
  {id: 'dana', name: 'Dana Whitfield', role: 'People partner', city: 'toronto', hours: [h(9), h(17)], busy: [], knows: 'hiring onboarding', tone: 3, away: 'Away until Friday'},
  {id: 'sofia', name: 'Sofia Ortiz', role: 'Design lead', city: 'lisbon', hours: [h(9), h(17.5)], busy: [{from: h(11), to: h(12), name: 'Field research'}], knows: 'figma research icons', tone: 3},
  {id: 'elena', name: 'Elena Voss', role: 'Finance lead', city: 'lisbon', hours: [h(8), h(16)], busy: [{from: h(14), to: h(15), name: 'Quarter close'}], knows: 'pricing billing', tone: 5},
  {id: 'nadia', name: 'Nadia Haas', role: 'Field research', city: 'oslo', hours: [h(8.5), h(17)], busy: [{from: h(15.5), to: h(16), name: 'Launch sync'}], knows: 'interviews crews', tone: 0},
  {id: 'oskar', name: 'Oskar Lind', role: 'Android engineer', city: 'oslo', hours: [h(8), h(16)], busy: [{from: h(13), to: h(14), name: 'Release check'}], knows: 'android kotlin gps', tone: 4},
  {id: 'jonah', name: 'Jonah Fields', role: 'Launch manager', city: 'nairobi', hours: [h(9), h(18)], busy: [{from: h(16.5), to: h(17), name: 'Launch sync'}], knows: 'launch copy partners', tone: 1},
  {id: 'amara', name: 'Amara Njeri', role: 'Pilot programme', city: 'nairobi', hours: [h(8), h(16)], busy: [], knows: 'pilots crews training', tone: 2},
  {id: 'ravi', name: 'Ravi Menon', role: 'Data engineer', city: 'bengaluru', hours: [h(11), h(19.5)], busy: [{from: h(14), to: h(15), name: 'Pipeline review'}], knows: 'sql pipelines python', tone: 0},
  {id: 'mina', name: 'Mina Sato', role: 'Map rendering', city: 'tokyo', hours: [h(10), h(19)], busy: [{from: h(13), to: h(14.5), name: 'Shader pairing'}], knows: 'webgl shaders tiles', tone: 1},
  {id: 'ken', name: 'Ken Tanaka', role: 'Partnerships', city: 'tokyo', hours: [h(9), h(17.5)], busy: [], knows: 'partners japan', tone: 5},
];
const YOU = 'nadia';

const TONES: [string, string][] = [
  ['light-dark(#D3E5FB, #234A78)', 'light-dark(#0D3E78, #CDE3FF)'],
  ['light-dark(#FAD7E5, #6A2C48)', 'light-dark(#7A1745, #FFD0E2)'],
  ['light-dark(#CDECE7, #1D4F4B)', 'light-dark(#0B4A45, #B5EFE6)'],
  ['light-dark(#E4DAFB, #4B3B7C)', 'light-dark(#46218C, #E2D7FF)'],
  ['light-dark(#FBE3B5, #5C4313)', 'light-dark(#6B4400, #FFE0A3)'],
  ['light-dark(#DCEBC8, #3C5320)', 'light-dark(#35520E, #D9F0B5)'],
];

// ============= TIME =============
// The axis is one Oslo day in minutes. Everything else is an offset from it.

const DAY = 1440;
const NOW = h(15);

function wrap(minutes: number) {
  return ((minutes % DAY) + DAY) % DAY;
}

function clock(minutes: number) {
  const m = wrap(Math.round(minutes));
  return \`\${String(Math.floor(m / 60)).padStart(2, '0')}:\${String(m % 60).padStart(2, '0')}\`;
}

function localTime(axis: number, city: CityId) {
  return axis - HOME_OFFSET + CITIES[city].offset;
}

/** Local range to one or two stretches of the axis, split where it passes midnight. */
function onAxis(from: number, to: number, city: CityId): [number, number][] {
  const start = wrap(from - CITIES[city].offset + HOME_OFFSET);
  const end = start + (to - from);
  return end <= DAY ? [[start, end]] : [[start, DAY], [0, end - DAY]];
}

type Presence = 'free' | 'busy' | 'near' | 'off' | 'asleep' | 'away';

function presenceAt(person: Person, axis: number): Presence {
  if (person.away) return 'away';
  const local = wrap(localTime(axis, person.city));
  if (local >= person.hours[0] && local < person.hours[1]) {
    return person.busy.some(block => local >= block.from && local < block.to) ? 'busy' : 'free';
  }
  if (local >= person.hours[0] - 60 && local < person.hours[1] + 120) return 'near';
  return local < h(7) || local >= h(22) ? 'asleep' : 'off';
}

function countWorking(city: CityId, axis: number) {
  let count = 0;
  for (const person of PEOPLE) {
    const presence = presenceAt(person, axis);
    if (person.city === city && (presence === 'free' || presence === 'busy')) count += 1;
  }
  return count;
}

const COST: Record<Presence, number> = {free: 0, near: 2, busy: 5, off: 6, asleep: 14, away: 0};

interface Slot {
  at: number;
  cost: number;
  notes: string[];
}

function findSlots(people: Person[], length: number): Slot[] {
  if (people.length === 0) return [];
  const all: Slot[] = [];
  for (let at = 0; at < DAY; at += 30) {
    let cost = 0;
    const notes: string[] = [];
    for (const person of people) {
      const marks = [presenceAt(person, at)];
      if (length > 30) marks.push(presenceAt(person, at + 30));
      const worst = marks.reduce((a, b) => (COST[b] > COST[a] ? b : a));
      cost += COST[worst];
      const first = person.name.split(' ')[0];
      const local = clock(localTime(at, person.city));
      if (worst === 'busy') notes.push(\`\${first} is in a meeting\`);
      const isHome = CITIES[person.city].offset === HOME_OFFSET;
      if (worst === 'near' || worst === 'off') notes.push(isHome ? \`Outside hours for \${first}\` : \`\${local} for \${first}\`);
      if (worst === 'asleep') notes.push(\`\${first} is asleep, \${local}\`);
    }
    // Between equal slots, the sooner one wins.
    all.push({at, cost: cost + (at < NOW ? 3 : 0) + at / 10000, notes});
  }
  all.sort((a, b) => a.cost - b.cost);
  const picked: Slot[] = [];
  for (const slot of all) {
    if (picked.length === 4) break;
    if (picked.every(other => Math.abs(other.at - slot.at) >= Math.max(60, length))) picked.push(slot);
  }
  return picked;
}

// ============= MAP (4 units per degree, 80N at the top) =============

const MAP = {w: 1440, top: 16, h: 488};
const mapX = (lon: number) => (lon + 180) * 4;
const mapY = (lat: number) => (80 - lat) * 4;

/** Edge of the night on 8 July, when the sun stands over 22.5 degrees north. */
function nightPath(axis: number) {
  const utc = axis - HOME_OFFSET;
  const sun = 180 - (wrap(utc) / 60) * 15;
  const tilt = Math.tan((22.5 * Math.PI) / 180);
  let d = '';
  for (let lon = -190; lon <= 190; lon += 5) {
    const lat = (Math.atan(-Math.cos(((lon - sun) * Math.PI) / 180) / tilt) * 180) / Math.PI;
    d += \`\${d ? 'L' : 'M'}\${mapX(lon)} \${mapY(lat).toFixed(1)}\`;
  }
  return \`\${d}L\${mapX(190)} 620L\${mapX(-190)} 620z\`;
}

const LAND = 'M449 535l11 4-13 3-16-4-10-7 15 5 7-6zM1302 483l11 0-3 9-6 2-5-9zM1412 484l5 1-5 10-18 11-7-1 1-5zM1418 465l9 7 7-1-14 15-5-8 4-8-8-12zM920 374l2 9-14 37-12 0-2-15 4-20 13-7 6-10zM1294 375l7 5 5 16 9 6 18 22-1 23-14 24-13 5-5-4-6 3-11-3-11-10 1-4-6 3 4-9-7 8-7-10-12-4-59 14-6-3 3-8-5-15-5-10 4 1-3-7 3-11 0 3 26-11 20-22 15 3 4-10 8-2-1-3 17 2-4 13 19 11 8-27zM1154 347l9-1 20 7-21-1-21-5 3-3zM1257 325l5 8 11-6 25 8 25 26-11 0-13-10-8 6-21-3 5-5-3-7-17-8-3 2-4-5 7-2-13-5zM1221 314l-6 5-14 0 3 7 9-4-7 6 7 13-7-3-2-7-2 11-5 0-2-11 5-13zM1143 343l-13-6-28-37 8-1 25 21-1 3 10 9zM1191 313l5 3-5 1-6 19-6 0-18-4-5-14 3-6 3 1 25-21 10 6-8 9zM1226 286l-4 12-8-9-3 1-3 2 1-4 13-4 0-3zM1045 295l-6-2 2-12 2 2 4 7zM1205 246l5 6-3 11 9 2 0 5-3-2-13-8zM430 241l17 5-11 1-14 0 9-2-5-4zM401 229l22 10-14 2 3-3-9-4-10-5-13 3 11-5zM1284 171l-3 8-18 7-3-4-16 2 4 3-5 9-5-9 12-9 13 0 4-7 11-4 3-12 4-1 3 6zM1296 143l5-1 1 5-22 7 8-16zM495 117l-2 4 15 4 0 8-5-4-5 3-15-2 8-13 6-4zM1295 117l4 7-6-1-3 6 4 6-6 1 1-14 0-19zM693 111l-13 2 1-9 9-5 7 3zM708 85l-4 5 8-1-4 7 19 13-1 6-29 4 9-5-7-2 9-8-10-5-3-6 5-8zM379 57l21 8-10 0-19 1zM662 54l4 5-21 7-16-2 4-2-9-2 7 0-8-2 2-3zM0 44l23 11-1-3 11 0 7 4-10 2-2 5-28-6 0 3-10 2 7 9-22 2-14 7-27 1-6 6 5 3-5 11-21 15-3-23 31-18 3-5-18 8-3-5-10 1-10 7 3 2-51 1-28 17 19 2 6 8-13 24-14 11-10 1-19 14 8 12-2 7-10 2-2-9 3-1-8-4 2-6-17 2 3-8-15 7 4 7 13 0-12 10 11 13-1 14-23 22-21 5-1 5-8-6-10 8 13 25 0 7-16 13-1-6-20-14-3 17 15 15 5 17-11-6-6-15-7-5 2-15-6-22-12 4 0-9-11-18-18 5-2 5-25 17-2 23-9 9-16-32-3-21-9 1-17-18-35-1-4-6-7 3-13-5-6-10-8 1 11 21 3-4 1 7 9 0 9-10 2 9 12 8-18 20-47 18-3-16-32-45 1-6-4 7-6-8 17 31 3 14 23 24-2 3 7 5 26-6 0 5-13 26-34 36 0 15 5 9-2 21-21 15 3 17-12 7 0 10-10 12-17 11-25 3-5-4 0-8-12-19-4-20-10-16 8-24-2-14-18-30 4-16-5-7-6 1-17-7-19 6-24 2-18-12-16-20-4-10 5-13-3-16 10-17 20-15 1-10 13-13 15 2 15-5 32-3 6 1-3 13 35 14 10-10 30 8 19-1 10-23-34 0-6-11 29-10 19 4 14-4-20-13 9-8-16 4 5 5-9 3-6-4 3-3-10-2-12 16 4 6-24 3 5 10-4-1-2 6-12-15 0-6-25-16-3 7 24 15-7-1-3 10-2-8-26-17-24 5 0 4-9 4-3 9-9 8-13 3-14-3-2-25 32-4 1-8-13-11 12 0-2-4 13-2 14-11 13-2 2-14 8-3 2 5-5 4 5 6 35-2 6-3 1-9 10 2 2-6-5-3 23-3-25 1-6-4 1-10 16-7-6-4-25 13-3 6 7 5-8 5-3 11-12 3-11-17-7 5-11-1-3-14 57-31 36-6 12 3-5 1 4 3 37 6 4 5-5 2-27-2 6 3 1 6 8 3 1-6 9 3 10-8 8 2 2-3-4-7 11 1 2 2-5 3 3 1 30-8 25 2 4-3-2-3 32 7 3-2-9-4-1-6 13-8 11 3-4 3 8 12-10 9 5 0 10-6-6-8 4-4-6-3 7-5 6 6-1-2 6-2 16 2-4-8 25-1-3-2 5-2 54-6 14-5 40 8-19 6 55 5 0-3 15 1 17 11 4-4 30 1-2-4 5-1 74 8 8 5 27 0 7 3 5-1-1-4zM1440 44l23 11-1-3 11 0 7 4-10 2-2 5-28-6 0 3-10 2 7 9-22 2-14 7-27 1-6 6 5 3-5 11-21 15-3-23 31-18 3-5-18 8-3-5-10 1-10 7 3 2-51 1-28 17 19 2 6 8-13 24-14 11-10 1-19 14 8 12-2 7-10 2-2-9 3-1-8-4 2-6-17 2 3-8-15 7 4 7 13 0-12 10 11 13-1 14-23 22-21 5-1 5-8-6-10 8 13 25 0 7-16 13-1-6-20-14-3 17 15 15 5 17-11-6-6-15-7-5 2-15-6-22-12 4 0-9-11-18-18 5-2 5-25 17-2 23-9 9-16-32-3-21-9 1-17-18-35-1-4-6-7 3-13-5-6-10-8 1 11 21 3-4 1 7 9 0 9-10 2 9 12 8-18 20-47 18-3-16-32-45 1-6-4 7-6-8 17 31 3 14 23 24-2 3 7 5 26-6 0 5-13 26-34 36 0 15 5 9-2 21-21 15 3 17-12 7 0 10-10 12-17 11-25 3-5-4 0-8-12-19-4-20-10-16 8-24-2-14-18-30 4-16-5-7-6 1-17-7-19 6-24 2-18-12-16-20-4-10 5-13-3-16 10-17 20-15 1-10 13-13 15 2 15-5 32-3 6 1-3 13 35 14 10-10 30 8 19-1 10-23-34 0-6-11 29-10 19 4 14-4-20-13 9-8-16 4 5 5-9 3-6-4 3-3-10-2-12 16 4 6-24 3 5 10-4-1-2 6-12-15 0-6-25-16-3 7 24 15-7-1-3 10-2-8-26-17-24 5 0 4-9 4-3 9-9 8-13 3-14-3-2-25 32-4 1-8-13-11 12 0-2-4 13-2 14-11 13-2 2-14 8-3 2 5-5 4 5 6 35-2 6-3 1-9 10 2 2-6-5-3 23-3-25 1-6-4 1-10 16-7-6-4-25 13-3 6 7 5-8 5-3 11-12 3-11-17-7 5-11-1-3-14 57-31 36-6 12 3-5 1 4 3 37 6 4 5-5 2-27-2 6 3 1 6 8 3 1-6 9 3 10-8 8 2 2-3-4-7 11 1 2 2-5 3 3 1 30-8 25 2 4-3-2-3 32 7 3-2-9-4-1-6 13-8 11 3-4 3 8 12-10 9 5 0 10-6-6-8 4-4-6-3 7-5 6 6-1-2 6-2 16 2-4-8 25-1-3-2 5-2 54-6 14-5 40 8-19 6 55 5 0-3 15 1 17 11 4-4 30 1-2-4 5-1 74 8 8 5 27 0 7 3 5-1-1-4zM358 42l0 4 5-3 8 8 7-11 12 1 5 2 0 7-18 4-6 7-24 11-6 12 6 1 4 7 40 7 0 8 9 8 6-5-5-9 13-7-8-9 5-4-3-10 17-1 17 6 1 8 6 3 13-8 11 16 18 6 6 10-17 8-26 0-18 14 24-10 3 2-3 3 2 7 12 1 4-4 3 4-22 10-4-4 7-3-11 0-14 9 3 5-15 3 7 0-8 1-4 7-2-2-2 9-1-8-3 4 5 11-22 16 3 25-14-19-21-1-4 5-14-3-11 6-5 23 6 13 7 4 10-2 7-9 13-2-8 22 22 3-1 17 9 9 8-3 11 3 7-9 13-6 0 14 7-13 7 7 25-1-2 3 21 16 13 1 11 6 5 10-2 7 22 6 2 5 18 0 18 10 3 8-16 23-9 36-27 12-5 15-19 23-10 1-9-3 7 12-10 7-12 0-2 9-9 0 6 6-15 12-1 3 7 4-14 14 4 6-13 6-15-8-1-12 5-7-6-1 6-11 4 2 2-8-6 3 3-24 8-19 5-51-5-10-18-10-15-30-6-4 6-14-5-2 0-5 15-19-4-18-5-3-6 7-19-11-7-13-64-20-8-7-2-11-31-35-4-1 0 6 21 28-2 2-9-8 0-5-11-7 3-3-12-18-13-6-16-23-1-32 9 5-1-8-19-7-1-6-25-23-52-12-19 7 5-8-32 21-25 6 28-12 3-6-20 1 1-4-17-7 6-7 15-2-3-3 3-1-17 1-12-5 25-1-20-9 41-12 80 9 33-6 77 12 5-2-4-1 2-2 8 0 19 4 15-3 7 1-1 4 8-7-9-4 5-8zM263 28l17 0 7 5-1-5 12 1 4 7 14 6-7 0 1 3-18-1-36-1-5-3 19-1-22-1 8-3-14-1zM374 27l3 3 14-5 6 7 12-3 22 5 17 6 4 3-7 2 28 8-9 7-16-5 13 11-1 3-15-4 10 7-34-11-15 1 18-4 4-9-24-10-39-1-6-7 7-5 11-1zM319 25l13 1-4 2 6 2-1 3-6 2-17-5 8-1-4-2zM347 29l-9 3 0-7 20 0zM238 34l-10 2-12-3 8-8-4-2 14-1 24 4zM1300 18l-24 4-8-3 7-4zM326 13l1 7-10-3-7-2zM287 15l9 1-1 4-40 0-6-1 9-5 26 4-6-4zM950 37l-15 0-9-5 17-12 22-5 30-1-41 9-12 8zM341 12l22 6 32-1 5 2-2 2-48 0-6-6-12-2zM255 9l-3 5-18 2-5 0 6-3zM793 1l13 3-10 2-8 7-15-5-11-7zM822 -2l8 2-6 2-30-1zM1120 4l-35-5 19-4 17 6zM372 1l5 2-20 4-21-6-3-2 8-4 9 0zM446 -12l26 3-60 12 6 3-17 5 7 2-46 1 7-3-2-3 13 2-12-3 12-4-8-4 21-1-23 0-16-6zM612 -14l25 3-43 3 77 3-31 4 9 0-8 6 5 7-13 1 8 3 1 3-5 0 6 4-17 4 5 4-10 0 12 6-15-3-3 5 16 0-70 19-12 11-3 11-11-3-12-3-18-18-1-5 13-11-16 2 2-5 11 1-17-5 4-3-10-9-16-5-29 0-12-4 19-2-26-4 30-4-9-2 31-8 63 1-9-4 13-2z';

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const SMALL = '@media (max-width: 719px)';

const NAME_W = 268;

const styles = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  clip: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    boxSizing: 'border-box',
    padding: {default: '10px 24px', [SMALL]: '12px 16px'},
  },
  barSearch: {width: {default: 240, [SMALL]: '100%'}, order: {default: 0, [SMALL]: 3}},
  barFill: {flexGrow: 1},

  // Map -----------------------------------------------------------------------
  map: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--sea)'},
  mapArt: {display: 'block', width: '100%', height: 'auto'},
  city: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    color: 'inherit',
    cursor: 'pointer',
    transform: 'translate(-50%, -6px)',
    outline: 'none',
  },
  // Oslo's chip would cover Lisbon on a phone, so there it goes to the right.
  cityAside: {
    flexDirection: {default: 'column', [SMALL]: 'row'},
    transform: {default: 'translate(-50%, -6px)', [SMALL]: 'translate(-6px, -50%)'},
  },
  cityDot: {
    width: 12,
    height: 12,
    boxSizing: 'border-box',
    borderRadius: 999,
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-popover)',
    backgroundColor: 'var(--night-dot)',
    boxShadow: 'var(--shadow-low)',
  },
  cityDotOpen: {backgroundColor: 'var(--sun)'},
  cityChip: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    height: 24,
    paddingInline: {default: 9, [SMALL]: 6},
    borderRadius: 999,
    fontSize: {default: 13, [SMALL]: 12},
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-low)',
    outline: {default: 'none', ':is(:focus-visible > *)': '2px solid var(--color-accent)'},
  },
  cityChipOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  cityName: {display: {default: 'inline', [SMALL]: 'none'}},

  // Lanes ---------------------------------------------------------------------
  axis: {
    position: 'sticky',
    top: 0,
    zIndex: 3,
    display: 'grid',
    gridTemplateColumns: {default: \`\${NAME_W}px minmax(0, 1fr)\`, [SMALL]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    paddingInline: {default: '24px', [SMALL]: '16px'},
    backgroundColor: 'var(--color-background-surface)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  axisTime: {display: 'flex', alignItems: 'center', gap: 10, height: {default: 56, [SMALL]: 44}},
  bigTime: {fontSize: 22, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  ruler: {
    position: 'relative',
    height: {default: 56, [SMALL]: 36},
    cursor: 'ew-resize',
    touchAction: 'none',
    userSelect: 'none',
    outline: 'none',
  },
  tick: {
    position: 'absolute',
    bottom: 8,
    transform: 'translateX(-50%)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tickFirst: {transform: 'none'},
  tickLast: {transform: 'translateX(-100%)'},
  knob: {
    position: 'absolute',
    bottom: 4,
    zIndex: 1,
    transform: 'translateX(-50%)',
    paddingInline: 8,
    borderRadius: 999,
    fontSize: 12,
    lineHeight: '24px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    outline: {default: 'none', ':is(:focus-visible > *)': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  lanes: {position: 'relative', paddingInline: {default: 24, [SMALL]: 16}, paddingBottom: 24},
  overlay: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: {default: NAME_W + 24, [SMALL]: 16},
    insetInlineEnd: {default: 24, [SMALL]: 16},
    pointerEvents: 'none',
    zIndex: 1,
  },
  timeLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-accent)'},
  overlap: {
    position: 'absolute',
    insetBlock: 0,
    backgroundColor: 'var(--brand-wash)',
    borderInlineWidth: 1,
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--brand-line)',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: {default: \`\${NAME_W}px minmax(0, 1fr)\`, [SMALL]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    height: {default: 48, [SMALL]: 'auto'},
    paddingBlock: {default: 0, [SMALL]: 8},
  },
  who: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) 24px 44px',
    alignItems: 'center',
    columnGap: 10,
    height: 44,
    marginInlineStart: -8,
    paddingInlineStart: 8,
    paddingInlineEnd: {default: 16, [SMALL]: 0},
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  faceBox: {position: 'relative', display: 'grid'},
  tick2: {
    position: 'absolute',
    insetInlineEnd: -4,
    bottom: -3,
    display: 'grid',
    placeItems: 'center',
    width: 16,
    height: 16,
    borderRadius: 999,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
  localTime: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  dim: {color: 'var(--color-text-secondary)', fontWeight: 400},
  lane: {
    position: 'relative',
    height: 24,
    borderRadius: 7,
    backgroundColor: 'var(--rail)',
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    overflow: 'hidden',
  },
  work: {position: 'absolute', insetBlock: 0, borderRadius: 7, backgroundColor: 'var(--work)'},
  workOn: {backgroundColor: 'var(--sun)'},
  busy: {
    position: 'absolute',
    insetBlock: 4,
    borderRadius: 4,
    backgroundColor: 'var(--busy)',
    opacity: 0.85,
  },
  hold: {
    position: 'absolute',
    insetBlock: 2,
    zIndex: 1,
    borderRadius: 5,
    backgroundColor: 'var(--color-accent)',
  },
  awayText: {position: 'absolute', insetInlineStart: 10, top: 3},

  // Panel ---------------------------------------------------------------------
  panel: {display: 'flex', flexDirection: 'column', gap: 24, padding: '20px 24px 24px'},
  panelSheet: {padding: '24px 16px 28px'},
  panelHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32},
  invited: {margin: 0, padding: 0, listStyle: 'none'},
  invitedRow: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 10, height: 36},
  mark: {width: 8, height: 8, borderRadius: 999},
  slots: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none'},
  slot: {
    display: 'block',
    width: '100%',
    padding: '10px 14px',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':hover': {default: 'var(--color-border-emphasized)', [HOVER]: 'var(--color-text-secondary)'}},
    borderRadius: 'var(--radius-element)',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    color: 'inherit',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'border-color, background-color',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
  },
  slotOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--brand-wash)'},
  slotTime: {fontWeight: 600, fontVariantNumeric: 'tabular-nums', fontSize: 15},
  dock: {display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', width: '100%', boxSizing: 'border-box'},
  dockFaces: {display: 'flex', paddingInlineStart: 6},
  dockFace: {display: 'grid', marginInlineStart: -6, borderRadius: 999, boxShadow: '0 0 0 2px var(--color-background-surface)'},
});

const rootVars = {
  '--color-accent': 'light-dark(#8F4E00, #FFC665)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2E1A00)',
  '--brand-wash': 'light-dark(rgba(196,116,0,0.12), rgba(255,198,101,0.14))',
  '--brand-line': 'light-dark(rgba(143,78,0,0.35), rgba(255,198,101,0.4))',
  '--sea': 'light-dark(#DFE9F2, #17191D)',
  '--land': 'light-dark(#FBFCFA, #3A3F47)',
  '--shadow-map': 'light-dark(#24365F, #050608)',
  '--sun': 'light-dark(#F5B53D, #D99A2B)',
  '--night-dot': 'light-dark(#5B6B8C, #7C889E)',
  '--rail': 'light-dark(#F1F3F5, #28292C)',
  '--work': 'light-dark(#D5DAE0, #45484E)',
  '--busy': 'light-dark(#6E4A0B, #1F1F22)',
} as CSSProperties;

// ============= PIECES =============

function Face({person, size = 32}: {person: Person; size?: 24 | 32}) {
  const [fill, ink] = TONES[person.tone];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={person.name} size={size} style={tint} tooltip={false} />;
}

/** A clock with hands. Its face goes dark between 20:00 and 07:00. */
function Hands({minutes}: {minutes: number}) {
  const m = wrap(minutes);
  const isDark = m < h(7) || m >= h(20);
  const hour = (m / 720) * Math.PI * 2;
  const minute = ((m % 60) / 60) * Math.PI * 2;
  const face = isDark ? 'light-dark(#3C4763, #111112)' : 'light-dark(#FFFFFF, #E9EAEC)';
  const ink = isDark ? '#E3E8F5' : '#1D2126';
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10.5" style={{fill: face, stroke: 'var(--color-border-emphasized)'}} strokeWidth="1.2" />
      <path
        d={\`M12 12L\${12 + Math.sin(hour) * 5} \${12 - Math.cos(hour) * 5}M12 12L\${12 + Math.sin(minute) * 7.6} \${12 - Math.cos(minute) * 7.6}\`}
        stroke={ink}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface WorldProps {
  axis: number;
  city: CityId | null;
  onCity: (city: CityId) => void;
}

function World({axis, city, onCity}: WorldProps) {
  return (
    <div {...stylex.props(styles.map)}>
      <svg viewBox={\`0 \${MAP.top} \${MAP.w} \${MAP.h}\`} aria-hidden {...stylex.props(styles.mapArt)}>
        <defs>
          <filter id="tdt-dusk" x="-10%" y="-20%" width="120%" height="140%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>
        <path d={LAND} fill="var(--land)" />
        <path d={nightPath(axis)} fill="var(--shadow-map)" opacity="0.5" filter="url(#tdt-dusk)" />
      </svg>
      {CITY_IDS.map(id => {
        const place = CITIES[id];
        const isOpen = countWorking(id, axis) > 0;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={city === id}
            aria-label={\`\${place.name}, \${clock(localTime(axis, id))}, \${countWorking(id, axis)} working. Show only this city\`}
            {...stylex.props(styles.city, id === 'oslo' && styles.cityAside)}
            style={{left: \`\${(mapX(place.lon) / MAP.w) * 100}%\`, top: \`\${((mapY(place.lat) - MAP.top) / MAP.h) * 100}%\`}}
            onClick={() => onCity(id)}
          >
            <span {...stylex.props(styles.cityDot, isOpen && styles.cityDotOpen)} />
            <span {...stylex.props(styles.cityChip, city === id && styles.cityChipOn)}>
              <span {...stylex.props(styles.cityName)}>{place.name}</span>
              <span {...stylex.props(styles.strong)}>{clock(localTime(axis, id))}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const pct = (minutes: number) => \`\${(minutes / DAY) * 100}%\`;

interface LaneProps {
  person: Person;
  axis: number;
  holds: Block[];
  onScrub: (event: PointerEvent<HTMLElement>) => void;
}

function Lane({person, axis, holds, onScrub}: LaneProps) {
  if (person.away) {
    return (
      <div {...stylex.props(styles.lane)} style={{cursor: 'default'}}>
        <span {...stylex.props(styles.quiet, styles.awayText)}>{person.away}</span>
      </div>
    );
  }
  const presence = presenceAt(person, axis);
  const isWorking = presence === 'free' || presence === 'busy';
  return (
    <div {...stylex.props(styles.lane)} onPointerDown={onScrub}>
      {onAxis(person.hours[0], person.hours[1], person.city).map(([from, to]) => (
        <span key={from} {...stylex.props(styles.work, isWorking && styles.workOn)} style={{left: pct(from), width: pct(to - from)}} />
      ))}
      {person.busy.flatMap(block =>
        onAxis(block.from, block.to, person.city).map(([from, to]) => (
          <span key={\`\${block.name}-\${from}\`} title={\`\${block.name}, \${clock(block.from)} to \${clock(block.to)} local time\`} {...stylex.props(styles.busy)} style={{left: pct(from), width: pct(to - from)}} />
        )),
      )}
      {holds.map(block => (
        <span key={block.from} title={block.name} {...stylex.props(styles.hold)} style={{left: pct(block.from), width: pct(block.to - block.from)}} />
      ))}
    </div>
  );
}

const PRESENCE: Record<Presence, {text: string; color: string}> = {
  free: {text: 'Free', color: 'var(--color-success)'},
  busy: {text: 'In a meeting', color: 'var(--color-error)'},
  near: {text: 'Off hours', color: 'var(--color-warning)'},
  off: {text: 'Off hours', color: 'var(--color-warning)'},
  asleep: {text: 'Asleep', color: 'var(--night-dot)'},
  away: {text: 'Away', color: 'var(--color-text-disabled)'},
};

interface FinderProps {
  people: Person[];
  axis: number;
  length: number;
  heldAt: number | null;
  isSheet?: boolean;
  onLength: (length: number) => void;
  onRemove: (id: string) => void;
  onLook: (at: number) => void;
  onHold: (at: number) => void;
}

function Finder({people, axis, length, heldAt, isSheet = false, onLength, onRemove, onLook, onHold}: FinderProps): ReactNode {
  const slots = useMemo(() => findSlots(people, length), [people, length]);
  const current = slots.find(slot => slot.at === axis);
  return (
    <div {...stylex.props(styles.panel, isSheet && styles.panelSheet)}>
      <section>
        <div {...stylex.props(styles.panelHead)}>
          <Heading level={3} accessibilityLevel={2}>Find a time</Heading>
          <span {...stylex.props(styles.quiet)}>At {clock(axis)}</span>
        </div>
        {people.length === 0 ? (
          <p {...stylex.props(styles.quiet)} style={{margin: '8px 0 0'}}>Pick people in the list to compare their days.</p>
        ) : (
          <ul {...stylex.props(styles.invited)}>
            {people.map(person => {
              const presence = PRESENCE[presenceAt(person, axis)];
              return (
                <li key={person.id} {...stylex.props(styles.invitedRow)}>
                  <Face person={person} size={24} />
                  <span {...stylex.props(styles.clip)}>{person.id === YOU ? 'You' : person.name}</span>
                  <span {...stylex.props(styles.quiet)} style={{display: 'inline-flex', alignItems: 'center', gap: 6}}>
                    <span {...stylex.props(styles.mark)} style={{backgroundColor: presence.color}} />
                    {presence.text}
                  </span>
                  <IconButton label={\`Remove \${person.name}\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onRemove(person.id)} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {people.length > 0 && (
        <section>
          <div {...stylex.props(styles.panelHead)} style={{marginBottom: 10}}>
            <span {...stylex.props(styles.strong)}>Best times today</span>
            <SegmentedControl label="Meeting length" value={String(length)} onChange={value => onLength(Number(value))} size="sm">
              <SegmentedControlItem value="30" label="30 min" />
              <SegmentedControlItem value="60" label="1 h" />
            </SegmentedControl>
          </div>
          <ul {...stylex.props(styles.slots)}>
            {slots.map(slot => (
              <li key={slot.at}>
                <button type="button" aria-pressed={slot.at === axis} {...stylex.props(styles.slot, slot.at === axis && styles.slotOn)} onClick={() => onLook(slot.at)}>
                  <span {...stylex.props(styles.slotTime)}>{clock(slot.at)} to {clock(slot.at + length)}</span>
                  <br />
                  <span {...stylex.props(styles.quiet)}>
                    {slot.notes.length === 0 ? 'Everyone is working and free' : slot.notes.slice(0, 2).join(', ')}
                    {slot.notes.length > 2 && \`, and \${slot.notes.length - 2} more\`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {people.length > 0 && (
        <Button
          label={heldAt === axis ? \`\${clock(axis)} is held\` : current ? \`Hold \${clock(axis)}\` : \`Hold \${clock(axis)} anyway\`}
          variant={current ? 'primary' : 'secondary'}
          size="lg"
          width="100%"
          isDisabled={heldAt === axis}
          onClick={() => onHold(axis)}
        />
      )}
    </div>
  );
}

// ============= PAGE =============

type Show = 'all' | 'working' | 'overlap';

function Directory() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 1079px)');
  const [axis, setAxis] = useState(NOW);
  const [city, setCity] = useState<CityId | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(['noor', 'sofia', YOU, 'jonah']);
  const [length, setLength] = useState(30);
  const [hold, setHold] = useState<{at: number; length: number; ids: string[]} | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const ruler = useRef<HTMLDivElement>(null);

  const you = PEOPLE.find(person => person.id === YOU) as Person;
  const myHours = onAxis(you.hours[0], you.hours[1], you.city);

  const people = PEOPLE.filter(person => {
    if (city && person.city !== city) return false;
    const text = \`\${person.name} \${person.role} \${CITIES[person.city].name} \${person.knows}\`.toLowerCase();
    if (!query.trim().toLowerCase().split(/\\s+/).every(word => text.includes(word))) return false;
    if (show === 'working') return ['free', 'busy'].includes(presenceAt(person, axis));
    if (show === 'overlap') {
      return !person.away && onAxis(person.hours[0], person.hours[1], person.city).some(([a, b]) => myHours.some(([c, d]) => Math.min(b, d) - Math.max(a, c) >= 60));
    }
    return true;
  });

  const chosen = useMemo(() => PEOPLE.filter(person => picked.includes(person.id)), [picked]);

  // Stretches of the day when every picked person is at work.
  const shared = useMemo(() => {
    const present = chosen.filter(person => !person.away);
    if (present.length < 2) return [];
    const out: [number, number][] = [];
    for (let at = 0; at < DAY; at += 30) {
      const isShared = present.every(person => ['free', 'busy'].includes(presenceAt(person, at)));
      if (!isShared) continue;
      const last = out[out.length - 1];
      if (last && last[1] === at) last[1] = at + 30;
      else out.push([at, at + 30]);
    }
    return out;
  }, [chosen]);

  const scrub = (clientX: number) => {
    const box = ruler.current?.getBoundingClientRect();
    if (!box) return;
    const raw = ((clientX - box.left) / box.width) * DAY;
    setAxis(Math.min(DAY - 15, Math.max(0, Math.round(raw / 15) * 15)));
  };

  const onScrub = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    scrub(event.clientX);
    const move = (e: globalThis.PointerEvent) => scrub(e.clientX);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const onRulerKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {ArrowLeft: -15, ArrowRight: 15, PageDown: -60, PageUp: 60};
    const delta = steps[event.key];
    if (!delta) return;
    event.preventDefault();
    setAxis(value => Math.min(DAY - 15, Math.max(0, value + delta)));
  };

  const toggle = (id: string) => setPicked(all => (all.includes(id) ? all.filter(item => item !== id) : [...all, id]));

  const holdAt = (at: number) => {
    setHold({at, length, ids: picked});
    setIsSheetOpen(false);
    toast({
      body: \`\${clock(at)} is held for \${picked.length} \${picked.length === 1 ? 'person' : 'people'}\`,
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => setHold(null)} />,
    });
  };

  const finder = (isSheet: boolean) => (
    <Finder
      people={chosen}
      axis={axis}
      length={length}
      heldAt={hold?.at ?? null}
      isSheet={isSheet}
      onLength={setLength}
      onRemove={toggle}
      onLook={setAxis}
      onHold={holdAt}
    />
  );

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(styles.bar)}>
              <Heading level={2} accessibilityLevel={1}>Team</Heading>
              <span {...stylex.props(styles.barFill)} />
              <SegmentedControl label="Who to show" value={show} onChange={value => setShow(value as Show)} size="sm">
                <SegmentedControlItem value="all" label="Everyone" />
                <SegmentedControlItem value="working" label="Working" />
                <SegmentedControlItem value="overlap" label="Shares my day" />
              </SegmentedControl>
              <div {...stylex.props(styles.barSearch)}>
                <TextInput
                  label="Search the team"
                  isLabelHidden
                  value={query}
                  onChange={setQuery}
                  placeholder="Name, role, or skill"
                  startIcon={SearchIcon}
                  hasClear
                  width="100%"
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <World axis={axis} city={city} onCity={id => setCity(current => (current === id ? null : id))} />
            <div {...stylex.props(styles.axis)}>
              <div {...stylex.props(styles.axisTime)}>
                <span {...stylex.props(styles.bigTime)}>{clock(axis)}</span>
                <span {...stylex.props(styles.quiet)}>{axis === NOW ? 'now in Oslo' : 'in Oslo'}</span>
                {axis !== NOW && <Button label="Back to now" size="sm" variant="ghost" onClick={() => setAxis(NOW)} />}
                {city && (
                  <Button
                    label={\`Show every city, not only \${CITIES[city].name}\`}
                    size="sm"
                    variant="secondary"
                    endContent={<Icon icon={XIcon} size="xsm" />}
                    onClick={() => setCity(null)}
                  >
                    {CITIES[city].name}
                  </Button>
                )}
              </div>
              <div
                ref={ruler}
                role="slider"
                tabIndex={0}
                aria-label="Time in Oslo"
                aria-valuemin={0}
                aria-valuemax={DAY}
                aria-valuenow={axis}
                aria-valuetext={clock(axis)}
                {...stylex.props(styles.ruler)}
                onPointerDown={onScrub}
                onKeyDown={onRulerKey}
              >
                {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(hour => (
                  <span
                    key={hour}
                    aria-hidden
                    {...stylex.props(styles.tick, hour === 0 && styles.tickFirst, hour === 24 && styles.tickLast)}
                    style={{left: pct(h(hour)), opacity: Math.abs(h(hour) - axis) < 75 ? 0 : 1}}
                  >
                    {String(hour).padStart(2, '0')}
                  </span>
                ))}
                <span aria-hidden {...stylex.props(styles.knob)} style={{left: \`clamp(24px, \${pct(axis)}, calc(100% - 24px))\`}}>{clock(axis)}</span>
              </div>
            </div>

            {people.length === 0 ? (
              <EmptyState
                headingLevel={2}
                title="Nobody matches"
                description={show === 'working' ? \`No one here is at work at \${clock(axis)}.\` : 'Try another name, city, or skill.'}
                actions={
                  <Button
                    label="Show everyone"
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setShow('all');
                      setCity(null);
                    }}
                  />
                }
              />
            ) : (
              <div {...stylex.props(styles.lanes)}>
                <div aria-hidden {...stylex.props(styles.overlay)}>
                  {shared.map(([from, to]) => (
                    <span key={from} {...stylex.props(styles.overlap)} style={{left: pct(from), width: pct(to - from)}} />
                  ))}
                  <span {...stylex.props(styles.timeLine)} style={{left: pct(axis)}} />
                </div>
                {people.map(person => {
                  const isPicked = picked.includes(person.id);
                  const presence = presenceAt(person, axis);
                  const isWorking = presence === 'free' || presence === 'busy';
                  const local = localTime(axis, person.city);
                  return (
                    <div key={person.id} {...stylex.props(styles.row)}>
                      <button
                        type="button"
                        aria-pressed={isPicked}
                        aria-label={\`\${person.name}, \${person.role}, \${CITIES[person.city].name}, \${clock(local)}, \${PRESENCE[presence].text}\`}
                        {...stylex.props(styles.who)}
                        onClick={() => toggle(person.id)}
                      >
                        <span {...stylex.props(styles.faceBox)}>
                          <Face person={person} />
                          {isPicked && <span {...stylex.props(styles.tick2)}><Icon icon={CheckIcon} size="xsm" color="inherit" style={{width: 11, height: 11}} /></span>}
                        </span>
                        <span style={{minWidth: 0}}>
                          <span {...stylex.props(styles.clip, styles.strong)} style={{display: 'block'}}>{person.name}</span>
                          <span {...stylex.props(styles.clip, styles.quiet)} style={{display: 'block'}}>{person.role}</span>
                        </span>
                        <Hands minutes={local} />
                        <span {...stylex.props(styles.localTime, !isWorking && styles.dim)}>{clock(local)}</span>
                      </button>
                      <Lane
                        person={person}
                        axis={axis}
                        holds={hold?.ids.includes(person.id) ? [{from: hold.at, to: Math.min(DAY, hold.at + hold.length), name: 'Held', isHold: true}] : []}
                        onScrub={onScrub}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={336} padding={0} hasDivider label="Find a time">
              {finder(false)}
            </LayoutPanel>
          )
        }
        footer={
          isNarrow ? (
            <LayoutFooter padding={0} hasDivider>
              <div {...stylex.props(styles.dock)}>
                <span {...stylex.props(styles.dockFaces)}>
                  {chosen.slice(0, 5).map(person => <span key={person.id} {...stylex.props(styles.dockFace)}><Face person={person} size={24} /></span>)}
                </span>
                <span {...stylex.props(styles.quiet)}>{chosen.length === 0 ? 'Pick people to compare' : \`\${chosen.length} picked\`}</span>
                <span {...stylex.props(styles.barFill)} />
                <Button label="Find a time" variant="primary" isDisabled={chosen.length === 0} onClick={() => setIsSheetOpen(true)} />
              </div>
            </LayoutFooter>
          ) : undefined
        }
      />
      {isNarrow && (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label="Find a time" padding={0}>
          {finder(true)}
        </BottomSheet>
      )}
    </div>
  );
}

export default function TeamDirectoryTimezones() {
  return (
    <ToastViewport position="bottomStart">
      <Directory />
    </ToastViewport>
  );
}
`;export{e as default};