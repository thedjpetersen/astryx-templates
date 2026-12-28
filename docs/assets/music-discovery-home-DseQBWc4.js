var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Music Discovery Home: the home screen of Wavelength, where you find music by
 * pointing at a mood instead of typing one.
 *
 * Frame: 64px top bar with search; the map, a field of twenty songs laid out
 * from quiet to loud and from old favorites to new; the mix, a 420px list of the
 * six songs nearest your finger; shelves of saved mixes and new albums; and an
 * 84px player.
 *
 * Drag anywhere on the map and the mix is rebuilt as you move. Play it, save it,
 * or tap one cover to hear one song. Search dims the map to what matches.
 *
 * Responsive contract:
 * - >1080px: map and mix side by side.
 * - <=1080px: the mix sits under the map.
 * - <=640px: smaller covers on the map, shelves scroll sideways, and the player
 *   keeps the song, play, and next, with the time as a line along its top edge.
 *
 * Fixture policy: every cover is drawn here in SVG. No audio, clocks, or network.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {BookmarkIcon, CheckIcon, SearchIcon, Volume2Icon, VolumeXIcon} from 'lucide-react';

// ============= MUSIC =============

type Art =
  'sun' | 'waves' | 'arch' | 'rings' | 'steps' | 'petals' | 'peaks' | 'eye' | 'bars' | 'moon' | 'checks';

interface Song {
  id: string;
  title: string;
  artist: string;
  seconds: number;
  art: Art;
  colors: [string, string, string];
  /** 0 is quiet, 1 is loud. */
  x: number;
  /** 0 is new to you, 1 is an old favorite. */
  y: number;
}

const SONGS: Song[] = [
  {
    id: 'attic',
    title: 'Attic Light',
    artist: 'Junes',
    seconds: 233,
    art: 'arch',
    colors: ['#F3D9B1', '#C8553D', '#588B8B'],
    x: 0.09,
    y: 0.15,
  },
  {
    id: 'still',
    title: 'Still Water Study',
    artist: 'Low Meridian',
    seconds: 302,
    art: 'waves',
    colors: ['#16324F', '#7FB7BE', '#F4E4C1'],
    x: 0.29,
    y: 0.14,
  },
  {
    id: 'bloom',
    title: 'Bloom Static',
    artist: 'Verdant Coast',
    seconds: 221,
    art: 'petals',
    colors: ['#264D3B', '#F28FAD', '#FBE3A1'],
    x: 0.51,
    y: 0.16,
  },
  {
    id: 'second',
    title: 'Second Summer',
    artist: 'Neon Pastoral',
    seconds: 208,
    art: 'sun',
    colors: ['#F7B267', '#D7263D', '#5B1F4B'],
    x: 0.7,
    y: 0.11,
  },
  {
    id: 'riot',
    title: 'Tin Riot',
    artist: 'Marrow & Vine',
    seconds: 174,
    art: 'checks',
    colors: ['#E8E4D9', '#1C1C1C', '#E63B2E'],
    x: 0.91,
    y: 0.17,
  },

  {
    id: 'porch',
    title: 'Porch Light',
    artist: 'Junes',
    seconds: 214,
    art: 'moon',
    colors: ['#2D2A4A', '#F6D186', '#6C5B9B'],
    x: 0.14,
    y: 0.4,
  },
  {
    id: 'slow',
    title: 'Slow Signal',
    artist: 'Aster Tapes',
    seconds: 276,
    art: 'rings',
    colors: ['#EFD9CE', '#7A4E7E', '#D67A5C'],
    x: 0.33,
    y: 0.36,
  },
  {
    id: 'kites',
    title: 'Paper Kites at Noon',
    artist: 'Halfmoon Atlas',
    seconds: 199,
    art: 'steps',
    colors: ['#BFD7EA', '#FF6B4A', '#0B3954'],
    x: 0.54,
    y: 0.41,
  },
  {
    id: 'under',
    title: 'Undertow',
    artist: 'Cassette Harbor',
    seconds: 227,
    art: 'eye',
    colors: ['#0F4C5C', '#F2E8CF', '#E36414'],
    x: 0.73,
    y: 0.37,
  },
  {
    id: 'sodium',
    title: 'Sodium Lights',
    artist: 'Neon Pastoral',
    seconds: 238,
    art: 'bars',
    colors: ['#1B1B3A', '#FF8C42', '#F25C78'],
    x: 0.9,
    y: 0.41,
  },

  {
    id: 'golden',
    title: 'Golden Hour Glass',
    artist: 'The Glass Petals',
    seconds: 251,
    art: 'sun',
    colors: ['#FBE8C8', '#E9A23B', '#7D9D7A'],
    x: 0.1,
    y: 0.65,
  },
  {
    id: 'letters',
    title: 'Letters to Ferndale',
    artist: 'Low Meridian',
    seconds: 264,
    art: 'peaks',
    colors: ['#DCE6DE', '#5F8A7B', '#2A4A47'],
    x: 0.27,
    y: 0.61,
  },
  {
    id: 'hollow',
    title: 'Hollow Crown',
    artist: 'Marrow & Vine',
    seconds: 243,
    art: 'arch',
    colors: ['#3A1F3D', '#D9A05B', '#A23E48'],
    x: 0.48,
    y: 0.66,
  },
  {
    id: 'corner',
    title: 'Corner Store Tango',
    artist: 'Cassette Harbor',
    seconds: 192,
    art: 'checks',
    colors: ['#F4C95D', '#2E5E4E', '#C44536'],
    x: 0.68,
    y: 0.62,
  },
  {
    id: 'voltage',
    title: 'Voltage Garden',
    artist: 'Verdant Coast',
    seconds: 205,
    art: 'petals',
    colors: ['#F3E9F7', '#5B3FD6', '#FF5C8A'],
    x: 0.87,
    y: 0.69,
  },

  {
    id: 'rain',
    title: 'Rain on the Kettle',
    artist: 'Aster Tapes',
    seconds: 288,
    art: 'waves',
    colors: ['#E3DDD3', '#5D7599', '#B5544A'],
    x: 0.13,
    y: 0.84,
  },
  {
    id: 'lull',
    title: 'Lullaby for June',
    artist: 'Junes',
    seconds: 187,
    art: 'moon',
    colors: ['#F2B5A7', '#FFF3E2', '#B95F6B'],
    x: 0.32,
    y: 0.85,
  },
  {
    id: 'ferry',
    title: 'Last Ferry',
    artist: 'Cassette Harbor',
    seconds: 229,
    art: 'rings',
    colors: ['#12355B', '#F0F3BD', '#D7596B'],
    x: 0.52,
    y: 0.84,
  },
  {
    id: 'dance',
    title: 'Dance Like Tuesday',
    artist: 'The Glass Petals',
    seconds: 201,
    art: 'steps',
    colors: ['#FFD9E3', '#E4326F', '#40257A'],
    x: 0.72,
    y: 0.86,
  },
  {
    id: 'engine',
    title: 'Engine Heart',
    artist: 'Halfmoon Atlas',
    seconds: 196,
    art: 'bars',
    colors: ['#E9462E', '#FFE8C2', '#3B1220'],
    x: 0.92,
    y: 0.88,
  },
];
const BY_ID = Object.fromEntries(SONGS.map(song => [song.id, song])) as Record<string, Song>;

