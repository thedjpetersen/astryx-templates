var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vesper — the evening home of a film and series service.
 *
 * Frame: nav 64 over a full-width billboard, then poster shelves. The billboard
 * cycles between four featured titles. Playing a title opens the player; when
 * you leave it, the title lands in Continue watching at the point you stopped.
 * Series, Films, My list and search swap the shelves for a filterable grid.
 *
 * Pictures: every title is one wide photograph. The 2:3 poster, the 16:9 still
 * and the billboard are three crops of it, each keeping the title’s focus.
 *
 * Responsive contract:
 *   >=768px  billboard copy sits left, the scene right; shelves have arrows
 *   <768px   billboard becomes a tall poster with copy at its foot; shelves
 *            scroll by touch; the four nav tabs move to a second row
 *
 * The billboard and player stay dark in both color schemes; the rest flips.
 * Words on a photograph always sit on a dark scrim.
 * Fixture policy: fixed titles, no clocks, local photographs only.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type TitleId =
  | 'train' | 'lantern' | 'hollow' | 'forgery' | 'deadair' | 'service' | 'tide'
  | 'steam' | 'nobody' | 'seconds' | 'coupe' | 'closing' | 'upright' | 'rain';

type Lettering = 'wide' | 'serif' | 'heavy' | 'mono' | 'light';

interface Title {
  id: TitleId;
  /** The photograph, and what to keep in view when it is cropped. */
  still: string;
  focus: string;
  name: string;
  kind: 'series' | 'film';
  year: number;
  rating: string;
  genres: string[];
  /** Minutes: the film, or one episode. */
  minutes: number;
  seasons?: number;
  match: number;
  line: string;
  about: string;
  cast: string[];
  lettering: Lettering;
  episodes?: Array<{name: string; about: string}>;
}

