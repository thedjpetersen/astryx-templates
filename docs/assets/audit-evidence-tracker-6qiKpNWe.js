var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Audit Evidence Tracker — an auditor works through a SOC 2 Type II evidence
 * matrix: accept each sample, send weak ones back, then sign off the control.
 *
 * Frame: LayoutHeader (mark, title, filter) | LayoutContent: progress and pace,
 * area rings, control × month matrix | LayoutPanel end 400: the evidence in
 * hand and the sign-off.
 *
 * One evidence map drives everything. Accepting a sample fills its cell, the
 * control ring, the area ring, and re-aims the finish date on the pace chart,
 * then moves on to the next sample waiting for review.
 *
 * Responsive contract:
 * - >=1180px: matrix left, evidence panel docked right.
 * - <1180px: the panel becomes a Drawer that opens when a cell is chosen.
 * - <=640px: each control stacks its six months under its name, area rings go
 *   two-up. Nothing pans sideways.
 *
 * Container policy: one bordered panel for the matrix; rows inside.
 *
 * Fixture policy: fixed evidence map and workday list. No clocks or randomness.
 */

import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  CheckIcon,
  CornerUpLeftIcon,
  FileSpreadsheetIcon,
  PenLineIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type CellState = 'accepted' | 'review' | 'returned' | 'missing' | 'none';

const MONTHS = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'];
const MONTH_NAMES = ['September', 'October', 'November', 'December', 'January', 'February'];

const AREAS = [
  {id: 'access', label: 'Access'},
  {id: 'change', label: 'Change'},
  {id: 'operations', label: 'Operations'},
  {id: 'availability', label: 'Availability'},
  {id: 'vendors', label: 'Vendors'},
];

interface Control {
  id: string;
  area: string;
  name: string;
  /** What the auditor checks in every sample. */
  test: string;
  owner: string;
  file: string;
  columns: [string, string, string];
  rows: [string, string, string][];
  /** A = accepted, R = to review, X = sent back, M = missing, - = not sampled. */
  cells: string;
}

