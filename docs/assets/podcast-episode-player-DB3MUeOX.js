var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Earshot — a podcast episode you read and listen to at the same time.
 *
 * Frame: header 56 | episode column 420 + transcript (fill) | player 112.
 * One playhead (seconds) drives everything: the words light up as they are
 * spoken, the chapter list fills, the waveform moves and the speaker name in
 * the player changes. Clicking a sentence, a chapter, a saved moment or the
 * waveform seeks that same playhead.
 *
 * Timing: sentence starts are derived from word counts at a fixed speaking
 * rate, so transcript, chapters and total length always agree.
 *
 * Responsive contract:
 *   >=1024px  episode column beside the transcript
 *   <1024px   one column; Transcript becomes the first tab
 *   <768px    the player stacks: title, waveform, then 44px transport
 *
 * Fixture policy: fixed text, seeded waveform, inline SVG artwork, no audio.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  BookmarkIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronUpIcon,
  LocateFixedIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';

// ============= DATA =============

type SpeakerId = 'maya' | 'andre';

const SPEAKERS: Record<SpeakerId, {name: string; role: string}> = {
  maya: {name: 'Maya Chen', role: 'Host'},
  andre: {name: 'Andre Okafor', role: 'Guest, Duet'},
};

const EPISODE = {
  show: 'Signal Path',
  number: 87,
  title: 'Designing for latency',
  date: 'June 24, 2026',
  blurb:
    'Andre Okafor builds software that lets musicians rehearse in different cities. He explains what delay does to people, and what you can do when you cannot remove it.',
};

interface RawChapter {
  title: string;
  cues: Array<{by: SpeakerId; text: string}>;
}

const SCRIPT: RawChapter[] = [
  {
    title: 'Why a pause feels rude',
    cues: [
      {by: 'maya', text: 'This is Signal Path, the show about how things get built. I am Maya Chen. My guest makes software for musicians who are not in the same room. Andre, welcome.'},
      {by: 'andre', text: 'Thank you. And sorry in advance if I talk over you. We are about ninety milliseconds apart right now.'},
      {by: 'maya', text: 'Is that enough to notice?'},
      {by: 'andre', text: 'You would not call it a delay. You would say I seem a bit cold today. People do not hear latency. They hear a person who waits too long before laughing.'},
      {by: 'maya', text: 'So the network gets blamed on the guest.'},
      {by: 'andre', text: 'Every time. That is why I think of delay as a social problem first, and an engineering problem second.'},
    ],
  },
  {
    title: 'The ten meter rule',
    cues: [
      {by: 'maya', text: 'Give me the musical version. How late can a drummer be before the band falls apart?'},
      {by: 'andre', text: 'Around thirty milliseconds. Sound covers about ten meters in that time, so it is the same as standing at opposite ends of a stage. Players manage that. Past thirty, each of them slows down a little to wait for the other. Then the whole song drags.'},
      {by: 'maya', text: 'Both people are being polite, and the tempo dies.'},
      {by: 'andre', text: 'Exactly that. We measured one string quartet losing eleven beats per minute over a single verse. Nobody made a mistake.'},
      {by: 'maya', text: 'What did you do about it?'},
      {by: 'andre', text: 'We stopped sending sound first. We send the count. Every player hears a local click that is already corrected for the distance, and the music lands on top of it.'},
    ],
  },
  {
    title: 'Hiding the wait',
    cues: [
      {by: 'maya', text: 'Most of our listeners do not build for musicians. They have a button, and a server that is slow. What carries over?'},
      {by: 'andre', text: 'Answer the hand before you answer the question. When someone presses a button, something has to move within a tenth of a second. It does not need to be the result. It only has to say, I felt that.'},
      {by: 'maya', text: 'And after the tenth of a second?'},
      {by: 'andre', text: 'Then show the shape of what is coming. If you know it is a list of five things, draw five things. Do not draw a spinner. A spinner tells me that you do not know either.'},
      {by: 'maya', text: 'I have shipped a lot of spinners.'},
      {by: 'andre', text: 'We all have. I still ship them. But I treat each one as a note that says, come back and learn what happens here.'},
    ],
  },
  {
    title: 'When faster is worse',
    cues: [
      {by: 'maya', text: 'Is there a case where you made something slower on purpose?'},
      {by: 'andre', text: 'Yes. We had a button that moved the whole band to a new take. It was instant, and people hated it. They pressed it, everything changed, and they were not sure it was their doing.'},
      {by: 'maya', text: 'So what did you add?'},
      {by: 'andre', text: 'One bar of count in. About two seconds. Complaints stopped that week. Nobody asked for it to be slower. They asked to be ready.'},
      {by: 'maya', text: 'That is a lovely distinction.'},
    ],
  },
  {
    title: 'One thing to try this week',
    cues: [
      {by: 'maya', text: 'Leave us with some homework.'},
      {by: 'andre', text: 'Take the screen you use most. Add half a second of delay to every request, only on your machine. Then do your real work with it for a day.'},
      {by: 'maya', text: 'That sounds awful.'},
      {by: 'andre', text: 'It is. By lunch you will have a list of everything your product forgets to tell people. That list is worth more than the half second.'},
      {by: 'maya', text: 'Andre Okafor, thank you. Notes and links are on the episode page. Next week, we visit a lighthouse that has not had a keeper since 1988.'},
    ],
  },
];

