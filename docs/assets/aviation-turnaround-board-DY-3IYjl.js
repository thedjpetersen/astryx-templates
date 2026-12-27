var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Aviation Turnaround Board — a ramp controller watches one concourse and stops
 * a late aircraft from making the next one late.
 *
 * Frame: LayoutHeader (mark, concourse, clock) | LayoutContent: headline,
 * knock-on alerts with a gate to move to, gate timeline from 4:20 to 7:50 PM |
 * LayoutPanel 360: the selected flight's phases, gate, and what it holds up.
 *
 * Phases run through a small dependency graph: cabin work on the upper lane,
 * ramp work on the lower. Finishing or extending a phase, or moving a flight,
 * recomputes every departure, every gate conflict, and the headline.
 *
 * Responsive contract:
 * - >=1200px: board beside the flight panel.
 * - <1200px: the flight opens in a Drawer.
 * - <=640px: the gate label sits above its lane, bars lose their words, and the
 *   flight opens in a BottomSheet. The whole evening still fits the width.
 *
 * Container policy: the board is one bordered surface of rows.
 *
 * Fixture policy: thirteen flights at eight gates, now fixed at 5:12 PM. No
 * clocks or randomness.
 */

import {useState, type ComponentType, type CSSProperties, type SVGProps} from 'react';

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
import {Selector} from '@astryxdesign/core/Selector';
import {BrushCleaningIcon, CheckIcon, FuelIcon, LuggageIcon, TriangleAlertIcon, UserRoundCheckIcon, UsersRoundIcon, XIcon} from 'lucide-react';

// ============= MODEL =============
// Minutes after 4:30 PM.

const NOW = 42;
const FROM = -10;
const TO = 200;
const GATE_GAP = 6;
const DOORS = 4;

type PhaseId = 'deplane' | 'clean' | 'board' | 'unload' | 'fuel' | 'load';

