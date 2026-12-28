var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Denari — Currency Pockets. A traveler's four currencies as a stack of notes.
 *
 * Frame: 60px header · total · overlapping note stack (tap one to open it) ·
 *   that pocket's ledger · thumb dock with Spend and Exchange.
 * Responsive contract: notes fill the column; engraving scales with them. From
 *   480px up the column stays 430px wide and centered.
 * Container policy: notes are colored objects in both schemes; the rest is
 *   Astryx surface tokens.
 * Fixture policy: fixed rates and entries. The total is always the sum of the
 *   four pockets at those rates, and "spent today" is always the ledger's sum.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  ArrowDownIcon,
  ArrowLeftRightIcon,
  DeleteIcon,
  PlusIcon,
  ShoppingBagIcon,
  TicketIcon,
  TrainFrontIcon,
  UtensilsIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';

const THEME = {
  '--brand': 'light-dark(#7A4312, #EDB27A)',
  '--ring': 'light-dark(#7A4312, #EDB27A)',
  '--eur': 'light-dark(#24508F, #2B5593)',
  '--jpy': 'light-dark(#93394C, #96404F)',
  '--gbp': 'light-dark(#24664F, #2A6B54)',
  '--thb': 'light-dark(#87540F, #875616)',
  '--color-accent': 'light-dark(#7A4312, #EDB27A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A1604)',
  '--color-accent-muted': 'light-dark(rgba(122,67,18,0.12), rgba(237,178,122,0.18))',
  '--stage': 'color-mix(in srgb, #C98A4B 5%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #C98A4B 12%, var(--color-background-body))',
} as CSSProperties;

