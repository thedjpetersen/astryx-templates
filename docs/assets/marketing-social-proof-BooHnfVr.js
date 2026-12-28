var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Social Proof — the customers page for Rota, which works out who is on shift.
 *
 * Frame: LayoutHeader (mark, jump control, start) | LayoutContent, one scroll:
 * the quote stage, the numbers, the reviews.
 *
 * - Stage: one customer at a time takes over the whole width in its own
 *   colour. The row of logos is the control. Arrow keys, swipes and the two
 *   buttons do the same thing.
 * - Numbers: minutes spent on the rota before and after, one line per
 *   customer. The headline total is added up from those lines. Pressing a line
 *   goes back to what that customer said.
 * - Reviews: short ones, filtered by who wrote them, over the full spread of
 *   scores.
 *
 * Responsive contract:
 * - >=960px: quote beside its mark, named logos, three review columns.
 * - 641-959px: the mark moves behind the lower corner, two review columns.
 * - <=640px: logos lose their names, the before-and-after line drops under the
 *   customer's name, one review column.
 *
 * Container policy: no cards. The stage is a field of colour; numbers and
 * reviews are rows separated by rules.
 *
 * Fixture policy: fixed customers, minutes and scores. Marks are drawn here. No
 * clocks, randomness or network assets.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type TouchEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, ArrowRightIcon} from 'lucide-react';

// ============= FIXTURES =============

type MarkId = 'crumb' | 'marlow' | 'spoke' | 'brigid' | 'fern' | 'halo' | 'dog' | 'owl';

interface Customer {
  id: MarkId;
  name: string;
  what: string;
  quote: string;
  person: string;
  role: string;
  /** Minutes a week spent on the rota. */
  before: number;
  after: number;
  isDark: boolean;
}

const CUSTOMERS: Customer[] = [
  {id: 'crumb', name: 'Crumb & Co', what: 'Three bakeries, Bristol', quote: 'I used to do the rota on Sunday nights. Now I have Sunday nights.', person: 'Maya Okafor', role: 'Owner', before: 95, after: 12, isDark: false},
  {id: 'marlow', name: 'Hotel Marlow', what: '64 rooms, Lisbon', quote: 'Forty-one people, three languages, one screen they all actually read.', person: 'Tiago Reis', role: 'Front of house', before: 240, after: 35, isDark: true},
  {id: 'spoke', name: 'Spoke', what: 'Bike repair, Utrecht', quote: 'Two of my mechanics swapped a Saturday and I found out afterwards. Perfect.', person: 'Femke de Boer', role: 'Owner', before: 40, after: 6, isDark: false},
  {id: 'brigid', name: 'St Brigid’s', what: 'Walk-in clinic, Cork', quote: 'We have not had an empty shift since March. I still check every morning.', person: 'Aoife Brennan', role: 'Practice manager', before: 180, after: 25, isDark: false},
  {id: 'fern', name: 'Fern Street Books', what: 'Bookshop, Leeds', quote: 'It remembers that Priya cannot do Thursdays. I never could.', person: 'Owen Pritchard', role: 'Manager', before: 50, after: 8, isDark: true},
  {id: 'halo', name: 'Halo', what: 'Climbing gym, Berlin', quote: 'Route setters work strange hours. This is the first tool that did not argue.', person: 'Lena Vogt', role: 'Head of routes', before: 70, after: 15, isDark: true},
  {id: 'dog', name: 'Good Dog', what: 'Day care, Glasgow', quote: 'Someone calls in sick at seven. By ten past, the shift is gone.', person: 'Marcus Hale', role: 'Owner', before: 60, after: 10, isDark: false},
  {id: 'owl', name: 'Night Owl', what: 'Diner, El Paso', quote: 'Three in the morning, short a cook. I pressed one button and went back to the eggs.', person: 'Ruth Delgado', role: 'Night manager', before: 120, after: 20, isDark: true},
];

const LONGEST = Math.max(...CUSTOMERS.map(item => item.before));
const SAVED = CUSTOMERS.reduce((sum, item) => sum + item.before - item.after, 0);
const BY_SAVED = [...CUSTOMERS].sort((a, b) => b.before - b.after - (a.before - a.after));

