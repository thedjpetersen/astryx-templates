var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Terminal Kanban: every agent session on one project, as a full-screen
 * terminal app you drive from the keyboard.
 *
 * Frame: a painted desktop that follows the scheme, with one terminal window on
 * it. Inside: a status line, four boxed lanes, a detail box, and a key line.
 *
 * Keys: arrows, WASD or HJKL move. 1-4 jump to a lane. [ and ] move the session
 * between lanes. Enter opens it, / searches, C starts one, X finishes one, Esc
 * goes back. Answering a session that waits for you puts it back to work.
 *
 * Responsive contract:
 * - >1080px: four lanes and the detail box side by side.
 * - 721-1080px: lanes in a 2x2 grid with the detail box under them.
 * - <=720px: lanes stack in one scroll, the detail box goes away, and a tap
 *   opens the session. Rows grow to touch size.
 *
 * Theme: the desktop follows the scheme. The terminal is dark in both.
 *
 * Fixture policy: fixed sessions, times and answers. No clocks or randomness;
 * only the spinner moves, and it stops for reduced motion.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {useMediaQuery} from '@astryxdesign/core/hooks';

// ============= FIXTURES =============

type LaneId = 'queued' | 'working' | 'waiting' | 'done';
type SubState = 'run' | 'ok' | 'wait' | 'fail';

interface Sub {
  name: string;
  state: SubState;
  note: string;
}

interface Line {
  who: 'you' | 'agent' | 'tool';
  text: string;
}

interface Session {
  id: string;
  title: string;
  lane: LaneId;
  age: string;
  model: string;
  branch: string;
  add: number;
  del: number;
  /** Percent of the context window used. */
  context: number;
  subs: Sub[];
  log: Line[];
  /** Answers the session offers while it waits. */
  choices?: string[];
}

const LANES: {id: LaneId; name: string; empty: string}[] = [
  {id: 'queued', name: 'Queued', empty: 'nothing queued'},
  {id: 'working', name: 'Working', empty: 'nobody is working'},
  {id: 'waiting', name: 'Needs you', empty: 'nothing needs you'},
  {id: 'done', name: 'Done', empty: 'nothing finished yet'},
];