interface Sentence {
  id: number;
  cue: number;
  words: string[];
  start: number;
  end: number;
}
interface Cue {
  id: number;
  chapter: number;
  by: SpeakerId;
  start: number;
  sentences: Sentence[];
}
interface Chapter {
  title: string;
  start: number;
  end: number;
}

const SECONDS_PER_WORD = 0.36;

function buildTimeline(): {cues: Cue[]; chapters: Chapter[]; sentences: Sentence[]; duration: number} {
  const cues: Cue[] = [];
  const chapters: Chapter[] = [];
  const sentences: Sentence[] = [];
  let clock = 0;
  SCRIPT.forEach((chapter, chapterIndex) => {
    const chapterStart = clock;
    chapter.cues.forEach(raw => {
      const cue: Cue = {id: cues.length, chapter: chapterIndex, by: raw.by, start: clock, sentences: []};
      for (const text of raw.text.match(/[^.?!]+[.?!]+/g) ?? [raw.text]) {
        const words = text.trim().split(/\\s+/);
        const start = clock;
        clock += words.length * SECONDS_PER_WORD + 0.45;
        const sentence: Sentence = {id: sentences.length, cue: cue.id, words, start, end: clock};
        cue.sentences.push(sentence);
        sentences.push(sentence);
      }
      clock += 0.3;
      cues.push(cue);
    });
    chapters.push({title: chapter.title, start: chapterStart, end: clock});
  });
  return {cues, chapters, sentences, duration: clock};
}

const {cues: CUES, chapters: CHAPTERS, sentences: SENTENCES, duration: DURATION} = buildTimeline();

const NOTES: Array<{title: string; detail: string; chapter: number}> = [
  {title: 'Ensemble timing over distance', detail: 'The paper behind the thirty millisecond limit', chapter: 1},
  {title: 'How Duet keeps a shared count', detail: 'Andre’s write-up, with recordings of the quartet', chapter: 1},
  {title: 'Skeletons, spinners and honesty', detail: 'Maya’s essay from the spring issue', chapter: 2},
  {title: 'A network throttling checklist', detail: 'One page, made for the homework', chapter: 4},
];

const BAR_COUNT = 180;
/** Seeded speech-like waveform: louder mid-sentence, quiet at sentence ends. */
const WAVE: number[] = Array.from({length: BAR_COUNT}, (_, i) => {
  const t = ((i + 0.5) / BAR_COUNT) * DURATION;
  const sentence = SENTENCES.find(s => t < s.end) ?? SENTENCES[SENTENCES.length - 1];
  const phase = (t - sentence.start) / (sentence.end - sentence.start);
  const seed = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
  const body = Math.sin(Math.PI * Math.min(1, Math.max(0, phase)));
  return 0.16 + 0.84 * (0.25 + 0.75 * seed) * (0.45 + 0.55 * body);
});

