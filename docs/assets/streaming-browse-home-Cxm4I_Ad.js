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
 * Pictures: every title is one wide SVG scene. The 2:3 poster, the 16:9 still
 * and the billboard are three crops of the same drawing.
 *
 * Responsive contract:
 *   >=768px  billboard copy sits left, the scene right; shelves have arrows
 *   <768px   billboard becomes a tall poster with copy at its foot; shelves
 *            scroll by touch; the four nav tabs move to a second row
 *
 * The billboard and player stay dark in both color schemes; the rest flips.
 * Fixture policy: fixed titles, no clocks, no network images.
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

type SceneId =
  | 'station' | 'lighthouse' | 'dunes' | 'city' | 'larches' | 'whale' | 'peaks'
  | 'corridor' | 'tram' | 'heron' | 'orchid' | 'storm' | 'chess' | 'kitchen';

type Lettering = 'wide' | 'serif' | 'heavy' | 'mono' | 'light';

interface Title {
  id: SceneId;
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

const TITLES: Title[] = [
  {id: 'station', name: 'Station Zero', kind: 'series', year: 2026, rating: 'TV-14', genres: ['Sci-fi', 'Drama'], minutes: 52, seasons: 2, match: 97, lettering: 'wide', line: 'The last crew was told to switch off the lights. Something asked them to wait.', about: 'Seven people are sent to close an orbital station that has been empty for a decade. The air is fresh, the beds are made, and the log has an entry from this morning.', cast: ['Amara Diallo', 'Jonas Weil', 'Rin Takeda'], episodes: [
    {name: 'Lights off', about: 'The crew docks and finds breakfast on the table.'},
    {name: 'The eighth chair', about: 'Amara counts the crew twice and gets two answers.'},
    {name: 'Ring three', about: 'One part of the station is turning the wrong way.'},
    {name: 'A long hallway', about: 'Jonas goes for a walk and comes back younger.'},
  ]},
  {id: 'lighthouse', name: 'The Last Keeper', kind: 'film', year: 2025, rating: 'PG-13', genres: ['Drama', 'Mystery'], minutes: 118, match: 94, lettering: 'serif', line: 'He has kept the light for forty years. Tonight, no ships are coming.', about: 'On the night his lighthouse is automated, a keeper refuses to leave, and the sea gives back someone he once failed to save.', cast: ['Tobias Holm', 'Freya Lund']},
  {id: 'dunes', name: 'Caravan of Glass', kind: 'series', year: 2026, rating: 'TV-MA', genres: ['Adventure', 'Drama'], minutes: 47, seasons: 1, match: 91, lettering: 'serif', line: 'Forty camels, six windows for a cathedral, and one map that lies.', about: 'A glassmaker’s daughter takes her father’s last work across a desert that has swallowed three caravans before hers.', cast: ['Leila Nasser', 'Idris Bey', 'Omar Saleh'], episodes: [
    {name: 'Sand and fire', about: 'Leila makes the seventh window, and keeps it secret.'},
    {name: 'The well at Tamra', about: 'There is water. There is also a price.'},
    {name: 'Noon', about: 'The light through the glass sets something burning.'},
  ]},
  {id: 'whale', name: 'Fathom', kind: 'film', year: 2024, rating: 'PG', genres: ['Documentary'], minutes: 96, match: 89, lettering: 'light', line: 'One whale. One microphone. Eleven years of listening.', about: 'A sound engineer follows the only whale known to sing in a key that no other whale answers.', cast: ['Narrated by Ines Mota']},
  {id: 'city', name: 'Night Dispatch', kind: 'series', year: 2025, rating: 'TV-14', genres: ['Thriller', 'Drama'], minutes: 44, seasons: 3, match: 86, lettering: 'heavy', line: 'Every call is an emergency. One of them is a rehearsal.', about: 'An emergency operator starts to get calls about things that have not happened yet.', cast: ['Dana Okoro', 'Luis Prado'], episodes: [
    {name: 'Unit nine', about: 'A caller gives an address that does not exist.'},
    {name: 'Hold music', about: 'Dana plays back a call and hears her own voice.'},
  ]},
  {id: 'larches', name: 'Under the Larches', kind: 'series', year: 2023, rating: 'TV-PG', genres: ['Mystery'], minutes: 58, seasons: 2, match: 88, lettering: 'serif', line: 'A village with one road in, and nobody who remembers building it.', about: 'A road surveyor arrives in a valley that is on none of his maps.', cast: ['Matthias Roth', 'Klara Voss'], episodes: [
    {name: 'The surveyor', about: 'He measures the road. It is longer going back.'},
    {name: 'First snow', about: 'The village starts to lock its doors at three.'},
  ]},
  {id: 'peaks', name: 'North Face, Winter', kind: 'film', year: 2026, rating: 'PG-13', genres: ['Documentary', 'Adventure'], minutes: 104, match: 84, lettering: 'wide', line: 'Nobody had climbed it in January. There is a reason.', about: 'Two sisters, one rope and nineteen days on a wall that sees the sun for forty minutes.', cast: ['Ada and Mila Kern']},
  {id: 'corridor', name: 'Room 412', kind: 'series', year: 2026, rating: 'TV-MA', genres: ['Mystery', 'Thriller'], minutes: 39, seasons: 1, match: 90, lettering: 'mono', line: 'The hotel has four floors. The guest checked into the fifth.', about: 'A night porter keeps finding the same guest in a room he has already locked.', cast: ['Paul Renn', 'Suki Mori'], episodes: [
    {name: 'Check-in', about: 'The register has a name in it, in tomorrow’s ink.'},
    {name: 'Do not disturb', about: 'Paul knocks. The knock is answered from behind him.'},
  ]},
  {id: 'tram', name: 'Line 28', kind: 'film', year: 2022, rating: 'PG', genres: ['Comedy', 'Romance'], minutes: 92, match: 82, lettering: 'heavy', line: 'Two strangers, one broken tram and the steepest hill in Lisbon.', about: 'When the brakes fail on the last tram of the night, the only two passengers have to push.', cast: ['Beatriz Faria', 'Tom Ash']},
  {id: 'heron', name: 'Marsh', kind: 'film', year: 2025, rating: 'PG', genres: ['Documentary'], minutes: 71, match: 79, lettering: 'light', line: 'A year in a place where almost nothing happens, slowly.', about: 'One camera, one heron and four seasons of patience.', cast: ['Directed by Elin Aas']},
  {id: 'orchid', name: 'The Orchid Thieves', kind: 'series', year: 2024, rating: 'TV-14', genres: ['Comedy', 'Thriller'], minutes: 49, seasons: 1, match: 87, lettering: 'serif', line: 'The heist was easy. Keeping the flower alive is the hard part.', about: 'Three amateur thieves steal the rarest plant in Europe and have to learn gardening by Friday.', cast: ['Nadia Petrov', 'Cole Hart'], episodes: [
    {name: 'Handle with care', about: 'The alarm was easy. The watering schedule is not.'},
    {name: 'Partial shade', about: 'A botanist asks too many good questions.'},
  ]},
  {id: 'storm', name: 'Barometer', kind: 'film', year: 2026, rating: 'R', genres: ['Thriller'], minutes: 109, match: 85, lettering: 'heavy', line: 'The pressure is falling. So is the price of the island.', about: 'A weather forecaster learns that someone has been paying for his mistakes.', cast: ['Greta Moll', 'Sam Iwu']},
  {id: 'chess', name: 'Endgame in Riga', kind: 'series', year: 2023, rating: 'TV-14', genres: ['Drama'], minutes: 55, seasons: 1, match: 83, lettering: 'mono', line: 'In 1961 a draw could cost you your passport.', about: 'A young chess player is told to lose one game, and cannot make herself do it.', cast: ['Ieva Kalnina', 'Viktor Sobol'], episodes: [
    {name: 'White to move', about: 'Ieva meets the man who decides who travels.'},
    {name: 'The quiet move', about: 'An envelope, a train ticket and a wrong square.'},
  ]},
  {id: 'kitchen', name: 'Second Service', kind: 'series', year: 2026, rating: 'TV-MA', genres: ['Comedy', 'Drama'], minutes: 31, seasons: 2, match: 92, lettering: 'heavy', line: 'The food is late, the critic is early, and the chef is under the table.', about: 'A restaurant tries to survive its own reopening, one bad evening at a time.', cast: ['Mo Farrell', 'Cleo Banks', 'Dev Anand'], episodes: [
    {name: 'Soft opening', about: 'Everything goes well for eleven minutes.'},
    {name: 'Table six', about: 'Table six has been here since lunch.'},
    {name: 'Family meal', about: 'The staff eat together. It is the best food of the week.'},
  ]},
];
const BY_ID = new Map(TITLES.map(t => [t.id, t]));
const pick = (ids: SceneId[]) => ids.map(id => BY_ID.get(id)).filter(t => t !== undefined);

const FEATURED: SceneId[] = ['station', 'lighthouse', 'dunes', 'whale'];
const TOP_TEN: SceneId[] = ['kitchen', 'station', 'corridor', 'dunes', 'storm', 'city', 'lighthouse', 'orchid', 'peaks', 'tram'];
const NEW_THIS_MONTH: SceneId[] = ['storm', 'corridor', 'peaks', 'kitchen', 'dunes', 'heron', 'lighthouse', 'station'];
const LIKE_STATION: SceneId[] = ['corridor', 'larches', 'whale', 'city', 'chess', 'storm', 'heron', 'orchid'];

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
  svg: {display: 'block', width: '100%', height: '100%'},
  shadeStart: {
    position: 'absolute',
    inset: 0,
    backgroundImage: {
      default: 'linear-gradient(to right, rgba(6, 6, 12, 0.88) 0%, rgba(6, 6, 12, 0.62) 34%, rgba(6, 6, 12, 0) 64%)',
      [PHONE]: 'linear-gradient(to top, rgba(6, 6, 12, 0.96) 0%, rgba(6, 6, 12, 0.8) 38%, rgba(6, 6, 12, 0) 66%)',
    },
  },
  shadeTop: {position: 'absolute', insetInline: 0, top: 0, height: {default: 110, [PHONE]: 150}, backgroundImage: 'linear-gradient(to bottom, rgba(6, 6, 12, 0.72), rgba(6, 6, 12, 0))'},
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
  artShade: {position: 'absolute', insetInline: 0, bottom: 0, height: '58%', backgroundImage: 'linear-gradient(to top, rgba(6, 6, 12, 0.86), rgba(6, 6, 12, 0.46) 48%, rgba(6, 6, 12, 0))'},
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

// ============= SCENES =============

/**
 * World coordinates: x -600 to 2200, y 0 to 800, the subject around x 800.
 * Each scene fills the whole world so any crop of it works.
 */
const VIEWS = {
  poster: '533 0 534 800',
  still: '89 0 1422 800',
  billboard: '-352 60 1646 640',
} as const;

const STARS: Array<[number, number, number]> = Array.from({length: 110}, (_, i) => [
  -600 + ((i * 733) % 2800),
  (i * 211) % 560,
  1 + (i % 4) * 0.7,
]);
const Stars = ({color = '#FFFFFF'}: {color?: string}) => (
  <g fill={color}>
    {STARS.map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + (i % 5) * 0.13} />
    ))}
  </g>
);
const Fill = ({color}: {color: string}) => <rect x="-600" width="2800" height="800" fill={color} />;
const across = (n: number, step: number, from = -600) => Array.from({length: n}, (_, i) => from + i * step);

