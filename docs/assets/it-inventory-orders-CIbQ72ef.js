var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hardware Stock & Orders: what is on the shelf, what is on the way, and what will run short.
 *
 * The shelf is drawn box by box. Solid boxes are here, dashed boxes are on the way, and the
 * line marks how many the next month needs. Anything still short offers the exact number to
 * order. Counting a delivery in turns its dashed boxes solid.
 *
 * Frame: LayoutHeader (mark, title, New order) | one scrolling column: shelf, then orders
 * beside the chosen order's route.
 *
 * Responsive contract:
 * - >=1000px: orders and route side by side, route stays in view.
 * - <1000px: the route sits above the orders list.
 * - <=640px: the shelf scrolls sideways inside its panel; order rows keep item, date, and cost.
 *
 * Container policy: one panel for the shelf, one for orders, one for the route.
 * Fixture policy: fixed stock and orders, today is Fri, Jul 3 2026. Boxes and routes are drawn
 * in SVG and CSS. No clocks, randomness, or network assets.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {CheckIcon, MinusIcon, PackageIcon, PlaneIcon, PlusIcon, ShipIcon, TriangleAlertIcon, TruckIcon, XIcon, type LucideIcon} from 'lucide-react';

// ============= FIXTURES =============

type ItemId = 'pro' | 'air' | 'think' | 'phone' | 'monitor' | 'dock';

interface Item {
  id: ItemId;
  name: string;
  plural: string;
  /** How many the next 30 days need. */
  need: number;
  price: number;
  vendor: string;
  code: string;
}

const ITEMS: Item[] = [
  {id: 'dock', name: 'Docking station', plural: 'docks', need: 8, price: 280, vendor: 'CalDigit', code: 'RNO'},
  {id: 'pro', name: 'MacBook Pro 14', plural: 'MacBook Pros', need: 7, price: 2400, vendor: 'Apple', code: 'SZX'},
  {id: 'air', name: 'MacBook Air 13', plural: 'MacBook Airs', need: 3, price: 1300, vendor: 'Apple', code: 'SZX'},
  {id: 'think', name: 'ThinkPad X1', plural: 'ThinkPads', need: 4, price: 1650, vendor: 'Lenovo', code: 'HFE'},
  {id: 'phone', name: 'iPhone 17', plural: 'iPhones', need: 5, price: 800, vendor: 'Apple', code: 'SZX'},
  {id: 'monitor', name: '27-inch monitor', plural: 'monitors', need: 9, price: 490, vendor: 'Dell', code: 'AUS'},
];
const STOCK: Record<ItemId, number> = {pro: 3, air: 8, think: 2, phone: 9, monitor: 4, dock: 2};

type Mode = 'air' | 'sea' | 'road';
interface Stop {
  code: string;
  text: string;
  when: string;
  /** How it travels to the next stop. */
  by?: Mode;
}
interface Order {
  id: string;
  item: ItemId;
  count: number;
  vendor: string;
  cost: number;
  stops: Stop[];
  /** Position on the route. 1.5 is halfway between the second and third stop. */
  at: number;
  arrives: string;
  problem?: string;
  counted?: number;
}

