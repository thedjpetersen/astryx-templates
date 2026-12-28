var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Offboarding — one person’s last two weeks. When each account switches off,
 * who takes over the work, how the laptop comes home, and what the final
 * paycheck holds. Shown for Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, who is leaving, turn everything off) |
 * LayoutContent: the last-day calendar with one lane for each account, then
 * handover and equipment side by side | LayoutPanel end 360: final pay.
 *
 * The last day drives the page. Pick another day in the calendar and every
 * lane, the working days left, and the paycheck move with it.
 *
 * Responsive contract:
 * - >=1200px: calendar and final pay together.
 * - 760 to 1199px: final pay moves below equipment.
 * - <760px: each lane drops under its name, days show the date only, and
 *   handover stacks over equipment.
 *
 * Container policy: rows and lanes. The paycheck is one sheet of paper, not a
 * set of tiles.
 *
 * Fixture policy: a fixed Thursday, July 16, 2026. No clocks or randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {
  CheckIcon,
  CreditCardIcon,
  DoorOpenIcon,
  FileSignatureIcon,
  FolderIcon,
  HandshakeIcon,
  MailIcon,
  MessageCircleIcon,
  PowerIcon,
  ReceiptTextIcon,
  ShieldIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= CALENDAR =============

/** Working days in the last July pay period. Today is the first one. */
const DAYS = [
  {name: 'Thu', date: 16},
  {name: 'Fri', date: 17},
  {name: 'Mon', date: 20},
  {name: 'Tue', date: 21},
  {name: 'Wed', date: 22},
  {name: 'Thu', date: 23},
  {name: 'Fri', date: 24},
  {name: 'Mon', date: 27},
  {name: 'Tue', date: 28},
  {name: 'Wed', date: 29},
  {name: 'Thu', date: 30},
  {name: 'Fri', date: 31},
];
const FULL: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
};
const CLOSE = 0.86;

// ============= ACCESS =============

type Cutoff = 'off' | 'handover' | 'last' | 'later';

interface Account {
  id: string;
  name: string;
  icon: LucideIcon;
  tint: string;
  cutoff: Cutoff;
  /** The handover task that has to finish before this can go. */
  needs?: string;
}
const ACCOUNTS: Account[] = [
  {id: 'card', name: 'Company card', icon: CreditCardIcon, tint: '#B4632A', cutoff: 'off'},
  {id: 'crm', name: 'Customer records', icon: HandshakeIcon, tint: '#2F6FB0', cutoff: 'handover', needs: 'deals'},
  {id: 'contracts', name: 'Contracts', icon: FileSignatureIcon, tint: '#7A5BA6', cutoff: 'handover', needs: 'renewal'},
  {id: 'files', name: 'Files and docs', icon: FolderIcon, tint: '#3D7F63', cutoff: 'last'},
  {id: 'chat', name: 'Team chat', icon: MessageCircleIcon, tint: '#A8456B', cutoff: 'last'},
  {id: 'vpn', name: 'Office network', icon: ShieldIcon, tint: '#4D5B70', cutoff: 'last'},
  {id: 'badge', name: 'Front door badge', icon: DoorOpenIcon, tint: '#8A6A1F', cutoff: 'last'},
  {id: 'mail', name: 'Mail and calendar', icon: MailIcon, tint: '#C2473D', cutoff: 'last', needs: 'mailbox'},
  {id: 'payslips', name: 'Payslips and benefits', icon: ReceiptTextIcon, tint: '#56606E', cutoff: 'later'},
];

