var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Foldover, Newsletter Triage: deal with twelve newsletters in a minute, and
 * read the good ones on Sunday.
 *
 * Frame: header | how many are left | the letters as a stack of paper, one at a
 * time, each in its sender's own dress | the Sunday paper you are building, which
 * gets thicker as you add to it | dock with the three things you can do.
 *
 * Each letter has one status, and everything counts from it. Stopping a sender
 * takes the rest of their letters with it. Nothing asks "are you sure"; every
 * move can be undone.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one ink per sender and a salmon Sunday paper. The
 * sender is always named.
 *
 * Fixture policy: twelve fixed letters from five senders. No clock is read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ArchiveIcon, BellOffIcon, ChevronUpIcon, NewspaperIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type SenderId = 'ledger' | 'slip' | 'kiln' | 'tabs' | 'field';
type Status = 'new' | 'sunday' | 'skipped' | 'stopped';

/** Twelve weeks, oldest first: nothing came, it came unread, or you opened it. */
type Mark = 0 | 1 | 2;

const SENDERS: Record<SenderId, {name: string; pace: string; weeks: Mark[]}> = {
  ledger: {name: 'Morning Ledger', pace: 'Every weekday', weeks: [1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1]},
  slip: {name: 'The Slipstream', pace: 'Twice a week', weeks: [2, 2, 1, 2, 2, 1, 2, 2, 2, 1, 2, 2]},
  kiln: {name: 'Kiln & Crumb', pace: 'Every weekend', weeks: [2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2]},
  tabs: {name: 'Tabs Open', pace: 'Three times a week', weeks: [2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 2, 1]},
  field: {name: 'Field Notes', pace: 'Four times a year', weeks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]},
};

interface Letter {
  id: string;
  from: SenderId;
  day: string;
  title: string;
  start: string;
  minutes: number;
  status: Status;
}

const LETTERS: Letter[] = [
  {id: 'l1', from: 'slip', day: 'Thursday', title: 'The API tax', start: 'Every startup built on someone else’s model is one pricing email from a very bad week. We asked nine of them for their plan B.', minutes: 7, status: 'new'},
  {id: 'l2', from: 'ledger', day: 'Friday', title: 'Friday wrap', start: 'Stocks ended the week about where they began it. Here are 14 charts that explain why.', minutes: 4, status: 'new'},
  {id: 'l3', from: 'field', day: 'Tuesday', title: 'Fences and swallows', start: 'The swallows came back to the north barn on the ninth, two days early, and went straight for the gap we never fixed.', minutes: 8, status: 'new'},
  {id: 'l4', from: 'tabs', day: 'Friday', title: '11 tabs about attention', start: 'A study, a rebuttal, a poem, and a man who reads one book a year, very slowly.', minutes: 3, status: 'new'},
  {id: 'l5', from: 'kiln', day: 'Saturday', title: 'Sourdough in July heat', start: 'Your starter is not broken. It’s 88 degrees in there. Use less of it, and go to bed.', minutes: 2, status: 'new'},
  {id: 'l6', from: 'ledger', day: 'Thursday', title: 'Jobs report preview', start: 'Economists expect 140,000 new jobs. They expected 180,000 last month, and got 95,000.', minutes: 5, status: 'new'},
  {id: 'l7', from: 'slip', day: 'Tuesday', title: 'The chip shortage, again', start: 'The waiting list is back to forty weeks. This time the people waiting are governments.', minutes: 6, status: 'new'},
  {id: 'l8', from: 'tabs', day: 'Wednesday', title: 'Reading as procrastination', start: 'In defense of the article you opened to avoid the other article.', minutes: 5, status: 'new'},
  {id: 'l9', from: 'ledger', day: 'Wednesday', title: 'Midweek movers', start: 'Airlines up, cruise lines down, and nobody can say why it isn’t the other way round.', minutes: 4, status: 'new'},
  {id: 'l10', from: 'tabs', day: 'Monday', title: 'The link dump', start: 'No theme this week. Just 20 good links and an apology.', minutes: 2, status: 'new'},
  {id: 'l11', from: 'ledger', day: 'Tuesday', title: 'The Tuesday close', start: 'Rates held. Markets shrugged. We made a chart of the shrug.', minutes: 3, status: 'new'},
  {id: 'l12', from: 'ledger', day: 'Monday', title: 'Monday brief', start: 'Five things to know before the bell, three of which you already know.', minutes: 4, status: 'new'},
];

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

// ============= MASTHEADS =============