interface Album {
  title: string;
  artist: string;
  lead: string;
}
const ALBUMS: Album[] = [
  {title: 'Bloom Static', artist: 'Verdant Coast', lead: 'bloom'},
  {title: 'Undertow', artist: 'Cassette Harbor', lead: 'under'},
  {title: 'Letters to Ferndale', artist: 'Low Meridian', lead: 'letters'},
  {title: 'Second Summer', artist: 'Neon Pastoral', lead: 'second'},
  {title: 'Attic Light', artist: 'Junes', lead: 'attic'},
  {title: 'Tin Riot', artist: 'Marrow & Vine', lead: 'riot'},
];

interface Mix {
  name: string;
  songs: string[];
}
const SAVED: Mix[] = [
  {name: 'Sunday kitchen', songs: ['golden', 'rain', 'lull', 'letters']},
  {name: 'Late drive', songs: ['sodium', 'under', 'second', 'engine']},
];

const NAMES = [
  ['Soft and new', 'Something new', 'New and loud'],
  ['Slow evening', 'Right in the middle', 'Turn it up'],
  ['Quiet favorites', 'The usual', 'Loud favorites'],
];
const third = (value: number) => Math.min(2, Math.floor(value * 3));
const MIX_SIZE = 6;

/** The nearest songs, and how far the lens must reach (in map heights) to hold them. */
function nearest(x: number, y: number, aspect: number) {
  const far = (song: Song) => Math.hypot((song.x - x) * aspect, song.y - y);
  const byDistance = [...SONGS].sort((a, b) => far(a) - far(b));
  // The rim falls halfway to the next song, so the lens holds exactly the mix.
  const reach = (far(byDistance[MIX_SIZE - 1]) + far(byDistance[MIX_SIZE])) / 2;
  return {songs: byDistance.slice(0, MIX_SIZE), reach};
}
const clamp = (value: number) => Math.max(0.04, Math.min(0.96, value));
const time = (seconds: number) =>
  \`\${Math.floor(seconds / 60)}:\${String(Math.floor(seconds % 60)).padStart(2, '0')}\`;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1080px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#D01F68, #FF7FB0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0418)',
  '--color-text-accent': 'light-dark(#B8155A, #FF9CC2)',
  '--color-icon-accent': 'light-dark(#D01F68, #FF7FB0)',
  '--color-background-body': 'light-dark(#FFFFFF, #131015)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E1A21)',
  '--color-text-primary': 'light-dark(#1E171C, #F6F0F4)',
  '--color-text-secondary': 'light-dark(#6C6068, #B0A4AC)',
  '--color-neutral': 'light-dark(#F3EEF1, #28232B)',
  '--color-background-muted': 'light-dark(#F3EEF1, #28232B)',
  '--color-track': 'light-dark(#E2D9DE, #3B343E)',
  '--mu-field': 'light-dark(#FBE9EE, #1F1825)',
  '--mu-new': 'light-dark(rgba(255, 187, 145, 0.75), rgba(130, 52, 76, 0.75))',
  '--mu-loud': 'light-dark(rgba(246, 130, 170, 0.6), rgba(152, 34, 88, 0.62))',
  '--mu-old': 'light-dark(rgba(168, 190, 244, 0.75), rgba(44, 58, 120, 0.8))',
  '--mu-lens': 'light-dark(rgba(255, 255, 255, 0.66), rgba(255, 226, 240, 0.13))',
  '--mu-lens-edge': 'light-dark(rgba(208, 31, 104, 0.5), rgba(255, 160, 198, 0.6))',
  '--mu-axis': 'light-dark(#5E3F4E, #E3CFDA)',
  '--mu-player': 'light-dark(#F8F3F6, #1C181F)',
} as CSSProperties;

const beat = stylex.keyframes({
  '0%, 100%': {transform: 'scaleY(0.35)'},
  '50%': {transform: 'scaleY(1)'},
});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- top bar ----
  top: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    height: 64,
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    flexBasis: 0,
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 750,
    letterSpacing: '-0.02em',
  },
  brandWord: {display: {default: 'inline', [PHONE]: 'none'}},
  logo: {display: 'block', width: 32, height: 32, flexShrink: 0},
  search: {width: {default: 380, [PHONE]: 230}, flexShrink: 1},
  me: {
    flexGrow: {default: 1, [PHONE]: 0},
    flexBasis: {default: 0, [PHONE]: 'auto'},
    display: 'flex',
    justifyContent: 'flex-end',
  },

  // ---- body ----
  scroll: {overflowY: 'auto', overflowX: 'hidden'},
  body: {
    maxWidth: 1440,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: 8,
    paddingBlockEnd: 40,
  },
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 400px', [STACK]: 'minmax(0, 1fr)'},
    gap: {default: 40, [STACK]: 24},
  },

  // ---- map ----
  field: {
    position: 'relative',
    overflow: 'hidden',
    height: {default: 520, [PHONE]: 350},
    borderRadius: 28,
    backgroundColor: 'var(--mu-field)',
    backgroundImage:
      'radial-gradient(70% 90% at 12% 0%, var(--mu-new), transparent), radial-gradient(70% 90% at 100% 30%, var(--mu-loud), transparent), radial-gradient(80% 90% at 20% 110%, var(--mu-old), transparent)',
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    outlineOffset: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  fieldHeld: {cursor: 'grabbing'},
  axis: {
    position: 'absolute',
    pointerEvents: 'none',
    fontSize: 14,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--mu-axis)',
  },
  axisTop: {insetBlockStart: 12, insetInline: 0, textAlign: 'center'},
  axisBottom: {insetBlockEnd: 12, insetInline: 0, textAlign: 'center'},
  axisLeft: {left: 14, top: '51%'},
  axisRight: {right: 14, top: '53%'},
  lens: {
    position: 'absolute',
    transform: 'translate(-50%, -50%)',
    transitionProperty: 'width, height',
    transitionDuration: {default: '200ms', [REDUCED]: '0ms'},
    boxSizing: 'border-box',
    borderRadius: '50%',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--mu-lens-edge)',
    backgroundColor: 'var(--mu-lens)',
    pointerEvents: 'none',
  },
  pin: {
    position: 'absolute',
    width: {default: 60, [PHONE]: 40},
    height: {default: 60, [PHONE]: 40},
    marginInlineStart: {default: -30, [PHONE]: -20},
    marginBlockStart: {default: -30, [PHONE]: -20},
    padding: 0,
    borderWidth: 0,
    borderRadius: {default: 12, [PHONE]: 9},
    overflow: 'hidden',
    cursor: 'pointer',
    opacity: 0.62,
    transform: 'scale(0.72)',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
  },
  pinNear: {
    opacity: 1,
    transform: {default: 'scale(1.12)', [HOVER]: {default: 'scale(1.12)', ':hover': 'scale(1.2)'}},
    boxShadow: '0 8px 20px rgba(60, 14, 40, 0.28)',
  },
  pinOff: {opacity: 0.12},
  cover: {display: 'block', width: '100%', height: '100%'},

  // ---- mix ----
  mix: {display: 'flex', flexDirection: 'column', minWidth: 0},
  mixTitle: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [PHONE]: 28},
    lineHeight: {default: '40px', [PHONE]: '34px'},
    fontWeight: 700,
    letterSpacing: '-0.03em',
  },
  mixLine: {
    paddingBlockEnd: 6,
    fontSize: 16,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    marginBlockStart: 4,
  },
  mixActs: {display: 'flex', gap: 8, marginBlockStart: 16, marginBlockEnd: 12},
  list: {listStyle: 'none', margin: 0, padding: 0, marginInline: -10},
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    borderRadius: 14,
    paddingInlineEnd: 6,
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
  },
  rowMain: {
    flexGrow: 1,
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    height: 62,
    paddingInlineStart: 10,
    paddingInlineEnd: 8,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  thumb: {position: 'relative', flexShrink: 0, width: 46, height: 46, borderRadius: 9, overflow: 'hidden'},
  words: {flexGrow: 1, minWidth: 0},
  name: {
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  nameOn: {color: 'var(--color-text-accent)'},
  who: {
    fontSize: 14,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  length: {
    flexShrink: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  beats: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: 'rgba(20, 8, 16, 0.56)',
  },
  beatBar: {
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
    transform: 'scaleY(0.5)',
    animationName: {default: beat, [REDUCED]: 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  beatStill: {animationPlayState: 'paused'},
  beatDelay: (ms: string) => ({animationDelay: ms}),
  heart: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'transparent',
    color: {
      default: 'var(--color-text-secondary)',
      [HOVER]: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    },
    cursor: 'pointer',
    outlineOffset: -3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  heartOn: {color: 'var(--color-icon-accent)'},
  none: {
    margin: 0,
    marginBlockStart: 10,
    fontSize: 16,
    lineHeight: '24px',
    color: 'var(--color-text-secondary)',
  },

  // ---- shelves ----
  shelf: {marginBlockStart: 36},
  shelfTitle: {
    margin: 0,
    marginBlockEnd: 14,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  albums: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [STACK]: 'repeat(6, 160px)'},
    gap: 20,
    overflowX: {default: 'visible', [STACK]: 'auto'},
    scrollbarWidth: 'none',
    marginInline: {default: 0, [STACK]: -32, [PHONE]: -16},
    paddingInline: {default: 0, [STACK]: 32, [PHONE]: 16},
    paddingBlockEnd: 4,
  },
  album: {
    display: 'block',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 16,
    outlineOffset: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  albumArt: {
    aspectRatio: '1',
    overflow: 'hidden',
    borderRadius: 16,
    marginBlockEnd: 10,
    transform: {default: 'none', [HOVER]: {default: 'none', ':hover': 'translateY(-3px)'}},
    transitionProperty: 'transform',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  quad: {display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr'},

  // ---- player ----
  player: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) minmax(0, 560px) minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    gap: {default: 32, [PHONE]: 8},
    height: {default: 84, [PHONE]: 72},
    boxSizing: 'border-box',
    paddingInlineStart: {default: 32, [PHONE]: 16},
    paddingInlineEnd: {default: 32, [PHONE]: 8},
    backgroundColor: 'var(--mu-player)',
  },
  playing: {display: 'flex', alignItems: 'center', gap: 14, minWidth: 0},
  playThumb: {width: 52, height: 52, borderRadius: 10},
  playWords: {minWidth: 0},
  playHeart: {display: {default: 'grid', [PHONE]: 'none'}},
  controls: {display: 'flex', alignItems: 'center', gap: {default: 6, [PHONE]: 0}},
  skip: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  skipBack: {display: {default: 'grid', [PHONE]: 'none'}},
  playBig: {
    width: {default: 48, [PHONE]: 44},
    height: {default: 48, [PHONE]: 44},
    borderRadius: 24,
    backgroundColor: {default: 'var(--color-text-primary)', [PHONE]: 'transparent'},
    color: {default: 'var(--color-background-body)', [PHONE]: 'var(--color-text-primary)'},
    transform: {default: 'none', ':active': 'scale(0.95)'},
  },
  scrub: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 12,
    flexGrow: 1,
    minWidth: 0,
    marginInlineStart: 12,
  },
  volume: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  volumeSlide: {width: 110},
  edge: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: 0,
    display: {default: 'none', [PHONE]: 'block'},
    width: '100%',
    height: 3,
    backgroundColor: 'var(--color-accent)',
    transformOrigin: 'left',
  },
});

// ============= COVERS =============

function Cover({song}: {song: Song}) {
  const [a, b, c] = song.colors;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...stylex.props(s.cover)}>
      <rect width="100" height="100" fill={a} />
      {song.art === 'sun' && (
        <>
          <circle cx="50" cy="48" r="29" fill={b} />
          <path d="M0 52h100v4H0zM0 61h100v5H0z" fill={a} />
          <path d="M0 70c26-10 48-8 100 2v28H0z" fill={c} />
        </>
      )}
      {song.art === 'waves' && (
        <g fill="none" strokeWidth="7">
          <path d="M-10 26q15-14 30 0t30 0 30 0 30 0" stroke={b} />
          <path d="M-10 44q15-14 30 0t30 0 30 0 30 0" stroke={b} opacity="0.75" />
          <path d="M-10 62q15-14 30 0t30 0 30 0 30 0" stroke={c} />
          <path d="M-10 80q15-14 30 0t30 0 30 0 30 0" stroke={b} opacity="0.45" />
        </g>
      )}
      {song.art === 'arch' && (
        <>
          <path d="M14 100V50a36 36 0 0 1 72 0v50z" fill={b} />
          <path d="M28 100V52a22 22 0 0 1 44 0v48z" fill={c} />
          <path d="M41 100V55a9 9 0 0 1 18 0v45z" fill={a} />
        </>
      )}
      {song.art === 'rings' && (
        <g fill="none" strokeWidth="6">
          <circle cx="66" cy="38" r="10" fill={c} stroke="none" />
          <circle cx="66" cy="38" r="20" stroke={b} />
          <circle cx="66" cy="38" r="33" stroke={b} opacity="0.8" />
          <circle cx="66" cy="38" r="46" stroke={b} opacity="0.6" />
          <circle cx="66" cy="38" r="59" stroke={b} opacity="0.4" />
          <circle cx="66" cy="38" r="72" stroke={b} opacity="0.25" />
        </g>
      )}
      {song.art === 'steps' && (
        <>
          <path d="M0 100V76h22V54h22V32h22V10h34v90z" fill={c} />
          <circle cx="26" cy="28" r="14" fill={b} />
        </>
      )}
      {song.art === 'petals' && (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map(turn => (
            <ellipse
              key={turn}
              cx="50"
              cy="26"
              rx="11"
              ry="21"
              fill={b}
              transform={\`rotate(\${turn} 50 50)\`}
            />
          ))}
          <circle cx="50" cy="50" r="12" fill={c} />
        </>
      )}
      {song.art === 'peaks' && (
        <>
          <circle cx="72" cy="26" r="11" fill="#fff" opacity="0.85" />
          <path d="m-10 78 34-46 28 36 16-20 42 40v20H-10z" fill={b} />
          <path d="M-6 100 30 62l22 22 14-12 44 34z" fill={c} />
        </>
      )}
      {song.art === 'eye' && (
        <>
          <path d="M6 50C22 22 78 22 94 50 78 78 22 78 6 50z" fill={b} />
          <circle cx="50" cy="50" r="19" fill={c} />
          <circle cx="50" cy="50" r="8" fill={a} />
        </>
      )}
      {song.art === 'bars' && (
        <>
          <path d="M10 100V46h12v54zM42 100V22h12v78zM74 100V56h12v44z" fill={b} />
          <path d="M26 100V66h12v34zM58 100V40h12v60z" fill={c} />
        </>
      )}
      {song.art === 'moon' && (
        <>
          <circle cx="54" cy="44" r="27" fill={b} />
          <circle cx="66" cy="36" r="23" fill={a} />
          <path d="M0 80c22-12 40-12 58-4s30 6 42 0v24H0z" fill={c} />
        </>
      )}
      {song.art === 'checks' && (
        <>
          <path
            d="M0 0h25v25H0zM50 0h25v25H50zM25 25h25v25H25zM75 25h25v25H75zM0 50h25v25H0zM50 50h25v25H50zM25 75h25v25H25zM75 75h25v25H75z"
            fill={b}
          />
          <circle cx="62.5" cy="37.5" r="25" fill={c} />
        </>
      )}
    </svg>
  );
}

function Glyph({kind}: {kind: 'play' | 'pause' | 'next' | 'back'}) {
  const d = {
    play: 'M6 3.4v13.2a1 1 0 0 0 1.5.86l11-6.6a1 1 0 0 0 0-1.72l-11-6.6A1 1 0 0 0 6 3.4z',
    pause: 'M5 3h3.5v14H5zM11.5 3H15v14h-3.5z',
    next: 'M4 4.3v11.4a.8.8 0 0 0 1.25.66L13 11v5h2.5V4H13v5L5.25 3.64A.8.8 0 0 0 4 4.3z',
    back: 'M16 4.3v11.4a.8.8 0 0 1-1.25.66L7 11v5H4.5V4H7v5l7.75-5.36A.8.8 0 0 1 16 4.3z',
  }[kind];
  return (
    <svg viewBox="0 0 20 20" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Heart({isOn}: {isOn: boolean}) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M12 20.5S3 15.2 3 8.9A4.9 4.9 0 0 1 12 6.2a4.9 4.9 0 0 1 9 2.7c0 6.3-9 11.6-9 11.6z"
        fill={isOn ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Beats({isPlaying}: {isPlaying: boolean}) {
  const still = !isPlaying && s.beatStill;
  return (
    <span aria-hidden="true" {...stylex.props(s.beats)}>
      <span {...stylex.props(s.beatBar, s.beatDelay('-200ms'), still)} />
      <span {...stylex.props(s.beatBar, s.beatDelay('-520ms'), still)} />
      <span {...stylex.props(s.beatBar, s.beatDelay('-760ms'), still)} />
    </span>
  );
}

// ============= PAGE =============

export default function MusicDiscoveryHome() {
  const [spot, setSpot] = useState({x: 0.31, y: 0.44});
  const [isHeld, setIsHeld] = useState(false);
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<string[]>(['porch', 'slow', 'golden', 'letters']);
  const [nowId, setNowId] = useState('porch');
  const [at, setAt] = useState(72);
  const [isPlaying, setIsPlaying] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(() => new Set(['porch', 'golden', 'ferry']));
  const [mixes, setMixes] = useState<Mix[]>(SAVED);
  const [volume, setVolume] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [aspect, setAspect] = useState(1.8);
  const fieldRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{x: number; y: number; moved: boolean} | null>(null);
  const wasDragRef = useRef(false);

  const now = BY_ID[nowId];
  const {songs: mix, reach} = nearest(spot.x, spot.y, aspect);
  const near = new Set(mix.map(song => song.id));
  const mixName = NAMES[third(spot.y)][third(spot.x)];
  const total = Math.round(mix.reduce((sum, song) => sum + song.seconds, 0) / 60);
  const mixKey = mix
    .map(song => song.id)
    .sort()
    .join();
  const isSaved = mixes.some(item => [...item.songs].sort().join() === mixKey);

  const term = query.trim().toLowerCase();
  const found = term ? SONGS.filter(song => \`\${song.title} \${song.artist}\`.toLowerCase().includes(term)) : [];
  const foundIds = new Set(found.map(song => song.id));
  const shown = term ? found : mix;

  const play = (id: string, songs: string[]) => {
    if (id === nowId) {
      setIsPlaying(was => !was);
      setQueue(songs);
      return;
    }
    setQueue(songs);
    setNowId(id);
    setAt(0);
    setIsPlaying(true);
  };
  const skip = (by: number) => {
    const next = queue[(queue.indexOf(nowId) + by + queue.length) % queue.length] ?? queue[0];
    setNowId(next);
    setAt(0);
  };
  const like = (id: string) =>
    setLiked(was => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const watch = new ResizeObserver(() => setAspect(field.clientWidth / field.clientHeight));
    watch.observe(field);
    return () => watch.disconnect();
  }, []);

  const isOver = at >= now.seconds;
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setAt(was => was + 1), 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);
  useEffect(() => {
    if (!isOver) return;
    setNowId(was => queue[(queue.indexOf(was) + 1) % queue.length] ?? queue[0]);
    setAt(0);
  }, [isOver, queue]);

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = fieldRef.current?.getBoundingClientRect();
    if (!box) return;
    setSpot({
      x: clamp((event.clientX - box.left) / box.width),
      y: clamp((event.clientY - box.top) / box.height),
    });
  };
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    startRef.current = {x: event.clientX, y: event.clientY, moved: false};
    wasDragRef.current = false;
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start) return;
    if (!start.moved) {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
      start.moved = true;
      wasDragRef.current = true;
      setQuery('');
      setIsHeld(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    moveTo(event);
  };
  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    startRef.current = null;
    setIsHeld(false);
    if (start && !start.moved && event.target === event.currentTarget) {
      setQuery('');
      moveTo(event);
    }
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = {ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08]}[
      event.key
    ];
    if (!step || event.target !== event.currentTarget) return;
    event.preventDefault();
    setSpot(was => ({x: clamp(was.x + step[0]), y: clamp(was.y + step[1])}));
  };

  const isMixPlaying = isPlaying && near.has(nowId) && queue.join() === mix.map(song => song.id).join();

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <header {...stylex.props(s.top)}>
        <div {...stylex.props(s.brand)}>
          <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.logo)}>
            <rect width="32" height="32" rx="10" fill="var(--color-accent)" />
            <path
              d="M6 16c2.5-9 5-9 7.5 0s5 9 7.5 0 3.5-6 5-3"
              fill="none"
              stroke="var(--color-on-accent)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
          <span {...stylex.props(s.brandWord)}>Wavelength</span>
        </div>
        <div {...stylex.props(s.search)}>
          <TextInput
            label="Search songs and artists"
            isLabelHidden
            size="lg"
            width="100%"
            startIcon={SearchIcon}
            hasClear
            placeholder="Songs and artists"
            value={query}
            onChange={setQuery}
          />
        </div>
        <div {...stylex.props(s.me)}>
          <Avatar name="Ines Moreau" size={36} />
        </div>
      </header>

      <main {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.body)}>
          <div {...stylex.props(s.hero)}>
            <div
              ref={fieldRef}
              role="group"
              tabIndex={0}
              aria-label="Mood map. Use the arrow keys to move from quiet to loud and from new to familiar."
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey}
              {...stylex.props(s.field, isHeld && s.fieldHeld)}>
              {!term && (
                <span
                  style={{
                    left: \`\${spot.x * 100}%\`,
                    top: \`\${spot.y * 100}%\`,
                    width: \`\${(reach * 200) / aspect}%\`,
                    height: \`\${reach * 200}%\`,
                  }}
                  {...stylex.props(s.lens)}
                />
              )}
              {SONGS.map(song => {
                const isNear = term ? foundIds.has(song.id) : near.has(song.id);
                const isOff = Boolean(term) && !isNear;
                return (
                  <button
                    key={song.id}
                    type="button"
                    tabIndex={isNear ? 0 : -1}
                    aria-label={\`Play \${song.title} by \${song.artist}\`}
                    title={song.title}
                    onClick={() => {
                      if (wasDragRef.current) return;
                      play(
                        song.id,
                        isNear ? shown.map(item => item.id) : [song.id, ...mix.map(item => item.id)],
                      );
                    }}
                    style={{left: \`\${song.x * 100}%\`, top: \`\${song.y * 100}%\`}}
                    {...stylex.props(s.pin, isNear && s.pinNear, isOff && s.pinOff)}>
                    <Cover song={song} />
                    {song.id === nowId && <Beats isPlaying={isPlaying} />}
                  </button>
                );
              })}
              <span {...stylex.props(s.axis, s.axisTop)}>New to you</span>
              <span {...stylex.props(s.axis, s.axisBottom)}>Old favorites</span>
              <span {...stylex.props(s.axis, s.axisLeft)}>Quiet</span>
              <span {...stylex.props(s.axis, s.axisRight)}>Loud</span>
            </div>

            <section aria-label={term ? 'Search results' : 'Your mix'} {...stylex.props(s.mix)}>
              <h1 aria-live="polite" {...stylex.props(s.mixTitle)}>
                {term ? \`“\${query.trim()}”\` : mixName}
              </h1>
              {shown.length > 0 && (
                <div {...stylex.props(s.mixLine)}>
                  {!term
                    ? \`\${mix.length} songs, \${total} minutes\`
                    : found.length === 1
                      ? '1 song'
                      : \`\${found.length} songs\`}
                </div>
              )}
              {!term && (
                <div {...stylex.props(s.mixActs)}>
                  <Button
                    label={isMixPlaying ? 'Pause' : 'Play'}
                    size="lg"
                    variant="primary"
                    onClick={() => {
                      if (isMixPlaying) setIsPlaying(false);
                      else if (near.has(nowId)) {
                        setQueue(mix.map(song => song.id));
                        setIsPlaying(true);
                      } else
                        play(
                          mix[0].id,
                          mix.map(song => song.id),
                        );
                    }}
                  />
                  <Button
                    label={isSaved ? 'Saved' : 'Save mix'}
                    size="lg"
                    variant="secondary"
                    icon={<Icon icon={isSaved ? CheckIcon : BookmarkIcon} size="sm" />}
                    onClick={() =>
                      setMixes(was =>
                        isSaved
                          ? was.filter(item => [...item.songs].sort().join() !== mixKey)
                          : [{name: mixName, songs: mix.map(song => song.id)}, ...was],
                      )
                    }
                  />
                </div>
              )}
              {shown.length === 0 ? (
                <p {...stylex.props(s.none)}>
                  Nothing by that name. Try an artist, like Junes, or clear the search and point at a mood.
                </p>
              ) : (
                <ul {...stylex.props(s.list)}>
                  {shown.map(song => {
                    const isNow = song.id === nowId;
                    return (
                      <li key={song.id} {...stylex.props(s.row)}>
                        <button
                          type="button"
                          aria-label={\`\${isNow && isPlaying ? 'Pause' : 'Play'} \${song.title} by \${song.artist}\`}
                          onClick={() =>
                            play(
                              song.id,
                              shown.map(item => item.id),
                            )
                          }
                          {...stylex.props(s.rowMain)}>
                          <span {...stylex.props(s.thumb)}>
                            <Cover song={song} />
                            {isNow && <Beats isPlaying={isPlaying} />}
                          </span>
                          <span {...stylex.props(s.words)}>
                            <div {...stylex.props(s.name, isNow && s.nameOn)}>{song.title}</div>
                            <div {...stylex.props(s.who)}>{song.artist}</div>
                          </span>
                          <span {...stylex.props(s.length)}>{time(song.seconds)}</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={liked.has(song.id)}
                          aria-label={\`Like \${song.title}\`}
                          onClick={() => like(song.id)}
                          {...stylex.props(s.heart, liked.has(song.id) && s.heartOn)}>
                          <Heart isOn={liked.has(song.id)} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <section {...stylex.props(s.shelf)}>
            <h2 {...stylex.props(s.shelfTitle)}>Your mixes</h2>
            <div {...stylex.props(s.albums)}>
              {mixes.slice(0, 6).map(item => (
                <button
                  key={item.songs.join()}
                  type="button"
                  aria-label={\`Play \${item.name}\`}
                  onClick={() => play(item.songs[0], item.songs)}
                  {...stylex.props(s.album)}>
                  <div {...stylex.props(s.albumArt, s.quad)}>
                    {item.songs.slice(0, 4).map(id => (
                      <Cover key={id} song={BY_ID[id]} />
                    ))}
                  </div>
                  <div {...stylex.props(s.name)}>{item.name}</div>
                  <div {...stylex.props(s.who)}>{item.songs.length} songs</div>
                </button>
              ))}
            </div>
          </section>

          <section {...stylex.props(s.shelf)}>
            <h2 {...stylex.props(s.shelfTitle)}>New this week</h2>
            <div {...stylex.props(s.albums)}>
              {ALBUMS.map(album => (
                <button
                  key={album.title}
                  type="button"
                  aria-label={\`Play \${album.title} by \${album.artist}\`}
                  onClick={() =>
                    play(
                      album.lead,
                      ALBUMS.map(item => item.lead),
                    )
                  }
                  {...stylex.props(s.album)}>
                  <div {...stylex.props(s.albumArt)}>
                    <Cover song={BY_ID[album.lead]} />
                  </div>
                  <div {...stylex.props(s.name)}>{album.title}</div>
                  <div {...stylex.props(s.who)}>{album.artist}</div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer aria-label="Player" {...stylex.props(s.player)}>
        <span
          aria-hidden="true"
          style={{transform: \`scaleX(\${at / now.seconds})\`}}
          {...stylex.props(s.edge)}
        />
        <div {...stylex.props(s.playing)}>
          <span {...stylex.props(s.thumb, s.playThumb)}>
            <Cover song={now} />
          </span>
          <div {...stylex.props(s.playWords)}>
            <div {...stylex.props(s.name)}>{now.title}</div>
            <div {...stylex.props(s.who)}>{now.artist}</div>
          </div>
          <button
            type="button"
            aria-pressed={liked.has(now.id)}
            aria-label={\`Like \${now.title}\`}
            onClick={() => like(now.id)}
            {...stylex.props(s.heart, s.playHeart, liked.has(now.id) && s.heartOn)}>
            <Heart isOn={liked.has(now.id)} />
          </button>
        </div>
        <div {...stylex.props(s.controls)}>
          <button
            type="button"
            aria-label="Previous song"
            onClick={() => (at > 3 ? setAt(0) : skip(-1))}
            {...stylex.props(s.skip, s.skipBack)}>
            <Glyph kind="back" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={() => setIsPlaying(was => !was)}
            {...stylex.props(s.skip, s.playBig)}>
            <Glyph kind={isPlaying ? 'pause' : 'play'} />
          </button>
          <button type="button" aria-label="Next song" onClick={() => skip(1)} {...stylex.props(s.skip)}>
            <Glyph kind="next" />
          </button>
          <div {...stylex.props(s.scrub)}>
            <span {...stylex.props(s.length)}>{time(at)}</span>
            <Slider
              label="Position in song"
              isLabelHidden
              valueDisplay="none"
              width="100%"
              min={0}
              max={now.seconds}
              value={at}
              formatValue={time}
              onChange={(value: number) => setAt(Math.min(value, now.seconds - 1))}
            />
            <span {...stylex.props(s.length)}>{time(now.seconds)}</span>
          </div>
        </div>
        <div {...stylex.props(s.volume)}>
          <IconButton
            label={isMuted ? 'Turn sound on' : 'Mute'}
            variant="ghost"
            icon={<Icon icon={isMuted ? VolumeXIcon : Volume2Icon} size="sm" />}
            onClick={() => setIsMuted(was => !was)}
          />
          <div {...stylex.props(s.volumeSlide)}>
            <Slider
              label="Volume"
              isLabelHidden
              valueDisplay="none"
              width="100%"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(value: number) => {
                setVolume(value);
                setIsMuted(value === 0);
              }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
`;export{e as default};