const LATER_TEXT = 'Aug 31';
/** Where a lane ends, in days from the start of the calendar. */
function endOf(cutoff: Cutoff, lastDay: number): number {
  if (cutoff === 'off') return 0;
  if (cutoff === 'handover') return Math.max(0, lastDay - 2) + CLOSE;
  if (cutoff === 'last') return lastDay + CLOSE;
  return DAYS.length;
}
function whenText(cutoff: Cutoff, lastDay: number): string {
  if (cutoff === 'off') return 'Off';
  if (cutoff === 'later') return LATER_TEXT;
  const day = DAYS[cutoff === 'handover' ? Math.max(0, lastDay - 2) : lastDay];
  return \`\${day.name}, 5 PM\`;
}

// ============= HANDOVER =============

interface Task {
  id: string;
  what: string;
  who: string;
  note: string;
  isDone: boolean;
}
const TASKS: Task[] = [
  {id: 'deals', what: '14 open deals', who: 'Priya Raman', note: '9 have moved so far', isDone: false},
  {id: 'renewal', what: 'Halbrook renewal', who: 'Theo Grant', note: 'Intro call on Monday', isDone: true},
  {id: 'mailbox', what: 'Customer emails', who: 'Priya Raman', note: 'Forward for 30 days', isDone: false},
  {id: 'talk', what: 'Exit conversation', who: 'Dana Whitfield', note: 'Wednesday at 2:00 PM', isDone: false},
];

// ============= EQUIPMENT =============

const ROUTE = [
  {name: 'Label', note: 'Not sent yet', action: 'Email the label'},
  {name: 'Packed', note: 'Label sent to his home address', action: 'Mark as picked up'},
  {name: 'On its way', note: 'Picked up, due in Oakland in 3 days', action: 'Mark as arrived'},
  {name: 'Back', note: 'Arrived in Oakland, ready to erase', action: 'Erase the laptop'},
  {name: 'Erased', note: 'Erased and back on the shelf', action: ''},
];

// ============= PAY =============

const YEARLY = 96000;
const PERIOD = 4000;
const DAILY = YEARLY / 260;
const AFTER_TAX = 0.71;
const money = (value: number) =>
  value.toLocaleString('en-US', {style: 'currency', currency: 'USD'});

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#3D4379, #BCC3F7)',
  '--color-text-accent': 'light-dark(#3D4379, #BCC3F7)',
  '--color-icon-accent': 'light-dark(#3D4379, #BCC3F7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14172F)',
  '--color-accent-muted': 'light-dark(rgba(61, 67, 121, 0.1), rgba(188, 195, 247, 0.15))',
  '--color-background-body': 'light-dark(#F5F4F7, #111116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #19191F)',
  '--color-background-card': 'light-dark(#FFFFFF, #19191F)',
  '--color-text-secondary': 'light-dark(#5F5E6E, #A9A8B8)',
  '--color-border': 'light-dark(#E4E2EA, #302F3A)',
  '--color-border-emphasized': 'light-dark(#CBC8D5, #4B4A59)',
  '--color-neutral': 'light-dark(rgba(50, 45, 90, 0.07), rgba(230, 228, 250, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(50, 45, 90, 0.045), rgba(255, 255, 255, 0.055))',
  '--color-track': 'light-dark(#D9D6E2, #42414F)',
  '--of-lane': 'light-dark(#C9CDEF, #393E68)',
  '--of-dusk': 'light-dark(#FDEBD8, #3A2A1D)',
  '--of-dusk-strong': 'light-dark(#B4540F, #FFB879)',
  '--of-warn': 'light-dark(#A33A12, #FFB08F)',
  '--of-paper': 'light-dark(#FFFFFF, #201F27)',
} as CSSProperties;

const LANE_GRID = '212px minmax(0, 1fr) 132px';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  warn: {color: 'var(--of-warn)'},

  column: {
    maxWidth: 980,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 18},
  },
  main: {
    height: '100%',
    overflowY: 'auto',
    scrollbarWidth: 'thin',
    backgroundColor: 'var(--color-background-surface)',
  },
  who: {display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', columnGap: 14, alignItems: 'center'},
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 22},
    lineHeight: {default: '35px', [PHONE]: '28px'},
    fontWeight: 650,
    letterSpacing: '-0.018em',
    textWrap: 'balance',
  },
  lead: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  section: {marginBlockStart: 32},
  sectionTitle: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 650},

  // ---- lanes ----
  board: {position: 'relative', marginBlockStart: 22},
  axis: {
    display: 'grid',
    gridTemplateColumns: {default: LANE_GRID, [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: 12,
  },
  axisLead: {display: {default: 'block', [PHONE]: 'none'}, paddingBlockEnd: 8},
  days: {display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))'},
  day: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    justifyItems: 'center',
    paddingBlock: 6,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '17px',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  dayName: {display: {default: 'block', [PHONE]: 'none'}},
  dayDate: {fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  dayLast: {color: 'var(--of-dusk-strong)', fontWeight: 600},
  dayLastDate: {color: 'var(--of-dusk-strong)'},
  /** The column behind the last day, drawn once across every lane. */
  dusk: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: {default: 224, [PHONE]: 0},
    insetInlineEnd: {default: 144, [PHONE]: 0},
    pointerEvents: 'none',
  },
  duskBand: {
    position: 'absolute',
    insetBlock: 0,
    width: \`\${100 / 12}%\`,
    borderRadius: 10,
    backgroundColor: 'var(--of-dusk)',
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '280ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  lanes: {position: 'relative', listStyle: 'none', margin: 0, padding: 0},
  lane: {
    display: 'grid',
    gridTemplateColumns: {default: LANE_GRID, [PHONE]: 'minmax(0, 1fr) auto'},
    gridTemplateAreas: {default: '"name track when"', [PHONE]: '"name when" "track track"'},
    alignItems: 'center',
    columnGap: 12,
    rowGap: 2,
    minHeight: {default: 44, [PHONE]: 62},
  },
  laneName: {
    gridArea: 'name',
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    fontSize: 15,
    lineHeight: '19px',
    fontWeight: 500,
  },
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 8,
    color: '#FFFFFF',
  },
  tileOff: {backgroundColor: 'var(--color-track)', color: 'var(--color-text-secondary)'},
  laneOffText: {color: 'var(--color-text-secondary)'},
  laneNote: {display: 'block', fontSize: 13, lineHeight: '17px', fontWeight: 400},
  track: {gridArea: 'track', position: 'relative', height: 14},
  bar: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlock: 0,
    borderRadius: 7,
    backgroundColor: 'var(--of-lane)',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  barLater: {
    borderStartEndRadius: 0,
    borderEndEndRadius: 0,
    maskImage: 'linear-gradient(90deg, #000 78%, transparent)',
  },
  knob: {
    position: 'absolute',
    insetInlineEnd: 0,
    insetBlockStart: 0,
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: 7,
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    backgroundColor: 'var(--color-background-surface)',
  },
  stub: {
    position: 'absolute',
    insetInlineStart: 0,
    insetInlineEnd: 0,
    insetBlockStart: 6,
    height: 2,
    backgroundImage:
      'linear-gradient(90deg, var(--color-track) 0 4px, transparent 4px 9px)',
    backgroundSize: '9px 2px',
  },
  when: {gridArea: 'when', display: 'flex', justifyContent: 'flex-end'},

  // ---- pairs ----
  pair: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 40,
  },
  tasks: {listStyle: 'none', margin: 0, marginBlockStart: 10, padding: 0},
  task: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) 32px',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 9,
  },
  taskName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  struck: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', fontWeight: 400},
  kit: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr)',
    columnGap: 16,
    alignItems: 'center',
    marginBlockStart: 14,
  },
  kitArt: {display: 'block', width: 104, height: 78},
  route: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 16,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    gap: 4,
  },
  routeStop: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  routeNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  routeBar: {
    display: 'block',
    height: 6,
    marginBlockEnd: 6,
    borderRadius: 3,
    backgroundColor: 'var(--color-track)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  routeBarOn: {backgroundColor: 'var(--color-accent)'},

  // ---- pay ----
  pay: {paddingInline: 24, paddingBlock: 28},
  payInline: {marginBlockStart: 32, maxWidth: 480},
  sheet: {
    marginBlockStart: 14,
    borderRadius: 14,
    backgroundColor: 'var(--of-paper)',
    boxShadow: 'var(--shadow-low)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    paddingInline: 18,
    paddingBlock: 18,
  },
  total: {
    fontSize: 34,
    lineHeight: '40px',
    fontWeight: 650,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  parts: {display: 'flex', gap: 3, height: 10, marginBlockStart: 14, marginBlockEnd: 6},
  part: {
    borderRadius: 3,
    transitionProperty: 'flex-grow',
    transitionDuration: {default: '280ms', [REDUCED]: '0ms'},
  },
  lines: {margin: 0},
  payLine: {
    display: 'grid',
    gridTemplateColumns: '10px minmax(0, 1fr) auto',
    columnGap: 10,
    paddingBlock: 9,
    fontSize: 15,
    lineHeight: '20px',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  swatch: {width: 10, height: 10, borderRadius: 3, marginBlockStart: 5},
  payName: {fontWeight: 600},
  payValue: {margin: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  adjust: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 12,
    marginBlockStart: 16,
  },
  payFoot: {marginBlockStart: 16, display: 'grid', gap: 12},
});

const PART_COLORS = [
  {backgroundColor: 'var(--color-accent)'},
  {backgroundColor: 'light-dark(#D9893A, #F0A860)'},
  {backgroundColor: 'light-dark(#5E9B84, #82C5AB)'},
  {backgroundColor: 'light-dark(#A9A5BA, #77748A)'},
];

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9.500" fill="var(--color-accent)" />
      <path
        d="M17.500 8H10.500A2.500 2.500 0 0 0 8 10.500v11a2.500 2.500 0 0 0 2.500 2.500h7"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.200"
        strokeLinecap="round"
      />
      <path
        d="M14 16h10.500M20.500 12l4 4-4 4"
        fill="none"
        stroke="light-dark(#FFC38F, #B4540F)"
        strokeWidth="2.200"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The laptop, its box, and the shelf, by how far the return has come. */
function KitArt({stage}: {stage: number}) {
  const isBoxed = stage === 1 || stage === 2;
  return (
    <svg viewBox="0 0 104 78" role="img" aria-label={ROUTE[stage].note} {...stylex.props(s.kitArt)}>
      <rect width="104" height="78" rx="12" fill="var(--color-neutral)" />
      {isBoxed ? (
        <g>
          {stage === 2 && (
            <path
              d="M8 30h12M5 41h13M8 52h10"
              stroke="var(--color-text-secondary)"
              strokeWidth="2.500"
              strokeLinecap="round"
            />
          )}
          <rect x="26" y="24" width="54" height="38" rx="4" fill="#C99A66" />
          <path d="M26 28a4 4 0 0 1 4-4h46a4 4 0 0 1 4 4v7H26Z" fill="#DDB380" />
          <rect x="47" y="24" width="12" height="18" fill="#F0D9B8" />
          <rect x="58" y="46" width="17" height="11" rx="1.500" fill="#FFFFFF" />
          <path d="M61 49.500h11M61 53h7" stroke="#6B5136" strokeWidth="1.500" />
        </g>
      ) : (
        <g>
          <rect x="27" y="17" width="50" height="35" rx="4" fill="#4A4B5E" />
          <rect x="30" y="20" width="44" height="29" rx="2" fill={stage === 0 ? '#BCC3F7' : '#23242F'} />
          {stage === 4 && (
            <path d="m45 35 5 5 10-11" fill="none" stroke="#86D7AC" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {stage === 0 && <circle cx="52" cy="34" r="5.500" fill="#FFFFFF" fillOpacity="0.8" />}
          <path d="M19 52h66l3 6a2.500 2.500 0 0 1-2.200 3.500H18.200A2.500 2.500 0 0 1 16 58Z" fill="#8B8CA3" />
          <path d="M44 52h16l-1.500 3h-13Z" fill="#6E6F86" />
        </g>
      )}
    </svg>
  );
}

function Lane({
  account,
  lastDay,
  warning,
  onChange,
}: {
  account: Account;
  lastDay: number;
  warning?: string;
  onChange: (cutoff: Cutoff) => void;
}) {
  const isOff = account.cutoff === 'off';
  const end = endOf(account.cutoff, lastDay);
  const handover = DAYS[Math.max(0, lastDay - 2)];
  const last = DAYS[lastDay];
  const text = whenText(account.cutoff, lastDay);
  return (
    <li {...stylex.props(s.lane)}>
      <span {...stylex.props(s.laneName)}>
        <span {...stylex.props(s.tile, isOff && s.tileOff)} style={isOff ? undefined : {backgroundColor: account.tint}}>
          <Icon icon={account.icon} size="sm" color="inherit" />
        </span>
        <span {...stylex.props(isOff && s.laneOffText)}>
          {account.name}
          {warning && <span {...stylex.props(s.laneNote, s.warn)}>{warning}</span>}
        </span>
      </span>
      <span aria-hidden="true" {...stylex.props(s.track)}>
        <span {...stylex.props(s.stub)} />
        {!isOff && (
          <span
            style={{width: \`\${(end / DAYS.length) * 100}%\`}}
            {...stylex.props(s.bar, account.cutoff === 'later' && s.barLater)}>
            {account.cutoff !== 'later' && <span {...stylex.props(s.knob)} />}
          </span>
        )}
      </span>
      <span {...stylex.props(s.when)}>
        <DropdownMenu
          alignment="end"
          button={{
            label: text,
            variant: 'ghost',
            size: 'sm',
            'aria-label': \`\${account.name}, \${isOff ? 'off' : \`on until \${text}\`}\`,
          }}
          items={
            isOff
              ? [{label: 'Turn back on until his last day', onClick: () => onChange('last')}]
              : [
                  {label: \`When handover ends, \${handover.name}\`, onClick: () => onChange('handover')},
                  {label: \`On his last day, \${last.name}\`, onClick: () => onChange('last')},
                  {label: 'Keep until August 31', onClick: () => onChange('later')},
                  {type: 'divider'},
                  {label: 'Turn off now', variant: 'destructive', onClick: () => onChange('off')},
                ]
          }
        />
      </span>
    </li>
  );
}

// ============= PAGE =============

export default function HrOffboardingFlow() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const hasPayPanel = useMediaQuery('(min-width: 1200px)');
  const [lastDay, setLastDay] = useState(6);
  const [accounts, setAccounts] = useState(ACCOUNTS);
  const [tasks, setTasks] = useState(TASKS);
  const [stage, setStage] = useState(0);
  const [vacation, setVacation] = useState(8.5);
  const [commission, setCommission] = useState(1840);
  const [isApproved, setIsApproved] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const day = DAYS[lastDay];
  const dayName = \`\${FULL[day.name]}, July \${day.date}\`;
  const onCount = accounts.filter(account => account.cutoff !== 'off').length;
  const canCutAll = accounts.some(account => account.cutoff !== 'off' && account.id !== 'payslips');

  const setCutoff = (id: string, cutoff: Cutoff) =>
    setAccounts(list => list.map(item => (item.id === id ? {...item, cutoff} : item)));

  const warningFor = (account: Account): string | undefined => {
    const task = tasks.find(item => item.id === account.needs);
    if (!task || task.isDone) return undefined;
    if (account.cutoff === 'off') return 'Not handed over yet';
    return undefined;
  };

  // Pay, before tax.
  const worked = lastDay + 1;
  const parts = [
    {name: 'Salary', note: \`\${worked} of 12 days, July 16 to \${day.date}\`, value: (PERIOD * worked) / DAYS.length},
    {name: 'Unused vacation', note: \`\${vacation} days at \${money(DAILY)}\`, value: vacation * DAILY},
    {name: 'Commission', note: 'Deals closed by today', value: commission},
    {name: 'Expenses', note: 'Two trips, not taxed', value: 126.4},
  ];
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const takeHome = (total - 126.4) * AFTER_TAX + 126.4;

  const pickDay = (index: number) => {
    setLastDay(index);
    setIsApproved(false);
  };

  const pay = (
    <>
      <h2 {...stylex.props(s.sectionTitle)}>Final paycheck</h2>
      <p {...stylex.props(s.lead)}>Due {dayName}. California requires it on the last day.</p>
      <div {...stylex.props(s.sheet)}>
        <div aria-live="polite" {...stylex.props(s.total)}>
          {money(total)}
        </div>
        <span {...stylex.props(s.sub)}>Before tax. About {money(Math.round(takeHome / 10) * 10).replace('.00', '')} after.</span>
        <div aria-hidden="true" {...stylex.props(s.parts)}>
          {parts.map((part, index) => (
            <span
              key={part.name}
              style={{...PART_COLORS[index], flexGrow: part.value, minWidth: part.value > 0 ? 4 : 0}}
              {...stylex.props(s.part)}
            />
          ))}
        </div>
        <dl {...stylex.props(s.lines)}>
          {parts.map((part, index) => (
            <div key={part.name} {...stylex.props(s.payLine)}>
              <span aria-hidden="true" style={PART_COLORS[index]} {...stylex.props(s.swatch)} />
              <dt>
                <span {...stylex.props(s.payName)}>{part.name}</span>
                <span {...stylex.props(s.sub)}>{part.note}</span>
              </dt>
              <dd {...stylex.props(s.payValue)}>{money(part.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div {...stylex.props(s.adjust)}>
        <NumberInput
          label="Vacation days"
          width="100%"
          value={vacation}
          min={0}
          max={40}
          step={0.5}
          onChange={value => {
            setVacation(value);
            setIsApproved(false);
          }}
        />
        <NumberInput
          label="Commission"
          width="100%"
          value={commission}
          min={0}
          step={10}
          units="USD"
          onChange={value => {
            setCommission(value);
            setIsApproved(false);
          }}
        />
      </div>
      <div {...stylex.props(s.payFoot)}>
        <Button
          label={isApproved ? 'Approved for payroll' : 'Approve final pay'}
          variant={isApproved ? 'secondary' : 'primary'}
          size="lg"
          width="100%"
          icon={isApproved ? <Icon icon={CheckIcon} size="sm" /> : undefined}
          onClick={() => setIsApproved(!isApproved)}
        />
      </div>
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Offboarding
                </Heading>
                <span {...stylex.props(s.sub)}>{onCount} accounts still on</span>
              </div>
              <Button
                label={isPhone ? 'All off' : 'Turn everything off now'}
                variant="secondary"
                icon={<Icon icon={PowerIcon} size="sm" />}
                isDisabled={!canCutAll}
                onClick={() => setIsConfirming(true)}
              />
            </div>
          </LayoutHeader>
        }
        end={
          hasPayPanel ? (
            <LayoutPanel hasDivider width={360} padding={0} role="complementary" label="Final paycheck">
              <div {...stylex.props(s.pay)}>{pay}</div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Nolan Reyes" isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.column)}>
                <div {...stylex.props(s.who)}>
                  <Avatar name="Nolan Reyes" size={48} />
                  <div>
                    <h2 {...stylex.props(s.title)}>Nolan leaves on {dayName}</h2>
                    <p {...stylex.props(s.lead)}>
                      Account executive, Oakland. {lastDay === 0 ? 'Today is his last day.' : \`\${lastDay + 1} working days left, counting today.\`}
                    </p>
                  </div>
                </div>

                <div {...stylex.props(s.board)}>
                  <div aria-hidden="true" {...stylex.props(s.dusk)}>
                    <span
                      style={{insetInlineStart: \`\${(lastDay / DAYS.length) * 100}%\`}}
                      {...stylex.props(s.duskBand)}
                    />
                  </div>
                  <div {...stylex.props(s.axis)}>
                    <span {...stylex.props(s.sub, s.axisLead)}>Pick another last day</span>
                    <div role="radiogroup" aria-label="Last day" {...stylex.props(s.days)}>
                      {DAYS.map((item, index) => {
                        const isLast = index === lastDay;
                        return (
                          <button
                            key={item.date}
                            type="button"
                            role="radio"
                            aria-checked={isLast}
                            aria-label={\`\${FULL[item.name]}, July \${item.date}\`}
                            onClick={() => pickDay(index)}
                            {...stylex.props(s.day, isLast && s.dayLast)}>
                            <span {...stylex.props(s.dayName)}>{index === 0 ? 'Today' : item.name}</span>
                            <span {...stylex.props(s.dayDate, isLast && s.dayLastDate)}>{item.date}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <ul aria-label="Accounts" {...stylex.props(s.lanes)}>
                    {accounts.map(account => (
                      <Lane
                        key={account.id}
                        account={account}
                        lastDay={lastDay}
                        warning={warningFor(account)}
                        onChange={cutoff => setCutoff(account.id, cutoff)}
                      />
                    ))}
                  </ul>
                </div>

                <div {...stylex.props(s.pair)}>
                  <section {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.sectionTitle)}>Handover</h3>
                    <ul {...stylex.props(s.tasks)}>
                      {tasks.map(task => (
                        <li key={task.id} {...stylex.props(s.task)}>
                          <CheckboxInput
                            label={task.what}
                            isLabelHidden
                            value={task.isDone}
                            onChange={isDone =>
                              setTasks(list => list.map(item => (item.id === task.id ? {...item, isDone} : item)))
                            }
                          />
                          <span>
                            <span {...stylex.props(s.taskName, task.isDone && s.struck)}>{task.what}</span>
                            <span {...stylex.props(s.sub)}>
                              {task.isDone ? \`With \${task.who}\` : \`\${task.who}. \${task.note}\`}
                            </span>
                          </span>
                          <Avatar name={task.who} size={32} />
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.sectionTitle)}>Laptop</h3>
                    <div {...stylex.props(s.kit)}>
                      <KitArt stage={stage} />
                      <div>
                        <span {...stylex.props(s.taskName)}>14-inch laptop, KL-0482</span>
                        <span role="status" {...stylex.props(s.sub)}>
                          {ROUTE[stage].note}
                        </span>
                      </div>
                    </div>
                    <ol {...stylex.props(s.route)}>
                      {ROUTE.map((stop, index) => (
                        <li
                          key={stop.name}
                          aria-current={index === stage ? 'step' : undefined}
                          {...stylex.props(s.routeStop, index === stage && s.routeNow)}>
                          <span aria-hidden="true" {...stylex.props(s.routeBar, index < stage + (stage === 4 ? 1 : 0) && s.routeBarOn)} />
                          {stop.name}
                        </li>
                      ))}
                    </ol>
                    {stage < 4 ? (
                      <div style={{marginBlockStart: 14}}>
                        <Button label={ROUTE[stage].action} onClick={() => setStage(stage + 1)} />
                      </div>
                    ) : null}
                  </section>
                </div>
                {!hasPayPanel && <section {...stylex.props(s.payInline)}>{pay}</section>}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title="Turn off every account now?"
        description="Nolan is signed out everywhere within a minute, and his badge stops opening doors. He keeps payslips and benefits until August 31."
        cancelLabel="Keep the schedule"
        actionLabel="Turn everything off"
        actionVariant="destructive"
        onAction={() => {
          setAccounts(list => list.map(item => (item.id === 'payslips' ? item : {...item, cutoff: 'off'})));
          setIsConfirming(false);
        }}
      />
    </div>
  );
}
`;export{e as default};