const SCENES: Record<SceneId, ReactNode> = {
  station: (
    <>
      <Fill color="#0B1026" />
      <Stars />
      <circle cx="960" cy="980" r="520" fill="#1D3E7A" />
      <circle cx="960" cy="980" r="520" fill="none" stroke="#6FA8FF" strokeWidth="6" opacity="0.8" />
      <path d="M470 810C640 700 760 760 900 720S1240 690 1400 760V980H470Z" fill="#2C5FA8" opacity="0.6" />
      <g transform="rotate(-16 800 330)">
        <ellipse cx="800" cy="330" rx="236" ry="84" fill="none" stroke="#C9D6EE" strokeWidth="30" />
        <ellipse cx="800" cy="338" rx="236" ry="84" fill="none" stroke="#5C6B8E" strokeWidth="12" />
        <path d="M564 330H1036M800 246V414" stroke="#8D9BBC" strokeWidth="12" />
        <rect x="764" y="180" width="72" height="300" rx="34" fill="#E8EEFB" />
        <rect x="806" y="180" width="30" height="300" rx="15" fill="#A9B6D2" />
        <circle cx="794" cy="300" r="13" fill="#FF8A3C" />
        <circle cx="794" cy="350" r="13" fill="#FFC15A" />
        {/* The near half of the ring passes in front of the core. */}
        <path d="M564 330A236 84 0 0 0 1036 330" fill="none" stroke="#DCE6F8" strokeWidth="30" />
        <path d="M564 340A236 84 0 0 0 1036 340" fill="none" stroke="#7484A8" strokeWidth="11" />
        {[[640, 386], [716, 404], [884, 404], [960, 386]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="7" fill="#FFC15A" />
        ))}
      </g>
    </>
  ),
  lighthouse: (
    <>
      <Fill color="#18304A" />
      <rect x="-600" y="300" width="2800" height="260" fill="#2C5570" />
      <path d="M826 212L-600 20V300L826 236Z" fill="#FFE3A1" opacity="0.5" />
      <path d="M826 212L2200 60V420L826 236Z" fill="#FFE3A1" opacity="0.28" />
      <rect x="-600" y="540" width="2800" height="260" fill="#0E2234" />
      <path d="M600 800C620 640 700 560 800 548S1010 610 1060 800Z" fill="#0A1623" />
      <path d="M770 250H882L906 580H746Z" fill="#F3EEE3" />
      <path d="M764 336H888L893 404H759ZM755 470H897L902 536H750Z" fill="#C8442F" />
      <rect x="752" y="236" width="148" height="18" fill="#0A1623" />
      <rect x="784" y="184" width="84" height="54" fill="#FFD36B" />
      <path d="M776 184H876L826 138Z" fill="#C8442F" />
      {across(24, 118).map((x, i) => (
        <path key={x} d={\`M\${x} \${620 + (i % 4) * 38}q30 -14 60 0\`} stroke="#5E8CA8" strokeWidth="5" fill="none" opacity="0.6" />
      ))}
    </>
  ),
  dunes: (
    <>
      <Fill color="#F6B25C" />
      <circle cx="860" cy="250" r="118" fill="#FFF0C9" />
      <path d="M-600 470C-200 330 300 520 760 420S1500 330 2200 470V800H-600Z" fill="#E07B3C" />
      <path d="M-600 600C0 440 420 660 900 540S1700 480 2200 600V800H-600Z" fill="#A9432F" />
      <path d="M900 540C1050 510 1200 520 1300 560C1180 580 1000 640 860 800H560C640 660 760 580 900 540Z" fill="#7C2B2C" />
      {[640, 742, 844, 946].map((x, i) => (
        <g key={x} transform={\`translate(\${x} \${476 - i * 7})\`} fill="#3B1220">
          <path d="M0 40C6 12 20 10 28 22C36 6 52 8 58 26L70 8L80 6L82 14L72 20L64 44L62 82H56L54 50H16L12 82H6Z" />
          {i % 2 === 0 && <rect x="18" y="-16" width="26" height="30" fill="#8DE0D6" stroke="#3B1220" strokeWidth="4" />}
        </g>
      ))}
    </>
  ),
  whale: (
    <>
      <Fill color="#04304A" />
      <path d="M700 0H980L1240 800H420Z" fill="#2F87A6" opacity="0.38" />
      <path d="M780 0H900L1010 800H640Z" fill="#8AD4E0" opacity="0.26" />
      <path d="M560 380C640 270 860 250 990 340C1040 372 1080 372 1130 330C1128 380 1150 400 1190 414C1140 434 1090 430 1050 440C960 520 760 540 640 486C590 464 560 430 560 380Z" fill="#0B1E33" />
      <path d="M572 404C640 470 780 500 930 470C830 540 700 530 620 476Z" fill="#7FA9BC" />
      <path d="M780 480C770 540 800 580 850 600C840 550 850 510 870 478Z" fill="#0B1E33" />
      <circle cx="636" cy="394" r="8" fill="#DDF5F8" />
      {[[700, 640, 9], [724, 600, 6], [690, 570, 5], [1020, 210, 8], [1044, 180, 5], [500, 250, 7]].map(([x, y, r]) => (
        <circle key={\`\${x}\`} cx={x} cy={y} r={r} fill="none" stroke="#B9EAF0" strokeWidth="3" />
      ))}
      <path d="M-600 740C0 690 600 780 1100 720S1900 700 2200 750V800H-600Z" fill="#021A2A" />
    </>
  ),
  city: (
    <>
      <Fill color="#1A1030" />
      <rect x="-600" y="380" width="2800" height="420" fill="#3A1748" />
      {across(24, 118).map((x, i) => {
        const h = 230 + ((i * 97) % 260);
        return (
          <g key={x}>
            <rect x={x} y={800 - h} width="104" height={h} fill={i % 2 ? '#0F0A1F' : '#170F2C'} />
            {Array.from({length: 12}, (_, k) => ((i * 7 + k * 5) % 3 === 0 ? <rect key={k} x={x + 16 + (k % 3) * 28} y={830 - h + Math.floor(k / 3) * 46} width="14" height="20" fill={k % 2 ? '#FFC15A' : '#FF6A8A'} /> : null))}
          </g>
        );
      })}
      <circle cx="800" cy="330" r="150" fill="none" stroke="#FF4D6D" strokeWidth="16" />
      <circle cx="800" cy="330" r="96" fill="none" stroke="#FF4D6D" strokeWidth="11" opacity="0.7" />
      <path d="M724 250C700 300 726 372 790 410C840 438 890 420 894 398L858 366L828 384C798 370 776 336 776 306L804 292L792 246C776 232 740 232 724 250Z" fill="#FFF3E0" />
    </>
  ),
  larches: (
    <>
      <Fill color="#C7D6CF" />
      <circle cx="800" cy="260" r="120" fill="#F4F1E1" />
      {across(30, 96).map((x, i) => (
        <path key={x} d={\`M\${x} \${270 + ((i * 53) % 120)}L\${x + 62} 800H\${x - 62}Z\`} fill="#7FA093" />
      ))}
      {across(20, 148, -560).filter(x => Math.abs(x - 800) > 120).map((x, i) => (
        <path key={x} d={\`M\${x} \${170 + ((i * 71) % 150)}L\${x + 92} 800H\${x - 92}Z\`} fill="#234A40" />
      ))}
      <path d="M776 800C740 700 880 660 812 560C780 516 800 492 806 470C820 500 856 520 872 570C900 660 860 700 1010 800Z" fill="#F4F1E1" />
      <path d="M800 392h16v26h10l-6 52h-24l-6-52h10z" fill="#B23A2B" />
    </>
  ),
  peaks: (
    <>
      <Fill color="#8FB3D9" />
      <path d="M-600 620L-240 330L40 560L360 260L620 520L800 120L1060 480L1300 280L1620 600L1900 380L2200 640V800H-600Z" fill="#5478A6" />
      <path d="M430 800L800 120L1200 800Z" fill="#23395C" />
      <path d="M800 120L1200 800H920L846 520L880 400L812 300Z" fill="#16263F" />
      <path d="M800 120L700 304L752 280L784 336L812 300L858 372L894 280Z" fill="#FFFFFF" />
      <path d="M690 610L716 520L742 470" stroke="#FF6B35" strokeWidth="5" fill="none" />
      <circle cx="690" cy="616" r="10" fill="#FF6B35" />
      <circle cx="742" cy="466" r="10" fill="#FFD23F" />
      <path d="M-600 720C0 660 700 760 1200 700S1900 690 2200 730V800H-600Z" fill="#EFF5FC" />
    </>
  ),
  corridor: (
    <>
      <Fill color="#3C0F1D" />
      <path d="M-600 0H2200L980 260V540L2200 800H-600L620 540V260Z" fill="#6B1E2E" />
      <path d="M-600 800L620 540H980L2200 800Z" fill="#B3402F" />
      <path d="M180 800L716 540H884L1420 800Z" fill="#E8B04A" />
      <path d="M420 800L752 540H848L1180 800Z" fill="#7B1D2B" />
      <rect x="620" y="260" width="360" height="280" fill="#240810" />
      <rect x="728" y="300" width="144" height="240" fill="#FFDC8A" />
      <path d="M782 540V424a18 18 0 0 1 36 0V540Z" fill="#240810" />
      <circle cx="800" cy="386" r="17" fill="#240810" />
      {[[380, 190, 420], [1130, 190, 420]].map(([x, y, h]) => (
        <rect key={x} x={x} y={y} width="96" height={h} fill="#4A1422" stroke="#E8B04A" strokeWidth="5" />
      ))}
    </>
  ),
  tram: (
    <>
      <Fill color="#7CC6D6" />
      <path d="M-600 800V420L-200 360V260H60V380H300V210H520V470L1090 330V190H1300V320H1600V240H1860V360H2200V800Z" fill="#F0E0C2" />
      <path d="M-600 800L2200 380V800Z" fill="#8C6F5B" />
      <path d="M-600 770L2200 350M-600 820L2200 400" stroke="#4B382E" strokeWidth="8" />
      <g transform="rotate(-8.5 800 470)">
        <rect x="640" y="300" width="330" height="240" rx="26" fill="#F2B91F" />
        <rect x="640" y="440" width="330" height="50" fill="#FFF6DE" />
        {[664, 738, 812, 886].map(x => (
          <rect key={x} x={x} y="330" width="60" height="86" rx="8" fill="#22454F" />
        ))}
        <rect x="620" y="282" width="370" height="26" rx="13" fill="#B8451F" />
        <circle cx="712" cy="548" r="30" fill="#2A211C" />
        <circle cx="898" cy="548" r="30" fill="#2A211C" />
        <path d="M790 282L850 170H930" stroke="#2A211C" strokeWidth="7" fill="none" />
      </g>
    </>
  ),
  heron: (
    <>
      <Fill color="#E9C9B1" />
      <circle cx="930" cy="280" r="96" fill="#FBEFE2" />
      <rect x="-600" y="520" width="2800" height="280" fill="#9DB2A8" />
      <path d="M-600 520C0 480 500 540 900 510S1800 490 2200 520V548H-600Z" fill="#5F7F73" />
      <path d="M700 356C740 300 850 310 910 400C930 436 960 452 996 460C930 482 830 486 770 452C730 430 700 400 700 356Z" fill="#33506B" />
      <path d="M716 380C690 330 746 290 724 236C716 214 690 212 684 232L590 246L682 256C700 300 660 330 690 392Z" fill="#48698A" />
      <path d="M820 470V690M860 468V690" stroke="#33506B" strokeWidth="7" />
      {across(40, 70).map((x, i) => (
        <path key={x} d={\`M\${x} 800Q\${x + 10} \${640 + ((i * 37) % 60)} \${x + 26} \${560 + ((i * 53) % 90)}\`} stroke="#3C5A4E" strokeWidth="7" fill="none" />
      ))}
    </>
  ),
  orchid: (
    <>
      <Fill color="#123B32" />
      {across(16, 180).map(x => (
        <path key={x} d={\`M\${x} 0V800M\${x - 90} 260H\${x + 90}M\${x - 90} 540H\${x + 90}\`} stroke="#1F5A4B" strokeWidth="9" />
      ))}
      <path d="M806 800C770 640 860 560 804 420" stroke="#8CC47A" strokeWidth="14" fill="none" />
      <path d="M800 700C700 690 640 620 620 560C720 560 790 620 800 700ZM812 640C900 640 980 590 1000 520C900 520 830 570 812 640Z" fill="#4F9A5E" />
      {[0, 72, 144, 216, 288].map(a => (
        <ellipse key={a} cx="800" cy="246" rx="62" ry="104" fill={a % 144 === 0 ? '#FF9ED2' : '#F05FB0'} transform={\`rotate(\${a} 800 330)\`} />
      ))}
      <path d="M760 340C770 400 830 400 840 340C820 320 780 320 760 340Z" fill="#7A1458" />
      <circle cx="800" cy="322" r="20" fill="#FFD23F" />
    </>
  ),
  storm: (
    <>
      <Fill color="#39424E" />
      <path d="M-600 0H2200V280C1700 360 1300 220 800 330S-100 260 -600 340Z" fill="#1E242C" />
      <path d="M850 270L720 470H806L760 640L930 410H836L900 270Z" fill="#FFE14D" />
      <path d="M-600 580C-200 510 100 640 460 580S1100 520 1400 590S1900 620 2200 570V800H-600Z" fill="#1F4A57" />
      <path d="M-600 680C-100 620 300 740 800 670S1700 640 2200 700V800H-600Z" fill="#12303A" />
      <path d="M560 636C600 610 700 604 760 640L740 690H590Z" fill="#E8553A" />
      <path d="M660 620V520L730 604Z" fill="#F6F1E4" />
      {across(46, 62).map((x, i) => (
        <path key={x} d={\`M\${x} \${(i * 83) % 480}l-22 66\`} stroke="#A9BAC6" strokeWidth="4" opacity="0.5" />
      ))}
    </>
  ),
  chess: (
    <>
      <Fill color="#D8C9A8" />
      <path d="M-600 800L300 540H1300L2200 800Z" fill="#6D4A35" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
        <path key={i} d={\`M\${300 + i * 125} 540L\${-600 + i * 350} 800H\${-600 + i * 350 + 175}L\${300 + i * 125 + 62} 540Z\`} fill="#F1E5C8" />
      ))}
      <path d="M690 700C700 620 740 560 744 470H856C860 560 900 620 910 700Z" fill="#241A17" />
      <path d="M712 470H888L862 420H738ZM722 420C690 360 690 320 740 300C756 330 780 340 800 300C820 340 844 330 860 300C910 320 910 360 878 420Z" fill="#241A17" />
      <path d="M788 214H812V240H836V262H812V300H788V262H764V240H788Z" fill="#B3261E" />
      <rect x="670" y="696" width="260" height="34" rx="12" fill="#241A17" />
      <path d="M1020 710C1026 640 1050 610 1054 560H1126C1130 610 1154 640 1160 710Z" fill="#FBF4E2" />
      <circle cx="1090" cy="526" r="44" fill="#FBF4E2" />
    </>
  ),
  kitchen: (
    <>
      <Fill color="#E4452F" />
      {across(16, 180).map((x, i) => (
        <rect key={x} x={x} y="0" width="90" height="800" fill={i % 2 ? '#DA3B27' : '#EC5540'} opacity="0.55" />
      ))}
      <ellipse cx="800" cy="600" rx="300" ry="60" fill="#8E1F14" opacity="0.5" />
      <ellipse cx="800" cy="570" rx="286" ry="66" fill="#FFF7EA" />
      <ellipse cx="800" cy="562" rx="200" ry="40" fill="#E9DCC6" />
      <path d="M560 540A240 220 0 0 1 1040 540Z" fill="#2B2F38" />
      <path d="M604 500A200 170 0 0 1 740 360" stroke="#8C95A6" strokeWidth="16" strokeLinecap="round" fill="none" />
      <circle cx="800" cy="304" r="24" fill="#2B2F38" />
      <path d="M660 250C640 210 690 190 668 150M800 236C780 196 830 176 808 130M940 250C920 210 970 190 948 150" stroke="#FFF7EA" strokeWidth="13" strokeLinecap="round" fill="none" />
    </>
  ),
};

function Scene({id, view}: {id: SceneId; view: keyof typeof VIEWS}) {
  return (
    <svg viewBox={VIEWS[view]} preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.svg)}>
      {SCENES[id]}
    </svg>
  );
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
  list: SceneId[];
  onOpen: (id: SceneId) => void;
  onPlay: (id: SceneId) => void;
  onToggleList: (id: SceneId) => void;
}

function Poster({title, actions, tag}: {title: Title; actions: CardActions; tag?: string}) {
  const isListed = actions.list.includes(title.id);
  return (
    <div {...stylex.props(stylex.defaultMarker(), s.card)}>
      <button type="button" aria-label={\`\${title.name}, \${title.kind}, \${title.year}\`} onClick={() => actions.onOpen(title.id)} {...stylex.props(s.art, s.tall)}>
        <Scene id={title.id} view="poster" />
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
        <Scene id={title.id} view="still" />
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
                  <Scene id={title.id} view={i % 2 ? 'billboard' : 'still'} />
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
        <Scene id={title.id} view="still" />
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
  const [featured, setFeatured] = useState<SceneId>('station');
  const [list, setList] = useState<SceneId[]>(['whale', 'chess']);
  const [progress, setProgress] = useState<Array<{id: SceneId; share: number}>>([
    {id: 'city', share: 0.68},
    {id: 'tram', share: 0.31},
    {id: 'larches', share: 0.84},
    {id: 'orchid', share: 0.12},
    {id: 'heron', share: 0.47},
  ]);
  const [detail, setDetail] = useState<SceneId | null>(null);
  const [playing, setPlaying] = useState<SceneId | null>(null);
  const [isAtTop, setIsAtTop] = useState(true);

  const hero = BY_ID.get(featured) ?? TITLES[0];
  const shareOf = (id: SceneId) => progress.find(p => p.id === id)?.share;
  const q = query.trim().toLowerCase();
  const isHome = view === 'home' && !q;

  const toggleList = (id: SceneId) => {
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
  const removeProgress = (id: SceneId) => {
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
        <Avatar name="Riley Quinn" size={32} />
      </header>

      <div ref={scroller} onScroll={event => setIsAtTop(event.currentTarget.scrollTop < 40)} {...stylex.props(s.scroll)}>
        {isHome ? (
          <main>
            <section aria-label="Featured" {...stylex.props(s.billboard)}>
              <div key={\`\${hero.id}-\${isPhone}\`} {...stylex.props(s.billboardArt)}>
                <Scene id={hero.id} view={isPhone ? 'poster' : 'billboard'} />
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
                {FEATURED.map(id => (
                  <button key={id} type="button" aria-label={\`Show \${BY_ID.get(id)?.name}\`} aria-current={id === featured ? 'true' : undefined} onClick={() => setFeatured(id)} {...stylex.props(s.pickerItem, id === featured && s.pickerOn)}>
                    <Scene id={id} view="still" />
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
                            <Scene id={id} view="still" />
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
              <Shelf name="Because you watched Station Zero">
                {pick(LIKE_STATION).map(t => (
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