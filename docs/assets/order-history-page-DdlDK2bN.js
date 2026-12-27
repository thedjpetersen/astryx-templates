var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Two years of orders at Rule & Ink, an art supply shop.
 *
 * Frame: Layout height="fill". 60px header | list of orders | 416px receipt.
 * The receipt is the detail view: it looks like the slip that came in the box
 * and does the work of one (buy again, return, save).
 *
 * The chart above the list is a filter as much as a picture. Each bar is a
 * month; pick one and the list, the counts and the total follow. Money sent
 * back is hatched, so the bars agree with what the card was charged.
 *
 * Interaction contract:
 *   month bar        narrows to that month; again to clear
 *   status, search   combine with the month; counts ignore the status
 *   order            opens its receipt; arrow keys move through the list
 *   Buy again        adds what is still sold, and says what is not
 *   Return           pick lines, see the refund, send; the order, the chart
 *                    and the totals change with it
 *
 * Responsive contract:
 *   >=1100px  list | docked receipt
 *   <1100px   receipt opens in a drawer
 *   <640px    rows stack: pictures, then names and total; the chart keeps all
 *             nineteen months; Buy again lives in the receipt
 *
 * Fixture policy: today is July 9, 2026. No clock, no network.
 */

import {useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {DownloadIcon, RotateCcwIcon, SearchIcon, ShoppingBasketIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= SUPPLIES (60 x 60) =============

type SupplyId = 'sketchbook' | 'ink' | 'brush' | 'pencils' | 'paints' | 'tape' | 'knife' | 'marker' | 'ruler' | 'pen' | 'roll' | 'eraser';

function SupplyArt({id}: {id: SupplyId}): ReactNode {
  switch (id) {
    case 'sketchbook':
      return (
        <g transform="rotate(-6 30 30)">
          <rect x="15" y="11" width="32" height="40" rx="2.5" fill="#3E434C" />
          <rect x="17" y="10" width="32" height="40" rx="2.5" fill="#F3EEE3" />
          <rect x="13" y="9" width="32" height="40" rx="2.5" fill="#2F6F73" />
          <path d="M39 9 V49" stroke="#1C4A4D" strokeWidth="2.4" />
          <rect x="18" y="18" width="16" height="9" rx="1.5" fill="#F3EEE3" />
        </g>
      );
    case 'ink':
      return (
        <g>
          <rect x="22" y="9" width="16" height="11" rx="2" fill="#3E434C" />
          <path d="M24 20 H36 V24 L45 31 V49 Q45 52 42 52 H18 Q15 52 15 49 V31 L24 24z" fill="#BFD3E4" />
          <path d="M15 35 H45 V49 Q45 52 42 52 H18 Q15 52 15 49z" fill="#27408F" />
          <rect x="20" y="36" width="20" height="11" rx="1.5" fill="#F8F3E8" />
          <path d="M24 41.500 h12" stroke="#27408F" strokeWidth="2" />
        </g>
      );
    case 'brush':
      return (
        <g transform="rotate(38 30 30)">
          <path d="M28 26 H32 L31.500 56 Q30 58 28.500 56z" fill="#B5432F" />
          <rect x="26.500" y="17" width="7" height="10" rx="1" fill="#C9CDD2" />
          <path d="M26.500 20 h7 M26.500 23 h7" stroke="#8E959C" strokeWidth="1" />
          <path d="M26.500 17 C25 10 28 6 30 2 C32 6 35 10 33.500 17z" fill="#6B4A33" />
          <path d="M28 8 L30 2 L32 8 Q30 10 28 8" fill="#27408F" />
        </g>
      );
    case 'pencils':
      return (
        <g>
          {(
            [
              ['#D6483A', 14, 4],
              ['#E8A93A', 22, 0],
              ['#3E8E63', 30, 3],
              ['#3566B8', 38, 1],
            ] as const
          ).map(([color, x, dy]) => (
            <g key={color} transform={\`translate(\${x} \${dy})\`}>
              <path d="M0 17 L4 7 L8 17z" fill="#EBCFA2" />
              <path d="M2.700 10.500 L4 7 L5.300 10.500z" fill={color} />
              <path d="M0 17 H8 V51 H0z" fill={color} />
              <path d="M5.500 17 H8 V51 H5.500z" fill="#000000" opacity="0.18" />
            </g>
          ))}
        </g>
      );
    case 'paints':
      return (
        <g>
          <rect x="7" y="17" width="46" height="30" rx="4" fill="#3E434C" />
          <rect x="10" y="20" width="40" height="24" rx="2" fill="#F3EEE3" />
          {['#D6483A', '#E8A93A', '#F2DD6B', '#3E8E63', '#3566B8', '#6A4C9C', '#8A5A3A', '#3E434C'].map((color, i) => (
            <rect key={color} x={12 + (i % 4) * 9.400} y={22 + Math.floor(i / 4) * 10.500} width="7.800" height="9" rx="1.200" fill={color} />
          ))}
        </g>
      );
    case 'tape':
      return (
        <g>
          <circle cx="29" cy="31" r="20" fill="#E8B84A" />
          <circle cx="29" cy="31" r="20" fill="none" stroke="#C6962B" strokeWidth="2" />
          <circle cx="29" cy="31" r="11" fill="#C6962B" />
          <circle cx="29" cy="31" r="9" fill="var(--well)" />
          <path d="M29 51 H54 V45 H44z" fill="#F2CD72" />
        </g>
      );
    case 'knife':
      return (
        <g transform="rotate(-40 30 30)">
          <path d="M42 26 H56 L50 34 H42z" fill="#D5DADF" />
          <rect x="4" y="24" width="40" height="12" rx="3" fill="#E8A93A" />
          <rect x="30" y="24" width="14" height="12" rx="2" fill="#3E434C" />
          <rect x="14" y="27" width="12" height="5" rx="2.500" fill="#3E434C" />
        </g>
      );
    case 'marker':
      return (
        <g transform="rotate(32 30 30)">
          <rect x="24" y="12" width="12" height="38" rx="2" fill="#F3EEE3" />
          <rect x="24" y="30" width="12" height="22" rx="2" fill="#D05B8E" />
          <path d="M26 12 H34 L32.500 5 L29 3 L27.500 6z" fill="#D05B8E" />
          <rect x="24" y="24" width="12" height="3" fill="#3E434C" />
        </g>
      );
    case 'ruler':
      return (
        <g transform="rotate(-32 30 30)">
          <rect x="3" y="22" width="54" height="15" rx="2" fill="#C9CDD2" />
          <path d={Array.from({length: 13}, (_, i) => \`M\${7 + i * 4} 22 v\${i % 4 ? 4 : 8}\`).join(' ')} stroke="#4C535A" strokeWidth="1.200" />
          <circle cx="51" cy="32" r="1.800" fill="var(--well)" />
        </g>
      );
    case 'pen':
      return (
        <g transform="rotate(45 30 30)">
          <rect x="25" y="18" width="10" height="34" rx="4" fill="#2E7060" />
          <rect x="25" y="24" width="10" height="3" fill="#D2A749" />
          <path d="M26 18 H34 L30 3z" fill="#D2A749" />
          <path d="M30 15 V6" stroke="#6E521A" strokeWidth="1.200" />
          <circle cx="30" cy="14" r="1.400" fill="#6E521A" />
        </g>
      );
    case 'roll':
      return (
        <g>
          <path d="M14 14 H40 V50 H14z" fill="#E3CFA8" />
          <path d="M14 14 q6 6 13 6 t13 -6 V50 q-6 -5 -13 -5 t-13 5z" fill="#D2BA8C" opacity="0.5" />
          <rect x="38" y="9" width="10" height="46" rx="5" fill="#C2A671" />
          <ellipse cx="43" cy="11" rx="5" ry="2.600" fill="#8D7444" />
        </g>
      );
    case 'eraser':
      return (
        <g transform="rotate(-18 30 30)">
          <rect x="12" y="20" width="36" height="20" rx="4" fill="#F7F4EE" />
          <path d="M24 20 H44 Q48 20 48 24 V36 Q48 40 44 40 H24z" fill="#3566B8" />
          <path d="M31 20 V40" stroke="#F7F4EE" strokeWidth="3" />
          <path d="M12 34 V36 Q12 40 16 40 H24 V34z" fill="#D9D3C6" />
        </g>
      );
  }
}

// ============= ORDERS (money in cents) =============

interface Supply {
  name: string;
  detail: string;
  price: number;
  /** Why it can no longer be bought. */
  gone?: string;
}

const SUPPLIES: Record<SupplyId, Supply> = {
  sketchbook: {name: 'Sewn sketchbook', detail: 'A5, 160 pages', price: 2400},
  ink: {name: 'Ultramarine ink', detail: '50 ml', price: 1650},
  brush: {name: 'Sable brush, no. 8', detail: 'Round', price: 3850},
  pencils: {name: 'Color pencils', detail: 'Set of 24', price: 4200},
  paints: {name: 'Travel watercolors', detail: 'Eight half pans', price: 5600},
  tape: {name: 'Washi tape', detail: '15 mm, ochre', price: 480},
  knife: {name: 'Craft knife', detail: 'Five spare blades', price: 1290},
  marker: {name: 'Paint marker', detail: 'Rose, 4 mm', price: 720, gone: 'sold out until August'},
  ruler: {name: 'Steel ruler', detail: '30 cm, cork back', price: 1100},
  pen: {name: 'Fountain pen', detail: 'Pine green, medium', price: 9800},
  roll: {name: 'Kraft paper roll', detail: '10 m', price: 1850},
  eraser: {name: 'Plastic eraser', detail: 'Pair', price: 390, gone: 'no longer made'},
};

type Status = 'moving' | 'delivered' | 'returned' | 'cancelled';

interface Line {
  id: SupplyId;
  qty: number;
}

interface Order {
  id: string;
  /** Months after January 2025, then the day. */
  month: number;
  day: number;
  lines: Line[];
  delivery: number;
  status: Status;
  note: string;
  card: string;
  back: SupplyId[];
}

const VISA = 'Visa ending 4417';
const AMEX = 'Amex ending 1009';

const ORDERS: Order[] = [
  {id: 'RI-3092', month: 18, day: 6, lines: [{id: 'paints', qty: 1}, {id: 'brush', qty: 1}, {id: 'sketchbook', qty: 2}], delivery: 0, status: 'moving', note: 'Arrives Friday, July 10', card: VISA, back: []},
  {id: 'RI-3027', month: 17, day: 19, lines: [{id: 'marker', qty: 3}, {id: 'tape', qty: 2}], delivery: 490, status: 'delivered', note: 'Delivered June 22', card: VISA, back: []},
  {id: 'RI-2961', month: 16, day: 3, lines: [{id: 'pen', qty: 1}, {id: 'ink', qty: 2}], delivery: 0, status: 'delivered', note: 'Delivered May 6', card: AMEX, back: []},
  {id: 'RI-2840', month: 14, day: 21, lines: [{id: 'pencils', qty: 1}, {id: 'eraser', qty: 1}, {id: 'sketchbook', qty: 1}], delivery: 0, status: 'returned', note: 'Pencils returned April 2', card: VISA, back: ['pencils']},
  {id: 'RI-2788', month: 13, day: 8, lines: [{id: 'roll', qty: 2}, {id: 'knife', qty: 1}, {id: 'ruler', qty: 1}], delivery: 490, status: 'delivered', note: 'Delivered February 11', card: VISA, back: []},
  {id: 'RI-2655', month: 11, day: 14, lines: [{id: 'pen', qty: 1}, {id: 'paints', qty: 1}, {id: 'sketchbook', qty: 3}, {id: 'roll', qty: 1}, {id: 'tape', qty: 4}], delivery: 0, status: 'delivered', note: 'Delivered December 18', card: AMEX, back: []},
  {id: 'RI-2583', month: 10, day: 27, lines: [{id: 'brush', qty: 2}], delivery: 0, status: 'cancelled', note: 'Cancelled before it shipped', card: VISA, back: []},
  {id: 'RI-2419', month: 8, day: 11, lines: [{id: 'ink', qty: 1}, {id: 'sketchbook', qty: 1}], delivery: 490, status: 'delivered', note: 'Delivered September 15', card: VISA, back: []},
  {id: 'RI-2304', month: 6, day: 2, lines: [{id: 'pencils', qty: 1}, {id: 'ruler', qty: 1}, {id: 'eraser', qty: 2}], delivery: 0, status: 'delivered', note: 'Delivered July 5', card: VISA, back: []},
  {id: 'RI-2177', month: 3, day: 24, lines: [{id: 'brush', qty: 1}, {id: 'ink', qty: 1}, {id: 'tape', qty: 1}], delivery: 0, status: 'delivered', note: 'Delivered April 28', card: AMEX, back: []},
  {id: 'RI-2051', month: 1, day: 13, lines: [{id: 'knife', qty: 1}, {id: 'roll', qty: 1}], delivery: 490, status: 'delivered', note: 'Delivered February 17', card: VISA, back: []},
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_COUNT = 19;
const TAX = 0.0725;

const monthName = (m: number) => \`\${MONTHS[m % 12]} \${2025 + Math.floor(m / 12)}\`;
const dayName = (o: Order) => \`\${MONTHS[o.month % 12].slice(0, 3)} \${o.day}\`;
const money = (cents: number) => (cents / 100).toLocaleString('en-US', {style: 'currency', currency: 'USD'});
const whole = (cents: number) => \`$\${Math.round(cents / 100).toLocaleString('en-US')}\`;

const goodsOf = (o: Order) => o.lines.reduce((sum, l) => sum + SUPPLIES[l.id].price * l.qty, 0);
const totalOf = (o: Order) => (o.status === 'cancelled' ? 0 : goodsOf(o) + o.delivery + Math.round(goodsOf(o) * TAX));
/** Goods and their tax; delivery is not refunded. */
function refundOf(o: Order, ids: SupplyId[]) {
  const goods = o.lines.filter(l => ids.includes(l.id)).reduce((sum, l) => sum + SUPPLIES[l.id].price * l.qty, 0);
  return goods + Math.round(goods * TAX);
}
const paidOf = (o: Order) => totalOf(o) - refundOf(o, o.back);
const titleOf = (o: Order) => {
  const names = o.lines.map(l => SUPPLIES[l.id].name);
  return names.length > 2 ? \`\${names[0]}, \${names[1].toLowerCase()} and \${names.length - 2} more\` : names.map((n, i) => (i ? n[0].toLowerCase() + n.slice(1) : n)).join(' and ');
};

const STATUS: Record<Status, {name: string; color: string}> = {
  moving: {name: 'On the way', color: 'var(--rule)'},
  delivered: {name: 'Delivered', color: 'var(--color-success)'},
  returned: {name: 'Returned', color: 'var(--color-warning)'},
  cancelled: {name: 'Cancelled', color: 'var(--color-text-disabled)'},
};

const REASONS = [
  {value: 'color', label: 'Not the color I expected'},
  {value: 'broken', label: 'Arrived damaged'},
  {value: 'extra', label: 'I bought too much'},
];

// ============= STYLES =============

const VARS = {
  '--rule': 'light-dark(#5A3DB3, #BCA8FF)',
  '--rule-on': 'light-dark(#FFFFFF, #1D1240)',
  '--rule-soft': 'light-dark(rgba(90, 61, 179, 0.09), rgba(188, 168, 255, 0.15))',
  '--bar': 'light-dark(#CFC6EA, #4B4270)',
  '--well': 'light-dark(#F0EEF5, #2D2B34)',
  '--desk': 'light-dark(#ECEAF2, #121114)',
  '--paper': 'light-dark(#FFFEFB, #29272F)',
  '--page': 'light-dark(#FFFFFF, #19181C)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},
  between: {display: 'flex', justifyContent: 'space-between', gap: 12},

  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: 60},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.125rem', fontWeight: 600, letterSpacing: '-0.01em'},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--rule)', color: 'var(--rule-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  page: {maxWidth: 940, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 28, [PHONE]: 20}, paddingBottom: 72},
  top: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap'},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.75rem', lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.02em'},
  spent: {textAlign: 'end'},
  spentBig: {fontSize: '1.375rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.015em', fontVariantNumeric: 'tabular-nums'},

  chart: {display: 'grid', gridTemplateColumns: \`repeat(\${MONTH_COUNT}, minmax(0, 1fr))\`, columnGap: {default: 6, [PHONE]: 3}, height: 132, marginTop: 20},
  month: {position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: 108, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', cursor: {default: 'pointer', ':disabled': 'default'}, borderRadius: 8, outline: RING, outlineOffset: 2},
  bar: (height: string) => ({height, display: 'block'}),
  barBase: {width: '100%', minHeight: 4, borderRadius: 6, backgroundColor: {default: 'var(--bar)', [HOVER]: {default: 'var(--bar)', ':hover': 'var(--rule)'}}, transitionProperty: 'height, background-color', transitionDuration: {default: '220ms', [CALM]: '0ms'}},
  barOn: {backgroundColor: 'var(--rule)'},
  barNone: {minHeight: 4, backgroundColor: 'var(--color-border)'},
  hatch: {width: '100%', display: 'block', marginBottom: 3, borderRadius: 6, backgroundImage: 'repeating-linear-gradient(135deg, var(--bar) 0 3px, transparent 3px 6px)', boxShadow: 'inset 0 0 0 1px var(--bar)'},
  tick: {position: 'absolute', top: 'calc(100% + 6px)', insetInlineStart: 0, insetInlineEnd: 0, textAlign: 'center', fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  tickYear: {fontWeight: 600, color: 'var(--color-text-primary)'},

  tools: {display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 22, marginBottom: 6},
  find: {flexGrow: 1, minWidth: {default: 200, [PHONE]: '100%'}},

  year: {margin: 0, paddingTop: 22, paddingBottom: 6, fontFamily: 'var(--font-family-heading)', fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},
  row: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '148px minmax(0, 1fr) 92px 112px', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 18, rowGap: 10, alignItems: 'center', paddingInline: 14, paddingBlock: 12, marginInline: -14, borderRadius: 18, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  rowOn: {backgroundColor: 'var(--rule-soft)'},
  rowHit: {position: 'absolute', inset: 0, padding: 0, borderWidth: 0, borderRadius: 18, backgroundColor: 'transparent', cursor: 'pointer', outline: RING, outlineOffset: -2},
  pics: {display: 'flex', gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  pic: {width: 52, height: 52, borderRadius: 14, backgroundColor: 'var(--well)', boxShadow: '0 0 0 3px var(--page)', flexShrink: 0},
  picNext: {marginInlineStart: -4},
  picGray: {filter: 'grayscale(1)', opacity: 0.55},
  rowTitle: {fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},
  status: {display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap'},
  dot: (color: string) => ({width: 8, height: 8, borderRadius: 4, backgroundColor: color, flexShrink: 0}),
  total: {textAlign: 'end', fontSize: '0.9375rem', fontVariantNumeric: 'tabular-nums'},
  struck: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  again: {position: 'relative', zIndex: 1, justifySelf: 'end', display: {default: 'block', [PHONE]: 'none'}},

  desk: {minHeight: '100%', padding: {default: 28, [PHONE]: 16}, paddingBottom: 40, backgroundColor: 'var(--desk)', display: 'flex', flexDirection: 'column', gap: 18},
  slip: {filter: 'drop-shadow(0 6px 14px rgba(20, 14, 40, 0.13))'},
  paper: {position: 'relative', padding: 24, paddingBottom: 18, backgroundColor: 'var(--paper)', borderStartStartRadius: 14, borderStartEndRadius: 14},
  slipClose: {position: 'absolute', top: 14, insetInlineEnd: 14},
  tear: {display: 'block', width: '100%', height: 10, marginTop: -0.5},
  slipHead: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, textAlign: 'center', paddingBottom: 18},
  dash: {borderTopWidth: 1.5, borderTopStyle: 'dashed', borderTopColor: 'var(--color-border-emphasized)', paddingTop: 14, marginTop: 14},
  slipLine: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlock: 6},
  slipPic: {width: 44, height: 44, borderRadius: 12, backgroundColor: 'var(--well)'},
  sums: {display: 'flex', flexDirection: 'column', gap: 6, fontVariantNumeric: 'tabular-nums'},
  grand: {fontSize: '1.125rem', lineHeight: '26px', fontWeight: 600, paddingTop: 6},
  back: {color: 'var(--color-text-success)'},
  bars: {display: 'block', width: '100%', height: 46, marginTop: 4},
  actions: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8},
  wide: {gridColumn: '1 / -1'},
  returning: {display: 'flex', flexDirection: 'column', gap: 14, padding: 18, borderRadius: 18, backgroundColor: 'var(--paper)'},

  basket: {width: 'min(320px, calc(100vw - 32px))', padding: 16},
  basketRow: {display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlock: 6},
  basketFoot: {display: 'flex', justifyContent: 'space-between', paddingBlock: 12, marginTop: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontWeight: 600},
});

// ============= PIECES =============

function ShopMark() {
  return (
    <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="30" height="30" rx="9" fill="var(--rule)" />
      <path d="M8 22 V8 M8 11 h4 M8 15 h6 M8 19 h4" stroke="var(--rule-on)" strokeWidth="2" strokeLinecap="round" />
      <path d="M20.500 7 C24 12.500 25 15 25 17.500 a4.500 4.500 0 0 1 -9 0 C16 15 17 12.500 20.500 7z" fill="var(--rule-on)" />
    </svg>
  );
}

function Pic({id, xstyle}: {id: SupplyId; xstyle: stylex.StyleXStyles}) {
  return (
    <svg viewBox="-3 -3 66 66" aria-hidden="true" {...stylex.props(xstyle)}>
      <SupplyArt id={id} />
    </svg>
  );
}

/** Bars whose widths come from the order number, so each slip has its own. */
function Barcode({text}: {text: string}) {
  const widths = [...\`\${text}\${text}\${text}\`].flatMap(c => {
    const code = c.charCodeAt(0);
    return [1 + (code % 3), 1 + ((code >> 2) % 3), 1 + ((code >> 4) % 2), 1 + ((code >> 1) % 3)];
  });
  const sum = widths.reduce((a, b) => a + b, 0);
  let x = 0;
  return (
    <svg viewBox={\`0 0 \${sum} 20\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.bars)}>
      {widths.map((w, i) => {
        const at = x;
        x += w;
        return i % 2 ? null : <rect key={i} x={at} width={w} height="20" fill="var(--color-text-primary)" />;
      })}
    </svg>
  );
}

const TEETH = Array.from({length: 24}, (_, i) => \`L\${i * 10 + 5} 10 L\${i * 10 + 10} 0\`).join(' ');

interface ReceiptProps {
  order: Order;
  onClose?: () => void;
  onBuy: (lines: Line[]) => void;
  onReturn: (ids: SupplyId[]) => void;
  onSave: () => void;
}

function Receipt({order, onClose, onBuy, onReturn, onSave}: ReceiptProps) {
  const [isReturning, setIsReturning] = useState(false);
  const [picked, setPicked] = useState<SupplyId[]>([]);
  const [reason, setReason] = useState('extra');
  const isCancelled = order.status === 'cancelled';
  const canReturn = order.status === 'delivered' && order.month >= 16;
  const refund = refundOf(order, picked);
  const status = STATUS[order.status];
  return (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.slip)}>
        <div {...stylex.props(s.paper)}>
          {onClose && (
            <div {...stylex.props(s.slipClose)}>
              <IconButton label="Close receipt" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
            </div>
          )}
          <div {...stylex.props(s.slipHead)}>
            <ShopMark />
            <div {...stylex.props(s.strong)} style={{marginTop: 6}}>
              Rule &amp; Ink
            </div>
            <div {...stylex.props(s.quiet, s.num)}>
              {order.id}, {MONTHS[order.month % 12]} {order.day}, {2025 + Math.floor(order.month / 12)}
            </div>
            <div {...stylex.props(s.status)} style={{marginTop: 6}}>
              <span {...stylex.props(s.dot(status.color))} />
              {order.note}
            </div>
          </div>
          <div {...stylex.props(s.dash)} style={{marginTop: 0}}>
            {order.lines.map(l => {
              const item = SUPPLIES[l.id];
              const isBack = order.back.includes(l.id);
              return (
                <div key={l.id} {...stylex.props(s.slipLine)}>
                  <Pic id={l.id} xstyle={s.slipPic} />
                  <div>
                    <div>{item.name}</div>
                    <div {...stylex.props(s.quiet, s.num)}>{isBack ? 'Sent back' : l.qty > 1 ? \`\${l.qty} at \${money(item.price)}\` : item.detail}</div>
                  </div>
                  <span {...stylex.props(s.num, (isBack || isCancelled) && s.struck)}>{money(item.price * l.qty)}</span>
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.dash, s.sums)}>
            <div {...stylex.props(s.between)}>
              <span {...stylex.props(s.quiet)}>Goods</span>
              <span>{money(goodsOf(order))}</span>
            </div>
            <div {...stylex.props(s.between)}>
              <span {...stylex.props(s.quiet)}>Delivery</span>
              <span>{order.delivery ? money(order.delivery) : 'Free'}</span>
            </div>
            <div {...stylex.props(s.between)}>
              <span {...stylex.props(s.quiet)}>Tax, 7.25%</span>
              <span>{money(Math.round(goodsOf(order) * TAX))}</span>
            </div>
            {order.back.length > 0 && (
              <div {...stylex.props(s.between, s.back)}>
                <span>Refunded</span>
                <span>−{money(refundOf(order, order.back))}</span>
              </div>
            )}
            <div {...stylex.props(s.between, s.grand)}>
              <span>{isCancelled ? 'Not charged' : 'Paid'}</span>
              <span>{money(paidOf(order))}</span>
            </div>
            <div {...stylex.props(s.quiet)}>{order.card}</div>
          </div>
          <div {...stylex.props(s.dash)}>
            <Barcode text={order.id} />
          </div>
        </div>
        <svg viewBox="0 0 240 10" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.tear)}>
          <path d={\`M0 0 \${TEETH} V0 H0z\`} fill="var(--paper)" />
        </svg>
      </div>

      {isReturning ? (
        <div {...stylex.props(s.returning)}>
          <span {...stylex.props(s.strong)}>What is going back?</span>
          {order.lines.map(l => (
            <CheckboxInput key={l.id} label={l.qty > 1 ? \`\${SUPPLIES[l.id].name}, all \${l.qty}\` : SUPPLIES[l.id].name} value={picked.includes(l.id)} onChange={isOn => setPicked(prev => (isOn ? [...prev, l.id] : prev.filter(x => x !== l.id)))} />
          ))}
          <Selector label="Why?" options={REASONS} value={reason} onChange={setReason} />
          <div {...stylex.props(s.between)}>
            <span>Back on {order.card.split(' ')[0]}</span>
            <span {...stylex.props(s.strong, s.num)}>{money(refund)}</span>
          </div>
          <div {...stylex.props(s.actions)}>
            <Button label="Keep it all" variant="secondary" onClick={() => setIsReturning(false)} />
            <Button label="Send it back" variant="primary" isDisabled={picked.length === 0} onClick={() => onReturn(picked)} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.actions)}>
          <div {...stylex.props(s.wide)}>
            <Button label="Buy it all again" variant="primary" size="lg" width="100%" icon={<Icon icon={RotateCcwIcon} size="sm" color="inherit" />} onClick={() => onBuy(order.lines)} />
          </div>
          <Button label="Save receipt" variant="secondary" width="100%" icon={<Icon icon={DownloadIcon} size="sm" />} onClick={onSave} />
          <Button label="Return" variant="secondary" width="100%" isDisabled={!canReturn} tooltip={canReturn ? undefined : order.status === 'delivered' ? 'Returns close after 90 days' : 'Nothing to return yet'} icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => setIsReturning(true)} />
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

type Filter = 'all' | Status;

function History() {
  const isDocked = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const listId = useId();
  const toast = useToast();

  const [orders, setOrders] = useState(ORDERS);
  const [month, setMonth] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(ORDERS[0].id);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [basket, setBasket] = useState<Line[]>([]);
  const [isBasketOpen, setIsBasketOpen] = useState(false);

  const words = query.trim().toLowerCase();
  const found = orders.filter(o => (month === null || o.month === month) && (words === '' || \`\${o.id} \${o.lines.map(l => SUPPLIES[l.id].name).join(' ')}\`.toLowerCase().includes(words)));
  const listed = found.filter(o => filter === 'all' || o.status === filter);
  const open = orders.find(o => o.id === openId) ?? orders[0];
  const paid = listed.reduce((sum, o) => sum + paidOf(o), 0);
  const isFiltered = month !== null || filter !== 'all' || words !== '';
  const basketCount = basket.reduce((sum, l) => sum + l.qty, 0);
  const basketTotal = basket.reduce((sum, l) => sum + l.qty * SUPPLIES[l.id].price, 0);

  const months = Array.from({length: MONTH_COUNT}, (_, m) => {
    const inMonth = orders.filter(o => o.month === m);
    return {m, paid: inMonth.reduce((sum, o) => sum + paidOf(o), 0), back: inMonth.reduce((sum, o) => sum + refundOf(o, o.back), 0), count: inMonth.length};
  });
  const top = Math.max(...months.map(x => x.paid + x.back));

  const countOf = (status: Status) => found.filter(o => o.status === status).length;
  const tabs: {value: Filter; label: string}[] = [
    {value: 'all', label: isPhone ? 'All' : \`All \${found.length}\`},
    {value: 'moving', label: isPhone ? 'Coming' : \`On the way \${countOf('moving')}\`},
    {value: 'delivered', label: isPhone ? 'Here' : \`Delivered \${countOf('delivered')}\`},
    {value: 'returned', label: isPhone ? 'Returned' : \`Returned \${countOf('returned')}\`},
  ];

  function clear() {
    setMonth(null);
    setFilter('all');
    setQuery('');
  }

  function openOrder(id: string) {
    setOpenId(id);
    if (!isDocked) setIsDrawerOpen(true);
  }

  function onListKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const at = listed.findIndex(o => o.id === openId);
    const next = listed[at + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    if (isDocked) setOpenId(next.id);
    document.getElementById(\`\${listId}-\${next.id}\`)?.focus();
  }

  function buy(lines: Line[]) {
    const sold = lines.filter(l => !SUPPLIES[l.id].gone);
    const gone = lines.filter(l => SUPPLIES[l.id].gone);
    setBasket(prev => {
      const next = prev.map(l => ({...l}));
      for (const l of sold) {
        const hit = next.find(x => x.id === l.id);
        if (hit) hit.qty += l.qty;
        else next.push({...l});
      }
      return next;
    });
    const missing = gone.map(l => \`\${SUPPLIES[l.id].name.toLowerCase()} is \${SUPPLIES[l.id].gone}\`).join(', and the ');
    const added = sold.reduce((sum, l) => sum + l.qty, 0);
    toast({body: gone.length === 0 ? \`\${added} \${added === 1 ? 'thing' : 'things'} added to your basket\` : \`\${added} added. The \${missing}.\`, uniqueID: 'basket', collisionBehavior: 'overwrite'});
  }

  function sendBack(ids: SupplyId[]) {
    const names = ids.map(id => SUPPLIES[id].name.toLowerCase()).join(' and ');
    setOrders(prev => prev.map(o => (o.id === open.id ? {...o, back: ids, status: 'returned', note: \`\${names[0].toUpperCase()}\${names.slice(1)} going back\`} : o)));
    toast({body: \`\${money(refundOf(open, ids))} goes back on your card once it reaches us\`});
  }

  /** A plain text copy, made in the page. */
  function save() {
    const rows = open.lines.map(l => \`\${l.qty} x \${SUPPLIES[l.id].name}  \${money(SUPPLIES[l.id].price * l.qty)}\`);
    const text = ['Rule & Ink', \`\${open.id}, \${monthName(open.month)}\`, '', ...rows, '', \`Paid \${money(paidOf(open))}, \${open.card}\`].join('\\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], {type: 'text/plain'}));
    link.download = \`\${open.id}.txt\`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast({body: \`\${open.id}.txt is in your downloads\`});
  }

  const receipt = (
    <Receipt
      key={\`\${open.id}\${open.status}\`}
      order={open}
      onClose={isDocked ? undefined : () => setIsDrawerOpen(false)}
      onBuy={buy}
      onReturn={sendBack}
      onSave={save}
    />
  );

  const basketPanel = (
    <div {...stylex.props(s.basket)} style={VARS}>
      {basket.length === 0 ? (
        <EmptyState isCompact icon={<Icon icon={ShoppingBasketIcon} size="lg" />} title="Your basket is empty" description="Buy again adds a whole order at once." />
      ) : (
        <>
          {basket.map(l => (
            <div key={l.id} {...stylex.props(s.basketRow)}>
              <Pic id={l.id} xstyle={s.slipPic} />
              <div>
                <div>{SUPPLIES[l.id].name}</div>
                <div {...stylex.props(s.quiet, s.num)}>
                  {l.qty} at {money(SUPPLIES[l.id].price)}
                </div>
              </div>
              <IconButton label={\`Remove \${SUPPLIES[l.id].name}\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setBasket(prev => prev.filter(x => x.id !== l.id))} />
            </div>
          ))}
          <div {...stylex.props(s.basketFoot)}>
            <span>Total</span>
            <span {...stylex.props(s.num)}>{money(basketTotal)}</span>
          </div>
          <Button label="Go to checkout" variant="primary" width="100%" onClick={() => toast({body: 'Checkout would open here'})} />
        </>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 24, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <ShopMark />
                Rule &amp; Ink
              </div>
              <Popover label="Basket" isOpen={isBasketOpen} onOpenChange={setIsBasketOpen} padding={0} placement="below" alignment="end" content={basketPanel}>
                <Button label={\`Basket, \${basketCount}\`} variant="ghost" size="lg" icon={<Icon icon={ShoppingBasketIcon} size="sm" />} endContent={<span {...stylex.props(s.count)}>{basketCount}</span>}>
                  Basket
                </Button>
              </Popover>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <h1 {...stylex.props(s.h1)}>Your orders</h1>
                <div {...stylex.props(s.spent)} role="status">
                  <div {...stylex.props(s.spentBig)}>{money(paid)}</div>
                  <div {...stylex.props(s.quiet, s.num)}>
                    {listed.length} {listed.length === 1 ? 'order' : 'orders'}
                    {month === null ? ' since January 2025' : \` in \${monthName(month)}\`}
                  </div>
                </div>
              </div>

              <div {...stylex.props(s.chart)} role="group" aria-label="Spending by month">
                {months.map(x => {
                  const isOn = month === null ? false : month === x.m;
                  const isDim = month !== null && !isOn;
                  const isYear = x.m % 12 === 0;
                  const height = \`\${(x.paid / top) * 100}%\`;
                  const backHeight = \`\${(x.back / top) * 100}%\`;
                  return (
                    <button key={x.m} type="button" disabled={x.count === 0} aria-pressed={isOn} aria-label={\`\${monthName(x.m)}, \${money(x.paid)}\`} title={x.count > 0 ? \`\${monthName(x.m)}, \${whole(x.paid)}\` : undefined} onClick={() => setMonth(isOn ? null : x.m)} {...stylex.props(s.month)} style={{opacity: isDim ? 0.55 : 1}}>
                      {x.back > 0 && <span {...stylex.props(s.hatch, s.bar(backHeight))} />}
                      <span {...stylex.props(s.barBase, s.bar(height), x.count === 0 && s.barNone, isOn && s.barOn)} />
                      <span {...stylex.props(s.tick, isYear && s.tickYear)}>{isYear ? 2025 + x.m / 12 : isPhone ? '' : MONTHS[x.m % 12].slice(0, 3)}</span>
                    </button>
                  );
                })}
              </div>

              <div {...stylex.props(s.tools)}>
                <SegmentedControl label="Status" value={filter} onChange={value => setFilter(value as Filter)} layout={isPhone ? 'fill' : 'hug'} style={{width: isPhone ? '100%' : undefined}}>
                  {tabs.map(x => (
                    <SegmentedControlItem key={x.value} value={x.value} label={x.label} />
                  ))}
                </SegmentedControl>
                <div {...stylex.props(s.find)}>
                  <TextInput label="Search orders" isLabelHidden startIcon={SearchIcon} placeholder="Search ink, brushes, RI-2655" value={query} onChange={setQuery} hasClear />
                </div>
                {isFiltered && <Button label="Clear" variant="ghost" onClick={clear} />}
              </div>

              {listed.length === 0 ? (
                <EmptyState icon={<Icon icon={SearchIcon} size="lg" />} title="No orders match" description="Try another month or a shorter search." actions={<Button label="Show every order" variant="primary" onClick={clear} />} />
              ) : (
                <div onKeyDown={onListKey}>
                  {listed.map((o, i) => {
                    const year = 2025 + Math.floor(o.month / 12);
                    const isFirst = i === 0 || Math.floor(listed[i - 1].month / 12) !== Math.floor(o.month / 12);
                    const isOn = o.id === openId && isDocked;
                    const isCancelled = o.status === 'cancelled';
                    const status = STATUS[o.status];
                    return (
                      <div key={o.id}>
                        {isFirst && <h2 {...stylex.props(s.year)}>{year}</h2>}
                        <article {...stylex.props(s.row, isOn && s.rowOn)}>
                          <button id={\`\${listId}-\${o.id}\`} type="button" aria-label={\`Receipt for \${titleOf(o)}\`} aria-pressed={isOn} onClick={() => openOrder(o.id)} {...stylex.props(s.rowHit)} />
                          <div {...stylex.props(s.pics)}>
                            {o.lines.slice(0, 3).map((l, n) => {
                              const isNext = n > 0;
                              return (
                                <svg key={l.id} viewBox="-3 -3 66 66" aria-hidden="true" {...stylex.props(s.pic, isNext && s.picNext, isCancelled && s.picGray)}>
                                  <SupplyArt id={l.id} />
                                </svg>
                              );
                            })}
                          </div>
                          <div>
                            <div {...stylex.props(s.rowTitle)}>{titleOf(o)}</div>
                            <div {...stylex.props(s.status, s.quiet)}>
                              <span {...stylex.props(s.dot(status.color))} />
                              <span>{o.note}</span>
                            </div>
                          </div>
                          <div {...stylex.props(s.total)}>
                            <div {...stylex.props(s.strong, isCancelled && s.struck)}>{money(isCancelled ? goodsOf(o) : paidOf(o))}</div>
                            <div {...stylex.props(s.quiet)} style={{fontSize: '0.875rem'}}>
                              {dayName(o)}
                            </div>
                          </div>
                          <div {...stylex.props(s.again)}>
                            <Button label="Buy again" variant="secondary" onClick={() => buy(o.lines)} />
                          </div>
                        </article>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel hasDivider width={416} padding={0} role="complementary" label="Receipt">
              {receipt}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} label={\`Receipt \${open.id}\`} width="min(420px, 100vw)" padding={0} experimental={{isFullWidthOnMobile: true}}>
          {receipt}
        </Drawer>
      )}
    </div>
  );
}

export default function OrderHistoryPage() {
  return (
    <ToastViewport position="bottomStart">
      <History />
    </ToastViewport>
  );
}
`;export{e as default};