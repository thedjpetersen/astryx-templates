var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Step Sequencer Groovebox: a pocket drum machine and synth you can play.
 *
 * Frame: LayoutHeader (beat name, undo, clear) | LayoutContent: one machine on
 * a table. The machine has a screen, five knobs, a play key, eight voices by
 * sixteen steps, four patterns with a four-slot chain, three knobs for the
 * chosen voice, and an octave of keys.
 *
 * Every sound is made in the browser with Web Audio: six drums, a bass, and
 * keys, through one filter and one echo. Notes are scheduled a little ahead on
 * the audio clock and the lights follow that same clock, so what you see is
 * what you hear. Each voice has its own shape and color, and that shape jumps
 * on the screen when the voice plays.
 *
 * Steps go off, on, loud, off. Press a key to change the note of the step you
 * touched last. Space plays, 1 to 8 pick a voice, and A to K play the keys.
 *
 * Responsive contract:
 * - >=1000px: all sixteen steps, knobs and keys on one machine.
 * - <1000px: sixteen steps stay; the panels under them stack.
 * - <=720px: eight steps at a time with a switch for the other eight.
 *
 * Fixture policy: authored patterns and a fixed noise table. No clocks other
 * than the audio clock, no randomness, no network assets.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Undo2Icon, Volume2Icon, VolumeXIcon} from 'lucide-react';

// ============= FIXTURES =============

type VoiceId = 'kick' | 'snare' | 'clap' | 'hat' | 'open' | 'tom' | 'bass' | 'keys';

const VOICES: {id: VoiceId; name: string; color: string}[] = [
  {id: 'kick', name: 'Kick', color: '#FF5C35'},
  {id: 'snare', name: 'Snare', color: '#FFC31F'},
  {id: 'clap', name: 'Clap', color: '#FF93BC'},
  {id: 'hat', name: 'Hat', color: '#52CFC4'},
  {id: 'open', name: 'Open hat', color: '#5B9DFF'},
  {id: 'tom', name: 'Tom', color: '#A78BFF'},
  {id: 'bass', name: 'Bass', color: '#45C574'},
  {id: 'keys', name: 'Keys', color: '#C9D63C'},
];

interface Step {
  /** 0 off, 1 on, 2 loud. */
  hit: 0 | 1 | 2;
  /** Semitones above the voice's home note. */
  note: number;
}

type Pattern = Step[][];

/** x on, X loud, digits and a to c are notes (semitones 0 to 12), upper case loud. */
function parse(rows: string): Pattern {
  return rows
    .trim()
    .split(/\\s+/)
    .map(row =>
      [...row].map(mark => {
        if (mark === '.') return {hit: 0, note: 0};
        if (mark === 'x') return {hit: 1, note: 0};
        if (mark === 'X') return {hit: 2, note: 0};
        return {hit: 1, note: parseInt(mark, 13)};
      }),
    );
}

