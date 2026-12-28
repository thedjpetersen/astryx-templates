var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Voltmile, a log for a car that takes both gas and electricity, answering one
 * question: what does a mile cost?
 *
 * Frame: header with this month's cost per mile | the road, newest stop on top,
 * drawn to distance | a bar with Log, Costs and a button to add a stop.
 *
 * The road is to scale: the longer you drove between stops, the longer the gap.
 * Costs puts gas and electricity in the same unit, so places can be compared.
 * Adding a stop works out the total from the amount, or the amount from a total.
 *
 * Responsive contract: one 430px column at every width, full height.
 *
 * Color policy: tokens, blue for electricity and amber for gas, everywhere.
 *
 * Fixture policy: fixed at Thursday, July 9. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChartColumnIcon, MinusIcon, PlusIcon, RouteIcon, Trash2Icon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #101418)',
  '--page': 'light-dark(#E9EEF2, #191F25)',
  '--volt': 'light-dark(#0B63D8, #6AAEFF)',
  '--volt-soft': 'light-dark(#DEEBFC, #16304F)',
  '--gas': 'light-dark(#D9820B, #FFB547)',
  '--gas-text': 'light-dark(#8F5300, #FFC46E)',
  '--gas-soft': 'light-dark(#FCEBCF, #43300F)',
  '--on-mark': 'light-dark(#FFFFFF, #101418)',
  '--asphalt': 'light-dark(#3A424B, #2C343C)',
  '--paint': 'light-dark(#F4F6F8, #AEB8C2)',
  '--color-accent': 'light-dark(#0B63D8, #6AAEFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04203F)',
  '--color-accent-muted': 'light-dark(#DEEBFC, #16304F)',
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

// ============= LOG =============

type Fuel = 'volt' | 'gas';

