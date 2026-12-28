var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Employee Profile: one person’s record, and a way to walk to everyone around
 * them.
 *
 * Frame: LayoutHeader 52 (breadcrumbs, find someone) | LayoutPanel start 300
 * (portrait, contact, facts) | LayoutContent with three tabs. Overview holds
 * the team tree, the staircase of time at the company, time off and equipment.
 * Pay holds total pay and salary history, hidden until asked for. Documents
 * holds signed and unsigned papers.
 *
 * Fourteen people share one record shape. Choosing anyone in the tree or the
 * finder loads their whole record. Leave decisions, equipment changes and
 * document reminders stay with the person as you move around.
 *
 * Responsive contract:
 * - >=1000px: identity panel beside the content.
 * - <1000px: identity sits on top as a banner.
 * - <720px: tree nodes drop job titles, two-column sections stack.
 *
 * Fixture policy: today is fixed at July 6, 2026. Portraits are drawn from a
 * few parts. No clocks, randomness or network.
 */

import {Fragment, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, PlusIcon} from 'lucide-react';

// ============= PEOPLE =============

type Hair = 'short' | 'long' | 'bun' | 'curly' | 'cap';
interface Look {bg: string; skin: string; hair: string; shirt: string; cut: Hair; beard?: boolean; glasses?: boolean}
type Kind = 'joined' | 'raise' | 'promoted';
interface Moment {at: number; date: string; kind: Kind; title: string; level: string; pay: number; note: string}
type GearKind = 'laptop' | 'monitor' | 'phone' | 'key';
interface Gear {id: string; kind: GearKind; name: string; tag: string; since: string}
interface Ask {when: string; days: number; note: string}
interface Person {
  id: string; name: string; dept: string; place: string; boss: string | null; look: Look; phone: string;
  moments: Moment[]; gear: Gear[]; days: number; taken: number; booked: number; ask?: Ask; bonus: number; equity: number;
}

