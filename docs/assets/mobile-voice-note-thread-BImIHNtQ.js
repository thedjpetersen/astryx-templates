var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Murmur, a conversation made of voices.
 *
 * Frame: who you're talking to and how fast | the notes, each one the shape of what
 * was said and as long as it took | one big button to talk back.
 *
 * A note fills in with colour as you hear it. Under the one that's playing are its
 * words, lighting up in time; tap a word to go there. Stop anywhere and your answer
 * is pinned to that moment, so nobody has to ask what “yes” was about.
 *
 * Responsive contract: one 430px column at every width, full height. Notes scroll
 * above the button.
 *
 * Color policy: apricot is Priya, violet is you, in both modes. The rest is tokens.
 *
 * Fixture policy: one fixed morning. Playback and recording count their own time from
 * zero; recorded shapes come from that count, not a microphone.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowUpIcon, ChevronLeftIcon, MicIcon, PauseIcon, PlayIcon, Trash2Icon, XIcon} from 'lucide-react';

import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FAF8FF, #14121D)',
  '--color-accent': 'light-dark(#5B45D1, #B4A6FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1C1250)',
  '--color-accent-muted': 'light-dark(#E8E3FB, #302A52)',
  '--them': 'light-dark(#E8743B, #FF9B66)',
  '--them-soft': 'light-dark(#F9D6C3, #55382B)',
  '--them-ink': 'light-dark(#AD450C, #FF9B66)',
  '--on-them': 'light-dark(#FFFFFF, #3A1705)',
  '--me': 'light-dark(#5B45D1, #A493FF)',
  '--me-soft': 'light-dark(#D3CBF6, #393160)',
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

// ============= NOTES =============

type Who = 'priya' | 'me';

interface Anchor {
  noteId: number;
  at: number;
  quote: string;
}

interface Note {
  id: number;
  who: Who;
  seconds: number;
  words: string;
  time: string;
  reply?: Anchor;
  /** Has Priya heard yours. */
  isPlayed?: boolean;
}

const NOTES: Note[] = [
  {
    id: 1,
    who: 'priya',
    seconds: 31,
    words: 'Okay so I went to see the hall. It holds forty people, tops, but it has that long window, and they’ll let us bring our own food.',
    time: '8:12 AM',
  },
  {id: 2, who: 'me', seconds: 12, words: 'Forty’s fine. Half my cousins cancel anyway.', time: '8:20 AM', reply: {noteId: 1, at: 11, quote: 'forty people, tops'}, isPlayed: true},
  {
    id: 3,
    who: 'priya',
    seconds: 44,
    words: 'Right, so, two things. The band can only do the nineteenth. And my mother has opinions about the cake, which is lemon now. Please call me before you call her.',
    time: '9:03 AM',
  },
  {id: 4, who: 'priya', seconds: 16, words: 'Also your aunt rang. I said yes to whatever she asked. I’m sorry in advance.', time: '9:05 AM'},
];

