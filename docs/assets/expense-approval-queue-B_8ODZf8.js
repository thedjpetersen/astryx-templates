var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Expense Approvals — a manager clears card expenses one keystroke at a time,
 * with the receipt and the policy result side by side.
 *
 * Frame: LayoutHeader (mark, title, status switch, search) | LayoutPanel start
 * 392: the queue, problems first | LayoutContent: facts and policy checks,
 * the receipt, and a pinned decision bar.
 *
 * Policy results are worked out from the expense itself: cost per person or
 * night against the limit, receipt total against the card charge, alcohol
 * lines, a missing receipt, an earlier charge for the same amount. The line on
 * the receipt that breaks a rule is marked on the paper.
 *
 * Approve and Flag act at once and move to the next expense. Undo sits in the
 * decision bar, not in a toast, so it never covers the next Approve.
 * Keys: J and K move, A approves, F flags, Z undoes.
 *
 * Responsive contract:
 * - >=1180px: queue | facts | receipt.
 * - 761 to 1179px: queue | facts with the receipt underneath.
 * - <=760px: the queue fills the screen; an expense opens over it with a back
 *   button. The decision bar stays pinned to the bottom.
 *
 * Container policy: rows and panels, no cards. The receipt is the only object
 * with a shadow because it stands for a piece of paper.
 *
 * Color policy: receipts are photos of paper, so they stay light in dark mode
 * and their ink colors are fixed.
 *
 * Fixture policy: fixed expenses in integer cents. No clocks or randomness.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CheckIcon, FlagIcon, MaximizeIcon, ReceiptTextIcon, SearchIcon, TriangleAlertIcon} from 'lucide-react';

// ============= FIXTURES =============

interface ReceiptLine {
  label: string;
  cents: number;
  isAlcohol?: boolean;
}

interface ReceiptDoc {
  /** till: shop roll. folio: hotel or shop invoice. ticket: travel document. */
  kind: 'till' | 'folio' | 'ticket';
  under: string[];
  route?: [string, string];
  tint?: string;
  lines: ReceiptLine[];
  tax: number;
  tip?: number;
}

type Status = 'review' | 'approved' | 'flagged';

interface Expense {
  id: string;
  merchant: string;
  person: string;
  team: string;
  /** Card charge. */
  cents: number;
  when: string;
  category: string;
  note: string;
  /** Limit per unit, for example $75 a person. */
  limit?: {cents: number; unit: string; count: number; name: string};
  receipt?: ReceiptDoc;
  duplicateOf?: string;
  status: Status;
  message?: string;
}

const CATEGORIES = ['Team meals', 'Client meals', 'Hotels', 'Flights', 'Ground travel', 'Software', 'Office supplies', 'Printing', 'Training'];
const COST_CENTERS = ['Sales', 'Design', 'Field events', 'Engineering', 'People', 'Marketing'];

