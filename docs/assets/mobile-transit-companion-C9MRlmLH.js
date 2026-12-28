var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wayline, the next buses at your stop drawn where they are.
 *
 * Frame: four roads leading into the stop, each bus as far away as it is in
 * minutes | the one you picked: when to leave, where to sit, where to get off |
 * one button to ride it.
 *
 * The stop is three minutes on foot, so anything inside that strip is already
 * gone. Once you're on, the whole phone turns the colour of the line and becomes
 * the inside of the bus: the sign up front, the stops, and the Stop button.
 *
 * Responsive contract: one 430px column at every width, full height. The street
 * scales with the column; the rest scrolls under it.
 *
 * Color policy: line colours are the network's own and stay put in both modes.
 * Everything else uses tokens.
 *
 * Fixture policy: it is always 7:59 AM at Cedar Junction. No clock is read.
 */

import {useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChevronRightIcon, FootprintsIcon, MapPinIcon, XIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #101418)',
  '--street': 'light-dark(#E8EEF3, #171E25)',
  '--road': 'light-dark(#CBD5DE, #2A343E)',
  '--dash': 'light-dark(#FFFFFF, #54616E)',
  '--gone': 'light-dark(#D3DBE2, #212A32)',
  '--color-accent': 'light-dark(#14202B, #F2F6F9)',
  '--color-on-accent': 'light-dark(#FFFFFF, #101418)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= NETWORK =============

const NOW = 7 * 60 + 59;
const WALK = 3;

function clock(minutesFromNow: number): string {
  const total = NOW + minutesFromNow;
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
}

type LineId = '4' | '12' | '22' | '9';

interface Stop {
  name: string;
  /** Minutes after leaving Cedar Junction. */
  after: number;
  isClosed?: boolean;
}

interface Line {
  id: LineId;
  to: string;
  color: string;
  deep: string;
  stops: Stop[];
}

const LINES: Line[] = [
  {
    id: '4',
    to: 'Harbor Point',
    color: '#C8371F',
    deep: '#8E2110',
    stops: [
      {name: 'Mill Lane', after: 2},
      {name: 'Willow Park', after: 4, isClosed: true},
      {name: 'Fern Street', after: 6},
      {name: 'Library Square', after: 9},
      {name: 'Old Harbor', after: 13},
      {name: 'Harbor Point', after: 17},
    ],
  },
  {
    id: '22',
    to: 'University Hospital',
    color: '#187A4A',
    deep: '#0E5130',
    stops: [
      {name: 'Alder and 3rd', after: 2},
      {name: 'Tannery', after: 6},
      {name: 'College Gate', after: 9},
      {name: 'Botanic Garden', after: 13},
      {name: 'University Hospital', after: 18},
    ],
  },
  {
    id: '12',
    to: 'Northgate',
    color: '#1D5FC4',
    deep: '#123F86',
    stops: [
      {name: 'Orchard Road', after: 3},
      {name: 'Fairfield', after: 5},
      {name: 'Market Hall', after: 9},
      {name: 'Stadium', after: 16},
      {name: 'Northgate', after: 21},
    ],
  },
  {
    id: '9',
    to: 'Airport',
    color: '#7B3FB3',
    deep: '#532680',
    stops: [
      {name: 'Central Station', after: 5},
      {name: 'Ring Road', after: 9},
      {name: 'Cargo Village', after: 17},
      {name: 'Terminal 1', after: 22},
      {name: 'Terminal 2', after: 25},
    ],
  },
];

interface Bus {
  id: string;
  line: LineId;
  mins: number;
  /** Seats taken, out of 24. */
  taken: number;
  /** Where the timetable said it would be. */
  planned?: number;
}

const BUSES: Bus[] = [
  {id: '4-a', line: '4', mins: 2, taken: 9},
  {id: '4-b', line: '4', mins: 9, taken: 14},
  {id: '4-c', line: '4', mins: 21, taken: 6},
  {id: '22-a', line: '22', mins: 5, taken: 24},
  {id: '22-b', line: '22', mins: 14, taken: 11},
  {id: '12-a', line: '12', mins: 8, taken: 19, planned: 4},
  {id: '12-b', line: '12', mins: 18, taken: 8},
  {id: '9-a', line: '9', mins: 12, taken: 5},
  {id: '9-b', line: '9', mins: 23, taken: 16},
];

const SEATS = 24;
const lineOf = (id: LineId) => LINES.find(line => line.id === id) ?? LINES[0];

/** People fill a bus from the front. */
function isSeatTaken(seat: number, taken: number): boolean {
  const order = [0, 3, 4, 7, 1, 8, 2, 11, 5, 12, 6, 15, 9, 10, 16, 13, 19, 14, 20, 17, 23, 18, 21, 22];
  return order.indexOf(seat) < taken;
}

function seatLine(taken: number): string {
  const free = SEATS - taken;
  if (free === 0) return 'Standing room only';
  if (free <= 6) return \`\${free} seats left, at the back\`;
  return \`\${free} seats free, most at the back\`;
}

// ============= STREET =============

const W = 390;
const ZERO = 66;
const PER_MIN = 11.7;
const LANE = 76;
const TOP = 30;
const H = TOP + LANE * LINES.length + 6;
const at = (mins: number) => ZERO + mins * PER_MIN;

const st = stylex.create({
  scene: {position: 'relative', backgroundColor: 'var(--street)', flexShrink: 0},
  svg: {display: 'block', width: '100%', height: 'auto'},
  tick: {fontSize: '12px', fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  mins: {fontSize: '13px', fontWeight: 600, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  minsOn: {fontWeight: 800},
  minsGone: {fill: 'var(--color-text-secondary)', fontWeight: 500},
  to: {fontSize: '13px', fill: 'var(--color-text-secondary)'},
  hit: {
    position: 'absolute',
    width: '13%',
    height: \`\${(58 / H) * 100}%\`,
    borderRadius: '12px',
  },
});

function BusSide({color, isGone}: {color: string; isGone: boolean}) {
  return (
    <g opacity={isGone ? 0.38 : 1}>
      <ellipse cx="21" cy="25" rx="21" ry="2.500" fill="#000000" opacity="0.18" />
      <path d="M5 0H38a4 4 0 0 1 4 4V22H0V9C0 3 1 0 5 0Z" fill={color} />
      <path d="M4.500 4H10V13H1.800C2 9 2.500 5 4.500 4Z" fill="#DCEFFC" />
      <path d="M12.500 4H20V12H12.500ZM22 4H29.500V12H22ZM31.500 4H38.500V12H31.500Z" fill="#DCEFFC" opacity="0.92" />
      <path d="M0 17.500H42" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.500" />
      <circle cx="10" cy="22" r="4.200" fill="#141B21" />
      <circle cx="33" cy="22" r="4.200" fill="#141B21" />
      <circle cx="10" cy="22" r="1.600" fill="#AEBBC6" />
      <circle cx="33" cy="22" r="1.600" fill="#AEBBC6" />
    </g>
  );
}

function Street({picked, onPick}: {picked: string; onPick: (bus: Bus) => void}) {
  return (
    <section aria-label="Buses coming to Cedar Junction" {...stylex.props(st.scene)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(st.svg)}>
        <rect x={ZERO} y={TOP - 6} width={WALK * PER_MIN} height={H - TOP + 6} fill="var(--gone)" />
        {[6, 11, 16, 21].map(mins => (
          <g key={mins}>
            <path d={\`M\${at(mins)} \${TOP - 6}V\${H}\`} stroke="var(--color-border)" strokeWidth="1" />
            <text x={at(mins)} y="16" textAnchor="middle" {...stylex.props(st.tick)}>
              {clock(mins)}
            </text>
          </g>
        ))}
        <text x={at(WALK / 2)} y="16" textAnchor="middle" {...stylex.props(st.tick)}>
          Too late
        </text>
        {LINES.map((line, i) => {
          const y = TOP + i * LANE;
          return (
            <g key={line.id}>
              <rect x="20" y={y + 20} width={W} height="26" rx="13" fill="var(--road)" />
              <path d={\`M\${ZERO} \${y + 33}H\${W}\`} stroke="var(--dash)" strokeWidth="2" strokeDasharray="8 9" strokeLinecap="round" />
              <text x={ZERO} y={y + 62} {...stylex.props(st.to)}>
                {line.to}
              </text>
              <rect x="16" y={y + 17} width="40" height="32" rx="10" fill={line.color} />
              <text x="36" y={y + 39} textAnchor="middle" fontSize="17" fontWeight="800" fill="#FFFFFF">
                {line.id}
              </text>
              {BUSES.filter(bus => bus.line === line.id).map(bus => {
                const isGone = bus.mins < WALK;
                const isPicked = bus.id === picked;
                return (
                  <g key={bus.id}>
                    {bus.planned != null && (
                      <rect
                        x={at(bus.planned)}
                        y={y + 19}
                        width="42"
                        height="22"
                        rx="4"
                        fill="none"
                        stroke={line.color}
                        strokeWidth="1.500"
                        strokeDasharray="3 3"
                      />
                    )}
                    {isPicked && (
                      <rect
                        x={at(bus.mins) - 5}
                        y={y + 14}
                        width="52"
                        height="34"
                        rx="10"
                        fill="var(--stage)"
                        stroke="var(--color-text-primary)"
                        strokeWidth="2.500"
                      />
                    )}
                    <g transform={\`translate(\${at(bus.mins)} \${y + 18})\`}>
                      <BusSide color={line.color} isGone={isGone} />
                    </g>
                    <text
                      x={at(bus.mins) + 21}
                      y={y + 9}
                      textAnchor="middle"
                      {...stylex.props(st.mins, isPicked && st.minsOn, isGone && st.minsGone)}>
                      {bus.mins} min
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      {BUSES.map(bus => {
        const line = lineOf(bus.line);
        const lane = LINES.indexOf(line);
        return (
          <button
            key={bus.id}
            type="button"
            aria-pressed={bus.id === picked}
            aria-label={\`Line \${line.id} to \${line.to}, \${clock(bus.mins)}, in \${bus.mins} minutes\`}
            {...stylex.props(shell.tap, st.hit)}
            style={{
              left: \`\${((at(bus.mins) - 4) / W) * 100}%\`,
              top: \`\${((TOP + lane * LANE - 6) / H) * 100}%\`,
            }}
            onClick={() => onPick(bus)}
          />
        );
      })}
    </section>
  );
}

/** The bus from above, front on the left. */
function SeatPlan({taken, color}: {taken: number; color: string}) {
  return (
    <svg viewBox="0 0 326 76" role="img" aria-label={seatLine(taken)} style={{display: 'block', width: '100%'}}>
      <rect x="1.500" y="1.500" width="323" height="73" rx="16" fill="var(--street)" stroke="var(--road)" strokeWidth="3" />
      <path d="M14 10C8 16 8 60 14 66" fill="none" stroke="var(--road)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="22" r="7" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.500" />
      {Array.from({length: SEATS}, (_, seat) => {
        const row = Math.floor(seat / 4);
        const col = seat % 4;
        const x = 62 + row * 43;
        const y = [9, 23, 41, 55][col];
        const isTaken = isSeatTaken(seat, taken);
        return (
          <g key={seat}>
            <rect
              x={x}
              y={y}
              width="22"
              height="12"
              rx="4"
              fill={isTaken ? 'var(--color-text-secondary)' : 'var(--stage)'}
              stroke={isTaken ? 'none' : color}
              strokeWidth="2"
              opacity={isTaken ? 0.42 : 1}
            />
            <rect x={x + 19} y={y} width="4.500" height="12" rx="2" fill={isTaken ? 'var(--color-text-secondary)' : color} opacity={isTaken ? 0.5 : 1} />
          </g>
        );
      })}
    </svg>
  );
}

// ============= RIDE =============

const r = stylex.create({
  phone: {color: '#FFFFFF'},
  sign: {
    marginInline: '16px',
    flexShrink: 0,
    borderRadius: '14px',
    backgroundColor: '#0D0B07',
    boxShadow: 'inset 0 0 0 2px rgba(0, 0, 0, 0.6), inset 0 2px 12px rgba(255, 176, 32, 0.12)',
    paddingInline: '18px',
    paddingBlock: '14px',
    color: '#FFB932',
    fontFamily: 'var(--font-family-code)',
    backgroundImage: 'radial-gradient(rgba(255, 185, 50, 0.13) 0.8px, transparent 1px)',
    backgroundSize: '5px 5px',
  },
  signSmall: {margin: 0, color: '#FFB932', fontSize: '14px', lineHeight: '20px', fontWeight: 600},
  signBig: {margin: 0, color: '#FFB932', fontSize: '24px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em'},
  head: {paddingInline: '20px', paddingBlock: '22px 10px'},
  count: {margin: 0, fontSize: '34px', lineHeight: '40px', fontWeight: 750, letterSpacing: '-0.03em', color: '#FFFFFF'},
  sub: {margin: 0, fontSize: '16px', lineHeight: '22px', color: 'rgba(255, 255, 255, 0.86)', fontVariantNumeric: 'tabular-nums'},
  strand: {position: 'relative', margin: 0, padding: 0, listStyleType: 'none', paddingInline: '16px'},
  spine: {position: 'absolute', insetInlineStart: '41px', top: '27px', width: '6px', borderRadius: '3px', backgroundColor: 'rgba(255, 255, 255, 0.34)'},
  done: {backgroundColor: '#FFFFFF', transitionProperty: 'height', transitionDuration: {default: '600ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  stop: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '56px 1fr auto',
    alignItems: 'center',
    width: '100%',
    height: '54px',
    borderRadius: '14px',
    paddingInlineEnd: '10px',
    fontSize: '17px',
    lineHeight: '22px',
    fontWeight: 550,
    outlineColor: '#FFFFFF',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.1)'}},
  },
  target: {fontWeight: 750},
  passed: {opacity: 0.66},
  closed: {opacity: 0.8, fontWeight: 450, cursor: 'default'},
  bead: {justifySelf: 'center', width: '16px', height: '16px', borderRadius: '8px', backgroundColor: '#FFFFFF'},
  beadTarget: {width: '26px', height: '26px', borderRadius: '13px', display: 'grid', placeItems: 'center'},
  beadClosed: {position: 'relative', width: '16px', height: '16px', borderWidth: '2px', borderStyle: 'dashed', borderColor: '#FFFFFF'},
  time: {fontSize: '15px', fontVariantNumeric: 'tabular-nums', fontWeight: 500},
  rider: {
    position: 'absolute',
    insetInlineStart: '26px',
    top: '9px',
    width: '36px',
    height: '36px',
    zIndex: 1,
    pointerEvents: 'none',
    transitionProperty: 'transform',
    transitionDuration: {default: '600ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  dock: {display: 'flex', alignItems: 'center', gap: '14px', paddingBlockStart: '8px'},
  next: {
    flexGrow: 1,
    height: '56px',
    borderRadius: '18px',
    textAlign: 'center',
    fontSize: '16px',
    fontWeight: 650,
    color: '#1B1F23',
    backgroundColor: {default: '#FFFFFF', ':active': '#E9EDF0'},
    outlineColor: '#FFFFFF',
  },
  bell: {
    display: 'grid',
    placeItems: 'center',
    width: '76px',
    height: '76px',
    flexShrink: 0,
    borderRadius: '38px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 800,
    color: '#FFFFFF',
    backgroundColor: '#E0241B',
    boxShadow: '0 0 0 5px #F5C518, 0 6px 14px rgba(0, 0, 0, 0.35), inset 0 2px 0 rgba(255, 255, 255, 0.3)',
    transform: {default: 'none', ':active': 'scale(0.94)'},
    outlineColor: '#FFFFFF',
    outlineOffset: '7px',
  },
  bellOn: {
    backgroundColor: '#A3130C',
    boxShadow: '0 0 0 5px #F5C518, 0 0 26px 8px rgba(255, 190, 60, 0.55), inset 0 3px 6px rgba(0, 0, 0, 0.4)',
  },
  close: {color: '#FFFFFF', backgroundColor: {default: 'rgba(255, 255, 255, 0.14)', ':hover': 'rgba(255, 255, 255, 0.24)'}, outlineColor: '#FFFFFF'},
  badge: {
    display: 'grid',
    placeItems: 'center',
    minWidth: '40px',
    height: '32px',
    borderRadius: '10px',
    backgroundColor: '#FFFFFF',
    fontSize: '17px',
    fontWeight: 800,
  },
});

function Ride({bus, to, onEnd}: {bus: Bus; to: string; onEnd: () => void}) {
  const line = lineOf(bus.line);
  const stops: Stop[] = [{name: 'Cedar Junction', after: 0}, ...line.stops];
  const served = stops.filter(stop => !stop.isClosed);
  const [at0, setAt] = useState(0);
  const [isBellOn, setIsBellOn] = useState(false);

  const target = served.findIndex(stop => stop.name === to);
  const left = target - at0;
  const here = served[at0];
  const next = served[at0 + 1];
  const isThere = left <= 0;
  const index = stops.indexOf(here);

  return (
    <div {...stylex.props(shell.phone, r.phone)} style={{backgroundImage: \`linear-gradient(\${line.color}, \${line.deep})\`}}>
      <header {...stylex.props(shell.header)}>
        <span {...stylex.props(r.badge)} style={{color: line.color}}>
          {line.id}
        </span>
        <Heading level={1} xstyle={[shell.grow, shell.brand]} style={{color: '#FFFFFF'}}>
          To {line.to}
        </Heading>
        <IconButton label="End trip" variant="ghost" icon={<Icon icon={XIcon} size="md" />} xstyle={[shell.round, r.close]} style={{color: '#FFFFFF'}} onClick={onEnd} />
      </header>

      <div {...stylex.props(r.sign)}>
        <p {...stylex.props(r.signSmall)}>{isThere ? 'This stop' : isBellOn && left === 1 ? 'Stopping at' : 'Next stop'}</p>
        <p {...stylex.props(r.signBig)}>{isThere ? here.name : next?.name}</p>
      </div>

      <main {...stylex.props(shell.scroll)}>
        <div aria-live="polite" {...stylex.props(r.head)}>
          <Heading level={2} xstyle={r.count} style={{color: '#FFFFFF'}}>
            {isThere ? 'Get off here' : left === 1 ? 'Yours is next' : \`\${left} stops to go\`}
          </Heading>
          <p {...stylex.props(r.sub)}>
            {isThere ? 'Check your seat before you go.' : \`\${to} at \${clock(bus.mins + served[target].after)}\`}
          </p>
        </div>
        <ol {...stylex.props(r.strand)}>
          <span aria-hidden="true" {...stylex.props(r.spine)} style={{height: (stops.length - 1) * 54}} />
          <span aria-hidden="true" {...stylex.props(r.spine, r.done)} style={{height: index * 54}} />
          <svg viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(r.rider)} style={{transform: \`translateY(\${index * 54}px)\`}}>
            <circle cx="18" cy="18" r="18" fill="#FFFFFF" />
            <path d="M10 10.500a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3V25H10Z" fill={line.color} />
            <path d="M12.500 11h11v6.500h-11Z" fill="#DCEFFC" />
            <circle cx="13.500" cy="21.500" r="1.500" fill="#FFFFFF" />
            <circle cx="22.500" cy="21.500" r="1.500" fill="#FFFFFF" />
            <path d="M11.500 25h3.500v2.500h-3.500ZM21 25h3.500v2.500H21Z" fill="#141B21" />
          </svg>
          {stops.map((stop, i) => {
            const servedIndex = served.indexOf(stop);
            const isTarget = stop.name === to;
            const isHere = i === index;
            return (
              <li key={stop.name}>
                {stop.isClosed ? (
                  <div {...stylex.props(r.stop, r.closed)}>
                    <span {...stylex.props(r.bead, r.beadClosed)} style={{backgroundColor: line.deep}} />
                    <span>{stop.name}</span>
                    <span {...stylex.props(r.time)}>Closed today</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-current={isHere ? 'step' : undefined}
                    {...stylex.props(shell.tap, r.stop, i < index && r.passed, isTarget && r.target)}
                    onClick={() => setAt(Math.min(servedIndex, target))}>
                    {isTarget ? (
                      <span {...stylex.props(r.bead, r.beadTarget)} style={{color: line.color}}>
                        <Icon icon={MapPinIcon} size="xsm" strokeWidth={3} />
                      </span>
                    ) : (
                      <span {...stylex.props(r.bead)} />
                    )}
                    <span>{stop.name}</span>
                    <span {...stylex.props(r.time)}>{clock(bus.mins + stop.after)}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </main>

      <footer {...stylex.props(shell.dock, r.dock)}>
        <button type="button" {...stylex.props(shell.tap, r.next)} onClick={() => (isThere ? onEnd() : setAt(at0 + 1))}>
          {isThere ? 'I’m off the bus' : \`We’re at \${next?.name}\`}
        </button>
        {!isThere && (
          <button type="button" aria-pressed={isBellOn} {...stylex.props(shell.tap, r.bell, isBellOn && r.bellOn)} onClick={() => setIsBellOn(true)}>
            Stop
          </button>
        )}
      </footer>
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  walk: {display: 'flex', alignItems: 'center', gap: '6px', paddingInlineEnd: '10px', fontSize: '15px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  streetHead: {backgroundColor: 'var(--street)'},
  card: {display: 'flex', flexDirection: 'column', gap: '16px', paddingInline: '20px', paddingBlock: '20px 12px'},
  leave: {margin: 0, fontSize: '32px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  lead: {margin: 0, fontSize: '16px', lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  seats: {display: 'flex', flexDirection: 'column', gap: '8px'},
  off: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '60px',
    marginInline: '-12px',
    paddingInline: '12px',
    borderRadius: '16px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  offName: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  pin: {display: 'grid', placeItems: 'center', width: '36px', height: '36px', borderRadius: '18px', color: '#FFFFFF', flexShrink: 0},
  options: {position: 'relative', margin: 0, marginInline: '-8px', padding: 0, listStyleType: 'none'},
  option: {
    display: 'grid',
    gridTemplateColumns: '34px 1fr auto',
    alignItems: 'center',
    width: '100%',
    minHeight: '54px',
    paddingInline: '8px 12px',
    borderRadius: '14px',
    fontSize: '17px',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  optionOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 650},
  optionClosed: {color: 'var(--color-text-secondary)'},
  dot: {justifySelf: 'center', width: '14px', height: '14px', borderRadius: '7px', borderWidth: '3px', borderStyle: 'solid'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 8L8.500 21L14 9.500L19.500 21L25 8" fill="none" stroke="var(--color-text-primary)" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="9" r="3.600" fill="var(--stage)" stroke="#C8371F" strokeWidth="2.600" />
    </svg>
  );
}

// ============= PAGE =============

const FIRST_STOP: Record<LineId, string> = {'4': 'Fern Street', '12': 'Market Hall', '22': 'College Gate', '9': 'Terminal 1'};

export default function MobileTransitCompanion() {
  const [picked, setPicked] = useState('4-b');
  const [offAt, setOffAt] = useState(FIRST_STOP);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isRiding, setIsRiding] = useState(false);

  const bus = BUSES.find(each => each.id === picked) ?? BUSES[1];
  const line = lineOf(bus.line);
  const isGone = bus.mins < WALK;
  const following = BUSES.find(each => each.line === bus.line && each.mins > bus.mins);
  const to = offAt[line.id];
  const arrive = bus.mins + (line.stops.find(stop => stop.name === to)?.after ?? 0);
  const spare = bus.mins - WALK;

  if (isRiding) {
    return (
      <div {...stylex.props(shell.page)} style={PALETTE}>
        <Ride bus={bus} to={to} onEnd={() => setIsRiding(false)} />
      </div>
    );
  }

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.streetHead)}>
          <Mark />
          <Heading level={1} xstyle={[shell.grow, shell.brand]}>
            Cedar Junction
          </Heading>
          <span {...stylex.props(s.walk)}>
            <Icon icon={FootprintsIcon} size="sm" />
            {WALK} min walk
          </span>
        </header>
        <main {...stylex.props(shell.scroll)}>
          <Street picked={picked} onPick={each => setPicked(each.id)} />
          <section {...stylex.props(s.card)}>
            <div aria-live="polite">
              <Heading level={2} xstyle={s.leave}>
                {isGone ? 'You’d miss it' : spare <= 1 ? 'Leave now' : \`Leave in \${spare} min\`}
              </Heading>
              <p {...stylex.props(s.lead)}>
                {isGone
                  ? \`It goes at \${clock(bus.mins)} and you’re \${WALK} minutes away.\`
                  : \`Line \${line.id} goes at \${clock(bus.mins)}\${bus.planned != null ? \`, \${bus.mins - bus.planned} minutes late\` : ''}.\`}
              </p>
            </div>
            <button type="button" {...stylex.props(shell.tap, s.off)} onClick={() => setIsChoosing(true)}>
              <span {...stylex.props(s.pin)} style={{backgroundColor: line.color}}>
                <Icon icon={MapPinIcon} size="sm" />
              </span>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(s.offName)}>Off at {to}</span>
                <span {...stylex.props(shell.note)}>You’re there at {clock(arrive)}</span>
              </span>
              <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
            </button>
            <div {...stylex.props(s.seats)}>
              <SeatPlan taken={bus.taken} color={line.color} />
              <p {...stylex.props(shell.note)}>{seatLine(bus.taken)}</p>
            </div>
          </section>
        </main>
        <footer {...stylex.props(shell.dock)}>
          {isGone && following ? (
            <Button label={\`Take the \${clock(following.mins)} instead\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setPicked(following.id)} />
          ) : (
            <Button label={\`Ride the \${clock(bus.mins)}\`} variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsRiding(true)} />
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isChoosing} onOpenChange={setIsChoosing} label="Where to get off" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            Where do you get off?
          </Heading>
          <ol {...stylex.props(s.options)}>
            {line.stops.map(stop => {
              const isOn = stop.name === to;
              return (
                <li key={stop.name}>
                  <button
                    type="button"
                    disabled={stop.isClosed}
                    aria-pressed={isOn}
                    {...stylex.props(shell.tap, s.option, isOn && s.optionOn, stop.isClosed && s.optionClosed)}
                    onClick={() => {
                      setOffAt(all => ({...all, [line.id]: stop.name}));
                      setIsChoosing(false);
                    }}>
                    <span {...stylex.props(s.dot)} style={{borderColor: stop.isClosed ? 'var(--color-text-disabled)' : line.color, backgroundColor: isOn ? line.color : 'transparent'}} />
                    <span>{stop.name}</span>
                    <span>{stop.isClosed ? 'Closed today' : clock(bus.mins + stop.after)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};