interface PhaseSpec {
  id: PhaseId;
  label: string;
  short: string;
  lane: 'cabin' | 'ramp';
  minutes: number;
  after?: PhaseId;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const PHASES: PhaseSpec[] = [
  {id: 'deplane', label: 'Passengers off', short: 'Off', lane: 'cabin', minutes: 10, icon: UsersRoundIcon},
  {id: 'clean', label: 'Cabin clean', short: 'Clean', lane: 'cabin', minutes: 14, after: 'deplane', icon: BrushCleaningIcon},
  {id: 'board', label: 'Boarding', short: 'Boarding', lane: 'cabin', minutes: 24, after: 'clean', icon: UserRoundCheckIcon},
  {id: 'unload', label: 'Bags off', short: 'Bags', lane: 'ramp', minutes: 12, icon: LuggageIcon},
  {id: 'fuel', label: 'Fuel', short: 'Fuel', lane: 'ramp', minutes: 16, after: 'unload', icon: FuelIcon},
  {id: 'load', label: 'Bags on', short: 'Bags on', lane: 'ramp', minutes: 16, after: 'fuel', icon: LuggageIcon},
];

type Airline = 'meridian' | 'coastal';

interface Flight {
  id: string;
  airline: Airline;
  city: string;
  gate: string;
  /** Landed or expected at the gate. */
  arrives: number;
  scheduled: number;
  /** Minutes over or under the usual length of a phase. */
  extra: Partial<Record<PhaseId, number>>;
}

const GATES = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'];

const INITIAL: Flight[] = [
  {id: 'NG 208', airline: 'meridian', city: 'Boston', gate: 'B1', arrives: 0, scheduled: 54, extra: {}},
  {id: 'CQ 3390', airline: 'coastal', city: 'Tampa', gate: 'B1', arrives: 80, scheduled: 136, extra: {}},
  {id: 'NG 214', airline: 'meridian', city: 'Chicago', gate: 'B2', arrives: 8, scheduled: 62, extra: {}},
  {id: 'CQ 3412', airline: 'coastal', city: 'Austin', gate: 'B3', arrives: 22, scheduled: 64, extra: {}},
  {id: 'CQ 3301', airline: 'coastal', city: 'Raleigh', gate: 'B3', arrives: 72, scheduled: 130, extra: {}},
  {id: 'NG 771', airline: 'meridian', city: 'Seattle', gate: 'B4', arrives: 26, scheduled: 82, extra: {clean: 18}},
  {id: 'NG 590', airline: 'meridian', city: 'Denver', gate: 'B4', arrives: 94, scheduled: 150, extra: {}},
  {id: 'CQ 3287', airline: 'coastal', city: 'Nashville', gate: 'B5', arrives: 60, scheduled: 118, extra: {}},
  {id: 'NG 602', airline: 'meridian', city: 'Phoenix', gate: 'B6', arrives: 12, scheduled: 72, extra: {fuel: 6}},
  {id: 'NG 118', airline: 'meridian', city: 'New York', gate: 'B6', arrives: 110, scheduled: 166, extra: {}},
  {id: 'CQ 3155', airline: 'coastal', city: 'Memphis', gate: 'B7', arrives: -6, scheduled: 50, extra: {}},
  {id: 'CQ 3160', airline: 'coastal', city: 'Dallas', gate: 'B7', arrives: 100, scheduled: 158, extra: {}},
  {id: 'NG 733', airline: 'meridian', city: 'Portland', gate: 'B8', arrives: 142, scheduled: 196, extra: {}},
];

type PhaseState = 'done' | 'now' | 'next';
interface Phase {
  spec: PhaseSpec;
  start: number;
  end: number;
  extra: number;
  state: PhaseState;
}
interface Turn {
  flight: Flight;
  /** On the gate, after waiting for it to clear. */
  onGate: number;
  leaves: number;
  late: number;
  waits: number;
  /** The flight still on the gate when this one arrives. */
  heldBy: string | null;
  /** When the gate empties before this flight, if another uses it first. */
  emptyFrom: number;
  phases: Phase[];
}

function turnOf(flight: Flight, previous: Turn | undefined): Turn {
  const clear = previous ? previous.leaves + GATE_GAP : -Infinity;
  const onGate = Math.max(flight.arrives, clear);
  const ends = new Map<PhaseId, number>();
  const phases = PHASES.map(spec => {
    const start = spec.after ? (ends.get(spec.after) ?? onGate) : onGate;
    const extra = flight.extra[spec.id] ?? 0;
    const end = start + spec.minutes + extra;
    ends.set(spec.id, end);
    const state: PhaseState = end <= NOW ? 'done' : start <= NOW ? 'now' : 'next';
    return {spec, start, end, extra, state};
  });
  const ready = Math.max(ends.get('board') ?? 0, ends.get('load') ?? 0) + DOORS;
  const leaves = Math.max(flight.scheduled, ready);
  const waits = onGate - flight.arrives;
  return {
    flight,
    onGate,
    leaves,
    late: leaves - flight.scheduled,
    waits,
    heldBy: waits > 0 && previous ? previous.flight.id : null,
    emptyFrom: Math.max(flight.arrives, previous?.leaves ?? -Infinity),
    phases,
  };
}
function plan(flights: Flight[]): Turn[] {
  return GATES.flatMap(gate => {
    const turns: Turn[] = [];
    for (const flight of flights.filter(item => item.gate === gate).sort((a, b) => a.arrives - b.arrives)) {
      turns.push(turnOf(flight, turns[turns.length - 1]));
    }
    return turns;
  });
}
/** First gate where the flight waits for no one and makes no one wait. */
function freeGate(flights: Flight[], flight: Flight): string | null {
  const now = plan(flights);
  const others = (turns: Turn[]) => turns.filter(turn => turn.flight.id !== flight.id).reduce((sum, turn) => sum + turn.waits, 0);
  for (const gate of GATES) {
    if (gate === flight.gate) continue;
    const next = plan(flights.map(item => (item.id === flight.id ? {...item, gate} : item)));
    const mine = next.find(turn => turn.flight.id === flight.id);
    if (mine && mine.waits === 0 && others(next) <= others(now)) return gate;
  }
  return null;
}

function time(minutes: number): string {
  const total = 16 * 60 + 30 + Math.round(minutes);
  return \`\${((Math.floor(total / 60) + 11) % 12) + 1}:\${String(total % 60).padStart(2, '0')}\`;
}
function at(minutes: number): number {
  return ((Math.min(TO, Math.max(FROM, minutes)) - FROM) / (TO - FROM)) * 100;
}
/** Keeps a flight number on one line. */
const unbroken = (text: string) => text.replace(' ', '\\u00A0');
const plural = (count: number, one: string, many: string) => \`\${count} \${count === 1 ? one : many}\`;

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--av-brand': 'light-dark(#1B4FA0, #8DB8FF)',
  '--av-on-brand': 'light-dark(#FFFFFF, #071B3A)',
  '--av-done': 'light-dark(#66778B, #555C67)',
  '--av-on-done': 'light-dark(#FFFFFF, #E3E6EA)',
  '--av-next': 'light-dark(#DDE8F8, #24344D)',
  '--av-on-next': 'light-dark(#1B3F78, #B9D2FA)',
  '--av-late': 'light-dark(#C4271F, #FF8B82)',
  '--av-on-late': 'light-dark(#FFFFFF, #3A0A07)',
  '--av-late-soft': 'light-dark(#FBD9D5, #55211D)',
  '--av-wait': 'light-dark(#F2B84B, #C98F22)',
  '--av-ok': 'light-dark(#12703A, #6BDB98)',
  '--av-meridian': 'light-dark(#1B4FA0, #6EA3F5)',
  '--av-coastal': 'light-dark(#D3552E, #F28A62)',
  '--av-rule': 'light-dark(#E3E8EF, #2B2D31)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  clock: {fontSize: 18, lineHeight: '28px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  main: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  top: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-3)'},
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 26, [COMPACT]: 24},
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  note: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- alerts ----
  alerts: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--av-late-soft)',
    overflow: 'hidden',
  },
  alert: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 48,
    paddingBlock: 'var(--spacing-1)',
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-3)',
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  alertIcon: {display: 'inline-flex', color: 'var(--av-late)', flexShrink: 0},
  alertText: {flexGrow: 1, minWidth: 0},
  strong: {fontWeight: 600},

  // ---- board ----
  board: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  axisRow: {
    display: 'grid',
    gridTemplateColumns: {default: '112px minmax(0, 1fr)', [COMPACT]: 'minmax(0, 1fr)'},
    height: 36,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  axis: {position: 'relative', gridColumn: {default: 2, [COMPACT]: 1}, marginInlineEnd: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'}, marginInlineStart: {default: 0, [COMPACT]: 'var(--spacing-3)'}},
  axisLabel: {
    position: 'absolute',
    insetBlockStart: 10,
    transform: 'translateX(-50%)',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  axisHalf: {display: {default: 'inline', [COMPACT]: 'none'}},
  nowChip: {
    position: 'absolute',
    insetBlockStart: 7,
    transform: 'translateX(-50%)',
    height: 22,
    lineHeight: '22px',
    paddingInline: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-on-accent)',
    fontSize: 12,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    zIndex: 1,
  },
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '112px minmax(0, 1fr)', [COMPACT]: 'minmax(0, 1fr)'},
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--av-rule)',
  },
  gate: {
    display: 'flex',
    flexDirection: {default: 'column', [COMPACT]: 'row'},
    justifyContent: {default: 'center', [COMPACT]: 'space-between'},
    alignItems: {default: 'flex-start', [COMPACT]: 'center'},
    gap: 4,
    paddingInline: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    paddingBlockStart: {default: 0, [COMPACT]: 'var(--spacing-2)'},
  },
  gateName: {fontFamily: 'var(--font-family-heading)', fontSize: 20, lineHeight: '24px', fontWeight: 600, letterSpacing: '-0.01em'},
  pips: {display: 'flex', gap: 4},
  pip: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderRadius: 'var(--radius-full)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    flexShrink: 0,
  },
  pipDone: {boxShadow: 'none', backgroundColor: 'var(--av-done)', color: 'var(--av-on-done)'},
  pipNow: {boxShadow: 'none', backgroundColor: 'var(--av-brand)', color: 'var(--av-on-brand)'},
  pipOver: {boxShadow: 'none', backgroundColor: 'var(--av-late)', color: 'var(--av-on-late)'},
  lane: {
    position: 'relative',
    height: {default: 68, [COMPACT]: 66},
    marginInlineEnd: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    marginInlineStart: {default: 0, [COMPACT]: 'var(--spacing-3)'},
  },
  rule: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--av-rule)'},
  nowLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)', pointerEvents: 'none'},
  turn: {
    position: 'absolute',
    insetBlockStart: 4,
    insetBlockEnd: 4,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 7,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'left, width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  turnName: {
    display: 'flex',
    alignItems: 'baseline',
    gap: {default: 6, [COMPACT]: 3},
    height: 18,
    fontSize: {default: 13, [COMPACT]: 12},
    lineHeight: '16px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  // Card-coloured so the now line passes behind the words.
  turnText: {backgroundColor: 'var(--color-background-card)', minWidth: {default: 0, [COMPACT]: 'max-content'}, overflow: 'hidden', textOverflow: 'ellipsis'},
  turnCity: {
    marginInlineStart: 6,
    display: {default: 'inline', [COMPACT]: 'none'},
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    minWidth: 0,
  },
  turnLate: {marginInlineStart: 'auto', color: 'var(--av-late)', fontWeight: 700},
  lateWord: {display: {default: 'inline', [COMPACT]: 'none'}},
  bar: {
    position: 'relative',
    height: {default: 42, [COMPACT]: 40},
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: 'var(--av-rule)',
    boxShadow: '0 0 0 1px var(--av-rule)',
  },
  barHover: {
    position: 'absolute',
    inset: 0,
    backgroundColor: {default: 'transparent', ':is(button:hover *)': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
  },
  barOn: {boxShadow: '0 0 0 2px var(--color-background-card), 0 0 0 4px var(--color-text-primary)'},
  segment: {
    position: 'absolute',
    height: 'calc(50% - 0.5px)',
    boxSizing: 'border-box',
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-background-card)',
    paddingInline: 5,
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  cabin: {insetBlockStart: 0},
  ramp: {insetBlockEnd: 0},
  segmentWord: {display: {default: 'inline', [COMPACT]: 'none'}},
  done: {backgroundColor: 'var(--av-done)', color: 'var(--av-on-done)'},
  now: {backgroundColor: 'var(--av-brand)', color: 'var(--av-on-brand)', fontWeight: 600},
  next: {backgroundColor: 'var(--av-next)', color: 'var(--av-on-next)'},
  over: {backgroundColor: 'var(--av-late)', color: 'var(--av-on-late)', fontWeight: 600},
  due: {position: 'absolute', insetBlock: 0, width: 3, marginInlineStart: -1.5, backgroundColor: 'var(--av-late)', boxShadow: '0 0 0 1px var(--color-background-card)'},
  swatchDue: {width: 3, height: 14, borderRadius: 1, backgroundColor: 'var(--av-late)'},
  wait: {
    position: 'absolute',
    insetBlockStart: 22,
    height: {default: 42, [COMPACT]: 40},
    borderRadius: 4,
    backgroundImage: 'repeating-linear-gradient(135deg, var(--av-wait) 0 3px, transparent 3px 6px)',
    boxShadow: 'inset 0 0 0 1.5px var(--av-wait)',
  },
  empty: {padding: 'var(--spacing-6)', textAlign: 'center', fontSize: 14, color: 'var(--color-text-secondary)'},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-5)', rowGap: 'var(--spacing-1)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 18, height: 12, borderRadius: 3},
  swatchWait: {backgroundImage: 'repeating-linear-gradient(135deg, var(--av-wait) 0 3px, transparent 3px 6px)', boxShadow: 'inset 0 0 0 1px var(--av-wait)'},

  // ---- flight ----
  flight: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}},
  flightHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  tail: {width: 40, height: 40, flexShrink: 0},
  flightName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 22, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  flightText: {flexGrow: 1, minWidth: 0},
  leaves: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)', flexWrap: 'wrap', fontVariantNumeric: 'tabular-nums'},
  leavesTime: {fontFamily: 'var(--font-family-heading)', fontSize: 40, lineHeight: '44px', fontWeight: 600, letterSpacing: '-0.02em'},
  leavesNote: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  lateText: {color: 'var(--av-late)'},
  okText: {color: 'var(--av-ok)'},
  phases: {listStyle: 'none', margin: 0, padding: 0},
  phaseTitle: {margin: 0, marginBlockEnd: 'var(--spacing-1)', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  phase: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    minHeight: 48,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  pipLarge: {width: 28, height: 28},
  phaseName: {display: 'block', fontWeight: 500},
  phaseTime: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  phaseOver: {color: 'var(--av-late)', fontWeight: 600},
  actions: {display: 'flex', gap: 6},
  holds: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)', alignItems: 'flex-start'},
});

const SEGMENT = {done: s.done, now: s.now, next: s.next};

// ============= DRAWINGS =============

/** Tail fin in the airline's livery. */
function Tail({airline}: {airline: Airline}) {
  const color = airline === 'meridian' ? 'var(--av-meridian)' : 'var(--av-coastal)';
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(s.tail)}>
      <path d="M4 34L20 6.5A5 5 0 0 1 24.3 4H31a3 3 0 0 1 3 3.5L30 34z" fill={color} />
      {airline === 'meridian' ? (
        <path d="M15.5 27a7.5 7.5 0 0 1 14 0M18.5 27a4 4 0 0 1 8 0" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M13 24q4-4 8 0t8 0M16 18q3.5-3.5 7 0t7 0" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      )}
      <path d="M2 36h34" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Pip({phase, isLarge}: {phase: Phase; isLarge?: boolean}) {
  const Glyph = phase.state === 'done' && isLarge ? CheckIcon : phase.spec.icon;
  const isOver = phase.state === 'now' && phase.extra > 0;
  const words = {done: 'done', now: 'under way', next: 'not started'}[phase.state];
  return (
    <span
      role="img"
      aria-label={\`\${phase.spec.label} \${words}\`}
      title={isLarge ? undefined : \`\${phase.spec.label} \${words}\`}
      {...stylex.props(s.pip, isLarge && s.pipLarge, phase.state === 'done' && s.pipDone, phase.state === 'now' && s.pipNow, isOver && s.pipOver)}>
      <Glyph width={isLarge ? 16 : 13} height={isLarge ? 16 : 13} strokeWidth={2.25} />
    </span>
  );
}

// ============= BOARD =============

interface TurnBarProps {
  turn: Turn;
  isOn: boolean;
  onSelect: () => void;
}

function TurnBar({turn, isOn, onSelect}: TurnBarProps) {
  const {flight, onGate, leaves, late, phases, waits, emptyFrom} = turn;
  const left = at(onGate);
  const width = at(leaves) - left;
  const from = Math.max(FROM, onGate);
  const share = (minutes: number) => ((Math.max(from, minutes) - from) / (leaves - from)) * 100;
  return (
    <>
      {waits > 0 && (
        <span aria-hidden="true" style={{left: \`calc(\${at(emptyFrom)}% + 2px)\`, width: \`calc(\${left - at(emptyFrom)}% - 4px)\`}} {...stylex.props(s.wait)} />
      )}
      <button
        type="button"
        aria-pressed={isOn}
        aria-label={\`\${flight.id} to \${flight.city}, gate \${flight.gate}, leaves \${time(leaves)}\${late > 0 ? \`, \${late} minutes late\` : ', on time'}\`}
        onClick={onSelect}
        style={{left: \`\${left}%\`, width: \`\${width}%\`}}
        {...stylex.props(s.turn)}>
        <span {...stylex.props(s.turnName)}>
          <span {...stylex.props(s.turnText)}>
            {flight.id}
            <span {...stylex.props(s.turnCity)}>{flight.city}</span>
          </span>
          {late > 0 && (
            <span {...stylex.props(s.turnLate)}>
              +{late}
              <span {...stylex.props(s.lateWord)}> min</span>
            </span>
          )}
        </span>
        <span aria-hidden="true" style={{display: 'block'}} {...stylex.props(s.bar, isOn && s.barOn)}>
          {phases.map(phase => {
            const start = share(phase.start);
            const size = share(phase.end) - start;
            if (size <= 0) return null;
            const isOver = phase.state === 'now' && phase.extra > 0;
            return (
              <span
                key={phase.spec.id}
                style={{left: \`\${start}%\`, width: \`\${size}%\`}}
                {...stylex.props(s.segment, phase.spec.lane === 'cabin' ? s.cabin : s.ramp, SEGMENT[phase.state], isOver && s.over)}>
                <span {...stylex.props(s.segmentWord)}>{phase.spec.short}</span>
              </span>
            );
          })}
          {late > 0 && <span style={{left: \`\${share(flight.scheduled)}%\`}} {...stylex.props(s.due)} />}
          <span {...stylex.props(s.barHover)} />
        </span>
      </button>
    </>
  );
}

const TICKS = [0, 30, 60, 90, 120, 150, 180];

interface BoardProps {
  turns: Turn[];
  gates: string[];
  selected: string | null;
  onSelect: (id: string) => void;
}

function Board({turns, gates, selected, onSelect}: BoardProps) {
  const isCompact = useMediaQuery('(max-width: 640px)');
  return (
    <section aria-label="Gates" {...stylex.props(s.board)}>
      <div aria-hidden="true" {...stylex.props(s.axisRow)}>
        <div {...stylex.props(s.axis)}>
          {TICKS.filter(tick => Math.abs(tick - NOW) > (isCompact ? 20 : 10)).map(tick => (
            <span key={tick} style={{left: \`\${at(tick)}%\`}} {...stylex.props(s.axisLabel, tick % 60 === 0 && s.axisHalf)}>
              {time(tick)}
            </span>
          ))}
          <span style={{left: \`\${at(NOW)}%\`}} {...stylex.props(s.nowChip)}>
            {time(NOW)}
          </span>
        </div>
      </div>
      {gates.length === 0 && <div {...stylex.props(s.empty)}>Every flight leaves on time.</div>}
      <ul {...stylex.props(s.rows)}>
        {gates.map(gate => {
          const here = turns.filter(turn => turn.flight.gate === gate);
          const current = here.find(turn => turn.leaves > NOW);
          const isParked = current !== undefined && current.onGate <= NOW;
          return (
            <li key={gate} {...stylex.props(s.row)}>
              <div {...stylex.props(s.gate)}>
                <span {...stylex.props(s.gateName)}>{gate}</span>
                {isParked ? (
                  <span {...stylex.props(s.pips)}>
                    {current.phases
                      .filter(phase => phase.spec.id === 'board' || phase.spec.id === 'fuel' || phase.spec.id === 'load')
                      .map(phase => (
                        <Pip key={phase.spec.id} phase={phase} />
                      ))}
                  </span>
                ) : (
                  <span {...stylex.props(s.note)}>{current ? \`Free to \${time(current.flight.arrives)}\` : 'Free'}</span>
                )}
              </div>
              <div {...stylex.props(s.lane)}>
                {TICKS.map(tick => (
                  <span key={tick} aria-hidden="true" style={{left: \`\${at(tick)}%\`}} {...stylex.props(s.rule)} />
                ))}
                <span aria-hidden="true" style={{left: \`\${at(NOW)}%\`}} {...stylex.props(s.nowLine)} />
                {here.map(turn => (
                  <TurnBar key={turn.flight.id} turn={turn} isOn={selected === turn.flight.id} onSelect={() => onSelect(turn.flight.id)} />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ============= FLIGHT =============

interface FlightPanelProps {
  turn: Turn;
  /** The next flight waiting for this gate. */
  holds: Turn | undefined;
  moveTo: string | null;
  onExtra: (phase: PhaseId, extra: number) => void;
  onGate: (id: string, gate: string) => void;
  onClose?: () => void;
}

function FlightPanel({turn, holds, moveTo, onExtra, onGate, onClose}: FlightPanelProps) {
  const {flight, leaves, late, phases, heldBy, waits} = turn;
  return (
    <div {...stylex.props(s.flight)}>
      <div {...stylex.props(s.flightHead)}>
        <Tail airline={flight.airline} />
        <div {...stylex.props(s.flightText)}>
          <h2 {...stylex.props(s.flightName)}>{flight.id}</h2>
          <p {...stylex.props(s.note)}>To {flight.city}</p>
        </div>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={onClose} />}
      </div>

      <div>
        <div {...stylex.props(s.leaves)}>
          <span {...stylex.props(s.leavesTime)}>{time(leaves)}</span>
          <span role="status" {...stylex.props(s.leavesNote, late > 0 ? s.lateText : s.okText)}>
            {late > 0 ? \`\${late} min late\` : 'On time'}
          </span>
        </div>
        <p {...stylex.props(s.note)}>
          {late > 0 ? \`Due out at \${time(flight.scheduled)}. \` : ''}
          {heldBy ? \`Waits \${waits} min for \${heldBy} to clear \${flight.gate}.\` : turn.onGate > NOW ? \`Arrives at \${time(flight.arrives)}.\` : \`At the gate since \${time(turn.onGate)}.\`}
        </p>
      </div>

      {holds && (
        <div {...stylex.props(s.holds)}>
          <span style={{fontSize: 14, lineHeight: '20px'}}>
            Makes {holds.flight.id} wait {plural(holds.waits, 'minute', 'minutes')}
            {holds.late > 0 ? \` and leave \${holds.late} late\` : ''}.
          </span>
          {moveTo && <Button label={\`Move \${holds.flight.id} to \${moveTo}\`} variant="primary" onClick={() => onGate(holds.flight.id, moveTo)} />}
        </div>
      )}

      <section aria-label="Turnaround">
        <h3 {...stylex.props(s.phaseTitle)}>Turnaround</h3>
        <ul {...stylex.props(s.phases)}>
          {phases.map(phase => (
            <li key={phase.spec.id} {...stylex.props(s.phase)}>
              <Pip phase={phase} isLarge />
              <span>
                <span {...stylex.props(s.phaseName)}>{phase.spec.label}</span>
                <span {...stylex.props(s.phaseTime)}>
                  {time(phase.start)} to {time(phase.end)}
                  {phase.extra > 0 && phase.state !== 'done' && <span {...stylex.props(s.phaseOver)}> {phase.extra} over</span>}
                </span>
              </span>
              <span {...stylex.props(s.actions)}>
                {phase.state !== 'done' && (
                  <Button
                    label={\`Add 5 minutes to \${phase.spec.label.toLowerCase()}\`}
                    size="sm"
                    variant="ghost"
                    onClick={() => onExtra(phase.spec.id, phase.extra + 5)}>
                    +5
                  </Button>
                )}
                {phase.state === 'now' && (
                  <Button
                    label={\`\${phase.spec.label} done\`}
                    size="sm"
                    onClick={() => onExtra(phase.spec.id, NOW - phase.start - phase.spec.minutes)}>
                    Done
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Selector
        label="Gate"
        width="100%"
        value={flight.gate}
        onChange={gate => onGate(flight.id, gate)}
        isDisabled={turn.onGate <= NOW}
        disabledMessage="The aircraft is already parked"
        options={GATES.map(gate => ({value: gate, label: gate}))}
      />
    </div>
  );
}

// ============= PAGE =============

export default function AviationTurnaroundBoard() {
  const isNarrow = useMediaQuery('(max-width: 1199px)');
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [flights, setFlights] = useState(INITIAL);
  const [selected, setSelected] = useState('NG 771');
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState('all');

  const turns = plan(flights);
  const late = turns.filter(turn => turn.late > 0);
  const lateMinutes = late.reduce((sum, turn) => sum + turn.late, 0);
  const waiting = turns.filter(turn => turn.waits > 0);
  const turn = turns.find(item => item.flight.id === selected) ?? turns[0];
  const holds = turns.find(item => item.heldBy === turn.flight.id);
  const gates = filter === 'all' ? GATES : GATES.filter(gate => late.some(item => item.flight.gate === gate));

  const setGate = (id: string, gate: string) =>
    setFlights(list => list.map(flight => (flight.id === id ? {...flight, gate} : flight)));
  const select = (id: string) => {
    setSelected(id);
    setIsOpen(true);
  };

  const panel = (
    <FlightPanel
      turn={turn}
      holds={holds}
      moveTo={holds ? freeGate(flights, holds.flight) : null}
      onExtra={(phase, extra) =>
        setFlights(list =>
          list.map(flight => (flight.id === turn.flight.id ? {...flight, extra: {...flight.extra, [phase]: extra}} : flight)),
        )
      }
      onGate={setGate}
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
                <rect width="28" height="28" rx="8" fill="var(--av-brand)" />
                <path d="M14 5.5c1.1 0 1.7 1.5 1.7 3.2v2.9l6 3.9v2l-6-1.9v3.5l2 1.6v1.5L14 21.2l-3.7 1v-1.5l2-1.6v-3.5l-6 1.9v-2l6-3.9V8.7c0-1.7.6-3.2 1.7-3.2z" fill="var(--av-on-brand)" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Concourse B
                </Heading>
              </div>
              <span {...stylex.props(s.clock)}>{time(NOW)} PM</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Turnarounds">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.top)}>
                <div>
                  <h2 aria-live="polite" {...stylex.props(s.headline)}>
                    {late.length === 0 ? 'Every flight leaves on time' : \`\${plural(late.length, 'flight leaves', 'flights leave')} late\`}
                  </h2>
                  <p {...stylex.props(s.note)}>
                    {late.length === 0 ? \`\${turns.length} flights until 7:50\` : \`\${lateMinutes} minutes in all, \${turns.length - late.length} flights on time\`}
                  </p>
                </div>
                <SegmentedControl value={filter} onChange={setFilter} label="Show">
                  <SegmentedControlItem value="all" label="All gates" />
                  <SegmentedControlItem value="late" label="Late" />
                </SegmentedControl>
              </div>

              {waiting.length > 0 && (
                <ul aria-label="Gate conflicts" {...stylex.props(s.alerts)}>
                  {waiting.map(item => {
                    const free = freeGate(flights, item.flight);
                    return (
                      <li key={item.flight.id} {...stylex.props(s.alert)}>
                        <span {...stylex.props(s.alertIcon)}>
                          <TriangleAlertIcon size={18} aria-hidden="true" />
                        </span>
                        <span {...stylex.props(s.alertText)}>
                          <span {...stylex.props(s.strong)}>{unbroken(item.flight.id)}</span> waits {item.waits} min for {unbroken(item.heldBy ?? '')} to leave{' '}
                          {item.flight.gate}
                        </span>
                        {free ? (
                          <Button label={\`Move \${item.flight.id} to \${free}\`} size="sm" style={{flexShrink: 0}} onClick={() => setGate(item.flight.id, free)}>
                            Move to {free}
                          </Button>
                        ) : (
                          <span {...stylex.props(s.note)}>No free gate</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <Board turns={turns} gates={gates} selected={isNarrow && !isOpen ? null : selected} onSelect={select} />

              <div aria-hidden="true" {...stylex.props(s.legend)}>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.done)} />
                  Done
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.now)} />
                  Under way
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.over)} />
                  Running over
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.next)} />
                  Planned
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatchDue)} />
                  Due out
                </span>
                <span {...stylex.props(s.legendItem)}>
                  <span {...stylex.props(s.swatch, s.swatchWait)} />
                  Waiting for the gate
                </span>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={360} padding={0} role="complementary" label="Selected flight">
              {panel}
            </LayoutPanel>
          )
        }
      />
      {isNarrow && !isCompact && (
        <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Selected flight" width={384} padding={0}>
          {panel}
        </Drawer>
      )}
      {isCompact && (
        <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Selected flight" padding={0}>
          {panel}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};