const EXPENSES: Expense[] = [
  {
    id: 'EX-2291', merchant: 'Osteria Lume', person: 'Dana Whitlock', team: 'Sales', cents: 41280, when: 'Fri, Jun 26, 9:14 PM', category: 'Team meals', status: 'review',
    note: 'Quarter close dinner with Theo, Mina, and Joel.',
    limit: {cents: 7500, unit: 'person', count: 4, name: 'Meal limit'},
    receipt: {kind: 'till', under: ['218 Alder Street, Portland', 'Table 12, 4 guests'], lines: [{label: '4 Set menu', cents: 22000}, {label: '2 Barolo 2021', cents: 10400, isAlcohol: true}, {label: '2 Sparkling water', cents: 1400}, {label: '1 Tiramisu', cents: 1800}], tax: 2848, tip: 2832},
  },
  {
    id: 'EX-2288', merchant: 'Marlowe House', person: 'Priya Raman', team: 'Field events', cents: 68904, when: 'Thu, Jun 25, 11:02 AM', category: 'Hotels', status: 'review',
    note: 'The conference room block had sold out by the time I booked.',
    limit: {cents: 27500, unit: 'night', count: 2, name: 'Hotel limit'},
    receipt: {kind: 'folio', tint: '#2F4858', under: ['41 Harbor Row, Austin', 'Room 614, 2 nights'], lines: [{label: 'Night of Jun 23', cents: 31900}, {label: 'Night of Jun 24', cents: 31900}], tax: 5104},
  },
  {
    id: 'EX-2285', merchant: 'Framewell', person: 'Joel Okafor', team: 'Design', cents: 118800, when: 'Wed, Jun 24, 3:30 PM', category: 'Software', status: 'review',
    note: 'Annual plan for the prototyping tool.',
  },
  {
    id: 'EX-2283', merchant: 'Printworks', person: 'Mina Sato', team: 'Marketing', cents: 6490, when: 'Wed, Jun 24, 1:18 PM', category: 'Printing', status: 'review',
    note: 'Posters for the open house.',
    duplicateOf: 'EX-2279',
    receipt: {kind: 'folio', tint: '#B4472E', under: ['Unit 4, Foundry Lane', 'Order 88213'], lines: [{label: '10 Posters, A2', cents: 5200}, {label: 'Lamination', cents: 809}], tax: 481},
  },
  {
    id: 'EX-2280', merchant: 'Coastline Rentals', person: 'Theo Lindqvist', team: 'Sales', cents: 21236, when: 'Tue, Jun 23, 6:45 PM', category: 'Ground travel', status: 'review',
    note: 'Car for the three Salem visits.',
    limit: {cents: 9000, unit: 'day', count: 3, name: 'Car limit'},
    receipt: {kind: 'folio', tint: '#1F6E79', under: ['Airport Way, Portland', 'Compact, 3 days'], lines: [{label: '3 days, compact', cents: 15600}, {label: 'Fuel', cents: 1748}], tax: 1388},
  },
  {
    id: 'EX-2290', merchant: 'Halden Air', person: 'Priya Raman', team: 'Field events', cents: 48620, when: 'Fri, Jun 26, 8:20 AM', category: 'Flights', status: 'review',
    note: 'Return trip for the Austin booth.',
    limit: {cents: 80000, unit: 'trip', count: 1, name: 'Flight limit'},
    receipt: {kind: 'ticket', tint: '#27408B', under: ['HL 482, economy', 'Tue, Jun 23, 7:05 AM'], route: ['PDX', 'AUS'], lines: [{label: 'Fare', cents: 42100}, {label: 'Seat 14C', cents: 1800}], tax: 4720},
  },
  {
    id: 'EX-2289', merchant: 'Fieldwork Conference', person: 'Ana Beltrán', team: 'Design', cents: 79500, when: 'Thu, Jun 25, 4:10 PM', category: 'Training', status: 'review',
    note: 'Early ticket. The price goes up on July 1.',
    limit: {cents: 100000, unit: 'person', count: 1, name: 'Training limit'},
    receipt: {kind: 'ticket', tint: '#7A3E63', under: ['Two day pass', 'Sep 17 to 18, Denver'], route: ['DAY 1', 'DAY 2'], lines: [{label: 'Two day pass', cents: 79500}], tax: 0},
  },
  {
    id: 'EX-2286', merchant: 'Deskline Supply', person: 'Sam Whitfield', team: 'People', cents: 14372, when: 'Wed, Jun 24, 5:52 PM', category: 'Office supplies', status: 'review',
    note: 'Desk setup for the new starter.',
    receipt: {kind: 'folio', tint: '#4B5A2A', under: ['Order DS-40917', 'Shipped Jun 25'], lines: [{label: 'Monitor arm', cents: 8900}, {label: 'USB-C cable', cents: 2400}, {label: 'Whiteboard pens', cents: 2007}], tax: 1065},
  },
  {
    id: 'EX-2284', merchant: 'Harbor Grill', person: 'Dana Whitlock', team: 'Sales', cents: 9640, when: 'Wed, Jun 24, 1:40 PM', category: 'Client meals', status: 'review',
    note: 'Lunch with Ines from Northwind.',
    limit: {cents: 7500, unit: 'person', count: 2, name: 'Meal limit'},
    receipt: {kind: 'till', under: ['Pier 3, Portland', 'Table 6, 2 guests'], lines: [{label: '1 Salmon bowl', cents: 3100}, {label: '1 Chicken salad', cents: 2600}, {label: '2 Lemonade', cents: 950}, {label: '1 Fries', cents: 800}], tax: 596, tip: 1594},
  },
  {
    id: 'EX-2282', merchant: 'City Cab', person: 'Theo Lindqvist', team: 'Sales', cents: 3840, when: 'Wed, Jun 24, 7:15 AM', category: 'Ground travel', status: 'review',
    note: 'Airport to the hotel.',
    receipt: {kind: 'till', under: ['Cab 2207', '9.4 miles'], lines: [{label: 'Fare', cents: 2960}, {label: 'Tolls', cents: 280}], tax: 0, tip: 600},
  },
  {
    id: 'EX-2279', merchant: 'Printworks', person: 'Mina Sato', team: 'Marketing', cents: 6490, when: 'Wed, Jun 24, 1:16 PM', category: 'Printing', status: 'approved',
    note: 'Posters for the open house.',
    receipt: {kind: 'folio', tint: '#B4472E', under: ['Unit 4, Foundry Lane', 'Order 88213'], lines: [{label: '10 Posters, A2', cents: 5200}, {label: 'Lamination', cents: 809}], tax: 481},
  },
  {
    id: 'EX-2274', merchant: 'RailNorth', person: 'Ana Beltrán', team: 'Design', cents: 11200, when: 'Mon, Jun 22, 6:58 AM', category: 'Ground travel', status: 'approved',
    note: 'Seattle studio visit, there and back.',
    receipt: {kind: 'ticket', tint: '#3C5A48', under: ['Coach, seat 22', 'Mon, Jun 22, 8:20 AM'], route: ['PDX', 'SEA'], lines: [{label: 'Return fare', cents: 11200}], tax: 0},
  },
  {
    id: 'EX-2276', merchant: 'Skyline Lounge', person: 'Joel Okafor', team: 'Design', cents: 5800, when: 'Tue, Jun 23, 8:31 PM', category: 'Team meals', status: 'flagged',
    note: 'Drinks after the workshop.',
    message: 'Hi Joel, alcohol is not covered. Please pay back $48.00.',
    receipt: {kind: 'till', under: ['Rooftop, 900 Burnside', 'Bar tab'], lines: [{label: '4 House red', cents: 4800, isAlcohol: true}], tax: 384, tip: 616},
  },
];

/** Receipts are required above this. */
const RECEIPT_FLOOR = 7500;

