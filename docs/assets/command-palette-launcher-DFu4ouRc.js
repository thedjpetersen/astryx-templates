var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Command Palette Launcher: run anything in a live issue list from one box.
 *
 * Frame: LayoutHeader (mark, search button) | LayoutPanel start 224: views |
 * LayoutContent: issues grouped by status. Over it, a 640px palette near the
 * top of the window.
 *
 * The palette is a tree. Typing at the top searches every level at once, so
 * "rev" finds the In review status two steps down and shows the path to it.
 * Every command changes the list behind it and can be undone.
 *
 * Keys: Command K opens; arrows and Enter work the list; Backspace in an empty
 * box or Escape goes back a level. With the palette shut, arrows pick an issue
 * and S, A, P or L open its status, assignee, priority or labels.
 *
 * Responsive contract:
 * - >=900px: views on the left, issue rows show labels and due date.
 * - <900px: views leave (they are commands too); rows keep title and assignee.
 * - <640px: palette fills the width and drops its key hints.
 *
 * Container policy: rows only; the palette is the one floating surface.
 *
 * Color policy: violet for selection and matched letters; status and priority
 * have their own glyphs so color is never the only signal.
 *
 * Fixture policy: invented people and issues, no clock, no network.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {
  ChevronRightIcon,
  CircleDashedIcon,
  EyeIcon,
  LayersIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SignalIcon,
  SunIcon,
  SunMoonIcon,
  TagIcon,
  UserIcon,
  UserRoundIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= ISSUES =============

type Status = 'backlog' | 'todo' | 'doing' | 'review' | 'done';
type Priority = 0 | 1 | 2 | 3;

interface Issue {
  id: string;
  title: string;
  status: Status;
  priority: Priority;
  who: string | null;
  labels: string[];
  due?: string;
}

const STATUSES: {id: Status; name: string}[] = [
  {id: 'review', name: 'In review'},
  {id: 'doing', name: 'In progress'},
  {id: 'todo', name: 'To do'},
  {id: 'backlog', name: 'Backlog'},
  {id: 'done', name: 'Done'},
];

const PRIORITIES: {id: Priority; name: string}[] = [
  {id: 3, name: 'Urgent'},
  {id: 2, name: 'High'},
  {id: 1, name: 'Low'},
  {id: 0, name: 'No priority'},
];

const PEOPLE = [
  {id: 'trevor', name: 'Trevor Ames', ink: '#B4552D'},
  {id: 'noor', name: 'Noor Haddad', ink: '#2F6F8F'},
  {id: 'ines', name: 'Inês Carvalho', ink: '#7A4FB5'},
  {id: 'kofi', name: 'Kofi Mensah', ink: '#3B7A4B'},
  {id: 'revathi', name: 'Revathi Iyer', ink: '#A33A62'},
];

const ME = 'noor';
const LABELS = ['Bug', 'Mobile', 'Search', 'Billing', 'Polish'];

const ISSUES: Issue[] = [
  {
    id: 'TRN-482',
    title: 'Offline edits vanish when two tabs reconnect',
    status: 'review',
    priority: 3,
    who: 'noor',
    labels: ['Bug'],
    due: 'Mar 12',
  },
  {
    id: 'TRN-479',
    title: 'Show a preview when a link is pasted',
    status: 'review',
    priority: 1,
    who: 'ines',
    labels: ['Polish'],
  },
  {
    id: 'TRN-485',
    title: 'Search ignores accents in names',
    status: 'doing',
    priority: 2,
    who: 'noor',
    labels: ['Search'],
    due: 'Mar 14',
  },
  {
    id: 'TRN-477',
    title: 'Swipe to archive on small phones',
    status: 'doing',
    priority: 1,
    who: 'kofi',
    labels: ['Mobile'],
  },
  {
    id: 'TRN-471',
    title: 'Move receipts to the new billing pages',
    status: 'doing',
    priority: 2,
    who: 'trevor',
    labels: ['Billing'],
    due: 'Mar 18',
  },
  {
    id: 'TRN-490',
    title: 'Reverse the sort order from the column header',
    status: 'todo',
    priority: 1,
    who: null,
    labels: ['Polish'],
  },
  {
    id: 'TRN-488',
    title: 'Keep the scroll position after going back',
    status: 'todo',
    priority: 2,
    who: 'revathi',
    labels: ['Mobile'],
  },
  {
    id: 'TRN-486',
    title: 'Refund button does nothing on partial refunds',
    status: 'todo',
    priority: 3,
    who: 'trevor',
    labels: ['Billing', 'Bug'],
    due: 'Mar 13',
  },
  {
    id: 'TRN-468',
    title: 'Rename a view without leaving it',
    status: 'backlog',
    priority: 0,
    who: null,
    labels: [],
  },
  {
    id: 'TRN-459',
    title: 'Import from a spreadsheet',
    status: 'backlog',
    priority: 1,
    who: null,
    labels: [],
  },
  {
    id: 'TRN-464',
    title: 'Faster first load for large teams',
    status: 'done',
    priority: 2,
    who: 'kofi',
    labels: ['Search'],
  },
];

type View = 'cycle' | 'mine' | 'review' | 'backlog';

const VIEWS: {id: View; name: string; icon: LucideIcon; has: (issue: Issue) => boolean}[] = [
  {id: 'cycle', name: 'This cycle', icon: LayersIcon, has: issue => issue.status !== 'backlog'},
  {id: 'mine', name: 'My issues', icon: UserIcon, has: issue => issue.who === ME},
  {id: 'review', name: 'Ready to review', icon: EyeIcon, has: issue => issue.status === 'review'},
  {
    id: 'backlog',
    name: 'Backlog',
    icon: CircleDashedIcon,
    has: issue => issue.status === 'backlog',
  },
];

// ============= SEARCH =============

interface Match {
  score: number;
  /** Which letters of the title matched. */
  at: number[];
}

/**
 * Letters must appear in order. Whole runs and word starts score highest, so
 * "rev" prefers "In review" to "Remove a view".
 */
function match(query: string, title: string): Match | null {
  const wanted = query.toLowerCase().replace(/\\s+/g, '');
  const text = title.toLowerCase();
  if (!wanted) return {score: 0, at: []};
  const run = text.indexOf(query.toLowerCase().trim());
  if (run >= 0) {
    const isWordStart = run === 0 || text[run - 1] === ' ';
    return {
      score: 100 + (isWordStart ? 50 : 0) - run * 0.3 - text.length * 0.1,
      at: Array.from({length: query.trim().length}, (_, i) => run + i),
    };
  }
  // Loose matches need three letters, or almost anything would qualify.
  if (wanted.length < 3) return null;
  const at: number[] = [];
  let score = 0;
  let from = 0;
  for (const letter of wanted) {
    const word = text.indexOf(\` \${letter}\`, Math.max(0, from - 1));
    const any = text.indexOf(letter, from);
    if (any < 0) return null;
    const isNext = at.length > 0 && any === at[at.length - 1] + 1;
    const found = isNext || word < 0 ? any : word + 1;
    score += isNext ? 6 : found === 0 || text[found - 1] === ' ' ? 9 : 0;
    at.push(found);
    from = found + 1;
  }
  const spread = at[at.length - 1] - at[0];
  if (score < wanted.length * 4 || spread > 30) return null;
  return {score: score - spread * 0.4, at};
}

// ============= COMMANDS =============

interface Command {
  id: string;
  title: string;
  section: string;
  mark: ReactNode;
  /** Shown on the right, for example the current value. */
  note?: string;
  keys?: string;
  isOn?: boolean;
  children?: Command[];
  run?: () => void;
}

interface Row {
  command: Command;
  path?: string;
  at: number[];
}

/** Every command below this level, each knowing the path that leads to it. */
function flatten(commands: Command[], path?: string): Row[] {
  return commands.flatMap(command => [
    {command, path, at: []},
    ...(command.children ? flatten(command.children, command.title) : []),
  ]);
}

function search(commands: Command[], query: string): Row[] {
  if (!query.trim()) return commands.map(command => ({command, at: []}));
  return flatten(commands)
    .map(row => ({row, found: match(query, row.command.title)}))
    .filter((one): one is {row: Row; found: Match} => one.found !== null)
    .sort((a, b) => b.found.score - a.found.score)
    .slice(0, 9)
    .map(({row, found}) => ({...row, at: found.at}));
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#5B45C9, #B3A4FF)',
  '--color-text-accent': 'light-dark(#5B45C9, #B3A4FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1C1340)',
  '--color-accent-muted': 'light-dark(#EFECFC, #2A2546)',
  '--color-background-body': 'light-dark(#FFFFFF, #131316)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131316)',
  '--color-text-secondary': 'light-dark(#5F6069, #A4A5B0)',
  '--cmd-box': 'light-dark(#FFFFFF, #1D1D22)',
  '--cmd-edge': 'light-dark(rgba(20, 18, 40, 0.1), rgba(255, 255, 255, 0.12))',
  '--cmd-shadow': 'light-dark(rgba(24, 18, 60, 0.26), rgba(0, 0, 0, 0.6))',
  '--cmd-scrim': 'light-dark(rgba(30, 26, 56, 0.16), rgba(0, 0, 0, 0.45))',
  '--cmd-doing': 'light-dark(#C98412, #EBB04A)',
  '--cmd-review': 'light-dark(#2F8452, #6CCB93)',
  '--cmd-done': 'light-dark(#5B45C9, #B3A4FF)',
  '--cmd-idle': 'light-dark(#8D8F9B, #82848F)',
  '--cmd-urgent': 'light-dark(#C4432F, #F08672)',
} as CSSProperties;

const STATUS_INK: Record<Status, string> = {
  backlog: 'var(--cmd-idle)',
  todo: 'var(--cmd-idle)',
  doing: 'var(--cmd-doing)',
  review: 'var(--cmd-review)',
  done: 'var(--cmd-done)',
};

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 639px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  brand: {fontSize: 16, lineHeight: '20px', fontWeight: 600},
  open: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginInlineStart: 'auto',
    height: 36,
    width: {default: 320, [PHONE]: 200},
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'var(--color-background-muted)',
      ':hover': 'var(--color-overlay-pressed)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  openWord: {marginInlineEnd: 'auto'},
  openKey: {display: {default: 'flex', [PHONE]: 'none'}},

  // ---- views ----
  views: {display: 'grid', gap: 2, padding: 8},
  view: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    height: 36,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  viewOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  count: {fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 400},

  // ---- issues ----
  main: {paddingBlock: 20, paddingInline: {default: 20, [PHONE]: 4}},
  title: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', paddingInline: 12},
  group: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBlockStart: 18,
    marginBlockEnd: 2,
    paddingInline: 12,
    height: 32,
    fontSize: 14,
    fontWeight: 600,
  },
  issues: {margin: 0, padding: 0, listStyle: 'none'},
  issue: {
    display: 'grid',
    gridTemplateColumns: {
      default: '28px 66px minmax(0, 1fr) auto 60px 32px',
      [NARROW]: '28px minmax(0, 1fr) 32px',
    },
    alignItems: 'center',
    columnGap: 8,
    minHeight: 44,
    paddingInline: 6,
    borderRadius: 'var(--radius-inner)',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'default',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  issueOn: {backgroundColor: 'var(--color-accent-muted)'},
  glyphButton: {
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    marginInline: -2,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  issueId: {
    display: {default: 'block', [NARROW]: 'none'},
    color: 'var(--color-text-secondary)',
    fontSize: 13,
  },
  issueTitle: {
    minWidth: 0,
    paddingBlock: 8,
    paddingInline: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    borderRadius: 4,
  },
  labels: {display: {default: 'flex', [NARROW]: 'none'}, gap: 6},
  label: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 24,
    paddingInline: 9,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  due: {
    display: {default: 'block', [NARROW]: 'none'},
    textAlign: 'end',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },

  // ---- palette ----
  dialog: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--cmd-edge)',
    borderRadius: 14,
    backgroundColor: 'var(--cmd-box)',
    boxShadow: '0 24px 70px -10px var(--cmd-shadow), 0 2px 6px rgba(0, 0, 0, 0.08)',
    overflow: 'hidden',
    fontVariantNumeric: 'tabular-nums',
    animationName: 'none',
    '::backdrop': {
      backgroundColor: 'var(--cmd-scrim)',
      backdropFilter: 'none',
      animationName: 'none',
    },
  },
  box: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingInline: 18,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  boxIcon: {display: 'flex', color: 'var(--color-text-secondary)'},
  crumb: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 28,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: 54,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 17,
    outline: 'none',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  results: {
    maxHeight: 'min(432px, 58dvh)',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    padding: 8,
    scrollPaddingBlock: 40,
  },
  section: {
    paddingInline: 10,
    paddingBlockStart: 10,
    paddingBlockEnd: 4,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    minHeight: 42,
    paddingInline: 10,
    borderRadius: 9,
    fontSize: 15,
    lineHeight: '20px',
    cursor: 'pointer',
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowMark: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)'},
  rowTitle: {paddingBlock: 6},
  path: {color: 'var(--color-text-secondary)'},
  hit: {backgroundColor: 'transparent', color: 'var(--color-text-accent)', fontWeight: 700},
  rowEnd: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  rowKeys: {display: {default: 'flex', [PHONE]: 'none'}},
  empty: {paddingBlock: 28},
  foot: {
    display: 'flex',
    alignItems: 'center',
    gap: 18,
    minHeight: 44,
    paddingInline: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  footIssue: {
    marginInlineEnd: 'auto',
    minWidth: 0,
    paddingBlock: 8,
    lineHeight: '18px',
    textWrap: 'pretty',
  },
  footKey: {
    display: {default: 'inline-flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 6,
    whiteSpace: 'nowrap',
  },

  // ---- notice ----
  notice: {
    position: 'fixed',
    insetBlockEnd: 24,
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: 'max-content',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInlineStart: 18,
    paddingInlineEnd: 8,
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--cmd-edge)',
    backgroundColor: 'var(--cmd-box)',
    boxShadow: '0 10px 30px -6px var(--cmd-shadow)',
    fontSize: 14,
    lineHeight: '20px',
  },
});

// ============= GLYPHS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M5.500 12c3.200-2.600 6-2 8.500 2.600C16.500 10 19.300 9.400 22.500 12c-3-.500-5.500.900-8.500 6.500C11 12.900 8.500 11.500 5.500 12Z"
        fill="var(--color-on-accent)"
      />
    </svg>
  );
}

/** A ring that fills as work moves along. */
function StatusGlyph({status}: {status: Status}) {
  const ink = STATUS_INK[status];
  const fill = {backlog: 0, todo: 0, doing: 0.5, review: 0.75, done: 1}[status];
  const angle = fill * Math.PI * 2 - Math.PI / 2;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle
        cx="9"
        cy="9"
        r="7"
        fill={fill === 1 ? ink : 'none'}
        stroke={ink}
        strokeWidth="1.800"
        strokeDasharray={status === 'backlog' ? '2.400 2' : undefined}
      />
      {fill > 0 && fill < 1 && (
        <path
          d={\`M9 9V4.700A4.300 4.300 0 \${fill > 0.5 ? 1 : 0} 1 \${9 + Math.cos(angle) * 4.3} \${9 + Math.sin(angle) * 4.3}Z\`}
          fill={ink}
        />
      )}
      {fill === 1 && (
        <path
          d="m5.800 9.200 2.200 2.200 4.200-4.500"
          fill="none"
          stroke="var(--color-background-surface)"
          strokeWidth="1.800"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function PriorityGlyph({priority}: {priority: Priority}) {
  if (priority === 3) {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <rect x="2" y="2" width="14" height="14" rx="4" fill="var(--cmd-urgent)" />
        <path
          d="M9 5.200v4.600M9 12.600v.100"
          stroke="var(--color-background-surface)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="currentColor">
      {priority === 0 ? (
        <path d="M3 8.200h3v1.600H3zM7.500 8.200h3v1.600h-3zM12 8.200h3v1.600h-3z" />
      ) : (
        [0, 1, 2].map(i => (
          <rect
            key={i}
            x={3 + i * 4.5}
            y={11 - i * 3.5}
            width="3"
            height={4 + i * 3.5}
            rx="1"
            opacity={i <= priority ? 1 : 0.28}
          />
        ))
      )}
    </svg>
  );
}

function Face({who, size = 24}: {who: string | null; size?: number}) {
  const person = PEOPLE.find(one => one.id === who);
  if (!person) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="10.500"
          fill="none"
          stroke="var(--cmd-idle)"
          strokeWidth="1.500"
          strokeDasharray="3 2.500"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill={person.ink} />
      <text x="12" y="16" textAnchor="middle" fontSize="10.500" fontWeight="600" fill="#FFFFFF">
        {person.name
          .split(' ')
          .map(word => word[0])
          .join('')}
      </text>
    </svg>
  );
}

function Lit({text, at}: {text: string; at: number[]}) {
  if (at.length === 0) return <>{text}</>;
  const hits = new Set(at);
  const parts: {text: string; isHit: boolean}[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.isHit === hits.has(i)) last.text += text[i];
    else parts.push({text: text[i], isHit: hits.has(i)});
  }
  return (
    <>
      {parts.map((part, i) =>
        part.isHit ? (
          <mark key={i} {...stylex.props(s.hit)}>
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

// ============= PALETTE =============

interface LauncherProps {
  commands: Command[];
  startAt: string | null;
  startQuery: string;
  about: string;
  onCreate: (title: string) => void;
  onClose: () => void;
}

function Launcher({commands, startAt, startQuery, about, onCreate, onClose}: LauncherProps) {
  const [levelId, setLevelId] = useState(startAt);
  const [query, setQuery] = useState(startQuery);
  const [picked, setPicked] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const level = commands.find(command => command.id === levelId);
  const rows = search(level?.children ?? commands, query);
  if (!level && query.trim()) {
    rows.push({
      command: {
        id: 'create',
        title: \`New issue “\${query.trim()}”\`,
        section: 'Create',
        mark: <Icon icon={PlusIcon} size="sm" color="inherit" />,
        run: () => onCreate(query.trim()),
      },
      at: [],
    });
  }
  const index = Math.min(picked, rows.length - 1);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block: 'nearest'});
  }, [index, levelId]);

  const goTo = (id: string | null) => {
    setLevelId(id);
    setQuery('');
    setPicked(0);
    input.current?.focus();
  };

  const act = (command: Command) => {
    if (command.children) return goTo(command.id);
    command.run?.();
    onClose();
  };

  const onKey = (event: ReactKeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown') setPicked((index + 1) % Math.max(1, rows.length));
    else if (event.key === 'ArrowUp')
      setPicked((index - 1 + rows.length) % Math.max(1, rows.length));
    else if (event.key === 'Enter' && rows[index]) act(rows[index].command);
    else if (event.key === 'Escape' && level) goTo(null);
    else if (event.key === 'Backspace' && query === '' && level) goTo(null);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div>
      <div {...stylex.props(s.box)}>
        {level ? (
          <button
            type="button"
            aria-label={\`Back from \${level.title}\`}
            onClick={() => goTo(null)}
            {...stylex.props(s.crumb)}>
            {level.title}
          </button>
        ) : (
          <span {...stylex.props(s.boxIcon)}>
            <Icon icon={SearchIcon} size="md" color="inherit" />
          </span>
        )}
        <input
          ref={input}
          role="combobox"
          aria-label="Command"
          aria-expanded="true"
          aria-controls="launcher-results"
          aria-activedescendant={rows[index] ? \`launcher-\${rows[index].command.id}\` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={level ? 'Pick one' : 'Search or run a command'}
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            setPicked(0);
          }}
          onKeyDown={onKey}
          {...stylex.props(s.input)}
        />
      </div>
      <div
        ref={list}
        id="launcher-results"
        role="listbox"
        aria-label="Results"
        {...stylex.props(s.results)}>
        {rows.length === 0 && (
          <div {...stylex.props(s.empty)}>
            <EmptyState
              isCompact
              title={\`Nothing here matches “\${query}”\`}
              actions={
                <Button label="Search everything" size="sm" onClick={() => setLevelId(null)} />
              }
            />
          </div>
        )}
        {rows.map((row, i) => {
          const isOn = i === index;
          const {command} = row;
          const hasHead = !query && !level && command.section !== rows[i - 1]?.command.section;
          return (
            <div key={command.id} role="presentation">
              {hasHead && <div {...stylex.props(s.section)}>{command.section}</div>}
              <div
                id={\`launcher-\${command.id}\`}
                role="option"
                aria-selected={isOn}
                onPointerMove={() => i !== picked && setPicked(i)}
                onClick={() => act(command)}
                {...stylex.props(s.row, isOn && s.rowOn)}>
                <span {...stylex.props(s.rowMark)}>{command.mark}</span>
                <span {...stylex.props(s.rowTitle)}>
                  {row.path && <span {...stylex.props(s.path)}>{row.path} › </span>}
                  <Lit text={command.title} at={row.at} />
                </span>
                <span {...stylex.props(s.rowEnd)}>
                  {command.isOn ? 'Now' : command.note}
                  {command.keys && (
                    <span {...stylex.props(s.rowKeys)}>
                      <Kbd keys={command.keys} />
                    </span>
                  )}
                  {command.children && <Icon icon={ChevronRightIcon} size="sm" color="inherit" />}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div {...stylex.props(s.foot)}>
        <span {...stylex.props(s.footIssue)}>{about}</span>
        <span {...stylex.props(s.footKey)}>
          <Kbd keys="enter" /> {rows[index]?.command.children ? 'Open' : 'Run'}
        </span>
        <span {...stylex.props(s.footKey)}>
          <Kbd keys="escape" /> {level ? 'Back' : 'Close'}
        </span>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface Notice {
  text: string;
  before: Issue[];
}

export default function CommandPaletteLauncher() {
  const hasViews = useMediaQuery('(min-width: 900px)', true);
  const isPhone = useMediaQuery('(max-width: 639px)', false);
  const [issues, setIssues] = useState(ISSUES);
  const [viewId, setViewId] = useState<View>('cycle');
  const [issueId, setIssueId] = useState('TRN-482');
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>('auto');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [open, setOpen] = useState<{at: string | null; query: string} | null>({
    at: null,
    query: 'rev',
  });

  const view = VIEWS.find(one => one.id === viewId)!;
  const shown = STATUSES.map(status => ({
    status,
    issues: issues.filter(issue => view.has(issue) && issue.status === status.id),
  })).filter(group => group.issues.length > 0);
  const order = shown.flatMap(group => group.issues);
  const issue = issues.find(one => one.id === issueId) ?? issues[0];

  const change = (id: string, patch: Partial<Issue>, text: string) => {
    setNotice({text, before: issues});
    setIssues(issues.map(one => (one.id === id ? {...one, ...patch} : one)));
  };

  const commands: Command[] = useMemo(
    () => [
      {
        id: 'status',
        title: 'Set status',
        section: issue.id,
        keys: 's',
        note: STATUSES.find(one => one.id === issue.status)!.name,
        mark: <StatusGlyph status={issue.status} />,
        children: STATUSES.map(one => ({
          id: \`status-\${one.id}\`,
          title: one.name,
          section: '',
          isOn: one.id === issue.status,
          mark: <StatusGlyph status={one.id} />,
          run: () =>
            change(issue.id, {status: one.id}, \`\${issue.id} is now \${one.name.toLowerCase()}\`),
        })),
      },
      {
        id: 'who',
        title: 'Assign to',
        section: issue.id,
        keys: 'a',
        note: PEOPLE.find(one => one.id === issue.who)?.name ?? 'Nobody',
        mark: <Icon icon={UserRoundIcon} size="sm" color="inherit" />,
        children: [
          ...PEOPLE.map(one => ({
            id: \`who-\${one.id}\`,
            title: one.name,
            section: '',
            isOn: one.id === issue.who,
            note: one.id === ME ? 'You' : undefined,
            mark: <Face who={one.id} size={22} />,
            run: () => change(issue.id, {who: one.id}, \`\${issue.id} assigned to \${one.name}\`),
          })),
          {
            id: 'who-none',
            title: 'Nobody',
            section: '',
            isOn: issue.who === null,
            mark: <Face who={null} size={22} />,
            run: () => change(issue.id, {who: null}, \`\${issue.id} is unassigned\`),
          },
        ],
      },
      {
        id: 'priority',
        title: 'Set priority',
        section: issue.id,
        keys: 'p',
        note: PRIORITIES.find(one => one.id === issue.priority)!.name,
        mark: <Icon icon={SignalIcon} size="sm" color="inherit" />,
        children: PRIORITIES.map(one => ({
          id: \`priority-\${one.id}\`,
          title: one.name,
          section: '',
          isOn: one.id === issue.priority,
          mark: <PriorityGlyph priority={one.id} />,
          run: () =>
            change(issue.id, {priority: one.id}, \`\${issue.id} set to \${one.name.toLowerCase()}\`),
        })),
      },
      {
        id: 'label',
        title: 'Add or remove a label',
        section: issue.id,
        keys: 'l',
        note: issue.labels.join(', ') || 'None',
        mark: <Icon icon={TagIcon} size="sm" color="inherit" />,
        children: LABELS.map(label => {
          const has = issue.labels.includes(label);
          return {
            id: \`label-\${label}\`,
            title: label,
            section: '',
            note: has ? 'Remove' : undefined,
            mark: <Icon icon={TagIcon} size="sm" color="inherit" />,
            run: () =>
              change(
                issue.id,
                {
                  labels: has
                    ? issue.labels.filter(one => one !== label)
                    : [...issue.labels, label],
                },
                \`\${label} \${has ? 'removed from' : 'added to'} \${issue.id}\`,
              ),
          };
        }),
      },
      ...VIEWS.map(one => ({
        id: \`view-\${one.id}\`,
        title: one.name,
        section: 'Go to',
        isOn: one.id === viewId,
        note: \`\${issues.filter(one.has).length}\`,
        mark: <Icon icon={one.icon} size="sm" color="inherit" />,
        run: () => setViewId(one.id),
      })),
      {
        id: 'theme',
        title: 'Change theme',
        section: 'Settings',
        mark: <Icon icon={SunMoonIcon} size="sm" color="inherit" />,
        children: (
          [
            ['auto', 'Match my computer', SunMoonIcon],
            ['light', 'Light', SunIcon],
            ['dark', 'Dark', MoonIcon],
          ] as const
        ).map(([id, name, icon]) => ({
          id: \`theme-\${id}\`,
          title: name,
          section: '',
          isOn: theme === id,
          mark: <Icon icon={icon} size="sm" color="inherit" />,
          run: () => setTheme(id),
        })),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [issue, issues, viewId, theme],
  );

  /** Issues only join in once something is typed. */
  const jumps: Command[] = issues.map(one => ({
    id: one.id,
    title: one.title,
    section: 'Issues',
    note: one.id,
    mark: <StatusGlyph status={one.status} />,
    run: () => {
      if (!view.has(one)) setViewId(one.status === 'backlog' ? 'backlog' : 'cycle');
      setIssueId(one.id);
    },
  }));

  const create = (title: string) => {
    const id = \`TRN-\${Math.max(...issues.map(one => Number(one.id.slice(4)))) + 1}\`;
    setNotice({text: \`\${id} created in To do\`, before: issues});
    setIssues([
      ...issues,
      {
        id,
        title: title[0].toUpperCase() + title.slice(1),
        status: 'todo',
        priority: 0,
        who: ME,
        labels: [],
      },
    ]);
    setViewId('cycle');
    setIssueId(id);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(now => (now ? null : {at: null, query: ''}));
        return;
      }
      if (open || event.metaKey || event.ctrlKey || event.altKey) return;
      const at = {s: 'status', a: 'who', p: 'priority', l: 'label'}[event.key.toLowerCase()];
      if (at) {
        event.preventDefault();
        setOpen({at, query: ''});
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const from = order.findIndex(one => one.id === issueId);
        const next =
          order[
            Math.max(0, Math.min(order.length - 1, from + (event.key === 'ArrowDown' ? 1 : -1)))
          ];
        if (next) setIssueId(next.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div
      {...stylex.props(s.page)}
      style={{...PALETTE, colorScheme: theme === 'auto' ? undefined : theme}}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Tern</span>
              <button
                type="button"
                onClick={() => setOpen({at: null, query: ''})}
                {...stylex.props(s.open)}>
                <Icon icon={SearchIcon} size="sm" color="inherit" />
                <span {...stylex.props(s.openWord)}>Search or run</span>
                <span {...stylex.props(s.openKey)}>
                  <Kbd keys="mod+k" />
                </span>
              </button>
            </div>
          </LayoutHeader>
        }
        start={
          hasViews ? (
            <LayoutPanel hasDivider width={224} padding={0} label="Views" role="navigation">
              <div {...stylex.props(s.views)}>
                {VIEWS.map(one => (
                  <button
                    key={one.id}
                    type="button"
                    aria-current={one.id === viewId}
                    onClick={() => setViewId(one.id)}
                    {...stylex.props(s.view, one.id === viewId && s.viewOn)}>
                    <Icon icon={one.icon} size="sm" color="inherit" />
                    {one.name}
                    <span {...stylex.props(s.count)}>{issues.filter(one.has).length}</span>
                  </button>
                ))}
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Issues">
            <div {...stylex.props(s.main)}>
              <Heading level={1} xstyle={s.title}>
                {view.name}
              </Heading>
              {shown.length === 0 && (
                <EmptyState
                  title="Nothing here"
                  description="Issues show up as soon as one fits this view."
                />
              )}
              {shown.map(group => (
                <section key={group.status.id} aria-label={group.status.name}>
                  <div {...stylex.props(s.group)}>
                    <StatusGlyph status={group.status.id} />
                    {group.status.name}
                    <span {...stylex.props(s.count)}>{group.issues.length}</span>
                  </div>
                  <ul {...stylex.props(s.issues)}>
                    {group.issues.map(one => {
                      const openAt = (at: string) => {
                        setIssueId(one.id);
                        setOpen({at, query: ''});
                      };
                      return (
                        <li
                          key={one.id}
                          {...stylex.props(s.issue, one.id === issue.id && s.issueOn)}>
                          <button
                            type="button"
                            aria-label={\`Priority of \${one.id}: \${PRIORITIES.find(p => p.id === one.priority)!.name}\`}
                            onClick={() => openAt('priority')}
                            {...stylex.props(s.glyphButton)}>
                            <PriorityGlyph priority={one.priority} />
                          </button>
                          <span {...stylex.props(s.issueId)}>{one.id}</span>
                          <button
                            type="button"
                            aria-pressed={one.id === issue.id}
                            onClick={() => setIssueId(one.id)}
                            {...stylex.props(s.issueTitle)}>
                            {one.title}
                          </button>
                          <span {...stylex.props(s.labels)}>
                            {one.labels.map(label => (
                              <span key={label} {...stylex.props(s.label)}>
                                {label}
                              </span>
                            ))}
                          </span>
                          <span {...stylex.props(s.due)}>{one.due}</span>
                          <button
                            type="button"
                            aria-label={\`Assignee of \${one.id}: \${PEOPLE.find(p => p.id === one.who)?.name ?? 'nobody'}\`}
                            onClick={() => openAt('who')}
                            {...stylex.props(s.glyphButton)}>
                            <Face who={one.who} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </LayoutContent>
        }
      />

      {notice && (
        <div role="status" {...stylex.props(s.notice)}>
          {notice.text}
          <Button
            label="Undo"
            size="sm"
            variant="ghost"
            onClick={() => {
              setIssues(notice.before);
              setNotice(null);
            }}
          />
        </div>
      )}

      <Dialog
        isOpen={open !== null}
        onOpenChange={isOpen => !isOpen && setOpen(null)}
        width={isPhone ? 'calc(100vw - 32px)' : 640}
        position={
          isPhone ? {top: 12, start: 16} : {top: '14vh', start: 'max(16px, calc(50vw - 320px))'}
        }
        padding={0}
        purpose="info"
        aria-label="Commands"
        xstyle={s.dialog}>
        {open && (
          <Launcher
            key={\`\${open.at}\`}
            commands={commands.concat(jumps)}
            startAt={open.at}
            startQuery={open.query}
            about={\`\${issue.id} \${issue.title}\`}
            onCreate={create}
            onClose={() => setOpen(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};