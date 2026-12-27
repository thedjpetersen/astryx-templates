var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Saunter: a walking guide where the sheet is the whole interface.
 *
 * Frame: a full-bleed street map with one draggable sheet over it. The sheet
 * rests at three heights (small, medium, large), follows the finger 1:1, and
 * settles with a spring that starts from the release speed, so a hard flick
 * skips the middle height. The map keeps its subject centered in whatever
 * space the sheet leaves open, on every frame of the drag.
 *
 * Truth: walking times, turn lists and "close by" rows are all measured from
 * the same street grid the map draws. Nothing is typed in twice.
 *
 * Responsive contract:
 *   >=900px stage  the sheet floats at the start edge, 392px wide
 *   <900px stage   the sheet spans the full width, square at the bottom
 *
 * Fixture policy: fixed places and streets, seeded buildings, inline SVG art.
 */

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CoffeeIcon,
  FootprintsIcon,
  LandmarkIcon,
  LocateFixedIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  ShoppingBagIcon,
  TreePineIcon,
  UtensilsIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type CategoryId = 'coffee' | 'food' | 'shops' | 'outdoors' | 'culture';
type ArtKind = 'shop' | 'park' | 'hall' | 'pier' | 'dome';

const CATEGORIES: Record<CategoryId, {label: string; icon: LucideIcon; color: string}> = {
  coffee: {label: 'Coffee', icon: CoffeeIcon, color: '#9A5B2E'},
  food: {label: 'Food', icon: UtensilsIcon, color: '#C2412D'},
  shops: {label: 'Shops', icon: ShoppingBagIcon, color: '#5B55C9'},
  outdoors: {label: 'Outdoors', icon: TreePineIcon, color: '#2B7F49'},
  culture: {label: 'Culture', icon: LandmarkIcon, color: '#A93673'},
};
const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

/** Avenues run north to south, streets run east to west. Units are 4 feet. */
const AVENUES: Record<number, string> = {
  360: 'Alder Lane',
  540: 'Foundry Lane',
  740: 'Mercer Lane',
  920: 'Tanner Street',
  1100: 'Weaver Street',
  1280: 'Signal Street',
};
const STREETS: Record<number, string> = {
  320: 'Hill Road',
  480: 'Lantern Walk',
  660: 'Gate Street',
  820: 'Candle Street',
  980: 'Rope Walk',
  1140: 'Quay Street',
};
const YOU = {x: 920, y: 900};

interface Place {
  id: string;
  name: string;
  category: CategoryId;
  x: number;
  y: number;
  hours: string;
  note: string;
  knownFor: string;
  art: ArtKind;
  palette: [sky: string, wall: string, accent: string, deep: string];
}

const PLACES: Place[] = [
  {id: 'cinder', name: 'Cinder & Rye', category: 'coffee', x: 1010, y: 820, hours: 'Open until 6 PM', knownFor: 'Cortado, seeded rye toast', note: 'Six stools and one long window. Order at the hatch if the line goes past the door.', art: 'shop', palette: ['#F6D9B8', '#B9683A', '#FFF1DC', '#4A2412']},
  {id: 'mott', name: 'Mott Noodles', category: 'food', x: 1030, y: 980, hours: 'Open until 10 PM', knownFor: 'Hand-pulled noodles, chili oil', note: 'The counter seats face the noodle table. Go before noon or after two.', art: 'shop', palette: ['#F9C9A8', '#A92F2A', '#FFD98A', '#3B0E14']},
  {id: 'halyard', name: 'Halyard Books', category: 'shops', x: 800, y: 980, hours: 'Open until 7 PM', knownFor: 'Used sea charts, poetry', note: 'Charts are in the flat drawers at the back. Ask and they will unroll one for you.', art: 'shop', palette: ['#CFE0F2', '#2F4F8F', '#F2E3C0', '#14213F']},
  {id: 'nightjar', name: 'Nightjar Records', category: 'shops', x: 1010, y: 660, hours: 'Open until 8 PM', knownFor: 'Listening booths', note: 'Two booths, fifteen minutes each. New arrivals go out on Thursdays.', art: 'shop', palette: ['#D9CCF3', '#5A3FA8', '#FFC857', '#1E1240']},
  {id: 'pier', name: 'Pier 9 Oysters', category: 'food', x: 830, y: 1140, hours: 'Open until 9 PM', knownFor: 'Oysters by the half dozen', note: 'Outdoor tables only. The west side stays out of the wind.', art: 'pier', palette: ['#FFD5B0', '#D9552F', '#FFF4E2', '#123B52']},
  {id: 'loom', name: 'Loom & Dye', category: 'shops', x: 1100, y: 740, hours: 'Open until 5 PM', knownFor: 'Indigo cloth, repairs', note: 'Bring a worn shirt. They will re-dye it while you finish your walk.', art: 'shop', palette: ['#D4E6E6', '#1F6A78', '#F5E9D0', '#0D2F3A']},
  {id: 'kiln', name: 'Kiln Studio', category: 'culture', x: 740, y: 900, hours: 'Open until 6 PM', knownFor: 'Open wheel hours', note: 'You can watch the throwing room from the street side. Seconds are half price.', art: 'hall', palette: ['#F3D7D0', '#C77F63', '#FFF3EA', '#54261C']},
  {id: 'dune', name: 'Dune Bakery', category: 'coffee', x: 640, y: 820, hours: 'Open until 3 PM', knownFor: 'Cardamom buns', note: 'Buns come out at 8, 11 and 2. The 2 PM batch rarely sells out.', art: 'shop', palette: ['#FCE7B9', '#D08A2E', '#FFFFFF', '#5A3510']},
  {id: 'lantern', name: 'Lantern Park', category: 'outdoors', x: 920, y: 520, hours: 'Open until dusk', knownFor: 'The pond loop', note: 'Enter at the Tanner Street gate. The loop is flat and takes ten minutes.', art: 'park', palette: ['#CFEBDD', '#4C9A5F', '#F7E27E', '#1D4A34']},
  {id: 'customs', name: 'Old Customs House', category: 'culture', x: 1190, y: 1140, hours: 'Open until 5 PM', knownFor: 'Harbor models', note: 'Free on weekdays. The model of the 1911 harbor fills the entire second floor.', art: 'hall', palette: ['#CBDDEE', '#9FA9B8', '#FFFFFF', '#2C3B52']},
  {id: 'salt', name: 'Saltworks Sauna', category: 'outdoors', x: 600, y: 1140, hours: 'Open until 9 PM', knownFor: 'Cold plunge off the pier', note: 'Book the last hour for the sunset side. Towels are included.', art: 'pier', palette: ['#F4C7D3', '#7A4B8C', '#FFE9C9', '#20305A']},
  {id: 'steps', name: 'Observatory Steps', category: 'culture', x: 1010, y: 320, hours: 'Opens at 7 PM', knownFor: 'Free telescope nights', note: 'Steepest walk on this list. The last flight has the best view of the harbor.', art: 'dome', palette: ['#1F2A5C', '#8E9BD6', '#FFE08A', '#0C1230']},
];

// ============= STREET GRID MATH =============

interface Point {
  x: number;
  y: number;
}
interface Leg {
  street: string;
  units: number;
  from: Point;
  to: Point;
  turn: 'start' | 'left' | 'right';
  heading: string;
}