const CONTROLS: Control[] = [
  {
    id: 'CC6.1',
    area: 'access',
    name: 'Single sign-on and MFA are required',
    test: 'Every sampled app signs in through the company login with a second factor.',
    owner: 'Ines Park',
    file: 'sso-enforcement',
    columns: ['App', 'Sign-in', 'Second factor'],
    rows: [['GitHub', 'SSO only', 'Security key'], ['AWS console', 'SSO only', 'Security key'], ['Workday', 'SSO only', 'Push'], ['Datadog', 'SSO only', 'Push']],
    cells: 'AAAAAA',
  },
  {
    id: 'CC6.2',
    area: 'access',
    name: 'New access is approved first',
    test: 'A manager approved each sampled account before access was given.',
    owner: 'Ines Park',
    file: 'access-approvals',
    columns: ['Account', 'Approved', 'Access given'],
    rows: [['j.alvarez', '8th, 09:12', '8th, 11:40'], ['p.nakata', '13th, 14:03', '13th, 15:20'], ['s.osei', '21st, 10:31', '20th, 16:05'], ['m.lindqvist', '27th, 08:47', '27th, 09:15']],
    cells: 'AAAARR',
  },
  {
    id: 'CC6.3',
    area: 'access',
    name: 'Access is reviewed every quarter',
    test: 'Each system owner confirmed who still needs access and removed the rest.',
    owner: 'Tomas Reyes',
    file: 'quarterly-review',
    columns: ['System', 'Reviewed', 'Removed'],
    rows: [['Production AWS', '212 people', '6 people'], ['Billing', '38 people', '2 people'], ['Customer data', '64 people', '4 people'], ['Source code', '187 people', '0 people']],
    cells: '--A--R',
  },
  {
    id: 'CC6.5',
    area: 'access',
    name: 'Leavers lose access within a day',
    test: 'Accounts were closed within 24 hours of the last working day.',
    owner: 'Ines Park',
    file: 'leavers',
    columns: ['Person', 'Last day', 'Closed after'],
    rows: [['d.whitmore', '9th', '3 hours'], ['a.farouk', '16th', '5 hours'], ['l.castell', '23rd', '1 hour'], ['r.imai', '30th', '9 hours']],
    cells: 'AAAXAR',
  },
  {
    id: 'CC8.1',
    area: 'change',
    name: 'Code is reviewed before it merges',
    test: 'Someone other than the author approved each sampled change.',
    owner: 'Priya Raman',
    file: 'merge-approvals',
    columns: ['Change', 'Author', 'Approver'],
    rows: [['#4821', 'k.adeyemi', 'p.raman'], ['#4877', 'p.nakata', 'k.adeyemi'], ['#4903', 's.osei', 'j.alvarez'], ['#4956', 'j.alvarez', 'p.raman']],
    cells: 'AAAAAA',
  },
  {
    id: 'CC8.2',
    area: 'change',
    name: 'Releases need passing tests',
    test: 'The release pipeline was green for each sampled release.',
    owner: 'Priya Raman',
    file: 'release-checks',
    columns: ['Release', 'Tests', 'Result'],
    rows: [['web 212', '3,918', 'Passed'], ['api 188', '6,204', 'Passed'], ['worker 97', '1,140', 'Passed'], ['web 214', '3,951', 'Passed']],
    cells: 'AAARAM',
  },
  {
    id: 'CC8.3',
    area: 'change',
    name: 'Emergency fixes are reviewed after',
    test: 'Each emergency fix was reviewed within two working days.',
    owner: 'Kofi Adeyemi',
    file: 'emergency-fixes',
    columns: ['Fix', 'Shipped', 'Reviewed'],
    rows: [['Login outage', '4th', '5th'], ['Invoice totals', '11th', '12th'], ['Queue backlog', '18th', '19th']],
    cells: 'A--A-X',
  },
  {
    id: 'CC7.1',
    area: 'operations',
    name: 'Vulnerabilities are fixed on time',
    test: 'Critical findings were closed in 7 days and high findings in 30.',
    owner: 'Kofi Adeyemi',
    file: 'vulnerability-fixes',
    columns: ['Finding', 'Severity', 'Closed in'],
    rows: [['OpenSSL', 'Critical', '3 days'], ['Log parser', 'High', '18 days'], ['Image library', 'High', '11 days'], ['Base image', 'Critical', '5 days']],
    cells: 'AAAARM',
  },
  {
    id: 'CC7.2',
    area: 'operations',
    name: 'Alerts are picked up in 15 minutes',
    test: 'An engineer answered each sampled alert within 15 minutes.',
    owner: 'Kofi Adeyemi',
    file: 'alert-response',
    columns: ['Alert', 'Level', 'Answered in'],
    rows: [['API errors', 'Page', '4 min'], ['Disk space', 'Page', '9 min'], ['Failed logins', 'Page', '6 min'], ['Queue depth', 'Page', '12 min']],
    cells: 'AAAAAR',
  },
  {
    id: 'CC7.4',
    area: 'operations',
    name: 'Incidents end with a review',
    test: 'A written review with owners exists for each sampled incident.',
    owner: 'Lena Sorensen',
    file: 'incident-reviews',
    columns: ['Incident', 'Length', 'Review'],
    rows: [['Login outage', '41 min', 'Published'], ['Slow search', '2 hours', 'Published'], ['Email delay', '3 hours', 'Published']],
    cells: '-A--A-',
  },
  {
    id: 'A1.2',
    area: 'availability',
    name: 'Backups run every day',
    test: 'The backup job finished on each sampled day.',
    owner: 'Lena Sorensen',
    file: 'backup-runs',
    columns: ['Database', 'Days', 'Finished'],
    rows: [['Customers', '28', '28'], ['Billing', '28', '28'], ['Events', '28', '28'], ['Documents', '28', '28']],
    cells: 'AAAAAR',
  },
  {
    id: 'A1.3',
    area: 'availability',
    name: 'Restores are tested every quarter',
    test: 'A full restore was completed and timed.',
    owner: 'Lena Sorensen',
    file: 'restore-test',
    columns: ['Database', 'Restored in', 'Target'],
    rows: [['Customers', '52 min', '2 hours'], ['Billing', '31 min', '2 hours'], ['Events', '1.4 hours', '4 hours']],
    cells: '--A--M',
  },
  {
    id: 'CC9.1',
    area: 'vendors',
    name: 'Critical vendors have their own audit',
    test: 'A current SOC 2 report is on file for each critical vendor.',
    owner: 'Tomas Reyes',
    file: 'vendor-reports',
    columns: ['Vendor', 'Report', 'Covers to'],
    rows: [['Cloud host', 'SOC 2', 'Dec 2026'], ['Payments', 'SOC 1 and 2', 'Sep 2026'], ['Email', 'SOC 2', 'Oct 2026']],
    cells: '---A-A',
  },
  {
    id: 'CC9.2',
    area: 'vendors',
    name: 'New vendors get a security check',
    test: 'The check was finished before the contract was signed.',
    owner: 'Tomas Reyes',
    file: 'vendor-checks',
    columns: ['Vendor', 'Checked', 'Signed'],
    rows: [['Brightdesk', '3rd', '9th'], ['Oakline Data', '12th', '15th'], ['Parcelgrid', '20th', '26th']],
    cells: 'AAAARM',
  },
];

const STATE_BY_CODE: Record<string, CellState> = {
  A: 'accepted',
  R: 'review',
  X: 'returned',
  M: 'missing',
  '-': 'none',
};
const STATE_LABEL: Record<CellState, string> = {
  accepted: 'Accepted',
  review: 'To review',
  returned: 'Sent back',
  missing: 'Missing',
  none: 'Not sampled',
};

/** One sample breaks the rule: access was given the day before approval. */
const EXCEPTIONS: Record<string, {row: number; text: string}> = {
  'CC6.2:4': {row: 2, text: 's.osei had access a day before it was approved.'},
};
const FIRST_NOTES: Record<string, string> = {
  'CC6.5:3': 'One account stayed open for four days. Please add the ticket that explains it.',
  'CC8.3:5': 'The review for the queue fix has no date.',
};

