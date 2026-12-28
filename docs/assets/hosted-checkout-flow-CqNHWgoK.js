var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hosted Checkout: the page a shop hands you to when it is time to pay. What
 * you are buying is on the left, in the shop's color; paying is on the right.
 *
 * Frame: two halves of one page that meet at the middle. The order stays put
 * while the payment side scrolls. No app shell.
 *
 * Totals come from the cart, the code, the address, and the delivery choice, and
 * every price on the page reads that one total. Card numbers are checked for
 * real. The three test cards lead to a payment that works, one the bank wants to
 * ask about, and one the bank turns down.
 *
 * Responsive contract:
 * - >=960px: order and payment side by side.
 * - <960px: the order folds into a bar above the payment and opens on tap.
 *
 * Container policy: joined rows for choices, joined fields for the card. No
 * cards.
 *
 * Color: the order side is always the shop's green, so its text is always light.
 *
 * Fixture policy: an order placed Tuesday, July 14, 2026, paid with public test
 * card numbers. Product pictures are drawn in SVG. No clocks or randomness.
 */

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ChevronDownIcon,
  CircleAlertIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';

// ============= ORDER =============

type ItemId = 'candle' | 'fire' | 'carrier' | 'mist';
interface Item {
  id: ItemId;
  name: string;
  detail: string;
  cents: number;
}
const ITEMS: Item[] = [
  {id: 'candle', name: 'Douglas fir candle', detail: '8 oz, burns 50 hours', cents: 2800},
  {id: 'fire', name: 'Fire starter kit', detail: 'Flint, steel, and tinder', cents: 3400},
  {id: 'carrier', name: 'Log carrier', detail: 'Waxed canvas, moss', cents: 7200},
  {id: 'mist', name: 'Cedar room mist', detail: 'Goes with the candle', cents: 1800},
];

interface Code {
  name: string;
  label: string;
  off: (subtotal: number) => number;
}
const CODES: Code[] = [
  {name: 'FOREST15', label: '15% off', off: subtotal => Math.round(subtotal * 0.15)},
  {name: 'WELCOME10', label: '$10 off', off: subtotal => Math.min(1000, subtotal)},
];

type SpeedId = 'ground' | 'express';
const SPEEDS: Array<{id: SpeedId; day: string; how: string; cents: number}> = [
  {id: 'ground', day: 'Tuesday, July 21', how: 'By ground', cents: 800},
  {id: 'express', day: 'Thursday, July 16', how: 'By air', cents: 1800},
];

interface Place {
  name: string;
  street: string;
  city: string;
  zip: string;
}
const HOME: Place = {name: 'Rowan Ashby', street: '1420 Harbor Ave SW', city: 'Seattle', zip: '98116'};

/** First three digits of a ZIP, the state, and its sales tax. */
const TAXES: Array<{from: number; to: number; state: string; rate: number}> = [
  {from: 980, to: 994, state: 'WA', rate: 0.1035},
  {from: 970, to: 979, state: 'OR', rate: 0},
  {from: 900, to: 961, state: 'CA', rate: 0.08625},
  {from: 100, to: 149, state: 'NY', rate: 0.08875},
  {from: 750, to: 799, state: 'TX', rate: 0.0825},
  {from: 600, to: 629, state: 'IL', rate: 0.1025},
  {from: 800, to: 816, state: 'CO', rate: 0.0881},
];
const taxFor = (zip: string) => {
  const start = Number(zip.slice(0, 3));
  return TAXES.find(tax => start >= tax.from && start <= tax.to);
};

const dollars = (cents: number) =>
  \`$\${(cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`;

// ============= CARDS =============

type BrandId = 'vexa' | 'mastra' | 'amber';
const BRANDS: Record<BrandId, {name: string; starts: RegExp; groups: number[]; code: number}> = {
  vexa: {name: 'Vexa', starts: /^4/, groups: [4, 4, 4, 4], code: 3},
  mastra: {name: 'Mastra', starts: /^5[1-5]/, groups: [4, 4, 4, 4], code: 3},
  amber: {name: 'Amber', starts: /^3[47]/, groups: [4, 6, 5], code: 4},
};
const BRAND_IDS = Object.keys(BRANDS) as BrandId[];
const digitsOf = (text: string) => text.replace(/\\D/g, '');
const brandOf = (digits: string) => BRAND_IDS.find(id => BRANDS[id].starts.test(digits)) ?? null;
const lengthFor = (brand: BrandId | null) => (brand === 'amber' ? 15 : 16);