// ---------------------------------------------------------------------------
// PHONE STAGE — edge-to-edge on a phone, a hairlined 430px column on desktop.
// ---------------------------------------------------------------------------

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--page)',
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    WebkitFontSmoothing: 'antialiased',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  press: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.3,
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px) scale(0.97)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    minWidth: '44px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127,127,127,0.22)'},
    },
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

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time; a new one replaces the last, and each leaves on its own. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({id: seq.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function ToastDock({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.press, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type PocketId = 'eur' | 'jpy' | 'gbp' | 'thb';

interface Pocket {
  id: PocketId;
  code: string;
  symbol: string;
  name: string;
  plural: string;
  use: string;
  decimals: number;
  usd: number;
  daily: number;
  sliderMax: number;
  step: number;
}

const POCKETS: Pocket[] = [
  {id: 'eur', code: 'EUR', symbol: '€', name: 'Euro', plural: 'euros', use: 'Trains and museums', decimals: 2, usd: 1.08, daily: 70, sliderMax: 300, step: 5},
  {id: 'gbp', code: 'GBP', symbol: '£', name: 'Pound', plural: 'pounds', use: 'Layover', decimals: 2, usd: 1.27, daily: 25, sliderMax: 120, step: 5},
  {id: 'thb', code: 'THB', symbol: '฿', name: 'Baht', plural: 'baht', use: 'Beach week', decimals: 0, usd: 0.0275, daily: 1200, sliderMax: 6000, step: 100},
  {id: 'jpy', code: 'JPY', symbol: '¥', name: 'Yen', plural: 'yen', use: 'Food and markets', decimals: 0, usd: 0.00675, daily: 9000, sliderMax: 30000, step: 500},
];
const BY_ID = Object.fromEntries(POCKETS.map(p => [p.id, p])) as Record<PocketId, Pocket>;
const START_BALANCES: Record<PocketId, number> = {eur: 420, gbp: 150, thb: 8400, jpy: 62000};
const FEE = 0.0125;

type Kind = 'food' | 'transit' | 'tickets' | 'shopping' | 'exchange';
const KIND_ICON: Record<Kind, LucideIcon> = {
  food: UtensilsIcon,
  transit: TrainFrontIcon,
  tickets: TicketIcon,
  shopping: ShoppingBagIcon,
  exchange: ArrowLeftRightIcon,
};
const KIND_LABEL: Record<Exclude<Kind, 'exchange'>, string> = {
  food: 'Food',
  transit: 'Transit',
  tickets: 'Tickets',
  shopping: 'Shops',
};

interface Entry {
  id: string;
  pocket: PocketId;
  kind: Kind;
  title: string;
  when: string;
  isToday: boolean;
  amount: number; // signed, in the pocket's currency
}

const ENTRIES: Entry[] = [
  {id: 'e1', pocket: 'jpy', kind: 'shopping', title: 'Nishiki Market', when: '1:30 PM', isToday: true, amount: -6000},
  {id: 'e2', pocket: 'jpy', kind: 'food', title: 'Ramen Genki', when: '12:40 PM', isToday: true, amount: -1800},
  {id: 'e3', pocket: 'jpy', kind: 'transit', title: 'Rail day pass', when: '8:15 AM', isToday: true, amount: -3400},
  {id: 'e4', pocket: 'jpy', kind: 'exchange', title: 'From euros', when: 'Yesterday', isToday: false, amount: 12640},
  {id: 'e5', pocket: 'eur', kind: 'tickets', title: 'Tile museum', when: '11:05 AM', isToday: true, amount: -24},
  {id: 'e6', pocket: 'eur', kind: 'food', title: 'Café Lume', when: '9:20 AM', isToday: true, amount: -14.5},
  {id: 'e7', pocket: 'eur', kind: 'transit', title: 'Metro pass', when: '7:58 AM', isToday: true, amount: -8},
  {id: 'e8', pocket: 'eur', kind: 'exchange', title: 'To yen', when: 'Yesterday', isToday: false, amount: -80},
  {id: 'e9', pocket: 'thb', kind: 'transit', title: 'Ferry token', when: '12:05 PM', isToday: true, amount: -600},
  {id: 'e10', pocket: 'thb', kind: 'shopping', title: 'Street market', when: '10:10 AM', isToday: true, amount: -540},
];

function money(id: PocketId, value: number, trim = false): string {
  const {symbol, decimals} = BY_ID[id];
  const places = trim && Number.isInteger(value) ? 0 : decimals;
  return \`\${symbol}\${Math.abs(value).toLocaleString('en-US', {minimumFractionDigits: places, maximumFractionDigits: places})}\`;
}
function usd(value: number): string {
  return \`$\${value.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;
}
const cents = (value: number) => Math.round(value * 100) / 100;

function spentToday(entries: Entry[], id: PocketId): number {
  return entries
    .filter(e => e.pocket === id && e.isToday && e.kind !== 'exchange')
    .reduce((sum, e) => sum - e.amount, 0);
}

// ---------------------------------------------------------------------------
// ENGRAVING — rosettes computed once from trigonometry, plus one landmark each.
// ---------------------------------------------------------------------------

function rosette(radius: number, petals: number, depth: number, phase: number): string {
  let d = '';
  for (let i = 0; i <= 180; i += 1) {
    const t = (i / 180) * Math.PI * 2;
    const r = radius * (1 + depth * Math.cos(petals * t + phase));
    d += \`\${i ? 'L' : 'M'}\${(r * Math.cos(t)).toFixed(1)} \${(r * Math.sin(t)).toFixed(1)}\`;
  }
  return \`\${d}Z\`;
}

const PETALS: Record<PocketId, number> = {eur: 12, gbp: 8, thb: 9, jpy: 16};
const ENGRAVING = Object.fromEntries(
  POCKETS.map(p => [
    p.id,
    [0, 1, 2, 3, 4, 5, 6, 7].map(i => rosette(74 - i * 4, PETALS[p.id], 0.16 - i * 0.008, (i * Math.PI) / 4)),
  ]),
) as Record<PocketId, string[]>;
const WAVES = [0, 1, 2, 3].map(row => {
  let d = \`M0 \${182 + row * 6}\`;
  for (let x = 0; x < 380; x += 38) d += \`q9.5 \${row % 2 ? 11 : -11} 19 0t19 0\`;
  return d;
});

const LANDMARK: Record<PocketId, string> = {
  // Lisbon tram, torii gate, bridge towers, longtail boat
  eur: 'M-22-20h44v6h-4v26h4v6h-44v-6h4v-26h-4Zm9 9v11h10v-11Zm16 0v11h10v-11ZM-14 22a5 5 0 1 0 .1 0Zm28 0a5 5 0 1 0 .1 0Z',
  jpy: 'M-32-24q32 8 64 0v8q-6 2-10 2v5h-5v35h-7v-35h-20v35h-7v-35h-5v-5q-4 0-10-2Z',
  gbp: 'M-32 14h64v7h-64Zm8-34 7-9 7 9v34h-14Zm34 0 7-9 7 9v34H10ZM-10-6h20v5h-20Z',
  thb: 'M-34 6q12 12 34 12t30-14l6-18q3 24-8 34h-46q-12-4-16-14Zm20-4v-10h22v10Z',
};

const note = stylex.create({
  stack: {position: 'relative', marginInline: '12px'},
  note: {
    position: 'absolute',
    insetInline: 0,
    overflow: 'hidden',
    display: 'block',
    borderRadius: '22px',
    color: '#FFFFFF',
    outlineOffset: '-4px',
    outlineColor: '#FFFFFF',
    boxShadow: '0 -1px 0 rgba(255,255,255,0.28) inset, 0 -6px 18px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.28)',
    transitionProperty: 'top, height',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  eur: {backgroundColor: 'var(--eur)'},
  jpy: {backgroundColor: 'var(--jpy)'},
  gbp: {backgroundColor: 'var(--gbp)'},
  thb: {backgroundColor: 'var(--thb)'},
  art: {position: 'absolute', insetInlineEnd: 0, top: 0, width: '358px', height: '204px', pointerEvents: 'none'},
  top: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '60px',
    paddingInline: '18px',
    fontSize: '17px',
    fontWeight: 600,
  },
  topAmount: {
    fontVariantNumeric: 'tabular-nums',
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  hidden: {opacity: 0},
  open: {
    position: 'absolute',
    insetInline: 0,
    top: '56px',
    paddingInline: '18px',
    transitionProperty: 'opacity',
    transitionDuration: '260ms',
  },
  use: {fontSize: '14px', color: 'rgba(255,255,255,0.86)'},
  balance: {fontSize: '40px', fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  bar: {height: '8px', marginTop: '18px', borderRadius: '4px', overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.3)'},
  fill: {
    height: '100%',
    borderRadius: '4px',
    backgroundColor: '#FFFFFF',
    transitionProperty: 'width',
    transitionDuration: {default: '400ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  pace: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '8px',
    fontSize: '13px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
});

const NOTE_COLOR = {eur: note.eur, jpy: note.jpy, gbp: note.gbp, thb: note.thb};

const PEEK = 60;
const OPEN = 204;

function NoteStack({
  balances,
  entries,
  selected,
  onSelect,
}: {
  balances: Record<PocketId, number>;
  entries: Entry[];
  selected: PocketId;
  onSelect: (id: PocketId) => void;
}) {
  let top = 0;
  return (
    <div role="group" aria-label="Pockets" {...stylex.props(note.stack)} style={{height: PEEK * 3 + OPEN}}>
      {POCKETS.map((p, i) => {
        const isOpen = p.id === selected;
        const visible = isOpen ? OPEN : PEEK;
        const isLast = i === POCKETS.length - 1;
        const y = top;
        top += visible;
        const spent = spentToday(entries, p.id);
        const over = spent - p.daily;
        const days = balances[p.id] / p.daily;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={isOpen}
            aria-label={\`\${p.name}, \${money(p.id, balances[p.id])}\`}
            {...stylex.props(shell.press, note.note, NOTE_COLOR[p.id])}
            style={{top: y, height: visible + (isLast ? 0 : 28)}}
            onClick={() => onSelect(p.id)}>
            <svg viewBox="0 0 358 204" aria-hidden {...stylex.props(note.art)}>
              <g fill="none" stroke="#fff" strokeWidth="0.8" opacity="0.3">
                {WAVES.map(d => (
                  <path key={d} d={d} />
                ))}
              </g>
              <g transform="translate(286 82)">
                <g fill="none" stroke="#fff" strokeWidth="0.9" opacity={isOpen ? 0.42 : 0.2}>
                  {ENGRAVING[p.id].map(d => (
                    <path key={d} d={d} />
                  ))}
                </g>
                <path d={LANDMARK[p.id]} fill="#fff" fillRule="evenodd" opacity="0.92" />
              </g>
            </svg>
            <span {...stylex.props(note.top)}>
              <span>{p.name}</span>
              <span {...stylex.props(note.topAmount, isOpen && note.hidden)}>{money(p.id, balances[p.id])}</span>
            </span>
            <span {...stylex.props(note.open, !isOpen && note.hidden)}>
              <div {...stylex.props(note.use)}>{p.use}</div>
              <div {...stylex.props(note.balance)}>{money(p.id, balances[p.id])}</div>
              <div {...stylex.props(note.bar)}>
                <div {...stylex.props(note.fill)} style={{width: \`\${Math.min(100, (spent / p.daily) * 100)}%\`}} />
              </div>
              <div {...stylex.props(note.pace)}>
                <span>
                  {over > 0
                    ? \`\${money(p.id, over, true)} over today’s \${money(p.id, p.daily, true)}\`
                    : \`\${money(p.id, spent, true)} of \${money(p.id, p.daily, true)} today\`}
                </span>
                <span>{days.toFixed(1)} days left</span>
              </div>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// LEDGER
// ---------------------------------------------------------------------------

const ledger = stylex.create({
  section: {paddingInline: '12px', paddingTop: '20px', paddingBottom: '24px'},
  head: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingInline: '8px',
    marginBottom: '6px',
    fontSize: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '40px 1fr auto',
    alignItems: 'center',
    gap: '12px',
    minHeight: '60px',
    paddingInline: '8px',
    borderBottomWidth: {default: '1px', ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  icon: {
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '13px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  title: {fontSize: '16px', fontWeight: 500},
  when: {fontSize: '13px', color: 'var(--color-text-secondary)'},
  amount: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  plus: {color: 'var(--color-text-success)'},
  empty: {paddingBlock: '20px'},
});

function Ledger({entries, pocket}: {entries: Entry[]; pocket: Pocket}) {
  const rows = entries.filter(e => e.pocket === pocket.id);
  return (
    <section aria-label={\`\${pocket.name} activity\`} {...stylex.props(ledger.section)}>
      <div {...stylex.props(ledger.head)}>
        <Heading level={2}>{pocket.name} activity</Heading>
        <span>{money(pocket.id, spentToday(entries, pocket.id), true)} today</span>
      </div>
      {rows.length === 0 && (
        <div {...stylex.props(ledger.empty)}>
          <EmptyState title="Nothing spent yet" description={\`What you spend in \${pocket.plural} will show up here.\`} />
        </div>
      )}
      {rows.map(e => (
        <div key={e.id} {...stylex.props(ledger.row)}>
          <span {...stylex.props(ledger.icon)}>
            <Icon icon={KIND_ICON[e.kind]} size="sm" />
          </span>
          <span>
            <div {...stylex.props(ledger.title)}>{e.title}</div>
            <div {...stylex.props(ledger.when)}>{e.when}</div>
          </span>
          <span {...stylex.props(ledger.amount, e.amount > 0 && ledger.plus)}>
            {e.amount > 0 ? '+' : '−'}
            {money(e.pocket, e.amount)}
          </span>
        </div>
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------------
// SHEETS
// ---------------------------------------------------------------------------

const sheet = stylex.create({
  head: {paddingTop: '6px', marginBottom: '16px'},
  swap: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  side: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '84px',
    paddingInline: '18px',
    borderRadius: '20px',
    color: '#FFFFFF',
  },
  sideLabel: {fontSize: '14px', color: 'rgba(255,255,255,0.88)'},
  sideName: {fontSize: '17px', fontWeight: 600},
  sideAmount: {fontSize: '30px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  arrow: {
    position: 'absolute',
    insetInlineStart: 'calc(50% - 20px)',
    top: '67px',
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-low)',
  },
  block: {marginTop: '18px'},
  facts: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    marginBlock: '14px',
    fontSize: '14px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  entry: {
    textAlign: 'center',
    fontSize: '56px',
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: '-0.045em',
    fontVariantNumeric: 'tabular-nums',
  },
  entryEmpty: {color: 'var(--color-text-disabled)'},
  after: {minHeight: '20px', marginTop: '4px', marginBottom: '14px', textAlign: 'center', fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  afterOver: {color: 'var(--color-text-error)'},
  pad: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBlock: '14px'},
  key: {
    display: 'grid',
    placeItems: 'center',
    height: '52px',
    borderRadius: '16px',
    fontSize: '24px',
    fontWeight: 500,
    backgroundColor: {
      default: 'var(--color-background-muted)',
      ':active': 'var(--color-accent-muted)',
    },
  },
});

function ExchangeSheet({
  isOpen,
  onOpenChange,
  from,
  balance,
  onExchange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  from: Pocket;
  balance: number;
  onExchange: (to: PocketId, amount: number, received: number) => void;
}) {
  const others = POCKETS.filter(p => p.id !== from.id);
  const [picked, setPicked] = useState<PocketId>('jpy');
  const [fraction, setFraction] = useState(0.4);
  const to = picked === from.id ? others[0] : BY_ID[picked];
  const max = Math.min(from.sliderMax, Math.floor(balance / from.step) * from.step);
  const amount = Math.round((max * fraction) / from.step) * from.step;
  const rate = (from.usd / to.usd) * (1 - FEE);
  const places = 10 ** to.decimals;
  const received = Math.round(amount * rate * places) / places;
  const fee = amount * from.usd - received * to.usd;
  return (
    <BottomSheet label="Exchange" isOpen={isOpen} onOpenChange={onOpenChange} height="hug" style={{maxWidth: 430}}>
      <div {...stylex.props(sheet.head)}>
        <Heading level={2}>Exchange {from.plural}</Heading>
      </div>
      <div {...stylex.props(sheet.swap)}>
        <div {...stylex.props(sheet.side, NOTE_COLOR[from.id])}>
          <span>
            <div {...stylex.props(sheet.sideLabel)}>You move</div>
            <div {...stylex.props(sheet.sideName)}>{from.name}</div>
          </span>
          <span {...stylex.props(sheet.sideAmount)}>{money(from.id, amount)}</span>
        </div>
        <div {...stylex.props(sheet.side, NOTE_COLOR[to.id])}>
          <span>
            <div {...stylex.props(sheet.sideLabel)}>You get</div>
            <div {...stylex.props(sheet.sideName)}>{to.name}</div>
          </span>
          <span {...stylex.props(sheet.sideAmount)}>{money(to.id, received)}</span>
        </div>
        <span aria-hidden {...stylex.props(sheet.arrow)}>
          <Icon icon={ArrowDownIcon} size="md" />
        </span>
      </div>
      <div {...stylex.props(sheet.block)}>
        <Slider
          label="Amount to exchange"
          isLabelHidden
          min={0}
          max={Math.max(from.step, max)}
          step={from.step}
          value={amount}
          valueDisplay="none"
          formatValue={v => money(from.id, v)}
          onChange={(v: number) => setFraction(max === 0 ? 0 : v / max)}
          containerStyle={{paddingBlock: 12}}
        />
      </div>
      <SegmentedControl label="Into" layout="fill" size="lg" style={{height: 48}} value={to.id} onChange={v => setPicked(v as PocketId)}>
        {others.map(p => (
          <SegmentedControlItem key={p.id} value={p.id} label={p.name} style={{height: 44}} />
        ))}
      </SegmentedControl>
      <div {...stylex.props(sheet.facts)}>
        <span>
          {from.symbol}1 = {to.symbol}
          {rate >= 10 ? rate.toFixed(2) : rate.toFixed(4)}
        </span>
        <span>Fee {usd(Math.max(0, fee))}</span>
      </div>
      <Button
        label={\`Get \${money(to.id, received)}\`}
        variant="primary"
        width="100%"
        isDisabled={amount === 0}
        style={{height: 54, fontSize: 17}}
        onClick={() => onExchange(to.id, amount, received)}
      />
    </BottomSheet>
  );
}

function SpendSheet({
  isOpen,
  onOpenChange,
  pocket,
  balance,
  spent,
  onSpend,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  pocket: Pocket;
  balance: number;
  spent: number;
  onSpend: (amount: number, kind: Exclude<Kind, 'exchange'>) => void;
}) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Exclude<Kind, 'exchange'>>('food');
  const amount = Number(text || '0');
  const isTooMuch = amount > balance;
  const over = spent + amount - pocket.daily;
  const press = (key: string) => {
    if (key === 'back') setText(text.slice(0, -1));
    else if (key === '.') {
      if (pocket.decimals > 0 && !text.includes('.')) setText(\`\${text || '0'}.\`);
    } else if (key === '00') {
      if (text !== '' && text.length < 6) setText(\`\${text}00\`);
    } else {
      const [, frac] = text.split('.');
      if (text.replace('.', '').length < 7 && (frac == null || frac.length < 2)) setText(text === '0' ? key : text + key);
    }
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', pocket.decimals > 0 ? '.' : '00', '0', 'back'];
  const [whole, frac] = text.split('.');
  const shown = \`\${pocket.symbol}\${Number(whole || '0').toLocaleString('en-US')}\${frac == null ? '' : \`.\${frac}\`}\`;
  return (
    <BottomSheet
      label={\`Add \${pocket.name.toLowerCase()} spending\`}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      height="hug"
      style={{maxWidth: 430}}>
      <div {...stylex.props(sheet.head)}>
        <Heading level={2}>Spend {pocket.plural}</Heading>
      </div>
      <div aria-live="polite">
        <div {...stylex.props(sheet.entry, text === '' && sheet.entryEmpty)}>{shown}</div>
        <div {...stylex.props(sheet.after, (isTooMuch || (amount > 0 && over > 0)) && sheet.afterOver)}>
          {isTooMuch
            ? \`You have \${money(pocket.id, balance)}\`
            : amount === 0
              ? \`\${money(pocket.id, balance)} available\`
              : over > 0
                ? \`Puts you \${money(pocket.id, over, true)} over today’s plan\`
                : \`Leaves \${money(pocket.id, -over, true)} for today\`}
        </div>
      </div>
      <SegmentedControl label="Category" layout="fill" size="lg" style={{height: 48}} value={kind} onChange={v => setKind(v as typeof kind)}>
        {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map(k => (
          <SegmentedControlItem key={k} value={k} label={KIND_LABEL[k]} style={{height: 44}} />
        ))}
      </SegmentedControl>
      <div role="group" aria-label="Keypad" {...stylex.props(sheet.pad)}>
        {keys.map(key => (
          <button
            key={key}
            type="button"
            aria-label={key === 'back' ? 'Delete' : key === '.' ? 'Decimal point' : key}
            {...stylex.props(shell.press, sheet.key)}
            onClick={() => press(key)}>
            {key === 'back' ? <Icon icon={DeleteIcon} size="md" /> : key}
          </button>
        ))}
      </div>
      <Button
        label={amount > 0 ? \`Add \${money(pocket.id, amount)}\` : 'Add spending'}
        variant="primary"
        width="100%"
        isDisabled={amount === 0 || isTooMuch}
        style={{height: 54, fontSize: 17}}
        onClick={() => {
          onSpend(amount, kind);
          setText('');
        }}
      />
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '60px', paddingInline: '20px'},
  grow: {flexGrow: 1},
  trip: {textAlign: 'end', fontSize: '14px', fontWeight: 600, lineHeight: 1.3},
  tripSub: {fontWeight: 400, fontSize: '13px', color: 'var(--color-text-secondary)'},
  total: {paddingInline: '20px', paddingBottom: '16px'},
  label: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  figure: {fontSize: '48px', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  minor: {color: 'var(--color-text-secondary)'},
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    paddingTop: '12px',
    paddingInline: '12px',
    paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
});

function DenariMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <path d="M12 4a12 12 0 0 0 0 24Z" fill="var(--brand)" />
      <path d="M20 4a12 12 0 0 1 0 24Z" fill="var(--jpy)" />
      <path d="M12 10a6 6 0 0 1 0 12Z" fill="var(--jpy)" />
      <path d="M20 10a6 6 0 0 0 0 12Z" fill="var(--brand)" />
    </svg>
  );
}

export default function MobileCurrencyPocketsTemplate() {
  const [balances, setBalances] = useState(START_BALANCES);
  const [entries, setEntries] = useState(ENTRIES);
  const [selected, setSelected] = useState<PocketId>('jpy');
  const [sheetOpen, setSheetOpen] = useState<'spend' | 'exchange' | null>(null);
  const {toast, show, clear} = useToast();
  const pocket = BY_ID[selected];
  const total = POCKETS.reduce((sum, p) => sum + cents(balances[p.id] * p.usd), 0);
  const [dollars, change] = usd(total).split('.');

  const commit = (nextBalances: typeof balances, added: Entry[], message: string) => {
    const before = {balances, entries};
    setBalances(nextBalances);
    setEntries([...added, ...entries]);
    setSheetOpen(null);
    show(message, () => {
      setBalances(before.balances);
      setEntries(before.entries);
    });
  };

  const spend = (amount: number, kind: Exclude<Kind, 'exchange'>) =>
    commit(
      {...balances, [selected]: cents(balances[selected] - amount)},
      [{id: \`n\${entries.length}\`, pocket: selected, kind, title: KIND_LABEL[kind], when: 'Just now', isToday: true, amount: -amount}],
      \`\${money(selected, amount)} added to \${pocket.name} activity\`,
    );

  const exchange = (to: PocketId, amount: number, received: number) => {
    const target = BY_ID[to];
    commit(
      {...balances, [selected]: cents(balances[selected] - amount), [to]: cents(balances[to] + received)},
      [
        {id: \`n\${entries.length}a\`, pocket: selected, kind: 'exchange', title: \`To \${target.plural}\`, when: 'Just now', isToday: true, amount: -amount},
        {id: \`n\${entries.length}b\`, pocket: to, kind: 'exchange', title: \`From \${pocket.plural}\`, when: 'Just now', isToday: true, amount: received},
      ],
      \`\${money(selected, amount)} is now \${money(to, received)}\`,
    );
    setSelected(to);
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <DenariMark />
          <Heading level={1}>Denari</Heading>
          <span {...stylex.props(screen.grow)} />
          <div {...stylex.props(screen.trip)}>
            Kyoto and Lisbon
            <div {...stylex.props(screen.tripSub)}>Day 7 of 12</div>
          </div>
        </header>
        <div {...stylex.props(shell.scroll)}>
          <section aria-label="Total" {...stylex.props(screen.total)}>
            <div {...stylex.props(screen.label)}>All pockets, in US dollars</div>
            <div {...stylex.props(screen.figure)}>
              {dollars}
              <span {...stylex.props(screen.minor)}>.{change}</span>
            </div>
          </section>
          <NoteStack balances={balances} entries={entries} selected={selected} onSelect={setSelected} />
          <Ledger entries={entries} pocket={pocket} />
        </div>
        <ToastDock toast={toast} bottom={94} onClear={clear} />
        <footer {...stylex.props(screen.dock)}>
          <Button
            label="Exchange"
            variant="secondary"
            icon={<Icon icon={ArrowLeftRightIcon} size="md" />}
            style={{height: 54, fontSize: 17}}
            onClick={() => setSheetOpen('exchange')}
          />
          <Button
            label="Spend"
            variant="primary"
            icon={<Icon icon={PlusIcon} size="md" />}
            style={{height: 54, fontSize: 17}}
            onClick={() => setSheetOpen('spend')}
          />
        </footer>
        <ExchangeSheet
          isOpen={sheetOpen === 'exchange'}
          onOpenChange={open => setSheetOpen(open ? 'exchange' : null)}
          from={pocket}
          balance={balances[selected]}
          onExchange={exchange}
        />
        <SpendSheet
          key={selected}
          isOpen={sheetOpen === 'spend'}
          onOpenChange={open => setSheetOpen(open ? 'spend' : null)}
          pocket={pocket}
          balance={balances[selected]}
          spent={spentToday(entries, selected)}
          onSpend={spend}
        />
      </main>
    </div>
  );
}
`;export{e as default};