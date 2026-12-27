var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Payout Statements — a marketplace seller sees when the next payout lands,
 * what was taken out of each one, and where the money is right now.
 *
 * Frame: LayoutHeader (mark, title, status switch, download) | LayoutContent:
 * next payout and history chart, the ledger, bank accounts | LayoutPanel end
 * 448: one statement with its settlement rail and fee waterfall.
 *
 * Every figure is worked out from sales, orders, refunds, and adjustments, so
 * the chart, the ledger, the waterfall, and the downloaded file always agree.
 * A payout the bank returned can be sent again to another account, which moves
 * it back onto the rail.
 *
 * Responsive contract:
 * - >=1120px: ledger left, statement docked right.
 * - <1120px: the statement opens in a Drawer when a payout is picked.
 * - <=640px: ledger rows keep status, period, and payout; sales and costs are
 *   in the statement. Chart labels thin out. Nothing pans sideways.
 *
 * Container policy: bordered panels for the chart, ledger, and accounts; rows
 * inside. No cards.
 *
 * Fixture policy: ten fixed periods in integer cents, today fixed at July 20,
 * 2026. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {useToast} from '@astryxdesign/core/Toast';
import {ChevronDownIcon, DownloadIcon} from 'lucide-react';

// ============= FIXTURES =============

type Status = 'open' | 'moving' | 'returned' | 'paid';

interface Refund {
  order: string;
  item: string;
  cents: number;
}

interface Statement {
  id: string;
  period: string;
  /** Label under the chart column. */
  short: string;
  status: Status;
  sales: number;
  orders: number;
  refunds: Refund[];
  labels: number;
  adjustment?: {note: string; cents: number};
  /** Closed, sent, at the bank, in the account. */
  dates: [string, string, string, string];
  arrives: string;
  account: string;
}

const STATEMENTS: Statement[] = [
  {id: 'PO-1052', period: 'Jul 16 to 31', short: 'Jul 31', status: 'open', sales: 214830, orders: 31, refunds: [], labels: 6240, dates: ['Jul 31', 'Aug 3', 'Aug 4', 'Aug 5'], arrives: 'Wednesday, August 5', account: 'harborline'},
  {
    id: 'PO-1051', period: 'Jul 1 to 15', short: 'Jul 15', status: 'moving', sales: 612450, orders: 87, labels: 18430, dates: ['Jul 15', 'Jul 17', 'Jul 20', 'Jul 21'], arrives: 'Tuesday, July 21', account: 'harborline',
    refunds: [{order: '#48213', item: 'Trail pack, 40 L', cents: 12800}, {order: '#48177', item: 'Wool socks, 3 pairs', cents: 4200}, {order: '#48102', item: 'Camp mug', cents: 1900}],
  },
  {
    id: 'PO-1050', period: 'Jun 16 to 30', short: 'Jun 30', status: 'returned', sales: 584920, orders: 81, labels: 17115, dates: ['Jun 30', 'Jul 2', 'Jul 3', 'Jul 6'], arrives: 'Monday, July 6', account: 'firstfed',
    refunds: [{order: '#47988', item: 'Down jacket, M', cents: 21900}, {order: '#47921', item: 'Headlamp', cents: 4600}],
    adjustment: {note: 'Credit for a lost parcel, #47855', cents: 3850},
  },
  {
    id: 'PO-1049', period: 'Jun 1 to 15', short: 'Jun 15', status: 'paid', sales: 701265, orders: 98, labels: 20760, dates: ['Jun 15', 'Jun 17', 'Jun 18', 'Jun 19'], arrives: 'Friday, June 19', account: 'harborline',
    refunds: [{order: '#47740', item: 'Two person tent', cents: 28900}, {order: '#47702', item: 'Trekking poles', cents: 8900}, {order: '#47655', item: 'Camp mug', cents: 1900}],
  },
  {
    id: 'PO-1048', period: 'May 16 to 31', short: 'May 31', status: 'paid', sales: 655340, orders: 92, labels: 19480, dates: ['May 31', 'Jun 2', 'Jun 3', 'Jun 4'], arrives: 'Thursday, June 4', account: 'harborline',
    refunds: [{order: '#47390', item: 'Rain shell, S', cents: 16500}],
    adjustment: {note: 'Spring sale promotion fee', cents: -12500},
  },
  {
    id: 'PO-1047', period: 'May 1 to 15', short: 'May 15', status: 'paid', sales: 498710, orders: 70, labels: 14820, dates: ['May 15', 'May 18', 'May 19', 'May 20'], arrives: 'Wednesday, May 20', account: 'harborline',
    refunds: [{order: '#46977', item: 'Sleeping pad', cents: 9800}, {order: '#46931', item: 'Dry bag set', cents: 5400}],
  },
  {
    id: 'PO-1046', period: 'Apr 16 to 30', short: 'Apr 30', status: 'paid', sales: 530125, orders: 76, labels: 16070, dates: ['Apr 30', 'May 4', 'May 5', 'May 6'], arrives: 'Wednesday, May 6', account: 'harborline',
    refunds: [{order: '#46610', item: 'Down jacket, L', cents: 21900}],
  },
  {
    id: 'PO-1045', period: 'Apr 1 to 15', short: 'Apr 15', status: 'paid', sales: 472990, orders: 68, labels: 14390, dates: ['Apr 15', 'Apr 17', 'Apr 20', 'Apr 21'], arrives: 'Tuesday, April 21', account: 'firstfed',
    refunds: [{order: '#46288', item: 'Stove kit', cents: 7600}],
  },
  {
    id: 'PO-1044', period: 'Mar 16 to 31', short: 'Mar 31', status: 'paid', sales: 561480, orders: 79, labels: 16705, dates: ['Mar 31', 'Apr 2', 'Apr 3', 'Apr 6'], arrives: 'Monday, April 6', account: 'firstfed',
    refunds: [{order: '#45971', item: 'Trail pack, 40 L', cents: 12800}, {order: '#45930', item: 'Gaiters', cents: 3900}],
  },
  {
    id: 'PO-1043', period: 'Mar 1 to 15', short: 'Mar 15', status: 'paid', sales: 438260, orders: 62, labels: 13110, dates: ['Mar 15', 'Mar 17', 'Mar 18', 'Mar 19'], arrives: 'Thursday, March 19', account: 'firstfed',
    refunds: [{order: '#45512', item: 'Water filter', cents: 5900}],
  },
];

