var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Modal Overlay Form: create or edit a project at Fieldnote, a design studio.
 *
 * Frame: Layout height="fill". A header holds the studio mark, search and the
 * "New project" action; a filter row sits above a full-width project table.
 * The form is a 640px Dialog that opens over the table and is open on load.
 *
 * Interaction contract:
 * - The composer reads like a document: a mark, a large title, a brief, then
 *   properties. A starting point fills the milestone plan, which rescales
 *   whenever the target date moves.
 * - Create adds the row at the top and flashes it. Closing keeps the draft,
 *   and the header action changes to "Resume draft".
 * - The same dialog edits an existing project from the row menu.
 * - Cmd/Ctrl+Enter submits from any field. Errors appear on submit and clear
 *   as each field is fixed.
 *
 * Responsive contract:
 * - >=900px: every table column.
 * - 640-899px: the target and lead columns fold into the project cell.
 * - <640px: project and status only, search moves to its own row, and the
 *   dialog becomes fullscreen with stacked fields and a pinned footer.
 *
 * Container policy: rows on the page, one dialog, no nested cards.
 * Fixture policy: "today" is 2026-07-06; marks are inline SVG.
 */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn, TablePlugin} from '@astryxdesign/core/Table';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArchiveIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Status = 'planning' | 'active' | 'at-risk' | 'complete';
type MarkId = 'dot' | 'half' | 'stairs' | 'quarter' | 'bars' | 'ring';
type StartId = 'blank' | 'identity' | 'website' | 'campaign';

interface Project extends Record<string, unknown> {
  id: string;
  name: string;
  brief: string;
  client: string;
  lead: string;
  status: Status;
  mark: MarkId;
  start: StartId;
  target: ISODateString;
  done: number;
  total: number;
}

interface Draft {
  name: string;
  brief: string;
  client: string;
  lead: string;
  status: Status;
  mark: MarkId;
  start: StartId;
  target: ISODateString | undefined;
}

const TODAY: ISODateString = '2026-07-06';

const STATUSES: Array<{id: Status; label: string}> = [
  {id: 'planning', label: 'Planning'},
  {id: 'active', label: 'On track'},
  {id: 'at-risk', label: 'At risk'},
  {id: 'complete', label: 'Complete'},
];

const statusLabel = (status: Status) =>
  STATUSES.find(item => item.id === status)?.label ?? '';

const CLIENTS: Array<{name: string; color: string}> = [
  {name: 'Alpine Outfitters', color: 'light-dark(#2B6E9E, #7CBDE8)'},
  {name: 'Cobalt Financial', color: 'light-dark(#3B4FA8, #94A6F5)'},
  {name: 'Harbor & Vine', color: 'light-dark(#8E3B5C, #E693B2)'},
  {name: 'Juniper Coffee', color: 'light-dark(#8A5A17, #E3B268)'},
  {name: 'Meridian Health', color: 'light-dark(#1F7A63, #6BD0B3)'},
];

const clientColor = (name: string) =>
  CLIENTS.find(client => client.name === name)?.color ??
  'var(--color-text-secondary)';

const LEADS = [
  'Maya Chen',
  'Tom Okafor',
  'Lena Fischer',
  'Diego Marin',
  'Aisha Bell',
];

const MARKS: Array<{id: MarkId; label: string}> = [
  {id: 'dot', label: 'Dot'},
  {id: 'half', label: 'Half'},
  {id: 'quarter', label: 'Quarter'},
  {id: 'stairs', label: 'Stairs'},
  {id: 'bars', label: 'Bars'},
  {id: 'ring', label: 'Ring'},
];

