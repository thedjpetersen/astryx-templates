var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Alderbank, Banking Home with Spend Insights: the balance, what is left for the
 * month, and every payment behind it.
 *
 * Frame: green top (account, balance, two actions) | the month as a ring with its
 * five categories beside it | payments by day | sheets for an account, a payment
 * and moving money.
 *
 * The ring is a filter and a sum. Picking a category fills the middle with its
 * total and leaves only its payments below. Changing a payment's category, or
 * leaving it out, changes the slices, what is left and the comparison with June.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, one leaf green, and five category colors that are always
 * next to a name. The top stays green in both schemes.
 *
 * Fixture policy: fixed on Friday, July 17. Amounts are in cents.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftRightIcon,
  BusIcon,
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowDownIcon,
  ReceiptTextIcon,
  ShoppingBagIcon,
  ShoppingBasketIcon,
  SnowflakeIcon,
  UtensilsIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type Category = 'bills' | 'groceries' | 'dining' | 'shopping' | 'transport';
type AccountId = 'everyday' | 'house' | 'travel' | 'rainy';

const CATEGORIES: {id: Category; name: string; icon: LucideIcon}[] = [
  {id: 'bills', name: 'Bills', icon: ReceiptTextIcon},
  {id: 'groceries', name: 'Groceries', icon: ShoppingBasketIcon},
  {id: 'dining', name: 'Eating out', icon: UtensilsIcon},
  {id: 'shopping', name: 'Shopping', icon: ShoppingBagIcon},
  {id: 'transport', name: 'Transport', icon: BusIcon},
];

/** Cents. */
const BUDGET = 260000;
const JUNE_BY_NOW = 161240;

const ACCOUNTS: {id: AccountId; name: string; number: string; balance: number}[] = [
  {id: 'everyday', name: 'Everyday', number: '1428', balance: 428631},
  {id: 'house', name: 'Shared house', number: '7730', balance: 184022},
  {id: 'travel', name: 'Travel', number: '5519', balance: 243860},
  {id: 'rainy', name: 'Rainy day', number: '0962', balance: 1294087},
];

interface Payment {
  id: number;
  account: AccountId;
  name: string;
  day: string;
  /** Positive is money out. */
  amount: number;
  category: Category | null;
  isLeftOut?: boolean;
}

const START: Payment[] = (
  [
    ['Fern & Rye', 'Today', 1840, 'dining'],
    ['City Transit', 'Today', 290, 'transport'],
    ['Paycheck, Northwind', 'Yesterday', -214000, null],
    ['Orchard Market', 'Yesterday', 6418, 'groceries'],
    ['Maple Books', 'Wednesday, July 15', 3125, 'shopping'],
    ['Corner Taqueria', 'Wednesday, July 15', 2275, 'dining'],
    ['Pine Pharmacy', 'Tuesday, July 14', 1260, 'shopping'],
    ['Volt Charging', 'Tuesday, July 14', 2410, 'transport'],
    ['Orchard Market', 'Monday, July 13', 8842, 'groceries'],
    ['Salt & Stone', 'Sunday, July 12', 9620, 'dining'],
    ['Thistle Home', 'Saturday, July 11', 14800, 'shopping'],
    ['Noodle Bar', 'Saturday, July 11', 4190, 'dining'],
    ['Harbor Fuel', 'Thursday, July 9', 5235, 'transport'],
    ['Orchard Market', 'Thursday, July 9', 7105, 'groceries'],
    ['Juno Clothing', 'Tuesday, July 7', 11250, 'shopping'],
    ['Lumen Cinema', 'Tuesday, July 7', 3150, 'dining'],
    ['Halewood Energy', 'Sunday, July 5', 11840, 'bills'],
    ['Brightline Internet', 'Sunday, July 5', 6500, 'bills'],
    ['Orchard Market', 'Friday, July 3', 10377, 'groceries'],
    ['Regional Rail', 'Friday, July 3', 3850, 'transport'],
    ['Moss Insurance', 'Thursday, July 2', 14230, 'bills'],
    ['Pebble Mobile', 'Wednesday, July 1', 4800, 'bills'],
  ] as [string, string, number, Category | null][]
).map(([name, day, amount, category], i) => ({
  id: i + 1,
  account: 'everyday',
  name,
  day,
  amount,
  category,
}));

