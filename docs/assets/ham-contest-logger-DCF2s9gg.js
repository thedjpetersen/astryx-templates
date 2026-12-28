var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ham Contest Logger: write down who you just heard, and know if they count.
 *
 * Frame: LayoutHeader (mark, station, score) | LayoutContent: the callsign field
 * with what is on the air, a great circle map, and the zone sheet | LayoutPanel
 * end 336: contacts per ten minutes and the log itself.
 *
 * The map is drawn outward from the station, so every straight line from the
 * middle is the way to point the antenna. Type a callsign and its first letters
 * give the country, the zone, the heading and what it would add to the score.
 * Enter logs it, and the score, zone sheet, map, rate and log all move together.
 *
 * Responsive contract:
 * - >=1120px: field and map side by side, log in the panel.
 * - 900 to 1119px: the log follows the zone sheet.
 * - <900px: one column. The zone sheet keeps all 40 zones as slim cells.
 *
 * Container policy: one field, one map, one sheet, one list. No cards.
 *
 * Color policy: amber is the accent and means worked. Red only means you have
 * already worked this station on this band.
 *
 * Fixture policy: invented callsigns and scores; the clock starts at 14:32 UTC
 * and moves one minute with each contact.
 */

import {useRef, useState, type CSSProperties, type FormEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

// ============= COUNTRIES, by the first letters of a callsign =============

const HOME = {call: 'W9KEY', lon: -88, lat: 42};

type Place = [start: string, name: string, continent: string, zone: number, lon: number, lat: number];

const PLACES: Place[] = [
  ['W', 'United States', 'NA', 4, -95, 39], ['K', 'United States', 'NA', 4, -95, 39], ['N', 'United States', 'NA', 4, -95, 39],
  ['KH6', 'Hawaii', 'OC', 31, -157.8, 21.3], ['KL', 'Alaska', 'NA', 1, -150, 61.2], ['KP4', 'Puerto Rico', 'NA', 8, -66, 18.4],
  ['VE', 'Canada', 'NA', 4, -79.4, 43.7], ['VE7', 'Western Canada', 'NA', 3, -123, 49.3], ['VO2', 'Labrador', 'NA', 2, -60, 53.3],
  ['XE', 'Mexico', 'NA', 6, -99, 19.4], ['TI', 'Costa Rica', 'NA', 7, -84, 10], ['PJ2', 'Curaçao', 'SA', 9, -69, 12.2],
  ['HC', 'Ecuador', 'SA', 10, -78.5, -0.2], ['PY', 'Brazil', 'SA', 11, -46.6, -23.5], ['CE', 'Chile', 'SA', 12, -70.7, -33.5], ['LU', 'Argentina', 'SA', 13, -58.4, -34.6],
  ['G', 'England', 'EU', 14, -1.5, 52.5], ['DL', 'Germany', 'EU', 14, 10, 51], ['F', 'France', 'EU', 14, 2.3, 47], ['EA', 'Spain', 'EU', 14, -3.7, 40.4], ['ON', 'Belgium', 'EU', 14, 4.4, 50.8],
  ['I', 'Italy', 'EU', 15, 12.5, 42], ['OK', 'Czechia', 'EU', 15, 14.4, 50], ['SP', 'Poland', 'EU', 15, 21, 52.2], ['OH', 'Finland', 'EU', 15, 25, 61.5],
  ['UA', 'Russia', 'EU', 16, 37.6, 55.7], ['UR', 'Ukraine', 'EU', 16, 30.5, 50.4], ['UN', 'Kazakhstan', 'AS', 17, 71.4, 51.2], ['UA9', 'Siberia', 'AS', 18, 83, 55], ['UA0', 'Eastern Russia', 'AS', 19, 132, 43.1],
  ['LZ', 'Bulgaria', 'EU', 20, 25, 42.7], ['SV', 'Greece', 'EU', 20, 23.7, 38], ['TA', 'Turkey', 'AS', 20, 32.9, 39.9], ['A6', 'Emirates', 'AS', 21, 55.3, 25.2],
  ['VU', 'India', 'AS', 22, 77.6, 13], ['JT', 'Mongolia', 'AS', 23, 106.9, 47.9], ['BY', 'China', 'AS', 24, 116.4, 32], ['JA', 'Japan', 'AS', 25, 139.7, 35.7], ['HL', 'Korea', 'AS', 25, 127, 37.5],
  ['HS', 'Thailand', 'AS', 26, 100.5, 13.8], ['DU', 'Philippines', 'OC', 27, 121, 14.6], ['YB', 'Indonesia', 'OC', 28, 106.8, -6.2], ['9V', 'Singapore', 'AS', 28, 103.8, 1.3],
  ['VK6', 'Western Australia', 'OC', 29, 116, -32], ['VK', 'Australia', 'OC', 30, 149, -34], ['ZL', 'New Zealand', 'OC', 32, 174.8, -41.3],
  ['CN', 'Morocco', 'AF', 33, -7.6, 33.6], ['SU', 'Egypt', 'AF', 34, 31.2, 30], ['D4', 'Cape Verde', 'AF', 35, -23.5, 15], ['TJ', 'Cameroon', 'AF', 36, 11.5, 3.9],
  ['5Z', 'Kenya', 'AF', 37, 36.8, -1.3], ['ZS', 'South Africa', 'AF', 38, 28, -26.2], ['FR', 'Réunion', 'AF', 39, 55.5, -21.1], ['OX', 'Greenland', 'NA', 40, -51.7, 64.2], ['TF', 'Iceland', 'EU', 40, -21.9, 64.1],
];

const BY_LENGTH = [...PLACES].sort((one, two) => two[0].length - one[0].length);

/** The longest matching start wins, so KH6 is Hawaii before K is the mainland. */
function placeOf(call: string): Place | null {
  const found = BY_LENGTH.find(place => call.startsWith(place[0]));
  if (!found) return null;
  if (found[1] !== 'United States') return found;
  const digit = call.match(/\\d/)?.[0];
  if (digit === undefined) return found;
  if ('67'.includes(digit)) return [found[0], found[1], 'NA', 3, -119, 39];
  if ('1234'.includes(digit)) return [found[0], found[1], 'NA', 5, -76, 38];
  return found;
}

const ZONES: [lon: number, lat: number][] = [
  [-140, 64], [-68, 56], [-118, 45], [-99, 45], [-74, 40], [-104, 25], [-86, 13], [-68, 21], [-62, 5], [-73, -11], [-50, -14], [-72, -32], [-62, -41], [0, 46], [17, 47], [44, 56], [66, 47], [95, 60], [143, 63], [28, 38],
  [48, 27], [79, 20], [96, 40], [111, 27], [134, 38], [101, 17], [126, 12], [112, -2], [122, -25], [145, -26], [-160, 10], [172, -36], [1, 29], [28, 20], [-6, 12], [17, 2], [39, 4], [23, -29], [47, -19], [-37, 72],
];

// ============= BANDS AND WHAT IS ALREADY IN THE LOG =============

const BANDS = ['160', '80', '40', '20', '15', '10'] as const;
type Band = (typeof BANDS)[number];

interface Earlier {
  contacts: number;
  points: number;
  zones: number[];
  /** Countries worked, by the start of the callsign, and how many more not in the table. */
  countries: string[];
  more: number;
}

const EARLIER: Record<Band, Earlier> = {
  '160': {contacts: 48, points: 102, zones: [3, 4, 5, 8, 14, 15], countries: ['W', 'VE', 'G', 'DL', 'KP4'], more: 4},
  '80': {contacts: 131, points: 301, zones: [3, 4, 5, 6, 7, 8, 9, 14, 15, 16, 20, 33], countries: ['W', 'VE', 'XE', 'G', 'DL', 'F', 'EA', 'I', 'OK', 'CN', 'LZ'], more: 17},
  '40': {contacts: 264, points: 690, zones: [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 20, 25, 30, 31, 32, 33, 35], countries: ['W', 'VE', 'XE', 'PY', 'LU', 'G', 'DL', 'F', 'EA', 'ON', 'I', 'OK', 'SP', 'UA', 'UR', 'JA', 'VK', 'ZL', 'KH6', 'CN'], more: 31},
  '20': {contacts: 288, points: 768, zones: [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 17, 20, 21, 30, 31, 33, 34, 40], countries: ['W', 'VE', 'XE', 'KL', 'HC', 'PY', 'LU', 'G', 'DL', 'F', 'EA', 'ON', 'I', 'OK', 'SP', 'OH', 'UA', 'UR', 'LZ', 'SV', 'VK', 'KH6', 'TF', 'SU'], more: 38},
  '15': {contacts: 175, points: 470, zones: [3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 20, 33, 35, 36, 38], countries: ['W', 'TI', 'PJ2', 'PY', 'CE', 'LU', 'G', 'DL', 'F', 'EA', 'I', 'SP', 'CN', 'D4', 'ZS'], more: 22},
  '10': {contacts: 48, points: 131, zones: [8, 9, 11, 13, 14, 33], countries: ['KP4', 'PJ2', 'PY', 'LU', 'EA'], more: 6},
};

interface Contact {
  id: number;
  call: string;
  band: Band;
  minute: number;
}

const START_MINUTE = 14 * 60 + 32;

const RECENT: [string, Band, number][] = [
  ['DL5QRO', '20', 1], ['OH2BAY', '20', 1], ['F6LUX', '20', 2], ['EA3VOX', '20', 3], ['SP9DAH', '20', 4], ['UR7GRID', '20', 5], ['G4DOT', '20', 5],
  ['PY2SOL', '15', 6], ['ZS6CAPE', '15', 7], ['I2ROMA', '15', 8], ['LU8SUR', '15', 9], ['EA8ISLA', '15', 10], ['D4SAL', '10', 11], ['PJ2SEA', '10', 12],
];

const FIRST_LOG: Contact[] = RECENT.map(([call, band, ago], index) => ({id: RECENT.length - index, call, band, minute: START_MINUTE - ago}));

/** Contacts in each ten minutes before the log above begins, oldest first. */
const OLD_RATE = [6, 9, 12, 15, 14, 11, 16, 18, 13, 8, 5, 10, 14, 17, 15, 12];
const LOG_BEGINS = 14 * 60 + 20;

const ON_AIR: Record<Band, [call: string, frequency: string][]> = {
  '160': [['OK1NOC', '1,843'], ['K4BASS', '1,851']],
  '80': [['CE3ANDES', '3,772'], ['UA3SNOW', '3,785'], ['W6PINE', '3,801']],
  '40': [['YB1RAIN', '7,128'], ['TA2BLUE', '7,144'], ['VE7FIR', '7,176'], ['JA7SORA', '7,181'], ['ZS1WAVE', '7,190']],
  '20': [['JA1HOSHI', '14,182'], ['DL5QRO', '14,195'], ['A65DUNE', '14,207'], ['ZL2KIWI', '14,226'], ['SV9MARE', '14,241'], ['5Z4RIFT', '14,258']],
  '15': [['VK6SAND', '21,224'], ['HC2SUN', '21,238'], ['OH8AURA', '21,255'], ['PY2SOL', '21,270'], ['FR4LAVA', '21,291']],
  '10': [['CE4WINE', '28,410'], ['TI5RANA', '28,433'], ['I8ETNA', '28,455'], ['N7MESA', '28,470']],
};

// ============= SCORE =============

/** Farther away earns more: another continent 3, this one 2, this country 0. */
function pointsFor(place: Place): number {
  return place[2] !== 'NA' ? 3 : place[1] === 'United States' ? 0 : 2;
}

interface Tally {
  contacts: number;
  points: number;
  zones: Record<Band, Set<number>>;
  countries: Record<Band, Set<string>>;
  zoneCount: number;
  countryCount: number;
  score: number;
}

function tallyOf(log: Contact[]): Tally {
  let contacts = log.length;
  let points = 0;
  let zoneCount = 0;
  let countryCount = 0;
  const zones = {} as Record<Band, Set<number>>;
  const countries = {} as Record<Band, Set<string>>;
  for (const band of BANDS) {
    const earlier = EARLIER[band];
    contacts += earlier.contacts;
    points += earlier.points;
    zones[band] = new Set(earlier.zones);
    countries[band] = new Set(earlier.countries.map(start => placeOf(start)?.[1] ?? start));
    countryCount += earlier.more;
  }
  for (const one of log) {
    const place = placeOf(one.call);
    if (!place) continue;
    points += pointsFor(place);
    zones[one.band].add(place[3]);
    countries[one.band].add(place[1]);
  }
  for (const band of BANDS) {
    zoneCount += zones[band].size;
    countryCount += countries[band].size;
  }
  return {contacts, points, zones, countries, zoneCount, countryCount, score: points * (zoneCount + countryCount)};
}

function number(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function clock(minute: number): string {
  return \`\${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:\${String(minute % 60).padStart(2, '0')}\`;
}

// ============= MAP MATH =============

const RADIUS = 200;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Heading in degrees and how far around the world, 0 to 180. */
function bearing(lon: number, lat: number): {heading: number; far: number} {
  const from = rad(HOME.lat);
  const to = rad(lat);
  const turn = rad(lon - HOME.lon);
  const cosine = Math.sin(from) * Math.sin(to) + Math.cos(from) * Math.cos(to) * Math.cos(turn);
  const heading = Math.atan2(Math.sin(turn) * Math.cos(to), Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(turn));
  return {heading: (heading * 180) / Math.PI, far: (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI};
}

function polar(heading: number, reach: number): [number, number] {
  return [reach * Math.sin(rad(heading)), -reach * Math.cos(rad(heading))];
}

function onMap(lon: number, lat: number): [number, number] {
  const {heading, far} = bearing(lon, lat);
  return polar(heading, (far / 180) * RADIUS);
}

/** Zone numbers sit at each zone's middle, then nudge apart until none overlap. */
const ZONE_SPOTS: [number, number][] = (() => {
  const spots = ZONES.map(([lon, lat]) => onMap(lon, lat));
  for (let pass = 0; pass < 120; pass += 1) {
    for (let one = 0; one < spots.length; one += 1) {
      const [x, y] = spots[one];
      const fromHome = Math.hypot(x, y);
      if (fromHome < 20) spots[one] = [(x / fromHome) * 20, (y / fromHome) * 20];
      for (let two = one + 1; two < spots.length; two += 1) {
        const across = spots[two][0] - spots[one][0];
        const down = spots[two][1] - spots[one][1];
        const apart = Math.hypot(across, down);
        if (apart >= 21) continue;
        const push = (21 - apart) / 2 / (apart || 1);
        spots[one] = [spots[one][0] - across * push, spots[one][1] - down * push];
        spots[two] = [spots[two][0] + across * push, spots[two][1] + down * push];
      }
    }
  }
  return spots;
})();

/** Where day turns to night: every point a quarter turn from the sun. */
function nightEdge(minute: number): string {
  const sun = {lon: (720 - minute) / 4 - 4, lat: -12};
  const points: string[] = [];
  for (let turn = 0; turn < 360; turn += 5) {
    const lat = Math.asin(Math.cos(rad(sun.lat)) * Math.cos(rad(turn)));
    const lon = rad(sun.lon) + Math.atan2(Math.sin(rad(turn)), -Math.sin(rad(sun.lat)) * Math.cos(rad(turn)));
    points.push(onMap((lon * 180) / Math.PI, (lat * 180) / Math.PI).map(value => value.toFixed(1)).join(' '));
  }
  return \`M\${RADIUS} 0A\${RADIUS} \${RADIUS} 0 1 0 \${-RADIUS} 0A\${RADIUS} \${RADIUS} 0 1 0 \${RADIUS} 0ZM\${points.join('L')}Z\`;
}

/** Land seen from Chicago, every direction and distance true (Natural Earth, public domain). */
const LAND =
  'M23 134.5l-1 1.5-1.5 1-2.5 .5-2 0 1-1 1.5-1 1.5-.5 2.5-1zM15 125.5l-1 1.5-1.5 .5-2.5-.5 1.5-1 1.5-1 1-1.5 1 1zM-18 145.5l-2-.5 1.5 0-1.5-.5 2-.5 2.5 0 2-.5-1.5-1-2.5 0-2-.5-2-1-2.5-.5-2-.5 2-.5-1-1-2-1-2 0-2 0-2.5-.5-4-1.5 1.5 .5 2-.5 .5-1.5-1-1 1-1.5 2-.5 1.5-.5 2 0 2.5-.5 1.5 0 2 0 2-.5 1.5 0 2 0 2 .5 2 .5 1.5-.5 2 0-1.5-1.5-1-1 1.5 0 2 0 2 1 2-.5 1.5 0 1.5-.5 1.5 .5 2.5 .5 1.5 0 1.5 0 2 0 2 0 1.5-.5 2 0 1.5-.5 .5-1.5 0-2 1.5-1 1-2 1.5-1 1.5-.5 2-1 1.5-.5 1.5-.5 1.5-1-1 1.5-2 0-1.5 1-1 1.5-1.5 .5-1.5 .5 1 1.5 0 2-.5 2-.5 2-1.5 .5-1.5 .5-2 1-2 .5-1.5 .5-2 0-2 0 1.5 1-1.5 .5-1.5 1 2 1.5 1.5 1.5 1.5 .5 0 1.5 2-.5 2-.5 2 0 2 .5 2-.5 2 0 2 0 2-.5 1.5-1-2 0 1-1.5 2-.5 2-.5 2.5-.5 2 0 2 0 2-.5 2.5 0 2.5-1 2-1.5 2-.5 2.5-.5 2.5-1 1.5 1 2-1.5 2 1.5 1.5 .5 1.5 0 2 0 2-1-.5 1.5 2.5 0 1.5 1.5-1 2 0 1.5 2 1 2 0 2-.5-.5 1-1 1.5-1.5 1 1.5 .5 1.5 1 2 .5 0 1.5 2 0 .5 1.5-2.5 2-2 1-2 1-2 1-2 1-2 1-1.5 1-2.5 1-1.5 .5-1.5 2-2 1-2 1-2 .5-1.5 1-5 1-2.5-.5-1-1-1.5 1-1.5-.5-2.5 0-2 .5 0 1.5 1 1.5-2.5 1-1.5 .5-2 .5-1.5 2-1.5 1-1.5 .5-1.5 .5-2.5 .5-2.5 .5-2 .5-3 .5-2 .5-2 .5-1.5-.5-2.5 0-3 0-2.5 0-2.5 0-2.5 0-2 0-2 0-2-.5-2.5 0-3-.5-2.5 0-2.5-.5-2.5 0-2 0-2.5-.5-5 0-3-1.5-2-1.5-2-1-2-.5-3-1-2.5-.5-2.5-1-2.5-.5-2.5-1-2.5-1-2-2.5-1-1.5-1.5-1-1.5-1-2.5-1-2.5-1-1.5-1-1-1-1.5-1.5-1.5-1-2-2-1.5-1-1.5-2-2-1.5-2-1.5-2-.5 3 .5 1.5 .5 1.5 .5-1.5-2-.5-1.5-.5-2 2.5 1 2 0 2-.5-.5-1.5 2 0 2-.5 2 .5 2 .5 1.5-1.5 1.5 0 2 .5 2 1 1.5 1 2.5 1.5 1.5 1 1.5 1.5 2.5 1 1.5 .5 3 1 2.5 .5 2.5 .5 2 0 1.5 1 2.5 1 1.5 .5 2.5 .5 2.5 0 2.5 0 2 0 3 0 1.5-.5zM22.5 106l2.5 .5-1.5 1-2 .5-2-.5-2.5-.5-2-2 2 1 2 0 2-1.5zM149 103l1-3 3-4.5 2-3 1-1.5-2 4-1 3-1 1.5zM-149.5 45l1.5 2.5 1.5 .5 1.5 4.5 .5 4-1.5 0-1.5-3.5-1-3-1.5-4-.5-2zM-118.5 65l1.5 1.5 0 2 0 2 .5 1.5-1 1.5 .5 2.5-2 1-1-1-1.5-2-.5-1.5 .5-2 1.5-2 0-2.5 .5-1.5zM-119 55l1 3 0-1.5 1 2.5 1 1 2 1 0 1.5-1 1.5 0 2-.5 2-1-1.5 0-1.5-.5-1.5-1.5-1.5 0-3 0-1-1-2-.5-1.5-1.5-3-.5-1.5 1 1.5 1 1.5zM134.5 -64l2 2 1.5 1.5 .5 2 1 1 1.5 2.5 1.5 2 1.5 4 2.5 4.5 2.5 7 2 5 1.5 5 0 2.5 0 3-1.5 1.5-1.5-3.5-1.5-1.5-.5-2-1-2.5 0-1.5-1.5-4-.5-1.5-2-2-1-2-1-2-1-1.5 0-3-.5-2.5-1-2.5-1-3.5-1-1.5-2-4.5-1-1-1-1.5zM-135.5 -40.5l-1 2.5 0 2-.5 2-1.5 3-.5 1-1 3.5-1 3 0 3.5-.5 2.5 0 2.5-.5 3-.5 3 .5 2-.5 3 0 3 .5 1.5 0 3.5 0 2.5-.5 1.5 0 1.5 0 3-.5 2.5-.5 3.5-.5 1.5 0 2-.5 2-1.5 2.5-.5 3.5-.5 3.5 .5 2.5-.5 1.5-1-1-1.5 1.5-1.5-1.5-.5-1 0-2-1.5 2-1-2-1-2-1.5-2.5-.5-3.5-.5-3.5-.5-2.5-.5-2.5-.5-2 0-1.5 0-3.5-.5 2-.5-2 .5-2 .5-5-1 2.5-1 3-.5-3 0-2.5 0-4.5-.5-2.5 0-6-.5-1.5 0-4.5-1.5-4-1-1.5-1-1 0-3-2-1-1 2.5-.5 1.5-.5-2.5-.5-5 0-1.5-.5-1.5-1 1.5-1.5-2.5 0-2.5 1.5-8.5 .5-3.5 1.5-4 2-2.5 2-4.5 2-4 3.5-8 2-4 2-3 2.5-5 1.5-1.5 2-4 3-4 4-5.5 2-2-2.5 3.5 4-5-2 3-2 3 1.5-2 4-5 1.5-1.5 1.5-2 1.5-1 2-.5 2-2-1.5 2 .5 2-.5 3-.5 1.5-1 1.5-.5 2-1 2-.5 2.5-1 3 1.5 1.5 2.5-1.5-1.5 3.5 1.5-1-.5 1.5 1.5-1 1 2 0 1.5-1.5 4.5-2 2.5-.5 2-.5 2 1-1.5 1.5 .5 1.5-1-.5 3 0 2 2-3.5-1 3-1 2-1 3-.5 2.5 0 2-1 2.5-1-1-1.5 1.5-1.5 1-1 3-.5 2.5-.5 2-1 3.5-.5 2.5-1 4 2.5-.5 2-2 1-2 .5-1 1.5-1.5 1.5-1 1-1.5 0 2-1 1-.5 2-1 1.5zM-119 -95.5l1-2.5 1.5 0-.5 2.5-.5 2-.5 2-1 1.5 .5-3 .5-2zM-72.5 -140l-6.5 4.5-6.5 5-2.5 1-5 4-4.5 3.5 2.5-3 4-3 2.5-2.5 3.5-2.5 3.5-2.5 4.5-2.5 2.5-2 1.5-1 7.5-4 5-2-1 2-4.5 2.5-3.5 1.5-2 1zM-123 -37.5l-1-1.5-.5-1.5 0-2 .5-1.5 .5 1.5 0 2 1.5 1.5zM-112.5 -80.5l-3 2-1.5 3 1 1 .5 2-.5 2-1 2-1 2.5-.5 2.5-1.5 4.5-1.5 4.5-.5 2-1 2-1.5 5.5-2 1-.5 3-1.5 3-.5 1.5 0 2-.5 2.5-.5-2 0-1.5 0-2.5 .5-2.5 1-2.5 1-2.5 .5-3-1-2.5-1 1.5 0-2.5 0-2.5 1.5-3.5 .5-2.5 0-3 1.5 1 2-2.5 1.5-2 2.5-5.5 .5-2 3-5 .5-1.5 2-3 0 2-1 2 2-4 1.5-1.5 1-2 1.5-1.5-1 3-2 5zM-97.5 -102.5l-.5-1.5 1-1.5 2-2.5 3-3.5 1.5-2-4.5 2-3 5.5 0-2 1-2-4.5 3-4 2.5 .5-2 1.5-1.5 2-.5 2.5-2 1.5-.5 1-1.5-2.5 1-3 .5 1-1.5 1.5-1 3.5-.5 3-2 1.5 1 1.5 .5 0 2.5-2 1.5-2.5 3-2 2.5 0 2zM-102.5 -94.5l-1.5 0-1.5 .5 1.5-2 3-1.5-.5 2.5zM-60.5 -145.5l4-2 4.5-1 6.5-1.5 2 0 4-.5 3 0 4 .5 4 0 2 .5 1.5 .5 4 0 2 1 3 0 4 1-1.5 .5-5.5 .5-3.5-.5-3 0-2.5 0-4-.5-3.5 1-3.5 .5-3 0-3.5 .5-1.5-.5-3 .5-2 0-3 1-2.5 .5zM-83 -119l-4 2.5 2.5-2.5-2-.5 1-2-2 0-2-.5 3-3.5 2.5-.5 2-2 2-1 2.5-2.5 2-1 2-1.5 2.5-1.5 3 0 1.5-.5 3-1 2 .5 0 2-2.5 1-2 1.5 0 1.5-3 2.5-.5 1.5-1 2-1 1.5-.5 1.5-1 2-2 1-2.5 1-2 1.5 .5-1.5 0-2.5-3.5 1.5zM-87 -102l-2 .5 1-1.5-2 0 2.5-3 2-.5 2-.5 .5-1.5 1-2 .5 2-2 1.5-.5 1.5-.5 2-1 1zM35.5 -141l3 1 0 2.5-2.5 1-1.5-1-1.5-2.5 1-1zM-79.5 -103.5l-2.5 .5 1.5-1.5-1.5 .5 1.5-1 1.5-1 2 0-1.5 2zM-64 -109l-1.5 1-2.5 .5 0-2-2.5 0-1.5 1.5-3 2-1.5 0 1.5-1.5 1-1 2-1 1.5-1.5 1.5-.5 2-.5 2.5 0 1.5 2.5zM16.5 23.5l2-.5 1.5 .5-.5 1-1.5 1-1.5 0-2 0 2-.5-1-1.5zM-43.5 -122.5l1.5-1.5 2-.5 0 1.5-2 1.5-2 .5zM8.5 21l2 .5 1.5 1 2 .5-1.5 1-1.5 0-1-1-2-1-1.5 0-2 0-1.5 .5 1.5-1 1.5-1 1.5 0zM-59.5 -79l-1.5-.5-.5-2 1-2-.5-2 2-.5 1.5-2 .5-1.5 1-1.5-2 1-1.5-1.5 1-1 2 0 1 1.5 0 2.5-1.5 2-1 1.5 1.5 1.5-1 2 1.5 2 1.5 0 .5 1.5-2.5 .5-1.5-1.5zM-52 -75l-2 1.5-.5-2.5 2-1.5-.5-2 2 1 1 1.5-1 1.5zM22 -14l1.5 1 1.5 0 1 2-1.5-.5-1 1.5-2.5 0 0-2 0-2 1-1zM-43.5 -73.5l-2.5 .5 1-1.5-1.5-.5-2 .5-.5-1.5 2.5 .5 2.5 .5 1.5 .5 3 .5-1.5 1zM44.5 -39l.5 1.5-1.5 0-2-1.5 1-2 1.5 1zM38 -44.5l1.5 1 2 .5 1.5-.5 2-.5 1.5-.5 1.5 1.5-.5 2.5 0 1.5-1-1.5-2 0-1-1.5-1 .5-2-.5-2-.5zM27 -43l2 .5 .5 2.5-1.5 2-1.5-1.5 0-1.5zM-26.5 -51.5l-1.5 2.5-1 3-2-1 0-1.5 1-1.5-2-1-1.5 .5-2-2-1-1-1.5-1 .5-2.5 0-1.5-1.5-1-3 .5-1.5-.5-2-1.5-1-1 2-2 3 0 1.5 .5 1 1.5 1.5 1.5 1 1 2.5 1.5-2-2.5 1.5-.5-1.5-3-.5-2 1.5-1 1-2.5 1-2-1-2.5-.5-3.5-2 .5-1 2-2 .5-2-1-3-1.5-1-2-1-2-.5-1.5-.5-2 2-1 0-1.5 0-1.5-1-2 .5-1.5-2 .5-2 .5-2.5-1 .5-1.5 1-2 1.5 1 1.5 0 2 .5 1.5 0 2-.5 1.5-1 1-2 .5 2 1.5-1 .5-2.5 1.5-1.5-2.5 .5-1.5 0-1 1.5-2 1 .5-1.5 1-2-2-.5-1.5 0-2 0-1.5 0-1.5-1.5-2 0 0-3-.5-1.5 0-2 1.5-2 1-2 2-1.5 1.5-1 3-2.5 1.5-1.5 1-1.5 4 0 3-2.5 1-1.5-2.5-1.5-3.5 0-2.5 .5-2 0-3-1-1.5-1.5 1-1.5 2.5-2 1.5-1.5 2.5-2.5 1.5 .5 2.5 .5 2.5-.5 1.5 0 2 .5 3 0 2-1 2.5 .5 .5-3 0-2-2 .5-2-.5-3-1-2 .5-2 0-3.5 0-2 0-1.5-1-2-.5-2.5 0 2-1.5 4-.5 5-.5 3 .5 3 1 1 1 1.5 0 3 .5 1.5 .5 1 1.5 0 1.5 1.5 2 2.5 1.5 1 1 1.5 1 1.5-1 3-1 1.5 0 1.5 0-.5 1.5 2.5 2.5 3 1 1.5 2 3 .5 1.5-.5 2 0 2-.5 3 .5 1.5-1.5 3.5 0 3-1 2.5 0 2.5-.5 2 0 2.5 0 2.5 0 1-2 1.5-.5 1.5-2 1.5 .5 2 0 2.5 0 1.5 0 3 2 0 1.5 0 2-.5 3 .5 2.5-1 2-2 2 3 2 2 3.5 0 2 1 2 3.5 3 2 2 2.5 1.5 2 2.5 1 1.5 1.5 1.5-1 1.5 3 2 1 2 .5 2.5-2 2.5 1 1.5 1 1 2-1 .5-1 1-1.5 1-.5-1.5-.5 1.5-1-.5-1.5-1.5-2-1.5-1-2-.5-1.5-.5 1.5-2-1-1.5-.5-2 1.5-.5 1.5 .5 2 1 1.5 .5 2 .5 1 .5 2.5 1.5 1.5 .5 1.5 1.5 1 1.5 2 2 3 2 2.5 3 2 1.5 1.5 2.5 1.5 2.5 1.5 1.5 1 2-1 1-2 .5-2-.5-1.5 1-2 1-.5 1.5-2 .5-2 .5-1.5 1.5-2 .5-1.5 1.5-1.5 0 1.5 .5 0 2-1.5 .5 2.5-.5 2-.5 2.5-2 2-.5 1.5-.5 2 .5 1.5 0 2-1.5 1.5-1 1-1.5 1-1.5 1-1.5 1 1.5 1.5-2-1.5-2.5-1-2-1-2-1.5-1.5-.5-2-1.5-1.5-1.5-2 2.5 .5 2.5 1.5 2.5 1.5 2.5 1.5 3.5 3 2.5 2.5 3 3.5 2 2.5 2.5 4 1.5 3 2.5 3.5 1 2 1 1.5 1 2 1 1.5 1.5 2.5 2.5 4 1.5 0 1 1.5 1 1.5 2.5 1 2.5 1.5 1 1.5 2.5 3 1.5 2.5 .5 2.5 1 3 0 2.5 0 3.5 .5 4.5 .5 4.5 .5 3 2 2 1 3 0 1.5 .5 3-.5 2.5-.5 3 0 2 .5 2.5 .5 2 0 2.5 0 2-.5 2.5-.5 2.5 0 2-.5 3-1 4-1 3-.5 2-1.5 2-.5 2-1.5 1-1.5 1.5-2 2.5-1 1.5-.5 1.5-2-.5 0-1.5 .5-2.5 0-1.5-1-1.5-.5-1.5-1-2.5-1.5-2 0-2-1.5-4-.5-2-.5-1.5-2-2.5-2-2-.5-2-.5-2 0-2-.5-2.5 0-3-.5-2.5-1.5-1.5-1-2-1.5-2-1.5-1-2-1-2 0-2.5-1-.5-2.5-1.5-3-1.5-1.5-1.5 0-.5 2-1 2-1.5-.5-2 1-1 2-1 3.5-1 2.5-1 1-1.5 1.5-.5 1.5-1 2.5-2 1-2.5 0-2 0-2-1-1.5-.5-2-.5-1.5 0-1-1-1.5-.5 0-2-.5-2-1.5-2-1.5-1.5-1-1-.5-1.5-.5-2-.5-2 0-1.5-.5-1.5 .5-2-.5-2 0-1.5-1.5-1-1-1.5 0-2.5-1-2 .5-2 1-1.5 0-1.5 0-2 .5-3 0-1.5 .5-1.5 .5-2 0-2 1.5 .5 2 1.5 1.5-1 .5-1.5 1-2 1.5-1 1-1.5 0-1.5-1.5-1-1-1.5 0-2.5 .5-2 .5-2 .5-2-.5-1.5-1-1.5 0-2.5-.5-1.5-1.5-1-1.5-.5-2.5-1.5-1.5 0-1 1.5 2 2.5-.5 2 .5 2-1 2-1.5 0-2-1-.5-1.5-1.5-2.5-1-1-1.5-3 0-2-.5-2.5-2-2-1.5 1-.5 2.5-.5 2-2-1.5-1-.5 .5 1.5 1 1.5 2 .5 2 1-1 1-1.5 1 1.5 1 1.5 .5 2 1.5 1.5 1 1.5-1.5 .5 1.5 1.5 1.5-1 1.5 1.5 1 1.5 1.5 1.5-1 1 1.5 .5 1.5-2 0-1.5 .5-2.5 0-1.5 1.5-2 1.5-1 1 .5 1.5 1.5-.5 2-1 1-1.5 1-1 1 2 2 1-2 0-1.5 1-1.5 1.5-1.5 1-2 .5 .5 1.5 0 3 .5 1.5 1.5 1.5 0 1.5 1.5 2 1.5 1.5 .5 2-.5 2 0 2-2 .5-2 0-1.5-1-1-1.5-1.5-.5-1-2 1-1.5 1-1.5 0-2-2.5-1.5-2 .5-2 .5 1-2-1-3-1-1.5-2-2.5-.5-1.5-.5-1.5-2 0-1.5-.5-1-2 1.5 .5 1.5 1 1.5-.5 0-2-.5-2-.5-1.5-1-2-2 0-1.5-1-1-1-1.5-1-1.5-2 0 2 1.5 2-2 .5-2 .5-2.5-1.5 0 1.5 2 .5 1.5 1.5 1.5 0 1.5-.5 1.5 .5 3 1 1 1.5 1 1-2.5 .5-2 0 .5 2-.5 1.5-4-.5-1.5-2.5-1.5-1-2-1-2.5-1.5-2.5-1.5-1-1.5-1.5-1 0-2 1-1.5-.5-3 2-1 1 3 3-1-1.5-1-.5-1.5-2.5 0-2.5 0 .5-1.5-1.5 0-3-1-1-1.5-2-.5-2-1-1-1.5 0 1.5-1 1.5-2 1.5-1-1.5 1-1.5 .5-1.5 2.5-2.5-2 0-1 1.5-1 2.5-1 1.5-2-.5-.5 1.5-1.5 0-1.5 1-2 1-1.5 .5-1.5 2-1.5-1-1.5 0 0-2-2-1-1.5 1-2 .5-1.5 1-2-1-1 1.5-1.5 1 1 1.5-2.5 2.5-2.5 .5-.5 1.5-2 1-.5 1.5-.5 1.5 0 2.5-.5 2zM50 -84l.5-1.5 1.5 .5 2 0 0-1.5-1-2.5-1.5-1.5-2.5 1 0 1.5-2-1-1.5 1 2 .5-1.5 .5 0 1.5-.5 1.5-2-.5-1-1-2 .5 1 1.5 2.5 1.5 2 1 1.5 .5 1.5-1.5 1-1.5zM-1 -30.5l1 2 1-1.5 1-1 .5 2-.5 2-1.5 1-1.5 1.5-1 1.5-1.5 2-.5 2 1 1.5 2.5 1 1.5 1 2 .5 1 2.5 1.5 2 1-1.5-.5-2 1-2 0-1.5-1.5-1.5 0-2-.5-2 2 0 1.5 .5 1.5 1 1.5 1.5 1-2 2.5 1.5 1 1 2 1.5 1.5 0 1.5 1 0 2-1 1-1.5 2-1.5 0-2 1-1 1.5-.5 1.5 2-2 1.5 0 .5 2 1.5 1 1.5-2 0 2-1 1-1.5 2 0-2.5-2 1-1 1.5-1 1.5 1 1.5-1.5 .5-1.5 .5-.5 2.5-1 2-.5-2 .5 2.5 .5 1.5-1.5 1-1 1.5-1.5 1-.5 1.5 0 1.5 1 1.5 .5 2 0 2-1.5-1-1-1.5-.5-2-1-1-2 0-1.5 0-1.5 0-1 1.5-1.5-1-1.5 0-2.5 1-1.5 1-.5 1.5-.5 2-.5 2 .5 2.5 1 1.5 1.5 1 2.5 0 1.5-.5 1-2 2-.5 1.5-.5-.5 2.5-.5 1.5-.5 2 1.5 .5 2 0 1.5 0 1 1.5-.5 2-.5 1.5 1 1.5 1.5 1 1.5-.5 2-.5 1.5 .5 2-.5 .5-1.5 1-1 2-.5 1.5-1-.5 1.5 .5 2 0-2 1.5-.5 2 0 2.5 0 1.5 0 2-1 2 .5 1 1 2 .5 1.5 1 2.5 .5 2.5-1 2.5 .5 2 2.5 .5 2 2.5 0 2.5 0 2-.5 2 .5 2.5-.5 1.5-.5 2 0 2 1 2-.5 1 1.5 .5 2.5-2 4-.5 1.5-1 1.5 0 3.5-.5 2 0 1.5-.5 1.5-1 2.5-1 2-2 1.5-2 1-2 1.5-1.5 1.5-1 1.5 0 1.5-1 2-2.5 3-1 1.5-1.5 2-1.5 1.5-1.5 1-1.5 0-2 0 .5 1.5-1 3-2 1-2.5 .5-1.5 1.5-2 1.5-1.5 0 1 1.5-1.5 1-.5 2-2.5 1 .5 1.5-1 2-1 1.5-1.5 1 .5 1.5-2 .5-1.5 1.5-1.5 0-2.5-1.5 0-2 0-2 2-2-2-.5 1.5-1 .5-2 2-2-1 1.5-.5-2 .5-2 .5-2 1.5-3 1-2 .5-1.5-.5-2 .5-2.5 1-1 0-2.5 .5-2.5 .5-2.5 0-1.5-.5-2-1.5-.5-2.5-1-2.5-1-1.5-1.5-.5-2-1.5-2-1.5-2-.5-1-2-1-.5-2 1.5-1.5-1-1 .5-1.5 .5-1.5 1.5-1.5 1-1.5 1-1-.5-2-.5-2-1-1.5-2 .5-.5 1.5-1.5-1-2-.5-1-1-1.5-1-1-1.5-1-1-2-1-1.5-.5-1.5-.5-1.5-1.5-1.5-.5-1.5 .5-2-1-2-.5-2-1.5-2-1-1-1.5-1-1 .5-2-1-2-1-2-1-1.5-1-2-1-1.5-.5-2.5-1-1.5-.5 2 .5 1.5 .5 1.5 1 1.5 .5 1.5 .5 2-1.5-1-.5-2-1-1-1-1.5 .5-1.5-.5-2.5-.5-2-.5-1.5-1.5-1.5-.5-2.5 0-1.5-.5-2 0-1.5 1-2 1-1.5 1-2 .5-1.5 0-1.5 1 2 1-2-1-2-1-1.5 .5-1.5 0-2 0-1.5 0-2 .5-2.5-1.5-1.5 0-2-1-1.5-1-1.5-1-.5-2-1 1.5-1-2 0-2 .5-2.5-.5-1.5-.5-2-1 2 0 2 1 1.5-.5 0-2 .5-1.5 0-2 1.5-1 2 .5 1 1 .5-2 0-1.5 2 .5 1.5-1.5 2 .5 1.5 0 1.5 1 .5 1.5 0 2 1 1 1 2 1.5 1 1.5 .5 1 1.5 1.5 .5 1 1.5 1.5 1 1 1 1.5 0 1.5 1 2 .5 1.5 0 0-2 0-1.5 1.5 1zM-8.5 -36l1.5 1 1 1.5 .5 1.5-.5 1.5-1.5-.5-2.5 0-1-1.5 1.5-.5-1-1-.5-1.5 2-1zM0.5 -34.5l1.5-1 .5 2 2-.5 2 1 1.5 .5 0 2 2 0 1.5 1 0 2-2-1 1 1.5 1 1.5-2 0 2 1.5-3 0-1.5-1.5-2 .5 1.5-1.5 0-2.5-1-1-1-1-2 0-2-.5-1-1 0-2zM-11.5 -35.5l-1.5-1.5 2-1 2 .5-1.5 1zM15 -70l1 1-.5 1.5-2 .5-1.5 1-2.5 0-2-.5 2.5-.5 1.5-.5 2.5-1zM-2 -39l1 1 2 .5 1.5 1-2 .5-2-.5 0-1.5zM3 -46l1 1-.5 1.5-.5 1.5-.5 2-.5 2-1.5 0-.5-2 .5-1.5-1-1.5 .5-2 1.5-1zM7 -49.5l1.5 0 1.5-1 1 1 1 1 2 1 1.5 1 2.5 1 0 1.5 2.5 .5 0 2.5 1-1.5 .5 3-.5 1.5 .5 2-.5 1.5-.5 2 1 1.5 .5 1.5 1 2-2 .5-1.5 0-2.5-1.5-1-1.5-1.5-1-1-2 0-2-1 1.5 .5-2-1.5-.5-1.5-1-1.5-1.5-1.5-1-2 1 0-1.5-2-.5 1.5-2-.5-2 .5-1.5 1.5-.5-.5-1.5z';

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#94500A, #FFB65E)',
  '--color-text-accent': 'light-dark(#8A4A08, #FFBF73)',
  '--color-on-accent': 'light-dark(#FFFFFF, #331A00)',
  '--color-accent-muted': 'light-dark(#FAF0E2, #2E2517)',
  '--color-background-body': 'light-dark(#FFFFFF, #141311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141311)',
  '--color-text-secondary': 'light-dark(#66615A, #ADA79E)',
  '--ham-on': 'light-dark(#DE8B1F, #E8993A)',
  '--ham-on-ink': 'light-dark(#2B1700, #241300)',
  '--ham-off': 'light-dark(#EFECE7, #282521)',
  '--ham-sea': 'light-dark(#EDF1F2, #1B2022)',
  '--ham-land': 'light-dark(#C5CFCB, #4C5854)',
  '--ham-night': 'light-dark(rgba(28, 40, 66, 0.12), rgba(0, 0, 0, 0.46))',
  '--ham-ring': 'light-dark(rgba(40, 60, 66, 0.14), rgba(255, 255, 255, 0.10))',
  '--ham-bad': 'light-dark(#B3261E, #F58C84)',
} as CSSProperties;

const NO_END = '@media (max-width: 1119px)';
const PHONE = '@media (max-width: 899px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4, minHeight: 36},
  words: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  hideTight: {display: {default: 'inline', [PHONE]: 'none'}},
  totals: {display: 'flex', alignItems: 'baseline', columnGap: 22, margin: 0},
  total: {display: 'flex', flexDirection: 'row-reverse', alignItems: 'baseline', columnGap: 6, fontSize: 14, lineHeight: '24px'},
  totalSmall: {display: {default: 'flex', [PHONE]: 'none'}},
  totalName: {color: 'var(--color-text-secondary)'},
  totalValue: {margin: 0, fontWeight: 600},
  totalScore: {fontSize: 20, letterSpacing: '-0.01em'},

  main: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: {default: 22, [PHONE]: 16}, paddingBlockEnd: 28, maxWidth: 1180, marginInline: 'auto'},
  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 456px)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 36, rowGap: 20, alignItems: 'start'},

  // ---- field ----
  form: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 14},
  field: {display: 'flex', alignItems: 'center', gap: 10, height: 76, paddingInline: 18, borderRadius: 16, borderWidth: 2, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'}, backgroundColor: 'var(--color-background-surface)', transitionProperty: 'border-color', transitionDuration: '120ms'},
  fieldBad: {borderColor: {default: 'var(--ham-bad)', ':focus-within': 'var(--ham-bad)'}},
  input: {flexGrow: 1, minWidth: 0, width: '100%', padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: 38, [PHONE]: 30}, fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase', '::placeholder': {color: 'var(--color-text-disabled)', textTransform: 'none', letterSpacing: '-0.01em', fontWeight: 400}},
  submit: {flexShrink: 0},
  answer: {minHeight: 92},
  country: {fontSize: 21, lineHeight: '28px', letterSpacing: '-0.01em', fontWeight: 650},
  line: {margin: 0, fontSize: 15, lineHeight: '23px'},
  quiet: {color: 'var(--color-text-secondary)'},
  gain: {color: 'var(--color-text-accent)', fontWeight: 600},
  bad: {color: 'var(--ham-bad)', fontWeight: 600},

  sideTitle: {fontSize: 15, lineHeight: '20px'},
  sectionHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, marginBlockEnd: 6},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  air: {marginBlockStart: 14},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  heard: {
    display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, width: '100%', minHeight: 38, paddingInline: 10, marginInline: -10, boxSizing: 'content-box',
    borderWidth: 0, borderRadius: 8, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontFamily: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2,
  },
  heardWrap: {paddingInline: 10, marginInline: -10, overflow: 'visible'},
  heardOn: {backgroundColor: 'var(--color-accent-muted)'},
  call: {fontWeight: 600, letterSpacing: '0.02em'},
  callDone: {color: 'var(--color-text-secondary)', fontWeight: 400},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  end: {textAlign: 'end', whiteSpace: 'nowrap'},

  // ---- map ----
  map: {display: 'block', width: '100%', maxWidth: 456, marginInline: 'auto', height: 'auto', fontFamily: 'inherit', userSelect: 'none', overflow: 'visible'},
  zoneDot: {cursor: 'pointer'},
  beam: {transitionProperty: 'transform', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.7, 0.2, 1)'},
  mapNote: {textAlign: 'center', marginBlockStart: 6},

  // ---- zone sheet ----
  sheet: {marginBlockStart: {default: 18, [PHONE]: 26}},
  zoneRow: {display: 'grid', gridTemplateColumns: {default: '52px repeat(40, minmax(0, 1fr)) 44px', [PHONE]: '34px repeat(40, minmax(0, 1fr)) 24px'}, columnGap: {default: 2, [PHONE]: 1}, alignItems: 'center', minHeight: {default: 27, [PHONE]: 26}},
  zoneHead: {fontSize: 12, lineHeight: '18px', color: 'var(--color-text-secondary)', textAlign: 'center', minWidth: 0},
  zoneHeadMinor: {display: {default: 'block', [PHONE]: 'none'}},
  zoneHeadSpan: {gridColumn: {default: 'auto', [PHONE]: 'span 5'}, textAlign: {default: 'center', [PHONE]: 'start'}},
  bandButton: {padding: 0, height: 24, borderWidth: 0, borderRadius: 6, backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 14, color: 'var(--color-text-secondary)', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  bandOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  cell: {height: {default: 23, [PHONE]: 18}, borderRadius: {default: 4, [PHONE]: 2}, backgroundColor: 'var(--ham-off)', transitionProperty: 'background-color', transitionDuration: '260ms'},
  cellOn: {backgroundColor: 'var(--ham-on)'},
  cellWant: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)'},
  rowCount: {fontSize: 14, textAlign: 'end'},

  // ---- panel ----
  side: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22, paddingInline: {default: 22, [NO_END]: 28, [PHONE]: 16}, paddingBlock: {default: 22, [NO_END]: 4}, maxWidth: {default: 'none', [NO_END]: 1180}, marginInline: 'auto', boxSizing: 'border-box', width: '100%'},
  rate: {display: 'flex', alignItems: 'baseline', gap: 6},
  rateBig: {fontSize: 34, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 74, marginBlockStart: 8},
  bar: (height: string) => ({flexGrow: 1, flexBasis: 0, height, minHeight: 2, borderRadius: 3, backgroundColor: 'var(--ham-off)'}),
  barHour: {backgroundColor: 'var(--ham-on)'},
  barNow: {backgroundImage: 'repeating-linear-gradient(135deg, var(--ham-on) 0 3px, var(--ham-off) 3px 6px)', backgroundColor: 'transparent'},
  barTimes: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 4},
  entry: {display: 'grid', gridTemplateColumns: '44px 92px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 38, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  entryBand: {color: 'var(--color-text-secondary)', textAlign: 'end'},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 13v9.500M9.500 22.500h9M9.800 13.800a6 6 0 0 1 0-7.600M18.200 13.800a6 6 0 0 0 0-7.600M6.700 16.200a10 10 0 0 1 0-12.400M21.300 16.200a10 10 0 0 0 0-12.400" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinecap="round" />
      <circle cx="14" cy="10" r="2" fill="var(--color-on-accent)" />
    </svg>
  );
}

interface WorldMapProps {
  worked: Set<number>;
  band: Band;
  minute: number;
  target: {lon: number; lat: number; zone: number} | null;
  isDone: boolean;
  onZone: (zone: number) => void;
}

function WorldMap({worked, band, minute, target, isDone, onZone}: WorldMapProps) {
  const aim = target ? bearing(target.lon, target.lat) : null;
  const heading = aim ? (Math.round(aim.heading) + 360) % 360 : 0;
  const spot = target ? onMap(target.lon, target.lat) : null;
  const ink = isDone ? 'var(--ham-bad)' : 'var(--color-text-primary)';
  const isOnNumber = spot !== null && ZONE_SPOTS.some(([x, y]) => Math.hypot(x - spot[0], y - spot[1]) < 15);
  const rim = polar(heading, RADIUS + 15);
  return (
    <svg viewBox="-224 -224 448 448" role="group" aria-label={\`World map centered on \${HOME.call}. \${worked.size} of 40 zones worked on \${band} meters.\`} {...stylex.props(s.map)}>
      <circle r={RADIUS} fill="var(--ham-sea)" />
      <path d={LAND} fill="var(--ham-land)" fillRule="evenodd" />
      <path d={nightEdge(minute)} fill="var(--ham-night)" fillRule="evenodd" />
      {[0.25, 0.5, 0.75, 1].map(share => (
        <circle key={share} r={RADIUS * share} fill="none" stroke="var(--ham-ring)" />
      ))}
      {[['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([letter, turn]) => {
        const [x, y] = polar(Number(turn), RADIUS + 15);
        const isUnder = aim !== null && Math.abs(((heading - Number(turn) + 540) % 360) - 180) < 14;
        return isUnder ? null : (
          <text key={letter} x={x} y={y + 5} textAnchor="middle" fontSize="13" fill="var(--color-text-secondary)">
            {letter}
          </text>
        );
      })}
      {aim && (
        <g {...stylex.props(s.beam)} style={{transform: \`rotate(\${aim.heading}deg)\`}}>
          <path d={\`M0 0L-20 \${-RADIUS + 1}A\${RADIUS} \${RADIUS} 0 0 1 20 \${-RADIUS + 1}Z\`} fill={ink} opacity="0.13" />
          <path d={\`M0 0V\${-RADIUS}\`} stroke={ink} strokeWidth="1.500" strokeDasharray="1 5" strokeLinecap="round" />
        </g>
      )}
      {spot && <path d={\`M0 0L\${spot[0].toFixed(1)} \${spot[1].toFixed(1)}\`} stroke={ink} strokeWidth="2.500" strokeLinecap="round" />}
      {ZONE_SPOTS.map(([x, y], index) => {
        const zone = index + 1;
        const isOn = worked.has(zone);
        return (
          <g key={zone} role="button" aria-label={\`Zone \${zone}, \${isOn ? 'worked' : 'not worked yet'}\`} onClick={() => onZone(zone)} {...stylex.props(s.zoneDot)}>
            <circle cx={x} cy={y} r="9.500" fill={isOn ? 'var(--ham-on)' : 'var(--color-background-body)'} stroke={target?.zone === zone ? 'var(--color-text-primary)' : 'none'} strokeWidth="2.500" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="11.500" fontWeight="600" fill={isOn ? 'var(--ham-on-ink)' : 'var(--color-text-primary)'}>
              {zone}
            </text>
          </g>
        );
      })}
      <circle r="6" fill="var(--color-text-primary)" stroke="var(--color-background-body)" strokeWidth="2" />
      {spot && aim && (
        <g>
          {!isOnNumber && <circle cx={spot[0]} cy={spot[1]} r="5" fill={ink} stroke="var(--color-background-body)" strokeWidth="2" />}
          <text x={rim[0]} y={rim[1] + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={ink}>
            {heading}°
          </text>
        </g>
      )}
    </svg>
  );
}

// ============= PAGE =============

export default function HamContestLogger() {
  const hasEnd = useMediaQuery('(min-width: 1120px)', true);
  const isWide = useMediaQuery('(min-width: 900px)', true);
  const [log, setLog] = useState(FIRST_LOG);
  const [band, setBand] = useState<Band>('20');
  const [typed, setTyped] = useState('JA1HOSHI');
  const [zone, setZone] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const added = log.length - FIRST_LOG.length;
  const minute = START_MINUTE + added;
  const tally = tallyOf(log);

  const call = typed.trim().toUpperCase();
  const place = call ? placeOf(call) : null;
  const isWhole = /^[A-Z0-9]{1,3}\\d[A-Z]{2,6}$/.test(call);
  const before = log.find(one => one.call === call && one.band === band);
  const isNewZone = place !== null && !tally.zones[band].has(place[3]);
  const isNewCountry = place !== null && !tally.countries[band].has(place[1]);
  const gain = place && !before ? tallyOf([{id: 0, call, band, minute}, ...log]).score - tally.score : 0;
  const aim = place ? bearing(place[4], place[5]) : null;
  const target = place ? {lon: place[4], lat: place[5], zone: place[3]} : zone ? {lon: ZONES[zone - 1][0], lat: ZONES[zone - 1][1], zone} : null;

  const type = (value: string) => {
    setTyped(value.replace(/[^a-z0-9/]/gi, ''));
    setSaid(null);
    setZone(null);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!isWhole || before || !place) return;
    setLog([{id: log.length + 1, call, band, minute: minute + 1}, ...log]);
    setSaid(\`\${call} is in the log. That added \${number(gain)}.\`);
    setTyped('');
    field.current?.focus();
  };

  const buckets = [...OLD_RATE];
  for (let start = LOG_BEGINS; start <= minute; start += 10) buckets.push(log.filter(one => one.minute >= start && one.minute < start + 10).length);
  const bars = buckets.slice(-18);
  const most = Math.max(...bars, 1);
  const lastHour = bars.slice(-6).reduce((sum, count) => sum + count, 0);

  const news = isNewZone && isNewCountry ? 'New zone and new country' : isNewZone ? 'New zone' : isNewCountry ? 'New country' : null;
  const zoneBands = zone ? BANDS.filter(one => tally.zones[one].has(zone)) : [];

  const side = (
    <div {...stylex.props(s.side)}>
      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          Contacts this hour
        </Heading>
        <div {...stylex.props(s.rate)}>
          <span {...stylex.props(s.rateBig)}>{lastHour}</span>
        </div>
        <div role="img" aria-label={\`Contacts in each ten minutes: \${bars.join(', ')}\`} {...stylex.props(s.bars)}>
          {bars.map((count, index) => (
            <span key={index} {...stylex.props(s.bar(\`\${(count / most) * 100}%\`), index >= bars.length - 6 && s.barHour, index === bars.length - 1 && s.barNow)} />
          ))}
        </div>
        <div {...stylex.props(s.small, s.barTimes)}>
          <span>3 hours ago</span>
          <span>Now</span>
        </div>
      </section>
      <section>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2} xstyle={s.sideTitle}>
            Log
          </Heading>
          {added > 0 && (
            <Button
              label={\`Undo \${log[0].call}\`}
              variant="secondary"
              size="sm"
              onClick={() => {
                setTyped(log[0].call);
                setBand(log[0].band);
                setLog(log.slice(1));
                setSaid(null);
              }}
            />
          )}
        </div>
        <ul {...stylex.props(s.list)}>
          {log.slice(0, 18).map(one => (
            <li key={one.id} {...stylex.props(s.entry)}>
              <span {...stylex.props(s.quiet)}>{clock(one.minute)}</span>
              <span {...stylex.props(s.call)}>{one.call}</span>
              <span {...stylex.props(s.cut)}>{placeOf(one.call)?.[1]}</span>
              <span {...stylex.props(s.entryBand)}>{one.band} m</span>
            </li>
          ))}
        </ul>
      </section>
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
              <div {...stylex.props(s.words)}>
                <Heading level={1} xstyle={s.title}>
                  {HOME.call}
                </Heading>
                <span {...stylex.props(s.note, s.hideTight)}>World contest, {clock(minute)} UTC, {Math.floor((2880 - minute) / 60)} hours left</span>
              </div>
              <dl {...stylex.props(s.totals)}>
                {([['contacts', tally.contacts], ['zones', tally.zoneCount], ['countries', tally.countryCount]] as const).map(([name, value]) => (
                  <div key={name} {...stylex.props(s.total, s.totalSmall)}>
                    <dt {...stylex.props(s.totalName)}>{name}</dt>
                    <dd {...stylex.props(s.totalValue)}>{number(value)}</dd>
                  </div>
                ))}
                <div {...stylex.props(s.total)}>
                  <dt {...stylex.props(s.totalName)}>points</dt>
                  <dd {...stylex.props(s.totalValue, s.totalScore)}>{number(tally.score)}</dd>
                </div>
              </dl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Logger">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.top)}>
                <div>
                  <form onSubmit={save} {...stylex.props(s.form)}>
                    <SegmentedControl label="Band, in meters" layout="fill" value={band} onChange={value => setBand(value as Band)}>
                      {BANDS.map(one => (
                        <SegmentedControlItem key={one} value={one} label={isWide ? \`\${one} m\` : one} />
                      ))}
                    </SegmentedControl>
                    <div {...stylex.props(s.field, before !== undefined && s.fieldBad)}>
                      <input ref={field} value={typed} onChange={event => type(event.target.value)} placeholder="Callsign" aria-label="Callsign you heard" aria-describedby="ham-answer" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={10} {...stylex.props(s.input)} />
                      <span {...stylex.props(s.submit)}>
                        <Button type="submit" label="Log it" variant="primary" size="lg" isDisabled={!isWhole || !place || before !== undefined} />
                      </span>
                    </div>
                    <div id="ham-answer" aria-live="polite" {...stylex.props(s.answer)}>
                      {place && aim ? (
                        <>
                          <div {...stylex.props(s.country)}>{place[1]}</div>
                          <p {...stylex.props(s.line)}>
                            Zone {place[3]}, {number(aim.far * 69.1)} miles away. Aim at {(Math.round(aim.heading) + 360) % 360}°.
                          </p>
                          {before ? (
                            <p {...stylex.props(s.line, s.bad)}>
                              Already worked on {band} meters at {clock(before.minute)}.
                            </p>
                          ) : (
                            <p {...stylex.props(s.line, news ? s.gain : s.quiet)}>{news ? \`\${news}, adds \${number(gain)}\` : gain > 0 ? \`Adds \${number(gain)}\` : 'Same country, no points'}</p>
                          )}
                        </>
                      ) : call ? (
                        <p {...stylex.props(s.line, s.quiet)}>No country starts with {call}.</p>
                      ) : zone ? (
                        <>
                          <div {...stylex.props(s.country)}>Zone {zone}</div>
                          <p {...stylex.props(s.line)}>{zoneBands.length ? \`Worked on \${zoneBands.join(', ')} meters.\` : 'Not worked on any band yet.'}</p>
                        </>
                      ) : (
                        <p {...stylex.props(s.line, said ? s.gain : s.quiet)}>{said ?? 'Type what you hear, or pick a station below.'}</p>
                      )}
                    </div>
                  </form>

                  <section {...stylex.props(s.air)}>
                    <div {...stylex.props(s.sectionHead)}>
                      <Heading level={2} xstyle={s.sideTitle}>
                        On the air now
                      </Heading>
                      <span {...stylex.props(s.small)}>{band} meters, in kHz</span>
                    </div>
                    <ul {...stylex.props(s.list)}>
                      {ON_AIR[band].map(([other, frequency]) => {
                        const there = placeOf(other);
                        const isDone = log.some(one => one.call === other && one.band === band);
                        const isWanted = there !== null && !tally.zones[band].has(there[3]);
                        const isFresh = there !== null && !tally.countries[band].has(there[1]);
                        return (
                          <li key={other}>
                            <button
                              type="button"
                              onClick={() => {
                                type(other);
                                field.current?.focus();
                              }}
                              {...stylex.props(s.heard, other === call && s.heardOn)}>
                              <span {...stylex.props(s.call, isDone && s.callDone)}>{other}</span>
                              <span {...stylex.props(s.cut)}>
                                {there?.[1]} <span {...stylex.props(isDone ? s.quiet : s.gain)}>{isDone ? 'worked' : isWanted ? 'new zone' : isFresh ? 'new country' : ''}</span>
                              </span>
                              <span {...stylex.props(s.quiet)}>{frequency}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                </div>

                <div>
                  <WorldMap
                    worked={tally.zones[band]}
                    band={band}
                    minute={minute}
                    target={target}
                    isDone={before !== undefined}
                    onZone={next => {
                      type('');
                      setZone(next);
                    }}
                  />
                  <p {...stylex.props(s.small, s.mapNote)}>
                    Filled zones are worked on {band} m. Shade is night.
                  </p>
                </div>
              </div>

              <section {...stylex.props(s.sheet)}>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.sideTitle}>
                    Zones worked on each band
                  </Heading>
                </div>
                <div aria-hidden="true" {...stylex.props(s.zoneRow)}>
                  <span />
                  {ZONES.map((_, index) => (
                    <span key={index} {...stylex.props(s.zoneHead, index % 5 !== 0 && s.zoneHeadMinor, index % 5 === 0 && s.zoneHeadSpan)}>
                      {index + 1}
                    </span>
                  ))}
                </div>
                {BANDS.map(one => (
                  <div key={one} {...stylex.props(s.zoneRow)}>
                    <button type="button" aria-pressed={one === band} aria-label={\`\${one} meters, \${tally.zones[one].size} of 40 zones\`} onClick={() => setBand(one)} {...stylex.props(s.bandButton, one === band && s.bandOn)}>
                      {one}
                      <span {...stylex.props(s.hideTight)}> m</span>
                    </button>
                    {ZONES.map((_, index) => (
                      <span key={index} aria-hidden="true" {...stylex.props(s.cell, tally.zones[one].has(index + 1) && s.cellOn, one === band && target?.zone === index + 1 && s.cellWant)} />
                    ))}
                    <span {...stylex.props(s.rowCount, one !== band && s.quiet)}>{tally.zones[one].size}</span>
                  </div>
                ))}
              </section>
            </div>
            {!hasEnd && side}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={336} padding={0} label="Rate and log">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};