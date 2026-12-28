var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dogear, Book Club Reading Progress: where you are in the book, where everybody
 * else is, and what you can safely talk about.
 *
 * Frame: header | cover with title and pace | the book from its page edge, with
 * friends above and your ribbon below | conversations by chapter | dock that
 * finishes the chapter you are in.
 *
 * One number, your page, decides the rest: which chapters are inked, which
 * conversations are readable, how many pages a day are left, and what the dock
 * says. Drag the ribbon, use the arrow keys, or finish a chapter to change it.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens on warm paper, one oxblood for your place in the book, and
 * a hand drawn cover with its own inks in both schemes.
 *
 * Fixture policy: fixed on Saturday, July 4, seven days before the club meets.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, LockIcon} from 'lucide-react';

// ============= BOOK =============

const NAMES = [
  'Low tide',
  'The surveyor’s son',
  'Salt on the lens',
  'A borrowed boat',
  'Eleven degrees west',
  'What Ines kept',
  'The second map',
  'Fog signal',
  'Two lamps',
  'The glassblower',
  'The lamp room',
  'Under the line',
  'A letter, unopened',
  'The wrong shore',
  'Ballast',
  'Ines at the window',
  'The long night',
  'Noon, twice',
  'Meridian',
  'High water',
];
const LENGTHS = [14, 18, 16, 20];
const CHAPTERS = NAMES.map((name, i) => {
  const from = Array.from({length: i}, (_, j) => LENGTHS[j % 4]).reduce((sum, n) => sum + n, 0);
  return {number: i + 1, name, from, to: from + LENGTHS[i % 4]};
});
const PAGES = CHAPTERS[CHAPTERS.length - 1].to;
const DAYS = 7;

const FRIENDS = [
  {name: 'Jonah', page: 82, color: 'var(--jonah)'},
  {name: 'Ravi', page: 142, color: 'var(--ravi)'},
  {name: 'Maya', page: 224, color: 'var(--maya)'},
  {name: 'Priya', page: 296, color: 'var(--priya)'},
];

interface Talk {
  id: number;
  chapter: number;
  title: string;
  replies: {who: string; text: string}[];
}

const START: Talk[] = [
  {
    id: 1,
    chapter: 2,
    title: 'Is the father lying?',
    replies: [
      {who: 'Maya', text: 'He never says he drew it. He says he “has” it.'},
      {who: 'Jonah', text: 'I read right past that. Okay, now I don’t trust him at all.'},
      {who: 'Priya', text: 'Keep an eye on his hands in every scene.'},
    ],
  },
  {
    id: 2,
    chapter: 6,
    title: 'What would you have kept?',
    replies: [
      {who: 'Ravi', text: 'The compass. Obviously the compass.'},
      {who: 'Maya', text: 'The button. It’s the only thing nobody asked her for.'},
    ],
  },
  {
    id: 3,
    chapter: 10,
    title: 'The glassblower, out loud',
    replies: [
      {who: 'Priya', text: 'I read it to my sister on the train and missed our stop.'},
      {who: 'Maya', text: 'The sentence about breath is a full page long. It earns it.'},
    ],
  },
  {
    id: 4,
    chapter: 12,
    title: 'So the line was never where they thought',
    replies: [
      {who: 'Priya', text: 'Which means the boat was in the right place the whole time.'},
      {who: 'Maya', text: 'I had to put the book down.'},
    ],
  },
  {
    id: 5,
    chapter: 14,
    title: 'Did anyone else guess the shore?',
    replies: [{who: 'Priya', text: 'Not until the bells. You?'}],
  },
  {
    id: 6,
    chapter: 17,
    title: 'Page 281 broke me a little',
    replies: [{who: 'Priya', text: 'Bring tissues on Saturday.'}],
  },
  {
    id: 7,
    chapter: 20,
    title: 'Was that a happy ending?',
    replies: [{who: 'Priya', text: 'No spoilers, but I have a whole theory.'}],
  },
];

function chapterAt(page: number) {
  return CHAPTERS.find(each => page < each.to) ?? CHAPTERS[CHAPTERS.length - 1];
}

// ============= COVER =============

