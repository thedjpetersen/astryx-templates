var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Side Sheet Form: the discounts admin for Oak & Trail, an outdoor store.
 *
 * Frame: Layout height="fill". A header holds the store mark, search and
 * "New discount"; the content region is a full-bleed discount table; a 432px
 * end panel is the editor sheet, open on the first row.
 *
 * Interaction contract:
 * - Clicking a row loads it into the sheet. The arrows in the sheet header
 *   walk the visible rows, and Esc closes the sheet.
 * - The coupon at the top of the sheet is drawn from the draft, so every edit
 *   shows what a shopper will get.
 * - Unsaved edits are kept per discount: moving to another row never loses
 *   work, and edited rows carry a dot until saved or cancelled.
 * - Status is derived from the switch, the dates and the usage limit.
 * - Delete is immediate and offers Undo.
 *
 * Responsive contract:
 * - >=1200px: table keeps every column beside the docked sheet.
 * - 768-1199px: the sheet narrows to 376px and the table drops its schedule
 *   and usage columns while the sheet is open.
 * - <768px: the sheet becomes a full-width Drawer over a two-column table;
 *   search moves to its own row.
 *
 * Container policy: rows for the list, one sheet, one coupon. No cards.
 * Fixture policy: "today" is 2026-07-02; dates are string math only.
 */

import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Switch} from '@astryxdesign/core/Switch';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn, TablePlugin} from '@astryxdesign/core/Table';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DollarSignIcon,
  PercentIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  TruckIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

const TODAY: ISODateString = '2026-07-02';

type Kind = 'percent' | 'amount' | 'shipping';
type Scope = 'all' | 'collections' | 'first-order';

interface Draft {
  name: string;
  code: string;
  kind: Kind;
  value: number | null;
  limit: number | null;
  startsAt: ISODateString | undefined;
  endsAt: ISODateString | undefined;
  scope: Scope;
  isOn: boolean;
  note: string;
}

interface Discount extends Draft, Record<string, unknown> {
  id: string;
  used: number;
}

const KINDS: Array<{id: Kind; label: string; icon: typeof PercentIcon}> = [
  {id: 'percent', label: 'Percentage', icon: PercentIcon},
  {id: 'amount', label: 'Amount', icon: DollarSignIcon},
  {id: 'shipping', label: 'Shipping', icon: TruckIcon},
];

const SCOPE_LABEL: Record<Scope, string> = {
  all: 'Everything',
  collections: 'Trail & Camp',
  'first-order': 'First orders',
};

const SEED: Discount[] = [
  {
    id: 'd-1041',
    name: 'Summer sale',
    code: 'SUMMER20',
    kind: 'percent',
    value: 20,
    limit: 5000,
    used: 3182,
    startsAt: '2026-06-01',
    endsAt: '2026-08-31',
    scope: 'all',
    isOn: true,
    note: 'Approved by merchandising. Does not stack with bundle pricing.',
  },
  {
    id: 'd-1038',
    name: 'First order welcome',
    code: 'WELCOME10',
    kind: 'percent',
    value: 10,
    limit: null,
    used: 12457,
    startsAt: '2026-01-15',
    endsAt: undefined,
    scope: 'first-order',
    isOn: true,
    note: 'Shown in the email that follows sign-up.',
  },
  {
    id: 'd-1036',
    name: 'Holiday weekend shipping',
    code: 'SHIPFREE',
    kind: 'shipping',
    value: null,
    limit: 2000,
    used: 0,
    startsAt: '2026-07-03',
    endsAt: '2026-07-06',
    scope: 'all',
    isOn: true,
    note: 'Starts Friday. Carrier capacity is confirmed for the weekend.',
  },
  {
    id: 'd-1033',
    name: 'Outdoor clearance',
    code: 'TRAIL15',
    kind: 'amount',
    value: 15,
    limit: 800,
    used: 412,
    startsAt: '2026-06-20',
    endsAt: '2026-07-20',
    scope: 'collections',
    isOn: true,
    note: 'Clearing last winter’s stock.',
  },
  {
    id: 'd-1029',
    name: 'Newsletter win-back',
    code: 'COMEBACK25',
    kind: 'percent',
    value: 25,
    limit: 1500,
    used: 236,
    startsAt: '2026-06-10',
    endsAt: '2026-07-10',
    scope: 'all',
    isOn: false,
    note: 'Paused while the subject line is retested.',
  },
  {
    id: 'd-1024',
    name: 'Spring flash sale',
    code: 'SPRING30',
    kind: 'percent',
    value: 30,
    limit: 3000,
    used: 3000,
    startsAt: '2026-04-18',
    endsAt: '2026-07-31',
    scope: 'all',
    isOn: true,
    note: 'Used up in 72 hours.',
  },
  {
    id: 'd-1019',
    name: 'Members early access',
    code: 'VIPFIRST',
    kind: 'amount',
    value: 40,
    limit: 250,
    used: 187,
    startsAt: '2026-03-02',
    endsAt: '2026-05-31',
    scope: 'collections',
    isOn: true,
    note: 'Loyalty tier 3 and up.',
  },
  {
    id: 'd-1012',
    name: 'Store opening, Bend',
    code: 'BEND10',
    kind: 'amount',
    value: 10,
    limit: 400,
    used: 391,
    startsAt: '2026-05-08',
    endsAt: '2026-07-08',
    scope: 'all',
    isOn: true,
    note: 'Printed on the flyers. Do not rename.',
  },
];

