var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons search: one query across every app in the suite.
 *
 * Frame: 60px header with the query | tabs with counts and two filters |
 * 480px ranked results | live preview of the picked result.
 *
 * It is a real search. The query is split into words, a quoted phrase and
 * operators, then run over the full text of each item. Titles count for more
 * than headings, headings for more than body text, and newer beats older. The
 * tab counts, the snippets, the match counts and the preview highlights all
 * come from that one pass.
 *
 * Interaction contract:
 *   type                   results update on every key
 *   up, down               move through results; the preview follows
 *   Enter                  opens the result full width; Esc goes back
 *   Cmd+K or /             back to the query
 *   Person, Date menus     write from: and newer: into the query, so typing
 *                          and clicking are the same filter
 *   up, down in preview    step through the matches inside a file
 *
 * Responsive contract:
 *   >=1024px  results | preview
 *   <1024px   results; picking one opens it full width with a way back
 *   <640px    tabs scroll sideways; filter menus show icons only
 *
 * Fixture policy: fixed on Thursday, July 16. No clock, no network.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowLeftIcon, CalendarIcon, CheckIcon, ChevronDownIcon, ChevronUpIcon, ClockIcon, LinkIcon, Maximize2Icon, SearchIcon, UserIcon} from 'lucide-react';

// ============= SUITE ART =============

type App = 'docs' | 'sheets' | 'slides' | 'meet' | 'mail' | 'drive';

/** App tiles keep one colour in both themes, like icons on a phone. */
const APP_TILE: Record<App, string> = {
  docs: '#2F6FDE',
  sheets: '#1F8757',
  slides: '#D9730D',
  meet: '#0B7C8B',
  mail: '#CF4038',
  drive: '#6558D3',
};

