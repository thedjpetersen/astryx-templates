var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-bulk-actions.tsx
 * @input Deterministic fixtures only (support tickets, four teammates)
 * @output Triage inbox: a 36px ticket table with a selection column and a
 *   floating command bar that acts on every selected row
 * @position Page template; emitted by \`astryx template table-bulk-actions\`
 *
 * Frame: header | filter bar | full-bleed table in one scroller, with a sticky
 * header row. The command bar floats over the bottom of the page and the
 * scroller reserves room for it, so the last rows are never covered.
 *
 * Selection contract: one Set of ids. Click a row or its checkbox to toggle
 * it, Shift-click to select the range from the last one touched, and use the
 * header checkbox for every visible row. Filtering drops hidden rows from the
 * selection, so an action never reaches a row the person cannot see.
 *
 * Action contract: assign, status, priority, and archive apply at once, then
 * the bar offers Undo. Delete is permanent, so it asks first.
 *
 * Keyboard: J/K move the cursor, X toggles it, A S P open the menus, E
 * archives, Backspace deletes, Z undoes, Escape clears.
 *
 * Responsive contract:
 * - > 1100px: all columns.
 * - 721-1100px: the Customer column and topic tags drop, so subjects stay
 *   readable; search and the topic filter still cover both.
 * - <= 720px: two-line rows, and the bar docks full width with labels under
 *   its icons and no key hints.
 *
 * Container policy: rows and rules, no cards. Fixture policy: fixed data.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {
  DropdownMenu,
  type DropdownMenuItemData,
} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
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
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowDownIcon,
  CheckIcon,
  CircleDotIcon,
  InboxIcon,
  Rows3Icon,
  Rows4Icon,
  SearchIcon,
  SignalIcon,
  Trash2Icon,
  UserPlusIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type Status = 'open' | 'pending' | 'resolved';
type Priority = 'urgent' | 'high' | 'normal';
type SortKey = 'priority' | 'waiting';

interface Ticket {
  id: string;
  subject: string;
  category: string;
  requester: string;
  company: string;
  status: Status;
  priority: Priority;
  assignee: string | null;
  /** Hours since the customer last wrote. */
  waiting: number;
  isArchived: boolean;
}

const TEAM = ['Dana Whitfield', 'Omar Haddad', 'Renee Alvarez', 'Sasha Kim'];
const STATUSES: Status[] = ['open', 'pending', 'resolved'];
const PRIORITIES: Priority[] = ['urgent', 'high', 'normal'];
const STATUS_LABEL: Record<Status, string> = {
  open: 'Open',
  pending: 'Pending',
  resolved: 'Resolved',
};
const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
};

type Row = [
  id: number,
  subject: string,
  category: string,
  requester: string,
  company: string,
  status: Status,
  priority: Priority,
  assignee: number | null,
  waiting: number,
];
const ROWS: Row[] = [
  [2381, 'Duplicate charge on June invoice', 'Billing', 'Anna Kowalski', 'Meridian Labs', 'open', 'urgent', null, 3],
  [2379, 'Webhook signatures fail after key rotation', 'API', 'Terrence Cole', 'Bluefin Data', 'open', 'high', 0, 5],
  [2378, 'Charged twice for the same seat', 'Billing', 'Ivo Marek', 'Lattice Works', 'open', 'urgent', null, 6],
  [2376, 'Upgrade to an annual plan mid-cycle', 'Billing', 'Marisol Vega', 'Harborview Clinic', 'pending', 'normal', 1, 21],
  [2374, 'SSO login loops for two people', 'Access', 'Elliot Marsh', 'Northwind Freight', 'open', 'high', null, 22],
  [2372, 'June invoice charged to an old card', 'Billing', 'Shreya Iyer', 'Tandem Foods', 'open', 'urgent', null, 25],
  [2371, 'CSV export is missing the tax column', 'Reports', 'Priya Nair', 'Cobalt Ventures', 'pending', 'normal', 0, 27],
  [2370, 'Cannot remove a former admin', 'Access', 'Hana Lindqvist', 'Birch & Co.', 'open', 'high', 2, 29],
  [2368, 'Raise our API rate limit for launch day', 'API', 'Jonas Berg', 'Stackpine', 'open', 'normal', 1, 40],
  [2366, 'Refund for a plan cancelled in trial', 'Billing', 'Callie Brooks', 'Fernwood Studio', 'open', 'normal', null, 43],
  [2365, 'Scheduled report arrives an hour late', 'Reports', 'Dev Kapoor', 'Alder Health', 'open', 'normal', 3, 45],
  [2362, 'Sandbox keys are not created', 'Onboarding', 'Marcus Tan', 'Quill & Co.', 'pending', 'high', 2, 47],
  [2361, 'How do I invite a whole team at once?', 'Onboarding', 'Lena Fischer', 'Orchard Bikes', 'open', 'normal', null, 50],
  [2359, 'Update our billing contact', 'Billing', 'Grace Obi', 'Halcyon Health', 'resolved', 'normal', 2, 65],
  [2357, 'Idempotency key ignored on retry', 'API', 'Tomasz Zielinski', 'Relay Freight', 'open', 'high', 0, 67],
  [2355, 'Invoice PDF shows the wrong currency', 'Billing', 'Anna Kowalski', 'Meridian Labs', 'open', 'high', 0, 69],
  [2352, 'Dashboard totals differ from the export', 'Reports', 'Noor Rahman', 'Cobalt Ventures', 'pending', 'normal', 3, 74],
  [2350, 'Two-factor codes never arrive', 'Access', 'Felix Moreau', 'Atelier Lumen', 'open', 'high', null, 78],
  [2347, 'Change the owner of our workspace', 'Access', 'Ruth Adeyemi', 'Sable Interiors', 'pending', 'normal', 1, 92],
  [2344, 'Pagination cursor expires too soon', 'API', 'Wen Zhao', 'Parcelport', 'open', 'normal', 3, 96],
  [2342, 'Import stops at the first empty row', 'Onboarding', 'Beatriz Costa', 'Maré Surf', 'resolved', 'normal', 2, 101],
];
const ARCHIVED: Row[] = [
  [2340, 'Password reset emails are delayed', 'Access', 'Noah Feldman', 'Stackpine', 'resolved', 'normal', 1, 130],
  [2336, 'Receipt needs a purchase order number', 'Billing', 'Ingrid Dahl', 'Fjord Supply', 'resolved', 'normal', 0, 151],
];
const toTicket =
  (isArchived: boolean) =>
  ([id, subject, category, requester, company, status, priority, assignee, waiting]: Row): Ticket => ({
    id: \`SUP-\${id}\`,
    subject,
    category,
    requester,
    company,
    status,
    priority,
    assignee: assignee == null ? null : TEAM[assignee],
    waiting,
    isArchived,
  });
const SEED = [...ROWS.map(toTicket(false)), ...ARCHIVED.map(toTicket(true))];
const CATEGORIES = [...new Set(SEED.map(t => t.category))].sort();

const waitLabel = (hours: number) =>
  hours < 24 ? \`\${hours}h\` : \`\${Math.floor(hours / 24)}d \${hours % 24}h\`;
const plural = (n: number) => \`\${n} \${n === 1 ? 'ticket' : 'tickets'}\`;

// ============= STYLES =============

const PHONE = '@media (max-width: 720px)';
const HOVER = '@media (hover: hover)';
const STILL = '@media (prefers-reduced-motion: reduce)';

// Product hues live in inline custom properties on the root: the StyleX CSS
// pass rewrites a light-dark() literal into a fallback that ignores the
// page's own color-scheme, while an inline var keeps the native function.
// The command bar is dark in both schemes, one step above the page in dark.
const HUES = {
  '--tba-brand': 'light-dark(#2B57E0, #8AA6FF)',
  '--tba-brand-soft': 'light-dark(#EAF0FE, #212A42)',
  '--tba-bar': 'light-dark(#1A1C22, #34363D)',
  '--tba-bar-line': 'light-dark(#1A1C22, #4B4E57)',
  '--tba-bar-text': '#F3F4F6',
  '--tba-bar-dim': '#B4B8C1',
  '--tba-bar-danger': '#FF9AA2',
} as CSSProperties;
const BRAND = 'var(--tba-brand)';
const SOFT = 'var(--tba-brand-soft)';

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(16px) scale(0.98)'},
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
  clip: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  subtle: {
    fontSize: '13px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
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

  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px',
    paddingBlock: '10px',
  },
  search: {width: {default: '260px', [PHONE]: '100%'}},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '28px',
    paddingInline: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontSize: '13px',
    color: 'var(--color-text-primary)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    cursor: 'pointer',
    outlineWidth: '2px',
    outlineOffset: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  chipOn: {
    borderColor: BRAND,
    color: BRAND,
    backgroundColor: {default: SOFT, ':hover': SOFT},
  },
  chipCount: {
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  chipCountOn: {color: BRAND},

  // Table
  scrollPad: {paddingBlockEnd: '24px'},
  scrollPadBar: {paddingBlockEnd: {default: '96px', [PHONE]: '144px'}},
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
    paddingInline: '8px',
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
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    height: '24px',
    marginInline: '-6px',
    paddingInline: '6px',
    borderWidth: 0,
    borderRadius: '6px',
    font: 'inherit',
    cursor: 'pointer',
    color: {default: 'inherit', ':hover': 'var(--color-text-primary)'},
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
    outlineWidth: '2px',
    outlineColor: 'var(--color-accent)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  sortOn: {color: 'var(--color-text-primary)'},
  row: {
    cursor: 'pointer',
    userSelect: 'none',
    scrollMarginBlock: '40px 104px',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'var(--color-overlay-hover)'},
    },
  },
  rowOn: {backgroundColor: {default: SOFT, ':hover': SOFT}},
  // Keyboard cursor: an inset ring drawn across the row's cells.
  rowCursor: {
    outlineWidth: '2px',
    outlineStyle: 'solid',
    outlineColor: BRAND,
    outlineOffset: '-2px',
  },
  td: {
    height: {default: '36px', [PHONE]: '60px'},
    padding: 0,
    paddingInline: '8px',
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
  tdRoomy: {height: {default: '44px', [PHONE]: '60px'}},
  tdCheck: {
    paddingInlineStart: {default: '20px', [PHONE]: '16px'},
    paddingInlineEnd: 0,
    overflow: 'visible',
  },
  tdEnd: {paddingInlineEnd: {default: '20px', [PHONE]: '16px'}},
  checkBox: {display: 'flex', width: '20px'},
  glyph: {width: '16px', height: '16px', flexShrink: 0, display: 'block'},
  code: {
    fontFamily: 'var(--font-family-code)',
    fontSize: '12px',
    color: 'var(--color-text-secondary)',
  },
  subjectLine: {display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0},
  subject: {fontWeight: 500},
  tag: {
    flexShrink: 0,
    paddingInline: '7px',
    borderRadius: '5px',
    fontSize: '11.5px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  second: {
    display: 'flex',
    gap: '6px',
    marginBlockStart: '2px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  inline: {display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0},
  inlineEnd: {justifyContent: 'flex-end'},
  resolved: {color: 'var(--color-text-secondary)'},
  nobody: {
    boxSizing: 'border-box',
    width: '20px',
    height: '20px',
    flexShrink: 0,
    borderRadius: '50%',
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: 'var(--color-text-secondary)',
  },
  // Five cells, one per day of waiting.
  wait: {display: 'inline-flex', gap: '2px'},
  waitCell: {
    width: '6px',
    height: '10px',
    borderRadius: '1.5px',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  waitOn: {backgroundColor: 'var(--color-text-secondary)'},
  waitWarm: {backgroundColor: 'var(--color-warning)'},
  waitHot: {backgroundColor: 'var(--color-error)'},
  empty: {paddingBlock: '72px', paddingInline: '16px'},

  // Command bar
  dock: {
    position: 'absolute',
    insetInline: 0,
    bottom: {default: '24px', [PHONE]: '12px'},
    zIndex: 10,
    display: 'flex',
    justifyContent: 'center',
    paddingInline: '12px',
    pointerEvents: 'none',
  },
  command: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    gap: '2px',
    width: {default: 'auto', [PHONE]: '100%'},
    maxWidth: '100%',
    boxSizing: 'border-box',
    minHeight: '48px',
    padding: '6px',
    borderRadius: '16px',
    color: 'var(--tba-bar-text)',
    backgroundColor: 'var(--tba-bar)',
    boxShadow: '0 0 0 1px var(--tba-bar-line), 0 12px 32px rgba(0, 0, 0, 0.28)',
    animationName: {default: rise, [STILL]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  picked: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexBasis: {default: 'auto', [PHONE]: '100%'},
    paddingInlineStart: '10px',
    paddingInlineEnd: {default: '4px', [PHONE]: 0},
    fontSize: '13px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  rule: {
    display: {default: 'block', [PHONE]: 'none'},
    width: '1px',
    height: '20px',
    marginInline: '6px',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  act: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    flexGrow: {default: 0, [PHONE]: 1},
    flexBasis: {default: 'auto', [PHONE]: 0},
    gap: {default: '8px', [PHONE]: '3px'},
    height: {default: '36px', [PHONE]: '48px'},
    paddingInline: {default: '10px', [PHONE]: '2px'},
    borderWidth: 0,
    borderRadius: '10px',
    font: 'inherit',
    fontSize: {default: '13px', [PHONE]: '11px'},
    lineHeight: {default: '20px', [PHONE]: '14px'},
    fontWeight: 500,
    whiteSpace: 'nowrap',
    color: 'inherit',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {[HOVER]: 'rgba(255, 255, 255, 0.1)'},
      ':active': 'rgba(255, 255, 255, 0.16)',
      ':is([aria-expanded="true"])': 'rgba(255, 255, 255, 0.14)',
    },
    outlineWidth: '2px',
    outlineOffset: '-2px',
    outlineColor: 'var(--tba-bar-text)',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
  },
  actDanger: {color: 'var(--tba-bar-danger)'},
  key: {
    display: {default: 'inline-flex', [PHONE]: 'none'},
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '18px',
    height: '18px',
    paddingInline: '4px',
    boxSizing: 'border-box',
    borderRadius: '5px',
    fontFamily: 'var(--font-family-body)',
    fontSize: '11px',
    lineHeight: '18px',
    fontWeight: 500,
    color: 'var(--tba-bar-dim)',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  undoText: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    paddingInline: '10px 6px',
    fontSize: '13px',
    fontWeight: 500,
    flexGrow: 1,
    minWidth: 0,
  },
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

/** Triage mark: a stack of rows with the top one checked. */
function TriageMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="currentColor" />
      <g
        fill="none"
        stroke="var(--color-background-surface)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="m6.8 10.2 2 2 3.4-3.9M15.6 10.2h5.6" />
        <path d="M7.4 18.4h13.8" opacity="0.65" />
      </g>
    </svg>
  );
}

function PriorityGlyph({priority}: {priority: Priority}) {
  return (
    <svg
      viewBox="0 0 16 16"
      role="img"
      aria-label={PRIORITY_LABEL[priority]}
      {...stylex.props(s.glyph)}>
      {priority === 'urgent' ? (
        <>
          <rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="var(--color-error)" />
          <path
            d="M8 4.6v4M8 11.2v.1"
            stroke="var(--color-on-error)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      ) : (
        [0, 1, 2].map(i => (
          <rect
            key={i}
            x={2 + i * 4.4}
            y={10 - i * 3.5}
            width="3"
            height={4 + i * 3.5}
            rx="1"
            fill={
              priority === 'high' || i === 0
                ? 'var(--color-text-secondary)'
                : 'var(--color-border-emphasized)'
            }
          />
        ))
      )}
    </svg>
  );
}

function StatusGlyph({status}: {status: Status}) {
  if (status === 'resolved') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(s.glyph)}>
        <circle cx="8" cy="8" r="7" fill="var(--color-success)" />
        <path
          d="m5 8.2 2.1 2.1L11 6.2"
          fill="none"
          stroke="var(--color-on-success)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const hue = status === 'open' ? BRAND : 'var(--color-warning)';
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(s.glyph)}>
      <circle cx="8" cy="8" r="6.2" fill="none" stroke={hue} strokeWidth="1.6" />
      {status === 'pending' && <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" fill={hue} />}
    </svg>
  );
}

function WaitMeter({hours}: {hours: number}) {
  const days = Math.min(5, Math.floor(hours / 24) + 1);
  const tone = days >= 4 ? s.waitHot : days >= 3 ? s.waitWarm : s.waitOn;
  return (
    <span aria-hidden="true" {...stylex.props(s.wait)}>
      {[0, 1, 2, 3, 4].map(i => (
        <span key={i} {...stylex.props(s.waitCell, i < days && tone)} />
      ))}
    </span>
  );
}

// ============= COMMAND BAR =============

type MenuKey = 'assign' | 'status' | 'priority';

function ActionButton({
  icon,
  label,
  keyHint,
  isDanger,
  ...rest
}: {
  icon: IconType;
  label: string;
  keyHint: string;
  isDanger?: boolean;
} & React.ComponentProps<'button'>) {
  return (
    <button type="button" {...rest} {...stylex.props(s.act, isDanger && s.actDanger)}>
      <Icon icon={icon} size="sm" color="inherit" />
      {label}
      <kbd aria-hidden="true" {...stylex.props(s.key)}>
        {keyHint}
      </kbd>
    </button>
  );
}

function CommandBar({
  count,
  isArchivedView,
  isPhone,
  openMenu,
  menus,
  onMenu,
  onArchive,
  onDelete,
  onClear,
}: {
  count: number;
  isArchivedView: boolean;
  isPhone: boolean;
  openMenu: MenuKey | null;
  menus: Record<MenuKey, DropdownMenuItemData[]>;
  onMenu: (menu: MenuKey | null) => void;
  onArchive: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const menuButtons: Array<[MenuKey, string, IconType, string]> = [
    ['assign', 'Assign', UserPlusIcon, 'A'],
    ['status', 'Status', CircleDotIcon, 'S'],
    ['priority', 'Priority', SignalIcon, 'P'],
  ];
  return (
    <div role="toolbar" aria-label="Actions for selected tickets" {...stylex.props(s.command)}>
      <span {...stylex.props(s.picked)}>
        {count} selected
        <span {...stylex.props(s.spacer)} />
        <button
          type="button"
          aria-label="Clear selection"
          onClick={onClear}
          {...stylex.props(s.act)}
          style={{flexGrow: 0, flexBasis: 'auto', height: 28, paddingInline: 6}}>
          <Icon icon={XIcon} size="sm" color="inherit" />
        </button>
      </span>
      <span {...stylex.props(s.rule)} />
      {menuButtons.map(([key, label, icon, hint]) => (
        <DropdownMenu
          key={key}
          items={menus[key]}
          placement="above"
          menuWidth={208}
          // Clears the bar's padding, and on phones its count row too.
          style={{marginBlockEnd: isPhone ? 48 : 12}}
          isMenuOpen={openMenu === key}
          onOpenChange={isOpen => onMenu(isOpen ? key : null)}
          renderTrigger={({ref, ...trigger}) => (
            <ActionButton ref={ref} {...trigger} icon={icon} label={label} keyHint={hint} />
          )}
        />
      ))}
      <span {...stylex.props(s.rule)} />
      <ActionButton
        icon={isArchivedView ? ArchiveRestoreIcon : ArchiveIcon}
        label={isArchivedView ? 'Restore' : 'Archive'}
        keyHint="E"
        onClick={onArchive}
      />
      <ActionButton icon={Trash2Icon} label="Delete" keyHint="⌫" isDanger onClick={onDelete} />
    </div>
  );
}

// ============= PAGE =============

export default function TableBulkActionsTemplate() {
  const [tickets, setTickets] = useState(SEED);
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(['SUP-2381', 'SUP-2378', 'SUP-2372']),
  );
  const [view, setView] = useState<'inbox' | 'archived'>('inbox');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [isUnassignedOnly, setIsUnassignedOnly] = useState(false);
  const [isUrgentOnly, setIsUrgentOnly] = useState(false);
  const [sort, setSort] = useState<SortKey | null>(null);
  const [isRoomy, setIsRoomy] = useState(false);
  const [cursorId, setCursorId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [undo, setUndo] = useState<{text: string; before: Ticket[]} | null>(null);
  const [message, setMessage] = useState('');
  const anchorRef = useRef<string | null>(null);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const isPhone = useMediaQuery('(max-width: 720px)');
  const isMid = useMediaQuery('(max-width: 1100px)');

  const inView = useMemo(
    () => tickets.filter(t => t.isArchived === (view === 'archived')),
    [tickets, view],
  );
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = inView.filter(
      t =>
        (category === 'all' || t.category === category) &&
        (!isUnassignedOnly || t.assignee == null) &&
        (!isUrgentOnly || t.priority === 'urgent') &&
        \`\${t.id} \${t.subject} \${t.requester} \${t.company} \${t.assignee ?? ''}\`
          .toLowerCase()
          .includes(needle),
    );
    if (sort === 'priority') {
      rows.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
    } else if (sort === 'waiting') {
      rows.sort((a, b) => b.waiting - a.waiting);
    }
    return rows;
  }, [category, inView, isUnassignedOnly, isUrgentOnly, query, sort]);

  // Only rows on screen count as selected.
  const picked = useMemo(() => visible.filter(t => selected.has(t.id)), [selected, visible]);
  const isAll = visible.length > 0 && picked.length === visible.length;
  const inboxCount = tickets.filter(t => !t.isArchived).length;
  const unassignedCount = inView.filter(t => t.assignee == null).length;
  const urgentCount = inView.filter(t => t.priority === 'urgent').length;

  const toggle = (id: string, isRange: boolean) => {
    const isTurningOn = !selected.has(id);
    const next = new Set(picked.map(t => t.id));
    const from = visible.findIndex(t => t.id === anchorRef.current);
    const to = visible.findIndex(t => t.id === id);
    const range =
      isRange && from >= 0
        ? visible.slice(Math.min(from, to), Math.max(from, to) + 1).map(t => t.id)
        : [id];
    for (const item of range) {
      if (isTurningOn) next.add(item);
      else next.delete(item);
    }
    anchorRef.current = id;
    setSelected(next);
    setUndo(null);
  };
  const clear = () => {
    setSelected(new Set());
    setOpenMenu(null);
  };

  const finish = (text: string, next: (t: Ticket) => Ticket) => {
    const ids = new Set(picked.map(t => t.id));
    setUndo({text, before: tickets});
    setTickets(prev => prev.map(t => (ids.has(t.id) ? next(t) : t)));
    setMessage(text);
    clear();
  };
  const noun = plural(picked.length);
  const archive = () => {
    const isArchiving = view === 'inbox';
    finish(\`\${noun} \${isArchiving ? 'archived' : 'moved to the inbox'}\`, t => ({
      ...t,
      isArchived: isArchiving,
    }));
  };
  const remove = () => {
    const ids = new Set(picked.map(t => t.id));
    setTickets(prev => prev.filter(t => !ids.has(t.id)));
    setMessage(\`\${noun} deleted\`);
    setUndo(null);
    setIsConfirming(false);
    clear();
  };
  const runUndo = () => {
    if (!undo) return;
    setTickets(undo.before);
    setMessage('Undone');
    setUndo(null);
  };

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undo]);

  // A check marks the value every selected ticket already shares.
  const shared = (matches: (t: Ticket) => boolean): ReactNode =>
    picked.length > 0 && picked.every(matches) ? (
      <Icon icon={CheckIcon} size="sm" color="secondary" />
    ) : undefined;
  const menus: Record<MenuKey, DropdownMenuItemData[]> = {
    assign: [
      ...TEAM.map(name => ({
        id: name,
        label: name,
        icon: <Avatar name={name} size={20} alt="" />,
        endContent: shared(t => t.assignee === name),
        onClick: () => finish(\`\${noun} assigned to \${name}\`, t => ({...t, assignee: name})),
      })),
      {
        id: 'nobody',
        label: 'No one',
        icon: <span {...stylex.props(s.nobody)} />,
        endContent: shared(t => t.assignee == null),
        onClick: () => finish(\`\${noun} unassigned\`, t => ({...t, assignee: null})),
      },
    ],
    status: STATUSES.map(status => ({
      id: status,
      label: STATUS_LABEL[status],
      icon: <StatusGlyph status={status} />,
      endContent: shared(t => t.status === status),
      onClick: () =>
        finish(\`\${noun} set to \${STATUS_LABEL[status]}\`, t => ({...t, status})),
    })),
    priority: PRIORITIES.map(priority => ({
      id: priority,
      label: PRIORITY_LABEL[priority],
      icon: <PriorityGlyph priority={priority} />,
      endContent: shared(t => t.priority === priority),
      onClick: () =>
        finish(\`\${noun} set to \${PRIORITY_LABEL[priority]}\`, t => ({...t, priority})),
    })),
  };

  const moveCursor = (delta: number) => {
    const at = visible.findIndex(t => t.id === cursorId);
    const next = visible[at < 0 ? 0 : Math.min(visible.length - 1, Math.max(0, at + delta))];
    if (!next) return;
    setCursorId(next.id);
    rowRefs.current.get(next.id)?.scrollIntoView({block: 'nearest'});
  };

  const keysRef = useRef<Record<string, (() => void) | undefined>>({});
  const whenPicked = (run: () => void) => (picked.length > 0 ? run : undefined);
  keysRef.current = isConfirming
    ? {}
    : {
        j: () => moveCursor(1),
        k: () => moveCursor(-1),
        x: cursorId && visible.some(t => t.id === cursorId) ? () => toggle(cursorId, false) : undefined,
        a: whenPicked(() => setOpenMenu('assign')),
        s: whenPicked(() => setOpenMenu('status')),
        p: whenPicked(() => setOpenMenu('priority')),
        e: whenPicked(archive),
        Backspace: whenPicked(() => setIsConfirming(true)),
        Delete: whenPicked(() => setIsConfirming(true)),
        Escape: whenPicked(clear),
        z: undo ? runUndo : undefined,
      };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const field = target?.closest('input:not([type="checkbox"]), textarea, select, [role="menu"], [role="listbox"], [role="combobox"], dialog');
      if (field) return;
      const run = keysRef.current[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setIsUnassignedOnly(false);
    setIsUrgentOnly(false);
  };
  const isFiltered =
    query.trim() !== '' || category !== 'all' || isUnassignedOnly || isUrgentOnly;

  const onRowClick = (event: MouseEvent<HTMLElement>, id: string) => {
    if ((event.target as HTMLElement).closest('input, label, button')) return;
    setCursorId(null);
    toggle(id, event.shiftKey);
  };

  const sortHeader = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => setSort(sort === key ? null : key)}
      {...stylex.props(s.sort, sort === key && s.sortOn)}>
      {label}
      {sort === key && <Icon icon={ArrowDownIcon} size="xsm" color="inherit" />}
    </button>
  );

  const filterChip = (label: string, count: number, isOn: boolean, onToggle: () => void) => (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onToggle}
      {...stylex.props(s.chip, isOn && s.chipOn)}>
      {label}
      <span {...stylex.props(s.chipCount, isOn && s.chipCountOn)}>{count}</span>
    </button>
  );

  const hasBar = picked.length > 0 || undo != null;

  return (
    <div {...stylex.props(s.root)} style={HUES}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header, s.gutter)}>
              <TriageMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Triage
                </Heading>
                {!isPhone && (
                  <span {...stylex.props(s.subtle, s.clip)}>
                    {tickets.filter(t => !t.isArchived && t.assignee == null).length} tickets need
                    an owner
                  </span>
                )}
              </div>
              <SegmentedControl
                label="View"
                size="sm"
                value={view}
                onChange={value => {
                  setView(value as 'inbox' | 'archived');
                  setCursorId(null);
                  clear();
                }}>
                <SegmentedControlItem value="inbox" label={\`Inbox \${inboxCount}\`} />
                <SegmentedControlItem
                  value="archived"
                  label={\`Archived \${tickets.length - inboxCount}\`}
                />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} label="Tickets">
            <div {...stylex.props(hasBar ? s.scrollPadBar : s.scrollPad)}>
              <div {...stylex.props(s.bar, s.gutter)}>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Search tickets"
                    isLabelHidden
                    size="sm"
                    width="100%"
                    placeholder="Search subject, person, or ID"
                    startIcon={SearchIcon}
                    hasClear
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                {filterChip('Unassigned', unassignedCount, isUnassignedOnly, () =>
                  setIsUnassignedOnly(on => !on),
                )}
                {filterChip('Urgent', urgentCount, isUrgentOnly, () => setIsUrgentOnly(on => !on))}
                <Selector
                  label="Topic"
                  isLabelHidden
                  size="sm"
                  width={isPhone ? 118 : 140}
                  value={category}
                  onChange={setCategory}
                  options={[
                    {value: 'all', label: isPhone ? 'Topic' : 'Any topic'},
                    ...CATEGORIES.map(c => ({value: c, label: c})),
                  ]}
                />
                <span {...stylex.props(s.spacer)} />
                {!isPhone && (
                  <IconButton
                    label={isRoomy ? 'Use compact rows' : 'Use taller rows'}
                    tooltip={isRoomy ? 'Compact rows' : 'Taller rows'}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={isRoomy ? Rows4Icon : Rows3Icon} size="sm" />}
                    onClick={() => setIsRoomy(on => !on)}
                  />
                )}
              </div>

              {visible.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    title={
                      isFiltered
                        ? 'No tickets match'
                        : view === 'inbox'
                          ? 'The inbox is clear'
                          : 'Nothing archived'
                    }
                    description={
                      isFiltered
                        ? 'Change the search or remove a filter.'
                        : view === 'inbox'
                          ? 'New tickets appear here as they arrive.'
                          : 'Tickets you archive are kept here.'
                    }
                    icon={<Icon icon={InboxIcon} size="lg" />}
                    actions={
                      isFiltered ? (
                        <Button label="Clear filters" variant="secondary" onClick={clearFilters} />
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <table aria-label="Support tickets" {...stylex.props(s.table)}>
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell xstyle={[s.th, s.tdCheck]} style={{width: isPhone ? 48 : 52}}>
                        <span {...stylex.props(s.checkBox)}>
                          <CheckboxInput
                            label="Select all visible tickets"
                            isLabelHidden
                            size="sm"
                            value={isAll ? true : picked.length > 0 ? 'indeterminate' : false}
                            onChange={() => {
                              setUndo(null);
                              setSelected(isAll ? new Set() : new Set(visible.map(t => t.id)));
                            }}
                          />
                        </span>
                      </TableHeaderCell>
                      {!isPhone && (
                        <TableHeaderCell
                          xstyle={s.th}
                          style={{width: 80}}
                          aria-sort={sort === 'priority' ? 'descending' : undefined}>
                          {sortHeader('priority', 'Priority')}
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell xstyle={s.th} style={{width: 88}}>
                          ID
                        </TableHeaderCell>
                      )}
                      <TableHeaderCell xstyle={s.th}>Subject</TableHeaderCell>
                      {!isMid && (
                        <TableHeaderCell xstyle={s.th} style={{width: 260}}>
                          Customer
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell xstyle={s.th} style={{width: 112}}>
                          Status
                        </TableHeaderCell>
                      )}
                      {!isPhone && (
                        <TableHeaderCell xstyle={s.th} style={{width: 164}}>
                          Assignee
                        </TableHeaderCell>
                      )}
                      <TableHeaderCell
                        xstyle={[s.th, s.tdEnd]}
                        style={{width: isPhone ? 84 : 136}}
                        aria-sort={sort === 'waiting' ? 'descending' : undefined}>
                        {sortHeader('waiting', 'Waiting')}
                      </TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map(t => {
                      const isOn = selected.has(t.id);
                      const cell = [s.td, isRoomy && s.tdRoomy];
                      return (
                        <TableRow
                          key={t.id}
                          ref={node => {
                            if (node) rowRefs.current.set(t.id, node);
                            else rowRefs.current.delete(t.id);
                          }}
                          onClick={event => onRowClick(event, t.id)}
                          xstyle={[s.row, isOn && s.rowOn, cursorId === t.id && s.rowCursor]}>
                          <TableCell xstyle={[...cell, s.tdCheck]}>
                            <span {...stylex.props(s.checkBox)}>
                              <CheckboxInput
                                label={\`Select \${t.id}, \${t.subject}\`}
                                isLabelHidden
                                size="sm"
                                value={isOn}
                                onChange={(_, event) =>
                                  toggle(t.id, (event.nativeEvent as globalThis.MouseEvent).shiftKey)
                                }
                              />
                            </span>
                          </TableCell>
                          {!isPhone && (
                            <TableCell xstyle={cell}>
                              <PriorityGlyph priority={t.priority} />
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={cell}>
                              <span {...stylex.props(s.code)}>{t.id}</span>
                            </TableCell>
                          )}
                          <TableCell xstyle={cell}>
                            <div {...stylex.props(s.subjectLine)}>
                              {isPhone && t.priority !== 'normal' && (
                                <PriorityGlyph priority={t.priority} />
                              )}
                              <span title={t.subject} {...stylex.props(s.subject, s.clip)}>
                                {t.subject}
                              </span>
                              {!isMid && <span {...stylex.props(s.tag)}>{t.category}</span>}
                            </div>
                            {isPhone && (
                              <div {...stylex.props(s.second)}>
                                <span {...stylex.props(s.clip)}>
                                  {t.company}, {t.assignee ?? 'unassigned'}
                                </span>
                              </div>
                            )}
                          </TableCell>
                          {!isMid && (
                            <TableCell xstyle={cell}>
                              {t.requester}
                              <span {...stylex.props(s.subtle)}>, {t.company}</span>
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={cell}>
                              <span
                                {...stylex.props(s.inline, t.status === 'resolved' && s.resolved)}>
                                <StatusGlyph status={t.status} />
                                {STATUS_LABEL[t.status]}
                              </span>
                            </TableCell>
                          )}
                          {!isPhone && (
                            <TableCell xstyle={cell}>
                              <span {...stylex.props(s.inline, t.assignee == null && s.resolved)}>
                                {t.assignee ? (
                                  <Avatar name={t.assignee} size={20} alt="" />
                                ) : (
                                  <span {...stylex.props(s.nobody)} />
                                )}
                                <span {...stylex.props(s.clip)}>{t.assignee ?? 'No one'}</span>
                              </span>
                            </TableCell>
                          )}
                          <TableCell xstyle={[...cell, s.tdEnd]}>
                            <span {...stylex.props(s.inline)}>
                              {!isPhone && <WaitMeter hours={t.waiting} />}
                              {isPhone && <StatusGlyph status={t.status} />}
                              {isPhone && t.waiting >= 24
                                ? \`\${Math.floor(t.waiting / 24)}d\`
                                : waitLabel(t.waiting)}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </table>
              )}
            </div>
          </LayoutContent>
        }
      />

      <div {...stylex.props(s.dock)}>
        {picked.length > 0 ? (
          <CommandBar
            count={picked.length}
            isArchivedView={view === 'archived'}
            isPhone={isPhone}
            openMenu={openMenu}
            menus={menus}
            onMenu={setOpenMenu}
            onArchive={archive}
            onDelete={() => setIsConfirming(true)}
            onClear={clear}
          />
        ) : undo ? (
          <div key={undo.text} {...stylex.props(s.command)} style={{flexWrap: 'nowrap'}}>
            <span {...stylex.props(s.undoText)}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              <span {...stylex.props(s.clip)}>{undo.text}</span>
            </span>
            <button
              type="button"
              onClick={runUndo}
              {...stylex.props(s.act)}
              style={{flexGrow: 0, flexBasis: 'auto', flexDirection: 'row', height: 36, paddingInline: 10, fontSize: 13}}>
              Undo
              <kbd aria-hidden="true" {...stylex.props(s.key)}>
                Z
              </kbd>
            </button>
          </div>
        ) : null}
      </div>

      <div role="status" {...stylex.props(s.srOnly)}>
        {message}
      </div>
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={\`Delete \${noun}?\`}
        description="This also deletes the replies and attachments. You cannot undo it."
        actionLabel={\`Delete \${noun}\`}
        onAction={remove}
      />
    </div>
  );
}
`;export{e as default};