var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Biometric Checkout: a bag at a small mountain shop, paid for by looking at the
 * phone.
 *
 * Frame: dawn over the ridge | the bag with quantities | delivery | totals | dock
 * with the pay button. The wallet sheet holds two cards, the order and the scan.
 * After paying, the page becomes the receipt.
 *
 * Paying is one state at a time: ready, looking, done, or the passcode. The work
 * card always asks for the passcode. Leaving the sheet stops a scan that is under
 * way, and nothing is charged until the check is drawn.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for the shop. The two cards, the ridge and the product
 * tiles are drawn and have a light and a dark cut.
 *
 * Fixture policy: fixed on Friday, July 3. The passcode is 2580.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {DeleteIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

type ProductId = 'lamp' | 'socks' | 'mug';

const LampArt = (
  <>
    <path
      d="M14 47C18 22 78 22 82 47"
      fill="none"
      stroke="var(--art-ink)"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path
      d="M14 47C20 60 76 60 82 47"
      fill="none"
      stroke="var(--art-ink)"
      strokeWidth="7"
      strokeLinecap="round"
      opacity="0.35"
    />
    <rect x="29" y="38" width="38" height="31" rx="10" fill="var(--art-red)" />
    <circle cx="48" cy="53" r="11.5" fill="var(--art-ink)" />
    <circle cx="48" cy="53" r="8" fill="#FFE9A8" />
    <circle cx="45" cy="50" r="2.6" fill="#FFFFFF" />
    <path
      d="M36 78l-4 8M48 80v10M60 78l4 8"
      stroke="var(--art-gold)"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </>
);
const SocksArt = (
  <>
    <path
      d="M50 16H70V50C70 57 76 60 80 66C85 75 76 83 67 79L50 66Z"
      fill="var(--art-ink)"
      opacity="0.45"
    />
    <path
      d="M26 14H49V52C49 58 41 62 35 68L27 76C18 84 5 75 11 64C16 56 26 56 26 46Z"
      fill="var(--art-green)"
    />
    <path d="M26 21H49M26 29H49" stroke="var(--art-gold)" strokeWidth="4" />
    <path d="M11 64C6 74 18 84 27 76L31 72C28 64 20 60 13.500 61Z" fill="var(--art-red)" />
  </>
);
const MugArt = (
  <>
    <path
      d="M66 38C86 34 86 66 65 64"
      fill="none"
      stroke="var(--art-blue)"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path
      d="M20 30H70L66 76C65.500 81 62 84 57 84H33C28 84 24.500 81 24 76Z"
      fill="var(--art-blue)"
    />
    <ellipse cx="45" cy="30" rx="25" ry="6.500" fill="var(--art-ink)" />
    <ellipse cx="45" cy="31" rx="20" ry="4" fill="#6B4327" />
    <path d="M31 66l10-15 6 8 5-6 9 13z" fill="#FFFFFF" opacity="0.92" />
    <path
      d="M37 19c-4-5 4-7 0-12M50 19c-4-5 4-7 0-12"
      fill="none"
      stroke="var(--art-ink)"
      strokeWidth="3"
      strokeLinecap="round"
      opacity="0.35"
    />
  </>
);

const PRODUCTS: {id: ProductId; name: string; detail: string; price: number; art: ReactNode}[] = [
  {id: 'lamp', name: 'Ridge headlamp', detail: '400 lumens, red', price: 3400, art: LampArt},
  {id: 'socks', name: 'Merino socks', detail: 'Moss, medium', price: 1750, art: SocksArt},
  {id: 'mug', name: 'Summit mug', detail: '12 oz enamel', price: 1400, art: MugArt},
];

const SPEEDS = {
  standard: {name: 'Tuesday', price: 600},
  fast: {name: 'Tomorrow', price: 1400},
} as const;
type Speed = keyof typeof SPEEDS;

type CardId = 'alder' | 'work';
const CARDS: {id: CardId; name: string; number: string}[] = [
  {id: 'alder', name: 'Alderbank', number: '4021'},
  {id: 'work', name: 'Kestrel Work', number: '8830'},
];
const CODE = '2580';
const TAX = 0.09;

function money(cents: number): string {
  return \`$\${(cents / 100).toFixed(2)}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101218)',
  '--color-background-body': 'light-dark(#EFEDF1, #08090D)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1D26)',
  '--color-accent': 'light-dark(#1C2B4A, #F3E9E2)',
  '--color-text-accent': 'light-dark(#1C2B4A, #F3E9E2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1C2030)',
  '--color-accent-muted': 'light-dark(#E7EAF1, #2B3040)',
  '--dawn-1': 'light-dark(#F7C9B4, #1B2145)',
  '--dawn-2': 'light-dark(#FBE3CF, #5A3C63)',
  '--peak-lit': 'light-dark(#EE8E72, #D9738A)',
  '--peak': 'light-dark(#5E6A94, #39406B)',
  '--peak-near': 'light-dark(#2C3A62, #1C2242)',
  '--art-ink': 'light-dark(#26314D, #D6DBEA)',
  '--art-red': 'light-dark(#D9543A, #F07A5F)',
  '--art-gold': 'light-dark(#EFB23C, #FFD06B)',
  '--art-green': 'light-dark(#4F7B58, #86B58E)',
  '--art-blue': 'light-dark(#3F75A8, #7FB0DE)',
  '--tile-lamp': 'light-dark(#F8E8E1, #38262A)',
  '--tile-socks': 'light-dark(#E6EEE3, #243028)',
  '--tile-mug': 'light-dark(#E2ECF5, #222E3C)',
  '--pay': 'light-dark(#0B0D12, #FFFFFF)',
  '--on-pay': 'light-dark(#FFFFFF, #0B0D12)',
  '--done': 'light-dark(#0F8A50, #5ADC9B)',
} as CSSProperties;

const sweep = stylex.keyframes({
  '0%, 100%': {transform: 'translateY(-26px)'},
  '50%': {transform: 'translateY(26px)'},
});
const glance = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0px)'},
  '25%': {transform: 'translateX(-3px)'},
  '75%': {transform: 'translateX(3px)'},
});
const draw = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});
const shake = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0px)'},
  '20%, 60%': {transform: 'translateX(-9px)'},
  '40%, 80%': {transform: 'translateX(9px)'},
});
const STILL = '@media (prefers-reduced-motion: reduce)';

/** Sheets are as wide as the column, on a desktop too. */
const SHEET: CSSProperties = {maxWidth: 430};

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
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  dock: {
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  list: {listStyleType: 'none', margin: 0, padding: 0},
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
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  segments: {height: '48px', borderRadius: '16px'},
  segment: {height: '44px', borderRadius: '14px'},
});

const s = stylex.create({
  ridge: {display: 'block', width: 'calc(100% + 40px)', marginInline: '-20px'},
  shop: {
    position: 'absolute',
    insetBlockStart: 'max(16px, env(safe-area-inset-top))',
    insetInlineStart: 0,
    fontSize: '16px',
    lineHeight: '24px',
    fontWeight: 700,
    color: 'var(--art-ink)',
  },
  item: {
    display: 'grid',
    gridTemplateColumns: '84px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    paddingBlock: '8px',
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: '84px',
    height: '84px',
    borderRadius: '20px',
  },
  price: {
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  count: {
    display: 'flex',
    alignItems: 'center',
    borderRadius: '22px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  countNumber: {
    minWidth: '20px',
    textAlign: 'center',
    fontSize: '16px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  section: {marginBlockStart: '20px'},
  delivery: {display: 'grid', gap: '10px'},
  sums: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    rowGap: '6px',
    margin: 0,
    marginBlockStart: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  sum: {margin: 0, textAlign: 'end'},
  total: {
    fontSize: '19px',
    lineHeight: '28px',
    fontWeight: 700,
    color: 'var(--color-text-primary)',
  },
  pay: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    width: '100%',
    height: '56px',
    borderRadius: '28px',
    backgroundColor: 'var(--pay)',
    color: 'var(--on-pay)',
    fontSize: '17px',
    fontWeight: 600,
    opacity: {default: 1, ':hover': 0.9, ':disabled': 0.4},
    transform: {default: 'none', ':active': 'scale(0.985)'},
    transitionProperty: 'transform, opacity',
    transitionDuration: '120ms',
  },
  stack: {position: 'relative', height: '218px'},
  card: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    height: '172px',
    transformOrigin: '50% 0%',
    borderRadius: '20px',
    overflow: 'hidden',
    boxShadow: '0 10px 28px rgba(12, 16, 32, 0.26)',
    transitionProperty: 'transform, filter',
    transitionTimingFunction: 'cubic-bezier(0.25, 1.2, 0.4, 1)',
    transitionDuration: {default: '460ms', [STILL]: '0ms'},
  },
  cardFront: {transform: 'translateY(46px)', zIndex: 2},
  cardBack: {transform: 'translateY(0px) scale(0.94)', zIndex: 1},
  cardArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  cardText: {
    position: 'absolute',
    insetInline: '18px',
    display: 'flex',
    justifyContent: 'space-between',
    color: '#FFFFFF',
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '78px 1fr',
    rowGap: '6px',
    margin: 0,
  },
  factValue: {margin: 0, fontSize: '15px', lineHeight: '21px', textAlign: 'end'},
  check: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
    minHeight: '256px',
  },
  face: {display: 'block', width: '92px', height: '92px', overflow: 'visible'},
  beam: {
    animationName: {default: sweep, [STILL]: 'none'},
    animationDuration: '1100ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  features: {
    animationName: {default: glance, [STILL]: 'none'},
    animationDuration: '1100ms',
    animationIterationCount: 'infinite',
  },
  drawRing: {
    strokeDasharray: 1,
    animationName: {default: draw, [STILL]: 'none'},
    animationDuration: '420ms',
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  drawCheck: {animationDelay: '300ms', animationDuration: '260ms'},
  status: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 600},
  dots: {display: 'flex', gap: '20px', paddingBlock: '10px'},
  dotsWrong: {
    animationName: {default: shake, [STILL]: 'none'},
    animationDuration: '380ms',
  },
  dot: {
    width: '15px',
    height: '15px',
    borderRadius: '8px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-text-primary)',
  },
  dotOn: {backgroundColor: 'var(--color-text-primary)'},
  dotWrong: {backgroundColor: 'var(--color-error)', borderColor: 'var(--color-error)'},
  pad: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 84px)',
    gap: '8px 18px',
    justifyContent: 'center',
  },
  digit: {
    display: 'grid',
    placeItems: 'center',
    height: '52px',
    borderRadius: '26px',
    fontSize: '24px',
    fontWeight: 500,
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':active': 'var(--color-border-emphasized)',
    },
  },
  digitQuiet: {backgroundColor: 'transparent'},
  receiptTop: {display: 'flex', flexDirection: 'column', gap: '6px', marginBlockStart: '8px'},
  bought: {display: 'flex', gap: '10px', marginBlock: '20px'},
});

// ============= DRAWINGS =============

function Ridge() {
  return (
    <div style={{position: 'relative'}}>
      <svg
        viewBox="0 0 390 148"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        {...stylex.props(s.ridge)}>
        <defs>
          <linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--dawn-1)" />
            <stop offset="1" stopColor="var(--dawn-2)" />
          </linearGradient>
        </defs>
        <rect width="390" height="148" fill="url(#dawn)" />
        <path
          d="M0 122L58 74L96 100L168 36L214 82L262 52L318 98L352 76L390 104V148H0Z"
          fill="var(--peak)"
        />
        <path
          d="M168 36L214 82L196 78L184 92L170 70L152 84L140 61Z M262 52L318 98L292 88L276 96L262 76L244 84L240 66Z M58 74L96 100L76 96L64 104L52 90L38 91Z"
          fill="var(--peak-lit)"
        />
        <path
          d="M0 134C50 112 90 128 142 118S236 96 288 116 356 124 390 112V148H0Z"
          fill="var(--peak-near)"
        />
      </svg>
      <span {...stylex.props(s.shop)}>Alpenglow Supply</span>
    </div>
  );
}

function CardArt({id}: {id: CardId}) {
  const isAlder = id === 'alder';
  const lines = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <svg
      viewBox="0 0 350 186"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.cardArt)}>
      <defs>
        <linearGradient id={\`card-\${id}\`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={isAlder ? '#1B7A5C' : '#32384C'} />
          <stop offset="1" stopColor={isAlder ? '#0A3B30' : '#12141D'} />
        </linearGradient>
      </defs>
      <rect width="350" height="186" fill={\`url(#card-\${id})\`} />
      <g fill="none" stroke="#FFFFFF" strokeOpacity={isAlder ? 0.17 : 0.13} strokeWidth="1.6">
        {lines.map(i =>
          isAlder ? (
            <path
              key={i}
              d={\`M\${200 - i * 17} 210C\${170 - i * 15} \${120 - i * 9} \${240 - i * 8} \${70 - i * 12} \${370 + i * 4} \${56 - i * 13}\`}
            />
          ) : (
            <circle key={i} cx="292" cy="150" r={18 + i * 21} />
          ),
        )}
      </g>
    </svg>
  );
}

function FaceMark({state, size}: {state: 'ready' | 'looking' | 'done'; size?: number}) {
  if (state === 'done') {
    return (
      <svg viewBox="0 0 92 92" aria-hidden="true" {...stylex.props(s.face)}>
        <g
          fill="none"
          stroke="var(--done)"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round">
          <circle
            cx="46"
            cy="46"
            r="39"
            pathLength={1}
            transform="rotate(-90 46 46)"
            {...stylex.props(s.drawRing)}
          />
          <path
            d="M29 47.500L41 59.500L64 35"
            pathLength={1}
            {...stylex.props(s.drawRing, s.drawCheck)}
          />
        </g>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 92 92"
      aria-hidden="true"
      {...stylex.props(s.face)}
      style={size ? {width: size, height: size} : undefined}>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={size ? 8 : 5}
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M7 27V20C7 12 12 7 20 7H27M65 7H72C80 7 85 12 85 20V27M85 65V72C85 80 80 85 72 85H65M27 85H20C12 85 7 80 7 72V65" />
        <g {...stylex.props(state === 'looking' && s.features)}>
          <path d="M30 34V41M62 34V41M48 34V51C48 53 47 54 44.500 54M32 63C40 71 52 71 60 63" />
        </g>
      </g>
      {state === 'looking' && (
        <g {...stylex.props(s.beam)}>
          <path d="M4 46H88" stroke="var(--done)" strokeWidth="4" strokeLinecap="round" />
          <path
            d="M8 46H84"
            stroke="var(--done)"
            strokeWidth="14"
            opacity="0.16"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

// ============= PAGE =============

type Step = 'ready' | 'looking' | 'code' | 'wrong' | 'done';

export default function MobileBiometricCheckout() {
  const [counts, setCounts] = useState<Record<ProductId, number>>({lamp: 1, socks: 1, mug: 1});
  const [speed, setSpeed] = useState<Speed>('standard');
  const [isPaying, setIsPaying] = useState(false);
  const [card, setCard] = useState<CardId>('alder');
  const [step, setStep] = useState<Step>('ready');
  const [code, setCode] = useState('');
  const [isPaid, setIsPaid] = useState(false);

  const items = PRODUCTS.filter(each => counts[each.id] > 0);
  const goods = items.reduce((sum, each) => sum + each.price * counts[each.id], 0);
  const shipping = items.length > 0 ? SPEEDS[speed].price : 0;
  const tax = Math.round(goods * TAX);
  const total = goods + shipping + tax;
  const front = CARDS.find(each => each.id === card)!;

  useEffect(() => {
    if (!isPaying) return;
    if (step === 'looking') {
      const timer = window.setTimeout(() => setStep('done'), 1700);
      return () => window.clearTimeout(timer);
    }
    if (step === 'wrong') {
      const timer = window.setTimeout(() => {
        setCode('');
        setStep('code');
      }, 700);
      return () => window.clearTimeout(timer);
    }
    if (step === 'done') {
      const timer = window.setTimeout(() => {
        setIsPaying(false);
        setIsPaid(true);
      }, 1250);
      return () => window.clearTimeout(timer);
    }
  }, [isPaying, step]);

  const pickCard = (id: CardId) => {
    if (step === 'done' || step === 'looking') return;
    setCard(id);
    setCode('');
    setStep(id === 'work' ? 'code' : 'ready');
  };
  const type = (digit: string) => {
    if (step !== 'code' || code.length >= 4) return;
    const next = code + digit;
    setCode(next);
    if (next.length === 4) setStep(next === CODE ? 'done' : 'wrong');
  };
  const isCoding = step === 'code' || step === 'wrong';

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main key={isPaid ? 'paid' : 'bag'} {...stylex.props(shell.scroll)}>
          <Ridge />
          {isPaid ? (
            <>
              <div {...stylex.props(s.receiptTop)}>
                <FaceMark state="done" />
                <Heading level={1} xstyle={shell.title}>
                  Paid {money(total)}
                </Heading>
                <p {...stylex.props(shell.body)}>
                  Arrives {SPEEDS[speed].name.toLowerCase() === 'tomorrow' ? 'tomorrow' : 'Tuesday'}{' '}
                  at 48 Larch Lane. We’ll send a note when it leaves the shop.
                </p>
              </div>
              <div {...stylex.props(s.bought)}>
                {items.map(each => (
                  <span
                    key={each.id}
                    {...stylex.props(s.tile)}
                    style={{backgroundColor: \`var(--tile-\${each.id})\`}}>
                    <svg
                      viewBox="0 0 96 96"
                      width="68"
                      height="68"
                      role="img"
                      aria-label={each.name}>
                      {each.art}
                    </svg>
                  </span>
                ))}
              </div>
              <dl {...stylex.props(s.sums)}>
                <dt {...stylex.props(shell.note)}>Order</dt>
                <dd {...stylex.props(s.sum, shell.body)}>ALP 20418</dd>
                <dt {...stylex.props(shell.note)}>Card</dt>
                <dd {...stylex.props(s.sum, shell.body)}>
                  {front.name} {front.number}
                </dd>
              </dl>
            </>
          ) : (
            <>
              <Heading level={1} xstyle={shell.title} style={{marginBlock: '18px 6px'}}>
                Your bag
              </Heading>
              {items.length === 0 && (
                <div>
                  <p {...stylex.props(shell.body)}>There’s nothing in it.</p>
                  <Button
                    label="Put everything back"
                    variant="secondary"
                    xstyle={shell.cta}
                    style={{marginBlockStart: 16}}
                    onClick={() => setCounts({lamp: 1, socks: 1, mug: 1})}
                  />
                </div>
              )}
              <ul {...stylex.props(shell.list)}>
                {items.map(each => (
                  <li key={each.id} {...stylex.props(s.item)}>
                    <span
                      {...stylex.props(s.tile)}
                      style={{backgroundColor: \`var(--tile-\${each.id})\`}}>
                      <svg viewBox="0 0 96 96" width="68" height="68" aria-hidden="true">
                        {each.art}
                      </svg>
                    </span>
                    <span style={{minWidth: 0}}>
                      <span {...stylex.props(shell.strong)}>{each.name}</span>
                      <span {...stylex.props(shell.note)} style={{display: 'block'}}>
                        {each.detail}
                      </span>
                      <span {...stylex.props(s.price)}>{money(each.price * counts[each.id])}</span>
                    </span>
                    <span {...stylex.props(s.count)}>
                      <IconButton
                        label={\`One \${each.name} less\`}
                        variant="ghost"
                        icon={<Icon icon={MinusIcon} size="sm" />}
                        onClick={() => setCounts(all => ({...all, [each.id]: all[each.id] - 1}))}
                        xstyle={shell.round}
                      />
                      <span aria-live="polite" {...stylex.props(s.countNumber)}>
                        {counts[each.id]}
                      </span>
                      <IconButton
                        label={\`One \${each.name} more\`}
                        variant="ghost"
                        icon={<Icon icon={PlusIcon} size="sm" />}
                        isDisabled={counts[each.id] >= 9}
                        onClick={() => setCounts(all => ({...all, [each.id]: all[each.id] + 1}))}
                        xstyle={shell.round}
                      />
                    </span>
                  </li>
                ))}
              </ul>
              {items.length > 0 && (
                <>
                  <section {...stylex.props(s.section, s.delivery)}>
                    <Heading level={2} xstyle={shell.strong}>
                      Arrives {speed === 'fast' ? 'tomorrow' : 'Tuesday'} at 48 Larch Lane
                    </Heading>
                    <SegmentedControl
                      label="Delivery"
                      size="lg"
                      layout="fill"
                      xstyle={shell.segments}
                      value={speed}
                      onChange={value => setSpeed(value as Speed)}>
                      <SegmentedControlItem
                        value="standard"
                        label="Tuesday, $6"
                        xstyle={shell.segment}
                      />
                      <SegmentedControlItem
                        value="fast"
                        label="Tomorrow, $14"
                        xstyle={shell.segment}
                      />
                    </SegmentedControl>
                  </section>
                  <dl {...stylex.props(s.sums)}>
                    <dt {...stylex.props(shell.note)}>Items</dt>
                    <dd {...stylex.props(s.sum, shell.note)}>{money(goods)}</dd>
                    <dt {...stylex.props(shell.note)}>Delivery</dt>
                    <dd {...stylex.props(s.sum, shell.note)}>{money(shipping)}</dd>
                    <dt {...stylex.props(shell.note)}>Tax</dt>
                    <dd {...stylex.props(s.sum, shell.note)}>{money(tax)}</dd>
                    <dt {...stylex.props(s.total)}>Total</dt>
                    <dd {...stylex.props(s.sum, s.total)}>{money(total)}</dd>
                  </dl>
                </>
              )}
            </>
          )}
        </main>
        <footer {...stylex.props(shell.dock)}>
          {isPaid ? (
            <Button
              label="Back to the shop"
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setIsPaid(false);
                setCounts({lamp: 1, socks: 1, mug: 1});
              }}
            />
          ) : (
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                setCode('');
                setStep(card === 'work' ? 'code' : 'ready');
                setIsPaying(true);
              }}
              {...stylex.props(shell.tap, s.pay)}>
              <FaceMark state="ready" size={24} />
              Pay {money(total)}
            </button>
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isPaying}
        onOpenChange={setIsPaying}
        label="Pay with your face"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.stack)}>
            {CARDS.map(each => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each.id === card}
                aria-label={\`\${each.name}, ending \${each.number}\`}
                onClick={() => pickCard(each.id)}
                {...stylex.props(shell.tap, s.card, each.id === card ? s.cardFront : s.cardBack)}>
                <CardArt id={each.id} />
                <span {...stylex.props(s.cardText)} style={{top: 12}}>
                  <span>{each.name}</span>
                  {each.id !== card && <span>Use this card</span>}
                </span>
                <span {...stylex.props(s.cardText)} style={{bottom: 14}}>
                  <span>•••• {each.number}</span>
                  <span>Debit</span>
                </span>
              </button>
            ))}
          </div>
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(shell.note)}>To</dt>
            <dd {...stylex.props(s.factValue)}>Alpenglow Supply</dd>
            <dt {...stylex.props(shell.note)}>Ship to</dt>
            <dd {...stylex.props(s.factValue)}>
              48 Larch Lane,{' '}
              {SPEEDS[speed].name.toLowerCase() === 'tomorrow' ? 'tomorrow' : 'Tuesday'}
            </dd>
            <dt {...stylex.props(s.total)}>Total</dt>
            <dd {...stylex.props(s.factValue, s.total, shell.num)}>{money(total)}</dd>
          </dl>
          <div {...stylex.props(s.check)}>
            {isCoding ? (
              <>
                <p role="status" {...stylex.props(s.status)}>
                  {step === 'wrong'
                    ? 'That’s not it'
                    : card === 'work'
                      ? 'This card needs your passcode'
                      : 'Enter your passcode'}
                </p>
                <div {...stylex.props(s.dots, step === 'wrong' && s.dotsWrong)}>
                  {[0, 1, 2, 3].map(i => (
                    <span
                      key={i}
                      {...stylex.props(
                        s.dot,
                        i < code.length && s.dotOn,
                        step === 'wrong' && s.dotWrong,
                      )}
                    />
                  ))}
                </div>
                <div {...stylex.props(s.pad)}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => type(digit)}
                      {...stylex.props(shell.tap, s.digit)}>
                      {digit}
                    </button>
                  ))}
                  <span />
                  <button
                    type="button"
                    onClick={() => type('0')}
                    {...stylex.props(shell.tap, s.digit)}>
                    0
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={() => step === 'code' && setCode(now => now.slice(0, -1))}
                    {...stylex.props(shell.tap, s.digit, s.digitQuiet)}>
                    <Icon icon={DeleteIcon} size="md" />
                  </button>
                </div>
                <p {...stylex.props(shell.note)}>In this demo it’s 2580.</p>
              </>
            ) : (
              <>
                <FaceMark state={step as 'ready' | 'looking' | 'done'} />
                <p role="status" {...stylex.props(s.status)}>
                  {
                    {
                      ready: 'Look at your phone to pay',
                      looking: 'Looking for you',
                      done: 'Paid',
                    }[step as 'ready' | 'looking' | 'done']
                  }
                </p>
                {step === 'ready' && (
                  <div style={{display: 'grid', gap: 6, width: '100%'}}>
                    <button
                      type="button"
                      onClick={() => setStep('looking')}
                      {...stylex.props(shell.tap, s.pay)}>
                      I’m looking
                    </button>
                    <Button
                      label="Use passcode"
                      variant="ghost"
                      width="100%"
                      xstyle={shell.cta}
                      onClick={() => setStep('code')}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};