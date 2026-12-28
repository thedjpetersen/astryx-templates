var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Zero-Touch Onboarding: will each new hire have a working laptop and accounts on day one?
 *
 * One timeline per person lines up three kinds of work, laptop, accounts, and apps, against
 * today and the first day. Steps run on their own. When one fails, or a laptop will land late,
 * the page opens on it with the one action that fixes it, and the timeline moves.
 *
 * Frame: LayoutHeader (mark, title) | people by start date (LayoutPanel start, 320px) |
 * one person: verdict, timeline, the chosen step.
 *
 * Responsive contract:
 * - >=900px: list and person side by side.
 * - <900px: the list fills the screen; a person opens over it with a back button.
 * - <=720px: the timeline becomes a list of steps with their dates, and the chosen step
 *   opens in place under its row.
 *
 * Container policy: rows in the list, one panel for the timeline, one for the step.
 * Fixture policy: days are counted from Fri, Jul 3 2026, 9:30 AM. No clocks, randomness, or
 * network assets.
 */

import {Fragment, useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowLeftIcon, CheckIcon, FlagIcon, KeyRoundIcon, LaptopIcon, LayoutGridIcon, TriangleAlertIcon, type LucideIcon} from 'lucide-react';

// ============= FIXTURES =============

type Lane = 'laptop' | 'accounts' | 'apps';
type State = 'done' | 'running' | 'planned' | 'failed' | 'ask';

interface Fix {
  label: string;
  /** The step after the fix has gone through. */
  to: Partial<Step>;
  /** Fixing this one also moves the steps that wait for it. */
  then?: Record<string, Partial<Step>>;
}
interface Step {
  id: string;
  lane: Lane;
  name: string;
  /** Days from today at midnight. 0.4 is this morning. */
  from: number;
  to: number;
  state: State;
  text: string;
  log: [string, string][];
  fixes?: Fix[];
}
interface Hire {
  id: string;
  name: string;
  job: string;
  place: string;
  /** First day, counted from today. */
  start: number;
  steps: Step[];
}

const NOW = 0.4;

