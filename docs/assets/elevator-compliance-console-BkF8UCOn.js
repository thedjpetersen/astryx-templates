var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Elevator Compliance Console: which of our elevators may run, and until when?
 *
 * Frame: LayoutHeader (mark, owner, tally) | LayoutContent: every building drawn
 * as a skyline with its elevator shafts, then a year of test dates | LayoutPanel
 * end 372: the picked elevator, what the city wants, its shaft and its faults.
 *
 * One list of elevators drives everything. A test is good for a year, then has
 * 60 days of grace, then the elevator may not run. Logging a test or finishing a
 * repair step moves the car's color, the bar, the headline and the tally at once.
 *
 * Responsive contract:
 * - >=1120px: skyline and dates left, elevator right.
 * - <1120px: the elevator opens in a bottom sheet when picked.
 * - <640px: the skyline shrinks to fit, short names; bars drop under the names.
 *
 * Container policy: one drawing, one list of bars, one column of facts.
 *
 * Color policy: green runs, ochre is due soon, orange is late, red is stopped.
 * The accent is the same green family and marks actions and the selection.
 *
 * Fixture policy: invented owner and buildings, counted from June 3, 2026.
 */

import {useCallback, useEffect, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon} from 'lucide-react';

// ============= DATES, as days from June 3, 2026 =============

const MONTHS: [string, number][] = [['Jan', 31], ['Feb', 28], ['Mar', 31], ['Apr', 30], ['May', 31], ['Jun', 30], ['Jul', 31], ['Aug', 31], ['Sep', 30], ['Oct', 31], ['Nov', 30], ['Dec', 31]];
const TODAY_IN_YEAR = 154;
const YEAR = 365;
const GRACE = 60;
const SOON = 90;

