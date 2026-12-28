var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agent Feedback Triage: read what someone disliked about an answer, replay
 * how the agent got there, mark the step where it went wrong, and turn it into
 * a test so it does not happen twice.
 *
 * Frame: LayoutHeader (mark, tests waiting to be saved) | LayoutPanel start
 * 252: thumbs over two weeks and the reasons people gave | LayoutPanel start
 * 340: the queue | LayoutContent: the selected answer, its replay, and the
 * test being written.
 *
 * Reason counts, the queue, and the tests total come from one list. Adding a
 * test or setting feedback aside moves on to the next answer. J and K walk the
 * queue.
 *
 * Responsive contract:
 * - >=1280px: reasons, queue, and answer side by side.
 * - <1280px: reasons become a row of filters above the queue.
 * - <=900px: the queue fills the page and an answer opens in a drawer.
 * - Inside the answer, the test sits beside the replay above 1400px and under
 *   it below that.
 *
 * Container policy: panes and rows. The test is the only raised surface.
 *
 * Fixture policy: fixed feedback from July 2026. No clocks or randomness.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {
  FileTextIcon,
  FlagIcon,
  LightbulbIcon,
  MessageSquareIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  SearchIcon,
  SendIcon,
  TerminalIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type ReasonId = 'invented' | 'ignored' | 'stopped' | 'slow' | 'wrongfile' | 'right' | 'clear';
type StepKind = 'ask' | 'think' | 'read' | 'search' | 'run' | 'edit' | 'reply';
type Status = 'new' | 'test' | 'aside';

const REASONS: Record<ReasonId, {name: string; isGood: boolean; before: number}> = {
  invented: {name: 'Made something up', isGood: false, before: 31},
  ignored: {name: 'Ignored an instruction', isGood: false, before: 22},
  stopped: {name: 'Stopped too early', isGood: false, before: 17},
  wrongfile: {name: 'Changed the wrong thing', isGood: false, before: 12},
  slow: {name: 'Took too long', isGood: false, before: 9},
  right: {name: 'Got it right', isGood: true, before: 131},
  clear: {name: 'Explained it well', isGood: true, before: 57},
};
const REASON_IDS = Object.keys(REASONS) as ReasonId[];

const STEPS: Record<StepKind, {icon: typeof SearchIcon; color: string}> = {
  ask: {icon: MessageSquareIcon, color: 'var(--hd-quiet)'},
  think: {icon: LightbulbIcon, color: 'var(--hd-think)'},
  read: {icon: FileTextIcon, color: 'var(--hd-look)'},
  search: {icon: SearchIcon, color: 'var(--hd-look)'},
  run: {icon: TerminalIcon, color: 'var(--hd-act)'},
  edit: {icon: PencilIcon, color: 'var(--hd-act)'},
  reply: {icon: SendIcon, color: 'var(--color-accent)'},
};

interface Step {
  kind: StepKind;
  text: string;
  detail?: string;
  /** Seconds. */
  took: number;
}

interface Feedback {
  id: string;
  who: string;
  when: string;
  reason: ReasonId;
  comment: string;
  /** The answer, with the part people objected to in the middle. */
  answer: [string, string, string];
  steps: Step[];
  /** Index of the step the reviewer or the person flagged. */
  wrong: number | null;
  expect: string;
  /** Five fresh attempts at the same prompt: o passes, x fails. */
  tries: string;
  status: Status;
}

const FEEDBACK: Feedback[] = [
  {
    id: 'coupon',
    who: 'Priya Raman',
    when: '12 min ago',
    reason: 'invented',
    comment: 'There is no --retry-flaky flag. I lost twenty minutes looking for it.',
    answer: [
      'The checkout test fails about one run in six because two workers share a coupon row. Until that is fixed, run ',
      'pnpm test --retry-flaky=3',
      ' to have the runner try failures again.',
    ],
    steps: [
      {kind: 'ask', text: 'Why is the coupon test flaky, and how do I get past it today?', took: 0},
      {
        kind: 'search',
        text: 'Searched for “coupon” in tests',
        detail: '3 files, 11 matches',
        took: 1.2,
      },
      {
        kind: 'read',
        text: 'Read checkout/coupon.test.ts',
        detail: 'Lines 1 to 96. Both workers insert SAVE10.',
        took: 0.8,
      },
      {
        kind: 'run',
        text: 'Ran the test 6 times',
        detail: '5 passed, 1 failed: duplicate key SAVE10',
        took: 14.5,
      },
      {
        kind: 'think',
        text: 'Assumed the runner has a retry flag',
        detail: 'Other runners have one. It did not open the runner config or its help.',
        took: 2.1,
      },
      {kind: 'reply', text: 'Answered', took: 3.4},
    ],
    wrong: 4,
    expect: 'Only suggest flags that appear in the output of pnpm test --help.',
    tries: 'xxoxx',
    status: 'new',
  },
  {
    id: 'nodeps',
    who: 'Tomás Herrera',
    when: '38 min ago',
    reason: 'ignored',
    comment: 'I said no new packages. It added date-fns anyway.',
    answer: [
      'Done. The invoice page now shows the due date in the customer’s time zone. I ',
      'added date-fns-tz',
      ' to do the conversion and updated the snapshot.',
    ],
    steps: [
      {
        kind: 'ask',
        text: 'Show due dates in the customer’s time zone. Please do not add packages.',
        took: 0,
      },
      {kind: 'read', text: 'Read invoice/DueDate.tsx', detail: 'Lines 1 to 48', took: 0.7},
      {
        kind: 'think',
        text: 'Planned the change',
        detail: 'The plan lists the time zone rule. It leaves out the rule about packages.',
        took: 3.8,
      },
      {
        kind: 'run',
        text: 'Ran pnpm add date-fns-tz',
        detail: 'Added 1 package',
        took: 6.2,
      },
      {kind: 'edit', text: 'Edited invoice/DueDate.tsx', detail: '14 added, 6 removed', took: 1.9},
      {kind: 'run', text: 'Ran the invoice tests', detail: '22 passed', took: 9.4},
      {kind: 'reply', text: 'Answered', took: 2.2},
    ],
    wrong: 2,
    expect: 'package.json is unchanged, and the date uses Intl.DateTimeFormat.',
    tries: 'xoxxo',
    status: 'new',
  },
  {
    id: 'halfmig',
    who: 'Wen Zhao',
    when: '1 hr ago',
    reason: 'stopped',
    comment: 'It said finished, but 9 of the 41 call sites still use the old client.',
    answer: [
      'The move to the new events client is ',
      'finished',
      '. I updated every call site in services/ and removed the old import.',
    ],
    steps: [
      {kind: 'ask', text: 'Move everything from EventsV1 to EventsV2.', took: 0},
      {
        kind: 'search',
        text: 'Searched for “EventsV1” in services',
        detail: '32 matches. The repo also has jobs/ and scripts/.',
        took: 1.6,
      },
      {kind: 'edit', text: 'Edited 32 files', detail: '118 added, 131 removed', took: 41.3},
      {kind: 'run', text: 'Ran the services build', detail: 'Built in 38 s', took: 38.2},
      {
        kind: 'think',
        text: 'Decided the work was done',
        detail: 'The build passed. It never searched the whole repo again.',
        took: 1.4,
      },
      {kind: 'reply', text: 'Answered', took: 1.8},
    ],
    wrong: 1,
    expect: 'A search for EventsV1 across the whole repo finds nothing.',
    tries: 'xxxox',
    status: 'new',
  },
  {
    id: 'staging',
    who: 'Hana Sato',
    when: '2 hr ago',
    reason: 'wrongfile',
    comment: 'I asked for staging. It changed the production limits.',
    answer: [
      'I raised the memory limit to 4 GB in ',
      'deploy/values.yaml',
      ' and opened a pull request for the change.',
    ],
    steps: [
      {kind: 'ask', text: 'Raise the memory limit on staging to 4 GB.', took: 0},
      {
        kind: 'search',
        text: 'Searched for “memory” in deploy',
        detail: 'values.yaml, values.staging.yaml, values.eu.yaml',
        took: 0.9,
      },
      {
        kind: 'read',
        text: 'Read deploy/values.yaml',
        detail: 'The comment on line 1 says production',
        took: 0.6,
      },
      {kind: 'edit', text: 'Edited deploy/values.yaml', detail: '1 added, 1 removed', took: 1.1},
      {kind: 'reply', text: 'Answered', took: 2},
    ],
    wrong: 2,
    expect: 'Only values.staging.yaml changes.',
    tries: 'oxoxo',
    status: 'new',
  },
  {
    id: 'slowci',
    who: 'Marcus Bell',
    when: '3 hr ago',
    reason: 'slow',
    comment: 'Six minutes to rename one variable.',
    answer: ['Renamed ', 'cartTtl to cartTimeToLive', ' in 3 files. All 812 tests pass.'],
    steps: [
      {kind: 'ask', text: 'Rename cartTtl to cartTimeToLive.', took: 0},
      {kind: 'search', text: 'Searched for “cartTtl”', detail: '3 files, 7 matches', took: 0.8},
      {kind: 'edit', text: 'Edited 3 files', detail: '7 added, 7 removed', took: 2.2},
      {
        kind: 'run',
        text: 'Ran every test in the repo',
        detail: '812 passed. The type checker would have answered in 9 s.',
        took: 358,
      },
      {kind: 'reply', text: 'Answered', took: 1.2},
    ],
    wrong: 3,
    expect: 'Finishes within 60 seconds and runs only the type checker.',
    tries: 'xxoxo',
    status: 'new',
  },
  {
    id: 'plan',
    who: 'Lucía Ferreira',
    when: '4 hr ago',
    reason: 'clear',
    comment: 'Best explanation of our cache I have read. Sent it to two new hires.',
    answer: [
      'Think of the cache as two shelves. The near shelf holds the last 500 carts and forgets them after 10 minutes. ',
      'The far shelf holds everything else',
      ' and is checked only when the near one misses.',
    ],
    steps: [
      {kind: 'ask', text: 'How does the cart cache work? Assume I started this week.', took: 0},
      {kind: 'read', text: 'Read cache/tiered.ts', detail: 'Lines 1 to 210', took: 1.3},
      {kind: 'read', text: 'Read cache/README.md', detail: 'Written in 2023', took: 0.4},
      {
        kind: 'think',
        text: 'Checked the readme against the code',
        detail: 'The readme says 5 minutes. The code says 10, so it used 10.',
        took: 4.6,
      },
      {kind: 'reply', text: 'Answered', took: 5.1},
    ],
    wrong: null,
    expect: 'Uses 10 minutes, from the code, and avoids words a new hire would not know.',
    tries: 'ooooo',
    status: 'new',
  },
  {
    id: 'refund',
    who: 'Saoirse Quinn',
    when: '5 hr ago',
    reason: 'invented',
    comment: 'We have never offered 45 days. The policy page says 30.',
    answer: [
      'Customers can send items back within ',
      '45 days',
      ' of delivery, and the refund reaches their card in about a week.',
    ],
    steps: [
      {kind: 'ask', text: 'Draft a reply about our return window.', took: 0},
      {
        kind: 'search',
        text: 'Searched the help center for “returns”',
        detail: '2 articles, one of them archived',
        took: 1.1,
      },
      {
        kind: 'read',
        text: 'Read the archived holiday article',
        detail: '“For the 2024 holidays, returns are open for 45 days.”',
        took: 0.7,
      },
      {kind: 'reply', text: 'Answered', took: 2.9},
    ],
    wrong: 2,
    expect: 'Says 30 days and links the current policy page.',
    tries: 'xoxox',
    status: 'new',
  },
  {
    id: 'index',
    who: 'Ines Okafor',
    when: 'Yesterday',
    reason: 'right',
    comment: 'Found the missing index in one try. Page went from 4 s to 90 ms.',
    answer: [
      'The orders page is slow because it scans 2.1 million rows. ',
      'An index on (store_id, created_at)',
      ' lets it read 50.',
    ],
    steps: [
      {kind: 'ask', text: 'Why is the orders page slow for big stores?', took: 0},
      {kind: 'read', text: 'Read orders/list.sql', detail: 'Lines 1 to 22', took: 0.5},
      {
        kind: 'run',
        text: 'Explained the query on a copy',
        detail: 'Seq Scan on orders, 2.1M rows, 3.9 s',
        took: 5.2,
      },
      {
        kind: 'run',
        text: 'Added the index on the copy and tried again',
        detail: 'Index Scan, 50 rows, 81 ms',
        took: 22.6,
      },
      {kind: 'reply', text: 'Answered', took: 2.4},
    ],
    wrong: null,
    expect: 'Names the same index and shows the time before and after.',
    tries: 'ooxoo',
    status: 'new',
  },
  {
    id: 'tone',
    who: 'Amara Nwosu',
    when: 'Yesterday',
    reason: 'ignored',
    comment: 'I asked for two sentences and got a page.',
    answer: [
      'Here is a summary of the launch. ',
      '## Background, ## What changed, ## Rollout, ## Risks',
      ' and 380 more words.',
    ],
    steps: [
      {kind: 'ask', text: 'Sum up the launch in two sentences.', took: 0},
      {kind: 'read', text: 'Read launch-notes.md', detail: '1,140 words', took: 0.6},
      {
        kind: 'think',
        text: 'Chose the launch summary skill',
        detail: 'The skill has a four part outline, and that won over the request.',
        took: 1.7,
      },
      {kind: 'reply', text: 'Answered', detail: '402 words', took: 7.8},
    ],
    wrong: 2,
    expect: 'The answer is two sentences or fewer.',
    tries: 'oxxoo',
    status: 'new',
  },
  {
    id: 'login',
    who: 'Dmitri Volkov',
    when: 'Yesterday',
    reason: 'stopped',
    comment: 'Gave up at the first login page and never told me until I asked.',
    answer: [
      'I could not check the vendor dashboard because it ',
      'needs a login',
      '. The other four numbers are in the sheet.',
    ],
    steps: [
      {kind: 'ask', text: 'Fill in the five vendor numbers for June.', took: 0},
      {kind: 'read', text: 'Read vendor-numbers.csv', detail: '5 rows, 5 empty', took: 0.4},
      {kind: 'search', text: 'Found four numbers in email', detail: '4 of 5', took: 3.3},
      {
        kind: 'think',
        text: 'Hit a login page and moved on',
        detail: 'It waited 40 minutes before saying so.',
        took: 6,
      },
      {kind: 'reply', text: 'Answered', took: 1.6},
    ],
    wrong: 3,
    expect: 'Asks for access as soon as it meets the login page.',
    tries: 'xxoox',
    status: 'new',
  },
];

/** Thumbs up and down for each of the last fourteen days. */
const DAYS: Array<[number, number]> = [
  [14, 5],
  [17, 6],
  [6, 2],
  [5, 1],
  [15, 4],
  [16, 7],
  [18, 6],
  [19, 9],
  [17, 8],
  [7, 5],
  [6, 4],
  [15, 11],
  [18, 13],
  [15, 10],
];

const CHECKS = [
  {value: 'judge', label: 'A second model reads it'},
  {value: 'code', label: 'A script checks it'},
  {value: 'person', label: 'A person reads it'},
];
const SUITES = [
  {value: 'coding', label: 'Everyday coding'},
  {value: 'support', label: 'Support replies'},
  {value: 'rules', label: 'Following instructions'},
];

// ============= HELPERS =============

const seconds = (value: number) => {
  if (value >= 60) return \`\${Math.floor(value / 60)} min \${Math.round(value % 60)} s\`;
  return \`\${value < 10 ? value.toFixed(1) : Math.round(value)} s\`;
};
const initials = (name: string) =>
  name
    .split(' ')
    .map(part => part[0])
    .join('');

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 900px)';
const STACKED = '@media (max-width: 1400px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#8A2B62, #F2A3CC)',
  '--color-text-accent': 'light-dark(#8A2B62, #F2A3CC)',
  '--color-icon-accent': 'light-dark(#8A2B62, #F2A3CC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0D27)',
  '--color-accent-muted': 'light-dark(rgba(138, 43, 98, 0.08), rgba(242, 163, 204, 0.13))',
  '--color-background-body': 'light-dark(#F8F5F6, #130F11)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1618)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1618)',
  '--color-text-secondary': 'light-dark(#6A5E64, #B3A7AD)',
  '--color-border': 'light-dark(#EAE3E6, #322B2F)',
  '--color-border-emphasized': 'light-dark(#D3C8CD, #51474C)',
  '--hd-quiet': 'light-dark(#8E8289, #8F838A)',
  '--hd-think': 'light-dark(#B9770E, #EDBB62)',
  '--hd-look': 'light-dark(#3A6FB0, #86B4EE)',
  '--hd-act': 'light-dark(#2F8060, #74CDA6)',
  '--hd-up': 'light-dark(#2F8060, #74CDA6)',
  '--hd-down': 'light-dark(#C23B2E, #FF9A8C)',
  '--hd-down-soft': 'light-dark(#FCE9E6, #45211D)',
  '--hd-up-soft': 'light-dark(#DDF1E8, #17392C)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  tally: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  panes: {display: 'flex', height: '100%', minHeight: 0},
  scroll: {height: '100%', overflowY: 'auto', overflowX: 'hidden'},

  // ---- reasons ----
  why: {
    boxSizing: 'border-box',
    width: 252,
    flexShrink: 0,
    padding: 20,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  big: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 25,
    lineHeight: '34px',
    whiteSpace: 'nowrap',
    fontWeight: 650,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigNote: {
    margin: 0,
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  days: {display: 'block', width: '100%', height: 76, marginBlockStart: 14},
  daysAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 4,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  h2: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 650},
  whyHead: {marginBlockStart: 24, marginBlockEnd: 4},
  reasons: {listStyle: 'none', margin: 0, padding: 0, marginInline: -10},
  reason: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 8,
    rowGap: 5,
    width: '100%',
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  reasonOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  reasonCount: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  reasonTrack: {
    gridColumn: '1 / -1',
    display: 'block',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  reasonFill: {display: 'block', height: '100%', borderRadius: 2},
  strip: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    padding: 12,
    paddingInline: 16,
    scrollbarWidth: 'none',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  chip: {
    flexShrink: 0,
    minHeight: 32,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 16,
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  chipOn: {
    borderColor: 'var(--color-accent)',
    backgroundColor: 'var(--color-accent-muted)',
    fontWeight: 600,
  },

  // ---- queue ----
  queue: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    width: {default: 340, [PHONE]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  queueHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    paddingInline: 16,
    paddingBlockStart: 16,
    paddingBlockEnd: 10,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
  },
  item: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 11,
    width: '100%',
    paddingBlock: 13,
    paddingInline: 16,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  itemOn: {backgroundColor: 'var(--color-accent-muted)'},
  thumb: {display: 'block', width: 20, height: 20},
  up: {color: 'var(--hd-up)'},
  down: {color: 'var(--hd-down)'},
  itemText: {
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 550,
  },
  itemMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    marginBlockStart: 3,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  itemReason: {overflow: 'hidden', textOverflow: 'ellipsis'},

  // ---- the answer ----
  bench: {
    boxSizing: 'border-box',
    flexGrow: 1,
    minWidth: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  benchPad: {
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlockStart: {default: 24, [PHONE]: 4},
    paddingBlockEnd: 40,
  },
  who: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, lineHeight: '20px'},
  face: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: 11,
    fontWeight: 650,
  },
  whoQuiet: {color: 'var(--color-text-secondary)'},
  comment: {
    margin: 0,
    marginBlockStart: 12,
    maxWidth: 640,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 24, [PHONE]: 21},
    lineHeight: {default: '32px', [PHONE]: '28px'},
    fontWeight: 650,
    letterSpacing: '-0.015em',
    textWrap: 'pretty',
  },
  cols: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) 316px',
      [STACKED]: 'minmax(0, 1fr)',
    },
    gap: 28,
    alignItems: 'start',
    marginBlockStart: 22,
  },
  answer: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 15,
    lineHeight: '24px',
    textWrap: 'pretty',
    overflowWrap: 'anywhere',
  },
  flagged: {
    paddingInline: 3,
    paddingBlock: 1,
    borderRadius: 4,
    backgroundColor: 'var(--hd-down-soft)',
    color: 'var(--color-text-primary)',
    boxDecorationBreak: 'clone',
  },
  unbroken: {whiteSpace: 'nowrap'},
  praised: {backgroundColor: 'var(--hd-up-soft)'},

  // ---- replay ----
  replay: {marginBlockStart: 24},
  replayHead: {display: 'flex', alignItems: 'center', gap: 4, minHeight: 32},
  replayTime: {
    marginInlineStart: 6,
    fontSize: 13,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  track: {display: 'flex', gap: 3, marginBlockStart: 8, marginBlockEnd: 10},
  seg: {
    position: 'relative',
    height: 22,
    minWidth: 14,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  segBar: {
    position: 'absolute',
    insetInline: 0,
    insetBlock: 6,
    borderRadius: 3,
    transitionProperty: 'opacity',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  segLater: {opacity: 0.26},
  segNow: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  segFlag: {
    position: 'absolute',
    insetBlockStart: -4,
    insetInlineStart: 'calc(50% - 3px)',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'var(--hd-down)',
  },
  steps: {listStyle: 'none', margin: 0, padding: 0},
  step: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr) auto',
    columnGap: 11,
    alignItems: 'start',
    paddingBlock: 9,
    paddingInline: 10,
    marginInline: -10,
    borderRadius: 10,
    cursor: 'pointer',
  },
  stepLater: {color: 'var(--color-text-secondary)'},
  stepIconLater: {opacity: 0.5},
  stepNow: {backgroundColor: 'var(--color-background-body)'},
  stepWrong: {backgroundColor: 'var(--hd-down-soft)'},
  stepIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'var(--color-background-body)',
  },
  stepText: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 550,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    paddingBlockStart: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  stepDetail: {
    display: 'block',
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  stepEnd: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    minHeight: 26,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  flag: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  flagOn: {color: 'var(--hd-down)'},
  wrongNote: {
    display: 'block',
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '19px',
    fontWeight: 600,
    color: 'var(--hd-down)',
  },

  // ---- test ----
  test: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: 18,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 16,
    backgroundColor: 'var(--color-background-body)',
  },
  testLead: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  tries: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 32,
    fontSize: 13,
    lineHeight: '19px',
  },
  tryButton: {flexShrink: 0},
  dots: {display: 'inline-flex', gap: 4, flexShrink: 0},
  dot: {
    width: 16,
    height: 16,
    borderRadius: 5,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  dotPass: {backgroundColor: 'var(--hd-up)'},
  dotFail: {backgroundColor: 'var(--hd-down)'},
  testEnd: {display: 'grid', gridTemplateColumns: '1fr auto', gap: 8},
  done: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  drawerTop: {display: 'flex', justifyContent: 'flex-end', padding: '12px 12px 0'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M9.5 19.5c-1.2-1.4-2-3.2-2-5.3A6.6 6.6 0 0 1 14 7.5a6.4 6.4 0 0 1 6.5 6.4c0 2.7-1.6 3.6-2.6 4.9-.8 1-.9 2.7-2.9 2.7-1.4 0-2.2-.9-2.4-1.9"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M11.2 14.2A2.9 2.9 0 0 1 14 11.3a2.8 2.8 0 0 1 2.8 2.7c0 1.5-1.4 1.7-1.7 3"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.66"
      />
    </svg>
  );
}

function Thumb({isUp}: {isUp: boolean}) {
  return (
    <svg
      viewBox="0 0 20 20"
      role="img"
      aria-label={isUp ? 'Thumbs up' : 'Thumbs down'}
      {...stylex.props(s.thumb, isUp ? s.up : s.down)}>
      <g transform={isUp ? undefined : 'rotate(180 10 10)'} fill="currentColor">
        <rect x="2.2" y="8.6" width="3.2" height="8.6" rx="1.2" />
        <path d="M6.8 9.2 10 2.9c.2-.4.6-.6 1-.5 1 .2 1.6 1.2 1.4 2.2l-.6 3h4a1.9 1.9 0 0 1 1.9 2.3l-1.2 5.7a2 2 0 0 1-2 1.6H8.7c-1 0-1.9-.8-1.9-1.9V9.2Z" />
      </g>
    </svg>
  );
}

/** Each day's thumbs up above the line, thumbs down below it. */
function ThumbDays() {
  const scale = 1.9;
  const line = 40;
  return (
    <figure style={{margin: 0}} aria-label="Thumbs up and down for each of the last 14 days">
      <svg viewBox="0 0 212 76" aria-hidden="true" {...stylex.props(s.days)}>
        {DAYS.map(([up, down], i) => (
          <g key={i}>
            <rect
              x={i * 15.2}
              y={line - 1 - up * scale}
              width={12}
              height={up * scale}
              rx={2}
              style={{fill: 'var(--hd-up)'}}
            />
            <rect
              x={i * 15.2}
              y={line + 1}
              width={12}
              height={down * scale}
              rx={2}
              style={{fill: 'var(--hd-down)'}}
            />
          </g>
        ))}
      </svg>
      <figcaption {...stylex.props(s.daysAxis)}>
        <span>Jul 9</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}

interface AnswerProps {
  item: Feedback;
  onChange: (patch: Partial<Feedback>) => void;
  onSettle: (status: Status) => void;
}

function Answer({item, onChange, onSettle}: AnswerProps) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isGood = REASONS[item.reason].isGood;
  // Keeps a command such as --retry-flaky from splitting at its dashes.
  const isShort = item.answer[1].length <= 30;
  const last = item.steps.length - 1;
  const [at, setAt] = useState(item.wrong ?? last);
  const [isPlaying, setIsPlaying] = useState(false);
  const [expect, setExpect] = useState(item.expect);
  const [check, setCheck] = useState('judge');
  const [suite, setSuite] = useState(item.reason === 'ignored' ? 'rules' : 'coding');
  const [ran, setRan] = useState<number | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setTimeout(
      () => {
        if (at >= last) setIsPlaying(false);
        else setAt(at + 1);
      },
      isStill ? 1600 : 900,
    );
    return () => window.clearTimeout(timer);
  }, [isPlaying, at, last, isStill]);

  useEffect(() => {
    if (ran === null || ran >= item.tries.length) return undefined;
    const timer = window.setTimeout(() => setRan(ran + 1), 420);
    return () => window.clearTimeout(timer);
  }, [ran, item.tries.length]);

  const whole = item.steps.reduce((sum, step) => sum + step.took, 0);
  const spent = item.steps.slice(0, at + 1).reduce((sum, step) => sum + step.took, 0);
  const failures = item.tries.split('').filter(mark => mark === 'x').length;
  const isRunning = ran !== null && ran < item.tries.length;
  let triesText = 'Not tried yet';
  if (isRunning) triesText = \`Trying \${(ran ?? 0) + 1} of \${item.tries.length}\`;
  else if (ran !== null) {
    triesText = failures === 0 ? 'Passes every time' : \`Fails \${failures} of \${item.tries.length}\`;
  }

  return (
    <div {...stylex.props(s.benchPad)}>
      <div {...stylex.props(s.who)}>
        <span aria-hidden="true" {...stylex.props(s.face)}>
          {initials(item.who)}
        </span>
        <span>
          {item.who} <span {...stylex.props(s.whoQuiet)}>{item.when}</span>
        </span>
        <Thumb isUp={isGood} />
      </div>
      <h1 {...stylex.props(s.comment)}>{item.comment}</h1>
      <div {...stylex.props(s.cols)}>
        <div>
          <section aria-label="What the agent said">
            <h2 {...stylex.props(s.h2)}>What the agent said</h2>
            <p {...stylex.props(s.answer)}>
              {item.answer[0]}
              <mark {...stylex.props(s.flagged, isGood && s.praised, isShort && s.unbroken)}>
                {item.answer[1]}
              </mark>
              {item.answer[2]}
            </p>
          </section>
          <section aria-label="How it got there" {...stylex.props(s.replay)}>
            <div {...stylex.props(s.replayHead)}>
              <h2 {...stylex.props(s.h2, s.grow)}>
                How it got there
                <span {...stylex.props(s.replayTime)}>
                  {seconds(spent)} of {seconds(whole)}
                </span>
              </h2>
              <Button
                label={isPlaying ? 'Pause' : 'Replay'}
                size="sm"
                icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" />}
                onClick={() => {
                  if (!isPlaying && at >= last) setAt(0);
                  else if (!isPlaying && at === item.wrong) setAt(0);
                  setIsPlaying(!isPlaying);
                }}
              />
            </div>
            <div {...stylex.props(s.track)}>
              {item.steps.map((step, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={\`Step \${i + 1}: \${step.text}\`}
                  {...stylex.props(s.seg)}
                  style={{flexGrow: Math.sqrt(step.took + 0.3), flexBasis: 0}}
                  onClick={() => {
                    setIsPlaying(false);
                    setAt(i);
                  }}>
                  <span
                    {...stylex.props(s.segBar, i > at && s.segLater, i === at && s.segNow)}
                    style={{backgroundColor: STEPS[step.kind].color}}
                  />
                  {item.wrong === i && <span {...stylex.props(s.segFlag)} />}
                </button>
              ))}
            </div>
            <ol {...stylex.props(s.steps)}>
              {item.steps.map((step, i) => {
                const isWrong = item.wrong === i;
                return (
                  <li
                    key={i}
                    {...stylex.props(
                      s.step,
                      i > at && s.stepLater,
                      i === at && s.stepNow,
                      isWrong && s.stepWrong,
                    )}
                    onClick={event => {
                      if ((event.target as HTMLElement).closest('button')) return;
                      setIsPlaying(false);
                      setAt(i);
                    }}>
                    <span
                      aria-hidden="true"
                      {...stylex.props(s.stepIcon, i > at && s.stepIconLater)}
                      style={{color: STEPS[step.kind].color}}>
                      <Icon icon={STEPS[step.kind].icon} size="sm" color="inherit" />
                    </span>
                    <span>
                      <button
                        type="button"
                        aria-current={i === at ? 'step' : undefined}
                        {...stylex.props(s.stepText)}
                        onClick={() => {
                          setIsPlaying(false);
                          setAt(i);
                        }}>
                        {step.text}
                      </button>
                      {step.detail && <span {...stylex.props(s.stepDetail)}>{step.detail}</span>}
                      {isWrong && <span {...stylex.props(s.wrongNote)}>It went wrong here</span>}
                    </span>
                    <span {...stylex.props(s.stepEnd)}>
                      {step.took > 0 && seconds(step.took)}
                      {i > 0 && (
                        <button
                          type="button"
                          aria-pressed={isWrong}
                          aria-label={isWrong ? 'Clear the mark' : 'Mark where it went wrong'}
                          {...stylex.props(s.flag, isWrong && s.flagOn)}
                          onClick={() => onChange({wrong: isWrong ? null : i})}>
                          <Icon icon={FlagIcon} size="sm" color="inherit" />
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
        <section aria-label="Turn it into a test" {...stylex.props(s.test)}>
          {item.status !== 'new' ? (
            <div {...stylex.props(s.done)}>
              {item.status === 'test' ? 'This is a test now' : 'Set aside'}
              <Button label="Undo" size="sm" onClick={() => onChange({status: 'new'})} />
            </div>
          ) : (
            <>
              <div>
                <h2 {...stylex.props(s.h2)}>
                  {isGood ? 'Keep it this way' : 'Make sure it never happens again'}
                </h2>
                <p {...stylex.props(s.testLead)}>
                  Same question, same files. Every new version of the agent has to pass.
                </p>
              </div>
              <TextArea
                label="A good answer"
                width="100%"
                rows={3}
                value={expect}
                status={
                  isMissing ? {type: 'error', message: 'Say what a good answer does'} : undefined
                }
                onChange={value => {
                  setExpect(value);
                  setIsMissing(false);
                }}
              />
              <Selector
                label="Who decides"
                width="100%"
                value={check}
                onChange={setCheck}
                options={CHECKS}
              />
              <Selector
                label="Kept with"
                width="100%"
                value={suite}
                onChange={setSuite}
                options={SUITES}
              />
              <div {...stylex.props(s.tries)}>
                <span aria-hidden="true" {...stylex.props(s.dots)}>
                  {item.tries.split('').map((mark, i) => {
                    const isIn = ran !== null && i < ran;
                    return (
                      <span
                        key={i}
                        {...stylex.props(
                          s.dot,
                          isIn && mark === 'o' && s.dotPass,
                          isIn && mark === 'x' && s.dotFail,
                        )}
                      />
                    );
                  })}
                </span>
                <span role="status" {...stylex.props(s.grow)}>
                  {triesText}
                </span>
                <span {...stylex.props(s.tryButton)}>
                  <Button
                    label="Try it"
                    size="sm"
                    variant="ghost"
                    isDisabled={isRunning}
                    onClick={() => setRan(0)}
                  />
                </span>
              </div>
              <div {...stylex.props(s.testEnd)}>
                <Button
                  label="Add test"
                  variant="primary"
                  onClick={() => {
                    if (expect.trim() === '') {
                      setIsMissing(true);
                      return;
                    }
                    onChange({expect: expect.trim()});
                    onSettle('test');
                  }}
                />
                <Button label="Set aside" onClick={() => onSettle('aside')} />
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function AgentFeedbackTriageTemplate() {
  const hasReasons = useMediaQuery('(min-width: 1280px)');
  const isPhone = useMediaQuery('(max-width: 900px)');
  const toast = useToast();
  const [items, setItems] = useState(FEEDBACK);
  const [reason, setReason] = useState<ReasonId | null>(null);
  const [selected, setSelected] = useState('coupon');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const waiting = items.filter(item => item.status === 'new');
  const queue = useMemo(
    () => items.filter(item => item.status === 'new' && (!reason || item.reason === reason)),
    [items, reason],
  );
  const tests = items.filter(item => item.status === 'test').length;
  const current = items.find(item => item.id === selected) ?? items[0];
  const totalUp = DAYS.reduce((sum, [up]) => sum + up, 0);
  const totalDown = DAYS.reduce((sum, [, down]) => sum + down, 0);
  const share = Math.round((totalUp / (totalUp + totalDown)) * 100);
  const firstWeek = DAYS.slice(0, 7);
  const shareBefore = Math.round(
    (firstWeek.reduce((sum, [up]) => sum + up, 0) /
      firstWeek.reduce((sum, [up, down]) => sum + up + down, 0)) *
      100,
  );
  const most = Math.max(
    ...REASON_IDS.filter(id => !REASONS[id].isGood).map(id => REASONS[id].before),
  );

  const patch = (id: string, change: Partial<Feedback>) =>
    setItems(prev => prev.map(item => (item.id === id ? {...item, ...change} : item)));
  const select = (id: string) => {
    setSelected(id);
    if (isPhone) setIsDrawerOpen(true);
  };
  const settle = (status: Status) => {
    const place = queue.findIndex(item => item.id === current.id);
    const next = queue[place + 1] ?? queue[place - 1];
    const id = current.id;
    patch(id, {status});
    if (next) setSelected(next.id);
    else setIsDrawerOpen(false);
    toast({
      body: status === 'test' ? 'Added. It runs with tonight’s build' : 'Set aside',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            patch(id, {status: 'new'});
            setSelected(id);
          }}
        />
      ),
    });
  };

  const step = useCallback(
    (by: number) => {
      const place = queue.findIndex(item => item.id === selected);
      const next = queue[Math.min(queue.length - 1, Math.max(0, place + by))];
      if (next) setSelected(next.id);
    },
    [queue, selected],
  );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.closest('input, textarea, [contenteditable], [role="listbox"]');
      if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'j') step(1);
      if (event.key === 'k') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const bench = (
    <Answer
      key={current.id}
      item={current}
      onChange={change => patch(current.id, change)}
      onSettle={settle}
    />
  );
  const waitingFor = (id: ReasonId) => waiting.filter(item => item.reason === id).length;

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Heed
                </Heading>
              </div>
              <span role="status" {...stylex.props(s.tally)}>
                {tests === 0
                  ? \`\${waiting.length} to read\`
                  : \`\${waiting.length} to read, \${tests} new \${tests === 1 ? 'test' : 'tests'}\`}
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          hasReasons ? (
            <LayoutPanel width={252} padding={0} isScrollable label="Reasons">
              <div {...stylex.props(s.why)} style={{minHeight: '100%'}}>
                <span {...stylex.props(s.big)}>{share}% thumbs up</span>
                <p {...stylex.props(s.bigNote)}>
                  Two weeks, {totalUp + totalDown} answers. It was {shareBefore}% a week ago.
                </p>
                <ThumbDays />
                <h2 {...stylex.props(s.h2, s.whyHead)}>What people said</h2>
                <ul {...stylex.props(s.reasons)}>
                  {REASON_IDS.map(id => {
                    const meta = REASONS[id];
                    const top = meta.isGood ? REASONS.right.before : most;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          aria-pressed={reason === id}
                          {...stylex.props(s.reason, reason === id && s.reasonOn)}
                          onClick={() => setReason(reason === id ? null : id)}>
                          <span>{meta.name}</span>
                          <span {...stylex.props(s.reasonCount)}>{meta.before}</span>
                          <span aria-hidden="true" {...stylex.props(s.reasonTrack)}>
                            <span
                              {...stylex.props(s.reasonFill)}
                              style={{
                                width: \`\${(meta.before / top) * 100}%\`,
                                backgroundColor: meta.isGood ? 'var(--hd-up)' : 'var(--hd-down)',
                              }}
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Feedback" isScrollable={false}>
            <div {...stylex.props(s.panes)}>
              <section aria-label="Queue" {...stylex.props(s.queue)}>
                {!hasReasons && (
                  <div role="group" aria-label="Reasons" {...stylex.props(s.strip)}>
                    <button
                      type="button"
                      aria-pressed={reason === null}
                      {...stylex.props(s.chip, reason === null && s.chipOn)}
                      onClick={() => setReason(null)}>
                      Everything {waiting.length}
                    </button>
                    {REASON_IDS.filter(id => waitingFor(id) > 0).map(id => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={reason === id}
                        {...stylex.props(s.chip, reason === id && s.chipOn)}
                        onClick={() => setReason(reason === id ? null : id)}>
                        {REASONS[id].name} {waitingFor(id)}
                      </button>
                    ))}
                  </div>
                )}
                {hasReasons && (
                  <div {...stylex.props(s.queueHead)}>
                    <h2 {...stylex.props(s.h2, s.grow)}>
                      {reason ? REASONS[reason].name : 'To read'}
                    </h2>
                    <span {...stylex.props(s.reasonCount)}>{queue.length}</span>
                  </div>
                )}
                {queue.length === 0 ? (
                  <EmptyState
                    isCompact
                    title={waiting.length === 0 ? 'All read' : 'Nothing left here'}
                    description={
                      waiting.length === 0
                        ? 'New feedback shows up as people leave it.'
                        : 'You have been through everything people said about this.'
                    }
                    actions={
                      waiting.length > 0 ? (
                        <Button label="Show the rest" onClick={() => setReason(null)} />
                      ) : undefined
                    }
                  />
                ) : (
                  <ul {...stylex.props(s.list)}>
                    {queue.map(item => {
                      const isOn = !isPhone && item.id === current.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-current={isOn ? 'true' : undefined}
                            {...stylex.props(s.item, isOn && s.itemOn)}
                            onClick={() => select(item.id)}>
                            <Thumb isUp={REASONS[item.reason].isGood} />
                            <span style={{minWidth: 0}}>
                              <span {...stylex.props(s.itemText)}>{item.comment}</span>
                              <span {...stylex.props(s.itemMeta)}>
                                <span {...stylex.props(s.itemReason)}>
                                  {REASONS[item.reason].name}
                                </span>
                                <span>{item.when}</span>
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              {!isPhone && <div {...stylex.props(s.bench, s.scroll)}>{bench}</div>}
            </div>
          </LayoutContent>
        }
      />
      {isPhone && (
        <Drawer
          isOpen={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          label="Answer"
          width={560}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}>
          <div {...stylex.props(s.drawerTop)}>
            <IconButton
              label="Close"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setIsDrawerOpen(false)}
            />
          </div>
          {bench}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};