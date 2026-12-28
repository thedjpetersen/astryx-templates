var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Local Real Estate Agent & Listings — the site for Dot Marchetti, who sells
 * houses she can walk to.
 *
 * Frame: header | headline in the sky over a street of seven houses | listings
 * | a Sunday route with a map | what your house is worth | about and footer.
 * The page scrolls as one document.
 *
 * The street is the inventory. Every listing is a drawn front elevation, used
 * small in the street and large in its card. Adding open houses builds one
 * Sunday walk on the map, and the estimator draws the house being described.
 *
 * Responsive contract:
 * - >=1100px: listings four across with the first one doubled, route beside map.
 * - 768-1099px: listings two across.
 * - <768px: the street scrolls sideways, everything else is one column.
 *
 * Fixture policy: seven listings, one Sunday (January 10, 2027), fixed prices
 * per square foot. No clocks, randomness, or network images. At night the
 * windows are lit.
 */

import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type HouseId = 'craftsman' | 'queen' | 'square' | 'cottage' | 'ranch' | 'row' | 'farm';
type Status = 'open' | 'active' | 'sold';

interface Home {
  id: HouseId;
  street: string;
  hood: string;
  status: Status;
  price: number;
  beds: number;
  baths: number;
  feet: number;
  text: string;
  /** Open house start on Sunday, or how it sold. */
  when: string;
  sky: string;
  mapX: number;
  mapY: number;
}
const HOMES: Home[] = [
  {id: 'craftsman', street: '48 Alder Street', hood: 'Fern Hill', status: 'open', price: 685_000, beds: 3, baths: 2, feet: 1_640, text: 'The porch is deeper than the living room, and the owners used it more. New roof in 2024. The third step creaks, and you will learn to skip it.', when: '12:30 pm', sky: '#BBD6E8', mapX: 180, mapY: 130},
  {id: 'queen', street: '9 Chapel Row', hood: 'Fern Hill', status: 'open', price: 940_000, beds: 5, baths: 3, feet: 2_910, text: 'The round room gets sun until eight in June.', when: '1:30 pm', sky: '#F2C9C2', mapX: 340, mapY: 130},
  {id: 'cottage', street: '210 Finch Lane', hood: 'Riverside', status: 'open', price: 412_000, beds: 2, baths: 1, feet: 980, text: 'Small, dry, and quiet. The garden came with a map.', when: '2:30 pm', sky: '#CBE0C6', mapX: 500, mapY: 270},
  {id: 'ranch', street: '77 Overlook Drive', hood: 'Riverside', status: 'active', price: 598_000, beds: 3, baths: 2, feet: 1_720, text: 'Built in 1961 and never improved, thank goodness.', when: 'Any weekday', sky: '#F4DDA6', mapX: 620, mapY: 200},
  {id: 'farm', street: '3 Mill Road', hood: 'Old Mill', status: 'active', price: 729_000, beds: 4, baths: 3, feet: 2_350, text: 'Two acres, one barn cat, no neighbors to the west.', when: 'Any weekday', sky: '#C6D3F0', mapX: 100, mapY: 340},
  {id: 'square', street: '15 Alder Street', hood: 'Fern Hill', status: 'sold', price: 655_000, beds: 4, baths: 2, feet: 1_980, text: 'Eleven people wanted it. A baker got it.', when: 'Sold in 6 days', sky: '#DCD6EC', mapX: 260, mapY: 60},
  {id: 'row', street: '122 Station Street', hood: 'Station', status: 'sold', price: 489_000, beds: 3, baths: 2, feet: 1_510, text: 'We turned down the first offer. The second was $24,000 better.', when: 'Sold in 11 days', sky: '#F0CDB0', mapX: 420, mapY: 340},
];
const STREET: [HouseId, number, number][] = [
  ['farm', 8, 0.86],
  ['cottage', 236, 0.74],
  ['craftsman', 430, 0.9],
  ['queen', 672, 1.06],
  ['square', 930, 0.88],
  ['row', 1136, 0.94],
  ['ranch', 1388, 0.8],
];
const homeOf = (id: HouseId) => HOMES.find(h => h.id === id) ?? HOMES[0];
const dollars = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;

type Condition = 'tired' | 'fine' | 'fresh';
const HOODS = [
  {id: 'fern', name: 'Fern Hill', foot: 398, sold: [['15 Alder Street', 655_000], ['31 Chapel Row', 812_000]]},
  {id: 'river', name: 'Riverside', foot: 352, sold: [['188 Finch Lane', 436_000], ['60 Overlook Drive', 571_000]]},
  {id: 'mill', name: 'Old Mill', foot: 306, sold: [['12 Mill Road', 640_000], ['8 Weir Lane', 402_000]]},
  {id: 'station', name: 'Station', foot: 324, sold: [['122 Station Street', 489_000], ['90 Station Street', 455_000]]},
] as const;
const CONDITIONS: Record<Condition, {factor: number; tip: string}> = {
  tired: {factor: 0.88, tip: 'Paint, the front step, and a plumber would cost about $9,000 and bring back three times that.'},
  fine: {factor: 1, tip: 'I would change nothing but the porch light. Buyers here like to do their own kitchens.'},
  fresh: {factor: 1.09, tip: 'Good. Keep the receipts, because the appraiser will ask for them.'},
};

// ============= THEME =============

const FACE = '"Avenir Next", Avenir, Figtree, "Nunito Sans", system-ui, sans-serif';