/** The jacket: a lamp-lit glass globe over a night sea, with one gold meridian. */
function Cover() {
  return (
    <svg viewBox="0 0 200 300" aria-hidden="true" {...stylex.props(s.cover)}>
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0C2A3A" />
          <stop offset="0.6" stopColor="#17566A" />
          <stop offset="1" stopColor="#0A2531" />
        </linearGradient>
        <radialGradient id="glass" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#F9E7BE" />
          <stop offset="0.35" stopColor="#E9A65A" />
          <stop offset="0.72" stopColor="#A2473F" />
          <stop offset="1" stopColor="#4A1D33" />
        </radialGradient>
        <clipPath id="globe">
          <circle cx="100" cy="164" r="62" />
        </clipPath>
      </defs>
      <rect width="200" height="300" fill="url(#night)" />
      {[
        [24, 104],
        [44, 118],
        [166, 98],
        [182, 126],
        [30, 150],
        [150, 92],
        [176, 160],
        [18, 178],
      ].map(([x, y]) => (
        <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="1.3" fill="#F5DFB0" />
      ))}
      <circle cx="100" cy="164" r="62" fill="url(#glass)" />
      <g clipPath="url(#globe)">
        <path
          d="M30 184C60 174 74 194 104 184S150 176 174 188V240H30Z"
          fill="#0C2A3A"
          opacity="0.72"
        />
        <path
          d="M30 200C62 192 80 206 108 198S152 194 174 202V240H30Z"
          fill="#081C27"
          opacity="0.85"
        />
        <path d="M88 184l12-34 12 34z" fill="#F9E7BE" />
        <path d="M100 150v34h12z" fill="#D99A55" />
      </g>
      <g fill="none" stroke="#F9E7BE" strokeOpacity="0.4" strokeWidth="1">
        <ellipse cx="100" cy="164" rx="22" ry="62" />
        <ellipse cx="100" cy="164" rx="46" ry="62" />
        <path d="M38 164H162M46 133H154M46 195H154" />
      </g>
      <path d="M100 86V242" stroke="#F2C063" strokeWidth="2.4" />
      <path d="M0 236C40 226 66 246 104 236S170 228 200 238V300H0Z" fill="#081C27" />
      <path
        d="M62 250H138M76 259H124M88 268H112"
        stroke="#E9A65A"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.6"
      />
      <g fill="#F9E7BE" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif">
        <text x="100" y="40" fontSize="24" letterSpacing="0.5">
          The Glass
        </text>
        <text x="100" y="68" fontSize="24" letterSpacing="0.5">
          Meridian
        </text>
        <text x="100" y="288" fontSize="11.500" letterSpacing="1">
          Teodora Vance
        </text>
      </g>
      <rect width="9" height="300" fill="#000000" opacity="0.2" />
      <rect x="9" width="1.5" height="300" fill="#FFFFFF" opacity="0.16" />
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true">
      <path
        d="M4 5a2 2 0 012-2h10l6 6v12a2 2 0 01-2 2H6a2 2 0 01-2-2z"
        fill="var(--color-accent)"
      />
      <path d="M16 3v4a2 2 0 002 2h4z" fill="var(--canvas)" opacity="0.6" />
    </svg>
  );
}

function Face({name, size = 34}: {name: string; size?: number}) {
  const friend = FRIENDS.find(each => each.name === name);
  return (
    <span
      aria-hidden="true"
      {...stylex.props(s.face)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.44,
        backgroundColor: friend?.color ?? 'var(--color-accent)',
        color: friend ? 'var(--on-face)' : 'var(--color-on-accent)',
      }}>
      {name[0]}
    </span>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FCF9F2, #16130F)',
  '--color-background-body': 'light-dark(#F1EBDF, #0C0A08)',
  '--color-background-surface': 'light-dark(#FFFFFF, #221E18)',
  '--color-accent': 'light-dark(#8B2B3A, #F2A0AA)',
  '--color-text-accent': 'light-dark(#8B2B3A, #F2A0AA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #33080F)',
  '--color-accent-muted': 'light-dark(#F6E5E4, #41222A)',
  '--paper': 'light-dark(#EDE4D3, #2F2920)',
  '--paper-line': 'light-dark(#D6C9B1, #453D30)',
  '--jonah': 'light-dark(#35719B, #88BFE6)',
  '--ravi': 'light-dark(#A2620B, #EDB55D)',
  '--maya': 'light-dark(#3E7B4E, #8CCB9C)',
  '--priya': 'light-dark(#7650A8, #C2A1F0)',
  '--on-face': 'light-dark(#FFFFFF, #1A150E)',
} as CSSProperties;

