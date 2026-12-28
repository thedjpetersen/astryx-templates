var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Privacy DSAR Intake: people asking for a copy of their data, or for it to be
 * deleted, and how long is left to answer them.
 *
 * Frame: LayoutHeader (mark, open and answered, new request) | LayoutPanel
 * start 344: requests, least time first, each with a ring that empties toward
 * its legal deadline | LayoutContent: one request, with the systems to search on
 * one side and what the person will get on the other.
 *
 * Every system answered adds to what is sent. Pages that mention somebody else
 * show the words themselves, and a name is hidden by pressing it. The send
 * button names what is still missing until nothing is. Sending moves the
 * request to Answered and can be taken back.
 *
 * Responsive contract:
 * - >=1000px: requests and request side by side; two columns from 1240px.
 * - <1000px: requests fill the page and one opens in an end Drawer.
 * - <=640px: the header shortens its words and New request keeps only its icon.
 *
 * Container policy: hairline rows, no cards. Only quoted pages have a ground.
 *
 * Color policy: ink on paper, like a redacted page. Amber means under a week,
 * red means under four days or late, and both are also written out.
 *
 * Fixture policy: fixed on July 8, 2026. Days left are derived from the dates.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {FileTextIcon, LockIcon, PlusIcon, SendIcon, Trash2Icon, XIcon} from 'lucide-react';

// ============= SYSTEMS =============

interface System {
  id: string;
  name: string;
  holds: string;
  /** Somebody to ask, when the system can't be searched from here. */
  owner?: string;
  file: string;
  /** Usual number of records for one person, and kilobytes for each. */
  usual: number;
  size: number;
  /** Why these can't be deleted. */
  mustStay?: string;
}

const SYSTEMS: System[] = [
  {
    id: 'account',
    name: 'Accounts',
    holds: 'Name, address, birthday',
    file: 'profile.json',
    usual: 1,
    size: 4,
  },
  {
    id: 'orders',
    name: 'Orders',
    holds: 'Purchases and returns',
    file: 'orders.csv',
    usual: 14,
    size: 2,
    mustStay: 'Tax law keeps these until 2033',
  },
  {
    id: 'chats',
    name: 'Support chats',
    holds: 'What they wrote to us',
    file: 'support-chats.pdf',
    usual: 6,
    size: 38,
  },
  {
    id: 'mail',
    name: 'Newsletters',
    holds: 'Emails sent and opened',
    file: 'newsletters.csv',
    usual: 38,
    size: 1,
  },
  {
    id: 'visits',
    name: 'Website visits',
    holds: 'Pages and devices',
    file: 'visits.csv',
    usual: 212,
    size: 0.4,
  },
  {
    id: 'ads',
    name: 'Ad audiences',
    holds: 'Lists they are on',
    file: 'ad-audiences.csv',
    usual: 3,
    size: 1,
  },
  {
    id: 'calls',
    name: 'Phone calls',
    holds: 'Recordings since 2024',
    owner: 'Nils',
    file: 'phone-calls.zip',
    usual: 2,
    size: 5400,
  },
  {
    id: 'stores',
    name: 'Store visits',
    holds: 'Loyalty card scans',
    owner: 'Greta',
    file: 'store-visits.csv',
    usual: 9,
    size: 1,
  },
];

/** A page that mentions somebody else. Every second part is a name. */
interface Page {
  id: string;
  system: string;
  when: string;
  parts: string[];
}

const PAGES: Page[] = [
  {
    id: 'chat',
    system: 'chats',
    when: 'Support chat, March 12',
    parts: [
      'The parcel went to my neighbor ',
      'Erik Sund',
      ' again. Can you call him at ',
      '555 0142',
      ' and ask him to bring it over?',
    ],
  },
  {
    id: 'call',
    system: 'calls',
    when: 'Phone call, May 2',
    parts: [
      'My sister ',
      'Ingrid',
      ' ordered it with my card, so please send the refund to me and not to her.',
    ],
  },
];

// ============= REQUESTS =============

type SystemState = 'todo' | 'asked' | 'done';

interface Request {
  id: string;
  name: string;
  email: string;
  wants: 'copy' | 'delete';
  law: 'GDPR' | 'CCPA';
  /** Days since January 1, 2026, so June 14 is 164. */
  received: number;
  extra: number;
  proof: string;
  isConfirmed: boolean;
  states: Record<string, SystemState>;
  hidden: string[];
  isSent: boolean;
}

