var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ramp Turnaround Console — what is holding each aircraft on the ground, and
 * what would get it out on time.
 *
 * Frame: LayoutHeader (mark, airport, late filter, clock) | LayoutContent: the
 * stand board on one shared time axis | LayoutPanel end 360: the selected
 * departure, ways to win time back, and the vehicles working it.
 *
 * A stand shows only the chain of jobs that sets its departure. The selected
 * stand opens to every job, with the spare time each one has. Jobs depend on
 * each other, so any change works through to the departure time.
 *
 * Interaction: drag the end of an unfinished job, or focus it and use the arrow
 * keys (1 minute) and Page Up or Down (5 minutes). Every way to win time shows
 * what it saves right now, which can be nothing.
 *
 * Responsive contract:
 * - >=1180px: board left, departure docked right.
 * - <1180px: one column, the departure goes under the board.
 * - <=640px: stand names move above their bars, the hour ruler thins out.
 *
 * Container policy: the board is one panel with rows. The side is sections.
 *
 * Fixture policy: fixed stands at a fixed 14:02. Every end time is derived.
 */

import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';

// ============= FIXTURES =============

type Kind = 'deboard' | 'unload' | 'clean' | 'cater' | 'fuel' | 'load' | 'board' | 'doors';

const KINDS: Kind[] = ['deboard', 'clean', 'cater', 'fuel', 'board', 'unload', 'load', 'doors'];

const JOB: Record<Kind, {name: string; short: string; after: Kind[]; holds: string}> = {
  deboard: {name: 'Passengers off', short: 'Off', after: [], holds: ''},
  clean: {
    name: 'Cleaning',
    short: 'Clean',
    after: ['deboard'],
    holds: 'Nobody can board until the cabin is clean.',
  },
  cater: {
    name: 'Catering',
    short: 'Cater',
    after: ['deboard'],
    holds: 'Nobody can board until the food is on.',
  },
  fuel: {
    name: 'Fueling',
    short: 'Fuel',
    after: ['deboard'],
    holds: 'Nobody can board until fueling is done.',
  },
  board: {
    name: 'Boarding',
    short: 'Board',
    after: ['clean', 'cater', 'fuel'],
    holds: 'Everything else will be ready before boarding ends.',
  },
  unload: {name: 'Unloading bags', short: 'Unload', after: [], holds: ''},
  load: {
    name: 'Loading bags',
    short: 'Load',
    after: ['unload'],
    holds: 'The hold stays open until the last bag is in.',
  },
  doors: {name: 'Doors closed', short: '', after: ['board', 'load'], holds: ''},
};

const at = (hours: number, minutes: number) => hours * 60 + minutes;
const NOW = at(14, 2);
const FROM = at(13, 20);
const TO = at(15, 20);

/** Earliest start and length of every job. */
type Times = Record<Kind, [number, number]>;

interface Flight {
  stand: string;
  code: string;
  to: string;
  aircraft: string;
  due: number;
  times: Times;
  /** What already went wrong, if anything. */
  cause?: {kind: Kind; text: string};
  vehicles: {fuel: string; cater: string; load: string; tug: string};
}

