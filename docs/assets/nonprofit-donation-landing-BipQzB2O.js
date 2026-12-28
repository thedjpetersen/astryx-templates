var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Nonprofit Campaign Landing — the giving page for the Alder River Fund, which
 * plants the banks of one river, one bend at a time.
 *
 * Frame: LayoutHeader (mark, links, give) | LayoutContent, one scrolling page:
 * the river with the gift desk joined to it, the bend from above, one bank over
 * eight years, the ledger, employer match, papers, footer.
 *
 * The hero is a photograph of the river the fund wants back. Where the bank is
 * still bare the picture is mud-brown; the feet already planted are in full
 * colour, and the slider clears yours. Below, the same bend is drawn from above
 * and measured in feet: trees grow in, the water clears, and the desk says what
 * that is in trees and mud and fish. The ledger splits the same gift, dollar by
 * dollar.
 *
 * Responsive contract:
 * - >=1040px: headline over the photograph, desk in three columns.
 * - 641-1039px: same photograph, desk in two columns.
 * - <=640px: a taller map with its own bend, everything stacks, links move to
 *   a menu.
 *
 * Container policy: the gift desk is the only card. Money and papers are rows.
 *
 * Fixture policy: $2 plants one foot. Fixed budget, fixed counts, one bundled
 * photograph. Tree places come from a fixed hash. No outside network, clocks, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronDownIcon, CopyIcon, DownloadIcon, MenuIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}
const RIVER_PHOTO = photo('catalog/media-river-forest.webp');

/** The bend being planted now. */
const BEND_FEET = 250;
const DONE_FEET = 96;
const DONE_BY = 41;
const DOLLARS_A_FOOT = 2;
const LEFT_DOLLARS = (BEND_FEET - DONE_FEET) * DOLLARS_A_FOOT;

type Pace = 'once' | 'month';

