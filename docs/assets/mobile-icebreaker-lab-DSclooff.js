var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kindling: write a first message that could only be for this person.
 *
 * Frame: header (who it is for, how past ones did) | the message, with blanks |
 * a match that burns brighter with each detail | her photos | send.
 *
 * Every blank takes something you noticed in a photo. Tap a photo and its detail
 * drops into the next blank that fits; tap a blank first to choose which. The odds
 * under the match are counted from your own sent messages, not written in.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one raspberry accent, a sunset behind the
 * message. The photos are drawings and keep their colors in both schemes.
 *
 * Fixture policy: one fixed profile and eight past messages.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, SendIcon, ShuffleIcon} from 'lucide-react';

// ============= DATA =============

type Kind = 'hobby' | 'place' | 'food';
type Tone = 'playful' | 'curious' | 'bold';
type Detail = {id: string; kind: Kind; name: string; words: string; art: ReactNode};

const BLANKS: Record<Kind, string> = {hobby: 'a hobby', place: 'a place', food: 'a food'};

/** Text with blanks written as {hobby}, {place} or {food}. */
const LINES: {tone: Tone; text: string}[] = [
  {tone: 'curious', text: 'What got you into {hobby}? And is {place} really worth the hype?'},
  {tone: 'curious', text: 'If I buy the {food}, will you explain {hobby} to me?'},
  {tone: 'playful', text: 'Important question. {food} first, or {hobby} first?'},
  {tone: 'playful', text: 'I would get lost in {place} for good {food}. Would you come find me?'},
  {tone: 'bold', text: '{place}, Saturday. I bring {food}, you bring the stories.'},
  {tone: 'bold', text: 'Teach me {hobby} and I will show you my favorite corner of {place}.'},
];

