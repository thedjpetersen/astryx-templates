var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ostra Coffee checkout: the cart on the left, paying on the right.
 *
 * Frame: two halves of the window that scroll on their own. The left half is
 * the cart itself, not a copy of it, so quantities, the promo code and the
 * extras can change up to the moment you pay. The right half is one form:
 * express pay, contact, address, delivery speed, payment. After paying, the
 * right half turns into the receipt and the cart locks.
 *
 * The left half sets color-scheme: dark, so every Astryx token inside it
 * resolves to its dark value and reads on the green in both themes.
 *
 * Interaction contract:
 *   quantity, remove, extras   change every total at once
 *   promo code                 FIRSTPOUR takes 15% off; SHIPFREE drops delivery
 *   address                    three letters offer matches; one click fills it
 *   delivery speed             prices follow the cart: standard is free over $150
 *   card                       formats as you type, knows its brand, checks digits
 *   Pay                        lists what is missing, then runs, then confirms
 *
 * Responsive contract:
 *   >=960px  cart | form
 *   <960px   one column; the cart folds into a bar that shows the total
 *   <480px   city, state and ZIP keep one row; express buttons stack
 *
 * Fixture policy: today is Wednesday, July 8, 2026. No clock, no network.
 */

import {useId, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BikeIcon, CheckIcon, ChevronDownIcon, CreditCardIcon, LandmarkIcon, LockIcon, MinusIcon, PackageIcon, PlusIcon, ShoppingBagIcon, TagIcon, TruckIcon, XIcon} from 'lucide-react';

// ============= CART ART (80 x 80) =============

type ItemId = 'kettle' | 'grinder' | 'beans' | 'dripper' | 'papers';

function ItemArt({id}: {id: ItemId}): ReactNode {
  switch (id) {
    case 'kettle':
      return (
        <g>
          <path d="M26 40 C10 38 14 22 6 20 L9 15 C22 18 18 32 30 33z" fill="#AEB7B4" />
          <path d="M56 30 C76 26 76 54 58 54" fill="none" stroke="#2B2F2E" strokeWidth="5" strokeLinecap="round" />
          <path d="M28 30 H56 L62 62 Q62 66 58 66 H26 Q22 66 22 62z" fill="#DDE3E0" />
          <path d="M48 30 H56 L62 62 Q62 66 58 66 H50z" fill="#B3BCB8" />
          <path d="M28 30 Q42 18 56 30z" fill="#C8D0CD" />
          <circle cx="42" cy="21" r="3.6" fill="#2B2F2E" />
          <path d="M18 66 H66 V71 H18z" fill="#2B2F2E" />
          <circle cx="42" cy="68.5" r="1.4" fill="#F0B35C" />
        </g>
      );
    case 'grinder':
      return (
        <g>
          <path d="M28 10 H54 L51 28 H31z" fill="#C7D6D0" opacity="0.65" />
          <path d="M31 20 H51 L50 28 H32z" fill="#7A4D2E" />
          <path d="M26 8 H56 V12 H26z" fill="#2B2F2E" />
          <path d="M27 28 H55 V52 H27z" fill="#F2EDE2" />
          <path d="M45 28 H55 V52 H45z" fill="#D8D0C0" />
          <circle cx="38" cy="40" r="6.5" fill="#E4794A" />
          <path d="M38 40 L42 36" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M30 52 H52 L50 66 H32z" fill="#9DB3AB" />
          <path d="M31.5 60 H50.8 L50 66 H32z" fill="#6D4529" />
          <path d="M24 66 H58 V71 H24z" fill="#2B2F2E" />
        </g>
      );
    case 'beans':
      return (
        <g>
          <path d="M22 18 H58 L60 68 Q60 71 57 71 H23 Q20 71 20 68z" fill="#E4794A" />
          <path d="M48 18 H58 L60 68 Q60 71 57 71 H49z" fill="#BF5B30" />
          <path d="M22 18 L24 10 H56 L58 18z" fill="#F29A6E" />
          <path d="M20 16 H60 V20 H20z" fill="#9C4622" />
          <rect x="26" y="32" width="24" height="26" rx="2" fill="#FBF1E4" />
          <path d="M38 37 C31 39 31 50 38 52 C45 50 45 39 38 37z M38 37 C35 43 41 46 38 52" fill="#6D4529" stroke="#FBF1E4" strokeWidth="1.2" />
        </g>
      );
    case 'dripper':
      return (
        <g>
          <path d="M20 22 H60 L46 48 H34z" fill="#F2EDE2" />
          <path d="M50 22 H60 L46 48 H41z" fill="#D8D0C0" />
          <path d="M27 24 L36 46 M34 24 L39 46 M46 24 L41 46 M53 24 L44 46" stroke="#C5BBA8" strokeWidth="1.4" />
          <path d="M60 25 C72 24 70 38 56 37" fill="none" stroke="#D8D0C0" strokeWidth="4" />
          <path d="M24 48 H56 V52 H24z" fill="#F2EDE2" />
          <path d="M28 54 H52 L55 68 Q55 71 52 71 H28 Q25 71 25 68z" fill="#C7D6D0" opacity="0.7" />
          <path d="M26 62 H54 L55 68 Q55 71 52 71 H28 Q25 71 25 68z" fill="#6D4529" />
        </g>
      );
    case 'papers':
      return (
        <g>
          <path d="M16 24 H64 L48 62 H32z" fill="#D9CDB6" />
          <path d="M19 20 H67 L51 58 H35z" fill="#EFE6D4" />
          <path d="M22 16 H70 L54 54 H38z" fill="#FBF5E9" />
          <path d="M64 16 L49 54" stroke="#D9CDB6" strokeWidth="1.4" strokeDasharray="2 2" />
        </g>
      );
  }
}

