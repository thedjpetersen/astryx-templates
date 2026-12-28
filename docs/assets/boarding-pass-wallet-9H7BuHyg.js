var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Boarding Pass Wallet: one flight's pass, and everything the airport changes
 * about it between check-in and the seat.
 *
 * Frame: the pass on the left; on the right what is happening now, the times
 * that matter, the cabin, and every change so far. No app shell.
 *
 * Checking for updates moves the trip forward one real event at a time: gate
 * change, delay, boarding, your group, then a scan that tears the stub off. The
 * pass, the times, and the seat map all read from that one list of events. A new
 * seat is printed on the pass until boarding starts.
 *
 * Responsive contract:
 * - >=940px: pass beside the trip.
 * - <940px: one column, with what is happening now above the pass.
 *
 * Color: the pass is an object, so it stays cobalt with a white code panel in
 * both schemes. Everything around it follows the scheme.
 *
 * Fixture policy: flight SL 214 on Tuesday, July 14, 2026. The code is a real
 * Aztec symbol for that booking. No clocks or randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {RefreshCwIcon, ScanLineIcon} from 'lucide-react';

// ============= FIXTURES =============

type Tone = 'calm' | 'change' | 'go';
interface TripEvent {
  at: string;
  /** Minutes after noon, for the times track. */
  clock: number;
  title: string;
  status: string;
  detail: string;
  gate: string;
  /** Minutes the flight is running behind. */
  late: number;
  tone: Tone;
  boarding: 'closed' | 'A' | 'B' | 'done';
}

const EVENTS: TripEvent[] = [
  {
    at: '4:10 PM',
    clock: 250,
    title: 'Checked in, on time at gate B22',
    status: 'On time at gate B22',
    detail: 'Boarding starts in an hour and 25 minutes.',
    gate: 'B22',
    late: 0,
    tone: 'calm',
    boarding: 'closed',
  },
  {
    at: '5:11 PM',
    clock: 311,
    title: 'Gate moved from B22 to C4',
    status: 'Your gate moved to C4',
    detail: 'It is a 9 minute walk from B22. Boarding starts in 24 minutes.',
    gate: 'C4',
    late: 0,
    tone: 'change',
    boarding: 'closed',
  },
  {
    at: '5:29 PM',
    clock: 329,
    title: 'Leaving 20 minutes late',
    status: 'Leaving 20 minutes late',
    detail: 'The plane is still being cleaned. Boarding starts in 26 minutes.',
    gate: 'C4',
    late: 20,
    tone: 'change',
    boarding: 'closed',
  },
  {
    at: '5:55 PM',
    clock: 355,
    title: 'Boarding started with group A',
    status: 'Group A is boarding',
    detail: 'You are in group B, so you are next.',
    gate: 'C4',
    late: 20,
    tone: 'calm',
    boarding: 'A',
  },
  {
    at: '6:02 PM',
    clock: 362,
    title: 'Group B called',
    status: 'Your group is boarding',
    detail: 'Have this pass ready at gate C4. Doors close at 6:15.',
    gate: 'C4',
    late: 20,
    tone: 'go',
    boarding: 'B',
  },
  {
    at: '6:06 PM',
    clock: 366,
    title: 'Scanned at gate C4',
    status: 'You’re on board',
    detail: 'You land in Lisbon at 1:10 tomorrow afternoon.',
    gate: 'C4',
    late: 20,
    tone: 'go',
    boarding: 'done',
  },
];

const BOARDS = 335;
const DOORS = 355;
const DEPARTS = 365;
const ARRIVES = 770;

