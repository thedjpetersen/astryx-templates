var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pharmacy Verification Queue: a pharmacist's last look before a patient gets it.
 *
 * Frame: LayoutHeader (mark, done today) | LayoutPanel start 280: prescriptions,
 * longest wait first, then held and done | LayoutContent: the bottle and its owner,
 * then four checks in quarters: label against what was written, pills in the tray,
 * dose against the safe range, and the mix with other medicine | footer: Hold, Verify.
 *
 * Each check works out its own answer from the prescription. Verify opens only when
 * all four are clear, either because nothing is wrong or because the pharmacist
 * fixed it or wrote down what they did. V verifies and H holds from the keyboard.
 *
 * Responsive contract:
 * - >=1180px: queue beside a two-by-two of checks.
 * - <1180px: the checks stack in one column.
 * - <820px: the queue becomes a picker; Hold and Verify stay docked.
 *
 * Container policy: hairlines split the quarters; only the pill tray has a surface.
 *
 * Color policy: indigo for the brand and "clear". Red is only for a check that
 * blocks, ochre for one to watch. Pills, tray and bottle keep their real colors.
 *
 * Fixture policy: invented patients and pill markings; example dose ranges, not advice.
 */

import {useCallback, useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';

// ============= PRESCRIPTIONS =============

type Shape = 'round' | 'oval' | 'capsule';

interface Pill {
  shape: Shape;
  color: string;
  /** Second half of a capsule. */
  other?: string;
  mark: string;
}

interface Line {
  name: string;
  written: string;
  label: string;
  /** What the label should have said, when it is wrong. */
  fix?: string;
}

interface Medicine {
  name: string;
  /** 0 fine, 1 watch, 2 don't mix. */
  risk: 0 | 1 | 2;
  why?: string;
}

interface Script {
  id: string;
  patient: string;
  about: string;
  drug: string;
  strength: string;
  waited: number;
  lines: Line[];
  pill: Pill;
  count: number;
  /** Places in the tray holding a different pill. */
  strays?: {at: number[]; pill: Pill};
  dose: {amount: number; low: number; high: number; unit: string; words: string};
  others: Medicine[];
}

const SCRIPTS: Script[] = [
  {
    id: 's1',
    patient: 'Marta Ilves',
    about: '71, lives with a heart rhythm problem',
    drug: 'Warfarin',
    strength: '5 mg',
    waited: 24,
    lines: [
      {name: 'Take', written: '1 tab po q pm', label: '1 tablet by mouth every evening'},
      {name: 'Count', written: '#30', label: '30 tablets'},
      {name: 'Refills', written: 'RF 2', label: '2 refills'},
    ],
    pill: {shape: 'round', color: '#F2B79A', mark: 'W 5'},
    count: 30,
    dose: {amount: 5, low: 1, high: 10, unit: 'mg', words: '1 tablet of 5 mg'},
    others: [
      {name: 'Ibuprofen', risk: 2, why: 'Together they can cause serious bleeding in the stomach.'},
      {name: 'Metoprolol', risk: 0},
      {name: 'Vitamin D', risk: 0},
    ],
  },
  {
    id: 's2',
    patient: 'Dev Kapoor',
    about: '9, weighs 62 lb, ear infection',
    drug: 'Amoxicillin',
    strength: '500 mg',
    waited: 19,
    lines: [
      {name: 'Take', written: '1 cap po tid x 10d', label: '1 capsule 2 times a day for 10 days', fix: '1 capsule 3 times a day for 10 days'},
      {name: 'Count', written: '#30', label: '30 capsules'},
      {name: 'Refills', written: 'RF 0', label: 'No refills'},
    ],
    pill: {shape: 'capsule', color: '#E9C24A', other: '#B24C4C', mark: 'AMX 500'},
    count: 30,
    dose: {amount: 1500, low: 1100, high: 2500, unit: 'mg', words: '3 capsules of 500 mg'},
    others: [{name: 'Cetirizine', risk: 0}],
  },
  {
    id: 's3',
    patient: 'Noor Rahman',
    about: '44, first month on this',
    drug: 'Sertraline',
    strength: '50 mg',
    waited: 14,
    lines: [
      {name: 'Take', written: '1 tab po qam', label: '1 tablet by mouth every morning'},
      {name: 'Count', written: '#30', label: '30 tablets'},
      {name: 'Refills', written: 'RF 1', label: '1 refill'},
    ],
    pill: {shape: 'oval', color: '#A9CDE8', mark: 'S 50'},
    count: 30,
    strays: {at: [6, 13, 21], pill: {shape: 'oval', color: '#F0E2A0', mark: 'S 100'}},
    dose: {amount: 50, low: 25, high: 200, unit: 'mg', words: '1 tablet of 50 mg'},
    others: [
      {name: 'Loratadine', risk: 0},
      {name: 'Birth control', risk: 0},
    ],
  },
  {
    id: 's4',
    patient: 'Ida Moreau',
    about: '58, type 2 diabetes',
    drug: 'Metformin',
    strength: '1,000 mg',
    waited: 11,
    lines: [
      {name: 'Take', written: '1 tab po tid c meals', label: '1 tablet 3 times a day with meals'},
      {name: 'Count', written: '#90', label: '90 tablets'},
      {name: 'Refills', written: 'RF 3', label: '3 refills'},
    ],
    pill: {shape: 'oval', color: '#F4F2EC', mark: 'M 1000'},
    count: 90,
    dose: {amount: 3000, low: 500, high: 2550, unit: 'mg', words: '3 tablets of 1,000 mg'},
    others: [
      {name: 'Lisinopril', risk: 0},
      {name: 'Atorvastatin', risk: 0},
    ],
  },
  {
    id: 's5',
    patient: 'Peter Oyelaran',
    about: '62, high blood pressure',
    drug: 'Lisinopril',
    strength: '20 mg',
    waited: 8,
    lines: [
      {name: 'Take', written: '1 tab po qd', label: '1 tablet by mouth every day'},
      {name: 'Count', written: '#90', label: '90 tablets'},
      {name: 'Refills', written: 'RF 3', label: '3 refills'},
    ],
    pill: {shape: 'round', color: '#F0A9A0', mark: 'L 20'},
    count: 90,
    dose: {amount: 20, low: 5, high: 40, unit: 'mg', words: '1 tablet of 20 mg'},
    others: [
      {name: 'Spironolactone', risk: 1, why: 'Together they can raise potassium. Ask for a blood test in two weeks.'},
      {name: 'Metformin', risk: 0},
      {name: 'Aspirin', risk: 0},
    ],
  },
  {
    id: 's6',
    patient: 'Lena Vogel',
    about: '35, underactive thyroid',
    drug: 'Levothyroxine',
    strength: '75 mcg',
    waited: 5,
    lines: [
      {name: 'Take', written: '1 tab po qam ac', label: '1 tablet every morning before food'},
      {name: 'Count', written: '#90', label: '90 tablets'},
      {name: 'Refills', written: 'RF 3', label: '3 refills'},
    ],
    pill: {shape: 'round', color: '#C9A9D8', mark: 'T 75'},
    count: 90,
    dose: {amount: 75, low: 25, high: 200, unit: 'mcg', words: '1 tablet of 75 mcg'},
    others: [{name: 'Vitamin D', risk: 0}],
  },
];

// ============= CHECKS =============

type CheckId = 'label' | 'pills' | 'dose' | 'mix';
type Status = 'waiting' | 'held' | 'done';

interface Progress {
  status: Status;
  /** What was done about a problem, by check. */
  settled: Partial<Record<CheckId, string>>;
}

type Verdict = 'clear' | 'watch' | 'stop' | 'settled';

function verdictOf(script: Script, progress: Progress, check: CheckId): Verdict {
  if (progress.settled[check]) return 'settled';
  if (check === 'label') return script.lines.some(line => line.fix) ? 'stop' : 'clear';
  if (check === 'pills') return script.strays ? 'stop' : 'clear';
  if (check === 'dose') return script.dose.amount > script.dose.high || script.dose.amount < script.dose.low ? 'stop' : 'clear';
  const worst = Math.max(0, ...script.others.map(one => one.risk));
  return worst === 2 ? 'stop' : worst === 1 ? 'watch' : 'clear';
}

const CALLS = ['Doctor changed it', 'Doctor confirmed it', 'Patient will stop the other one'];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#4A3FB8, #B0A8FF)',
  '--color-text-accent': 'light-dark(#4A3FB8, #B0A8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B1552)',
  '--color-accent-muted': 'light-dark(#EEECFB, #252144)',
  '--color-background-body': 'light-dark(#FFFFFF, #121217)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121217)',
  '--color-text-secondary': 'light-dark(#5F6070, #A7A8B8)',
  '--fill-red': 'light-dark(#BC2F2A, #FF968C)',
  '--fill-red-soft': 'light-dark(#FDECEA, #40201E)',
  '--fill-ochre': 'light-dark(#8A5700, #F0BE68)',
  '--fill-ochre-soft': 'light-dark(#FCF1DB, #382A10)',
  '--fill-off': 'light-dark(#E4E4EB, #2C2C37)',
  '--fill-usual': 'light-dark(#CFCAF4, #4A4394)',
  '--fill-tray': 'light-dark(#2E6FA8, #265C8C)',
  '--fill-tray-edge': 'light-dark(#24598A, #1C4669)',
  '--fill-bottle': 'light-dark(#D9812B, #C9762A)',
  '--fill-bottle-deep': 'light-dark(#B9641A, #A45A19)',
} as CSSProperties;

