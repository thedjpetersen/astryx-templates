var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lathe — a video site for people who make things. Watch page.
 *
 * Frame: header 56 | stage + details (fill) | rail 380 (up next, transcript).
 * The "video" is a drawn watch movement: wheels turn while it plays and the
 * camera flies to a new part at each chapter, so seeking changes the picture.
 * One playhead drives the picture, captions, chapters and transcript. Comments
 * that name a time show up as marks on the seek bar.
 *
 * Responsive contract:
 *   >=1100px  stage and details beside the rail; theater mode spans both
 *   <1100px   one column: stage, details, rail, comments
 *   <768px    the stage runs edge to edge and stays on top while you scroll
 *
 * The stage is a dark surface in both color schemes; everything else flips.
 * Fixture policy: fixed text, inline SVG pictures, no video or network assets.
 */

import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  BookmarkIcon,
  CaptionsIcon,
  CheckIcon,
  HeartIcon,
  LinkIcon,
  MaximizeIcon,
  MessageSquareIcon,
  PauseIcon,
  PlayIcon,
  RectangleHorizontalIcon,
  SearchIcon,
  SettingsIcon,
  SkipForwardIcon,
  ThumbsUpIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';

// ============= DATA =============

interface Shot {
  title: string;
  label: string;
  /** Camera: the point to look at, and the zoom. */
  x: number;
  y: number;
  zoom: number;
  lines: string[];
}

const SHOTS: Shot[] = [
  {
    title: 'Eight ticks a second',
    label: '',
    x: 800, y: 450, zoom: 1,
    lines: [
      'This watch has no battery.',
      'It has about a hundred and thirty parts, and it is right to within five seconds a day.',
      'Today we follow the energy through it, from the spring to the tick.',
    ],
  },
  {
    title: 'The mainspring',
    label: 'Barrel',
    x: 600, y: 345, zoom: 2.1,
    lines: [
      'Everything starts in this drum, the barrel.',
      'Inside is a steel ribbon about forty centimeters long, wound up tight.',
      'It wants to straighten out, and that push is the only power the watch has.',
      'Left alone, it would unwind in a few seconds.',
    ],
  },
  {
    title: 'The gear train',
    label: 'Third wheel',
    x: 925, y: 385, zoom: 2.2,
    lines: [
      'So the barrel turns slowly, and each wheel after it turns faster.',
      'The center wheel goes round once an hour. That one carries the minute hand.',
      'Two wheels later we are at one turn a minute, and that is your seconds hand.',
      'We traded a strong slow push for a weak fast one.',
    ],
  },
  {
    title: 'The escapement',
    label: 'Escape wheel',
    x: 1030, y: 605, zoom: 3.1,
    lines: [
      'This is the clever part.',
      'The little fork lets the wheel go forward one tooth, then stops it.',
      'Stop, go, stop, go. Each stop is the tick you hear.',
      'The two pink stones are synthetic ruby, because steel would wear away in a year.',
    ],
  },
  {
    title: 'The balance',
    label: 'Balance wheel',
    x: 815, y: 660, zoom: 2.3,
    lines: [
      'And what tells the fork when to move? This wheel.',
      'It swings back and forth on a hairspring, and every swing takes the same time.',
      'Big swing or small swing, it does not matter. That is why it can keep time.',
      'So a watch is a spring that is held back, eight times a second, by another spring.',
      'If you want to build one, the kit list is below. Thanks for watching.',
    ],
  },
];

interface Line {
  id: number;
  shot: number;
  text: string;
  start: number;
  end: number;
}

const LINES: Line[] = [];
const CHAPTERS: Array<{title: string; start: number; end: number}> = [];
{
  let at = 1.5;
  SHOTS.forEach((shot, shotIndex) => {
    const start = shotIndex === 0 ? 0 : at;
    for (const text of shot.lines) {
      const end = at + text.split(' ').length * 0.42 + 0.9;
      LINES.push({id: LINES.length, shot: shotIndex, text, start: at, end});
      at = end + 0.5;
    }
    at += 1.5;
    CHAPTERS.push({title: shot.title, start, end: at});
  });
}
const MAIN_DURATION = Math.ceil(CHAPTERS[CHAPTERS.length - 1].end);

type ThumbKind = 'watch' | 'joint' | 'lens' | 'kiln' | 'bell' | 'spring' | 'hinge' | 'bridge';

interface Video {
  id: string;
  title: string;
  channel: string;
  followers: number;
  views: string;
  age: string;
  seconds: number;
  thumb: ThumbKind;
  /** How much of it the viewer has already seen, 0 to 1. */
  seen?: number;
  about: string;
}

const VIDEOS: Video[] = [
  {id: 'watch', title: 'How a mechanical watch keeps time', channel: 'Bench & Blue', followers: 284_000, views: '1.2M views', age: '3 weeks ago', seconds: MAIN_DURATION, thumb: 'watch', about: 'We take the back off a hand-wound movement and follow the energy from the spring to the tick. Drawn from a real caliber, with the bridges removed so you can see every wheel.'},
  {id: 'joint', title: 'One dovetail, four hundred years of practice', channel: 'Oslo Joinery', followers: 91_000, views: '640K views', age: '2 months ago', seconds: 941, thumb: 'joint', seen: 0.62, about: 'Why the angle is one in six for softwood and one in eight for oak.'},
  {id: 'lens', title: 'Grinding a telescope lens by hand', channel: 'Clear Aperture', followers: 58_300, views: '312K views', age: '5 days ago', seconds: 1328, thumb: 'lens', about: 'Forty hours of pushing glass on glass, in twenty-two minutes.'},
  {id: 'kiln', title: 'What happens in a kiln at 1,280 degrees', channel: 'Saltfire Studio', followers: 133_000, views: '877K views', age: '1 year ago', seconds: 702, thumb: 'kiln', about: 'A camera, a quartz window and one very patient potter.'},
  {id: 'bell', title: 'Casting a church bell, start to finish', channel: 'Foundry Notes', followers: 47_900, views: '1.9M views', age: '8 months ago', seconds: 1604, thumb: 'bell', seen: 0.24, about: 'Loam, horse hair and 740 kilos of bronze.'},
  {id: 'spring', title: 'Why a spring never forgets its shape', channel: 'Bench & Blue', followers: 284_000, views: '405K views', age: '4 months ago', seconds: 518, thumb: 'spring', about: 'Heat, color and the point of no return.'},
  {id: 'hinge', title: 'The hinge that needs no screws', channel: 'Oslo Joinery', followers: 91_000, views: '98K views', age: '6 days ago', seconds: 433, thumb: 'hinge', about: 'Wood that turns on wood, and still turns in fifty years.'},
  {id: 'bridge', title: 'A footbridge from one steel plate', channel: 'Load Path', followers: 210_000, views: '2.4M views', age: '2 years ago', seconds: 1187, thumb: 'bridge', about: 'Folded, not welded. We walk across it at the end.'},
];

interface Comment {
  id: string;
  author: string;
  age: string;
  /** Sort key; larger is newer. */
  order: number;
  likes: number;
  text: string;
  at?: number;
  isLovedByChannel?: boolean;
}

const INITIAL_COMMENTS: Comment[] = [
  {id: 'c1', author: 'Priya Raman', age: '2 weeks ago', order: 3, likes: 1840, at: CHAPTERS[3].start + 7, isLovedByChannel: true, text: 'I have repaired these for eleven years and never had a good answer when people ask what the tick is. Now I send them here.'},
  {id: 'c2', author: 'Tomás Rey', age: '3 weeks ago', order: 1, likes: 926, at: CHAPTERS[1].start + 9, text: 'Forty centimeters of spring in something the size of a coin.'},
  {id: 'c3', author: 'Hanna Lindqvist', age: '6 days ago', order: 5, likes: 412, text: 'My daughter is six and watched this twice. She now calls our kitchen clock “the one with the battery”, with some disappointment.'},
  {id: 'c4', author: 'Marcus Webb', age: '2 days ago', order: 6, likes: 57, at: CHAPTERS[4].start + 12, text: 'Small question: does the swing stay equal when the watch is lying flat compared to standing up?'},
];

