var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Feastly, Party Headcount: who is coming to dinner, what they can eat, and what
 * that means for the menu and the shopping.
 *
 * Frame: the party | one of three tabs. Guests is the table seen from above and a
 * grid of guests by diet. Menu is six dishes and who can’t eat them. Shopping is
 * amounts for that many plates. Tabs sit at the bottom.
 *
 * Guests are the only thing stored about people. Changing an answer or a diet
 * changes the table, the plates per dish, the warning on the menu, its badge and
 * every amount to buy. Swapping an ingredient changes who can eat the dish and
 * swaps it on the list.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, a tomato red, a wooden table, and one color per diet that
 * always comes with its icon.
 *
 * Fixture policy: twelve guests and six dishes for Saturday, July 18.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {
  CheckIcon,
  LeafIcon,
  MilkOffIcon,
  SendIcon,
  ShoppingBasketIcon,
  SproutIcon,
  UsersIcon,
  UtensilsIcon,
  WheatOffIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type Answer = 'in' | 'maybe' | 'out';
type Diet = 'veggie' | 'vegan' | 'gluten' | 'dairy';
type Contents = 'meat' | 'egg' | 'gluten' | 'dairy';

const DIETS: {id: Diet; name: string; short: string; icon: LucideIcon; avoids: Contents[]}[] = [
  {id: 'veggie', name: 'Vegetarian', short: 'Veggie', icon: LeafIcon, avoids: ['meat']},
  {id: 'vegan', name: 'Vegan', short: 'Vegan', icon: SproutIcon, avoids: ['meat', 'egg', 'dairy']},
  {id: 'gluten', name: 'No gluten', short: 'Gluten', icon: WheatOffIcon, avoids: ['gluten']},
  {id: 'dairy', name: 'No dairy', short: 'Dairy', icon: MilkOffIcon, avoids: ['dairy']},
];

interface Guest {
  id: string;
  name: string;
  answer: Answer;
  diets: Diet[];
  asked?: boolean;
}

/** In seat order: along the top, the right end, back along the bottom, the left end. */
const GUESTS: Guest[] = [
  {id: 'marcus', name: 'Marcus', answer: 'in', diets: []},
  {id: 'lena', name: 'Lena', answer: 'in', diets: ['veggie']},
  {id: 'kenji', name: 'Kenji', answer: 'maybe', diets: ['vegan']},
  {id: 'tom', name: 'Tom', answer: 'in', diets: ['gluten']},
  {id: 'owen', name: 'Owen', answer: 'out', diets: []},
  {id: 'aisha', name: 'Aisha', answer: 'in', diets: ['gluten', 'dairy']},
  {id: 'rosa', name: 'Rosa', answer: 'maybe', diets: ['gluten']},
  {id: 'jonah', name: 'Jonah', answer: 'in', diets: []},
  {id: 'sofia', name: 'Sofia', answer: 'in', diets: ['vegan', 'dairy']},
  {id: 'bea', name: 'Bea', answer: 'maybe', diets: ['dairy']},
  {id: 'ines', name: 'Ines', answer: 'out', diets: ['veggie']},
  {id: 'priya', name: 'Priya', answer: 'in', diets: ['veggie']},
];

type DishId = 'bread' | 'salad' | 'chicken' | 'lasagna' | 'stew' | 'tart';
type Aisle = 'Vegetables and fruit' | 'Fridge' | 'Cupboard';

interface Item {
  name: string;
  aisle: Aisle;
  /** Amount for this many plates. */
  amount: (plates: number) => string;
}

interface Dish {
  id: DishId;
  name: string;
  has: Contents[];
  items: Item[];
  swap?: {label: string; removes: Contents; from: string; to: Item};
}

const each =
  (per: number, unit = '') =>
  (plates: number) => {
    const count = Math.ceil(plates / per);
    const plural = unit.endsWith('ch') ? 'es' : 's';
    return unit ? \`\${count} \${unit}\${count === 1 ? '' : plural}\` : String(count);
  };
const grams = (per: number) => (plates: number) => {
  const total = Math.ceil((plates * per) / 50) * 50;
  return total >= 1000 ? \`\${total / 1000} kg\` : \`\${total} g\`;
};

const DISHES: Dish[] = [
  {
    id: 'bread',
    name: 'Rosemary focaccia',
    has: ['gluten'],
    items: [
      {name: 'Bread flour', aisle: 'Cupboard', amount: grams(60)},
      {name: 'Rosemary', aisle: 'Vegetables and fruit', amount: each(12, 'bunch')},
    ],
    swap: {
      label: 'Gluten-free flour',
      removes: 'gluten',
      from: 'Bread flour',
      to: {name: 'Gluten-free flour', aisle: 'Cupboard', amount: grams(65)},
    },
  },
  {
    id: 'salad',
    name: 'Tomato and feta salad',
    has: ['dairy'],
    items: [
      {name: 'Tomatoes', aisle: 'Vegetables and fruit', amount: grams(120)},
      {name: 'Feta', aisle: 'Fridge', amount: grams(30)},
    ],
    swap: {
      label: 'Olives, not feta',
      removes: 'dairy',
      from: 'Feta',
      to: {name: 'Black olives', aisle: 'Cupboard', amount: grams(25)},
    },
  },
  {
    id: 'chicken',
    name: 'Roast chicken',
    has: ['meat'],
    items: [
      {name: 'Whole chicken', aisle: 'Fridge', amount: each(4)},
      {name: 'Potatoes', aisle: 'Vegetables and fruit', amount: grams(200)},
    ],
  },
  {
    id: 'lasagna',
    name: 'Mushroom lasagna',
    has: ['gluten', 'dairy'],
    items: [
      {name: 'Lasagna sheets', aisle: 'Cupboard', amount: each(6, 'pack')},
      {name: 'Mushrooms', aisle: 'Vegetables and fruit', amount: grams(80)},
      {name: 'Ricotta', aisle: 'Fridge', amount: each(4, 'tub')},
    ],
    swap: {
      label: 'Rice sheets',
      removes: 'gluten',
      from: 'Lasagna sheets',
      to: {name: 'Rice lasagna sheets', aisle: 'Cupboard', amount: each(4, 'pack')},
    },
  },
  {
    id: 'stew',
    name: 'Chickpea stew',
    has: [],
    items: [
      {name: 'Chickpeas', aisle: 'Cupboard', amount: each(3, 'can')},
      {name: 'Spinach', aisle: 'Vegetables and fruit', amount: grams(50)},
    ],
  },
  {
    id: 'tart',
    name: 'Lemon tart',
    has: ['gluten', 'dairy', 'egg'],
    items: [
      {name: 'Lemons', aisle: 'Vegetables and fruit', amount: each(2)},
      {name: 'Shortcrust pastry', aisle: 'Fridge', amount: each(8, 'roll')},
      {name: 'Eggs', aisle: 'Fridge', amount: each(2)},
    ],
    swap: {
      label: 'Almond crust',
      removes: 'gluten',
      from: 'Shortcrust pastry',
      to: {name: 'Ground almonds', aisle: 'Cupboard', amount: grams(30)},
    },
  },
];

const AISLES: Aisle[] = ['Vegetables and fruit', 'Fridge', 'Cupboard'];

function contents(dish: Dish, swaps: DishId[]): Contents[] {
  if (!dish.swap || !swaps.includes(dish.id)) return dish.has;
  return dish.has.filter(what => what !== dish.swap!.removes);
}

function canEat(guest: Guest, has: Contents[]): boolean {
  return !guest.diets.some(diet =>
    DIETS.find(one => one.id === diet)!.avoids.some(what => has.includes(what)),
  );
}

function names(list: string[]): string {
  if (list.length < 3) return list.join(' and ');
  return \`\${list.slice(0, -1).join(', ')} and \${list[list.length - 1]}\`;
}

// ============= TABLE =============

const SEATS: [number, number, 't' | 'r' | 'b' | 'l'][] = [
  [87, 67, 't'],
  [131, 67, 't'],
  [175, 67, 't'],
  [219, 67, 't'],
  [263, 67, 't'],
  [290, 118, 'r'],
  [263, 169, 'b'],
  [219, 169, 'b'],
  [175, 169, 'b'],
  [131, 169, 'b'],
  [87, 169, 'b'],
  [60, 118, 'l'],
];

const CHAIR = {t: [0, -46, 0], r: [46, 0, 90], b: [0, 46, 180], l: [-46, 0, 270]} as const;

function PartyTable({guests, onGuest}: {guests: Guest[]; onGuest: (id: string) => void}) {
  const coming = guests.filter(guest => guest.answer === 'in').length;
  const maybe = guests.filter(guest => guest.answer === 'maybe').length;
  return (
    <svg viewBox="0 0 350 236" {...stylex.props(s.table)}>
      {guests.map((guest, i) => {
        const [x, y, side] = SEATS[i];
        const [dx, dy, turn] = CHAIR[side];
        // An empty chair is pushed in under the table.
        const pull = guest.answer === 'in' ? 1 : guest.answer === 'maybe' ? 0.9 : 0.72;
        return (
          <g
            key={guest.id}
            transform={\`translate(\${x + dx * pull} \${y + dy * pull}) rotate(\${turn})\`}
            opacity={guest.answer === 'out' ? 0.5 : 1}>
            <rect x="-15" y="-9" width="30" height="22" rx="8" fill="var(--chair)" />
            <rect x="-17" y="-12" width="34" height="8" rx="4" fill="var(--chair-back)" />
          </g>
        );
      })}
      <rect x="32" y="40" width="286" height="156" rx="50" fill="var(--wood)" />
      <path
        d="M56 78H294M46 104H304M46 134H304M56 160H294"
        stroke="var(--wood-grain)"
        strokeWidth="1.500"
      />
      <rect x="96" y="96" width="158" height="44" rx="22" fill="var(--wood)" />
      <text x="175" y="115" fill="var(--wood-ink)" {...stylex.props(s.tableText)}>
        {coming} coming
      </text>
      <text x="175" y="135" fill="var(--wood-ink)" {...stylex.props(s.tableNote)}>
        {maybe > 0 ? \`\${maybe} might\` : 'Everyone answered'}
      </text>
      {guests.map((guest, i) => {
        const [x, y] = SEATS[i];
        return (
          <g
            key={guest.id}
            role="button"
            tabIndex={0}
            aria-label={\`\${guest.name}, \${ANSWERS[guest.answer].toLowerCase()}\`}
            transform={\`translate(\${x} \${y})\`}
            onClick={() => onGuest(guest.id)}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onGuest(guest.id);
            }}
            {...stylex.props(s.seat)}>
            <circle r="22" fill="transparent" />
            {guest.answer === 'in' && (
              <>
                <circle r="20" fill="var(--plate)" />
                <circle r="14.500" fill="none" stroke="var(--plate-rim)" strokeWidth="1.500" />
              </>
            )}
            {guest.answer === 'maybe' && (
              <circle
                r="18.500"
                fill="none"
                stroke="var(--wood-ink)"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            )}
            <text
              y="5"
              fill={guest.answer === 'in' ? 'var(--plate-ink)' : 'var(--wood-ink)'}
              opacity={guest.answer === 'out' ? 0.55 : 1}
              {...stylex.props(s.seatText)}>
              {guest.name.slice(0, 2)}
            </text>
            {guest.answer !== 'out' &&
              guest.diets.map((diet, d) => (
                <circle
                  key={diet}
                  cx={12 - d * 9}
                  cy={-14 - d * 4}
                  r="5"
                  fill={\`var(--\${diet})\`}
                  stroke="var(--wood)"
                  strokeWidth="1.800"
                />
              ))}
          </g>
        );
      })}
    </svg>
  );
}

const ANSWERS: Record<Answer, string> = {in: 'Coming', maybe: 'Maybe', out: 'Can’t come'};

// ============= DISHES =============

function DishArt({id}: {id: DishId}) {
  return (
    <svg viewBox="0 0 72 72" aria-hidden="true" {...stylex.props(s.dishArt)}>
      <circle cx="36" cy="36" r="34" fill="var(--crockery)" />
      <circle cx="36" cy="36" r="26" fill="none" stroke="var(--crockery-rim)" strokeWidth="1.500" />
      {id === 'bread' && (
        <g>
          <rect x="15" y="21" width="42" height="30" rx="10" fill="#D9964A" />
          <rect x="18" y="24" width="36" height="24" rx="8" fill="#EDB568" />
          <g fill="#C4803A">
            <circle cx="26" cy="31" r="2.200" />
            <circle cx="37" cy="30" r="2.200" />
            <circle cx="47" cy="33" r="2.200" />
            <circle cx="30" cy="41" r="2.200" />
            <circle cx="42" cy="42" r="2.200" />
          </g>
          <path
            d="M23 37l7-3M38 37l7-2M33 45l6-3"
            stroke="#4F7A3A"
            strokeWidth="2.400"
            strokeLinecap="round"
          />
        </g>
      )}
      {id === 'salad' && (
        <g>
          <circle cx="28" cy="28" r="10" fill="#E2503A" />
          <circle cx="45" cy="31" r="10" fill="#F0745A" />
          <circle cx="33" cy="45" r="10" fill="#E2503A" />
          <g fill="#F8B9A6">
            <path
              d="M28 22v4M22 30l4-1M33 31l-3-2M45 25v4M39 34l4-2M51 33l-4-1M33 39v4M27 48l4-2M39 48l-4-2"
              stroke="#F8C3B2"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
          <rect x="43" y="42" width="9" height="8" rx="2" fill="#FFFFFF" />
          <rect x="21" y="36" width="7" height="6" rx="2" fill="#FFFFFF" />
          <path d="M48 19q7 0 7 7q-7 0-7-7Z" fill="#4E9A4B" />
        </g>
      )}
      {id === 'chicken' && (
        <g>
          <path d="M18 41C16 27 29 19 40 22C52 25 56 36 52 45C47 54 22 55 18 41Z" fill="#C97A35" />
          <path
            d="M24 38C24 29 33 25 41 28"
            fill="none"
            stroke="#E7A45C"
            strokeWidth="3.500"
            strokeLinecap="round"
          />
          <path d="M46 44L56 53" stroke="#F4E3C8" strokeWidth="4.500" strokeLinecap="round" />
          <circle cx="57" cy="51" r="2.800" fill="#F4E3C8" />
          <circle cx="54" cy="55" r="2.800" fill="#F4E3C8" />
          <path d="M43 40C49 36 54 41 51 47C47 50 42 47 43 40Z" fill="#B0651F" />
        </g>
      )}
      {id === 'lasagna' && (
        <g>
          <path d="M16 27H56V31H16Z" fill="#F4CE73" />
          <path d="M16 31H56V36H16Z" fill="#C5472F" />
          <path d="M16 36H56V40H16Z" fill="#F4CE73" />
          <path d="M16 40H56V45H16Z" fill="#8A5E3C" />
          <path d="M16 45H56V49H16Z" fill="#F4CE73" />
          <path
            d="M14 27Q14 21 21 21H51Q58 21 58 27Q58 32 53 30Q50 36 46 30Q40 33 36 30Q31 37 27 30Q22 32 19 30Q14 32 14 27Z"
            fill="#FBE7B0"
          />
        </g>
      )}
      {id === 'stew' && (
        <g>
          <circle cx="36" cy="36" r="22" fill="#D9742B" />
          <g fill="#F3CD8B">
            <circle cx="28" cy="29" r="4.500" />
            <circle cx="40" cy="26" r="4.500" />
            <circle cx="47" cy="36" r="4.500" />
            <circle cx="35" cy="38" r="4.500" />
            <circle cx="25" cy="42" r="4.500" />
            <circle cx="41" cy="48" r="4.500" />
          </g>
          <path
            d="M31 20q6 1 5 6q-6 0-5-6ZM48 44q5 2 2 7q-6-2-2-7ZM20 33q5-1 6 4q-6 1-6-4Z"
            fill="#3F8A45"
          />
        </g>
      )}
      {id === 'tart' && (
        <g>
          <circle cx="36" cy="36" r="22" fill="#D99A4E" />
          <circle cx="36" cy="36" r="17.500" fill="#FBD95B" />
          <circle cx="36" cy="36" r="9" fill="#FFF0AE" stroke="#F2BE32" strokeWidth="2.500" />
          <path
            d="M36 28v16M28 36h16M30.500 30.500l11 11M41.500 30.500l-11 11"
            stroke="#F2BE32"
            strokeWidth="1.600"
          />
        </g>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #171312)',
  '--color-background-body': 'light-dark(#F1EAE7, #0C0A09)',
  '--color-background-surface': 'light-dark(#FFFFFF, #251F1D)',
  '--color-accent': 'light-dark(#C03A24, #FF9C85)',
  '--color-text-accent': 'light-dark(#B1331E, #FFA591)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0C03)',
  '--color-accent-muted': 'light-dark(#FCEAE5, #41251E)',
  '--toast-text': 'light-dark(#FFFFFF, #1B1513)',
  '--track': 'light-dark(#F1EAE7, #0A0807)',
  '--wood': 'light-dark(#DDA76A, #7D5530)',
  '--wood-grain': 'light-dark(#CF9656, #6E4926)',
  '--wood-ink': 'light-dark(#40240A, #FBE9D3)',
  '--chair': 'light-dark(#C9BDB7, #4A403C)',
  '--chair-back': 'light-dark(#A8978F, #63564F)',
  '--plate': 'light-dark(#FFFFFF, #F6EEE8)',
  '--plate-rim': 'light-dark(#E3D8D2, #D9CBC1)',
  '--plate-ink': '#3A2018',
  '--crockery': 'light-dark(#F4EEEB, #352D2A)',
  '--crockery-rim': 'light-dark(#E2D8D3, #4A403C)',
  '--veggie': 'light-dark(#2F8A3E, #6CCB79)',
  '--vegan': 'light-dark(#0D7F7B, #54CDC6)',
  '--gluten': 'light-dark(#B06A00, #F0B14A)',
  '--dairy': 'light-dark(#3767C9, #8DB1FF)',
  '--on-diet': 'light-dark(#FFFFFF, #14110F)',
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
  tabular: {fontVariantNumeric: 'tabular-nums'},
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
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

// ============= TOAST =============

const toastStyles = stylex.create({
  dock: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 5,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '52px',
    maxWidth: '100%',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--toast-text)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    pointerEvents: 'auto',
    animationName: stylex.keyframes({from: {transform: 'translateY(16px)', opacity: 0}}),
    animationDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  text: {paddingBlock: '8px', paddingInlineEnd: '10px'},
  action: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    outlineColor: 'var(--toast-text)',
  },
});

interface ToastMessage {
  id: number;
  text: string;
  undo?: () => void;
}

function Toast({
  message,
  bottom,
  onClose,
}: {
  message: ToastMessage | null;
  bottom: number;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
    // One timer per message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message?.id]);
  return (
    <div role="status" {...stylex.props(toastStyles.dock)} style={{insetBlockEnd: bottom}}>
      {message && (
        <div key={message.id} {...stylex.props(toastStyles.toast)}>
          <span {...stylex.props(toastStyles.text)}>{message.text}</span>
          {message.undo && (
            <button
              type="button"
              onClick={() => {
                message.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, toastStyles.action)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const s = stylex.create({
  top: {paddingBlockStart: '20px'},
  table: {display: 'block', width: '100%', marginBlockStart: '10px'},
  tableText: {fontSize: '20px', fontWeight: 700, textAnchor: 'middle', letterSpacing: '-0.02em'},
  tableNote: {fontSize: '14px', fontWeight: 500, textAnchor: 'middle'},
  seat: {
    cursor: 'pointer',
    outlineStyle: 'none',
    filter: {default: 'none', ':focus-visible': 'drop-shadow(0 0 3px var(--color-accent))'},
  },
  seatText: {fontSize: '14px', fontWeight: 700, textAnchor: 'middle'},
  plan: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '56px',
    marginBlockStart: '8px',
  },
  grid: {marginBlockStart: '10px'},
  gridRow: {
    display: 'grid',
    gridTemplateColumns: '1fr repeat(4, 54px)',
    alignItems: 'center',
    minHeight: '58px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  gridHead: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlock: '8px',
    backgroundColor: 'var(--canvas)',
  },
  head: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  count: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '18px',
    lineHeight: '24px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  who: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minHeight: '56px',
    borderRadius: '10px',
  },
  faded: {opacity: 0.5},
  cell: {display: 'grid', placeItems: 'center', height: '54px', borderRadius: '14px'},
  mark: {
    display: 'grid',
    placeItems: 'center',
    width: '34px',
    height: '34px',
    borderRadius: '17px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--on-diet)',
  },
  warning: {marginBlockStart: '4px'},
  dish: {
    display: 'grid',
    gridTemplateColumns: '72px 1fr',
    gap: '14px',
    paddingBlock: '18px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  dishArt: {display: 'block', width: '72px', height: '72px'},
  dishTop: {display: 'flex', justifyContent: 'space-between', gap: '10px'},
  swap: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    height: '44px',
    marginBlockStart: '10px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: '15px',
    fontWeight: 600,
  },
  swapOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  aisle: {
    margin: 0,
    marginBlockStart: '22px',
    marginBlockEnd: '2px',
    fontSize: '15px',
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '56px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: '17px',
    lineHeight: '23px',
  },
  box: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '28px',
    height: '28px',
    borderRadius: '10px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
  },
  boxOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  bought: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  was: {fontSize: '14px', color: 'var(--color-text-accent)'},
  tabs: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    flexShrink: 0,
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  tab: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    height: '64px',
    fontSize: '13px',
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
    outlineOffset: '-4px',
  },
  tabOn: {color: 'var(--color-text-accent)'},
  tabIcon: {position: 'relative', display: 'flex'},
  badge: {
    position: 'absolute',
    insetBlockStart: '-7px',
    insetInlineStart: '14px',
    minWidth: '20px',
    height: '20px',
    paddingInline: '5px',
    borderRadius: '10px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    boxShadow: '0 0 0 2px var(--canvas)',
    fontSize: '13px',
    lineHeight: '20px',
    fontWeight: 700,
    textAlign: 'center',
  },
  answers: {width: '100%', height: '48px', backgroundColor: 'var(--track)'},
  dietRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '54px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
});

type Tab = 'guests' | 'menu' | 'shopping';

const TABS: {id: Tab; name: string; icon: LucideIcon}[] = [
  {id: 'guests', name: 'Guests', icon: UsersIcon},
  {id: 'menu', name: 'Menu', icon: UtensilsIcon},
  {id: 'shopping', name: 'Shopping', icon: ShoppingBasketIcon},
];

// ============= PAGE =============

function listFor(guests: Guest[], swaps: DishId[], withMaybes: boolean) {
  const eating = guests.filter(
    guest => guest.answer === 'in' || (withMaybes && guest.answer === 'maybe'),
  );
  return DISHES.flatMap(dish => {
    const has = contents(dish, swaps);
    const plates = eating.filter(guest => canEat(guest, has)).length;
    if (plates === 0) return [];
    return dish.items.map(item => {
      const isSwapped = dish.swap?.from === item.name && swaps.includes(dish.id);
      const used = isSwapped ? dish.swap!.to : item;
      return {name: used.name, aisle: used.aisle, amount: used.amount(plates)};
    });
  });
}

const FIRST_LIST = listFor(GUESTS, [], true);

export default function MobilePartyHeadcountGrid() {
  const [guests, setGuests] = useState(GUESTS);
  const [swaps, setSwaps] = useState<DishId[]>([]);
  const [withMaybes, setWithMaybes] = useState(true);
  const [tab, setTab] = useState<Tab>('guests');
  const [bought, setBought] = useState<string[]>([]);
  const [openId, setOpenId] = useState('kenji');
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const eating = guests.filter(
    guest => guest.answer === 'in' || (withMaybes && guest.answer === 'maybe'),
  );
  const opened = guests.find(guest => guest.id === openId)!;
  const choices = eating.map(guest => ({
    guest,
    count: DISHES.filter(dish => canEat(guest, contents(dish, swaps))).length,
  }));
  /** Anyone with fewer than three dishes needs a thought. */
  const stuck = choices.filter(({count}) => count < 3);
  const fewest = stuck.length > 0 ? Math.min(...stuck.map(({count}) => count)) : 0;
  const list = listFor(guests, swaps, withMaybes);
  const left = list.filter(item => !bought.includes(item.name)).length;

  const patch = (id: string, more: Partial<Guest>) =>
    setGuests(all => all.map(guest => (guest.id === id ? {...guest, ...more} : guest)));
  const flip = (guest: Guest, diet: Diet) =>
    patch(guest.id, {
      diets: guest.diets.includes(diet)
        ? guest.diets.filter(one => one !== diet)
        : [...guest.diets, diet],
    });
  const say = (text: string) => setToast(now => ({id: (now?.id ?? 0) + 1, text}));
  const open = (id: string) => {
    setOpenId(id);
    setIsOpen(true);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        {/* A new key per tab puts each one back at its top. */}
        <main key={tab} {...stylex.props(shell.scroll)}>
          {tab === 'guests' && (
            <>
              <div {...stylex.props(s.top)}>
                <Heading level={1} xstyle={shell.h1}>
                  Dinner at Priya’s
                </Heading>
                <p {...stylex.props(shell.body)}>Saturday, July 18, at 7</p>
              </div>
              <PartyTable guests={guests} onGuest={open} />
              <div {...stylex.props(s.plan)}>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.strong, shell.block)}>Cook for the maybes too</span>
                  <span {...stylex.props(shell.note, shell.block)} aria-live="polite">
                    {eating.length} plates
                  </span>
                </span>
                <Switch
                  label="Cook for the maybes too"
                  isLabelHidden
                  value={withMaybes}
                  onChange={setWithMaybes}
                />
              </div>

              <div {...stylex.props(s.grid)}>
                <div {...stylex.props(s.gridRow, s.gridHead)}>
                  <Heading level={2} xstyle={shell.h2}>
                    Diets
                  </Heading>
                  {DIETS.map(diet => (
                    <span key={diet.id} {...stylex.props(s.head)}>
                      <span {...stylex.props(s.count)} style={{color: \`var(--\${diet.id})\`}}>
                        <Icon icon={diet.icon} size="sm" />
                        {eating.filter(guest => guest.diets.includes(diet.id)).length}
                      </span>
                      {diet.short}
                    </span>
                  ))}
                </div>
                {guests.map(guest => (
                  <div
                    key={guest.id}
                    role="group"
                    aria-label={guest.name}
                    {...stylex.props(s.gridRow)}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => open(guest.id)}
                      {...stylex.props(shell.tap, s.who, guest.answer === 'out' && s.faded)}>
                      <span {...stylex.props(shell.strong)}>{guest.name}</span>
                      <span {...stylex.props(shell.note)}>{ANSWERS[guest.answer]}</span>
                    </button>
                    {DIETS.map(diet => {
                      const isOn = guest.diets.includes(diet.id);
                      return (
                        <button
                          key={diet.id}
                          type="button"
                          aria-label={\`\${guest.name}, \${diet.name.toLowerCase()}\`}
                          aria-pressed={isOn}
                          onClick={() => flip(guest, diet.id)}
                          {...stylex.props(shell.tap, s.cell, guest.answer === 'out' && s.faded)}>
                          <span
                            {...stylex.props(s.mark)}
                            style={
                              isOn
                                ? {
                                    backgroundColor: \`var(--\${diet.id})\`,
                                    borderColor: \`var(--\${diet.id})\`,
                                  }
                                : undefined
                            }>
                            {isOn && <Icon icon={diet.icon} size="sm" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'menu' && (
            <>
              <div {...stylex.props(s.top)} aria-live="polite">
                <Heading level={1} xstyle={shell.h1}>
                  {stuck.length > 0
                    ? \`\${names(stuck.map(({guest}) => guest.name))} \${stuck.length === 1 ? 'has' : 'have'} \${fewest === 1 ? 'just one dish' : \`only \${fewest} dishes\`}\`
                    : 'Everyone has plenty to eat'}
                </Heading>
                <p {...stylex.props(shell.body, s.warning)}>
                  {stuck.length > 0
                    ? 'Swap an ingredient so there’s more for them.'
                    : 'Each guest can eat at least three of the six dishes.'}
                </p>
              </div>
              {DISHES.map(dish => {
                const has = contents(dish, swaps);
                const without = eating.filter(guest => !canEat(guest, has));
                const isSwapped = swaps.includes(dish.id);
                return (
                  <article key={dish.id} {...stylex.props(s.dish)}>
                    <DishArt id={dish.id} />
                    <div>
                      <div {...stylex.props(s.dishTop)}>
                        <span {...stylex.props(shell.strong)}>{dish.name}</span>
                        <span {...stylex.props(shell.strong, shell.tabular)}>
                          {eating.length - without.length}
                        </span>
                      </div>
                      <p {...stylex.props(shell.note)}>
                        {without.length === 0
                          ? 'Everyone can eat this'
                          : without.length > 4
                            ? \`\${without.length} people can’t eat this\`
                            : \`Not for \${names(without.map(guest => guest.name))}\`}
                      </p>
                      {dish.swap && (
                        <button
                          type="button"
                          aria-pressed={isSwapped}
                          onClick={() =>
                            setSwaps(now =>
                              isSwapped ? now.filter(id => id !== dish.id) : [...now, dish.id],
                            )
                          }
                          {...stylex.props(shell.tap, s.swap, isSwapped && s.swapOn)}>
                          {isSwapped && <Icon icon={CheckIcon} size="sm" />}
                          {dish.swap.label}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </>
          )}

          {tab === 'shopping' && (
            <>
              <div {...stylex.props(s.top)}>
                <Heading level={1} xstyle={shell.h1}>
                  {left === 0 ? 'That’s everything' : \`\${left} things to buy\`}
                </Heading>
                <p {...stylex.props(shell.body)}>
                  For {eating.length} plates{withMaybes ? ', with the maybes' : ''}
                </p>
              </div>
              {AISLES.map(aisle => (
                <section key={aisle}>
                  <h2 {...stylex.props(s.aisle)}>{aisle}</h2>
                  {list
                    .filter(item => item.aisle === aisle)
                    .map(item => {
                      const isIn = bought.includes(item.name);
                      const first = FIRST_LIST.find(one => one.name === item.name);
                      const isNew = !first || first.amount !== item.amount;
                      return (
                        <button
                          key={item.name}
                          type="button"
                          role="checkbox"
                          aria-checked={isIn}
                          onClick={() =>
                            setBought(now =>
                              isIn ? now.filter(name => name !== item.name) : [...now, item.name],
                            )
                          }
                          {...stylex.props(shell.tap, s.item)}>
                          <span {...stylex.props(s.box, isIn && s.boxOn)}>
                            {isIn && <Icon icon={CheckIcon} size="sm" />}
                          </span>
                          <span {...stylex.props(shell.grow, isIn && s.bought)}>{item.name}</span>
                          {isNew && !isIn && (
                            <span {...stylex.props(s.was)}>
                              {first ? \`was \${first.amount}\` : 'new'}
                            </span>
                          )}
                          <span {...stylex.props(shell.strong, shell.tabular, isIn && s.bought)}>
                            {item.amount}
                          </span>
                        </button>
                      );
                    })}
                </section>
              ))}
            </>
          )}
        </main>

        <nav aria-label="Party" {...stylex.props(s.tabs)}>
          {TABS.map(({id, name, icon}) => {
            const badge = id === 'menu' ? stuck.length : 0;
            return (
              <button
                key={id}
                type="button"
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => setTab(id)}
                {...stylex.props(shell.tap, s.tab, tab === id && s.tabOn)}>
                <span {...stylex.props(s.tabIcon)}>
                  <Icon icon={icon} size="lg" />
                  {badge > 0 && (
                    <span aria-label={\`, \${badge} to look at\`} {...stylex.props(s.badge)}>
                      {badge}
                    </span>
                  )}
                </span>
                {name}
              </button>
            );
          })}
        </nav>
        <Toast message={toast} bottom={88} onClose={() => setToast(null)} />
      </div>

      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label={opened.name}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.h2}>
            {opened.name}
          </Heading>
          <SegmentedControl
            label="Answer"
            value={opened.answer}
            onChange={value => patch(opened.id, {answer: value as Answer})}
            layout="fill"
            size="lg"
            xstyle={s.answers}>
            {(Object.keys(ANSWERS) as Answer[]).map(answer => (
              <SegmentedControlItem key={answer} value={answer} label={ANSWERS[answer]} />
            ))}
          </SegmentedControl>
          <div>
            {DIETS.map(diet => (
              <div key={diet.id} {...stylex.props(s.dietRow)}>
                <span style={{color: \`var(--\${diet.id})\`, display: 'flex'}}>
                  <Icon icon={diet.icon} size="md" />
                </span>
                <span {...stylex.props(shell.strong, shell.grow)}>{diet.name}</span>
                <Switch
                  label={diet.name}
                  isLabelHidden
                  value={opened.diets.includes(diet.id)}
                  onChange={() => flip(opened, diet.id)}
                />
              </div>
            ))}
          </div>
          {opened.answer === 'maybe' ? (
            <Button
              label={opened.asked ? 'Asked again just now' : \`Ask \${opened.name} again\`}
              variant="primary"
              width="100%"
              isDisabled={opened.asked}
              icon={<Icon icon={opened.asked ? CheckIcon : SendIcon} size="sm" />}
              xstyle={shell.cta}
              onClick={() => {
                patch(opened.id, {asked: true});
                setIsOpen(false);
                say(\`We asked \${opened.name} again\`);
              }}
            />
          ) : (
            <Button
              label="Done"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsOpen(false)}
            />
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};