var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Stillpoint, Breath Player: a hill you breathe your way across.
 *
 * Frame: a full-bleed landscape whose ridge is the breath itself, with a sun that
 * rides it | what to do now, in two words | the session as four chapters you can
 * scrub | transport | sheets for the sounds and the chapters.
 *
 * One number, the position in seconds, is the whole player. The chapter picks the
 * breathing pattern, the pattern draws the ridge, and the ridge lifts the sun. The
 * sounds you turn up are drawn too: rain, wind, and crickets change the weather.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for the controls. The sky has its own colors per chapter,
 * dusk in light mode and night in dark mode, both dark-on-light or light-on-dark
 * enough for the words on them.
 *
 * Fixture policy: opens paused at 3:15 of 12:00. Only the play button moves time.
 */

import {useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {CheckIcon, ListIcon, SlidersHorizontalIcon} from 'lucide-react';

// ============= MODEL =============

type Move = 'in' | 'full' | 'out' | 'empty';

const WORDS: Record<Move, {say: string; short: string}> = {
  in: {say: 'Breathe in', short: 'In'},
  full: {say: 'Hold', short: 'Hold'},
  out: {say: 'Breathe out', short: 'Out'},
  empty: {say: 'Rest', short: 'Rest'},
};

interface Chapter {
  name: string;
  hint: string;
  start: number;
  length: number;
  pattern: [Move, number][];
}

const CHAPTERS: Chapter[] = [
  {name: 'Arrive', hint: 'In for 4, out for 4', start: 0, length: 96, pattern: [['in', 4], ['out', 4]]},
  {
    name: 'Even ground',
    hint: 'In 4, hold 4, out 4, rest 4',
    start: 96,
    length: 288,
    pattern: [['in', 4], ['full', 4], ['out', 4], ['empty', 4]],
  },
  {
    name: 'Let go',
    hint: 'In 4, hold 7, out 8',
    start: 384,
    length: 228,
    pattern: [['in', 4], ['full', 7], ['out', 8]],
  },
  {name: 'Settle', hint: 'In for 6, out for 6', start: 612, length: 108, pattern: [['in', 6], ['out', 6]]},
];

const END = 720;
const cycleOf = (chapter: Chapter) => chapter.pattern.reduce((sum, [, seconds]) => sum + seconds, 0);
const breathsIn = (chapter: Chapter) => chapter.length / cycleOf(chapter);

function chapterAt(time: number): number {
  const i = CHAPTERS.findIndex(chapter => time < chapter.start + chapter.length);
  return i === -1 ? CHAPTERS.length - 1 : i;
}

/** What the breath is doing at a moment: the move, seconds left in it, and how full you are. */
function breathAt(time: number): {move: Move; left: number; level: number; starts: number; lasts: number} {
  const at = Math.min(END - 0.001, Math.max(0, time));
  const chapter = CHAPTERS[chapterAt(at)];
  const cycle = cycleOf(chapter);
  let into = (at - chapter.start) % cycle;
  let starts = at - into;
  for (const [move, lasts] of chapter.pattern) {
    if (into < lasts) {
      const eased = (1 - Math.cos((into / lasts) * Math.PI)) / 2;
      const level = move === 'in' ? eased : move === 'out' ? 1 - eased : move === 'full' ? 1 : 0;
      return {move, left: Math.ceil(lasts - into), level, starts, lasts};
    }
    into -= lasts;
    starts += lasts;
  }
  return {move: 'out', left: 0, level: 0, starts, lasts: 1};
}

function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  return \`\${Math.floor(whole / 60)}:\${String(whole % 60).padStart(2, '0')}\`;
}

type Sound = 'rain' | 'wind' | 'crickets';
const SOUNDS: {id: Sound; name: string; where: string}[] = [
  {id: 'crickets', name: 'Crickets', where: 'A field after nine'},
  {id: 'wind', name: 'Wind', where: 'Through long grass'},
  {id: 'rain', name: 'Rain', where: 'On a tin roof, far off'},
];

// ============= LANDSCAPE =============

const PACE = 23;
const MID = 195;
const LOW = 424;
const LIFT = 150;

const ridgeY = (time: number) => LOW - breathAt(time).level * LIFT;

function ridge(time: number, from: number, to: number): string {
  let path = '';
  for (let x = from; x <= to; x += 5) {
    path += \`\${x === from ? 'M' : 'L'}\${x} \${ridgeY(time + (x - MID) / PACE).toFixed(1)}\`;
  }
  return path;
}

/** Far hills drift slower than the ridge you are on. */
function hills(time: number, drift: number, base: number, tall: number, wide: number): string {
  let path = \`M0 560\`;
  for (let x = 0; x <= 390; x += 10) {
    const at = (x + time * drift) / wide;
    path += \`L\${x} \${(base - tall * (Math.sin(at) * 0.6 + Math.sin(at * 2.3 + 1) * 0.4)).toFixed(1)}\`;
  }
  return \`\${path}L390 560Z\`;
}

const SPECKS = Array.from({length: 26}, (_, i) => ({
  x: (i * 83 + 17) % 390,
  y: (i * 47 + 11) % 210,
  r: 0.8 + ((i * 7) % 5) * 0.28,
})).filter(speck => speck.y < 70 || speck.x < 78 || speck.x > 312);

function Landscape({time, chapter, mix}: {time: number; chapter: number; mix: Record<Sound, number>}) {
  const now = breathAt(time);
  const y = ridgeY(time);
  const radius = 24 + now.level * 15;
  const marks = [];
  for (let at = breathAt(Math.max(0, time - 9)).starts; at < Math.min(END, time + 9); ) {
    const each = breathAt(at + 0.01);
    marks.push({at, move: each.move, x: MID + (at + each.lasts / 2 - time) * PACE + (each.move === 'in' ? 26 : each.move === 'out' ? -28 : 0)});
    at += each.lasts;
  }
  return (
    <svg viewBox="0 0 390 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="still-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={\`var(--sky-\${chapter})\`} {...stylex.props(s.stop)} />
          <stop offset="0.72" stopColor={\`var(--glow-\${chapter})\`} {...stylex.props(s.stop)} />
        </linearGradient>
        <radialGradient id="still-halo">
          <stop offset="0.2" stopColor="var(--sun)" stopOpacity="0.75" />
          <stop offset="1" stopColor="var(--sun)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="still-ground" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="260" y2="560">
          <stop offset="0" stopColor="var(--ground)" />
          <stop offset="1" stopColor="var(--canvas)" />
        </linearGradient>
      </defs>
      <rect width="390" height="560" fill="url(#still-sky)" />
      <g fill="var(--star)">
        {SPECKS.map(speck => (
          <circle key={speck.x} cx={speck.x} cy={speck.y} r={speck.r} />
        ))}
      </g>
      <circle cx={MID} cy={y - radius * 0.8} r={radius * (2.8 + now.level)} fill="url(#still-halo)" />
      <path d={hills(time, 2, 356, 38, 74)} fill="var(--hill-2)" />
      {mix.wind > 0 && (
        <g fill="none" stroke="var(--wisp)" strokeWidth="2.5" strokeLinecap="round" opacity={0.25 + mix.wind * 0.13}>
          {[0, 1, 2, 3, 4].slice(0, mix.wind).map(i => (
            <path
              key={i}
              d={\`M\${((i * 131 + 24) % 330) - 40} \${206 + ((i * 37) % 80)}q26 -12 52 0t52 0t30 -8\`}
              {...stylex.props(s.wisp)}
              style={{animationDelay: \`\${-i * 1.7}s\`}}
            />
          ))}
        </g>
      )}
      <path d={hills(time + 40, 5, 402, 34, 58)} fill="var(--hill-1)" />
      <circle cx={MID} cy={y - radius + 3} r={radius} fill="var(--sun)" />
      <path d={\`\${ridge(time, 0, 390)}L390 560L0 560Z\`} fill="url(#still-ground)" />
      <path d={ridge(time, MID, 390)} fill="none" stroke="var(--ridge)" strokeWidth="2.5" strokeDasharray="1 8" strokeLinecap="round" />
      <path d={ridge(time, 0, MID)} fill="none" stroke="var(--ridge)" strokeWidth="3" strokeLinecap="round" />
      {marks.map(mark => (
        <text
          key={mark.at}
          x={mark.x}
          y={ridgeY(mark.at + breathAt(mark.at + 0.01).lasts / 2) + 36}
          textAnchor="middle"
          {...stylex.props(s.mark)}
          opacity={Math.max(0, 1 - Math.abs(mark.x - MID) / 230)}>
          {WORDS[mark.move].short}
        </text>
      ))}
      {mix.crickets > 0 && (
        <g fill="var(--firefly)">
          {Array.from({length: mix.crickets * 4}, (_, i) => (
            <circle
              key={i}
              cx={(i * 71 + 30) % 390}
              cy={300 + ((i * 53) % 120)}
              r={1.8 + (i % 3) * 0.6}
              {...stylex.props(s.firefly)}
              style={{animationDelay: \`\${-i * 0.6}s\`}}
            />
          ))}
        </g>
      )}
      {mix.rain > 0 && (
        <g stroke="var(--drop)" strokeWidth="1.6" strokeLinecap="round" opacity={0.3 + mix.rain * 0.1}>
          {Array.from({length: mix.rain * 13}, (_, i) => {
            const x = (i * 67 + 9) % 400;
            const top = (i * 101) % 420;
            return <path key={i} d={\`M\${x} \${top}l-4 17\`} {...stylex.props(s.rain)} style={{animationDelay: \`\${-i * 0.13}s\`}} />;
          })}
        </g>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FBF1EC, #0F1222)',
  '--color-background-body': 'light-dark(#EFE3DF, #080A14)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1E35)',
  '--color-text-primary': 'light-dark(#33203F, #F3EEFA)',
  '--color-text-secondary': 'light-dark(#6B5474, #B5ADCB)',
  '--color-accent': 'light-dark(#4B2E63, #F5C79B)',
  '--color-text-accent': 'light-dark(#4B2E63, #F5C79B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A1A35)',
  '--color-border': 'light-dark(#EBDCD8, #282D49)',
  '--color-neutral': 'light-dark(#F1E2DE, #232843)',
  '--sky-0': 'light-dark(#F9DCC8, #1B2148)',
  '--glow-0': 'light-dark(#FFE9C9, #4A4275)',
  '--sky-1': 'light-dark(#F3C9CF, #171C42)',
  '--glow-1': 'light-dark(#FFE0C4, #54406F)',
  '--sky-2': 'light-dark(#D6C6EA, #11163A)',
  '--glow-2': 'light-dark(#FBDCD6, #3B3566)',
  '--sky-3': 'light-dark(#BFCBEF, #0B1030)',
  '--glow-3': 'light-dark(#EBDDF0, #2A2C5A)',
  '--sun': 'light-dark(#F47C4D, #FFD9A8)',
  '--hill-2': 'light-dark(#EFC3BE, #2C2B57)',
  '--hill-1': 'light-dark(#DCA3AE, #232450)',
  '--ground': 'light-dark(#C98A9F, #2B2C5E)',
  '--ridge': 'light-dark(#5A3560, #F5C79B)',
  '--star': 'light-dark(rgba(255,255,255,0.7), rgba(255,255,255,0.75))',
  '--wisp': 'light-dark(#FFFFFF, #C6C9F2)',
  '--firefly': 'light-dark(#FFF3B0, #FFE48A)',
  '--drop': 'light-dark(#5F6DA8, #B9C6FF)',
  '--mark': 'light-dark(#3E2145, #F3EEFA)',
  '--rest': 'light-dark(#E6CFCF, #30365A)',
} as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '12px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  tap: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const blow = stylex.keyframes({
  '0%': {transform: 'translateX(-60px)', opacity: 0},
  '40%': {opacity: 1},
  '100%': {transform: 'translateX(120px)', opacity: 0},
});
const glint = stylex.keyframes({
  '0%': {opacity: 0.2, transform: 'translateY(0)'},
  '50%': {opacity: 1, transform: 'translateY(-7px)'},
  '100%': {opacity: 0.2, transform: 'translateY(0)'},
});
const fall = stylex.keyframes({
  from: {transform: 'translate(6px, -40px)', opacity: 0},
  '30%': {opacity: 1},
  to: {transform: 'translate(-14px, 70px)', opacity: 0},
});

const s = stylex.create({
  scene: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    width: '100%',
    // On a short phone the ground runs on under the controls, so the sun stays clear of the words.
    height: {default: 'calc(100% - 252px)', '@media (max-height: 760px)': 'calc(100% - 178px)'},
  },
  stop: {
    transitionProperty: 'stop-color',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  mark: {fontSize: '15px', fontWeight: 600, fill: 'var(--mark)'},
  wisp: {
    animationName: {default: blow, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '9s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  firefly: {
    animationName: {default: glint, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '3.4s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  rain: {
    animationName: {default: fall, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '1.3s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  over: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0},
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  now: {marginBlockStart: 'clamp(4px, 3vh, 30px)', textAlign: 'center'},
  say: {
    margin: 0,
    fontSize: '40px',
    lineHeight: '46px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  count: {
    fontSize: '22px',
    lineHeight: '30px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  panel: {
    position: 'relative',
    flexShrink: 0,
    height: '252px',
    paddingInline: '20px',
    paddingBlockStart: '14px',
    backgroundColor: 'var(--canvas)',
  },
  track: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    height: '44px',
    marginBlockStart: '4px',
    cursor: 'pointer',
    touchAction: 'pan-y',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    borderRadius: '12px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '0px',
  },
  part: {height: '10px', borderRadius: '5px', overflow: 'hidden', backgroundColor: 'var(--rest)'},
  done: {display: 'block', height: '100%', backgroundColor: 'var(--color-accent)'},
  times: {display: 'flex', justifyContent: 'space-between'},
  keys: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockStart: '6px',
    marginInline: '-6px',
  },
  key: {width: '52px', height: '52px', borderRadius: '26px'},
  play: {width: '76px', height: '76px', borderRadius: '38px'},
  jump: {position: 'relative', display: 'grid', placeItems: 'center'},
  sound: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'baseline',
    rowGap: '10px',
    paddingBlockEnd: '6px',
  },
  wide: {gridColumn: '1 / -1'},
  chapter: {
    display: 'grid',
    gridTemplateColumns: '56px 1fr 24px',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '68px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
});

/** One breath of a chapter, drawn as the hill it will become. */
function Shape({chapter, isOn}: {chapter: Chapter; isOn: boolean}) {
  const cycle = cycleOf(chapter);
  let path = '';
  for (let i = 0; i <= 28; i++) {
    const {level} = breathAt(chapter.start + (i / 28) * (cycle - 0.01));
    path += \`\${i === 0 ? 'M' : 'L'}\${2 + (i / 28) * 52} \${(26 - level * 20).toFixed(1)}\`;
  }
  return (
    <svg viewBox="0 0 56 30" width="56" height="30" aria-hidden="true">
      <path d={path} fill="none" stroke={isOn ? 'var(--color-accent)' : 'var(--color-text-secondary)'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Skip({isBack = false}: {isBack?: boolean}) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" style={{width: 32, height: 32, flexShrink: 0}}>
      <g transform={isBack ? 'matrix(-1 0 0 1 32 0)' : undefined}>
        <path d="M16 5A12 12 0 1 0 28 17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M15 1L20 5L15 9.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <text x="16" y="21" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
        15
      </text>
    </svg>
  );
}

function PlayGlyph({isRunning}: {isRunning: boolean}) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor" style={{width: 36, height: 36, flexShrink: 0}}>
      {isRunning ? (
        <path d="M9 6h4.500a1 1 0 0 1 1 1V25a1 1 0 0 1 -1 1H9a1 1 0 0 1 -1 -1V7a1 1 0 0 1 1 -1ZM18.5 6H23a1 1 0 0 1 1 1V25a1 1 0 0 1 -1 1H18.500a1 1 0 0 1 -1 -1V7a1 1 0 0 1 1 -1Z" />
      ) : (
        <path d="M10 6.200C10 4.7 11.6 3.8 12.9 4.60L27 13.900C28.4 14.8 28.4 17.2 27 18.10L12.9 27.400C11.6 28.2 10 27.3 10 25.800Z" />
      )}
    </svg>
  );
}

const VOLUMES = ['Off', 'Barely', 'Soft', 'Medium', 'Full', 'Loud'];

// ============= PAGE =============

export default function MobileMeditationBreathPlayer() {
  const [time, setTime] = useState(195);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mix, setMix] = useState<Record<Sound, number>>({crickets: 3, wind: 2, rain: 0});
  const [sheet, setSheet] = useState<'sounds' | 'chapters' | null>(null);

  const isOver = time >= END;
  const index = chapterAt(time);
  const chapter = CHAPTERS[index];
  const now = breathAt(time);
  const breath = Math.min(breathsIn(chapter), Math.floor((time - chapter.start) / cycleOf(chapter)) + 1);
  const total = CHAPTERS.reduce((sum, each) => sum + breathsIn(each), 0);
  const isRunning = isPlaying && !isOver;

  useEffect(() => {
    if (!isRunning) return;
    let frame = 0;
    let before: number | null = null;
    const tick = (stamp: number) => {
      const passed = before === null ? 0 : Math.min(0.25, (stamp - before) / 1000);
      before = stamp;
      setTime(at => Math.min(END, at + passed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isRunning]);

  const go = (to: number) => setTime(Math.min(END, Math.max(0, to)));
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    go(Math.round(((event.clientX - box.left) / box.width) * END));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60}[event.key];
    if (by === undefined) return;
    event.preventDefault();
    go(Math.round(time) + by);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <Landscape time={time} chapter={index} mix={mix} />

        <main {...stylex.props(s.over)}>
          <div {...stylex.props(shell.header)} style={{paddingInlineEnd: 20}}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <circle cx="14" cy="10" r="6" fill="var(--color-accent)" />
              <path d="M2 23C8 23 9 17 14 17S20 23 26 23" fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Stillpoint</span>
            <span {...stylex.props(shell.note)}>Evening wind-down</span>
          </div>
          <div {...stylex.props(s.now)}>
            <Heading level={1} xstyle={s.say}>
              {isOver ? 'That’s it for tonight' : WORDS[now.move].say}
            </Heading>
            <span {...stylex.props(s.count, shell.num)}>{isOver ? \`\${total} breaths\` : now.left}</span>
          </div>
        </main>

        <section aria-label="Player" {...stylex.props(s.panel)}>
          <div {...stylex.props(shell.row)} style={{alignItems: 'baseline'}}>
            <Heading level={2} xstyle={[shell.h2, shell.grow]}>
              {chapter.name}
            </Heading>
            <span {...stylex.props(shell.note, shell.num)}>
              Breath {breath} of {breathsIn(chapter)}
            </span>
          </div>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Position in the session"
            aria-valuemin={0}
            aria-valuemax={END}
            aria-valuenow={Math.floor(time)}
            aria-valuetext={\`\${clock(time)} of \${clock(END)}, \${chapter.name}\`}
            onKeyDown={key}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pick(event);
            }}
            onPointerMove={event => {
              if (event.buttons > 0) pick(event);
            }}
            {...stylex.props(s.track)}>
            {CHAPTERS.map((each, i) => (
              <span key={each.name} {...stylex.props(s.part)} style={{flex: \`\${each.length} 1 0\`, height: i === index ? 14 : 8}}>
                <span
                  {...stylex.props(s.done)}
                  style={{width: \`\${Math.min(1, Math.max(0, (time - each.start) / each.length)) * 100}%\`}}
                />
              </span>
            ))}
          </div>
          <div {...stylex.props(s.times, shell.note, shell.num)}>
            <span>{clock(time)}</span>
            <span>{clock(END - Math.floor(time))} left</span>
          </div>
          <div {...stylex.props(s.keys)}>
            <IconButton
              label="Sounds"
              variant="ghost"
              xstyle={s.key}
              icon={<Icon icon={SlidersHorizontalIcon} size="lg" />}
              onClick={() => setSheet('sounds')}
            />
            <IconButton
              label="Back 15 seconds"
              variant="ghost"
              xstyle={s.key}
              icon={<Skip isBack />}
              onClick={() => go(time - 15)}
            />
            <IconButton
              label={isRunning ? 'Pause' : isOver ? 'Start again' : 'Play'}
              variant="primary"
              xstyle={s.play}
              icon={<PlayGlyph isRunning={isRunning} />}
              onClick={() => {
                if (isOver) setTime(0);
                setIsPlaying(isOver ? true : !isPlaying);
              }}
            />
            <IconButton
              label="Ahead 15 seconds"
              variant="ghost"
              xstyle={s.key}
              icon={<Skip />}
              onClick={() => go(time + 15)}
            />
            <IconButton
              label="Chapters"
              variant="ghost"
              xstyle={s.key}
              icon={<Icon icon={ListIcon} size="lg" />}
              onClick={() => setSheet('chapters')}
            />
          </div>
        </section>
      </div>

      <BottomSheet
        isOpen={sheet === 'sounds'}
        onOpenChange={isOpen => setSheet(isOpen ? 'sounds' : null)}
        label="Sounds"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              What’s it like out?
            </Heading>
            <p {...stylex.props(shell.note)}>Turn a sound up and you’ll see it, too.</p>
          </div>
          {SOUNDS.map(sound => (
            <div key={sound.id} {...stylex.props(s.sound)}>
              <span>
                <span {...stylex.props(shell.strong, shell.clip)}>{sound.name}</span>
                <span {...stylex.props(shell.note)}>{sound.where}</span>
              </span>
              <span {...stylex.props(shell.note)}>{VOLUMES[mix[sound.id]]}</span>
              <span {...stylex.props(s.wide)}>
                <Slider
                  label={sound.name}
                  isLabelHidden
                  min={0}
                  max={5}
                  step={1}
                  value={mix[sound.id]}
                  valueDisplay="none"
                  formatValue={value => VOLUMES[value]}
                  width="100%"
                  onChange={(value: number) => setMix(all => ({...all, [sound.id]: value}))}
                />
              </span>
            </div>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'chapters'}
        onOpenChange={isOpen => setSheet(isOpen ? 'chapters' : null)}
        label="Chapters"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)} style={{gap: 8}}>
          <Heading level={2} xstyle={shell.title}>
            Four ways to breathe
          </Heading>
          <ul {...stylex.props(shell.list)}>
            {CHAPTERS.map((each, i) => (
              <li key={each.name}>
                <button
                  type="button"
                  aria-current={i === index}
                  onClick={() => {
                    setTime(each.start);
                    setSheet(null);
                  }}
                  {...stylex.props(shell.tap, s.chapter)}>
                  <Shape chapter={each} isOn={i === index} />
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                    <span {...stylex.props(shell.note, shell.num)}>
                      {each.hint}. {clock(each.length)}
                    </span>
                  </span>
                  <span style={{color: 'var(--color-accent)'}}>
                    {time >= each.start + each.length && <Icon icon={CheckIcon} size="md" color="inherit" />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};