const theme = {
  '--font-family-body': FACE,
  '--color-accent': 'light-dark(#B3341F, #FFAE8F)',
  '--color-text-accent': 'light-dark(#A92E1A, #FFB99E)',
  '--color-on-accent': 'light-dark(#FFFFFF, #341006)',
  '--color-accent-muted': 'light-dark(rgba(179, 52, 31, 0.1), rgba(255, 174, 143, 0.16))',
  '--color-neutral': 'light-dark(rgba(43, 28, 58, 0.07), rgba(236, 230, 250, 0.11))',
  '--color-background-body': 'light-dark(#FFFFFF, #141021)',
  '--color-background-surface': 'light-dark(#FFFFFF, #3A3157)',
  '--color-background-card': 'light-dark(#FFFFFF, #211B33)',
  '--color-text-primary': 'light-dark(#2B1C3A, #F2EEFA)',
  '--color-text-secondary': 'light-dark(#645670, #B7AEC9)',
  '--color-border': 'light-dark(rgba(43, 28, 58, 0.17), rgba(236, 230, 250, 0.19))',
  '--color-track': 'light-dark(rgba(43, 28, 58, 0.2), rgba(236, 230, 250, 0.24))',
  '--size-element-md': '44px',
  '--size-element-lg': '52px',
  '--radius-element': '12px',
  '--text-body-size': '16px',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--dm-sky1': 'light-dark(#A9CBEA, #17143A)',
  '--dm-skym': 'light-dark(#DCE0F2, #2F2657)',
  '--dm-sky2': 'light-dark(#FBE3CF, #54406F)',
  '--dm-pane': 'light-dark(#8FB4C4, #FFD884)',
  '--dm-pane2': 'light-dark(#6E97AA, #F5B95A)',
  '--dm-grass': 'light-dark(#8FB46A, #27402F)',
  '--dm-grass2': 'light-dark(#7BA257, #1F3427)',
  '--dm-walk': 'light-dark(#EADFCF, #3A3350)',
  '--dm-road': 'light-dark(#6B6478, #1C1730)',
  '--dm-tree': 'light-dark(#5C8A4A, #1D3A30)',
  '--dm-moon': 'light-dark(#FFF6E0, #F6EDC9)',
  '--dm-wash': 'light-dark(#F3EFF9, #1B162B)',
  '--dm-map': 'light-dark(#E8E2F2, #251F39)',
  '--dm-mapway': 'light-dark(#FFFFFF, #40375C)',
  '--dm-river': 'light-dark(#A9CBEA, #2B4470)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const NARROW = '@media (max-width: 1099px)';

const s = stylex.create({
  root: {minHeight: '100dvh', width: '100%', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: FACE, fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1340, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},
  btn: {paddingInline: 22},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  hero: {position: 'relative', display: 'flex', flexDirection: 'column', minHeight: {default: 'min(100dvh, 860px)', [PHONE]: 0}, backgroundImage: 'linear-gradient(var(--dm-sky1), var(--dm-skym) 42%, var(--dm-sky2) 76%)', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 8, height: 80, width: '100%', boxSizing: 'border-box'},
  brand: {marginInlineEnd: 'auto', fontWeight: 700, fontSize: 22, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  heroWords: {width: '100%', boxSizing: 'border-box', textAlign: 'center', paddingBlock: {default: 'min(5dvh, 44px) 0', [PHONE]: '20px 0'}},
  h1: {marginBlock: 0, marginInline: 'auto', fontFamily: FACE, fontWeight: 700, fontSize: {default: 84, [NARROW]: 64, [PHONE]: 46}, lineHeight: {default: '84px', [NARROW]: '66px', [PHONE]: '48px'}, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 900},
  lede: {marginBlock: '18px 0', marginInline: 'auto', fontSize: {default: 21, [PHONE]: 18}, lineHeight: {default: '31px', [PHONE]: '27px'}, maxWidth: 560},
  streetScroll: {marginBlockStart: 'auto', overflowX: {default: 'hidden', [PHONE]: 'auto'}, scrollbarWidth: 'none'},
  street: {display: 'block', width: {default: '100%', [PHONE]: 1080}, minWidth: {default: 0, [NARROW]: 1080}, height: 'auto'},
  house: {cursor: 'pointer', outlineStyle: 'none', transitionProperty: 'transform', transitionDuration: '0.2s'},
  ring: {opacity: {default: 0, ':is(g:focus-visible *)': 1}},

  section: {paddingBlock: {default: 104, [PHONE]: 64}},
  h2: {margin: 0, fontFamily: FACE, fontWeight: 700, fontSize: {default: 54, [PHONE]: 37}, lineHeight: {default: '56px', [PHONE]: '40px'}, letterSpacing: '-0.04em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: FACE, fontWeight: 700, fontSize: 22, lineHeight: '28px', letterSpacing: '-0.02em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},
  listHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 36},

  homes: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 24, rowGap: 44},
  home: {display: 'flex', flexDirection: 'column', scrollMarginTop: 24},
  homeBig: {gridColumn: {default: 'span 2', [PHONE]: 'auto'}},
  picture: {display: 'block', width: '100%', height: 300, borderRadius: 18},
  homePrice: {marginBlock: '14px 0', fontWeight: 700, fontSize: 28, lineHeight: '34px', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  homeName: {fontWeight: 600},
  homeText: {marginBlock: '6px 14px'},
  homeFoot: {marginBlockStart: 'auto'},
  soldLine: {display: 'flex', alignItems: 'center', minHeight: 44, fontWeight: 600},

  washBand: {backgroundColor: 'var(--dm-wash)'},
  walk: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 64, [NARROW]: 36}, alignItems: 'start'},
  stops: {marginBlockStart: 28, display: 'flex', flexDirection: 'column'},
  tap: {appearance: 'none', borderWidth: 0, margin: 0, padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},
  stop: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr) 44px', columnGap: 12, alignItems: 'center', width: '100%', paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', lineHeight: '23px'},
  stopTime: {fontWeight: 700, fontSize: 18, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  tick: {width: 36, height: 36, borderRadius: 18, display: 'grid', placeItems: 'center', justifySelf: 'end', backgroundColor: 'var(--color-neutral)'},
  tickOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  map: {display: 'block', width: '100%', height: 'auto', borderRadius: 18},
  form: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, gap: 14, alignItems: 'start', marginBlockStart: 22},
  formBtn: {paddingInline: 24, marginBlockStart: {default: 26, [PHONE]: 0}},
  said: {marginBlock: '22px 0', fontSize: 19, lineHeight: '29px'},

  worth: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: {default: 72, [NARROW]: 36}, alignItems: 'center'},
  yours: {display: 'block', width: '100%', height: 'auto', borderRadius: 18},
  ask: {display: 'flex', flexDirection: 'column', gap: 24, marginBlockStart: 28},
  label: {display: 'block', marginBlockEnd: 8, fontSize: 16, fontWeight: 500, color: 'var(--color-text-secondary)'},
  range: {marginBlock: '30px 6px', fontWeight: 700, fontSize: {default: 50, [PHONE]: 35}, lineHeight: 1.1, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},

  dot: {display: 'grid', gridTemplateColumns: {default: '300px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 28, alignItems: 'center'},
  face: {display: 'block', width: {default: '100%', [PHONE]: 220}, height: 'auto', borderRadius: 18},
  about: {marginBlock: '18px 26px', maxWidth: 620, fontSize: 19, lineHeight: '30px'},
  footer: {paddingBlock: 36, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12},
});

// ============= HOUSES =============
// Each front elevation is 300 wide and stands on y 280.