const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(Math.floor(seconds % 60)).padStart(2, '0')}\`;
const widthOf = (seconds: number) => Math.round(Math.min(286, 92 + seconds * 4.4));

/** How loud, 0 to 1, at one point of a note. Fixed for each note. */
function level(id: number, at: number): number {
  const a = Math.sin(at * 0.83 + id * 1.9);
  const b = Math.sin(at * 2.17 + id * 0.7);
  const c = Math.sin(at * 0.31 + id * 3.1);
  return Math.max(0.12, Math.min(1, 0.5 + 0.28 * a + 0.24 * b * (0.6 + 0.4 * c)));
}

/** One smooth closed shape, the same above and below. */
function voiceShape(id: number, width: number, height: number, isLive = false): string {
  const steps = Math.max(4, Math.round(width / 9));
  const mid = height / 2;
  const top: [number, number][] = Array.from({length: steps + 1}, (_, i) => {
    const edge = Math.min(1, (i + 0.35) / 1.6, isLive ? 1 : (steps - i + 0.35) / 1.6);
    return [(i / steps) * width, Math.max(2.5, level(id, i) * edge * (mid - 1))];
  });
  const curve = (points: [number, number][]) =>
    points
      .slice(1)
      .map(([x, y], i) => {
        const [px, py] = points[i];
        const cx = (px + x) / 2;
        return \`C\${cx.toFixed(1)} \${py.toFixed(1)} \${cx.toFixed(1)} \${y.toFixed(1)} \${x.toFixed(1)} \${y.toFixed(1)}\`;
      })
      .join('');
  const above = top.map(([x, y]): [number, number] => [x, mid - y]);
  const below = [...top].reverse().map(([x, y]): [number, number] => [x, mid + y]);
  return \`M\${above[0][0]} \${above[0][1].toFixed(1)}\${curve(above)}L\${below[0][0]} \${below[0][1].toFixed(1)}\${curve(below)}Z\`;
}

/** The few words around a moment. */
function quoteAt(note: Note, at: number): string {
  const words = note.words.split(' ');
  const center = Math.min(words.length - 1, Math.floor((at / note.seconds) * words.length));
  let start = center;
  while (start > 0 && center - start < 2 && !/[.,]$/.test(words[start - 1])) start -= 1;
  let end = center;
  while (end < words.length - 1 && end - start < 6 && !/[.,]$/.test(words[end])) end += 1;
  return words.slice(start, end + 1).join(' ').replace(/[.,]$/, '');
}

// ============= ONE NOTE =============

const n = stylex.create({
  item: {display: 'flex', flexDirection: 'column', gap: '2px', paddingInline: '16px'},
  mine: {alignItems: 'flex-end'},
  row: {display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '100%'},
  play: {
    display: 'grid',
    placeItems: 'center',
    width: '48px',
    height: '48px',
    flexShrink: 0,
    borderRadius: '24px',
    transform: {default: 'none', ':active': 'scale(0.93)'},
  },
  them: {backgroundColor: 'var(--them)', color: 'var(--on-them)'},
  me: {backgroundColor: 'var(--me)', color: 'var(--color-on-accent)'},
  shape: {
    position: 'relative',
    flexShrink: 1,
    minWidth: 0,
    height: '72px',
    touchAction: 'none',
    cursor: 'ew-resize',
    borderRadius: '16px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  svg: {display: 'block', overflow: 'visible'},
  words: {margin: 0, paddingInlineStart: '58px', fontSize: '17px', lineHeight: '26px', color: 'var(--color-text-primary)', textWrap: 'pretty'},
  wordsMine: {paddingInlineStart: 0, maxWidth: '286px', textAlign: 'end'},
  word: {
    cursor: 'pointer',
    borderRadius: '5px',
    transitionProperty: 'opacity, color',
    transitionDuration: '160ms',
    opacity: 0.64,
  },
  said: {opacity: 1},
  now: {opacity: 1, fontWeight: 700},
  peek: {margin: 0, paddingInlineStart: '58px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  peekMine: {paddingInlineStart: 0, maxWidth: '290px'},
  isNew: {color: 'var(--color-text-primary)', fontWeight: 600},
  anchor: {display: 'inline-flex', alignItems: 'center', gap: '7px', minHeight: '44px', marginBlockEnd: '-8px', fontSize: '15px', lineHeight: '20px', color: 'var(--them-ink)', fontWeight: 600},
  anchorDot: {width: '10px', height: '10px', borderRadius: '5px', backgroundColor: 'var(--them)', flexShrink: 0},
});

function VoiceNote({
  note,
  heard,
  at,
  isActive,
  isPlaying,
  pins,
  onPlay,
  onSeek,
  onAnchor,
}: {
  note: Note;
  heard: number;
  at: number;
  isActive: boolean;
  isPlaying: boolean;
  pins: number[];
  onPlay: () => void;
  onSeek: (at: number) => void;
  onAnchor: (anchor: Anchor) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const isMine = note.who === 'me';
  const width = widthOf(note.seconds);
  const filled = isMine ? note.seconds : heard;
  const words = note.words ? note.words.split(' ') : [];
  const spoken = (at / note.seconds) * words.length;
  const isNew = !isMine && heard === 0;
  const fromPointer = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect) onSeek(Math.max(0, Math.min(note.seconds, ((event.clientX - rect.left) / rect.width) * note.seconds)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to: Record<string, number> = {ArrowRight: at + 3, ArrowLeft: at - 3, Home: 0, End: note.seconds};
    if (to[event.key] == null) return;
    event.preventDefault();
    onSeek(Math.max(0, Math.min(note.seconds, to[event.key])));
  };
  return (
    <li aria-label={isMine ? 'You' : 'Priya'} {...stylex.props(n.item, isMine && n.mine)}>
      {note.reply && (
        <button type="button" aria-label={\`Hear “\${note.reply.quote}” again\`} {...stylex.props(shell.tap, n.anchor)} onClick={() => note.reply && onAnchor(note.reply)}>
          <span {...stylex.props(n.anchorDot)} />“{note.reply.quote}”
        </button>
      )}
      <div {...stylex.props(n.row)}>
        <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} {...stylex.props(shell.tap, n.play, isMine ? n.me : n.them)} onClick={onPlay}>
          <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" fill="currentColor" />
        </button>
        <div
          ref={box}
          role="slider"
          tabIndex={0}
          aria-label={\`\${isMine ? 'Your' : 'Priya’s'} note, \${note.time}\`}
          aria-valuemin={0}
          aria-valuemax={note.seconds}
          aria-valuenow={Math.floor(at)}
          aria-valuetext={\`\${clock(at)} of \${clock(note.seconds)}\`}
          {...stylex.props(n.shape)}
          style={{width}}
          onKeyDown={onKeyDown}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            fromPointer(event);
          }}
          onPointerMove={event => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
          }}>
          <svg width="100%" height="72" viewBox={\`0 0 \${width} 72\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(n.svg)}>
            <defs>
              <clipPath id={\`vn-\${note.id}\`}>
                <rect x="-4" y="0" width={4 + (filled / note.seconds) * (width + 4)} height="72" />
              </clipPath>
            </defs>
            <path d={voiceShape(note.id, width, 68)} transform="translate(0 2)" fill={isMine ? 'var(--me-soft)' : 'var(--them-soft)'} />
            <path d={voiceShape(note.id, width, 68)} transform="translate(0 2)" fill={isMine ? 'var(--me)' : 'var(--them)'} clipPath={\`url(#vn-\${note.id})\`} />
            {isActive && (
              <g transform={\`translate(\${(at / note.seconds) * width} 0)\`}>
                <path d="M0 2V70" stroke="var(--stage)" strokeWidth="7" strokeLinecap="round" />
                <path d="M0 2V70" stroke="var(--color-text-primary)" strokeWidth="3" strokeLinecap="round" />
              </g>
            )}
            {pins.map(pin => (
              <g key={pin} transform={\`translate(\${(pin / note.seconds) * width} 0)\`}>
                <path d="M0 6V36" stroke="var(--me)" strokeWidth="2.500" />
                <circle cy="5" r="7" fill="var(--me)" stroke="var(--stage)" strokeWidth="2.500" />
              </g>
            ))}
          </svg>
        </div>
      </div>
      {isActive && words.length > 0 ? (
        <p {...stylex.props(n.words, isMine && n.wordsMine)}>
          {words.map((word, i) => (
            <span key={\`\${word}-\${i}\`}>
              <span
                {...stylex.props(n.word, i < spoken && n.said, i === Math.floor(spoken) && isPlaying && n.now)}
                onClick={() => onSeek((i / words.length) * note.seconds + 0.01)}>
                {word}
              </span>{' '}
            </span>
          ))}
        </p>
      ) : (
        <p {...stylex.props(shell.note, n.peek, isMine && n.peekMine, isNew && n.isNew)}>
          {isMine ? \`\${clock(note.seconds)}, \${note.isPlayed ? 'heard' : 'sent'}\` : isNew ? \`New, \${clock(note.seconds)}\` : \`\${note.time}, \${clock(note.seconds)}\`}
        </p>
      )}
    </li>
  );
}

// ============= STYLES =============

const s = stylex.create({
  header: {paddingInlineStart: '6px', gap: '6px'},
  who: {lineHeight: '22px'},
  speed: {minWidth: '56px', height: '44px', borderRadius: '22px', textAlign: 'center', fontSize: '16px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}},
  list: {margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: '20px', paddingBlock: '10px 20px'},
  dock: {display: 'flex', flexDirection: 'column', gap: '8px', paddingBlockStart: '8px'},
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '44px',
    paddingInlineStart: '14px',
    borderRadius: '16px',
    backgroundColor: 'var(--color-overlay-hover)',
    fontSize: '15px',
    lineHeight: '20px',
  },
  chipText: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  bar: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '72px'},
  hint: {flexGrow: 1, margin: 0, fontSize: '16px', lineHeight: '22px', color: 'var(--color-text-secondary)', paddingInlineStart: '4px'},
  playNew: {flexGrow: 1, height: '56px', borderRadius: '20px', fontSize: '16px', fontWeight: 600},
  mic: {
    display: 'grid',
    placeItems: 'center',
    width: '72px',
    height: '72px',
    flexShrink: 0,
    borderRadius: '36px',
    backgroundColor: 'var(--me)',
    color: 'var(--color-on-accent)',
    touchAction: 'none',
    transform: {default: 'none', ':active': 'scale(0.95)'},
  },
  live: {position: 'relative', flexGrow: 1, minWidth: 0, height: '64px', display: 'flex', justifyContent: 'flex-end', overflow: 'hidden', borderRadius: '16px'},
  timer: {fontSize: '16px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', minWidth: '38px'},
});

function Face() {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" style={{display: 'block', borderRadius: 20, flexShrink: 0}}>
      <rect width="40" height="40" fill="#FFC7A3" />
      <path d="M8 40C4 20 10 6 20 6s17 13 12 34Z" fill="#2B1A20" />
      <path d="M7 42c0-8 6-10 13-10s13 2 13 10Z" fill="#E8743B" />
      <path d="M16.500 25h7v7c-2 2-5 2-7 0Z" fill="#A9694A" />
      <ellipse cx="20" cy="20.500" rx="7.500" ry="9" fill="#BC7853" />
      <path d="M12 21c-1-10 6-12 8-12s10 2 8 12c-1-5-4-7-8-9-3 2-7 4-8 9Z" fill="#2B1A20" />
      <circle cx="17" cy="21" r="1.100" fill="#20121A" />
      <circle cx="23" cy="21" r="1.100" fill="#20121A" />
      <circle cx="20" cy="15.500" r="0.900" fill="#C22A4A" />
      <path d="M17 25c1.700 1.700 4.300 1.700 6 0" fill="none" stroke="#20121A" strokeWidth="1.300" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

const SPEEDS = [1, 1.5, 2];

export default function MobileVoiceNoteThread() {
  const [notes, setNotes] = useState(NOTES);
  const [heard, setHeard] = useState<Record<number, number>>({1: 31, 3: 0, 4: 0});
  const [activeId, setActiveId] = useState<number | null>(1);
  const [at, setAt] = useState(18);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isAnchored, setIsAnchored] = useState(true);
  const [recorded, setRecorded] = useState<number | null>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const pressedAt = useRef(0);

  const active = notes.find(note => note.id === activeId);
  const fresh = notes.filter(note => note.who === 'priya' && (heard[note.id] ?? 0) === 0);
  const anchor: Anchor | null = active && active.who === 'priya' && isAnchored && at > 0 && at < active.seconds ? {noteId: active.id, at, quote: quoteAt(active, at)} : null;
  const isRecording = recorded != null;

  const seek = (note: Note, to: number) => {
    setActiveId(note.id);
    setAt(to);
    setIsAnchored(true);
    setHeard(all => ({...all, [note.id]: Math.max(all[note.id] ?? 0, to)}));
  };
  const play = (note: Note) => {
    if (note.id === activeId && at < note.seconds) {
      setIsPlaying(!isPlaying);
      return;
    }
    seek(note, 0);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!isPlaying || !active) return undefined;
    let last: number | null = null;
    let frame = 0;
    const tick = (now: number) => {
      const passed = last == null ? 0 : Math.min(250, now - last);
      last = now;
      setAt(from => Math.min(active.seconds, from + (passed / 1000) * speed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, active, speed]);

  // What has been played counts as heard, and one note runs into the next new one.
  if (isPlaying && active) {
    if (at > (heard[active.id] ?? 0)) setHeard({...heard, [active.id]: at});
    if (at >= active.seconds) {
      const next = fresh.find(note => note.id > active.id);
      if (active.who === 'priya' && next) {
        setActiveId(next.id);
        setAt(0);
      } else {
        setIsPlaying(false);
      }
    }
  }

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = window.setInterval(() => setRecorded(now => (now == null ? null : now + 0.1)), 100);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const count = notes.length;
  useEffect(() => {
    if (count === NOTES.length) return undefined;
    scroller.current?.scrollTo({top: scroller.current.scrollHeight});
    const timer = window.setTimeout(() => setNotes(all => all.map((note, i) => (i === all.length - 1 && note.who === 'me' ? {...note, isPlayed: true} : note))), 3200);
    return () => window.clearTimeout(timer);
  }, [count]);

  const start = () => {
    setIsPlaying(false);
    setRecorded(0);
  };
  const send = () => {
    if (recorded == null) return;
    const seconds = Math.max(1, Math.round(recorded));
    setNotes(all => [...all, {id: all.length + 1, who: 'me', seconds, words: '', time: 'Now', reply: anchor ?? undefined}]);
    setRecorded(null);
    setActiveId(null);
    setAt(0);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.header)}>
          <IconButton label="All conversations" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="md" />} xstyle={shell.round} />
          <Face />
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={[shell.brand, s.who]}>
              Priya
            </Heading>
            <p {...stylex.props(shell.note)}>{fresh.length === 0 ? 'You’re all caught up' : fresh.length === 1 ? '1 new note' : \`\${fresh.length} new notes\`}</p>
          </div>
          <button type="button" aria-label={\`Speed, \${speed} times\`} {...stylex.props(shell.tap, s.speed)} onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}>
            {speed}×
          </button>
        </header>

        <main ref={scroller} {...stylex.props(shell.scroll)}>
          <ol {...stylex.props(s.list)}>
            {notes.map(note => {
              const isActive = note.id === activeId;
              return (
                <VoiceNote
                  key={note.id}
                  note={note}
                  heard={heard[note.id] ?? 0}
                  at={isActive ? at : 0}
                  isActive={isActive}
                  isPlaying={isActive && isPlaying}
                  pins={notes.filter(each => each.reply?.noteId === note.id).map(each => each.reply?.at ?? 0)}
                  onPlay={() => play(note)}
                  onSeek={to => seek(note, to)}
                  onAnchor={reply => {
                    const target = notes.find(each => each.id === reply.noteId);
                    if (!target) return;
                    seek(target, reply.at);
                    setIsPlaying(true);
                  }}
                />
              );
            })}
          </ol>
        </main>

        <footer {...stylex.props(shell.dock, s.dock)}>
          {anchor && (
            <div {...stylex.props(s.chip)}>
              <span {...stylex.props(n.anchorDot)} />
              <span {...stylex.props(s.chipText)}>On “{anchor.quote}”</span>
              {!isRecording && <IconButton label="Answer the whole note" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} xstyle={shell.round} onClick={() => setIsAnchored(false)} />}
            </div>
          )}
          <div {...stylex.props(s.bar)}>
            {isRecording ? (
              <>
                <IconButton label="Throw it away" variant="ghost" icon={<Icon icon={Trash2Icon} size="md" />} xstyle={shell.round} onClick={() => setRecorded(null)} />
                <span role="timer" {...stylex.props(s.timer)}>
                  {clock(recorded)}
                </span>
                <span {...stylex.props(s.live)}>
                  <svg width={24 + recorded * 26} height="64" viewBox={\`0 0 \${24 + recorded * 26} 64\`} aria-hidden="true" style={{flexShrink: 0}}>
                    <path d={voiceShape(count + 1, 24 + recorded * 26, 64, true)} fill="var(--me)" />
                  </svg>
                </span>
              </>
            ) : fresh.length > 0 && !isPlaying ? (
              <Button
                label={\`Play \${fresh.length} new, \${clock(fresh.reduce((sum, note) => sum + note.seconds, 0) / speed)}\`}
                variant="secondary"
                icon={<Icon icon={PlayIcon} size="sm" fill="currentColor" />}
                xstyle={s.playNew}
                onClick={() => play(fresh[0])}
              />
            ) : (
              <p {...stylex.props(s.hint)}>Hold to talk, or tap once and talk.</p>
            )}
            <button
              type="button"
              aria-label={isRecording ? 'Send' : 'Talk'}
              {...stylex.props(shell.tap, s.mic)}
              onPointerDown={event => {
                pressedAt.current = event.timeStamp;
                if (!isRecording) {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  start();
                } else {
                  pressedAt.current = -1;
                }
              }}
              onPointerUp={event => {
                if (pressedAt.current < 0 || event.timeStamp - pressedAt.current > 450) send();
              }}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                if (isRecording) send();
                else start();
              }}>
              <Icon icon={isRecording ? ArrowUpIcon : MicIcon} size="lg" />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};