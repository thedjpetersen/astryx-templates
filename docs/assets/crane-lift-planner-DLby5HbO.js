var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Crane Lift Planner: can this crane set that chiller on that roof today?
 *
 * Frame: LayoutHeader (mark, job, pick up or set down) | LayoutContent: a side
 * view drawn to scale, with the crane's load chart under it | LayoutPanel end
 * 356: share of capacity, setup, what hangs on the hook, checks and signatures.
 *
 * Boom length and radius give the angle; the angle gives tip height and how
 * close the boom passes to the roof edge; radius, boom, counterweight and wind
 * give capacity. Drag the hook in the drawing, or click a cell in the chart,
 * and every number, check and color is worked out again from those five values.
 * Changing anything clears the signatures.
 *
 * Responsive contract:
 * - >=1120px: drawing and chart left, plan right.
 * - <1120px: the plan follows the chart and the page scrolls.
 * - <640px: the drawing zooms to the crane and roof edge; the chart scrolls
 *   sideways inside its own frame with the boom column pinned.
 *
 * Container policy: one drawing, one table, one column of rows.
 *
 * Color policy: orange is the crane and every action. Green, ochre and red mean
 * under 75%, 75 to 100% and over the limit, always next to the number.
 *
 * Fixture policy: invented site and a made-up crane. Not for real lifts.
 */