type Grid = Record<string, CellState[]>;

const FIRST_GRID: Grid = Object.fromEntries(
  CONTROLS.map(control => [control.id, control.cells.split('').map(code => STATE_BY_CODE[code])]),
);
const FIRST_SIGNED = ['CC6.1'];

/** Remaining samples at the end of each fieldwork day, Mar 2 to Mar 17. */
const HISTORY = [38, 37, 35, 33, 31, 28, 26, 23, 22, 20, 18, 17];
const TODAY_INDEX = HISTORY.length;
const ACCEPTED_THIS_WEEK = 8;
const WORKDAYS_AHEAD = [
  'Mar 19', 'Mar 20', 'Mar 23', 'Mar 24', 'Mar 25', 'Mar 26', 'Mar 27', 'Mar 30', 'Mar 31',
  'Apr 1', 'Apr 2', 'Apr 3', 'Apr 6', 'Apr 7', 'Apr 8', 'Apr 9', 'Apr 10',
];
const DEADLINE_INDEX = WORKDAYS_AHEAD.indexOf('Mar 27');

const REASONS = ['Wrong month', 'No date or time shown', 'A sample breaks the rule'];

interface Selection {
  control: string;
  month: number;
}

function tally(grid: Grid, controls: Control[]) {
  let accepted = 0;
  let total = 0;
  let review = 0;
  for (const control of controls) {
    for (const state of grid[control.id]) {
      if (state === 'none') continue;
      total += 1;
      if (state === 'accepted') accepted += 1;
      if (state === 'review') review += 1;
    }
  }
  return {accepted, total, review};
}