interface Stop {
  id: string;
  fuel: Fuel;
  place: string;
  month: number;
  date: number;
  odometer: number;
  amount: number;
  price: number;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
const NOW = 6;

const START: Stop[] = [
  {id: 'a', fuel: 'volt', place: 'Home', month: 6, date: 8, odometer: 18642, amount: 11.2, price: 0.14},
  {id: 'b', fuel: 'volt', place: 'Quill Street', month: 6, date: 6, odometer: 18588, amount: 9.6, price: 0.36},
  {id: 'c', fuel: 'gas', place: 'Harbor Fuel', month: 6, date: 3, odometer: 18511, amount: 8.1, price: 4.19},
  {id: 'd', fuel: 'volt', place: 'Home', month: 6, date: 1, odometer: 18270, amount: 12, price: 0.14},
  {id: 'e', fuel: 'volt', place: 'Home', month: 5, date: 27, odometer: 18226, amount: 10.4, price: 0.14},
  {id: 'f', fuel: 'gas', place: 'Pine Quick Stop', month: 5, date: 22, odometer: 18160, amount: 9.2, price: 3.98},
  {id: 'g', fuel: 'volt', place: 'Home', month: 5, date: 18, odometer: 17894, amount: 11.8, price: 0.14},
  {id: 'h', fuel: 'volt', place: 'Library', month: 5, date: 12, odometer: 17851, amount: 8, price: 0},
  {id: 'i', fuel: 'gas', place: 'Harbor Fuel', month: 5, date: 5, odometer: 17790, amount: 8.8, price: 4.05},
  {id: 'j', fuel: 'volt', place: 'Home', month: 4, date: 30, odometer: 17520, amount: 12.1, price: 0.14},
  {id: 'k', fuel: 'gas', place: 'Pine Quick Stop', month: 4, date: 16, odometer: 17431, amount: 9.6, price: 3.89},
  {id: 'l', fuel: 'volt', place: 'Home', month: 4, date: 9, odometer: 17130, amount: 12, price: 0.14},
];
/** The odometer on May 1, and what the months before the log cost. */
const ODOMETER_AT_START = 17040;
const EARLIER = [
  {gas: 74, volt: 4, miles: 590},
  {gas: 71, volt: 5, miles: 610},
  {gas: 66, volt: 7, miles: 640},
  {gas: 41, volt: 9, miles: 520},
];

const UNITS = {
  volt: {name: 'Charge', unit: 'kWh', max: 14, step: 0.2, price: 0.14, places: ['Home', 'Quill Street', 'Library'], perMile: 3.4},
  gas: {name: 'Gas', unit: 'gal', max: 11, step: 0.1, price: 4.19, places: ['Harbor Fuel', 'Pine Quick Stop'], perMile: 34},
};

const PRICES: Record<string, number> = {Home: 0.14, 'Quill Street': 0.36, Library: 0, 'Harbor Fuel': 4.19, 'Pine Quick Stop': 3.98};

const costOf = (stop: Stop) => stop.amount * stop.price;
const money = (value: number) => \`$\${value.toFixed(2)}\`;
const cents = (value: number) => (value * 100).toFixed(1);
const miles = (value: number) => value.toLocaleString('en-US');

interface MonthTotal {
  gas: number;
  volt: number;
  miles: number;
}

function monthTotals(stops: Stop[]): MonthTotal[] {
  return MONTHS.map((_, month) => {
    if (month < EARLIER.length) return EARLIER[month];
    const mine = stops.filter(each => each.month === month);
    const last = Math.max(ODOMETER_AT_START, ...stops.filter(each => each.month <= month).map(each => each.odometer));
    const first = Math.max(ODOMETER_AT_START, ...stops.filter(each => each.month < month).map(each => each.odometer));
    return {
      gas: mine.reduce((sum, each) => sum + (each.fuel === 'gas' ? costOf(each) : 0), 0),
      volt: mine.reduce((sum, each) => sum + (each.fuel === 'volt' ? costOf(each) : 0), 0),
      miles: last - first,
    };
  });
}
const perMile = (total: MonthTotal) => (total.miles === 0 ? 0 : (total.gas + total.volt) / total.miles);

// ============= STYLES =============

const s = stylex.create({
  hero: {flexShrink: 0, paddingInline: '20px', paddingBlockStart: 'max(16px, env(safe-area-inset-top))', paddingBlockEnd: '14px'},
  heroRow: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px'},
  heroLabel: {display: 'flex', alignItems: 'center', gap: '9px', fontSize: '15px', lineHeight: '22px', fontWeight: 600},
  big: {margin: 0, fontSize: '72px', lineHeight: '72px', fontWeight: 750, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  cent: {fontSize: '34px', letterSpacing: '-0.02em', verticalAlign: '26px'},
  spark: {width: '116px', height: '58px', flexShrink: 0, overflow: 'visible'},
  better: {color: 'var(--color-text-success)', fontWeight: 600},
  worse: {color: 'var(--gas-text)', fontWeight: 600},

  road: {position: 'relative', margin: 0, padding: 0, listStyleType: 'none', paddingBlockEnd: '30px'},
  asphalt: {
    position: 'absolute',
    insetInlineStart: '29px',
    insetBlock: 0,
    width: '26px',
    backgroundColor: 'var(--asphalt)',
  },
  paint: {
    position: 'absolute',
    insetInlineStart: '41px',
    insetBlock: 0,
    width: '2px',
    backgroundImage: 'repeating-linear-gradient(to bottom, var(--paint) 0 12px, transparent 12px 24px)',
    opacity: 0.75,
  },
  month: {
    position: 'relative',
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingInlineStart: '76px',
    paddingInlineEnd: '20px',
    paddingBlock: '16px 4px',
  },
  stop: {position: 'relative', display: 'flex', flexDirection: 'column'},
  stopButton: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '20px',
    outlineOffset: '-3px',
    borderRadius: '14px',
  },
  stopNew: {
    animationName: {
      default: stylex.keyframes({from: {opacity: 0, transform: 'translateY(-24px)'}, to: {opacity: 1, transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '420ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  sign: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    flexShrink: 0,
    marginInlineEnd: '12px',
    borderRadius: '22px',
    color: 'var(--on-mark)',
    boxShadow: '0 0 0 4px var(--stage)',
  },
  place: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  cost: {fontSize: '17px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', textAlign: 'end'},
  hop: {
    display: 'flex',
    alignItems: 'center',
    paddingInlineStart: '76px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  bars: {display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', paddingInline: '14px', gap: '2px', marginBlockStart: '4px'},
  bar: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '3px',
    height: '216px',
    paddingBlock: '8px',
    paddingInline: '7px',
    borderRadius: '16px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  barOn: {backgroundColor: 'var(--color-overlay-hover)', color: 'var(--color-text-primary)', fontWeight: 700},
  piece: {
    width: '100%',
    borderRadius: '5px',
    transitionProperty: 'height',
    transitionDuration: '320ms',
  },
  key: {display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', paddingInline: '20px', paddingBlock: '16px 8px', gap: '8px'},
  keyValue: {display: 'block', fontSize: '20px', lineHeight: '26px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  swatch: {display: 'inline-block', width: '10px', height: '10px', borderRadius: '3px', marginInlineEnd: '6px'},
  places: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '20px', paddingBlockEnd: '24px'},
  placeRow: {display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 12px', alignItems: 'baseline', paddingBlock: '11px'},
  placeBar: {gridColumn: '1 / -1', height: '10px', borderRadius: '5px', backgroundColor: 'var(--color-overlay-pressed)', overflow: 'hidden'},
  placeFill: {display: 'block', height: '100%', borderRadius: '5px', minWidth: '6px'},

  bar3: {
    position: 'relative',
    zIndex: 10,
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    paddingBlockStart: '6px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--stage)',
  },
  tab: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    height: '56px',
    borderRadius: '14px',
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--color-accent)'},
  add: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '56px',
    paddingInline: '22px',
    borderRadius: '28px',
    fontSize: '16px',
    fontWeight: 650,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    transform: {default: 'none', ':active': 'scale(0.96)'},
  },

  fuels: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  fuel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    height: '52px',
    borderRadius: '16px',
    fontSize: '16px',
    fontWeight: 650,
    backgroundColor: 'var(--color-overlay-hover)',
  },
  meter: {display: 'flex', alignItems: 'center', gap: '20px'},
  meterArt: {width: '92px', flexShrink: 0},
  total: {margin: 0, fontSize: '46px', lineHeight: '50px', fontWeight: 700, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  chips: {display: 'flex', gap: '8px', flexWrap: 'wrap'},
  chip: {
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: 'var(--color-overlay-hover)',
    whiteSpace: 'nowrap',
  },
  chipOn: {backgroundColor: 'var(--color-text-primary)', color: 'var(--stage)'},
  priceRow: {display: 'flex', alignItems: 'center', gap: '8px'},
  price: {flexGrow: 1, fontSize: '17px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  factRow: {display: 'flex', justifyContent: 'space-between', fontSize: '16px', lineHeight: '24px', fontVariantNumeric: 'tabular-nums'},
  facts: {display: 'flex', flexDirection: 'column', gap: '8px', margin: 0},
  detailHead: {display: 'flex', alignItems: 'center'},
});

const FILL = {volt: 'var(--volt)', gas: 'var(--gas)'};

function FuelGlyph({fuel, size}: {fuel: Fuel; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      {fuel === 'volt' ? (
        <path d="M13.600 1.800 4.400 13.200c-.5.6 0 1.500.7 1.500h5.500l-1.200 7c-.2 1 1 1.500 1.600.7l8.700-11.500c.5-.6 0-1.500-.7-1.500h-5l1.200-6.900c.2-1-1-1.500-1.600-.7Z" />
      ) : (
        <path
          fillRule="evenodd"
          d="M5 2.500h8a2 2 0 0 1 2 2V12h1a2.500 2.500 0 0 1 2.500 2.500V17a1 1 0 0 0 2 0V9.300l-2.300-2.500a1 1 0 0 1 1.500-1.300l2.500 2.800c.2.200.3.400.3.700v8a3 3 0 0 1-6 0v-2.500a.5.500 0 0 0-.5-.5h-1v7.500h.5a1 1 0 1 1 0 2H2.500a1 1 0 1 1 0-2H3V4.500a2 2 0 0 1 2-2Zm.8 2.800v4.200h6.400V5.300Z"
        />
      )}
    </svg>
  );
}

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M13 1a12 12 0 0 0 0 24Z" fill="var(--gas)" />
      <path d="M13 1a12 12 0 0 1 0 24Z" fill="var(--volt)" />
      <path d="m14.500 5-6 9h4.300l-1 7 6.200-9.300h-4.400Z" fill="var(--on-mark)" />
    </svg>
  );
}

/** A tank or a battery, filled to how much you put in. */
function Tank({fuel, share}: {fuel: Fuel; share: number}) {
  const height = 96 * share;
  return (
    <svg viewBox="0 0 92 124" aria-hidden="true" {...stylex.props(s.meterArt)}>
      <defs>
        <clipPath id="vm-tank">
          <rect x="10" y="16" width="72" height="100" rx="16" />
        </clipPath>
      </defs>
      <rect x="32" y="4" width="28" height="12" rx="4" fill="var(--color-border-emphasized)" />
      <rect x="10" y="16" width="72" height="100" rx="16" fill={fuel === 'volt' ? 'var(--volt-soft)' : 'var(--gas-soft)'} />
      <g clipPath="url(#vm-tank)">
        <path
          d={\`M0 \${118 - height}q23 \${fuel === 'gas' ? -7 : 0} 46 0t46 0V124H0Z\`}
          fill={FILL[fuel]}
          style={{transition: 'd 160ms'}}
        />
      </g>
      {[41, 66, 91].map(y => (
        <path key={y} d={\`M72 \${y}h10\`} stroke="var(--stage)" strokeWidth="2.500" opacity="0.8" />
      ))}
      <g transform="translate(30 50)" color="var(--on-mark)">
        <FuelGlyph fuel={fuel} size={32} />
      </g>
    </svg>
  );
}

// ============= PAGE =============

interface Draft {
  fuel: Fuel;
  amount: number;
  price: number;
  place: string;
  odometer: string;
}

export default function MobileFuelChargeLog() {
  const [stops, setStops] = useState(START);
  const [tab, setTab] = useState<'log' | 'costs'>('log');
  const [month, setMonth] = useState(NOW);
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>({fuel: 'gas', amount: 7.2, price: 4.19, place: 'Harbor Fuel', odometer: '18720'});
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState<Stop>(START[0]);
  const [newId, setNewId] = useState<string | null>(null);
  const {toast, show, clear} = useToast();
  const scroller = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scroller.current?.scrollTo({top: 0});
  }, [tab]);

  const totals = monthTotals(stops);
  const now = totals[NOW];
  const before = totals[NOW - 1];
  const change = perMile(now) - perMile(before);
  const picked = totals[month];
  const highest = Math.max(...totals.map(each => each.gas + each.volt));
  const last = stops[0]?.odometer ?? ODOMETER_AT_START;
  const unit = UNITS[draft.fuel];
  const total = draft.amount * draft.price;
  const reading = Number(draft.odometer.replace(/[^0-9]/g, ''));
  const isReadingGood = reading > last;

  const sparkY = (value: number) => 50 - ((value - 0.08) / 0.055) * 44;
  const spark = totals.map((each, i) => \`\${i === 0 ? 'M' : 'L'}\${i * 18 + 4} \${sparkY(perMile(each)).toFixed(1)}\`).join('');

  const openAdd = () => {
    clear();
    setDraft({...draft, odometer: String(last + 78)});
    setIsAdding(true);
  };
  const setFuel = (fuel: Fuel) =>
    setDraft({...draft, fuel, amount: fuel === 'gas' ? 7.2 : 10, price: UNITS[fuel].price, place: UNITS[fuel].places[0]});
  const add = () => {
    const old = stops;
    const stop: Stop = {
      id: \`new-\${stops.length}\`,
      fuel: draft.fuel,
      place: draft.place,
      month: NOW,
      date: 9,
      odometer: reading,
      amount: draft.amount,
      price: draft.price,
    };
    setStops([stop, ...stops]);
    setNewId(stop.id);
    setIsAdding(false);
    setTab('log');
    scroller.current?.scrollTo({top: 0});
    show(\`Added \${money(costOf(stop))} at \${stop.place}\`, () => setStops(old));
  };

  const compared = Object.entries(PRICES)
    .map(([place, price]) => {
      const fuel: Fuel = UNITS.gas.places.includes(place) ? 'gas' : 'volt';
      return {place, price, fuel, mile: price / UNITS[fuel].perMile};
    })
    .sort((a, b) => a.mile - b.mile);
  const dearest = compared[compared.length - 1].mile;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(s.hero)}>
          <div {...stylex.props(s.heroLabel)}>
            <Mark />
            <span {...stylex.props(shell.grow)}>Voltmile</span>
            <span {...stylex.props(shell.note)}>{miles(last)} mi</span>
          </div>
          <div {...stylex.props(s.heroRow)}>
            <div>
              <Heading level={1} xstyle={s.big} aria-label={\`\${cents(perMile(now))} cents a mile in July\`}>
                {cents(perMile(now))}
                <span {...stylex.props(s.cent)}>¢</span>
              </Heading>
              <p {...stylex.props(shell.note)}>
                a mile,{' '}
                <span {...stylex.props(change <= 0 ? s.better : s.worse)}>
                  {cents(Math.abs(change))}¢ {change <= 0 ? 'less' : 'more'}
                </span>{' '}
                than June
              </p>
            </div>
            <svg viewBox="0 0 116 58" aria-hidden="true" {...stylex.props(s.spark)}>
              <path d={spark} fill="none" stroke="var(--color-border-emphasized)" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" />
              <path
                d={\`M\${5 * 18 + 4} \${sparkY(perMile(before))}L\${6 * 18 + 4} \${sparkY(perMile(now))}\`}
                stroke="var(--volt)"
                strokeWidth="3.500"
                strokeLinecap="round"
              />
              <circle cx={6 * 18 + 4} cy={sparkY(perMile(now))} r="6" fill="var(--volt)" stroke="var(--stage)" strokeWidth="2.500" />
            </svg>
          </div>
        </header>

        <main ref={scroller} {...stylex.props(shell.scroll)}>
          {tab === 'log' ? (
            <ol {...stylex.props(s.road)}>
              <li aria-hidden="true" {...stylex.props(s.asphalt)} />
              <li aria-hidden="true" {...stylex.props(s.paint)} />
              {stops.map((stop, i) => {
                const older = stops[i + 1];
                const drove = stop.odometer - (older?.odometer ?? ODOMETER_AT_START);
                const isFirst = i === 0 || stops[i - 1].month !== stop.month;
                const sum = totals[stop.month];
                return (
                  <li key={stop.id} {...stylex.props(s.stop, stop.id === newId && s.stopNew)}>
                    {isFirst && (
                      <div {...stylex.props(s.month)}>
                        <Heading level={2} xstyle={shell.section}>
                          {MONTHS[stop.month]}
                        </Heading>
                        <span {...stylex.props(shell.note)}>
                          {money(sum.gas + sum.volt)} for {sum.miles} mi
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      {...stylex.props(shell.tap, s.stopButton)}
                      onClick={() => {
                        setLastOpen(stop);
                        setOpenId(stop.id);
                      }}>
                      <span {...stylex.props(s.sign)} style={{backgroundColor: FILL[stop.fuel]}}>
                        <FuelGlyph fuel={stop.fuel} size={22} />
                      </span>
                      <span {...stylex.props(shell.grow)}>
                        <span {...stylex.props(s.place)}>{stop.place}</span>
                        <span {...stylex.props(shell.note)}>
                          {MONTHS[stop.month].slice(0, 3)} {stop.date}, {stop.amount.toFixed(1)} {UNITS[stop.fuel].unit}
                        </span>
                      </span>
                      <span {...stylex.props(s.cost)}>{costOf(stop) === 0 ? 'Free' : money(costOf(stop))}</span>
                    </button>
                    <div {...stylex.props(s.hop)} style={{height: 22 + drove * 0.26}}>
                      {drove} mi
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <>
              <div role="group" aria-label="Month" {...stylex.props(s.bars)}>
                {totals.map((each, i) => (
                  <button
                    key={MONTHS[i]}
                    type="button"
                    aria-pressed={i === month}
                    aria-label={\`\${MONTHS[i]}, gas \${money(each.gas)}, electricity \${money(each.volt)}\`}
                    {...stylex.props(shell.tap, s.bar, i === month && s.barOn)}
                    onClick={() => setMonth(i)}>
                    <span {...stylex.props(s.piece)} style={{height: \`\${(each.volt / highest) * 160}px\`, backgroundColor: 'var(--volt)'}} />
                    <span {...stylex.props(s.piece)} style={{height: \`\${(each.gas / highest) * 160}px\`, backgroundColor: 'var(--gas)'}} />
                    {MONTHS[i].slice(0, 3)}
                  </button>
                ))}
              </div>
              <div aria-live="polite" {...stylex.props(s.key)}>
                <span {...stylex.props(shell.note)}>
                  <span {...stylex.props(s.keyValue)} style={{color: 'var(--color-text-primary)'}}>
                    {money(picked.gas)}
                  </span>
                  <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--gas)'}} />
                  Gas
                </span>
                <span {...stylex.props(shell.note)}>
                  <span {...stylex.props(s.keyValue)} style={{color: 'var(--color-text-primary)'}}>
                    {money(picked.volt)}
                  </span>
                  <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--volt)'}} />
                  Electricity
                </span>
                <span {...stylex.props(shell.note)}>
                  <span {...stylex.props(s.keyValue)} style={{color: 'var(--color-text-primary)'}}>
                    {cents(perMile(picked))}¢
                  </span>
                  a mile, {MONTHS[month].slice(0, 3)}
                </span>
              </div>
              <div style={{padding: '14px 20px 4px'}}>
                <Heading level={2} xstyle={shell.section}>
                  Cheapest mile first
                </Heading>
              </div>
              <ul {...stylex.props(s.places)}>
                {compared.map(each => (
                  <li key={each.place} {...stylex.props(s.placeRow)}>
                    <span {...stylex.props(s.place)}>{each.place}</span>
                    <span {...stylex.props(shell.note)}>
                      {each.mile === 0 ? 'Free' : \`\${cents(each.mile)}¢ a mile\`}
                    </span>
                    <span aria-hidden="true" {...stylex.props(s.placeBar)}>
                      <span {...stylex.props(s.placeFill)} style={{width: \`\${(each.mile / dearest) * 100}%\`, backgroundColor: FILL[each.fuel]}} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </main>

        <nav aria-label="Sections" {...stylex.props(s.bar3)}>
          <button
            type="button"
            aria-current={tab === 'log' ? 'page' : undefined}
            {...stylex.props(shell.tap, s.tab, tab === 'log' && s.tabOn)}
            onClick={() => setTab('log')}>
            <Icon icon={RouteIcon} size="md" />
            Log
          </button>
          <button type="button" {...stylex.props(shell.tap, s.add)} onClick={openAdd}>
            <Icon icon={PlusIcon} size="md" />
            Add a stop
          </button>
          <button
            type="button"
            aria-current={tab === 'costs' ? 'page' : undefined}
            {...stylex.props(shell.tap, s.tab, tab === 'costs' && s.tabOn)}
            onClick={() => setTab('costs')}>
            <Icon icon={ChartColumnIcon} size="md" />
            Costs
          </button>
        </nav>
        <Toast toast={toast} bottom={86} onClear={clear} />
      </div>

      <BottomSheet isOpen={isAdding} onOpenChange={setIsAdding} label="Add a stop" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div role="group" aria-label="What did you put in?" {...stylex.props(s.fuels)}>
            {(['gas', 'volt'] as Fuel[]).map(fuel => (
              <button
                key={fuel}
                type="button"
                aria-pressed={draft.fuel === fuel}
                {...stylex.props(shell.tap, s.fuel)}
                style={draft.fuel === fuel ? {backgroundColor: FILL[fuel], color: 'var(--on-mark)'} : undefined}
                onClick={() => setFuel(fuel)}>
                <FuelGlyph fuel={fuel} size={20} />
                {UNITS[fuel].name}
              </button>
            ))}
          </div>
          <div {...stylex.props(s.meter)}>
            <Tank fuel={draft.fuel} share={draft.amount / unit.max} />
            <div {...stylex.props(shell.grow)}>
              <p {...stylex.props(s.total)}>{total === 0 ? 'Free' : money(total)}</p>
              <p {...stylex.props(shell.note)}>
                {draft.amount.toFixed(1)} {unit.unit} at {money(draft.price)}
              </p>
              {draft.fuel === 'gas' && (
                <div role="group" aria-label="Set the total" {...stylex.props(s.chips)} style={{marginBlockStart: 10}}>
                  {[20, 30].map(target => (
                    <button
                      key={target}
                      type="button"
                      aria-pressed={Math.abs(total - target) < 0.01}
                      {...stylex.props(shell.tap, s.chip, Math.abs(total - target) < 0.01 && s.chipOn)}
                      onClick={() => setDraft({...draft, amount: target / draft.price})}>
                      \${target}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Slider
            label="Amount"
            isLabelHidden
            min={unit.step}
            max={unit.max}
            step={unit.step}
            value={Math.round(draft.amount * 10) / 10}
            valueDisplay="none"
            formatValue={(value: number) => \`\${value.toFixed(1)} \${unit.unit}\`}
            onChange={(amount: number) => setDraft({...draft, amount})}
          />
          <div role="group" aria-label="Where" {...stylex.props(s.chips)}>
            {unit.places.map(place => (
              <button
                key={place}
                type="button"
                aria-pressed={draft.place === place}
                {...stylex.props(shell.tap, s.chip, draft.place === place && s.chipOn)}
                onClick={() => setDraft({...draft, place, price: PRICES[place]})}>
                {place}
              </button>
            ))}
          </div>
          <div {...stylex.props(s.priceRow)}>
            <span {...stylex.props(s.price)}>
              {money(draft.price)} a {unit.unit === 'gal' ? 'gallon' : 'kWh'}
            </span>
            <IconButton
              label="One cent less"
              variant="secondary"
              icon={<Icon icon={MinusIcon} size="md" />}
              xstyle={shell.round}
              onClick={() => setDraft({...draft, price: Math.max(0, Math.round(draft.price * 100 - 1) / 100)})}
            />
            <IconButton
              label="One cent more"
              variant="secondary"
              icon={<Icon icon={PlusIcon} size="md" />}
              xstyle={shell.round}
              onClick={() => setDraft({...draft, price: Math.round(draft.price * 100 + 1) / 100})}
            />
          </div>
          <TextInput
            label="Odometer"
            size="lg"
            value={draft.odometer}
            onChange={(odometer: string) => setDraft({...draft, odometer})}
            status={isReadingGood ? undefined : {type: 'error', message: \`It read \${miles(last)} last time\`}}
            controlStyle={{height: 50, borderRadius: 16}}
          />
          <Button
            label={isReadingGood ? \`Add, \${reading - last} miles later\` : 'Check the odometer'}
            variant="primary"
            width="100%"
            isDisabled={!isReadingGood}
            xstyle={shell.cta}
            onClick={add}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={openId != null}
        onOpenChange={next => !next && setOpenId(null)}
        label={lastOpen.place}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.detailHead)}>
            <span {...stylex.props(s.sign)} style={{backgroundColor: FILL[lastOpen.fuel]}}>
              <FuelGlyph fuel={lastOpen.fuel} size={22} />
            </span>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {lastOpen.place}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {MONTHS[lastOpen.month]} {lastOpen.date}
              </p>
            </div>
          </div>
          <div {...stylex.props(s.facts)}>
            <div {...stylex.props(s.factRow)}>
              <span>{UNITS[lastOpen.fuel].name}</span>
              <span>
                {lastOpen.amount.toFixed(1)} {UNITS[lastOpen.fuel].unit} at {money(lastOpen.price)}
              </span>
            </div>
            <div {...stylex.props(s.factRow)}>
              <span>Good for about</span>
              <span>{Math.round(lastOpen.amount * UNITS[lastOpen.fuel].perMile)} miles</span>
            </div>
            <div {...stylex.props(s.factRow)}>
              <span>Odometer</span>
              <span>{miles(lastOpen.odometer)}</span>
            </div>
          </div>
          <Button
            label="Delete this stop"
            variant="secondary"
            width="100%"
            icon={<Icon icon={Trash2Icon} size="sm" />}
            xstyle={shell.cta}
            onClick={() => {
              const old = stops;
              setStops(stops.filter(each => each.id !== lastOpen.id));
              setOpenId(null);
              show(\`Deleted \${lastOpen.place}\`, () => setStops(old));
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};