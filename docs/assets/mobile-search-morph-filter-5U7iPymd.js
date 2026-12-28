var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fernway — Search Morph & Filter. A street of shopfronts that rearranges as you narrow it.
 *
 * Frame: title that gives way to a search field · filter row · two shops per street.
 * Responsive contract: always two shops across; from 480px a centered 430px column.
 * Container policy: shops stand on a shared sidewalk instead of in cards.
 * Fixture policy: fourteen places on one Friday at 9:40 PM; art drawn from each record.
 */

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BookmarkIcon, SearchIcon, XIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';

const THEME = {
  '--sky': 'light-dark(#EEF1F8, #161A26)',
  '--walk': 'light-dark(#C9CEDA, #3A4154)',
  '--glow': 'light-dark(#FFE7A8, #FFD97A)',
  '--dark-glass': 'light-dark(#7E8799, #2A3040)',
  '--shutter': 'light-dark(#A9B1C1, #454D61)',
  '--shutter-line': 'light-dark(#8C95A8, #363D4F)',
  '--mark': 'light-dark(#E2572B, #FF9D75)',
  '--color-accent': 'light-dark(#26345C, #C9D6FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #141C36)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Dish = 'bowl' | 'cup' | 'wine' | 'taco' | 'cone' | 'fish' | 'book' | 'beer' | 'bread';

interface Place {
  id: string;
  name: string;
  kind: string;
  dish: Dish;
  price: 1 | 2 | 3;
  walk: number;
  hours: string;
  isOpen: boolean;
  isRoof?: boolean;
  wall: string;
  awning: string;
  note: string;
}

const PLACES: Place[] = [
  {id: 'kaze', name: 'Kaze Ramen', kind: 'Ramen', dish: 'bowl', price: 2, walk: 4, hours: 'Open until 11', isOpen: true, wall: '#B8433A', awning: '#F3EBDD', note: 'Counter seats go quickly. The spicy miso is the one.'},
  {id: 'loft', name: 'The Glass Loft', kind: 'Rooftop bar', dish: 'wine', price: 3, walk: 7, hours: 'Open until 1', isOpen: true, isRoof: true, wall: '#4B5FA8', awning: '#F0C24B', note: 'Take the lift on the left. Bring a layer.'},
  {id: 'pico', name: 'Pico Verde', kind: 'Tacos', dish: 'taco', price: 1, walk: 3, hours: 'Open until 12', isOpen: true, wall: '#2F7D5B', awning: '#F6D9C8', note: 'Order at the window, eat at the curb.'},
  {id: 'fathom', name: 'Fathom', kind: 'Seafood', dish: 'fish', price: 3, walk: 11, hours: 'Open until 10', isOpen: true, wall: '#1F6E8C', awning: '#F3EBDD', note: 'The kitchen closes twenty minutes before the doors do.'},
  {id: 'noon', name: 'Noon Espresso', kind: 'Espresso', dish: 'cup', price: 1, walk: 2, hours: 'Opens at 7', isOpen: false, wall: '#8A5A3C', awning: '#F3EBDD', note: 'Tiny, loud and very good at one thing.'},
  {id: 'vesper', name: 'Vesper', kind: 'Wine bar', dish: 'wine', price: 2, walk: 6, hours: 'Open until 12', isOpen: true, wall: '#6E2F4E', awning: '#E9B8A0', note: 'Ask for whatever is open behind the bar.'},
  {id: 'scoop', name: 'Little Scoop', kind: 'Ice cream', dish: 'cone', price: 1, walk: 5, hours: 'Open until 11', isOpen: true, wall: '#D97A92', awning: '#FFF4EA', note: 'Black sesame is back for the month.'},
  {id: 'marlow', name: 'Marlow Books', kind: 'Late bookshop', dish: 'book', price: 1, walk: 8, hours: 'Open until 10', isOpen: true, wall: '#3C5A48', awning: '#D8B25A', note: 'There’s a reading chair on the mezzanine.'},
  {id: 'terra', name: 'Terrace Nine', kind: 'Rooftop grill', dish: 'fish', price: 3, walk: 13, hours: 'Open until 12', isOpen: true, isRoof: true, wall: '#C26A35', awning: '#2F3E63', note: 'Book the west rail for the last of the light.'},
  {id: 'hopyard', name: 'Hopyard', kind: 'Taproom', dish: 'beer', price: 2, walk: 9, hours: 'Open until 1', isOpen: true, wall: '#50617A', awning: '#E0A63A', note: 'Twelve taps, and a dog most evenings.'},
  {id: 'orla', name: 'Orla Bakery', kind: 'Bakery', dish: 'bread', price: 1, walk: 6, hours: 'Opens at 6', isOpen: false, wall: '#C79A4B', awning: '#7A3B2A', note: 'Go before nine for the cardamom knots.'},
  {id: 'ondo', name: 'Ondo', kind: 'Rooftop noodles', dish: 'bowl', price: 2, walk: 10, hours: 'Open until 11', isOpen: true, isRoof: true, wall: '#7750A0', awning: '#F6D9C8', note: 'Heaters on, blankets in the basket.'},
  {id: 'dockers', name: 'Dockers', kind: 'Oyster bar', dish: 'fish', price: 3, walk: 14, hours: 'Opens at 4', isOpen: false, wall: '#41606B', awning: '#E9E2CF', note: 'Half price before six.'},
  {id: 'brass', name: 'Brass Owl', kind: 'Listening bar', dish: 'beer', price: 2, walk: 12, hours: 'Open until 2', isOpen: true, wall: '#2E2A4A', awning: '#C9723D', note: 'They play whole records. Keep it to a murmur.'},
];

type FilterId = 'open' | 'cheap' | 'roof' | 'saved';
const FILTERS: {id: FilterId; label: string}[] = [
  {id: 'open', label: 'Open now'},
  {id: 'cheap', label: '$ only'},
  {id: 'roof', label: 'Rooftops'},
  {id: 'saved', label: 'Saved'},
];
const RECENT = ['ramen', 'rooftop', 'wine', 'espresso'];

function matches(place: Place, query: string, filters: FilterId[], saved: string[]): boolean {
  const text = query.trim().toLowerCase();
  if (text !== '' && !\`\${place.name} \${place.kind}\`.toLowerCase().includes(text)) return false;
  if (filters.includes('open') && !place.isOpen) return false;
  if (filters.includes('cheap') && place.price > 1) return false;
  if (filters.includes('roof') && !place.isRoof) return false;
  return !filters.includes('saved') || saved.includes(place.id);
}

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  bar: {position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0, height: '68px', paddingInline: '16px'},
  brand: {position: 'absolute', insetInlineStart: '16px', transitionProperty: 'opacity, transform', transitionDuration: '180ms'},
  brandGone: {opacity: 0, transform: 'translateX(-16px)', pointerEvents: 'none'},
  field: {position: 'relative', marginInlineStart: 'auto', display: 'flex', alignItems: 'center', height: '48px', width: '48px', borderRadius: '24px', overflow: 'hidden', backgroundColor: 'var(--color-background-muted)', transitionProperty: 'width', transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.25, 0.5, 1)', outlineWidth: {default: 0, ':focus-within': '2px'}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)'},
  fieldOpen: {width: '100%'},
  glass: {display: 'grid', placeItems: 'center', flexShrink: 0, width: '48px', height: '48px', outlineWidth: 0},
  input: {flexGrow: 1, minWidth: 0, height: '48px', padding: 0, borderWidth: 0, outlineWidth: 0, outlineStyle: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '17px'},
  chips: {display: 'flex', gap: '8px', flexShrink: 0, overflowX: 'auto', paddingInline: '16px', paddingBottom: '14px', scrollbarWidth: 'none'},
  street: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: '22px', paddingBottom: '28px'},
  shop: {position: 'relative'},
  open: {display: 'block', width: '100%'},
  art: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--sky)'},
  shopText: {display: 'block', paddingInlineStart: '16px', paddingInlineEnd: '10px', paddingTop: '10px'},
  mark: {backgroundColor: 'transparent', color: 'inherit', textDecorationLine: 'underline', textDecorationColor: 'var(--mark)', textDecorationThickness: '3px', textUnderlineOffset: '4px'},
  keep: {position: 'absolute', top: '4px', insetInlineEnd: '4px', display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '50%', color: 'var(--color-text-primary)'},
  none: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', paddingInline: '32px', paddingTop: '20px', textAlign: 'center'},
  detailArt: {display: 'block', width: '100%', height: 'auto', borderRadius: '22px', backgroundColor: 'var(--sky)'},
  facts: {display: 'flex', gap: '28px'},
  fact: {fontSize: '20px', lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  say: {margin: 0, fontSize: '17px', lineHeight: '25px'},
});

// ---------------------------------------------------------------------------
// SHOPFRONT
// ---------------------------------------------------------------------------

function DishArt({dish}: {dish: Dish}) {
  const ink = '#3A2618';
  switch (dish) {
    case 'bowl':
      return (
        <g>
          <path d="M-17 0h34a17 15 0 0 1-34 0Z" fill="#C8412F" />
          <path d="M-13 0c3-7 7-7 9 0 3-7 7-7 9 0 2-5 5-6 8 0" fill="none" stroke="#E3A33B" strokeWidth="3.5" />
          <path d="M4-3 17-18M9-2 21-15" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'cup':
      return (
        <g>
          <path d="M-13-6h22v9a10 10 0 0 1-10 10h-2A10 10 0 0 1-13 3Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.5" />
          <path d="M9-3c8-2 8 9 0 7M-6-18c-3 4 3 4 0 8M3-18c-3 4 3 4 0 8" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'wine':
      return (
        <g fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round">
          <path d="M-9-5h18c0 8-4 12-9 12s-9-4-9-12Z" fill="#8E1F3D" stroke="none" />
          <path d="M-8-17h16c4 14 1 24-8 24s-12-10-8-24ZM0 7v10M-7 17H7" />
        </g>
      );
    case 'taco':
      return (
        <g>
          <path d="M-18 8c-1-13 8-20 18-20S19-5 18 8Z" fill="#5FA548" />
          <circle cx="-6" cy="-9" r="4" fill="#C8412F" />
          <circle cx="7" cy="-9" r="4" fill="#C8412F" />
          <path d="M-18 11c0-12 8-17 18-17s18 5 18 17Z" fill="#E9B44C" />
        </g>
      );
    case 'cone':
      return (
        <g>
          <path d="M-9-1H9L0 18Z" fill="#D39A52" />
          <circle cx="0" cy="-6" r="11" fill="#FFFFFF" />
          <circle cx="0" cy="-6" r="11" fill="#D97A92" opacity="0.7" />
          <circle cx="2" cy="-18" r="3.5" fill="#C8412F" />
        </g>
      );
    case 'fish':
      return (
        <g>
          <path d="M-19 0C-10-13 6-13 12-2l8-7V9l-8-7C6 13-10 13-19 0Z" fill="#3E86A8" />
          <circle cx="-9" cy="-2" r="2.2" fill="#FFFFFF" />
          <path d="M-2-5c3 3 3 7 0 10M4-4c2 3 2 5 0 8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
        </g>
      );
    case 'book':
      return (
        <g>
          <path d="M-16-14h9v28h-9Z" fill="#C8412F" />
          <path d="M-5-10h8v24h-8Z" fill="#2F6E9E" />
          <path d="M6-13l9 3-7 25-8-3Z" fill="#E3A33B" />
        </g>
      );
    case 'beer':
      return (
        <g>
          <path d="M-11-8H7v23h-18Z" fill="#E3A33B" />
          <path d="M7-3c10-2 10 13 0 11" fill="none" stroke={ink} strokeWidth="3" />
          <path d="M-13-8c-2-7 5-9 8-6 2-5 9-4 9 0 5-1 7 4 4 7Z" fill="#FFFFFF" />
        </g>
      );
    default:
      return (
        <g>
          <path d="M-18 8c-3-14 6-20 18-20S21-6 18 8c-1 4-35 4-36 0Z" fill="#C98341" />
          <path d="M-8-8l5 8M1-10l5 8M10-8l3 6" stroke="#FFE7B8" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
}

function Shopfront({place}: {place: Place}) {
  const lights = [32, 50, 68, 87, 105, 124, 141];
  return (
    <svg viewBox="0 0 195 158" aria-hidden {...stylex.props(styles.art)}>
      {place.isRoof ? (
        <g>
          <path d="M24 46V16M149 46V16" stroke="var(--color-text-secondary)" strokeWidth="2.5" />
          <path d="M24 18q31.500 18 63 0q31.500 18 62 0" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.5" />
          {lights.map((x, i) => (
            <circle key={x} cx={x} cy={[22, 28, 24, 20, 27, 27, 21][i]} r="3.2" fill="#FFC23D" />
          ))}
          <path d="M60 40h30M75 40V28M58 30q17-13 34 0Z" stroke={place.awning} fill={place.awning} strokeWidth="2.5" />
        </g>
      ) : null}
      <path d="M12 44h171v104H12Z" fill={place.wall} />
      <path d="M8 40h179v8H8Z" fill={place.wall} />
      <path d="M8 40h179v8H8Z" fill="#000000" opacity="0.22" />
      <path d="M24 78h96v58H24Z" fill={place.isOpen ? 'var(--glow)' : 'var(--shutter)'} />
      <path d="M132 78h38v70h-38Z" fill={place.isOpen ? 'var(--glow)' : 'var(--dark-glass)'} />
      {place.isOpen ? (
        <g transform="translate(72 112)">
          <DishArt dish={place.dish} />
        </g>
      ) : (
        <path d="M24 88h96M24 97h96M24 106h96M24 115h96M24 124h96" stroke="var(--shutter-line)" strokeWidth="2.5" />
      )}
      <path d="M132 78h38v70h-38Z" fill="none" stroke="#000000" strokeOpacity="0.35" strokeWidth="4" />
      <circle cx="163" cy="116" r="2.8" fill="#2A2320" />
      <path d="M24 78h96v58H24Z" fill="none" stroke="#000000" strokeOpacity="0.28" strokeWidth="4" />
      <g>
        <path d="M18 60h159l6 20H12Z" fill={place.awning} />
        {[0, 1, 2, 3].map(i => (
          <path key={i} d={\`M\${33.5 + i * 39} 60h15l\${3 - i} 20h-19Z\`} fill={place.wall} opacity="0.78" />
        ))}
        <path d="M12 80a9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0 9.500 8 0 0 0 19 0Z" fill={place.awning} />
      </g>
      <path d="M0 148h195v10H0Z" fill="var(--walk)" />
    </svg>
  );
}

function Marked({text, query}: {text: string; query: string}) {
  const needle = query.trim().toLowerCase();
  const at = needle === '' ? -1 : text.toLowerCase().indexOf(needle);
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark {...stylex.props(styles.mark)}>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileSearchMorphFilterTemplate() {
  const [isSearching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<FilterId[]>([]);
  const [saved, setSaved] = useState<string[]>(['vesper', 'scoop']);
  const [openId, setOpenId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const shops = useRef(new Map<string, HTMLLIElement>());
  const spots = useRef(new Map<string, {x: number; y: number}>());
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const shown = PLACES.filter(place => matches(place, query, filters, saved));
  const order = shown.map(place => place.id).join();
  const open = PLACES.find(place => place.id === openId);

  // Shops glide from where they stood to where they stand now; new arrivals fade up.
  useLayoutEffect(() => {
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = spots.current;
    const now = new Map<string, {x: number; y: number}>();
    shops.current.forEach((node, id) => {
      const spot = {x: node.offsetLeft, y: node.offsetTop};
      now.set(id, spot);
      if (isStill || before.size === 0) return;
      const last = before.get(id);
      const timing = {duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'};
      if (!last) node.animate([{opacity: 0, transform: 'translateY(16px)'}, {opacity: 1, transform: 'none'}], timing);
      else if (last.x !== spot.x || last.y !== spot.y) node.animate([{transform: \`translate(\${last.x - spot.x}px, \${last.y - spot.y}px)\`}, {transform: 'none'}], timing);
    });
    spots.current = now;
  }, [order]);

  useEffect(() => {
    if (isSearching) input.current?.focus();
  }, [isSearching]);

  const toggleFilter = (id: FilterId) => setFilters(filters.includes(id) ? filters.filter(f => f !== id) : [...filters, id]);
  const toggleSaved = (place: Place) => {
    const before = saved;
    const isSaved = saved.includes(place.id);
    setSaved(isSaved ? saved.filter(id => id !== place.id) : [...saved, place.id]);
    setToast({text: isSaved ? \`\${place.name} removed\` : \`\${place.name} saved\`, undo: () => setSaved(before)});
  };
  const closeSearch = () => {
    setSearching(false);
    setQuery('');
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar)}>
          <div {...stylex.props(styles.brand, isSearching && styles.brandGone)}>
            <Heading level={1} style={{fontSize: 28, letterSpacing: '-0.025em'}}>Near you tonight</Heading>
          </div>
          <div {...stylex.props(styles.field, isSearching && styles.fieldOpen)}>
            <button type="button" aria-label="Search places" aria-expanded={isSearching} {...stylex.props(styles.press, styles.glass)} onClick={() => (isSearching ? input.current?.focus() : setSearching(true))}>
              <Icon icon={SearchIcon} size="md" />
            </button>
            {isSearching ? (
              <>
                <input ref={input} aria-label="Search by name or kind" placeholder="Ramen, rooftop, wine" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => event.key === 'Escape' && closeSearch()} {...stylex.props(styles.input)} />
                <button type="button" aria-label="Close search" {...stylex.props(styles.press, styles.glass)} onClick={closeSearch}>
                  <Icon icon={XIcon} size="md" />
                </button>
              </>
            ) : null}
          </div>
        </header>

        <div {...stylex.props(styles.chips)}>
          {isSearching && query === ''
            ? RECENT.map(word => <Button key={word} label={word} variant="secondary" style={{height: 44, flexShrink: 0}} onClick={() => setQuery(word)} />)
            : FILTERS.map(filter => (
                <ToggleButton key={filter.id} label={filter.label} isPressed={filters.includes(filter.id)} onPressedChange={() => toggleFilter(filter.id)} style={{height: 44, flexShrink: 0, ...(filters.includes(filter.id) ? {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'} : {backgroundColor: 'var(--color-background-muted)'})}} />
              ))}
        </div>

        <div {...stylex.props(styles.scroll)}>
          <span role="status" style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)'}}>
            {shown.length} places
          </span>
          {shown.length === 0 ? (
            <div {...stylex.props(styles.none)}>
              <span style={{width: 195}}>
                <Shopfront place={{...PLACES[4], wall: '#6B7488', awning: '#D5DAE4'}} />
              </span>
              <Heading level={2}>{query.trim() === '' ? 'Nothing fits all of that' : \`Nothing called “\${query.trim()}” nearby\`}</Heading>
              <Button
                label="Show everything"
                variant="primary"
                style={{height: 48}}
                onClick={() => {
                  setFilters([]);
                  setQuery('');
                }}
              />
            </div>
          ) : null}
          <ul {...stylex.props(styles.list, styles.street)}>
            {shown.map(place => (
              <li
                key={place.id}
                ref={node => {
                  if (node) shops.current.set(place.id, node);
                  else shops.current.delete(place.id);
                }}
                {...stylex.props(styles.shop)}>
                <button type="button" {...stylex.props(styles.press, styles.open)} onClick={() => setOpenId(place.id)}>
                  <Shopfront place={place} />
                  <span {...stylex.props(styles.shopText)}>
                    <span {...stylex.props(styles.title)}>
                      <Marked text={place.name} query={query} />
                    </span>
                    <p {...stylex.props(styles.sub)}>
                      <Marked text={place.kind} query={query} />, {'$'.repeat(place.price)}
                    </p>
                    <p {...stylex.props(styles.sub)}>{place.hours}</p>
                  </span>
                </button>
                <button type="button" aria-pressed={saved.includes(place.id)} aria-label={\`Save \${place.name}\`} {...stylex.props(styles.press, styles.keep)} onClick={() => toggleSaved(place)}>
                  <BookmarkIcon size={22} fill={saved.includes(place.id) ? 'currentColor' : 'none'} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <BottomSheet label={open?.name ?? 'Place'} isOpen={open !== undefined} onOpenChange={() => setOpenId(null)} height="hug" style={{maxWidth: 430}}>
          {open ? (
            <div {...stylex.props(styles.sheet)}>
              <span {...stylex.props(styles.detailArt)} style={{overflow: 'hidden'}}>
                <Shopfront place={open} />
              </span>
              <div {...stylex.props(styles.sheetHead)}>
                <Heading level={2}>{open.name}</Heading>
                <IconButton label={saved.includes(open.id) ? 'Saved' : 'Save'} variant="ghost" icon={<BookmarkIcon size={22} fill={saved.includes(open.id) ? 'currentColor' : 'none'} aria-hidden />} style={{width: 44, height: 44}} onClick={() => toggleSaved(open)} />
              </div>
              <div {...stylex.props(styles.facts)}>
                <span {...stylex.props(styles.fact)}>{open.hours}</span>
                <span {...stylex.props(styles.fact)}>{'$'.repeat(open.price)}</span>
              </div>
              <p {...stylex.props(styles.say)}>{open.note}</p>
              <Button
                label={\`Walk there, \${open.walk} minutes\`}
                variant="primary"
                style={{height: 50, fontSize: 17}}
                onClick={() => {
                  setOpenId(null);
                  setToast({text: \`Walking to \${open.name}\`});
                }}
              />
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};