const SESSIONS: Session[] = [
  {
    id: 'servings',
    title: 'Scale a recipe by servings',
    lane: 'working',
    age: '4m',
    model: 'marten-1-max',
    branch: 'servings',
    add: 212,
    del: 38,
    context: 46,
    subs: [
      {name: 'rounding', state: 'ok', note: '18 tests pass'},
      {name: 'recipe page', state: 'run', note: 'editing Stepper.tsx'},
      {name: 'translations', state: 'wait', note: 'after recipe page'},
    ],
    log: [
      {who: 'you', text: 'Let people change the servings and have the amounts follow.'},
      {
        who: 'agent',
        text: 'Three parts: rounding, the stepper on the page, and the strings. I gave each one its own agent.',
      },
      {who: 'tool', text: 'test rounding.test.ts  18 passed'},
      {
        who: 'agent',
        text: 'Rounding is done. 1.33 eggs now reads as 1 egg plus a yolk, and half a teaspoon stays half a teaspoon.',
      },
    ],
  },
  {
    id: 'offline',
    title: 'Keep the shopping list offline',
    lane: 'working',
    age: '11m',
    model: 'marten-1',
    branch: 'offline-list',
    add: 97,
    del: 12,
    context: 31,
    subs: [
      {name: 'storage', state: 'run', note: 'writing the queue'},
      {name: 'old phones', state: 'run', note: 'testing on iOS 16'},
    ],
    log: [
      {who: 'you', text: 'The list goes blank in the supermarket basement. Fix that.'},
      {
        who: 'agent',
        text: 'The list loads from the server every time. I am saving it on the phone and sending ticks later.',
      },
      {who: 'tool', text: 'edit src/list/store.ts  +64 -9'},
    ],
  },
  {
    id: 'timer',
    title: 'Timer stops on the lock screen',
    lane: 'working',
    age: '26m',
    model: 'marten-1',
    branch: 'timer-lock',
    add: 8,
    del: 3,
    context: 12,
    subs: [],
    log: [
      {who: 'you', text: 'Two people burned their garlic because the timer froze.'},
      {
        who: 'agent',
        text: 'It counts ticks, and the phone stops the ticks when it locks. I am switching it to compare the time instead.',
      },
    ],
  },
  {
    id: 'slow',
    title: 'Find out why search is slow',
    lane: 'working',
    age: '31m',
    model: 'marten-1-max',
    branch: 'fast-search',
    add: 0,
    del: 0,
    context: 54,
    subs: [
      {name: 'database', state: 'run', note: 'reading the plan'},
      {name: 'network', state: 'ok', note: 'not the cause'},
      {name: 'phone', state: 'ok', note: 'not the cause'},
      {name: 'photos', state: 'fail', note: 'no access'},
    ],
    log: [
      {who: 'you', text: 'Typing “chicken” takes three seconds. Do not change anything yet.'},
      {
        who: 'agent',
        text: 'It is not the network or the phone. I am down to the database, which reads all 58,000 recipes for every letter typed.',
      },
    ],
  },
  {
    id: 'duplicates',
    title: 'Merge duplicate ingredients',
    lane: 'waiting',
    age: '38m',
    model: 'marten-1-max',
    branch: 'one-onion',
    add: 146,
    del: 201,
    context: 68,
    subs: [
      {name: 'find pairs', state: 'ok', note: '412 found'},
      {name: 'merge', state: 'wait', note: 'needs your answer'},
    ],
    log: [
      {who: 'you', text: 'We have “onion”, “onions” and “yellow onion”. Clean it up.'},
      {who: 'tool', text: 'query ingredients  412 likely pairs'},
      {
        who: 'agent',
        text: '390 are plain spelling and safe to merge. The other 22 may be different things, like “corn flour” and “cornflour”. Should I leave those alone?',
      },
    ],
    choices: ['Merge 390, leave the 22', 'Show me the 22 first', 'Merge all 412'],
  },
  {
    id: 'driver',
    title: 'Update the database driver',
    lane: 'waiting',
    age: '1h',
    model: 'marten-1',
    branch: 'driver-9',
    add: 19,
    del: 24,
    context: 22,
    subs: [],
    log: [
      {who: 'you', text: 'Move us to version 9 of the driver.'},
      {who: 'tool', text: 'test  641 passed'},
      {
        who: 'agent',
        text: 'Tests pass. To be sure, I would like to run it against a copy of the real data. That takes the staging site down for about 2 minutes.',
      },
    ],
    choices: ['Go ahead', 'Wait until 6 PM'],
  },
  {
    id: 'photos',
    title: 'Import a recipe from a photo',
    lane: 'queued',
    age: '2h',
    model: 'marten-1-max',
    branch: 'none yet',
    add: 0,
    del: 0,
    context: 0,
    subs: [],
    log: [
      {
        who: 'you',
        text: 'Take a picture of a cookbook page, get a recipe. Start with printed English.',
      },
    ],
  },
  {
    id: 'cups',
    title: 'Switch between cups and grams',
    lane: 'queued',
    age: '3h',
    model: 'marten-1',
    branch: 'none yet',
    add: 0,
    del: 0,
    context: 0,
    subs: [],
    log: [{who: 'you', text: 'Start this once servings is in. It needs the same rounding.'}],
  },
  {
    id: 'index',
    title: 'Drop the old search index',
    lane: 'queued',
    age: '1d',
    model: 'marten-1-mini',
    branch: 'none yet',
    add: 0,
    del: 0,
    context: 0,
    subs: [],
    log: [{who: 'you', text: 'Nothing reads it since March. Check, then remove it.'}],
  },
  {
    id: 'allergens',
    title: 'Flag allergens in every recipe',
    lane: 'queued',
    age: '2d',
    model: 'marten-1-max',
    branch: 'none yet',
    add: 0,
    del: 0,
    context: 0,
    subs: [],
    log: [
      {
        who: 'you',
        text: 'Start with nuts, milk, eggs and gluten. Mark it unsure when it is unsure.',
      },
    ],
  },
  {
    id: 'widget',
    title: 'Dinner tonight on the home screen',
    lane: 'queued',
    age: '4d',
    model: 'marten-1',
    branch: 'none yet',
    add: 0,
    del: 0,
    context: 0,
    subs: [],
    log: [{who: 'you', text: 'Small and medium sizes. Show the photo and how long it takes.'}],
  },
  {
    id: 'uploads',
    title: 'Shrink photos before upload',
    lane: 'done',
    age: '5h',
    model: 'marten-1',
    branch: 'small-photos',
    add: 74,
    del: 6,
    context: 39,
    subs: [
      {name: 'resize', state: 'ok', note: '4.1 MB to 380 KB'},
      {name: 'rotation', state: 'ok', note: 'sideways fixed'},
    ],
    log: [
      {who: 'you', text: 'Uploads take forever on a train.'},
      {
        who: 'agent',
        text: 'Photos are now resized on the phone first. A typical one went from 4.1 MB to 380 KB. Merged this morning.',
      },
    ],
  },
  {
    id: 'print',
    title: 'Print a recipe on one page',
    lane: 'done',
    age: '1d',
    model: 'marten-1-mini',
    branch: 'print-page',
    add: 51,
    del: 2,
    context: 17,
    subs: [],
    log: [
      {who: 'you', text: 'Printing gives four pages, and three of them are comments.'},
      {
        who: 'agent',
        text: 'Printing now keeps the photo, ingredients and steps. 9 of the 10 longest recipes fit on one page.',
      },
    ],
  },
  {
    id: 'fahrenheit',
    title: 'Show both oven temperatures',
    lane: 'done',
    age: '1d',
    model: 'marten-1-mini',
    branch: 'oven-temps',
    add: 33,
    del: 4,
    context: 9,
    subs: [],
    log: [
      {who: 'you', text: 'Put Celsius and Fahrenheit next to each other.'},
      {who: 'agent', text: 'Done, rounded to the nearest 5 so nobody sets an oven to 356.'},
    ],
  },
  {
    id: 'links',
    title: 'Fix share links in Safari',
    lane: 'done',
    age: '2d',
    model: 'marten-1',
    branch: 'share-safari',
    add: 6,
    del: 6,
    context: 14,
    subs: [],
    log: [
      {who: 'you', text: 'Shared recipes open a blank page on iPhones.'},
      {who: 'agent', text: 'Safari blocks the popup we used. Links now open in the same tab.'},
    ],
  },
];