function catalog(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/catalog/\${name}.webp\`;
}
function smb(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/smb/\${name}.webp\`;
}

const TITLES: Title[] = [
  {id: 'train', still: catalog('life-cinema-still'), focus: '46% 42%', name: 'Last Train North', kind: 'series', year: 2026, rating: 'TV-14', genres: ['Mystery', 'Drama'], minutes: 52, seasons: 2, match: 97, lettering: 'wide', line: 'It left on time. It has not arrived. Every window is still lit.', about: 'A night train crosses the same viaduct every evening for a week and never reaches the station beyond it. The guard on board thinks it is still Tuesday.', cast: ['Amara Diallo', 'Jonas Weil', 'Rin Takeda'], episodes: [
    {name: 'The 18:40', about: 'Seven passengers board. The guard counts eight tickets.'},
    {name: 'Carriage four', about: 'Amara walks to the back of the train and arrives at the front.'},
    {name: 'Fog on the line', about: 'Someone on the hill is signalling with a lamp.'},
    {name: 'All change', about: 'Jonas steps off for a minute and comes back younger.'},
  ]},
  {id: 'lantern', still: catalog('life-kyoto-travel'), focus: '46% 50%', name: 'Lantern Street', kind: 'series', year: 2026, rating: 'TV-MA', genres: ['Drama', 'Romance'], minutes: 47, seasons: 1, match: 91, lettering: 'serif', line: 'One street, forty doors, and a family that owns none of them any more.', about: 'A daughter comes home to Kyoto to sell the last teahouse on the lane, and finds that every neighbor has a reason to stop her.', cast: ['Rin Takeda', 'Kenji Aoki', 'Mei Hayashi'], episodes: [
    {name: 'First blossom', about: 'Mei comes for one night, with one bag.'},
    {name: 'The ledger', about: 'Every house on the street owes the teahouse something.'},
    {name: 'Rain on stone', about: 'A buyer arrives, and knows her mother’s name.'},
  ]},
  {id: 'hollow', still: catalog('life-cabin-retreat'), focus: '64% 50%', name: 'Hollow Creek', kind: 'film', year: 2025, rating: 'PG-13', genres: ['Drama', 'Mystery'], minutes: 118, match: 94, lettering: 'serif', line: 'They rented it for the quiet. Somebody had already lit the fire.', about: 'Two brothers meet at a cabin to scatter their father’s ashes, and find a table set for three.', cast: ['Tobias Holm', 'Freya Lund']},
  {id: 'forgery', still: catalog('life-auction-painting'), focus: '50% 48%', name: 'The Harbour Forgery', kind: 'film', year: 2024, rating: 'PG-13', genres: ['Comedy', 'Thriller'], minutes: 96, match: 89, lettering: 'serif', line: 'The heist was easy. Working out which one is real is the hard part.', about: 'Three amateur thieves steal a famous painting, only to learn the museum had been showing a copy, and so had everyone else.', cast: ['Nadia Petrov', 'Cole Hart']},
  {id: 'deadair', still: catalog('life-podcast-studio'), focus: '26% 50%', name: 'Dead Air', kind: 'series', year: 2025, rating: 'TV-14', genres: ['Thriller', 'Drama'], minutes: 44, seasons: 3, match: 86, lettering: 'heavy', line: 'Two microphones. One host. Somebody else keeps answering.', about: 'A late-night host plays back her show and hears a guest she never had in the studio.', cast: ['Dana Okoro', 'Luis Prado'], episodes: [
    {name: 'Second mic', about: 'Dana turns off a channel. It stays on.'},
    {name: 'Caller nine', about: 'The caller describes the room she is sitting in.'},
  ]},
  {id: 'closing', still: smb('smb-bookshop-record-store'), focus: '62% 50%', name: 'Closing Down Sale', kind: 'series', year: 2023, rating: 'TV-PG', genres: ['Comedy', 'Drama'], minutes: 38, seasons: 2, match: 88, lettering: 'serif', line: 'The shop has been closing for eleven years. This time they mean it.', about: 'A secondhand bookshop tries to sell its last nine thousand books to people who only come in to talk.', cast: ['Matthias Roth', 'Klara Voss'], episodes: [
    {name: 'Everything must go', about: 'The first customer brings books in.'},
    {name: 'Poetry, half price', about: 'Klara finds a letter in a book she has sold twice.'},
  ]},
  {id: 'rain', still: catalog('ecom-backpack'), focus: '50% 50%', name: 'Seventy Miles of Rain', kind: 'film', year: 2026, rating: 'PG', genres: ['Documentary', 'Adventure'], minutes: 104, match: 84, lettering: 'heavy', line: 'Nobody walks this trail in November. There is a reason.', about: 'Two sisters, one pack and nineteen days in a forest that gets its sunshine by appointment.', cast: ['Ada and Mila Kern']},
  {id: 'steam', still: smb('smb-spa-massage-studio'), focus: '50% 60%', name: 'Slow Heat', kind: 'film', year: 2026, rating: 'PG-13', genres: ['Mystery', 'Thriller'], minutes: 99, match: 90, lettering: 'light', line: 'The water is warm. Nobody will say who lit the candles.', about: 'A retreat with no phones, no clocks and one guest who does not remember booking.', cast: ['Paul Renn', 'Suki Mori']},
  {id: 'nobody', still: smb('smb-restaurant-bistro'), focus: '40% 50%', name: 'Table for Nobody', kind: 'series', year: 2022, rating: 'TV-PG', genres: ['Comedy', 'Romance'], minutes: 29, seasons: 1, match: 82, lettering: 'light', line: 'He books for two every Friday. This week someone sits down.', about: 'A waiter, a widower and a stranger who is either very lost or exactly on time.', cast: ['Beatriz Faria', 'Tom Ash'], episodes: [
    {name: 'The usual', about: 'Two plates go out. Two come back empty.'},
    {name: 'Dessert', about: 'She orders for him. She gets it right.'},
  ]},
  {id: 'coupe', still: smb('smb-auto-repair-detailing'), focus: '48% 50%', name: 'The Blue Coupé', kind: 'film', year: 2025, rating: 'PG', genres: ['Documentary'], minutes: 71, match: 79, lettering: 'wide', line: 'Four thousand hours, one car, and a very patient family.', about: 'A retired welder rebuilds the car he sold to pay for his wedding.', cast: ['Directed by Elin Aas']},
  {id: 'tide', still: catalog('smb-portrait-couple'), focus: '50% 50%', name: 'Low Tide', kind: 'film', year: 2024, rating: 'PG', genres: ['Romance', 'Drama'], minutes: 109, match: 87, lettering: 'light', line: 'They agreed to say goodbye at the end of the beach. It is a long beach.', about: 'A couple spends one last evening walking home the slow way.', cast: ['Greta Moll', 'Sam Iwu']},
  {id: 'seconds', still: catalog('ecom-fieldwatch'), focus: '22% 50%', name: 'Four Seconds Fast', kind: 'film', year: 2026, rating: 'R', genres: ['Thriller'], minutes: 109, match: 85, lettering: 'mono', line: 'His watch is wrong. So is everyone else’s.', about: 'A watchmaker finds the same tiny error in every watch brought in by the same man.', cast: ['Viktor Sobol', 'Ieva Kalnina']},
  {id: 'upright', still: smb('smb-music-tutoring-workshops'), focus: '34% 50%', name: 'Upright', kind: 'series', year: 2023, rating: 'TV-14', genres: ['Drama'], minutes: 55, seasons: 1, match: 83, lettering: 'heavy', line: 'She taught the whole town to play. Now the town has to learn to listen.', about: 'When a piano teacher goes quiet, eleven former pupils take turns keeping her lessons going.', cast: ['Ines Mota', 'Omar Saleh'], episodes: [
    {name: 'Middle C', about: 'Omar sits down at a piano for the first time in twenty years.'},
    {name: 'Left hand only', about: 'A recital, a power cut and one wrong page.'},
  ]},
  {id: 'service', still: catalog('smb-chef-plating'), focus: '62% 50%', name: 'Second Service', kind: 'series', year: 2026, rating: 'TV-MA', genres: ['Comedy', 'Drama'], minutes: 31, seasons: 2, match: 92, lettering: 'heavy', line: 'The food is late, the critic is early, and the chef is under the table.', about: 'A restaurant tries to survive its own reopening, one bad evening at a time.', cast: ['Mo Farrell', 'Cleo Banks', 'Dev Anand'], episodes: [
    {name: 'Soft opening', about: 'Everything goes well for eleven minutes.'},
    {name: 'Table six', about: 'Table six has been here since lunch.'},
    {name: 'Family meal', about: 'The staff eat together. It is the best food of the week.'},
  ]},
];
const BY_ID = new Map(TITLES.map(t => [t.id, t]));
const pick = (ids: TitleId[]) => ids.map(id => BY_ID.get(id)).filter(t => t !== undefined);

const FEATURED: TitleId[] = ['train', 'lantern', 'hollow', 'forgery'];
const TOP_TEN: TitleId[] = ['service', 'train', 'hollow', 'lantern', 'steam', 'deadair', 'forgery', 'tide', 'rain', 'nobody'];
const NEW_THIS_MONTH: TitleId[] = ['steam', 'lantern', 'rain', 'service', 'seconds', 'coupe', 'hollow', 'train'];
const LIKE_TRAIN: TitleId[] = ['hollow', 'steam', 'closing', 'deadair', 'upright', 'seconds', 'forgery', 'tide'];

const lengthLabel = (t: Title) => {
  if (t.kind === 'series') return \`\${t.seasons} \${t.seasons === 1 ? 'season' : 'seasons'}\`;
  return \`\${Math.floor(t.minutes / 60)} h \${t.minutes % 60} min\`;
};
const leftLabel = (t: Title, share: number) => \`\${Math.max(1, Math.round(t.minutes * (1 - share)))} min left\`;
const clock = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const ss = String(total % 60).padStart(2, '0');
  return h > 0 ? \`\${h}:\${String(m).padStart(2, '0')}:\${ss}\` : \`\${m}:\${ss}\`;
};

// ============= STYLES =============

/** Marigold, the last light of the day. Inline: StyleX rewrites light-dark(). */
const BRAND_VARS = {
  '--ve-ink': 'light-dark(#8A5000, #FFC15A)',
  '--ve-fill': 'light-dark(#C77700, #FFB43D)',
  '--ve-rank': 'light-dark(#8E9AA7, #868D97)',
  '--ve-track': 'light-dark(#D5DBE1, #4B4F56)',
} as CSSProperties;

/** Over the billboard the avatar needs a solid ground, not a see-through one. */
const AVATAR_OVER = {'--color-background-muted': '#2A2C34', '--color-neutral': '#2A2C34', '--color-text-secondary': '#FFFFFF', '--color-text-primary': '#FFFFFF'} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const TOUCH = '@media (hover: none)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const STAGE_RING = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};
const GUTTER = {default: 40, [PHONE]: 16};

const drift = stylex.keyframes({from: {transform: 'scale(1.02)'}, to: {transform: 'scale(1.12) translateX(-1.5%)'}});
const arrive = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const s = stylex.create({
  root: {
    position: 'relative',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  scroll: {height: '100%', overflowY: 'auto', overflowX: 'hidden'},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  // ---- nav ----
  nav: {
    position: 'absolute',
    top: 0,
    insetInline: 0,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    flexWrap: {default: 'nowrap', [PHONE]: 'wrap'},
    columnGap: {default: 24, [PHONE]: 12},
    rowGap: 4,
    minHeight: 64,
    paddingTop: {default: 0, [PHONE]: 10},
    paddingInline: GUTTER,
    transitionProperty: 'background-color',
    transitionDuration: {default: '180ms', [CALM]: '0ms'},
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    boxShadow: '0 1px 0 var(--color-border)',
  },
  navOver: {colorScheme: 'dark', color: '#FFFFFF', backgroundColor: 'transparent', boxShadow: 'none'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em'},
  brandMark: {display: 'block', width: 30, height: 30},
  navTabs: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}, marginInline: {default: 0, [PHONE]: -8}},
  navSearch: {marginInlineStart: 'auto', width: {default: 260, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, height: {default: 'auto', [PHONE]: 'auto'}},

  // ---- billboard: dark in both schemes ----
  billboard: {
    position: 'relative',
    height: {default: 'min(600px, 68dvh)', [PHONE]: 'min(620px, 76dvh)'},
    overflow: 'hidden',
    backgroundColor: '#0B0B10',
    color: '#FFFFFF',
    colorScheme: 'dark',
  },
  billboardArt: {position: 'absolute', inset: 0, animationName: {default: arrive, [CALM]: 'none'}, animationDuration: '500ms'},
  picture: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  shadeStart: {
    position: 'absolute',
    inset: 0,
    backgroundImage: {
      default: 'linear-gradient(to right, rgba(6, 6, 12, 0.92) 0%, rgba(6, 6, 12, 0.76) 36%, rgba(6, 6, 12, 0) 68%)',
      [PHONE]: 'linear-gradient(to top, rgba(6, 6, 12, 0.96) 0%, rgba(6, 6, 12, 0.82) 42%, rgba(6, 6, 12, 0) 72%)',
    },
  },
  shadeTop: {position: 'absolute', insetInline: 0, top: 0, height: {default: 130, [PHONE]: 220}, backgroundImage: 'linear-gradient(to bottom, rgba(6, 6, 12, 0.88), rgba(6, 6, 12, 0.72) 50%, rgba(6, 6, 12, 0))'},
  billboardCopy: {position: 'absolute', insetInlineStart: GUTTER, bottom: {default: 44, [PHONE]: 24}, width: {default: 520, [PHONE]: 'calc(100% - 32px)'}},
  billboardTitle: {margin: 0, color: '#FFFFFF', fontSize: {default: '4rem', [PHONE]: '2.5rem'}, lineHeight: 1.04, textWrap: 'balance'},
  facts: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4, marginTop: {default: 16, [PHONE]: 10}, fontSize: '0.9375rem', fontWeight: 500},
  factMatch: {color: '#FFC15A', fontWeight: 700},
  factDim: {color: 'rgba(255, 255, 255, 0.82)'},
  hook: {marginTop: 10, marginBottom: 0, fontSize: {default: '1.125rem', [PHONE]: '1rem'}, lineHeight: {default: '27px', [PHONE]: '23px'}, color: 'rgba(255, 255, 255, 0.92)', textWrap: 'pretty', maxWidth: 460},
  billboardActions: {display: 'flex', alignItems: 'center', gap: 10, marginTop: {default: 22, [PHONE]: 16}},
  playButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingInline: 24,
    flexGrow: {default: 0, [PHONE]: 1},
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: '#FFFFFF', ':hover': '#E9E9EF'},
    color: '#111118',
    fontFamily: 'var(--font-family-body)',
    fontSize: '1rem',
    fontWeight: 700,
    cursor: 'pointer',
    outline: STAGE_RING,
    outlineOffset: 3,
  },
  glassButton: {
    display: 'grid',
    placeItems: 'center',
    width: 46,
    height: 46,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'rgba(60, 60, 72, 0.72)', ':hover': 'rgba(96, 96, 110, 0.85)'},
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: STAGE_RING,
    outlineOffset: 3,
  },
  picker: {position: 'absolute', insetInlineEnd: GUTTER, bottom: 44, display: {default: 'flex', [PHONE]: 'none'}, gap: 10},
  pickerItem: {
    width: 116,
    aspectRatio: '16 / 9',
    padding: 0,
    borderWidth: 0,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#1B1B24',
    opacity: {default: 0.62, ':hover': 1},
    cursor: 'pointer',
    outline: STAGE_RING,
    outlineOffset: 3,
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [CALM]: '0ms'},
  },
  pickerOn: {opacity: {default: 1, ':hover': 1}, boxShadow: '0 0 0 2px #0B0B10, 0 0 0 4px #FFC15A'},
  dots: {display: {default: 'none', [PHONE]: 'flex'}, justifyContent: 'center', marginTop: 8, marginBottom: -12},
  dotButton: {width: 32, height: 24, padding: 0, borderWidth: 0, backgroundColor: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer', outline: STAGE_RING},
  dot: {width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.42)'},
  dotOn: {width: 20, backgroundColor: '#FFC15A'},

  // ---- shelves ----
  shelves: {paddingTop: 28, paddingBottom: 56, display: 'flex', flexDirection: 'column', gap: {default: 36, [PHONE]: 28}},
  shelfHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, paddingInline: GUTTER, marginBottom: 6},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.25rem', [PHONE]: '1.125rem'}, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  arrows: {display: {default: 'flex', [PHONE]: 'none'}, gap: 4},
  shelf: {display: 'flex', gap: {default: 16, [PHONE]: 12}, overflowX: 'auto', scrollbarWidth: 'none', paddingInline: GUTTER, paddingBlock: 8, scrollSnapType: 'x mandatory', scrollPaddingInline: GUTTER},
  still: {width: {default: 288, [PHONE]: 236}, flexShrink: 0, scrollSnapAlign: 'start'},
  poster: {width: {default: 184, [PHONE]: 138}, flexShrink: 0, scrollSnapAlign: 'start'},
  ranked: {display: 'flex', alignItems: 'flex-end', flexShrink: 0, scrollSnapAlign: 'start'},
  rank: {
    flexShrink: 0,
    marginInlineEnd: {default: -4, [PHONE]: -4},
    marginBottom: {default: -20, [PHONE]: -14},
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '11.5rem', [PHONE]: '8rem'},
    lineHeight: 1,
    fontWeight: 800,
    letterSpacing: '-0.09em',
    color: 'var(--color-background-surface)',
    WebkitTextStroke: '4px var(--ve-rank)',
    paintOrder: 'stroke fill',
    fontVariantNumeric: 'lining-nums',
    userSelect: 'none',
  },

  // ---- cards ----
  card: {position: 'relative', borderRadius: 'var(--radius-element)', transitionProperty: 'transform', transitionDuration: {default: '200ms', [CALM]: '0ms'}, transform: {default: 'none', ':hover': 'scale(1.035)'}},
  art: {
    position: 'relative',
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    backgroundColor: '#15151D',
    color: '#FFFFFF',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 3,
    // A hairline keeps pale pictures from bleeding into a light page.
    boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)',
  },
  tall: {aspectRatio: '2 / 3'},
  wide: {aspectRatio: '16 / 9'},
  artShade: {position: 'absolute', insetInline: 0, bottom: 0, height: '62%', backgroundImage: 'linear-gradient(to top, rgba(6, 6, 12, 0.92), rgba(6, 6, 12, 0.7) 46%, rgba(6, 6, 12, 0))'},
  artName: {position: 'absolute', insetInline: 12, bottom: 12, fontSize: {default: '1.25rem', [PHONE]: '1rem'}, lineHeight: 1.12, textWrap: 'balance'},
  wideName: {fontSize: '1.125rem', bottom: 14},
  tag: {position: 'absolute', top: 10, insetInlineStart: 10, paddingInline: 8, borderRadius: 6, backgroundColor: '#FFC15A', color: '#2B1800', fontSize: '0.75rem', lineHeight: '20px', fontWeight: 700},
  cardTool: {
    position: 'absolute',
    top: 8,
    insetInlineEnd: 8,
    display: 'grid',
    placeItems: 'center',
    width: 34,
    height: 34,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(12, 12, 20, 0.78)',
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: STAGE_RING,
    opacity: {default: 0, [stylex.when.ancestor(':hover')]: 1, ':focus-visible': 1, [TOUCH]: 0},
    transitionProperty: 'opacity',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
  },
  cardToolOn: {opacity: {default: 1, [stylex.when.ancestor(':hover')]: 1, ':focus-visible': 1, [TOUCH]: 1}},
  playGlyph: {position: 'absolute', top: '50%', left: '50%', width: 48, height: 48, marginTop: -24, marginInlineStart: -24, display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-full)', backgroundColor: 'rgba(12, 12, 20, 0.72)', opacity: {default: 0, [stylex.when.ancestor(':hover')]: 1, [TOUCH]: 1}},
  meter: {height: 4, marginTop: 8, borderRadius: 2, overflow: 'hidden', backgroundColor: 'var(--ve-track)'},
  meterFill: {height: '100%', backgroundColor: 'var(--ve-fill)', transformOrigin: 'left center'},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),
  stillFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, minHeight: 28},
  match: {marginTop: 8, color: 'var(--ve-ink)', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- grid ----
  gridPage: {paddingTop: {default: 96, [PHONE]: 132}, paddingInline: GUTTER, paddingBottom: 56, minHeight: '100%', boxSizing: 'border-box'},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2rem', [PHONE]: '1.625rem'}, lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.02em'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16, marginBottom: 24},
  chip: {
    height: 34,
    paddingInline: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 500,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  chipOn: {backgroundColor: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}, color: 'var(--color-background-surface)', borderColor: 'transparent'},
  // Hand-rolled auto-fill grid so posters keep one width at every breakpoint.
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(auto-fill, minmax(176px, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 28, [PHONE]: 20}},

  // ---- details ----
  detailArt: {position: 'relative', aspectRatio: {default: '2.2 / 1', [PHONE]: '16 / 9'}, overflow: 'hidden', backgroundColor: '#0B0B10', color: '#FFFFFF', colorScheme: 'dark'},
  detailName: {position: 'absolute', insetInlineStart: 24, bottom: 20, insetInlineEnd: 24, margin: 0, color: '#FFFFFF', fontSize: {default: '2.5rem', [PHONE]: '1.75rem'}, lineHeight: 1.05},
  detailClose: {position: 'absolute', top: 12, insetInlineEnd: 12},
  detailBody: {padding: 24},
  detailTop: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16},
  accentButton: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 40, paddingInline: 20, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},
  detailFacts: {display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 2, fontWeight: 500},
  detailText: {marginTop: 8, marginBottom: 8, fontSize: '1rem', lineHeight: '24px', maxWidth: 620, textWrap: 'pretty'},
  episode: {
    display: 'grid',
    gridTemplateColumns: {default: '24px 128px minmax(0, 1fr) auto', [PHONE]: '20px minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 14,
    width: 'calc(100% + 24px)',
    marginInline: -12,
    padding: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
  },
  episodeArt: {display: {default: 'block', [PHONE]: 'none'}, aspectRatio: '16 / 9', borderRadius: 8, overflow: 'hidden', backgroundColor: '#15151D'},

  // ---- player ----
  player: {position: 'absolute', inset: 0, zIndex: 20, overflow: 'hidden', backgroundColor: '#050508', color: '#FFFFFF', colorScheme: 'dark'},
  playerArt: {position: 'absolute', inset: 0, animationName: {default: drift, [CALM]: 'none'}, animationDuration: '40s', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'linear'},
  playerHold: {animationPlayState: 'paused'},
  playerShade: {position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(to bottom, rgba(5, 5, 8, 0.72), rgba(5, 5, 8, 0) 26%, rgba(5, 5, 8, 0) 62%, rgba(5, 5, 8, 0.88))'},
  playerTop: {position: 'absolute', top: 16, insetInline: GUTTER, display: 'flex', alignItems: 'center', gap: 14},
  playerName: {fontSize: '1.125rem', lineHeight: '24px', fontWeight: 600},
  playerFoot: {position: 'absolute', bottom: 24, insetInline: GUTTER},
  playerRow: {display: 'flex', alignItems: 'center', gap: 12, marginTop: 10},
  range: {width: '100%', height: 24, margin: 0, accentColor: '#FFC15A', cursor: 'pointer', outline: STAGE_RING},
});

const lettering = stylex.create({
  wide: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase'},
  serif: {fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 400, fontStyle: 'italic', letterSpacing: '-0.01em'},
  heavy: {fontFamily: 'var(--font-family-heading)', fontWeight: 900, letterSpacing: '-0.045em'},
  mono: {fontFamily: 'var(--font-family-code)', fontWeight: 700, letterSpacing: '-0.05em'},
  light: {fontFamily: 'var(--font-family-heading)', fontWeight: 300, letterSpacing: '0.02em'},
});

// ============= PICTURES =============

/** Closer looks at the same photograph, so episodes do not all share one picture. */
const EPISODE_CROPS = [
  {transform: 'scale(1.25)', transformOrigin: '40% 45%'},
  {transform: 'scale(1.9)', transformOrigin: '24% 72%'},
  {transform: 'scale(2)', transformOrigin: '80% 40%'},
  {transform: 'scale(1.7)', transformOrigin: '56% 12%'},
];

/** The title’s photograph. The words beside it name it, so it stays silent. */
function Still({title, crop}: {title: Title; crop?: CSSProperties}) {
  return <img src={title.still} alt="" draggable={false} style={{objectPosition: title.focus, ...crop}} {...stylex.props(s.picture)} />;
}

function VesperMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <path d="M3 18a12 12 0 0 1 24 0z" fill="#F5A524" />
      <path d="M3 21.5h24M7 25.5h16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

// ============= CARDS =============

interface CardActions {
  list: TitleId[];
  onOpen: (id: TitleId) => void;
  onPlay: (id: TitleId) => void;
  onToggleList: (id: TitleId) => void;
}

function Poster({title, actions, tag}: {title: Title; actions: CardActions; tag?: string}) {
  const isListed = actions.list.includes(title.id);
  return (
    <div {...stylex.props(stylex.defaultMarker(), s.card)}>
      <button type="button" aria-label={\`\${title.name}, \${title.kind}, \${title.year}\`} onClick={() => actions.onOpen(title.id)} {...stylex.props(s.art, s.tall)}>
        <Still title={title} />
        <span {...stylex.props(s.artShade)} />
        {tag && <span {...stylex.props(s.tag)}>{tag}</span>}
        <span {...stylex.props(s.artName, lettering[title.lettering])}>{title.name}</span>
      </button>
      <button type="button" aria-pressed={isListed} aria-label={isListed ? \`Remove \${title.name} from my list\` : \`Add \${title.name} to my list\`} onClick={() => actions.onToggleList(title.id)} {...stylex.props(s.cardTool, isListed && s.cardToolOn)}>
        <Icon icon={isListed ? CheckIcon : PlusIcon} size="sm" color="inherit" />
      </button>
    </div>
  );
}

function Shelf({name, children}: {name: string; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({isStart: true, isEnd: false});
  const measure = () => {
    const el = ref.current;
    if (el) setEdge({isStart: el.scrollLeft < 8, isEnd: el.scrollLeft + el.clientWidth > el.scrollWidth - 8});
  };
  useEffect(measure, [children]);
  const page = (dir: number) => ref.current?.scrollBy({left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth'});
  return (
    <section aria-label={name}>
      <div {...stylex.props(s.shelfHead)}>
        <h2 {...stylex.props(s.h2)}>{name}</h2>
        {!(edge.isStart && edge.isEnd) && (
          <div {...stylex.props(s.arrows)}>
            <IconButton label={\`Back in \${name}\`} variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} isDisabled={edge.isStart} onClick={() => page(-1)} />
            <IconButton label={\`More in \${name}\`} variant="ghost" icon={<Icon icon={ChevronRightIcon} />} isDisabled={edge.isEnd} onClick={() => page(1)} />
          </div>
        )}
      </div>
      <div ref={ref} onScroll={measure} {...stylex.props(s.shelf)}>
        {children}
      </div>
    </section>
  );
}

// ============= DETAILS AND PLAYER =============

function Details({title, progress, actions, onClose}: {title: Title; progress?: number; actions: CardActions; onClose: () => void}) {
  const isListed = actions.list.includes(title.id);
  return (
    <>
      <div {...stylex.props(s.detailArt)}>
        <Still title={title} />
        <span {...stylex.props(s.artShade)} />
        <h2 {...stylex.props(s.detailName, lettering[title.lettering])}>{title.name}</h2>
        <button type="button" aria-label="Close" onClick={onClose} {...stylex.props(s.glassButton, s.detailClose)}>
          <Icon icon={XIcon} color="inherit" />
        </button>
      </div>
      <div {...stylex.props(s.detailBody)}>
        <div {...stylex.props(s.detailTop)}>
          <button type="button" onClick={() => actions.onPlay(title.id)} {...stylex.props(s.accentButton)}>
            <Icon icon={PlayIcon} size="sm" color="inherit" fill="currentColor" />
            {progress ? \`Resume, \${leftLabel(title, progress)}\` : 'Play'}
          </button>
          <Button
            label={isListed ? 'Remove from my list' : 'Add to my list'}
            variant="secondary"
            size="lg"
            icon={<Icon icon={isListed ? CheckIcon : PlusIcon} size="sm" />}
            onClick={() => actions.onToggleList(title.id)}>
            My list
          </Button>
        </div>
        <div {...stylex.props(s.detailFacts, s.tabular)}>
          <span style={{color: 'var(--ve-ink)', fontWeight: 700}}>{title.match}% match</span>
          <span>{title.year}</span>
          <span>{title.rating}</span>
          <span>{lengthLabel(title)}</span>
          <span>{title.genres.join(', ')}</span>
        </div>
        <p {...stylex.props(s.detailText)}>{title.about}</p>
        <div {...stylex.props(s.secondary)}>{title.cast.length > 1 ? \`With \${title.cast.join(', ')}\` : title.cast[0]}</div>
        {title.episodes && (
          <div style={{marginTop: 20}}>
            <h3 {...stylex.props(s.h2)}>Season 1</h3>
            {title.episodes.map((ep, i) => (
              <button key={ep.name} type="button" onClick={() => actions.onPlay(title.id)} {...stylex.props(s.episode)}>
                <span {...stylex.props(s.secondary, s.tabular)}>{i + 1}</span>
                <span {...stylex.props(s.episodeArt)}>
                  <Still title={title} crop={EPISODE_CROPS[i % EPISODE_CROPS.length]} />
                </span>
                <span>
                  <span style={{display: 'block'}} {...stylex.props(s.strong)}>
                    {ep.name}
                  </span>
                  <span {...stylex.props(s.secondary)}>{ep.about}</span>
                </span>
                <span {...stylex.props(s.secondary, s.tabular)}>{title.minutes - (i % 3)} min</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Player({title, start, onClose}: {title: Title; start: number; onClose: (share: number) => void}) {
  const total = title.minutes * 60;
  const [pos, setPos] = useState(Math.round(start * total));
  const [isPlaying, setIsPlaying] = useState(true);
  const back = useRef<HTMLButtonElement>(null);
  const close = useRef(() => {});
  close.current = () => onClose(pos / total);

  useEffect(() => back.current?.focus(), []);
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setPos(p => Math.min(total, p + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, total]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      else if (event.key === ' ' && !(event.target as HTMLElement).closest('button')) {
        event.preventDefault();
        setIsPlaying(v => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={\`Playing \${title.name}\`} {...stylex.props(s.player)}>
      <div {...stylex.props(s.playerArt, !isPlaying && s.playerHold)}>
        <Still title={title} />
      </div>
      <div {...stylex.props(s.playerShade)} />
      <div {...stylex.props(s.playerTop)}>
        <button ref={back} type="button" aria-label="Back to browse" onClick={() => close.current()} {...stylex.props(s.glassButton)}>
          <Icon icon={ArrowLeftIcon} color="inherit" />
        </button>
        <div style={{minWidth: 0}}>
          <div {...stylex.props(s.playerName, s.truncate)}>{title.name}</div>
          <div {...stylex.props(s.factDim, s.truncate)}>{title.episodes ? \`Season 1, \${title.episodes[0].name}\` : lengthLabel(title)}</div>
        </div>
      </div>
      <div {...stylex.props(s.playerFoot)}>
        <input
          type="range"
          aria-label="Seek"
          aria-valuetext={\`\${clock(pos)} of \${clock(total)}\`}
          min={0}
          max={total}
          value={pos}
          onChange={event => setPos(Number(event.target.value))}
          {...stylex.props(s.range)}
        />
        <div {...stylex.props(s.playerRow)}>
          <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={() => setIsPlaying(v => !v)} {...stylex.props(s.glassButton)}>
            <Icon icon={isPlaying ? PauseIcon : PlayIcon} color="inherit" fill="currentColor" />
          </button>
          <button type="button" aria-label="Back 10 seconds" onClick={() => setPos(p => Math.max(0, p - 10))} {...stylex.props(s.glassButton)}>
            <Icon icon={RotateCcwIcon} color="inherit" />
          </button>
          <span {...stylex.props(s.tabular, s.strong)}>
            {clock(pos)} <span {...stylex.props(s.factDim)}>/ {clock(total)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

type View = 'home' | 'series' | 'films' | 'list';
const VIEW_NAMES: Record<View, string> = {home: 'Home', series: 'Series', films: 'Films', list: 'My list'};
const GENRES = [...new Set(TITLES.flatMap(t => t.genres))].sort();

function BrowseHome() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>('home');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [featured, setFeatured] = useState<TitleId>('train');
  const [list, setList] = useState<TitleId[]>(['forgery', 'upright']);
  const [progress, setProgress] = useState<Array<{id: TitleId; share: number}>>([
    {id: 'deadair', share: 0.68},
    {id: 'nobody', share: 0.31},
    {id: 'closing', share: 0.84},
    {id: 'tide', share: 0.12},
    {id: 'coupe', share: 0.47},
  ]);
  const [detail, setDetail] = useState<TitleId | null>(null);
  const [playing, setPlaying] = useState<TitleId | null>(null);
  const [isAtTop, setIsAtTop] = useState(true);

  const hero = BY_ID.get(featured) ?? TITLES[0];
  const shareOf = (id: TitleId) => progress.find(p => p.id === id)?.share;
  const q = query.trim().toLowerCase();
  const isHome = view === 'home' && !q;

  const toggleList = (id: TitleId) => {
    const isListed = list.includes(id);
    setList(ids => (isListed ? ids.filter(x => x !== id) : [id, ...ids]));
    toast({body: \`\${BY_ID.get(id)?.name} \${isListed ? 'removed from' : 'added to'} your list\`});
  };
  const actions: CardActions = {
    list,
    onOpen: setDetail,
    onPlay: id => {
      setDetail(null);
      setPlaying(id);
    },
    onToggleList: toggleList,
  };
  const goTo = (next: string) => {
    setView(next as View);
    setQuery('');
    setGenre(null);
    scroller.current?.scrollTo({top: 0});
  };
  const removeProgress = (id: TitleId) => {
    const before = progress;
    setProgress(items => items.filter(p => p.id !== id));
    toast({
      body: \`\${BY_ID.get(id)?.name} removed\`,
      endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setProgress(before)} />,
    });
  };

  const pool = TITLES.filter(t => {
    if (q) return \`\${t.name} \${t.genres.join(' ')} \${t.cast.join(' ')}\`.toLowerCase().includes(q);
    if (view === 'series') return t.kind === 'series';
    if (view === 'films') return t.kind === 'film';
    return list.includes(t.id);
  });
  const results = pool.filter(t => !genre || t.genres.includes(genre));
  const genres = GENRES.filter(g => pool.some(t => t.genres.includes(g)));
  const isOver = isHome && isAtTop;
  const detailTitle = detail ? BY_ID.get(detail) : undefined;
  const playingTitle = playing ? BY_ID.get(playing) : undefined;

  return (
    <div style={BRAND_VARS} {...stylex.props(s.root)}>
      <header {...stylex.props(s.nav, isOver && s.navOver)}>
        <div {...stylex.props(s.brand)}>
          <VesperMark />
          Vesper
        </div>
        <div {...stylex.props(s.navTabs)}>
          <TabList value={q ? '' : view} onChange={goTo} aria-label="Sections">
            {(Object.keys(VIEW_NAMES) as View[]).map(id => (
              <Tab key={id} value={id} label={id === 'list' && list.length > 0 ? \`My list \${list.length}\` : VIEW_NAMES[id]} />
            ))}
          </TabList>
        </div>
        <div {...stylex.props(s.navSearch)}>
          <TextInput
            label="Search titles, people, genres"
            isLabelHidden
            placeholder={isPhone ? 'Search' : 'Titles, people, genres'}
            startIcon={SearchIcon}
            hasClear
            value={query}
            onChange={value => {
              setQuery(value);
              setGenre(null);
              scroller.current?.scrollTo({top: 0});
            }}
          />
        </div>
        <span style={isOver ? AVATAR_OVER : undefined}>
          <Avatar name="Riley Quinn" size={32} />
        </span>
      </header>

      <div ref={scroller} onScroll={event => setIsAtTop(event.currentTarget.scrollTop < 40)} {...stylex.props(s.scroll)}>
        {isHome ? (
          <main>
            <section aria-label="Featured" {...stylex.props(s.billboard)}>
              <div key={hero.id} {...stylex.props(s.billboardArt)}>
                <Still title={hero} />
              </div>
              <div {...stylex.props(s.shadeStart)} />
              <div {...stylex.props(s.shadeTop)} />
              <div {...stylex.props(s.billboardCopy)}>
                <h1 {...stylex.props(s.billboardTitle, lettering[hero.lettering])}>{hero.name}</h1>
                <div {...stylex.props(s.facts, s.tabular)}>
                  <span {...stylex.props(s.factMatch)}>{hero.match}% match</span>
                  <span {...stylex.props(s.factDim)}>{hero.year}</span>
                  <span {...stylex.props(s.factDim)}>{hero.rating}</span>
                  <span {...stylex.props(s.factDim)}>{lengthLabel(hero)}</span>
                </div>
                <p {...stylex.props(s.hook)}>{hero.line}</p>
                <div {...stylex.props(s.billboardActions)}>
                  <button type="button" onClick={() => actions.onPlay(hero.id)} {...stylex.props(s.playButton)}>
                    <Icon icon={PlayIcon} size="sm" color="inherit" fill="currentColor" />
                    {shareOf(hero.id) ? 'Resume' : 'Play'}
                  </button>
                  <button type="button" aria-label={list.includes(hero.id) ? 'Remove from my list' : 'Add to my list'} aria-pressed={list.includes(hero.id)} onClick={() => toggleList(hero.id)} {...stylex.props(s.glassButton)}>
                    <Icon icon={list.includes(hero.id) ? CheckIcon : PlusIcon} color="inherit" />
                  </button>
                  <button type="button" aria-label={\`About \${hero.name}\`} onClick={() => setDetail(hero.id)} {...stylex.props(s.glassButton)}>
                    <Icon icon={InfoIcon} color="inherit" />
                  </button>
                </div>
                <div {...stylex.props(s.dots)}>
                  {FEATURED.map(id => (
                    <button key={id} type="button" aria-label={\`Show \${BY_ID.get(id)?.name}\`} aria-current={id === featured ? 'true' : undefined} onClick={() => setFeatured(id)} {...stylex.props(s.dotButton)}>
                      <span {...stylex.props(s.dot, id === featured && s.dotOn)} />
                    </button>
                  ))}
                </div>
              </div>
              <div {...stylex.props(s.picker)}>
                {pick(FEATURED).map(t => (
                  <button key={t.id} type="button" aria-label={\`Show \${t.name}\`} aria-current={t.id === featured ? 'true' : undefined} onClick={() => setFeatured(t.id)} {...stylex.props(s.pickerItem, t.id === featured && s.pickerOn)}>
                    <Still title={t} />
                  </button>
                ))}
              </div>
            </section>

            <div {...stylex.props(s.shelves)}>
              {progress.length > 0 && (
                <Shelf name="Continue watching">
                  {progress.map(({id, share}) => {
                    const t = BY_ID.get(id);
                    if (!t) return null;
                    return (
                      <div key={id} {...stylex.props(s.still)}>
                        <div {...stylex.props(stylex.defaultMarker(), s.card)}>
                          <button type="button" aria-label={\`Resume \${t.name}, \${leftLabel(t, share)}\`} onClick={() => setPlaying(id)} {...stylex.props(s.art, s.wide)}>
                            <Still title={t} />
                            <span {...stylex.props(s.artShade)} />
                            <span {...stylex.props(s.artName, s.wideName, lettering[t.lettering])}>{t.name}</span>
                            <span {...stylex.props(s.playGlyph)}>
                              <Icon icon={PlayIcon} color="inherit" fill="currentColor" />
                            </span>
                          </button>
                        </div>
                        <div {...stylex.props(s.meter)}>
                          <div {...stylex.props(s.meterFill, s.scaled(share))} />
                        </div>
                        <div {...stylex.props(s.stillFoot)}>
                          <span {...stylex.props(s.secondary, s.tabular)}>{leftLabel(t, share)}</span>
                          <MoreMenu
                            label={\`More for \${t.name}\`}
                            size="sm"
                            alignment="end"
                            items={[
                              {label: 'About this title', onClick: () => setDetail(id)},
                              {label: 'Start again', onClick: () => setProgress(items => items.map(p => (p.id === id ? {...p, share: 0.001} : p)))},
                              {label: 'Remove from row', onClick: () => removeProgress(id)},
                            ]}
                          />
                        </div>
                      </div>
                    );
                  })}
                </Shelf>
              )}
              <Shelf name="Top 10 this week">
                {pick(TOP_TEN).map((t, i) => (
                  <div key={t.id} {...stylex.props(s.ranked)}>
                    <span aria-hidden="true" {...stylex.props(s.rank)}>
                      {i + 1}
                    </span>
                    <div {...stylex.props(s.poster)}>
                      <Poster title={t} actions={actions} />
                    </div>
                  </div>
                ))}
              </Shelf>
              <Shelf name="New this month">
                {pick(NEW_THIS_MONTH).map((t, i) => (
                  <div key={t.id} {...stylex.props(s.poster)}>
                    <Poster title={t} actions={actions} tag={i < 3 ? 'New' : undefined} />
                  </div>
                ))}
              </Shelf>
              <Shelf name="Because you watched Last Train North">
                {pick(LIKE_TRAIN).map(t => (
                  <div key={t.id} {...stylex.props(s.poster)}>
                    <Poster title={t} actions={actions} />
                    <div {...stylex.props(s.match)}>{t.match}% match</div>
                  </div>
                ))}
              </Shelf>
            </div>
          </main>
        ) : (
          <main {...stylex.props(s.gridPage)}>
            <h1 {...stylex.props(s.h1)}>{q ? \`Results for “\${query.trim()}”\` : VIEW_NAMES[view]}</h1>
            <div {...stylex.props(s.chips)}>
              {genres.length > 1 &&
                [null, ...genres].map(g => (
                  <button key={g ?? 'all'} type="button" aria-pressed={genre === g} onClick={() => setGenre(g)} {...stylex.props(s.chip, genre === g && s.chipOn)}>
                    {g ?? 'All'}
                  </button>
                ))}
            </div>
            {results.length > 0 ? (
              <div {...stylex.props(s.grid)}>
                {results.map(t => (
                  <div key={t.id}>
                    <Poster title={t} actions={actions} />
                    <div {...stylex.props(s.secondary, s.tabular)} style={{marginTop: 8}}>
                      {t.year}, {lengthLabel(t)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Icon icon={q ? SearchIcon : PlusIcon} />}
                title={q ? 'Nothing found' : 'Your list is empty'}
                description={q ? 'Try a shorter word, a genre such as Mystery, or an actor.' : 'Press the plus on any poster to keep it here.'}
                actions={<Button label="Back to home" onClick={() => goTo('home')} />}
              />
            )}
          </main>
        )}
      </div>

      <Dialog isOpen={detailTitle !== undefined} onOpenChange={isOpen => !isOpen && setDetail(null)} width={760} maxHeight="88dvh" padding={0} purpose="info" aria-label={detailTitle?.name ?? 'Details'}>
        {/* The dialog renders in the top layer, so it needs the brand colors again. */}
        <div style={BRAND_VARS}>{detailTitle && <Details title={detailTitle} progress={shareOf(detailTitle.id)} actions={actions} onClose={() => setDetail(null)} />}</div>
      </Dialog>

      {playingTitle && (
        <Player
          title={playingTitle}
          start={shareOf(playingTitle.id) ?? 0}
          onClose={share => {
            setPlaying(null);
            setProgress(items => {
              const rest = items.filter(p => p.id !== playingTitle.id);
              return share > 0.97 ? rest : [{id: playingTitle.id, share: Math.max(share, 0.004)}, ...rest];
            });
          }}
        />
      )}
    </div>
  );
}

export default function StreamingBrowseHome() {
  return (
    <ToastViewport position="bottomStart">
      <BrowseHome />
    </ToastViewport>
  );
}
`;export{e as default};