const BLANK: Draft = {
  name: '',
  code: '',
  kind: 'percent',
  value: 10,
  limit: null,
  startsAt: TODAY,
  endsAt: undefined,
  scope: 'all',
  isOn: true,
  note: '',
};

const SUGGESTED_CODES = ['LAKESIDE15', 'CAMPFIRE', 'SWITCHBACK', 'RIDGELINE'];
const NEW_ID = 'new';

function toDraft(row: Discount): Draft {
  const {name, code, kind, value, limit, startsAt, endsAt, scope, isOn, note} =
    row;
  return {name, code, kind, value, limit, startsAt, endsAt, scope, isOn, note};
}

const isSame = (a: Draft, b: Draft) =>
  (Object.keys(a) as Array<keyof Draft>).every(key => a[key] === b[key]);

type Status = 'active' | 'scheduled' | 'paused' | 'used-up' | 'ended';

const STATUS: Record<
  Status,
  {label: string; variant: 'success' | 'info' | 'neutral' | 'warning'}
> = {
  active: {label: 'Active', variant: 'success'},
  scheduled: {label: 'Scheduled', variant: 'info'},
  paused: {label: 'Paused', variant: 'neutral'},
  'used-up': {label: 'Used up', variant: 'warning'},
  ended: {label: 'Ended', variant: 'neutral'},
};

