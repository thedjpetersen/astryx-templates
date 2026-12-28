var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Zinnia Pay: sending money, with the people you pay as the petals of a flower.
 *
 * Frame: home (balance in the middle, people around it, activity below) | pay
 * (the amount in the middle, a petal per person, keypad in the thumb zone) | a
 * receipt sheet to check it | the finished flower.
 *
 * The amount is typed once and every petal shows its share. Tapping a petal puts
 * the keypad on that share, the others take up the difference, and the cents
 * always add up. Sending lowers the balance and adds the payment to the activity.
 *
 * Responsive contract: one 430px column at every width, full height. The flower
 * takes the height that is left over, so the keypad is always whole.
 *
 * Color policy: tokens, one zinnia pink, and eight petal colors that carry the
 * same dark ink in both schemes.
 *
 * Fixture policy: amounts in cents, fixed people and payments.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronLeftIcon, DeleteIcon, PencilLineIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

interface Person {
  id: string;
  name: string;
  full: string;
  /** Which petal color. */
  color: number;
}

const PEOPLE: Person[] = [
  {id: 'maya', name: 'Maya', full: 'Maya Lindqvist', color: 0},
  {id: 'theo', name: 'Theo', full: 'Theo Marsh', color: 1},
  {id: 'noor', name: 'Noor', full: 'Noor El-Amin', color: 2},
  {id: 'jonah', name: 'Jonah', full: 'Jonah Reyes', color: 3},
  {id: 'priya', name: 'Priya', full: 'Priya Raman', color: 4},
  {id: 'sam', name: 'Sam', full: 'Sam Whitlock', color: 5},
  {id: 'lena', name: 'Lena', full: 'Lena Okafor', color: 6},
  {id: 'alex', name: 'Alexandrina', full: 'Alexandrina Konstantinopoulou', color: 7},
];

interface Entry {
  id: number;
  who: string[];
  note: string;
  day: string;
  /** Cents. Positive is money in. */
  amount: number;
  isAsk?: boolean;
}

const ACTIVITY: Entry[] = [
  {id: 8, who: ['maya'], note: 'Dinner at Lucia', day: 'yesterday', amount: -4200},
  {id: 7, who: ['theo'], note: 'Groceries', day: 'yesterday', amount: 9515},
  {id: 6, who: ['jonah'], note: 'Parking', day: 'Monday', amount: -1850},
  {id: 5, who: ['lena'], note: 'August rent', day: 'Saturday', amount: 120000},
  {id: 4, who: ['priya'], note: 'Concert tickets', day: 'August 2', amount: -6490},
  {id: 3, who: ['sam'], note: 'Lunch', day: 'July 30', amount: 2500},
  {id: 2, who: ['noor'], note: 'Birthday flowers', day: 'July 28', amount: -2800},
  {id: 1, who: ['sam'], note: 'Coffee beans', day: 'July 25', amount: -1500},
];

const OPENING = 21085;
const MOST = 999999;
const MAX_PEOPLE = 5;

