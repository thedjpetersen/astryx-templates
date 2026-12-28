var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Spool, Long-read Queue: everything you saved to read, wound on one spool.
 *
 * Frame: header | how much is left, said as time | the spool, one band of thread
 * per article | the article you are holding, with its place on the thread | the
 * rest of the queue | dock to fill the time you have tonight.
 *
 * One number drives it all: paragraphs read. A paragraph is half a minute. The
 * width of a band, the headline, the groups, and tonight's plan are all worked
 * out from it, so moving the needle unwinds the spool.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus nine thread colors. Thread color is identity only;
 * every article is also named.
 *
 * Fixture policy: nine fixed articles. No clock is read.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ArchiveIcon, ArrowUpToLineIcon, EllipsisIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

interface Article {
  id: string;
  title: string;
  source: string;
  thread: string;
  /** Paragraphs in the piece, and how many are behind you. */
  length: number;
  read: number;
  /** The first lines of a few paragraphs, spread evenly over the piece. */
  lines: string[];
}

const ARTICLES: Article[] = [
  {
    id: 'repair',
    title: 'The Quiet Economics of Repair',
    source: 'The Meridian',
    thread: 'var(--t1)',
    length: 44,
    read: 16,
    lines: [
      'The toaster came in on a Tuesday, wrapped in a bath towel like something rescued.',
      'Nobody could tell me what it would have cost to make the part, only that no one had.',
      'The shop on Delancey kept a drawer of orphaned screws, sorted by the machine they had outlived.',
      'A warranty, she said, is a bet the company makes against your patience.',
      'By spring the waiting list was longer than the block, and nobody on it seemed to mind.',
      'What he handed back was not the same lamp. It was the lamp, plus an afternoon.',
    ],
  },
  {
    id: 'ferries',
    title: 'What Ferries Know About Waiting',
    source: 'Harbor',
    thread: 'var(--t2)',
    length: 24,
    read: 12,
    lines: [
      'The 6:40 leaves when it leaves, and everyone in the line already knows this.',
      'There is a way of standing on a dock that you only learn by missing a boat.',
      'In winter the deckhand lets you sit in the car with the engine off and the radio on.',
      'The crossing takes eleven minutes. People have proposed in less.',
    ],
  },
  {
    id: 'unfinished',
    title: 'A Field Guide to Unfinished Books',
    source: 'Longhand',
    thread: 'var(--t3)',
    length: 18,
    read: 0,
    lines: [
      'The first kind is abandoned on page forty, and it is always the book’s fault.',
      'The second kind has a boarding pass in it, from a flight you barely remember.',
      'You can love a book and still leave it. This is the third kind.',
      'The last kind is only waiting. You will know it by the dust, which is thin.',
    ],
  },
  {
    id: 'smalltalk',
    title: 'The Cartographers of Small Talk',
    source: 'Sift Weekly',
    thread: 'var(--t4)',
    length: 60,
    read: 24,
    lines: [
      'Weather is not a topic. It is a door, and most people leave it open.',
      'She had mapped nine hundred conversations, and only four had started with a question.',
      'In Osaka the opening move is lunch. In Oslo it is silence, held for a beat too long.',
      'The elevator, it turns out, is the hardest room in the world.',
      'What we were charting was never the talk. It was the distance.',
    ],
  },
  {
    id: 'trains',
    title: 'Night Trains and the Case for Slowness',
    source: 'Slow Build',
    thread: 'var(--t5)',
    length: 44,
    read: 0,
    lines: [
      'The steward knocks once, sets down the tea, and does not ask how you slept.',
      'A plane gives you a city. A night train gives you everything on the way to it.',
      'Somewhere past Villach the dining car empties, and the real passengers come out.',
      'It costs more and takes longer. The waiting list is four months.',
    ],
  },
  {
    id: 'concrete',
    title: 'How Concrete Learned to Heal Itself',
    source: 'The Gradient Review',
    thread: 'var(--t6)',
    length: 80,
    read: 24,
    lines: [
      'The Romans did not know why it worked, which has comforted engineers ever since.',
      'Inside each pellet a bacterium sleeps, sometimes for fifty years, waiting for rain.',
      'A crack is an invitation. The question is only who gets there first.',
      'The bridge at Rotterdam has mended itself eleven times, and no one saw it happen.',
      'She still taps every wall she passes. Habit, she says. Or manners.',
    ],
  },
  {
    id: 'morgue',
    title: 'The Last Great Newspaper Morgue',
    source: 'Paper Trail',
    thread: 'var(--t7)',
    length: 62,
    read: 0,
    lines: [
      'Six million clippings, folded in thirds, and one man who knows where they are.',
      'Under F he keeps Floods, Fires, and a senator nobody has asked about since 1961.',
      'The scanner came in March. It has read about a drawer and a half.',
      'You do not find things here, he says. You are shown them.',
    ],
  },
  {
    id: 'ocean',
    title: 'Weather Reports From the Deep Ocean',
    source: 'Field Notes Quarterly',
    thread: 'var(--t8)',
    length: 52,
    read: 0,
    lines: [
      'It snows down there, all the time, and none of it is water.',
      'The storm lasted nine days and was four thousand meters down.',
      'We lowered a thermometer into the dark and it came back with a story.',
      'On the surface, that same afternoon, people were swimming.',
    ],
  },
  {
    id: 'dialtone',
    title: 'An Oral History of the Dial Tone',
    source: 'Antenna',
    thread: 'var(--t9)',
    length: 76,
    read: 0,
    lines: [
      'It was an A, near enough. Pianists used to tune to it when the fork went missing.',
      'My mother would hold the receiver out so the baby could hear it.',
      'The tone meant one thing: someone, somewhere, is awake and listening.',
      'When they switched it off in our exchange, eleven people called to complain. On cell phones.',
    ],
  },
];

