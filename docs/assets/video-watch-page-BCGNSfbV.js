var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lathe — a video site for people who make things. Watch page.
 *
 * Frame: header 56 | stage + details (fill) | rail 380 (up next, transcript).
 * The "video" is one wide photograph: the camera drifts while it plays and
 * flies to a new part at each chapter, so seeking changes the picture.
 * One playhead drives the picture, captions, chapters and transcript. Comments
 * that name a time show up as marks on the seek bar.
 *
 * Responsive contract:
 *   >=1100px  stage and details beside the rail; theater mode spans both
 *   <1100px   one column: stage, details, rail, comments
 *   <768px    the stage runs edge to edge and stays on top while you scroll
 *
 * The stage is a dark surface in both color schemes; everything else flips.
 * Fixture policy: fixed text, local photographs, no video or network assets.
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
  /** Camera: the point to look at, as shares of the photograph, and the zoom. */
  x: number;
  y: number;
  zoom: number;
  lines: string[];
}

function catalog(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/catalog/\${name}.webp\`;
}
function smb(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/smb/\${name}.webp\`;
}

const SHOTS: Shot[] = [
  {
    title: 'No steel at all',
    label: '',
    x: 0.5, y: 0.5, zoom: 1,
    lines: [
      'There is no steel in this bridge.',
      'It is stone and mortar, it is more than a hundred years old, and trains still cross it every day.',
      'Today we follow the weight of one train through it, from the rail to the ground.',
    ],
  },
  {
    title: 'The load',
    label: 'Engine',
    x: 0.37, y: 0.52, zoom: 2.2,
    lines: [
      'Start with the engine, because it is the heaviest thing here.',
      'All of that weight reaches the rail through a few wheels, each touching a patch the size of a coin.',
      'Rail, sleepers and gravel spread it out, so the stone below never feels a wheel.',
      'What it feels is one broad, even push.',
    ],
  },
  {
    title: 'The arches',
    label: 'Arch',
    x: 0.62, y: 0.58, zoom: 2.2,
    lines: [
      'Now look at the arches.',
      'Stone is very good at being squeezed and very bad at being bent.',
      'A curve of wedges turns weight into squeezing, so each stone is pressed against the next.',
      'Add more weight and, up to a point, the arch only grips harder.',
    ],
  },
  {
    title: 'The piers',
    label: 'Pier',
    x: 0.4, y: 0.84, zoom: 2.1,
    lines: [
      'This is the clever part.',
      'Every arch pushes sideways as well as down.',
      'Its neighbor pushes back the other way, and the two cancel out.',
      'So each pier only has to carry weight straight down, and it can afford to be slender.',
    ],
  },
  {
    title: 'The curve',
    label: 'Inside of the curve',
    x: 0.6, y: 0.62, zoom: 1.45,
    lines: [
      'And why does it bend? Because of the valley.',
      'The line had to meet the hill on both sides, and a curve was the cheapest way to get there.',
      'Each pier is a thin wedge, a little wider on the outside, so the arches can all stay the same.',
      'So a viaduct is a row of arches leaning on each other, all the way to the hillside.',
      'If you want to build one, the card model is linked below. Thanks for watching.',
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

interface Video {
  id: string;
  title: string;
  channel: string;
  followers: number;
  views: string;
  age: string;
  seconds: number;
  photo: string;
  /** What to keep in view when the photograph is cropped to 16:9. */
  focus: string;
  /** How much of it the viewer has already seen, 0 to 1. */
  seen?: number;
  about: string;
}

const MAIN = 'viaduct';
const VIDEOS: Video[] = [
  {id: MAIN, title: 'How a stone viaduct carries a train', channel: 'Load Path', followers: 284_000, views: '1.2M views', age: '3 weeks ago', seconds: MAIN_DURATION, photo: catalog('life-cinema-still'), focus: '50% 50%', about: 'We wait in the fog for the last steam train of the day and follow its weight from the rail to the ground. Filmed in one evening, on one hillside, with one flask of tea.'},
  {id: 'table', title: 'One oak table, four hundred years of practice', channel: 'Oslo Joinery', followers: 91_000, views: '640K views', age: '2 months ago', seconds: 941, photo: catalog('ecom-table-oak'), focus: '50% 58%', seen: 0.62, about: 'Why the top is allowed to move, and what happens to a table when it is not.'},
  {id: 'watch', title: 'What is inside a field watch', channel: 'Bench & Blue', followers: 58_300, views: '312K views', age: '5 days ago', seconds: 1328, photo: catalog('ecom-fieldwatch'), focus: '50% 38%', about: 'A hundred and thirty parts, laid out in the order they come off.'},
  {id: 'bowls', title: 'Forty bowls before lunch', channel: 'Saltfire Studio', followers: 133_000, views: '877K views', age: '1 year ago', seconds: 702, photo: catalog('smb-portrait-editorial'), focus: '50% 26%', about: 'A production potter works a full morning and talks us through her hands.'},
  {id: 'coupe', title: 'Bringing a 1964 coupé back to blue', channel: 'Second Gear', followers: 47_900, views: '1.9M views', age: '8 months ago', seconds: 1604, photo: smb('smb-auto-repair-detailing'), focus: '50% 50%', seen: 0.24, about: 'Eleven coats, ten days of sanding and one fly.'},
  {id: 'chair', title: 'Bending ash without breaking it', channel: 'Oslo Joinery', followers: 91_000, views: '405K views', age: '4 months ago', seconds: 518, photo: catalog('ecom-chair-nordic'), focus: '50% 82%', about: 'Steam, a steel strap and about ninety seconds to get it right.'},
  {id: 'keys', title: 'Building a keyboard that sounds right', channel: 'Clear Switch', followers: 210_000, views: '2.4M views', age: '2 years ago', seconds: 1187, photo: catalog('ecom-keyboard'), focus: '50% 50%', about: 'Same switches, five plates, five very different sounds.'},
  {id: 'lamp', title: 'A lamp base from one lump of clay', channel: 'Saltfire Studio', followers: 133_000, views: '98K views', age: '6 days ago', seconds: 433, photo: catalog('ecom-lamp-ceramic'), focus: '50% 40%', about: 'Thrown, trimmed, drilled and glazed in seven minutes. The kiln took two days.'},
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
  {id: 'c1', author: 'Priya Raman', age: '2 weeks ago', order: 3, likes: 1840, at: CHAPTERS[3].start + 7, isLovedByChannel: true, text: 'I have inspected masonry bridges for eleven years and never had a good answer when people ask why the piers are so thin. Now I send them here.'},
  {id: 'c2', author: 'Tomás Rey', age: '3 weeks ago', order: 1, likes: 926, at: CHAPTERS[1].start + 6, text: 'A whole locomotive standing on something the size of a few coins.'},
  {id: 'c3', author: 'Hanna Lindqvist', age: '6 days ago', order: 5, likes: 412, text: 'My daughter is six and watched this twice. She now holds up the kitchen doorway with her hands and tells us it is working.'},
  {id: 'c4', author: 'Marcus Webb', age: '2 days ago', order: 6, likes: 57, at: CHAPTERS[4].start + 12, text: 'Small question: does a train leaning into the curve push the outside piers harder than the inside ones?'},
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

/** How often people replay each part; the piers are the favourite. */
const REPLAY = Array.from({length: 60}, (_, i) => {
  const t = (i / 59) * MAIN_DURATION;
  const peak = (at: number, width: number, height: number) => height * Math.exp(-(((t - at) / width) ** 2));
  return 0.12 + peak(CHAPTERS[1].start + 8, 7, 0.4) + peak(CHAPTERS[3].start + 8, 8, 0.85) + peak(CHAPTERS[4].start + 14, 9, 0.5) + 0.05 * Math.sin(i * 1.7);
});
const REPLAY_PATH = \`M0 24 \${REPLAY.map((v, i) => \`L\${((i / 59) * 600).toFixed(1)} \${(24 - Math.min(1, v) * 22).toFixed(1)}\`).join(' ')} L600 24Z\`;

// ============= STYLES =============

/** Dusk blue, the color of the valley. Inline: StyleX rewrites light-dark(). */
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

const drift = stylex.keyframes({from: {transform: 'scale(1)'}, to: {transform: 'scale(1.07) translate(-1.2%, 0.6%)'}});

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
  search: {flexGrow: 1, minWidth: 0, maxWidth: 480},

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
  picture: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', objectFit: 'cover'},
  hitArea: {position: 'absolute', inset: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', outline: STAGE_RING, outlineOffset: -4, borderRadius: 'inherit'},
  scrim: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    height: 150,
    pointerEvents: 'none',
    backgroundImage: 'linear-gradient(to top, rgba(4, 6, 10, 0.92), rgba(4, 6, 10, 0.72) 45%, rgba(4, 6, 10, 0))',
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
    bottom: {default: 84, [PHONE]: 78},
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

  // ---- camera ----
  drift: {position: 'absolute', inset: 0, animationName: {default: drift, [CALM]: 'none'}, animationDuration: '16s', animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out'},
  paused: {animationPlayState: 'paused'},
  camera: {position: 'absolute', inset: 0, transformOrigin: '0 0', transitionProperty: 'transform', transitionDuration: {default: '1100ms', [CALM]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.6, 0, 0.2, 1)'},
  still: {transitionDuration: '0ms'},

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

/** Centers the shot’s point without ever showing past the edge of the photograph. */
function cameraAt({x, y, zoom}: Shot): CSSProperties {
  const slide = (share: number) => clamp(50 - share * zoom * 100, 100 - zoom * 100, 0);
  return {transform: \`translate(\${slide(x)}%, \${slide(y)}%) scale(\${zoom})\`};
}

/** The main video: one photograph, seen from a new place in each chapter. */
function Footage({shot, isPlaying = false, isStill = false}: {shot: number; isPlaying?: boolean; isStill?: boolean}) {
  return (
    <div aria-hidden="true" {...stylex.props(!isStill && s.drift, !isPlaying && s.paused)}>
      <div style={cameraAt(SHOTS[shot])} {...stylex.props(s.camera, isStill && s.still)}>
        <img src={VIDEOS[0].photo} alt="" draggable={false} {...stylex.props(s.picture)} />
      </div>
    </div>
  );
}

function Picture({video}: {video: Video}) {
  return <img src={video.photo} alt="" draggable={false} style={{objectPosition: video.focus}} {...stylex.props(s.picture)} />;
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

  const isMain = video.id === MAIN;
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
      {isMain ? <Footage shot={shot} isPlaying={isPlaying} /> : <Picture video={video} />}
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
                {isMain ? <Footage shot={shotAt(hover)} isStill /> : <Picture video={video} />}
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
            <Picture video={v} />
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
                    Load Path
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
  const [videoId, setVideoId] = useState(MAIN);
  const [pos, setPos] = useState(LINES[0].start + 1.4);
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
  const [threads, setThreads] = useState<Record<string, Comment[]>>({[MAIN]: INITIAL_COMMENTS});

  const video = VIDEOS.find(v => v.id === videoId) ?? VIDEOS[0];
  const isMain = video.id === MAIN;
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
                        <Footage shot={i} isStill />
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