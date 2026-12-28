var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Mission Control Kanban: every agent you have out, sorted by whether it needs
 * you.
 *
 * Frame: LayoutHeader (mark, search, hold all) | LayoutContent: the fleet's
 * token burn against the day's budget, then four lanes that share the width |
 * Drawer end 460: one agent, its steps, and a way to talk to it.
 *
 * A lane is a state, not a stage, so agents move themselves. Running agents
 * step through their work and spend tokens while you watch. Answering a waiting
 * agent, or fixing what blocks one, sends it back to Running. Holding one stops
 * its meter, and the burn drops with it.
 *
 * Responsive contract:
 * - >=1180px: four lanes side by side, each scrolling on its own.
 * - <1180px: lanes keep 300px and the board scrolls sideways.
 * - <=640px: one lane at a time, picked with tabs; the drawer is full width.
 *
 * Container policy: a card is one agent. Lanes have no box of their own.
 *
 * Color policy: tokens, plus one ink per state. Color only marks state.
 *
 * Fixture policy: fixed agents with scripted steps. A timer advances them; no
 * clocks, randomness, or network assets.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, PauseIcon, PlayIcon, SearchIcon, SquareIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type State = 'running' | 'waiting' | 'blocked' | 'done';

interface Step {
  kind: 'read' | 'edit' | 'run' | 'think' | 'you' | 'said';
  text: string;
}

interface Agent {
  id: string;
  name: string;
  repo: string;
  state: State;
  isHeld: boolean;
  /** Tokens spent and allowed, in thousands. */
  spent: number;
  limit: number;
  /** Thousands of tokens a minute while it runs. */
  pace: number;
  minutes: number;
  steps: Step[];
  /** What it does next, one per beat, over and over. */
  script: Step[];
  /** What it needs from you, when it waits or is blocked. */
  need?: {text: string; act: string; other?: string; then: string};
  result?: string;
  diff?: [number, number];
}

