var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Grid Feeder Console — a substation with one line down, and the switches that
 * bring the lights back without overloading a neighbor.
 *
 * Frame: LayoutHeader (mark, substation, load now or at the peak) |
 * LayoutContent: the one-line diagram with a load meter per feeder |
 * LayoutPanel end 360: customers out, the selected switch, the plan, the log.
 *
 * The diagram is a real network. Power is traced from every closed breaker
 * through closed switches, and each section takes the color of the feeder that
 * supplies it. Loads and customers out are read off that trace.
 *
 * Interlocks: a switch that would put power on the fault, or join two feeders,
 * refuses and says why. Every switch previews its effect before it moves.
 *
 * Responsive contract:
 * - >=1280px: diagram left, panel docked right.
 * - <1280px: one column, the panel goes under the diagram.
 * - <900px: the diagram turns on its side, one feeder per row.
 *
 * Container policy: one panel for the diagram, sections in the side panel.
 *
 * Fixture policy: five fixed feeders at a fixed 2:32 PM. Actions are stamped
 * one minute apart. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useAnnounce, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {BanIcon, CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Section {
  name: string;
  /** Load right now in MW. */
  load: number;
  customers: number;
}

interface Feeder {
  name: string;
  /** Most the feeder can carry, in MW. */
  limit: number;
  /** Next to the substation, then past the section switch. */
  near: Section;
  far: Section;
}

const FEEDERS: Feeder[] = [
  {
    name: 'Harbor',
    limit: 9,
    near: {name: 'Harbor Street', load: 3.1, customers: 1480},
    far: {name: 'Ferry Landing', load: 2.6, customers: 1210},
  },
  {
    name: 'Millbrook',
    limit: 13,
    near: {name: 'Mill Road', load: 2.4, customers: 1120},
    far: {name: 'Brook Estate', load: 2.2, customers: 1060},
  },
  {
    name: 'Ridgeline',
    limit: 9,
    near: {name: 'Ridge School', load: 3.6, customers: 1540},
    far: {name: 'Summit Park', load: 3.3, customers: 1390},
  },
  {
    name: 'Cannery',
    limit: 9,
    near: {name: 'Cannery Row', load: 2.9, customers: 1180},
    far: {name: 'Fish Pier', load: 2.7, customers: 1360},
  },
  {
    name: 'Eastgate',
    limit: 9,
    near: {name: 'East Hospital', load: 3.0, customers: 870},
    far: {name: 'Gate Plaza', load: 2.8, customers: 1190},
  },
];

const FAULT_FEEDER = 3;
const PEAK = 1.2;
const START_MINUTES = 14 * 60 + 32;

/** Breakers B1 to B5, section switches S1 to S5, ties between far ends. */
const TIES = [0, 1, 2, 3].map(left => ({id: \`T\${left + 1}\${left + 2}\`, left, right: left + 1}));

type Closed = Record<string, boolean>;

const START: Closed = {
  ...Object.fromEntries(FEEDERS.map((_, i) => [\`B\${i + 1}\`, i !== FAULT_FEEDER])),
  ...Object.fromEntries(FEEDERS.map((_, i) => [\`S\${i + 1}\`, true])),
  ...Object.fromEntries(TIES.map(tie => [tie.id, false])),
};

// ============= NETWORK =============

/** Sections are numbered 0 to 9: near and far of each feeder in turn. */
const near = (feeder: number) => feeder * 2;
const far = (feeder: number) => feeder * 2 + 1;
const SECTIONS: Section[] = FEEDERS.flatMap(feeder => [feeder.near, feeder.far]);
const FAULT_SECTION = near(FAULT_FEEDER);

interface Trace {
  /** Which feeder supplies each section, or null when it is dead. */
  source: (number | null)[];
  /** A section reached from two feeders at once. */
  joined: number | null;
}

function trace(closed: Closed): Trace {
  const source: (number | null)[] = SECTIONS.map(() => null);
  let joined: number | null = null;
  FEEDERS.forEach((_, feeder) => {
    if (!closed[\`B\${feeder + 1}\`]) return;
    const queue = [near(feeder)];
    while (queue.length > 0) {
      const section = queue.pop() ?? 0;
      if (source[section] === feeder) continue;
      if (source[section] != null) {
        joined = section;
        continue;
      }
      source[section] = feeder;
      const owner = Math.floor(section / 2);
      if (closed[\`S\${owner + 1}\`]) queue.push(section === near(owner) ? far(owner) : near(owner));
      if (section === far(owner)) {
        for (const tie of TIES) {
          if (!closed[tie.id]) continue;
          if (tie.left === owner) queue.push(far(tie.right));
          if (tie.right === owner) queue.push(far(tie.left));
        }
      }
    }
  });
  return {source, joined};
}

function loadsOf(source: (number | null)[], scale: number): number[] {
  return FEEDERS.map((_, feeder) =>
    SECTIONS.reduce((total, section, i) => total + (source[i] === feeder ? section.load * scale : 0), 0),
  );
}

function customersOut(source: (number | null)[]): number {
  return SECTIONS.reduce((total, section, i) => total + (source[i] == null ? section.customers : 0), 0);
}

/** Why a switch must not move, or null when it may. */
function refusal(id: string, closed: Closed, hasFault: boolean): string | null {
  if (closed[id]) return null;
  const after = trace({...closed, [id]: true});
  if (hasFault && after.source[FAULT_SECTION] != null) {
    return \`This would put power on the fault at \${SECTIONS[FAULT_SECTION].name}.\`;
  }
  if (after.joined != null) {
    return 'Both sides already have power from different feeders. Open one of them first.';
  }
  return null;
}

function switchName(id: string): string {
  const feeder = Number(id[1]) - 1;
  if (id[0] === 'B') return \`\${FEEDERS[feeder].name} breaker\`;
  if (id[0] === 'S') return \`\${FEEDERS[feeder].name} section switch\`;
  return \`\${FEEDERS[feeder].name} to \${FEEDERS[feeder + 1].name} tie\`;
}

const people = (count: number) => count.toLocaleString('en-US');
const load = (loads: number[], feeder: number) => Math.round((loads[feeder] / FEEDERS[feeder].limit) * 100);

function clock(minutes: number): string {
  return \`\${((Math.floor(minutes / 60) + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')} PM\`;
}

// ============= PLAN =============

interface Move {
  id: string;
  close: boolean;
  why: string;
}

interface Plan {
  title: string;
  moves: Move[];
}

/** The switching order for what is happening now. */
function planFor(hasFault: boolean, isPeak: boolean, closed: Closed): Plan {
  if (!hasFault) {
    const openSections = FEEDERS.map((_, i) => \`S\${i + 1}\`).filter(id => id !== 'S4' && !closed[id]);
    return {
      title: 'Back to normal',
      moves: [
        ...TIES.filter(tie => closed[tie.id]).map(tie => ({
          id: tie.id,
          close: false,
          why: 'Lets go of the borrowed supply',
        })),
        ...openSections.map(id => ({id, close: true, why: \`Gives \${SECTIONS[far(Number(id[1]) - 1)].name} its own feeder back\`})),
        {id: 'S4', close: true, why: 'Joins the two halves of Cannery'},
        {id: 'B4', close: true, why: 'Powers all of Cannery again'},
      ],
    };
  }
  // The far end can be on either plan already, so follow the ties in use.
  const isPeakPlan = isPeak || closed.T23 || closed.T34;
  const isolate: Move = {id: 'S4', close: false, why: 'Cuts Fish Pier loose from the fault'};
  return isPeakPlan
    ? {
        title: 'Bring back Fish Pier, safe through the peak',
        moves: [
          isolate,
          {id: 'S3', close: false, why: 'Takes Summit Park off Ridgeline for a moment'},
          {id: 'T23', close: true, why: 'Millbrook picks up Summit Park'},
          ...(closed.T45 ? [{id: 'T45', close: false, why: 'Lets go of Eastgate'}] : []),
          {id: 'T34', close: true, why: 'Millbrook has room for Fish Pier too'},
        ],
      }
    : {
        title: 'Bring back Fish Pier',
        moves: [isolate, {id: 'T45', close: true, why: 'Eastgate picks up Fish Pier'}],
      };
}

// ============= STYLES =============

const PALETTE = {
  '--gf-brand': 'light-dark(#1D2B36, #F3C74F)',
  '--gf-on-brand': 'light-dark(#FFD45C, #1D1A0E)',
  '--gf-f0': 'light-dark(#2473D1, #5FA6F5)',
  '--gf-f1': 'light-dark(#0B877A, #3FC9B8)',
  '--gf-f2': 'light-dark(#7452D1, #A890F2)',
  '--gf-f3': 'light-dark(#B93A86, #F083C1)',
  '--gf-f4': 'light-dark(#5A8415, #A3CE55)',
  '--gf-dead': 'light-dark(#8697A4, #757D86)',
  '--gf-dead-soft': 'light-dark(#EDF1F5, #2A2C30)',
  '--gf-stop': 'light-dark(#B0162F, #FF95A2)',
  '--gf-stop-soft': 'light-dark(#FFE3E6, #48191F)',
  '--gf-stop-line': 'light-dark(#D8344D, #E85A6D)',
  '--gf-warn': 'light-dark(#8A5200, #F3BE5C)',
  '--gf-ok': 'light-dark(#0D6B2F, #7BDB9B)',
  '--gf-ok-soft': 'light-dark(#DDF4E3, #17321F)',
  '--gf-track': 'light-dark(#E3EAF0, #34383D)',
  // The muted token all but disappears on the dark page background.
  '--gf-soft': 'light-dark(#E2EAF1, #2A2C31)',
  '--gf-block': 'light-dark(#F5F8FA, #27292C)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  stop: {color: 'var(--gf-stop)'},
  warn: {color: 'var(--gf-warn)'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {flex: 1, minWidth: 0},
  title: {fontSize: 16, lineHeight: '24px'},
  headerWide: {display: {default: 'inline', [COMPACT]: 'none'}},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    scrollMarginBlock: 16,
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-5)',
    rowGap: 4,
    marginBlockStart: 'var(--spacing-4)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap'},

  // ---- diagram ----
  diagram: {display: 'block', width: '100%', height: 'auto', marginInline: 'auto', overflow: 'visible'},
  diagramTall: {maxWidth: 480},
  text: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    fill: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fill: 'var(--color-text-primary)', fontWeight: 600},
  dark: {fill: 'var(--color-text-primary)'},
  textStop: {fill: 'var(--gf-stop)', fontWeight: 600},
  wire: {
    fill: 'none',
    strokeWidth: 4,
    strokeLinecap: 'round',
    transitionProperty: 'stroke',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  dead: {strokeWidth: 2.5, strokeDasharray: '2 7'},
  meterFill: {transitionProperty: 'width, fill', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}},
  switch: {cursor: 'pointer', outline: 'none'},
  hit: {
    fill: {default: 'transparent', ':is(g:hover > *)': 'var(--color-overlay-hover)'},
    stroke: {default: 'transparent', ':is(:focus-visible > *)': 'var(--color-accent)'},
    strokeWidth: 2,
  },
  hitOn: {stroke: 'var(--color-text-primary)'},
  blade: {
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
  },
  next: {fill: 'none', stroke: 'var(--gf-warn)', strokeWidth: 2, strokeDasharray: '4 4'},

  // ---- side panel ----
  side: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  big: {
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  picked: {
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--gf-soft)',
  },
  pickedHead: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockEnd: 'var(--spacing-2)'},
  effects: {margin: 0, marginBlockEnd: 'var(--spacing-3)', padding: 0, listStyle: 'none', fontSize: 14, lineHeight: '22px'},
  refused: {display: 'flex', gap: 8, fontSize: 14, lineHeight: '20px', color: 'var(--gf-stop)'},
  steps: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  step: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', paddingBlock: 8},
  bullet: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 12,
    boxShadow: 'inset 0 0 0 1.5px var(--gf-dead)',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
  },
  bulletNext: {boxShadow: 'inset 0 0 0 2px var(--color-text-primary)', color: 'var(--color-text-primary)', fontWeight: 600},
  bulletDone: {boxShadow: 'none', backgroundColor: 'var(--gf-ok-soft)', color: 'var(--gf-ok)'},
  stepName: {fontSize: 14, lineHeight: '20px', fontWeight: 500},
  stepDone: {color: 'var(--color-text-secondary)', fontWeight: 400},
  after: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, marginBlockStart: 8},
  logRow: {display: 'flex', gap: 12, paddingBlock: 4, fontSize: 14, lineHeight: '20px'},
  logTime: {width: 64, flexShrink: 0, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
});

// ============= DIAGRAM =============

interface Point {
  x: number;
  y: number;
}

/**
 * One drawing, two directions. \`along\` runs down a feeder from the bus,
 * \`across\` steps from feeder to feeder.
 */
interface Drawing {
  isTall: boolean;
  width: number;
  height: number;
  bus: {from: Point; to: Point};
  feeders: {
    breaker: Point;
    nearLoad: Point;
    section: Point;
    farLoad: Point;
    end: Point;
    meter: Point;
  }[];
}

const COLUMN = 206;
const ROW = 134;

function drawing(isTall: boolean): Drawing {
  if (isTall) {
    return {
      isTall,
      width: 358,
      height: 126 + (FEEDERS.length - 1) * ROW,
      bus: {from: {x: 14, y: 14}, to: {x: 14, y: 74 + (FEEDERS.length - 1) * ROW}},
      feeders: FEEDERS.map((_, i) => {
        const y = 74 + i * ROW;
        return {
          breaker: {x: 44, y},
          nearLoad: {x: 72, y},
          section: {x: 188, y},
          farLoad: {x: 216, y},
          end: {x: 334, y},
          meter: {x: 32, y: y - 44},
        };
      }),
    };
  }
  return {
    isTall,
    width: 1040,
    height: 572,
    bus: {from: {x: 24, y: 76}, to: {x: 24 + 4 * COLUMN + 40, y: 76}},
    feeders: FEEDERS.map((_, i) => {
      const x = 32 + i * COLUMN;
      return {
        breaker: {x, y: 112},
        nearLoad: {x, y: 180},
        section: {x, y: 254},
        farLoad: {x, y: 328},
        end: {x, y: 414},
        meter: {x: x - 8, y: 508},
      };
    }),
  };
}

/** Square for a breaker, blade for a switch. Filled and straight means closed. */
function SwitchMark({
  id,
  spot,
  isClosed,
  isPicked,
  isNext,
  isAcross,
  color,
  farColor,
  labelAt,
  onPick,
}: {
  id: string;
  spot: Point;
  isClosed: boolean;
  isPicked: boolean;
  isNext: boolean;
  /** The line runs left to right through this switch. */
  isAcross: boolean;
  /** Its two sides, which differ when it separates two supplies. */
  color: string;
  farColor: string;
  labelAt: 'end' | 'above' | 'start';
  onPick: () => void;
}) {
  const {x, y} = spot;
  const isBreaker = id[0] === 'B';
  const turn = isAcross ? 0 : 90;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={isPicked}
      aria-label={\`\${id}, \${switchName(id)}, \${isClosed ? 'closed' : 'open'}\`}
      onClick={onPick}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onPick();
      }}
      {...stylex.props(s.switch)}>
      <rect x={x - 20} y={y - 20} width={40} height={40} rx={10} fill="var(--color-background-card)" />
      <rect x={x - 20} y={y - 20} width={40} height={40} rx={10} {...stylex.props(s.hit, isPicked && s.hitOn)} />
      {isNext && !isPicked && (
        <rect x={x - 20} y={y - 20} width={40} height={40} rx={10} {...stylex.props(s.next)} />
      )}
      {isBreaker ? (
        <g strokeWidth={4}>
          <path
            d="M-21 0h10"
            transform={\`translate(\${x} \${y}) rotate(\${turn})\`}
            stroke="var(--color-text-primary)"
          />
          <path d="M11 0h10" transform={\`translate(\${x} \${y}) rotate(\${turn})\`} stroke={color} />
          <rect
            x={x - 9}
            y={y - 9}
            width={18}
            height={18}
            rx={3}
            fill={isClosed ? color : 'var(--color-background-card)'}
            stroke={color}
            strokeWidth={3}
          />
        </g>
      ) : (
        <g transform={\`translate(\${x} \${y}) rotate(\${turn})\`} stroke={color} strokeWidth={4} strokeLinecap="round">
          <path d="M-21 0h9" strokeLinecap="butt" />
          <path d="M12 0h9" stroke={farColor} strokeLinecap="butt" />
          <path
            d="M-12 0h24"
            style={{transform: isClosed ? 'none' : 'rotate(-34deg)', transformOrigin: '-12px 0px'}}
            {...stylex.props(s.blade)}
          />
          <circle cx={-12} cy={0} r={3.5} fill={color} stroke="none" />
          <circle cx={12} cy={0} r={3.5} fill={farColor} stroke="none" />
        </g>
      )}
      <text
        x={labelAt === 'end' ? x + 26 : labelAt === 'start' ? x - 26 : x}
        y={labelAt === 'above' ? y - 28 : y + 4}
        textAnchor={labelAt === 'above' ? 'middle' : labelAt === 'start' ? 'end' : 'start'}
        {...stylex.props(s.text, isPicked && s.strong)}>
        {id}
      </text>
    </g>
  );
}

function Diagram({
  closed,
  source,
  loads,
  hasFault,
  picked,
  nextId,
  onPick,
}: {
  closed: Closed;
  source: (number | null)[];
  loads: number[];
  hasFault: boolean;
  picked: string | null;
  nextId: string | undefined;
  onPick: (id: string) => void;
}) {
  const isTall = useMediaQuery('(max-width: 899px)');
  const plan = useMemo(() => drawing(isTall), [isTall]);

  const colorOf = (section: number) =>
    source[section] == null ? 'var(--gf-dead)' : \`var(--gf-f\${source[section]})\`;

  const wire = (from: Point, to: Point, section: number, key: string) => (
    <path
      key={key}
      d={\`M\${from.x} \${from.y}L\${to.x} \${to.y}\`}
      stroke={colorOf(section)}
      {...stylex.props(s.wire, source[section] == null && s.dead)}
    />
  );

  const mark = (
    id: string,
    spot: Point,
    sides: [number, number],
    isAcross: boolean,
    labelAt: 'end' | 'above' | 'start',
  ) => (
    <SwitchMark
      key={id}
      id={id}
      spot={spot}
      isClosed={closed[id]}
      isPicked={picked === id}
      isNext={nextId === id}
      isAcross={isAcross}
      color={colorOf(sides[0])}
      farColor={colorOf(sides[1])}
      labelAt={labelAt}
      onPick={() => onPick(id)}
    />
  );

  const loadBlock = (index: number, spot: Point) => {
    const section = SECTIONS[index];
    const isDead = source[index] == null;
    const isFault = hasFault && index === FAULT_SECTION;
    if (isTall) {
      return (
        <g key={\`load-\${index}\`}>
          <text x={spot.x} y={spot.y + 24} {...stylex.props(s.text, isDead ? s.textStop : s.dark)}>
            {section.name}
          </text>
          <text x={spot.x} y={spot.y + 42} {...stylex.props(s.text)}>
            {people(section.customers)} {isDead ? 'out' : 'on'}
          </text>
          {isFault && <FaultMark x={spot.x + 44} y={spot.y} />}
        </g>
      );
    }
    return (
      <g key={\`load-\${index}\`}>
        <path d={\`M\${spot.x} \${spot.y}h20\`} stroke={colorOf(index)} {...stylex.props(s.wire, isDead && s.dead)} />
        <rect
          x={spot.x + 20}
          y={spot.y - 27}
          width={148}
          height={54}
          rx={10}
          fill={isDead ? 'var(--gf-stop-soft)' : 'var(--gf-block)'}
        />
        <text x={spot.x + 34} y={spot.y - 5} {...stylex.props(s.text, isDead ? s.textStop : s.strong)}>
          {section.name}
        </text>
        <text x={spot.x + 34} y={spot.y + 14} {...stylex.props(s.text, isDead && s.dark)}>
          {people(section.customers)} {isDead ? 'without power' : 'customers'}
        </text>
        {isFault && <FaultMark x={spot.x} y={spot.y - 22} />}
      </g>
    );
  };

  const meterWidth = isTall ? 300 : 176;

  return (
    <svg
      viewBox={\`0 0 \${plan.width} \${plan.height}\`}
      role="group"
      aria-label="One-line diagram"
      {...stylex.props(s.diagram, isTall && s.diagramTall)}>
      {!isTall && (
        <g>
          <path d={\`M\${plan.bus.from.x + 8} 8V76\`} stroke="var(--color-text-primary)" {...stylex.props(s.wire)} />
          <g fill="var(--color-background-card)" stroke="var(--color-text-primary)" strokeWidth={3}>
            <circle cx={plan.bus.from.x + 8} cy={28} r={11} />
            <circle cx={plan.bus.from.x + 8} cy={43} r={11} fillOpacity={0} />
          </g>
          <text x={plan.bus.from.x + 32} y={40} {...stylex.props(s.text)}>
            69 kV in, 12 kV out
          </text>
        </g>
      )}
      <path
        d={\`M\${plan.bus.from.x} \${plan.bus.from.y}L\${plan.bus.to.x} \${plan.bus.to.y}\`}
        stroke="var(--color-text-primary)"
        strokeWidth={7}
        strokeLinecap="round"
      />

      {TIES.map(tie => {
        const a = plan.feeders[tie.left].end;
        const b = plan.feeders[tie.right].end;
        const middle = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
        return (
          <g key={tie.id}>
            {wire(a, middle, far(tie.left), 'left')}
            {wire(middle, b, far(tie.right), 'right')}
            {mark(tie.id, middle, [far(tie.left), far(tie.right)], !isTall, isTall ? 'start' : 'above')}
          </g>
        );
      })}

      {FEEDERS.map((feeder, i) => {
        const spots = plan.feeders[i];
        const percent = load(loads, i);
        const isOver = percent > 100;
        const limitAt = meterWidth * 0.8;
        const fill = Math.min(meterWidth, (percent / 100) * limitAt);
        const top: Point = isTall ? {x: plan.bus.from.x, y: spots.breaker.y} : {x: spots.breaker.x, y: plan.bus.from.y};
        return (
          <g key={feeder.name}>
            <path
              d={\`M\${top.x} \${top.y}L\${spots.breaker.x} \${spots.breaker.y}\`}
              stroke="var(--color-text-primary)"
              {...stylex.props(s.wire)}
            />
            {wire(spots.breaker, spots.section, near(i), 'near')}
            {wire(spots.section, spots.end, far(i), 'far')}
            <circle cx={spots.end.x} cy={spots.end.y} r={5} fill={colorOf(far(i))} />
            {loadBlock(near(i), spots.nearLoad)}
            {loadBlock(far(i), spots.farLoad)}
            {mark(\`B\${i + 1}\`, spots.breaker, [near(i), near(i)], isTall, isTall ? 'above' : 'end')}
            {mark(\`S\${i + 1}\`, spots.section, [near(i), far(i)], isTall, isTall ? 'above' : 'end')}

            <text
              x={spots.meter.x + (isTall ? 32 : 0)}
              y={spots.meter.y}
              style={{fontSize: 14}}
              {...stylex.props(s.text, s.strong)}>
              {feeder.name}
            </text>
            {isTall ? (
              <text
                x={spots.end.x - 18}
                y={spots.meter.y}
                textAnchor="end"
                {...stylex.props(s.text, isOver && s.textStop)}>
                {percent === 0 ? 'Tripped' : \`\${percent}% of its limit\`}
              </text>
            ) : (
              <>
                <text
                  x={spots.meter.x + meterWidth}
                  y={spots.meter.y}
                  textAnchor="end"
                  style={{fontSize: 14}}
                  {...stylex.props(s.text, isOver ? s.textStop : s.strong)}>
                  {percent}%
                </text>
                <rect
                  x={spots.meter.x}
                  y={spots.meter.y + 12}
                  width={meterWidth}
                  height={10}
                  rx={5}
                  fill="var(--gf-track)"
                />
                <rect
                  x={spots.meter.x}
                  y={spots.meter.y + 12}
                  width={fill}
                  height={10}
                  rx={5}
                  fill={isOver ? 'var(--gf-stop-line)' : \`var(--gf-f\${i})\`}
                  {...stylex.props(s.meterFill)}
                />
                <rect
                  x={spots.meter.x + limitAt - 1}
                  y={spots.meter.y + 8}
                  width={2.5}
                  height={18}
                  rx={1}
                  fill="var(--color-text-primary)"
                />
                <text x={spots.meter.x} y={spots.meter.y + 44} {...stylex.props(s.text)}>
                  {closed[\`B\${i + 1}\`]
                    ? \`\${loads[i].toFixed(1)} of \${feeder.limit} MW\`
                    : 'Breaker open'}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function FaultMark({x, y}: {x: number; y: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <title>The fault</title>
      <circle r={13} fill="var(--gf-stop-line)" stroke="var(--color-background-card)" strokeWidth={3} />
      <path d="M1.8 -7.2L-4 1.2h3.6L-1.8 7.2 4 -1.4H.4z" fill="#FFFFFF" />
    </g>
  );
}

// ============= PAGE =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--gf-brand)" />
      <g fill="none" stroke="var(--gf-on-brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 8h15" />
        <path d="M9.5 8v12.5M18.5 8v3M18.5 17.5v3" />
        <path d="M18.5 17.5l-3.6-5" />
      </g>
    </svg>
  );
}

interface LogEntry {
  at: number;
  text: string;
}

export default function GridFeederConsole() {
  const isDocked = useMediaQuery('(min-width: 1280px)');
  const announce = useAnnounce();
  const [closed, setClosed] = useState<Closed>(START);
  const [hasFault, setHasFault] = useState(true);
  const [when, setWhen] = useState('now');
  const [picked, setPicked] = useState<string | null>(null);
  const [log, setLog] = useState<LogEntry[]>([
    {at: START_MINUTES - 11, text: 'Cannery breaker tripped on a fault'},
  ]);
  const sideRef = useRef<HTMLElement>(null);

  const isPeak = when === 'peak';
  const scale = isPeak ? PEAK : 1;
  const {source} = useMemo(() => trace(closed), [closed]);
  const loads = loadsOf(source, scale);
  const out = customersOut(source);
  const plan = planFor(hasFault, isPeak, closed);
  const nextMove = plan.moves.find(move => closed[move.id] !== move.close);
  const isNormal = !hasFault && nextMove == null;
  const isIsolated = !closed.B4 && !closed.S4;

  const overloaded = FEEDERS.map((_, i) => i).filter(i => load(loads, i) > 100);
  const peakLoads = loadsOf(source, PEAK);
  const overAtPeak = FEEDERS.map((_, i) => i).filter(i => load(peakLoads, i) > 100);

  const write = (text: string) =>
    setLog(entries => [{at: START_MINUTES + entries.length - 1, text}, ...entries]);

  const operate = (id: string) => {
    if (refusal(id, closed, hasFault) != null) return;
    const next = {...closed, [id]: !closed[id]};
    const after = customersOut(trace(next).source);
    setClosed(next);
    setPicked(null);
    write(\`\${closed[id] ? 'Opened' : 'Closed'} \${id}, \${switchName(id)}\`);
    announce(after === 0 ? 'Everyone has power' : \`\${people(after)} customers without power\`);
  };
  const pick = (id: string) => {
    setPicked(current => (current === id ? null : id));
    if (!isDocked) sideRef.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  };

  // ---- what the picked switch would do ----
  const reason = picked == null ? null : refusal(picked, closed, hasFault);
  const effects: {text: string; isBad?: boolean}[] = [];
  if (picked != null && reason == null) {
    const after = trace({...closed, [picked]: !closed[picked]}).source;
    const change = customersOut(after) - out;
    if (change > 0) effects.push({text: \`\${people(change)} customers lose power\`, isBad: true});
    if (change < 0) effects.push({text: \`\${people(-change)} customers get power back\`});
    const loadsAfter = loadsOf(after, scale);
    FEEDERS.forEach((feeder, i) => {
      const before = load(loads, i);
      const now = load(loadsAfter, i);
      if (before !== now) {
        effects.push({text: \`\${feeder.name} goes from \${before}% to \${now}%\`, isBad: now > 100});
      }
    });
    if (effects.length === 0) effects.push({text: 'Nobody gains or loses power'});
  }

  const side = (
    <div {...stylex.props(s.side)}>
      <div>
        <div {...stylex.props(s.big, out > 0 && s.stop)}>{out === 0 ? 'All on' : people(out)}</div>
        <p {...stylex.props(s.note)}>
          {out === 0 ? '12,400 customers have power' : 'customers without power since 2:21 PM'}
        </p>
      </div>

      {picked != null && (
        <section aria-live="polite" {...stylex.props(s.picked)}>
          <div {...stylex.props(s.pickedHead)}>
            <h2 {...stylex.props(s.sectionTitle)}>{picked}</h2>
            <span {...stylex.props(s.note)}>
              {switchName(picked)}, {closed[picked] ? 'closed' : 'open'}
            </span>
          </div>
          {reason != null ? (
            <div {...stylex.props(s.refused)}>
              <Icon icon={BanIcon} size="sm" color="inherit" style={{marginTop: 2}} />
              <span>
                {closed[picked] ? 'Cannot open. ' : 'Cannot close. '}
                {reason}
              </span>
            </div>
          ) : (
            <>
              <ul {...stylex.props(s.effects)}>
                {effects.map(effect => (
                  <li key={effect.text} {...stylex.props(effect.isBad === true && s.stop)}>
                    {effect.text}
                  </li>
                ))}
              </ul>
              <Button
                variant="primary"
                label={\`\${closed[picked] ? 'Open' : 'Close'} \${picked}\`}
                onClick={() => operate(picked)}
              />
            </>
          )}
        </section>
      )}

      {isNormal ? (
        <section>
          <h2 {...stylex.props(s.sectionTitle)}>Every feeder is back to normal</h2>
          <p {...stylex.props(s.note)}>Pick any switch on the diagram to see what moving it would do.</p>
        </section>
      ) : (
        <section>
          <h2 {...stylex.props(s.sectionTitle)}>{plan.title}</h2>
          <ol {...stylex.props(s.steps)}>
            {plan.moves.map((move, i) => {
              const isDone = closed[move.id] === move.close;
              const isNext = move === nextMove;
              return (
                <li key={move.id} {...stylex.props(s.step)}>
                  <span {...stylex.props(s.bullet, isNext && s.bulletNext, isDone && s.bulletDone)}>
                    {isDone ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : i + 1}
                  </span>
                  <span>
                    <span style={{display: 'block'}} {...stylex.props(s.stepName, isDone && s.stepDone)}>
                      {move.close ? (isDone ? 'Closed' : 'Close') : isDone ? 'Opened' : 'Open'} {move.id}
                    </span>
                    <span style={{display: 'block'}} {...stylex.props(s.note)}>
                      {move.why}
                    </span>
                  </span>
                  {isNext && (
                    <Button
                      size="sm"
                      variant={picked == null ? 'primary' : 'secondary'}
                      label={move.close ? 'Close' : 'Open'}
                      isDisabled={refusal(move.id, closed, hasFault) != null}
                      onClick={() => operate(move.id)}
                    />
                  )}
                </li>
              );
            })}
          </ol>
          {nextMove == null && overAtPeak.length === 0 && (
            <p {...stylex.props(s.note)} style={{marginTop: 8}}>
              This holds through the 6 PM peak.
            </p>
          )}
          {nextMove == null && !isPeak && overAtPeak.length > 0 && (
            <div {...stylex.props(s.after)}>
              <p {...stylex.props(s.note, s.warn)}>
                This holds for now. At the 6 PM peak {FEEDERS[overAtPeak[0]].name} would reach{' '}
                {load(peakLoads, overAtPeak[0])}% of its limit.
              </p>
              <Button
                size="sm"
                variant="secondary"
                label="Plan for the peak"
                onClick={() => setWhen('peak')}
              />
            </div>
          )}
        </section>
      )}

      {overloaded.length > 0 && (
        <p role="status" {...stylex.props(s.note, s.stop)}>
          {FEEDERS[overloaded[0]].name} {isPeak ? 'would be' : 'is'} at {load(loads, overloaded[0])}% of its limit
          {isPeak ? ' at 6 PM.' : '. Move some load off it.'}
        </p>
      )}

      {hasFault && (
        <section>
          <h2 {...stylex.props(s.sectionTitle)}>The fault</h2>
          <p {...stylex.props(s.note)} style={{marginBottom: 12}}>
            A tree is on the line at Cannery Row. Crew 6 is on site
            {isIsolated ? ' and it is safe to work.' : ' and waits for S4 to open.'}
          </p>
          <Button
            size="sm"
            variant="secondary"
            label="Crew has cleared it"
            isDisabled={!isIsolated}
            onClick={() => {
              setHasFault(false);
              setPicked(null);
              write('Crew 6 cleared the tree at Cannery Row');
            }}
          />
        </section>
      )}

      <section>
        <h2 {...stylex.props(s.sectionTitle)}>Log</h2>
        <ul {...stylex.props(s.steps)} style={{marginTop: 4}}>
          {log.map(entry => (
            <li key={entry.at} {...stylex.props(s.logRow)}>
              <span {...stylex.props(s.logTime)}>{clock(entry.at)}</span>
              <span>{entry.text}</span>
            </li>
          ))}
        </ul>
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
                <Heading level={1} maxLines={1} xstyle={s.title}>
                  Marlow substation
                </Heading>
              </div>
              <span {...stylex.props(s.note, s.headerWide)}>Load</span>
              <SegmentedControl label="Load shown" size="sm" value={when} onChange={setWhen}>
                <SegmentedControlItem value="now" label="Now" />
                <SegmentedControlItem value="peak" label="6 PM peak" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section {...stylex.props(s.panel)}>
                <Diagram
                  closed={closed}
                  source={source}
                  loads={loads}
                  hasFault={hasFault}
                  picked={picked}
                  nextId={nextMove?.id}
                  onPick={pick}
                />
                <div aria-hidden="true" {...stylex.props(s.legend)}>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="34" height="14">
                      <rect x="1.5" y="1.5" width="11" height="11" rx="2" fill="currentColor" stroke="currentColor" strokeWidth="2" />
                      <path d="M19 7h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Closed
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="34" height="14">
                      <rect x="1.5" y="1.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                      <path d="M19 12l11-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Open
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <svg width="28" height="14">
                      <path d="M2 7h26" stroke="currentColor" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
                    </svg>
                    No power
                  </span>
                  <span>A line takes the color of the feeder that supplies it</span>
                </div>
              </section>
              {!isDocked && (
                <section ref={sideRef} {...stylex.props(s.panel)}>
                  {side}
                </section>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={360} padding={5} hasDivider label="Outage and switching">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};