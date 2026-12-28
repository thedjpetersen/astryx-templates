var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Org Chart Explorer: who works with whom, on a canvas you can push around.
 *
 * Frame: LayoutHeader (company, find someone) | center: the chart, with zoom
 * buttons and a small map in the corner | end 348: the chosen person, or the
 * whole company when no one is chosen.
 *
 * Managers sit side by side. Their people hang below in a column, so a team
 * reads as a list. Dots on a card are direct reports; the ninth turns red. Drag
 * a card onto someone to move that person and their whole team.
 *
 * Responsive contract:
 * - >900px: canvas and panel.
 * - <=900px: the canvas takes the screen and the panel opens as a drawer.
 * - Drag to move, wheel or pinch-scroll to pan, ctrl and wheel to zoom, arrow
 *   keys to walk the chart.
 *
 * Container policy: a card is one person. Nothing else on the canvas has a box.
 *
 * Color policy: tokens, marine for the brand, one ink for each department.
 *
 * Fixture policy: 40 fixed people and 3 open roles.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {MaximizeIcon, MinusIcon, PlusIcon, SearchIcon, XIcon} from 'lucide-react';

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

const SKINS = ['#F2CDB0', '#8A5A3A', '#E6B48E', '#C98F63', '#F6D5BE', '#6F452C', '#D9A27A', '#B97B4F'];
const HAIRS = ['#1B1512', '#5B2E1C', '#17181C', '#B5622B', '#2A1C14', '#D9A94A', '#6E6A66'];
const CUTS: Cut[] = ['short', 'long', 'bob', 'bun', 'curly'];

type TeamId = 'lead' | 'eng' | 'product' | 'sales' | 'ops';

const TEAMS: Record<TeamId, {name: string; back: string; shirt: string}> = {
  lead: {name: 'Leadership', back: '#D9DEE3', shirt: '#33424F'},
  eng: {name: 'Engineering', back: '#CFE0F7', shirt: '#1D5FA8'},
  product: {name: 'Product and design', back: '#F8D5DF', shirt: '#B0376C'},
  sales: {name: 'Sales', back: '#FBE4B0', shirt: '#A86A00'},
  ops: {name: 'Operations', back: '#CDE9DB', shirt: '#17704A'},
};

interface Person {
  id: string;
  name: string;
  title: string;
  team: TeamId;
  boss: string | null;
  place: string;
  years: number;
  /** Set for a role we are still hiring for. */
  opens?: string;
}

const row = (id: string, name: string, title: string, team: TeamId, boss: string | null, place: string, years: number, opens?: string): Person => ({id, name, title, team, boss, place, years, opens});

/** Skin, hair and cut, by number. */
const LOOKS: Record<string, string> = {
  ada: '503', jonas: '030', hana: '622', derek: '460', fatima: '701', mei: '222', rafael: '644', sunita: '701',
  otto: '450', yusuf: '300', clara: '411', ines: '212', sam: '060', nadia: '453', kofi: '500', liam: '034',
  zoe: '104', leo: '640', priya: '701', tomas: '344', alma: '613', finn: '450', jade: '102', marcus: '104',
  lena: '451', omar: '300', grace: '222', victor: '060', noor: '743', paula: '432', theo: '010', rosa: '641',
  miriam: '262', anton: '450', chloe: '504', diego: '340', aisha: '103', hugo: '014', ruth: '502', joel: '220',
};