const HIRES: Hire[] = [
  {
    id: 'ken',
    name: 'Ken Tanaka',
    job: 'Platform engineer',
    place: 'Austin',
    start: 3,
    steps: [
      {id: 'build', lane: 'laptop', name: 'Set up laptop', from: -3, to: -2.2, state: 'done', text: 'MacBook Pro 14 from the shelf, tagged KL-0183.', log: [['Tue 9:12 AM', 'Assigned to Ken'], ['Tue 3:40 PM', 'Boxed with a dock and charger']]},
      {
        id: 'ship',
        lane: 'laptop',
        name: 'Ship to Austin',
        from: -1.4,
        to: 4.6,
        state: 'running',
        text: 'Ground shipping missed the holiday cutoff. It arrives on Tuesday, a day after Ken starts.',
        log: [['Wed 2:05 PM', 'Picked up in San Francisco'], ['Today 6:18 AM', 'Delayed in Phoenix, July 4 holiday']],
        fixes: [{label: 'Switch to Monday 8 AM, $42', to: {to: 3.33, text: 'The box moves to a Monday morning truck. It is there before Ken starts at 9.', log: [['Wed 2:05 PM', 'Picked up in San Francisco'], ['Today 6:18 AM', 'Delayed in Phoenix, July 4 holiday'], ['Just now', 'Moved to Monday 8 AM delivery']]}, then: {boot: {from: 3.38, to: 3.7}}}],
      },
      {id: 'boot', lane: 'laptop', name: 'First sign-in', from: 4.62, to: 4.95, state: 'planned', text: 'Ken opens the box and signs in. The laptop sets itself up in about 20 minutes.', log: []},
      {id: 'account', lane: 'accounts', name: 'Kestrel account', from: -7, to: -6.75, state: 'done', text: 'Made when Ken signed the offer.', log: [['Jun 26, 10:02 AM', 'Account made'], ['Jun 26, 10:03 AM', 'Passkey invite sent to Ken']]},
      {id: 'mail', lane: 'accounts', name: 'Email and calendar', from: -6.75, to: -6.5, state: 'done', text: 'ken.tanaka@kestrel.example is ready. His first week is on the calendar.', log: [['Jun 26, 10:09 AM', 'Mailbox ready'], ['Jun 26, 10:10 AM', '6 meetings added']]},
      {id: 'groups', lane: 'accounts', name: 'Teams and groups', from: -6.5, to: -6.25, state: 'done', text: 'Added to Engineering, Platform, and Austin.', log: [['Jun 26, 10:12 AM', 'Added to 3 groups']]},
      {id: 'slack', lane: 'apps', name: 'Slack', from: -6.25, to: -6.04, state: 'done', text: 'In 9 channels.', log: [['Jun 26, 10:15 AM', 'Seat given'], ['Jun 26, 10:15 AM', 'Added to 9 channels']]},
      {id: 'github', lane: 'apps', name: 'GitHub', from: -6.25, to: -6.02, state: 'done', text: 'Can push to 4 repositories.', log: [['Jun 26, 10:16 AM', 'Seat given'], ['Jun 26, 10:31 AM', 'Ken accepted the invite']]},
      {id: 'aws', lane: 'apps', name: 'AWS', from: 0.2, to: 0.9, state: 'running', text: 'Making a sandbox for Ken. This one takes most of the day.', log: [['Today 5:00 AM', 'Started'], ['Today 9:21 AM', 'Network ready, 2 of 3 regions']]},
    ],
  },
  {
    id: 'ines',
    name: 'Ines Ferreira',
    job: 'Product designer',
    place: 'San Francisco',
    start: 6,
    steps: [
      {id: 'build', lane: 'laptop', name: 'Set up laptop', from: -3.7, to: -3.1, state: 'done', text: 'MacBook Pro 16 from the shelf, tagged KL-0185.', log: [['Mon 11:20 AM', 'Assigned to Ines'], ['Mon 4:02 PM', 'Boxed with a monitor']]},
      {id: 'ship', lane: 'laptop', name: 'Put on their desk', from: -1, to: -0.6, state: 'done', text: 'On desk 4-118, third floor.', log: [['Thu 9:30 AM', 'Placed by Tom']]},
      {id: 'boot', lane: 'laptop', name: 'First sign-in', from: 6.38, to: 6.7, state: 'planned', text: 'Ines signs in and the laptop sets itself up in about 20 minutes.', log: []},
      {id: 'account', lane: 'accounts', name: 'Kestrel account', from: -4, to: -3.75, state: 'done', text: 'Made when Ines signed the offer.', log: [['Mon 9:01 AM', 'Account made']]},
      {id: 'mail', lane: 'accounts', name: 'Email and calendar', from: -3.75, to: -3.5, state: 'done', text: 'The mailbox is ready and her first week is on the calendar.', log: [['Mon 9:08 AM', 'Mailbox ready']]},
      {id: 'groups', lane: 'accounts', name: 'Teams and groups', from: -3.5, to: -3.25, state: 'done', text: 'Added to Design and San Francisco.', log: [['Mon 9:11 AM', 'Added to 2 groups']]},
      {id: 'slack', lane: 'apps', name: 'Slack', from: -3.25, to: -3.04, state: 'done', text: 'In 7 channels.', log: [['Mon 9:14 AM', 'Seat given']]},
      {
        id: 'figma',
        lane: 'apps',
        name: 'Figma',
        from: -3.25,
        to: 0.4,
        state: 'failed',
        text: 'All 40 seats are taken, so Ines can’t open a single file.',
        log: [['Mon 9:14 AM', 'No seat free'], ['Wed 9:14 AM', 'Tried again, no seat free'], ['Today 9:14 AM', 'Tried again, no seat free']],
        fixes: [
          {label: 'Buy a seat, $45 a month', to: {state: 'done', to: 0.6, text: 'Seat 41 is hers. She can edit the brand library.', log: [['Mon 9:14 AM', 'No seat free'], ['Just now', 'Bought a seat'], ['Just now', 'Seat given']]}},
          {label: 'Take back an unused one', to: {state: 'done', to: 0.6, text: 'Priya Raman had not opened Figma for 144 days. Ines has that seat now.', log: [['Mon 9:14 AM', 'No seat free'], ['Just now', 'Took back Priya’s seat'], ['Just now', 'Seat given']]}},
        ],
      },
      {id: 'notion', lane: 'apps', name: 'Notion', from: -3.25, to: -3.02, state: 'done', text: 'Can edit the Design space.', log: [['Mon 9:15 AM', 'Seat given']]},
    ],
  },
  {
    id: 'jonas',
    name: 'Jonas Weber',
    job: 'Account executive',
    place: 'Berlin',
    start: 10,
    steps: [
      {id: 'build', lane: 'laptop', name: 'Set up laptop', from: 0.1, to: 0.8, state: 'running', text: 'MacBook Air 13 is on the bench, installing macOS 15.5.', log: [['Today 8:05 AM', 'Assigned to Jonas'], ['Today 9:10 AM', 'Installing, 62%']]},
      {id: 'ship', lane: 'laptop', name: 'Ship to Berlin', from: 3.4, to: 8.5, state: 'planned', text: 'Leaves on Monday and clears customs with two days to spare.', log: []},
      {id: 'boot', lane: 'laptop', name: 'First sign-in', from: 10.35, to: 10.7, state: 'planned', text: 'Jonas signs in and the laptop sets itself up in about 20 minutes.', log: []},
      {id: 'account', lane: 'accounts', name: 'Kestrel account', from: -1, to: -0.6, state: 'done', text: 'Made when Jonas signed the offer.', log: [['Thu 4:40 PM', 'Account made']]},
      {id: 'mail', lane: 'accounts', name: 'Email and calendar', from: -0.6, to: -0.2, state: 'done', text: 'The mailbox is ready.', log: [['Thu 4:47 PM', 'Mailbox ready']]},
      {id: 'groups', lane: 'accounts', name: 'Teams and groups', from: 3.3, to: 3.7, state: 'planned', text: 'Waiting for the new sales territories on Monday.', log: []},
      {id: 'slack', lane: 'apps', name: 'Slack', from: 3.7, to: 4.1, state: 'planned', text: 'Starts once Jonas is in his groups.', log: []},
      {id: 'salesforce', lane: 'apps', name: 'Salesforce', from: 3.7, to: 4.4, state: 'planned', text: 'A seat is set aside for him.', log: []},
    ],
  },
  {
    id: 'mei',
    name: 'Mei Chen',
    job: 'Financial analyst',
    place: 'New York',
    start: 17,
    steps: [
      {
        id: 'build',
        lane: 'laptop',
        name: 'Pick a laptop',
        from: 0.1,
        to: 4,
        state: 'ask',
        text: 'Finance can use either one. Pick by Tuesday to ship in time.',
        log: [['Yesterday 5:15 PM', 'Mei said she has no preference']],
        fixes: [
          {label: 'MacBook Air', to: {name: 'Set up laptop', from: 3.3, to: 4, state: 'planned', text: 'MacBook Air 13. Setup starts on Monday.', log: [['Just now', 'You picked the MacBook Air']]}},
          {label: 'ThinkPad', to: {name: 'Set up laptop', from: 3.3, to: 4, state: 'planned', text: 'ThinkPad X1. Setup starts on Monday.', log: [['Just now', 'You picked the ThinkPad']]}},
        ],
      },
      {id: 'ship', lane: 'laptop', name: 'Ship to New York', from: 5.4, to: 9.6, state: 'planned', text: 'Leaves the day after setup.', log: []},
      {id: 'boot', lane: 'laptop', name: 'First sign-in', from: 17.35, to: 17.8, state: 'planned', text: 'Mei signs in and the laptop sets itself up in about 20 minutes.', log: []},
      {id: 'account', lane: 'accounts', name: 'Kestrel account', from: 3.3, to: 3.8, state: 'planned', text: 'Made two weeks before the first day.', log: []},
      {id: 'mail', lane: 'accounts', name: 'Email and calendar', from: 3.8, to: 4.3, state: 'planned', text: 'Starts once the account is ready.', log: []},
      {id: 'slack', lane: 'apps', name: 'Slack', from: 4.3, to: 4.8, state: 'planned', text: 'Starts once the account is ready.', log: []},
      {id: 'netsuite', lane: 'apps', name: 'NetSuite', from: 4.3, to: 5.4, state: 'planned', text: 'View only for the first month.', log: []},
    ],
  },
  {
    id: 'ava',
    name: 'Ava Lindqvist',
    job: 'Web engineer',
    place: 'San Francisco',
    start: -4,
    steps: [
      {id: 'build', lane: 'laptop', name: 'Set up laptop', from: -10, to: -9.3, state: 'done', text: 'MacBook Pro 14, tagged KL-0179.', log: [['Jun 23, 2:00 PM', 'Boxed']]},
      {id: 'ship', lane: 'laptop', name: 'Put on their desk', from: -7, to: -6.6, state: 'done', text: 'On desk 3-042.', log: [['Jun 26, 11:00 AM', 'Placed by Tom']]},
      {id: 'boot', lane: 'laptop', name: 'First sign-in', from: -3.62, to: -3.3, state: 'done', text: 'Ava was working 22 minutes after opening the lid.', log: [['Mon 9:04 AM', 'Signed in with a passkey'], ['Mon 9:26 AM', 'Everything installed']]},
      {id: 'account', lane: 'accounts', name: 'Kestrel account', from: -10, to: -9.75, state: 'done', text: 'Made when Ava signed the offer.', log: [['Jun 23, 9:00 AM', 'Account made']]},
      {id: 'mail', lane: 'accounts', name: 'Email and calendar', from: -9.75, to: -9.5, state: 'done', text: 'The mailbox is ready.', log: [['Jun 23, 9:07 AM', 'Mailbox ready']]},
      {id: 'groups', lane: 'accounts', name: 'Teams and groups', from: -9.5, to: -9.25, state: 'done', text: 'Added to Engineering and Web.', log: [['Jun 23, 9:10 AM', 'Added to 2 groups']]},
      {id: 'slack', lane: 'apps', name: 'Slack', from: -9.25, to: -9.04, state: 'done', text: 'In 8 channels.', log: [['Jun 23, 9:12 AM', 'Seat given']]},
      {id: 'github', lane: 'apps', name: 'GitHub', from: -9.25, to: -9.02, state: 'done', text: 'Can push to web-app.', log: [['Jun 23, 9:13 AM', 'Seat given']]},
    ],
  },
];