// ============= DATA (money in cents) =============

interface Item {
  id: ItemId;
  name: string;
  detail: string;
  price: number;
}

const ITEMS: Record<ItemId, Item> = {
  kettle: {id: 'kettle', name: 'Swan kettle', detail: 'Brushed steel, 0.9 L', price: 14900},
  grinder: {id: 'grinder', name: 'Single dose grinder', detail: 'Cream, 58 mm burrs', price: 21900},
  beans: {id: 'beans', name: 'Yirgacheffe beans', detail: '340 g, whole', price: 2150},
  dripper: {id: 'dripper', name: 'Cone dripper', detail: 'Porcelain, two cups', price: 3200},
  papers: {id: 'papers', name: 'Paper filters', detail: '100, unbleached', price: 900},
};

interface CartLine {
  id: ItemId;
  qty: number;
}

type SpeedId = 'standard' | 'express' | 'courier';

const SPEEDS: {id: SpeedId; name: string; when: string; long: string; price: number; icon: typeof TruckIcon}[] = [
  {id: 'standard', name: 'Standard', when: 'Tue, Jul 14', long: 'Tuesday, July 14', price: 800, icon: PackageIcon},
  {id: 'express', name: 'Express', when: 'Fri, Jul 10', long: 'Friday, July 10', price: 1800, icon: TruckIcon},
  {id: 'courier', name: 'Bike courier', when: 'Today by 8 PM', long: 'today by 8 PM', price: 2600, icon: BikeIcon},
];

const FREE_OVER = 15000;
const TAX = 0.08625;

const PROMOS: Record<string, string> = {
  FIRSTPOUR: '15% off your first order',
  SHIPFREE: 'Free delivery at any speed',
};

interface Address {
  name: string;
  street: string;
  unit: string;
  city: string;
  state: string;
  zip: string;
}

const PLACES: Omit<Address, 'name' | 'unit'>[] = [
  {street: '418 Valencia Street', city: 'San Francisco', state: 'CA', zip: '94103'},
  {street: '418 Vallejo Street', city: 'San Francisco', state: 'CA', zip: '94133'},
  {street: '1200 Valley Street', city: 'San Francisco', state: 'CA', zip: '94131'},
  {street: '55 Hayes Street', city: 'San Francisco', state: 'CA', zip: '94102'},
  {street: '2900 Mission Street', city: 'San Francisco', state: 'CA', zip: '94110'},
];

const money = (cents: number) => (cents / 100).toLocaleString('en-US', {style: 'currency', currency: 'USD'});
const digits = (text: string) => text.replace(/\\D/g, '');

type Brand = 'visa' | 'mastercard' | 'amex' | 'unknown';

function brandOf(number: string): Brand {
  if (number.startsWith('4')) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'mastercard';
  if (/^3[47]/.test(number)) return 'amex';
  return 'unknown';
}

/** The check digit rule every card number follows. */
function isCardNumber(number: string) {
  if (number.length < 15) return false;
  const sum = [...number].reverse().reduce((total, d, i) => {
    const n = Number(d) * (i % 2 ? 2 : 1);
    return total + (n > 9 ? n - 9 : n);
  }, 0);
  return sum % 10 === 0;
}

const spaceCard = (text: string) => digits(text).slice(0, 16).replace(/(\\d{4})(?=\\d)/g, '$1 ');

