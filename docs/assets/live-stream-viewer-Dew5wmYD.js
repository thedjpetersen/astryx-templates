var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slipstream — watch one live show with a few thousand other people.
 *
 * Frame: header 56 | stage and channel (fill) | chat 360.
 * One clock tick per second runs the show: songs, overtakes on the encore
 * board, viewers, uptime, poll votes and new chat lines all come from it, and
 * the stage, the full board and chat stay in step.
 *
 * Responsive contract:
 *   >=1024px  chat beside the stage; theater mode hides header and channel info
 *   <1024px   stage on top, then Chat and Encore tabs; the page itself never
 *             scrolls, so the composer stays above the keyboard
 *   <768px    the encore board leaves the stage (it is in the Encore tab)
 *
 * The stage is a dark surface in both color schemes; everything else flips.
 * Fixture policy: scripted chat and votes, bundled photographs with a slow
 * camera push standing in for the video.
 */

import {memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  ArrowDownIcon,
  BellIcon,
  BellRingIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  GiftIcon,
  HeartIcon,
  MaximizeIcon,
  PauseIcon,
  PinIcon,
  PlayIcon,
  RectangleHorizontalIcon,
  ScissorsIcon,
  SendHorizontalIcon,
  SettingsIcon,
  ShieldIcon,
  SmileIcon,
  StarIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';

// ============= DATA =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const CHANNEL = {
  name: 'lowlantern',
  title: 'Encore night at the Foundry',
  followers: 412_300,
};

/** What the main camera sees. */
const STAGE_PHOTO = photo('catalog/media-concert-stage.webp');

interface Request {
  id: string;
  name: string;
  from: string;
  color: string;
}

/** Songs people want back for the encore, in the order they stand now. */
const REQUESTS: Request[] = [
  {id: 'paper', name: 'Paper Lanterns', from: 'First Light, 2019', color: '#FF7A59'},
  {id: 'river', name: 'River in the Wires', from: 'Copper, 2023', color: '#46B7FF'},
  {id: 'matches', name: 'Matches', from: 'New tonight', color: '#FFC247'},
  {id: 'mercy', name: 'Mercy Street Bus', from: 'First Light, 2019', color: '#8FE388'},
  {id: 'harbor', name: 'Harbor Song', from: 'Copper, 2023', color: '#C58BFF'},
  {id: 'kitchen', name: 'Kitchen Waltz', from: 'Demos, 2017', color: '#FF86C0'},
];
const REQUEST_BY_ID = new Map(REQUESTS.map(r => [r.id, r]));

const SONGS = 20;
const SONG_SECONDS = 214;
const START_TICK = 14 * SONG_SECONDS + 71;
const UPTIME_AT_START = 1 * 3600 + 12 * 60 + 18;
const songAt = (tick: number) => Math.min(SONGS, Math.floor(tick / SONG_SECONDS) + 1);

/** Overtakes: at this second, the song in this place (0-based) gains one. */
const OVERTAKES: Array<{at: number; from: number}> = [
  {at: START_TICK + 12, from: 4},
  {at: START_TICK + 22, from: 2},
  {at: START_TICK + 41, from: 5},
  {at: START_TICK + 58, from: 1},
  {at: START_TICK + 76, from: 3},
  {at: START_TICK + 101, from: 1},
  {at: START_TICK + 109, from: 1},
];

function orderAt(tick: number): string[] {
  const order = REQUESTS.map(r => r.id);
  for (const move of OVERTAKES) {
    if (move.at > tick) break;
    [order[move.from - 1], order[move.from]] = [order[move.from], order[move.from - 1]];
  }
  return order;
}
/** Votes behind the song in first place. */
const behindAt = (place: number, tick: number) => {
  const base = [0, 38, 91, 214, 296, 540][place];
  return base === 0 ? 0 : Math.max(4, Math.round(base + Math.sin(tick / 5 + place * 2) * 14));
};

type EmoteId = 'fire' | 'more' | 'wow' | 'sleep' | 'note' | 'love';
type Role = 'mod' | 'sub' | 'host';

interface ChatLine {
  id: string;
  user: string;
  hue: number;
  role?: Role;
  text: string;
  /** Highlighted lines, such as a gift of subscriptions. */
  kind?: 'gift' | 'mine';
}

const line = (user: string, hue: number, text: string, role?: Role): Omit<ChatLine, 'id'> => ({user, hue, text, role});

const HISTORY: Array<Omit<ChatLine, 'id'>> = [
  line('late_tempo_lou', 1, 'sound is great tonight, whatever you changed'),
  line('nolan_v', 0, 'who else is here from the first set'),
  line('ada_loops', 4, 'me! have not sat down since', 'sub'),
  line('marsbar91', 3, 'first time watching this, is it always this warm looking'),
  line('housekeeper', 0, 'Welcome! Yes, they only own amber bulbs.', 'mod'),
  line('marsbar91', 3, 'fair enough :love:'),
  line('pixelmarge', 3, 'evening everyone, did I miss the start'),
  line('drum_tech_dan', 1, 'you missed the start, a broken string and a restart'),
  line('hollybytes', 4, 'she tuned it without stopping the song :wow:', 'sub'),
  line('housekeeper', 0, 'Reminder: no phones in the front row if you are here in person.', 'mod'),
  line('tunnelvision', 2, 'Matches went from last to third in one chorus'),
  line('quietgerald', 5, 'I came here to fall asleep and now I am dancing in socks', 'sub'),
  {...line('mossandmilk', 3, 'gifted 5 subscriptions'), kind: 'gift'},
  line('hollybytes', 4, 'thank you moss :love:', 'sub'),
  line('ferrofluid', 1, 'that bass is coming through the floor of my flat'),
  line('lowlantern', 2, 'I can hear you all typing', 'host'),
  line('drum_tech_dan', 1, ':more: :more:'),
];

