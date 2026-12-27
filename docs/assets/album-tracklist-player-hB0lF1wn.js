var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Needle — an album page that keeps playing while you read it.
 *
 * Frame: header 56 | album (fill) + now playing 380 (lyrics, queue) | player 88.
 * One player state (track, position, queue) drives the moving level meter in
 * the track row, the lyrics, the queue and the player. The colors of the page
 * come from the cover; the now playing panel stays dark in both schemes, like
 * the back of the sleeve.
 *
 * Responsive contract:
 *   >=1160px  album beside the now playing panel (which can be closed)
 *   <1160px   the panel leaves the page; the player opens it full screen
 *   <768px    rows drop plays; the player becomes a one-line mini player
 *
 * Fixture policy: fixed track times that add up to 42:00, original lyrics
 * spread across each song, inline SVG covers, no audio.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Slider} from '@astryxdesign/core/Slider';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  ChevronDownIcon,
  HeartIcon,
  ListMusicIcon,
  MicVocalIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Repeat1Icon,
  Repeat2Icon,
  SearchIcon,
  ShuffleIcon,
  SkipBackIcon,
  SkipForwardIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

interface Track {
  id: string;
  number: number;
  title: string;
  guest?: string;
  seconds: number;
  plays: number;
  side: 'A' | 'B';
  isInstrumental?: boolean;
  verses?: string[][];
}

const ALBUM = {title: 'Tidewater', artist: 'Halden Rey', year: 2025, genre: 'Dream pop', label: 'Second Harbor Records'};

const TRACKS: Track[] = [
  {id: 't1', number: 1, side: 'A', title: 'Low Water', seconds: 192, plays: 8_214_330, verses: [
    ['The boats are lying on their sides', 'like dogs asleep in afternoon', 'You said the sea forgets its way', 'I said it will be back by noon'],
    ['Low water, low water', 'everything we lost is showing', 'Low water, low water', 'and the wind has started going'],
    ['A shoe, a bell, a garden chair', 'the things we never meant to keep', 'You wrote our names in standing sand', 'and I pretended not to read'],
    ['Low water, low water', 'everything we lost is showing', 'Low water, low water', 'stay until the tide is going'],
  ]},
  {id: 't2', number: 2, side: 'A', title: 'Salt on the Glass', seconds: 263, plays: 21_940_118, verses: [
    ['There is salt on the glass again', 'from a storm I did not hear', 'You were sleeping like a harbor', 'with the lights left on all year'],
    ['I drew a door with one wet finger', 'and I drew a road outside', 'By the time you brought the coffee', 'it had run down on both sides'],
    ['So hold the window, hold the frame', 'hold the weather by its name', 'What the sea wants, it can ask', 'We are only salt on glass'],
    ['Now the neighbors leave in winter', 'and they board the summer rooms', 'You keep a jar of sand for somebody', 'who is coming home in June'],
    ['So hold the window, hold the frame', 'hold the weather by its name', 'What the sea wants, it can ask', 'We are only salt on glass'],
    ['And in the morning, when it clears', 'you can see for thirty years', 'You can see the whole way back', 'through a little salt on glass'],
  ]},
  {id: 't3', number: 3, side: 'A', title: 'Harbor Lights, Off', guest: 'Ines Mota', seconds: 228, plays: 6_507_882},
  {id: 't4', number: 4, side: 'A', title: 'Slack Tide', seconds: 125, plays: 2_118_046, isInstrumental: true},
  {id: 't5', number: 5, side: 'A', title: 'Every Map Is Old', seconds: 281, plays: 11_376_201, verses: [
    ['They moved the river in the spring', 'and nobody has drawn it yet', 'You drive with one hand on the wheel', 'and one hand on the way I left'],
    ['Every map is old', 'the day they fold it', 'Every road is told', 'by those who sold it'],
    ['I know a town that is a name', 'above a field of yellow rape', 'You said, that is the way with us', 'We are the name, and not the place'],
    ['Every map is old', 'the day they fold it', 'Every hand is cold', 'until you hold it'],
  ]},
  {id: 't6', number: 6, side: 'A', title: 'Kelp', seconds: 200, plays: 3_902_554},
  {id: 't7', number: 7, side: 'B', title: 'The Ferry Doesn’t Wait', seconds: 236, plays: 14_083_667, verses: [
    ['Run, you said, and so we ran', 'with one good suitcase and a fan', 'Your mother waving from the wall', 'as if she knew about it all'],
    ['The ferry doesn’t wait for love', 'it hardly waits for me', 'It has a time, it has a rope', 'it has the open sea'],
    ['We made it with a yard to spare', 'the engine shaking in our hair', 'And all the way you did not say', 'what you had left there on the quay'],
    ['The ferry doesn’t wait for love', 'it hardly waits for me', 'It has a time, it has a rope', 'and you, and then the sea'],
  ]},
  {id: 't8', number: 8, side: 'B', title: 'Moonrise, Reversed', seconds: 302, plays: 5_266_940, isInstrumental: true},
  {id: 't9', number: 9, side: 'B', title: 'Your Brother’s Coat', seconds: 214, plays: 9_730_415},
  {id: 't10', number: 10, side: 'B', title: 'Undertow', guest: 'The Small Hours Choir', seconds: 257, plays: 17_455_093},
  {id: 't11', number: 11, side: 'B', title: 'Low Water (Reprise)', seconds: 222, plays: 1_884_207},
];
const TRACK_BY_ID = new Map(TRACKS.map(t => [t.id, t]));
const TOTAL_MINUTES = Math.round(TRACKS.reduce((sum, t) => sum + t.seconds, 0) / 60);

interface LyricLine {
  text: string;
  start: number;
  isVerseStart: boolean;
}

/** Spreads the lines over the song, with a rest between verses. */
function lyricsFor(track: Track): LyricLine[] {
  if (!track.verses) return [];
  const intro = 14;
  const rest = 8;
  const count = track.verses.flat().length;
  const step = (track.seconds - intro - 16 - rest * (track.verses.length - 1)) / count;
  const lines: LyricLine[] = [];
  let at = intro;
  track.verses.forEach(verse => {
    verse.forEach((text, i) => {
      lines.push({text, start: at, isVerseStart: i === 0});
      at += step;
    });
    at += rest;
  });
  return lines;
}

