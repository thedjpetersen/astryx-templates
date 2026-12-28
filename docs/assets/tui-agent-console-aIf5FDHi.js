var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Terminal Agent Console: a coding agent that lives in a terminal, driven from
 * the keyboard.
 *
 * Frame: a dark terminal on a themed backdrop. Four box-drawn panes: sessions,
 * the transcript with its tool tree, the plan, and the files changed. Below them
 * sit the prompt, a slash command menu that opens upward, and a status line.
 *
 * Keys: Tab moves between panes, arrows or J and K move inside one, Enter opens
 * a tool call or a session, / starts a command, Esc stops the run.
 *
 * Responsive contract:
 * - >1100px: all four panes.
 * - 761 to 1100px: sessions and the transcript.
 * - <=760px: one pane at a time behind a tab line, plus a row of keys a phone
 *   keyboard does not have.
 *
 * Theme: the backdrop follows the page. The terminal is dark in both.
 *
 * Fixture policy: seven sessions and two scripted runs. Streaming is a pure
 * function of a tick counter, so the same tick always draws the same screen.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Text} from '@astryxdesign/core/Text';

// ============= FIXTURES =============

interface OutLine {
  text: string;
  tone?: 'add' | 'cut' | 'good' | 'bad';
}

type Entry =
  | {kind: 'you'; text: string}
  | {kind: 'say'; text: string}
  | {kind: 'note'; text: string}
  | {
      kind: 'tool';
      verb: 'Read' | 'Edit' | 'Run' | 'Find';
      target: string;
      result: string;
      ticks: number;
      out: OutLine[];
      added?: number;
      removed?: number;
    };

interface Session {
  id: string;
  folder: string;
  title: string;
  when: string;
  isUnread?: boolean;
  isWaiting?: boolean;
  context: number;
  plan: string[];
  log: Entry[];
}

const CART_RUN: Entry[] = [
  {kind: 'say', text: 'The bar uses bottom: 0, so on phones it sits under the home indicator. I’ll pad it by the safe area and add a test.'},
  {
    kind: 'tool',
    verb: 'Read',
    target: 'cart/CartTotal.tsx',
    result: '142 lines',
    ticks: 8,
    out: [{text: 'export function CartTotal({total, onPay}: Props) {'}, {text: '  const ref = useStickyBar();'}],
  },
  {
    kind: 'tool',
    verb: 'Find',
    target: 'position: sticky',
    result: '3 matches',
    ticks: 8,
    out: [{text: 'cart/CartTotal.css:12'}, {text: 'menu/Filters.css:40'}, {text: 'orders/Receipt.css:8'}],
  },
  {
    kind: 'tool',
    verb: 'Edit',
    target: 'cart/CartTotal.css',
    result: '+2 −1',
    ticks: 12,
    added: 2,
    removed: 1,
    out: [
      {text: '12   position: sticky;'},
      {text: '13 - padding-bottom: 12px;', tone: 'cut'},
      {text: '13 + padding-bottom: calc(12px + env(safe-area-inset-bottom));', tone: 'add'},
      {text: '14 + scroll-margin: 72px;', tone: 'add'},
    ],
  },
  {
    kind: 'tool',
    verb: 'Edit',
    target: 'cart/sticky.browser.ts',
    result: '+21',
    ticks: 14,
    added: 21,
    removed: 0,
    out: [
      {text: "27 + test('total stays on screen after 40 items', async () => {", tone: 'add'},
      {text: '28 +   await fillCart(40);', tone: 'add'},
      {text: '29 +   expect(await barBottom()).toBeLessThan(720);', tone: 'add'},
    ],
  },
  {
    kind: 'tool',
    verb: 'Run',
    target: 'pnpm test cart',
    result: '12 passed',
    ticks: 60,
    out: [
      {text: '✓ adds an item', tone: 'good'},
      {text: '✓ removes an item', tone: 'good'},
      {text: '✓ total stays on screen after 40 items', tone: 'good'},
      {text: '✓ total clears the home indicator', tone: 'good'},
      {text: '12 passed in 5.4s', tone: 'good'},
    ],
  },
  {kind: 'say', text: 'Done. The total now stays above the home indicator, and there are two new tests for it. Want me to open a pull request?'},
];

/** What happens when you send something new. */
const NEXT_RUN: Entry[] = [
  {kind: 'say', text: 'On it. I’ll look at what is there first.'},
  {
    kind: 'tool',
    verb: 'Run',
    target: 'git status --short',
    result: '2 files',
    ticks: 12,
    out: [{text: 'M cart/CartTotal.css'}, {text: 'M cart/sticky.browser.ts'}],
  },
  {
    kind: 'tool',
    verb: 'Edit',
    target: 'CHANGELOG.md',
    result: '+2',
    ticks: 16,
    added: 2,
    removed: 0,
    out: [
      {text: '8 + - The cart total stays on screen while you scroll.', tone: 'add'},
      {text: '9 + - It no longer hides under the home indicator.', tone: 'add'},
    ],
  },
  {
    kind: 'tool',
    verb: 'Run',
    target: 'pnpm check',
    result: 'clean',
    ticks: 30,
    out: [{text: 'types  ok', tone: 'good'}, {text: 'lint   ok', tone: 'good'}, {text: 'format ok', tone: 'good'}],
  },
  {kind: 'say', text: 'That’s finished, and the checks are clean.'},
];