function money(cents: number): string {
  return \`$\${(Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2})}\`;
}

function short(cents: number): string {
  return cents % 100 === 0 ? \`$\${(cents / 100).toLocaleString('en-US')}\` : money(cents);
}

function names(ids: string[]): string {
  const list = ids.map(id => PEOPLE.find(each => each.id === id)!.name);
  if (list.length < 3) return list.join(' and ');
  return \`\${list.slice(0, -1).join(', ')} and \${list[list.length - 1]}\`;
}

/** Fixed shares first, then the rest evenly. Odd cents go to the first people. */
function split(
  total: number,
  who: string[],
  fixed: Record<string, number>,
): Record<string, number> {
  const shares: Record<string, number> = {};
  let left = total;
  const open = who.filter(id => fixed[id] === undefined);
  for (const id of who) {
    if (fixed[id] === undefined) continue;
    shares[id] = Math.min(fixed[id], left);
    left -= shares[id];
  }
  open.forEach((id, i) => {
    shares[id] = Math.floor(left / open.length) + (i < left % open.length ? 1 : 0);
  });
  return shares;
}

/** What the keypad has typed so far, as cents. */
function toCents(typed: string): number {
  return Math.round(Number(typed || 0) * 100);
}

function type(now: string, key: string): string {
  if (key === 'back') return now.slice(0, -1);
  if (key === '.') return now.includes('.') ? now : \`\${now || '0'}.\`;
  const next = now === '0' ? key : now + key;
  if (/\\.\\d{3}/.test(next) || toCents(next) > MOST) return now;
  return next;
}

// ============= FLOWER =============

interface Petal {
  id: string;
  name: string;
  detail?: string;
  color: number | null;
  isOn?: boolean;
  /** An empty place, there to complete the flower. */
  isBlank?: boolean;
  label: string;
}

const PETAL = 'M0 -44C-54 -78 -72 -175 0 -175C72 -175 54 -78 0 -44Z';
const SLIM = 'M0 -40C-38 -76 -58 -174 0 -174C58 -174 38 -76 0 -40Z';

function Flower({
  petals,
  heading,
  caption,
  size,
  isBlooming,
  onPetal,
}: {
  petals: Petal[];
  heading: string;
  caption: string;
  size: number;
  isBlooming?: boolean;
  onPetal?: (id: string) => void;
}) {
  const isMany = petals.length > 5;
  const press = (event: KeyboardEvent, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onPetal?.(id);
  };
  return (
    <svg viewBox="0 0 360 360" {...stylex.props(s.flower)}>
      <g transform="translate(180 180)">
        {petals.map((petal, i) => {
          const turn = (360 / petals.length) * i;
          const angle = ((turn - 90) * Math.PI) / 180;
          const reach = isMany ? 124 : 126;
          const ink = petal.color === null ? 'var(--color-text-accent)' : 'var(--petal-ink)';
          const isTap = onPetal !== undefined && !petal.isBlank;
          return (
            <g
              key={petal.id}
              role={isTap ? 'button' : undefined}
              tabIndex={isTap ? 0 : undefined}
              aria-hidden={petal.isBlank}
              aria-label={petal.label}
              aria-pressed={petal.isOn}
              onClick={() => isTap && onPetal(petal.id)}
              onKeyDown={event => press(event, petal.id)}
              {...stylex.props(s.petal, isTap && s.petalTap, isBlooming && s.petalBloom)}
              style={isBlooming ? {animationDelay: \`\${i * 90}ms\`} : undefined}>
              <path
                d={isMany ? SLIM : PETAL}
                transform={\`rotate(\${turn})\`}
                fill={
                  petal.color === null ? 'var(--color-accent-muted)' : \`var(--petal-\${petal.color})\`
                }
                opacity={petal.isBlank ? 0.45 : 1}
                stroke={petal.isOn ? 'var(--color-text-primary)' : 'var(--canvas)'}
                strokeWidth={petal.isOn ? 4 : 3}
              />
              <text
                x={Math.cos(angle) * reach}
                y={Math.sin(angle) * reach + (petal.detail ? -3 : 5)}
                fill={ink}
                {...stylex.props(s.petalName)}>
                {petal.name}
              </text>
              {petal.detail && (
                <text
                  x={Math.cos(angle) * reach}
                  y={Math.sin(angle) * reach + 17}
                  fill={ink}
                  {...stylex.props(s.petalShare)}>
                  {petal.detail}
                </text>
              )}
            </g>
          );
        })}
        <circle r="79" fill="var(--color-accent)" stroke="var(--canvas)" strokeWidth="5" />
        {isBlooming ? (
          <path
            d="M-26 2L-8 20L28 -18"
            fill="none"
            stroke="var(--color-on-accent)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <>
            <text
              y={caption ? 8 : 12}
              fill="var(--color-on-accent)"
              {...stylex.props(s.center)}
              style={{fontSize: size}}>
              {heading}
            </text>
            {caption && (
              <text y="32" fill="var(--color-on-accent)" {...stylex.props(s.centerNote)}>
                {caption}
              </text>
            )}
          </>
        )}
      </g>
    </svg>
  );
}

function Face({person}: {person: Person}) {
  return (
    <span {...stylex.props(s.face)} style={{backgroundColor: \`var(--petal-\${person.color})\`}}>
      {person.full
        .split(' ')
        .map(word => word[0])
        .join('')}
    </span>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #18111A)',
  '--color-background-body': 'light-dark(#F5EAF0, #0D090E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #251B28)',
  '--color-accent': 'light-dark(#A81B57, #FFB1CF)',
  '--color-text-accent': 'light-dark(#A81B57, #FFB1CF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3F0A22)',
  '--color-accent-muted': 'light-dark(#FBE8F0, #3B2233)',
  '--track': 'light-dark(#F4E9EF, #0C080D)',
  '--key': 'light-dark(#F8F1F5, #261C29)',
  '--petal-ink': '#33101F',
  '--petal-0': 'light-dark(#FF9DB8, #F08BA8)',
  '--petal-1': 'light-dark(#FFB68A, #F0A577)',
  '--petal-2': 'light-dark(#FFD773, #EDC45F)',
  '--petal-3': 'light-dark(#DDB1F5, #CC9DE8)',
  '--petal-4': 'light-dark(#FF9C8F, #F08B7E)',
  '--petal-5': 'light-dark(#C4E39B, #AED184)',
  '--petal-6': 'light-dark(#F6ABDD, #E697CB)',
  '--petal-7': 'light-dark(#A9D0F7, #92BDE8)',
  '--paper': 'light-dark(#FBF4F7, #2A1F2D)',
} as CSSProperties;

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
  bar: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'env(safe-area-inset-top)',
  },
  scroll: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  body: {margin: 0, fontSize: '15px', lineHeight: '22px', textWrap: 'pretty'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  block: {display: 'block'},
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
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
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  mid: {height: '44px', fontSize: '15px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  flower: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  petal: {
    outlineStyle: 'none',
    transitionProperty: 'opacity',
    transitionDuration: '160ms',
  },
  petalTap: {
    cursor: 'pointer',
    opacity: {default: 1, ':active': 0.75},
    filter: {default: 'none', ':focus-visible': 'brightness(0.88)'},
  },
  petalBloom: {
    animationName: stylex.keyframes({
      from: {transform: 'scale(0.2) rotate(-50deg)', opacity: 0},
    }),
    animationDuration: {default: '620ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(0.2, 1.3, 0.4, 1)',
    animationFillMode: 'backwards',
  },
  petalName: {fontSize: '16px', fontWeight: 700, textAnchor: 'middle'},
  petalShare: {
    fontSize: '15px',
    fontWeight: 500,
    textAnchor: 'middle',
    fontVariantNumeric: 'tabular-nums',
  },
  center: {
    fontWeight: 700,
    letterSpacing: '-0.03em',
    textAnchor: 'middle',
    fontVariantNumeric: 'tabular-nums',
  },
  centerNote: {fontSize: '15px', fontWeight: 500, textAnchor: 'middle'},
  homeFlower: {maxWidth: '360px', marginInline: 'auto', marginBlock: '6px 14px'},
  hint: {textAlign: 'center'},
  section: {marginBlockStart: '26px'},
  entry: {
    display: 'grid',
    gridTemplateColumns: '44px 1fr auto',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '66px',
    borderRadius: '14px',
  },
  face: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    color: 'var(--petal-ink)',
    fontSize: '15px',
    fontWeight: 700,
  },
  amount: {fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  moneyIn: {color: 'var(--color-text-success)'},
  payMain: {flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column'},
  payFlower: {flexGrow: 1, minHeight: '120px', marginInline: '16px', marginBlock: '4px'},
  mode: {width: '200px', height: '44px', backgroundColor: 'var(--track)'},
  under: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInline: '20px',
  },
  noteButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '44px',
    maxWidth: '100%',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  noteOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  keys: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '6px',
    paddingInline: '20px',
    paddingBlockStart: '2px',
  },
  key: {
    display: 'grid',
    placeItems: 'center',
    height: 'clamp(42px, 6.2dvh, 52px)',
    borderRadius: '16px',
    fontSize: '24px',
    fontWeight: 500,
    backgroundColor: {default: 'var(--key)', ':active': 'var(--color-accent-muted)'},
    userSelect: 'none',
  },
  payDock: {
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(16px, env(safe-area-inset-bottom))',
  },
  warn: {marginBlockEnd: '8px', textAlign: 'center', color: 'var(--color-text-error)'},
  receipt: {
    position: 'relative',
    paddingBlock: '20px 30px',
    paddingInline: '20px',
    color: 'inherit',
  },
  paper: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  lines: {position: 'relative', display: 'flex', flexDirection: 'column', gap: '12px'},
  line: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '16px',
    fontSize: '16px',
    lineHeight: '22px',
    fontVariantNumeric: 'tabular-nums',
  },
  totalLine: {
    paddingBlockStart: '12px',
    borderBlockStartWidth: '2px',
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--color-border-emphasized)',
    fontSize: '19px',
    fontWeight: 700,
  },
  speeds: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  speed: {
    minHeight: '66px',
    paddingBlock: '10px',
    paddingInline: '14px',
    borderRadius: '18px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  speedOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-muted)'},
  done: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    paddingInline: '28px',
    textAlign: 'center',
  },
  doneFlower: {width: '300px', height: '300px', marginBlockEnd: '20px'},
  tick: {width: '24px', color: 'var(--color-text-accent)'},
  list: {minHeight: '300px'},
});

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

// ============= PAGE =============

export default function MobileP2PPaymentFlow() {
  const [screen, setScreen] = useState<'home' | 'pay' | 'done'>('home');
  const [activity, setActivity] = useState(ACTIVITY);
  const [mode, setMode] = useState<'pay' | 'ask'>('pay');
  const [who, setWho] = useState<string[]>(['maya']);
  const [typed, setTyped] = useState('');
  const [fixed, setFixed] = useState<Record<string, number>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const [shareTyped, setShareTyped] = useState('');
  const [note, setNote] = useState('');
  const [isInstant, setIsInstant] = useState(true);
  const [sheet, setSheet] = useState<'people' | 'note' | 'review' | null>(null);
  const [search, setSearch] = useState('');

  const balance = activity.reduce((sum, each) => sum + (each.isAsk ? 0 : each.amount), OPENING);
  const total = toCents(typed);
  const shares = split(total, who, fixed);
  const isPay = mode === 'pay';
  const fee = isPay && isInstant ? Math.max(25, Math.round(total * 0.015)) : 0;
  const isShort = isPay && total + fee > balance;
  const focused = PEOPLE.find(each => each.id === focus);
  const found = PEOPLE.filter(each =>
    each.full.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const start = (ids: string[], cents = 0, about = '') => {
    setWho(ids);
    setTyped(cents ? String(cents / 100) : '');
    setNote(about);
    setFixed({});
    setFocus(null);
    setMode('pay');
    setScreen('pay');
  };

  const press = (key: string) => {
    if (!focus) {
      setTyped(now => type(now, key));
      return;
    }
    const next = type(shareTyped, key);
    const cents = Math.min(total, toCents(next));
    setShareTyped(toCents(next) > total ? String(total / 100) : next);
    setFixed(now => {
      const all = {...now, [focus]: cents};
      // Someone has to take up the difference, so the oldest other share is freed.
      if (who.every(id => all[id] !== undefined)) {
        const other = who.find(id => id !== focus);
        if (other) delete all[other];
      }
      return all;
    });
  };

  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    if (screen !== 'pay' || sheet) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey) return;
      if (/^[0-9.]$/.test(event.key)) pressRef.current(event.key);
      if (event.key === 'Backspace') pressRef.current('back');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, sheet]);

  const toggle = (id: string) => {
    if (who.includes(id)) {
      if (who.length === 1) return;
      setWho(who.filter(each => each !== id));
      setFocus(null);
    } else if (who.length < MAX_PEOPLE) setWho([...who, id]);
    setFixed({});
  };

  const send = () => {
    setActivity(now => [
      {
        id: now.length + 1,
        who,
        note: note.trim() || (isPay ? 'Payment' : 'Request'),
        day: 'just now',
        amount: isPay ? -(total + fee) : total,
        isAsk: !isPay,
      },
      ...now,
    ]);
    setSheet(null);
    setScreen('done');
  };

  const homePetals: Petal[] = [
    ...PEOPLE.slice(0, 7).map(each => ({
      id: each.id,
      name: each.name,
      color: each.color,
      label: \`Pay \${each.full}\`,
    })),
    {id: 'more', name: 'More', color: null, label: 'Pay someone else'},
  ];
  const payPetals: Petal[] = [
    ...who.map(id => {
      const person = PEOPLE.find(each => each.id === id)!;
      return {
        id,
        name: person.name,
        color: person.color,
        detail: who.length > 1 ? short(shares[id]) : undefined,
        isOn: focus === id,
        label:
          who.length > 1
            ? \`\${person.name}, \${money(shares[id])}. Change this share\`
            : \`\${person.name}. Change who gets this\`,
      };
    }),
    ...(who.length < MAX_PEOPLE
      ? [
          {
            id: 'add',
            name: who.length > 1 ? 'Add' : 'Split it',
            color: null,
            label: 'Add someone to split with',
          },
        ]
      : []),
    ...Array.from({length: Math.max(0, MAX_PEOPLE - who.length - 1)}, (_, i) => ({
      id: \`blank-\${i}\`,
      name: '',
      color: null,
      isBlank: true,
      label: '',
    })),
  ];
  const typedText = \`$\${typed === '' ? '0' : typed.replace(/^\\d+/, digits => Number(digits).toLocaleString('en-US'))}\`;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        {screen === 'home' && (
          <main {...stylex.props(shell.scroll)}>
            <div {...stylex.props(shell.bar)} style={{paddingInline: 0}}>
              <svg width="32" height="32" viewBox="-16 -16 32 32" aria-hidden="true">
                {[0, 72, 144, 216, 288].map((turn, i) => (
                  <path
                    key={turn}
                    d="M0 -3C-8 -6 -8 -15 0 -15.500C8 -15 8 -6 0 -3Z"
                    transform={\`rotate(\${turn})\`}
                    fill={\`var(--petal-\${i})\`}
                  />
                ))}
                <circle r="4.500" fill="var(--color-accent)" />
              </svg>
              <Heading level={1} xstyle={shell.brand}>
                Zinnia
              </Heading>
            </div>
            <div {...stylex.props(s.homeFlower)}>
              <Flower
                petals={homePetals}
                heading={money(balance)}
                caption="to spend"
                size={27}
                onPetal={id => {
                  if (id !== 'more') {
                    start([id]);
                    return;
                  }
                  setSearch('');
                  setSheet('people');
                }}
              />
            </div>
            <p {...stylex.props(shell.note, s.hint)}>Tap someone to pay or ask them.</p>

            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                Activity
              </Heading>
              {activity.map(entry => (
                <button
                  key={entry.id}
                  type="button"
                  aria-label={\`\${names(entry.who)}, \${entry.note}, \${entry.amount < 0 ? 'you paid' : 'you got'} \${money(entry.amount)}. Pay again\`}
                  onClick={() => start(entry.who, Math.abs(entry.amount), entry.note)}
                  {...stylex.props(shell.tap, s.entry)}>
                  <Face person={PEOPLE.find(each => each.id === entry.who[0])!} />
                  <span style={{minWidth: 0}}>
                    <span {...stylex.props(shell.strong, shell.clip)}>{names(entry.who)}</span>
                    <span {...stylex.props(shell.note, shell.clip)}>
                      {entry.note}, {entry.day}
                    </span>
                  </span>
                  <span {...stylex.props(s.amount, entry.amount > 0 && !entry.isAsk && s.moneyIn)}>
                    {entry.isAsk ? 'Asked ' : entry.amount > 0 ? '+' : ''}
                    {money(entry.amount)}
                  </span>
                </button>
              ))}
            </section>
          </main>
        )}

        {screen === 'pay' && (
          <>
            <header {...stylex.props(shell.bar)} style={{paddingInlineStart: 8}}>
              <IconButton
                label="Back"
                variant="ghost"
                icon={<Icon icon={ChevronLeftIcon} size="lg" />}
                onClick={() => setScreen('home')}
                xstyle={shell.round}
              />
              <div
                {...stylex.props(shell.grow)}
                style={{display: 'flex', justifyContent: 'center'}}>
                <SegmentedControl
                  label="Pay or ask"
                  value={mode}
                  onChange={value => setMode(value as 'pay' | 'ask')}
                  layout="fill"
                  size="lg"
                  xstyle={s.mode}>
                  <SegmentedControlItem value="pay" label="Pay" />
                  <SegmentedControlItem value="ask" label="Ask for" />
                </SegmentedControl>
              </div>
              <span style={{width: 44}} />
            </header>
            <main {...stylex.props(s.payMain)}>
              <div {...stylex.props(s.payFlower)}>
                <Flower
                  petals={payPetals}
                  heading={typedText}
                  caption={who.length > 1 ? 'in all' : ''}
                  size={typedText.length > 7 ? 30 : typedText.length > 5 ? 36 : 46}
                  onPetal={id => {
                    if (id === 'add' || who.length === 1) {
                      setSearch('');
                      setSheet('people');
                    } else {
                      setFocus(now => (now === id ? null : id));
                      setShareTyped('');
                    }
                  }}
                />
              </div>
              <div {...stylex.props(s.under)}>
                {focused ? (
                  <>
                    <Button
                      label="Split evenly"
                      variant="ghost"
                      xstyle={shell.mid}
                      onClick={() => {
                        setFixed({});
                        setFocus(null);
                      }}
                    />
                    <Button
                      label={\`Remove \${focused.name}\`}
                      variant="ghost"
                      xstyle={shell.mid}
                      onClick={() => toggle(focused.id)}
                    />
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSheet('note')}
                    {...stylex.props(shell.tap, s.noteButton, note !== '' && s.noteOn)}>
                    <Icon icon={PencilLineIcon} size="sm" />
                    <span {...stylex.props(shell.clip)}>{note || 'What’s it for?'}</span>
                  </button>
                )}
              </div>
              <div
                role="group"
                aria-label={focused ? \`Keypad for \${focused.name}’s share\` : 'Keypad'}
                {...stylex.props(s.keys)}>
                {KEYS.map(key => (
                  <button
                    key={key}
                    type="button"
                    aria-label={key === 'back' ? 'Delete' : key === '.' ? 'Point' : key}
                    onClick={() => press(key)}
                    {...stylex.props(shell.tap, s.key)}>
                    {key === 'back' ? <Icon icon={DeleteIcon} size="lg" /> : key}
                  </button>
                ))}
              </div>
              <div {...stylex.props(s.payDock)}>
                {isShort && total > 0 && (
                  <p role="alert" {...stylex.props(shell.note, s.warn)}>
                    You have {money(balance)}.
                  </p>
                )}
                <Button
                  label={
                    total === 0
                      ? 'Enter an amount'
                      : \`\${isPay ? 'Pay' : 'Ask'} \${who.length > 2 ? \`\${who.length} people\` : names(who)} \${isPay ? '' : 'for '}\${short(total)}\`
                  }
                  variant="primary"
                  width="100%"
                  isDisabled={total === 0 || isShort}
                  xstyle={shell.cta}
                  onClick={() => {
                    setFocus(null);
                    setSheet('review');
                  }}
                />
              </div>
            </main>
          </>
        )}

        {screen === 'done' && (
          <>
            <main {...stylex.props(s.done)}>
              <div {...stylex.props(s.doneFlower)}>
                <Flower
                  isBlooming
                  petals={[...who, ...who, ...who, ...who, ...who]
                    .slice(0, Math.max(5, who.length))
                    .map((id, i) => {
                      const person = PEOPLE.find(each => each.id === id)!;
                      return {
                        id: \`\${id}-\${i}\`,
                        name: i < who.length ? person.name : '',
                        color: who.length > 1 ? person.color : (person.color + i) % 8,
                        label: '',
                      };
                    })}
                  heading=""
                  caption=""
                  size={30}
                />
              </div>
              <Heading level={1} xstyle={shell.h1}>
                {isPay
                  ? \`\${short(total)} is on its way to \${names(who)}\`
                  : \`You asked \${names(who)} for \${short(total)}\`}
              </Heading>
              <p {...stylex.props(shell.body)}>
                {isPay
                  ? isInstant
                    ? 'It should be there in a minute.'
                    : 'It should be there tomorrow.'
                  : 'We’ll tell you when they pay.'}
              </p>
            </main>
            <div {...stylex.props(s.payDock)}>
              <Button
                label="Done"
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => setScreen('home')}
              />
            </div>
          </>
        )}
      </div>

      <BottomSheet
        isOpen={sheet === 'people'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="People"
        height="tall"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.h2}>
            {screen === 'home' ? 'Who’s it for?' : 'Who’s in?'}
          </Heading>
          <TextInput
            label="Search people"
            isLabelHidden
            size="lg"
            placeholder="Search"
            startIcon={SearchIcon}
            value={search}
            onChange={setSearch}
            hasClear
          />
          <div {...stylex.props(s.list)}>
            {found.map(person => {
              const isIn = screen === 'pay' && who.includes(person.id);
              return (
                <button
                  key={person.id}
                  type="button"
                  aria-pressed={screen === 'pay' ? isIn : undefined}
                  onClick={() => {
                    if (screen === 'pay') {
                      toggle(person.id);
                      return;
                    }
                    setSheet(null);
                    start([person.id]);
                  }}
                  {...stylex.props(shell.tap, s.entry)}>
                  <Face person={person} />
                  <span {...stylex.props(shell.strong, shell.clip)}>{person.full}</span>
                  <span {...stylex.props(s.tick)}>
                    {isIn && <Icon icon={CheckIcon} size="md" />}
                  </span>
                </button>
              );
            })}
            {found.length === 0 && (
              <p {...stylex.props(shell.body)}>Nobody called “{search.trim()}”.</p>
            )}
          </div>
          {screen === 'pay' && (
            <Button
              label="Done"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setSheet(null)}
            />
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'note'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Note"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <form
          {...stylex.props(shell.sheetBody)}
          onSubmit={event => {
            event.preventDefault();
            setSheet(null);
          }}>
          <TextInput
            label="What’s it for?"
            size="lg"
            placeholder="Dinner"
            value={note}
            onChange={value => setNote(value.slice(0, 60))}
          />
          <Button label="Save" type="submit" variant="primary" width="100%" xstyle={shell.cta} />
        </form>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'review'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Check it over"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.h2}>
            {note || (isPay ? 'Payment' : 'Request')}
          </Heading>
          <div {...stylex.props(s.receipt)}>
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              {...stylex.props(s.paper)}>
              <path
                d={\`M0 0H100V94\${Array.from({length: 20}, (_, i) => \`L\${97.5 - i * 5} \${i % 2 ? 94 : 100}\`).join('')}L0 94Z\`}
                fill="var(--paper)"
              />
            </svg>
            <div {...stylex.props(s.lines)}>
              {who.map(id => (
                <div key={id} {...stylex.props(s.line)}>
                  <span {...stylex.props(shell.clip)}>
                    {PEOPLE.find(each => each.id === id)!.full}
                  </span>
                  <span>{money(shares[id])}</span>
                </div>
              ))}
              {isPay && (
                <div {...stylex.props(s.line)}>
                  <span>Fee</span>
                  <span>{fee === 0 ? 'Free' : money(fee)}</span>
                </div>
              )}
              <div {...stylex.props(s.line, s.totalLine)}>
                <span>Total</span>
                <span>{money(total + fee)}</span>
              </div>
            </div>
          </div>
          {isPay && (
            <div role="radiogroup" aria-label="When it arrives" {...stylex.props(s.speeds)}>
              {[true, false].map(each => (
                <button
                  key={String(each)}
                  type="button"
                  role="radio"
                  aria-checked={isInstant === each}
                  onClick={() => setIsInstant(each)}
                  {...stylex.props(shell.tap, s.speed, isInstant === each && s.speedOn)}>
                  <span {...stylex.props(shell.strong, shell.block)}>
                    {each ? 'Now' : 'Tomorrow'}
                  </span>
                  <span {...stylex.props(shell.note)}>
                    {each ? money(Math.max(25, Math.round(total * 0.015))) : 'Free'}
                  </span>
                </button>
              ))}
            </div>
          )}
          <Button
            label={isPay ? \`Send \${money(total + fee)}\` : \`Ask for \${money(total)}\`}
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={send}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};