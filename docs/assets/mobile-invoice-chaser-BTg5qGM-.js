var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Duesday: who owes you, how late they are, and what to say next.
 *
 * Frame: header | total owed | every invoice as a coin on a line of days | the
 * picked invoice on paper, with what you have already sent | everyone | dock with
 * the next message to write.
 *
 * The line is the triage: left of "Due" is fine, right of it is late, and a bigger
 * coin is more money. Sending a message moves the invoice up one step and brings
 * up the next one to chase, so the whole pile can be worked from the thumb.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, ink blue for actions. Coins go from ink to
 * amber to red with lateness, and the words say the same thing.
 *
 * Fixture policy: nine fixed invoices on Thursday, July 2. No clock is read.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CalendarCheckIcon, CircleCheckIcon, SendIcon} from 'lucide-react';

// ============= DATA =============

type Invoice = {
  id: number;
  client: string;
  contact: string;
  /** In cents. */
  amount: number;
  /** Days past the due date. Below zero is not due yet. */
  late: number;
  due: string;
  work: string;
  /** Dates of the messages already sent, in order. */
  sent: string[];
  promised?: string;
  isPaid?: boolean;
  /** Where the coin sits on the line, top to bottom. */
  lane: number;
};

const INVOICES: Invoice[] = [
  {id: 1042, client: 'Meridian Print Co', contact: 'Rosa', amount: 425000, late: 34, due: 'May 29', work: 'Spring catalog', sent: ['June 8', 'June 22'], lane: 62},
  {id: 1047, client: 'Kessler & Voss', contact: 'Martin', amount: 187500, late: 21, due: 'June 11', work: 'Letterhead', sent: ['June 18'], lane: 34},
  {id: 1049, client: 'Ferro Studio', contact: 'Gia', amount: 167975, late: 18, due: 'June 14', work: 'Site photos', sent: ['June 20'], promised: 'Friday', lane: 92},
  {id: 1051, client: 'Bluestem Cafe', contact: 'Owen', amount: 92000, late: 12, due: 'June 20', work: 'Menu boards', sent: ['June 26'], lane: 42},
  {id: 1053, client: 'Lumen Florist', contact: 'Hana', amount: 78525, late: 8, due: 'June 24', work: 'Gift cards', sent: ['June 29'], promised: 'July 8', lane: 98},
  {id: 1054, client: 'Orchard Lane Events', contact: 'Beth', amount: 64000, late: 5, due: 'June 27', work: 'Place cards', sent: [], lane: 58},
  {id: 1056, client: 'Halcyon Dental', contact: 'Dr. Amin', amount: 320000, late: -4, due: 'July 6', work: 'Waiting room set', sent: [], lane: 84},
  {id: 1058, client: 'Northgate Yoga', contact: 'Sofia', amount: 215000, late: -9, due: 'July 11', work: 'Class schedule', sent: [], lane: 36},
  {id: 1060, client: 'Tandem Bikes', contact: 'Luis', amount: 150000, late: -16, due: 'July 18', work: 'Shop signs', sent: [], lane: 78},
];

const STEPS = ['Friendly', 'Firm', 'Final'];