const AGENTS: Agent[] = [
  {
    id: 'a1',
    name: 'Fix double charge on retry',
    repo: 'checkout',
    state: 'running',
    isHeld: false,
    spent: 184,
    limit: 400,
    pace: 9.4,
    minutes: 22,
    steps: [
      {kind: 'you', text: 'Customers are charged twice when the first try times out. Find out why and fix it.'},
      {kind: 'read', text: 'src/payments/charge.ts'},
      {kind: 'said', text: 'The retry makes a new idempotency key each time, so the bank sees two charges.'},
      {kind: 'edit', text: 'src/payments/charge.ts'},
    ],
    script: [
      {kind: 'run', text: 'pnpm test payments'},
      {kind: 'read', text: 'src/payments/webhook.ts'},
      {kind: 'edit', text: 'src/payments/charge.test.ts'},
      {kind: 'run', text: 'pnpm test payments --retry'},
    ],
    diff: [48, 12],
  },
  {
    id: 'a2',
    name: 'Move the editor to React 19',
    repo: 'web',
    state: 'running',
    isHeld: false,
    spent: 612,
    limit: 800,
    pace: 14.8,
    minutes: 71,
    steps: [
      {kind: 'you', text: 'Upgrade the editor package to React 19 and get its tests green.'},
      {kind: 'run', text: 'npx codemod react/19'},
      {kind: 'said', text: '41 files changed. Six tests still fail, all of them about refs.'},
      {kind: 'edit', text: 'editor/Toolbar.tsx'},
    ],
    script: [
      {kind: 'run', text: 'pnpm test editor'},
      {kind: 'edit', text: 'editor/useSelection.ts'},
      {kind: 'think', text: 'Working out why focus is lost'},
      {kind: 'edit', text: 'editor/Canvas.tsx'},
    ],
    diff: [302, 288],
  },
  {
    id: 'a3',
    name: 'Write the July usage report',
    repo: 'data',
    state: 'running',
    isHeld: false,
    spent: 57,
    limit: 200,
    pace: 5.1,
    minutes: 9,
    steps: [
      {kind: 'you', text: 'Pull July usage by team and write a page I can send on Monday.'},
      {kind: 'run', text: 'usage by team, July'},
    ],
    script: [
      {kind: 'read', text: 'reports/june.md'},
      {kind: 'run', text: 'usage by model, July'},
      {kind: 'think', text: 'Comparing July with June'},
      {kind: 'edit', text: 'reports/july.md'},
    ],
  },
  {
    id: 'a4',
    name: 'Find slow queries on the orders page',
    repo: 'orders',
    state: 'running',
    isHeld: false,
    spent: 96,
    limit: 300,
    pace: 6.7,
    minutes: 14,
    steps: [
      {kind: 'you', text: 'The orders page takes 4 seconds for large shops. What is slow?'},
      {kind: 'run', text: 'explain analyze orders_list'},
      {kind: 'said', text: 'It reads every order to count them. An index would fix most of it.'},
    ],
    script: [
      {kind: 'read', text: 'db/orders.sql'},
      {kind: 'run', text: 'explain analyze orders_count'},
      {kind: 'edit', text: 'db/migrations/0214.sql'},
    ],
    diff: [19, 3],
  },
  {
    id: 'a5',
    name: 'Clean up old feature flags',
    repo: 'web',
    state: 'waiting',
    isHeld: false,
    spent: 141,
    limit: 300,
    pace: 7.2,
    minutes: 34,
    steps: [
      {kind: 'you', text: 'Remove feature flags that have been fully on for 90 days.'},
      {kind: 'read', text: 'flags.json'},
      {kind: 'said', text: 'I found 23. Two of them are still used by the iPhone app.'},
    ],
    script: [
      {kind: 'edit', text: 'flags.json'},
      {kind: 'run', text: 'pnpm typecheck'},
      {kind: 'edit', text: 'web/src/Home.tsx'},
    ],
    need: {text: 'Remove 21 flags and leave the two the iPhone app uses?', act: 'Yes, 21', other: 'Remove none', then: 'Yes. Remove the 21 and leave the other two.'},
    diff: [0, 410],
  },
  {
    id: 'a6',
    name: 'Answer the security questionnaire',
    repo: 'legal',
    state: 'waiting',
    isHeld: false,
    spent: 88,
    limit: 150,
    pace: 3.6,
    minutes: 48,
    steps: [
      {kind: 'you', text: 'Fill in the Halden questionnaire from our trust docs.'},
      {kind: 'read', text: 'trust/soc2.pdf'},
      {kind: 'said', text: '61 of 64 answers are ready.'},
    ],
    script: [
      {kind: 'edit', text: 'halden-answers.xlsx'},
      {kind: 'think', text: 'Checking answers against the SOC 2 report'},
    ],
    need: {text: 'How long do we keep backups? The docs say both 30 and 35 days.', act: '35 days', other: '30 days', then: 'It is 35 days.'},
  },
  {
    id: 'a7',
    name: 'Send receipts from the new domain',
    repo: 'email',
    state: 'blocked',
    isHeld: false,
    spent: 73,
    limit: 250,
    pace: 5.8,
    minutes: 27,
    steps: [
      {kind: 'you', text: 'Switch receipt emails over to mail.acme.dev.'},
      {kind: 'edit', text: 'email/send.ts'},
      {kind: 'run', text: 'send test receipt'},
      {kind: 'said', text: 'The test was refused. The domain is not verified and I cannot reach the DNS settings.'},
    ],
    script: [
      {kind: 'run', text: 'verify mail.acme.dev'},
      {kind: 'run', text: 'send test receipt'},
      {kind: 'edit', text: 'email/receipt.tsx'},
    ],
    need: {text: 'Needs access to the DNS settings', act: 'Give access', then: 'You can use the DNS settings now.'},
    diff: [27, 9],
  },
  {
    id: 'a8',
    name: 'Translate the help center to German',
    repo: 'docs',
    state: 'blocked',
    isHeld: false,
    spent: 200,
    limit: 200,
    pace: 11.2,
    minutes: 40,
    steps: [
      {kind: 'you', text: 'Translate the help center. Use the formal Sie.'},
      {kind: 'edit', text: 'help/de/billing.md'},
      {kind: 'said', text: '58 of 90 articles are done. I have used all of my tokens.'},
    ],
    script: [
      {kind: 'edit', text: 'help/de/teams.md'},
      {kind: 'edit', text: 'help/de/export.md'},
      {kind: 'edit', text: 'help/de/security.md'},
    ],
    need: {text: 'Used all 200k tokens, 32 articles to go', act: 'Add 150k', then: 'Go on, I added 150k tokens.'},
  },
  {
    id: 'a9',
    name: 'Add dark mode to invoices',
    repo: 'billing',
    state: 'done',
    isHeld: false,
    spent: 119,
    limit: 250,
    pace: 6,
    minutes: 31,
    steps: [
      {kind: 'you', text: 'Invoices are white in dark mode. Fix the page, not the PDF.'},
      {kind: 'edit', text: 'billing/Invoice.tsx'},
      {kind: 'said', text: 'Done. The PDF is unchanged, and I checked both by eye.'},
    ],
    script: [],
    result: 'Ready to merge',
    diff: [64, 22],
  },
  {
    id: 'a10',
    name: 'Why did sign-ups drop on Tuesday?',
    repo: 'data',
    state: 'done',
    isHeld: false,
    spent: 46,
    limit: 150,
    pace: 5,
    minutes: 12,
    steps: [
      {kind: 'you', text: 'Sign-ups fell 18% on Tuesday. Why?'},
      {kind: 'run', text: 'sign-ups by source, last 14 days'},
      {kind: 'said', text: 'A partner link was broken from 9 AM to 6 PM. Without it, Tuesday was normal.'},
    ],
    script: [],
    result: 'A partner link was broken for nine hours',
  },
];

