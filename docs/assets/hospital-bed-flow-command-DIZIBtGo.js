var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hospital Bed Flow Command: a house supervisor finds beds for waiting patients.
 *
 * Frame: LayoutHeader (mark, how many wait, how many beds are open) |
 * LayoutPanel start 300: patients waiting, longest first | LayoutContent: the
 * next nine hours of beds against patients, then the floor, four units drawn as
 * rooms either side of a corridor | LayoutPanel end 316: the chosen patient or bed.
 *
 * The bed list is the only record. Dragging along the forecast redraws the floor
 * at that time. Picking a patient fades every bed that can't take them, and
 * placing one takes a patient and a bed out of the forecast together.
 *
 * Responsive contract:
 * - >=1180px: patients, floor and detail side by side.
 * - <1180px: the detail docks under the floor.
 * - <780px: patients and floor become two views; units stack in one column whenever two won't fit.
 *
 * Container policy: bed tiles are the only boxes. Hairlines divide the rest.
 *
 * Color policy: cobalt is "yours to act on" (selection, held beds). Green is an
 * open bed, amber and red are waits past 4 and 6 hours. Each also has words.
 *
 * Fixture policy: fixed people and beds; the board is frozen at 2:40 PM.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ArrowLeftIcon, CheckIcon, MinusIcon, PlusIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= THE HOSPITAL =============

type UnitId = 'icu' | 'heart' | 'surgery' | 'medicine';

const UNITS: {id: UnitId; name: string}[] = [
  {id: 'icu', name: 'Intensive care'},
  {id: 'heart', name: 'Heart'},
  {id: 'surgery', name: 'Surgery'},
  {id: 'medicine', name: 'Medicine'},
];

const UNIT_NAME: Record<UnitId, string> = {icu: 'Intensive care', heart: 'Heart', surgery: 'Surgery', medicine: 'Medicine'};

interface Bed {
  id: string;
  unit: UnitId;
  /** Who is in it, if anyone. */
  who?: string;
  /** Minutes from now the patient leaves. Missing means no plan yet. */
  leaves?: number;
  /** Minutes from now the bed can be used. */
  ready?: number;
  closed?: string;
  hasMonitor: boolean;
  isPrivate: boolean;
  /** Patient placed here from the waiting list. */
  holdFor?: string;
}

interface Patient {
  id: string;
  name: string;
  age: number;
  why: string;
  from: string;
  /** Minutes since a bed was asked for. */
  waited: number;
  units: UnitId[];
  needsMonitor: boolean;
  needsPrivate: boolean;
}

/** Minutes to clean a room after someone leaves. */
const CLEAN = 50;
const HORIZON = 540;
const STEP = 10;
/** 2:40 PM. */
const NOW = 14 * 60 + 40;

/** One row per bed: number, person, minutes until leaving, minutes until ready, flags (m monitor, p private). */
type Seed = [string, string | null, number | null, number | null, string, string?];

const SEEDS: Record<UnitId, Seed[]> = {
  icu: [
    ['301', 'Ida Moreau', null, null, 'mp'],
    ['302', 'Kofi Asante', null, null, 'm'],
    ['303', 'Ruth Lindqvist', 200, 250, 'm'],
    ['304', null, null, 20, 'mp'],
    ['305', 'Omar Haddad', null, null, 'm'],
    ['306', 'Jean Pratt', null, null, 'm'],
    ['307', 'Lucia Ferro', null, null, 'mp'],
    ['308', 'Sam Whitlock', 320, 370, 'm'],
    ['309', 'Bao Nguyen', null, null, 'm'],
    ['310', null, null, null, 'm', 'Ventilator repair'],
    ['311', 'Greta Holm', null, null, 'm'],
    ['312', 'Ivan Petrov', null, null, 'mp'],
  ],
  heart: [
    ['401', 'Noor Rahman', 50, 100, 'm'],
    ['402', 'Peter Oyelaran', null, null, 'm'],
    ['403', 'Alma Reyes', 110, 160, 'mp'],
    ['404', 'Dov Katz', null, null, 'm'],
    ['405', null, null, 0, 'm'],
    ['406', 'Mei Tanaka', null, null, 'mp'],
    ['407', 'Carl Jensen', null, null, 'm'],
    ['408', 'Yara Mansour', 230, 280, 'm'],
    ['409', 'Tom Birch', null, null, 'm'],
    ['410', null, null, 30, 'm'],
    ['411', 'Lena Vogel', null, null, 'm'],
    ['412', 'Hugo Salas', 170, 220, 'mp'],
  ],
  surgery: [
    ['501', 'Amir Shah', 20, 70, ''],
    ['502', 'Dana Cole', null, null, ''],
    ['503', null, null, 0, ''],
    ['504', 'Wen Li', null, null, 'p'],
    ['505', 'Rosa Dias', 80, 130, ''],
    ['506', 'Nils Berg', null, null, 'm'],
    ['507', 'Fay Okoro', null, null, ''],
    ['508', null, null, 40, 'p'],
    ['509', 'Abe Stone', 260, 310, ''],
    ['510', 'Tess Quinn', null, null, ''],
    ['511', 'Raj Patel', 140, 190, 'm'],
    ['512', 'Zoe Hart', null, null, ''],
  ],
  medicine: [
    ['601', 'Eli Marsh', null, null, ''],
    ['602', 'June Abbott', 60, 110, 'p'],
    ['603', 'Paulo Lima', null, null, ''],
    ['604', null, null, 0, ''],
    ['605', 'Vera Novak', 100, 150, ''],
    ['606', 'Cy Dalton', null, null, 'm'],
    ['607', 'Hana Suzuki', null, null, 'p'],
    ['608', null, null, null, '', 'Water leak'],
    ['609', 'Ben Adler', 180, 230, 'm'],
    ['610', 'Ola Nilsen', null, null, ''],
    ['611', null, null, 15, ''],
    ['612', 'Mary Tran', 290, 340, 'p'],
  ],
};