const SCRIPT: Array<Omit<ChatLine, 'id'>> = [
  line('ferrofluid', 1, 'paper lanterns paper lanterns paper lanterns'),
  line('nolan_v', 0, 'Paper Lanterns has been first all night, it has to slip'),
  line('hollybytes', 4, ':fire: :fire: :fire:', 'sub'),
  line('tunnelvision', 2, 'they have never played Matches twice in a night'),
  line('pixelmarge', 3, 'what is the little number in the corner?'),
  line('housekeeper', 0, 'How loud it is on stage. Good question!', 'mod'),
  line('quietgerald', 5, 'my cat is watching this', 'sub'),
  line('marsbar91', 3, 'YESSS'),
  line('drum_tech_dan', 1, 'told you. TOLD YOU. :note:'),
  line('ada_loops', 4, 'that harmony, I have to lie down :wow:', 'sub'),
  line('nolan_v', 0, 'someone clip that please'),
  line('lowlantern', 2, 'one more', 'host'),
  line('mossandmilk', 3, 'one more she says, so calm', 'sub'),
  line('tunnelvision', 2, 'Paper Lanterns only leads by a handful now'),
  line('marsbar91', 3, ':fire: go go go'),
  line('late_tempo_lou', 1, 'just got home, what song are we on'),
  line('hollybytes', 4, 'late but not too late :love:', 'sub'),
  line('ferrofluid', 1, 'if they end on the waltz I will cry'),
  line('ada_loops', 4, 'nobody clap yet', 'sub'),
  line('quietgerald', 5, 'cat has left. cat prefers the early records', 'sub'),
];

const POLL = {
  question: 'What should they end on?',
  seconds: 95,
  options: [
    {id: 'matches', label: 'Matches', votes: 3120},
    {id: 'paper', label: 'Paper Lanterns', votes: 1984},
    {id: 'river', label: 'River in the Wires', votes: 871},
  ],
};

type ReactionId = 'fire' | 'love' | 'more' | 'wow';
const REACTIONS: Array<{id: ReactionId; label: string}> = [
  {id: 'fire', label: 'Fire'},
  {id: 'love', label: 'Love'},
  {id: 'more', label: 'One more'},
  {id: 'wow', label: 'Wow'},
];

interface Clip {
  id: string;
  title: string;
  by: string;
  views: number;
  seconds: number;
  src: string;
  /** Where the camera looks, and how close it is. */
  focus: string;
  zoom: number;
}
const CLIPS: Clip[] = [
  {id: 'k1', title: 'Soundcheck to three hundred empty seats', by: 'tunnelvision', views: 9410, seconds: 28, src: photo('catalog/scene-vintage-cinema.webp'), focus: '50% 40%', zoom: 1},
  {id: 'k2', title: 'What they said when the mics were on', by: 'hollybytes', views: 6022, seconds: 41, src: photo('catalog/life-podcast-studio.webp'), focus: '40% 40%', zoom: 1},
  {id: 'k3', title: 'She types a new last verse mid-song', by: 'quietgerald', views: 18_730, seconds: 16, src: photo('catalog/ecom-keyboard.webp'), focus: '45% 50%', zoom: 1.1},
];

const QUALITIES = ['1440p60', '1080p60', '720p60', 'Audio only'];