const at = (y: number, date: string, kind: Kind, title: string, level: string, pay: number, note: string): Moment => ({at: y, date, kind, title, level, pay: pay * 1000, note});
const g = (kind: GearKind, name: string, tag: string, since: string): Gear => ({id: tag, kind, name, tag, since});
const mac = (n: string, since: string) => g('laptop', 'MacBook Pro 16”', \`KL-\${n}\`, since);
const key = (n: string, since: string) => g('key', 'YubiKey 5C', \`KL-\${n}\`, since);

const PEOPLE: Person[] = [
  {
    id: 'camille', name: 'Camille Duarte', dept: 'Leadership', place: 'San Francisco', boss: null, phone: '(415) 555-0100',
    look: {bg: '#c9d8c5', skin: '#c98d62', hair: '#2a1c17', shirt: '#3d3a4b', cut: 'long'},
    moments: [at(2018, 'January 8, 2018', 'joined', 'Founder and CEO', 'Founder', 160, 'Started the company with two engineers and one customer.'), at(2023, 'January 1, 2023', 'raise', 'Founder and CEO', 'Founder', 240, 'First raise in five years, set by the board.')],
    gear: [mac('0002', 'March 2025'), g('phone', 'iPhone 17', 'KL-0311', 'October 2025')], days: 20, taken: 6, booked: 5, bonus: 0, equity: 0,
  },
  {
    id: 'priya', name: 'Priya Raman', dept: 'Engineering', place: 'San Francisco', boss: 'camille', phone: '(415) 555-0107',
    look: {bg: '#f0c9a4', skin: '#a9714a', hair: '#1d1512', shirt: '#7a2f45', cut: 'bun'},
    moments: [at(2019.5, 'July 1, 2019', 'joined', 'Engineering Manager', 'M1', 190, 'First manager outside the founding team.'), at(2021.75, 'October 1, 2021', 'promoted', 'Director of Engineering', 'M3', 245, 'Took on all of engineering when it reached 25 people.'), at(2024.25, 'April 1, 2024', 'promoted', 'VP Engineering', 'M4', 295, 'Joined the leadership team.')],
    gear: [mac('0118', 'April 2025'), g('monitor', 'Studio Display 27”', 'KL-0276', 'April 2025'), key('0021', 'May 2022')], days: 20, taken: 9, booked: 0, ask: {when: 'August 3 to 7', days: 5, note: 'Family visit'}, bonus: 25, equity: 210000,
  },
  {
    id: 'sofia', name: 'Sofia Ortiz', dept: 'Design', place: 'San Francisco', boss: 'camille', phone: '(415) 555-0112',
    look: {bg: '#d6cdf0', skin: '#e2ae86', hair: '#5a3220', shirt: '#24506b', cut: 'curly'},
    moments: [at(2020.75, 'October 5, 2020', 'joined', 'Senior Designer', 'L4', 148, 'First designer. Built the original component library.'), at(2023.25, 'April 1, 2023', 'promoted', 'Design Lead', 'L6', 196, 'Started managing the design team.'), at(2026.25, 'April 1, 2026', 'raise', 'Design Lead', 'L6', 206, 'Yearly review.')],
    gear: [mac('0131', 'June 2025'), g('monitor', 'Studio Display 27”', 'KL-0280', 'June 2025')], days: 18, taken: 7, booked: 4, bonus: 15, equity: 80000,
  },
  {
    id: 'jonah', name: 'Jonah Fields', dept: 'Sales', place: 'San Francisco', boss: 'camille', phone: '(415) 555-0119',
    look: {bg: '#b9d5e8', skin: '#f0c5a2', hair: '#b06a2c', shirt: '#31465e', cut: 'short', beard: true},
    moments: [at(2022, 'January 10, 2022', 'joined', 'Head of Sales', 'M2', 185, 'Came from Datavine to build the sales team.'), at(2025.25, 'April 1, 2025', 'raise', 'Head of Sales', 'M2', 205, 'Beat the 2024 target by 18%.')],
    gear: [mac('0159', 'January 2026'), g('phone', 'iPhone 17', 'KL-0318', 'January 2026')], days: 18, taken: 5, booked: 0, bonus: 40, equity: 70000,
  },
  {
    id: 'dana', name: 'Dana Whitfield', dept: 'People', place: 'San Francisco', boss: 'camille', phone: '(415) 555-0103',
    look: {bg: '#f3d9d2', skin: '#7a4c33', hair: '#17110f', shirt: '#c98a1f', cut: 'curly', glasses: true},
    moments: [at(2020.25, 'April 6, 2020', 'joined', 'People Partner', 'L5', 138, 'Hired the week the office closed.'), at(2022.75, 'October 1, 2022', 'promoted', 'Head of People', 'M2', 178, 'Took over hiring, pay and benefits.'), at(2025.25, 'April 1, 2025', 'raise', 'Head of People', 'M2', 190, 'Yearly review.')],
    gear: [mac('0126', 'May 2025')], days: 18, taken: 8, booked: 2, bonus: 15, equity: 60000,
  },
  {
    id: 'elena', name: 'Elena Voss', dept: 'Finance', place: 'San Francisco', boss: 'camille', phone: '(415) 555-0121',
    look: {bg: '#cfe3da', skin: '#f3d0b4', hair: '#d8b26a', shirt: '#2f5b4a', cut: 'long', glasses: true},
    moments: [at(2021, 'January 11, 2021', 'joined', 'Controller', 'L6', 172, 'Closed the books in five days instead of fifteen.'), at(2024, 'January 1, 2024', 'promoted', 'Head of Finance', 'M2', 205, 'Led the Series C.')],
    gear: [mac('0133', 'June 2025'), key('0044', 'January 2023')], days: 18, taken: 4, booked: 10, bonus: 20, equity: 90000,
  },
  {
    id: 'marcus', name: 'Marcus Webb', dept: 'Engineering', place: 'San Francisco', boss: 'priya', phone: '(415) 555-0134',
    look: {bg: '#f2b48f', skin: '#8a5a3c', hair: '#1a1310', shirt: '#2d4a7c', cut: 'short', beard: true},
    moments: [
      at(2021.2, 'March 15, 2021', 'joined', 'Senior Engineer', 'L4', 168, 'Joined from a payments company. Shipped the first deploy tool in week three.'),
      at(2022.25, 'April 1, 2022', 'raise', 'Senior Engineer', 'L4', 176.5, 'Yearly review.'),
      at(2023.67, 'September 1, 2023', 'promoted', 'Staff Engineer', 'L5', 196, 'Led the billing rebuild, which cut failed charges by half.'),
      at(2024.25, 'April 1, 2024', 'raise', 'Staff Engineer', 'L5', 204, 'Yearly review.'),
      at(2025.75, 'October 1, 2025', 'promoted', 'Platform Lead', 'L6', 214, 'Took over the platform team from Priya.'),
      at(2026.25, 'April 1, 2026', 'raise', 'Platform Lead', 'L6', 218.4, 'Yearly review.'),
    ],
    gear: [mac('0147', 'October 2025'), g('monitor', 'LG UltraFine 27”', 'KL-0312', 'October 2025'), key('0089', 'February 2024')],
    days: 18, taken: 7, booked: 3, ask: {when: 'August 17 to 21', days: 5, note: 'Lake trip with the kids. Lena covers on-call.'}, bonus: 15, equity: 95000,
  },
  {
    id: 'nadia', name: 'Nadia Osei', dept: 'Engineering', place: 'Remote, Chicago', boss: 'priya', phone: '(312) 555-0148',
    look: {bg: '#e6d3a3', skin: '#5f3b28', hair: '#120d0b', shirt: '#a63f55', cut: 'bun'},
    moments: [at(2022.25, 'April 4, 2022', 'joined', 'Senior Engineer', 'L5', 168, 'Hired to own the data pipeline.'), at(2024.75, 'October 1, 2024', 'promoted', 'Staff Engineer', 'L6', 189, 'Cut nightly processing from six hours to forty minutes.')],
    gear: [mac('0140', 'August 2025'), g('monitor', 'LG UltraFine 27”', 'KL-0299', 'August 2025')], days: 18, taken: 3, booked: 12, bonus: 15, equity: 87000,
  },
  {
    id: 'grace', name: 'Grace Liu', dept: 'Engineering', place: 'San Francisco', boss: 'priya', phone: '(415) 555-0163',
    look: {bg: '#c6dcf0', skin: '#f1cda8', hair: '#1e1a1d', shirt: '#5c4a8f', cut: 'long'},
    moments: [at(2024.25, 'April 8, 2024', 'joined', 'Product Engineer', 'L3', 131, 'Joined after an internship the summer before.'), at(2025.75, 'October 1, 2025', 'raise', 'Product Engineer', 'L3', 139.5, 'Shipped the new onboarding flow.')],
    gear: [mac('0104', 'April 2024')], days: 15, taken: 6, booked: 0, bonus: 10, equity: 15000,
  },
  {
    id: 'lena', name: 'Lena Fischer', dept: 'Engineering', place: 'San Francisco', boss: 'marcus', phone: '(415) 555-0171',
    look: {bg: '#d9e2b8', skin: '#f4d3ba', hair: '#8a4b26', shirt: '#2f6b66', cut: 'bun', glasses: true},
    moments: [at(2021.75, 'October 4, 2021', 'joined', 'Senior Engineer', 'L4', 162, 'Built our first on-call rotation.'), at(2024.25, 'April 1, 2024', 'promoted', 'Staff Engineer', 'L5', 188, 'Owns deploys end to end.'), at(2026.25, 'April 1, 2026', 'raise', 'Staff Engineer', 'L5', 196, 'Yearly review.')],
    gear: [mac('0151', 'November 2025'), key('0093', 'March 2024')], days: 18, taken: 5, booked: 5, bonus: 15, equity: 65000,
  },
  {
    id: 'oskar', name: 'Oskar Lindgren', dept: 'Engineering', place: 'Lisbon', boss: 'marcus', phone: '+351 21 555 0184',
    look: {bg: '#bcd9d6', skin: '#f2cfae', hair: '#dcb673', shirt: '#46536b', cut: 'cap', beard: true},
    moments: [at(2022.5, 'July 4, 2022', 'joined', 'Senior Engineer', 'L4', 92, 'First platform hire in Lisbon.'), at(2025.25, 'April 1, 2025', 'promoted', 'Staff Engineer', 'L5', 105, 'Runs the network layer.')],
    gear: [mac('0136', 'July 2025')], days: 22, taken: 8, booked: 10, bonus: 10, equity: 40000,
  },
  {
    id: 'ravi', name: 'Ravi Menon', dept: 'Engineering', place: 'San Francisco', boss: 'marcus', phone: '(415) 555-0190',
    look: {bg: '#e9c6cf', skin: '#9c6643', hair: '#15100e', shirt: '#1f6f8b', cut: 'curly'},
    moments: [at(2022, 'January 18, 2022', 'joined', 'Engineer', 'L3', 134, 'Joined out of school.'), at(2024, 'January 1, 2024', 'promoted', 'Senior Engineer', 'L4', 160, 'Rewrote the test runner.'), at(2026.25, 'April 1, 2026', 'raise', 'Senior Engineer', 'L4', 170, 'Yearly review.')],
    gear: [mac('0128', 'May 2025')], days: 18, taken: 11, booked: 0, bonus: 10, equity: 36000,
  },
  {
    id: 'june', name: 'June Park', dept: 'Engineering', place: 'San Francisco', boss: 'marcus', phone: '(415) 555-0195',
    look: {bg: '#f2dc9b', skin: '#f3cfa9', hair: '#231c1f', shirt: '#b3503a', cut: 'short'},
    moments: [at(2023.75, 'October 2, 2023', 'joined', 'Senior Engineer', 'L4', 155, 'Hired for observability.'), at(2025.75, 'October 1, 2025', 'raise', 'Senior Engineer', 'L4', 163, 'Cut alert noise by 70%.')],
    gear: [mac('0099', 'October 2023'), g('monitor', 'LG UltraFine 27”', 'KL-0244', 'October 2023')], days: 18, taken: 4, booked: 0, bonus: 10, equity: 23000,
  },
];

const byId = (id: string | null) => PEOPLE.find(p => p.id === id);
const NOW = 2026.51;
const usd = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;
const last = (p: Person) => p.moments[p.moments.length - 1];
const firstName = (p: Person) => p.name.split(' ')[0];

function timeHere(p: Person): string {
  const months = Math.floor((NOW - p.moments[0].at) * 12);
  const y = Math.floor(months / 12);
  const m = months % 12;
  const years = y === 0 ? '' : \`\${y} \${y === 1 ? 'year' : 'years'}\`;
  return m === 0 ? years : \`\${years}\${years === '' ? '' : ', '}\${m} \${m === 1 ? 'month' : 'months'}\`;
}

interface Stair {from: number; to: number; title: string; level: string}
function stairsOf(p: Person): Stair[] {
  const steps = p.moments.filter(m => m.kind !== 'raise');
  return steps.map((m, i) => ({from: m.at, to: steps[i + 1]?.at ?? NOW, title: m.title, level: m.level}));
}

const SPARES: Gear[] = [
  g('laptop', 'MacBook Air 13”', 'KL-0162', 'today'), g('monitor', 'Studio Display 27”', 'KL-0330', 'today'), g('phone', 'iPhone 17', 'KL-0341', 'today'), g('key', 'YubiKey 5C', 'KL-0120', 'today'),
];

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 24, height: 24, flexShrink: 0},
  crumbs: {flex: 1, minWidth: 0},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  nowrap: {whiteSpace: 'nowrap'},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},

  // ---- identity ----
  side: {display: 'flex', flexDirection: 'column', gap: 20, padding: 20},
  banner: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', alignItems: 'center', columnGap: 16, rowGap: 16, paddingInline: {default: 28, [NARROW]: 16}, paddingBlockStart: 20},
  portrait: {display: 'block', width: '100%', aspectRatio: '1', borderRadius: 24},
  portraitSmall: {width: {default: 104, [NARROW]: 84}, borderRadius: 22},
  name: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 26, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.025em'},
  role: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  facts: {margin: 0, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14, lineHeight: '20px'},
  factsWide: {gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))'}, gap: 12},
  factFull: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  value: {margin: 0, minWidth: 0, overflowWrap: 'anywhere'},
  mail: {display: 'flex', alignItems: 'center', gap: 2},

  // ---- page ----
  tabs: {paddingInline: {default: 28, [NARROW]: 16}, paddingBlockStart: 10, position: 'sticky', insetBlockStart: -2, zIndex: 3, backgroundColor: 'var(--color-background-body)'},
  page: {
    display: 'flex', flexDirection: 'column', gap: 36, maxWidth: 1160, boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '24px 48px', [NARROW]: '20px 40px'},
  },
  pair: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 32, [NARROW]: 36}},
  sectionTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, marginBlockEnd: 12},

  // ---- tree ----
  tree: {display: 'flex', flexDirection: 'column', borderRadius: 16, paddingBlock: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  rank: {display: 'flex', paddingInline: 8},
  seat: {flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center'},
  node: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: '100%', maxWidth: 150, minWidth: 0, padding: {default: 8, [NARROW]: '6px 2px'}, border: 'none', borderRadius: 14, font: 'inherit', color: 'inherit', textAlign: 'center', cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  nodeOn: {backgroundColor: {default: 'var(--ep-tint)', [HOVER]: {default: 'var(--ep-tint)', ':hover': 'var(--ep-tint)'}}, cursor: 'default'},
  nodeFace: {width: {default: 44, [NARROW]: 38}, height: {default: 44, [NARROW]: 38}, borderRadius: 14, flexShrink: 0},
  nodeName: {display: 'block', fontSize: {default: 14, [NARROW]: 13}, lineHeight: '18px', fontWeight: 600},
  nodeRole: {display: {default: 'block', [NARROW]: 'none'}, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  wires: {display: 'block', width: '100%', height: 26, paddingInline: 8, boxSizing: 'border-box'},

  // ---- staircase ----
  stairs: {position: 'relative', height: 132, marginInlineEnd: 6},
  stair: {position: 'absolute', insetBlockEnd: 0, boxSizing: 'border-box', borderStartStartRadius: 10, borderStartEndRadius: 10, paddingInline: 10, paddingBlockStart: 14, overflow: 'hidden', backgroundColor: 'var(--ep-stair)'},
  stairNow: {backgroundColor: 'var(--ep-brand)', color: 'var(--ep-on)'},
  stairLevel: {display: 'block', fontSize: 14, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap'},
  stairTitle: {display: 'block', fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', opacity: 0.85},
  moment: {
    position: 'absolute', width: 16, height: 16, marginInlineStart: -8, padding: 0, border: 'none', borderRadius: 8, cursor: 'pointer', backgroundColor: 'var(--ep-brand)',
    boxShadow: '0 0 0 2.5px var(--color-background-body)',
    transform: {default: 'none', [HOVER]: {default: 'none', ':hover': 'scale(1.2)'}}, transition: {default: 'transform .12s', [CALM]: 'none'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 4,
  },
  momentRaise: {width: 12, height: 12, marginInlineStart: -6, borderRadius: 6, backgroundColor: 'var(--ep-mid)'},
  momentOn: {backgroundColor: 'var(--color-text-primary)'},
  years: {position: 'relative', height: 22, marginInlineEnd: 6, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border-emphasized)'},
  year: {position: 'absolute', insetBlockStart: 4, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', transform: 'translateX(-50%)'},
  story: {marginBlockStart: 14, minHeight: 44},
  storyLine: {margin: 0, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},

  // ---- leave ----
  pips: {display: 'grid', gap: 4, marginBlockEnd: 10},
  pip: {height: 26, borderRadius: 7, backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)', transition: {default: 'background-color .25s', [CALM]: 'none'}},
  pipTaken: {backgroundColor: 'var(--ep-brand)', boxShadow: 'none'},
  pipBooked: {backgroundColor: 'var(--ep-stair)', boxShadow: 'none'},
  pipAsked: {backgroundImage: 'repeating-linear-gradient(135deg, var(--ep-mid) 0 3px, transparent 3px 7px)', boxShadow: 'inset 0 0 0 1.5px var(--ep-mid)'},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  swatch: {display: 'inline-block', width: 11, height: 11, borderRadius: 3, marginInlineEnd: 6, verticalAlign: -1},
  ask: {marginBlockStart: 16, padding: 16, borderRadius: 16, backgroundColor: 'var(--ep-tint)', display: 'flex', flexDirection: 'column', gap: 12},
  askEnd: {display: 'flex', gap: 8},
  strong: {fontSize: 15, lineHeight: '20px', fontWeight: 600},

  // ---- equipment ----
  gear: {display: 'flex', alignItems: 'center', gap: 14, paddingBlock: 8, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  gearArt: {width: 64, height: 52, flexShrink: 0},
  gearText: {flex: 1, minWidth: 0},
  none: {margin: 0, padding: 16, borderRadius: 16, backgroundColor: 'var(--color-overlay-hover)', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- pay ----
  payBig: {fontFamily: 'var(--font-family-heading)', fontSize: {default: 46, [NARROW]: 38}, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  payBar: {display: 'flex', gap: 3, height: 36, marginBlock: '18px 14px'},
  payPart: {borderRadius: 8},
  payRow: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) auto', alignItems: 'center', gap: 10, minHeight: 38, fontSize: 15, fontVariantNumeric: 'tabular-nums', borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  historyRow: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr) 90px', [NARROW]: 'minmax(0, 1fr) 90px'}, alignItems: 'center', columnGap: 16, rowGap: 4, paddingBlock: 9, fontSize: 14, lineHeight: '20px'},
  historyDate: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  historyTrack: {height: 22},
  historyFill: {display: 'block', height: 22, borderRadius: 6, backgroundColor: 'var(--ep-stair)'},
  historyNow: {backgroundColor: 'var(--ep-brand)'},
  end: {textAlign: 'end'},

  // ---- documents ----
  docs: {margin: 0, padding: 0, listStyle: 'none', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  doc: {display: 'flex', alignItems: 'center', gap: 14, paddingInline: 16, paddingBlock: 12, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  docArt: {width: 30, height: 38, flexShrink: 0},

  dialog: {display: 'flex', flexDirection: 'column', gap: 4, padding: 16},
  spare: {
    display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: 8, border: 'none', borderRadius: 12, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
});

const ROOT = {
  '--ep-brand': 'light-dark(#b4472a, #ff9c7a)',
  '--ep-on': 'light-dark(#ffffff, #33110a)',
  '--ep-mid': 'light-dark(#d98468, #c06a4e)',
  '--ep-stair': 'light-dark(#f4cdbf, #5a2f23)',
  '--ep-tint': 'light-dark(#fbe6de, #38231c)',
  height: '100dvh',
} as CSSProperties;

// ============= PICTURES =============

function Portrait({look, name, xstyle}: {look: Look; name: string; xstyle: stylex.StyleXStyles}) {
  const {bg, skin, hair, shirt, cut, beard, glasses} = look;
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={name} {...stylex.props(xstyle)}>
      <rect width="100" height="100" fill={bg} />
      <circle cx="78" cy="22" r="26" fill="#ffffff" opacity=".28" />
      {cut === 'long' && <path d="M27 82c-4-20-5-54 23-56 28 2 27 36 23 56Z" fill={hair} />}
      {cut === 'curly' && <g fill={hair}><circle cx="33" cy="38" r="12" /><circle cx="67" cy="38" r="12" /><circle cx="30" cy="51" r="9" /><circle cx="70" cy="51" r="9" /><circle cx="42" cy="28" r="12" /><circle cx="58" cy="28" r="12" /></g>}
      {cut === 'bun' && <circle cx="50" cy="19" r="10" fill={hair} />}
      <path d="M12 104c1-22 16-31 38-31s37 9 38 31Z" fill={shirt} />
      <path d="M40 60h20v15c-4 7-16 7-20 0Z" fill={skin} />
      <path d="M40 66c6 5 14 5 20 0v5c-6 4-14 4-20 0Z" fill="#000000" opacity=".12" />
      <ellipse cx="50" cy="48" rx="17" ry="20.5" fill={skin} />
      {(cut === 'short' || cut === 'bun') && <path d="M32.5 48C28 28 38 24 50 24s22 4 17.5 24C66 38 61 34 50 34s-16 4-17.5 14Z" fill={hair} />}
      {cut === 'long' && <path d="M32.5 50C30 32 38 26 50 26s20 6 17.5 24C64 42 58 38 47 34c-4 6-11 8-14.5 16Z" fill={hair} />}
      {cut === 'curly' && <path d="M33 45c0-13 8-17 17-17s17 4 17 17c-6-3-7-8-17-8s-11 5-17 8Z" fill={hair} />}
      {cut === 'cap' && <><path d="M32 44c0-15 8-20 18-20s18 5 18 20Z" fill={shirt} /><path d="M32 43h36c5 0 9 1 11 3-9 1.5-39 1.5-47 0Z" fill={shirt} /></>}
      {beard && <path d="M33.5 52c1.5 14 8 18 16.5 18s15-4 16.5-18c-3 6-8 7-16.5 7s-13.5-1-16.5-7Z" fill={hair} />}
      <g fill="#201612"><circle cx="43" cy="49" r="1.9" /><circle cx="57" cy="49" r="1.9" /></g>
      <path d="M44.5 59.5c3 2.6 8 2.6 11 0" fill="none" stroke={beard ? '#f6e4d4' : '#6b2f22'} strokeWidth="1.9" strokeLinecap="round" />
      {glasses && <g fill="none" stroke="#2a211d" strokeWidth="1.5"><circle cx="43" cy="49" r="5.6" /><circle cx="57" cy="49" r="5.6" /><path d="M48.6 48.5h2.8" /></g>}
    </svg>
  );
}

function GearArt({kind}: {kind: GearKind}) {
  const line = {fill: 'var(--color-background-surface)', stroke: 'var(--color-text-secondary)', strokeWidth: 1.6, strokeLinejoin: 'round'} as const;
  return (
    <svg viewBox="0 0 64 52" aria-hidden {...stylex.props(s.gearArt)}>
      {kind === 'laptop' && <><rect x="12" y="8" width="40" height="27" rx="3" {...line} /><rect x="15.5" y="11.5" width="33" height="20" rx="1" fill="var(--ep-stair)" /><path d="M5 36h54l-2 5.5c-.4 1-1.2 1.5-2.2 1.5H9.2c-1 0-1.8-.5-2.2-1.5Z" {...line} /></>}
      {kind === 'monitor' && <><path d="M27 34h10l2 10H25Z" {...line} /><rect x="6" y="5" width="52" height="31" rx="3" {...line} /><rect x="9.5" y="8.5" width="45" height="24" rx="1" fill="var(--ep-stair)" /><path d="M20 45h24" stroke="var(--color-text-secondary)" strokeWidth="2.4" strokeLinecap="round" /></>}
      {kind === 'phone' && <><rect x="20" y="4" width="24" height="44" rx="6" {...line} /><rect x="23" y="7" width="18" height="38" rx="3.5" fill="var(--ep-stair)" /><path d="M29 10h6" stroke="var(--color-text-secondary)" strokeWidth="2.4" strokeLinecap="round" /></>}
      {kind === 'key' && <><rect x="16" y="15" width="24" height="22" rx="5" {...line} /><circle cx="28" cy="26" r="5.5" fill="var(--ep-stair)" stroke="var(--ep-brand)" strokeWidth="1.6" /><path d="M40 19.5h10v13H40Z" {...line} /><circle cx="19.5" cy="18.5" r="1.2" fill="var(--color-text-secondary)" /></>}
    </svg>
  );
}

function DocArt({isSigned}: {isSigned: boolean}) {
  return (
    <svg viewBox="0 0 30 38" aria-hidden {...stylex.props(s.docArt)}>
      <path d="M3 2h17l8 8v24c0 1-.8 2-2 2H3c-1 0-2-1-2-2V4c0-1 1-2 2-2Z" fill="var(--color-background-surface)" stroke="var(--color-border-emphasized)" strokeWidth="1.5" />
      <path d="M20 2v8h8" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="1.5" />
      <path d="M6 15h16M6 20h16" stroke="var(--color-border-emphasized)" strokeWidth="1.6" strokeLinecap="round" />
      <path d={isSigned ? 'M6 30c3-6 5-5 4-1s4 0 5-2 3 3 8 0' : 'M6 30h16'} fill="none" stroke="var(--ep-brand)" strokeWidth="1.7" strokeLinecap="round" strokeDasharray={isSigned ? undefined : '3 3'} />
    </svg>
  );
}

// ============= OVERVIEW =============

/** Lines from one parent slot to every child slot, both rows evenly spaced. */
function Wires({parents, from, kids}: {parents: number; from: number; kids: number}) {
  const px = ((from + 0.5) / parents) * 100;
  const xs = Array.from({length: kids}, (_, i) => ((i + 0.5) / kids) * 100);
  return (
    <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden {...stylex.props(s.wires)}>
      <path d={\`M\${px} 0V13M\${Math.min(px, xs[0])} 13H\${Math.max(px, xs[xs.length - 1])}\${xs.map(x => \`M\${x} 13V26\`).join('')}\`} fill="none" stroke="var(--color-border-emphasized)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tree({person, onPick}: {person: Person; onPick: (id: string) => void}) {
  const boss = byId(person.boss);
  const peers = boss == null ? [person] : PEOPLE.filter(p => p.boss === boss.id);
  const reports = PEOPLE.filter(p => p.boss === person.id);
  const rank = (people: Person[]) => (
    <div {...stylex.props(s.rank)}>
      {people.map(p => {
        const isOn = p.id === person.id;
        return (
          <div key={p.id} {...stylex.props(s.seat)}>
            <button type="button" aria-current={isOn ? 'true' : undefined} onClick={() => onPick(p.id)} {...stylex.props(s.node, isOn && s.nodeOn)}>
              <Portrait look={p.look} name="" xstyle={s.nodeFace} />
              <span>
                <span {...stylex.props(s.nodeName)}>{firstName(p)}</span>
                <span {...stylex.props(s.nodeRole)}>{last(p).title}</span>
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
  return (
    <div {...stylex.props(s.tree)}>
      {boss != null && <>{rank([boss])}<Wires parents={1} from={0} kids={peers.length} /></>}
      {rank(peers)}
      {reports.length > 0 && <><Wires parents={peers.length} from={peers.indexOf(person)} kids={reports.length} />{rank(reports)}</>}
    </div>
  );
}

function Staircase({person, isPhone}: {person: Person; isPhone: boolean}) {
  const stairs = stairsOf(person);
  const [picked, setPicked] = useState(() => person.moments.map(m => m.kind !== 'raise').lastIndexOf(true));
  const start = person.moments[0].at;
  const span = NOW - start;
  const x = (y: number) => ((y - start) / span) * 100;
  const heightOf = (i: number) => 58 + (i * 56) / Math.max(1, stairs.length - 1 || 1);
  const years: number[] = [];
  for (let y = Math.ceil(start + 0.12); y < NOW - 0.1; y++) years.push(y);
  const now = person.moments[picked];
  const verb: Record<Kind, string> = {joined: \`Joined as \${now.title}\`, raise: 'Raise', promoted: \`Promoted to \${now.title}\`};
  return (
    <section aria-label="Time at Kestrel">
      <div {...stylex.props(s.sectionTop)}>
        <h2 {...stylex.props(s.h2)}>{timeHere(person)} at Kestrel</h2>
      </div>
      <div {...stylex.props(s.stairs)}>
        {stairs.map((st, i) => {
          const isLast = i === stairs.length - 1;
          const width = x(st.to) - x(st.from);
          return (
            <div key={st.from} {...stylex.props(s.stair, isLast && s.stairNow)} style={{left: \`calc(\${x(st.from)}% + \${i === 0 ? 0 : 1.5}px)\`, width: \`calc(\${width}% - \${isLast ? 0 : 1.5}px)\`, height: heightOf(i)}}>
              <span {...stylex.props(s.stairLevel)}>{st.level}</span>
              {(width / 100) * (isPhone ? 350 : 900) > st.title.length * 6.4 + 22 && <span {...stylex.props(s.stairTitle)}>{st.title}</span>}
            </div>
          );
        })}
        {person.moments.map((m, i) => {
          const on = stairs.reduce((found, st, k) => (m.at >= st.from ? k : found), 0);
          const isRaise = m.kind === 'raise';
          const isOn = i === picked;
          return (
            <button
              key={m.at}
              type="button"
              aria-pressed={isOn}
              aria-label={\`\${m.date}: \${m.kind}\`}
              onClick={() => setPicked(i)}
              {...stylex.props(s.moment, isRaise && s.momentRaise, isOn && s.momentOn)}
              style={{left: \`max(8px, \${x(m.at)}%)\`, bottom: heightOf(on) - (isRaise ? 6 : 8)}}
            />
          );
        })}
      </div>
      <div {...stylex.props(s.years)}>{years.map(y => <span key={y} {...stylex.props(s.year)} style={{left: \`\${x(y)}%\`}}>{y}</span>)}</div>
      <div {...stylex.props(s.story)} aria-live="polite">
        <div {...stylex.props(s.strong)}>{verb[now.kind]}</div>
        <p {...stylex.props(s.storyLine)}>{now.note} <span {...stylex.props(s.quiet, s.nowrap)}>{now.date}</span></p>
      </div>
    </section>
  );
}

type Decision = 'approved' | 'declined';

function Leave({person, isPhone, decision, onDecide}: {person: Person; isPhone: boolean; decision: Decision | undefined; onDecide: (d: Decision | undefined) => void}) {
  const ask = person.ask;
  const booked = person.booked + (ask != null && decision === 'approved' ? ask.days : 0);
  const asked = ask != null && decision == null ? ask.days : 0;
  const left = person.days - person.taken - booked;
  return (
    <section aria-label="Time off">
      <div {...stylex.props(s.sectionTop)}><h2 {...stylex.props(s.h2)}>{left} of {person.days} days off left</h2></div>
      <div {...stylex.props(s.pips)} style={{gridTemplateColumns: \`repeat(\${isPhone ? Math.ceil(person.days / 2) : person.days}, minmax(0, 1fr))\`}} aria-hidden>
        {Array.from({length: person.days}, (_, i) => {
          const isTaken = i < person.taken;
          const isBooked = !isTaken && i < person.taken + booked;
          const isAsked = !isTaken && !isBooked && i < person.taken + booked + asked;
          return <span key={i} {...stylex.props(s.pip, isTaken && s.pipTaken, isBooked && s.pipBooked, isAsked && s.pipAsked)} />;
        })}
      </div>
      <div {...stylex.props(s.legend)}>
        <span><span {...stylex.props(s.swatch, s.pipTaken)} />{person.taken} taken</span>
        <span><span {...stylex.props(s.swatch, s.pipBooked)} />{booked} booked</span>
        {asked > 0 && <span><span {...stylex.props(s.swatch, s.pipAsked)} />{asked} asked for</span>}
      </div>
      {ask != null && (
        <div {...stylex.props(s.ask)}>
          <div>
            <div {...stylex.props(s.strong)}>{ask.when}, {ask.days} days</div>
            <div {...stylex.props(s.quiet)}>{decision == null ? ask.note : decision === 'approved' ? \`Approved. \${firstName(person)} has been told.\` : \`Declined. \${firstName(person)} has been told.\`}</div>
          </div>
          <div {...stylex.props(s.askEnd)}>
            {decision == null ? (
              <>
                <Button label="Approve" variant="primary" icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={() => onDecide('approved')} />
                <Button label="Decline" variant="ghost" onClick={() => onDecide('declined')} />
              </>
            ) : <Button label="Undo" variant="secondary" onClick={() => onDecide(undefined)} />}
          </div>
        </div>
      )}
    </section>
  );
}

function Equipment({gear, onRemove, onAdd}: {gear: Gear[]; onRemove: (id: string) => void; onAdd: () => void}) {
  return (
    <section aria-label="Equipment">
      <div {...stylex.props(s.sectionTop)}>
        <h2 {...stylex.props(s.h2)}>Equipment</h2>
        <Button label="Assign" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={onAdd} />
      </div>
      {gear.length === 0 && <p {...stylex.props(s.none)}>Nothing assigned.</p>}
      {gear.map(x => (
        <div key={x.id} {...stylex.props(s.gear)}>
          <GearArt kind={x.kind} />
          <div {...stylex.props(s.gearText)}>
            <div {...stylex.props(s.strong)}>{x.name}</div>
            <div {...stylex.props(s.quiet, s.num)}>{x.tag}, since {x.since}</div>
          </div>
          <MoreMenu label={\`More for \${x.name}\`} items={[{label: 'Mark as returned', onClick: () => onRemove(x.id)}]} />
        </div>
      ))}
    </section>
  );
}

// ============= PAY AND DOCUMENTS =============

function Pay({person, isShown, onToggle}: {person: Person; isShown: boolean; onToggle: () => void}) {
  const now = last(person);
  const bonus = (now.pay * person.bonus) / 100;
  const total = now.pay + bonus + person.equity;
  const money = (n: number) => (isShown ? usd(n) : '$•••,•••');
  const parts = [
    {label: 'Salary', amount: now.pay, color: 'var(--ep-brand)'},
    {label: \`Bonus target, \${person.bonus}%\`, amount: bonus, color: 'var(--ep-mid)'},
    {label: 'Equity vesting this year', amount: person.equity, color: 'var(--ep-stair)'},
  ].filter(p => p.amount > 0);
  return (
    <>
      <section aria-label="Total pay">
        <div {...stylex.props(s.sectionTop)} style={{marginBlockEnd: 0}}>
          <h2 {...stylex.props(s.h2)}>Total pay, 2026</h2>
          <Button label={isShown ? 'Hide amounts' : 'Show amounts'} variant="secondary" icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" color="inherit" />} onClick={onToggle} />
        </div>
        <div {...stylex.props(s.payBig)}>{money(total)}</div>
        <div {...stylex.props(s.payBar)} aria-hidden>
          {parts.map(p => <span key={p.label} {...stylex.props(s.payPart)} style={{width: \`\${isShown ? (p.amount / total) * 100 : 100 / parts.length}%\`, backgroundColor: p.color}} />)}
        </div>
        {parts.map(p => (
          <div key={p.label} {...stylex.props(s.payRow)}>
            <span {...stylex.props(s.swatch)} style={{backgroundColor: p.color, margin: 0}} />
            <span>{p.label}</span>
            <span>{money(p.amount)}</span>
          </div>
        ))}
      </section>
      <section aria-label="Salary history">
        <div {...stylex.props(s.sectionTop)}><h2 {...stylex.props(s.h2)}>Salary history</h2></div>
        {[...person.moments].reverse().map((m, i, all) => {
          const before = all[i + 1];
          const isNow = i === 0;
          const pct = before == null ? null : ((m.pay - before.pay) / before.pay) * 100;
          return (
            <div key={m.at} {...stylex.props(s.historyRow)}>
              <span {...stylex.props(s.historyDate)}>{m.date}<br /><span {...stylex.props(s.quiet)}>{m.level} {pct == null ? 'starting pay' : isShown ? \`up \${pct.toFixed(1)}%\` : m.kind}</span></span>
              <span {...stylex.props(s.historyTrack)}>{isShown ? <span {...stylex.props(s.historyFill, isNow && s.historyNow)} style={{width: \`\${(m.pay / now.pay) * 100}%\`}} /> : <span {...stylex.props(s.historyFill)} style={{width: '100%', opacity: 0.4}} />}</span>
              <span {...stylex.props(s.end, s.num)}>{money(m.pay)}</span>
            </div>
          );
        })}
      </section>
    </>
  );
}

function Documents({person, isReminded, onRemind}: {person: Person; isReminded: boolean; onRemind: () => void}) {
  const joined = person.moments[0].date;
  const docs = [
    {name: '2026 equity grant', note: isReminded ? 'Reminder sent today' : 'Sent June 28, waiting for a signature', isSigned: false},
    {name: '2026 employee handbook', note: 'Signed January 12, 2026', isSigned: true},
    {name: \`Pay letter, \${last(person).title}\`, note: \`Signed \${last(person).date}\`, isSigned: true},
    {name: 'Invention agreement', note: \`Signed \${joined}\`, isSigned: true},
    {name: \`Offer letter, \${person.moments[0].title}\`, note: \`Signed \${joined}\`, isSigned: true},
  ].filter(d => d.isSigned || person.equity > 0);
  return (
    <ul {...stylex.props(s.docs)}>
      {docs.map(d => (
        <li key={d.name} {...stylex.props(s.doc)}>
          <DocArt isSigned={d.isSigned} />
          <div {...stylex.props(s.gearText)}><div {...stylex.props(s.strong)}>{d.name}</div><div {...stylex.props(s.quiet)}>{d.note}</div></div>
          {!d.isSigned && <Button label={isReminded ? 'Reminded' : 'Remind'} variant="secondary" isDisabled={isReminded} onClick={onRemind} />}
        </li>
      ))}
    </ul>
  );
}

// ============= PAGE =============

function Mark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <rect width="24" height="24" rx="7" fill="var(--ep-brand)" />
      <g fill="var(--ep-on)"><circle cx="12" cy="7.5" r="3" /><circle cx="6.8" cy="16.5" r="2.4" /><circle cx="17.2" cy="16.5" r="2.4" /></g>
      <path d="M12 10v3M6.8 14.5V13h10.4v1.5" fill="none" stroke="var(--ep-on)" strokeWidth="1.5" />
    </svg>
  );
}

type TabId = 'overview' | 'pay' | 'documents';

export default function EmployeeProfile() {
  const hasPanel = useMediaQuery('(min-width: 1000px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [id, setId] = useState('marcus');
  const [tab, setTab] = useState<TabId>('overview');
  const [isShown, setIsShown] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision | undefined>>({});
  const [gear, setGear] = useState<Record<string, Gear[]>>(() => Object.fromEntries(PEOPLE.map(p => [p.id, p.gear])));
  const [spares, setSpares] = useState(SPARES);
  const [reminded, setReminded] = useState<string[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);

  const person = byId(id) ?? PEOPLE[0];
  const boss = byId(person.boss);
  const reports = PEOPLE.filter(p => p.boss === person.id).length;
  const email = \`\${person.name.toLowerCase().replace(' ', '.')}@kestrel.co\`;
  const pick = (next: string) => {
    setId(next);
    setIsShown(false);
  };
  const remove = (gearId: string) => {
    const item = gear[person.id].find(x => x.id === gearId);
    setGear(prev => ({...prev, [person.id]: prev[person.id].filter(x => x.id !== gearId)}));
    if (item != null) setSpares(prev => [...prev, {...item, since: 'today'}]);
  };
  const assign = (item: Gear) => {
    setGear(prev => ({...prev, [person.id]: [...prev[person.id], item]}));
    setSpares(prev => prev.filter(x => x.id !== item.id));
    setIsAssigning(false);
  };

  const facts: [string, ReactNode][] = [
    ['Email', <span key="mail" {...stylex.props(s.mail)}><span>{email}</span><IconButton label={copied === id ? 'Copied' : 'Copy email'} size="sm" variant="ghost" icon={<Icon icon={copied === id ? CheckIcon : CopyIcon} size="sm" />} onClick={() => { void navigator.clipboard?.writeText(email).catch(() => undefined); setCopied(id); }} /></span>],
    ['Phone', person.phone],
    ['Department', person.dept],
    ['Works from', person.place],
    ['Manager', boss?.name ?? 'The board'],
    ['Reports', reports === 0 ? 'None' : \`\${reports} people\`],
  ];

  const identity = (
    <div {...stylex.props(hasPanel ? s.side : s.banner)}>
      <Portrait look={person.look} name={person.name} xstyle={hasPanel ? s.portrait : [s.portrait, s.portraitSmall]} />
      <div>
        <h1 {...stylex.props(s.name)}>{person.name}</h1>
        <div {...stylex.props(s.role)}>{last(person).title}</div>
      </div>
      <dl {...stylex.props(s.facts, !hasPanel && s.factsWide)}>
        {facts.map(([k, v], i) => <div key={k} {...stylex.props(i === 0 && s.factFull)}><dt {...stylex.props(s.quiet)}>{k}</dt><dd {...stylex.props(s.value)}>{v}</dd></div>)}
      </dl>
    </div>
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <div {...stylex.props(s.crumbs)}>
                <Breadcrumbs>
                  {!isPhone && <BreadcrumbItem href="#hr-employee-profile">People</BreadcrumbItem>}
                  {!isPhone && <BreadcrumbItem href="#hr-employee-profile">{person.dept}</BreadcrumbItem>}
                  <BreadcrumbItem isCurrent>{person.name}</BreadcrumbItem>
                </Breadcrumbs>
              </div>
              <Selector label="Find someone" isLabelHidden hasSearch searchPlaceholder="Name" width={isPhone ? 156 : 200} value="" placeholder="Find someone" onChange={pick} options={PEOPLE.map(p => ({value: p.id, label: p.name}))} />
            </div>
          </LayoutHeader>
        }
        start={hasPanel ? <LayoutPanel width={300} padding={0} hasDivider label="Contact">{identity}</LayoutPanel> : undefined}
        content={
          <LayoutContent padding={0}>
            {!hasPanel && identity}
            <div {...stylex.props(s.tabs)}>
              <TabList value={tab} onChange={v => setTab(v as TabId)} hasDivider aria-label="Record">
                <Tab value="overview" label="Overview" />
                <Tab value="pay" label="Pay" />
                <Tab value="documents" label="Documents" />
              </TabList>
            </div>
            <div {...stylex.props(s.page)}>
              {tab === 'overview' && (
                <Fragment key={id}>
                  <Tree person={person} onPick={pick} />
                  <Staircase person={person} isPhone={isPhone} />
                  <div {...stylex.props(s.pair)}>
                    <Leave person={person} isPhone={isPhone} decision={decisions[id]} onDecide={d => setDecisions(prev => ({...prev, [id]: d}))} />
                    <Equipment gear={gear[id]} onRemove={remove} onAdd={() => setIsAssigning(true)} />
                  </div>
                </Fragment>
              )}
              {tab === 'pay' && <Pay person={person} isShown={isShown} onToggle={() => setIsShown(v => !v)} />}
              {tab === 'documents' && <Documents person={person} isReminded={reminded.includes(id)} onRemind={() => setReminded(prev => [...prev, id])} />}
            </div>
            <Dialog isOpen={isAssigning} onOpenChange={setIsAssigning} width={420}>
              <DialogHeader title={\`Assign to \${firstName(person)}\`} subtitle="In the storeroom now" onOpenChange={setIsAssigning} />
              <div {...stylex.props(s.dialog)}>
                {spares.length === 0 && <p {...stylex.props(s.none)}>The storeroom is empty.</p>}
                {spares.map(x => (
                  <button key={x.id} type="button" onClick={() => assign(x)} {...stylex.props(s.spare)}>
                    <GearArt kind={x.kind} />
                    <span {...stylex.props(s.gearText)}><span {...stylex.props(s.strong)}>{x.name}</span><br /><span {...stylex.props(s.quiet, s.num)}>{x.tag}</span></span>
                    <Icon icon={PlusIcon} size="sm" color="secondary" />
                  </button>
                ))}
              </div>
            </Dialog>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};