const TODAY = 188;
const ALLOWED = {GDPR: 30, CCPA: 45};
const MORE = {GDPR: 60, CCPA: 45};
const ORDER = ['account', 'orders', 'mail', 'chats', 'visits', 'ads', 'calls', 'stores'];

function statesOf(done: number): Record<string, SystemState> {
  return Object.fromEntries(ORDER.map((id, i) => [id, i < done ? 'done' : 'todo']));
}

const START: Request[] = [
  {
    id: 'renner',
    name: 'Tobias Renner',
    email: 'tobias@renner.example',
    wants: 'delete',
    law: 'GDPR',
    received: 156,
    extra: 0,
    proof: 'Signed in when asking',
    isConfirmed: true,
    states: statesOf(6),
    hidden: [],
    isSent: false,
  },
  {
    id: 'lindqvist',
    name: 'Maya Lindqvist',
    email: 'maya.l@post.example',
    wants: 'copy',
    law: 'GDPR',
    received: 164,
    extra: 0,
    proof: 'Passport matches the name and birthday',
    isConfirmed: false,
    states: {...statesOf(4), calls: 'asked'},
    hidden: [],
    isSent: false,
  },
  {
    id: 'park',
    name: 'Devon Park',
    email: 'devon.park@mail.example',
    wants: 'copy',
    law: 'GDPR',
    received: 161,
    extra: 0,
    proof: 'Signed in when asking',
    isConfirmed: true,
    states: statesOf(7),
    hidden: ['chat-1', 'chat-3'],
    isSent: false,
  },
  {
    id: 'raman',
    name: 'Priya Raman',
    email: 'praman@inbox.example',
    wants: 'delete',
    law: 'CCPA',
    received: 176,
    extra: 0,
    proof: 'Answered from the email on the account',
    isConfirmed: true,
    states: statesOf(2),
    hidden: [],
    isSent: false,
  },
  {
    id: 'ortega',
    name: 'Luis Ortega',
    email: 'luis.ortega@mail.example',
    wants: 'copy',
    law: 'CCPA',
    received: 168,
    extra: 0,
    proof: 'Signed in when asking',
    isConfirmed: true,
    states: statesOf(3),
    hidden: [],
    isSent: false,
  },
  {
    id: 'weiss',
    name: 'Hannah Weiss',
    email: 'h.weiss@post.example',
    wants: 'copy',
    law: 'GDPR',
    received: 183,
    extra: 0,
    proof: 'Driving licence has an older address',
    isConfirmed: false,
    states: statesOf(0),
    hidden: [],
    isSent: false,
  },
  {
    id: 'oberg',
    name: 'Anastasia-Katarina Villanueva-Öberg',
    email: 'akv@oberg.example',
    wants: 'delete',
    law: 'GDPR',
    received: 186,
    extra: 0,
    proof: 'Signed in when asking',
    isConfirmed: true,
    states: statesOf(0),
    hidden: [],
    isSent: false,
  },
  {
    id: 'marsh',
    name: 'Colin Marsh',
    email: 'colin@marsh.example',
    wants: 'copy',
    law: 'CCPA',
    received: 150,
    extra: 0,
    proof: 'Signed in when asking',
    isConfirmed: true,
    states: statesOf(8),
    hidden: ['chat-1', 'chat-3', 'call-1'],
    isSent: true,
  },
];

const MONTHS: [string, number][] = [
  ['January', 31],
  ['February', 28],
  ['March', 31],
  ['April', 30],
  ['May', 31],
  ['June', 30],
  ['July', 31],
  ['August', 31],
  ['September', 30],
  ['October', 31],
  ['November', 30],
  ['December', 31],
];