const DETAILS: Detail[] = [
  {
    id: 'pottery',
    kind: 'hobby',
    name: 'Pottery',
    words: 'pottery',
    art: (
      <>
        <rect width="120" height="100" fill="#D9B79A" />
        <rect y="70" width="120" height="30" fill="#8A5A44" />
        <rect x="8" y="14" width="44" height="3" fill="#8A5A44" />
        <path d="M14 14V6H22V14ZM28 14Q26 4 34 4T40 14Z" fill="#F4E6D6" />
        <ellipse cx="64" cy="76" rx="38" ry="9" fill="#5E3A2C" />
        <ellipse cx="64" cy="73" rx="36" ry="8" fill="#B98A6E" />
        <path d="M46 72Q40 52 54 42Q52 36 50 32H78Q76 36 74 42Q88 52 82 72Q64 78 46 72Z" fill="#C8573A" />
        <ellipse cx="64" cy="32" rx="14" ry="4" fill="#7E2F1E" />
        <path d="M47 58Q64 64 81 58M50 48Q64 53 78 48" stroke="#E98B6C" strokeWidth="2" fill="none" />
        <path d="M104 40Q92 44 84 54L88 60Q98 54 112 56Z" fill="#F0C3A2" />
        <path d="M100 34L120 28V60L106 58Z" fill="#3E6E8E" />
      </>
    ),
  },
  {
    id: 'cove',
    kind: 'place',
    name: 'Big Sur',
    words: 'Big Sur',
    art: (
      <>
        <rect width="120" height="100" fill="#F6B98C" />
        <circle cx="86" cy="32" r="11" fill="#FFF0C4" />
        <rect y="46" width="120" height="54" fill="#2E7D94" />
        <path d="M0 58Q20 54 40 58T80 58T120 56" stroke="#8FD0D6" strokeWidth="2" fill="none" />
        <path d="M0 22Q22 24 34 40T62 50Q48 62 56 74T44 100H0Z" fill="#4E6B45" />
        <path d="M0 40Q18 44 30 56T48 72Q38 84 40 100H0Z" fill="#38512F" />
        <path d="M56 50Q50 62 58 74T46 100" stroke="#F4E3C0" strokeWidth="4" fill="none" />
        <path d="M84 70L92 56L102 70ZM96 74L106 62L114 74Z" fill="#46544A" />
      </>
    ),
  },
  {
    id: 'ramen',
    kind: 'food',
    name: 'Kimchi ramen',
    words: 'kimchi ramen',
    art: (
      <>
        <rect width="120" height="100" fill="#2B4A4F" />
        <ellipse cx="60" cy="88" rx="44" ry="6" fill="#000" opacity="0.25" />
        <ellipse cx="60" cy="46" rx="46" ry="16" fill="#F7F1E6" />
        <path d="M14 46Q16 86 48 88H72Q104 86 106 46Z" fill="#E9DFCE" />
        <ellipse cx="60" cy="46" rx="40" ry="12.5" fill="#D9532C" />
        <path d="M30 46Q40 38 50 46T70 46T90 44M36 51Q46 44 56 51T78 51" stroke="#FFD98A" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <ellipse cx="78" cy="42" rx="11" ry="6.5" fill="#FFFFFF" />
        <ellipse cx="78" cy="42" rx="5" ry="3.4" fill="#F5A300" />
        <path d="M34 40L44 34L48 42L38 46Z" fill="#8C1F1A" />
        <path d="M52 37L58 32M56 40L64 35" stroke="#7FC26B" strokeWidth="4" strokeLinecap="round" />
        <path d="M70 34L112 6M76 37L118 12" stroke="#B4633A" strokeWidth="3.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'camera',
    kind: 'hobby',
    name: 'Film cameras',
    words: 'film cameras',
    art: (
      <>
        <rect width="120" height="100" fill="#8FB5A6" />
        <rect y="78" width="120" height="22" fill="#DCC9A6" />
        <path d="M20 30Q0 60 16 84" stroke="#4A2E22" strokeWidth="4" fill="none" />
        <rect x="22" y="34" width="78" height="48" rx="7" fill="#23262B" />
        <rect x="22" y="34" width="78" height="14" rx="7" fill="#C9CDD2" />
        <path d="M46 34L50 24H72L76 34Z" fill="#C9CDD2" />
        <rect x="28" y="28" width="12" height="6" rx="2" fill="#8E959C" />
        <circle cx="61" cy="60" r="19" fill="#0F1114" stroke="#8E959C" strokeWidth="3" />
        <circle cx="61" cy="60" r="11" fill="#29435E" />
        <circle cx="57" cy="56" r="3.6" fill="#CFE6F5" />
        <circle cx="91" cy="41" r="3" fill="#D8412F" />
      </>
    ),
  },
  {
    id: 'market',
    kind: 'place',
    name: 'Night market',
    words: 'the night market',
    art: (
      <>
        <rect width="120" height="100" fill="#251B45" />
        <path d="M0 16Q30 30 60 18T120 18" stroke="#6E5BA0" strokeWidth="1.6" fill="none" />
        {[14, 38, 62, 86, 108].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy={26 + (i % 2) * 5} r="12" fill="#FF9D4D" opacity="0.22" />
            <ellipse cx={x} cy={26 + (i % 2) * 5} rx="6" ry="7" fill={i % 2 ? '#FFC85A' : '#F2593B'} />
          </g>
        ))}
        <path d="M4 52H54L58 62H0Z" fill="#E2523A" />
        <path d="M12 52H22L22 62H10ZM32 52H42L44 62H32Z" fill="#FFF3E0" />
        <path d="M66 50H114L120 60H62Z" fill="#2FA39B" />
        <path d="M74 50H84L83 60H72ZM96 50H105L108 60H96Z" fill="#FFF3E0" />
        <rect x="4" y="62" width="50" height="38" fill="#FFCE7A" />
        <rect x="66" y="60" width="48" height="40" fill="#FFB866" />
        <path d="M20 100V80Q20 72 27 72T34 80V100ZM84 100V78Q84 70 91 70T98 78V100Z" fill="#3A2540" />
        <circle cx="27" cy="67" r="6" fill="#3A2540" />
        <circle cx="91" cy="65" r="6" fill="#3A2540" />
      </>
    ),
  },
  {
    id: 'mango',
    kind: 'food',
    name: 'Mango rice',
    words: 'mango sticky rice',
    art: (
      <>
        <rect width="120" height="100" fill="#F0D9C8" />
        <circle cx="60" cy="54" r="42" fill="#FFFFFF" />
        <circle cx="60" cy="54" r="33" fill="#F1F4F2" />
        <path d="M34 62Q30 40 50 40T66 60Q52 72 34 62Z" fill="#FFFDF6" />
        <path d="M40 52L43 50M48 47L51 49M46 58L49 56M56 55L58 58" stroke="#3E3A33" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M62 38Q78 34 88 46L82 50Q74 42 62 44Z" fill="#F8A81C" />
        <path d="M62 47Q78 44 87 55L81 59Q73 52 62 53Z" fill="#FFBC3B" />
        <path d="M61 56Q76 54 84 64L78 68Q71 62 61 62Z" fill="#F8A81C" />
        <path d="M36 74Q48 80 58 74L54 84Q44 86 36 74Z" fill="#4D8C4A" />
      </>
    ),
  },
];