const HEADINGS = {n: 'north', s: 'south', e: 'east', w: 'west'};

function routeFrom(place: Place): {points: Point[]; legs: Leg[]; units: number} {
  const end = {x: place.x, y: place.y};
  let points: Point[];
  if (place.x === YOU.x) {
    points = [YOU, end];
  } else if (STREETS[place.y]) {
    points = [YOU, {x: YOU.x, y: place.y}, end];
  } else {
    const cross = Object.keys(STREETS)
      .map(Number)
      .sort((a, b) => Math.abs(YOU.y - a) + Math.abs(a - end.y) - Math.abs(YOU.y - b) - Math.abs(b - end.y))[0];
    points = [YOU, {x: YOU.x, y: cross}, {x: end.x, y: cross}, end];
  }
  const legs: Leg[] = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const prev = legs[i - 2];
    const cross = prev ? (prev.to.x - prev.from.x) * dy - (prev.to.y - prev.from.y) * dx : 0;
    legs.push({
      street: dx === 0 ? AVENUES[from.x] : STREETS[from.y],
      units: Math.abs(dx) + Math.abs(dy),
      from,
      to,
      turn: prev ? (cross > 0 ? 'right' : 'left') : 'start',
      heading: dx === 0 ? (dy < 0 ? HEADINGS.n : HEADINGS.s) : dx > 0 ? HEADINGS.e : HEADINGS.w,
    });
  }
  return {points, legs, units: legs.reduce((sum, leg) => sum + leg.units, 0)};
}

