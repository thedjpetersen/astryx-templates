var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ride Trip Status: one ride from "three minutes away" to "you're there", on a
 * live city map.
 *
 * Frame: the map fills the screen and one card floats over it. The card says
 * what is happening now and holds only what helps at that moment: the car and
 * plate while waiting, the plate check at the curb, the arrival time on the way,
 * stars and a tip at the end.
 *
 * The car drives a real route. Its distance left sets the minutes in the
 * headline, the chip on the map, and when the ride moves to its next step. Time
 * runs fast so the whole ride takes about a minute.
 *
 * Responsive contract:
 * - >=820px: card at the start edge, map centered in the space that is left.
 * - <820px: map on top at a wider zoom, card below it as a sheet.
 *
 * Color: charcoal and lime. The map has its own light and dark drawing.
 *
 * Fixture policy: a ride on Friday, July 17, 2026, leaving at 6:01 PM. The city
 * is drawn, with no map tiles, and starts from the same place every time.
 */

import {memo, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, PhoneIcon, ShieldIcon, StarIcon} from 'lucide-react';

// ============= FIXTURES =============

type Phase = 'arriving' | 'here' | 'riding' | 'done';
interface Point {
  x: number;
  y: number;
}

const DRIVER = {name: 'Marco Bellini', first: 'Marco', rating: '4.92', trips: '2,340'};
const PLATE = '7XKD 249';
const FARE = 18.4;
const TIPS = [0, 2, 4, 6];
const REPLIES = ['I’m outside', 'Two minutes', 'Red coat'];
const CONTACTS = ['Dana Whitlock', 'Lior Mizrahi', 'Bea Santoro'];

const PICKUP: Point = {x: 900, y: 740};
const PIER: Point = {x: 1530, y: 1060};
const TO_PICKUP: Point[] = [
  {x: 1400, y: 340},
  {x: 1150, y: 340},
  {x: 1150, y: 540},
  {x: 900, y: 540},
  PICKUP,
];
const TO_PIER: Point[] = [
  PICKUP,
  {x: 900, y: 850},
  {x: 1290, y: 850},
  {x: 1290, y: 1060},
  PIER,
];

const COLUMNS = [-560, -430, -310, -180, -60, 60, 170, 300, 410, 540, 650, 790, 900, 1030, 1150, 1290, 1400, 1530, 1650, 1790, 1900, 2040, 2160];
const ROWS = [-480, -390, -280, -180, -60, 50, 140, 250, 340, 450, 540, 650, 740, 850, 950, 1060, 1150, 1260, 1350, 1450, 1560, 1650, 1760];
const WIDE_COLUMNS = new Set([900, 1530]);
const WIDE_ROWS = new Set([340, 850]);
/** Blocks that are grass instead of buildings, as column,row. */
const PARKS = new Set(['13,10', '14,10', '13,11', '14,11', '9,12', '17,8', '10,15', '16,15', '8,5', '19,4']);
const STREETS = [
  {name: 'Alder Street', x: 670, y: 744},
  {name: 'Alder Street', x: 1420, y: 744},
  {name: 'Marlow Street', x: 560, y: 855},
  {name: 'Tanner Street', x: 960, y: 344},
  {name: 'Pike Street', x: 1060, y: 1064},
  {name: 'Quill Street', x: 700, y: 544},
];
const AVENUES = [
  {name: '4th Avenue', x: 900, y: 420},
  {name: '4th Avenue', x: 900, y: 940},
  {name: '9th Avenue', x: 1530, y: 700},
  {name: '6th Avenue', x: 1150, y: 640},
];

const TILT = -13;
/** Seconds of real time each leg takes on screen, and minutes it stands for. */
const LEGS = {
  arriving: {seconds: 24, minutes: 3.6},
  riding: {seconds: 30, minutes: 14},
};

function lengthOf(path: Point[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  }
  return total;
}