type Sent = {id: number; to: string; text: string; details: number; isAnswered: boolean};

const SENT: Sent[] = [
  {id: 8, to: 'Noor', text: 'Is the climbing gym or the dumpling place the real first date?', details: 2, isAnswered: true},
  {id: 7, to: 'Elise', text: 'You had me at sourdough. How is Lisbon in the rain?', details: 2, isAnswered: true},
  {id: 6, to: 'Tess', text: 'Hey, how was your week?', details: 0, isAnswered: false},
  {id: 5, to: 'Ana', text: 'So, crosswords. Pen or pencil?', details: 1, isAnswered: true},
  {id: 4, to: 'June', text: 'Teach me to surf and I will make you laksa.', details: 2, isAnswered: false},
  {id: 3, to: 'Cleo', text: 'Is that your dog?', details: 1, isAnswered: false},
  {id: 2, to: 'Rae', text: 'Which was better, the opera or the pie after?', details: 2, isAnswered: true},
  {id: 1, to: 'Mia', text: 'Hi there', details: 0, isAnswered: false},
];

const HEAT = [
  {name: 'Could be for anyone', group: 'No details'},
  {name: 'Getting warmer', group: 'One detail'},
  {name: 'Only Maya gets this one', group: 'Two details'},
];

function oddsFor(details: number): {answered: number; total: number} {
  const group = SENT.filter(each => each.details === details);
  return {answered: group.filter(each => each.isAnswered).length, total: group.length};
}

/** Splits a line into words and blanks, keeping punctuation with the words. */
function partsOf(text: string): (string | Kind)[] {
  return text.split(/\\{(hobby|place|food)\\}/);
}

// ============= NOTICE =============

type Note = {id: number; text: string; undo?: () => void};