const LANES: Record<Lane, {name: string; glyph: LucideIcon}> = {
  laptop: {name: 'Laptop', glyph: LaptopIcon},
  accounts: {name: 'Accounts', glyph: KeyRoundIcon},
  apps: {name: 'Apps', glyph: LayoutGridIcon},
};

// ============= TIME AND VERDICTS =============

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayAt = (day: number) => new Date(Date.UTC(2026, 6, 3) + Math.floor(day) * 86400000);
const dateOf = (day: number) => \`\${dayAt(day).getUTCMonth() === 5 ? 'Jun' : 'Jul'} \${dayAt(day).getUTCDate()}\`;
const shortDay = (day: number) => (Math.floor(day) === 0 ? 'Today' : \`\${WEEK[dayAt(day).getUTCDay()]}, \${dateOf(day)}\`);

/** People start at nine. */
const startLine = (hire: Hire) => hire.start + 0.375;
const lateShip = (hire: Hire, steps: Step[]) => steps.find(step => step.id === 'ship' && step.state !== 'done' && step.to > startLine(hire));

type Tone = 'good' | 'fine' | 'late' | 'bad';
function verdictOf(hire: Hire, steps: Step[]): {tone: Tone; text: string; step: string} {
  const failed = steps.find(step => step.state === 'failed');
  if (failed != null) return {tone: 'bad', text: \`\${failed.name} is stuck\`, step: failed.id};
  const late = lateShip(hire, steps);
  if (late != null) return {tone: 'late', text: 'The laptop will be late', step: late.id};
  const ask = steps.find(step => step.state === 'ask');
  if (ask != null) return {tone: 'late', text: 'Needs a laptop picked', step: ask.id};
  if (steps.every(step => step.state === 'done')) return {tone: 'good', text: 'Up and running', step: 'boot'};
  if (hire.start <= 7) return {tone: 'good', text: \`Ready for \${LONG[dayAt(hire.start).getUTCDay()]}\`, step: 'boot'};
  return {tone: 'fine', text: 'On track', step: steps.find(step => step.state === 'running')?.id ?? 'build'};
}

function startText(hire: Hire): string {
  if (hire.start < 0) return \`Started \${LONG[dayAt(hire.start).getUTCDay()]}\`;
  return \`Starts \${LONG[dayAt(hire.start).getUTCDay()]}, \${dateOf(hire.start)}\`;
}

function whenOf(step: Step): string {
  if (step.state === 'done') return \`Done \${shortDay(step.to).toLowerCase() === 'today' ? 'today' : dateOf(step.to)}\`;
  if (step.state === 'failed') return 'Stuck';
  if (step.state === 'ask') return \`Pick by \${WEEK[dayAt(step.to).getUTCDay()]}\`;
  if (step.id === 'ship') return \`Arrives \${shortDay(step.to)}\`;
  if (step.state === 'running') return \`Finishes \${shortDay(step.to).toLowerCase()}\`;
  return shortDay(step.from);
}

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--on-late': 'light-dark(#DE8F2C, #E0A04A)',
  '--on-weekend': 'light-dark(#EFF3F5, #252628)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 720px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const slide = stylex.keyframes({to: {backgroundPositionX: '17px'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  h2: {fontSize: 15, lineHeight: '20px'},
  panel: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  strong: {fontWeight: 600},

  // ---- people ----
  list: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', margin: 0, padding: 8, listStyle: 'none', backgroundColor: 'var(--color-background-surface)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 76,
    paddingInline: 12,
    paddingBlock: 10,
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--it-soft)'},
  ringBox: {position: 'relative', width: 44, height: 44},
  ringSvg: {position: 'absolute', inset: 0, transform: 'rotate(-90deg)'},
  ringArc: {transition: {default: 'stroke-dashoffset .5s ease', [CALM]: 'none'}},
  ringIn: {position: 'absolute', insetInlineStart: 6, insetBlockStart: 6},
  rowName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  block: {display: 'block'},
  verdict: {display: 'block', fontSize: 13, lineHeight: '18px', fontWeight: 500},
  good: {color: 'var(--color-text-success)'},
  late: {color: 'var(--color-text-warning)'},
  bad: {color: 'var(--color-text-error)'},

  // ---- person ----
  page: {
    maxWidth: 1000,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '28px 56px', [NARROW]: '16px 40px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  back: {marginInlineStart: -8, alignSelf: 'flex-start'},
  big: {margin: 0, fontSize: {default: 28, [PHONE]: 24}, lineHeight: 1.2, letterSpacing: '-0.02em', textWrap: 'balance'},
  top: {display: 'flex', flexDirection: 'column', gap: 4},

  // ---- timeline ----
  chart: {display: 'grid', gridTemplateColumns: '176px minmax(0, 1fr)', columnGap: 12},
  axis: {position: 'relative', height: 60, gridColumn: 2},
  day: {position: 'absolute', insetBlockEnd: 6, textAlign: 'center', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  body: {position: 'relative', gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'subgrid'},
  under: {position: 'absolute', insetBlock: 0, insetInlineStart: 188, insetInlineEnd: 0, pointerEvents: 'none'},
  weekend: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--on-weekend)'},
  first: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--it-soft)'},
  today: {position: 'absolute', insetBlock: 0, width: 2, marginInlineStart: -1, borderRadius: 1, backgroundColor: 'var(--color-text-primary)'},
  topTag: {position: 'absolute', insetBlockStart: 0, transform: 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 4, height: 20, paddingInline: 8, borderRadius: 10, fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap'},
  tagToday: {backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)'},
  tagFirst: {backgroundColor: 'var(--it-soft)', color: 'var(--it-ink)'},
  laneName: {gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, position: 'relative', height: 32, marginBlockStart: 6, fontSize: 13, color: 'var(--color-text-secondary)'},
  step: {
    gridColumn: '1 / -1',
    display: 'grid',
    gridTemplateColumns: 'subgrid',
    alignItems: 'center',
    position: 'relative',
    height: 36,
    padding: 0,
    paddingInlineStart: 24,
    border: 'none',
    borderRadius: 8,
    font: 'inherit',
    fontSize: 14,
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  stepOn: {backgroundColor: 'var(--color-overlay-hover)', fontWeight: 600},
  track: {position: 'relative', height: 20},
  bar: {position: 'absolute', insetBlock: 0, boxSizing: 'border-box', minWidth: 12, borderRadius: 6, transition: {default: 'left .45s cubic-bezier(.2,.7,.2,1), width .45s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  done: {backgroundColor: 'var(--it-brand)'},
  running: {
    backgroundColor: 'var(--it-brand)',
    backgroundImage: 'linear-gradient(120deg, transparent 35%, rgba(255,255,255,.28) 35% 65%, transparent 65%)',
    backgroundSize: '17px 100%',
    animationName: {default: slide, [CALM]: 'none'},
    animationDuration: '1.1s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  planned: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--it-brand)', backgroundColor: 'var(--color-background-surface)'},
  lateBar: {backgroundColor: 'var(--on-late)'},
  failed: {backgroundColor: 'var(--color-error)'},
  ask: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--on-late)', backgroundColor: 'var(--color-warning-muted)'},
  tip: {position: 'absolute', insetBlockStart: 1, fontSize: 12, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', paddingInline: 6, borderRadius: 5, backgroundColor: 'var(--color-background-surface)'},

  // ---- phone steps ----
  steps: {margin: 0, padding: 0, listStyle: 'none'},
  pLane: {display: 'flex', alignItems: 'center', gap: 8, paddingBlock: '12px 4px', fontSize: 13, color: 'var(--color-text-secondary)'},
  pStep: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 44, padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 14, color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 8, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  dot: {display: 'grid', placeItems: 'center', width: 20, height: 20, boxSizing: 'border-box', borderRadius: 10, color: 'var(--it-on)'},
  inline: {marginBlock: '4px 12px', padding: 14, borderRadius: 12, backgroundColor: 'var(--color-background-muted)'},

  // ---- chosen step ----
  detail: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 16},
  detailText: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px', textWrap: 'pretty'},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 14},
  log: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: '18px'},
  logRow: {display: 'grid', gridTemplateColumns: '116px minmax(0, 1fr)', columnGap: 12},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--it-brand)" />
      <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="var(--it-on)" />
    </svg>
  );
}

function Ring({hire, steps, tone}: {hire: Hire; steps: Step[]; tone: Tone}) {
  const part = steps.filter(step => step.state === 'done').length / steps.length;
  const length = 2 * Math.PI * 20.5;
  const color = tone === 'bad' ? 'var(--color-error)' : tone === 'late' ? 'var(--on-late)' : 'var(--it-brand)';
  return (
    <span {...stylex.props(s.ringBox)}>
      <svg viewBox="0 0 44 44" fill="none" strokeWidth="3" aria-hidden="true" {...stylex.props(s.ringSvg)}>
        <circle cx="22" cy="22" r="20.5" stroke="var(--color-border)" />
        <circle cx="22" cy="22" r="20.5" stroke={color} strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - part)} {...stylex.props(s.ringArc)} />
      </svg>
      <span {...stylex.props(s.ringIn)}>
        <Avatar name={hire.name} size={32} />
      </span>
    </span>
  );
}

function StepDetail({step, isUntitled, busy, onFix}: {step: Step; isUntitled?: boolean; busy: string | null; onFix: (fix: Fix) => void}) {
  return (
    <div {...stylex.props(s.detail)}>
      <div>
        {!isUntitled && (
          <Heading level={3} xstyle={s.h2}>
            {step.name}
          </Heading>
        )}
        <p {...stylex.props(s.detailText)}>{step.text}</p>
        {step.fixes != null && (
          <div {...stylex.props(s.acts)}>
            {step.fixes.map((fix, i) => (
              <Button key={fix.label} label={fix.label} variant={i === 0 && step.state !== 'ask' ? 'primary' : 'secondary'} isLoading={busy === fix.label} isDisabled={busy != null && busy !== fix.label} onClick={() => onFix(fix)} />
            ))}
          </div>
        )}
      </div>
      {step.log.length > 0 && (
        <ol aria-label="What happened" {...stylex.props(s.log)}>
          {step.log.map(([when, text], i) => (
            <li key={i} {...stylex.props(s.logRow)}>
              <span {...stylex.props(s.quiet, s.num)}>{when}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function ItOnboardingProvisioning() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const isPhone = useMediaQuery('(max-width: 720px)');
  const [openId, setOpenId] = useState('ken');
  const [isReading, setIsReading] = useState(false);
  const [changes, setChanges] = useState<Record<string, Partial<Step>>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current != null) clearTimeout(timer.current);
  }, []);

  const stepsOf = (hire: Hire): Step[] => hire.steps.map(step => ({...step, ...changes[\`\${hire.id}.\${step.id}\`]}));
  const people = [...HIRES].sort((a, b) => (a.start < 0 ? 99 : a.start) - (b.start < 0 ? 99 : b.start));
  const open = HIRES.find(hire => hire.id === openId) ?? HIRES[0];
  const steps = stepsOf(open);
  const verdict = verdictOf(open, steps);
  const first = open.name.split(' ')[0];
  const step = steps.find(item => item.id === (chosen ?? verdict.step)) ?? steps[0];
  const late = lateShip(open, steps);

  const applyFix = (fix: Fix) => {
    const target = open.id;
    const id = step.id;
    setChosen(id);
    setBusy(fix.label);
    timer.current = setTimeout(() => {
      setBusy(null);
      setChanges(current => {
        const next = {...current, [\`\${target}.\${id}\`]: {...fix.to, fixes: undefined}};
        for (const [other, change] of Object.entries(fix.then ?? {})) next[\`\${target}.\${other}\`] = change;
        return next;
      });
    }, 900);
  };

  const headline =
    verdict.tone === 'bad'
      ? \`\${first} can’t open \${steps.find(item => item.state === 'failed')?.name} yet\`
      : late != null
        ? \`\${first} will start without a laptop\`
        : steps.some(item => item.state === 'ask')
          ? \`\${first} needs a laptop picked\`
          : steps.every(item => item.state === 'done')
            ? \`\${first} is up and running\`
            : open.start <= 7
              ? \`\${first} is ready for \${LONG[dayAt(open.start).getUTCDay()]}\`
              : \`\${first} is on track\`;

  // The window runs from the earliest step to two days past the first day.
  const from = Math.floor(Math.min(0, ...steps.map(item => item.from)));
  const to = Math.ceil(Math.max(open.start + 1, 1, ...steps.map(item => item.to))) + 1;
  const span = to - from;
  const left = (day: number) => \`\${((day - from) / span) * 100}%\`;
  const width = (days: number) => \`\${(days / span) * 100}%\`;
  const dayList = Array.from({length: span}, (_, i) => from + i);
  const isTight = span > 16;

  const list = (
    <ul {...stylex.props(s.list)}>
      {people.map(hire => {
        const own = stepsOf(hire);
        const own2 = verdictOf(hire, own);
        const isOn = !isNarrow && hire.id === open.id;
        return (
          <li key={hire.id}>
            <button
              type="button"
              aria-current={isOn ? 'true' : undefined}
              onClick={() => {
                setOpenId(hire.id);
                setChosen(null);
                setIsReading(true);
              }}
              {...stylex.props(s.row, isOn && s.rowOn)}>
              <Ring hire={hire} steps={own} tone={own2.tone} />
              <span>
                <span {...stylex.props(s.rowName)}>{hire.name}</span>
                <span {...stylex.props(s.quiet, s.num, s.block)}>{startText(hire)}</span>
                <span {...stylex.props(s.verdict, own2.tone === 'good' && s.good, own2.tone === 'late' && s.late, own2.tone === 'bad' && s.bad)}>{own2.text}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const timeline = (
    <div {...stylex.props(s.chart)}>
      <div {...stylex.props(s.axis)}>
        {dayList.map(day => {
          const weekday = dayAt(day).getUTCDay();
          if (isTight && weekday !== 1 && day !== from) return null;
          return (
            <span key={day} {...stylex.props(s.day)} style={{left: left(day), width: isTight ? undefined : width(1)}}>
              {isTight ? dateOf(day) : WEEK[weekday]}
              {!isTight && (
                <>
                  <br />
                  {dayAt(day).getUTCDate()}
                </>
              )}
            </span>
          );
        })}
        <span {...stylex.props(s.topTag, s.tagToday)} style={{left: left(NOW)}}>
          Today
        </span>
        <span {...stylex.props(s.topTag, s.tagFirst)} style={{left: left(open.start + 0.5)}}>
          <FlagIcon size={12} aria-hidden="true" />
          First day
        </span>
      </div>
      <div {...stylex.props(s.body)}>
        <div aria-hidden="true" {...stylex.props(s.under)}>
          {dayList
            .filter(day => [0, 6].includes(dayAt(day).getUTCDay()))
            .map(day => (
              <span key={day} {...stylex.props(s.weekend)} style={{left: left(day), width: width(1)}} />
            ))}
          <span {...stylex.props(s.first)} style={{left: left(open.start), width: width(1)}} />
        </div>
        {(Object.keys(LANES) as Lane[]).map(lane => {
          const Glyph = LANES[lane].glyph;
          return (
            <Fragment key={lane}>
              <div {...stylex.props(s.laneName)}>
                <Glyph size={16} strokeWidth={1.8} aria-hidden="true" />
                {LANES[lane].name}
              </div>
              {steps
                .filter(item => item.lane === lane)
                .map(item => {
                  const isLate = item === late;
                  const hasTip = item.state !== 'done' && (item.state !== 'planned' || item.id === 'ship');
                  return (
                    <button key={item.id} type="button" aria-pressed={item.id === step.id} aria-label={\`\${item.name}, \${whenOf(item)}\`} onClick={() => setChosen(item.id)} {...stylex.props(s.step, item.id === step.id && s.stepOn)}>
                      <span>{item.name}</span>
                      <span {...stylex.props(s.track)}>
                        <span
                          {...stylex.props(
                            s.bar,
                            item.state === 'done' && s.done,
                            item.state === 'running' && s.running,
                            isLate && s.lateBar,
                            item.state === 'planned' && s.planned,
                            item.state === 'failed' && s.failed,
                            item.state === 'ask' && s.ask,
                          )}
                          style={{left: left(item.from), width: width(item.to - item.from)}}
                        />
                        {hasTip && (
                          <span {...stylex.props(s.tip, isLate && s.late, item.state === 'ask' && s.late, item.state === 'failed' && s.bad)} style={(item.to - from) / span > 0.82 ? {right: \`calc(\${width(to - item.from)} + 4px)\`} : {left: \`calc(\${left(item.to)} + 4px)\`}}>
                            {whenOf(item)}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
            </Fragment>
          );
        })}
        <div aria-hidden="true" {...stylex.props(s.under)}>
          <span {...stylex.props(s.today)} style={{left: left(NOW)}} />
        </div>
      </div>
    </div>
  );

  const phoneSteps = (
    <ul {...stylex.props(s.steps)}>
      {(Object.keys(LANES) as Lane[]).map(lane => {
        const Glyph = LANES[lane].glyph;
        return (
          <Fragment key={lane}>
            <li {...stylex.props(s.pLane)}>
              <Glyph size={16} strokeWidth={1.8} aria-hidden="true" />
              {LANES[lane].name}
            </li>
            {steps
              .filter(item => item.lane === lane)
              .map(item => {
                const isLate = item === late;
                const isBad = item.state === 'failed';
                return (
                  <li key={item.id}>
                    <button type="button" aria-expanded={item.id === step.id} onClick={() => setChosen(item.id)} {...stylex.props(s.pStep)}>
                      <span
                        {...stylex.props(
                          s.dot,
                          item.state === 'done' && s.done,
                          item.state === 'running' && s.running,
                          isLate && s.lateBar,
                          item.state === 'planned' && s.planned,
                          isBad && s.failed,
                          item.state === 'ask' && s.ask,
                        )}>
                        {item.state === 'done' && <CheckIcon size={12} strokeWidth={3} aria-hidden="true" />}
                        {isBad && <TriangleAlertIcon size={11} strokeWidth={2.5} aria-hidden="true" color="#FFFFFF" />}
                      </span>
                      <span {...stylex.props(item.id === step.id && s.strong)}>{item.name}</span>
                      <span {...stylex.props(s.quiet, s.num, (isLate || item.state === 'ask') && s.late, isBad && s.bad)}>{whenOf(item)}</span>
                    </button>
                    {item.id === step.id && (
                      <div {...stylex.props(s.inline)}>
                        <StepDetail isUntitled step={item} busy={busy} onFix={applyFix} />
                      </div>
                    )}
                  </li>
                );
              })}
          </Fragment>
        );
      })}
    </ul>
  );

  const person = (
    <div {...stylex.props(s.page)}>
      {isNarrow && <Button label="Everyone" variant="ghost" xstyle={s.back} icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />}
      <div {...stylex.props(s.top)}>
        <Heading level={2} xstyle={s.big}>
          {headline}
        </Heading>
        <span {...stylex.props(s.quiet, s.num)}>
          {open.job}, {open.place}. {startText(open)}.
        </span>
      </div>
      <section aria-label="Timeline" {...stylex.props(s.panel)}>
        {isPhone ? phoneSteps : timeline}
      </section>
      {!isPhone && (
        <section aria-label={step.name} role="status" {...stylex.props(s.panel)}>
          <StepDetail step={step} busy={busy} onFix={applyFix} />
        </section>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                New hires
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Avatar name="Tom Okonkwo" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={320} padding={0} isScrollable={false} label="People">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main">
            <Fragment key={isNarrow && !isReading ? 'list' : open.id}>{isNarrow && !isReading ? list : person}</Fragment>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};