type Writer = 'Owners' | 'Managers' | 'Staff';
const REVIEWS: {text: string; person: string; job: string; writer: Writer; stars: number}[] = [
  {text: 'My shifts turn up on Tuesday, on my phone. I have nothing to add.', person: 'Callum', job: 'Barista', writer: 'Staff', stars: 5},
  {text: 'Holiday requests used to live on sticky notes on the freezer. The freezer is just a freezer now.', person: 'Sofia Marques', job: 'Café owner', writer: 'Owners', stars: 5},
  {text: 'Took me one lunch break to set up, including lunch.', person: 'Dan Whitlock', job: 'Pub landlord', writer: 'Owners', stars: 5},
  {text: 'I can see when I finish before I agree to start.', person: 'Imani', job: 'Care assistant', writer: 'Staff', stars: 5},
  {text: 'It warned me I had put the same person in two shops. I had. Twice.', person: 'Helen Zhou', job: 'Area manager', writer: 'Managers', stars: 5},
  {text: 'Would like it to print bigger. My kitchen is dark and so are my cooks’ moods.', person: 'Aldo Ricci', job: 'Head chef', writer: 'Managers', stars: 4},
  {text: 'Swapped my Saturday in the queue for the bus.', person: 'Jonas', job: 'Shop assistant', writer: 'Staff', stars: 5},
  {text: 'The hours go straight to payroll. My accountant sent me a thumbs up, which she does not do.', person: 'Grace Adeyemi', job: 'Salon owner', writer: 'Owners', stars: 5},
  {text: 'New starters understand it without me. That is most of my week back.', person: 'Peter Lund', job: 'Hotel manager', writer: 'Managers', stars: 5},
];
const WRITERS = ['Everyone', 'Owners', 'Managers', 'Staff'] as const;

/** Five stars first. */
const SCORES = [1820, 236, 52, 18, 14];
const SCORE_COUNT = SCORES.reduce((sum, count) => sum + count, 0);
const SCORE = SCORES.reduce((sum, count, index) => sum + count * (5 - index), 0) / SCORE_COUNT;

const JUMPS = [
  {id: 'quotes', label: 'Quotes'},
  {id: 'numbers', label: 'Numbers'},
  {id: 'reviews', label: 'Reviews'},
];