function formatNumber(text: string): string {
  const all = digitsOf(text);
  const brand = brandOf(all);
  const digits = all.slice(0, lengthFor(brand));
  const parts: string[] = [];
  let at = 0;
  for (const size of brand ? BRANDS[brand].groups : [4, 4, 4, 4]) {
    if (at >= digits.length) break;
    parts.push(digits.slice(at, at + size));
    at += size;
  }
  return parts.join(' ');
}
function formatExpiry(text: string): string {
  let digits = digitsOf(text).slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = \`0\${digits}\`;
  return digits.length > 2 ? \`\${digits.slice(0, 2)} / \${digits.slice(2)}\` : digits;
}

/** The checksum every real card number passes. */
function passesCheck(digits: string): boolean {
  const sum = [...digits].reverse().reduce((total, char, i) => {
    const value = Number(char) * (i % 2 === 1 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return sum % 10 === 0;
}
function numberProblem(text: string): string | null {
  const digits = digitsOf(text);
  if (digits === '') return 'Enter your card number.';
  if (digits.length < lengthFor(brandOf(digits))) return 'This card number is too short.';
  return passesCheck(digits) ? null : 'Check the card number. One of the digits is off.';
}
function expiryProblem(text: string): string | null {
  const digits = digitsOf(text);
  if (digits.length < 4) return 'Enter the date on the card.';
  const month = Number(digits.slice(0, 2));
  const year = Number(digits.slice(2));
  if (month < 1 || month > 12) return 'That month doesn’t exist.';
  return year < 26 || (year === 26 && month < 7) ? 'This card has expired.' : null;
}
function securityProblem(text: string, brand: BrandId | null): string | null {
  const size = brand ? BRANDS[brand].code : 3;
  return text.length === size ? null : \`Enter the \${size} digit code.\`;
}
/** Bank routing numbers carry their own checksum. */
function routingProblem(text: string): string | null {
  if (text.length < 9) return 'Routing numbers have 9 digits.';
  const sum = [...text].reduce((total, char, i) => total + Number(char) * [3, 7, 1][i % 3], 0);
  return sum % 10 === 0 ? null : 'Check the routing number. One of the digits is off.';
}

const TEST_CARDS = [
  {label: 'Works', number: '4242424242424242'},
  {label: 'Bank asks', number: '4000002760003184'},
  {label: 'Turned down', number: '4000000000000002'},
];
const ASKS = '4000002760003184';
const REFUSED = '4000000000000002';

type Method = 'card' | 'bank' | 'later';
const LATER_DATES = ['Today', 'Jul 28', 'Aug 11', 'Aug 25'];
type Status = 'ready' | 'sending' | 'asking' | 'refused' | 'unapproved' | 'paid';
type FieldId = 'email' | 'number' | 'expiry' | 'security' | 'routing' | 'account';

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1A6B47, #6AD6A0)',
  '--color-text-accent': 'light-dark(#17603F, #7BDDAC)',
  '--color-icon-accent': 'light-dark(#17603F, #7BDDAC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281A)',
  '--color-accent-muted': 'light-dark(#E4F2EA, #17362A)',
  '--color-background-body': 'light-dark(#FFFFFF, #121614)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191E1B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #191E1B)',
  '--color-text-secondary': 'light-dark(#5A6660, #A5B1AA)',
  '--color-border': 'light-dark(#DDE3E0, #303834)',
  '--color-border-emphasized': 'light-dark(#C3CCC7, #48534D)',
  '--color-neutral': 'light-dark(#EDF1EF, #262D29)',
  '--ff-bad': 'light-dark(#B3261E, #FF9A90)',
  '--ff-bad-soft': 'light-dark(#FDECEA, #3B1E1B)',
  '--ff-express': 'light-dark(#13201A, #F1F6F3)',
  '--ff-on-express': 'light-dark(#FFFFFF, #13201A)',
  // The order side. Always green, a little deeper after dark.
  '--ff-side': 'light-dark(#174432, #0F2D21)',
  '--ff-on-side': '#FFFFFF',
  '--ff-side-soft': '#BBD6C8',
  '--ff-side-line': 'rgba(214, 240, 226, 0.2)',
  '--ff-side-fill': 'rgba(214, 240, 226, 0.13)',
  '--ff-side-hover': 'rgba(214, 240, 226, 0.24)',
  '--ff-side-bad': '#FFC2B8',
} as CSSProperties;

const appear = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(6px)'},
  to: {opacity: 1, transform: 'none'},
});
const draw = stylex.keyframes({from: {strokeDashoffset: 60}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'auto', [STACK]: 'auto 1fr'},
    minHeight: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  grow: {flexGrow: 1, minWidth: 0},
  num: {marginInlineStart: 'auto', whiteSpace: 'nowrap'},

  // ---- the order ----
  side: {
    position: {default: 'sticky', [STACK]: 'static'},
    insetBlockStart: 0,
    height: {default: '100dvh', [STACK]: 'auto'},
    overflowY: {default: 'auto', [STACK]: 'visible'},
    boxSizing: 'border-box',
    display: 'flex',
    justifyContent: {default: 'flex-end', [STACK]: 'center'},
    paddingBlock: {default: 32, [STACK]: 18},
    paddingInline: {default: 72, [STACK]: 20},
    backgroundColor: 'var(--ff-side)',
    color: 'var(--ff-on-side)',
  },
  order: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: {default: 400, [STACK]: 480},
  },
  shop: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  shopMark: {width: 32, height: 32, flexShrink: 0},
  testTag: {
    marginInlineStart: 'auto',
    paddingInline: 9,
    borderRadius: 7,
    backgroundColor: 'var(--ff-side-fill)',
    fontSize: 13,
    lineHeight: '24px',
    fontWeight: 550,
  },
  owed: {marginBlockStart: {default: 44, [STACK]: 14}, display: 'flex', alignItems: 'flex-end', gap: 12},
  owedName: {display: 'block', fontSize: 16, lineHeight: '24px', color: 'var(--ff-side-soft)'},
  owedTotal: {
    display: 'block',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 46, [STACK]: 36},
    lineHeight: {default: '56px', [STACK]: '44px'},
    fontWeight: 700,
    letterSpacing: '-0.03em',
  },
  fold: {display: {default: 'block', [STACK]: 'none'}},
  foldOpen: {display: 'block'},
  items: {listStyle: 'none', margin: 0, padding: 0, marginBlockStart: {default: 28, [STACK]: 14}},
  item: {display: 'flex', alignItems: 'center', gap: 14, paddingBlock: 9},
  art: {width: 56, height: 56, borderRadius: 14, flexShrink: 0, display: 'block'},
  itemName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600},
  soft: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--ff-side-soft)'},
  itemEnd: {
    marginInlineStart: 'auto',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    textAlign: 'end',
    whiteSpace: 'nowrap',
  },
  stepper: {display: 'inline-flex', alignItems: 'center', gap: 2, marginBlockStart: 5},
  stepValue: {minWidth: 22, textAlign: 'center', fontSize: 14, lineHeight: '24px', fontWeight: 600},
  sideButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--ff-side-fill)',
      ':hover': {default: 'var(--ff-side-fill)', [HOVER]: 'var(--ff-side-hover)'},
    },
    color: 'var(--ff-on-side)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: 2,
  },
  stepButton: {width: 26, minHeight: 26, paddingInline: 0},
  sideLink: {
    paddingInline: 0,
    minHeight: 26,
    borderRadius: 5,
    backgroundColor: 'transparent',
    textDecorationLine: 'underline',
    textDecorationColor: 'var(--ff-side-soft)',
    textUnderlineOffset: 3,
  },
  sums: {
    margin: 0,
    marginBlockStart: 14,
    paddingBlockStart: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--ff-side-line)',
  },
  sum: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 34, fontSize: 15, lineHeight: '21px'},
  sumName: {display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ff-side-soft)'},
  sumValue: {margin: 0, marginInlineStart: 'auto', fontWeight: 550},
  sumLast: {
    marginBlockStart: 8,
    paddingBlockStart: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--ff-side-line)',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
  },
  sumLastPart: {color: 'var(--ff-on-side)', fontWeight: 650},
  code: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingInlineStart: 9,
    borderRadius: 7,
    backgroundColor: 'var(--ff-side-fill)',
    color: 'var(--ff-on-side)',
    fontSize: 13,
    lineHeight: '26px',
    fontWeight: 600,
  },
  codeOff: {width: 26, minHeight: 26, paddingInline: 0, borderRadius: 7, backgroundColor: 'transparent'},
  codeForm: {display: 'flex', gap: 8, paddingBlock: 5, flexGrow: 1},
  codeInput: {
    flexGrow: 1,
    minWidth: 0,
    height: 34,
    boxSizing: 'border-box',
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--ff-side-line)', ':focus': '#FFFFFF'},
    borderRadius: 9,
    backgroundColor: 'var(--ff-side-fill)',
    color: 'var(--ff-on-side)',
    fontFamily: 'inherit',
    fontSize: {default: 15, [STACK]: 16},
    textTransform: 'uppercase',
    outline: 'none',
    '::placeholder': {color: 'var(--ff-side-soft)', textTransform: 'none'},
  },
  codeBad: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--ff-side-bad)'},

  // ---- paying ----
  main: {
    display: 'flex',
    justifyContent: {default: 'flex-start', [STACK]: 'center'},
    paddingBlock: {default: 32, [STACK]: 24},
    paddingInline: {default: 72, [STACK]: 20},
    minWidth: 0,
  },
  pay: {display: 'flex', flexDirection: 'column', gap: 18, width: '100%', maxWidth: {default: 440, [STACK]: 480}},
  express: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    width: '100%',
    minHeight: 48,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'var(--ff-express)',
    color: 'var(--ff-on-express)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':hover': {default: 1, [HOVER]: 0.88}, ':disabled': 0.5},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  or: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlock: -4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  orLine: {flexGrow: 1, height: 1, backgroundColor: 'var(--color-border)'},
  group: {margin: 0, padding: 0, borderWidth: 0, minWidth: 0},
  legend: {
    display: 'flex',
    alignItems: 'baseline',
    width: '100%',
    padding: 0,
    marginBlockEnd: 8,
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 650,
    color: 'var(--color-text-primary)',
  },
  small: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  link: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  rows: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  row: {
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  rowHead: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingInline: 14,
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 550,
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    outline: {default: 'none', ':has(:focus-visible)': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 650},
  radio: {position: 'absolute', opacity: 0, width: 1, height: 1},
  dot: {
    width: 18,
    height: 18,
    boxSizing: 'border-box',
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-surface)',
    transitionProperty: 'border-width',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  dotOn: {borderWidth: 5.5, borderColor: 'var(--color-accent)'},
  rowBody: {
    paddingInline: 14,
    paddingBlockStart: 12,
    paddingBlockEnd: 14,
    animationName: {default: appear, [REDUCED]: 'none'},
    animationDuration: '180ms',
    animationTimingFunction: 'ease-out',
  },
  glyphs: {display: 'flex', gap: 5, marginInlineStart: 'auto'},
  glyph: {width: 34, height: 22, display: 'block', transitionProperty: 'opacity', transitionDuration: '140ms'},
  glyphOff: {opacity: 0.25},

  // ---- joined card fields ----
  joined: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    borderRadius: 11,
    backgroundColor: 'var(--color-background-surface)',
  },
  apart: {columnGap: 8},
  cell: {
    position: 'relative',
    marginBlockStart: -1,
    marginInlineStart: -1,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    zIndex: {default: 0, ':focus-within': 2},
    outline: {default: 'none', ':focus-within': '2px solid var(--color-accent)'},
    outlineOffset: -1,
  },
  cellBad: {borderColor: 'var(--ff-bad)', zIndex: 1},
  cellTop: {
    gridColumn: '1 / -1',
    marginBlockStart: 0,
    marginInlineStart: 0,
    borderStartStartRadius: 11, borderStartEndRadius: 11},
  cellLeft: {marginInlineStart: 0, borderEndStartRadius: 11},
  cellRight: {borderEndEndRadius: 11},
  cellAlone: {borderRadius: 11, marginBlockStart: 0, marginInlineStart: 0},
  cellLabel: {
    position: 'absolute',
    insetInlineStart: 13,
    insetBlockStart: 7,
    fontSize: 13,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    pointerEvents: 'none',
  },
  cellLabelBad: {color: 'var(--ff-bad)'},
  input: {
    display: 'block',
    width: '100%',
    height: 54,
    boxSizing: 'border-box',
    paddingInline: 13,
    paddingBlockStart: 22,
    paddingBlockEnd: 5,
    borderWidth: 0,
    borderRadius: 'inherit',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '24px',
    fontVariantNumeric: 'tabular-nums',
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)', opacity: 0.7},
  },
  cellIcon: {position: 'absolute', insetInlineEnd: 12, insetBlockStart: 16, pointerEvents: 'none'},
  bad: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 6,
    margin: 0,
    marginBlockStart: 8,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--ff-bad)',
  },
  tests: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4, marginBlockStart: 12},
  quarters: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, margin: 0},
  quarterBar: {height: 6, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)', marginBlockEnd: 7},
  quarterNow: {backgroundColor: 'var(--color-accent)'},
  quarterValue: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 650, color: 'var(--color-text-primary)'},
  gapTop: {margin: 0, marginBlockStart: 10},

  // ---- pay ----
  refusal: {
    display: 'flex',
    gap: 10,
    margin: 0,
    paddingBlock: 11,
    paddingInline: 14,
    borderRadius: 12,
    backgroundColor: 'var(--ff-bad-soft)',
    color: 'var(--ff-bad)',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 550,
  },
  payButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    minHeight: 52,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'progress'},
    filter: {default: 'none', ':hover:not(:disabled)': {default: 'none', [HOVER]: 'brightness(1.08)'}},
    transform: {default: 'none', ':active:not(:disabled)': 'scale(0.99)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    margin: 0,
    marginBlockStart: 10,
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
  },

  // ---- paid ----
  paid: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: {default: 440, [STACK]: 480},
    marginBlockStart: {default: 78, [STACK]: 8},
    animationName: {default: appear, [REDUCED]: 'none'},
    animationDuration: '260ms',
    outline: 'none',
  },
  tick: {width: 60, height: 60},
  tickLine: {
    strokeDasharray: 60,
    animationName: {default: draw, [REDUCED]: 'none'},
    animationDuration: '420ms',
    animationDelay: '120ms',
    animationFillMode: 'backwards',
    animationTimingFunction: 'ease-out',
  },
  paidTitle: {
    margin: 0,
    marginBlockStart: 20,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 32,
    lineHeight: '40px',
    fontWeight: 700,
    letterSpacing: '-0.022em',
    color: 'var(--color-text-primary)',
  },
  paidText: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },
  slip: {width: '100%', margin: 0, marginBlockStart: 26, marginBlockEnd: 24},
  slipRow: {
    display: 'flex',
    gap: 20,
    paddingBlock: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 15,
    lineHeight: '21px',
  },
  slipName: {color: 'var(--color-text-secondary)', flexShrink: 0},
  slipValue: {margin: 0, marginInlineStart: 'auto', textAlign: 'end', fontWeight: 550},

  // ---- dialogs ----
  sheet: {display: 'grid', gap: 16, padding: 16},
  sheetText: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-primary)'},
  pair: {display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12},
  sheetEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  walletCard: {display: 'block', width: '100%', height: 'auto'},
});

// ============= PICTURES =============

const ART: Record<ItemId, ReactNode> = {
  candle: (
    <>
      <rect width="56" height="56" fill="#F3D9A8" />
      <ellipse cx="28" cy="47" rx="17" ry="3" fill="#D9B878" />
      <rect x="15" y="21" width="26" height="26" rx="4" fill="#A65A1F" />
      <path d="M15 25a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v3H15Z" fill="#FBEBCB" />
      <rect x="19" y="32" width="18" height="10" rx="1.500" fill="#FFF8EA" />
      <path d="M28 33.500l3.500 5h-7ZM28 36l4 5h-8Z" fill="#1A5A3E" />
      <path d="M28 21v-4" stroke="#4A2A10" strokeWidth="1.500" strokeLinecap="round" />
      <path d="M28 7c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z" fill="#F0762B" />
      <path d="M28 12c1.500 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .5-2 2-4Z" fill="#FFE08A" />
    </>
  ),
  fire: (
    <>
      <rect width="56" height="56" fill="#F2B49A" />
      <path d="M9 26h38v17a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4Z" fill="#2B3A44" />
      <path d="M9 26h38l-3-7H12Z" fill="#3F5360" />
      <rect x="21" y="32" width="14" height="9" rx="2" fill="#E8EEF0" />
      <path d="M24.500 38.500c0-2 2-2.500 2-4.500 2 1 1.500 2 2.500 2.500.5-.5.5-1 .5-1.500 1.500 1.500 2 2.500 2 3.500" fill="none" stroke="#E0572C" strokeWidth="1.600" strokeLinecap="round" />
      <path d="M17 17l9-8 4 3-8 7Z" fill="#7C8A92" />
      <path d="M31 17c0-5 3-8 8-8v3.500c-3 0-4.500 1.500-4.500 4.500Z" fill="#C9D2D6" />
      <path d="M29.500 6.500l1.500-3M33 7.500l3-2" stroke="#FFF1C9" strokeWidth="1.800" strokeLinecap="round" />
    </>
  ),
  carrier: (
    <>
      <rect width="56" height="56" fill="#C9DDB9" />
      <path d="M17 26c0-22 22-22 22 0" fill="none" stroke="#7A4A22" strokeWidth="3" />
      <g fill="#A9713F" stroke="#7A4A22" strokeWidth="1.200">
        <circle cx="19" cy="25" r="5.500" />
        <circle cx="30" cy="23" r="6" />
        <circle cx="39" cy="26" r="4.500" />
      </g>
      <g fill="none" stroke="#E2BE8E" strokeWidth="1.200">
        <circle cx="19" cy="25" r="2.500" />
        <circle cx="30" cy="23" r="3" />
        <circle cx="39" cy="26" r="1.800" />
      </g>
      <path d="M8 27h40l-4 17a4 4 0 0 1-4 3H16a4 4 0 0 1-4-3Z" fill="#4C6A3E" />
      <path d="M17 27v20M39 27v20" stroke="#7A4A22" strokeWidth="3" />
      <path d="M8 27h40l-.9 4H8.900Z" fill="#5D7F4C" />
    </>
  ),
  mist: (
    <>
      <rect width="56" height="56" fill="#CFE0E8" />
      <rect x="19" y="21" width="18" height="27" rx="4" fill="#7FA08E" />
      <rect x="19" y="31" width="18" height="10" fill="#F6F8F4" />
      <path d="M28 32.500l3 4h-6Z" fill="#1A5A3E" />
      <rect x="27.400" y="36" width="1.200" height="3" fill="#1A5A3E" />
      <rect x="23.500" y="16" width="9" height="5" rx="1" fill="#24332C" />
      <path d="M22 10h11v6H24.500l-2.500-2Z" fill="#24332C" />
      <g fill="#FFFFFF">
        <circle cx="17" cy="11" r="1.500" />
        <circle cx="13" cy="8" r="1.500" />
        <circle cx="13" cy="14" r="1.500" />
        <circle cx="8.500" cy="11" r="1.500" />
      </g>
    </>
  ),
};

function Art({id}: {id: ItemId}) {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" {...stylex.props(s.art)}>
      {ART[id]}
    </svg>
  );
}

function ShopMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.shopMark)}>
      <rect width="32" height="32" rx="10" fill="#F3E3BF" />
      <path d="M16 5c6 6 8 10 8 14a8 8 0 0 1-16 0c0-4 2-8 8-14Z" fill="#174432" />
      <path d="M16 26V13M16 17l-3.500-2.500M16 17l3.500-2.500M16 21.500 12 18.500M16 21.500l4-3" stroke="#F3E3BF" strokeWidth="1.600" strokeLinecap="round" />
    </svg>
  );
}

/** Three made-up card networks. */
function Glyph({id}: {id: BrandId}) {
  return (
    <>
      {id === 'vexa' && (
        <>
          <rect width="34" height="22" rx="4.500" fill="#1F3FA8" />
          <path d="M8 7l4.500 8.500L17 7M20 7h6M20 11.200h5M20 15.500h6" fill="none" stroke="#FFFFFF" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {id === 'mastra' && (
        <>
          <rect width="34" height="22" rx="4.500" fill="#2A2533" />
          <path d="M7 15.500 12 7l5 8.500Z" fill="#FF6A3D" />
          <path d="M14 15.500 20.500 5 27 15.500Z" fill="#FFC24A" fillOpacity="0.9" />
        </>
      )}
      {id === 'amber' && (
        <>
          <rect width="34" height="22" rx="4.500" fill="#A85A00" />
          <circle cx="17" cy="11" r="6" fill="none" stroke="#FFE4B0" strokeWidth="2" />
          <circle cx="17" cy="11" r="2" fill="#FFE4B0" />
        </>
      )}
    </>
  );
}

function BrandGlyphs({brand}: {brand: BrandId | null}) {
  return (
    <span {...stylex.props(s.glyphs)}>
      {BRAND_IDS.map(id => (
        <svg
          key={id}
          viewBox="0 0 34 22"
          role="img"
          aria-label={BRANDS[id].name}
          {...stylex.props(s.glyph, brand !== null && brand !== id && s.glyphOff)}>
          <Glyph id={id} />
        </svg>
      ))}
    </span>
  );
}

function LarchMark() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <path d="M10 1 5.500 7h2L4 12h3l-4 5h14l-4-5h3l-3.500-5h2Z" fill="#5FCB95" />
    </svg>
  );
}

/** The card on file with the one-tap wallet. */
function SavedCard() {
  return (
    <svg viewBox="0 0 360 200" role="img" aria-label="Vexa card ending in 4021" {...stylex.props(s.walletCard)}>
      <defs>
        <linearGradient id="hc-saved" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1D5A43" />
          <stop offset="1" stopColor="#0C2A20" />
        </linearGradient>
        <clipPath id="hc-saved-clip">
          <rect width="360" height="200" rx="18" />
        </clipPath>
      </defs>
      <g clipPath="url(#hc-saved-clip)">
        <rect width="360" height="200" fill="url(#hc-saved)" />
        <path d="M150 200l58-86 34 44 40-66 78 108Z" fill="#2E7A5B" fillOpacity="0.55" />
        <path d="M210 200l46-60 26 30 28-42 50 72Z" fill="#69C99B" fillOpacity="0.32" />
        <rect x="24" y="62" width="42" height="31" rx="6" fill="#E9CF93" />
        <path d="M24 77h14M52 77h14M38 62v31M52 62v31" stroke="#A98A48" strokeWidth="1.500" />
        <g transform="translate(24 20)">
          <LarchMark />
        </g>
        <text x="50" y="36" fill="#FFFFFF" fontSize="17" fontWeight="650" fontFamily="var(--font-family-body)">
          Larch
        </text>
        <g transform="translate(294 22) scale(1.250)">
          <Glyph id="vexa" />
        </g>
        <text x="24" y="138" fill="#FFFFFF" fontSize="21" letterSpacing="2" fontFamily="var(--font-family-body)">
          •••• 4021
        </text>
        <text x="24" y="176" fill="#D5EBDF" fontSize="15" fontFamily="var(--font-family-body)">
          Rowan Ashby
        </text>
      </g>
    </svg>
  );
}

// ============= PARTS =============

function Problem({id, children}: {id?: string; children: ReactNode}) {
  return (
    <p id={id} {...stylex.props(s.bad)}>
      <span style={{display: 'inline-flex', paddingBlockStart: 2}}>
        <Icon icon={CircleAlertIcon} size="sm" color="inherit" />
      </span>
      {children}
    </p>
  );
}

interface CellProps {
  label: string;
  value: string;
  format: (text: string) => string;
  onChange: (value: string) => void;
  onLeave: () => void;
  placeholder: string;
  autoComplete?: string;
  isBad: boolean;
  problemId: string;
  isDisabled: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  place: 'top' | 'left' | 'right' | 'alone';
  hasLock?: boolean;
}

/** One field in a joined set. Typing in the middle of a number keeps the caret in place. */
function Cell(props: CellProps) {
  const {label, value, format, onChange, onLeave, placeholder, autoComplete} = props;
  const {isBad, problemId, isDisabled, inputRef, place, hasLock} = props;
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const next = format(field.value);
    const caret = field.selectionStart ?? field.value.length;
    const isAtEnd = caret >= field.value.length;
    const before = digitsOf(field.value.slice(0, caret)).length;
    onChange(next);
    if (isAtEnd) return;
    requestAnimationFrame(() => {
      let at = 0;
      for (let seen = 0; at < next.length && seen < before; at++) if (/\\d/.test(next[at])) seen++;
      field.setSelectionRange(at, at);
    });
  };
  return (
    <label
      {...stylex.props(
        s.cell,
        place === 'top' && s.cellTop,
        place === 'left' && s.cellLeft,
        place === 'right' && s.cellRight,
        place === 'alone' && s.cellAlone,
        isBad && s.cellBad,
      )}>
      <span {...stylex.props(s.cellLabel, isBad && s.cellLabelBad)}>{label}</span>
      <input
        ref={inputRef}
        inputMode="numeric"
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        disabled={isDisabled}
        aria-invalid={isBad}
        aria-describedby={isBad ? problemId : undefined}
        onChange={change}
        onBlur={onLeave}
        {...stylex.props(s.input)}
      />
      {hasLock && (
        <span {...stylex.props(s.cellIcon)}>
          <Icon icon={LockIcon} size="sm" color="secondary" />
        </span>
      )}
    </label>
  );
}

interface ChoiceProps {
  group: string;
  isOn: boolean;
  isDisabled: boolean;
  onChoose: () => void;
  title: string;
  detail?: string;
  end?: ReactNode;
  children?: ReactNode;
}

function Choice({group, isOn, isDisabled, onChoose, title, detail, end, children}: ChoiceProps) {
  return (
    <div {...stylex.props(s.row)}>
      <label {...stylex.props(s.rowHead, isOn && s.rowOn)}>
        <input
          type="radio"
          name={group}
          checked={isOn}
          disabled={isDisabled}
          onChange={onChoose}
          {...stylex.props(s.radio)}
        />
        <span aria-hidden="true" {...stylex.props(s.dot, isOn && s.dotOn)} />
        <span>
          {title}
          {detail && (
            <span {...stylex.props(s.small)} style={{marginInlineStart: 8, fontWeight: 400}}>
              {detail}
            </span>
          )}
        </span>
        {end}
      </label>
      {isOn && children && <div {...stylex.props(s.rowBody)}>{children}</div>}
    </div>
  );
}

// ============= PAGE =============

const EMPTY = {email: 'rowan.ashby@example.com', number: '', expiry: '', security: '', routing: '', account: ''};

export default function HostedCheckoutFlowTemplate() {
  const isStacked = useMediaQuery('(max-width: 959px)');
  // ---- the order ----
  const [cart, setCart] = useState<Partial<Record<ItemId, number>>>({candle: 2, fire: 1, carrier: 1});
  const [code, setCode] = useState<Code | null>(CODES[0]);
  const [isTypingCode, setIsTypingCode] = useState(false);
  const [codeText, setCodeText] = useState('');
  const [isCodeBad, setIsCodeBad] = useState(false);
  const [speed, setSpeed] = useState<SpeedId>('ground');
  const [place, setPlace] = useState(HOME);
  const [draft, setDraft] = useState<Place | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // ---- paying ----
  const [method, setMethod] = useState<Method>('card');
  const [fields, setFields] = useState(EMPTY);
  const [left, setLeft] = useState<FieldId[]>([]);
  const [isSaved, setIsSaved] = useState(true);
  const [status, setStatus] = useState<Status>('ready');
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [paidWith, setPaidWith] = useState('');
  const [answer, setAnswer] = useState('');
  const outcome = useRef<Status>('paid');
  const numberRef = useRef<HTMLInputElement>(null);
  const expiryRef = useRef<HTMLInputElement>(null);
  const securityRef = useRef<HTMLInputElement>(null);
  const routingRef = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const paidRef = useRef<HTMLDivElement>(null);

  // ---- the total ----
  const lines = ITEMS.filter(item => (cart[item.id] ?? 0) > 0);
  const subtotal = lines.reduce((sum, item) => sum + item.cents * (cart[item.id] ?? 0), 0);
  const off = code ? code.off(subtotal) : 0;
  const delivery = SPEEDS.find(option => option.id === speed) ?? SPEEDS[0];
  const tax = taxFor(place.zip);
  const taxCents = Math.round((subtotal - off) * (tax?.rate ?? 0));
  const total = subtotal - off + delivery.cents + taxCents;
  const quarter = Math.floor(total / 4);
  const quarters = LATER_DATES.map((_, i) => (i === 0 ? total - quarter * 3 : quarter));

  const isPaid = status === 'paid';
  const isBusy = status === 'sending' || status === 'asking';
  const brand = brandOf(digitsOf(fields.number));

  // ---- checks ----
  const problems: Record<FieldId, string | null> = {
    email: /^\\S+@\\S+\\.\\S+$/.test(fields.email) ? null : 'Enter an email so we can send your receipt.',
    number: numberProblem(fields.number),
    expiry: expiryProblem(fields.expiry),
    security: securityProblem(fields.security, brand),
    routing: routingProblem(fields.routing),
    account: fields.account.length >= 6 ? null : 'Enter your account number.',
  };
  const wanted: FieldId[] =
    method === 'bank' ? ['email', 'routing', 'account'] : ['email', 'number', 'expiry', 'security'];
  const show = (id: FieldId) => (left.includes(id) ? problems[id] : null);
  const cardProblem = show('number') ?? show('expiry') ?? show('security');
  const bankProblem = show('routing') ?? show('account');

  const set = (id: FieldId, value: string) => {
    setFields(prev => ({...prev, [id]: value}));
    if (status === 'refused' || status === 'unapproved') setStatus('ready');
  };
  const leave = (id: FieldId) => {
    if (fields[id] !== '') setLeft(prev => (prev.includes(id) ? prev : [...prev, id]));
  };
  const setNumber = (value: string) => {
    set('number', value);
    if (numberProblem(value) === null) expiryRef.current?.focus();
  };
  const setExpiry = (value: string) => {
    set('expiry', value);
    if (expiryProblem(value) === null) securityRef.current?.focus();
  };
  const useTestCard = (number: string) => {
    setFields(prev => ({...prev, number: formatNumber(number), expiry: '09 / 29', security: '314'}));
    setLeft([]);
    setStatus('ready');
  };

  // ---- sending ----
  useEffect(() => {
    if (status !== 'sending') return;
    const timer = setTimeout(() => setStatus(outcome.current), 1300);
    return () => clearTimeout(timer);
  }, [status]);
  useEffect(() => {
    if (isPaid) paidRef.current?.focus();
  }, [isPaid]);

  const send = (next: Status, using: string) => {
    outcome.current = next;
    setPaidWith(using);
    setStatus('sending');
  };
  const pay = () => {
    const wrong = wanted.find(id => problems[id] !== null);
    setLeft(wanted);
    if (wrong) {
      const refs = {
        email: emailRef,
        number: numberRef,
        expiry: expiryRef,
        security: securityRef,
        routing: routingRef,
        account: accountRef,
      };
      refs[wrong].current?.focus();
      return;
    }
    const digits = digitsOf(fields.number);
    if (method === 'bank') {
      send('paid', \`Bank account ending in \${fields.account.slice(-4)}\`);
      return;
    }
    const name = \`\${brand ? BRANDS[brand].name : 'Card'} ending in \${digits.slice(-4)}\`;
    send(digits === ASKS ? 'asking' : digits === REFUSED ? 'refused' : 'paid', name);
  };
  const again = () => {
    setStatus('ready');
    setFields(EMPTY);
    setLeft([]);
    setMethod('card');
    setAnswer('');
  };

  const applyCode = () => {
    const found = CODES.find(option => option.name === codeText.trim().toUpperCase());
    setIsCodeBad(!found);
    if (!found) return;
    setCode(found);
    setIsTypingCode(false);
    setCodeText('');
  };
  const add = (id: ItemId, by: number) =>
    setCart(prev => ({...prev, [id]: Math.max(0, (prev[id] ?? 0) + by)}));

  const draftTax = draft ? taxFor(draft.zip) : undefined;
  const isDraftOk =
    draft !== null &&
    draft.name.trim() !== '' &&
    draft.street.trim() !== '' &&
    draft.city.trim() !== '' &&
    draftTax !== undefined;

  const cardFields = (
    <>
      <div {...stylex.props(s.joined)}>
        <Cell
          label="Card number"
          place="top"
          placeholder="1234 1234 1234 1234"
          autoComplete="cc-number"
          format={formatNumber}
          value={fields.number}
          onChange={setNumber}
          onLeave={() => leave('number')}
          isBad={show('number') !== null}
          problemId="hc-card-problem"
          isDisabled={isBusy}
          inputRef={numberRef}
          hasLock
        />
        <Cell
          label="Expires"
          place="left"
          placeholder="MM / YY"
          autoComplete="cc-exp"
          format={formatExpiry}
          value={fields.expiry}
          onChange={setExpiry}
          onLeave={() => leave('expiry')}
          isBad={show('expiry') !== null}
          problemId="hc-card-problem"
          isDisabled={isBusy}
          inputRef={expiryRef}
        />
        <Cell
          label={brand === 'amber' ? 'Code on the front' : 'Code on the back'}
          place="right"
          placeholder={brand === 'amber' ? '1234' : '123'}
          autoComplete="cc-csc"
          format={text => digitsOf(text).slice(0, brand ? BRANDS[brand].code : 4)}
          value={fields.security}
          onChange={value => set('security', value)}
          onLeave={() => leave('security')}
          isBad={show('security') !== null}
          problemId="hc-card-problem"
          isDisabled={isBusy}
          inputRef={securityRef}
        />
      </div>
      {cardProblem && <Problem id="hc-card-problem">{cardProblem}</Problem>}
      <div {...stylex.props(s.tests)}>
        <span {...stylex.props(s.small)}>Test cards</span>
        {TEST_CARDS.map(card => (
          <button
            key={card.number}
            type="button"
            disabled={isBusy}
            {...stylex.props(s.link)}
            onClick={() => useTestCard(card.number)}>
            {card.label}
          </button>
        ))}
      </div>
    </>
  );

  const order = (
    <aside aria-label="Your order" {...stylex.props(s.side)}>
      <div {...stylex.props(s.order)}>
        <div {...stylex.props(s.shop)}>
          <ShopMark />
          Fern &amp; Flint
          <span {...stylex.props(s.testTag)}>Test mode</span>
        </div>
        <div {...stylex.props(s.owed)}>
          <div {...stylex.props(s.grow)}>
            <span {...stylex.props(s.owedName)}>{isPaid ? 'You paid' : 'You pay'}</span>
            <span aria-live="polite" {...stylex.props(s.owedTotal)}>
              {dollars(total)}
            </span>
          </div>
          {isStacked && (
            <button
              type="button"
              aria-expanded={isOpen}
              {...stylex.props(s.sideButton)}
              style={{marginBlockEnd: 6}}
              onClick={() => setIsOpen(!isOpen)}>
              {isOpen ? 'Hide order' : 'See order'}
              <span style={{display: 'inline-flex', transform: isOpen ? 'rotate(180deg)' : 'none'}}>
                <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
              </span>
            </button>
          )}
        </div>
        <div {...stylex.props(s.fold, isOpen && s.foldOpen)}>
          <ul {...stylex.props(s.items)}>
            {lines.map(item => {
              const amount = cart[item.id] ?? 0;
              const canChange = item.id === 'candle' && !isPaid;
              return (
                <li key={item.id} {...stylex.props(s.item)}>
                  <Art id={item.id} />
                  <div {...stylex.props(s.grow)}>
                    <span {...stylex.props(s.itemName)}>{item.name}</span>
                    {canChange ? (
                      <span {...stylex.props(s.stepper)}>
                        <button
                          type="button"
                          aria-label="One fewer candle"
                          disabled={amount <= 1 || isBusy}
                          {...stylex.props(s.sideButton, s.stepButton)}
                          onClick={() => add(item.id, -1)}>
                          <Icon icon={MinusIcon} size="xsm" color="inherit" />
                        </button>
                        <span aria-live="polite" {...stylex.props(s.stepValue)}>
                          {amount}
                        </span>
                        <button
                          type="button"
                          aria-label="One more candle"
                          disabled={amount >= 9 || isBusy}
                          {...stylex.props(s.sideButton, s.stepButton)}
                          onClick={() => add(item.id, 1)}>
                          <Icon icon={PlusIcon} size="xsm" color="inherit" />
                        </button>
                      </span>
                    ) : (
                      <span {...stylex.props(s.soft)}>
                        {amount > 1 ? \`\${amount} of them\` : item.detail}
                      </span>
                    )}
                  </div>
                  <span {...stylex.props(s.itemEnd)}>
                    {dollars(item.cents * amount)}
                    {amount > 1 && <span {...stylex.props(s.soft)}>{dollars(item.cents)} each</span>}
                    {item.id === 'mist' && !isPaid && (
                      <button
                        type="button"
                        disabled={isBusy}
                        {...stylex.props(s.sideButton, s.sideLink)}
                        style={{display: 'flex', marginInlineStart: 'auto'}}
                        onClick={() => add('mist', -1)}>
                        Remove
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
            {!cart.mist && !isPaid && (
              <li {...stylex.props(s.item)}>
                <Art id="mist" />
                <div {...stylex.props(s.grow)}>
                  <span {...stylex.props(s.itemName)}>{ITEMS[3].name}</span>
                  <span {...stylex.props(s.soft)}>
                    {ITEMS[3].detail}, {dollars(ITEMS[3].cents)}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={\`Add \${ITEMS[3].name}\`}
                  disabled={isBusy}
                  {...stylex.props(s.sideButton)}
                  onClick={() => add('mist', 1)}>
                  Add
                </button>
              </li>
            )}
          </ul>
          <dl {...stylex.props(s.sums)}>
            <div {...stylex.props(s.sum)}>
              <dt {...stylex.props(s.sumName)}>Items</dt>
              <dd {...stylex.props(s.sumValue)}>{dollars(subtotal)}</dd>
            </div>
            {code ? (
              <div {...stylex.props(s.sum)}>
                <dt {...stylex.props(s.sumName)}>
                  <span
                    {...stylex.props(s.code)}
                    style={isPaid ? {paddingInlineEnd: 9} : undefined}>
                    {code.name}
                    {!isPaid && (
                      <button
                        type="button"
                        aria-label={\`Remove \${code.name}\`}
                        disabled={isBusy}
                        {...stylex.props(s.sideButton, s.codeOff)}
                        onClick={() => setCode(null)}>
                        <Icon icon={XIcon} size="xsm" color="inherit" />
                      </button>
                    )}
                  </span>
                  {code.label}
                </dt>
                <dd {...stylex.props(s.sumValue)}>−{dollars(off)}</dd>
              </div>
            ) : isTypingCode ? (
              <div {...stylex.props(s.sum)}>
                <form
                  {...stylex.props(s.codeForm)}
                  onSubmit={event => {
                    event.preventDefault();
                    applyCode();
                  }}>
                  <input
                    aria-label="Discount code"
                    placeholder="Try WELCOME10"
                    autoFocus
                    value={codeText}
                    aria-invalid={isCodeBad}
                    onChange={event => {
                      setCodeText(event.target.value);
                      setIsCodeBad(false);
                    }}
                    {...stylex.props(s.codeInput)}
                  />
                  <button type="submit" {...stylex.props(s.sideButton)}>
                    Apply
                  </button>
                </form>
              </div>
            ) : (
              !isPaid && (
                <div {...stylex.props(s.sum)}>
                  <dt>
                    <button
                      type="button"
                      {...stylex.props(s.sideButton, s.sideLink)}
                      onClick={() => setIsTypingCode(true)}>
                      Add a discount code
                    </button>
                  </dt>
                </div>
              )
            )}
            {isCodeBad && (
              <p role="alert" {...stylex.props(s.codeBad)}>
                We don’t have a code by that name.
              </p>
            )}
            <div {...stylex.props(s.sum)}>
              <dt {...stylex.props(s.sumName)}>Delivery</dt>
              <dd {...stylex.props(s.sumValue)}>{dollars(delivery.cents)}</dd>
            </div>
            <div {...stylex.props(s.sum)}>
              <dt {...stylex.props(s.sumName)}>
                {tax && tax.rate > 0
                  ? \`Tax in \${tax.state}, \${Number((tax.rate * 100).toFixed(3))}%\`
                  : \`No sales tax in \${tax?.state ?? 'your state'}\`}
              </dt>
              <dd {...stylex.props(s.sumValue)}>{dollars(taxCents)}</dd>
            </div>
            <div {...stylex.props(s.sum, s.sumLast)}>
              <dt {...stylex.props(s.sumLastPart)}>Total</dt>
              <dd {...stylex.props(s.sumValue, s.sumLastPart)}>{dollars(total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </aside>
  );

  const receipt = (
    <div ref={paidRef} tabIndex={-1} {...stylex.props(s.paid)}>
      <svg viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(s.tick)}>
        <circle cx="30" cy="30" r="30" fill="var(--color-accent)" />
        <path
          d="M18 31l8.500 8.500L43 22"
          fill="none"
          stroke="var(--color-on-accent)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...stylex.props(s.tickLine)}
        />
      </svg>
      <h1 {...stylex.props(s.paidTitle)}>Thank you, {place.name.trim().split(' ')[0]}</h1>
      <p {...stylex.props(s.paidText)}>Your receipt is on its way to {fields.email}.</p>
      <dl {...stylex.props(s.slip)}>
        <div {...stylex.props(s.slipRow)}>
          <dt {...stylex.props(s.slipName)}>Arrives</dt>
          <dd {...stylex.props(s.slipValue)}>{delivery.day}</dd>
        </div>
        <div {...stylex.props(s.slipRow)}>
          <dt {...stylex.props(s.slipName)}>Going to</dt>
          <dd {...stylex.props(s.slipValue)}>
            {place.street}, {place.city}
          </dd>
        </div>
        <div {...stylex.props(s.slipRow)}>
          <dt {...stylex.props(s.slipName)}>Paid with</dt>
          <dd {...stylex.props(s.slipValue)}>
            {paidWith}
            {isSaved && method !== 'bank' && !paidWith.startsWith('Larch') && ', saved for next time'}
          </dd>
        </div>
        {method === 'later' && !paidWith.startsWith('Larch') && (
          <div {...stylex.props(s.slipRow)}>
            <dt {...stylex.props(s.slipName)}>Next payment</dt>
            <dd {...stylex.props(s.slipValue)}>
              {dollars(quarters[1])} on {LATER_DATES[1]}
            </dd>
          </div>
        )}
        <div {...stylex.props(s.slipRow)}>
          <dt {...stylex.props(s.slipName)}>Order</dt>
          <dd {...stylex.props(s.slipValue)}>FF 20714</dd>
        </div>
      </dl>
      <Button label="Start the test over" variant="secondary" onClick={again} />
    </div>
  );

  const form = (
    <form
      noValidate
      aria-label="Payment"
      {...stylex.props(s.pay)}
      onSubmit={event => {
        event.preventDefault();
        if (!isBusy) pay();
      }}>
      <button
        type="button"
        disabled={isBusy}
        {...stylex.props(s.express)}
        onClick={() => setIsWalletOpen(true)}>
        <LarchMark />
        Pay with Larch
      </button>
      <div {...stylex.props(s.or)}>
        <span {...stylex.props(s.orLine)} />
        or fill it in
        <span {...stylex.props(s.orLine)} />
      </div>
      <TextInput
        ref={emailRef}
        label="Email for your receipt"
        type="email"
        size="lg"
        width="100%"
        autoComplete="email"
        controlStyle={{height: 44, borderRadius: 11, paddingInline: 13, fontSize: 16}}
        value={fields.email}
        isDisabled={isBusy}
        onChange={value => set('email', value)}
        onBlur={() => leave('email')}
        status={show('email') ? {type: 'error', message: show('email') ?? ''} : undefined}
      />
      <fieldset {...stylex.props(s.group)}>
        <legend {...stylex.props(s.legend)}>
          Delivery
          <span {...stylex.props(s.num)}>
            <button
              type="button"
              disabled={isBusy}
              aria-label={\`Change address, now \${place.street}, \${place.city}\`}
              {...stylex.props(s.link)}
              onClick={() => setDraft(place)}>
              To {place.street}
            </button>
          </span>
        </legend>
        <div {...stylex.props(s.rows)}>
          {SPEEDS.map(option => (
            <Choice
              key={option.id}
              group="hc-speed"
              isOn={speed === option.id}
              isDisabled={isBusy}
              onChoose={() => setSpeed(option.id)}
              title={option.day}
              detail={isStacked ? undefined : option.how}
              end={<span {...stylex.props(s.num)}>{dollars(option.cents)}</span>}
            />
          ))}
        </div>
      </fieldset>
      <fieldset {...stylex.props(s.group)}>
        <legend {...stylex.props(s.legend)}>Pay with</legend>
        <div {...stylex.props(s.rows)}>
          <Choice
            group="hc-method"
            isOn={method === 'card'}
            isDisabled={isBusy}
            onChoose={() => setMethod('card')}
            title="Card"
            end={<BrandGlyphs brand={brand} />}>
            {cardFields}
          </Choice>
          <Choice
            group="hc-method"
            isOn={method === 'bank'}
            isDisabled={isBusy}
            onChoose={() => setMethod('bank')}
            title="Bank account">
            <div {...stylex.props(s.joined, s.apart)}>
              <Cell
                label="Routing number"
                place="alone"
                placeholder="123456780"
                format={text => digitsOf(text).slice(0, 9)}
                value={fields.routing}
                onChange={value => {
                  set('routing', value);
                  if (routingProblem(value) === null) accountRef.current?.focus();
                }}
                onLeave={() => leave('routing')}
                isBad={show('routing') !== null}
                problemId="hc-bank-problem"
                isDisabled={isBusy}
                inputRef={routingRef}
              />
              <Cell
                label="Account number"
                place="alone"
                placeholder="000123456789"
                format={text => digitsOf(text).slice(0, 17)}
                value={fields.account}
                onChange={value => set('account', value)}
                onLeave={() => leave('account')}
                isBad={show('account') !== null}
                problemId="hc-bank-problem"
                isDisabled={isBusy}
                inputRef={accountRef}
              />
            </div>
            {bankProblem && <Problem id="hc-bank-problem">{bankProblem}</Problem>}
            <p {...stylex.props(s.small, s.gapTop)}>
              Fern &amp; Flint takes {dollars(total)} from this account once, in about four days.
            </p>
          </Choice>
          <Choice
            group="hc-method"
            isOn={method === 'later'}
            isDisabled={isBusy}
            onChoose={() => setMethod('later')}
            title="Four payments"
            end={
              <span {...stylex.props(s.small, s.num)} style={{fontWeight: 400}}>
                No interest
              </span>
            }>
            <dl {...stylex.props(s.quarters)} style={{marginBlockEnd: 14}}>
              {quarters.map((cents, i) => (
                <div key={LATER_DATES[i]}>
                  <div {...stylex.props(s.quarterBar, i === 0 && s.quarterNow)} />
                  <dt {...stylex.props(s.small)}>{LATER_DATES[i]}</dt>
                  <dd {...stylex.props(s.quarterValue)}>{dollars(cents)}</dd>
                </div>
              ))}
            </dl>
            {cardFields}
          </Choice>
        </div>
      </fieldset>
      {method !== 'bank' && (
        <CheckboxInput
          label="Save this card for next time"
          value={isSaved}
          isDisabled={isBusy}
          onChange={setIsSaved}
        />
      )}
      {(status === 'refused' || status === 'unapproved') && (
        <p role="alert" {...stylex.props(s.refusal)}>
          <Icon icon={CircleAlertIcon} size="sm" color="inherit" />
          <span>
            {status === 'refused'
              ? 'Your bank turned this card down, so nothing was charged. Try another card.'
              : 'Your bank didn’t get your OK, so nothing was charged. You can try again.'}
          </span>
        </p>
      )}
      <div>
        <button type="submit" disabled={isBusy} {...stylex.props(s.payButton)}>
          {isBusy ? (
            <>
              <Spinner size="sm" shade="inherit" aria-label="Paying" />
              {status === 'asking' ? 'Waiting for your bank' : 'Paying'}
            </>
          ) : (
            \`Pay \${dollars(method === 'later' ? quarters[0] : total)}\${method === 'later' ? ' today' : ''}\`
          )}
        </button>
        <p {...stylex.props(s.foot)}>
          <Icon icon={LockIcon} size="sm" color="inherit" />
          The shop never sees your payment details.
        </p>
      </div>
    </form>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      {order}
      <main {...stylex.props(s.main)}>{isPaid ? receipt : form}</main>

      <Dialog isOpen={isWalletOpen} onOpenChange={setIsWalletOpen} width={400}>
        <DialogHeader title="Pay with Larch" onOpenChange={setIsWalletOpen} />
        <div {...stylex.props(s.sheet)}>
          <SavedCard />
          <p {...stylex.props(s.sheetText)}>
            Arrives {delivery.day} at {place.street}.
          </p>
          <button
            type="button"
            {...stylex.props(s.payButton)}
            onClick={() => {
              setIsWalletOpen(false);
              send('paid', 'Larch, Vexa ending in 4021');
            }}>
            Pay {dollars(total)}
          </button>
        </div>
      </Dialog>

      <Dialog
        isOpen={status === 'asking'}
        onOpenChange={next => {
          if (!next) setStatus('unapproved');
        }}
        width={400}
        purpose="form">
        <DialogHeader title="Your bank needs your OK" onOpenChange={() => setStatus('unapproved')} />
        <form
          {...stylex.props(s.sheet)}
          onSubmit={event => {
            event.preventDefault();
            if (answer.length === 6) send('paid', paidWith);
          }}>
          <p {...stylex.props(s.sheetText)}>
            They texted a code to your phone for this {dollars(total)} payment. In test mode, any six
            digits work.
          </p>
          <TextInput
            label="Code from your bank"
            size="lg"
            width="100%"
            placeholder="123456"
            autoComplete="one-time-code"
            hasAutoFocus
            value={answer}
            onChange={value => setAnswer(digitsOf(value).slice(0, 6))}
          />
          <div {...stylex.props(s.sheetEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setStatus('unapproved')} />
            <Button label="Confirm" variant="primary" type="submit" isDisabled={answer.length < 6} />
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={draft !== null}
        onOpenChange={next => {
          if (!next) setDraft(null);
        }}
        width={440}
        purpose="form">
        <DialogHeader title="Where should it go?" onOpenChange={() => setDraft(null)} />
        {draft && (
          <form
            {...stylex.props(s.sheet)}
            onSubmit={event => {
              event.preventDefault();
              if (!isDraftOk) return;
              setPlace(draft);
              setDraft(null);
            }}>
            <TextInput
              label="Name"
              width="100%"
              autoComplete="name"
              value={draft.name}
              onChange={name => setDraft({...draft, name})}
            />
            <TextInput
              label="Street"
              width="100%"
              autoComplete="street-address"
              value={draft.street}
              onChange={street => setDraft({...draft, street})}
            />
            <div {...stylex.props(s.pair)}>
              <TextInput
                label="City"
                width="100%"
                value={draft.city}
                onChange={city => setDraft({...draft, city})}
              />
              <TextInput
                label="ZIP"
                width="100%"
                autoComplete="postal-code"
                value={draft.zip}
                onChange={zip => setDraft({...draft, zip: digitsOf(zip).slice(0, 5)})}
                status={
                  draft.zip.length === 5 && !draftTax
                    ? {type: 'error', message: 'We don’t deliver there.'}
                    : undefined
                }
              />
            </div>
            <div {...stylex.props(s.sheetEnd)}>
              <Button label="Cancel" variant="ghost" onClick={() => setDraft(null)} />
              <Button
                label="Use this address"
                variant="primary"
                type="submit"
                isDisabled={!isDraftOk || draft.zip.length < 5}
              />
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};