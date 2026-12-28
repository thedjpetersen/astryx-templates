var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Company Cards: a wallet of real-looking cards you can freeze, cap and lock.
 *
 * Frame: LayoutHeader 56 (mark, search, new card) | LayoutContent (July total,
 * filter, gallery of card faces) | LayoutPanel end 396 (the selected card:
 * freeze, monthly limit, where it works, purchases and receipts).
 *
 * Every control changes the card itself: freezing frosts the face, the limit
 * moves the meter under it, a lock shows up on the purchase list. New cards
 * are designed in a dialog with a live preview and land first in the gallery.
 *
 * Responsive contract:
 * - >=1120px: gallery with the card panel.
 * - <1120px: opening a card replaces the gallery, with a way back.
 * - <640px: the gallery becomes a list with small card faces.
 *
 * Fixture policy: fixed July 2026 purchases, no clocks, no randomness, no network.
 */

import {useId, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftIcon,
  EyeIcon,
  EyeOffIcon,
  LaptopIcon,
  LockIcon,
  MegaphoneIcon,
  PackageIcon,
  PlaneIcon,
  PlusIcon,
  SearchIcon,
  SnowflakeIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type Kind = 'physical' | 'virtual';
type Category = 'travel' | 'food' | 'software' | 'ads' | 'office';
type Finish = 'ink' | 'plum' | 'forest' | 'cobalt' | 'rust' | 'sand' | 'lilac';

const CATEGORY: Record<Category, {name: string; icon: LucideIcon}> = {
  travel: {name: 'Travel', icon: PlaneIcon},
  food: {name: 'Food', icon: UtensilsIcon},
  software: {name: 'Software', icon: LaptopIcon},
  ads: {name: 'Ads', icon: MegaphoneIcon},
  office: {name: 'Office', icon: PackageIcon},
};
const CATEGORIES = Object.keys(CATEGORY) as Category[];

/** Card stock. These are objects, so they look the same in light and dark. */
const FINISH: Record<Finish, {name: string; base: string; line: string; ink: string}> = {
  ink: {name: 'Ink', base: '#1C1E26', line: '#3A3E4E', ink: '#F4F2EC'},
  plum: {name: 'Plum', base: '#5E2148', line: '#84386A', ink: '#FBE9F2'},
  forest: {name: 'Forest', base: '#17493A', line: '#2C6B57', ink: '#E6F5EC'},
  cobalt: {name: 'Cobalt', base: '#233F96', line: '#4663C0', ink: '#EAF0FF'},
  rust: {name: 'Rust', base: '#8F3A1D', line: '#B65A38', ink: '#FFEDE2'},
  sand: {name: 'Sand', base: '#DDCDAE', line: '#C2AE88', ink: '#2F2614'},
  lilac: {name: 'Lilac', base: '#BFB0E6', line: '#A08DD2', ink: '#251A45'},
};
const FINISHES = Object.keys(FINISH) as Finish[];

interface Purchase {
  id: string;
  shop: string;
  category: Category;
  amount: number;
  day: number;
  hasReceipt: boolean;
}

interface CompanyCard {
  id: string;
  name: string;
  owner: string;
  kind: Kind;
  finish: Finish;
  number: string;
  expires: string;
  limit: number;
  isFrozen: boolean;
  blocked: Category[];
  /** Virtual cards can be tied to one shop. */
  onlyAt?: string;
  isTied?: boolean;
  purchases: Purchase[];
}

type Row = [shop: string, category: Category, amount: number, day: number, noReceipt?: true];
const buy = (card: string, rows: Row[]): Purchase[] =>
  rows.map(([shop, category, amount, day, noReceipt], i) => ({id: \`\${card}-\${i}\`, shop, category, amount, day, hasReceipt: !noReceipt}));

const START: CompanyCard[] = [
  {id: 'priya', name: 'Priya Nair', owner: 'Sales', kind: 'physical', finish: 'plum', number: '5412 7534 0098 4417', expires: '09/29', limit: 6000, isFrozen: false, blocked: ['ads'], purchases: buy('priya', [['United Airlines', 'travel', 842.6, 11], ['Hotel Zetta', 'travel', 1196.4, 10, true], ['Souvla', 'food', 86.15, 10, true], ['Uber', 'travel', 41.72, 9], ['Zoom', 'software', 219.9, 2]])},
  {id: 'ads', name: 'Google Ads', owner: 'Growth', kind: 'virtual', finish: 'cobalt', number: '5412 7511 6620 9083', expires: '01/28', limit: 12000, isFrozen: false, blocked: [], onlyAt: 'Google', isTied: true, purchases: buy('ads', [['Google Ads', 'ads', 4210, 12], ['Google Ads', 'ads', 3985.5, 5]])},
  {id: 'theo', name: 'Theo Lindqvist', owner: 'Facilities', kind: 'physical', finish: 'forest', number: '5412 7534 0113 2206', expires: '04/30', limit: 4000, isFrozen: false, blocked: ['ads', 'travel'], purchases: buy('theo', [['Staples', 'office', 312.48, 13], ['Blue Bottle', 'food', 184, 9], ['Uline', 'office', 1048.75, 7, true], ['Home Depot', 'office', 226.31, 3]])},
  {id: 'figma', name: 'Figma', owner: 'Design', kind: 'virtual', finish: 'lilac', number: '5412 7511 7709 3358', expires: '08/27', limit: 1200, isFrozen: false, blocked: [], onlyAt: 'Figma', isTied: true, purchases: buy('figma', [['Figma', 'software', 1080, 1]])},
  {id: 'marcus', name: 'Marcus Webb', owner: 'Engineering', kind: 'physical', finish: 'ink', number: '5412 7534 0077 9034', expires: '11/28', limit: 5000, isFrozen: false, blocked: ['ads'], purchases: buy('marcus', [['Apple Store', 'office', 2399, 8], ['Alaska Airlines', 'travel', 418.2, 6], ['Tartine', 'food', 37.85, 6, true]])},
  {id: 'offsite', name: 'Tahoe offsite', owner: 'People', kind: 'virtual', finish: 'rust', number: '5412 7511 2014 7720', expires: '08/26', limit: 9000, isFrozen: true, blocked: ['ads', 'software'], purchases: buy('offsite', [['Airbnb', 'travel', 5640, 6], ['Raley’s', 'food', 628.34, 4]])},
  {id: 'dana', name: 'Dana Whitfield', owner: 'Finance', kind: 'physical', finish: 'sand', number: '5412 7534 0160 1175', expires: '02/30', limit: 3000, isFrozen: false, blocked: [], purchases: buy('dana', [['QuickBooks', 'software', 235, 5], ['FedEx', 'office', 64.2, 2]])},
  {id: 'aws', name: 'AWS', owner: 'Engineering', kind: 'virtual', finish: 'ink', number: '5412 7511 8841 0052', expires: '12/28', limit: 20000, isFrozen: false, blocked: [], onlyAt: 'Amazon Web Services', isTied: true, purchases: buy('aws', [['Amazon Web Services', 'software', 13418.07, 2]])},
  {id: 'jo', name: 'Jo Okafor', owner: 'Growth', kind: 'physical', finish: 'cobalt', number: '5412 7534 0142 5561', expires: '06/29', limit: 2500, isFrozen: false, blocked: ['travel'], purchases: []},
];

// ============= HELPERS =============

const usd = (n: number, digits = 0) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});
const spentOn = (c: CompanyCard) => c.purchases.reduce((sum, p) => sum + p.amount, 0);
const missingOn = (c: CompanyCard) => c.purchases.filter(p => !p.hasReceipt).length;
const lastFour = (c: CompanyCard) => c.number.slice(-4);
const receipts = (n: number) => \`\${n} \${n === 1 ? 'receipt' : 'receipts'}\`;

// ============= STYLES =============

const NARROW = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  search: {width: {default: 220, [NARROW]: 132}},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  warn: {color: 'var(--cc-warn)'},

  page: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '20px 32px'}, display: 'flex', flexDirection: 'column', gap: 24},
  top: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  lead: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- gallery ----
  gallery: {display: 'grid', gridTemplateColumns: {default: 'repeat(auto-fill, minmax(260px, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 24, rowGap: {default: 30, [NARROW]: 6}, margin: 0, padding: 0, listStyle: 'none'},
  tile: {
    display: 'flex',
    flexDirection: {default: 'column', [NARROW]: 'row'},
    alignItems: {default: 'stretch', [NARROW]: 'center'},
    gap: {default: 12, [NARROW]: 14},
    width: '100%',
    padding: 0,
    paddingBlock: {default: 0, [NARROW]: 8},
    border: 'none',
    background: 'none',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 16,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 5,
  },
  faceWrap: {
    display: 'block',
    position: 'relative',
    width: {default: '100%', [NARROW]: 96},
    flexShrink: 0,
    transform: {default: 'none', [HOVER]: {default: 'none', ':hover': 'translateY(-4px)'}},
    transition: {default: 'transform .25s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'},
  },
  ring: {position: 'absolute', inset: {default: -6, [NARROW]: -3}, borderRadius: {default: 20, [NARROW]: 9}, boxShadow: '0 0 0 2px var(--color-accent)', pointerEvents: 'none'},
  tileText: {display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0, paddingInline: {default: 2, [NARROW]: 0}},
  pair: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, minWidth: 0},
  tileName: {fontSize: 15, lineHeight: '21px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tileSpent: {fontSize: 15, lineHeight: '21px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  meter: {display: 'block', height: 6, borderRadius: 3, backgroundColor: 'var(--cc-track)', overflow: 'hidden'},
  meterFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--color-accent)', transition: {default: 'width .3s', [CALM]: 'none'}},
  meterHot: {backgroundColor: 'var(--cc-hot)'},

  // ---- card face ----
  face: {display: 'block', width: '100%', height: 'auto', filter: 'drop-shadow(0 6px 10px rgba(20, 16, 30, .18))'},
  frost: {transition: {default: 'opacity .35s', [CALM]: 'none'}},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 26, padding: 24},
  panelPage: {maxWidth: 480, marginInline: 'auto', boxSizing: 'border-box', padding: 16, paddingBlockEnd: 40},
  panelHead: {display: 'flex', alignItems: 'center', gap: 12},
  h2: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  h3: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  block: {display: 'flex', flexDirection: 'column', gap: 10},
  secret: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, fontFamily: 'var(--font-family-code)', fontSize: 14, fontVariantNumeric: 'tabular-nums'},
  freeze: {display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', transition: {default: 'background-color .3s', [CALM]: 'none'}},
  freezeOn: {backgroundColor: 'var(--cc-ice)', boxShadow: '0 0 0 1px var(--cc-ice-line)'},
  stack: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  strong: {fontSize: 15, lineHeight: '21px', fontWeight: 600},
  limit: {fontFamily: 'var(--font-family-heading)', fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  locks: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6},
  lock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 12,
    paddingInline: 2,
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    cursor: 'pointer',
    color: 'var(--cc-on-tint)',
    backgroundColor: 'var(--cc-tint)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transition: {default: 'background-color .2s, color .2s', [CALM]: 'none'},
  },
  lockOff: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', textDecorationLine: 'line-through'},
  buys: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column'},
  buy: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 58, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  buyIcon: {width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', backgroundColor: 'var(--cc-track)', color: 'var(--color-text-secondary)'},
  buyName: {fontSize: 14, lineHeight: '20px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  buyEnd: {display: 'flex', flexDirection: 'column', alignItems: 'flex-end'},
  addReceipt: {padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--cc-warn)', cursor: 'pointer', borderRadius: 4, textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},

  // ---- new card ----
  form: {display: 'flex', flexDirection: 'column', gap: 20, paddingBlockStart: 12, paddingInline: {default: 16, [NARROW]: 0}},
  preview: {paddingInline: {default: 48, [NARROW]: 24}, paddingBlock: 4},
  swatches: {display: 'flex', gap: 12, flexWrap: 'wrap'},
  swatch: {width: 32, height: 32, padding: 0, border: 'none', borderRadius: 16, cursor: 'pointer', boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, .4)', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3},
  swatchOn: {outline: '2px solid var(--color-accent)'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const ROOT = {
  '--color-accent': 'light-dark(#7A2A5C, #E6A3CB)',
  '--cc-on': 'light-dark(#FFFFFF, #3A1029)',
  '--cc-tint': 'light-dark(#F4E3EC, #3B2233)',
  '--cc-on-tint': 'light-dark(#5E2148, #F3C6DF)',
  '--cc-track': 'light-dark(#E3E5EB, #303037)',
  '--cc-hot': 'light-dark(#D07A1F, #EDAA57)',
  '--cc-warn': 'light-dark(#93480A, #F3B56B)',
  '--cc-ice': 'light-dark(#DDEFF8, #173240)',
  '--cc-ice-line': 'light-dark(#A9D2E6, #2F5A70)',
  height: '100dvh',
} as CSSProperties;

// ============= CARD FACE =============

/** Physical cards carry a chip and a solid wing. Virtual ones are drawn in outline. */
function CardFace({card}: {card: Pick<CompanyCard, 'name' | 'owner' | 'kind' | 'finish' | 'number' | 'isFrozen'>}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const {base, line, ink: plainInk} = FINISH[card.finish];
  const ink = card.isFrozen ? '#17405A' : plainInk;
  const isPhysical = card.kind === 'physical';
  const title = card.name.trim() || 'Card name';
  return (
    <svg viewBox="0 0 342 216" role="img" aria-label={\`\${title}, \${card.kind} card ending \${card.number.slice(-4)}\${card.isFrozen ? ', frozen' : ''}\`} {...stylex.props(s.face)}>
      <defs>
        <clipPath id={\`c\${id}\`}><rect width="342" height="216" rx="16" /></clipPath>
        <linearGradient id={\`g\${id}\`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".16" />
        </linearGradient>
        <linearGradient id={\`f\${id}\`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F0F9FE" stopOpacity=".96" />
          <stop offset=".55" stopColor="#A6D2E8" stopOpacity=".86" />
          <stop offset="1" stopColor="#DDF1FB" stopOpacity=".94" />
        </linearGradient>
      </defs>
      <g clipPath={\`url(#c\${id})\`}>
        <rect width="342" height="216" fill={base} />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <path
            key={i}
            d={\`M\${120 + i * 30} 236C\${150 + i * 26} \${150 - i * 4} \${230 + i * 18} \${86 - i * 6} 372 \${70 - i * 18}\`}
            fill="none"
            stroke={line}
            strokeWidth={isPhysical ? 15 - i * 1.6 : 1.4}
            strokeLinecap="round"
          />
        ))}
        <rect width="342" height="216" fill={\`url(#g\${id})\`} />
        <g {...stylex.props(s.frost)} style={{opacity: card.isFrozen ? 1 : 0}}>
          <rect width="342" height="216" fill={\`url(#f\${id})\`} />
          <g stroke="#fff" strokeOpacity=".9" strokeWidth="1.600" fill="none" strokeLinecap="round">
            <path d="M0 62l34 14M10 48l12 23M0 88l22-8M342 158l-40-18M342 172l-22-24M342 126l-24 12M176 216l8-34M200 216l-18-22M232 0l-6 32M208 0l20 20" />
          </g>
          <g transform="translate(171 104)" stroke="#1F5B78" strokeWidth="3.400" strokeLinecap="round" fill="none">
            {[0, 60, 120, 180, 240, 300].map(a => <path key={a} transform={\`rotate(\${a})\`} d="M0 0v-26M0-15l-7-7M0-15l7-7" />)}
          </g>
        </g>
        <path d="M24 38c5-9 13-13 24-13-3 4-5 6-9 7 4 0 6 0 9-1-4 6-9 9-16 9-3 0-5-1-8-2Z" fill={ink} />
        <text x="56" y="38" fill={ink} fontSize="16" fontWeight="600" letterSpacing="-.2">Kestrel</text>
        {isPhysical ? (
          <>
            <rect x="24" y="82" width="42" height="32" rx="6" fill="#DCC48A" />
            <path d="M24 93h13v10H24M66 93H53v10h13M37 82v32M53 82v32" fill="none" stroke="#9A8045" strokeWidth="1.400" />
            <g fill="none" stroke={ink} strokeWidth="2.200" strokeLinecap="round">
              <path d="M78 91c3 4 3 10 0 14M85 87c5 6 5 16 0 22M92 83c7 9 7 21 0 30" />
            </g>
          </>
        ) : (
          <text x="318" y="38" textAnchor="end" fill={ink} fontSize="14" opacity=".85">Virtual</text>
        )}
        <text x="24" y="168" fill={ink} fontSize={title.length > 22 ? 15 : 19} fontWeight="600" letterSpacing="-.2">{title.slice(0, 30)}</text>
        <text x="24" y="190" fill={ink} fontSize="14" opacity=".85">{card.owner}</text>
        <text x="318" y="190" textAnchor="end" fill={ink} fontSize="16" fontWeight="500" letterSpacing="1">{\`•• \${card.number.slice(-4)}\`}</text>
      </g>
      {!isPhysical && <rect x="1" y="1" width="340" height="214" rx="15" fill="none" stroke={ink} strokeOpacity=".4" strokeWidth="1.500" strokeDasharray="5 5" />}
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <rect x="5.500" y="11" width="13" height="9" rx="2.200" fill="none" stroke="var(--cc-on)" strokeWidth="1.700" />
      <path d="M9 8h11.300A2.200 2.200 0 0 1 22.500 10.200V17" fill="none" stroke="var(--cc-on)" strokeWidth="1.700" strokeLinecap="round" />
      <path d="M5.500 14.500h13" stroke="var(--cc-on)" strokeWidth="1.700" />
    </svg>
  );
}

function Meter({card}: {card: CompanyCard}) {
  const share = card.limit === 0 ? 100 : Math.min(100, (spentOn(card) / card.limit) * 100);
  const isHot = share >= 85;
  return <span {...stylex.props(s.meter)}><span {...stylex.props(s.meterFill, isHot && s.meterHot)} style={{width: \`\${share}%\`}} /></span>;
}

// ============= CARD PANEL =============

function CardPanel({card, isPage, onChange}: {card: CompanyCard; isPage: boolean; onChange: (patch: Partial<CompanyCard>) => void}) {
  const [isShown, setIsShown] = useState(false);
  const spent = spentOn(card);
  const left = card.limit - spent;
  const missing = missingOn(card);
  const top = Math.max(20000, Math.ceil(spent / 5000) * 5000);
  let leftText = \`\${usd(left)} left until August 1\`;
  if (left <= 0) leftText = 'Over the limit. New purchases are declined';
  if (card.isFrozen) leftText = 'Frozen. New purchases are declined';
  const toggle = (c: Category) => onChange({blocked: card.blocked.includes(c) ? card.blocked.filter(b => b !== c) : [...card.blocked, c]});
  return (
    <div {...stylex.props(s.panel, isPage && s.panelPage)}>
      {isPage && <CardFace card={card} />}
      <div>
        <h2 {...stylex.props(s.h2)}>{card.name}</h2>
        <div {...stylex.props(s.secret)}>
          <span>{isShown ? \`\${card.number}  \${card.expires}\` : \`•••• •••• •••• \${lastFour(card)}\`}</span>
          <Button label={isShown ? 'Hide number' : 'Show number'} isIconOnly size="sm" variant="ghost" icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" />} onClick={() => setIsShown(!isShown)} />
        </div>
      </div>

      <div {...stylex.props(s.freeze, card.isFrozen && s.freezeOn)}>
        <Icon icon={SnowflakeIcon} color={card.isFrozen ? 'primary' : 'secondary'} />
        <div {...stylex.props(s.stack)}>
          <span {...stylex.props(s.strong)}>{card.isFrozen ? 'Card is frozen' : 'Freeze card'}</span>
          <span {...stylex.props(s.quiet)}>{card.isFrozen ? 'Turn off to use it again' : 'Declines every purchase'}</span>
        </div>
        <Switch label={\`Freeze \${card.name}\`} isLabelHidden value={card.isFrozen} onChange={isFrozen => onChange({isFrozen})} />
      </div>

      <section {...stylex.props(s.block)}>
        <div {...stylex.props(s.pair)}>
          <h3 {...stylex.props(s.h3)}>Monthly limit</h3>
          <span {...stylex.props(s.limit)}>{usd(card.limit)}</span>
        </div>
        <Slider label="Monthly limit" isLabelHidden min={0} max={top} step={250} value={card.limit} valueDisplay="none" formatValue={v => usd(v)} onChange={(limit: number) => onChange({limit})} />
        <div {...stylex.props(s.pair)}>
          <span {...stylex.props(s.quiet, s.num)}>{usd(spent)} spent</span>
          <span {...stylex.props(s.quiet, s.num, (left <= 0 || card.isFrozen) && s.warn)}>{leftText}</span>
        </div>
      </section>

      <section {...stylex.props(s.block)}>
        <h3 {...stylex.props(s.h3)}>Where it works</h3>
        {card.onlyAt ? (
          <div {...stylex.props(s.freeze)}>
            <Icon icon={LockIcon} color="secondary" />
            <div {...stylex.props(s.stack)}>
              <span {...stylex.props(s.strong)}>Only {card.onlyAt}</span>
              <span {...stylex.props(s.quiet)}>{card.isTied ? 'Any other shop is declined' : 'Works at every shop now'}</span>
            </div>
            <Switch label={\`Lock to \${card.onlyAt}\`} isLabelHidden value={Boolean(card.isTied)} onChange={isTied => onChange({isTied})} />
          </div>
        ) : (
          <div {...stylex.props(s.locks)}>
            {CATEGORIES.map(c => {
              const isBlocked = card.blocked.includes(c);
              return (
                <button key={c} type="button" aria-pressed={!isBlocked} aria-label={\`\${CATEGORY[c].name}, \${isBlocked ? 'blocked' : 'allowed'}\`} onClick={() => toggle(c)} {...stylex.props(s.lock, isBlocked && s.lockOff)}>
                  <Icon icon={CATEGORY[c].icon} size="md" color="inherit" />
                  {CATEGORY[c].name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section {...stylex.props(s.block)}>
        <div {...stylex.props(s.pair)}>
          <h3 {...stylex.props(s.h3)}>July purchases</h3>
          {missing > 0 && <span {...stylex.props(s.quiet, s.warn)}>{receipts(missing)} missing</span>}
        </div>
        {card.purchases.length === 0 ? (
          <span {...stylex.props(s.quiet)}>Nothing bought yet this month.</span>
        ) : (
          <ul {...stylex.props(s.buys)}>
            {card.purchases.map(p => {
              const isLocked = !card.onlyAt && card.blocked.includes(p.category);
              return (
                <li key={p.id} {...stylex.props(s.buy)}>
                  <span {...stylex.props(s.buyIcon)}><Icon icon={CATEGORY[p.category].icon} size="sm" color="inherit" /></span>
                  <span {...stylex.props(s.stack)}>
                    <span {...stylex.props(s.buyName)}>{p.shop}</span>
                    <span {...stylex.props(s.quiet)}>{isLocked ? \`July \${p.day}, now blocked\` : \`July \${p.day}\`}</span>
                  </span>
                  <span {...stylex.props(s.buyEnd)}>
                    <span {...stylex.props(s.buyName, s.num)}>{usd(p.amount, 2)}</span>
                    {p.hasReceipt ? (
                      <span {...stylex.props(s.quiet)}>Receipt added</span>
                    ) : (
                      <button type="button" aria-label={\`Add a receipt for \${p.shop}\`} {...stylex.props(s.addReceipt)} onClick={() => onChange({purchases: card.purchases.map(q => (q.id === p.id ? {...q, hasReceipt: true} : q))})}>Add receipt</button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

// ============= NEW CARD =============

function NewCard({count, onCreate, onClose}: {count: number; onCreate: (card: CompanyCard) => void; onClose: () => void}) {
  const [kind, setKind] = useState<Kind>('virtual');
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(1500);
  const [finish, setFinish] = useState<Finish>('forest');
  const [hasTried, setHasTried] = useState(false);
  const draft: CompanyCard = {
    id: \`new-\${count}\`, name: name.trim(), owner: kind === 'virtual' ? 'Ready to use' : 'Ships July 16', kind, finish,
    number: \`5412 7511 40\${String(20 + count)} 61\${String(10 + count * 7)}\`, expires: '07/29', limit, isFrozen: false, blocked: [], purchases: [],
  };
  const isMissing = hasTried && !name.trim();
  const create = () => {
    setHasTried(true);
    if (name.trim()) onCreate(draft);
  };
  return (
    <>
      <DialogHeader title="New card" onOpenChange={onClose} />
      <div {...stylex.props(s.form)}>
        <div {...stylex.props(s.preview)}><CardFace card={draft} /></div>
        <SegmentedControl label="Card type" layout="fill" value={kind} onChange={v => setKind(v as Kind)}>
          <SegmentedControlItem value="virtual" label="Virtual" />
          <SegmentedControlItem value="physical" label="Physical" />
        </SegmentedControl>
        <TextInput label="Who or what is it for?" placeholder="Notion, or a teammate’s name" value={name} onChange={setName} onEnter={create} width="100%" status={isMissing ? {type: 'error', message: 'Give the card a name'} : undefined} />
        <div {...stylex.props(s.block)}>
          <div {...stylex.props(s.pair)}><span {...stylex.props(s.strong)}>Monthly limit</span><span {...stylex.props(s.strong, s.num)}>{usd(limit)}</span></div>
          <Slider label="Monthly limit" isLabelHidden min={250} max={10000} step={250} value={limit} valueDisplay="none" formatValue={v => usd(v)} onChange={(v: number) => setLimit(v)} />
        </div>
        <div role="radiogroup" aria-label="Card color" {...stylex.props(s.swatches)}>
          {FINISHES.map(f => (
            <button key={f} type="button" role="radio" aria-checked={finish === f} aria-label={FINISH[f].name} onClick={() => setFinish(f)} {...stylex.props(s.swatch, finish === f && s.swatchOn)} style={{backgroundColor: FINISH[f].base}} />
          ))}
        </div>
        <div {...stylex.props(s.formEnd)}>
          <Button label="Cancel" variant="ghost" size="lg" onClick={onClose} />
          <Button label="Create card" variant="primary" size="lg" onClick={create} />
        </div>
      </div>
    </>
  );
}

// ============= PAGE =============

export default function CorporateCards() {
  const hasPanel = useMediaQuery('(min-width: 1120px)');
  const isNarrow = useMediaQuery('(max-width: 639px)');
  const [cards, setCards] = useState(START);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('priya');
  const [isOpen, setIsOpen] = useState(false);
  const [isMaking, setIsMaking] = useState(false);

  const selected = cards.find(c => c.id === selectedId) ?? cards[0];
  const patch = (change: Partial<CompanyCard>) => setCards(prev => prev.map(c => (c.id === selected.id ? {...c, ...change} : c)));

  const needle = query.trim().toLowerCase();
  const shown = cards.filter(c => {
    if (filter === 'frozen' && !c.isFrozen) return false;
    if ((filter === 'physical' || filter === 'virtual') && c.kind !== filter) return false;
    return !needle || \`\${c.name} \${c.owner} \${lastFour(c)}\`.toLowerCase().includes(needle);
  });
  const spent = cards.reduce((sum, c) => sum + spentOn(c), 0);
  const missing = cards.reduce((sum, c) => sum + missingOn(c), 0);
  const isDetail = !hasPanel && isOpen;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              {isDetail ? (
                <>
                  <Button label="All cards" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsOpen(false)} />
                  <span {...stylex.props(s.gap)} />
                </>
              ) : (
                <>
                  <Mark />
                  <span {...stylex.props(s.brand)}>Cards</span>
                  <span {...stylex.props(s.gap)} />
                  <div {...stylex.props(s.search)}><TextInput label="Search cards" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" /></div>
                  <Button label={isNarrow ? 'New' : 'New card'} aria-label="New card" variant="primary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsMaking(true)} />
                </>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent key={isDetail ? selected.id : 'all'} padding={0}>
            {isDetail ? (
              <CardPanel key={selected.id} card={selected} isPage onChange={patch} />
            ) : (
              <div {...stylex.props(s.page)}>
                <div {...stylex.props(s.top)}>
                  <div>
                    <h1 {...stylex.props(s.title)}>{usd(spent)} spent in July</h1>
                    <p {...stylex.props(s.lead)}>{cards.length} cards, {missing === 0 ? 'every receipt is in' : \`\${receipts(missing)} missing\`}</p>
                  </div>
                  <SegmentedControl label="Show" value={filter} onChange={setFilter}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="physical" label="Physical" />
                    <SegmentedControlItem value="virtual" label="Virtual" />
                    <SegmentedControlItem value="frozen" label="Frozen" />
                  </SegmentedControl>
                </div>
                {shown.length === 0 ? (
                  <EmptyState title={needle ? \`No card matches “\${query.trim()}”\` : 'No frozen cards'} description={needle ? 'Try a name, a team or the last four digits.' : 'Freeze a card and it shows up here.'} actions={<Button label="Show all cards" variant="secondary" onClick={() => { setQuery(''); setFilter('all'); }} />} />
                ) : (
                  <ul {...stylex.props(s.gallery)}>
                    {shown.map(c => {
                      const isOn = hasPanel && c.id === selected.id;
                      const lacks = missingOn(c);
                      return (
                        <li key={c.id}>
                          <button type="button" aria-pressed={isOn} onClick={() => { setSelectedId(c.id); setIsOpen(true); }} {...stylex.props(s.tile)}>
                            <span {...stylex.props(s.faceWrap)}>
                              <CardFace card={c} />
                              {isOn && <span {...stylex.props(s.ring)} />}
                            </span>
                            <span {...stylex.props(s.tileText)}>
                              <span {...stylex.props(s.pair)}>
                                <span {...stylex.props(s.tileName)}>{c.name}</span>
                                <span {...stylex.props(s.tileSpent)}>{usd(spentOn(c))}</span>
                              </span>
                              <Meter card={c} />
                              <span {...stylex.props(s.pair)}>
                                <span {...stylex.props(s.quiet, lacks > 0 && !c.isFrozen && s.warn)}>{c.isFrozen ? 'Frozen' : lacks > 0 ? \`\${receipts(lacks)} missing\` : c.owner}</span>
                                <span {...stylex.props(s.quiet, s.num)}>of {usd(c.limit)}</span>
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
            <Dialog isOpen={isMaking} onOpenChange={setIsMaking} width={440} purpose="form" aria-label="New card">
              {isMaking && (
                <NewCard
                  count={cards.length}
                  onClose={() => setIsMaking(false)}
                  onCreate={card => {
                    setCards(prev => [card, ...prev]);
                    setSelectedId(card.id);
                    setFilter('all');
                    setQuery('');
                    setIsMaking(false);
                  }}
                />
              )}
            </Dialog>
          </LayoutContent>
        }
        end={hasPanel ? (
          <LayoutPanel width={396} padding={0} hasDivider label={\`\${selected.name} card\`}>
            <CardPanel key={selected.id} card={selected} isPage={false} onChange={patch} />
          </LayoutPanel>
        ) : undefined}
      />
    </div>
  );
}
`;export{e as default};