/** Sheets are as wide as the column, on a desktop too. */
const SHEET: CSSProperties = {maxWidth: 430};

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
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(6px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  dock: {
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
    margin: 0,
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
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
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
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  hero: {
    display: 'grid',
    gridTemplateColumns: '132px 1fr',
    alignItems: 'end',
    gap: '20px',
    marginBlockStart: '8px',
  },
  cover: {
    display: 'block',
    width: '132px',
    borderRadius: '4px 9px 9px 4px',
    boxShadow: '0 1px 2px rgba(30, 18, 8, 0.3), 0 14px 26px rgba(30, 18, 8, 0.28)',
  },
  bookTitle: {fontSize: '27px', lineHeight: '31px'},
  pace: {margin: 0, marginBlockStart: '14px', fontSize: '16px', lineHeight: '22px'},
  edge: {
    position: 'relative',
    height: '136px',
    marginBlockStart: '22px',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    borderRadius: '8px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '4px',
    userSelect: 'none',
  },
  friend: {
    position: 'absolute',
    top: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    transform: 'translateX(-50%)',
  },
  friendPin: {width: '2px', height: '12px'},
  face: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    borderRadius: '50%',
    fontWeight: 700,
    lineHeight: 1,
  },
  pages: {
    position: 'absolute',
    insetInline: 0,
    top: '42px',
    display: 'flex',
    gap: '2px',
    height: '44px',
  },
  chapter: {
    position: 'relative',
    height: '100%',
    borderRadius: '3px',
    overflow: 'hidden',
    backgroundColor: 'var(--paper)',
    backgroundImage:
      'repeating-linear-gradient(90deg, transparent 0 2px, var(--paper-line) 2px 3px)',
  },
  read: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--color-accent)',
  },
  ribbon: {
    position: 'absolute',
    top: '38px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    transform: 'translateX(-50%)',
    pointerEvents: 'none',
  },
  ribbonArt: {display: 'block', width: '20px', height: '76px'},
  ribbonLabel: {
    fontSize: '14px',
    lineHeight: '20px',
    fontWeight: 700,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  section: {marginBlockStart: '24px'},
  talk: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '64px',
    paddingBlock: '8px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  blurred: {filter: 'blur(5.5px)', opacity: 0.72, userSelect: 'none'},
  faces: {display: 'flex', paddingInlineStart: '5px'},
  faceStack: {
    display: 'grid',
    marginInlineStart: '-5px',
    borderRadius: '50%',
    boxShadow: '0 0 0 2px var(--canvas)',
  },
  dockRow: {display: 'flex', alignItems: 'center', gap: '14px'},
  reply: {display: 'grid', gridTemplateColumns: '34px 1fr', gap: '12px', alignItems: 'start'},
  replies: {display: 'grid', gap: '16px'},
  write: {display: 'grid', gridTemplateColumns: '1fr 44px', gap: '8px', alignItems: 'center'},
});

// ============= PAGE =============