function outcomesFor(feet: number) {
  return [
    {value: String(Math.max(1, Math.round(feet / 4))), label: 'alders and willows, each watered for two summers'},
    {value: \`\${(feet * 0.05).toFixed(1)} tons\`, label: 'of mud kept out of the water every year'},
    {value: String(Math.round(feet * 0.8)), label: 'more young salmon with somewhere cool to hide'},
  ];
}

const LEDGER = [
  {
    id: 'plant',
    label: 'Trees in the ground',
    share: 46,
    lines: [
      ['Alder and willow, 9,400 at $3.10', '$29,140'],
      ['Planting crews, 212 days', '$61,480'],
      ['Mesh sleeves against deer', '$8,460'],
    ],
  },
  {
    id: 'tend',
    label: 'Two summers of water',
    share: 21,
    lines: [
      ['Water truck and driver', '$27,900'],
      ['Replacing the 14% that die', '$17,350'],
    ],
  },
  {
    id: 'land',
    label: 'Fences and farm deals',
    share: 15,
    lines: [
      ['Fence, 3.1 miles', '$21,700'],
      ['Paid to farmers for land they gave up', '$10,600'],
    ],
  },
  {
    id: 'count',
    label: 'Counting what came back',
    share: 7,
    lines: [
      ['Fish counts, spring and fall', '$9,250'],
      ['Eleven water thermometers', '$5,830'],
    ],
  },
  {
    id: 'run',
    label: 'Running the place',
    share: 11,
    lines: [
      ['Two and a half salaries', '$19,100'],
      ['Audit, insurance, card fees', '$4,590'],
    ],
  },
];

const STAGES = [
  {id: 'before', label: 'Before', shade: 4, warm: 74, fish: 2, note: 'Cows walk down to drink and the bank falls in after them. The water is brown by June.'},
  {id: 'one', label: 'Year 1', shade: 5, warm: 73, fish: 6, note: 'It looks like a field of sticks. The fence does most of the work this year.'},
  {id: 'three', label: 'Year 3', shade: 31, warm: 69, fish: 38, note: 'Willow roots hold the bank. For the first time you can see the bottom.'},
  {id: 'eight', label: 'Year 8', shade: 78, warm: 62, fish: 112, note: 'The branches almost meet over the water. We stop watering, and we stop visiting.'},
];
const GROWN = [0, 0.13, 0.46, 1];

const EMPLOYERS = [
  {name: 'Bluepine Insurance', times: 2, cap: 1000},
  {name: 'Cascade Analytics', times: 1, cap: 5000},
  {name: 'Copperline Manufacturing', times: 0.5, cap: 2000},
  {name: 'Fern & Field Outfitters', times: 1, cap: 500},
  {name: 'Harborlight Health', times: 1, cap: 3000},
  {name: 'Meridian Software', times: 1, cap: 2500},
];

const PAPERS = [
  {name: 'What we did in 2025', size: '28 pages', file: '3.1 MB'},
  {name: 'Audited accounts, 2025', size: '14 pages', file: '820 KB'},
  {name: 'Tax form 990', size: '36 pages', file: '1.4 MB'},
];
const EIN = '84-2917730';

const usd = (value: number) => \`$\${value.toLocaleString('en-US', {maximumFractionDigits: 0})}\`;
const cents = (value: number) => \`$\${value.toFixed(2)}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1C6B3C, #7FD694)',
  '--color-text-accent': 'light-dark(#1C6B3C, #8EDDA1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #07200F)',
  '--color-accent-muted': 'light-dark(rgba(28, 107, 60, 0.11), rgba(127, 214, 148, 0.16))',
  '--color-background-body': 'light-dark(#F7FAF3, #0F1510)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A231C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A231C)',
  '--color-text-secondary': 'light-dark(#53604F, #A8B5A6)',
  '--al-land': 'light-dark(#DDCB9F, #3A3423)',
  '--al-land-line': 'light-dark(#CDB884, #48412D)',
  '--al-ink': 'light-dark(#26301C, #F3EFDD)',
  '--al-meadow': 'light-dark(#A9C46C, #35502B)',
  '--al-meadow-in': 'light-dark(#86AC52, #2A4424)',
  '--al-yours': 'light-dark(#C9E265, #5B7A2A)',
  '--al-water': 'light-dark(#3FA3C4, #1F6C8A)',
  '--al-water-in': 'light-dark(#2B86AC, #185670)',
  '--al-mud': 'light-dark(#A98954, #6A5532)',
  '--al-mud-in': 'light-dark(#957542, #594627)',
  '--al-tree': 'light-dark(#2D6B34, #2F6B38)',
  '--al-tree-lit': 'light-dark(#4C8F45, #4A8B4B)',
  '--al-willow': 'light-dark(#7BA83A, #7FA145)',
  '--al-willow-lit': 'light-dark(#A2C95A, #A0C163)',
  '--al-shade': 'light-dark(rgba(30, 45, 10, 0.25), rgba(0, 0, 0, 0.38))',
  '--al-sky': 'light-dark(#D3E9EE, #17262B)',
  '--al-soil': 'light-dark(#8A6A3E, #4B3B23)',
  '--al-soil-in': 'light-dark(#73562F, #3B2E1A)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--color-background-body)', color: 'var(--al-ink)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 720, letterSpacing: '-0.03em', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- river ----
  hero: {position: 'relative', height: {default: 640, [PHONE]: 610}, overflow: 'hidden', backgroundColor: '#1C2417', color: '#FFFFFF'},
  river: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: {default: '50% 62%', [PHONE]: '44% 50%'}},
  bare: {filter: 'sepia(1) saturate(1.15) hue-rotate(-10deg) brightness(0.92) contrast(0.86)'},
  veil: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(100deg, rgba(8, 20, 12, 0.86) 0%, rgba(8, 20, 12, 0.76) 30%, rgba(8, 20, 12, 0.6) 46%, rgba(8, 20, 12, 0.1) 62%, rgba(8, 20, 12, 0) 70%)', [STACK]: 'linear-gradient(to bottom, rgba(8, 20, 12, 0.84) 0%, rgba(8, 20, 12, 0.76) 38%, rgba(8, 20, 12, 0.12) 62%, rgba(8, 20, 12, 0) 76%)', [PHONE]: 'linear-gradient(to bottom, rgba(8, 20, 12, 0.86) 0%, rgba(8, 20, 12, 0.7) 40%, rgba(8, 20, 12, 0.12) 64%, rgba(8, 20, 12, 0) 80%)'}},
  edge: {position: 'absolute', insetBlockStart: {default: '56%', [PHONE]: '58%'}, insetBlockEnd: 0, width: 0, borderInlineStartWidth: 3, borderInlineStartStyle: 'dotted', borderInlineStartColor: 'rgba(255, 255, 255, 0.9)'},
  tag: {position: 'absolute', insetBlockStart: {default: '64%', [PHONE]: '70%'}, transform: 'translate(-50%, -50%)', paddingInline: 14, paddingBlock: 6, borderRadius: 8, backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', fontWeight: 680, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', boxShadow: 'var(--shadow-med)'},
  // ---- the bend from above ----
  plot: {position: 'relative', height: {default: 620, [PHONE]: 610}, borderRadius: 18, overflow: 'hidden', backgroundColor: 'var(--al-land)', color: 'var(--al-ink)'},
  map: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  plotText: {position: 'relative', width: 'fit-content', maxWidth: {default: 400, [PHONE]: 'none'}, paddingInline: {default: 32, [PHONE]: 18}, paddingBlockStart: {default: 32, [PHONE]: 20}},
  plotSlide: {display: 'flex', alignItems: 'center', gap: 14, marginBlockStart: {default: 18, [PHONE]: 12}},
  plotGift: {minWidth: 48, fontSize: 21, fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  plotSub: {margin: 0, marginBlockStart: 12, color: 'inherit', fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  heroText: {position: 'relative', paddingBlockStart: {default: 64, [PHONE]: 28}, pointerEvents: 'none'},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 88, [STACK]: 70, [PHONE]: 49}, lineHeight: {default: '82px', [STACK]: '67px', [PHONE]: '47px'}, fontWeight: 740, letterSpacing: '-0.06em', maxWidth: {default: 620, [STACK]: 500, [PHONE]: 330}},
  lede: {margin: 0, marginBlockStart: {default: 20, [PHONE]: 14}, color: 'inherit', fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '25px'}, maxWidth: {default: 390, [PHONE]: 330}, textWrap: 'pretty'},
  tree: {transformBox: 'fill-box', transformOrigin: 'center', transitionProperty: 'transform, opacity', transitionDuration: {default: '340ms', [STILL]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.3, 0.4, 1)'},
  treeOff: {transform: 'scale(0)', opacity: 0},
  flag: {fontSize: 16, fontWeight: 680, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},

  // ---- desk ----
  desk: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.15fr) minmax(0, 1.2fr) 316px', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    marginBlockStart: {default: -84, [PHONE]: -48},
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'var(--shadow-high)',
  },
  side: {minWidth: 0, padding: {default: 28, [PHONE]: 18}, borderColor: 'var(--color-border)', borderStyle: 'solid', borderWidth: 0},
  sideGift: {display: 'grid', alignContent: 'space-between', gap: 12},
  sideMid: {borderInlineStartWidth: {default: 1, [PHONE]: 0}, borderBlockStartWidth: {default: 0, [PHONE]: 1}},
  sideEnd: {borderInlineStartWidth: {default: 1, [STACK]: 0}, borderBlockStartWidth: {default: 0, [STACK]: 1}, gridColumn: {default: 'auto', [STACK]: '1 / -1'}, display: 'grid', alignContent: 'space-between', gap: 20},
  amountRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  amount: {fontSize: {default: 96, [PHONE]: 64}, lineHeight: 1, fontWeight: 750, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  quick: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 4},
  sideTitle: {margin: 0, color: 'inherit', fontSize: 21, lineHeight: '28px', fontWeight: 680, letterSpacing: '-0.025em', marginBlockEnd: 8},
  outcome: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', columnGap: 12, alignItems: 'baseline', paddingBlock: 10, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  outcomeValue: {fontSize: 21, fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 14, lineHeight: '20px'},
  strong: {fontWeight: 660},
  num: {fontVariantNumeric: 'tabular-nums'},
  cta: {height: 48, paddingInline: 22, fontSize: 17},
  progress: {height: 10, borderRadius: 5, overflow: 'hidden', display: 'flex', backgroundColor: 'var(--color-background-muted)', marginBlock: 10},
  progressDone: {backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: '200ms'},
  progressYours: {backgroundColor: 'var(--al-yours)', transitionProperty: 'width', transitionDuration: '200ms'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 760},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},
  headRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20},

  // ---- bank ----
  bank: {display: 'block', width: '100%', height: {default: 440, [PHONE]: 280}, borderRadius: 18, marginBlockStart: 32},
  grow: {transitionProperty: 'transform', transitionDuration: {default: '700ms', [STILL]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.15, 0.4, 1)'},
  tint: {transitionProperty: 'fill, opacity', transitionDuration: {default: '500ms', [STILL]: '0ms'}},
  facts: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, auto) minmax(0, 1fr)', [STACK]: 'repeat(3, minmax(0, 1fr))'}, columnGap: {default: 56, [PHONE]: 12}, rowGap: 20, marginBlockStart: 24, alignItems: 'start'},
  factValue: {fontSize: {default: 44, [PHONE]: 32}, lineHeight: 1.05, fontWeight: 730, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  factNote: {margin: 0, color: 'inherit', fontSize: 19, lineHeight: '28px', gridColumn: {default: 'auto', [STACK]: '1 / -1'}, textWrap: 'pretty', maxWidth: 480, justifySelf: {default: 'end', [STACK]: 'start'}},

  // ---- ledger ----
  ledger: {marginBlockStart: 36},
  entry: {
    display: 'grid',
    gridTemplateColumns: {default: '110px minmax(0, 300px) minmax(0, 1fr) 24px', [PHONE]: '74px minmax(0, 1fr) 20px'},
    columnGap: {default: 24, [PHONE]: 12},
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 72, [PHONE]: 60},
    padding: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  entryCost: {fontSize: {default: 30, [PHONE]: 21}, fontWeight: 710, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  entryName: {fontSize: {default: 20, [PHONE]: 17}, fontWeight: 600, letterSpacing: '-0.02em'},
  meter: {display: {default: 'block', [PHONE]: 'none'}, height: 26, borderRadius: 5, backgroundColor: 'var(--color-accent)'},
  meterRun: {backgroundColor: 'var(--al-mud)'},
  chevron: {display: 'grid', transitionProperty: 'transform', transitionDuration: {default: '160ms', [STILL]: '0ms'}},
  chevronOn: {transform: 'rotate(180deg)'},
  receipts: {paddingInlineStart: {default: 134, [PHONE]: 0}, paddingBlockEnd: 20, maxWidth: 740},
  receipt: {display: 'flex', justifyContent: 'space-between', gap: 20, paddingBlock: 5, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- match and papers ----
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 76},
  h3: {margin: 0, color: 'inherit', fontSize: {default: 34, [PHONE]: 29}, lineHeight: {default: '38px', [PHONE]: '33px'}, fontWeight: 710, letterSpacing: '-0.042em', textWrap: 'balance', marginBlockEnd: 18},
  plainRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 60, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  results: {marginBlockStart: 14, minHeight: {default: 184, [PHONE]: 0}},
  gain: {whiteSpace: 'nowrap', textAlign: 'end', fontWeight: 660, color: 'var(--color-text-accent)', fontVariantNumeric: 'tabular-nums'},

  // ---- footer ----
  foot: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: 'var(--al-meadow)', color: 'var(--al-ink)'},
  footRiver: {display: 'block', width: '100%', height: {default: 150, [PHONE]: 100}, backgroundColor: 'var(--color-background-body)'},
  footIn: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 28, paddingBlockStart: {default: 40, [PHONE]: 28}, paddingBlockEnd: {default: 52, [PHONE]: 36}},
  footLead: {margin: 0, color: 'inherit', fontSize: {default: 42, [PHONE]: 31}, lineHeight: 1.04, fontWeight: 730, letterSpacing: '-0.05em', maxWidth: 560, textWrap: 'balance'},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 6, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE RIVER =============

/** Full colour where trees stand, mud where they do not. The slider moves the line. */
function River({yours}: {yours: number}) {
  const done = (DONE_FEET / BEND_FEET) * 100;
  const mine = Math.min(100, done + (yours / BEND_FEET) * 100);
  const clear = mine >= 100 ? 'none' : \`linear-gradient(90deg, #000 \${mine - 1.5}%, transparent \${mine + 1.5}%)\`;
  return (
    <>
      <img src={RIVER_PHOTO} alt={\`The Alder running clear through old trees. \${DONE_FEET} of \${BEND_FEET} feet are planted. Your gift plants \${yours} more.\`} decoding="async" {...stylex.props(s.river, s.bare)} />
      <img src={RIVER_PHOTO} alt="" decoding="async" style={{maskImage: clear}} {...stylex.props(s.river)} />
      <span aria-hidden {...stylex.props(s.veil)} />
      <span aria-hidden style={{insetInlineStart: \`\${done}%\`}} {...stylex.props(s.edge)} />
      {mine < 100 && <span aria-hidden style={{insetInlineStart: \`\${mine}%\`}} {...stylex.props(s.edge)} />}
      <span aria-hidden style={{insetInlineStart: \`clamp(78px, \${(done + mine) / 2}%, calc(100% - 78px))\`}} {...stylex.props(s.tag)}>
        Your {yours} feet
      </span>
    </>
  );
}

// ============= THE BEND =============

/** Fixed scatter, so every render plants the same trees. */
const scatter = (n: number) => {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};

interface Sample {
  x: number;
  y: number;
  /** Unit normal. */
  nx: number;
  ny: number;
  /** Half the width of the water. */
  half: number;
  /** Share of the way along the river. */
  at: number;
}

function river(width: number, isPhone: boolean): Sample[] {
  const stops: [number, number][] = isPhone
    ? [[-0.06, 372], [0.26, 332], [0.62, 482], [1.06, 356]]
    : [[-0.05, 470], [0.28, 456], [0.615, 180], [0.815, 420], [1.06, 178]];
  const yAt = (share: number) => {
    const i = Math.max(0, Math.min(stops.length - 2, stops.findIndex(([x]) => x > share) - 1));
    const [ax, ay] = stops[i];
    const [bx, by] = stops[i + 1];
    const t = Math.max(0, Math.min(1, (share - ax) / (bx - ax)));
    return ay + (by - ay) * (1 - Math.cos(Math.PI * t)) * 0.5;
  };
  const count = 160;
  const raw = Array.from({length: count + 1}, (_, i) => {
    const share = -0.04 + (i / count) * 1.08;
    return {x: share * width, y: yAt(share)};
  });
  const lengths = [0];
  for (let i = 1; i <= count; i++) lengths.push(lengths[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  return raw.map((point, i) => {
    const before = raw[Math.max(0, i - 1)];
    const after = raw[Math.min(count, i + 1)];
    const size = Math.hypot(after.x - before.x, after.y - before.y);
    const at = lengths[i] / lengths[count];
    return {...point, nx: -(after.y - before.y) / size, ny: (after.x - before.x) / size, half: (isPhone ? 21 : 36) + Math.sin(at * 21) * (isPhone ? 3 : 6), at};
  });
}

/** A ribbon along part of the river, \`reach\` past the water on each side. */
function ribbon(samples: Sample[], from: number, to: number, reach: number, rough: number): string {
  const part = samples.filter(point => point.at >= from && point.at <= to);
  if (part.length < 2) return '';
  const edge = (point: Sample, side: 1 | -1) => {
    const far = point.half + reach + (rough ? Math.sin(point.at * 47 + side * 2) * rough + Math.sin(point.at * 118 + side) * rough * 0.45 : 0);
    return \`\${(point.x + point.nx * far * side).toFixed(1)} \${(point.y + point.ny * far * side).toFixed(1)}\`;
  };
  return \`M\${part.map(point => edge(point, 1)).join(' L')} L\${part.reverse().map(point => edge(point, -1)).join(' L')} Z\`;
}

/** The middle of part of the river. */
function thread(samples: Sample[], from: number, to: number): string {
  return \`M\${samples
    .filter(point => point.at >= from && point.at <= to)
    .map(point => \`\${point.x.toFixed(1)} \${point.y.toFixed(1)}\`)
    .join(' L')}\`;
}

function at(samples: Sample[], share: number): Sample {
  return samples[Math.max(0, samples.findIndex(point => point.at >= share))] ?? samples[samples.length - 1];
}

function Bend({width, height, yours, isPhone}: {width: number; height: number; yours: number; isPhone: boolean}) {
  const samples = river(width, isPhone);
  const small = isPhone ? 0.62 : 1;
  const done = DONE_FEET / BEND_FEET;
  const mine = Math.min(1, done + yours / BEND_FEET);
  const trees = Array.from({length: 190}, (_, i) => {
    const share = (i + scatter(i) * 0.9) / 190;
    const point = at(samples, share);
    const side = i % 2 ? 1 : -1;
    const far = point.half + (17 + scatter(i + 300) * 74) * small;
    const isWillow = scatter(i + 700) > 0.66;
    return {i, share, x: point.x + point.nx * far * side, y: point.y + point.ny * far * side, r: (9 + scatter(i + 900) * 13) * small * (isWillow ? 0.82 : 1), isWillow};
  }).sort((a, b) => a.y - b.y);
  const stumps = Array.from({length: 26}, (_, i) => {
    const share = 0.4 + ((i + scatter(i + 40)) / 26) * 0.6;
    const point = at(samples, share);
    const side = i % 2 ? 1 : -1;
    const far = point.half + (16 + scatter(i + 60) * 70) * small;
    return {i, share, x: point.x + point.nx * far * side, y: point.y + point.ny * far * side, r: (4 + scatter(i + 80) * 3) * small};
  });
  const middle = at(samples, (done + mine) / 2);
  const label = \`Your \${yours} feet\`;
  const labelW = label.length * 8.6 + 28;
  const isHigh = middle.y < (isPhone ? 420 : 320);
  const flagY = middle.y + (isHigh ? 1 : -1) * 148 * (isPhone ? 0.72 : 1);
  const flagX = Math.max(labelW / 2 + 12, Math.min(width - labelW / 2 - 12, middle.x));
  const start = at(samples, done);
  const end = at(samples, mine);
  const across = (point: Sample) => \`M\${point.x + point.nx * (point.half + 12)} \${point.y + point.ny * (point.half + 12)} L\${point.x - point.nx * (point.half + 12)} \${point.y - point.ny * (point.half + 12)}\`;

  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label={\`A bend of the Alder from above. \${DONE_FEET} of \${BEND_FEET} feet are planted. Your gift plants \${yours} more.\`} {...stylex.props(s.map)}>
      {/* Plow lines on the bare land. */}
      <g stroke="var(--al-land-line)" strokeWidth={2} fill="none">
        {Array.from({length: 26}, (_, i) => (
          <path key={i} d={\`M\${-60 + i * (width / 20)} \${height} C\${20 + i * (width / 20)} \${height * 0.68} \${i * (width / 20) - 30} \${height * 0.36} \${60 + i * (width / 20)} 0\`} opacity={0.5} />
        ))}
      </g>
      <path d={ribbon(samples, 0, 1, 7 * small, 5 * small)} fill="var(--al-mud-in)" opacity={0.55} />
      {/* Meadow: a wide band down the river, with a soft lobe under each outer tree. */}
      <g fill="var(--al-yours)">
        <path d={thread(samples, done, mine)} fill="none" stroke="var(--al-yours)" strokeWidth={244 * small} strokeLinejoin="round" />
        {trees.map(tree => tree.share > done && tree.share < mine - 0.008 && <circle key={tree.i} cx={tree.x} cy={tree.y} r={34 * small} />)}
      </g>
      <g fill="var(--al-meadow)">
        <path d={thread(samples, 0, done)} fill="none" stroke="var(--al-meadow)" strokeWidth={244 * small} strokeLinejoin="round" />
        {trees.map(tree => tree.share < done - 0.03 && <circle key={tree.i} cx={tree.x} cy={tree.y} r={34 * small} />)}
      </g>
      <path d={thread(samples, 0, done)} fill="none" stroke="var(--al-meadow-in)" strokeWidth={158 * small} strokeLinejoin="round" />
      <path d={ribbon(samples, 0, 1, 0, 0)} fill="var(--al-mud)" />
      <path d={ribbon(samples, 0, 1, -13 * small, 3 * small)} fill="var(--al-mud-in)" opacity={0.6} />
      <path d={ribbon(samples, 0, mine, 1, 0)} fill="var(--al-water)" />
      <path d={ribbon(samples, 0, mine, -13 * small, 4 * small)} fill="var(--al-water-in)" />
      <g stroke="#FFFFFF" strokeLinecap="round" fill="none" opacity={0.5} strokeWidth={2 * small}>
        {Array.from({length: 34}, (_, i) => {
          const from = (i + 0.3) / 34;
          if (from > mine - 0.02) return null;
          const a = at(samples, from);
          const b = at(samples, from + 0.014);
          const drift = (scatter(i + 500) - 0.5) * a.half * 1.2;
          return <path key={i} d={\`M\${a.x + a.nx * drift} \${a.y + a.ny * drift} L\${b.x + b.nx * drift} \${b.y + b.ny * drift}\`} />;
        })}
      </g>
      {[0.09, 0.17, 0.2, 0.31, 0.36, 0.47, 0.55, 0.7, 0.82, 0.93].map((share, i) => {
        const point = at(samples, share);
        const turn = (Math.atan2(-point.nx, point.ny) * 180) / Math.PI;
        const drift = (scatter(i + 220) - 0.5) * point.half * 0.9;
        return (
          <g key={share} transform={\`translate(\${point.x + point.nx * drift} \${point.y + point.ny * drift}) rotate(\${turn}) scale(\${small * 1.1})\`}>
            <path d="M-12 0 C-6 -5 5 -5 10 0 L17 -5 V5 L10 0 C5 5 -6 5 -12 0 Z" fill="#F2765B" {...stylex.props(s.tree, share > mine - 0.02 && s.treeOff)} />
          </g>
        );
      })}
      {stumps.map(stump => (
        <g key={stump.i} {...stylex.props(s.tree, stump.share < mine + 0.012 && s.treeOff)}>
          <circle cx={stump.x + 2} cy={stump.y + 3} r={stump.r} fill="var(--al-shade)" />
          <circle cx={stump.x} cy={stump.y} r={stump.r} fill="var(--al-soil)" />
          <circle cx={stump.x} cy={stump.y} r={stump.r * 0.5} fill="var(--al-land)" />
        </g>
      ))}
      {trees.map(tree => {
        const isYours = tree.share > done;
        const r = isYours ? tree.r * 0.72 : tree.r;
        const body = tree.isWillow || isYours ? 'var(--al-willow)' : 'var(--al-tree)';
        const lit = tree.isWillow || isYours ? 'var(--al-willow-lit)' : 'var(--al-tree-lit)';
        return (
          <g key={tree.i} {...stylex.props(s.tree, tree.share > mine - 0.008 && s.treeOff)}>
            <circle cx={tree.x + r * 0.34} cy={tree.y + r * 0.42} r={r} fill="var(--al-shade)" />
            <circle cx={tree.x} cy={tree.y} r={r} fill={isYours && !tree.isWillow ? 'var(--al-tree-lit)' : body} />
            <circle cx={tree.x - r * 0.26} cy={tree.y - r * 0.28} r={r * 0.52} fill={lit} opacity={0.85} />
          </g>
        );
      })}
      <path d={\`\${across(start)} \${across(end)}\`} stroke="#FFFFFF" strokeWidth={3} strokeDasharray="1 7" strokeLinecap="round" />
      <path d={\`M\${middle.x} \${middle.y} L\${flagX} \${flagY}\`} stroke="var(--al-ink)" strokeWidth={2} />
      <circle cx={middle.x} cy={middle.y} r={5} fill="#FFFFFF" stroke="var(--al-ink)" strokeWidth={2} />
      <rect x={flagX - labelW / 2} y={flagY - 18} width={labelW} height={36} rx={8} fill="var(--color-background-card)" />
      <text x={flagX} y={flagY + 6} textAnchor="middle" {...stylex.props(s.flag)}>
        {label}
      </text>
    </svg>
  );
}

// ============= DESK =============

function GiftDesk({gift, onGift, pace, onPace, feet}: {gift: number; onGift: (gift: number) => void; pace: Pace; onPace: (pace: Pace) => void; feet: number}) {
  const [given, setGiven] = useState<{gift: number; pace: Pace} | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const left = BEND_FEET - DONE_FEET - Math.min(feet, BEND_FEET - DONE_FEET);
  const isYear = pace === 'month';
  const change = (next: number) => {
    setGiven(null);
    onGift(next);
  };
  const quick = isYear ? [10, 15, 25] : [25, 50, 100];
  const whole = isYear ? Math.ceil(LEFT_DOLLARS / 12) : LEFT_DOLLARS;
  return (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.side, s.sideGift)}>
        <div {...stylex.props(s.amountRow)}>
          <span aria-live="polite" {...stylex.props(s.amount)}>
            {usd(gift)}
          </span>
          <SegmentedControl
            label="How often"
            value={pace}
            onChange={value => {
              setGiven(null);
              onPace(value as Pace);
              onGift(value === 'month' ? 10 : 100);
            }}>
            <SegmentedControlItem value="once" label="Once" />
            <SegmentedControlItem value="month" label="Monthly" />
          </SegmentedControl>
        </div>
        <Slider label="Gift" isLabelHidden valueDisplay="none" min={isYear ? 2 : 10} max={whole} step={isYear ? 1 : 2} value={gift} onChange={change} formatValue={value => usd(value)} />
        <div {...stylex.props(s.quick)}>
          {quick.map(amount => (
            <Button key={amount} variant="secondary" label={usd(amount)} onClick={() => change(amount)} />
          ))}
          <Button variant="secondary" label="Finish the bend" onClick={() => change(whole)} />
        </div>
      </div>

      <div {...stylex.props(s.side, s.sideMid)}>
        <h2 {...stylex.props(s.sideTitle)}>
          {feet} feet of bank{isYear ? ' in a year' : ''}
        </h2>
        {outcomesFor(feet).map(item => (
          <div key={item.label} {...stylex.props(s.outcome)}>
            <span {...stylex.props(s.outcomeValue)}>{item.value}</span>
            <span {...stylex.props(s.quiet)}>{item.label}</span>
          </div>
        ))}
      </div>

      <div {...stylex.props(s.side, s.sideEnd)}>
        <div>
          <h2 {...stylex.props(s.sideTitle)}>{left <= 0 ? 'That finishes the bend' : \`\${left} feet still to go\`}</h2>
          <div role="img" aria-label={\`\${DONE_FEET} feet planted, \${feet} from you, \${left} left\`} {...stylex.props(s.progress)}>
            <span style={{width: \`\${(DONE_FEET / BEND_FEET) * 100}%\`}} {...stylex.props(s.progressDone)} />
            <span style={{width: \`\${(feet / BEND_FEET) * 100}%\`}} {...stylex.props(s.progressYours)} />
          </div>
          <div {...stylex.props(s.quiet)}>{given ? \`\${DONE_BY + 1} people, and you are one of them.\` : \`\${DONE_BY} people planted the first \${DONE_FEET}.\`}</div>
        </div>
        {given ? (
          <div role="status">
            <div {...stylex.props(s.strong)}>
              Thank you. {usd(given.gift)}
              {given.pace === 'month' ? ' a month' : ''} received.
            </div>
            <div {...stylex.props(s.quick)}>
              <Button variant="primary" label={isCopied ? 'Link copied' : 'Share this bend'} icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => (void navigator.clipboard?.writeText('https://alderriver.example/bend-14').catch(() => {}), setIsCopied(true))} />
              <Button variant="ghost" label="Undo" onClick={() => setGiven(null)} />
            </div>
          </div>
        ) : (
          <Button variant="primary" label={isYear ? \`Give \${usd(gift)} a month\` : \`Give \${usd(gift)}\`} onClick={() => setGiven({gift, pace})} width="100%" xstyle={s.cta} />
        )}
      </div>
    </div>
  );
}

// ============= ONE BANK, EIGHT YEARS =============

const BANK_TREES = [
  {x: 60, h: 210, isWillow: false},
  {x: 168, h: 262, isWillow: false},
  {x: 262, h: 176, isWillow: true},
  {x: 366, h: 286, isWillow: false},
  {x: 458, h: 214, isWillow: true},
  {x: 616, h: 312, isWillow: true},
  {x: 928, h: 306, isWillow: true},
  {x: 1022, h: 280, isWillow: false},
  {x: 1124, h: 206, isWillow: false},
  {x: 1204, h: 256, isWillow: true},
];
const groundAt = (x: number) => (x < 600 ? 300 + Math.max(0, x - 480) * 0.22 : 306 + Math.max(0, 1000 - x) * 0.14);

function Bank({stage, isPhone}: {stage: number; isPhone: boolean}) {
  const grown = GROWN[stage];
  const isClear = stage >= 2;
  return (
    <svg viewBox={isPhone ? '330 0 640 440' : '0 0 1248 440'} preserveAspectRatio="xMidYMax slice" role="img" aria-label={\`The bank, \${STAGES[stage].label.toLowerCase()}\`} {...stylex.props(s.bank)}>
      <rect x="0" y="-400" width="1248" height="840" fill="var(--al-sky)" />
      <path d="M0 260 C200 214 420 252 640 232 C860 212 1060 250 1248 222 V440 H0 Z" fill="var(--al-meadow)" opacity={0.55} />
      <rect x="560" y="352" width="400" height="60" fill={isClear ? 'var(--al-water)' : 'var(--al-mud)'} {...stylex.props(s.tint)} />
      <path d="M560 352 H960" stroke="#FFFFFF" strokeWidth={3} opacity={0.45} />
      <g fill="#F2765B" {...stylex.props(s.tint)} opacity={isClear ? 1 : 0}>
        <path d="M650 378 c12 -8 26 -8 36 0 l13 -8 v16 l-13 -8 c-10 8 -24 8 -36 0 Z" />
        <path d="M742 392 c12 -8 26 -8 36 0 l13 -8 v16 l-13 -8 c-10 8 -24 8 -36 0 Z" opacity={stage === 3 ? 1 : 0} />
        <path d="M806 374 c12 -8 26 -8 36 0 l13 -8 v16 l-13 -8 c-10 8 -24 8 -36 0 Z" opacity={stage === 3 ? 1 : 0} />
      </g>
      <path d="M0 300 H480 L600 326 C616 340 618 380 660 404 H860 C908 390 906 346 922 317 L1000 306 H1248 V440 H0 Z" fill="var(--al-soil)" />
      <path d="M0 352 C220 338 420 372 640 418 H880 C980 392 1100 356 1248 352 V440 H0 Z" fill="var(--al-soil-in)" />
      <path d="M0 300 H480 L600 326" fill="none" stroke={stage ? 'var(--al-meadow-in)' : 'var(--al-land)'} strokeWidth={12} {...stylex.props(s.tint)} />
      <path d="M922 317 L1000 306 H1248" fill="none" stroke={stage ? 'var(--al-meadow-in)' : 'var(--al-land)'} strokeWidth={12} {...stylex.props(s.tint)} />
      {/* The cow leaves when the fence goes up. */}
      <g opacity={stage ? 0 : 1} {...stylex.props(s.tint)}>
        <path d="M446 232 h72 c10 0 14 8 14 18 v14 c0 8 -6 12 -14 12 h-72 c-8 0 -12 -6 -12 -14 v-16 c0 -8 4 -14 12 -14 Z" fill="#F7F3EA" />
        <path d="M456 232 h24 c0 16 -8 22 -18 20 c-8 -2 -10 -10 -6 -20 Z M500 256 c12 -4 22 2 22 20 h-26 c-4 -8 -2 -16 4 -20 Z" fill="#3A2A20" />
        <path d="M526 238 l22 8 c10 4 14 14 12 24 l-4 14 h-14 l-6 -16 -14 -8 Z" fill="#3A2A20" />
        <path d="M546 284 h12 v-8 h-14 Z" fill="#E8B49A" />
        <path d="M444 272 v28 M458 274 v26 M504 274 v28 M518 272 v32" stroke="#F7F3EA" strokeWidth={8} />
        <path d="M434 240 c-10 6 -10 20 -6 32" fill="none" stroke="#F7F3EA" strokeWidth={4} strokeLinecap="round" />
      </g>
      <g opacity={stage === 1 || stage === 2 ? 1 : 0} stroke="var(--al-soil)" {...stylex.props(s.tint)}>
        <path d="M0 266 H420 M0 282 H420" strokeWidth={2.5} />
        {[10, 110, 210, 310, 416].map(x => (
          <path key={x} d={\`M\${x} 256 V302\`} strokeWidth={7} />
        ))}
      </g>
      {BANK_TREES.map(tree => {
        const y = groundAt(tree.x);
        const body = tree.isWillow ? 'var(--al-willow)' : 'var(--al-tree)';
        const lit = tree.isWillow ? 'var(--al-willow-lit)' : 'var(--al-tree-lit)';
        const {h} = tree;
        return (
          <g key={tree.x} transform={\`translate(\${tree.x} \${y})\`}>
            <g style={{transform: \`scale(\${grown})\`}} {...stylex.props(s.grow)}>
              <path d={\`M0 6 C-2 \${-h * 0.3} 3 \${-h * 0.5} 0 \${-h * 0.72}\`} stroke="var(--al-soil-in)" strokeWidth={13} strokeLinecap="round" fill="none" />
              {tree.isWillow ? (
                <path d={\`M0 \${-h} C\${h * 0.34} \${-h} \${h * 0.42} \${-h * 0.62} \${h * 0.4} \${-h * 0.2} C\${h * 0.26} \${-h * 0.32} \${h * 0.12} \${-h * 0.3} 0 \${-h * 0.36} C\${-h * 0.12} \${-h * 0.3} \${-h * 0.26} \${-h * 0.32} \${-h * 0.4} \${-h * 0.2} C\${-h * 0.42} \${-h * 0.62} \${-h * 0.34} \${-h} 0 \${-h} Z\`} fill={body} />
              ) : (
                <ellipse cx={0} cy={-h * 0.64} rx={h * 0.27} ry={h * 0.37} fill={body} />
              )}
              <ellipse cx={-h * 0.08} cy={-h * 0.74} rx={h * 0.13} ry={h * 0.17} fill={lit} opacity={0.8} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function Years() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [stage, setStage] = useState(3);
  const now = STAGES[stage];
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <h2 {...stylex.props(s.h2)}>The same bank, eight years on</h2>
        <SegmentedControl label="Year" value={now.id} onChange={value => setStage(STAGES.findIndex(item => item.id === value))}>
          {STAGES.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
          ))}
        </SegmentedControl>
      </div>
      <Bank stage={stage} isPhone={isPhone} />
      <div aria-live="polite" {...stylex.props(s.facts)}>
        <div>
          <div {...stylex.props(s.factValue)}>{now.shade}%</div>
          <div {...stylex.props(s.quiet)}>in shade</div>
        </div>
        <div>
          <div {...stylex.props(s.factValue)}>{now.warm}°F</div>
          <div {...stylex.props(s.quiet)}>in August</div>
        </div>
        <div>
          <div {...stylex.props(s.factValue)}>{now.fish}</div>
          <div {...stylex.props(s.quiet)}>young salmon</div>
        </div>
        <p {...stylex.props(s.factNote)}>{now.note}</p>
      </div>
    </>
  );
}

// ============= MONEY =============

function Ledger({gift}: {gift: number}) {
  const [open, setOpen] = useState<string | null>('run');
  const most = Math.max(...LEDGER.map(entry => entry.share));
  return (
    <div {...stylex.props(s.ledger)}>
      {LEDGER.map(entry => {
        const isOpen = open === entry.id;
        return (
          <div key={entry.id}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : entry.id)} {...stylex.props(s.entry)}>
              <span {...stylex.props(s.entryCost)}>{cents((gift * entry.share) / 100)}</span>
              <span {...stylex.props(s.entryName)}>{entry.label}</span>
              <span style={{width: \`\${(entry.share / most) * 100}%\`}} {...stylex.props(s.meter, entry.id === 'run' && s.meterRun)} />
              <span {...stylex.props(s.chevron, isOpen && s.chevronOn)}>
                <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
              </span>
            </button>
            {isOpen && (
              <div {...stylex.props(s.receipts)}>
                {entry.lines.map(([what, cost]) => (
                  <div key={what} {...stylex.props(s.receipt)}>
                    <span>{what}</span>
                    <span>{cost}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Match({gift}: {gift: number}) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const found = EMPLOYERS.filter(item => item.name.toLowerCase().includes(words)).slice(0, 3);
  return (
    <div>
      <h2 {...stylex.props(s.h3)}>Your job may double it</h2>
      <TextInput label="Where you work" isLabelHidden placeholder="Where do you work?" startIcon={SearchIcon} size="lg" value={query} onChange={setQuery} hasClear width="100%" />
      <div role="status" {...stylex.props(s.results)}>
        {found.map(item => {
          const added = Math.min(item.cap, gift * item.times);
          return (
            <div key={item.name} {...stylex.props(s.plainRow)}>
              <span {...stylex.props(s.strong)}>{item.name}</span>
              <span {...stylex.props(s.gain)}>
                {usd(gift)} becomes {usd(gift + added)}
              </span>
            </div>
          );
        })}
        {!found.length && (
          <div {...stylex.props(s.plainRow)}>
            <span>We do not know {query.trim()}. Ask them, and send us the form if they say yes.</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Papers() {
  const [saved, setSaved] = useState<string[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = window.setTimeout(() => setIsCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [isCopied]);
  return (
    <div>
      <h2 {...stylex.props(s.h3)}>Check our work</h2>
      {PAPERS.map(paper => {
        const isSaved = saved.includes(paper.name);
        return (
          <div key={paper.name} {...stylex.props(s.plainRow)}>
            <span>
              <span {...stylex.props(s.strong)}>{paper.name}</span>
              <br />
              <span {...stylex.props(s.quiet, s.small)}>
                {paper.size}, {paper.file}
              </span>
            </span>
            <Button variant="ghost" label={isSaved ? 'Saved' : 'Download'} icon={<Icon icon={isSaved ? CheckIcon : DownloadIcon} size="sm" color="inherit" />} onClick={() => setSaved(now => [...now, paper.name])} />
          </div>
        );
      })}
      <div {...stylex.props(s.plainRow)}>
        <span>
          Tax number <span {...stylex.props(s.strong, s.num)}>{EIN}</span>
        </span>
        <Button variant="ghost" label={isCopied ? 'Copied' : 'Copy'} icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => (void navigator.clipboard?.writeText(EIN).catch(() => {}), setIsCopied(true))} />
      </div>
    </div>
  );
}

function AlderMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <path d="M15 1 C24 5 28 12 26 19 C24 26 18 29 15 29 C12 29 6 26 4 19 C2 12 6 5 15 1 Z" fill="var(--al-tree-lit)" />
      <path d="M15 5 C19 10 11 13 15 18 C18 22 14 25 15 29" fill="none" stroke="var(--al-land)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function NonprofitDonationLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [gift, setGift] = useState(100);
  const [pace, setPace] = useState<Pace>('once');
  const [width, setWidth] = useState(1248);
  const topRef = useRef<HTMLElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLElement>(null);
  const moneyRef = useRef<HTMLElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const feet = Math.min(BEND_FEET - DONE_FEET, Math.round((gift * (pace === 'month' ? 12 : 1)) / DOLLARS_A_FOOT));

  useEffect(() => {
    if (!plotRef.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(plotRef.current);
    return () => watch.disconnect();
  }, []);

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Eight years', onClick: () => go(yearRef)},
    {label: 'The money', onClick: () => go(moneyRef)},
    {label: 'Papers', onClick: () => go(paperRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <AlderMark />
                Alder River Fund
              </div>
              <nav aria-label="Main" style={{'--color-text-primary': 'var(--al-ink)'} as CSSProperties} {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Give" onClick={() => go(topRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={topRef} {...stylex.props(s.hero)}>
                <River yours={feet} />
                <div {...stylex.props(s.wrap, s.heroText)}>
                  <h1 {...stylex.props(s.headline)}>Give a river its banks back</h1>
                  <p {...stylex.props(s.lede)}>The Alder lost its trees in 1961. Two dollars puts back one foot.</p>
                </div>
              </section>
              <section aria-label="Your gift" {...stylex.props(s.wrap)}>
                <GiftDesk gift={gift} onGift={setGift} pace={pace} onPace={setPace} feet={feet} />
              </section>

              <section aria-label="The bend from above" {...stylex.props(s.wrap, s.section)}>
                <div ref={plotRef} {...stylex.props(s.plot)}>
                  <Bend width={width} height={isPhone ? 610 : 620} yours={feet} isPhone={isPhone} />
                  <div style={{'--color-text-primary': 'var(--al-ink)'} as CSSProperties} {...stylex.props(s.plotText)}>
                    <h2 {...stylex.props(s.h2)}>The bend from above</h2>
                    {!isPhone && <p {...stylex.props(s.plotSub)}>Move your gift and watch your stretch grow in.</p>}
                    <div {...stylex.props(s.plotSlide)}>
                      <span {...stylex.props(s.plotGift)}>{usd(gift)}</span>
                      <Slider label="Gift, on the map" isLabelHidden valueDisplay="none" width="100%" min={pace === 'month' ? 2 : 10} max={pace === 'month' ? Math.ceil(LEFT_DOLLARS / 12) : LEFT_DOLLARS} step={pace === 'month' ? 1 : 2} value={gift} onChange={setGift} formatValue={value => usd(value)} />
                    </div>
                  </div>
                </div>
              </section>

              <section ref={yearRef} {...stylex.props(s.wrap, s.section)}>
                <Years />
              </section>

              <section ref={moneyRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Where your {usd(gift)} goes</h2>
                <p {...stylex.props(s.sub)}>Split the way we spent every gift in 2025. Open a row for the receipts.</p>
                <Ledger gift={gift} />
              </section>

              <section ref={paperRef} {...stylex.props(s.wrap, s.section, s.two)}>
                <Match gift={gift} />
                <Papers />
              </section>
            </main>

            <footer {...stylex.props(s.foot)}>
              <svg viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden {...stylex.props(s.footRiver)}>
                <path d="M0 74 C240 10 420 128 720 70 C1020 12 1180 112 1440 48 V150 H0 Z" fill="var(--al-meadow)" />
                <path d="M0 104 C240 40 420 158 720 100 C1020 42 1180 142 1440 78" fill="none" stroke="var(--al-water)" strokeWidth="26" />
              </svg>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <p {...stylex.props(s.footLead)}>Come and see it. We plant on the first Saturday of every month.</p>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Volunteer', 'Farmers', 'Press', 'Privacy'].map(link => (
                    <a key={link} href="#nonprofit-donation-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};