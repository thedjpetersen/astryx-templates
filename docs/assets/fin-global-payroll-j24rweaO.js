var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Global Payroll: eight countries, eight cutoffs, one clock.
 *
 * Frame: LayoutHeader 56 (mark, currency switch) | LayoutContent (cutoff
 * timeline with every country's local night shaded, then cost by country) |
 * LayoutPanel end 380 (the selected country: cutoff, where the money goes,
 * exchange rate, approval).
 *
 * All times live as hours since Monday July 13, 00:00 UTC. One offset per
 * country turns them into local clocks, nights and cutoffs, so the lanes,
 * the countdowns and the panel always agree.
 *
 * Responsive contract:
 * - >=1120px: timeline with the country panel.
 * - <1120px: picking a country opens it in a sheet.
 * - <760px: each lane drops under its country name, day labels stay.
 *
 * Fixture policy: the clock is fixed at 9:20 AM Pacific, no randomness, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, LockIcon, MoonIcon, SunIcon, TriangleAlertIcon} from 'lucide-react';

// ============= DATA =============

type Code = 'US' | 'SG' | 'IN' | 'PT' | 'DE' | 'GB' | 'CA' | 'BR';
type State = 'waiting' | 'approved' | 'sent';

const NOW = 16 + 20 / 60;
const AXIS_START = 12;
const AXIS_END = 90;

interface Country {
  code: Code;
  name: string;
  city: string;
  /** Hours ahead of UTC in July. */
  offset: number;
  currency: string;
  /** US dollars for one unit today, and when June was paid. */
  rate: number;
  juneRate: number;
  people: number;
  gross: number;
  /** Shares of gross. */
  incomeTax: number;
  social: number;
  /** Paid on top of gross. */
  employer: number;
  employerName: string;
  /** Hours since Monday 00:00 UTC. */
  cutoff: number;
  payday: number;
  state: State;
  note?: string;
}

const START: Country[] = [
  {code: 'US', name: 'United States', city: 'San Francisco', offset: -7, currency: 'USD', rate: 1, juneRate: 1, people: 62, gross: 486200, incomeTax: 0.193, social: 0.0765, employer: 0.081, employerName: 'Employer FICA and FUTA', cutoff: 21, payday: 64, state: 'waiting'},
  {code: 'SG', name: 'Singapore', city: 'Singapore', offset: 8, currency: 'SGD', rate: 0.7794, juneRate: 0.7751, people: 9, gross: 82800, incomeTax: 0, social: 0.182, employer: 0.158, employerName: 'Employer CPF', cutoff: 28, payday: 73, state: 'waiting'},
  {code: 'IN', name: 'India', city: 'Bengaluru', offset: 5.5, currency: 'INR', rate: 0.01164, juneRate: 0.01171, people: 31, gross: 7440000, incomeTax: 0.146, social: 0.048, employer: 0.061, employerName: 'Employer provident fund', cutoff: 33.5, payday: 75.5, state: 'approved'},
  {code: 'PT', name: 'Portugal', city: 'Lisbon', offset: 1, currency: 'EUR', rate: 1.1712, juneRate: 1.1584, people: 14, gross: 58900, incomeTax: 0.214, social: 0.11, employer: 0.2375, employerName: 'Employer Segurança Social', cutoff: 40, payday: 80, state: 'approved'},
  {code: 'DE', name: 'Germany', city: 'Berlin', offset: 2, currency: 'EUR', rate: 1.1712, juneRate: 1.1584, people: 12, gross: 79400, incomeTax: 0.227, social: 0.204, employer: 0.209, employerName: 'Employer social insurance', cutoff: 57, payday: 79, state: 'waiting', note: 'Social insurance is up €318 from June. TK raised its health rate on July 1.'},
  {code: 'GB', name: 'United Kingdom', city: 'London', offset: 1, currency: 'GBP', rate: 1.3465, juneRate: 1.3398, people: 18, gross: 96300, incomeTax: 0.198, social: 0.071, employer: 0.132, employerName: 'Employer National Insurance', cutoff: 62, payday: 80, state: 'waiting'},
  {code: 'CA', name: 'Canada', city: 'Toronto', offset: -4, currency: 'CAD', rate: 0.7308, juneRate: 0.7322, people: 11, gross: 70950, incomeTax: 0.221, social: 0.074, employer: 0.077, employerName: 'Employer CPP and EI', cutoff: 66, payday: 85, state: 'approved'},
  {code: 'BR', name: 'Brazil', city: 'São Paulo', offset: -3, currency: 'BRL', rate: 0.1824, juneRate: 0.1809, people: 8, gross: 142400, incomeTax: 0.163, social: 0.089, employer: 0.288, employerName: 'Employer INSS and FGTS', cutoff: 14, payday: 60, state: 'sent'},
];