const ORDERS: Order[] = [
  {
    id: '2043',
    item: 'monitor',
    count: 6,
    vendor: 'Dell',
    cost: 2940,
    at: 2,
    arrives: 'Here now',
    stops: [
      {code: 'AUS', text: 'Left Austin', when: 'Jun 29', by: 'road'},
      {code: 'LAX', text: 'Sorted in Los Angeles', when: 'Jul 1', by: 'road'},
      {code: 'SF', text: 'At the front desk', when: 'Today, 8:52 AM'},
    ],
  },
  {
    id: '2044',
    item: 'pro',
    count: 5,
    vendor: 'Apple',
    cost: 12000,
    at: 1.45,
    arrives: 'Jul 8',
    stops: [
      {code: 'SZX', text: 'Left Shenzhen', when: 'Jul 1', by: 'air'},
      {code: 'ANC', text: 'Refueled in Anchorage', when: 'Today, 4:10 AM', by: 'air'},
      {code: 'OAK', text: 'Lands in Oakland', when: 'Tonight', by: 'road'},
      {code: 'SF', text: 'Delivered to the office', when: 'Jul 8'},
    ],
  },
  {
    id: '2042',
    item: 'think',
    count: 4,
    vendor: 'Lenovo',
    cost: 6600,
    at: 2,
    arrives: 'Jul 14',
    problem: 'Customs wants an invoice',
    stops: [
      {code: 'HFE', text: 'Left Hefei', when: 'Jun 18', by: 'road'},
      {code: 'SHA', text: 'Loaded in Shanghai', when: 'Jun 20', by: 'sea'},
      {code: 'LGB', text: 'Held in Long Beach', when: 'Since Jun 30', by: 'road'},
      {code: 'SF', text: 'Delivered to the office', when: 'Jul 14'},
    ],
  },
  {
    id: '2039',
    item: 'phone',
    count: 4,
    vendor: 'Apple',
    cost: 3200,
    at: 2,
    arrives: 'Jun 29',
    counted: 4,
    stops: [
      {code: 'SZX', text: 'Left Shenzhen', when: 'Jun 24', by: 'air'},
      {code: 'OAK', text: 'Landed in Oakland', when: 'Jun 27', by: 'road'},
      {code: 'SF', text: 'Counted in by Tom', when: 'Jun 29'},
    ],
  },
  {
    id: '2037',
    item: 'air',
    count: 6,
    vendor: 'Apple',
    cost: 7800,
    at: 2,
    arrives: 'Jun 22',
    counted: 6,
    stops: [
      {code: 'SZX', text: 'Left Shenzhen', when: 'Jun 16', by: 'air'},
      {code: 'OAK', text: 'Landed in Oakland', when: 'Jun 19', by: 'road'},
      {code: 'SF', text: 'Counted in by Tom', when: 'Jun 22'},
    ],
  },
];

const BUDGET = 90000;
const SPENT_BEFORE = 24600;