const SPEEDS = [0.8, 1, 1.25, 1.5, 2];

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds + 0.001));
  return \`\${Math.floor(s / 60)}:\${String(s % 60).padStart(2, '0')}\`;
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const plainText = (s: Sentence) => s.words.join(' ');

// ============= STYLES =============

/** Colors sampled from the cover. Inline because StyleX rewrites light-dark(). */
const ART_VARS = {
  '--ear-ink': 'light-dark(#AF3A14, #FF9D74)',
  '--ear-on': 'light-dark(#FFFFFF, #2C0F04)',
  '--ear-soft': 'light-dark(rgba(175, 58, 20, 0.1), rgba(255, 157, 116, 0.16))',
  '--ear-wash': 'light-dark(#FBEFE9, #241A17)',
  '--ear-dim': 'light-dark(#6A7681, #888F98)',
  '--ear-wave': 'light-dark(#C5CCD3, #50545B)',
  '--ear-hit': 'light-dark(#FFE08A, #6B4F00)',
} as CSSProperties;

const NARROW = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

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
  row: {display: 'flex', alignItems: 'center'},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 56,
    flexShrink: 0,
    paddingInline: {default: 20, [PHONE]: 12},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  brandMark: {display: 'block', width: 28, height: 28, color: 'var(--ear-ink)'},
  headerSearch: {width: {default: 280, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}},

  body: {display: 'flex', flexGrow: 1, minHeight: 0},

  // ---- episode column ----
  episode: {
    display: 'flex',
    flexDirection: 'column',
    width: {default: 420, [NARROW]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    overflowY: 'auto',
    backgroundColor: 'var(--ear-wash)',
    borderInlineEndWidth: {default: 1, [NARROW]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  episodeHead: {
    display: 'grid',
    gridTemplateColumns: {default: '152px minmax(0, 1fr)', [PHONE]: '112px minmax(0, 1fr)'},
    columnGap: {default: 20, [PHONE]: 16},
    alignItems: 'end',
    padding: {default: 24, [PHONE]: 16},
    paddingBottom: {default: 16, [PHONE]: 12},
  },
  cover: {display: 'block', width: '100%', aspectRatio: '1', borderRadius: 'var(--radius-element)', boxShadow: 'var(--shadow-high)'},
  showName: {color: 'var(--ear-ink)', fontWeight: 600},
  title: {
    marginBlock: 4,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '1.75rem', [PHONE]: '1.375rem'},
    lineHeight: {default: '32px', [PHONE]: '26px'},
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  actions: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: {default: 24, [PHONE]: 16}, paddingBottom: 16},
  brandButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    paddingInline: 20,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ear-ink)',
    color: 'var(--ear-on)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.08)'},
  },
  blurb: {paddingInline: {default: 24, [PHONE]: 16}, paddingBottom: 16, color: 'var(--color-text-secondary)', display: {default: 'block', [PHONE]: 'none'}},
  tabs: {paddingInline: {default: 16, [PHONE]: 8}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  tabBody: {padding: {default: 12, [PHONE]: 8}, display: 'flex', flexDirection: 'column', gap: 2},

  // ---- chapter rows ----
  chapter: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 8,
    width: '100%',
    minHeight: 48,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
    overflow: 'hidden',
  },
  chapterOn: {backgroundColor: {default: 'var(--ear-soft)', [HOVER]: {default: 'var(--ear-soft)', ':hover': 'var(--ear-soft)'}}, fontWeight: 600},
  chapterFill: {position: 'absolute', insetInlineStart: 0, bottom: 0, width: '100%', height: 3, backgroundColor: 'var(--ear-ink)', transformOrigin: 'left center'},
  fill: (scale: number) => ({transform: \`scaleX(\${scale})\`}),
  time: {fontSize: '0.8125rem', fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  timeOn: {color: 'var(--ear-ink)', fontWeight: 600},
  doneTick: {display: 'inline-flex', color: 'var(--ear-ink)'},

  item: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 8,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  itemMain: {
    display: 'block',
    width: '100%',
    padding: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  itemMeta: {display: 'block', fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  notesIntro: {paddingInline: 12, paddingBlock: 8, color: 'var(--color-text-secondary)'},

  // ---- transcript ----
  reader: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, minHeight: 0},
  readerInline: {backgroundColor: 'var(--color-background-surface)', flexGrow: 1},
  readerScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain'},
  readerInner: {maxWidth: 720, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingTop: {default: 32, [PHONE]: 16}, paddingBottom: {default: 220, [PHONE]: 96}},
  chapterHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 40,
    marginBottom: 20,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: '0.9375rem',
    fontWeight: 600,
  },
  chapterHeadFirst: {marginTop: 0},
  cue: {display: 'grid', gridTemplateColumns: {default: '32px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 16, marginBottom: 28},
  cueAvatar: {paddingTop: 2, display: {default: 'block', [PHONE]: 'none'}},
  monogram: {
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ear-soft)',
    color: 'var(--ear-ink)',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  monogramGuest: {backgroundColor: 'var(--ear-ink)', color: 'var(--ear-on)'},
  cueHead: {display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, fontSize: '0.875rem'},
  cueTime: {
    borderWidth: 0,
    paddingInline: 4,
    paddingBlock: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--ear-ink)'},
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    borderRadius: 4,
    outline: RING,
  },
  line: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: '1.375rem', [PHONE]: '1.25rem'},
    lineHeight: {default: '33px', [PHONE]: '30px'},
    fontWeight: 500,
    letterSpacing: '-0.01em',
    color: 'var(--ear-dim)',
  },
  sentence: {
    cursor: 'pointer',
    borderRadius: 4,
    color: {default: 'inherit', [HOVER]: {default: 'inherit', ':hover': 'var(--color-text-primary)'}},
    transitionProperty: 'color',
    transitionDuration: {default: '180ms', [CALM]: '0ms'},
  },
  spoken: {color: 'var(--color-text-primary)'},
  word: {transitionProperty: 'color', transitionDuration: {default: '120ms', [CALM]: '0ms'}},
  wordNow: {color: 'var(--ear-ink)'},
  hit: {backgroundColor: 'var(--ear-hit)', color: 'var(--color-text-primary)', borderRadius: 4},
  hitNow: {boxShadow: '0 0 0 2px var(--ear-ink)'},
  jumpBack: {position: 'absolute', bottom: 16, insetInline: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none'},
  jumpButton: {
    pointerEvents: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingInline: 16,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-popover)',
    color: 'var(--color-text-primary)',
    boxShadow: 'var(--shadow-high)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },

  // ---- player ----
  player: {
    display: 'grid',
    gridTemplateColumns: {default: '260px minmax(0, 1fr) 260px', [NARROW]: '200px minmax(0, 1fr) 176px', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    rowGap: 8,
    alignItems: 'center',
    flexShrink: 0,
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlock: {default: 12, [PHONE]: 10},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  nowPlaying: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  thumb: {display: 'block', width: {default: 56, [PHONE]: 40}, height: {default: 56, [PHONE]: 40}, borderRadius: 'var(--radius-inner)', flexShrink: 0},
  center: {display: 'flex', flexDirection: {default: 'column', [PHONE]: 'column-reverse'}, gap: 6, minWidth: 0},
  transport: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: {default: 12, [PHONE]: 24}},
  skip: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 36, [PHONE]: 44},
    height: {default: 36, [PHONE]: 44},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: RING,
  },
  playButton: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 44, [PHONE]: 52},
    height: {default: 44, [PHONE]: 52},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ear-ink)',
    color: 'var(--ear-on)',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.08)'},
  },
  scrubRow: {display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) 40px', alignItems: 'center', columnGap: 8, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  end: {textAlign: 'end'},
  scrub: {position: 'relative', height: 36, cursor: 'pointer', touchAction: 'none', outline: RING, outlineOffset: 2, borderRadius: 4},
  waveSvg: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', overflow: 'visible'},
  head: {position: 'absolute', top: -2, bottom: -2, width: 2, marginInlineStart: -1, borderRadius: 2, backgroundColor: 'var(--ear-ink)', pointerEvents: 'none'},
  at: (pct: number) => ({left: \`\${pct}%\`}),
  chapterCut: {position: 'absolute', top: 0, bottom: 0, width: 4, marginInlineStart: -2, backgroundColor: 'var(--color-background-surface)', pointerEvents: 'none'},
  pin: {
    position: 'absolute',
    top: -7,
    width: 16,
    height: 16,
    marginInlineStart: -8,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--ear-ink)',
    cursor: 'pointer',
    outline: RING,
    borderRadius: 4,
  },
  preview: {
    position: 'absolute',
    bottom: 44,
    width: 220,
    boxSizing: 'border-box',
    paddingInline: 12,
    paddingBlock: 8,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    color: 'var(--color-text-primary)',
    pointerEvents: 'none',
    zIndex: 3,
    fontSize: '0.8125rem',
    lineHeight: '18px',
  },
  previewAt: (pct: number) => ({left: \`clamp(0px, calc(\${pct}% - 110px), calc(100% - 220px))\`}),
  extras: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', justifyContent: 'flex-end', gap: 4},
  volume: {width: 84, display: {default: 'block', [NARROW]: 'none'}},
  phoneOnly: {display: {default: 'none', [PHONE]: 'inline-flex'}},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},
});

// ============= ARTWORK =============

/** Signal Path cover: one signal bending through five bands. */
function Cover({xstyle}: {xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Signal Path cover art" {...stylex.props(xstyle)}>
      <defs>
        <linearGradient id="sp-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFB37A" />
          <stop offset="0.5" stopColor="#E8552B" />
          <stop offset="1" stopColor="#8E1F2F" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="10" fill="url(#sp-sky)" />
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <path
          key={i}
          d={\`M-10 \${70 + i * 15} C 40 \${70 + i * 15}, 52 \${30 + i * 20}, 92 \${52 + i * 15} S 150 \${118 + i * 7}, 210 \${64 + i * 16}\`}
          fill="none"
          stroke={i === 3 ? '#FFF3E6' : '#3B0D1E'}
          strokeWidth={i === 3 ? 6 : 4}
          strokeLinecap="round"
          opacity={i === 3 ? 1 : 0.28 + i * 0.06}
        />
      ))}
      <circle cx="146" cy="46" r="20" fill="#FFF3E6" />
      <text x="16" y="34" fill="#FFF3E6" fontFamily="var(--font-family-heading)" fontWeight="800" fontSize="19" letterSpacing="-0.4">
        Signal
      </text>
      <text x="16" y="54" fill="#FFF3E6" fontFamily="var(--font-family-heading)" fontWeight="800" fontSize="19" letterSpacing="-0.4">
        Path
      </text>
    </svg>
  );
}

function EarshotMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M5 13a9 9 0 1 1 15 6.7c-2 1.8-2.4 2.6-3 4.1-.7 1.7-3.7 2.4-5.200.3" />
        <path d="M10 13a4 4 0 1 1 6.4 3.2" />
      </g>
    </svg>
  );
}

/** Circular skip arrow with the seconds inside. */
function SkipGlyph({seconds, isForward}: {seconds: number; isForward: boolean}) {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
      <g transform={isForward ? undefined : 'translate(28 0) scale(-1 1)'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 4.5a10 10 0 1 0 8.7 5" />
        <path d="M14 1.5l3.2 3-3.2 3" />
      </g>
      <text x="14" y="18" textAnchor="middle" fill="currentColor" fontFamily="var(--font-family-body)" fontSize="9.5" fontWeight="700">
        {seconds}
      </text>
    </svg>
  );
}

// ============= PIECES =============

interface Moment {
  id: string;
  sentence: number;
}

const WAVE_PATH = WAVE.map((h, i) => {
  const x = (i + 0.5) * 4;
  return \`M\${x} \${(18 - h * 16).toFixed(1)}V\${(18 + h * 16).toFixed(1)}\`;
}).join('');

function WaveScrubber({pos, moments, onSeek}: {pos: number; moments: Moment[]; onSeek: (t: number) => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pct = (pos / DURATION) * 100;

  const timeAt = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return 0;
    return clamp((clientX - box.left) / box.width, 0, 1) * DURATION;
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const t = timeAt(event.clientX);
    setHover(t);
    if (event.buttons === 1) onSeek(t);
  };
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {ArrowRight: 5, ArrowLeft: -5, ArrowUp: 15, ArrowDown: -15};
    if (event.key in step) onSeek(clamp(pos + step[event.key], 0, DURATION));
    else if (event.key === 'Home') onSeek(0);
    else if (event.key === 'End') onSeek(DURATION);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const hoverSentence = hover === null ? null : SENTENCES.find(x => hover < x.end) ?? null;
  const hoverChapter = hover === null ? null : CHAPTERS.find(c => hover < c.end) ?? null;

  return (
    <div style={{position: 'relative'}}>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Seek in episode"
        aria-valuemin={0}
        aria-valuemax={Math.round(DURATION)}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={\`\${clock(pos)} of \${clock(DURATION)}\`}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          onSeek(timeAt(event.clientX));
        }}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        {...stylex.props(s.scrub)}>
        <svg viewBox={\`0 0 \${BAR_COUNT * 4} 36\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.waveSvg)}>
          <path d={WAVE_PATH} stroke="var(--ear-wave)" strokeWidth="2.2" />
          <path d={WAVE_PATH} stroke="var(--ear-ink)" strokeWidth="2.2" style={{clipPath: \`inset(0 \${100 - pct}% 0 0)\`}} />
        </svg>
        {CHAPTERS.slice(1).map(c => (
          <span key={c.title} aria-hidden="true" {...stylex.props(s.chapterCut, s.at((c.start / DURATION) * 100))} />
        ))}
        <span aria-hidden="true" {...stylex.props(s.head, s.at(pct))} />
      </div>
      {/* Siblings of the slider: a slider role hides the buttons inside it. */}
      {moments.map(m => (
        <button
          key={m.id}
          type="button"
          aria-label={\`Saved moment at \${clock(SENTENCES[m.sentence].start)}\`}
          onClick={() => onSeek(SENTENCES[m.sentence].start)}
          {...stylex.props(s.pin, s.at((SENTENCES[m.sentence].start / DURATION) * 100))}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M4.5 1.5h7v9L8 8l-3.5 2.5z" fill="currentColor" stroke="var(--color-background-surface)" strokeWidth="1.5" />
          </svg>
        </button>
      ))}
      {hover !== null && hoverSentence && hoverChapter && (
        <div {...stylex.props(s.preview, s.previewAt((hover / DURATION) * 100))}>
          <div style={{fontWeight: 600}}>
            {clock(hover)} <span {...stylex.props(s.secondary)}>{hoverChapter.title}</span>
          </div>
          <div {...stylex.props(s.secondary, s.truncate)}>{plainText(hoverSentence)}</div>
        </div>
      )}
    </div>
  );
}

function ChapterRows({pos, onSeek}: {pos: number; onSeek: (t: number) => void}) {
  return (
    <>
      {CHAPTERS.map(chapter => {
        const progress = clamp((pos - chapter.start) / (chapter.end - chapter.start), 0, 1);
        const isOn = pos >= chapter.start && pos < chapter.end;
        return (
          <button
            key={chapter.title}
            type="button"
            aria-current={isOn ? 'true' : undefined}
            onClick={() => onSeek(chapter.start)}
            {...stylex.props(s.chapter, isOn && s.chapterOn)}>
            <span {...stylex.props(s.time, isOn && s.timeOn)}>{clock(chapter.start)}</span>
            <span {...stylex.props(s.truncate)}>{chapter.title}</span>
            {progress >= 1 ? (
              <span {...stylex.props(s.doneTick)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" label="Played" />
              </span>
            ) : (
              <span {...stylex.props(s.time)}>{isOn ? \`\${clock(chapter.end - pos)} left\` : clock(chapter.end - chapter.start)}</span>
            )}
            {isOn && <span aria-hidden="true" {...stylex.props(s.chapterFill, s.fill(progress))} />}
          </button>
        );
      })}
    </>
  );
}

function NotesList({onSeek}: {onSeek: (t: number) => void}) {
  return (
    <>
      <div {...stylex.props(s.notesIntro)}>Mentioned in this episode. Select one to hear where it comes up.</div>
      {NOTES.map(note => (
        <div key={note.title} {...stylex.props(s.item)}>
          <button type="button" onClick={() => onSeek(CHAPTERS[note.chapter].start)} {...stylex.props(s.itemMain)}>
            {note.title}
            <span {...stylex.props(s.itemMeta)}>
              {note.detail}, {clock(CHAPTERS[note.chapter].start)}
            </span>
          </button>
        </div>
      ))}
    </>
  );
}

function SavedList({moments, onSeek, onRemove}: {moments: Moment[]; onSeek: (t: number) => void; onRemove: (id: string) => void}) {
  if (moments.length === 0) {
    return (
      <EmptyState
        isCompact
        icon={<Icon icon={BookmarkIcon} />}
        title="No saved moments"
        description="Press the bookmark in the player to keep the line you just heard."
      />
    );
  }
  return (
    <>
      {moments.map(m => {
        const sentence = SENTENCES[m.sentence];
        return (
          <div key={m.id} {...stylex.props(s.item)}>
            <button type="button" onClick={() => onSeek(sentence.start)} {...stylex.props(s.itemMain)}>
              “{plainText(sentence)}”
              <span {...stylex.props(s.itemMeta)}>
                {SPEAKERS[CUES[sentence.cue].by].name}, {clock(sentence.start)}
              </span>
            </button>
            <IconButton label="Remove saved moment" variant="ghost" size="sm" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => onRemove(m.id)} />
          </div>
        );
      })}
    </>
  );
}

interface TranscriptProps {
  pos: number;
  isPlaying: boolean;
  isFollowing: boolean;
  onFollowChange: (value: boolean) => void;
  hits: number[];
  hitNow: number | null;
  onSeek: (t: number) => void;
}

function Transcript({pos, isPlaying, isFollowing, onFollowChange, hits, hitNow, onSeek}: TranscriptProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const active = SENTENCES.find(x => pos < x.end) ?? SENTENCES[SENTENCES.length - 1];
  const target = hitNow ?? (isFollowing ? active.id : null);
  const isFirst = useRef(true);

  useEffect(() => {
    if (target === null) return;
    const box = scroller.current;
    const line = box?.querySelector<HTMLElement>(\`[data-sentence="\${target}"]\`);
    if (!box || !line) return;
    const top = line.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight * 0.32;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({top, behavior: isFirst.current || calm ? 'auto' : 'smooth'});
    isFirst.current = false;
  }, [target]);

  return (
    <section aria-label="Transcript" {...stylex.props(s.reader)}>
      <div
        ref={scroller}
        onWheel={() => isFollowing && onFollowChange(false)}
        onTouchMove={() => isFollowing && onFollowChange(false)}
        {...stylex.props(s.readerScroll)}>
        <div {...stylex.props(s.readerInner)}>
          {CUES.map((cue, i) => {
            const isNewChapter = i === 0 || CUES[i - 1].chapter !== cue.chapter;
            return (
              <div key={cue.id}>
                {isNewChapter && (
                  <h2 {...stylex.props(s.chapterHead, i === 0 && s.chapterHeadFirst)}>
                    {CHAPTERS[cue.chapter].title}
                    <span {...stylex.props(s.time)}>{clock(cue.start)}</span>
                  </h2>
                )}
                <div {...stylex.props(s.cue)}>
                  <div {...stylex.props(s.cueAvatar)}>
                    <span aria-hidden="true" {...stylex.props(s.monogram, cue.by === 'andre' && s.monogramGuest)}>
                      {SPEAKERS[cue.by].name.split(' ').map(part => part[0]).join('')}
                    </span>
                  </div>
                  <div>
                    <div {...stylex.props(s.cueHead)}>
                      <span style={{fontWeight: 600}}>{SPEAKERS[cue.by].name}</span>
                      <button type="button" aria-label={\`Play from \${clock(cue.start)}\`} onClick={() => onSeek(cue.start)} {...stylex.props(s.cueTime)}>
                        {clock(cue.start)}
                      </button>
                    </div>
                    <p {...stylex.props(s.line)}>
                      {cue.sentences.map(sentence => {
                        const isActive = sentence.id === active.id;
                        const wordAt = isActive ? Math.floor((pos - sentence.start) / SECONDS_PER_WORD) : -1;
                        return (
                          <span
                            key={sentence.id}
                            data-sentence={sentence.id}
                            onClick={() => onSeek(sentence.start)}
                            {...stylex.props(s.sentence, hits.includes(sentence.id) && s.hit, hitNow === sentence.id && s.hitNow)}>
                            {isActive
                              ? sentence.words.map((word, w) => (
                                  <span key={w} {...stylex.props(s.word, w <= wordAt && s.spoken, isPlaying && w === wordAt && s.wordNow)}>
                                    {word}{' '}
                                  </span>
                                ))
                              : \`\${plainText(sentence)} \`}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!isFollowing && (
        <div {...stylex.props(s.jumpBack)}>
          <button type="button" onClick={() => onFollowChange(true)} {...stylex.props(s.jumpButton)}>
            <Icon icon={LocateFixedIcon} size="sm" color="inherit" />
            Back to {clock(pos)}
          </button>
        </div>
      )}
    </section>
  );
}

// ============= PAGE =============

type TabId = 'transcript' | 'chapters' | 'notes' | 'saved';

function EpisodePlayer() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const [pos, setPos] = useState(() => SENTENCES[18].start + 2.3);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const [isFollowingShow, setIsFollowingShow] = useState(false);
  const [isFollowing, setIsFollowing] = useState(true);
  const [tab, setTab] = useState<TabId>('transcript');
  const [query, setQuery] = useState('');
  const [hitIndex, setHitIndex] = useState(0);
  const [moments, setMoments] = useState<Moment[]>([{id: 'm1', sentence: 9}]);

  const seek = useCallback((t: number) => {
    setPos(clamp(t, 0, DURATION - 0.05));
    setIsFollowing(true);
  }, []);

  const toggle = useCallback(() => {
    setPos(p => (p >= DURATION - 0.1 ? 0 : p));
    setIsPlaying(p => !p);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setPos(p => Math.min(DURATION - 0.05, p + 0.1 * speed)), 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed]);

  // The playhead stops itself at the sleep mark or the end of the episode.
  useEffect(() => {
    if (!isPlaying) return;
    if (sleepAt !== null && pos >= sleepAt) {
      setIsPlaying(false);
      setSleepAt(null);
      toast({body: 'Paused by the sleep timer'});
    } else if (pos >= DURATION - 0.06) {
      setIsPlaying(false);
    }
  }, [isPlaying, pos, sleepAt, toast]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || el.closest('input, textarea, [role="slider"], [role="menu"], [role="tab"]')) return;
      if (event.key === ' ' && !el.closest('button, a')) {
        event.preventDefault();
        toggle();
      } else if (event.key === 'ArrowLeft') seek(pos - 15);
      else if (event.key === 'ArrowRight') seek(pos + 30);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pos, seek, toggle]);

  const active = SENTENCES.find(x => pos < x.end) ?? SENTENCES[SENTENCES.length - 1];
  const speaker = SPEAKERS[CUES[active.cue].by];
  const chapter = CHAPTERS[CUES[active.cue].chapter];
  const isSaved = moments.some(m => m.sentence === active.id);

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return SENTENCES.filter(x => plainText(x).toLowerCase().includes(q)).map(x => x.id);
  }, [query]);
  const hitNow = hits.length > 0 ? hits[hitIndex % hits.length] : null;
  const stepHit = (by: number) => hits.length > 0 && setHitIndex(i => (i + by + hits.length) % hits.length);

  const saveMoment = () => {
    if (isSaved) {
      setMoments(list => list.filter(m => m.sentence !== active.id));
      return;
    }
    setMoments(list => [...list, {id: \`m-\${active.id}\`, sentence: active.id}].sort((a, b) => a.sentence - b.sentence));
    toast({body: \`Saved the line at \${clock(active.start)}\`});
  };

  const removeMoment = (id: string) => setMoments(list => list.filter(m => m.id !== id));
  // On wide screens the transcript has its own column, so that tab falls away.
  const view: TabId = !isNarrow && tab === 'transcript' ? 'chapters' : tab;

  const transcript = (
    <Transcript
      pos={pos}
      isPlaying={isPlaying}
      isFollowing={isFollowing && hitNow === null}
      onFollowChange={value => {
        setIsFollowing(value);
        if (value) setQuery('');
      }}
      hits={hits}
      hitNow={hitNow}
      onSeek={seek}
    />
  );

  const speedMenu = (
    <DropdownMenu
      button={{label: \`Playback speed, \${speed} times\`, variant: 'ghost', children: \`\${speed}×\`}}
      hasChevron={false}
      placement="above"
      items={SPEEDS.map(value => ({
        label: value === 1 ? '1× normal' : \`\${value}×\`,
        endContent: value === speed ? <Icon icon={CheckIcon} size="sm" /> : undefined,
        onClick: () => setSpeed(value),
      }))}
    />
  );

  return (
    <div style={ART_VARS} {...stylex.props(s.root)}>
      <header {...stylex.props(s.header)}>
        <div {...stylex.props(s.brand)}>
          <EarshotMark />
          <span {...stylex.props(s.hideOnPhone)}>Earshot</span>
        </div>
        <span {...stylex.props(s.hideOnPhone)}>
          <Button label="Signal Path" variant="ghost" size="sm" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => toast({body: 'The show page is not part of this demo'})}>
            All episodes
          </Button>
        </span>
        <div {...stylex.props(s.grow, s.hideOnPhone)} />
        {hits.length > 0 && (
          <div {...stylex.props(s.row)}>
            <span aria-live="polite" {...stylex.props(s.secondary, s.tabular)}>
              {(hitIndex % hits.length) + 1} of {hits.length}
            </span>
            <IconButton label="Previous match" variant="ghost" size="sm" icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => stepHit(-1)} />
            <IconButton label="Next match" variant="ghost" size="sm" icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => stepHit(1)} />
          </div>
        )}
        {query.trim().length > 1 && hits.length === 0 && (
          <span aria-live="polite" {...stylex.props(s.secondary)}>
            No matches
          </span>
        )}
        <div {...stylex.props(s.headerSearch)}>
          <TextInput
            label="Search the transcript"
            isLabelHidden
            placeholder="Search the transcript"
            startIcon={SearchIcon}
            value={query}
            hasClear
            onChange={value => {
              setQuery(value);
              setHitIndex(0);
              if (isNarrow && value) setTab('transcript');
            }}
            onEnter={() => stepHit(1)}
          />
        </div>
      </header>

      <div {...stylex.props(s.body)}>
        <aside aria-label="Episode" {...stylex.props(s.episode)}>
          <div {...stylex.props(s.episodeHead)}>
            <Cover xstyle={s.cover} />
            <div>
              <div {...stylex.props(s.showName)}>{EPISODE.show}</div>
              <h1 {...stylex.props(s.title)}>{EPISODE.title}</h1>
              <Text type="supporting" color="secondary">
                Episode {EPISODE.number}, {Math.round(DURATION / 60)} min
                <br />
                {EPISODE.date}
              </Text>
            </div>
          </div>
          <div {...stylex.props(s.actions)}>
            <button type="button" onClick={toggle} {...stylex.props(s.brandButton)}>
              <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" fill="currentColor" />
              {isPlaying ? 'Pause' : 'Resume'}
            </button>
            <Button
              label={isFollowingShow ? 'Following' : 'Follow show'}
              variant="ghost"
              size="lg"
              icon={<Icon icon={isFollowingShow ? CheckIcon : PlusIcon} size="sm" />}
              onClick={() => setIsFollowingShow(v => !v)}
            />
          </div>
          <div {...stylex.props(s.blurb)}>{EPISODE.blurb}</div>
          <div {...stylex.props(s.tabs)}>
            <TabList value={view} onChange={value => setTab(value as TabId)} aria-label="Episode details">
              {isNarrow && <Tab value="transcript" label="Transcript" />}
              <Tab value="chapters" label="Chapters" />
              <Tab value="notes" label="Notes" />
              <Tab value="saved" label={moments.length > 0 ? \`Saved \${moments.length}\` : 'Saved'} />
            </TabList>
          </div>
          {view === 'transcript' ? (
            <div {...stylex.props(s.reader, s.readerInline)}>{transcript}</div>
          ) : (
            <div {...stylex.props(s.tabBody)}>
              {view === 'chapters' && <ChapterRows pos={pos} onSeek={seek} />}
              {view === 'notes' && <NotesList onSeek={seek} />}
              {view === 'saved' && <SavedList moments={moments} onSeek={seek} onRemove={removeMoment} />}
            </div>
          )}
        </aside>
        {!isNarrow && transcript}
      </div>

      <footer aria-label="Player" {...stylex.props(s.player)}>
        <div {...stylex.props(s.nowPlaying)}>
          <Cover xstyle={s.thumb} />
          <div {...stylex.props(s.grow)}>
            <div {...stylex.props(s.truncate)} style={{fontWeight: 600}}>
              {chapter.title}
            </div>
            <div {...stylex.props(s.truncate, s.secondary)}>{speaker.name}</div>
          </div>
          <span {...stylex.props(s.phoneOnly)}>
            {speedMenu}
            <IconButton
              label={isSaved ? 'Remove this saved moment' : 'Save this moment'}
              variant="ghost"
              icon={<Icon icon={BookmarkIcon} fill={isSaved ? 'currentColor' : 'none'} />}
              onClick={saveMoment}
            />
          </span>
        </div>

        <div {...stylex.props(s.center)}>
          <div {...stylex.props(s.transport)}>
            <button type="button" aria-label="Back 15 seconds" onClick={() => seek(pos - 15)} {...stylex.props(s.skip)}>
              <SkipGlyph seconds={15} isForward={false} />
            </button>
            <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={toggle} {...stylex.props(s.playButton)}>
              <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" color="inherit" fill="currentColor" />
            </button>
            <button type="button" aria-label="Forward 30 seconds" onClick={() => seek(pos + 30)} {...stylex.props(s.skip)}>
              <SkipGlyph seconds={30} isForward />
            </button>
          </div>
          <div {...stylex.props(s.scrubRow)}>
            <span {...stylex.props(s.end)}>{clock(pos)}</span>
            <WaveScrubber pos={pos} moments={moments} onSeek={seek} />
            <span>{clock(DURATION)}</span>
          </div>
        </div>

        <div {...stylex.props(s.extras)}>
          <IconButton
            label={isSaved ? 'Remove this saved moment' : 'Save this moment'}
            tooltip={isSaved ? 'Remove saved moment' : 'Save this moment'}
            variant="ghost"
            icon={<Icon icon={BookmarkIcon} size="sm" fill={isSaved ? 'currentColor' : 'none'} />}
            onClick={saveMoment}
          />
          {speedMenu}
          <DropdownMenu
            button={{
              label: sleepAt === null ? 'Sleep timer' : \`Sleep timer, pauses at \${clock(sleepAt)}\`,
              variant: sleepAt === null ? 'ghost' : 'secondary',
              isIconOnly: true,
              icon: <Icon icon={MoonIcon} size="sm" />,
            }}
            hasChevron={false}
            placement="above"
            items={[
              {label: 'Off', endContent: sleepAt === null ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => setSleepAt(null)},
              {
                label: 'At the end of this chapter',
                onClick: () => {
                  setSleepAt(chapter.end - 0.1);
                  toast({body: \`Playback will pause at \${clock(chapter.end)}\`});
                },
              },
              {
                label: 'In one minute',
                onClick: () => {
                  setSleepAt(Math.min(DURATION - 0.1, pos + 60));
                  toast({body: \`Playback will pause at \${clock(pos + 60)}\`});
                },
              },
            ]}
          />
          <IconButton
            label={isMuted ? 'Unmute' : 'Mute'}
            variant="ghost"
            icon={<Icon icon={isMuted || volume === 0 ? VolumeXIcon : Volume2Icon} size="sm" />}
            onClick={() => setIsMuted(v => !v)}
          />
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
    </div>
  );
}

export default function PodcastEpisodePlayer() {
  return (
    <ToastViewport position="bottomEnd" inset={{bottom: 128}}>
      <EpisodePlayer />
    </ToastViewport>
  );
}
`;export{e as default};