interface Account {
  id: string;
  bank: string;
  last4: string;
  use: string;
  isClosed?: boolean;
  tint: string;
}

const ACCOUNTS: Account[] = [
  {id: 'harborline', bank: 'Harborline Business', last4: '4821', use: 'Operating', tint: '#2F6BB0'},
  {id: 'pinecrest', bank: 'Pinecrest Savings', last4: '7710', use: 'Tax reserve', tint: '#2E7D5B'},
  {id: 'firstfed', bank: 'First Federal', last4: '9034', use: 'Closed July 1', isClosed: true, tint: '#8A6A3B'},
];
const accountOf = (id: string) => ACCOUNTS.find(item => item.id === id) ?? ACCOUNTS[0];

// ============= MATH AND FORMAT =============

const PLATFORM_RATE = 0.08;
const CARD_RATE = 0.029;
const CARD_FLAT = 30;

interface Breakdown {
  platform: number;
  card: number;
  refunds: number;
  adjustment: number;
  payout: number;
}

function breakdownOf(statement: Statement): Breakdown {
  const {sales, orders, refunds, labels, adjustment} = statement;
  const platform = Math.round(sales * PLATFORM_RATE);
  const card = Math.round(sales * CARD_RATE) + orders * CARD_FLAT;
  const returned = refunds.reduce((total, refund) => total + refund.cents, 0);
  const extra = adjustment?.cents ?? 0;
  return {platform, card, refunds: returned, adjustment: extra, payout: sales - platform - card - returned - labels + extra};
}