const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const SUB_GLYPH: Record<SubState, string> = {run: '●', ok: '✓', wait: '○', fail: '✗'};
const SUB_WORD: Record<SubState, string> = {
  run: 'running',
  ok: 'done',
  wait: 'waiting',
  fail: 'failed',
};

/** On a phone, what needs an answer comes first. */
const PHONE_LANES = [LANES[2], LANES[1], LANES[0], LANES[3]];
const LANE_ORDER: LaneId[] = LANES.map(lane => lane.id);

function matches(session: Session, query: string): boolean {
  const want = query.trim().toLowerCase();
  if (want === '') return true;
  return \`\${session.title} \${session.branch} \${session.model}\`.toLowerCase().includes(want);
}

function contextBar(percent: number): string {
  const full = Math.round(percent / 5);
  return '█'.repeat(full) + '░'.repeat(20 - full);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const MID = '@media (max-width: 1080px)';
const PHONE = '@media (max-width: 720px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--tk-sky-1': 'light-dark(#F6D9B8, #0D1626)',
  '--tk-sky-2': 'light-dark(#F4B9A0, #1D2A44)',
  '--tk-hill-1': 'light-dark(#D98F86, #22314F)',
  '--tk-hill-2': 'light-dark(#A9687A, #1A2742)',
  '--tk-hill-3': 'light-dark(#6B4A68, #121C32)',
} as CSSProperties;

const MONO =
  "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, 'DejaVu Sans Mono', Consolas, monospace";

const BG = '#14161B';
const INK = '#D8DCE4';
const DIM = '#8D95A5';
const RULE = '#3B4150';

const s = stylex.create({
  desk: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    height: '100dvh',
    boxSizing: 'border-box',
    overflow: 'hidden',
    padding: {default: 40, [MID]: 20, [PHONE]: 0},
    backgroundColor: 'var(--tk-sky-1)',
  },
  picture: {position: 'absolute', inset: 0, width: '100%', height: '100%'},

  term: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: '100%',
    maxWidth: 1360,
    maxHeight: {default: 730, [PHONE]: 'none'},
    minWidth: 0,
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: {default: 12, [PHONE]: 0},
    backgroundColor: BG,
    color: INK,
    colorScheme: 'dark',
    boxShadow: {default: '0 0 0 1px #00000040, 0 30px 80px #00000066', [PHONE]: 'none'},
    fontFamily: MONO,
    fontSize: {default: 14, [PHONE]: 14},
    lineHeight: '21px',
    fontVariantLigatures: 'none',
    outline: 'none',
  },

  // ---- status line ----
  top: {
    display: 'flex',
    alignItems: 'baseline',
    columnGap: '3ch',
    flexShrink: 0,
    paddingInline: {default: '3ch', [PHONE]: '2ch'},
    paddingTop: 18,
    paddingBottom: 18,
    whiteSpace: 'nowrap',
  },
  path: {
    margin: 0,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 700,
  },
  grow: {flexGrow: 1, minWidth: 0},
  dim: {color: DIM},
  bold: {fontWeight: 700},
  wideOnly: {display: {default: 'inline', [PHONE]: 'none'}},

  // ---- body ----
  body: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 43ch',
      [MID]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {
      default: 'minmax(0, 1fr)',
      [MID]: 'minmax(0, 1fr) 290px',
      [PHONE]: 'minmax(0, 1fr)',
    },
    gap: '1ch',
    flex: 1,
    minHeight: 0,
    paddingInline: {default: '2ch', [PHONE]: '1ch'},
  },
  lanes: {
    display: {default: 'grid', [PHONE]: 'flex'},
    flexDirection: 'column',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MID]: 'repeat(2, minmax(0, 1fr))'},
    gridAutoRows: 'minmax(0, 1fr)',
    columnGap: '1ch',
    rowGap: 20,
    minHeight: 0,
    minWidth: 0,
    paddingTop: 11,
    overflowY: {default: 'visible', [PHONE]: 'auto'},
    paddingBottom: {default: 0, [PHONE]: 16},
  },
  box: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    flexShrink: 0,
    boxSizing: 'border-box',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: RULE,
  },
  boxHue: (hue: string) => ({borderColor: hue}),
  boxTall: {marginTop: 11},
  legend: {
    position: 'absolute',
    top: -11,
    insetInlineStart: '1ch',
    maxWidth: 'calc(100% - 2ch)',
    boxSizing: 'border-box',
    margin: 0,
    paddingInline: '1ch',
    backgroundColor: BG,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 700,
    lineHeight: '21px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  hue: (hue: string) => ({color: hue}),
  stack: {
    display: 'flex',
    flexDirection: 'column',
    margin: 0,
    paddingInline: 0,
    paddingTop: 15,
    paddingBottom: 8,
    listStyle: 'none',
    overflowY: {default: 'auto', [PHONE]: 'visible'},
    scrollbarWidth: 'thin',
    scrollbarColor: \`\${RULE} transparent\`,
  },
  none: {paddingInline: '2ch', paddingBlock: 5, color: DIM},

  // ---- a session in a lane ----
  card: {
    display: 'grid',
    gridTemplateColumns: '2ch minmax(0, 1fr)',
    width: '100%',
    minHeight: 48,
    boxSizing: 'border-box',
    paddingInline: '1ch',
    paddingBlock: {default: 7, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: '#222630'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': \`2px solid \${INK}\`},
    outlineOffset: -2,
  },
  cardOn: (hue: string) => ({backgroundColor: hue, color: BG, outline: 'none'}),
  title: {display: 'block', textWrap: 'pretty'},
  meta: {display: 'flex', gap: '2ch', color: DIM, whiteSpace: 'nowrap'},
  metaOn: {color: BG},

  // ---- detail ----
  detail: {display: {default: 'flex', [PHONE]: 'none'}},
  pad: {
    display: 'flex',
    flexDirection: 'column',
    gap: 21,
    flex: 1,
    minHeight: 0,
    paddingInline: '2ch',
    paddingTop: 21,
    paddingBottom: 12,
    overflowY: 'auto',
    scrollbarWidth: 'thin',
    scrollbarColor: \`\${RULE} transparent\`,
  },
  padSplit: {
    display: {default: 'flex', [MID]: 'grid'},
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '3ch',
    alignContent: 'start',
  },
  group: {display: 'flex', flexDirection: 'column', gap: 21, minWidth: 0},
  facts: {
    display: 'grid',
    gridTemplateColumns: '9ch minmax(0, 1fr)',
    margin: 0,
  },
  fact: {margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  tree: {margin: 0, padding: 0, listStyle: 'none'},
  branch: {
    display: 'grid',
    gridTemplateColumns: '4ch 2ch minmax(0, 13ch) minmax(0, 1fr)',
    whiteSpace: 'nowrap',
  },
  cut: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  para: {
    margin: 0,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    color: 'inherit',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    textWrap: 'pretty',
  },
  green: {color: '#8FD694'},
  red: {color: '#F28B82'},
  amber: {color: '#F2C14E'},

  // ---- an open session ----
  turn: {display: 'grid', gridTemplateColumns: '2ch minmax(0, 76ch)'},
  choices: {display: 'flex', flexDirection: 'column', gap: 0, margin: 0},
  choice: {
    display: 'flex',
    gap: '1ch',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: {default: 28, [PHONE]: 44},
    paddingInline: '1ch',
    marginInlineStart: '1ch',
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: '#2A2F3B'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': \`2px solid \${INK}\`},
  },
  choiceFlush: {marginInlineStart: '-1ch'},
  promptRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '1ch',
    flexShrink: 0,
    minHeight: 46,
    paddingInline: '2ch',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: RULE,
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: INK,
    caretColor: '#F2C14E',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 16},
    lineHeight: '21px',
    '::placeholder': {color: DIM, opacity: 1},
  },

  // ---- key line ----
  keys: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'nowrap',
    columnGap: {default: '1ch', [PHONE]: 0},
    flexShrink: 0,
    minHeight: {default: 48, [PHONE]: 56},
    paddingInline: {default: '2ch', [PHONE]: '1ch'},
    justifyContent: {default: 'flex-start', [PHONE]: 'space-between'},
  },
  key: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1ch',
    minHeight: {default: 28, [PHONE]: 44},
    paddingInline: '1ch',
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: '#2A2F3B'},
    },
    color: DIM,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': \`2px solid \${INK}\`},
  },
  keyName: {color: '#F2C14E', fontWeight: 700},
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

const HUES: Record<LaneId, string> = {
  queued: '#A9B4C8',
  working: '#8FD694',
  waiting: '#F2C14E',
  done: '#7CB7F2',
};

// ============= PIECES =============

function Wallpaper() {
  return (
    <svg
      {...stylex.props(s.picture)}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true">
      <defs>
        <linearGradient id="tk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{stopColor: 'var(--tk-sky-1)'}} />
          <stop offset="1" style={{stopColor: 'var(--tk-sky-2)'}} />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#tk-sky)" />
      <path
        d="M0 560 L180 430 L330 520 L560 360 L820 540 L1040 420 L1260 530 L1440 380 V900 H0Z"
        style={{fill: 'var(--tk-hill-1)'}}
      />
      <path
        d="M0 700 C200 600 380 690 600 640 C860 580 1080 720 1440 610 V900 H0Z"
        style={{fill: 'var(--tk-hill-2)'}}
      />
      <path
        d="M0 840 C260 770 520 868 800 850 C1060 834 1240 780 1440 816 V900 H0Z"
        style={{fill: 'var(--tk-hill-3)'}}
      />
    </svg>
  );
}

function useSpinner(): string {
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (isCalm) return undefined;
    const timer = setInterval(() => setFrame(at => (at + 1) % SPINNER.length), 110);
    return () => clearInterval(timer);
  }, [isCalm]);
  return SPINNER[frame];
}

function laneGlyph(lane: LaneId, spin: string): string {
  if (lane === 'working') return spin;
  if (lane === 'waiting') return '?';
  if (lane === 'done') return '✓';
  return '·';
}

function subColor(state: SubState) {
  if (state === 'fail') return s.red;
  if (state === 'wait') return s.dim;
  return s.green;
}

function SubDots({subs, isPlain}: {subs: Sub[]; isPlain: boolean}) {
  if (subs.length === 0) return null;
  const finished = subs.filter(sub => sub.state === 'ok').length;
  return (
    <span role="img" aria-label={\`\${finished} of \${subs.length} sub-agents done\`}>
      {subs.map(sub => (
        <span key={sub.name} {...stylex.props(!isPlain && subColor(sub.state))}>
          {SUB_GLYPH[sub.state]}
        </span>
      ))}
    </span>
  );
}

function Card({
  session,
  isOn,
  spin,
  onPick,
}: {
  session: Session;
  isOn: boolean;
  spin: string;
  onPick: () => void;
}) {
  const hue = HUES[session.lane];
  return (
    <li>
      <button
        type="button"
        data-session={session.id}
        aria-current={isOn || undefined}
        tabIndex={isOn ? 0 : -1}
        onClick={onPick}
        {...stylex.props(s.card, isOn && s.cardOn(hue))}>
        <span aria-hidden="true" {...stylex.props(!isOn && s.hue(hue))}>
          {laneGlyph(session.lane, spin)}
        </span>
        <span>
          <span {...stylex.props(s.title, isOn && s.bold)}>{session.title}</span>
          <span {...stylex.props(s.meta, isOn && s.metaOn)}>
            <span>{session.age}</span>
            <SubDots subs={session.subs} isPlain={isOn} />
            {session.add + session.del > 0 && (
              <span>
                +{session.add} -{session.del}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

function SubTree({subs}: {subs: Sub[]}) {
  return (
    <ul {...stylex.props(s.tree)} aria-label="Sub-agents">
      {subs.map((sub, at) => (
        <li key={sub.name} {...stylex.props(s.branch)}>
          <span aria-hidden="true" {...stylex.props(s.dim)}>
            {at === subs.length - 1 ? '└── ' : '├── '}
          </span>
          <span {...stylex.props(subColor(sub.state))}>
            <span aria-hidden="true">{SUB_GLYPH[sub.state]}</span>
            <span {...stylex.props(s.srOnly)}>{SUB_WORD[sub.state]}</span>
          </span>
          <span {...stylex.props(s.cut)}>{sub.name}</span>
          <span {...stylex.props(s.cut, s.dim)}>{sub.note}</span>
        </li>
      ))}
    </ul>
  );
}

function Detail({
  session,
  isOpen,
  onSay,
}: {
  session: Session | undefined;
  /** The conversation is already on screen, so only show the facts. */
  isOpen: boolean;
  onSay: (text: string) => void;
}) {
  if (session === undefined) {
    return (
      <section {...stylex.props(s.box, s.boxTall, s.detail)} aria-label="Session">
        <div {...stylex.props(s.pad)}>
          <p {...stylex.props(s.para, s.dim)}>No session selected.</p>
        </div>
      </section>
    );
  }
  const last = session.log[session.log.length - 1];
  const hue = HUES[session.lane];
  return (
    <section {...stylex.props(s.box, s.boxTall, s.detail)} aria-label={session.title}>
      <h2 {...stylex.props(s.legend)}>{isOpen ? 'Session' : session.title}</h2>
      <div {...stylex.props(s.pad, s.padSplit)}>
        <div {...stylex.props(s.group)}>
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(s.dim)}>status</dt>
            <dd {...stylex.props(s.fact, s.hue(hue))}>
              {LANES[LANE_ORDER.indexOf(session.lane)].name.toLowerCase()}, {session.age}
            </dd>
            <dt {...stylex.props(s.dim)}>model</dt>
            <dd {...stylex.props(s.fact)}>{session.model}</dd>
            <dt {...stylex.props(s.dim)}>branch</dt>
            <dd {...stylex.props(s.fact)}>{session.branch}</dd>
            <dt {...stylex.props(s.dim)}>changes</dt>
            <dd {...stylex.props(s.fact)}>
              {session.add + session.del === 0 ? (
                'none yet'
              ) : (
                <>
                  <span {...stylex.props(s.green)}>+{session.add}</span>{' '}
                  <span {...stylex.props(s.red)}>-{session.del}</span>
                </>
              )}
            </dd>
            <dt {...stylex.props(s.dim)}>context</dt>
            <dd {...stylex.props(s.fact)}>
              <span aria-hidden="true" {...stylex.props(session.context > 60 ? s.amber : s.dim)}>
                {contextBar(session.context)}
              </span>{' '}
              {session.context}%
            </dd>
          </dl>
          {session.subs.length > 0 && (
            <div>
              <div {...stylex.props(s.bold)}>{session.subs.length} sub-agents</div>
              <SubTree subs={session.subs} />
            </div>
          )}
        </div>
        {!isOpen && (
          <div {...stylex.props(s.group)}>
            <div>
              <div {...stylex.props(s.bold)}>
                {last.who === 'you' ? 'You wrote' : 'Last update'}
              </div>
              <p {...stylex.props(s.para)}>{last.text}</p>
            </div>
            {session.lane === 'waiting' && session.choices !== undefined && (
              <div data-key {...stylex.props(s.choices)}>
                {session.choices.map(choice => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => onSay(choice)}
                    {...stylex.props(s.choice, s.choiceFlush)}>
                    <span aria-hidden="true" {...stylex.props(s.keyName)}>
                      ›
                    </span>
                    {choice}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function OpenSession({
  session,
  spin,
  onSay,
}: {
  session: Session;
  spin: string;
  onSay: (text: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const hue = HUES[session.lane];
  const count = session.log.length;
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [count]);
  return (
    <section {...stylex.props(s.box, s.boxTall, s.boxHue(hue))} aria-label={session.title}>
      <h2 {...stylex.props(s.legend, s.hue(hue))}>{session.title}</h2>
      <div ref={scroller} {...stylex.props(s.pad)}>
        {session.log.map((line, at) => (
          <div key={at} {...stylex.props(s.turn, line.who === 'tool' && s.dim)}>
            <span aria-hidden="true" {...stylex.props(line.who === 'you' ? s.amber : s.dim)}>
              {line.who === 'you' ? '>' : line.who === 'tool' ? '$' : '●'}
            </span>
            <p {...stylex.props(s.para, line.who === 'you' && s.bold)}>
              <span {...stylex.props(s.srOnly)}>
                {line.who === 'you' ? 'You: ' : line.who === 'tool' ? 'Ran: ' : 'Agent: '}
              </span>
              {line.text}
            </p>
          </div>
        ))}
        {session.lane === 'working' && (
          <div {...stylex.props(s.turn, s.green)}>
            <span aria-hidden="true">{spin}</span>
            <span>working</span>
          </div>
        )}
        {session.lane === 'waiting' && session.choices !== undefined && (
          <div {...stylex.props(s.choices)}>
            {session.choices.map((choice, at) => (
              <button
                key={choice}
                type="button"
                onClick={() => onSay(choice)}
                {...stylex.props(s.choice)}>
                <span {...stylex.props(s.keyName)}>{at + 1}</span>
                {choice}
              </button>
            ))}
          </div>
        )}
      </div>
      <div {...stylex.props(s.promptRow)}>
        <span aria-hidden="true" {...stylex.props(s.amber)}>
          {'>'}
        </span>
        <input
          {...stylex.props(s.input)}
          aria-label="Reply"
          placeholder={session.lane === 'queued' ? 'Add a note, and it starts' : 'Reply'}
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && draft.trim() !== '') {
              onSay(draft.trim());
              setDraft('');
            }
          }}
        />
      </div>
    </section>
  );
}

function KeyButton({
  name,
  children,
  onPress,
  isWideOnly = false,
}: {
  name: string;
  children: ReactNode;
  onPress: () => void;
  isWideOnly?: boolean;
}) {
  return (
    <button type="button" onClick={onPress} {...stylex.props(s.key, isWideOnly && s.wideOnly)}>
      <span {...stylex.props(s.keyName)}>{name}</span> {children}
    </button>
  );
}

// ============= PAGE =============

type Mode = 'board' | 'open' | 'search' | 'new';

export default function TuiKanbanBoard() {
  const isPhone = useMediaQuery('(max-width: 720px)');
  const spin = useSpinner();
  const [sessions, setSessions] = useState(SESSIONS);
  const [picked, setPicked] = useState('duplicates');
  const [emptyLane, setEmptyLane] = useState<LaneId | null>(null);
  const [mode, setMode] = useState<Mode>('board');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [said, setSaid] = useState('');
  const term = useRef<HTMLDivElement>(null);

  const shown = sessions.filter(session => matches(session, query));
  const current = emptyLane === null ? shown.find(session => session.id === picked) : undefined;
  const lane: LaneId = emptyLane ?? current?.lane ?? 'queued';
  const count = (id: LaneId) => sessions.filter(session => session.lane === id).length;

  // The highlighted session holds the keyboard, so Enter and Tab behave.
  useEffect(() => {
    const root = term.current;
    if (!root || isPhone) return;
    // Opening a session removes the card that had focus; keep the keys alive.
    if (mode === 'open') root.focus({preventScroll: true});
    if (mode !== 'board') return;
    const card = root.querySelector<HTMLElement>(\`[data-session="\${picked}"]\`);
    if (root.contains(document.activeElement) || document.activeElement === document.body) {
      (card ?? root).focus({preventScroll: true});
      card?.scrollIntoView({block: 'nearest'});
    }
  }, [picked, mode, lane, isPhone]);

  function pick(id: string) {
    setPicked(id);
    setEmptyLane(null);
  }

  function goLane(to: LaneId, row: number) {
    const cards = shown.filter(session => session.lane === to);
    if (cards.length === 0) {
      setEmptyLane(to);
    } else {
      pick(cards[Math.min(row, cards.length - 1)].id);
    }
  }

  function step(dx: number, dy: number) {
    const cards = shown.filter(session => session.lane === lane);
    const row = Math.max(
      0,
      cards.findIndex(session => session.id === picked),
    );
    if (dx !== 0) {
      const at = LANE_ORDER.indexOf(lane) + dx;
      if (at >= 0 && at < LANE_ORDER.length) goLane(LANE_ORDER[at], row);
      return;
    }
    const next = cards[row + dy];
    if (next) pick(next.id);
  }

  function shift(by: number) {
    if (!current) return;
    const to = LANE_ORDER[LANE_ORDER.indexOf(current.lane) + by];
    if (to) moveTo(current.id, to);
  }

  function moveTo(id: string, to: LaneId) {
    setSessions(all =>
      all.map(session => (session.id === id ? {...session, lane: to, age: 'now'} : session)),
    );
    pick(id);
    setSaid(\`Moved to \${LANES[LANE_ORDER.indexOf(to)].name}\`);
  }

  function say(text: string) {
    if (!current) return;
    setSessions(all =>
      all.map(session =>
        session.id === current.id
          ? {
              ...session,
              lane: 'working',
              age: 'now',
              choices: undefined,
              subs: session.subs.map(sub =>
                sub.state === 'wait' && session.lane === 'waiting'
                  ? {...sub, state: 'run', note: 'just started'}
                  : sub,
              ),
              log: [
                ...session.log,
                {who: 'you', text},
                {who: 'agent', text: 'Got it. Working on that now.'},
              ],
            }
          : session,
      ),
    );
    setSaid('Sent');
    term.current?.focus({preventScroll: true});
  }

  function create() {
    const name = title.trim();
    if (name === '') return;
    const id = \`new-\${sessions.length}\`;
    setSessions(all => [
      {
        id,
        title: name,
        lane: 'queued',
        age: 'now',
        model: 'marten-1',
        branch: 'none yet',
        add: 0,
        del: 0,
        context: 0,
        subs: [],
        log: [{who: 'you', text: name}],
      },
      ...all,
    ]);
    setQuery('');
    pick(id);
    setTitle('');
    setMode('board');
    setSaid(\`Queued \${name}\`);
  }

  function back() {
    if (mode === 'board') setQuery('');
    if (mode === 'search') setQuery('');
    setTitle('');
    setMode('board');
    term.current?.focus({preventScroll: true});
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      back();
      return;
    }
    if (event.target instanceof HTMLInputElement) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const digit = Number(key);
    if (mode === 'open') {
      const choice = current?.lane === 'waiting' ? current.choices?.[digit - 1] : undefined;
      if (choice !== undefined) {
        event.preventDefault();
        say(choice);
      } else if (key === '/' || key === 'r') {
        event.preventDefault();
        term.current?.querySelector('input')?.focus();
      }
      return;
    }
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      a: [-1, 0],
      h: [-1, 0],
      ArrowRight: [1, 0],
      d: [1, 0],
      l: [1, 0],
      ArrowUp: [0, -1],
      w: [0, -1],
      k: [0, -1],
      ArrowDown: [0, 1],
      s: [0, 1],
      j: [0, 1],
    };
    const move = moves[key];
    if (move) step(move[0], move[1]);
    else if (digit >= 1 && digit <= 4) goLane(LANE_ORDER[digit - 1], 0);
    else if (key === '[') shift(-1);
    else if (key === ']') shift(1);
    else if (key === 'x' && current) moveTo(current.id, 'done');
    else if (key === '/') setMode('search');
    else if (key === 'c') setMode('new');
    else if (key === 'Enter' && current && !(event.target as HTMLElement).closest('[data-key]')) {
      setMode('open');
    } else return;
    event.preventDefault();
  }

  const isOpen = mode === 'open' && current !== undefined;

  return (
    <main {...stylex.props(s.desk)} style={brandVars}>
      <Wallpaper />
      <div
        ref={term}
        tabIndex={-1}
        role="group"
        aria-label="Larder sessions"
        onKeyDown={onKeyDown}
        {...stylex.props(s.term)}>
        <header {...stylex.props(s.top)}>
          <h1 {...stylex.props(s.path)}>~/larder</h1>
          <span {...stylex.props(s.hue(HUES.working))}>{count('working')} working</span>
          <span {...stylex.props(s.hue(HUES.waiting))}>
            {count('waiting')} {count('waiting') === 1 ? 'needs' : 'need'} you
          </span>
          <span {...stylex.props(s.grow)} />
          {query !== '' && mode !== 'search' ? (
            <span {...stylex.props(s.wideOnly)}>
              {shown.length} matching “{query}”
            </span>
          ) : (
            <span {...stylex.props(s.dim, s.wideOnly)}>$4.18 today</span>
          )}
        </header>

        <div {...stylex.props(s.body)}>
          {isOpen ? (
            <OpenSession key={current.id} session={current} spin={spin} onSay={say} />
          ) : (
            <div {...stylex.props(s.lanes)}>
              {(isPhone ? PHONE_LANES : LANES).map((item, at) => {
                const cards = shown.filter(session => session.lane === item.id);
                const isFocused = item.id === lane && !isPhone;
                const hue = HUES[item.id];
                return (
                  <section
                    key={item.id}
                    aria-label={item.name}
                    {...stylex.props(s.box, isFocused && s.boxHue(hue))}>
                    <h2 {...stylex.props(s.legend, s.hue(hue))}>
                      {!isPhone && <span {...stylex.props(s.dim)}>{at + 1} </span>}
                      {item.name} <span {...stylex.props(s.dim)}>{cards.length}</span>
                    </h2>
                    <ul {...stylex.props(s.stack)}>
                      {cards.map(session => (
                        <Card
                          key={session.id}
                          session={session}
                          isOn={!isPhone && session.id === current?.id}
                          spin={spin}
                          onPick={() => {
                            const isAgain = session.id === current?.id;
                            pick(session.id);
                            if (isPhone || isAgain) setMode('open');
                          }}
                        />
                      ))}
                      {cards.length === 0 && (
                        <li {...stylex.props(s.none)}>{query === '' ? item.empty : 'no match'}</li>
                      )}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
          <Detail session={current} isOpen={isOpen} onSay={say} />
        </div>

        {mode === 'search' || mode === 'new' ? (
          <div {...stylex.props(s.keys)}>
            <span aria-hidden="true" {...stylex.props(s.keyName)}>
              {mode === 'search' ? ' /' : ' new'}
            </span>
            <input
              key={mode}
              autoFocus
              {...stylex.props(s.input)}
              aria-label={mode === 'search' ? 'Search sessions' : 'What should it do?'}
              placeholder={mode === 'search' ? 'Title, branch or model' : 'What should it do?'}
              value={mode === 'search' ? query : title}
              onChange={event => {
                const text = event.target.value;
                if (mode === 'new') {
                  setTitle(text);
                  return;
                }
                setQuery(text);
                const found = sessions.filter(session => matches(session, text));
                if (found[0] && !found.some(session => session.id === picked)) pick(found[0].id);
              }}
              onKeyDown={event => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                event.stopPropagation();
                if (mode === 'new') create();
                else setMode('board');
              }}
            />
            {mode === 'search' && <span {...stylex.props(s.dim)}>{shown.length} found</span>}
            <span data-key>
              <KeyButton name="esc" onPress={back}>
                cancel
              </KeyButton>
            </span>
          </div>
        ) : isOpen ? (
          <div data-key {...stylex.props(s.keys)}>
            <KeyButton name="esc" onPress={back}>
              back
            </KeyButton>
            <KeyButton name="r" onPress={() => term.current?.querySelector('input')?.focus()}>
              reply
            </KeyButton>
          </div>
        ) : (
          <div data-key {...stylex.props(s.keys)}>
            <KeyButton name="enter" isWideOnly onPress={() => current && setMode('open')}>
              open
            </KeyButton>
            <KeyButton name="c" onPress={() => setMode('new')}>
              new
            </KeyButton>
            <KeyButton name="/" onPress={() => setMode('search')}>
              search
            </KeyButton>
            <KeyButton name="[" isWideOnly onPress={() => shift(-1)}>
              move left
            </KeyButton>
            <KeyButton name="]" isWideOnly onPress={() => shift(1)}>
              move right
            </KeyButton>
            <KeyButton name="x" isWideOnly onPress={() => current && moveTo(current.id, 'done')}>
              done
            </KeyButton>
            {query !== '' && (
              <KeyButton name="esc" onPress={back}>
                show all
              </KeyButton>
            )}
          </div>
        )}
        <span role="status" {...stylex.props(s.srOnly)}>
          {said}
        </span>
      </div>
    </main>
  );
}
`;export{e as default};