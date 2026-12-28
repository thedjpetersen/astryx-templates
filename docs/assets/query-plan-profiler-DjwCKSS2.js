var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Query Performance Profiler: which queries cost the most, and which step is why.
 *
 * Frame: LayoutHeader (mark, database, planned changes) | LayoutPanel start 304:
 * queries by time per day | LayoutContent: the query’s numbers, changes to try,
 * and its plan | LayoutPanel end 408: the SQL and the selected step.
 *
 * Plan rows carry two measures. Time is the step’s own time against the whole
 * query; rows puts what the planner expected and what it got on one log scale,
 * so a bad guess shows as a long line. Turning a change on swaps in the plan it
 * would produce and leaves the old time as an outline. Selecting a step marks
 * the part of the SQL it comes from.
 *
 * Responsive contract:
 * - >=1200px: three columns.
 * - <1200px: the SQL moves above the plan and a step opens in an end Drawer.
 * - <900px: the query list becomes a picker.
 * - <=640px: each step stacks its two measures under its name.
 *
 * Container policy: rows with hairlines. The SQL is the only box.
 *
 * Color policy: tokens plus one ember orange. It marks heat: steps that take
 * most of the time, and guesses that are more than ten times off.
 *
 * Fixture policy: fixed plans, one for each combination of changes.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, CopyIcon, XIcon} from 'lucide-react';

// ============= QUERIES =============

interface Step {
  id: string;
  depth: number;
  op: string;
  on: string;
  /** Milliseconds spent in this step alone. */
  self: number;
  expected: number;
  rows: number;
  loops?: number;
  read?: string;
  dropped?: number;
  rule?: string;
  why: string;
  /** The part of the SQL this step comes from. */
  clause?: string;
}

interface Change {
  id: string;
  name: string;
  why: string;
  sql: string;
}

interface Query {
  id: string;
  name: string;
  from: string;
  callsPerDay: number;
  sql: string;
  changes: Change[];
  plan: (on: Set<string>) => Step[];
}