/** Minutes after noon as a 12-hour time. */
function clockTime(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const half = hour % 12 === 0 ? 12 : hour % 12;
  return \`\${half}:\${String(minutes % 60).padStart(2, '0')}\`;
}

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];
const ROWS = [12, 13, 14, 15, 16, 17];
const EXIT_ROW = 16;
const TAKEN = new Set([
  '12A', '12B', '12D', '12E', '12F', '13B', '13C', '13D', '13F', '14B', '14D', '14E', '15A',
  '15B', '15C', '15E', '16A', '16C', '16D', '16E', '16F', '17A', '17D', '17E',
]);

/** Aztec symbol for M1MORROW/AVERY ESKYQ7F SFOLISSL 0214 195M014A0042 100. */
const AZTEC = [
  '0101001001101010100000010011001',
  '1100010001111001001111110001100',
  '0101011111101000011101011010001',
  '1110101001110001101010011111110',
  '1011110110101000100001011010100',
  '0000000001001111100111001011001',
  '1100011001000010101011100010011',
  '1110001010111101000000010010000',
  '1001101111000110000000100000101',
  '0111011011111111111111100000011',
  '1101100011000000000001100110110',
  '0110100001011111111101001100001',
  '0011001011010000000101011010001',
  '0011010111010111110101101001111',
  '1011000001010100010101101101110',
  '0101010101010101010101010101010',
  '0110000111010100010101011111010',
  '1111110001010111110101110111001',
  '0010100001010000000100000001001',
  '1100111111011111111101101010001',
  '1010111001000000000001001100010',
  '0000111001111111111111111111001',
  '0111001100100110101110000110010',
  '1001110000000101011011111110000',
  '0010110010001000100001001011110',
  '0011011100001101111111000100110',
  '0011010010010010100010101101111',
  '0101010101000001101011101000100',
  '0100000001010010010000101000010',
  '0011110110111001100001000010000',
  '0000010100110000000100001000001',
];
const AZTEC_PATH = AZTEC.map((row, y) =>
  [...row].map((cell, x) => (cell === '1' ? \`M\${x} \${y}h1v1h-1z\` : '')).join(''),
).join('');

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 939px)';
const PHONE = '@media (max-width: 480px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1A48C4, #8FB2FF)',
  '--color-text-accent': 'light-dark(#1A48C4, #8FB2FF)',
  '--color-icon-accent': 'light-dark(#1A48C4, #8FB2FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #081C55)',
  '--color-accent-muted': 'light-dark(rgba(26, 72, 196, 0.1), rgba(143, 178, 255, 0.17))',
  '--color-background-body': 'light-dark(#EAF1FA, #0B101B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #161D2B)',
  '--color-text-secondary': 'light-dark(#4E5D74, #A5B2C7)',
  '--color-border': 'light-dark(#CFDBEA, #28334A)',
  '--color-border-emphasized': 'light-dark(#A9BAD0, #45536E)',
  '--color-neutral': 'light-dark(rgba(20, 50, 110, 0.09), rgba(200, 216, 255, 0.13))',
  '--sk-change': 'light-dark(#A84B00, #FFB26B)',
  '--sk-go': 'light-dark(#11704A, #6FDBA8)',
  '--sk-seat': 'light-dark(#FFFFFF, #0E1524)',
  '--sk-taken': 'light-dark(#D3DEEC, #2B3548)',
  '--sk-hull': 'light-dark(#F8FBFF, #151D2B)',
  '--sk-shadow': 'light-dark(rgba(16, 42, 110, 0.28), rgba(0, 0, 0, 0.6))',
} as CSSProperties;

/** Cuts the half-circle notches where the stub meets the pass. */
const NOTCH_BOTTOM =
  'radial-gradient(circle 11px at 0 100%, transparent 10.5px, #000 11px) 0 0 / 51% 100% no-repeat, radial-gradient(circle 11px at 100% 100%, transparent 10.5px, #000 11px) 100% 0 / 51% 100% no-repeat';
const NOTCH_TOP =
  'radial-gradient(circle 11px at 0 0, transparent 10.5px, #000 11px) 0 0 / 51% 100% no-repeat, radial-gradient(circle 11px at 100% 0, transparent 10.5px, #000 11px) 100% 0 / 51% 100% no-repeat';

const s = stylex.create({
  stage: {
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: {default: 'center', [STACK]: 'flex-start'},
    justifyContent: 'center',
    paddingBlock: {default: 40, [STACK]: 24},
    paddingInline: {default: 32, [PHONE]: 16},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  layout: {
    display: 'grid',
    width: '100%',
    maxWidth: {default: 912, [STACK]: 400},
    gridTemplateColumns: {default: '384px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {
      default: '"pass now" "pass trip"',
      [STACK]: '"now" "pass" "trip"',
    },
    gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'},
    columnGap: 72,
    rowGap: 28,
    alignItems: 'start',
  },
  areaPass: {gridArea: 'pass'},
  areaNow: {gridArea: 'now'},
  areaTrip: {gridArea: 'trip', display: 'flex', flexDirection: 'column', gap: 34},

  // ---- pass ----
  pass: {isolation: 'isolate', filter: 'drop-shadow(0 18px 32px var(--sk-shadow))'},
  // Page color behind the notches, so the shadow doesn't fill them in.
  notches: {position: 'relative', height: 0, zIndex: -1},
  notch: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: -11,
    width: 11,
    height: 22,
    borderStartEndRadius: 11,
    borderEndEndRadius: 11,
    backgroundColor: 'var(--color-background-body)',
  },
  notchEnd: {insetInlineStart: 'auto', insetInlineEnd: 0, transform: 'scaleX(-1)'},
  body: {
    position: 'relative',
    borderStartStartRadius: 24,
    borderStartEndRadius: 24,
    borderEndStartRadius: 4,
    borderEndEndRadius: 4,
    backgroundColor: '#1A48C4',
    color: '#FFFFFF',
    overflow: 'hidden',
    mask: NOTCH_BOTTOM,
  },
  sky: {position: 'absolute', insetInline: 0, insetBlockStart: 0, width: '100%', height: 268},
  passPad: {position: 'relative', paddingInline: 24},
  passHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBlockStart: 20,
  },
  airline: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
    paddingBlockStart: 6,
  },
  bird: {width: 28, height: 22},
  label: {display: 'block', fontSize: 13, lineHeight: '18px', color: '#C9D9FF'},
  gate: {
    textAlign: 'end',
    fontSize: 34,
    lineHeight: '36px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  route: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    marginBlockStart: 92,
  },
  code: {
    display: 'block',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 58,
    lineHeight: '58px',
    fontWeight: 700,
    letterSpacing: '-0.035em',
  },
  path: {width: '100%', height: 30, overflow: 'visible'},
  cities: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    fontSize: 15,
    lineHeight: '21px',
  },
  end: {textAlign: 'end'},
  time: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, auto)',
    justifyContent: 'space-between',
    columnGap: 12,
    margin: 0,
    marginBlockStart: 24,
    paddingBlockEnd: 24,
  },
  fact: {
    margin: 0,
    fontSize: 21,
    lineHeight: '27px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  was: {
    marginInlineStart: 6,
    fontSize: 14,
    fontWeight: 400,
    letterSpacing: 0,
    color: '#C9D9FF',
    textDecorationLine: 'line-through',
  },
  stub: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginBlockStart: -1,
    paddingBlockStart: 26,
    paddingBlockEnd: 22,
    borderStartStartRadius: 4,
    borderStartEndRadius: 4,
    borderEndStartRadius: 24,
    borderEndEndRadius: 24,
    backgroundColor: '#1A48C4',
    color: '#FFFFFF',
    mask: NOTCH_TOP,
    transformOrigin: '0 0',
    transitionProperty: 'transform',
    transitionDuration: {default: '520ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
  },
  stubTorn: {transform: 'translateY(16px) rotate(2.2deg)'},
  dashes: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInline: 20,
    height: 2,
    backgroundImage:
      'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.55) 0 7px, transparent 7px 14px)',
  },
  codeButton: {
    display: 'block',
    padding: 13,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.98)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
    outline: {default: 'none', ':focus-visible': '3px solid #FFFFFF'},
    outlineOffset: 3,
  },
  codeSvg: {display: 'block', width: 168, height: 168},
  codeBig: {width: 'min(72vw, 420px)', height: 'min(72vw, 420px)'},
  codeNote: {marginBlockStart: 12, fontSize: 14, lineHeight: '20px', color: '#C9D9FF'},

  // ---- now ----
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 36, [PHONE]: 29},
    lineHeight: {default: '42px', [PHONE]: '35px'},
    fontWeight: 680,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  change: {color: 'var(--sk-change)'},
  go: {color: 'var(--sk-go)'},
  lead: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },

  // ---- times ----
  track: {position: 'relative', height: 78},
  line: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-border)',
  },
  lineDone: {
    position: 'absolute',
    insetBlockStart: 34,
    insetInlineStart: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
  stop: {
    position: 'absolute',
    insetBlockStart: 0,
    transform: 'translateX(-50%)',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  stopEnd: {transform: 'translateX(-100%)', textAlign: 'end'},
  stopTime: {
    display: 'block',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
  },
  stopName: {
    display: 'block',
    marginBlockStart: 24,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  dot: {
    position: 'absolute',
    insetBlockStart: 29,
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    marginInlineStart: -7,
    borderRadius: 'var(--radius-full)',
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-body)',
  },
  dotDone: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  dotLast: {marginInlineStart: -14},

  // ---- cabin ----
  rowHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 32,
    marginBlockEnd: 8,
  },
  h2: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650},
  aside: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  cabin: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
    columnGap: 6,
    paddingBlock: 12,
    paddingInlineStart: 30,
    paddingInlineEnd: 18,
    backgroundColor: 'var(--sk-hull)',
    borderBlockWidth: 3,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    borderInlineWidth: 0,
    maskImage: 'linear-gradient(90deg, transparent, #000 22px, #000 calc(100% - 22px), transparent)',
  },
  column: {display: 'flex', flexDirection: 'column', gap: 4},
  rowNumber: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  seat: {
    height: 28,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 7,
    backgroundColor: {
      default: 'var(--sk-seat)',
      ':hover:not(:disabled)': {default: 'var(--sk-seat)', [HOVER]: 'var(--color-accent-muted)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  seatTaken: {
    borderColor: 'transparent',
    backgroundColor: 'var(--sk-taken)',
    color: 'transparent',
  },
  seatMine: {
    borderColor: 'var(--color-accent)',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 700,
  },

  // ---- changes ----
  list: {listStyle: 'none', margin: 0, padding: 0},
  item: {
    display: 'grid',
    gridTemplateColumns: '68px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 6,
    fontSize: 15,
    lineHeight: '22px',
  },
  itemTime: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  itemNow: {fontWeight: 650},

  // ---- big code ----
  big: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 18,
    paddingBlock: 34,
    paddingInline: 24,
    backgroundColor: '#FFFFFF',
    color: '#0B1530',
    textAlign: 'center',
  },
  bigText: {fontSize: 18, lineHeight: '26px', fontWeight: 650},
  bigDialog: {borderRadius: 28, overflow: 'hidden'},
});

// ============= PIECES =============

function Code({isBig}: {isBig?: boolean}) {
  return (
    <svg
      viewBox="0 0 31 31"
      shapeRendering="crispEdges"
      aria-hidden="true"
      {...stylex.props(s.codeSvg, isBig && s.codeBig)}>
      <path d={AZTEC_PATH} fill="#0B1530" />
    </svg>
  );
}

/** Dawn over the ocean, printed across the top of the pass. */
function Sky() {
  return (
    <svg viewBox="0 0 384 268" preserveAspectRatio="xMidYMin slice" aria-hidden="true" {...stylex.props(s.sky)}>
      <defs>
        <linearGradient id="sk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12309A" />
          <stop offset="0.62" stopColor="#2F63E6" />
          <stop offset="1" stopColor="#1A48C4" />
        </linearGradient>
      </defs>
      <rect width="384" height="268" fill="url(#sk-sky)" />
      <circle cx="276" cy="150" r="46" fill="#FFD28A" opacity="0.95" />
      <path d="M0 150c60-26 118-22 176-4s120 16 208-14v136H0Z" fill="#2657D8" />
      <path d="M0 178c74-22 146-16 214 0s118 8 170-10v100H0Z" fill="#1A48C4" />
      <path
        d="M38 120c40-26 92-34 150-22"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.500"
        strokeDasharray="1 7"
        strokeLinecap="round"
        opacity="0.75"
      />
      <g transform="translate(200 100) rotate(12) scale(1.050)">
        <path
          d="M14 0 3-1.800-4.500-10.500-7-10.500-3-2-10-2.300-12.500-5.500-14-5.500-12.500 0-14 5.500-12.500 5.500-10 2.300-3 2-7 10.500-4.500 10.500 3 1.800Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
}

interface PassProps {
  event: TripEvent;
  seat: string;
  onEnlarge: () => void;
}

function Pass({event, seat, onEnlarge}: PassProps) {
  const isTorn = event.boarding === 'done';
  const isMoved = event.gate !== 'B22';
  return (
    <article aria-label="Boarding pass, SL 214 to Lisbon" {...stylex.props(s.pass)}>
      <div {...stylex.props(s.body)}>
        <Sky />
        <div {...stylex.props(s.passPad)}>
          <div {...stylex.props(s.passHead)}>
            <span {...stylex.props(s.airline)}>
              <svg viewBox="0 0 28 22" aria-hidden="true" {...stylex.props(s.bird)}>
                <path
                  d="M1 6.500C6 2 11 3 14 10 17 3 22 2 27 6.500 21 7 18 11 14 20 10 11 7 7 1 6.500Z"
                  fill="#FFFFFF"
                />
              </svg>
              Skylark
            </span>
            <span {...stylex.props(s.end)}>
              <span {...stylex.props(s.label)}>
                Gate{isMoved && <s style={{marginInlineStart: 6}}>B22</s>}
              </span>
              <span {...stylex.props(s.gate)}>{event.gate}</span>
            </span>
          </div>
          <div {...stylex.props(s.route)}>
            <span {...stylex.props(s.code)}>SFO</span>
            <svg viewBox="0 0 80 30" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.path)}>
              <path
                d="M2 18H74M66 10l8 8-8 8"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.500"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span {...stylex.props(s.code)}>LIS</span>
          </div>
          <div {...stylex.props(s.cities)}>
            <span>
              San Francisco
              <span {...stylex.props(s.label)}>
                Leaves <span {...stylex.props(s.time)}>{clockTime(DEPARTS + event.late)} PM</span>
              </span>
            </span>
            <span {...stylex.props(s.end)}>
              Lisbon
              <span {...stylex.props(s.label)}>
                Lands Wed{' '}
                <span {...stylex.props(s.time)}>{clockTime(ARRIVES + event.late)} PM</span>
              </span>
            </span>
          </div>
          <dl {...stylex.props(s.facts)}>
            <div>
              <dt {...stylex.props(s.label)}>Passenger</dt>
              <dd {...stylex.props(s.fact)}>A. Morrow</dd>
            </div>
            <div>
              <dt {...stylex.props(s.label)}>
                Boards{event.late > 0 && <s style={{marginInlineStart: 6}}>5:35</s>}
              </dt>
              <dd {...stylex.props(s.fact)}>{clockTime(BOARDS + event.late)}</dd>
            </div>
            <div>
              <dt {...stylex.props(s.label)}>Seat</dt>
              <dd {...stylex.props(s.fact)}>{seat}</dd>
            </div>
            <div>
              <dt {...stylex.props(s.label)}>Group</dt>
              <dd {...stylex.props(s.fact)}>B</dd>
            </div>
          </dl>
        </div>
      </div>
      {!isTorn && (
        <div aria-hidden="true" {...stylex.props(s.notches)}>
          <span {...stylex.props(s.notch)} />
          <span {...stylex.props(s.notch, s.notchEnd)} />
        </div>
      )}
      <div {...stylex.props(s.stub, isTorn && s.stubTorn)}>
        <span aria-hidden="true" {...stylex.props(s.dashes)} />
        <button
          type="button"
          aria-label="Show the code full size"
          {...stylex.props(s.codeButton)}
          onClick={onEnlarge}>
          <Code />
        </button>
        <span {...stylex.props(s.codeNote)}>SL 214, booking SKYQ7F</span>
      </div>
    </article>
  );
}

function Times({event}: {event: TripEvent}) {
  const start = 250;
  const last = DEPARTS + 20;
  const stops = [
    {name: 'Boards', at: BOARDS + event.late},
    {name: 'Doors close', at: DOORS + event.late},
    {name: 'Departs', at: DEPARTS + event.late},
  ];
  // Even spacing keeps the three times readable; progress is mapped between them.
  const places = [36, 68, 100];
  const knots = [
    {at: start, place: 0},
    ...stops.map((stop, i) => ({at: stop.at, place: places[i]})),
    {at: last + 1, place: 100},
  ];
  let done = 0;
  for (let i = 1; i < knots.length; i++) {
    const from = knots[i - 1];
    const to = knots[i];
    if (event.clock >= from.at && to.at > from.at) {
      const share = Math.min(1, (event.clock - from.at) / (to.at - from.at));
      done = from.place + share * (to.place - from.place);
    }
  }
  return (
    <div {...stylex.props(s.track)}>
      <span {...stylex.props(s.line)} />
      <span {...stylex.props(s.lineDone)} style={{width: \`\${Math.max(done, 2)}%\`}} />
      {stops.map((stop, i) => {
        const isDone = done >= places[i];
        const isLast = i === stops.length - 1;
        return (
          <span key={stop.name}>
            <span
              {...stylex.props(s.dot, isDone && s.dotDone, isLast && s.dotLast)}
              style={{insetInlineStart: \`\${places[i]}%\`}}
            />
            <span
              {...stylex.props(s.stop, isLast && s.stopEnd)}
              style={{insetInlineStart: \`\${places[i]}%\`}}>
              <span {...stylex.props(s.stopTime)}>{clockTime(stop.at)}</span>
              <span {...stylex.props(s.stopName)}>{stop.name}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}

interface CabinProps {
  seat: string;
  isLocked: boolean;
  onPick: (seat: string) => void;
}

/** Six rows of the cabin, nose to the left. */
function Cabin({seat, isLocked, onPick}: CabinProps) {
  const side = seat.endsWith('A') || seat.endsWith('F') ? 'window' : seat.endsWith('C') || seat.endsWith('D') ? 'aisle' : 'middle';
  return (
    <section aria-label="Seat">
      <div {...stylex.props(s.rowHead)}>
        <h2 {...stylex.props(s.h2)}>
          Seat {seat}, {side}
        </h2>
        <span {...stylex.props(s.aside)}>
          {isLocked ? 'Seats are final' : 'Tap an open seat to move'}
        </span>
      </div>
      <div {...stylex.props(s.cabin)}>
        {ROWS.map(row => (
          <div key={row} {...stylex.props(s.column)}>
            {[...COLUMNS].reverse().map(letter => {
              const id = \`\${row}\${letter}\`;
              const isTaken = TAKEN.has(id);
              const isMine = id === seat;
              return (
                <span key={id} style={{display: 'contents'}}>
                  <button
                    type="button"
                    disabled={isTaken || (isLocked && !isMine)}
                    aria-pressed={isMine}
                    aria-label={\`Seat \${id}\${isTaken ? ', taken' : isMine ? ', yours' : ', open'}\`}
                    {...stylex.props(s.seat, isTaken && s.seatTaken, isMine && s.seatMine)}
                    onClick={() => onPick(id)}>
                    {letter}
                  </button>
                  {letter === 'D' && (
                    <span {...stylex.props(s.rowNumber)}>
                      {row === EXIT_ROW ? \`\${row} exit\` : row}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

// ============= BLOCK =============

export default function BoardingPassWalletTemplate() {
  const [index, setIndex] = useState(1);
  const [seat, setSeat] = useState('14A');
  const [isBig, setIsBig] = useState(false);
  const event = EVENTS[index];
  const isLast = index === EVENTS.length - 1;
  const isMyTurn = event.boarding === 'B';
  const advance = () => setIndex(isLast ? 0 : index + 1);

  return (
    <div {...stylex.props(s.stage)} style={brandVars}>
      <main {...stylex.props(s.layout)}>
        <div {...stylex.props(s.areaNow)} aria-live="polite">
          <h1
            {...stylex.props(
              s.h1,
              event.tone === 'change' && s.change,
              event.tone === 'go' && s.go,
            )}>
            {event.status}
          </h1>
          <p {...stylex.props(s.lead)}>{event.detail}</p>
        </div>

        <div {...stylex.props(s.areaPass)}>
          <Pass event={event} seat={seat} onEnlarge={() => setIsBig(true)} />
        </div>

        <div {...stylex.props(s.areaTrip)}>
          <Times event={event} />
          <Cabin seat={seat} isLocked={event.boarding !== 'closed'} onPick={setSeat} />
          <section aria-label="Changes so far">
            <div {...stylex.props(s.rowHead)}>
              <h2 {...stylex.props(s.h2)}>Changes so far</h2>
              <Button
                label={isMyTurn ? 'Scan at the gate' : isLast ? 'Start again' : 'Check for changes'}
                variant={isMyTurn ? 'primary' : 'secondary'}
                icon={<Icon icon={isMyTurn ? ScanLineIcon : RefreshCwIcon} size="sm" />}
                onClick={advance}
              />
            </div>
            <ol reversed {...stylex.props(s.list)}>
              {EVENTS.slice(0, index + 1)
                .reverse()
                .map((item, i) => (
                  <li key={item.at} {...stylex.props(s.item)}>
                    <span {...stylex.props(s.itemTime)}>{item.at}</span>
                    <span {...stylex.props(i === 0 && s.itemNow)}>{item.title}</span>
                  </li>
                ))}
            </ol>
          </section>
        </div>
      </main>

      <Dialog
        isOpen={isBig}
        onOpenChange={setIsBig}
        width={520}
        padding={0}
        purpose="info"
        aria-label="Boarding code"
        xstyle={s.bigDialog}>
        <div {...stylex.props(s.big)}>
          <Code isBig />
          <span {...stylex.props(s.bigText)}>
            Gate {event.gate}, seat {seat}
          </span>
          <Button label="Done" variant="primary" onClick={() => setIsBig(false)} />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};