/** A paint color that keeps its hue after dark. */
const tone = (color: string) => \`light-dark(\${color}, color-mix(in srgb, \${color} 46%, #17143A))\`;
const TRIM = tone('#FFF8EC');
const SHADOW = '#1A1030';

function Win({x, y, w, h, cols = 2, rows = 2, frame = TRIM}: {x: number; y: number; w: number; h: number; cols?: number; rows?: number; frame?: string}) {
  const bars = [
    ...Array.from({length: cols - 1}, (_, i) => \`M\${x + ((i + 1) * w) / cols} \${y} V\${y + h}\`),
    ...Array.from({length: rows - 1}, (_, i) => \`M\${x} \${y + ((i + 1) * h) / rows} H\${x + w}\`),
  ].join(' ');
  return (
    <g>
      <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} fill={frame} />
      <rect x={x} y={y} width={w} height={h} fill="var(--dm-pane)" />
      <path d={\`M\${x} \${y + h} L\${x + w} \${y} V\${y + h}Z\`} fill="var(--dm-pane2)" opacity="0.55" />
      <path d={bars} stroke={frame} strokeWidth="2.4" />
      <rect x={x - 6} y={y + h + 3} width={w + 12} height="4" fill={frame} />
    </g>
  );
}

function Door({x, y, w = 28, h = 58, color}: {x: number; y: number; w?: number; h?: number; color: string}) {
  return (
    <g>
      <rect x={x - 4} y={y - 4} width={w + 8} height={h + 4} fill={TRIM} />
      <rect x={x} y={y} width={w} height={h} fill={tone(color)} />
      <rect x={x + 5} y={y + 6} width={w - 10} height="16" fill="var(--dm-pane)" />
      <circle cx={x + w - 6} cy={y + h * 0.58} r="2.2" fill="#E9C46A" />
    </g>
  );
}

function Lines({x, y, w, h, gap}: {x: number; y: number; w: number; h: number; gap: number}) {
  const d = Array.from({length: Math.floor(h / gap)}, (_, i) => \`M\${x} \${y + (i + 1) * gap} H\${x + w}\`).join(' ');
  return <path d={d} stroke={SHADOW} strokeOpacity="0.13" strokeWidth="1.5" />;
}

function Bush({x, r, c = 'var(--dm-tree)'}: {x: number; r: number; c?: string}) {
  return <path d={\`M\${x - r} 280 Q\${x - r * 1.1} \${280 - r} \${x - r * 0.4} \${280 - r * 0.95} Q\${x} \${280 - r * 1.5} \${x + r * 0.45} \${280 - r * 0.9} Q\${x + r * 1.15} \${280 - r * 0.8} \${x + r} 280Z\`} fill={c} />;
}

const HOUSES: Record<HouseId, ReactNode> = {
  craftsman: (
    <g>
      <rect x="222" y="62" width="24" height="60" fill={tone('#9C4A34')} />
      <path d="M46 140 H254 V280 H46Z" fill={tone('#6F8F86')} />
      <Lines x={46} y={140} w={208} h={136} gap={10} />
      <path d="M10 146 L150 52 L290 146 L282 156 L150 70 L18 156Z" fill={tone('#4B3A44')} />
      <path d="M46 146 L150 74 L254 146Z" fill={tone('#87A59B')} />
      <Win x={124} y={104} w={52} h={30} cols={3} rows={1} />
      <path d="M22 182 H278 L262 162 H38Z" fill={tone('#4B3A44')} />
      <path d="M22 182 H278 V194 H22Z" fill={TRIM} />
      <path d="M46 194 H254 V280 H46Z" fill={SHADOW} opacity="0.2" />
      <Win x={66} y={206} w={46} h={34} cols={3} rows={1} />
      <Win x={190} y={206} w={46} h={34} cols={3} rows={1} />
      <Door x={136} y={206} w={30} h={62} color="#C9572F" />
      {[36, 112, 172, 248].map(x => (
        <g key={x}>
          <path d={\`M\${x} 194 h16 l5 52 h-26Z\`} fill={TRIM} />
          <rect x={x - 7} y="246" width="30" height="34" fill={tone('#9C4A34')} />
        </g>
      ))}
      <path d="M56 250 H110 M192 250 H246 M56 266 H110 M192 266 H246" stroke={TRIM} strokeWidth="4" />
      <path d="M126 268 H176 V274 H182 V280 H120 V274 H126Z" fill={tone('#C9BBA8')} />
      <Bush x={22} r={18} />
      <Bush x={280} r={15} />
    </g>
  ),
  queen: (
    <g>
      <rect x="196" y="22" width="20" height="60" fill={tone('#8E3F33')} />
      <path d="M96 108 H270 V280 H96Z" fill={tone('#C56C78')} />
      <Lines x={96} y={108} w={174} h={168} gap={9} />
      <path d="M88 112 L176 26 L280 112Z" fill={tone('#4A3357')} />
      <path d="M130 112 L176 62 L226 112Z" fill={tone('#E7A6A2')} />
      <path d="M130 112 L176 62 L226 112" fill="none" stroke={TRIM} strokeWidth="6" />
      <Win x={164} y={84} w={24} h={24} cols={1} rows={1} />
      <path d="M36 92 H112 V280 H36Z" fill={tone('#D98289')} />
      <path d="M88 92 H112 V280 H88Z" fill={SHADOW} opacity="0.12" />
      <Lines x={36} y={92} w={76} h={186} gap={9} />
      <path d="M28 96 L74 6 L120 96Z" fill={tone('#4A3357')} />
      <path d="M74 6 V-14" stroke={tone('#E9C46A')} strokeWidth="4" />
      <path d="M28 92 H120 V100 H28Z M34 168 H114 V176 H34Z" fill={TRIM} />
      <Win x={46} y={112} w={16} h={42} cols={1} />
      <Win x={84} y={112} w={16} h={42} cols={1} />
      <Win x={46} y={190} w={16} h={48} cols={1} />
      <Win x={84} y={190} w={16} h={48} cols={1} />
      <Win x={142} y={126} w={26} h={40} cols={1} />
      <Win x={210} y={126} w={26} h={40} cols={1} />
      <path d="M118 190 H284 L276 178 H122Z" fill={tone('#4A3357')} />
      <path d="M118 190 H284 V198 H118Z" fill={TRIM} />
      <path d="M118 198 H280 V280 H118Z" fill={SHADOW} opacity="0.18" />
      <Door x={186} y={208} w={28} h={60} color="#2F6F6B" />
      <Win x={136} y={212} w={26} h={36} cols={1} />
      <Win x={238} y={212} w={26} h={36} cols={1} />
      {[122, 170, 224, 274].map(x => (
        <g key={x}>
          <rect x={x} y="198" width="6" height="82" fill={TRIM} />
          <path d={\`M\${x - 9} 198 Q\${x + 3} 214 \${x + 15} 198Z\`} fill={TRIM} />
        </g>
      ))}
      <path d="M128 256 H170 M230 256 H276" stroke={TRIM} strokeWidth="4" />
      {[134, 142, 150, 158, 236, 244, 252, 260, 268].map(x => (
        <path key={x} d={\`M\${x} 256 V280\`} stroke={TRIM} strokeWidth="2.4" />
      ))}
      <path d="M176 268 H226 V274 H232 V280 H170 V274 H176Z" fill={tone('#D8C9C2')} />
      <Bush x={24} r={17} />
      <Bush x={288} r={14} c={tone('#B24D74')} />
    </g>
  ),
  square: (
    <g>
      <rect x="218" y="40" width="26" height="64" fill={tone('#7E3324')} />
      <path d="M40 104 H260 V280 H40Z" fill={tone('#A9503A')} />
      <Lines x={40} y={104} w={220} h={172} gap={6} />
      <path d="M22 108 L92 52 H208 L278 108Z" fill={tone('#3E4657')} />
      <path d="M22 104 H278 V114 H22Z" fill={TRIM} />
      <path d="M112 88 V68 L150 46 L188 68 V88Z" fill={tone('#A9503A')} />
      <path d="M104 72 L150 40 L196 72 L190 76 L150 50 L110 76Z" fill={tone('#2D3443')} />
      <Win x={132} y={64} w={36} h={20} cols={3} rows={1} />
      <Win x={64} y={130} w={36} h={40} />
      <Win x={132} y={130} w={36} h={40} />
      <Win x={200} y={130} w={36} h={40} />
      <path d="M30 196 H270 V206 H30Z" fill={TRIM} />
      <path d="M34 196 L46 184 H254 L266 196Z" fill={tone('#3E4657')} />
      <path d="M40 206 H260 V280 H40Z" fill={SHADOW} opacity="0.2" />
      <Win x={64} y={218} w={40} h={36} />
      <Win x={196} y={218} w={40} h={36} />
      <Door x={135} y={214} w={30} h={58} color="#1F4E5F" />
      {[36, 110, 178, 252].map(x => (
        <rect key={x} x={x} y="206" width="12" height="74" fill={TRIM} />
      ))}
      <path d="M124 272 H176 V280 H124Z" fill={tone('#D5CCC0')} />
      <Bush x={76} r={20} />
      <Bush x={224} r={20} />
    </g>
  ),
  cottage: (
    <g>
      <rect x="58" y="92" width="26" height="80" fill={tone('#9A8C80')} />
      <path d="M44 186 H256 V280 H44Z" fill={tone('#F5EFE2')} />
      <Lines x={44} y={186} w={212} h={92} gap={8} />
      <path d="M28 194 L80 110 H220 L272 194Z" fill={tone('#6B7C6A')} />
      <path d="M36 180 H264 M46 164 H254 M56 148 H244 M66 132 H234" stroke={SHADOW} strokeOpacity="0.2" strokeWidth="2" />
      {[96, 176].map(x => (
        <g key={x}>
          <path d={\`M\${x} 172 V146 L\${x + 14} 130 L\${x + 28} 146 V172Z\`} fill={tone('#F5EFE2')} />
          <path d={\`M\${x - 6} 148 L\${x + 14} 124 L\${x + 34} 148 L\${x + 30} 152 L\${x + 14} 132 L\${x - 2} 152Z\`} fill={tone('#4F5E50')} />
          <Win x={x + 7} y={148} w={14} h={18} cols={1} />
        </g>
      ))}
      <Win x={70} y={212} w={36} h={34} />
      <Win x={194} y={212} w={36} h={34} />
      {[58, 112, 182, 236].map(x => (
        <rect key={x} x={x} y="208" width="9" height="42" fill={tone('#3E6F9A')} />
      ))}
      <path d="M126 206 Q150 178 174 206Z" fill={tone('#6B7C6A')} />
      <Door x={135} y={212} w={30} h={60} color="#3E6F9A" />
      <path d="M126 272 H174 V280 H126Z" fill={tone('#CFC4B4')} />
      <path d="M66 256 h44 v8 h-44Z M190 256 h44 v8 h-44Z" fill={tone('#A9714A')} />
      {[72, 84, 96, 104, 196, 208, 220, 230].map((x, i) => (
        <circle key={x} cx={x} cy="253" r="5" fill={tone(i % 2 ? '#E2664F' : '#F2B84B')} />
      ))}
      <Bush x={34} r={20} />
      <Bush x={266} r={22} />
      <path d="M0 280 V256 M12 280 V256 M-6 264 H20" stroke={TRIM} strokeWidth="4" />
    </g>
  ),
  ranch: (
    <g>
      <path d="M4 196 H296 V280 H4Z" fill={tone('#E9DCC5')} />
      <path d="M4 196 H96 V280 H4Z" fill={tone('#B7623C')} />
      <path d="M12 196 V280 M24 196 V280 M36 196 V280 M48 196 V280 M60 196 V280 M72 196 V280 M84 196 V280" stroke={SHADOW} strokeOpacity="0.2" strokeWidth="2" />
      <path d="M-14 158 L126 190 L314 150 L316 164 L126 206 L-12 172Z" fill={tone('#3D4B52')} />
      <path d="M126 206 L296 169 V200 H126Z" fill="var(--dm-pane)" />
      <path d="M126 206 L296 169 V200 H126Z" fill="var(--dm-pane2)" opacity="0.4" />
      <path d="M170 196 V202 M214 187 V202 M256 178 V202" stroke={tone('#3D4B52')} strokeWidth="4" />
      <rect x="126" y="204" width="118" height="72" fill="var(--dm-pane)" />
      <path d="M126 276 L200 204 H244 V276Z" fill="var(--dm-pane2)" opacity="0.5" />
      <path d="M126 204 H244 V276 H126Z M165 204 V276 M205 204 V276" fill="none" stroke={tone('#3D4B52')} strokeWidth="4" />
      <Door x={256} y={212} w={28} h={64} color="#E0A03A" />
      <rect x="100" y="196" width="22" height="84" fill={tone('#8C8478')} />
      <Lines x={100} y={196} w={22} h={80} gap={12} />
      {[0, 1, 2, 3].map(i => (
        <circle key={i} cx={24 + i * 17} cy="236" r="7" fill="none" stroke={tone('#F5E4C6')} strokeWidth="3" />
      ))}
      <path d="M244 276 H296 V280 H244Z" fill={tone('#D5CCC0')} />
      <path d="M150 280 Q146 250 152 244 M160 280 Q164 246 172 242 M140 280 Q130 258 132 250" stroke={tone('#4F7F58')} strokeWidth="6" strokeLinecap="round" fill="none" />
    </g>
  ),
  row: (
    <g>
      <path d="M70 34 H230 V280 H70Z" fill={tone('#8C5B4A')} />
      <Lines x={70} y={44} w={160} h={230} gap={13} />
      <path d="M58 22 H242 V34 H58Z M64 34 H236 V44 H64Z" fill={tone('#5A372E')} />
      {[74, 100, 126, 152, 178, 204].map(x => (
        <path key={x} d={\`M\${x} 34 h14 v12 q-7 8 -14 0Z\`} fill={tone('#5A372E')} />
      ))}
      {[86, 138, 190].map(x => (
        <g key={x}>
          <path d={\`M\${x - 7} 62 h38 v-7 h-38Z\`} fill={tone('#D9B89A')} />
          <Win x={x} y={68} w={24} h={46} cols={1} frame={tone('#5A372E')} />
          <path d={\`M\${x - 7} 136 h38 v-7 h-38Z\`} fill={tone('#D9B89A')} />
          <Win x={x} y={142} w={24} h={46} cols={1} frame={tone('#5A372E')} />
        </g>
      ))}
      <Win x={138} y={212} w={24} h={36} cols={1} frame={tone('#5A372E')} />
      <Win x={190} y={212} w={24} h={36} cols={1} frame={tone('#5A372E')} />
      <path d="M78 212 Q100 190 122 212 V250 H78Z" fill={tone('#D9B89A')} />
      <Door x={86} y={210} w={28} h={40} color="#27475A" />
      <path d="M76 250 H124 V258 H132 V266 H140 V273 H148 V280 H76Z" fill={tone('#C9A98C')} />
      <path d="M72 250 V226 M128 252 L152 278 V256 L128 230" stroke={tone('#2B1C3A')} strokeWidth="4" fill="none" />
      <path d="M160 280 V262 H226 V280 M171 280 V262 M182 280 V262 M193 280 V262 M204 280 V262 M215 280 V262" stroke={tone('#2B1C3A')} strokeWidth="3" fill="none" />
    </g>
  ),
  farm: (
    <g>
      <path d="M36 142 H264 V280 H36Z" fill={tone('#FBF7EE')} />
      <path d="M22 148 L74 90 H226 L278 148Z" fill={tone('#474B55')} />
      <path d="M56 280 V120 L98 68 L140 120 V280Z" fill={tone('#FFFDF6')} />
      <path d="M46 126 L98 58 L150 126 L142 132 L98 74 L54 132Z" fill={tone('#474B55')} />
      <path d="M46 160 V280 M66 118 V280 M78 104 V280 M118 104 V280 M130 118 V280 M156 150 V280 M172 150 V280 M188 150 V280 M204 150 V280 M220 150 V280 M236 150 V280 M252 150 V280" stroke={SHADOW} strokeOpacity="0.1" strokeWidth="2" />
      <Win x={84} y={122} w={28} h={40} frame={tone('#33363F')} />
      <Win x={170} y={158} w={24} h={26} cols={1} frame={tone('#33363F')} />
      <Win x={216} y={158} w={24} h={26} cols={1} frame={tone('#33363F')} />
      <path d="M140 206 H276 L262 192 H140Z" fill={tone('#8E5A3C')} />
      <path d="M140 206 H272 V280 H140Z" fill={SHADOW} opacity="0.14" />
      <Win x={76} y={204} w={44} h={42} cols={3} frame={tone('#33363F')} />
      <Win x={212} y={218} w={34} h={34} frame={tone('#33363F')} />
      <Door x={160} y={216} w={28} h={58} color="#B3341F" />
      {[142, 200, 262].map(x => (
        <rect key={x} x={x} y="206" width="7" height="74" fill={TRIM} />
      ))}
      <path d="M150 274 H200 V280 H150Z" fill={tone('#C9BBA8')} />
      <Bush x={42} r={16} />
      <Bush x={250} r={13} />
    </g>
  ),
};

/** The board in the front yard says what a badge would say. */
function YardSign({x, status, k = 1}: {x: number; status: Status; k?: number}) {
  const words = status === 'sold' ? 'Sold' : status === 'open' ? 'Open Sunday' : 'For sale';
  const w = status === 'open' ? 104 : status === 'sold' ? 54 : 76;
  return (
    <g transform={\`translate(\${x} 292) scale(\${k})\`}>
      <path d={\`M0 0 V-52\`} stroke={tone('#FFF8EC')} strokeWidth="6" />
      <rect x={-w / 2} y="-66" width={w} height="32" rx="4" fill={status === 'sold' ? '#2B1C3A' : status === 'open' ? '#FFD25E' : '#B3341F'} />
      <text y="-44" textAnchor="middle" fontSize="16" fontWeight="700" fill={status === 'open' ? '#2B1C3A' : '#FFFFFF'}>
        {words}
      </text>
    </g>
  );
}

function Street({onPick}: {onPick: (id: HouseId) => void}) {
  return (
    <svg viewBox="0 0 1660 446" role="group" aria-label="Seven houses on one street. Choose one to read about it." {...stylex.props(s.street)}>
      <circle cx="1466" cy="70" r="36" fill="var(--dm-moon)" />
      <path d="M0 250 Q160 170 320 214 T640 190 T980 206 T1300 180 T1660 214 V330 H0Z" fill="var(--dm-tree)" opacity="0.4" />
      {[214, 418, 646, 930, 1150, 1376].map((x, i) => (
        <g key={x}>
          <path d={\`M\${x} 316 V\${214 + (i % 3) * 14}\`} stroke={tone('#6B4A3A')} strokeWidth="9" />
          <path d={\`M\${x - 36} \${236 + (i % 3) * 12} Q\${x - 50} \${180 + (i % 3) * 12} \${x - 14} \${168 + (i % 3) * 12} Q\${x + 6} \${136 + (i % 3) * 12} \${x + 26} \${170 + (i % 3) * 12} Q\${x + 54} \${190 + (i % 3) * 12} \${x + 34} \${236 + (i % 3) * 12} Q\${x} \${258 + (i % 3) * 12} \${x - 36} \${236 + (i % 3) * 12}Z\`} fill="var(--dm-tree)" />
        </g>
      ))}
      <rect y="314" width="1660" height="86" fill="var(--dm-grass)" />
      <rect y="346" width="1660" height="54" fill="var(--dm-grass2)" opacity="0.6" />
      {STREET.map(([id, x, k]) => {
        const home = homeOf(id);
        return (
          <g
            key={id}
            role="button"
            tabIndex={0}
            aria-label={\`\${home.street}, \${dollars(home.price)}\`}
            onClick={() => onPick(id)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPick(id);
              }
            }}
            {...stylex.props(s.house)}>
            <g transform={\`translate(\${x} \${320 - 280 * k}) scale(\${k})\`}>
              <rect x="-6" y="0" width="312" height="296" rx="16" fill="none" stroke="var(--color-text-primary)" strokeWidth="5" {...stylex.props(s.ring)} />
              {HOUSES[id]}
            </g>
          </g>
        );
      })}
      {STREET.map(([id, x, k]) => (
        <g key={id} transform="translate(0 100)" pointerEvents="none">
          <YardSign x={x + 210 * k} status={homeOf(id).status} k={1.1} />
        </g>
      ))}
      <rect y="396" width="1660" height="20" fill="var(--dm-walk)" />
      <rect y="416" width="1660" height="30" fill="var(--dm-road)" />
      <g transform="translate(486 411)">
        <path d="M-14 0 L-6 -30 L6 -2 M-4 -30 L-2 -58" stroke={tone('#2B1C3A')} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M-16 -28 Q-18 -66 -2 -70 Q14 -66 14 -28Z" fill={tone('#B3341F')} />
        <circle cy="-82" r="11" fill={tone('#D9A078')} />
        <path d="M-13 -80 Q-14 -98 2 -96 Q14 -94 12 -80 Q2 -90 -13 -80Z" fill={tone('#8E8A92')} />
        <path d="M10 -56 L28 -40" stroke={tone('#B3341F')} strokeWidth="8" strokeLinecap="round" />
        <path d="M28 -40 Q50 -34 66 -22" stroke={tone('#2B1C3A')} strokeWidth="2" fill="none" />
        <path d="M62 -22 h30 l10 -10 6 4 -4 10 -10 4 v14 h-6 v-10 h-18 v10 h-6Z" fill={tone('#F5EFE2')} />
      </g>
    </svg>
  );
}

function HomePicture({home}: {home: Home}) {
  return (
    <svg viewBox="0 0 340 330" preserveAspectRatio="xMidYMax meet" role="img" aria-label={\`Front of \${home.street}\`} style={{backgroundColor: tone(home.sky)}} {...stylex.props(s.picture)}>
      <rect x="-400" y="296" width="1140" height="34" fill="var(--dm-grass)" />
      <rect x="-400" y="318" width="1140" height="12" fill="var(--dm-walk)" />
      <g transform="translate(20 18)">{HOUSES[home.id]}</g>
      <g transform="translate(0 24)">
        <YardSign x={home.id === 'row' ? 268 : 282} status={home.status} k={0.9} />
      </g>
    </svg>
  );
}

// ============= MAP =============

function WalkMap({stops}: {stops: Home[]}) {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const route = stops
    .map((home, i) => {
      const last = stops[i - 1];
      return last ? \`H\${home.mapX} V\${home.mapY}\` : \`M400 200 H\${home.mapX} V\${home.mapY}\`;
    })
    .join(' ');
  return (
    <svg viewBox="0 0 720 420" role="img" aria-label={stops.length ? \`Walking route: \${stops.map(h => h.street).join(', then ')}\` : 'Map of the neighborhood'} {...stylex.props(s.map)}>
      <rect width="720" height="420" fill="var(--dm-map)" />
      <path d="M720 40 Q650 70 660 140 T690 250 Q680 330 580 360 T440 420 H720Z" fill="var(--dm-river)" />
      <path d="M30 170 H152 V240 H30Z M368 226 H470 V300 H368Z" fill="var(--dm-grass)" opacity="0.7" />
      {[[52, 190], [80, 218], [118, 196], [134, 224], [388, 246], [420, 278], [450, 250]].map(([x, y]) => (
        <circle key={\`\${x}\`} cx={x} cy={y} r="9" fill="var(--dm-tree)" />
      ))}
      <path d="M0 60 H560 M0 130 H600 M0 200 H660 M160 270 H590 M0 340 H500 M100 0 V420 M180 0 V340 M260 0 V420 M340 0 V420 M500 0 V390 M620 60 V210" stroke="var(--dm-mapway)" strokeWidth="13" fill="none" />
      <g fontSize={isPhone ? 27 : 15} fontWeight="600" fill="var(--color-text-secondary)">
        <text x="14" y="122">Alder Street</text>
        <text x="392" y="122">Chapel Row</text>
        <text x="274" y={isPhone ? 304 : 292}>Finch Lane</text>
        <text x="590" y="336" fill="var(--color-text-primary)">The river</text>
      </g>
      {route && <path d={route} stroke="var(--color-accent)" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="2 13" fill="none" />}
      <g transform="translate(400 200)">
        <circle r="15" fill="var(--color-text-primary)" />
        <path d="M-6 -4 H5 V1 Q5 6 -0.5 6 Q-6 6 -6 1Z M5 -3 Q10 -2 5 3" fill="none" stroke="var(--color-background-body)" strokeWidth="2.4" />
        <text x="22" y="-12" fontSize={isPhone ? 30 : 17} fontWeight="700" fill="var(--color-text-primary)">
          {isPhone ? 'Start here' : 'Start here, coffee is on me'}
        </text>
      </g>
      {HOMES.filter(h => h.status === 'open').map(home => {
        const n = stops.findIndex(x => x.id === home.id);
        const isOn = n >= 0;
        return (
          <g key={home.id} transform={\`translate(\${home.mapX} \${home.mapY})\`}>
            <path d="M-19 8 V-10 L0 -26 L19 -10 V8Z" fill={isOn ? 'var(--color-accent)' : 'var(--color-background-body)'} stroke="var(--color-accent)" strokeWidth="3" strokeLinejoin="round" />
            <text y="4" textAnchor="middle" fontSize="16" fontWeight="700" fill={isOn ? 'var(--color-on-accent)' : 'var(--color-text-accent)'}>
              {isOn ? n + 1 : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** A plain house that grows, gains a floor, and shows its condition. */
function YourHouse({feet, condition}: {feet: number; condition: Condition}) {
  const w = 220 + ((feet - 700) / 2_900) * 170;
  const hasUpstairs = feet >= 1_700;
  const left = 300 - w / 2;
  const top = hasUpstairs ? 126 : 206;
  const wall = condition === 'tired' ? '#C9BFA9' : condition === 'fine' ? '#8FA9C4' : '#F0B95A';
  const columns = w > 330 ? 5 : w > 270 ? 4 : 3;
  const spots = Array.from({length: columns}, (_, i) => left + (w / columns) * (i + 0.5));
  const doorAt = Math.floor(columns / 2);
  return (
    <svg viewBox="0 0 600 380" role="img" aria-label={\`A \${hasUpstairs ? 'two' : 'one'} floor house of \${feet} square feet\`} {...stylex.props(s.yours)}>
      <rect width="600" height="380" fill={tone('#CFE0EE')} />
      <circle cx="510" cy="64" r="28" fill="var(--dm-moon)" />
      <path d="M0 250 Q120 200 260 236 T600 220 V310 H0Z" fill="var(--dm-tree)" opacity="0.35" />
      <rect y="298" width="600" height="82" fill="var(--dm-grass)" />
      <path d={\`M\${spots[doorAt] - 18} 304 H\${spots[doorAt] + 18} L\${spots[doorAt] + 52} 380 H\${spots[doorAt] - 52}Z\`} fill="var(--dm-walk)" />
      <rect x={left + w * 0.74} y={top - 84} width="26" height="70" fill={tone('#9C4A34')} />
      <rect x={left} y={top} width={w} height={304 - top} fill={tone(wall)} style={{transition: 'all 0.3s'}} />
      <Lines x={left} y={top} w={w} h={300 - top} gap={11} />
      <path d={\`M\${left - 20} \${top + 4} L\${left + 46} \${top - 66} H\${left + w - 46} L\${left + w + 20} \${top + 4}Z\`} fill={tone(condition === 'tired' ? '#7E7468' : '#3E4657')} />
      {condition === 'tired' && <path d={\`M\${left + 70} \${top - 40} l34 -6 6 24 -36 8Z\`} fill={tone('#5C6E9A')} />}
      <path d={\`M\${left - 20} \${top} H\${left + w + 20} v9 H\${left - 20}Z\`} fill={TRIM} />
      {hasUpstairs && spots.map(x => <Win key={x} x={x - 16} y={top + 30} w={32} h={38} />)}
      {spots.map((x, i) => (i === doorAt ? <Door key={x} x={x - 17} y={236} w={34} h={68} color={condition === 'tired' ? '#8A7A6A' : '#B3341F'} /> : <Win key={x} x={x - 17} y={232} w={34} h={38} />))}
      {condition === 'tired' && (
        <>
          <path d={\`M\${left + 16} 306 q-6 -24 -14 -30 M\${left + 26} 306 q2 -26 10 -34 M\${left + w - 24} 306 q-4 -22 -12 -28 M\${left + w - 12} 306 q4 -24 14 -28\`} stroke={tone('#6E8A3E')} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d={\`M\${left + w - 40} \${top + 9} l-8 60\`} stroke={TRIM} strokeWidth="6" />
        </>
      )}
      {condition === 'fresh' && (
        <g>
          {[left + 12, left + 34, left + w - 34, left + w - 12].map((x, i) => (
            <g key={x}>
              <path d={\`M\${x} 308 V288\`} stroke={tone('#4F7F58')} strokeWidth="4" />
              <circle cx={x} cy="284" r="9" fill={tone(i % 2 ? '#E2664F' : '#FFFFFF')} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

function DotPortrait() {
  return (
    <svg viewBox="0 0 300 340" role="img" aria-label="Portrait of Dot Marchetti with her dog, Clause" {...stylex.props(s.face)}>
      <rect width="300" height="340" fill={tone('#FFD25E')} />
      <path d="M0 250 Q80 210 160 236 T300 220 V340 H0Z" fill={tone('#F2B84B')} />
      <path d="M44 340 Q50 256 126 240 H176 Q252 256 258 340Z" fill={tone('#B3341F')} />
      <path d="M128 196 H174 V246 Q151 268 128 246Z" fill="#CC9069" />
      <path d="M100 128 Q100 66 151 66 Q202 66 202 128 Q202 186 151 214 Q100 186 100 128Z" fill="#DBA47D" />
      <path d="M94 150 Q78 54 152 48 Q226 50 210 148 Q206 108 172 92 Q132 104 94 150Z" fill="#8E8A92" />
      <path d="M94 146 Q80 176 98 196 Q106 170 100 140Z M210 146 Q222 176 204 196 Q196 170 202 140Z" fill="#7A7680" />
      <path d="M118 122 q12 -8 24 -1 M162 121 q12 -7 24 1" stroke="#6A6670" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M110 128 h36 v24 q-18 10 -36 0Z M158 128 h36 v24 q-18 10 -36 0Z M146 134 h12" fill="none" stroke="#2B1C3A" strokeWidth="4.5" />
      <circle cx="129" cy="139" r="4" fill="#2B1C3A" />
      <circle cx="176" cy="139" r="4" fill="#2B1C3A" />
      <path d="M152 142 Q160 160 148 163" stroke="#8C5237" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M126 176 Q152 188 178 175 Q172 199 151 200 Q132 199 126 176Z" fill="#8C2F22" />
      <path d="M131 179 Q152 187 173 178 L170 185 Q152 191 134 186Z" fill="#FFFFFF" />
      <path d="M178 340 Q170 282 198 268 L190 236 L212 252 H238 L260 234 L254 270 Q282 288 272 340Z" fill="#F5EFE2" />
      <path d="M238 252 L260 234 L254 270 Q246 262 238 252Z" fill="#8E5A3C" />
      <circle cx="212" cy="276" r="4.4" fill="#2B1C3A" />
      <circle cx="240" cy="276" r="4.4" fill="#2B1C3A" />
      <path d="M218 290 h16 l-8 9Z" fill="#2B1C3A" />
      <path d="M226 299 V306 M216 308 Q226 316 236 308" stroke="#2B1C3A" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function SmbRealEstateAgent() {
  const [filter, setFilter] = useState<'all' | 'sale' | 'open' | 'sold'>('all');
  const [picked, setPicked] = useState<HouseId[]>(['craftsman']);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isTried, setTried] = useState(false);
  const [isSent, setSent] = useState(false);
  const [hoodId, setHoodId] = useState<string>('fern');
  const [feet, setFeet] = useState(1_800);
  const [condition, setCondition] = useState<Condition>('fine');
  const listRef = useRef<HTMLElement>(null);
  const walkRef = useRef<HTMLElement>(null);
  const worthRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Partial<Record<HouseId, HTMLElement | null>>>({});
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  const shown = HOMES.filter(h => (filter === 'all' ? true : filter === 'sale' ? h.status !== 'sold' : h.status === filter));
  const stops = HOMES.filter(h => h.status === 'open' && picked.includes(h.id));
  const visits = HOMES.filter(h => h.status === 'active' && picked.includes(h.id));
  const toggle = (id: HouseId) => {
    setSent(false);
    setPicked(before => (before.includes(id) ? before.filter(x => x !== id) : [...before, id]));
  };
  const openFromStreet = (id: HouseId) => {
    setFilter('all');
    window.setTimeout(() => cardRefs.current[id]?.scrollIntoView({behavior: 'smooth', block: 'center'}), 30);
  };
  const send = () => {
    setTried(true);
    if (name.trim() && phone.trim() && picked.length > 0) setSent(true);
  };

  const hood = HOODS.find(h => h.id === hoodId) ?? HOODS[0];
  const middle = feet * hood.foot * CONDITIONS[condition].factor;
  const low = Math.round((middle * 0.96) / 1_000) * 1_000;
  const high = Math.round((middle * 1.04) / 1_000) * 1_000;
  const plan = [stops.length ? \`\${stops.length} open \${stops.length === 1 ? 'house' : 'houses'} on Sunday, starting at \${stops[0].when}\` : '', visits.length ? \`a private look at \${visits.map(h => h.street).join(' and ')}\` : ''].filter(Boolean).join(', and ');

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <section {...stylex.props(s.hero)}>
        <header {...stylex.props(s.wrap, s.header)}>
          <span {...stylex.props(s.brand)}>Dot Marchetti</span>
          <Button variant="ghost" xstyle={s.hideOnPhone} label="Houses" onClick={() => go(listRef)} />
          <Button variant="ghost" xstyle={s.hideOnPhone} label="Sunday" onClick={() => go(walkRef)} />
          <Button variant="primary" xstyle={s.btn} label="What is mine worth?" onClick={() => go(worthRef)} />
        </header>
        <div {...stylex.props(s.wrap, s.heroWords)}>
          <h1 {...stylex.props(s.h1)}>I only sell houses I can walk to</h1>
          <p {...stylex.props(s.lede)}>Four neighborhoods, twenty-two years, one dog. Pick a house and I will tell you what is wrong with it too.</p>
        </div>
        <div {...stylex.props(s.streetScroll)}>
          <Street onPick={openFromStreet} />
        </div>
      </section>

      <main>
        <section ref={listRef} {...stylex.props(s.wrap, s.section)}>
          <div {...stylex.props(s.listHead)}>
            <h2 {...stylex.props(s.h2)}>On the street this week</h2>
            <SegmentedControl label="Show" value={filter} onChange={value => setFilter(value as typeof filter)}>
              <SegmentedControlItem value="all" label="All" />
              <SegmentedControlItem value="sale" label="For sale" />
              <SegmentedControlItem value="open" label="Open" />
              <SegmentedControlItem value="sold" label="Sold" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.homes)}>
            {shown.map((home, i) => {
              const isOn = picked.includes(home.id);
              const isBig = i === 0;
              return (
                <article
                  key={home.id}
                  ref={el => {
                    cardRefs.current[home.id] = el;
                  }}
                  {...stylex.props(s.home, isBig && s.homeBig)}>
                  <HomePicture home={home} />
                  <p {...stylex.props(s.homePrice)}>{dollars(home.price)}</p>
                  <span {...stylex.props(s.homeName)}>
                    {home.street}, {home.hood}
                  </span>
                  <span {...stylex.props(s.quiet)}>
                    {home.beds} beds, {home.baths} {home.baths === 1 ? 'bath' : 'baths'}, {home.feet.toLocaleString('en-US')} sq ft
                  </span>
                  <p {...stylex.props(s.quiet, s.homeText)}>{home.text}</p>
                  <div {...stylex.props(s.homeFoot)}>
                    {home.status === 'sold' ? (
                      <span {...stylex.props(s.soldLine)}>{home.when}</span>
                    ) : (
                      <Button variant={isOn ? 'secondary' : 'primary'} xstyle={s.btn} label={\`\${isOn ? 'Remove' : 'Add'} \${home.street}\`} icon={isOn ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} onClick={() => toggle(home.id)}>
                        {home.status === 'open' ? (isOn ? \`Sunday at \${home.when}\` : 'Save me a spot') : isOn ? 'I asked to see it' : 'Ask to see it'}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section ref={walkRef} {...stylex.props(s.washBand)}>
          <div {...stylex.props(s.wrap, s.section, s.walk)}>
            <div>
              <h2 {...stylex.props(s.h2)}>Walk three houses with me on Sunday</h2>
              <p {...stylex.props(s.quiet)} style={{marginTop: 14}}>
                January 10, rain or not. The whole loop is 1.2 miles.
              </p>
              <div {...stylex.props(s.stops)}>
                {HOMES.filter(h => h.status === 'open').map(home => {
                  const isOn = picked.includes(home.id);
                  return (
                    <button key={home.id} type="button" aria-pressed={isOn} onClick={() => toggle(home.id)} {...stylex.props(s.tap, s.stop)}>
                      <span {...stylex.props(s.stopTime)}>{home.when}</span>
                      <span>
                        <strong>{home.street}</strong>
                        <br />
                        <span {...stylex.props(s.quiet)}>
                          {dollars(home.price)}, {home.beds} beds
                        </span>
                      </span>
                      <span {...stylex.props(s.tick, isOn && s.tickOn)}>
                        <Icon icon={isOn ? CheckIcon : PlusIcon} size="sm" color="inherit" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <WalkMap stops={stops} />
              {isSent ? (
                <div role="status">
                  <p {...stylex.props(s.said)}>
                    Got it, {name.trim().split(' ')[0]}: {plan}. I will text {phone.trim()} on Saturday with the weather.
                  </p>
                  <Button variant="secondary" xstyle={s.btn} label="Change it" onClick={() => setSent(false)} style={{marginTop: 14}} />
                </div>
              ) : (
                <>
                  <p aria-live="polite" {...stylex.props(s.said)}>
                    {plan ? \`You are asking for \${plan}.\` : 'Pick at least one house first.'}
                  </p>
                  <div {...stylex.props(s.form)}>
                    <TextInput label="Your name" size="lg" value={name} onChange={setName} autoComplete="name" status={isTried && !name.trim() ? {type: 'error', message: 'So I can say hello'} : undefined} />
                    <TextInput label="Mobile number" size="lg" value={phone} onChange={setPhone} autoComplete="tel" status={isTried && !phone.trim() ? {type: 'error', message: 'I only text'} : undefined} />
                    <Button variant="primary" size="lg" xstyle={s.formBtn} label="Tell Dot" isDisabled={picked.length === 0} onClick={send} />
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <section ref={worthRef} {...stylex.props(s.wrap, s.section, s.worth)}>
          <div>
            <YourHouse feet={feet} condition={condition} />
          </div>
          <div>
            <h2 {...stylex.props(s.h2)}>What is yours worth?</h2>
            <div {...stylex.props(s.ask)}>
              <Selector label="Neighborhood" size="lg" value={hoodId} onChange={setHoodId} options={HOODS.map(h => ({value: h.id, label: h.name}))} />
              <Slider label="Size, not counting the basement" min={700} max={3_600} step={50} value={feet} onChange={(value: number) => setFeet(value)} valueDisplay="text" formatValue={value => \`\${value.toLocaleString('en-US')} sq ft\`} />
              <div>
                <span {...stylex.props(s.label)}>Honestly, how is it?</span>
                <SegmentedControl label="Condition" layout="fill" value={condition} onChange={value => setCondition(value as Condition)}>
                  <SegmentedControlItem value="tired" label="Tired" />
                  <SegmentedControlItem value="fine" label="Fine" />
                  <SegmentedControlItem value="fresh" label="Redone" />
                </SegmentedControl>
              </div>
            </div>
            <div aria-live="polite">
              <p {...stylex.props(s.range)}>
                {dollars(low)} to {dollars(high)}
              </p>
              <p {...stylex.props(s.quiet)}>
                Nearby, {hood.sold[0][0]} sold for {dollars(hood.sold[0][1])} and {hood.sold[1][0]} for {dollars(hood.sold[1][1])}. {CONDITIONS[condition].tip}
              </p>
            </div>
          </div>
        </section>

        <section {...stylex.props(s.wrap)} style={{paddingBottom: 96}}>
          <div {...stylex.props(s.dot)}>
            <DotPortrait />
            <div>
              <h2 {...stylex.props(s.h2)}>I live at 60 Alder, so I have to face you</h2>
              <p {...stylex.props(s.about)}>I taught fourth grade here for eleven years, and I have sold houses to nine former students. I take 5 percent, I split it with the buyer’s agent, and I answer the phone. The dog is called Clause.</p>
              <Button variant="primary" size="lg" xstyle={s.btn} label="Call (828) 555-0146" href="tel:8285550146" />
            </div>
          </div>
        </section>
      </main>

      <footer {...stylex.props(s.footer)}>
        <div {...stylex.props(s.wrap, s.footIn)}>
          <p {...stylex.props(s.quiet)}>Dot Marchetti Real Estate, 60 Alder Street, Asheville, North Carolina</p>
          <p {...stylex.props(s.quiet)}>Equal Housing Opportunity</p>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};