const PATTERNS: Pattern[] = [
  parse(\`X.....x...X.....
         ....X.......X...
         ............x..x
         x.x.x.x.x.x.x.x.
         ..............x.
         ................
         0..0..3...0..5.3
         ....7.....a...7.\`),
  parse(\`X.....x...X..x..
         ....X.......X..x
         ....x.......x...
         xxx.xxx.xxx.xxxx
         ......x.......x.
         .............x.x
         0..0..3...0..5.3
         ..7...a...c...a.\`),
  parse(\`X...X...X...X...
         ....X.......X...
         ....x.......x...
         ..x...x...x...x.
         ..X...X...X...X.
         ..........x..x..
         5.5.5.5.3.3.3.3.
         0...7...5...3...\`),
  parse(\`X...............
         ........X.......
         ................
         x...x...x...x...
         ................
         ....x.x...x.x.xx
         0.......3.......
         0.3.7.a.c.a.7.3.\`),
];

const LETTERS = ['A', 'B', 'C', 'D'];
const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B', 'C'];
const KEYBOARD = 'awsedftgyhujk';

interface Tone {
  tone: number;
  length: number;
  level: number;
}

interface Machine {
  speed: number;
  swing: number;
  filter: number;
  echo: number;
  volume: number;
}

const START_MACHINE: Machine = {speed: 112, swing: 22, filter: 88, echo: 26, volume: 72};
const START_TONES: Tone[] = VOICES.map((_, i) => ({tone: [50, 50, 50, 60, 55, 50, 42, 58][i], length: [50, 45, 45, 30, 60, 50, 48, 40][i], level: [90, 74, 62, 46, 44, 70, 76, 54][i]}));

// ============= SOUND =============

/** The same hiss every time, from a fixed generator. */
function noiseTable(audio: AudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

interface Rig {
  audio: AudioContext;
  noise: AudioBuffer;
  input: GainNode;
  filter: BiquadFilterNode;
  send: GainNode;
  delay: DelayNode;
  master: GainNode;
  scope: AnalyserNode;
}

function buildRig(): Rig {
  const audio = new AudioContext();
  const input = audio.createGain();
  const filter = audio.createBiquadFilter();
  const send = audio.createGain();
  const delay = audio.createDelay(1.5);
  const feedback = audio.createGain();
  const master = audio.createGain();
  const squash = audio.createDynamicsCompressor();
  const scope = audio.createAnalyser();
  filter.type = 'lowpass';
  filter.Q.value = 2;
  feedback.gain.value = 0.38;
  scope.fftSize = 256;
  input.connect(filter);
  filter.connect(master);
  filter.connect(send).connect(delay).connect(feedback).connect(delay);
  delay.connect(master);
  master.connect(squash).connect(scope).connect(audio.destination);
  return {audio, noise: noiseTable(audio), input, filter, send, delay, master, scope};
}

function tune(rig: Rig, machine: Machine) {
  const now = rig.audio.currentTime;
  rig.filter.frequency.setTargetAtTime(90 * Math.pow(180, machine.filter / 100), now, 0.02);
  rig.send.gain.setTargetAtTime(machine.echo / 130, now, 0.02);
  rig.delay.delayTime.setTargetAtTime((60 / machine.speed) * 0.75, now, 0.05);
  rig.master.gain.setTargetAtTime(Math.pow(machine.volume / 100, 1.6) * 0.9, now, 0.02);
}

function fall(rig: Rig, at: number, level: number, length: number): GainNode {
  const gain = rig.audio.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
  gain.connect(rig.input);
  return gain;
}

function wave(rig: Rig, type: OscillatorType, from: number, to: number, at: number, drop: number, length: number, out: AudioNode) {
  const osc = rig.audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + drop);
  osc.connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function hiss(rig: Rig, type: BiquadFilterType, frequency: number, at: number, length: number, out: AudioNode) {
  const source = rig.audio.createBufferSource();
  const band = rig.audio.createBiquadFilter();
  source.buffer = rig.noise;
  band.type = type;
  band.frequency.value = frequency;
  source.connect(band).connect(out);
  source.start(at, 0, Math.min(0.99, length + 0.02));
}

function sound(rig: Rig, voice: VoiceId, {hit, note}: Step, shape: Tone, at: number) {
  const level = (shape.level / 100) * (hit === 2 ? 1 : 0.62);
  const pitch = Math.pow(2, note / 12);
  const tone = shape.tone / 50;
  const length = Math.pow(shape.length / 50, 1.4);
  if (level <= 0) return;
  switch (voice) {
    case 'kick':
      wave(rig, 'sine', 150 * pitch * tone, 46 * pitch, at, 0.09, 0.34 * length, fall(rig, at, level, 0.08 + 0.34 * length));
      hiss(rig, 'highpass', 2400, at, 0.012, fall(rig, at, level * 0.28, 0.014));
      return;
    case 'snare':
      wave(rig, 'triangle', 230 * pitch, 168 * pitch, at, 0.06, 0.14, fall(rig, at, level * 0.55, 0.14));
      hiss(rig, 'highpass', 1500 * tone, at, 0.2 * length, fall(rig, at, level * 0.6, 0.05 + 0.18 * length));
      return;
    case 'clap':
      [0, 0.011, 0.023].forEach(late => hiss(rig, 'bandpass', 1150 * tone * pitch, at + late, 0.02, fall(rig, at + late, level * 0.85, 0.022)));
      hiss(rig, 'bandpass', 1250 * tone * pitch, at + 0.032, 0.18 * length, fall(rig, at + 0.032, level * 0.8, 0.04 + 0.15 * length));
      return;
    case 'hat':
      hiss(rig, 'highpass', 6800 * tone * pitch, at, 0.08 * length, fall(rig, at, level * 0.55, 0.02 + 0.08 * length));
      return;
    case 'open':
      hiss(rig, 'highpass', 6200 * tone * pitch, at, 0.4 * length, fall(rig, at, level * 0.5, 0.05 + 0.3 * length));
      return;
    case 'tom':
      wave(rig, 'sine', 210 * pitch * tone, 108 * pitch, at, 0.16, 0.36 * length, fall(rig, at, level * 0.9, 0.08 + 0.34 * length));
      return;
    case 'bass': {
      const out = fall(rig, at, level * 0.75, 0.1 + 0.36 * length);
      const mouth = rig.audio.createBiquadFilter();
      mouth.type = 'lowpass';
      mouth.Q.value = 7;
      mouth.frequency.setValueAtTime(1500 * tone, at);
      mouth.frequency.exponentialRampToValueAtTime(170, at + 0.2);
      mouth.connect(out);
      wave(rig, 'sawtooth', 65.4 * pitch, 65.4 * pitch, at, 0.01, 0.1 + 0.36 * length, mouth);
      return;
    }
    default: {
      const out = fall(rig, at, level * 0.36, 0.12 + 0.6 * length);
      const mouth = rig.audio.createBiquadFilter();
      mouth.type = 'lowpass';
      mouth.frequency.value = 2400 * tone;
      mouth.connect(out);
      [1, 1.004, 1.5].forEach(ratio => wave(rig, 'triangle', 261.6 * pitch * ratio, 261.6 * pitch * ratio, at, 0.01, 0.12 + 0.6 * length, mouth));
    }
  }
}

/** Off-beats land late by the swing; the pair still adds up to an eighth note. */
function stepSeconds({speed, swing}: Machine, step: number): number {
  const pair = 60 / speed / 2;
  const first = 0.5 + swing / 400;
  return pair * (step % 2 === 0 ? first : 1 - first);
}

// ============= SHAPES =============

/** Each voice is a little shape, used on its key and on the screen. */
function Shape({voice}: {voice: VoiceId}) {
  switch (voice) {
    case 'kick':
      return <circle cx="16" cy="16" r="12" />;
    case 'snare':
      return <rect x="5" y="5" width="22" height="22" rx="4" />;
    case 'clap':
      return <path d="M4 16a12 12 0 0 1 11-12v24A12 12 0 0 1 4 16ZM28 16A12 12 0 0 0 17 4v24a12 12 0 0 0 11-12Z" />;
    case 'hat':
      return <path d="M16 5 29 26H3Z" strokeLinejoin="round" />;
    case 'open':
      return <path fillRule="evenodd" d="M16 3a13 13 0 1 0 0 26 13 13 0 0 0 0-26Zm0 8a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" />;
    case 'tom':
      return <rect x="3" y="9" width="26" height="14" rx="7" />;
    case 'bass':
      return <path d="M4 28V16A12 12 0 0 1 28 16v12h-7V16a5 5 0 0 0-10 0v12Z" />;
    default:
      return <path d="M4 5h7v22H4zM13 5h7v13h-7zM22 5h6v22h-6z" />;
  }
}

/** Where the eyes sit: spread from the middle, height, and the mouth if there is room for one. */
const FACES: Record<VoiceId, [number, number, number]> = {
  kick: [4.5, 14, 20.5],
  snare: [4.5, 13, 20],
  clap: [6, 14, 0],
  hat: [4, 20.5, 0],
  open: [4.5, 7.4, 0],
  tom: [5, 16, 0],
  bass: [4, 8.4, 0],
  keys: [8.7, 11, 0],
};

function Glyph({voice, isDim}: {voice: VoiceId; isDim?: boolean}) {
  return (
    <svg viewBox="0 0 32 32" {...stylex.props(s.glyph, isDim && s.glyphDim)} aria-hidden>
      <Shape voice={voice} />
    </svg>
  );
}

// ============= KNOB =============

interface KnobProps {
  name: string;
  value: number;
  min?: number;
  max?: number;
  color: string;
  read?: string;
  onChange: (value: number) => void;
}

function Knob({name, value, min = 0, max = 100, color, read, onChange}: KnobProps) {
  const from = useRef<{y: number; value: number} | null>(null);
  const set = (next: number) => onChange(Math.round(Math.min(max, Math.max(min, next))));
  const turn = -140 + ((value - min) / (max - min)) * 280;
  return (
    <div {...stylex.props(s.knobBox)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        {...stylex.props(s.knob)}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          from.current = {y: event.clientY, value};
        }}
        onPointerMove={event => {
          if (from.current) set(from.current.value + ((from.current.y - event.clientY) / 150) * (max - min));
        }}
        onPointerUp={() => {
          from.current = null;
        }}
        onPointerCancel={() => {
          from.current = null;
        }}
        onKeyDown={event => {
          const by = event.shiftKey ? 10 : 1;
          const moves: Record<string, number> = {ArrowUp: by, ArrowRight: by, ArrowDown: -by, ArrowLeft: -by};
          if (!(event.key in moves)) return;
          event.preventDefault();
          set(value + moves[event.key]);
        }}>
        <svg viewBox="0 0 64 64" {...stylex.props(s.knobArt)} aria-hidden>
          {Array.from({length: 11}, (_, i) => (
            <line key={i} x1="32" y1="1.5" x2="32" y2="5" transform={\`rotate(\${-140 + i * 28} 32 32)\`} {...stylex.props(s.knobTick)} />
          ))}
          <circle cx="32" cy="34" r="22" {...stylex.props(s.knobShade)} />
          <circle cx="32" cy="32" r="22" fill={color} />
          <line x1="32" y1="13" x2="32" y2="26" transform={\`rotate(\${turn} 32 32)\`} {...stylex.props(s.knobLine)} />
        </svg>
      </div>
      <span {...stylex.props(s.knobName)}>{name}</span>
      <span {...stylex.props(s.knobRead)}>{read ?? value}</span>
    </div>
  );
}

// ============= SCREEN =============

interface ScreenProps {
  rig: Rig | null;
  machine: Machine;
  pattern: Pattern;
  letter: string;
  step: number;
  isPlaying: boolean;
  muted: VoiceId[];
}

function Screen({rig, machine, pattern, letter, step, isPlaying, muted}: ScreenProps) {
  const line = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (!isPlaying || !rig) {
      line.current?.setAttribute('d', 'M0 18H400');
      return;
    }
    const data = new Uint8Array(rig.scope.fftSize);
    let frame = 0;
    const draw = () => {
      rig.scope.getByteTimeDomainData(data);
      let path = '';
      for (let i = 0; i < 100; i++) path += \`\${i === 0 ? 'M' : 'L'}\${i * 4.04} \${(18 + ((data[i * 2] - 128) / 128) * 26).toFixed(1)}\`;
      line.current?.setAttribute('d', path);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, rig]);

  return (
    <div {...stylex.props(s.screen)} role="img" aria-label={\`Pattern \${letter}, \${machine.speed} beats a minute, step \${step + 1}\`}>
      <div {...stylex.props(s.screenTop)}>
        <span {...stylex.props(s.screenBig)}>{letter}</span>
        <span {...stylex.props(s.screenBig, s.screenSpeed)}>{machine.speed}</span>
      </div>
      <svg viewBox="0 0 400 104" {...stylex.props(s.band)} aria-hidden>
        {VOICES.map(({id, color}, index) => {
          const {hit} = pattern[index][step];
          const isHit = hit > 0 && !muted.includes(id);
          return (
            <g key={id} transform={\`translate(\${index * 50 + 9} 52)\`} fill={color} opacity={muted.includes(id) ? 0.25 : 1}>
              <g {...stylex.props(s.jumper, isHit && (hit === 2 ? s.jumpHigh : s.jump))}>
                <Shape voice={id} />
                <circle cx={16 - FACES[id][0]} cy={FACES[id][1]} r="2.200" fill="#14161A" />
                <circle cx={16 + FACES[id][0]} cy={FACES[id][1]} r="2.200" fill="#14161A" />
                {isHit && FACES[id][2] > 0 && <ellipse cx="16" cy={FACES[id][2]} rx="3" ry="2.600" fill="#14161A" />}
              </g>
              <rect x="6" y="37" width={20} height="3" rx="1.500" opacity={isHit ? 0.2 : 0.45} />
            </g>
          );
        })}
      </svg>
      <svg viewBox="0 0 400 36" preserveAspectRatio="none" {...stylex.props(s.scope)} aria-hidden>
        <path ref={line} d="M0 18H400" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

// ============= PAGE =============

export default function StepSequencerGroovebox() {
  const [patterns, setPatterns] = useState(PATTERNS);
  const [past, setPast] = useState<Pattern[][]>([]);
  const [shown, setShown] = useState(1);
  const [queued, setQueued] = useState<number | null>(null);
  const [chain, setChain] = useState([0, 1, 1, 2]);
  const [isChained, setIsChained] = useState(false);
  const [slot, setSlot] = useState(0);
  const [machine, setMachine] = useState(START_MACHINE);
  const [tones, setTones] = useState(START_TONES);
  const [muted, setMuted] = useState<VoiceId[]>([]);
  const [voice, setVoice] = useState(6);
  const [touched, setTouched] = useState(0);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [half, setHalf] = useState('0');
  const [held, setHeld] = useState<number | null>(null);
  const [rig, setRig] = useState<Rig | null>(null);
  const isPhone = useMediaQuery('(max-width: 720px)');

  const pattern = patterns[shown];

  // The scheduler reads the newest settings without being restarted by them.
  const live = useRef({patterns, shown, queued, chain, isChained, machine, tones, muted});
  useEffect(() => {
    live.current = {patterns, shown, queued, chain, isChained, machine, tones, muted};
  });

  const wake = useCallback((): Rig => {
    const next = rig ?? buildRig();
    if (!rig) {
      tune(next, live.current.machine);
      setRig(next);
    }
    void next.audio.resume();
    return next;
  }, [rig]);

  useEffect(() => {
    if (rig) tune(rig, machine);
  }, [rig, machine]);

  useEffect(() => () => void rig?.audio.close(), [rig]);

  useEffect(() => {
    if (!isPlaying || !rig) return;
    const {audio} = rig;
    const lights: {at: number; step: number; pattern: number; slot: number}[] = [];
    let next = 0;
    let at = audio.currentTime + 0.06;
    let playing = live.current.isChained ? live.current.chain[0] : live.current.shown;
    let bar = 0;
    const plan = () => {
      while (at < audio.currentTime + 0.12) {
        const now = live.current;
        if (next === 0) {
          playing = now.isChained ? now.chain[bar % now.chain.length] : (now.queued ?? now.shown);
        } else if (!now.isChained && now.queued === null) {
          playing = now.shown;
        }
        VOICES.forEach(({id}, index) => {
          const cell = now.patterns[playing][index][next];
          if (cell.hit > 0 && !now.muted.includes(id)) sound(rig, id, cell, now.tones[index], at);
        });
        lights.push({at, step: next, pattern: playing, slot: bar % now.chain.length});
        at += stepSeconds(now.machine, next);
        next = (next + 1) % 16;
        if (next === 0) bar += 1;
      }
    };
    plan();
    const timer = setInterval(plan, 25);
    let frame = 0;
    const follow = () => {
      while (lights.length && lights[0].at <= audio.currentTime) {
        const light = lights.shift();
        if (!light) break;
        setStep(light.step);
        setSlot(light.slot);
        if (light.step === 0) {
          setShown(light.pattern);
          setQueued(null);
        }
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
    };
  }, [isPlaying, rig]);

  const commit = (change: (pattern: Pattern) => Pattern) => {
    setPast(list => [...list.slice(-40), patterns]);
    setPatterns(patterns.map((old, i) => (i === shown ? change(old) : old)));
  };

  const setCell = (row: number, column: number, cell: Step) => commit(old => old.map((steps, r) => (r === row ? steps.map((was, c) => (c === column ? cell : was)) : steps)));

  const press = (row: number, column: number) => {
    const {hit, note} = pattern[row][column];
    const next = ((hit + 1) % 3) as Step['hit'];
    setVoice(row);
    setTouched(column);
    setCell(row, column, {hit: next, note});
    if (next > 0 && !isPlaying) {
      const {audio} = wake();
      sound(rig ?? wake(), VOICES[row].id, {hit: next, note}, tones[row], audio.currentTime + 0.01);
    }
  };

  const strike = (note: number) => {
    const machineRig = wake();
    sound(machineRig, VOICES[voice].id, {hit: 2, note}, tones[voice], machineRig.audio.currentTime + 0.005);
    setHeld(note);
    if (pattern[voice][touched].hit > 0) setCell(voice, touched, {...pattern[voice][touched], note});
  };

  const pickVoice = (index: number) => {
    setVoice(index);
    const first = pattern[index].findIndex(({hit}) => hit > 0);
    setTouched(Math.max(0, first));
    if (!isPlaying) {
      const machineRig = wake();
      sound(machineRig, VOICES[index].id, {hit: 2, note: 0}, tones[index], machineRig.audio.currentTime + 0.01);
    }
  };

  const togglePlay = () => {
    if (!isPlaying) wake();
    setStep(0);
    setIsPlaying(!isPlaying);
  };

  const choose = (index: number) => {
    if (isPlaying && !isChained) setQueued(index === shown ? null : index);
    else if (!isPlaying) setShown(index);
  };

  const undo = () => {
    const back = past[past.length - 1];
    if (!back) return;
    setPatterns(back);
    setPast(past.slice(0, -1));
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === ' ' && (event.target as HTMLElement).tagName !== 'BUTTON') {
      event.preventDefault();
      togglePlay();
    } else if (/^[1-8]$/.test(key)) pickVoice(Number(key) - 1);
    else if (KEYBOARD.includes(key) && !event.repeat) strike(KEYBOARD.indexOf(key));
  };

  const columns = useMemo(() => {
    const from = isPhone ? Number(half) * 8 : 0;
    return Array.from({length: isPhone ? 8 : 16}, (_, i) => from + i);
  }, [isPhone, half]);

  const chosen = VOICES[voice];
  const touchedNote = pattern[voice][touched].hit > 0 ? pattern[voice][touched].note : null;
  const setTone = (key: keyof Tone, value: number) => setTones(list => list.map((tone, i) => (i === voice ? {...tone, [key]: value} : tone)));

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey} onKeyUp={() => setHeld(null)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <h1 {...stylex.props(s.h1)}>Late bus home</h1>
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              <Button label={\`Clear \${LETTERS[shown]}\`} variant="ghost" onClick={() => commit(old => old.map(steps => steps.map(({note}) => ({hit: 0, note}))))} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.table)}>
              <main {...stylex.props(s.body)}>
                <div {...stylex.props(s.top)}>
                  <Screen rig={rig} machine={machine} pattern={pattern} letter={LETTERS[shown]} step={step} isPlaying={isPlaying} muted={muted} />
                  <div {...stylex.props(s.knobs)}>
                    <Knob name="Speed" min={60} max={180} value={machine.speed} color="#FF5C35" onChange={speed => setMachine({...machine, speed})} />
                    <Knob name="Swing" value={machine.swing} color="#FFC31F" onChange={swing => setMachine({...machine, swing})} />
                    <Knob name="Filter" value={machine.filter} color="#5B9DFF" onChange={filter => setMachine({...machine, filter})} />
                    <Knob name="Echo" value={machine.echo} color="#45C574" onChange={echo => setMachine({...machine, echo})} />
                    <Knob name="Volume" value={machine.volume} color="var(--knob)" onChange={volume => setMachine({...machine, volume})} />
                  </div>
                  <button type="button" aria-label={isPlaying ? 'Stop' : 'Play'} onClick={togglePlay} {...stylex.props(s.playKey, isPlaying && s.playKeyOn)}>
                    <svg viewBox="0 0 32 32" {...stylex.props(s.playArt)} aria-hidden>
                      {isPlaying ? <rect x="8" y="8" width="16" height="16" rx="2" /> : <path d="M10 6.500 26 16 10 25.500Z" strokeLinejoin="round" />}
                    </svg>
                  </button>
                </div>

                {isPhone && (
                  <SegmentedControl label="Steps" layout="fill" value={half} onChange={setHalf}>
                    <SegmentedControlItem value="0" label="Steps 1 to 8" />
                    <SegmentedControlItem value="1" label="Steps 9 to 16" />
                  </SegmentedControl>
                )}

                <div {...stylex.props(s.grid)} role="group" aria-label={\`Pattern \${LETTERS[shown]}\`}>
                  <span />
                  <div {...stylex.props(s.steps)} aria-hidden>
                    {columns.map(column => (
                      <span key={column} {...stylex.props(s.lamp, column % 4 === 0 && s.beatStart, column % 4 === 0 && s.lampBeat, isPlaying && column === step && s.lampOn)} />
                    ))}
                  </div>
                  <span {...stylex.props(s.wide)} />
                  {VOICES.map(({id, name, color}, row) => {
                    const isMuted = muted.includes(id);
                    return (
                      <div key={id} {...stylex.props(s.row)}>
                        <button type="button" aria-pressed={voice === row} aria-label={name} onClick={() => pickVoice(row)} {...stylex.props(s.voice, voice === row && s.voiceOn)}>
                          <span {...stylex.props(s.voiceGlyph, s.ink(color))}>
                            <Glyph voice={id} isDim={isMuted} />
                          </span>
                          <span {...stylex.props(s.wide)}>{name}</span>
                        </button>
                        <div {...stylex.props(s.steps)}>
                          {columns.map(column => {
                            const {hit, note} = pattern[row][column];
                            const isNow = isPlaying && column === step;
                            return (
                              <button
                                key={column}
                                type="button"
                                aria-label={\`\${name}, step \${column + 1}, \${['off', 'on', 'loud'][hit]}\`}
                                aria-pressed={hit > 0}
                                onClick={() => press(row, column)}
                                {...stylex.props(
                                  s.pad,
                                  column % 4 === 0 && s.beatStart,
                                  Math.floor(column / 4) % 2 === 1 && s.padAlt,
                                  hit > 0 && s.padOn(color),
                                  hit > 0 && isMuted && s.padMuted,
                                  isNow && s.padNow,
                                  isNow && hit > 0 && s.padHit,
                                  row === voice && column === touched && hit > 0 && s.padTouched,
                                )}>
                                {hit > 0 && (row >= 6 ? <span {...stylex.props(s.padNote, hit === 2 && s.padNoteLoud)}>{NOTES[note]}</span> : hit === 2 && <span {...stylex.props(s.padLoud)} />)}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          aria-pressed={isMuted}
                          aria-label={isMuted ? \`Turn \${name} on\` : \`Turn \${name} off\`}
                          onClick={() => setMuted(isMuted ? muted.filter(other => other !== id) : [...muted, id])}
                          {...stylex.props(s.mute, s.wide, isMuted && s.muteOn)}>
                          <Icon icon={isMuted ? VolumeXIcon : Volume2Icon} size="sm" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div {...stylex.props(s.bottom)}>
                  <section {...stylex.props(s.bank)} aria-label="Patterns">
                    <div {...stylex.props(s.letters)}>
                      {LETTERS.map((letter, index) => (
                        <button
                          key={letter}
                          type="button"
                          aria-pressed={index === shown}
                          aria-label={\`Pattern \${letter}\`}
                          onClick={() => choose(index)}
                          {...stylex.props(s.letter, index === shown && s.letterOn, index === queued && s.letterNext)}>
                          {letter}
                        </button>
                      ))}
                    </div>
                    <div {...stylex.props(s.chain)}>
                      <Switch label="Chain" value={isChained} onChange={setIsChained} size="sm" />
                      <div {...stylex.props(s.slots, !isChained && s.slotsOff)}>
                        {chain.map((index, at) => (
                          <button
                            key={at}
                            type="button"
                            aria-label={\`Slot \${at + 1}, pattern \${LETTERS[index]}. Press to change\`}
                            onClick={() => setChain(chain.map((was, i) => (i === at ? (was + 1) % 4 : was)))}
                            {...stylex.props(s.slot, isPlaying && isChained && at === slot && s.slotOn)}>
                            {LETTERS[index]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section {...stylex.props(s.shape)} aria-label={\`\${chosen.name} sound\`}>
                    <Knob name="Tone" value={tones[voice].tone} color={chosen.color} onChange={value => setTone('tone', value)} />
                    <Knob name="Length" value={tones[voice].length} color={chosen.color} onChange={value => setTone('length', value)} />
                    <Knob name="Level" value={tones[voice].level} color={chosen.color} onChange={value => setTone('level', value)} />
                  </section>

                  <section {...stylex.props(s.keys)} aria-label={\`\${chosen.name} keys\`}>
                    {NOTES.map((name, note) => {
                      const isBlack = name.length > 1;
                      const isOn = held === note || (held === null && touchedNote === note);
                      const whiteBefore = NOTES.slice(0, note).filter(other => other.length === 1).length;
                      return (
                        <button
                          key={note}
                          type="button"
                          aria-label={\`\${name}\${note === 12 ? ' high' : ''}\`}
                          onPointerDown={(event: PointerEvent) => {
                            event.preventDefault();
                            strike(note);
                          }}
                          onPointerUp={() => setHeld(null)}
                          onPointerLeave={() => setHeld(null)}
                          onKeyDown={event => event.key === 'Enter' && strike(note)}
                          {...stylex.props(s.key, isBlack ? s.keyBlack(whiteBefore * 12.5) : s.keyWhite(whiteBefore * 12.5), isOn && s.keyOn(chosen.color))}>
                          {!isBlack && name}
                        </button>
                      );
                    })}
                  </section>
                </div>
              </main>
              <p {...stylex.props(s.hint)}>Tap a step for on, again for loud, again for off. Keys change the note of the step you touched last.</p>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 720px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--table': 'light-dark(#C9CED3, #0E0F11)',
  '--shell': 'light-dark(#F1F3F4, #2A2C30)',
  '--shell-edge': 'light-dark(#A9B0B7, #050506)',
  '--shell-light': 'light-dark(#FFFFFF, #43464C)',
  '--pad': 'light-dark(#D9DDE0, #3D4046)',
  '--pad-alt': 'light-dark(#C5CBD0, #34373C)',
  '--pad-now': 'light-dark(#FFFFFF, #6A6F78)',
  '--key': 'light-dark(#FFFFFF, #D5D8DB)',
  '--key-edge': 'light-dark(#B9BFC5, #0A0B0C)',
  '--knob': 'light-dark(#3A3E44, #A9AEB5)',
  '--knob-mark': 'light-dark(#FFFFFF, #14161A)',
  '--knob-shade': 'light-dark(rgba(30, 40, 50, 0.28), rgba(0, 0, 0, 0.6))',
  '--print': 'light-dark(#1A1C1F, #EDEFF1)',
  '--print-soft': 'light-dark(#565D65, #A6ACB3)',
  '--color-background-surface': 'light-dark(#C9CED3, #0E0F11)',
  '--color-text-secondary': 'light-dark(#3D434A, #A6ACB3)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--table)',
    color: 'var(--print)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 6, height: 56, paddingInline: {default: 20, [PHONE]: 14}, backgroundColor: 'var(--table)'},
  h1: {flexGrow: 1, margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650},

  table: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: {default: 'center', [PHONE]: 'flex-start'},
    gap: 16,
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 0},
    paddingBlockStart: 6,
    paddingBlockEnd: {default: 28, [PHONE]: 20},
    backgroundColor: 'var(--table)',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 20, [PHONE]: 14},
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 1200,
    padding: {default: 26, [PHONE]: 12},
    borderRadius: {default: 34, [PHONE]: 24},
    backgroundColor: 'var(--shell)',
    boxShadow: 'inset 0 2px 0 var(--shell-light), 0 8px 0 var(--shell-edge), 0 26px 50px rgba(0, 0, 0, 0.28)',
  },
  hint: {margin: 0, paddingBlockStart: 6, paddingInline: 16, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textAlign: 'center'},

  // ---- top ----
  top: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto 104px', [NARROW]: 'minmax(0, 1fr) 96px', [PHONE]: 'minmax(0, 1fr) 72px'},
    alignItems: 'center',
    columnGap: {default: 26, [PHONE]: 10},
    rowGap: 14,
  },
  screen: {
    position: 'relative',
    height: {default: 158, [PHONE]: 128},
    borderRadius: 16,
    backgroundColor: '#14161A',
    boxShadow: 'inset 0 0 0 3px #000, 0 1px 0 var(--shell-light)',
    overflow: 'hidden',
  },
  screenTop: {position: 'absolute', insetInline: 18, insetBlockStart: 10, display: 'flex', justifyContent: 'space-between'},
  screenBig: {fontSize: {default: 30, [PHONE]: 24}, lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.02em', color: '#F4F6F8', fontVariantNumeric: 'tabular-nums'},
  screenSpeed: {color: '#FF5C35'},
  band: {position: 'absolute', insetInline: 14, insetBlockEnd: {default: 14, [PHONE]: 18}, width: 'calc(100% - 28px)', height: {default: 118, [PHONE]: 86}, overflow: 'visible'},
  jumper: {transformBox: 'fill-box', transformOrigin: '50% 100%', transitionProperty: 'transform', transitionDuration: {default: '180ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.6, 1)'},
  jump: {transform: 'translateY(-15px) scale(1, 1.08)', transitionDuration: '30ms'},
  jumpHigh: {transform: 'translateY(-28px) scale(1.06, 1.16)', transitionDuration: '30ms'},
  scope: {
    position: 'absolute',
    insetInline: 3,
    insetBlockEnd: 1,
    width: 'calc(100% - 6px)',
    height: 22,
    fill: 'none',
    stroke: '#F4F6F8',
    strokeWidth: 2,
    opacity: 0.55,
  },
  knobs: {display: 'flex', gap: {default: 14, [PHONE]: 4}, justifyContent: {default: 'flex-start', [NARROW]: 'space-around'}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: 2}},
  knobBox: {display: 'flex', flexDirection: 'column', alignItems: 'center', width: {default: 76, [PHONE]: 64}},
  knob: {
    width: {default: 72, [PHONE]: 58},
    height: {default: 72, [PHONE]: 58},
    borderRadius: 36,
    cursor: 'ns-resize',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
  },
  knobArt: {display: 'block', width: '100%', height: '100%'},
  knobTick: {stroke: 'var(--print-soft)', strokeWidth: 1.5, strokeLinecap: 'round'},
  knobShade: {fill: 'var(--knob-shade)'},
  knobLine: {stroke: 'var(--knob-mark)', strokeWidth: 5, strokeLinecap: 'round'},
  knobName: {fontSize: 14, lineHeight: '18px', fontWeight: 600, marginBlockStart: 4},
  knobRead: {fontSize: 13, lineHeight: '17px', color: 'var(--print-soft)', fontVariantNumeric: 'tabular-nums'},
  playKey: {
    display: 'grid',
    placeItems: 'center',
    height: {default: 104, [PHONE]: 128},
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: '#FF5C35',
    color: '#1A0B06',
    boxShadow: 'inset 0 2px 0 rgba(255, 255, 255, 0.4), 0 6px 0 #B83413',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--print)'},
    outlineOffset: 3,
    transform: {default: 'none', ':active': 'translateY(4px)'},
  },
  playKeyOn: {transform: 'translateY(4px)', boxShadow: 'inset 0 2px 0 rgba(255, 255, 255, 0.4), 0 2px 0 #B83413'},
  playArt: {width: 44, height: 44, fill: 'currentColor'},

  // ---- grid ----
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: '122px minmax(0, 1fr) 40px', [PHONE]: '40px minmax(0, 1fr)'},
    columnGap: {default: 12, [PHONE]: 8},
    rowGap: {default: 7, [PHONE]: 6},
    alignItems: 'center',
  },
  wide: {display: {default: 'inline', [PHONE]: 'none'}},
  row: {display: 'contents'},
  steps: {display: 'flex', gap: {default: 6, [PHONE]: 5}},
  beatStart: {marginInlineStart: {default: 8, ':first-child': 0, [PHONE]: {default: 5, ':first-child': 0}}},
  lamp: {flexGrow: 1, flexBasis: 0, height: 6, borderRadius: 3, backgroundColor: 'var(--pad)'},
  lampBeat: {backgroundColor: 'var(--print-soft)'},
  lampOn: {backgroundColor: '#FF5C35', boxShadow: '0 0 12px #FF5C35'},
  voice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: {default: 'flex-start', [PHONE]: 'center'},
    gap: 10,
    height: 38,
    paddingInline: {default: 8, [PHONE]: 0},
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--pad)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
  },
  voiceOn: {backgroundColor: {default: 'var(--pad)', ':hover': 'var(--pad)'}},
  voiceGlyph: {display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 8, backgroundColor: '#14161A', flexShrink: 0},
  ink: (color: string) => ({color}),
  glyph: {width: 18, height: 18, fill: 'currentColor'},
  glyphDim: {opacity: 0.3},
  pad: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 38,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'var(--pad)',
    color: '#14161A',
    cursor: 'pointer',
    boxShadow: 'inset 0 -3px 0 rgba(0, 0, 0, 0.1)',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
    outlineOffset: 2,
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(1.08)'}},
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  padAlt: {backgroundColor: 'var(--pad-alt)'},
  padOn: (color: string) => ({backgroundColor: color}),
  padMuted: {opacity: 0.35},
  padNow: {boxShadow: 'inset 0 0 0 2.5px var(--pad-now)'},
  padHit: {transform: 'scale(1.09)', transitionDuration: '20ms'},
  padTouched: {boxShadow: '0 0 0 2px var(--shell), 0 0 0 4.5px var(--print)'},
  padLoud: {width: 13, height: 13, borderRadius: 7, backgroundColor: '#14161A'},
  padNote: {fontSize: 14, lineHeight: '18px', fontWeight: 650},
  padNoteLoud: {fontWeight: 800, textDecorationLine: 'underline', textDecorationThickness: 2, textUnderlineOffset: 3},
  mute: {
    placeItems: 'center',
    display: {default: 'grid', [PHONE]: 'none'},
    width: 38,
    height: 38,
    padding: 0,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--pad)'}},
    color: 'var(--print-soft)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
  },
  muteOn: {backgroundColor: 'var(--print)', color: 'var(--shell)'},

  // ---- bottom ----
  bottom: {
    display: 'grid',
    gridTemplateColumns: {default: '248px auto minmax(0, 1fr)', [NARROW]: '248px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 30,
    rowGap: 16,
  },
  bank: {display: 'flex', flexDirection: 'column', gap: 12},
  letters: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8},
  letter: {
    height: 52,
    padding: 0,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: 'var(--key)',
    color: '#14161A',
    boxShadow: '0 4px 0 var(--key-edge)',
    fontFamily: 'inherit',
    fontSize: 20,
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
    outlineOffset: 3,
  },
  letterOn: {backgroundColor: '#14161A', color: '#FFFFFF', transform: 'translateY(3px)', boxShadow: '0 1px 0 var(--key-edge)'},
  letterNext: {backgroundColor: '#FFC31F'},
  chain: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  slots: {display: 'flex', gap: 5},
  slotsOff: {opacity: 0.55},
  slot: {
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: 'var(--pad)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
  },
  slotOn: {backgroundColor: '#FF5C35', color: '#1A0B06'},
  shape: {display: 'flex', gap: 10, justifyContent: {default: 'flex-start', [PHONE]: 'space-around'}},
  keys: {position: 'relative', height: {default: 118, [PHONE]: 112}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, touchAction: 'none', userSelect: 'none'},
  key: {
    position: 'absolute',
    insetBlockStart: 0,
    padding: 0,
    borderWidth: 0,
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--print)'},
    outlineOffset: 2,
  },
  keyWhite: (at: number) => ({
    insetInlineStart: \`calc(\${at}% + 2px)\`,
    width: 'calc(12.5% - 4px)',
    height: 'calc(100% - 5px)',
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingBlockEnd: 8,
    borderRadius: 11,
    backgroundColor: 'var(--key)',
    color: '#14161A',
    boxShadow: '0 5px 0 var(--key-edge)',
  }),
  keyBlack: (at: number) => ({
    insetInlineStart: \`\${at - 3.6}%\`,
    width: '7.2%',
    height: '56%',
    zIndex: 1,
    borderRadius: 9,
    backgroundColor: '#14161A',
    boxShadow: '0 4px 0 #000, 0 0 0 2px var(--shell)',
  }),
  keyOn: (color: string) => ({backgroundColor: color}),
});
`;export{e as default};