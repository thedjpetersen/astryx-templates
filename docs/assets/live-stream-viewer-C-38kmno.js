var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slipstream — watch one live race with a few thousand other people.
 *
 * Frame: header 56 | stage and channel (fill) | chat 360.
 * One clock tick per second runs the show: laps, overtakes on the timing
 * tower, viewers, uptime, poll votes and new chat lines all come from it, and
 * the stage, the standings table and chat stay in step.
 *
 * Responsive contract:
 *   >=1024px  chat beside the stage; theater mode hides header and channel info
 *   <1024px   stage on top, then Chat and Race tabs; the page itself never
 *             scrolls, so the composer stays above the keyboard
 *   <768px    the timing tower leaves the stage (it is in the Race tab)
 *
 * The stage is a dark surface in both color schemes; everything else flips.
 * Fixture policy: scripted chat and race, inline SVG picture, no video.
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

const CHANNEL = {
  name: 'orbitpilot',
  title: 'Zero-G finals night',
  game: 'Zero-G Racing League',
  followers: 412_300,
  about: 'Former test pilot, current menace. Live every Friday from 19:00.',
};

interface Racer {
  id: string;
  name: string;
  code: string;
  team: string;
  color: string;
}

const RACERS: Racer[] = [
  {id: 'kestrel', name: 'Mara Kestrel', code: 'KES', team: 'Halo Works', color: '#FF5A4E'},
  {id: 'tanaka', name: 'Yui Tanaka', code: 'TAN', team: 'Northstar', color: '#46B7FF'},
  {id: 'orbit', name: 'orbitpilot', code: 'ORB', team: 'Slipstream GP', color: '#C6F24E'},
  {id: 'voss', name: 'Emil Voss', code: 'VOS', team: 'Halo Works', color: '#FF9D3D'},
  {id: 'adeyemi', name: 'Tola Adeyemi', code: 'ADE', team: 'Lagrange', color: '#C58BFF'},
  {id: 'costa', name: 'Bia Costa', code: 'COS', team: 'Northstar', color: '#FF86C0'},
];
const RACER_BY_ID = new Map(RACERS.map(r => [r.id, r]));

const LAPS = 20;
const LAP_SECONDS = 24;
const START_TICK = 14 * LAP_SECONDS + 9;
const UPTIME_AT_START = 3 * 3600 + 42 * 60 + 18;

/** Overtakes: at this second, the racer in this place (0-based) gains one. */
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
  const order = RACERS.map(r => r.id);
  for (const move of OVERTAKES) {
    if (move.at > tick) break;
    [order[move.from - 1], order[move.from]] = [order[move.from], order[move.from - 1]];
  }
  return order;
}
const gapAt = (place: number, tick: number) => {
  const base = [0, 0.8, 1.9, 4.6, 6.2, 11.4][place];
  return base === 0 ? 0 : Math.max(0.1, base + Math.sin(tick / 5 + place * 2) * 0.3);
};

type EmoteId = 'boost' | 'gg' | 'panic' | 'sleep' | 'flag' | 'love';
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
  line('late_apex_lou', 1, 'sound is great tonight, whatever you changed'),
  line('nolan_v', 0, 'who else is here from the qualifiers'),
  line('ada_loops', 4, 'me! have not slept since', 'sub'),
  line('marsbar91', 3, 'first time watching this, why are there no wheels'),
  line('safetycar', 0, 'Welcome! No gravity, so no wheels.', 'mod'),
  line('marsbar91', 3, 'fair enough :love:'),
  line('pixelmarge', 3, 'evening everyone, did I miss the start'),
  line('drift_king_dan', 1, 'you missed the start, a crash and a restart'),
  line('hollybytes', 4, 'orbit was ninth on lap one :panic:', 'sub'),
  line('safetycar', 0, 'Reminder: no spoilers from the other stream, please.', 'mod'),
  line('tunnelvision', 2, 'P9 to P3 in fourteen laps, that is absurd'),
  line('quietgerald', 5, 'I came here to fall asleep and now my heart rate is 140', 'sub'),
  {...line('mossandmilk', 3, 'gifted 5 subscriptions'), kind: 'gift'},
  line('hollybytes', 4, 'thank you moss :love:', 'sub'),
  line('ferrofluid', 1, 'Kestrel is so slow out of gate nine, he has to try it there'),
  line('orbitpilot', 2, 'I can hear you all typing', 'host'),
  line('drift_king_dan', 1, ':gg: :gg:'),
];