const NEXT_PLAN = ['See what changed', 'Write the changelog', 'Run the checks'];

const SESSIONS: Session[] = [
  {
    id: 'cart',
    folder: 'storefront',
    title: 'keep the total in view',
    when: 'now',
    context: 46,
    plan: ['Read the cart bar', 'Pad for the safe area', 'Add a scroll test', 'Run the cart tests'],
    log: [{kind: 'you', text: 'The cart total slides under the home indicator on iPhone. Can you fix it and add a test?'}],
  },
  {
    id: 'menu',
    folder: 'storefront',
    title: 'shrink menu photos',
    when: '11m',
    isWaiting: true,
    context: 71,
    plan: ['List photos over 400 KB', 'Convert them', 'Swap the links'],
    log: [
      {kind: 'you', text: 'The menu page takes four seconds on a phone. Shrink the photos.'},
      {kind: 'say', text: '212 of 340 photos are converted. The image service then refused three times in a row.'},
      {
        kind: 'tool',
        verb: 'Run',
        target: 'relay images convert --from 213',
        result: 'failed',
        ticks: 0,
        out: [{text: 'POST /v2/convert 503', tone: 'bad'}, {text: 'retry-after: 900', tone: 'bad'}],
      },
      {kind: 'say', text: 'Should I wait fifteen minutes and carry on from 213?'},
    ],
  },
  {
    id: 'soldout',
    folder: 'storefront',
    title: 'announce sold-out items',
    when: '2h',
    context: 22,
    plan: [],
    log: [
      {kind: 'you', text: 'Screen readers don’t say when something is sold out.'},
      {kind: 'say', text: 'Fixed in menu/ItemCard.tsx. The label is now part of the button’s name.'},
    ],
  },
  {
    id: 'holds',
    folder: 'orders-api',
    title: 'retry the payment hold',
    when: '26m',
    isUnread: true,
    context: 58,
    plan: ['Reproduce the double hold', 'Add an idempotency key', 'Contract test'],
    log: [
      {kind: 'you', text: 'A slow bank reply fails the whole order. Retry the hold once.'},
      {kind: 'say', text: 'Retrying alone held the card twice, so I added a key per order. The bank now treats both tries as one.'},
      {
        kind: 'tool',
        verb: 'Edit',
        target: 'payments/hold.ts',
        result: '+18 −6',
        ticks: 0,
        added: 18,
        removed: 6,
        out: [{text: "44 + headers: {'Idempotency-Key': order.id},", tone: 'add'}],
      },
    ],
  },
  {
    id: 'zones',
    folder: 'orders-api',
    title: 'pickup times by store',
    when: '3h',
    context: 31,
    plan: [],
    log: [
      {kind: 'you', text: 'Return pickup windows in the store’s time zone.'},
      {kind: 'say', text: 'Done. Every window now carries its zone, so nobody has to guess.'},
    ],
  },
  {
    id: 'flags',
    folder: 'infra',
    title: 'find dead feature flags',
    when: 'Fri',
    context: 64,
    plan: [],
    log: [
      {kind: 'you', text: 'Which feature flags can we delete?'},
      {kind: 'say', text: '31 of 96 have been fully on for more than 90 days. The list is in flags.md.'},
    ],
  },
  {
    id: 'bill',
    folder: 'infra',
    title: 'explain storage bill',
    when: 'Thu',
    context: 18,
    plan: [],
    log: [
      {kind: 'you', text: 'Why did storage cost double in June?'},
      {kind: 'say', text: 'Old run logs. They were never removed, and they are 71% of the total.'},
    ],
  },
];

const COMMANDS = [
  {name: '/compact', what: 'Shrink the conversation to free up room'},
  {name: '/model', what: 'Switch between large and small'},
  {name: '/theme', what: 'Change the terminal colors'},
  {name: '/new', what: 'Start an empty session'},
  {name: '/stop', what: 'Stop the current run'},
  {name: '/clear', what: 'Clear this transcript'},
];

const THEMES = [
  {name: 'tide', '--t-main': '#6FD6C4', '--t-warm': '#EBC56B', '--t-you': '#8DBBF7'},
  {name: 'ember', '--t-main': '#FFA777', '--t-warm': '#F2D272', '--t-you': '#E6A5D8'},
  {name: 'moss', '--t-main': '#A9D67A', '--t-warm': '#E8C27A', '--t-you': '#8FCFE0'},
];

const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const TICK_MS = 90;
const START_TICK = 92;

type Pane = 'sessions' | 'chat' | 'plan' | 'files' | 'prompt';

// ============= LOGIC =============

interface Run {
  script: Entry[];
  tick: number;
  isStopped: boolean;
}

function lengthOf(entry: Entry): number {
  if (entry.kind === 'tool') return entry.ticks;
  return Math.ceil(entry.text.length / 5);
}

interface Drawn {
  entry: Entry;
  /** 0 to 1. A tool is running until it reaches 1. */
  progress: number;
}

/** Everything the script has produced by this tick. */
function draw(run: Run): Drawn[] {
  const out: Drawn[] = [];
  let at = 0;
  for (const entry of run.script) {
    const length = lengthOf(entry);
    if (run.tick < at) break;
    out.push({entry, progress: length === 0 ? 1 : Math.min((run.tick - at) / length, 1)});
    at += length;
  }
  return out;
}

