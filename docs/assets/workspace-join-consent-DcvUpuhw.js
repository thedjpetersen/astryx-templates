var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Join & Consent: one invitation to a shared workspace, and a plain answer to
 * “what do these people get to see?” before you say yes.
 *
 * Frame: a beach on the left, the decision on the right. Things on the sand
 * stay yours. Things in the water are shared with everyone in Low Tide. Every
 * switch on the right moves its thing across the waterline on the left.
 *
 * Two things are always shared, and say so instead of showing a switch. Memory
 * has three amounts. The people list opens to show who is there and what each
 * of them shares. Join and Not now both lead somewhere, and both can be undone.
 *
 * Responsive contract:
 * - >960px: beach and decision side by side; the decision scrolls.
 * - <=960px: the beach becomes a short strip pinned above, with icons only.
 * - The answer buttons stay at the bottom of the screen at every size.
 *
 * Theme: the beach is day in light and evening in dark.
 *
 * Fixture policy: one fixed invitation, seven people. No clocks or network.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {
  BrainIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  HistoryIcon,
  ImageIcon,
  MessageCircleIcon,
  UserIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type ThingId = 'name' | 'chats' | 'memory' | 'before' | 'photos' | 'calendar';
type Memory = 'none' | 'work' | 'all';

const THINGS: {
  id: ThingId;
  name: string;
  icon: typeof UserIcon;
  x: number;
  sand: number;
  water: number;
}[] = [
  {id: 'name', name: 'Your name and photo', icon: UserIcon, x: 8, sand: 13, water: 62},
  {id: 'chats', name: 'New chats', icon: MessageCircleIcon, x: 58, sand: 15, water: 59},
  {id: 'memory', name: 'Memory', icon: BrainIcon, x: 12, sand: 23, water: 74},
  {id: 'before', name: 'Old chats', icon: HistoryIcon, x: 54, sand: 25, water: 71},
  {id: 'photos', name: 'Shore photos', icon: ImageIcon, x: 14, sand: 33, water: 86},
  {id: 'calendar', name: 'Calendar', icon: CalendarIcon, x: 60, sand: 35, water: 83},
];

const PEOPLE: {name: string; role: string; shares: string; color: string}[] = [
  {
    name: 'Ren Okafor',
    role: 'Runs it',
    shares: 'Shares almost everything',
    color: '#B4472F',
  },
  {name: 'Ada Lind', role: '', shares: 'Shares chats and a calendar', color: '#2C6E9B'},
  {name: 'Jun Park', role: '', shares: 'Shares chats and 1 folder', color: '#6A4C93'},
  {name: 'Sofia Reyes', role: '', shares: 'Shares chats', color: '#8A6D1B'},
  {name: 'Tobi Mars', role: '', shares: 'Shares chats and memory', color: '#2E7D5B'},
  {name: 'Wen Li', role: '', shares: 'Shares chats', color: '#A23B72'},
  {name: 'Ivo Horak', role: 'Guest until August', shares: 'Shares chats', color: '#4A5568'},
];

const ACCOUNTS = [
  {name: 'Maya Chen', mail: 'maya@fieldnotes.example'},
  {name: 'Maya Chen', mail: 'maya.chen@home.example'},
];

const QUESTIONS = [
  {
    ask: 'What did the group find last weekend?',
    from: 'Ada’s notes from Sunday are the newest.',
    answer:
      'Eleven species on Sunday, says Ada. The first ochre star since May was under the north rocks.',
  },
  {
    ask: 'When is the next low tide?',
    from: 'From the group’s tide tables.',
    answer: 'Tomorrow at 6:42 AM, 0.2 feet. Ren and Tobi are already going.',
  },
];

const MEMORY_TEXT: Record<Memory, string> = {
  none: 'The assistant meets you as a stranger there.',
  work: 'Tides, species and how you like your notes. Nothing personal.',
  all: 'Everything it knows about you, including home and health.',
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 960px)';
const CALM = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0D6476, #7FD3DF)',
  '--color-text-accent': 'light-dark(#0D6476, #7FD3DF)',
  '--color-icon-accent': 'light-dark(#0D6476, #7FD3DF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06262E)',
  '--color-accent-muted': 'light-dark(#0D647618, #7FD3DF22)',
  '--color-background-body': 'light-dark(#FFFFFF, #121618)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121618)',
  '--color-text-primary': 'light-dark(#14242A, #E9EFF1)',
  '--color-text-secondary': 'light-dark(#56676E, #A3B1B7)',
  '--color-border': 'light-dark(#E3E9EB, #283034)',
  '--color-border-emphasized': 'light-dark(#C3CED2, #465157)',
  '--color-background-gray': 'light-dark(#BFCACE, #4C585E)',
  '--lt-sand': 'light-dark(#F2DFB8, #4A3F30)',
  '--lt-sand-wet': 'light-dark(#DFC493, #3A3126)',
  '--lt-sand-mark': 'light-dark(#D9BE8C, #5C4F3D)',
  '--lt-sea-1': 'light-dark(#2C8C9D, #17596A)',
  '--lt-sea-2': 'light-dark(#1B7386, #0F4353)',
  '--lt-sea-3': 'light-dark(#0F5F74, #0A2F3C)',
  '--lt-foam': 'light-dark(#FFFFFF, #B9DCE2)',
  '--lt-sand-ink': 'light-dark(#4E3B17, #F0DFC0)',
  '--lt-chip': 'light-dark(#FFFFFF, #EEF4F5)',
  '--lt-warn': 'light-dark(#8A4B08, #F2BF7A)',
} as CSSProperties;