const SCRIPT: Array<Omit<ChatLine, 'id'>> = [
  line('ferrofluid', 1, 'gate nine gate nine gate nine'),
  line('nolan_v', 0, 'Tanaka is on old tires, look at the wobble'),
  line('hollybytes', 4, ':boost: :boost: :boost:', 'sub'),
  line('tunnelvision', 2, 'he has two boosts left, she has none'),
  line('pixelmarge', 3, 'what does the green light on the ship mean?'),
  line('safetycar', 0, 'Green light: boost is charged. Good question!', 'mod'),
  line('quietgerald', 5, 'my cat is watching this', 'sub'),
  line('marsbar91', 3, 'YESSS'),
  line('drift_king_dan', 1, 'told you. TOLD YOU. :flag:'),
  line('ada_loops', 4, 'that was one centimeter from the wall :panic:', 'sub'),
  line('nolan_v', 0, 'replay please'),
  line('orbitpilot', 2, 'one more', 'host'),
  line('mossandmilk', 3, 'one more he says, so calm', 'sub'),
  line('tunnelvision', 2, 'Kestrel lost four tenths in sector two'),
  line('marsbar91', 3, ':boost: go go go'),
  line('late_apex_lou', 1, 'just got home, what lap is it'),
  line('hollybytes', 4, 'late but not too late :love:', 'sub'),
  line('ferrofluid', 1, 'if he saves it for the last straight he wins this'),
  line('ada_loops', 4, 'nobody breathe', 'sub'),
  line('quietgerald', 5, 'cat has left. cat cannot take it', 'sub'),
];

const POLL = {
  question: 'Who wins tonight?',
  seconds: 95,
  options: [
    {id: 'orbit', label: 'orbitpilot', votes: 3120},
    {id: 'kestrel', label: 'Mara Kestrel', votes: 1984},
    {id: 'tanaka', label: 'Yui Tanaka', votes: 871},
  ],
};

type ReactionId = 'boost' | 'love' | 'gg' | 'panic';
const REACTIONS: Array<{id: ReactionId; label: string}> = [
  {id: 'boost', label: 'Boost'},
  {id: 'love', label: 'Love'},
  {id: 'gg', label: 'Good game'},
  {id: 'panic', label: 'Panic'},
];

interface Clip {
  id: string;
  title: string;
  by: string;
  views: number;
  seconds: number;
  /** Rotates the drawn scene, so each clip looks like its own moment. */
  tilt: number;
}
const CLIPS: Clip[] = [
  {id: 'k1', title: 'Three ships into gate four', by: 'tunnelvision', views: 9410, seconds: 28, tilt: -14},
  {id: 'k2', title: 'The restart that nobody expected', by: 'hollybytes', views: 6022, seconds: 41, tilt: 18},
  {id: 'k3', title: 'Orbit forgets he is live', by: 'quietgerald', views: 18_730, seconds: 16, tilt: 4},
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

/** Racing lime. Chat name colors pass 4.5:1 on both schemes. */
const BRAND_VARS = {
  '--sl-ink': 'light-dark(#456500, #C6F24E)',
  '--sl-fill': 'light-dark(#C0EA45, #C6F24E)',
  '--sl-on': '#1A2600',
  '--sl-soft': 'light-dark(#EFF7DA, #2B321C)',
  '--sl-live': 'light-dark(#D3142F, #FF5468)',
  '--sl-n0': 'light-dark(#0B6B3A, #6FDB9B)',
  '--sl-n1': 'light-dark(#A8470A, #FFAE73)',
  '--sl-n2': 'light-dark(#456500, #C6F24E)',
  '--sl-n3': 'light-dark(#1F5FBF, #8CBCFF)',
  '--sl-n4': 'light-dark(#A0247A, #FF9ADB)',
  '--sl-n5': 'light-dark(#6B3FC4, #C3A6FF)',
} as CSSProperties;

const NARROW = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const STAGE_RING = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};