import {
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= SITE, in feet and pounds =============

const PIVOT = {x: 3, y: 8};
const ROOF = {edge: 62, height: 64};
const TRUCK = 34;
const SPOT = 80;
const CHILLER = {weight: 20100, wide: 16, tall: 9};
const SPREADER = 1150;
const BLOCK = 620;
const SLINGS = 130;
const SLING_LIMIT = 8400;
const WIND_LIMIT = 25;

const BOOMS = [90, 110, 130, 150];
const RADII = [30, 40, 50, 60, 70, 80, 90, 100, 110];
const STRONGEST: Record<number, number> = {90: 150000, 110: 110000, 130: 84000, 150: 62000};

type SlingAngle = 60 | 45 | 30;

interface Plan {
  boom: number;
  radius: number;
  counterweight: number;
  wind: number;
  hasSpreader: boolean;
  slings: SlingAngle;
}

const FIRST_PLAN: Plan = {
  boom: 130,
  radius: SPOT,
  counterweight: 40000,
  wind: 12,
  hasSpreader: true,
  slings: 60,
};

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Degrees above level, or null when this boom cannot reach that radius safely. */
function boomAngle(boom: number, radius: number): number | null {
  const share = (radius - PIVOT.x) / boom;
  if (share <= 0 || share >= 1) return null;
  const angle = (Math.acos(share) * 180) / Math.PI;
  return angle > 80 || angle < 25 ? null : angle;
}

function reach(boom: number): [number, number] {
  return [
    Math.ceil(PIVOT.x + boom * Math.cos(toRadians(80))),
    Math.floor(PIVOT.x + boom * Math.cos(toRadians(25))),
  ];
}

/** Tipping falls away with radius; the boom's own strength caps it close in. */
function capacity(
  boom: number,
  radius: number,
  counterweight: number,
  wind: number,
): number | null {
  if (boomAngle(boom, radius) === null) return null;
  const tipping = (1100000 + 33 * counterweight) / (radius - 9) - 40 * boom;
  const calm = 1 - Math.max(0, wind - 10) * 0.012;
  return Math.max(0, Math.min(tipping, STRONGEST[boom])) * calm;
}

interface Worked {
  angle: number;
  tip: number;
  gross: number;
  limit: number;
  share: number;
  /** Feet between the boom and the roof edge, and the spot on the boom that is closest. */
  gap: number;
  near: [number, number];
  /** Feet of rope left between the block and the boom tip. */
  headroom: number;
  legLoad: number;
  slingTall: number;
  loadBottom: number;
}

function work(plan: Plan): Worked {
  const angle = boomAngle(plan.boom, plan.radius) ?? 45;
  const tip = PIVOT.y + plan.boom * Math.sin(toRadians(angle));
  const gross = CHILLER.weight + BLOCK + SLINGS + (plan.hasSpreader ? SPREADER : 0);
  const limit = capacity(plan.boom, plan.radius, plan.counterweight, plan.wind) ?? 1;
  const slingTall = (CHILLER.wide / 2) * Math.tan(toRadians(plan.slings)) * 0.8;
  // The load rides low over the street and rises to clear the roof edge.
  const rise = Math.max(0, Math.min(1, (plan.radius - 42) / 11));
  const loadBottom = 3 + rise * (ROOF.height + 2);
  const along = Math.min(
    plan.boom,
    (ROOF.edge - PIVOT.x) * Math.cos(toRadians(angle)) +
      (ROOF.height - PIVOT.y) * Math.sin(toRadians(angle)),
  );
  const nearX = PIVOT.x + along * Math.cos(toRadians(angle));
  const nearY = PIVOT.y + along * Math.sin(toRadians(angle));
  const isAbove =
    PIVOT.y + (ROOF.edge - PIVOT.x) * Math.tan(toRadians(angle)) > ROOF.height ||
    PIVOT.x + plan.boom * Math.cos(toRadians(angle)) < ROOF.edge;
  const gap = Math.hypot(nearX - ROOF.edge, nearY - ROOF.height) * (isAbove ? 1 : -1);
  return {
    angle,
    tip,
    gross,
    limit,
    gap,
    near: [nearX, nearY],
    slingTall,
    loadBottom,
    share: gross / limit,
    headroom: tip - (loadBottom + CHILLER.tall + slingTall + 6),
    legLoad: CHILLER.weight / 4 / Math.sin(toRadians(plan.slings)),
  };
}

type Zone = 'good' | 'close' | 'over';

function zoneOf(share: number): Zone {
  return share > 1 ? 'over' : share >= 0.75 ? 'close' : 'good';
}

const ZONE_INK: Record<Zone, string> = {
  good: 'var(--crn-good)',
  close: 'var(--crn-close)',
  over: 'var(--crn-over)',
};

interface Check {
  name: string;
  note: string;
  isGood: boolean;
}

function checksFor(plan: Plan, worked: Worked): Check[] {
  const pounds = (value: number) => \`\${Math.round(value).toLocaleString('en-US')} lb\`;
  return [
    {
      name: 'Under the crane’s limit',
      note: \`\${pounds(worked.gross)} on the hook, \${pounds(worked.limit)} allowed\`,
      isGood: worked.share <= 1,
    },
    {
      name: 'Boom clears the roof edge',
      note:
        worked.gap <= 0
          ? 'The boom would hit the building'
          : \`\${worked.gap.toFixed(0)} ft away, 8 ft needed\`,
      isGood: worked.gap >= 8,
    },
    {
      name: 'Room under the boom tip',
      note:
        worked.headroom < 0
          ? \`\${Math.abs(worked.headroom).toFixed(0)} ft short\`
          : \`\${worked.headroom.toFixed(0)} ft spare, 4 ft needed\`,
      isGood: worked.headroom >= 4,
    },
    {
      name: 'Slings strong enough',
      note: \`\${pounds(worked.legLoad)} on each, rated \${pounds(SLING_LIMIT)}\`,
      isGood: worked.legLoad <= SLING_LIMIT,
    },
    {
      name: 'Chiller casing protected',
      note: plan.hasSpreader
        ? 'Spreader bar keeps slings off it'
        : plan.slings === 60
          ? 'Slings steep enough to miss it'
          : 'Slings would squeeze the casing',
      isGood: plan.hasSpreader || plan.slings === 60,
    },
    {
      name: 'Wind under 25 mph',
      note: \`\${plan.wind} mph at the tip\`,
      isGood: plan.wind < WIND_LIMIT,
    },
  ];
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#C04A0A, #FFA061)',
  '--color-text-accent': 'light-dark(#A83F06, #FFA061)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1602)',
  '--color-accent-muted': 'light-dark(#FDEFE5, #35231A)',
  '--color-background-body': 'light-dark(#FFFFFF, #141516)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141516)',
  '--color-text-secondary': 'light-dark(#5F6265, #A9ACB0)',
  '--crn-sky': 'light-dark(#E7EFF4, #101820)',
  '--crn-sky-low': 'light-dark(#F7F6F1, #1B222A)',
  '--crn-far': 'light-dark(#D9E2E8, #1C2630)',
  '--crn-building': 'light-dark(#C9CED2, #333A42)',
  '--crn-window': 'light-dark(#E4E9EC, #262C33)',
  '--crn-parapet': 'light-dark(#8F979D, #58616B)',
  '--crn-ground': 'light-dark(#B9B4A8, #3A3833)',
  '--crn-crane': 'light-dark(#E0670F, #F58A3C)',
  '--crn-steel': 'light-dark(#33383D, #C6CBD0)',
  '--crn-load': 'light-dark(#FFFFFF, #E4E8EB)',
  '--crn-load-edge': 'light-dark(#4B545C, #20262B)',
  '--crn-halo': 'light-dark(rgba(255, 255, 255, 0.88), rgba(16, 20, 24, 0.84))',
  '--crn-good': 'light-dark(#2F8A54, #58B981)',
  '--crn-close': 'light-dark(#D9930F, #EDB544)',
  '--crn-over': 'light-dark(#C5382A, #EF7565)',
  '--crn-good-cell': 'light-dark(#E5F3EA, #1B3226)',
  '--crn-close-cell': 'light-dark(#FBEDCD, #3A2F16)',
  '--crn-over-cell': 'light-dark(#F9E1DD, #40211D)',
  '--crn-track': 'light-dark(#E8EAEC, #2C3034)',
} as CSSProperties;

const CELL: Record<Zone, string> = {
  good: 'var(--crn-good-cell)',
  close: 'var(--crn-close-cell)',
  over: 'var(--crn-over-cell)',
};

const NO_END = '@media (max-width: 1119px)';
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
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 10,
    minHeight: 36,
  },
  words: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 12,
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 0,
  },
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- drawing ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  scene: {
    position: 'relative',
    flexGrow: {default: 1, [NO_END]: 0},
    minHeight: {default: 420, [PHONE]: 0},
    height: {default: 'auto', [NO_END]: 520, [PHONE]: 400},
    overflow: 'hidden',
    backgroundColor: 'var(--crn-sky)',
    touchAction: 'pan-y',
  },
  svg: {
    position: 'absolute',
    inset: 0,
    display: 'block',
    fontFamily: 'inherit',
    userSelect: 'none',
  },
  handle: {
    cursor: 'ew-resize',
    outline: 'none',
    '--crn-focus': {default: '0', ':focus-visible': '1'},
  },
  focusRing: {opacity: 'var(--crn-focus)'},

  // ---- load chart ----
  chart: {
    paddingBlock: 14,
    paddingInline: {default: 20, [PHONE]: 16},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  chartHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 12,
    marginBlockEnd: 8,
  },
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  scroller: {
    overflowX: 'auto',
    marginInline: {default: 0, [PHONE]: -16},
    paddingInline: {default: 0, [PHONE]: 16},
  },
  table: {
    width: '100%',
    minWidth: 560,
    borderCollapse: 'separate',
    borderSpacing: 2,
    fontSize: 14,
    lineHeight: '20px',
    tableLayout: 'fixed',
  },
  boomHead: {
    width: 76,
    textAlign: 'start',
    fontWeight: 400,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 1,
    backgroundColor: 'var(--color-background-surface)',
    whiteSpace: 'nowrap',
  },
  radiusHead: {
    fontWeight: 400,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    paddingBlockEnd: 2,
  },
  headOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  cellBox: {padding: 0},
  cell: {
    display: 'block',
    width: '100%',
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 5,
    fontFamily: 'inherit',
    fontSize: 14,
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1.5px var(--color-text-secondary)'},
  },
  cellInk: (ground: string) => ({backgroundColor: ground}),
  cellNone: {
    display: 'grid',
    placeItems: 'center',
    height: 30,
    color: 'var(--color-text-disabled)',
  },
  cellNear: {boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)'},
  cellOn: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', fontWeight: 700},

  // ---- plan ----
  side: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: 26,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 20,
    borderTopWidth: {default: 0, [NO_END]: 1},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  big: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockStart: 2},
  bigNumber: {fontSize: 44, lineHeight: '50px', fontWeight: 600, letterSpacing: '-0.035em'},
  meter: {
    position: 'relative',
    height: 12,
    marginBlock: 8,
    borderRadius: 6,
    backgroundColor: 'var(--crn-track)',
    overflow: 'hidden',
  },
  meterInk: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    transitionProperty: 'width',
    transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  meterFill: (width: string, ink: string) => ({width, backgroundColor: ink}),
  meterMark: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: '75%',
    width: 2,
    backgroundColor: 'var(--color-background-surface)',
  },
  controls: {display: 'grid', gap: 16, marginBlockStart: 12},
  control: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
    fontSize: 14,
    lineHeight: '20px',
  },
  wide: {gridColumn: '1 / -1'},
  value: {fontWeight: 600},
  hangs: {margin: 0, marginBlockStart: 4},
  hang: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 38,
    borderBottomWidth: {default: 1, ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  hangSum: {margin: 0, fontWeight: 600},
  figure: {margin: 0, whiteSpace: 'nowrap'},
  checks: {margin: 0, marginBlockStart: 6, padding: 0, listStyle: 'none'},
  check: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    columnGap: 10,
    paddingBlock: 5,
    fontSize: 14,
    lineHeight: '20px',
  },
  mark: (ink: string) => ({color: ink}),
  checkMark: {display: 'flex', paddingBlockStart: 2},
  sign: {display: 'grid', gap: 8, marginBlockStart: 10},
  signed: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 36,
    fontSize: 14,
    lineHeight: '20px',
  },
  script: {
    fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive',
    fontStyle: 'italic',
    fontSize: 19,
    marginInlineStart: 'auto',
  },
});

// ============= DRAWING =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 21.500 19.500 7v8.500m0 0a2 2 0 1 1-2 2M5.500 21.500h8"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function useSize(): [(element: HTMLElement | null) => void, number, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries =>
      setSize([
        Math.floor(entries[0].contentRect.width),
        Math.floor(entries[0].contentRect.height),
      ]),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, size[0], size[1]];
}

/** Two chords and the lacing between them. */
function lattice(length: number, deep: number): string {
  const step = deep * 1.25;
  const nose = deep * 2;
  let path = \`M0 0L\${nose} \${-deep / 2}H\${length - nose}L\${length} 0L\${length - nose} \${deep / 2}H\${nose}Z\`;
  let isTop = true;
  for (let x = nose; x + step < length - nose; x += step) {
    path += \`M\${x} \${isTop ? -deep / 2 : deep / 2}L\${x + step} \${isTop ? deep / 2 : -deep / 2}\`;
    isTop = !isTop;
  }
  return path;
}

const SKYLINE: [number, number, number][] = [
  [-140, 34, 40],
  [-104, 52, 30],
  [-70, 28, 34],
  [-34, 44, 22],
  [172, 58, 40],
  [206, 36, 60],
  [262, 50, 40],
];

interface SceneProps {
  plan: Plan;
  worked: Worked;
  onRadius: (radius: number) => void;
  onBoom: (step: number) => void;
}

function Scene({plan, worked, onRadius, onBoom}: SceneProps) {
  const [attach, width, height] = useSize();
  const [isDragging, setIsDragging] = useState(false);
  const isTight = width < 560;
  const floor = 46;
  const scale = Math.min((height - floor - 14) / 152, isTight ? width / 132 : width / 176);
  const left = isTight ? 26 * scale : Math.min(width * 0.3, 74 * scale);
  const X = (feet: number) => left + feet * scale;
  const Y = (feet: number) => height - floor - feet * scale;
  const {angle, tip, loadBottom, slingTall} = worked;
  const hookX = X(plan.radius);
  const loadTop = loadBottom + CHILLER.tall;
  const pinY = Y(loadTop + slingTall);
  const zone = zoneOf(worked.share);
  const boomPx = plan.boom * scale;
  const half = (CHILLER.wide / 2) * scale;
  const barY = Y(loadTop + slingTall * 0.45);
  const barHalf = plan.hasSpreader ? half : half * 0.55;
  const [near, far] = reach(plan.boom);
  const slabs = plan.counterweight / 10000;

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onRadius((event.clientX - box.left - left) / scale);
  };

  const onKey = (event: KeyboardEvent) => {
    const big = event.shiftKey ? 5 : 1;
    if (event.key === 'ArrowRight') onRadius(plan.radius + big);
    else if (event.key === 'ArrowLeft') onRadius(plan.radius - big);
    else if (event.key === 'ArrowUp') onBoom(1);
    else if (event.key === 'ArrowDown') onBoom(-1);
    else return;
    event.preventDefault();
  };

  return (
    <div ref={attach} {...stylex.props(s.scene)}>
      {width > 0 && height > 0 && (
        <svg
          width={width}
          height={height}
          {...stylex.props(s.svg)}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setIsDragging(true);
            move(event);
          }}
          onPointerMove={event => isDragging && move(event)}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}>
          <defs>
            <linearGradient id="crn-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--crn-sky)" />
              <stop offset="1" stopColor="var(--crn-sky-low)" />
            </linearGradient>
          </defs>
          <rect width={width} height={height} fill="url(#crn-sky)" />
          {SKYLINE.map(([x, tall, wide]) => (
            <rect
              key={x}
              x={X(x)}
              y={Y(tall)}
              width={wide * scale}
              height={tall * scale}
              fill="var(--crn-far)"
            />
          ))}

          {/* the building and its landing spot */}
          <rect
            x={X(ROOF.edge)}
            y={Y(ROOF.height)}
            width={104 * scale}
            height={ROOF.height * scale}
            fill="var(--crn-building)"
          />
          {Array.from({length: 4}, (_, row) =>
            Array.from({length: 8}, (_, column) => (
              <rect
                key={\`\${row}-\${column}\`}
                x={X(ROOF.edge + 5 + column * 12.4)}
                y={Y(ROOF.height - 7 - row * 15)}
                width={8 * scale}
                height={8.5 * scale}
                fill="var(--crn-window)"
              />
            )),
          )}
          <rect
            x={X(ROOF.edge) - 2}
            y={Y(ROOF.height + 1.6)}
            width={104 * scale + 4}
            height={1.6 * scale}
            fill="var(--crn-parapet)"
          />
          <rect
            x={X(SPOT - CHILLER.wide / 2 - 1)}
            y={Y(ROOF.height + 2.6)}
            width={(CHILLER.wide + 2) * scale}
            height={1.1 * scale}
            fill="var(--crn-crane)"
          />

          {/* the truck */}
          <g fill="var(--crn-steel)">
            <rect x={X(TRUCK - 11)} y={Y(3)} width={28 * scale} height={1.2 * scale} />
            <path
              d={\`M\${X(TRUCK + 11)} \${Y(3)}V\${Y(9)}H\${X(TRUCK + 15.5)}L\${X(TRUCK + 17.5)} \${Y(5.6)}V\${Y(1.6)}H\${X(TRUCK + 11)}Z\`}
            />
            {[-8, -4.5, 13.5].map(x => (
              <circle key={x} cx={X(TRUCK + x)} cy={Y(1.5)} r={1.5 * scale} />
            ))}
          </g>

          <rect
            x="0"
            y={Y(0)}
            width={width}
            height={height - Y(0)}
            fill="var(--color-background-surface)"
          />
          <rect x="0" y={Y(0)} width={width} height="2" fill="var(--crn-ground)" />

          {/* how far out this boom may go, colored by share of capacity */}
          {Array.from({length: Math.ceil((far - near) / 2)}, (_, i) => {
            const from = near + i * 2;
            const limit =
              capacity(plan.boom, Math.min(far, from + 1), plan.counterweight, plan.wind) ?? 1;
            return (
              <rect
                key={from}
                x={X(from)}
                y={Y(0) + 7}
                width={2 * scale + 0.5}
                height="7"
                fill={ZONE_INK[zoneOf(worked.gross / limit)]}
              />
            );
          })}
          <path d={\`M\${X(0)} \${Y(0) + 7}v7\`} stroke="var(--color-text-primary)" strokeWidth="2" />
          <path
            d={\`M\${hookX} \${Y(0) + 3}v15\`}
            stroke="var(--color-text-primary)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text
            x={Math.min(width - 60, hookX)}
            y={Y(0) + 34}
            fontSize="14"
            fontWeight="600"
            textAnchor="middle"
            fill="var(--color-text-primary)">
            {plan.radius} ft out
          </text>

          {/* the crane */}
          <g>
            <path
              d={\`M\${X(-7)} \${Y(17)}L\${X(PIVOT.x + plan.boom * Math.cos(toRadians(angle)))} \${Y(tip)}M\${X(-7)} \${Y(17)}L\${X(-1)} \${Y(8)}M\${X(-7)} \${Y(17)}L\${X(-13)} \${Y(8)}\`}
              stroke="var(--crn-steel)"
              strokeWidth="1.500"
              fill="none"
            />
            <g transform={\`translate(\${X(PIVOT.x)} \${Y(PIVOT.y)}) rotate(\${-angle})\`}>
              <path
                d={lattice(boomPx, 4 * scale)}
                fill="var(--crn-halo)"
                fillOpacity="0.35"
                stroke="var(--crn-crane)"
                strokeWidth={Math.max(1.5, 0.62 * scale)}
                strokeLinejoin="round"
              />
              {!isTight && (
                <text
                  x={boomPx * 0.42}
                  y={6.4 * scale}
                  fontSize="14"
                  fontWeight="600"
                  textAnchor="middle"
                  fill="var(--color-text-primary)"
                  stroke="var(--crn-halo)"
                  strokeWidth="5"
                  paintOrder="stroke">
                  {plan.boom} ft boom
                </text>
              )}
            </g>
            <rect
              x={X(-10)}
              y={Y(9.5)}
              width={13 * scale}
              height={5.5 * scale}
              rx={0.8 * scale}
              fill="var(--crn-crane)"
            />
            <rect
              x={X(1.5)}
              y={Y(9.8)}
              width={5 * scale}
              height={5.8 * scale}
              rx={0.8 * scale}
              fill="var(--crn-crane)"
            />
            <rect
              x={X(3)}
              y={Y(9)}
              width={2.8 * scale}
              height={2.8 * scale}
              rx={0.4 * scale}
              fill="var(--crn-halo)"
            />
            {Array.from({length: slabs}, (_, i) => (
              <rect
                key={i}
                x={X(-16)}
                y={Y(5.2 + i * 1.7)}
                width={6 * scale}
                height={1.4 * scale}
                rx="1"
                fill="var(--crn-steel)"
              />
            ))}
            <rect
              x={X(-10)}
              y={Y(3.4)}
              width={19 * scale}
              height={3.4 * scale}
              rx={1.7 * scale}
              fill="var(--crn-steel)"
            />
            {[-7.5, -3, 2, 6.5].map(x => (
              <circle key={x} cx={X(x)} cy={Y(1.7)} r={0.9 * scale} fill="var(--crn-crane)" />
            ))}
            {/* boom angle */}
            <path
              d={\`M\${X(PIVOT.x + 20)} \${Y(PIVOT.y)}A\${20 * scale} \${20 * scale} 0 0 0 \${X(PIVOT.x + 20 * Math.cos(toRadians(angle)))} \${Y(PIVOT.y + 20 * Math.sin(toRadians(angle)))}M\${X(PIVOT.x + 8)} \${Y(PIVOT.y)}H\${X(PIVOT.x + 22)}\`}
              fill="none"
              stroke="var(--color-text-secondary)"
              strokeWidth="1.500"
              strokeDasharray="4 3"
            />
            <text
              x={X(PIVOT.x + 23.5 * Math.cos(toRadians(angle / 2)))}
              y={Y(PIVOT.y + 23.5 * Math.sin(toRadians(angle / 2))) + 5}
              fontSize="14"
              fontWeight="600"
              fill="var(--color-text-primary)"
              stroke="var(--crn-halo)"
              strokeWidth="5"
              paintOrder="stroke">
              {Math.round(angle)}°
            </text>
          </g>

          {/* clearance at the roof edge */}
          {plan.radius > 50 && (
            <g>
              {worked.gap < 8 && (
                <circle
                  cx={X(ROOF.edge)}
                  cy={Y(ROOF.height)}
                  r={8 * scale}
                  fill="var(--crn-over)"
                  fillOpacity="0.22"
                  stroke="var(--crn-over)"
                  strokeWidth="1.500"
                />
              )}
              {worked.gap > 0 && (
                <path
                  d={\`M\${X(ROOF.edge)} \${Y(ROOF.height + 1)}L\${X(worked.near[0])} \${Y(worked.near[1])}\`}
                  stroke={worked.gap < 8 ? 'var(--crn-over)' : 'var(--color-text-primary)'}
                  strokeWidth="1.500"
                  strokeDasharray="4 3"
                />
              )}
              {!isTight && (
                <text
                  x={X(ROOF.edge + 5)}
                  y={Y(ROOF.height - 4.8)}
                  fontSize="13"
                  fontWeight="600"
                  fill={worked.gap < 8 ? 'var(--crn-over)' : 'var(--color-text-primary)'}>
                  {worked.gap <= 0
                    ? 'Boom hits the roof edge'
                    : \`Boom passes \${worked.gap.toFixed(0)} ft away\`}
                </text>
              )}
            </g>
          )}

          {/* hook, slings and chiller */}
          <g
            role="slider"
            tabIndex={0}
            aria-label="Hook distance from the crane"
            aria-valuemin={near}
            aria-valuemax={far}
            aria-valuenow={plan.radius}
            aria-valuetext={\`\${plan.radius} feet out, \${Math.round(worked.share * 100)} percent of capacity\`}
            onKeyDown={onKey}
            {...stylex.props(s.handle)}>
            <path
              d={\`M\${hookX - 1.5} \${Y(tip)}V\${pinY - 4 * scale}M\${hookX + 1.5} \${Y(tip)}V\${pinY - 4 * scale}\`}
              stroke="var(--crn-steel)"
              strokeWidth="1.250"
            />
            <circle cx={hookX} cy={Y(tip)} r={1.5 * scale} fill="var(--crn-crane)" />
            <rect
              x={hookX - 1.6 * scale}
              y={pinY - 5 * scale}
              width={3.2 * scale}
              height={4 * scale}
              rx={0.8 * scale}
              fill="var(--crn-crane)"
            />
            <path
              d={\`M\${hookX - barHalf} \${barY}L\${hookX} \${pinY - scale}L\${hookX + barHalf} \${barY}\`}
              fill="none"
              stroke="var(--crn-steel)"
              strokeWidth="2"
            />
            {plan.hasSpreader ? (
              <>
                <rect
                  x={hookX - half}
                  y={barY - 0.5 * scale}
                  width={half * 2}
                  height={scale}
                  rx="2"
                  fill="var(--crn-steel)"
                />
                <path
                  d={\`M\${hookX - half + 2} \${barY}V\${Y(loadTop)}M\${hookX + half - 2} \${barY}V\${Y(loadTop)}\`}
                  stroke="var(--crn-steel)"
                  strokeWidth="2"
                />
              </>
            ) : (
              <path
                d={\`M\${hookX - barHalf} \${barY}L\${hookX - half + 2} \${Y(loadTop)}M\${hookX + barHalf} \${barY}L\${hookX + half - 2} \${Y(loadTop)}\`}
                stroke="var(--crn-steel)"
                strokeWidth="2"
              />
            )}
            <rect
              x={hookX - half}
              y={Y(loadTop)}
              width={half * 2}
              height={CHILLER.tall * scale}
              rx={0.6 * scale}
              fill="var(--crn-load)"
              stroke="var(--crn-load-edge)"
              strokeWidth="1.500"
            />
            {[-1, 0, 1].map(i => (
              <g key={i}>
                <circle
                  cx={hookX + i * half * 0.62}
                  cy={Y(loadBottom + CHILLER.tall * 0.52)}
                  r={1.9 * scale}
                  fill="none"
                  stroke="var(--crn-load-edge)"
                  strokeWidth="1.500"
                />
                <circle
                  cx={hookX + i * half * 0.62}
                  cy={Y(loadBottom + CHILLER.tall * 0.52)}
                  r={0.5 * scale}
                  fill="var(--crn-load-edge)"
                />
              </g>
            ))}
            <rect
              x={hookX - half - 6}
              y={Y(loadTop) - 6}
              width={half * 2 + 12}
              height={CHILLER.tall * scale + 12}
              rx="8"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.500"
              {...stylex.props(s.focusRing)}
            />
            <g
              transform={\`translate(\${Math.min(width - 74, hookX + half + 10)} \${Y(loadTop) - (isTight ? 30 : 0)})\`}>
              <rect x="0" y="-2" width="62" height="28" rx="8" fill={ZONE_INK[zone]} />
              <text
                x="31"
                y="17"
                fontSize="15"
                fontWeight="700"
                textAnchor="middle"
                fill="var(--color-background-surface)">
                {Math.round(worked.share * 100)}%
              </text>
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}

// ============= PAGE =============

const SIGNERS = [
  {id: 'director', name: 'Dana Whitlock', role: 'lift director'},
  {id: 'engineer', name: 'S. Anand', role: 'engineer'},
];

export default function CraneLiftPlanner() {
  const hasEnd = useMediaQuery('(min-width: 1120px)', true);
  const [plan, setPlan] = useState(FIRST_PLAN);
  const [signed, setSigned] = useState<string[]>([]);

  const worked = work(plan);
  const checks = checksFor(plan, worked);
  const failing = checks.filter(check => !check.isGood).length;
  const zone = zoneOf(worked.share);
  const signers = worked.share >= 0.75 ? SIGNERS : SIGNERS.slice(0, 1);
  const isSigned = failing === 0 && signers.every(one => signed.includes(one.id));
  const pounds = (value: number) => \`\${Math.round(value).toLocaleString('en-US')} lb\`;

  const change = (patch: Partial<Plan>) => {
    setSigned([]);
    setPlan(now => {
      const next = {...now, ...patch};
      const [near, far] = reach(next.boom);
      return {...next, radius: Math.max(near, Math.min(far, Math.round(next.radius)))};
    });
  };

  const side = (
    <div {...stylex.props(s.side)}>
      <section aria-live="polite">
        <Heading level={2} xstyle={s.sideTitle}>
          Share of the crane’s limit
        </Heading>
        <div {...stylex.props(s.big)}>
          <span {...stylex.props(s.bigNumber)}>{Math.round(worked.share * 100)}%</span>
          <span {...stylex.props(s.note)}>
            {zone === 'over'
              ? 'Do not lift'
              : zone === 'close'
                ? 'Critical lift, needs two signatures'
                : 'Routine lift'}
          </span>
        </div>
        <div {...stylex.props(s.meter)}>
          <span
            {...stylex.props(
              s.meterInk,
              s.meterFill(\`\${Math.min(100, worked.share * 100)}%\`, ZONE_INK[zone]),
            )}
          />
          <span {...stylex.props(s.meterMark)} />
        </div>
      </section>

      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          Setup
        </Heading>
        <div {...stylex.props(s.controls)}>
          <div {...stylex.props(s.control)}>
            <span>Boom</span>
            <SegmentedControl
              label="Boom length in feet"
              size="sm"
              value={String(plan.boom)}
              onChange={value => change({boom: Number(value)})}>
              {BOOMS.map(boom => (
                <SegmentedControlItem key={boom} value={String(boom)} label={\`\${boom} ft\`} />
              ))}
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.control)}>
            <span>Counterweight</span>
            <SegmentedControl
              label="Counterweight in tons"
              size="sm"
              value={String(plan.counterweight)}
              onChange={value => change({counterweight: Number(value)})}>
              <SegmentedControlItem value="20000" label="10 t" />
              <SegmentedControlItem value="40000" label="20 t" />
              <SegmentedControlItem value="60000" label="30 t" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.control)}>
            <span>Wind at the tip</span>
            <span {...stylex.props(s.value)}>{plan.wind} mph</span>
            <div {...stylex.props(s.wide)}>
              <Slider
                label="Wind in miles an hour"
                isLabelHidden
                min={0}
                max={35}
                step={1}
                value={plan.wind}
                valueDisplay="none"
                onChange={(wind: number) => change({wind})}
              />
            </div>
          </div>
        </div>
      </section>

      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          On the hook
        </Heading>
        <dl {...stylex.props(s.hangs)}>
          <div {...stylex.props(s.hang)}>
            <dt>Rooftop chiller</dt>
            <dd {...stylex.props(s.figure)}>{pounds(CHILLER.weight)}</dd>
          </div>
          <div {...stylex.props(s.hang)}>
            <dt>
              <Switch
                label="Spreader bar"
                size="sm"
                value={plan.hasSpreader}
                onChange={hasSpreader => change({hasSpreader})}
              />
            </dt>
            <dd {...stylex.props(s.figure)}>{plan.hasSpreader ? pounds(SPREADER) : 'Left off'}</dd>
          </div>
          <div {...stylex.props(s.hang)}>
            <dt>Hook block and four slings</dt>
            <dd {...stylex.props(s.figure)}>{pounds(BLOCK + SLINGS)}</dd>
          </div>
          <div {...stylex.props(s.hang)}>
            <dt {...stylex.props(s.hangSum)}>Total</dt>
            <dd {...stylex.props(s.figure, s.hangSum)}>{pounds(worked.gross)}</dd>
          </div>
        </dl>
        <div {...stylex.props(s.control)}>
          <span>Sling angle</span>
          <SegmentedControl
            label="Sling angle"
            size="sm"
            value={String(plan.slings)}
            onChange={value => change({slings: Number(value) as SlingAngle})}>
            <SegmentedControlItem value="60" label="60°" />
            <SegmentedControlItem value="45" label="45°" />
            <SegmentedControlItem value="30" label="30°" />
          </SegmentedControl>
        </div>
      </section>

      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          Safety checks
        </Heading>
        <ul {...stylex.props(s.checks)}>
          {checks.map(check => (
            <li key={check.name} {...stylex.props(s.check)}>
              <span
                {...stylex.props(
                  s.checkMark,
                  s.mark(check.isGood ? 'var(--crn-good)' : 'var(--crn-over)'),
                )}>
                <Icon icon={check.isGood ? CheckIcon : XIcon} size="sm" color="inherit" />
              </span>
              <span>
                {check.name}
                <span {...stylex.props(s.small)} style={{display: 'block'}}>
                  {check.note}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          {isSigned ? 'Signed and ready' : 'Signatures'}
        </Heading>
        <div {...stylex.props(s.sign)}>
          {signers.map(one =>
            signed.includes(one.id) ? (
              <div key={one.id} {...stylex.props(s.signed)}>
                {one.name}, {one.role}
                <span aria-hidden="true" {...stylex.props(s.script)}>
                  {one.name}
                </span>
              </div>
            ) : (
              <Button
                key={one.id}
                label={\`Sign as \${one.role}\`}
                variant={one.id === 'director' ? 'primary' : 'secondary'}
                size="lg"
                width="100%"
                isDisabled={failing > 0}
                onClick={() => setSigned([...signed, one.id])}
              />
            ),
          )}
          <p {...stylex.props(s.small)}>
            {failing > 0
              ? \`\${failing === 1 ? '1 check has' : \`\${failing} checks have\`} to pass first.\`
              : 'Changing the plan clears signatures.'}
          </p>
        </div>
      </section>
    </div>
  );

  const place = plan.radius === SPOT ? 'roof' : plan.radius === TRUCK ? 'truck' : '';

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.words)}>
                <Heading level={1} xstyle={s.title}>
                  Chiller to the roof
                </Heading>
                <span {...stylex.props(s.note)}>Meridian Medical, 40 Bay Street</span>
              </div>
              <SegmentedControl
                label="Hook position"
                value={place}
                onChange={value => change({radius: value === 'roof' ? SPOT : TRUCK})}>
                <SegmentedControlItem value="truck" label="Pick up" />
                <SegmentedControlItem value="roof" label="Set down" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Lift">
            <div {...stylex.props(s.center)}>
              <Scene
                plan={plan}
                worked={worked}
                onRadius={radius => change({radius})}
                onBoom={step =>
                  change({
                    boom: BOOMS[
                      Math.max(0, Math.min(BOOMS.length - 1, BOOMS.indexOf(plan.boom) + step))
                    ],
                  })
                }
              />
              <section {...stylex.props(s.chart)}>
                <div {...stylex.props(s.chartHead)}>
                  <Heading level={2} xstyle={s.sideTitle}>
                    Load chart
                  </Heading>
                  <span {...stylex.props(s.small)}>
                    Most it can lift, in thousands of pounds, by feet out
                  </span>
                </div>
                <div {...stylex.props(s.scroller)}>
                  <table {...stylex.props(s.table)}>
                    <thead>
                      <tr>
                        <th {...stylex.props(s.boomHead)}>Boom</th>
                        {RADII.map(radius => (
                          <th
                            key={radius}
                            scope="col"
                            {...stylex.props(
                              s.radiusHead,
                              Math.abs(radius - plan.radius) < 10 && s.headOn,
                            )}>
                            {radius}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {BOOMS.map(boom => (
                        <tr key={boom}>
                          <th
                            scope="row"
                            {...stylex.props(s.boomHead, boom === plan.boom && s.headOn)}>
                            {boom} ft
                          </th>
                          {RADII.map(radius => {
                            const limit = capacity(boom, radius, plan.counterweight, plan.wind);
                            const isOn = boom === plan.boom && radius === plan.radius;
                            // Between two columns, both neighbors get a thin outline.
                            const isNear =
                              boom === plan.boom && Math.abs(radius - plan.radius) < 10;
                            return (
                              <td key={radius} {...stylex.props(s.cellBox)}>
                                {limit === null ? (
                                  <span {...stylex.props(s.cellNone)}>–</span>
                                ) : (
                                  <button
                                    type="button"
                                    aria-pressed={isOn}
                                    aria-label={\`\${boom} foot boom, \${radius} feet out, \${pounds(limit)}\`}
                                    onClick={() => change({boom, radius})}
                                    {...stylex.props(
                                      s.cell,
                                      s.cellInk(CELL[zoneOf(worked.gross / limit)]),
                                      isNear && s.cellNear,
                                      isOn && s.cellOn,
                                    )}>
                                    {(limit / 1000).toFixed(1)}
                                  </button>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {!hasEnd && side}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={356} padding={0} label="Plan">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};