const BEDS: Bed[] = UNITS.flatMap(unit =>
  SEEDS[unit.id].map(([id, who, leaves, ready, flags, closed]) => ({
    id,
    unit: unit.id,
    who: who ?? undefined,
    leaves: leaves ?? undefined,
    ready: ready ?? undefined,
    closed,
    hasMonitor: flags.includes('m'),
    isPrivate: flags.includes('p'),
  })),
);

const WAITING: Patient[] = [
  {id: 'p1', name: 'Walter Brandt', age: 81, why: 'Pneumonia, flu positive', from: 'Emergency', waited: 432, units: ['medicine'], needsMonitor: false, needsPrivate: true},
  {id: 'p2', name: 'Adaeze Nwosu', age: 58, why: 'Heart failure', from: 'Emergency', waited: 385, units: ['heart'], needsMonitor: true, needsPrivate: false},
  {id: 'p3', name: 'Colin Marsh', age: 44, why: 'Severe pancreatitis', from: 'Emergency', waited: 310, units: ['icu'], needsMonitor: true, needsPrivate: false},
  {id: 'p4', name: 'Sofia Renner', age: 67, why: 'Broken hip', from: 'Emergency', waited: 265, units: ['surgery', 'medicine'], needsMonitor: false, needsPrivate: false},
  {id: 'p5', name: 'Marcus Tull', age: 72, why: 'Irregular heartbeat', from: 'Emergency', waited: 190, units: ['heart', 'medicine'], needsMonitor: true, needsPrivate: false},
  {id: 'p6', name: 'Priya Anand', age: 36, why: 'After bowel surgery', from: 'Recovery', waited: 95, units: ['surgery'], needsMonitor: false, needsPrivate: false},
  {id: 'p7', name: 'Leo Vance', age: 29, why: 'Sepsis', from: 'Mercy General', waited: 60, units: ['icu'], needsMonitor: true, needsPrivate: true},
  {id: 'p8', name: 'Gwen Ashby', age: 63, why: 'Kidney infection', from: 'Emergency', waited: 35, units: ['medicine', 'surgery'], needsMonitor: false, needsPrivate: false},
];

/** Minutes from now that more patients are expected to need a bed. */
const ARRIVALS = [40, 75, 120, 160, 200, 230, 250, 270, 290, 310, 340, 370, 400, 450, 500];

// ============= RULES =============

type State = 'full' | 'leaving' | 'cleaning' | 'open' | 'held' | 'closed';

function stateAt(bed: Bed, at: number): State {
  if (bed.closed) return 'closed';
  if (bed.ready === undefined) return 'full';
  if (at >= bed.ready) return bed.holdFor ? 'held' : 'open';
  if (bed.leaves !== undefined && at < bed.leaves) return 'leaving';
  return 'cleaning';
}

interface Check {
  name: string;
  isMet: boolean;
  note: string;
}

function checksFor(patient: Patient, bed: Bed): Check[] {
  const checks: Check[] = [
    {name: 'Right unit', isMet: patient.units.includes(bed.unit), note: UNIT_NAME[bed.unit]},
  ];
  if (patient.needsMonitor) checks.push({name: 'Heart monitor', isMet: bed.hasMonitor, note: bed.hasMonitor ? 'In the room' : 'None here'});
  if (patient.needsPrivate) checks.push({name: 'Private room', isMet: bed.isPrivate, note: bed.isPrivate ? 'Yes' : 'Shared air'});
  const isFree = !bed.closed && bed.ready !== undefined && !bed.holdFor;
  checks.push({
    name: 'Coming free',
    isMet: isFree,
    note: bed.closed ? 'Closed' : bed.holdFor ? 'Already held' : bed.ready === undefined ? 'No plan to leave' : bed.ready === 0 ? 'Now' : clock(bed.ready),
  });
  return checks;
}

function isFit(patient: Patient, bed: Bed): boolean {
  return checksFor(patient, bed).every(one => one.isMet);
}

interface Point {
  at: number;
  need: number;
  beds: number;
}

function forecast(beds: Bed[], unplaced: number): Point[] {
  return Array.from({length: HORIZON / STEP + 1}, (_, i) => {
    const at = i * STEP;
    return {
      at,
      need: unplaced + ARRIVALS.filter(minute => minute <= at).length,
      beds: beds.filter(bed => stateAt(bed, at) === 'open').length,
    };
  });
}

// ============= WORDS =============