const usd = (n: number) => \`$\${n.toLocaleString('en-US')}\`;
const itemOf = (id: ItemId) => ITEMS.find(item => item.id === id) ?? ITEMS[0];
const MODE: Record<Mode, LucideIcon> = {air: PlaneIcon, sea: ShipIcon, road: TruckIcon};

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--io-box': 'light-dark(#D9A766, #B07F45)',
  '--io-box-top': 'light-dark(#E8C08A, #C8985C)',
  '--io-tape': 'light-dark(#B98443, #8C6231)',
  '--io-plank': 'light-dark(#9FB4BE, #46525A)',
} as CSSProperties;

const NARROW = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});
const drop = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-14px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  h2: {fontSize: 15, lineHeight: '20px'},
  panel: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  page: {
    maxWidth: 1160,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '28px 72px', [NARROW]: '16px 72px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },

  // ---- shelf ----
  shelfHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20, rowGap: 8},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  shelf: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [NARROW]: 'repeat(6, 144px)'}, overflowX: {default: 'visible', [NARROW]: 'auto'}, marginInline: {default: 0, [NARROW]: -16}, paddingInline: {default: 0, [NARROW]: 16}, marginBlockStart: 20},
  bin: {display: 'flex', flexDirection: 'column', minWidth: 0},
  stage: {position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', height: 126, paddingInline: 12},
  pile: {display: 'grid', gridTemplateColumns: 'repeat(3, 32px)', gridAutoRows: '25px', gap: 3, transform: 'scaleY(-1)'},
  box: {display: 'block', width: 32, height: 25, transform: 'scaleY(-1)'},
  boxIn: {animationName: {default: drop, [CALM]: 'none'}, animationDuration: '.35s'},
  mini: {width: 18, height: 14, transform: 'none'},
  ghost: {boxSizing: 'border-box', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--io-plank)', borderRadius: 4},
  plank: {height: 8, backgroundColor: 'var(--io-plank)'},
  plankFirst: {borderStartStartRadius: 3, borderEndStartRadius: 3},
  plankLast: {borderStartEndRadius: 3, borderEndEndRadius: 3},
  needLine: {position: 'absolute', insetInlineStart: 'calc(50% - 60px)', insetBlockEnd: 1},
  binText: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, paddingInline: 8, paddingBlockStart: 12, textAlign: 'center'},
  binName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  short: {color: 'var(--color-text-error)', fontWeight: 600},
  binAct: {marginBlockStart: 6, minHeight: 28},

  // ---- orders ----
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 400px', [STACK]: 'minmax(0, 1fr)'}, gap: 20, alignItems: 'start'},
  list: {overflow: 'hidden', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  listHead: {padding: {default: '18px 20px 10px', [NARROW]: '16px 16px 8px'}, margin: 0},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '40px minmax(0, 1fr) 92px 84px', [NARROW]: '40px minmax(0, 1fr) auto'},
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    minHeight: 68,
    paddingInline: {default: 20, [NARROW]: 16},
    paddingBlock: 10,
    border: 'none',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--it-soft)'},
  rowDone: {color: 'var(--color-text-secondary)'},
  badge: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 12, backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  badgeGo: {backgroundColor: 'var(--it-soft)', color: 'var(--it-ink)'},
  badgeOn: {backgroundColor: 'var(--it-brand)', color: 'var(--it-on)'},
  badgeBad: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  rowName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  block: {display: 'block'},
  bad: {color: 'var(--color-text-warning)'},
  end: {textAlign: 'end', fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  cost: {display: {default: 'block', [NARROW]: 'none'}},

  // ---- route ----
  route: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 20, order: {default: 0, [STACK]: -1}},
  map: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', marginBlock: '12px 8px'},
  stops: {margin: 0, padding: 0, listStyle: 'none'},
  stop: {position: 'relative', display: 'grid', gridTemplateColumns: '12px minmax(0, 1fr) auto', columnGap: 12, minHeight: 36, fontSize: 14, lineHeight: '20px'},
  stopDot: {width: 8, height: 8, marginBlockStart: 6, marginInlineStart: 2, borderRadius: 4, backgroundColor: 'var(--color-border-emphasized)'},
  stopDone: {backgroundColor: 'var(--it-brand)'},
  stopLine: {position: 'absolute', insetInlineStart: 5, insetBlockStart: 17, insetBlockEnd: -4, width: 2, backgroundColor: 'var(--color-border)'},
  stopLineDone: {backgroundColor: 'var(--it-brand)'},
  later: {color: 'var(--color-text-secondary)'},
  foot: {marginBlockStart: 12, paddingBlockStart: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  footRow: {display: 'flex', alignItems: 'center', gap: 12},
  footText: {flex: 1, fontSize: 14, lineHeight: '20px'},
  stepper: {display: 'inline-flex', alignItems: 'center', gap: 4, borderRadius: 18, backgroundColor: 'var(--color-background-muted)', padding: 2},
  stepNum: {minWidth: 30, textAlign: 'center', fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  footAct: {marginBlockStart: 12},

  // ---- new order ----
  form: {display: 'flex', flexDirection: 'column', gap: 20},
  formRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, fontSize: 14, lineHeight: '20px'},
  track: {display: 'flex', gap: 2, height: 10, marginBlock: 8, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  part: {display: 'block', height: '100%', transition: {default: 'width .25s ease', [CALM]: 'none'}},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  toast: {position: 'absolute', zIndex: 5, insetInlineStart: '50%', insetBlockEnd: 24, transform: 'translateX(-50%)'},
  toastIn: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: 'max-content',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: '16px 8px',
    borderRadius: 14,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.25s',
  },
  toastEnd: {display: 'flex', flexShrink: 0},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--it-brand)" />
      <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="var(--it-on)" />
    </svg>
  );
}

function Box({isMini, isNew}: {isMini?: boolean; isNew?: boolean}) {
  return (
    <svg viewBox="0 0 32 25" aria-hidden="true" {...stylex.props(s.box, isMini && s.mini, isNew && s.boxIn)}>
      <rect width="32" height="25" rx="3" fill="var(--io-box)" />
      <path d="M0 3a3 3 0 013-3h26a3 3 0 013 3v4H0Z" fill="var(--io-box-top)" />
      <path d="M13 0h6v11h-6Z" fill="var(--io-tape)" />
    </svg>
  );
}

function Bin({item, stock, coming, at, onOrder}: {item: Item; stock: number; coming: number; at: number; onOrder: (count: number) => void}) {
  const isLow = item.need > stock;
  const short = Math.max(0, item.need - stock - coming);
  const shown = Math.min(stock, 12);
  const ghosts = Math.min(coming, 12 - shown);
  return (
    <div {...stylex.props(s.bin)}>
      <div role="img" aria-label={\`\${stock} in stock, \${coming} on the way, \${item.need} needed\`} {...stylex.props(s.stage)}>
        <div {...stylex.props(s.pile)}>
          {Array.from({length: shown}, (_, i) => (
            <Box key={\`b\${i}\`} isNew={i >= STOCK[item.id]} />
          ))}
          {Array.from({length: ghosts}, (_, i) => (
            <span key={\`g\${i}\`} {...stylex.props(s.ghost)} />
          ))}
        </div>
        <NeedLine need={item.need} isShort={short > 0} />
      </div>
      <div {...stylex.props(s.plank, at === 0 && s.plankFirst, at === ITEMS.length - 1 && s.plankLast)} />
      <div {...stylex.props(s.binText)}>
        <span {...stylex.props(s.binName)}>{item.name}</span>
        <span {...stylex.props(s.quiet, s.num)}>
          {stock} here{coming > 0 && \`, \${coming} coming\`}
        </span>
        <span {...stylex.props(s.quiet, s.num, short > 0 && s.short)}>{short > 0 ? \`\${short} short\` : isLow ? \`\${item.need} needed, covered\` : \`\${item.need} needed\`}</span>
        {short > 0 && (
          <span {...stylex.props(s.binAct)}>
            <Button label={\`Order \${short}\`} aria-label={\`Order \${short} \${item.plural}\`} size="sm" onClick={() => onOrder(short)} />
          </span>
        )}
      </div>
    </div>
  );
}

/** Three boxes to a row. The line steps down where the last row of the need stops. */
function NeedLine({need, isShort}: {need: number; isShort: boolean}) {
  const full = Math.floor(need / 3);
  const rest = need % 3;
  const top = 126 - (full + (rest > 0 ? 1 : 0)) * 28;
  const turn = 9 + rest * 35 - 1;
  return (
    <svg width="120" height="126" fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" {...stylex.props(s.needLine)}>
      <path d={rest === 0 ? \`M1 \${top}H119\` : \`M1 \${top}H\${turn}V\${top + 28}H119\`} stroke={isShort ? 'var(--color-error)' : 'var(--it-brand)'} />
    </svg>
  );
}

function legPath(x0: number, x1: number, by: Mode): string {
  const y = 84;
  if (by === 'air') return \`M\${x0} \${y}Q\${(x0 + x1) / 2} \${y - 104} \${x1} \${y}\`;
  if (by === 'road') return \`M\${x0} \${y}L\${x1} \${y}\`;
  const w = (x1 - x0) / 4;
  return \`M\${x0} \${y}q\${w / 2} -12 \${w} 0t\${w} 0t\${w} 0t\${w} 0\`;
}

/** The trip as a picture: planes arc, ships bob, trucks go straight. */
function RouteMap({order}: {order: Order}) {
  const last = order.stops.length - 1;
  const x = (i: number) => 28 + (i / last) * 304;
  const leg = Math.min(Math.floor(order.at), last - 1);
  const along = order.at - leg;
  const by = order.stops[leg].by ?? 'road';
  const px = x(leg) + (x(leg + 1) - x(leg)) * along;
  const py = by === 'air' ? 84 - 2 * along * (1 - along) * 104 : 84;
  const hasFlight = order.stops.some(stop => stop.by === 'air');
  const isMoving = order.at % 1 !== 0;
  const Glyph = order.problem != null ? TriangleAlertIcon : isMoving ? MODE[by] : PackageIcon;
  return (
    <svg viewBox={hasFlight ? '0 12 360 112' : '0 58 360 66'} role="img" aria-label={\`\${order.stops[Math.floor(order.at)].text}, arrives \${order.arrives}\`} {...stylex.props(s.map)}>
      {order.stops.slice(0, -1).map((stop, i) => {
        const d = legPath(x(i), x(i + 1), stop.by ?? 'road');
        const done = Math.max(0, Math.min(1, order.at - i));
        return (
          <g key={stop.code} fill="none" strokeWidth="2.5" strokeLinecap="round">
            <path d={d} stroke="var(--color-border-emphasized)" strokeDasharray="1 7" />
            {done > 0 && <path d={d} pathLength={100} stroke="var(--it-brand)" strokeDasharray={\`\${done * 100} 100\`} />}
          </g>
        );
      })}
      {order.stops.map((stop, i) => (
        <g key={stop.code}>
          <circle cx={x(i)} cy="84" r="6" fill={i <= order.at ? 'var(--it-brand)' : 'var(--color-background-surface)'} stroke={i <= order.at ? 'var(--it-brand)' : 'var(--color-border-emphasized)'} strokeWidth="2.5" />
          <text x={x(i)} y="112" textAnchor="middle" fontSize="13" fontWeight="600" fill={i <= order.at ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
            {stop.code}
          </text>
        </g>
      ))}
      <g transform={\`translate(\${px} \${py})\`}>
        <circle r="16" fill={order.problem != null ? 'var(--color-warning)' : 'var(--it-brand)'} stroke="var(--color-background-surface)" strokeWidth="3" />
        <g transform={isMoving && by === 'air' ? 'rotate(45)' : undefined} color={order.problem != null ? '#241300' : 'var(--it-on)'}>
          <Glyph x={-9} y={-9} size={18} strokeWidth={2} aria-hidden="true" />
        </g>
      </g>
    </svg>
  );
}

function Stepper({label, value, min, max, onChange}: {label: string; value: number; min: number; max: number; onChange: (value: number) => void}) {
  return (
    <span role="group" aria-label={label} {...stylex.props(s.stepper)}>
      <IconButton label="One less" variant="ghost" isDisabled={value <= min} icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => onChange(value - 1)} />
      <span aria-live="polite" {...stylex.props(s.stepNum)}>
        {value}
      </span>
      <IconButton label="One more" variant="ghost" isDisabled={value >= max} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => onChange(value + 1)} />
    </span>
  );
}

// ============= PAGE =============

export default function ItInventoryOrders() {
  const isNarrow = useMediaQuery('(max-width: 640px)');
  const [stock, setStock] = useState(STOCK);
  const [orders, setOrders] = useState(ORDERS);
  const [openId, setOpenId] = useState('2044');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [isOrdering, setIsOrdering] = useState(false);
  const [draft, setDraft] = useState<{item: ItemId; count: number}>({item: 'dock', count: 6});
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  const coming = (id: ItemId) => orders.filter(order => order.item === id && order.counted == null).reduce((total, order) => total + order.count, 0);
  const open = orders.find(order => order.id === openId) ?? orders[0];
  const openItem = itemOf(open.item);
  const last = open.stops.length - 1;
  const isHere = open.at >= last && open.counted == null;
  const count = counts[open.id] ?? open.count;
  const shorts = ITEMS.filter(item => item.need > stock[item.id] + coming(item.id));

  const spent = SPENT_BEFORE + orders.reduce((total, order) => total + order.cost, 0);
  const draftItem = itemOf(draft.item);
  const draftCost = draftItem.price * draft.count;
  const left = BUDGET - spent - draftCost;

  const startOrder = (item: ItemId, amount: number) => {
    setDraft({item, count: amount});
    setIsOrdering(true);
  };
  const placeOrder = () => {
    const id = String(2041 + orders.length - ORDERS.length + 4);
    const order: Order = {
      id,
      item: draft.item,
      count: draft.count,
      vendor: draftItem.vendor,
      cost: draftCost,
      at: 0,
      arrives: 'Jul 13',
      stops: [
        {code: draftItem.code, text: \`\${draftItem.vendor} is packing it\`, when: 'Now', by: draftItem.code === 'RNO' || draftItem.code === 'AUS' ? 'road' : 'air'},
        {code: 'OAK', text: 'Sorted in Oakland', when: 'Jul 10', by: 'road'},
        {code: 'SF', text: 'Delivered to the office', when: 'Jul 13'},
      ],
    };
    setOrders(current => [order, ...current]);
    setOpenId(id);
    setIsOrdering(false);
    setToast({
      text: \`Ordered \${draft.count} \${draft.count === 1 ? draftItem.name : draftItem.plural}\`,
      undo: () => {
        setOrders(current => current.filter(item => item.id !== id));
        setToast(null);
      },
    });
  };
  const countIn = () => {
    const {id, item} = open;
    setOrders(current =>
      current.map(order =>
        order.id === id
          ? {...order, counted: count, arrives: 'Today', stops: order.stops.map((stop, i) => (i === last ? {...stop, text: 'Counted in by you', when: 'Just now'} : stop))}
          : order,
      ),
    );
    setStock(current => ({...current, [item]: current[item] + count}));
    setToast({text: count < open.count ? \`\${count} on the shelf. \${open.vendor} knows \${open.count - count} didn’t arrive.\` : \`\${count} on the shelf\`});
  };

  return (
    <div {...stylex.props(s.root)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Stock and orders
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Button label="New order" variant="primary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => startOrder(shorts[0]?.id ?? 'pro', 1)} />
              {!isNarrow && <Avatar name="Tom Okonkwo" size={32} tooltip />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <section {...stylex.props(s.panel)}>
                <div {...stylex.props(s.shelfHead)}>
                  <Heading level={2} xstyle={s.h2}>
                    {shorts.length === 0 ? 'Enough of everything for July' : \`\${shorts.map(item => item.plural).join(' and ').replace(/^./, c => c.toUpperCase())} will run out in July\`}
                  </Heading>
                  <div {...stylex.props(s.keys)}>
                    <span {...stylex.props(s.key)}>
                      <Box isMini />
                      Here
                    </span>
                    <span {...stylex.props(s.key)}>
                      <span {...stylex.props(s.ghost, s.mini)} />
                      On the way
                    </span>
                    <span {...stylex.props(s.key)}>
                      <svg width="18" height="4" aria-hidden="true">
                        <path d="M0 2h18" stroke="var(--it-brand)" strokeWidth="2" />
                      </svg>
                      Needed in July
                    </span>
                  </div>
                </div>
                <div {...stylex.props(s.shelf)}>
                  {ITEMS.map((item, i) => (
                    <Bin key={item.id} item={item} stock={stock[item.id]} coming={coming(item.id)} at={i} onOrder={amount => startOrder(item.id, amount)} />
                  ))}
                </div>
              </section>

              <div {...stylex.props(s.two)}>
                <section {...stylex.props(s.list)}>
                  <Heading level={2} xstyle={[s.h2, s.listHead]}>
                    Orders
                  </Heading>
                  <ul {...stylex.props(s.rows)}>
                    {orders.map(order => {
                      const isOn = order.id === open.id;
                      const isDone = order.counted != null;
                      const isArrived = !isDone && order.at >= order.stops.length - 1;
                      const by = order.stops[Math.min(Math.floor(order.at), order.stops.length - 2)].by ?? 'road';
                      const Glyph = isDone ? CheckIcon : isArrived || order.at === 0 ? PackageIcon : order.problem != null ? TriangleAlertIcon : MODE[by];
                      return (
                        <li key={order.id}>
                          <button type="button" aria-current={isOn ? 'true' : undefined} onClick={() => setOpenId(order.id)} {...stylex.props(s.row, isDone && s.rowDone, isOn && s.rowOn)}>
                            <span {...stylex.props(s.badge, !isDone && s.badgeGo, isArrived && s.badgeOn, order.problem != null && !isDone && s.badgeBad)}>
                              <Glyph size={19} strokeWidth={1.9} aria-hidden="true" />
                            </span>
                            <span>
                              <span {...stylex.props(s.rowName)}>
                                {order.count} {order.count === 1 ? itemOf(order.item).name : itemOf(order.item).plural}
                              </span>
                              <span {...stylex.props(s.quiet, s.num, order.problem != null && !isDone && s.bad)}>{order.problem ?? \`\${order.vendor}, order \${order.id}\`}</span>
                            </span>
                            <span {...stylex.props(s.end)}>
                              {order.arrives}
                              <span {...stylex.props(s.quiet, s.block)}>{isDone ? 'Arrived' : isArrived ? 'Count it in' : 'Arrives'}</span>
                            </span>
                            <span {...stylex.props(s.end, s.cost)}>{usd(order.cost)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section {...stylex.props(s.panel, s.route)}>
                  <Heading level={2} xstyle={s.h2}>
                    {open.counted != null
                      ? \`\${open.counted} \${openItem.plural} arrived\`
                      : isHere
                        ? \`\${open.count} \${openItem.plural} are here\`
                        : \`\${open.count} \${open.count === 1 ? openItem.name : openItem.plural}, due \${open.arrives}\`}
                  </Heading>
                  <span {...stylex.props(s.quiet, s.num)}>
                    {open.vendor}, order {open.id}
                  </span>
                  <RouteMap order={open} />
                  <ol {...stylex.props(s.stops)}>
                    {open.stops.map((stop, i) => {
                      const isDone = i <= open.at;
                      return (
                        <li key={stop.code} {...stylex.props(s.stop, !isDone && s.later)}>
                          <span {...stylex.props(s.stopDot, isDone && s.stopDone)} />
                          {i < last && <span {...stylex.props(s.stopLine, i + 1 <= open.at && s.stopLineDone)} />}
                          <span>{stop.text}</span>
                          <span {...stylex.props(s.quiet, s.num)}>{stop.when}</span>
                        </li>
                      );
                    })}
                  </ol>
                  {isHere && (
                    <div {...stylex.props(s.foot)}>
                      <div {...stylex.props(s.footRow)}>
                        <span {...stylex.props(s.footText)}>How many are in the box?</span>
                        <Stepper label="How many arrived" value={count} min={0} max={open.count} onChange={value => setCounts(current => ({...current, [open.id]: value}))} />
                      </div>
                      <div {...stylex.props(s.footAct)}>
                        <Button
                          label={count < open.count ? \`Shelve \${count}, report \${open.count - count} missing\` : \`Put \${count} on the shelf\`}
                          variant="primary"
                          size="lg"
                          width="100%"
                          onClick={countIn}
                        />
                      </div>
                    </div>
                  )}
                  {open.problem != null && (
                    <div {...stylex.props(s.foot)}>
                      <div {...stylex.props(s.footRow)}>
                        <span {...stylex.props(s.footText)}>{open.problem}. It leaves the day after they get it.</span>
                        <Button
                          label="Send invoice"
                          variant="primary"
                          onClick={() => {
                            const {id} = open;
                            setOrders(current =>
                              current.map(order =>
                                order.id === id
                                  ? {
                                      ...order,
                                      problem: undefined,
                                      at: 2.35,
                                      arrives: 'Jul 7',
                                      stops: order.stops.map((stop, i) => (i === 2 ? {...stop, text: 'Cleared in Long Beach', when: 'Just now'} : i === 3 ? {...stop, when: 'Jul 7'} : stop)),
                                    }
                                  : order,
                              ),
                            );
                            setToast({text: 'Customs let it through. It arrives Jul 7.'});
                          }}
                        />
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Dialog isOpen={isOrdering} onOpenChange={setIsOrdering} width="min(440px, 92vw)">
        <Layout
          height="auto"
          header={<DialogHeader title="New order" onOpenChange={() => setIsOrdering(false)} />}
          content={
            <LayoutContent>
              <div {...stylex.props(s.form)}>
                <Selector
                  label="What"
                  width="100%"
                  options={ITEMS.map(item => ({value: item.id, label: item.name}))}
                  value={draft.item}
                  onChange={value => setDraft(current => ({...current, item: value as ItemId}))}
                />
                <div {...stylex.props(s.formRow)}>
                  <span>
                    How many
                    <span {...stylex.props(s.quiet, s.num, s.block)}>{usd(draftItem.price)} each from {draftItem.vendor}</span>
                  </span>
                  <Stepper label="How many to order" value={draft.count} min={1} max={30} onChange={value => setDraft(current => ({...current, count: value}))} />
                </div>
                <div>
                  <div {...stylex.props(s.formRow)}>
                    <span>Budget until September</span>
                    <span {...stylex.props(s.num, left < 0 && s.short)}>{left < 0 ? \`\${usd(-left)} over\` : \`\${usd(left)} left after this\`}</span>
                  </div>
                  <div {...stylex.props(s.track)}>
                    <span {...stylex.props(s.part)} style={{width: \`\${(spent / BUDGET) * 100}%\`, backgroundColor: 'var(--io-plank)'}} />
                    <span {...stylex.props(s.part)} style={{width: \`\${(draftCost / BUDGET) * 100}%\`, backgroundColor: left < 0 ? 'var(--color-error)' : 'var(--it-brand)'}} />
                  </div>
                </div>
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <div {...stylex.props(s.formEnd)}>
                <Button label="Cancel" variant="ghost" onClick={() => setIsOrdering(false)} />
                <Button label={\`Order for \${usd(draftCost)}\`} variant="primary" isDisabled={left < 0} onClick={placeOrder} />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>
      {toast != null && (
        <div role="status" {...stylex.props(s.toast)}>
          <div {...stylex.props(s.toastIn)}>
            {toast.text}
            <span {...stylex.props(s.toastEnd)}>
              {toast.undo != null && <Button label="Undo" size="sm" variant="ghost" onClick={toast.undo} />}
              <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setToast(null)} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};