const PEOPLE: Person[] = [
  row('ada', 'Ada Okafor', 'CEO', 'lead', null, 'Lisbon', 9),
  row('jonas', 'Jonas Weber', 'VP Engineering', 'eng', 'ada', 'Berlin', 7),
  row('hana', 'Hana Sato', 'Head of Product', 'product', 'ada', 'Lisbon', 5),
  row('derek', 'Derek Boone', 'VP Sales', 'sales', 'ada', 'Austin', 4),
  row('fatima', 'Fatima Zahra', 'Head of Operations', 'ops', 'ada', 'Lisbon', 8),
  // Engineering
  row('mei', 'Mei Lin', 'Platform lead', 'eng', 'jonas', 'Berlin', 6),
  row('rafael', 'Rafael Costa', 'Apps lead', 'eng', 'jonas', 'Lisbon', 5),
  row('sunita', 'Sunita Rao', 'Data lead', 'eng', 'jonas', 'London', 3),
  row('otto', 'Otto Brandt', 'Staff engineer', 'eng', 'mei', 'Berlin', 7),
  row('yusuf', 'Yusuf Kaya', 'Site engineer', 'eng', 'mei', 'Berlin', 4),
  row('clara', 'Clara Novak', 'Security engineer', 'eng', 'mei', 'Prague', 2),
  row('req1', 'Open role', 'Cloud engineer', 'eng', 'mei', 'Berlin', 0, 'From September'),
  row('ines', 'Ines Duarte', 'iOS engineer', 'eng', 'rafael', 'Lisbon', 4),
  row('sam', 'Sam Whitlock', 'Android engineer', 'eng', 'rafael', 'London', 3),
  row('nadia', 'Nadia Petrov', 'Web engineer', 'eng', 'rafael', 'Lisbon', 1),
  row('kofi', 'Kofi Mensah', 'Web engineer', 'eng', 'rafael', 'Accra', 2),
  row('liam', 'Liam Byrne', 'Data engineer', 'eng', 'sunita', 'London', 3),
  row('zoe', 'Zoe Laurent', 'Data scientist', 'eng', 'sunita', 'Paris', 2),
  row('req2', 'Open role', 'Analyst', 'eng', 'sunita', 'London', 0, 'From August'),
  // Product and design
  row('leo', 'Leo Martin', 'Design lead', 'product', 'hana', 'Paris', 4),
  row('priya', 'Priya Nair', 'Product manager', 'product', 'hana', 'London', 3),
  row('tomas', 'Tomas Silva', 'Product manager', 'product', 'hana', 'Lisbon', 2),
  row('alma', 'Alma Reyes', 'Product designer', 'product', 'leo', 'Madrid', 3),
  row('finn', 'Finn Olsen', 'Product designer', 'product', 'leo', 'Oslo', 1),
  row('jade', 'Jade Moreau', 'Researcher', 'product', 'leo', 'Paris', 2),
  row('req3', 'Open role', 'Brand designer', 'product', 'leo', 'Paris', 0, 'From October'),
  // Sales: nine direct reports, one more than anyone should have.
  row('marcus', 'Marcus Cole', 'Account executive', 'sales', 'derek', 'Austin', 4),
  row('lena', 'Lena Fischer', 'Account executive', 'sales', 'derek', 'Berlin', 3),
  row('omar', 'Omar Haddad', 'Account executive', 'sales', 'derek', 'Dubai', 2),
  row('grace', 'Grace Kim', 'Account executive', 'sales', 'derek', 'Seoul', 2),
  row('victor', 'Victor Hale', 'Sales engineer', 'sales', 'derek', 'Austin', 5),
  row('noor', 'Noor Aziz', 'Sales engineer', 'sales', 'derek', 'London', 1),
  row('paula', 'Paula Jensen', 'Partnerships', 'sales', 'derek', 'Oslo', 3),
  row('theo', 'Theo Grant', 'Sales rep', 'sales', 'derek', 'Austin', 1),
  row('rosa', 'Rosa Delgado', 'Sales rep', 'sales', 'derek', 'Austin', 1),
  // Operations
  row('miriam', 'Miriam Katz', 'Support lead', 'ops', 'fatima', 'Lisbon', 6),
  row('anton', 'Anton Berg', 'Finance lead', 'ops', 'fatima', 'Lisbon', 5),
  row('chloe', 'Chloe Adams', 'People partner', 'ops', 'fatima', 'London', 2),
  row('diego', 'Diego Luna', 'Support', 'ops', 'miriam', 'Madrid', 3),
  row('aisha', 'Aisha Karim', 'Support', 'ops', 'miriam', 'Lisbon', 2),
  row('hugo', 'Hugo Lindt', 'Support', 'ops', 'miriam', 'Berlin', 1),
  row('ruth', 'Ruth Adeyemi', 'Accountant', 'ops', 'anton', 'Lisbon', 4),
  row('joel', 'Joel Park', 'Payroll', 'ops', 'anton', 'London', 2),
];

const FACES: Record<string, string> = Object.fromEntries(
  PEOPLE.map(person => {
    const [skin, hair, cut] = [...(LOOKS[person.id] ?? '000')].map(Number);
    return [person.id, portrait(TEAMS[person.team].back, SKINS[skin], HAIRS[hair], TEAMS[person.team].shirt, CUTS[cut])];
  }),
);

/** More direct reports than this and one-to-ones start to slip. */
const COMFORTABLE = 8;

// ============= LAYOUT =============

const CARD_W = 198;
const LEAF_IN = 20;
const HEAD_H = 84;
const LEAF_H = 58;
const LEAF_GAP = 8;
const GAP_X = 20;
const GAP_Y = 62;

interface Spot {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isLeaf: boolean;
}
interface Line {
  id: string;
  team: TeamId;
  d: string;
}
interface Chart {
  spots: Record<string, Spot>;
  order: string[];
  lines: Line[];
  width: number;
  height: number;
}

function reportsOf(people: Person[], id: string): Person[] {
  return people.filter(person => person.boss === id);
}
function everyoneUnder(people: Person[], id: string): Person[] {
  return reportsOf(people, id).flatMap(person => [person, ...everyoneUnder(people, person.id)]);
}
function chainOf(people: Person[], id: string): Person[] {
  const person = people.find(item => item.id === id);
  if (!person) return [];
  return person.boss ? [...chainOf(people, person.boss), person] : [person];
}