function totalTicks(script: Entry[]): number {
  return script.reduce((sum, entry) => sum + lengthOf(entry), 0);
}

function isRunning(run: Run | undefined): boolean {
  return run !== undefined && !run.isStopped && run.tick < totalTicks(run.script);
}

function shorten(tick: number): string {
  return \`\${((tick * TICK_MS) / 1000).toFixed(1)}s\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const MID = '@media (max-width: 1100px)';
const PHONE = '@media (max-width: 760px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-background-body': 'light-dark(#DCE7E6, #1C2527)',
  '--color-text-primary': 'light-dark(#152223, #E3ECEC)',
  '--color-text-secondary': 'light-dark(#465B5C, #A2B3B4)',
  '--tc-shadow': 'light-dark(0 24px 60px #1B33353D, 0 24px 60px #00000070)',
} as CSSProperties;

const MONO = "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, 'DejaVu Sans Mono', Consolas, monospace";

const s = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    height: '100dvh',
    boxSizing: 'border-box',
    overflow: 'hidden',
    paddingBlock: {default: '28px 14px', [PHONE]: 8},
    paddingInline: {default: 32, [PHONE]: 8},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
  },
  caption: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: '2px 20px',
    flexShrink: 0,
  },

  // ---- terminal: fixed dark in both themes ----
  stage: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 1480,
    marginInline: 'auto',
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#0F1519',
    color: '#D5DEE4',
    colorScheme: 'dark',
    boxShadow: 'var(--tc-shadow)',
    fontFamily: MONO,
    fontSize: {default: 14, [PHONE]: 13},
    lineHeight: {default: '22px', [PHONE]: '20px'},
    fontVariantLigatures: 'none',
    outline: 'none',
  },
  titleBar: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    height: 36,
    paddingInline: 14,
    flexShrink: 0,
    color: '#8998A4',
  },
  screen: {
    display: 'flex',
    flex: 1,
    minHeight: 0,
    gap: '1ch',
    paddingInline: {default: '1ch', [PHONE]: 6},
    paddingTop: {default: 4, [PHONE]: 10},
  },
  side: {
    display: {default: 'flex', [MID]: 'none'},
    flexDirection: 'column',
    gap: 10,
    width: '38ch',
    flexShrink: 0,
    minHeight: 0,
  },

  // ---- panes ----
  pane: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    minWidth: 0,
    boxSizing: 'border-box',
    marginTop: 8,
    paddingTop: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#34434D',
    borderRadius: 5,
  },
  paneOn: {borderColor: 'var(--t-main)'},
  paneSessions: {width: '34ch', flexShrink: 0, display: {default: 'flex', [PHONE]: 'none'}},
  paneChat: {flex: 1},
  paneGrow: {flex: 1},
  paneShort: {flexShrink: 0, minHeight: 96},
  paneAlone: {display: 'flex', flex: 1, width: 'auto'},
  paneTitle: {
    position: 'absolute',
    top: {default: -11, [PHONE]: -10},
    left: '1ch',
    display: 'flex',
    maxWidth: 'calc(100% - 2ch)',
    paddingInline: '1ch',
    backgroundColor: '#0F1519',
    color: '#8998A4',
    whiteSpace: 'pre',
  },
  paneTitleOn: {color: 'var(--t-main)', fontWeight: 700},
  paneEnd: {
    position: 'absolute',
    top: {default: -11, [PHONE]: -10},
    right: '1ch',
    paddingInline: '1ch',
    backgroundColor: '#0F1519',
    whiteSpace: 'pre',
  },
  paneBody: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: '1ch',
    paddingBottom: 8,
    scrollbarWidth: 'thin',
    scrollbarColor: '#34434D transparent',
  },
  dim: {color: '#8998A4'},
  bright: {color: '#F2F6F8', fontWeight: 700},
  main: {color: 'var(--t-main)'},
  warm: {color: 'var(--t-warm)'},
  good: {color: '#8FD694'},
  bad: {color: '#F58F86'},
  grow: {flex: 1, minWidth: 0},

  // ---- sessions ----
  folder: {paddingTop: 10, color: '#8998A4'},
  folderFirst: {paddingTop: 0},
  session: {
    display: 'flex',
    gap: '1ch',
    width: '100%',
    height: {default: 22, [PHONE]: 40},
    alignItems: 'center',
    padding: 0,
    paddingInline: '1ch',
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: '#1A242B'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
  },
  sessionOpen: {backgroundColor: '#1F2C34', color: '#F2F6F8'},
  sessionCursor: {backgroundColor: 'var(--t-main)', color: '#0B1012', fontWeight: 700},
  sessionTitle: {flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  glyph: {width: '1ch', flexShrink: 0},

  // ---- transcript ----
  entry: {marginTop: 14},
  entryFirst: {marginTop: 0},
  you: {
    display: 'grid',
    gridTemplateColumns: '2ch minmax(0, 72ch)',
    backgroundColor: '#17212A',
    marginInline: '-1ch',
    paddingInline: '1ch',
    paddingBlock: 6,
  },
  youMark: {color: 'var(--t-you)', fontWeight: 700},
  say: {display: 'grid', gridTemplateColumns: '2ch minmax(0, 76ch)'},
  wrap: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  caret: {display: 'inline-block', width: '1ch', height: 15, verticalAlign: -2, backgroundColor: 'var(--t-main)'},
  noteRow: {display: 'flex', alignItems: 'center', gap: '1ch', color: 'var(--t-warm)'},
  noteLine: {flex: 1, height: 1, backgroundColor: 'currentColor', opacity: 0.45},
  tools: {marginTop: 4},
  tool: {
    display: 'flex',
    width: '100%',
    minHeight: {default: 22, [PHONE]: 32},
    alignItems: 'stretch',
    padding: 0,
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: '#17212A'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
  },
  toolCursor: {backgroundColor: '#24343D'},
  toolText: {display: 'flex', flex: 1, minWidth: 0, alignItems: 'center', gap: '1ch', paddingInlineEnd: '1ch'},
  toolVerb: {width: '4ch', fontWeight: 700},
  toolTarget: {flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  toolResult: {whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  outRow: {display: 'flex'},
  outText: {flex: 1, minWidth: 0, paddingInlineStart: '2ch', color: '#A7B5BF', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  outAdd: {backgroundColor: '#16301F', color: '#A6E3AA'},
  outCut: {backgroundColor: '#3A1D1E', color: '#F7A9A2'},
  // Tree lines are drawn, so they join at any line height.
  guide: {position: 'relative', width: '3ch', flexShrink: 0},
  guideDown: {position: 'absolute', top: 0, bottom: 0, left: '0.5ch', width: 1, backgroundColor: '#4A5B66'},
  guideHalf: {bottom: 'auto', height: '50%'},
  guideAcross: {position: 'absolute', top: '50%', left: '0.5ch', width: '1.8ch', height: 1, backgroundColor: '#4A5B66'},

  // ---- plan and files ----
  step: {display: 'grid', gridTemplateColumns: '2ch minmax(0, 1fr)'},
  file: {display: 'flex', gap: '1ch'},
  fileName: {flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- prompt ----
  promptWrap: {position: 'relative', flexShrink: 0, paddingInline: {default: '1ch', [PHONE]: 6}},
  prompt: {
    display: 'flex',
    alignItems: 'center',
    gap: '1ch',
    marginTop: 10,
    paddingInline: '1ch',
    height: {default: 38, [PHONE]: 44},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#34434D',
    borderRadius: 5,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: '#F2F6F8',
    caretColor: 'var(--t-main)',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 16},
    '::placeholder': {color: '#8998A4', opacity: 1},
  },
  menu: {
    position: 'absolute',
    insetInline: {default: '1ch', [PHONE]: 6},
    bottom: '100%',
    marginBottom: -11,
    paddingBlock: 6,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--t-main)',
    borderRadius: 5,
    backgroundColor: '#0F1519',
  },
  command: {
    display: 'grid',
    gridTemplateColumns: {default: '12ch minmax(0, 1fr)', [PHONE]: '10ch minmax(0, 1fr)'},
    width: '100%',
    minHeight: {default: 24, [PHONE]: 40},
    alignItems: 'center',
    padding: 0,
    paddingInline: '1ch',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
  },
  commandOn: {backgroundColor: 'var(--t-main)', color: '#0B1012', fontWeight: 700},
  none: {paddingInline: '1ch', color: '#8998A4'},

  // ---- status ----
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: '2ch',
    height: 30,
    flexShrink: 0,
    paddingInline: {default: '2ch', [PHONE]: 12},
    color: '#8998A4',
    whiteSpace: 'pre',
    overflow: 'hidden',
  },
  mode: {paddingInline: '1ch', backgroundColor: 'var(--t-main)', color: '#0B1012', fontWeight: 700},
  modeWait: {backgroundColor: 'var(--t-warm)'},
  modeQuiet: {backgroundColor: '#34434D', color: '#D5DEE4'},
  notPhone: {display: {default: 'inline', [PHONE]: 'none'}},
  meter: {display: 'inline-flex', gap: 2, marginInlineEnd: '1ch', verticalAlign: -1},
  block: {width: 6, height: 11, backgroundColor: '#2B3942'},
  blockOn: {backgroundColor: 'var(--t-main)'},
  blockHot: {backgroundColor: 'var(--t-warm)'},

  // ---- phone ----
  tabs: {display: {default: 'none', [PHONE]: 'flex'}, flexShrink: 0, paddingInline: 6, paddingTop: 6, gap: 4},
  tab: {
    flex: 1,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 5,
    backgroundColor: 'transparent',
    color: '#8998A4',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
  },
  tabOn: {backgroundColor: '#1F2C34', color: 'var(--t-main)', fontWeight: 700},
  keys: {display: {default: 'none', [PHONE]: 'grid'}, gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: 5, flexShrink: 0, padding: '0 6px 8px'},
  key: {
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 5,
    backgroundColor: {default: '#1F2C34', ':active': '#34434D'},
    color: '#D5DEE4',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
  },
});

// ============= PIECES =============

function PaneBox({
  title,
  end,
  isOn,
  kind,
  isAlone,
  children,
}: {
  title: string;
  end?: ReactNode;
  isOn: boolean;
  kind: 'sessions' | 'chat' | 'side' | 'short';
  isAlone: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      {...stylex.props(
        s.pane,
        kind === 'sessions' && s.paneSessions,
        kind === 'chat' && s.paneChat,
        kind === 'side' && s.paneGrow,
        kind === 'short' && s.paneShort,
        isAlone && s.paneAlone,
        isOn && s.paneOn,
      )}>
      <span {...stylex.props(s.paneTitle, isOn && s.paneTitleOn)}>{title}</span>
      {end && <span {...stylex.props(s.paneEnd)}>{end}</span>}
      {children}
    </section>
  );
}

function Guide({isLast, isTail}: {isLast: boolean; isTail?: boolean}) {
  return (
    <span aria-hidden {...stylex.props(s.guide)}>
      {!(isTail && isLast) && <span {...stylex.props(s.guideDown, isLast && s.guideHalf)} />}
      {!isTail && <span {...stylex.props(s.guideAcross)} />}
    </span>
  );
}

function Meter({percent}: {percent: number}) {
  const lit = Math.round(percent / 10);
  const isHot = percent >= 70;
  return (
    <span aria-hidden {...stylex.props(s.meter)}>
      {Array.from({length: 10}, (_, i) => (
        <span key={i} {...stylex.props(s.block, i < lit && s.blockOn, i < lit && isHot && s.blockHot)} />
      ))}
    </span>
  );
}

function ToolCall({
  drawn,
  tick,
  isLast,
  isCursor,
  isOpen,
  onToggle,
}: {
  drawn: Drawn;
  tick: number;
  isLast: boolean;
  isCursor: boolean;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const {entry, progress} = drawn;
  if (entry.kind !== 'tool') return null;
  const isDone = progress >= 1;
  const isFailed = entry.result === 'failed';
  const lines = isDone ? entry.out : entry.out.slice(0, Math.floor(progress * entry.out.length));
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-expanded={isOpen}
        data-cursor={isCursor || undefined}
        onClick={onToggle}
        {...stylex.props(s.tool, isCursor && s.toolCursor)}>
        <Guide isLast={isLast} />
        <span {...stylex.props(s.toolText)}>
          <span {...stylex.props(s.glyph, !isDone ? s.warm : isFailed ? s.bad : s.good)}>
            {!isDone ? SPINNER[tick % SPINNER.length] : isFailed ? '✗' : '✓'}
          </span>
          <span {...stylex.props(s.toolVerb)}>{entry.verb}</span>
          <span {...stylex.props(s.toolTarget)}>{entry.target}</span>
          <span {...stylex.props(s.toolResult, isFailed ? s.bad : s.dim)}>
            {isDone ? entry.result : shorten(Math.round(progress * entry.ticks))}
          </span>
        </span>
      </button>
      {isOpen &&
        lines.map(line => (
          <div key={line.text} {...stylex.props(s.outRow)}>
            <Guide isLast={isLast} isTail />
            <span
              {...stylex.props(
                s.outText,
                line.tone === 'add' && s.outAdd,
                line.tone === 'cut' && s.outCut,
                line.tone === 'good' && s.good,
                line.tone === 'bad' && s.bad,
              )}>
              {line.text}
            </span>
          </div>
        ))}
    </>
  );
}

// ============= PAGE =============

export default function TuiAgentConsole() {
  const isPhone = useMediaQuery('(max-width: 760px)');
  const isMid = useMediaQuery('(max-width: 1100px)');
  const [sessions, setSessions] = useState(SESSIONS);
  const [runs, setRuns] = useState<Record<string, Run>>({
    cart: {script: CART_RUN, tick: START_TICK, isStopped: false},
  });
  const [openId, setOpenId] = useState('cart');
  const [cursorId, setCursorId] = useState('cart');
  const [pane, setPane] = useState<Pane>('prompt');
  const [toolAt, setToolAt] = useState(-1);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState('');
  const [pick, setPick] = useState(0);
  const [isSmall, setIsSmall] = useState(false);
  const [themeAt, setThemeAt] = useState(0);
  const [made, setMade] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const session = sessions.find(item => item.id === openId) ?? sessions[0];
  const run = runs[session.id];
  const isBusy = isRunning(run);
  const anyBusy = Object.values(runs).some(isRunning);
  const tick = run?.tick ?? 0;

  useEffect(() => {
    if (!anyBusy) return undefined;
    const timer = window.setInterval(() => {
      setRuns(all =>
        Object.fromEntries(
          Object.entries(all).map(([id, item]) => [id, isRunning(item) ? {...item, tick: item.tick + 1} : item]),
        ),
      );
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [anyBusy]);

  const drawn = useMemo<Drawn[]>(
    () => [...session.log.map(entry => ({entry, progress: 1})), ...(run ? draw(run) : [])],
    [session.log, run],
  );
  const toolIndexes = drawn.flatMap((item, i) => (item.entry.kind === 'tool' ? [i] : []));
  const files = drawn.flatMap(({entry, progress}) =>
    entry.kind === 'tool' && entry.verb === 'Edit' && progress >= 1 ? [entry] : [],
  );
  const runTools = run ? run.script.filter(entry => entry.kind === 'tool').length : 0;
  const runToolsDone = run ? draw(run).filter(item => item.entry.kind === 'tool' && item.progress >= 1).length : 0;
  const stepsDone = session.isWaiting
    ? 1
    : Math.floor((runTools === 0 ? 1 : runToolsDone / runTools) * session.plan.length);

  // Follow the output unless the reader has scrolled up.
  useEffect(() => {
    const box = scroller.current;
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 90) box.scrollTop = box.scrollHeight;
  }, [drawn]);
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [openId]);
  useEffect(() => {
    if (pane === 'chat') scroller.current?.querySelector('[data-cursor]')?.scrollIntoView({block: 'nearest'});
  }, [toolAt, pane]);

  const isMenuOpen = draft.startsWith('/');
  const commands = COMMANDS.filter(item => item.name.startsWith(draft.trim().toLowerCase()));

  const focus = useCallback((next: Pane) => {
    setPane(next);
    if (next === 'prompt') input.current?.focus({preventScroll: true});
    else stage.current?.focus({preventScroll: true});
  }, []);

  function patch(change: (item: Session) => Session) {
    setSessions(all => all.map(item => (item.id === session.id ? change(item) : item)));
  }
  /** Moves what has streamed so far into the log, so a new run can start. */
  function settle(extra: Entry[]) {
    const done = drawn.slice(session.log.length).map(item => item.entry);
    patch(item => ({...item, isWaiting: false, plan: NEXT_PLAN, log: [...item.log, ...done, ...extra]}));
  }
  function openSession(id: string) {
    setOpenId(id);
    setCursorId(id);
    setToolAt(-1);
    setSessions(all => all.map(item => (item.id === id ? {...item, isUnread: false} : item)));
  }
  function stop() {
    if (run && isBusy) setRuns(all => ({...all, [session.id]: {...run, isStopped: true}}));
  }

  function runCommand(name: string) {
    setDraft('');
    setPick(0);
    if (name === '/stop') stop();
    if (name === '/model') setIsSmall(!isSmall);
    if (name === '/theme') setThemeAt((themeAt + 1) % THEMES.length);
    if (name === '/compact') {
      const before = session.context;
      patch(item => ({
        ...item,
        context: 9,
        log: isBusy ? item.log : [...item.log, ...drawn.slice(item.log.length).map(row => row.entry), {kind: 'note', text: \`compacted \${before}% to 9%\`}],
      }));
      if (!isBusy) setRuns(({[session.id]: _gone, ...rest}) => rest);
    }
    if (name === '/clear') {
      patch(item => ({...item, log: [], plan: [], context: 2}));
      setRuns(({[session.id]: _gone, ...rest}) => rest);
    }
    if (name === '/new') {
      const id = \`new-\${made}\`;
      setMade(made + 1);
      setSessions(all => [
        {id, folder: 'storefront', title: 'untitled', when: 'now', context: 2, plan: [], log: []},
        ...all,
      ]);
      setOpenId(id);
      setCursorId(id);
    }
  }

  function submit() {
    const text = draft.trim();
    if (isMenuOpen) {
      const chosen = commands[Math.min(pick, commands.length - 1)];
      if (chosen) runCommand(chosen.name);
      return;
    }
    if (text === '') return;
    settle([{kind: 'you', text}]);
    if (session.title === 'untitled') patch(item => ({...item, title: text.toLowerCase().slice(0, 40)}));
    setRuns(all => ({...all, [session.id]: {script: NEXT_RUN, tick: 0, isStopped: false}}));
    setDraft('');
    setToolAt(-1);
    window.setTimeout(() => {
      if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
    }, 0);
  }

  function isOpenTool(i: number): boolean {
    const key = \`\${session.id}-\${i}\`;
    const entry = drawn[i].entry;
    const byDefault = entry.kind === 'tool' && (entry.verb === 'Edit' || drawn[i].progress < 1 || entry.result === 'failed' || (entry.verb === 'Run' && i === toolIndexes[toolIndexes.length - 1]));
    return toggled[key] ?? byDefault;
  }
  function toggle(i: number) {
    const next = !isOpenTool(i);
    setToggled(all => ({...all, [\`\${session.id}-\${i}\`]: next}));
    setToolAt(i);
    setPane('chat');
  }

  function move(by: number) {
    if (pane === 'sessions') {
      const ids = sessions.map(item => item.id);
      const at = Math.min(Math.max(ids.indexOf(cursorId) + by, 0), ids.length - 1);
      setCursorId(ids[at]);
    } else if (pane === 'chat') {
      const at = toolIndexes.indexOf(toolAt);
      const next = at < 0 ? toolIndexes[toolIndexes.length - 1] : toolIndexes[Math.min(Math.max(at + by, 0), toolIndexes.length - 1)];
      if (next !== undefined) setToolAt(next);
    } else if (pane === 'prompt' && isMenuOpen && commands.length > 0) {
      setPick((Math.min(pick, commands.length - 1) + by + commands.length) % commands.length);
    }
  }
  function enter() {
    if (pane === 'sessions') {
      openSession(cursorId);
      if (isPhone) setPane('chat');
    } else if (pane === 'chat' && toolAt >= 0) toggle(toolAt);
    else submit();
  }
  function escape() {
    if (draft !== '') {
      setDraft('');
      setPick(0);
    } else if (isBusy) stop();
    else focus('prompt');
  }
  function nextPane(by: number) {
    const order: Pane[] = isMid ? ['prompt', 'sessions', 'chat'] : ['prompt', 'sessions', 'chat', 'plan', 'files'];
    focus(order[(Math.max(order.indexOf(pane), 0) + by + order.length) % order.length]);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const isTyping = event.target === input.current;
    const key = event.key;
    let didHandle = true;
    if (key === 'Tab') {
      if (isTyping && isMenuOpen && commands.length > 0) setDraft(commands[Math.min(pick, commands.length - 1)].name);
      else nextPane(event.shiftKey ? -1 : 1);
    } else if (key === 'ArrowDown' || (!isTyping && key === 'j')) move(1);
    else if (key === 'ArrowUp' || (!isTyping && key === 'k')) move(-1);
    else if (key === 'Enter') enter();
    else if (key === 'Escape') escape();
    else if (!isTyping && key === '/') {
      setDraft('/');
      focus('prompt');
    } else if (!isTyping && key === 'i') focus('prompt');
    else didHandle = false;
    if (didHandle) event.preventDefault();
  }

  const mode = isBusy ? 'WORKING' : session.isWaiting ? 'WAITING' : run?.isStopped ? 'STOPPED' : 'READY';
  const hint = {
    sessions: 'j k move   enter open',
    chat: 'j k move   enter expand',
    plan: 'tab next pane',
    files: 'tab next pane',
    prompt: isMenuOpen ? '↑ ↓ choose   enter run   esc close' : isBusy ? '/ commands   esc stop' : '/ commands   tab panes',
  }[pane];
  const theme = THEMES[themeAt];
  const phonePane = pane === 'sessions' ? 'sessions' : pane === 'files' || pane === 'plan' ? 'files' : 'chat';
  const showSessions = !isPhone || phonePane === 'sessions';
  const showChat = !isPhone || phonePane === 'chat';
  const showSide = !isPhone || phonePane === 'files';
  const folders = [...new Set(sessions.map(item => item.folder))];

  const planPane = (
    <PaneBox title="Plan" kind="short" isOn={pane === 'plan'} isAlone={false}>
      <div {...stylex.props(s.paneBody)}>
        {session.plan.length === 0 && <span {...stylex.props(s.dim)}>No plan for this one.</span>}
        {session.plan.map((step, i) => {
          const isDone = i < stepsDone;
          const isNow = i === stepsDone && (isBusy || session.isWaiting === true);
          return (
            <div key={step} {...stylex.props(s.step)}>
              <span {...stylex.props(isDone ? s.good : isNow ? s.warm : s.dim)}>{isDone ? '✓' : isNow ? '›' : '·'}</span>
              <span {...stylex.props(isDone ? s.dim : isNow && s.bright)}>{step}</span>
            </div>
          );
        })}
      </div>
    </PaneBox>
  );
  const filesPane = (
    <PaneBox title="Changed" kind="side" isOn={pane === 'files'} isAlone={false}>
      <div {...stylex.props(s.paneBody)}>
        {files.length === 0 && <span {...stylex.props(s.dim)}>Nothing yet.</span>}
        {files.map(file => (
          <div key={file.target} {...stylex.props(s.file)}>
            <span {...stylex.props(s.fileName)}>{file.target}</span>
            <span {...stylex.props(s.good)}>+{file.added}</span>
            {(file.removed ?? 0) > 0 && <span {...stylex.props(s.bad)}>−{file.removed}</span>}
          </div>
        ))}
      </div>
    </PaneBox>
  );

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <div
        ref={stage}
        role="application"
        aria-label="Tern, a coding agent in the terminal"
        tabIndex={0}
        style={theme as CSSProperties}
        onKeyDown={onKeyDown}
        {...stylex.props(s.stage)}>
        <div {...stylex.props(s.titleBar)}>
          <span>
            <span {...stylex.props(s.main)}>◣</span> tern
          </span>
          <span>~/orchard/{session.folder}</span>
          <span />
        </div>

        <div role="tablist" aria-label="Panes" {...stylex.props(s.tabs)}>
          {(['sessions', 'chat', 'files'] as const).map(id => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={phonePane === id}
              onClick={() => setPane(id)}
              {...stylex.props(s.tab, phonePane === id && s.tabOn)}>
              {id}
            </button>
          ))}
        </div>

        <div {...stylex.props(s.screen)}>
          {showSessions && (
            <PaneBox title="Sessions" kind="sessions" isOn={pane === 'sessions'} isAlone={isPhone}>
              <div {...stylex.props(s.paneBody)}>
                {folders.map((folder, f) => (
                  <div key={folder}>
                    <div {...stylex.props(s.folder, f === 0 && s.folderFirst)}>{folder}/</div>
                    {sessions
                      .filter(item => item.folder === folder)
                      .map(item => {
                        const isLive = isRunning(runs[item.id]);
                        const isCursor = pane === 'sessions' && item.id === cursorId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            tabIndex={-1}
                            aria-current={item.id === openId}
                            onClick={() => {
                              openSession(item.id);
                              setPane(isPhone ? 'chat' : 'sessions');
                            }}
                            {...stylex.props(s.session, item.id === openId && s.sessionOpen, isCursor && s.sessionCursor)}>
                            <span
                              {...stylex.props(
                                s.glyph,
                                !isCursor && (isLive ? s.main : item.isWaiting ? s.warm : item.isUnread ? s.main : s.dim),
                              )}>
                              {isLive ? SPINNER[(runs[item.id]?.tick ?? 0) % SPINNER.length] : item.isWaiting ? '?' : item.isUnread ? '●' : ' '}
                            </span>
                            <span {...stylex.props(s.sessionTitle)}>{item.title}</span>
                            <span {...stylex.props(!isCursor && s.dim)}>{item.when}</span>
                          </button>
                        );
                      })}
                  </div>
                ))}
              </div>
            </PaneBox>
          )}

          {showChat && (
            <PaneBox title={session.title} kind="chat" isOn={pane === 'chat'} isAlone={false}>
              <div ref={scroller} role="log" {...stylex.props(s.paneBody)}>
                {drawn.length === 0 && <span {...stylex.props(s.dim)}>Say what you want done.</span>}
                {drawn.map((item, i) => {
                  const {entry, progress} = item;
                  const isFirst = i === 0;
                  if (entry.kind === 'tool') {
                    const isStart = drawn[i - 1]?.entry.kind !== 'tool';
                    const isLast = drawn[i + 1]?.entry.kind !== 'tool';
                    return (
                      <div key={i} {...stylex.props(isStart && s.tools)}>
                        <ToolCall
                          drawn={item}
                          tick={tick}
                          isLast={isLast}
                          isCursor={pane === 'chat' && toolAt === i}
                          isOpen={isOpenTool(i)}
                          onToggle={() => toggle(i)}
                        />
                      </div>
                    );
                  }
                  if (entry.kind === 'note') {
                    return (
                      <div key={i} {...stylex.props(s.entry, s.noteRow)}>
                        <span {...stylex.props(s.noteLine)} />
                        {entry.text}
                        <span {...stylex.props(s.noteLine)} />
                      </div>
                    );
                  }
                  if (entry.kind === 'you') {
                    return (
                      <div key={i} {...stylex.props(s.entry, isFirst && s.entryFirst, s.you)}>
                        <span {...stylex.props(s.youMark)}>›</span>
                        <span {...stylex.props(s.wrap, s.bright)}>{entry.text}</span>
                      </div>
                    );
                  }
                  const text = entry.text.slice(0, Math.ceil(progress * entry.text.length));
                  return (
                    <div key={i} {...stylex.props(s.entry, isFirst && s.entryFirst, s.say)}>
                      <span {...stylex.props(s.main)}>◣</span>
                      <span {...stylex.props(s.wrap)}>
                        {text}
                        {progress < 1 && isBusy && <span {...stylex.props(s.caret)} />}
                      </span>
                    </div>
                  );
                })}
                {run?.isStopped && <div {...stylex.props(s.entry, s.warm)}>Stopped. Say how to go on.</div>}
              </div>
            </PaneBox>
          )}

          {showSide && (
            <div {...stylex.props(s.side, isPhone && s.paneAlone)}>
              {planPane}
              {filesPane}
            </div>
          )}
        </div>

        <div {...stylex.props(s.promptWrap)}>
          {isMenuOpen && (
            <div role="listbox" aria-label="Commands" {...stylex.props(s.menu)}>
              {commands.length === 0 && <div {...stylex.props(s.none)}>No command starts with {draft}</div>}
              {commands.map((item, i) => {
                const isOn = i === Math.min(pick, commands.length - 1);
                return (
                  <button
                    key={item.name}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isOn}
                    onPointerMove={() => setPick(i)}
                    onClick={() => runCommand(item.name)}
                    {...stylex.props(s.command, isOn && s.commandOn)}>
                    <span {...stylex.props(!isOn && s.main)}>{item.name}</span>
                    <span {...stylex.props(!isOn && s.dim)}>{item.what}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div {...stylex.props(s.prompt, pane === 'prompt' && s.paneOn)}>
            <span {...stylex.props(s.main)}>›</span>
            <input
              ref={input}
              aria-label="Message"
              autoComplete="off"
              spellCheck={false}
              placeholder={isPhone ? 'Say something' : isBusy ? 'Say something, or press esc to stop' : 'Say what to do next, or type /'}
              value={draft}
              onFocus={() => setPane('prompt')}
              onChange={event => {
                setDraft(event.target.value);
                setPick(0);
              }}
              {...stylex.props(s.input)}
            />
          </div>
        </div>

        <div role="status" {...stylex.props(s.status)}>
          <span {...stylex.props(s.mode, mode === 'WAITING' && s.modeWait, (mode === 'READY' || mode === 'STOPPED') && s.modeQuiet)}>
            {mode}
          </span>
          <span {...stylex.props(s.notPhone)}>{isSmall ? 'tern-small' : 'tern-large'}</span>
          <span>
            <Meter percent={session.context} />
            {session.context}%
          </span>
          <span {...stylex.props(s.grow)} />
          <span {...stylex.props(s.notPhone)}>{hint}</span>
        </div>

        <div {...stylex.props(s.keys)}>
          <button type="button" onClick={escape} {...stylex.props(s.key)}>
            esc
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft('/');
              setPane('prompt');
            }}
            {...stylex.props(s.key)}>
            /
          </button>
          <button type="button" aria-label="Up" onClick={() => move(-1)} {...stylex.props(s.key)}>
            ↑
          </button>
          <button type="button" aria-label="Down" onClick={() => move(1)} {...stylex.props(s.key)}>
            ↓
          </button>
          <button type="button" onClick={enter} {...stylex.props(s.key)}>
            enter
          </button>
        </div>
      </div>
      <div {...stylex.props(s.caption)}>
        <Text type="supporting" color="secondary">
          Click the terminal, then use the keyboard. Tab moves between panes and / opens commands.
        </Text>
      </div>
    </div>
  );
}
`;export{e as default};