const VERDICT_INK: Record<Verdict, string> = {
  clear: 'var(--color-text-secondary)',
  watch: 'var(--fill-ochre)',
  stop: 'var(--fill-red)',
  settled: 'var(--color-text-secondary)',
};

const STACK = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 819px)';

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
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},
  headerNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  ink: (color: string) => ({color}),
  note: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- queue ----
  groupHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 6},
  groupTitle: {fontSize: 15, lineHeight: '20px'},
  list: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 58,
    paddingBlock: 8,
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
  rowName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  rowWait: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', alignSelf: 'start', paddingBlockStart: 3},
  quiet: {margin: 0, paddingInline: 20, paddingBlock: 6, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  picker: {paddingInline: 16, paddingBlockStart: 14},

  // ---- bottle ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%', minWidth: 0},
  top: {display: 'flex', alignItems: 'center', columnGap: 18, paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  drug: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.018em'},
  strength: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  about: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- quarters ----
  quarters: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, flexGrow: 1},
  quarter: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: {default: 300, [STACK]: 0},
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlock: 18,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    borderInlineEndWidth: {default: 1, ':nth-child(2n)': 0, [STACK]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  checkHead: {display: 'flex', alignItems: 'center', columnGap: 10, minHeight: 28, marginBlockEnd: 12},
  checkTitle: {fontSize: 15, lineHeight: '20px'},
  checkSays: {marginInlineStart: 'auto', fontSize: 14, lineHeight: '20px', textAlign: 'end'},
  body: {flexGrow: 1, minWidth: 0},
  settle: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBlockStart: 14, paddingBlock: 10, paddingInline: 12, borderRadius: 10, backgroundColor: 'var(--fill-red-soft)', fontSize: 14, lineHeight: '20px'},
  settleWatch: {backgroundColor: 'var(--fill-ochre-soft)'},
  settleDone: {backgroundColor: 'var(--color-accent-muted)'},
  settleWords: {flexGrow: 1, flexBasis: 180, textWrap: 'pretty'},
  settlePick: {width: {default: 212, [PHONE]: '100%'}},

  // ---- label ----
  lines: {display: 'grid', gridTemplateColumns: {default: '64px minmax(0, 0.8fr) minmax(0, 1.2fr)', [PHONE]: '56px minmax(0, 0.8fr) minmax(0, 1.1fr)'}, margin: 0, fontSize: 14, lineHeight: '20px'},
  lineHead: {paddingBlockEnd: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  cell: {paddingBlock: 11, paddingInlineEnd: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', textWrap: 'pretty'},
  cellName: {color: 'var(--color-text-secondary)'},
  written: {fontFamily: 'var(--font-family-code)', fontSize: 13},
  cellWrong: {color: 'var(--fill-red)', fontWeight: 600},

  // ---- pills ----
  pills: {display: 'grid', gridTemplateColumns: '116px minmax(0, 1fr)', columnGap: 16, alignItems: 'stretch'},
  sample: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', rowGap: 8, textAlign: 'center'},
  tray: {display: 'block', width: '100%', height: 'auto'},

  // ---- dose ----
  doseBig: {fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.018em'},
  doseUnit: {fontSize: 14, lineHeight: '20px', fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  svg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', fontFamily: 'inherit'},
  meter: {marginBlockStart: 14},

  // ---- foot ----
  foot: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 72, boxSizing: 'border-box', paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  footWords: {marginInlineEnd: 'auto', fontSize: 14, lineHeight: '20px'},
  footStop: {color: 'var(--fill-red)'},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.500 13h15c0 5-2.500 7.500-5 8h-5c-2.500-.500-5-3-5-8Z" fill="var(--color-on-accent)" />
      <path d="m15 12.500 5-7" stroke="var(--color-on-accent)" strokeWidth="2.750" strokeLinecap="round" />
    </svg>
  );
}

/** One pill centered on 0,0; \`size\` is its longest side. */
function PillArt({pill, size, hasMark}: {pill: Pill; size: number; hasMark?: boolean}) {
  const half = size / 2;
  const edge = {stroke: 'rgba(20, 20, 40, 0.28)', strokeWidth: Math.max(0.6, size / 70)};
  const text = hasMark ? (
    <text y={size * 0.055} fontSize={size * (pill.mark.length > 5 ? 0.135 : 0.17)} fontWeight="600" textAnchor="middle" fill="rgba(20, 20, 40, 0.62)">
      {pill.mark}
    </text>
  ) : null;
  if (pill.shape === 'round') {
    const radius = half * 0.86;
    return (
      <>
        <circle r={radius} fill={pill.color} {...edge} />
        <circle r={radius * 0.8} fill="#FFFFFF" opacity="0.22" />
        {text}
      </>
    );
  }
  const tall = pill.shape === 'oval' ? half * 0.54 : half * 0.4;
  return (
    <>
      <rect x={-half} y={-tall} width={size} height={tall * 2} rx={tall} fill={pill.color} {...edge} />
      {pill.other && <path d={\`M0 \${-tall}H\${half - tall}a\${tall} \${tall} 0 0 1 0 \${tall * 2}H0Z\`} fill={pill.other} />}
      <rect x={-half + tall * 0.7} y={-tall * 0.72} width={size - tall * 1.4} height={tall * 0.42} rx={tall * 0.21} fill="#FFFFFF" opacity="0.4" />
      {text}
    </>
  );
}

function Bottle({pill}: {pill: Pill}) {
  return (
    <svg width="52" height="72" viewBox="0 0 52 72" aria-hidden="true" style={{flexShrink: 0}}>
      <rect x="6" y="16" width="40" height="54" rx="6" fill="var(--fill-bottle)" />
      <g>
        {[
          [15, 62],
          [26, 63],
          [37, 62],
          [20, 55],
          [32, 55],
        ].map(([x, y]) => (
          <g key={\`\${x}-\${y}\`} transform={\`translate(\${x} \${y})\`}>
            <PillArt pill={pill} size={12} />
          </g>
        ))}
      </g>
      <rect x="6" y="16" width="40" height="54" rx="6" fill="var(--fill-bottle-deep)" opacity="0.32" />
      <rect x="6" y="26" width="40" height="24" fill="#FFFFFF" />
      <path d="M6 26v24M46 26v24" stroke="var(--fill-bottle-deep)" strokeWidth="1.500" />
      <path d="M11 32h20M11 37h28M11 42h24" stroke="#1D1D2B" strokeOpacity="0.55" strokeWidth="1.600" strokeLinecap="round" />
      <rect x="3" y="2" width="46" height="14" rx="4" fill="#F6F6F9" stroke="#C9C9D6" />
      <path d="M10 5v8M17 5v8M24 5v8M31 5v8M38 5v8M44 5v8" stroke="#C9C9D6" strokeWidth="1.500" />
      <path d="M10.500 20v46" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PillIcon({pill}: {pill: Pill}) {
  return (
    <svg width="32" height="32" viewBox="-16 -16 32 32" aria-hidden="true">
      <g transform={pill.shape === 'round' ? undefined : 'rotate(-28)'}>
        <PillArt pill={pill} size={28} />
      </g>
    </svg>
  );
}

function Sign({verdict}: {verdict: Verdict}) {
  const label = {clear: 'Clear', watch: 'Watch', stop: 'Problem', settled: 'Settled'}[verdict];
  const isGood = verdict === 'clear' || verdict === 'settled';
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label={label} style={{flexShrink: 0}}>
      <circle cx="10" cy="10" r="9" fill={isGood ? 'var(--color-accent)' : VERDICT_INK[verdict]} />
      <path d={isGood ? 'm6 10.300 2.700 2.700 5.300-5.700' : 'M10 5.500v5.300M10 14v.100'} fill="none" stroke={isGood ? 'var(--color-on-accent)' : 'var(--color-background-body)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const TRAY_SHOWN = 30;

/** The counting tray: thirty pills at a time, nudged so they look poured. */
function Tray({script, isRefilled}: {script: Script; isRefilled: boolean}) {
  const strays = isRefilled ? undefined : script.strays;
  const spots = Array.from({length: TRAY_SHOWN}, (_, i) => ({
    x: 26 + (i % 10) * 34.6 + Math.sin(i * 7.3) * 3.4,
    y: 30 + Math.floor(i / 10) * 40 + Math.cos(i * 4.1) * 4,
    turn: Math.round(Math.sin(i * 2.7) * 70),
  }));
  return (
    <svg viewBox="0 0 364 140" role="img" aria-label={strays ? \`Tray of pills, \${strays.at.length} look different\` : 'Tray of matching pills'} {...stylex.props(s.tray)}>
      <rect x="1" y="1" width="362" height="138" rx="10" fill="var(--fill-tray)" stroke="var(--fill-tray-edge)" strokeWidth="2" />
      <path d="M6 128h352" stroke="var(--fill-tray-edge)" strokeWidth="5" />
      {spots.map((spot, i) => {
        const isStray = strays !== undefined && strays.at.includes(i);
        return (
          <g key={i} transform={\`translate(\${spot.x} \${spot.y})\`}>
            {isStray && <circle r="18" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 3" />}
            <g transform={\`rotate(\${spot.turn})\`}>
              <ellipse cx="1" cy="2.500" rx="12" ry="8" fill="#0B2236" opacity="0.22" />
              <PillArt pill={isStray ? strays.pill : script.pill} size={27} />
            </g>
          </g>
        );
      })}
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

/** Drawings with words in them are drawn at their real width, so text never shrinks. */
function Measured({height, children}: {height: number; children: (width: number) => ReactNode}) {
  const [attach, width] = useWidth();
  return (
    <div ref={attach} style={{height}}>
      {width > 0 && children(width)}
    </div>
  );
}

function DoseMeter({script, width}: {script: Script; width: number}) {
  const {amount, low, high, unit} = script.dose;
  const max = Math.max(high * 1.3, amount * 1.12);
  const x = (value: number) => (value / max) * width;
  const isOver = amount > high;
  return (
    <svg viewBox={\`0 0 \${width} 74\`} role="img" aria-label={\`\${amount} \${unit} a day; usual is \${low} to \${high}\`} {...stylex.props(s.svg)}>
      <defs>
        <pattern id="over" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="var(--fill-red-soft)" />
          <rect width="2" height="7" fill="var(--fill-red)" opacity="0.5" />
        </pattern>
      </defs>
      <rect x="0" y="26" width={width} height="16" rx="8" fill="var(--fill-off)" />
      <rect x={x(low)} y="26" width={x(high) - x(low)} height="16" fill="var(--fill-usual)" />
      <path d={\`M\${x(high)} 26H\${width - 8}a8 8 0 0 1 0 16H\${x(high)}Z\`} fill="url(#over)" />
      {[low, high].map(value => (
        <g key={value}>
          <path d={\`M\${x(value)} 24v22\`} stroke="var(--color-text-secondary)" strokeWidth="1.250" />
          <text x={x(value)} y="63" fontSize="13" textAnchor="middle" fill="var(--color-text-secondary)">
            {value.toLocaleString('en-US')}
          </text>
        </g>
      ))}
      <path d={\`M\${x(amount)} 22v24\`} stroke={isOver ? 'var(--fill-red)' : 'var(--color-text-primary)'} strokeWidth="3" strokeLinecap="round" />
      <path d={\`m\${x(amount) - 7} 8h14l-7 10Z\`} fill={isOver ? 'var(--fill-red)' : 'var(--color-text-primary)'} />
    </svg>
  );
}

const MIX_STEP = 36;

/** The new medicine on top; an arc drops to anything it doesn't get along with. */
function MixArcs({script, width}: {script: Script; width: number}) {
  const rows = [{name: script.drug, risk: 0 as const}, ...script.others];
  const step = MIX_STEP;
  const height = rows.length * step;
  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label={script.others.map(one => \`\${one.name}: \${one.risk === 2 ? 'do not mix' : one.risk === 1 ? 'watch' : 'fine'}\`).join(', ')} {...stylex.props(s.svg)}>
      {script.others.map((one, i) => {
        const y1 = step / 2;
        const y2 = step / 2 + (i + 1) * step;
        const bend = 16 + (i + 1) * 13;
        const color = one.risk === 2 ? 'var(--fill-red)' : one.risk === 1 ? 'var(--fill-ochre)' : 'var(--color-border-emphasized)';
        return <path key={one.name} d={\`M66 \${y1}C\${66 - bend * 1.33} \${y1} \${66 - bend * 1.33} \${y2} 66 \${y2}\`} fill="none" stroke={color} strokeWidth={one.risk === 2 ? 4 : one.risk === 1 ? 2.75 : 1.25} />;
      })}
      {rows.map((one, i) => {
        const y = step / 2 + i * step;
        const color = one.risk === 2 ? 'var(--fill-red)' : one.risk === 1 ? 'var(--fill-ochre)' : i === 0 ? 'var(--color-text-primary)' : 'var(--color-border-emphasized)';
        return (
          <g key={one.name}>
            <circle cx="66" cy={y} r="6" fill={i === 0 || one.risk > 0 ? color : 'var(--color-background-body)'} stroke={color} strokeWidth="1.500" />
            <text x="84" y={y + 5} fontSize="14" fontWeight={i === 0 || one.risk > 0 ? 600 : 400} fill="var(--color-text-primary)">
              {one.name}
            </text>
            <text x={width} y={y + 5} fontSize="14" textAnchor="end" fill={one.risk > 0 ? color : 'var(--color-text-secondary)'} fontWeight={one.risk > 0 ? 600 : 400}>
              {i === 0 ? 'New' : ['Fine together', 'Watch', 'Don’t mix'][one.risk]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ============= CHECK =============

interface CheckProps {
  title: string;
  verdict: Verdict;
  says: string;
  children: ReactNode;
  foot?: ReactNode;
}

function Check({title, verdict, says, children, foot}: CheckProps) {
  return (
    <section aria-label={title} {...stylex.props(s.quarter)}>
      <div {...stylex.props(s.checkHead)}>
        <Sign verdict={verdict} />
        <Heading level={3} xstyle={s.checkTitle}>
          {title}
        </Heading>
        <span {...stylex.props(s.checkSays, s.ink(VERDICT_INK[verdict]))}>{says}</span>
      </div>
      <div {...stylex.props(s.body)}>{children}</div>
      {foot}
    </section>
  );
}

interface SettleProps {
  verdict: Verdict;
  words: string;
  done?: string;
  isLocked: boolean;
  action: ReactNode;
  onUndo: () => void;
}

function Settle({verdict, words, done, isLocked, action, onUndo}: SettleProps) {
  if (verdict === 'clear') return null;
  return (
    <div {...stylex.props(s.settle, verdict === 'watch' && s.settleWatch, done !== undefined && s.settleDone)} aria-live="polite">
      <span {...stylex.props(s.settleWords)}>{done ?? words}</span>
      {!isLocked && (done === undefined ? action : <Button label="Undo" variant="ghost" size="sm" onClick={onUndo} />)}
    </div>
  );
}

// ============= PAGE =============

const FRESH: Record<string, Progress> = Object.fromEntries(SCRIPTS.map(one => [one.id, {status: 'waiting', settled: {}}]));

export default function PharmacyVerificationQueue() {
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [progress, setProgress] = useState(FRESH);
  const [selectedId, setSelectedId] = useState('s1');

  const script = SCRIPTS.find(one => one.id === selectedId)!;
  const mine = progress[selectedId];
  const labelV = verdictOf(script, mine, 'label');
  const pillsV = verdictOf(script, mine, 'pills');
  const doseV = verdictOf(script, mine, 'dose');
  const mixV = verdictOf(script, mine, 'mix');
  const open = [labelV, pillsV, doseV, mixV].filter(one => one === 'stop' || one === 'watch').length;
  const isLocked = mine.status === 'done';
  const inStatus = (status: Status) => SCRIPTS.filter(one => progress[one.id].status === status);
  const doneCount = 41 + inStatus('done').length;

  const change = (patch: Partial<Progress>) => setProgress(all => ({...all, [selectedId]: {...all[selectedId], ...patch}}));
  const settle = (check: CheckId, words: string | undefined) => change({settled: {...mine.settled, [check]: words}, status: mine.status === 'held' ? 'waiting' : mine.status});
  const finish = (status: Status) => {
    change({status});
    const next = SCRIPTS.find(one => one.id !== selectedId && progress[one.id].status === 'waiting');
    if (status !== 'waiting' && next) setSelectedId(next.id);
  };
  const hasLeft = open > 0 && !isLocked;
  const canVerify = open === 0 && !isLocked;

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || target.closest('input, textarea, [role="listbox"], [role="combobox"]')) return;
      if (event.key === 'v' && canVerify) finish('done');
      if (event.key === 'h' && mine.status === 'waiting') finish('held');
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  const isFixed = Boolean(mine.settled.label);
  const worst = script.others.find(one => one.risk === 2) ?? script.others.find(one => one.risk === 1);

  const callPicker = (check: CheckId, choices: string[]) => (
    <div {...stylex.props(s.settlePick)}>
      <Selector label="What did you do?" isLabelHidden placeholder="What did you do?" size="sm" width="100%" value={undefined} onChange={value => settle(check, \`\${value}.\`)} options={choices.map(one => ({value: one, label: one}))} />
    </div>
  );

  const rows = (group: Script[]) => (
    <ul {...stylex.props(s.list)}>
      {group.map(one => {
        const its = progress[one.id];
        return (
          <li key={one.id}>
            <button type="button" aria-current={one.id === selectedId || undefined} onClick={() => setSelectedId(one.id)} {...stylex.props(s.row, one.id === selectedId && s.rowOn)}>
              <PillIcon pill={one.pill} />
              <span>
                <span {...stylex.props(s.rowName)}>{one.patient}</span>
                <span {...stylex.props(s.rowNote)}>
                  {one.drug} {one.strength}
                </span>
              </span>
              {its.status === 'waiting' && <span {...stylex.props(s.rowWait, one.waited >= 15 && s.ink('var(--fill-ochre)'))}>{one.waited} min</span>}
            </button>
          </li>
        );
      })}
    </ul>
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
                Final check
              </Heading>
              <span {...stylex.props(s.headerNote)} aria-live="polite">
                {doneCount} done today
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={280} padding={0} label="Prescriptions">
              <div {...stylex.props(s.groupHead)}>
                <Heading level={2} xstyle={s.groupTitle}>
                  Waiting
                </Heading>
                <span {...stylex.props(s.note)}>{inStatus('waiting').length}</span>
              </div>
              {inStatus('waiting').length > 0 ? rows(inStatus('waiting')) : <p {...stylex.props(s.quiet)}>Nobody is waiting.</p>}
              {inStatus('held').length > 0 && (
                <>
                  <div {...stylex.props(s.groupHead)}>
                    <Heading level={2} xstyle={s.groupTitle}>
                      On hold
                    </Heading>
                    <span {...stylex.props(s.note)}>{inStatus('held').length}</span>
                  </div>
                  {rows(inStatus('held'))}
                </>
              )}
              {inStatus('done').length > 0 && (
                <>
                  <div {...stylex.props(s.groupHead)}>
                    <Heading level={2} xstyle={s.groupTitle}>
                      Verified
                    </Heading>
                    <span {...stylex.props(s.note)}>{inStatus('done').length}</span>
                  </div>
                  {rows(inStatus('done'))}
                </>
              )}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Prescription">
            <div {...stylex.props(s.center)}>
              {isPhone && (
                <div {...stylex.props(s.picker)}>
                  <Selector
                    label="Prescription"
                    isLabelHidden
                    width="100%"
                    value={selectedId}
                    onChange={setSelectedId}
                    options={SCRIPTS.map(one => ({value: one.id, label: \`\${one.patient}, \${{waiting: \`\${one.waited} min\`, held: 'on hold', done: 'verified'}[progress[one.id].status]}\`}))}
                  />
                </div>
              )}
              <div {...stylex.props(s.top)}>
                <Bottle pill={script.pill} />
                <div>
                  <Heading level={2} xstyle={s.drug}>
                    {script.drug} <span {...stylex.props(s.strength)}>{script.strength}</span>
                  </Heading>
                  <p {...stylex.props(s.about)}>
                    {script.patient}, {script.about}
                  </p>
                </div>
              </div>
              <div {...stylex.props(s.quarters)}>
                <Check
                  title="Label"
                  verdict={labelV}
                  says={labelV === 'stop' ? 'Doesn’t match' : isFixed ? 'Fixed' : 'Matches'}
                  foot={
                    <Settle
                      verdict={labelV}
                      words="The label says 2 times a day. The doctor wrote 3."
                      done={mine.settled.label}
                      isLocked={isLocked}
                      action={<Button label="Print a new label" variant="primary" size="sm" onClick={() => settle('label', 'New label printed.')} />}
                      onUndo={() => settle('label', undefined)}
                    />
                  }
                >
                  <div {...stylex.props(s.lines)}>
                    <span {...stylex.props(s.lineHead)} />
                    <span {...stylex.props(s.lineHead)}>Doctor wrote</span>
                    <span {...stylex.props(s.lineHead)}>Label says</span>
                    {script.lines.map(line => {
                      const isWrong = line.fix !== undefined && !isFixed;
                      return [
                        <span key={\`\${line.name}-n\`} {...stylex.props(s.cell, s.cellName)}>
                          {line.name}
                        </span>,
                        <span key={\`\${line.name}-w\`} {...stylex.props(s.cell, s.written)}>
                          {line.written}
                        </span>,
                        <span key={\`\${line.name}-l\`} {...stylex.props(s.cell, isWrong && s.cellWrong)}>
                          {isFixed && line.fix ? line.fix : line.label}
                        </span>,
                      ];
                    })}
                  </div>
                </Check>

                <Check
                  title="Pills"
                  verdict={pillsV}
                  says={pillsV === 'stop' ? \`\${script.strays?.at.length} look different\` : \`\${script.count} counted\`}
                  foot={
                    <Settle
                      verdict={pillsV}
                      words={\`Yellow ones are marked \${script.strays?.pill.mark}, twice the strength.\`}
                      done={mine.settled.pills}
                      isLocked={isLocked}
                      action={<Button label="Refill the tray" variant="primary" size="sm" onClick={() => settle('pills', 'Tray emptied and refilled.')} />}
                      onUndo={() => settle('pills', undefined)}
                    />
                  }
                >
                  <div {...stylex.props(s.pills)}>
                    <div {...stylex.props(s.sample)}>
                      <svg width="104" height="92" viewBox="-52 -46 104 92" role="img" aria-label={\`Should look like this, marked \${script.pill.mark}\`}>
                        <PillArt pill={script.pill} size={96} hasMark />
                      </svg>
                      <span {...stylex.props(s.note)}>The right pill</span>
                    </div>
                    <Tray script={script} isRefilled={Boolean(mine.settled.pills)} />
                  </div>
                </Check>

                <Check
                  title="Dose"
                  verdict={doseV}
                  says={doseV === 'stop' ? 'Over the limit' : mine.settled.dose ? 'Settled' : 'In the usual range'}
                  foot={
                    <Settle
                      verdict={doseV}
                      words={\`\${(script.dose.amount - script.dose.high).toLocaleString('en-US')} \${script.dose.unit} over the most anyone should take in a day.\`}
                      done={mine.settled.dose}
                      isLocked={isLocked}
                      action={callPicker('dose', CALLS.slice(0, 2))}
                      onUndo={() => settle('dose', undefined)}
                    />
                  }
                >
                  <span {...stylex.props(s.doseBig)}>
                    {script.dose.amount.toLocaleString('en-US')} {script.dose.unit} <span {...stylex.props(s.doseUnit)}>a day, {script.dose.words}</span>
                  </span>
                  <div {...stylex.props(s.meter)}>
                    <Measured height={74}>{width => <DoseMeter script={script} width={width} />}</Measured>
                  </div>
                </Check>

                <Check
                  title="Other medicine"
                  verdict={mixV}
                  says={mixV === 'stop' ? 'Don’t mix' : mixV === 'watch' ? 'Watch' : mine.settled.mix ? 'Settled' : 'Fine together'}
                  foot={<Settle verdict={mixV} words={worst?.why ?? ''} done={mine.settled.mix} isLocked={isLocked} action={mixV === 'watch' ? <Button label="Blood test asked for" variant="secondary" size="sm" onClick={() => settle('mix', 'Blood test asked for.')} /> : callPicker('mix', CALLS)} onUndo={() => settle('mix', undefined)} />}
                >
                  <Measured height={(script.others.length + 1) * MIX_STEP}>{width => <MixArcs script={script} width={width} />}</Measured>
                </Check>
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <div {...stylex.props(s.foot)}>
            <span {...stylex.props(s.footWords, hasLeft && s.footStop)} aria-live="polite">
              {isLocked ? 'Verified by J. Tan' : open > 0 ? \`\${open} \${open === 1 ? 'thing' : 'things'} to settle first\` : 'All four are clear'}
            </span>
            {isLocked ? (
              <Button label="Open again" variant="secondary" size="lg" onClick={() => finish('waiting')} />
            ) : (
              <>
                <Button label={mine.status === 'held' ? 'Take off hold' : 'Hold'} variant="secondary" size="lg" endContent={mine.status === 'held' || isPhone ? undefined : <Kbd keys="H" />} onClick={() => finish(mine.status === 'held' ? 'waiting' : 'held')} />
                <Button label="Verify" variant="primary" size="lg" width={isPhone ? undefined : 148} endContent={isPhone || !canVerify ? undefined : <Kbd keys="V" />} isDisabled={!canVerify} onClick={() => finish('done')} />
              </>
            )}
          </div>
        }
      />
    </div>
  );
}
`;export{e as default};