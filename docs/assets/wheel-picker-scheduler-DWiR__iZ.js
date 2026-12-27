var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Overlap: pick a time by feel and see everyone's clock move with it.
 *
 * Frame: picker column 448 | everyone's day (fill). Four drums set the day,
 * hour, minute and half of the day. Each city's band shows its own night,
 * edges of the day and working hours, and one marker crosses all of them.
 * Turning a drum slides the marker; dragging the marker turns the drums.
 *
 * Drums: a real cylinder (each row is placed on it with rotateX), one spring
 * that starts from the release speed, taps on a row, wheel, and arrow keys.
 * Rolling the hour past 11 flips AM and PM, like a clock would.
 *
 * Responsive contract:
 *   >=1200px  picker beside the bands
 *   <1200px   one scroll, picker first, the invite button stays at the bottom
 *
 * Fixture policy: fixed week in June 2026 and fixed summer offsets.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CalendarPlusIcon, MoonIcon, SunIcon, SunriseIcon, CalendarXIcon, type LucideIcon} from 'lucide-react';

// ============= DATA =============

const DAY = 1440;
/** Day 0 is Thursday, June 25, 2026. */
const DAYS = Array.from({length: 14}, (_, i) => {
  const weekday = (4 + i) % 7;
  const date = 25 + i;
  return {
    short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday],
    long: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday],
    date: date > 30 ? \`Jul \${date - 30}\` : \`Jun \${date}\`,
  };
});
const dayAt = (index: number) => DAYS[((index % 7) + 7) % 7];

interface Person {
  id: string;
  name: string;
  city: string;
  /** Minutes ahead of the organizer in San Francisco. */
  ahead: number;
  tint: string;
  /** Busy times as [day, start, end, title] in the organizer's clock. */
  busy: Array<[day: number, start: number, end: number, title: string]>;
}

const PEOPLE: Person[] = [
  {id: 'you', name: 'Maya (you)', city: 'San Francisco', ahead: 0, tint: '#D6482F', busy: [[0, 600, 660, 'Team sync'], [1, 540, 600, 'Hiring review'], [4, 480, 540, 'Planning']]},
  {id: 'andre', name: 'Andre Okafor', city: 'New York', ahead: 180, tint: '#2C6E9B', busy: [[0, 540, 585, 'Lunch talk'], [1, 480, 510, 'Dentist']]},
  {id: 'sofia', name: 'Sofia Ruiz', city: 'Madrid', ahead: 540, tint: '#2F7D55', busy: [[0, 360, 420, 'Studio visit'], [5, 420, 480, 'Workshop']]},
  {id: 'priya', name: 'Priya Nair', city: 'Bengaluru', ahead: 750, tint: '#8A4FB3', busy: [[1, 420, 450, 'School pickup']]},
];

type Status = 'work' | 'edge' | 'night' | 'busy' | 'weekend';
const STATUS: Record<Status, {label: string; icon: LucideIcon; score: number}> = {
  work: {label: 'Working hours', icon: SunIcon, score: 3},
  edge: {label: 'Early or late', icon: SunriseIcon, score: 1},
  night: {label: 'Asleep', icon: MoonIcon, score: -4},
  busy: {label: 'Busy', icon: CalendarXIcon, score: -3},
  weekend: {label: 'Weekend', icon: MoonIcon, score: -3},
};

interface Meeting {
  day: number;
  start: number;
  length: number;
  title: string;
}

const mod = (value: number, size: number) => ((value % size) + size) % size;
const clock = (minutes: number) => {
  const m = mod(minutes, DAY);
  const hour = Math.floor(m / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(m % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
};
/** The kind of hour it is, on a person's own clock. */
const hourKind = (local: number): Status => {
  const m = mod(local, DAY);
  if (m >= 540 && m < 1080) return 'work';
  if ((m >= 420 && m < 540) || (m >= 1080 && m < 1320)) return 'edge';
  return 'night';
};

function busyWith(person: Person, day: number, start: number, length: number, booked: Meeting[]) {
  const all = [...person.busy, ...booked.map(item => [item.day, item.start, item.start + item.length, item.title] as [number, number, number, string])];
  return all.find(([d, from, to]) => d === day && start < to && start + length > from)?.[3];
}

function statusOf(person: Person, day: number, start: number, length: number, booked: Meeting[]): Status {
  if (busyWith(person, day, start, length, booked)) return 'busy';
  const local = start + person.ahead;
  const weekday = dayAt(day + Math.floor(local / DAY)).short;
  if (weekday === 'Sat' || weekday === 'Sun') return 'weekend';
  const first = hourKind(local);
  const last = hourKind(local + length - 1);
  if (first === 'night' || last === 'night') return 'night';
  return first === 'edge' || last === 'edge' ? 'edge' : 'work';
}

function bestTimes(day: number, length: number, booked: Meeting[]) {
  const all = [];
  for (let start = 300; start <= 1260; start += 30) {
    const states = PEOPLE.map(person => statusOf(person, day, start, length, booked));
    all.push({start, score: states.reduce((sum, state) => sum + STATUS[state].score, 0), good: states.filter(state => state === 'work' || state === 'edge').length});
  }
  all.sort((a, b) => b.score - a.score || a.start - b.start);
  const picks: typeof all = [];
  for (const slot of all) {
    if (picks.length < 3 && slot.good >= 3 && picks.every(pick => Math.abs(pick.start - slot.start) >= 60)) picks.push(slot);
  }
  return picks.sort((a, b) => a.start - b.start);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const NARROW = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 639px)';

const palette = {
  '--over': 'light-dark(#C93F26, #FF8A70)',
  '--over-on': 'light-dark(#FFFFFF, #300B03)',
  '--over-soft': 'light-dark(#FBE6E0, #3B211B)',
  '--sun': 'light-dark(#FFCB52, #D9A02B)',
  '--dawn': 'light-dark(#FFE8B5, #6B5528)',
  '--night': 'light-dark(#39407F, #272C5C)',
  '--night-ink': 'light-dark(#C9CEF7, #8F97DA)',
  '--busy-line': 'light-dark(#14171C, #F4F5F7)',
} as CSSProperties;

const draw = stylex.keyframes({from: {strokeDashoffset: 60}, to: {strokeDashoffset: 0}});
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'translateY(0)'}});

const s = stylex.create({
  page: {
    display: {default: 'grid', [NARROW]: 'flex'},
    flexDirection: 'column',
    gridTemplateColumns: {default: '448px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    height: '100dvh',
    overflowY: {default: 'hidden', [NARROW]: 'auto'},
    overflowX: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  picker: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    minHeight: 0,
    boxSizing: 'border-box',
    padding: {default: 28, [PHONE]: 16},
    backgroundColor: 'var(--color-background-surface)',
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    overflowY: {default: 'auto', [NARROW]: 'visible'},
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginBottom: {default: 28, [PHONE]: 16}},
  mark: {display: 'block', width: 30, height: 30},
  brandName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.1875rem', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.02em'},
  readout: {margin: 0, marginTop: {default: 28, [PHONE]: 20}, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2.25rem', [PHONE]: '2rem'}, lineHeight: '42px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  secondary: {fontSize: '0.9375rem', lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  heading: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', lineHeight: '24px', fontWeight: 600},

  // ---- drums ----
  drums: {position: 'relative', flexShrink: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(0, 0.8fr) minmax(0, 0.8fr) minmax(0, 0.9fr)', height: 236, marginBlock: 16, borderRadius: 24, backgroundColor: 'var(--color-background-muted)', boxShadow: 'inset 0 0 0 1px var(--color-border), inset 0 14px 24px -18px rgba(10, 16, 30, 0.45), inset 0 -14px 24px -18px rgba(10, 16, 30, 0.45)', overflow: 'hidden', paddingInline: 8},
  lens: {position: 'absolute', insetInline: 8, top: 96, height: 44, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low), 0 0 0 1px var(--color-border)'},
  drum: {
    position: 'relative',
    height: '100%',
    touchAction: 'none',
    cursor: {default: 'grab', ':active': 'grabbing'},
    userSelect: 'none',
    WebkitUserSelect: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
    borderRadius: 16,
  },
  drumWindow: {position: 'absolute', inset: 0, perspective: 760, maskImage: 'linear-gradient(to bottom, transparent, #000 26%, #000 74%, transparent)'},
  axle: {position: 'absolute', insetInline: 0, top: '50%', height: 0, transformStyle: 'preserve-3d'},
  rowText: {position: 'absolute', insetInline: 0, top: -22, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', fontSize: '1.375rem', lineHeight: 1, fontWeight: 500, letterSpacing: '-0.01em', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  rowOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  rowDay: {justifyContent: 'flex-end', paddingInlineEnd: 14, fontSize: '1.1875rem'},

  lengthRow: {display: 'grid', gap: 8, marginTop: 4},
  best: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 8},
  slot: {
    display: 'grid',
    gap: 2,
    minHeight: 60,
    paddingInline: 14,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'var(--color-background-muted)', [HOVER]: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  slotOn: {backgroundColor: {default: 'var(--over-soft)', [HOVER]: {default: 'var(--over-soft)', ':hover': 'var(--over-soft)'}}, color: 'var(--over)'},
  slotTime: {fontSize: '1rem', lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  slotNote: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  gapTop: {marginTop: 24},
  push: {marginTop: 'auto', paddingTop: 24},
  sendBar: {flexShrink: 0, position: 'sticky', bottom: 0, zIndex: 5, padding: 16, backgroundColor: 'var(--color-background-surface)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- everyone's day ----
  world: {flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: {default: 'center', [NARROW]: 'flex-start'}, minWidth: 0, minHeight: 0, boxSizing: 'border-box', paddingInline: {default: 48, [PHONE]: 16}, paddingBlock: {default: 32, [PHONE]: 24}, overflowY: {default: 'auto', [NARROW]: 'visible'}},
  worldInner: {width: '100%', maxWidth: 960, marginInline: 'auto'},
  verdict: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2.25rem', [PHONE]: '1.625rem'}, lineHeight: {default: '42px', [PHONE]: '32px'}, fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance'},
  verdictSub: {margin: 0, marginTop: 6, fontSize: '1rem', lineHeight: '24px', color: 'var(--color-text-secondary)', minHeight: 24},
  bands: {position: 'relative', marginTop: {default: 36, [PHONE]: 20}},
  person: {
    display: 'grid',
    gridTemplateColumns: {default: '196px minmax(0, 1fr) 148px', [PHONE]: 'minmax(0, 1fr) auto'},
    gridTemplateAreas: {default: '"who band time"', [PHONE]: '"who time" "band band"'},
    alignItems: 'center',
    columnGap: 20,
    rowGap: 10,
    minHeight: {default: 104, [PHONE]: 0},
    paddingBottom: {default: 0, [PHONE]: 28},
  },
  who: {gridArea: 'who', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  name: {fontSize: '1rem', lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  city: {fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  time: {gridArea: 'time', textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  localTime: {fontFamily: 'var(--font-family-heading)', fontSize: '1.375rem', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap'},
  state: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  stateBad: {color: 'var(--color-text-error)'},
  band: {gridArea: 'band', position: 'relative', height: {default: 56, [PHONE]: 36}, borderRadius: {default: 16, [PHONE]: 12}, overflow: 'hidden', cursor: 'ew-resize', touchAction: 'pan-y', backgroundColor: 'var(--night)'},
  sky: {position: 'absolute', insetBlock: 0},
  skyWork: {backgroundColor: 'var(--sun)'},
  skyEdge: {backgroundColor: 'var(--dawn)'},
  skyWeekend: {position: 'absolute', inset: 0, backgroundColor: 'var(--night)', opacity: 0.7},
  noon: {position: 'absolute', top: '50%', transform: 'translate(-50%, -50%)', fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600, color: '#3D2A00', opacity: 0.8, whiteSpace: 'nowrap', pointerEvents: 'none', display: {default: 'block', [PHONE]: 'none'}},
  midnight: {color: 'var(--night-ink)', opacity: 1},
  busy: {position: 'absolute', insetBlock: 8, borderRadius: 6, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--busy-line)', backgroundImage: 'repeating-linear-gradient(135deg, var(--busy-line) 0 1.5px, transparent 1.5px 7px)', opacity: 0.62},
  marker: {
    position: 'absolute',
    insetBlock: 3,
    boxSizing: 'border-box',
    borderRadius: 13,
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--over)',
    backgroundColor: 'color-mix(in srgb, var(--over) 38%, transparent)',
    boxShadow: '0 0 0 2px var(--color-background-body)',
    pointerEvents: 'none',
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [CALM]: '0ms'},
  },
  axis: {display: {default: 'grid', [PHONE]: 'none'}, gridTemplateColumns: '196px minmax(0, 1fr) 148px', columnGap: 20, marginTop: 4},
  ticks: {gridColumn: '2', position: 'relative', height: 20},
  tick: {position: 'absolute', transform: 'translateX(-50%)', fontSize: '0.8125rem', lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  tickFirst: {transform: 'none'},
  tickLast: {transform: 'translateX(-100%)'},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 20, rowGap: 6, marginTop: {default: 28, [PHONE]: 16}, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 8},
  swatch: {width: 18, height: 12, borderRadius: 4},

  // ---- sent ----
  sent: {marginTop: 8, animationName: arrive, animationDuration: {default: '360ms', [CALM]: '1ms'}},
  tickMark: {display: 'block', width: 72, height: 72},
  tickPath: {strokeDasharray: 60, animationName: draw, animationDuration: {default: '520ms', [CALM]: '1ms'}, animationDelay: '140ms', animationFillMode: 'both', animationTimingFunction: 'ease-out'},
  sentTitle: {margin: 0, marginTop: 20, fontFamily: 'var(--font-family-heading)', fontSize: '1.75rem', lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance'},
  sentList: {listStyle: 'none', margin: 0, marginTop: 24, marginBottom: 24, padding: 0},
  sentRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: '0.9375rem', fontVariantNumeric: 'tabular-nums'},
  sentActions: {display: 'flex', gap: 8},
});

// ============= DRUM =============

const ROW = 44;
const STEP = 21;
const RADIUS = ROW / 2 / Math.tan(((STEP / 2) * Math.PI) / 180);

interface DrumProps {
  label: string;
  items: string[];
  value: number;
  isLoop?: boolean;
  isDay?: boolean;
  onChange: (index: number) => void;
}

function Drum({label, items, value, isLoop = false, isDay = false, onChange}: DrumProps) {
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const count = items.length;
  const [pos, setPos] = useState(value);
  const live = useRef(value);
  const goal = useRef(value);
  const speed = useRef(0);
  const raf = useRef(0);
  const told = useRef(value);
  const ref = useRef<HTMLDivElement>(null);
  const tell = useRef(onChange);
  tell.current = onChange;

  const put = useCallback(
    (next: number) => {
      live.current = next;
      setPos(next);
      const index = isLoop ? mod(Math.round(next), count) : Math.min(count - 1, Math.max(0, Math.round(next)));
      if (index !== told.current) {
        told.current = index;
        tell.current(index);
      }
    },
    [count, isLoop],
  );

  const settle = useCallback(
    (target: number, velocity: number) => {
      cancelAnimationFrame(raf.current);
      goal.current = isLoop ? target : Math.min(count - 1, Math.max(0, target));
      speed.current = velocity;
      if (isCalm) {
        put(goal.current);
        return;
      }
      let last = 0;
      const tick = (now: number) => {
        const dt = last === 0 ? 1 / 60 : Math.min(0.032, (now - last) / 1000);
        last = now;
        let next = live.current;
        for (let i = 0; i < 4; i++) {
          speed.current += (-130 * (next - goal.current) - 21 * speed.current) * (dt / 4);
          next += speed.current * (dt / 4);
        }
        if (Math.abs(next - goal.current) < 0.004 && Math.abs(speed.current) < 0.05) {
          put(goal.current);
          return;
        }
        put(next);
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    },
    [count, isCalm, isLoop, put],
  );
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // A value set from outside (a suggestion, the marker) spins the drum there.
  useEffect(() => {
    if (value === told.current) return;
    told.current = value;
    let target = value;
    if (isLoop) {
      const turn = mod(value - live.current + count / 2, count) - count / 2;
      target = Math.round(live.current + turn);
    }
    settle(target, speed.current);
  }, [value, isLoop, count, settle]);

  // ---- hand ----
  const hand = useRef<{y: number; from: number; lastY: number; t: number; v: number; moved: boolean} | null>(null);
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(raf.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    hand.current = {y: e.clientY, from: live.current, lastY: e.clientY, t: e.timeStamp, v: 0, moved: false};
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    if (!h) return;
    if (Math.abs(e.clientY - h.y) > 4) h.moved = true;
    const dt = Math.max(1, e.timeStamp - h.t);
    h.v = h.v * 0.5 + (((h.lastY - e.clientY) / ROW / dt) * 1000) * 0.5;
    h.lastY = e.clientY;
    h.t = e.timeStamp;
    let next = h.from + (h.y - e.clientY) / ROW;
    if (!isLoop) {
      if (next < 0) next *= 0.35;
      if (next > count - 1) next = count - 1 + (next - count + 1) * 0.35;
    }
    put(next);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const h = hand.current;
    hand.current = null;
    if (!h) return;
    if (!h.moved) {
      const box = e.currentTarget.getBoundingClientRect();
      const off = Math.min(0.98, Math.max(-0.98, (e.clientY - box.top - box.height / 2) / RADIUS));
      settle(Math.round(live.current + (Math.asin(off) * 180) / Math.PI / STEP), 0);
      return;
    }
    const v = e.timeStamp - h.t > 80 ? 0 : Math.min(42, Math.max(-42, h.v));
    settle(Math.round(live.current + v * 0.22), v);
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(raf.current);
      const next = live.current + e.deltaY / 90;
      put(isLoop ? next : Math.min(count - 1, Math.max(0, next)));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => settle(Math.round(live.current), 0), 110);
    };
    node.addEventListener('wheel', onWheel, {passive: false});
    return () => {
      window.clearTimeout(timer);
      node.removeEventListener('wheel', onWheel);
    };
  }, [count, isLoop, put, settle]);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const base = Math.round(goal.current);
    const next = {ArrowDown: base + 1, ArrowUp: base - 1, PageDown: base + 3, PageUp: base - 3, Home: isLoop ? undefined : 0, End: isLoop ? undefined : count - 1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    settle(next, speed.current);
  };

  const rows = [];
  const middle = Math.round(pos);
  for (let i = middle - 4; i <= middle + 4; i++) {
    if (!isLoop && (i < 0 || i >= count)) continue;
    rows.push(i);
  }
  const chosen = isLoop ? mod(middle, count) : Math.min(count - 1, Math.max(0, middle));

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={chosen}
      aria-valuetext={items[chosen]}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
      {...stylex.props(s.drum)}>
      <div aria-hidden="true" {...stylex.props(s.drumWindow)}>
      <div style={{transform: \`translateZ(\${-RADIUS}px)\`}} {...stylex.props(s.axle)}>
        {rows.map(i => (
          <div key={i} style={{transform: \`rotateX(\${(pos - i) * STEP}deg) translateZ(\${RADIUS}px)\`}} {...stylex.props(s.rowText, isDay && s.rowDay, i === middle && s.rowOn)}>
            {items[isLoop ? mod(i, count) : i]}
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

// ============= PIECES =============

function OverlapMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="11" cy="15" r="9.500" fill="var(--sun)" />
      <circle cx="19" cy="15" r="9.500" fill="var(--night)" />
      <path d="M15 6.380a9.500 9.500 0 0 1 0 17.240 9.500 9.500 0 0 1 0-17.240z" fill="var(--over)" />
    </svg>
  );
}

/** A small analog clock in the person's color, showing their own time. */
function CityClock({minutes, tint}: {minutes: number; tint: string}) {
  const m = mod(minutes, DAY);
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" style={{flexShrink: 0}}>
      <circle cx="24" cy="24" r="23" fill={tint} />
      {[0, 3, 6, 9].map(i => (
        <path key={i} d="M24 5v3" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" transform={\`rotate(\${i * 30} 24 24)\`} />
      ))}
      <path d="M24 24V13.500" stroke="#FFFFFF" strokeWidth="3.500" strokeLinecap="round" transform={\`rotate(\${m / 2} 24 24)\`} />
      <path d="M24 24V9" stroke="#FFFFFF" strokeWidth="2.200" strokeLinecap="round" transform={\`rotate(\${m * 6} 24 24)\`} />
      <circle cx="24" cy="24" r="2.400" fill="#FFFFFF" />
    </svg>
  );
}

const pct = (minutes: number) => \`\${(minutes / DAY) * 100}%\`;

/** Working hours and edges as spans on the organizer's midnight to midnight. */
function skyOf(person: Person, day: number) {
  const spans: Array<{from: number; to: number; kind: Status; isOff: boolean}> = [];
  for (const [from, to, kind] of [[420, 540, 'edge'], [540, 1080, 'work'], [1080, 1320, 'edge']] as Array<[number, number, Status]>) {
    for (const turn of [-1, 0, 1]) {
      const start = from + turn * DAY - person.ahead;
      const a = Math.max(0, start);
      const b = Math.min(DAY, to + turn * DAY - person.ahead);
      if (b <= a) continue;
      const weekday = dayAt(day + turn).short;
      spans.push({from: a, to: b, kind, isOff: weekday === 'Sat' || weekday === 'Sun'});
    }
  }
  return spans;
}

const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({length: 12}, (_, i) => String(i * 5).padStart(2, '0'));
const DAY_ITEMS = DAYS.map((day, i) => (i === 0 ? 'Today' : \`\${day.short}, \${day.date}\`));
const LENGTHS = ['15', '30', '45', '60'];

// ============= PAGE =============

export default function WheelPickerScheduler() {
  const isTiny = useMediaQuery('(max-width: 359px)');
  const isNarrow = useMediaQuery('(max-width: 1199px)');
  const pageRef = useRef<HTMLElement>(null);
  const [title, setTitle] = useState('Design review');
  const [day, setDay] = useState(0);
  const [start, setStart] = useState(8 * 60);
  const [length, setLength] = useState(30);
  const [booked, setBooked] = useState<Meeting[]>([]);
  const [sent, setSent] = useState<Meeting | null>(null);

  const hour = Math.floor(start / 60);
  const minute = start % 60;

  // Rolling past 11 crosses noon or midnight, so the half of the day flips.
  const setHour = (index: number) =>
    setStart(prev => {
      const h = Math.floor(prev / 60);
      const isCrossing = Math.abs(index - (h % 12)) > 6;
      const isPm = h >= 12 !== isCrossing;
      return (index + (isPm ? 12 : 0)) * 60 + (prev % 60);
    });
  const setHalf = (index: number) => setStart(prev => (prev % 720) + index * 720);
  const setMinute = (index: number) => setStart(prev => Math.floor(prev / 60) * 60 + index * 5);

  const people = PEOPLE.map(person => {
    const status = statusOf(person, day, start, length, booked);
    const local = start + person.ahead;
    const shift = Math.floor(local / DAY);
    return {person, status, local, shift, busy: busyWith(person, day, start, length, booked)};
  });
  const good = people.filter(item => item.status === 'work' || item.status === 'edge');
  const problems = people.filter(item => item.status !== 'work' && item.status !== 'edge');
  const edges = people.filter(item => item.status === 'edge');
  const best = useMemo(() => bestTimes(day, length, booked), [day, length, booked]);
  const names = (list: typeof people) => {
    const all = list.map(item => (item.person.id === 'you' ? 'you' : item.person.name.split(' ')[0]));
    if (all.length === PEOPLE.length) return 'everyone';
    return all.length < 3 ? all.join(' and ') : \`\${all.slice(0, -1).join(', ')} and \${all[all.length - 1]}\`;
  };
  /** One clause per reason, so four people on a weekend read as one fact. */
  const reasons = () => {
    const away = problems.filter(item => item.status === 'weekend');
    const asleep = problems.filter(item => item.status === 'night');
    const clauses = problems
      .filter(item => item.status === 'busy')
      .map(item => (item.person.id === 'you' ? \`you have \${item.busy}\` : \`\${names([item])} has \${item.busy}\`));
    if (asleep.length > 0) clauses.push(\`\${names(asleep)} \${asleep.length === 1 && asleep[0].person.id !== 'you' ? 'is' : 'are'} asleep\`.replace('everyone are', 'everyone is'));
    if (away.length > 0) clauses.push(\`it is the weekend for \${names(away)}\`);
    return \`\${clauses.slice(0, 2).join(', and ')}.\`.replace(/^./, letter => letter.toUpperCase());
  };
  const verdict = problems.length === 0 ? (edges.length === 0 ? 'Good for everyone' : 'Everyone can make it') : good.length === 0 ? 'Nobody can make this' : \`Works for \${good.length} of \${PEOPLE.length}\`;
  const verdictText =
    problems.length > 0
      ? reasons()
      : edges.length > 0
        ? \`It is early or late for \${names(edges)}.\`
        : 'All four cities are inside working hours.';

  const send = () => {
    const meeting = {day, start, length, title: title.trim()};
    setBooked(list => [...list, meeting]);
    setSent(meeting);
    pageRef.current?.scrollTo({top: 0});
  };
  const planAnother = () => {
    setSent(null);
    setTitle('');
    // The time just used is now taken, so start from the next one that works.
    const open = best.find(slot => slot.good === PEOPLE.length) ?? best[0];
    if (open) setStart(open.start);
  };
  const change = () => {
    setBooked(list => list.slice(0, -1));
    setSent(null);
  };

  // ---- marker drag: the bands turn the drums ----
  const scrub = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const raw = ((e.clientX - box.left) / box.width) * DAY - length / 2;
    setStart(Math.min(DAY - 15, Math.max(0, Math.round(raw / 15) * 15)));
  };

  const isBlocked = title.trim() === '';
  const sendButton = (
    <Button
      label={isBlocked ? 'Add a title to send invites' : problems.length > 0 ? 'Send invites anyway' : 'Send invites'}
      variant="primary"
      size="lg"
      width="100%"
      isDisabled={isBlocked}
      icon={<Icon icon={CalendarPlusIcon} size="sm" color="inherit" />}
      style={isBlocked ? undefined : {backgroundColor: 'var(--over)', color: 'var(--over-on)', height: 48}}
      onClick={send}
    />
  );
  const range = \`\${clock(start)} to \${clock(start + length)}\`;

  return (
    <main ref={pageRef} style={palette} {...stylex.props(s.page)}>
      <section aria-label="Pick a time" {...stylex.props(s.picker)}>
        <div {...stylex.props(s.brand)}>
          <OverlapMark />
          <h1 {...stylex.props(s.brandName)}>Overlap</h1>
        </div>

        {sent ? (
          <div role="status" {...stylex.props(s.sent)}>
            <svg viewBox="0 0 72 72" aria-hidden="true" {...stylex.props(s.tickMark)}>
              <circle cx="36" cy="36" r="36" fill="var(--over)" />
              <path d="M21 37.500l10.500 10.500L52 26.500" fill="none" stroke="var(--over-on)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.tickPath)} />
            </svg>
            <h2 {...stylex.props(s.sentTitle)}>{sent.title} is on the calendar</h2>
            <div {...stylex.props(s.secondary)}>
              {DAYS[sent.day].long}, {DAYS[sent.day].date}, {sent.length} minutes
            </div>
            <ul {...stylex.props(s.sentList)}>
              {PEOPLE.map(person => {
                const local = sent.start + person.ahead;
                return (
                  <li key={person.id} {...stylex.props(s.sentRow)}>
                    <span>{person.name}</span>
                    <strong>
                      {dayAt(sent.day + Math.floor(local / DAY)).short}, {clock(local)}
                    </strong>
                  </li>
                );
              })}
            </ul>
            <div {...stylex.props(s.sentActions)}>
              <Button label="Plan another" variant="primary" size="lg" onClick={planAnother} />
              <Button label="Change the time" variant="ghost" size="lg" onClick={change} />
            </div>
          </div>
        ) : (
          <>
            <TextInput label="What is it about?" size="lg" width="100%" placeholder="Design review" value={title} onChange={value => setTitle(value)} />
            <p aria-live="polite" {...stylex.props(s.readout)}>{clock(start)}</p>
            <div {...stylex.props(s.secondary)}>
              {day === 0 ? 'Today' : DAYS[day].long}, {DAYS[day].date}, your time
            </div>

            <div role="group" aria-label="Day and time" {...stylex.props(s.drums)}>
              <div aria-hidden="true" {...stylex.props(s.lens)} />
              <Drum label="Day" items={DAY_ITEMS} value={day} isDay onChange={setDay} />
              <Drum label="Hour" items={HOURS} value={hour % 12} isLoop onChange={setHour} />
              <Drum label="Minute" items={MINUTES} value={Math.floor(minute / 5)} isLoop onChange={setMinute} />
              <Drum label="AM or PM" items={['AM', 'PM']} value={hour < 12 ? 0 : 1} onChange={setHalf} />
            </div>

            <div {...stylex.props(s.lengthRow)}>
              <SegmentedControl label="Length in minutes" value={String(length)} onChange={value => setLength(Number(value))} layout="fill" size="lg">
                {LENGTHS.map(value => (
                  <SegmentedControlItem key={value} value={value} label={isTiny ? value : \`\${value} min\`} />
                ))}
              </SegmentedControl>
            </div>

            <h2 {...stylex.props(s.heading, s.gapTop)}>{best.length === 0 ? 'No shared time this day' : 'Best times this day'}</h2>
            {best.length === 0 ? (
              <div {...stylex.props(s.secondary)}>
                Too many people are away.{' '}
                <Button label="Try the next weekday" variant="ghost" size="sm" onClick={() => setDay(prev => Math.min(DAYS.length - 1, prev + (DAYS[prev].short === 'Fri' ? 3 : DAYS[prev].short === 'Sat' ? 2 : 1)))} />
              </div>
            ) : (
              <div {...stylex.props(s.best)}>
                {best.map(slot => (
                  <button key={slot.start} type="button" aria-pressed={slot.start === start} onClick={() => setStart(slot.start)} {...stylex.props(s.slot, slot.start === start && s.slotOn)}>
                    <span {...stylex.props(s.slotTime)}>{clock(slot.start)}</span>
                    <span {...stylex.props(s.slotNote)}>{slot.good === PEOPLE.length ? 'Everyone' : \`\${slot.good} of \${PEOPLE.length}\`}</span>
                  </button>
                ))}
              </div>
            )}
            {!isNarrow && <div {...stylex.props(s.push)}>{sendButton}</div>}
          </>
        )}
      </section>

      <section aria-label="Everyone's day" {...stylex.props(s.world)}>
        <div {...stylex.props(s.worldInner)}>
          <h2 aria-live="polite" {...stylex.props(s.verdict)}>{sent ? range : verdict}</h2>
          <p {...stylex.props(s.verdictSub)}>{sent ? \`Invites went to \${PEOPLE.slice(1).map(p => p.name.split(' ')[0]).join(', ')}.\` : verdictText}</p>

          <div {...stylex.props(s.bands)}>
            {people.map(({person, status, local, shift, busy}) => (
              <div key={person.id} {...stylex.props(s.person)}>
                <div {...stylex.props(s.who)}>
                  <CityClock minutes={local} tint={person.tint} />
                  <div style={{minWidth: 0}}>
                    <div {...stylex.props(s.name)}>{person.name}</div>
                    <div {...stylex.props(s.city)}>{person.city}</div>
                  </div>
                </div>
                <div
                  role="presentation"
                  onPointerDown={e => {
                    if (sent || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    scrub(e);
                  }}
                  onPointerMove={e => {
                    if (!sent && e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
                  }}
                  {...stylex.props(s.band)}>
                  {skyOf(person, day).map(span => (
                    <div key={\`\${span.from}-\${span.kind}\`} style={{left: pct(span.from), width: \`calc(\${pct(span.to - span.from)} + 0.5px)\`}} {...stylex.props(s.sky, span.kind === 'work' ? s.skyWork : s.skyEdge)}>
                      {span.isOff && <div {...stylex.props(s.skyWeekend)} />}
                    </div>
                  ))}
                  {[[720, 'Noon'], [0, 'Midnight']].map(([at, text]) => {
                    const x = mod((at as number) - person.ahead, DAY);
                    const isCovered = [[start, start + length], ...person.busy.filter(([d]) => d === day).map(([, from, to]) => [from, to])].some(([from, to]) => x > from - 85 && x < to + 85);
                    if (x < 90 || x > DAY - 90 || isCovered) return null;
                    return (
                      <span key={text} style={{left: pct(x)}} {...stylex.props(s.noon, (at === 0 || dayAt(day + Math.floor((x + person.ahead) / DAY)).short.startsWith('S')) && s.midnight)}>
                        {text}
                      </span>
                    );
                  })}
                  {[...person.busy, ...booked.filter(item => item !== sent).map(item => [item.day, item.start, item.start + item.length, item.title] as [number, number, number, string])]
                    .filter(([d]) => d === day)
                    .map(([, from, to, text]) => (
                      <div key={\`\${from}-\${text}\`} title={text} style={{left: pct(from), width: pct(to - from)}} {...stylex.props(s.busy)} />
                    ))}
                  <div style={{left: \`calc(\${pct(start)} - 3px)\`, width: \`max(14px, calc(\${pct(length)} + 6px))\`}} {...stylex.props(s.marker)} />
                </div>
                <div {...stylex.props(s.time)}>
                  <div {...stylex.props(s.localTime)}>{clock(local)}</div>
                  <div {...stylex.props(s.state, (status === 'night' || status === 'busy' || status === 'weekend') && !sent && s.stateBad)}>
                    <Icon icon={STATUS[status].icon} size="xsm" color="inherit" />
                    {shift > 0 ? \`\${dayAt(day + shift).short}, \` : ''}
                    {sent ? 'Invited' : status === 'busy' ? busy : status === 'edge' ? (mod(local, DAY) < 540 ? 'early' : 'evening').replace(/^./, c => (shift > 0 ? c : c.toUpperCase())) : shift > 0 ? STATUS[status].label.toLowerCase() : STATUS[status].label}
                  </div>
                </div>
              </div>
            ))}
            <div aria-hidden="true" {...stylex.props(s.axis)}>
              <div {...stylex.props(s.ticks)}>
                {[0, 6, 12, 18, 24].map(h => (
                  <span key={h} style={{left: pct(h * 60)}} {...stylex.props(s.tick, h === 0 && s.tickFirst, h === 24 && s.tickLast)}>
                    {h === 0 || h === 24 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? \`\${h} AM\` : \`\${h - 12} PM\`}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div {...stylex.props(s.legend)}>
            <span {...stylex.props(s.key)}><span style={{backgroundColor: 'var(--sun)'}} {...stylex.props(s.swatch)} />Working hours</span>
            <span {...stylex.props(s.key)}><span style={{backgroundColor: 'var(--dawn)'}} {...stylex.props(s.swatch)} />Early or evening</span>
            <span {...stylex.props(s.key)}><span style={{backgroundColor: 'var(--night)'}} {...stylex.props(s.swatch)} />Night or weekend</span>
          </div>
        </div>
      </section>
      {isNarrow && !sent && <div {...stylex.props(s.sendBar)}>{sendButton}</div>}
    </main>
  );
}
`;export{e as default};