function spaceExpiry(text: string) {
  const d = digits(text).slice(0, 4);
  return d.length > 2 ? \`\${d.slice(0, 2)} / \${d.slice(2)}\` : d;
}

/** Good until the end of its month; the fixture month is July 2026. */
function isExpiry(text: string) {
  const d = digits(text);
  const month = Number(d.slice(0, 2));
  const year = Number(d.slice(2));
  return d.length === 4 && month >= 1 && month <= 12 && (year > 26 || (year === 26 && month >= 7));
}

// ============= STYLES =============

const VARS = {
  '--ostra': 'light-dark(#0F6352, #7FD6C0)',
  '--ostra-on': 'light-dark(#FFFFFF, #062720)',
  '--ostra-soft': 'light-dark(rgba(15, 99, 82, 0.08), rgba(127, 214, 192, 0.12))',
  '--side': '#143F36',
  '--page': 'light-dark(#FFFFFF, #161817)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 479px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const draw = stylex.keyframes({from: {strokeDashoffset: 48}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  root: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gridTemplateRows: {default: 'minmax(0, 1fr)', [NARROW]: 'auto 1fr'}, height: {default: '100dvh', [NARROW]: 'auto'}, minHeight: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},
  between: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},

  // ---- cart ----
  side: {colorScheme: 'dark', color: 'var(--color-text-primary)', backgroundColor: 'var(--side)', overflowY: {default: 'auto', [NARROW]: 'visible'}, display: 'flex', justifyContent: {default: 'flex-end', [NARROW]: 'center'}},
  sideInner: {width: '100%', maxWidth: 560, paddingInline: {default: 56, [NARROW]: 20}, paddingTop: {default: 40, [NARROW]: 16}, paddingBottom: {default: 40, [NARROW]: 16}, display: 'flex', flexDirection: 'column', gap: {default: 28, [NARROW]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', fontWeight: 600},
  due: {fontSize: '2.5rem', lineHeight: '48px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-family-heading)'},
  fold: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 48, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '0.9375rem', cursor: 'pointer', borderRadius: 8, outline: RING},
  foldIcon: {display: 'grid', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  foldOpen: {transform: 'rotate(180deg)'},
  lines: {display: 'flex', flexDirection: 'column', gap: 18},
  line: {display: 'flex', gap: 16},
  art: {width: 76, height: 76, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.09)', flexShrink: 0},
  lineName: {fontSize: '0.9375rem', fontWeight: 600},
  stepper: {display: 'inline-flex', alignItems: 'center', height: 32, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.09)'},
  qty: {minWidth: 20, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  extra: {display: 'flex', alignItems: 'center', gap: 14, padding: 10, paddingInlineEnd: 14, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.22)'},
  extraArt: {width: 52, height: 52, flexShrink: 0},
  sums: {display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'rgba(255, 255, 255, 0.16)'},
  sum: {display: 'flex', justifyContent: 'space-between', gap: 12, fontVariantNumeric: 'tabular-nums'},
  grand: {fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 600, paddingTop: 10},
  code: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: '10px 4px', borderRadius: 14, backgroundColor: 'rgba(255, 255, 255, 0.12)', fontWeight: 600},
  codeRow: {display: 'flex', gap: 8, alignItems: 'flex-start'},
  save: {color: '#9FE5CF'},

  // ---- form ----
  main: {overflowY: {default: 'auto', [NARROW]: 'visible'}, display: 'flex', justifyContent: {default: 'flex-start', [NARROW]: 'center'}},
  form: {width: '100%', maxWidth: 560, paddingInline: {default: 56, [NARROW]: 20}, paddingBlock: {default: 40, [NARROW]: 24}, display: 'flex', flexDirection: 'column', gap: 30},
  express: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 10},
  wallet: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, borderWidth: 0, borderRadius: 14, fontFamily: 'inherit', fontSize: '1.0625rem', fontWeight: 600, cursor: 'pointer', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', outline: RING, outlineOffset: 2, opacity: {default: 1, [HOVER]: {default: 1, ':hover': 0.88}, ':disabled': 0.4}},
  walletOther: {backgroundColor: 'transparent', color: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  or: {display: 'flex', alignItems: 'center', gap: 12, color: 'var(--color-text-secondary)'},
  rule: {height: 1, flexGrow: 1, backgroundColor: 'var(--color-border)'},
  h2: {margin: 0, marginBottom: 12, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 600},

  sheet: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', borderRadius: 14, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  cell: {position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1, minWidth: 0, height: 60, paddingInline: 14, borderRadius: 13, outline: {default: 'none', ':focus-within': '2px solid var(--ostra)'}, outlineOffset: -1, zIndex: {default: 0, ':focus-within': 2}},
  span: (n: string) => ({gridColumn: n}),
  topLine: {'::before': {content: '""', position: 'absolute', insetInline: 0, top: -0.5, height: 1, backgroundColor: 'var(--color-border)'}},
  sideLine: {'::after': {content: '""', position: 'absolute', insetBlock: 0, insetInlineStart: -0.5, width: 1, backgroundColor: 'var(--color-border)'}},
  cellLabel: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  cellBad: {color: 'var(--color-text-error)', fontWeight: 600},
  input: {width: '100%', height: 24, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: '1rem', fontVariantNumeric: 'tabular-nums', outline: 'none', '::placeholder': {color: 'var(--color-text-disabled)'}},
  end: {position: 'absolute', insetInlineEnd: 12, top: 16, display: 'flex', gap: 4},
  bad: {display: 'block', marginTop: 8, color: 'var(--color-text-error)'},
  places: {position: 'absolute', insetInline: -1, top: 120, zIndex: 6, padding: 6, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)'},
  place: {display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%', minHeight: 44, alignItems: 'center', paddingInline: 10, borderWidth: 0, borderRadius: 10, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: '0.9375rem', textAlign: 'start', cursor: 'pointer', outline: RING},

  picks: {display: 'flex', flexDirection: 'column', borderRadius: 14, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', overflow: 'hidden'},
  pick: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 58, paddingInline: 14, borderWidth: 0, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: '0.9375rem', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -3},
  pickOn: {backgroundColor: 'var(--ostra-soft)'},
  pickLine: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  radio: {display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 9, flexShrink: 0, boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
  radioOn: {boxShadow: 'inset 0 0 0 5.5px var(--ostra)'},
  pickBody: {padding: '4px 14px 16px'},
  two: {display: 'flex', flexDirection: 'column'},

  pay: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%', height: 52, borderWidth: 0, borderRadius: 16, backgroundColor: 'var(--ostra)', color: 'var(--ostra-on)', fontFamily: 'inherit', fontSize: '1.0625rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', cursor: {default: 'pointer', ':disabled': 'default'}, opacity: {default: 1, [HOVER]: {default: 1, ':hover': 0.9}, ':disabled': 0.55}, outline: RING, outlineOffset: 3},
  safe: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, color: 'var(--color-text-secondary)'},
  link: {padding: 0, minHeight: 24, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--ostra)', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', borderRadius: 6, outline: RING, outlineOffset: 2, textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}}},

  // ---- done ----
  done: {justifyContent: 'center', minHeight: {default: '100%', [NARROW]: 0}},
  tick: {strokeDasharray: 48, animationName: {default: draw, [CALM]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'ease-out'},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.75rem', lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.02em'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  facts: {display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 24, rowGap: 12, margin: 0, paddingBlock: 20, borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)', fontSize: '0.9375rem', lineHeight: '22px'},
  fact: {margin: 0},
  actions: {display: 'flex', gap: 10, flexWrap: 'wrap'},
});

// ============= PIECES =============

function OstraMark() {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M14 2 C22 2 26 8 26 14 C26 21 21 26 14 26 C7 26 2 21 2 14 C2 8 6 2 14 2z" fill="#F2EDE2" />
      <path d="M14 26 C14 19 7 19 7 12 M14 26 C14 17 14 14 14 7 M14 26 C14 19 21 19 21 12" fill="none" stroke="#133B33" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function BrandMark({brand}: {brand: Brand}) {
  if (brand === 'unknown') return <Icon icon={CreditCardIcon} color="secondary" />;
  const fill = {visa: '#1F3F96', mastercard: '#2A2C31', amex: '#2A72B8'}[brand];
  return (
    <svg viewBox="0 0 40 26" width="40" height="26" role="img" aria-label={brand} style={{display: 'block'}}>
      <rect width="40" height="26" rx="5" fill={fill} />
      {brand === 'mastercard' ? (
        <g>
          <circle cx="16" cy="13" r="7" fill="#E2412E" />
          <circle cx="24" cy="13" r="7" fill="#F0A02F" opacity="0.9" />
        </g>
      ) : (
        <text x="20" y="17.4" textAnchor="middle" fontSize={brand === 'visa' ? 11.5 : 9} fontWeight="800" fontStyle={brand === 'visa' ? 'italic' : 'normal'} fill="#FFFFFF" fontFamily="var(--font-family-body)">
          {brand === 'visa' ? 'VISA' : 'AMEX'}
        </text>
      )}
    </svg>
  );
}

interface CellProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  column: string;
  isBad?: boolean;
  placeholder?: string;
  autoComplete?: string;
  mode?: 'text' | 'numeric';
  hasTop?: boolean;
  hasSide?: boolean;
  onBlur?: () => void;
  onFocus?: () => void;
}

/** One cell of a joined form sheet. The label turns into the error. */
function Cell({label, value, onChange, column, isBad = false, placeholder, autoComplete, mode = 'text', hasTop = false, hasSide = false, onBlur, onFocus}: CellProps) {
  const id = useId();
  return (
    <div {...stylex.props(s.cell, s.span(column), hasTop && s.topLine, hasSide && s.sideLine)}>
      <label htmlFor={id} {...stylex.props(s.cellLabel, isBad && s.cellBad)}>
        {label}
      </label>
      <input id={id} value={value} placeholder={placeholder} autoComplete={autoComplete} inputMode={mode} aria-invalid={isBad} onChange={event => onChange(event.target.value)} onBlur={onBlur} onFocus={onFocus} {...stylex.props(s.input)} />
    </div>
  );
}

// ============= PAGE =============

type Method = 'card' | 'bank' | 'later';
type Stage = 'form' | 'paying' | 'done';

const EMPTY: Address = {name: '', street: '', unit: '', city: '', state: '', zip: ''};

export default function CartCheckoutFlow() {
  const isNarrow = useMediaQuery('(max-width: 959px)');
  const formRef = useRef<HTMLDivElement>(null);

  const [cart, setCart] = useState<CartLine[]>([
    {id: 'kettle', qty: 1},
    {id: 'dripper', qty: 1},
    {id: 'beans', qty: 2},
  ]);
  const [isOpen, setIsOpen] = useState(false);
  const [promo, setPromo] = useState<string | null>(null);
  const [isAddingCode, setIsAddingCode] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const [email, setEmail] = useState('nora.vance@hey.example');
  const [to, setTo] = useState<Address>({...EMPTY, name: 'Nora Vance'});
  const [isLooking, setIsLooking] = useState(false);
  const [speed, setSpeed] = useState<SpeedId>('express');
  const [method, setMethod] = useState<Method>('card');
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [isSaved, setIsSaved] = useState(true);
  const [isTried, setIsTried] = useState(false);
  const [stage, setStage] = useState<Stage>('form');
  const [paidWith, setPaidWith] = useState('');

  const isLocked = stage !== 'form';
  const count = cart.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = cart.reduce((sum, l) => sum + l.qty * ITEMS[l.id].price, 0);
  const off = promo === 'FIRSTPOUR' ? Math.round(subtotal * 0.15) : 0;
  const priceOf = (id: SpeedId) => {
    if (promo === 'SHIPFREE' || cart.length === 0) return 0;
    if (id === 'standard' && subtotal - off >= FREE_OVER) return 0;
    return SPEEDS.find(x => x.id === id)?.price ?? 0;
  };
  const delivery = priceOf(speed);
  const tax = Math.round((subtotal - off) * TAX);
  const total = subtotal - off + delivery + tax;
  const picked = SPEEDS.find(x => x.id === speed) ?? SPEEDS[0];
  const number = digits(card);
  const brand = brandOf(number);

  const matches = isLooking && to.street.trim().length >= 3 ? PLACES.filter(p => p.street.toLowerCase().includes(to.street.trim().toLowerCase()) && p.street !== to.street) : [];

  const bad = {
    email: !/^\\S+@\\S+\\.\\S+$/.test(email),
    name: to.name.trim() === '',
    street: to.street.trim() === '',
    city: to.city.trim() === '',
    state: !/^[A-Za-z]{2}$/.test(to.state.trim()),
    zip: !/^\\d{5}$/.test(to.zip.trim()),
    card: method === 'card' && !isCardNumber(number),
    expiry: method === 'card' && !isExpiry(expiry),
    cvc: method === 'card' && cvc.length < (brand === 'amex' ? 4 : 3),
  };
  const missing = Object.values(bad).filter(Boolean).length;
  const hasBadCard = number.length >= 15 && bad.card;

  function setQty(id: ItemId, qty: number) {
    setCart(prev => (qty <= 0 ? prev.filter(l => l.id !== id) : prev.map(l => (l.id === id ? {...l, qty} : l))));
  }

  function applyCode() {
    const next = code.trim().toUpperCase();
    if (!(next in PROMOS)) {
      setCodeError(next === '' ? 'Type a code first' : \`\${next} is not a code we know\`);
      return;
    }
    setPromo(next);
    setIsAddingCode(false);
    setCode('');
    setCodeError(null);
  }

  function finish(how: string) {
    setPaidWith(how);
    setStage('paying');
    window.setTimeout(() => setStage('done'), 1100);
  }

  function pay() {
    setIsTried(true);
    if (missing > 0) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    finish(method === 'card' ? \`Card ending \${number.slice(-4)}\` : method === 'bank' ? 'Bank transfer' : 'Four payments');
  }

  function payFast(name: string) {
    if (bad.street) setTo({name: 'Nora Vance', unit: '', ...PLACES[0]});
    finish(name);
  }

  function startOver() {
    setStage('form');
    setIsTried(false);
  }

  const showCart = !isNarrow || isOpen;

  const cartHalf = (
    <aside {...stylex.props(s.side)} aria-label="Your cart">
      <div {...stylex.props(s.sideInner)}>
        <div {...stylex.props(s.brand)}>
          <OstraMark />
          Ostra Coffee
        </div>
        {isNarrow ? (
          <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(v => !v)} {...stylex.props(s.fold)}>
            <span>{isOpen ? 'Hide order' : \`Show order, \${count} \${count === 1 ? 'item' : 'items'}\`}</span>
            <span {...stylex.props(s.foldIcon, isOpen && s.foldOpen)}>
              <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
            </span>
            <span {...stylex.props(s.grow)} />
            <span {...stylex.props(s.strong, s.num)}>{money(total)}</span>
          </button>
        ) : (
          <div>
            <div {...stylex.props(s.quiet)}>{stage === 'done' ? 'Paid' : 'To pay'}</div>
            <div {...stylex.props(s.due)}>{money(total)}</div>
          </div>
        )}
        {showCart && (
          <>
            <div {...stylex.props(s.lines)}>
              {cart.length === 0 && <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Your cart is empty" description="Put the kettle back to carry on." actions={<Button label="Undo" variant="secondary" onClick={() => setCart([{id: 'kettle', qty: 1}])} />} />}
              {cart.map(l => {
                const item = ITEMS[l.id];
                return (
                  <div key={l.id} {...stylex.props(s.line)}>
                    <svg viewBox="-4 -2 88 88" aria-hidden="true" {...stylex.props(s.art)}>
                      <ItemArt id={l.id} />
                    </svg>
                    <div {...stylex.props(s.grow)}>
                      <div {...stylex.props(s.between)}>
                        <span {...stylex.props(s.lineName)}>{item.name}</span>
                        <span {...stylex.props(s.num)}>{money(item.price * l.qty)}</span>
                      </div>
                      <div {...stylex.props(s.quiet)}>
                        {item.detail}
                        {isLocked && l.qty > 1 ? \`, \${l.qty} of them\` : ''}
                      </div>
                      {!isLocked && (
                        <div {...stylex.props(s.between)} style={{marginTop: 6}}>
                          <div {...stylex.props(s.stepper)} role="group" aria-label={\`Quantity of \${item.name}\`}>
                            <IconButton label="One less" variant="ghost" icon={<Icon icon={MinusIcon} size="xsm" />} isDisabled={l.qty === 1} onClick={() => setQty(l.id, l.qty - 1)} />
                            <span {...stylex.props(s.qty)}>{l.qty}</span>
                            <IconButton label="One more" variant="ghost" icon={<Icon icon={PlusIcon} size="xsm" />} isDisabled={l.qty === 9} onClick={() => setQty(l.id, l.qty + 1)} />
                          </div>
                          <Button label="Remove" variant="ghost" size="sm" style={{marginInlineEnd: -12}} onClick={() => setQty(l.id, 0)} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {!isLocked && cart.some(l => l.id === 'dripper') && !cart.some(l => l.id === 'papers') && (
              <div {...stylex.props(s.extra)}>
                <svg viewBox="0 0 84 78" aria-hidden="true" {...stylex.props(s.extraArt)}>
                  <ItemArt id="papers" />
                </svg>
                <div {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.strong)}>Papers for the dripper</div>
                  <div {...stylex.props(s.quiet, s.num)}>100 for {money(ITEMS.papers.price)}</div>
                </div>
                <Button label="Add" variant="secondary" onClick={() => setCart(prev => [...prev, {id: 'papers', qty: 1}])} />
              </div>
            )}

            <div {...stylex.props(s.sums)}>
              <div {...stylex.props(s.sum)}>
                <span {...stylex.props(s.quiet)}>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              {promo ? (
                <div {...stylex.props(s.sum)} style={{alignItems: 'center'}}>
                  <span style={{display: 'flex', alignItems: 'center', gap: 10, minWidth: 0}}>
                    <span {...stylex.props(s.code)}>
                      <Icon icon={TagIcon} size="xsm" color="inherit" />
                      {promo}
                      {!isLocked && <IconButton label={\`Remove \${promo}\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="xsm" />} onClick={() => setPromo(null)} />}
                    </span>
                    <span {...stylex.props(s.quiet)}>{PROMOS[promo]}</span>
                  </span>
                  {off > 0 && <span {...stylex.props(s.save)}>−{money(off)}</span>}
                </div>
              ) : isAddingCode ? (
                <div {...stylex.props(s.codeRow)}>
                  <div {...stylex.props(s.grow)}>
                    <TextInput label="Promo code" isLabelHidden size="lg" hasAutoFocus placeholder="Try FIRSTPOUR" value={code} onChange={setCode} onEnter={applyCode} status={codeError ? {type: 'error', message: codeError} : undefined} />
                  </div>
                  <Button label="Apply" variant="secondary" size="lg" onClick={applyCode} />
                </div>
              ) : (
                !isLocked && (
                  <div style={{marginInlineStart: -12}}>
                    <Button label="Add a promo code" variant="ghost" icon={<Icon icon={TagIcon} size="sm" />} onClick={() => setIsAddingCode(true)} />
                  </div>
                )
              )}
              <div {...stylex.props(s.sum)}>
                <span {...stylex.props(s.quiet)}>{picked.name} delivery</span>
                <span>{delivery === 0 ? 'Free' : money(delivery)}</span>
              </div>
              <div {...stylex.props(s.sum)}>
                <span {...stylex.props(s.quiet)}>Sales tax, 8.625%</span>
                <span>{money(tax)}</span>
              </div>
              <div {...stylex.props(s.sum, s.grand)}>
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );

  const doneHalf = (
    <main {...stylex.props(s.main)}>
      <div {...stylex.props(s.form, s.done)}>
        <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
          <circle cx="28" cy="28" r="28" fill="var(--ostra)" />
          <path d="M16.5 29 L25 37.5 L40 20.5" fill="none" stroke="var(--ostra-on)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" {...stylex.props(s.tick)} />
        </svg>
        <div>
          <h1 {...stylex.props(s.h1)}>Thanks, {to.name.split(' ')[0]}. It is on its way.</h1>
          <p {...stylex.props(s.prose, s.quiet)} style={{marginTop: 6}}>
            We sent the receipt to {email}. The beans will be roasted this afternoon.
          </p>
        </div>
        <dl {...stylex.props(s.facts)}>
          <dt {...stylex.props(s.quiet)}>Order</dt>
          <dd {...stylex.props(s.fact, s.num)}>OST-20418</dd>
          <dt {...stylex.props(s.quiet)}>Arrives</dt>
          <dd {...stylex.props(s.fact)}>
            {picked.long[0].toUpperCase() + picked.long.slice(1)}, {picked.name.toLowerCase()}
          </dd>
          <dt {...stylex.props(s.quiet)}>To</dt>
          <dd {...stylex.props(s.fact)}>
            {to.street}
            {to.unit ? \`, \${to.unit}\` : ''}
            <br />
            {to.city}, {to.state.toUpperCase()} {to.zip}
          </dd>
          <dt {...stylex.props(s.quiet)}>Paid</dt>
          <dd {...stylex.props(s.fact, s.num)}>
            {money(total)}, {paidWith}
          </dd>
        </dl>
        <div {...stylex.props(s.actions)}>
          <Button label="Track the order" variant="primary" size="lg" />
          <Button label="Start over" variant="secondary" size="lg" onClick={startOver} />
        </div>
      </div>
    </main>
  );

  const formHalf = (
    <main {...stylex.props(s.main)}>
      <div ref={formRef} {...stylex.props(s.form)}>
        <div>
          <div {...stylex.props(s.express)}>
            {[
              {name: 'Apple Pay', label: 'Pay with Apple Pay'},
              {name: 'Google Pay', label: 'Pay with Google Pay'},
            ].map(({name, label}, i) => (
              <button key={name} type="button" aria-label={label} disabled={isLocked || cart.length === 0} onClick={() => payFast(name)} {...stylex.props(s.wallet, i > 0 && s.walletOther)}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div {...stylex.props(s.or)}>
          <span {...stylex.props(s.rule)} />
          or fill it in
          <span {...stylex.props(s.rule)} />
        </div>

        <section>
          <h2 {...stylex.props(s.h2)}>Contact</h2>
          <div {...stylex.props(s.sheet)}>
            <Cell label={isTried && bad.email ? 'Enter an email like name@site.com' : 'Email for the receipt'} column="1 / -1" value={email} onChange={setEmail} autoComplete="email" isBad={isTried && bad.email} />
          </div>
        </section>

        <section>
          <h2 {...stylex.props(s.h2)}>Deliver to</h2>
          <div {...stylex.props(s.sheet)}>
            <Cell label={isTried && bad.name ? 'Add a name' : 'Full name'} column="1 / -1" value={to.name} onChange={name => setTo({...to, name})} autoComplete="name" isBad={isTried && bad.name} />
            <Cell
              label={isTried && bad.street ? 'Add a street address' : 'Street address'}
              column="1 / 5"
              hasTop
              placeholder="Start with 418 Val"
              value={to.street}
              onChange={street => {
                setIsLooking(true);
                setTo({...to, street});
              }}
              autoComplete="off"
              isBad={isTried && bad.street}
            />
            <Cell label="Unit" column="5 / 7" hasTop hasSide placeholder="Optional" value={to.unit} onChange={unit => setTo({...to, unit})} />
            <Cell label={isTried && bad.city ? 'Add a city' : 'City'} column="1 / 4" hasTop value={to.city} onChange={city => setTo({...to, city})} autoComplete="address-level2" isBad={isTried && bad.city} />
            <Cell label="State" column="4 / 5" hasTop hasSide value={to.state} onChange={state => setTo({...to, state: state.slice(0, 2).toUpperCase()})} autoComplete="address-level1" isBad={isTried && bad.state} />
            <Cell label={isTried && bad.zip ? 'Five digits' : 'ZIP'} column="5 / 7" hasTop hasSide mode="numeric" value={to.zip} onChange={zip => setTo({...to, zip: digits(zip).slice(0, 5)})} autoComplete="postal-code" isBad={isTried && bad.zip} />
            {matches.length > 0 && (
              <div {...stylex.props(s.places)} role="listbox" aria-label="Matching addresses">
                {matches.map(p => (
                  <button
                    key={p.street}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => {
                      setTo({...to, ...p});
                      setIsLooking(false);
                    }}
                    {...stylex.props(s.place)}
                  >
                    <span {...stylex.props(s.strong)}>{p.street}</span>
                    <span {...stylex.props(s.quiet)}>
                      {p.city} {p.zip}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 {...stylex.props(s.h2)}>Delivery speed</h2>
          <div {...stylex.props(s.picks)} role="radiogroup" aria-label="Delivery speed">
            {SPEEDS.map((x, i) => {
              const isOn = x.id === speed;
              const cost = priceOf(x.id);
              return (
                <button key={x.id} type="button" role="radio" aria-checked={isOn} onClick={() => setSpeed(x.id)} {...stylex.props(s.pick, i > 0 && s.pickLine, isOn && s.pickOn)}>
                  <span {...stylex.props(s.radio, isOn && s.radioOn)} />
                  <Icon icon={x.icon} size="sm" color="secondary" />
                  <span {...stylex.props(s.grow, s.two)}>
                    <span {...stylex.props(s.strong)}>{x.when}</span>
                    <span {...stylex.props(s.quiet)} style={{fontSize: '0.875rem'}}>
                      {x.name}
                    </span>
                  </span>
                  <span {...stylex.props(s.num)}>{cost === 0 ? 'Free' : money(cost)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div {...stylex.props(s.between)}>
            <h2 {...stylex.props(s.h2)}>Payment</h2>
            {method === 'card' && number === '' && (
              <button
                type="button"
                onClick={() => {
                  setCard('4242 4242 4242 4242');
                  setExpiry('09 / 29');
                  setCvc('314');
                }}
                {...stylex.props(s.link)}
                style={{marginBottom: 12}}
              >
                Use a test card
              </button>
            )}
          </div>
          <div {...stylex.props(s.picks)} role="radiogroup" aria-label="Payment method">
            {(
              [
                ['card', 'Card', CreditCardIcon],
                ['bank', 'Bank transfer', LandmarkIcon],
                ['later', \`Four payments of \${money(Math.ceil(total / 4))}\`, PackageIcon],
              ] as const
            ).map(([id, name, glyph], i) => {
              const isOn = method === id;
              return (
                <div key={id} {...stylex.props(i > 0 && s.pickLine)}>
                  <button type="button" role="radio" aria-checked={isOn} onClick={() => setMethod(id)} {...stylex.props(s.pick)}>
                    <span {...stylex.props(s.radio, isOn && s.radioOn)} />
                    <Icon icon={glyph} size="sm" color="secondary" />
                    <span {...stylex.props(s.grow, isOn && s.strong)}>{name}</span>
                  </button>
                  {isOn && (
                    <div {...stylex.props(s.pickBody)}>
                      {id === 'card' && (
                        <>
                          <div {...stylex.props(s.sheet)}>
                            <Cell label={hasBadCard || (isTried && bad.card) ? 'Check this card number' : 'Card number'} column="1 / -1" mode="numeric" placeholder="1234 1234 1234 1234" autoComplete="cc-number" value={card} onChange={v => setCard(spaceCard(v))} isBad={hasBadCard || (isTried && bad.card)} />
                            <span {...stylex.props(s.end)}>
                              <BrandMark brand={brand} />
                            </span>
                            <Cell label={isTried && bad.expiry ? 'Check the date' : 'Expires'} column="1 / 4" hasTop mode="numeric" placeholder="MM / YY" autoComplete="cc-exp" value={expiry} onChange={v => setExpiry(spaceExpiry(v))} isBad={isTried && bad.expiry} />
                            <Cell label={isTried && bad.cvc ? 'Add the code' : 'Security code'} column="4 / 7" hasTop hasSide mode="numeric" placeholder={brand === 'amex' ? '4 digits' : '3 digits'} autoComplete="cc-csc" value={cvc} onChange={v => setCvc(digits(v).slice(0, brand === 'amex' ? 4 : 3))} isBad={isTried && bad.cvc} />
                          </div>
                          <div style={{marginTop: 14}}>
                            <Switch label="Remember this card" labelPosition="start" labelSpacing="spread" width="100%" value={isSaved} onChange={setIsSaved} />
                          </div>
                        </>
                      )}
                      {id === 'bank' && <p {...stylex.props(s.prose, s.quiet)}>Your bank opens next to confirm it. The order ships once the money lands, usually within an hour.</p>}
                      {id === 'later' && <p {...stylex.props(s.prose, s.quiet)}>The first is today, then every two weeks: July 22, August 5 and August 19. No interest and no fees.</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div>
          <button type="button" disabled={isLocked || cart.length === 0} onClick={pay} {...stylex.props(s.pay)}>
            {stage === 'paying' ? 'Paying' : \`Pay \${money(total)}\`}
          </button>
          {isTried && missing > 0 ? (
            <div role="alert" {...stylex.props(s.safe, s.cellBad)}>
              {missing === 1 ? 'One field needs a look' : \`\${missing} fields need a look\`}
            </div>
          ) : (
            <div {...stylex.props(s.safe)}>
              <Icon icon={stage === 'paying' ? CheckIcon : LockIcon} size="xsm" color="inherit" />
              {stage === 'paying' ? 'Checking with your bank' : 'Encrypted. Free returns for 30 days.'}
            </div>
          )}
        </div>
      </div>
    </main>
  );

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      {cartHalf}
      {stage === 'done' ? doneHalf : formHalf}
    </div>
  );
}
`;export{e as default};