const clock = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds + 0.001));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const tail = \`\${m}:\${String(total % 60).padStart(2, '0')}\`;
  return h > 0 ? \`\${h}:\${tail.padStart(5, '0')}\` : tail;
};
const compact = (n: number) => (n >= 10_000 ? \`\${Math.round(n / 1000)}K\` : n >= 1000 ? \`\${(n / 1000).toFixed(1)}K\` : String(n));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** How often people replay each part; the escapement is the favourite. */
const REPLAY = Array.from({length: 60}, (_, i) => {
  const t = (i / 59) * MAIN_DURATION;
  const peak = (at: number, width: number, height: number) => height * Math.exp(-(((t - at) / width) ** 2));
  return 0.12 + peak(CHAPTERS[1].start + 8, 7, 0.4) + peak(CHAPTERS[3].start + 8, 8, 0.85) + peak(CHAPTERS[4].start + 14, 9, 0.5) + 0.05 * Math.sin(i * 1.7);
});
const REPLAY_PATH = \`M0 24 \${REPLAY.map((v, i) => \`L\${((i / 59) * 600).toFixed(1)} \${(24 - Math.min(1, v) * 22).toFixed(1)}\`).join(' ')} L600 24Z\`;

// ============= STYLES =============

/** Heat-blued steel, the color of the screws. Inline: StyleX rewrites light-dark(). */
const BRAND_VARS = {
  '--la-ink': 'light-dark(#2449C4, #94AEFF)',
  '--la-fill': 'light-dark(#2449C4, #3E63E0)',
  '--la-soft': 'light-dark(rgba(36, 73, 196, 0.09), rgba(148, 174, 255, 0.16))',
  '--la-heart': 'light-dark(#C22348, #FF7A98)',
} as CSSProperties;

const WIDE = '@media (min-width: 1100px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const STAGE_RING = {default: 'none', ':focus-visible': '2px solid #FFFFFF'};

const turn = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const turnBack = stylex.keyframes({to: {transform: 'rotate(-360deg)'}});
const swing = stylex.keyframes({from: {transform: 'rotate(-130deg)'}, to: {transform: 'rotate(130deg)'}});
const rock = stylex.keyframes({from: {transform: 'rotate(-7deg)'}, to: {transform: 'rotate(7deg)'}});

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
  clamp2: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  grow: {flexGrow: 1, minWidth: 0},

  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, height: 56, flexShrink: 0, paddingInline: {default: 24, [PHONE]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-0.02em'},
  brandMark: {display: 'block', width: 28, height: 28, color: 'var(--la-ink)'},
  search: {flexGrow: 1, maxWidth: 480},

  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  // Hand-rolled grid: the named areas move between breakpoints and theater mode.
  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [WIDE]: 'minmax(0, 1fr) 380px'},
    gridTemplateRows: {default: 'auto', [WIDE]: 'auto auto 1fr'},
    gridTemplateAreas: {default: '"stage" "meta" "rail" "comments"', [WIDE]: '"stage rail" "meta rail" "comments rail"'},
    columnGap: 24,
    maxWidth: 1680,
    marginInline: 'auto',
    paddingInline: {default: 24, [PHONE]: 0},
    paddingBottom: 48,
  },
  pageTheater: {
    gridTemplateAreas: {default: '"stage" "meta" "rail" "comments"', [WIDE]: '"stage stage" "meta rail" "comments rail"'},
  },
  meta: {gridArea: 'meta', minWidth: 0, paddingInline: {default: 0, [PHONE]: 16}},
  rail: {gridArea: 'rail', minWidth: 0, paddingInline: {default: 0, [PHONE]: 16}, paddingTop: {default: 24, [WIDE]: 0}},
  railTheater: {paddingTop: 16},
  comments: {gridArea: 'comments', minWidth: 0, paddingInline: {default: 0, [PHONE]: 16}, paddingTop: 32},

  // ---- stage ----
  stage: {
    gridArea: 'stage',
    position: {default: 'relative', [PHONE]: 'sticky'},
    top: 0,
    zIndex: 2,
    aspectRatio: '16 / 9',
    width: '100%',
    overflow: 'hidden',
    borderRadius: {default: 'var(--radius-container)', [PHONE]: 0},
    backgroundColor: '#0B0E13',
    color: '#FFFFFF',
    colorScheme: 'dark',
    userSelect: 'none',
  },
  stageTheater: {aspectRatio: {default: '16 / 9', [WIDE]: 'auto'}, height: {default: 'auto', [WIDE]: 'min(calc(100dvh - 190px), 56vw)'}},
  picture: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  hitArea: {position: 'absolute', inset: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', outline: STAGE_RING, outlineOffset: -4, borderRadius: 'inherit'},
  scrim: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    height: 150,
    pointerEvents: 'none',
    backgroundImage: 'linear-gradient(to top, rgba(4, 6, 10, 0.86), rgba(4, 6, 10, 0.5) 45%, rgba(4, 6, 10, 0))',
    transitionProperty: 'opacity',
    transitionDuration: {default: '200ms', [CALM]: '0ms'},
  },
  partLabel: {
    position: 'absolute',
    top: {default: 16, [PHONE]: 10},
    insetInlineStart: {default: 16, [PHONE]: 10},
    paddingInline: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(4, 6, 10, 0.82)',
    fontSize: {default: '0.9375rem', [PHONE]: '0.75rem'},
    lineHeight: {default: '32px', [PHONE]: '24px'},
    fontWeight: 600,
    pointerEvents: 'none',
  },
  bigPlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    display: {default: 'grid', [PHONE]: 'none'},
    placeItems: 'center',
    width: {default: 72, [PHONE]: 56},
    height: {default: 72, [PHONE]: 56},
    transform: 'translate(-50%, -50%)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(10, 14, 22, 0.72)',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.22)',
    pointerEvents: 'none',
  },
  caption: {
    position: 'absolute',
    insetInline: 0,
    bottom: 84,
    display: 'flex',
    justifyContent: 'center',
    paddingInline: 24,
    pointerEvents: 'none',
    transitionProperty: 'transform',
    transitionDuration: {default: '200ms', [CALM]: '0ms'},
  },
  captionLow: {transform: 'translateY(52px)'},
  captionText: {
    // Each line gets its own backing, so the box never outgrows the words.
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    paddingInline: 10,
    paddingBlock: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(4, 6, 10, 0.82)',
    fontSize: {default: '1.125rem', [PHONE]: '0.875rem'},
    lineHeight: {default: '30px', [PHONE]: '25px'},
    fontWeight: 500,
  },
  captionLines: {maxWidth: 620, textAlign: 'center', textWrap: 'balance'},
  controls: {position: 'absolute', insetInline: {default: 16, [PHONE]: 10}, bottom: {default: 8, [PHONE]: 4}, transitionProperty: 'opacity', transitionDuration: {default: '200ms', [CALM]: '0ms'}},
  hidden: {opacity: 0, pointerEvents: 'none'},
  controlRow: {display: 'flex', alignItems: 'center', gap: {default: 4, [PHONE]: 0}, height: 44},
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
  stageButtonOn: {
    position: 'relative',
    '::after': {content: '""', position: 'absolute', insetInline: 10, bottom: 3, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF'},
  },
  timecode: {paddingInline: 8, fontSize: '0.8125rem', fontWeight: 500, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  timecodeDim: {color: 'rgba(255, 255, 255, 0.72)'},
  stageChapter: {display: {default: 'block', [PHONE]: 'none'}, fontSize: '0.8125rem', color: 'rgba(255, 255, 255, 0.86)', minWidth: 0},
  offPhone: {display: {default: 'grid', [PHONE]: 'none'}},

  // ---- seek bar ----
  seek: {position: 'relative', height: 22, display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer', touchAction: 'none', outline: STAGE_RING, borderRadius: 4},
  segment: {position: 'relative', height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.3)', transitionProperty: 'transform', transitionDuration: {default: '120ms', [CALM]: '0ms'}},
  segmentWide: {transform: 'scaleY(2)'},
  grows: (n: number) => ({flexGrow: n, flexBasis: 0}),
  played: {position: 'absolute', inset: 0, backgroundColor: '#FFFFFF', transformOrigin: 'left center'},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),
  knob: {position: 'absolute', top: '50%', width: 14, height: 14, marginInlineStart: -7, marginTop: -7, borderRadius: 'var(--radius-full)', backgroundColor: '#FFFFFF', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)', pointerEvents: 'none'},
  at: (pct: number) => ({left: \`\${pct}%\`}),
  replay: {position: 'absolute', insetInline: 0, bottom: 15, width: '100%', height: 24, opacity: 0, transitionProperty: 'opacity', transitionDuration: {default: '160ms', [CALM]: '0ms'}, pointerEvents: 'none'},
  shown: {opacity: 1},
  mark: {
    position: 'absolute',
    top: -9,
    width: 16,
    height: 16,
    marginInlineStart: -8,
    padding: 0,
    borderWidth: 0,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'transparent',
    color: '#9FB6FF',
    cursor: 'pointer',
    outline: STAGE_RING,
    borderRadius: 4,
  },
  preview: {position: 'absolute', bottom: 34, width: 176, pointerEvents: 'none', zIndex: 3, fontSize: '0.75rem', lineHeight: '16px'},
  previewAt: (pct: number) => ({left: \`clamp(0px, calc(\${pct}% - 88px), calc(100% - 176px))\`}),
  previewFrame: {position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 8, backgroundColor: '#0B0E13', boxShadow: '0 0 0 2px #FFFFFF, 0 8px 24px rgba(0, 0, 0, 0.5)', marginBottom: 6},
  previewText: {textAlign: 'center', fontWeight: 600, textShadow: '0 1px 4px #000000'},

  // ---- moving parts ----
  camera: {transitionProperty: 'transform', transitionDuration: {default: '1100ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.6, 0, 0.2, 1)'},
  look: (x: number, y: number, z: number) => ({transform: \`translate(800px, 450px) scale(\${z}) translate(\${-x}px, \${-y}px)\`}),
  still: {transitionDuration: '0ms'},
  spin: {animationName: {default: turn, [CALM]: 'none'}, animationIterationCount: 'infinite', animationTimingFunction: 'linear'},
  spinBack: {animationName: {default: turnBack, [CALM]: 'none'}, animationIterationCount: 'infinite', animationTimingFunction: 'linear'},
  ticking: {animationTimingFunction: 'steps(120)'},
  swing: {animationName: {default: swing, [CALM]: 'none'}, animationDuration: '620ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out'},
  rock: {animationName: {default: rock, [CALM]: 'none'}, animationDuration: '155ms', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out'},
  lasts: (seconds: number) => ({animationDuration: \`\${seconds}s\`}),
  paused: {animationPlayState: 'paused'},

  // ---- details ----
  title: {marginTop: 16, marginBottom: 12, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.5rem', [PHONE]: '1.25rem'}, lineHeight: {default: '30px', [PHONE]: '26px'}, fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance'},
  channelRow: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12},
  channelName: {fontWeight: 600, fontSize: '0.9375rem'},
  actionGroup: {display: 'flex', alignItems: 'center', gap: 8, marginInlineStart: {default: 'auto', [PHONE]: 0}},
  followButton: {
    height: 36,
    paddingInline: 18,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--la-fill)',
    color: '#FFFFFF',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.1)'},
  },
  followOn: {backgroundColor: 'var(--la-soft)', color: 'var(--la-ink)'},
  about: {marginTop: 20, maxWidth: 760, lineHeight: '22px'},
  aboutFacts: {fontWeight: 600, marginBottom: 4},
  chapterStrip: {display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8, paddingInline: 6, paddingTop: 6, marginTop: 14, marginInline: -6, scrollSnapType: 'x proximity'},
  chapterCard: {
    flex: '1 0 148px',
    maxWidth: 220,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    borderRadius: 'var(--radius-element)',
    scrollSnapAlign: 'start',
  },
  chapterFrame: {position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 'var(--radius-element)', backgroundColor: '#0B0E13', marginBottom: 8},
  chapterFrameOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--la-ink)'},
  chapterTitle: {fontWeight: 600, display: 'block'},
  chapterBar: {position: 'absolute', insetInline: 0, bottom: 0, height: 4, backgroundColor: '#7C98FF', transformOrigin: 'left center'},

  // ---- rail ----
  railHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, minHeight: 36},
  upNext: {
    display: 'grid',
    gridTemplateColumns: '160px minmax(0, 1fr)',
    columnGap: 12,
    width: 'calc(100% + 16px)',
    marginInline: -8,
    padding: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  thumb: {position: 'relative', display: 'block', aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 'var(--radius-inner)', backgroundColor: '#0B0E13'},
  length: {position: 'absolute', insetInlineEnd: 6, bottom: 6, paddingInline: 5, borderRadius: 4, backgroundColor: 'rgba(4, 6, 10, 0.86)', color: '#FFFFFF', fontSize: '0.75rem', lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  seen: {position: 'absolute', insetInlineStart: 0, bottom: 0, width: '100%', height: 4, backgroundColor: 'rgba(4, 6, 10, 0.72)'},
  seenFill: {display: 'block', height: '100%', backgroundColor: '#7C98FF', transformOrigin: 'left center'},
  upTitle: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: '0.875rem', lineHeight: '19px', fontWeight: 600, marginBottom: 4},
  transcriptBox: {maxHeight: {default: 420, [WIDE]: 'calc(100dvh - 140px)'}, overflowY: 'auto', marginInline: -8},
  transcriptChapter: {paddingInline: 8, paddingTop: 16, paddingBottom: 4, fontWeight: 600},
  transcriptLine: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 8,
    width: '100%',
    paddingInline: 8,
    paddingBlock: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  transcriptOn: {backgroundColor: 'var(--la-soft)', color: 'var(--color-text-primary)'},
  brandInk: {color: 'var(--la-ink)'},

  // ---- comments ----
  commentsHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.125rem', lineHeight: '24px', fontWeight: 700},
  composer: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 12, marginBottom: 24, maxWidth: 760},
  composerFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8, flexWrap: 'wrap'},
  comment: {display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', columnGap: 12, marginBottom: 20, maxWidth: 760},
  commentHead: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  commentText: {marginBlock: 2, fontSize: '0.9375rem', lineHeight: '22px', textWrap: 'pretty'},
  timeLink: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--la-ink)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    textDecoration: {default: 'none', ':hover': 'underline'},
    outline: RING,
    borderRadius: 4,
  },
  likeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    marginInlineStart: -8,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
  },
  loved: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--la-heart)', fontSize: '0.8125rem'},
  commentFoot: {display: 'flex', alignItems: 'center', gap: 12},
});

// ============= PICTURES =============

/** Outline of a gear, with cut-out spokes. Drawn around 0,0. */
function gearPath(teeth: number, outer: number, spokes: number): string {
  const root = outer - Math.max(5, outer * 0.07);
  const point = (r: number, a: number) => \`\${(r * Math.cos(a)).toFixed(2)} \${(r * Math.sin(a)).toFixed(2)}\`;
  const step = (Math.PI * 2) / teeth;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += \`\${i === 0 ? 'M' : 'L'}\${point(root, a)}L\${point(outer, a + step * 0.2)}L\${point(outer, a + step * 0.42)}L\${point(root, a + step * 0.62)}\`;
  }
  d += 'Z';
  const inner = outer * 0.26;
  const rim = outer * 0.8;
  const slice = (Math.PI * 2) / spokes;
  for (let i = 0; i < spokes; i++) {
    const a = i * slice + 0.12;
    const b = (i + 1) * slice - 0.12;
    const tuck = 0.16;
    d += \`M\${point(rim, a)}A\${rim} \${rim} 0 0 1 \${point(rim, b)}L\${point(inner, b - tuck)}A\${inner} \${inner} 0 0 0 \${point(inner, a + tuck)}Z\`;
  }
  return d;
}

/** Escape wheel: 15 hooked teeth. */
function escapePath(outer: number): string {
  const point = (r: number, a: number) => \`\${(r * Math.cos(a)).toFixed(2)} \${(r * Math.sin(a)).toFixed(2)}\`;
  const step = (Math.PI * 2) / 15;
  let d = '';
  for (let i = 0; i < 15; i++) {
    const a = i * step;
    d += \`\${i === 0 ? 'M' : 'L'}\${point(outer * 0.7, a)}L\${point(outer, a + step * 0.62)}L\${point(outer * 0.97, a + step * 0.8)}L\${point(outer * 0.72, a + step * 0.7)}\`;
  }
  d += 'Z';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.22;
    const b = a + Math.PI / 2 - 0.44;
    d += \`M\${point(outer * 0.56, a)}A\${outer * 0.56} \${outer * 0.56} 0 0 1 \${point(outer * 0.56, b)}L\${point(outer * 0.24, b - 0.2)}A\${outer * 0.24} \${outer * 0.24} 0 0 0 \${point(outer * 0.24, a + 0.2)}Z\`;
  }
  return d;
}

const WHEELS = [
  {id: 'barrel', x: 590, y: 330, r: 131, d: gearPath(72, 131, 6), seconds: 60, isBack: false},
  {id: 'center', x: 800, y: 450, r: 112, d: gearPath(60, 112, 5), seconds: 40, isBack: true},
  {id: 'third', x: 950, y: 330, r: 83, d: gearPath(46, 83, 5), seconds: 22, isBack: false},
  {id: 'fourth', x: 1080, y: 436, r: 85, d: gearPath(48, 85, 4), seconds: 14, isBack: true},
] as const;
const ESCAPE = escapePath(64);
const SPIRAL = Array.from({length: 150}, (_, i) => {
  const a = i * 0.24;
  const r = 14 + i * 0.42;
  return \`\${i === 0 ? 'M' : 'L'}\${(r * Math.cos(a)).toFixed(1)} \${(r * Math.sin(a)).toFixed(1)}\`;
}).join('');
const COIL = Array.from({length: 220}, (_, i) => {
  const a = i * 0.22;
  const r = 26 + i * 0.3;
  return \`\${i === 0 ? 'M' : 'L'}\${(r * Math.cos(a)).toFixed(1)} \${(r * Math.sin(a)).toFixed(1)}\`;
}).join('');

function Jewel({x, y, r = 11}: {x: number; y: number; r?: number}) {
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <circle r={r + 5} fill="#D8B25C" />
      <circle r={r} fill="#C81E4E" />
      <circle r={r * 0.36} fill="#2A0712" />
      <circle cx={-r * 0.35} cy={-r * 0.4} r={r * 0.22} fill="#FFB3C6" />
    </g>
  );
}

function Screw({x, y, angle}: {x: number; y: number; angle: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) rotate(\${angle})\`}>
      <circle r="15" fill="#10141C" />
      <circle r="13" fill="#2F55D4" />
      <path d="M-9.5 -9A13 13 0 0 1 9 -9.5" stroke="#A9BDFF" strokeWidth="2.5" fill="none" />
      <rect x="-12.5" y="-2" width="25" height="4" fill="#0D1740" />
    </g>
  );
}

/** The drawn movement. Memoized: it only changes on play, pause and chapter. */
const Movement = memo(function Movement({shot, isPlaying, isStill = false, uid}: {shot: number; isPlaying: boolean; isStill?: boolean; uid: string}) {
  const view = SHOTS[shot];
  const hold = !isPlaying && s.paused;
  const wheelInk = (id: string) => \`url(#\${uid}-\${id === 'barrel' ? 'steel' : 'brass'})\`;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.picture)}>
      <defs>
        <radialGradient id={\`\${uid}-brass\`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FFE9B0" />
          <stop offset="0.45" stopColor="#DDB35B" />
          <stop offset="1" stopColor="#8C5F22" />
        </radialGradient>
        <radialGradient id={\`\${uid}-steel\`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#F4F7FB" />
          <stop offset="0.5" stopColor="#B4BFCC" />
          <stop offset="1" stopColor="#66717F" />
        </radialGradient>
        <radialGradient id={\`\${uid}-plate\`} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#4A5566" />
          <stop offset="1" stopColor="#1B212B" />
        </radialGradient>
        <pattern id={\`\${uid}-grain\`} width="44" height="44" patternUnits="userSpaceOnUse">
          <circle cx="22" cy="22" r="21" fill="none" stroke="#FFFFFF" strokeOpacity="0.07" strokeWidth="6" />
          <circle cx="0" cy="0" r="21" fill="none" stroke="#000000" strokeOpacity="0.12" strokeWidth="6" />
          <circle cx="44" cy="44" r="21" fill="none" stroke="#000000" strokeOpacity="0.12" strokeWidth="6" />
        </pattern>
      </defs>
      <rect width="1600" height="900" fill="#0B0E13" />
      <g {...stylex.props(s.camera, isStill && s.still, s.look(view.x, view.y, view.zoom))}>
        <circle cx="800" cy="450" r="424" fill="#05070A" />
        <circle cx="800" cy="450" r="412" fill={\`url(#\${uid}-steel)\`} />
        <circle cx="800" cy="450" r="396" fill={\`url(#\${uid}-plate)\`} />
        <circle cx="800" cy="450" r="396" fill={\`url(#\${uid}-grain)\`} />
        {Array.from({length: 60}, (_, i) => (
          <rect key={i} x="798.5" y="56" width="3" height={i % 5 === 0 ? 18 : 9} fill="#FFFFFF" opacity={i % 5 === 0 ? 0.6 : 0.28} transform={\`rotate(\${i * 6} 800 450)\`} />
        ))}
        {/* The seats the wheels run in. */}
        {WHEELS.map(w => (
          <circle key={w.id} cx={w.x} cy={w.y} r={w.r + 9} fill="#0E1219" opacity="0.72" />
        ))}
        <circle cx="1060" cy="592" r="76" fill="#0E1219" opacity="0.72" />
        <circle cx="800" cy="700" r="134" fill="#0E1219" opacity="0.8" />

        {WHEELS.map(w => (
          <g key={w.id} transform={\`translate(\${w.x} \${w.y})\`}>
            <g {...stylex.props(w.isBack ? s.spinBack : s.spin, s.lasts(w.seconds), w.id === 'fourth' && s.ticking, hold)}>
              <path d={w.d} fill={wheelInk(w.id)} fillRule="evenodd" stroke="#1A1206" strokeOpacity="0.5" strokeWidth="1.5" />
              {w.id === 'barrel' && (
                <>
                  <circle r="101" fill="#2A313D" />
                  <path d={COIL} fill="none" stroke="#9FB0C4" strokeWidth="3.5" />
                  <circle r="24" fill={\`url(#\${uid}-brass)\`} />
                </>
              )}
              {w.id !== 'barrel' && <circle r={w.r * 0.2} fill={\`url(#\${uid}-steel)\`} />}
            </g>
          </g>
        ))}
        <Jewel x={800} y={450} r={12} />
        <Jewel x={950} y={330} />
        <Jewel x={1080} y={436} />

        <g transform="translate(1060 592)">
          <g {...stylex.props(s.spin, s.lasts(5), s.ticking, hold)}>
            <path d={ESCAPE} fill={\`url(#\${uid}-steel)\`} fillRule="evenodd" stroke="#0A0D12" strokeOpacity="0.6" strokeWidth="1" />
          </g>
        </g>
        <Jewel x={1060} y={592} r={8} />

        <g transform="translate(958 648)">
          <g {...stylex.props(s.rock, hold)}>
            <path d="M46 -58L58 -46L20 -6L36 34L22 42L2 14L-62 20L-70 32L-78 22L-70 12L-80 2L-70 -4L-60 6L4 -10Z" fill={\`url(#\${uid}-steel)\`} stroke="#0A0D12" strokeOpacity="0.6" strokeWidth="1" />
            <rect x="42" y="-66" width="14" height="22" rx="2" transform="rotate(28 49 -55)" fill="#E43A68" />
            <rect x="22" y="30" width="14" height="22" rx="2" transform="rotate(-24 29 41)" fill="#E43A68" />
          </g>
        </g>
        <Jewel x={958} y={648} r={7} />

        <g transform="translate(800 700)">
          <g {...stylex.props(s.swing, hold)}>
            <circle r="118" fill="none" stroke={\`url(#\${uid}-brass)\`} strokeWidth="15" />
            <circle r="126" fill="none" stroke="#6B4615" strokeWidth="1.5" />
            <path d="M-112 0H112M0 -112V112" stroke={\`url(#\${uid}-brass)\`} strokeWidth="9" />
            <path d="M-112 0H112M0 -112V112" stroke="#E7C475" strokeWidth="7" />
            {[30, 60, 120, 150, 210, 240, 300, 330].map(a => (
              <circle key={a} cx={118 * Math.cos((a * Math.PI) / 180)} cy={118 * Math.sin((a * Math.PI) / 180)} r="6" fill="#2F55D4" />
            ))}
          </g>
          <path d={SPIRAL} fill="none" stroke="#6E93FF" strokeWidth="2.2" />
        </g>
        <Jewel x={800} y={700} r={10} />

        <Screw x={455} y={470} angle={24} />
        <Screw x={760} y={160} angle={70} />
        <Screw x={1130} y={250} angle={-38} />
        <Screw x={560} y={660} angle={110} />
        <Screw x={1010} y={770} angle={8} />
      </g>
    </svg>
  );
});

/** Drawn 16:9 pictures for the other videos. */
function Picture({kind}: {kind: ThumbKind}) {
  const art: Record<Exclude<ThumbKind, 'watch'>, ReactNode> = {
    joint: (
      <>
        <rect width="320" height="180" fill="#2B4A43" />
        <path d="M186 0H262V180H186Z" fill="#8A4B25" />
        <path d="M206 0V180M242 0V180" stroke="#6E3818" strokeWidth="2" />
        <path d="M0 34H140V146H0Z" fill="#E2B070" />
        <path d="M0 56H140M0 78H140M0 102H140M0 124H140" stroke="#C48F4E" strokeWidth="2" />
        <path d="M140 44L186 34V74L140 64Z" fill="#F0C68C" />
        <path d="M140 80L186 70V110L140 100Z" fill="#F0C68C" />
        <path d="M140 116L186 106V146L140 136Z" fill="#F0C68C" />
        <path d="M140 34V146" stroke="#8F5F28" strokeWidth="2" />
      </>
    ),
    lens: (
      <>
        <rect width="320" height="180" fill="#101B3A" />
        {[[40, 30], [92, 58], [30, 120], [268, 34], [290, 110], [236, 150], [120, 20], [70, 156]].map(([x, y]) => (
          <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="1.8" fill="#DCE6FF" />
        ))}
        <circle cx="160" cy="90" r="66" fill="#7DB7E8" opacity="0.28" />
        <path d="M160 24C200 52 200 128 160 156C120 128 120 52 160 24Z" fill="#CFE9FF" />
        <path d="M160 24C184 52 184 128 160 156" fill="none" stroke="#FFFFFF" strokeWidth="3" />
        <path d="M0 70L150 60L320 96M0 110L150 120L320 88" fill="none" stroke="#FFD36B" strokeWidth="3" />
      </>
    ),
    kiln: (
      <>
        <rect width="320" height="180" fill="#3A1410" />
        <path d="M60 180V92A100 78 0 0 1 260 92V180Z" fill="#7A2B1B" />
        <path d="M92 180V104A68 56 0 0 1 228 104V180Z" fill="#FF8A2B" />
        <path d="M112 180V116A48 42 0 0 1 208 116V180Z" fill="#FFD76A" />
        <path d="M140 180C132 158 138 150 146 146V132H174V146C182 150 188 158 180 180Z" fill="#8C2F16" />
      </>
    ),
    bell: (
      <>
        <rect width="320" height="180" fill="#D9C7A4" />
        <path d="M160 26C128 26 124 58 120 92C117 118 104 126 98 138H222C216 126 203 118 200 92C196 58 192 26 160 26Z" fill="#7D5A21" />
        <path d="M160 26C144 26 140 60 138 92C136 118 128 128 124 138H98C104 126 117 118 120 92C124 58 128 26 160 26Z" fill="#A87C35" />
        <path d="M112 116H208" stroke="#5B3F13" strokeWidth="4" />
        <circle cx="160" cy="148" r="11" fill="#4A320D" />
        <rect x="146" y="14" width="28" height="16" rx="5" fill="#4A320D" />
      </>
    ),
    spring: (
      <>
        <rect width="320" height="180" fill="#E9EEF4" />
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <ellipse key={i} cx={58 + i * 34} cy="90" rx="22" ry="52" fill="none" stroke={['#C48A2C', '#B5652E', '#8E3F55', '#5E3A92', '#3247B8', '#2F6BD1', '#5C93C9'][i]} strokeWidth="11" />
        ))}
      </>
    ),
    hinge: (
      <>
        <rect width="320" height="180" fill="#B9502F" />
        <path d="M20 40H148V140H20Z" fill="#F0D2A0" />
        <path d="M172 40H300V140H172Z" fill="#D9A866" />
        {[0, 1, 2, 3, 4].map(i => (
          <rect key={i} x="142" y={40 + i * 20} width="36" height="20" rx="9" fill={i % 2 ? '#D9A866' : '#F0D2A0'} stroke="#7A3018" strokeWidth="2" />
        ))}
        <circle cx="160" cy="28" r="6" fill="#5B210F" />
        <circle cx="160" cy="152" r="6" fill="#5B210F" />
      </>
    ),
    bridge: (
      <>
        <rect width="320" height="180" fill="#8FC2D9" />
        <path d="M0 120L70 74L120 104L190 52L320 120V180H0Z" fill="#5C8FA8" />
        <path d="M0 150H320V180H0Z" fill="#2F5C75" />
        <path d="M0 116C90 78 230 78 320 116V128C230 92 90 92 0 128Z" fill="#E4572E" />
        <path d="M30 104V128M80 90V112M130 83V104M190 83V104M240 90V112M290 104V128" stroke="#A33413" strokeWidth="4" />
      </>
    ),
  };
  if (kind === 'watch') return <Movement shot={0} isPlaying={false} isStill uid="thumb-watch" />;
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.picture)}>
      {art[kind]}
    </svg>
  );
}

function LatheMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <path d="M3 9h5l3 3h6l3-5h5v14h-5l-3-5h-6l-3 3H3z" fill="currentColor" />
    </svg>
  );
}

// ============= STAGE =============

interface StageProps {
  video: Video;
  pos: number;
  isPlaying: boolean;
  isTheater: boolean;
  hasCaptions: boolean;
  isMuted: boolean;
  speed: number;
  comments: Comment[];
  onSeek: (t: number) => void;
  onToggle: () => void;
  onNext: () => void;
  onTheater: () => void;
  onCaptions: () => void;
  onMute: () => void;
  onSpeed: (value: number) => void;
}

function Stage(props: StageProps) {
  const {video, pos, isPlaying, isTheater, hasCaptions, isMuted, speed, comments, onSeek} = props;
  const root = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [isOver, setIsOver] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const isMain = video.id === 'watch';
  const chapters = isMain ? CHAPTERS : [{title: '', start: 0, end: video.seconds}];
  const shotAt = (t: number) => Math.max(0, CHAPTERS.findIndex(c => t < c.end));
  const shot = shotAt(pos);
  const line = isMain ? LINES.find(l => pos >= l.start && pos < l.end) : undefined;
  const isChromeShown = !isPlaying || isOver;

  const timeAt = (clientX: number) => {
    const box = bar.current?.getBoundingClientRect();
    return box ? clamp((clientX - box.left) / box.width, 0, 1) * video.seconds : 0;
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const t = timeAt(event.clientX);
    setHover(t);
    if (event.buttons === 1) onSeek(t);
  };
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {ArrowRight: 5, ArrowLeft: -5, ArrowUp: 10, ArrowDown: -10};
    if (event.key in step) onSeek(pos + step[event.key]);
    else if (event.key === 'Home') onSeek(0);
    else if (event.key === 'End') onSeek(video.seconds);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <section
      ref={root}
      aria-label={\`Player: \${video.title}\`}
      onPointerEnter={() => setIsOver(true)}
      onPointerLeave={() => setIsOver(false)}
      onFocus={() => setIsOver(true)}
      onBlur={() => setIsOver(false)}
      {...stylex.props(s.stage, isTheater && s.stageTheater)}>
      {isMain ? <Movement shot={shot} isPlaying={isPlaying} uid="stage" /> : <Picture kind={video.thumb} />}
      <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={props.onToggle} {...stylex.props(s.hitArea)} />
      <div {...stylex.props(s.scrim, !isChromeShown && s.hidden)} />
      {isMain && SHOTS[shot].label && <div {...stylex.props(s.partLabel)}>{SHOTS[shot].label}</div>}
      {!isPlaying && (
        <div {...stylex.props(s.bigPlay)}>
          <Icon icon={PlayIcon} size="lg" color="inherit" fill="currentColor" />
        </div>
      )}
      {hasCaptions && line && (
        <div {...stylex.props(s.caption, !isChromeShown && s.captionLow)}>
          <div {...stylex.props(s.captionLines)}>
            <span {...stylex.props(s.captionText)}>{line.text}</span>
          </div>
        </div>
      )}

      <div {...stylex.props(s.controls, !isChromeShown && s.hidden)}>
        <div style={{position: 'relative'}}>
          {isMain && (
            <svg viewBox="0 0 600 24" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.replay, hover !== null && s.shown)}>
              <path d={REPLAY_PATH} fill="#FFFFFF" fillOpacity="0.38" />
            </svg>
          )}
          <div
            ref={bar}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={video.seconds}
            aria-valuenow={Math.round(pos)}
            aria-valuetext={\`\${clock(pos)} of \${clock(video.seconds)}\`}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              onSeek(timeAt(event.clientX));
            }}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKey}
            {...stylex.props(s.seek)}>
            {chapters.map(c => (
              <span key={c.start} {...stylex.props(s.segment, s.grows(c.end - c.start), hover !== null && hover >= c.start && hover < c.end && s.segmentWide)}>
                <span {...stylex.props(s.played, s.scaled(clamp((pos - c.start) / (c.end - c.start), 0, 1)))} />
              </span>
            ))}
            <span {...stylex.props(s.knob, s.at((pos / video.seconds) * 100))} />
          </div>
          {/* Siblings of the slider: a slider role hides the buttons inside it. */}
          {isMain &&
            comments.map(c =>
              c.at === undefined ? null : (
                <button key={c.id} type="button" aria-label={\`Comment by \${c.author} at \${clock(c.at)}\`} onClick={() => onSeek(c.at ?? 0)} {...stylex.props(s.mark, s.at((c.at / video.seconds) * 100))}>
                  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                    <path d="M1 3a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H7.5L6 10.5 4.5 8H3a2 2 0 0 1-2-2z" fill="currentColor" />
                  </svg>
                </button>
              ),
            )}
          {hover !== null && (
            <div {...stylex.props(s.preview, s.previewAt((hover / video.seconds) * 100))}>
              <div {...stylex.props(s.previewFrame)}>
                {isMain ? <Movement shot={shotAt(hover)} isPlaying={false} isStill uid="preview" /> : <Picture kind={video.thumb} />}
              </div>
              <div {...stylex.props(s.previewText)}>
                {clock(hover)} {isMain && CHAPTERS[shotAt(hover)].title}
              </div>
            </div>
          )}
        </div>
        <div {...stylex.props(s.controlRow)}>
          <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={props.onToggle} {...stylex.props(s.stageButton)}>
            <Icon icon={isPlaying ? PauseIcon : PlayIcon} color="inherit" fill="currentColor" />
          </button>
          <button type="button" aria-label="Next video" onClick={props.onNext} {...stylex.props(s.stageButton)}>
            <Icon icon={SkipForwardIcon} color="inherit" fill="currentColor" />
          </button>
          <button type="button" aria-label={isMuted ? 'Unmute' : 'Mute'} onClick={props.onMute} {...stylex.props(s.stageButton)}>
            <Icon icon={isMuted ? VolumeXIcon : Volume2Icon} color="inherit" />
          </button>
          <span {...stylex.props(s.timecode)}>
            {clock(pos)} <span {...stylex.props(s.timecodeDim)}>/ {clock(video.seconds)}</span>
          </span>
          {isMain && <span {...stylex.props(s.stageChapter, s.truncate)}>{CHAPTERS[shot].title}</span>}
          <span {...stylex.props(s.grow)} />
          <button type="button" aria-label="Captions" aria-pressed={hasCaptions} onClick={props.onCaptions} {...stylex.props(s.stageButton, hasCaptions && s.stageButtonOn)}>
            <Icon icon={CaptionsIcon} color="inherit" />
          </button>
          <DropdownMenu
            placement="above"
            alignment="end"
            items={[
              {
                type: 'section',
                title: 'Speed',
                items: [0.75, 1, 1.25, 1.5, 2].map(value => ({
                  label: value === 1 ? 'Normal' : \`\${value}×\`,
                  endContent: value === speed ? <Icon icon={CheckIcon} size="sm" /> : undefined,
                  onClick: () => props.onSpeed(value),
                })),
              },
            ]}
            renderTrigger={trigger => (
              <button type="button" aria-label="Playback speed" {...trigger} {...stylex.props(s.stageButton)}>
                <Icon icon={SettingsIcon} color="inherit" />
              </button>
            )}
          />
          <button type="button" aria-label="Theater mode" aria-pressed={isTheater} onClick={props.onTheater} {...stylex.props(s.stageButton, s.offPhone, isTheater && s.stageButtonOn)}>
            <Icon icon={RectangleHorizontalIcon} color="inherit" />
          </button>
          <button
            type="button"
            aria-label="Full screen"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void root.current?.requestFullscreen?.();
            }}
            {...stylex.props(s.stageButton)}>
            <Icon icon={MaximizeIcon} color="inherit" />
          </button>
        </div>
      </div>
    </section>
  );
}

// ============= RAIL =============

function UpNext({videos, onOpen}: {videos: Video[]; onOpen: (id: string) => void}) {
  if (videos.length === 0) {
    return <EmptyState isCompact icon={<Icon icon={SearchIcon} />} title="No videos match" description="Try a material, a tool or a channel name." />;
  }
  return (
    <>
      {videos.map(v => (
        <button key={v.id} type="button" onClick={() => onOpen(v.id)} {...stylex.props(s.upNext)}>
          <span {...stylex.props(s.thumb)}>
            <Picture kind={v.thumb} />
            <span {...stylex.props(s.length)}>{clock(v.seconds)}</span>
            {v.seen !== undefined && (
              <span {...stylex.props(s.seen)}>
                <span {...stylex.props(s.seenFill, s.scaled(v.seen))} />
              </span>
            )}
          </span>
          <span>
            <span {...stylex.props(s.upTitle)}>{v.title}</span>
            <span {...stylex.props(s.secondary)}>
              {v.channel}
              <br />
              {v.views}, {v.age}
            </span>
          </span>
        </button>
      ))}
    </>
  );
}

function TranscriptRail({pos, onSeek}: {pos: number; onSeek: (t: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const active = LINES.findIndex(l => pos < l.end);
  useEffect(() => {
    const el = box.current;
    const row = el?.querySelector<HTMLElement>(\`[data-line="\${active}"]\`);
    if (el && row) el.scrollTo({top: row.offsetTop - el.offsetTop - el.clientHeight / 3, behavior: 'smooth'});
  }, [active]);
  return (
    <div ref={box} {...stylex.props(s.transcriptBox)}>
      {LINES.map((line, i) => (
        <div key={line.id}>
          {(i === 0 || LINES[i - 1].shot !== line.shot) && <div {...stylex.props(s.transcriptChapter)}>{SHOTS[line.shot].title}</div>}
          <button type="button" data-line={i} aria-current={i === active ? 'true' : undefined} onClick={() => onSeek(line.start)} {...stylex.props(s.transcriptLine, i === active && s.transcriptOn)}>
            <span {...stylex.props(s.tabular, i === active && s.brandInk)}>{clock(line.start)}</span>
            <span>{line.text}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

// ============= COMMENTS =============

function Comments({comments, pos, onSeek, onAdd}: {comments: Comment[]; pos: number; onSeek: (t: number) => void; onAdd: (text: string, at?: number) => void}) {
  const [sort, setSort] = useState('top');
  const [draft, setDraft] = useState('');
  const [hasTime, setHasTime] = useState(true);
  const [liked, setLiked] = useState<string[]>([]);
  const sorted = [...comments].sort((a, b) => (sort === 'top' ? b.likes - a.likes : b.order - a.order));

  const post = () => {
    if (!draft.trim()) return;
    onAdd(draft.trim(), hasTime ? pos : undefined);
    setDraft('');
    setSort('newest');
  };

  return (
    <section aria-label="Comments" {...stylex.props(s.comments)}>
      <div {...stylex.props(s.commentsHead)}>
        <h2 {...stylex.props(s.h2)}>{comments.length} comments</h2>
        <SegmentedControl label="Sort comments" value={sort} onChange={setSort} size="sm">
          <SegmentedControlItem value="top" label="Top" />
          <SegmentedControlItem value="newest" label="Newest" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.composer)}>
        <Avatar name="Riley Quinn" size={36} />
        <div>
          <TextArea label="Add a comment" isLabelHidden placeholder="Add a comment" rows={draft ? 3 : 1} value={draft} onChange={setDraft} />
          {draft !== '' && (
            <div {...stylex.props(s.composerFoot)}>
              <Switch label={\`Pin to \${clock(pos)}\`} value={hasTime} onChange={setHasTime} />
              <Button label="Post comment" variant="primary" isDisabled={!draft.trim()} onClick={post}>
                Comment
              </Button>
            </div>
          )}
        </div>
      </div>
      {sorted.map(c => {
        const isLiked = liked.includes(c.id);
        return (
          <article key={c.id} {...stylex.props(s.comment)}>
            <Avatar name={c.author} size={36} />
            <div>
              <div {...stylex.props(s.commentHead)}>
                <span style={{fontWeight: 600}}>{c.author}</span>
                <span {...stylex.props(s.secondary)}>{c.age}</span>
              </div>
              <p {...stylex.props(s.commentText)}>
                {c.at !== undefined && (
                  <>
                    <button type="button" aria-label={\`Go to \${clock(c.at)}\`} onClick={() => onSeek(c.at ?? 0)} {...stylex.props(s.timeLink)}>
                      {clock(c.at)}
                    </button>{' '}
                  </>
                )}
                {c.text}
              </p>
              <div {...stylex.props(s.commentFoot)}>
                <button
                  type="button"
                  aria-pressed={isLiked}
                  aria-label={\`Like comment by \${c.author}\`}
                  onClick={() => setLiked(list => (isLiked ? list.filter(x => x !== c.id) : [...list, c.id]))}
                  {...stylex.props(s.likeButton, isLiked && s.brandInk)}>
                  <Icon icon={ThumbsUpIcon} size="sm" color="inherit" fill={isLiked ? 'currentColor' : 'none'} />
                  {(c.likes + (isLiked ? 1 : 0)).toLocaleString('en-US')}
                </button>
                {c.isLovedByChannel && (
                  <span {...stylex.props(s.loved)}>
                    <Icon icon={HeartIcon} size="xsm" color="inherit" fill="currentColor" />
                    Bench & Blue
                  </span>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

// ============= PAGE =============

function WatchPage() {
  const toast = useToast();
  const scroller = useRef<HTMLDivElement>(null);
  const [videoId, setVideoId] = useState('watch');
  const [pos, setPos] = useState(LINES[8].start + 1.4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isTheater, setIsTheater] = useState(false);
  const [hasCaptions, setHasCaptions] = useState(true);
  const [hasAutoplay, setHasAutoplay] = useState(true);
  const [followed, setFollowed] = useState<string[]>([]);
  const [likedVideos, setLikedVideos] = useState<string[]>([]);
  const [savedVideos, setSavedVideos] = useState<string[]>([]);
  const [railTab, setRailTab] = useState('next');
  const [query, setQuery] = useState('');
  const [threads, setThreads] = useState<Record<string, Comment[]>>({watch: INITIAL_COMMENTS});

  const video = VIDEOS.find(v => v.id === videoId) ?? VIDEOS[0];
  const isMain = video.id === 'watch';
  const comments = threads[video.id] ?? [];
  const q = query.trim().toLowerCase();
  const others = VIDEOS.filter(v => v.id !== video.id);
  const upNext = others.filter(v => \`\${v.title} \${v.channel}\`.toLowerCase().includes(q));
  const nextId = others[0].id;

  const seek = useCallback((t: number) => setPos(clamp(t, 0, video.seconds)), [video.seconds]);
  const open = useCallback((id: string) => {
    const target = VIDEOS.find(v => v.id === id);
    setVideoId(id);
    setPos(target?.seen ? target.seen * target.seconds : 0);
    setIsPlaying(true);
    setRailTab('next');
    scroller.current?.scrollTo({top: 0});
  }, []);
  const toggle = useCallback(() => {
    setPos(p => (p >= video.seconds ? 0 : p));
    setIsPlaying(p => !p);
  }, [video.seconds]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setPos(p => Math.min(video.seconds, p + 0.2 * speed)), 200);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, video.seconds]);

  useEffect(() => {
    if (!isPlaying || pos < video.seconds) return;
    if (hasAutoplay) open(nextId);
    else setIsPlaying(false);
  }, [hasAutoplay, isPlaying, nextId, open, pos, video.seconds]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || el.closest('input, textarea, [role="menu"]')) return;
      const key = event.key.toLowerCase();
      if (key === 'k' || (key === ' ' && !el.closest('button, a'))) toggle();
      else if (key === 'j' || key === 'arrowleft') seek(pos - 10);
      else if (key === 'l' || key === 'arrowright') seek(pos + 10);
      else if (key === 'm') setIsMuted(v => !v);
      else if (key === 'c') setHasCaptions(v => !v);
      else if (key === 't') setIsTheater(v => !v);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pos, seek, toggle]);

  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const isFollowed = followed.includes(video.channel);
  const isLiked = likedVideos.includes(video.id);
  const isSaved = savedVideos.includes(video.id);
  const baseLikes = Math.round(video.followers * 0.17);

  return (
    <div style={BRAND_VARS} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.brand)}>
          <LatheMark />
          Lathe
        </div>
        <div {...stylex.props(s.search)}>
          <TextInput
            label="Search videos"
            isLabelHidden
            placeholder="Search videos"
            startIcon={SearchIcon}
            hasClear
            value={query}
            onChange={value => {
              setQuery(value);
              if (value) setRailTab('next');
            }}
          />
        </div>
        <Avatar name="Riley Quinn" size={32} />
      </header>

      <div ref={scroller} {...stylex.props(s.scroll)}>
        <main {...stylex.props(s.page, isTheater && s.pageTheater)}>
          <Stage
            video={video}
            pos={pos}
            isPlaying={isPlaying}
            isTheater={isTheater}
            hasCaptions={hasCaptions}
            isMuted={isMuted}
            speed={speed}
            comments={comments}
            onSeek={seek}
            onToggle={toggle}
            onNext={() => open(nextId)}
            onTheater={() => setIsTheater(v => !v)}
            onCaptions={() => setHasCaptions(v => !v)}
            onMute={() => setIsMuted(v => !v)}
            onSpeed={setSpeed}
          />

          <div {...stylex.props(s.meta)}>
            <h1 {...stylex.props(s.title)}>{video.title}</h1>
            <div {...stylex.props(s.channelRow)}>
              <Avatar name={video.channel} size={40} />
              <div>
                <div {...stylex.props(s.channelName)}>{video.channel}</div>
                <Text type="supporting" color="secondary">
                  {compact(video.followers + (isFollowed ? 1 : 0))} followers
                </Text>
              </div>
              <button type="button" aria-pressed={isFollowed} onClick={() => setFollowed(list => flip(list, video.channel))} {...stylex.props(s.followButton, isFollowed && s.followOn)}>
                {isFollowed ? 'Following' : 'Follow'}
              </button>
              <div {...stylex.props(s.actionGroup)}>
                <Button
                  label={isLiked ? 'Remove like' : 'Like'}
                  variant="secondary"
                  size="lg"
                  icon={<Icon icon={ThumbsUpIcon} size="sm" fill={isLiked ? 'currentColor' : 'none'} />}
                  aria-pressed={isLiked}
                  onClick={() => setLikedVideos(list => flip(list, video.id))}>
                  <span {...stylex.props(s.tabular)}>{(baseLikes + (isLiked ? 1 : 0)).toLocaleString('en-US')}</span>
                </Button>
                <IconButton
                  label={isSaved ? 'Remove from saved' : 'Save for later'}
                  tooltip={isSaved ? 'Remove from saved' : 'Save for later'}
                  variant="secondary"
                  size="lg"
                  icon={<Icon icon={BookmarkIcon} size="sm" fill={isSaved ? 'currentColor' : 'none'} />}
                  onClick={() => {
                    setSavedVideos(list => flip(list, video.id));
                    toast({body: isSaved ? 'Removed from saved' : 'Saved for later'});
                  }}
                />
                <IconButton
                  label="Copy link at this time"
                  tooltip="Copy link at this time"
                  variant="secondary"
                  size="lg"
                  icon={<Icon icon={LinkIcon} size="sm" />}
                  onClick={() => {
                    void navigator.clipboard?.writeText(\`lathe.example/\${video.id}?t=\${Math.floor(pos)}\`).catch(() => undefined);
                    toast({body: \`Link copied, starts at \${clock(pos)}\`});
                  }}
                />
              </div>
            </div>
            {isMain && (
              <div {...stylex.props(s.chapterStrip)}>
                {CHAPTERS.map((c, i) => {
                  const isOn = pos >= c.start && pos < c.end;
                  return (
                    <button key={c.title} type="button" aria-current={isOn ? 'true' : undefined} onClick={() => seek(c.start)} {...stylex.props(s.chapterCard)}>
                      <span style={{display: 'block'}} {...stylex.props(s.chapterFrame, isOn && s.chapterFrameOn)}>
                        <Movement shot={i} isPlaying={false} isStill uid={\`chapter-\${i}\`} />
                        {isOn && <span {...stylex.props(s.chapterBar, s.scaled((pos - c.start) / (c.end - c.start)))} />}
                      </span>
                      <span {...stylex.props(s.chapterTitle)}>{c.title}</span>
                      <span {...stylex.props(s.secondary, s.tabular)}>{clock(c.start)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div {...stylex.props(s.about)}>
              <div {...stylex.props(s.aboutFacts)}>
                {video.views}, {video.age}
              </div>
              {video.about}
            </div>
          </div>

          <aside aria-label="More" {...stylex.props(s.rail, isTheater && s.railTheater)}>
            <div {...stylex.props(s.railHead)}>
              <TabList value={isMain ? railTab : 'next'} onChange={setRailTab} aria-label="Rail">
                <Tab value="next" label="Up next" />
                {isMain && <Tab value="transcript" label="Transcript" />}
              </TabList>
              <Switch label="Autoplay" size="sm" value={hasAutoplay} onChange={setHasAutoplay} labelPosition="start" />
            </div>
            {isMain && railTab === 'transcript' ? <TranscriptRail pos={pos} onSeek={seek} /> : <UpNext videos={upNext} onOpen={open} />}
          </aside>

          {comments.length > 0 || !isMain ? (
            <Comments
              key={video.id}
              comments={comments}
              pos={pos}
              onSeek={t => {
                seek(t);
                scroller.current?.scrollTo({top: 0, behavior: 'smooth'});
              }}
              onAdd={(text, at) => {
                const entry: Comment = {id: \`mine-\${video.id}-\${comments.length}\`, author: 'Riley Quinn', age: 'Just now', order: 100 + comments.length, likes: 0, text, at};
                setThreads(all => ({...all, [video.id]: [...comments, entry]}));
              }}
            />
          ) : (
            <EmptyState icon={<Icon icon={MessageSquareIcon} />} title="No comments yet" />
          )}
        </main>
      </div>
    </div>
  );
}

export default function VideoWatchPage() {
  return (
    <ToastViewport position="bottomStart">
      <WatchPage />
    </ToastViewport>
  );
}
`;export{e as default};