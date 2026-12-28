var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tipping Terminal Screen: the card reader a cafe turns around at the counter,
 * from the tip to the receipt.
 *
 * Frame: a drawn card reader with a live screen, and the paper receipt beside
 * it. No app shell.
 *
 * The screen asks one thing at a time: the tip, an amount of your own, the card,
 * the receipt. Every amount is kept in cents and the paper receipt is written
 * from the same numbers, so both always agree. Splitting gives each person an
 * equal share, and the last one pays any odd cent.
 *
 * Responsive contract:
 * - >=900px: reader beside the receipt.
 * - <900px: one column, receipt under the reader.
 * - <480px: the reader's body goes away and the screen fills the phone.
 *
 * The tip screen opens on a photo of the counter, and the same photo says thank
 * you at the end.
 *
 * Color: cream hardware and ink. The one color is the bakery's own terracotta.
 *
 * Fixture policy: order 142 at Marlow Bakery, Saturday, July 18, 2026. The only
 * timer is the short wait while a card is read.
 */

import {useEffect, useState, type CSSProperties, type FormEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CheckIcon, DeleteIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

const ITEMS = [
  {name: 'Flat white', count: 2, cents: 1050},
  {name: 'Pain au chocolat', count: 1, cents: 500},
  {name: 'Cardamom bun', count: 1, cents: 600},
];
const TAX = 190;
const ORDER = ITEMS.reduce((sum, item) => sum + item.cents, 0) + TAX;
const RATES = [18, 20, 25];
const MOST_PEOPLE = 6;
const MOST_TIP = 99999;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];

type Choice = number | 'custom' | 'none' | null;
type Step = 'tip' | 'custom' | 'card' | 'reading' | 'receipt' | 'email' | 'done';

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const CAFE = photo('catalog/shop-artisan-cafe.webp');