/** Next sample to review after \`from\`, reading the matrix row by row. */
function nextToReview(grid: Grid, from: Selection): Selection | null {
  const flat = CONTROLS.flatMap(control => MONTHS.map((_, month) => ({control: control.id, month})));
  const start = flat.findIndex(cell => cell.control === from.control && cell.month === from.month);
  for (let step = 1; step <= flat.length; step++) {
    const cell = flat[(start + step) % flat.length];
    if (grid[cell.control][cell.month] === 'review') return cell;
  }
  return null;
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';

const brandVars = {
  '--ae-brand': 'light-dark(#4B3FD6, #A79FFF)',
  '--ae-on-brand': 'light-dark(#FFFFFF, #17132E)',
  '--ae-brand-soft': 'light-dark(#ECEAFD, #2C2A45)',
  '--ae-good': 'light-dark(#12803C, #5CD68A)',
  '--ae-late': 'light-dark(#B4231F, #FF9A92)',
  '--ae-track': 'light-dark(#E3E8EF, #3A3B40)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1120,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  note: {fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},

  // ---- progress and pace ----
  progress: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 300px', [COMPACT]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-3)',
    alignItems: 'center',
  },
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: {default: '36px', [COMPACT]: '32px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
    textWrap: 'balance',
  },
  late: {color: 'var(--ae-late)'},
  good: {color: 'var(--ae-good)'},
  paceSvg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  paceLine: {fill: 'none', stroke: 'var(--ae-brand)', strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round'},
  paceNext: {
    fill: 'none',
    stroke: 'var(--ae-brand)',
    strokeWidth: 2,
    strokeDasharray: '2 5',
    strokeLinecap: 'round',
  },
  paceArea: {fill: 'var(--ae-brand)', opacity: 0.1},
  paceDot: {fill: 'var(--ae-brand)', stroke: 'var(--color-background-body)', strokeWidth: 2},
  paceBase: {stroke: 'var(--color-border-emphasized)', strokeWidth: 1},
  paceDeadline: {stroke: 'var(--color-text-primary)', strokeWidth: 1.5},
  paceLabel: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 12,
    fill: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  paceLabelStrong: {fill: 'var(--color-text-primary)', fontWeight: 600},
  paceLabelLate: {fill: 'var(--ae-late)', fontWeight: 600},
  paceLabelGood: {fill: 'var(--ae-good)', fontWeight: 600},

  // ---- area rings ----
  areas: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))'},
    gap: 'var(--spacing-2)',
  },
  area: {
    appearance: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
    padding: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  areaOn: {
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1.5px var(--ae-brand)',
  },
  areaName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  areaCount: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  ringTrack: {fill: 'none', stroke: 'var(--ae-track)'},
  ringFill: {
    fill: 'none',
    stroke: 'var(--ae-brand)',
    strokeLinecap: 'round',
    transitionProperty: 'stroke-dashoffset, stroke',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  ringDone: {stroke: 'var(--ae-good)'},
  ringCheck: {fill: 'none', stroke: 'var(--ae-good)', strokeLinecap: 'round', strokeLinejoin: 'round'},
  ringBox: {display: 'block', flexShrink: 0},

  // ---- matrix ----
  matrix: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: {default: 'var(--spacing-4)', [COMPACT]: 10},
    rowGap: 'var(--spacing-1)',
    fontSize: 12,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: {default: 6, [COMPACT]: 4}},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '24px minmax(0, 1fr) repeat(6, 40px) 84px',
      [COMPACT]: '24px repeat(6, minmax(0, 1fr))',
    },
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-1)', [COMPACT]: 'var(--spacing-1)'},
    minHeight: 48,
    paddingInlineStart: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    paddingInlineEnd: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    paddingBlock: {default: 0, [COMPACT]: 'var(--spacing-2)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  rowOn: {backgroundColor: 'var(--color-background-muted)'},
  headRow: {minHeight: 48, borderBlockStartWidth: 0, paddingBlock: {default: 0, [COMPACT]: 'var(--spacing-2)'}},
  headCell: {
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    textAlign: 'center',
  },
  headLegend: {
    gridColumn: {default: '1 / span 2', [COMPACT]: '1 / -1'},
    paddingBlockEnd: {default: 0, [COMPACT]: 'var(--spacing-2)'},
    minWidth: 0,
  },
  controlName: {
    minWidth: 0,
    gridColumn: {default: 'auto', [COMPACT]: '2 / -1'},
    paddingInlineStart: 'var(--spacing-2)',
    paddingInlineEnd: 'var(--spacing-3)',
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
  },
  controlId: {
    flexShrink: 0,
    width: 44,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  controlText: {
    minWidth: 0,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: {default: 'nowrap', [COMPACT]: 'normal'},
  },
  cellSlot: {display: 'grid', placeItems: 'center'},
  cellFirst: {gridColumnStart: {default: 'auto', [COMPACT]: 2}},
  cell: {
    appearance: 'none',
    display: 'grid',
    placeItems: 'center',
    width: {default: 30, [COMPACT]: 40},
    height: {default: 30, [COMPACT]: 36},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'background-color, transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
    transform: {default: 'none', ':active': 'scale(0.94)'},
  },
  accepted: {
    backgroundColor: 'transparent',
    color: 'var(--ae-good)',
    boxShadow: {default: 'none', [HOVER]: {':hover': 'inset 0 0 0 1.5px var(--ae-track)'}},
  },
  review: {backgroundColor: 'var(--ae-brand)', color: 'var(--ae-on-brand)'},
  returned: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  missing: {
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    boxShadow: 'none',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-data-neutral)',
  },
  none: {color: 'var(--color-text-disabled)', fontSize: 13},
  cellOn: {
    outline: '2px solid var(--ae-brand)',
    outlineOffset: 2,
  },
  swatch: {width: 16, height: 16, borderRadius: 5, display: 'grid', placeItems: 'center', flexShrink: 0},
  signSlot: {
    gridColumn: {default: 'auto', [COMPACT]: '2 / -1'},
    display: {default: 'flex', [COMPACT]: 'none'},
    justifyContent: 'flex-end',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  signedText: {color: 'var(--ae-good)', fontWeight: 500},

  // ---- evidence panel ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  panelBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    padding: 'var(--spacing-5)',
    flexGrow: 1,
  },
  panelHead: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-3)'},
  panelHeadText: {minWidth: 0, flexGrow: 1},
  panelTitle: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 600, textWrap: 'pretty'},
  ownerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  body: {fontSize: 14, lineHeight: '20px', margin: 0, textWrap: 'pretty'},
  doc: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
  },
  docHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
  },
  docName: {
    minWidth: 0,
    flexGrow: 1,
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  table: {width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed'},
  th: {
    textAlign: 'start',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
  },
  td: {
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    paddingBlock: 7,
    paddingInline: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  tdBad: {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-text-error)', fontWeight: 500},
  callout: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
  },
  calloutBad: {color: 'var(--color-text-error)'},
  calloutWarn: {color: 'var(--color-text-warning)'},
  calloutIcon: {display: 'inline-flex', height: 20, alignItems: 'center', flexShrink: 0},
  actions: {
    position: 'sticky',
    bottom: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-5)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  buttonRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 'var(--spacing-2)'},
  reasons: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-1)'},
  reason: {
    appearance: 'none',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    paddingInline: 'var(--spacing-3)',
    height: 28,
    fontFamily: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-primary)',
    backgroundColor: {default: 'var(--color-background-muted)', [HOVER]: {':hover': 'var(--color-overlay-pressed)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  signature: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
  },
  signatureText: {flexGrow: 1, minWidth: 0},
  signatureName: {display: 'block', fontWeight: 600, fontSize: 14},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    minHeight: 28,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
});

// ============= PIECES =============