const QUERIES: Query[] = [
  {
    id: 'user-by-email',
    name: 'Find a user by email',
    from: 'sign-in service',
    callsPerDay: 96000,
    sql: \`select id, name, account_id
from users
where lower(email) = $1\`,
    changes: [
      {
        id: 'users-email',
        name: 'Index lower(email) on users',
        why: 'The index on email can’t help, because the query compares lower(email).',
        sql: 'create index concurrently users_lower_email\\n  on users (lower(email));',
      },
    ],
    plan: on =>
      on.has('users-email')
        ? [{id: 'users', depth: 0, op: 'Index scan', on: 'of users', self: 0.1, expected: 1, rows: 1, read: '32 KB', rule: 'lower(email) = $1', why: 'Goes straight to the one matching row.', clause: 'where lower(email) = $1'}]
        : [
            {id: 'gather', depth: 0, op: 'Gather', on: 'from 2 workers', self: 6, expected: 2050, rows: 1, why: 'Collects rows from two workers that split the table between them.'},
            {id: 'users', depth: 1, op: 'Full scan', on: 'of users', self: 142, expected: 2050, rows: 1, read: '61 MB', dropped: 410000, rule: 'lower(email) = $1', why: 'Reads all 410,000 users and lowercases each address to find one.', clause: 'where lower(email) = $1'},
          ],
  },
  {
    id: 'open-tickets',
    name: 'Open tickets for an account',
    from: 'support inbox',
    callsPerDay: 4100,
    sql: \`select t.id, t.subject, u.name,
       max(m.sent_at) as last_reply
from tickets t
join users u on u.id = t.assignee_id
join messages m on m.ticket_id = t.id
where t.account_id = $1
  and t.status = 'open'
group by t.id, t.subject, u.name
order by last_reply desc
limit 50\`,
    changes: [
      {
        id: 'messages-ticket',
        name: 'Index ticket_id, sent_at on messages',
        why: 'Every call reads all 4.2 million messages to keep 31,200.',
        sql: 'create index concurrently messages_ticket_sent\\n  on messages (ticket_id, sent_at);',
      },
      {
        id: 'tickets-account',
        name: 'Index account_id, status on tickets',
        why: 'Finds one account’s open tickets without reading the others.',
        sql: "create index concurrently tickets_open\\n  on tickets (account_id)\\n  where status = 'open';",
      },
    ],
    plan: on => {
      const hasMessages = on.has('messages-ticket');
      const hasTickets = on.has('tickets-account');
      const guess = hasTickets ? 1610 : 120;
      return [
        {id: 'limit', depth: 0, op: 'Limit', on: 'to 50 rows', self: 0.1, expected: 50, rows: 50, why: 'Stops after the first 50 rows.', clause: 'limit 50'},
        {id: 'sort', depth: 1, op: 'Sort', on: 'by last_reply', self: 2.8, expected: guess, rows: 1840, rule: 'last_reply desc', why: 'Sorts every open ticket in memory, because the newest reply isn’t known until the messages are grouped.', clause: 'order by last_reply desc'},
        {id: 'group', depth: 2, op: 'Group', on: 'by ticket', self: hasMessages ? 9 : 41, expected: guess, rows: 1840, why: 'Finds the newest reply for each ticket.', clause: 'max(m.sent_at) as last_reply'},
        {
          id: 'join-messages',
          depth: 3,
          op: hasMessages ? 'Nested loop' : 'Hash join',
          on: hasMessages ? 'over messages' : 'with messages',
          self: hasMessages ? 3.4 : 212,
          expected: hasTickets ? 27400 : 980,
          rows: 31200,
          rule: 'm.ticket_id = t.id',
          why: hasMessages ? 'Looks up each ticket’s messages, one ticket at a time.' : 'Checks every message against the open tickets. The planner expected 32 times fewer matches.',
          clause: 'join messages m on m.ticket_id = t.id',
        },
        hasMessages
          ? {id: 'messages', depth: 4, op: 'Index scan', on: 'of messages', self: 17, expected: 18, rows: 17, loops: 1840, read: '9 MB', rule: 'm.ticket_id = t.id', why: 'Runs 1,840 times, once for each ticket, and reads about 17 messages each time.', clause: 'join messages m on m.ticket_id = t.id'}
          : {id: 'messages', depth: 4, op: 'Full scan', on: 'of messages', self: 1310, expected: 4180000, rows: 4210000, read: '1.3 GB', why: 'Reads the whole messages table. Fewer than one row in a hundred is used.', clause: 'join messages m on m.ticket_id = t.id'},
        {id: 'join-users', depth: 4, op: 'Hash join', on: 'with users', self: 6.2, expected: guess, rows: 1840, rule: 'u.id = t.assignee_id', why: 'Adds the name of the person each ticket is assigned to.', clause: 'join users u on u.id = t.assignee_id'},
        hasTickets
          ? {id: 'tickets', depth: 5, op: 'Index scan', on: 'of tickets', self: 2.1, expected: 1610, rows: 1840, read: '3 MB', rule: "account_id = $1, status = 'open'", why: 'Reads only this account’s open tickets.', clause: "where t.account_id = $1\\n  and t.status = 'open'"}
          : {id: 'tickets', depth: 5, op: 'Full scan', on: 'of tickets', self: 258, expected: 120, rows: 1840, read: '188 MB', dropped: 611000, rule: "account_id = $1, status = 'open'", why: 'Reads 612,840 tickets and throws away all but 1,840.', clause: "where t.account_id = $1\\n  and t.status = 'open'"},
        {id: 'users', depth: 5, op: 'Index scan', on: 'of users', self: 3.9, expected: 240, rows: 212, read: '1 MB', why: 'Reads the support staff, who are few enough to keep in memory.', clause: 'join users u on u.id = t.assignee_id'},
      ];
    },
  },
  {
    id: 'seat-limits',
    name: 'Accounts near their seat limit',
    from: 'billing job',
    callsPerDay: 620,
    sql: \`select a.id, a.name, count(*) as seats
from accounts a
join users u on u.account_id = a.id
where a.plan = 'team'
  and a.billing = 'yearly'
group by a.id
having count(*) > a.seat_limit * 0.9\`,
    changes: [
      {
        id: 'accounts-stats',
        name: 'Tell the planner plan and billing go together',
        why: 'It treats them as unrelated, expects 6 accounts and gets 18,400.',
        sql: 'create statistics accounts_plan_billing\\n  on plan, billing from accounts;\\nanalyze accounts;',
      },
    ],
    plan: on => {
      const isKnown = on.has('accounts-stats');
      return [
        {id: 'group', depth: 0, op: 'Group', on: 'by account', self: 88, expected: isKnown ? 6100 : 2, rows: 1270, dropped: 17130, rule: 'count(*) > seat_limit * 0.9', why: 'Counts the users in each account and keeps the ones above 90% of their limit.', clause: 'having count(*) > a.seat_limit * 0.9'},
        {id: 'join', depth: 1, op: isKnown ? 'Hash join' : 'Nested loop', on: isKnown ? 'with users' : 'over users', self: isKnown ? 64 : 41, expected: isKnown ? 288000 : 94, rows: 296000, rule: 'u.account_id = a.id', why: isKnown ? 'Reads both tables once and matches them in memory.' : 'Chosen because the planner expected 6 accounts. A lookup for each of 18,400 is much slower than one pass.', clause: 'join users u on u.account_id = a.id'},
        {id: 'accounts', depth: 2, op: 'Full scan', on: 'of accounts', self: 21, expected: isKnown ? 18100 : 6, rows: 18400, read: '14 MB', dropped: 33600, rule: "plan = 'team', billing = 'yearly'", why: isKnown ? 'Reads all accounts, which is right when a third of them match.' : 'Nearly every team plan is billed yearly. The planner multiplies the two shares and expects 6 rows.', clause: "where a.plan = 'team'\\n  and a.billing = 'yearly'"},
        isKnown
          ? {id: 'users', depth: 2, op: 'Full scan', on: 'of users', self: 71, expected: 410000, rows: 410000, read: '61 MB', why: 'Reads all users once, which is cheaper than 18,400 lookups.', clause: 'join users u on u.account_id = a.id'}
          : {id: 'users', depth: 2, op: 'Index scan', on: 'of users', self: 906, expected: 16, rows: 16, loops: 18400, read: '512 MB', rule: 'u.account_id = a.id', why: 'Each lookup is fast, but it runs 18,400 times.', clause: 'join users u on u.account_id = a.id'},
      ];
    },
  },
  {
    id: 'one-ticket',
    name: 'Load one ticket',
    from: 'support inbox',
    callsPerDay: 410000,
    sql: \`select t.*, u.name
from tickets t
left join users u on u.id = t.assignee_id
where t.id = $1\`,
    changes: [],
    plan: () => [
      {id: 'join', depth: 0, op: 'Nested loop', on: 'over ticket and user', self: 0.1, expected: 1, rows: 1, why: 'Joins one ticket to one person.', clause: 'left join users u on u.id = t.assignee_id'},
      {id: 'tickets', depth: 1, op: 'Index scan', on: 'of tickets', self: 0.3, expected: 1, rows: 1, read: '32 KB', rule: 't.id = $1', why: 'Goes straight to the ticket by its primary key.', clause: 'where t.id = $1'},
      {id: 'users', depth: 1, op: 'Index scan', on: 'of users', self: 0.2, expected: 1, rows: 1, read: '24 KB', rule: 'u.id = t.assignee_id', why: 'Goes straight to the person by their primary key.', clause: 'left join users u on u.id = t.assignee_id'},
    ],
  },
  {
    id: 'weekly-senders',
    name: 'People writing in each week',
    from: 'weekly report',
    callsPerDay: 60,
    sql: \`select
  date_trunc('week', sent_at) as week,
  count(distinct sender_id) as people
from messages
where sent_at > now() - interval '1 year'
group by week
order by week\`,
    changes: [
      {
        id: 'sort-memory',
        name: 'Give the report 256 MB to sort in',
        why: 'The sort needs 214 MB, has 4 MB, and uses the disk instead.',
        sql: "alter role reporting\\n  set work_mem = '256MB';",
      },
    ],
    plan: on => {
      const hasMemory = on.has('sort-memory');
      return [
        {id: 'group', depth: 0, op: 'Group', on: 'by week', self: 640, expected: 53, rows: 53, why: 'Counts each sender once a week, which is why the rows have to be sorted first.', clause: 'count(distinct sender_id) as people'},
        {id: 'sort', depth: 1, op: 'Sort', on: 'by week, sender_id', self: hasMemory ? 510 : 1480, expected: 2840000, rows: 2910000, read: hasMemory ? undefined : '214 MB', rule: 'week, sender_id', why: hasMemory ? 'Fits in memory now, so nothing is written to disk.' : 'Doesn’t fit in memory. It writes 214 MB to disk and reads it back.', clause: 'order by week'},
        {id: 'messages', depth: 2, op: 'Full scan', on: 'of messages', self: 690, expected: 2840000, rows: 2910000, read: '1.3 GB', dropped: 1300000, rule: "sent_at > now() - interval '1 year'", why: 'Two thirds of the table is from the last year, so reading all of it is the right choice.', clause: "where sent_at > now() - interval '1 year'"},
      ];
    },
  },
];

const NOTHING = new Set<string>();

function totalOf(plan: Step[]): number {
  return plan.reduce((total, step) => total + step.self, 0);
}

function hottest(plan: Step[]): string {
  return plan.reduce((most, step) => (step.self > most.self ? step : most)).id;
}

/** How many times off the guess was, in whichever direction. */
function missBy(step: Step): number {
  return Math.max(step.rows, 1) / Math.max(step.expected, 1) >= 1 ? Math.max(step.rows, 1) / Math.max(step.expected, 1) : Math.max(step.expected, 1) / Math.max(step.rows, 1);
}

// ============= WORDS =============

function showMs(ms: number): string {
  if (ms >= 1000) return \`\${(ms / 1000).toFixed(2)} s\`;
  return \`\${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms\`;
}

function showDay(seconds: number): string {
  if (seconds < 60) return \`\${Math.max(1, Math.round(seconds))} s\`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return \`\${minutes} min\`;
  return minutes % 60 === 0 ? \`\${minutes / 60} hr\` : \`\${Math.floor(minutes / 60)} hr \${minutes % 60} min\`;
}

function showRows(n: number): string {
  if (n >= 1e6) return \`\${(n / 1e6).toFixed(1)}M\`;
  return n.toLocaleString('en-US');
}

const KEYWORDS = /\\b(select|from|left join|join|on|where|and|group by|order by|having|limit|as|desc|distinct|interval)\\b/g;

interface Piece {
  text: string;
  isKeyword: boolean;
  isMarked: boolean;
}

function piecesOf(sql: string, clause: string | undefined): Piece[] {
  const start = clause ? sql.indexOf(clause) : -1;
  const end = start + (clause?.length ?? 0);
  const cuts = new Set([0, sql.length]);
  const keywords: [number, number][] = [];
  for (const match of sql.matchAll(KEYWORDS)) {
    keywords.push([match.index, match.index + match[0].length]);
    cuts.add(match.index).add(match.index + match[0].length);
  }
  if (start >= 0) cuts.add(start).add(end);
  const points = [...cuts].sort((a, b) => a - b);
  return points.slice(0, -1).map((point, i) => ({
    text: sql.slice(point, points[i + 1]),
    isKeyword: keywords.some(([from, to]) => point >= from && point < to),
    isMarked: start >= 0 && point >= start && point < end,
  }));
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#B23A06, #FF9D66)',
  '--color-text-accent': 'light-dark(#B23A06, #FF9D66)',
  '--color-on-accent': 'light-dark(#FFFFFF, #341002)',
  '--color-accent-muted': 'light-dark(rgba(178, 58, 6, 0.08), rgba(255, 157, 102, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #151311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151311)',
  '--color-text-secondary': 'light-dark(#645D57, #ADA59E)',
  '--qp-cool': 'light-dark(#CFC7C0, #524A44)',
  '--qp-warm': 'light-dark(#EBA177, #A8582F)',
  '--qp-track': 'light-dark(rgba(96, 64, 40, 0.1), rgba(255, 226, 206, 0.1))',
  '--qp-code': 'light-dark(#FAF7F5, #0F0D0C)',
  '--qp-mark': 'light-dark(#FFE1CF, #4A2413)',
  '--qp-keyword': 'light-dark(#8A3A12, #F0A985)',
  '--qp-good': 'light-dark(#1B7A4A, #69D39C)',
  '--qp-tree': 'light-dark(#C9C0B8, #514942)',
} as CSSProperties;

const NO_PANEL = '@media (max-width: 1199px)';
const NO_RAIL = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 640px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, minHeight: 36},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  planned: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  saved: {fontWeight: 600, color: 'var(--qp-good)'},

  // ---- query list ----
  railHead: {paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 6},
  railTitle: {fontSize: 15, lineHeight: '20px'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  railList: {paddingInline: 8, paddingBlockEnd: 16},
  query: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 12,
    rowGap: 2,
    alignItems: 'baseline',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  queryOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  queryName: {fontWeight: 600, gridColumn: '1 / -1'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  dayTrack: {position: 'relative', gridColumn: '1 / -1', height: 6, marginBlockStart: 5, borderRadius: 3, backgroundColor: 'var(--qp-track)'},
  dayFill: (width: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, borderRadius: 3, backgroundColor: 'var(--color-accent)', minWidth: 3}),
  dayGhost: (width: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, borderRadius: 3, boxShadow: 'inset 0 0 0 1px var(--color-accent)', opacity: 0.55}),

  // ---- summary ----
  picker: {paddingInline: 16, paddingBlockStart: 14, display: {default: 'none', [NO_RAIL]: 'block'}},
  top: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 22, paddingBlockEnd: 20},
  title: {fontSize: {default: 24, [PHONE]: 21}, lineHeight: '30px', letterSpacing: '-0.02em'},
  subtitle: {margin: 0, marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  numbers: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginBlockStart: 14},
  big: {fontSize: 30, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.02em'},
  was: {fontSize: 18, lineHeight: '26px', color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  faster: {fontSize: 15, lineHeight: '22px', fontWeight: 600, color: 'var(--qp-good)'},

  // ---- changes ----
  section: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 16, paddingBlockEnd: 8},
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  change: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 16, alignItems: 'center', paddingBlock: 10, fontSize: 14, lineHeight: '20px'},
  changeName: {fontWeight: 600},
  changeWhy: {margin: 0, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  changeSql: {
    gridColumn: '1 / -1',
    margin: 0,
    marginBlockStart: 8,
    paddingBlock: 9,
    paddingInline: 12,
    borderRadius: 8,
    backgroundColor: 'var(--qp-code)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  fine: {margin: 0, marginBlock: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- plan ----
  planHead: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 150px 190px', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    alignItems: 'baseline',
    paddingBlockEnd: 6,
  },
  planNote: {display: {default: 'block', [PHONE]: 'none'}},
  legend: {display: {default: 'flex', [PHONE]: 'none'}, justifyContent: 'space-between'},
  legendItem: {display: 'flex', alignItems: 'center', gap: 6},
  steps: {marginInline: {default: -16, [PHONE]: -8}, paddingBlockEnd: 16},
  step: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 150px 190px', [PHONE]: 'minmax(0, 1fr) minmax(0, 1fr)'},
    columnGap: {default: 24, [PHONE]: 16},
    rowGap: 6,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 54,
    paddingInline: {default: 16, [PHONE]: 8},
    paddingBlock: {default: 0, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  stepOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  stepName: {display: 'flex', alignItems: 'center', alignSelf: 'stretch', minWidth: 0, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  tree: (width: number) => ({position: 'relative', alignSelf: 'stretch', flexShrink: 0, width, marginBlockStart: {default: 0, [PHONE]: -9}, marginBlockEnd: {default: 0, [PHONE]: -6}}),
  /** The measures sit between names on a phone and would cut the lines. */
  treeWires: {display: {default: 'inline', [PHONE]: 'none'}},
  treeLines: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  stepWords: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  stepOp: {fontWeight: 600},
  stepSoft: {color: 'var(--color-text-secondary)'},
  measure: {display: 'block', minWidth: 0},
  measureTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},
  hot: {color: 'var(--color-text-accent)', fontWeight: 600},
  timeTrack: {position: 'relative', display: 'block', height: 8, marginBlockStart: 4, borderRadius: 2, backgroundColor: 'var(--qp-track)'},
  timeFill: (width: string, ink: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, minWidth: 2, borderRadius: 2, backgroundColor: ink}),
  timeGhost: (width: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, borderRadius: 2, boxShadow: 'inset 0 0 0 1px var(--qp-warm)'}),
  guess: {display: 'block', width: '100%', height: 12, marginBlockStart: 2, overflow: 'visible'},

  // ---- sql ----
  aside: {paddingInline: {default: 24, [PHONE]: 16}, paddingBlock: 20},
  sql: {
    margin: 0,
    paddingBlock: 14,
    paddingInline: 16,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--qp-code)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  keyword: {color: 'var(--qp-keyword)', fontWeight: 600},
  marked: {backgroundColor: 'var(--qp-mark)', paddingBlock: 2, borderRadius: 2},

  // ---- step detail ----
  detailTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 32},
  detail: {marginBlockStart: 24},
  detailFlat: {marginBlockStart: 0},
  detailTitle: {fontSize: 18, lineHeight: '26px', letterSpacing: '-0.01em'},
  detailWhy: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '21px', textWrap: 'pretty'},
  facts: {margin: 0, marginBlockStart: 14},
  fact: {
    display: 'grid',
    gridTemplateColumns: '132px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 7,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, overflowWrap: 'anywhere'},
  code: {fontFamily: 'var(--font-family-code)', fontSize: 13},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g stroke="var(--color-on-accent)" strokeWidth="2.600" strokeLinecap="round">
        <path d="M7 8.500h14" />
        <path d="M10 14h11" opacity="0.75" />
        <path d="M16 19.500h5" opacity="0.5" />
      </g>
    </svg>
  );
}

const INDENT = 18;

/** Elbows that join each step to the step it feeds. */
function TreeLines({plan, index}: {plan: Step[]; index: number}) {
  const {depth} = plan[index];
  const hasLater = (level: number) => {
    for (let i = index + 1; i < plan.length; i++) {
      if (plan[i].depth < level) return false;
      if (plan[i].depth === level) return true;
    }
    return false;
  };
  const hasChild = plan[index + 1]?.depth === depth + 1;
  const width = depth * INDENT + 16;
  const x = (level: number) => level * INDENT + 5;
  return (
    <span {...stylex.props(s.tree(width))}>
      <svg aria-hidden="true" {...stylex.props(s.treeLines)}>
        <g fill="none" stroke="var(--qp-tree)" strokeWidth="1.500" {...stylex.props(s.treeWires)}>
          {Array.from({length: depth}, (_, level) => {
            if (level === depth - 1) {
              return (
                <g key={level}>
                  <line x1={x(level)} x2={x(level)} y1="0" y2={hasLater(depth) ? '100%' : '50%'} />
                  <line x1={x(level)} x2={x(depth) - 4} y1="50%" y2="50%" />
                </g>
              );
            }
            return hasLater(level + 1) ? <line key={level} x1={x(level)} x2={x(level)} y1="0" y2="100%" /> : null;
          })}
          {hasChild && <line x1={x(depth)} x2={x(depth)} y1="50%" y2="100%" />}
        </g>
        <circle cx={x(depth)} cy="50%" r="3.500" fill="var(--qp-tree)" />
      </svg>
    </span>
  );
}

function Guess({step}: {step: Step}) {
  // Log scale from 1 row to 10 million.
  const at = (n: number) => (Math.log10(Math.max(1, n)) / 7) * 100;
  const expected = at(step.expected);
  const actual = at(step.rows);
  const isOff = missBy(step) > 10;
  const ink = isOff ? 'var(--color-accent)' : 'var(--color-text-secondary)';
  return (
    <svg aria-hidden="true" {...stylex.props(s.guess)}>
      <line x1="0" x2="100%" y1="6" y2="6" stroke="var(--qp-track)" strokeWidth="2" />
      <line x1={\`\${Math.min(expected, actual)}%\`} x2={\`\${Math.max(expected, actual)}%\`} y1="6" y2="6" stroke={ink} strokeWidth="2" />
      <circle cx={\`\${expected}%\`} cy="6" r="4" fill="var(--color-background-body)" stroke={ink} strokeWidth="1.500" />
      <circle cx={\`\${actual}%\`} cy="6" r="4.500" fill={ink} />
    </svg>
  );
}

interface PlanProps {
  plan: Step[];
  /** The plan as it runs today, for the outlines. */
  before: Step[];
  isChanged: boolean;
  selectedId: string;
  onSelect: (id: string) => void;
}

function Plan({plan, before, isChanged, selectedId, onSelect}: PlanProps) {
  const total = totalOf(before);
  // Nothing glows in a query that is already quick.
  const isSlow = total > 20;
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.planHead)}>
        <Heading level={3} xstyle={s.sectionTitle}>
          {isChanged ? 'Plan with the change' : 'Plan'}
        </Heading>
        <span {...stylex.props(s.small, s.planNote)}>Own time</span>
        <span {...stylex.props(s.small, s.planNote, s.legend)}>
          <span {...stylex.props(s.legendItem)}>
            <svg width="9" height="9" aria-hidden="true">
              <circle cx="4.500" cy="4.500" r="4.500" fill="var(--color-text-secondary)" />
            </svg>
            Rows
          </span>
          <span {...stylex.props(s.legendItem)}>
            Expected
            <svg width="9" height="9" aria-hidden="true">
              <circle cx="4.500" cy="4.500" r="3.700" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" />
            </svg>
          </span>
        </span>
      </div>
      <ol {...stylex.props(s.list, s.steps)}>
        {plan.map((step, index) => {
          const share = step.self / total;
          const old = isChanged ? before.find(other => other.id === step.id) : undefined;
          const isOff = missBy(step) > 10;
          const isHot = isSlow && share > 0.4;
          const ink = isHot ? 'var(--color-accent)' : isSlow && share > 0.1 ? 'var(--qp-warm)' : 'var(--qp-cool)';
          return (
            <li key={step.id}>
              <button type="button" aria-pressed={step.id === selectedId} onClick={() => onSelect(step.id)} {...stylex.props(s.step, step.id === selectedId && s.stepOn)}>
                <span {...stylex.props(s.stepName)}>
                  <TreeLines plan={plan} index={index} />
                  <span {...stylex.props(s.stepWords)}>
                    <span {...stylex.props(s.stepOp)}>{step.op}</span> <span {...stylex.props(s.stepSoft)}>{step.on}</span>
                  </span>
                </span>
                <span {...stylex.props(s.measure)}>
                  <span {...stylex.props(s.measureTop)}>
                    <span {...stylex.props(isHot && s.hot)}>{showMs(step.self)}</span>
                    {old && old.self > step.self * 1.2 && <span {...stylex.props(s.stepSoft)}>was {showMs(old.self)}</span>}
                  </span>
                  <span {...stylex.props(s.timeTrack)}>
                    <span {...stylex.props(s.timeFill(\`\${share * 100}%\`, ink))} />
                    {old && old.self > step.self * 1.2 && <span {...stylex.props(s.timeGhost(\`\${(old.self / total) * 100}%\`))} />}
                  </span>
                </span>
                <span {...stylex.props(s.measure)}>
                  <span {...stylex.props(s.measureTop)}>
                    <span {...stylex.props(isOff && s.hot)}>
                      {showRows(step.rows)}
                      {step.loops && \` × \${showRows(step.loops)}\`}
                    </span>
                    <span {...stylex.props(s.stepSoft)}>{showRows(step.expected)}</span>
                  </span>
                  <Guess step={step} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Sql({sql, clause}: {sql: string; clause: string | undefined}) {
  return (
    <pre {...stylex.props(s.sql)} aria-label="Query">
      {piecesOf(sql, clause).map((piece, i) => (
        <span key={i} {...stylex.props(piece.isKeyword && s.keyword, piece.isMarked && s.marked)}>
          {piece.text}
        </span>
      ))}
    </pre>
  );
}

function StepDetail({step, total, onClose}: {step: Step; total: number; onClose?: () => void}) {
  const miss = missBy(step);
  const facts: [string, string, boolean?][] = [
    ['Own time', \`\${showMs(step.self)}, \${Math.round((step.self / total) * 100)}% of the query\`],
    ['Rows', step.loops ? \`\${showRows(step.rows)}, \${showRows(step.loops)} times\` : showRows(step.rows)],
    ['Expected', miss > 10 ? \`\${showRows(step.expected)}, off by \${Math.round(miss).toLocaleString('en-US')}×\` : showRows(step.expected)],
  ];
  if (step.dropped) facts.push(['Thrown away', \`\${showRows(step.dropped)} rows\`]);
  if (step.read) facts.push([step.op === 'Sort' ? 'On disk' : 'Read', step.read]);
  if (step.rule) facts.push(['Condition', step.rule, true]);
  return (
    <section {...stylex.props(s.detail, onClose && s.detailFlat)}>
      <div {...stylex.props(s.detailTop)}>
        <Heading level={2} xstyle={s.detailTitle}>
          {step.op} {step.on}
        </Heading>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>
      <p {...stylex.props(s.detailWhy)}>{step.why}</p>
      <dl {...stylex.props(s.facts)}>
        {facts.map(([name, value, isCode]) => (
          <div key={name} {...stylex.props(s.fact)}>
            <dt {...stylex.props(s.factName)}>{name}</dt>
            <dd {...stylex.props(s.factValue, isCode && s.code)}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ============= PAGE =============

export default function QueryPlanProfiler() {
  const hasPanel = !useMediaQuery(NO_PANEL.replace('@media ', ''));
  const hasRail = !useMediaQuery(NO_RAIL.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [queryId, setQueryId] = useState('open-tickets');
  const [on, setOn] = useState<Set<string>>(NOTHING);
  const [stepId, setStepId] = useState('messages');
  const [isStepOpen, setIsStepOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const query = QUERIES.find(one => one.id === queryId)!;
  const before = query.plan(NOTHING);
  const plan = query.plan(on);
  const isChanged = query.changes.some(change => on.has(change.id));
  const step = plan.find(one => one.id === stepId) ?? plan[0];
  const totalBefore = totalOf(before);
  const total = totalOf(plan);

  const perDay = (one: Query, changes: Set<string>) => (totalOf(one.plan(changes)) * one.callsPerDay) / 1000;
  const ranked = [...QUERIES].sort((a, b) => perDay(b, on) - perDay(a, on));
  const most = Math.max(...QUERIES.map(one => perDay(one, NOTHING)));
  const planned = QUERIES.flatMap(one => one.changes).filter(change => on.has(change.id));
  const saved = QUERIES.reduce((sum, one) => sum + perDay(one, NOTHING) - perDay(one, on), 0);

  const openQuery = (id: string) => {
    setQueryId(id);
    setStepId(hottest(QUERIES.find(one => one.id === id)!.plan(on)));
  };
  const toggle = (change: Change) => {
    const next = new Set(on);
    if (!next.delete(change.id)) next.add(change.id);
    setOn(next);
    setIsCopied(false);
    const nextPlan = query.plan(next);
    if (!nextPlan.some(one => one.id === stepId)) setStepId(hottest(nextPlan));
  };
  const copy = () => {
    void navigator.clipboard?.writeText(planned.map(change => change.sql).join('\\n\\n')).catch(() => undefined);
    setIsCopied(true);
  };

  const sql = <Sql sql={query.sql} clause={step.clause} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Slow queries
                </Heading>
              </div>
              {planned.length > 0 ? (
                <>
                  <span {...stylex.props(s.planned)} aria-live="polite">
                    {planned.length} {planned.length === 1 ? 'change' : 'changes'}, <span {...stylex.props(s.saved)}>{showDay(saved)} less a day</span>
                  </span>
                  <Button label={isCopied ? 'Copied' : 'Copy SQL'} variant="primary" icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />} onClick={copy} />
                </>
              ) : (
                <span {...stylex.props(s.planned)}>{isPhone ? 'Last 24 hours' : 'support-db, last 24 hours'}</span>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={304} padding={0} label="Queries">
              <div {...stylex.props(s.railHead)}>
                <Heading level={2} xstyle={s.railTitle}>
                  Time per day
                </Heading>
              </div>
              <ul {...stylex.props(s.list, s.railList)}>
                {ranked.map(one => {
                  const now = perDay(one, on);
                  const was = perDay(one, NOTHING);
                  return (
                    <li key={one.id}>
                      <button type="button" aria-current={one.id === queryId || undefined} onClick={() => openQuery(one.id)} {...stylex.props(s.query, one.id === queryId && s.queryOn)}>
                        <span {...stylex.props(s.queryName)}>{one.name}</span>
                        <span {...stylex.props(s.small)}>
                          {showMs(totalOf(one.plan(on)))}, {showRows(one.callsPerDay)} times
                        </span>
                        <span {...stylex.props(s.small)}>{showDay(now)}</span>
                        <span {...stylex.props(s.dayTrack)}>
                          <span {...stylex.props(s.dayFill(\`\${(now / most) * 100}%\`))} />
                          {now < was && <span {...stylex.props(s.dayGhost(\`\${(was / most) * 100}%\`))} />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={query.name}>
            <div {...stylex.props(s.picker)}>
              <Selector label="Query" isLabelHidden width="100%" value={queryId} onChange={openQuery} options={ranked.map(one => ({value: one.id, label: \`\${one.name}, \${showDay(perDay(one, on))} a day\`}))} />
            </div>
            <div {...stylex.props(s.top)}>
              <Heading level={2} xstyle={s.title}>
                {query.name}
              </Heading>
              <p {...stylex.props(s.subtitle)}>
                From the {query.from}, {query.callsPerDay.toLocaleString('en-US')} times a day
              </p>
              <div {...stylex.props(s.numbers)} aria-live="polite">
                <span {...stylex.props(s.big)}>{showMs(total)}</span>
                {isChanged && <span {...stylex.props(s.was)}>{showMs(totalBefore)}</span>}
                {isChanged && <span {...stylex.props(s.faster)}>{totalBefore / total >= 10 ? Math.round(totalBefore / total).toLocaleString('en-US') : (totalBefore / total).toFixed(1)}× faster</span>}
              </div>
            </div>
            {!hasPanel && <div {...stylex.props(s.aside)} style={{paddingBlockStart: 0}}>{sql}</div>}
            <section {...stylex.props(s.section)}>
              <Heading level={3} xstyle={s.sectionTitle}>
                {query.changes.length === 0 ? 'Nothing to change' : 'Try a change'}
              </Heading>
              {query.changes.length === 0 && <p {...stylex.props(s.fine)}>Every step goes straight to the rows it needs. It’s on this list because it runs so often.</p>}
              {query.changes.map(change => (
                <div key={change.id} {...stylex.props(s.change)}>
                  <div>
                    <span {...stylex.props(s.changeName)}>{change.name}</span>
                    <p {...stylex.props(s.changeWhy)}>{change.why}</p>
                  </div>
                  <Switch label={change.name} isLabelHidden value={on.has(change.id)} onChange={() => toggle(change)} />
                  {on.has(change.id) && <pre {...stylex.props(s.changeSql)}>{change.sql}</pre>}
                </div>
              ))}
            </section>
            <Plan
              plan={plan}
              before={before}
              isChanged={isChanged}
              selectedId={step.id}
              onSelect={id => {
                setStepId(id);
                setIsStepOpen(true);
              }}
            />
          </LayoutContent>
        }
        end={
          hasPanel ? (
            <LayoutPanel hasDivider width={408} padding={0} label="Query and step">
              <div {...stylex.props(s.aside)}>
                {sql}
                <StepDetail step={step} total={total} />
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
      {!hasPanel && (
        <Drawer isOpen={isStepOpen} onOpenChange={setIsStepOpen} side="end" width={isPhone ? '100%' : 420} experimental={{isFullWidthOnMobile: true}} padding={0} label="Step">
          <div {...stylex.props(s.aside)}>
            <StepDetail step={step} total={total} onClose={() => setIsStepOpen(false)} />
          </div>
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};