export default function MobileBookClubProgress() {
  const [page, setPage] = useState(184);
  const [talks, setTalks] = useState(START);
  const [openId, setOpenId] = useState(1);
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const edge = useRef<HTMLDivElement>(null);

  const chapter = chapterAt(page);
  const isDone = page >= PAGES;
  const left = PAGES - page;
  const perDay = Math.ceil(left / DAYS);
  const isReadable = (talk: Talk) => page >= CHAPTERS[talk.chapter - 1].to;
  const readable = talks.filter(isReadable).length;
  const opened = talks.find(each => each.id === openId)!;
  const openedChapter = CHAPTERS[opened.chapter - 1];
  const canRead = isReadable(opened);
  const behind = FRIENDS.filter(each => each.page < page).length;

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = edge.current!.getBoundingClientRect();
    const raw = Math.round(((event.clientX - box.left) / box.width) * PAGES);
    const near = CHAPTERS.find(each => Math.abs(each.to - raw) <= 3);
    setPage(Math.min(PAGES, Math.max(0, near ? near.to : raw)));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 16,
      PageDown: -16,
    }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    setPage(now => Math.min(PAGES, Math.max(0, now + by)));
  };
  const across = (at: number) => \`\${(at / PAGES) * 100}%\`;

  const send = () => {
    if (!text.trim()) return;
    setTalks(all =>
      all.map(each =>
        each.id === openId
          ? {...each, replies: [...each.replies, {who: 'You', text: text.trim()}]}
          : each,
      ),
    );
    setText('');
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <Mark />
            <span {...stylex.props(shell.grow, shell.strong)}>Harbor Street Readers</span>
            <span {...stylex.props(shell.note)}>Meets July 11</span>
          </div>

          <div {...stylex.props(s.hero)}>
            <Cover />
            <div>
              <Heading level={1} xstyle={[shell.title, s.bookTitle]}>
                The Glass Meridian
              </Heading>
              <p {...stylex.props(shell.note)} style={{marginBlockStart: 4}}>
                Teodora Vance
              </p>
              <p aria-live="polite" {...stylex.props(s.pace)}>
                {isDone ? (
                  'You finished with a week to spare.'
                ) : (
                  <>
                    <strong>{perDay} pages a day</strong> gets you there by Saturday.
                  </>
                )}
              </p>
            </div>
          </div>

          <div
            ref={edge}
            role="slider"
            tabIndex={0}
            aria-label="Your page"
            aria-valuemin={0}
            aria-valuemax={PAGES}
            aria-valuenow={page}
            aria-valuetext={\`Page \${page} of \${PAGES}, chapter \${chapter.number}\`}
            onKeyDown={key}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pick(event);
            }}
            onPointerMove={event => {
              if (event.buttons > 0) pick(event);
            }}
            {...stylex.props(s.edge)}>
            {FRIENDS.map(friend => (
              <span
                key={friend.name}
                title={\`\${friend.name}, page \${friend.page}\`}
                {...stylex.props(s.friend)}
                style={{left: across(friend.page)}}>
                <Face name={friend.name} size={30} />
                <span {...stylex.props(s.friendPin)} style={{backgroundColor: friend.color}} />
              </span>
            ))}
            <div aria-hidden="true" {...stylex.props(s.pages)}>
              {CHAPTERS.map(each => {
                const share = Math.min(1, Math.max(0, (page - each.from) / (each.to - each.from)));
                return (
                  <span
                    key={each.number}
                    {...stylex.props(s.chapter)}
                    style={{flexGrow: each.to - each.from, flexBasis: 0}}>
                    <span {...stylex.props(s.read)} style={{width: \`\${share * 100}%\`}} />
                  </span>
                );
              })}
            </div>
            <span aria-hidden="true" {...stylex.props(s.ribbon)} style={{left: across(page)}}>
              <svg viewBox="0 0 20 76" {...stylex.props(s.ribbonArt)}>
                <path
                  d="M2 0H18V74L10 66L2 74Z"
                  fill="var(--color-accent)"
                  stroke="var(--canvas)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                {...stylex.props(s.ribbonLabel)}
                style={{
                  transform: \`translateX(\${page > PAGES - 26 ? (PAGES - 26 - page) * 0.9 : page < 26 ? (26 - page) * 0.9 : 0}px)\`,
                }}>
                Page {page}
              </span>
            </span>
          </div>
          <p {...stylex.props(shell.note)} style={{textAlign: 'center'}}>
            {isDone
              ? 'All twenty chapters read'
              : behind === 0
                ? 'Everyone else is ahead of you'
                : behind === FRIENDS.length
                  ? 'You’re ahead of everyone'
                  : \`Ahead of \${FRIENDS.filter(each => each.page < page)
                      .map(each => each.name)
                      .join(' and ')
                      .replace(' and ', behind > 2 ? ', ' : ' and ')}\`}
          </p>

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Conversations
            </Heading>
            <p aria-live="polite" {...stylex.props(shell.note)}>
              {readable === talks.length
                ? 'You can read all of them.'
                : \`\${readable} safe to read. The rest open as you get there.\`}
            </p>
            <ul {...stylex.props(shell.list)}>
              {talks.map(talk => {
                const canOpen = isReadable(talk);
                const people = [...new Set(talk.replies.map(each => each.who))].slice(0, 3);
                return (
                  <li key={talk.id}>
                    <button
                      type="button"
                      aria-label={
                        canOpen ? undefined : \`Hidden until you finish chapter \${talk.chapter}\`
                      }
                      onClick={() => {
                        setOpenId(talk.id);
                        setText('');
                        setIsOpen(true);
                      }}
                      {...stylex.props(shell.tap, s.talk)}>
                      <span style={{minWidth: 0}}>
                        <span
                          {...stylex.props(shell.strong, !canOpen && s.blurred)}
                          style={{display: 'block'}}>
                          {talk.title}
                        </span>
                        <span {...stylex.props(shell.note)}>
                          Chapter {talk.chapter}
                          {canOpen
                            ? \`, \${talk.replies.length} \${talk.replies.length === 1 ? 'reply' : 'replies'}\`
                            : ''}
                        </span>
                      </span>
                      {canOpen ? (
                        <span {...stylex.props(s.faces)}>
                          {people.map(name => (
                            <span key={name} {...stylex.props(s.faceStack)}>
                              <Face name={name} size={28} />
                            </span>
                          ))}
                        </span>
                      ) : (
                        <Icon icon={LockIcon} size="sm" color="secondary" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>

        <footer {...stylex.props(shell.dock, s.dockRow)}>
          <span {...stylex.props(shell.grow)}>
            <span {...stylex.props(shell.strong, shell.clip)}>
              {isDone ? 'Finished' : chapter.name}
            </span>
            <span {...stylex.props(shell.note, shell.clip)}>
              {isDone
                ? \`\${PAGES} pages\`
                : \`Chapter \${chapter.number}, \${chapter.to - page} pages to go\`}
            </span>
          </span>
          <Button
            label={isDone ? 'Read it again' : 'I finished it'}
            variant={isDone ? 'secondary' : 'primary'}
            xstyle={shell.cta}
            onClick={() => setPage(isDone ? 0 : chapter.to)}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label={canRead ? opened.title : \`Chapter \${opened.chapter}\`}
        height="hug"
        padding={5}
        style={SHEET}>
        {canRead ? (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.h2}>
                {opened.title}
              </Heading>
              <p {...stylex.props(shell.note)}>
                Chapter {opened.chapter}, {openedChapter.name}
              </p>
            </div>
            <div {...stylex.props(s.replies)}>
              {opened.replies.map((reply, i) => (
                <div key={i} {...stylex.props(s.reply)}>
                  <Face name={reply.who} />
                  <div>
                    <span {...stylex.props(shell.note)}>{reply.who}</span>
                    <p {...stylex.props(shell.body)}>{reply.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <form
              {...stylex.props(s.write)}
              onSubmit={event => {
                event.preventDefault();
                send();
              }}>
              <TextInput
                label="Your reply"
                isLabelHidden
                size="lg"
                placeholder="Say something"
                value={text}
                onChange={setText}
              />
              <IconButton
                label="Send"
                type="submit"
                variant="primary"
                isDisabled={!text.trim()}
                icon={<Icon icon={ArrowUpIcon} size="md" />}
                xstyle={shell.round}
              />
            </form>
          </div>
        ) : (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.h2}>
                This one gives away chapter {opened.chapter}
              </Heading>
              <p {...stylex.props(shell.body)} style={{marginBlockStart: 4}}>
                You’re {openedChapter.to - page} pages from the end of “{openedChapter.name}”. It
                opens by itself when you get there.
              </p>
            </div>
            <Button
              label={\`I’ve read up to chapter \${opened.chapter}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setPage(openedChapter.to)}
            />
            <Button
              label="Keep it hidden"
              variant="ghost"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsOpen(false)}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};