type ArtKind = 'tide' | 'window' | 'dune' | 'pines' | 'bloom' | 'rail';

const MORE: Array<{id: string; title: string; year: number; kind: ArtKind; note: string}> = [
  {id: 'a1', title: 'Rooms by the Road', year: 2023, kind: 'window', note: 'Album'},
  {id: 'a2', title: 'Heat Index', year: 2021, kind: 'dune', note: 'Album'},
  {id: 'a3', title: 'Needle Pines', year: 2020, kind: 'pines', note: 'EP'},
  {id: 'a4', title: 'What the Garden Did', year: 2018, kind: 'bloom', note: 'Album'},
  {id: 'a5', title: 'Night Train Demos', year: 2017, kind: 'rail', note: 'EP'},
];

const clock = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds + 0.001));
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** A fixed shuffle, so the demo always deals the same order. */
function shuffled(ids: string[]): string[] {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.abs(Math.sin((i + 3) * 78.233) * 43758.5453) % (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ============= STYLES =============

/** Dusk rose from the cover. Inline because StyleX rewrites light-dark(). */
const COVER_VARS = {
  '--ne-ink': 'light-dark(#A1315B, #FF9CBB)',
  '--ne-fill': 'light-dark(#A1315B, #FF9CBB)',
  '--ne-on': 'light-dark(#FFFFFF, #3A0A1E)',
  '--ne-soft': 'light-dark(rgba(161, 49, 91, 0.09), rgba(255, 156, 187, 0.14))',
  '--ne-wash-1': 'light-dark(#F6D9DC, #4A2B4C)',
  '--ne-wash-2': 'light-dark(#E6E0F2, #2A2850)',
} as CSSProperties;

const WIDE = '@media (min-width: 1160px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const DARK_RING = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};

const bounce = stylex.keyframes({
  '0%': {transform: 'scaleY(0.3)'},
  '35%': {transform: 'scaleY(1)'},
  '65%': {transform: 'scaleY(0.5)'},
  '100%': {transform: 'scaleY(0.3)'},
});

const s = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  grow: {flexGrow: 1, minWidth: 0},
  strong: {fontWeight: 600},

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    height: 56,
    flexShrink: 0,
    paddingInline: {default: 24, [PHONE]: 16},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-0.02em'},
  brandMark: {display: 'block', width: 28, height: 28, color: 'var(--ne-ink)'},
  search: {flexGrow: 1, maxWidth: 320, marginInlineStart: 'auto'},

  body: {position: 'relative', display: 'flex', flexGrow: 1, minHeight: 0},
  page: {flexGrow: 1, minWidth: 0, overflowY: 'auto'},

  // ---- hero ----
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '248px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 32,
    rowGap: 20,
    alignItems: 'end',
    justifyItems: {default: 'stretch', [PHONE]: 'center'},
    textAlign: {default: 'start', [PHONE]: 'center'},
    paddingInline: {default: 32, [PHONE]: 16},
    paddingTop: {default: 32, [PHONE]: 24},
    paddingBottom: 24,
    backgroundImage: 'linear-gradient(to bottom, transparent, var(--color-background-surface)), linear-gradient(100deg, var(--ne-wash-1), var(--ne-wash-2))',
  },
  cover: {display: 'block', width: {default: '100%', [PHONE]: 208}, aspectRatio: '1', borderRadius: 'var(--radius-element)', boxShadow: '0 18px 40px -12px rgba(38, 20, 52, 0.55)'},
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '3.5rem', [PHONE]: '2.125rem'},
    lineHeight: {default: '60px', [PHONE]: '40px'},
    fontWeight: 700,
    letterSpacing: '-0.035em',
  },
  artist: {marginTop: 4, fontSize: {default: '1.375rem', [PHONE]: '1.125rem'}, lineHeight: '30px', fontWeight: 500, color: 'var(--ne-ink)'},
  facts: {marginTop: 2, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  actions: {display: 'flex', alignItems: 'center', justifyContent: {default: 'flex-start', [PHONE]: 'center'}, gap: 8, marginTop: 20},
  bigButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 116,
    height: 44,
    paddingInline: 20,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ne-fill)',
    color: 'var(--ne-on)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.08)'},
  },
  bigButtonSoft: {backgroundColor: 'var(--ne-soft)', color: 'var(--ne-ink)'},

  // ---- tracks ----
  tracks: {paddingInline: {default: 20, [PHONE]: 4}, paddingBottom: 8},
  sideName: {gridColumn: 'span 2'},
  track: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1fr) 112px 32px 48px 32px', [PHONE]: '28px minmax(0, 1fr) 40px 36px'},
    alignItems: 'center',
    columnGap: {default: 12, [PHONE]: 8},
    minHeight: {default: 48, [PHONE]: 56},
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  side: {minHeight: 36, paddingTop: 8, fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', backgroundColor: 'transparent'},
  trackOn: {backgroundColor: {default: 'var(--ne-soft)', [HOVER]: {default: 'var(--ne-soft)', ':hover': 'var(--ne-soft)'}}},
  rule: {height: 1, marginInlineStart: {default: 56, [PHONE]: 48}, marginInlineEnd: 12, backgroundColor: 'var(--color-border)'},
  numberButton: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
  },
  restFace: {gridArea: '1 / 1', opacity: {default: 1, [stylex.when.ancestor(':hover')]: 0}},
  hoverFace: {gridArea: '1 / 1', display: 'grid', color: 'var(--color-text-primary)', opacity: {default: 0, [stylex.when.ancestor(':hover')]: 1}},
  trackTitle: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    lineHeight: '20px',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    borderRadius: 4,
  },
  inkText: {color: 'var(--ne-ink)', fontWeight: 600},
  guest: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  number: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  offPhone: {display: {default: 'block', [PHONE]: 'none'}},
  heart: {
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--ne-ink)'},
    cursor: 'pointer',
    outline: RING,
  },
  heartOn: {color: {default: 'var(--ne-ink)', ':hover': 'var(--ne-ink)'}},
  meter: {display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2, width: 18, height: 16, color: 'var(--ne-ink)'},
  meterBar: {
    width: 3,
    height: '100%',
    borderRadius: 1,
    backgroundColor: 'currentColor',
    transformOrigin: 'bottom',
    transform: 'scaleY(0.3)',
    animationName: {default: bounce, [CALM]: 'none'},
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  meterStill: {animationPlayState: 'paused'},
  beat: (seconds: number, delay: number) => ({animationDuration: \`\${seconds}s\`, animationDelay: \`\${delay}s\`}),

  // ---- more albums ----
  more: {paddingInline: {default: 32, [PHONE]: 16}, paddingTop: 28, paddingBottom: 40},
  h2: {margin: 0, marginBottom: 16, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  shelf: {display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(148px, 1fr)', gap: 20, overflowX: 'auto', paddingBottom: 8, scrollSnapType: 'x proximity'},
  shelfItem: {scrollSnapAlign: 'start', minWidth: 0},
  shelfArt: {display: 'block', width: '100%', aspectRatio: '1', borderRadius: 'var(--radius-element)', marginBottom: 8},
  legal: {marginTop: 28, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},

  // ---- now playing panel: dark in both schemes ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    width: 380,
    flexShrink: 0,
    minHeight: 0,
    colorScheme: 'dark',
    backgroundColor: '#2A2548',
    backgroundImage: 'linear-gradient(170deg, #2C2C5E 0%, #3D2850 48%, #5A2A48 100%)',
    color: '#FFFFFF',
  },
  panelFull: {position: 'fixed', inset: 0, width: '100%', zIndex: 20},
  panelHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 56, flexShrink: 0, paddingInline: 12},
  panelScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingInline: 12, paddingBottom: 24},
  // The words dissolve at both ends instead of being cut by the edge.
  fadeEnds: {maskImage: 'linear-gradient(to bottom, transparent, #000 28px, #000 calc(100% - 72px), transparent)'},
  lyricBox: {paddingInline: 12, paddingTop: 28, paddingBottom: 240},
  lyric: {
    display: 'block',
    width: '100%',
    paddingInline: 0,
    paddingBlock: 6,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'rgba(255, 255, 255, 0.58)', [HOVER]: {default: 'rgba(255, 255, 255, 0.58)', ':hover': 'rgba(255, 255, 255, 0.86)'}},
    fontFamily: 'var(--font-family-heading)',
    fontSize: '1.5rem',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.015em',
    textAlign: 'start',
    textWrap: 'balance',
    cursor: 'pointer',
    outline: DARK_RING,
    borderRadius: 6,
    transformOrigin: 'left center',
    transitionProperty: 'color, transform',
    transitionDuration: {default: '260ms', [CALM]: '0ms'},
  },
  lyricOn: {color: {default: '#FFFFFF', [HOVER]: {default: '#FFFFFF', ':hover': '#FFFFFF'}}, transform: 'scale(1.03)'},
  verseStart: {marginTop: 28},
  rests: {display: 'flex', gap: 8, paddingBlock: 14},
  restDot: {width: 9, height: 9, borderRadius: 'var(--radius-full)', backgroundColor: 'rgba(255, 255, 255, 0.3)'},
  restDotOn: {backgroundColor: '#FFFFFF'},
  queueHead: {paddingInline: 12, paddingTop: 12, paddingBottom: 6, fontSize: '0.8125rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.74)'},
  queueRow: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 56, paddingInline: 12, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.1)'}}},
  queueArt: {display: 'block', width: 40, height: 40, borderRadius: 6},
  queueTitle: {
    display: 'block',
    width: '100%',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: '#FFFFFF',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    lineHeight: '20px',
    fontWeight: 500,
    textAlign: 'start',
    cursor: 'pointer',
    outline: DARK_RING,
    borderRadius: 4,
  },
  dim: {color: 'rgba(255, 255, 255, 0.74)'},
  queueTools: {display: 'flex', alignItems: 'center', gap: 2},

  // ---- phone now playing ----
  sheetBody: {display: 'flex', flexDirection: 'column', flexShrink: 0, paddingInline: 24, paddingBottom: 'max(20px, env(safe-area-inset-bottom))', gap: 14},
  sheetCoverWrap: {flexGrow: 1, minHeight: 0, display: 'grid', placeItems: 'center', padding: 24},
  sheetCover: {display: 'block', width: 'min(100%, 46dvh)', aspectRatio: '1', borderRadius: 'var(--radius-element)', boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'},
  sheetTitle: {fontFamily: 'var(--font-family-heading)', fontSize: '1.375rem', lineHeight: '28px', fontWeight: 700},
  sheetRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},

  // ---- player ----
  player: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 24,
    height: 88,
    flexShrink: 0,
    paddingInline: 20,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  nowCell: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  thumb: {display: 'block', width: 56, height: 56, borderRadius: 'var(--radius-inner)', flexShrink: 0},
  transport: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 2},
  key: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: RING,
  },
  keyOn: {
    color: 'var(--ne-ink)',
    '::after': {content: '""', position: 'absolute', bottom: 2, left: '50%', width: 4, height: 4, marginInlineStart: -2, borderRadius: 2, backgroundColor: 'currentColor'},
  },
  keyDark: {color: '#FFFFFF', width: 48, height: 48, backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.12)'}},
  keyPlay: {width: 40, height: 40, backgroundColor: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}, color: 'var(--color-background-surface)', outlineOffset: 2},
  keyPlayBig: {width: 68, height: 68, backgroundColor: {default: '#FFFFFF', ':hover': '#FFFFFF'}, color: '#2A2548', outlineOffset: 2},
  scrubRow: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) 36px', alignItems: 'center', columnGap: 10, fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  scrubRowDark: {color: 'rgba(255, 255, 255, 0.8)'},
  end: {textAlign: 'end'},
  scrub: {position: 'relative', height: 20, display: 'flex', alignItems: 'center', cursor: 'pointer', touchAction: 'none', outline: RING, borderRadius: 4},
  scrubTrack: {position: 'relative', width: '100%', height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--color-border-emphasized)'},
  scrubTrackDark: {backgroundColor: 'rgba(255, 255, 255, 0.28)'},
  scrubFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--ne-ink)', transformOrigin: 'left center'},
  scrubFillDark: {backgroundColor: '#FFFFFF'},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),
  knob: {position: 'absolute', top: 4, width: 12, height: 12, marginInlineStart: -6, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--ne-ink)', boxShadow: '0 0 0 2px var(--color-background-surface)', pointerEvents: 'none'},
  knobDark: {backgroundColor: '#FFFFFF', boxShadow: 'none'},
  at: (pct: number) => ({left: \`\${pct}%\`}),
  extras: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 0},
  volume: {width: 96, flexShrink: 1},

  // ---- mini player ----
  mini: {position: 'relative', display: 'flex', alignItems: 'center', gap: 4, height: 64, flexShrink: 0, paddingInlineStart: 8, paddingInlineEnd: 8, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-surface)'},
  miniOpen: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexGrow: 1,
    minWidth: 0,
    padding: 4,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
  },
  miniArt: {display: 'block', width: 44, height: 44, borderRadius: 8, flexShrink: 0},
  miniProgress: {position: 'absolute', top: -1, insetInline: 0, height: 2, backgroundColor: 'var(--ne-ink)', transformOrigin: 'left center'},
  key44: {width: 44, height: 44},
});

// ============= ARTWORK =============

function Art({kind, label, xstyle, uid}: {kind: ArtKind; label?: string; xstyle?: stylex.StyleXStyles; uid: string}) {
  const sky = \`\${uid}-sky\`;
  const palettes: Record<ArtKind, [string, string, string]> = {
    tide: ['#23285C', '#8E3E6E', '#FFB48A'],
    window: ['#0F3D3E', '#1F6B63', '#F4D58D'],
    dune: ['#F7C873', '#EF7F4D', '#B3324A'],
    pines: ['#DDE7E0', '#8FB6A4', '#2D5A4C'],
    bloom: ['#FBE3E8', '#F2A7B8', '#D7577A'],
    rail: ['#11131C', '#252B42', '#4B5785'],
  };
  const [a, b, c] = palettes[kind];
  return (
    <svg viewBox="0 0 300 300" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} {...stylex.props(xstyle)}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="0.6" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
        <linearGradient id={\`\${uid}-sea\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A2A5E" />
          <stop offset="1" stopColor="#14153A" />
        </linearGradient>
        <clipPath id={\`\${uid}-clip\`}>
          <rect width="300" height="300" />
        </clipPath>
      </defs>
      <g clipPath={\`url(#\${uid}-clip)\`}>
        {kind === 'tide' && (
          <>
            <rect width="300" height="176" fill={\`url(#\${sky})\`} />
            <circle cx="186" cy="112" r="52" fill="#FFE7CC" />
            <circle cx="186" cy="112" r="52" fill="#FFB48A" opacity="0.25" />
            <path d="M0 150C40 132 74 140 108 150S180 164 214 150 270 138 300 148V178H0Z" fill="#5B2F66" opacity="0.8" />
            <rect y="172" width="300" height="128" fill={\`url(#\${uid}-sea)\`} />
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => {
              const y = 182 + i * 12.5;
              const half = 50 - i * 1.5 + (i % 2 ? 12 : -6);
              return <path key={i} d={\`M\${186 - half} \${y}Q\${186 - half / 2} \${y - 4} 186 \${y}T\${186 + half} \${y}\`} stroke="#FFD0AC" strokeWidth={4.5 - i * 0.25} strokeLinecap="round" fill="none" opacity={0.95 - i * 0.08} />;
            })}
            {[0, 1, 2, 3, 4].map(i => (
              <path key={i} d={\`M\${20 + i * 14} \${196 + i * 22}h\${46 - i * 4}\`} stroke="#8D7BC4" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
            ))}
            <path d="M58 168L64 146L78 168ZM52 170H86L80 178H58Z" fill="#14153A" />
          </>
        )}
        {kind === 'window' && (
          <>
            <rect width="300" height="300" fill={a} />
            <rect x="62" y="52" width="176" height="196" rx="4" fill={c} />
            <path d="M62 190C110 150 170 214 238 168V248H62Z" fill={b} />
            <circle cx="186" cy="106" r="24" fill="#FFFDF2" />
            <path d="M150 52V248M62 148H238" stroke={a} strokeWidth="9" />
            <rect x="48" y="248" width="204" height="14" rx="3" fill="#F9EBC4" />
          </>
        )}
        {kind === 'dune' && (
          <>
            <rect width="300" height="300" fill={a} />
            <circle cx="96" cy="92" r="42" fill="#FFF4D6" />
            <path d="M0 178C80 118 150 210 300 128V300H0Z" fill={b} />
            <path d="M0 236C110 170 190 262 300 196V300H0Z" fill={c} />
            <path d="M0 236C110 170 190 262 300 196" fill="none" stroke="#FFD49A" strokeWidth="4" />
          </>
        )}
        {kind === 'pines' && (
          <>
            <rect width="300" height="300" fill={a} />
            {[30, 78, 126, 174, 222, 270].map((x, i) => (
              <path key={x} d={\`M\${x} \${70 + (i % 3) * 26}L\${x + 34} 300H\${x - 34}Z\`} fill={i % 2 ? b : c} />
            ))}
            <circle cx="226" cy="62" r="20" fill="#F26B4E" />
          </>
        )}
        {kind === 'bloom' && (
          <>
            <rect width="300" height="300" fill={a} />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
              <ellipse key={angle} cx="150" cy="84" rx="34" ry="68" fill={i % 2 ? b : c} opacity="0.88" transform={\`rotate(\${angle} 150 150)\`} />
            ))}
            <circle cx="150" cy="150" r="30" fill="#FFD166" />
          </>
        )}
        {kind === 'rail' && (
          <>
            <rect width="300" height="300" fill={a} />
            <path d="M150 96L-60 300H360Z" fill={b} />
            <path d="M144 96L60 300M156 96L240 300" stroke="#C9D3F5" strokeWidth="5" />
            {[0, 1, 2, 3, 4].map(i => (
              <path key={i} d={\`M\${136 - i * 20} \${116 + i * i * 9}H\${164 + i * 20}\`} stroke={c} strokeWidth={4 + i * 2} />
            ))}
            <circle cx="150" cy="78" r="15" fill="#FFE08A" />
          </>
        )}
      </g>
    </svg>
  );
}

function NeedleMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <circle cx="12" cy="16" r="10.5" fill="currentColor" />
      <circle cx="12" cy="16" r="3" fill="var(--color-background-surface)" />
      <path d="M25 2.5v9.5l-7 6" fill="none" stroke="var(--color-background-surface)" strokeWidth="6" />
      <path d="M25 2.5v9.5l-7 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const BEATS: Array<[number, number]> = [[0.9, -0.2], [0.7, -0.5], [1.1, -0.1], [0.8, -0.35]];

function LevelMeter({isPlaying}: {isPlaying: boolean}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.meter)}>
      {BEATS.map(([seconds, delay]) => (
        <span key={delay} {...stylex.props(s.meterBar, s.beat(seconds, delay), !isPlaying && s.meterStill)} />
      ))}
    </span>
  );
}

// ============= PIECES =============

interface PlayerState {
  trackId: string;
  pos: number;
  isPlaying: boolean;
  queue: string[];
  isShuffled: boolean;
  repeat: 'off' | 'all' | 'one';
}

interface Controls {
  toggle: () => void;
  seek: (t: number) => void;
  next: () => void;
  previous: () => void;
  shuffle: () => void;
  cycleRepeat: () => void;
}

function Scrubber({pos, total, onSeek, isDark = false}: {pos: number; total: number; onSeek: (t: number) => void; isDark?: boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  const share = clamp(pos / total, 0, 1);
  const seekTo = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (box) onSeek(clamp((clientX - box.left) / box.width, 0, 1) * total);
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.buttons === 1) seekTo(event.clientX);
  };
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5};
    if (event.key in step) onSeek(clamp(pos + step[event.key], 0, total));
    else if (event.key === 'Home') onSeek(0);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div {...stylex.props(s.scrubRow, isDark && s.scrubRowDark)}>
      <span {...stylex.props(s.end)}>{clock(pos)}</span>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Seek in song"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={\`\${clock(pos)} of \${clock(total)}\`}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          seekTo(event.clientX);
        }}
        onPointerMove={onMove}
        onKeyDown={onKey}
        {...stylex.props(s.scrub)}>
        <span {...stylex.props(s.scrubTrack, isDark && s.scrubTrackDark)}>
          <span {...stylex.props(s.scrubFill, isDark && s.scrubFillDark, s.scaled(share))} />
        </span>
        <span {...stylex.props(s.knob, isDark && s.knobDark, s.at(share * 100))} />
      </div>
      <span>{clock(total)}</span>
    </div>
  );
}

function Transport({state, controls, isDark = false}: {state: PlayerState; controls: Controls; isDark?: boolean}) {
  const repeatLabel = {off: 'Repeat is off', all: 'Repeating the album', one: 'Repeating this song'}[state.repeat];
  return (
    <div {...stylex.props(s.transport)}>
      <button type="button" aria-label="Shuffle" aria-pressed={state.isShuffled} onClick={controls.shuffle} {...stylex.props(s.key, isDark && s.keyDark, state.isShuffled && s.keyOn)}>
        <Icon icon={ShuffleIcon} size="sm" color="inherit" />
      </button>
      <button type="button" aria-label="Previous song" onClick={controls.previous} {...stylex.props(s.key, isDark && s.keyDark)}>
        <Icon icon={SkipBackIcon} size={isDark ? 'lg' : 'md'} color="inherit" fill="currentColor" />
      </button>
      <button type="button" aria-label={state.isPlaying ? 'Pause' : 'Play'} onClick={controls.toggle} {...stylex.props(s.key, s.keyPlay, isDark && s.keyPlayBig)}>
        <Icon icon={state.isPlaying ? PauseIcon : PlayIcon} size={isDark ? 'lg' : 'sm'} color="inherit" fill="currentColor" />
      </button>
      <button type="button" aria-label="Next song" onClick={controls.next} {...stylex.props(s.key, isDark && s.keyDark)}>
        <Icon icon={SkipForwardIcon} size={isDark ? 'lg' : 'md'} color="inherit" fill="currentColor" />
      </button>
      <button type="button" aria-label={repeatLabel} onClick={controls.cycleRepeat} {...stylex.props(s.key, isDark && s.keyDark, state.repeat !== 'off' && s.keyOn)}>
        <Icon icon={state.repeat === 'one' ? Repeat1Icon : Repeat2Icon} size="sm" color="inherit" />
      </button>
    </div>
  );
}

function Lyrics({track, pos, onSeek}: {track: Track; pos: number; onSeek: (t: number) => void}) {
  const lines = lyricsFor(track);
  const active = lines.reduce((found, line, i) => (pos >= line.start ? i : found), -1);
  const scroller = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);

  useEffect(() => {
    const box = scroller.current;
    const row = box?.querySelector<HTMLElement>(\`[data-line="\${Math.max(0, active)}"]\`);
    if (!box || !row) return;
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight * 0.3;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({top, behavior: isFirst.current || calm ? 'auto' : 'smooth'});
    isFirst.current = false;
  }, [active, track.id]);

  if (lines.length === 0) {
    return (
      <div {...stylex.props(s.panelScroll)}>
        <EmptyState
          icon={<Icon icon={MicVocalIcon} />}
          title={track.isInstrumental ? 'This one has no words' : 'No lyrics yet'}
          description={track.isInstrumental ? \`“\${track.title}” is instrumental.\` : \`We do not have the words to “\${track.title}”.\`}
        />
      </div>
    );
  }
  return (
    <div ref={scroller} {...stylex.props(s.panelScroll, s.fadeEnds)}>
      <div {...stylex.props(s.lyricBox)}>
        {active === -1 && (
          <div aria-hidden="true" {...stylex.props(s.rests)}>
            {[0, 1, 2].map(i => (
              <span key={i} {...stylex.props(s.restDot, pos / lines[0].start > (i + 1) / 4 && s.restDotOn)} />
            ))}
          </div>
        )}
        {lines.map((line, i) => (
          <button
            key={\`\${i}-\${line.text}\`}
            type="button"
            data-line={i}
            aria-current={i === active ? 'true' : undefined}
            onClick={() => onSeek(line.start)}
            {...stylex.props(s.lyric, line.isVerseStart && i > 0 && s.verseStart, i === active && s.lyricOn)}>
            {line.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Queue({state, onPlay, onRemove, onRaise}: {state: PlayerState; onPlay: (id: string) => void; onRemove: (index: number) => void; onRaise: (index: number) => void}) {
  const current = TRACK_BY_ID.get(state.trackId);
  const upcoming = state.queue.map(id => TRACK_BY_ID.get(id)).filter(t => t !== undefined);
  const minutes = Math.round(upcoming.reduce((sum, t) => sum + t.seconds, 0) / 60);
  return (
    <div {...stylex.props(s.panelScroll)}>
      <div {...stylex.props(s.queueHead)}>Now playing</div>
      {current && (
        <div {...stylex.props(s.queueRow)}>
          <Art kind="tide" xstyle={s.queueArt} uid="queue-now" />
          <div style={{minWidth: 0}}>
            <div {...stylex.props(s.truncate, s.strong)}>{current.title}</div>
            <div {...stylex.props(s.truncate, s.dim)}>{ALBUM.artist}</div>
          </div>
          <span {...stylex.props(s.dim, s.tabular)}>{clock(current.seconds)}</span>
        </div>
      )}
      <div {...stylex.props(s.queueHead)}>{upcoming.length > 0 ? \`Next up, \${minutes} min\` : 'Next up'}</div>
      {upcoming.length === 0 && <EmptyState isCompact icon={<Icon icon={ListMusicIcon} />} title="Nothing in the queue" description="The music stops after this song. Add one from the track list." />}
      {upcoming.map((track, i) => (
        <div key={\`\${track.id}-\${i}\`} {...stylex.props(s.queueRow)}>
          <Art kind="tide" xstyle={s.queueArt} uid={\`queue-\${i}\`} />
          <button type="button" onClick={() => onPlay(track.id)} {...stylex.props(s.queueTitle)}>
            <span style={{display: 'block'}} {...stylex.props(s.truncate)}>
              {track.title}
            </span>
            <span {...stylex.props(s.dim, s.tabular)}>{clock(track.seconds)}</span>
          </button>
          <span {...stylex.props(s.queueTools)}>
            {i > 0 && <IconButton label={\`Play \${track.title} next\`} tooltip="Play next" variant="ghost" size="sm" icon={<Icon icon={ChevronDownIcon} size="sm" style={{transform: 'rotate(180deg)'}} />} onClick={() => onRaise(i)} />}
            <IconButton label={\`Remove \${track.title} from the queue\`} tooltip="Remove" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onRemove(i)} />
          </span>
        </div>
      ))}
    </div>
  );
}

// ============= PAGE =============

type PanelView = 'lyrics' | 'queue' | 'cover';

function AlbumPage() {
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 1160px)');
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [state, setState] = useState<PlayerState>({
    trackId: 't2',
    pos: 107,
    isPlaying: false,
    queue: TRACKS.slice(2).map(t => t.id),
    isShuffled: false,
    repeat: 'off',
  });
  const [liked, setLiked] = useState<string[]>(['t2', 't7']);
  const [isInLibrary, setIsInLibrary] = useState(false);
  const [volume, setVolume] = useState(64);
  const [isMuted, setIsMuted] = useState(false);
  const [view, setView] = useState<PanelView>('lyrics');
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [query, setQuery] = useState('');

  const track = TRACK_BY_ID.get(state.trackId) ?? TRACKS[0];

  const playTrack = useCallback((id: string) => {
    setState(st => {
      if (st.trackId === id) return {...st, isPlaying: !st.isPlaying};
      const after = TRACKS.slice(TRACKS.findIndex(t => t.id === id) + 1).map(t => t.id);
      return {...st, trackId: id, pos: 0, isPlaying: true, queue: st.isShuffled ? shuffled(TRACKS.filter(t => t.id !== id).map(t => t.id)) : after};
    });
  }, []);

  /** Moves to the next song. \`isAuto\` is true when the song ran out by itself. */
  const advance = useCallback((isAuto: boolean) => {
    setState(st => {
      if (isAuto && st.repeat === 'one') return {...st, pos: 0};
      if (st.queue.length > 0) return {...st, trackId: st.queue[0], queue: st.queue.slice(1), pos: 0, isPlaying: isAuto || st.isPlaying};
      if (st.repeat === 'all') return {...st, trackId: TRACKS[0].id, queue: TRACKS.slice(1).map(t => t.id), pos: 0};
      return {...st, pos: 0, isPlaying: false};
    });
  }, []);

  const controls: Controls = {
    toggle: () => setState(st => ({...st, isPlaying: !st.isPlaying})),
    seek: t => setState(st => ({...st, pos: t})),
    next: () => advance(false),
    previous: () =>
      setState(st => {
        const index = TRACKS.findIndex(t => t.id === st.trackId);
        if (st.pos > 3 || index <= 0) return {...st, pos: 0};
        return {...st, trackId: TRACKS[index - 1].id, queue: [st.trackId, ...st.queue], pos: 0};
      }),
    shuffle: () =>
      setState(st => {
        const rest = TRACKS.filter(t => t.id !== st.trackId).map(t => t.id);
        const after = TRACKS.slice(TRACKS.findIndex(t => t.id === st.trackId) + 1).map(t => t.id);
        return {...st, isShuffled: !st.isShuffled, queue: st.isShuffled ? after : shuffled(rest)};
      }),
    cycleRepeat: () => setState(st => ({...st, repeat: st.repeat === 'off' ? 'all' : st.repeat === 'all' ? 'one' : 'off'})),
  };

  const {isPlaying, pos} = state;
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setState(st => ({...st, pos: st.pos + 0.25})), 250);
    return () => window.clearInterval(timer);
  }, [isPlaying]);
  useEffect(() => {
    if (isPlaying && pos >= track.seconds) advance(true);
  }, [advance, isPlaying, pos, track.seconds]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || el.closest('input, textarea, [role="menu"]')) return;
      if (event.key === 'Escape') setIsSheetOpen(false);
      else if (event.key === ' ' && !el.closest('button, a')) {
        event.preventDefault();
        setState(st => ({...st, isPlaying: !st.isPlaying}));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleLike = (id: string) => setLiked(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
  const playNext = (t: Track) => {
    setState(st => ({...st, queue: [t.id, ...st.queue]}));
    toast({body: \`“\${t.title}” plays next\`});
  };
  const addToQueue = (t: Track) => {
    setState(st => ({...st, queue: [...st.queue, t.id]}));
    toast({body: \`“\${t.title}” added to the queue\`});
  };

  const q = query.trim().toLowerCase();
  const visible = TRACKS.filter(t => \`\${t.title} \${t.guest ?? ''}\`.toLowerCase().includes(q));

  const showView = (next: PanelView) => {
    if (isWide) {
      setIsPanelOpen(!(isPanelOpen && view === next));
      setView(next);
    } else {
      setView(next);
      setIsSheetOpen(true);
    }
  };

  const panelContent =
    view === 'queue' ? (
      <Queue
        state={state}
        onPlay={playTrack}
        onRemove={index => setState(st => ({...st, queue: st.queue.filter((_, i) => i !== index)}))}
        onRaise={index => setState(st => ({...st, queue: [st.queue[index], ...st.queue.filter((_, i) => i !== index)]}))}
      />
    ) : (
      <Lyrics key={track.id} track={track} pos={pos} onSeek={controls.seek} />
    );

  const likeButton = (id: string, title: string) => {
    const isLiked = liked.includes(id);
    return (
      <button type="button" aria-label={\`Like \${title}\`} aria-pressed={isLiked} onClick={() => toggleLike(id)} {...stylex.props(s.heart, isLiked && s.heartOn)}>
        <Icon icon={HeartIcon} size="sm" color="inherit" fill={isLiked ? 'currentColor' : 'none'} />
      </button>
    );
  };

  return (
    <div style={COVER_VARS} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.brand)}>
          <NeedleMark />
          Needle
        </div>
        <div {...stylex.props(s.search)}>
          <TextInput label="Find a song on this album" isLabelHidden placeholder="Find a song" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
        </div>
      </header>

      <div {...stylex.props(s.body)}>
        <main {...stylex.props(s.page)}>
          <div {...stylex.props(s.hero)}>
            <Art kind="tide" label="Tidewater cover: a low moon over a dark sea" xstyle={s.cover} uid="hero" />
            <div>
              <h1 {...stylex.props(s.title)}>{ALBUM.title}</h1>
              <div {...stylex.props(s.artist)}>{ALBUM.artist}</div>
              <div {...stylex.props(s.facts)}>
                {ALBUM.genre}, {ALBUM.year}. {TRACKS.length} songs, {TOTAL_MINUTES} min
              </div>
              <div {...stylex.props(s.actions)}>
                <button type="button" onClick={controls.toggle} {...stylex.props(s.bigButton)}>
                  <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" fill="currentColor" />
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button type="button" aria-pressed={state.isShuffled} onClick={controls.shuffle} {...stylex.props(s.bigButton, s.bigButtonSoft)}>
                  <Icon icon={state.isShuffled ? CheckIcon : ShuffleIcon} size="sm" color="inherit" />
                  Shuffle
                </button>
                <IconButton
                  label={isInLibrary ? 'Remove from library' : 'Add to library'}
                  tooltip={isInLibrary ? 'Remove from library' : 'Add to library'}
                  variant="ghost"
                  size="lg"
                  icon={<Icon icon={isInLibrary ? CheckIcon : PlusIcon} />}
                  onClick={() => {
                    setIsInLibrary(v => !v);
                    toast({body: isInLibrary ? 'Removed from your library' : 'Added to your library'});
                  }}
                />
              </div>
            </div>
          </div>

          <div {...stylex.props(s.tracks)}>
            {visible.length === 0 && (
              <EmptyState icon={<Icon icon={SearchIcon} />} title={\`No song matches “\${query.trim()}”\`} actions={<Button label="Clear search" onClick={() => setQuery('')} />} />
            )}
            {(['A', 'B'] as const).map(side => {
              const rows = visible.filter(t => t.side === side);
              if (rows.length === 0) return null;
              return (
                <section key={side} aria-label={\`Side \${side}\`}>
                  <div {...stylex.props(s.track, s.side)}>
                    <span {...stylex.props(s.sideName)}>Side {side}</span>
                    <span {...stylex.props(s.number, s.offPhone)}>Plays</span>
                    <span {...stylex.props(s.offPhone)} />
                    <span {...stylex.props(s.number)}>{q ? '' : clock(rows.reduce((sum, t) => sum + t.seconds, 0))}</span>
                  </div>
                  {rows.map((t, i) => {
                    const isOn = t.id === state.trackId;
                    const isNextOn = rows[i + 1]?.id === state.trackId;
                    return (
                      <div key={t.id}>
                        <div onDoubleClick={() => !isOn && playTrack(t.id)} {...stylex.props(stylex.defaultMarker(), s.track, isOn && s.trackOn)}>
                          <button type="button" aria-label={\`\${isOn && isPlaying ? 'Pause' : 'Play'} \${t.title}\`} onClick={() => playTrack(t.id)} {...stylex.props(s.numberButton)}>
                            <span {...stylex.props(s.restFace)}>{isOn ? <LevelMeter isPlaying={isPlaying} /> : t.number}</span>
                            <span {...stylex.props(s.hoverFace)}>
                              <Icon icon={isOn && isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" fill="currentColor" />
                            </span>
                          </button>
                          <div style={{minWidth: 0}}>
                            <button type="button" onClick={() => playTrack(t.id)} {...stylex.props(s.trackTitle, s.truncate, isOn && s.inkText)}>
                              {t.title}
                            </button>
                            {t.guest && <div {...stylex.props(s.guest, s.truncate)}>with {t.guest}</div>}
                          </div>
                          <span {...stylex.props(s.number, s.offPhone)}>{t.plays.toLocaleString('en-US')}</span>
                          <span {...stylex.props(s.offPhone)}>{likeButton(t.id, t.title)}</span>
                          <span {...stylex.props(s.number)}>{clock(t.seconds)}</span>
                          <MoreMenu
                            label={\`More for \${t.title}\`}
                            size="sm"
                            alignment="end"
                            items={[
                              {label: 'Play next', onClick: () => playNext(t)},
                              {label: 'Add to queue', onClick: () => addToQueue(t)},
                              {label: liked.includes(t.id) ? 'Remove like' : 'Like', onClick: () => toggleLike(t.id)},
                            ]}
                          />
                        </div>
                        {i < rows.length - 1 && <div style={{opacity: isOn || isNextOn ? 0 : 1}} {...stylex.props(s.rule)} />}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>

          <section aria-label={\`More by \${ALBUM.artist}\`} {...stylex.props(s.more)}>
            <h2 {...stylex.props(s.h2)}>More by {ALBUM.artist}</h2>
            <div {...stylex.props(s.shelf)}>
              {MORE.map(album => (
                <div key={album.id} {...stylex.props(s.shelfItem)}>
                  <Art kind={album.kind} label={\`\${album.title} cover\`} xstyle={s.shelfArt} uid={album.id} />
                  <div {...stylex.props(s.truncate, s.strong)}>{album.title}</div>
                  <div {...stylex.props(s.secondary, s.tabular)}>
                    {album.note}, {album.year}
                  </div>
                </div>
              ))}
            </div>
            <div {...stylex.props(s.legal)}>
              © {ALBUM.year} {ALBUM.label}
            </div>
          </section>
        </main>

        {isWide && isPanelOpen && (
          <aside aria-label="Now playing" {...stylex.props(s.panel)}>
            <div {...stylex.props(s.panelHead)}>
              <TabList value={view === 'queue' ? 'queue' : 'lyrics'} onChange={value => setView(value as PanelView)} aria-label="Now playing">
                <Tab value="lyrics" label="Lyrics" />
                <Tab value="queue" label="Queue" />
              </TabList>
              <IconButton label="Close panel" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsPanelOpen(false)} />
            </div>
            {panelContent}
          </aside>
        )}
      </div>

      {isPhone ? (
        <footer aria-label="Player" {...stylex.props(s.mini)}>
          <span aria-hidden="true" {...stylex.props(s.miniProgress, s.scaled(clamp(pos / track.seconds, 0, 1)))} />
          <button
            type="button"
            aria-label={\`Open player, \${track.title}\`}
            onClick={() => {
              setView('cover');
              setIsSheetOpen(true);
            }}
            {...stylex.props(s.miniOpen)}>
            <Art kind="tide" xstyle={s.miniArt} uid="mini" />
            <span style={{minWidth: 0, display: 'block'}}>
              <span style={{display: 'block'}} {...stylex.props(s.truncate, s.strong)}>
                {track.title}
              </span>
              <span style={{display: 'block'}} {...stylex.props(s.truncate, s.secondary)}>
                {ALBUM.artist}
              </span>
            </span>
          </button>
          <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={controls.toggle} {...stylex.props(s.key, s.key44)}>
            <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="lg" color="inherit" fill="currentColor" />
          </button>
          <button type="button" aria-label="Next song" onClick={controls.next} {...stylex.props(s.key, s.key44)}>
            <Icon icon={SkipForwardIcon} color="inherit" fill="currentColor" />
          </button>
        </footer>
      ) : (
        <footer aria-label="Player" {...stylex.props(s.player)}>
          <div {...stylex.props(s.nowCell)}>
            <Art kind="tide" xstyle={s.thumb} uid="dock" />
            <div style={{minWidth: 0}}>
              <div {...stylex.props(s.truncate, s.strong)}>{track.title}</div>
              <div {...stylex.props(s.truncate, s.secondary)}>{ALBUM.artist}</div>
            </div>
            {likeButton(track.id, track.title)}
          </div>
          <div>
            <Transport state={state} controls={controls} />
            <Scrubber pos={pos} total={track.seconds} onSeek={controls.seek} />
          </div>
          <div {...stylex.props(s.extras)}>
            <button type="button" aria-label="Lyrics" aria-pressed={isWide && isPanelOpen && view !== 'queue'} onClick={() => showView('lyrics')} {...stylex.props(s.key, isWide && isPanelOpen && view !== 'queue' && s.keyOn)}>
              <Icon icon={MicVocalIcon} size="sm" color="inherit" />
            </button>
            <button type="button" aria-label="Queue" aria-pressed={isWide && isPanelOpen && view === 'queue'} onClick={() => showView('queue')} {...stylex.props(s.key, isWide && isPanelOpen && view === 'queue' && s.keyOn)}>
              <Icon icon={ListMusicIcon} size="sm" color="inherit" />
            </button>
            <button type="button" aria-label={isMuted ? 'Unmute' : 'Mute'} onClick={() => setIsMuted(v => !v)} {...stylex.props(s.key)}>
              <Icon icon={isMuted || volume === 0 ? VolumeXIcon : Volume2Icon} size="sm" color="inherit" />
            </button>
            <div {...stylex.props(s.volume)}>
              <Slider
                label="Volume"
                isLabelHidden
                valueDisplay="none"
                value={isMuted ? 0 : volume}
                onChange={(value: number) => {
                  setVolume(value);
                  setIsMuted(false);
                }}
              />
            </div>
          </div>
        </footer>
      )}

      {!isWide && isSheetOpen && (
        <div role="dialog" aria-modal="true" aria-label="Now playing" {...stylex.props(s.panel, s.panelFull)}>
          <div {...stylex.props(s.panelHead)}>
            <IconButton label="Close player" variant="ghost" size="lg" icon={<Icon icon={ChevronDownIcon} />} onClick={() => setIsSheetOpen(false)} />
            <TabList value={view} onChange={value => setView(value as PanelView)} aria-label="Now playing">
              <Tab value="cover" label="Cover" />
              <Tab value="lyrics" label="Lyrics" />
              <Tab value="queue" label="Queue" />
            </TabList>
            <span style={{width: 36}} />
          </div>
          {view === 'cover' ? (
            <div {...stylex.props(s.sheetCoverWrap)}>
              <Art kind="tide" label="Tidewater cover" xstyle={s.sheetCover} uid="sheet" />
            </div>
          ) : (
            panelContent
          )}
          <div {...stylex.props(s.sheetBody)}>
            <div {...stylex.props(s.sheetRow)}>
              <div style={{minWidth: 0}}>
                <div {...stylex.props(s.sheetTitle, s.truncate)}>{track.title}</div>
                <div {...stylex.props(s.dim)}>{ALBUM.artist}</div>
              </div>
              {likeButton(track.id, track.title)}
            </div>
            <Scrubber pos={pos} total={track.seconds} onSeek={controls.seek} isDark />
            <Transport state={state} controls={controls} isDark />
          </div>
        </div>
      )}
    </div>
  );
}

export default function AlbumTracklistPlayer() {
  return (
    <ToastViewport position="bottomStart" inset={{bottom: 104}}>
      <AlbumPage />
    </ToastViewport>
  );
}
`;export{e as default};