function dollars(cents: number): string {
  return \`$\${(cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2})}\`;
}

function days(count: number): string {
  return \`\${count} \${count === 1 ? 'day' : 'days'}\`;
}

function status(invoice: Invoice): string {
  if (invoice.isPaid) return 'Paid today';
  if (invoice.promised) return \`Promised for \${invoice.promised}\`;
  if (invoice.late > 0) return \`\${days(invoice.late)} late\`;
  return \`Due in \${days(-invoice.late)}\`;
}

function toneOf(invoice: Invoice): string {
  if (invoice.isPaid) return 'paid';
  if (invoice.promised) return 'promised';
  if (invoice.late > 25) return 'worst';
  return invoice.late > 0 ? 'late' : 'fine';
}

const wasToday = (invoice: Invoice) => invoice.sent.includes('Today');

/** Late and not yet written to today, longest first. Then everything else. */
function chaseOrder(invoices: Invoice[]): Invoice[] {
  const weight = (invoice: Invoice) =>
    invoice.isPaid
      ? 4000
      : invoice.promised
        ? 2000 - invoice.late
        : invoice.late <= 0
          ? 3000 - invoice.late
          : wasToday(invoice)
            ? 1000 - invoice.late
            : -invoice.late;
  return [...invoices].sort((a, b) => weight(a) - weight(b));
}

function letter(invoice: Invoice, step: number): string {
  const sum = dollars(invoice.amount);
  if (step === 0) {
    return invoice.late > 0
      ? \`Hi \${invoice.contact},\\n\\nQuick note that invoice \${invoice.id} for \${invoice.work.toLowerCase()} (\${sum}) was due on \${invoice.due}. Could you check it reached the right person?\\n\\nThank you!\\nPriya\`
      : \`Hi \${invoice.contact},\\n\\nInvoice \${invoice.id} for \${invoice.work.toLowerCase()} (\${sum}) is due on \${invoice.due}. Anything you need from me before then?\\n\\nThank you!\\nPriya\`;
  }
  if (step === 1) {
    return \`Hi \${invoice.contact},\\n\\nInvoice \${invoice.id} for \${sum} is now \${days(Math.max(1, invoice.late))} late. Please send payment this week, or tell me which day it will go out.\\n\\nPriya\`;
  }
  return \`Hi \${invoice.contact},\\n\\nThis is the last reminder for invoice \${invoice.id}, \${sum}, due \${invoice.due}. If it is not paid by July 9 I will pause open work and add the 2% late fee from our agreement.\\n\\nPriya\`;
}

// ============= NOTICE =============

type Note = {id: number; text: string; undo?: () => void};

/** What just happened, with a way back. Sits above the dock and leaves on its own. */
function Notice({note, onClose}: {note: Note | null; onClose: () => void}) {
  const id = note?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div role="status" {...stylex.props(shell.noticeArea)}>
      {note && (
        <div key={note.id} {...stylex.props(shell.notice)}>
          <span {...stylex.props(shell.grow)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, shell.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= LINE OF DAYS =============

const LINE = {width: 390, height: 158, zero: 142, perDay: 6};
const TICKS = [-14, 14, 28];

function Line({invoices, picked, onPick}: {invoices: Invoice[]; picked: number; onPick: (id: number) => void}) {
  return (
    <div role="group" aria-label="Invoices by days late" {...stylex.props(s.line)}>
      <svg viewBox={\`0 0 \${LINE.width} \${LINE.height}\`} aria-hidden="true" {...stylex.props(s.lineArt)}>
        <rect x={LINE.zero} y="0" width={LINE.width - LINE.zero} height="128" fill="var(--late-wash)" />
        <path d={\`M0 128H\${LINE.width}\`} stroke="var(--color-border-emphasized)" />
        <path d={\`M\${LINE.zero} 0V128\`} stroke="var(--color-text-primary)" strokeWidth="2" />
        <text x={LINE.zero} y="147" textAnchor="middle" {...stylex.props(s.tickNow)}>
          Due
        </text>
        {TICKS.map(day => (
          <g key={day}>
            <path d={\`M\${LINE.zero + day * LINE.perDay} 128V133\`} stroke="var(--color-border-emphasized)" />
            <text x={LINE.zero + day * LINE.perDay} y="147" textAnchor="middle" {...stylex.props(s.tick)}>
              {day < 0 ? \`in \${days(-day)}\` : \`\${days(day)} late\`}
            </text>
          </g>
        ))}
      </svg>
      {invoices.map(invoice => {
        if (invoice.isPaid) return null;
        const size = Math.round(Math.sqrt(invoice.amount / 100) * 0.86);
        const tone = toneOf(invoice);
        const isPicked = invoice.id === picked;
        return (
          <button
            key={invoice.id}
            type="button"
            aria-pressed={isPicked}
            aria-label={\`\${invoice.client}, \${dollars(invoice.amount)}, \${status(invoice)}\`}
            onClick={() => onPick(invoice.id)}
            {...stylex.props(shell.tap, s.spot, isPicked && s.spotOn)}
            style={{
              insetInlineStart: \`\${((LINE.zero + invoice.late * LINE.perDay) / LINE.width) * 100}%\`,
              insetBlockStart: \`\${(invoice.lane / LINE.height) * 100}%\`,
            }}>
            <span
              {...stylex.props(s.coin, isPicked && s.coinOn)}
              style={{width: size, height: size, backgroundColor: \`var(--\${tone})\`}}>
              <span {...stylex.props(s.coinRing)} />
              {size >= 38 && <span {...stylex.props(s.coinText)}>{(invoice.amount / 100000).toFixed(1)}k</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= SLIP =============

/** The invoice as paper: torn at the bottom, stamped when it is paid. */
function Slip({
  invoice,
  onPromise,
  onPaid,
}: {
  invoice: Invoice;
  onPromise: () => void;
  onPaid: () => void;
}) {
  const next = Math.min(2, invoice.sent.length);
  return (
    <article key={invoice.id} {...stylex.props(s.slip)}>
      <div {...stylex.props(s.slipTop)}>
        <div {...stylex.props(shell.grow)}>
          <Heading level={2} xstyle={s.client}>
            {invoice.client}
          </Heading>
          <p {...stylex.props(shell.note)}>
            {invoice.work}, invoice {invoice.id}
          </p>
        </div>
        <div {...stylex.props(s.amountBox)}>
          <p {...stylex.props(s.amount)}>{dollars(invoice.amount)}</p>
          <p {...stylex.props(s.status)} style={{color: \`var(--\${toneOf(invoice)}-text)\`}}>
            {status(invoice)}
          </p>
        </div>
      </div>
      <ol {...stylex.props(s.steps, invoice.isPaid && s.stepsPaid)}>
        {STEPS.map((step, i) => {
          const date = invoice.sent[i];
          return (
            <li key={step} {...stylex.props(s.step)}>
              <span {...stylex.props(s.stepBar, date !== undefined && s.stepDone, i === next && !date && s.stepNext)} />
              <span {...stylex.props(s.stepName)}>{step}</span>
              <span {...stylex.props(shell.note)}>{date ?? (i === next ? 'Next' : 'Not sent')}</span>
            </li>
          );
        })}
      </ol>
      <div {...stylex.props(s.slipActions)}>
        <Button
          label="Promised"
          variant="secondary"
          width="100%"
          icon={<Icon icon={CalendarCheckIcon} size="sm" />}
          isDisabled={invoice.isPaid}
          xstyle={s.slipButton}
          onClick={onPromise}
        />
        <Button
          label="Paid"
          variant="secondary"
          width="100%"
          icon={<Icon icon={CircleCheckIcon} size="sm" />}
          isDisabled={invoice.isPaid}
          xstyle={s.slipButton}
          onClick={onPaid}
        />
      </div>
      {invoice.isPaid && (
        <span aria-hidden="true" {...stylex.props(s.stamp)}>
          PAID
        </span>
      )}
    </article>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#EEF0F7, #10121B)',
  '--color-background-body': 'light-dark(#DFE2EE, #07080D)',
  '--color-background-muted': 'light-dark(rgba(20,30,40,.06), rgba(255,255,255,.1))',
  '--paper': 'light-dark(#FFFFFF, #1E2130)',
  '--color-accent': 'light-dark(#2B3A8C, #B1BEFF)',
  '--color-text-accent': 'light-dark(#2B3A8C, #B1BEFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C1238)',
  '--color-accent-muted': 'light-dark(#E2E6F8, #2A3158)',
  '--late-wash': 'light-dark(rgba(217,90,30,.08), rgba(255,140,80,.08))',
  '--fine': 'light-dark(#4F5FB8, #7F8FE8)',
  '--late': 'light-dark(#C4650A, #F2A048)',
  '--worst': 'light-dark(#C42B2B, #FF7468)',
  '--promised': 'light-dark(#24805A, #55C795)',
  '--paid': 'light-dark(#24805A, #55C795)',
  '--fine-text': 'light-dark(#3E4DA3, #A5B2FF)',
  '--late-text': 'light-dark(#9A4C00, #F9B469)',
  '--worst-text': 'light-dark(#B32222, #FF8F85)',
  '--promised-text': 'light-dark(#1A6B4A, #6ED9A9)',
  '--paid-text': 'light-dark(#1A6B4A, #6ED9A9)',
  '--coin-text': 'light-dark(#FFFFFF, #10121B)',
  '--notice': 'light-dark(#1C2348, #E9ECFA)',
  '--notice-text': 'light-dark(#FFFFFF, #10121B)',
} as unknown as CSSProperties;

const stamp = stylex.keyframes({
  from: {opacity: 0, transform: 'rotate(-14deg) scale(2)'},
  '60%': {opacity: 1, transform: 'rotate(-14deg) scale(.94)'},
  to: {opacity: 1, transform: 'rotate(-14deg) scale(1)'},
});
const slide = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(14px)'},
  to: {opacity: 1, transform: 'none'},
});

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '33px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  noticeArea: {position: 'absolute', insetInline: '12px', insetBlockEnd: 'calc(100% + 10px)', zIndex: 5},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--notice-text)',
    backgroundColor: 'var(--notice)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  undo: {
    flexShrink: 0,
    minWidth: '64px',
    height: '44px',
    borderRadius: '12px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 700,
    color: 'inherit',
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
});

const s = stylex.create({
  owed: {paddingInline: '20px', paddingBlockStart: '4px', paddingBlockEnd: '14px'},
  total: {
    margin: 0,
    fontSize: '44px',
    lineHeight: '50px',
    fontWeight: 700,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
  },
  line: {position: 'relative', aspectRatio: '390 / 158'},
  lineArt: {display: 'block', width: '100%', height: '100%'},
  tick: {fontSize: '12.5px', fill: 'var(--color-text-secondary)'},
  tickNow: {fontSize: '13px', fontWeight: 700, fill: 'var(--color-text-primary)'},
  spot: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    minWidth: '44px',
    minHeight: '44px',
    borderRadius: '50%',
    transform: 'translate(-50%, -50%)',
  },
  spotOn: {zIndex: 2},
  coin: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '50%',
    color: 'var(--coin-text)',
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '200ms',
  },
  coinOn: {
    transform: 'scale(1.08)',
    boxShadow: '0 0 0 3px var(--canvas), 0 0 0 6px var(--color-text-primary)',
  },
  coinRing: {
    position: 'absolute',
    inset: '3px',
    borderRadius: '50%',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: 'var(--coin-text)',
    opacity: 0.4,
  },
  coinText: {fontSize: '14px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  slip: {
    position: 'relative',
    marginInline: '16px',
    marginBlockStart: '8px',
    paddingInline: '18px',
    paddingBlockStart: '18px',
    paddingBlockEnd: '28px',
    borderStartStartRadius: '14px',
    borderStartEndRadius: '14px',
    backgroundColor: 'var(--paper)',
    maskImage:
      'linear-gradient(#000 0 0), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0)',
    maskSize: '100% calc(100% - 9px), 18px 9px',
    maskPosition: 'top, bottom left',
    maskRepeat: 'no-repeat, repeat-x',
    animationName: {default: slide, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '240ms',
    animationTimingFunction: 'cubic-bezier(.2,.8,.3,1)',
  },
  slipTop: {display: 'flex', alignItems: 'flex-start', gap: '12px'},
  client: {margin: 0, fontSize: '20px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em', textWrap: 'balance'},
  amountBox: {textAlign: 'end', flexShrink: 0},
  amount: {margin: 0, fontSize: '20px', lineHeight: '25px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  status: {margin: 0, fontSize: '14px', lineHeight: '19px', fontWeight: 600},
  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '6px',
    marginBlockStart: '18px',
    marginBlockEnd: '16px',
    marginInline: 0,
    padding: 0,
    listStyleType: 'none',
  },
  stepsPaid: {opacity: 0.25},
  step: {display: 'flex', flexDirection: 'column'},
  stepBar: {height: '6px', marginBlockEnd: '8px', borderRadius: '3px', backgroundColor: 'var(--color-overlay-pressed)'},
  stepDone: {backgroundColor: 'var(--color-accent)'},
  stepNext: {
    backgroundImage:
      'repeating-linear-gradient(90deg, var(--color-accent) 0 6px, transparent 6px 11px)',
    backgroundColor: 'transparent',
  },
  stepName: {fontSize: '15px', lineHeight: '20px', fontWeight: 600},
  slipActions: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  slipButton: {height: '46px', fontSize: '15px'},
  stamp: {
    position: 'absolute',
    insetInlineStart: 'calc(50% - 62px)',
    insetBlockStart: '76px',
    paddingInline: '14px',
    paddingBlock: '4px',
    borderWidth: '4px',
    borderStyle: 'solid',
    borderColor: 'var(--paid-text)',
    borderRadius: '10px',
    fontSize: '34px',
    lineHeight: '40px',
    fontWeight: 800,
    letterSpacing: '0.08em',
    color: 'var(--paid-text)',
    transform: 'rotate(-14deg)',
    animationName: {default: stamp, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '380ms',
  },
  everyone: {paddingInline: '20px', paddingBlockStart: '22px', paddingBlockEnd: '6px'},
  list: {margin: 0, paddingInline: '8px', paddingBlockEnd: '24px', listStyleType: 'none'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '60px',
    paddingInline: '12px',
    borderRadius: '14px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  dot: {flexShrink: 0, width: '12px', height: '12px', borderRadius: '50%'},
  sum: {fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  segment: {height: '40px', fontSize: '15px'},
  dates: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  date: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    height: '66px',
    paddingInline: '16px',
    borderRadius: '16px',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
});

// ============= PAGE =============

const DATES = [
  {name: 'Tomorrow', value: 'Friday', sub: 'July 3'},
  {name: 'Monday', value: 'July 6', sub: 'July 6'},
  {name: 'In a week', value: 'July 9', sub: 'July 9'},
  {name: 'In two weeks', value: 'July 16', sub: 'July 16'},
];

export default function MobileInvoiceChaser() {
  const [invoices, setInvoices] = useState(INVOICES);
  const [pickedId, setPickedId] = useState(INVOICES[0].id);
  const [sheet, setSheet] = useState<'write' | 'promise' | null>(null);
  const [step, setStep] = useState(0);
  const [text, setText] = useState('');
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const scroller = useRef<HTMLElement>(null);
  const hush = useCallback(() => setNote(null), []);

  const picked = invoices.find(each => each.id === pickedId)!;
  const open = invoices.filter(each => !each.isPaid);
  const owed = open.reduce((sum, each) => sum + each.amount, 0);
  const late = open.filter(each => each.late > 0).reduce((sum, each) => sum + each.amount, 0);
  const order = chaseOrder(invoices);
  const next = Math.min(2, picked.sent.length);

  /** Apply a change to the picked invoice, then offer the way back. */
  const apply = (change: Partial<Invoice>, said: string, moveOn: boolean) => {
    const before = {invoices, pickedId};
    const after = invoices.map(each => (each.id === pickedId ? {...each, ...change} : each));
    setInvoices(after);
    if (moveOn) setPickedId(chaseOrder(after)[0].id);
    setSheet(null);
    setNote({
      id: ++noteId.current,
      text: said,
      undo: () => {
        setInvoices(before.invoices);
        setPickedId(before.pickedId);
      },
    });
  };

  const write = () => {
    hush();
    setStep(next);
    setText(letter(picked, next));
    setSheet('write');
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
            <path d="M2 2H24V27L20.3 24L16.7 27L13 24L9.3 27L5.7 24L2 27Z" fill="var(--color-accent)" />
            <path d="M8 10H18M8 15.5H14" stroke="var(--color-on-accent)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Duesday
          </Heading>
        </header>

        <main ref={scroller} {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.owed)}>
            <p {...stylex.props(s.total)}>{dollars(owed)}</p>
            <p {...stylex.props(shell.body, shell.num)}>owed to you, {dollars(late)} of it late</p>
          </div>
          <Line invoices={invoices} picked={pickedId} onPick={setPickedId} />
          <Slip
            key={picked.id}
            invoice={picked}
            onPromise={() => {
              hush();
              setSheet('promise');
            }}
            onPaid={() => apply({isPaid: true}, \`\${dollars(picked.amount)} in. Nice.\`, false)}
          />
          <Heading level={2} xstyle={[shell.section, s.everyone]}>
            In the order to chase
          </Heading>
          <ul {...stylex.props(s.list)}>
            {order.map(invoice => (
              <li key={invoice.id}>
                <button
                  type="button"
                  aria-pressed={invoice.id === pickedId}
                  onClick={() => {
                    setPickedId(invoice.id);
                    scroller.current?.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  {...stylex.props(shell.tap, s.row, invoice.id === pickedId && s.rowOn)}>
                  <span {...stylex.props(s.dot)} style={{backgroundColor: \`var(--\${toneOf(invoice)})\`}} />
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong)}>{invoice.client}</span>
                    <br />
                    <span {...stylex.props(shell.note)}>
                      {status(invoice)}
                      {wasToday(invoice) ? ', wrote today' : ''}
                    </span>
                  </span>
                  <span {...stylex.props(s.sum)}>{dollars(invoice.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Notice note={note} onClose={hush} />
          {picked.isPaid || wasToday(picked) ? (
            <Button
              label={order[0].isPaid ? 'Everyone has paid' : \`Next, \${order[0].client}\`}
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              isDisabled={order[0].isPaid || order[0].id === pickedId}
              onClick={() => setPickedId(order[0].id)}
            />
          ) : (
            <Button
              label={picked.late <= 0 ? 'Write a heads-up' : \`Write the \${STEPS[next].toLowerCase()} reminder\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={write}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={sheet === 'write'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label={\`Write to \${picked.client}\`}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              To {picked.contact} at {picked.client}
            </Heading>
          </div>
          <SegmentedControl
            label="Tone"
            layout="fill"
            value={String(step)}
            onChange={value => {
              setStep(Number(value));
              setText(letter(picked, Number(value)));
            }}>
            {STEPS.map((name, i) => (
              <SegmentedControlItem key={name} value={String(i)} label={name} xstyle={s.segment} />
            ))}
          </SegmentedControl>
          <TextArea label="Message" isLabelHidden rows={9} value={text} onChange={setText} controlStyle={{fontSize: 16, lineHeight: '23px'}} />
          <Button
            label="Send it"
            variant="primary"
            width="100%"
            icon={<Icon icon={SendIcon} size="sm" />}
            xstyle={shell.cta}
            onClick={() => {
              const sent = [...picked.sent];
              while (sent.length < step) sent.push('Skipped');
              sent[step] = 'Today';
              apply({sent: sent.slice(0, 3)}, \`Sent to \${picked.contact}.\`, true);
            }}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'promise'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="When did they say they will pay?"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            When will {picked.contact} pay?
          </Heading>
          <div {...stylex.props(s.dates)}>
            {DATES.map(date => (
              <button
                key={date.name}
                type="button"
                onClick={() =>
                  apply({promised: date.value}, \`Promised for \${date.value}. It comes back if they miss it.\`, true)
                }
                {...stylex.props(shell.tap, s.date)}>
                <span {...stylex.props(shell.strong)}>{date.name}</span>
                <span {...stylex.props(shell.note)}>{date.sub}</span>
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};