var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Bento Grid Showcase — the feature mosaic for Loopyard, a music studio that
 * runs in the browser. Every tile is a working part of the product, and all of
 * them play the same loop.
 *
 * Frame: LayoutHeader (mark, play, tempo) | LayoutContent, one scrolling page:
 * headline, then a 12-column mosaic of eight tiles.
 *
 * One pattern feeds every tile. Tap a beat and the record, the length, and the
 * saved file change with it; change the kit and the beat renames its rows; let
 * Mo in and he starts adding beats to your grid. Sound starts on Play only.
 *
 * Responsive contract:
 * - >=1000px: 12 columns, beat grid at 8 wide and 2 tall.
 * - 641-999px: 6 columns, tiles pair up.
 * - <=640px: one column; each row of the beat splits into two lines of eight so
 *   every pad stays big enough to tap.
 *
 * Container policy: tiles only. Color belongs to the tile, not to a badge.
 * Orange, lime, sky, and violet stay the same in light and dark.
 *
 * Fixture policy: fixed kits, patterns, and chords. The noise used for drums
 * comes from a seeded generator. No clocks, randomness, or network files.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {PauseIcon, PlayIcon} from 'lucide-react';

// ============= FIXTURES =============

const STEPS = 16;
const TRACKS = 4;
const COLORS = ['#FF7436', '#C9F266', '#7CC4FF', '#A78BFF'];

const pattern = (rows: string[]) => rows.map(row => row.split('').map(char => char === 'x'));
const START = pattern(['x...x...x..xx...', '....x.......x..x', 'x.x.x.x.x.xxx.x.', 'x..x..x...x.x...']);

interface Kit {
  id: string;
  name: string;
  rows: [string, string, string, string];
  pitch: number;
  ring: number;
}
const KITS: Kit[] = [
  {id: 'kitchen', name: 'Kitchen', rows: ['Saucepan', 'Sieve', 'Teaspoon', 'Fridge'], pitch: 1.4, ring: 1.5},
  {id: 'bus', name: 'Night bus', rows: ['Doors', 'Brakes', 'Coins', 'Engine'], pitch: 0.7, ring: 1.2},
  {id: 'desk', name: 'Desk drawer', rows: ['Drawer', 'Stapler', 'Pen click', 'Fan'], pitch: 1.1, ring: 0.6},
  {id: 'drums', name: 'Real drums', rows: ['Kick', 'Snare', 'Hi-hat', 'Bass'], pitch: 1, ring: 1},
];

/** Each chord is drawn as the figure its two lowest notes make together. */
const CHORDS = [
  {id: 'am', name: 'Am', notes: [110, 130.81, 164.81], a: 5, b: 6},
  {id: 'f', name: 'F', notes: [87.31, 110, 130.81], a: 4, b: 5},
  {id: 'c', name: 'C', notes: [130.81, 164.81, 196], a: 2, b: 3},
  {id: 'g', name: 'G', notes: [98, 123.47, 146.83], a: 3, b: 4},
];

/** What Mo adds, in order, once you let him in. */
const MO_ADDS: [number, number][] = [[1, 10], [3, 7], [0, 14], [2, 5], [1, 7], [3, 13]];

// ============= STYLES =============

const theme = {
  '--color-background-body': 'light-dark(#ECECEF, #0B0B0E)',
  '--color-background-surface': 'light-dark(#ECECEF, #0B0B0E)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1A20)',
  '--color-background-muted': 'light-dark(#ECECEF, #2A2A32)',
  '--color-accent': 'light-dark(#17161C, #FFFFFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17161C)',
  '--color-text-primary': 'light-dark(#17161C, #F4F4F6)',
  '--color-text-secondary': 'light-dark(#5C5B66, #A5A4AF)',
  '--ly-night': 'light-dark(#17161C, #1A1A20)',
} as CSSProperties;