function AppIcon({app, size}: {app: App; size: number}) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="48" height="48" rx="13" fill={APP_TILE[app]} />
      {app === 'docs' && (
        <g>
          <path d="M14 13 C14 11.3 15.3 10 17 10 L27 10 L34 17 L34 35 C34 36.7 32.7 38 31 38 L17 38 C15.3 38 14 36.7 14 35Z" fill="#FFFFFF" />
          <path d="M27 10 L34 17 L29 17 C27.9 17 27 16.1 27 15Z" fill={APP_TILE[app]} opacity="0.45" />
          <path d="M18.5 23 H29.5 M18.5 28 H29.5 M18.5 33 H25" stroke={APP_TILE[app]} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {app === 'sheets' && (
        <g>
          <rect x="11" y="12" width="26" height="24" rx="4" fill="#FFFFFF" />
          <path d="M11 20 H37 M11 28 H37 M20 12 V36" stroke={APP_TILE[app]} strokeWidth="2.2" />
          <rect x="21.2" y="21.2" width="15" height="5.6" fill={APP_TILE[app]} opacity="0.35" />
        </g>
      )}
      {app === 'slides' && (
        <g>
          <rect x="10" y="13" width="28" height="19" rx="4" fill="#FFFFFF" />
          <path d="M15 27 L21 20.5 L25 24.5 L28 21.5 L33 27Z" fill={APP_TILE[app]} />
          <path d="M20 37 H28" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}
      {app === 'meet' && (
        <g fill="#FFFFFF">
          <rect x="9" y="15" width="19" height="18" rx="5.5" />
          <path d="M30 22 L36.4 17.6 C37.5 16.9 39 17.6 39 19 L39 29 C39 30.4 37.5 31.1 36.4 30.4 L30 26Z" />
        </g>
      )}
      {app === 'mail' && (
        <g>
          <rect x="9.5" y="13.5" width="29" height="21" rx="4.5" fill="#FFFFFF" />
          <path d="M13 18 L22 25.4 C23.2 26.4 24.8 26.4 26 25.4 L35 18" fill="none" stroke={APP_TILE[app]} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {app === 'drive' && (
        <g>
          <path d="M10 17 C10 14.8 11.8 13 14 13 L20 13 L24 17 L34 17 C36.2 17 38 18.8 38 21 L38 24 L10 24Z" fill="#FFFFFF" opacity="0.55" />
          <rect x="10" y="21" width="28" height="15" rx="4" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}

function CommonsMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M3 9.5 C3 5.9 5.9 3 9.5 3 C13.1 3 15 5.4 15 9 L15 15 L9.5 15 C5.9 15 3 13.1 3 9.5Z" fill={APP_TILE.docs} />
      <path d="M29 9.5 C29 5.9 26.1 3 22.5 3 C18.9 3 17 5.4 17 9 L17 15 L22.5 15 C26.1 15 29 13.1 29 9.5Z" fill={APP_TILE.slides} />
      <path d="M3 22.5 C3 26.1 5.9 29 9.5 29 C13.1 29 15 26.6 15 23 L15 17 L9.5 17 C5.9 17 3 18.9 3 22.5Z" fill={APP_TILE.sheets} />
      <path d="M29 22.5 C29 26.1 26.1 29 22.5 29 C18.9 29 17 26.6 17 23 L17 17 L22.5 17 C26.1 17 29 18.9 29 22.5Z" fill={APP_TILE.drive} />
    </svg>
  );
}

// ============= CORPUS =============

type Source = 'docs' | 'sheets' | 'slides' | 'meet' | 'mail' | 'people';

type Block =
  | {kind: 'h'; text: string}
  | {kind: 'p'; text: string}
  | {kind: 'row'; cells: string[]}
  | {kind: 'slide'; title: string; text: string}
  | {kind: 'say'; who: string; at: string; text: string};

interface Item {
  id: string;
  source: Source;
  title: string;
  by: string;
  /** Minutes before the fixed now, Thursday, July 16, 1:20 PM. */
  ago: number;
  when: string;
  where: string;
  blocks: Block[];
}

const HOUR = 60;
const DAY = 24 * HOUR;

const h = (text: string): Block => ({kind: 'h', text});
const p = (text: string): Block => ({kind: 'p', text});
const row = (...cells: string[]): Block => ({kind: 'row', cells});
const slide = (title: string, text: string): Block => ({kind: 'slide', title, text});
const say = (who: string, at: string, text: string): Block => ({kind: 'say', who, at, text});

const ITEMS: Item[] = [
  {
    id: 'copy', source: 'docs', title: 'Pricing page copy', by: 'Dana Whitfield', ago: 18, when: '18 min ago', where: 'Atlas',
    blocks: [
      p('Two versions. We freeze one of them on July 28, then translation starts.'),
      h('Version 2, short'),
      p('Start free. Pay when your team grows. Every plan has every feature, so the only question is how many people you are.'),
      h('Version 1, long'),
      p('Pick the plan that fits your team today. You can change it at any time, and we will move the money you already paid.'),
      h('What we heard'),
      p('In interviews, people read the pricing table before the text above it. When the table came first, the confusion about which plan to pick mostly went away.'),
      p('Nobody asked what a seat is once we stopped using the word.'),
    ],
  },
  {
    id: 'brief', source: 'docs', title: 'Atlas launch brief', by: 'Priya Raman', ago: 3 * HOUR, when: '3 hr ago', where: 'Atlas / Launch',
    blocks: [
      p('Atlas opens to everyone on August 4. This page is the one to trust if two documents disagree.'),
      h('What has to be true first'),
      p('Payments hold at double the traffic we expect. The pricing page is frozen by July 28. The sign up flow passes its accessibility audit.'),
      h('Who decides'),
      p('Priya decides on July 21, after the second load test. After that date a move costs us the press embargo.'),
      h('What we are not doing'),
      p('No annual plans at launch, and no phone app. Both come back in September.'),
    ],
  },
  {
    id: 'audit', source: 'docs', title: 'Sign up audit notes', by: 'Sofia Ortiz', ago: 3 * DAY, when: 'Monday', where: 'Atlas / Research',
    blocks: [
      p('Three problems found, one fixed.'),
      h('The code field has no label'),
      p('A screen reader says “edit text” and nothing else. Fixed on July 13.'),
      h('Focus jumps after an error'),
      p('A wrong code sends focus to the top of the page. It should stay on the field.'),
      h('Plan cards need a mouse'),
      p('The three plan cards from the pricing page cannot be reached with a keyboard.'),
    ],
  },
  {
    id: 'beta', source: 'sheets', title: 'Beta replies', by: 'Sofia Ortiz', ago: DAY, when: 'Yesterday', where: 'Atlas / Research',
    blocks: [
      row('Theme', 'June', 'July', 'Change'),
      row('Pricing, which plan', '38', '61', '+23'),
      row('Slow imports', '71', '34', '−37'),
      row('More templates', '22', '28', '+6'),
      row('Team invites', '19', '17', '−2'),
      row('Pricing, too high', '16', '15', '−1'),
      row('Exports', '8', '11', '+3'),
      row('Dark mode', '14', '9', '−5'),
    ],
  },
  {
    id: 'load', source: 'sheets', title: 'Load test results', by: 'Marcus Webb', ago: DAY + HOUR, when: 'Yesterday', where: 'Atlas',
    blocks: [
      row('Traffic', 'Pages', 'Payments', 'Failed'),
      row('0.5×', '180 ms', '0.4 s', '0'),
      row('1.0×', '220 ms', '0.6 s', '0'),
      row('1.4×', '310 ms', '1.9 s', '12'),
      row('1.6×', '340 ms', '24 s', '870'),
      row('1.8×', '360 ms', '61 s', '4,210'),
      row('2.0×', '390 ms', 'Stuck', '9,600'),
    ],
  },
  {
    id: 'budget', source: 'sheets', title: 'Launch budget', by: 'Priya Raman', ago: 5 * DAY, when: 'Saturday', where: 'Atlas',
    blocks: [
      row('Line', 'Plan', 'Spent', 'Left'),
      row('Press', '40,000', '22,500', '17,500'),
      row('Events', '65,000', '31,000', '34,000'),
      row('Video', '18,000', '18,000', '0'),
      row('Pricing research', '12,000', '9,400', '2,600'),
      row('Support', '24,000', '6,000', '18,000'),
    ],
  },
  {
    id: 'update', source: 'slides', title: 'Team update, July', by: 'Marcus Webb', ago: 3 * DAY, when: 'Monday', where: 'Atlas',
    blocks: [
      slide('Team update, July', 'Marcus Webb, for the Monday meeting'),
      slide('Imports are twice as fast', 'Complaints halved in a week, from 71 to 34.'),
      slide('Pricing is now the top complaint', '61 of 214 beta replies ask which plan to pick.'),
      slide('Next: the second load test', 'Monday, July 20, at double traffic. Payments are the part to watch.'),
    ],
  },
  {
    id: 'talks', source: 'slides', title: 'Pricing interviews', by: 'Dana Whitfield', ago: 6 * DAY, when: 'Jul 10', where: 'Atlas / Research',
    blocks: [
      slide('Pricing interviews', 'Nine teams, thirty minutes each'),
      slide('They read the table first', 'Eight of nine skipped the headline and went to the numbers.'),
      slide('“Seat” means a chair', 'Four people asked what a seat was. Nobody asked what a person was.'),
      slide('What to change', 'Table on top, one sentence above it, no annual plan at launch.'),
    ],
  },
  {
    id: 'kickoff', source: 'slides', title: 'Atlas kickoff', by: 'Jonah Fields', ago: 40 * DAY, when: 'Jun 6', where: 'Atlas',
    blocks: [
      slide('Atlas kickoff', 'One place to plan in public'),
      slide('Who it is for', 'Teams of five to fifty who already share a calendar.'),
      slide('Launch on August 4', 'Forty five items to close before then.'),
    ],
  },
  {
    id: 'mail-copy', source: 'mail', title: 'Two versions of the pricing copy', by: 'Dana Whitfield', ago: 5 * HOUR, when: '8:12 AM', where: 'Inbox',
    blocks: [
      p('Hi Marcus,'),
      p('I keep going back and forth on the pricing copy, so I put both versions in one document. The short one is braver. The long one answers more questions.'),
      p('Could you read them before 11:30? If engineering needs the words early for translation, that settles the freeze date too.'),
      p('Dana'),
    ],
  },
  {
    id: 'mail-queue', source: 'mail', title: 'Eight workers instead of one', by: 'Tom Okafor', ago: 6 * HOUR, when: '7:40 AM', where: 'Inbox',
    blocks: [
      p('Marcus,'),
      p('The payment queue runs on a single worker. I am splitting it into eight tomorrow. On paper that takes us past two times the traffic we expect.'),
      p('What I cannot test is the card provider. They may slow us down first.'),
      p('Tom'),
    ],
  },
  {
    id: 'mail-press', source: 'mail', title: 'Embargo lifts July 30', by: 'Dana Whitfield', ago: 2 * DAY, when: 'Tuesday', where: 'Inbox',
    blocks: [
      p('Hello all,'),
      p('Three reporters have the release. It stays under embargo until July 30 at 9 AM. Please do not share the launch date or the pricing before then.'),
      p('Dana'),
    ],
  },
  {
    id: 'check', source: 'meet', title: 'Atlas launch check', by: 'Priya Raman', ago: 2 * HOUR + 50, when: 'Today, 10:30', where: '4 min recording',
    blocks: [
      say('Jonah Fields', '0:09', 'We are at 41 of 45. The four left are the pricing page copy, the billing dry run, the accessibility audit, and the status page template.'),
      say('Dana Whitfield', '0:32', 'Pricing copy is on me. I would like to freeze it on July 28 and stop.'),
      say('Marcus Webb', '1:37', 'The queue that confirms payments. Above 1.4 times it backs up, and customers see a spinner for up to a minute.'),
      say('Sofia Ortiz', '2:47', 'We have 214 replies. Now the top complaint is pricing. People cannot tell which plan they need.'),
      say('Priya Raman', '3:50', 'Then August 4 holds, and Tuesday the 21st is the last day we can change our minds.'),
    ],
  },
  {
    id: 'words', source: 'meet', title: 'Pricing copy with Dana', by: 'Dana Whitfield', ago: HOUR + 50, when: 'Today, 11:30', where: '22 min recording',
    blocks: [
      say('Dana Whitfield', '0:41', 'So, short or long. I think I know what you will say.'),
      say('Marcus Webb', '0:52', 'Short. The table does the explaining, and the sentence just has to be true.'),
      say('Dana Whitfield', '6:20', 'Then the pricing page is one line and a table, and I send it to translation on the 28th.'),
    ],
  },
  {
    id: 'standup', source: 'meet', title: 'Team standup', by: 'Tom Okafor', ago: 4 * HOUR, when: 'Today, 9:00', where: '14 min recording',
    blocks: [
      say('Tom Okafor', '1:10', 'The billing dry run is tomorrow morning. I need a day without meetings.'),
      say('Jonah Fields', '4:02', 'I can close the status page template today.'),
    ],
  },
  {id: 'dana', source: 'people', title: 'Dana Whitfield', by: 'Dana Whitfield', ago: 0, when: 'Marketing', where: 'New York', blocks: [p('Owns pricing, press and the words on the launch page.')]},
  {id: 'priya', source: 'people', title: 'Priya Raman', by: 'Priya Raman', ago: 0, when: 'Program lead', where: 'San Francisco', blocks: [p('Runs the Atlas launch and has the last word on dates.')]},
  {id: 'sofia', source: 'people', title: 'Sofia Ortiz', by: 'Sofia Ortiz', ago: 0, when: 'Research', where: 'Austin', blocks: [p('Reads every beta reply. Ask about sign up and accessibility.')]},
  {id: 'tom', source: 'people', title: 'Tom Okafor', by: 'Tom Okafor', ago: 0, when: 'Infrastructure', where: 'London', blocks: [p('Keeps payments and imports running.')]},
  {id: 'jonah', source: 'people', title: 'Jonah Fields', by: 'Jonah Fields', ago: 0, when: 'Launch manager', where: 'San Francisco', blocks: [p('Keeps the launch checklist honest.')]},
];

const TABS: Array<{id: Source | 'all'; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'docs', label: 'Docs'},
  {id: 'sheets', label: 'Sheets'},
  {id: 'slides', label: 'Slides'},
  {id: 'meet', label: 'Meetings'},
  {id: 'mail', label: 'Mail'},
  {id: 'people', label: 'People'},
];

const DATES: Array<{value: string; label: string; minutes: number}> = [
  {value: '1d', label: 'Past day', minutes: DAY},
  {value: '7d', label: 'Past week', minutes: 7 * DAY},
  {value: '30d', label: 'Past month', minutes: 30 * DAY},
];

const PEOPLE = ITEMS.filter(i => i.source === 'people').map(i => i.title);
const PAST_QUERIES = ['payments', 'from:dana pricing', '“double traffic”', 'accessibility'];

// ============= SEARCH =============

interface Query {
  /** Words that must all appear, matched from the start of a word. */
  terms: string[];
  from: string | null;
  newer: string | null;
}

function parse(text: string): Query {
  let from: string | null = null;
  let newer: string | null = null;
  const terms: string[] = [];
  for (const match of text.toLowerCase().matchAll(/[“"]([^”"]+)[”"]?|(\\S+)/g)) {
    const word = match[1] ?? match[2];
    if (match[1] === undefined && word.startsWith('from:')) from = word.slice(5) || null;
    else if (match[1] === undefined && word.startsWith('newer:')) newer = word.slice(6) || null;
    else if (word.replace(/[“”"]/g, '')) terms.push(word.replace(/[“”"]/g, ''));
  }
  return {terms, from, newer};
}

/** Swap one operator in the query text, or take it out. */
function withOperator(text: string, name: 'from' | 'newer', value: string | null): string {
  const rest = text.replace(new RegExp(\`\\\\s*\\\\b\${name}:\\\\S*\`, 'gi'), '').trim();
  return value ? \`\${rest} \${name}:\${value}\`.trim() : rest;
}

function matcher(terms: string[]): RegExp | null {
  if (terms.length === 0) return null;
  const safe = terms.map(t => t.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'));
  return new RegExp(\`(?<![\\\\p{L}\\\\p{N}])(\${safe.join('|')})\`, 'giu');
}

function blockText(block: Block): string {
  if (block.kind === 'row') return block.cells.join(', ');
  if (block.kind === 'slide') return \`\${block.title}. \${block.text}\`;
  return block.text;
}

function hits(text: string, find: RegExp | null): number {
  return find ? [...text.matchAll(find)].length : 0;
}

interface Found {
  item: Item;
  score: number;
  count: number;
  snippet: string;
}

function cut(text: string, find: RegExp | null): string {
  const at = find ? text.search(find) : 0;
  if (at < 70) return text;
  const from = text.indexOf(' ', at - 50) + 1;
  return \`…\${text.slice(from)}\`;
}

function search(query: Query): Found[] {
  const find = matcher(query.terms);
  const window = DATES.find(d => d.value === query.newer)?.minutes;
  const found: Found[] = [];
  for (const item of ITEMS) {
    if (query.from && !item.by.toLowerCase().includes(query.from)) continue;
    if (window !== undefined && (item.source === 'people' || item.ago > window)) continue;
    const everything = \`\${item.title} \${item.by} \${item.when} \${item.blocks.map(blockText).join(' ')}\`;
    const hasAll = query.terms.every(term => hits(everything, matcher([term])) > 0);
    if (!hasAll) continue;
    const inTitle = hits(item.title, find);
    const inHeads = item.blocks.reduce((sum, b) => sum + (b.kind === 'h' ? hits(b.text, find) : b.kind === 'slide' ? hits(b.title, find) : 0), 0);
    const inBody = item.blocks.reduce((sum, b) => sum + hits(blockText(b), find), 0);
    // A deck opens on its own title, which the row already shows.
    const body = item.source === 'slides' ? item.blocks.slice(1) : item.blocks;
    const best = body.filter(b => blockText(b).length > 20).sort((a, b) => hits(blockText(b), find) - hits(blockText(a), find))[0];
    const recency = 6 / (1 + item.ago / DAY);
    found.push({
      item,
      // Sheets and slides show their name only in the bar above the file.
      count: (item.source === 'sheets' || item.source === 'slides' ? 0 : inTitle) + inBody,
      score: inTitle * 12 + inHeads * 4 + Math.min(6, inBody) + recency + (item.source === 'people' ? (inTitle > 0 ? 6 : -4) : 0),
      snippet: cut(blockText(best), find),
    });
  }
  return found.sort((a, b) => b.score - a.score);
}

const WORDS = [...new Set(ITEMS.flatMap(i => \`\${i.title} \${i.by} \${i.blocks.map(blockText).join(' ')}\`.toLowerCase().match(/\\p{L}{4,}/gu) ?? []))];

function distance(a: string, b: string): number {
  let last = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next.push(Math.min(last[j] + 1, next[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    last = next;
  }
  return last[b.length];
}

/** A nearby word from the corpus for a term that matches nothing. */
function correction(query: Query): string | null {
  const wrong = query.terms.find(t => !WORDS.some(w => w.startsWith(t)));
  if (!wrong || wrong.length < 4) return null;
  const near = [...WORDS].map(w => ({w, d: distance(w, wrong)})).sort((a, b) => a.d - b.d || a.w.length - b.w.length)[0];
  if (!near || near.d > 2) return null;
  return query.terms.map(t => (t === wrong ? near.w : t)).join(' ');
}

// ============= STYLES =============

const VARS = {
  '--find-hit': 'light-dark(#FFE48F, #6A5108)',
  '--find-now': 'light-dark(#FFB52E, #C98A1A)',
  '--find-hit-ink': 'light-dark(#2B2100, #FFF3CC)',
  '--find-on': 'light-dark(#E8EEFA, #2A3447)',
  '--find-ink': 'light-dark(#2257B8, #8DB5FF)',
  '--desk': 'light-dark(#EFF2F6, #151618)',
  '--paper': 'light-dark(#FFFFFF, #232528)',
  '--sheet-head': 'light-dark(#DDF1E6, #1F3A2D)',
  '--sheet-ink': 'light-dark(#17633F, #8FDDB4)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {
    height: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  headerBox: {display: 'flex', flexDirection: 'column', width: '100%'},
  header: {display: 'flex', alignItems: 'center', gap: {default: 16, [PHONE]: 12}, height: 60, paddingInline: {default: 20, [PHONE]: 16}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  hideOnPhone: {display: {default: 'inline', [PHONE]: 'none'}},
  searchBox: {position: 'relative', flexGrow: 1, maxWidth: 720, minWidth: 0},
  searchKey: {position: 'absolute', insetInlineEnd: 38, top: 0, height: 36, display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', pointerEvents: 'none'},
  bar: {display: 'flex', alignItems: 'flex-end', gap: 12, paddingInline: {default: 12, [PHONE]: 8}},
  tabs: {flexGrow: 1, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none'},
  tabCount: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', fontWeight: 400},
  filters: {display: 'flex', gap: 6, paddingBottom: 6, flexShrink: 0},

  // ---- results ----
  results: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', padding: 8},
  listAlone: {width: '100%', maxWidth: 736, marginInline: 'auto'},
  result: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    padding: 12,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  resultOn: {backgroundColor: {default: 'var(--find-on)', [HOVER]: {default: 'var(--find-on)', ':hover': 'var(--find-on)'}}},
  resultHead: {display: 'flex', alignItems: 'baseline', gap: 10},
  resultTitle: {flexGrow: 1, minWidth: 0, fontSize: '1rem', lineHeight: '22px', fontWeight: 600},
  count: {flexShrink: 0, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  snippet: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', marginBlock: 2},
  hit: {backgroundColor: 'var(--find-hit)', color: 'var(--find-hit-ink)', borderRadius: 3, paddingInline: 1, marginInline: -1},
  foot: {display: {default: 'flex', '@media (max-width: 1023px)': 'none'}, alignItems: 'center', gap: 16, height: 40, paddingInline: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', color: 'var(--color-text-secondary)', fontSize: '0.8125rem', flexShrink: 0},
  footOff: {display: 'none'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 6},
  past: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 12, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  groupTitle: {paddingInline: 12, paddingTop: 12, paddingBottom: 4, fontWeight: 600, color: 'var(--color-text-secondary)'},

  // ---- preview ----
  preview: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--desk)'},
  previewHead: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, paddingInline: {default: 20, [PHONE]: 12}, backgroundColor: 'var(--color-background-surface)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  previewTitle: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 700},
  matches: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0},
  matchCount: {paddingInline: 4, minWidth: 48, textAlign: 'end', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', padding: {default: 32, [PHONE]: 12}, position: 'relative'},
  page: {maxWidth: 720, marginInline: 'auto', backgroundColor: 'var(--paper)', borderRadius: 14, boxShadow: 'var(--shadow-low)', overflow: 'hidden'},
  prose: {padding: {default: 48, [PHONE]: 20}, fontSize: '1.0625rem', lineHeight: 1.6},
  proseTitle: {marginTop: 0, marginBottom: 16, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.875rem', [PHONE]: '1.5rem'}, lineHeight: 1.15, letterSpacing: '-0.02em', fontWeight: 700},
  proseHead: {marginTop: 28, marginBottom: 6, fontFamily: 'var(--font-family-heading)', fontSize: '1.1875rem', lineHeight: 1.3, fontWeight: 700},
  prosePara: {marginTop: 0, marginBottom: 14, textWrap: 'pretty'},

  table: {width: '100%', borderCollapse: 'collapse', fontSize: '0.9375rem', fontVariantNumeric: 'tabular-nums'},
  cell: {height: 42, paddingInline: {default: 18, [PHONE]: 10}, textAlign: 'end', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontWeight: 400},
  cellFirst: {textAlign: 'start'},
  cellHead: {backgroundColor: 'var(--sheet-head)', color: 'var(--sheet-ink)', fontWeight: 700},

  slides: {maxWidth: 720, marginInline: 'auto', display: 'flex', flexDirection: 'column', gap: 16},
  slide: {position: 'relative', aspectRatio: '16 / 7.6', borderRadius: 14, overflow: 'hidden', padding: {default: 32, [PHONE]: 18}, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, backgroundColor: 'var(--paper)', boxShadow: 'var(--shadow-low)'},
  slideTitle: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '1.625rem', [PHONE]: '1.1875rem'}, lineHeight: 1.15, letterSpacing: '-0.015em', maxWidth: '84%'},
  slideText: {fontSize: {default: '1.0625rem', [PHONE]: '0.875rem'}, lineHeight: 1.45, maxWidth: '80%'},
  slideNumber: {position: 'absolute', insetInlineEnd: 16, bottom: 12, color: 'var(--color-text-secondary)', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums'},
  slideEdge: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: 8},
  ink: (color: string) => ({backgroundColor: color}),

  mailHead: {display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, fontSize: '0.9375rem', lineHeight: '21px'},
  say: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 14, paddingBlock: 12, fontSize: '1rem', lineHeight: 1.55},
  sayHead: {display: 'flex', gap: 8, fontSize: '0.875rem', lineHeight: '20px'},

  personCard: {padding: {default: 40, [PHONE]: 24}, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center'},
  personName: {marginTop: 12, marginBottom: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.625rem', lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.015em'},
  personText: {marginBlock: 8, fontSize: '1rem', lineHeight: 1.5, maxWidth: 380, textWrap: 'balance'},
  personWork: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', padding: 12},
});

// ============= PIECES =============

function SourceIcon({item, size}: {item: Item; size: number}) {
  if (item.source === 'people') return <Avatar name={item.title} size={size === 40 ? 40 : 32} />;
  return <AppIcon app={item.source} size={size} />;
}

function Marked({text, find}: {text: string; find: RegExp | null}): ReactNode {
  if (!find) return text;
  const parts: ReactNode[] = [];
  let from = 0;
  for (const match of text.matchAll(find)) {
    parts.push(text.slice(from, match.index));
    parts.push(
      <mark key={match.index} {...stylex.props(s.hit)}>
        {match[0]}
      </mark>,
    );
    from = match.index + match[0].length;
  }
  parts.push(text.slice(from));
  return parts;
}

interface PreviewBodyProps {
  item: Item;
  find: RegExp | null;
  onOpen: (id: string) => void;
}

function PreviewBody({item, find, onOpen}: PreviewBodyProps) {
  if (item.source === 'sheets') {
    const [head, ...rows] = item.blocks.filter(b => b.kind === 'row');
    return (
      <div {...stylex.props(s.page)}>
        <table {...stylex.props(s.table)}>
          <thead>
            <tr>
              {head.cells.map((cell, i) => (
                <th key={cell} scope="col" {...stylex.props(s.cell, i === 0 && s.cellFirst, s.cellHead)}>
                  <Marked text={cell} find={find} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(line => (
              <tr key={line.cells[0]}>
                {line.cells.map((cell, i) => (
                  <td key={i} {...stylex.props(s.cell, i === 0 && s.cellFirst)}>
                    <Marked text={cell} find={find} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (item.source === 'slides') {
    return (
      <div {...stylex.props(s.slides)}>
        {item.blocks.map((block, i) =>
          block.kind === 'slide' ? (
            <div key={block.title} {...stylex.props(s.slide)}>
              <span {...stylex.props(s.slideEdge, s.ink(APP_TILE.slides))} />
              <span {...stylex.props(s.slideTitle)}>
                <Marked text={block.title} find={find} />
              </span>
              <span {...stylex.props(s.slideText)}>
                <Marked text={block.text} find={find} />
              </span>
              <span {...stylex.props(s.slideNumber)}>{i + 1}</span>
            </div>
          ) : null,
        )}
      </div>
    );
  }
  if (item.source === 'people') {
    const work = ITEMS.filter(i => i.by === item.title && i.source !== 'people').sort((a, b) => a.ago - b.ago).slice(0, 5);
    return (
      <div {...stylex.props(s.page)} style={{maxWidth: 520}}>
        <div {...stylex.props(s.personCard)}>
          <Avatar name={item.title} size={96} />
          <h2 {...stylex.props(s.personName)}>
            <Marked text={item.title} find={find} />
          </h2>
          <span {...stylex.props(s.secondary)}>
            {item.when}, {item.where}
          </span>
          <p {...stylex.props(s.personText)}>
            <Marked text={blockText(item.blocks[0])} find={find} />
          </p>
        </div>
        <div {...stylex.props(s.personWork)}>
          {work.map(i => (
            <button key={i.id} type="button" onClick={() => onOpen(i.id)} {...stylex.props(s.past)}>
              <SourceIcon item={i} size={24} />
              <span {...stylex.props(s.grow, s.clip)}>{i.title}</span>
              <span {...stylex.props(s.secondary)}>{i.when}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <article {...stylex.props(s.page, s.prose)}>
      <h2 {...stylex.props(s.proseTitle)}>
        <Marked text={item.title} find={find} />
      </h2>
      {item.source === 'mail' && (
        <div {...stylex.props(s.mailHead)}>
          <Avatar name={item.by} size={36} />
          <div {...stylex.props(s.grow)}>
            <span {...stylex.props(s.strong)}>{item.by}</span>
            <br />
            <span {...stylex.props(s.secondary)}>to you</span>
          </div>
          <span {...stylex.props(s.secondary, s.tabular)}>{item.when}</span>
        </div>
      )}
      {item.blocks.map((block, i) => {
        if (block.kind === 'h') {
          return (
            <h3 key={i} {...stylex.props(s.proseHead)}>
              <Marked text={block.text} find={find} />
            </h3>
          );
        }
        if (block.kind === 'say') {
          return (
            <div key={i} {...stylex.props(s.say)}>
              <Avatar name={block.who} size={32} />
              <div>
                <div {...stylex.props(s.sayHead)}>
                  <span {...stylex.props(s.strong)}>{block.who}</span>
                  <span {...stylex.props(s.secondary, s.tabular)}>{block.at}</span>
                </div>
                <Marked text={block.text} find={find} />
              </div>
            </div>
          );
        }
        return (
          <p key={i} {...stylex.props(s.prosePara)}>
            <Marked text={blockText(block)} find={find} />
          </p>
        );
      })}
    </article>
  );
}

interface PreviewProps {
  item: Item;
  find: RegExp | null;
  isFull: boolean;
  onFull: (isFull: boolean) => void;
  onOpen: (id: string) => void;
}

function Preview({item, find, isFull, onFull, onOpen}: PreviewProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [total, setTotal] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const key = \`\${item.id} \${find?.source ?? ''}\`;

  // Each new file or query starts from its first match.
  useEffect(() => {
    setAt(0);
    setIsCopied(false);
    setTotal(scroller.current?.querySelectorAll('mark').length ?? 0);
    scroller.current?.scrollTo({top: 0});
  }, [key]);

  // Only the current match is painted stronger; the rest stay as rendered.
  useEffect(() => {
    const box = scroller.current;
    const marks = box?.querySelectorAll<HTMLElement>('mark') ?? [];
    marks.forEach((mark, i) => {
      mark.style.backgroundColor = i === at ? 'var(--find-now)' : '';
    });
    const now = marks[at];
    if (!box || !now || at === 0) return;
    const gap = now.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (gap < 40 || gap > box.clientHeight - 80) box.scrollBy({top: gap - box.clientHeight / 3, behavior: 'smooth'});
  }, [at, key]);

  const step = (by: number) => total > 0 && setAt(i => (i + by + total) % total);
  const copy = () => {
    void navigator.clipboard?.writeText(\`https://commons.co/\${item.source}/\${item.id}\`).catch(() => undefined);
    setIsCopied(true);
  };

  return (
    <section aria-label="Preview" {...stylex.props(s.preview)}>
      <div {...stylex.props(s.previewHead)}>
        {isFull && <IconButton label="Back to results" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => onFull(false)} />}
        <div {...stylex.props(s.grow)}>
          <h1 {...stylex.props(s.previewTitle, s.clip)}>{item.title}</h1>
          <div {...stylex.props(s.secondary, s.clip)}>
            {item.source === 'people' ? \`\${item.when}, \${item.where}\` : \`\${item.by}, \${item.when}, \${item.where}\`}
          </div>
        </div>
        {total > 0 && (
          <div {...stylex.props(s.matches)}>
            <span aria-live="polite" {...stylex.props(s.matchCount)}>
              {Math.min(at + 1, total)} of {total}
            </span>
            <IconButton label="Previous match" variant="ghost" size="sm" isDisabled={total < 2} icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => step(-1)} />
            <IconButton label="Next match" variant="ghost" size="sm" isDisabled={total < 2} icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => step(1)} />
          </div>
        )}
        <span {...stylex.props(s.hideOnPhone)}>
          <IconButton label={isCopied ? 'Link copied' : 'Copy link'} tooltip={isCopied ? 'Copied' : 'Copy link'} variant="ghost" icon={<Icon icon={isCopied ? CheckIcon : LinkIcon} size="sm" />} onClick={copy} />
        </span>
        {!isFull && <Button label="Open" variant="primary" icon={<Icon icon={Maximize2Icon} size="sm" color="inherit" />} onClick={() => onFull(true)} />}
      </div>
      <div ref={scroller} tabIndex={0} role="region" aria-label={item.title} {...stylex.props(s.scroll)}>
        <PreviewBody item={item} find={find} onOpen={onOpen} />
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function OfficeUniversalSearch() {
  const isSplit = useMediaQuery('(min-width: 1024px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [text, setText] = useState('pricing');
  const [tab, setTab] = useState<Source | 'all'>('all');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [isFull, setIsFull] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const query = useMemo(() => parse(text), [text]);
  const isBlank = query.terms.length === 0 && !query.from && !query.newer;
  const find = useMemo(() => matcher(query.terms), [query]);
  const found = useMemo(() => (isBlank ? [] : search(query)), [query, isBlank]);
  const shown = tab === 'all' ? found : found.filter(f => f.item.source === tab);
  const recent = useMemo(() => ITEMS.filter(i => i.source !== 'people').sort((a, b) => a.ago - b.ago).slice(0, 5), []);

  // Something opened from a person card may not be in the results.
  const picked = shown.find(f => f.item.id === pickedId)?.item ?? (isFull ? ITEMS.find(i => i.id === pickedId) : undefined) ?? shown[0]?.item ?? null;

  const write = useCallback((value: string) => {
    setText(value);
    setPickedId(null);
    setIsFull(false);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTyping = (event.target as HTMLElement).closest('input, textarea');
      if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') || (event.key === '/' && !isTyping)) {
        event.preventDefault();
        setIsFull(false);
        input.current?.focus();
        input.current?.select();
      } else if (event.key === 'Escape') {
        setIsFull(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const move = (by: number) => {
    if (shown.length === 0) return;
    const at = shown.findIndex(f => f.item.id === picked?.id);
    const next = shown[(at + by + shown.length) % shown.length].item.id;
    setPickedId(next);
    list.current?.querySelector(\`[data-id="\${next}"]\`)?.scrollIntoView({block: 'nearest'});
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && picked) {
      event.preventDefault();
      setPickedId(picked.id);
      setIsFull(true);
    }
  };

  const openItem = (id: string) => {
    setPickedId(id);
    setIsFull(true);
  };

  const person = query.from ? PEOPLE.find(name => name.toLowerCase().includes(query.from ?? '')) : undefined;
  const date = DATES.find(d => d.value === query.newer);
  const fix = shown.length === 0 ? correction(query) : null;
  const tick = (isOn: boolean) => (isOn ? <Icon icon={CheckIcon} size="sm" /> : undefined);

  const emptyActions = (
    <>
      {fix && <Button label={\`Search for “\${fix}”\`} variant="primary" onClick={() => write(fix)} />}
      {!fix && tab !== 'all' && found.length > 0 && <Button label={\`Show all \${found.length}\`} variant="secondary" onClick={() => setTab('all')} />}
      {!fix && query.from && <Button label="Search everyone" variant="secondary" onClick={() => write(withOperator(text, 'from', null))} />}
      {!fix && query.newer && <Button label="Search all dates" variant="secondary" onClick={() => write(withOperator(text, 'newer', null))} />}
      {!fix && !query.from && !query.newer && tab === 'all' && <Button label="Clear" variant="secondary" onClick={() => write('')} />}
    </>
  );

  const results = (
    <div {...stylex.props(s.results)}>
      <div ref={list} role={isBlank ? undefined : 'listbox'} aria-label={isBlank ? undefined : 'Results'} {...stylex.props(s.list, !picked && s.listAlone)}>
        {isBlank && (
          <>
            <div {...stylex.props(s.groupTitle)}>Searches you made</div>
            {PAST_QUERIES.map(past => (
              <button key={past} type="button" onClick={() => write(past)} {...stylex.props(s.past)}>
                <Icon icon={ClockIcon} size="sm" color="secondary" />
                {past}
              </button>
            ))}
            <div {...stylex.props(s.groupTitle)}>Changed lately</div>
            {recent.map(item => (
              <button key={item.id} type="button" onClick={() => openItem(item.id)} {...stylex.props(s.past)}>
                <SourceIcon item={item} size={24} />
                <span {...stylex.props(s.grow, s.clip)}>{item.title}</span>
                <span {...stylex.props(s.secondary)}>{item.when}</span>
              </button>
            ))}
          </>
        )}
        {!isBlank && shown.length === 0 && (
          <EmptyState title="No matches" description={fix ? 'No file uses that word. This one is close.' : 'Nothing has all of those words. Try fewer, or loosen a filter.'} actions={emptyActions} />
        )}
        {shown.map(({item, snippet, count}) => {
          const isOn = isSplit && picked?.id === item.id;
          return (
            <button key={item.id} type="button" role="option" data-id={item.id} aria-selected={isOn} onClick={() => { setPickedId(item.id); if (!isSplit) setIsFull(true); }} onDoubleClick={() => openItem(item.id)} {...stylex.props(s.result, isOn && s.resultOn)}>
              <SourceIcon item={item} size={32} />
              <span {...stylex.props(s.grow)}>
                <span {...stylex.props(s.resultHead)}>
                  <span {...stylex.props(s.resultTitle, s.clip)}>
                    <Marked text={item.title} find={find} />
                  </span>
                  {count > 1 && <span {...stylex.props(s.count)}>{count} matches</span>}
                </span>
                <span {...stylex.props(s.snippet)}>
                  <Marked text={snippet} find={find} />
                </span>
                <span {...stylex.props(s.secondary)}>
                  {item.source === 'people' ? \`\${item.when}, \${item.where}\` : <Marked text={\`\${item.by}, \${item.when}\`} find={find} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.foot, !picked && s.footOff)}>
        <span {...stylex.props(s.key)}>
          <Kbd keys="up" />
          <Kbd keys="down" /> move
        </span>
        <span {...stylex.props(s.key)}>
          <Kbd keys="enter" /> open
        </span>
        <span {...stylex.props(s.grow)} />
        <span {...stylex.props(s.key)}>“exact words” in quotes</span>
      </div>
    </div>
  );

  const preview = picked && <Preview item={picked} find={find} isFull={isFull} onFull={setIsFull} onOpen={openItem} />;

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.headerBox)}>
              <div {...stylex.props(s.header)}>
                <div {...stylex.props(s.brand)}>
                  <CommonsMark />
                  <span {...stylex.props(s.hideOnPhone)}>Commons</span>
                </div>
                <div {...stylex.props(s.searchBox)}>
                  <TextInput ref={input} label="Search everything" isLabelHidden placeholder="Search everything" startIcon={SearchIcon} size="lg" width="100%" hasClear hasAutoFocus={isSplit} autoComplete="off" value={text} onChange={write} onKeyDown={onKeyDown} />
                  <span {...stylex.props(s.searchKey)}>
                    <Kbd keys="mod+k" />
                  </span>
                </div>
                <span {...stylex.props(s.grow, s.hideOnPhone)} />
                <Avatar name="Marcus Webb" size={32} tooltip="Marcus Webb, marcus@kestrel.co" />
              </div>
              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.tabs)}>
                  <TabList value={tab} onChange={value => { setTab(value as Source | 'all'); setPickedId(null); setIsFull(false); }} aria-label="Where to look" overflow="scroll">
                    {TABS.map(t => {
                      const count = t.id === 'all' ? found.length : found.filter(f => f.item.source === t.id).length;
                      return <Tab key={t.id} value={t.id} label={t.label} endContent={isBlank ? undefined : <span {...stylex.props(s.tabCount)}>{count}</span>} />;
                    })}
                  </TabList>
                </div>
                <div {...stylex.props(s.filters)}>
                  <DropdownMenu
                    button={{label: person ? \`From \${person}\` : 'Person', variant: person ? 'secondary' : 'ghost', size: 'sm', isIconOnly: isPhone, icon: <Icon icon={UserIcon} size="sm" />, children: person ? person.split(' ')[0] : 'Person'}}
                    hasChevron={!isPhone}
                    alignment="end"
                    items={[
                      {label: 'Anyone', endContent: tick(!person), onClick: () => write(withOperator(text, 'from', null))},
                      ...PEOPLE.map(name => ({label: name, icon: <Avatar name={name} size={20} />, endContent: tick(person === name), onClick: () => write(withOperator(text, 'from', name.split(' ')[0].toLowerCase()))})),
                    ]}
                  />
                  <DropdownMenu
                    button={{label: date?.label ?? 'Date', variant: date ? 'secondary' : 'ghost', size: 'sm', isIconOnly: isPhone, icon: <Icon icon={CalendarIcon} size="sm" />, children: date?.label ?? 'Date'}}
                    hasChevron={!isPhone}
                    alignment="end"
                    items={[
                      {label: 'Any date', endContent: tick(!date), onClick: () => write(withOperator(text, 'newer', null))},
                      ...DATES.map(d => ({label: d.label, endContent: tick(date?.value === d.value), onClick: () => write(withOperator(text, 'newer', d.value))})),
                    ]}
                  />
                </div>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isSplit && !isFull && picked ? (
            <LayoutPanel hasDivider width={480} padding={0} isScrollable={false} label="Results">
              {results}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            {(isFull || isSplit) && preview ? preview : results}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};