function dateOf(day: number): string {
  let left = day;
  for (const [month, days] of MONTHS) {
    if (left < days) return \`\${month} \${left + 1}\`;
    left -= days;
  }
  return 'next year';
}

const dueOf = (request: Request) => request.received + ALLOWED[request.law] + request.extra;
const daysLeft = (request: Request) => dueOf(request) - TODAY;

function leftWords(days: number): string {
  if (days < 0) return \`\${-days} \${days === -1 ? 'day' : 'days'} late\`;
  if (days === 0) return 'Due today';
  return \`\${days} \${days === 1 ? 'day' : 'days'} left\`;
}

function found(request: Request, system: System): number {
  const seed = request.id.length + request.id.charCodeAt(0);
  if (system.id === 'account') return 1;
  if (PAGES.some(page => page.system === system.id)) return system.usual;
  if ((seed + system.name.length) % 5 === 0) return 0;
  return Math.max(1, Math.round(system.usual * (0.5 + (seed % 7) / 6)));
}

function weight(kilobytes: number): string {
  return kilobytes >= 1000
    ? \`\${(kilobytes / 1000).toFixed(1)} MB\`
    : \`\${Math.max(1, Math.round(kilobytes))} KB\`;
}

const pagesOf = (request: Request) =>
  request.wants === 'delete'
    ? []
    : PAGES.filter(
        page =>
          request.states[page.system] === 'done' &&
          found(
            request,
            SYSTEMS.find(system => system.id === page.system)!,
          ) > 0,
      );
const namesOf = (page: Page) =>
  page.parts
    .map((_, i) => i)
    .filter(i => i % 2 === 1)
    .map(i => \`\${page.id}-\${i}\`);

/** What still has to happen before this can be answered. */
function missing(request: Request): string[] {
  const open = SYSTEMS.filter(system => request.states[system.id] !== 'done').length;
  const names = pagesOf(request)
    .flatMap(namesOf)
    .filter(id => !request.hidden.includes(id)).length;
  return [
    !request.isConfirmed && 'confirm who they are',
    open > 0 && \`finish \${open} \${open === 1 ? 'system' : 'systems'}\`,
    names > 0 && \`hide \${names} \${names === 1 ? 'detail' : 'details'} about other people\`,
  ].filter((word): word is string => Boolean(word));
}

function sentence(words: string[]): string {
  return words.length < 2
    ? words.join('')
    : \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1A1B1F, #F1F1F3)',
  '--color-text-accent': 'light-dark(#1A1B1F, #F1F1F3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #141518)',
  '--color-accent-muted': 'light-dark(#F2F2F4, #26272C)',
  '--color-background-body': 'light-dark(#FFFFFF, #121316)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121316)',
  '--color-text-secondary': 'light-dark(#5D6068, #A5A8B0)',
  '--color-error': 'light-dark(#C02534, #FF8A8E)',
  '--ds-ring': 'light-dark(#E4E5E9, #34363C)',
  '--ds-soon': 'light-dark(#B45E00, #F1AE57)',
  '--ds-late': 'light-dark(#C02534, #FF8A8E)',
  '--ds-on-late': 'light-dark(#FFFFFF, #35070B)',
  '--ds-page': 'light-dark(#F6F6F7, #1B1C20)',
  '--ds-name': 'light-dark(#FFE9A8, #57471A)',
  '--ds-hidden': 'light-dark(#1A1B1F, #F1F1F3)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const TIGHT = '@media (max-width: 1239px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},

  // ---- requests ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr)',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 13,
    paddingInline: {default: 20, [PHONE]: 16},
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  name: {display: 'block', fontWeight: 600, overflowWrap: 'anywhere'},
  note: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  soon: {color: 'var(--ds-soon)'},
  late: {color: 'var(--ds-late)'},
  empty: {paddingBlock: 56, paddingInline: 24},

  // ---- one request ----
  detail: {
    paddingInline: {default: 36, [TIGHT]: 28, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 16},
    maxWidth: 1160,
    boxSizing: 'border-box',
  },
  top: {
    display: 'grid',
    gridTemplateColumns: {default: '76px minmax(0, 1fr) auto', [PHONE]: '60px minmax(0, 1fr) auto'},
    columnGap: {default: 20, [PHONE]: 14},
    alignItems: 'start',
  },
  title: {
    fontSize: {default: 26, [PHONE]: 20},
    lineHeight: {default: '34px', [PHONE]: '26px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
    overflowWrap: 'anywhere',
  },
  para: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
    overflowWrap: 'anywhere',
  },
  send: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
    marginBlockStart: 20,
    paddingBlock: 14,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  sendWord: {flexGrow: 1, flexBasis: 260, minWidth: 0, textWrap: 'pretty'},
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.08fr) minmax(0, 1fr)', [TIGHT]: 'minmax(0, 1fr)'},
    columnGap: 48,
    rowGap: 32,
    marginBlockStart: 28,
    alignItems: 'start',
  },
  sectionTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 32,
  },
  sectionTitle: {fontSize: 15, lineHeight: '20px'},
  proof: {marginBlockEnd: 24},
  item: {
    display: 'grid',
    gridTemplateColumns: {default: '20px minmax(0, 1fr) auto', [PHONE]: '20px minmax(0, 1fr) auto'},
    columnGap: 12,
    alignItems: 'center',
    minHeight: 56,
    boxSizing: 'border-box',
    paddingBlock: 8,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  itemEnd: {textAlign: 'end', whiteSpace: 'nowrap'},
  muted: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  total: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- quoted pages ----
  quote: {
    marginBlockStart: 0,
    marginBlockEnd: 12,
    marginInlineStart: 32,
    marginInlineEnd: 0,
    paddingBlock: 12,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ds-page)',
    fontSize: 14,
    lineHeight: '24px',
  },
  quoteTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    minHeight: 28,
  },
  word: {
    paddingBlock: 1,
    paddingInline: 4,
    marginInline: -1,
    borderWidth: 0,
    borderRadius: 3,
    backgroundColor: 'var(--ds-name)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: '20px',
    cursor: 'pointer',
    boxDecorationBreak: 'clone',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  wordHidden: {backgroundColor: 'var(--ds-hidden)', color: 'transparent'},

  // ---- new request ----
  form: {display: 'flex', flexDirection: 'column', gap: 16, paddingBlockStart: 4},
  dialogHead: {marginInline: 'calc(-1 * var(--spacing-4))', marginBlockStart: -8},
  formActions: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginBlockStart: 4},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 9.500h6M18.500 9.500H21M7 19h9.500"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
        strokeLinecap="round"
      />
      <rect x="6" y="12" width="16" height="4.600" rx="1" fill="var(--color-on-accent)" />
    </svg>
  );
}

function toneOf(days: number): string {
  return days <= 3 ? 'var(--ds-late)' : days <= 7 ? 'var(--ds-soon)' : 'var(--color-text-primary)';
}

/** Days left to answer. The ring empties from the top as the deadline nears. */
function Clock({request, size}: {request: Request; size: number}) {
  const days = daysLeft(request);
  const width = size > 50 ? 5 : 3.5;
  const radius = (size - width) / 2;
  const around = 2 * Math.PI * radius;
  const share = Math.max(0, Math.min(1, days / (ALLOWED[request.law] + request.extra)));
  const middle = size / 2;
  const isLate = days < 0;
  if (request.isSent) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={\`0 0 \${size} \${size}\`}
        role="img"
        aria-label="Answered">
        <circle
          cx={middle}
          cy={middle}
          r={radius}
          fill="none"
          stroke="var(--ds-ring)"
          strokeWidth={width}
        />
        <path
          d={\`M\${middle - size * 0.16} \${middle + size * 0.01}l\${size * 0.11} \${size * 0.11}l\${size * 0.21} -\${size * 0.23}\`}
          fill="none"
          stroke="var(--color-text-primary)"
          strokeWidth={size > 50 ? 3.5 : 2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox={\`0 0 \${size} \${size}\`}
      role="img"
      aria-label={leftWords(days)}>
      {isLate ? (
        <circle cx={middle} cy={middle} r={size / 2} fill="var(--ds-late)" />
      ) : (
        <>
          <circle
            cx={middle}
            cy={middle}
            r={radius}
            fill="none"
            stroke="var(--ds-ring)"
            strokeWidth={width}
          />
          <circle
            cx={middle}
            cy={middle}
            r={radius}
            fill="none"
            stroke={toneOf(days)}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={\`\${share * around} \${around}\`}
            transform={\`rotate(-90 \${middle} \${middle})\`}
          />
        </>
      )}
      <text
        x={middle}
        y={middle + size * 0.125}
        textAnchor="middle"
        fontSize={size * 0.36}
        fontWeight="650"
        fontFamily="inherit"
        letterSpacing="-0.02em"
        fill={isLate ? 'var(--ds-on-late)' : toneOf(days)}>
        {isLate ? \`−\${-days}\` : days}
      </text>
    </svg>
  );
}

function StateGlyph({state, isEmpty}: {state: SystemState; isEmpty?: boolean}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {state === 'done' && !isEmpty && (
        <>
          <circle cx="9" cy="9" r="8" fill="var(--color-accent)" />
          <path
            d="m5.600 9.200 2.400 2.400 4.500-5"
            fill="none"
            stroke="var(--color-on-accent)"
            strokeWidth="1.800"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {state === 'done' && isEmpty && (
        <>
          <circle
            cx="9"
            cy="9"
            r="7.200"
            fill="none"
            stroke="var(--color-text-secondary)"
            strokeWidth="1.500"
          />
          <path
            d="M6 9h6"
            stroke="var(--color-text-secondary)"
            strokeWidth="1.600"
            strokeLinecap="round"
          />
        </>
      )}
      {state === 'asked' && (
        <>
          <circle
            cx="9"
            cy="9"
            r="7.200"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.500"
          />
          <path
            d="M9 5v4.200l2.600 1.600"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.600"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {state === 'todo' && (
        <circle
          cx="9"
          cy="9"
          r="7.200"
          fill="none"
          stroke="var(--color-text-secondary)"
          strokeWidth="1.500"
          strokeDasharray="2.400 2.120"
        />
      )}
    </svg>
  );
}

function QuotedPage({
  page,
  hidden,
  isLocked,
  onHidden,
}: {
  page: Page;
  hidden: string[];
  isLocked: boolean;
  onHidden: (ids: string[]) => void;
}) {
  const names = namesOf(page);
  const isAllHidden = names.every(id => hidden.includes(id));
  return (
    <blockquote {...stylex.props(s.quote)}>
      <div {...stylex.props(s.quoteTop)}>
        <span>{page.when}</span>
        {!isLocked && (
          <Button
            label={isAllHidden ? 'Show' : 'Hide all'}
            size="sm"
            variant="ghost"
            onClick={() =>
              onHidden(
                isAllHidden
                  ? hidden.filter(id => !names.includes(id))
                  : [...new Set([...hidden, ...names])],
              )
            }
          />
        )}
      </div>
      {page.parts.map((part, i) => {
        const id = \`\${page.id}-\${i}\`;
        if (i % 2 === 0) return <span key={id}>{part}</span>;
        const isHidden = hidden.includes(id);
        return (
          <button
            key={id}
            type="button"
            disabled={isLocked}
            aria-pressed={isHidden}
            aria-label={isHidden ? 'Hidden, press to show' : \`Hide \${part}\`}
            onClick={() =>
              onHidden(isHidden ? hidden.filter(each => each !== id) : [...hidden, id])
            }
            {...stylex.props(s.word, isHidden && s.wordHidden)}>
            {part}
          </button>
        );
      })}
    </blockquote>
  );
}

interface RequestPanelProps {
  request: Request;
  onChange: (change: Partial<Request>) => void;
  onClose?: () => void;
}

function RequestPanel({request, onChange, onClose}: RequestPanelProps) {
  const days = daysLeft(request);
  const isCopy = request.wants === 'copy';
  const first = request.name.split(' ')[0];
  const todo = missing(request);
  const done = SYSTEMS.filter(system => request.states[system.id] === 'done');
  const withData = done.filter(system => found(request, system) > 0);
  const searchable = SYSTEMS.filter(
    system => !system.owner && request.states[system.id] === 'todo',
  );
  const pages = pagesOf(request);
  const weightOf = (system: System) => found(request, system) * system.size;
  const total = withData.reduce((sum, system) => sum + weightOf(system), 0);
  const set = (id: string, state: SystemState) =>
    onChange({states: {...request.states, [id]: state}});

  return (
    <article {...stylex.props(s.detail)}>
      <div {...stylex.props(s.top)}>
        <Clock request={request} size={onClose ? 60 : 76} />
        <div>
          <Heading level={2} xstyle={s.title}>
            {request.name} {isCopy ? 'wants a copy of their data' : 'wants their data deleted'}
          </Heading>
          <p {...stylex.props(s.para)}>
            {request.email}.{' '}
            {request.isSent
              ? \`Asked \${dateOf(request.received)}.\`
              : \`\${leftWords(days)}, due \${dateOf(dueOf(request))} under \${request.law}. Asked \${dateOf(request.received)}.\`}
            {request.extra > 0 && \` Extended by \${request.extra} days.\`}
          </p>
        </div>
        {onClose && (
          <IconButton
            label="Close"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        )}
      </div>

      <div {...stylex.props(s.send)}>
        {request.isSent ? (
          <>
            <span aria-live="polite" {...stylex.props(s.sendWord)}>
              <span {...stylex.props(s.strong)}>{isCopy ? 'Data sent.' : 'Data deleted.'}</span>{' '}
              {first} got an email about it.
            </span>
            <Button label="Reopen" variant="secondary" onClick={() => onChange({isSent: false})} />
          </>
        ) : (
          <>
            <span aria-live="polite" {...stylex.props(s.sendWord)}>
              {todo.length === 0 ? \`Everything is ready for \${first}.\` : \`First \${sentence(todo)}.\`}
            </span>
            {request.extra === 0 && (
              <DropdownMenu
                button={{label: 'Take longer', variant: 'ghost'}}
                items={[30, MORE[request.law]].map(extra => ({
                  label: \`\${extra} more days, until \${dateOf(dueOf(request) + extra)}\`,
                  onClick: () => onChange({extra}),
                }))}
              />
            )}
            <Button
              label={isCopy ? \`Send to \${first}\` : 'Delete data'}
              variant={isCopy ? 'primary' : 'destructive'}
              isDisabled={todo.length > 0}
              icon={<Icon icon={isCopy ? SendIcon : Trash2Icon} size="sm" />}
              onClick={() => onChange({isSent: true})}
            />
          </>
        )}
      </div>

      <div {...stylex.props(s.columns)}>
        <div>
          <section {...stylex.props(s.proof)}>
            <div {...stylex.props(s.sectionTop)}>
              <Heading level={3} xstyle={s.sectionTitle}>
                Is it really {first}?
              </Heading>
            </div>
            <div {...stylex.props(s.item)}>
              <StateGlyph state={request.isConfirmed ? 'done' : 'todo'} />
              <span>
                {request.proof}
                {request.isConfirmed && <span {...stylex.props(s.note)}>Confirmed</span>}
              </span>
              {!request.isSent && (
                <Button
                  label={request.isConfirmed ? 'Undo' : 'Confirm'}
                  size="sm"
                  variant={request.isConfirmed ? 'ghost' : 'secondary'}
                  onClick={() => onChange({isConfirmed: !request.isConfirmed})}
                />
              )}
            </div>
          </section>

          <section>
            <div {...stylex.props(s.sectionTop)}>
              <Heading level={3} xstyle={s.sectionTitle}>
                Where their data is
              </Heading>
              {searchable.length > 1 && !request.isSent ? (
                <Button
                  label={\`Search all \${searchable.length}\`}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onChange({
                      states: {
                        ...request.states,
                        ...Object.fromEntries(
                          searchable.map(system => [system.id, 'done' as const]),
                        ),
                      },
                    })
                  }
                />
              ) : (
                <span {...stylex.props(s.total)}>
                  {done.length} of {SYSTEMS.length} done
                </span>
              )}
            </div>
            <ul {...stylex.props(s.list)}>
              {SYSTEMS.map(system => {
                const state = request.states[system.id];
                const records = found(request, system);
                return (
                  <li key={system.id} {...stylex.props(s.item)}>
                    <StateGlyph state={state} isEmpty={records === 0} />
                    <span>
                      <span {...stylex.props(s.name)}>{system.name}</span>
                      <span {...stylex.props(s.note)}>
                        {state === 'asked' ? \`Asked \${system.owner} yesterday\` : system.holds}
                      </span>
                    </span>
                    {state === 'done' ? (
                      <span {...stylex.props(s.itemEnd, records === 0 && s.muted)}>
                        {records === 0
                          ? 'Nothing found'
                          : \`\${records} \${records === 1 ? 'record' : 'records'}\`}
                      </span>
                    ) : state === 'asked' ? (
                      <Button
                        label="Got an answer"
                        size="sm"
                        variant="secondary"
                        onClick={() => set(system.id, 'done')}
                      />
                    ) : (
                      <Button
                        label={system.owner ? \`Ask \${system.owner}\` : 'Search'}
                        size="sm"
                        variant="secondary"
                        onClick={() => set(system.id, system.owner ? 'asked' : 'done')}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <section>
          <div {...stylex.props(s.sectionTop)}>
            <Heading level={3} xstyle={s.sectionTitle}>
              {isCopy
                ? \`What \${first} \${request.isSent ? 'got' : 'will get'}\`
                : request.isSent
                  ? 'What was deleted'
                  : 'What will be deleted'}
            </Heading>
            {isCopy && withData.length > 0 && (
              <span {...stylex.props(s.total)}>
                {withData.length} {withData.length === 1 ? 'file' : 'files'}, {weight(total)}
              </span>
            )}
          </div>
          {withData.length === 0 ? (
            <div {...stylex.props(s.item)}>
              <span />
              <span {...stylex.props(s.muted)}>Nothing yet. Search a system to add to it.</span>
            </div>
          ) : (
            withData.map(system => {
              const page = pages.find(each => each.system === system.id);
              const isKept = !isCopy && system.mustStay !== undefined;
              return (
                <div key={system.id}>
                  <div {...stylex.props(s.item)}>
                    <Icon
                      icon={isKept ? LockIcon : isCopy ? FileTextIcon : Trash2Icon}
                      size="sm"
                      color="secondary"
                    />
                    <span>
                      <span {...stylex.props(s.name)}>{isCopy ? system.file : system.name}</span>
                      <span {...stylex.props(s.note)}>
                        {isKept
                          ? system.mustStay
                          : page
                            ? request.isSent
                              ? 'Details about other people are hidden'
                              : 'Mentions someone else. Press a detail to hide it.'
                            : isCopy
                              ? system.holds
                              : \`\${found(request, system)} \${found(request, system) === 1 ? 'record' : 'records'}\`}
                      </span>
                    </span>
                    <span {...stylex.props(s.itemEnd, s.muted)}>
                      {isCopy ? weight(weightOf(system)) : isKept ? 'Kept' : ''}
                    </span>
                  </div>
                  {page && (
                    <QuotedPage
                      page={page}
                      hidden={request.hidden}
                      isLocked={request.isSent}
                      onHidden={hidden => onChange({hidden})}
                    />
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </article>
  );
}

const EMPTY_FORM = {name: '', email: '', wants: 'copy', law: 'GDPR'};

// ============= PAGE =============

export default function PrivacyDsarIntake() {
  const isWide = !useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [requests, setRequests] = useState(START);
  const [selectedId, setSelectedId] = useState('lindqvist');
  const [view, setView] = useState<'open' | 'answered'>('open');
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isTried, setIsTried] = useState(false);

  const open = requests.filter(request => !request.isSent);
  const answered = requests.filter(request => request.isSent);
  const visible = [...(view === 'open' ? open : answered)].sort(
    (a, b) => daysLeft(a) - daysLeft(b),
  );
  const selected = requests.find(request => request.id === selectedId)!;

  const nameError = isTried && form.name.trim() === '' ? 'Add their name.' : undefined;
  const emailError =
    isTried && !/^\\S+@\\S+\\.\\S+$/.test(form.email.trim())
      ? 'Add an email address we can answer.'
      : undefined;
  const add = () => {
    setIsTried(true);
    if (form.name.trim() === '' || !/^\\S+@\\S+\\.\\S+$/.test(form.email.trim())) return;
    const id = \`new-\${requests.length}\`;
    setRequests(all => [
      ...all,
      {
        id,
        name: form.name.trim(),
        email: form.email.trim(),
        wants: form.wants as Request['wants'],
        law: form.law as Request['law'],
        received: TODAY,
        extra: 0,
        proof: 'Wrote to us from this email address',
        isConfirmed: false,
        states: statesOf(0),
        hidden: [],
        isSent: false,
      },
    ]);
    setSelectedId(id);
    setView('open');
    setIsOpen(true);
    setIsAdding(false);
  };

  const panel = (
    <RequestPanel
      key={selected.id}
      request={selected}
      onChange={change => {
        setRequests(all =>
          all.map(request => (request.id === selected.id ? {...request, ...change} : request)),
        );
        if (change.isSent !== undefined) setView(change.isSent ? 'answered' : 'open');
      }}
      onClose={isWide ? undefined : () => setIsOpen(false)}
    />
  );

  const list =
    visible.length === 0 ? (
      <div {...stylex.props(s.empty)}>
        <EmptyState
          title={view === 'open' ? 'Everyone has an answer' : 'Nothing answered yet'}
          description={
            view === 'open'
              ? 'New requests show up here.'
              : 'Requests move here once they are sent.'
          }
        />
      </div>
    ) : (
      <ul {...stylex.props(s.list)}>
        {visible.map(request => {
          const days = daysLeft(request);
          const isOn = isWide && request.id === selectedId;
          const left = missing(request).length;
          const finished = SYSTEMS.filter(system => request.states[system.id] === 'done').length;
          return (
            <li key={request.id}>
              <button
                type="button"
                aria-current={isOn || undefined}
                onClick={() => {
                  setSelectedId(request.id);
                  setIsOpen(true);
                }}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <Clock request={request} size={44} />
                <span>
                  <span {...stylex.props(s.name)}>{request.name}</span>
                  <span {...stylex.props(s.note)}>
                    {request.wants === 'copy' ? 'Copy' : 'Delete'},{' '}
                    {request.isSent
                      ? 'answered'
                      : left === 0
                        ? 'ready to send'
                        : \`\${finished} of \${SYSTEMS.length} systems done\`}
                  </span>
                  {!request.isSent && (
                    <span {...stylex.props(s.note, days <= 7 && s.soon, days <= 3 && s.late)}>
                      {leftWords(days)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );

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
                  {isPhone ? 'Requests' : 'Data requests'}
                </Heading>
              </div>
              <SegmentedControl
                label="Show"
                value={view}
                onChange={value => {
                  const next = value as 'open' | 'answered';
                  setView(next);
                  const first = [...(next === 'open' ? open : answered)].sort(
                    (a, b) => daysLeft(a) - daysLeft(b),
                  )[0];
                  if (first) setSelectedId(first.id);
                }}>
                <SegmentedControlItem value="open" label={\`Open \${open.length}\`} />
                <SegmentedControlItem
                  value="answered"
                  label={isPhone ? \`Done \${answered.length}\` : \`Answered \${answered.length}\`}
                />
              </SegmentedControl>
              <Button
                label="New request"
                variant="primary"
                isIconOnly={isPhone}
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setIsTried(false);
                  setIsAdding(true);
                }}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={344} padding={0} label="Requests">
              {list}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={isWide ? selected.name : 'Requests'}>
            {isWide ? panel : list}
          </LayoutContent>
        }
      />
      {!isWide && (
        <Drawer
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          side="end"
          width={isPhone ? '100%' : 640}
          experimental={{isFullWidthOnMobile: true}}
          padding={0}
          label={selected.name}>
          {panel}
        </Drawer>
      )}
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} purpose="form" width={440}>
        <DialogHeader title="New request" onOpenChange={setIsAdding} xstyle={s.dialogHead} />
        <div {...stylex.props(s.form)}>
          <TextInput
            label="Name"
            value={form.name}
            onChange={name => setForm({...form, name})}
            status={nameError ? {type: 'error', message: nameError} : undefined}
            hasAutoFocus
          />
          <TextInput
            label="Email"
            type="email"
            value={form.email}
            onChange={email => setForm({...form, email})}
            status={emailError ? {type: 'error', message: emailError} : undefined}
          />
          <Selector
            label="They want"
            value={form.wants}
            onChange={(wants: string) => setForm({...form, wants})}
            options={[
              {value: 'copy', label: 'A copy of their data'},
              {value: 'delete', label: 'Their data deleted'},
            ]}
          />
          <Selector
            label="They live in"
            value={form.law}
            onChange={(law: string) => setForm({...form, law})}
            description={
              form.law === 'GDPR'
                ? \`Answer by \${dateOf(TODAY + 30)}, 30 days from today.\`
                : \`Answer by \${dateOf(TODAY + 45)}, 45 days from today.\`
            }
            options={[
              {value: 'GDPR', label: 'The European Union'},
              {value: 'CCPA', label: 'California'},
            ]}
          />
          <div {...stylex.props(s.formActions)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAdding(false)} />
            <Button label="Add request" variant="primary" onClick={add} />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};