function dateOf(offset: number): string {
  let day = TODAY_IN_YEAR + offset;
  let year = 2026;
  while (day < 1) {
    day += YEAR;
    year -= 1;
  }
  while (day > YEAR) {
    day -= YEAR;
    year += 1;
  }
  let month = 0;
  while (day > MONTHS[month][1]) {
    day -= MONTHS[month][1];
    month += 1;
  }
  return \`\${MONTHS[month][0]} \${day}\${year === 2026 ? '' : \`, \${year}\`}\`;
}

function days(count: number): string {
  return count === 1 ? '1 day' : \`\${count} days\`;
}

// ============= BUILDINGS =============

interface Building {
  id: string;
  name: string;
  short: string;
  floors: number;
  hasNo13?: boolean;
}

const BUILDINGS: Building[] = [
  {id: 'harrow', name: 'Harrow House', short: 'Harrow', floors: 14, hasNo13: true},
  {id: 'wexford', name: 'Wexford Tower', short: 'Wexford', floors: 34},
  {id: 'canal', name: 'Canal Works', short: 'Canal', floors: 5},
  {id: 'bright', name: '9 Bright Street', short: 'Bright', floors: 9},
  {id: 'alder', name: 'Alder Court', short: 'Alder', floors: 7},
  {id: 'plaza', name: 'Marlowe Plaza', short: 'Plaza', floors: 22},
];

/** Harrow House jumps from 12 to 14, so its fourteenth story is labeled 15. */
function floorName(building: Building, floor: number): string {
  return floor === 1 ? 'Lobby' : \`Floor \${building.hasNo13 && floor > 12 ? floor + 1 : floor}\`;
}

interface Fault {
  id: string;
  floor: number;
  what: string;
  when: number;
  isFixed: boolean;
}

interface Elevator {
  id: string;
  building: string;
  code: string;
  name: string;
  kind: string;
  holds: string;
  number: string;
  tester: string;
  /** Story the car is standing at. */
  at: number;
  /** Day the yearly test runs out. */
  due: number;
  /** Repair steps finished, for an elevator the city has stopped. */
  step: number | null;
  faults: Fault[];
}

const STEPS = ['Replace the brake pads', 'Pass a new test', 'Send proof to the city'];
const STEP_ACTIONS = ['Log the brake repair', 'Log the passed test', 'Send proof to the city'];
const FIX_BY = 45;

type Row = [building: string, code: string, name: string, at: number, due: number, faults?: [number, string, number, boolean][]];

const ROWS: Row[] = [
  ['harrow', 'A', 'Harrow A', 6, 212],
  ['harrow', 'B', 'Harrow B', 11, 41, [[9, 'Door reopened four times', -2, false], [4, 'Stopped an inch above the floor', -31, true]]],
  ['harrow', 'C', 'Harrow C', 1, -96, [[8, 'Brake slipped under full load', -36, false], [8, 'Car drifted down one inch', -44, false], [2, 'Call button stuck', -80, true]]],
  ['wexford', '1', 'Wexford 1', 22, 148, [[31, 'Stopped between floors for 6 minutes', -12, true]]],
  ['wexford', '2', 'Wexford 2', 4, 300],
  ['wexford', '3', 'Wexford 3', 30, 121],
  ['wexford', '4', 'Wexford 4', 15, 260, [[17, 'Fan failed', -5, false]]],
  ['wexford', 'S', 'Wexford service', 9, 74, [[34, 'Door edge sensor dirty', -9, false]]],
  ['canal', 'P', 'Canal passenger', 3, 190],
  ['canal', 'F', 'Canal freight', 2, 18, [[5, 'Gate would not latch', -6, false], [1, 'Overload bell rang', -19, true]]],
  ['bright', '1', 'Bright 1', 7, 244],
  ['bright', '2', 'Bright 2', 5, -22, [[9, 'Emergency phone gave no answer', -24, false]]],
  ['alder', '1', 'Alder 1', 2, 133],
  ['alder', '2', 'Alder 2', 6, 322],
  ['plaza', '1', 'Plaza 1', 19, 176, [[12, 'Lights flickered', -40, true]]],
  ['plaza', '2', 'Plaza 2', 1, 281],
  ['plaza', '3', 'Plaza 3', 13, 108],
];

const TESTERS = ['Mercy Okafor', 'Lars Dahl', 'Ines Cardoso'];

const FIRST_ELEVATORS: Elevator[] = ROWS.map(([building, code, name, at, due, faults = []], index) => ({
  id: \`\${building}-\${code}\`,
  building, code, name, at, due,
  kind: code === 'F' ? 'Freight' : code === 'S' ? 'Service' : 'Passenger',
  holds: code === 'F' ? '8,000 lb' : code === 'S' ? '4,500 lb' : '3,500 lb',
  number: \`1P\${10451 + index * 11}\`,
  tester: TESTERS[index % 3],
  step: building === 'harrow' && code === 'C' ? 0 : null,
  faults: faults.map(([floor, what, when, isFixed], place) => ({id: \`\${building}-\${code}-\${place}\`, floor, what, when, isFixed})),
}));

function buildingOf(elevator: Elevator): Building {
  return BUILDINGS.find(one => one.id === elevator.building) ?? BUILDINGS[0];
}

type State = 'good' | 'soon' | 'late' | 'stopped';

function stateOf(elevator: Elevator): State {
  if (elevator.step !== null || elevator.due + GRACE < 0) return 'stopped';
  if (elevator.due < 0) return 'late';
  return elevator.due <= SOON ? 'soon' : 'good';
}

const INK: Record<State, string> = {good: 'var(--lift-good)', soon: 'var(--lift-soon)', late: 'var(--lift-late)', stopped: 'var(--lift-stop)'};
const INK_TEXT: Record<State, string> = {good: 'var(--lift-good-text)', soon: 'var(--lift-soon-text)', late: 'var(--lift-late-text)', stopped: 'var(--lift-stop-text)'};
const STATE_WORD: Record<State, string> = {good: 'Good to run', soon: 'Test due soon', late: 'Test is late', stopped: 'Stopped by the city'};

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

function headlineFor(tally: Record<State, number>): string {
  const plural = (count: number, one: string, many: string) => \`\${WORDS[count] ?? count} \${count === 1 ? one : many}\`;
  if (tally.stopped && tally.late) return \`\${plural(tally.stopped, 'elevator is', 'elevators are')} stopped and \${plural(tally.late, 'test is', 'tests are').toLowerCase()} late\`;
  if (tally.stopped) return \`\${plural(tally.stopped, 'elevator is', 'elevators are')} stopped\`;
  if (tally.late) return \`\${plural(tally.late, 'test is', 'tests are')} late\`;
  if (tally.soon) return \`Every elevator can run, \${plural(tally.soon, 'test is', 'tests are').toLowerCase()} due soon\`;
  return 'Every elevator is up to date';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1C6B3A, #6CC78E)',
  '--color-text-accent': 'light-dark(#1C6B3A, #7FD29D)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06240F)',
  '--color-accent-muted': 'light-dark(#E8F2EB, #1C2C22)',
  '--color-background-body': 'light-dark(#FFFFFF, #131514)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131514)',
  '--color-text-secondary': 'light-dark(#5B635E, #A5ADA8)',
  '--lift-sky': 'light-dark(#F1F4F2, #191D1B)',
  '--lift-wall': 'light-dark(#D3DAD6, #323A36)',
  '--lift-wall-on': 'light-dark(#C2CCC6, #3E4843)',
  '--lift-shaft': 'light-dark(#FFFFFF, #101211)',
  '--lift-floor': 'light-dark(#E3E8E5, #262C29)',
  '--lift-cable': 'light-dark(#A7B0AB, #56605A)',
  '--lift-ground': 'light-dark(#A4ADA8, #4B544F)',
  '--lift-good': 'light-dark(#3C9A62, #55B27B)',
  '--lift-soon': 'light-dark(#E0A616, #EBBB45)',
  '--lift-late': 'light-dark(#E36F1E, #F28E48)',
  '--lift-stop': 'light-dark(#C93434, #EF6C66)',
  '--lift-good-text': 'light-dark(#1C6B3A, #7FD29D)',
  '--lift-soon-text': 'light-dark(#7D5A00, #EBC05A)',
  '--lift-late-text': 'light-dark(#A5470A, #F7A269)',
  '--lift-stop-text': 'light-dark(#B32626, #F78A84)',
  '--lift-good-soft': 'light-dark(#CBE4D4, #24412F)',
} as CSSProperties;

const NO_END = '@media (max-width: 1119px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, minHeight: 36},
  words: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tally: {display: {default: 'flex', [PHONE]: 'none'}, columnGap: 18, fontSize: 14, lineHeight: '20px'},
  tallyOne: {display: 'flex', alignItems: 'center', columnGap: 7, whiteSpace: 'nowrap'},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  ink: (color: string) => ({backgroundColor: color}),

  main: {paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: {default: 24, [PHONE]: 18}, paddingBlockEnd: 32, maxWidth: 1180, marginInline: 'auto'},
  hero: {fontSize: {default: 27, [PHONE]: 23}, lineHeight: {default: '34px', [PHONE]: '29px'}, letterSpacing: '-0.015em', fontWeight: 650, textWrap: 'balance'},
  skyline: {position: 'relative', marginBlockStart: 14, borderRadius: 16, overflow: 'hidden', backgroundColor: 'var(--lift-sky)'},
  svg: {display: 'block', fontFamily: 'inherit', userSelect: 'none'},
  shaft: {cursor: 'pointer', outline: 'none', '--lift-focus': {default: '0', ':focus-visible': '1', ':hover': '0.45'}},
  focusRing: {opacity: 'var(--lift-focus)'},
  glide: {transitionProperty: 'fill', transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},

  listHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 8, marginBlockStart: 22},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  grid: {position: 'relative', marginBlockStart: 6},
  axis: {position: 'relative', height: 26, marginInlineStart: {default: 178, [PHONE]: 0}, marginInlineEnd: {default: 118, [PHONE]: 0}, fontSize: 13, color: 'var(--color-text-secondary)'},
  tick: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: 4, whiteSpace: 'nowrap'}),
  lines: {display: {default: 'block', [PHONE]: 'none'}, position: 'absolute', insetBlockStart: 26, insetBlockEnd: 0, insetInlineStart: {default: 178, [PHONE]: 0}, insetInlineEnd: {default: 118, [PHONE]: 0}, pointerEvents: 'none'},
  line: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 1, backgroundColor: 'var(--color-border)'}),
  today: (left: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)', zIndex: 2}),
  todayWord: {color: 'var(--color-text-primary)', fontWeight: 600, transform: 'translateX(-50%)'},
  rows: {position: 'relative', margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '178px minmax(0, 1fr) 118px', [PHONE]: 'minmax(0, 1fr) auto'},
    rowGap: 6,
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 42, [PHONE]: 58},
    paddingBlock: {default: 0, [PHONE]: 8},
    paddingInline: 0,
    borderWidth: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', [PHONE]: 'transparent'}},
  rowName: {fontWeight: 600, paddingInlineStart: {default: 10, [PHONE]: 0}, whiteSpace: 'nowrap'},
  rowDue: {textAlign: 'end', paddingInlineEnd: {default: 10, [PHONE]: 0}, whiteSpace: 'nowrap'},
  textInk: (color: string) => ({color}),
  track: {position: 'relative', height: 14, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: '2'}, overflow: 'hidden'},
  part: (left: string, width: string, paint: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width, backgroundColor: paint}),
  hatch: {backgroundImage: 'repeating-linear-gradient(135deg, var(--lift-late) 0 3px, var(--color-background-body) 3px 7px)'},
  trackToday: (left: string) => ({display: {default: 'none', [PHONE]: 'block'}, position: 'absolute', insetBlock: 0, insetInlineStart: left, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)'}),
  partEnd: {borderStartEndRadius: 4, borderEndEndRadius: 4},

  side: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24, paddingInline: {default: 24, [NO_END]: 4}, paddingBlock: {default: 22, [NO_END]: 4}},
  name: {fontSize: 21, lineHeight: '27px', letterSpacing: '-0.01em'},
  verdict: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  legend: {marginBlockStart: 12},
  body: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px'},
  action: {marginBlockStart: 14, display: 'grid', gap: 8},
  undo: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 14, lineHeight: '20px'},
  steps: {margin: 0, marginBlockStart: 14, padding: 0, listStyle: 'none', display: 'grid', gap: 0},
  step: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 38, fontSize: 14, lineHeight: '20px', position: 'relative'},
  stepLine: {position: 'absolute', insetInlineStart: 11, insetBlockStart: 30, height: 17, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  stepDot: {display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 12, fontSize: 13, fontWeight: 600, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', color: 'var(--color-text-secondary)', boxSizing: 'border-box'},
  stepDone: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  stepNow: {borderColor: 'var(--color-text-primary)', color: 'var(--color-text-primary)'},
  stepNowWord: {fontWeight: 600},
  stepLater: {color: 'var(--color-text-secondary)'},
  facts: {margin: 0, marginBlockStart: 4},
  fact: {display: 'flex', justifyContent: 'space-between', gap: 12, paddingBlock: 8, borderBottomWidth: {default: 1, ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  factName: {color: 'var(--color-text-secondary)'},
  figure: {margin: 0, textAlign: 'end'},
  faultBox: {display: 'grid', gridTemplateColumns: '74px minmax(0, 1fr)', columnGap: 14, marginBlockStart: 10},
  faults: {margin: 0, padding: 0, listStyle: 'none'},
  fault: {paddingBlockEnd: 12, marginBlockEnd: 12, borderBottomWidth: {default: 1, ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  faultFixed: {color: 'var(--color-text-secondary)'},
  faultEnd: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 28},
  fixed: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, color: 'var(--color-text-accent)'},
});

// ============= SKYLINE =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <rect x="7.500" y="5.500" width="13" height="17" rx="2.500" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" />
      <path d="m11.200 12.500 2.800-3 2.800 3M11.200 15.500l2.800 3 2.800-3" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

interface CarProps {
  x: number;
  y: number;
  width: number;
  height: number;
  state: State;
}

/** The car itself: two doors, or a cross when it may not move. */
function Car({x, y, width, height, state}: CarProps) {
  const pad = Math.min(3.5, width * 0.22);
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={Math.min(3, width / 4)} fill={INK[state]} {...stylex.props(s.glide)} />
      {state === 'stopped' ? (
        <path d={\`M\${x + pad} \${y + pad}L\${x + width - pad} \${y + height - pad}M\${x + width - pad} \${y + pad}L\${x + pad} \${y + height - pad}\`} stroke="var(--lift-shaft)" strokeWidth={width > 12 ? 2.2 : 1.6} strokeLinecap="round" />
      ) : (
        <path d={\`M\${x + width / 2} \${y + 2.5}V\${y + height - 2.5}\`} stroke="var(--lift-shaft)" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
      )}
    </g>
  );
}

interface SkylineProps {
  elevators: Elevator[];
  picked: string;
  onPick: (id: string) => void;
}

const UNIT = {shaft: 26, gap: 8, pad: 14, between: 40};

function Skyline({elevators, picked, onPick}: SkylineProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const inset = isTight ? 12 : 30;
  const total = BUILDINGS.reduce((sum, building) => {
    const count = elevators.filter(one => one.building === building.id).length;
    return sum + count * UNIT.shaft + (count - 1) * UNIT.gap + UNIT.pad * 2;
  }, UNIT.between * (BUILDINGS.length - 1));
  const scale = Math.min(1.12, Math.max(0.1, (width - inset * 2) / total));
  const story = isTight ? 6.2 : 9.2;
  const top = isTight ? 26 : 30;
  const ground = top + 34 * story + 8;
  const height = ground + (isTight ? 46 : 52);
  const shaft = UNIT.shaft * scale;
  const pad = UNIT.pad * scale;

  let cursor = (width - total * scale) / 2;

  const onKey = (event: KeyboardEvent, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPick(id);
    }
  };

  return (
    <div ref={attach} {...stylex.props(s.skyline)}>
      <svg width="100%" height={height} role="group" aria-label="Every elevator, by building" {...stylex.props(s.svg)}>
        <rect x="0" y={ground} width="100%" height={height - ground} fill="var(--color-background-body)" />
        <rect x="0" y={ground} width="100%" height="2" fill="var(--lift-ground)" />
        {width > 0 &&
          BUILDINGS.map(building => {
            const cars = elevators.filter(one => one.building === building.id);
            const wide = cars.length * shaft + (cars.length - 1) * UNIT.gap * scale + pad * 2;
            const left = cursor;
            cursor += wide + UNIT.between * scale;
            const tall = building.floors * story + 8;
            const roof = ground - tall;
            const isHere = cars.some(one => one.id === picked);
            return (
              <g key={building.id}>
                <rect x={left + wide * 0.32} y={roof - (isTight ? 5 : 9)} width={wide * 0.36} height="12" rx="2" fill={isHere ? 'var(--lift-wall-on)' : 'var(--lift-wall)'} />
                <path d={\`M\${left} \${ground}V\${roof + 5}q0 -5 5 -5H\${left + wide - 5}q5 0 5 5V\${ground}Z\`} fill={isHere ? 'var(--lift-wall-on)' : 'var(--lift-wall)'} />
                {cars.map((car, index) => {
                  const x = left + pad + index * (shaft + UNIT.gap * scale);
                  const carTall = Math.max(story * 1.7, isTight ? 11 : 17);
                  const y = ground - 1 - (car.at - 1) * story - carTall;
                  const state = stateOf(car);
                  const isOn = car.id === picked;
                  return (
                    <g key={car.id} role="button" tabIndex={0} aria-pressed={isOn} aria-label={\`\${car.name}, \${STATE_WORD[state].toLowerCase()}\`} onClick={() => onPick(car.id)} onKeyDown={event => onKey(event, car.id)} {...stylex.props(s.shaft)}>
                      <rect x={x - 4 * scale} y={roof} width={shaft + 8 * scale} height={tall + 24} fill="transparent" />
                      <rect x={x} y={roof + 6} width={shaft} height={tall - 6} fill="var(--lift-shaft)" />
                      {!isTight && Array.from({length: building.floors - 1}, (_, floor) => <rect key={floor} x={x} y={ground - (floor + 1) * story - 0.5} width={shaft} height="1" fill="var(--lift-floor)" />)}
                      <path d={\`M\${x + shaft / 2} \${roof + 6}V\${y}\`} stroke="var(--lift-cable)" strokeWidth={isTight ? 1 : 1.5} />
                      <Car x={x + 3 * scale} y={y} width={shaft - 6 * scale} height={carTall} state={state} />
                      <rect x={x - 1.5} y={roof + 4.5} width={shaft + 3} height={tall - 3} rx="2" fill="none" stroke="var(--color-text-primary)" strokeWidth="2.500" {...stylex.props(!isOn && s.focusRing)} />
                      <text x={x + shaft / 2} y={ground + 17} textAnchor="middle" fontSize={isTight ? 12 : 13} fontWeight={isOn ? 700 : 400} fill={isOn ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
                        {car.code}
                      </text>
                    </g>
                  );
                })}
                <text x={left + wide / 2} y={ground + (isTight ? 35 : 39)} textAnchor="middle" fontSize={isTight ? 12 : 14} fontWeight="600" fill="var(--color-text-primary)">
                  {scale < 0.95 ? building.short : building.name}
                </text>
              </g>
            );
          })}
      </svg>
    </div>
  );
}

// ============= A YEAR OF DATES =============

const FROM = -110;
const TO = 370;

function at(day: number): string {
  return \`\${(Math.max(0, Math.min(1, (day - FROM) / (TO - FROM))) * 100).toFixed(2)}%\`;
}

function span(from: number, to: number): string {
  return \`\${(Math.max(0, (Math.min(TO, to) - Math.max(FROM, from)) / (TO - FROM)) * 100).toFixed(2)}%\`;
}

const TICKS: [string, number][] = [['Mar', -94], ['Aug', 59], ['Oct', 120], ['Dec', 181], ['Feb', 243], ['Apr', 302]];

function dueWords(elevator: Elevator): string {
  const state = stateOf(elevator);
  if (state === 'stopped') return 'Stopped';
  if (state === 'late') return \`\${days(-elevator.due)} late\`;
  if (state === 'soon') return \`In \${days(elevator.due)}\`;
  return dateOf(elevator.due);
}

function YearBar({elevator}: {elevator: Elevator}) {
  const {due} = elevator;
  const isStopped = stateOf(elevator) === 'stopped';
  return (
    <span aria-hidden="true" {...stylex.props(s.track)}>
      {due - SOON > FROM && <span {...stylex.props(s.part(at(FROM), span(FROM, due - SOON), 'var(--lift-good)'))} />}
      <span {...stylex.props(s.part(at(due - SOON), span(due - SOON, due), 'var(--lift-soon)'))} />
      <span {...stylex.props(s.part(at(due), span(due, due + GRACE), 'transparent'), s.hatch, !isStopped && s.partEnd)} />
      {isStopped && <span {...stylex.props(s.part(at(due + GRACE), span(due + GRACE, FIX_BY), 'var(--lift-stop)'), s.partEnd)} />}
      <span {...stylex.props(s.trackToday(at(0)))} />
    </span>
  );
}

// ============= ONE ELEVATOR =============

function ShaftView({elevator}: {elevator: Elevator}) {
  const building = buildingOf(elevator);
  const tall = 210;
  const story = (tall - 8) / building.floors;
  const Y = (floor: number) => tall - 4 - (floor - 0.5) * story;
  const carTall = Math.max(16, story * 1.1);
  const state = stateOf(elevator);
  const top = floorName(building, building.floors).replace('Floor ', '');
  const open = elevator.faults.filter(fault => !fault.isFixed);
  const marked = [...new Set(open.map(fault => fault.floor))];
  const carY = Math.max(4, Math.min(tall - 4 - carTall, Y(elevator.at) - carTall / 2));
  return (
    <svg width="74" height={tall} viewBox={\`0 0 74 \${tall}\`} role="img" aria-label={\`Car at \${floorName(building, elevator.at).toLowerCase()} of \${building.floors} stories\`} {...stylex.props(s.svg)}>
      <rect x="26" y="0" width="34" height={tall} rx="5" fill="var(--lift-wall)" />
      <rect x="31" y="4" width="24" height={tall - 8} rx="2" fill="var(--lift-shaft)" />
      {Array.from({length: building.floors - 1}, (_, floor) => (
        <rect key={floor} x="31" y={tall - 4 - (floor + 1) * story - 0.5} width="24" height="1" fill="var(--lift-floor)" />
      ))}
      <path d={\`M43 4V\${carY}\`} stroke="var(--lift-cable)" strokeWidth="1.500" />
      <Car x={34} y={carY} width={18} height={carTall} state={state} />
      {marked.map(floor => (
        <g key={floor}>
          <text x="20" y={Y(floor) + 4.5} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--lift-stop-text)">
            {floor === 1 ? 'L' : floorName(building, floor).replace('Floor ', '')}
          </text>
          <path d={\`M23.500 \${Y(floor)}H31\`} stroke="var(--lift-stop)" strokeWidth="2" />
          <path d={\`M66 \${Y(floor)}m-4 0 7 -4.500v9Z\`} fill="var(--lift-stop)" />
        </g>
      ))}
      {!marked.some(floor => building.floors - floor < 14 / story) && (
        <text x="20" y="14" textAnchor="end" fontSize="12" fill="var(--color-text-secondary)">
          {top}
        </text>
      )}
      {!marked.some(floor => floor - 1 < 14 / story) && (
        <text x="20" y={tall - 4} textAnchor="end" fontSize="12" fill="var(--color-text-secondary)">
          L
        </text>
      )}
    </svg>
  );
}

function explain(elevator: Elevator): string {
  const state = stateOf(elevator);
  if (state === 'stopped') return \`The brake slipped in April and the car failed its test. Finish these by \${dateOf(FIX_BY)}, or the city adds a $5,000 fine.\`;
  if (state === 'late') return \`The test ran out \${dateOf(elevator.due)}. It may keep running until \${dateOf(elevator.due + GRACE)}, then it has to stop.\`;
  if (state === 'soon') return \`Test it by \${dateOf(elevator.due)}. After that there are 60 days before it has to stop.\`;
  return \`The last test is good until \${dateOf(elevator.due)}.\`;
}

interface DetailProps {
  elevator: Elevator;
  undo: string | null;
  onAdvance: () => void;
  onFix: (fault: string) => void;
  onUndo: () => void;
}

function Detail({elevator, undo, onAdvance, onFix, onUndo}: DetailProps) {
  const state = stateOf(elevator);
  const building = buildingOf(elevator);
  const step = elevator.step;
  return (
    <div {...stylex.props(s.side)}>
      <section>
        <Heading level={2} xstyle={s.name}>
          {elevator.name}
        </Heading>
        <p {...stylex.props(s.verdict, s.textInk(INK_TEXT[state]))}>{STATE_WORD[state]}</p>
        <p {...stylex.props(s.body)}>{explain(elevator)}</p>
        {step !== null && (
          <ol {...stylex.props(s.steps)}>
            {STEPS.map((words, index) => (
              <li key={words} aria-current={index === step ? 'step' : undefined} {...stylex.props(s.step)}>
                <span {...stylex.props(s.stepDot, index < step && s.stepDone, index === step && s.stepNow)}>{index < step ? <Icon icon={CheckIcon} size="xsm" color="inherit" /> : index + 1}</span>
                <span {...stylex.props(index === step && s.stepNowWord, index > step && s.stepLater)}>{words}</span>
                {index < STEPS.length - 1 && <span aria-hidden="true" {...stylex.props(s.stepLine)} />}
              </li>
            ))}
          </ol>
        )}
        <div {...stylex.props(s.action)}>
          {undo ? (
            <div role="status" {...stylex.props(s.undo)}>
              {undo}
              <Button label="Undo" variant="secondary" size="sm" onClick={onUndo} />
            </div>
          ) : null}
          {(step !== null || elevator.due < YEAR) && <Button label={step !== null ? STEP_ACTIONS[step] : 'Log a passed test'} variant={state === 'good' ? 'secondary' : 'primary'} size="lg" width="100%" onClick={onAdvance} />}
        </div>
      </section>

      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Faults
        </Heading>
        <div {...stylex.props(s.faultBox)}>
          <ShaftView elevator={elevator} />
          {elevator.faults.length === 0 ? (
            <p {...stylex.props(s.small)}>None in the last 90 days.</p>
          ) : (
            <ul {...stylex.props(s.faults)}>
              {elevator.faults.map(fault => (
                <li key={fault.id} {...stylex.props(s.fault, fault.isFixed && s.faultFixed)}>
                  {fault.what}
                  <div {...stylex.props(s.faultEnd)}>
                    <span {...stylex.props(s.small)}>
                      {floorName(building, fault.floor)}, {dateOf(fault.when)}
                    </span>
                    {fault.isFixed ? (
                      <span {...stylex.props(s.fixed)}>
                        <Icon icon={CheckIcon} size="xsm" color="inherit" />
                        Fixed
                      </span>
                    ) : (
                      <Button label="Mark fixed" aria-label={\`Mark fixed: \${fault.what}\`} variant="secondary" size="sm" onClick={() => onFix(fault.id)} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Details
        </Heading>
        <dl {...stylex.props(s.facts)}>
          {[
            ['Building', \`\${building.name}, \${building.floors} stories\`],
            ['Type', \`\${elevator.kind}, holds \${elevator.holds}\`],
            ['City number', elevator.number],
            ['Tested by', elevator.tester],
            ['Last test', dateOf(elevator.due - YEAR)],
          ].map(([name, value]) => (
            <div key={name} {...stylex.props(s.fact)}>
              <dt {...stylex.props(s.factName)}>{name}</dt>
              <dd {...stylex.props(s.figure)}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

// ============= PAGE =============

const STATES: State[] = ['good', 'soon', 'late', 'stopped'];
const TALLY_WORD: Record<State, string> = {good: 'good', soon: 'due soon', late: 'late', stopped: 'stopped'};

export default function ElevatorComplianceConsole() {
  const hasEnd = useMediaQuery('(min-width: 1120px)', true);
  const [elevators, setElevators] = useState(FIRST_ELEVATORS);
  const [picked, setPicked] = useState('harrow-C');
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState('work');
  const [last, setLast] = useState<{id: string; words: string; before: Elevator[]} | null>(null);

  const chosen = elevators.find(one => one.id === picked) ?? elevators[0];
  const tally: Record<State, number> = {good: 0, soon: 0, late: 0, stopped: 0};
  for (const one of elevators) tally[stateOf(one)] += 1;
  const work = elevators.filter(one => stateOf(one) !== 'good');
  const shown = [...(filter === 'work' ? work : elevators)].sort((one, two) => one.due - two.due);

  const pick = (id: string) => {
    setPicked(id);
    setIsOpen(true);
  };

  const change = (id: string, words: string, next: (elevator: Elevator) => Elevator) => {
    setLast({id, words, before: elevators});
    setElevators(elevators.map(one => (one.id === id ? next(one) : one)));
  };

  const advance = () => {
    const {step} = chosen;
    if (step === null) {
      change(chosen.id, 'Test logged.', one => ({...one, due: YEAR}));
      return;
    }
    const isLast = step === STEPS.length - 1;
    change(chosen.id, isLast ? 'Proof sent. It can run again.' : \`\${STEPS[step]}: done.\`, one => ({
      ...one,
      step: isLast ? null : step + 1,
      due: isLast ? YEAR : one.due,
      faults: step === 0 ? one.faults.map(fault => ({...fault, isFixed: true})) : one.faults,
    }));
  };

  const detail = (
    <Detail
      elevator={chosen}
      undo={last?.id === chosen.id ? last.words : null}
      onAdvance={advance}
      onFix={fault => change(chosen.id, 'Marked fixed.', one => ({...one, faults: one.faults.map(each => (each.id === fault ? {...each, isFixed: true} : each))}))}
      onUndo={() => {
        if (last) setElevators(last.before);
        setLast(null);
      }}
    />
  );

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
                  Elevators
                </Heading>
                <span {...stylex.props(s.note)}>Marlowe Property Group</span>
              </div>
              <div {...stylex.props(s.tally)}>
                {STATES.map(state => (
                  <span key={state} {...stylex.props(s.tallyOne)}>
                    <span aria-hidden="true" {...stylex.props(s.swatch, s.ink(INK[state]))} />
                    {tally[state]} {TALLY_WORD[state]}
                  </span>
                ))}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Elevators">
            <div {...stylex.props(s.main)}>
              <Heading level={2} xstyle={s.hero}>
                {headlineFor(tally)}
              </Heading>
              <Skyline elevators={elevators} picked={chosen.id} onPick={pick} />

              <div {...stylex.props(s.listHead)}>
                <Heading level={2} xstyle={s.sideTitle}>
                  When each test runs out
                </Heading>
                <SegmentedControl label="Which elevators" size="sm" value={filter} onChange={setFilter}>
                  <SegmentedControlItem value="work" label={\`Needs work \${work.length}\`} />
                  <SegmentedControlItem value="all" label={\`All \${elevators.length}\`} />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.grid)}>
                <div aria-hidden="true" {...stylex.props(s.axis)}>
                  {TICKS.map(([month, day]) => (
                    <span key={month} {...stylex.props(s.tick(at(day)))}>
                      {month}
                    </span>
                  ))}
                  <span {...stylex.props(s.tick(at(0)), s.todayWord)}>Today</span>
                </div>
                <div aria-hidden="true" {...stylex.props(s.lines)}>
                  {TICKS.map(([month, day]) => (
                    <span key={month} {...stylex.props(s.line(at(day)))} />
                  ))}
                  {shown.length > 0 && <span {...stylex.props(s.today(at(0)))} />}
                </div>
                <ul {...stylex.props(s.rows)}>
                  {shown.map(one => (
                    <li key={one.id}>
                      <button type="button" aria-pressed={one.id === chosen.id} onClick={() => pick(one.id)} {...stylex.props(s.row, one.id === chosen.id && s.rowOn)}>
                        <span {...stylex.props(s.rowName)}>{one.name}</span>
                        <YearBar elevator={one} />
                        <span {...stylex.props(s.rowDue, s.textInk(stateOf(one) === 'good' ? 'var(--color-text-secondary)' : INK_TEXT[stateOf(one)]))}>{dueWords(one)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {shown.length === 0 && <p {...stylex.props(s.body)}>Nothing is due in the next 90 days.</p>}
              </div>
              {shown.length > 0 && <p {...stylex.props(s.small, s.legend)}>Yellow is the last 90 days before a test runs out. Stripes are the 60 days it may run without one.</p>}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={372} padding={0} label={chosen.name}>
              {detail}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!hasEnd && (
        <BottomSheet label={chosen.name} isOpen={isOpen} onOpenChange={setIsOpen} height="tall" style={PALETTE}>
          {detail}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};