function statusOf(draft: Draft, used: number): Status {
  if (draft.endsAt !== undefined && draft.endsAt < TODAY) return 'ended';
  if (draft.limit !== null && used >= draft.limit) return 'used-up';
  if (!draft.isOn) return 'paused';
  if (draft.startsAt !== undefined && draft.startsAt > TODAY) {
    return 'scheduled';
  }
  return 'active';
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

function shortDate(iso: string): string {
  const [, month, day] = iso.split('-');
  return \`\${MONTHS[Number(month) - 1]} \${Number(day)}\`;
}

function scheduleText(draft: Draft): string {
  if (draft.startsAt === undefined) {
    return draft.endsAt ? \`Until \${shortDate(draft.endsAt)}\` : 'No dates';
  }
  return draft.endsAt === undefined
    ? \`From \${shortDate(draft.startsAt)}\`
    : \`\${shortDate(draft.startsAt)} to \${shortDate(draft.endsAt)}\`;
}

function valueText(draft: Draft): string {
  if (draft.kind === 'shipping') return 'Free shipping';
  if (draft.value === null) return 'No value yet';
  return draft.kind === 'percent' ? \`\${draft.value}% off\` : \`$\${draft.value} off\`;
}

const count = (value: number) => value.toLocaleString('en-US');

type Errors = Partial<Record<'name' | 'code' | 'value' | 'endsAt', string>>;

function validate(draft: Draft, id: string, rows: Discount[]): Errors {
  const errors: Errors = {};
  if (draft.name.trim() === '') errors.name = 'Name it so your team can find it.';
  if (draft.code === '') {
    errors.code = 'Enter a code or take a suggestion.';
  } else if (!/^[A-Z0-9]{4,14}$/.test(draft.code)) {
    errors.code = 'Use 4 to 14 letters and numbers.';
  } else if (rows.some(row => row.id !== id && row.code === draft.code)) {
    errors.code = \`\${draft.code} is already in use.\`;
  }
  if (draft.kind !== 'shipping') {
    if (draft.value === null || draft.value <= 0) {
      errors.value = 'Enter more than 0.';
    } else if (draft.kind === 'percent' && draft.value > 100) {
      errors.value = 'Enter 100 or less.';
    }
  }
  if (draft.startsAt && draft.endsAt && draft.endsAt < draft.startsAt) {
    errors.endsAt = 'Ends before it starts.';
  }
  return errors;
}

// ============= STYLES =============

/** Brand colors, set on the root so StyleX rules can read them as tokens. */
const BRAND_TOKENS = {
  '--oak-brand': 'light-dark(#A24A12, #F2A566)',
  '--oak-brand-soft':
    'light-dark(rgba(162, 74, 18, 0.07), rgba(242, 165, 102, 0.10))',
  '--oak-ticket': 'light-dark(#A24A12, #E8954F)',
  '--oak-on-ticket': 'light-dark(#FFFFFF, #2A1405)',
  '--oak-ticket-off': 'light-dark(#5B6670, #565B62)',
  '--oak-on-ticket-off': 'light-dark(#FFFFFF, #F1F3F5)',
} as CSSProperties;

const BRAND = 'var(--oak-brand)';
const PHONE = '@media (max-width: 767px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const sheetIn = stylex.keyframes({
  from: {opacity: 0, transform: 'translateX(24px)'},
  to: {opacity: 1, transform: 'translateX(0)'},
});

const toastIn = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const styles = stylex.create({
  root: {height: '100dvh', width: '100%', fontSize: 14},
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-3)',
    minHeight: 56,
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    fontWeight: 600,
  },
  mark: {display: 'block', color: BRAND},
  search: {
    width: {default: 240, [PHONE]: '100%'},
    order: {default: 0, [PHONE]: 3},
  },

  // List
  list: {position: 'relative', minHeight: '100%'},
  listHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-6)',
    paddingBlockEnd: 'var(--spacing-3)',
  },
  title: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em'},
  tableInset: {
    paddingInline: {
      default: 'calc(var(--spacing-6) - 12px)',
      [PHONE]: 'calc(var(--spacing-4) - 12px)',
    },
    paddingBlockEnd: 96,
  },
  row: {cursor: 'pointer'},
  rowOn: {
    backgroundColor: 'var(--color-background-card)',
    boxShadow: \`inset 3px 0 0 \${BRAND}\`,
  },
  discount: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    minWidth: 0,
    paddingBlock: 6,
  },
  codeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    letterSpacing: '0.02em',
    cursor: 'pointer',
    borderRadius: 4,
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  editedDot: {
    width: 6,
    height: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
  },
  quiet: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  ellipsis: {
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  numeric: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  usage: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    width: '100%',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  meter: {
    display: 'block',
    width: 96,
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  meterFill: (share: string) => ({
    display: 'block',
    width: share,
    height: '100%',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-text-primary)',
  }),
  meterFull: {backgroundColor: 'var(--color-warning)'},

  // Undo toast
  toastDock: {
    position: 'fixed',
    insetBlockEnd: 'var(--spacing-5)',
    insetInlineStart: 'var(--spacing-6)',
    zIndex: 5,
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 48,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: toastIn, [REDUCED]: 'none'},
    animationDuration: '200ms',
  },

  // Sheet
  sheetEnter: {
    height: '100%',
    animationName: {default: sheetIn, [REDUCED]: 'none'},
    animationDuration: '240ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  sheet: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 14,
  },
  sheetBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInlineStart: 'var(--spacing-5)',
    paddingInlineEnd: 'var(--spacing-3)',
  },
  sheetTitle: {
    flexGrow: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
  },
  sheetBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: 'var(--spacing-5)',
    paddingBlockStart: 'var(--spacing-1)',
    paddingBlockEnd: 'var(--spacing-6)',
  },
  sheetFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-5)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  spacer: {flexGrow: 1},
  pair: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    alignItems: 'start',
    gap: 'var(--spacing-3)',
  },
  codeRow: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 'var(--spacing-2)',
  },
  codeField: {flexGrow: 1, minWidth: 0},
  codeControl: {
    fontWeight: 600,
    letterSpacing: '0.04em',
  },
  sheetSection: {
    marginBlockStart: 'var(--spacing-5)',
    paddingBlockStart: 'var(--spacing-5)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },

  // Kind picker
  kinds: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 'var(--spacing-2)',
    borderWidth: 0,
    margin: 0,
    padding: 0,
    minWidth: 0,
  },
  kind: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':hover': 'inset 0 0 0 1px var(--color-text-secondary)',
    },
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':has(:focus-visible)': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  kindOn: {
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--oak-brand-soft)',
    boxShadow: {
      default: \`inset 0 0 0 2px \${BRAND}\`,
      ':hover': \`inset 0 0 0 2px \${BRAND}\`,
    },
  },
  kindInput: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'inherit',
  },

  // Coupon
  ticket: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 112px',
    marginBlockEnd: 'var(--spacing-5)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--oak-ticket)',
    color: 'var(--oak-on-ticket)',
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  },
  ticketOff: {
    backgroundColor: 'var(--oak-ticket-off)',
    color: 'var(--oak-on-ticket-off)',
  },
  ticketMain: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    paddingBlock: 'var(--spacing-4)',
    paddingInlineStart: 'var(--spacing-5)',
    paddingInlineEnd: 'var(--spacing-4)',
  },
  ticketValue: {
    fontSize: 32,
    lineHeight: '38px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  ticketValueLong: {fontSize: 25},
  ticketMeta: {fontSize: 13, lineHeight: '19px', whiteSpace: 'nowrap'},
  ticketStub: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderInlineStartWidth: 2,
    borderInlineStartStyle: 'dashed',
    borderInlineStartColor: 'var(--color-background-surface)',
  },
  notch: {
    position: 'absolute',
    insetInlineEnd: 102,
    width: 18,
    height: 18,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-surface)',
  },
  notchTop: {insetBlockStart: -9},
  notchBottom: {insetBlockEnd: -9},
  ticketCode: {
    maxWidth: 96,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    overflowWrap: 'anywhere',
    textAlign: 'center',
  },
});

// ============= PIECES =============

function OakMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...stylex.props(styles.mark)}>
      <path d="M2 20 9.2 6.5a1 1 0 0 1 1.8 0L18 20H2Z" fill="currentColor" />
      <path
        d="M13.6 9.2 15 6.8a1 1 0 0 1 1.7 0L23 20h-3.6L13.6 9.2Z"
        fill="currentColor"
        opacity="0.45"
      />
    </svg>
  );
}

/** Bars derived from the code itself, so each code has its own pattern. */
function CodeBars({code}: {code: string}) {
  const bars: Array<{x: number; width: number}> = [];
  let x = 0;
  for (const char of (code || 'OAKTRAIL').padEnd(8, 'X').slice(0, 10)) {
    const seed = char.charCodeAt(0);
    for (const width of [1 + (seed % 3), 1 + ((seed >> 2) % 2)]) {
      bars.push({x, width});
      x += width + 1.6;
    }
  }
  return (
    <svg
      width="76"
      height="34"
      viewBox={\`0 0 \${x - 1.6} 34\`}
      preserveAspectRatio="none"
      fill="currentColor"
      aria-hidden="true">
      {bars.map(bar => (
        <rect key={bar.x} x={bar.x} y="0" width={bar.width} height="34" />
      ))}
    </svg>
  );
}

function Coupon({draft, used}: {draft: Draft; used: number}) {
  const status = statusOf(draft, used);
  const isLive = status === 'active' || status === 'scheduled';
  return (
    <div
      role="img"
      aria-label={\`Coupon preview: \${valueText(draft)}, code \${draft.code || 'not set'}, \${STATUS[status].label.toLowerCase()}\`}
      {...stylex.props(styles.ticket, !isLive && styles.ticketOff)}>
      <div {...stylex.props(styles.ticketMain)}>
        <span
          {...stylex.props(
            styles.ticketValue,
            draft.kind === 'shipping' && styles.ticketValueLong,
          )}>
          {valueText(draft)}
        </span>
        <span {...stylex.props(styles.ticketMeta, styles.ellipsis)}>
          {SCOPE_LABEL[draft.scope]}
        </span>
        <span {...stylex.props(styles.ticketMeta, styles.ellipsis)}>
          {isLive ? scheduleText(draft) : STATUS[status].label}
        </span>
      </div>
      <div {...stylex.props(styles.ticketStub)}>
        <CodeBars code={draft.code} />
        <span {...stylex.props(styles.ticketCode)}>
          {draft.code || 'YOURCODE'}
        </span>
      </div>
      <span {...stylex.props(styles.notch, styles.notchTop)} />
      <span {...stylex.props(styles.notch, styles.notchBottom)} />
    </div>
  );
}

function DiscountSheet({
  draft,
  used,
  isNew,
  isDirty,
  errors,
  position,
  onChange,
  onStep,
  onClose,
  onCancel,
  onDelete,
  onSubmit,
}: {
  draft: Draft;
  used: number;
  isNew: boolean;
  isDirty: boolean;
  errors: Errors;
  position: {index: number; total: number} | null;
  onChange: (patch: Partial<Draft>) => void;
  onStep: (direction: -1 | 1) => void;
  onClose: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onSubmit: () => void;
}) {
  const [suggestion, setSuggestion] = useState(0);
  const status = (message: string | undefined) =>
    message ? ({type: 'error', message} as const) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form noValidate onSubmit={submit} {...stylex.props(styles.sheet)}>
      <div {...stylex.props(styles.sheetBar)}>
        <Heading
          level={2}
          maxLines={1}
          xstyle={styles.sheetTitle}>
          {isNew ? 'New discount' : draft.name || 'Untitled discount'}
        </Heading>
        {position && (
          <>
            <IconButton
              label="Previous discount"
              variant="ghost"
              size="sm"
              isDisabled={position.index <= 0}
              icon={<Icon icon={ChevronUpIcon} size="sm" />}
              onClick={() => onStep(-1)}
            />
            <IconButton
              label="Next discount"
              variant="ghost"
              size="sm"
              isDisabled={position.index >= position.total - 1}
              icon={<Icon icon={ChevronDownIcon} size="sm" />}
              onClick={() => onStep(1)}
            />
          </>
        )}
        <IconButton
          label="Close editor"
          variant="ghost"
          size="sm"
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={onClose}
        />
      </div>

      <div {...stylex.props(styles.sheetBody)}>
        <Coupon draft={draft} used={used} />
        <FormLayout>
          <fieldset {...stylex.props(styles.kinds)}>
            <VisuallyHidden as="legend">Discount type</VisuallyHidden>
            {KINDS.map(kind => (
              <label
                key={kind.id}
                {...stylex.props(
                  styles.kind,
                  draft.kind === kind.id && styles.kindOn,
                )}>
                <input
                  type="radio"
                  name="discount-kind"
                  checked={draft.kind === kind.id}
                  onChange={() =>
                    onChange({
                      kind: kind.id,
                      value:
                        kind.id === 'shipping' ? null : (draft.value ?? 10),
                    })
                  }
                  {...stylex.props(styles.kindInput)}
                />
                <Icon icon={kind.icon} size="sm" color="inherit" />
                {kind.label}
              </label>
            ))}
          </fieldset>
          <div {...stylex.props(styles.pair)}>
            {draft.kind === 'shipping' ? null : (
              <NumberInput
                label={draft.kind === 'percent' ? 'Percent off' : 'Amount off'}
                size="lg"
                min={0}
                hasClear
                units={draft.kind === 'percent' ? '%' : 'USD'}
                value={draft.value}
                onChange={value => onChange({value})}
                status={status(errors.value)}
              />
            )}
            <NumberInput
              label="Usage limit"
              size="lg"
              min={0}
              isIntegerOnly
              hasClear
              placeholder="No limit"
              value={draft.limit}
              onChange={limit => onChange({limit})}
            />
          </div>
          <div {...stylex.props(styles.codeRow)}>
            <div {...stylex.props(styles.codeField)}>
              <TextInput
                label="Code"
                size="lg"
                autoComplete="off"
                placeholder="SUMMER20"
                controlXstyle={styles.codeControl}
                value={draft.code}
                onChange={code =>
                  onChange({
                    code: code.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                  })
                }
                status={errors.code ? {type: 'error'} : undefined}
              />
            </div>
            <Button
              label="Suggest"
              size="lg"
              onClick={() => {
                onChange({
                  code: SUGGESTED_CODES[suggestion % SUGGESTED_CODES.length],
                });
                setSuggestion(suggestion + 1);
              }}
            />
          </div>
          {errors.code && (
            <Text type="supporting">
              <span role="alert" style={{color: 'var(--color-text-error)'}}>
                {errors.code}
              </span>
            </Text>
          )}
          <TextInput
            label="Name"
            description="Only your team sees this."
            size="lg"
            value={draft.name}
            onChange={name => onChange({name})}
            status={status(errors.name)}
          />
        </FormLayout>

        <div {...stylex.props(styles.sheetSection)}>
          <FormLayout>
            <div {...stylex.props(styles.pair)}>
              <DateInput
                label="Starts"
                size="lg"
                width="100%"
                format={shortDate}
                controlStyle={{minWidth: 0}}
                value={draft.startsAt}
                onChange={startsAt => onChange({startsAt})}
              />
              <DateInput
                label="Ends"
                size="lg"
                width="100%"
                format={shortDate}
                controlStyle={{minWidth: 0}}
                hasClear
                placeholder="Never"
                value={draft.endsAt}
                onChange={endsAt => onChange({endsAt})}
                status={status(errors.endsAt)}
              />
            </div>
            <Switch
              label="Accept this code at checkout"
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
              value={draft.isOn}
              onChange={isOn => onChange({isOn})}
            />
          </FormLayout>
        </div>

        <div {...stylex.props(styles.sheetSection)}>
          <FormLayout>
            <RadioList
              label="Applies to"
              value={draft.scope}
              onChange={scope => onChange({scope: scope as Scope})}>
              <RadioListItem value="all" label="Everything in the store" />
              <RadioListItem
                value="collections"
                label="Trail & Camp collections"
              />
              <RadioListItem
                value="first-order"
                label="A customer’s first order"
              />
            </RadioList>
            <TextArea
              label="Note"
              isOptional
              rows={3}
              value={draft.note}
              onChange={note => onChange({note})}
            />
          </FormLayout>
        </div>
      </div>

      <div {...stylex.props(styles.sheetFoot)}>
        {!isNew && (
          <IconButton
            label="Delete discount"
            variant="ghost"
            icon={<Icon icon={Trash2Icon} size="sm" />}
            onClick={onDelete}
          />
        )}
        <span {...stylex.props(styles.spacer)} />
        <Button
          label={isDirty || isNew ? 'Cancel' : 'Close'}
          variant="ghost"
          onClick={isDirty || isNew ? onCancel : onClose}
        />
        <Button
          type="submit"
          label={isNew ? 'Create discount' : 'Save'}
          variant="primary"
          isDisabled={!isDirty && !isNew}
        />
      </div>
    </form>
  );
}

// ============= PAGE =============

export default function FormSideSheetTemplate() {
  const [rows, setRows] = useState(SEED);
  const [openId, setOpenId] = useState<string | null>(SEED[0].id);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [triedId, setTriedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [deleted, setDeleted] = useState<{row: Discount; index: number} | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const [nextNumber, setNextNumber] = useState(1042);

  const isPhone = useMediaQuery('(max-width: 767px)');
  const isWide = useMediaQuery('(min-width: 1200px)');

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle === ''
      ? rows
      : rows.filter(row =>
          \`\${row.name} \${row.code}\`.toLowerCase().includes(needle),
        );
  }, [rows, query]);

  const openRow = rows.find(row => row.id === openId);
  const isNew = openId === NEW_ID;
  const saved = openRow ? toDraft(openRow) : BLANK;
  const draft = (openId !== null && drafts[openId]) || saved;
  const isDirty = !isSame(saved, draft);
  const errors =
    openId !== null && triedId === openId ? validate(draft, openId, rows) : {};
  const activeCount = rows.filter(
    row => statusOf(row, row.used) === 'active',
  ).length;

  useEffect(() => {
    if (deleted === null) return undefined;
    const timer = setTimeout(() => setDeleted(null), 6000);
    return () => clearTimeout(timer);
  }, [deleted]);

  useHotkeys([
    {
      keys: 'escape',
      isDisabled: openId === null || isPhone,
      onPress: () => setOpenId(null),
    },
  ]);

  const dropDraft = (id: string) =>
    setDrafts(current => {
      const next = {...current};
      delete next[id];
      return next;
    });

  const change = (patch: Partial<Draft>) => {
    if (openId === null) return;
    setDrafts(current => ({...current, [openId]: {...draft, ...patch}}));
  };

  const cancel = () => {
    if (openId !== null) dropDraft(openId);
    setTriedId(null);
    if (isNew || isPhone) setOpenId(null);
  };

  const submit = () => {
    if (openId === null) return;
    if (Object.keys(validate(draft, openId, rows)).length > 0) {
      setTriedId(openId);
      return;
    }
    if (isNew) {
      const id = \`d-\${nextNumber}\`;
      setRows(current => [{...draft, id, used: 0}, ...current]);
      setNextNumber(nextNumber + 1);
      setQuery('');
      setOpenId(isPhone ? null : id);
      setMessage(\`\${draft.code} created\`);
    } else {
      setRows(current =>
        current.map(row => (row.id === openId ? {...row, ...draft} : row)),
      );
      if (isPhone) setOpenId(null);
      setMessage(\`\${draft.code} saved\`);
    }
    dropDraft(openId);
    setTriedId(null);
  };

  const remove = () => {
    if (!openRow) return;
    const index = rows.indexOf(openRow);
    const neighbour = rows[index + 1] ?? rows[index - 1];
    setRows(current => current.filter(row => row.id !== openRow.id));
    dropDraft(openRow.id);
    setDeleted({row: openRow, index});
    setMessage(\`\${openRow.code} deleted\`);
    setOpenId(isPhone || !neighbour ? null : neighbour.id);
  };

  const undoDelete = () => {
    if (deleted === null) return;
    setRows(current => [
      ...current.slice(0, deleted.index),
      deleted.row,
      ...current.slice(deleted.index),
    ]);
    setOpenId(isPhone ? null : deleted.row.id);
    setMessage(\`\${deleted.row.code} restored\`);
    setDeleted(null);
  };

  const rowIndex = visible.findIndex(row => row.id === openId);

  const showsDetail = isWide || (!isPhone && openId === null);
  const detailColumns: TableColumn<Discount>[] = [
    {
      key: 'used',
      header: 'Used',
      width: pixel(136),
      renderCell: row => {
        const share =
          row.limit === null ? 0 : Math.min(1, row.used / row.limit);
        return (
          <span {...stylex.props(styles.usage)}>
            <span>
              {count(row.used)}
              {row.limit !== null && (
                <span {...stylex.props(styles.quiet)}>
                  {' '}
                  of {count(row.limit)}
                </span>
              )}
            </span>
            {row.limit !== null && (
              <span aria-hidden="true" {...stylex.props(styles.meter)}>
                <span
                  {...stylex.props(
                    styles.meterFill(\`\${Math.round(share * 100)}%\`),
                    share >= 1 && styles.meterFull,
                  )}
                />
              </span>
            )}
          </span>
        );
      },
    },
    {
      key: 'startsAt',
      header: 'Dates',
      width: pixel(156),
      renderCell: row => (
        <span {...stylex.props(styles.numeric)}>{scheduleText(row)}</span>
      ),
    },
  ];

  const columns: TableColumn<Discount>[] = [
    {
      key: 'code',
      header: 'Discount',
      width: proportional(1),
      renderCell: row => (
        <div {...stylex.props(styles.discount)}>
          <button
            type="button"
            aria-label={\`Edit \${row.code}, \${row.name}\`}
            onClick={() => setOpenId(row.id)}
            {...stylex.props(styles.codeButton)}>
            {row.code}
            {drafts[row.id] && !isSame(toDraft(row), drafts[row.id]) && (
              <span
                role="img"
                aria-label="Unsaved edits"
                {...stylex.props(styles.editedDot)}
              />
            )}
          </button>
          <span {...stylex.props(styles.quiet, styles.ellipsis)}>
            {row.name}
          </span>
        </div>
      ),
    },
    {
      key: 'value',
      header: 'Value',
      width: pixel(isPhone ? 104 : 120),
      renderCell: row => (
        <span {...stylex.props(styles.numeric)}>
          {isPhone && row.kind === 'shipping' ? 'Free ship' : valueText(row)}
        </span>
      ),
    },
    ...(showsDetail ? detailColumns : []),
    {
      key: 'status',
      header: 'Status',
      width: pixel(112),
      renderCell: row => {
        const status = STATUS[statusOf(row, row.used)];
        return <Badge label={status.label} variant={status.variant} />;
      },
    },
  ];

  const rowPlugin: TablePlugin<Discount> = {
    transformBodyRow: (props, row) => ({
      ...props,
      htmlProps: {
        ...props.htmlProps,
        onClick: () => setOpenId(row.id),
        'aria-selected': row.id === openId,
      },
      xstyle: [
        ...props.xstyle,
        styles.row,
        row.id === openId ? styles.rowOn : null,
      ],
    }),
  };

  const sheet: ReactNode =
    openId === null ? null : (
      <DiscountSheet
        draft={draft}
        used={openRow?.used ?? 0}
        isNew={isNew}
        isDirty={isDirty}
        errors={errors}
        position={
          isNew || rowIndex < 0
            ? null
            : {index: rowIndex, total: visible.length}
        }
        onChange={change}
        onStep={direction => {
          const next = visible[rowIndex + direction];
          if (next) setOpenId(next.id);
        }}
        onClose={() => setOpenId(null)}
        onCancel={cancel}
        onDelete={remove}
        onSubmit={submit}
      />
    );

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(styles.header)}>
              <div {...stylex.props(styles.brand)}>
                <OakMark />
                Oak & Trail
              </div>
              <div {...stylex.props(styles.search)}>
                <TextInput
                  label="Search discounts"
                  isLabelHidden
                  hasClear
                  placeholder="Search codes and names"
                  startIcon={SearchIcon}
                  value={query}
                  onChange={setQuery}
                />
              </div>
              <Button
                label="New discount"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={() => setOpenId(NEW_ID)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(styles.list)}>
              <div {...stylex.props(styles.listHead)}>
                <Heading level={1} xstyle={styles.title}>
                  Discounts
                </Heading>
                <Text color="secondary" hasTabularNumbers>
                  {activeCount} active
                </Text>
              </div>
              <div {...stylex.props(styles.tableInset)}>
                <Table<Discount>
                  aria-label="Discounts"
                  data={visible}
                  columns={columns}
                  idKey="id"
                  hasHover
                  plugins={{rows: rowPlugin}}
                  emptyState={
                    <EmptyState
                      isCompact
                      title={
                        query ? \`Nothing matches “\${query}”\` : 'No discounts yet'
                      }
                      description={
                        query
                          ? 'Check the spelling or search by code.'
                          : 'Create one to offer it at checkout.'
                      }
                      actions={
                        query ? (
                          <Button
                            label="Clear search"
                            onClick={() => setQuery('')}
                          />
                        ) : undefined
                      }
                    />
                  }
                />
              </div>
            </div>
            {deleted && (
              <div {...stylex.props(styles.toastDock)}>
                <div {...stylex.props(styles.toast)}>
                  <span>{deleted.row.code} deleted</span>
                  <Button
                    label="Undo"
                    variant="ghost"
                    size="sm"
                    onClick={undoDelete}
                  />
                </div>
              </div>
            )}
            <VisuallyHidden role="status">{message}</VisuallyHidden>
          </LayoutContent>
        }
        end={
          !isPhone && sheet ? (
            <LayoutPanel
              hasDivider
              padding={0}
              isScrollable={false}
              width={isWide ? 432 : 376}
              role="complementary"
              label="Discount editor">
              <div {...stylex.props(styles.sheetEnter)}>{sheet}</div>
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer
        label="Discount editor"
        isOpen={isPhone && openId !== null}
        onOpenChange={isOpen => !isOpen && setOpenId(null)}
        width="100%"
        experimental={{isFullWidthOnMobile: true}}
        padding={0}
        purpose="form">
        {isPhone && sheet}
      </Drawer>
    </div>
  );
}
`;export{e as default};