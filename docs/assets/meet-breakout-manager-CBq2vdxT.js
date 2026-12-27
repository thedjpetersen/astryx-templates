var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * The host's view of breakout rooms, drawn as a seating plan.
 *
 * Frame: Layout height="fill". A header with the meeting and the one action
 * that fits the moment. Below it: 256px main room (people without a seat) |
 * rooms, two across | 316px clock and messages.
 *
 * Every room is a table with six seats, so who is where, who is speaking and
 * where there is space can be read without opening anything. The table top
 * holds the question the room is working on, and a message from the host
 * lands there for a few seconds, which is what the room sees too.
 *
 * Interaction contract:
 *   seat        drag a person to a table, or select people and press a table's
 *               Seat button, which also works from the keyboard and on a phone
 *   place       fills the emptiest tables first; shuffle deals everyone again
 *   clock       runs while rooms are open; at zero a 30 second call back starts
 *   message     to every room or to one, and it is kept in the log
 *   help        a room can ask; joining it answers
 *   close       gives rooms 30 seconds, and the plan is kept for next time
 *
 * Responsive contract:
 *   >=1200px  main room | rooms | clock and messages
 *   >=860px   rooms | clock and messages; the main room moves above the tables
 *   <860px    one column with three tabs, and the clock stays in the header
 *
 * Container policy: a table is the only card. Fixture policy: fixed people,
 * and the clock starts at 8:42 and counts from there.
 */

import {useEffect, useRef, useState, type CSSProperties, type DragEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  MegaphoneIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  ShuffleIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE =============

type Tone = 'blue' | 'purple' | 'green' | 'orange' | 'teal' | 'pink' | 'cyan' | 'yellow';

const PEOPLE = {
  marcus: ['Marcus Webb', 'teal'],
  sofia: ['Sofia Ortiz', 'pink'],
  jonah: ['Jonah Fields', 'orange'],
  nadia: ['Nadia Haas', 'blue'],
  hanna: ['Hanna Lund', 'purple'],
  dana: ['Dana Okoye', 'yellow'],
  sam: ['Sam Reyes', 'cyan'],
  leo: ['Leo Brandt', 'green'],
  ingrid: ['Ingrid Moen', 'pink'],
  tariq: ['Tariq Aziz', 'blue'],
  mei: ['Mei Lin', 'orange'],
  pablo: ['Pablo Nunes', 'teal'],
  ruth: ['Ruth Adeyemi', 'purple'],
  oskar: ['Oskar Nilsen', 'cyan'],
  yuki: ['Yuki Sato', 'green'],
  clara: ['Clara Weiss', 'yellow'],
  ben: ['Ben Carter', 'blue'],
  amara: ['Amara Diallo', 'pink'],
  felix: ['Felix Roth', 'teal'],
  lucia: ['Lucia Marin', 'orange'],
} satisfies Record<string, [string, Tone]>;

type PersonId = keyof typeof PEOPLE;
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
const HOST = 'Priya Raman';
const nameOf = (id: PersonId) => PEOPLE[id][0];
const firstName = (id: PersonId) => PEOPLE[id][0].split(' ')[0];

// ============= ROOMS =============

const SEATS = 6;

interface Room {
  id: string;
  name: string;
  topic: string;
  tone: Tone;
  people: PersonId[];
  /** Whoever is talking right now, or how long it has been quiet. */
  speaker?: PersonId;
  quiet?: string;
  asked?: PersonId;
}

const ROOMS: Room[] = [
  {id: 'r1', name: 'Tablet storage', topic: 'How do we get old tablets under 600 MB?', tone: 'teal', people: ['marcus', 'hanna', 'tariq', 'yuki'], speaker: 'hanna'},
  {id: 'r2', name: 'Sync conflicts', topic: 'Who wins when two crews edit one line?', tone: 'purple', people: ['sofia', 'leo', 'ruth', 'ben', 'clara'], speaker: 'ruth'},
  {id: 'r3', name: 'Crew training', topic: 'What does a crew need on day one?', tone: 'orange', people: ['dana', 'ingrid', 'pablo'], quiet: 'Quiet for 2 min'},
  {id: 'r4', name: 'Support load', topic: 'Which questions can the app answer?', tone: 'pink', people: ['jonah', 'nadia', 'mei'], asked: 'jonah', speaker: 'nadia'},
  {id: 'r5', name: 'Map symbols', topic: 'Which symbols vanish in full sun?', tone: 'green', people: ['sam', 'oskar'], speaker: 'sam'},
];
const NEW_TONES: Tone[] = ['blue', 'yellow', 'cyan', 'teal'];

interface Sent {
  id: string;
  text: string;
  to: string;
  at: string;
}

const SENT: Sent[] = [
  {id: 'm1', text: 'Pick someone to report back.', to: 'All rooms', at: '12:30 left'},
];
const PHRASES = ['Five minutes left', 'Write down one decision', 'Time to wrap up'];

const LENGTH = 15 * 60;
const CALL_BACK = 30;
const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#3A47C2, #AEB8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #131947)',
  '--color-text-accent': 'light-dark(#3A47C2, #AEB8FF)',
  '--color-icon-accent': 'light-dark(#3A47C2, #AEB8FF)',
  '--br-soft': 'light-dark(rgba(58, 71, 194, 0.08), rgba(174, 184, 255, 0.13))',
  '--br-seat': 'light-dark(#C6CFD9, #4A4F57)',
  '--br-speak': 'light-dark(#1F9D5B, #57CB8C)',
  '--br-help': 'light-dark(#8A4B00, #FFC67A)',
  '--br-help-bg': 'light-dark(#FFEFD6, #3B2A14)',
  '--br-help-line': 'light-dark(#EBA53F, #A8701E)',
  '--br-track': 'light-dark(#DDE3EB, #34373D)',
} as CSSProperties;

