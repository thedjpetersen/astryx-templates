var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Murmur, going through the things you muttered into your phone.
 *
 * Frame: one memo at a time, its sound on top and its words underneath, set large |
 * a tray of highlighters under your thumb.
 *
 * Pick a pen and tap a sentence. Yellow is something to do, pink is something to
 * buy, blue is an idea, and the rest is just you talking. The colour shows up in the
 * waveform too, so you can hear the part you kept. When the memos run out, what's
 * left is three short lists.
 *
 * Responsive contract: one 430px column at every width, full height. The words
 * scroll between the waveform and the pens.
 *
 * Color policy: ink on paper from tokens. The pens are the same four colours in both
 * modes, always with dark ink on them.
 *
 * Fixture policy: four fixed memos. Playback advances a clock of its own from zero.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, ChevronLeftIcon, ListChecksIcon, PauseIcon, PlayIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FFFDF7, #171512)',
  '--tray': 'light-dark(#F1EADB, #221E18)',
  '--bar': 'light-dark(#CFC6B4, #4E473B)',
  '--color-accent': 'light-dark(#26221B, #F6EFE0)',
  '--color-on-accent': 'light-dark(#FFFDF7, #1D1914)',
} as CSSProperties;

// ============= PHONE =============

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
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= PENS =============

type Pen = 'todo' | 'buy' | 'idea';
type Tool = Pen | 'none';

const INK = '#1F1B14';
const PENS: Record<Pen, {name: string; list: string; color: string; cap: string; empty: string}> = {
  todo: {name: 'To do', list: 'To do', color: '#FFDF4A', cap: '#E3B400', empty: 'Nothing to do'},
  buy: {name: 'Buy', list: 'To buy', color: '#FFA9C0', cap: '#EE6E92', empty: 'Nothing to buy'},
  idea: {name: 'Idea', list: 'Ideas', color: '#8FD6FF', cap: '#3FA5DE', empty: 'No ideas this time'},
};
const PEN_ORDER: Pen[] = ['todo', 'buy', 'idea'];

// ============= MEMOS =============

interface Line {
  text: string;
  seconds: number;
  /** What it says once you cut the talking. */
  short?: string;
}

interface Memo {
  id: string;
  title: string;
  when: string;
  lines: Line[];
}

const MEMOS: Memo[] = [
  {
    id: 'market',
    title: 'Walking back from the market',
    when: 'Saturday, 10:40 AM',
    lines: [
      {text: 'Okay, so, hands are full, talking instead.', seconds: 4},
      {text: 'I need to call the dentist before Thursday, they close early.', seconds: 6, short: 'Call the dentist before Thursday'},
      {text: 'We’re out of olive oil. And the good coffee.', seconds: 5, short: 'Olive oil and the good coffee'},
      {text: 'What if the launch post was just one photo and one sentence?', seconds: 6, short: 'Launch post: one photo, one sentence'},
      {text: 'There is a very good dog here.', seconds: 3},
      {text: 'Right, and pay Sarah back for the tickets, forty two dollars.', seconds: 6, short: 'Pay Sarah $42 for the tickets'},
    ],
  },
  {
    id: 'car',
    title: 'Parked outside the school',
    when: 'Friday, 3:05 PM',
    lines: [
      {text: 'I’ve got about a minute before the bell goes.', seconds: 4},
      {text: 'The permission slip has to be signed by Monday.', seconds: 4, short: 'Sign the permission slip by Monday'},
      {text: 'And she needs new swimming goggles, the blue ones snapped.', seconds: 6, short: 'Swimming goggles'},
      {text: 'Oh, there they are.', seconds: 2},
    ],
  },
  {
    id: 'night',
    title: 'Two in the morning',
    when: 'Friday, 2:11 AM',
    lines: [
      {text: 'I can’t sleep so I’m saying this out loud.', seconds: 4},
      {text: 'The second chapter should come first. Start with the flood.', seconds: 6, short: 'Open with the flood, move chapter two up'},
      {text: 'Then you already care about the house before you see it.', seconds: 5},
      {text: 'Also a lamp. I need a lamp I can reach from bed.', seconds: 5, short: 'A lamp you can reach from bed'},
    ],
  },
  {
    id: 'standup',
    title: 'On the stairs after standup',
    when: 'Thursday, 9:52 AM',
    lines: [
      {text: 'Priya said the numbers are due Wednesday, not Friday.', seconds: 5, short: 'Get Priya the numbers by Wednesday'},
      {text: 'We could show the whole thing as a train timetable.', seconds: 5, short: 'Show the plan as a train timetable'},
      {text: 'And somebody has to book the room. That’s me. I’m somebody.', seconds: 6, short: 'Book the room'},
    ],
  },
];