const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const rest = String(Math.floor(seconds % 60)).padStart(2, '0');
  return h > 0 ? \`\${h}:\${String(m).padStart(2, '0')}:\${rest}\` : \`\${m}:\${rest}\`;
};
const viewersAt = (tick: number) => 12_847 + Math.round(Math.sin(tick / 7) * 90 + Math.sin(tick / 2.3) * 24 + (tick - START_TICK) * 2.6);

// ============= STYLES =============

/** Stage amber. Chat name colors pass 4.5:1 on both schemes. */
const BRAND_VARS = {
  '--sl-ink': 'light-dark(#8A4A00, #FFC247)',
  '--sl-fill': 'light-dark(#FFC247, #FFC247)',
  '--sl-on': '#2B1700',
  '--sl-soft': 'light-dark(#FDF1DC, #35291A)',
  '--sl-live': 'light-dark(#D3142F, #FF5468)',
  '--sl-n0': 'light-dark(#0B6B3A, #6FDB9B)',
  '--sl-n1': 'light-dark(#A8470A, #FFAE73)',
  '--sl-n2': 'light-dark(#0B6670, #6FD6E0)',
  '--sl-n3': 'light-dark(#1F5FBF, #8CBCFF)',
  '--sl-n4': 'light-dark(#A0247A, #FF9ADB)',
  '--sl-n5': 'light-dark(#6B3FC4, #C3A6FF)',
} as CSSProperties;

const NARROW = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const STAGE_RING = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};

/** The slow push of a camera on a track. */
const push = stylex.keyframes({
  '0%': {transform: 'scale(1.02) translate(0, 0)'},
  '50%': {transform: 'scale(1.1) translate(-1%, 1.4%)'},
  '100%': {transform: 'scale(1.02) translate(0, 0)'},
});
const glow = stylex.keyframes({'0%': {opacity: 0.15}, '40%': {opacity: 0.55}, '70%': {opacity: 0.3}, '100%': {opacity: 0.15}});
const rise = stylex.keyframes({
  '0%': {transform: 'translate(0, 0) scale(0.4)', opacity: 0},
  '15%': {transform: 'translate(-6px, -34px) scale(1.15)', opacity: 1},
  '100%': {transform: 'translate(18px, -260px) scale(0.9)', opacity: 0},
});
const pulse = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.35}, '100%': {opacity: 1}});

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
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},

  header: {display: 'flex', alignItems: 'center', gap: 16, height: 56, flexShrink: 0, paddingInline: {default: 20, [PHONE]: 12}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 800, fontSize: '1.125rem', letterSpacing: '-0.03em'},
  brandMark: {display: 'block', width: 30, height: 30},
  headerFacts: {display: 'flex', alignItems: 'center', gap: 16, marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  fact: {display: 'inline-flex', alignItems: 'center', gap: 6},
  liveInk: {display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--sl-live)', fontWeight: 700},
  liveDot: {width: 8, height: 8, borderRadius: 4, backgroundColor: 'currentColor', animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1.8s', animationIterationCount: 'infinite'},

  body: {display: 'flex', flexDirection: {default: 'row', [NARROW]: 'column'}, flexGrow: 1, minHeight: 0},
  main: {flexGrow: {default: 1, [NARROW]: 0}, flexShrink: {default: 1, [NARROW]: 0}, minWidth: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}},
  mainTheater: {display: 'flex', flexDirection: 'column', overflowY: 'hidden', backgroundColor: '#05070A'},

  // ---- stage ----
  stage: {
    position: 'relative',
    width: '100%',
    aspectRatio: '16 / 9',
    maxHeight: {default: 'calc(100dvh - 190px)', [NARROW]: '46dvh'},
    overflow: 'hidden',
    backgroundColor: '#120903',
    color: '#FFFFFF',
    colorScheme: 'dark',
    userSelect: 'none',
  },
  stageTheater: {flexGrow: 1, aspectRatio: 'auto', maxHeight: 'none'},
  picture: {position: 'absolute', inset: 0, overflow: 'hidden'},
  picturePhoto: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 58%'},
  camera: {animationName: {default: push, [CALM]: 'none'}, animationDuration: '38s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  lights: {
    position: 'absolute',
    inset: 0,
    backgroundImage: 'radial-gradient(60% 70% at 50% 8%, rgba(255, 178, 74, 0.5), rgba(255, 140, 40, 0))',
    mixBlendMode: 'screen',
    opacity: 0.3,
    animationName: {default: glow, [CALM]: 'none'},
    animationDuration: '6.5s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  halted: {animationPlayState: 'paused'},

  chips: {position: 'absolute', top: 16, insetInlineStart: 16, display: 'flex', alignItems: 'center', gap: 8},
  liveChip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInline: 10, borderRadius: 6, backgroundColor: '#D3142F', fontSize: '0.8125rem', fontWeight: 700},
  glassChip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInline: 10, borderRadius: 6, backgroundColor: 'rgba(10, 6, 3, 0.78)', fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tower: {position: 'absolute', top: 54, insetInlineStart: 16, width: 236, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(10, 6, 3, 0.8)', display: {default: 'block', [PHONE]: 'none'}},
  towerHead: {display: 'flex', justifyContent: 'space-between', paddingInline: 10, lineHeight: '30px', fontSize: '0.8125rem', fontWeight: 700, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'rgba(255, 255, 255, 0.16)', fontVariantNumeric: 'tabular-nums'},
  towerList: {position: 'relative', height: 6 * 26},
  towerRow: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'grid',
    gridTemplateColumns: '12px 4px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 8,
    height: 26,
    paddingInline: 10,
    fontSize: '0.8125rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    transitionProperty: 'transform',
    transitionDuration: {default: '500ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.1, 1)',
  },
  towerRowOn: {backgroundColor: 'rgba(255, 194, 71, 0.24)'},
  towerAt: (y: number) => ({transform: \`translateY(\${y}px)\`}),
  teamBar: {height: 14, borderRadius: 2},
  tint: (color: string) => ({backgroundColor: color}),
  gap: {textAlign: 'end', fontWeight: 500, color: 'rgba(255, 255, 255, 0.84)'},
  lapChip: {position: 'absolute', top: 16, insetInlineEnd: 16, display: {default: 'none', [PHONE]: 'inline-flex'}},
  speed: {position: 'absolute', insetInlineEnd: 20, bottom: 68, width: 132, display: {default: 'block', [PHONE]: 'none'}},

  stageBar: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    gap: {default: 4, [PHONE]: 0},
    paddingInline: {default: 12, [PHONE]: 4},
    paddingBottom: {default: 8, [PHONE]: 2},
    paddingTop: 40,
    backgroundImage: 'linear-gradient(to top, rgba(8, 4, 2, 0.92), rgba(8, 4, 2, 0))',
  },
  stageButton: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.16)'},
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: STAGE_RING,
  },
  stageText: {display: 'inline-flex', width: 'auto', alignItems: 'center', gap: 8, paddingInline: 12, fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 600},
  stageOn: {backgroundColor: {default: 'rgba(255, 255, 255, 0.2)', ':hover': 'rgba(255, 255, 255, 0.28)'}},
  offPhone: {display: {default: 'grid', [NARROW]: 'none'}},
  words: {display: {default: 'inline', [PHONE]: 'none'}},
  pausedNote: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backgroundColor: 'rgba(4, 6, 10, 0.55)', borderWidth: 0, color: '#FFFFFF', cursor: 'pointer', fontFamily: 'var(--font-family-body)', fontSize: '1rem', fontWeight: 600, outline: STAGE_RING, outlineOffset: -4},
  pausedInner: {display: 'flex', alignItems: 'center', gap: 10, height: 48, paddingInline: 22, borderRadius: 24, backgroundColor: '#FFFFFF', color: '#0B0E13'},
  floaters: {position: 'absolute', insetInlineEnd: 28, bottom: 70, width: 160, height: 1, pointerEvents: 'none'},
  floater: {position: 'absolute', bottom: 0, width: 34, height: 34, animationName: rise, animationDuration: '2.4s', animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(0.2, 0.6, 0.4, 1)'},
  floaterAt: (x: number, delay: number) => ({left: x, animationDelay: \`\${delay}s\`}),

  // ---- channel ----
  channel: {display: 'flex', alignItems: 'center', flexWrap: {default: 'wrap', [PHONE]: 'nowrap'}, columnGap: 14, rowGap: 12, paddingInline: {default: 20, [PHONE]: 12}, paddingTop: {default: 16, [PHONE]: 10}, paddingBottom: {default: 16, [PHONE]: 6}},
  face: {position: 'relative', width: {default: 56, [PHONE]: 40}, height: {default: 56, [PHONE]: 40}, flexShrink: 0, borderRadius: 'var(--radius-full)', boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--sl-live)', overflow: 'hidden'},
  facePhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: '40% 30%', transform: 'scale(1.5)', transformOrigin: '40% 30%'},
  channelTitle: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.25rem', [PHONE]: '1rem'}, lineHeight: {default: '26px', [PHONE]: '20px'}, fontWeight: 700, letterSpacing: '-0.02em'},
  channelActions: {display: 'flex', alignItems: 'center', gap: 8},
  brandButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingInline: 18,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--sl-fill)',
    color: 'var(--sl-on)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 700,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.05)'},
  },
  brandButtonOn: {backgroundColor: 'var(--sl-soft)', color: 'var(--sl-ink)'},
  reactions: {display: 'flex', alignItems: 'center', gap: 6},
  reaction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingInlineStart: 8,
    paddingInlineEnd: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    transform: {default: 'none', ':active': 'scale(0.94)'},
  },
  emote: {display: 'inline-block', width: 24, height: 24, verticalAlign: 'middle', flexShrink: 0},
  emoteChat: {width: 22, height: 22, marginInline: 1, marginBlock: -3},

  // ---- encore section ----
  encore: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', '@media (max-width: 1279px)': 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 24, paddingInline: {default: 20, [PHONE]: 12}, paddingBottom: 32, paddingTop: 8},
  h2: {margin: 0, marginBottom: 8, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 700},
  standing: {display: 'grid', gridTemplateColumns: '24px 4px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 44, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  goal: {marginTop: 20},
  goalTrack: {height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 8, backgroundColor: 'var(--color-background-muted)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  goalFill: {height: '100%', borderRadius: 5, backgroundColor: 'var(--sl-fill)', transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '400ms', [CALM]: '0ms'}},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),
  spread: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  clip: {display: 'grid', gridTemplateColumns: '128px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', marginBottom: 12},
  clipArt: {position: 'relative', aspectRatio: '16 / 9', borderRadius: 'var(--radius-inner)', overflow: 'hidden', backgroundColor: '#120903'},
  clipPhoto: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  clipLength: {position: 'absolute', insetInlineEnd: 6, bottom: 6, paddingInline: 5, borderRadius: 4, backgroundColor: 'rgba(4, 6, 10, 0.84)', color: '#FFFFFF', fontSize: '0.75rem', lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- chat ----
  side: {display: 'flex', flexDirection: 'column', width: {default: 360, [NARROW]: '100%'}, flexShrink: {default: 0, [NARROW]: 1}, flexGrow: {default: 0, [NARROW]: 1}, minHeight: 0, borderInlineStartWidth: {default: 1, [NARROW]: 0}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  sideTabs: {flexShrink: 0, paddingInline: 4, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  sideScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingTop: 12},
  chat: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0},
  pinned: {display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr)', columnGap: 10, flexShrink: 0, paddingInline: 16, paddingBlock: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: '0.8125rem', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  poll: {flexShrink: 0, margin: 12, marginBottom: 4, padding: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--sl-soft)'},
  pollHead: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px', fontWeight: 700, textAlign: 'start', cursor: 'pointer', outline: RING, borderRadius: 6},
  option: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    height: 36,
    marginTop: 6,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 500,
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: RING,
  },
  optionMine: {boxShadow: 'inset 0 0 0 2px var(--sl-ink)', fontWeight: 700},
  optionFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--sl-fill)', opacity: 0.34, transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '500ms', [CALM]: '0ms'}},
  above: {position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6},
  lines: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', paddingBlock: 8},
  // Short chats sit at the bottom, next to the composer.
  linesInner: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: '100%'},
  line: {paddingInline: 16, paddingBlock: 4, lineHeight: '21px', overflowWrap: 'anywhere', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  lineGift: {marginBlock: 4, paddingBlock: 8, backgroundColor: {default: 'var(--sl-soft)', ':hover': 'var(--sl-soft)'}, borderInlineStartWidth: 3, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--sl-ink)', paddingInlineStart: 13},
  badge: {display: 'inline-grid', placeItems: 'center', width: 18, height: 18, marginInlineEnd: 5, borderRadius: 4, marginTop: -3, verticalAlign: 'middle', color: '#FFFFFF'},
  badgeMod: {backgroundColor: '#0B7A43'},
  badgeSub: {backgroundColor: '#6B3FC4'},
  badgeHost: {backgroundColor: '#D3142F'},
  name: {fontWeight: 700},
  ink: (hue: number) => ({color: \`var(--sl-n\${hue})\`}),
  jump: {position: 'absolute', insetInline: 0, bottom: 76, display: 'flex', justifyContent: 'center', pointerEvents: 'none'},
  jumpButton: {pointerEvents: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, paddingInline: 16, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)', fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},
  composer: {display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, paddingInline: 12, paddingTop: 8, paddingBottom: 'max(12px, env(safe-area-inset-bottom))'},
  emoteGrid: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4},
  emotePick: {display: 'grid', justifyItems: 'center', gap: 4, padding: 10, borderWidth: 0, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: '0.75rem', cursor: 'pointer', outline: RING},
});

// ============= DRAWINGS =============

/** Channel emotes: small drawn faces and flags, used in chat and on the stage. */
function Emote({id, xstyle}: {id: EmoteId; xstyle?: stylex.StyleXStyles}) {
  const art: Record<EmoteId, ReactNode> = {
    fire: (
      <>
        <path d="M12 1.5C15.5 6 19.5 9.5 19.5 14.5a7.5 7.5 0 0 1-15 0C4.5 10 9 8 12 1.5Z" fill="#FF6B2C" />
        <path d="M12 9c2 2.6 4 4.2 4 7a4 4 0 0 1-8 0c0-2.6 2.4-4 4-7Z" fill="#FFD84A" />
      </>
    ),
    more: (
      <>
        <rect x="1.5" y="4" width="21" height="16" rx="8" fill="#8A3FD1" />
        <text x="12" y="16.4" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="900" letterSpacing="-0.4" fontFamily="var(--font-family-heading)">
          +1
        </text>
      </>
    ),
    wow: (
      <>
        <circle cx="12" cy="12" r="10.5" fill="#FFCB3D" />
        <circle cx="8" cy="10" r="2.9" fill="#FFFFFF" />
        <circle cx="16" cy="10" r="2.9" fill="#FFFFFF" />
        <circle cx="8" cy="10" r="1.1" fill="#2B1A00" />
        <circle cx="16" cy="10" r="1.1" fill="#2B1A00" />
        <ellipse cx="12" cy="17" rx="2.6" ry="3" fill="#2B1A00" />
      </>
    ),
    sleep: (
      <>
        <circle cx="12" cy="13" r="9.5" fill="#8FB7FF" />
        <path d="M6 12.5c1 1.2 3 1.2 4 0M14 12.5c1 1.2 3 1.2 4 0" stroke="#12305F" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        <path d="M17 1.5h5l-5 5h5" stroke="#4778D9" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    note: (
      <>
        <path d="M8.5 18V5.2L19.500 2.800v12.500" fill="none" stroke="#0F8F86" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M8.5 5.200 19.500 2.800v4L8.500 9.200Z" fill="#0F8F86" />
        <ellipse cx="6" cy="18.500" rx="4" ry="3.200" fill="#0F8F86" />
        <ellipse cx="17" cy="16" rx="4" ry="3.200" fill="#0F8F86" />
      </>
    ),
    love: <path d="M12 21.5C5 16.5 1.5 12.7 1.5 8.3A5.6 5.6 0 0 1 12 5.6a5.6 5.6 0 0 1 10.5 2.7c0 4.4-3.5 8.2-10.5 13.2Z" fill="#F0386B" />,
  };
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={id} {...stylex.props(s.emote, xstyle)}>
      {art[id]}
    </svg>
  );
}
const EMOTE_IDS: EmoteId[] = ['fire', 'more', 'wow', 'sleep', 'note', 'love'];

/** The broadcast picture. Pausing holds the camera and the lights. */
const StagePicture = memo(function StagePicture({isRunning}: {isRunning: boolean}) {
  const hold = !isRunning && s.halted;
  return (
    <div {...stylex.props(s.picture)}>
      <img src={STAGE_PHOTO} alt="A four-piece band playing under amber stage lights in an old brick hall, seen over the heads of the crowd" decoding="async" draggable={false} {...stylex.props(s.picturePhoto, s.camera, hold)} />
      <span aria-hidden="true" {...stylex.props(s.lights, hold)} />
    </div>
  );
});

function BandFace() {
  return <img src={photo('catalog/media-portrait-author.webp')} alt="Theo Marsh of Low Lantern" decoding="async" draggable={false} {...stylex.props(s.facePhoto)} />;
}

function SlipstreamMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <rect width="30" height="30" rx="8" fill="#FFC247" />
      <path d="M6 19.5h9l3-9h6M9.5 14.5h4.5" stroke="#2B1700" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function SoundDial({tick}: {tick: number}) {
  const level = 98 + Math.round(Math.sin(tick / 2) * 3 + Math.sin(tick / 5) * 4);
  const share = (level - 60) / 60;
  const arc = 2 * Math.PI * 46 * 0.75;
  return (
    <div {...stylex.props(s.speed)}>
      <svg viewBox="0 0 120 120" role="img" aria-label={\`\${level} decibels on stage\`} width="100%">
        <circle cx="60" cy="60" r="56" fill="#0A0603" fillOpacity="0.76" />
        <g transform="rotate(135 60 60)" fill="none" strokeWidth="8" strokeLinecap="round">
          <circle cx="60" cy="60" r="46" stroke="#FFFFFF" strokeOpacity="0.2" strokeDasharray={\`\${arc} 400\`} />
          <circle cx="60" cy="60" r="46" stroke="#FFC247" strokeDasharray={\`\${arc * share} 400\`} />
        </g>
        <text x="60" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="26" fontWeight="700" fontFamily="var(--font-family-heading)" style={{fontVariantNumeric: 'tabular-nums'}}>
          {level}
        </text>
        <text x="60" y="82" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.8" fontSize="12" fontFamily="var(--font-family-body)">
          dB
        </text>
      </svg>
    </div>
  );
}

// ============= CHAT =============

function rich(text: string): ReactNode {
  return text.split(/(:[a-z]+:)/).map((part, i) => {
    const id = part.slice(1, -1) as EmoteId;
    return part.startsWith(':') && EMOTE_IDS.includes(id) ? <Emote key={i} id={id} xstyle={s.emoteChat} /> : part;
  });
}

const ROLE_META = {
  mod: {icon: ShieldIcon, label: 'Moderator', style: s.badgeMod},
  sub: {icon: StarIcon, label: 'Subscriber', style: s.badgeSub},
  host: {icon: PlayIcon, label: 'Streamer', style: s.badgeHost},
};

const ChatRow = memo(function ChatRow({entry}: {entry: ChatLine}) {
  const role = entry.role ? ROLE_META[entry.role] : null;
  return (
    <div {...stylex.props(s.line, entry.kind === 'gift' && s.lineGift)}>
      {role && (
        <span title={role.label} {...stylex.props(s.badge, role.style)}>
          <Icon icon={role.icon} size="xsm" color="inherit" fill="currentColor" label={role.label} />
        </span>
      )}
      <span {...stylex.props(s.name, s.ink(entry.hue))}>{entry.user}</span> {rich(entry.text)}
    </div>
  );
});

interface ChatProps {
  lines: ChatLine[];
  tick: number;
  myVote: string | null;
  onVote: (id: string) => void;
  onSend: (text: string) => void;
}

function Chat({lines, tick, myVote, onVote, onSend}: ChatProps) {
  const box = useRef<HTMLDivElement>(null);
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const [isPinned, setIsPinned] = useState(true);
  const [seen, setSeen] = useState(lines.length);
  const [draft, setDraft] = useState('');
  const [isPollOpen, setIsPollOpen] = useState(true);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (el && isPinned) el.scrollTop = el.scrollHeight;
  }, [lines, isPinned, isPollOpen]);

  const elapsed = tick - START_TICK;
  const left = Math.max(0, POLL.seconds - elapsed);
  const counts = POLL.options.map((o, i) => o.votes + Math.floor(Math.min(elapsed, POLL.seconds) * [6.1, 3.2, 1.4][i]) + (myVote === o.id ? 1 : 0));
  const total = counts.reduce((a, b) => a + b, 0);
  const best = Math.max(...counts);

  const send = () => {
    if (!draft.trim()) return;
    onSend(draft.trim());
    setDraft('');
    setIsPinned(true);
  };

  return (
    <div {...stylex.props(s.chat)}>
      <div {...stylex.props(s.pinned)}>
        <Icon icon={PinIcon} size="sm" color="inherit" />
        <span>
          <span {...stylex.props(s.strong)}>housekeeper</span> Votes close after song 20.
        </span>
      </div>
      <div {...stylex.props(s.poll)}>
        <button type="button" aria-expanded={isPollOpen} onClick={() => setIsPollOpen(v => !v)} {...stylex.props(s.pollHead)}>
          <span {...stylex.props(s.grow)}>{POLL.question}</span>
          <span {...stylex.props(s.secondary, s.tabular)} style={{fontWeight: 500}}>
            {left > 0 ? \`\${clock(left)} left\` : 'Closed'}
          </span>
          <Icon icon={isPollOpen ? ChevronUpIcon : ChevronDownIcon} size="sm" color="inherit" />
        </button>
        {isPollOpen && (
          <>
            {POLL.options.map((o, i) => {
              const share = counts[i] / total;
              const isMine = myVote === o.id;
              return (
                <button key={o.id} type="button" disabled={left === 0} aria-pressed={isMine} onClick={() => {
                    onVote(o.id);
                    // On small screens the poll makes room for chat once you voted.
                    if (isNarrow) setIsPollOpen(false);
                  }} {...stylex.props(s.option, isMine && s.optionMine)}>
                  <span aria-hidden="true" {...stylex.props(s.optionFill, s.scaled(share))} />
                  <span {...stylex.props(s.above)}>
                    {o.label}
                    {(isMine || (left === 0 && counts[i] === best)) && <Icon icon={CheckIcon} size="sm" color="inherit" label={isMine ? 'Your vote' : 'Winner'} />}
                  </span>
                  <span {...stylex.props(s.above, s.tabular)}>{Math.round(share * 100)}%</span>
                </button>
              );
            })}
            <div {...stylex.props(s.secondary, s.tabular)} style={{marginTop: 8, fontSize: '0.8125rem'}}>
              {total.toLocaleString('en-US')} votes
            </div>
          </>
        )}
      </div>

      <div
        ref={box}
        role="log"
        aria-label="Chat"
        tabIndex={0}
        onScroll={event => {
          const el = event.currentTarget;
          const isAtEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          if (isAtEnd !== isPinned) {
            setIsPinned(isAtEnd);
            setSeen(lines.length);
          }
        }}
        {...stylex.props(s.lines)}>
        <div {...stylex.props(s.linesInner)}>
          {lines.map(entry => (
            <ChatRow key={entry.id} entry={entry} />
          ))}
        </div>
      </div>
      {!isPinned && (
        <div {...stylex.props(s.jump)}>
          <button type="button" onClick={() => setIsPinned(true)} {...stylex.props(s.jumpButton)}>
            <Icon icon={ArrowDownIcon} size="sm" color="inherit" />
            {lines.length > seen ? \`\${lines.length - seen} new messages\` : 'Back to live chat'}
          </button>
        </div>
      )}

      <div {...stylex.props(s.composer)}>
        <div {...stylex.props(s.grow)}>
          <TextInput label="Say something" isLabelHidden placeholder="Say something" size="lg" value={draft} onChange={setDraft} onEnter={send} />
        </div>
        <Popover
          label="Emotes"
          placement="above"
          alignment="end"
          width={240}
          isOpen={isPickerOpen}
          onOpenChange={setIsPickerOpen}
          content={
            <div {...stylex.props(s.emoteGrid)}>
              {EMOTE_IDS.map(id => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setDraft(text => \`\${text}\${text && !text.endsWith(' ') ? ' ' : ''}:\${id}: \`);
                    setIsPickerOpen(false);
                  }}
                  {...stylex.props(s.emotePick)}>
                  <Emote id={id} />
                  {id}
                </button>
              ))}
            </div>
          }>
          <IconButton label="Add an emote" variant="ghost" size="lg" icon={<Icon icon={SmileIcon} />} />
        </Popover>
        <IconButton label="Send" variant="ghost" size="lg" isDisabled={!draft.trim()} icon={<Icon icon={SendHorizontalIcon} />} onClick={send} />
      </div>
    </div>
  );
}

// ============= THE ENCORE =============

const GOAL = 2000;

function EncoreInfo({tick, subs, clips}: {tick: number; subs: number; clips: Clip[]}) {
  const order = orderAt(tick);
  return (
    <div {...stylex.props(s.encore)}>
      <section aria-label="Encore board">
        <div {...stylex.props(s.spread)}>
          <h2 {...stylex.props(s.h2)}>Requests for the encore</h2>
          <span {...stylex.props(s.secondary, s.tabular)}>Song {songAt(tick)} of {SONGS}</span>
        </div>
        {order.map((id, place) => {
          const song = REQUEST_BY_ID.get(id);
          if (!song) return null;
          return (
            <div key={id} {...stylex.props(s.standing)}>
              <span {...stylex.props(s.secondary, s.strong)}>{place + 1}</span>
              <span {...stylex.props(s.teamBar, s.tint(song.color))} />
              <span {...stylex.props(s.truncate)}>
                <span {...stylex.props(s.strong)}>{song.name}</span> <span {...stylex.props(s.secondary)}>{song.from}</span>
              </span>
              <span>{place === 0 ? 'Leading' : \`\${behindAt(place, tick)} behind\`}</span>
            </div>
          );
        })}
        <div {...stylex.props(s.goal)}>
          <div {...stylex.props(s.spread)}>
            <span {...stylex.props(s.strong)}>Goal: a second night</span>
            <span {...stylex.props(s.secondary, s.tabular)}>
              {subs.toLocaleString('en-US')} of {GOAL.toLocaleString('en-US')} subscribers
            </span>
          </div>
          <div role="progressbar" aria-label="Subscriber goal" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={subs} {...stylex.props(s.goalTrack)}>
            <div {...stylex.props(s.goalFill, s.scaled(Math.min(1, subs / GOAL)))} />
          </div>
        </div>
      </section>
      <section aria-label="Clips">
        <h2 {...stylex.props(s.h2)}>Clips from tonight</h2>
        {clips.map(clip => (
          <div key={clip.id} {...stylex.props(s.clip)}>
            <div {...stylex.props(s.clipArt)}>
              <img src={clip.src} alt="" decoding="async" draggable={false} style={{objectPosition: clip.focus, transformOrigin: clip.focus, transform: \`scale(\${clip.zoom})\`}} {...stylex.props(s.clipPhoto)} />
              <span {...stylex.props(s.clipLength)}>{clock(clip.seconds)}</span>
            </div>
            <div style={{minWidth: 0}}>
              <div {...stylex.props(s.strong)}>{clip.title}</div>
              <div {...stylex.props(s.secondary, s.tabular)}>
                {clip.views > 0 ? \`\${clip.views.toLocaleString('en-US')} views, by \${clip.by}\` : \`Just now, by \${clip.by}\`}
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

// ============= PAGE =============

interface Floater {
  id: number;
  kind: ReactionId;
  x: number;
  delay: number;
}

const TOWER_ROW = 26;

function Viewer() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const stage = useRef<HTMLElement>(null);
  const serial = useRef(0);
  const [tick, setTick] = useState(START_TICK);
  const [isRunning, setIsRunning] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [isTheater, setIsTheater] = useState(false);
  const [quality, setQuality] = useState('1080p60');
  const [isFollowing, setIsFollowing] = useState(false);
  const [hasAlerts, setHasAlerts] = useState(false);
  const [subs, setSubs] = useState(1847);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [clips, setClips] = useState(CLIPS);
  const [tab, setTab] = useState('chat');
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [counts, setCounts] = useState<Record<ReactionId, number>>({fire: 4218, love: 2960, more: 1377, wow: 902});
  const [lines, setLines] = useState<ChatLine[]>(() => HISTORY.map((l, i) => ({...l, id: \`h\${i}\`})));

  // Pausing stops your picture, not the broadcast, so the clock always runs.
  useEffect(() => {
    const timer = window.setInterval(() => setTick(t => t + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const push = useCallback((entry: Omit<ChatLine, 'id'>) => {
    serial.current += 1;
    const id = \`l\${serial.current}\`;
    setLines(list => [...list.slice(-119), {...entry, id}]);
  }, []);

  const burst = useCallback((kind: ReactionId, size: number) => {
    serial.current += 1;
    const base = serial.current * 100;
    const fresh = Array.from({length: size}, (_, i) => ({id: base + i, kind, x: ((base + i) * 37) % 126, delay: i * 0.09}));
    setFloaters(list => [...list, ...fresh]);
    window.setTimeout(() => setFloaters(list => list.filter(f => f.id < base || f.id >= base + size)), 3400);
  }, []);

  useEffect(() => {
    const at = tick - START_TICK;
    if (at === 0) return;
    if (at % 3 === 0) push(SCRIPT[(at / 3 - 1) % SCRIPT.length]);
    if (OVERTAKES.some(o => o.at === tick)) {
      burst('fire', 7);
      setCounts(c => ({...c, fire: c.fire + 61}));
    }
  }, [burst, push, tick]);

  const song = songAt(tick);
  const react = (kind: ReactionId) => {
    burst(kind, 4);
    setCounts(c => ({...c, [kind]: c[kind] + 1}));
  };
  const gift = () => {
    setSubs(n => n + 1);
    push({user: 'riley_q', hue: 3, text: 'gifted a subscription to pixelmarge', kind: 'gift'});
    burst('love', 5);
  };
  const clipIt = () => {
    setClips(list => [{id: \`mine-\${tick}\`, title: \`Song \${song}, my clip\`, by: 'you', views: 0, seconds: 30, src: STAGE_PHOTO, focus: \`\${36 + (tick * 7) % 34}% 62%\`, zoom: 1.9}, ...list]);
    toast({body: 'Clipped the last 30 seconds'});
  };

  const order = orderAt(tick);
  const viewers = viewersAt(tick).toLocaleString('en-US');

  const chat = (
    <Chat
      lines={lines}
      tick={tick}
      myVote={myVote}
      onVote={setMyVote}
      onSend={text => push({user: 'riley_q', hue: 3, text, kind: 'mine'})}
    />
  );
  const encore = <EncoreInfo tick={tick} subs={subs} clips={clips} />;

  return (
    <div style={BRAND_VARS} {...stylex.props(s.root)}>
      {!isTheater && (
        <header {...stylex.props(s.header)}>
          <div {...stylex.props(s.brand)}>
            <SlipstreamMark />
            Slipstream
          </div>
          <div {...stylex.props(s.headerFacts, s.tabular)}>
            <span {...stylex.props(s.liveInk)}>
              <span aria-hidden="true" {...stylex.props(s.liveDot)} />
              Live
            </span>
            <span aria-label="Time on air">{clock(UPTIME_AT_START + tick - START_TICK)}</span>
          </div>
        </header>
      )}

      <div {...stylex.props(s.body)}>
        <main {...stylex.props(s.main, isTheater && s.mainTheater)}>
          <section ref={stage} aria-label="Live broadcast" {...stylex.props(s.stage, isTheater && s.stageTheater)}>
            <StagePicture isRunning={isRunning} />
            <div {...stylex.props(s.chips)}>
              <span {...stylex.props(s.liveChip)}>Live</span>
              <span {...stylex.props(s.glassChip)}>
                <Icon icon={EyeIcon} size="sm" color="inherit" label="Viewers" />
                {viewers}
              </span>
            </div>
            <span {...stylex.props(s.glassChip, s.lapChip)}>
              Song {song} of {SONGS}
            </span>
            <div aria-hidden="true" {...stylex.props(s.tower)}>
              <div {...stylex.props(s.towerHead)}>
                <span>Encore board</span>
                <span>
                  Song {song} / {SONGS}
                </span>
              </div>
              <div {...stylex.props(s.towerList)}>
                {/* Rows keep a fixed order in the DOM, so an overtake slides. */}
                {REQUESTS.map(request => {
                  const place = order.indexOf(request.id);
                  return (
                    <div key={request.id} {...stylex.props(s.towerRow, request.id === 'matches' && s.towerRowOn, s.towerAt(place * TOWER_ROW))}>
                      <span>{place + 1}</span>
                      <span {...stylex.props(s.teamBar, s.tint(request.color))} />
                      <span {...stylex.props(s.truncate)}>{request.name}</span>
                      <span {...stylex.props(s.gap)}>{place === 0 ? 'Leads' : \`−\${behindAt(place, tick)}\`}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <SoundDial tick={isRunning ? tick : START_TICK} />
            <div aria-hidden="true" {...stylex.props(s.floaters)}>
              {floaters.map(f => (
                <span key={f.id} {...stylex.props(s.floater, s.floaterAt(f.x, f.delay))}>
                  <Emote id={f.kind} />
                </span>
              ))}
            </div>
            {!isRunning && (
              <button type="button" onClick={() => setIsRunning(true)} {...stylex.props(s.pausedNote)}>
                <span {...stylex.props(s.pausedInner)}>
                  <Icon icon={PlayIcon} size="sm" color="inherit" fill="currentColor" />
                  Return to live
                </span>
              </button>
            )}
            <div {...stylex.props(s.stageBar)}>
              <button type="button" aria-label={isRunning ? 'Pause' : 'Play'} onClick={() => setIsRunning(v => !v)} {...stylex.props(s.stageButton)}>
                <Icon icon={isRunning ? PauseIcon : PlayIcon} color="inherit" fill="currentColor" />
              </button>
              <button type="button" aria-label={isMuted ? 'Unmute' : 'Mute'} onClick={() => setIsMuted(v => !v)} {...stylex.props(s.stageButton)}>
                <Icon icon={isMuted ? VolumeXIcon : Volume2Icon} color="inherit" />
              </button>
              <span {...stylex.props(s.grow)} />
              <button type="button" aria-label="Clip the last 30 seconds" onClick={clipIt} {...stylex.props(s.stageButton, s.stageText)}>
                <Icon icon={ScissorsIcon} size="sm" color="inherit" />
                <span {...stylex.props(s.words)}>Clip</span>
              </button>
              <DropdownMenu
                placement="above"
                alignment="end"
                items={[
                  {
                    type: 'section',
                    title: 'Quality',
                    items: QUALITIES.map(q => ({label: q, endContent: q === quality ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => setQuality(q)})),
                  },
                ]}
                renderTrigger={trigger => (
                  <button type="button" aria-label={\`Quality, \${quality}\`} {...trigger} {...stylex.props(s.stageButton, s.stageText)}>
                    <Icon icon={SettingsIcon} size="sm" color="inherit" />
                    <span {...stylex.props(s.words)}>{quality}</span>
                  </button>
                )}
              />
              <button type="button" aria-label="Theater mode" aria-pressed={isTheater} onClick={() => setIsTheater(v => !v)} {...stylex.props(s.stageButton, s.offPhone, isTheater && s.stageOn)}>
                <Icon icon={RectangleHorizontalIcon} color="inherit" />
              </button>
              <button
                type="button"
                aria-label="Full screen"
                onClick={() => {
                  if (document.fullscreenElement) void document.exitFullscreen();
                  else void stage.current?.requestFullscreen?.();
                }}
                {...stylex.props(s.stageButton)}>
                <Icon icon={MaximizeIcon} color="inherit" />
              </button>
            </div>
          </section>

          {!isTheater && (
            <div {...stylex.props(s.channel)}>
              <div {...stylex.props(s.face)}>
                <BandFace />
              </div>
              <div {...stylex.props(s.grow)}>
                <h1 {...stylex.props(s.channelTitle, s.truncate)}>{CHANNEL.title}</h1>
                <div {...stylex.props(s.secondary, s.truncate, s.tabular)}>
                  <span {...stylex.props(s.strong)} style={{color: 'var(--color-text-primary)'}}>
                    {CHANNEL.name}
                  </span>{' '}
                  {isNarrow ? \`\${Math.round(CHANNEL.followers / 1000)}K\` : (CHANNEL.followers + (isFollowing ? 1 : 0)).toLocaleString('en-US')} followers
                </div>
              </div>
              {!isNarrow && (
                <div {...stylex.props(s.reactions)}>
                  {REACTIONS.map(r => (
                    <button key={r.id} type="button" aria-label={\`\${r.label}, \${counts[r.id]}\`} onClick={() => react(r.id)} {...stylex.props(s.reaction)}>
                      <Emote id={r.id} />
                      {counts[r.id].toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              )}
              <div {...stylex.props(s.channelActions)}>
                {isFollowing && (
                  <IconButton
                    label={hasAlerts ? 'Turn off alerts' : 'Tell me when they go live'}
                    tooltip={hasAlerts ? 'Turn off alerts' : 'Tell me when they go live'}
                    variant="ghost"
                    size="lg"
                    icon={<Icon icon={hasAlerts ? BellRingIcon : BellIcon} size="sm" />}
                    onClick={() => setHasAlerts(v => !v)}
                  />
                )}
                <button type="button" aria-pressed={isFollowing} onClick={() => setIsFollowing(v => !v)} {...stylex.props(s.brandButton, isFollowing && s.brandButtonOn)}>
                  {!isNarrow && <Icon icon={isFollowing ? CheckIcon : HeartIcon} size="sm" color="inherit" />}
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
                {isNarrow ? (
                  <IconButton label="Gift a subscription" variant="secondary" size="lg" icon={<Icon icon={GiftIcon} size="sm" />} onClick={gift} />
                ) : (
                  <Button label="Gift a subscription" variant="secondary" size="lg" icon={<Icon icon={GiftIcon} size="sm" />} onClick={gift}>
                    Gift a sub
                  </Button>
                )}
              </div>
            </div>
          )}
          {!isTheater && !isNarrow && encore}
        </main>

        <aside aria-label={isNarrow ? 'Chat and encore' : 'Chat'} {...stylex.props(s.side)}>
          {isNarrow && (
            <div {...stylex.props(s.sideTabs)}>
              <TabList value={tab} onChange={setTab} aria-label="Chat and encore">
                <Tab value="chat" label="Chat" />
                <Tab value="encore" label="Encore" />
              </TabList>
            </div>
          )}
          {isNarrow && tab === 'encore' ? <div {...stylex.props(s.sideScroll)}>{encore}</div> : chat}
        </aside>
      </div>
    </div>
  );
}

export default function LiveStreamViewer() {
  return (
    <ToastViewport position="bottomStart" inset={{bottom: 76}}>
      <Viewer />
    </ToastViewport>
  );
}
`;export{e as default};