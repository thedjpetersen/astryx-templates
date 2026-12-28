var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Claims Adjudication Workbench: decide what a health plan pays on a held claim.
 *
 * Frame: LayoutHeader (mark, examiner's queue total) | LayoutPanel start 272:
 * held claims | LayoutContent: the claim, a flow drawing of where every billed
 * dollar goes, and the service lines with a pay or deny choice on each |
 * LayoutPanel end 332: coverage checks, money set aside, how this clinic
 * compares, and the approve button.
 *
 * One pure function, settle(), turns lines plus decisions plus the policy into
 * money. The flow, the table, the reserve bar and the queue all read from it.
 *
 * Responsive contract:
 * - >=1200px: three columns.
 * - 1080 to 1199px: the checks move under the lines.
 * - <1080px: the queue opens from a header button.
 * - <760px: each service line stacks its figures under its name.
 *
 * Container policy: rows and rules, no cards.
 *
 * Color policy: blue for what the plan pays, ochre for the member, brick for
 * not covered, gray for the contract discount. Each is always named.
 *
 * Fixture policy: invented people, clinics and prices; service codes are real.
 */

import {useCallback, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, CircleAlertIcon, InboxIcon, UndoIcon} from 'lucide-react';

// ============= CLAIMS =============

type Choice = 'pay' | 'deny';
type Outcome = 'held' | 'paid' | 'referred';

interface Line {
  id: string;
  code: string;
  name: string;
  short: string;
  billed: number;
  allowed: number;
  /** Something to settle before this line can be paid. */
  flag?: string;
}

interface Check {
  id: string;
  name: string;
  note: string;
  /** Set when the check fails until someone acts. */
  fix?: {label: string; done: string};
}

interface Claim {
  id: string;
  member: string;
  care: string;
  clinic: string;
  date: string;
  daysHeld: number;
  why: string;
  deductibleLeft: number;
  coinsurance: number;
  copay: number;
  reserve: number;
  lines: Line[];
  checks: Check[];
  pattern: {what: string; mine: number; others: number[]};
}

const PEERS = [4, 6, 7, 8, 8, 9, 10, 11, 11, 12, 13, 14, 15, 17, 19];

const CLAIMS: Claim[] = [
  {
    id: 'CLM-2481',
    member: 'Rosalind Okafor',
    care: 'Knee arthroscopy',
    clinic: 'Lakeview Orthopedic',
    date: 'Jun 11',
    daysHeld: 12,
    why: 'Two knee procedures, same day',
    deductibleLeft: 420,
    coinsurance: 0.2,
    copay: 0,
    reserve: 4000,
    lines: [
      {
        id: 'a',
        code: '29881',
        name: 'Knee arthroscopy, torn meniscus trimmed',
        short: 'Arthroscopy',
        billed: 4850,
        allowed: 2310,
      },
      {
        id: 'b',
        code: '29877',
        name: 'Cartilage smoothing, same knee',
        short: 'Smoothing',
        billed: 2400,
        allowed: 1180,
        flag: 'Same knee, same day. The arthroscopy fee normally includes this.',
      },
      {
        id: 'c',
        code: '01400',
        name: 'Anesthesia, 84 minutes',
        short: 'Anesthesia',
        billed: 1120,
        allowed: 640,
      },
      {
        id: 'd',
        code: '73721',
        name: 'MRI of the knee, no dye',
        short: 'Knee MRI',
        billed: 980,
        allowed: 445,
      },
    ],
    checks: [
      {id: 'active', name: 'Policy active', note: 'Since January 1'},
      {id: 'network', name: 'Clinic in network', note: 'Contract ends 2027'},
      {
        id: 'auth',
        name: 'Approved in advance',
        note: 'Letter names 29881 only',
        fix: {label: 'Accept for this visit', done: 'Accepted for the whole visit'},
      },
      {id: 'other', name: 'No other insurance', note: 'Confirmed May 30'},
      {id: 'time', name: 'Filed on time', note: '9 days after the visit'},
    ],
    pattern: {what: 'Knee cases that also bill for smoothing', mine: 61, others: PEERS},
  },
  {
    id: 'CLM-2477',
    member: 'Teodor Lindqvist',
    care: 'Emergency visit',
    clinic: 'Harbor General',
    date: 'Jun 14',
    daysHeld: 9,
    why: 'Highest visit level billed',
    deductibleLeft: 0,
    coinsurance: 0.1,
    copay: 250,
    reserve: 1500,
    lines: [
      {
        id: 'a',
        code: '99285',
        name: 'Emergency visit, highest level',
        short: 'ER visit',
        billed: 1890,
        allowed: 720,
        flag: 'Notes describe a sprained wrist. That usually supports level 3.',
      },
      {
        id: 'b',
        code: '73110',
        name: 'Wrist X-ray, three views',
        short: 'Wrist X-ray',
        billed: 340,
        allowed: 88,
      },
      {id: 'c', code: '29125', name: 'Forearm splint', short: 'Splint', billed: 410, allowed: 132},
    ],
    checks: [
      {id: 'active', name: 'Policy active', note: 'Since March 1'},
      {id: 'network', name: 'Clinic in network', note: 'Emergency care always counts'},
      {id: 'auth', name: 'Approved in advance', note: 'Not needed for emergencies'},
      {id: 'other', name: 'No other insurance', note: 'Confirmed April 2'},
      {id: 'time', name: 'Filed on time', note: '6 days after the visit'},
    ],
    pattern: {
      what: 'Emergency visits billed at the top level',
      mine: 34,
      others: [12, 14, 15, 17, 18, 19, 21, 22, 22, 24, 25, 27, 29, 31, 38],
    },
  },
  {
    id: 'CLM-2470',
    member: 'Amara Nwosu',
    care: 'Physical therapy, 6 visits',
    clinic: 'Stride Rehab',
    date: 'Jun 2',
    daysHeld: 21,
    why: 'Approval ran out',
    deductibleLeft: 160,
    coinsurance: 0.2,
    copay: 0,
    reserve: 700,
    lines: [
      {
        id: 'a',
        code: '97110',
        name: 'Guided exercise, 6 visits',
        short: 'Exercise',
        billed: 780,
        allowed: 408,
      },
      {
        id: 'b',
        code: '97140',
        name: 'Hands-on therapy, 6 visits',
        short: 'Hands-on',
        billed: 660,
        allowed: 342,
      },
      {
        id: 'c',
        code: '97035',
        name: 'Ultrasound, 2 visits',
        short: 'Ultrasound',
        billed: 150,
        allowed: 46,
      },
    ],
    checks: [
      {id: 'active', name: 'Policy active', note: 'Since January 1'},
      {id: 'network', name: 'Clinic in network', note: 'Contract ends 2028'},
      {
        id: 'auth',
        name: 'Approved in advance',
        note: 'Covered 4 visits of 6',
        fix: {label: 'Extend to 6 visits', done: 'Extended to 6 visits'},
      },
      {id: 'other', name: 'No other insurance', note: 'Confirmed January 8'},
      {id: 'time', name: 'Filed on time', note: '11 days after the last visit'},
    ],
    pattern: {
      what: 'Members who go past 12 visits',
      mine: 18,
      others: [9, 11, 12, 14, 15, 16, 17, 18, 20, 21, 23, 24, 26, 28, 33],
    },
  },
  {
    id: 'CLM-2466',
    member: 'Joon-ho Baek',
    care: 'Sleep study',
    clinic: 'Northside Sleep Lab',
    date: 'May 28',
    daysHeld: 26,
    why: 'Spouse has a second plan',
    deductibleLeft: 0,
    coinsurance: 0.2,
    copay: 40,
    reserve: 900,
    lines: [
      {
        id: 'a',
        code: '95810',
        name: 'Overnight sleep study in the lab',
        short: 'Sleep study',
        billed: 2650,
        allowed: 806,
      },
      {
        id: 'b',
        code: '99204',
        name: 'New patient visit, 45 minutes',
        short: 'Visit',
        billed: 420,
        allowed: 168,
      },
    ],
    checks: [
      {id: 'active', name: 'Policy active', note: 'Since January 1'},
      {id: 'network', name: 'Clinic in network', note: 'Contract ends 2027'},
      {id: 'auth', name: 'Approved in advance', note: 'Letter covers both lines'},
      {
        id: 'other',
        name: 'No other insurance',
        note: 'Spouse added a plan May 1',
        fix: {label: 'Confirm we pay first', done: 'We pay first, confirmed'},
      },
      {id: 'time', name: 'Filed on time', note: '5 days after the study'},
    ],
    pattern: {
      what: 'Studies done in the lab, not at home',
      mine: 44,
      others: [28, 31, 35, 37, 39, 41, 42, 43, 45, 47, 49, 52, 55, 58, 63],
    },
  },
  {
    id: 'CLM-2459',
    member: 'Priscilla Vance',
    care: 'Skin biopsy',
    clinic: 'Marsh & Lowe Dermatology',
    date: 'Jun 18',
    daysHeld: 4,
    why: 'Mole removal may be cosmetic',
    deductibleLeft: 75,
    coinsurance: 0.2,
    copay: 0,
    reserve: 450,
    lines: [
      {
        id: 'a',
        code: '11102',
        name: 'Skin biopsy, one spot',
        short: 'Biopsy',
        billed: 310,
        allowed: 124,
      },
      {
        id: 'b',
        code: '88305',
        name: 'Lab reading of the sample',
        short: 'Lab reading',
        billed: 240,
        allowed: 71,
      },
      {
        id: 'c',
        code: '11200',
        name: 'Skin tags removed, 9 of them',
        short: 'Skin tags',
        billed: 285,
        allowed: 96,
        flag: 'No symptoms in the notes. Cosmetic work is not covered.',
      },
    ],
    checks: [
      {id: 'active', name: 'Policy active', note: 'Since February 1'},
      {id: 'network', name: 'Clinic in network', note: 'Contract ends 2026'},
      {id: 'auth', name: 'Approved in advance', note: 'Not needed under $500'},
      {id: 'other', name: 'No other insurance', note: 'Confirmed February 3'},
      {id: 'time', name: 'Filed on time', note: '2 days after the visit'},
    ],
    pattern: {
      what: 'Biopsies that also bill for skin tags',
      mine: 13,
      others: [5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 21, 24],
    },
  },
];

// ============= MONEY =============

type Place = 'plan' | 'member' | 'discount' | 'denied';

const PLACES: Place[] = ['plan', 'member', 'discount', 'denied'];
const PLACE_WORD: Record<Place, string> = {
  plan: 'Plan pays',
  member: 'Member owes',
  discount: 'Contract discount',
  denied: 'Not covered',
};
const PLACE_INK: Record<Place, string> = {
  plan: 'var(--color-accent)',
  member: 'var(--clm-member)',
  discount: 'var(--clm-discount)',
  denied: 'var(--clm-denied)',
};

type Split = Record<Place, number>;

interface Settled {
  lines: {line: Line; split: Split}[];
  total: Split;
  billed: number;
  copay: number;
  deductible: number;
  coinsurance: number;
}

/** Copay comes off first, then the deductible, then the member's share of the rest. */
function settle(claim: Claim, choices: Record<string, Choice>): Settled {
  let copayLeft = claim.copay;
  let deductibleLeft = claim.deductibleLeft;
  const found: Settled = {
    lines: [],
    total: {plan: 0, member: 0, discount: 0, denied: 0},
    billed: 0,
    copay: 0,
    deductible: 0,
    coinsurance: 0,
  };
  for (const line of claim.lines) {
    const split: Split = {plan: 0, member: 0, discount: 0, denied: 0};
    if (choices[line.id] === 'deny') {
      split.denied = line.billed;
    } else {
      const copay = Math.min(copayLeft, line.allowed);
      const deductible = Math.min(deductibleLeft, line.allowed - copay);
      const share = Math.round((line.allowed - copay - deductible) * claim.coinsurance * 100) / 100;
      copayLeft -= copay;
      deductibleLeft -= deductible;
      split.discount = line.billed - line.allowed;
      split.member = copay + deductible + share;
      split.plan = line.allowed - split.member;
      found.copay += copay;
      found.deductible += deductible;
      found.coinsurance += share;
    }
    for (const place of PLACES) found.total[place] += split[place];
    found.billed += line.billed;
    found.lines.push({line, split});
  }
  return found;
}

function dollars(value: number): string {
  return \`$\${value.toLocaleString('en-US', {minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2})}\`;
}

function whole(value: number): string {
  return \`$\${Math.round(value).toLocaleString('en-US')}\`;
}

/** The sentence under "Member owes". */
function memberParts(settled: Settled, claim: Claim): string {
  const parts = [
    settled.copay > 0 && \`\${dollars(settled.copay)} copay\`,
    settled.deductible > 0 && \`\${dollars(settled.deductible)} deductible\`,
    settled.coinsurance > 0 &&
      \`\${dollars(settled.coinsurance)} as their \${claim.coinsurance * 100}% share\`,
  ].filter(Boolean) as string[];
  if (parts.length === 0) return 'nothing, because every line is denied.';
  return parts.length === 1
    ? parts[0]
    : \`\${parts.slice(0, -1).join(', ')} and \${parts[parts.length - 1]}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1F5FA8, #8DBDF2)',
  '--color-text-accent': 'light-dark(#1F5FA8, #8DBDF2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0A2036)',
  '--color-accent-muted': 'light-dark(#EAF1F9, #182838)',
  '--color-background-body': 'light-dark(#FFFFFF, #131517)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131517)',
  '--color-text-secondary': 'light-dark(#5A646D, #A5ADB5)',
  '--clm-member': 'light-dark(#CF8A17, #E9B14D)',
  '--clm-denied': 'light-dark(#B4432F, #EC8570)',
  '--clm-discount': 'light-dark(#AEB6BE, #59626B)',
  '--clm-flag': 'light-dark(#FFF5E2, #2C2415)',
  '--clm-flag-ink': 'light-dark(#8A5400, #F0BE66)',
  '--clm-good': 'light-dark(#26774A, #7CCB9B)',
  '--clm-track': 'light-dark(#E9ECEF, #2A2F34)',
} as CSSProperties;

const NO_END = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 759px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {fontSize: 16, lineHeight: '20px', fontWeight: 600},
  headerNote: {
    marginInlineStart: 'auto',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- queue ----
  drawerHead: {paddingBlock: 14, paddingInlineStart: 20, paddingInlineEnd: 12},
  queue: {margin: 0, padding: 8, listStyle: 'none', display: 'grid', gap: 2},
  queueRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    rowGap: 1,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  queueOn: {backgroundColor: 'var(--color-accent-muted)'},
  queueWhy: {
    gridColumn: '1 / -1',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  queueDone: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    color: 'var(--clm-good)',
    fontWeight: 500,
  },
  queueSent: {color: 'var(--clm-flag-ink)', fontWeight: 500},

  // ---- claim ----
  main: {
    maxWidth: 940,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 24, [PHONE]: 18},
    boxSizing: 'border-box',
  },
  claimHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 24,
    rowGap: 8,
  },
  title: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.015em'},
  billed: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  flow: {marginBlockStart: {default: 20, [PHONE]: 14}},
  svg: {display: 'block', width: '100%', overflow: 'visible', fontFamily: 'inherit'},
  ribbon: {
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },

  // ---- lines ----
  lines: {marginBlockStart: 24, marginInline: -12},
  lineHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: 'minmax(0, 1fr) 72px 72px 72px 72px 132px',
    columnGap: 12,
    paddingInline: 12,
    paddingBlockEnd: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  end: {textAlign: 'end'},
  line: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    borderRadius: 0,
  },
  lineOn: {backgroundColor: 'var(--color-overlay-hover)'},
  lineRow: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 72px 72px 72px 72px 132px',
      [PHONE]: 'minmax(0, 1fr) 132px',
    },
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
    paddingInline: 12,
    paddingBlock: 11,
    fontSize: 14,
    lineHeight: '20px',
  },
  lineName: {display: 'block', textWrap: 'pretty'},
  figure: {display: {default: 'block', [PHONE]: 'none'}, textAlign: 'end'},
  figureFaint: {color: 'var(--color-text-secondary)'},
  figureStruck: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  figurePlan: {fontWeight: 600},
  figuresPhone: {
    display: {default: 'none', [PHONE]: 'block'},
    gridColumn: '1 / -1',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  choice: {justifySelf: 'end'},
  flag: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginInline: 12,
    marginBlockEnd: 12,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--clm-flag)',
    fontSize: 14,
    lineHeight: '20px',
  },
  flagIcon: {display: 'flex', color: 'var(--clm-flag-ink)'},
  flagText: {flexGrow: 1, flexBasis: 220, minWidth: 0, textWrap: 'pretty'},
  totals: {borderTopColor: 'var(--color-border-emphasized)', fontWeight: 600},

  // ---- checks ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: {default: '100%', [NO_END]: 0},
    boxSizing: 'border-box',
    borderTopWidth: {default: 0, [NO_END]: 1},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  sideBody: {
    display: 'grid',
    alignContent: 'start',
    gap: 26,
    gridTemplateColumns: 'minmax(0, 1fr)',
    paddingInline: {default: 24, [NO_END]: 32, [PHONE]: 16},
    paddingBlock: 22,
    flexGrow: 1,
  },
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  checks: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  check: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    columnGap: 10,
    paddingBlock: 6,
    fontSize: 14,
    lineHeight: '20px',
  },
  checkGood: {display: 'flex', paddingBlockStart: 2, color: 'var(--clm-good)'},
  checkBad: {display: 'flex', paddingBlockStart: 2, color: 'var(--clm-flag-ink)'},
  checkFix: {marginBlockStart: 8, marginBlockEnd: 4},
  bar: {
    position: 'relative',
    height: 10,
    marginBlockStart: 12,
    marginBlockEnd: 8,
    borderRadius: 5,
    backgroundColor: 'var(--clm-track)',
  },
  barFill: (width: string) => ({width}),
  barInk: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 5,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  barOver: {backgroundColor: 'var(--clm-denied)'},
  raise: {marginBlockStart: 8},
  strip: {
    display: 'block',
    width: '100%',
    marginBlockStart: 10,
    overflow: 'visible',
    fontFamily: 'inherit',
  },
  decide: {
    position: {default: 'sticky', [NO_END]: 'static'},
    insetBlockEnd: 0,
    display: 'grid',
    gap: 8,
    paddingInline: {default: 24, [NO_END]: 32, [PHONE]: 16},
    paddingBlock: 16,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  verdict: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 8.500c5 0 5 5.500 14 5.500M7 14h14M7 19.500c5 0 5-5.500 14-5.500"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries =>
      setWidth(Math.floor(entries[0].contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

/** Tops for a column of blocks, each with room for its two-line label. */
function stack(sizes: number[], room: number, height: number): number[] {
  const slots = sizes.map(size => Math.max(size + 14, room));
  let top = (height - slots.reduce((sum, slot) => sum + slot, 0)) / 2;
  return sizes.map((size, i) => {
    const at = top + (slots[i] - size) / 2;
    top += slots[i];
    return at;
  });
}

interface FlowProps {
  settled: Settled;
  activeId: string;
  onHover: (id: string) => void;
}

function MoneyFlow({settled, activeId, onHover}: FlowProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const startCol = isTight ? 94 : 132;
  const endCol = isTight ? 116 : 146;
  const height = isTight ? 280 : 300;
  const scale = (height - 90) / settled.billed;
  const places = PLACES.filter(place => settled.total[place] > 0);
  const lineTops = stack(
    settled.lines.map(({line}) => line.billed * scale),
    42,
    height,
  );
  const placeTops = stack(
    places.map(place => settled.total[place] * scale),
    46,
    height,
  );
  const x1 = startCol + 8;
  const x2 = width - endCol - 8;
  const mid = (x1 + x2) / 2;
  const filled = places.map(() => 0);

  return (
    <div ref={attach} {...stylex.props(s.flow)} style={{height}}>
      {width > 0 && (
        <svg
          height={height}
          viewBox={\`0 0 \${width} \${height}\`}
          {...stylex.props(s.svg)}
          role="img"
          aria-label={\`Of \${dollars(settled.billed)} billed, \${places.map(place => \`\${PLACE_WORD[place].toLowerCase()} \${dollars(settled.total[place])}\`).join(', ')}\`}>
          {settled.lines.map(({line, split}, i) => {
            let used = 0;
            return (
              <g
                key={line.id}
                onPointerEnter={() => onHover(line.id)}
                onPointerLeave={() => onHover('')}>
                {places.map((place, j) => {
                  const size = split[place] * scale;
                  if (size === 0) return null;
                  const a = lineTops[i] + used;
                  const b = placeTops[j] + filled[j];
                  used += size;
                  filled[j] += size;
                  return (
                    <path
                      key={place}
                      d={\`M\${x1} \${a}C\${mid} \${a} \${mid} \${b} \${x2} \${b}V\${b + size}C\${mid} \${b + size} \${mid} \${a + size} \${x1} \${a + size}Z\`}
                      fill={PLACE_INK[place]}
                      opacity={
                        activeId && activeId !== line.id ? 0.1 : place === 'discount' ? 0.34 : 0.42
                      }
                      {...stylex.props(s.ribbon)}
                    />
                  );
                })}
                <rect
                  x={startCol}
                  y={lineTops[i]}
                  width="8"
                  height={Math.max(2, line.billed * scale)}
                  rx="2"
                  fill="var(--color-text-primary)"
                />
                <text
                  x={startCol - 10}
                  y={lineTops[i] + (line.billed * scale) / 2 - 3}
                  textAnchor="end"
                  fontSize={isTight ? 13 : 14}
                  fontWeight="600"
                  fill="var(--color-text-primary)">
                  {line.short}
                </text>
                <text
                  x={startCol - 10}
                  y={lineTops[i] + (line.billed * scale) / 2 + 14}
                  textAnchor="end"
                  fontSize="13"
                  fill="var(--color-text-secondary)">
                  {dollars(line.billed)}
                </text>
              </g>
            );
          })}
          {places.map((place, j) => {
            const size = settled.total[place] * scale;
            return (
              <g key={place}>
                <rect
                  x={x2}
                  y={placeTops[j]}
                  width="8"
                  height={Math.max(2, size)}
                  rx="2"
                  fill={PLACE_INK[place]}
                />
                <text
                  x={x2 + 18}
                  y={placeTops[j] + size / 2 - (place === 'plan' ? 4 : 3)}
                  fontSize={isTight ? 13 : 14}
                  fill="var(--color-text-secondary)">
                  {place === 'discount' && isTight ? 'Discount' : PLACE_WORD[place]}
                </text>
                <text
                  x={x2 + 18}
                  y={placeTops[j] + size / 2 + (place === 'plan' ? 18 : 16)}
                  fontSize={place === 'plan' ? 18 : 15}
                  fontWeight="600"
                  fill="var(--color-text-primary)">
                  {dollars(settled.total[place])}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** Every similar clinic as a dot, with this one marked. */
function PeerStrip({mine, others}: {mine: number; others: number[]}) {
  const [attach, width] = useWidth();
  const top = 70;
  const at = (value: number) => 6 + (value / top) * (width - 12);
  const sorted = [...others].sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)];
  return (
    <div ref={attach}>
      {width > 0 && (
        <svg
          height="66"
          viewBox={\`0 0 \${width} 66\`}
          {...stylex.props(s.strip)}
          role="img"
          aria-label={\`This clinic \${mine} percent, typical clinic \${typical} percent\`}>
          <path d={\`M0 34H\${width}\`} stroke="var(--clm-track)" strokeWidth="2" />
          {others.map((value, i) => (
            <circle
              key={i}
              cx={at(value)}
              cy="34"
              r="5"
              fill="var(--color-text-secondary)"
              opacity="0.35"
            />
          ))}
          <circle
            cx={at(mine)}
            cy="34"
            r="7"
            fill="var(--color-accent)"
            stroke="var(--color-background-surface)"
            strokeWidth="2"
          />
          <text
            x={Math.min(at(mine), width - 46)}
            y="16"
            fontSize="13"
            fontWeight="600"
            textAnchor="middle"
            fill="var(--color-text-accent)">
            This clinic {mine}%
          </text>
          <text
            x={Math.max(56, at(typical))}
            y="60"
            fontSize="13"
            textAnchor="middle"
            fill="var(--color-text-secondary)">
            Typical {typical}%
          </text>
        </svg>
      )}
    </div>
  );
}

// ============= PAGE =============

interface Work {
  choices: Record<string, Choice>;
  /** Lines whose flag was read and answered. */
  answered: string[];
  fixed: string[];
  reserve: number;
  outcome: Outcome;
}

function freshWork(): Record<string, Work> {
  return Object.fromEntries(
    CLAIMS.map(claim => [
      claim.id,
      {
        choices: {},
        answered: [],
        fixed: [],
        reserve: claim.reserve,
        outcome: 'held',
      } satisfies Work,
    ]),
  );
}

function openItems(claim: Claim, work: Work): number {
  return (
    claim.lines.filter(line => line.flag && !work.answered.includes(line.id)).length +
    claim.checks.filter(check => check.fix && !work.fixed.includes(check.id)).length
  );
}

export default function ClaimsAdjudicationWorkbench() {
  const hasStart = useMediaQuery('(min-width: 1080px)', true);
  const hasEnd = useMediaQuery('(min-width: 1200px)', true);
  const [work, setWork] = useState(freshWork);
  const [claimId, setClaimId] = useState(CLAIMS[0].id);
  const [hoverId, setHoverId] = useState('');
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  const claim = CLAIMS.find(one => one.id === claimId)!;
  const mine = work[claimId];
  const settled = settle(claim, mine.choices);
  const left = openItems(claim, mine);
  const isOver = settled.total.plan > mine.reserve;
  const isHeld = mine.outcome === 'held';
  const held = CLAIMS.filter(one => work[one.id].outcome === 'held');
  const next = held.find(one => one.id !== claimId);

  const update = (patch: Partial<Work>) =>
    setWork(all => ({...all, [claimId]: {...all[claimId], ...patch}}));
  const choose = (line: Line, choice: Choice) =>
    update({
      choices: {...mine.choices, [line.id]: choice},
      answered: line.flag ? [...new Set([...mine.answered, line.id])] : mine.answered,
    });

  const queue = (
    <ul {...stylex.props(s.queue)}>
      {CLAIMS.map(one => {
        const state = work[one.id];
        const pays = settle(one, state.choices).total.plan;
        return (
          <li key={one.id}>
            <button
              type="button"
              aria-current={one.id === claimId}
              onClick={() => {
                setClaimId(one.id);
                setIsQueueOpen(false);
              }}
              {...stylex.props(s.queueRow, one.id === claimId && s.queueOn)}>
              <span {...stylex.props(s.strong)}>{one.member}</span>
              <span>{whole(pays)}</span>
              <span {...stylex.props(s.queueWhy)}>
                {state.outcome === 'held' && one.why}
                {state.outcome === 'paid' && (
                  <span {...stylex.props(s.queueDone)}>
                    <Icon icon={CheckIcon} size="xsm" color="inherit" /> Approved
                  </span>
                )}
                {state.outcome === 'referred' && (
                  <span {...stylex.props(s.queueSent)}>With investigators</span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const side = (
    <div {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideBody)}>
        <section>
          <Heading level={3} xstyle={s.sideTitle}>
            Coverage
          </Heading>
          <ul {...stylex.props(s.checks)}>
            {claim.checks.map(check => {
              const isOpen = Boolean(check.fix) && !mine.fixed.includes(check.id);
              return (
                <li key={check.id} {...stylex.props(s.check)}>
                  <span {...stylex.props(isOpen ? s.checkBad : s.checkGood)}>
                    <Icon icon={isOpen ? CircleAlertIcon : CheckIcon} size="sm" color="inherit" />
                  </span>
                  <span>
                    {check.name}
                    <span {...stylex.props(s.small)} style={{display: 'block'}}>
                      {check.fix && !isOpen ? check.fix.done : check.note}
                    </span>
                    {isOpen && isHeld && (
                      <div {...stylex.props(s.checkFix)}>
                        <Button
                          label={check.fix!.label}
                          size="sm"
                          onClick={() => update({fixed: [...mine.fixed, check.id]})}
                        />
                      </div>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <Heading level={3} xstyle={s.sideTitle}>
            Money set aside
          </Heading>
          <div {...stylex.props(s.bar)}>
            <span
              {...stylex.props(
                s.barInk,
                isOver && s.barOver,
                s.barFill(\`\${Math.min(100, (settled.total.plan / mine.reserve) * 100)}%\`),
              )}
            />
          </div>
          <p {...stylex.props(s.small)}>
            {isOver
              ? \`\${dollars(settled.total.plan - mine.reserve)} more than the \${whole(mine.reserve)} set aside.\`
              : \`\${dollars(settled.total.plan)} of \${whole(mine.reserve)}. \${dollars(mine.reserve - settled.total.plan)} goes back to the pool.\`}
          </p>
          {isOver && isHeld && (
            <div {...stylex.props(s.raise)}>
              <Button
                label={\`Raise to \${whole(Math.ceil(settled.total.plan / 100) * 100)}\`}
                size="sm"
                onClick={() => update({reserve: Math.ceil(settled.total.plan / 100) * 100})}
              />
            </div>
          )}
        </section>

        <section>
          <Heading level={3} xstyle={s.sideTitle}>
            How this clinic compares
          </Heading>
          <p {...stylex.props(s.small)}>{claim.pattern.what}</p>
          <PeerStrip mine={claim.pattern.mine} others={claim.pattern.others} />
        </section>
      </div>

      <div {...stylex.props(s.decide)}>
        {isHeld ? (
          <>
            <Button
              label={
                left > 0
                  ? \`\${left} \${left === 1 ? 'thing' : 'things'} left to settle\`
                  : isOver
                    ? 'Raise the money set aside first'
                    : \`Approve \${dollars(settled.total.plan)}\`
              }
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={left > 0 || isOver}
              onClick={() => update({outcome: 'paid'})}
            />
            <Button
              label="Send to investigators"
              variant="ghost"
              width="100%"
              onClick={() => update({outcome: 'referred'})}
            />
          </>
        ) : (
          <>
            <span {...stylex.props(s.verdict)}>
              {mine.outcome === 'paid'
                ? \`Approved \${dollars(settled.total.plan)}\`
                : 'With investigators. No payment yet.'}
            </span>
            {next ? (
              <Button
                label={\`Next: \${next.member}\`}
                variant="primary"
                size="lg"
                width="100%"
                onClick={() => setClaimId(next.id)}
              />
            ) : (
              <span {...stylex.props(s.small)}>That was the last held claim.</span>
            )}
            <Button
              label="Reopen this claim"
              variant="ghost"
              width="100%"
              icon={<Icon icon={UndoIcon} size="sm" />}
              onClick={() => update({outcome: 'held'})}
            />
          </>
        )}
      </div>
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
              <span {...stylex.props(s.brand)}>Veristra</span>
              {hasStart ? (
                <span {...stylex.props(s.headerNote)}>
                  <span {...stylex.props(s.strong)}>{held.length}</span> held for you,{' '}
                  <span {...stylex.props(s.strong)}>
                    {whole(
                      held.reduce(
                        (sum, one) => sum + settle(one, work[one.id].choices).total.plan,
                        0,
                      ),
                    )}
                  </span>{' '}
                  to pay
                </span>
              ) : (
                <span {...stylex.props(s.headerNote)}>
                  <Button
                    label={\`\${held.length} held\`}
                    size="sm"
                    icon={<Icon icon={InboxIcon} size="sm" />}
                    onClick={() => setIsQueueOpen(true)}
                  />
                </span>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasStart ? (
            <LayoutPanel hasDivider width={272} padding={0} label="Held claims" role="navigation">
              {queue}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Claim">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.claimHead)}>
                <div>
                  <Heading level={1} xstyle={s.title}>
                    {claim.care}
                  </Heading>
                  <span {...stylex.props(s.billed)}>
                    {claim.member} at {claim.clinic}, {claim.date}
                  </span>
                </div>
                <span {...stylex.props(s.billed)}>
                  {claim.id}, held {claim.daysHeld} days
                </span>
              </div>

              <MoneyFlow settled={settled} activeId={hoverId} onHover={setHoverId} />

              <div {...stylex.props(s.lines)}>
                <div {...stylex.props(s.lineHead)} aria-hidden="true">
                  <span>Service</span>
                  <span {...stylex.props(s.end)}>Billed</span>
                  <span {...stylex.props(s.end)}>Allowed</span>
                  <span {...stylex.props(s.end)}>Member</span>
                  <span {...stylex.props(s.end)}>Plan</span>
                  <span />
                </div>
                {settled.lines.map(({line, split}) => {
                  const isDenied = mine.choices[line.id] === 'deny';
                  const isFlagged = Boolean(line.flag) && !mine.answered.includes(line.id);
                  return (
                    <div
                      key={line.id}
                      role="group"
                      aria-label={line.name}
                      onPointerEnter={() => setHoverId(line.id)}
                      onPointerLeave={() => setHoverId('')}
                      {...stylex.props(s.line, hoverId === line.id && s.lineOn)}>
                      <div {...stylex.props(s.lineRow)}>
                        <span>
                          <span {...stylex.props(s.lineName)}>{line.name}</span>
                          <span {...stylex.props(s.small)}>{line.code}</span>
                        </span>
                        <span {...stylex.props(s.figure, s.figureFaint)}>
                          {dollars(line.billed)}
                        </span>
                        <span {...stylex.props(s.figure, isDenied && s.figureStruck)}>
                          {dollars(line.allowed)}
                        </span>
                        <span {...stylex.props(s.figure)}>{dollars(split.member)}</span>
                        <span {...stylex.props(s.figure, s.figurePlan)}>{dollars(split.plan)}</span>
                        <div {...stylex.props(s.choice)}>
                          <SegmentedControl
                            label={\`Decision for \${line.name}\`}
                            size="sm"
                            value={mine.choices[line.id] ?? 'pay'}
                            isDisabled={!isHeld}
                            onChange={value => choose(line, value as Choice)}>
                            <SegmentedControlItem value="pay" label="Pay" />
                            <SegmentedControlItem value="deny" label="Deny" />
                          </SegmentedControl>
                        </div>
                        <span {...stylex.props(s.figuresPhone)}>
                          {isDenied
                            ? \`\${dollars(line.billed)} billed, not covered\`
                            : \`\${dollars(line.billed)} billed, member \${dollars(split.member)}, plan \${dollars(split.plan)}\`}
                        </span>
                      </div>
                      {isFlagged && isHeld && (
                        <div {...stylex.props(s.flag)}>
                          <span {...stylex.props(s.flagIcon)}>
                            <Icon icon={CircleAlertIcon} size="sm" color="inherit" />
                          </span>
                          <span {...stylex.props(s.flagText)}>{line.flag}</span>
                          <Button
                            label="Pay it anyway"
                            size="sm"
                            variant="ghost"
                            onClick={() => choose(line, 'pay')}
                          />
                          <Button
                            label="Deny this line"
                            size="sm"
                            onClick={() => choose(line, 'deny')}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                <div {...stylex.props(s.line, s.totals)}>
                  <div {...stylex.props(s.lineRow)}>
                    <span>Total</span>
                    <span {...stylex.props(s.figure)}>{dollars(settled.billed)}</span>
                    <span {...stylex.props(s.figure)}>
                      {dollars(settled.total.plan + settled.total.member)}
                    </span>
                    <span {...stylex.props(s.figure)}>{dollars(settled.total.member)}</span>
                    <span {...stylex.props(s.figure)}>{dollars(settled.total.plan)}</span>
                    <span
                      {...stylex.props(
                        s.figuresPhone,
                      )}>{\`\${dollars(settled.billed)} billed, member \${dollars(settled.total.member)}, plan \${dollars(settled.total.plan)}\`}</span>
                  </div>
                </div>
              </div>
              <p {...stylex.props(s.small)}>
                {claim.member.split(' ')[0]} owes {memberParts(settled, claim)}
                {settled.total.member > 0 ? '.' : ''}
              </p>
            </div>
            {!hasEnd && side}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={332} padding={0} label="Checks and decision">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        isOpen={isQueueOpen && !hasStart}
        onOpenChange={setIsQueueOpen}
        label="Held claims"
        side="start"
        width={320}
        padding={0}>
        <DrawerHeader xstyle={s.drawerHead} title="Held for you" onOpenChange={setIsQueueOpen} />
        {queue}
      </Drawer>
    </div>
  );
}
`;export{e as default};