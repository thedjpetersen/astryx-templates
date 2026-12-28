var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lugnut, Service Timeline: the life of one car, measured in miles.
 *
 * Frame: header (car) | what needs doing, as a sentence | the odometer over a
 * road you pull past the car, with a signpost at every service | what is coming
 * up, nearest first | the receipts | dock to log a service or jump back to today.
 *
 * Miles are the only axis. Past today you are looking ahead: the car drives into
 * miles it has not done, and the sentence, the odometer, and the list all answer
 * for that mileage. Logging a service resets its interval and plants a signpost.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus racing green for the car and signal red for late.
 * Late is always written out.
 *
 * Fixture policy: fixed at 46,900 miles on July 1, 2026. No clock is read.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type Job = 'oil' | 'rotation' | 'filter' | 'brake' | 'coolant' | 'belt';

const JOBS: {id: Job; name: string; every: number; cost: number}[] = [
  {id: 'oil', name: 'Oil and filter', every: 5000, cost: 84},
  {id: 'rotation', name: 'Tire rotation', every: 7500, cost: 30},
  {id: 'filter', name: 'Air filter', every: 15000, cost: 34},
  {id: 'brake', name: 'Brake fluid', every: 30000, cost: 129},
  {id: 'belt', name: 'Drive belt', every: 60000, cost: 165},
  {id: 'coolant', name: 'Coolant', every: 100000, cost: 140},
];

interface Service {
  id: string;
  miles: number;
  date: string;
  year: number;
  name: string;
  jobs: Job[];
  cost: number;
}

const HISTORY: Service[] = [
  {id: 's14', miles: 45000, date: 'Feb 10', year: 2026, name: 'Oil and filter', jobs: ['oil'], cost: 84},
  {id: 's13', miles: 44300, date: 'Oct 11', year: 2025, name: 'New battery', jobs: [], cost: 189},
  {id: 's12', miles: 41800, date: 'Jun 30', year: 2025, name: 'Oil and filter', jobs: ['oil'], cost: 82},
  {id: 's11', miles: 40600, date: 'Mar 21', year: 2025, name: 'Tire rotation', jobs: ['rotation'], cost: 30},
  {id: 's10', miles: 38900, date: 'Dec 2', year: 2024, name: 'Front brake pads', jobs: [], cost: 312},
  {id: 's09', miles: 36700, date: 'Aug 14', year: 2024, name: 'Oil and filter', jobs: ['oil'], cost: 79},
  {id: 's08', miles: 30200, date: 'Oct 5', year: 2023, name: 'Oil and air filter', jobs: ['oil', 'filter'], cost: 121},
  {id: 's07', miles: 25400, date: 'Feb 21', year: 2023, name: 'Oil and filter', jobs: ['oil'], cost: 75},
  {id: 's06', miles: 22000, date: 'Sep 2', year: 2022, name: 'Brake fluid', jobs: ['brake'], cost: 129},
  {id: 's05', miles: 20300, date: 'Jun 9', year: 2022, name: 'Oil and rotation', jobs: ['oil', 'rotation'], cost: 118},
];

const TODAY = 46900;
const FROM = 20000;
const TO = 62000;

const dollars = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const plain = (value: number) => value.toLocaleString('en-US');

function dueAt(job: Job, history: Service[]): number {
  const every = JOBS.find(each => each.id === job)!.every;
  const last = history.find(each => each.jobs.includes(job));
  return (last?.miles ?? 0) + every;
}

// ============= UNDO =============