function spell(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest} min\`;
  return rest === 0 ? \`\${hours} h\` : \`\${hours} h \${rest} min\`;
}

// ============= MARKS =============

interface Ink {
  main: string;
  accent: string;
  ground: string;
}

const MARKS: Record<MarkId, (ink: Ink) => ReactNode> = {
  crumb: ({main, accent}) => (
    <>
      <path d="M50 14c26 0 44 14 44 32 0 8-4 14-10 17v17q0 8-8 8H24q-8 0-8-8V63C10 60 6 54 6 46c0-18 18-32 44-32Z" fill={main} />
      <path d="M30 34l10 18M46 30l10 18M62 30l10 18" stroke={accent} strokeWidth="8" strokeLinecap="round" />
    </>
  ),
  marlow: ({main, accent, ground}) => (
    <>
      <path d="M14 94V50a36 36 0 0 1 72 0v44Z" fill={main} />
      <path d="M30 94V52a20 20 0 0 1 40 0v42Z" fill={ground} />
      <circle cx="50" cy="52" r="9" fill={accent} />
      <path d="M46 58h8l5 36H41Z" fill={accent} />
    </>
  ),
  spoke: ({main, accent}) => (
    <>
      <circle cx="50" cy="50" r="39" stroke={main} strokeWidth="11" fill="none" />
      {[0, 1, 2, 3, 4, 5].map(turn => <path key={turn} d="M50 50V14" stroke={main} strokeWidth="5" transform={\`rotate(\${turn * 60 + 30} 50 50)\`} />)}
      <circle cx="50" cy="50" r="12" fill={accent} />
    </>
  ),
  brigid: ({main, accent}) => (
    <>
      {[0, 90, 180, 270].map(turn => <path key={turn} d="M36 38V20q0-14 14-14t14 14v18L50 50Z" fill={main} transform={\`rotate(\${turn} 50 50)\`} />)}
      <circle cx="50" cy="50" r="9" fill={accent} />
    </>
  ),
  fern: ({main, accent}) => (
    <>
      <path d="M48 26C38 16 22 14 6 16v62c16-2 32 0 42 10ZM52 26c10-10 26-12 42-10v62c-16-2-32 0-42 10Z" fill={main} />
      <path d="M72 70V32M72 44l12-8M72 44l-10-8M72 57l12-8M72 57l-10-8" stroke={accent} strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  halo: ({main, accent}) => (
    <>
      <path d="M4 90 38 34l16 24 10-14 32 46Z" fill={main} />
      <circle cx="66" cy="22" r="13" stroke={accent} strokeWidth="8" fill="none" />
    </>
  ),
  dog: ({main, accent, ground}) => (
    <>
      <path d="M22 22q28-14 56 0c8 10 8 26 6 40-3 18-16 30-34 30S19 80 16 62c-2-14-2-30 6-40Z" fill={main} />
      <path d="M22 20C8 20 2 34 4 54q2 14 10 14 8 0 10-12 2-18 8-32-4-4-10-4ZM78 20c14 0 20 14 18 34q-2 14-10 14-8 0-10-12-2-18-8-32 4-4 10-4Z" fill={accent} />
      <circle cx="37" cy="46" r="5" fill={ground} /><circle cx="63" cy="46" r="5" fill={ground} />
      <path d="M41 62h18q0 10-9 10t-9-10Z" fill={ground} />
      <path d="M50 70v6q-6 6-12 2M50 76q6 6 12 2" stroke={ground} strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  owl: ({main, accent, ground}) => (
    <>
      <path d="M12 8q18 10 38 10T88 8q4 20 2 44c-2 26-18 42-40 42S12 78 10 52Q8 28 12 8Z" fill={main} />
      <circle cx="32" cy="42" r="17" fill={accent} /><circle cx="68" cy="42" r="17" fill={accent} />
      <circle cx="34" cy="42" r="8" fill={ground} /><circle cx="66" cy="42" r="8" fill={ground} />
      <path d="M50 50l8 10-8 12-8-12Z" fill={ground} />
    </>
  ),
};

/** One-colour versions: some accents stay solid, others are cut out to the field. */
function oneInk(id: MarkId, field: string): Ink {
  const isSolid = id === 'dog' || id === 'marlow' || id === 'halo';
  return {main: 'currentColor', accent: isSolid ? 'currentColor' : field, ground: id === 'owl' ? 'currentColor' : field};
}

function Mark({id, ink}: {id: MarkId; ink?: Ink}) {
  const own = {main: \`var(--rt-\${id}-main)\`, accent: \`var(--rt-\${id}-accent)\`, ground: \`var(--rt-\${id})\`};
  return <svg viewBox="0 0 100 100" aria-hidden="true" {...stylex.props(s.mark)}>{MARKS[id](ink ?? own)}</svg>;
}

function Logo() {
  return (
    <span {...stylex.props(s.logo)}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <path d="M2 2h11v7H2zM15 2h11v7H15z" fill="var(--color-text-primary)" />
        <path d="M2 11h6v7H2zM10 11h16v7H10z" fill="var(--rt-brand)" />
        <path d="M2 20h16v7H2zM20 20h6v7h-6z" fill="var(--color-text-primary)" />
      </svg>
      Rota
    </span>
  );
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#17181B, #F4F3EF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181B)',
  '--color-text-accent': 'light-dark(#17181B, #F4F3EF)',
  '--color-background-body': 'light-dark(#FFFFFF, #131316)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131316)',
  '--rt-brand': 'light-dark(#E4502B, #FF7D59)',
  '--rt-star': 'light-dark(#E4502B, #FF8F6E)',
  // Each customer: field, mark, accent.
  '--rt-crumb': 'light-dark(#FFC247, #E6A92F)',
  '--rt-crumb-main': 'light-dark(#8A3B12, #7A320D)',
  '--rt-crumb-accent': 'light-dark(#FFE3A6, #F6D58F)',
  '--rt-marlow': 'light-dark(#12503D, #12503D)',
  '--rt-marlow-main': '#E9C46A',
  '--rt-marlow-accent': '#F7EBCB',
  '--rt-spoke': 'light-dark(#A9D5F5, #86B8DC)',
  '--rt-spoke-main': '#143A63',
  '--rt-spoke-accent': '#E4502B',
  '--rt-brigid': 'light-dark(#FFBDB3, #E59D93)',
  '--rt-brigid-main': '#A3182F',
  '--rt-brigid-accent': '#FFF1EC',
  '--rt-fern': 'light-dark(#B23F20, #A03619)',
  '--rt-fern-main': '#FBE6D4',
  '--rt-fern-accent': '#B23F20',
  '--rt-halo': 'light-dark(#2445B5, #2445B5)',
  '--rt-halo-main': '#A8C4FF',
  '--rt-halo-accent': '#FFD84D',
  '--rt-dog': 'light-dark(#D5E36B, #B9C750)',
  '--rt-dog-main': '#FFFBEF',
  '--rt-dog-accent': '#5A3A22',
  '--rt-owl': 'light-dark(#23203F, #2B274E)',
  '--rt-owl-main': '#8D83C9',
  '--rt-owl-accent': '#FFC94A',
} as CSSProperties;

const onField = (isDark: boolean) =>
  ({
    colorScheme: isDark ? 'dark' : 'light',
    '--color-text-primary': isDark ? '#FFFFFF' : '#17181B',
    '--color-accent': isDark ? '#FFFFFF' : '#17181B',
  }) as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(14px)'}, to: {opacity: 1, transform: 'none'}});
const turnIn = stylex.keyframes({from: {opacity: 0, transform: 'scale(0.9) rotate(-8deg)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  bar: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  logo: {display: 'inline-flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 21, lineHeight: '24px', fontWeight: 800, letterSpacing: '-0.04em'},
  wide: {display: {default: 'block', [PHONE]: 'none'}},
  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}},
  mark: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 38}, lineHeight: {default: '60px', [PHONE]: '40px'}, fontWeight: 800, letterSpacing: '-0.045em', textWrap: 'balance'},

  // ---- stage ----
  stageBox: {height: '100%', minHeight: {default: 660, [PHONE]: 640}, maxHeight: 880},
  stage: {position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', transitionProperty: 'background-color', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}},
  field: (color: string) => ({backgroundColor: color}),
  scene: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', alignItems: {default: 'center', [STACK]: 'flex-start'}},
  words: {position: 'relative', zIndex: 1, width: {default: '58%', [STACK]: '100%'}, paddingBlock: {default: 24, [STACK]: 56, [PHONE]: 32}, color: 'var(--color-text-primary)'},
  arriving: {animationName: {default: arrive, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'},
  quote: {margin: 0, fontSize: {default: 'clamp(48px, 5.100vw, 74px)', [STACK]: 56, [PHONE]: 38}, lineHeight: {default: 1.03, [PHONE]: 1.06}, fontWeight: 750, letterSpacing: '-0.045em', textWrap: 'balance'},
  by: {margin: 0, marginBlockStart: {default: 28, [PHONE]: 20}, fontSize: {default: 18, [PHONE]: 16}, lineHeight: '26px'},
  person: {display: 'block', fontWeight: 700},
  bigMark: {position: 'absolute', insetInlineEnd: {default: 'max(24px, calc((100% - 1280px) / 2))', [STACK]: -40, [PHONE]: -30}, insetBlockStart: {default: '50%', [STACK]: 'auto'}, insetBlockEnd: {default: 'auto', [STACK]: 72, [PHONE]: 60}, width: {default: 'min(32vw, 440px)', [STACK]: 300, [PHONE]: 200}, transform: {default: 'translateY(-50%)', [STACK]: 'none'}},
  turning: {animationName: {default: turnIn, [REDUCED]: 'none'}, animationDuration: '520ms', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)'},
  steps: {position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 4, marginInlineStart: -8, marginBlockEnd: {default: 20, [PHONE]: 12}},
  count: {marginInlineStart: 8, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},

  picker: {position: 'relative', zIndex: 1, display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'color-mix(in srgb, var(--color-text-primary) 28%, transparent)', color: 'var(--color-text-primary)'},
  pick: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: {default: 'flex-start', [STACK]: 'center'},
    gap: 10,
    minWidth: 0,
    height: {default: 88, [PHONE]: 64},
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: 15,
    lineHeight: '18px',
    fontWeight: 700,
    letterSpacing: '-0.015em',
    textAlign: 'start',
    cursor: 'pointer',
    opacity: {default: 0.62, ':hover': 1, ':focus-visible': 1},
    transitionProperty: 'opacity',
    transitionDuration: '140ms',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
    outlineOffset: -4,
    borderRadius: 8,
  },
  pickOn: {opacity: 1, boxShadow: 'inset 0 3px 0 0 var(--color-text-primary)', borderRadius: 0},
  pickMark: {width: {default: 34, [PHONE]: 28}, height: {default: 34, [PHONE]: 28}, flexShrink: 0},
  pickName: {display: {default: 'block', [STACK]: 'none'}, minWidth: 0},

  // ---- numbers ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  sums: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 4fr) minmax(0, 8fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 36, alignItems: 'start'},
  sumsNote: {marginBlockStart: 16, fontSize: 18, lineHeight: '27px', maxWidth: 420},
  key: {display: 'flex', gap: 20, marginBlockStart: 24},
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 8},
  hollow: {width: 12, height: 12, boxSizing: 'border-box', borderRadius: '50%', borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)'},
  solid: {width: 14, height: 14, borderRadius: '50%', backgroundColor: 'var(--color-text-primary)'},
  lines: {margin: 0, padding: 0, listStyle: 'none'},
  line: {
    display: 'grid',
    gridTemplateColumns: {default: '36px 148px minmax(0, 1fr) 108px', [PHONE]: '32px minmax(0, 1fr) auto'},
    columnGap: {default: 16, [PHONE]: 12},
    rowGap: 6,
    alignItems: 'center',
    width: '100%',
    minHeight: 64,
    paddingBlock: {default: 8, [PHONE]: 12},
    paddingInline: 0,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  lineMark: {display: 'block', boxSizing: 'border-box', width: {default: 36, [PHONE]: 32}, height: {default: 36, [PHONE]: 32}, padding: 7, borderRadius: 9},
  lineName: {fontWeight: 650},
  track: {position: 'relative', display: 'block', height: 36, marginInlineEnd: 60, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, order: {default: 0, [PHONE]: 3}},
  span: (left: string, width: string) => ({position: 'absolute', insetInlineStart: left, width, insetBlockStart: 16, height: 4, borderRadius: 2, backgroundColor: 'var(--color-border-emphasized)'}),
  dot: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: 18, transform: 'translate(-50%, -50%)'}),
  dotLabel: (left: string) => ({position: 'absolute', insetInlineStart: left, insetBlockStart: 6, marginInlineStart: 14, whiteSpace: 'nowrap'}),
  saved: {textAlign: 'end', fontWeight: 650, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  small: {fontSize: 14, lineHeight: '24px', fontVariantNumeric: 'tabular-nums'},

  // ---- reviews ----
  scoreRow: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 28, alignItems: 'end'},
  score: {display: 'flex', alignItems: 'flex-end', gap: 16},
  scoreNumber: {fontSize: {default: 128, [PHONE]: 92}, lineHeight: {default: '104px', [PHONE]: '76px'}, fontWeight: 800, letterSpacing: '-0.065em', fontVariantNumeric: 'tabular-nums'},
  spread: {display: 'grid', gap: 5, margin: 0},
  spreadRow: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr) 44px', columnGap: 12, alignItems: 'center', fontSize: 14, lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},
  spreadTrack: {height: 8, borderRadius: 4, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  spreadFill: (width: string) => ({height: '100%', width, borderRadius: 4, backgroundColor: 'var(--rt-star)'}),
  end: {textAlign: 'end', color: 'var(--color-text-secondary)'},
  filter: {marginBlockStart: 40, marginBlockEnd: 8, maxWidth: '100%'},
  wall: {columnCount: {default: 3, [STACK]: 2, [PHONE]: 1}, columnGap: 56},
  review: {margin: 0, breakInside: 'avoid', paddingBlock: 24, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  reviewText: {margin: 0, marginBlockStart: 10, fontSize: 21, lineHeight: '29px', fontWeight: 550, letterSpacing: '-0.02em', textWrap: 'pretty'},
  reviewBy: {margin: 0, marginBlockStart: 12, fontSize: 15, lineHeight: '22px'},
  stars: {display: 'flex', gap: 2},
  foot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20, paddingBlock: {default: 96, [PHONE]: 64}},
});

// ============= PARTS =============

function Stars({count, size = 15}: {count: number; size?: number}) {
  return (
    <span role="img" aria-label={\`\${count} out of 5\`} {...stylex.props(s.stars)}>
      {[1, 2, 3, 4, 5].map(place => (
        <svg key={place} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
          <path d="m10 1 2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L10 15.200l-5.600 3.100L5.600 12 1 7.600l6.300-.8Z" fill={place <= count ? 'var(--rt-star)' : 'var(--color-border-emphasized)'} />
        </svg>
      ))}
    </span>
  );
}

interface StageProps {
  at: number;
  setAt: (at: number) => void;
}

function QuoteStage({at, setAt}: StageProps) {
  const picker = useRef<HTMLDivElement>(null);
  const touch = useRef(0);
  const customer = CUSTOMERS[at];
  const step = (by: number) => setAt((at + by + CUSTOMERS.length) % CUSTOMERS.length);

  const keys = (event: KeyboardEvent) => {
    const next = {ArrowRight: (at + 1) % CUSTOMERS.length, ArrowLeft: (at - 1 + CUSTOMERS.length) % CUSTOMERS.length, Home: 0, End: CUSTOMERS.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setAt(next);
    picker.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  const swipe = (event: TouchEvent) => {
    const moved = event.changedTouches[0].clientX - touch.current;
    if (Math.abs(moved) > 48) step(moved < 0 ? 1 : -1);
  };

  return (
    <section
      aria-label="What customers say"
      onTouchStart={event => {
        touch.current = event.touches[0].clientX;
      }}
      onTouchEnd={swipe}
      {...stylex.props(s.stage, s.field(\`var(--rt-\${customer.id})\`))}>
      <div {...stylex.props(s.scene)}>
        <div key={customer.id} aria-hidden="true" {...stylex.props(s.bigMark)}><div {...stylex.props(s.turning)}><Mark id={customer.id} /></div></div>
        <div {...stylex.props(s.wrap)} style={onField(customer.isDark)}>
          <figure key={customer.id} id="rt-quote" role="tabpanel" aria-label={customer.name} {...stylex.props(s.words, s.arriving)} style={{margin: 0}}>
            <blockquote {...stylex.props(s.quote)}>{customer.quote}</blockquote>
            <figcaption {...stylex.props(s.by)}>
              <span {...stylex.props(s.person)}>{customer.person}</span>
              {customer.role}, {customer.name}. {customer.what}
            </figcaption>
          </figure>
        </div>
      </div>
      <div {...stylex.props(s.wrap)} style={onField(customer.isDark)}>
        <div {...stylex.props(s.steps)}>
          <IconButton label="Previous customer" variant="ghost" size="lg" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => step(-1)} />
          <IconButton label="Next customer" variant="ghost" size="lg" icon={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => step(1)} />
          <span {...stylex.props(s.count)}>{at + 1} of {CUSTOMERS.length}</span>
        </div>
        <div ref={picker} role="tablist" aria-label="Customers" onKeyDown={keys} {...stylex.props(s.picker)}>
          {CUSTOMERS.map((item, index) => (
            <button key={item.id} type="button" role="tab" aria-selected={index === at} aria-controls="rt-quote" aria-label={item.name} tabIndex={index === at ? 0 : -1} onClick={() => setAt(index)} {...stylex.props(s.pick, index === at && s.pickOn)}>
              <span {...stylex.props(s.pickMark)}><Mark id={item.id} ink={oneInk(item.id, \`var(--rt-\${customer.id})\`)} /></span>
              <span {...stylex.props(s.pickName)}>{item.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Numbers({show}: {show: (id: MarkId) => void}) {
  const place = (minutes: number) => \`\${(minutes / LONGEST) * 100}%\`;
  return (
    <div {...stylex.props(s.wrap, s.sums)}>
      <div>
        <h2 {...stylex.props(s.h2)}>{Math.round(SAVED / 60)} hours back, every week</h2>
        <p {...stylex.props(s.quiet, s.sumsNote)}>That is what these eight save between them. We asked each how long the rota took before, then timed it a month later.</p>
        <div {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.hollow)} />Before</span>
          <span {...stylex.props(s.keyItem)}><span {...stylex.props(s.solid)} />With Rota</span>
        </div>
      </div>
      <ul {...stylex.props(s.lines)}>
        {BY_SAVED.map(item => (
          <li key={item.id}>
            <button type="button" aria-label={\`\${item.name}: \${spell(item.before)} before, \${spell(item.after)} with Rota. Read the quote\`} onClick={() => show(item.id)} {...stylex.props(s.line)}>
              <span {...stylex.props(s.lineMark, s.field(\`var(--rt-\${item.id})\`))}><Mark id={item.id} /></span>
              <span {...stylex.props(s.lineName)}>{item.name}</span>
              <span {...stylex.props(s.track)}>
                <span {...stylex.props(s.span(place(item.after), place(item.before - item.after)))} />
                <span {...stylex.props(s.dot(place(item.after)))}><span {...stylex.props(s.solid)} style={{display: 'block'}} /></span>
                <span {...stylex.props(s.dot(place(item.before)))}><span {...stylex.props(s.hollow)} style={{display: 'block', backgroundColor: 'var(--color-background-body)'}} /></span>
                <span {...stylex.props(s.quiet, s.small, s.dotLabel(place(item.before)))}>{spell(item.before)}</span>
              </span>
              <span {...stylex.props(s.saved)}>{spell(item.after)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Reviews() {
  const [writer, setWriter] = useState<string>('Everyone');
  const shown = REVIEWS.filter(review => writer === 'Everyone' || review.writer === writer);
  return (
    <div {...stylex.props(s.wrap)}>
      <div {...stylex.props(s.scoreRow)}>
        <div {...stylex.props(s.score)}>
          <span {...stylex.props(s.scoreNumber)}>{SCORE.toFixed(1)}</span>
          <div>
            <Stars count={Math.round(SCORE)} size={22} />
            <p {...stylex.props(s.quiet)} style={{marginBlockStart: 6}}>from {SCORE_COUNT.toLocaleString('en-GB')} reviews</p>
          </div>
        </div>
        <div role="img" aria-label={\`Scores from five stars to one: \${SCORES.join(', ')}\`} {...stylex.props(s.spread)}>
          {SCORES.map((count, index) => (
            <div key={index} {...stylex.props(s.spreadRow)}>
              <span>{5 - index}</span>
              <div {...stylex.props(s.spreadTrack)}><div {...stylex.props(s.spreadFill(\`\${Math.max((count / SCORES[0]) * 100, 0.8)}%\`))} /></div>
              <span {...stylex.props(s.end)}>{count.toLocaleString('en-GB')}</span>
            </div>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.filter)}>
        <SegmentedControl label="Reviews from" value={writer} onChange={setWriter}>
          {WRITERS.map(item => <SegmentedControlItem key={item} value={item} label={item} />)}
        </SegmentedControl>
      </div>
      <div aria-live="polite" {...stylex.props(s.wall)}>
        {shown.map(review => (
          <figure key={review.person} {...stylex.props(s.review)}>
            <Stars count={review.stars} />
            <blockquote {...stylex.props(s.reviewText)}>{review.text}</blockquote>
            <figcaption {...stylex.props(s.reviewBy)}>{review.person}, <span {...stylex.props(s.quiet)}>{review.job}</span></figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

// ============= PAGE =============

function Customers() {
  const toast = useToast();
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [part, setPart] = useState('quotes');

  const parts = () => Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-part]') ?? []);
  const jump = (id: string) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    parts().find(node => node.dataset.part === id)?.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'});
  };
  const spy = () => {
    const box = scroller.current;
    if (box === null) return;
    const top = box.getBoundingClientRect().top;
    const current = parts().filter(node => node.getBoundingClientRect().top - top < box.clientHeight * 0.4).at(-1);
    if (current?.dataset.part) setPart(current.dataset.part);
  };
  const start = () => toast({body: 'Sign-up would open here', uniqueID: 'start', collisionBehavior: 'overwrite'});

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <Logo />
              <div {...stylex.props(s.wide)}>
                <SegmentedControl label="Go to" value={part} onChange={jump}>
                  {JUMPS.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.label} />)}
                </SegmentedControl>
              </div>
              <Button label="Try Rota" variant="primary" size="lg" onClick={start} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} ref={scroller} onScroll={spy}>
            <div data-part="quotes" {...stylex.props(s.stageBox)}><QuoteStage at={at} setAt={setAt} /></div>
            <section data-part="numbers" aria-label="Time saved" {...stylex.props(s.section)}>
              <Numbers
                show={id => {
                  setAt(CUSTOMERS.findIndex(item => item.id === id));
                  jump('quotes');
                }}
              />
            </section>
            <section data-part="reviews" aria-label="Reviews" {...stylex.props(s.section)}><Reviews /></section>
            <div {...stylex.props(s.wrap, s.foot)}>
              <h2 {...stylex.props(s.h2)}>Do next week’s with us</h2>
              <Button label="Try Rota free for a month" variant="primary" size="lg" onClick={start} />
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

export default function MarketingSocialProof() {
  return (
    <ToastViewport position="bottomStart">
      <Customers />
    </ToastViewport>
  );
}
`;export{e as default};