const LANES: {id: State; name: string; empty: string}[] = [
  {id: 'waiting', name: 'Needs an answer', empty: 'Nobody is waiting for you.'},
  {id: 'blocked', name: 'Blocked', empty: 'Nothing is in the way.'},
  {id: 'running', name: 'Running', empty: 'Nothing is running.'},
  {id: 'done', name: 'Done', empty: 'Finished work shows up here.'},
];

const BUDGET = 4000;
/** Spent earlier today by agents that are no longer on the board. */
const EARLIER = 784;
/** Thousands of tokens a minute, for the hour before now. */
const PAST_BURN = [
  12, 14, 13, 18, 22, 21, 24, 29, 31, 28, 26, 30, 34, 38, 36, 33, 35, 41, 44, 40, 37, 39, 42, 45, 43, 38, 36, 37, 35, 36,
];
const BEAT_MS = 2400;

const VERB: Record<Step['kind'], string> = {
  read: 'Reading',
  edit: 'Editing',
  run: 'Running',
  think: '',
  you: 'You',
  said: '',
};

function runs(agent: Agent): boolean {
  return agent.state === 'running' && !agent.isHeld;
}

function tokens(thousands: number): string {
  return thousands >= 1000 ? \`\${(thousands / 1000).toFixed(2)}M\` : \`\${Math.round(thousands)}k\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#17181C, #F1F2F5)',
  '--color-text-accent': 'light-dark(#17181C, #F1F2F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181C)',
  '--color-background-body': 'light-dark(#F2F2F0, #111214)',
  '--color-background-surface': 'light-dark(#F2F2F0, #111214)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1F22)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D1F22)',
  '--color-text-secondary': 'light-dark(#5E6066, #A5A8AF)',
  '--color-border': 'light-dark(#DEDEDA, #2C2E33)',
  '--mc-run': 'light-dark(#0B7F68, #4FD8B8)',
  '--mc-run-soft': 'light-dark(#C4E6DD, #1C4A40)',
  '--mc-wait': 'light-dark(#B25E00, #FFB454)',
  '--mc-block': 'light-dark(#C22F2F, #FF8A80)',
  '--mc-done': 'light-dark(#6B6E76, #8E929B)',
  '--mc-track': 'light-dark(#E6E6E2, #33363B)',
  '--mc-lift': 'light-dark(rgba(20, 22, 30, 0.10), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const INK: Record<State, string> = {
  running: 'var(--mc-run)',
  waiting: 'var(--mc-wait)',
  blocked: 'var(--mc-block)',
  done: 'var(--mc-done)',
};

const NARROW = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const enter = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  search: {width: {default: 240, [PHONE]: 132}},
  main: {display: 'flex', flexDirection: 'column', height: '100%'},

  // ---- burn ----
  burn: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr) 300px', [NARROW]: 'auto minmax(0, 1fr)', [PHONE]: 'auto minmax(0, 1fr)'},
    alignItems: 'end',
    columnGap: {default: 32, [PHONE]: 20},
    rowGap: 14,
    flexShrink: 0,
    paddingBlockStart: {default: 14, [PHONE]: 8},
    paddingBlockEnd: {default: 26, [PHONE]: 14},
    paddingInline: {default: 24, [PHONE]: 16},
  },
  burnNow: {fontSize: {default: 40, [PHONE]: 34}, lineHeight: {default: '44px', [PHONE]: '38px'}, fontWeight: 600, letterSpacing: '-0.035em', minWidth: {default: 116, [PHONE]: 96}},
  burnWord: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  burnChart: {display: 'block', width: '100%', height: 60, overflow: 'visible'},
  budget: {gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  budgetWords: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', marginBlockEnd: 8},
  budgetSoft: {color: 'var(--color-text-secondary)'},
  budgetTrack: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--mc-track)'},
  budgetPart: (width: string, color: string) => ({width, backgroundColor: color}),

  // ---- lanes ----
  board: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(4, 300px)', [PHONE]: 'minmax(0, 1fr)'},
    gap: {default: 20, [PHONE]: 0},
    flexGrow: 1,
    minHeight: 0,
    paddingInline: {default: 24, [PHONE]: 16},
    overflowX: {default: 'auto', [PHONE]: 'hidden'},
    overflowY: 'hidden',
  },
  lane: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0},
  laneHead: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 9,
    paddingBlockEnd: 12,
    fontSize: 15,
    lineHeight: '20px',
  },
  laneCount: {color: 'var(--color-text-secondary)', fontSize: 15, lineHeight: '20px'},
  cards: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    margin: 0,
    marginInline: -4,
    paddingBlockStart: {default: 2, [PHONE]: 14},
    paddingBlockEnd: 32,
    paddingInline: 4,
    listStyle: 'none',
    overflowY: 'auto',
    flexGrow: 1,
    minHeight: 0,
  },
  laneEmpty: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', paddingBlock: 12},
  tabs: {display: {default: 'none', [PHONE]: 'block'}, flexShrink: 0, paddingInline: 4},

  // ---- card ----
  card: {
    position: 'relative',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {default: '0 1px 2px var(--mc-lift)', ':hover': '0 1px 2px var(--mc-lift), 0 6px 18px var(--mc-lift)'},
    transitionProperty: 'box-shadow',
    transitionDuration: '0.15s',
    animationName: {default: enter, [REDUCED]: 'none'},
    animationDuration: '0.24s',
  },
  cardOpen: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 14,
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  cardName: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 600, textWrap: 'pretty'},
  cardFrom: {display: 'flex', gap: 10, marginBlockStart: 2, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  added: {color: 'var(--mc-run)'},
  removed: {color: 'var(--mc-block)'},
  now: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 11,
    minWidth: 0,
    fontSize: 13,
    lineHeight: '19px',
  },
  nowText: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  nowCode: {fontFamily: 'var(--font-family-code)', fontSize: 12.5},
  spinner: {
    display: 'block',
    flexShrink: 0,
    transformOrigin: 'center',
    animationName: {default: spin, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  need: {display: 'block', marginBlockStart: 11, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  needBlocked: {color: 'var(--mc-block)', fontWeight: 600},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 8, paddingInline: 16, paddingBlockEnd: 14},
  result: {display: 'block', marginBlockStart: 11, color: 'var(--color-text-secondary)'},
  meter: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 12, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  meterTrack: {position: 'relative', flexGrow: 1, height: 5, borderRadius: 3, backgroundColor: 'var(--mc-track)', overflow: 'hidden'},
  meterFill: (width: string, color: string) => ({width, backgroundColor: color}),
  meterBase: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'width',
    transitionDuration: {default: '1.6s', [REDUCED]: '0s'},
    transitionTimingFunction: 'ease-out',
  },

  // ---- drawer ----
  drawer: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-card)', fontVariantNumeric: 'tabular-nums'},
  drawerTop: {paddingBlockStart: 18, paddingInlineStart: 24, paddingInlineEnd: 16, flexShrink: 0},
  drawerBar: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, fontSize: 14, lineHeight: '20px'},
  drawerState: (color: string) => ({color}),
  drawerStateBase: {fontWeight: 600, marginInlineEnd: 'auto'},
  drawerName: {marginBlockStart: 4, fontSize: 22, lineHeight: '29px', letterSpacing: '-0.015em', textWrap: 'balance'},
  drawerMeter: {paddingInline: 24, paddingBlockStart: 16, paddingBlockEnd: 20, flexShrink: 0, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  drawerWords: {display: 'flex', justifyContent: 'space-between', gap: 12, marginBlockEnd: 8, fontSize: 14, lineHeight: '20px'},
  bigTrack: {height: 8, borderRadius: 4, backgroundColor: 'var(--mc-track)', overflow: 'hidden'},
  steps: {display: 'flex', flexDirection: 'column', gap: 4, flexGrow: 1, minHeight: 0, overflowY: 'auto', margin: 0, paddingBlock: 20, paddingInline: 24, listStyle: 'none'},
  stepTool: {display: 'flex', alignItems: 'baseline', gap: 10, minHeight: 24, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  stepVerb: {width: 58, flexShrink: 0},
  stepText: {fontFamily: 'var(--font-family-code)', fontSize: 12.5, color: 'var(--color-text-primary)', overflowWrap: 'anywhere', minWidth: 0},
  stepSaid: {fontSize: 15, lineHeight: '23px', paddingBlock: 8, textWrap: 'pretty'},
  stepYou: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    marginBlock: 8,
    paddingBlock: 10,
    paddingInline: 15,
    borderRadius: '18px 18px 5px 18px',
    backgroundColor: 'var(--mc-track)',
    fontSize: 15,
    lineHeight: '22px',
  },
  ask: {flexShrink: 0, paddingBlock: 16, paddingInline: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  askText: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600, textWrap: 'pretty'},
  askActs: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 12},
  compose: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, paddingBlock: 14, paddingInline: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  composeField: {flexGrow: 1, minWidth: 0},
  none: {paddingBlock: 60},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <circle cx="14" cy="14" r="3.200" />
        <path d="M14 4.500a9.500 9.500 0 0 1 9.500 9.500h-2.400A7.100 7.100 0 0 0 14 6.900z" />
        <path d="M14 23.500A9.500 9.500 0 0 1 4.500 14h2.400a7.100 7.100 0 0 0 7.100 7.100z" opacity="0.55" />
      </g>
    </svg>
  );
}

/** One shape per state, so the lanes read without color. */
function StateGlyph({state}: {state: State}) {
  const ink = INK[state];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{flexShrink: 0}}>
      {state === 'running' && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke={ink} strokeWidth="2" opacity="0.3" />
          <path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke={ink} strokeWidth="2.400" strokeLinecap="round" />
          <circle cx="8" cy="8" r="2.200" fill={ink} />
        </>
      )}
      {state === 'waiting' && (
        <>
          <path d="M2 4.500A2.500 2.500 0 0 1 4.500 2h7A2.500 2.500 0 0 1 14 4.500v4a2.500 2.500 0 0 1-2.500 2.500H8l-3.500 3v-3A2.500 2.500 0 0 1 2 8.500z" fill={ink} />
        </>
      )}
      {state === 'blocked' && (
        <>
          <path d="M5.200 1.500h5.600l3.700 3.700v5.600l-3.700 3.700H5.200L1.500 10.800V5.200z" fill={ink} />
          <path d="M5 8h6" stroke="var(--color-background-body)" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {state === 'done' && (
        <>
          <circle cx="8" cy="8" r="6.500" fill={ink} />
          <path d="m5.200 8.200 2 2 3.700-4.100" fill="none" stroke="var(--color-background-body)" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

function BurnChart({values}: {values: number[]}) {
  const top = 52;
  const width = 600;
  const gap = width / (values.length - 1);
  const points = values.map((n, i) => \`\${(i * gap).toFixed(1)} \${(56 - (Math.min(n, top) / top) * 52).toFixed(1)}\`);
  return (
    <svg viewBox={\`0 0 \${width} 60\`} preserveAspectRatio="none" role="img" aria-label={\`Tokens a minute over the last hour, now \${Math.round(values[values.length - 1])}k\`} {...stylex.props(s.burnChart)}>
      <path d={\`M\${points.join('L')}L\${width} 60L0 60Z\`} fill="var(--mc-run-soft)" opacity="0.6" />
      <path d={\`M\${points.join('L')}\`} fill="none" stroke="var(--mc-run)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <path d="M0 59.500H600" stroke="var(--color-border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function meterInk(agent: Agent): string {
  const share = agent.spent / agent.limit;
  if (share >= 1) return 'var(--mc-block)';
  if (share > 0.85) return 'var(--mc-wait)';
  return runs(agent) ? 'var(--mc-run)' : 'var(--mc-done)';
}

function widthOf(agent: Agent): string {
  return \`\${Math.min(100, (agent.spent / agent.limit) * 100)}%\`;
}

function Now({step, isHeld}: {step: Step; isHeld: boolean}) {
  if (isHeld) {
    return (
      <span {...stylex.props(s.now)}>
        <Icon icon={PauseIcon} size="xsm" color="secondary" />
        <span {...stylex.props(s.nowText)}>On hold</span>
      </span>
    );
  }
  return (
    <span {...stylex.props(s.now)}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.spinner)}>
        <circle cx="7" cy="7" r="5.500" fill="none" stroke="var(--mc-run)" strokeWidth="2" opacity="0.25" />
        <path d="M7 1.500A5.500 5.500 0 0 1 12.500 7" fill="none" stroke="var(--mc-run)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span {...stylex.props(s.nowText)}>
        {step.kind === 'think' || step.kind === 'said' || step.kind === 'you' ? (
          step.kind === 'think' ? step.text : 'Thinking'
        ) : (
          <>
            {VERB[step.kind]} <span {...stylex.props(s.nowCode)}>{step.text}</span>
          </>
        )}
      </span>
    </span>
  );
}

interface AgentCardProps {
  agent: Agent;
  onOpen: () => void;
  onAnswer: (isYes: boolean) => void;
}

function AgentCard({agent, onOpen, onAnswer}: AgentCardProps) {
  const isBlocked = agent.state === 'blocked';
  const last = agent.steps[agent.steps.length - 1];
  return (
    <li {...stylex.props(s.card)}>
      <button type="button" aria-haspopup="dialog" onClick={onOpen} {...stylex.props(s.cardOpen)}>
        <span {...stylex.props(s.cardName)}>{agent.name}</span>
        <span {...stylex.props(s.cardFrom)}>
          <span>{agent.repo}</span>
          <span>{agent.minutes} min</span>
          {agent.diff && (
            <span>
              <span {...stylex.props(s.added)}>+{agent.diff[0]}</span> <span {...stylex.props(s.removed)}>−{agent.diff[1]}</span>
            </span>
          )}
        </span>
        {agent.state === 'running' && <Now step={last} isHeld={agent.isHeld} />}
        {agent.state === 'done' && agent.result && <span {...stylex.props(s.result)}>{agent.result}</span>}
        {agent.state !== 'done' && (
          <span {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterTrack)}>
              <span {...stylex.props(s.meterBase, s.meterFill(widthOf(agent), meterInk(agent)))} />
            </span>
            {tokens(agent.spent)} of {tokens(agent.limit)}
          </span>
        )}
        {agent.need && agent.state !== 'running' && <span {...stylex.props(s.need, isBlocked && s.needBlocked)}>{agent.need.text}</span>}
      </button>
      {agent.need && agent.state !== 'running' && agent.state !== 'done' && (
        <div {...stylex.props(s.acts)}>
          <Button label={agent.need.act} size="sm" variant={isBlocked ? 'secondary' : 'primary'} onClick={() => onAnswer(true)} />
          {agent.need.other && <Button label={agent.need.other} size="sm" variant="ghost" onClick={() => onAnswer(false)} />}
        </div>
      )}
    </li>
  );
}

const STATE_WORD: Record<State, string> = {
  running: 'Running',
  waiting: 'Needs an answer',
  blocked: 'Blocked',
  done: 'Done',
};

interface AgentPanelProps {
  agent: Agent;
  onAnswer: (isYes: boolean) => void;
  onHold: () => void;
  onStop: () => void;
  onSend: (text: string) => void;
  onClose: () => void;
}

function AgentPanel({agent, onAnswer, onHold, onStop, onSend, onClose}: AgentPanelProps) {
  const [draft, setDraft] = useState('');
  const isOut = agent.state === 'running';
  const minutesLeft = Math.max(0, Math.round((agent.limit - agent.spent) / agent.pace));
  const send = () => {
    if (draft.trim() === '') return;
    onSend(draft.trim());
    setDraft('');
  };
  return (
    <div {...stylex.props(s.drawer)} style={PALETTE}>
      <div {...stylex.props(s.drawerTop)}>
        <div {...stylex.props(s.drawerBar)}>
          <StateGlyph state={agent.state} />
          <span {...stylex.props(s.drawerStateBase, s.drawerState(INK[agent.state]))}>{agent.isHeld ? 'On hold' : STATE_WORD[agent.state]}</span>
          {isOut && (
            <>
              <IconButton label={agent.isHeld ? 'Resume' : 'Hold'} tooltip={agent.isHeld ? 'Resume' : 'Hold'} variant="ghost" icon={<Icon icon={agent.isHeld ? PlayIcon : PauseIcon} size="sm" />} onClick={onHold} />
              <IconButton label="Stop for good" tooltip="Stop for good" variant="ghost" icon={<Icon icon={SquareIcon} size="sm" />} onClick={onStop} />
            </>
          )}
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
        </div>
        <Heading level={2} xstyle={s.drawerName}>
          {agent.name}
        </Heading>
        <span {...stylex.props(s.cardFrom)}>
          <span>{agent.repo}</span>
          <span>{agent.minutes} min</span>
          {agent.diff && (
            <span>
              <span {...stylex.props(s.added)}>+{agent.diff[0]}</span> <span {...stylex.props(s.removed)}>−{agent.diff[1]}</span>
            </span>
          )}
        </span>
      </div>
      <div {...stylex.props(s.drawerMeter)}>
        <div {...stylex.props(s.drawerWords)}>
          <span>
            {tokens(agent.spent)} of {tokens(agent.limit)} tokens
          </span>
          <span {...stylex.props(s.budgetSoft)}>
            {runs(agent) ? \`\${agent.pace}k a minute, \${minutesLeft} min left\` : agent.state === 'done' ? \`\${Math.round((agent.spent / agent.limit) * 100)}% of its limit\` : 'Not spending'}
          </span>
        </div>
        <div {...stylex.props(s.bigTrack)}>
          <span {...stylex.props(s.meterBase, s.meterFill(widthOf(agent), meterInk(agent)))} />
        </div>
      </div>
      <ol {...stylex.props(s.steps)} aria-label="What it did">
        {agent.steps.map((step, i) => {
          if (step.kind === 'you') {
            return (
              <li key={i} {...stylex.props(s.stepYou)}>
                {step.text}
              </li>
            );
          }
          if (step.kind === 'said') {
            return (
              <li key={i} {...stylex.props(s.stepSaid)}>
                {step.text}
              </li>
            );
          }
          return (
            <li key={i} {...stylex.props(s.stepTool)}>
              {step.kind !== 'think' && <span {...stylex.props(s.stepVerb)}>{VERB[step.kind]}</span>}
              {step.kind === 'think' ? <span>{step.text}</span> : <span {...stylex.props(s.stepText)}>{step.text}</span>}
            </li>
          );
        })}
      </ol>
      {agent.need && !isOut && agent.state !== 'done' && (
        <div {...stylex.props(s.ask)}>
          <p {...stylex.props(s.askText)}>{agent.need.text}</p>
          <div {...stylex.props(s.askActs)}>
            <Button label={agent.need.act} variant="primary" onClick={() => onAnswer(true)} />
            {agent.need.other && <Button label={agent.need.other} variant="ghost" onClick={() => onAnswer(false)} />}
          </div>
        </div>
      )}
      <div {...stylex.props(s.compose)}>
        <div {...stylex.props(s.composeField)}>
          <TextInput
            label="Message"
            isLabelHidden
            size="lg"
            placeholder={agent.state === 'done' ? 'Ask for a change' : agent.need ? 'Answer in your own words' : 'Steer it'}
            value={draft}
            onChange={setDraft}
            onEnter={send}
          />
        </div>
        <IconButton label="Send" variant="primary" size="lg" icon={<Icon icon={ArrowUpIcon} size="sm" />} isDisabled={draft.trim() === ''} onClick={send} />
      </div>
    </div>
  );
}

// ============= PAGE =============

/** One beat of work for every agent that is running. */
function advance(agent: Agent, beat: number): Agent {
  if (!runs(agent) || agent.script.length === 0) return agent;
  const spent = Math.min(agent.limit, agent.spent + agent.pace * (BEAT_MS / 60000));
  if (spent >= agent.limit) {
    return {
      ...agent,
      spent,
      state: 'blocked',
      need: {text: \`Used all \${tokens(agent.limit)} tokens\`, act: 'Add 150k', then: 'Go on, I added 150k tokens.'},
    };
  }
  const offset = Number(agent.id.slice(1));
  // Agents take turns, so the board does not change all at once.
  if ((beat + offset) % 2 !== 0) return {...agent, spent};
  const step = agent.script[Math.floor((beat + offset) / 2) % agent.script.length];
  return {...agent, spent, steps: [...agent.steps, step]};
}

export default function MissionControlKanban() {
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [agents, setAgents] = useState(AGENTS);
  const [history, setHistory] = useState(PAST_BURN);
  const [beat, setBeat] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lane, setLane] = useState<State>('waiting');
  const [query, setQuery] = useState('');

  const burn = agents.filter(runs).reduce((sum, agent) => sum + agent.pace, 0);
  const spent = EARLIER + agents.reduce((sum, agent) => sum + agent.spent, 0);
  const out = agents.filter(agent => agent.state === 'running');
  const isAllHeld = out.length > 0 && out.every(agent => agent.isHeld);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAgents(list => list.map(agent => advance(agent, beat)));
      setHistory(values => [...values.slice(1), burn]);
      setBeat(beat + 1);
    }, BEAT_MS);
    return () => window.clearTimeout(timer);
  }, [beat, burn]);

  const change = (id: string, patch: (agent: Agent) => Agent) => setAgents(list => list.map(agent => (agent.id === id ? patch(agent) : agent)));

  const answer = (id: string, isYes: boolean) =>
    change(id, agent => {
      if (!agent.need) return agent;
      const text = isYes ? agent.need.then : \`\${agent.need.other}.\`;
      const isBudget = agent.spent >= agent.limit;
      return {
        ...agent,
        state: 'running',
        need: undefined,
        limit: isBudget ? agent.limit + 150 : agent.limit,
        steps: [...agent.steps, {kind: 'you', text}],
      };
    });

  const send = (id: string, text: string) =>
    change(id, agent => {
      const canRun = agent.spent < agent.limit && agent.state !== 'blocked';
      return {
        ...agent,
        state: canRun ? 'running' : agent.state,
        isHeld: false,
        need: canRun ? undefined : agent.need,
        script: agent.script.length > 0 ? agent.script : [{kind: 'think', text: 'Looking at your change'}, {kind: 'read', text: agent.repo}],
        steps: [...agent.steps, {kind: 'you', text}],
      };
    });

  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => agents.filter(agent => needle === '' || \`\${agent.name} \${agent.repo}\`.toLowerCase().includes(needle)),
    [agents, needle],
  );
  const open = agents.find(agent => agent.id === openId);
  const lanes = isPhone ? LANES.filter(l => l.id === lane) : LANES;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Agents
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput label="Find an agent" isLabelHidden placeholder={isPhone ? 'Find' : 'Find an agent'} startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
              </div>
              <Button
                label={isAllHeld ? 'Resume all' : 'Hold all'}
                variant="secondary"
                icon={<Icon icon={isAllHeld ? PlayIcon : PauseIcon} size="sm" />}
                isDisabled={out.length === 0}
                onClick={() => setAgents(list => list.map(agent => (agent.state === 'running' ? {...agent, isHeld: !isAllHeld} : agent)))}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Agents">
            <div {...stylex.props(s.main)}>
              <section {...stylex.props(s.burn)} aria-label="Tokens">
                <div>
                  <div {...stylex.props(s.burnNow)}>{burn.toFixed(1)}k</div>
                  <div {...stylex.props(s.burnWord)}>tokens a minute</div>
                </div>
                <BurnChart values={history} />
                <div {...stylex.props(s.budget)}>
                  <div {...stylex.props(s.budgetWords)}>
                    <span>{tokens(spent)} today</span>
                    <span {...stylex.props(s.budgetSoft)}>{tokens(BUDGET - spent)} left</span>
                  </div>
                  <div {...stylex.props(s.budgetTrack)} role="img" aria-label={\`\${Math.round((spent / BUDGET) * 100)}% of today's tokens are spent\`}>
                    <span {...stylex.props(s.budgetPart(\`\${(EARLIER / BUDGET) * 100}%\`, 'var(--mc-done)'))} />
                    <span {...stylex.props(s.budgetPart(\`\${((spent - EARLIER) / BUDGET) * 100}%\`, 'var(--mc-run)'))} />
                  </div>
                </div>
              </section>

              <div {...stylex.props(s.tabs)}>
                <TabList value={lane} onChange={value => setLane(value as State)} aria-label="Lanes" hasDivider>
                  {LANES.map(l => (
                    <Tab
                      key={l.id}
                      value={l.id}
                      label={l.id === 'waiting' ? 'Waiting' : l.name}
                      endContent={<span {...stylex.props(s.laneCount)}>{shown.filter(agent => agent.state === l.id).length}</span>}
                    />
                  ))}
                </TabList>
              </div>

              {shown.length === 0 ? (
                <div {...stylex.props(s.none)}>
                  <EmptyState title={\`No agent matches “\${query.trim()}”\`} actions={<Button label="Clear search" variant="secondary" onClick={() => setQuery('')} />} />
                </div>
              ) : (
                <div {...stylex.props(s.board)}>
                  {lanes.map(l => {
                    const inLane = shown.filter(agent => agent.state === l.id);
                    return (
                      <section key={l.id} {...stylex.props(s.lane)} aria-label={l.name}>
                        <div {...stylex.props(s.laneHead)}>
                          <StateGlyph state={l.id} />
                          <Heading level={2} style={{fontSize: 15, lineHeight: '20px'}}>
                            {l.name}
                          </Heading>
                          <span {...stylex.props(s.laneCount)}>{inLane.length}</span>
                        </div>
                        <ul {...stylex.props(s.cards)}>
                          {inLane.map(agent => (
                            <AgentCard key={agent.id} agent={agent} onOpen={() => setOpenId(agent.id)} onAnswer={isYes => answer(agent.id, isYes)} />
                          ))}
                          {inLane.length === 0 && <li {...stylex.props(s.laneEmpty)}>{needle ? 'No match here.' : l.empty}</li>}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={open !== undefined} onOpenChange={isOpen => !isOpen && setOpenId(null)} side="end" width={isPhone ? '100%' : 460} experimental={{isFullWidthOnMobile: true}} padding={0} label={open?.name ?? 'Agent'}>
        {open && (
          <AgentPanel
            key={open.id}
            agent={open}
            onAnswer={isYes => answer(open.id, isYes)}
            onHold={() => change(open.id, agent => ({...agent, isHeld: !agent.isHeld}))}
            onStop={() => change(open.id, agent => ({...agent, state: 'done', isHeld: false, need: undefined, result: 'You stopped it', steps: [...agent.steps, {kind: 'you', text: 'Stop here.'}]}))}
            onSend={text => send(open.id, text)}
            onClose={() => setOpenId(null)}
          />
        )}
      </Drawer>
    </div>
  );
}
`;export{e as default};