var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Footer Collection — five footers for one site, Saltline, a night-ferry
 * company. The same links, languages, sailings and sign-up run through all
 * five, so they can be compared on layout alone.
 *
 * Frame: LayoutHeader (title, jump control) | LayoutContent, one scroll of
 * full-width footers, each under a short caption.
 *
 * Shared state: language, currency and sign-up belong to the visitor, not the
 * footer. Change the language in one and every footer changes with it. The
 * ferry in the first footer sails to the other shore on sign-up.
 *
 * Responsive contract:
 * - >=960px: link columns sit beside the sign-up; sailings sit beside links.
 * - 641-959px: sign-up and sailings move above the link columns.
 * - <=640px: links fall to two columns, bottom rows wrap, the jump control
 *   becomes a menu, and the ferry and shores shrink.
 *
 * Container policy: footers own their full-width surface, so there are no
 * cards. Only the sailings list and the fare are set apart, by rules.
 *
 * Fixture policy: fixed sailings, rates and dates, formatted with Intl. No
 * clocks, randomness or network assets.
 */

import {useRef, useState, type CSSProperties, type MouseEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {CameraIcon, CheckIcon, ChevronDownIcon, GlobeIcon, PlayIcon, RssIcon} from 'lucide-react';

// ============= FIXTURES =============

const VARIANTS = [
  {id: 'waterline', name: 'Waterline', note: 'For the home page. Links, sign-up, sailings and language in one place.'},
  {id: 'slim', name: 'Slim', note: 'For articles and checkout, where one row is enough.'},
  {id: 'departures', name: 'Departures', note: 'For route pages. Tonight’s sailings lead, the name closes.'},
  {id: 'centered', name: 'Centered', note: 'For campaign pages with a single thing to do.'},
  {id: 'booking', name: 'Booking', note: 'For signed-in pages. Language and currency change the fare in place.'},
] as const;
type VariantId = (typeof VARIANTS)[number]['id'];

type Lang = 'en-GB' | 'de-DE' | 'nb-NO';
type Currency = 'EUR' | 'GBP' | 'NOK';

const LANGS = [
  {value: 'en-GB', label: 'English'},
  {value: 'de-DE', label: 'Deutsch'},
  {value: 'nb-NO', label: 'Norsk'},
];
const CURRENCIES = [
  {value: 'EUR', label: 'Euro'},
  {value: 'GBP', label: 'Pound'},
  {value: 'NOK', label: 'Krone'},
];
const RATE: Record<Currency, number> = {EUR: 1, GBP: 0.84, NOK: 11.6};
const FARE_EUR = 118;
const FARE_DAY = Date.UTC(2027, 4, 14);

const SAILINGS = [
  {from: 'Kiel', to: 'Oslo', leaves: '14:00', lands: '10:00', late: 0},
  {from: 'Harwich', to: 'Esbjerg', leaves: '17:30', lands: '11:15', late: 40},
  {from: 'Newcastle', to: 'Bergen', leaves: '18:15', lands: '15:00', late: 0},
  {from: 'Hull', to: 'Rotterdam', leaves: '20:30', lands: '08:15', late: 0},
];
const LATE = SAILINGS.filter(row => row.late > 0).length;

interface Copy {
  close: string;
  columns: {title: string; links: string[]}[];
  legal: string[];
  about: string;
  tonight: string;
  onTime: string;
  late: (minutes: number) => string;
  summary: string;
  signTitle: string;
  signBody: string;
  email: string;
  join: string;
  empty: string;
  bad: string;
  joined: (email: string) => string;
  undo: string;
  language: string;
  currency: string;
  fare: string;
  rights: string;
  opens: (page: string) => string;
}

const COPY: Record<Lang, Copy> = {
  'en-GB': {
    close: 'Go to sleep in Kiel, wake up in Oslo',
    columns: [
      {title: 'Sail', links: ['Routes', 'Timetable', 'Cabins', 'Cars and bikes']},
      {title: 'On board', links: ['Food', 'Dogs', 'Children', 'Step-free access']},
      {title: 'Help', links: ['Change a booking', 'Delays', 'Lost property', 'Contact us']},
      {title: 'Company', links: ['About us', 'Our ships', 'Jobs', 'Press']},
    ],
    legal: ['Terms', 'Privacy', 'Cookies'],
    about: 'Four routes across the North Sea and the Skagerrak, every night of the year.',
    tonight: 'Tonight’s sailings',
    onTime: 'On time',
    late: minutes => \`\${minutes} min late\`,
    summary: \`\${SAILINGS.length - LATE} of \${SAILINGS.length} sailings on time\`,
    signTitle: 'Cheap cabins, before they go',
    signBody: 'One email, on the first Monday of the month.',
    email: 'Email address',
    join: 'Sign up',
    empty: 'Type your email address first',
    bad: 'Check the part after @',
    joined: email => \`We will write to \${email}\`,
    undo: 'Undo',
    language: 'Language',
    currency: 'Currency',
    fare: 'Kiel to Oslo, inside cabin for two',
    rights: '© 2027 Saltline Ferries',
    opens: page => \`\${page} would open here\`,
  },
  'de-DE': {
    close: 'In Kiel einschlafen, in Oslo aufwachen',
    columns: [
      {title: 'Reisen', links: ['Strecken', 'Fahrplan', 'Kabinen', 'Auto und Fahrrad']},
      {title: 'An Bord', links: ['Essen', 'Hunde', 'Kinder', 'Barrierefrei']},
      {title: 'Hilfe', links: ['Buchung ändern', 'Verspätungen', 'Fundbüro', 'Kontakt']},
      {title: 'Firma', links: ['Über uns', 'Schiffe', 'Jobs', 'Presse']},
    ],
    legal: ['AGB', 'Datenschutz', 'Cookies'],
    about: 'Vier Strecken über Nordsee und Skagerrak, jede Nacht im Jahr.',
    tonight: 'Abfahrten heute',
    onTime: 'Pünktlich',
    late: minutes => \`\${minutes} Min. später\`,
    summary: \`\${SAILINGS.length - LATE} von \${SAILINGS.length} Abfahrten pünktlich\`,
    signTitle: 'Günstige Kabinen, bevor sie weg sind',
    signBody: 'Eine E-Mail am ersten Montag im Monat.',
    email: 'E-Mail-Adresse',
    join: 'Anmelden',
    empty: 'Bitte zuerst die E-Mail-Adresse eingeben',
    bad: 'Bitte den Teil nach @ prüfen',
    joined: email => \`Wir schreiben an \${email}\`,
    undo: 'Rückgängig',
    language: 'Sprache',
    currency: 'Währung',
    fare: 'Kiel nach Oslo, Innenkabine für zwei',
    rights: '© 2027 Saltline Ferries',
    opens: page => \`Hier würde „\${page}“ öffnen\`,
  },
  'nb-NO': {
    close: 'Sovne i Kiel, våkne i Oslo',
    columns: [
      {title: 'Reise', links: ['Ruter', 'Rutetider', 'Lugarer', 'Bil og sykkel']},
      {title: 'Om bord', links: ['Mat', 'Hund', 'Barn', 'Trinnfri adkomst']},
      {title: 'Hjelp', links: ['Endre bestilling', 'Forsinkelser', 'Hittegods', 'Kontakt oss']},
      {title: 'Selskapet', links: ['Om oss', 'Skipene', 'Jobb', 'Presse']},
    ],
    legal: ['Vilkår', 'Personvern', 'Kapsler'],
    about: 'Fire ruter over Nordsjøen og Skagerrak, hver natt hele året.',
    tonight: 'Avganger i kveld',
    onTime: 'I rute',
    late: minutes => \`\${minutes} min forsinket\`,
    summary: \`\${SAILINGS.length - LATE} av \${SAILINGS.length} avganger i rute\`,
    signTitle: 'Rimelige lugarer, før de er borte',
    signBody: 'Én e-post, første mandag i måneden.',
    email: 'E-postadresse',
    join: 'Meld på',
    empty: 'Skriv inn e-postadressen først',
    bad: 'Sjekk delen etter @',
    joined: email => \`Vi skriver til \${email}\`,
    undo: 'Angre',
    language: 'Språk',
    currency: 'Valuta',
    fare: 'Kiel til Oslo, innvendig lugar for to',
    rights: '© 2027 Saltline Ferries',
    opens: page => \`\${page} ville åpnet her\`,
  },
};

const SOCIAL = [
  {label: 'Photos', icon: CameraIcon},
  {label: 'Films', icon: PlayIcon},
  {label: 'News feed', icon: RssIcon},
];

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1D49C9, #9DB6FF)',
  '--color-text-accent': 'light-dark(#1D49C9, #AFC3FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1C52)',
  '--color-background-body': 'light-dark(#F6F8FC, #0D1220)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0D1220)',
  '--sl-sky': 'light-dark(#CFE1F8, #101A35)',
  '--sl-sun': 'light-dark(#FF7A59, #E9EDF8)',
  '--sl-sea': 'light-dark(#1D49C9, #1A3796)',
  '--sl-far': 'light-dark(#93B4E8, #223262)',
  '--sl-near': 'light-dark(#5C86D6, #2C4183)',
  '--sl-snow': 'light-dark(#F4F8FE, #4A5F9E)',
  '--sl-hull': 'light-dark(#FFFFFF, #E4EAF9)',
  '--sl-red': 'light-dark(#E8442C, #F0644C)',
  '--sl-glass': 'light-dark(#26418F, #F9D37A)',
  '--sl-late': 'light-dark(#B23A0E, #FFB38F)',
} as CSSProperties;

const onSea = {
  '--color-accent': '#FFFFFF',
  '--color-on-accent': '#17379B',
  '--color-text-accent': '#FFFFFF',
  '--color-text-primary': '#FFFFFF',
  '--color-text-secondary': '#D3DEFA',
  '--color-background-surface': '#17379B',
  '--color-border-emphasized': 'rgba(255, 255, 255, 0.5)',
  '--color-border': 'rgba(255, 255, 255, 0.22)',
  '--color-overlay-hover': 'rgba(255, 255, 255, 0.12)',
  '--color-text-error': '#FFD3C7',
  '--color-error': '#FFB3A0',
  '--color-error-muted': '#17379B',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const bob = stylex.keyframes({
  '0%': {transform: 'translateY(0px) rotate(-0.5deg)'},
  '50%': {transform: 'translateY(4px) rotate(0.6deg)'},
  '100%': {transform: 'translateY(0px) rotate(-0.5deg)'},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 15, lineHeight: '22px'},
  bar: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 40, width: '100%', maxWidth: 1328, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 0}},
  title: {margin: 0, marginInlineEnd: 'auto', color: 'inherit', fontSize: 18, lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.02em'},

  caption: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 16, rowGap: 2, paddingBlockStart: {default: 72, [PHONE]: 56}, paddingBlockEnd: 16},
  captionFirst: {paddingBlockStart: 24},
  captionName: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  quiet: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  end: {height: {default: 72, [PHONE]: 48}},

  wrap: {width: '100%', maxWidth: 1360, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}},
  plain: {backgroundColor: 'var(--color-background-surface)', borderBlockWidth: 1, borderInlineWidth: 0, borderStyle: 'solid', borderColor: 'var(--color-border)'},

  // ---- links ----
  link: {
    display: 'inline-block',
    paddingBlock: 5,
    color: 'var(--color-text-primary)',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textDecorationThickness: 1,
    textUnderlineOffset: 4,
    borderRadius: 4,
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  linkQuiet: {color: 'var(--color-text-secondary)'},
  columns: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 24, rowGap: 28},
  colTitle: {margin: 0, marginBlockEnd: 6, color: 'inherit', fontSize: 15, lineHeight: '22px', fontWeight: 700},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: {default: 20, [PHONE]: 16}, rowGap: 4},
  push: {marginInlineEnd: 'auto', flexBasis: {default: 'auto', [PHONE]: '100%'}},
  ownLine: {flexBasis: {default: 'auto', [PHONE]: '100%'}},

  // ---- wordmark ----
  mark: {display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 20, lineHeight: '24px', fontWeight: 800, letterSpacing: '-0.035em'},

  // ---- waterline ----
  sky: {position: 'relative', height: {default: 288, [PHONE]: 262}, backgroundColor: 'var(--sl-sky)', overflow: 'hidden'},
  closing: {position: 'relative', zIndex: 1, margin: 0, paddingBlockStart: {default: 40, [PHONE]: 28}, color: 'var(--color-text-primary)', fontSize: {default: 46, [STACK]: 38, [PHONE]: 31}, lineHeight: {default: '50px', [STACK]: '42px', [PHONE]: '35px'}, fontWeight: 800, letterSpacing: '-0.04em', textWrap: 'balance', maxWidth: {default: 640, [STACK]: 420, [PHONE]: 280}},
  sun: {position: 'absolute', insetBlockStart: {default: 44, [PHONE]: 118}, insetInlineEnd: {default: '27%', [PHONE]: 34}, width: {default: 92, [PHONE]: 54}, height: {default: 92, [PHONE]: 54}, borderRadius: '50%', backgroundColor: 'var(--sl-sun)'},
  shoreStart: {position: 'absolute', insetInlineStart: 0, insetBlockEnd: 0, width: {default: 330, [PHONE]: 150}},
  shoreEnd: {position: 'absolute', insetInlineEnd: 0, insetBlockEnd: 0, width: {default: 560, [STACK]: 420, [PHONE]: 230}},
  course: {
    position: 'absolute',
    insetBlockEnd: -7,
    insetInlineStart: {default: '24%', [STACK]: '30%', [PHONE]: '25%'},
    width: {default: 292, [PHONE]: 168},
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '4.5s', [REDUCED]: '0s'},
    transitionTimingFunction: 'cubic-bezier(0.45, 0, 0.2, 1)',
  },
  arrived: {insetInlineStart: {default: '52%', [STACK]: '48%', [PHONE]: '46%'}},
  ferry: {display: 'block', width: '100%', overflow: 'visible', transformOrigin: '50% 90%', animationName: {default: bob, [REDUCED]: 'none'}, animationDuration: '6s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  swell: {position: 'relative', zIndex: 1, display: 'block', width: '100%', height: 14, marginBlockStart: -13},
  sea: {backgroundColor: 'var(--sl-sea)'},
  onSea: {color: '#FFFFFF', colorScheme: 'dark'},
  seaGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 36, paddingBlockStart: {default: 40, [PHONE]: 32}, paddingBlockEnd: 32},
  firstOnStack: {order: {default: 0, [STACK]: -1}},
  foot: {paddingBlock: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- sign-up ----
  signTitle: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '27px', fontWeight: 700, letterSpacing: '-0.025em', textWrap: 'balance'},
  signForm: {display: 'flex', alignItems: 'flex-start', gap: 8, marginBlockStart: 16},
  grow: {flexGrow: 1, minWidth: 0},
  fixed: {flexShrink: 0},
  joined: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, marginBlockStart: 16, fontWeight: 600, overflowWrap: 'anywhere'},

  // ---- sailings ----
  status: {display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 36, paddingInline: 12, marginInlineStart: -12, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'inherit', font: 'inherit', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)'},
  pips: {display: 'inline-flex', gap: 3},
  pip: {width: 6, height: 14, borderRadius: 2, backgroundColor: 'currentColor', opacity: 0.9},
  pipLate: {backgroundColor: 'var(--sl-late)', opacity: 1, transform: 'translateY(4px)'},
  sailings: {width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums'},
  cell: {paddingBlock: 11, paddingInline: 0, textAlign: 'start', fontWeight: 400, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  cellTime: {width: 64},
  cellRoute: {fontWeight: 650},
  cellEnd: {textAlign: 'end', whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  late: {color: 'var(--sl-late)', fontWeight: 600},
  popTitle: {margin: 0, marginBlockEnd: 4, color: 'inherit', fontSize: 16, lineHeight: '22px', fontWeight: 700},

  // ---- slim ----
  slim: {paddingBlock: 14},

  // ---- departures ----
  depart: {overflow: 'hidden'},
  departGrid: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 40, paddingBlockStart: {default: 52, [PHONE]: 36}, paddingBlockEnd: 28},
  departTitle: {margin: 0, marginBlockEnd: 10, color: 'inherit', fontSize: 28, lineHeight: '33px', fontWeight: 750, letterSpacing: '-0.03em'},
  giant: {display: 'block', width: '100%', marginBlockStart: 12, color: 'var(--color-accent)'},

  // ---- centered ----
  center: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, paddingBlock: {default: 52, [PHONE]: 40}, textAlign: 'center'},
  centerRow: {justifyContent: 'center'},

  // ---- booking ----
  book: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, alignItems: 'end', paddingBlock: 28},
  fare: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 14, rowGap: 2},
  farePrice: {fontSize: 34, lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  pickers: {display: 'flex', gap: 12},
  picker: {width: {default: 168, [PHONE]: '50%'}, minWidth: 0},
});

// ============= ART =============

function Mark({size = 28}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="14" fill="var(--sl-red)" />
      <path d="M0 15.500c2.300 0 2.300-2 4.700-2s2.300 2 4.600 2 2.400-2 4.700-2 2.300 2 4.700 2 2.300-2 4.600-2 2.400 2 4.700 2A14 14 0 0 1 0 15.500Z" fill="var(--color-accent)" />
    </svg>
  );
}

function Wordmark() {
  return (
    <span {...stylex.props(s.mark)}>
      <Mark />
      Saltline
    </span>
  );
}

const DECK_WINDOWS = Array.from({length: 15}, (_, index) => 50 + index * 13);
const TOP_WINDOWS = Array.from({length: 9}, (_, index) => 78 + index * 14);

function Ferry() {
  return (
    <svg viewBox="0 0 300 116" aria-hidden="true" {...stylex.props(s.ferry)}>
      <path d="M146 4h30l-5 24h-30z" fill="var(--sl-red)" />
      <path d="M144.500 11h30l-1.700 7h-30z" fill="#FFFFFF" />
      <path d="M212 12v16M206 17h12" stroke="var(--sl-hull)" strokeWidth="2.500" />
      <path d="M66 28h154q5 0 7 4l8 18H60V34q0-6 6-6Z" fill="var(--sl-hull)" />
      <path d="M36 48h210q6 0 8 4l7 20H28V56q0-8 8-8Z" fill="var(--sl-hull)" />
      {TOP_WINDOWS.map(x => <rect key={x} x={x} y="35" width="8" height="7" rx="1.500" fill="var(--sl-glass)" />)}
      <path d="M210 35h12l4 8h-16z" fill="var(--sl-glass)" />
      {DECK_WINDOWS.map(x => <rect key={x} x={x} y="56" width="7" height="6" rx="1.500" fill="var(--sl-glass)" />)}
      <path d="M8 70h286q3 0 2 3-8 24-20 43H26Q12 98 6 73q-1-3 2-3Z" fill="var(--sl-hull)" />
      <path d="M12 86h279q-6 16-15 30H26Q17 102 12 86Z" fill="var(--sl-red)" />
    </svg>
  );
}

function HarbourShore() {
  return (
    <svg viewBox="0 0 330 150" aria-hidden="true" {...stylex.props(s.shoreStart)}>
      <path d="M0 96q60-26 118-12t96 34 116 32H0Z" fill="var(--sl-far)" />
      <path d="M0 122q90-16 170 4t120 24H0Z" fill="var(--sl-near)" />
      <path d="M196 60h22l5 72h-32z" fill="var(--sl-hull)" />
      <path d="M194.600 84h24.800l1.400 20h-27.600z" fill="var(--sl-red)" />
      <path d="M192 60h30M199 46h16v14h-16z" fill="var(--sl-glass)" stroke="var(--sl-red)" strokeWidth="3" />
      <path d="M195 46q12-16 24 0Z" fill="var(--sl-red)" />
    </svg>
  );
}

function FjordShore() {
  return (
    <svg viewBox="0 0 560 240" aria-hidden="true" {...stylex.props(s.shoreEnd)}>
      <path d="M96 240 236 96l44 38 92-108 72 84 40-34 76 74v90Z" fill="var(--sl-far)" />
      <path d="m372 26-40 47 18 8 16-12 14 16 20-14 18 10Z" fill="var(--sl-snow)" />
      <path d="m236 96-24 25 14 4 12-9 16 10 10-6Z" fill="var(--sl-snow)" />
      <path d="M210 240q64-52 142-46t208-44v90Z" fill="var(--sl-near)" />
      {[[392, 188], [428, 194], [470, 178]].map(([x, y]) => (
        <g key={x} transform={\`translate(\${x} \${y})\`}>
          <path d="M0 14h24v20H0z" fill="var(--sl-red)" />
          <path d="M-3 15 12 1l15 14z" fill="var(--sl-hull)" />
          <path d="M9 21h6v7H9z" fill="var(--sl-glass)" />
        </g>
      ))}
    </svg>
  );
}

function Swell({id}: {id: string}) {
  return (
    <svg aria-hidden="true" {...stylex.props(s.swell)}>
      <defs>
        <pattern id={id} width="48" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 9C12 9 12 1 24 1s12 8 24 8v5H0Z" fill="var(--sl-sea)" />
        </pattern>
      </defs>
      <rect width="100%" height="14" fill={\`url(#\${id})\`} />
    </svg>
  );
}

// ============= SHARED PARTS =============

interface Visitor {
  lang: Lang;
  setLang: (lang: Lang) => void;
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  joined: string | null;
  setJoined: (email: string | null) => void;
  open: (page: string) => void;
}
interface PartProps {
  visitor: Visitor;
}

function FootLink({page, visitor, isQuiet = false}: PartProps & {page: string; isQuiet?: boolean}) {
  const follow = (event: MouseEvent) => {
    event.preventDefault();
    visitor.open(page);
  };
  return (
    <a href="/" onClick={follow} {...stylex.props(s.link, isQuiet && s.linkQuiet)}>
      {page}
    </a>
  );
}

function LinkColumns({visitor}: PartProps) {
  return (
    <nav aria-label="Site" {...stylex.props(s.columns)}>
      {COPY[visitor.lang].columns.map(column => (
        <div key={column.title}>
          <h4 {...stylex.props(s.colTitle)}>{column.title}</h4>
          <ul {...stylex.props(s.list)}>
            {column.links.map(page => (
              <li key={page}><FootLink page={page} visitor={visitor} isQuiet /></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Legal({visitor}: PartProps) {
  return COPY[visitor.lang].legal.map(page => <FootLink key={page} page={page} visitor={visitor} isQuiet />);
}

function LanguagePicker({visitor}: PartProps) {
  return (
    <Selector
      label={COPY[visitor.lang].language}
      isLabelHidden
      variant="ghost"
      startIcon={GlobeIcon}
      options={LANGS}
      value={visitor.lang}
      onChange={value => visitor.setLang(value as Lang)}
    />
  );
}

function Social({visitor}: PartProps) {
  return (
    <span {...stylex.props(s.row)} style={{columnGap: 4}}>
      {SOCIAL.map(item => (
        <IconButton key={item.label} label={item.label} variant="ghost" icon={<Icon icon={item.icon} size="sm" />} onClick={() => visitor.open(item.label)} />
      ))}
    </span>
  );
}

function SailingTable({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <table aria-label={copy.tonight} {...stylex.props(s.sailings)}>
      <tbody>
        {SAILINGS.map(row => (
          <tr key={row.from}>
            <td {...stylex.props(s.cell, s.cellTime)}>{row.leaves}</td>
            <th scope="row" {...stylex.props(s.cell, s.cellRoute)}>{row.from} – {row.to}</th>
            <td {...stylex.props(s.cell, s.cellEnd, row.late > 0 && s.late)}>{row.late > 0 ? copy.late(row.late) : copy.onTime}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One pip per sailing; a late one hangs lower than the rest. */
function SailingStatus({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <Popover
      label={copy.tonight}
      placement="above"
      alignment="start"
      width={340}
      content={
        <div style={theme}>
          <h4 {...stylex.props(s.popTitle)}>{copy.tonight}</h4>
          <SailingTable visitor={visitor} />
        </div>
      }>
      {trigger => (
        <button type="button" ref={trigger.ref} onClick={trigger.onClick} {...stylex.props(s.status)}>
          <span aria-hidden="true" {...stylex.props(s.pips)}>
            {SAILINGS.map(row => <span key={row.from} {...stylex.props(s.pip, row.late > 0 && s.pipLate)} />)}
          </span>
          {copy.summary}
          <Icon icon={ChevronDownIcon} size="xsm" color="inherit" />
        </button>
      )}
    </Popover>
  );
}

function SignUp({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<'empty' | 'bad' | null>(null);

  const submit = () => {
    const value = email.trim();
    if (value === '') return setProblem('empty');
    if (!EMAIL.test(value)) return setProblem('bad');
    setProblem(null);
    visitor.setJoined(value);
  };

  return (
    <section>
      <h4 {...stylex.props(s.signTitle)}>{copy.signTitle}</h4>
      <p {...stylex.props(s.quiet)} style={{marginBlockStart: 6}}>{copy.signBody}</p>
      <div aria-live="polite">
        {visitor.joined === null ? (
          <form
            noValidate
            {...stylex.props(s.signForm)}
            onSubmit={event => {
              event.preventDefault();
              submit();
            }}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                label={copy.email}
                isLabelHidden
                type="email"
                autoComplete="email"
                size="lg"
                width="100%"
                placeholder={copy.email}
                value={email}
                status={problem === null ? undefined : {type: 'error', message: copy[problem]}}
                onChange={value => {
                  setEmail(value);
                  if (problem !== null) setProblem(null);
                }}
              />
            </div>
            <Button type="submit" label={copy.join} variant="primary" size="lg" xstyle={s.fixed} />
          </form>
        ) : (
          <div {...stylex.props(s.joined)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.grow)}>{copy.joined(visitor.joined)}</span>
            <Button label={copy.undo} variant="ghost" size="sm" onClick={() => visitor.setJoined(null)} />
          </div>
        )}
      </div>
    </section>
  );
}

// ============= FOOTERS =============

function WaterlineFooter({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <>
      <div {...stylex.props(s.sky)}>
        <span aria-hidden="true" {...stylex.props(s.sun)} />
        <HarbourShore />
        <FjordShore />
        <div {...stylex.props(s.wrap)}>
          <p {...stylex.props(s.closing)}>{copy.close}</p>
        </div>
        <div {...stylex.props(s.course, visitor.joined !== null && s.arrived)}><Ferry /></div>
      </div>
      <Swell id="sl-swell" />
      <footer {...stylex.props(s.sea)}>
        <div {...stylex.props(s.wrap, s.onSea)} style={onSea}>
          <div {...stylex.props(s.seaGrid)}>
            <LinkColumns visitor={visitor} />
            <div {...stylex.props(s.firstOnStack)}><SignUp visitor={visitor} /></div>
          </div>
          <div {...stylex.props(s.row, s.foot)}>
            <span {...stylex.props(s.push)}><SailingStatus visitor={visitor} /></span>
            <Legal visitor={visitor} />
            <LanguagePicker visitor={visitor} />
          </div>
        </div>
      </footer>
    </>
  );
}

function SlimFooter({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <footer {...stylex.props(s.plain)}>
      <div {...stylex.props(s.wrap, s.row, s.slim)}>
        <span {...stylex.props(s.row, s.quiet, s.push)} style={{columnGap: 12}}>
          <Mark size={24} />
          {copy.rights}
        </span>
        <FootLink page={copy.columns[0].links[1]} visitor={visitor} isQuiet />
        <FootLink page={copy.columns[2].links[3]} visitor={visitor} isQuiet />
        <Legal visitor={visitor} />
        <Social visitor={visitor} />
      </div>
    </footer>
  );
}

function DeparturesFooter({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <footer {...stylex.props(s.plain, s.depart)}>
      <div {...stylex.props(s.wrap)}>
        <div {...stylex.props(s.departGrid)}>
          <section>
            <h4 {...stylex.props(s.departTitle)}>{copy.tonight}</h4>
            <SailingTable visitor={visitor} />
          </section>
          <LinkColumns visitor={visitor} />
        </div>
        <div {...stylex.props(s.row, s.foot)}>
          <span {...stylex.props(s.quiet, s.push)}>{copy.about}</span>
          <Legal visitor={visitor} />
          <LanguagePicker visitor={visitor} />
        </div>
        <svg viewBox="0 0 1280 224" role="img" aria-label="Saltline" {...stylex.props(s.giant)}>
          <text x="-14" y="262" textLength="1290" lengthAdjust="spacingAndGlyphs" fontSize="352" fontWeight="800" letterSpacing="-14" fill="currentColor">Saltline</text>
        </svg>
      </div>
    </footer>
  );
}

function CenteredFooter({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  return (
    <footer {...stylex.props(s.plain)}>
      <div {...stylex.props(s.wrap, s.center)}>
        <Wordmark />
        <p {...stylex.props(s.quiet)}>{copy.about}</p>
        <Social visitor={visitor} />
        <div {...stylex.props(s.row, s.centerRow)}>
          <span {...stylex.props(s.quiet, s.ownLine)}>{copy.rights}</span>
          <Legal visitor={visitor} />
        </div>
      </div>
    </footer>
  );
}

function BookingFooter({visitor}: PartProps) {
  const copy = COPY[visitor.lang];
  const price = new Intl.NumberFormat(visitor.lang, {style: 'currency', currency: visitor.currency, maximumFractionDigits: 0}).format(FARE_EUR * RATE[visitor.currency]);
  const day = new Intl.DateTimeFormat(visitor.lang, {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'}).format(FARE_DAY);
  return (
    <footer {...stylex.props(s.plain)}>
      <div {...stylex.props(s.wrap)}>
        <div {...stylex.props(s.book)}>
          <div aria-live="polite">
            <div {...stylex.props(s.fare)}>
              <span {...stylex.props(s.farePrice)}>{price}</span>
              <span>{day}</span>
            </div>
            <p {...stylex.props(s.quiet)}>{copy.fare}</p>
          </div>
          <div {...stylex.props(s.pickers)}>
            <div {...stylex.props(s.picker)}>
              <Selector label={copy.language} size="lg" width="100%" options={LANGS} value={visitor.lang} onChange={value => visitor.setLang(value as Lang)} />
            </div>
            <div {...stylex.props(s.picker)}>
              <Selector label={copy.currency} size="lg" width="100%" options={CURRENCIES} value={visitor.currency} onChange={value => visitor.setCurrency(value as Currency)} />
            </div>
          </div>
        </div>
        <div {...stylex.props(s.row, s.foot)}>
          <span {...stylex.props(s.push)}><SailingStatus visitor={visitor} /></span>
          <span {...stylex.props(s.quiet, s.ownLine)}>{copy.rights}</span>
          <Legal visitor={visitor} />
        </div>
      </div>
    </footer>
  );
}

const FOOTERS: Record<VariantId, (props: PartProps) => ReactNode> = {
  waterline: WaterlineFooter,
  slim: SlimFooter,
  departures: DeparturesFooter,
  centered: CenteredFooter,
  booking: BookingFooter,
};

// ============= PAGE =============

function Collection() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 760px)');
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<VariantId>('waterline');
  const [lang, setLang] = useState<Lang>('en-GB');
  const [currency, setCurrency] = useState<Currency>('EUR');
  const [joined, setJoined] = useState<string | null>(null);

  const visitor: Visitor = {
    lang,
    setLang,
    currency,
    setCurrency,
    joined,
    setJoined,
    open: page => toast({body: COPY[lang].opens(page), uniqueID: 'link', collisionBehavior: 'overwrite'}),
  };

  const sections = () => Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-footer]') ?? []);

  const jump = (id: string) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sections().find(node => node.dataset.footer === id)?.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'});
  };

  const spy = () => {
    const box = scroller.current;
    if (box === null) return;
    const top = box.getBoundingClientRect().top;
    const nodes = sections();
    const isAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    const passed = nodes.filter(node => node.getBoundingClientRect().top - top < box.clientHeight * 0.4);
    const current = isAtEnd ? nodes.at(-1) : passed.at(-1);
    if (current) setActive(current.dataset.footer as VariantId);
  };

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.bar)}>
              <h1 {...stylex.props(s.title)}>Saltline footers</h1>
              {isPhone ? (
                <Selector label="Go to a footer" isLabelHidden width={148} options={VARIANTS.map(item => ({value: item.id, label: item.name}))} value={active} onChange={jump} />
              ) : (
                <SegmentedControl label="Go to a footer" value={active} onChange={jump}>
                  {VARIANTS.map(item => <SegmentedControlItem key={item.id} value={item.id} label={item.name} />)}
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} ref={scroller} onScroll={spy}>
            {VARIANTS.map((item, index) => {
              const Footer = FOOTERS[item.id];
              return (
                <section key={item.id} data-footer={item.id} aria-label={\`\${item.name} footer\`}>
                  <div {...stylex.props(s.wrap, s.caption, index === 0 && s.captionFirst)}>
                    <h2 {...stylex.props(s.captionName)}>{item.name}</h2>
                    <p {...stylex.props(s.quiet)}>{item.note}</p>
                  </div>
                  <Footer visitor={visitor} />
                </section>
              );
            })}
            <div {...stylex.props(s.end)} />
          </LayoutContent>
        }
      />
    </div>
  );
}

export default function MarketingFooterCollection() {
  return (
    <ToastViewport position="bottomStart">
      <Collection />
    </ToastViewport>
  );
}
`;export{e as default};