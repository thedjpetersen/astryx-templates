var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Climate Risk Asset Map: what flood, heat and fire could cost each building.
 *
 * Frame: LayoutHeader (mark, portfolio, hazard switch) | LayoutContent: a
 * full-bleed map of Carraway Sound with hazard extents, twelve buildings and a
 * floating year slider | LayoutPanel end 380: expected loss a year, its path to
 * 2060, and every building ranked by loss with a protection to switch on.
 *
 * The year and the emissions path set one severity number. It grows the flooded
 * strip along the real drawn shore, the hot rings and the fire zones, and each
 * building's loss is measured from its distance to those same shapes.
 *
 * Responsive contract:
 * - >=1100px: map and ranking side by side.
 * - <1100px: ranking moves under the map and the page scrolls.
 * - <640px: the map is square, only the chosen building is named, and the year
 *   control sits below the map instead of on it.
 *
 * Container policy: map first; only the year control floats as a card.
 *
 * Color policy: petrol for actions; blue flood, amber heat, brick fire, always
 * with a word or a pattern.
 *
 * Fixture policy: invented coast and buildings; hand-set hazard curves, no tiles.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {
  AnchorIcon,
  Building2Icon,
  GrapeIcon,
  HospitalIcon,
  HouseIcon,
  PauseIcon,
  PlayIcon,
  SailboatIcon,
  ServerIcon,
  SnowflakeIcon,
  SunIcon,
  TentTreeIcon,
  UmbrellaIcon,
  WarehouseIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= GROUND =============

type Spot = [number, number];

/** The map is a 1000 by 1000 world; sea to the west, the sound cutting east. */
const SHORE: Spot[] = [[236, -60], [262, 60], [306, 150], [282, 240], [334, 322], [322, 400], [392, 452], [500, 468], [612, 498], [700, 536], [728, 584], [690, 622], [600, 632], [506, 642], [432, 682], [410, 752], [456, 832], [440, 912], [486, 1060]];
const RIVER: Spot[] = [[1060, 96], [968, 190], [902, 256], [884, 340], [822, 402], [792, 470], [716, 566]];
const CREEK: Spot[] = [[1060, 700], [960, 690], [890, 640], [800, 636], [712, 598]];

const CITY: Spot = [606, 392];
const RIDGES: Spot[] = [[640, 150], [806, 852]];

/** Points along a smooth curve through the given spots. */
function smooth(spots: Spot[], rough = 0, steps = 14): Spot[] {
  const found: Spot[] = [];
  for (let i = 0; i < spots.length - 1; i++) {
    const [a, b, c, d] = [spots[Math.max(0, i - 1)], spots[i], spots[i + 1], spots[Math.min(spots.length - 1, i + 2)]];
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      // A small ripple keeps the shore from looking drawn with a ruler.
      const ripple = (Math.sin((i * steps + j) * 1.3) * 1.6 + Math.sin((i * steps + j) * 0.55) * 3) * rough;
      found.push([at(0) + ripple, at(1) + ripple * 0.7]);
    }
  }
  found.push(spots[spots.length - 1]);
  return found;
}