function money(cents: number): string {
  return \`$\${Math.floor(cents / 100).toLocaleString('en-US')}.\${String(cents % 100).padStart(2, '0')}\`;
}

function tipFor(choice: Choice, custom: number): number {
  if (choice === 'custom') return custom;
  if (typeof choice === 'number') return Math.round((ORDER * choice) / 100);
  return 0;
}

// ============= STYLES =============

const STACK = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 480px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#241C14, #F6EDDD)',
  '--color-text-accent': 'light-dark(#241C14, #F6EDDD)',
  '--color-icon-accent': 'light-dark(#241C14, #F6EDDD)',
  '--color-on-accent': 'light-dark(#FFFBF3, #1D1710)',
  '--color-background-body': 'light-dark(#E9DCC6, #17130E)',
  '--color-background-surface': 'light-dark(#FFFCF6, #211B14)',
  '--color-text-primary': 'light-dark(#241C14, #F6EDDD)',
  '--color-text-secondary': 'light-dark(#6B5D4B, #BDAF9A)',
  '--color-border': 'light-dark(#E8DECD, #3A3126)',
  '--color-border-emphasized': 'light-dark(#C9BBA4, #5C5040)',
  '--color-neutral': 'light-dark(#F3EADB, #30281E)',
  '--cp-press': 'light-dark(#E9DDC8, #3D3428)',
  '--cp-body': 'light-dark(#FBF6EC, #3A322A)',
  '--cp-body-low': 'light-dark(#DCCFB9, #241E18)',
  '--cp-edge': 'light-dark(#FFFFFF, #564B3F)',
  '--cp-bezel': 'light-dark(#241C14, #0C0A07)',
  '--cp-brand': 'light-dark(#B5482A, #F08A66)',
  '--cp-shadow': 'light-dark(rgba(74, 50, 18, 0.34), rgba(0, 0, 0, 0.65))',
  '--cp-counter': 'light-dark(#DCCCB1, #1F1912)',
  '--cp-paper': 'light-dark(#FFFFFF, #EFE7D8)',
} as CSSProperties;

const wave = stylex.keyframes({
  '0%': {opacity: 0.15},
  '40%': {opacity: 1},
  '100%': {opacity: 0.15},
});
const print = stylex.keyframes({
  from: {clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-10px)'},
  to: {clipPath: 'inset(0 0 0 0)', transform: 'none'},
});
const appear = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(8px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  stage: {
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: {default: 'center', [STACK]: 'flex-start'},
    justifyContent: 'center',
    paddingBlock: {default: 36, [PHONE]: '0 40px'},
    paddingInline: {default: 32, [PHONE]: 0},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  layout: {
    display: 'grid',
    gridTemplateColumns: {default: '444px 300px', [STACK]: 'minmax(0, 1fr)'},
    justifyItems: {default: 'start', [STACK]: 'center'},
    alignItems: 'center',
    columnGap: 104,
    rowGap: 40,
    width: {default: 'auto', [PHONE]: '100%'},
  },

  // ---- hardware ----
  reader: {
    position: 'relative',
    width: {default: 444, [PHONE]: '100%'},
    boxSizing: 'border-box',
    paddingInline: {default: 20, [PHONE]: 0},
    paddingBlock: {default: '20px 46px', [PHONE]: 0},
    borderRadius: {default: 46, [PHONE]: 0},
    backgroundImage: {
      default: 'linear-gradient(var(--cp-body) 70%, var(--cp-body-low))',
      [PHONE]: 'none',
    },
    boxShadow: {
      default:
        'inset 0 2px 0 var(--cp-edge), inset 0 -8px 0 -2px var(--cp-body-low), 0 44px 70px -26px var(--cp-shadow), 0 12px 24px -12px var(--cp-shadow)',
      [PHONE]: 'none',
    },
  },
  slot: {
    display: {default: 'block', [PHONE]: 'none'},
    position: 'absolute',
    insetBlockEnd: 19,
    insetInline: 130,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'var(--cp-bezel)',
  },
  bezel: {
    padding: {default: 10, [PHONE]: 0},
    borderRadius: {default: 30, [PHONE]: 0},
    backgroundColor: {default: 'var(--cp-bezel)', [PHONE]: 'transparent'},
  },
  screen: {
    display: 'flex',
    flexDirection: 'column',
    height: {default: 660, [PHONE]: 'auto'},
    minHeight: {default: 0, [PHONE]: '100dvh'},
    boxSizing: 'border-box',
    paddingInline: 22,
    paddingBlock: 22,
    borderRadius: {default: 21, [PHONE]: 0},
    backgroundColor: 'var(--color-background-surface)',
  },
  view: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    animationName: {default: appear, [REDUCED]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'ease-out',
  },
  top: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  shop: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, lineHeight: '24px', fontWeight: 680},
  hero: {
    position: 'relative',
    flexShrink: 0,
    height: {default: 184, [PHONE]: 216},
    marginInline: -22,
    marginBlockStart: -22,
    overflow: 'hidden',
    borderStartStartRadius: {default: 21, [PHONE]: 0},
    borderStartEndRadius: {default: 21, [PHONE]: 0},
  },
  heroPhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 78%'},
  heroShade: {
    position: 'absolute',
    inset: 0,
    backgroundImage: 'linear-gradient(rgba(28, 18, 10, 0.82), rgba(28, 18, 10, 0.62) 34%, rgba(28, 18, 10, 0) 62%)',
  },
  heroName: {position: 'absolute', insetInlineStart: 22, insetBlockStart: 18, color: '#FFFBF3'},
  h1Tip: {marginBlockStart: 16, fontSize: 36, lineHeight: '42px'},
  thanksPhoto: {display: 'block', width: '100%', aspectRatio: '4 / 3', borderRadius: 24, objectFit: 'cover'},
  round: {width: 44, height: 44, borderRadius: 999, marginInlineStart: -8},

  // ---- tip ----
  h1: {
    margin: 0,
    marginBlockStart: 26,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 40,
    lineHeight: '46px',
    fontWeight: 720,
    letterSpacing: '-0.03em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 17,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
    gap: 10,
    marginBlockStart: 18,
  },
  tile: {
    gridColumnEnd: 'span 2',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: {default: 112, [PHONE]: 128},
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--cp-press)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.97)'},
    transitionProperty: 'transform',
    transitionDuration: '100ms',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  tileHalf: {gridColumnEnd: 'span 3', minHeight: 64},
  tileOn: {
    backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'},
    color: 'var(--color-on-accent)',
  },
  rate: {fontSize: 32, lineHeight: '38px', fontWeight: 720, letterSpacing: '-0.03em'},
  rateMoney: {fontSize: 16, lineHeight: '22px', fontVariantNumeric: 'tabular-nums'},
  half: {fontSize: 18, lineHeight: '24px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},

  split: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockStart: 'auto',
    paddingBlock: 14,
  },
  splitText: {fontSize: 17, lineHeight: '24px', fontWeight: 600},
  stepper: {display: 'flex', alignItems: 'center', gap: 6},
  count: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 19,
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  stepButton: {width: 44, height: 44, borderRadius: 999},
  cta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    minHeight: 64,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 21,
    lineHeight: '28px',
    fontWeight: 720,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.35},
    transform: {default: 'none', ':active:not(:disabled)': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },

  // ---- own amount ----
  entry: {
    marginBlock: 'auto',
    textAlign: 'center',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 68,
    lineHeight: '74px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  entryEmpty: {color: 'var(--color-text-secondary)', opacity: 0.55},
  entryNote: {
    display: 'block',
    fontFamily: 'var(--font-family-body)',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 400,
    letterSpacing: 0,
    color: 'var(--color-text-secondary)',
  },
  pad: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBlockEnd: 14},
  key: {
    display: 'grid',
    placeItems: 'center',
    minHeight: 66,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': 'var(--cp-press)',
      ':active': 'var(--color-border-emphasized)',
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 27,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 2,
  },

  // ---- card, receipt, done ----
  center: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    textAlign: 'center',
  },
  due: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 60,
    lineHeight: '66px',
    fontWeight: 720,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  target: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    width: '100%',
    height: 300,
    marginBlockStart: 26,
    borderWidth: 0,
    borderRadius: 28,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--cp-press)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 20,
    lineHeight: '28px',
    fontWeight: 680,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  tapPicture: {width: 176, height: 116},
  arc: {
    animationName: {default: wave, [REDUCED]: 'none'},
    animationDuration: '1.5s',
    animationIterationCount: 'infinite',
  },
  arcLate: (delay: number) => ({animationDelay: \`\${delay}ms\`}),
  seal: {
    display: 'grid',
    placeItems: 'center',
    width: 88,
    height: 88,
    borderRadius: '50%',
    backgroundColor: 'var(--cp-brand)',
    color: 'var(--color-background-surface)',
  },
  sealTick: {width: 46, height: 46},
  bottom: {marginBlockStart: 'auto'},
  choices: {display: 'flex', flexDirection: 'column', gap: 10, width: '100%'},
  choice: {
    width: '100%',
    minHeight: 64,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: {default: 'var(--color-neutral)', ':hover': 'var(--cp-press)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 19,
    fontWeight: 660,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  form: {display: 'flex', flexDirection: 'column', gap: 14, flexGrow: 1},

  // ---- paper ----
  paper: {
    width: 300,
    boxSizing: 'border-box',
    paddingInline: 26,
    paddingBlock: '30px 40px',
    backgroundColor: 'var(--cp-paper)',
    color: '#241C14',
    fontSize: 15,
    lineHeight: '22px',
    fontVariantNumeric: 'tabular-nums',
    filter: 'drop-shadow(0 18px 22px var(--cp-shadow))',
    mask: 'linear-gradient(#000, #000) 0 0 / 100% calc(100% - 6px) no-repeat, conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0) 0 100% / 12px 6px repeat-x',
  },
  printing: {
    animationName: {default: print, [REDUCED]: 'none'},
    animationDuration: '1300ms',
    animationTimingFunction: 'steps(14, end)',
  },
  paperTop: {display: 'grid', justifyItems: 'center', marginBlockEnd: 20},
  paperName: {display: 'block', marginBlockStart: 8, fontSize: 18, lineHeight: '24px', fontWeight: 720},
  paperQuiet: {color: '#6B5D4B'},
  line: {display: 'flex', justifyContent: 'space-between', gap: 16, paddingBlock: 3},
  rule: {
    height: 1,
    marginBlock: 12,
    backgroundImage: 'repeating-linear-gradient(90deg, #A89880 0 5px, transparent 5px 10px)',
  },
  total: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 21,
    lineHeight: '30px',
    fontWeight: 740,
    letterSpacing: '-0.01em',
  },
  strong: {fontWeight: 680},
});

// ============= PIECES =============

function BakeryMark({size, on = 'screen'}: {size: number; on?: 'screen' | 'paper' | 'photo'}) {
  const ink = on === 'paper' ? '#B5482A' : on === 'photo' ? '#FFFBF3' : 'var(--cp-brand)';
  const gap = on === 'paper' ? 'var(--cp-paper)' : on === 'photo' ? '#33241A' : 'var(--color-background-surface)';
  return (
    <svg viewBox="0 0 40 28" width={size} height={size * 0.7} aria-hidden="true">
      <path d="M2 21C3 9 11 2 20 2s17 7 18 19c.2 3-3 5-6 3-3-1.8-7-3-12-3s-9 1.2-12 3c-3 2-6.2 0-6-3Z" fill={ink} />
      <path d="m14 3.5 2.5 17M26 3.5 23.5 20.5M7 9l4 13M33 9l-4 13" stroke={gap} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function TapPicture() {
  return (
    <svg viewBox="0 0 176 116" {...stylex.props(s.tapPicture)} aria-hidden="true">
      <g transform="rotate(-8 60 66)">
        <rect x="4" y="32" width="112" height="72" rx="11" fill="var(--color-accent)" />
        <rect x="18" y="52" width="20" height="16" rx="4" fill="var(--cp-brand)" />
        <path d="M18 86h34M60 86h16" stroke="var(--color-on-accent)" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round">
        <path d="M128 42c6 9 6 21 0 30" {...stylex.props(s.arc)} />
        <path d="M142 32c10 15 10 35 0 50" {...stylex.props(s.arc, s.arcLate(180))} />
        <path d="M156 22c14 21 14 49 0 70" {...stylex.props(s.arc, s.arcLate(360))} />
      </g>
    </svg>
  );
}

interface ReceiptProps {
  tip: number;
  people: number;
  paid: number;
  isPrinting: boolean;
}

function Receipt({tip, people, paid, isPrinting}: ReceiptProps) {
  const total = ORDER + tip;
  return (
    <aside aria-label="Receipt" {...stylex.props(s.paper, isPrinting && s.printing)}>
      <div {...stylex.props(s.paperTop)}>
        <BakeryMark size={44} on="paper" />
        <span {...stylex.props(s.paperName)}>Marlow Bakery</span>
        <span {...stylex.props(s.paperQuiet)}>Order 142, July 18, 9:24 AM</span>
      </div>
      {ITEMS.map(item => (
        <div key={item.name} {...stylex.props(s.line)}>
          <span>{item.count > 1 ? \`\${item.count} × \${item.name}\` : item.name}</span>
          <span>{money(item.cents)}</span>
        </div>
      ))}
      <div {...stylex.props(s.rule)} />
      <div {...stylex.props(s.line, s.paperQuiet)}>
        <span>Tax</span>
        <span>{money(TAX)}</span>
      </div>
      <div {...stylex.props(s.line, tip > 0 ? s.strong : s.paperQuiet)}>
        <span>Tip</span>
        <span>{money(tip)}</span>
      </div>
      <div {...stylex.props(s.rule)} />
      <div {...stylex.props(s.total)}>
        <span>Total</span>
        <span>{money(total)}</span>
      </div>
      {people > 1 && (
        <div {...stylex.props(s.line, s.paperQuiet)}>
          <span>Split {people} ways</span>
          <span>{\`\${paid} of \${people} paid\`}</span>
        </div>
      )}
      {paid === people && (
        <div {...stylex.props(s.line, s.paperQuiet)}>
          <span>Paid with</span>
          <span>{people > 1 ? \`\${people} cards\` : 'Visa 4821'}</span>
        </div>
      )}
    </aside>
  );
}

// ============= PAGE =============

export default function TippingTerminalScreen() {
  const [step, setStep] = useState<Step>('tip');
  const [choice, setChoice] = useState<Choice>(20);
  const [custom, setCustom] = useState(0);
  const [entry, setEntry] = useState(0);
  const [people, setPeople] = useState(1);
  const [paid, setPaid] = useState(0);
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  const [thanks, setThanks] = useState('');
  const [isPrinting, setIsPrinting] = useState(false);

  const tip = tipFor(choice, custom);
  const total = ORDER + tip;
  const share = Math.floor(total / people);
  const due = paid === people - 1 ? total - share * (people - 1) : share;

  useEffect(() => {
    if (step !== 'reading') return undefined;
    const timer = window.setTimeout(() => {
      setPaid(paid + 1);
      setStep(paid + 1 < people ? 'card' : 'receipt');
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [step, paid, people]);

  const press = (key: string) => {
    if (key === 'back') setEntry(Math.floor(entry / 10));
    else if (key === '00') setEntry(Math.min(MOST_TIP, entry * 100));
    else setEntry(Math.min(MOST_TIP, entry * 10 + Number(key)));
  };
  const finish = (message: string, prints = false) => {
    setThanks(message);
    setIsPrinting(prints);
    setStep('done');
  };
  const sendEmail = (event: FormEvent) => {
    event.preventDefault();
    if (/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())) finish(\`We sent it to \${email.trim()}.\`);
    else setProblem('Enter a full email address.');
  };
  const startOver = () => {
    setStep('tip');
    setChoice(20);
    setCustom(0);
    setEntry(0);
    setPeople(1);
    setPaid(0);
    setEmail('');
    setIsPrinting(false);
  };

  const shopName = (
    <span {...stylex.props(s.shop)}>
      <BakeryMark size={34} />
      Marlow Bakery
    </span>
  );
  const back = (to: Step) => (
    <IconButton
      label="Back"
      icon={<Icon icon={ArrowLeftIcon} size="lg" color="inherit" />}
      variant="ghost"
      xstyle={s.round}
      onClick={() => setStep(to)}
    />
  );

  let view: ReactNode = null;
  if (step === 'tip') {
    view = (
      <>
        <div {...stylex.props(s.hero)}>
          <img src={CAFE} alt="A flat white and a pain au chocolat on the bakery counter" {...stylex.props(s.heroPhoto)} />
          <span aria-hidden="true" {...stylex.props(s.heroShade)} />
          <span {...stylex.props(s.shop, s.heroName)}>
            <BakeryMark size={34} on="photo" />
            Marlow Bakery
          </span>
        </div>
        <h1 {...stylex.props(s.h1, s.h1Tip)}>Add a tip?</h1>
        <p {...stylex.props(s.lead)}>Your order is {money(ORDER)}.</p>
        <div role="group" aria-label="Tip" {...stylex.props(s.tiles)}>
          {RATES.map(rate => {
            const isOn = choice === rate;
            return (
              <button
                key={rate}
                type="button"
                aria-pressed={isOn}
                onClick={() => setChoice(rate)}
                {...stylex.props(s.tile, isOn && s.tileOn)}>
                <span {...stylex.props(s.rate)}>{rate}%</span>
                <span {...stylex.props(s.rateMoney)}>{money(tipFor(rate, 0))}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={choice === 'custom'}
            onClick={() => {
              setEntry(custom);
              setStep('custom');
            }}
            {...stylex.props(s.tile, s.tileHalf, choice === 'custom' && s.tileOn)}>
            <span {...stylex.props(s.half)}>
              {choice === 'custom' ? money(custom) : 'Other amount'}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={choice === 'none'}
            onClick={() => setChoice('none')}
            {...stylex.props(s.tile, s.tileHalf, choice === 'none' && s.tileOn)}>
            <span {...stylex.props(s.half)}>No tip</span>
          </button>
        </div>
        <div {...stylex.props(s.split)}>
          <span {...stylex.props(s.splitText)}>
            {people === 1 ? 'Split the bill' : \`Split \${people} ways\`}
          </span>
          <span {...stylex.props(s.stepper)}>
            <IconButton
              label="Fewer people"
              icon={<Icon icon={MinusIcon} size="md" color="inherit" />}
              variant="secondary"
              xstyle={s.stepButton}
              isDisabled={people === 1}
              onClick={() => setPeople(people - 1)}
            />
            <span aria-live="polite" {...stylex.props(s.count)}>
              {people}
            </span>
            <IconButton
              label="More people"
              icon={<Icon icon={PlusIcon} size="md" color="inherit" />}
              variant="secondary"
              xstyle={s.stepButton}
              isDisabled={people === MOST_PEOPLE}
              onClick={() => setPeople(people + 1)}
            />
          </span>
        </div>
        <button type="button" onClick={() => setStep('card')} {...stylex.props(s.cta)}>
          {people === 1 ? \`Pay \${money(total)}\` : \`Pay \${money(share)} each\`}
        </button>
      </>
    );
  }
  if (step === 'custom') {
    view = (
      <>
        <div {...stylex.props(s.top)}>{back('tip')}</div>
        <div role="status" {...stylex.props(s.entry, entry === 0 && s.entryEmpty)}>
          {money(entry)}
          <span {...stylex.props(s.entryNote)}>
            {entry > 0 ? \`Makes the total \${money(ORDER + entry)}\` : 'Type a tip'}
          </span>
        </div>
        <div {...stylex.props(s.pad)}>
          {KEYS.map(key => (
            <button
              key={key}
              type="button"
              aria-label={key === 'back' ? 'Delete' : key}
              onClick={() => press(key)}
              {...stylex.props(s.key)}>
              {key === 'back' ? <Icon icon={DeleteIcon} size="lg" color="inherit" /> : key}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={entry === 0}
          onClick={() => {
            setCustom(entry);
            setChoice('custom');
            setStep('tip');
          }}
          {...stylex.props(s.cta)}>
          Add tip
        </button>
      </>
    );
  }
  if (step === 'card' || step === 'reading') {
    const isReading = step === 'reading';
    view = (
      <>
        <div {...stylex.props(s.top)}>{paid === 0 && !isReading ? back('tip') : shopName}</div>
        <div {...stylex.props(s.center)}>
          <span {...stylex.props(s.due)}>{money(due)}</span>
          <p {...stylex.props(s.lead)}>
            {people > 1 ? \`Person \${Math.min(paid + 1, people)} of \${people}\` : \`With a \${money(tip)} tip\`}
          </p>
          <button
            type="button"
            disabled={isReading}
            onClick={() => setStep('reading')}
            {...stylex.props(s.target)}>
            {isReading ? <Spinner size="lg" aria-label="Reading card" /> : <TapPicture />}
            {isReading ? 'Hold it there' : 'Tap or insert your card'}
          </button>
        </div>
      </>
    );
  }
  if (step === 'receipt') {
    view = (
      <>
        <div {...stylex.props(s.center)}>
          <span {...stylex.props(s.seal)}>
            <CheckIcon {...stylex.props(s.sealTick)} strokeWidth={3} aria-hidden="true" />
          </span>
          <h1 {...stylex.props(s.h1)}>Paid {money(total)}</h1>
          <p {...stylex.props(s.lead)}>How do you want your receipt?</p>
        </div>
        <div {...stylex.props(s.choices)}>
          <button
            type="button"
            onClick={() => finish('Your receipt is printing.', true)}
            {...stylex.props(s.choice)}>
            Print it
          </button>
          <button
            type="button"
            onClick={() => {
              setProblem('');
              setStep('email');
            }}
            {...stylex.props(s.choice)}>
            Email it
          </button>
          <button
            type="button"
            onClick={() => finish('Your order will be up in a minute.')}
            {...stylex.props(s.choice)}>
            No receipt
          </button>
        </div>
      </>
    );
  }
  if (step === 'email') {
    view = (
      <>
        <div {...stylex.props(s.top)}>{back('receipt')}</div>
        <h1 {...stylex.props(s.h1)}>Where should we send it?</h1>
        <form noValidate onSubmit={sendEmail} {...stylex.props(s.form)}>
          <div style={{marginBlockStart: 24}}>
            <TextInput
              label="Email"
              type="email"
              size="lg"
              hasAutoFocus
              value={email}
              placeholder="you@example.com"
              onChange={value => {
                setEmail(value);
                setProblem('');
              }}
              status={problem ? {type: 'error', message: problem} : undefined}
              controlStyle={{height: 56}}
            />
          </div>
          <button type="submit" {...stylex.props(s.cta, s.bottom)}>
            Send
          </button>
        </form>
      </>
    );
  }
  if (step === 'done') {
    view = (
      <>
        <div {...stylex.props(s.center)}>
          <img src={CAFE} alt="A flat white and a pain au chocolat on the bakery counter" {...stylex.props(s.thanksPhoto)} />
          <h1 {...stylex.props(s.h1)}>Thank you</h1>
          <p {...stylex.props(s.lead)}>{thanks}</p>
        </div>
        <Button label="Next customer" variant="secondary" xstyle={s.choice} onClick={startOver} />
      </>
    );
  }

  return (
    <main style={brandVars} {...stylex.props(s.stage)}>
      <div {...stylex.props(s.layout)}>
        <section aria-label="Card reader" {...stylex.props(s.reader)}>
          <div {...stylex.props(s.bezel)}>
            <div {...stylex.props(s.screen)}>
              <div key={step === 'reading' ? 'card' : step} {...stylex.props(s.view)}>
                {view}
              </div>
            </div>
          </div>
          <span {...stylex.props(s.slot)} />
        </section>
        <Receipt tip={step === 'custom' && entry > 0 ? entry : tip} people={people} paid={paid} isPrinting={isPrinting} />
      </div>
    </main>
  );
}
`;export{e as default};