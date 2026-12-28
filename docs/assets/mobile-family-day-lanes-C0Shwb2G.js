var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kinloop, one family's day in four lanes, with a line drawn wherever someone
 * drives someone else.
 *
 * Frame: header | seven days | four faces over four lanes | the hours | a dock
 * that says the one thing to sort out, or what is next.
 *
 * A drive sits in the driver's lane and in the child's lane, in the driver's
 * color. When the driver is already busy it turns red in both. Pick another
 * driver, or move it, and every mark on the page is worked out again.
 *
 * Responsive contract: one 430px column at every width, full height. Lanes share
 * the width evenly; only the hours scroll.
 *
 * Color policy: tokens, one color per person, red only for a clash.
 *
 * Fixture policy: fixed at Friday, June 12, 1:15 PM. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CarIcon, ClockIcon, MapPinIcon, MinusIcon, PlusIcon, UserPlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #151316)',
  '--page': 'light-dark(#F4EFEE, #1E1B1F)',
  '--color-accent': 'light-dark(#B93A24, #FF9B85)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35100A)',
  '--color-accent-muted': 'light-dark(#FBE3DD, #4A231B)',
  '--clash': 'light-dark(#D3262F, #FF6B70)',
  '--clash-soft': 'light-dark(#FDE4E4, #4A1D21)',
  '--p0': 'light-dark(#8A3FA0, #DFA3F0)',
  '--p0-soft': 'light-dark(#F3E6F7, #38243F)',
  '--p1': 'light-dark(#0D7A70, #6FD6C9)',
  '--p1-soft': 'light-dark(#DDF2EF, #163733)',
  '--p2': 'light-dark(#B65A00, #FFB968)',
  '--p2-soft': 'light-dark(#FCEBD5, #40301C)',
  '--p3': 'light-dark(#2E62C9, #93B7FF)',
  '--p3-soft': 'light-dark(#E2ECFC, #202E4A)',
  '--p4': 'light-dark(#5E5A62, #BDB8C2)',
  '--on-person': 'light-dark(#FFFFFF, #17141A)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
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
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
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
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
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
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time. A new one replaces the last. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const count = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    count.current += 1;
    setToast({id: count.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function Toast({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.tap, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= FAMILY =============

const PEOPLE = [
  {name: 'Priya', isAdult: true},
  {name: 'Marcus', isAdult: true},
  {name: 'Zoe', isAdult: false},
  {name: 'Theo', isAdult: false},
];
const NEIGHBOR = 4;
const nameOf = (id: number) => PEOPLE[id]?.name ?? 'Dana next door';

/** \`driver\` marks a drive: null means nobody has it yet. Hours are decimals. */
interface Plan {
  id: string;
  day: number;
  title: string;
  who: number[];
  start: number;
  end: number;
  place?: string;
  driver?: number | null;
}

const DAYS = [
  {short: 'Mon', name: 'Monday', date: 8},
  {short: 'Tue', name: 'Tuesday', date: 9},
  {short: 'Wed', name: 'Wednesday', date: 10},
  {short: 'Thu', name: 'Thursday', date: 11},
  {short: 'Fri', name: 'Friday', date: 12},
  {short: 'Sat', name: 'Saturday', date: 13},
  {short: 'Sun', name: 'Sunday', date: 14},
];
const TODAY = 4;
const NOW = 13.25;
const FIRST = 7;
const LAST = 21;
const HOUR = 72;

const START: Plan[] = [
  ...[0, 1, 2, 3, 4].flatMap((day): Plan[] => [
    {id: \`drop\${day}\`, day, title: 'School run', who: [2, 3], start: 8, end: 8.5, driver: day % 2 === 0 ? 1 : 0, place: 'Alder Street School'},
    {id: \`school\${day}\`, day, title: 'School', who: [2, 3], start: 8.5, end: 15, place: 'Alder Street School'},
    {id: \`work0-\${day}\`, day, title: 'Work', who: [0], start: 9, end: day === TODAY ? 14.5 : 15},
    {id: \`work1-\${day}\`, day, title: 'Work', who: [1], start: 9, end: day === TODAY ? 14.5 : 17},
  ]),
  ...[0, 1, 2, 3].map(
    (day): Plan => ({id: \`home\${day}\`, day, title: 'Pickup', who: [2, 3], start: 15, end: 15.5, driver: 0, place: 'Alder Street School'}),
  ),
  {id: 'review', day: TODAY, title: 'Review', who: [0], start: 14.5, end: 16, place: 'Video call'},
  {id: 'home4', day: TODAY, title: 'Pickup', who: [2, 3], start: 15, end: 15.5, driver: 0, place: 'Alder Street School'},
  {id: 'piano-go', day: TODAY, title: 'To piano', who: [2], start: 16, end: 16.5, driver: 0, place: 'Ms. Okafor, 12 Elm'},
  {id: 'piano', day: TODAY, title: 'Piano', who: [2], start: 16.5, end: 17.5, place: 'Ms. Okafor, 12 Elm'},
  {id: 'soccer-go', day: TODAY, title: 'To soccer', who: [3], start: 16.25, end: 16.75, driver: 1, place: 'Hollis Field'},
  {id: 'soccer', day: TODAY, title: 'Soccer', who: [1, 3], start: 16.75, end: 18, place: 'Hollis Field'},
  {id: 'dinner', day: TODAY, title: 'Dinner at Nana’s', who: [0, 1, 2, 3], start: 18.5, end: 20, place: '40 Quarry Road'},
  {id: 'swim', day: 1, title: 'Swimming', who: [2, 3], start: 16, end: 17},
  {id: 'dentist', day: 2, title: 'Dentist', who: [3], start: 16, end: 16.75},
  {id: 'book', day: 3, title: 'Book club', who: [0], start: 19, end: 20.5},
  {id: 'game-go', day: 5, title: 'To game', who: [3], start: 9, end: 9.5, driver: 1, place: 'Hollis Field'},
  {id: 'game', day: 5, title: 'Soccer game', who: [1, 3], start: 9.5, end: 11, place: 'Hollis Field'},
  {id: 'market', day: 5, title: 'Market', who: [0], start: 10, end: 11.5},
  {id: 'party', day: 5, title: 'Ada’s party', who: [2], start: 14, end: 16.5},
  {id: 'party-go', day: 5, title: 'To party', who: [2], start: 13.5, end: 14, driver: 0, place: '9 Linden Way'},
];

/** What keeps this person from driving then, if anything. */
function busyWith(plans: Plan[], person: number, drive: Plan): Plan | undefined {
  return plans.find(
    each =>
      each.id !== drive.id &&
      each.day === drive.day &&
      (each.driver === person || (each.driver === undefined && each.who.includes(person))) &&
      each.start < drive.end &&
      each.end > drive.start,
  );
}

function clashes(plans: Plan[], day: number): Plan[] {
  return plans.filter(
    each =>
      each.day === day &&
      each.driver !== undefined &&
      (each.driver === null || (each.driver !== NEIGHBOR && busyWith(plans, each.driver, each) != null)),
  );
}

function clock(hour: number, isShort = false): string {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  const twelve = whole % 12 === 0 ? 12 : whole % 12;
  const tail = isShort ? '' : whole < 12 ? ' AM' : ' PM';
  return \`\${twelve}\${minutes === 0 && isShort ? '' : \`:\${String(minutes).padStart(2, '0')}\`}\${tail}\`;
}

/** Neighboring lanes share one wide block; others get one block each. */
function runsOf(lanes: number[]): {from: number; count: number}[] {
  const runs: {from: number; count: number}[] = [];
  for (const lane of [...lanes].sort()) {
    const last = runs[runs.length - 1];
    if (last && last.from + last.count === lane) last.count += 1;
    else runs.push({from: lane, count: 1});
  }
  return runs;
}

// ============= FACES =============

const FACES = [
  {skin: '#C98F68', hair: '#2B1B1A', shirt: '#8A3FA0'},
  {skin: '#7A4E36', hair: '#17110F', shirt: '#0D7A70'},
  {skin: '#B57B56', hair: '#3A211B', shirt: '#D9760A'},
  {skin: '#A66E4B', hair: '#1F1512', shirt: '#2E62C9'},
  {skin: '#F0C7A4', hair: '#B9B4BD', shirt: '#77717D'},
];

function Face({id, size}: {id: number; size: number}) {
  const face = FACES[id];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{display: 'block', borderRadius: '50%', flexShrink: 0}}>
      <rect width="40" height="40" fill={\`var(--p\${id}-soft, var(--color-overlay-pressed))\`} />
      {id === 0 && <path d="M9 34V18C9 8 14 5 20 5s11 3 11 13v16Z" fill={face.hair} />}
      {id === 2 && (
        <g fill={face.hair}>
          <circle cx="9" cy="15" r="5.5" />
          <circle cx="31" cy="15" r="5.5" />
        </g>
      )}
      <path d="M7 41c1-8 6-11 13-11s12 3 13 11Z" fill={face.shirt} />
      <path d="M16.500 25h7v6a3.500 3.500 0 0 1-7 0Z" fill={face.skin} />
      <ellipse cx="20" cy="19" rx="8" ry="9.200" fill={face.skin} />
      {id === 0 && <path d="M12 19c0-7 4-9 9-10 4 1 7 4 7 10 2-9-1-13-8-13s-10 4-8 13Z" fill={face.hair} />}
      {id === 1 && (
        <g fill={face.hair}>
          <path d="M12 16c-1-8 3-10 8-10s9 2 8 10c-1-4-3-5-8-5s-7 1-8 5Z" />
          <path d="M12 20c0 6 3 9 8 9s8-3 8-9c-1 3-3 4-4 3.500-2-1-6-1-8 0-1 .5-3-.5-4-3.500Z" />
        </g>
      )}
      {id === 2 && <path d="M12 17c-1-8 3-11 8-11s9 3 8 11c-2-4-5-6-8-6s-6 2-8 6Z" fill={face.hair} />}
      {id === 3 && <path d="M12 17c-2-6 1-9 4-9 1-3 7-3 9 0 4 1 4 6 3 9-1-4-4-5-7-4.500C17 13 14 13 12 17Z" fill={face.hair} />}
      {id === 4 && <path d="M12 18c-2-8 3-11 8-11s10 3 8 11c0-5-4-6-8-6s-8 1-8 6Z" fill={face.hair} />}
      <circle cx="17" cy="19.500" r="1.100" fill="#1B1213" />
      <circle cx="23" cy="19.500" r="1.100" fill="#1B1213" />
      <path d="M17.500 23.600c1.500 1.300 3.500 1.300 5 0" fill="none" stroke={id === 1 ? '#E8C3AC' : '#5B2A20'} strokeWidth="1.100" strokeLinecap="round" />
    </svg>
  );
}

function Knot() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" fill="none" strokeWidth="3.400">
      <circle cx="11" cy="11" r="6.500" stroke="var(--p0)" />
      <circle cx="19" cy="11" r="6.500" stroke="var(--p1)" />
      <circle cx="19" cy="19" r="6.500" stroke="var(--p3)" />
      <circle cx="11" cy="19" r="6.500" stroke="var(--p2)" />
    </svg>
  );
}

// ============= STYLES =============

const RAIL = 40;

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  week: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', paddingInline: '12px', flexShrink: 0},
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '58px',
    borderRadius: '16px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  dayOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  date: {fontSize: '18px', lineHeight: '22px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  dateOff: {color: 'var(--color-text-primary)'},
  mark: {width: '6px', height: '6px', borderRadius: '3px', marginBlockStart: '2px'},
  faces: {
    display: 'grid',
    gridTemplateColumns: \`\${RAIL}px repeat(4, minmax(0, 1fr))\`,
    flexShrink: 0,
    paddingInlineEnd: '12px',
    paddingBlock: '12px 8px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  face: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 600,
  },
  canvas: {position: 'relative', height: \`\${(LAST - FIRST) * HOUR + 20}px\`, marginInlineEnd: '12px', marginBlockStart: '10px'},
  hour: {position: 'absolute', insetInline: 0, display: 'flex', alignItems: 'center', height: '0px'},
  hourText: {
    width: \`\${RAIL - 6}px\`,
    flexShrink: 0,
    textAlign: 'end',
    fontSize: '12px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  hourLine: {flexGrow: 1, height: '1px', marginInlineStart: '6px', backgroundColor: 'var(--color-border)'},
  lanes: {position: 'absolute', insetBlock: 0, insetInlineStart: \`\${RAIL}px\`, insetInlineEnd: 0},
  block: {
    position: 'absolute',
    boxSizing: 'border-box',
    paddingInline: '8px',
    paddingBlock: '5px',
    display: 'flex',
    alignItems: 'flex-start',
    borderRadius: '10px',
    overflow: 'clip',
    fontSize: '13px',
    lineHeight: '17px',
    fontWeight: 600,
    transitionProperty: 'top, left, width, height, background-color, opacity',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    outlineOffset: '-2px',
  },
  shared: {justifyContent: 'center'},
  label: {position: 'sticky', top: '8px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis'},
  labelDrive: {whiteSpace: 'nowrap'},
  drive: {alignItems: 'center', zIndex: 3, color: 'var(--on-person)', boxShadow: '0 0 0 2px var(--stage)'},
  driveClash: {backgroundColor: 'var(--clash)'},
  past: {opacity: 0.5},
  links: {
    position: 'absolute',
    inset: 0,
    zIndex: 2,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  now: {position: 'absolute', insetInlineStart: '2px', insetInlineEnd: 0, zIndex: 6, display: 'flex', alignItems: 'center', height: '0px', pointerEvents: 'none'},
  nowChip: {
    paddingInline: '5px',
    borderRadius: '8px',
    fontSize: '12px',
    lineHeight: '18px',
    fontWeight: 700,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    fontVariantNumeric: 'tabular-nums',
  },
  nowLine: {flexGrow: 1, height: '2px', backgroundColor: 'var(--color-accent)'},
  dock: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '84px',
    paddingInline: '20px 16px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(14px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    transitionProperty: 'background-color',
    transitionDuration: '240ms',
  },
  dockClash: {backgroundColor: 'var(--clash-soft)', borderBlockStartColor: 'transparent'},
  dockTitle: {margin: 0, fontSize: '16px', lineHeight: '21px', fontWeight: 650, textWrap: 'balance'},
  dockNote: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  dockNoteClash: {color: 'var(--color-text-primary)'},
  dockButton: {height: '48px', borderRadius: '16px', paddingInline: '18px', fontSize: '15px', fontWeight: 600, flexShrink: 0},
  facts: {display: 'flex', flexDirection: 'column', gap: '10px'},
  fact: {display: 'flex', alignItems: 'center', gap: '10px', fontSize: '15px', lineHeight: '21px', fontVariantNumeric: 'tabular-nums'},
  mover: {display: 'flex', alignItems: 'center', gap: '8px'},
  moverTime: {flexGrow: 1, fontSize: '19px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  drivers: {margin: 0, marginInline: '-10px', padding: 0, listStyleType: 'none'},
  driver: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '64px',
    paddingInline: '10px',
    borderRadius: '18px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  driverOn: {backgroundColor: 'var(--color-overlay-hover)'},
  driverName: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  busy: {color: 'var(--clash)'},
  tick: {width: '24px', height: '24px', flexShrink: 0},
  whoRow: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px'},
  who: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '10px',
    borderRadius: '18px',
    fontSize: '14px',
    fontWeight: 600,
    opacity: 0.55,
  },
  whoOn: {opacity: 1, backgroundColor: 'var(--color-overlay-hover)'},
});

// ============= PAGE =============

export default function MobileFamilyDayLanes() {
  const [plans, setPlans] = useState(START);
  const [day, setDay] = useState(TODAY);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastId, setLastId] = useState('home4');
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [who, setWho] = useState<number[]>([2]);
  const [hour, setHour] = useState('17');
  const {toast, show, clear} = useToast();
  const scroller = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scroller.current?.scrollTo({top: (day === TODAY ? 12.6 - FIRST : 0) * HOUR});
  }, [day]);

  const today = plans.filter(each => each.day === day).sort((a, b) => a.start - b.start);
  const clash = clashes(plans, day);
  const first = clash[0];
  const next = today.find(each => (day === TODAY ? each.start > NOW : true) && each.driver !== undefined) ?? today.find(each => day !== TODAY || each.start > NOW);
  const open = plans.find(each => each.id === lastId);
  const isDrive = open?.driver !== undefined;
  const openBusy = open && typeof open.driver === 'number' && open.driver !== NEIGHBOR ? busyWith(plans, open.driver, open) : undefined;

  const canWait =
    open != null &&
    openBusy != null &&
    typeof open.driver === 'number' &&
    busyWith(plans, open.driver, {...open, start: openBusy.end, end: openBusy.end + open.end - open.start}) == null;

  const openPlan = (id: string) => {
    clear();
    setLastId(id);
    setOpenId(id);
  };

  const change = (id: string, patch: Partial<Plan>) =>
    setPlans(all => all.map(each => (each.id === id ? {...each, ...patch} : each)));

  const setDriver = (drive: Plan, driver: number) => {
    const before = drive.driver;
    change(drive.id, {driver});
    setOpenId(null);
    show(\`\${nameOf(driver)} has \${drive.title.toLowerCase()} at \${clock(drive.start)}\`, () => change(drive.id, {driver: before}));
  };

  const shift = (plan: Plan, by: number) => {
    const start = Math.max(FIRST, Math.min(LAST - (plan.end - plan.start), plan.start + by));
    change(plan.id, {start, end: start + plan.end - plan.start});
  };

  const add = () => {
    const start = Number(hour);
    const id = \`added-\${plans.length}\`;
    setPlans(all => [...all, {id, day, title: title.trim(), who, start, end: start + 1}]);
    setIsAdding(false);
    show(\`Added \${title.trim()} at \${clock(start)}\`, () => setPlans(all => all.filter(each => each.id !== id)));
    setTitle('');
    scroller.current?.scrollTo({top: (start - 1.5 - FIRST) * HOUR});
  };

  const lane = (index: number) => \`\${index * 25}%\`;
  const top = (at: number) => (at - FIRST) * HOUR;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Knot />
            <Heading level={1} xstyle={shell.title}>
              {day === TODAY ? 'Today' : DAYS[day].name}
            </Heading>
          </div>
          <IconButton
            label="Add to this day"
            variant="ghost"
            icon={<Icon icon={PlusIcon} size="lg" />}
            xstyle={shell.round}
            onClick={() => setIsAdding(true)}
          />
        </header>

        <div role="group" aria-label="Day" {...stylex.props(s.week)}>
          {DAYS.map((each, i) => {
            const hasClash = clashes(plans, i).length > 0;
            return (
              <button
                key={each.short}
                type="button"
                aria-pressed={i === day}
                aria-label={\`\${each.name}, June \${each.date}\${hasClash ? ', needs a driver' : ''}\`}
                {...stylex.props(shell.tap, s.day, i === day && s.dayOn)}
                onClick={() => setDay(i)}>
                {each.short}
                <span {...stylex.props(s.date, i !== day && s.dateOff)}>{each.date}</span>
                <span
                  {...stylex.props(s.mark)}
                  style={{backgroundColor: hasClash ? (i === day ? 'currentColor' : 'var(--clash)') : 'transparent'}}
                />
              </button>
            );
          })}
        </div>

        <div {...stylex.props(s.faces)}>
          <span />
          {PEOPLE.map((person, i) => (
            <span key={person.name} {...stylex.props(s.face)}>
              <Face id={i} size={40} />
              {person.name}
            </span>
          ))}
        </div>

        <main ref={scroller} {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.canvas)}>
            {Array.from({length: LAST - FIRST + 1}, (_, i) => (
              <div key={i} aria-hidden="true" {...stylex.props(s.hour)} style={{top: i * HOUR}}>
                <span
                  {...stylex.props(s.hourText)}
                  style={{visibility: day === TODAY && Math.abs(FIRST + i - NOW) < 0.3 ? 'hidden' : 'visible'}}>
                  {clock(FIRST + i, true)}
                </span>
                <span {...stylex.props(s.hourLine)} />
              </div>
            ))}
            <div {...stylex.props(s.lanes)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.links)}>
                {today.map(plan => {
                  if (typeof plan.driver !== 'number' || plan.driver === NEIGHBOR) return null;
                  const isClash = clash.includes(plan);
                  const y = (((plan.start + plan.end) / 2 - FIRST) * HOUR * 100) / ((LAST - FIRST) * HOUR + 20);
                  const far = Math.max(...plan.who);
                  return (
                    <path
                      key={plan.id}
                      d={\`M\${plan.driver * 25 + 12} \${y}H\${far * 25 + 12}\`}
                      stroke={isClash ? 'var(--clash)' : \`var(--p\${plan.driver})\`}
                      strokeWidth="3"
                      strokeDasharray={isClash ? '5 5' : undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>
              {today.flatMap(plan => {
                const isPlanDrive = plan.driver !== undefined;
                const isClash = clash.includes(plan);
                const isPast = day === TODAY && plan.end <= NOW;
                const lanes = isPlanDrive && typeof plan.driver === 'number' && plan.driver !== NEIGHBOR ? [plan.driver, ...plan.who] : plan.who;
                const runs = isPlanDrive ? lanes.map(from => ({from, count: 1})) : runsOf(lanes);
                return runs.map((run, i) => {
                  const height = (plan.end - plan.start) * HOUR - 2;
                  const color = isPlanDrive ? \`var(--p\${plan.driver ?? NEIGHBOR})\` : undefined;
                  return (
                    <button
                      key={\`\${plan.id}-\${i}\`}
                      type="button"
                      tabIndex={i === 0 ? 0 : -1}
                      aria-label={\`\${plan.title}, \${clock(plan.start)} to \${clock(plan.end)}, \${plan.who.map(nameOf).join(' and ')}\${isPlanDrive ? \`, driver \${plan.driver == null ? 'needed' : nameOf(plan.driver)}\` : ''}\${isClash ? ', clash' : ''}\`}
                      {...stylex.props(
                        shell.tap,
                        s.block,
                        run.count > 1 && s.shared,
                        isPlanDrive && s.drive,
                        isClash && s.driveClash,
                        isPast && s.past,
                      )}
                      style={{
                        top: top(plan.start) + 1,
                        height,
                        left: \`calc(\${lane(run.from)} + 2px)\`,
                        width: \`calc(\${run.count * 25}% - 4px)\`,
                        ...(isClash
                          ? {}
                          : {
                              backgroundColor: isPlanDrive
                                ? color
                                : run.count > 2
                                  ? 'var(--color-accent-muted)'
                                  : run.count > 1
                                    ? \`color-mix(in oklab, var(--p\${run.from}-soft), var(--p\${run.from + 1}-soft))\`
                                    : \`var(--p\${run.from}-soft)\`,
                            }),
                      }}
                      onClick={() => openPlan(plan.id)}>
                      <span {...stylex.props(s.label, isPlanDrive && s.labelDrive)}>{plan.title}</span>
                    </button>
                  );
                });
              })}
            </div>
            {day === TODAY && (
              <div {...stylex.props(s.now)} style={{top: top(NOW)}}>
                <span {...stylex.props(s.nowChip)}>1:15</span>
                <span {...stylex.props(s.nowLine)} />
              </div>
            )}
          </div>
        </main>

        <footer aria-live="polite" {...stylex.props(s.dock, first != null && s.dockClash)}>
          <div {...stylex.props(shell.grow)}>
            {first ? (
              <>
                <p {...stylex.props(s.dockTitle)}>
                  {first.driver === null
                    ? \`Nobody has \${first.title.toLowerCase()} at \${clock(first.start)}\`
                    : \`\${nameOf(first.driver ?? 0)} can’t do \${first.title.toLowerCase()} at \${clock(first.start)}\`}
                </p>
                {typeof first.driver === 'number' && (
                  <p {...stylex.props(s.dockNote, s.dockNoteClash)}>
                    {busyWith(plans, first.driver, first)?.title} runs until {clock(busyWith(plans, first.driver, first)?.end ?? 0, true)}
                  </p>
                )}
              </>
            ) : next ? (
              <>
                <p {...stylex.props(s.dockTitle)}>
                  {next.title} at {clock(next.start)}
                </p>
                <p {...stylex.props(s.dockNote)}>
                  {typeof next.driver === 'number' ? \`\${nameOf(next.driver)} is driving \` : ''}
                  {next.who.map(nameOf).join(' and ')}
                </p>
              </>
            ) : (
              <p {...stylex.props(s.dockTitle)}>{today.length === 0 ? 'Nothing planned. Enjoy it.' : 'That’s everything for today.'}</p>
            )}
          </div>
          {first && (
            <Button label="Find a driver" variant="primary" xstyle={s.dockButton} onClick={() => openPlan(first.id)} />
          )}
        </footer>
        <Toast toast={toast} bottom={98} onClear={clear} />
      </div>

      <BottomSheet
        isOpen={openId != null}
        onOpenChange={isOpen => !isOpen && setOpenId(null)}
        label={open?.title ?? 'Event'}
        height="hug"
        padding={5}
        style={SHEET}>
        {open && (
          <div {...stylex.props(shell.sheetBody)}>
            <div {...stylex.props(s.facts)}>
              <Heading level={2} xstyle={shell.title}>
                {open.title}
              </Heading>
              <span {...stylex.props(s.fact)}>
                <Icon icon={isDrive ? CarIcon : ClockIcon} size="sm" color="secondary" />
                {open.who.map(nameOf).join(', ')}
              </span>
              {open.place && (
                <span {...stylex.props(s.fact)}>
                  <Icon icon={MapPinIcon} size="sm" color="secondary" />
                  {open.place}
                </span>
              )}
            </div>
            <div {...stylex.props(s.mover)}>
              <span {...stylex.props(s.moverTime)}>
                {clock(open.start)} to {clock(open.end)}
              </span>
              <IconButton
                label="15 minutes earlier"
                variant="secondary"
                icon={<Icon icon={MinusIcon} size="md" />}
                xstyle={shell.round}
                onClick={() => shift(open, -0.25)}
              />
              <IconButton
                label="15 minutes later"
                variant="secondary"
                icon={<Icon icon={PlusIcon} size="md" />}
                xstyle={shell.round}
                onClick={() => shift(open, 0.25)}
              />
            </div>
            {isDrive ? (
              <div>
                <Heading level={3} xstyle={shell.section}>
                  Who’s driving?
                </Heading>
                <ul {...stylex.props(s.drivers)}>
                  {[0, 1, NEIGHBOR].map(person => {
                    const busy = person === NEIGHBOR ? undefined : busyWith(plans, person, open);
                    const count = plans.filter(each => each.day === open.day && each.driver === person && each.id !== open.id).length;
                    const isOn = open.driver === person;
                    return (
                      <li key={person}>
                        <button
                          type="button"
                          aria-pressed={isOn}
                          {...stylex.props(shell.tap, s.driver, isOn && s.driverOn)}
                          onClick={() => setDriver(open, person)}>
                          <Face id={person} size={44} />
                          <span {...stylex.props(shell.grow)}>
                            <span {...stylex.props(s.driverName)}>{nameOf(person)}</span>
                            <span {...stylex.props(shell.note, busy != null && s.busy)}>
                              {busy
                                ? \`In \${busy.title} until \${clock(busy.end)}\`
                                : person === NEIGHBOR
                                  ? 'Happy to help, has two spare seats'
                                  : \`Free. \${count === 0 ? 'No other drives' : count === 1 ? 'One other drive' : \`\${count} other drives\`} today\`}
                            </span>
                          </span>
                          <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.tick)}>
                            <circle cx="12" cy="12" r="10.500" fill={isOn ? 'var(--color-text-primary)' : 'none'} stroke="var(--color-border-emphasized)" strokeWidth={isOn ? 0 : 2} />
                            {isOn && <path d="m7.500 12.200 3 3 6-6.400" fill="none" stroke="var(--stage)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />}
                          </svg>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {canWait && openBusy && (
                  <p {...stylex.props(shell.note)}>
                    {nameOf(open.driver ?? 0)} could do it at {clock(openBusy.end)} instead.
                  </p>
                )}
              </div>
            ) : (
              <Button
                label="Remove from the day"
                variant="secondary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  const before = plans;
                  setPlans(plans.filter(each => each.id !== open.id));
                  setOpenId(null);
                  show(\`Removed \${open.title}\`, () => setPlans(before));
                }}
              />
            )}
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        isOpen={isAdding}
        onOpenChange={setIsAdding}
        label={\`Add to \${DAYS[day].name}\`}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            Add to {day === TODAY ? 'today' : DAYS[day].name}
          </Heading>
          <TextInput
            label="What is it?"
            placeholder="Haircut"
            size="lg"
            value={title}
            onChange={(value: string) => setTitle(value)}
            controlStyle={{height: 48, borderRadius: 14}}
          />
          <div role="group" aria-label="Who" {...stylex.props(s.whoRow)}>
            {PEOPLE.map((person, i) => {
              const isOn = who.includes(i);
              return (
                <button
                  key={person.name}
                  type="button"
                  aria-pressed={isOn}
                  {...stylex.props(shell.tap, s.who, isOn && s.whoOn)}
                  onClick={() => setWho(isOn ? who.filter(each => each !== i) : [...who, i])}>
                  <Face id={i} size={44} />
                  {person.name}
                </button>
              );
            })}
          </div>
          <SegmentedControl label="Start time" layout="fill" value={hour} onChange={setHour} style={{height: 48}}>
            {[10, 12, 15, 17, 20].map(each => (
              <SegmentedControlItem key={each} value={String(each)} label={\`\${clock(each, true)} \${each < 12 ? 'AM' : 'PM'}\`} style={{height: 42}} />
            ))}
          </SegmentedControl>
          <Button
            label={title.trim() === '' ? 'Name it to add it' : who.length === 0 ? 'Pick who it’s for' : 'Add'}
            variant="primary"
            width="100%"
            icon={<Icon icon={UserPlusIcon} size="sm" />}
            isDisabled={title.trim() === '' || who.length === 0}
            xstyle={shell.cta}
            onClick={add}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};