const group = (n: number) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');
function money(cents: number): string {
  const abs = Math.abs(cents);
  return \`\${cents < 0 ? '−' : ''}$\${group(Math.floor(abs / 100))}.\${String(abs % 100).padStart(2, '0')}\`;
}
const whole = (cents: number) => \`$\${group(Math.round(cents / 100))}\`;

const STATUS_TEXT: Record<Status, (statement: Statement) => string> = {
  open: statement => \`Closes \${statement.dates[0]}\`,
  moving: statement => \`Arrives \${statement.dates[3]}\`,
  returned: () => 'Sent back',
  paid: statement => \`Paid \${statement.dates[3]}\`,
};

/** Saves a real CSV file from the same numbers that are on screen. */
function saveCsv(name: string, rows: (string | number)[][]) {
  const text = rows.map(row => row.map(cell => (typeof cell === 'number' ? (cell / 100).toFixed(2) : \`"\${cell.replace(/"/g, '""')}"\`)).join(',')).join('\\n');
  const url = URL.createObjectURL(new Blob([text], {type: 'text/csv'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#4A3FC4, #B7B0FF)',
  '--color-text-accent': 'light-dark(#4338B4, #C3BDFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17123F)',
  '--color-accent-muted': 'light-dark(rgba(74, 63, 196, 0.09), rgba(183, 176, 255, 0.13))',
  '--color-background-body': 'light-dark(#F6F6FA, #111116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1B22)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1B22)',
  '--color-text-secondary': 'light-dark(#5C5C6E, #A9A9BA)',
  '--ps-keep': 'light-dark(#5B50D6, #8F85F2)',
  '--ps-keep-soft': 'light-dark(#C9C5F3, #4A4582)',
  '--ps-cost': 'light-dark(#D3D4DF, #454553)',
  '--ps-less': 'light-dark(#D07A3A, #E09A63)',
  '--ps-more': 'light-dark(#2E8A5E, #69BE93)',
  '--ps-good': 'light-dark(#1F7048, #82D2A6)',
  '--ps-bad': 'light-dark(#B3203A, #FF97A2)',
  '--ps-bad-fill': 'light-dark(#D6334A, #F4707F)',
  '--ps-bad-wash': 'light-dark(rgba(214, 51, 74, 0.08), rgba(244, 112, 127, 0.12))',
  '--ps-track': 'light-dark(#EFEFF5, #26262F)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';
const HATCH = 'repeating-linear-gradient(135deg, var(--color-background-card) 0 2px, transparent 2px 6px)';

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
  small: {fontSize: 13},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  end: {textAlign: 'end'},
  bad: {color: 'var(--ps-bad)'},
  good: {color: 'var(--ps-good)'},
  accent: {color: 'var(--color-text-accent)'},

  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', marginInlineEnd: 'auto'},
  filter: {width: {default: 'auto', [PHONE]: '100%'}, order: {default: 0, [PHONE]: 1}},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1080,
    marginInline: 'auto',
    paddingBlock: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-3)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  panelTitle: {fontSize: 15, lineHeight: '20px'},

  // ---- next payout and history ----
  lead: {paddingBlock: 'var(--spacing-5)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  leadText: {
    margin: 0,
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    fontWeight: 600,
    letterSpacing: '-0.018em',
    textWrap: 'balance',
    fontVariantNumeric: 'tabular-nums',
  },
  leadNote: {margin: 0, marginBlockStart: 4, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  alert: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-2)',
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ps-bad-wash)',
    color: 'var(--ps-bad)',
    fontWeight: 500,
  },
  chart: {display: 'flex', alignItems: 'stretch', gap: {default: 6, [PHONE]: 2}, height: {default: 208, [PHONE]: 168}, marginBlockStart: 'var(--spacing-5)', marginInline: -6},
  col: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingBlock: 6,
    paddingInline: {default: 8, [PHONE]: 4},
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  colOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-text-primary)', fontWeight: 600},
  bars: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2},
  colValue: {textAlign: 'center', whiteSpace: 'nowrap', marginBlockEnd: 2, display: {default: 'block', [PHONE]: 'none'}},
  barCost: {flexShrink: 0, backgroundColor: 'var(--ps-cost)', borderStartStartRadius: 4, borderStartEndRadius: 4},
  barKeep: {flexShrink: 0, backgroundColor: 'var(--ps-keep)', borderEndStartRadius: 4, borderEndEndRadius: 4},
  barOpen: {backgroundImage: HATCH},
  barBad: {backgroundColor: 'var(--ps-bad-fill)'},
  colLabel: {display: 'flex', justifyContent: 'center', marginBlockStart: 6, whiteSpace: 'nowrap', height: 16},
  thin: {visibility: {default: 'visible', [PHONE]: 'hidden'}},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-4)', marginBlockStart: 'var(--spacing-3)', fontSize: 13},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  swatch: {width: 10, height: 10, borderRadius: 3},

  // ---- ledger ----
  ledgerHead: {
    display: {default: 'grid', [PHONE]: 'none'},
    alignItems: 'center',
    height: 40,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  grid: {
    gridTemplateColumns: {default: '152px minmax(0, 1fr) 100px 100px 112px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  row: {
    display: 'grid',
    alignItems: 'center',
    width: '100%',
    minHeight: {default: 48, [PHONE]: 60},
    paddingBlock: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  state: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', whiteSpace: 'nowrap', gridRow: {default: 'auto', [PHONE]: 2}, fontSize: {default: 14, [PHONE]: 13}},
  period: {gridRow: {default: 'auto', [PHONE]: 1}, alignSelf: {default: 'center', [PHONE]: 'end'}},
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  payout: {gridRow: {default: 'auto', [PHONE]: '1 / 3'}, gridColumn: {default: 'auto', [PHONE]: 2}},

  // ---- accounts ----
  sectionHead: {paddingBlockStart: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-3)', paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}},
  account: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 60,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  accountText: {flexGrow: 1, minWidth: 0},

  // ---- statement ----
  statement: {display: 'flex', flexDirection: 'column'},
  part: {
    paddingBlock: 'var(--spacing-5)',
    paddingInline: 'var(--spacing-5)',
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  partFlush: {paddingInline: 0, paddingBlockStart: {default: 'var(--spacing-5)', ':first-child': 0}},
  amount: {fontSize: 34, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums'},
  statementTitle: {fontSize: 15, lineHeight: '20px'},

  // ---- settlement rail ----
  rail: {margin: 0, marginBlockStart: 'var(--spacing-5)', padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'},
  stop: {position: 'relative', paddingBlockStart: 26, fontSize: 13, lineHeight: '18px', paddingInlineEnd: 6},
  stopEnd: {textAlign: 'end', paddingInlineEnd: 0},
  stopMid: {textAlign: 'center', paddingInlineEnd: 0},
  stopName: {display: 'block', fontWeight: 500},
  track: {position: 'relative', gridColumn: '1 / -1', gridRow: 1, height: 20, marginBlockEnd: -20, pointerEvents: 'none'},
  trackSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  node: {position: 'absolute', insetBlockStart: 10, transform: 'translate(-50%, -50%)', display: 'flex'},

  // ---- waterfall ----
  fall: {marginBlockStart: 'var(--spacing-3)'},
  step: {
    display: 'grid',
    gridTemplateColumns: '128px minmax(0, 1fr) 88px 16px',
    columnGap: 'var(--spacing-2)',
    alignItems: 'center',
    width: '100%',
    minHeight: 40,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-2)',
    marginInline: 'calc(var(--spacing-2) * -1)',
    boxSizing: 'content-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
  },
  stepLive: {
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  stepBar: {position: 'relative', height: 40},
  stepFill: {position: 'absolute', insetBlock: 9, minWidth: 2, borderRadius: 3},
  stepLink: {position: 'absolute', insetBlockStart: 31, height: 18, width: 1, backgroundColor: 'var(--color-border-emphasized)'},
  stepTotal: {fontWeight: 600},
  chevron: {
    display: 'flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  more: {paddingBlockEnd: 'var(--spacing-3)', fontSize: 13, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: 4},
  moreRow: {display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr) auto', columnGap: 'var(--spacing-2)', paddingInlineEnd: 24},

  // ---- destination ----
  dest: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  fix: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)', marginBlockStart: 'var(--spacing-4)', padding: 'var(--spacing-4)', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--ps-bad-wash)'},
  fixText: {margin: 0, textWrap: 'pretty'},
  actions: {marginBlockStart: 'var(--spacing-4)'},
});

// ============= GLYPHS =============

function PayoutMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6.5 11.5 14 7l7.5 4.5Z" fill="var(--color-on-accent)" />
      <path d="M9 13.5v5M14 13.5v5M19 13.5v5M7 21h14" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Clock-like dot: hollow while open, half while moving, full when paid. */
function StatusGlyph({status, size = 14}: {status: Status; size?: number}) {
  const color = status === 'returned' ? 'var(--ps-bad-fill)' : status === 'paid' ? 'var(--ps-more)' : 'var(--ps-keep)';
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" style={{flexShrink: 0}}>
      <circle cx="7" cy="7" r="6" fill={status === 'paid' || status === 'returned' ? color : 'none'} stroke={color} strokeWidth="1.6" strokeDasharray={status === 'open' ? '2.2 2.5' : undefined} />
      {status === 'moving' && <path d="M7 3.4a3.6 3.6 0 0 1 0 7.2Z" fill={color} />}
      {status === 'paid' && <path d="m4.4 7.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--color-background-card)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
      {status === 'returned' && <path d="m5 5 4 4M9 5 5 9" stroke="var(--color-background-card)" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

function BankTile({account}: {account: Account}) {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" style={{flexShrink: 0, opacity: account.isClosed ? 0.5 : 1}}>
      <rect width="36" height="36" rx="10" fill={account.tint} />
      {account.id === 'harborline' && <path d="M9 21c3 0 3-3 6-3s3 3 6 3 3-3 6-3M9 15.5c3 0 3-3 6-3s3 3 6 3 3-3 6-3" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />}
      {account.id === 'pinecrest' && <path d="m18 8 6.5 9h-3l4.5 7H10l4.5-7h-3ZM18 24v4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />}
      {account.id === 'firstfed' && <path d="M13 26V10.5h11M13 18h8.5" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

// ============= SETTLEMENT RAIL =============

const STOPS = ['Closed', 'Sent', 'At the bank', 'Paid'];

function SettlementRail({statement}: {statement: Statement}) {
  const {status, dates} = statement;
  // How far along the four stops the money is.
  const reached = status === 'open' ? -1 : status === 'moving' ? (dates[2] === 'Jul 20' ? 2 : 1) : 3;
  const share = status === 'open' ? 0 : (reached / 3) * 100;
  const color = status === 'returned' ? 'var(--ps-bad-fill)' : status === 'paid' ? 'var(--ps-more)' : 'var(--ps-keep)';
  const names = status === 'returned' ? ['Closed', 'Sent', 'At the bank', 'Sent back'] : status === 'open' ? ['Closes', 'Sent', 'At the bank', 'Paid'] : STOPS;
  // Nodes sit at the ends and the thirds, so labels hug the same points.
  const place = (index: number) => (index === 0 ? '7px' : index === 3 ? 'calc(100% - 7px)' : \`\${(index / 3) * 100}%\`);
  return (
    <ol aria-label="Settlement" {...stylex.props(s.rail)}>
      <li role="presentation" {...stylex.props(s.track)}>
        <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.trackSvg)}>
          <line x1="2" x2="98" y1="10" y2="10" stroke="var(--color-border-emphasized)" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {share > 0 && <line x1="2" x2={Math.min(98, share)} y1="10" y2="10" stroke={color} strokeWidth="3" vectorEffect="non-scaling-stroke" />}
        </svg>
        {names.map((name, index) => {
          const isDone = index <= reached;
          const isHere = index === reached && status === 'moving';
          return (
            <span key={name} {...stylex.props(s.node)} style={{insetInlineStart: place(index)}}>
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" style={{overflow: 'visible'}}>
                {isHere && <circle cx="10" cy="10" r="10" fill={color} opacity="0.22" />}
                <circle cx="10" cy="10" r="6" fill={isDone ? color : 'var(--color-background-surface)'} stroke={isDone ? color : 'var(--color-border-emphasized)'} strokeWidth="2" />
                {isDone && !isHere && index === 3 && status === 'returned' && <path d="m8 8 4 4M12 8l-4 4" stroke="var(--color-background-surface)" strokeWidth="1.8" strokeLinecap="round" />}
                {isDone && !isHere && !(index === 3 && status === 'returned') && <path d="m7.4 10.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--color-background-surface)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
            </span>
          );
        })}
      </li>
      <RailLabels names={names} dates={dates} reached={reached} isReturned={status === 'returned'} />
    </ol>
  );
}

/** Labels line up with nodes at 0, 1/3, 2/3 and 1 rather than cell centers. */
function RailLabels({names, dates, reached, isReturned}: {names: string[]; dates: string[]; reached: number; isReturned: boolean}) {
  return (
    <>
      {names.map((name, index) => {
        const shift = index === 1 ? 'translateX(-16.7%)' : index === 2 ? 'translateX(16.7%)' : undefined;
        return (
          <li
            key={name}
            aria-current={index === reached ? 'step' : undefined}
            style={{gridRow: 1, gridColumn: index + 1, transform: shift}}
            {...stylex.props(s.stop, (index === 1 || index === 2) && s.stopMid, index === 3 && s.stopEnd, index > reached && s.quiet)}>
            <span {...stylex.props(s.stopName, isReturned && index === 3 && s.bad)}>{name}</span>
            <span {...stylex.props(s.quiet, s.num)}>{dates[index]}</span>
          </li>
        );
      })}
    </>
  );
}

// ============= FEE WATERFALL =============

interface Step {
  id: string;
  label: string;
  cents: number;
  detail?: ReactNode;
}

function FeeWaterfall({statement}: {statement: Statement}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const {sales, orders, refunds, labels, adjustment} = statement;
  const parts = breakdownOf(statement);
  const steps: Step[] = [
    {id: 'platform', label: 'Marketplace fee', cents: -parts.platform, detail: \`8% of \${money(sales)}\`},
    {id: 'card', label: 'Card processing', cents: -parts.card, detail: \`2.9% of sales, plus $0.30 on each of \${orders} orders\`},
    {
      id: 'refunds',
      label: refunds.length === 0 ? 'Refunds' : \`Refunds, \${refunds.length}\`,
      cents: -parts.refunds,
      detail:
        refunds.length === 0
          ? undefined
          : refunds.map(refund => (
              <span key={refund.order} {...stylex.props(s.moreRow, s.num)}>
                <span>{refund.order}</span>
                <span {...stylex.props(s.clip)}>{refund.item}</span>
                <span>{money(refund.cents)}</span>
              </span>
            )),
    },
    {id: 'labels', label: 'Shipping labels', cents: -labels, detail: \`\${orders} labels bought through the marketplace\`},
    ...(adjustment == null ? [] : [{id: 'adjustment', label: adjustment.cents > 0 ? 'Credit' : 'Adjustment', cents: adjustment.cents, detail: adjustment.note}]),
  ];
  const width = (cents: number) => \`\${(Math.abs(cents) / sales) * 100}%\`;
  let running = sales;
  return (
    <div {...stylex.props(s.fall)}>
      <div {...stylex.props(s.step)}>
        <span>Sales</span>
        <span aria-hidden="true" {...stylex.props(s.stepBar)}>
          <span {...stylex.props(s.stepFill)} style={{insetInlineStart: 0, width: '100%', backgroundColor: 'var(--ps-keep-soft)'}} />
          <span {...stylex.props(s.stepLink)} style={{insetInlineStart: 'calc(100% - 1px)'}} />
        </span>
        <span {...stylex.props(s.end, s.num)}>{money(sales)}</span>
      </div>
      {steps.map(step => {
        const before = running;
        running += step.cents;
        const isOpen = openId === step.id;
        const from = Math.min(before, running);
        return (
          <div key={step.id}>
            <button
              type="button"
              aria-expanded={step.detail == null ? undefined : isOpen}
              disabled={step.detail == null}
              onClick={() => setOpenId(isOpen ? null : step.id)}
              {...stylex.props(s.step, step.detail != null && s.stepLive)}>
              <span {...stylex.props(s.clip)}>{step.label}</span>
              <span aria-hidden="true" {...stylex.props(s.stepBar)}>
                <span
                  {...stylex.props(s.stepFill)}
                  style={{insetInlineStart: width(from), width: width(step.cents), backgroundColor: step.cents > 0 ? 'var(--ps-more)' : 'var(--ps-less)', opacity: step.cents === 0 ? 0 : 1}}
                />
                {!isOpen && <span {...stylex.props(s.stepLink)} style={{insetInlineStart: \`calc(\${width(running)} - \${running >= sales ? 1 : 0}px)\`}} />}
              </span>
              <span {...stylex.props(s.end, s.num, step.cents > 0 && s.good)}>{step.cents > 0 ? \`+\${money(step.cents)}\` : money(step.cents)}</span>
              <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>{step.detail != null && <Icon icon={ChevronDownIcon} size="sm" color="inherit" />}</span>
            </button>
            {isOpen && <div {...stylex.props(s.more)}>{step.detail}</div>}
          </div>
        );
      })}
      <div {...stylex.props(s.step, s.stepTotal)}>
        <span>{statement.status === 'open' ? 'Payout so far' : 'Payout'}</span>
        <span aria-hidden="true" {...stylex.props(s.stepBar)}>
          <span {...stylex.props(s.stepFill)} style={{insetInlineStart: 0, width: width(parts.payout), backgroundColor: 'var(--ps-keep)'}} />
        </span>
        <span {...stylex.props(s.end, s.num)}>{money(parts.payout)}</span>
      </div>
    </div>
  );
}

// ============= STATEMENT =============

interface StatementProps {
  statement: Statement;
  isInDrawer: boolean;
  onAccount: (id: string) => void;
  onResend: (account: string) => void;
  onDownload: () => void;
}

function StatementView({statement, isInDrawer, onAccount, onResend, onDownload}: StatementProps) {
  const {payout} = breakdownOf(statement);
  const account = accountOf(statement.account);
  const open = ACCOUNTS.filter(item => item.isClosed !== true);
  const [target, setTarget] = useState(open[0].id);
  const options = open.map(item => ({value: item.id, label: \`\${item.bank} \${item.last4}\`}));
  const line =
    statement.status === 'open'
      ? \`So far, for sales from \${statement.period}\`
      : statement.status === 'returned'
        ? \`Sent back on \${statement.arrives}\`
        : statement.status === 'moving'
          ? \`Arrives \${statement.arrives}\`
          : \`Paid \${statement.arrives}\`;
  return (
    <div {...stylex.props(s.statement)}>
      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        {!isInDrawer && (
          <Heading level={2} xstyle={s.statementTitle}>
            {statement.period}
          </Heading>
        )}
        <div {...stylex.props(s.amount)}>{money(payout)}</div>
        <div {...stylex.props(statement.status === 'returned' ? s.bad : s.quiet)}>{line}</div>
        <SettlementRail statement={statement} />
        {statement.status === 'returned' && (
          <div {...stylex.props(s.fix)}>
            <p {...stylex.props(s.fixText)}>
              {account.bank} {account.last4} is closed, so the bank sent the money back. Pick another account and we will send it again tomorrow.
            </p>
            <Selector label="Send it to" options={options} value={target} onChange={setTarget} />
            <div>
              <Button variant="primary" label={\`Send \${money(payout)} again\`} onClick={() => onResend(target)} />
            </div>
          </div>
        )}
      </section>

      <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
        <Heading level={3} xstyle={s.statementTitle}>
          You keep {((payout / statement.sales) * 100).toFixed(1)}% of sales
        </Heading>
        <FeeWaterfall key={statement.id} statement={statement} />
        <div {...stylex.props(s.actions)}>
          <Button label="Download CSV" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={onDownload} />
        </div>
      </section>

      {statement.status !== 'returned' && (
        <section {...stylex.props(s.part, isInDrawer && s.partFlush)}>
          {statement.status === 'open' ? (
            <Selector label="Pay into" options={options} value={statement.account} onChange={onAccount} />
          ) : (
            <div {...stylex.props(s.dest)}>
              <BankTile account={account} />
              <div>
                <div {...stylex.props(s.strong)}>
                  {account.bank} {account.last4}
                </div>
                <div {...stylex.props(s.quiet, s.small)}>Reference {statement.id}</div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// ============= PAGE =============

type Filter = 'all' | 'moving' | 'paid';

export default function PayoutStatements() {
  const showToast = useToast();
  const isDocked = useMediaQuery('(min-width: 1120px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [statements, setStatements] = useState(STATEMENTS);
  const [selectedId, setSelectedId] = useState('PO-1051');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [mainAccount, setMainAccount] = useState('harborline');

  const selected = statements.find(item => item.id === selectedId) ?? statements[0];
  const rows = statements.filter(item => filter === 'all' || (filter === 'paid' ? item.status === 'paid' : item.status !== 'paid'));
  const moving = statements.filter(item => item.status === 'moving');
  // Newest first, and a payout sent again always lands after the regular one.
  const next = moving[0] ?? statements[0];
  const returned = statements.find(item => item.status === 'returned');
  const paidTotal = useMemo(() => statements.filter(item => item.status === 'paid').reduce((total, item) => total + breakdownOf(item).payout, 0), [statements]);

  const patch = (id: string, change: Partial<Statement>) => setStatements(current => current.map(item => (item.id === id ? {...item, ...change} : item)));
  const pick = (id: string) => {
    setSelectedId(id);
    setIsDrawerOpen(true);
  };

  const download = (items: Statement[], name: string) => {
    saveCsv(name, [
      ['Statement', 'Period', 'Status', 'Orders', 'Sales', 'Marketplace fee', 'Card processing', 'Refunds', 'Shipping labels', 'Adjustment', 'Payout'],
      ...items.map(item => {
        const parts = breakdownOf(item);
        return [item.id, item.period, STATUS_TEXT[item.status](item), String(item.orders), item.sales, -parts.platform, -parts.card, -parts.refunds, -item.labels, parts.adjustment, parts.payout];
      }),
    ]);
    showToast({body: \`Downloaded \${name}\`, uniqueID: 'download'});
  };

  const view = (isInDrawer: boolean) => (
    <StatementView
      key={selected.id}
      statement={selected}
      isInDrawer={isInDrawer}
      onAccount={account => patch(selected.id, {account})}
      onResend={account => {
        const before = statements;
        patch(selected.id, {status: 'moving', account, dates: [selected.dates[0], 'Jul 21', 'Jul 22', 'Jul 23'], arrives: 'Thursday, July 23'});
        const dismiss = showToast({
          body: \`Sending \${money(breakdownOf(selected).payout)} to \${accountOf(account).bank}\`,
          uniqueID: 'resend',
          endContent: (
            <Button
              size="sm"
              variant="ghost"
              label="Undo"
              onClick={() => {
                setStatements(before);
                dismiss();
              }}
            />
          ),
        });
      }}
      onDownload={() => download([selected], \`\${selected.id}.csv\`)}
    />
  );

  const top = Math.max(...statements.map(item => item.sales));
  const history = [...statements].reverse();

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <PayoutMark />
              <Heading level={1} xstyle={s.title}>
                Payouts
              </Heading>
              <div {...stylex.props(s.filter)}>
                <SegmentedControl label="Show" size="sm" layout={isPhone ? 'fill' : 'hug'} value={filter} onChange={value => setFilter(value as Filter)}>
                  <SegmentedControlItem value="all" label="All" />
                  <SegmentedControlItem value="moving" label="Not paid yet" />
                  <SegmentedControlItem value="paid" label="Paid" />
                </SegmentedControl>
              </div>
              <Button label="Download all" isIconOnly={isPhone} icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={() => download(rows, 'payouts.csv')} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <section aria-label="Next payout" {...stylex.props(s.panel, s.lead)}>
                <h2 {...stylex.props(s.leadText)}>
                  {money(breakdownOf(next).payout)} arrives {next.arrives}
                </h2>
                <p {...stylex.props(s.leadNote)}>{whole(paidTotal)} paid since March</p>
                {returned != null && (
                  <div {...stylex.props(s.alert)}>
                    The bank sent back {money(breakdownOf(returned).payout)}
                    <Button size="sm" variant="secondary" label="Send it again" onClick={() => pick(returned.id)} />
                  </div>
                )}
                <div role="group" aria-label="Payout history" {...stylex.props(s.chart)}>
                  {history.map((item, index) => {
                    const {payout} = breakdownOf(item);
                    const isOn = item.id === selected.id;
                    return (
                      <button key={item.id} type="button" aria-pressed={isOn} aria-label={\`\${item.period}, \${money(payout)} of \${money(item.sales)} in sales\`} onClick={() => pick(item.id)} {...stylex.props(s.col, isOn && s.colOn)}>
                        <span {...stylex.props(s.bars)}>
                          <span {...stylex.props(s.colValue)}>{whole(payout)}</span>
                          <span {...stylex.props(s.barCost, item.status === 'open' && s.barOpen)} style={{height: \`\${((item.sales - payout) / top) * 84}%\`}} />
                          <span {...stylex.props(s.barKeep, item.status === 'open' && s.barOpen, item.status === 'returned' && s.barBad)} style={{height: \`\${(payout / top) * 84}%\`}} />
                        </span>
                        <span {...stylex.props(s.colLabel, index % 3 !== 0 && s.thin)}>{item.short}</span>
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.legend, s.quiet)}>
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--ps-keep)'}} />
                    Paid to you
                  </span>
                  <span {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.swatch)} style={{backgroundColor: 'var(--ps-cost)'}} />
                    Fees, refunds, and labels
                  </span>
                </div>
              </section>

              <section aria-label="Statements" {...stylex.props(s.panel)}>
                <div aria-hidden="true" {...stylex.props(s.ledgerHead, s.grid)}>
                  <span>Status</span>
                  <span>Period</span>
                  <span {...stylex.props(s.end)}>Sales</span>
                  <span {...stylex.props(s.end)}>Taken out</span>
                  <span {...stylex.props(s.end)}>Payout</span>
                </div>
                {rows.map(item => {
                  const {payout} = breakdownOf(item);
                  return (
                    <button key={item.id} type="button" aria-pressed={item.id === selected.id} onClick={() => pick(item.id)} {...stylex.props(s.row, s.grid, item.id === selected.id && s.rowOn)}>
                      <span {...stylex.props(s.state, s.num, item.status === 'returned' ? s.bad : s.quiet)}>
                        <StatusGlyph status={item.status} />
                        {STATUS_TEXT[item.status](item)}
                      </span>
                      <span {...stylex.props(s.period, s.clip, s.num)}>{item.period}</span>
                      <span {...stylex.props(s.wide, s.end, s.num, s.quiet)}>{money(item.sales)}</span>
                      <span {...stylex.props(s.wide, s.end, s.num, s.quiet)}>{money(payout - item.sales)}</span>
                      <span {...stylex.props(s.payout, s.end, s.num, s.strong)}>{money(payout)}</span>
                    </button>
                  );
                })}
                {rows.length === 0 && <EmptyState isCompact title="Nothing here" description="Payouts show up here as they are made." />}
              </section>

              <section aria-label="Bank accounts" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2} xstyle={s.panelTitle}>
                    Bank accounts
                  </Heading>
                </div>
                {ACCOUNTS.map(account => (
                  <div key={account.id} {...stylex.props(s.account)}>
                    <BankTile account={account} />
                    <div {...stylex.props(s.accountText)}>
                      <div {...stylex.props(s.strong, s.clip)}>
                        {account.bank} {account.last4}
                      </div>
                      <div {...stylex.props(s.quiet, s.small)}>{account.use}</div>
                    </div>
                    {account.id === mainAccount ? (
                      <span {...stylex.props(s.quiet)}>New payouts</span>
                    ) : account.isClosed === true ? null : (
                      <Button
                        size="sm"
                        variant="secondary"
                        label={\`Use \${account.bank} for new payouts\`}
                        onClick={() => {
                          setMainAccount(account.id);
                          setStatements(current => current.map(item => (item.status === 'open' ? {...item, account: account.id} : item)));
                          showToast({body: \`New payouts go to \${account.bank}\`, uniqueID: 'account'});
                        }}>
                        Use for new payouts
                      </Button>
                    )}
                  </div>
                ))}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={448} padding={0} hasDivider label="Statement">
              {view(false)}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} width={448} experimental={{isFullWidthOnMobile: true}} padding={5} label="Statement">
          <DrawerHeader style={{margin: '-20px -20px 0'}} title={selected.period} onOpenChange={setIsDrawerOpen} />
          {view(true)}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};