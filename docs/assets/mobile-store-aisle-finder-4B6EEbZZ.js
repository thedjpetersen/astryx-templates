var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fieldstone Market: a shopping list walked in the right order.
 *
 * Frame: header, floor plan with the walk drawn on it, the list, and a dock with
 *   the next item. Sheets show the shelf an item is on and swaps when it is out.
 * Responsive contract: the plan scales with the column and only the list scrolls.
 *   From 480px up the column stays 430px wide and centered.
 * Container policy: the plan and product pictures are illustrations; the list is
 *   flat rows on Astryx surface tokens.
 * Fixture policy: twelve items with fixed places, prices and stock. The walk, its
 *   length and the minutes left are computed from whatever is still unticked.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, RepeatIcon} from 'lucide-react';

import {Badge} from '@astryxdesign/core/Badge';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--color-accent': 'light-dark(#17653A, #7BD69B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06240F)',
  '--floor': 'light-dark(#EDF1E4, #1A211B)',
  '--wall': 'light-dark(#AEBBA3, #3F4C41)',
  '--shelf': 'light-dark(#CDD8C1, #324035)',
  '--shelf-top': 'light-dark(#DFE7D5, #40513F)',
  '--sign': 'light-dark(#43553F, #C2D2BD)',
  '--walk': 'light-dark(#17653A, #7BD69B)',
  '--walk-soft': 'light-dark(#8CC3A0, #3F7553)',
  '--tile': 'light-dark(#EDF1E4, #2B352C)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Zone = 'Produce' | 'Aisle 2' | 'Aisle 3' | 'Dairy' | 'Bakery' | 'Frozen';
interface Item {
  id: string;
  name: string;
  amount: string;
  zone: Zone;
  /** Which shelf, 1 at the floor. */
  shelf: number;
  beside: string;
  cents: number;
  stock: number;
  /** Where you stand, and where the product is, on the plan. */
  stand: [number, number];
  at: [number, number];
  swaps?: {name: string; cents: number; stock: number}[];
}

const ITEMS: Item[] = [
  {id: 'spinach', name: 'Baby spinach', amount: '1 bag', zone: 'Produce', shelf: 3, beside: 'arugula', cents: 349, stock: 22, stand: [104, 200], at: [66, 200]},
  {id: 'lemons', name: 'Lemons', amount: '3', zone: 'Produce', shelf: 2, beside: 'limes', cents: 237, stock: 60, stand: [104, 150], at: [66, 150]},
  {id: 'basil', name: 'Basil', amount: '1 pot', zone: 'Produce', shelf: 2, beside: 'parsley', cents: 299, stock: 9, stand: [104, 104], at: [66, 104]},
  {id: 'pasta', name: 'Rigatoni', amount: '2 bags', zone: 'Aisle 2', shelf: 4, beside: 'penne', cents: 398, stock: 14, stand: [154, 122], at: [139, 122]},
  {
    id: 'tomatoes',
    name: 'Crushed tomatoes',
    amount: '1 can',
    zone: 'Aisle 2',
    shelf: 2,
    beside: 'tomato paste',
    cents: 279,
    stock: 0,
    stand: [154, 194],
    at: [169, 194],
    swaps: [
      {name: 'Fire roasted tomatoes', cents: 309, stock: 11},
      {name: 'Whole peeled tomatoes', cents: 259, stock: 18},
    ],
  },
  {id: 'chickpeas', name: 'Chickpeas', amount: '2 cans', zone: 'Aisle 3', shelf: 3, beside: 'black beans', cents: 238, stock: 31, stand: [204, 200], at: [219, 200]},
  {id: 'oil', name: 'Olive oil', amount: '500 ml', zone: 'Aisle 3', shelf: 5, beside: 'vinegar', cents: 1149, stock: 3, stand: [204, 130], at: [189, 130]},
  {id: 'parmesan', name: 'Parmesan', amount: '1 wedge', zone: 'Dairy', shelf: 3, beside: 'pecorino', cents: 749, stock: 8, stand: [208, 72], at: [208, 34]},
  {id: 'butter', name: 'Salted butter', amount: '1 block', zone: 'Dairy', shelf: 2, beside: 'cream', cents: 459, stock: 26, stand: [250, 72], at: [250, 34]},
  {id: 'bread', name: 'Sourdough', amount: '1 loaf', zone: 'Bakery', shelf: 4, beside: 'rye', cents: 550, stock: 4, stand: [304, 72], at: [351, 34]},
  {id: 'peas', name: 'Garden peas', amount: '1 bag', zone: 'Frozen', shelf: 3, beside: 'edamame', cents: 219, stock: 17, stand: [304, 134], at: [342, 134]},
  {id: 'icecream', name: 'Vanilla ice cream', amount: '1 tub', zone: 'Frozen', shelf: 1, beside: 'sorbet', cents: 629, stock: 12, stand: [304, 192], at: [342, 192]},
];
const ENTRANCE: [number, number] = [62, 262];
const CHECKOUT: [number, number] = [229, 242];

/** The mouth of checkout 2, just below the corridor. */
const LANE: [number, number] = [229, 260];

const money = (cents: number) => \`$\${(cents / 100).toFixed(2)}\`;

// ---------------------------------------------------------------------------
// WALKING — two cross corridors, five aisles. Turn into whichever is shorter.
// ---------------------------------------------------------------------------

const CORRIDORS = [72, 242];
type Point = [number, number];

function leg(from: Point, to: Point): Point[] {
  if (from[0] === to[0]) return [to];
  const cost = CORRIDORS.map(y => Math.abs(from[1] - y) + Math.abs(to[1] - y));
  const y = CORRIDORS[cost[0] <= cost[1] ? 0 : 1];
  return [[from[0], y], [to[0], y], to].filter(([px, py], i, all) => i === 0 || px !== all[i - 1][0] || py !== all[i - 1][1]) as Point[];
}
function walk(from: Point, stops: Point[]): Point[] {
  const points: Point[] = [from];
  stops.forEach(stop => points.push(...leg(points[points.length - 1], stop)));
  return points.filter(([x, y], i) => i === 0 || x !== points[i - 1][0] || y !== points[i - 1][1]);
}
const measure = (points: Point[]) => points.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - points[i][0]) + Math.abs(y - points[i][1]), 0);
/** A polyline with its corners rounded off. */
function smooth(points: Point[]): string {
  let d = \`M\${points[0][0]} \${points[0][1]}\`;
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i];
    const next = points[i + 1];
    if (next == null) return \`\${d}L\${x} \${y}\`;
    const [px, py] = points[i - 1];
    const back = Math.min(10, (Math.abs(x - px) + Math.abs(y - py)) / 2);
    const on = Math.min(10, (Math.abs(next[0] - x) + Math.abs(next[1] - y)) / 2);
    const a = [x - Math.sign(x - px) * back, y - Math.sign(y - py) * back];
    const b = [x + Math.sign(next[0] - x) * on, y + Math.sign(next[1] - y) * on];
    d += \`L\${a[0]} \${a[1]}Q\${x} \${y} \${b[0]} \${b[1]}\`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// PRODUCT PICTURES — 48 by 48.
// ---------------------------------------------------------------------------

const ART: Record<string, ReactNode> = {
  spinach: (
    <g>
      <path d="M24 42C10 36 6 20 14 8c10 4 14 18 10 34Z" fill="#3F8F45" />
      <path d="M24 42c14-4 20-18 14-30-11 3-16 16-14 30Z" fill="#59AE58" />
      <path d="M24 44C20 34 21 20 26 6c7 10 6 28-2 38Z" fill="#2F7A3A" />
      <path d="M24 43q2-16 2-28" stroke="#A9DBA0" strokeWidth="1.800" fill="none" />
    </g>
  ),
  lemons: (
    <g>
      <ellipse cx="18" cy="20" rx="13" ry="10" fill="#F7CF2E" transform="rotate(-24 18 20)" />
      <ellipse cx="30" cy="31" rx="13" ry="10.500" fill="#FFDF52" transform="rotate(16 30 31)" />
      <path d="M41 33l4 2-4 2Z" fill="#FFDF52" />
      <path d="M22 30q3-5 8-5" stroke="#FFF3B5" strokeWidth="2.400" strokeLinecap="round" fill="none" />
    </g>
  ),
  basil: (
    <g>
      <path d="M13 28h22l-3 15H16Z" fill="#C8643F" />
      <path d="M11 25h26v6H11Z" fill="#DE7C55" />
      <path d="M24 27C12 26 9 18 11 12c8 0 13 6 13 15ZM24 27c12-1 15-9 13-15-8 0-13 6-13 15Z" fill="#4C9C4B" />
      <path d="M24 25c-6-6-5-15 0-20 5 5 6 14 0 20Z" fill="#6BB861" />
    </g>
  ),
  pasta: (
    <g>
      <path d="M11 8h26l2 34H9Z" fill="#2C5AA8" />
      <path d="M11 8h26v-3H11ZM9 42h30v2H9Z" fill="#1E4488" />
      <rect x="14" y="17" width="20" height="18" rx="4" fill="#FFF3D6" />
      <path d="M18 22l5 3M25 21l5 3M18 29l5 3M25 28l5 3" stroke="#E4A93C" strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  tomatoes: (
    <g>
      <path d="M11 10h26v28a13 4 0 0 1-26 0Z" fill="#C93B2B" />
      <ellipse cx="24" cy="10" rx="13" ry="4" fill="#D7DCE0" />
      <path d="M11 16h26v16H11Z" fill="#FFF4E8" />
      <circle cx="24" cy="25" r="6.500" fill="#E2513D" />
      <path d="M24 20l2-2M24 20l-3-1.500" stroke="#3F8F45" strokeWidth="2.200" strokeLinecap="round" />
    </g>
  ),
  chickpeas: (
    <g>
      <path d="M11 10h26v28a13 4 0 0 1-26 0Z" fill="#D49A3A" />
      <ellipse cx="24" cy="10" rx="13" ry="4" fill="#D7DCE0" />
      <path d="M11 16h26v16H11Z" fill="#24564A" />
      <g fill="#F2CE8E">
        <circle cx="19" cy="25" r="4" />
        <circle cx="27" cy="22" r="4" />
        <circle cx="28" cy="29" r="3.500" />
      </g>
    </g>
  ),
  oil: (
    <g>
      <path d="M20 4h8v9l5 6v23a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V19l5-6Z" fill="#6F8A24" />
      <path d="M19.500 3h9v5h-9Z" fill="#2A2F1A" />
      <path d="M15 24h18v13H15Z" fill="#FBF6DF" />
      <path d="M21 33q-2-7 6-6-1 7-6 6Z" fill="#6F8A24" />
    </g>
  ),
  parmesan: (
    <g>
      <path d="M5 30 38 12q6 4 6 11L5 34Z" fill="#F6D774" />
      <path d="M5 32l39-8v13L5 41Z" fill="#EBC04C" />
      <path d="M44 23v14l-4 .500V24Z" fill="#B5782B" />
      <circle cx="18" cy="35" r="2.200" fill="#D3A233" />
      <circle cx="29" cy="32" r="1.800" fill="#D3A233" />
    </g>
  ),
  butter: (
    <g>
      <path d="M5 22 34 14l9 7-29 9Z" fill="#FFF0AE" />
      <path d="M14 30 43 21v11L14 41Z" fill="#F6D65C" />
      <path d="M5 22l9 8v11l-9-8Z" fill="#E8C141" />
      <path d="M24 27 43 21v11l-19 6Z" fill="#3E77C2" />
      <path d="m24 27-9-8 19-5 9 7Z" fill="#6A9BDB" />
    </g>
  ),
  bread: (
    <g>
      <path d="M4 30c0-11 9-18 20-18s20 7 20 18c0 5-4 8-9 8H13c-5 0-9-3-9-8Z" fill="#B9702F" />
      <path d="M8 29c1-8 7-13 16-13s15 5 16 13" fill="none" stroke="#DB9A55" strokeWidth="5" strokeLinecap="round" />
      <path d="M17 18l5 9M25 16l5 9M33 19l4 7" stroke="#F6DDB4" strokeWidth="2.600" strokeLinecap="round" />
    </g>
  ),
  peas: (
    <g>
      <path d="M9 7h30l-2 5 3 28-3 3H11l-3-3 3-28Z" fill="#2B8A55" />
      <path d="M11 7h26v4H11Z" fill="#1D6B40" />
      <path d="M13 28c5-9 17-11 23-7-3 9-17 13-23 7Z" fill="#CFEFB4" />
      <g fill="#5DB14C">
        <circle cx="19" cy="27" r="3" />
        <circle cx="25" cy="25" r="3.200" />
        <circle cx="31" cy="22.500" r="2.800" />
      </g>
    </g>
  ),
  icecream: (
    <g>
      <path d="M9 18h30l-3 23a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" fill="#F4E8D0" />
      <path d="M10 25h28l-1.500 11h-25Z" fill="#D86B8A" />
      <path d="M7 12h34v7H7Z" fill="#8F3552" />
      <circle cx="24" cy="30.500" r="4" fill="#FFF7E6" />
    </g>
  ),
};

function Picture({id, size}: {id: string; size: number}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden {...stylex.props(styles.picture)} style={{width: size, height: size}}>
      {ART[id]}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// FLOOR PLAN
// ---------------------------------------------------------------------------

const GONDOLAS = [129, 179, 229, 279];

function FloorPlan({you, left, next, onOpen}: {you: Point; left: Item[]; next: Item | null; onOpen: (id: string) => void}) {
  const first = next === null ? [...walk(you, [CHECKOUT]), LANE] : walk(you, [next.stand]);
  const rest = next === null ? null : [...walk(next.stand, [...left.slice(1).map(i => i.stand), CHECKOUT]), LANE];
  return (
    <svg viewBox="0 0 390 316" role="group" aria-label="Store map" {...stylex.props(styles.plan)}>
      <rect width="390" height="316" fill="var(--floor)" />
      <path d="M42 306H20a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6h350a6 6 0 0 1 6 6v282a6 6 0 0 1-6 6H88" fill="none" stroke="var(--wall)" strokeWidth="5" strokeLinecap="round" />

      {[90, 138, 186].map(y => (
        <g key={y}>
          <rect x="28" y={y + 3} width="56" height="38" rx="9" fill="var(--shelf)" />
          <rect x="28" y={y} width="56" height="36" rx="9" fill="var(--shelf-top)" />
        </g>
      ))}
      <rect x="112" y="18" width="158" height="32" rx="6" fill="var(--shelf)" />
      <rect x="282" y="18" width="86" height="32" rx="6" fill="var(--shelf)" />
      <rect x="326" y="90" width="44" height="134" rx="6" fill="var(--shelf)" />
      {GONDOLAS.map(x => (
        <g key={x}>
          <rect x={x - 13} y="90" width="26" height="137" rx="5" fill="var(--shelf)" />
          <rect x={x - 13} y="90" width="26" height="133" rx="5" fill="var(--shelf-top)" />
          <path d={\`M\${x} 94v125\`} stroke="var(--shelf)" strokeWidth="2" />
        </g>
      ))}
      {[0, 1, 2, 3].map(i => (
        <g key={i} transform={\`translate(\${183 + i * 38} 262)\`}>
          <rect width="16" height="32" rx="4" fill={i === 1 ? 'var(--walk)' : 'var(--shelf)'} />
          <text x="8" y="21" textAnchor="middle" fontSize="12" fontWeight="700" fill={i === 1 ? 'var(--color-on-accent)' : 'var(--sign)'}>
            {i + 1}
          </text>
        </g>
      ))}
      <g fill="var(--sign)" fontSize="13" fontWeight="600">
        <text x="28" y="80">Produce</text>
        <text x="122" y="39">Dairy</text>
        <text x="291" y="39">
          Bakery
        </text>
        <text transform="translate(360 157) rotate(90)" textAnchor="middle" dy="4">
          Frozen
        </text>
        <text x="104" y="283">Checkout</text>
      </g>

      {rest !== null ? <path d={smooth(rest)} fill="none" stroke="var(--walk-soft)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /> : null}
      <path d={smooth(first)} fill="none" stroke="var(--walk)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />

      {['1', '2', '3', '4', '5'].map((n, i) => (
        <g key={n}>
          <circle cx={104 + i * 50} cy="242" r="11" fill="var(--color-background-surface)" stroke="var(--wall)" strokeWidth="2" />
          <text x={104 + i * 50} y="246.500" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--color-text-primary)">
            {n}
          </text>
        </g>
      ))}

      {left.slice(1).map(item => (
        <g key={item.id} role="button" tabIndex={-1} aria-label={item.name} {...stylex.props(styles.pin)} onClick={() => onOpen(item.id)}>
          <circle cx={item.at[0]} cy={item.at[1]} r="18" fill="transparent" />
          <circle cx={item.at[0]} cy={item.at[1]} r="8" fill="var(--color-background-surface)" stroke={item.stock === 0 ? 'var(--color-error)' : 'var(--walk)'} strokeWidth="3.500" />
        </g>
      ))}

      <circle cx={you[0]} cy={you[1]} r="17" fill="#2F6FED" opacity="0.2" />
      <circle cx={you[0]} cy={you[1]} r="9" fill="#2F6FED" stroke="#fff" strokeWidth="3.500" />

      {next !== null ? (
        <g role="button" tabIndex={-1} aria-label={next.name} transform={\`translate(\${next.at[0]} \${next.at[1]})\`} {...stylex.props(styles.pin)} onClick={() => onOpen(next.id)}>
          <path d="M0 2C-9-9-27-16-27-37a27 27 0 0 1 54 0C27-16 9-9 0 2Z" fill={next.stock === 0 ? 'var(--color-error)' : 'var(--walk)'} />
          <circle cy="-37" r="21.500" fill="#FFFFFF" />
          <svg x="-16" y="-53" width="32" height="32" viewBox="0 0 48 48">
            {ART[next.id]}
          </svg>
        </g>
      ) : null}
    </svg>
  );
}

/** The shelf from the front: neighbors are plain blocks, the item is lit. */
function Shelf({item}: {item: Item}) {
  const y = (shelf: number) => 270 - shelf * 42;
  return (
    <svg viewBox="0 0 350 246" role="img" aria-label={\`Shelf \${item.shelf} from the floor, beside the \${item.beside}\`} {...stylex.props(styles.plan, styles.shelfArt)}>
      <rect width="350" height="246" rx="18" fill="var(--floor)" />
      {[1, 2, 3, 4, 5].map(row => (
        <g key={row}>
          {Array.from({length: 11}, (_, i) => {
            const isItem = row === item.shelf && (i === 5 || i === 6);
            const tall = 16 + ((i * 7 + row * 5) % 13);
            return isItem ? null : <rect key={i} x={15 + i * 29.500} y={y(row) - tall} width="23" height={tall} rx="3.500" fill="var(--shelf)" />;
          })}
          <rect x="8" y={y(row)} width="334" height="5" rx="2" fill="var(--wall)" />
        </g>
      ))}
      <rect x="153" y={y(item.shelf) - 44} width="66" height="54" rx="12" fill="var(--color-background-surface)" stroke="var(--walk)" strokeWidth="4" />
      <svg x="165" y={y(item.shelf) - 39} width="42" height="42" viewBox="0 0 48 48">
        {ART[item.id]}
      </svg>
    </svg>
  );
}

const pop = stylex.keyframes({from: {transform: 'scale(0.7)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1, minWidth: 0},
  left: {textAlign: 'end', paddingInlineEnd: '8px', fontSize: '20px', lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  plan: {display: 'block', flexShrink: 0, width: '100%', height: 'auto', fontFamily: 'var(--font-family-body)'},
  shelfArt: {borderRadius: '18px'},
  pin: {cursor: 'pointer', outlineStyle: 'none'},
  picture: {display: 'block', flexShrink: 0},
  row: {display: 'flex', alignItems: 'center', minHeight: '68px', paddingInlineEnd: '20px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  tick: {display: 'grid', placeItems: 'center', width: '64px', height: '64px', flexShrink: 0},
  box: {display: 'grid', placeItems: 'center', width: '28px', height: '28px', borderRadius: '14px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'transparent'},
  boxOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  rowMain: {display: 'flex', alignItems: 'center', gap: '12px', flexGrow: 1, minWidth: 0, minHeight: '64px'},
  off: {opacity: 0.55},
  struck: {textDecorationLine: 'line-through'},
  price: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  basket: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: '20px', paddingTop: '22px', paddingBottom: '6px'},
  dock: {flexShrink: 0, paddingInline: '16px', paddingTop: '14px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', boxShadow: '0 -8px 24px rgba(10,30,14,0.12), 0 -1px 0 var(--color-border)', zIndex: 2},
  next: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', marginBottom: '12px'},
  tile: {display: 'grid', placeItems: 'center', width: '68px', height: '68px', flexShrink: 0, borderRadius: '20px', backgroundColor: 'var(--tile)', animationName: {default: pop, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '260ms', animationTimingFunction: 'var(--ease-standard)'},
  nextName: {margin: 0, fontSize: '21px', lineHeight: '27px', fontWeight: 700, letterSpacing: '-0.015em'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '10px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '176px', zIndex: 30, pointerEvents: 'none'},
  facts: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px'},
  swap: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '76px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
});

function FieldstoneMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...stylex.props(styles.block)}>
      <path d="M4 14h24v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3Z" fill="var(--color-accent)" />
      <path d="M3 3h26l3 9a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0Z" fill="#E4B23A" />
      <path d="M9.500 3h6.500v9a4 4 0 0 1-8 0ZM22.500 3H29l3 9a4 4 0 0 1-8 0Z" fill="#F7DD93" />
      <path d="M13 30v-9h6v9Z" fill="var(--color-background-surface)" />
    </svg>
  );
}

function Stock({stock}: {stock: number}) {
  if (stock === 0) return <Badge variant="error" label="Sold out" />;
  if (stock < 5) return <Badge variant="warning" label={\`\${stock} left\`} />;
  return null;
}

export default function MobileStoreAisleFinderTemplate() {
  const [items, setItems] = useState(ITEMS);
  const [picked, setPicked] = useState<string[]>(['spinach', 'lemons', 'basil']);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [isDone, setDone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState('pasta');
  const [isSwapping, setSwapping] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const left = items.filter(i => !picked.includes(i.id) && !skipped.includes(i.id));
  const next = left[0] ?? null;
  const last = items.find(i => i.id === picked[picked.length - 1]);
  const you = last?.stand ?? ENTRANCE;
  const distance = measure(walk(you, [...left.map(i => i.stand), CHECKOUT]));
  // 260 plan units a minute on foot, 20 seconds at each shelf.
  const minutes = Math.max(1, Math.round(distance / 260 + left.length / 3));
  const spent = items.filter(i => picked.includes(i.id)).reduce((sum, i) => sum + i.cents, 0);
  const shown = items.find(i => i.id === lastOpen) ?? items[0];
  const isShownPicked = picked.includes(shown.id);
  const outItem = next !== null && next.stock === 0 ? next : (items.find(i => i.swaps != null) ?? items[0]);

  const toggle = (item: Item) => {
    const before = {picked, skipped};
    const undo = () => {
      setPicked(before.picked);
      setSkipped(before.skipped);
    };
    if (picked.includes(item.id)) {
      setPicked(picked.filter(id => id !== item.id));
      setToast({text: \`\${item.name} back on the list\`, undo});
    } else if (skipped.includes(item.id)) {
      setSkipped(skipped.filter(id => id !== item.id));
      setToast({text: \`\${item.name} back on the list\`, undo});
    } else {
      setPicked([...picked, item.id]);
      setToast({text: \`\${item.name} in the basket\`, undo});
    }
  };
  const skip = (item: Item) => {
    const before = skipped;
    setSkipped([...skipped, item.id]);
    setSwapping(false);
    setToast({text: \`Skipped \${item.name.toLowerCase()}\`, undo: () => setSkipped(before)});
  };
  const swap = (item: Item, to: {name: string; cents: number; stock: number}) => {
    const before = items;
    setItems(items.map(i => (i.id === item.id ? {...i, ...to} : i)));
    setSwapping(false);
    setToast({text: \`Swapped for \${to.name.toLowerCase()}\`, undo: () => setItems(before)});
  };
  const show = (id: string) => {
    setLastOpen(id);
    setOpen(id);
  };
  const restart = () => {
    setItems(ITEMS);
    setPicked([]);
    setSkipped([]);
    setDone(false);
    setToast(null);
  };

  const row = (item: Item) => {
    const isPicked = picked.includes(item.id);
    const isSkipped = skipped.includes(item.id);
    return (
      <li key={item.id} {...stylex.props(styles.row)}>
        <button type="button" role="checkbox" aria-checked={isPicked} aria-label={item.name} disabled={item.stock === 0 && !isSkipped} {...stylex.props(styles.press, styles.tick)} onClick={() => toggle(item)}>
          <span {...stylex.props(styles.box, isPicked && styles.boxOn)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
          </span>
        </button>
        <button type="button" {...stylex.props(styles.press, styles.rowMain, (isPicked || isSkipped) && styles.off)} onClick={() => show(item.id)}>
          <Picture id={item.id} size={42} />
          <span {...stylex.props(styles.grow)}>
            <p {...stylex.props(styles.title, isPicked && styles.struck)}>{item.name}</p>
            <p {...stylex.props(styles.sub)}>{isSkipped ? 'Skipped' : \`\${item.zone}, \${item.amount}\`}</p>
          </span>
        </button>
        {isPicked || isSkipped ? <span {...stylex.props(styles.price, styles.off)}>{isPicked ? money(item.cents) : ''}</span> : item.stock < 5 ? <Stock stock={item.stock} /> : <span {...stylex.props(styles.price)}>{money(item.cents)}</span>}
      </li>
    );
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <span {...stylex.props(styles.brand)}>
            <FieldstoneMark />
            <Heading level={1}>Weeknight run</Heading>
          </span>
          <span {...stylex.props(styles.left)}>{isDone ? 'Done' : \`\${minutes} min\`}</span>
        </header>
        <FloorPlan you={isDone ? CHECKOUT : you} left={left} next={next} onOpen={show} />

        <div {...stylex.props(styles.scroll)}>
          {left.length > 1 ? (
            <ul aria-label="Still to get" {...stylex.props(styles.list)}>
              {left.slice(1).map(row)}
            </ul>
          ) : null}
          {picked.length + skipped.length > 0 ? (
            <>
              <div {...stylex.props(styles.basket)}>
                <Heading level={2}>In your basket</Heading>
                <span {...stylex.props(styles.price)}>{money(spent)}</span>
              </div>
              <ul aria-label="In your basket" {...stylex.props(styles.list)}>
                {items.filter(i => picked.includes(i.id)).map(row)}
                {items.filter(i => skipped.includes(i.id)).map(row)}
              </ul>
            </>
          ) : null}
        </div>
        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer {...stylex.props(styles.dock)}>
          {next === null ? (
            <>
              <div {...stylex.props(styles.next)}>
                <span {...stylex.props(styles.grow)}>
                  <p {...stylex.props(styles.nextName)}>{isDone ? 'Enjoy the pasta' : 'Checkout 2 has no line'}</p>
                  <p {...stylex.props(styles.sub)}>
                    {picked.length} items, about {money(spent)}
                  </p>
                </span>
              </div>
              <Button label={isDone ? 'Shop this list again' : 'I’ve paid'} variant="primary" width="100%" style={{height: 54, fontSize: 17}} onClick={
                  isDone
                    ? restart
                    : () => {
                        setDone(true);
                        setToast(null);
                      }
                } />
            </>
          ) : (
            <>
              <button type="button" {...stylex.props(styles.press, styles.next)} onClick={() => show(next.id)}>
                <span key={next.id} {...stylex.props(styles.tile)}>
                  <Picture id={next.id} size={52} />
                </span>
                <span {...stylex.props(styles.grow)}>
                  <p {...stylex.props(styles.nextName)}>{next.name}</p>
                  <p {...stylex.props(styles.sub)}>
                    {next.zone}, shelf {next.shelf}, {next.amount}
                  </p>
                </span>
                {next.stock < 5 ? <Stock stock={next.stock} /> : <Badge variant="success" label={\`\${next.stock} here\`} />}
              </button>
              <div {...stylex.props(styles.pair)}>
                <Button label="Skip" variant="secondary" style={{height: 54, fontSize: 17}} onClick={() => skip(next)} />
                {next.stock === 0 ? (
                  <Button label="Find a swap" variant="primary" icon={<Icon icon={RepeatIcon} size="md" color="inherit" />} style={{height: 54, fontSize: 17}} onClick={() => setSwapping(true)} />
                ) : (
                  <Button label="Got it" variant="primary" icon={<Icon icon={CheckIcon} size="md" color="inherit" />} style={{height: 54, fontSize: 17}} onClick={() => toggle(next)} />
                )}
              </div>
            </>
          )}
        </footer>

        <BottomSheet label={shown.name} isOpen={open !== null} onOpenChange={isOpen => setOpen(isOpen ? lastOpen : null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <div>
              <div {...stylex.props(styles.sheetHead)}>
                <Heading level={2}>{shown.name}</Heading>
                <span {...stylex.props(styles.price)}>{money(shown.cents)}</span>
              </div>
              <p {...stylex.props(styles.sub)}>
                {shown.zone}, shelf {shown.shelf} from the floor, beside the {shown.beside}
              </p>
            </div>
            <Shelf item={shown} />
            <div {...stylex.props(styles.facts)}>
              <span {...stylex.props(styles.title)}>{shown.stock === 0 ? 'More arrive Thursday' : \`\${shown.stock} on the shelf\`}</span>
              {shown.stock < 5 ? <Stock stock={shown.stock} /> : <Badge variant="success" label="In stock" />}
            </div>
            <Button
              label={isShownPicked ? 'Put it back' : shown.stock === 0 ? 'Find a swap' : 'Got it'}
              variant={isShownPicked ? 'secondary' : 'primary'}
              width="100%"
              style={{height: 54, fontSize: 17}}
              onClick={() => {
                setOpen(null);
                if (!isShownPicked && shown.stock === 0) setSwapping(true);
                else toggle(shown);
              }}
            />
          </div>
        </BottomSheet>

        <BottomSheet label="Swaps" isOpen={isSwapping} onOpenChange={setSwapping} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>Instead of {outItem.name.toLowerCase()}</Heading>
          </div>
          {(outItem.swaps ?? []).map(s => (
            <button key={s.name} type="button" {...stylex.props(styles.press, styles.swap)} onClick={() => swap(outItem, s)}>
              <Picture id={outItem.id} size={48} />
              <span {...stylex.props(styles.grow)}>
                <p {...stylex.props(styles.title)}>{s.name}</p>
                <p {...stylex.props(styles.sub)}>
                  Same shelf, {s.stock} here, {money(Math.abs(s.cents - 279))} {s.cents > 279 ? 'more' : 'less'}
                </p>
              </span>
              <span {...stylex.props(styles.price)}>{money(s.cents)}</span>
            </button>
          ))}
          <Button label="Skip it this time" variant="secondary" width="100%" style={{height: 52, fontSize: 17, marginTop: 12}} onClick={() => skip(outItem)} />
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};