var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Local Real Estate Agent & Listings — the site for Dot Marchetti, who sells
 * houses she can walk to.
 *
 * Frame: a street photograph with the header over it and Sunday's houses along
 * the bottom | listings | a Sunday route with a map | what your house is worth
 * | about and footer. The page scrolls as one document.
 *
 * Every listing is a photograph with its yard sign on it. Adding open houses
 * builds one Sunday walk on the map, and the estimator draws the house being
 * described.
 *
 * Responsive contract:
 * - >=1100px: listings four across with the first one doubled, route beside map.
 * - 768-1099px: listings two across.
 * - <768px: one column, Sunday's houses are found in the list below the hero.
 *
 * Fixture policy: seven listings with local photographs, one Sunday (January
 * 10, 2027), fixed prices per square foot. No clocks, randomness, or outside
 * images. At night the drawn windows are lit.
 */

import {useRef, useState, type CSSProperties, type RefObject} from 'react';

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

const photoOf = (name: string) => \`\${import.meta.env.BASE_URL}images/smb/smb-\${name}.webp\`;
const STREET = photoOf('real-estate-agent');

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
  /** The photograph, and the part of it to show: left, top, width, height. */
  shot: string;
  crop: string;
  alt: string;
  mapX: number;
  mapY: number;
}
const HOMES: Home[] = [
  {id: 'craftsman', street: '48 Alder Street', hood: 'Fern Hill', status: 'open', price: 685_000, beds: 3, baths: 2, feet: 1_640, text: 'The porch is deeper than the living room, and the owners used it more. New roof in 2024. The third step creaks, and you will learn to skip it.', when: '12:30 pm', shot: 'real-estate-agent', crop: '0 150 560 340', alt: 'Shingled house with a deep front porch and stone piers', mapX: 180, mapY: 130},
  {id: 'queen', street: '9 Chapel Row', hood: 'Fern Hill', status: 'open', price: 940_000, beds: 5, baths: 3, feet: 2_910, text: 'The round room gets sun until eight in June.', when: '1:30 pm', shot: 'real-estate-agent', crop: '920 60 360 420', alt: 'Blue Victorian porch beside a house with a round turret', mapX: 340, mapY: 130},
  {id: 'cottage', street: '210 Finch Lane', hood: 'Riverside', status: 'open', price: 412_000, beds: 2, baths: 1, feet: 980, text: 'Small, dry, and quiet. The garden came with a map.', when: '2:30 pm', shot: 'landscaping-lawn-care', crop: '440 0 840 620', alt: 'Small shingled cottage at the end of a stone garden path', mapX: 500, mapY: 270},
  {id: 'ranch', street: '77 Overlook Drive', hood: 'Riverside', status: 'active', price: 598_000, beds: 3, baths: 2, feet: 1_720, text: 'Built in 1961 and never improved, thank goodness.', when: 'Any weekday', shot: 'home-renovation-before', crop: '260 0 1020 720', alt: 'The original kitchen, dark cabinets and a white enamel range', mapX: 620, mapY: 200},
  {id: 'farm', street: '3 Mill Road', hood: 'Old Mill', status: 'active', price: 729_000, beds: 4, baths: 3, feet: 2_350, text: 'Two acres, one barn cat, no neighbors to the west.', when: 'Any weekday', shot: 'home-renovation-after', crop: '200 0 900 720', alt: 'Farmhouse kitchen with a wide window over green hills', mapX: 100, mapY: 340},
  {id: 'square', street: '15 Alder Street', hood: 'Fern Hill', status: 'sold', price: 655_000, beds: 4, baths: 2, feet: 1_980, text: 'Eleven people wanted it. A baker got it.', when: 'Sold in 6 days', shot: 'dental-wellness-clinic', crop: '30 0 900 720', alt: 'Bright front room with two round cream chairs and a low oak table', mapX: 260, mapY: 60},
  {id: 'row', street: '122 Station Street', hood: 'Station', status: 'sold', price: 489_000, beds: 3, baths: 2, feet: 1_510, text: 'We turned down the first offer. The second was $24,000 better.', when: 'Sold in 11 days', shot: 'interior-design-studio', crop: '130 40 900 680', alt: 'Living room with green plaster walls and a rust sofa', mapX: 420, mapY: 340},
];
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
  '--dm-pane': 'light-dark(#8FB4C4, #FFD884)',
  '--dm-pane2': 'light-dark(#6E97AA, #F5B95A)',
  '--dm-grass': 'light-dark(#8FB46A, #27402F)',
  '--dm-grass2': 'light-dark(#7BA257, #1F3427)',
  '--dm-walk': 'light-dark(#EADFCF, #3A3350)',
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

  hero: {position: 'relative', display: 'flex', flexDirection: 'column', minHeight: {default: 'min(100dvh, 900px)', [PHONE]: 660}, overflow: 'hidden', backgroundColor: '#1D1426', color: '#FFFFFF'},
  heroPhoto: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', objectFit: 'cover', objectPosition: {default: '50% 40%', [PHONE]: '58% 50%'}},
  heroShade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(29, 20, 38, 0.76), rgba(29, 20, 38, 0.3) 14%, rgba(29, 20, 38, 0) 28%, rgba(29, 20, 38, 0.12) 40%, rgba(29, 20, 38, 0.66) 62%, rgba(29, 20, 38, 0.92))'},
  header: {position: 'relative', display: 'flex', alignItems: 'center', gap: 8, height: 80, width: '100%', boxSizing: 'border-box'},
  brand: {marginInlineEnd: 'auto', fontWeight: 700, fontSize: {default: 22, [PHONE]: 19}, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  navBtn: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  heroBtn: {paddingInline: {default: 22, [PHONE]: 14}, flexShrink: 0},
  heroWords: {position: 'relative', width: '100%', boxSizing: 'border-box', marginBlockStart: 'auto', paddingBlockEnd: {default: 30, [PHONE]: 36}},
  h1: {margin: 0, color: '#FFFFFF', fontFamily: FACE, fontWeight: 700, fontSize: {default: 84, [NARROW]: 64, [PHONE]: 46}, lineHeight: {default: '84px', [NARROW]: '66px', [PHONE]: '48px'}, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 760},
  lede: {marginBlock: '16px 0', fontSize: {default: 21, [PHONE]: 18}, lineHeight: {default: '31px', [PHONE]: '27px'}, maxWidth: 560, color: '#FBF3EC'},
  sunday: {position: 'relative', width: '100%', boxSizing: 'border-box', display: {default: 'grid', [PHONE]: 'none'}, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: 24, paddingBlockEnd: 28},
  sundayHome: {paddingBlock: '14px 10px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: {default: 'rgba(255, 255, 255, 0.5)', ':hover': '#FFFFFF'}, lineHeight: '25px', color: '#FFFFFF'},

  section: {paddingBlock: {default: 104, [PHONE]: 64}},
  h2: {margin: 0, fontFamily: FACE, fontWeight: 700, fontSize: {default: 54, [PHONE]: 37}, lineHeight: {default: '56px', [PHONE]: '40px'}, letterSpacing: '-0.04em', textWrap: 'balance'},
  h3: {margin: 0, fontFamily: FACE, fontWeight: 700, fontSize: 22, lineHeight: '28px', letterSpacing: '-0.02em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 16, lineHeight: '24px'},
  listHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 24, marginBlockEnd: 36},

  homes: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 24, rowGap: 44},
  home: {display: 'flex', flexDirection: 'column', scrollMarginTop: 24},
  homeBig: {gridColumn: {default: 'span 2', [PHONE]: 'auto'}},
  picture: {position: 'relative', height: 300, borderRadius: 18, overflow: 'hidden', backgroundColor: 'var(--dm-map)'},
  shot: {display: 'block', width: '100%', height: '100%'},
  sign: {position: 'absolute', insetInlineStart: 14, bottom: 14, paddingInline: 12, paddingBlock: 5, borderRadius: 6, fontWeight: 700, fontSize: 15, lineHeight: '20px', backgroundColor: '#B3341F', color: '#FFFFFF'},
  signOpen: {backgroundColor: '#FFD25E', color: '#2B1C3A'},
  signSold: {backgroundColor: '#2B1C3A', color: '#FFFFFF'},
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
// The estimator's house is drawn, because it changes as the answers do.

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

function HomePicture({home}: {home: Home}) {
  return (
    <div {...stylex.props(s.picture)}>
      <svg viewBox={home.crop} preserveAspectRatio="xMidYMid slice" role="img" aria-label={\`\${home.street}. \${home.alt}\`} {...stylex.props(s.shot)}>
        <image href={photoOf(home.shot)} width="1280" height="720" />
      </svg>
      <span {...stylex.props(s.sign, home.status === 'open' && s.signOpen, home.status === 'sold' && s.signSold)}>{home.status === 'sold' ? 'Sold' : home.status === 'open' ? 'Open Sunday' : 'For sale'}</span>
    </div>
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
        <img src={STREET} alt="Alder Street in late sun: porches and gardens on both sides under tall oaks" {...stylex.props(s.heroPhoto)} />
        <div {...stylex.props(s.heroShade)} />
        <header {...stylex.props(s.wrap, s.header)}>
          <span {...stylex.props(s.brand)}>Dot Marchetti</span>
          <Button variant="ghost" xstyle={s.navBtn} label="Houses" onClick={() => go(listRef)} style={{color: '#FFFFFF'}} />
          <Button variant="ghost" xstyle={s.navBtn} label="Sunday" onClick={() => go(walkRef)} style={{color: '#FFFFFF'}} />
          <Button variant="primary" xstyle={s.heroBtn} label="What is mine worth?" onClick={() => go(worthRef)} style={{backgroundColor: '#FFFFFF', color: '#2B1C3A'}} />
        </header>
        <div {...stylex.props(s.wrap, s.heroWords)}>
          <h1 {...stylex.props(s.h1)}>I only sell houses I can walk to</h1>
          <p {...stylex.props(s.lede)}>Four neighborhoods, twenty-two years, one dog. Pick a house and I will tell you what is wrong with it too.</p>
        </div>
        <div role="group" aria-label="Open this Sunday" {...stylex.props(s.wrap, s.sunday)}>
          {HOMES.filter(h => h.status === 'open').map(home => (
            <button key={home.id} type="button" onClick={() => openFromStreet(home.id)} {...stylex.props(s.tap, s.sundayHome)}>
              <strong>{home.street}</strong>
              <br />
              Open Sunday at {home.when}, {dollars(home.price)}
            </button>
          ))}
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