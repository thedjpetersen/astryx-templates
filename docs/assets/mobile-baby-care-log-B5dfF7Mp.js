var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Moonpip, Baby Care Log: what the baby needs next, and three big buttons for
 * writing down what just happened.
 *
 * Frame: header | what she needs next | six days as 24 hour rows | today, newest
 * first | the running nursing timer | dock with Feed, Sleep and Diaper.
 *
 * One list of events feeds everything. The next feed is the last one plus the
 * usual gap between feeds; sleep and diapers count from the same list. Logging
 * adds an event, so the headline, the row, the day and the totals move together.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one color each for sleep, feeds and diapers, with a
 * warm paper background that turns into a dim night one in dark mode.
 *
 * Fixture policy: fixed at 1:58 PM on Thursday, June 25. Only the nursing timer
 * runs, and it counts seconds from zero.
 */

import {useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {MinusIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

type Kind = 'feed' | 'sleep' | 'diaper';

interface Entry {
  id: number;
  kind: Kind;
  /** Minutes after midnight. A sleep without an end is still going. */
  from: number;
  to?: number;
  what: string;
  who: string;
}

const NOW = 838;
const DAY = 1440;

const START: Entry[] = [
  {id: 1, kind: 'feed', from: 35, to: 53, what: 'Nursed 18 min, left', who: 'Maya'},
  {id: 2, kind: 'diaper', from: 56, what: 'Wet diaper', who: 'Maya'},
  {id: 3, kind: 'sleep', from: 60, to: 185, what: 'Slept', who: 'Maya'},
  {id: 4, kind: 'feed', from: 190, to: 205, what: 'Bottle, 90 ml', who: 'Rosa'},
  {id: 5, kind: 'sleep', from: 215, to: 350, what: 'Slept', who: 'Rosa'},
  {id: 6, kind: 'feed', from: 355, to: 377, what: 'Nursed 22 min, right', who: 'Maya'},
  {id: 7, kind: 'diaper', from: 382, what: 'Wet and dirty diaper', who: 'Dan'},
  {id: 8, kind: 'sleep', from: 420, to: 505, what: 'Slept', who: 'Dan'},
  {id: 9, kind: 'feed', from: 515, to: 530, what: 'Bottle, 100 ml', who: 'Dan'},
  {id: 10, kind: 'diaper', from: 536, what: 'Wet diaper', who: 'Dan'},
  {id: 11, kind: 'feed', from: 675, to: 694, what: 'Nursed 19 min, left', who: 'Maya'},
  {id: 12, kind: 'sleep', from: 705, to: 770, what: 'Slept', who: 'Maya'},
  {id: 13, kind: 'diaper', from: 790, what: 'Dirty diaper', who: 'Maya'},
];

/** Earlier days in hours: sleeps as pairs, then feeds, then diapers. */
const PAST: {name: string; sleeps: [number, number][]; feeds: number[]; diapers: number[]}[] = [
  {
    name: 'Sat',
    sleeps: [
      [0, 1.2],
      [2, 3.6],
      [4.4, 5.8],
      [7.2, 8],
      [9.6, 10.9],
      [12.4, 13.2],
      [15, 16.4],
      [18.2, 18.9],
      [20.6, 24],
    ],
    feeds: [1.3, 3.7, 5.9, 8.3, 11.1, 13.4, 16.6, 19.1, 20.1],
    diapers: [1.7, 6.3, 8.8, 11.6, 14, 17, 19.6],
  },
  {
    name: 'Sun',
    sleeps: [
      [0, 1.6],
      [2.4, 4.3],
      [5, 6.4],
      [8, 8.9],
      [10.2, 11.4],
      [13, 14.3],
      [16, 16.8],
      [18.4, 19],
      [20.9, 24],
    ],
    feeds: [1.7, 4.4, 6.6, 9.1, 11.6, 14.5, 17, 19.3, 20.4],
    diapers: [2.1, 6.9, 9.5, 12, 15, 17.4, 20],
  },
  {
    name: 'Mon',
    sleeps: [
      [0, 2],
      [2.9, 5],
      [5.8, 6.8],
      [8.6, 9.5],
      [11, 12.3],
      [13.9, 15.2],
      [17, 17.7],
      [20.8, 24],
    ],
    feeds: [2.1, 5.1, 7, 9.8, 12.5, 15.4, 18, 20.2],
    diapers: [2.5, 7.4, 10.1, 13, 15.8, 19],
  },
  {
    name: 'Tue',
    sleeps: [
      [0, 2.4],
      [3.3, 5.6],
      [7, 7.9],
      [9.4, 10.5],
      [12, 13.4],
      [15.1, 16.3],
      [18, 18.5],
      [21, 24],
    ],
    feeds: [2.5, 5.7, 8.1, 10.7, 13.6, 16.5, 19, 20.5],
    diapers: [2.9, 6.2, 8.6, 11.2, 14.2, 17.1, 20],
  },
  {
    name: 'Wed',
    sleeps: [
      [0, 2.9],
      [3.8, 6],
      [7.4, 8.4],
      [10, 11],
      [12.6, 14.1],
      [15.8, 16.7],
      [18.4, 18.9],
      [21, 24],
    ],
    feeds: [3, 6.2, 8.6, 11.2, 14.3, 17, 19.2, 20.6],
    diapers: [3.4, 6.7, 9.2, 11.8, 14.8, 19.8],
  },
];

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minutes % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return \`\${rest}\\u00a0min\`;
  return rest === 0 ? \`\${hours}\\u00a0hr\` : \`\${hours}\\u00a0hr \${rest}\\u00a0min\`;
}

function ago(minutes: number): string {
  return minutes < 2 ? 'Just now' : \`\${span(minutes)} ago\`;
}

function stopwatch(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

// ============= GLYPHS =============

const GLYPHS: Record<Kind, string> = {
  feed: 'M9.500 2.500h5M10 2.500v3.200L8 8.500V20a1.500 1.500 0 001.500 1.500h5A1.500 1.500 0 0016 20V8.500l-2-2.800V2.500M8 12h4M8 16h4',
  sleep: 'M20 14.200A8.200 8.200 0 119.800 4a6.600 6.600 0 0010.200 10.200z',
  diaper: 'M3 6h18v4.500c-4.500 0-7 3-7 8h-4c0-5-2.500-8-7-8zM3 9.200h3.500M21 9.200h-3.500',
};

function Glyph({kind, size}: {kind: Kind; size: number}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d={GLYPHS[kind]} />
    </svg>
  );
}

// ============= DAYS =============

interface Row {
  name: string;
  sleeps: [number, number][];
  feeds: number[];
  diapers: number[];
}

function across(minutes: number): string {
  return \`\${(minutes / DAY) * 100}%\`;
}

function DayRow({row, isToday}: {row: Row; isToday: boolean}) {
  return (
    <div {...stylex.props(s.day)}>
      <span {...stylex.props(shell.note, isToday && s.todayName)}>{row.name}</span>
      <div {...stylex.props(s.track, isToday && s.trackToday)}>
        {row.sleeps.map(([from, to]) => (
          <span
            key={from}
            {...stylex.props(s.sleep)}
            style={{left: across(from), width: \`max(3px, \${across(to - from)})\`}}
          />
        ))}
        {row.feeds.map(at => (
          <span key={at} {...stylex.props(s.feed)} style={{left: across(at)}} />
        ))}
        {row.diapers.map(at => (
          <span key={at} {...stylex.props(s.diaper)} style={{left: across(at)}} />
        ))}
        {isToday && <span {...stylex.props(s.rest)} style={{left: across(NOW)}} />}
      </div>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFCF6, #13111B)',
  '--color-background-body': 'light-dark(#F5EFE4, #0B0A10)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E1B29)',
  '--color-accent': 'light-dark(#4B4FA6, #AEB4FF)',
  '--color-text-accent': 'light-dark(#4B4FA6, #AEB4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #15142B)',
  '--color-accent-muted': 'light-dark(#E8E8F8, #2A2A4C)',
  '--sleep': 'light-dark(#6E74CC, #8D94F0)',
  '--sleep-soft': 'light-dark(#E8E9F9, #26264A)',
  '--sleep-text': 'light-dark(#3F4499, #B9BEFF)',
  '--feed': 'light-dark(#E07A2C, #FFAE6B)',
  '--feed-soft': 'light-dark(#FCEBDC, #3E2816)',
  '--feed-text': 'light-dark(#93440A, #FFBD87)',
  '--diaper': 'light-dark(#23877E, #66CEC3)',
  '--diaper-soft': 'light-dark(#DDF1EE, #15332F)',
  '--diaper-text': 'light-dark(#12605A, #85DDD3)',
  '--track': 'light-dark(#F3ECDF, #1F1C2A)',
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
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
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
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  undo: {
    position: 'absolute',
    insetInline: '16px',
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '26px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
  },
  undoButton: {
    minHeight: '44px',
    paddingInline: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
  segments: {height: '48px', borderRadius: '16px'},
  segment: {height: '44px', borderRadius: '14px'},
});

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px', fontSize: '16px', fontWeight: 600},
  days: {display: 'grid', gap: '5px', marginBlockStart: '22px'},
  day: {display: 'grid', gridTemplateColumns: '46px 1fr', alignItems: 'center'},
  todayName: {color: 'var(--color-text-primary)', fontWeight: 700},
  track: {
    position: 'relative',
    height: '22px',
    borderRadius: '6px',
    overflow: 'hidden',
    backgroundColor: 'var(--track)',
  },
  trackToday: {height: '46px', borderRadius: '10px'},
  sleep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: '4px',
    backgroundColor: 'var(--sleep)',
  },
  feed: {
    position: 'absolute',
    top: '15%',
    height: '70%',
    width: '4px',
    marginInlineStart: '-2px',
    borderRadius: '2px',
    backgroundColor: 'var(--feed)',
    boxShadow: '0 0 0 1.5px var(--track)',
  },
  diaper: {
    position: 'absolute',
    bottom: '3px',
    width: '5px',
    height: '5px',
    marginInlineStart: '-2.5px',
    borderRadius: '3px',
    backgroundColor: 'var(--diaper)',
    boxShadow: '0 0 0 1.5px var(--track)',
  },
  rest: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: 'var(--canvas)',
    opacity: 0.78,
    borderInlineStartWidth: '2px',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-text-primary)',
  },
  axis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    marginInlineStart: '46px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  totals: {
    display: 'grid',
    gridTemplateColumns: 'auto auto auto',
    justifyContent: 'space-between',
    marginBlockStart: '20px',
  },
  total: {display: 'flex', flexDirection: 'column'},
  figure: {
    fontSize: '24px',
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  key: {
    display: 'inline-block',
    width: '9px',
    height: '9px',
    marginInlineEnd: '7px',
    borderRadius: '3px',
  },
  section: {marginBlockStart: '28px'},
  entry: {
    display: 'grid',
    gridTemplateColumns: '40px 1fr auto',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '64px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  blob: {
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '20px',
  },
  big: {
    display: 'grid',
    justifyItems: 'center',
    alignContent: 'center',
    gap: '4px',
    height: '78px',
    borderRadius: '24px',
    fontSize: '16px',
    lineHeight: '20px',
    fontWeight: 700,
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transform: {default: 'none', ':active': 'scale(0.96)'},
  },
  dock: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px'},
  timer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr auto',
    alignItems: 'center',
    gap: '8px',
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlock: '10px',
    backgroundColor: 'var(--feed-soft)',
  },
  side: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '48px',
    paddingInline: '14px',
    borderRadius: '16px',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--feed-text)',
    fontVariantNumeric: 'tabular-nums',
  },
  sideOn: {backgroundColor: 'var(--feed)', color: 'var(--on-feed)'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  breast: {
    display: 'grid',
    placeItems: 'center',
    alignContent: 'center',
    gap: '2px',
    height: '112px',
    borderRadius: '26px',
    backgroundColor: 'var(--feed-soft)',
    color: 'var(--feed-text)',
    fontSize: '20px',
    lineHeight: '26px',
    fontWeight: 700,
  },
  hint: {fontSize: '14px', lineHeight: '18px', fontWeight: 500},
  amount: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  stepper: {width: '64px', height: '64px'},
  ml: {
    fontSize: '46px',
    lineHeight: '52px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  three: {display: 'grid', gap: '10px'},
  choice: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    height: '64px',
    paddingInline: '18px',
    borderRadius: '20px',
    backgroundColor: 'var(--diaper-soft)',
    color: 'var(--diaper-text)',
    fontSize: '18px',
    fontWeight: 700,
  },
});

const ON_FEED = {'--on-feed': 'light-dark(#2B1200, #2B1200)'} as CSSProperties;

/** What just happened, with one way back. Leaves by itself after six seconds. */
function UndoBar({
  notice,
  bottom,
  onUndo,
  onDone,
}: {
  notice: {id: number; text: string} | null;
  bottom: number;
  onUndo: () => void;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => done.current(), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <div role="status">
      {notice && (
        <div {...stylex.props(shell.undo)} style={{bottom}}>
          <span {...stylex.props(shell.grow)}>{notice.text}</span>
          <button type="button" onClick={onUndo} {...stylex.props(shell.tap, shell.undoButton)}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function MobileBabyCareLog() {
  const [entries, setEntries] = useState(START);
  const [sheet, setSheet] = useState<'feed' | 'diaper' | 'entry' | null>(null);
  const [mode, setMode] = useState<'nurse' | 'bottle'>('nurse');
  const [ml, setMl] = useState(90);
  const [timer, setTimer] = useState<{side: 'left' | 'right'; left: number; right: number} | null>(
    null,
  );
  const [openId, setOpenId] = useState(1);
  const [notice, setNotice] = useState<{id: number; text: string; back: Entry[]} | null>(null);

  const isTiming = timer !== null;
  useEffect(() => {
    if (!isTiming) return;
    const tick = window.setInterval(
      () => setTimer(now => now && {...now, [now.side]: now[now.side] + 1}),
      1000,
    );
    return () => window.clearInterval(tick);
  }, [isTiming]);

  const change = (next: Entry[], text: string) => {
    setNotice(before => ({id: (before?.id ?? 0) + 1, text, back: entries}));
    setEntries(next);
  };
  const add = (entry: Omit<Entry, 'id' | 'who'>, text: string) =>
    change(
      [...entries, {...entry, id: Math.max(0, ...entries.map(each => each.id)) + 1, who: 'You'}],
      text,
    );

  const feeds = entries.filter(each => each.kind === 'feed');
  const sleeps = entries.filter(each => each.kind === 'sleep');
  const diapers = entries.filter(each => each.kind === 'diaper');
  const lastFeed = feeds[feeds.length - 1] as Entry | undefined;
  const lastSleep = sleeps[sleeps.length - 1] as Entry | undefined;
  const isAsleep = lastSleep !== undefined && lastSleep.to === undefined;
  const gap =
    feeds.length > 1
      ? Math.round((feeds[feeds.length - 1].from - feeds[0].from) / (feeds.length - 1))
      : 160;
  const due = lastFeed ? lastFeed.from + gap : NOW;
  const slept = sleeps.reduce((sum, each) => sum + (each.to ?? NOW) - each.from, 0);
  const lastSide = [...feeds].reverse().find(each => each.what.startsWith('Nursed'));
  const nextSide = lastSide?.what.endsWith('left') ? 'right' : 'left';

  const title = timer
    ? \`Nursing on the \${timer.side}\`
    : isAsleep
      ? 'Juniper is asleep'
      : due <= NOW
        ? 'Juniper is due a feed'
        : \`Next feed around \${clock(due)}\`;
  const detail = timer
    ? 'Tap the other side to switch.'
    : lastFeed
      ? \`Last fed \${ago(NOW - lastFeed.from).toLowerCase()}. She usually goes \${span(gap)}.\`
      : 'No feeds yet today.';

  const today: Row = {
    name: 'Today',
    sleeps: sleeps.map(each => [each.from, each.to ?? NOW]),
    feeds: feeds.map(each => each.from),
    diapers: diapers.map(each => each.from),
  };
  const opened = entries.find(each => each.id === openId);

  const endFeed = () => {
    if (!timer) return;
    const minutes = Math.max(1, Math.round((timer.left + timer.right) / 60));
    const sides =
      timer.left > 0 && timer.right > 0 ? 'both sides' : timer.right > 0 ? 'right' : 'left';
    add(
      {kind: 'feed', from: NOW, to: NOW + minutes, what: \`Nursed \${minutes} min, \${sides}\`},
      'Feed logged',
    );
    setTimer(null);
  };
  const toggleSleep = () => {
    if (isAsleep) {
      change(
        entries.map(each =>
          each.id === lastSleep.id ? {...each, to: Math.max(NOW, each.from + 1)} : each,
        ),
        'Awake',
      );
    } else add({kind: 'sleep', from: NOW, what: 'Asleep'}, 'Sleep started');
  };

  return (
    <div {...stylex.props(shell.page)} style={{...PALETTE, ...ON_FEED}}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <span {...stylex.props(shell.grow, s.brand)}>
              <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
                <rect width="28" height="28" rx="9" fill="var(--color-accent)" />
                <path
                  d="M19.500 17A7 7 0 1111 8.500a5.600 5.600 0 008.500 8.500z"
                  fill="var(--canvas)"
                />
                <circle cx="19" cy="9" r="2" fill="var(--feed)" />
              </svg>
              Juniper, 11 weeks
            </span>
            <span {...stylex.props(shell.note)}>1:58 PM</span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {title}
            </Heading>
            <p {...stylex.props(shell.note)}>{detail}</p>
          </div>

          <div
            role="img"
            aria-label="Sleep, feeds and diapers over the last six days"
            {...stylex.props(s.days)}>
            {PAST.map(day => (
              <DayRow
                key={day.name}
                isToday={false}
                row={{
                  name: day.name,
                  sleeps: day.sleeps.map(([from, to]) => [from * 60, to * 60]),
                  feeds: day.feeds.map(at => at * 60),
                  diapers: day.diapers.map(at => at * 60),
                }}
              />
            ))}
            <DayRow row={today} isToday />
            <div {...stylex.props(s.axis)}>
              <span>12 AM</span>
              <span>6 AM</span>
              <span>12 PM</span>
              <span>6 PM</span>
            </div>
          </div>

          <div {...stylex.props(s.totals)}>
            {(
              [
                ['feed', String(feeds.length), feeds.length === 1 ? 'feed' : 'feeds'],
                ['sleep', span(slept), 'asleep'],
                ['diaper', String(diapers.length), diapers.length === 1 ? 'diaper' : 'diapers'],
              ] as const
            ).map(([kind, figure, word]) => (
              <span key={kind} {...stylex.props(s.total)}>
                <span {...stylex.props(s.figure)}>{figure}</span>
                <span {...stylex.props(shell.note)}>
                  <span {...stylex.props(s.key)} style={{backgroundColor: \`var(--\${kind})\`}} />
                  {word}
                </span>
              </span>
            ))}
          </div>

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Today
            </Heading>
            {[...entries]
              .sort((a, b) => b.from - a.from || b.id - a.id)
              .map(entry => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setOpenId(entry.id);
                    setSheet('entry');
                  }}
                  {...stylex.props(shell.tap, s.entry)}>
                  <span
                    {...stylex.props(s.blob)}
                    style={{
                      backgroundColor: \`var(--\${entry.kind}-soft)\`,
                      color: \`var(--\${entry.kind}-text)\`,
                    }}>
                    <Glyph kind={entry.kind} size={22} />
                  </span>
                  <span style={{minWidth: 0}}>
                    <span {...stylex.props(shell.strong, shell.clip)}>
                      {entry.kind === 'sleep' && entry.to !== undefined
                        ? \`Slept \${span(entry.to - entry.from)}\`
                        : entry.what}
                    </span>
                    <span {...stylex.props(shell.note)}>{entry.who}</span>
                  </span>
                  <span {...stylex.props(shell.note, shell.num)}>{clock(entry.from)}</span>
                </button>
              ))}
          </section>
        </main>

        {timer && (
          <div {...stylex.props(s.timer)}>
            {(['left', 'right'] as const).map(side => (
              <button
                key={side}
                type="button"
                aria-pressed={timer.side === side}
                onClick={() => setTimer({...timer, side})}
                {...stylex.props(shell.tap, s.side, timer.side === side && s.sideOn)}>
                <span>{side === 'left' ? 'Left' : 'Right'}</span>
                <span>{stopwatch(timer[side])}</span>
              </button>
            ))}
            <Button label="Done" variant="primary" xstyle={shell.cta} onClick={endFeed} />
          </div>
        )}
        <footer {...stylex.props(shell.dock, s.dock)}>
          {(
            [
              ['feed', 'Feed'],
              ['sleep', isAsleep ? 'Woke up' : 'Sleep'],
              ['diaper', 'Diaper'],
            ] as const
          ).map(([kind, name]) => (
            <button
              key={kind}
              type="button"
              disabled={kind === 'feed' && isTiming}
              onClick={() => (kind === 'sleep' ? toggleSleep() : setSheet(kind))}
              {...stylex.props(shell.tap, s.big)}
              style={{
                backgroundColor: \`var(--\${kind}-soft)\`,
                color: \`var(--\${kind}-text)\`,
                opacity: kind === 'feed' && isTiming ? 0.45 : 1,
              }}>
              <Glyph kind={kind} size={28} />
              {name}
            </button>
          ))}
        </footer>
        <UndoBar
          notice={notice}
          bottom={124}
          onUndo={() => {
            if (notice) setEntries(notice.back);
            setNotice(null);
          }}
          onDone={() => setNotice(null)}
        />
      </div>

      <BottomSheet
        isOpen={sheet === 'feed'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Log a feed"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <SegmentedControl
            label="Kind of feed"
            size="lg"
            layout="fill"
            xstyle={shell.segments}
            value={mode}
            onChange={value => setMode(value as 'nurse' | 'bottle')}>
            <SegmentedControlItem value="nurse" label="Nursing" xstyle={shell.segment} />
            <SegmentedControlItem value="bottle" label="Bottle" xstyle={shell.segment} />
          </SegmentedControl>
          {mode === 'nurse' ? (
            <>
              <div {...stylex.props(s.pair)}>
                {(['left', 'right'] as const).map(side => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => {
                      setTimer({side, left: 0, right: 0});
                      setSheet(null);
                    }}
                    {...stylex.props(shell.tap, s.breast)}
                    style={
                      side === nextSide
                        ? {backgroundColor: 'var(--feed)', color: 'var(--on-feed)'}
                        : undefined
                    }>
                    {side === 'left' ? 'Left' : 'Right'}
                    <span {...stylex.props(s.hint)}>
                      {side === nextSide ? 'Start here' : 'Last time'}
                    </span>
                  </button>
                ))}
              </div>
              <p {...stylex.props(shell.note)}>The timer starts when you pick a side.</p>
            </>
          ) : (
            <>
              <div {...stylex.props(s.amount)}>
                <IconButton
                  label="10 ml less"
                  icon={<Icon icon={MinusIcon} size="lg" />}
                  isDisabled={ml <= 10}
                  onClick={() => setMl(value => value - 10)}
                  xstyle={s.stepper}
                />
                <span aria-live="polite" {...stylex.props(s.ml)}>
                  {ml} ml
                </span>
                <IconButton
                  label="10 ml more"
                  icon={<Icon icon={PlusIcon} size="lg" />}
                  isDisabled={ml >= 240}
                  onClick={() => setMl(value => value + 10)}
                  xstyle={s.stepper}
                />
              </div>
              <Button
                label="Log bottle"
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  add(
                    {kind: 'feed', from: NOW, to: NOW + 15, what: \`Bottle, \${ml} ml\`},
                    'Bottle logged',
                  );
                  setSheet(null);
                }}
              />
            </>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'diaper'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Log a diaper"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.h2}>
            What was in it?
          </Heading>
          <div {...stylex.props(s.three)}>
            {['Wet', 'Dirty', 'Wet and dirty'].map(name => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  add({kind: 'diaper', from: NOW, what: \`\${name} diaper\`}, 'Diaper logged');
                  setSheet(null);
                }}
                {...stylex.props(shell.tap, s.choice)}>
                <Glyph kind="diaper" size={26} />
                {name}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'entry' && opened !== undefined}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Entry"
        height="hug"
        padding={5}
        style={SHEET}>
        {opened && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.h2}>
                {opened.kind === 'sleep' && opened.to !== undefined
                  ? \`Slept \${span(opened.to - opened.from)}\`
                  : opened.what}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {clock(opened.from)}
                {opened.to !== undefined ? \` to \${clock(opened.to)}\` : ''}, logged by{' '}
                {opened.who === 'You' ? 'you' : opened.who}
              </p>
            </div>
            <Button
              label="Remove"
              variant="destructive"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                change(
                  entries.filter(each => each.id !== opened.id),
                  'Entry removed',
                );
                setSheet(null);
              }}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};