/** Buttons on a colored tile read in ink on both schemes. */
const onColor = {color: '#17161C', colorScheme: 'light', '--color-accent': '#17161C', '--color-on-accent': '#FFFFFF', '--color-text-primary': '#17161C'} as CSSProperties;
const onNight = {colorScheme: 'dark', '--color-accent': '#FFFFFF', '--color-on-accent': '#17161C', '--color-text-primary': '#FFFFFF', '--color-text-secondary': '#A5A4AF'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  header: {display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 1312, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, fontWeight: 750, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  bpm: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  wrap: {boxSizing: 'border-box', width: '100%', maxWidth: 1376, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 12}, paddingBlockEnd: {default: 48, [PHONE]: 24}},

  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [STACK]: 'minmax(0, 1fr)'}, alignItems: 'end', columnGap: 48, rowGap: 16, paddingBlockStart: {default: 28, [PHONE]: 16}, paddingBlockEnd: {default: 28, [PHONE]: 24}, paddingInline: {default: 0, [PHONE]: 4}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 64, [STACK]: 54, [PHONE]: 42}, lineHeight: {default: '64px', [STACK]: '55px', [PHONE]: '43px'}, fontWeight: 780, letterSpacing: '-0.05em', textWrap: 'balance'},
  lede: {margin: 0, fontSize: {default: 18, [PHONE]: 17}, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- mosaic ----
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(12, minmax(0, 1fr))', [STACK]: 'repeat(6, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    gridAutoRows: {default: 'minmax(238px, auto)', [STACK]: 'auto'},
    gap: {default: 14, [PHONE]: 10},
  },
  tile: {position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0, boxSizing: 'border-box', padding: {default: 24, [PHONE]: 18}, borderRadius: {default: 28, [PHONE]: 24}, backgroundColor: 'var(--color-background-card)'},
  night: {backgroundColor: 'var(--ly-night)', color: '#FFFFFF'},
  beat: {gridColumn: {default: 'span 8', [STACK]: '1 / -1'}, gridRow: {default: 'span 2', [STACK]: 'auto'}},
  third: {gridColumn: {default: 'span 4', [STACK]: 'span 3', [PHONE]: 'auto'}, minHeight: {default: 0, [STACK]: 238}},
  echo: {gridColumn: {default: 'span 5', [STACK]: '1 / -1'}, gridRow: {default: 'span 2', [STACK]: 'auto'}, minHeight: {default: 0, [STACK]: 420}},
  kit: {gridColumn: {default: 'span 4', [STACK]: '1 / -1'}, gridRow: {default: 'span 2', [STACK]: 'auto'}},
  small: {gridColumn: {default: 'span 3', [STACK]: 'span 3', [PHONE]: 'auto'}, minHeight: {default: 0, [STACK]: 238}},
  record: {gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'center', gap: 24, minHeight: 440, paddingBlock: 0, paddingInlineStart: {default: 48, [PHONE]: 18}},

  h2: {margin: 0, color: 'inherit', fontSize: 23, lineHeight: '27px', fontWeight: 720, letterSpacing: '-0.028em', textWrap: 'balance'},
  h2Big: {margin: 0, color: 'inherit', fontSize: {default: 56, [STACK]: 44, [PHONE]: 40}, lineHeight: {default: '56px', [STACK]: '45px', [PHONE]: '41px'}, fontWeight: 780, letterSpacing: '-0.048em', textWrap: 'balance'},
  note: {margin: 0, color: 'inherit', marginBlockStart: 4, fontSize: 16, lineHeight: '23px', opacity: 0.78, textWrap: 'pretty'},
  row: {display: 'flex', alignItems: 'center', gap: 12},
  spread: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  push: {marginBlockStart: 'auto'},
  tall: {height: 44, paddingInline: 18, fontSize: 16},

  // ---- beat ----
  tracks: {display: 'grid', gap: {default: 10, [PHONE]: 14}, flexGrow: 1, marginBlockStart: 22},
  track: {display: 'grid', gridTemplateColumns: {default: '92px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'stretch', columnGap: 12, rowGap: 6},
  trackName: {alignSelf: 'center', fontWeight: 600},
  pads: {display: 'grid', gridTemplateColumns: {default: 'repeat(16, minmax(0, 1fr))', [PHONE]: 'repeat(8, minmax(0, 1fr))'}, gap: {default: 6, [PHONE]: 5}},
  pad: {
    minHeight: {default: 64, [PHONE]: 36},
    padding: 0,
    borderWidth: 0,
    borderRadius: {default: 12, [PHONE]: 9},
    cursor: 'pointer',
    backgroundColor: {default: 'rgba(255,255,255,0.09)', ':hover': 'rgba(255,255,255,0.18)'},
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: 2,
    transitionProperty: 'transform',
    transitionDuration: {default: '110ms', [REDUCED]: '0ms'},
  },
  padBeat: {backgroundColor: {default: 'rgba(255,255,255,0.15)', ':hover': 'rgba(255,255,255,0.22)'}},
  padOn: (color: string) => ({backgroundColor: {default: color, ':hover': color}}),
  padNow: {boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.7)'},
  padHit: {transform: 'scale(1.08)', backgroundColor: {default: '#FFFFFF', ':hover': '#FFFFFF'}},

  // ---- tempo ----
  tempo: {flexDirection: 'row', justifyContent: 'space-between', gap: 8},
  tempoText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  tempoBig: {marginBlockStart: 'auto', marginInlineStart: -7, fontSize: 92, lineHeight: '76px', fontWeight: 800, letterSpacing: '-0.065em', fontVariantNumeric: 'tabular-nums'},
  dial: {
    alignSelf: 'center',
    flexShrink: 0,
    width: 176,
    height: 176,
    borderRadius: '50%',
    cursor: 'grab',
    touchAction: 'none',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: '#17161C',
    outlineOffset: 2,
  },

  // ---- chords ----
  chords: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBlockStart: 'auto'},
  chord: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 12,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'rgba(23,22,28,0.1)', ':hover': 'rgba(23,22,28,0.16)'},
    color: '#17161C',
    font: 'inherit',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: '#17161C',
    outlineOffset: 2,
  },
  chordOn: {backgroundColor: {default: '#17161C', ':hover': '#17161C'}, color: '#7CC4FF'},
  chordSvg: {display: 'block', width: '100%', maxWidth: 64, aspectRatio: '1'},

  // ---- echo ----
  field: {position: 'absolute', inset: 0, cursor: 'crosshair', touchAction: 'none', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: '#17161C', outlineOffset: -6, borderRadius: 'inherit'},
  fieldSvg: {display: 'block', width: '100%', height: '100%'},
  above: {position: 'relative', pointerEvents: 'none'},

  // ---- kits ----
  kits: {margin: 0, marginBlockStart: 14, marginInline: -12, padding: 0, listStyle: 'none', display: 'grid', flexGrow: 1, gap: 4},
  kitRow: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr)',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    height: '100%',
    minHeight: 76,
    padding: 10,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  kitOn: {backgroundColor: {default: 'var(--color-background-body)', ':hover': 'var(--color-background-body)'}},
  kitName: {display: 'block', fontWeight: 650},
  kitRows: {display: 'block', fontSize: 14, lineHeight: '19px', color: 'var(--color-text-secondary)'},

  bars: {display: 'flex', alignItems: 'center', gap: 3, height: 64, marginBlock: 12},
  bar: (height: string) => ({flexGrow: 1, height, minHeight: 4, borderRadius: 3, backgroundColor: 'currentColor'}),
  length: {fontSize: 34, lineHeight: '36px', fontWeight: 760, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  mo: {position: 'absolute', insetInlineEnd: 18, insetBlockEnd: 18, transitionProperty: 'transform', transitionDuration: {default: '500ms', [REDUCED]: '0ms'}, transform: 'translate(6px, 8px)'},
  moIn: {transform: 'none'},

  // ---- record ----
  recordText: {paddingBlock: {default: 48, [PHONE]: 24}},
  recordArt: {position: 'relative', alignSelf: 'stretch', minHeight: {default: 440, [PHONE]: 330}},
  recordSvg: {position: 'absolute', insetBlockStart: {default: '50%', [PHONE]: 0}, insetInlineStart: '50%', width: {default: 600, [STACK]: 500, [PHONE]: 440}, height: {default: 600, [STACK]: 500, [PHONE]: 440}, marginInlineStart: {default: -280, [STACK]: -150, [PHONE]: -220}, marginBlockStart: {default: -300, [STACK]: -250, [PHONE]: 0}},
  spin: (turn: string) => ({transform: \`rotate(\${turn})\`, transformOrigin: '0 0', transitionProperty: 'transform', transitionTimingFunction: 'linear', transitionDuration: {default: '130ms', [REDUCED]: '0ms'}}),
});

// ============= SOUND =============

interface Sound {
  play: (track: number, kit: Kit, note: number, at: number) => void;
  chord: (notes: number[]) => void;
  shape: (bright: number, echo: number) => void;
}

/** A tiny synth: one voice for each row, then a filter and an echo for all. */
function makeSound(): Sound {
  const context = new AudioContext();
  const out = context.createGain();
  out.gain.value = 0.5;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  const delay = context.createDelay(1);
  delay.delayTime.value = 0.24;
  const feedback = context.createGain();
  out.connect(filter);
  filter.connect(context.destination);
  filter.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  feedback.connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  const fade = (level: number, length: number, at: number) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    gain.connect(out);
    return gain;
  };
  const tone = (type: OscillatorType, from: number, to: number, level: number, length: number, at: number) => {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
    osc.connect(fade(level, length, at));
    osc.start(at);
    osc.stop(at + length);
  };
  const hiss = (cutoff: number, level: number, length: number, at: number) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    const high = context.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = cutoff;
    source.connect(high);
    high.connect(fade(level, length, at));
    source.start(at);
    source.stop(at + length);
  };
  return {
    play: (track, kit, note, offset) => {
      const at = context.currentTime + offset;
      if (track === 0) tone('sine', 150 * kit.pitch, 48 * kit.pitch, 1, 0.28 * kit.ring, at);
      if (track === 1) {
        hiss(1400 * kit.pitch, 0.5, 0.16 * kit.ring, at);
        tone('triangle', 210 * kit.pitch, 150 * kit.pitch, 0.4, 0.12, at);
      }
      if (track === 2) hiss(6500 * kit.pitch, 0.25, 0.05 * kit.ring, at);
      if (track === 3) tone('sawtooth', note / 2, note / 2, 0.3, 0.24 * kit.ring, at);
    },
    chord: notes => notes.forEach((note, i) => tone('triangle', note * 2, note * 2, 0.22, 1.2, context.currentTime + i * 0.03)),
    shape: (bright, echo) => {
      filter.frequency.value = 250 * 2 ** (bright * 6);
      feedback.gain.value = echo * 0.7;
    },
  };
}

// ============= TILES =============

function Tile({title, note, children, xstyle, style}: {title: string; note?: string; children: ReactNode; xstyle?: stylex.StyleXStyles; style?: CSSProperties}) {
  return (
    <section style={style} {...stylex.props(s.tile, xstyle)}>
      <h2 {...stylex.props(s.h2)}>{title}</h2>
      {note && <p {...stylex.props(s.note)}>{note}</p>}
      {children}
    </section>
  );
}

function LoopyardMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <circle cx="14" cy="14" r="13" fill="currentColor" />
      <path d="M14 5A9 9 0 0 1 23 14" fill="none" stroke="#FF7436" strokeWidth="4" strokeLinecap="round" />
      <path d="M9.500 14A4.500 4.500 0 0 0 14 18.500" fill="none" stroke="#C9F266" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

const TEMPO_MIN = 60;
const TEMPO_MAX = 180;

function TempoTile({tempo, onChange}: {tempo: number; onChange: (value: number) => void}) {
  const last = useRef<number | null>(null);
  const angle = -135 + ((tempo - TEMPO_MIN) / (TEMPO_MAX - TEMPO_MIN)) * 270;
  const clamp = (value: number) => Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Math.round(value)));
  const angleAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };
  const exact = useRef(tempo);
  return (
    <section style={{...onColor, backgroundColor: '#FF7436'}} {...stylex.props(s.tile, s.third, s.tempo)}>
      <div {...stylex.props(s.tempoText)}>
        <h2 {...stylex.props(s.h2)}>Turn it up</h2>
        <p {...stylex.props(s.note)}>Drag the dial</p>
        <div aria-hidden {...stylex.props(s.tempoBig)}>
          {tempo}
        </div>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Tempo"
        aria-valuemin={TEMPO_MIN}
        aria-valuemax={TEMPO_MAX}
        aria-valuenow={tempo}
        aria-valuetext={\`\${tempo} beats a minute\`}
        onKeyDown={(event: KeyboardEvent) => {
          const move = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10}[event.key];
          if (!move) return;
          event.preventDefault();
          onChange(clamp(tempo + move));
        }}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = angleAt(event);
          exact.current = tempo;
        }}
        onPointerMove={event => {
          if (last.current === null) return;
          const now = angleAt(event);
          const turn = ((now - last.current + 540) % 360) - 180;
          last.current = now;
          exact.current = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, exact.current + turn * 0.444));
          onChange(clamp(exact.current));
        }}
        onPointerUp={() => {
          last.current = null;
        }}
        {...stylex.props(s.dial)}>
        <svg viewBox="-88 -88 176 176" width="100%" height="100%" aria-hidden>
          {Array.from({length: 31}, (_, i) => {
            const a = -135 + i * 9;
            const isLit = a <= angle + 0.5;
            return <line key={i} y1={-84} y2={i % 5 === 0 ? -70 : -75} stroke="#17161C" strokeOpacity={isLit ? 1 : 0.28} strokeWidth={3} strokeLinecap="round" transform={\`rotate(\${a})\`} />;
          })}
          <circle r={58} fill="#17161C" />
          <g transform={\`rotate(\${angle})\`}>
            <rect x={-4} y={-50} width={8} height={24} rx={4} fill="#FF7436" />
          </g>
        </svg>
      </div>
    </section>
  );
}

function figure(a: number, b: number): string {
  let d = '';
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * Math.PI * 2;
    d += \`\${i === 0 ? 'M' : 'L'}\${(Math.sin(a * t + 0.7) * 27).toFixed(1)} \${(Math.sin(b * t) * 27).toFixed(1)}\`;
  }
  return \`\${d}Z\`;
}

function EchoTile({bright, echo, isPlaying, step, onChange}: {bright: number; echo: number; isPlaying: boolean; step: number; onChange: (bright: number, echo: number) => void}) {
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onChange(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)), Math.min(1, Math.max(0, 1 - (event.clientY - box.top) / box.height)));
  };
  const lines = 15;
  const w = 540;
  const h = 490;
  return (
    <section style={{...onColor, backgroundColor: '#C9F266'}} {...stylex.props(s.tile, s.echo)}>
      <div
        role="application"
        tabIndex={0}
        aria-label={\`Tone and echo. Tone \${Math.round(bright * 100)}%, echo \${Math.round(echo * 100)}%. Use the arrow keys.\`}
        onKeyDown={(event: KeyboardEvent) => {
          const by: Record<string, [number, number]> = {ArrowRight: [0.05, 0], ArrowLeft: [-0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05]};
          const delta = by[event.key];
          if (!delta) return;
          event.preventDefault();
          onChange(Math.min(1, Math.max(0, bright + delta[0])), Math.min(1, Math.max(0, echo + delta[1])));
        }}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={event => {
          if (event.buttons > 0) move(event);
        }}
        {...stylex.props(s.field)}>
        <svg viewBox={\`0 0 \${w} \${h}\`} preserveAspectRatio="none" aria-hidden {...stylex.props(s.fieldSvg)}>
          {Array.from({length: lines}, (_, i) => {
            const base = 150 + i * 23;
            const near = 1 - Math.min(1, Math.abs(i / (lines - 1) - (1 - echo)) * 1.7);
            const tall = 5 + near * 46;
            const waves = 2 + bright * 9;
            let d = '';
            for (let x = 0; x <= w; x += 6) {
              const swell = Math.exp(-(((x / w - bright) * 3.1) ** 2));
              const y = base - Math.sin((x / w) * waves * Math.PI * 2 + i * 0.5 + (isPlaying ? step * 0.39 : 0)) * tall * swell;
              d += \`\${x === 0 ? 'M' : 'L'}\${x} \${y.toFixed(1)}\`;
            }
            return <path key={i} d={d} fill="none" stroke="#17161C" strokeWidth={2.500} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        <div aria-hidden style={{position: 'absolute', left: \`calc(\${bright * 100}% - 20px)\`, top: \`calc(\${(1 - echo) * 100}% - 20px)\`, width: 40, height: 40, borderRadius: '50%', background: '#17161C', boxShadow: '0 0 0 6px #C9F266'}} />
      </div>
      <div {...stylex.props(s.above)}>
        <h2 {...stylex.props(s.h2)}>Bend the sound</h2>
        <p {...stylex.props(s.note)}>Drag right for brighter, up for more echo</p>
      </div>
    </section>
  );
}

function KitArt({kit, isOn}: {kit: Kit; isOn: boolean}) {
  return (
    <svg viewBox="0 0 64 56" width="64" height="56" aria-hidden>
      <rect width="64" height="56" rx="12" fill={isOn ? '#17161C' : 'var(--color-background-muted)'} />
      {kit.id === 'kitchen' && (
        <g fill="#FF7436">
          <path d="M12 24H42V36Q42 44 34 44H20Q12 44 12 36Z" />
          <rect x="42" y="25" width="14" height="5" rx="2.500" />
          <rect x="10" y="18" width="34" height="4" rx="2" />
          <circle cx="27" cy="15" r="3" />
        </g>
      )}
      {kit.id === 'bus' && (
        <g>
          <path d="M9 14H50Q56 14 56 22V40H9Z" fill="#7CC4FF" />
          <path d="M14 19H24V28H14ZM28 19H38V28H28ZM42 19H50L52 28H42Z" fill="#17161C" />
          <circle cx="20" cy="41" r="5" fill="#17161C" stroke="#7CC4FF" strokeWidth="2.500" />
          <circle cx="45" cy="41" r="5" fill="#17161C" stroke="#7CC4FF" strokeWidth="2.500" />
        </g>
      )}
      {kit.id === 'desk' && (
        <g>
          <path d="M11 13H53V44H11Z" fill="#A78BFF" />
          <path d="M11 28.500H53" stroke="#17161C" strokeWidth="2.500" />
          <path d="M26 21H38M26 36H38" stroke="#17161C" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {kit.id === 'drums' && (
        <g>
          <path d="M14 20V38Q14 45 32 45Q50 45 50 38V20Z" fill="#C9F266" />
          <ellipse cx="32" cy="20" rx="18" ry="7" fill="#FFFFFF" stroke="#17161C" strokeWidth="2" />
          <path d="M16 6L30 18M50 7L36 18" stroke={isOn ? '#FFFFFF' : 'var(--color-text-secondary)'} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** The loop pressed onto a record: four rings, sixteen cuts in each. */
function RecordArt({grid, step, isPlaying}: {grid: boolean[][]; step: number; isPlaying: boolean}) {
  const turn = \`\${-(step % STEPS) * (360 / STEPS) - Math.floor(step / STEPS) * 360}deg\`;
  const arc = (r: number, i: number) => {
    const from = ((i - 0.40) / STEPS) * Math.PI * 2 - Math.PI / 2;
    const to = ((i + 0.40) / STEPS) * Math.PI * 2 - Math.PI / 2;
    return \`M\${(Math.cos(from) * r).toFixed(2)} \${(Math.sin(from) * r).toFixed(2)}A\${r} \${r} 0 0 1 \${(Math.cos(to) * r).toFixed(2)} \${(Math.sin(to) * r).toFixed(2)}\`;
  };
  return (
    <svg viewBox="-300 -300 600 600" role="img" aria-label="Your loop drawn as a record" {...stylex.props(s.recordSvg)}>
      <circle r={292} fill="#000000" />
      <g {...stylex.props(s.spin(turn))}>
        {grid.map((row, track) =>
          row.map((isOn, i) => {
            const r = 262 - track * 46;
            const isHit = isPlaying && isOn && step % STEPS === i;
            return <path key={\`\${track}-\${i}\`} d={arc(r, i)} fill="none" stroke={isHit ? '#FFFFFF' : isOn ? COLORS[track] : '#FFFFFF'} strokeOpacity={isOn ? 1 : 0.1} strokeWidth={isOn ? 30 : 4} strokeLinecap={isOn ? 'butt' : 'round'} />;
          }),
        )}
        <circle r={88} fill="#FF7436" />
        <path d="M-52 -14H52M-38 12H38" stroke="#17161C" strokeWidth={9} strokeLinecap="round" />
      </g>
      <circle r={11} fill="var(--ly-night)" />
    </svg>
  );
}

// ============= PAGE =============

export default function MarketingBentoGrid() {
  const [grid, setGrid] = useState(START);
  const [step, setStep] = useState(0);
  const [isPlaying, setPlaying] = useState(false);
  const [tempo, setTempo] = useState(112);
  const [chord, setChord] = useState(CHORDS[0].id);
  const [kitId, setKitId] = useState(KITS[0].id);
  const [shape, setShape] = useState({bright: 0.62, echo: 0.34});
  const [moAdded, setMoAdded] = useState<number | null>(null);
  const [bars, setBars] = useState('4');
  const [saved, setSaved] = useState(0);
  const sound = useRef<Sound | null>(null);

  const kit = KITS.find(item => item.id === kitId) ?? KITS[0];
  const chordNow = CHORDS.find(item => item.id === chord) ?? CHORDS[0];
  const seconds = (Number(bars) * 4 * 60) / tempo;
  const now = step % STEPS;

  const wake = useCallback(() => {
    if (!sound.current && typeof AudioContext !== 'undefined') {
      sound.current = makeSound();
      sound.current.shape(shape.bright, shape.echo);
    }
    return sound.current;
  }, [shape]);

  // One timer drives sound and pictures, so they cannot drift apart.
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => setStep(value => value + 1), 60000 / tempo / 4);
    return () => clearInterval(timer);
  }, [isPlaying, tempo]);

  useEffect(() => {
    if (!isPlaying) return;
    grid.forEach((row, track) => {
      if (row[now]) sound.current?.play(track, kit, chordNow.notes[0], 0);
    });
    // Only a new step makes a sound; edits are heard the next time around.
  }, [step, isPlaying]);

  // Mo adds one beat at the top of every half bar until he runs out of ideas.
  useEffect(() => {
    if (moAdded === null || !isPlaying || now % 8 !== 0 || moAdded >= MO_ADDS.length) return;
    const [track, at] = MO_ADDS[moAdded];
    setGrid(value => value.map((row, i) => (i === track ? row.map((isOn, j) => isOn || j === at) : row)));
    setMoAdded(moAdded + 1);
  }, [step, isPlaying]);

  const togglePlay = () => {
    wake();
    setPlaying(!isPlaying);
  };
  const tap = (track: number, at: number) => {
    if (!grid[track][at] && !isPlaying) wake()?.play(track, kit, chordNow.notes[0], 0);
    setGrid(value => value.map((row, i) => (i === track ? row.map((isOn, j) => (j === at ? !isOn : isOn)) : row)));
  };
  const playButton = (size: 'md' | 'lg') => <Button size={size} variant="primary" icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" />} label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay} />;
  const isMoIn = moAdded !== null;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <LoopyardMark />
                Loopyard
              </div>
              <span {...stylex.props(s.bpm)}>{tempo} BPM</span>
              {playButton('md')}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main {...stylex.props(s.wrap)}>
              <div {...stylex.props(s.top)}>
                <h1 {...stylex.props(s.h1)}>Make a loop before the kettle boils</h1>
                <p {...stylex.props(s.lede)}>Loopyard is a music studio in a browser tab. Everything on this page works, so press Play and change something.</p>
              </div>

              <div {...stylex.props(s.grid)}>
                <section style={onNight} {...stylex.props(s.tile, s.beat, s.night)}>
                  <div {...stylex.props(s.spread)}>
                    <h2 {...stylex.props(s.h2)}>Tap a beat</h2>
                    <div {...stylex.props(s.row)}>
                      <Button variant="ghost" label="Clear" onClick={() => setGrid(value => value.map(row => row.map(() => false)))} />
                      {playButton('md')}
                    </div>
                  </div>
                  <div {...stylex.props(s.tracks)}>
                    {grid.map((row, track) => (
                      <div key={track} role="group" aria-label={kit.rows[track]} {...stylex.props(s.track)}>
                        <span {...stylex.props(s.trackName)}>{kit.rows[track]}</span>
                        <div {...stylex.props(s.pads)}>
                          {row.map((isOn, at) => {
                            const isNow = isPlaying && now === at;
                            const color = COLORS[track];
                            return <button key={at} type="button" aria-pressed={isOn} aria-label={\`\${kit.rows[track]}, step \${at + 1}\`} onClick={() => tap(track, at)} {...stylex.props(s.pad, at % 4 === 0 && s.padBeat, isOn && s.padOn(color), isNow && s.padNow, isNow && isOn && s.padHit)} />;
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <TempoTile tempo={tempo} onChange={setTempo} />

                <Tile title="Pick a chord" xstyle={s.third} style={{...onColor, backgroundColor: '#7CC4FF'}}>
                  <div {...stylex.props(s.chords)}>
                    {CHORDS.map(item => {
                      const isOn = item.id === chord;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => {
                            setChord(item.id);
                            wake()?.chord(item.notes);
                          }}
                          {...stylex.props(s.chord, isOn && s.chordOn)}>
                          <svg viewBox="-32 -32 64 64" aria-hidden {...stylex.props(s.chordSvg)}>
                            <path d={figure(item.a, item.b)} fill="none" stroke="currentColor" strokeWidth={2.200} strokeLinejoin="round" />
                          </svg>
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </Tile>

                <EchoTile
                  bright={shape.bright}
                  echo={shape.echo}
                  isPlaying={isPlaying}
                  step={step}
                  onChange={(bright, echo) => {
                    setShape({bright, echo});
                    sound.current?.shape(bright, echo);
                  }}
                />

                <Tile title="Use what’s lying around" xstyle={s.kit}>
                  <ul {...stylex.props(s.kits)}>
                    {KITS.map(item => {
                      const isOn = item.id === kitId;
                      return (
                        <li key={item.id}>
                          <button type="button" aria-pressed={isOn} onClick={() => setKitId(item.id)} {...stylex.props(s.kitRow, isOn && s.kitOn)}>
                            <KitArt kit={item} isOn={isOn} />
                            <span>
                              <span {...stylex.props(s.kitName)}>{item.name}</span>
                              <span {...stylex.props(s.kitRows)}>{item.rows.join(', ')}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Tile>

                <Tile
                  title={isMoIn ? 'Mo is in' : 'Mo wants to join'}
                  note={isMoIn ? (moAdded >= MO_ADDS.length ? 'He added six beats and went to bed.' : isPlaying ? \`He has added \${moAdded} so far.\` : 'Press Play and he starts adding beats.') : 'Send a link and play together. He edits your grid live.'}
                  xstyle={s.small}
                  style={{...onColor, backgroundColor: '#A78BFF'}}>
                  <svg width="104" height="92" viewBox="0 0 104 92" aria-hidden {...stylex.props(s.mo, isMoIn && s.moIn)}>
                    <path d="M8 6L46 22L29 29L22 46Z" fill="#17161C" stroke="#17161C" strokeWidth="6" strokeLinejoin="round" />
                    <rect x="34" y="46" width="66" height="40" rx="20" fill="#17161C" />
                    <text x="67" y="73" textAnchor="middle" fontSize="20" fontWeight="700" fill="#A78BFF">
                      Mo
                    </text>
                  </svg>
                  <div {...stylex.props(s.push)}>
                    <Button size="lg" variant={isMoIn ? 'secondary' : 'primary'} label={isMoIn ? 'Show him out' : 'Let him in'} onClick={() => setMoAdded(isMoIn ? null : 0)} />
                  </div>
                </Tile>

                <section {...stylex.props(s.tile, s.small)}>
                  <h2 {...stylex.props(s.h2)}>Take it with you</h2>
                  <div aria-hidden {...stylex.props(s.bars)}>
                    {Array.from({length: STEPS}, (_, i) => {
                      const weight = grid[0][i] ? 46 : 0;
                      const height = \`\${Math.min(100, 8 + weight + (grid[1][i] ? 30 : 0) + (grid[2][i] ? 12 : 0) + (grid[3][i] ? 18 : 0))}%\`;
                      return <span key={i} {...stylex.props(s.bar(height))} />;
                    })}
                  </div>
                  <div style={{gap: 8, alignItems: 'center'}} {...stylex.props(s.spread, s.push)}>
                    <span {...stylex.props(s.length)}>{seconds.toFixed(1)} s</span>
                    <SegmentedControl label="Bars" value={bars} onChange={setBars}>
                      <SegmentedControlItem value="2" label="2" />
                      <SegmentedControlItem value="4" label="4" />
                      <SegmentedControlItem value="8" label="8" />
                    </SegmentedControl>
                  </div>
                </section>

                <section style={onNight} {...stylex.props(s.tile, s.night, s.record)}>
                  <div {...stylex.props(s.recordText)}>
                    <h2 {...stylex.props(s.h2Big)}>You already made one</h2>
                    <p style={{maxWidth: 380, marginTop: 14, marginBottom: 24}} {...stylex.props(s.note)}>
                      That is your loop pressed onto a record. Save it, and it will be waiting in your yard when you sign up.
                    </p>
                    <div style={{flexWrap: 'wrap'}} {...stylex.props(s.row)}>
                      <Button size="lg" variant="primary" label="Save this loop" onClick={() => setSaved(saved + 1)} xstyle={s.tall} />
                      <span role="status">{saved === 0 ? '' : saved === 1 ? 'Saved as Loop 1' : \`Saved as Loop \${saved}\`}</span>
                    </div>
                  </div>
                  <div {...stylex.props(s.recordArt)}>
                    <RecordArt grid={grid} step={step} isPlaying={isPlaying} />
                  </div>
                </section>
              </div>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};