function trace(spots: Spot[]): string {
  return spots.map(([x, y], i) => \`\${i ? 'L' : 'M'}\${x.toFixed(1)} \${y.toFixed(1)}\`).join('');
}

const SHORE_LINE = smooth(SHORE, 1);
const RIVER_LINE = smooth(RIVER, 0.5);
const CREEK_LINE = smooth(CREEK, 0.5);
const LAND = \`\${trace(SHORE_LINE)}L1060 1060L1060 -60Z\`;
const WATER_SPOTS = [...SHORE_LINE, ...RIVER_LINE, ...CREEK_LINE];

/** A lopsided ring, the shape of a contour line. */
function ring([cx, cy]: Spot, radius: number, seed: number, squash = 0.72): string {
  return \`\${trace(Array.from({length: 72}, (_, i) => ringSpot([cx, cy], radius, seed, squash, (i / 72) * Math.PI * 2)))}Z\`;
}

function ringSpot([cx, cy]: Spot, radius: number, seed: number, squash: number, angle: number): Spot {
  const wobble = 1 + Math.sin(angle * 2 + seed) * 0.13 + Math.sin(angle * 3 + seed * 2.3) * 0.08 + Math.sin(angle * 5 + seed) * 0.035;
  return [cx + Math.cos(angle) * radius * wobble, cy + Math.sin(angle) * radius * wobble * squash];
}

function gap([ax, ay]: Spot, [bx, by]: Spot): number {
  return Math.hypot(ax - bx, ay - by);
}

// ============= HAZARDS =============

type Path = 'current' | 'fast';
type Hazard = 'flood' | 'heat' | 'fire';

const HAZARDS: Hazard[] = ['flood', 'heat', 'fire'];
const FIRST_YEAR = 2025;
const LAST_YEAR = 2060;

/** 0 is today's climate, 1 is 2060 on the current path. */
function severity(year: number, path: Path): number {
  const t = (year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR);
  return path === 'current' ? Math.pow(t, 1.15) : 0.4 * (1 - Math.exp(-t * 2.6));
}

/** How far inland a once-a-decade flood reaches, in map units. */
function floodReach(level: number): number {
  return 14 + 66 * level;
}

function hotDays(from: number, level: number): number {
  return (9 + 62 * level) * Math.exp(-Math.pow(from / 300, 2)) + 3 + 9 * level;
}

/** Distance from the city center where a number of hot days is reached. */
function hotRadius(days: number, level: number): number {
  const share = (days - 3 - 9 * level) / (9 + 62 * level);
  return share <= 0 || share >= 1 ? 0 : 300 * Math.sqrt(-Math.log(share));
}

function fireChance(spot: Spot, level: number): number {
  const near = Math.min(...RIDGES.map(ridge => gap(spot, ridge)));
  return (0.35 + 2.9 * level) * Math.exp(-Math.pow(near / 165, 2));
}

function fireRadius(level: number): number {
  return 105 + 100 * level;
}

// ============= BUILDINGS =============

interface Building {
  id: string;
  name: string;
  icon: LucideIcon;
  spot: Spot;
  /** Millions of dollars. */
  value: number;
  /** How badly hot days hurt it, 0 to 1. */
  heat: number;
  /** Where its name goes. */
  label: 'right' | 'left' | 'below';
  guard: {what: string; hazard: Hazard; cost: number; cuts: number};
}

const BUILDINGS: Building[] = [
  {id: 'port', name: 'Port terminal', icon: AnchorIcon, spot: [474, 436], value: 118, heat: 0.4, label: 'left', guard: {what: 'Raise the quay wall', hazard: 'flood', cost: 6.4, cuts: 0.75}},
  {id: 'tower', name: 'Harbor Tower', icon: Building2Icon, spot: [590, 452], value: 164, heat: 0.5, label: 'below', guard: {what: 'Flood gates and sealed basement', hazard: 'flood', cost: 3.8, cuts: 0.8}},
  {id: 'hospital', name: 'St. Brannoc Hospital', icon: HospitalIcon, spot: [648, 322], value: 142, heat: 0.9, label: 'right', guard: {what: 'Second chiller and shaded roof', hazard: 'heat', cost: 2.9, cuts: 0.65}},
  {id: 'data', name: 'Data center', icon: ServerIcon, spot: [502, 318], value: 96, heat: 1, label: 'left', guard: {what: 'Closed-loop cooling', hazard: 'heat', cost: 4.2, cuts: 0.7}},
  {id: 'homes', name: 'Millrace homes', icon: HouseIcon, spot: [836, 468], value: 58, heat: 0.4, label: 'right', guard: {what: 'River levee, shared cost', hazard: 'flood', cost: 2.2, cuts: 0.7}},
  {id: 'depot', name: 'Eastgate depot', icon: WarehouseIcon, spot: [856, 592], value: 47, heat: 0.7, label: 'right', guard: {what: 'Move the loading yard uphill', hazard: 'flood', cost: 1.6, cuts: 0.85}},
  {id: 'cold', name: 'South cold store', icon: SnowflakeIcon, spot: [566, 676], value: 39, heat: 0.95, label: 'right', guard: {what: 'Lift the power room', hazard: 'flood', cost: 0.9, cuts: 0.75}},
  {id: 'marina', name: 'Marina village', icon: SailboatIcon, spot: [462, 742], value: 44, heat: 0.2, label: 'right', guard: {what: 'Floating docks and raised ground floors', hazard: 'flood', cost: 2.6, cuts: 0.6}},
  {id: 'hotel', name: 'Dunes hotel', icon: UmbrellaIcon, spot: [368, 262], value: 52, heat: 0.3, label: 'below', guard: {what: 'Rebuild the dune ridge', hazard: 'flood', cost: 1.8, cuts: 0.7}},
  {id: 'lodge', name: 'Ridge lodge', icon: TentTreeIcon, spot: [676, 176], value: 31, heat: 0.2, label: 'right', guard: {what: 'Clear 100 ft and fit ember vents', hazard: 'fire', cost: 0.4, cuts: 0.7}},
  {id: 'vines', name: 'Hollow vineyard', icon: GrapeIcon, spot: [772, 820], value: 27, heat: 0.8, label: 'right', guard: {what: 'Firebreak and water tank', hazard: 'fire', cost: 0.5, cuts: 0.65}},
  {id: 'solar', name: 'Lowfield solar', icon: SunIcon, spot: [900, 748], value: 36, heat: 0.35, label: 'below', guard: {what: 'Graze the grass short', hazard: 'fire', cost: 0.2, cuts: 0.6}},
];

const WATER_GAP = new Map(BUILDINGS.map(one => [one.id, Math.min(...WATER_SPOTS.map(spot => gap(spot, one.spot)))]));

interface Exposure {
  /** Expected loss a year in millions, by hazard. */
  loss: Record<Hazard, number>;
  total: number;
  /** Feet of water in a once-a-decade flood. */
  water: number;
  days: number;
  /** Percent chance of fire in a year. */
  fire: number;
}

function exposureOf(building: Building, level: number, isGuarded: boolean): Exposure {
  const water = Math.max(0, (floodReach(level) - WATER_GAP.get(building.id)!) / 9);
  const days = hotDays(gap(building.spot, CITY), level);
  const fire = fireChance(building.spot, level);
  const loss: Record<Hazard, number> = {
    flood: building.value * Math.min(0.045, water * 0.0062),
    heat: building.value * building.heat * days * 0.00021,
    fire: building.value * (fire / 100) * 0.55,
  };
  if (isGuarded) loss[building.guard.hazard] *= 1 - building.guard.cuts;
  return {loss, total: loss.flood + loss.heat + loss.fire, water, days, fire};
}

function lossAt(year: number, path: Path, guards: Set<string>, shown: Hazard | 'all'): number {
  const level = severity(year, path);
  return BUILDINGS.reduce((sum, one) => {
    const exposure = exposureOf(one, level, guards.has(one.id));
    return sum + (shown === 'all' ? exposure.total : exposure.loss[shown]);
  }, 0);
}

// ============= WORDS =============

/** Takes millions of dollars. */
function money(value: number): string {
  if (value >= 100) return \`$\${Math.round(value)}M\`;
  if (value < 0.005) return '$0';
  if (value >= 0.995) return \`$\${value.toFixed(1)}M\`;
  return \`$\${Math.round(value * 100) * 10}K\`;
}

const HAZARD_WORD: Record<Hazard, string> = {flood: 'Flood', heat: 'Heat', fire: 'Wildfire'};

function measure(hazard: Hazard, exposure: Exposure): string {
  if (hazard === 'flood') return exposure.water === 0 ? 'Stays dry' : \`\${exposure.water.toFixed(1)} ft of water, once a decade\`;
  if (hazard === 'heat') return \`\${Math.round(exposure.days)} days a year above 95 °F\`;
  return exposure.fire < 0.05 ? 'Far from the hills' : \`\${exposure.fire.toFixed(1)}% chance a year\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0F5A66, #86D3DF)',
  '--color-text-accent': 'light-dark(#0F5A66, #86D3DF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04252B)',
  '--color-accent-muted': 'light-dark(#E6F1F2, #15303A)',
  '--color-background-body': 'light-dark(#FFFFFF, #121516)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121516)',
  '--color-text-secondary': 'light-dark(#566166, #A3AEB2)',
  '--clim-sea': 'light-dark(#D3E3EA, #0A161C)',
  '--clim-sea-line': 'light-dark(#BCD3DD, #13242C)',
  '--clim-land': 'light-dark(#F3F1E9, #1C1F1C)',
  '--clim-town': 'light-dark(#E6E2D6, #292C28)',
  '--clim-hill': 'light-dark(#D9D6C4, #333830)',
  '--clim-road': 'light-dark(#FFFFFF, #30352F)',
  '--clim-shore': 'light-dark(#8FAFBC, #365260)',
  '--clim-flood': 'light-dark(#1F77C9, #57AEF5)',
  '--clim-heat': 'light-dark(#E09A12, #F0B545)',
  '--clim-fire': 'light-dark(#BF4124, #F0825F)',
  '--clim-halo': 'light-dark(rgba(255, 255, 255, 0.86), rgba(12, 16, 17, 0.82))',
  '--clim-track': 'light-dark(#E7E9E9, #2A2F31)',
} as CSSProperties;

const HAZARD_INK: Record<Hazard, string> = {flood: 'var(--clim-flood)', heat: 'var(--clim-heat)', fire: 'var(--clim-fire)'};

const NO_END = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 10, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- map ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  mapFrame: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: {default: 1, [NO_END]: 0}},
  map: {
    position: 'relative',
    flexGrow: {default: 1, [NO_END]: 0},
    minHeight: {default: 560, [PHONE]: 0},
    height: {default: 'auto', [NO_END]: 700, [PHONE]: 'auto'},
    aspectRatio: {default: 'auto', [PHONE]: '1 / 1'},
    overflow: 'hidden',
    backgroundColor: 'var(--clim-sea)',
  },
  svg: {position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  pin: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: {default: 40, [PHONE]: 32},
    height: {default: 40, [PHONE]: 32},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    transform: 'translate(-50%, -50%)',
    boxShadow: {default: 'var(--shadow-med)', ':hover': 'var(--shadow-high)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  pinAt: (left: number, top: number) => ({left, top}),
  pinOn: {zIndex: 3, backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  pinRing: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  pinName: {position: 'absolute', zIndex: 2, paddingInline: 6, paddingBlock: 1, borderRadius: 5, backgroundColor: 'var(--clim-halo)', fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', pointerEvents: 'none'},
  pinRight: {transform: 'translateY(-50%)'},
  pinLeft: {transform: 'translate(-100%, -50%)'},
  pinBelow: {transform: 'translateX(-50%)'},
  legend: {position: 'absolute', zIndex: 2, insetInlineStart: {default: 16, [PHONE]: 10}, insetBlockStart: {default: 16, [PHONE]: 10}, display: 'grid', gap: {default: 6, [PHONE]: 3}, margin: 0, paddingBlock: {default: 10, [PHONE]: 6}, paddingInline: {default: 12, [PHONE]: 9}, listStyle: 'none', borderRadius: 10, backgroundColor: 'var(--clim-halo)', fontSize: 13, lineHeight: '18px'},
  legendItem: {display: 'flex', alignItems: 'center', gap: 8},
  time: {
    position: {default: 'absolute', [PHONE]: 'static'},
    zIndex: 4,
    insetInlineStart: 16,
    insetBlockEnd: 16,
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [PHONE]: 'auto minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 16,
    rowGap: 12,
    width: {default: 'min(680px, calc(100% - 32px))', [PHONE]: 'auto'},
    boxSizing: 'border-box',
    paddingBlock: 12,
    paddingInline: 16,
    borderRadius: {default: 14, [PHONE]: 0},
    borderBottomWidth: {default: 0, [PHONE]: 1},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'var(--shadow-med)', [PHONE]: 'none'},
  },
  play: {display: 'flex', alignItems: 'center', gap: 10},
  year: {fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.02em', minWidth: 58},
  pathPick: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},

  // ---- ranking ----
  side: {paddingBlock: 18, borderTopWidth: {default: 0, [NO_END]: 1, [PHONE]: 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  summary: {paddingInline: {default: 24, [PHONE]: 16}},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  big: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockStart: 6},
  bigNumber: {fontSize: 36, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em'},
  sentence: {margin: 0, marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  chart: {marginBlockStart: 12, height: 132},
  rankHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBlockStart: 18, paddingBlockEnd: 6, paddingInline: {default: 24, [PHONE]: 16}},
  list: {margin: 0, padding: 0, paddingInline: {default: 12, [PHONE]: 4}, listStyle: 'none'},
  item: {borderRadius: 'var(--radius-element)'},
  itemOn: {backgroundColor: 'var(--color-accent-muted)'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    rowGap: 5,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 12,
    paddingBlock: 9,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowName: {fontWeight: 600},
  bar: {gridColumn: '1 / -1', display: 'flex', gap: 1.5, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--clim-track)'},
  barPart: (width: string, ink: string) => ({width, backgroundColor: ink}),
  detail: {paddingInline: 12, paddingBlockEnd: 14},
  facts: {margin: 0, marginBlockStart: 2},
  fact: {display: 'grid', gridTemplateColumns: '10px 62px minmax(0, 1fr) auto', columnGap: 8, alignItems: 'center', paddingBlock: 4, fontSize: 13, lineHeight: '18px'},
  dot: (ink: string) => ({width: 10, height: 10, borderRadius: 3, backgroundColor: ink}),
  factName: {fontWeight: 600},
  factNote: {margin: 0, color: 'var(--color-text-secondary)'},
  factLoss: {margin: 0, fontWeight: 600},
  guard: {marginBlockStart: 10, paddingBlockStart: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border-emphasized)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="1.700">
        <path d="M14 5.500c4.500 0 8.500 3 8.500 8s-3.500 9-8.700 9-8.300-3.800-8.300-8.500 4-8.500 8.500-8.500Z" />
        <path d="M14.500 9.500c2.600.200 4.300 2 4.200 4.400-.100 2.700-2.200 4.700-4.800 4.700s-4.500-2-4.400-4.600c.100-2.500 2.300-4.700 5-4.500Z" />
      </g>
      <circle cx="14.200" cy="14" r="1.900" fill="var(--color-on-accent)" />
    </svg>
  );
}

function useSize(): [(element: HTMLElement | null) => void, number, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const box = entries[0].contentRect;
      setSize([Math.floor(box.width), Math.floor(box.height)]);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size[0], size[1]];
}

const ROADS = [
  trace(smooth([[1060, 300], [900, 330], [760, 372], [640, 384], [560, 372], [440, 330], [366, 232], [350, 120], [330, -40]])),
  trace(smooth([[640, 384], [690, 470], [768, 530], [800, 600], [760, 690], [640, 720], [520, 740], [500, 860], [560, 1040]])),
  trace(smooth([[760, 372], [742, 260], [700, 160], [720, 40], [700, -40]])),
  trace(smooth([[760, 690], [860, 720], [960, 800], [1060, 830]])),
];

const BLOCKS: Spot[] = Array.from({length: 74}, (_, i): Spot => {
  const angle = i * 2.399;
  const reach = Math.sqrt(i) * 13.5;
  return [CITY[0] + Math.cos(angle) * reach * 1.25, CITY[1] - 6 + Math.sin(angle) * reach * 0.62];
});

interface MapProps {
  year: number;
  path: Path;
  shown: Hazard | 'all';
  guards: Set<string>;
  selectedId: string;
  onSelect: (id: string) => void;
}

function RiskMap({year, path, shown, guards, selectedId, onSelect}: MapProps) {
  const [attach, width, height] = useSize();
  const level = severity(year, path);
  // Every building sits between 150 and 850 down, so never zoom past that band.
  // A wider map shows more sea on the left.
  const scale = Math.max(height / 1000, Math.min(width / 1000, height / 780));
  const offsetX = width - 1000 * scale;
  const offsetY = Math.max(height - 1000 * scale, Math.min(0, height / 2 - 500 * scale));
  const isTight = width < 620;
  const reach = floodReach(level);
  const has = (hazard: Hazard) => shown === 'all' || shown === hazard;
  const rings = [20, 35, 50].map(days => ({days, radius: hotRadius(days, level)})).filter(one => one.radius > 40);
  const worst = Math.max(...BUILDINGS.map(one => exposureOf(one, 1, false).total));

  return (
    <div ref={attach} {...stylex.props(s.map)} role="group" aria-label={\`Map of Carraway Sound in \${year}\`}>
      {width > 0 && (
        <>
          <svg width={width} height={height} {...stylex.props(s.svg)} aria-hidden="true">
            <defs>
              <clipPath id="clim-land">
                <path d={LAND} />
              </clipPath>
              <pattern id="clim-fire" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
                <path d="M0 0V9" stroke="var(--clim-fire)" strokeWidth="3.500" />
              </pattern>
              <radialGradient id="clim-heat">
                <stop offset="0" stopColor="var(--clim-heat)" stopOpacity={0.2 + 0.45 * level} />
                <stop offset="0.55" stopColor="var(--clim-heat)" stopOpacity={0.1 + 0.2 * level} />
                <stop offset="1" stopColor="var(--clim-heat)" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g transform={\`translate(\${offsetX} \${offsetY}) scale(\${scale})\`}>
              {[16, 34, 56].map((wide, i) => (
                <path key={wide} d={trace(SHORE_LINE)} fill="none" stroke="var(--clim-sea-line)" strokeWidth={wide * 2} opacity={0.55 - i * 0.14} strokeLinejoin="round" />
              ))}
              <path d={LAND} fill="var(--clim-land)" />
              <path d={ring([196, 640], 52, 1.4)} fill="var(--clim-land)" stroke="var(--clim-shore)" strokeWidth="1.500" />
              <path d={ring([262, 742], 24, 3.1)} fill="var(--clim-land)" stroke="var(--clim-shore)" strokeWidth="1.500" />

              <g clipPath="url(#clim-land)">
                {RIDGES.map((ridge, i) => [220, 180, 142, 106, 72, 40].map((radius, j) => <path key={\`\${i}-\${radius}\`} d={ring([ridge[0] + j * 5, ridge[1] - j * 4], radius, 2.2 + i * 1.7)} fill="var(--clim-hill)" fillOpacity="0.16" stroke="var(--clim-hill)" strokeWidth="1.500" />))}
                <path d={ring([CITY[0], CITY[1] - 4], 152, 0.6, 0.5)} fill="var(--clim-town)" />
                {has('heat') && <ellipse cx={CITY[0]} cy={CITY[1]} rx={260 + 130 * level} ry={230 + 110 * level} fill="url(#clim-heat)" />}
                {ROADS.map((road, i) => (
                  <path key={i} d={road} fill="none" stroke="var(--clim-road)" strokeWidth={i < 2 ? 6 : 4} />
                ))}
                {BLOCKS.map(([x, y], i) => (
                  <rect key={i} x={x - 4} y={y - 3} width={6 + (i % 3) * 2} height={6} fill="var(--clim-hill)" />
                ))}

                {has('fire') &&
                  RIDGES.map((ridge, i) => (
                    <g key={i}>
                      <path d={ring(ridge, fireRadius(level), 2.2 + i * 1.7)} fill="url(#clim-fire)" opacity={0.28 + 0.3 * level} />
                      <path d={ring(ridge, fireRadius(level), 2.2 + i * 1.7)} fill="none" stroke="var(--clim-fire)" strokeWidth="2" />
                    </g>
                  ))}
                {has('heat') &&
                  rings.map(one => (
                    <g key={one.days}>
                      <path d={ring(CITY, one.radius, 0.9, 0.86)} fill="none" stroke="var(--clim-heat)" strokeWidth="1.750" strokeDasharray="8 6" />
                    </g>
                  ))}
                {has('flood') && (
                  <g fill="none" stroke="var(--clim-flood)" strokeLinejoin="round" strokeLinecap="round">
                    <g opacity="0.3" strokeWidth={reach * 2}>
                      <path d={\`\${trace(SHORE_LINE)}M\${trace(RIVER_LINE).slice(1)}M\${trace(CREEK_LINE).slice(1)}\`} />
                    </g>
                    <g opacity="0.38" strokeWidth={reach}>
                      <path d={\`\${trace(SHORE_LINE)}M\${trace(RIVER_LINE).slice(1)}M\${trace(CREEK_LINE).slice(1)}\`} />
                    </g>
                  </g>
                )}
                <path d={trace(RIVER_LINE)} fill="none" stroke="var(--clim-sea)" strokeWidth="11" strokeLinecap="round" />
                <path d={trace(CREEK_LINE)} fill="none" stroke="var(--clim-sea)" strokeWidth="6" strokeLinecap="round" />
              </g>
              <path d={trace(SHORE_LINE)} fill="none" stroke="var(--clim-shore)" strokeWidth="2" strokeLinejoin="round" />
            </g>
            {has('heat') &&
              !isTight &&
              rings.map(one => {
                const [x, y] = ringSpot(CITY, one.radius, 0.9, 0.86, -1.25);
                return (
                  <text key={one.days} x={offsetX + x * scale} y={offsetY + y * scale + 4} fontSize="12" fontWeight="600" textAnchor="middle" fill="var(--color-text-primary)" stroke="var(--clim-halo)" strokeWidth="5" paintOrder="stroke">
                    {one.days} hot days
                  </text>
                );
              })}
            {!isTight && (
              <>
            <text x={offsetX + 118 * scale} y={offsetY + 430 * scale} fontSize="15" fontStyle="italic" textAnchor="middle" fill="var(--color-text-secondary)">
              Carraway Bay
            </text>
            <text x={offsetX + 560 * scale} y={offsetY + 566 * scale} fontSize="15" fontStyle="italic" textAnchor="middle" fill="var(--color-text-secondary)">
              The Sound
            </text>
              </>
            )}
          </svg>

          {BUILDINGS.map(building => {
            const exposure = exposureOf(building, level, guards.has(building.id));
            const isOn = building.id === selectedId;
            const left = offsetX + building.spot[0] * scale;
            const top = offsetY + building.spot[1] * scale;
            const pull = isTight ? 20 : 25;
            // A name that would run off the map drops under its pin.
            const side = isTight || (building.label === 'right' && left + pull + building.name.length * 8 + 16 > width) ? 'below' : building.label;
            let turned = 0;
            return (
              <div key={building.id}>
                <button type="button" aria-pressed={isOn} aria-label={\`\${building.name}, \${money(exposure.total)} a year at risk\`} onClick={() => onSelect(building.id)} {...stylex.props(s.pin, s.pinAt(left, top), isOn && s.pinOn)}>
                  <svg viewBox="0 0 40 40" {...stylex.props(s.pinRing)} aria-hidden="true">
                    <circle cx="20" cy="20" r="17.500" fill="none" stroke={isOn ? 'transparent' : 'var(--clim-track)'} strokeWidth="4" />
                    {HAZARDS.filter(has).map(hazard => {
                      const share = (exposure.loss[hazard] / worst) * 0.96;
                      const start = turned;
                      turned += share;
                      return share < 0.004 ? null : <circle key={hazard} cx="20" cy="20" r="17.500" fill="none" stroke={HAZARD_INK[hazard]} strokeWidth="4" pathLength="1" strokeDasharray={\`\${share} 1\`} strokeDashoffset={-start} transform="rotate(-90 20 20)" />;
                    })}
                  </svg>
                  <Icon icon={building.icon} size="sm" />
                </button>
                {(!isTight || isOn) && (
                  <span
                    {...stylex.props(
                      s.pinName,
                      s.pinAt(side === 'below' ? left : side === 'right' ? left + pull : left - pull, side === 'below' ? top + pull - 1 : top),
                      side === 'right' && s.pinRight,
                      side === 'left' && s.pinLeft,
                      side === 'below' && s.pinBelow,
                    )}
                    aria-hidden="true"
                  >
                    {building.name}
                  </span>
                )}
              </div>
            );
          })}
          <ul {...stylex.props(s.legend)} aria-label="Hazards on the map">
            {HAZARDS.filter(has).map(hazard => (
              <li key={hazard} {...stylex.props(s.legendItem)}>
                <span {...stylex.props(s.dot(HAZARD_INK[hazard]))} />
                {isTight ? HAZARD_WORD[hazard] : {flood: 'Under water once a decade', heat: 'Days a year above 95 °F', fire: 'Wildfire reaches here'}[hazard]}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function LossChart({year, path, guards, shown}: {year: number; path: Path; guards: Set<string>; shown: Hazard | 'all'}) {
  const [attach, width] = useSize();
  const height = 132;
  const years = Array.from({length: LAST_YEAR - FIRST_YEAR + 1}, (_, i) => FIRST_YEAR + i);
  const top = lossAt(LAST_YEAR, 'current', new Set(), shown) * 1.08;
  const x = (at: number) => 2 + ((at - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * (width - 8);
  const y = (loss: number) => height - 22 - (loss / top) * (height - 34);
  const line = (which: Path, held: Set<string>) => trace(years.map((at): Spot => [x(at), y(lossAt(at, which, held, shown))]));
  const other: Path = path === 'current' ? 'fast' : 'current';
  const now = lossAt(year, path, guards, shown);
  const rungs = [1, 2, 4, 10, 20].filter(loss => loss < top && loss > top * 0.3).slice(-2);
  return (
    <div ref={attach} {...stylex.props(s.chart)}>
      {width > 0 && (
        <svg width={width} height={height} style={{display: 'block', fontFamily: 'inherit'}} role="img" aria-label={\`Expected loss reaches \${money(lossAt(LAST_YEAR, path, guards, shown))} a year by \${LAST_YEAR}\`}>
          {rungs.map(loss => (
            <g key={loss}>
              <path d={\`M0 \${y(loss)}H\${width}\`} stroke="var(--color-border)" />
              <text x="0" y={y(loss) - 4} fontSize="12" fill="var(--color-text-secondary)">
                \${loss}M
              </text>
            </g>
          ))}
          <path d={\`\${line(path, guards)}L\${x(LAST_YEAR)} \${y(0)}L\${x(FIRST_YEAR)} \${y(0)}Z\`} fill="var(--color-accent-muted)" />
          <path d={line(other, guards)} fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeDasharray="3 4" />
          {guards.size > 0 && <path d={line(path, new Set())} fill="none" stroke="var(--color-accent)" strokeWidth="1.250" opacity="0.5" />}
          <path d={line(path, guards)} fill="none" stroke="var(--color-accent)" strokeWidth="2.500" />
          <path d={\`M0 \${y(0)}H\${width}\`} stroke="var(--color-border-emphasized)" />
          <path d={\`M\${x(year)} \${y(now)}V\${y(0)}\`} stroke="var(--color-accent)" />
          <text x={width - 6} y={y(lossAt(2059, other, guards, shown)) + (other === 'current' ? 16 : -8)} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)" stroke="var(--color-accent-muted)" strokeWidth="4" paintOrder="stroke">
            {other === 'current' ? '' : 'With fast cuts'}
          </text>
          <circle cx={x(year)} cy={y(now)} r="5" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2.500" />
          {[2025, 2040, 2060].map(at => (
            <text key={at} x={x(at)} y={height - 5} fontSize="12" textAnchor={at === 2025 ? 'start' : at === 2060 ? 'end' : 'middle'} fill="var(--color-text-secondary)">
              {at}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function ClimateRiskAssetMap() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const [year, setYear] = useState(2050);
  const [path, setPath] = useState<Path>('current');
  const [shown, setShown] = useState<Hazard | 'all'>('all');
  const [guards, setGuards] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState('tower');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => setYear(now => Math.min(LAST_YEAR, now + 1)), 130);
    return () => clearInterval(timer);
  }, [isPlaying]);
  if (isPlaying && year >= LAST_YEAR) setIsPlaying(false);

  const level = severity(year, path);
  const ranked = useMemo(() => {
    const lossOf = (exposure: Exposure) => (shown === 'all' ? exposure.total : exposure.loss[shown]);
    return BUILDINGS.map(building => {
      const exposure = exposureOf(building, level, guards.has(building.id));
      return {building, exposure, loss: lossOf(exposure)};
    }).sort((a, b) => b.loss - a.loss);
  }, [level, guards, shown]);
  const total = ranked.reduce((sum, one) => sum + one.loss, 0);
  const today = lossAt(FIRST_YEAR, path, guards, shown);
  const spent = BUILDINGS.filter(one => guards.has(one.id)).reduce((sum, one) => sum + one.guard.cost, 0);
  const avoided = lossAt(year, path, new Set(), shown) - lossAt(year, path, guards, shown);
  const longest = Math.max(...ranked.map(one => one.loss), 0.01);

  const protect = (id: string, isOn: boolean) => {
    const next = new Set(guards);
    if (isOn) next.add(id);
    else next.delete(id);
    setGuards(next);
  };

  const panel = (
    <div {...stylex.props(s.side)}>
      <section {...stylex.props(s.summary)} aria-label="Expected loss" aria-live="polite">
        <Heading level={2} xstyle={s.sideTitle}>
          {shown === 'all' ? 'Expected loss' : \`\${HAZARD_WORD[shown]} loss\`} in {year}
        </Heading>
        <div {...stylex.props(s.big)}>
          <span {...stylex.props(s.bigNumber)}>{money(total)}</span>
          <span {...stylex.props(s.note)}>a year</span>
        </div>
        <p {...stylex.props(s.sentence)}>{guards.size > 0 && avoided >= 0.005 ? \`\${money(spent)} of protection avoids \${money(avoided)} a year.\` : year === FIRST_YEAR ? \`On \${money(BUILDINGS.reduce((sum, one) => sum + one.value, 0))} of property.\` : \`\${total / today >= 10 ? Math.round(total / today) : (total / today).toFixed(1)} times what it is today.\`}</p>
        <LossChart year={year} path={path} guards={guards} shown={shown} />
      </section>
      <div {...stylex.props(s.rankHead)}>
        <Heading level={2} xstyle={s.sideTitle}>
          Most at risk
        </Heading>
        <span {...stylex.props(s.small)}>Loss a year</span>
      </div>
      <ul {...stylex.props(s.list)}>
        {ranked.map(({building, exposure, loss}) => {
          const isOn = building.id === selectedId;
          const without = exposureOf(building, level, false).total;
          const saves = without - exposureOf(building, level, true).total;
          return (
            <li key={building.id} {...stylex.props(s.item, isOn && s.itemOn)}>
              <button type="button" aria-expanded={isOn} onClick={() => setSelectedId(isOn ? '' : building.id)} {...stylex.props(s.row)}>
                <span {...stylex.props(s.rowName)}>{building.name}</span>
                <span>{money(loss)}</span>
                <span {...stylex.props(s.bar)} aria-hidden="true">
                  {HAZARDS.filter(hazard => (shown === 'all' || shown === hazard) && exposure.loss[hazard] / longest > 0.006).map(hazard => (
                    <span key={hazard} {...stylex.props(s.barPart(\`\${(exposure.loss[hazard] / longest) * 100}%\`, HAZARD_INK[hazard]))} />
                  ))}
                </span>
              </button>
              {isOn && (
                <div {...stylex.props(s.detail)}>
                  <dl {...stylex.props(s.facts)}>
                    {HAZARDS.map(hazard => (
                      <div key={hazard} {...stylex.props(s.fact)}>
                        <span {...stylex.props(s.dot(HAZARD_INK[hazard]))} />
                        <dt {...stylex.props(s.factName)}>{HAZARD_WORD[hazard]}</dt>
                        <dd {...stylex.props(s.factNote)}>{measure(hazard, exposure)}</dd>
                        <dd {...stylex.props(s.factLoss)}>{money(exposure.loss[hazard])}</dd>
                      </div>
                    ))}
                  </dl>
                  <div {...stylex.props(s.guard)}>
                    <Switch label={building.guard.what} description={\`Costs \${money(building.guard.cost)}, \${saves < 0.005 ? 'saves nothing yet' : \`pays back in \${Math.max(1, Math.round(building.guard.cost / saves))} \${Math.round(building.guard.cost / saves) <= 1 ? 'year' : 'years'}\`}\`} value={guards.has(building.id)} onChange={value => protect(building.id, value)} labelPosition="start" labelSpacing="spread" width="100%" />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Carraway Sound
                </Heading>
                <span {...stylex.props(s.note)}>12 buildings</span>
              </div>
              <SegmentedControl label="Hazard" value={shown} onChange={value => setShown(value as Hazard | 'all')}>
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem value="flood" label="Flood" />
                <SegmentedControlItem value="heat" label="Heat" />
                <SegmentedControlItem value="fire" label="Wildfire" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Risk map">
            <div {...stylex.props(s.center)}>
              <div {...stylex.props(s.mapFrame)}>
                <RiskMap year={year} path={path} shown={shown} guards={guards} selectedId={selectedId} onSelect={setSelectedId} />
                <div {...stylex.props(s.time)}>
                  <div {...stylex.props(s.play)}>
                    <IconButton
                      label={isPlaying ? 'Pause' : 'Play the years'}
                      variant="secondary"
                      icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                      onClick={() => {
                        if (!isPlaying && year >= LAST_YEAR) setYear(FIRST_YEAR);
                        setIsPlaying(!isPlaying);
                      }}
                    />
                    <span {...stylex.props(s.year)}>{year}</span>
                  </div>
                  <Slider
                    label="Year"
                    isLabelHidden
                    min={FIRST_YEAR}
                    max={LAST_YEAR}
                    step={1}
                    value={year}
                    valueDisplay="none"
                    onChange={(value: number) => {
                      setIsPlaying(false);
                      setYear(value);
                    }}
                  />
                  <div {...stylex.props(s.pathPick)}>
                    <SegmentedControl label="Emissions" value={path} onChange={value => setPath(value as Path)}>
                      <SegmentedControlItem value="current" label="Current path" />
                      <SegmentedControlItem value="fast" label="Fast cuts" />
                    </SegmentedControl>
                  </div>
                </div>
              </div>
              {!hasEnd && panel}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={380} padding={0} label="Ranking">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};