// ============= POLICY =============

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
function money(cents: number): string {
  const abs = Math.abs(cents);
  return \`$\${group(Math.floor(abs / 100))}.\${String(abs % 100).padStart(2, '0')}\`;
}
const dollars = (cents: number) => (cents % 100 === 0 ? \`$\${group(cents / 100)}\` : money(cents));
const firstName = (person: string) => person.split(' ')[0];

const receiptTotal = (receipt: ReceiptDoc) =>
  receipt.lines.reduce((total, line) => total + line.cents, 0) + receipt.tax + (receipt.tip ?? 0);

interface Check {
  id: string;
  isPass: boolean;
  /** What the queue row says. */
  short: string;
  title: string;
  detail: string;
  /** Opening line of the message when flagged. */
  ask: string;
  gauge?: {value: number; limit: number; unit: string};
}

function checksFor(expense: Expense): Check[] {
  const {cents, limit, receipt, duplicateOf} = expense;
  const checks: Check[] = [];
  if (limit != null) {
    const each = Math.round(cents / limit.count);
    const over = each - limit.cents;
    checks.push({
      id: 'limit',
      isPass: over <= 0,
      short: \`\${dollars(over)} over per \${limit.unit}\`,
      title: over > 0 ? \`\${money(over)} over the \${limit.name.toLowerCase()}\` : \`Within the \${limit.name.toLowerCase()}\`,
      detail: \`\${money(each)} a \${limit.unit}. The limit is \${dollars(limit.cents)}.\`,
      ask: \`this is \${money(over)} a \${limit.unit} over the limit. Why was it needed?\`,
      gauge: {value: each, limit: limit.cents, unit: limit.unit},
    });
  }
  const alcohol = (receipt?.lines ?? []).filter(line => line.isAlcohol).reduce((total, line) => total + line.cents, 0);
  if (alcohol > 0) {
    checks.push({
      id: 'alcohol',
      isPass: false,
      short: 'Alcohol',
      title: \`\${money(alcohol)} of alcohol\`,
      detail: 'Alcohol is not covered. It is marked on the receipt.',
      ask: \`alcohol is not covered. Please pay back \${money(alcohol)}.\`,
    });
  }
  if (duplicateOf != null) {
    const first = EXPENSES.find(item => item.id === duplicateOf);
    checks.push({
      id: 'duplicate',
      isPass: false,
      short: 'Possible duplicate',
      title: 'Possible duplicate',
      detail: \`\${duplicateOf} is for the same amount at the same shop, \${first?.when ?? ''}. It is already approved.\`,
      ask: \`this looks like the same charge as \${duplicateOf}. Did the shop bill you twice?\`,
    });
  }
  if (receipt == null) {
    checks.push({
      id: 'receipt',
      isPass: false,
      short: 'No receipt',
      title: 'No receipt',
      detail: \`Charges over \${dollars(RECEIPT_FLOOR)} need one.\`,
      ask: 'this needs a receipt. Please upload it.',
    });
  } else {
    const gap = cents - receiptTotal(receipt);
    checks.push({
      id: 'receipt',
      isPass: gap === 0,
      short: \`Charged \${dollars(gap)} more than the receipt\`,
      title: gap === 0 ? 'Receipt matches the charge' : \`Charged \${money(gap)} more than the receipt\`,
      detail: gap === 0 ? \`Both are \${money(cents)}.\` : \`The receipt says \${money(receiptTotal(receipt))}. The card was charged \${money(cents)}.\`,
      ask: \`the card was charged \${money(gap)} more than the receipt. What is the difference for?\`,
    });
  }
  return checks.sort((a, b) => Number(a.isPass) - Number(b.isPass));
}

const problemsOf = (expense: Expense) => checksFor(expense).filter(check => !check.isPass);

function defaultMessage(expense: Expense): string {
  const [first] = problemsOf(expense);
  return \`Hi \${firstName(expense.person)}, \${first?.ask ?? 'can you tell me more about this charge?'}\`;
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#22241A, #E3EC5C)',
  '--color-text-accent': 'light-dark(#22241A, #E3EC5C)',
  '--color-on-accent': 'light-dark(#EFF77E, #1D1F12)',
  '--color-accent-muted': 'light-dark(rgba(206, 220, 40, 0.24), rgba(227, 236, 92, 0.11))',
  '--color-background-body': 'light-dark(#F6F6F2, #121310)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1C18)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1C18)',
  '--color-text-secondary': 'light-dark(#5C5E52, #ABADA0)',
  '--ex-warn': 'light-dark(#8F4A00, #F5BC6B)',
  '--ex-warn-fill': 'light-dark(#E08A1E, #EFA545)',
  '--ex-warn-wash': 'light-dark(rgba(224, 138, 30, 0.11), rgba(239, 165, 69, 0.12))',
  '--ex-good': 'light-dark(#2C6B3C, #8CD39B)',
  '--ex-good-fill': 'light-dark(#4F9A62, #69B87C)',
  '--ex-track': 'light-dark(#E7E8DF, #30322A)',
  '--ex-stage': 'light-dark(#ECEDE5, #0E0F0C)',
  '--ex-paper': 'light-dark(#FFFFFF, #E8E7DF)',
  '--ex-ink': '#23241E',
  '--ex-ink-quiet': '#5F6156',
  '--ex-rule': '#C9CABF',
  '--ex-mark': '#FFD977',
} as CSSProperties;

const PHONE = '@media (max-width: 760px)';
const NARROW = '@media (max-width: 1179px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  strong: {fontWeight: 600},
  warn: {color: 'var(--ex-warn)'},
  good: {color: 'var(--ex-good)'},

  header: {
    display: 'flex',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
  },
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},
  tabs: {order: {default: 0, [PHONE]: 1}, width: {default: 'auto', [PHONE]: '100%'}},
  search: {width: {default: 240, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, maxWidth: {default: 'none', [PHONE]: 210}},

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  queueScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBlockEnd: 'var(--spacing-4)'},
  groupHead: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 48,
    paddingInline: 'var(--spacing-4)',
    backgroundColor: 'var(--color-background-body)',
  },
  groupTitle: {fontSize: 13, lineHeight: '20px', marginInlineEnd: 'auto'},
  row: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    marginInline: 'var(--spacing-2)',
    paddingBlock: 10,
    paddingInline: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowQuick: {gridTemplateColumns: '32px minmax(0, 1fr) auto'},
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowHit: {
    position: 'absolute',
    inset: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowText: {minWidth: 0, pointerEvents: 'none'},
  rowTop: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-2)'},
  rowName: {fontWeight: 600, flexGrow: 1},
  rowIssue: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13},
  small: {fontSize: 13},
  avatar: {pointerEvents: 'none', alignSelf: 'start', paddingBlockStart: 4},
  quick: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: '50%',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-on-accent)'},
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-accent)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    transitionProperty: 'background-color, color',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
    '::after': {content: '""', position: 'absolute', inset: -6},
  },

  // ---- detail ----
  detail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  detailBody: {
    flexGrow: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(360px, 45%)', [NARROW]: 'minmax(0, 1fr)'},
    overflowY: {default: 'hidden', [NARROW]: 'auto'},
  },
  facts: {
    minWidth: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingBlock: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-6)',
  },
  backBar: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', paddingBlock: 'var(--spacing-2)', paddingInline: 'var(--spacing-2)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  amount: {
    fontSize: {default: 38, [PHONE]: 32},
    lineHeight: {default: '44px', [PHONE]: '38px'},
    fontWeight: 600,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
  },
  merchant: {fontSize: 17, lineHeight: '24px'},
  who: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-4)'},
  whoText: {minWidth: 0},
  note: {margin: 0, textWrap: 'pretty'},

  checks: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  check: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  checkFail: {backgroundColor: 'var(--ex-warn-wash)', borderColor: 'transparent'},
  checkTitle: {fontWeight: 600},
  gauge: {position: 'relative', height: 8, marginBlockStart: 'var(--spacing-3)', marginBlockEnd: 4, borderRadius: 4, backgroundColor: 'var(--ex-track)'},
  gaugeFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 4, backgroundColor: 'var(--ex-good-fill)'},
  gaugeBase: {backgroundColor: 'var(--color-text-secondary)', borderStartEndRadius: 0, borderEndEndRadius: 0},
  gaugeOver: {position: 'absolute', insetBlock: 0, borderStartEndRadius: 4, borderEndEndRadius: 4, backgroundColor: 'var(--ex-warn-fill)'},
  gaugeLimit: {position: 'absolute', insetBlock: -4, width: 2, marginInlineStart: -1, borderRadius: 1, backgroundColor: 'var(--color-text-primary)'},

  fields: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--spacing-3)'},
  outcome: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},

  // ---- receipt ----
  stage: {
    position: 'relative',
    minWidth: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    backgroundColor: 'var(--ex-stage)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingBlock: 'var(--spacing-8)',
    paddingInline: 'var(--spacing-5)',
  },
  paperButton: {
    display: 'block',
    width: '100%',
    maxWidth: 340,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'zoom-in',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 6,
    filter: 'drop-shadow(0 1px 1px rgba(20, 22, 12, 0.16)) drop-shadow(0 10px 22px rgba(20, 22, 12, 0.14))',
  },
  paper: {display: 'block', width: '100%', height: 'auto'},
  zoom: {position: 'absolute', insetBlockStart: 12, insetInlineEnd: 12},
  noReceipt: {
    width: '100%',
    maxWidth: 340,
    minHeight: 360,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--spacing-3)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    padding: 'var(--spacing-5)',
    textAlign: 'center',
  },
  dialogPaper: {display: 'flex', justifyContent: 'center', marginBlockStart: 'var(--spacing-4)', padding: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-3)'}, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--ex-stage)'},
  dialogInner: {width: '100%', maxWidth: 520},

  // ---- decision ----
  decide: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  decideNote: {marginInlineEnd: 'auto', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0},
  hints: {display: {default: 'inline-flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6, marginInlineEnd: 'auto', color: 'var(--color-text-secondary)', fontSize: 13},
  undo: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', marginInlineEnd: 'auto', minWidth: 0, fontVariantNumeric: 'tabular-nums'},
  undoBar: {
    justifyContent: 'space-between',
    marginInlineEnd: 0,
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  key: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'currentColor',
    fontSize: 11,
    lineHeight: '16px',
    fontWeight: 600,
    opacity: 0.7,
  },
  grow: {flexGrow: {default: 0, [PHONE]: 1}, display: 'flex', flexDirection: 'column'},
  empty: {height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--spacing-6)'},
});

function ExpenseMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.5 7h11v14.2l-2.2-1.5-1.65 1.5L14 19.7l-1.65 1.5-1.65-1.5-2.2 1.5Z" fill="var(--color-on-accent)" />
      <path d="m11.4 13 1.9 1.9 3.5-3.7" fill="none" stroke="var(--color-accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ============= RECEIPT =============

const PAPER = 320;
const EDGE = 26;

/** Draws the receipt as one SVG so it scales cleanly in the zoomed view. */
function Receipt({expense, receipt}: {expense: Expense; receipt: ReceiptDoc}) {
  const {kind, under, lines, tax, tip, route, tint} = receipt;
  const isTill = kind === 'till';
  const face = isTill ? 'var(--font-family-code)' : 'var(--font-family-body)';
  const right = PAPER - EDGE;
  const headHeight = isTill ? 116 : route == null ? 124 : 176;
  const step = 28;
  const linesTop = headHeight + 26;
  const extras = [
    ...(tax > 0 ? [{label: 'Tax', cents: tax}] : []),
    ...(tip != null ? [{label: 'Tip', cents: tip}] : []),
  ];
  const extrasTop = linesTop + lines.length * step + 14;
  const totalTop = extrasTop + extras.length * 24 + (extras.length > 0 ? 18 : 4);
  const footTop = totalTop + 44;
  const height = footTop + 74;
  const teeth = 16;
  const zigzag = Array.from({length: teeth + 1}, (_, index) => {
    const x = PAPER - (index * PAPER) / teeth;
    return \`L\${x} \${index % 2 === 0 ? height : height - 8}\`;
  }).join(' ');
  const outline = isTill ? \`M0 0H\${PAPER}V\${height} \${zigzag} Z\` : undefined;

  return (
    <svg
      viewBox={\`0 0 \${PAPER} \${height}\`}
      role="img"
      aria-label={\`Receipt from \${expense.merchant}, total \${money(receiptTotal(receipt))}\`}
      fontFamily={face}
      fontSize="13"
      fill="var(--ex-ink)"
      {...stylex.props(s.paper)}>
      {outline != null ? <path d={outline} fill="var(--ex-paper)" /> : <rect width={PAPER} height={height} rx="6" fill="var(--ex-paper)" />}

      {isTill && (
        <>
          <text x={PAPER / 2} y="46" textAnchor="middle" fontSize="18" fontWeight="700" letterSpacing="1">
            {expense.merchant.toUpperCase()}
          </text>
          {under.map((line, index) => (
            <text key={line} x={PAPER / 2} y={70 + index * 19} textAnchor="middle" fontSize="12" fill="var(--ex-ink-quiet)">
              {line}
            </text>
          ))}
        </>
      )}
      {!isTill && (
        <>
          <path d={\`M0 6a6 6 0 0 1 6-6h\${PAPER - 12}a6 6 0 0 1 6 6v52H0Z\`} fill={tint} />
          <circle cx={EDGE + 13} cy="29" r="13" fill="#FFFFFF" opacity="0.18" />
          <text x={EDGE + 13} y="34" textAnchor="middle" fontSize="14" fontWeight="700" fill="#FFFFFF">
            {expense.merchant.charAt(0)}
          </text>
          <text x={EDGE + 36} y="34" fontSize="15" fontWeight="600" fill="#FFFFFF">
            {expense.merchant}
          </text>
          {route != null && (
            <g>
              <text x={EDGE} y="102" fontSize="26" fontWeight="700">
                {route[0]}
              </text>
              <text x={right} y="102" fontSize="26" fontWeight="700" textAnchor="end">
                {route[1]}
              </text>
              <path d={\`M\${PAPER / 2 - 34} 94h68\`} stroke={tint} strokeWidth="1.5" strokeDasharray="3 4" />
              <circle cx={PAPER / 2 - 38} cy="94" r="3.5" fill="none" stroke={tint} strokeWidth="1.5" />
              <circle cx={PAPER / 2 + 38} cy="94" r="3.5" fill={tint} />
            </g>
          )}
          {under.map((line, index) => (
            <text key={line} x={EDGE} y={(route == null ? 84 : 134) + index * 20} fill="var(--ex-ink-quiet)">
              {line}
            </text>
          ))}
        </>
      )}

      <line x1={EDGE} x2={right} y1={headHeight} y2={headHeight} stroke="var(--ex-rule)" strokeDasharray={isTill ? '4 4' : undefined} />
      {lines.map((line, index) => {
        const y = linesTop + index * step;
        return (
          <g key={line.label}>
            {line.isAlcohol && (
              <path d={\`M\${EDGE - 10} \${y - 17}h\${PAPER - EDGE * 2 + 18}l3 24H\${EDGE - 8}Z\`} fill="var(--ex-mark)" />
            )}
            <text x={EDGE} y={y}>
              {line.label}
            </text>
            <text x={right} y={y} textAnchor="end">
              {money(line.cents)}
            </text>
          </g>
        );
      })}
      {extras.map((line, index) => (
        <g key={line.label} fill="var(--ex-ink-quiet)">
          <text x={EDGE} y={extrasTop + index * 24}>
            {line.label}
          </text>
          <text x={right} y={extrasTop + index * 24} textAnchor="end">
            {money(line.cents)}
          </text>
        </g>
      ))}
      <line x1={EDGE} x2={right} y1={totalTop - 14} y2={totalTop - 14} stroke="var(--ex-rule)" strokeDasharray={isTill ? '4 4' : undefined} />
      <text x={EDGE} y={totalTop + 13} fontSize="17" fontWeight="700">
        Total
      </text>
      <text x={right} y={totalTop + 13} fontSize="17" fontWeight="700" textAnchor="end">
        {money(receiptTotal(receipt))}
      </text>
      <Barcode seed={expense.id} y={footTop} />
    </svg>
  );
}

function Barcode({seed, y}: {seed: string; y: number}) {
  const digits = seed.replace(/\\D/g, '');
  const bars: {x: number; width: number}[] = [];
  let x = EDGE;
  for (let index = 0; x < PAPER - EDGE - 4; index++) {
    const digit = Number(digits[index % digits.length]) + index;
    const width = 1 + (digit % 3);
    bars.push({x, width});
    x += width + 1.5 + ((digit * 7) % 3);
  }
  return (
    <g fill="var(--ex-ink)">
      {bars.map(bar => (
        <rect key={bar.x} x={bar.x} y={y} width={bar.width} height="30" />
      ))}
      <text x={PAPER / 2} y={y + 46} textAnchor="middle" fontSize="11" fill="var(--ex-ink-quiet)">
        {seed}
      </text>
    </g>
  );
}

// ============= POLICY CHECKS =============

function LimitGauge({value, limit}: {value: number; limit: number}) {
  const top = Math.max(value, limit) * 1.08;
  const share = (n: number) => \`\${(n / top) * 100}%\`;
  const isOver = value > limit;
  return (
    <div aria-hidden="true" {...stylex.props(s.gauge)}>
      <span {...stylex.props(s.gaugeFill, isOver && s.gaugeBase)} style={{width: share(Math.min(value, limit))}} />
      {isOver && <span {...stylex.props(s.gaugeOver)} style={{insetInlineStart: share(limit), width: share(value - limit)}} />}
      <span {...stylex.props(s.gaugeLimit)} style={{insetInlineStart: share(limit)}} />
    </div>
  );
}

function PolicyChecks({checks}: {checks: Check[]}) {
  return (
    <ul aria-label="Policy checks" {...stylex.props(s.checks)}>
      {checks.map(check => (
        <li key={check.id} {...stylex.props(s.check, !check.isPass && s.checkFail)}>
          <span {...stylex.props(check.isPass ? s.good : s.warn)}>
            <Icon icon={check.isPass ? CheckIcon : TriangleAlertIcon} size="sm" color="inherit" label={check.isPass ? 'Passed' : 'Problem'} />
          </span>
          <div>
            <div {...stylex.props(s.checkTitle, !check.isPass && s.warn)}>{check.title}</div>
            <div {...stylex.props(s.quiet, s.small)}>{check.detail}</div>
            {check.gauge != null && <LimitGauge value={check.gauge.value} limit={check.gauge.limit} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ============= QUEUE ROW =============

interface RowProps {
  expense: Expense;
  isSelected: boolean;
  onSelect: () => void;
  onApprove?: () => void;
}

function QueueRow({expense, isSelected, onSelect, onApprove}: RowProps) {
  const problems = problemsOf(expense);
  return (
    <div {...stylex.props(s.row, onApprove != null && s.rowQuick, isSelected && s.rowOn)}>
      <button
        type="button"
        data-expense={expense.id}
        aria-current={isSelected}
        aria-label={\`\${expense.merchant}, \${money(expense.cents)}, \${expense.person}\${problems.length > 0 ? \`. \${problems.map(item => item.short).join(', ')}\` : ''}\`}
        onClick={onSelect}
        {...stylex.props(s.rowHit)}
      />
      <span {...stylex.props(s.avatar)}>
        <Avatar name={expense.person} size={32} />
      </span>
      <div {...stylex.props(s.rowText)}>
        <div {...stylex.props(s.rowTop)}>
          <span {...stylex.props(s.rowName, s.clip)}>{expense.merchant}</span>
          <span {...stylex.props(s.num, s.strong)}>{money(expense.cents)}</span>
        </div>
        <div {...stylex.props(s.quiet, s.small, s.clip)}>
          {expense.person}, {expense.when.split(', ')[1]}
        </div>
        {expense.status === 'review' && problems.length > 0 && (
          <div {...stylex.props(s.rowIssue, s.warn)}>
            <Icon icon={TriangleAlertIcon} size="xsm" color="inherit" />
            <span {...stylex.props(s.clip)}>{problems.map((item, index) => (index === 0 ? item.short : item.short.toLowerCase())).join(', ')}</span>
          </div>
        )}
      </div>
      {onApprove != null ? (
        <button type="button" aria-label={\`Approve \${expense.merchant}, \${money(expense.cents)}\`} onClick={onApprove} {...stylex.props(s.quick)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
        </button>
      ) : null}
    </div>
  );
}

// ============= PAGE =============

interface LastDecision {
  text: string;
  undo: () => void;
}

function UndoNote({last, isBar}: {last: LastDecision; isBar?: boolean}) {
  return (
    <div role="status" {...stylex.props(s.undo, isBar && s.undoBar)}>
      <span {...stylex.props(s.clip)}>{last.text}</span>
      <Button size="sm" variant="ghost" label="Undo" onClick={last.undo} endContent={isBar ? undefined : <KeyHint letter="Z" />} />
    </div>
  );
}

/** A key cap that takes the button's own text color, so it reads on any fill. */
function KeyHint({letter}: {letter: string}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.key)}>
      {letter}
    </span>
  );
}

interface Group {
  title: string;
  items: Expense[];
  canBulk?: boolean;
}

export default function ExpenseApprovalQueue() {
  const isPhone = useMediaQuery('(max-width: 760px)');
  const [expenses, setExpenses] = useState(EXPENSES);
  const [tab, setTab] = useState<Status>('review');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>('EX-2291');
  const [isReading, setIsReading] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [coding, setCoding] = useState<Record<string, {category?: string; center?: string}>>({});
  const [sent, setSent] = useState<string[]>(['EX-2276']);
  /** The last decision, kept until the next one so Undo is always in reach. */
  const [last, setLast] = useState<LastDecision | null>(null);

  const countOf = (status: Status) => expenses.filter(item => item.status === status).length;
  const groups = useMemo<Group[]>(() => {
    const words = query.trim().toLowerCase();
    const found = expenses.filter(
      item => item.status === tab && \`\${item.merchant} \${item.person} \${item.category} \${item.id}\`.toLowerCase().includes(words),
    );
    if (tab !== 'review') return [{title: tab === 'approved' ? 'Approved' : 'Waiting for a reply', items: found}];
    return [
      {title: 'Needs a look', items: found.filter(item => problemsOf(item).length > 0)},
      {title: 'Within policy', items: found.filter(item => problemsOf(item).length === 0), canBulk: true},
    ];
  }, [expenses, tab, query]);
  const order = useMemo(() => groups.flatMap(item => item.items), [groups]);
  const selected = order.find(item => item.id === selectedId) ?? (isPhone ? undefined : order[0]);

  const setStatus = useCallback(
    (ids: string[], status: Status) => {
      const before = expenses;
      const beforeId = selected?.id ?? null;
      const items = before.filter(item => ids.includes(item.id));
      const rest = order.filter(item => !ids.includes(item.id));
      const at = order.findIndex(item => item.id === beforeId);
      const next = beforeId != null && !ids.includes(beforeId) ? beforeId : (order.slice(at + 1).find(item => !ids.includes(item.id)) ?? rest[rest.length - 1])?.id ?? null;
      setExpenses(
        before.map(item =>
          ids.includes(item.id) ? {...item, status, message: status === 'flagged' ? (item.message ?? defaultMessage(item)) : item.message} : item,
        ),
      );
      setSelectedId(next);
      if (next == null) setIsReading(false);
      const verb = status === 'approved' ? 'Approved' : status === 'flagged' ? 'Flagged' : 'Moved back';
      const total = items.reduce((sum, item) => sum + item.cents, 0);
      setLast({
        text: \`\${verb} \${items.length === 1 ? items[0].merchant : \`\${items.length} expenses\`}, \${money(total)}\`,
        undo: () => {
          setExpenses(before);
          setSelectedId(beforeId);
          setLast(null);
        },
      });
    },
    [expenses, order, selected],
  );

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || isZoomed) return;
      if (target?.closest('input, textarea, [role="combobox"], [role="listbox"], dialog') != null) return;
      const at = order.findIndex(item => item.id === selected?.id);
      const move = (change: number) => {
        const next = order[Math.min(order.length - 1, Math.max(0, at + change))];
        if (next == null) return;
        setSelectedId(next.id);
        document.querySelector(\`[data-expense="\${next.id}"]\`)?.scrollIntoView({block: 'nearest'});
      };
      const key = event.key.toLowerCase();
      if (key === 'j') move(1);
      else if (key === 'k') move(-1);
      else if (key === 'z') last?.undo();
      else if (key === 'a' && selected?.status === 'review') setStatus([selected.id], 'approved');
      else if (key === 'f' && selected?.status === 'review') setStatus([selected.id], 'flagged');
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, selected, setStatus, isZoomed, last]);

  const queue = (
    <div {...stylex.props(s.queue)}>
      <div {...stylex.props(s.queueScroll)}>
        {order.length === 0 && (
          <div {...stylex.props(s.empty)}>
            <EmptyState
              isCompact
              title={query !== '' ? 'No matches' : tab === 'review' ? 'All caught up' : 'Nothing here yet'}
              description={query !== '' ? 'Try a shop, a person, or an expense number.' : tab === 'review' ? 'There are no expenses to review.' : 'Expenses you decide on show up here.'}
              actions={query !== '' ? <Button size="sm" label="Clear search" onClick={() => setQuery('')} /> : undefined}
            />
          </div>
        )}
        {groups
          .filter(item => item.items.length > 0)
          .map(item => (
            <section key={item.title} aria-label={item.title}>
              <div {...stylex.props(s.groupHead)}>
                <Heading level={2} xstyle={s.groupTitle}>
                  {item.title}
                </Heading>
                {item.canBulk && item.items.length > 1 ? (
                  <Button size="sm" variant="secondary" label={\`Approve all \${item.items.length}\`} onClick={() => setStatus(item.items.map(expense => expense.id), 'approved')} />
                ) : (
                  <span {...stylex.props(s.quiet, s.num, s.small)}>{money(item.items.reduce((total, expense) => total + expense.cents, 0))}</span>
                )}
              </div>
              {item.items.map(expense => (
                <QueueRow
                  key={expense.id}
                  expense={expense}
                  isSelected={!isPhone && expense.id === selected?.id}
                  onSelect={() => {
                    setSelectedId(expense.id);
                    setIsReading(true);
                  }}
                  onApprove={item.canBulk ? () => setStatus([expense.id], 'approved') : undefined}
                />
              ))}
            </section>
          ))}
      </div>
      {isPhone && last != null && <UndoNote last={last} isBar />}
    </div>
  );

  const detail =
    selected == null ? (
      <div {...stylex.props(s.detail)}>
        <div {...stylex.props(s.empty)}>
          <EmptyState title="Nothing selected" description="Pick an expense from the list." icon={<Icon icon={ReceiptTextIcon} size="lg" color="secondary" />} />
        </div>
      </div>
    ) : (
      <Detail
        key={selected.id}
        expense={selected}
        isPhone={isPhone}
        category={coding[selected.id]?.category ?? selected.category}
        center={coding[selected.id]?.center ?? selected.team}
        isSent={sent.includes(selected.id)}
        onCode={patch => setCoding(current => ({...current, [selected.id]: {...current[selected.id], ...patch}}))}
        onMessage={message => {
          setExpenses(current => current.map(item => (item.id === selected.id ? {...item, message} : item)));
          setSent(current => current.filter(id => id !== selected.id));
        }}
        onSend={() => setSent(current => [...current, selected.id])}
        last={last}
        onBack={() => setIsReading(false)}
        onZoom={() => setIsZoomed(true)}
        onStatus={status => setStatus([selected.id], status)}
      />
    );

  const showDetail = isPhone && isReading && selected != null;
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          showDetail ? undefined : (
            <LayoutHeader hasDivider>
              <div {...stylex.props(s.header)}>
                <ExpenseMark />
                <Heading level={1} xstyle={s.title}>
                  Expenses
                </Heading>
                <div {...stylex.props(s.tabs)}>
                <SegmentedControl
                  label="Status"
                  size="sm"
                  layout={isPhone ? 'fill' : 'hug'}
                  value={tab}
                  onChange={value => {
                    setTab(value as Status);
                    setIsReading(false);
                  }}>
                  <SegmentedControlItem value="review" label={\`Review \${countOf('review')}\`} />
                  <SegmentedControlItem value="flagged" label={\`Flagged \${countOf('flagged')}\`} />
                  <SegmentedControlItem value="approved" label="Approved" />
                </SegmentedControl>
                </div>
                <div {...stylex.props(s.search)}>
                  <TextInput label="Search expenses" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
                </div>
              </div>
            </LayoutHeader>
          )
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel width={392} padding={0} hasDivider isScrollable={false} label="Expense queue">
              {queue}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            {isPhone && !showDetail ? queue : detail}
          </LayoutContent>
        }
      />
      {selected?.receipt != null && (
        <Dialog isOpen={isZoomed} onOpenChange={setIsZoomed} width={620} maxHeight="92dvh" padding={5} aria-label={\`Receipt from \${selected.merchant}\`}>
          <DialogHeader style={{margin: '-20px -20px 0'}} title={selected.merchant} subtitle={selected.when} onOpenChange={setIsZoomed} />
          <div {...stylex.props(s.dialogPaper)}>
            <div {...stylex.props(s.dialogInner)}>
              <Receipt expense={selected} receipt={selected.receipt} />
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ============= DETAIL =============

interface DetailProps {
  expense: Expense;
  isPhone: boolean;
  category: string;
  center: string;
  isSent: boolean;
  onCode: (patch: {category?: string; center?: string}) => void;
  onMessage: (message: string) => void;
  onSend: () => void;
  onBack: () => void;
  onZoom: () => void;
  last: LastDecision | null;
  onStatus: (status: Status) => void;
}

function Detail(props: DetailProps) {
  const {expense, isPhone, category, center, isSent, last} = props;
  const checks = checksFor(expense);
  const name = firstName(expense.person);
  return (
    <div {...stylex.props(s.detail)}>
      {isPhone && (
        <div {...stylex.props(s.backBar)}>
          <IconButton variant="ghost" label="Back to the list" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={props.onBack} />
          <span {...stylex.props(s.strong)}>{expense.id}</span>
        </div>
      )}
      <div {...stylex.props(s.detailBody)}>
        <div {...stylex.props(s.facts)}>
          <div>
            <Heading level={2} xstyle={s.merchant}>
              {expense.merchant}
            </Heading>
            <div {...stylex.props(s.amount)}>{money(expense.cents)}</div>
            <div {...stylex.props(s.who)}>
              <Avatar name={expense.person} size={32} />
              <div {...stylex.props(s.whoText)}>
                <div {...stylex.props(s.strong)}>{expense.person}</div>
                <div {...stylex.props(s.quiet, s.small)}>{expense.when}</div>
              </div>
            </div>
          </div>
          <p {...stylex.props(s.note)}>{expense.note}</p>

          {expense.status === 'flagged' && (
            <div {...stylex.props(s.outcome)}>
              <TextArea label={\`Message to \${name}\`} rows={3} value={expense.message ?? ''} onChange={props.onMessage} />
              <div>
                <Button
                  label={isSent ? 'Sent' : 'Send message'}
                  icon={isSent ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
                  isDisabled={isSent || (expense.message ?? '').trim() === ''}
                  onClick={props.onSend}
                />
              </div>
            </div>
          )}

          <PolicyChecks checks={checks} />

          <div {...stylex.props(s.fields)}>
            <Selector label="Category" options={CATEGORIES} value={category} onChange={value => props.onCode({category: value})} />
            <Selector label="Cost center" options={COST_CENTERS} value={center} onChange={value => props.onCode({center: value})} />
          </div>
        </div>

        <div {...stylex.props(s.stage)}>
          {expense.receipt == null ? (
            <div {...stylex.props(s.noReceipt)}>
              <Icon icon={ReceiptTextIcon} size="lg" color="secondary" />
              <div>
                <div {...stylex.props(s.strong)}>No receipt yet</div>
                <div {...stylex.props(s.quiet)}>{expense.status === 'flagged' ? \`Waiting for \${name}\` : \`Flag this to ask \${name} for it\`}</div>
              </div>
            </div>
          ) : (
            <>
              <button type="button" aria-label="Enlarge the receipt" onClick={props.onZoom} {...stylex.props(s.paperButton)}>
                <Receipt expense={expense} receipt={expense.receipt} />
              </button>
              {!isPhone && (
                <span {...stylex.props(s.zoom)}>
                  <IconButton size="sm" variant="ghost" label="Enlarge" tooltip="Enlarge" icon={<Icon icon={MaximizeIcon} size="sm" />} onClick={props.onZoom} />
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {isPhone && last != null && <UndoNote last={last} isBar />}
      <div {...stylex.props(s.decide)}>
        {expense.status === 'review' ? (
          <>
            {!isPhone && last != null ? (
              <UndoNote last={last} />
            ) : (
              <span {...stylex.props(s.hints)}>
                <Kbd keys="j" />
                <Kbd keys="k" /> to move
              </span>
            )}
            <div {...stylex.props(s.grow)}>
              <Button size="lg" label="Flag" icon={<Icon icon={FlagIcon} size="sm" color="inherit" />} endContent={isPhone ? undefined : <KeyHint letter="F" />} onClick={() => props.onStatus('flagged')} />
            </div>
            <div {...stylex.props(s.grow)}>
              <Button size="lg" variant="primary" label="Approve" icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} endContent={isPhone ? undefined : <KeyHint letter="A" />} onClick={() => props.onStatus('approved')} />
            </div>
          </>
        ) : (
          <>
            <span {...stylex.props(s.decideNote, expense.status === 'approved' ? s.good : s.warn)}>
              <Icon icon={expense.status === 'approved' ? CheckIcon : FlagIcon} size="sm" color="inherit" />
              {expense.status === 'approved' ? 'Approved' : isSent ? \`Waiting for \${name}\` : 'Flagged, message not sent'}
            </span>
            <Button label="Back to review" onClick={() => props.onStatus('review')} />
            {expense.status === 'flagged' && <Button variant="primary" label="Approve" onClick={() => props.onStatus('approved')} />}
          </>
        )}
      </div>
    </div>
  );
}
`;export{e as default};