/** What just happened, with a way back. Sits above the dock and leaves on its own. */
function Notice({note, onClose}: {note: Note | null; onClose: () => void}) {
  const id = note?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div role="status" {...stylex.props(shell.noticeArea)}>
      {note && (
        <div key={note.id} {...stylex.props(shell.notice)}>
          <span {...stylex.props(shell.grow)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, shell.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= MATCH =============

/** A match on its side. Unlit, lit, or burning. */
function Match({heat}: {heat: number}) {
  return (
    <svg width="96" height="60" viewBox="0 0 96 60" aria-hidden="true">
      <g
        {...stylex.props(s.flame)}
        style={{transform: \`scale(\${[0, 0.62, 1.04][heat]})\`, opacity: heat === 0 ? 0 : 1}}>
        <g {...stylex.props(s.flicker)}>
          <path d="M74 50Q56 48 58 32Q60 22 70 16Q68 24 74 26Q74 12 84 2Q82 14 90 24T92 42Q88 50 74 50Z" fill="#FF7A2F" />
          <path d="M75 50Q64 47 66 36Q70 32 74 34Q76 26 82 20Q82 28 86 34T84 47Q80 50 75 50Z" fill="#FFC23D" />
          <path d="M76 49Q70 45 73 39Q78 36 80 31Q82 38 81 44T76 49Z" fill="#FFF3C8" />
        </g>
      </g>
      <path d="M4 52L70 46" stroke="var(--stick)" strokeWidth="5" strokeLinecap="round" />
      <path d="M58 47L70 46" stroke="#3B2A24" strokeWidth="5" strokeLinecap="round" opacity={heat === 0 ? 0 : heat * 0.45} />
      <ellipse cx="75" cy="45.5" rx="8" ry="5.4" fill={heat === 0 ? '#C93A52' : '#5B2430'} transform="rotate(-5 75 45.5)" />
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #171014)',
  '--color-background-body': 'light-dark(#F4ECEF, #0B0709)',
  '--color-accent': 'light-dark(#B01F5B, #FF8DB6)',
  '--color-text-accent': 'light-dark(#A81B55, #FF9BC0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #33051A)',
  '--color-accent-muted': 'light-dark(#FBE3EC, #41182A)',
  '--sun-a': 'light-dark(#FFD9BF, #4A1A2E)',
  '--sun-b': 'light-dark(#FFC1CF, #2A1330)',
  '--bubble': 'light-dark(#FFFFFF, #251920)',
  '--stick': 'light-dark(#D8A978, #C6976A)',
  '--notice': 'light-dark(#2C141E, #FBEAF0)',
  '--notice-text': 'light-dark(#FFFFFF, #2C141E)',
} as unknown as CSSProperties;

const flicker = stylex.keyframes({
  '0%': {transform: 'scale(1, 1) skewX(0deg)'},
  '50%': {transform: 'scale(.96, 1.05) skewX(-2deg)'},
  '100%': {transform: 'scale(1, 1) skewX(0deg)'},
});
const land = stylex.keyframes({
  '0%': {transform: 'scale(.8)'},
  '60%': {transform: 'scale(1.06)'},
  '100%': {transform: 'scale(1)'},
});

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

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
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '33px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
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
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  noticeArea: {position: 'absolute', insetInline: '12px', insetBlockEnd: 'calc(100% + 10px)', zIndex: 5},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--notice-text)',
    backgroundColor: 'var(--notice)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  undo: {
    flexShrink: 0,
    minWidth: '64px',
    height: '44px',
    borderRadius: '12px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 700,
    color: 'inherit',
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
});

const s = stylex.create({
  face: {flexShrink: 0, borderRadius: '50%'},
  tally: {
    height: '44px',
    paddingInline: '14px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  stage: {
    paddingInline: '16px',
    paddingBlockStart: '14px',
    paddingBlockEnd: '14px',
    backgroundImage: 'linear-gradient(160deg, var(--sun-a), var(--sun-b))',
  },
  tones: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'},
  segment: {height: '40px', paddingInline: '16px', fontSize: '15px'},
  bubble: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '156px',
    marginBlockStart: '12px',
    paddingBlock: '16px',
    paddingInline: '20px',
    borderRadius: '26px',
    borderEndEndRadius: '8px',
    backgroundColor: 'var(--bubble)',
    boxShadow: '0 10px 30px rgba(90,20,50,.14)',
  },
  line: {margin: 0, fontSize: '23px', lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.012em'},
  blank: {
    position: 'relative',
    display: 'inline-block',
    maxWidth: '100%',
    height: '34px',
    '::after': {content: '""', position: 'absolute', insetBlock: '-7px', insetInline: '-4px'},
    paddingInline: '12px',
    borderRadius: '12px',
    borderWidth: '2px',
    borderStyle: 'dashed',
    borderColor: 'var(--color-accent)',
    fontSize: '19px',
    lineHeight: '30px',
    fontWeight: 600,
    verticalAlign: 'baseline',
    color: 'var(--color-text-accent)',
  },
  blankOn: {backgroundColor: 'var(--color-accent-muted)', borderStyle: 'solid'},
  blankFull: {
    borderStyle: 'solid',
    borderColor: 'transparent',
    fontSize: '22px',
    paddingInline: '9px',
    backgroundColor: 'var(--color-accent-muted)',
    animationName: {default: land, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '280ms',
  },
  heat: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '64px', paddingBlockStart: '6px'},
  flame: {
    transformOrigin: '75px 48px',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,1.6,.5,1)',
  },
  flicker: {
    transformOrigin: '75px 48px',
    animationName: {default: flicker, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '780ms',
    animationIterationCount: 'infinite',
  },
  odds: {margin: 0, fontSize: '14px', lineHeight: '19px'},
  photosTitle: {paddingInline: '20px', paddingBlockStart: '18px', paddingBlockEnd: '14px'},
  photos: {
    display: 'grid',
    alignItems: 'start',
    gridTemplateColumns: 'repeat(3, 1fr)',
    columnGap: '10px',
    rowGap: '12px',
    paddingInline: '20px',
    paddingBlockEnd: '24px',
  },
  photo: {
    display: 'block',
    borderRadius: '18px',
    transitionProperty: 'opacity, transform',
    transitionDuration: '180ms',
    transform: {default: 'none', ':active': 'scale(.96)'},
  },
  photoDim: {opacity: 0.32},
  art: {position: 'relative', display: 'block', borderRadius: '18px', overflow: 'hidden', aspectRatio: '120 / 100'},
  artOn: {boxShadow: '0 0 0 3px var(--canvas), 0 0 0 6px var(--color-accent)'},
  fill: {display: 'block', width: '100%', height: '100%'},
  check: {
    position: 'absolute',
    insetBlockStart: '7px',
    insetInlineEnd: '7px',
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  words: {display: 'block', marginBlockStart: '7px', fontSize: '14px', lineHeight: '18px', fontWeight: 500},
  groups: {display: 'flex', flexDirection: 'column', gap: '14px'},
  group: {display: 'grid', gridTemplateColumns: '96px 1fr', alignItems: 'center', rowGap: '4px'},
  pips: {display: 'flex', gap: '5px'},
  pip: {flexGrow: 1, height: '22px', borderRadius: '7px', backgroundColor: 'var(--color-overlay-pressed)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    minHeight: '64px',
    paddingBlock: '10px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  outcome: {flexShrink: 0, whiteSpace: 'nowrap'},
  answered: {fontWeight: 600, color: 'var(--color-text-accent)'},
});

function Portrait({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(s.face)}>
      <rect width="40" height="40" fill="#F5B58E" />
      <path d="M8 40Q6 12 20 9T33 40Z" fill="#3A1F1E" />
      <path d="M8 42Q10 31 20 31T32 42Z" fill="#2E7D94" />
      <path d="M17 26H23V33Q20 35 17 33Z" fill="#C98662" />
      <ellipse cx="20" cy="21" rx="7.4" ry="8.6" fill="#E0A07A" />
      <path d="M12 21Q12 11 21 11T28 21Q26 15 20 15T12 21Z" fill="#3A1F1E" />
      <path d="M17.2 25Q20 27.6 22.8 25" stroke="#8C3B2E" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="17" cy="20.6" r="0.9" fill="#2A1512" />
      <circle cx="23" cy="20.6" r="0.9" fill="#2A1512" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileIcebreakerLab() {
  const [lineAt, setLineAt] = useState(0);
  const [filled, setFilled] = useState<Partial<Record<Kind, string>>>({hobby: 'pottery'});
  const [armed, setArmed] = useState<Kind | null>(null);
  const [sent, setSent] = useState<Sent[]>(SENT);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const hush = useCallback(() => setNote(null), []);
  const say = (text: string, undo?: () => void) => setNote({id: ++noteId.current, text, undo});

  const line = LINES[lineAt];
  const parts = partsOf(line.text);
  const blanks = parts.filter((_, i) => i % 2 === 1) as Kind[];
  const used = blanks.filter(kind => filled[kind] !== undefined);
  const heat = used.length;
  const left = blanks.length - used.length;
  const odds = oddsFor(heat);
  const wordsFor = (kind: Kind) => DETAILS.find(each => each.id === filled[kind])?.words;

  const change = (next: number) => {
    setLineAt(next);
    setArmed(null);
    hush();
  };

  const pick = (detail: Detail) => {
    setFilled(all => ({...all, [detail.kind]: all[detail.kind] === detail.id ? undefined : detail.id}));
    setArmed(null);
  };

  const send = () => {
    let text = parts.map((part, i) => (i % 2 === 1 ? wordsFor(part as Kind) : part)).join('');
    text = text[0].toUpperCase() + text.slice(1);
    text = text.replace(/([.?!] )([a-z])/g, (_, stop: string, letter: string) => stop + letter.toUpperCase());
    const before = {filled, lineAt};
    setSent(list => [{id: list.length + 1, to: 'Maya', text, details: heat, isAnswered: false}, ...list]);
    setFilled({});
    setArmed(null);
    setLineAt((lineAt + 1) % LINES.length);
    say('Sent to Maya.', () => {
      setSent(list => list.slice(1));
      setFilled(before.filled);
      setLineAt(before.lineAt);
    });
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Portrait size={38} />
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Write to Maya
          </Heading>
          <button type="button" onClick={() => setIsLogOpen(true)} {...stylex.props(shell.tap, s.tally)}>
            {sent.length} sent
          </button>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <section aria-label="Your message" {...stylex.props(s.stage)}>
            <div {...stylex.props(s.tones)}>
              <SegmentedControl
                label="Tone"
                value={line.tone}
                onChange={tone => change(LINES.findIndex(each => each.tone === tone))}>
                <SegmentedControlItem value="curious" label="Curious" xstyle={s.segment} />
                <SegmentedControlItem value="playful" label="Playful" xstyle={s.segment} />
                <SegmentedControlItem value="bold" label="Bold" xstyle={s.segment} />
              </SegmentedControl>
              <IconButton
                label="Try a different line"
                variant="ghost"
                icon={<Icon icon={ShuffleIcon} size="md" />}
                onClick={() => change(LINES.findIndex((each, i) => each.tone === line.tone && i !== lineAt))}
                xstyle={shell.round}
              />
            </div>
            <div {...stylex.props(s.bubble)}>
              <p {...stylex.props(s.line)}>
                {parts.map((part, i) => {
                  if (i % 2 === 0) return part;
                  const kind = part as Kind;
                  const words = wordsFor(kind);
                  const isStart = i === 1 && parts[0] === '';
                  return (
                    <button
                      key={\`\${lineAt}-\${kind}-\${filled[kind] ?? ''}\`}
                      type="button"
                      aria-pressed={armed === kind}
                      aria-label={words ? \`\${words}, tap to change\` : \`Choose \${BLANKS[kind]}\`}
                      onClick={() => setArmed(armed === kind ? null : kind)}
                      {...stylex.props(shell.tap, s.blank, words !== undefined && s.blankFull, armed === kind && s.blankOn)}>
                      {words ? (isStart ? words[0].toUpperCase() + words.slice(1) : words) : BLANKS[kind]}
                    </button>
                  );
                })}
              </p>
            </div>
            <div aria-live="polite" {...stylex.props(s.heat)}>
              <Match heat={heat} />
              <div>
                <p {...stylex.props(shell.strong)}>{HEAT[heat].name}</p>
                <p {...stylex.props(s.odds)}>
                  {odds.answered === 0
                    ? \`None of your \${odds.total} like this got a reply\`
                    : \`\${odds.answered} of your \${odds.total} like this got a reply\`}
                </p>
              </div>
            </div>
          </section>

          <Heading level={2} xstyle={[shell.strong, s.photosTitle]}>
            {armed ? \`Pick \${BLANKS[armed]}\` : 'What did you notice in her photos?'}
          </Heading>
          <div {...stylex.props(s.photos)}>
            {DETAILS.map(detail => {
              const isUsed = filled[detail.kind] === detail.id && blanks.includes(detail.kind);
              const isDim = armed ? armed !== detail.kind : !blanks.includes(detail.kind);
              return (
                <button
                  key={detail.id}
                  type="button"
                  aria-pressed={isUsed}
                  disabled={!blanks.includes(detail.kind)}
                  onClick={() => pick(detail)}
                  {...stylex.props(shell.tap, s.photo, isDim && s.photoDim)}>
                  <span {...stylex.props(s.art, isUsed && s.artOn)}>
                    <svg viewBox="0 0 120 100" aria-hidden="true" {...stylex.props(s.fill)}>
                      {detail.art}
                    </svg>
                    {isUsed && (
                      <span {...stylex.props(s.check)}>
                        <Icon icon={CheckIcon} size="sm" />
                      </span>
                    )}
                  </span>
                  <span {...stylex.props(s.words)}>{detail.name}</span>
                </button>
              );
            })}
          </div>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Notice note={note} onClose={hush} />
          <Button
            label={left > 0 ? \`\${left === 1 ? 'One blank' : 'Two blanks'} to fill\` : 'Send to Maya'}
            variant="primary"
            width="100%"
            isDisabled={left > 0}
            icon={left > 0 ? undefined : <Icon icon={SendIcon} size="sm" />}
            xstyle={shell.cta}
            onClick={send}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogOpen}
        onOpenChange={setIsLogOpen}
        label="Sent messages"
        height="tall"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            Details get replies
          </Heading>
          <div {...stylex.props(s.groups)}>
            {[2, 1, 0].map(details => {
              const group = sent.filter(each => each.details === details);
              const answered = group.filter(each => each.isAnswered).length;
              return (
                <div
                  key={details}
                  role="img"
                  aria-label={\`\${HEAT[details].group}: \${answered} of \${group.length} got a reply\`}
                  {...stylex.props(s.group)}>
                  <span {...stylex.props(shell.body)}>{HEAT[details].group}</span>
                  <span {...stylex.props(s.pips)}>
                    {group.map((each, i) => (
                      <span key={each.id} {...stylex.props(s.pip, i < answered && s.pipOn)} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
          <ul {...stylex.props(s.list)}>
            {sent.map(each => (
              <li key={each.id} {...stylex.props(s.item)}>
                <div {...stylex.props(shell.grow)}>
                  <p {...stylex.props(shell.note)}>To {each.to}</p>
                  <p {...stylex.props(shell.body)}>{each.text}</p>
                </div>
                <span {...stylex.props(shell.note, s.outcome, each.isAnswered && s.answered)}>
                  {each.isAnswered ? 'Replied' : each.to === 'Maya' ? 'Just now' : 'No reply'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};