const key = (memo: Memo, line: number) => \`\${memo.id}-\${line}\`;
const lengthOf = (memo: Memo) => memo.lines.reduce((sum, line) => sum + line.seconds, 0);
const startOf = (memo: Memo, line: number) => memo.lines.slice(0, line).reduce((sum, each) => sum + each.seconds, 0);
const clock = (seconds: number) => \`0:\${String(Math.floor(seconds)).padStart(2, '0')}\`;

const BARS = 62;

/** Louder in the middle of a sentence, quiet between them. */
function loudness(memo: Memo, bar: number): number {
  const time = ((bar + 0.5) / BARS) * lengthOf(memo);
  let line = 0;
  while (line < memo.lines.length - 1 && time >= startOf(memo, line + 1)) line += 1;
  const into = (time - startOf(memo, line)) / memo.lines[line].seconds;
  const shape = Math.sin(Math.PI * Math.max(0.04, Math.min(0.96, into))) ** 0.6;
  const wobble = 0.55 + 0.45 * Math.abs(Math.sin(bar * 2.3 + memo.id.length) * Math.cos(bar * 0.9));
  return Math.max(0.09, shape * wobble);
}

function lineAt(memo: Memo, time: number): number {
  let line = 0;
  while (line < memo.lines.length - 1 && time >= startOf(memo, line + 1)) line += 1;
  return line;
}

// ============= SOUND =============

const w = stylex.create({
  player: {display: 'flex', alignItems: 'center', gap: '14px', paddingInline: '20px', paddingBlock: '14px 10px', flexShrink: 0},
  play: {
    display: 'grid',
    placeItems: 'center',
    width: '52px',
    height: '52px',
    flexShrink: 0,
    borderRadius: '26px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    transform: {default: 'none', ':active': 'scale(0.94)'},
  },
  wave: {
    flexGrow: 1,
    height: '60px',
    touchAction: 'none',
    cursor: 'ew-resize',
    borderRadius: '10px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '4px',
  },
  svg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  bar: {transitionProperty: 'fill', transitionDuration: '240ms'},
  time: {width: '36px', textAlign: 'end', fontSize: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
});

function Wave({memo, time, marks, onSeek}: {memo: Memo; time: number; marks: Record<string, Pen>; onSeek: (time: number) => void}) {
  const box = useRef<HTMLDivElement | null>(null);
  const total = lengthOf(memo);
  const fromPointer = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect) onSeek(Math.max(0, Math.min(total, ((event.clientX - rect.left) / rect.width) * total)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const line = lineAt(memo, time);
    const to: Record<string, number> = {ArrowRight: startOf(memo, Math.min(memo.lines.length - 1, line + 1)), ArrowLeft: startOf(memo, Math.max(0, line - 1)), Home: 0, End: total};
    if (to[event.key] == null) return;
    event.preventDefault();
    onSeek(to[event.key]);
  };
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Position"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.floor(time)}
      aria-valuetext={\`\${clock(time)}, \${memo.lines[lineAt(memo, time)].text}\`}
      {...stylex.props(w.wave)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        fromPointer(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
      }}>
      <svg viewBox="0 0 248 60" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(w.svg)}>
        {Array.from({length: BARS}, (_, i) => {
          const at = ((i + 0.5) / BARS) * total;
          const pen = marks[key(memo, lineAt(memo, at))];
          const tall = loudness(memo, i) * 54;
          const isHeard = at <= time;
          return (
            <g key={i}>
              {pen && <rect x={i * 4 - 0.2} y="0" width="4.400" height="60" fill={PENS[pen].color} opacity="0.95" />}
              <rect
                x={i * 4 + 0.6}
                y={30 - tall / 2}
                width="2.600"
                height={tall}
                rx="1.300"
                fill={isHeard ? (pen ? INK : 'var(--color-text-primary)') : pen ? PENS[pen].cap : 'var(--bar)'}
                {...stylex.props(w.bar)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============= WORDS =============

const t = stylex.create({
  words: {margin: 0, paddingInline: '20px', paddingBlock: '8px 28px', fontSize: '24px', lineHeight: '40px', fontWeight: 500, letterSpacing: '-0.012em', color: 'var(--color-text-primary)'},
  line: {
    cursor: 'pointer',
    paddingBlock: '4px',
    paddingInline: '5px',
    marginInline: '-5px',
    borderRadius: '7px 5px 8px 4px',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    WebkitTapHighlightColor: 'transparent',
    transitionProperty: 'background-color, color',
    transitionDuration: '180ms',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  marked: {color: INK},
  ahead: {opacity: 0.45},
  word: {transitionProperty: 'opacity', transitionDuration: '160ms'},
});

function Words({memo, time, isPlaying, marks, tool, onMark}: {memo: Memo; time: number; isPlaying: boolean; marks: Record<string, Pen>; tool: Tool; onMark: (line: number) => void}) {
  return (
    <p {...stylex.props(t.words)}>
      {memo.lines.map((line, i) => {
        const pen = marks[key(memo, i)];
        const words = line.text.split(' ');
        const into = ((time - startOf(memo, i)) / line.seconds) * words.length;
        return (
          <span key={line.text}>
            <span
              role="button"
              tabIndex={0}
              aria-pressed={pen != null}
              aria-label={\`\${line.text} \${pen ? \`Kept as \${PENS[pen].name}\` : tool === 'none' ? '' : \`Mark as \${PENS[tool].name}\`}\`}
              {...stylex.props(t.line, pen && t.marked)}
              style={{backgroundColor: pen ? PENS[pen].color : 'transparent'}}
              onClick={() => onMark(i)}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                onMark(i);
              }}>
              {words.map((word, n) => (
                <span key={\`\${word}-\${n}\`} {...stylex.props(t.word, isPlaying && n > into && t.ahead)}>
                  {word}
                  {n < words.length - 1 ? ' ' : ''}
                </span>
              ))}
            </span>{' '}
          </span>
        );
      })}
    </p>
  );
}

// ============= TRAY =============

const d = stylex.create({
  tray: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: '8px',
    flexShrink: 0,
    height: '118px',
    paddingInline: '16px',
    overflow: 'clip',
    backgroundColor: 'var(--tray)',
    boxShadow: 'inset 0 1px 0 var(--color-border)',
  },
  pens: {display: 'flex', alignItems: 'flex-end', gap: {default: '6px', '@media (max-width: 380px)': '1px'}},
  pen: {
    position: 'relative',
    width: '50px',
    height: '112px',
    transform: 'translateY(28px)',
    transitionProperty: 'transform',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    outlineOffset: '-2px',
    borderRadius: '12px',
  },
  penOn: {transform: 'translateY(4px)'},
  next: {alignSelf: 'center', height: '52px', borderRadius: '18px', flexShrink: 0, paddingInline: {default: '18px', '@media (max-width: 380px)': '14px'}, fontSize: '16px', fontWeight: 600},
});

/** A highlighter, or the rubber. */
function PenArt({tool}: {tool: Tool}) {
  if (tool === 'none') {
    return (
      <svg viewBox="0 0 50 112" width="50" height="112" aria-hidden="true">
        <path d="M9 34a10 10 0 0 1 10-10h12a10 10 0 0 1 10 10V54H9Z" fill="#F58E84" />
        <path d="M19 24h5v30H9V34a10 10 0 0 1 10-10Z" fill="#FFFFFF" opacity="0.22" />
        <path d="M6 50h38v62H6Z" fill="#4A6FA8" />
        <path d="M6 58h38M6 64h38" stroke="#FFFFFF" strokeWidth="2.500" opacity="0.8" />
        <text x="25" y="80" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFFFFF">
          Erase
        </text>
      </svg>
    );
  }
  const {color, cap, name} = PENS[tool];
  return (
    <svg viewBox="0 0 50 112" width="50" height="112" aria-hidden="true">
      <path d="M18 15l14-9v22H18Z" fill={color} />
      <path d="M14 26h22l3 16H11Z" fill="#2B2720" />
      <path d="M8 42h34a3 3 0 0 1 3 3v67H5V45a3 3 0 0 1 3-3Z" fill={color} />
      <path d="M5 48h40v5H5Z" fill={cap} />
      <path d="M10 80v32" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      <text x="25" y="71" textAnchor="middle" fontSize="13" fontWeight="750" fill={INK}>
        {name}
      </text>
    </svg>
  );
}

// ============= LISTS =============

const l = stylex.create({
  group: {display: 'flex', flexDirection: 'column', gap: '4px'},
  tag: {alignSelf: 'flex-start', margin: 0, paddingInline: '8px', marginInlineStart: '-3px', borderRadius: '6px 4px 7px 5px', fontSize: '19px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.01em'},
  row: {display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'center', gap: '12px', width: '100%', minHeight: '52px', fontSize: '17px', lineHeight: '23px', borderRadius: '12px'},
  box: {display: 'grid', placeItems: 'center', width: '26px', height: '26px', borderRadius: '9px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'var(--color-on-accent)'},
  boxOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  struck: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
});

function Lists({marks, ticked, onTick}: {marks: Record<string, Pen>; ticked: string[]; onTick: (id: string) => void}) {
  return (
    <>
      {PEN_ORDER.map(pen => {
        const kept = MEMOS.flatMap(memo => memo.lines.map((line, i) => ({id: key(memo, i), text: line.short ?? line.text}))).filter(each => marks[each.id] === pen);
        return (
          <section key={pen} aria-label={PENS[pen].list} {...stylex.props(l.group)}>
            <Heading level={3} xstyle={l.tag} style={{backgroundColor: PENS[pen].color, color: INK}}>
              {PENS[pen].list}
            </Heading>
            {kept.length === 0 && <p {...stylex.props(shell.note)}>{PENS[pen].empty}</p>}
            {kept.map(each => {
              const isDone = ticked.includes(each.id);
              return (
                <button key={each.id} type="button" role="checkbox" aria-checked={isDone} {...stylex.props(shell.tap, l.row)} onClick={() => onTick(each.id)}>
                  <span {...stylex.props(l.box, isDone && l.boxOn)}>{isDone && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}</span>
                  <span {...stylex.props(isDone && l.struck)}>{each.text}</span>
                </button>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

// ============= STYLES =============

const s = stylex.create({
  title: {paddingInline: '20px', paddingBlockStart: '4px'},
  count: {
    position: 'absolute',
    insetInlineEnd: '2px',
    top: '3px',
    minWidth: '18px',
    height: '18px',
    borderRadius: '9px',
    backgroundColor: '#FFDF4A',
    color: INK,
    fontSize: '12px',
    lineHeight: '18px',
    fontWeight: 750,
    textAlign: 'center',
    pointerEvents: 'none',
  },
  relative: {position: 'relative'},
  done: {display: 'flex', flexDirection: 'column', gap: '24px', paddingInline: '20px', paddingBlock: '10px 24px'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="3" width="26" height="22" rx="6" fill="#FFDF4A" />
      <path d="M6 12v4M10 8.500v11M14 11v6M18 6.500v15M22 11.500v5" stroke="var(--color-text-primary)" strokeWidth="2.600" strokeLinecap="round" style={{stroke: INK}} />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileVoiceMemoTriage() {
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>('todo');
  const [marks, setMarks] = useState<Record<string, Pen>>({'market-1': 'todo', 'market-2': 'buy'});
  const [time, setTime] = useState(9);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);

  const isOver = index >= MEMOS.length;
  const memo = MEMOS[Math.min(index, MEMOS.length - 1)];
  const total = lengthOf(memo);
  const left = MEMOS.length - index;
  const keptCount = Object.keys(marks).length;

  useEffect(() => {
    if (!isPlaying) return undefined;
    let last: number | null = null;
    let frame = 0;
    const tick = (now: number) => {
      const passed = last == null ? 0 : now - last;
      last = now;
      setTime(at => Math.min(total, at + Math.min(passed, 250) / 1000));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, total]);

  if (isPlaying && time >= total) setIsPlaying(false);

  const go = (to: number) => {
    setIndex(to);
    setTime(0);
    setIsPlaying(false);
  };
  const mark = (line: number) => {
    const id = key(memo, line);
    setMarks(all => {
      const next = {...all};
      if (tool === 'none' || next[id] === tool) delete next[id];
      else next[id] = tool;
      return next;
    });
  };
  const tick = (id: string) => setTicked(all => (all.includes(id) ? all.filter(each => each !== id) : [...all, id]));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Mark />
          <Heading level={1} xstyle={[shell.grow, shell.brand]}>
            {isOver ? 'Murmur' : left === 1 ? 'Last memo' : \`\${left} memos to go\`}
          </Heading>
          {index > 0 && <IconButton label="Previous memo" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="md" />} xstyle={shell.round} onClick={() => go(index - 1)} />}
          {!isOver && (
            <span {...stylex.props(s.relative)}>
              <IconButton label={\`What you’ve kept, \${keptCount}\`} variant="ghost" icon={<Icon icon={ListChecksIcon} size="md" />} xstyle={shell.round} onClick={() => setIsListOpen(true)} />
              {keptCount > 0 && (
                <span aria-hidden="true" {...stylex.props(s.count)}>
                  {keptCount}
                </span>
              )}
            </span>
          )}
        </header>

        {isOver ? (
          <>
            <main {...stylex.props(shell.scroll)}>
              <div {...stylex.props(s.done)}>
                <div>
                  <Heading level={2} xstyle={shell.title}>
                    That’s all of it out of your head
                  </Heading>
                  <p {...stylex.props(shell.note)}>Four memos, {keptCount} things worth keeping.</p>
                </div>
                <Lists marks={marks} ticked={ticked} onTick={tick} />
              </div>
            </main>
            <footer {...stylex.props(shell.dock)}>
              <Button label="Go through them again" variant="secondary" width="100%" xstyle={shell.cta} onClick={() => go(0)} />
            </footer>
          </>
        ) : (
          <>
            <div {...stylex.props(s.title)}>
              <Heading level={2} xstyle={shell.title}>
                {memo.title}
              </Heading>
              <p {...stylex.props(shell.note)}>{memo.when}</p>
            </div>
            <div {...stylex.props(w.player)}>
              <button
                type="button"
                aria-label={isPlaying ? 'Pause' : 'Play'}
                {...stylex.props(shell.tap, w.play)}
                onClick={() => {
                  if (!isPlaying && time >= total) setTime(0);
                  setIsPlaying(!isPlaying);
                }}>
                <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" fill="currentColor" />
              </button>
              <Wave memo={memo} time={time} marks={marks} onSeek={setTime} />
              <span {...stylex.props(w.time)}>{clock(isPlaying || time > 0 ? time : total)}</span>
            </div>
            <main {...stylex.props(shell.scroll)}>
              <Words memo={memo} time={time} isPlaying={isPlaying} marks={marks} tool={tool} onMark={mark} />
            </main>
            <footer {...stylex.props(d.tray)}>
              <div role="radiogroup" aria-label="Pens" {...stylex.props(d.pens)}>
                {([...PEN_ORDER, 'none'] as Tool[]).map(each => (
                  <button
                    key={each}
                    type="button"
                    role="radio"
                    aria-checked={tool === each}
                    aria-label={each === 'none' ? 'Rub out' : PENS[each].name}
                    {...stylex.props(shell.tap, d.pen, tool === each && d.penOn)}
                    onClick={() => setTool(each)}>
                    <PenArt tool={each} />
                  </button>
                ))}
              </div>
              <Button label={left === 1 ? 'Finish' : 'Next memo'} variant="primary" xstyle={d.next} onClick={() => go(index + 1)} />
            </footer>
          </>
        )}
      </div>

      <BottomSheet isOpen={isListOpen} onOpenChange={setIsListOpen} label="Kept so far" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            Kept so far
          </Heading>
          <Lists marks={marks} ticked={ticked} onTick={tick} />
          <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsListOpen(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};