function pointAt(path: Point[], distance: number): Point {
  let left = Math.max(0, Math.min(distance, lengthOf(path)));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= span) return {x: a.x + ((b.x - a.x) * left) / span, y: a.y + ((b.y - a.y) * left) / span};
    left -= span;
  }
  return path[path.length - 1];
}

/** Heading in degrees, eased through each corner. */
function headingAt(path: Point[], distance: number): number {
  const total = lengthOf(path);
  const back = pointAt(path, Math.min(distance, total - 1) - 16);
  const front = pointAt(path, distance + 16);
  return (Math.atan2(front.y - back.y, front.x - back.x) * 180) / Math.PI + 90;
}

/** The part of a route still ahead of the car. */
function rest(path: Point[], distance: number): string {
  const start = pointAt(path, distance);
  let passed = 0;
  const ahead = [start];
  for (let i = 1; i < path.length; i++) {
    passed += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    if (passed > distance) ahead.push(path[i]);
  }
  return \`M\${ahead.map(point => \`\${point.x} \${point.y}\`).join('L')}\`;
}

function tilt(point: Point): Point {
  const angle = (TILT * Math.PI) / 180;
  return {
    x: point.x * Math.cos(angle) - point.y * Math.sin(angle),
    y: point.x * Math.sin(angle) + point.y * Math.cos(angle),
  };
}

function money(value: number): string {
  return \`$\${value.toFixed(2)}\`;
}

// ============= STYLES =============

const STACK = '@media (max-width: 819px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#24291A, #C9F24A)',
  '--color-text-accent': 'light-dark(#3F5A00, #C9F24A)',
  '--color-icon-accent': 'light-dark(#3F5A00, #C9F24A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1F0C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1F1B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #272A24)',
  '--color-text-primary': 'light-dark(#181B14, #F1F4EA)',
  '--color-text-secondary': 'light-dark(#575D50, #AEB5A5)',
  '--color-border': 'light-dark(#E1E4DB, #34382F)',
  '--color-neutral': 'light-dark(rgba(30, 38, 14, 0.08), rgba(232, 246, 204, 0.12))',
  '--sw-lime': '#C9F24A',
  '--sw-star': 'light-dark(#7FA80F, #C9F24A)',
  '--sw-on-lime': '#1A1F0C',
  '--sw-land': 'light-dark(#EEF0EA, #1A1C1A)',
  '--sw-block': 'light-dark(#E2E5DC, #232622)',
  '--sw-park': 'light-dark(#CDE5BE, #1F3323)',
  '--sw-water': 'light-dark(#B9DCEB, #142C38)',
  '--sw-street': 'light-dark(#FFFFFF, #343832)',
  '--sw-wide': 'light-dark(#FFFFFF, #42473E)',
  '--sw-label': 'light-dark(#6A7163, #9AA290)',
  '--sw-halo': 'light-dark(#FFFFFF, #343832)',
  '--sw-route': 'light-dark(#20251A, #C9F24A)',
  '--sw-pin': 'light-dark(#20251A, #F1F4EA)',
  '--sw-on-pin': 'light-dark(#FFFFFF, #181B14)',
  '--sw-plate': 'light-dark(#F4F6EE, #2A2D26)',
  '--sw-shadow': 'light-dark(rgba(24, 30, 12, 0.28), rgba(0, 0, 0, 0.65))',
} as CSSProperties;

const pulse = stylex.keyframes({
  '0%': {transform: 'scale(0.5)', opacity: 0.55},
  '100%': {transform: 'scale(1.5)', opacity: 0},
});

const s = stylex.create({
  stage: {
    position: 'relative',
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    padding: {default: 24, [STACK]: 0},
    display: 'flex',
    flexDirection: 'column',
    justifyContent: {default: 'center', [STACK]: 'flex-start'},
    backgroundColor: {default: 'var(--sw-land)', [STACK]: 'var(--color-background-surface)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    overflow: 'hidden',
  },

  // ---- map ----
  map: {
    position: {default: 'absolute', [STACK]: 'relative'},
    inset: {default: 0, [STACK]: 'auto'},
    height: {default: 'auto', [STACK]: 344},
    overflow: 'hidden',
    backgroundColor: 'var(--sw-land)',
  },
  camera: {
    position: 'absolute',
    insetBlockStart: {default: '50%', [STACK]: '46%'},
    insetInlineStart: {default: 'calc(50% + 208px)', [STACK]: '50%'},
    width: 0,
    height: 0,
    scale: {default: '1', [STACK]: '0.5'},
  },
  city: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 0,
    width: 10,
    height: 10,
    overflow: 'visible',
    transitionProperty: 'transform',
    transitionDuration: {default: '1200ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.3, 1)',
  },
  look: (x: number, y: number) => ({transform: \`translate(\${-x}px, \${-y}px)\`}),
  bigger: {scale: {default: '1', [STACK]: '1.7'}},
  halo: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '2s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-out',
  },
  label: {
    fontSize: 14,
    fontWeight: 550,
    fill: 'var(--sw-label)',
    stroke: 'var(--sw-halo)',
    strokeWidth: 4,
    paintOrder: 'stroke',
  },
  chipText: {fontSize: 15, fontWeight: 700, textAnchor: 'middle', fill: 'var(--sw-on-pin)'},

  // ---- card ----
  card: {
    position: 'relative',
    zIndex: 1,
    width: {default: 392, [STACK]: '100%'},
    boxSizing: 'border-box',
    marginBlockStart: {default: 0, [STACK]: -28},
    paddingInline: {default: 26, [STACK]: 20},
    paddingBlock: {default: 26, [STACK]: '24px 28px'},
    borderRadius: {default: 28, [STACK]: '28px 28px 0 0'},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {
      default: '0 28px 56px -20px var(--sw-shadow), 0 2px 8px -2px var(--sw-shadow)',
      [STACK]: '0 -12px 28px -16px var(--sw-shadow)',
    },
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 32,
    lineHeight: '38px',
    fontWeight: 720,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },
  track: {
    height: 6,
    marginBlockStart: 18,
    borderRadius: 3,
    backgroundColor: 'var(--color-neutral)',
    overflow: 'hidden',
  },
  fill: (share: number) => ({
    width: \`\${share}%\`,
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--sw-lime)',
  }),
  fillEdge: {boxShadow: 'inset 0 0 0 1px rgba(63, 90, 0, 0.35)'},

  car: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    marginBlockStart: 20,
    paddingBlock: 14,
    paddingInline: 16,
    borderRadius: 20,
    backgroundColor: 'var(--sw-plate)',
  },
  carHere: {backgroundColor: 'var(--sw-lime)', color: 'var(--sw-on-lime)'},
  carPicture: {display: 'block', width: 134, height: 'auto'},
  carName: {display: 'block', marginBlockStart: 6, fontSize: 14, lineHeight: '20px'},
  carNameQuiet: {color: 'var(--color-text-secondary)'},
  plate: {
    paddingBlock: '5px 6px',
    paddingInline: 12,
    borderRadius: 9,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: '#20251A',
    backgroundColor: '#FFFFFF',
    color: '#20251A',
    textAlign: 'center',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 750,
    letterSpacing: '0.02em',
    whiteSpace: 'nowrap',
  },
  plateState: {display: 'block', fontSize: 11, lineHeight: '14px', fontWeight: 600, letterSpacing: 0},

  driver: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    marginBlockStart: 18,
  },
  strong: {display: 'block', fontSize: 16, lineHeight: '22px', fontWeight: 650},
  quiet: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  round: {width: 44, height: 44, borderRadius: 999},
  replies: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 14},
  sent: {marginBlockStart: 14, minHeight: 32, fontSize: 14, lineHeight: '32px'},

  section: {
    marginBlockStart: 20,
    paddingBlockStart: 18,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  sharing: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  people: {display: 'flex', gap: 6},
  person: {
    position: 'relative',
    width: 44,
    height: 44,
    padding: 2,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: '50%',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  personOn: {borderColor: 'var(--sw-lime)'},
  personTick: {
    position: 'absolute',
    insetBlockEnd: -4,
    insetInlineEnd: -4,
    display: 'grid',
    placeItems: 'center',
    width: 19,
    height: 19,
    borderRadius: '50%',
    backgroundColor: 'var(--sw-lime)',
    color: 'var(--sw-on-lime)',
  },

  stops: {margin: 0, marginBlockStart: 20, padding: 0, listStyleType: 'none'},
  stop: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    minHeight: 40,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
  },
  stopDot: {
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: '50%',
    borderWidth: 4,
    borderStyle: 'solid',
    borderColor: 'var(--sw-pin)',
  },
  stopEnd: {borderRadius: 4, backgroundColor: 'var(--sw-pin)'},
  stopLine: {
    position: 'absolute',
    insetInlineStart: 6,
    insetBlockStart: 29,
    width: 2,
    height: 22,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  time: {
    fontSize: 15,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  foot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBlockStart: 18},
  footEnd: {display: 'flex', alignItems: 'center', marginInlineEnd: -8},
  fare: {fontSize: 15, lineHeight: '22px', fontVariantNumeric: 'tabular-nums'},
  fareQuiet: {color: 'var(--color-text-secondary)'},
  cta: {
    width: '100%',
    minHeight: 54,
    marginBlockStart: 20,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'var(--sw-lime)', ':hover': '#D6F96A'},
    color: 'var(--sw-on-lime)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 720,
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  ctaDark: {
    backgroundColor: {default: 'var(--sw-pin)', ':hover': 'var(--sw-pin)'},
    color: 'var(--sw-on-pin)',
  },
  wrong: {width: '100%', height: 44, marginBlockStart: 6, borderRadius: 16},

  stars: {display: 'flex', gap: 4, marginBlockStart: 14, marginInlineStart: -6},
  star: {
    display: 'grid',
    placeItems: 'center',
    width: 48,
    height: 48,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-border-emphasized)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  starOn: {color: 'var(--sw-star)'},
  starShape: {width: 32, height: 32, fill: 'currentColor'},
  tips: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBlockStart: 12},
  tip: {
    minHeight: 48,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tipOn: {
    backgroundColor: {default: 'var(--sw-pin)', ':hover': 'var(--sw-pin)'},
    color: 'var(--sw-on-pin)',
  },
});

// ============= MAP =============

const City = memo(function City() {
  return (
    <g transform={\`rotate(\${TILT})\`}>
      {COLUMNS.slice(0, -1).map((x, column) =>
        ROWS.slice(0, -1).map((y, row) => {
          const isPark = PARKS.has(\`\${column},\${row}\`);
          const width = COLUMNS[column + 1] - x;
          const height = ROWS[row + 1] - y;
          const isSplit = (column * 7 + row * 5) % 3 === 0 && !isPark;
          const fill = isPark ? 'var(--sw-park)' : 'var(--sw-block)';
          return isSplit ? (
            <g key={\`\${x} \${y}\`} fill={fill}>
              <rect x={x + 13} y={y + 13} width={width * 0.46 - 14} height={height - 26} rx="5" />
              <rect x={x + width * 0.46 + 5} y={y + 13} width={width * 0.54 - 18} height={height - 26} rx="5" />
            </g>
          ) : (
            <rect
              key={\`\${x} \${y}\`}
              x={x + (isPark ? 6 : 13)}
              y={y + (isPark ? 6 : 13)}
              width={width - (isPark ? 12 : 26)}
              height={height - (isPark ? 12 : 26)}
              rx="6"
              fill={fill}
            />
          );
        }),
      )}
      <g stroke="var(--sw-street)" fill="none">
        {COLUMNS.map(x => (
          <path key={x} d={\`M\${x} -500V1800\`} strokeWidth={WIDE_COLUMNS.has(x) ? 20 : 11} />
        ))}
        {ROWS.map(y => (
          <path key={y} d={\`M-580 \${y}H2700\`} strokeWidth={WIDE_ROWS.has(y) ? 20 : 11} />
        ))}
        <path d="M410 1450L1290 140L1790 -500" strokeWidth="17" />
      </g>
      <path
        d="M1740 -400C1700 60 1840 300 1772 560S1560 860 1640 1010s180 220 90 420-160 300-140 500H2900V-400Z"
        fill="var(--sw-water)"
      />
      <path d="M1530 340H2700" stroke="var(--sw-wide)" strokeWidth="18" />
      <path d="M1530 1060h118" stroke="var(--sw-wide)" strokeWidth="26" />
      {STREETS.map(street => (
        <text key={\`\${street.name} \${street.x}\`} x={street.x} y={street.y} {...stylex.props(s.label)}>
          {street.name}
        </text>
      ))}
      {AVENUES.map(avenue => (
        <text
          key={\`\${avenue.name} \${avenue.y}\`}
          transform={\`translate(\${avenue.x + 5} \${avenue.y}) rotate(-90)\`}
          {...stylex.props(s.label)}>
          {avenue.name}
        </text>
      ))}
    </g>
  );
});

interface PinProps {
  at: Point;
  text: string;
  isSquare?: boolean;
}

function Pin({at, text, isSquare = false}: PinProps) {
  const point = tilt(at);
  const width = text.length * 8.4 + 28;
  return (
    <g transform={\`translate(\${point.x} \${point.y})\`}>
      <g {...stylex.props(s.bigger)}>
        <path d="M0 -8v-26" stroke="var(--sw-pin)" strokeWidth="3" />
        <rect x={-width / 2} y="-66" width={width} height="34" rx="17" fill="var(--sw-pin)" />
        <text y="-43.5" {...stylex.props(s.chipText)}>
          {text}
        </text>
        <rect
          x="-9"
          y="-9"
          width="18"
          height="18"
          rx={isSquare ? 4 : 9}
          fill="var(--sw-pin)"
          stroke="var(--sw-on-pin)"
          strokeWidth="5"
        />
      </g>
    </g>
  );
}

interface TripMapProps {
  phase: Phase;
  car: Point;
  heading: number;
  ahead: string;
  minutes: number;
}

function TripMap({phase, car, heading, ahead, minutes}: TripMapProps) {
  const isToPickup = phase === 'arriving' || phase === 'here';
  const goal = isToPickup ? PICKUP : PIER;
  const middle = tilt({x: (car.x + goal.x) / 2, y: (car.y + goal.y) / 2});
  // Move the camera in steps, so it glides instead of shaking every frame.
  const x = Math.round(middle.x / 40) * 40;
  const y = Math.round(middle.y / 40) * 40 - 12;
  return (
    <div role="img" aria-label="Map of the ride" {...stylex.props(s.map)}>
      <div {...stylex.props(s.camera)}>
        <svg {...stylex.props(s.city, s.look(x, y))}>
          <City />
          <g transform={\`rotate(\${TILT})\`} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {isToPickup && (
              <path
                d={rest(TO_PIER, 0)}
                stroke="var(--sw-label)"
                strokeWidth="5"
                strokeDasharray="1 11"
              />
            )}
            {phase !== 'done' && phase !== 'here' && (
              <path d={ahead} stroke="var(--sw-route)" strokeWidth="8" />
            )}
          </g>
          {phase === 'arriving' && <Pin at={PICKUP} text={\`\${minutes} min\`} />}
          {phase === 'riding' && <Pin at={PIER} text="Pier 9" isSquare />}
          {phase === 'done' && <Pin at={{x: PIER.x + 26, y: PIER.y}} text="Pier 9" isSquare />}
          <g transform={\`rotate(\${TILT}) translate(\${car.x} \${car.y}) rotate(\${heading})\`}>
            <g {...stylex.props(s.bigger)}>
              <circle r="34" fill="var(--sw-lime)" {...stylex.props(s.halo)} />
              <rect x="-13" y="-24" width="26" height="49" rx="9" fill="rgba(0, 0, 0, 0.28)" />
              <rect x="-12" y="-25" width="24" height="48" rx="8.5" fill="#F4F6F2" stroke="#20251A" strokeWidth="1.5" />
              <path d="M-8.5-11c4-3.5 13-3.5 17 0l-1.5 7h-14Z" fill="#20251A" />
              <path d="M-7 14c4 2.5 10 2.5 14 0l-1-6h-12Z" fill="#20251A" />
              <path d="M-9-22h4M5-22h4" stroke="#C9F24A" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

function CarPicture() {
  return (
    <svg viewBox="0 0 150 54" {...stylex.props(s.carPicture)} aria-hidden="true">
      <ellipse cx="75" cy="49" rx="68" ry="3.5" fill="rgba(0, 0, 0, 0.18)" />
      <path
        d="M6 42c-2-9 0-15 9-18l20-4C46 8 58 4 76 4c20 0 30 6 40 16 14 1 24 4 28 10 3 4 2 9 0 12Z"
        fill="#C9CEC6"
        stroke="#20251A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M6 42c-1-4-1-7 0-10h138c2 4 2 7 0 10Z" fill="#AEB5AB" />
      <path d="M42 20C50 11 58 8 71 8v12.5ZM76 8c15 0 23 4 31 12.5H76Z" fill="#20251A" />
      <path d="M73.5 21v19" stroke="#8E958B" strokeWidth="1.3" />
      <path d="M8 27c5-1 8 0 9 3l-10 1Z" fill="#F4D35E" />
      <path d="M137 26c4 1 6 3 6 6h-6Z" fill="#D8553F" />
      <path d="M80 26h7M50 26h7" stroke="#8E958B" strokeWidth="1.8" strokeLinecap="round" />
      {[34, 116].map(x => (
        <g key={x}>
          <circle cx={x} cy="41" r="10" fill="#20251A" />
          <circle cx={x} cy="41" r="4.5" fill="#C9CEC6" />
        </g>
      ))}
    </svg>
  );
}

// ============= PAGE =============

export default function RideTripStatus() {
  const [phase, setPhase] = useState<Phase>('arriving');
  const [share, setShare] = useState(0.12);
  const [sent, setSent] = useState('');
  const [watchers, setWatchers] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<'none' | 'help' | 'cancel'>('none');
  const [stars, setStars] = useState(0);
  const [tip, setTip] = useState(0);
  const [note, setNote] = useState('');
  const [isPaid, setIsPaid] = useState(false);

  const isMoving = phase === 'arriving' || phase === 'riding';
  const seconds = phase === 'riding' ? LEGS.riding.seconds : LEGS.arriving.seconds;

  useEffect(() => {
    if (!isMoving) return undefined;
    const timer = window.setInterval(() => {
      setShare(current => Math.min(1, current + 0.05 / seconds));
    }, 50);
    return () => window.clearInterval(timer);
  }, [isMoving, seconds]);

  if (share >= 1 && isMoving) {
    setPhase(phase === 'arriving' ? 'here' : 'done');
  }

  const isToPickup = phase === 'arriving' || phase === 'here';
  const path = isToPickup ? TO_PICKUP : TO_PIER;
  const distance = lengthOf(path) * share;
  const leg = isToPickup ? LEGS.arriving : LEGS.riding;
  const minutes = Math.max(1, Math.round((1 - share) * leg.minutes));

  const ride = () => {
    setShare(0);
    setPhase('riding');
    setNote('');
  };
  const again = () => {
    setPhase('arriving');
    setShare(0.12);
    setSent('');
    setNote('');
    setStars(0);
    setTip(0);
    setIsPaid(false);
  };
  const toggleWatcher = (name: string) =>
    setWatchers(list => (list.includes(name) ? list.filter(item => item !== name) : [...list, name]));

  let title = \`\${DRIVER.first} is \${minutes} min away\`;
  let lead = 'Meet at Alder Street and 4th.';
  if (phase === 'here') {
    title = \`\${DRIVER.first} is here\`;
    lead = 'Check the plate before you get in.';
  }
  if (phase === 'riding') {
    title = \`\${minutes} min to Pier 9\`;
    lead = 'You get there at 6:15 PM.';
  }
  if (phase === 'done') {
    title = 'You’re at Pier 9';
    lead = isPaid ? \`You paid \${money(FARE + tip)}. Thanks for riding.\` : \`How was the ride with \${DRIVER.first}?\`;
  }
  if (note) lead = note;

  let sharing = 'Share this ride';
  if (watchers.length === 1) sharing = \`\${watchers[0].split(' ')[0]} can follow along\`;
  if (watchers.length > 1) sharing = \`\${watchers.length} people can follow along\`;

  return (
    <main style={brandVars} {...stylex.props(s.stage)}>
      <TripMap
        phase={phase}
        car={pointAt(path, distance)}
        heading={headingAt(path, distance)}
        ahead={rest(path, distance)}
        minutes={minutes}
      />

      <section aria-label="Your ride" {...stylex.props(s.card)}>
        <div role="status">
          <h1 {...stylex.props(s.h1)}>{title}</h1>
          <p {...stylex.props(s.lead)}>{lead}</p>
        </div>

        {phase === 'riding' && (
          <>
            <div {...stylex.props(s.track)}>
              <div {...stylex.props(s.fill(share * 100), s.fillEdge)} />
            </div>
            <ol {...stylex.props(s.stops)}>
              <li {...stylex.props(s.stop)}>
                <span {...stylex.props(s.stopDot)} />
                Alder Street and 4th
                <span {...stylex.props(s.time)}>6:01 PM</span>
                <span {...stylex.props(s.stopLine)} />
              </li>
              <li {...stylex.props(s.stop)}>
                <span {...stylex.props(s.stopDot, s.stopEnd)} />
                Pier 9, Harbor side
                <span {...stylex.props(s.time)}>6:15 PM</span>
              </li>
            </ol>
          </>
        )}

        {isToPickup && (
          <div {...stylex.props(s.car, phase === 'here' && s.carHere)}>
            <span>
              <CarPicture />
              <span {...stylex.props(s.carName, phase === 'arriving' && s.carNameQuiet)}>
                Silver Honda Civic
              </span>
            </span>
            <span {...stylex.props(s.plate)}>
              <span {...stylex.props(s.plateState)}>California</span>
              {PLATE}
            </span>
          </div>
        )}

        {phase !== 'done' && (
          <div {...stylex.props(s.driver)}>
            <Avatar name={DRIVER.name} size={48} />
            <span>
              <span {...stylex.props(s.strong)}>{DRIVER.name}</span>
              <span {...stylex.props(s.quiet)}>
                {DRIVER.rating} stars, {DRIVER.trips} trips
              </span>
            </span>
            <IconButton
              label={\`Call \${DRIVER.first}\`}
              tooltip={\`Call \${DRIVER.first}\`}
              icon={<Icon icon={PhoneIcon} size="md" color="inherit" />}
              variant="secondary"
              xstyle={s.round}
              onClick={() => setNote(\`Calling \${DRIVER.first} from a private number.\`)}
            />
          </div>
        )}

        {phase === 'arriving' &&
          (sent ? (
            <div role="status" {...stylex.props(s.sent)}>
              {DRIVER.first} got “{sent}”.
            </div>
          ) : (
            <div role="group" aria-label={\`Send \${DRIVER.first} a message\`} {...stylex.props(s.replies)}>
              {REPLIES.map(reply => (
                <Button key={reply} label={reply} variant="secondary" onClick={() => setSent(reply)} />
              ))}
            </div>
          ))}

        {phase === 'here' && (
          <>
            <button type="button" onClick={ride} {...stylex.props(s.cta, s.ctaDark)}>
              It matches, I’m in
            </button>
            <Button
              label="This isn’t the right car"
              variant="ghost"
              size="lg"
              xstyle={s.wrong}
              onClick={() => setNote(\`Don’t get in. We told \${DRIVER.first} and are checking the car.\`)}
            />
          </>
        )}

        {phase === 'done' && isPaid && (
          <button type="button" onClick={again} {...stylex.props(s.cta)}>
            Book another ride
          </button>
        )}

        {phase === 'done' && !isPaid && (
          <>
            <div role="group" aria-label="Stars" {...stylex.props(s.stars)}>
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  key={value}
                  type="button"
                  aria-label={\`\${value} \${value === 1 ? 'star' : 'stars'}\`}
                  aria-pressed={value <= stars}
                  onClick={() => setStars(value)}
                  {...stylex.props(s.star, value <= stars && s.starOn)}>
                  <StarIcon {...stylex.props(s.starShape)} strokeWidth={0} />
                </button>
              ))}
            </div>
            <div {...stylex.props(s.section)}>
              <span {...stylex.props(s.strong)}>Add a tip</span>
              <div role="group" aria-label="Tip" {...stylex.props(s.tips)}>
                {TIPS.map(value => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={tip === value}
                    onClick={() => setTip(value)}
                    {...stylex.props(s.tip, tip === value && s.tipOn)}>
                    {value === 0 ? 'None' : \`$\${value}\`}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => setIsPaid(true)} {...stylex.props(s.cta)}>
              Pay {money(FARE + tip)}
            </button>
          </>
        )}

        {phase !== 'done' && (
          <div {...stylex.props(s.section, s.sharing)}>
            <span>
              <span {...stylex.props(s.strong)}>{sharing}</span>
              <span {...stylex.props(s.quiet)}>
                {watchers.length === 0 ? 'They see this map' : 'Until you get to Pier 9'}
              </span>
            </span>
            <span {...stylex.props(s.people)}>
              {CONTACTS.map(name => {
                const isOn = watchers.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={\`Share with \${name}\`}
                    aria-pressed={isOn}
                    onClick={() => toggleWatcher(name)}
                    {...stylex.props(s.person, isOn && s.personOn)}>
                    <Avatar name={name} size={36} />
                    {isOn && (
                      <span {...stylex.props(s.personTick)}>
                        <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      </span>
                    )}
                  </button>
                );
              })}
            </span>
          </div>
        )}

        <div {...stylex.props(s.foot)}>
          {phase === 'done' ? (
            <span {...stylex.props(s.fare, s.fareQuiet)}>
              {tip > 0 ? \`\${money(FARE)} ride and \${money(tip)} tip\` : \`\${money(FARE)} ride\`}, Visa 4821
            </span>
          ) : (
            <>
              <span {...stylex.props(s.fare)}>
                {money(FARE)} <span {...stylex.props(s.fareQuiet)}>Visa 4821</span>
              </span>
              <span {...stylex.props(s.footEnd)}>
                {phase === 'arriving' && (
                  <Button label="Cancel" variant="ghost" onClick={() => setConfirm('cancel')} />
                )}
                <Button
                  label="Get help"
                  variant="ghost"
                  icon={<Icon icon={ShieldIcon} size="sm" color="inherit" />}
                  onClick={() => setConfirm('help')}
                />
              </span>
            </>
          )}
        </div>
      </section>

      <AlertDialog
        isOpen={confirm === 'help'}
        onOpenChange={() => setConfirm('none')}
        title="Call 911?"
        description={\`We will send them your location, the plate \${PLATE}, and \${DRIVER.name}’s name.\`}
        cancelLabel="Go back"
        actionLabel="Call 911"
        onAction={() => {
          setConfirm('none');
          setNote('Calling 911. Your location is on its way to them.');
        }}
      />
      <AlertDialog
        isOpen={confirm === 'cancel'}
        onOpenChange={() => setConfirm('none')}
        title="Cancel this ride?"
        description={\`\${DRIVER.first} is already driving to you, so canceling costs $5.00.\`}
        cancelLabel="Keep my ride"
        actionLabel="Cancel for $5.00"
        onAction={() => {
          setConfirm('none');
          again();
          setNote('That ride was canceled. This is a new one with Marco.');
        }}
      />
    </main>
  );
}
`;export{e as default};