const OTHERS: Payment[] = [
  {
    id: 101,
    account: 'house',
    name: 'From Sam',
    day: 'Wednesday, July 15',
    amount: -60000,
    category: null,
  },
  {
    id: 102,
    account: 'house',
    name: 'Halewood Homes, rent',
    day: 'Wednesday, July 1',
    amount: 245000,
    category: 'bills',
  },
  {
    id: 103,
    account: 'travel',
    name: 'Tidewater Ferries',
    day: 'Saturday, July 11',
    amount: 8600,
    category: 'transport',
  },
  {
    id: 104,
    account: 'travel',
    name: 'From Everyday',
    day: 'Wednesday, July 1',
    amount: -20000,
    category: null,
  },
  {
    id: 105,
    account: 'rainy',
    name: 'Interest',
    day: 'Tuesday, June 30',
    amount: -3712,
    category: null,
  },
];

function money(cents: number, isHidden: boolean): string {
  const text = \`$\${(Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2})}\`;
  return isHidden ? text.replace(/\\d/g, '•') : text;
}

function whole(cents: number, isHidden: boolean): string {
  const text = \`$\${Math.round(Math.abs(cents) / 100).toLocaleString('en-US')}\`;
  return isHidden ? text.replace(/\\d/g, '•') : text;
}

// ============= RING =============

function SpendRing({
  totals,
  picked,
  onPick,
}: {
  totals: Record<Category, number>;
  picked: Category | null;
  onPick: (category: Category) => void;
}) {
  const sum = Object.values(totals).reduce((all, value) => all + value, 0);
  const radius = 76;
  const around = 2 * Math.PI * radius;
  const gap = 26;
  const shown = CATEGORIES.filter(({id}) => totals[id] > 0);
  const room = around - gap * shown.length;
  let at = gap / 2;
  return (
    <svg viewBox="0 0 184 184" aria-hidden="true" {...stylex.props(s.ringArt)}>
      {shown.map(({id}) => {
        const length = (totals[id] / sum) * room;
        const from = at;
        at += length + gap;
        return (
          <circle
            key={id}
            cx="92"
            cy="92"
            r={radius}
            fill="none"
            stroke={\`var(--\${id})\`}
            strokeWidth={picked === id ? 26 : 21}
            strokeLinecap="round"
            strokeDasharray={\`\${Math.max(0.01, length)} \${around}\`}
            strokeDashoffset={-from}
            transform="rotate(-90 92 92)"
            onClick={() => onPick(id)}
            {...stylex.props(s.slice, picked !== null && picked !== id && s.sliceFade)}
          />
        );
      })}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101412)',
  '--color-background-body': 'light-dark(#EDF2EF, #080A09)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A201D)',
  '--color-accent': 'light-dark(#0F5B46, #7FD8B5)',
  '--color-text-accent': 'light-dark(#0F5B46, #7FD8B5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06251B)',
  '--color-accent-muted': 'light-dark(#E1F0EA, #1B382F)',
  '--hero': 'light-dark(#0F5140, #0B3429)',
  '--hero-line': 'light-dark(#1B6A55, #114538)',
  '--hero-text': '#FFFFFF',
  '--hero-soft': '#BFE3D5',
  '--hero-button': 'light-dark(#1D6B56, #174D3F)',
  '--bills': 'light-dark(#3F6FD1, #7DA5F7)',
  '--groceries': 'light-dark(#2C9A63, #5FCB93)',
  '--dining': 'light-dark(#E2603F, #FF8F70)',
  '--shopping': 'light-dark(#8A57C9, #B992F2)',
  '--transport': 'light-dark(#DB9A12, #F2BE4B)',
} as CSSProperties;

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
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(6px, env(safe-area-inset-top))',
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
  grow: {flexGrow: 1, minWidth: 0},
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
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
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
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
});

const s = stylex.create({
  hero: {
    position: 'relative',
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlockEnd: '46px',
    backgroundColor: 'var(--hero)',
    color: 'var(--hero-text)',
    overflow: 'hidden',
  },
  leaf: {position: 'absolute', insetBlockStart: '-46px', insetInlineEnd: '-128px', width: '300px'},
  account: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '44px',
    fontSize: '16px',
    fontWeight: 600,
    outlineColor: 'var(--hero-text)',
  },
  onHero: {color: 'var(--hero-text)'},
  balance: {
    margin: 0,
    marginBlockStart: '10px',
    fontSize: '44px',
    lineHeight: '52px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    color: 'var(--hero-text)',
    fontVariantNumeric: 'tabular-nums',
  },
  soft: {margin: 0, fontSize: '14px', lineHeight: '20px', color: 'var(--hero-soft)'},
  actions: {position: 'relative', display: 'flex', gap: '10px', marginBlockStart: '18px'},
  action: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--hero-button)',
    fontSize: '15px',
    fontWeight: 600,
    outlineColor: 'var(--hero-text)',
  },
  actionOn: {backgroundColor: 'var(--hero-text)', color: 'var(--on-white)'},
  content: {
    position: 'relative',
    marginInline: '-20px',
    marginBlockStart: '-26px',
    paddingInline: '20px',
    paddingBlockStart: '24px',
    borderStartStartRadius: '26px',
    borderStartEndRadius: '26px',
    backgroundColor: 'var(--canvas)',
  },
  month: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 172px) minmax(148px, 1fr)',
    alignItems: 'center',
    gap: '14px',
    marginBlockStart: '14px',
  },
  ring: {position: 'relative'},
  ringArt: {display: 'block', width: '100%', overflow: 'visible'},
  slice: {
    cursor: 'pointer',
    transitionProperty: 'stroke-dasharray, stroke-dashoffset, stroke-width, opacity',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  sliceFade: {opacity: 0.24},
  middle: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    textAlign: 'center',
  },
  middleFigure: {
    fontSize: '25px',
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  names: {display: 'flex', flexDirection: 'column'},
  name: {
    display: 'grid',
    gridTemplateColumns: '10px 1fr auto',
    alignItems: 'center',
    gap: '8px',
    minHeight: '44px',
    marginInline: '-8px',
    paddingInline: '8px',
    borderRadius: '12px',
    fontSize: '15px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  nameOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 700},
  dot: {width: '10px', height: '10px', borderRadius: '5px'},
  section: {marginBlockStart: '26px'},
  sectionTop: {display: 'flex', alignItems: 'center', minHeight: '44px'},
  textButton: {height: '44px', marginInlineEnd: '-12px'},
  day: {
    margin: 0,
    paddingBlock: '14px 2px',
    fontSize: '14px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  payment: {
    display: 'grid',
    gridTemplateColumns: '42px 1fr auto',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '62px',
    borderRadius: '12px',
  },
  mark: {
    display: 'grid',
    placeItems: 'center',
    width: '42px',
    height: '42px',
    borderRadius: '14px',
  },
  amount: {
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  moneyIn: {color: 'var(--color-text-accent)'},
  left: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '60px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  bigAmount: {
    fontSize: '36px',
    lineHeight: '42px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  picks: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  pick: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    height: '50px',
    paddingInline: '14px',
    borderRadius: '16px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontSize: '15px',
    fontWeight: 600,
  },
  empty: {paddingBlock: '24px'},
});

function tint(category: Category | null): CSSProperties {
  const color = category ? \`var(--\${category})\` : 'var(--color-accent)';
  return {
    color,
    backgroundColor: \`color-mix(in oklab, \${color} 15%, transparent)\`,
  };
}

// ============= PAGE =============

export default function MobileBankingHomeInsights() {
  const [payments, setPayments] = useState([...START, ...OTHERS]);
  const [balances, setBalances] = useState<Record<AccountId, number>>(
    () =>
      Object.fromEntries(ACCOUNTS.map(each => [each.id, each.balance])) as Record<
        AccountId,
        number
      >,
  );
  const [accountId, setAccountId] = useState<AccountId>('everyday');
  const [picked, setPicked] = useState<Category | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [isFrozen, setIsFrozen] = useState(false);
  const [sheet, setSheet] = useState<'accounts' | 'payment' | 'move' | null>(null);
  const [openId, setOpenId] = useState(1);
  const [target, setTarget] = useState<AccountId>('travel');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const account = ACCOUNTS.find(each => each.id === accountId)!;
  const own = payments.filter(each => each.account === accountId);
  const spending = own.filter(each => each.amount > 0 && each.category && !each.isLeftOut);
  const totals = Object.fromEntries(
    CATEGORIES.map(({id}) => [
      id,
      spending.filter(each => each.category === id).reduce((sum, each) => sum + each.amount, 0),
    ]),
  ) as Record<Category, number>;
  const spent = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const left = BUDGET - spent;
  const againstJune = spent - JUNE_BY_NOW;
  const shown = picked ? own.filter(each => each.category === picked) : own;
  const days = [...new Set(shown.map(each => each.day))];
  const opened = payments.find(each => each.id === openId)!;
  const pickedName = CATEGORIES.find(each => each.id === picked)?.name;
  const hasMonth = accountId === 'everyday';

  const patch = (more: Partial<Payment>) =>
    setPayments(all => all.map(each => (each.id === openId ? {...each, ...more} : each)));
  const choose = (id: Category) => setPicked(now => (now === id ? null : id));

  const submit = () => {
    const cents = Math.round(Number(amount.replace(/[$,]/g, '')) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      setError('Enter an amount');
      return;
    }
    if (cents > balances[accountId]) {
      setError(\`\${account.name} has \${money(balances[accountId], isHidden)}\`);
      return;
    }
    const to = ACCOUNTS.find(each => each.id === target)!;
    const id = Math.max(...payments.map(each => each.id)) + 1;
    setBalances(all => ({
      ...all,
      [accountId]: all[accountId] - cents,
      [target]: all[target] + cents,
    }));
    setPayments(all => [
      {id, account: accountId, name: \`To \${to.name}\`, day: 'Today', amount: cents, category: null},
      {
        id: id + 1,
        account: target,
        name: \`From \${account.name}\`,
        day: 'Today',
        amount: -cents,
        category: null,
      },
      ...all,
    ]);
    setPicked(null);
    setAmount('');
    setSheet(null);
  };

  return (
    <div
      {...stylex.props(shell.page)}
      style={{...PALETTE, '--on-white': '#0B3429'} as CSSProperties}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.hero)}>
            <svg viewBox="0 0 300 300" aria-hidden="true" {...stylex.props(s.leaf)}>
              <g fill="none" stroke="var(--hero-line)" strokeWidth="2.5" strokeLinecap="round">
                <path d="M40 262C20 130 110 30 268 28C276 180 180 280 40 262Z" />
                <path d="M40 262L268 28M92 209L96 118M92 209L186 216M140 159L148 74M140 159L230 160M186 112L196 46M186 112L256 108" />
              </g>
            </svg>
            <div {...stylex.props(shell.header)} style={{paddingInline: 0, marginInlineEnd: -10}}>
              <div {...stylex.props(shell.grow)}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setSheet('accounts')}
                  {...stylex.props(shell.tap, s.account)}>
                  {account.name}
                  <Icon icon={ChevronDownIcon} size="sm" />
                </button>
              </div>
              <IconButton
                label={isHidden ? 'Show amounts' : 'Hide amounts'}
                variant="ghost"
                icon={<Icon icon={isHidden ? EyeOffIcon : EyeIcon} size="md" />}
                onClick={() => setIsHidden(now => !now)}
                xstyle={[shell.round, s.onHero]}
              />
            </div>
            <Heading level={1} xstyle={s.balance}>
              {money(balances[accountId], isHidden)}
            </Heading>
            <p {...stylex.props(s.soft)}>
              {isFrozen ? 'Card frozen. ' : ''}Account ending {account.number}
            </p>
            <div {...stylex.props(s.actions)}>
              <button
                type="button"
                onClick={() => {
                  setTarget(accountId === 'travel' ? 'everyday' : 'travel');
                  setError(null);
                  setSheet('move');
                }}
                {...stylex.props(shell.tap, s.action)}>
                <Icon icon={ArrowLeftRightIcon} size="sm" />
                Move money
              </button>
              <button
                type="button"
                aria-pressed={isFrozen}
                onClick={() => setIsFrozen(now => !now)}
                {...stylex.props(shell.tap, s.action, isFrozen && s.actionOn)}>
                <Icon icon={SnowflakeIcon} size="sm" />
                {isFrozen ? 'Unfreeze' : 'Freeze card'}
              </button>
            </div>
          </div>

          <div {...stylex.props(s.content)}>
            {hasMonth && (
              <section>
                <Heading level={2} xstyle={shell.h2}>
                  {left >= 0
                    ? \`\${whole(left, isHidden)} left for July\`
                    : \`\${whole(left, isHidden)} over for July\`}
                </Heading>
                <p aria-live="polite" {...stylex.props(shell.note)}>
                  {againstJune < 0
                    ? \`You’ve spent \${whole(againstJune, isHidden)} less than by this time in June.\`
                    : \`You’ve spent \${whole(againstJune, isHidden)} more than by this time in June.\`}
                </p>
                <div {...stylex.props(s.month)}>
                  <div {...stylex.props(s.ring)}>
                    <SpendRing totals={totals} picked={picked} onPick={choose} />
                    <div {...stylex.props(s.middle)}>
                      <span {...stylex.props(s.middleFigure)}>
                        {whole(picked ? totals[picked] : spent, isHidden)}
                      </span>
                      <span {...stylex.props(shell.note)}>{pickedName ?? 'spent'}</span>
                    </div>
                  </div>
                  <div role="group" aria-label="Show a category" {...stylex.props(s.names)}>
                    {CATEGORIES.map(({id, name}) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={picked === id}
                        onClick={() => choose(id)}
                        {...stylex.props(shell.tap, s.name, picked === id && s.nameOn)}>
                        <span {...stylex.props(s.dot)} style={{backgroundColor: \`var(--\${id})\`}} />
                        <span>{name}</span>
                        <span>{whole(totals[id], isHidden)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            <section {...stylex.props(hasMonth && s.section)}>
              <div {...stylex.props(s.sectionTop)}>
                <div {...stylex.props(shell.grow)}>
                  <Heading level={2} xstyle={shell.h2}>
                    {pickedName ?? 'Payments'}
                  </Heading>
                </div>
                {picked && (
                  <Button
                    label="Show all"
                    variant="ghost"
                    xstyle={s.textButton}
                    onClick={() => setPicked(null)}
                  />
                )}
              </div>
              {shown.length === 0 && (
                <p {...stylex.props(shell.note, s.empty)}>
                  No payments in {pickedName?.toLowerCase()} this month.
                </p>
              )}
              {days.map(day => (
                <div key={day}>
                  <h3 {...stylex.props(s.day)}>{day}</h3>
                  {shown
                    .filter(each => each.day === day)
                    .map(each => {
                      const category = CATEGORIES.find(one => one.id === each.category);
                      return (
                        <button
                          key={each.id}
                          type="button"
                          onClick={() => {
                            setOpenId(each.id);
                            setSheet('payment');
                          }}
                          {...stylex.props(shell.tap, s.payment)}>
                          <span {...stylex.props(s.mark)} style={tint(each.category)}>
                            <Icon
                              icon={
                                category?.icon ??
                                (each.amount < 0 ? ArrowDownIcon : ArrowLeftRightIcon)
                              }
                              size="md"
                            />
                          </span>
                          <span style={{minWidth: 0}}>
                            <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                            <span {...stylex.props(shell.note)}>
                              {each.isLeftOut
                                ? 'Not in your budget'
                                : (category?.name ?? (each.amount < 0 ? 'Money in' : 'Moved'))}
                            </span>
                          </span>
                          <span
                            {...stylex.props(
                              s.amount,
                              each.amount < 0 && s.moneyIn,
                              each.isLeftOut && s.left,
                            )}>
                            {each.amount < 0 ? '+' : ''}
                            {money(each.amount, isHidden)}
                          </span>
                        </button>
                      );
                    })}
                </div>
              ))}
            </section>
          </div>
        </main>
      </div>

      <BottomSheet
        isOpen={sheet === 'accounts'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Accounts"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              {money(
                Object.values(balances).reduce((sum, each) => sum + each, 0),
                isHidden,
              )}{' '}
              in all
            </Heading>
            {ACCOUNTS.map(each => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each.id === accountId}
                onClick={() => {
                  setAccountId(each.id);
                  setPicked(null);
                  setSheet(null);
                }}
                {...stylex.props(shell.tap, s.option)}>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.strong)}>{each.name}</span>
                  <span {...stylex.props(shell.note)} style={{display: 'block'}}>
                    Ending {each.number}
                  </span>
                </span>
                <span {...stylex.props(s.amount)}>{money(balances[each.id], isHidden)}</span>
                <span style={{width: 20, color: 'var(--color-text-accent)'}}>
                  {each.id === accountId && <Icon icon={CheckIcon} size="md" />}
                </span>
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'payment'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Payment"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              {opened.name}
            </Heading>
            <div {...stylex.props(s.bigAmount)}>
              {opened.amount < 0 ? '+' : ''}
              {money(opened.amount, isHidden)}
            </div>
            <p {...stylex.props(shell.note)}>{opened.day}</p>
          </div>
          {opened.category ? (
            <>
              <div role="group" aria-label="Category" {...stylex.props(s.picks)}>
                {CATEGORIES.map(({id, name, icon}) => {
                  const isOn = opened.category === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() => patch({category: id})}
                      {...stylex.props(shell.tap, s.pick)}
                      style={isOn ? {...tint(id), borderColor: \`var(--\${id})\`} : undefined}>
                      <Icon icon={icon} size="sm" />
                      <span style={{color: 'var(--color-text-primary)'}}>{name}</span>
                    </button>
                  );
                })}
              </div>
              <Switch
                label="Count it in my budget"
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
                value={!opened.isLeftOut}
                onChange={isOn => patch({isLeftOut: !isOn})}
              />
            </>
          ) : (
            <p {...stylex.props(shell.body)}>
              {opened.amount < 0
                ? 'Money in doesn’t count toward your budget.'
                : 'Money you move between accounts doesn’t count as spending.'}
            </p>
          )}
          <Button
            label="Done"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => setSheet(null)}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'move'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Move money"
        height="hug"
        padding={5}
        style={SHEET}>
        <form
          {...stylex.props(shell.sheetBody)}
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              Move money from {account.name}
            </Heading>
            <p {...stylex.props(shell.note)}>{money(balances[accountId], isHidden)} available</p>
          </div>
          <Selector
            label="To"
            size="lg"
            value={target}
            onChange={(value: string) => setTarget(value as AccountId)}
            options={ACCOUNTS.filter(each => each.id !== accountId).map(each => ({
              value: each.id as string,
              label: each.name,
            }))}
          />
          <TextInput
            label="Amount"
            size="lg"
            placeholder="$0.00"
            value={amount}
            onChange={value => {
              setAmount(value);
              setError(null);
            }}
            status={error ? {type: 'error', message: error} : undefined}
          />
          <Button label="Move it" type="submit" variant="primary" width="100%" xstyle={shell.cta} />
        </form>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};