const TWO = '@media (max-width: 1199px)';
const ONE = '@media (max-width: 859px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const pulse = stylex.keyframes({
  '0%': {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--br-speak)'},
  '50%': {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 5px var(--br-speak)'},
  '100%': {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--br-speak)'},
});

const s = stylex.create({
  page: {
    position: 'relative',
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 'var(--spacing-3)', rowGap: 12},
  title: {display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  sub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  headClock: {fontSize: 20, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em'},
  headClockLate: {color: 'var(--br-help)'},
  tabs: {gridColumn: '1 / -1'},
  strong: {fontWeight: 600},
  h2: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  headRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 28},
  // ---- main room ----
  lobby: {display: 'grid', gap: 10, alignContent: 'start'},
  lobbyOver: {borderRadius: 'var(--radius-container)', boxShadow: '0 0 0 2px var(--color-accent)', backgroundColor: 'var(--br-soft)'},
  waiting: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [TWO]: 'repeat(auto-fill, minmax(150px, 1fr))'}, gap: 2},
  person: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) 18px',
    alignItems: 'center',
    columnGap: 10,
    minHeight: 44,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'grab',
    outline: RING,
    outlineOffset: -2,
  },
  personOn: {backgroundColor: 'var(--br-soft)', fontWeight: 600},
  hostRow: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, minHeight: 44, paddingInline: 8},
  hint: {margin: 0, paddingInline: 8, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  lobbyActions: {display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [TWO]: 'auto auto'}, justifyContent: {default: 'stretch', [TWO]: 'start'}, gap: 8},
  // ---- rooms ----
  scroller: {position: 'relative', height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)'},
  floor: {padding: 16, paddingBlockEnd: {default: 88, [ONE]: 96}, display: 'grid', gap: 20},
  rooms: {display: 'grid', gridTemplateColumns: {default: 'repeat(auto-fit, minmax(340px, 1fr))', [ONE]: 'minmax(0, 1fr)'}, gap: 14},
  room: {
    display: 'grid',
    gridTemplateRows: 'auto minmax(0, 1fr)',
    gap: 8,
    minWidth: 0,
    padding: 12,
    paddingInlineStart: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 18,
    transitionProperty: 'border-color, background-color',
    transitionDuration: {default: '140ms', [CALM]: '0ms'},
  },
  roomHelp: {borderColor: 'var(--br-help-line)'},
  roomHere: {borderColor: 'var(--color-accent)'},
  roomOver: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--br-soft)'},
  roomHead: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', alignItems: 'center', columnGap: 4},
  roomName: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'inherit'},
  state: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  stateHelp: {color: 'var(--br-help)', fontWeight: 600},
  // ---- a table ----
  table: {display: 'grid', gridTemplateRows: 'auto auto auto', alignContent: 'center', gap: 6},
  side: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'},
  top: {
    display: 'grid',
    placeItems: 'center',
    minHeight: 40,
    paddingInline: 20,
    paddingBlock: 6,
    borderRadius: 20,
    textAlign: 'center',
    fontWeight: 500,
    textWrap: 'balance',
    overflow: 'hidden',
  },
  topNote: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontWeight: 600},
  noteRow: {display: 'inline-flex', alignItems: 'center', gap: 8},
  seat: {
    display: 'grid',
    justifyItems: 'center',
    gap: 6,
    minWidth: 0,
    padding: 4,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'grab',
    outline: RING,
  },
  seatOn: {backgroundColor: 'var(--br-soft)', fontWeight: 600},
  seatName: {maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  free: {display: 'grid', justifyItems: 'center', gap: 6, padding: 4},
  freeDot: {width: 40, height: 40, boxSizing: 'border-box', borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--br-seat)'},
  freeText: {fontSize: 13, lineHeight: '18px', color: 'transparent'},
  faceBox: {position: 'relative', display: 'grid'},
  face: {display: 'grid', placeItems: 'center', borderRadius: '50%', fontWeight: 600, letterSpacing: '-0.01em'},
  speaking: {
    boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--br-speak)',
    animationName: {default: pulse, [CALM]: 'none'},
    animationDuration: '1.4s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  mark: {position: 'absolute', insetInlineEnd: -3, bottom: -3, display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: 9, boxShadow: '0 0 0 2px var(--color-background-surface)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  markHelp: {backgroundColor: 'var(--br-help-line)', color: '#2B1800', fontSize: 13, lineHeight: 1, fontWeight: 700},
  add: {
    display: 'grid',
    placeContent: 'center',
    justifyItems: 'center',
    gap: 6,
    minHeight: {default: 120, [ONE]: 88},
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: {default: 'var(--br-seat)', ':hover': 'var(--color-accent)'},
    borderRadius: 18,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  // ---- clock ----
  side2: {display: 'grid', gap: 28, alignContent: 'start'},
  dialBox: {display: 'grid', justifyItems: 'center', gap: 16},
  dial: {position: 'relative', width: 184, height: 184},
  dialArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  dialArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '900ms', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},
  dialText: {position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center'},
  dialTime: {fontSize: 44, lineHeight: '48px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  dialRow: {display: 'flex', alignItems: 'center', gap: 8},
  options: {display: 'grid', gap: 12, width: '100%'},
  // ---- messages ----
  phrases: {display: 'flex', flexWrap: 'wrap', gap: 6},
  phrase: {
    height: {default: 28, [ONE]: 36},
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-accent)'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: RING,
  },
  compose: {display: 'grid', gap: 10},
  sendRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8},
  log: {margin: 0, padding: 0, listStyle: 'none', display: 'grid'},
  logRow: {paddingBlock: 9, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  // ---- floating ----
  float: {
    position: 'absolute',
    zIndex: 8,
    insetInlineStart: {default: 'calc(50% - 30px)', [TWO]: 'calc(50% - 158px)', [ONE]: '50%'},
    bottom: 20,
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingInlineStart: 20,
    paddingInlineEnd: 8,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  floatButton: {height: 34, paddingInline: 14, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'rgba(128, 128, 128, 0.35)', color: 'inherit', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', outline: RING},
});

// ============= SMALL PIECES =============

function Face({name, tone, size, isSpeaking, isSelected, isAsking}: {name: string; tone: Tone; size: number; isSpeaking?: boolean; isSelected?: boolean; isAsking?: boolean}) {
  const [first, last] = name.split(' ');
  return (
    <span aria-hidden {...stylex.props(s.faceBox)}>
      <span
        {...stylex.props(s.face, isSpeaking && s.speaking)}
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.36),
          background: \`linear-gradient(var(--color-background-\${tone}), var(--color-background-\${tone})), var(--color-background-surface)\`,
          color: \`var(--color-text-\${tone})\`,
        }}>
        {first[0] + last[0]}
      </span>
      {(isSelected || isAsking) && (
        <span {...stylex.props(s.mark, !isSelected && s.markHelp)}>
          {isSelected ? <Icon icon={CheckIcon} size="xsm" color="inherit" /> : '?'}
        </span>
      )}
    </span>
  );
}

function RoomsMark() {
  return (
    <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden>
      <rect width="34" height="34" rx="10" fill="var(--color-accent)" />
      <rect x="9" y="13.5" width="16" height="7" rx="3.5" fill="var(--color-on-accent)" />
      <g fill="var(--color-on-accent)" opacity="0.62">
        <circle cx="12" cy="9" r="2.3" />
        <circle cx="22" cy="9" r="2.3" />
        <circle cx="12" cy="25" r="2.3" />
        <circle cx="22" cy="25" r="2.3" />
      </g>
    </svg>
  );
}

type Phase = 'plan' | 'open' | 'closing';

function Dial({left, total, phase}: {left: number; total: number; phase: Phase}) {
  const isLate = phase === 'closing' || (phase === 'open' && left <= 60);
  const length = 2 * Math.PI * 84;
  return (
    <div role="timer" aria-label={\`\${clock(left)} left\`} {...stylex.props(s.dial)}>
      <svg viewBox="0 0 184 184" aria-hidden {...stylex.props(s.dialArt)}>
        <circle cx="92" cy="92" r="84" fill="none" stroke="var(--br-track)" strokeWidth="8" />
        <circle
          cx="92"
          cy="92"
          r="84"
          fill="none"
          stroke={isLate ? 'var(--br-help-line)' : 'var(--color-accent)'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - left / total)}
          transform="rotate(-90 92 92)"
          {...stylex.props(s.dialArc)}
        />
      </svg>
      <div {...stylex.props(s.dialText)}>
        <span {...stylex.props(s.dialTime)}>{clock(left)}</span>
        <span {...stylex.props(s.sub)}>
          {phase === 'plan' ? 'per session' : phase === 'closing' ? 'until everyone is back' : \`of \${clock(total)}\`}
        </span>
      </div>
    </div>
  );
}

// ============= PAGE =============

type Tab = 'rooms' | 'main' | 'messages';

export default function MeetBreakoutManager() {
  const hasLobby = useMediaQuery('(min-width: 1200px)');
  const hasSide = useMediaQuery('(min-width: 860px)');

  const [rooms, setRooms] = useState(ROOMS);
  const [phase, setPhase] = useState<Phase>('open');
  const [total, setTotal] = useState(LENGTH);
  const [left, setLeft] = useState(8 * 60 + 42);
  const [callsBack, setCallsBack] = useState(true);
  const [selected, setSelected] = useState<PersonId[]>([]);
  const [over, setOver] = useState<string | null>(null);
  const [hostIn, setHostIn] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{id: string; name: string} | null>(null);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState('all');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(SENT);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>('rooms');
  const nextId = useRef(1);
  const noteTimer = useRef<number | undefined>(undefined);
  const dragged = useRef<PersonId[]>([]);

  const seated = rooms.flatMap(room => room.people);
  const waiting = PERSON_IDS.filter(id => !seated.includes(id));
  const found = waiting.filter(id => nameOf(id).toLowerCase().includes(search.trim().toLowerCase()));
  const isLive = phase !== 'plan';

  // ---- clock ----
  useEffect(() => {
    if (phase === 'plan') return;
    const timer = window.setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);
  // Conversations move on: every few seconds the next person at the table talks.
  useEffect(() => {
    if (phase === 'plan' || left % 7 !== 0) return;
    setRooms(list =>
      list.map(room => {
        if (!room.speaker || room.people.length < 2) return room;
        return {...room, speaker: room.people[(room.people.indexOf(room.speaker) + 1) % room.people.length]};
      }),
    );
  }, [left, phase]);
  useEffect(() => {
    if (left > 0) return;
    if (phase === 'open' && callsBack) {
      setPhase('closing');
      setLeft(CALL_BACK);
    } else if (phase === 'closing') {
      endSession();
    }
  });
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  function endSession() {
    setPhase('plan');
    setLeft(total);
    setHostIn(null);
    setNotes({});
    setRooms(list => list.map(room => ({...room, speaker: undefined, quiet: undefined, asked: undefined})));
  }
  const start = () => {
    setPhase('open');
    setLeft(total);
    setRooms(list => list.map(room => ({...room, speaker: room.people[0]})));
  };
  const addTime = (seconds: number) => {
    if (phase === 'plan') {
      const next = Math.min(60 * 60, Math.max(5 * 60, total + seconds));
      setTotal(next);
      setLeft(next);
      return;
    }
    const next = Math.max(60, left + seconds);
    setLeft(next);
    setTotal(Math.max(total, next));
  };

  // ---- seats ----
  const leaveSeats = (list: Room[], ids: PersonId[]) =>
    list.map(room => ({
      ...room,
      people: room.people.filter(id => !ids.includes(id)),
      speaker: room.speaker && ids.includes(room.speaker) ? undefined : room.speaker,
      asked: room.asked && ids.includes(room.asked) ? undefined : room.asked,
    }));
  const seat = (ids: PersonId[], roomId: string | null) => {
    setRooms(list => {
      const cleared = leaveSeats(list, ids);
      if (!roomId) return cleared;
      return cleared.map(room =>
        room.id === roomId ? {...room, people: [...room.people, ...ids].slice(0, SEATS), quiet: undefined} : room,
      );
    });
    setSelected([]);
  };
  const spaceFor = (room: Room, ids: PersonId[]) => room.people.filter(id => !ids.includes(id)).length + ids.length <= SEATS;
  const deal = (ids: PersonId[], list: Room[]) => {
    const next = list.map(room => ({...room, people: [...room.people]}));
    for (const id of ids) {
      const free = next.filter(room => room.people.length < SEATS);
      if (!free.length) break;
      free.reduce((a, b) => (b.people.length < a.people.length ? b : a)).people.push(id);
    }
    return next;
  };
  const placeAll = () => {
    setRooms(deal(waiting, rooms));
    setSelected([]);
  };
  const shuffle = () => {
    // A fixed stride deals a different, repeatable plan each time.
    const round = nextId.current++;
    const stride = [7, 9, 11, 13][round % 4];
    const order = PERSON_IDS.map((_, i) => PERSON_IDS[(i * stride + round) % PERSON_IDS.length]);
    const cleared = rooms.map(room => ({...room, people: [], speaker: undefined, quiet: undefined, asked: undefined}));
    const dealt = deal(order, cleared);
    setRooms(isLive ? dealt.map(room => ({...room, speaker: room.people[0]})) : dealt);
    setSelected([]);
  };
  const toggle = (id: PersonId) =>
    setSelected(list => (list.includes(id) ? list.filter(entry => entry !== id) : [...list, id]));

  const dragStart = (event: DragEvent, id: PersonId) => {
    dragged.current = selected.includes(id) ? selected : [id];
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged.current.map(nameOf).join(', '));
  };
  const dropOn = (zone: string) => ({
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      if (over !== zone) setOver(zone);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      setOver(null);
      const room = rooms.find(entry => entry.id === zone);
      if (!room) seat(dragged.current, null);
      else if (spaceFor(room, dragged.current)) seat(dragged.current, zone);
    },
  });

  // ---- rooms ----
  const addRoom = () => {
    const n = nextId.current++;
    const number = rooms.length + 1;
    setRooms([...rooms, {id: \`new\${n}\`, name: \`Room \${number}\`, topic: 'Add a question for this table', tone: NEW_TONES[n % NEW_TONES.length], people: []}]);
  };
  const removeRoom = (id: string) => {
    setRooms(rooms.filter(room => room.id !== id));
    if (hostIn === id) setHostIn(null);
    if (target === id) setTarget('all');
  };
  const join = (id: string | null) => {
    setHostIn(id);
    if (id) setRooms(rooms.map(room => (room.id === id ? {...room, asked: undefined} : room)));
  };
  const send = (text: string) => {
    const words = text.trim();
    if (!words) return;
    const to = rooms.find(room => room.id === target);
    setSent([{id: \`s\${nextId.current++}\`, text: words, to: to?.name ?? 'All rooms', at: \`\${clock(left)} left\`}, ...sent]);
    setNotes(Object.fromEntries((to ? [to] : rooms).map(room => [room.id, words])));
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNotes({}), 6000);
    setMessage('');
  };

  // ---- parts ----
  const lobby = (
    <section aria-label="Main room" {...stylex.props(s.lobby, over === 'main' && s.lobbyOver)} {...dropOn('main')}>
      <div {...stylex.props(s.headRow)} style={{paddingInline: 8}}>
        <h2 {...stylex.props(s.h2)}>Main room</h2>
        <span {...stylex.props(s.sub)}>{waiting.length + (hostIn ? 0 : 1)}</span>
      </div>
      {waiting.length > 5 && (
        <TextInput label="Find someone" isLabelHidden placeholder="Find someone" startIcon={SearchIcon} hasClear value={search} onChange={setSearch} />
      )}
      <div {...stylex.props(s.waiting)}>
        {!hostIn && (
          <div {...stylex.props(s.hostRow)}>
            <Face name={HOST} tone="purple" size={32} />
            <span {...stylex.props(s.clip)}>Priya, host</span>
          </div>
        )}
        {found.map(id => {
          const isOn = selected.includes(id);
          return (
            <button key={id} type="button" draggable aria-pressed={isOn} onDragStart={event => dragStart(event, id)} onClick={() => toggle(id)} {...stylex.props(s.person, isOn && s.personOn)}>
              <Face name={nameOf(id)} tone={PEOPLE[id][1]} size={32} />
              <span {...stylex.props(s.clip)}>{nameOf(id)}</span>
              {isOn && <Icon icon={CheckIcon} size="sm" color="accent" />}
            </button>
          );
        })}
      </div>
      {waiting.length === 0 && <p {...stylex.props(s.hint)}>Everyone has a seat. Drop someone here to bring them back.</p>}
      {waiting.length > 0 && found.length === 0 && <p {...stylex.props(s.hint)}>No one here is called “{search.trim()}”.</p>}
      <div {...stylex.props(s.lobbyActions)}>
        <Button label="Seat all" variant="secondary" isDisabled={waiting.length === 0} onClick={placeAll} />
        <Button label="Shuffle" variant="ghost" icon={<Icon icon={ShuffleIcon} size="sm" color="inherit" />} onClick={shuffle} />
      </div>
    </section>
  );

  const seatAt = (room: Room, index: number) => {
    const id = room.people[index];
    if (!id) {
      return (
        <span key={index} aria-hidden {...stylex.props(s.free)}>
          <span {...stylex.props(s.freeDot)} />
          <span {...stylex.props(s.freeText)}>Free</span>
        </span>
      );
    }
    const isOn = selected.includes(id);
    return (
      <button
        key={index}
        type="button"
        draggable
        aria-pressed={isOn}
        aria-label={\`\${nameOf(id)}, \${room.name}\`}
        title={nameOf(id)}
        onDragStart={event => dragStart(event, id)}
        onClick={() => toggle(id)}
        {...stylex.props(s.seat, isOn && s.seatOn)}>
        <Face name={nameOf(id)} tone={PEOPLE[id][1]} size={40} isSpeaking={isLive && room.speaker === id} isSelected={isOn} isAsking={room.asked === id} />
        <span {...stylex.props(s.seatName)}>{firstName(id)}</span>
      </button>
    );
  };

  const floor = (
    <div {...stylex.props(s.rooms)}>
      {rooms.map(room => {
        const isHere = hostIn === room.id;
        const isAsking = isLive && room.asked !== undefined;
        const note = notes[room.id];
        const canSeat = selected.length > 0 && !selected.every(id => room.people.includes(id));
        const hasSpace = spaceFor(room, selected);
        const state = isAsking
          ? \`\${firstName(room.asked as PersonId)} asked for help\`
          : isHere
            ? 'You are here'
            : room.people.length === 0
              ? 'Empty'
              : !isLive
                ? \`\${room.people.length} of \${SEATS} seats\`
                : room.speaker
                  ? \`\${firstName(room.speaker)} is speaking\`
                  : (room.quiet ?? 'Settling in');
        return (
          <article
            key={room.id}
            aria-label={room.name}
            {...stylex.props(s.room, isAsking && s.roomHelp, isHere && s.roomHere, over === room.id && s.roomOver)}
            {...dropOn(room.id)}>
            <div {...stylex.props(s.roomHead)}>
              {renaming?.id === room.id ? (
                <TextInput
                  label="Room name"
                  isLabelHidden
                  hasAutoFocus
                  value={renaming.name}
                  onChange={name => setRenaming({id: room.id, name})}
                  onEnter={() => {
                    setRooms(rooms.map(entry => (entry.id === room.id ? {...entry, name: renaming.name.trim() || entry.name} : entry)));
                    setRenaming(null);
                  }}
                />
              ) : (
                <div style={{minWidth: 0}}>
                  <h3 {...stylex.props(s.roomName, s.clip)}>{room.name}</h3>
                  <div {...stylex.props(s.state, isAsking && s.stateHelp)}>{state}</div>
                </div>
              )}
              {canSeat ? (
                <Button
                  label={!hasSpace ? 'No space' : selected.length === 1 ? 'Seat here' : \`Seat \${selected.length} here\`}
                  size="sm"
                  variant="primary"
                  isDisabled={!hasSpace}
                  onClick={() => seat(selected, room.id)}
                />
              ) : (
                isLive && (
                  <Button label={isHere ? 'Leave' : 'Join'} size="sm" variant={isAsking ? 'primary' : 'secondary'} onClick={() => join(isHere ? null : room.id)} />
                )
              )}
              <MoreMenu
                size="sm"
                label={\`More for \${room.name}\`}
                items={[
                  {
                    label: 'Message this room',
                    onClick: () => {
                      setTarget(room.id);
                      setTab('messages');
                    },
                  },
                  {label: 'Rename', onClick: () => setRenaming({id: room.id, name: room.name})},
                  {label: 'Send everyone to the main room', isDisabled: room.people.length === 0, onClick: () => seat(room.people, null)},
                  {type: 'divider'},
                  {label: 'Remove room', variant: 'destructive', onClick: () => removeRoom(room.id)},
                ]}
              />
            </div>
            <div {...stylex.props(s.table)}>
              <div {...stylex.props(s.side)}>{[0, 2, 4].map(index => seatAt(room, index))}</div>
              <div
                aria-live="polite"
                {...stylex.props(s.top, note !== undefined && s.topNote)}
                style={note ? undefined : {backgroundColor: \`var(--color-background-\${room.tone})\`, color: \`var(--color-text-\${room.tone})\`}}>
                {note ? (
                  <span {...stylex.props(s.noteRow)}>
                    <Icon icon={MegaphoneIcon} size="sm" color="inherit" />
                    {note}
                  </span>
                ) : (
                  room.topic
                )}
              </div>
              <div {...stylex.props(s.side)}>{[1, 3, 5].map(index => seatAt(room, index))}</div>
            </div>
          </article>
        );
      })}
      {rooms.length < 8 && (
        <button type="button" onClick={addRoom} {...stylex.props(s.add)}>
          <Icon icon={PlusIcon} size="md" color="inherit" />
          Add a room
        </button>
      )}
    </div>
  );

  const side = (
    <div {...stylex.props(s.side2)}>
      <section aria-label="Clock" {...stylex.props(s.dialBox)}>
        <Dial left={left} total={phase === 'closing' ? CALL_BACK : total} phase={phase} />
        {phase === 'closing' ? (
          <div {...stylex.props(s.dialRow)}>
            <Button label="Give them 5 more minutes" variant="secondary" onClick={() => {
              setPhase('open');
              setLeft(5 * 60);
            }} />
          </div>
        ) : (
          <div {...stylex.props(s.dialRow)}>
            <IconButton label="One minute less" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => addTime(-60)} />
            <IconButton label="One minute more" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => addTime(60)} />
            <Button label="+5 min" variant="secondary" onClick={() => addTime(300)} />
          </div>
        )}
        <div {...stylex.props(s.options)}>
          <Switch label="Call everyone back at zero" size="sm" labelPosition="start" labelSpacing="spread" value={callsBack} onChange={setCallsBack} />
        </div>
      </section>

      <section aria-label="Messages" {...stylex.props(s.compose)}>
        <h2 {...stylex.props(s.h2)}>Message the rooms</h2>
        <TextArea
          label="Message"
          isLabelHidden
          rows={2}
          placeholder="It appears on their table"
          value={message}
          isDisabled={!isLive}
          onChange={setMessage}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              send(message);
            }
          }}
        />
        <div {...stylex.props(s.phrases)}>
          {PHRASES.map(phrase => (
            <button key={phrase} type="button" onClick={() => setMessage(phrase)} {...stylex.props(s.phrase)}>
              {phrase}
            </button>
          ))}
        </div>
        <div {...stylex.props(s.sendRow)}>
          <Selector
            label="Send to"
            isLabelHidden
            options={[{value: 'all', label: 'All rooms'}, ...rooms.map(room => ({value: room.id, label: room.name}))]}
            value={target}
            onChange={setTarget}
          />
          <Button label="Send" variant="primary" isDisabled={!message.trim() || !isLive} onClick={() => send(message)} />
        </div>
        <ul aria-label="Sent" {...stylex.props(s.log)}>
          {sent.map(entry => (
            <li key={entry.id} {...stylex.props(s.logRow)}>
              <div>{entry.text}</div>
              <div {...stylex.props(s.sub)}>
                {entry.to}, {entry.at}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  const isLate = phase === 'closing' || (phase === 'open' && left <= 60);
  let action = <Button label="Close rooms" variant="secondary" onClick={() => {
    setPhase('closing');
    setLeft(CALL_BACK);
  }} />;
  if (phase === 'plan') action = <Button label="Open rooms" variant="primary" isDisabled={seated.length === 0} onClick={start} />;
  if (phase === 'closing') action = <Button label="Close now" variant="primary" onClick={endSession} />;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <RoomsMark />
                <div style={{minWidth: 0}}>
                  <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '22px'}}>
                    Breakout rooms
                  </Heading>
                  <div {...stylex.props(s.sub, s.clip)}>
                    {hasSide ? 'Atlas Q3 sprint review, ' : ''}
                    {phase === 'plan' ? 'not open yet' : \`\${seated.length} of \${PERSON_IDS.length} in rooms\`}
                  </div>
                </div>
              </div>
              {!hasSide ? <span {...stylex.props(s.headClock, isLate && s.headClockLate)}>{clock(left)}</span> : <span />}
              {action}
              {!hasSide && (
                <div {...stylex.props(s.tabs)}>
                  <SegmentedControl label="Show" layout="fill" value={tab} onChange={value => setTab(value as Tab)}>
                    <SegmentedControlItem value="rooms" label={\`Rooms \${rooms.length}\`} />
                    <SegmentedControlItem value="main" label={\`Main room \${waiting.length + (hostIn ? 0 : 1)}\`} />
                    <SegmentedControlItem value="messages" label="Clock" />
                  </SegmentedControl>
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasLobby ? (
            <LayoutPanel hasDivider width={256} padding={3} label="Main room">
              {lobby}
            </LayoutPanel>
          ) : undefined
        }
        end={
          hasSide ? (
            <LayoutPanel hasDivider width={316} padding={4} label="Clock and messages">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.floor)}>
                {hasSide && !hasLobby && lobby}
                {(hasSide || tab === 'rooms') && floor}
                {!hasSide && tab === 'main' && lobby}
                {!hasSide && tab === 'messages' && side}
              </div>
            </div>
          </LayoutContent>
        }
      />
      {selected.length > 0 && (
        <div role="status" {...stylex.props(s.float)}>
          {selected.length === 1 ? nameOf(selected[0]) : \`\${selected.length} people\`}
          {!hasSide && tab !== 'rooms' ? (
            <button type="button" onClick={() => setTab('rooms')} {...stylex.props(s.floatButton)}>
              Pick a table
            </button>
          ) : selected.some(id => seated.includes(id)) ? (
            <button type="button" onClick={() => seat(selected, null)} {...stylex.props(s.floatButton)}>
              To main room
            </button>
          ) : (
            'Pick a table'
          )}
          <button type="button" aria-label="Clear selection" onClick={() => setSelected([])} {...stylex.props(s.floatButton)} style={{paddingInline: 9, display: 'grid', placeItems: 'center'}}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}
`;export{e as default};