const FLIGHTS: Flight[] = [
  {
    stand: 'B1',
    code: 'NX 44',
    to: 'Oslo',
    aircraft: 'A320, 148 people',
    due: at(14, 20),
    times: {
      deboard: [at(13, 22), 10],
      unload: [at(13, 24), 14],
      clean: [at(13, 32), 12],
      cater: [at(13, 34), 14],
      fuel: [at(13, 34), 18],
      load: [at(13, 38), 22],
      board: [at(13, 54), 20],
      doors: [0, 3],
    },
    vehicles: {fuel: 'Fuel truck 1', cater: 'Catering lift 4', load: 'Belt loader 2', tug: 'Tug 1'},
  },
  {
    stand: 'B2',
    code: 'NX 871',
    to: 'Cairo',
    aircraft: 'A330, 262 people',
    due: at(15, 10),
    times: {
      deboard: [at(13, 45), 20],
      unload: [at(13, 47), 30],
      clean: [at(14, 5), 26],
      cater: [at(14, 8), 30],
      fuel: [at(14, 10), 35],
      load: [at(14, 17), 34],
      board: [0, 20],
      doors: [0, 4],
    },
    vehicles: {fuel: 'Fuel truck 2', cater: 'Catering lift 1', load: 'Belt loader 3', tug: 'Tug 2'},
  },
  {
    stand: 'B3',
    code: 'NX 302',
    to: 'Rome',
    aircraft: 'A319, 121 people',
    due: at(15, 15),
    times: {
      deboard: [at(14, 28), 10],
      unload: [at(14, 30), 12],
      clean: [at(14, 38), 10],
      cater: [at(14, 40), 10],
      fuel: [at(14, 40), 14],
      load: [at(14, 42), 16],
      board: [0, 14],
      doors: [0, 3],
    },
    vehicles: {fuel: 'Fuel truck 1', cater: 'Catering lift 4', load: 'Belt loader 2', tug: 'Tug 1'},
  },
  {
    stand: 'B4',
    code: 'NX 218',
    to: 'Lisbon',
    aircraft: 'A320, 162 people',
    due: at(14, 35),
    times: {
      deboard: [at(13, 40), 14],
      unload: [at(13, 42), 18],
      clean: [at(13, 54), 14],
      cater: [at(13, 58), 16],
      fuel: [at(14, 0), 24],
      load: [at(14, 0), 20],
      board: [0, 16],
      doors: [0, 3],
    },
    cause: {kind: 'fuel', text: 'The fuel truck came 6 minutes late.'},
    vehicles: {fuel: 'Fuel truck 3', cater: 'Catering lift 2', load: 'Belt loader 6', tug: 'Tug 5'},
  },
  {
    stand: 'B5',
    code: 'KT 130',
    to: 'Dublin',
    aircraft: '737, 171 people',
    due: at(14, 40),
    times: {
      deboard: [at(13, 59), 9],
      unload: [at(14, 0), 14],
      clean: [at(14, 8), 12],
      cater: [at(14, 10), 8],
      fuel: [at(14, 8), 14],
      load: [at(14, 14), 28],
      board: [0, 15],
      doors: [0, 3],
    },
    cause: {kind: 'load', text: 'It landed 12 minutes late with 40 bags to connect.'},
    vehicles: {fuel: 'Fuel truck 4', cater: 'Catering lift 3', load: 'Belt loader 5', tug: 'Tug 4'},
  },
];

interface Fix {
  id: string;
  name: string;
  needs: string;
  kind: Kind;
  /** Share of the job's time that is left, or the job it no longer waits for. */
  factor?: number;
  drops?: Kind;
}

const FIXES: Fix[] = [
  {id: 'overlap', name: 'Board while fueling', needs: 'A fire crew has to stand by', kind: 'board', drops: 'fuel'},
  {id: 'doors', name: 'Board through both doors', needs: 'Needs stairs at the back', kind: 'board', factor: 0.62},
  {id: 'loader', name: 'Send a second belt loader', needs: 'Loader 7 is free', kind: 'load', factor: 0.65},
  {id: 'team', name: 'Send a second cleaning team', needs: 'Team C is free', kind: 'clean', factor: 0.6},
];

// ============= SOLVER =============

interface Job {
  kind: Kind;
  start: number;
  end: number;
  /** Minutes it could run over without moving the departure. */
  spare: number;
  isOnChain: boolean;
}

interface Edits {
  /** Lengths set by dragging. */
  lengths: Partial<Record<Kind, number>>;
  fixes: string[];
}

const NO_EDITS: Edits = {lengths: {}, fixes: []};
/** Every job comes after the ones it waits for. */
const ORDER: Kind[] = ['deboard', 'unload', 'clean', 'cater', 'fuel', 'load', 'board', 'doors'];

interface Solved {
  jobs: Record<Kind, Job>;
  leaves: number;
  late: number;
  chain: Kind[];
}

function solve(flight: Flight, edits: Edits): Solved {
  const active = FIXES.filter(fix => edits.fixes.includes(fix.id));
  const waitsFor = (kind: Kind) =>
    JOB[kind].after.filter(other => !active.some(fix => fix.kind === kind && fix.drops === other));
  const jobs = {} as Record<Kind, Job>;
  for (const kind of ORDER) {
    const [earliest, planned] = flight.times[kind];
    const start = Math.max(earliest, ...waitsFor(kind).map(other => jobs[other].end));
    let length = edits.lengths[kind] ?? planned;
    for (const fix of active) {
      if (fix.kind === kind && fix.factor != null) length = Math.round(length * fix.factor);
    }
    // A job that has started cannot already be over because help arrived.
    const end = start < NOW && start + planned > NOW ? Math.max(NOW + 1, start + length) : start + length;
    jobs[kind] = {kind, start, end, spare: 0, isOnChain: false};
  }
  const leaves = jobs.doors.end;
  const latest = {} as Record<Kind, number>;
  for (const kind of [...ORDER].reverse()) {
    const followers = ORDER.filter(other => waitsFor(other).includes(kind));
    latest[kind] = Math.min(
      leaves,
      ...followers.map(other => latest[other] - (jobs[other].end - jobs[other].start)),
    );
    jobs[kind].spare = latest[kind] - jobs[kind].end;
  }
  const chain: Kind[] = [];
  let step: Kind | undefined = 'doors';
  while (step != null) {
    const kind: Kind = step;
    chain.unshift(kind);
    jobs[kind].isOnChain = true;
    step = waitsFor(kind).find(other => jobs[other].end === jobs[kind].start);
  }
  return {jobs, leaves, late: leaves - flight.due, chain};
}