const ROUTES = new Map(PLACES.map(place => [place.id, routeFrom(place)]));
const minutesOf = (units: number) => Math.max(1, Math.round((units * 4) / 265));
const walkMinutes = (id: string) => minutesOf(ROUTES.get(id)!.units);
const minuteLabel = (id: string) => \`\${walkMinutes(id)} min\`;
const feet = (units: number) => {
  const ft = units * 4;
  return ft < 1000 ? \`\${Math.round(ft / 50) * 50} ft\` : \`\${(ft / 5280).toFixed(1)} mi\`;
};
const streetOf = (place: Place) => STREETS[place.y] ?? AVENUES[place.x];
const legText = (leg: Leg) =>
  leg.turn === 'start' ? \`Head \${leg.heading} on \${leg.street}\` : \`Turn \${leg.turn} on \${leg.street}\`;

const SORTED = [...PLACES].sort((a, b) => ROUTES.get(a.id)!.units - ROUTES.get(b.id)!.units);
const FARTHEST = walkMinutes(SORTED[SORTED.length - 1].id);

/** The street grid is drawn turned a little, so the map feels surveyed. */
const TILT = -9;
const PIVOT = {x: 860, y: 780};
const COS = Math.cos((TILT * Math.PI) / 180);
const SIN = Math.sin((TILT * Math.PI) / 180);
const toWorld = (p: Point): Point => ({
  x: PIVOT.x + (p.x - PIVOT.x) * COS - (p.y - PIVOT.y) * SIN,
  y: PIVOT.y + (p.x - PIVOT.x) * SIN + (p.y - PIVOT.y) * COS,
});

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ============= SPRINGS =============

/** Critically tuned spring that starts from the speed of the finger. */
function useSpring(initial: number) {
  const [value, setValue] = useState(initial);
  const live = useRef(initial);
  const frame = useRef(0);
  const stop = useCallback(() => cancelAnimationFrame(frame.current), []);
  const set = useCallback((next: number) => {
    cancelAnimationFrame(frame.current);
    live.current = next;
    setValue(next);
  }, []);
  const to = useCallback((target: number, velocity = 0, isInstant = false) => {
    cancelAnimationFrame(frame.current);
    if (isInstant) {
      live.current = target;
      setValue(target);
      return;
    }
    let v = velocity;
    let last = 0;
    const tick = (now: number) => {
      const dt = last === 0 ? 1 / 60 : Math.min(0.032, (now - last) / 1000);
      last = now;
      for (let i = 0; i < 4; i++) {
        v += (-300 * (live.current - target) - 30 * v) * (dt / 4);
        live.current += v * (dt / 4);
      }
      if (Math.abs(live.current - target) < 0.3 && Math.abs(v) < 6) {
        live.current = target;
        setValue(target);
        return;
      }
      setValue(live.current);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => stop, [stop]);
  return {value, live, set, to};
}

interface Camera {
  x: number;
  y: number;
  z: number;
}

function useCamera(initial: Camera) {
  const [camera, setCamera] = useState(initial);
  const live = useRef(initial);
  const frame = useRef(0);
  const set = useCallback((next: Camera) => {
    cancelAnimationFrame(frame.current);
    live.current = {x: clamp(next.x, 250, 1450), y: clamp(next.y, 200, 1300), z: clamp(next.z, 0.42, 1.9)};
    setCamera(live.current);
  }, []);
  const flyTo = useCallback(
    (target: Camera, isInstant: boolean) => {
      cancelAnimationFrame(frame.current);
      if (isInstant) {
        set(target);
        return;
      }
      const from = live.current;
      let began = 0;
      const tick = (now: number) => {
        if (began === 0) began = now;
        const t = Math.min(1, (now - began) / 620);
        const e = 1 - (1 - t) ** 4;
        live.current = {x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, z: from.z + (target.z - from.z) * e};
        setCamera(live.current);
        if (t < 1) frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [set],
  );
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return {camera, live, set, flyTo};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const palette = {
  '--saunter': 'light-dark(#0B6655, #6FD8C2)',
  '--saunter-on': 'light-dark(#FFFFFF, #04241D)',
  '--saunter-soft': 'light-dark(#DDF0EB, #17352F)',
  '--map-ground': 'light-dark(#F7F4EC, #17191C)',
  '--map-block': 'light-dark(#ECE7DB, #212428)',
  '--map-building': 'light-dark(#DDD6C6, #2C3035)',
  '--map-street': 'light-dark(#FFFFFF, #33383E)',
  '--map-park': 'light-dark(#CFE6C4, #1E3527)',
  '--map-tree': 'light-dark(#B0D3A1, #2A4A36)',
  '--map-water': 'light-dark(#B8DCEB, #152F40)',
  '--map-wave': 'light-dark(#A2CEE1, #1D3E53)',
  '--map-pier': 'light-dark(#D8C9AE, #3A3B3C)',
  '--map-text': 'light-dark(#6E6757, #A3A8AE)',
  '--map-halo': 'light-dark(#FFFDF7, #17191C)',
  '--map-you': 'light-dark(#1769E0, #4C9BFF)',
} as CSSProperties;

const s = stylex.create({
  stage: {
    position: 'relative',
    height: '100dvh',
    minHeight: 480,
    overflow: 'hidden',
    backgroundColor: 'var(--map-ground)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  world: {position: 'absolute', inset: 0, isolation: 'isolate', overflow: 'hidden'},
  map: {position: 'absolute', inset: 0, touchAction: 'none', cursor: {default: 'grab', ':active': 'grabbing'}},
  mapSvg: {display: 'block', width: '100%', height: '100%'},
  scrim: {position: 'absolute', inset: 0, backgroundColor: 'var(--color-overlay)', pointerEvents: 'none'},

  // ---- pins ----
  pin: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    marginInlineStart: -22,
    marginTop: -22,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  pinHidden: {opacity: 0, pointerEvents: 'none', visibility: 'hidden'},
  pinDisc: {
    display: 'grid',
    placeItems: 'center',
    width: 30,
    height: 30,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--map-halo)',
    boxShadow: 'var(--shadow-med)',
    transitionProperty: 'transform',
    transitionDuration: {default: '380ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 1.6, 0.5, 1)',
    transform: {default: 'scale(1)', [HOVER]: {default: 'scale(1)', ':hover': 'scale(1.12)'}},
  },
  pinDiscOn: {transform: {default: 'translateY(-16px) scale(1.45)', [HOVER]: {default: 'translateY(-16px) scale(1.45)', ':hover': 'translateY(-16px) scale(1.45)'}}},
  pinStem: {position: 'absolute', left: 21, top: 22, width: 2, height: 10, borderRadius: 2, backgroundColor: 'var(--color-text-primary)'},
  pinLabel: {
    position: 'absolute',
    top: 38,
    left: '50%',
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    textShadow: '0 0 3px var(--map-halo), 0 0 3px var(--map-halo), 0 0 3px var(--map-halo), 0 0 6px var(--map-halo)',
    pointerEvents: 'none',
  },
  you: {position: 'absolute', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none'},
  youDot: {position: 'absolute', left: -10, top: -10, width: 20, height: 20, boxSizing: 'border-box', borderRadius: 'var(--radius-full)', borderWidth: 3, borderStyle: 'solid', borderColor: '#FFFFFF', backgroundColor: 'var(--map-you)', boxShadow: 'var(--shadow-med)'},
  youHalo: {position: 'absolute', left: -30, top: -30, width: 60, height: 60, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--map-you)', opacity: 0.16},

  // ---- map controls ----
  controls: {position: 'absolute', display: 'flex', flexDirection: 'column', gap: 8},
  controlsPhone: {top: 12, insetInlineEnd: 12},
  controlsWide: {bottom: 20, insetInlineEnd: 20},
  controlGroup: {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    overflow: 'hidden',
  },
  control: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, ':active': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  controlSplit: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- walk banner ----
  banner: {
    position: 'absolute',
    top: 12,
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    boxSizing: 'border-box',
    minHeight: 72,
    paddingBlock: 12,
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    borderRadius: 20,
    backgroundColor: 'var(--saunter)',
    color: 'var(--saunter-on)',
    boxShadow: 'var(--shadow-high)',
  },
  bannerTitle: {fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 600},
  bannerSub: {fontSize: '0.875rem', lineHeight: '20px', opacity: 0.86, fontVariantNumeric: 'tabular-nums'},
  bannerNav: {display: 'flex'},
  bannerButton: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'inherit',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.35},
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -4,
  },

  // ---- detent ticks ----
  tick: {position: 'absolute', height: 4, borderRadius: 4, backgroundColor: 'var(--color-text-primary)', opacity: 0.25, pointerEvents: 'none', transitionProperty: 'width, opacity, background-color', transitionDuration: '160ms'},
  tickOn: {backgroundColor: 'var(--saunter)', opacity: 1},

  // ---- sheet ----
  sheet: {
    position: 'absolute',
    bottom: 0,
    insetInline: 0,
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    borderStartStartRadius: 28,
    borderStartEndRadius: 28,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    overflow: 'hidden',
  },
  sheetWide: {insetInlineStart: 20, insetInlineEnd: 'auto', bottom: 20, width: 392, borderRadius: 28},
  head: {flexShrink: 0, touchAction: 'none', cursor: {default: 'grab', ':active': 'grabbing'}, paddingBottom: 12},
  handle: {
    display: 'grid',
    placeItems: 'center',
    width: '100%',
    height: 28,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'inherit',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
    borderRadius: 28,
  },
  grip: {
    width: 40,
    height: 5,
    borderRadius: 5,
    backgroundColor: 'var(--color-border-emphasized)',
    transitionProperty: 'width, background-color',
    transitionDuration: '180ms',
  },
  gripHeld: {width: 56, backgroundColor: 'var(--saunter)'},
  headRow: {display: 'flex', alignItems: 'center', gap: 12, paddingInline: 20, minHeight: 44},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em', textWrap: 'balance'},
  sub: {fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  mark: {display: 'block', width: 36, height: 36, flexShrink: 0},
  searchRow: {paddingInline: 20, paddingTop: 12},
  actions: {display: 'flex', gap: 8, paddingInline: 20, paddingTop: 12},
  body: {flexGrow: 1, minHeight: 0, overscrollBehavior: 'contain'},
  bodyOpen: {overflowY: 'auto', touchAction: 'pan-y'},
  bodyHeld: {overflow: 'hidden', touchAction: 'none'},

  // ---- filter chips ----
  chips: {display: 'flex', gap: 8, paddingInline: 20, paddingBottom: 12, overflowX: 'auto', scrollbarWidth: 'none', touchAction: 'pan-x'},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    height: 40,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--color-background-muted)', [HOVER]: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'}},
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.875rem',
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  chipOn: {backgroundColor: {default: 'var(--saunter)', [HOVER]: {default: 'var(--saunter)', ':hover': 'var(--saunter)'}}, color: 'var(--saunter-on)', boxShadow: 'none'},

  // ---- rows ----
  row: {position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 44px', alignItems: 'center', paddingInlineEnd: 12},
  rowMain: {
    display: 'grid',
    gridTemplateColumns: '60px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 14,
    minWidth: 0,
    paddingBlock: 10,
    paddingInlineStart: 20,
    paddingInlineEnd: 8,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, ':active': 'var(--color-overlay-pressed)'},
    borderStartEndRadius: 16,
    borderEndEndRadius: 16,
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  thumb: {display: 'block', width: 60, height: 60, borderRadius: 14},
  rowName: {display: 'block', fontSize: '1rem', lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rowMeta: {display: 'block', fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  save: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  saveOn: {color: 'var(--saunter)'},
  bottomPad: {height: 24},

  // ---- place detail ----
  hero: {display: 'block', width: 'calc(100% - 40px)', height: 168, marginInline: 20, borderRadius: 20},
  note: {margin: 0, paddingInline: 20, paddingTop: 16, fontSize: '1rem', lineHeight: '24px', textWrap: 'pretty'},
  facts: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 16, rowGap: 8, margin: 0, paddingInline: 20, paddingTop: 16, fontSize: '0.875rem', lineHeight: '20px'},
  factLabel: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0},
  section: {margin: 0, paddingInline: 20, paddingTop: 24, paddingBottom: 8, fontSize: '1rem', lineHeight: '22px', fontWeight: 600, fontFamily: 'var(--font-family-heading)'},
  steps: {listStyle: 'none', margin: 0, paddingInline: 20, paddingBlock: 0},
  step: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 44, fontSize: '0.9375rem'},
  stepIcon: {display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--saunter-soft)', color: 'var(--saunter)'},
  stepLength: {fontSize: '0.875rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
});

// ============= MAP ART =============

/** Seeded so every render draws the same town. */
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t * 16807) % 2147483647;
    return t / 2147483647;
  };
}

const ALL_X = [-1160, -980, -800, -620, -440, -260, -80, 100, 220, 360, 540, 740, 920, 1100, 1280, 1460, 1640, 1820, 2000, 2180, 2360, 2540, 2720];
const ALL_Y = [-1080, -920, -760, -600, -440, -280, -120, 20, 170, 320, 480, 660, 820, 980, 1140];
const inPark = (x: number, y: number) => x >= 540 && x < 920 && y >= 320 && y < 660;

const {blockPath, buildingPath} = (() => {
  const rand = seeded(4127);
  let blocks = '';
  let buildings = '';
  const rect = (x: number, y: number, w: number, h: number) => \`M\${x.toFixed(0)} \${y.toFixed(0)}h\${w.toFixed(0)}v\${h.toFixed(0)}h\${(-w).toFixed(0)}z\`;
  for (let i = 0; i < ALL_X.length - 1; i++) {
    for (let j = 0; j < ALL_Y.length - 1; j++) {
      if (inPark(ALL_X[i], ALL_Y[j])) continue;
      const x = ALL_X[i] + 11;
      const y = ALL_Y[j] + 11;
      const w = ALL_X[i + 1] - ALL_X[i] - 22;
      const h = ALL_Y[j + 1] - ALL_Y[j] - 22;
      blocks += rect(x, y, w, h);
      for (const top of [true, false]) {
        let cx = x + 6;
        while (cx < x + w - 20) {
          const bw = Math.min(26 + rand() * 40, x + w - 6 - cx);
          const bh = h * (0.26 + rand() * 0.16);
          if (rand() > 0.1) buildings += rect(cx, top ? y + 6 : y + h - 6 - bh, bw, bh);
          cx += bw + 4;
        }
      }
    }
  }
  return {blockPath: blocks, buildingPath: buildings};
})();

const TREES = (() => {
  const rand = seeded(977);
  const trees: Array<{x: number; y: number; r: number}> = [];
  while (trees.length < 72) {
    const x = 562 + rand() * 336;
    const y = 342 + rand() * 296;
    const onPond = ((x - 660) / 92) ** 2 + ((y - 566) / 62) ** 2 < 1;
    const onPath = Math.abs(x - 740) < 16 || Math.abs(y - 480) < 16;
    if (!onPond && !onPath) trees.push({x, y, r: 7 + rand() * 7});
  }
  return trees;
})();

const MapArt = memo(function MapArt() {
  return (
    <g transform={\`rotate(\${TILT} \${PIVOT.x} \${PIVOT.y})\`}>
      <path d={blockPath} fill="var(--map-block)" />
      <path d={buildingPath} fill="var(--map-building)" />
      <rect x="551" y="331" width="358" height="318" rx="22" fill="var(--map-park)" />
      <ellipse cx="660" cy="566" rx="80" ry="50" fill="var(--map-water)" />
      <path d="M740 331V649M551 480H909" stroke="var(--map-ground)" strokeWidth="9" strokeDasharray="2 0" />
      <ellipse cx="660" cy="566" rx="92" ry="62" fill="none" stroke="var(--map-ground)" strokeWidth="6" />
      {TREES.map(tree => (
        <circle key={\`\${tree.x}\`} cx={tree.x} cy={tree.y} r={tree.r} fill="var(--map-tree)" />
      ))}
      <path d="M-1400 1168H1330C1420 1168 1430 1120 1520 1096S1800 1040 3000 1010V3200H-1400Z" fill="var(--map-water)" />
      <path d="M-1400 1151H1330C1420 1151 1430 1104 1520 1080" fill="none" stroke="var(--map-street)" strokeWidth="24" />
      {[230, 440, 600, 830, 1010].map((x, i) => (
        <path key={x} d={\`M\${x - 11} 1164h22v\${i % 2 ? 128 : 96}h-22z\`} fill="var(--map-pier)" />
      ))}
      <g fill="none" stroke="var(--map-wave)" strokeWidth="4" strokeLinecap="round">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
          <path key={i} d={\`M\${120 + ((i * 331) % 1360)} \${1330 + ((i * 97) % 300)}q12-9 24 0t24 0t24 0\`} />
        ))}
      </g>
      <path d="M1010 1300C1060 1420 1180 1480 1420 1560" fill="none" stroke="var(--map-text)" strokeWidth="2.5" strokeDasharray="2 10" strokeLinecap="round" opacity="0.6" />
      <g fill="var(--map-text)" fontFamily="var(--font-family-body)" fontSize="13" fontWeight="600" textAnchor="middle">
        {Object.entries(STREETS).flatMap(([y, name]) =>
          (Number(y) === 480 ? [1190] : Number(y) === 1140 ? [470, 1010] : [450, 1190, 1550]).map(x => (
            <text key={\`\${name}\${x}\`} x={x} y={Number(y) + (Number(y) === 1140 ? 16 : 4.5)} stroke="var(--map-ground)" strokeWidth="4" paintOrder="stroke">
              {name}
            </text>
          )),
        )}
        {Object.entries(AVENUES).flatMap(([x, name]) =>
          [250, 1060].map(y => (
            <text key={\`\${name}\${y}\`} transform={\`translate(\${Number(x) + 4.5} \${y}) rotate(-90)\`} stroke="var(--map-ground)" strokeWidth="4" paintOrder="stroke">
              {name}
            </text>
          )),
        )}
        <text x="830" y="400" fontSize="15">Lantern Park</text>
        <text x="700" y="1440" fontSize="20" letterSpacing="1" fontStyle="italic">Old Harbor</text>
      </g>
    </g>
  );
});

function SaunterMark() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="36" height="36" rx="11" fill="var(--saunter)" />
      <path d="M9 26c0-7 5-6 9-8s5-3 5-6" fill="none" stroke="var(--saunter-on)" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 5.4" />
      <circle cx="24" cy="10.500" r="4.200" fill="var(--saunter-on)" />
    </svg>
  );
}

// ============= PLACE ART =============

/** One drawn facade per place. The middle square also works as a thumbnail. */
function PlaceArt({place, xstyle}: {place: Place; xstyle?: stylex.StyleXStyles}) {
  const [sky, wall, accent, deep] = place.palette;
  return (
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(xstyle)}>
      <rect width="320" height="160" fill={sky} />
      {place.art === 'shop' && (
        <>
          <path d="M0 58h78v102H0zM242 44h78v116h-78z" fill={deep} opacity="0.24" />
          <path d="M14 76h16v22H14zM44 76h16v22H44zM262 64h16v22h-16zM292 64h16v22h-16z" fill={sky} opacity="0.7" />
          <path d="M78 22h164v138H78z" fill={wall} />
          <path d="M72 18h176v9H72z" fill={deep} />
          <rect x="112" y="36" width="96" height="20" rx="4" fill={deep} />
          <path d="M122 46h76" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeDasharray="13 7" />
          <path d="M92 88h76v52H92z" fill={deep} />
          <path d="M98 94h64v40H98z" fill={accent} opacity="0.9" />
          <path d="M104 134v-14h12v14M122 134v-22h10v22M138 134v-10h18v10" fill={wall} />
          <path d="M180 88h44v72h-44z" fill={deep} />
          <path d="M187 96h30v34h-30z" fill={accent} opacity="0.75" />
          <circle cx="212" cy="140" r="2.600" fill={accent} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <path key={i} d={\`M\${84 + i * 19} 64h19v20a9.500 9.500 0 0 1-19 0z\`} fill={i % 2 ? accent : deep} />
          ))}
        </>
      )}
      {place.art === 'park' && (
        <>
          <circle cx="206" cy="42" r="17" fill={accent} />
          <path d="M0 104C60 74 120 82 170 98s100 8 150-12v80H0z" fill={wall} opacity="0.55" />
          <path d="M0 124c70-20 140-12 200 0s90 2 120-6v52H0z" fill={wall} />
          <ellipse cx="176" cy="140" rx="58" ry="11" fill={sky} />
          {[[112, 104, 24], [140, 112, 17], [226, 110, 21], [40, 108, 26], [284, 104, 26]].map(([x, y, r]) => (
            <g key={x}>
              <path d={\`M\${x} \${y}v26\`} stroke={deep} strokeWidth="4" strokeLinecap="round" />
              <circle cx={x} cy={y - 10} r={r} fill={deep} />
              <circle cx={x - r * 0.3} cy={y - 16} r={r * 0.5} fill={wall} />
            </g>
          ))}
        </>
      )}
      {place.art === 'hall' && (
        <>
          <path d="M0 150h320v10H0z" fill={deep} opacity="0.35" />
          <path d="M84 62h152v88H84z" fill={wall} />
          <path d="M74 62 160 20l86 42z" fill={deep} />
          <path d="M104 56 160 30l56 26z" fill={accent} />
          <path d="M74 62h172v9H74z" fill={deep} />
          {[96, 124, 180, 208].map(x => (
            <path key={x} d={\`M\${x} 74h16v72h-16z\`} fill={accent} />
          ))}
          <path d="M146 150v-46a14 14 0 0 1 28 0v46z" fill={deep} />
          <path d="M66 146h188v8H66zM54 152h212v8H54z" fill={accent} />
        </>
      )}
      {place.art === 'pier' && (
        <>
          <circle cx="206" cy="66" r="25" fill={accent} />
          <path d="M0 104h320v56H0z" fill={deep} />
          <path d="M186 112h40M176 122h58M192 132h28" stroke={accent} strokeWidth="4" strokeLinecap="round" opacity="0.75" />
          <path d="M0 108h176v8H0z" fill={accent} />
          <path d="M20 116v44M64 116v44M108 116v44M152 116v44" stroke={accent} strokeWidth="6" opacity="0.8" />
          <path d="M84 66h76v42H84z" fill={wall} />
          <path d="M76 68l46-26 46 26z" fill={deep} />
          <path d="M94 78h20v16H94zM128 78h20v30h-20z" fill={accent} />
        </>
      )}
      {place.art === 'dome' && (
        <>
          {[[30, 24], [84, 50], [110, 20], [208, 26], [250, 56], [286, 22], [142, 34]].map(([x, y], i) => (
            <circle key={x} cx={x} cy={y} r={i % 2 ? 1.6 : 2.4} fill={accent} />
          ))}
          <path d="M0 160c40-32 100-44 160-44s120 12 160 44z" fill={deep} />
          <path d="M116 92h88v32h-88z" fill={wall} />
          <path d="M112 94a48 48 0 0 1 96 0z" fill={accent} />
          <path d="M156 47l18-14 12 16-16 13v32h-14z" fill={deep} />
          <path d="M126 102h12v14h-12zM154 102h12v22h-12zM182 102h12v14h-12z" fill={deep} />
        </>
      )}
    </svg>
  );
}

function TurnGlyph({turn, size = 18}: {turn: Leg['turn'] | 'arrive'; size?: number}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" transform={turn === 'left' ? 'translate(24 0) scale(-1 1)' : undefined}>
        {turn === 'start' && <path d="M12 21V4M5.500 10.500 12 4l6.500 6.500" />}
        {turn === 'arrive' && <path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21ZM12 9.500v.01" />}
        {(turn === 'left' || turn === 'right') && <path d="M6 21v-7a5 5 0 0 1 5-5h9M14.500 3.500 20 9l-5.500 5.500" />}
      </g>
    </svg>
  );
}

// ============= PIECES =============

interface RowProps {
  place: Place;
  meta: string;
  isSaved: boolean;
  onOpen: (id: string) => void;
  onSave: (id: string) => void;
}

function PlaceRow({place, meta, isSaved, onOpen, onSave}: RowProps) {
  return (
    <li {...stylex.props(s.row)}>
      <button type="button" onClick={() => onOpen(place.id)} {...stylex.props(s.rowMain)}>
        <PlaceArt place={place} xstyle={s.thumb} />
        <span {...stylex.props(s.grow)}>
          <span {...stylex.props(s.rowName)}>{place.name}</span>
          <span {...stylex.props(s.rowMeta)}>{meta}</span>
          <span {...stylex.props(s.rowMeta)}>{place.hours}</span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={isSaved ? \`Remove \${place.name} from saved\` : \`Save \${place.name}\`}
        onClick={() => onSave(place.id)}
        {...stylex.props(s.save, isSaved && s.saveOn)}>
        <Icon icon={BookmarkIcon} size="md" color="inherit" fill={isSaved ? 'currentColor' : 'none'} />
      </button>
    </li>
  );
}

type Filter = CategoryId | 'all' | 'saved';
const DETENT_NAMES = ['Small', 'Medium', 'Large'];

// ============= PAGE =============

export default function BottomSheetSnapExplorer() {
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const stageRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  const [peek, setPeek] = useState(136);
  const [detent, setDetent] = useState(1);
  const [isHeld, setIsHeld] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => new Set(['kiln', 'lantern']));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [walkStep, setWalkStep] = useState<number | null>(null);

  const sheet = useSpring(0);
  const {camera, live: cameraLive, set: setCamera, flyTo} = useCamera({x: 900, y: 860, z: 0.94});

  const isWide = size.w >= 900;
  const isReady = size.w > 0;
  const detents = useMemo(
    () => [peek, Math.round(size.h * (isWide ? 0.56 : 0.5)), size.h - (isWide ? 40 : 20)],
    [peek, size.h, isWide],
  );
  const detentsRef = useRef(detents);
  detentsRef.current = detents;

  // ---- measuring ----
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const read = () => setSize({w: stage.clientWidth, h: stage.clientHeight});
    read();
    const observer = new ResizeObserver(read);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const selected = useMemo(() => PLACES.find(place => place.id === selectedId) ?? null, [selectedId]);
  const route = selected ? ROUTES.get(selected.id)! : null;
  const isWalking = walkStep !== null && route !== null;
  const isArrived = isWalking && walkStep >= route.legs.length;

  useLayoutEffect(() => {
    if (headRef.current) setPeek(headRef.current.offsetHeight);
  }, [selectedId, isWalking, isReady, isWide]);

  const setSheet = sheet.set;
  const isHeldRef = useRef(false);
  const hasOpened = useRef(false);
  const detentRef = useRef(detent);
  detentRef.current = detent;
  const springTo = sheet.to;
  // First measure places the sheet; later changes of size glide to the detent.
  useLayoutEffect(() => {
    if (!isReady || isHeldRef.current) return;
    if (!hasOpened.current) {
      hasOpened.current = true;
      const first = isWide ? 2 : 1;
      setDetent(first);
      setSheet(detents[first]);
      setCamera({x: isWide ? 960 : 958, y: isWide ? 800 : 850, z: isWide ? 1.02 : 0.74});
      return;
    }
    springTo(detents[detentRef.current], 0, isCalm);
  }, [detents, isReady, isWide, isCalm, setSheet, setCamera, springTo]);

  const settle = useCallback(
    (index: number, velocity = 0) => {
      setDetent(index);
      springTo(detentsRef.current[index], velocity, isCalm);
    },
    [isCalm, springTo],
  );

  // ---- sheet drag ----
  const drag = useRef<{id: number; y: number; from: number; isOn: boolean; lastY: number; lastT: number; v: number} | null>(null);
  const beginDrag = (id: number, y: number, time: number, isOn: boolean) => {
    drag.current = {id, y, from: sheet.live.current, isOn, lastY: y, lastT: time, v: 0};
    if (isOn) {
      isHeldRef.current = true;
      setIsHeld(true);
    }
  };
  const moveDrag = (y: number, time: number) => {
    const d = drag.current;
    if (!d) return;
    const [low, , high] = detentsRef.current;
    let next = d.from + (d.y - y);
    if (next > high) next = high + (next - high) * 0.16;
    if (next < low) next = low - (low - next) * 0.3;
    const dt = Math.max(1, time - d.lastT);
    d.v = d.v * 0.55 + (((d.lastY - y) / dt) * 1000) * 0.45;
    d.lastY = y;
    d.lastT = time;
    sheet.set(next);
  };
  const endDrag = (time: number) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.isOn) return;
    isHeldRef.current = false;
    setIsHeld(false);
    const v = time - d.lastT > 80 ? 0 : d.v;
    const landing = sheet.live.current + v * 0.26;
    const all = detentsRef.current;
    let best = 0;
    all.forEach((value, i) => {
      if (Math.abs(value - landing) < Math.abs(all[best] - landing)) best = i;
    });
    settle(best, clamp(v, -2600, 2600));
  };

  const wasDragged = useRef(false);
  const onSheetDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (e.button !== 0 || target.closest('input, [data-scroll-x]')) return;
    if (detent === 2 && bodyRef.current?.contains(target)) return;
    wasDragged.current = false;
    beginDrag(e.pointerId, e.clientY, e.timeStamp, false);
    // A quick pull leaves the sheet before the first move, so follow the
    // pointer on the window rather than on the sheet.
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== ev.pointerId) return;
      if (d.isOn) moveDrag(ev.clientY, ev.timeStamp);
      else if (Math.abs(ev.clientY - d.y) >= 6) beginDrag(ev.pointerId, d.y, ev.timeStamp, true);
    };
    const up = (ev: PointerEvent) => {
      if (drag.current?.id !== ev.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      wasDragged.current = drag.current.isOn;
      endDrag(ev.timeStamp);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  // At the large height the list scrolls. Pulling down from its very top hands
  // the same touch over to the sheet, which needs non-passive listeners.
  const handoff = useRef({detent, beginDrag, moveDrag, endDrag, settle});
  handoff.current = {detent, beginDrag, moveDrag, endDrag, settle};
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    let startY = 0;
    let mode: 'idle' | 'watch' | 'drag' | 'scroll' = 'idle';
    const start = (e: TouchEvent) => {
      startY = e.touches[0].clientY;
      mode = handoff.current.detent === 2 && e.touches.length === 1 && !(e.target as HTMLElement).closest('[data-scroll-x]') ? 'watch' : 'idle';
    };
    const move = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      if (mode === 'watch') {
        if (y === startY) return;
        mode = y > startY && body.scrollTop <= 0 ? 'drag' : 'scroll';
        if (mode === 'drag') handoff.current.beginDrag(-1, y, e.timeStamp, true);
      }
      if (mode === 'drag') {
        e.preventDefault();
        handoff.current.moveDrag(y, e.timeStamp);
      }
    };
    const end = (e: TouchEvent) => {
      if (mode === 'drag') handoff.current.endDrag(e.timeStamp);
      mode = 'idle';
    };
    // A wheel over a half-open list opens it, the way scrolling does on touch.
    const wheel = (e: WheelEvent) => {
      if (handoff.current.detent < 2 && e.deltaY > 4) {
        e.preventDefault();
        handoff.current.settle(2);
      }
    };
    body.addEventListener('touchstart', start, {passive: true});
    body.addEventListener('touchmove', move, {passive: false});
    body.addEventListener('touchend', end);
    body.addEventListener('touchcancel', end);
    body.addEventListener('wheel', wheel, {passive: false});
    return () => {
      body.removeEventListener('touchstart', start);
      body.removeEventListener('touchmove', move);
      body.removeEventListener('touchend', end);
      body.removeEventListener('touchcancel', end);
      body.removeEventListener('wheel', wheel);
    };
  }, []);

  const onHandleKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const next = {ArrowUp: detent + 1, ArrowDown: detent - 1, Home: 0, End: 2}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    settle(clamp(next, 0, 2));
  };

  // ---- map geometry ----
  const covered = isWide ? 0 : clamp(sheet.value, 0, detents[1]);
  const center = {x: isWide ? (432 + size.w) / 2 : size.w / 2, y: (size.h - covered) / 2};
  const project = (p: Point) => {
    const world = toWorld(p);
    return {x: (world.x - camera.x) * camera.z + center.x, y: (world.y - camera.y) * camera.z + center.y};
  };

  const frameRoute = useCallback(
    (points: Point[], sheetDetent: number) => {
      const world = points.map(toWorld);
      const xs = world.map(p => p.x);
      const ys = world.map(p => p.y);
      const w = Math.max(...xs) - Math.min(...xs);
      const h = Math.max(...ys) - Math.min(...ys);
      const openW = isWide ? size.w - 432 - 240 : size.w - 110;
      const openH = size.h - (isWide ? 280 : Math.min(detentsRef.current[1], detentsRef.current[sheetDetent]) + 170);
      flyTo(
        {x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - (isWide ? 0 : 14), z: clamp(Math.min(openW / Math.max(w, 1), openH / Math.max(h, 1)), 0.5, isWide ? 1.35 : 1.1)},
        isCalm,
      );
    },
    [flyTo, isCalm, isWide, size.h, size.w],
  );

  // ---- map pan, pinch and wheel ----
  const fingers = useRef(new Map<number, Point>());
  const onMapDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
  };
  const onMapMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const before = fingers.current.get(e.pointerId);
    if (!before) return;
    const now = {x: e.clientX, y: e.clientY};
    const c = cameraLive.current;
    const other = [...fingers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
    const share = other ? 0.5 : 1;
    const stretch = other ? Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)) : 1;
    setCamera({x: c.x - ((now.x - before.x) * share) / c.z, y: c.y - ((now.y - before.y) * share) / c.z, z: c.z * stretch});
    fingers.current.set(e.pointerId, now);
  };
  const onMapUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
  };
  const zoomBy = (factor: number) => flyTo({...cameraLive.current, z: clamp(cameraLive.current.z * factor, 0.42, 1.9)}, isCalm);
  const locate = () => {
    const world = toWorld(isWalking ? (route.points[Math.min(walkStep, route.points.length - 1)]) : YOU);
    flyTo({...world, z: Math.max(1, cameraLive.current.z)}, isCalm);
  };

  // ---- actions ----
  const open = (id: string) => {
    setSelectedId(id);
    setWalkStep(null);
    const next = isWide ? 2 : 1;
    settle(next);
    bodyRef.current?.scrollTo({top: 0});
    frameRoute(ROUTES.get(id)!.points, next);
  };
  const close = () => {
    setSelectedId(null);
    setWalkStep(null);
    settle(isWide ? 2 : 1);
    bodyRef.current?.scrollTo({top: 0});
    flyTo({x: isWide ? 960 : 958, y: isWide ? 800 : 850, z: isWide ? 1.02 : 0.74}, isCalm);
  };
  const goToStep = (step: number) => {
    if (!route) return;
    setWalkStep(step);
    settle(0);
    frameRoute(route.points.slice(Math.min(step, route.points.length - 1)), 0);
  };
  const endWalk = () => {
    if (!selected) return;
    setWalkStep(null);
    open(selected.id);
  };
  const toggleSaved = (id: string) =>
    setSaved(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // ---- results ----
  const results = useMemo(() => {
    const words = query.trim().toLowerCase();
    return SORTED.filter(place => {
      if (filter === 'saved' ? !saved.has(place.id) : filter !== 'all' && place.category !== filter) return false;
      return !words || \`\${place.name} \${CATEGORIES[place.category].label} \${place.knownFor} \${streetOf(place)}\`.toLowerCase().includes(words);
    });
  }, [query, filter, saved]);
  const shown = new Set(results.map(place => place.id));
  const nearby = useMemo(
    () =>
      selected
        ? PLACES.filter(place => place.id !== selected.id)
            .sort((a, b) => Math.hypot(a.x - selected.x, a.y - selected.y) - Math.hypot(b.x - selected.x, b.y - selected.y))
            .slice(0, 3)
        : [],
    [selected],
  );

  const bodyFade = clamp((sheet.value - detents[0]) / 70, 0, 1);
  const deepness = clamp((sheet.value - detents[1]) / Math.max(1, detents[2] - detents[1]), 0, 1);
  const you = project(isWalking ? route.points[Math.min(walkStep, route.points.length - 1)] : YOU);
  const routeLine = route?.points.map(p => \`\${p.x} \${p.y}\`).join('L');
  const aheadLine = isWalking ? route.points.slice(walkStep).map(p => \`\${p.x} \${p.y}\`).join('L') : routeLine;
  const labelsFit = camera.z >= 0.7;
  const remaining = isWalking ? route.legs.slice(walkStep).reduce((sum, leg) => sum + leg.units, 0) : 0;

  return (
    <main
      ref={stageRef}
      style={palette}
      onKeyDown={e => {
        if (e.key === 'Escape' && selected) (isWalking ? endWalk : close)();
      }}
      {...stylex.props(s.stage)}>
      <div {...stylex.props(s.world)}>
      <div
        onPointerDown={onMapDown}
        onPointerMove={onMapMove}
        onPointerUp={onMapUp}
        onPointerCancel={onMapUp}
        onWheel={e => setCamera({...cameraLive.current, z: cameraLive.current.z * Math.exp(-e.deltaY * 0.0016)})}
        {...stylex.props(s.map)}>
        <svg role="img" aria-label="Map of the Old Harbor neighborhood" {...stylex.props(s.mapSvg)}>
          <g transform={\`translate(\${center.x - camera.x * camera.z} \${center.y - camera.y * camera.z}) scale(\${camera.z})\`}>
            <MapArt />
            {routeLine && (
              <g transform={\`rotate(\${TILT} \${PIVOT.x} \${PIVOT.y})\`} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d={\`M\${routeLine}\`} stroke="var(--map-halo)" strokeWidth={11 / camera.z} />
                {isWalking && <path d={\`M\${routeLine}\`} stroke="var(--color-border-emphasized)" strokeWidth={6 / camera.z} />}
                <path d={\`M\${aheadLine}\`} stroke="var(--saunter)" strokeWidth={isWalking ? 6 / camera.z : 5.5 / camera.z} strokeDasharray={isWalking ? undefined : \`0.1 \${11 / camera.z}\`} />
              </g>
            )}
          </g>
        </svg>
      </div>

      {isReady && (
        <>
          <div aria-hidden="true" style={{transform: \`translate(\${you.x}px, \${you.y}px)\`}} {...stylex.props(s.you)}>
            <div {...stylex.props(s.youHalo)} />
            <div {...stylex.props(s.youDot)} />
          </div>
          {PLACES.map(place => {
            const at = project(place);
            const isOn = place.id === selectedId;
            const isShown = selected ? isOn || (!isWalking && nearby.includes(place)) : shown.has(place.id);
            return (
              <button
                key={place.id}
                type="button"
                aria-label={\`\${place.name}, \${minuteLabel(place.id)} walk\`}
                aria-pressed={isOn}
                tabIndex={isShown ? 0 : -1}
                onClick={() => open(place.id)}
                style={{transform: \`translate(\${at.x}px, \${at.y}px)\`, zIndex: isOn ? 2 : 1}}
                {...stylex.props(s.pin, !isShown && s.pinHidden)}>
                {isOn && <span {...stylex.props(s.pinStem)} />}
                <span style={{backgroundColor: CATEGORIES[place.category].color}} {...stylex.props(s.pinDisc, isOn && s.pinDiscOn)}>
                  <Icon icon={CATEGORIES[place.category].icon} size="sm" color="inherit" />
                </span>
                {(labelsFit || isOn) && <span {...stylex.props(s.pinLabel)}>{place.name}</span>}
              </button>
            );
          })}
        </>
      )}

      </div>

      {!isWide && <div aria-hidden="true" style={{opacity: deepness * 0.8}} {...stylex.props(s.scrim)} />}

      <div style={{opacity: isWide ? 1 : 1 - deepness, visibility: !isWide && (deepness > 0.9 || isWalking) ? 'hidden' : 'visible'}} {...stylex.props(s.controls, isWide ? s.controlsWide : s.controlsPhone)}>
        <div {...stylex.props(s.controlGroup)}>
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.35)} {...stylex.props(s.control)}>
            <Icon icon={PlusIcon} size="md" color="inherit" />
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.35)} {...stylex.props(s.control, s.controlSplit)}>
            <Icon icon={MinusIcon} size="md" color="inherit" />
          </button>
        </div>
        <div {...stylex.props(s.controlGroup)}>
          <button type="button" aria-label="Show where I am" onClick={locate} {...stylex.props(s.control)}>
            <Icon icon={LocateFixedIcon} size="md" color="inherit" />
          </button>
        </div>
      </div>

      {isWalking && selected && (
        <section
          aria-label="Walking directions"
          aria-live="polite"
          style={isWide ? {left: center.x - 200, width: 400} : {left: 12, right: 12}}
          {...stylex.props(s.banner)}>
          <TurnGlyph turn={isArrived ? 'arrive' : route.legs[walkStep].turn} size={34} />
          <div {...stylex.props(s.grow)}>
            <div {...stylex.props(s.bannerTitle)}>{isArrived ? \`You are at \${selected.name}\` : legText(route.legs[walkStep])}</div>
            <div {...stylex.props(s.bannerSub)}>{isArrived ? selected.hours : \`Walk \${feet(route.legs[walkStep].units)}\`}</div>
          </div>
          <div {...stylex.props(s.bannerNav)}>
            <button type="button" aria-label="Previous step" disabled={walkStep === 0} onClick={() => goToStep(walkStep - 1)} {...stylex.props(s.bannerButton)}>
              <Icon icon={ChevronLeftIcon} size="md" color="inherit" />
            </button>
            <button type="button" aria-label="Next step" disabled={isArrived} onClick={() => goToStep(walkStep + 1)} {...stylex.props(s.bannerButton)}>
              <Icon icon={ChevronRightIcon} size="md" color="inherit" />
            </button>
          </div>
        </section>
      )}

      {isHeld &&
        detents.map((value, i) => {
          const isTarget = Math.abs(value - sheet.value) === Math.min(...detents.map(d => Math.abs(d - sheet.value)));
          return <div key={DETENT_NAMES[i]} aria-hidden="true" style={{bottom: value + (isWide ? 18 : -2), left: isWide ? 422 : 6, width: isTarget ? 26 : 14}} {...stylex.props(s.tick, isTarget && s.tickOn)} />;
        })}

      <section
        aria-label={selected ? selected.name : 'Places near you'}
        style={{height: Math.max(0, sheet.value), visibility: isReady ? 'visible' : 'hidden'}}
        onPointerDown={onSheetDown}
        onClickCapture={e => {
          if (!wasDragged.current) return;
          wasDragged.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
        {...stylex.props(s.sheet, isWide && s.sheetWide)}>
        <div ref={headRef} {...stylex.props(s.head)}>
          <button
            type="button"
            role="slider"
            aria-label="Sheet height"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={2}
            aria-valuenow={detent}
            aria-valuetext={DETENT_NAMES[detent]}
            onKeyDown={onHandleKey}
            onClick={() => settle(detent === 2 ? 1 : detent + 1)}
            {...stylex.props(s.handle)}>
            <span {...stylex.props(s.grip, isHeld && s.gripHeld)} />
          </button>

          {!selected && (
            <>
              <div {...stylex.props(s.headRow)}>
                <SaunterMark />
                <div {...stylex.props(s.grow)}>
                  <h1 {...stylex.props(s.title)}>Old Harbor</h1>
                  <div aria-live="polite" {...stylex.props(s.sub)}>
                    {results.length === PLACES.length ? \`\${results.length} places within \${FARTHEST} minutes\` : \`\${results.length} of \${PLACES.length} places\`}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.searchRow)}>
                <TextInput
                  label="Search places"
                  isLabelHidden
                  size="lg"
                  width="100%"
                  placeholder="Search places or streets"
                  startIcon={<Icon icon={SearchIcon} size="sm" />}
                  hasClear
                  value={query}
                  onChange={value => setQuery(value)}
                  onFocus={() => settle(2)}
                />
              </div>
            </>
          )}

          {selected && (
            <>
              <div {...stylex.props(s.headRow)}>
                <div {...stylex.props(s.grow)}>
                  <h1 {...stylex.props(s.title)}>{selected.name}</h1>
                  <div {...stylex.props(s.sub)}>
                    {isArrived ? 'You have arrived' : isWalking ? \`\${minutesOf(remaining)} min left, \${feet(remaining)}\` : \`\${CATEGORIES[selected.category].label} on \${streetOf(selected)}\`}
                  </div>
                </div>
                {!isWalking && <IconButton label="Back to all places" variant="secondary" size="lg" icon={<Icon icon={XIcon} size="sm" />} onClick={close} />}
                {isWalking && <Button label={isArrived ? 'Done' : 'End walk'} variant="secondary" size="lg" onClick={endWalk} />}
              </div>
              {!isWalking && (
                <div {...stylex.props(s.actions)}>
                  <Button
                    label={\`Start walk, \${minuteLabel(selected.id)}\`}
                    variant="primary"
                    size="lg"
                    icon={<Icon icon={FootprintsIcon} size="sm" color="inherit" />}
                    style={{backgroundColor: 'var(--saunter)', color: 'var(--saunter-on)', flex: '1 1 auto'}}
                    onClick={() => goToStep(0)}
                  />
                  <Button
                    label={saved.has(selected.id) ? 'Saved' : 'Save'}
                    variant="secondary"
                    size="lg"
                    style={{flexShrink: 0}}
                    icon={<Icon icon={BookmarkIcon} size="sm" fill={saved.has(selected.id) ? 'currentColor' : 'none'} />}
                    onClick={() => toggleSaved(selected.id)}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div ref={bodyRef} inert={detent === 0 && !isHeld} style={{opacity: bodyFade}} {...stylex.props(s.body, detent === 2 ? s.bodyOpen : s.bodyHeld)}>
          {!selected && (
            <>
              <div data-scroll-x="" role="group" aria-label="Filter places" {...stylex.props(s.chips)}>
                {(['all', 'saved', ...CATEGORY_IDS] as Filter[]).map(id => {
                  const label = id === 'all' ? 'All' : id === 'saved' ? 'Saved' : CATEGORIES[id].label;
                  const glyph = id === 'all' ? null : id === 'saved' ? BookmarkIcon : CATEGORIES[id].icon;
                  return (
                    <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} {...stylex.props(s.chip, filter === id && s.chipOn)}>
                      {glyph && <Icon icon={glyph} size="sm" color="inherit" />}
                      {label}
                    </button>
                  );
                })}
              </div>
              {results.length === 0 ? (
                <EmptyState
                  title={filter === 'saved' && !query ? 'Nothing saved yet' : 'No places match'}
                  description={filter === 'saved' && !query ? 'Tap the bookmark on a place to keep it here.' : 'Try a street name, or a dish you want.'}
                  actions={<Button label="Show all places" variant="secondary" onClick={() => { setQuery(''); setFilter('all'); }} />}
                />
              ) : (
                <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
                  {results.map(place => (
                    <PlaceRow key={place.id} place={place} meta={\`\${CATEGORIES[place.category].label}, \${minuteLabel(place.id)} walk\`} isSaved={saved.has(place.id)} onOpen={open} onSave={toggleSaved} />
                  ))}
                </ul>
              )}
            </>
          )}

          {selected && route && (
            <>
              <PlaceArt place={selected} xstyle={s.hero} />
              <p {...stylex.props(s.note)}>{selected.note}</p>
              <dl {...stylex.props(s.facts)}>
                <dt {...stylex.props(s.factLabel)}>Hours</dt>
                <dd {...stylex.props(s.factValue)}>{selected.hours}</dd>
                <dt {...stylex.props(s.factLabel)}>Known for</dt>
                <dd {...stylex.props(s.factValue)}>{selected.knownFor}</dd>
              </dl>
              <h2 {...stylex.props(s.section)}>The walk</h2>
              <ol {...stylex.props(s.steps)}>
                {route.legs.map(leg => (
                  <li key={leg.street + leg.units} {...stylex.props(s.step)}>
                    <span {...stylex.props(s.stepIcon)}>
                      <TurnGlyph turn={leg.turn} size={16} />
                    </span>
                    <span>{legText(leg)}</span>
                    <span {...stylex.props(s.stepLength)}>{feet(leg.units)}</span>
                  </li>
                ))}
              </ol>
              <h2 {...stylex.props(s.section)}>Close by</h2>
              <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
                {nearby.map(place => (
                  <PlaceRow key={place.id} place={place} meta={\`\${CATEGORIES[place.category].label} on \${streetOf(place)}\`} isSaved={saved.has(place.id)} onOpen={open} onSave={toggleSaved} />
                ))}
              </ul>
            </>
          )}
          <div {...stylex.props(s.bottomPad)} />
        </div>
      </section>
    </main>
  );
}
`;export{e as default};