const fly = stylex.keyframes({
  from: {transform: 'scale(0.05) rotate(0deg)', opacity: 0},
  '18%': {opacity: 1},
  to: {transform: 'scale(5) rotate(26deg)', opacity: 1},
});
const sway = stylex.keyframes({
  '0%': {transform: 'translate(-34px, 4px) rotate(-5deg)'},
  '50%': {transform: 'translate(38px, -8px) rotate(6deg)'},
  '100%': {transform: 'translate(-34px, 4px) rotate(-5deg)'},
});
const rush = stylex.keyframes({to: {strokeDashoffset: -900}});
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
    backgroundColor: '#070A12',
    color: '#FFFFFF',
    colorScheme: 'dark',
    userSelect: 'none',
  },
  stageTheater: {flexGrow: 1, aspectRatio: 'auto', maxHeight: 'none'},
  picture: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  gate: {
    animationName: {default: fly, [CALM]: 'none'},
    animationDuration: '4.2s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'cubic-bezier(0.75, 0, 0.95, 0.5)',
  },
  gateAt: (scale: number, delay: number) => ({transform: \`scale(\${scale})\`, animationDelay: \`\${delay}s\`}),
  ship: {animationName: {default: sway, [CALM]: 'none'}, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  shipPace: (seconds: number, delay: number) => ({animationDuration: \`\${seconds}s\`, animationDelay: \`\${delay}s\`}),
  streak: {animationName: {default: rush, [CALM]: 'none'}, animationDuration: '0.9s', animationIterationCount: 'infinite', animationTimingFunction: 'linear'},
  halted: {animationPlayState: 'paused'},

  chips: {position: 'absolute', top: 16, insetInlineStart: 16, display: 'flex', alignItems: 'center', gap: 8},
  liveChip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInline: 10, borderRadius: 6, backgroundColor: '#D3142F', fontSize: '0.8125rem', fontWeight: 700},
  glassChip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, paddingInline: 10, borderRadius: 6, backgroundColor: 'rgba(5, 8, 14, 0.78)', fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  tower: {position: 'absolute', top: 54, insetInlineStart: 16, width: 176, borderRadius: 10, overflow: 'hidden', backgroundColor: 'rgba(5, 8, 14, 0.82)', display: {default: 'block', [PHONE]: 'none'}},
  towerHead: {display: 'flex', justifyContent: 'space-between', paddingInline: 10, lineHeight: '30px', fontSize: '0.8125rem', fontWeight: 700, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'rgba(255, 255, 255, 0.16)', fontVariantNumeric: 'tabular-nums'},
  towerList: {position: 'relative', height: 6 * 26},
  towerRow: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    display: 'grid',
    gridTemplateColumns: '16px 4px 40px minmax(0, 1fr)',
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
  towerRowOn: {backgroundColor: 'rgba(198, 242, 78, 0.2)'},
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
    backgroundImage: 'linear-gradient(to top, rgba(4, 6, 10, 0.9), rgba(4, 6, 10, 0))',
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

  // ---- race section ----
  race: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', '@media (max-width: 1279px)': 'minmax(0, 1fr)'}, columnGap: 32, rowGap: 24, paddingInline: {default: 20, [PHONE]: 12}, paddingBottom: 32, paddingTop: 8},
  h2: {margin: 0, marginBottom: 8, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '24px', fontWeight: 700},
  standing: {display: 'grid', gridTemplateColumns: '24px 4px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 44, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  goal: {marginTop: 20},
  goalTrack: {height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 8, backgroundColor: 'var(--color-background-muted)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  goalFill: {height: '100%', borderRadius: 5, backgroundColor: 'var(--sl-fill)', transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '400ms', [CALM]: '0ms'}},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),
  spread: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  clip: {display: 'grid', gridTemplateColumns: '128px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', marginBottom: 12},
  clipArt: {position: 'relative', aspectRatio: '16 / 9', borderRadius: 'var(--radius-inner)', overflow: 'hidden', backgroundColor: '#070A12'},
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
    boost: (
      <>
        <path d="M12 1.5C15.5 6 19.5 9.5 19.5 14.5a7.5 7.5 0 0 1-15 0C4.5 10 9 8 12 1.5Z" fill="#FF6B2C" />
        <path d="M12 9c2 2.6 4 4.2 4 7a4 4 0 0 1-8 0c0-2.6 2.4-4 4-7Z" fill="#FFD84A" />
      </>
    ),
    gg: (
      <>
        <rect x="1.5" y="4" width="21" height="16" rx="8" fill="#2A6FE8" />
        <text x="12" y="16.4" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900" letterSpacing="-0.6" fontFamily="var(--font-family-heading)">
          GG
        </text>
      </>
    ),
    panic: (
      <>
        <circle cx="12" cy="12" r="10.5" fill="#FFCB3D" />
        <circle cx="8" cy="10" r="2.9" fill="#FFFFFF" />
        <circle cx="16" cy="10" r="2.9" fill="#FFFFFF" />
        <circle cx="8" cy="10" r="1.1" fill="#2B1A00" />
        <circle cx="16" cy="10" r="1.1" fill="#2B1A00" />
        <path d="M7 17.5c1-2.2 2-2.2 2.7-.8.8 1.4 1.7 1.4 2.3 0 .7-1.4 1.6-1.4 2.3 0 .8 1.4 1.8 1.4 2.7-.8" fill="none" stroke="#2B1A00" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
    sleep: (
      <>
        <circle cx="12" cy="13" r="9.5" fill="#8FB7FF" />
        <path d="M6 12.5c1 1.2 3 1.2 4 0M14 12.5c1 1.2 3 1.2 4 0" stroke="#12305F" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        <path d="M17 1.5h5l-5 5h5" stroke="#4778D9" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    flag: (
      <>
        <path d="M4 2v20" stroke="#8A8F98" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M5 3h16v12H5z" fill="#FFFFFF" stroke="#8A8F98" strokeWidth="0.8" />
        <path d="M5 3h4v4H5zM13 3h4v4h-4zM9 7h4v4H9zM17 7h4v4h-4zM5 11h4v4H5zM13 11h4v4h-4z" fill="#15181E" />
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
const EMOTE_IDS: EmoteId[] = ['boost', 'gg', 'panic', 'sleep', 'flag', 'love'];

function Ship({color, size = 1}: {color: string; size?: number}) {
  return (
    <g transform={\`scale(\${size})\`}>
      <ellipse cx="0" cy="66" rx="150" ry="14" fill="#000000" opacity="0.35" />
      <path d="M-168 30L-60 -6L-44 34L-150 50Z" fill="#D9E0EA" />
      <path d="M168 30L60 -6L44 34L150 50Z" fill="#AEB8C7" />
      <path d="M-168 30L-150 50L-150 -30L-162 -36ZM168 30L150 50L150 -30L162 -36Z" fill={color} />
      <path d="M0 -66C40 -58 66 -16 62 36H-62C-66 -16 -40 -58 0 -66Z" fill="#EEF2F8" />
      <path d="M0 -66C40 -58 66 -16 62 36H0Z" fill="#C3CCD9" />
      <path d="M0 -56C18 -50 28 -34 28 -14H-28C-28 -34 -18 -50 0 -56Z" fill="#16202E" />
      <path d="M-10 -66H10L8 36H-8Z" fill={color} opacity="0.9" />
      <circle cx="-34" cy="26" r="24" fill="#1A2230" />
      <circle cx="34" cy="26" r="24" fill="#1A2230" />
      <circle cx="-34" cy="26" r="17" fill="#6FE9FF" />
      <circle cx="34" cy="26" r="17" fill="#6FE9FF" />
      <circle cx="-34" cy="26" r="9" fill="#FFFFFF" />
      <circle cx="34" cy="26" r="9" fill="#FFFFFF" />
      <rect x="-7" y="6" width="14" height="6" rx="3" fill="#8BFF6A" />
    </g>
  );
}

const GATE = 'M-150 -86L-86 -128H86L150 -86V86L86 128H-86L-150 86Z';
const STREAKS = Array.from({length: 44}, (_, i) => {
  const a = (i / 44) * Math.PI * 2 + Math.sin(i * 7.3) * 0.08;
  const from = 90 + ((i * 47) % 70);
  return {
    d: \`M\${(Math.cos(a) * from).toFixed(0)} \${(Math.sin(a) * from * 0.72).toFixed(0)}L\${(Math.cos(a) * 1050).toFixed(0)} \${(Math.sin(a) * 760).toFixed(0)}\`,
    dash: \`\${60 + ((i * 31) % 90)} \${240 + ((i * 67) % 260)}\`,
    shift: (i * 131) % 400,
  };
});

/** The drawn broadcast: a tunnel of gates, two rivals ahead, our ship. */
const RaceScene = memo(function RaceScene({isRunning, tilt = 0, uid}: {isRunning: boolean; tilt?: number; uid: string}) {
  const hold = !isRunning && s.halted;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.picture)}>
      <defs>
        <radialGradient id={\`\${uid}-far\`} cx="0.5" cy="0.46" r="0.72">
          <stop offset="0" stopColor="#3FA7C9" />
          <stop offset="0.16" stopColor="#1D4F7C" />
          <stop offset="0.5" stopColor="#101E44" />
          <stop offset="1" stopColor="#060812" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill={\`url(#\${uid}-far)\`} />
      <g transform={\`translate(800 410) rotate(\${tilt})\`}>
        {/* Track floor and roof, converging on the vanishing point. */}
        <path d="M-60 26H60L1300 620H-1300Z" fill="#0B1330" opacity="0.92" />
        <path d="M-60 26L-1300 620M60 26L1300 620" stroke="#C6F24E" strokeWidth="6" />
        <path d="M-18 26L-330 620M18 26L330 620" stroke="#5FD6FF" strokeWidth="3" opacity="0.5" />
        {STREAKS.map(streak => (
          <path key={streak.d} d={streak.d} stroke="#BFEBFF" strokeWidth="2.5" strokeDasharray={streak.dash} strokeDashoffset={-streak.shift} opacity="0.5" {...stylex.props(s.streak, hold)} />
        ))}
        {[0, 1, 2, 3, 4, 5].map(i => (
          <g key={i} {...stylex.props(s.gate, s.gateAt(0.16 * 1.9 ** i, -i * 0.7), hold)}>
            <path d={GATE} fill="none" stroke="#0A1026" strokeWidth="22" vectorEffect="non-scaling-stroke" opacity="0.5" />
            <path d={GATE} fill="none" stroke={i % 3 === 0 ? '#FF5A4E' : i % 3 === 1 ? '#5FD6FF' : '#C6F24E'} strokeWidth="9" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        <g transform="translate(-96 44)">
          <g {...stylex.props(s.ship, s.shipPace(5.4, -1.2), hold)}>
            <Ship color="#FF5A4E" size={0.34} />
          </g>
        </g>
        <g transform="translate(150 92)">
          <g {...stylex.props(s.ship, s.shipPace(4.3, -2.6), hold)}>
            <Ship color="#46B7FF" size={0.52} />
          </g>
        </g>
        <g transform="translate(10 262)">
          <g {...stylex.props(s.ship, s.shipPace(6.2, -0.4), hold)}>
            <Ship color="#C6F24E" size={1.35} />
          </g>
        </g>
      </g>
    </svg>
  );
});

function PilotFace() {
  return (
    <svg viewBox="0 0 56 56" role="img" aria-label="orbitpilot" width="100%" height="100%">
      <rect width="56" height="56" fill="#24346B" />
      <path d="M6 60C8 44 18 40 28 40s20 4 22 20Z" fill="#C6F24E" />
      <circle cx="28" cy="25" r="16" fill="#EEF2F8" />
      <path d="M15 23c4-5 22-5 26 0 1 9-5 14-13 14s-14-5-13-14Z" fill="#131B2C" />
      <path d="M19 24c3-2.6 9-3 12-2.6" stroke="#6FE9FF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function SlipstreamMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <rect width="30" height="30" rx="8" fill="#C6F24E" />
      <path d="M6 19.5h9l3-9h6M9.5 14.5h4.5" stroke="#1A2600" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function SpeedDial({tick}: {tick: number}) {
  const speed = 1140 + Math.round(Math.sin(tick / 2) * 46 + Math.sin(tick / 5) * 60);
  const share = (speed - 800) / 600;
  const arc = 2 * Math.PI * 46 * 0.75;
  return (
    <div {...stylex.props(s.speed)}>
      <svg viewBox="0 0 120 120" role="img" aria-label={\`\${speed} kilometers per hour\`} width="100%">
        <circle cx="60" cy="60" r="56" fill="#05080E" fillOpacity="0.72" />
        <g transform="rotate(135 60 60)" fill="none" strokeWidth="8" strokeLinecap="round">
          <circle cx="60" cy="60" r="46" stroke="#FFFFFF" strokeOpacity="0.2" strokeDasharray={\`\${arc} 400\`} />
          <circle cx="60" cy="60" r="46" stroke="#C6F24E" strokeDasharray={\`\${arc * share} 400\`} />
        </g>
        <text x="60" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="26" fontWeight="700" fontFamily="var(--font-family-heading)" style={{fontVariantNumeric: 'tabular-nums'}}>
          {speed}
        </text>
        <text x="60" y="82" textAnchor="middle" fill="#FFFFFF" fillOpacity="0.8" fontSize="12" fontFamily="var(--font-family-body)">
          km/h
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
          <span {...stylex.props(s.strong)}>safetycar</span> The final starts after lap 20.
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

// ============= RACE INFO =============

const GOAL = 2000;

function RaceInfo({tick, subs, clips}: {tick: number; subs: number; clips: Clip[]}) {
  const order = orderAt(tick);
  return (
    <div {...stylex.props(s.race)}>
      <section aria-label="Standings">
        <div {...stylex.props(s.spread)}>
          <h2 {...stylex.props(s.h2)}>Standings</h2>
          <span {...stylex.props(s.secondary, s.tabular)}>Lap {Math.min(LAPS, Math.floor(tick / LAP_SECONDS) + 1)} of {LAPS}</span>
        </div>
        {order.map((id, place) => {
          const racer = RACER_BY_ID.get(id);
          if (!racer) return null;
          return (
            <div key={id} {...stylex.props(s.standing)}>
              <span {...stylex.props(s.secondary, s.strong)}>{place + 1}</span>
              <span {...stylex.props(s.teamBar, s.tint(racer.color))} />
              <span {...stylex.props(s.truncate)}>
                <span {...stylex.props(s.strong)}>{racer.name}</span> <span {...stylex.props(s.secondary)}>{racer.team}</span>
              </span>
              <span>{place === 0 ? 'Leader' : \`+\${gapAt(place, tick).toFixed(1)} s\`}</span>
            </div>
          );
        })}
        <div {...stylex.props(s.goal)}>
          <div {...stylex.props(s.spread)}>
            <span {...stylex.props(s.strong)}>Goal: a 24-hour stream</span>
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
              <RaceScene isRunning={false} tilt={clip.tilt} uid={clip.id} />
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
  const [counts, setCounts] = useState<Record<ReactionId, number>>({boost: 4218, love: 2960, gg: 1377, panic: 902});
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
      burst('boost', 7);
      setCounts(c => ({...c, boost: c.boost + 61}));
    }
  }, [burst, push, tick]);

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
    const lap = Math.min(LAPS, Math.floor(tick / LAP_SECONDS) + 1);
    setClips(list => [{id: \`mine-\${tick}\`, title: \`Lap \${lap}, my clip\`, by: 'you', views: 0, seconds: 30, tilt: (tick * 7) % 40 - 20}, ...list]);
    toast({body: 'Clipped the last 30 seconds'});
  };

  const order = orderAt(tick);
  const lap = Math.min(LAPS, Math.floor(tick / LAP_SECONDS) + 1);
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
  const race = <RaceInfo tick={tick} subs={subs} clips={clips} />;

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
            <RaceScene isRunning={isRunning} uid="stage" />
            <div {...stylex.props(s.chips)}>
              <span {...stylex.props(s.liveChip)}>Live</span>
              <span {...stylex.props(s.glassChip)}>
                <Icon icon={EyeIcon} size="sm" color="inherit" label="Viewers" />
                {viewers}
              </span>
            </div>
            <span {...stylex.props(s.glassChip, s.lapChip)}>
              Lap {lap} of {LAPS}
            </span>
            <div aria-hidden="true" {...stylex.props(s.tower)}>
              <div {...stylex.props(s.towerHead)}>
                <span>Lap</span>
                <span>
                  {lap} / {LAPS}
                </span>
              </div>
              <div {...stylex.props(s.towerList)}>
                {/* Rows keep a fixed order in the DOM, so an overtake slides. */}
                {RACERS.map(racer => {
                  const place = order.indexOf(racer.id);
                  return (
                    <div key={racer.id} {...stylex.props(s.towerRow, racer.id === 'orbit' && s.towerRowOn, s.towerAt(place * TOWER_ROW))}>
                      <span>{place + 1}</span>
                      <span {...stylex.props(s.teamBar, s.tint(racer.color))} />
                      <span>{racer.code}</span>
                      <span {...stylex.props(s.gap)}>{place === 0 ? 'Leader' : \`+\${gapAt(place, tick).toFixed(1)}\`}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <SpeedDial tick={isRunning ? tick : START_TICK} />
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
                <PilotFace />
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
          {!isTheater && !isNarrow && race}
        </main>

        <aside aria-label={isNarrow ? 'Chat and race' : 'Chat'} {...stylex.props(s.side)}>
          {isNarrow && (
            <div {...stylex.props(s.sideTabs)}>
              <TabList value={tab} onChange={setTab} aria-label="Chat and race">
                <Tab value="chat" label="Chat" />
                <Tab value="race" label="Race" />
              </TabList>
            </div>
          )}
          {isNarrow && tab === 'race' ? <div {...stylex.props(s.sideScroll)}>{race}</div> : chat}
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