interface Row {
  flight: Flight;
  solved: Solved;
}

function solveBoard(edits: Record<string, Edits>): Row[] {
  return FLIGHTS.map(flight => ({flight, solved: solve(flight, edits[flight.stand] ?? NO_EDITS)}));
}

function countLate(rows: Row[]): number {
  return rows.filter(row => row.solved.late > 0).length;
}

function rowFor(rows: Row[], stand: string): Row {
  return rows.find(row => row.flight.stand === stand) ?? rows[0];
}

/** The job to look at first: the one everything after it waits for. */
function holderOf(solved: Solved): Kind {
  const {chain} = solved;
  const before = chain[chain.indexOf('board') - 1];
  if (!chain.includes('board')) return 'load';
  return before == null || before === 'deboard' ? 'board' : before;
}

function clock(minutes: number): string {
  return \`\${Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, '0')}\`;
}

const place = (minutes: number) => ((Math.min(TO, Math.max(FROM, minutes)) - FROM) / (TO - FROM)) * 100;

function lateText(late: number): string {
  if (late > 0) return \`\${late} min late\`;
  return late === 0 ? 'On time' : \`\${-late} min to spare\`;
}

// ============= STYLES =============

const PALETTE = {
  '--rt-brand': 'light-dark(#2450D8, #8AA6FF)',
  '--rt-on-brand': 'light-dark(#FFFFFF, #0B1433)',
  '--rt-chain': 'light-dark(#3F66E3, #4C6FDC)',
  '--rt-chain-soft': 'light-dark(#DCE5FF, #232E54)',
  '--rt-chain-line': 'light-dark(#7F9BF2, #6E8AE6)',
  '--rt-chain-ink': 'light-dark(#1A3BA8, #C9D5FF)',
  '--rt-job': 'light-dark(#8194A3, #7A848E)',
  '--rt-job-soft': 'light-dark(#E6ECF1, #303439)',
  '--rt-job-line': 'light-dark(#A9B7C3, #5B636B)',
  '--rt-late': 'light-dark(#B0162F, #FF95A2)',
  '--rt-late-soft': 'light-dark(#FFE3E6, #48191F)',
  '--rt-late-line': 'light-dark(#D8344D, #E85A6D)',
  '--rt-ok': 'light-dark(#0D6B2F, #7BDB9B)',
  // The muted token all but disappears on the dark page background.
  '--rt-soft': 'light-dark(#E2EAF1, #2A2C31)',
  '--rt-now': 'light-dark(#15110C, #F1F3F5)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  late: {color: 'var(--rt-late)'},
  ok: {color: 'var(--rt-ok)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)'},
  title: {fontSize: 16, lineHeight: '24px'},
  headerWide: {display: {default: 'inline', [COMPACT]: 'none'}},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  pad: {padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}, scrollMarginBlock: 16},

  // ---- board ----
  board: {
    '--names': {default: '196px', [COMPACT]: '104px'},
    '--gutter': {default: '20px', [COMPACT]: '16px'},
    position: 'relative',
    overflow: 'hidden',
  },
  // Everything on the time axis lives in this box, at the same x everywhere.
  axis: {
    position: 'relative',
    marginInlineStart: 'calc(var(--names) + var(--gutter))',
    marginInlineEnd: 'var(--gutter)',
  },
  ruler: {height: 44},
  tick: {
    position: 'absolute',
    bottom: 8,
    transform: 'translateX(-50%)',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  grid: {
    position: 'absolute',
    insetBlock: '44px 0',
    insetInlineStart: 'calc(var(--names) + var(--gutter))',
    insetInlineEnd: 'var(--gutter)',
    pointerEvents: 'none',
  },
  gridLine: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border)'},
  nowLine: {
    position: 'absolute',
    insetBlock: '-8px 0',
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--rt-now)',
    opacity: 0.8,
  },
  nowTag: {
    position: 'absolute',
    bottom: 5,
    transform: 'translateX(-50%)',
    paddingInline: 8,
    borderRadius: 11,
    backgroundColor: 'var(--rt-now)',
    color: 'var(--color-background-card)',
    fontSize: 12,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  stands: {position: 'relative', margin: 0, padding: 0, listStyle: 'none'},
  stand: {
    position: 'relative',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  standRow: {
    display: 'grid',
    gridTemplateColumns: {default: 'calc(var(--names) + var(--gutter)) minmax(0, 1fr)', [COMPACT]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    width: '100%',
    minHeight: 64,
    padding: 0,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -3,
  },
  standName: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
    paddingInlineStart: 'var(--gutter)',
    paddingInlineEnd: {default: 12, [COMPACT]: 'var(--gutter)'},
    paddingBlockStart: {default: 0, [COMPACT]: 10},
  },
  standCode: {
    flexShrink: 0,
    width: 34,
    borderRadius: 8,
    backgroundColor: 'var(--rt-job-soft)',
    fontSize: 13,
    lineHeight: '28px',
    fontWeight: 600,
    textAlign: 'center',
  },
  standCodeOn: {backgroundColor: 'var(--rt-brand)', color: 'var(--rt-on-brand)'},
  standText: {
    display: 'flex',
    flexDirection: {default: 'column', [COMPACT]: 'row'},
    flex: 1,
    justifyContent: 'space-between',
    gap: {default: 0, [COMPACT]: 8},
    minWidth: 0,
  },
  strip: {
    position: 'relative',
    height: 28,
    marginInlineStart: {default: 0, [COMPACT]: 'calc(var(--names) + var(--gutter))'},
    marginInlineEnd: 'var(--gutter)',
    marginBlock: {default: 0, [COMPACT]: '6px 12px'},
  },
  bar: {
    position: 'absolute',
    top: 0,
    display: 'block',
    height: '100%',
    borderRadius: 6,
    overflow: 'hidden',
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  },
  // While a job end is being dragged, bars follow the pointer directly.
  still: {transitionDuration: '0ms'},
  chainBar: {backgroundColor: 'var(--rt-chain-soft)', boxShadow: 'inset 0 0 0 1px var(--rt-chain-line)', color: 'var(--rt-chain-ink)'},
  jobBar: {backgroundColor: 'var(--rt-job-soft)', boxShadow: 'inset 0 0 0 1px var(--rt-job-line)'},
  // The share of the job already behind the now line.
  spent: {position: 'absolute', insetBlock: 0, insetInlineStart: 0},
  spentChain: {backgroundColor: 'var(--rt-chain)'},
  spentJob: {backgroundColor: 'var(--rt-job)'},
  barName: {
    position: 'relative',
    display: 'block',
    paddingInline: 8,
    fontSize: 13,
    lineHeight: '28px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  barNameDone: {color: '#FFFFFF'},
  over: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    borderInlineStartWidth: 2,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--rt-late-line)',
    backgroundImage:
      'repeating-linear-gradient(135deg, var(--rt-late-line) 0 1.5px, transparent 1.5px 6px)',
    opacity: 0.75,
  },
  due: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: 'var(--rt-ok)',
  },
  dueLate: {backgroundColor: 'var(--rt-late-line)'},
  flag: {
    position: 'absolute',
    top: 4,
    paddingInlineStart: 8,
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- open stand ----
  lanes: {paddingBlockEnd: 'var(--spacing-3)'},
  lane: {
    display: 'grid',
    gridTemplateColumns: 'calc(var(--names) + var(--gutter)) minmax(0, 1fr)',
    alignItems: 'center',
    height: 32,
  },
  laneName: {
    paddingInlineStart: {default: 'calc(var(--gutter) + 46px)', [COMPACT]: 'var(--gutter)'},
    paddingInlineEnd: 8,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  laneNameOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  laneAxis: {position: 'relative', height: 18, marginInlineEnd: 'var(--gutter)'},
  link: {
    position: 'absolute',
    width: 2,
    marginInlineStart: -1,
    backgroundColor: 'var(--rt-chain)',
    zIndex: 1,
    pointerEvents: 'none',
  },
  spare: {
    position: 'absolute',
    top: 8,
    height: 2,
    backgroundImage: 'repeating-linear-gradient(90deg, var(--rt-job-line) 0 2px, transparent 2px 6px)',
  },
  spareText: {
    position: 'absolute',
    top: -1,
    paddingInlineStart: 6,
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  grip: {
    position: 'absolute',
    top: -7,
    width: 24,
    height: 32,
    marginInlineStart: -12,
    cursor: 'ew-resize',
    touchAction: 'none',
    outline: 'none',
    zIndex: 2,
  },
  gripDot: {
    position: 'absolute',
    insetInlineStart: 8,
    top: 8,
    width: 8,
    height: 16,
    borderRadius: 4,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: '0 0 0 1.5px var(--rt-job)',
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: 3,
  },
  gripChain: {boxShadow: '0 0 0 2px var(--rt-chain)'},
  empty: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: 'var(--gutter)'},

  // ---- departure ----
  side: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  flightName: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600},
  bigRow: {display: 'flex', alignItems: 'baseline', gap: 12},
  big: {
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigLabel: {fontSize: 15, lineHeight: '24px', fontWeight: 600},
  callout: {
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--rt-soft)',
    fontSize: 14,
    lineHeight: '20px',
  },
  calloutLate: {backgroundColor: 'var(--rt-late-soft)'},
  calloutTitle: {margin: 0, marginBlockEnd: 2, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  fix: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56},
  fixText: {flex: 1, minWidth: 0, fontSize: 14, lineHeight: '20px'},
  vehicle: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, fontSize: 14, lineHeight: '20px'},
  vehicleGlyph: {width: 40, height: 24, flexShrink: 0, color: 'var(--rt-job)'},
  vehicleBusy: {color: 'var(--rt-brand)'},
});

// ============= GLYPHS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--rt-brand)" />
      <circle cx="14" cy="13" r="5.6" fill="none" stroke="var(--rt-on-brand)" strokeWidth="2.2" />
      <path d="M4.8 21.8l4.6-5v5zM23.2 21.8l-4.6-5v5z" fill="var(--rt-on-brand)" />
    </svg>
  );
}

type VehicleKind = 'fuel' | 'cater' | 'load' | 'tug';

/** Side views, all driving right and sitting on the same ground line. */
function VehicleGlyph({kind, isBusy}: {kind: VehicleKind; isBusy: boolean}) {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true" {...stylex.props(s.vehicleGlyph, isBusy && s.vehicleBusy)}>
      <g fill="currentColor">
        {kind === 'fuel' && (
          <>
            <rect x="2" y="7" width="23" height="10" rx="5" />
            <path d="M27 9h5l4 4v4h-9z" />
          </>
        )}
        {kind === 'cater' && (
          <>
            <rect x="3" y="2" width="21" height="9" rx="1.5" />
            <path d="M5 16l15-4M5 12l15 4" stroke="currentColor" strokeWidth="1.8" />
            <path d="M26 9h6l4 4v4H3v-1h23z" />
          </>
        )}
        {kind === 'load' && (
          <>
            <path d="M3 13.5L32 4l1.2 3.2L4.2 16.8z" />
            <rect x="6" y="14" width="22" height="3.4" rx="1" />
          </>
        )}
        {kind === 'tug' && (
          <>
            <path d="M5 11h11l2-5h9v5h7v6H5z" />
            <rect x="1.5" y="13" width="4" height="2" rx="1" />
          </>
        )}
        <circle cx="10" cy="19" r="3.2" />
        <circle cx="29" cy="19" r="3.2" />
      </g>
    </svg>
  );
}

// ============= BOARD =============

function spentShare(job: Job): number {
  return Math.min(100, Math.max(0, ((NOW - job.start) / (job.end - job.start)) * 100));
}

/** The closed view of a stand: only the jobs that set its departure. */
function ChainStrip({flight, solved, isCompact, isStill}: {flight: Flight; solved: Solved; isCompact: boolean; isStill: boolean}) {
  const minutesForName = isCompact ? 30 : 9;
  const {late, leaves} = solved;
  return (
    <span {...stylex.props(s.strip)}>
      {solved.chain.map(kind => {
        const job = solved.jobs[kind];
        const spent = spentShare(job);
        // A name needs room before the overrun hatching starts.
        const clearUntil = late > 0 ? Math.min(job.end, flight.due) : job.end;
        const hasName = clearUntil - Math.max(job.start, spent > 60 ? 0 : NOW) >= minutesForName - 2;
        return (
          <span
            key={kind}
            style={{
              insetInlineStart: \`\${place(job.start)}%\`,
              width: \`calc(\${place(job.end) - place(job.start)}% - 1px)\`,
            }}
            {...stylex.props(s.bar, s.chainBar, isStill && s.still)}>
            <span style={{width: \`\${spent}%\`}} {...stylex.props(s.spent, s.spentChain)} />
            {hasName && (
              // Kept clear of the spent part, or white on top of it when that is most of the bar.
              <span
                style={{marginInlineStart: spent > 60 ? 0 : \`\${spent}%\`}}
                {...stylex.props(s.barName, spent > 60 && s.barNameDone)}>
                {JOB[kind].short}
              </span>
            )}
          </span>
        );
      })}
      {late > 0 && (
        <span
          style={{insetInlineStart: \`\${place(flight.due)}%\`, width: \`\${place(leaves) - place(flight.due)}%\`}}
          {...stylex.props(s.over)}
        />
      )}
      <span
        style={{insetInlineStart: \`\${place(flight.due)}%\`}}
        {...stylex.props(s.due, late > 0 && s.dueLate)}
      />
      {late > 0 && place(leaves) < 88 && (
        <span style={{insetInlineStart: \`\${place(leaves)}%\`}} {...stylex.props(s.flag, s.late)}>
          +{late}
        </span>
      )}
    </span>
  );
}

const LANE = 32;

function JobLanes({
  solved,
  isCompact,
  isStill,
  onLength,
  onDragging,
}: {
  solved: Solved;
  isCompact: boolean;
  isStill: boolean;
  onLength: (kind: Kind, length: number) => void;
  onDragging: (isDragging: boolean) => void;
}) {
  const axisRef = useRef<HTMLDivElement>(null);

  const setEnd = (job: Job, end: number) => {
    const earliest = Math.max(job.start + 3, NOW + 1);
    const next = Math.round(Math.min(job.start + 60, Math.max(earliest, end)));
    onLength(job.kind, next - job.start);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>, job: Job) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = axisRef.current?.getBoundingClientRect();
    if (box != null) setEnd(job, FROM + ((event.clientX - box.left) / box.width) * (TO - FROM));
  };
  const onKeyDown = (event: ReactKeyboardEvent, job: Job) => {
    const steps: Record<string, number> = {ArrowLeft: -1, ArrowRight: 1, PageDown: -5, PageUp: 5};
    const step = steps[event.key];
    if (step == null) return;
    event.preventDefault();
    setEnd(job, job.end + step);
  };

  return (
    <div {...stylex.props(s.lanes)} style={{position: 'relative'}}>
      <div ref={axisRef} aria-hidden="true" {...stylex.props(s.axis)}>
        {solved.chain.slice(1).map((kind, i) => {
          const from = KINDS.indexOf(solved.chain[i]);
          const to = KINDS.indexOf(kind);
          return (
            <span
              key={kind}
              style={{
                insetInlineStart: \`\${place(solved.jobs[kind].start)}%\`,
                top: Math.min(from, to) * LANE + LANE / 2,
                height: Math.abs(to - from) * LANE,
              }}
              {...stylex.props(s.link)}
            />
          );
        })}
      </div>
      {KINDS.map(kind => {
        const job = solved.jobs[kind];
        const isDone = job.end <= NOW;
        const spent = spentShare(job);
        const latest = job.end + job.spare;
        const hasSpare = !isDone && job.spare > 0;
        return (
          <div key={kind} {...stylex.props(s.lane)}>
            <span {...stylex.props(s.laneName, s.clip, job.isOnChain && s.laneNameOn)}>{JOB[kind].name}</span>
            <div {...stylex.props(s.laneAxis)}>
              <span
                style={{insetInlineStart: \`\${place(job.start)}%\`, width: \`\${place(job.end) - place(job.start)}%\`}}
                {...stylex.props(s.bar, job.isOnChain ? s.chainBar : s.jobBar, isStill && s.still)}>
                <span
                  style={{width: \`\${spent}%\`}}
                  {...stylex.props(s.spent, job.isOnChain ? s.spentChain : s.spentJob)}
                />
              </span>
              {hasSpare && (
                <>
                  <span
                    style={{insetInlineStart: \`\${place(job.end)}%\`, width: \`\${place(latest) - place(job.end)}%\`}}
                    {...stylex.props(s.spare)}
                  />
                  {!isCompact && (
                    <span style={{insetInlineStart: \`\${place(latest)}%\`}} {...stylex.props(s.spareText)}>
                      {job.spare} min spare
                    </span>
                  )}
                </>
              )}
              {!isDone && kind !== 'doors' && (
                <span
                  role="slider"
                  tabIndex={0}
                  aria-label={\`\${JOB[kind].name} ends\`}
                  aria-valuemin={Math.max(job.start + 3, NOW + 1)}
                  aria-valuemax={job.start + 60}
                  aria-valuenow={job.end}
                  aria-valuetext={\`\${clock(job.end)}, \${job.end - job.start} minutes\`}
                  onKeyDown={event => onKeyDown(event, job)}
                  onPointerDown={event => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    onDragging(true);
                  }}
                  onPointerMove={event => onPointerMove(event, job)}
                  onLostPointerCapture={() => onDragging(false)}
                  style={{insetInlineStart: \`\${place(job.end)}%\`}}
                  {...stylex.props(s.grip)}>
                  <span {...stylex.props(s.gripDot, job.isOnChain && s.gripChain)} />
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

function vehicleStatus(job: Job): string {
  if (job.end <= NOW) return \`Finished at \${clock(job.end)}\`;
  if (job.start <= NOW) return \`Working until \${clock(job.end)}\`;
  return \`Starts at \${clock(job.start)}\`;
}

export default function RampTurnaroundConsole() {
  const isDocked = useMediaQuery('(min-width: 1180px)');
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [edits, setEdits] = useState<Record<string, Edits>>({});
  const [selectedStand, setSelectedStand] = useState('B4');
  const [filter, setFilter] = useState('all');
  const [tugs, setTugs] = useState<string[]>(['B1']);
  const [isDragging, setIsDragging] = useState(false);

  const editsOf = (stand: string) => edits[stand] ?? NO_EDITS;
  const update = (stand: string, patch: Partial<Edits>) =>
    setEdits(all => ({...all, [stand]: {...(all[stand] ?? NO_EDITS), ...patch}}));

  const board = solveBoard(edits);
  const lateCount = countLate(board);
  const shown = board.filter(row => filter === 'all' || row.solved.late > 0);

  const {flight, solved} = rowFor(board, selectedStand);
  const currentEdits = editsOf(flight.stand);
  const holder = holderOf(solved);
  const isLate = solved.late > 0;
  const hasEdits = currentEdits.fixes.length > 0 || Object.keys(currentEdits.lengths).length > 0;

  /** The open stand has to be one the filter still shows. */
  const changeFilter = (next: string) => {
    setFilter(next);
    const firstLate = board.find(row => row.solved.late > 0);
    if (next === 'late' && !isLate && firstLate != null) setSelectedStand(firstLate.flight.stand);
  };

  /** What a fix is worth with everything else left as it is. */
  const savingOf = (fix: Fix): number => {
    const others = currentEdits.fixes.filter(id => id !== fix.id);
    const without = solve(flight, {...currentEdits, fixes: others}).leaves;
    return without - solve(flight, {...currentEdits, fixes: [...others, fix.id]}).leaves;
  };

  const hours = [at(13, 30), at(14, 0), at(14, 30), at(15, 0)];
  const quarters = [at(13, 45), at(14, 15), at(14, 45), at(15, 15)];
  const ticks = isCompact ? hours : [...hours, ...quarters].sort((a, b) => a - b);
  const isTugCalled = tugs.includes(flight.stand);
  const tugAt = solved.leaves - 5;

  const side = (
    <div {...stylex.props(s.side)}>
      <div>
        <h2 {...stylex.props(s.flightName)}>
          {flight.code} to {flight.to}
        </h2>
        <p {...stylex.props(s.note)}>
          Stand {flight.stand}, {flight.aircraft}
        </p>
      </div>

      <div aria-live="polite">
        <div {...stylex.props(s.bigRow)}>
          <span {...stylex.props(s.big)}>{clock(solved.leaves)}</span>
          <span {...stylex.props(s.bigLabel, isLate ? s.late : s.ok)}>{lateText(solved.late)}</span>
        </div>
        <p {...stylex.props(s.note)}>Due out at {clock(flight.due)}</p>
      </div>

      <div {...stylex.props(s.callout, isLate && s.calloutLate)}>
        <h3 {...stylex.props(s.calloutTitle, isLate && s.late)}>
          {JOB[holder].name} {isLate ? 'is holding it up' : 'sets the pace'}
        </h3>
        {flight.cause?.kind === holder && isLate ? \`\${flight.cause.text} \` : ''}
        {JOB[holder].holds}
      </div>

      <section>
        <h3 {...stylex.props(s.sectionTitle)}>Win time back</h3>
        {FIXES.map(fix => {
          const isOn = currentEdits.fixes.includes(fix.id);
          const isTooLate = solved.jobs[fix.kind].end <= NOW;
          const saving = isTooLate ? 0 : savingOf(fix);
          return (
            <div key={fix.id} {...stylex.props(s.fix)}>
              <span {...stylex.props(s.fixText)}>
                {fix.name}
                <br />
                <span {...stylex.props(s.note)}>
                  {isTooLate ? (
                    'Already finished'
                  ) : saving > 0 ? (
                    <>
                      <span {...stylex.props(s.ok)} style={{fontWeight: 600}}>
                        {isOn ? 'Saved' : 'Saves'} {saving} min
                      </span>
                      {isCompact ? '' : \`. \${fix.needs}\`}
                    </>
                  ) : (
                    'Would not change the departure'
                  )}
                </span>
              </span>
              <Switch
                label={fix.name}
                isLabelHidden
                value={isOn}
                isDisabled={isTooLate}
                onChange={value =>
                  update(flight.stand, {
                    fixes: value
                      ? [...currentEdits.fixes, fix.id]
                      : currentEdits.fixes.filter(id => id !== fix.id),
                  })
                }
              />
            </div>
          );
        })}
        {hasEdits && (
          <Button
            size="sm"
            variant="ghost"
            label="Undo all changes"
            style={{marginInlineStart: -12, fontSize: 13}}
            onClick={() => update(flight.stand, NO_EDITS)}
          />
        )}
      </section>

      <section>
        <h3 {...stylex.props(s.sectionTitle)}>On this stand</h3>
        {(['fuel', 'cater', 'load'] as const).map(kind => {
          const job = kind === 'load' && solved.jobs.unload.end > NOW ? solved.jobs.unload : solved.jobs[kind];
          const isBusy = job.start <= NOW && job.end > NOW;
          return (
            <div key={kind} {...stylex.props(s.vehicle)}>
              <VehicleGlyph kind={kind} isBusy={isBusy} />
              <span style={{flex: 1}}>{flight.vehicles[kind]}</span>
              <span {...stylex.props(s.note, s.num)}>{vehicleStatus(job)}</span>
            </div>
          );
        })}
        <div {...stylex.props(s.vehicle)}>
          <VehicleGlyph kind="tug" isBusy={false} />
          <span style={{flex: 1}}>{flight.vehicles.tug}</span>
          {isTugCalled ? (
            <span {...stylex.props(s.note, s.num)}>Arrives at {clock(tugAt)}</span>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              label={\`Call for \${clock(tugAt)}\`}
              onClick={() => setTugs([...tugs, flight.stand])}
            />
          )}
        </div>
      </section>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  Pier B
                </Heading>
                <span {...stylex.props(s.note, s.headerWide, lateCount > 0 && s.late)}>
                  {lateCount === 0 ? 'Everything leaves on time' : \`\${lateCount} of \${FLIGHTS.length} leave late\`}
                </span>
              </div>
              <SegmentedControl label="Stands shown" size="sm" value={filter} onChange={changeFilter}>
                <SegmentedControlItem value="all" label="All stands" />
                <SegmentedControlItem value="late" label={isCompact ? \`\${lateCount} late\` : 'Late'} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Stands" {...stylex.props(s.panel, s.board)}>
                <div aria-hidden="true" {...stylex.props(s.axis, s.ruler)}>
                  {ticks
                    .filter(tick => Math.abs(tick - NOW) > (isCompact ? 16 : 7))
                    .map(tick => (
                      <span key={tick} style={{insetInlineStart: \`\${place(tick)}%\`}} {...stylex.props(s.tick)}>
                        {clock(tick)}
                      </span>
                    ))}
                  <span style={{insetInlineStart: \`\${place(NOW)}%\`}} {...stylex.props(s.nowTag)}>
                    {clock(NOW)}
                  </span>
                </div>
                <div aria-hidden="true" {...stylex.props(s.grid)}>
                  {ticks.map(tick => (
                    <span key={tick} style={{insetInlineStart: \`\${place(tick)}%\`}} {...stylex.props(s.gridLine)} />
                  ))}
                </div>
                <ul {...stylex.props(s.stands)}>
                  {shown.map(row => {
                    const isOn = row.flight.stand === flight.stand;
                    const isRowLate = row.solved.late > 0;
                    return (
                      <li key={row.flight.stand} {...stylex.props(s.stand)}>
                        <button
                          type="button"
                          aria-expanded={isOn}
                          onClick={() => setSelectedStand(row.flight.stand)}
                          {...stylex.props(s.standRow)}>
                          <span {...stylex.props(s.standName)}>
                            <span {...stylex.props(s.standCode, isOn && s.standCodeOn)}>{row.flight.stand}</span>
                            <span {...stylex.props(s.standText)}>
                              <span style={{fontWeight: 600}} {...stylex.props(s.clip)}>
                                {row.flight.code} {row.flight.to}
                              </span>
                              <span {...stylex.props(s.note, s.num, isRowLate && s.late)}>
                                {clock(row.solved.leaves)}
                                {isRowLate ? \`, \${lateText(row.solved.late)}\` : ''}
                              </span>
                            </span>
                          </span>
                          <ChainStrip
                            flight={row.flight}
                            solved={row.solved}
                            isCompact={isCompact}
                            isStill={isDragging}
                          />
                        </button>
                        {isOn && (
                          <JobLanes
                            solved={row.solved}
                            isCompact={isCompact}
                            isStill={isDragging}
                            onDragging={setIsDragging}
                            onLength={(kind, length) =>
                              update(row.flight.stand, {
                                lengths: {...editsOf(row.flight.stand).lengths, [kind]: length},
                              })
                            }
                          />
                        )}
                      </li>
                    );
                  })}
                  {filter === 'all' && (
                    <li {...stylex.props(s.stand, s.empty)}>
                      <span {...stylex.props(s.standCode)}>B6</span>
                      <span {...stylex.props(s.note)}>Free until 16:10</span>
                    </li>
                  )}
                  {shown.length === 0 && (
                    <li {...stylex.props(s.stand, s.empty)}>
                      <span {...stylex.props(s.note)}>Nothing on this pier is late.</span>
                    </li>
                  )}
                </ul>
                <div aria-hidden="true" {...stylex.props(s.grid)}>
                  <span style={{insetInlineStart: \`\${place(NOW)}%\`}} {...stylex.props(s.nowLine)} />
                </div>
              </section>
              {!isDocked && <section {...stylex.props(s.panel, s.pad)}>{side}</section>}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={360} padding={5} hasDivider label="Selected departure">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};