const minutesOf = (each: Article) => (each.length - each.read) / 2;
const totalOf = (all: Article[]) => all.reduce((sum, each) => sum + minutesOf(each), 0);
const WOUND = totalOf(ARTICLES);

function spoken(minutes: number): string {
  const whole = Math.round(minutes);
  const hours = Math.floor(whole / 60);
  if (hours === 0) return \`\${whole} min\`;
  return whole % 60 === 0 ? \`\${hours} h\` : \`\${hours} h \${whole % 60} min\`;
}

const GROUPS: {name: string; has: (minutes: number) => boolean}[] = [
  {name: 'Almost done', has: minutes => minutes <= 10},
  {name: 'One sitting', has: minutes => minutes > 10 && minutes <= 25},
  {name: 'Take your time', has: minutes => minutes > 25},
];

interface Slice {
  article: Article;
  minutes: number;
}

/** Shortest first, then a start on the next one if there is time left. */
function planFor(all: Article[], budget: number): Slice[] {
  const plan: Slice[] = [];
  let left = budget;
  for (const article of [...all].sort((a, b) => minutesOf(a) - minutesOf(b))) {
    const minutes = Math.min(left, minutesOf(article));
    if (minutes > 0) plan.push({article, minutes});
    left -= minutes;
  }
  return plan;
}

// ============= UNDO =============

interface Note {
  text: string;
  undo?: () => void;
}

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const u = stylex.create({
  region: {
    position: 'absolute',
    insetInline: '12px',
    bottom: 'calc(100% + 10px)',
    pointerEvents: 'none',
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'auto',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  action: {
    minWidth: '44px',
    height: '44px',
    paddingInline: '12px',
    borderWidth: 0,
    borderRadius: '14px',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
    outlineOffset: '-4px',
  },
});

/** The one place a change is announced, and the way back from it. */
function UndoNote({note, onClose}: {note: Note | null; onClose: () => void}) {
  return (
    <div role="status" {...stylex.props(u.region)}>
      {note && (
        <div key={note.text} {...stylex.props(u.note)}>
          <span {...stylex.props(u.text)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(u.action)}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onClose} {...stylex.props(u.action)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============= SPOOL =============

const LEFT = 42;
const REEL = 266;

function Spool({
  all,
  heldId,
  onHold,
}: {
  all: Article[];
  heldId: string;
  onHold: (id: string) => void;
}) {
  const bands = all.map((article, i) => {
    const before = totalOf(all.slice(0, i));
    return {
      article,
      x: LEFT + (before / WOUND) * REEL,
      width: Math.max(4, (minutesOf(article) / WOUND) * REEL),
    };
  });
  const held = bands.find(each => each.article.id === heldId);
  const from = held ? held.x + held.width / 2 : LEFT;
  return (
    <svg
      viewBox="0 0 350 214"
      role="img"
      aria-label={\`A spool with \${all.length} threads, \${spoken(totalOf(all))} in all\`}
      {...stylex.props(s.spool)}>
      <defs>
        <linearGradient id="spool-round" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.2" />
          <stop offset="0.16" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.36" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
        <pattern id="spool-wind" width="4" height="8" patternUnits="userSpaceOnUse" patternTransform="skewX(-4)">
          <rect width="1.1" height="8" fill="#000" opacity="0.17" />
          <rect x="2" width="0.9" height="8" fill="#fff" opacity="0.16" />
        </pattern>
      </defs>
      <ellipse cx="175" cy="183" rx="158" ry="7" fill="var(--shade)" />
      <rect x="36" y="58" width="278" height="66" fill="var(--wood)" />
      <rect x="36" y="58" width="278" height="66" fill="url(#spool-round)" />
      {bands.map(({article, x, width}) => {
        const isHeld = article.id === heldId;
        const y = isHeld ? 13 : 24;
        const height = isHeld ? 156 : 134;
        return (
          <g key={article.id} onClick={() => onHold(article.id)} style={{cursor: 'pointer'}}>
            <g {...stylex.props(s.band)} style={{transform: \`translateX(\${x}px)\`}}>
              <rect y={y} width={width} height={height} rx="4" fill={article.thread} {...stylex.props(s.band)} />
              <rect y={y} width={width} height={height} rx="4" fill="url(#spool-wind)" />
              <rect y={y} width={width} height={height} rx="4" fill="url(#spool-round)" />
            </g>
          </g>
        );
      })}
      {[14, 308].map(x => (
        <g key={x}>
          <rect x={x} y="0" width="28" height="182" rx="9" fill="var(--wood)" />
          <path
            d={\`M\${x + 7} 14V168M\${x + 14} 8V174M\${x + 21} 20V160\`}
            stroke="var(--grain)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <rect x={x} y="0" width="28" height="182" rx="9" fill="url(#spool-round)" />
        </g>
      ))}
      {held && (
        <path
          d={\`M\${from} 167C\${from} 190 \${from * 0.8} 192 \${from * 0.55} 191C\${from * 0.2} 190 2 194 2 213\`}
          fill="none"
          stroke={held.article.thread}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/** The whole piece as a length of thread. The needle is where you stopped. */
function Needle({article, onMove}: {article: Article; onMove: (read: number) => void}) {
  const share = article.read / article.length;
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    onMove(Math.round(at * article.length));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10}[
      event.key
    ];
    if (by === undefined) return;
    event.preventDefault();
    onMove(Math.min(article.length, Math.max(0, article.read + by)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={\`Your place in \${article.title}\`}
      aria-valuemin={0}
      aria-valuemax={article.length}
      aria-valuenow={article.read}
      aria-valuetext={\`Paragraph \${article.read} of \${article.length}\`}
      onKeyDown={key}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      {...stylex.props(s.needle)}>
      <span {...stylex.props(s.rest)} />
      <span
        {...stylex.props(s.run)}
        style={{width: \`\${share * 100}%\`, backgroundColor: article.thread}}
      />
      <svg
        viewBox="0 0 64 24"
        width="64"
        height="24"
        aria-hidden="true"
        {...stylex.props(s.point)}
        style={{left: \`calc(\${share} * (100% - 52px) - 6px)\`}}>
        <path
          d="M3 12C3 8.5 7 7.5 12 7.5C28 7.5 46 10.5 62 12C46 13.5 28 16.5 12 16.5C7 16.5 3 15.5 3 12Z"
          fill="var(--steel)"
          stroke="var(--canvas)"
          strokeWidth="2.5"
          paintOrder="stroke"
        />
        <ellipse cx="13" cy="12" rx="6" ry="1.8" fill="var(--canvas)" />
        <path d="M0 12H13" stroke={article.thread} strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FBF8F2, #171411)',
  '--color-background-body': 'light-dark(#EFEAE0, #0D0B09)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211D19)',
  '--color-background-popover': 'light-dark(#FFFFFF, #2A2520)',
  '--color-text-primary': 'light-dark(#241C15, #F2EBE1)',
  '--color-text-secondary': 'light-dark(#6B5D50, #B3A698)',
  '--color-accent': 'light-dark(#A33A22, #F2937A)',
  '--color-text-accent': 'light-dark(#A33A22, #F2937A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0F08)',
  '--color-border': 'light-dark(#E4DCCE, #322C26)',
  '--color-neutral': 'light-dark(#EDE6D9, #2F2A24)',
  '--track': 'light-dark(#EDE6D9, #0E0C0A)',
  '--lift': 'light-dark(#FFFFFF, #3A332C)',
  '--wood': 'light-dark(#D9AE74, #A97C48)',
  '--grain': 'light-dark(#B98A50, #7F5A30)',
  '--steel': 'light-dark(#6F7A84, #C3CCD4)',
  '--shade': 'light-dark(#E6DDCD, #0C0A08)',
  '--rest': 'light-dark(#D9CFBF, #423A32)',
  '--t1': 'light-dark(#D2492A, #E8674A)',
  '--t2': 'light-dark(#2D7F8C, #4AA5B3)',
  '--t3': 'light-dark(#E0A021, #EBB445)',
  '--t4': 'light-dark(#3C4C93, #7484D0)',
  '--t5': 'light-dark(#8D3A66, #C0648F)',
  '--t6': 'light-dark(#71873A, #96AF55)',
  '--t7': 'light-dark(#C9705E, #DE8D7B)',
  '--t8': 'light-dark(#1F5C6B, #3E8799)',
  '--t9': 'light-dark(#6C5A94, #9C89C8)',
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
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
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
  section: {marginBlockStart: '28px'},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  touch: {width: '44px', height: '44px', borderRadius: '22px'},
  segs: {
    height: '50px',
    padding: '4px',
    borderRadius: '16px',
    backgroundColor: 'var(--track)',
    '--color-background-surface': 'var(--lift)',
  },
  seg: {height: '42px', minWidth: '44px', paddingInline: '4px', borderRadius: '12px', fontSize: '15px'},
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

const s = stylex.create({
  minutes: {flexShrink: 0, width: '152px'},
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  spool: {display: 'block', width: '100%', marginBlockStart: '14px', touchAction: 'pan-y'},
  band: {
    transitionProperty: 'width, transform',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'ease-out',
  },
  needle: {
    position: 'relative',
    height: '44px',
    marginBlockStart: '-22px',
    cursor: 'ew-resize',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    touchAction: 'pan-y',
    borderRadius: '12px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  rest: {
    position: 'absolute',
    insetInline: 0,
    top: '21px',
    height: '3px',
    borderRadius: '2px',
    backgroundColor: 'var(--rest)',
  },
  run: {position: 'absolute', left: 0, top: '20.5px', height: '3px', borderRadius: '2px'},
  point: {position: 'absolute', top: '10px'},
  place: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: '-2px',
  },
  held: {marginBlockStart: '16px'},
  quote: {
    minHeight: '78px',
    marginBlock: '6px 0',
    marginInline: 0,
    fontFamily: 'Charter, "Iowan Old Style", Georgia, var(--font-family-body)',
    fontSize: '18px',
    lineHeight: '26px',
    textWrap: 'pretty',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '68px',
    paddingBlock: '8px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  open: {display: 'flex', flexGrow: 1, alignItems: 'center', gap: '14px', minWidth: 0, minHeight: '52px'},
  bobbin: {flexShrink: 0},
  more: {marginInlineEnd: '-12px'},
  name: {display: 'block', textWrap: 'balance'},
  group: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingBlockEnd: '4px',
  },
  cut: {display: 'flex', gap: '3px', height: '56px'},
  piece: {
    display: 'grid',
    placeItems: 'center',
    flexBasis: 0,
    borderRadius: '8px',
    color: '#FFFFFF',
    fontSize: '16px',
    fontWeight: 700,
    textShadow: '0 1px 2px rgba(0,0,0,0.45)',
    backgroundImage:
      'repeating-linear-gradient(94deg, rgba(0,0,0,0.16) 0 1px, transparent 1px 2px, rgba(255,255,255,0.12) 2px 3px, transparent 3px 4px), linear-gradient(rgba(0,0,0,0.12), rgba(255,255,255,0.12) 30%, rgba(0,0,0,0.28))',
  },
  slice: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    columnGap: '16px',
    paddingBlock: '12px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
});

/** A small bobbin: the thread left on it is the reading left. */
function Bobbin({article}: {article: Article}) {
  const left = 1 - article.read / article.length;
  const wound = 6 + left * 20;
  return (
    <svg viewBox="0 0 32 36" width="32" height="36" aria-hidden="true" {...stylex.props(s.bobbin)}>
      <rect x="12" y="5" width="8" height="26" fill="var(--wood)" />
      <rect x={16 - wound / 2} y="7" width={wound} height="22" rx="3" fill={article.thread} />
      <path
        d={\`M\${16 - wound / 2} 12.5h\${wound}M\${16 - wound / 2} 18h\${wound}M\${16 - wound / 2} 23.5h\${wound}\`}
        stroke="#fff"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <rect x="1" y="1" width="30" height="6" rx="3" fill="var(--wood)" />
      <rect x="1" y="29" width="30" height="6" rx="3" fill="var(--wood)" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileLongreadQueue() {
  const [all, setAll] = useState(ARTICLES);
  const [heldId, setHeldId] = useState('repair');
  const [budget, setBudget] = useState(25);
  const [isPlanning, setIsPlanning] = useState(false);
  const [session, setSession] = useState<Slice[] | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const top = useRef<HTMLElement>(null);

  const held = all.find(each => each.id === heldId);
  const total = totalOf(all);
  const plan = planFor(all, budget);
  const finished = all.filter(each => minutesOf(each) === 0);

  const hold = (id: string) => {
    setHeldId(id);
    top.current?.scrollTo({top: 0, behavior: 'smooth'});
  };
  const archive = (article: Article) => {
    const before = all;
    const after = all.filter(each => each.id !== article.id);
    setAll(after);
    if (article.id === heldId) setHeldId(after[0]?.id ?? '');
    setNote({
      text: \`Archived. \${spoken(minutesOf(article))} off the spool.\`,
      undo: () => {
        setAll(before);
        setHeldId(heldId);
      },
    });
  };
  const readFirst = (article: Article) => {
    setAll([article, ...all.filter(each => each.id !== article.id)]);
    hold(article.id);
  };
  const finish = () => {
    if (!session) return;
    const before = all;
    const kept = session;
    setAll(
      all.map(each => {
        const slice = session.find(part => part.article.id === each.id);
        return slice ? {...each, read: Math.min(each.length, each.read + slice.minutes * 2)} : each;
      }),
    );
    setSession(null);
    setNote({
      text: \`\${budget} minutes read. Nice evening.\`,
      undo: () => {
        setAll(before);
        setSession(kept);
      },
    });
  };

  const at = held ? Math.min(held.lines.length - 1, Math.floor((held.read / held.length) * held.lines.length)) : 0;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main ref={top} {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
              <rect x="7" y="7" width="14" height="14" fill="var(--t1)" />
              <path d="M7 11.7h14M7 16.3h14" stroke="var(--canvas)" strokeWidth="1.6" />
              <rect x="3" y="2" width="22" height="5.5" rx="2.75" fill="var(--color-text-primary)" />
              <rect x="3" y="20.5" width="22" height="5.5" rx="2.75" fill="var(--color-text-primary)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Spool</span>
            <span {...stylex.props(shell.note, shell.num)}>
              {all.length} {all.length === 1 ? 'piece' : 'pieces'}
            </span>
          </div>
          <Heading level={1} xstyle={shell.title}>
            {total === 0 ? 'All read. The spool is bare.' : \`\${spoken(total)} left to read\`}
          </Heading>

          <Spool all={all} heldId={heldId} onHold={setHeldId} />

          {held ? (
            <section aria-label="In your hands">
              <Needle
                article={held}
                onMove={read =>
                  setAll(list => list.map(each => (each.id === held.id ? {...each, read} : each)))
                }
              />
              <div {...stylex.props(s.place, shell.note, shell.num)}>
                <span>
                  Paragraph {held.read} of {held.length}
                </span>
                <span>{minutesOf(held) === 0 ? 'Finished' : \`\${spoken(minutesOf(held))} left\`}</span>
              </div>
              <div {...stylex.props(s.held)}>
                <Heading level={2} xstyle={shell.h2}>
                  {held.title}
                </Heading>
                <p {...stylex.props(s.quote)}>{held.lines[at]}</p>
                {minutesOf(held) === 0 && (
                  <Button
                    label="Archive it"
                    variant="secondary"
                    width="100%"
                    xstyle={shell.cta}
                    onClick={() => archive(held)}
                  />
                )}
              </div>
            </section>
          ) : (
            <p {...stylex.props(shell.note)}>Save something long and it will be wound on here.</p>
          )}

          {GROUPS.map(group => {
            const members = all
              .filter(each => minutesOf(each) > 0 && group.has(minutesOf(each)))
              .sort((a, b) => minutesOf(a) - minutesOf(b));
            if (members.length === 0) return null;
            return (
              <section key={group.name} {...stylex.props(shell.section)}>
                <div {...stylex.props(s.group)}>
                  <Heading level={2} xstyle={shell.h2}>
                    {group.name}
                  </Heading>
                  <span {...stylex.props(shell.note, shell.num)}>{spoken(totalOf(members))}</span>
                </div>
                <ul {...stylex.props(shell.list)}>
                  {members.map(article => (
                    <li key={article.id} {...stylex.props(s.item)}>
                      <button
                        type="button"
                        aria-pressed={article.id === heldId}
                        onClick={() => hold(article.id)}
                        {...stylex.props(shell.tap, s.open)}>
                        <Bobbin article={article} />
                        <span {...stylex.props(shell.grow)}>
                          <span {...stylex.props(shell.strong, s.name)}>{article.title}</span>
                          <span {...stylex.props(shell.note, shell.num, shell.clip)}>
                            {spoken(minutesOf(article))}, {article.source}
                          </span>
                        </span>
                      </button>
                      <DropdownMenu
                        hasChevron={false}
                        presentation="adaptive"
                        alignment="end"
                        button={{
                          label: \`More for \${article.title}\`,
                          icon: <Icon icon={EllipsisIcon} size="sm" />,
                          isIconOnly: true,
                          variant: 'ghost',
                          xstyle: [shell.touch, s.more],
                        }}
                        items={[
                          {
                            label: 'Read this first',
                            icon: ArrowUpToLineIcon,
                            onClick: () => readFirst(article),
                          },
                          {label: 'Archive', icon: ArchiveIcon, onClick: () => archive(article)},
                        ]}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {finished.length > 0 && (
            <p {...stylex.props(shell.note, shell.section)}>
              Finished: {finished.map(each => each.title).join(', ')}.
            </p>
          )}
        </main>

        <footer {...stylex.props(shell.dock, shell.row)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {session ? (
            <>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong, shell.clip)}>
                  {session.length} {session.length === 1 ? 'piece' : 'pieces'}, {budget} min
                </span>
                <span {...stylex.props(shell.note, shell.clip)}>Phone is quiet until you finish</span>
              </span>
              <Button label="Finish" variant="primary" xstyle={shell.cta} onClick={finish} />
            </>
          ) : (
            <>
              <SegmentedControl
                label="Minutes you have"
                size="lg"
                value={String(budget)}
                onChange={value => setBudget(Number(value))}
                layout="fill"
                xstyle={[shell.segs, s.minutes]}>
                {[15, 25, 40].map(value => (
                  <SegmentedControlItem key={value} value={String(value)} label={String(value)} xstyle={shell.seg} />
                ))}
              </SegmentedControl>
              <Button
                label={\`Fill \${budget} minutes\`}
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                isDisabled={total === 0}
                onClick={() => setIsPlanning(true)}
              />
            </>
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isPlanning}
        onOpenChange={setIsPlanning}
        label={\`Fill \${budget} minutes\`}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {budget} minutes, cut to length
            </Heading>
            <p {...stylex.props(shell.note)}>
              {plan.filter(each => each.minutes === minutesOf(each.article)).length} you can finish
              {plan.some(each => each.minutes < minutesOf(each.article)) ? ', and a start on one more.' : '.'}
            </p>
          </div>
          <div aria-hidden="true" {...stylex.props(s.cut)}>
            {plan.map(({article, minutes}) => (
              <span
                key={article.id}
                {...stylex.props(s.piece, shell.num)}
                style={{flexGrow: minutes, backgroundColor: article.thread}}>
                {minutes}
              </span>
            ))}
          </div>
          <ul {...stylex.props(shell.list)}>
            {plan.map(({article, minutes}) => (
              <li key={article.id} {...stylex.props(s.slice)}>
                <span {...stylex.props(shell.strong)}>{article.title}</span>
                <span {...stylex.props(shell.strong, shell.num)}>{minutes} min</span>
                <span {...stylex.props(shell.note)}>
                  {minutes === minutesOf(article)
                    ? 'To the end'
                    : \`To paragraph \${article.read + minutes * 2} of \${article.length}\`}
                </span>
              </li>
            ))}
          </ul>
          <Button
            label="Start reading"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setSession(plan);
              setHeldId(plan[0].article.id);
              setIsPlanning(false);
              setNote(null);
              top.current?.scrollTo({top: 0});
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};