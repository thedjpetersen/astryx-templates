var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vertical Farm Rack Console — a grower reads four racks from the front, finds
 * the tiers drifting off target, and corrects light, nutrients, pH, or water.
 *
 * Frame: LayoutHeader (mark, room, clock) | LayoutContent: headline, problem
 * shortcuts, reading switch, four racks of eight tiers drawn as shelves |
 * LayoutPanel 368: the selected tier's day, readings, and watering.
 *
 * Every shelf is a heatmap cell: its wash shows how far the chosen reading is
 * from the crop's target. Corrections change the reading, its chart, the shelf,
 * and the headline together.
 *
 * Responsive contract:
 * - >=1200px: four racks beside the tier panel.
 * - 641-1199px: racks two-up; the tier opens in a Drawer.
 * - <=640px: one rack at a time behind a SegmentedControl; the tier opens in a
 *   BottomSheet.
 *
 * Container policy: racks are drawn furniture, not cards; the panel is rows.
 *
 * Fixture policy: 32 tiers at 2:30 PM on Saturday, July 4, 2026. No clocks or
 * randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {DropletIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type ReadingId = 'light' | 'ec' | 'ph';
type CropId = 'basil' | 'butterhead' | 'oak' | 'radish';

interface Crop {
  name: string;
  cycle: number;
  target: Record<ReadingId, number>;
  /** Hours the lights are on, 24-hour clock. */
  lit: [number, number];
  /** Hours between waterings. */
  every: number;
}

const CROPS: Record<CropId, Crop> = {
  basil: {name: 'Genovese basil', cycle: 28, target: {light: 420, ec: 1.6, ph: 6}, lit: [5, 21], every: 3},
  butterhead: {name: 'Butterhead lettuce', cycle: 32, target: {light: 260, ec: 1.4, ph: 5.9}, lit: [6, 22], every: 3},
  oak: {name: 'Red oak lettuce', cycle: 30, target: {light: 300, ec: 1.5, ph: 5.9}, lit: [6, 22], every: 4},
  radish: {name: 'Radish microgreens', cycle: 10, target: {light: 180, ec: 0.8, ph: 6.1}, lit: [6, 20], every: 2},
};

interface ReadingSpec {
  id: ReadingId;
  label: string;
  unit: string;
  digits: number;
  /** How far from target is still fine. */
  tolerance: (target: number) => number;
  raise: string;
  lower: string;
}

const READINGS: ReadingSpec[] = [
  {id: 'light', label: 'Light', unit: ' µmol', digits: 0, tolerance: target => target * 0.1, raise: 'Brighten', lower: 'Dim'},
  {id: 'ec', label: 'Nutrients', unit: ' mS', digits: 1, tolerance: () => 0.25, raise: 'Add feed', lower: 'Dilute'},
  {id: 'ph', label: 'pH', unit: '', digits: 1, tolerance: () => 0.3, raise: 'Raise pH', lower: 'Lower pH'},
];

interface Tier {
  id: string;
  rack: number;
  level: number;
  crop: CropId;
  day: number;
  isEmpty?: boolean;
  values: Record<ReadingId, number>;
  /** Extra waterings today, as decimal hours. */
  manual: number[];
  isPaused?: boolean;
  isWatering?: boolean;
}

const NOW = 14.5;
const RACKS = [1, 2, 3, 4];
const LEVELS = 8;

const PLANTING: CropId[][] = [
  ['basil', 'basil', 'basil', 'basil', 'basil', 'basil', 'basil', 'basil'],
  ['butterhead', 'butterhead', 'butterhead', 'butterhead', 'butterhead', 'butterhead', 'butterhead', 'butterhead'],
  ['oak', 'oak', 'oak', 'oak', 'butterhead', 'butterhead', 'butterhead', 'butterhead'],
  ['radish', 'radish', 'radish', 'radish', 'radish', 'basil', 'basil', 'basil'],
];
const DAYS = [
  [27, 27, 21, 21, 14, 14, 6, 6],
  [30, 30, 24, 24, 17, 17, 9, 9],
  [28, 28, 19, 19, 12, 12, 5, 5],
  [9, 9, 7, 5, 3, 12, 12, 4],
];
/** Tiers that have drifted. Everything else sits close to its target. */
const DRIFT: Record<string, Partial<Record<ReadingId, number>>> = {
  '1-2': {light: 498},
  '2-3': {ph: 6.6, ec: 1.6},
  '2-4': {ph: 6.1},
  '3-6': {ec: 0.9},
  '3-5': {ec: 1.2},
  '4-4': {light: 148},
};

const INITIAL: Tier[] = RACKS.flatMap((rack, r) =>
  Array.from({length: LEVELS}, (_, i) => {
    const level = i + 1;
    const crop = PLANTING[r][i];
    const {target} = CROPS[crop];
    const wobble = ((rack * 5 + level * 3) % 7) - 3;
    const id = \`\${rack}-\${level}\`;
    return {
      id,
      rack,
      level,
      crop,
      day: DAYS[r][i],
      isEmpty: id === '4-8',
      manual: [],
      values: {
        light: Math.round(target.light * (1 + wobble * 0.012)),
        ec: Math.round((target.ec + wobble * 0.04) * 10) / 10,
        ph: Math.round((target.ph - wobble * 0.05) * 10) / 10,
        ...DRIFT[id],
      },
    };
  }),
);

function show(spec: ReadingSpec, value: number): string {
  return \`\${value.toFixed(spec.digits)}\${spec.unit}\`;
}
/** Distance from target in tolerances: 0 is perfect, past 1 needs work. */
function offBy(tier: Tier, spec: ReadingSpec): number {
  const target = CROPS[tier.crop].target[spec.id];
  return (tier.values[spec.id] - target) / spec.tolerance(target);
}
type Wash = 'ok' | 'low' | 'veryLow' | 'high' | 'veryHigh';
function washOf(off: number): Wash {
  if (off > 1.001) return 'veryHigh';
  if (off < -1.001) return 'veryLow';
  if (off > 0.6) return 'high';
  return off < -0.6 ? 'low' : 'ok';
}
function hour(value: number): string {
  const whole = Math.floor(value);
  const minutes = Math.round((value - whole) * 60);
  const suffix = whole % 24 < 12 ? 'AM' : 'PM';
  const base = ((whole + 11) % 12) + 1;
  return minutes === 0 ? \`\${base} \${suffix}\` : \`\${base}:\${String(minutes).padStart(2, '0')} \${suffix}\`;
}
function harvestDate(tier: Tier): string {
  const day = 4 + CROPS[tier.crop].cycle - tier.day;
  return day > 31 ? \`August \${day - 31}\` : \`July \${day}\`;
}
/** Hourly readings since midnight, drifting from target to the value now. */
function trace(tier: Tier, spec: ReadingSpec): number[] {
  const crop = CROPS[tier.crop];
  const target = crop.target[spec.id];
  const value = tier.values[spec.id];
  return Array.from({length: 30}, (_, i) => {
    const time = i / 2;
    if (spec.id === 'light' && (time < crop.lit[0] || time > crop.lit[1])) return 0;
    const ripple = Math.sin(i * 1.3 + tier.level) * spec.tolerance(target) * 0.12;
    const drift = Math.max(0, (i - 14) / 15) ** 1.6;
    return i === 29 ? value : target + ripple + (value - target) * drift;
  });
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const NARROW = '@media (max-width: 1199px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--vf-brand': 'light-dark(#2B7A2F, #86D67E)',
  '--vf-on-brand': 'light-dark(#FFFFFF, #0B260C)',
  '--vf-post': 'light-dark(#B4C0CD, #44484F)',
  '--vf-ok': 'light-dark(#F7FAF4, #1C211C)',
  '--vf-high': 'light-dark(#FDEBCB, #3A2C14)',
  '--vf-very-high': 'light-dark(#FFC48A, #6B3A12)',
  '--vf-low': 'light-dark(#DCEBFB, #1B2C40)',
  '--vf-very-low': 'light-dark(#A3CCF7, #1F4A78)',
  '--vf-high-text': 'light-dark(#8F3F00, #FFC48A)',
  '--vf-low-text': 'light-dark(#0B4A8F, #A9D2FF)',
  '--vf-led': 'light-dark(#E45BC4, #FF8AE2)',
  '--vf-led-off': 'light-dark(#C5CDD7, #3B3E44)',
  '--vf-water': 'light-dark(#3E92D6, #5AA9E8)',
  '--vf-band': 'light-dark(#DCEFD9, #20381F)',
  '--vf-leaf': 'light-dark(#3F9443, #5DB45C)',
  '--vf-leaf-2': 'light-dark(#6DB857, #8ACB6B)',
  '--vf-red': 'light-dark(#8E3148, #B24D66)',
  '--vf-red-2': 'light-dark(#B0566A, #CF7387)',
  '--vf-stem': 'light-dark(#A9C98B, #8FB673)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  main: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  top: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-3)'},
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 26, [COMPACT]: 24},
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  headRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 36},
  problems: {
    display: 'flex',
    flexWrap: {default: 'wrap', [COMPACT]: 'nowrap'},
    gap: 'var(--spacing-2)',
    marginBlockStart: 'var(--spacing-2)',
    marginInline: {default: 0, [COMPACT]: 'calc(var(--spacing-4) * -1)'},
    paddingInline: {default: 0, [COMPACT]: 'var(--spacing-4)'},
    overflowX: {default: 'visible', [COMPACT]: 'auto'},
    scrollbarWidth: 'none',
  },
  problem: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 32,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  note: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- racks ----
  racks: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [NARROW]: 'repeat(2, minmax(0, 1fr))',
      [COMPACT]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-5)',
  },
  rackName: {
    display: {default: 'block', [COMPACT]: 'none'},
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  rack: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    borderInlineWidth: 5,
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--vf-post)',
    borderBlockStartWidth: 5,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--vf-post)',
    borderStartStartRadius: 6,
    borderStartEndRadius: 6,
  },
  feet: {display: 'flex', justifyContent: 'space-between'},
  foot: {width: 14, height: 6, borderRadius: '0 0 3px 3px', backgroundColor: 'var(--vf-post)', marginInline: -4},
  shelf: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: {default: 78, [COMPACT]: 72},
    padding: 0,
    borderWidth: 0,
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
    transitionProperty: 'background-color',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  ok: {backgroundColor: 'var(--vf-ok)'},
  high: {backgroundColor: 'var(--vf-high)'},
  veryHigh: {backgroundColor: 'var(--vf-very-high)', color: 'var(--vf-high-text)'},
  low: {backgroundColor: 'var(--vf-low)'},
  veryLow: {backgroundColor: 'var(--vf-very-low)', color: 'var(--vf-low-text)'},
  shelfOn: {boxShadow: 'inset 0 0 0 3px var(--color-text-primary)'},
  hover: {
    position: 'absolute',
    inset: 0,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
  },
  led: {
    position: 'absolute',
    insetInline: 10,
    insetBlockStart: 0,
    height: 4,
    borderRadius: '0 0 3px 3px',
    backgroundColor: 'var(--vf-led)',
    boxShadow: '0 1px 12px 1px var(--vf-led)',
  },
  level: {
    position: 'absolute',
    insetInlineStart: 10,
    insetBlockStart: 10,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    color: 'inherit',
    opacity: 0.9,
    fontVariantNumeric: 'tabular-nums',
  },
  reading: {
    position: 'absolute',
    insetInlineEnd: 10,
    insetBlockStart: 9,
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  drop: {position: 'absolute', insetInlineEnd: 10, insetBlockEnd: 14, color: 'var(--vf-water)', display: 'inline-flex'},
  plants: {position: 'absolute', insetInlineStart: 30, insetBlockEnd: 8, width: 'calc(100% - 96px)', height: 56, overflow: 'visible'},
  tray: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    height: 8,
    backgroundColor: 'var(--vf-post)',
  },
  water: {position: 'absolute', insetInline: 4, insetBlockEnd: 3, height: 3, borderRadius: 2, backgroundColor: 'var(--vf-water)'},
  dry: {backgroundColor: 'transparent'},
  emptyShelf: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: {default: 78, [COMPACT]: 72},
    position: 'relative',
    fontSize: 14,
    color: 'var(--color-text-secondary)',
    backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 7px, var(--color-overlay-hover) 7px 9px)',
  },
  legend: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  scale: {display: 'flex', borderRadius: 4, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  swatch: {width: 28, height: 12},

  // ---- tier ----
  tier: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}},
  tierHead: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--spacing-2)'},
  tierName: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 600,
    letterSpacing: '-0.01em',
  },
  growth: {display: 'flex', flexDirection: 'column', gap: 6},
  growthTrack: {display: 'flex', gap: 2, height: 8},
  growthDay: {flexGrow: 1, borderRadius: 1.5, backgroundColor: 'var(--vf-led-off)'},
  growthDone: {backgroundColor: 'var(--vf-leaf)'},
  growthText: {display: 'flex', justifyContent: 'space-between', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  readings: {display: 'flex', flexDirection: 'column'},
  readingRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    rowGap: 6,
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  readingText: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-2)', minHeight: 28},
  readingLabel: {fontSize: 14, lineHeight: '28px', fontWeight: 500, minWidth: 68},
  readingValue: {fontSize: 18, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  textHigh: {color: 'var(--vf-high-text)'},
  textLow: {color: 'var(--vf-low-text)'},
  readingTarget: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  chart: {gridColumn: '1 / -1', display: 'block', width: '100%', height: 44, overflow: 'visible'},
  band: {fill: 'var(--vf-band)'},
  line: {fill: 'none', stroke: 'var(--color-text-primary)', strokeWidth: 1.75, strokeLinejoin: 'round', vectorEffect: 'non-scaling-stroke'},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 32},
  dayPlan: {display: 'block', width: '100%', height: 40, overflow: 'visible', marginBlockStart: 'var(--spacing-2)'},
  lit: {fill: 'var(--vf-led)', fillOpacity: 0.55},
  dark: {fill: 'var(--vf-led-off)'},
  pulse: {fill: 'var(--vf-water)'},
  pulseNext: {fill: 'var(--vf-water)', fillOpacity: 0.4},
  nowLine: {stroke: 'var(--color-text-primary)', strokeWidth: 2, vectorEffect: 'non-scaling-stroke'},
  axis: {display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', marginBlockStart: 4},
  minutes: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-4)'},
});

const WASH = {ok: s.ok, high: s.high, veryHigh: s.veryHigh, low: s.low, veryLow: s.veryLow};

// ============= PLANTS =============

function Seedling({crop, x, size, seed}: {crop: CropId; x: number; size: number; seed: number}): ReactNode {
  // Drawn with the root at (x, 56), growing up; size runs 0 to 1.
  const h = 10 + size * 34;
  const lean = ((seed * 37) % 7) - 3;
  if (crop === 'radish') {
    const tall = 9 + size * 20 + ((seed * 5) % 4) * 1.6;
    return (
      <g>
        <path d={\`M\${x} 56Q\${x + lean * 0.4} \${56 - tall / 2} \${x + lean * 0.5} \${56 - tall}\`} fill="none" stroke="var(--vf-stem)" strokeWidth="1.3" />
        <ellipse cx={x + lean * 0.5 - 3} cy={56 - tall} rx="3.6" ry="2.4" fill="var(--vf-leaf-2)" transform={\`rotate(26 \${x + lean * 0.5 - 3} \${56 - tall})\`} />
        <ellipse cx={x + lean * 0.5 + 3} cy={56 - tall} rx="3.6" ry="2.4" fill="var(--vf-leaf)" transform={\`rotate(-26 \${x + lean * 0.5 + 3} \${56 - tall})\`} />
      </g>
    );
  }
  if (crop === 'basil') {
    const pairs = 1 + Math.round(size * 3);
    return (
      <g>
        <path d={\`M\${x} 56V\${56 - h}\`} stroke="var(--vf-stem)" strokeWidth="1.6" fill="none" />
        {Array.from({length: pairs}, (_, i) => {
          const y = 56 - h + (i * h) / (pairs + 0.6);
          const w = 5 + size * 3.6 - i * 0.2;
          const fill = i % 2 === 0 ? 'var(--vf-leaf-2)' : 'var(--vf-leaf)';
          return (
            <g key={i} fill={fill}>
              <ellipse cx={x - w * 0.8} cy={y + 2} rx={w} ry={w * 0.52} transform={\`rotate(20 \${x - w * 0.8} \${y + 2})\`} />
              <ellipse cx={x + w * 0.8} cy={y + 2} rx={w} ry={w * 0.52} transform={\`rotate(-20 \${x + w * 0.8} \${y + 2})\`} />
            </g>
          );
        })}
      </g>
    );
  }
  const isRed = crop === 'oak';
  const back = isRed ? 'var(--vf-red)' : 'var(--vf-leaf)';
  const front = isRed ? 'var(--vf-red-2)' : 'var(--vf-leaf-2)';
  const r = 5 + size * 9;
  return (
    <g>
      {[-62, 62, -34, 34, 0].map((angle, i) => (
        <path
          key={angle}
          d={\`M\${x} 56C\${x - r * 0.75} \${56 - r * 0.7} \${x - r * 0.6} \${56 - r * 1.75} \${x} \${56 - r * 1.9}C\${x + r * 0.6} \${56 - r * 1.75} \${x + r * 0.75} \${56 - r * 0.7} \${x} 56Z\`}
          fill={i < 2 ? back : i < 4 ? front : isRed ? 'var(--vf-leaf-2)' : back}
          transform={\`rotate(\${angle} \${x} 56)\`}
        />
      ))}
    </g>
  );
}

/** One tray of plants; the drawing gets longer rather than larger on wide shelves. */
function PlantRow({tier, isLong}: {tier: Tier; isLong: boolean}) {
  const size = Math.min(1, tier.day / CROPS[tier.crop].cycle);
  const width = isLong ? 256 : 170;
  const gap = tier.crop === 'radish' ? 8.5 : 28.4;
  const count = Math.round(width / gap);
  return (
    <svg viewBox={\`0 0 \${width} 56\`} preserveAspectRatio="xMinYMax meet" aria-hidden="true" {...stylex.props(s.plants)}>
      {Array.from({length: count}, (_, i) => (
        <Seedling key={i} crop={tier.crop} x={(i + 0.5) * gap} size={size} seed={i + tier.level} />
      ))}
    </svg>
  );
}

// ============= RACK =============

interface RackProps {
  rack: number;
  tiers: Tier[];
  spec: ReadingSpec;
  isLong: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
}

function Rack({rack, tiers, spec, isLong, selected, onSelect}: RackProps) {
  return (
    <section aria-label={\`Rack \${rack}\`}>
      <h3 {...stylex.props(s.rackName)}>Rack {rack}</h3>
      <ul {...stylex.props(s.rack)}>
        {tiers.map(tier => {
          if (tier.isEmpty) {
            return (
              <li key={tier.id} {...stylex.props(s.emptyShelf)}>
                Cleaning
                <span {...stylex.props(s.tray)} />
              </li>
            );
          }
          const crop = CROPS[tier.crop];
          const value = show(spec, tier.values[spec.id]);
          return (
            <li key={tier.id}>
              <button
                type="button"
                aria-pressed={selected === tier.id}
                aria-label={\`Rack \${rack}, tier \${tier.level}, \${crop.name}, \${spec.label} \${value}\`}
                onClick={() => onSelect(tier.id)}
                {...stylex.props(s.shelf, WASH[washOf(offBy(tier, spec))])}>
                <span {...stylex.props(s.led)} />
                <PlantRow tier={tier} isLong={isLong} />
                <span {...stylex.props(s.level)}>{tier.level}</span>
                <span {...stylex.props(s.reading)}>{tier.values[spec.id].toFixed(spec.digits)}</span>
                {tier.isWatering && (
                  <span {...stylex.props(s.drop)}>
                    <DropletIcon size={18} fill="currentColor" aria-hidden="true" />
                  </span>
                )}
                <span {...stylex.props(s.tray)}>
                  <span {...stylex.props(s.water, tier.isPaused && s.dry)} />
                </span>
                <span {...stylex.props(s.hover, selected === tier.id && s.shelfOn)} />
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true" {...stylex.props(s.feet)}>
        <span {...stylex.props(s.foot)} />
        <span {...stylex.props(s.foot)} />
      </div>
    </section>
  );
}

// ============= TIER =============

function ReadingChart({tier, spec}: {tier: Tier; spec: ReadingSpec}) {
  const values = trace(tier, spec);
  const target = CROPS[tier.crop].target[spec.id];
  const tolerance = spec.tolerance(target);
  const [low, high] = spec.id === 'light' ? [0, target * 1.35] : [target - tolerance * 3, target + tolerance * 3];
  const y = (value: number) => 44 - ((value - low) / (high - low)) * 44;
  const x = (i: number) => (i / (values.length - 1)) * 100;
  const isLight = spec.id === 'light';
  const d = values.map((value, i) => \`\${i === 0 ? 'M' : isLight && (value === 0) !== (values[i - 1] === 0) ? \`H\${x(i)}V\` : 'L'}\${i > 0 && isLight && (value === 0) !== (values[i - 1] === 0) ? y(value).toFixed(1) : \`\${x(i).toFixed(2)} \${y(value).toFixed(1)}\`}\`).join('');
  return (
    <svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chart)}>
      <rect x="0" width="100" y={y(target + tolerance)} height={y(target - tolerance) - y(target + tolerance)} {...stylex.props(s.band)} />
      <path d={d} {...stylex.props(s.line)} />
    </svg>
  );
}

function pulsesOf(tier: Tier): number[] {
  const {every} = CROPS[tier.crop];
  const planned: number[] = [];
  for (let time = every / 2 + 0.5; time < 24; time += every) planned.push(time);
  return tier.isPaused ? planned.filter(time => time < NOW) : planned;
}

interface TierPanelProps {
  tier: Tier;
  onCorrect: (reading: ReadingId) => void;
  onWater: (minutes: number) => void;
  onPause: (isPaused: boolean) => void;
  onClose?: () => void;
}

function TierPanel({tier, onCorrect, onWater, onPause, onClose}: TierPanelProps) {
  const crop = CROPS[tier.crop];
  const pulses = pulsesOf(tier);
  const next = pulses.find(time => time > NOW);
  return (
    <div {...stylex.props(s.tier)}>
      <div>
        <div {...stylex.props(s.tierHead)}>
          <h2 {...stylex.props(s.tierName)}>{crop.name}</h2>
          {onClose && <IconButton label="Close" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={onClose} />}
        </div>
        <p {...stylex.props(s.note)}>
          Rack {tier.rack}, tier {tier.level}
        </p>
      </div>

      <div {...stylex.props(s.growth)}>
        <div aria-hidden="true" {...stylex.props(s.growthTrack)}>
          {Array.from({length: crop.cycle}, (_, i) => (
            <span key={i} {...stylex.props(s.growthDay, i < tier.day && s.growthDone)} />
          ))}
        </div>
        <div {...stylex.props(s.growthText)}>
          <span>
            Day {tier.day} of {crop.cycle}
          </span>
          <span>Harvest {harvestDate(tier)}</span>
        </div>
      </div>

      <div {...stylex.props(s.readings)}>
        {READINGS.map(spec => {
          const off = offBy(tier, spec);
          const wash = washOf(off);
          const isOut = wash === 'veryHigh' || wash === 'veryLow';
          return (
            <section key={spec.id} aria-label={spec.label} {...stylex.props(s.readingRow)}>
              <div {...stylex.props(s.readingText)}>
                <span {...stylex.props(s.readingLabel)}>{spec.label}</span>
                <span {...stylex.props(s.readingValue, wash === 'veryHigh' && s.textHigh, wash === 'veryLow' && s.textLow)}>
                  {show(spec, tier.values[spec.id])}
                </span>
                <span {...stylex.props(s.readingTarget)}>target {crop.target[spec.id].toFixed(spec.digits)}</span>
              </div>
              {isOut && (
                <Button label={off > 0 ? spec.lower : spec.raise} size="sm" variant="primary" onClick={() => onCorrect(spec.id)} />
              )}
              <ReadingChart tier={tier} spec={spec} />
            </section>
          );
        })}
      </div>

      <section aria-label="Lights and water">
        <div {...stylex.props(s.sectionHead)}>
          <h3 {...stylex.props(s.sectionTitle)}>Lights and water</h3>
          <span role="status" {...stylex.props(s.note)}>
            {tier.isWatering
              ? 'Watering now'
              : tier.isPaused
                ? 'Watering paused'
                : next === undefined
                  ? 'Next water tomorrow'
                  : \`Next water \${hour(next)}\`}
          </span>
        </div>
        <svg viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.dayPlan)}>
          <rect x="0" y="0" width="240" height="14" rx="2" {...stylex.props(s.dark)} />
          <rect x={crop.lit[0] * 10} y="0" width={(crop.lit[1] - crop.lit[0]) * 10} height="14" rx="1.5" {...stylex.props(s.lit)} />
          <rect x="0" y="37" width="240" height="1" {...stylex.props(s.dark)} />
          {pulses.map(time => (
            <rect key={time} x={time * 10 - 1.5} y="22" width="3" height="16" rx="1" {...stylex.props(time > NOW ? s.pulseNext : s.pulse)} />
          ))}
          {tier.manual.map((time, i) => (
            <rect key={\`m\${i}\`} x={time * 10 - 5} y="18" width="4" height="20" rx="1" {...stylex.props(s.pulse)} />
          ))}
          <line x1={NOW * 10} x2={NOW * 10} y1="-3" y2="40" {...stylex.props(s.nowLine)} />
        </svg>
        <div aria-hidden="true" {...stylex.props(s.axis)}>
          <span>Midnight</span>
          <span>Noon</span>
          <span>Midnight</span>
        </div>
        <div {...stylex.props(s.minutes)}>
          {[2, 5].map(minutes => (
            <Button key={minutes} label={\`Water \${minutes} min\`} width="100%" isDisabled={tier.isWatering} onClick={() => onWater(minutes)} />
          ))}
        </div>
        <div style={{marginBlockStart: 16}}>
          <Switch
            label="Pause watering"
            labelPosition="start"
            labelSpacing="spread"
            width="100%"
            value={Boolean(tier.isPaused)}
            onChange={onPause}
          />
        </div>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function VerticalFarmRackConsole() {
  const isNarrow = useMediaQuery('(max-width: 1199px)');
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [tiers, setTiers] = useState(INITIAL);
  const [reading, setReading] = useState<ReadingId>('ph');
  const [selected, setSelected] = useState('2-3');
  const [isOpen, setIsOpen] = useState(false);
  const [rack, setRack] = useState(2);

  const spec = READINGS.find(item => item.id === reading) ?? READINGS[0];
  const problems = tiers
    .filter(tier => !tier.isEmpty)
    .flatMap(tier => READINGS.filter(item => Math.abs(offBy(tier, item)) > 1.001).map(item => ({tier, spec: item})));
  const tier = tiers.find(item => item.id === selected) ?? tiers[0];

  const update = (id: string, patch: (tier: Tier) => Tier) =>
    setTiers(list => list.map(item => (item.id === id ? patch(item) : item)));
  const select = (id: string) => {
    setSelected(id);
    setIsOpen(true);
  };
  const correct = (id: string, which: ReadingId) =>
    update(id, item => ({...item, values: {...item.values, [which]: CROPS[item.crop].target[which]}}));
  const correctAll = () => {
    for (const problem of problems) correct(problem.tier.id, problem.spec.id);
  };

  const panel = (
    <TierPanel
      tier={tier}
      onCorrect={which => correct(tier.id, which)}
      onWater={() => update(tier.id, item => ({...item, isWatering: true, manual: [...item.manual, NOW]}))}
      onPause={isPaused => update(tier.id, item => ({...item, isPaused, isWatering: isPaused ? false : item.isWatering}))}
      onClose={isNarrow ? () => setIsOpen(false) : undefined}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--vf-brand)" />
                <path d="M7 21.5h14M7 15.5h14" stroke="var(--vf-on-brand)" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M14 15.5C9.5 15 8.5 10.5 9 7c4 .5 5.5 4 5 8.5zM14 15.5C17.5 15 19.5 12 19 9c-3.5.2-5.5 3-5 6.5z" fill="var(--vf-on-brand)" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Grow Room A
                </Heading>
              </div>
              <span {...stylex.props(s.headerNote)}>{isCompact ? '2:30 PM' : 'Saturday, July 4, 2:30 PM'}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Racks">
            <div {...stylex.props(s.main)}>
              <div>
                <div {...stylex.props(s.headRow)}>
                  <h2 aria-live="polite" {...stylex.props(s.headline)}>
                    {problems.length === 0
                      ? 'Every tier is on target'
                      : \`\${problems.length} \${problems.length === 1 ? 'reading' : 'readings'} off target\`}
                  </h2>
                  {problems.length > 1 && <Button label="Correct all" onClick={correctAll} style={{flexShrink: 0}} />}
                </div>
                {problems.length === 0 ? (
                  <p {...stylex.props(s.note)}>31 tiers growing, one being cleaned.</p>
                ) : (
                  <div {...stylex.props(s.problems)}>
                    {problems.map(problem => {
                      const isHigh = offBy(problem.tier, problem.spec) > 0;
                      return (
                        <button
                          key={\`\${problem.tier.id}\${problem.spec.id}\`}
                          type="button"
                          onClick={() => {
                            setReading(problem.spec.id);
                            setRack(problem.tier.rack);
                            select(problem.tier.id);
                          }}
                          {...stylex.props(s.problem, isHigh ? s.veryHigh : s.veryLow)}>
                          {problem.spec.label} {isHigh ? 'high' : 'low'}, rack {problem.tier.rack} tier {problem.tier.level}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div {...stylex.props(s.top)} style={{alignItems: 'center'}}>
                <SegmentedControl
                  value={reading}
                  onChange={value => setReading(value as ReadingId)}
                  label="Reading"
                  layout={isCompact ? 'fill' : 'hug'}
                  style={isCompact ? {width: '100%'} : undefined}>
                  {READINGS.map(item => (
                    <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                  ))}
                </SegmentedControl>
                <div {...stylex.props(s.legend)}>
                  Low
                  <span aria-hidden="true" {...stylex.props(s.scale)}>
                    <span {...stylex.props(s.swatch, s.veryLow)} />
                    <span {...stylex.props(s.swatch, s.low)} />
                    <span {...stylex.props(s.swatch, s.ok)} />
                    <span {...stylex.props(s.swatch, s.high)} />
                    <span {...stylex.props(s.swatch, s.veryHigh)} />
                  </span>
                  High
                </div>
              </div>

              {isCompact && (
                <SegmentedControl value={String(rack)} onChange={value => setRack(Number(value))} label="Rack" layout="fill">
                  {RACKS.map(item => (
                    <SegmentedControlItem key={item} value={String(item)} label={\`Rack \${item}\`} />
                  ))}
                </SegmentedControl>
              )}
              <div {...stylex.props(s.racks)}>
                {RACKS.filter(item => !isCompact || item === rack).map(item => (
                  <Rack
                    key={item}
                    rack={item}
                    tiers={tiers.filter(row => row.rack === item)}
                    spec={spec}
                    isLong={isNarrow}
                    selected={isNarrow && !isOpen ? null : selected}
                    onSelect={select}
                  />
                ))}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={368} padding={0} role="complementary" label="Selected tier">
              {panel}
            </LayoutPanel>
          )
        }
      />
      {isNarrow && !isCompact && (
        <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Selected tier" width={384} padding={0}>
          {panel}
        </Drawer>
      )}
      {isCompact && (
        <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Selected tier" padding={0} height="hug">
          {panel}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};