/** Share of the schedule each milestone takes, in order. */
const STARTS: Array<{
  id: StartId;
  label: string;
  milestones: Array<{label: string; share: number}>;
}> = [
  {id: 'blank', label: 'Blank', milestones: []},
  {
    id: 'identity',
    label: 'Brand identity',
    milestones: [
      {label: 'Discovery', share: 2},
      {label: 'Concepts', share: 3},
      {label: 'Refine', share: 3},
      {label: 'Handoff', share: 2},
    ],
  },
  {
    id: 'website',
    label: 'Website',
    milestones: [
      {label: 'Scope', share: 2},
      {label: 'Design', share: 4},
      {label: 'Build', share: 4},
      {label: 'Launch', share: 2},
    ],
  },
  {
    id: 'campaign',
    label: 'Campaign',
    milestones: [
      {label: 'Brief', share: 2},
      {label: 'Produce', share: 5},
      {label: 'Go live', share: 3},
    ],
  },
];

const startFor = (id: StartId) =>
  STARTS.find(item => item.id === id) ?? STARTS[0];

const SEED: Project[] = [
  {
    id: 'FN-107',
    name: 'Trailhead signage system',
    brief: 'Wayfinding for twelve trailheads, built to survive winter.',
    client: 'Alpine Outfitters',
    lead: 'Tom Okafor',
    status: 'planning',
    mark: 'stairs',
    start: 'identity',
    target: '2026-10-09',
    done: 0,
    total: 14,
  },
  {
    id: 'FN-106',
    name: 'Loyalty app pilot',
    brief: 'Two cafes, one stamp card, no plastic.',
    client: 'Juniper Coffee',
    lead: 'Diego Marin',
    status: 'active',
    mark: 'dot',
    start: 'website',
    target: '2026-09-25',
    done: 6,
    total: 18,
  },
  {
    id: 'FN-105',
    name: 'Patient portal design system',
    brief: 'Shared components for four product teams.',
    client: 'Meridian Health',
    lead: 'Aisha Bell',
    status: 'active',
    mark: 'quarter',
    start: 'website',
    target: '2026-09-18',
    done: 21,
    total: 40,
  },
  {
    id: 'FN-104',
    name: 'Investor site replatform',
    brief: 'Move filings and results to the new publishing stack.',
    client: 'Cobalt Financial',
    lead: 'Lena Fischer',
    status: 'active',
    mark: 'bars',
    start: 'website',
    target: '2026-08-28',
    done: 27,
    total: 34,
  },
  {
    id: 'FN-103',
    name: 'Core range packaging',
    brief: 'Nine labels, one press run. Waiting on the paper stock.',
    client: 'Harbor & Vine',
    lead: 'Tom Okafor',
    status: 'at-risk',
    mark: 'half',
    start: 'identity',
    target: '2026-08-07',
    done: 11,
    total: 26,
  },
  {
    id: 'FN-102',
    name: 'Spring campaign refresh',
    brief: 'Outdoor, email and in-store for the late spring drop.',
    client: 'Alpine Outfitters',
    lead: 'Maya Chen',
    status: 'active',
    mark: 'ring',
    start: 'campaign',
    target: '2026-07-24',
    done: 19,
    total: 22,
  },
  {
    id: 'FN-101',
    name: 'Annual report 2025',
    brief: 'Print and web editions.',
    client: 'Cobalt Financial',
    lead: 'Maya Chen',
    status: 'complete',
    mark: 'stairs',
    start: 'website',
    target: '2026-05-29',
    done: 31,
    total: 31,
  },
];

const BLANK_DRAFT: Draft = {
  name: '',
  brief: '',
  client: '',
  lead: 'Maya Chen',
  status: 'planning',
  mark: 'dot',
  start: 'blank',
  target: '2026-09-30',
};

/** The composer opens mid-draft so the form shows real content. */
const OPENING_DRAFT: Draft = {
  name: 'Tasting room identity',
  brief:
    'Name, mark and signage for the new Pier 9 tasting room. Opening night is the deadline.',
  client: 'Harbor & Vine',
  lead: 'Lena Fischer',
  status: 'planning',
  mark: 'half',
  start: 'identity',
  target: '2026-09-14',
};

// ---- dates (UTC math on fixed ISO strings, so output never drifts) ----

