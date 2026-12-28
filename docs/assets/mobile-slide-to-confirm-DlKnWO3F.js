var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Alder Lane Goods: a checkout you pay by sliding the card into the reader.
 *
 * Frame: header, order lines with steppers, delivery, card, totals, and a
 *   thumb dock holding the track. Paying swaps the page for a parcel and a hold.
 * Responsive contract: the track measures itself, so its travel is right at any
 *   width. From 480px up the column stays 430px wide and centered.
 * Container policy: product tiles and payment cards are colored objects;
 *   everything else is flat rows on Astryx surface tokens.
 * Fixture policy: prices in cents. Subtotal, tax, total, the reader's screen and
 *   both confirmations read the same three quantities.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, ChevronRightIcon, MinusIcon, PlusIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--color-accent': 'light-dark(#1F45CF, #A5B8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1A52)',
  '--groove': 'light-dark(#DDE3EA, #101113)',
  '--slot': 'light-dark(#C3CCD6, #000000)',
  '--reader': 'light-dark(#1B2026, #34383F)',
  '--screen': 'light-dark(#C9F1DA, #C9F1DA)',
  '--tile-bowl': 'light-dark(#DCE6F5, #26344D)',
  '--tile-towel': 'light-dark(#F7DDD6, #4A2C27)',
  '--tile-candle': 'light-dark(#F8E7B8, #453816)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type ProductId = 'bowl' | 'towel' | 'candle';
const PRODUCTS: {id: ProductId; name: string; detail: string; cents: number; stock: number}[] = [
  {id: 'bowl', name: 'Serving bowl', detail: 'Speckled blue', cents: 3400, stock: 4},
  {id: 'towel', name: 'Linen tea towels', detail: 'Set of three', cents: 2850, stock: 6},
  {id: 'candle', name: 'Beeswax candle', detail: 'Hand dipped', cents: 750, stock: 8},
];

type SpeedId = 'standard' | 'express';
const SPEEDS: Record<SpeedId, {label: string; arrives: string; cents: number}> = {
  standard: {label: 'Tuesday', arrives: 'Tuesday, July 8', cents: 495},
  express: {label: 'Tomorrow', arrives: 'tomorrow, July 5', cents: 1400},
};

interface PayCard {
  id: string;
  name: string;
  last4: string;
  color: string;
  edge: string;
}
const CARDS: PayCard[] = [
  {id: 'everyday', name: 'Everyday debit', last4: '4821', color: '#2A52E0', edge: '#6E8CFF'},
  {id: 'harbor', name: 'Harbor credit', last4: '0937', color: '#0E6B5C', edge: '#39A995'},
  {id: 'studio', name: 'Studio business', last4: '6610', color: '#8C2B55', edge: '#CC6794'},
];

const money = (cents: number) => \`$\${(cents / 100).toFixed(2)}\`;

// ---------------------------------------------------------------------------
// ARTWORK
// ---------------------------------------------------------------------------

const ART: Record<ProductId, ReactNode> = {
  bowl: (
    <g>
      <ellipse cx="36" cy="56" rx="20" ry="3" fill="#000" opacity="0.14" />
      <path d="M10 28h52c0 17-11 27-26 27S10 45 10 28Z" fill="#4C74B8" />
      <ellipse cx="36" cy="28" rx="26" ry="7" fill="#EDF2FA" />
      <ellipse cx="36" cy="29.5" rx="21" ry="4.6" fill="#B9CBE6" />
      <path d="M22 40h.1M30 46h.1M41 42h.1M50 38h.1M36 38h.1M45 49h.1M26 50h.1" stroke="#EDF2FA" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  towel: (
    <g>
      <path d="M12 46h48v9a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" fill="#C24B34" />
      <path d="M12 31h48v12H12Z" fill="#FFF6F0" />
      <path d="M12 35h48M12 39h48" stroke="#C24B34" strokeWidth="1.6" />
      <path d="M15 14h42a3 3 0 0 1 3 3v11H12V17a3 3 0 0 1 3-3Z" fill="#E98C72" />
      <path d="M44 14h6v14h-6z" fill="#FFF6F0" />
    </g>
  ),
  candle: (
    <g>
      <ellipse cx="36" cy="60" rx="21" ry="3.6" fill="#8A6413" />
      <path d="M18 57h36l-3 4H21Z" fill="#B98718" />
      <path d="M28 28h16v30H28Z" fill="#E8AE2C" />
      <path d="M28 28h16v6q-4 5-7 0t-9 2Z" fill="#F9CE64" />
      <path d="M36 28v-5" stroke="#4A3508" strokeWidth="2" />
      <path d="M36 7c6 6 5 15 0 16-5-1-6-10 0-16Z" fill="#F0641E" />
      <path d="M36 14c3 3 2 8 0 8.500-2-.5-3-5.500 0-8.500Z" fill="#FFE27A" />
    </g>
  ),
};
const TILE: Record<ProductId, string> = {bowl: 'var(--tile-bowl)', towel: 'var(--tile-towel)', candle: 'var(--tile-candle)'};

function AlderMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...stylex.props(styles.block)}>
      <path d="M16 2c9 5 12 11 11 17-1 5-5 8-11 8S6 24 5 19C4 13 7 7 16 2Z" fill="var(--color-accent)" />
      <path d="M16 9v21M16 16l6-4M16 22l7-5M16 16l-6-4M16 22l-7-5" stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function CardFace({card}: {card: PayCard}) {
  return (
    <svg viewBox="0 0 92 60" aria-hidden {...stylex.props(styles.cardFace)}>
      <rect width="92" height="60" rx="9" fill={card.color} />
      <path d="M0 42C24 30 50 58 92 34v17a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9Z" fill={card.edge} opacity="0.5" />
      <rect x="0.750" y="0.750" width="90.500" height="58.500" rx="8.250" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.500" />
      <rect x="68" y="21" width="14" height="18" rx="3" fill="#F3D27A" />
      <path d="M68 27h14M68 33h14M75 21v18" stroke="#A97F1E" strokeWidth="1" />
      <text x="10" y="49" fill="#fff" fontSize="13" fontWeight="600" fontFamily="var(--font-family-body)">
        {card.last4}
      </text>
    </svg>
  );
}

function Parcel() {
  return (
    <svg viewBox="0 0 220 150" width="220" height="150" aria-hidden {...stylex.props(styles.block)}>
      <ellipse cx="110" cy="140" rx="84" ry="7" fill="#000" opacity="0.12" />
      <path d="M34 48 110 66v74L34 116Z" fill="#B98450" />
      <path d="M186 48 110 66v74l76-24Z" fill="#D9A66E" />
      <path d="M34 48 110 30l76 18-76 18Z" fill="#EBC08E" />
      <path d="M62 41.400 138 59.400v18l10-3v-17.400L72 39Z" fill="var(--color-accent)" opacity="0.92" />
      <path d="M150 84l24-6.500v22L150 107Z" fill="#FFFFFF" />
      <path d="M154 89l16-4.300M154 95l16-4.300M154 101l9-2.500" stroke="#7A8794" strokeWidth="2" />
      <path d="M52 78l14 4v16l-14-4Z" fill="none" stroke="#7A5028" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M59 92v-9M55.500 85l3.500-3 3.500 5" fill="none" stroke="#7A5028" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------

const blink = stylex.keyframes({'0%, 100%': {opacity: 1}, '50%': {opacity: 0.25}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  section: {paddingInline: '20px'},
  line: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '92px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  tile: {display: 'block', flexShrink: 0, width: '72px', height: '72px', borderRadius: '18px'},
  lineEnd: {display: 'grid', justifyItems: 'end', gap: '2px'},
  price: {fontSize: '17px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  stepper: {display: 'flex', alignItems: 'center', marginInlineEnd: '-10px'},
  step: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '22px', opacity: {default: 1, ':disabled': 0.3}},
  qty: {minWidth: '18px', textAlign: 'center', fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  choice: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '72px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  cardRow: {width: '100%'},
  miniCard: {width: '58px', flexShrink: 0},
  cardEnd: {display: 'flex', alignItems: 'center', gap: '12px'},
  cardFace: {display: 'block', width: '100%', height: 'auto'},
  totals: {display: 'grid', gridTemplateColumns: '1fr auto', rowGap: '6px', paddingBlock: '16px', fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  end: {textAlign: 'end'},
  grand: {fontSize: '17px', fontWeight: 650, color: 'var(--color-text-primary)'},
  dock: {flexShrink: 0, paddingInline: '12px', paddingTop: '12px', paddingBottom: 'max(8px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  track: {position: 'relative', height: '84px', borderRadius: '26px', overflow: 'hidden', backgroundColor: 'var(--groove)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.12)'},
  slot: {position: 'absolute', insetInlineStart: '20px', insetInlineEnd: '100px', top: '39px', height: '6px', borderRadius: '3px', backgroundColor: 'var(--slot)'},
  prompt: {position: 'absolute', insetInlineStart: '112px', insetInlineEnd: '120px', top: 0, height: '84px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '17px', fontWeight: 650, whiteSpace: 'nowrap', pointerEvents: 'none'},
  promptChip: {paddingInline: '8px', backgroundColor: 'var(--groove)', borderRadius: '8px'},
  thumb: {position: 'absolute', insetInlineStart: '10px', top: '12px', width: '92px', height: '60px', borderRadius: '9px', touchAction: 'none', cursor: 'grab', userSelect: 'none', boxShadow: '0 5px 12px rgba(0,0,0,0.28)', transitionProperty: 'box-shadow, scale', transitionDuration: '160ms'},
  thumbHeld: {cursor: 'grabbing', scale: '1.04', boxShadow: '0 12px 22px rgba(0,0,0,0.34)'},
  thumbSpring: {transitionProperty: 'transform, box-shadow, scale', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.5, 1)'},
  thumbIn: {transitionProperty: 'transform', transitionDuration: {default: '340ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'ease-in'},
  reader: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, width: '116px', display: 'grid', placeItems: 'center', backgroundColor: 'var(--reader)', boxShadow: '-6px 0 12px rgba(0,0,0,0.22)', pointerEvents: 'none'},
  mouth: {position: 'absolute', insetInlineStart: 0, top: '8px', width: '7px', height: '68px', borderStartEndRadius: '4px', borderEndEndRadius: '4px', backgroundColor: '#000000'},
  screen: {display: 'grid', placeItems: 'center', width: '88px', height: '38px', marginInlineStart: '8px', marginTop: '-10px', borderRadius: '8px', backgroundColor: 'var(--screen)', color: '#0C2F1C', fontSize: '16px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  lamps: {position: 'absolute', bottom: '13px', insetInlineStart: '24px', display: 'flex', gap: '6px'},
  lamp: {width: '16px', height: '5px', borderRadius: '3px', backgroundColor: 'rgba(255,255,255,0.2)'},
  lampOn: {backgroundColor: '#58E08F'},
  lampBusy: {backgroundColor: '#FFC247', animationName: blink, animationDuration: '420ms', animationIterationCount: 'infinite'},
  link: {display: 'block', width: '100%', height: '44px', marginTop: '4px', textAlign: 'center', fontSize: '15px', fontWeight: 600, color: 'var(--color-text-accent)', borderRadius: '14px'},
  done: {display: 'grid', justifyItems: 'center', gap: '6px', paddingInline: '24px', paddingTop: '36px', paddingBottom: '26px', textAlign: 'center'},
  doneTitle: {margin: 0, marginTop: '12px', fontSize: '30px', lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.03em'},
  faded: {filter: 'grayscale(1)', opacity: 0.5},
  receipt: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '52px', fontSize: '16px', fontVariantNumeric: 'tabular-nums', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  hold: {position: 'relative', display: 'grid', placeItems: 'center', width: '100%', height: '60px', overflow: 'hidden', borderRadius: '22px', fontSize: '17px', fontWeight: 650, textAlign: 'center', userSelect: 'none', touchAction: 'none', color: 'var(--color-text-error)', backgroundColor: 'var(--color-error-muted)'},
  holdFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--color-error)', opacity: 0.34, transform: 'scaleX(0)', transformOrigin: 'left', transitionProperty: 'transform', transitionDuration: '180ms', transitionTimingFunction: 'ease-out'},
  holdFillOn: {transform: 'scaleX(1)', transitionDuration: '900ms', transitionTimingFunction: 'linear'},
  holdText: {position: 'relative'},
  hint: {margin: 0, height: '44px', display: 'grid', placeItems: 'center', fontSize: '15px', color: 'var(--color-text-secondary)'},
  confirm: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  pick: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '76px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
});

// ---------------------------------------------------------------------------
// THE TRACK
// ---------------------------------------------------------------------------

type Phase = 'cart' | 'reading' | 'paid' | 'cancelled';

function PayTrack({card, total, phase, onPay, onAsk}: {card: PayCard; total: number; phase: Phase; onPay: () => void; onAsk: () => void}) {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef(0);
  const moved = useRef(false);
  const [x, setX] = useState(0);
  const [travel, setTravel] = useState(150);
  const [isHeld, setHeld] = useState(false);
  const isReading = phase === 'reading';

  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'cart') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // The card's leading edge meets the reader's mouth after this many pixels.
    setTravel((track.current?.clientWidth ?? 366) - 116 - 92 - 10);
    grab.current = event.clientX;
    moved.current = false;
    setHeld(true);
  };
  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!isHeld) return;
    const dx = Math.max(0, event.clientX - grab.current);
    if (dx > 4) moved.current = true;
    // Past the mouth the reader's rollers push back a little.
    setX(dx <= travel ? dx : travel + Math.min(34, (dx - travel) * 0.5));
  };
  const onUp = () => {
    if (!isHeld) return;
    setHeld(false);
    if (x >= travel * 0.92) onPay();
    else setX(0);
  };

  return (
    <div ref={track} {...stylex.props(styles.track)}>
      <span {...stylex.props(styles.slot)} />
      <span {...stylex.props(styles.prompt)} style={{opacity: isReading ? 0 : Math.max(0, 1 - (x / travel) * 1.8)}}>
        <span {...stylex.props(styles.promptChip)}>Slide to pay</span>
      </span>
      <button
        type="button"
        aria-label={\`Pay \${money(total)} with \${card.name} ending \${card.last4}\`}
        {...stylex.props(styles.press, styles.thumb, isHeld && styles.thumbHeld, !isHeld && styles.thumbSpring, isReading && styles.thumbIn)}
        style={{transform: \`translateX(\${isReading ? travel + 112 : x}px)\`}}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          setHeld(false);
          setX(0);
        }}
        onClick={() => {
          if (!moved.current && phase === 'cart') onAsk();
        }}>
        <CardFace card={card} />
      </button>
      <span {...stylex.props(styles.reader)}>
        <span {...stylex.props(styles.mouth)} />
        <span {...stylex.props(styles.screen)}>{isReading ? 'Reading' : money(total)}</span>
        <span {...stylex.props(styles.lamps)}>
          {[0, 1, 2, 3].map(i => (
            <span key={i} {...stylex.props(styles.lamp, isReading ? styles.lampBusy : (x / travel) * 4 > i + 0.2 && styles.lampOn)} />
          ))}
        </span>
      </span>
    </div>
  );
}

function HoldToCancel({onCancel, onAsk}: {onCancel: () => void; onAsk: () => void}) {
  const [isHeld, setHeld] = useState(false);
  const [wasShort, setShort] = useState(false);
  const cancel = useRef(onCancel);
  useEffect(() => {
    cancel.current = onCancel;
  });
  useEffect(() => {
    if (!isHeld) return undefined;
    const timer = window.setTimeout(() => cancel.current(), 900);
    return () => window.clearTimeout(timer);
  }, [isHeld]);
  const release = () => {
    if (isHeld) setShort(true);
    setHeld(false);
  };
  return (
    <>
      <button
        type="button"
        {...stylex.props(styles.press, styles.hold)}
        onPointerDown={() => setHeld(true)}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={event => event.preventDefault()}
        onClick={event => {
          if (event.detail === 0) onAsk();
        }}>
        <span {...stylex.props(styles.holdFill, isHeld && styles.holdFillOn)} />
        <span {...stylex.props(styles.holdText)}>Hold to cancel order</span>
      </button>
      <p {...stylex.props(styles.hint)} aria-live="polite">
        {isHeld ? 'Keep holding' : wasShort ? 'Hold a little longer to cancel' : 'You can cancel until 6 PM today'}
      </p>
    </>
  );
}

/** A thumb-sized confirmation, in the same place as the button that asked. */
function Confirm({isOpen, title, note, action, stay, isDestructive, onAction, onClose}: {isOpen: boolean; title: string; note: string; action: string; stay: string; isDestructive?: boolean; onAction: () => void; onClose: () => void}) {
  return (
    <BottomSheet label={title} isOpen={isOpen} onOpenChange={onClose} height="hug" style={{maxWidth: 430}}>
      <div {...stylex.props(styles.sheet)}>
        <div>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>{title}</Heading>
          </div>
          <p {...stylex.props(styles.sub)}>{note}</p>
        </div>
        <div {...stylex.props(styles.confirm)}>
          <Button label={stay} variant="secondary" style={{height: 54, fontSize: 17}} onClick={onClose} />
          <Button label={action} variant={isDestructive === true ? 'destructive' : 'primary'} style={{height: 54, fontSize: 17}} onClick={onAction} />
        </div>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileSlideToConfirmTemplate() {
  const [quantity, setQuantity] = useState<Record<ProductId, number>>({bowl: 1, towel: 1, candle: 2});
  const [speed, setSpeed] = useState<SpeedId>('standard');
  const [cardId, setCardId] = useState('everyday');
  const [phase, setPhase] = useState<Phase>('cart');
  const [isPicking, setPicking] = useState(false);
  const [ask, setAsk] = useState<'pay' | 'cancel' | null>(null);

  useEffect(() => {
    if (phase !== 'reading') return undefined;
    const timer = window.setTimeout(() => setPhase('paid'), 1300);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const card = CARDS.find(c => c.id === cardId) ?? CARDS[0];
  const lines = PRODUCTS.filter(p => quantity[p.id] > 0);
  const subtotal = lines.reduce((sum, p) => sum + p.cents * quantity[p.id], 0);
  const tax = Math.round(subtotal * 0.051);
  const total = subtotal + SPEEDS[speed].cents + tax;
  const count = lines.reduce((sum, p) => sum + quantity[p.id], 0);
  const isDone = phase === 'paid' || phase === 'cancelled';
  const change = (id: ProductId, by: number) => setQuantity({...quantity, [id]: quantity[id] + by});

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <span {...stylex.props(styles.brand)}>
            <AlderMark />
            <Heading level={1}>{isDone ? 'Your order' : 'Checkout'}</Heading>
          </span>
        </header>

        {isDone ? (
          <div {...stylex.props(styles.scroll)}>
            <section {...stylex.props(styles.done)} aria-live="polite">
              <div {...stylex.props(phase === 'cancelled' && styles.faded)}>
                <Parcel />
              </div>
              <h2 {...stylex.props(styles.doneTitle)}>{phase === 'paid' ? 'Paid, and packing now' : 'Order cancelled'}</h2>
              <p {...stylex.props(styles.sub)}>
                {phase === 'paid' ? \`\${count} \${count === 1 ? 'item' : 'items'} arriving \${SPEEDS[speed].arrives}\` : \`\${money(total)} is on its way back to card \${card.last4}\`}
              </p>
            </section>
            <section aria-label="Receipt" {...stylex.props(styles.section)}>
              {lines.map(p => (
                <div key={p.id} {...stylex.props(styles.receipt)}>
                  <span>
                    {p.name}
                    {quantity[p.id] > 1 ? \` × \${quantity[p.id]}\` : ''}
                  </span>
                  <span>{money(p.cents * quantity[p.id])}</span>
                </div>
              ))}
              <div {...stylex.props(styles.receipt)}>
                <span>Delivery and tax</span>
                <span>{money(SPEEDS[speed].cents + tax)}</span>
              </div>
              <div {...stylex.props(styles.receipt, styles.grand)}>
                <span>{phase === 'paid' ? \`Paid with card \${card.last4}\` : 'Refund'}</span>
                <span>{money(total)}</span>
              </div>
            </section>
          </div>
        ) : (
          <div {...stylex.props(styles.scroll)} inert={phase === 'reading'}>
            <section aria-label="Items" {...stylex.props(styles.section)}>
              {PRODUCTS.map(p => (
                <div key={p.id} {...stylex.props(styles.line)}>
                  <svg viewBox="0 0 72 72" aria-hidden {...stylex.props(styles.tile)} style={{backgroundColor: TILE[p.id], opacity: quantity[p.id] === 0 ? 0.45 : 1}}>
                    {ART[p.id]}
                  </svg>
                  <div {...stylex.props(styles.grow)}>
                    <p {...stylex.props(styles.title)}>{p.name}</p>
                    <p {...stylex.props(styles.sub)}>{quantity[p.id] === p.stock ? \`Only \${p.stock} left\` : p.detail}</p>
                  </div>
                  <div {...stylex.props(styles.lineEnd)}>
                    <span {...stylex.props(styles.price)}>{money(p.cents * quantity[p.id])}</span>
                    <span {...stylex.props(styles.stepper)}>
                      <button
                        type="button"
                        aria-label={\`One fewer \${p.name}\`}
                        disabled={quantity[p.id] === 0 || count === 1}
                        {...stylex.props(styles.press, styles.step)}
                        onClick={() => change(p.id, -1)}>
                        <Icon icon={MinusIcon} size="sm" />
                      </button>
                      <span {...stylex.props(styles.qty)}>{quantity[p.id]}</span>
                      <button
                        type="button"
                        aria-label={\`One more \${p.name}\`}
                        disabled={quantity[p.id] === p.stock}
                        {...stylex.props(styles.press, styles.step)}
                        onClick={() => change(p.id, 1)}>
                        <Icon icon={PlusIcon} size="sm" />
                      </button>
                    </span>
                  </div>
                </div>
              ))}
              <div {...stylex.props(styles.choice)}>
                <p {...stylex.props(styles.title)}>Delivery</p>
                <SegmentedControl label="Delivery" size="lg" style={{height: 48}} value={speed} onChange={v => setSpeed(v as SpeedId)}>
                  {(Object.keys(SPEEDS) as SpeedId[]).map(id => (
                    <SegmentedControlItem key={id} value={id} label={SPEEDS[id].label} style={{height: 44, paddingInline: 14}} />
                  ))}
                </SegmentedControl>
              </div>
              <button type="button" {...stylex.props(styles.press, styles.choice, styles.cardRow)} onClick={() => setPicking(true)}>
                <span {...stylex.props(styles.title)}>{card.name}</span>
                <span {...stylex.props(styles.cardEnd)}>
                  <span {...stylex.props(styles.miniCard)}>
                    <CardFace card={card} />
                  </span>
                  <Icon icon={ChevronRightIcon} size="sm" />
                </span>
              </button>
              <div {...stylex.props(styles.totals)}>
                <span>Items</span>
                <span {...stylex.props(styles.end)}>{money(subtotal)}</span>
                <span>Delivery</span>
                <span {...stylex.props(styles.end)}>{money(SPEEDS[speed].cents)}</span>
                <span>Tax</span>
                <span {...stylex.props(styles.end)}>{money(tax)}</span>
                <span {...stylex.props(styles.grand)}>Total</span>
                <span {...stylex.props(styles.grand)}>{money(total)}</span>
              </div>
            </section>
          </div>
        )}

        <footer {...stylex.props(styles.dock)}>
          {phase === 'paid' ? (
            <HoldToCancel onCancel={() => setPhase('cancelled')} onAsk={() => setAsk('cancel')} />
          ) : phase === 'cancelled' ? (
            <Button label="Start the order again" variant="primary" width="100%" style={{height: 56, fontSize: 17, marginBottom: 8}} onClick={() => setPhase('cart')} />
          ) : (
            <>
              <PayTrack card={card} total={total} phase={phase} onPay={() => setPhase('reading')} onAsk={() => setAsk('pay')} />
              <button type="button" disabled={phase === 'reading'} {...stylex.props(styles.press, styles.link)} onClick={() => setAsk('pay')}>
                {phase === 'reading' ? 'Reading your card' : 'Pay without sliding'}
              </button>
            </>
          )}
        </footer>

        <BottomSheet label="Pay with" isOpen={isPicking} onOpenChange={setPicking} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>Pay with</Heading>
          </div>
          {CARDS.map(c => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === cardId}
              {...stylex.props(styles.press, styles.pick)}
              onClick={() => {
                setCardId(c.id);
                setPicking(false);
              }}>
              <span {...stylex.props(styles.miniCard)}>
                <CardFace card={c} />
              </span>
              <span {...stylex.props(styles.grow)}>
                <p {...stylex.props(styles.title)}>{c.name}</p>
                <p {...stylex.props(styles.sub)}>Ending {c.last4}</p>
              </span>
              {c.id === cardId ? <Icon icon={CheckIcon} size="md" /> : null}
            </button>
          ))}
        </BottomSheet>

        <Confirm
          isOpen={ask === 'pay'}
          onClose={() => setAsk(null)}
          title={\`Pay \${money(total)}?\`}
          note={\`Alder Lane Goods will charge \${card.name} ending \${card.last4}.\`}
          stay="Not yet"
          action="Pay now"
          onAction={() => {
            setAsk(null);
            setPhase('reading');
          }}
        />
        <Confirm
          isOpen={ask === 'cancel'}
          onClose={() => setAsk(null)}
          title="Cancel this order?"
          note={\`\${money(total)} goes back to card \${card.last4}.\`}
          stay="Keep order"
          action="Cancel order"
          isDestructive
          onAction={() => {
            setAsk(null);
            setPhase('cancelled');
          }}
        />
      </main>
    </div>
  );
}
`;export{e as default};