interface Note {
  text: string;
  undo?: () => void;
}

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const u = stylex.create({
  region: {
    position: 'absolute',
    insetInline: '12px',
    bottom: 'calc(100% + 10px)',
    pointerEvents: 'none',
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'auto',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  action: {
    minWidth: '44px',
    height: '44px',
    paddingInline: '12px',
    borderWidth: 0,
    borderRadius: '14px',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
    outlineOffset: '-4px',
  },
});

/** The one place a change is announced, and the way back from it. */
function UndoNote({note, onClose}: {note: Note | null; onClose: () => void}) {
  return (
    <div role="status" {...stylex.props(u.region)}>
      {note && (
        <div key={note.text} {...stylex.props(u.note)}>
          <span {...stylex.props(u.text)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(u.action)}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onClose} {...stylex.props(u.action)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============= ROAD =============

/** Screen pixels per mile. A thousand miles is a comfortable thumb-width. */
const SCALE = 0.056;
const CENTER = 175;

function Car() {
  return (
    <g>
      <ellipse cx="0" cy="1" rx="58" ry="4" fill="#000" opacity="0.22" />
      <path
        d="M-56 -11C-57 -20 -55 -27 -48 -28L-42 -29C-39 -40 -34 -45 -25 -45H8C17 -45 23 -40 31 -30C43 -29 53 -26 55 -20C56 -17 56 -13 55 -10C54 -8 52 -7 49 -7H-50C-54 -7 -56 -8 -56 -11Z"
        fill="var(--car)"
      />
      <path d="M-37 -30C-35 -37 -31 -41 -25 -41H-16V-30ZM-12 -41H4V-30H-12ZM8 -41C15 -41 19 -37 25 -30H8Z" fill="var(--glass)" />
      <path d="M-30 -47H12" stroke="var(--rack)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-55 -18H52" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5" />
      <path d="M-14 -28V-9M6 -28V-9" stroke="#000" strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M-9 -23H-4M11 -23H16" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M50 -22C53 -21 55 -19 55 -17H49Z" fill="#FFE7A3" />
      <path d="M-56 -23H-52V-16H-56Z" fill="#E5483A" />
      {[-33, 33].map(x => (
        <g key={x} transform={\`translate(\${x} -9)\`}>
          <circle r="11" fill="#17191A" />
          <circle r="6" fill="#C9CFCC" />
          <path d="M0 -5V5M-4.3 -2.500L4.3 2.500M4.3 -2.500L-4.3 2.5" stroke="#7E8783" strokeWidth="1.6" />
        </g>
      ))}
    </g>
  );
}

function Road({
  miles,
  history,
  onMiles,
}: {
  miles: number;
  history: Service[];
  onMiles: (miles: number) => void;
}) {
  const grip = useRef({x: 0, miles: 0});
  const clamp = (value: number) => Math.min(TO, Math.max(FROM, Math.round(value / 100) * 100));
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 100, ArrowUp: 100, ArrowLeft: -100, ArrowDown: -100, PageUp: 1000, PageDown: -1000}[
      event.key
    ];
    if (by === undefined && event.key !== 'Home') return;
    event.preventDefault();
    onMiles(by === undefined ? TODAY : clamp(miles + by));
  };
  const x = (at: number) => CENTER + (at - miles) * SCALE;
  const isNear = (at: number) => Math.abs(x(at) - CENTER) < 260;
  const ahead = JOBS.map(job => ({job, at: dueAt(job.id, history)})).filter(each => each.at <= TO && isNear(each.at));
  const behind = history.filter(each => isNear(each.miles));
  const ticks = Array.from({length: (TO - FROM) / 1000 + 1}, (_, i) => FROM + i * 1000).filter(isNear);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Mileage"
      aria-valuemin={FROM}
      aria-valuemax={TO}
      aria-valuenow={miles}
      aria-valuetext={\`\${plain(miles)} miles\${miles === TODAY ? ', today' : ''}\`}
      onKeyDown={key}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        grip.current = {x: event.clientX, miles};
      }}
      onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
        if (event.buttons === 0) return;
        const wide = event.currentTarget.getBoundingClientRect().width / 390;
        onMiles(clamp(grip.current.miles - (event.clientX - grip.current.x) / wide / SCALE));
      }}
      {...stylex.props(s.road)}>
      <svg viewBox="-20 0 390 212" width="100%" aria-hidden="true" style={{display: 'block'}}>
        <rect x="-20" width="390" height="212" fill="var(--sky)" />
        <g transform={\`translate(\${-(miles - TODAY) * SCALE * 0.12} 0)\`}>
          <path
            d="M-420 150C-340 96 -270 118 -200 128S-60 84 20 112S150 142 220 118S350 84 430 116S560 140 640 104S760 100 820 150Z"
            fill="var(--far)"
          />
        </g>
        <g transform={\`translate(\${-(miles - TODAY) * SCALE * 0.35} 0)\`}>
          <path
            d="M-900 160C-820 122 -740 150 -650 138S-480 124 -400 142S-250 118 -160 136S-10 146 70 132S230 122 300 140S470 128 560 134S720 146 900 126S1100 150 1200 160Z"
            fill="var(--near)"
          />
        </g>
        <rect x="-20" y="150" width="390" height="62" fill="var(--tar)" />
        <rect x={x(TODAY)} y="150" width={Math.max(0, 390 - x(TODAY))} height="62" fill="var(--ahead)" />
        {ticks.map(at => (
          <g key={at} transform={\`translate(\${x(at)} 0)\`}>
            <rect x="-9" y="169" width="18" height="3" rx="1.5" fill="var(--paint)" />
            {at % 2000 === 0 && (
              <text y="200" textAnchor="middle" {...stylex.props(s.mile)}>
                {at / 1000}k
              </text>
            )}
          </g>
        ))}
        {behind.map(each => (
          <g key={each.id} transform={\`translate(\${x(each.miles)} 151)\`}>
            <path d="M0 0V-30" stroke="var(--post)" strokeWidth="2.5" />
            <circle cy="-36" r="10" fill="var(--done)" stroke="var(--sky)" strokeWidth="2" />
            <path d="M-4.5 -36L-1.3 -32.800L4.5 -39.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
        {ahead.map(({job, at}, i) => {
          const isLate = at <= miles;
          const width = job.name.length * 7.1 + 20;
          const high = 60 + (i % 2) * 32;
          return (
            <g key={job.id} transform={\`translate(\${x(at)} 151)\`}>
              <path d={\`M0 0V\${-high}\`} stroke="var(--post)" strokeWidth="2.5" />
              <rect x={-width / 2} y={-high - 15} width={width} height="26" rx="7" fill={isLate ? 'var(--late)' : 'var(--sign)'} />
              <text y={-high + 2.5} textAnchor="middle" fontSize="13" fontWeight="600" fill={isLate ? '#FFFFFF' : 'var(--on-sign)'}>
                {job.name}
              </text>
            </g>
          );
        })}
        {isNear(TODAY) && miles !== TODAY && (
          <g transform={\`translate(\${x(TODAY)} 151)\`} opacity="0.5">
            <path d="M0 0V-22" stroke="var(--color-text-primary)" strokeWidth="2" strokeDasharray="3 3" />
            <text y="-28" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-text-primary)">
              Today
            </text>
          </g>
        )}
        <g transform={\`translate(\${CENTER} 163)\`}>
          <Car />
        </g>
      </svg>
    </div>
  );
}

/** Six wheels that roll to the mileage under the car. */
function Odometer({miles}: {miles: number}) {
  const digits = String(miles).padStart(6, '0').split('');
  return (
    <div aria-hidden="true" {...stylex.props(s.odometer)}>
      {digits.map((digit, i) => (
        <span key={i} {...stylex.props(s.wheel, i === 5 && s.wheelLast)}>
          <span {...stylex.props(s.reel)} style={{transform: \`translateY(\${-Number(digit) * 48}px)\`}}>
            {'0123456789'.split('').map(each => (
              <span key={each} {...stylex.props(s.digit)}>
                {each}
              </span>
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FBFAF5, #131512)',
  '--color-background-body': 'light-dark(#EBEADF, #0A0B09)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E211C)',
  '--color-text-primary': 'light-dark(#1A211B, #EEF0E8)',
  '--color-text-secondary': 'light-dark(#5B6459, #A9B1A3)',
  '--color-accent': 'light-dark(#1F5B41, #8FD0AE)',
  '--color-text-accent': 'light-dark(#1F5B41, #8FD0AE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2419)',
  '--color-border': 'light-dark(#E3E1D4, #2C302A)',
  '--color-neutral': 'light-dark(#ECEADF, #2A2E27)',
  '--sky': 'light-dark(#F2EFDF, #1B201F)',
  '--far': 'light-dark(#DDE3CD, #252C29)',
  '--near': 'light-dark(#C4D1AF, #303A30)',
  '--tar': 'light-dark(#4B504C, #0D0F0E)',
  '--ahead': 'light-dark(#747A74, #262A28)',
  '--paint': 'light-dark(#F5EBC4, #C9BF96)',
  '--post': 'light-dark(#6E756C, #7C857A)',
  '--done': 'light-dark(#3E8663, #3E8663)',
  '--sign': 'light-dark(#FFFFFF, #E9E6D8)',
  '--on-sign': 'light-dark(#1A211B, #1A211B)',
  '--late': 'light-dark(#C8321F, #C8321F)',
  '--late-text': 'light-dark(#B02413, #FF9384)',
  '--soon': 'light-dark(#C98A12, #E5B04A)',
  '--car': 'light-dark(#1F5B41, #2F7F5C)',
  '--glass': 'light-dark(#CFE3E4, #A9C6C9)',
  '--rack': 'light-dark(#23302A, #C3CCC4)',
  '--rest': 'light-dark(#E3E1D4, #2F342C)',
} as CSSProperties;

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
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '12px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  section: {marginBlockStart: '28px'},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  tap: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  odometer: {display: 'flex', gap: '3px', justifyContent: 'center', marginBlock: '18px 16px'},
  wheel: {
    width: '42px',
    height: '48px',
    overflow: 'hidden',
    borderRadius: '7px',
    backgroundColor: '#1B1E1B',
    color: '#F6F3E6',
    backgroundImage: 'linear-gradient(rgba(0,0,0,0.6), rgba(255,255,255,0.10) 45%, rgba(0,0,0,0.6))',
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10)',
  },
  wheelLast: {
    backgroundColor: '#F1EEE0',
    color: '#1B1E1B',
    backgroundImage: 'linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0) 40%, rgba(0,0,0,0.28))',
  },
  reel: {
    display: 'block',
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'ease-out',
  },
  digit: {
    display: 'grid',
    placeItems: 'center',
    height: '48px',
    fontSize: '32px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  road: {
    marginInline: '-20px',
    cursor: 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    touchAction: 'pan-y',
    outlineWidth: {default: '0px', ':focus-visible': '3px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '-3px',
  },
  today: {flexShrink: 0},
  mile: {fontSize: '13px', fill: 'var(--paint)', fontVariantNumeric: 'tabular-nums'},
  due: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    columnGap: '16px',
    rowGap: '8px',
    paddingBlock: '14px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  late: {fontSize: '15px', lineHeight: '22px', fontWeight: 600, color: 'var(--late-text)'},
  later: {fontSize: '15px', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  bar: {
    gridColumn: '1 / -1',
    height: '8px',
    borderRadius: '4px',
    overflow: 'hidden',
    backgroundColor: 'var(--rest)',
  },
  fill: {
    display: 'block',
    height: '100%',
    borderRadius: '4px',
    transitionProperty: 'width, background-color',
    transitionDuration: '200ms',
  },
  between: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  receipt: {
    display: 'grid',
    gridTemplateColumns: '64px 1fr auto',
    alignItems: 'center',
    columnGap: '14px',
    width: '100%',
    minHeight: '60px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'dashed',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  year: {marginBlock: '18px 0'},
  jobs: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  job: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: '60px',
    paddingInline: '14px',
    borderRadius: '16px',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  jobOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
});

// ============= PAGE =============

export default function MobileMaintenanceTimeline() {
  const [miles, setMiles] = useState(TODAY);
  const [history, setHistory] = useState(HISTORY);
  const [isLogging, setIsLogging] = useState(false);
  const [picked, setPicked] = useState<Job[]>([]);
  const [note, setNote] = useState<Note | null>(null);

  const list = JOBS.map(job => {
    const at = dueAt(job.id, history);
    return {...job, at, left: at - miles, share: 1 - (at - miles) / job.every};
  }).sort((a, b) => a.left - b.left);
  const late = list.filter(each => each.left <= 0);
  const next = list.find(each => each.left > 0)!;
  const isToday = miles === TODAY;
  const years = [...new Set(history.map(each => each.year))];
  const spent = history.reduce((sum, each) => sum + each.cost, 0);
  const cost = JOBS.filter(job => picked.includes(job.id)).reduce((sum, job) => sum + job.cost, 0);

  const what =
    late.length === 0 ? 'Nothing' : late.length === 1 ? late[0].name : \`\${late.length} things\`;
  const sentence = !isToday
    ? \`\${what} due by \${plain(miles)}\`
    : late.length === 0
      ? 'Nothing needs doing'
      : late.length === 1
        ? \`The \${what.toLowerCase()} is overdue\`
        : \`\${what} are overdue\`;

  const save = () => {
    const before = history;
    const jobs = JOBS.filter(job => picked.includes(job.id));
    const name = jobs.map((job, i) => (i === 0 ? job.name : job.name.toLowerCase())).join(', ');
    setHistory([
      {id: \`s\${history.length + 5}\`, miles: TODAY, date: 'Jul 1', year: 2026, name, jobs: picked, cost},
      ...history,
    ]);
    setPicked([]);
    setIsLogging(false);
    setMiles(TODAY);
    setNote({text: \`\${name} logged, \${dollars(cost)}.\`, undo: () => setHistory(before)});
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <path d="M8 3H20L26 14L20 25H8L2 14Z" fill="var(--color-accent)" />
              <circle cx="14" cy="14" r="5.5" fill="var(--canvas)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Lugnut</span>
            <span {...stylex.props(shell.note)}>2019 Estate</span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {sentence}
            </Heading>
            <p {...stylex.props(shell.note, shell.num)}>
              {late.length === 0 ? 'Next is' : 'Then'} the {next.name.toLowerCase()}, in {plain(next.left)} miles.
            </p>
          </div>
          <Odometer miles={miles} />
          <Road miles={miles} history={history} onMiles={setMiles} />

          <section style={{marginTop: 22}}>
            <Heading level={2} xstyle={shell.h2}>
              Coming up
            </Heading>
            <ul {...stylex.props(shell.list)}>
              {list.map(each => (
                <li key={each.id} {...stylex.props(s.due)}>
                  <span {...stylex.props(shell.strong)}>{each.name}</span>
                  <span {...stylex.props(each.left <= 0 ? s.late : s.later, shell.num)}>
                    {each.left < 0
                      ? \`\${plain(-each.left)} miles late\`
                      : each.left === 0
                        ? 'Due now'
                        : \`\${plain(each.left)} miles left\`}
                  </span>
                  <span aria-hidden="true" {...stylex.props(s.bar)}>
                    <span
                      {...stylex.props(s.fill)}
                      style={{
                        width: \`\${Math.min(100, Math.max(2, each.share * 100))}%\`,
                        backgroundColor:
                          each.left <= 0 ? 'var(--late)' : each.share > 0.8 ? 'var(--soon)' : 'var(--done)',
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section {...stylex.props(shell.section)}>
            <div {...stylex.props(s.between)}>
              <Heading level={2} xstyle={shell.h2}>
                Receipts
              </Heading>
              <span {...stylex.props(shell.note, shell.num)}>{dollars(spent)} in all</span>
            </div>
            {years.map(year => {
              const members = history.filter(each => each.year === year);
              return (
                <div key={year} {...stylex.props(s.year)}>
                  <div {...stylex.props(s.between, shell.note, shell.num)}>
                    <span>{year}</span>
                    <span>{dollars(members.reduce((sum, each) => sum + each.cost, 0))}</span>
                  </div>
                  <ul {...stylex.props(shell.list)}>
                    {members.map(each => (
                      <li key={each.id}>
                        <button
                          type="button"
                          aria-label={\`\${each.name} at \${plain(each.miles)} miles, show on the road\`}
                          onClick={event => {
                            setMiles(each.miles);
                            event.currentTarget.closest('main')?.scrollTo({top: 0, behavior: 'smooth'});
                          }}
                          {...stylex.props(shell.tap, s.receipt)}>
                          <span {...stylex.props(shell.note, shell.num)}>{plain(each.miles)}</span>
                          <span {...stylex.props(shell.grow)}>
                            <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                            <span {...stylex.props(shell.note)}>{each.date}</span>
                          </span>
                          <span {...stylex.props(shell.strong, shell.num)}>{dollars(each.cost)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        </main>

        <footer {...stylex.props(shell.dock, shell.row)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {!isToday && (
            <Button label="Today" variant="secondary" xstyle={[shell.cta, s.today]} onClick={() => setMiles(TODAY)} />
          )}
          <Button
            label="Log a service"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setPicked(list.filter(each => each.at <= TODAY).map(each => each.id));
              setIsLogging(true);
            }}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogging}
        onOpenChange={setIsLogging}
        label="Log a service"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              What got done?
            </Heading>
            <p {...stylex.props(shell.note, shell.num)}>Logged at {plain(TODAY)} miles, today.</p>
          </div>
          <div {...stylex.props(s.jobs)}>
            {JOBS.map(job => {
              const isOn = picked.includes(job.id);
              return (
                <button
                  key={job.id}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => setPicked(isOn ? picked.filter(id => id !== job.id) : [...picked, job.id])}
                  {...stylex.props(shell.tap, s.job, isOn && s.jobOn)}>
                  <span>
                    <span {...stylex.props(shell.strong, shell.clip)}>{job.name}</span>
                    <span {...stylex.props(shell.note, shell.num)}>{dollars(job.cost)}</span>
                  </span>
                  <span style={{color: 'var(--color-accent)'}}>
                    {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                  </span>
                </button>
              );
            })}
          </div>
          <Button
            label={picked.length === 0 ? 'Pick what was done' : \`Save, \${dollars(cost)}\`}
            variant="primary"
            width="100%"
            isDisabled={picked.length === 0}
            xstyle={shell.cta}
            onClick={save}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};