const DAY = 86_400_000;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const toTime = (iso: string) => Date.parse(\`\${iso}T00:00:00Z\`);

function shortDate(time: number): string {
  const [, month, day] = new Date(time).toISOString().slice(0, 10).split('-');
  return \`\${MONTHS[Number(month) - 1]} \${Number(day)}\`;
}

function draftErrors(draft: Draft): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {};
  if (draft.name.trim() === '') errors.name = 'Give the project a name.';
  if (draft.client === '') errors.client = 'Choose a client.';
  if (draft.target === undefined) {
    errors.target = 'Pick a target date.';
  } else if (draft.target <= TODAY && draft.status !== 'complete') {
    errors.target = 'Pick a date after today, Jul 6.';
  }
  return errors;
}

// ============= STYLES =============

/** Brand colors, set on the root so StyleX rules can read them as tokens. */
const BRAND_TOKENS = {
  '--studio-brand': 'light-dark(#D2432A, #FF8A70)',
  '--studio-flash': 'light-dark(rgba(210, 67, 42, 0.10), rgba(255, 138, 112, 0.14))',
  '--studio-green': 'light-dark(#1F8A4C, #5FD08C)',
  '--studio-amber': 'light-dark(#C26A00, #F5B04D)',
} as CSSProperties;

const BRAND = 'var(--studio-brand)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const flash = stylex.keyframes({
  from: {backgroundColor: 'var(--studio-flash)'},
  to: {backgroundColor: 'transparent'},
});

const styles = stylex.create({
  root: {height: '100dvh', width: '100%', fontSize: 14},
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-3)',
    minHeight: 56,
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    fontWeight: 600,
  },
  brandMark: {display: 'block', color: BRAND},
  search: {
    width: {default: 240, [PHONE]: '100%'},
    order: {default: 0, [PHONE]: 3},
  },
  page: {
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-6)',
    paddingBlockEnd: 'var(--spacing-8)',
  },
  pageHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-4)',
  },
  pageTitle: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em'},
  filters: {
    display: 'flex',
    gap: 4,
    // On phones the filters scroll sideways, bleeding to the page edge.
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    scrollbarWidth: 'none',
    marginInline: {default: 0, [PHONE]: 'calc(-1 * var(--spacing-4))'},
    paddingInline: {default: 0, [PHONE]: 'var(--spacing-4)'},
    maxWidth: {default: '100%', [PHONE]: '100vw'},
    boxSizing: 'border-box',
  },
  filter: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    flexShrink: 0,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
  },
  filterOn: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
    color: 'var(--color-text-primary)',
  },
  filterCount: {
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  tableWrap: {
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  rowFlash: {
    animationName: {default: flash, [REDUCED]: 'none'},
    animationDuration: '2400ms',
    animationTimingFunction: 'ease-out',
  },
  project: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
    paddingBlock: 6,
  },
  projectText: {minWidth: 0},
  projectName: {
    display: 'block',
    maxWidth: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    textAlign: 'start',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    borderRadius: 4,
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
  },
  quiet: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  person: {display: 'flex', alignItems: 'center', gap: 8},
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    whiteSpace: 'nowrap',
  },
  statusGlyph: {flexShrink: 0, display: 'block'},
  toneIdle: {color: 'var(--color-text-secondary)'},
  toneActive: {color: 'var(--studio-green)'},
  toneRisk: {color: 'var(--studio-amber)'},
  tasks: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    fontVariantNumeric: 'tabular-nums',
  },
  meter: {
    width: 56,
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  meterFill: (share: string) => ({
    display: 'block',
    width: share,
    height: '100%',
    backgroundColor: 'var(--color-text-primary)',
  }),
  numeric: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  // Project mark tile
  tile: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    color,
    backgroundColor: \`color-mix(in srgb, \${color} 14%, transparent)\`,
  }),
  tileSm: {width: 32, height: 32, borderRadius: 'var(--radius-inner)'},
  tileLg: {width: 44, height: 44, borderRadius: 'var(--radius-element)'},
  tileButton: {
    padding: 0,
    borderWidth: 0,
    cursor: 'pointer',
    boxShadow: {
      default: 'none',
      ':hover': 'inset 0 0 0 1px currentColor',
    },
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  tileOn: {boxShadow: 'inset 0 0 0 2px currentColor'},
  markGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 44px)',
    gap: 'var(--spacing-2)',
  },

  // Composer
  composer: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    height: {default: 'auto', [PHONE]: '100%'},
    maxHeight: {default: 'min(780px, 88dvh)', [PHONE]: 'none'},
    fontSize: 14,
  },
  composerBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInlineStart: {
      default: 'var(--spacing-6)',
      [PHONE]: 'var(--spacing-4)',
    },
    paddingInlineEnd: 'var(--spacing-3)',
  },
  composerTitle: {
    flexGrow: 1,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  composerBody: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: 'var(--spacing-1)',
    paddingBlockEnd: 'var(--spacing-5)',
  },
  titleRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  titleInput: {
    flexGrow: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 24, [PHONE]: 22},
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    '::placeholder': {color: 'var(--color-text-disabled)'},
  },
  briefInput: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    marginBlockStart: 'var(--spacing-3)',
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    fieldSizing: 'content',
    minHeight: 22,
    maxHeight: 132,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    '::placeholder': {color: 'var(--color-text-disabled)'},
  },
  inlineError: {
    marginBlockStart: 6,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-error)',
  },
  fields: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
    alignItems: 'start',
    gap: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-5)',
  },
  startGroup: {
    borderWidth: 0,
    margin: 0,
    marginBlockStart: 'var(--spacing-5)',
    padding: 0,
    minWidth: 0,
  },
  legend: {
    padding: 0,
    marginBlockEnd: 6,
    color: 'var(--color-text-secondary)',
  },
  starts: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  start: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    height: 36,
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':hover': 'inset 0 0 0 1px var(--color-text-secondary)',
    },
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':has(:focus-visible)': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  startOn: {
    fontWeight: 600,
    boxShadow: {
      default: 'inset 0 0 0 2px var(--color-text-primary)',
      ':hover': 'inset 0 0 0 2px var(--color-text-primary)',
    },
  },
  startInput: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'inherit',
  },
  plan: {
    display: 'flex',
    gap: 3,
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 'var(--spacing-4)',
    padding: 0,
  },
  planItem: (share: number) => ({
    flexGrow: share,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  }),
  planBar: (color: string, strength: string) => ({
    display: 'block',
    height: 8,
    marginBlockEnd: 6,
    borderRadius: 3,
    backgroundColor: \`color-mix(in srgb, \${color} \${strength}, var(--color-background-popover))\`,
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  }),
  planLabel: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  composerFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    flexShrink: 0,
    paddingBlock: 'var(--spacing-3)',
    paddingInlineStart: {
      default: 'var(--spacing-6)',
      [PHONE]: 'var(--spacing-4)',
    },
    paddingInlineEnd: 'var(--spacing-4)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  footStart: {flexGrow: 1, minWidth: 0},
  footHint: {display: {default: 'inline-flex', [PHONE]: 'none'}},
});

// ============= GLYPHS =============

function StudioMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...stylex.props(styles.brandMark)}>
      <path d="M4 3h16v5.2H9.6v3.4h8.2v5H9.6V21H4V3Z" fill="currentColor" />
      <circle cx="18.6" cy="19" r="2.4" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

const MARK_ART: Record<MarkId, React.ReactNode> = {
  dot: <circle cx="10" cy="10" r="6" />,
  half: <path d="M4 10a6 6 0 0 1 12 0H4Zm0 2h12v2.4H4V12Z" />,
  quarter: <path d="M4 16V4a12 12 0 0 1 12 12H4Z" />,
  stairs: <path d="M4 16v-4h4V8h4V4h4v12H4Z" />,
  bars: <path d="M4 9h3v7H4V9Zm4.5-5h3v12h-3V4ZM13 7h3v9h-3V7Z" />,
  ring: (
    <path
      fillRule="evenodd"
      d="M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm0 3.6a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8Z"
    />
  ),
};

function MarkArt({mark, size}: {mark: MarkId; size: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true">
      {MARK_ART[mark]}
    </svg>
  );
}

/** Ring that fills as work progresses, so status reads without color. */
function StatusGlyph({status}: {status: Status}) {
  const tone =
    status === 'planning'
      ? styles.toneIdle
      : status === 'at-risk'
        ? styles.toneRisk
        : styles.toneActive;
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      {...stylex.props(styles.statusGlyph, tone)}>
      <circle
        cx="7"
        cy="7"
        r="6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray={status === 'planning' ? '2.2 1.6' : undefined}
        fill={status === 'complete' ? 'currentColor' : 'none'}
      />
      {status === 'active' && (
        <path d="M7 3.4a3.6 3.6 0 0 1 0 7.2V3.4Z" fill="currentColor" />
      )}
      {status === 'at-risk' && (
        <path
          d="M7 3.8v3.7M7 9.9v.1"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      {status === 'complete' && (
        <path
          d="m4.4 7.1 1.8 1.8 3.5-3.7"
          stroke="var(--color-background-card)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function StatusCell({status}: {status: Status}) {
  return (
    <span {...stylex.props(styles.status)}>
      <StatusGlyph status={status} />
      {statusLabel(status)}
    </span>
  );
}

// ============= COMPOSER =============

function ProjectComposer({
  draft,
  isEditing,
  onChange,
  onClose,
  onSubmit,
}: {
  draft: Draft;
  isEditing: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onClose: () => void;
  onSubmit: (shouldCreateAnother: boolean) => void;
}) {
  const [hasTried, setHasTried] = useState(false);
  const [isAnother, setIsAnother] = useState(false);
  const [isMarkOpen, setIsMarkOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const isPhone = useMediaQuery('(max-width: 639px)');

  const errors = hasTried ? draftErrors(draft) : {};
  const color = clientColor(draft.client);
  const start = startFor(draft.start);
  const from = toTime(TODAY);
  const span =
    draft.target && draft.target > TODAY ? toTime(draft.target) - from : 0;
  const shareTotal = start.milestones.reduce((sum, m) => sum + m.share, 0);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const found = draftErrors(draft);
    if (Object.keys(found).length > 0) {
      setHasTried(true);
      if (found.name) nameRef.current?.focus();
      return;
    }
    setHasTried(false);
    onSubmit(isAnother);
    if (isAnother) nameRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    }
  };

  let elapsed = 0;

  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={onKeyDown}
      {...stylex.props(styles.composer)}>
      <div {...stylex.props(styles.composerBar)}>
        <Heading level={2} id={\`\${id}-title\`} xstyle={styles.composerTitle}>
          {isEditing ? 'Edit project' : 'New project'}
        </Heading>
        <IconButton
          label="Close"
          variant="ghost"
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={onClose}
        />
      </div>

      <div {...stylex.props(styles.composerBody)}>
        <div {...stylex.props(styles.titleRow)}>
          <Popover
            label="Project mark"
            placement="below"
            alignment="start"
            isOpen={isMarkOpen}
            onOpenChange={setIsMarkOpen}
            content={
              <div {...stylex.props(styles.markGrid)}>
                {MARKS.map(mark => (
                  <button
                    key={mark.id}
                    type="button"
                    aria-label={mark.label}
                    aria-pressed={mark.id === draft.mark}
                    onClick={() => {
                      onChange({mark: mark.id});
                      setIsMarkOpen(false);
                    }}
                    {...stylex.props(
                      styles.tile(color),
                      styles.tileLg,
                      styles.tileButton,
                      mark.id === draft.mark && styles.tileOn,
                    )}>
                    <MarkArt mark={mark.id} size={24} />
                  </button>
                ))}
              </div>
            }>
            {trigger => (
              <button
                {...trigger}
                type="button"
                aria-label="Change mark"
                {...stylex.props(
                  styles.tile(color),
                  styles.tileLg,
                  styles.tileButton,
                )}>
                <MarkArt mark={draft.mark} size={24} />
              </button>
            )}
          </Popover>
          <input
            ref={nameRef}
            type="text"
            autoFocus
            aria-label="Project name"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? \`\${id}-name-error\` : undefined}
            placeholder="Project name"
            value={draft.name}
            onChange={event => onChange({name: event.target.value})}
            {...stylex.props(styles.titleInput)}
          />
        </div>
        {errors.name && (
          <div id={\`\${id}-name-error\`} {...stylex.props(styles.inlineError)}>
            {errors.name}
          </div>
        )}
        <textarea
          aria-label="Brief"
          placeholder="What does done look like?"
          rows={2}
          value={draft.brief}
          onChange={event => onChange({brief: event.target.value})}
          {...stylex.props(styles.briefInput)}
        />

        <div {...stylex.props(styles.fields)}>
          <Selector
            label="Client"
            size="lg"
            placeholder="Choose a client"
            options={CLIENTS.map(client => ({
              value: client.name,
              label: client.name,
            }))}
            value={draft.client || undefined}
            onChange={client => onChange({client})}
            status={
              errors.client
                ? {type: 'error', message: errors.client}
                : undefined
            }
          />
          <Selector
            label="Lead"
            size="lg"
            options={LEADS.map(lead => ({
              value: lead,
              label: lead,
              icon: <Avatar name={lead} size={20} />,
            }))}
            value={draft.lead}
            onChange={lead => onChange({lead})}
          />
          <Selector
            label="Status"
            size="lg"
            options={STATUSES.map(status => ({
              value: status.id,
              label: status.label,
              icon: <StatusGlyph status={status.id} />,
            }))}
            value={draft.status}
            onChange={status => onChange({status: status as Status})}
          />
          <DateInput
            label="Target date"
            size="lg"
            width="100%"
            value={draft.target}
            onChange={target => onChange({target})}
            status={
              errors.target
                ? {type: 'error', message: errors.target}
                : undefined
            }
          />
        </div>

        <fieldset {...stylex.props(styles.startGroup)}>
          <legend {...stylex.props(styles.legend)}>Milestones</legend>
          <div {...stylex.props(styles.starts)}>
            {STARTS.map(item => (
              <label
                key={item.id}
                {...stylex.props(
                  styles.start,
                  item.id === draft.start && styles.startOn,
                )}>
                <input
                  type="radio"
                  name={\`\${id}-start\`}
                  checked={item.id === draft.start}
                  onChange={() => onChange({start: item.id})}
                  {...stylex.props(styles.startInput)}
                />
                {item.label}
              </label>
            ))}
          </div>
          {start.milestones.length > 0 && span > 0 && (
            <ol {...stylex.props(styles.plan)}>
              {start.milestones.map((milestone, index) => {
                elapsed += milestone.share;
                const due =
                  from + Math.round((span * elapsed) / shareTotal / DAY) * DAY;
                return (
                  <li
                    key={milestone.label}
                    {...stylex.props(styles.planItem(milestone.share))}>
                    <span
                      aria-hidden="true"
                      {...stylex.props(
                        styles.planBar(color, \`\${35 + index * 20}%\`),
                      )}
                    />
                    <span {...stylex.props(styles.planLabel)}>
                      {milestone.label}
                    </span>
                    <span {...stylex.props(styles.quiet, styles.numeric)}>
                      {shortDate(due)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </fieldset>
      </div>

      <div {...stylex.props(styles.composerFoot)}>
        <div {...stylex.props(styles.footStart)}>
          {!isEditing && (
            <Switch
              label={isPhone ? 'Add another' : 'Create another'}
              size="sm"
              value={isAnother}
              onChange={setIsAnother}
            />
          )}
        </div>
        <span {...stylex.props(styles.footHint)}>
          <Kbd keys="mod+enter" />
        </span>
        <Button
          type="submit"
          variant="primary"
          label={isEditing ? 'Save changes' : 'Create project'}
        />
      </div>
    </form>
  );
}

// ============= PAGE =============

type Filter = Status | 'all';

export default function FormModalTemplate() {
  const [projects, setProjects] = useState(SEED);
  const [isOpen, setIsOpen] = useState(true);
  const [newDraft, setNewDraft] = useState(OPENING_DRAFT);
  const [editDraft, setEditDraft] = useState(BLANK_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [flashId, setFlashId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const nextNumber = useRef(108);

  const isPhone = useMediaQuery('(max-width: 639px)');
  const isWide = useMediaQuery('(min-width: 900px)');

  useEffect(() => {
    if (flashId === null) return undefined;
    const timer = setTimeout(() => setFlashId(null), 2500);
    return () => clearTimeout(timer);
  }, [flashId]);

  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return projects;
    return projects.filter(project =>
      \`\${project.name} \${project.client} \${project.lead} \${project.id}\`
        .toLowerCase()
        .includes(needle),
    );
  }, [projects, query]);
  const visible =
    filter === 'all'
      ? matching
      : matching.filter(project => project.status === filter);

  const hasDraft =
    newDraft.name.trim() !== '' || newDraft.brief.trim() !== '';

  const openNew = () => {
    setEditingId(null);
    setIsOpen(true);
  };

  const openEdit = (project: Project) => {
    const {name, brief, client, lead, status, mark, start, target} = project;
    setEditDraft({name, brief, client, lead, status, mark, start, target});
    setEditingId(project.id);
    setIsOpen(true);
  };

  const nextId = () => {
    const id = \`FN-\${nextNumber.current}\`;
    nextNumber.current += 1;
    return id;
  };

  const insert = (project: Project) => {
    setProjects(current => [project, ...current]);
    setFlashId(project.id);
    setFilter('all');
    setQuery('');
  };

  const submit = (shouldCreateAnother: boolean) => {
    const draft = editingId === null ? newDraft : editDraft;
    if (draft.target === undefined) return;
    const fields = {...draft, name: draft.name.trim(), target: draft.target};
    if (editingId !== null) {
      setProjects(current =>
        current.map(project =>
          project.id === editingId ? {...project, ...fields} : project,
        ),
      );
      setFlashId(editingId);
      setMessage(\`\${fields.name} updated\`);
      setIsOpen(false);
      return;
    }
    insert({
      ...fields,
      id: nextId(),
      done: 0,
      total: startFor(draft.start).milestones.length,
    });
    setMessage(\`\${fields.name} created\`);
    setNewDraft(BLANK_DRAFT);
    if (!shouldCreateAnother) setIsOpen(false);
  };

  const columns: TableColumn<Project>[] = [
    {
      key: 'name',
      header: 'Project',
      width: proportional(2.4),
      renderCell: project => (
        <div {...stylex.props(styles.project)}>
          <span
            {...stylex.props(
              styles.tile(clientColor(project.client)),
              styles.tileSm,
            )}>
            <MarkArt mark={project.mark} size={18} />
          </span>
          <span {...stylex.props(styles.projectText)}>
            <button
              type="button"
              onClick={() => openEdit(project)}
              {...stylex.props(styles.projectName)}>
              {project.name}
            </button>
            <span {...stylex.props(styles.quiet)}>
              {project.client}
              {!isWide &&
                !isPhone &&
                \`, \${project.lead}, \${shortDate(toTime(project.target))}\`}
            </span>
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: pixel(isPhone ? 112 : 136),
      renderCell: project => <StatusCell status={project.status} />,
    },
    ...(isWide
      ? ([
          {
            key: 'lead',
            header: 'Lead',
            width: pixel(176),
            renderCell: project => (
              <span {...stylex.props(styles.person)}>
                <Avatar name={project.lead} size={24} />
                {project.lead}
              </span>
            ),
          },
          {
            key: 'done',
            header: 'Tasks',
            width: pixel(148),
            renderCell: project => (
              <span {...stylex.props(styles.tasks)}>
                <span aria-hidden="true" {...stylex.props(styles.meter)}>
                  <span
                    {...stylex.props(
                      styles.meterFill(
                        \`\${project.total === 0 ? 0 : Math.round((project.done / project.total) * 100)}%\`,
                      ),
                    )}
                  />
                </span>
                {project.done}/{project.total}
              </span>
            ),
          },
          {
            key: 'target',
            header: 'Target',
            width: pixel(96),
            renderCell: project => (
              <span {...stylex.props(styles.numeric)}>
                {shortDate(toTime(project.target))}
              </span>
            ),
          },
        ] satisfies TableColumn<Project>[])
      : []),
    ...(isPhone
      ? []
      : ([
          {
            key: 'menu',
            header: <VisuallyHidden>Actions</VisuallyHidden>,
            width: pixel(56),
            align: 'end',
            renderCell: project => (
              <MoreMenu
                label={\`Actions for \${project.name}\`}
                size="sm"
                items={[
                  {
                    label: 'Edit',
                    icon: PencilIcon,
                    onClick: () => openEdit(project),
                  },
                  {
                    label: 'Duplicate',
                    icon: CopyIcon,
                    onClick: () => {
                      insert({
                        ...project,
                        id: nextId(),
                        name: \`\${project.name} copy\`,
                        status: 'planning',
                        done: 0,
                      });
                      setMessage(\`\${project.name} duplicated\`);
                    },
                  },
                  {type: 'divider'},
                  {
                    label: 'Archive',
                    icon: ArchiveIcon,
                    onClick: () => {
                      setProjects(current =>
                        current.filter(item => item.id !== project.id),
                      );
                      setMessage(\`\${project.name} archived\`);
                    },
                  },
                ]}
              />
            ),
          },
        ] satisfies TableColumn<Project>[])),
  ];

  const flashPlugin: TablePlugin<Project> = {
    transformBodyRow: (props, project) => ({
      ...props,
      xstyle: [
        ...props.xstyle,
        project.id === flashId ? styles.rowFlash : null,
      ],
    }),
  };

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(styles.header)}>
              <div {...stylex.props(styles.brand)}>
                <StudioMark />
                Fieldnote
              </div>
              <div {...stylex.props(styles.search)}>
                <TextInput
                  label="Search projects"
                  isLabelHidden
                  hasClear
                  placeholder="Search projects"
                  startIcon={SearchIcon}
                  value={query}
                  onChange={setQuery}
                />
              </div>
              <Button
                label={hasDraft && !isOpen ? 'Resume draft' : 'New project'}
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={openNew}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(styles.page)}>
              <div {...stylex.props(styles.pageHead)}>
                <Heading level={1} xstyle={styles.pageTitle}>
                  Projects
                </Heading>
                <div
                  role="group"
                  aria-label="Filter by status"
                  {...stylex.props(styles.filters)}>
                  {[{id: 'all' as Filter, label: 'All'}, ...STATUSES].map(
                    item => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={filter === item.id}
                        onClick={() => setFilter(item.id)}
                        {...stylex.props(
                          styles.filter,
                          filter === item.id && styles.filterOn,
                        )}>
                        {item.label}
                        <span {...stylex.props(styles.filterCount)}>
                          {item.id === 'all'
                            ? matching.length
                            : matching.filter(
                                project => project.status === item.id,
                              ).length}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div {...stylex.props(styles.tableWrap)}>
                <Table<Project>
                  aria-label="Projects"
                  data={visible}
                  columns={columns}
                  idKey="id"
                  hasHover
                  plugins={{flash: flashPlugin}}
                  emptyState={
                    <EmptyState
                      isCompact
                      title="No matching projects"
                      description="Try another status or a shorter search."
                      actions={
                        <Button
                          label="Clear filters"
                          onClick={() => {
                            setFilter('all');
                            setQuery('');
                          }}
                        />
                      }
                    />
                  }
                />
              </div>
            </div>
            <VisuallyHidden role="status">{message}</VisuallyHidden>
          </LayoutContent>
        }
      />

      <Dialog
        aria-label={editingId === null ? 'New project' : 'Edit project'}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        purpose="form"
        variant={isPhone ? 'fullscreen' : 'standard'}
        width={640}
        maxHeight="88dvh"
        padding={0}>
        <ProjectComposer
          key={editingId ?? 'new'}
          draft={editingId === null ? newDraft : editDraft}
          isEditing={editingId !== null}
          onChange={patch =>
            editingId === null
              ? setNewDraft(current => ({...current, ...patch}))
              : setEditDraft(current => ({...current, ...patch}))
          }
          onClose={() => setIsOpen(false)}
          onSubmit={submit}
        />
      </Dialog>
    </div>
  );
}
`;export{e as default};