const bob = stylex.keyframes({
  '0%': {transform: 'translateY(-3px) rotate(-0.8deg)'},
  '100%': {transform: 'translateY(3px) rotate(0.8deg)'},
});

const drift = stylex.keyframes({
  '0%': {transform: 'translateX(-24px)'},
  '100%': {transform: 'translateX(24px)'},
});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 44fr) minmax(0, 56fr)', [NARROW]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [NARROW]: '216px minmax(0, 1fr)'},
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },

  // ---- beach ----
  beach: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--lt-sand)'},
  view: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  pebbles: {display: {default: 'block', [NARROW]: 'none'}},
  waves: {
    animationName: {default: drift, [CALM]: 'none'},
    animationDuration: '7s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
  },
  zone: {
    position: 'absolute',
    insetInlineStart: {default: 40, [NARROW]: 16},
    margin: 0,
    fontSize: {default: 20, [NARROW]: 14},
    lineHeight: {default: '28px', [NARROW]: '18px'},
    fontWeight: 650,
    letterSpacing: '-0.01em',
  },
  zoneSand: {insetBlockStart: {default: 36, [NARROW]: 12}, color: 'var(--lt-sand-ink)'},
  zoneSea: {insetBlockStart: {default: '51%', [NARROW]: '54%'}, color: '#FFFFFF'},
  place: (x: number, y: number) => ({
    insetInlineStart: {default: \`\${x}%\`, [NARROW]: 'auto'},
    insetBlockStart: {default: \`\${y}%\`, [NARROW]: 'auto'},
  }),
  thing: {
    position: {default: 'absolute', [NARROW]: 'relative'},
    transitionProperty: 'inset-block-start, transform',
    transitionDuration: {default: '700ms', [CALM]: '1ms'},
    transitionTimingFunction: 'cubic-bezier(.3, 1.25, .5, 1)',
  },
  /** On a narrow beach the things stand in a row and only move up or down. */
  thingSand: {transform: {default: 'none', [NARROW]: 'translateY(-110px)'}},
  things: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    position: 'absolute',
    inset: {default: 0, [NARROW]: 'auto 16px 16px'},
    display: {default: 'block', [NARROW]: 'flex'},
    justifyContent: 'space-between',
  },
  chip: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 44,
    minWidth: 44,
    boxSizing: 'border-box',
    paddingInline: {default: 16, [NARROW]: 0},
    borderRadius: 22,
    backgroundColor: 'var(--lt-chip)',
    color: '#14242A',
    boxShadow: '0 3px 10px #00000026',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  floating: {
    animationName: {default: bob, [CALM]: 'none'},
    animationDuration: '2.6s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
  },
  late: (ms: number) => ({animationDelay: \`-\${ms}ms\`}),
  chipText: {display: {default: 'inline', [NARROW]: 'none'}},

  // ---- decision ----
  side: {display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  column: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 640,
    marginInline: 'auto',
    paddingInline: {default: 40, [NARROW]: 16},
    paddingTop: {default: 20, [NARROW]: 12},
    paddingBottom: 32,
  },
  account: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginInlineEnd: -10,
    marginBottom: {default: 12, [NARROW]: 0},
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [NARROW]: 26},
    lineHeight: 1.18,
    fontWeight: 700,
    letterSpacing: '-0.025em',
  },
  lead: {margin: 0, marginTop: 8, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},
  h2: {margin: 0, marginTop: 32, fontSize: 17, lineHeight: '24px', fontWeight: 650},

  // ---- people ----
  who: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 52,
    marginTop: 14,
    padding: 0,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  whoText: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontWeight: 600,
    textDecorationLine: {default: 'none', ':hover': {default: 'none', [HOVER]: 'underline'}},
    textUnderlineOffset: 3,
  },
  flip: {display: 'inline-flex', transitionProperty: 'transform', transitionDuration: '160ms'},
  flipped: {transform: 'rotate(180deg)'},
  faces: {display: 'flex', paddingInlineStart: 8},
  face: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 36,
    height: 36,
    boxSizing: 'border-box',
    borderRadius: 99,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-body)',
    backgroundColor: color,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 650,
  }),
  stacked: {marginInlineStart: -8},
  people: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'},
    gap: '4px 20px',
    margin: 0,
    marginTop: 4,
    padding: 0,
    listStyle: 'none',
  },
  person: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'center',
    paddingBlock: 6,
  },
  small: {fontSize: 14, lineHeight: '20px'},
  block: {display: 'block'},
  strong: {fontWeight: 600},

  // ---- what you share ----
  rows: {margin: 0, marginTop: 4, padding: 0, listStyle: 'none'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    paddingBlock: 13,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rowWrap: {flexWrap: 'wrap', rowGap: 10},
  rowText: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  always: {flexShrink: 0, color: 'var(--color-text-secondary)', fontSize: 14},
  careful: {color: 'var(--lt-warn)'},

  can: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr)',
    gap: '8px 10px',
    alignItems: 'start',
    marginTop: 10,
  },
  canIcon: {display: 'grid', placeItems: 'center', height: 22},

  // ---- answer ----
  foot: {
    flexShrink: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  footIn: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px 12px',
    boxSizing: 'border-box',
    maxWidth: 640,
    marginInline: 'auto',
    paddingInline: {default: 40, [NARROW]: 16},
    paddingBlock: {default: 16, [NARROW]: 12},
  },
  footText: {flexGrow: 1, flexBasis: 200, minWidth: 0},
  answers: {display: 'flex', gap: 8, marginInlineStart: 'auto'},

  // ---- after ----
  after: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: {default: 'center', [NARROW]: 'flex-start'},
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 640,
    minHeight: '100%',
    marginInline: 'auto',
    paddingInline: {default: 40, [NARROW]: 16},
    paddingBlock: 32,
    outline: 'none',
  },
  afterButtons: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 28},
});

// ============= PIECES =============

function Beach({
  isShared,
  memory,
  hasLeft,
}: {
  isShared: Record<ThingId, boolean>;
  memory: Memory;
  /** The invitation was turned down, so nothing is in the water. */
  hasLeft: boolean;
}) {
  return (
    <section aria-label="What stays yours and what is shared" {...stylex.props(s.beach)}>
      <svg
        viewBox="0 0 640 900"
        preserveAspectRatio="none"
        aria-hidden="true"
        {...stylex.props(s.view)}>
        <path
          d="M-60 410C80 372 190 442 330 414S560 372 700 420V470H-60Z"
          style={{fill: 'var(--lt-sand-wet)'}}
        />
        <g {...stylex.props(s.waves)}>
          <path
            d="M-60 440C80 402 190 472 330 444S560 402 700 450V900H-60Z"
            style={{fill: 'var(--lt-foam)'}}
          />
          <path
            d="M-60 452C80 414 190 484 330 456S560 414 700 462V900H-60Z"
            style={{fill: 'var(--lt-sea-1)'}}
          />
        </g>
        <path
          d="M-60 600C90 566 230 636 380 604S600 570 700 606V900H-60Z"
          style={{fill: 'var(--lt-sea-2)'}}
        />
        <path
          d="M-60 768C110 736 240 796 400 768S600 742 700 774V900H-60Z"
          style={{fill: 'var(--lt-sea-3)'}}
        />
      </svg>
      <svg
        viewBox="0 0 640 900"
        preserveAspectRatio="xMidYMin slice"
        aria-hidden="true"
        {...stylex.props(s.view, s.pebbles)}>
        <g style={{fill: 'var(--lt-sand-mark)'}}>
          <path d="M560 62l7 17 18 2-13 13 4 18-16-9-16 9 4-18-13-13 18-2z" />
          <ellipse cx="70" cy="338" rx="7" ry="4" />
          <ellipse cx="94" cy="350" rx="4" ry="3" />
          <ellipse cx="478" cy="352" rx="8" ry="5" />
          <ellipse cx="330" cy="96" rx="5" ry="3" />
          <ellipse cx="346" cy="104" rx="3" ry="2" />
        </g>
      </svg>
      <h2 {...stylex.props(s.zone, s.zoneSand)}>Only you</h2>
      <h2 {...stylex.props(s.zone, s.zoneSea)}>Everyone in Low Tide</h2>
      <ul {...stylex.props(s.things)}>
        {THINGS.map((thing, at) => {
          const isIn = isShared[thing.id] && !hasLeft;
          const y = isIn ? thing.water : thing.sand;
          const name =
            thing.id === 'memory' && isIn && memory === 'work' ? 'Field work memory' : thing.name;
          return (
            <li
              key={thing.id}
              {...stylex.props(s.thing, s.place(thing.x, y), !isIn && s.thingSand)}>
              <span
                title={name}
                {...stylex.props(s.chip, isIn && s.floating, isIn && s.late(at * 430))}>
                <Icon
                  icon={thing.icon}
                  size="sm"
                  color="inherit"
                  label={\`\${name}, \${isIn ? 'shared' : 'yours'}\`}
                />
                <span aria-hidden="true" {...stylex.props(s.chipText)}>
                  {name}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Face({
  name,
  color,
  isStacked = false,
}: {
  name: string;
  color: string;
  isStacked?: boolean;
}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.face(color), isStacked && s.stacked)}>
      {name[0]}
    </span>
  );
}

function People() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        {...stylex.props(s.who)}>
        {!isOpen && (
          <span {...stylex.props(s.faces)}>
            {PEOPLE.map(person => (
              <Face key={person.name} name={person.name} color={person.color} isStacked />
            ))}
          </span>
        )}
        <span {...stylex.props(s.whoText)}>
          7 people
          <span {...stylex.props(s.flip, isOpen && s.flipped)}>
            <Icon icon={ChevronDownIcon} size="sm" />
          </span>
        </span>
      </button>
      {isOpen && (
        <ul {...stylex.props(s.people)}>
          {PEOPLE.map(person => (
            <li key={person.name} {...stylex.props(s.person)}>
              <Face name={person.name} color={person.color} />
              <span>
                <span {...stylex.props(s.block)}>
                  <span {...stylex.props(s.strong)}>{person.name}</span>
                  {person.role !== '' && (
                    <span {...stylex.props(s.quiet)}>, {person.role.toLowerCase()}</span>
                  )}
                </span>
                <span {...stylex.props(s.block, s.small, s.quiet)}>{person.shares}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Row({
  name,
  note,
  isCareful = false,
  isWide = false,
  children,
}: {
  name: string;
  note: string;
  isCareful?: boolean;
  /** The control is wide, so it drops to its own line when space is short. */
  isWide?: boolean;
  children: ReactNode;
}) {
  return (
    <li {...stylex.props(s.row, isWide && s.rowWrap)}>
      <div {...stylex.props(s.rowText)}>
        <div {...stylex.props(s.strong)}>{name}</div>
        <div {...stylex.props(s.small, s.quiet, isCareful && s.careful)}>{note}</div>
      </div>
      {children}
    </li>
  );
}

function Can({isAllowed, children}: {isAllowed: boolean; children: ReactNode}) {
  return (
    <>
      <span {...stylex.props(s.canIcon)}>
        <Icon
          icon={isAllowed ? CheckIcon : XIcon}
          size="sm"
          color={isAllowed ? 'accent' : 'secondary'}
          label={isAllowed ? 'Can' : 'Cannot'}
        />
      </span>
      <span>{children}</span>
    </>
  );
}

// ============= PAGE =============

type Answer = 'open' | 'joined' | 'declined';

export default function WorkspaceJoinConsent() {
  const [memory, setMemory] = useState<Memory>('work');
  const [isOn, setIsOn] = useState({before: false, photos: true, calendar: false});
  const [answer, setAnswer] = useState<Answer>('open');
  const [asked, setAsked] = useState<string[]>([]);
  const [account, setAccount] = useState(ACCOUNTS[0]);

  const isShared: Record<ThingId, boolean> = {
    name: true,
    chats: true,
    memory: memory !== 'none',
    before: isOn.before,
    photos: isOn.photos,
    calendar: isOn.calendar,
  };
  const count = Object.values(isShared).filter(Boolean).length;
  const shared = [
    'your name',
    'the chats you start there',
    memory === 'work' && 'your field work memory',
    memory === 'all' && 'all of your memory',
    isOn.before && 'your old chats',
    isOn.photos && 'the Shore photos folder',
    isOn.calendar && 'when you are busy',
  ].filter((item): item is string => typeof item === 'string');
  const list = \`\${shared.slice(0, -1).join(', ')} and \${shared[shared.length - 1]}\`;

  return (
    <main style={brandVars} {...stylex.props(s.page)}>
      <Beach isShared={isShared} memory={memory} hasLeft={answer === 'declined'} />

      {answer === 'open' && (
        <div {...stylex.props(s.side)}>
          <div {...stylex.props(s.scroll)}>
            <div {...stylex.props(s.column)}>
              <div {...stylex.props(s.account)}>
                <DropdownMenu
                  alignment="end"
                  button={{label: account.mail, variant: 'ghost', size: 'sm'}}
                  items={ACCOUNTS.map(item => ({
                    label: item.mail,
                    icon: item === account ? <Icon icon={CheckIcon} size="sm" /> : undefined,
                    onClick: () => setAccount(item),
                  }))}
                />
              </div>
              <h1 {...stylex.props(s.h1)}>Join Low Tide?</h1>
              <p {...stylex.props(s.lead)}>
                Ren Okafor invited you. Low Tide counts what lives on the shore near Port Ansel, and
                keeps one assistant for everybody.
              </p>
              <People />

              <h2 {...stylex.props(s.h2)}>What you share</h2>
              <ul {...stylex.props(s.rows)}>
                <Row name="Your name and photo" note="So people know who is talking.">
                  <span {...stylex.props(s.always)}>Always</span>
                </Row>
                <Row name="Chats you start in Low Tide" note="Anyone there can read and join them.">
                  <span {...stylex.props(s.always)}>Always</span>
                </Row>
                <Row
                  isWide
                  name="What the assistant remembers"
                  note={MEMORY_TEXT[memory]}
                  isCareful={memory === 'all'}>
                  <SegmentedControl
                    label="How much memory to share"
                    size="sm"
                    value={memory}
                    onChange={value => setMemory(value as Memory)}>
                    <SegmentedControlItem value="none" label="Nothing" />
                    <SegmentedControlItem value="work" label="Field work" />
                    <SegmentedControlItem value="all" label="All" />
                  </SegmentedControl>
                </Row>
                <Row
                  name="Chats from before today"
                  note={
                    isOn.before
                      ? 'All 212 of them, from every topic.'
                      : 'Your 212 old chats stay private.'
                  }
                  isCareful={isOn.before}>
                  <Switch
                    label="Share chats from before today"
                    isLabelHidden
                    value={isOn.before}
                    onChange={before => setIsOn({...isOn, before})}
                  />
                </Row>
                <Row
                  name="Shore photos"
                  note="One folder in your Drive. They can look, not change.">
                  <Switch
                    label="Share the Shore photos folder"
                    isLabelHidden
                    value={isOn.photos}
                    onChange={photos => setIsOn({...isOn, photos})}
                  />
                </Row>
                <Row name="Calendar" note="Only when you are busy, never with whom.">
                  <Switch
                    label="Share when you are busy"
                    isLabelHidden
                    value={isOn.calendar}
                    onChange={calendar => setIsOn({...isOn, calendar})}
                  />
                </Row>
              </ul>

              <h2 {...stylex.props(s.h2)}>What the assistant can do there</h2>
              <div {...stylex.props(s.can)}>
                <Can isAllowed>Read what people share, and answer from it</Can>
                <Can isAllowed>Add sightings to the group’s map</Can>
                <Can isAllowed>Use the group’s tide tables and species guide</Can>
                <Can isAllowed={false}>Send anything in your name</Can>
                <Can isAllowed={false}>Bring other people’s chats into your own</Can>
              </div>
            </div>
          </div>
          <footer {...stylex.props(s.foot)}>
            <div {...stylex.props(s.footIn)}>
              <span aria-live="polite" {...stylex.props(s.footText, s.small)}>
                You share {count} things. Change it any time.
              </span>
              <div {...stylex.props(s.answers)}>
                <Button
                  label="Not now"
                  size="lg"
                  variant="ghost"
                  onClick={() => setAnswer('declined')}
                />
                <Button
                  label="Join Low Tide"
                  size="lg"
                  variant="primary"
                  onClick={() => setAnswer('joined')}
                />
              </div>
            </div>
          </footer>
        </div>
      )}

      {answer === 'joined' && (
        <div {...stylex.props(s.scroll)}>
          <div role="status" {...stylex.props(s.after)}>
            <h1 {...stylex.props(s.h1)}>You’re in, Maya</h1>
            <p {...stylex.props(s.lead)}>
              Low Tide can see {list}. Everything else stayed on the sand.
            </p>
            <h2 {...stylex.props(s.h2)}>Good first questions</h2>
            <ul {...stylex.props(s.rows)}>
              {QUESTIONS.map(item => (
                <Row
                  key={item.ask}
                  name={item.ask}
                  note={asked.includes(item.ask) ? item.answer : item.from}
                  isWide>
                  {!asked.includes(item.ask) && (
                    <Button
                      label="Ask"
                      variant="secondary"
                      onClick={() => setAsked([...asked, item.ask])}
                    />
                  )}
                </Row>
              ))}
            </ul>
            <div {...stylex.props(s.afterButtons)}>
              <Button
                label="Change what I share"
                size="lg"
                variant="secondary"
                onClick={() => setAnswer('open')}
              />
              <Button
                label="Leave"
                size="lg"
                variant="ghost"
                onClick={() => setAnswer('declined')}
              />
            </div>
          </div>
        </div>
      )}

      {answer === 'declined' && (
        <div {...stylex.props(s.scroll)}>
          <div role="status" {...stylex.props(s.after)}>
            <h1 {...stylex.props(s.h1)}>Nothing is shared</h1>
            <p {...stylex.props(s.lead)}>
              You are not in Low Tide, and nobody there can see anything of yours. Ren is not told.
              The invitation works until August 31.
            </p>
            <div {...stylex.props(s.afterButtons)}>
              <Button
                label="Look at it again"
                size="lg"
                variant="primary"
                onClick={() => setAnswer('open')}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
`;export{e as default};