/** Managers across, their people down. A team over six splits into two columns. */
function layOut(people: Person[], closed: string[]): Chart {
  const spots: Record<string, Spot> = {};
  const order: string[] = [];
  const lines: Line[] = [];
  const blocks = (id: string) => {
    const reports = closed.includes(id) ? [] : reportsOf(people, id);
    const heads = reports.filter(person => reportsOf(people, person.id).length > 0);
    const leaves = reports.filter(person => reportsOf(people, person.id).length === 0);
    const perColumn = leaves.length > 6 ? Math.ceil(leaves.length / 2) : 6;
    const columns: Person[][] = [];
    for (let i = 0; i < leaves.length; i += perColumn) columns.push(leaves.slice(i, i + perColumn));
    return {heads, columns};
  };
  const widthOf = (id: string): number => {
    const {heads, columns} = blocks(id);
    const parts = [...heads.map(person => widthOf(person.id)), ...columns.map(() => CARD_W)];
    return Math.max(CARD_W, parts.reduce((total, width) => total + width, 0) + Math.max(0, parts.length - 1) * GAP_X);
  };
  const place = (id: string, left: number, top: number) => {
    const {heads, columns} = blocks(id);
    const width = widthOf(id);
    const x = left + (width - CARD_W) / 2;
    spots[id] = {id, x, y: top, width: CARD_W, height: HEAD_H, isLeaf: false};
    order.push(id);
    const middle = x + CARD_W / 2;
    const bottom = top + HEAD_H;
    const next = bottom + GAP_Y;
    const inner = heads.length + columns.length === 1 && columns.length === 1;
    let at = left;
    for (const head of heads) {
      const headWidth = widthOf(head.id);
      place(head.id, at, next);
      const to = at + headWidth / 2;
      lines.push({id: head.id, team: head.team, d: \`M\${middle} \${bottom}C\${middle} \${bottom + GAP_Y * 0.62} \${to} \${next - GAP_Y * 0.62} \${to} \${next}\`});
      at += headWidth + GAP_X;
    }
    columns.forEach((column, c) => {
      const columnX = inner ? x : at;
      const trunk = columnX + 9;
      const first = inner ? bottom + 16 : next;
      column.forEach((leaf, i) => {
        const y = first + i * (LEAF_H + LEAF_GAP);
        spots[leaf.id] = {id: leaf.id, x: columnX + LEAF_IN, y, width: CARD_W - LEAF_IN, height: LEAF_H, isLeaf: true};
        order.push(leaf.id);
        const turn = \`V\${y + LEAF_H / 2 - 12}Q\${trunk} \${y + LEAF_H / 2} \${trunk + 12} \${y + LEAF_H / 2}\`;
        lines.push({id: leaf.id, team: leaf.team, d: inner ? \`M\${trunk} \${bottom}\${turn}\` : \`M\${middle} \${bottom}C\${middle} \${bottom + GAP_Y * 0.62} \${trunk} \${bottom + GAP_Y * 0.38} \${trunk} \${next}\${turn}\`});
      });
      if (c < columns.length) at += CARD_W + GAP_X;
    });
  };
  place('ada', 0, 0);
  const all = Object.values(spots);
  return {spots, order, lines, width: Math.max(...all.map(spot => spot.x + spot.width)), height: Math.max(...all.map(spot => spot.y + spot.height))};
}

interface Camera {
  x: number;
  y: number;
  k: number;
}
interface Size {
  width: number;
  height: number;
}

const clampZoom = (k: number): number => Math.min(1.5, Math.max(0.3, k));

function frameOn(spots: Spot[], size: Size, most = 1, least = 0.3): Camera {
  const left = Math.min(...spots.map(spot => spot.x));
  const right = Math.max(...spots.map(spot => spot.x + spot.width));
  const top = Math.min(...spots.map(spot => spot.y));
  const bottom = Math.max(...spots.map(spot => spot.y + spot.height + 14));
  const k = Math.max(least, Math.min(most, (size.width - 56) / (right - left), (size.height - 88) / (bottom - top)));
  return {k, x: size.width / 2 - ((left + right) / 2) * k, y: Math.max(36 - top * k, size.height * 0.46 - ((top + bottom) / 2) * k)};
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0F5C80, #7CC7EA)',
  '--color-text-accent': 'light-dark(#0F5C80, #7CC7EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #08222F)',
  '--color-background-body': 'light-dark(#F4F6F7, #101416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161B1E)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D2327)',
  '--color-background-popover': 'light-dark(#FFFFFF, #242B30)',
  '--color-text-primary': 'light-dark(#172126, #E8EDEF)',
  '--color-text-secondary': 'light-dark(#56636A, #A0ACB2)',
  '--color-border': 'light-dark(#DEE4E7, #2C3439)',
  '--oc-dot': 'light-dark(#D4DBDF, #262E33)',
  '--oc-track': 'light-dark(#DFE5E8, #343E44)',
  '--oc-wide': 'light-dark(#C5322A, #FF8A80)',
  '--oc-lead': 'light-dark(#6D7C86, #93A3AD)',
  '--oc-eng': 'light-dark(#2B74C4, #74ADF0)',
  '--oc-product': 'light-dark(#C2437B, #F08DB6)',
  '--oc-sales': 'light-dark(#B87A00, #EDB54A)',
  '--oc-ops': 'light-dark(#1F8455, #5CCB93)',
  '--oc-lift': 'light-dark(rgba(20, 40, 52, 0.1), rgba(0, 0, 0, 0.45))',
} as CSSProperties;

const TEAM_INK: Record<TeamId, string> = {lead: 'var(--oc-lead)', eng: 'var(--oc-eng)', product: 'var(--oc-product)', sales: 'var(--oc-sales)', ops: 'var(--oc-ops)'};

const PHONE = '@media (max-width: 900px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  frame: {backgroundColor: 'var(--color-background-surface)'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  header: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  count: {fontSize: 15, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', display: {default: 'inline', [PHONE]: 'none'}},

  // ---- find ----
  find: {position: 'relative', marginInlineStart: 'auto', width: {default: 300, [PHONE]: 'auto'}, flex: {default: 'none', [PHONE]: 1}, maxWidth: 300},
  found: {position: 'absolute', zIndex: 5, insetInlineEnd: 0, insetBlockStart: 40, width: 320, maxWidth: 'calc(100vw - 32px)', margin: 0, padding: 6, boxSizing: 'border-box', listStyle: 'none', borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)'},
  foundRow: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 10,
    width: '100%',
    minHeight: 48,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  foundOn: {backgroundColor: 'var(--color-overlay-hover)'},
  foundNone: {padding: 12, color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},

  // ---- canvas ----
  canvas: {
    position: 'relative',
    height: '100%',
    overflow: 'hidden',
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    outline: 'none',
    backgroundImage: 'radial-gradient(circle, var(--oc-dot) 1.2px, transparent 1.3px)',
  },
  canvasHeld: {cursor: 'grabbing'},
  grid: (size: string, position: string) => ({backgroundSize: size, backgroundPosition: position}),
  world: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, width: 0, height: 0, transformOrigin: '0 0'},
  glide: {transitionProperty: 'transform', transitionDuration: {default: '0.45s', [STILL]: '0s'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'},
  move: (transform: string) => ({transform}),
  lines: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, overflow: 'visible', pointerEvents: 'none'},
  placed: {position: 'absolute', transitionProperty: 'left, top', transitionDuration: {default: '0.25s', [STILL]: '0s'}},
  place: (left: number, top: number, width: number, height: number) => ({left, top, width, height}),
  card: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 10,
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    paddingBlock: 0,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {default: '0 1px 3px var(--oc-lift)', ':hover': '0 4px 14px var(--oc-lift)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  leaf: {gridTemplateColumns: '32px minmax(0, 1fr)', paddingInline: 10, borderRadius: 12},
  openRole: {backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--oc-lead)'},
  chosen: {boxShadow: '0 0 0 2.5px var(--color-accent), 0 6px 18px var(--oc-lift)'},
  faded: {opacity: 0.32},
  target: {boxShadow: '0 0 0 3px var(--oc-ops), 0 6px 18px var(--oc-lift)'},
  name: {fontSize: 15, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  job: {fontSize: 13.5, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  dots: {display: 'flex', gap: 3, marginBlockStart: 6},
  dot: {width: 7, height: 7, borderRadius: 4},
  ink: (color: string) => ({backgroundColor: color}),
  fold: {
    position: 'absolute',
    insetBlockEnd: -12,
    insetInlineStart: 'calc(50% - 22px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 44,
    height: 24,
    paddingInline: 8,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-body)',
    borderRadius: 12,
    color: 'var(--color-background-card)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  foldOpen: {minWidth: 24, insetInlineStart: 'calc(50% - 12px)', paddingInline: 0, width: 24},
  ghost: {position: 'absolute', zIndex: 4, pointerEvents: 'none', opacity: 0.92, transform: 'rotate(-2deg)'},
  emptyFace: {display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 16, boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--oc-lead)', color: 'var(--color-text-secondary)'},

  // ---- canvas chrome ----
  zoom: {position: 'absolute', insetInlineStart: 16, insetBlockEnd: 16, display: 'flex', alignItems: 'center', gap: 2, padding: 4, borderRadius: 20, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', cursor: 'default'},
  zoomValue: {minWidth: 44, textAlign: 'center', fontSize: 13.5},
  mini: {position: 'absolute', insetInlineEnd: 16, insetBlockEnd: 16, display: {default: 'block', [PHONE]: 'none'}, borderRadius: 12, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', cursor: 'pointer'},
  notice: {position: 'absolute', insetInlineStart: '50%', insetBlockEnd: {default: 16, [PHONE]: 72}, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 6, paddingInlineStart: 16, paddingInlineEnd: 6, height: 44, borderRadius: 22, whiteSpace: 'nowrap', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', cursor: 'default'},

  // ---- panel ----
  panel: {paddingBlock: 24, paddingInline: 22, boxSizing: 'border-box'},
  panelTop: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between'},
  who: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', marginBlockStart: 14},
  facts: {marginBlockStart: 4, color: 'var(--color-text-secondary)'},
  form: {display: 'flex', flexDirection: 'column', gap: 14, marginBlockStart: 22},
  sub: {fontSize: 15, lineHeight: '20px'},
  subRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockStart: 30, marginBlockEnd: 6},
  span: {display: 'flex', gap: 4, marginBlockStart: 8, marginBlockEnd: 8},
  spanSlot: {flex: 1, height: 10, borderRadius: 5, backgroundColor: 'var(--oc-track)'},
  warn: {color: 'var(--oc-wide)', marginBlockEnd: 10},
  personRow: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 11,
    width: 'calc(100% + 16px)',
    minHeight: 50,
    marginInline: -8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  teamRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 6, paddingBlock: 10},
  teamBar: {gridColumn: '1 / -1', height: 8, borderRadius: 4, backgroundColor: 'var(--oc-track)', overflow: 'hidden'},
  teamFill: (width: string, color: string) => ({width, backgroundColor: color}),
  teamFillBase: {display: 'block', height: 8, borderRadius: 4},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M14 10v2.5c0 3-6 2-6 5M14 12.5c0 3 6 2 6 5M14 12v6" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="var(--color-on-accent)">
        <circle cx="14" cy="8" r="2.8" />
        <circle cx="8" cy="19" r="2.1" />
        <circle cx="14" cy="19" r="2.1" />
        <circle cx="20" cy="19" r="2.1" />
      </g>
    </svg>
  );
}

function Face({person, size}: {person: Person; size: 32 | 40 | 72}) {
  if (person.opens) {
    return (
      <span {...stylex.props(s.emptyFace)}>
        <Icon icon={PlusIcon} size="sm" color="inherit" />
      </span>
    );
  }
  return <Avatar name={person.name} src={FACES[person.id]} size={size} tooltip={false} />;
}

/** One dot for each direct report. */
function ReportDots({count, team}: {count: number; team: TeamId}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.dots)}>
      {Array.from({length: count}, (_, i) => (
        <span key={i} {...stylex.props(s.dot, s.ink(i < COMFORTABLE ? TEAM_INK[team] : 'var(--oc-wide)'))} />
      ))}
    </span>
  );
}

interface PersonCardProps {
  person: Person;
  direct: number;
  isLeaf: boolean;
  isChosen: boolean;
  isFaded: boolean;
  isTarget: boolean;
}

function PersonCard({person, direct, isLeaf, isChosen, isFaded, isTarget}: PersonCardProps) {
  return (
    <button type="button" data-person={person.id} aria-pressed={isChosen} aria-label={\`\${person.name}, \${person.title}\${direct > 0 ? \`, \${direct} direct reports\` : ''}\`} {...stylex.props(s.card, isLeaf && s.leaf, person.opens !== undefined && s.openRole, isChosen && s.chosen, isTarget && s.target, isFaded && s.faded)}>
      <Face person={person} size={isLeaf ? 32 : 40} />
      <span style={{minWidth: 0}}>
        <span style={{display: 'block'}} {...stylex.props(s.name)}>
          {person.opens ? person.title : person.name}
        </span>
        <span style={{display: 'block'}} {...stylex.props(s.job)}>
          {person.opens ?? person.title}
        </span>
        {direct > 0 && <ReportDots count={direct} team={person.team} />}
      </span>
    </button>
  );
}

/** The whole chart in the corner. The frame is what you can see. */
function MiniMap({chart, people, camera, size, onGo}: {chart: Chart; people: Person[]; camera: Camera; size: Size; onGo: (x: number, y: number) => void}) {
  const width = 176;
  const scale = (width - 20) / chart.width;
  const height = Math.max(56, chart.height * scale + 20);
  // The frame stops at the edge of the map.
  const edge = 6 / scale;
  const left = Math.max(-edge, -camera.x / camera.k);
  const top = Math.max(-edge, -camera.y / camera.k);
  const right = Math.min(chart.width + edge, (size.width - camera.x) / camera.k);
  const bottom = Math.min((height - 20) / scale + edge, (size.height - camera.y) / camera.k);
  const press = (event: PointerEvent<SVGSVGElement>) => {
    event.stopPropagation();
    if (event.type === 'pointermove' && event.buttons === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    onGo((event.clientX - box.left - 10) / scale, (event.clientY - box.top - 10) / scale);
  };
  return (
    <svg width={width} height={height} viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label="Where you are on the chart" onPointerDown={press} onPointerMove={press} {...stylex.props(s.mini)}>
      <g transform={\`translate(10 10) scale(\${scale})\`}>
        {Object.values(chart.spots).map(spot => (
          <rect key={spot.id} x={spot.x} y={spot.y} width={spot.width} height={spot.height} rx="16" fill={TEAM_INK[people.find(person => person.id === spot.id)?.team ?? 'lead']} opacity={spot.isLeaf ? 0.45 : 0.9} />
        ))}
        <rect x={left} y={top} width={Math.max(0, right - left)} height={Math.max(0, bottom - top)} rx="24" fill="none" stroke="var(--color-text-primary)" strokeWidth={1.5 / scale} />
      </g>
    </svg>
  );
}

function PersonLine({person, note, onOpen}: {person: Person; note?: string; onOpen: () => void}) {
  return (
    <button type="button" onClick={onOpen} {...stylex.props(s.personRow)}>
      <Face person={person} size={32} />
      <span>
        <span {...stylex.props(s.strong)}>{person.opens ? person.title : person.name}</span>
        <br />
        <span {...stylex.props(s.small)}>{person.opens ?? person.title}</span>
      </span>
      {note && <span {...stylex.props(s.small)}>{note}</span>}
    </button>
  );
}

interface PersonPanelProps {
  person: Person;
  people: Person[];
  onChange: (patch: Partial<Person>) => void;
  onMove: (boss: string) => void;
  onGo: (id: string) => void;
  onClose: () => void;
}

function PersonPanel({person, people, onChange, onMove, onGo, onClose}: PersonPanelProps) {
  const reports = reportsOf(people, person.id);
  const under = everyoneUnder(people, person.id);
  const boss = people.find(item => item.id === person.boss);
  const canLead = people.filter(item => item.id !== person.id && !item.opens && !under.some(other => other.id === item.id));
  const isWide = reports.length > COMFORTABLE;
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelTop)}>
        <Face person={person} size={72} />
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <Heading level={2} xstyle={s.who}>
        {person.opens ? person.title : person.name}
      </Heading>
      <div {...stylex.props(s.facts)}>{person.opens ? \`\${person.opens}, \${person.place}\` : \`\${person.place}, \${person.years === 1 ? '1 year' : \`\${person.years} years\`} here\`}</div>
      <div {...stylex.props(s.form)}>
        <TextInput label="Title" value={person.title} onChange={title => onChange({title})} width="100%" />
        {boss && <Selector label="Reports to" hasSearch searchPlaceholder="Find a manager" width="100%" options={canLead.map(item => ({value: item.id, label: item.name}))} value={boss.id} onChange={onMove} />}
      </div>
      {reports.length > 0 && (
        <>
          <div {...stylex.props(s.subRow)}>
            <Heading level={3} xstyle={s.sub}>
              Team
            </Heading>
            <span {...stylex.props(s.soft)}>{under.length > reports.length ? \`\${reports.length} direct, \${under.length} in all\` : \`\${reports.length} direct\`}</span>
          </div>
          <div aria-hidden="true" {...stylex.props(s.span)}>
            {Array.from({length: Math.max(COMFORTABLE, reports.length)}, (_, i) => (
              <span key={i} {...stylex.props(s.spanSlot, i < reports.length && s.ink(i < COMFORTABLE ? TEAM_INK[person.team] : 'var(--oc-wide)'))} />
            ))}
          </div>
          {isWide && <div {...stylex.props(s.small, s.warn)}>That is a lot of people. {COMFORTABLE} is about the most anyone can look after well.</div>}
          {reports.map(item => (
            <PersonLine key={item.id} person={item} note={reportsOf(people, item.id).length > 0 ? \`\${everyoneUnder(people, item.id).length + 1} people\` : undefined} onOpen={() => onGo(item.id)} />
          ))}
        </>
      )}
      {boss && (
        <>
          <div {...stylex.props(s.subRow)}>
            <Heading level={3} xstyle={s.sub}>
              Up to {people[0].name.split(' ')[0]}
            </Heading>
          </div>
          {chainOf(people, person.id)
            .slice(0, -1)
            .reverse()
            .map(item => (
              <PersonLine key={item.id} person={item} onOpen={() => onGo(item.id)} />
            ))}
        </>
      )}
    </div>
  );
}

function CompanyPanel({people, onGo}: {people: Person[]; onGo: (id: string) => void}) {
  const hired = people.filter(person => !person.opens);
  const teams = (['eng', 'product', 'sales', 'ops'] as const).map(id => ({id, count: hired.filter(person => person.team === id).length}));
  const most = Math.max(...teams.map(team => team.count));
  const wide = people.filter(person => reportsOf(people, person.id).length > COMFORTABLE);
  const roles = people.filter(person => person.opens);
  return (
    <div {...stylex.props(s.panel)}>
      <Heading level={2} xstyle={s.who} style={{marginBlockStart: 0}}>
        {hired.length} people
      </Heading>
      <div style={{marginBlockStart: 14}}>
        {teams.map(team => (
          <div key={team.id} {...stylex.props(s.teamRow)}>
            <span>{TEAMS[team.id].name}</span>
            <span>{team.count}</span>
            <span {...stylex.props(s.teamBar)}>
              <span {...stylex.props(s.teamFillBase, s.teamFill(\`\${(team.count / most) * 100}%\`, TEAM_INK[team.id]))} />
            </span>
          </div>
        ))}
      </div>
      {wide.length > 0 && (
        <>
          <div {...stylex.props(s.subRow)}>
            <Heading level={3} xstyle={s.sub}>
              Too many direct reports
            </Heading>
          </div>
          {wide.map(person => (
            <PersonLine key={person.id} person={person} note={\`\${reportsOf(people, person.id).length} direct\`} onOpen={() => onGo(person.id)} />
          ))}
        </>
      )}
      <div {...stylex.props(s.subRow)}>
        <Heading level={3} xstyle={s.sub}>
          Open roles
        </Heading>
      </div>
      {roles.map(person => (
        <PersonLine key={person.id} person={person} onOpen={() => onGo(person.id)} />
      ))}
    </div>
  );
}

function Finder({people, inputRef, onGo}: {people: Person[]; inputRef: RefObject<HTMLInputElement | null>; onGo: (id: string) => void}) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const words = text.trim().toLowerCase();
  const hits = words === '' ? [] : people.filter(person => \`\${person.name} \${person.title}\`.toLowerCase().includes(words)).slice(0, 6);
  const go = (id: string) => {
    onGo(id);
    setText('');
    setAt(0);
  };
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setAt((at + (event.key === 'ArrowDown' ? 1 : hits.length - 1)) % Math.max(1, hits.length));
    }
    if (event.key === 'Escape') setText('');
    if (event.key === 'Enter' && hits[at]) go(hits[at].id);
  };
  return (
    <div {...stylex.props(s.find)}>
      <TextInput
        ref={inputRef}
        label="Find someone"
        isLabelHidden
        placeholder="Name or job"
        startIcon={SearchIcon}
        hasClear
        width="100%"
        value={text}
        onChange={value => {
          setText(value);
          setAt(0);
        }}
        onKeyDown={press}
      />
      {words !== '' && (
        <ul aria-label="People found" {...stylex.props(s.found)}>
          {hits.length === 0 && <li {...stylex.props(s.foundNone)}>No one by that name or job.</li>}
          {hits.map((person, i) => (
            <li key={person.id}>
              <button type="button" onClick={() => go(person.id)} {...stylex.props(s.foundRow, i === at && s.foundOn)}>
                <Face person={person} size={32} />
                <span>
                  <span {...stylex.props(s.strong)}>{person.opens ? person.title : person.name}</span>
                  <br />
                  <span {...stylex.props(s.small)}>{person.opens ?? person.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ============= PAGE =============

type Grab = {kind: 'pan'; startX: number; startY: number; from: Camera; didMove: boolean} | {kind: 'card'; id: string; startX: number; startY: number; didMove: boolean};

export default function OrgChartExplorer() {
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [people, setPeople] = useState(PEOPLE);
  const [closed, setClosed] = useState<string[]>(['hana', 'derek', 'fatima']);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [camera, setCamera] = useState<Camera>({x: 0, y: 0, k: 0.8});
  const [size, setSize] = useState<Size>({width: 1090, height: 830});
  const [isGliding, setIsGliding] = useState(false);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [pointer, setPointer] = useState<[number, number]>([0, 0]);
  const [overId, setOverId] = useState<string | null>(null);
  const [moved, setMoved] = useState<{text: string; before: Person[]} | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const finder = useRef<HTMLInputElement>(null);

  const chart = useMemo(() => layOut(people, closed), [people, closed]);
  const chosen = people.find(person => person.id === chosenId) ?? null;
  const dragged = grab?.kind === 'card' && grab.didMove ? grab.id : null;
  const family = chosen ? [...chainOf(people, chosen.id), ...everyoneUnder(people, chosen.id)].map(person => person.id) : null;

  // Fit once, when the real size of the canvas is known.
  const isReady = useRef(false);
  useEffect(() => {
    const box = canvas.current;
    if (!box) return;
    const watch = new ResizeObserver(() => {
      const next = {width: box.clientWidth, height: box.clientHeight};
      setSize(next);
      if (!isReady.current && next.width > 0) {
        isReady.current = true;
        const first = layOut(PEOPLE, ['hana', 'derek', 'fatima']);
        const spots = Object.values(first.spots);
        const isSmall = next.width < 700;
        const close = isSmall ? spots.filter(spot => ['jonas', 'rafael', 'ines'].includes(spot.id)) : spots;
        setCamera({...frameOn(close, next, isSmall ? 0.72 : 1, isSmall ? 0.72 : 0.3), ...(isSmall ? {y: 40} : {})});
      }
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    setCamera(from => {
      const k = clampZoom(from.k * factor);
      return {k, x: px - ((px - from.x) / from.k) * k, y: py - ((py - from.y) / from.k) * k};
    });
  }, []);

  useEffect(() => {
    const box = canvas.current;
    if (!box) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      setIsGliding(false);
      const rect = box.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) zoomAt(Math.exp(-event.deltaY * 0.004), event.clientX - rect.left, event.clientY - rect.top);
      else setCamera(from => ({...from, x: from.x - event.deltaX, y: from.y - event.deltaY}));
    };
    box.addEventListener('wheel', wheel, {passive: false});
    return () => box.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const glideTo = (next: Camera) => {
    setIsGliding(true);
    setCamera(next);
  };
  const zoomBy = (factor: number) => {
    setIsGliding(true);
    zoomAt(factor, size.width / 2, size.height / 2);
  };

  /** Opens whatever is folded above them, then brings them to the middle. */
  const goTo = (id: string, list = people) => {
    const above = chainOf(list, id).slice(0, -1).map(person => person.id);
    const stillClosed = closed.filter(item => !above.includes(item));
    setClosed(stillClosed);
    setChosenId(id);
    const spot = layOut(list, stillClosed).spots[id];
    if (!spot) return;
    const k = Math.max(camera.k, 0.85);
    glideTo({k, x: size.width / 2 - (spot.x + spot.width / 2) * k, y: size.height * 0.42 - (spot.y + spot.height / 2) * k});
  };

  const toggle = (id: string) => {
    const spot = chart.spots[id];
    const next = closed.includes(id) ? closed.filter(item => item !== id) : [...closed, id];
    const after = layOut(people, next).spots[id];
    setClosed(next);
    // Hold the card still under the pointer while the rest makes room.
    if (spot && after) setCamera({...camera, x: camera.x + (spot.x - after.x) * camera.k, y: camera.y + (spot.y - after.y) * camera.k});
    setIsGliding(false);
  };

  const canGo = (id: string, boss: string) => id !== boss && people.find(person => person.id === id)?.boss !== boss && !people.find(person => person.id === boss)?.opens && !everyoneUnder(people, id).some(person => person.id === boss);

  const moveTo = (id: string, boss: string) => {
    if (!canGo(id, boss)) return;
    const person = people.find(item => item.id === id);
    const lead = people.find(item => item.id === boss);
    if (!person || !lead) return;
    const under = everyoneUnder(people, id).map(item => item.id);
    const team = lead.team === 'lead' ? person.team : lead.team;
    const next = people.map(item => (item.id === id ? {...item, boss, team} : under.includes(item.id) ? {...item, team} : item));
    setMoved({text: \`\${person.opens ? person.title : person.name.split(' ')[0]} now reports to \${lead.name.split(' ')[0]}\`, before: people});
    setPeople(next);
    goTo(id, next);
  };

  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-chrome]')) return;
    const id = target.closest('[data-person]')?.getAttribute('data-person');
    setIsGliding(false);
    if (id) setGrab({kind: 'card', id, startX: event.clientX, startY: event.clientY, didMove: false});
    else {
      event.currentTarget.setPointerCapture(event.pointerId);
      setGrab({kind: 'pan', startX: event.clientX, startY: event.clientY, from: camera, didMove: false});
    }
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!grab) return;
    const dx = event.clientX - grab.startX;
    const dy = event.clientY - grab.startY;
    if (!grab.didMove && Math.hypot(dx, dy) < 6) return;
    if (!grab.didMove) setGrab({...grab, didMove: true});
    if (grab.kind === 'pan') {
      setCamera({...grab.from, x: grab.from.x + dx, y: grab.from.y + dy});
      return;
    }
    if (grab.id === 'ada') return;
    const box = event.currentTarget.getBoundingClientRect();
    const [px, py] = [event.clientX - box.left, event.clientY - box.top];
    setPointer([px, py]);
    const [wx, wy] = [(px - camera.x) / camera.k, (py - camera.y) / camera.k];
    const hit = Object.values(chart.spots).find(spot => wx >= spot.x && wx <= spot.x + spot.width && wy >= spot.y && wy <= spot.y + spot.height);
    setOverId(hit && canGo(grab.id, hit.id) ? hit.id : null);
  };
  const release = () => {
    if (grab?.kind === 'card') {
      if (!grab.didMove) setChosenId(grab.id === chosenId ? null : grab.id);
      else if (overId) moveTo(grab.id, overId);
    } else if (grab && !grab.didMove) setChosenId(null);
    setGrab(null);
    setOverId(null);
  };

  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = chosenId ? chart.spots[chosenId] : null;
    const isEnter = event.key === 'Enter' || event.key === ' ';
    const id = (event.target as HTMLElement).getAttribute('data-person');
    if (isEnter && id) {
      event.preventDefault();
      setChosenId(id);
      return;
    }
    const step = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[event.key];
    if (!step) return;
    event.preventDefault();
    if (!from) {
      goTo('ada');
      return;
    }
    const near = Object.values(chart.spots)
      .filter(spot => spot.id !== from.id)
      .map(spot => {
        const dx = spot.x + spot.width / 2 - (from.x + from.width / 2);
        const dy = spot.y + spot.height / 2 - (from.y + from.height / 2);
        const along = dx * step[0] + dy * step[1];
        return {id: spot.id, along, cost: along + Math.abs(step[0] ? dy : dx) * 2.2};
      })
      .filter(item => item.along > 20)
      .sort((a, b) => a.cost - b.cost)[0];
    if (near) goTo(near.id);
  };

  const draggedPerson = people.find(person => person.id === dragged);
  const hired = people.filter(person => !person.opens).length;
  const dot = 26 * camera.k;

  const panel = chosen ? (
    <PersonPanel key={chosen.id} person={chosen} people={people} onChange={patch => setPeople(list => list.map(item => (item.id === chosen.id ? {...item, ...patch} : item)))} onMove={boss => moveTo(chosen.id, boss)} onGo={id => goTo(id)} onClose={() => setChosenId(null)} />
  ) : (
    <CompanyPanel people={people} onGo={id => goTo(id)} />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider xstyle={s.frame}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Fernhill
              </Heading>
              <span {...stylex.props(s.count)}>{hired} people</span>
              <Finder people={people} inputRef={finder} onGo={id => goTo(id)} />
            </div>
          </LayoutHeader>
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel width={348} hasDivider padding={0} label="Details" xstyle={s.frame}>
              {panel}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Org chart">
            <div ref={canvas} tabIndex={-1} onDragStart={event => event.preventDefault()} onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={() => setGrab(null)} onKeyDown={walk} {...stylex.props(s.canvas, grab !== null && grab.didMove && s.canvasHeld, s.grid(\`\${dot}px \${dot}px\`, \`\${camera.x}px \${camera.y}px\`))}>
              <div {...stylex.props(s.world, isGliding && s.glide, s.move(\`translate(\${camera.x}px, \${camera.y}px) scale(\${camera.k})\`))}>
                <svg width="1" height="1" aria-hidden="true" {...stylex.props(s.lines)}>
                  {chart.lines.map(line => {
                    const isFar = family !== null && !family.includes(line.id);
                    return <path key={line.id} d={line.d} fill="none" stroke={TEAM_INK[line.team]} strokeWidth={family !== null && !isFar ? 3 : 2} opacity={isFar ? 0.25 : 1} strokeLinecap="round" />;
                  })}
                </svg>
                {chart.order.map(id => {
                  const spot = chart.spots[id];
                  const person = people.find(item => item.id === id);
                  if (!person) return null;
                  const direct = reportsOf(people, id).length;
                  const isClosed = closed.includes(id);
                  return (
                    <div key={id} {...stylex.props(s.placed, s.place(spot.x, spot.y, spot.width, spot.height))}>
                      <PersonCard person={person} direct={direct} isLeaf={spot.isLeaf} isChosen={id === chosenId} isFaded={id === dragged || (family !== null && !family.includes(id))} isTarget={id === overId} />
                      {direct > 0 && id !== 'ada' && (
                        <button type="button" data-chrome aria-expanded={!isClosed} aria-label={isClosed ? \`Show \${person.name}'s team of \${everyoneUnder(people, id).length}\` : \`Hide \${person.name}'s team\`} onClick={() => toggle(id)} {...stylex.props(s.fold, !isClosed && s.foldOpen, s.ink(TEAM_INK[person.team]))}>
                          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                            <path d={isClosed ? 'M1 5h8M5 1v8' : 'M1 5h8'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          </svg>
                          {isClosed && everyoneUnder(people, id).length}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {draggedPerson && (
                <div {...stylex.props(s.ghost, s.place(pointer[0] - 90, pointer[1] - 27, 190, LEAF_H))}>
                  <PersonCard person={draggedPerson} direct={0} isLeaf isChosen isFaded={false} isTarget={false} />
                </div>
              )}
              <div data-chrome {...stylex.props(s.zoom)}>
                <IconButton label="Zoom out" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomBy(1 / 1.25)} />
                <span {...stylex.props(s.zoomValue)}>{Math.round(camera.k * 100)}%</span>
                <IconButton label="Zoom in" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomBy(1.25)} />
                <IconButton label="See everyone" tooltip="See everyone" variant="ghost" icon={<Icon icon={MaximizeIcon} size="sm" />} onClick={() => glideTo(frameOn(Object.values(chart.spots), size))} />
              </div>
              <div data-chrome>
                <MiniMap
                  chart={chart}
                  people={people}
                  camera={camera}
                  size={size}
                  onGo={(x, y) => {
                    setIsGliding(false);
                    setCamera({...camera, x: size.width / 2 - x * camera.k, y: size.height / 2 - y * camera.k});
                  }}
                />
              </div>
              {moved && (
                <div data-chrome role="status" {...stylex.props(s.notice)}>
                  {moved.text}
                  <Button
                    label="Undo"
                    variant="ghost"
                    onClick={() => {
                      setPeople(moved.before);
                      setMoved(null);
                    }}
                  />
                  <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setMoved(null)} />
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isPhone && chosen !== null} onOpenChange={isOpen => !isOpen && setChosenId(null)} side="end" width={360} padding={0} label={chosen?.name ?? 'Details'}>
        <div style={PALETTE}>{panel}</div>
      </Drawer>
    </div>
  );
}
`;export{e as default};