/** Completion ring. Turns green with a check once every sample is accepted. */
function Ring({done, total, size, stroke}: {done: number; total: number; size: number; stroke: number}) {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const share = total > 0 ? done / total : 0;
  const isDone = done === total;
  const c = size / 2;
  const k = size / 24;
  return (
    <svg width={size} height={size} viewBox={\`0 0 \${size} \${size}\`} aria-hidden="true" {...stylex.props(s.ringBox)}>
      <circle cx={c} cy={c} r={radius} strokeWidth={stroke} {...stylex.props(s.ringTrack)} />
      {done > 0 && (
        <circle
          cx={c}
          cy={c}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
          transform={\`rotate(-90 \${c} \${c})\`}
          {...stylex.props(s.ringFill, isDone && s.ringDone)}
        />
      )}
      {isDone && (
        <path
          d={\`M\${c - 4 * k} \${c + 0.3 * k}l\${2.8 * k} \${2.8 * k}l\${5 * k} \${-5.6 * k}\`}
          strokeWidth={2 * Math.sqrt(k)}
          {...stylex.props(s.ringCheck)}
        />
      )}
    </svg>
  );
}

function StateGlyph({state, small}: {state: CellState; small?: boolean}) {
  if (state === 'accepted') return <Icon icon={CheckIcon} size={small ? 'xsm' : 'sm'} color="inherit" />;
  if (state === 'returned') return <Icon icon={CornerUpLeftIcon} size={small ? 'xsm' : 'sm'} color="inherit" />;
  if (state === 'review') {
    const size = small ? 6 : 8;
    return (
      <svg width={size} height={size} viewBox="0 0 8 8" aria-hidden="true">
        <circle cx="4" cy="4" r="4" fill="currentColor" />
      </svg>
    );
  }
  return null;
}

/** Remaining samples per workday, with the finish date the pace leads to. */
function PaceChart({remaining, finishIndex}: {remaining: number; finishIndex: number}) {
  const width = 300;
  const floor = 60;
  const top = 6;
  const lastSlot = TODAY_INDEX + 1 + WORKDAYS_AHEAD.length - 1;
  const x = (index: number) => 4 + (index / lastSlot) * (width - 8);
  const y = (value: number) => floor - (value / HISTORY[0]) * (floor - top);
  const points = [...HISTORY, remaining];
  const line = points.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${x(i).toFixed(1)} \${y(value).toFixed(1)}\`).join('');
  const todayX = x(TODAY_INDEX);
  const finishX = x(TODAY_INDEX + 1 + Math.min(finishIndex, WORKDAYS_AHEAD.length - 1));
  const deadlineX = x(TODAY_INDEX + 1 + DEADLINE_INDEX);
  const isLate = finishIndex > DEADLINE_INDEX;
  return (
    <svg viewBox={\`0 0 \${width} 84\`} role="img" aria-label={\`\${remaining} samples left. Finishing \${WORKDAYS_AHEAD[finishIndex]}, due March 27.\`} {...stylex.props(s.paceSvg)}>
      <path d={\`\${line}L\${todayX} \${floor}L\${x(0)} \${floor}Z\`} {...stylex.props(s.paceArea)} />
      <line x1={0} x2={width} y1={floor} y2={floor} {...stylex.props(s.paceBase)} />
      <line x1={deadlineX} x2={deadlineX} y1={26} y2={floor} {...stylex.props(s.paceDeadline)} />
      <text x={deadlineX} y={18} textAnchor="middle" {...stylex.props(s.paceLabel)}>
        Due Mar 27
      </text>
      <path d={line} {...stylex.props(s.paceLine)} />
      <path d={\`M\${todayX} \${y(remaining)}L\${finishX} \${floor}\`} {...stylex.props(s.paceNext)} />
      <circle cx={finishX} cy={floor} r={4} {...stylex.props(s.paceDot)} />
      <circle cx={todayX} cy={y(remaining)} r={5} {...stylex.props(s.paceDot)} />
      <text x={0} y={79} {...stylex.props(s.paceLabel)}>
        Mar 2
      </text>
      <text x={todayX} y={79} textAnchor="middle" {...stylex.props(s.paceLabel, s.paceLabelStrong)}>
        Today
      </text>
      <text
        x={Math.max(finishX, todayX + 44)}
        y={79}
        textAnchor="middle"
        {...stylex.props(s.paceLabel, isLate ? s.paceLabelLate : s.paceLabelGood)}>
        {WORKDAYS_AHEAD[finishIndex]}
      </text>
    </svg>
  );
}

function Legend() {
  return (
    <div {...stylex.props(s.legend)}>
      {(['review', 'returned', 'missing', 'accepted'] as CellState[]).map(state => (
        <span key={state} {...stylex.props(s.legendItem)}>
          <span {...stylex.props(s.swatch, s[state])}>
            <StateGlyph state={state} small />
          </span>
          {STATE_LABEL[state]}
        </span>
      ))}
    </div>
  );
}

interface EvidencePanelProps {
  control: Control;
  month: number;
  state: CellState;
  states: CellState[];
  note?: string;
  isSigned: boolean;
  isReminded: boolean;
  onAccept: () => void;
  onReturn: (reason: string) => void;
  onReopen: () => void;
  onRemind: () => void;
  onSign: () => void;
  onUnsign: () => void;
  onClose?: () => void;
}

function EvidencePanel({
  control,
  month,
  state,
  states,
  note,
  isSigned,
  isReminded,
  onAccept,
  onReturn,
  onReopen,
  onRemind,
  onSign,
  onUnsign,
  onClose,
}: EvidencePanelProps) {
  const [isReturning, setIsReturning] = useState(false);
  const [reason, setReason] = useState('');
  const sampled = states.filter(item => item !== 'none');
  const done = sampled.filter(item => item === 'accepted').length;
  const isComplete = done === sampled.length;
  const exception = EXCEPTIONS[\`\${control.id}:\${month}\`];
  const firstName = control.owner.split(' ')[0];

  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelBody)}>
        <div {...stylex.props(s.panelHead)}>
          <Ring done={done} total={sampled.length} size={44} stroke={5} />
          <div {...stylex.props(s.panelHeadText)}>
            <h2 {...stylex.props(s.panelTitle)}>{control.name}</h2>
            <p {...stylex.props(s.note)}>
              {control.id}, {done} of {sampled.length} accepted
            </p>
          </div>
          {onClose && (
            <IconButton
              label="Close evidence"
              variant="ghost"
              size="sm"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={onClose}
            />
          )}
        </div>

        <p {...stylex.props(s.body)}>{control.test}</p>

        {state === 'missing' ? (
          <EmptyState
            isCompact
            headingLevel={3}
            title={\`Nothing for \${MONTH_NAMES[month]} yet\`}
            description={isReminded ? \`\${firstName} was reminded today.\` : \`\${control.owner} has not uploaded this sample.\`}
            icon={<Icon icon={FileSpreadsheetIcon} size="lg" color="secondary" />}
          />
        ) : (
          <div {...stylex.props(s.doc)}>
            <div {...stylex.props(s.docHead)}>
              <Icon icon={FileSpreadsheetIcon} size="sm" color="inherit" />
              <span {...stylex.props(s.docName)}>
                {control.file}-{MONTHS[month].toLowerCase()}.csv
              </span>
            </div>
            <table {...stylex.props(s.table)}>
              <thead>
                <tr>
                  {control.columns.map(column => (
                    <th key={column} scope="col" {...stylex.props(s.th)}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {control.rows.map((row, i) => (
                  <tr key={row[0]}>
                    {row.map((value, c) => (
                      <td key={control.columns[c]} {...stylex.props(s.td, exception?.row === i && s.tdBad)}>
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {exception && state === 'review' && (
          <div {...stylex.props(s.callout, s.calloutBad)}>
            <span {...stylex.props(s.calloutIcon)}>
              <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
            </span>
            {exception.text}
          </div>
        )}
        {state === 'returned' && note && (
          <div {...stylex.props(s.callout, s.calloutWarn)}>
            <span {...stylex.props(s.calloutIcon)}>
              <Icon icon={CornerUpLeftIcon} size="sm" color="inherit" />
            </span>
            {note}
          </div>
        )}

        <div {...stylex.props(s.ownerRow)}>
          <Avatar name={control.owner} size={24} />
          {state === 'missing' ? \`\${control.owner} owns this control\` : \`Uploaded by \${control.owner}\`}
        </div>
      </div>

      <div {...stylex.props(s.actions)}>
        {isSigned ? (
          <div {...stylex.props(s.signature)}>
            <Avatar name="Maya Okafor" size={32} />
            <span {...stylex.props(s.signatureText)}>
              <span {...stylex.props(s.signatureName)}>Signed off</span>
              Maya Okafor, March 18
            </span>
            <Button label="Undo" variant="ghost" size="sm" onClick={onUnsign} />
          </div>
        ) : isReturning ? (
          <>
            <TextArea
              label={\`What should \${firstName} fix?\`}
              rows={3}
              value={reason}
              onChange={setReason}
              hasAutoFocus
            />
            <div {...stylex.props(s.reasons)}>
              {REASONS.map(item => (
                <button key={item} type="button" onClick={() => setReason(\`\${item}.\`)} {...stylex.props(s.reason)}>
                  {item}
                </button>
              ))}
            </div>
            <div {...stylex.props(s.buttonRow)}>
              <Button label="Cancel" variant="secondary" onClick={() => setIsReturning(false)} />
              <Button
                label={\`Send to \${firstName}\`}
                variant="primary"
                isDisabled={reason.trim() === ''}
                onClick={() => onReturn(reason.trim())}
              />
            </div>
          </>
        ) : isComplete ? (
          <>
            <Button
              label={\`Sign off \${control.id}\`}
              variant="primary"
              size="lg"
              width="100%"
              icon={<Icon icon={PenLineIcon} size="sm" color="inherit" />}
              onClick={onSign}
            />
            <Button label="Reopen this sample" variant="ghost" size="sm" width="100%" onClick={onReopen} />
          </>
        ) : state === 'review' ? (
          <div {...stylex.props(s.buttonRow)}>
            <Button
              label="Send back"
              variant="secondary"
              size="lg"
              onClick={() => {
                setReason(exception ? exception.text : '');
                setIsReturning(true);
              }}
            />
            <Button label={\`Accept \${MONTHS[month]}\`} variant="primary" size="lg" onClick={onAccept} />
          </div>
        ) : state === 'accepted' ? (
          <Button label="Reopen this sample" variant="secondary" size="lg" width="100%" onClick={onReopen} />
        ) : (
          <Button
            label={isReminded ? \`\${firstName} was reminded\` : \`Remind \${firstName}\`}
            variant="secondary"
            size="lg"
            width="100%"
            isDisabled={isReminded}
            onClick={onRemind}
          />
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

interface Snapshot {
  grid: Grid;
  signed: string[];
  notes: Record<string, string>;
}

export default function AuditEvidenceTracker() {
  const isDocked = useMediaQuery('(min-width: 1180px)');
  const [grid, setGrid] = useState(FIRST_GRID);
  const [signed, setSigned] = useState(FIRST_SIGNED);
  const [notes, setNotes] = useState(FIRST_NOTES);
  const [reminded, setReminded] = useState<string[]>([]);
  const [area, setArea] = useState('all');
  const [show, setShow] = useState('all');
  const [selection, setSelection] = useState<Selection>({control: 'CC6.2', month: 4});
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [notice, setNotice] = useState<{text: string; before: Snapshot; from: Selection} | null>(null);
  const matrixRef = useRef<HTMLDivElement>(null);

  const overall = useMemo(() => tally(grid, CONTROLS), [grid]);
  const start = useMemo(() => tally(FIRST_GRID, CONTROLS), []);
  const remaining = overall.total - overall.accepted;
  const perDay = Math.max(0.5, (ACCEPTED_THIS_WEEK + overall.accepted - start.accepted) / 5);
  const daysLeft = Math.ceil(remaining / perDay);
  const finishIndex = Math.min(Math.max(daysLeft - 1, 0), WORKDAYS_AHEAD.length - 1);
  const daysLate = finishIndex - DEADLINE_INDEX;

  const visible = CONTROLS.filter(
    control =>
      (area === 'all' || control.area === area) &&
      (show === 'all' || grid[control.id].includes('review')),
  );
  const control = CONTROLS.find(item => item.id === selection.control) ?? CONTROLS[0];
  const cellKey = \`\${control.id}:\${selection.month}\`;

  const commit = (text: string, change: Partial<Snapshot>) => {
    setNotice({text, before: {grid, signed, notes}, from: selection});
    if (change.grid) setGrid(change.grid);
    if (change.signed) setSigned(change.signed);
    if (change.notes) setNotes(change.notes);
  };
  const setCell = (state: CellState): Grid => ({
    ...grid,
    [control.id]: grid[control.id].map((item, i) => (i === selection.month ? state : item)),
  });
  const advance = (next: Grid) => {
    // Stay put when the control is ready to sign; otherwise go to the next sample.
    if (next[control.id].every(item => item === 'accepted' || item === 'none')) return;
    const target = nextToReview(next, selection);
    if (target) setSelection(target);
  };

  const accept = () => {
    const next = setCell('accepted');
    commit(\`\${control.id} \${MONTHS[selection.month]} accepted\`, {grid: next});
    advance(next);
  };
  const sendBack = (reason: string) => {
    const next = setCell('returned');
    commit(\`\${control.id} \${MONTHS[selection.month]} sent back\`, {grid: next, notes: {...notes, [cellKey]: reason}});
    advance(next);
  };
  const undo = () => {
    if (!notice) return;
    setGrid(notice.before.grid);
    setSigned(notice.before.signed);
    setNotes(notice.before.notes);
    setSelection(notice.from);
    setNotice(null);
  };

  const pick = (id: string, month: number) => {
    setSelection({control: id, month});
    setIsDrawerOpen(true);
  };
  const moveFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = {
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    };
    const move = step[event.key];
    const at = (event.target as HTMLElement).dataset.cell;
    if (!move || !at) return;
    event.preventDefault();
    let [row, col] = at.split(',').map(Number);
    for (let i = 0; i < CONTROLS.length; i++) {
      row += move[0];
      col += move[1];
      const next = matrixRef.current?.querySelector<HTMLButtonElement>(\`[data-cell="\${row},\${col}"]\`);
      if (next) {
        next.focus();
        return;
      }
    }
  };

  const panel = (
    <EvidencePanel
      key={cellKey}
      control={control}
      month={selection.month}
      state={grid[control.id][selection.month]}
      states={grid[control.id]}
      note={notes[cellKey]}
      isSigned={signed.includes(control.id)}
      isReminded={reminded.includes(cellKey)}
      onAccept={accept}
      onReturn={sendBack}
      onReopen={() => commit(\`\${control.id} \${MONTHS[selection.month]} reopened\`, {grid: setCell('review')})}
      onRemind={() => setReminded(current => [...current, cellKey])}
      onSign={() => commit(\`\${control.id} signed off\`, {signed: [...signed, control.id]})}
      onUnsign={() => commit(\`\${control.id} sign-off removed\`, {signed: signed.filter(id => id !== control.id)})}
      onClose={isDocked ? undefined : () => setIsDrawerOpen(false)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--ae-brand)" />
                <path d="M14 6l6.5 2.4v5c0 4-2.6 7-6.5 8.6-3.9-1.6-6.5-4.6-6.5-8.6v-5z" fill="var(--ae-on-brand)" />
                <path d="M10.9 13.9l2.3 2.3 4.1-4.5" fill="none" stroke="var(--ae-brand)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  SOC 2 evidence
                </Heading>
              </div>
              <SegmentedControl value={show} onChange={setShow} label="Which controls to show" size="sm">
                <SegmentedControlItem value="all" label="All" />
                <SegmentedControlItem value="review" label={\`To review \${overall.review}\`} />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Progress" {...stylex.props(s.progress)}>
                <div>
                  <h2 {...stylex.props(s.headline)}>
                    {overall.accepted} of {overall.total} samples accepted,{' '}
                    <span {...stylex.props(daysLate > 0 ? s.late : s.good)}>
                      {daysLate > 0 ? \`\${daysLate} \${daysLate === 1 ? 'day' : 'days'} behind\` : 'on time'}
                    </span>
                  </h2>
                  <p {...stylex.props(s.note)}>
                    {overall.review} are waiting for you. The other {remaining - overall.review} are with their owners.
                  </p>
                </div>
                <PaceChart remaining={remaining} finishIndex={finishIndex} />
              </section>

              <div role="group" aria-label="Filter by area" {...stylex.props(s.areas)}>
                {[{id: 'all', label: 'All areas'}, ...AREAS].map(item => {
                  const count = tally(grid, item.id === 'all' ? CONTROLS : CONTROLS.filter(c => c.area === item.id));
                  const isOn = area === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() => setArea(item.id)}
                      {...stylex.props(s.area, isOn && s.areaOn)}>
                      <Ring done={count.accepted} total={count.total} size={36} stroke={4.5} />
                      <span>
                        <span {...stylex.props(s.areaName)}>{item.label}</span>
                        <span {...stylex.props(s.areaCount)}>
                          {count.accepted} of {count.total}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <section aria-label="Evidence by control and month" {...stylex.props(s.matrix)}>
                {visible.length === 0 ? (
                  <EmptyState
                    title="Nothing to review here"
                    description="Every sample in this area is accepted or with its owner."
                    actions={
                      <Button
                        label="Show all controls"
                        onClick={() => {
                          setArea('all');
                          setShow('all');
                        }}
                      />
                    }
                  />
                ) : (
                  <div ref={matrixRef} onKeyDown={moveFocus}>
                    <div {...stylex.props(s.row, s.headRow)}>
                      <div role="status" {...stylex.props(s.headLegend)}>
                        {notice ? (
                          <span {...stylex.props(s.notice)}>
                            {notice.text}
                            <Button label="Undo" variant="ghost" size="sm" onClick={undo} />
                          </span>
                        ) : (
                          <Legend />
                        )}
                      </div>
                      {MONTHS.map((month, i) => (
                        <span key={month} {...stylex.props(s.headCell, i === 0 && s.cellFirst)}>
                          {month}
                        </span>
                      ))}
                    </div>
                    {visible.map((item, row) => {
                      const states = grid[item.id];
                      const sampled = states.filter(state => state !== 'none');
                      const done = sampled.filter(state => state === 'accepted').length;
                      const isSigned = signed.includes(item.id);
                      const isReady = done === sampled.length && !isSigned;
                      const isCurrent = isDocked && item.id === selection.control;
                      return (
                        <div
                          key={item.id}
                          role="group"
                          aria-label={\`\${item.id} \${item.name}\`}
                          {...stylex.props(s.row, isCurrent && s.rowOn)}>
                          <Ring done={done} total={sampled.length} size={20} stroke={3} />
                          <div {...stylex.props(s.controlName)}>
                            <span {...stylex.props(s.controlId)}>{item.id}</span>
                            <span title={item.name} {...stylex.props(s.controlText)}>
                              {item.name}
                            </span>
                          </div>
                          {states.map((state, month) => {
                            const isOn = isCurrent && month === selection.month;
                            return (
                              <span key={MONTHS[month]} {...stylex.props(s.cellSlot, month === 0 && s.cellFirst)}>
                                {state === 'none' ? (
                                  <span aria-label={\`\${MONTHS[month]}, not sampled\`} role="img" {...stylex.props(s.none)}>
                                    –
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    data-cell={\`\${row},\${month}\`}
                                    aria-label={\`\${item.id} \${MONTH_NAMES[month]}, \${STATE_LABEL[state]}\`}
                                    aria-pressed={isOn}
                                    onClick={() => pick(item.id, month)}
                                    {...stylex.props(s.cell, s[state], isOn && s.cellOn)}>
                                    <StateGlyph state={state} />
                                  </button>
                                )}
                              </span>
                            );
                          })}
                          <span {...stylex.props(s.signSlot)}>
                            {isSigned ? (
                              <span {...stylex.props(s.signedText)}>Signed</span>
                            ) : isReady ? (
                              <Button
                                label="Sign off"
                                size="sm"
                                variant="secondary"
                                onClick={() => pick(item.id, states.lastIndexOf('accepted'))}
                              />
                            ) : (
                              \`\${sampled.length - done} left\`
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={400} padding={0} hasDivider label="Evidence">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} label={\`Evidence for \${control.name}\`} padding={0} width={420}>
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};