function clock(at: number, isShort = false): string {
  const total = (NOW + at) % 1440;
  const hour = Math.floor(total / 60);
  const digits = \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(total % 60).padStart(2, '0')}\`;
  return isShort ? digits : \`\${digits} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0])
    .join('');
}

function count(value: number, one: string, many: string): string {
  return \`\${value} \${value === 1 ? one : many}\`;
}

function waitInk(minutes: number): string {
  if (minutes >= 360) return 'var(--bed-red)';
  return minutes >= 240 ? 'var(--bed-amber)' : 'var(--bed-calm)';
}

const STATE_WORD: Record<State, string> = {
  full: 'Full',
  leaving: 'Leaving today',
  cleaning: 'Being cleaned',
  open: 'Open',
  held: 'Held',
  closed: 'Closed',
};

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#2450C8, #8FB0FF)',
  '--color-text-accent': 'light-dark(#2450C8, #8FB0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A1A44)',
  '--color-accent-muted': 'light-dark(#EAF0FE, #1A2545)',
  '--color-background-body': 'light-dark(#FFFFFF, #101216)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101216)',
  '--color-text-secondary': 'light-dark(#586170, #A2ABB8)',
  '--bed-full': 'light-dark(#EDF0F4, #20252D)',
  '--bed-hall': 'light-dark(#F6F7F9, #171A20)',
  '--bed-stripe': 'light-dark(#DDE3EB, #2C333E)',
  '--bed-open': 'light-dark(#DDF3E4, #143523)',
  '--bed-open-ink': 'light-dark(#12693A, #7BDCA1)',
  '--bed-calm': 'light-dark(#8E9AAA, #7C8796)',
  '--bed-amber': 'light-dark(#D98A12, #E9A542)',
  '--bed-amber-ink': 'light-dark(#8A5200, #F5BE6B)',
  '--bed-red': 'light-dark(#CF3A2E, #FF8D82)',
  '--bed-short': 'light-dark(#FBE1DC, #46211E)',
  '--bed-short-ink': 'light-dark(#A82A20, #FF9E94)',
} as CSSProperties;

const NO_END = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 779px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  headerEnd: {marginInlineStart: 'auto', display: 'flex', columnGap: 20},
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  wide: {display: {default: 'inline', [PHONE]: 'none'}},
  ink: (color: string) => ({color}),
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tabs: {paddingInline: 16, paddingBlock: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},

  // ---- waiting ----
  groupHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 6},
  groupTitle: {fontSize: 15, lineHeight: '20px'},
  list: {margin: 0, padding: 0, paddingInline: 8, paddingBlockEnd: 16, listStyle: 'none'},
  row: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8},
  rowName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowWait: {fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  rowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  waitTrack: {position: 'relative', display: 'block', height: 4, marginBlockStart: 8, borderRadius: 2, backgroundColor: 'var(--bed-stripe)'},
  waitFill: (width: string, color: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, borderRadius: 2, backgroundColor: color}),
  quiet: {margin: 0, paddingInline: 20, paddingBlock: 6, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- forecast ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0, boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 24},
  chartHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 16, rowGap: 2},
  headline: {margin: 0, fontSize: 20, lineHeight: '26px', letterSpacing: '-0.012em'},
  key: {display: 'flex', columnGap: 16, marginInlineStart: {default: 'auto', [PHONE]: 0}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyItem: {display: 'flex', alignItems: 'center', columnGap: 6, whiteSpace: 'nowrap'},
  chart: {
    position: 'relative',
    height: 224,
    marginBlockStart: 8,
    borderRadius: 8,
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  svg: {display: 'block', position: 'absolute', inset: 0, userSelect: 'none', fontFamily: 'inherit'},

  // ---- floor ----
  floorHead: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 32, marginBlockStart: 14, marginBlockEnd: 6},
  floor: {display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', columnGap: 28, rowGap: 18},
  unit: {scrollMarginBlockStart: 16},
  unitHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8, marginBlockEnd: 6},
  unitName: {fontSize: 14, lineHeight: '20px'},
  rooms: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 5},
  hall: {height: 14, marginBlock: 3, borderRadius: 3, backgroundColor: 'var(--bed-hall)', display: 'flex', alignItems: 'center', justifyContent: 'center'},
  station: {width: 76, height: 6, borderRadius: 3, backgroundColor: 'var(--bed-stripe)'},
  bed: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    height: 68,
    minWidth: 0,
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: {default: 8, [PHONE]: 6},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: 7,
    backgroundColor: 'var(--bed-full)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    transitionProperty: 'opacity, background-color, box-shadow',
    transitionDuration: {default: '140ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1px var(--color-border-emphasized)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  leaving: {backgroundColor: 'var(--color-background-body)', borderColor: 'var(--color-border-emphasized)'},
  cleaning: {backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 5px, var(--bed-stripe) 5px 7px)', backgroundColor: 'var(--color-background-body)', borderColor: 'var(--color-border-emphasized)'},
  open: {backgroundColor: 'var(--bed-open)', color: 'var(--bed-open-ink)'},
  held: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  closed: {backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)', color: 'var(--color-text-secondary)'},
  faded: {opacity: 0.38},
  fits: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  picked: {outline: '2px solid var(--color-accent)', outlineOffset: 2, opacity: 1},
  bedTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, lineHeight: '16px', fontWeight: 600},
  bedIcons: {position: 'absolute', insetBlockStart: 9, insetInlineEnd: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', rowGap: 4},
  bedNote: {fontSize: 13, lineHeight: '16px', whiteSpace: 'nowrap', overflow: 'hidden'},
  bedPlate: {alignSelf: 'flex-start', marginInline: -4, paddingInline: 4, borderRadius: 4, backgroundColor: 'var(--color-background-body)'},
  soft: {color: 'var(--color-text-secondary)'},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 'auto', paddingBlockStart: 16, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  swatch: {width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', boxSizing: 'border-box', backgroundColor: 'var(--bed-full)'},

  // ---- detail ----
  side: {paddingInline: {default: 22, [PHONE]: 16}, paddingBlock: 18},
  dock: {maxHeight: '38dvh', overflowY: 'auto', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)', boxShadow: '0 -8px 24px rgba(0, 0, 0, 0.08)'},
  placed: {display: 'flex', alignItems: 'center', columnGap: 10, marginBlockEnd: 18, paddingBlock: 8, paddingInlineStart: 12, paddingInlineEnd: 6, borderRadius: 10, backgroundColor: 'var(--bed-open)', fontSize: 14, lineHeight: '20px', color: 'var(--bed-open-ink)'},
  placedWords: {flexGrow: 1, minWidth: 0},
  fixed: {flexShrink: 0},
  sideHead: {display: 'flex', alignItems: 'flex-start', columnGap: 8},
  sideWords: {flexGrow: 1, minWidth: 0},
  sideName: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.012em'},
  about: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  section: {marginBlockStart: 20},
  sectionTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 6},
  plain: {margin: 0, padding: 0, listStyle: 'none'},
  line: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 8, alignItems: 'center', minHeight: 38, fontSize: 14, lineHeight: '20px', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  lineEnd: {fontWeight: 600, whiteSpace: 'nowrap'},
  match: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    columnGap: 8,
    alignItems: 'center',
    width: '100%',
    minHeight: 44,
    paddingInline: 10,
    marginInline: -10,
    boxSizing: 'content-box',
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  actions: {display: 'grid', gap: 8, marginBlockStart: 18},
  stepper: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: 8},
  stepperTime: {fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},
});

const STATE_STYLE = {full: null, leaving: s.leaving, cleaning: s.cleaning, open: s.open, held: s.held, closed: s.closed};

// ============= GLYPHS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.500 8v12M6.500 17.500h15M21.500 20v-4.500a3 3 0 0 0-3-3h-6.500v5" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.300" cy="13.600" r="1.500" fill="var(--color-on-accent)" />
    </svg>
  );
}

function Monitor() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M1 7.500h3l1.700-4 2.600 7 1.700-3H13" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Door() {
  return (
    <svg width="12" height="13" viewBox="0 0 12 14" aria-hidden="true">
      <path d="M2 13V2.500A1.500 1.500 0 0 1 3.500 1h5A1.500 1.500 0 0 1 10 2.500V13M.800 13h10.400" fill="none" stroke="currentColor" strokeWidth="1.300" strokeLinecap="round" />
      <circle cx="7.600" cy="7.500" r="0.900" fill="currentColor" />
    </svg>
  );
}

function Tick({isMet}: {isMet: boolean}) {
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" role="img" aria-label={isMet ? 'Yes' : 'No'}>
      <circle cx="7" cy="7" r="6.500" fill={isMet ? 'var(--bed-open-ink)' : 'var(--bed-short-ink)'} />
      <path d={isMet ? 'm4.200 7.200 1.900 1.900 3.600-4' : 'm4.800 4.800 4.400 4.400m0-4.400-4.400 4.400'} fill="none" stroke="var(--color-background-body)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ============= FORECAST =============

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

interface ForecastProps {
  points: Point[];
  at: number;
  onMove: (at: number) => void;
}

function Forecast({points, at, onMove}: ForecastProps) {
  const [attach, width] = useWidth();
  const height = 224;
  const left = 26;
  const top = 34;
  const bottom = height - 28;
  const max = Math.max(12, ...points.map(one => Math.max(one.need, one.beds))) + 1;
  const x = (minute: number) => left + (minute / HORIZON) * (width - left - 6);
  const y = (value: number) => bottom - (value / max) * (bottom - top);

  const step = (key: 'need' | 'beds') => points.map((one, i) => (i === 0 ? \`M\${x(0)} \${y(one[key])}\` : \`H\${x(one.at)}V\${y(one[key])}\`)).join('');
  const now = points[Math.round(at / STEP)];
  const gap = now.need - now.beds;

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === 'pointermove' && event.buttons === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    const minute = ((event.clientX - box.left - left) / (box.width - left - 6)) * HORIZON;
    onMove(Math.max(0, Math.min(HORIZON, Math.round(minute / STEP) * STEP)));
  };
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.key === 'ArrowRight' ? STEP : event.key === 'ArrowLeft' ? -STEP : event.key === 'Home' ? -HORIZON : 0;
    if (!by) return;
    event.preventDefault();
    onMove(Math.max(0, Math.min(HORIZON, at + by * (event.shiftKey ? 6 : 1))));
  };

  const words = gap > 0 ? \`\${gap} short\` : gap === 0 ? 'Just enough' : \`\${-gap} spare\`;
  const flagWidth = 164;
  const flagX = Math.max(left, Math.min(width - flagWidth, x(at) - flagWidth / 2));

  return (
    <div
      ref={attach}
      role="slider"
      tabIndex={0}
      aria-label="Show the floor at"
      aria-valuemin={0}
      aria-valuemax={HORIZON}
      aria-valuenow={at}
      aria-valuetext={\`\${clock(at)}, \${words}\`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={move}
      onKeyDown={nudge}
      {...stylex.props(s.chart)}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true" {...stylex.props(s.svg)}>
          {[0, 5, 10, 15, 20].filter(value => value < max).map(value => (
            <g key={value}>
              <path d={\`M\${left} \${y(value)}H\${width - 6}\`} stroke="var(--color-border)" />
              <text x={left - 8} y={y(value) + 4} fontSize="12" textAnchor="end" fill="var(--color-text-secondary)">
                {value}
              </text>
            </g>
          ))}
          {points.slice(0, -1).map(one => (
            <rect
              key={one.at}
              x={x(one.at)}
              width={x(one.at + STEP) - x(one.at) + 0.5}
              y={y(Math.max(one.need, one.beds))}
              height={Math.abs(y(one.need) - y(one.beds))}
              fill={one.need > one.beds ? 'var(--bed-short)' : 'var(--bed-open)'}
            />
          ))}
          <path d={step('beds')} fill="none" stroke="var(--bed-open-ink)" strokeWidth="2" strokeLinejoin="round" />
          <path d={step('need')} fill="none" stroke="var(--bed-red)" strokeWidth="2" strokeLinejoin="round" />
          {(width < 520 ? [200, 320, 440] : [80, 200, 320, 440]).map(minute => (
            <text key={minute} x={x(minute)} y={height - 8} fontSize="12" textAnchor="middle" fill="var(--color-text-secondary)">
              {clock(minute)}
            </text>
          ))}
          <text x={left} y={height - 8} fontSize="12" fill="var(--color-text-secondary)">
            Now
          </text>

          <path d={\`M\${x(at)} 24V\${bottom}\`} stroke="var(--color-accent)" strokeWidth="1.500" />
          <circle cx={x(at)} cy={y(now.need)} r="4.500" fill="var(--color-background-body)" stroke="var(--bed-red)" strokeWidth="2" />
          <circle cx={x(at)} cy={y(now.beds)} r="4.500" fill="var(--color-background-body)" stroke="var(--bed-open-ink)" strokeWidth="2" />
          <g transform={\`translate(\${flagX} 0)\`}>
            <rect width={flagWidth} height="24" rx="6" fill="var(--color-accent)" />
            <text x={flagWidth / 2} y="16.500" fontSize="13" textAnchor="middle" fill="var(--color-on-accent)">
              <tspan>{at === 0 ? 'Now' : clock(at)}</tspan>
              <tspan dx="7" fontWeight="700">
                {words}
              </tspan>
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}

// ============= FLOOR =============

interface TileProps {
  bed: Bed;
  at: number;
  patient?: Patient;
  held?: Patient;
  isPicked: boolean;
  onPick: () => void;
}

function BedTile({bed, at, patient, held, isPicked, onPick}: TileProps) {
  const state = stateAt(bed, at);
  const canTake = patient ? isFit(patient, bed) : false;
  const note: Record<State, string> = {
    full: bed.who ? initials(bed.who) : '',
    leaving: bed.leaves !== undefined ? clock(bed.leaves, true) : '',
    cleaning: bed.ready !== undefined ? clock(bed.ready, true) : '',
    open: 'Open',
    held: held ? initials(held.name) : 'Held',
    closed: 'Closed',
  };
  const isWaitingHold = Boolean(bed.holdFor) && state !== 'held';
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      aria-label={\`Bed \${bed.id}, \${STATE_WORD[state]}\${bed.holdFor && held ? \`, held for \${held.name}\` : ''}\${patient ? (canTake ? ', fits' : ', does not fit') : ''}\`}
      onClick={onPick}
      {...stylex.props(s.bed, STATE_STYLE[state], Boolean(patient) && !canTake && s.faded, (canTake || isWaitingHold) && s.fits, isPicked && s.picked)}
    >
      <span {...stylex.props(s.bedTop)}>
        {bed.id}
        <span {...stylex.props(s.bedIcons)}>
          {bed.hasMonitor && <Monitor />}
          {bed.isPrivate && <Door />}
        </span>
      </span>
      <span {...stylex.props(s.bedNote, state === 'full' && s.soft, state === 'cleaning' && s.bedPlate)}>{isWaitingHold && held ? initials(held.name) : note[state]}</span>
    </button>
  );
}

function Legend() {
  const items: {name: string; look: State}[] = [
    {name: 'Full', look: 'full'},
    {name: 'Leaving, with time', look: 'leaving'},
    {name: 'Cleaning, ready at', look: 'cleaning'},
    {name: 'Open', look: 'open'},
    {name: 'Held', look: 'held'},
  ];
  return (
    <div {...stylex.props(s.legend)}>
      {items.map(item => (
        <span key={item.name} {...stylex.props(s.keyItem)}>
          <span {...stylex.props(s.swatch, STATE_STYLE[item.look])} />
          {item.name}
        </span>
      ))}
      <span {...stylex.props(s.keyItem)}>
        <Monitor /> Heart monitor
      </span>
      <span {...stylex.props(s.keyItem)}>
        <Door /> Private room
      </span>
    </div>
  );
}

// ============= DETAIL =============

interface PatientDetailProps {
  patient: Patient;
  beds: Bed[];
  /** One line of needs instead of a list, for the dock. */
  isShort: boolean;
  onPickBed: (id: string) => void;
}

function PatientDetail({patient, beds, isShort, onPickBed}: PatientDetailProps) {
  const matches = beds.filter(bed => isFit(patient, bed)).sort((a, b) => (a.ready ?? 0) - (b.ready ?? 0));
  const needs = [
    \`\${patient.units.map((unit, i) => (i === 0 ? UNIT_NAME[unit] : UNIT_NAME[unit].toLowerCase())).join(' or ')} unit\`,
    patient.needsMonitor ? 'Heart monitor' : null,
    patient.needsPrivate ? 'Private room' : null,
  ].filter((one): one is string => one !== null);
  return (
    <>
      <p {...stylex.props(s.about)}>
        {patient.why}. {patient.from === 'Mercy General' ? 'Waiting at Mercy General for an ambulance,' : \`Waiting in \${patient.from.toLowerCase()},\`} {span(patient.waited)} so far.
      </p>
      {isShort && <p {...stylex.props(s.about)}>Needs {needs.map(need => need.toLowerCase()).join(', ')}.</p>}
      {!isShort && <section {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          Needs
        </Heading>
        <ul {...stylex.props(s.plain)}>
          {needs.map(need => (
            <li key={need} {...stylex.props(s.line)}>
              <Icon icon={CheckIcon} size="sm" color="secondary" />
              {need}
            </li>
          ))}
        </ul>
      </section>}
      <section {...stylex.props(s.section)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          {matches.length === 0 ? 'No bed fits yet' : \`\${count(matches.length, 'bed fits', 'beds fit')}, soonest first\`}
        </Heading>
        {matches.length === 0 && <p {...stylex.props(s.about)}>Pick a full bed on the floor and plan when that patient leaves.</p>}
        {matches.map(bed => (
          <button key={bed.id} type="button" onClick={() => onPickBed(bed.id)} {...stylex.props(s.match)}>
            <span {...stylex.props(s.rowName)}>{bed.id}</span>
            <span {...stylex.props(s.soft)}>{UNIT_NAME[bed.unit]}</span>
            <span {...stylex.props(s.lineEnd, bed.ready === 0 && s.ink('var(--bed-open-ink)'))}>{bed.ready === 0 ? 'Open now' : clock(bed.ready ?? 0)}</span>
          </button>
        ))}
      </section>
    </>
  );
}

interface PlaceDetailProps {
  patient: Patient;
  bed: Bed;
  onPlace: () => void;
}

function PlaceDetail({patient, bed, onPlace}: PlaceDetailProps) {
  const checks = checksFor(patient, bed);
  const isAllowed = checks.every(one => one.isMet);
  return (
    <>
      <p {...stylex.props(s.about)}>For {patient.name}, {patient.why.toLowerCase()}.</p>
      <ul {...stylex.props(s.plain, s.section)}>
        {checks.map(check => (
          <li key={check.name} {...stylex.props(s.line)}>
            <Tick isMet={check.isMet} />
            {check.name}
            <span {...stylex.props(s.lineEnd)}>{check.note}</span>
          </li>
        ))}
      </ul>
      <div {...stylex.props(s.actions)}>
        <Button label={isAllowed ? \`Hold \${bed.id} for \${patient.name.split(' ')[0]}\` : 'This bed doesn’t fit'} variant="primary" size="lg" width="100%" isDisabled={!isAllowed} onClick={onPlace} />
        {isAllowed && <span {...stylex.props(s.note)}>{bed.ready === 0 ? 'Transport is called right away.' : \`Transport is called for \${clock(bed.ready ?? 0)}.\`}</span>}
      </div>
    </>
  );
}

interface BedDetailProps {
  bed: Bed;
  held?: Patient;
  onChange: (patch: Partial<Bed>) => void;
  onRelease: () => void;
}

function BedDetail({bed, held, onChange, onRelease}: BedDetailProps) {
  const state = stateAt(bed, 0);
  const about: Record<State, string> = {
    full: \`\${bed.who} is here with no plan to leave yet.\`,
    leaving: \`\${bed.who} goes home today. The room takes \${CLEAN} minutes to clean after that.\`,
    cleaning: \`Housekeeping expects to finish at \${clock(bed.ready ?? 0)}.\`,
    open: 'Clean and ready for a patient.',
    held: 'Ready and held.',
    closed: \`\${bed.closed}. Nobody can be placed here.\`,
  };
  const shift = (by: number) => {
    const leaves = Math.max(10, Math.min(HORIZON - CLEAN, (bed.leaves ?? 0) + by));
    onChange({leaves, ready: leaves + CLEAN});
  };
  return (
    <>
      <p {...stylex.props(s.about)}>{about[state]}</p>
      {held && (
        <ul {...stylex.props(s.plain, s.section)}>
          <li {...stylex.props(s.line)}>
            <Icon icon={CheckIcon} size="sm" color="accent" />
            Held for {held.name}
            <span {...stylex.props(s.lineEnd)}>{bed.ready === 0 ? 'Now' : clock(bed.ready ?? 0)}</span>
          </li>
        </ul>
      )}
      {state === 'leaving' && (
        <section {...stylex.props(s.section)}>
          <Heading level={3} xstyle={s.sectionTitle}>
            Leaves at
          </Heading>
          <div {...stylex.props(s.stepper)}>
            <IconButton label="30 minutes earlier" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => shift(-30)} />
            <span aria-live="polite" {...stylex.props(s.stepperTime)}>
              {clock(bed.leaves ?? 0)}
            </span>
            <IconButton label="30 minutes later" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => shift(30)} />
          </div>
        </section>
      )}
      <div {...stylex.props(s.actions)}>
        {state === 'full' && <Button label="Plan to leave at 6:40 PM" variant="primary" size="lg" width="100%" onClick={() => onChange({leaves: 240, ready: 240 + CLEAN})} />}
        {state === 'leaving' && <Button label={\`\${bed.who?.split(' ')[0]} has left\`} variant="primary" size="lg" width="100%" onClick={() => onChange({who: undefined, leaves: undefined, ready: CLEAN})} />}
        {state === 'cleaning' && <Button label="Cleaning is done" variant="primary" size="lg" width="100%" onClick={() => onChange({ready: 0})} />}
        {state === 'closed' && <Button label="Reopen and clean" variant="primary" size="lg" width="100%" onClick={() => onChange({closed: undefined, ready: CLEAN})} />}
        {state === 'open' && <Button label="Close this bed" variant="secondary" size="lg" width="100%" onClick={() => onChange({closed: 'Closed by the supervisor', ready: undefined})} />}
        {held && <Button label="Let go of this bed" variant="secondary" size="lg" width="100%" onClick={onRelease} />}
      </div>
    </>
  );
}

// ============= PAGE =============

export default function HospitalBedFlowCommand() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [beds, setBeds] = useState(BEDS);
  const [at, setAt] = useState(0);
  const [patientId, setPatientId] = useState<string | null>('p2');
  const [bedId, setBedId] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{patientId: string; bedId: string} | null>(null);
  const [view, setView] = useState('patients');

  const placedIds = new Set(beds.map(bed => bed.holdFor).filter(Boolean));
  const waiting = WAITING.filter(one => !placedIds.has(one.id));
  const patient = waiting.find(one => one.id === patientId);
  const bed = beds.find(one => one.id === bedId);
  const heldBy = (one: Bed | undefined) => WAITING.find(p => p.id === one?.holdFor);
  const points = useMemo(() => forecast(beds, waiting.length), [beds, waiting.length]);
  const worst = points.reduce((best, one) => (one.need - one.beds > best.need - best.beds ? one : best));
  const worstGap = worst.need - worst.beds;
  const openNow = points[0].beds;
  const lastPatient = WAITING.find(one => one.id === placed?.patientId);
  const lastBed = beds.find(one => one.id === placed?.bedId);

  const change = (id: string, patch: Partial<Bed>) => setBeds(list => list.map(one => (one.id === id ? {...one, ...patch} : one)));
  const pickPatient = (id: string) => {
    setPatientId(id === patientId && hasEnd ? null : id);
    setBedId(null);
    setPlaced(null);
    setView('floor');
  };
  const place = () => {
    if (!patient || !bed) return;
    change(bed.id, {holdFor: patient.id});
    setPlaced({patientId: patient.id, bedId: bed.id});
    setPatientId(null);
    setBedId(null);
  };
  const undo = () => {
    if (!placed) return;
    change(placed.bedId, {holdFor: undefined});
    setPatientId(placed.patientId);
    setPlaced(null);
  };

  const floorRef = useRef<HTMLDivElement>(null);
  const homeUnit = patient?.units[0];
  const isFloorShown = !isPhone || view === 'floor';
  // With the detail docked, bring the patient's unit up from behind it.
  useEffect(() => {
    if (hasEnd || !isFloorShown || !homeUnit) return;
    floorRef.current?.querySelector(\`[data-unit="\${homeUnit}"]\`)?.scrollIntoView({block: 'start'});
  }, [hasEnd, isFloorShown, homeUnit]);

  const hasDetail = Boolean(patient || bed || placed);
  const detail = (
    <div {...stylex.props(s.side)} aria-live="polite">
      {placed && lastPatient && lastBed && (
        <div {...stylex.props(s.placed)}>
          <span {...stylex.props(s.placedWords)}>
            {lastPatient.name} moves to {lastBed.id} {lastBed.ready === 0 ? 'now' : \`at \${clock(lastBed.ready ?? 0)}\`}
          </span>
          <Button label="Undo" variant="ghost" size="sm" icon={<Icon icon={Undo2Icon} size="sm" color="inherit" />} onClick={undo} xstyle={s.fixed} />
        </div>
      )}
      {(bed || patient) && (
        <div {...stylex.props(s.sideHead)}>
          {bed && patient && <IconButton label={\`Back to \${patient.name}\`} variant="ghost" size="sm" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setBedId(null)} />}
          <div {...stylex.props(s.sideWords)}>
            <Heading level={2} xstyle={s.sideName}>
              {bed ? \`Bed \${bed.id}\` : patient ? \`\${patient.name}, \${patient.age}\` : ''}
            </Heading>
          </div>
          <IconButton
            label="Close"
            variant="ghost"
            size="sm"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={() => {
              setBedId(null);
              setPatientId(null);
            }}
          />
        </div>
      )}
      {bed && patient ? (
        <PlaceDetail patient={patient} bed={bed} onPlace={place} />
      ) : bed ? (
        <BedDetail bed={bed} held={heldBy(bed)} onChange={patch => change(bed.id, patch)} onRelease={() => change(bed.id, {holdFor: undefined})} />
      ) : patient ? (
        <PatientDetail patient={patient} beds={beds} isShort={!hasEnd} onPickBed={setBedId} />
      ) : (
        <p {...stylex.props(s.about)}>{waiting.length > 0 ? 'Pick a patient to see which beds fit, or a bed to change its plan.' : 'Everyone has a bed. Pick a bed to change its plan.'}</p>
      )}
    </div>
  );

  const list = (
    <>
      <div {...stylex.props(s.groupHead)}>
        <Heading level={2} xstyle={s.groupTitle}>
          Waiting for a bed
        </Heading>
        <span {...stylex.props(s.note)}>{waiting.length}</span>
      </div>
      {waiting.length === 0 && <p {...stylex.props(s.quiet)}>Everyone has a bed. More patients are expected from {clock(ARRIVALS[0])}.</p>}
      <ul {...stylex.props(s.list)}>
        {waiting.map(one => (
          <li key={one.id}>
            <button type="button" aria-pressed={one.id === patientId} onClick={() => pickPatient(one.id)} {...stylex.props(s.row, one.id === patientId && s.rowOn)}>
              <span {...stylex.props(s.rowTop)}>
                <span {...stylex.props(s.rowName)}>{one.name}</span>
                <span {...stylex.props(s.rowWait)}>{span(one.waited)}</span>
              </span>
              <span {...stylex.props(s.rowNote)}>{one.why}</span>
              <span {...stylex.props(s.waitTrack)}>
                <span {...stylex.props(s.waitFill(\`\${Math.min(100, (one.waited / 480) * 100)}%\`, waitInk(one.waited)))} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  const floor = (
    <div {...stylex.props(s.center)}>
      <div {...stylex.props(s.chartHead)}>
        <Heading level={2} xstyle={s.headline}>
          {worstGap > 0 ? \`\${count(worstGap, 'bed', 'beds')} short \${worst.at === 0 ? 'right now' : \`at \${clock(worst.at)}\`}\` : 'Enough beds through tonight'}
        </Heading>
        <span {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyItem)}>
            <svg width="14" height="4" aria-hidden="true">
              <rect width="14" height="3" y="0.500" rx="1.500" fill="var(--bed-red)" />
            </svg>
            Patients
          </span>
          <span {...stylex.props(s.keyItem)}>
            <svg width="14" height="4" aria-hidden="true">
              <rect width="14" height="3" y="0.500" rx="1.500" fill="var(--bed-open-ink)" />
            </svg>
            Open beds
          </span>
        </span>
      </div>
      <Forecast points={points} at={at} onMove={setAt} />
      <div {...stylex.props(s.floorHead)}>
        <Heading level={2} xstyle={s.groupTitle}>
          {at === 0 ? 'The floor now' : \`The floor at \${clock(at)}\`}
        </Heading>
        {at !== 0 && <Button label="Back to now" variant="secondary" size="sm" onClick={() => setAt(0)} />}
      </div>
      <div ref={floorRef} {...stylex.props(s.floor)}>
        {UNITS.map(unit => {
          const mine = beds.filter(one => one.unit === unit.id);
          const open = mine.filter(one => stateAt(one, at) === 'open').length;
          const full = mine.filter(one => ['full', 'leaving', 'held'].includes(stateAt(one, at))).length;
          const tiles = (row: Bed[]) =>
            row.map(one => (
              <BedTile
                key={one.id}
                bed={one}
                at={at}
                patient={patient}
                held={heldBy(one)}
                isPicked={one.id === bedId}
                onPick={() => {
                  setBedId(one.id === bedId ? null : one.id);
                  setPlaced(null);
                }}
              />
            ));
          return (
            <section key={unit.id} data-unit={unit.id} aria-label={unit.name} {...stylex.props(s.unit)}>
              <div {...stylex.props(s.unitHead)}>
                <Heading level={3} xstyle={s.unitName}>
                  {unit.name}
                </Heading>
                <span {...stylex.props(s.note)}>
                  {full} of {mine.length} full{open > 0 ? \`, \${open} open\` : ''}
                </span>
              </div>
              <div {...stylex.props(s.rooms)}>{tiles(mine.slice(0, 6))}</div>
              <div {...stylex.props(s.hall)}>
                <span {...stylex.props(s.station)} />
              </div>
              <div {...stylex.props(s.rooms)}>{tiles(mine.slice(6))}</div>
            </section>
          );
        })}
      </div>
      <Legend />
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Bed flow
              </Heading>
              <span {...stylex.props(s.headerNote, s.wide)}>Tue, Jan 12, {clock(0)}</span>
              <span {...stylex.props(s.headerNote, s.headerEnd)} aria-live="polite">
                <span>
                  <span {...stylex.props(s.strong)}>{waiting.length}</span> waiting
                </span>
                <span>
                  <span {...stylex.props(s.strong)}>{openNow}</span> open
                </span>
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={300} padding={0} label="Patients waiting">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Floor">
            {isPhone && (
              <div {...stylex.props(s.tabs)}>
                <SegmentedControl label="View" layout="fill" value={view} onChange={setView}>
                  <SegmentedControlItem value="patients" label="Patients" />
                  <SegmentedControlItem value="floor" label="Floor" />
                </SegmentedControl>
              </div>
            )}
            {isPhone && view === 'patients' ? list : floor}
          </LayoutContent>
        }
        footer={!hasEnd && hasDetail && !(isPhone && view === 'patients') ? <div {...stylex.props(s.dock)}>{detail}</div> : undefined}
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={316} padding={0} label="Patient or bed">
              {detail}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};