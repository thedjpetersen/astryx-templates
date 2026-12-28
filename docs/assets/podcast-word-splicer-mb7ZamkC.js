var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Podcast Word Splicer: edit a recording by editing its words. Select some,
 * cut them, and the sound closes up and the running time drops.
 *
 * Frame: LayoutHeader (episode, running time, undo, copy script) |
 * LayoutContent: the transcript | LayoutPanel end 312: tidy up, chapters, and
 * what has been cut | LayoutFooter: the sound itself, word by word, with a
 * strip of the whole episode under it.
 *
 * Every word carries its own time. A cut only marks words; the waveform, the
 * running time, the chapters, and the playhead all work from what is left.
 * Playing makes a soft murmur for each word, pitched to the speaker, so a cut
 * can be heard as well as seen.
 *
 * Responsive contract:
 * - >=1080px: transcript beside the panel, sound across the bottom.
 * - <1080px: the panel's contents move under the transcript.
 * - <=640px: speaker names sit above their words; tapping a word selects it
 *   and the arrows on the toolbar grow the selection.
 *
 * Fixture policy: one short interview with authored fillers, repeats, and
 * pauses. No clocks (playback uses the frame timestamp), randomness, or
 * network assets.
 */

import {useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {
  CheckIcon,
  CopyIcon,
  MoveLeftIcon,
  MoveRightIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  ScissorsIcon,
  Undo2Icon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Speaker = 'nia' | 'walt';
type Kind = 'word' | 'filler' | 'repeat' | 'pause';

const PEOPLE: Record<Speaker, {name: string; role: string; pitch: number}> = {
  nia: {name: 'Nia', role: 'Host', pitch: 208},
  walt: {name: 'Walt', role: 'Guest', pitch: 112},
};

/** {filler}, <repeat>, |seconds of silence|. */
const SCRIPT: [Speaker, string][] = [
  ['nia', 'You kept this light for thirty one years. {Um,} |1.2| What does the last night look like?'],
  ['walt', '{Well,} honestly, quiet. I climbed the stairs same as always, two hundred and four of them. {You know,} <I> I still counted. And then I sat with the lamp and {like,} |1.6| I didn’t turn it off. I let the sun do it.'],
  ['nia', 'You let the sun do it. {Um,} {so} nobody threw a switch?'],
  ['walt', 'Nobody threw a switch. The new one is {uh} the size of a jam jar. It clicks itself on. <It’s> It’s a good light, it really is. {But um} it doesn’t need anyone, and {I mean} that takes some getting used to.'],
  ['nia', 'Let’s go back. How did you get the job?'],
  ['walt', 'I answered an ad for a painter. {Uh,} they wanted the railings done. |1.8| And the old keeper, Agnes, she watched me work for a week and she said, {like,} you don’t look down. <Do you> Do you want to learn the lamp?'],
  ['nia', 'And you said yes.'],
  ['walt', 'I said, what does it pay? {You know.} |1.1| Then I said yes.'],
  ['nia', '{So um} what will you miss? Not the stairs.'],
  ['walt', 'Oh, the stairs. |2.1| I’ll miss the stairs more than anything. {You know,} you get to the top and your heart is going and <and> the whole sea is just there, every single time. {I mean,} who gets that at work?'],
  ['nia', 'Walt Pruitt kept the Gull Rock light until this March. He says he’s taking up painting again.'],
];

const CHAPTERS = [
  {name: 'The last night', turn: 0},
  {name: 'A light like a jam jar', turn: 2},
  {name: 'An ad for a painter', turn: 4},
  {name: 'What he’ll miss', turn: 8},
];

interface Bit {
  id: number;
  turn: number;
  speaker: Speaker;
  kind: Kind;
  text: string;
  /** Seconds this lasts in the recording. */
  length: number;
}

const BITS: Bit[] = SCRIPT.flatMap(([speaker, line], turn) => {
  const list: Omit<Bit, 'id'>[] = [];
  for (const [, filler, repeat, pause, word] of line.matchAll(/\\{([^}]+)\\}|<([^>]+)>|\\|([\\d.]+)\\||([^\\s{}<>|]+)/g)) {
    if (pause) {
      list.push({turn, speaker, kind: 'pause', text: \`\${pause} s\`, length: Number(pause)});
      continue;
    }
    const kind: Kind = filler ? 'filler' : repeat ? 'repeat' : 'word';
    for (const text of (filler ?? repeat ?? word).split(' ')) {
      list.push({turn, speaker, kind, text, length: 0.13 + text.length * 0.052 + (/[.?]$/.test(text) ? 0.22 : /,$/.test(text) ? 0.1 : 0)});
    }
  }
  return list;
}).map((bit, id) => ({...bit, id}));

const FULL = BITS.reduce((sum, {length}) => sum + length, 0);

/** What had already gone when this page was opened. */
const START_CUTS = BITS.filter(({kind, turn}) => turn < 2 && kind !== 'word' && kind !== 'repeat').slice(0, 3).map(({id}) => id);
const START_PICK = {
  from: BITS.findIndex(({turn, text}) => turn === 1 && text === 'And'),
  to: BITS.findIndex(({turn, text}) => turn === 1 && text === 'like,'),
};

const TIDY: {kind: Kind; name: string; hint: string}[] = [
  {kind: 'filler', name: 'Ums and you knows', hint: 'words'},
  {kind: 'pause', name: 'Long pauses', hint: 'pauses'},
  {kind: 'repeat', name: 'Said twice', hint: 'words'},
];

// ============= HELPERS =============

function clock(seconds: number): string {
  const whole = Math.round(seconds);
  return \`\${Math.floor(whole / 60)}:\${String(whole % 60).padStart(2, '0')}\`;
}

function sum(bits: Bit[]): number {
  return bits.reduce((total, {length}) => total + length, 0);
}

/** A fixed pseudo-shape for each bar, so the same word always looks the same. */
function loudness(id: number, bar: number, bars: number): number {
  const wobble = Math.abs(Math.sin(id * 12.9898 + bar * 78.233) * 43758.5453) % 1;
  const swell = Math.sin(((bar + 0.7) / (bars + 0.4)) * Math.PI);
  return 0.16 + swell * (0.36 + wobble * 0.48);
}

/** Runs of neighbouring cut words, each one a splice. */
function runsOf(cuts: Set<number>): Bit[][] {
  const runs: Bit[][] = [];
  for (const bit of BITS) {
    if (!cuts.has(bit.id)) continue;
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1].id === bit.id - 1 && last[0].turn === bit.turn) last.push(bit);
    else runs.push([bit]);
  }
  return runs;
}

interface Pick {
  from: number;
  to: number;
}

function inPick(pick: Pick | null, id: number): boolean {
  return pick !== null && id >= Math.min(pick.from, pick.to) && id <= Math.max(pick.from, pick.to);
}

// ============= MURMUR =============

/** A short vowel-like hum at the speaker's pitch, one for each word. */
function murmur(audio: AudioContext, bit: Bit) {
  if (bit.kind === 'pause') return;
  const now = audio.currentTime;
  const voice = audio.createOscillator();
  const mouth = audio.createBiquadFilter();
  const level = audio.createGain();
  voice.type = 'sawtooth';
  const pitch = PEOPLE[bit.speaker].pitch * (1 + Math.sin(bit.id * 2.3) * 0.09);
  voice.frequency.setValueAtTime(pitch * 1.05, now);
  voice.frequency.linearRampToValueAtTime(pitch * 0.94, now + bit.length);
  mouth.type = 'bandpass';
  mouth.Q.value = 3.2;
  mouth.frequency.setValueAtTime(420 + (bit.id % 5) * 130, now);
  mouth.frequency.linearRampToValueAtTime(820 - (bit.id % 4) * 110, now + bit.length * 0.7);
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(0.16, now + 0.03);
  level.gain.linearRampToValueAtTime(0, now + bit.length * 0.86);
  voice.connect(mouth).connect(level).connect(audio.destination);
  voice.start(now);
  voice.stop(now + bit.length);
}

// ============= PAGE =============

export default function PodcastWordSplicer() {
  const [cutList, setCutList] = useState(START_CUTS);
  const [past, setPast] = useState<number[][]>([]);
  const [pick, setPick] = useState<Pick | null>(START_PICK);
  const [place, setPlace] = useState(11.4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isShowingCuts, setIsShowingCuts] = useState(true);
  const [copied, setCopied] = useState('');
  const isWide = useMediaQuery('(min-width: 1080px)');
  const audio = useRef<AudioContext | null>(null);

  const cuts = useMemo(() => new Set(cutList), [cutList]);
  /** Where each word starts once the cuts have closed up. */
  const starts = useMemo(() => {
    let at = 0;
    return BITS.map(({id, length}) => {
      const start = at;
      if (!cuts.has(id)) at += length;
      return start;
    });
  }, [cuts]);
  const runtime = sum(BITS.filter(({id}) => !cuts.has(id)));
  const now = BITS.find(({id, length}) => !cuts.has(id) && place >= starts[id] && place < starts[id] + length);
  const nowId = now?.id ?? -1;

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (stamp: number) => {
      const step = last === null ? 0 : (stamp - last) / 1000;
      last = stamp;
      setPlace(at => Math.min(at + step, runtime));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, runtime]);

  useEffect(() => {
    if (isPlaying && place >= runtime) setIsPlaying(false);
  }, [isPlaying, place, runtime]);

  useEffect(() => {
    if (isPlaying && !isMuted && nowId >= 0 && audio.current) murmur(audio.current, BITS[nowId]);
  }, [isPlaying, isMuted, nowId]);

  useEffect(() => () => void audio.current?.close(), []);

  const commit = (next: number[]) => {
    setPast(list => [...list.slice(-40), cutList]);
    setCutList(next);
  };
  const cut = (ids: number[]) => {
    commit([...new Set([...cutList, ...ids])]);
    setPick(null);
  };
  const restore = (ids: number[]) => commit(cutList.filter(id => !ids.includes(id)));

  const undo = () => {
    const back = past[past.length - 1];
    if (!back) return;
    setCutList(back);
    setPast(past.slice(0, -1));
  };

  const play = () => {
    if (!isPlaying) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
      if (place >= runtime - 0.05) setPlace(0);
    }
    setIsPlaying(!isPlaying);
  };

  const picked = pick ? BITS.filter(({id}) => inPick(pick, id)) : [];
  const isPickCut = picked.length > 0 && picked.every(({id}) => cuts.has(id));

  const grow = (by: number) => {
    if (!pick) return;
    setPick({...pick, to: Math.min(BITS.length - 1, Math.max(0, pick.to + by))});
  };

  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const isControl = target.closest('button, input') !== null;
    if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
      event.preventDefault();
      undo();
    } else if (event.key === ' ' && !isControl) {
      event.preventDefault();
      play();
    } else if ((event.key === 'Backspace' || event.key === 'Delete' || event.key === 'x') && picked.length > 0) {
      event.preventDefault();
      if (isPickCut) restore(picked.map(({id}) => id));
      else cut(picked.map(({id}) => id));
    } else if (event.key === 'Escape') {
      setPick(null);
    } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && pick) {
      event.preventDefault();
      const by = event.key === 'ArrowLeft' ? -1 : 1;
      if (event.shiftKey) grow(by);
      else {
        const at = Math.min(BITS.length - 1, Math.max(0, pick.to + by));
        setPick({from: at, to: at});
      }
    }
  };

  const script = SCRIPT.map(([speaker], turn) => {
    const words = BITS.filter(bit => bit.turn === turn && bit.kind !== 'pause' && !cuts.has(bit.id)).map(({text}) => text);
    return words.length ? \`\${PEOPLE[speaker].name}: \${words.join(' ')}\` : '';
  })
    .filter(Boolean)
    .join('\\n\\n');

  const side = (
    <Side
      cuts={cuts}
      starts={starts}
      place={place}
      onCut={cut}
      onRestore={restore}
      onSeek={at => setPlace(at)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 34 34" {...stylex.props(s.mark)} aria-hidden>
                <rect width="34" height="34" rx="10" fill="var(--nia)" />
                <g stroke="#fff" strokeWidth="3" strokeLinecap="round">
                  <path d="M8 14v6M13 10v14M21 7.500v19M26 13v8" />
                </g>
                <path d="M17 4v26" stroke="#fff" strokeWidth="1.600" strokeDasharray="1.500 3.500" strokeLinecap="round" />
              </svg>
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>The last keeper of Gull Rock</h1>
                <p {...stylex.props(s.sub)}>Odd Hours, episode 48</p>
              </div>
              <div {...stylex.props(s.runtime)} aria-live="polite">
                <span {...stylex.props(s.runtimeNow)}>{clock(runtime)}</span>
                <span {...stylex.props(s.sub, s.runtimeWas)}>{cutList.length ? \`\${clock(FULL - runtime)} shorter\` : 'Nothing cut yet'}</span>
              </div>
              <IconButton label="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
              <Button
                label={copied === script ? 'Copied' : 'Copy script'}
                variant={isWide ? 'primary' : 'ghost'}
                isIconOnly={!isWide}
                icon={<Icon icon={copied === script ? CheckIcon : CopyIcon} size="sm" />}
                onClick={() => {
                  void navigator.clipboard?.writeText(script).catch(() => undefined);
                  setCopied(script);
                }}
              />
            </div>
          </LayoutHeader>
        }
        end={
          isWide ? (
            <LayoutPanel width={312} hasDivider padding={0} label="Edits">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0}>
            <Transcript
              cuts={cuts}
              pick={pick}
              nowId={nowId}
              isShowingCuts={isShowingCuts}
              isPickCut={isPickCut}
              pickSeconds={sum(picked)}
              onPick={setPick}
              onGrow={grow}
              onSeek={id => setPlace(starts[id])}
              onCut={() => (isPickCut ? restore(picked.map(({id}) => id)) : cut(picked.map(({id}) => id)))}
              onShowCuts={setIsShowingCuts}
            />
            {!isWide && side}
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <div {...stylex.props(s.dock)}>
              <Sound cuts={cuts} starts={starts} pick={pick} place={place} runtime={runtime} onSeek={at => setPlace(Math.min(runtime, Math.max(0, at)))} onPick={setPick} onRestore={restore} />
              <div {...stylex.props(s.transport)}>
                <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={play} {...stylex.props(s.play)}>
                  <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" />
                </button>
                <span {...stylex.props(s.clock)}>{clock(place)}</span>
                <Whole cuts={cuts} starts={starts} place={place} runtime={runtime} onSeek={setPlace} />
                <span {...stylex.props(s.clock)}>{clock(runtime)}</span>
                <IconButton
                  label={isMuted ? 'Turn sound on' : 'Turn sound off'}
                  variant="ghost"
                  icon={<Icon icon={isMuted ? VolumeXIcon : Volume2Icon} size="sm" />}
                  onClick={() => setIsMuted(!isMuted)}
                />
              </div>
            </div>
          </LayoutFooter>
        }
      />
    </div>
  );
}

// ============= TRANSCRIPT =============

interface TranscriptProps {
  cuts: Set<number>;
  pick: Pick | null;
  nowId: number;
  isShowingCuts: boolean;
  isPickCut: boolean;
  pickSeconds: number;
  onPick: (pick: Pick | null) => void;
  onGrow: (by: number) => void;
  onSeek: (id: number) => void;
  onCut: () => void;
  onShowCuts: (value: boolean) => void;
}

function Transcript({cuts, pick, nowId, isShowingCuts, isPickCut, pickSeconds, onPick, onGrow, onSeek, onCut, onShowCuts}: TranscriptProps) {
  const root = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [bar, setBar] = useState<{x: number; y: number} | null>(null);

  // The toolbar sits just over the first selected word.
  useLayoutEffect(() => {
    const measure = () => {
      const word = pick && root.current?.querySelector<HTMLElement>(\`[data-bit="\${Math.min(pick.from, pick.to)}"]\`);
      if (!word || !root.current) {
        setBar(null);
        return;
      }
      const room = root.current.clientWidth - 262;
      setBar({x: Math.max(0, Math.min(word.offsetLeft - 6, room)), y: word.offsetTop - 47});
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [pick, cuts, isShowingCuts]);

  const bitAt = (event: PointerEvent): number | null => {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-bit]');
    return hit?.dataset.bit === undefined ? null : Number(hit.dataset.bit);
  };

  return (
    <div {...stylex.props(s.sheet)}>
      <div {...stylex.props(s.sheetHead)}>
        <p {...stylex.props(s.help)}>{isPhone ? 'Tap a word to select it.' : 'Drag across words to select them.'}</p>
        <Switch label="Show cut words" value={isShowingCuts} onChange={onShowCuts} size="sm" />
      </div>
      <div
        ref={root}
        tabIndex={0}
        role="group"
        aria-label="Transcript. Arrow keys move, Shift and arrows select, Delete cuts."
        {...stylex.props(s.turns)}
        onPointerDown={event => {
          const id = bitAt(event);
          if (id === null || event.button !== 0) return;
          if (event.shiftKey && pick) onPick({...pick, to: id});
          else {
            anchor.current = id;
            onPick({from: id, to: id});
          }
        }}
        onPointerMove={event => {
          if (anchor.current === null || event.pointerType === 'touch') return;
          const id = bitAt(event);
          if (id !== null) onPick({from: anchor.current, to: id});
        }}
        onPointerUp={() => {
          anchor.current = null;
        }}
        onPointerCancel={() => {
          anchor.current = null;
        }}
        onDoubleClick={() => pick && onSeek(pick.from)}>
        {SCRIPT.map(([speaker], turn) => {
          const bits = BITS.filter(bit => bit.turn === turn);
          return (
            <div key={turn} {...stylex.props(s.turn)}>
              <div {...stylex.props(s.who)}>
                <span {...stylex.props(s.whoName, speaker === 'nia' ? s.niaText : s.waltText)}>{PEOPLE[speaker].name}</span>
              </div>
              <p {...stylex.props(s.words)}>
                {bits.map(({id, text, kind}) => {
                  const isCut = cuts.has(id);
                  if (isCut && !isShowingCuts) return null;
                  const isPicked = inPick(pick, id);
                  return (
                    <span key={id}>
                      <span
                        data-bit={id}
                        {...stylex.props(
                          s.word,
                          kind === 'pause' && s.pause,
                          (kind === 'filler' || kind === 'repeat') && s.filler,
                          id === nowId && (speaker === 'nia' ? s.niaNow : s.waltNow),
                          isCut && s.wordCut,
                          isPicked && s.wordPicked,
                        )}>
                        {text}
                      </span>{' '}
                    </span>
                  );
                })}
              </p>
            </div>
          );
        })}
        {bar && (
          <div {...stylex.props(s.bar, s.at(bar.x, bar.y))} onPointerDown={event => event.stopPropagation()}>
            <button type="button" onClick={onCut} {...stylex.props(s.barCut, isPickCut && s.barRestore)}>
              <Icon icon={isPickCut ? RotateCcwIcon : ScissorsIcon} size="sm" />
              {isPickCut ? 'Put back' : 'Cut'} {pickSeconds.toFixed(1)} s
            </button>
            <button type="button" aria-label="Select one word less" onClick={() => onGrow(-1)} {...stylex.props(s.barIcon)}>
              <Icon icon={MoveLeftIcon} size="sm" />
            </button>
            <button type="button" aria-label="Select one word more" onClick={() => onGrow(1)} {...stylex.props(s.barIcon)}>
              <Icon icon={MoveRightIcon} size="sm" />
            </button>
            <button type="button" aria-label="Play from here" onClick={() => pick && onSeek(Math.min(pick.from, pick.to))} {...stylex.props(s.barIcon)}>
              <Icon icon={PlayIcon} size="sm" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============= SOUND =============

/** Pixels for one second of sound. */
const SCALE = 118;
const BAR = 5;

interface SoundProps {
  cuts: Set<number>;
  starts: number[];
  pick: Pick | null;
  place: number;
  runtime: number;
  onSeek: (at: number) => void;
  onPick: (pick: Pick) => void;
  onRestore: (ids: number[]) => void;
}

function Sound({cuts, starts, pick, place, runtime, onSeek, onPick, onRestore}: SoundProps) {
  const from = useRef<{x: number; place: number; moved: boolean} | null>(null);
  const near = BITS.filter(({id, length}) => Math.abs(starts[id] + length / 2 - place) < 13);
  return (
    <div
      {...stylex.props(s.sound)}
      role="slider"
      tabIndex={0}
      aria-label="Playhead"
      aria-valuemin={0}
      aria-valuemax={Math.round(runtime)}
      aria-valuenow={Math.round(place)}
      aria-valuetext={clock(place)}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        event.stopPropagation();
        onSeek(place + (event.key === 'ArrowLeft' ? -1 : 1));
      }}
      onPointerDown={event => {
        if ((event.target as HTMLElement).closest('button')) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = {x: event.clientX, place, moved: false};
      }}
      onPointerMove={event => {
        const start = from.current;
        if (!start) return;
        if (Math.abs(event.clientX - start.x) > 4) start.moved = true;
        if (start.moved) onSeek(start.place - (event.clientX - start.x) / SCALE);
      }}
      onPointerUp={event => {
        const start = from.current;
        from.current = null;
        if (!start || start.moved) return;
        const box = event.currentTarget.getBoundingClientRect();
        const at = place + (event.clientX - box.left - box.width * 0.4) / SCALE;
        const hit = BITS.find(({id, length}) => !cuts.has(id) && at >= starts[id] && at < starts[id] + length);
        if (hit) onPick({from: hit.id, to: hit.id});
      }}>
      <div {...stylex.props(s.reel)} style={{transform: \`translateX(\${(-place * SCALE).toFixed(1)}px)\`}}>
        {near.map(({id, length, text, kind, speaker}) => {
          const isCut = cuts.has(id);
          const width = isCut ? 0 : length * SCALE;
          const bars = Math.max(1, Math.floor((length * SCALE - 3) / BAR));
          return (
            <div key={id} {...stylex.props(s.clip, speaker === 'nia' ? s.niaText : s.waltText, inPick(pick, id) && s.clipPicked, isCut && s.clipCut)} style={{insetInlineStart: starts[id] * SCALE, width}}>
              <svg width={bars * BAR} height={78} {...stylex.props(s.bars)} aria-hidden>
                {Array.from({length: bars}, (_, bar) => {
                  const height = kind === 'pause' ? 3 : loudness(id, bar, bars) * 74;
                  return <rect key={bar} x={bar * BAR + 1} y={39 - height / 2} width={3} height={height} rx={1.5} />;
                })}
              </svg>
              <span {...stylex.props(s.clipWord, (kind === 'filler' || kind === 'repeat') && s.clipFiller)}>{kind === 'pause' ? '' : text}</span>
            </div>
          );
        })}
        {runsOf(cuts)
          .filter(run => Math.abs(starts[run[0].id] - place) < 13)
          .map(run => (
            <button
              key={run[0].id}
              type="button"
              aria-label={\`Put back \${run.map(({text}) => text).join(' ')}\`}
              onClick={() => onRestore(run.map(({id}) => id))}
              {...stylex.props(s.splice)}
              style={{insetInlineStart: starts[run[0].id] * SCALE}}>
              <Icon icon={ScissorsIcon} size="xsm" />
            </button>
          ))}
      </div>
      <span {...stylex.props(s.needle)} />
    </div>
  );
}

interface WholeProps {
  cuts: Set<number>;
  starts: number[];
  place: number;
  runtime: number;
  onSeek: (at: number) => void;
}

/** The whole episode. It is as wide as the recording, so cuts leave a gap. */
function Whole({cuts, starts, place, runtime, onSeek}: WholeProps) {
  const isDown = useRef(false);
  const seek = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onSeek(Math.min(runtime, Math.max(0, ((event.clientX - box.left) / box.width) * FULL)));
  };
  return (
    <div
      {...stylex.props(s.whole)}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        isDown.current = true;
        seek(event);
      }}
      onPointerMove={event => isDown.current && seek(event)}
      onPointerUp={() => {
        isDown.current = false;
      }}
      aria-hidden>
      <span {...stylex.props(s.wholeTrack)} />
      {SCRIPT.map(([speaker], turn) => {
        const bits = BITS.filter(bit => bit.turn === turn);
        const width = sum(bits.filter(({id}) => !cuts.has(id)));
        return (
          <span
            key={turn}
            {...stylex.props(s.wholeTurn, speaker === 'nia' ? s.niaFill : s.waltFill)}
            style={{insetInlineStart: \`\${(starts[bits[0].id] / FULL) * 100}%\`, width: \`calc(\${(width / FULL) * 100}% - 1px)\`}}
          />
        );
      })}
      <span {...stylex.props(s.wholeNeedle)} style={{insetInlineStart: \`\${(place / FULL) * 100}%\`}} />
    </div>
  );
}

// ============= SIDE =============

interface SideProps {
  cuts: Set<number>;
  starts: number[];
  place: number;
  onCut: (ids: number[]) => void;
  onRestore: (ids: number[]) => void;
  onSeek: (at: number) => void;
}

function Side({cuts, starts, place, onCut, onRestore, onSeek}: SideProps) {
  const runs = runsOf(cuts);
  const chapterStarts = CHAPTERS.map(({turn}) => starts[BITS.findIndex(bit => bit.turn === turn)]);
  return (
    <div {...stylex.props(s.side)}>
      <section {...stylex.props(s.block)}>
        <h2 {...stylex.props(s.h2)}>Tidy up</h2>
        {TIDY.map(({kind, name, hint}) => {
          const all = BITS.filter(bit => bit.kind === kind);
          const left = all.filter(({id}) => !cuts.has(id));
          return (
            <div key={kind} {...stylex.props(s.tidy)}>
              <div {...stylex.props(s.grow)}>
                <p {...stylex.props(s.rowName)}>{name}</p>
                <p {...stylex.props(s.sub)}>{left.length ? \`\${left.length} \${left.length === 1 ? hint.slice(0, -1) : hint}, \${sum(left).toFixed(1)} s\` : 'All gone'}</p>
              </div>
              <Button
                size="sm"
                variant={left.length ? 'secondary' : 'ghost'}
                label={left.length ? \`Cut all\` : 'Put back'}
                onClick={() => (left.length ? onCut(left.map(({id}) => id)) : onRestore(all.map(({id}) => id)))}
              />
            </div>
          );
        })}
      </section>
      <section {...stylex.props(s.block)}>
        <h2 {...stylex.props(s.h2)}>Chapters</h2>
        <div {...stylex.props(s.rows)}>
          {CHAPTERS.map(({name}, index) => {
            const isHere = place >= chapterStarts[index] && (index === CHAPTERS.length - 1 || place < chapterStarts[index + 1]);
            return (
              <button key={name} type="button" onClick={() => onSeek(chapterStarts[index])} {...stylex.props(s.row, isHere && s.rowOn)}>
                <span {...stylex.props(s.rowTime)}>{clock(chapterStarts[index])}</span>
                <span {...stylex.props(s.grow)}>{name}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section {...stylex.props(s.block)}>
        <h2 {...stylex.props(s.h2)}>
          Cut <span {...stylex.props(s.count)}>{runs.length || ''}</span>
        </h2>
        {runs.length === 0 && <p {...stylex.props(s.sub)}>Words you cut wait here in case you want them back.</p>}
        <div {...stylex.props(s.rows)}>
          {runs.map(run => (
            <div key={run[0].id} {...stylex.props(s.cutRow)}>
              <span {...stylex.props(s.grow, s.cutText)}>{run.map(({text, kind}) => (kind === 'pause' ? \`\${text} pause\` : text)).join(' ').replace(/,$/, '')}</span>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`Put back \${run.map(({text}) => text).join(' ')}\`}
                icon={<Icon icon={RotateCcwIcon} size="sm" />}
                onClick={() => onRestore(run.map(({id}) => id))}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--nia': 'light-dark(#5A3FE0, #A99CFF)',
  '--nia-soft': 'light-dark(#E2DCFF, #3A3270)',
  '--walt': 'light-dark(#0A7D5C, #58CDA6)',
  '--walt-soft': 'light-dark(#CDEFE2, #1D4D3E)',
  '--cut': 'light-dark(#D3263F, #FF7486)',
  '--on-cut': 'light-dark(#FFFFFF, #2A070D)',
  '--pick': 'light-dark(#FFE27A, #6B5510)',
  '--um': 'light-dark(#C77A00, #E9B04A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1B1F)',
  '--color-border': 'light-dark(#E3E3E8, #34343B)',
  '--dock': 'light-dark(#F6F5FA, #141417)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  h2: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  count: {color: 'var(--color-text-secondary)', fontWeight: 500},
  sub: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  niaText: {color: 'var(--nia)'},
  waltText: {color: 'var(--walt)'},
  niaFill: {backgroundColor: 'var(--nia)'},
  waltFill: {backgroundColor: 'var(--walt)'},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 64, paddingInline: {default: 16, [PHONE]: 12}},
  mark: {width: 34, height: 34, flexShrink: 0},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  runtime: {display: 'flex', alignItems: 'baseline', gap: 10, flexDirection: {default: 'row', [PHONE]: 'column'}, rowGap: 0, columnGap: 10, marginInlineEnd: 6},
  runtimeNow: {fontSize: {default: 28, [PHONE]: 20}, lineHeight: {default: '34px', [PHONE]: '22px'}, fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  runtimeWas: {whiteSpace: 'nowrap'},

  // ---- transcript ----
  sheet: {maxWidth: 780, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockEnd: 48},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBlock: 16},
  help: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  turns: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 10,
    borderRadius: 4,
  },
  turn: {display: 'grid', gridTemplateColumns: {default: '72px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  who: {paddingBlockStart: {default: 6, [PHONE]: 0}},
  whoName: {fontSize: 15, lineHeight: '24px', fontWeight: 650},
  words: {
    margin: 0,
    fontSize: {default: 21, [PHONE]: 19},
    lineHeight: {default: '37px', [PHONE]: '34px'},
    letterSpacing: '-0.005em',
    userSelect: 'none',
    cursor: 'text',
  },
  word: {
    borderRadius: 5,
    paddingInline: 2,
    marginInline: -2,
    paddingBlock: 3,
    transitionProperty: 'background-color, color',
    transitionDuration: '100ms',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
  },
  filler: {textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: 'var(--um)', textDecorationThickness: 2, textUnderlineOffset: 5},
  pause: {
    marginInline: 2,
    paddingInline: 9,
    paddingBlock: 2,
    borderRadius: 999,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border)',
    color: 'var(--color-text-secondary)',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    verticalAlign: '2px',
  },
  niaNow: {backgroundColor: 'var(--nia-soft)'},
  waltNow: {backgroundColor: 'var(--walt-soft)'},
  wordCut: {
    color: 'var(--color-text-disabled)',
    textDecorationLine: 'line-through',
    textDecorationStyle: 'solid',
    textDecorationColor: 'var(--cut)',
    textDecorationThickness: 2,
  },
  wordPicked: {
    backgroundColor: 'var(--pick)',
    borderRadius: 0,
    boxShadow: '4px 0 0 var(--pick), -2px 0 0 var(--pick)',
    color: 'var(--color-text-primary)',
  },
  at: (x: number, y: number) => ({insetInlineStart: x, insetBlockStart: y}),
  bar: {
    position: 'absolute',
    zIndex: 4,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    height: 44,
    paddingInline: 4,
    borderRadius: 22,
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
  },
  barCut: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: 'var(--cut)',
    color: 'var(--on-cut)',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -4,
  },
  barRestore: {backgroundColor: 'transparent', color: 'inherit'},
  barIcon: {
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'rgba(128, 128, 128, 0.35)'}},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -4,
  },

  // ---- sound ----
  dock: {backgroundColor: 'var(--dock)'},
  sound: {
    position: 'relative',
    height: 118,
    overflow: 'hidden',
    cursor: {default: 'grab', ':active': 'grabbing'},
    touchAction: 'pan-y',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
    userSelect: 'none',
  },
  reel: {position: 'absolute', insetBlock: 0, insetInlineStart: '40%', width: 0},
  clip: {
    position: 'absolute',
    insetBlockStart: 0,
    height: 118,
    paddingBlockStart: 10,
    boxSizing: 'border-box',
    overflow: 'hidden',
    transitionProperty: 'inset-inline-start, width, opacity',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.1, 1)',
  },
  clipPicked: {backgroundColor: 'var(--pick)'},
  clipCut: {opacity: 0},
  bars: {display: 'block', fill: 'currentColor', marginInlineStart: 1},
  clipWord: {display: 'block', paddingInlineStart: 2, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-primary)', whiteSpace: 'nowrap'},
  clipFiller: {textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: 'var(--um)', textDecorationThickness: 2, textUnderlineOffset: 3},
  splice: {
    position: 'absolute',
    insetBlockStart: 8,
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    marginInlineStart: -12,
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'var(--cut)',
    color: 'var(--on-cut)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlockStart: 24,
      insetInlineStart: 11,
      width: 2,
      height: 66,
      backgroundColor: 'var(--cut)',
    },
  },
  needle: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: '40%',
    width: 2,
    backgroundColor: 'var(--color-text-primary)',
    pointerEvents: 'none',
    '::before': {
      content: '""',
      position: 'absolute',
      insetBlockStart: 0,
      insetInlineStart: -5,
      width: 12,
      height: 8,
      borderEndStartRadius: 6,
      borderEndEndRadius: 6,
      backgroundColor: 'var(--color-text-primary)',
    },
  },
  transport: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    paddingInline: {default: 16, [PHONE]: 12},
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  play: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    flexShrink: 0,
  },
  clock: {fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', width: 34, textAlign: 'center', flexShrink: 0},
  whole: {position: 'relative', flexGrow: 1, height: 36, cursor: 'pointer', touchAction: 'none'},
  wholeTrack: {position: 'absolute', insetInline: 0, insetBlockStart: 12, height: 12, borderRadius: 6, boxShadow: 'inset 0 0 0 1.5px var(--color-border)'},
  wholeTurn: {
    position: 'absolute',
    insetBlockStart: 12,
    height: 12,
    borderRadius: 3,
    transitionProperty: 'inset-inline-start, width',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
  },
  wholeNeedle: {
    position: 'absolute',
    insetBlockStart: 4,
    width: 4,
    height: 28,
    marginInlineStart: -2,
    borderRadius: 2,
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--dock)',
  },

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: 26, padding: 20, maxWidth: 780, marginInline: 'auto'},
  block: {display: 'flex', flexDirection: 'column', gap: 10},
  tidy: {display: 'flex', alignItems: 'center', gap: 10},
  rowName: {margin: 0, fontSize: 15, lineHeight: '20px'},
  rows: {display: 'flex', flexDirection: 'column', marginInline: -8},
  row: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    minHeight: 36,
    paddingInline: 8,
    paddingBlock: 8,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 650},
  rowTime: {width: 34, flexShrink: 0, color: 'var(--color-text-secondary)', fontWeight: 400, fontVariantNumeric: 'tabular-nums'},
  cutRow: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 34, paddingInline: 8},
  cutText: {
    fontSize: 15,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
});
`;export{e as default};