// ============= TIME AND MONEY =============

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function localOf(utc: number, offset: number): {day: number; hour: number} {
  const h = utc + offset;
  const day = Math.floor(h / 24);
  return {day, hour: h - day * 24};
}

function clock(hour: number): string {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return \`\${h % 12 === 0 ? 12 : h % 12}\${m ? \`:\${String(m).padStart(2, '0')}\` : ''} \${h < 12 ? 'AM' : 'PM'}\`;
}

function when(utc: number, offset: number): string {
  const {day, hour} = localOf(utc, offset);
  return \`\${DAYS[day]} \${clock(hour)}\`;
}

function leftText(cutoff: number): string {
  const minutes = Math.round((cutoff - NOW) * 60);
  const h = Math.floor(minutes / 60);
  if (h < 24) return \`\${h} h \${minutes % 60} min\`;
  return \`\${Math.floor(h / 24)} \${h < 48 ? 'day' : 'days'} \${h % 24} h\`;
}

const isNight = (hour: number) => hour >= 21 || hour < 7;
const place = (utc: number) => ((utc - AXIS_START) / (AXIS_END - AXIS_START)) * 100;

/** Local 9 PM to 7 AM, clipped to the axis. */
function nightsOf(offset: number): {from: number; to: number}[] {
  return [-1, 0, 1, 2, 3, 4]
    .map(d => ({from: Math.max(AXIS_START, d * 24 + 21 - offset), to: Math.min(AXIS_END, d * 24 + 31 - offset)}))
    .filter(n => n.to > n.from);
}

function split(c: Country) {
  const tax = c.gross * c.incomeTax;
  const social = c.gross * c.social;
  const employer = c.gross * c.employer;
  return {net: c.gross - tax - social, tax, social, employer, cost: c.gross + employer};
}

function money(n: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {style: 'currency', currency, maximumFractionDigits: 0}).format(n);
}

/** Thirty daily rates that end on today's rate. Fixed waves, no randomness. */
function history(c: Country): number[] {
  const seed = c.code.charCodeAt(0);
  return Array.from({length: 30}, (_, i) => {
    const t = i / 29;
    const wave = (Math.sin(i * 0.62 + seed) * 0.0032 + Math.sin(i * 1.7 + seed * 2) * 0.0014) * (1 - t * 0.7);
    const base = c.juneRate + (c.rate - c.juneRate) * t;
    return i === 29 ? c.rate : base * (1 + wave);
  });
}

// ============= STYLES =============

const NARROW = '@media (max-width: 759px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  warn: {color: 'var(--gp-warn)'},
  good: {color: 'var(--color-accent)'},

  page: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '20px 32px'}, display: 'flex', flexDirection: 'column', gap: 28},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  lead: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},

  // ---- timeline ----
  board: {position: 'relative', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)', overflow: 'hidden'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '196px minmax(0, 1fr) 148px', [NARROW]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 16,
    rowGap: 8,
    width: '100%',
    minHeight: 56,
    paddingInline: 16,
    paddingBlock: {default: 0, [NARROW]: 12},
    border: 'none',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  rowOn: {backgroundColor: {default: 'var(--gp-tint)', [HOVER]: {default: 'var(--gp-tint)', ':hover': 'var(--gp-tint)'}}},
  axis: {display: 'grid', gridTemplateColumns: {default: '196px minmax(0, 1fr) 148px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 16, paddingInline: 16, height: 40, alignItems: 'end'},
  axisLane: {position: 'relative', height: 32, gridColumn: {default: 2, [NARROW]: 1}},
  axisDay: {position: 'absolute', insetBlockEnd: 8, fontSize: 13, lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', paddingInlineStart: 6},
  who: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  flag: {width: 26, height: 26, borderRadius: 13, flexShrink: 0, boxShadow: '0 0 0 1px var(--color-border)'},
  flagBig: {width: 40, height: 40, borderRadius: 20, flexShrink: 0, boxShadow: '0 0 0 1px var(--color-border)'},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  name: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  local: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  state: {textAlign: 'end', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gridRow: {default: 'auto', [NARROW]: 1}, gridColumn: {default: 'auto', [NARROW]: 2}},
  stateTop: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  lane: {position: 'relative', height: {default: 56, [NARROW]: 26}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, borderRadius: {default: 0, [NARROW]: 6}, overflow: {default: 'visible', [NARROW]: 'hidden'}},
  night: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--gp-night)'},
  midnight: {position: 'absolute', insetBlock: 0, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  fuse: {position: 'absolute', insetBlockStart: '50%', height: 14, marginBlockStart: -7, borderRadius: '0 7px 7px 0', backgroundColor: 'var(--gp-open)', transition: {default: 'background-color .3s', [CALM]: 'none'}},
  fuseHot: {backgroundColor: 'var(--gp-hot)'},
  fuseDone: {backgroundColor: 'var(--color-accent)'},
  tail: {position: 'absolute', insetBlockStart: '50%', height: 0, borderBlockStartWidth: 2, borderBlockStartStyle: 'dotted', borderBlockStartColor: 'var(--gp-tail)', marginBlockStart: -1},
  payday: {position: 'absolute', insetBlockStart: '50%', width: 14, height: 14, margin: '-7px 0 0 -7px', borderRadius: 7, boxSizing: 'border-box', borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--gp-tail)', backgroundColor: 'var(--color-background-surface)'},
  paydayOn: {borderColor: 'var(--color-accent)'},
  nowLine: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)'},
  nowTag: {position: 'absolute', insetBlockEnd: 5, transform: 'translateX(-50%)', paddingInline: 8, paddingBlock: 3, borderRadius: 10, fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)', fontVariantNumeric: 'tabular-nums'},
  key: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 12},
  keyItem: {display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyBar: {width: 18, height: 10, borderRadius: '0 5px 5px 0'},
  keyDot: {position: 'static', margin: 0, width: 12, height: 12},
  keyNight: {width: 18, height: 14, borderRadius: 3, backgroundColor: 'var(--gp-night)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  swatch: {width: 10, height: 10, borderRadius: 3},

  // ---- cost ----
  costHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBlockEnd: 10},
  cost: {display: 'grid', gridTemplateColumns: {default: '148px minmax(0, 1fr) 108px 108px', [NARROW]: 'minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 16, rowGap: 6, minHeight: 40, fontSize: 14, fontVariantNumeric: 'tabular-nums', paddingBlock: {default: 0, [NARROW]: 8}},
  costBar: {display: 'flex', gap: 2, height: 16, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: 2}},
  seg: {display: 'block', borderRadius: 3, minWidth: 0, transition: {default: 'width .3s', [CALM]: 'none'}},
  end: {textAlign: 'end'},
  wide: {display: {default: 'block', [NARROW]: 'none'}},

  // ---- country panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 24, padding: 24},
  panelSheet: {paddingBlockStart: 32},
  panelTop: {display: 'flex', alignItems: 'center', gap: 12},
  panelName: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
  count: {display: 'flex', flexDirection: 'column', gap: 2},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 36, lineHeight: '42px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  note: {display: 'flex', gap: 10, padding: 14, borderRadius: 12, fontSize: 14, lineHeight: '20px', backgroundColor: 'var(--gp-warn-tint)', color: 'var(--color-text-primary)'},
  noteIcon: {color: 'var(--gp-warn)', flexShrink: 0, paddingBlockStart: 2},
  lines: {display: 'flex', flexDirection: 'column', margin: 0},
  line: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 32, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  lineSum: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginBlockStart: 6, paddingBlockStart: 6, fontWeight: 600},
  dd: {margin: 0},
  fx: {display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  fxTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12},
  spark: {display: 'block', width: '100%', height: 56, overflow: 'visible'},
  lock: {display: 'flex', alignItems: 'center', gap: 10},
  done: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, fontSize: 15, fontWeight: 600},
  doneDot: {width: 28, height: 28, borderRadius: 14, display: 'grid', placeItems: 'center', backgroundColor: 'var(--color-accent)', color: 'var(--gp-on)', flexShrink: 0},
});

const ROOT = {
  '--color-accent': 'light-dark(#2748B8, #9DB4FF)',
  '--gp-on': 'light-dark(#FFFFFF, #0E1A47)',
  '--gp-tint': 'light-dark(#E8EDFC, #1E2541)',
  '--gp-night': 'light-dark(rgba(39, 72, 184, .085), rgba(150, 170, 255, .085))',
  '--gp-open': 'light-dark(#8DA2E3, #5B6FB8)',
  '--gp-hot': 'light-dark(#E07B1A, #F0A24E)',
  '--gp-tail': 'light-dark(#A3ACC4, #6B7390)',
  '--gp-warn': 'light-dark(#93480A, #F3B56B)',
  '--gp-warn-tint': 'light-dark(#FBEBD9, #38291A)',
  '--gp-net': 'light-dark(#2748B8, #9DB4FF)',
  '--gp-tax': 'light-dark(#8DA2E3, #5B6FB8)',
  '--gp-social': 'light-dark(#C5CFF0, #3B4878)',
  '--gp-employer': 'light-dark(#D9A05A, #C08A4A)',
  height: '100dvh',
} as CSSProperties;

const PARTS = [
  {id: 'net', name: 'Take-home pay', color: 'var(--gp-net)'},
  {id: 'tax', name: 'Income tax', color: 'var(--gp-tax)'},
  {id: 'social', name: 'Social insurance', color: 'var(--gp-social)'},
  {id: 'employer', name: 'Paid by Kestrel', color: 'var(--gp-employer)'},
] as const;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <circle cx="14" cy="14" r="7.500" fill="none" stroke="var(--gp-on)" strokeWidth="1.700" />
      <path d="M14 6.500v15A7.500 7.500 0 0 0 14 6.500Z" fill="var(--gp-on)" />
    </svg>
  );
}

function Flag({code, isBig}: {code: Code; isBig?: boolean}) {
  const id = \`gp-\${code}\${isBig ? '-big' : ''}\`;
  return (
    <svg viewBox="0 0 18 18" aria-hidden {...stylex.props(isBig ? s.flagBig : s.flag)}>
      <clipPath id={id}><circle cx="9" cy="9" r="9" /></clipPath>
      <g clipPath={\`url(#\${id})\`}>
        {code === 'US' && <><path fill="#fff" d="M0 0h18v18H0z" /><path fill="#C8313E" d="M0 0h18v2.600H0zM0 5.200h18v2.600H0zM0 10.400h18V13H0zM0 15.600h18V18H0z" /><path fill="#2B4A8B" d="M0 0h9.500v7.800H0z" /></>}
        {code === 'SG' && <><path fill="#fff" d="M0 0h18v18H0z" /><path fill="#D8313E" d="M0 0h18v9H0z" /><circle cx="6.500" cy="4.800" r="2.600" fill="#fff" /><circle cx="7.700" cy="4.800" r="2.300" fill="#D8313E" /><path d="M8 3.700h.8M10 3.700h.8M9 2.400h.8M8.400 5.800h.8M10 5.800h.8" stroke="#fff" strokeWidth=".9" /></>}
        {code === 'IN' && <><path fill="#F0913A" d="M0 0h18v6H0z" /><path fill="#fff" d="M0 6h18v6H0z" /><path fill="#1F8A4C" d="M0 12h18v6H0z" /><circle cx="9" cy="9" r="2" fill="none" stroke="#2B4A8B" /></>}
        {code === 'PT' && <><path fill="#C8313E" d="M0 0h18v18H0z" /><path fill="#1F7A44" d="M0 0h7v18H0z" /><circle cx="7" cy="9" r="2.800" fill="#F2C73B" /></>}
        {code === 'DE' && <><path fill="#22242A" d="M0 0h18v6H0z" /><path fill="#C8313E" d="M0 6h18v6H0z" /><path fill="#F2C73B" d="M0 12h18v6H0z" /></>}
        {code === 'GB' && <><path fill="#2B4A8B" d="M0 0h18v18H0z" /><path stroke="#fff" strokeWidth="3.400" d="M0 0l18 18M18 0L0 18" /><path stroke="#fff" strokeWidth="5.600" d="M9 0v18M0 9h18" /><path stroke="#C8313E" strokeWidth="3" d="M9 0v18M0 9h18" /></>}
        {code === 'CA' && <><path fill="#fff" d="M0 0h18v18H0z" /><path fill="#C8313E" d="M0 0h4.500v18H0zM13.500 0H18v18h-4.500zM9 4.500l1.200 2 1.600-.5-.5 2.400 1.200.9-2.300 1.400.1 2.300h-.7L9 12l-.6 1h-.7l.1-2.300L5.500 9.300l1.200-.9L6.200 6l1.600.5z" /></>}
        {code === 'BR' && <><path fill="#1F8A4C" d="M0 0h18v18H0z" /><path fill="#F2C73B" d="M9 3l7 6-7 6-7-6z" /><circle cx="9" cy="9" r="2.900" fill="#2B4A8B" /></>}
      </g>
    </svg>
  );
}

function Lane({c}: {c: Country}) {
  const isHot = c.state === 'waiting' && c.cutoff - NOW < 12;
  const isDone = c.state !== 'waiting';
  const from = Math.min(NOW, c.cutoff);
  return (
    <span {...stylex.props(s.lane)}>
      {nightsOf(c.offset).map(n => <span key={n.from} {...stylex.props(s.night)} style={{insetInlineStart: \`\${place(n.from)}%\`, width: \`\${place(n.to) - place(n.from)}%\`}} />)}
      <span {...stylex.props(s.tail)} style={{insetInlineStart: \`\${place(c.cutoff)}%\`, width: \`\${place(c.payday) - place(c.cutoff)}%\`}} />
      <span {...stylex.props(s.fuse, isHot && s.fuseHot, isDone && s.fuseDone)} style={{insetInlineStart: \`\${place(c.state === 'sent' ? AXIS_START : from)}%\`, width: \`\${place(c.cutoff) - place(c.state === 'sent' ? AXIS_START : from)}%\`}} />
      <span {...stylex.props(s.payday, isDone && s.paydayOn)} style={{insetInlineStart: \`\${place(c.payday)}%\`}} />
      <span {...stylex.props(s.nowLine)} style={{insetInlineStart: \`\${place(NOW)}%\`}} />
    </span>
  );
}

function Spark({c, isLocked}: {c: Country; isLocked: boolean}) {
  const points = history(c);
  const low = Math.min(...points);
  const high = Math.max(...points);
  const x = (i: number) => (i / (points.length - 1)) * 300;
  const y = (v: number) => 50 - ((v - low) / (high - low || 1)) * 44;
  const d = points.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(1)} \${y(v).toFixed(1)}\`).join('');
  return (
    <svg viewBox="0 0 300 56" preserveAspectRatio="none" role="img" aria-label={\`\${c.currency} to US dollars over 30 days\`} {...stylex.props(s.spark)}>
      <path d={\`\${d}L300 56L0 56Z\`} fill="var(--gp-tint)" />
      <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {isLocked && <path d={\`M0 \${y(c.rate)}H300\`} stroke="var(--color-text-primary)" strokeWidth="1.500" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

function CountryPanel({c, isSheet, isLocal, isLocked, onLock, onApprove}: {c: Country; isSheet?: boolean; isLocal: boolean; isLocked: boolean; onLock: (v: boolean) => void; onApprove: () => void}) {
  const {net, tax, social, employer, cost} = split(c);
  const show = (n: number) => (isLocal ? money(n, c.currency) : money(n * c.rate, 'USD'));
  const values = {net, tax, social, employer};
  const now = localOf(NOW, c.offset);
  const isHot = c.state === 'waiting' && c.cutoff - NOW < 12;
  const change = cost * (c.rate - c.juneRate);
  return (
    <div {...stylex.props(s.panel, isSheet && s.panelSheet)}>
      <div {...stylex.props(s.panelTop)}>
        <Flag code={c.code} isBig />
        <div {...stylex.props(s.stack)}>
          <h2 {...stylex.props(s.panelName)}>{c.name}</h2>
          <span {...stylex.props(s.quiet, s.num)}>{c.people} people, {clock(now.hour)} in {c.city}</span>
        </div>
      </div>

      <div {...stylex.props(s.count)}>
        <span {...stylex.props(s.quiet)}>{c.state === 'sent' ? 'Sent to the bank' : c.state === 'approved' ? 'Goes to the bank in' : 'Time left to approve'}</span>
        <span {...stylex.props(s.big, isHot && s.warn)}>{c.state === 'sent' ? when(c.cutoff, c.offset) : leftText(c.cutoff)}</span>
        <span {...stylex.props(s.quiet, s.num)}>
          {c.state === 'sent' ? \`People get paid \${DAYS[localOf(c.payday, c.offset).day]}\` : c.offset === -7 ? \`Cutoff is \${when(c.cutoff, c.offset)}\` : \`\${when(c.cutoff, c.offset)} there, \${when(c.cutoff, -7)} here\`}
        </span>
      </div>

      {c.note && c.state === 'waiting' && (
        <div {...stylex.props(s.note)}>
          <span {...stylex.props(s.noteIcon)}><Icon icon={TriangleAlertIcon} size="sm" color="inherit" /></span>
          {c.note}
        </div>
      )}

      <dl {...stylex.props(s.lines)}>
        {PARTS.filter(p => values[p.id] > 0).map(p => (
          <div key={p.id} {...stylex.props(s.line)}>
            <span {...stylex.props(s.swatch)} style={{backgroundColor: p.color}} />
            <dt>{p.id === 'employer' ? c.employerName : p.name}</dt>
            <dd {...stylex.props(s.dd)}>{show(values[p.id])}</dd>
          </div>
        ))}
        <div {...stylex.props(s.line, s.lineSum)}><span /><dt>Total cost</dt><dd {...stylex.props(s.dd)}>{show(cost)}</dd></div>
      </dl>

      {c.currency !== 'USD' && (
        <div {...stylex.props(s.fx)}>
          <div {...stylex.props(s.fxTop)}>
            <div {...stylex.props(s.stack)}>
              <span {...stylex.props(s.name, s.num)}>1 {c.currency} = \${c.rate.toFixed(c.rate < 0.1 ? 5 : 4)}</span>
              <span {...stylex.props(s.quiet, s.num)}>{change >= 0 ? \`Costs \${money(change, 'USD')} more than at June’s rate\` : \`Costs \${money(-change, 'USD')} less than at June’s rate\`}</span>
            </div>
            {isLocked && <Icon icon={LockIcon} size="sm" color="accent" />}
          </div>
          <Spark c={c} isLocked={isLocked} />
          {c.state === 'sent' ? (
            <span {...stylex.props(s.quiet)}>Converted when it was sent.</span>
          ) : (
            <Switch label={isLocked ? 'Rate locked until payday' : 'Lock this rate until payday'} labelPosition="start" labelSpacing="spread" width="100%" value={isLocked} onChange={onLock} />
          )}
        </div>
      )}

      {c.state === 'waiting' ? (
        <Button label={\`Approve \${show(cost)}\`} variant="primary" size="lg" width="100%" onClick={onApprove} />
      ) : (
        <div role="status" {...stylex.props(s.done)}>
          <span {...stylex.props(s.doneDot)}><Icon icon={CheckIcon} size="sm" color="inherit" /></span>
          {c.state === 'sent' ? 'Sent this morning' : 'Approved'}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function GlobalPayroll() {
  const hasPanel = useMediaQuery('(min-width: 1120px)');
  const [countries, setCountries] = useState(START);
  const [selected, setSelected] = useState<Code>('US');
  const [isOpen, setIsOpen] = useState(false);
  const [unit, setUnit] = useState('usd');
  const [locked, setLocked] = useState<Code[]>(['IN']);

  const isLocal = unit === 'local';
  const current = countries.find(c => c.code === selected) ?? countries[0];
  const waiting = countries.filter(c => c.state === 'waiting').sort((a, b) => a.cutoff - b.cutoff);
  const costs = countries.map(c => ({c, parts: split(c), usd: split(c).cost * c.rate})).sort((a, b) => b.usd - a.usd);
  const total = costs.reduce((sum, r) => sum + r.usd, 0);
  const headcount = countries.reduce((sum, c) => sum + c.people, 0);
  const next = waiting[0];

  const panel = (isSheet: boolean) => (
    <CountryPanel
      c={current}
      isSheet={isSheet}
      isLocal={isLocal}
      isLocked={locked.includes(current.code)}
      onLock={v => setLocked(prev => (v ? [...prev, current.code] : prev.filter(x => x !== current.code)))}
      onApprove={() => setCountries(prev => prev.map(c => (c.code === current.code ? {...c, state: 'approved'} : c)))}
    />
  );

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Global payroll</span>
              <span {...stylex.props(s.gap)} />
              <SegmentedControl label="Show amounts in" value={unit} onChange={setUnit}>
                <SegmentedControlItem value="usd" label="Dollars" />
                <SegmentedControlItem value="local" label="Local" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div>
                <h1 {...stylex.props(s.title)}>{next ? \`\${next.name} closes in \${leftText(next.cutoff)}\` : 'Every country is approved'}</h1>
                <p {...stylex.props(s.lead)}>
                  {next ? \`\${waiting.length} \${waiting.length === 1 ? 'country still needs' : 'countries still need'} your approval.\` : 'Nothing left to do before Thursday.'} July payroll is {money(total, 'USD')} for {headcount} people.
                </p>
              </div>

              <section aria-label="Cutoffs this week">
                <div {...stylex.props(s.board)}>
                  <div {...stylex.props(s.axis)}>
                    <div {...stylex.props(s.axisLane)}>
                      {[1, 2, 3].map(d => <span key={d} {...stylex.props(s.axisDay)} style={{insetInlineStart: \`\${place(d * 24 + 7)}%\`}}>{hasPanel ? \`\${DAYS[d]}, July \${13 + d}\` : DAYS[d].slice(0, 3)}</span>)}
                      <span {...stylex.props(s.nowTag)} style={{insetInlineStart: \`max(28px, \${place(NOW)}%)\`}}>9:20 AM</span>
                    </div>
                  </div>
                  {[...countries].sort((a, b) => a.cutoff - b.cutoff).map(c => {
                    const now = localOf(NOW, c.offset);
                    const isDone = c.state !== 'waiting';
                    const isHot = !isDone && c.cutoff - NOW < 12;
                    return (
                      <button key={c.code} type="button" aria-pressed={c.code === selected} onClick={() => { setSelected(c.code); setIsOpen(true); }} {...stylex.props(s.row, hasPanel && c.code === selected && s.rowOn)}>
                        <span {...stylex.props(s.who)}>
                          <Flag code={c.code} />
                          <span {...stylex.props(s.stack)}>
                            <span {...stylex.props(s.name)}>{c.name}</span>
                            <span {...stylex.props(s.local)}><Icon icon={isNight(now.hour) ? MoonIcon : SunIcon} size="xsm" color="inherit" />{clock(now.hour)} there</span>
                          </span>
                        </span>
                        <Lane c={c} />
                        <span {...stylex.props(s.state)}>
                          <span {...stylex.props(s.stateTop, isHot && s.warn, isDone && s.good)}>
                            {isDone && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                            {c.state === 'sent' ? 'Sent' : isDone ? 'Approved' : leftText(c.cutoff)}
                          </span>
                          <span {...stylex.props(s.quiet, s.num)}>{isLocal ? money(split(c).cost, c.currency) : money(split(c).cost * c.rate, 'USD')}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.key)}>
                  <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.keyBar)} style={{backgroundColor: 'var(--gp-open)'}} />Time to approve</span>
                  <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.keyBar)} style={{backgroundColor: 'var(--color-accent)'}} />Approved</span>
                  <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.payday, s.keyDot)} />Payday</span>
                  <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.keyNight)} />Night there</span>
                </div>
              </section>

              <section>
                <div {...stylex.props(s.costHead)}>
                  <h2 {...stylex.props(s.h2)}>What each country costs</h2>
                  <div {...stylex.props(s.key)} style={{marginBlockStart: 0}}>
                    {PARTS.map(p => <span key={p.id} {...stylex.props(s.keyItem)}><span {...stylex.props(s.swatch)} style={{backgroundColor: p.color}} />{p.name}</span>)}
                  </div>
                </div>
                {costs.map(({c, parts, usd}) => (
                  <div key={c.code} {...stylex.props(s.cost)}>
                    <span>{c.name}</span>
                    <span {...stylex.props(s.costBar)}>
                      {PARTS.map(p => <span key={p.id} {...stylex.props(s.seg)} style={{width: \`\${((parts[p.id] * c.rate) / costs[0].usd) * 100}%\`, backgroundColor: p.color}} />)}
                    </span>
                    <span {...stylex.props(s.end, s.strong)}>{isLocal ? money(parts.cost, c.currency) : money(usd, 'USD')}</span>
                    <span {...stylex.props(s.quiet, s.end, s.wide)}>{isLocal ? money(parts.cost / c.people, c.currency) : money(usd / c.people, 'USD')} each</span>
                  </div>
                ))}
              </section>
            </div>
            {!hasPanel && (
              <BottomSheet label={current.name} padding={0} isOpen={isOpen} onOpenChange={setIsOpen}>{panel(true)}</BottomSheet>
            )}
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={380} padding={0} hasDivider label={current.name}>{panel(false)}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};