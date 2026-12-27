var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-index-detail.tsx
 * @input Deterministic fixtures only (one day of HVAC service jobs, a crew of
 *   four, and prior visits; the board clock is fixed at 10:42 AM)
 * @output Index/detail dispatch board: a grouped 44px job table whose selected
 *   row fills a job inspector with progress, site map, quote, and site history
 * @position Page template; emitted by \`astryx template table-index-detail\`
 *
 * Frame: header | crew load strip, filter bar, job table (fill) | job
 * inspector 432 (end). The table and the inspector scroll independently.
 *
 * Selection contract: one job is always selected, seeded with the first row.
 * Click a row, or use J/K or the arrow keys, to move. Site history jumps to
 * the earlier job. If a filter hides the selected job, the inspector stays.
 *
 * State contract: the inspector's primary action moves the job through
 * scheduled -> en route -> on site -> done. Moves and reassignments regroup the
 * row and update crew hours. A done job can book a follow-up.
 *
 * Responsive contract:
 * - > 1280px: all columns next to the 432px inspector.
 * - 961-1280px: Customer drops from the table; the inspector is 392px.
 * - <= 960px: the inspector replaces the list after a row is chosen, with a
 *   back button. The table gets its Customer column back above 720px.
 * - <= 720px: two-line rows (job, then customer and time); the crew strip
 *   scrolls sideways.
 *
 * Container policy: rows, rules, and one inspector; no cards.
 * Fixture policy: fixed data, inline SVG map, no clocks or network assets.
 */

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
} from 'lucide-react';

// ============= DATA =============

type Status = 'overdue' | 'hold' | 'onsite' | 'enroute' | 'scheduled' | 'done';
type Priority = 'urgent' | 'high' | 'normal';

interface Job {
  id: string;
  summary: string;
  customer: string;
  address: string;
  contact: string;
  access: string;
  tech: string;
  status: Status;
  priority: Priority;
  /** 'Jul 2' is the board's day; anything else is an earlier visit. */
  day: string;
  /** Arrival window, minutes after midnight. */
  from: number;
  to: number;
  labor: number;
  parts: number;
  travel: number;
  equipment: string;
  booked: string;
  dispatchedAt?: string;
  arrivedAt?: string;
  doneAt?: string;
  holdReason?: string;
}

const TODAY = 'Jul 2';
const NOW = 10 * 60 + 42;
const NOW_LABEL = '10:42 AM';
const SHIFT_HOURS = 8;

const CREW = ['Luis Camarena', 'Dana Whitfield', 'Marcus Osei', 'Ines Falk'];

const SITES: Record<string, Pick<Job, 'address' | 'contact' | 'access' | 'equipment'>> = {
  'Harborview Grand Hotel': {
    address: '1200 Harbor Blvd, Bayside',
    contact: 'Renata Solis, chief engineer',
    access: 'Loading dock B, then the service lift to the roof',
    equipment: 'Trane rooftop unit 3, 25 ton, 2019',
  },
  'Northgate Dental Group': {
    address: '88 Northgate Mall, Suite 210',
    contact: 'Owen Marsh, office manager',
    access: 'Front desk holds the plant room key',
    equipment: 'Carrier split system, 5 ton, 2021',
  },
  'Beacon Street Bistro': {
    address: '412 Beacon St',
    contact: 'Amara Lind, owner',
    access: 'Rear alley door, before 11 AM',
    equipment: 'Kolpak walk-in with Copeland compressor',
  },
  'Pinnacle Property': {
    address: '500 Commerce Tower, Floor 4',
    contact: 'Theo Grant, facilities',
    access: 'Sign in at security for a day badge',
    equipment: 'York rooftop unit, 15 ton, 2016',
  },
  'Elm & 5th Lofts': {
    address: '501 Elm St',
    contact: 'Priya Raman, building super',
    access: 'Basement boiler room, code at the office',
    equipment: 'Weil-McLain CGa boiler, 2011',
  },
  'Quarry Road School': {
    address: '19 Quarry Rd',
    contact: 'Hugh Bellamy, caretaker',
    access: 'Visitor pass from reception',
    equipment: 'Daikin VRV system, 12 indoor units, 2020',
  },
};

function job(
  id: string,
  summary: string,
  customer: string,
  tech: string,
  status: Status,
  priority: Priority,
  day: string,
  window: [number, number],
  quote: [labor: number, parts: number, travel: number],
  rest: Partial<Job> & Pick<Job, 'booked'>,
): Job {
  const [from, to] = window;
  const [labor, parts, travel] = quote;
  return {
    id, summary, customer, tech, status, priority, day, from, to, labor, parts,
    travel, ...SITES[customer], ...rest,
  };
}

const SEED: Job[] = [
  job('SJ-2148', 'No cooling on rooftop unit 3', 'Harborview Grand Hotel', 'Luis Camarena', 'enroute', 'urgent', TODAY, [660, 780], [560, 840, 80], {booked: 'Jul 1', dispatchedAt: '10:24 AM'}),
  job('SJ-2144', 'Boiler pilot will not stay lit', 'Elm & 5th Lofts', 'Dana Whitfield', 'overdue', 'high', TODAY, [480, 600], [420, 280, 60], {booked: 'Jun 30'}),
  job('SJ-2146', 'Walk-in freezer above setpoint', 'Beacon Street Bistro', 'Marcus Osei', 'hold', 'high', TODAY, [510, 630], [640, 1430, 80], {booked: 'Jul 1', dispatchedAt: '8:05 AM', arrivedAt: '8:31 AM', holdReason: 'Waiting on a compressor contactor, due at 1 PM'}),
  job('SJ-2149', 'Classroom units short cycling', 'Quarry Road School', 'Ines Falk', 'onsite', 'normal', TODAY, [570, 690], [480, 120, 60], {booked: 'Jul 1', dispatchedAt: '9:02 AM', arrivedAt: '9:28 AM'}),
  job('SJ-2147', 'Quarterly maintenance visit', 'Northgate Dental Group', 'Dana Whitfield', 'scheduled', 'normal', TODAY, [690, 810], [320, 40, 60], {booked: 'Jun 26'}),
  job('SJ-2145', 'Replace two suite thermostats', 'Pinnacle Property', 'Dana Whitfield', 'scheduled', 'normal', TODAY, [840, 930], [160, 110, 40], {booked: 'Jun 29'}),
  job('SJ-2151', 'Condensate leak above lobby', 'Harborview Grand Hotel', 'Luis Camarena', 'scheduled', 'high', TODAY, [840, 960], [320, 90, 80], {booked: 'Jul 2'}),
  job('SJ-2150', 'Filter change on 12 indoor units', 'Quarry Road School', 'Ines Falk', 'scheduled', 'normal', TODAY, [780, 900], [280, 210, 0], {booked: 'Jul 1'}),
  job('SJ-2143', 'Reset tripped condenser breaker', 'Pinnacle Property', 'Luis Camarena', 'done', 'high', TODAY, [450, 540], [180, 0, 40], {booked: 'Jul 1', dispatchedAt: '7:18 AM', arrivedAt: '7:40 AM', doneAt: '8:52 AM'}),
  job('SJ-2101', 'Replace compressor contactor', 'Harborview Grand Hotel', 'Marcus Osei', 'done', 'high', 'Jun 24', [540, 660], [360, 200, 80], {booked: 'Jun 23', dispatchedAt: '8:35 AM', arrivedAt: '9:06 AM', doneAt: '10:48 AM'}),
  job('SJ-2088', 'Refrigerant leak diagnostic', 'Beacon Street Bistro', 'Luis Camarena', 'done', 'normal', 'Jun 18', [660, 780], [270, 60, 60], {booked: 'Jun 16', dispatchedAt: '10:41 AM', arrivedAt: '11:04 AM', doneAt: '12:37 PM'}),
  job('SJ-2067', 'Rooftop belt and filter service', 'Pinnacle Property', 'Dana Whitfield', 'done', 'normal', 'Jun 12', [510, 600], [180, 60, 40], {booked: 'Jun 9', dispatchedAt: '8:10 AM', arrivedAt: '8:29 AM', doneAt: '9:44 AM'}),
  job('SJ-2044', 'Cooling tower fan bearing', 'Harborview Grand Hotel', 'Marcus Osei', 'done', 'high', 'May 28', [450, 600], [520, 520, 80], {booked: 'May 26', dispatchedAt: '7:12 AM', arrivedAt: '7:33 AM', doneAt: '11:20 AM'}),
  job('SJ-2019', 'Spring maintenance visit', 'Northgate Dental Group', 'Dana Whitfield', 'done', 'normal', 'Apr 15', [600, 720], [320, 40, 60], {booked: 'Apr 8', dispatchedAt: '9:44 AM', arrivedAt: '10:01 AM', doneAt: '11:32 AM'}),
];

const STATUS_LABEL: Record<Status, string> = {
  overdue: 'Overdue',
  hold: 'On hold',
  onsite: 'On site',
  enroute: 'En route',
  scheduled: 'Scheduled',
  done: 'Done',
};

const GROUPS: Array<{id: string; label: string; statuses: Status[]}> = [
  {id: 'moving', label: 'In the field', statuses: ['enroute', 'onsite']},
  {id: 'stuck', label: 'Needs attention', statuses: ['overdue', 'hold']},
  {id: 'next', label: 'Up next', statuses: ['scheduled']},
  {id: 'done', label: 'Done', statuses: ['done']},
];

const NEXT_ACTION: Record<Status, string> = {
  overdue: 'Dispatch now',
  hold: 'Resume job',
  onsite: 'Complete job',
  enroute: 'Mark arrived',
  scheduled: 'Dispatch',
  done: 'Book follow-up',
};

const total = (j: Job) => j.labor + j.parts + j.travel;
const money = (n: number) => \`$\${n.toLocaleString('en-US')}\`;
const firstName = (name: string) => name.split(' ')[0];

function clock(minutes: number, withPeriod = true) {
  const hour = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const text = \`\${hour % 12 || 12}\${rest ? \`:\${String(rest).padStart(2, '0')}\` : ''}\`;
  return withPeriod ? \`\${text} \${hour < 12 ? 'AM' : 'PM'}\` : text;
}
function windowLabel(j: Pick<Job, 'from' | 'to'>) {
  const isSamePeriod = j.from < 720 === j.to < 720;
  return \`\${clock(j.from, !isSamePeriod)} – \${clock(j.to)}\`;
}

// ============= STYLES =============

const PHONE = '@media (max-width: 720px)';
const HOVER = '@media (hover: hover)';
const STILL = '@media (prefers-reduced-motion: reduce)';
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

// Product hues live in inline custom properties on the root: the StyleX CSS
// pass rewrites a light-dark() literal into a fallback that ignores the
// page's own color-scheme, while an inline var keeps the native function.
const HUES = {
  '--tid-brand': 'light-dark(#C2470A, #FF9550)',
  '--tid-brand-soft': 'light-dark(#FDEEE4, #3A2618)',
  '--tid-group': 'light-dark(#F7F8FA, #19191B)',
  '--tid-land': 'light-dark(#EEF1EC, #26292A)',
  '--tid-block': 'light-dark(#E3E7E0, #2E3233)',
  '--tid-street': 'light-dark(#FFFFFF, #43484A)',
  '--tid-water': 'light-dark(#CFE3F0, #1F3442)',
  '--tid-park': 'light-dark(#CFE6CC, #263C2B)',
} as CSSProperties;
const BRAND = 'var(--tid-brand)';
const GROUP = 'var(--tid-group)';

const enter = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(4px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '14px',
    lineHeight: '20px',
  },
  gutter: {paddingInline: {default: '20px', [PHONE]: '16px'}},
  subtle: {
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  small: {
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  clip: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  nums: {fontVariantNumeric: 'tabular-nums'},
  hidePhone: {display: {default: null, [PHONE]: 'none'}},
  spacer: {flexGrow: 1},

  header: {display: 'flex', alignItems: 'center', gap: '12px', height: '56px'},
  mark: {width: '28px', height: '28px', flexShrink: 0, color: BRAND},
  titleBlock: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '10px',
    flexGrow: 1,
    minWidth: 0,
  },
  title: {fontSize: '17px', lineHeight: '24px', letterSpacing: '-0.01em'},

  // Crew load strip
  crew: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [PHONE]: 'repeat(4, 164px)',
    },
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  crewItem: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: '10px',
    alignItems: 'center',
    textAlign: 'start',
    paddingBlock: '12px',
    paddingInline: {default: '20px 12px', [PHONE]: '16px 10px'},
    borderWidth: 0,
    borderInlineEndWidth: {default: '1px', ':last-child': 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    color: 'inherit',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineOffset: '-2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  crewOn: {backgroundColor: {default: 'var(--tid-brand-soft)', ':hover': 'var(--tid-brand-soft)'}},
  crewName: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '8px',
    fontSize: '13px',
    lineHeight: '18px',
    fontWeight: 500,
  },
  crewHours: {
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  // A shift is eight cells; each fills as hours are booked.
  shift: {display: 'flex', gap: '2px', marginBlockStart: '6px'},
  shiftCell: {
    position: 'relative',
    height: '4px',
    flexGrow: 1,
    borderRadius: '1px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  shiftFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: BRAND,
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [STILL]: '0ms'},
  },

  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
    paddingBlock: '10px',
  },
  search: {width: {default: '260px', [PHONE]: '100%'}},
  hint: {
    display: {default: 'inline-flex', '@media (max-width: 960px)': 'none'},
    alignItems: 'center',
    gap: '6px',
  },

  // Table
  table: {
    tableLayout: 'fixed',
    width: '100%',
    borderCollapse: 'separate',
    borderSpacing: 0,
  },
  th: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: '32px',
    padding: 0,
    paddingInline: '10px',
    fontSize: '12px',
    fontWeight: 500,
    textAlign: 'start',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  end: {textAlign: 'end'},
  edgeStart: {paddingInlineStart: {default: '20px', [PHONE]: '16px'}},
  edgeEnd: {paddingInlineEnd: {default: '20px', [PHONE]: '16px'}},
  groupCell: {
    height: '32px',
    padding: 0,
    paddingInline: {default: '20px', [PHONE]: '16px'},
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 600,
    textAlign: 'start',
    backgroundColor: GROUP,
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  groupLine: {display: 'flex', alignItems: 'center', gap: '8px'},
  groupMeta: {
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  row: {
    cursor: 'pointer',
    scrollMarginBlock: '72px 24px',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
  },
  rowOn: {
    backgroundColor: {default: 'var(--tid-brand-soft)', ':hover': 'var(--tid-brand-soft)'},
  },
  td: {
    height: {default: '44px', [PHONE]: '60px'},
    padding: 0,
    paddingInline: '10px',
    fontSize: '13px',
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    fontVariantNumeric: 'tabular-nums',
    verticalAlign: 'middle',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  idCell: {display: 'flex', alignItems: 'center', gap: '8px'},
  code: {
    fontFamily: 'var(--font-family-code)',
    fontSize: '12px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  jobButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: '4px',
    font: 'inherit',
    fontWeight: 500,
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineWidth: '2px',
    outlineOffset: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  second: {display: 'flex', gap: '8px', marginBlockStart: '2px'},
  person: {display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0},

  // Arrival window on a 7 AM to 5 PM lane, with the board clock as a line.
  laneWrap: {display: 'flex', flexDirection: 'column', gap: '5px'},
  laneLabel: {fontSize: '12px', lineHeight: '14px'},
  lane: {
    position: 'relative',
    height: '4px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  laneBar: {
    position: 'absolute',
    insetBlock: 0,
    borderRadius: '2px',
    backgroundColor: 'var(--color-text-secondary)',
  },
  laneActive: {backgroundColor: BRAND},
  laneLate: {backgroundColor: 'var(--color-error)'},
  laneNow: {
    position: 'absolute',
    insetBlock: '-2px',
    width: '1px',
    backgroundColor: 'var(--color-text-primary)',
  },
  glyph: {width: '16px', height: '16px', flexShrink: 0, display: 'block'},

  empty: {paddingBlock: '72px', paddingInline: '16px'},

  // Inspector
  inspector: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  inspectorBar: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    height: '44px',
    paddingInline: {default: '20px 12px', [PHONE]: '8px 12px'},
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    paddingBlock: '18px 32px',
    paddingInline: {default: '20px', [PHONE]: '16px'},
    animationName: {default: enter, [STILL]: 'none'},
    animationDuration: '220ms',
    animationTimingFunction: EASE,
  },
  statusLine: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '13px',
    lineHeight: '20px',
    fontWeight: 500,
  },
  jobTitle: {
    marginBlockStart: '8px',
    fontSize: '20px',
    lineHeight: '26px',
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  siteLine: {marginBlockStart: '4px'},
  actionRow: {display: 'flex', flexWrap: 'wrap', gap: '8px', marginBlockStart: '16px'},
  note: {
    marginBlockStart: '14px',
    paddingBlock: '8px',
    paddingInline: '12px',
    borderRadius: 'var(--radius-inner)',
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-warning)',
    backgroundColor: 'var(--color-warning-muted)',
  },
  noteLate: {
    color: 'var(--color-text-error)',
    backgroundColor: 'var(--color-error-muted)',
  },

  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: '4px',
    margin: 0,
    padding: 0,
    listStyleType: 'none',
  },
  stepBar: {
    height: '4px',
    marginBlockEnd: '8px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-overlay-pressed)',
    transitionProperty: 'background-color',
    transitionDuration: '240ms',
  },
  stepBarOn: {backgroundColor: BRAND},
  stepLabel: {fontSize: '12px', lineHeight: '16px', fontWeight: 500},
  stepOff: {fontWeight: 400, color: 'var(--color-text-secondary)'},

  map: {
    position: 'relative',
    height: '148px',
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    backgroundColor: 'var(--tid-land)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  mapSvg: {display: 'block', width: '100%', height: '100%'},
  mapChip: {
    position: 'absolute',
    insetInlineStart: '10px',
    bottom: '10px',
    paddingBlock: '4px',
    paddingInline: '10px',
    borderRadius: 'var(--radius-inner)',
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-low)',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr)',
    margin: 0,
    marginBlockStart: '14px',
    fontSize: '13px',
    lineHeight: '20px',
  },
  dt: {paddingBlock: '4px', color: 'var(--color-text-secondary)'},
  dd: {margin: 0, paddingBlock: '4px'},

  sectionHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBlockEnd: '10px',
  },
  h3: {fontSize: '13px', lineHeight: '20px', fontWeight: 600},
  quoteBar: {display: 'flex', gap: '2px', height: '8px', marginBlockEnd: '10px'},
  quotePart: {
    height: '100%',
    borderRadius: '2px',
    minWidth: '4px',
    backgroundColor: BRAND,
  },
  quoteMid: {opacity: 0.6},
  quoteLow: {opacity: 0.28},
  quoteRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '28px',
    fontSize: '13px',
    fontVariantNumeric: 'tabular-nums',
  },
  swatch: {width: '8px', height: '8px', borderRadius: '2px', backgroundColor: BRAND},

  history: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: '8px',
    width: 'calc(100% + 16px)',
    height: '36px',
    marginInline: '-8px',
    paddingInline: '8px',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    font: 'inherit',
    fontSize: '13px',
    textAlign: 'start',
    color: 'inherit',
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },

  form: {display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px'},
  formPair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px'},
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: '8px'},
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

// ============= GLYPHS =============

/** Dispatch mark: a service van seen from the side. */
function VanMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="currentColor" />
      <path
        d="M5.5 9.5h10v8.5h-10zM16.8 11.8h3.1c.4 0 .8.2 1 .6l1.6 2.7v2.9h-5.7z"
        fill="var(--color-background-surface)"
      />
      <g
        fill="var(--color-background-surface)"
        stroke="currentColor"
        strokeWidth="1.6">
        <circle cx="9.6" cy="18.6" r="2.3" />
        <circle cx="18.8" cy="18.6" r="2.3" />
      </g>
    </svg>
  );
}

const STATUS_HUE: Record<Status, string> = {
  overdue: 'var(--color-error)',
  hold: 'var(--color-warning)',
  onsite: BRAND,
  enroute: BRAND,
  scheduled: 'var(--color-text-secondary)',
  done: 'var(--color-success)',
};

/** Status as a ring that fills while the visit moves along. */
function StatusGlyph({status}: {status: Status}) {
  const hue = STATUS_HUE[status];
  const sweep = {enroute: 0.4, onsite: 0.75}[status as 'enroute' | 'onsite'];
  return (
    <svg
      viewBox="0 0 16 16"
      role="img"
      aria-label={STATUS_LABEL[status]}
      {...stylex.props(s.glyph)}>
      {status === 'done' ? (
        <>
          <circle cx="8" cy="8" r="7" fill={hue} />
          <path
            d="m5 8.2 2.1 2.1L11 6.2"
            fill="none"
            stroke="var(--color-background-surface)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <circle
          cx="8"
          cy="8"
          r="6.2"
          fill="none"
          stroke={hue}
          strokeWidth="1.6"
          strokeDasharray={status === 'scheduled' ? '2.2 1.7' : undefined}
        />
      )}
      {sweep != null && (
        <circle
          cx="8"
          cy="8"
          r="2"
          fill="none"
          stroke={hue}
          strokeWidth="4"
          pathLength="1"
          strokeDasharray={\`\${sweep} 1\`}
          transform="rotate(-90 8 8)"
        />
      )}
      {status === 'hold' && (
        <path d="M6.6 5.8v4.4M9.4 5.8v4.4" stroke={hue} strokeWidth="1.6" strokeLinecap="round" />
      )}
      {status === 'overdue' && (
        <path d="M8 4.8v3.6M8 10.9v.1" stroke={hue} strokeWidth="1.7" strokeLinecap="round" />
      )}
    </svg>
  );
}

function PriorityGlyph({priority}: {priority: Priority}) {
  if (priority === 'normal') return null;
  if (priority === 'urgent') {
    return (
      <svg viewBox="0 0 16 16" role="img" aria-label="Urgent" {...stylex.props(s.glyph)}>
        <rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="var(--color-error)" />
        <path
          d="M8 4.6v4M8 11.2v.1"
          stroke="var(--color-on-error)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" role="img" aria-label="High priority" {...stylex.props(s.glyph)}>
      {[0, 1, 2].map(i => (
        <rect
          key={i}
          x={2 + i * 4.4}
          y={10 - i * 3.5}
          width="3"
          height={4 + i * 3.5}
          rx="1"
          fill="var(--color-text-secondary)"
        />
      ))}
    </svg>
  );
}

function ArrivalLane({job: j}: {job: Job}) {
  if (j.day !== TODAY) {
    return <span {...stylex.props(s.subtle)}>{j.day}</span>;
  }
  const pos = (m: number) => Math.min(100, Math.max(0, ((m - 420) / 600) * 100));
  return (
    <span {...stylex.props(s.laneWrap)}>
      <span {...stylex.props(s.laneLabel)}>{windowLabel(j)}</span>
      <span aria-hidden="true" {...stylex.props(s.lane)}>
        <span
          {...stylex.props(
            s.laneBar,
            (j.status === 'enroute' || j.status === 'onsite') && s.laneActive,
            j.status === 'overdue' && s.laneLate,
          )}
          style={{insetInlineStart: \`\${pos(j.from)}%\`, width: \`\${pos(j.to) - pos(j.from)}%\`}}
        />
        <span {...stylex.props(s.laneNow)} style={{insetInlineStart: \`\${pos(NOW)}%\`}} />
      </span>
    </span>
  );
}

// ============= INSPECTOR =============

const STREET_X = [34, 92, 158, 214, 286, 348];
const STREET_Y = [22, 60, 104, 138];

/** Street map drawn from the job id, so each site has its own fixed layout. */
function SiteMap({job: j}: {job: Job}) {
  const seed = Number(j.id.slice(3)) + j.address.length;
  const siteX = STREET_X[3 + (j.address.length % 2)];
  const siteY = STREET_Y[1];
  const vanX = STREET_X[seed % 2];
  const vanY = STREET_Y[2];
  const isMoving = j.status === 'enroute';
  const minutes = 5 + (seed % 9);
  const chip = {
    enroute: \`\${firstName(j.tech)} is \${minutes} min away\`,
    onsite: \`\${firstName(j.tech)} on site since \${j.arrivedAt}\`,
    hold: \`Paused, on site since \${j.arrivedAt ?? NOW_LABEL}\`,
    overdue: \`Window closed at \${clock(j.to)}\`,
    scheduled: \`Arrives \${windowLabel(j)}\`,
    done: \`Finished \${j.day === TODAY ? 'today' : j.day}, \${j.doneAt}\`,
  }[j.status];

  return (
    <div {...stylex.props(s.map)}>
      <svg
        viewBox="0 0 392 148"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={\`Map of \${j.address}\`}
        {...stylex.props(s.mapSvg)}>
        <path d="M-10 -10H70C52 18 58 34 30 58S-10 90 -10 90z" fill="var(--tid-water)" />
        {STREET_X.map((x, i) =>
          STREET_Y.slice(0, 3).map((y, k) => (
            <rect
              key={\`\${x}-\${y}\`}
              x={x + 6}
              y={y + 6}
              width={(STREET_X[i + 1] ?? 410) - x - 12}
              height={STREET_Y[k + 1] - y - 12}
              rx="3"
              fill={(i * 3 + k + seed) % 7 === 0 ? 'var(--tid-park)' : 'var(--tid-block)'}
            />
          )),
        )}
        <g fill="none" stroke="var(--tid-street)" strokeWidth="5" strokeLinecap="round">
          {STREET_X.map(x => (
            <path key={x} d={\`M\${x} -10V160\`} />
          ))}
          {STREET_Y.map(y => (
            <path key={y} d={\`M-10 \${y}H410\`} />
          ))}
          <path d="M-10 128 158 60 300 -10" strokeWidth="8" />
        </g>
        {isMoving && (
          <>
            <path
              d={\`M\${vanX} \${vanY}H\${siteX}V\${siteY}\`}
              fill="none"
              stroke={BRAND}
              strokeWidth="4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle
              cx={vanX}
              cy={vanY}
              r="7"
              fill={BRAND}
              stroke="var(--color-background-surface)"
              strokeWidth="2.5"
            />
          </>
        )}
        <circle cx={siteX} cy={siteY} r="15" fill={BRAND} opacity="0.2" />
        <path
          d={\`M\${siteX} \${siteY + 4}c-6-7-9-10-9-15a9 9 0 1 1 18 0c0 5-3 8-9 15z\`}
          fill={BRAND}
          stroke="var(--color-background-surface)"
          strokeWidth="2"
        />
        <circle cx={siteX} cy={siteY - 11} r="3" fill="var(--color-background-surface)" />
      </svg>
      <span {...stylex.props(s.mapChip)}>{chip}</span>
    </div>
  );
}

function VisitSteps({job: j}: {job: Job}) {
  const steps: Array<[string, string | undefined]> = [
    ['Booked', j.booked],
    ['En route', j.dispatchedAt],
    ['On site', j.arrivedAt],
    ['Done', j.doneAt],
  ];
  return (
    <ol aria-label="Visit progress" {...stylex.props(s.steps)}>
      {steps.map(([label, time]) => (
        <li key={label}>
          <div {...stylex.props(s.stepBar, time != null && s.stepBarOn)} />
          <div {...stylex.props(s.stepLabel, time == null && s.stepOff)}>{label}</div>
          <div {...stylex.props(s.small, s.nums)}>{time ?? '–'}</div>
        </li>
      ))}
    </ol>
  );
}

function Quote({job: j}: {job: Job}) {
  const lines = [
    {label: 'Labor', value: j.labor, tone: undefined},
    {label: 'Parts', value: j.parts, tone: s.quoteMid},
    {label: 'Travel', value: j.travel, tone: s.quoteLow},
  ].filter(line => line.value > 0);
  return (
    <section>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={3} xstyle={s.h3}>
          Quote
        </Heading>
        <span {...stylex.props(s.h3, s.nums)}>{money(total(j))}</span>
      </div>
      <div aria-hidden="true" {...stylex.props(s.quoteBar)}>
        {lines.map(line => (
          <span
            key={line.label}
            {...stylex.props(s.quotePart, line.tone)}
            style={{flexGrow: line.value, flexBasis: 0}}
          />
        ))}
      </div>
      {lines.map(line => (
        <div key={line.label} {...stylex.props(s.quoteRow)}>
          <span {...stylex.props(s.swatch, line.tone)} />
          <span {...stylex.props(s.spacer)}>{line.label}</span>
          {money(line.value)}
        </div>
      ))}
    </section>
  );
}

function JobInspector({
  job: j,
  history,
  isNarrow,
  position,
  count,
  onBack,
  onStep,
  onSelect,
  onAdvance,
  onHold,
  onAssign,
}: {
  job: Job;
  history: Job[];
  isNarrow: boolean;
  position: number;
  count: number;
  onBack: () => void;
  onStep: (delta: number) => void;
  onSelect: (id: string) => void;
  onAdvance: () => void;
  onHold: () => void;
  onAssign: (tech: string) => void;
}) {
  return (
    <div {...stylex.props(s.inspector)}>
      <div {...stylex.props(s.inspectorBar)}>
        {isNarrow && (
          <IconButton
            label="Back to jobs"
            variant="ghost"
            size="sm"
            icon={<Icon icon={ArrowLeftIcon} size="sm" />}
            onClick={onBack}
          />
        )}
        <span {...stylex.props(s.code)}>{j.id}</span>
        <span {...stylex.props(s.spacer)} />
        {position >= 0 && (
          <span {...stylex.props(s.small, s.nums)}>
            {position + 1} of {count}
          </span>
        )}
        <IconButton
          label="Previous job"
          variant="ghost"
          size="sm"
          isDisabled={position <= 0}
          icon={<Icon icon={ChevronUpIcon} size="sm" />}
          onClick={() => onStep(-1)}
        />
        <IconButton
          label="Next job"
          variant="ghost"
          size="sm"
          isDisabled={position >= count - 1}
          icon={<Icon icon={ChevronDownIcon} size="sm" />}
          onClick={() => onStep(1)}
        />
      </div>

      <div key={j.id} {...stylex.props(s.body)}>
        <section>
          <div {...stylex.props(s.statusLine)}>
            <StatusGlyph status={j.status} />
            {STATUS_LABEL[j.status]}
            {j.priority !== 'normal' && (
              <>
                <span {...stylex.props(s.spacer)} />
                <PriorityGlyph priority={j.priority} />
                <span {...stylex.props(s.subtle)}>
                  {j.priority === 'urgent' ? 'Urgent' : 'High priority'}
                </span>
              </>
            )}
          </div>
          <Heading level={2} xstyle={s.jobTitle}>
            {j.summary}
          </Heading>
          <div {...stylex.props(s.subtle, s.siteLine)}>
            {j.customer}, {j.address}
          </div>
          <div {...stylex.props(s.actionRow)}>
            <Button
              label={NEXT_ACTION[j.status]}
              variant="primary"
              onClick={onAdvance}
            />
            {(j.status === 'onsite' || j.status === 'enroute' || j.status === 'scheduled') && (
              <Button
                label="Hold"
                variant="secondary"
                icon={<Icon icon={PauseIcon} size="sm" />}
                onClick={onHold}
              />
            )}
            {j.status !== 'done' && (
              <Selector
                label="Technician"
                isLabelHidden
                width={150}
                options={CREW}
                value={j.tech}
                onChange={onAssign}
              />
            )}
          </div>
          {j.status === 'hold' && (
            <div {...stylex.props(s.note)}>{j.holdReason ?? 'Held by dispatch'}</div>
          )}
          {j.status === 'overdue' && (
            <div {...stylex.props(s.note, s.noteLate)}>
              No one was sent in the {windowLabel(j)} window
            </div>
          )}
        </section>

        <VisitSteps job={j} />

        <section>
          <SiteMap job={j} />
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(s.dt)}>Equipment</dt>
            <dd {...stylex.props(s.dd)}>{j.equipment}</dd>
            <dt {...stylex.props(s.dt)}>Contact</dt>
            <dd {...stylex.props(s.dd)}>{j.contact}</dd>
            <dt {...stylex.props(s.dt)}>Access</dt>
            <dd {...stylex.props(s.dd)}>{j.access}</dd>
            {j.status === 'done' && (
              <>
                <dt {...stylex.props(s.dt)}>Technician</dt>
                <dd {...stylex.props(s.dd)}>{j.tech}</dd>
              </>
            )}
          </dl>
        </section>

        <Quote job={j} />

        <section>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={3} xstyle={s.h3}>
              Other jobs at this site
            </Heading>
            {history.length > 0 && (
              <span {...stylex.props(s.small)}>{history.length}</span>
            )}
          </div>
          {history.length === 0 ? (
            <span {...stylex.props(s.subtle)}>This is the first visit.</span>
          ) : (
            history.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                {...stylex.props(s.history)}>
                <span {...stylex.props(s.subtle)}>{item.day}</span>
                <span {...stylex.props(s.clip)}>{item.summary}</span>
                <span {...stylex.props(s.subtle)}>{money(total(item))}</span>
              </button>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

// ============= NEW JOB =============

const STARTS = [780, 840, 900, 960];

function NewJobDialog({
  isOpen,
  onOpenChange,
  onCreate,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreate: (draft: {summary: string; customer: string; tech: string; from: number}) => void;
}) {
  const [summary, setSummary] = useState('');
  const [customer, setCustomer] = useState(Object.keys(SITES)[0]);
  const [tech, setTech] = useState(CREW[0]);
  const [from, setFrom] = useState(String(STARTS[0]));
  const [hasError, setHasError] = useState(false);
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={460} purpose="form">
      <DialogHeader
        title="New job"
        subtitle="Adds a two-hour visit to today’s board."
        onOpenChange={onOpenChange}
      />
      <form
        {...stylex.props(s.form)}
        onSubmit={event => {
          event.preventDefault();
          if (!summary.trim()) {
            setHasError(true);
            return;
          }
          onCreate({summary: summary.trim(), customer, tech, from: Number(from)});
          setSummary('');
        }}>
        <TextInput
          label="What needs doing"
          placeholder="Noisy condenser fan"
          value={summary}
          hasAutoFocus
          onChange={value => {
            setSummary(value);
            setHasError(false);
          }}
          status={hasError ? {type: 'error', message: 'Describe the job.'} : undefined}
        />
        <Selector
          label="Customer"
          options={Object.keys(SITES)}
          value={customer}
          onChange={setCustomer}
        />
        <div {...stylex.props(s.formPair)}>
          <Selector label="Technician" options={CREW} value={tech} onChange={setTech} />
          <Selector
            label="Starts"
            options={STARTS.map(m => ({value: String(m), label: clock(m)}))}
            value={from}
            onChange={setFrom}
          />
        </div>
        <div {...stylex.props(s.formActions)}>
          <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button label="Add job" variant="primary" type="submit" />
        </div>
      </form>
    </Dialog>
  );
}

// ============= PAGE =============

export default function TableIndexDetailTemplate() {
  const [jobs, setJobs] = useState(SEED);
  const [selectedId, setSelectedId] = useState(SEED[0].id);
  const [isShowingDetail, setIsShowingDetail] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'open' | 'all'>('all');
  const [tech, setTech] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [message, setMessage] = useState('');
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const isPhone = useMediaQuery('(max-width: 720px)');
  const isNarrow = useMediaQuery('(max-width: 960px)');
  const isMid = useMediaQuery('(max-width: 1280px)');
  const hasCustomer = !isPhone && (!isMid || isNarrow);
  const columnCount = isPhone ? 2 : hasCustomer ? 6 : 5;

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matching = jobs.filter(
      j =>
        (scope === 'all' || j.status !== 'done') &&
        (tech == null || j.tech === tech) &&
        \`\${j.id} \${j.summary} \${j.customer} \${j.address} \${j.tech}\`
          .toLowerCase()
          .includes(needle),
    );
    return GROUPS.map(group => ({
      ...group,
      jobs: matching.filter(j => group.statuses.includes(j.status)),
    })).filter(group => group.jobs.length > 0);
  }, [jobs, query, scope, tech]);
  const ordered = useMemo(() => groups.flatMap(group => group.jobs), [groups]);

  const selected = jobs.find(j => j.id === selectedId) ?? jobs[0];
  const position = ordered.findIndex(j => j.id === selectedId);
  const history = jobs.filter(
    j => j.customer === selected.customer && j.id !== selected.id,
  );
  const openCount = jobs.filter(j => j.status !== 'done').length;

  const hoursFor = (name: string) =>
    jobs
      .filter(j => j.tech === name && j.day === TODAY)
      .reduce((sum, j) => sum + (j.to - j.from) / 60, 0);

  const select = (id: string) => {
    setSelectedId(id);
    setIsShowingDetail(true);
  };
  const step = (delta: number) => {
    const next =
      position < 0 ? ordered[0] : ordered[Math.min(ordered.length - 1, Math.max(0, position + delta))];
    if (!next) return;
    setSelectedId(next.id);
    rowRefs.current.get(next.id)?.scrollIntoView({block: 'nearest'});
  };
  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (target?.closest('input, textarea, select, dialog, [role="listbox"], [role="combobox"], [role="radiogroup"]')) return;
      const delta = {j: 1, ArrowDown: 1, k: -1, ArrowUp: -1}[event.key];
      if (delta == null) return;
      event.preventDefault();
      stepRef.current(delta);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const patch = (id: string, change: Partial<Job>, note: string) => {
    setJobs(prev => prev.map(j => (j.id === id ? {...j, ...change} : j)));
    setMessage(\`\${id}: \${note}\`);
  };

  const addJob = (draft: Job) => {
    setJobs(prev => [...prev, draft]);
    setQuery('');
    setTech(null);
    setSelectedId(draft.id);
    setMessage(\`\${draft.id} added\`);
  };
  const nextId = () =>
    \`SJ-\${Math.max(...jobs.map(j => Number(j.id.slice(3)))) + 1}\`;

  const advance = () => {
    const j = selected;
    if (j.status === 'scheduled' || j.status === 'overdue') {
      patch(j.id, {status: 'enroute', dispatchedAt: NOW_LABEL}, 'dispatched');
    } else if (j.status === 'enroute') {
      patch(j.id, {status: 'onsite', arrivedAt: NOW_LABEL}, 'on site');
    } else if (j.status === 'hold') {
      const status = j.arrivedAt ? 'onsite' : j.dispatchedAt ? 'enroute' : 'scheduled';
      patch(j.id, {status, holdReason: undefined}, 'resumed');
    } else if (j.status === 'onsite') {
      patch(j.id, {status: 'done', doneAt: NOW_LABEL}, 'done');
    } else {
      addJob({
        ...j,
        id: nextId(),
        summary: \`Follow-up: \${j.summary[0].toLowerCase()}\${j.summary.slice(1)}\`,
        status: 'scheduled',
        priority: 'normal',
        day: TODAY,
        from: 900,
        to: 960,
        labor: 160,
        parts: 0,
        booked: TODAY,
        dispatchedAt: undefined,
        arrivedAt: undefined,
        doneAt: undefined,
      });
    }
  };

  const inspector = (
    <JobInspector
      job={selected}
      history={history}
      isNarrow={isNarrow}
      position={position}
      count={ordered.length}
      onBack={() => setIsShowingDetail(false)}
      onStep={step}
      onSelect={select}
      onAdvance={advance}
      onHold={() => patch(selected.id, {status: 'hold'}, 'on hold')}
      onAssign={name => patch(selected.id, {tech: name}, \`assigned to \${name}\`)}
    />
  );

  const headerCells: Array<[label: string, width: number | undefined, isEnd?: boolean]> = isPhone
    ? [['Job', undefined], ['Quote', 88, true]]
    : [
        ['Job ID', 122],
        ['Job', undefined],
        ...(hasCustomer ? [['Customer', 184] as [string, number]] : []),
        ['Arrival', 150],
        ['Technician', 128],
        ['Quote', 86, true],
      ];

  return (
    <div {...stylex.props(s.root)} style={HUES}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header, s.gutter)}>
              <VanMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Dispatch
                </Heading>
                <span {...stylex.props(s.subtle, s.nums, s.clip)}>
                  Thu, Jul 2, {NOW_LABEL}
                </span>
              </div>
              <Button
                label="New job"
                variant="primary"
                size="sm"
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={() => setIsCreating(true)}
              />
            </div>
          </LayoutHeader>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel
              hasDivider
              padding={0}
              width={isMid ? 392 : 432}
              label="Job details">
              {inspector}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} label="Jobs">
            {isNarrow && isShowingDetail ? (
              inspector
            ) : (
              <>
                <div role="group" aria-label="Filter by technician" {...stylex.props(s.crew)}>
                  {CREW.map(name => {
                    const hours = hoursFor(name);
                    const isOn = tech === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={isOn}
                        aria-label={\`\${name}, \${hours} of \${SHIFT_HOURS} hours booked\`}
                        onClick={() => setTech(isOn ? null : name)}
                        {...stylex.props(s.crewItem, isOn && s.crewOn)}>
                        <Avatar name={name} size={24} alt="" />
                        <span {...stylex.props(s.clip)}>
                          <span {...stylex.props(s.crewName)}>
                            <span {...stylex.props(s.clip)}>{firstName(name)}</span>
                            <span {...stylex.props(s.crewHours)}>
                              {isPhone ? \`\${hours}/\${SHIFT_HOURS} h\` : \`\${hours} of \${SHIFT_HOURS} h\`}
                            </span>
                          </span>
                          <span {...stylex.props(s.shift)}>
                            {Array.from({length: SHIFT_HOURS}, (_, i) => (
                              <span key={i} {...stylex.props(s.shiftCell)}>
                                <span
                                  {...stylex.props(s.shiftFill)}
                                  style={{width: \`\${Math.min(1, Math.max(0, hours - i)) * 100}%\`}}
                                />
                              </span>
                            ))}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div {...stylex.props(s.bar, s.gutter)}>
                  <div {...stylex.props(s.search)}>
                    <TextInput
                      label="Search jobs"
                      isLabelHidden
                      size="sm"
                      width="100%"
                      placeholder="Search job, site, or ID"
                      startIcon={SearchIcon}
                      hasClear
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  <SegmentedControl
                    label="Jobs shown"
                    size="sm"
                    value={scope}
                    onChange={value => setScope(value as 'open' | 'all')}>
                    <SegmentedControlItem value="all" label={\`All \${jobs.length}\`} />
                    <SegmentedControlItem value="open" label={\`Open \${openCount}\`} />
                  </SegmentedControl>
                  <span {...stylex.props(s.spacer)} />
                  <span {...stylex.props(s.small, s.hint)}>
                    <Kbd keys="j" />
                    <Kbd keys="k" />
                    to move
                  </span>
                </div>

                {ordered.length === 0 ? (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      title="No jobs match"
                      description="Clear the search or pick another technician."
                      icon={<Icon icon={SearchXIcon} size="lg" />}
                      actions={
                        <Button
                          label="Clear filters"
                          variant="secondary"
                          onClick={() => {
                            setQuery('');
                            setTech(null);
                            setScope('all');
                          }}
                        />
                      }
                    />
                  </div>
                ) : (
                  <table aria-label="Service jobs" {...stylex.props(s.table)}>
                    <TableHeader>
                      <TableRow isHeaderRow>
                        {headerCells.map(([label, width, isEnd], i) => (
                          <TableHeaderCell
                            key={label}
                            xstyle={[
                              s.th,
                              isEnd && s.end,
                              i === 0 && s.edgeStart,
                              i === headerCells.length - 1 && s.edgeEnd,
                            ]}
                            style={{width}}>
                            {label}
                          </TableHeaderCell>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groups.map(group => (
                        <Fragment key={group.id}>
                          <TableRow>
                            <TableCell
                              colSpan={columnCount}
                              xstyle={s.groupCell}>
                              <span {...stylex.props(s.groupLine)}>
                                {group.label}
                                <span {...stylex.props(s.groupMeta)}>{group.jobs.length}</span>
                                <span {...stylex.props(s.spacer)} />
                                <span {...stylex.props(s.groupMeta)}>
                                  {money(group.jobs.reduce((sum, j) => sum + total(j), 0))}
                                </span>
                              </span>
                            </TableCell>
                          </TableRow>
                          {group.jobs.map(j => {
                            const isOn = j.id === selectedId && !isNarrow;
                            return (
                              <TableRow
                                key={j.id}
                                ref={node => {
                                  if (node) rowRefs.current.set(j.id, node);
                                  else rowRefs.current.delete(j.id);
                                }}
                                aria-current={isOn ? 'true' : undefined}
                                onClick={() => select(j.id)}
                                xstyle={[s.row, isOn && s.rowOn]}>
                                {!isPhone && (
                                  <TableCell xstyle={[s.td, s.edgeStart]}>
                                    <span {...stylex.props(s.idCell)}>
                                      <StatusGlyph status={j.status} />
                                      <span {...stylex.props(s.code)}>{j.id}</span>
                                    </span>
                                  </TableCell>
                                )}
                                <TableCell xstyle={[s.td, isPhone && s.edgeStart]}>
                                  <button type="button" {...stylex.props(s.jobButton)}>
                                    {isPhone && <StatusGlyph status={j.status} />}
                                    <span {...stylex.props(s.clip)}>{j.summary}</span>
                                    <PriorityGlyph priority={j.priority} />
                                  </button>
                                  {isPhone && (
                                    <div {...stylex.props(s.small, s.second)}>
                                      <span {...stylex.props(s.clip)}>{j.customer}</span>
                                      <span>{j.day === TODAY ? windowLabel(j) : j.day}</span>
                                    </div>
                                  )}
                                </TableCell>
                                {hasCustomer && <TableCell xstyle={s.td}>{j.customer}</TableCell>}
                                {!isPhone && (
                                  <TableCell xstyle={s.td}>
                                    <ArrivalLane job={j} />
                                  </TableCell>
                                )}
                                {!isPhone && (
                                  <TableCell xstyle={s.td}>
                                    <span {...stylex.props(s.person)}>
                                      <Avatar name={j.tech} size={20} alt="" />
                                      <span {...stylex.props(s.clip)}>{firstName(j.tech)}</span>
                                    </span>
                                  </TableCell>
                                )}
                                <TableCell xstyle={[s.td, s.end, s.edgeEnd]}>
                                  {money(total(j))}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </Fragment>
                      ))}
                    </TableBody>
                  </table>
                )}
              </>
            )}
            <div role="status" {...stylex.props(s.srOnly)}>
              {message}
            </div>
          </LayoutContent>
        }
      />
      <NewJobDialog
        isOpen={isCreating}
        onOpenChange={setIsCreating}
        onCreate={draft => {
          addJob(
            job(nextId(), draft.summary, draft.customer, draft.tech, 'scheduled', 'normal', TODAY,
              [draft.from, draft.from + 120], [320, 0, 60], {booked: TODAY}),
          );
          setIsCreating(false);
        }}
      />
    </div>
  );
}
`;export{e as default};