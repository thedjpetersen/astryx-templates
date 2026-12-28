var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Mobile Open House Router: see as many houses as Sunday allows.
 *
 * Frame, on a phone: a slim header, a map of the drive, then the stops in order.
 * Each stop has a bar on a shared clock from 11 to 3: the pale part is when the
 * house is open, the solid part is your visit. Drag a stop, or use the arrow
 * keys on its handle, and every arrival, bar, pin and warning is worked out
 * again. Best order tries every order there is. Tapping a house opens its
 * scorecard; Scores ranks them.
 *
 * Responsive contract:
 * - <900px: map 250px tall on top, list scrolls under it, house in a sheet.
 * - >=900px: the map fills the left, the list is a 480px column on the right,
 *   and the picked house sits over the map's lower corner.
 *
 * Container policy: map edge to edge, stops as rows. Only the house over the
 * desktop map is a card, because it floats.
 *
 * Color policy: cobalt is the accent, the route and a visit that fits. Ochre is
 * a short visit and red is a house you would miss.
 *
 * Fixture policy: invented town and houses. Sunday, July 19. No real map.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {GripVerticalIcon, HeartIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= HOUSES =============

interface Look {
  sky: string;
  wall: string;
  side: string;
  roof: string;
  door: string;
  shape: 'gable' | 'tall' | 'long' | 'flat';
}

interface House {
  id: string;
  street: string;
  price: number;
  beds: number;
  baths: number;
  size: number;
  /** Minutes after midnight. */
  opens: number;
  closes: number;
  /** Street corner on the map, in blocks. */
  at: [number, number];
  look: Look;
  says: string;
}

const clock = (hour: number, minute = 0) => (hour < 8 ? hour + 12 : hour) * 60 + minute;

const HOUSES: House[] = [
  {id: 'alder', street: '12 Alder Street', price: 685, beds: 3, baths: 2, size: 1640, opens: clock(11), closes: clock(12, 30), at: [1, 1], says: 'Brick front, new kitchen, small yard.', look: {sky: '#BFD9EA', wall: '#B5654A', side: '#96503A', roof: '#4A4550', door: '#E9C46A', shape: 'gable'}},
  {id: 'juniper', street: '340 Juniper Avenue', price: 599, beds: 2, baths: 1, size: 1180, opens: clock(11, 30), closes: clock(1), at: [3, 3], says: 'One floor, corner lot, needs a roof soon.', look: {sky: '#F3D9B8', wall: '#EFE6D2', side: '#D8CBB1', roof: '#8A5A3C', door: '#3E7C6F', shape: 'long'}},
  {id: 'cormorant', street: '77 Cormorant Drive', price: 742, beds: 4, baths: 2, size: 2050, opens: clock(11), closes: clock(12, 15), at: [7, 0], says: 'Big rooms, big yard, busy road behind.', look: {sky: '#CFE3D8', wall: '#5F7F8F', side: '#4A6674', roof: '#2F3A44', door: '#D9593D', shape: 'tall'}},
  {id: 'quince', street: '5 Quince Court', price: 655, beds: 3, baths: 2, size: 1510, opens: clock(12), closes: clock(1, 30), at: [5, 1], says: 'Quiet dead end street next to the park.', look: {sky: '#D9D3EC', wall: '#F2EFE8', side: '#D6D1C6', roof: '#5B6B4E', door: '#7A4C8A', shape: 'gable'}},
  {id: 'larkspur', street: '9 Larkspur Lane', price: 710, beds: 3, baths: 3, size: 1890, opens: clock(1), closes: clock(3), at: [6, 5], says: 'Built 2019, tall windows, no yard.', look: {sky: '#C4DDEB', wall: '#E4E2DE', side: '#B9B5AE', roof: '#3A3D42', door: '#C88B3A', shape: 'flat'}},
  {id: 'harbor', street: '218 Harbor View', price: 799, beds: 4, baths: 3, size: 2240, opens: clock(1), closes: clock(2, 15), at: [8, 3], says: 'You can see the water from upstairs.', look: {sky: '#F2CFC4', wall: '#D9A441', side: '#B98631', roof: '#54424A', door: '#2F5D7C', shape: 'tall'}},
];

const houseOf = (id: string) => HOUSES.find(house => house.id === id) ?? HOUSES[0];
const HOME: [number, number] = [0, 4];
const VISIT = 25;
/** Shorter than this is not worth stopping for. */
const LEAST = 10;

const time = (minute: number) => \`\${((Math.floor(minute / 60) + 11) % 12) + 1}:\${String(minute % 60).padStart(2, '0')}\`;
const span = (minutes: number) => (minutes >= 60 ? \`\${Math.floor(minutes / 60)} hr\${minutes % 60 ? \` \${minutes % 60} min\` : ''}\` : \`\${minutes} min\`);
const drive = (one: [number, number], two: [number, number]) => Math.round((Math.abs(one[0] - two[0]) + Math.abs(one[1] - two[1])) * 1.7 + 2);

// ============= THE PLAN =============

type Fit = 'good' | 'short' | 'missed';

interface Stop {
  house: House;
  /** Minutes in the car to get here. */
  car: number;
  arrive: number;
  start: number;
  leave: number;
  fit: Fit;
}

/** Drive, wait for the door to open, look around, go. A missed house costs no time inside. */
function planOf(order: string[], leaveHome: number): Stop[] {
  let now = leaveHome;
  let from = HOME;
  return order.map(id => {
    const house = houseOf(id);
    const car = drive(from, house.at);
    const arrive = now + car;
    const start = Math.max(arrive, house.opens);
    const inside = Math.min(VISIT, house.closes - start);
    const fit: Fit = inside >= VISIT ? 'good' : inside >= LEAST ? 'short' : 'missed';
    const leave = fit === 'missed' ? arrive : start + inside;
    now = leave;
    from = house.at;
    return {house, car, arrive, start, leave, fit};
  });
}

/** Most full visits first, then most visits, then home soonest. */
function bestOrder(ids: string[], leaveHome: number): string[] {
  let best = ids;
  let most = -Infinity;
  const go = (done: string[], rest: string[]) => {
    if (rest.length === 0) {
      const plan = planOf(done, leaveHome);
      const good = plan.filter(stop => stop.fit === 'good').length;
      const missed = plan.filter(stop => stop.fit === 'missed').length;
      const worth = good * 1000 - missed * 2000 - (plan[plan.length - 1]?.leave ?? 0) / 10;
      if (worth > most) {
        most = worth;
        best = done;
      }
      return;
    }
    rest.forEach((id, index) => go([...done, id], [...rest.slice(0, index), ...rest.slice(index + 1)]));
  };
  go([], ids);
  return best;
}

function noteFor(stop: Stop): string {
  const {house, arrive, start, fit} = stop;
  if (fit === 'missed') return arrive >= house.closes ? \`Closed at \${time(house.closes)}\` : \`Closes \${house.closes - start} min later\`;
  if (fit === 'short') return \`Only \${house.closes - start} min before it closes\`;
  return arrive < house.opens ? \`Wait \${house.opens - arrive} min for it to open\` : \`Stay until \${time(stop.leave)}\`;
}

const FIT_INK: Record<Fit, string> = {good: 'var(--color-accent)', short: 'var(--open-short)', missed: 'var(--open-missed)'};
const FIT_TEXT: Record<Fit, string> = {good: 'var(--color-text-secondary)', short: 'var(--open-short-text)', missed: 'var(--open-missed-text)'};

// ============= SCORES =============

const ASPECTS = ['Kitchen', 'Light', 'Quiet', 'Yard'] as const;
type Scores = Record<string, number[]>;

const FIRST_SCORES: Scores = {alder: [5, 3, 3, 2], juniper: [2, 4, 3, 4], cormorant: [3, 3, 1, 5], quince: [4, 4, 5, 3], larkspur: [4, 5, 3, 0], harbor: [3, 5, 4, 3]};
const mean = (scores: number[]) => scores.reduce((sum, score) => sum + score, 0) / scores.length;

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1E55C8, #8DB2FF)',
  '--color-text-accent': 'light-dark(#1E55C8, #9ABBFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #071C4A)',
  '--color-accent-muted': 'light-dark(#EAF0FC, #1D263A)',
  '--color-background-body': 'light-dark(#FFFFFF, #131416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131416)',
  '--color-text-secondary': 'light-dark(#5C636D, #A6ACB5)',
  '--open-short': 'light-dark(#D8920C, #EDB546)',
  '--open-missed': 'light-dark(#C8382C, #F07E74)',
  '--open-short-text': 'light-dark(#7F5700, #EDC162)',
  '--open-missed-text': 'light-dark(#B02A1F, #F6958C)',
  '--open-window': 'light-dark(#CFDDF8, #2B3B5E)',
  '--open-track': 'light-dark(#EFF1F4, #202327)',
  '--open-land': 'light-dark(#EDEAE3, #1D2023)',
  '--open-built': 'light-dark(#E0DCD2, #272B2F)',
  '--open-street': 'light-dark(#FFFFFF, #34393F)',
  '--open-avenue': 'light-dark(#FBE7B4, #4B4534)',
  '--open-park': 'light-dark(#C7E0BC, #22362A)',
  '--open-tree': 'light-dark(#A9CD9B, #2E4A38)',
  '--open-water': 'light-dark(#B4D6EC, #1B3345)',
  '--open-ink': 'light-dark(#6E6A60, #9BA2AA)',
  '--open-line': 'light-dark(#1E55C8, #7FA8FF)',
  '--open-shade': 'light-dark(rgba(0, 0, 0, 0), rgba(10, 12, 20, 0.28))',
} as CSSProperties;

const WIDE = '@media (min-width: 900px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [WIDE]: 'minmax(0, 1fr) 480px'}, gridTemplateRows: {default: 'auto 250px minmax(0, 1fr)', [WIDE]: 'auto minmax(0, 1fr)'}, overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, paddingInline: {default: 16, [WIDE]: 20}, gridColumn: {default: '1', [WIDE]: '2'}},
  title: {fontSize: 17, lineHeight: '22px', letterSpacing: '-0.01em'},
  words: {marginInlineEnd: 'auto', minWidth: 0},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- map ----
  mapBox: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--open-land)', gridColumn: '1', gridRow: {default: '2', [WIDE]: '1 / 3'}},
  map: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', fontFamily: 'inherit', userSelect: 'none', overflow: 'visible'},
  pin: {cursor: 'pointer'},
  float: {display: {default: 'none', [WIDE]: 'block'}, position: 'absolute', insetBlockEnd: 20, insetInlineStart: 20, width: 'min(660px, calc(100% - 40px))', padding: 18, boxSizing: 'border-box', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)'},

  // ---- list ----
  list: {display: 'flex', flexDirection: 'column', minHeight: 0, gridColumn: {default: '1', [WIDE]: '2'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none', paddingInline: {default: 16, [WIDE]: 20}, paddingBlockEnd: 24},
  sum: {display: 'flex', alignItems: 'center', gap: 12, paddingBlockStart: 14, paddingBlockEnd: 10},
  hero: {fontSize: 21, lineHeight: '27px', letterSpacing: '-0.015em', fontWeight: 680},
  hold: {flexShrink: 0},
  leave: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, lineHeight: '20px', marginBlockEnd: 6, marginInlineStart: -4},
  leaveTime: {minWidth: 112, textAlign: 'center'},
  strong: {fontWeight: 650},
  hours: {position: 'relative', height: 20, marginInlineStart: 66, marginInlineEnd: 40, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  hour: (left: string) => ({position: 'absolute', insetInlineStart: left, transform: 'translateX(-50%)'}),
  stops: {margin: 0, padding: 0, listStyle: 'none'},
  stop: (shift: string) => ({position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 40px', alignItems: 'center', height: 88, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', transform: \`translateY(\${shift})\`}),
  stopMove: {transitionProperty: 'transform', transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  stopHeld: {zIndex: 2, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)', borderRadius: 14},
  stopButton: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', columnGap: 14, alignItems: 'center', height: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 15, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 10, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  thumb: {position: 'relative', width: 52, height: 52},
  number: (color: string) => ({position: 'absolute', insetBlockStart: -5, insetInlineEnd: -6, display: 'grid', placeItems: 'center', width: 21, height: 21, borderRadius: 11, fontSize: 13, lineHeight: '13px', fontWeight: 700, backgroundColor: color, color: 'var(--color-on-accent)', boxShadow: '0 0 0 2px var(--color-background-surface)'}),
  line: {display: 'flex', justifyContent: 'space-between', gap: 8, whiteSpace: 'nowrap'},
  lineTwo: {fontSize: 13, lineHeight: '18px'},
  cut: {overflow: 'hidden', textOverflow: 'ellipsis'},
  ink: (color: string) => ({color}),
  track: {position: 'relative', display: 'block', height: 10, marginBlockStart: 6, borderRadius: 5, backgroundColor: 'var(--open-track)'},
  part: (left: string, width: string, color: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: left, width, borderRadius: 5, backgroundColor: color, transitionProperty: 'left, width, inset-inline-start', transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'}}),
  miss: (left: string) => ({position: 'absolute', insetBlockStart: -3, insetInlineStart: left, width: 3, height: 16, marginInlineStart: -1, borderRadius: 2, backgroundColor: 'var(--open-missed)'}),
  handle: {display: 'grid', placeItems: 'center', justifySelf: 'end', width: 36, height: 56, padding: 0, borderWidth: 0, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'var(--color-text-secondary)', cursor: 'grab', touchAction: 'none', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  skipped: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, color: 'var(--color-text-secondary)'},

  // ---- house ----
  house: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', '@media (min-width: 1180px)': 'minmax(0, 1fr) minmax(0, 1fr)'}, columnGap: 24, rowGap: 14, alignItems: 'center'},
  houseHalf: {display: 'grid', gap: 12},
  houseTop: {display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', gap: 14, alignItems: 'center'},
  houseName: {fontSize: 19, lineHeight: '24px', letterSpacing: '-0.01em'},
  art: {display: 'block', borderRadius: 14},
  para: {margin: 0, fontSize: 14, lineHeight: '20px'},
  scores: {display: 'grid', rowGap: 2},
  score: {display: 'grid', gridTemplateColumns: '66px minmax(0, 1fr)', alignItems: 'center', fontSize: 14, lineHeight: '20px'},
  pips: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 0},
  pip: {display: 'grid', alignItems: 'center', height: 32, paddingInline: 2, paddingBlock: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  pipBar: {display: 'block', height: 10, borderRadius: 5, backgroundColor: 'var(--open-track)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},
  foot: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8},

  // ---- ranking ----
  rank: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', width: '100%', minHeight: 88, padding: 0, borderWidth: 0, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 15, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  bars: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBlockStart: 5, fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)'},
  barTrack: {display: 'block', height: 5, marginBlockStart: 2, borderRadius: 3, backgroundColor: 'var(--open-track)', overflow: 'hidden'},
  barFill: (width: string) => ({display: 'block', height: 5, width, borderRadius: 3, backgroundColor: 'var(--color-accent)'}),
  big: {fontSize: 24, lineHeight: '28px', fontWeight: 650, letterSpacing: '-0.02em', textAlign: 'end'},
  loved: {display: 'inline-flex', verticalAlign: '-2px', marginInlineStart: 6, color: 'var(--open-missed)'},
});

// ============= PICTURES =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.500 13.200 14 6.500l7.500 6.700M8.800 12v9.500h10.400V12" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 21.500v-4.700" stroke="var(--color-on-accent)" strokeWidth="2.600" strokeLinecap="round" />
    </svg>
  );
}

/** A small painted house, one of four shapes. */
function HouseArt({look, width, height}: {look: Look; width: number; height: number}) {
  const {sky, wall, side, roof, door, shape} = look;
  const pane = '#F7E3A6';
  return (
    <svg width={width} height={height} viewBox={width > height ? '0 0 112 92' : '10 0 92 92'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.art)}>
      <rect width="112" height="92" fill={sky} />
      <circle cx="90" cy="20" r="8" fill="#FFF6DC" opacity="0.9" />
      <circle cx="18" cy="62" r="13" fill="#7FA479" />
      <circle cx="98" cy="66" r="10" fill="#6E956B" />
      <rect y="72" width="112" height="20" fill="#93B585" />
      {shape === 'gable' && (
        <>
          <rect x="32" y="42" width="48" height="34" fill={wall} />
          <path d="M26 44 56 20 86 44Z" fill={roof} />
          <rect x="68" y="20" width="7" height="14" fill={side} />
          <rect x="38" y="50" width="11" height="11" rx="1" fill={pane} />
          <rect x="63" y="50" width="11" height="11" rx="1" fill={pane} />
          <circle cx="56" cy="36" r="4" fill={pane} />
          <rect x="51" y="56" width="10" height="20" rx="1" fill={door} />
        </>
      )}
      {shape === 'tall' && (
        <>
          <rect x="34" y="30" width="30" height="46" fill={wall} />
          <rect x="64" y="46" width="22" height="30" fill={side} />
          <path d="M30 32 49 14 68 32Z" fill={roof} />
          <path d="M62 47 75 37 90 47Z" fill={roof} />
          {[38, 51].map(x => (
            <rect key={x} x={x} y="36" width="9" height="11" rx="1" fill={pane} />
          ))}
          <rect x="70" y="54" width="10" height="9" rx="1" fill={pane} />
          <rect x="38" y="54" width="9" height="10" rx="1" fill={pane} />
          <rect x="51" y="57" width="9" height="19" rx="1" fill={door} />
        </>
      )}
      {shape === 'long' && (
        <>
          <rect x="24" y="48" width="64" height="28" fill={wall} />
          <path d="M18 50 32 32h48l14 18Z" fill={roof} />
          <rect x="66" y="26" width="7" height="12" fill={side} />
          <rect x="30" y="55" width="14" height="10" rx="1" fill={pane} />
          <rect x="66" y="55" width="15" height="10" rx="1" fill={pane} />
          <rect x="51" y="56" width="9" height="20" rx="1" fill={door} />
        </>
      )}
      {shape === 'flat' && (
        <>
          <rect x="28" y="38" width="40" height="38" fill={wall} />
          <rect x="62" y="50" width="26" height="26" fill={side} />
          <rect x="24" y="34" width="48" height="5" fill={roof} />
          <rect x="60" y="47" width="32" height="4" fill={roof} />
          <rect x="33" y="44" width="28" height="11" rx="1" fill={pane} />
          <rect x="68" y="56" width="14" height="13" rx="1" fill={pane} />
          <rect x="44" y="60" width="9" height="16" rx="1" fill={door} />
        </>
      )}
      <path d="M50 76h12l6 16H44Z" fill="#E3D9C6" />
      <rect width="112" height="92" fill="var(--open-shade)" />
    </svg>
  );
}

// ============= MAP =============

const BLOCK = 46;
const TILT = -11;

function onMap([x, y]: [number, number]): [number, number] {
  return [x * BLOCK, y * BLOCK];
}

/** Along the street, then around the corner. */
function streets(from: [number, number], to: [number, number]): string {
  const [ax, ay] = onMap(from);
  const [bx, by] = onMap(to);
  if (ax === bx || ay === by) return \`M\${ax} \${ay}L\${bx} \${by}\`;
  const bend = 9;
  const right = Math.sign(bx - ax);
  const down = Math.sign(by - ay);
  return \`M\${ax} \${ay}H\${bx - right * bend}Q\${bx} \${ay} \${bx} \${ay + down * bend}V\${by}\`;
}

const TREES: [number, number][] = [[150, 154], [166, 170], [153, 187], [194, 150], [206, 167], [216, 196], [180, 210], [160, 218], [202, 216]];

const TOWN = (
  <g>
    <defs>
      <pattern id="open-town" width={BLOCK * 3} height={BLOCK * 3} patternUnits="userSpaceOnUse">
        <rect width={BLOCK * 3} height={BLOCK * 3} fill="var(--open-land)" />
        {[[7, 7, 12, 14], [23, 7, 15, 9], [23, 20, 8, 17], [7, 26, 12, 12], [34, 26, 6, 12], [53, 8, 20, 10], [77, 8, 9, 22], [53, 23, 9, 14], [66, 27, 7, 10], [100, 7, 9, 12], [113, 7, 18, 15], [100, 24, 14, 14], [119, 27, 12, 10], [8, 54, 25, 9], [8, 68, 9, 16], [21, 69, 17, 14], [54, 53, 10, 30], [69, 54, 16, 12], [70, 71, 14, 12], [101, 54, 13, 12], [118, 53, 12, 20], [101, 71, 12, 13], [7, 100, 13, 13], [24, 100, 14, 21], [8, 118, 11, 13], [54, 100, 31, 11], [54, 116, 12, 15], [71, 117, 14, 14], [101, 101, 11, 29], [117, 100, 14, 12], [117, 117, 14, 13]].map(([x, y, wide, tall]) => (
          <rect key={\`\${x},\${y}\`} x={x} y={y} width={wide} height={tall} rx="1.500" fill="var(--open-built)" />
        ))}
        {[0, 1, 2, 3].map(line => (
          <g key={line}>
            <rect x={line * BLOCK - 2.5} width="5" height={BLOCK * 3} fill="var(--open-street)" />
            <rect y={line * BLOCK - 2.5} height="5" width={BLOCK * 3} fill="var(--open-street)" />
          </g>
        ))}
      </pattern>
    </defs>
    <rect x="-1380" y="-1380" width="3220" height="3220" fill="url(#open-town)" />
    <rect x={BLOCK * 3 + 2.5} y={BLOCK * 3 + 2.5} width={BLOCK * 2 - 5} height={BLOCK * 2 - 5} rx="6" fill="var(--open-park)" />
    <path d={\`M\${BLOCK * 3 + 6} \${BLOCK * 4 + 22}q24 -30 44 -8t38 -22\`} fill="none" stroke="var(--open-street)" strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" />
    {TREES.map(([x, y]) => (
      <circle key={\`\${x},\${y}\`} cx={x} cy={y} r="5.500" fill="var(--open-tree)" />
    ))}
    <rect x={BLOCK * -3 + 2.5} y={BLOCK * 6 + 2.5} width={BLOCK * 3 - 5} height={BLOCK - 5} rx="6" fill="var(--open-park)" />
    <path d="M-1400 -40V-52L-60 -74Q200 -78 500 -70L1900 -50V-40L500 -58Q200 -66 -60 -62Z" fill="var(--open-avenue)" />
    <path d="M-1400 520Q-300 330 60 352T520 268Q640 210 700 60T1500 -700V1900H-1400Z" fill="var(--open-water)" />
  </g>
);

interface TownMapProps {
  isWide: boolean;
  plan: Stop[];
  picked: string | null;
  onPick: (id: string) => void;
}

function TownMap({isWide, plan, picked, onPick}: TownMapProps) {
  const [homeX, homeY] = onMap(HOME);
  const ordered = plan.map((stop, index) => ({stop, index})).sort((one, two) => Number(one.stop.house.id === picked) - Number(two.stop.house.id === picked));
  return (
    <svg viewBox="-36 -74 442 316" preserveAspectRatio={isWide ? 'xMidYMin meet' : 'xMidYMid meet'} role="group" aria-label="Map of the drive" {...stylex.props(s.map)}>
      <g transform={\`rotate(\${TILT} 184 115)\`}>
        {TOWN}
        {['var(--color-background-surface)', 'var(--open-line)'].map((color, layer) => (
          <g key={color} fill="none" stroke={color} strokeWidth={layer ? 4.5 : 8.5} strokeLinecap="round" strokeLinejoin="round">
            {plan.map((stop, index) => (
              <path key={stop.house.id} d={streets(index === 0 ? HOME : plan[index - 1].house.at, stop.house.at)} strokeDasharray={layer && stop.fit === 'missed' ? '1 8' : undefined} />
            ))}
          </g>
        ))}
        <g transform={\`translate(\${homeX} \${homeY}) rotate(\${-TILT})\`}>
          <circle r="12" fill="var(--color-text-primary)" stroke="var(--color-background-surface)" strokeWidth="2.500" />
          <path d="M-5.500 0 0 -5 5.500 0M-3.800 -1.200V5H3.800V-1.200" fill="none" stroke="var(--color-background-surface)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {ordered.map(({stop, index}) => {
          const [x, y] = onMap(stop.house.at);
          const isOn = stop.house.id === picked;
          return (
            <g key={stop.house.id} transform={\`translate(\${x} \${y}) rotate(\${-TILT}) scale(\${isOn ? 1.3 : 1})\`} role="button" aria-label={\`Stop \${index + 1}, \${stop.house.street}\`} onClick={() => onPick(stop.house.id)} {...stylex.props(s.pin)}>
              <ellipse cy="1" rx="6" ry="2.500" fill="#000000" opacity="0.22" />
              <path d="M0 1C-4 -6 -13 -10 -13 -20a13 13 0 0 1 26 0C13 -10 4 -6 0 1Z" fill={FIT_INK[stop.fit]} stroke="var(--color-background-surface)" strokeWidth="2.200" />
              <text y="-15" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-on-accent)">
                {index + 1}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ============= PAGE =============

const FROM = clock(11);
const TO = clock(3);
const ROW = 88;
const at = (minute: number) => \`\${(Math.max(0, Math.min(1, (minute - FROM) / (TO - FROM))) * 100).toFixed(2)}%\`;
const wide = (from: number, to: number) => \`\${(Math.max(0, (Math.min(TO, to) - Math.max(FROM, from)) / (TO - FROM)) * 100).toFixed(2)}%\`;

interface Drag {
  id: string;
  from: number;
  startY: number;
  moved: number;
}

export default function MobileOpenHouseRouter() {
  const isWide = useMediaQuery('(min-width: 900px)', false);
  const [order, setOrder] = useState(HOUSES.map(house => house.id));
  const [skipped, setSkipped] = useState<string[]>([]);
  const [leaveHome, setLeaveHome] = useState(clock(10, 50));
  const [scores, setScores] = useState(FIRST_SCORES);
  const [loved, setLoved] = useState(['quince']);
  const [tab, setTab] = useState('route');
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const grabbed = useRef<Drag | null>(null);

  const target = drag ? Math.max(0, Math.min(order.length - 1, drag.from + Math.round(drag.moved / ROW))) : 0;
  const moved = (id: string, to: number) => {
    const rest = order.filter(one => one !== id);
    return [...rest.slice(0, to), id, ...rest.slice(to)];
  };
  // While a stop is held, everything already shows where it would land.
  const shown = drag ? moved(drag.id, target) : order;
  const plan = planOf(shown, leaveHome);
  const best = bestOrder(order, leaveHome);
  const isBest = best.join() === shown.join();
  const seen = plan.filter(stop => stop.fit !== 'missed').length;
  const inCar = plan.reduce((sum, stop) => sum + stop.car, 0);
  const done = plan[plan.length - 1]?.leave ?? leaveHome;

  const grab = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    grabbed.current = {id, from: order.indexOf(id), startY: event.clientY, moved: 0};
    setDrag(grabbed.current);
  };
  const pull = (event: PointerEvent) => {
    if (!grabbed.current) return;
    grabbed.current = {...grabbed.current, moved: event.clientY - grabbed.current.startY};
    setDrag(grabbed.current);
  };
  const drop = () => {
    if (drag) setOrder(shown);
    grabbed.current = null;
    setDrag(null);
  };
  const onKey = (event: KeyboardEvent, id: string) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    setOrder(moved(id, Math.max(0, Math.min(order.length - 1, order.indexOf(id) + step))));
  };

  const cardId = picked ?? (isWide ? 'quince' : null);
  const card = cardId ? houseOf(cardId) : null;
  const cardStop = card ? plan.find(stop => stop.house.id === card.id) : undefined;
  const isSkipped = card !== null && skipped.includes(card.id);

  const setSkip = (id: string) => {
    if (skipped.includes(id)) {
      setSkipped(skipped.filter(one => one !== id));
      setOrder([...order, id]);
    } else {
      setSkipped([...skipped, id]);
      setOrder(order.filter(one => one !== id));
    }
  };

  const house = card && (
    <div {...stylex.props(s.house)}>
      <div {...stylex.props(s.houseHalf)}>
        <div {...stylex.props(s.houseTop)}>
          <HouseArt look={card.look} width={112} height={92} />
          <div>
            <Heading level={2} xstyle={s.houseName}>
              {card.street}
            </Heading>
            <p {...stylex.props(s.para)}>
              <span {...stylex.props(s.strong)}>\${card.price},000</span>
            </p>
            <p {...stylex.props(s.small)}>
              {card.beds} bed, {card.baths} bath, {card.size.toLocaleString('en-US')} sq ft
            </p>
          </div>
        </div>
        <p {...stylex.props(s.para)}>
          {card.says} Open {time(card.opens)} to {time(card.closes)}
          {cardStop ? (cardStop.fit === 'missed' ? ', and you would miss it.' : \`, you get there at \${time(cardStop.arrive)}.\`) : '.'}
        </p>
      </div>
      <div {...stylex.props(s.houseHalf)}>
        <div {...stylex.props(s.scores)}>
          {ASPECTS.map((aspect, index) => (
            <div key={aspect} role="group" aria-label={\`\${aspect}, \${scores[card.id][index]} of 5\`} {...stylex.props(s.score)}>
              {aspect}
              <div {...stylex.props(s.pips)}>
                {[1, 2, 3, 4, 5].map(value => (
                  <button
                    key={value}
                    type="button"
                    aria-label={\`\${aspect} \${value} of 5\`}
                    aria-pressed={scores[card.id][index] === value}
                    onClick={() => setScores({...scores, [card.id]: scores[card.id].map((score, place) => (place === index ? (score === value ? value - 1 : value) : score))})}
                    {...stylex.props(s.pip)}>
                    <span {...stylex.props(s.pipBar, scores[card.id][index] >= value && s.pipOn)} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div {...stylex.props(s.foot)}>
          <Button label={isSkipped ? 'Add it back' : 'Skip this one'} variant="secondary" size="lg" width="100%" isDisabled={!isSkipped && order.length === 1} onClick={() => setSkip(card.id)} />
          <Button label={loved.includes(card.id) ? 'Favorite' : 'Add to favorites'} icon={<Icon icon={HeartIcon} size="sm" color="inherit" fill={loved.includes(card.id) ? 'currentColor' : 'none'} />} variant={loved.includes(card.id) ? 'primary' : 'secondary'} size="lg" width="100%" onClick={() => setLoved(loved.includes(card.id) ? loved.filter(id => id !== card.id) : [...loved, card.id])} />
        </div>
      </div>
    </div>
  );

  const heart = (id: string) =>
    loved.includes(id) ? (
      <span role="img" aria-label="Favorite" {...stylex.props(s.loved)}>
        <Icon icon={HeartIcon} size="xsm" color="inherit" fill="currentColor" />
      </span>
    ) : null;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <header {...stylex.props(s.header)}>
        <Mark />
        <div {...stylex.props(s.words)}>
          <Heading level={1} xstyle={s.title}>
            Open houses
          </Heading>
          <p {...stylex.props(s.small)}>Sunday, July 19</p>
        </div>
        <SegmentedControl label="View" value={tab} onChange={setTab}>
          <SegmentedControlItem value="route" label="Route" />
          <SegmentedControlItem value="scores" label="Scores" />
        </SegmentedControl>
      </header>

      <div {...stylex.props(s.mapBox)}>
        <TownMap isWide={isWide} plan={plan} picked={cardId} onPick={setPicked} />
        {isWide && card && <aside aria-label={card.street} {...stylex.props(s.float)}>{house}</aside>}
      </div>

      <main {...stylex.props(s.list)}>
        <div {...stylex.props(s.scroll)}>
          {tab === 'route' ? (
            <>
              <div {...stylex.props(s.sum)}>
                <div aria-live="polite" {...stylex.props(s.words)}>
                  <Heading level={2} xstyle={s.hero}>
                    {seen === plan.length ? (plan.length === 1 ? 'You can see it' : \`You can see all \${plan.length}\`) : \`You can see \${seen} of \${plan.length}\`}
                  </Heading>
                  <p {...stylex.props(s.small)}>
                    Done at {time(done)}, {span(inCar)} in the car
                  </p>
                </div>
                <span {...stylex.props(s.hold)}>
                  <Button label={isBest ? 'Best order' : 'Find best order'} variant="primary" isDisabled={isBest} onClick={() => setOrder(best)} />
                </span>
              </div>
              <div {...stylex.props(s.leave)}>
                <IconButton label="Leave 5 minutes earlier" icon={<Icon icon={MinusIcon} size="sm" />} variant="ghost" size="sm" isDisabled={leaveHome <= clock(10, 30)} onClick={() => setLeaveHome(leaveHome - 5)} />
                <span {...stylex.props(s.leaveTime)}>
                  Leave at <span {...stylex.props(s.strong)}>{time(leaveHome)}</span>
                </span>
                <IconButton label="Leave 5 minutes later" icon={<Icon icon={PlusIcon} size="sm" />} variant="ghost" size="sm" isDisabled={leaveHome >= clock(12, 30)} onClick={() => setLeaveHome(leaveHome + 5)} />
              </div>
              <div aria-hidden="true" {...stylex.props(s.hours)}>
                {[11, 12, 1, 2, 3].map(hour => (
                  <span key={hour} {...stylex.props(s.hour(at(clock(hour))))}>
                    {hour}
                  </span>
                ))}
              </div>
              <ol {...stylex.props(s.stops)}>
                {order.map((id, index) => {
                  const place = shown.indexOf(id);
                  const stop = plan[place];
                  const isHeld = drag?.id === id;
                  const shift = isHeld ? (drag?.moved ?? 0) : (place - index) * ROW;
                  return (
                    <li key={id} {...stylex.props(s.stop(\`\${shift}px\`), drag !== null && !isHeld && s.stopMove, isHeld && s.stopHeld)}>
                      <button type="button" onClick={() => setPicked(id)} {...stylex.props(s.stopButton)}>
                        <span {...stylex.props(s.thumb)}>
                          <HouseArt look={stop.house.look} width={52} height={52} />
                          <span {...stylex.props(s.number(FIT_INK[stop.fit]))}>{place + 1}</span>
                        </span>
                        <span style={{minWidth: 0}}>
                          <span {...stylex.props(s.line)}>
                            <span {...stylex.props(s.strong, s.cut)}>
                              {stop.house.street}
                              {heart(id)}
                            </span>
                            <span {...stylex.props(s.strong, s.ink(stop.fit === 'good' ? 'var(--color-text-primary)' : FIT_TEXT[stop.fit]))}>{time(stop.arrive)}</span>
                          </span>
                          <span {...stylex.props(s.line, s.lineTwo, s.ink(FIT_TEXT[stop.fit]))}>
                            <span {...stylex.props(s.cut)}>{noteFor(stop)}</span>
                            <span {...stylex.props(s.ink('var(--color-text-secondary)'))}>{stop.car} min drive</span>
                          </span>
                          <span aria-hidden="true" {...stylex.props(s.track)}>
                            <span {...stylex.props(s.part(at(stop.house.opens), wide(stop.house.opens, stop.house.closes), 'var(--open-window)'))} />
                            {stop.fit === 'missed' ? <span {...stylex.props(s.miss(at(stop.arrive)))} /> : <span {...stylex.props(s.part(at(stop.start), wide(stop.start, stop.leave), FIT_INK[stop.fit]))} />}
                          </span>
                        </span>
                      </button>
                      <button type="button" aria-label={\`Move \${stop.house.street}, stop \${place + 1}. Use the arrow keys or drag.\`} onPointerDown={event => grab(event, id)} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop} onKeyDown={event => onKey(event, id)} {...stylex.props(s.handle)}>
                        <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
                      </button>
                    </li>
                  );
                })}
              </ol>
              {skipped.map(id => (
                <div key={id} {...stylex.props(s.skipped)}>
                  Skipping {houseOf(id).street}
                  <Button label="Add back" aria-label={\`Add back \${houseOf(id).street}\`} variant="secondary" size="sm" onClick={() => setSkip(id)} />
                </div>
              ))}
            </>
          ) : (
            <>
              <div {...stylex.props(s.sum)}>
                <div>
                  <Heading level={2} xstyle={s.hero}>
                    {[...HOUSES].sort((one, two) => mean(scores[two.id]) - mean(scores[one.id]))[0].street} is ahead
                  </Heading>
                  <p {...stylex.props(s.small)}>Your scores so far, out of 5</p>
                </div>
              </div>
              {[...HOUSES]
                .sort((one, two) => mean(scores[two.id]) - mean(scores[one.id]))
                .map(one => (
                  <button key={one.id} type="button" onClick={() => setPicked(one.id)} {...stylex.props(s.rank)}>
                    <HouseArt look={one.look} width={52} height={52} />
                    <span style={{minWidth: 0}}>
                      <span {...stylex.props(s.line)}>
                        <span {...stylex.props(s.strong, s.cut)}>
                          {one.street}
                          {heart(one.id)}
                        </span>
                      </span>
                      <span {...stylex.props(s.bars)}>
                        {ASPECTS.map((aspect, index) => (
                          <span key={aspect}>
                            {aspect}
                            <span {...stylex.props(s.barTrack)}>
                              <span {...stylex.props(s.barFill(\`\${scores[one.id][index] * 20}%\`))} />
                            </span>
                          </span>
                        ))}
                      </span>
                    </span>
                    <span>
                      <span {...stylex.props(s.big)} style={{display: 'block'}}>
                        {mean(scores[one.id]).toFixed(1)}
                      </span>
                      <span {...stylex.props(s.small)}>\${one.price}k</span>
                    </span>
                  </button>
                ))}
            </>
          )}
        </div>
      </main>

      {!isWide && (
        <BottomSheet label={card?.street ?? 'House'} isOpen={picked !== null} onOpenChange={isOpen => !isOpen && setPicked(null)} style={PALETTE}>
          {house}
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};