const MASTHEADS: Record<SenderId, ReactNode> = {
  ledger: (
    <svg viewBox="0 0 300 64" width="100%" role="img" aria-label="Morning Ledger">
      <path d="M0 3H300M0 8H300M0 60H300" stroke="var(--ledger)" strokeWidth="2" />
      <text x="150" y="44" textAnchor="middle" fontSize="33" fontWeight="800" letterSpacing="-1" fill="var(--ledger)" fontFamily={'Charter, "Iowan Old Style", Georgia, var(--font-family-body)'}>
        Morning Ledger
      </text>
    </svg>
  ),
  slip: (
    <svg viewBox="0 0 300 64" width="100%" role="img" aria-label="The Slipstream">
      <rect width="300" height="64" rx="10" fill="var(--slip)" />
      <path d="M196 14H290M214 26H290M182 38H290M226 50H290" stroke="var(--on-ink)" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      <text x="16" y="43" fontSize="30" fontWeight="800" fontStyle="italic" letterSpacing="-1.5" fill="var(--on-ink)">
        Slipstream
      </text>
    </svg>
  ),
  kiln: (
    <svg viewBox="0 0 300 64" width="100%" role="img" aria-label="Kiln & Crumb">
      <g fill="var(--kiln)">
        <path d="M4 38C4 20 18 10 34 10S64 20 64 38C64 48 58 54 50 54H18C10 54 4 48 4 38Z" />
        <text x="80" y="42" fontSize="29" fontWeight="700" letterSpacing="-0.5">
          Kiln &amp; Crumb
        </text>
      </g>
      <path d="M19 24L27 40M31 20L39 36M43 21L50 34" stroke="var(--paper)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),
  tabs: (
    <svg viewBox="0 0 300 64" width="100%" role="img" aria-label="Tabs Open">
      <path d="M0 62V22Q0 14 8 14H86Q94 14 97 22L104 62Z" fill="var(--tabs)" />
      <path d="M108 62L101 24Q100 20 104 20H176Q183 20 186 26L194 62Z" fill="var(--tabs)" opacity="0.45" />
      <path d="M198 62L190 30Q189 26 193 26H262Q268 26 271 32L282 62Z" fill="var(--tabs)" opacity="0.22" />
      <path d="M0 62H300" stroke="var(--tabs)" strokeWidth="4" />
      <text x="13" y="46" fontSize="21" fontWeight="700" fill="var(--on-ink)" fontFamily="var(--font-family-code)">
        Tabs
      </text>
      <text x="118" y="47" fontSize="21" fontWeight="700" fill="var(--color-text-primary)" fontFamily="var(--font-family-code)">
        Open
      </text>
    </svg>
  ),
  field: (
    <svg viewBox="0 0 300 64" width="100%" role="img" aria-label="Field Notes">
      <text x="0" y="42" fontSize="30" fontWeight="500" letterSpacing="-0.5" fill="var(--field)" fontFamily={'Charter, "Iowan Old Style", Georgia, var(--font-family-body)'}>
        Field Notes
      </text>
      <path d="M0 58C60 50 120 62 180 56S260 52 300 58" fill="none" stroke="var(--field)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M214 34C226 20 240 18 250 24C258 16 274 12 290 16C278 20 268 26 262 34L278 46L258 40C248 46 236 44 230 36C224 38 218 38 214 34Z" fill="var(--field)" />
    </svg>
  ),
};

/** Did you open it? A week is hollow when it went unread. */
function Habit({from}: {from: SenderId}) {
  const {pace, weeks} = SENDERS[from];
  const came = weeks.filter(mark => mark > 0).length;
  const opened = weeks.filter(mark => mark === 2).length;
  return (
    <div {...stylex.props(s.habit)}>
      <svg viewBox="0 0 142 12" width="142" height="12" aria-hidden="true">
        {weeks.map((mark, i) => (
          <circle
            key={i}
            cx={6 + i * 11.8}
            cy="6"
            r={mark === 0 ? 1.5 : 4}
            fill={mark === 2 ? \`var(--\${from})\` : mark === 0 ? 'var(--color-text-secondary)' : 'none'}
            stroke={mark === 1 ? 'var(--color-text-secondary)' : 'none'}
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <span {...stylex.props(shell.note)}>
        {pace}. {came === 1 ? 'You opened the last one.' : \`You opened \${opened} of \${came}.\`}
      </span>
    </div>
  );
}

function Sheet({letter}: {letter: Letter}) {
  return (
    <>
      {MASTHEADS[letter.from]}
      <div {...stylex.props(s.meta, shell.note, shell.num)}>
        <span>{letter.day}</span>
        <span>{letter.minutes} min read</span>
      </div>
      <Heading level={2} xstyle={s.headline}>
        {letter.title}
      </Heading>
      <p {...stylex.props(s.start)}>{letter.start}</p>
    </>
  );
}

/** The paper you are making. Every story you add is another section in the fold. */
function Paper({letters}: {letters: Letter[]}) {
  const layers = letters.slice(-7);
  return (
    <svg viewBox="0 0 76 64" width="76" height="64" aria-hidden="true" {...stylex.props(s.paperArt)}>
      {layers.map((letter, i) => (
        <rect
          key={letter.id}
          x={6}
          y={56 - i * 4}
          width="64"
          height="6"
          rx="2"
          fill={\`var(--\${letter.from})\`}
          {...stylex.props(s.layer)}
        />
      ))}
      <g transform={\`translate(0 \${-layers.length * 4})\`} {...stylex.props(s.front)}>
        <path d="M6 24H66Q70 24 70 28V60H10Q6 60 6 56Z" fill="var(--sunday)" stroke="var(--fold)" strokeWidth="1.5" />
        <path d="M13 34H46" stroke="var(--on-sunday)" strokeWidth="5" strokeLinecap="round" />
        <path d="M13 44H36M13 51H36" stroke="var(--on-sunday)" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
        <rect x="44" y="41" width="19" height="13" rx="2" fill="var(--on-sunday)" opacity="0.5" />
      </g>
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#E6EBDF, #131611)',
  '--color-background-body': 'light-dark(#D9E0D0, #0A0C09)',
  '--color-background-surface': 'light-dark(#FFFFFF, #20241D)',
  '--color-text-primary': 'light-dark(#20241C, #F1F2EA)',
  '--color-text-secondary': 'light-dark(#5A6152, #ABB2A1)',
  '--color-accent': 'light-dark(#20241C, #F9C3A8)',
  '--color-text-accent': 'light-dark(#20241C, #F9C3A8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1808)',
  '--color-border': 'light-dark(#D0D8C6, #2D3329)',
  '--color-neutral': 'light-dark(#D7DECD, #2A2F26)',
  '--paper': 'light-dark(#FFFEFA, #262A22)',
  '--under': 'light-dark(#F6F4EA, #1F231C)',
  '--edge': 'light-dark(#D5D9CB, #3B4135)',
  '--sunday': 'light-dark(#FBC7AE, #F3B598)',
  '--fold': 'light-dark(#D9906E, #C4805F)',
  '--on-sunday': '#4A2010',
  '--on-ink': 'light-dark(#FFFFFF, #181A15)',
  '--ledger': 'light-dark(#24406B, #9DB9E8)',
  '--slip': 'light-dark(#C93A22, #FF8E76)',
  '--kiln': 'light-dark(#97571A, #E5A868)',
  '--tabs': 'light-dark(#1F7464, #74CDB9)',
  '--field': 'light-dark(#5C6B1C, #BECD74)',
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
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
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
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  touch: {width: '44px', height: '44px', borderRadius: '22px'},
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

const deal = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(10px) scale(0.97)'},
  to: {opacity: 1, transform: 'none'},
});
const slide = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-22px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
    overflowX: 'hidden',
    overflowY: 'auto',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '12px',
  },
  stack: {position: 'relative', flexGrow: 1, minHeight: '356px', maxHeight: '460px', marginBlock: '18px 18px'},
  letter: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    padding: '20px',
    borderRadius: '10px',
    backgroundColor: 'var(--paper)',
    boxShadow: '0 0 0 1px var(--edge), 0 12px 24px -14px rgba(30,40,20,0.4)',
  },
  top: {
    cursor: 'grab',
    touchAction: 'pan-y',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    animationName: {default: deal, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  second: {transform: 'rotate(1.6deg) translateY(5px)', backgroundColor: 'var(--under)'},
  third: {transform: 'rotate(-1.8deg) translateY(8px)', backgroundColor: 'var(--under)'},
  meta: {display: 'flex', justifyContent: 'space-between', marginBlock: '10px 16px'},
  headline: {
    margin: 0,
    fontFamily: 'Charter, "Iowan Old Style", Georgia, var(--font-family-body)',
    fontSize: '30px',
    lineHeight: '35px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  start: {
    flexGrow: 1,
    marginBlock: '10px 14px',
    marginInline: 0,
    fontFamily: 'Charter, "Iowan Old Style", Georgia, var(--font-family-body)',
    fontSize: '18px',
    lineHeight: '27px',
    textWrap: 'pretty',
  },
  habit: {
    display: 'grid',
    gap: '7px',
    paddingBlockStart: '14px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--edge)',
  },
  verdict: {
    position: 'absolute',
    top: '92px',
    paddingInline: '14px',
    paddingBlock: '7px',
    borderRadius: '10px',
    fontSize: '20px',
    lineHeight: '26px',
    fontWeight: 700,
    pointerEvents: 'none',
  },
  toSunday: {insetInlineStart: '20px', backgroundColor: 'var(--sunday)', color: 'var(--on-sunday)', transform: 'rotate(-6deg)'},
  toSkip: {
    insetInlineEnd: '20px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    transform: 'rotate(6deg)',
  },
  sunday: {
    display: 'grid',
    gridTemplateColumns: '76px 1fr 24px',
    alignItems: 'end',
    gap: '14px',
    width: '100%',
    minHeight: '64px',
  },
  paperArt: {overflow: 'visible'},
  layer: {
    animationName: {default: slide, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
  },
  front: {
    transitionProperty: 'transform',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  keys: {display: 'grid', gridTemplateColumns: '1fr 1fr 1.5fr', gap: '10px'},
  key: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    height: '66px',
    borderRadius: '20px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-neutral)', ':active': 'var(--color-border)'},
  },
  keyMain: {backgroundColor: 'var(--sunday)', color: 'var(--on-sunday)'},
  done: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '18px',
    height: '100%',
    textAlign: 'center',
  },
  story: {
    display: 'grid',
    gridTemplateColumns: '6px 1fr auto 44px',
    alignItems: 'center',
    gap: '14px',
    minHeight: '64px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  spine: {width: '6px', height: '40px', borderRadius: '3px'},
});

// ============= PAGE =============

export default function MobileNewsletterTriage() {
  const [letters, setLetters] = useState(LETTERS);
  const [isOpen, setIsOpen] = useState(false);
  const [isSet, setIsSet] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [pull, setPull] = useState(0);
  const start = useRef(0);

  const left = letters.filter(letter => letter.status === 'new');
  const sunday = letters.filter(letter => letter.status === 'sunday');
  const minutes = sunday.reduce((sum, letter) => sum + letter.minutes, 0);
  const top = left[0];
  const stories = \`\${sunday.length} \${sunday.length === 1 ? 'story' : 'stories'}, \${minutes} min\`;

  const settle = (match: (letter: Letter) => boolean, status: Status, text: string) => {
    const before = letters;
    setLetters(letters.map(letter => (match(letter) ? {...letter, status} : letter)));
    setPull(0);
    setNote({text, undo: () => setLetters(before)});
  };
  const save = () => {
    if (top) settle(letter => letter.id === top.id, 'sunday', 'Saved for Sunday.');
  };
  const skip = () => {
    if (top) settle(letter => letter.id === top.id, 'skipped', 'Skipped.');
  };
  const stop = () => {
    if (!top) return;
    const rest = left.filter(letter => letter.from === top.from).length;
    settle(
      letter => letter.from === top.from && letter.status === 'new',
      'stopped',
      \`\${SENDERS[top.from].name} stopped\${rest > 1 ? \`, \${rest} letters gone\` : ''}.\`,
    );
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(s.body)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <path d="M4 4H24V20L16 26H4Z" fill="var(--color-text-primary)" />
              <path d="M24 20H16V26Z" fill="var(--fold)" />
              <path d="M8.5 10H19.500M8.5 15H15" stroke="var(--canvas)" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Foldover</span>
            <span {...stylex.props(shell.note)}>{isSet ? 'Prints Sunday at 8' : 'Saturday'}</span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {left.length === 0
                ? 'Inbox empty. Enjoy Saturday.'
                : \`\${left.length} \${left.length === 1 ? 'letter' : 'letters'} to sort\`}
            </Heading>
          </div>

          <div {...stylex.props(s.stack)}>
            {left[2] && <div aria-hidden="true" {...stylex.props(s.letter, s.third)} />}
            {left[1] && (
              <div aria-hidden="true" {...stylex.props(s.letter, s.second)}>
                {pull !== 0 && <Sheet letter={left[1]} />}
              </div>
            )}
            {top ? (
              <article
                key={top.id}
                aria-label={\`\${top.title}, from \${SENDERS[top.from].name}\`}
                onPointerDown={(event: PointerEvent<HTMLElement>) => {
                  start.current = event.clientX;
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={event => {
                  if (event.buttons > 0) setPull(event.clientX - start.current);
                }}
                onPointerUp={() => {
                  if (pull > 90) save();
                  else if (pull < -90) skip();
                  else setPull(0);
                }}
                onPointerCancel={() => setPull(0)}
                {...stylex.props(s.letter, s.top)}
                style={pull === 0 ? undefined : {transform: \`translateX(\${pull}px) rotate(\${pull / 26}deg)\`, animation: 'none'}}>
                <Sheet letter={top} />
                <Habit from={top.from} />
                {pull > 24 && <span {...stylex.props(s.verdict, s.toSunday)}>Sunday</span>}
                {pull < -24 && <span {...stylex.props(s.verdict, s.toSkip)}>Skip</span>}
              </article>
            ) : (
              <div {...stylex.props(s.done)}>
                <span style={{transform: 'scale(1.9)', marginBlock: 34}}>
                  <Paper letters={sunday} />
                </span>
                <p {...stylex.props(s.start)} style={{flexGrow: 0, maxWidth: 280}}>
                  {sunday.length === 0
                    ? 'Nothing saved for Sunday. You could always read a book.'
                    : \`Your paper has \${stories}. It’ll be here with the coffee.\`}
                </p>
              </div>
            )}
          </div>

          {top && (
            <button
              type="button"
              aria-label={\`Sunday’s paper, \${stories}\`}
              onClick={() => setIsOpen(true)}
              {...stylex.props(shell.tap, s.sunday)}>
              <Paper letters={sunday} />
              <span>
                <span {...stylex.props(shell.strong, shell.clip)}>Sunday’s paper</span>
                <span {...stylex.props(shell.note, shell.num)}>
                  {sunday.length === 0 ? 'Empty so far' : stories}
                </span>
              </span>
              <span style={{alignSelf: 'end', paddingBottom: 10}}>
                <Icon icon={ChevronUpIcon} size="md" color="secondary" />
              </span>
            </button>
          )}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {top ? (
            <div {...stylex.props(s.keys)}>
              <button type="button" onClick={stop} {...stylex.props(shell.tap, s.key)}>
                <Icon icon={BellOffIcon} size="md" color="inherit" />
                Stop
              </button>
              <button type="button" onClick={skip} {...stylex.props(shell.tap, s.key)}>
                <Icon icon={ArchiveIcon} size="md" color="inherit" />
                Skip
              </button>
              <button type="button" onClick={save} {...stylex.props(shell.tap, s.key, s.keyMain)}>
                <Icon icon={NewspaperIcon} size="md" color="inherit" />
                Sunday
              </button>
            </div>
          ) : (
            <Button
              label={sunday.length > 0 ? 'See Sunday’s paper' : 'Sort them again'}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                if (sunday.length > 0) setIsOpen(true);
                else setLetters(LETTERS);
                setNote(null);
              }}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label="Sunday’s paper"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              Sunday’s paper
            </Heading>
            <p {...stylex.props(shell.note, shell.num)}>
              {sunday.length === 0 ? 'Save a letter and it lands here.' : stories}
            </p>
          </div>
          {sunday.length > 0 && (
            <ul {...stylex.props(shell.list)}>
              {sunday.map(letter => (
                <li key={letter.id} {...stylex.props(s.story)}>
                  <span aria-hidden="true" {...stylex.props(s.spine)} style={{backgroundColor: \`var(--\${letter.from})\`}} />
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong, shell.clip)}>{letter.title}</span>
                    <span {...stylex.props(shell.note)}>{SENDERS[letter.from].name}</span>
                  </span>
                  <span {...stylex.props(shell.note, shell.num)}>{letter.minutes} min</span>
                  <IconButton
                    label={\`Take out \${letter.title}\`}
                    variant="ghost"
                    icon={<Icon icon={XIcon} size="sm" />}
                    xstyle={shell.touch}
                    onClick={() =>
                      setLetters(letters.map(each => (each.id === letter.id ? {...each, status: 'skipped'} : each)))
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <Button
            label={sunday.length === 0 ? 'Nothing to print yet' : isSet ? 'Don’t print it' : 'Print it Sunday at 8'}
            variant={isSet ? 'secondary' : 'primary'}
            width="100%"
            isDisabled={sunday.length === 0}
            xstyle={shell.cta}
            onClick={() => {
              setIsSet(!isSet);
              setIsOpen(false);
              setNote({
                text: isSet ? 'Sunday’s paper is off.' : 'It’ll be here Sunday at 8.',
                undo: () => setIsSet(isSet),
              });
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};