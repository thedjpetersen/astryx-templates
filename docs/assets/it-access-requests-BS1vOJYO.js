var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Access Request Approvals: a queue of people asking for access, answered one at a time.
 *
 * Every grant is temporary. The reviewer drags how long it lasts, sees the exact moment it
 * ends, and approves. Approved access moves to Active, where it drains, can be extended, or
 * can be taken back early.
 *
 * Frame: LayoutHeader (mark, title) | queue (LayoutPanel start, 380px) | the open request
 * (scrolling column, 720px max) over a pinned answer bar.
 *
 * Going past a role's time limit turns Approve into Send to security. A pair of roles that no
 * one may hold together blocks approval until the old role is removed.
 *
 * Responsive contract:
 * - >=900px: queue and request side by side.
 * - <900px: the queue fills the screen; a request opens over it with a back button.
 *
 * Container policy: hairline rows in the queue, one panel per question in the request.
 * Fixture policy: the clock is frozen at Fri, Jul 3 2026, 9:30 AM. No network assets.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {
  ArrowLeftIcon,
  CheckIcon,
  CloudIcon,
  DatabaseIcon,
  GitBranchIcon,
  InboxIcon,
  LandmarkIcon,
  PenToolIcon,
  ServerIcon,
  ShieldAlertIcon,
  TimerIcon,
  TriangleAlertIcon,
  UsersIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type AppId = 'db' | 'erp' | 'cloud' | 'git' | 'crm' | 'design' | 'people';

const APPS: Record<AppId, {name: string; glyph: LucideIcon; color: string}> = {
  db: {name: 'Production database', glyph: DatabaseIcon, color: '#2F6DB5'},
  erp: {name: 'NetSuite', glyph: LandmarkIcon, color: '#4C5B73'},
  cloud: {name: 'AWS production', glyph: ServerIcon, color: '#B4580F'},
  git: {name: 'GitHub', glyph: GitBranchIcon, color: '#30363D'},
  crm: {name: 'Salesforce', glyph: CloudIcon, color: '#0B79B8'},
  design: {name: 'Figma', glyph: PenToolIcon, color: '#B23A6B'},
  people: {name: 'Kestrel People', glyph: UsersIcon, color: '#0B7A53'},
};

/** Slider stops, in hours. */
const STOPS = [1, 2, 4, 8, 24, 72, 168, 336, 720, 2160];

type CheckState = 'pass' | 'warn' | 'fail';
interface Check {
  state: CheckState;
  text: string;
}
interface Conflict {
  holds: string;
  wants: string;
  why: string;
}
interface AccessRequest {
  id: string;
  person: string;
  team: string;
  manager: string;
  app: AppId;
  what: string;
  /** The one thing to know, shown in the queue. */
  flag: string;
  why: string;
  asked: string;
  /** Index into STOPS. */
  want: number;
  limit: number;
  opens: string[];
  closed: string[];
  checks: Check[];
  conflict?: Conflict;
}

const REQUESTS: AccessRequest[] = [
  {
    id: 'r1',
    person: 'Priya Raman',
    team: 'Payments engineering',
    manager: 'Marcus Webb',
    app: 'db',
    what: 'Write to the production database',
    flag: 'Customer data is visible',
    why: 'Refunds from last night are stuck. I need to correct 41 rows by hand and check them against the bank file.',
    asked: '12m',
    want: 4,
    limit: 3,
    opens: ['Read every customer table', 'Change rows in payments and refunds'],
    closed: ['Change the table structure', 'Export more than 1,000 rows'],
    checks: [
      {state: 'pass', text: 'On call for payments this week'},
      {state: 'pass', text: 'Company laptop, up to date'},
      {state: 'warn', text: 'Customer data is visible in this role'},
    ],
  },
  {
    id: 'r2',
    person: 'Sofia Marchetti',
    team: 'Finance',
    manager: 'Nadia Petrova',
    app: 'erp',
    what: 'Approve payments in NetSuite',
    flag: 'Already enters invoices',
    why: 'Covering for Dana while she is away. Vendor payments go out on Tuesday.',
    asked: '1h',
    want: 7,
    limit: 8,
    opens: ['Approve vendor payments up to $50,000', 'See bank account details'],
    closed: ['Add or edit vendors'],
    checks: [
      {state: 'pass', text: 'Finance team member'},
      {state: 'fail', text: 'Already enters invoices, so cannot also approve them'},
    ],
    conflict: {
      holds: 'Enters invoices',
      wants: 'Approves payments',
      why: 'One person could create a fake invoice and pay it.',
    },
  },
  {
    id: 'r3',
    person: 'Ken Tanaka',
    team: 'Platform engineering',
    manager: 'Marcus Webb',
    app: 'cloud',
    what: 'Restart servers in AWS production',
    flag: 'First time asking',
    why: 'Taking the weekend shift from Priya. I need to be able to restart the API if it falls over.',
    asked: '2h',
    want: 5,
    limit: 6,
    opens: ['Restart and scale running servers', 'Read logs'],
    closed: ['Delete servers', 'Change network rules'],
    checks: [
      {state: 'pass', text: 'On the weekend rota'},
      {state: 'pass', text: 'Company laptop, up to date'},
      {state: 'warn', text: 'First time asking for this role'},
    ],
  },
  {
    id: 'r4',
    person: 'Ava Lindqvist',
    team: 'Web engineering',
    manager: 'Marcus Webb',
    app: 'git',
    what: 'Push to web-app on GitHub',
    flag: 'All checks passed',
    why: 'Started on Monday and picking up my first ticket.',
    asked: '3h',
    want: 9,
    limit: 9,
    opens: ['Push branches and open pull requests'],
    closed: ['Merge without a review', 'Change repository settings'],
    checks: [
      {state: 'pass', text: 'Everyone on web engineering has this'},
      {state: 'pass', text: 'Company laptop, up to date'},
      {state: 'pass', text: 'A seat is free'},
    ],
  },
  {
    id: 'r5',
    person: 'Leo Fontaine',
    team: 'Sales',
    manager: 'Rosa Delgado',
    app: 'crm',
    what: 'Export reports from Salesforce',
    flag: 'All checks passed',
    why: 'Building the quarterly pipeline report for Monday’s leadership meeting.',
    asked: '5h',
    want: 4,
    limit: 6,
    opens: ['Download reports as spreadsheets'],
    closed: ['Export contact lists'],
    checks: [
      {state: 'pass', text: 'Sales team member'},
      {state: 'pass', text: 'Company laptop, up to date'},
      {state: 'pass', text: 'Asked for this last quarter too'},
    ],
  },
  {
    id: 'r6',
    person: 'Hana Watanabe',
    team: 'Product design',
    manager: 'Ines Ferreira',
    app: 'design',
    what: 'Edit the brand library in Figma',
    flag: 'All checks passed',
    why: 'Updating the button styles for the July release.',
    asked: '6h',
    want: 7,
    limit: 9,
    opens: ['Edit and publish shared components'],
    closed: ['Delete a library'],
    checks: [
      {state: 'pass', text: 'Design team member'},
      {state: 'pass', text: 'A seat is free'},
    ],
  },
  {
    id: 'r7',
    person: 'Omar Haddad',
    team: 'Contractor, analytics',
    manager: 'Dana Whitfield',
    app: 'people',
    what: 'See salaries in Kestrel People',
    flag: 'Contractors can’t see pay',
    why: 'Need pay data to finish the headcount model.',
    asked: '1d',
    want: 8,
    limit: 4,
    opens: ['See base pay and bonus for all 140 people'],
    closed: ['Change pay'],
    checks: [
      {state: 'fail', text: 'Contractors are not allowed to see pay'},
      {state: 'fail', text: 'Using a personal laptop'},
      {state: 'warn', text: 'Contract ends on July 17'},
    ],
  },
  {
    id: 'r8',
    person: 'Grace Okafor',
    team: 'Support',
    manager: 'Rosa Delgado',
    app: 'crm',
    what: 'Edit customer records in Salesforce',
    flag: 'All checks passed',
    why: 'Moved over from billing support this week.',
    asked: '1d',
    want: 9,
    limit: 9,
    opens: ['Edit contact details and notes'],
    closed: ['Delete customers', 'Export contact lists'],
    checks: [
      {state: 'pass', text: 'Everyone in support has this'},
      {state: 'pass', text: 'Company laptop, up to date'},
    ],
  },
];

interface Grant {
  id: string;
  person: string;
  app: AppId;
  what: string;
  total: number;
  left: number;
}

const GRANTS: Grant[] = [
  {id: 'g1', person: 'Elias Berg', app: 'db', what: 'Read the production database', total: 8, left: 0.7},
  {id: 'g2', person: 'Marcus Webb', app: 'cloud', what: 'Restart servers in AWS production', total: 72, left: 31},
  {id: 'g3', person: 'Dana Whitfield', app: 'erp', what: 'Close the month in NetSuite', total: 168, left: 122},
  {id: 'g4', person: 'Nadia Petrova', app: 'crm', what: 'Export reports from Salesforce', total: 24, left: 19},
];

type Verdict = 'approved' | 'denied' | 'security' | 'revoked';
interface Decision {
  id: string;
  requestId?: string;
  person: string;
  what: string;
  verdict: Verdict;
  note: string;
  when: string;
}

const PAST: Decision[] = [
  {id: 'd1', person: 'Elias Berg', what: 'Read the production database', verdict: 'approved', note: '8 hours', when: '2:12 AM'},
  {id: 'd2', person: 'Omar Haddad', what: 'Admin in AWS production', verdict: 'denied', note: 'Contractors cannot be admins', when: 'Yesterday'},
  {id: 'd3', person: 'Nadia Petrova', what: 'Export reports from Salesforce', verdict: 'approved', note: '1 day', when: 'Yesterday'},
  {id: 'd4', person: 'Ken Tanaka', what: 'Admin on GitHub', verdict: 'denied', note: 'Asked for less access', when: 'Wed'},
  {id: 'd5', person: 'Marcus Webb', what: 'Restart servers in AWS production', verdict: 'approved', note: '3 days', when: 'Wed'},
];

const VERDICT: Record<Verdict, string> = {
  approved: 'Approved',
  denied: 'Denied',
  security: 'With security',
  revoked: 'Ended early',
};

const DENY_REASONS = ['Ask for less access', 'Not needed for this job', 'Use the shared report instead'];

// ============= TIME =============

const NOW = Date.UTC(2026, 6, 3, 9, 30);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function lasts(hours: number): string {
  if (hours < 24) return hours === 1 ? '1 hour' : \`\${hours} hours\`;
  const days = hours / 24;
  return days === 1 ? '1 day' : \`\${days} days\`;
}

function endsAt(hours: number): string {
  const end = new Date(NOW + hours * 3600000);
  const h = end.getUTCHours();
  const clock = \`\${h % 12 === 0 ? 12 : h % 12}:\${String(end.getUTCMinutes()).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
  if (hours < 24) return \`\${end.getUTCDate() === 3 ? 'Today' : 'Tomorrow'} at \${clock}\`;
  return \`\${DAYS[end.getUTCDay()]}, \${MONTHS[end.getUTCMonth()]} \${end.getUTCDate()} at \${clock}\`;
}

function timeLeft(hours: number): string {
  if (hours < 1) return \`\${Math.round(hours * 60)}m left\`;
  if (hours < 48) return \`\${Math.round(hours)}h left\`;
  return \`\${Math.round(hours / 24)} days left\`;
}

type Risk = 'clear' | 'look' | 'blocked';
function riskOf(request: AccessRequest, isFixed: boolean, stop: number): Risk {
  const checks = request.checks.filter(check => !(isFixed && check.state === 'fail'));
  if (checks.some(check => check.state === 'fail')) return 'blocked';
  if (checks.some(check => check.state === 'warn') || stop > request.limit) return 'look';
  return 'clear';
}

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--it-hatch': 'light-dark(#E7C9A0, #5F4622)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  queueHead: {padding: 16, paddingBlockEnd: 12},
  list: {flex: 1, minHeight: 0, overflowY: 'auto', margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    padding: 12,
    paddingInline: 10,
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
  rowTop: {display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 14, lineHeight: '20px'},
  name: {fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  when: {marginInlineStart: 'auto', fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0},
  whenOn: {color: 'var(--it-ink)'},
  rowWhat: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-primary)'},
  risk: {display: 'inline-flex', alignItems: 'center', gap: 5, marginBlockStart: 4, fontSize: 12, lineHeight: '16px', fontWeight: 500},
  clear: {color: 'var(--color-text-success)'},
  look: {color: 'var(--color-text-warning)'},
  blocked: {color: 'var(--color-text-error)'},
  bulk: {padding: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- active ----
  grant: {padding: 12, paddingInline: 10},
  grantLine: {display: 'flex', alignItems: 'center', gap: 12},
  grantText: {flex: 1, minWidth: 0},
  drain: {position: 'relative', height: 4, borderRadius: 2, marginBlockStart: 10, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  drainFill: {display: 'block', height: '100%', borderRadius: 2, backgroundColor: 'var(--it-brand)', transition: {default: 'width .4s ease', [CALM]: 'none'}},
  drainLow: {backgroundColor: 'var(--color-warning)'},
  grantEnd: {display: 'flex', alignItems: 'center', gap: 4, marginBlockStart: 4},

  // ---- request ----
  pane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {
    maxWidth: 720,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '32px 40px', [NARROW]: '16px 28px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  back: {marginInlineStart: -8, alignSelf: 'flex-start'},
  who: {display: 'flex', alignItems: 'center', gap: 12},
  ask: {margin: 0, fontSize: {default: 28, [NARROW]: 24}, lineHeight: 1.2, letterSpacing: '-0.02em', textWrap: 'balance'},
  askRow: {display: 'flex', alignItems: 'center', gap: 14},
  why: {margin: 0, fontSize: 15, lineHeight: '24px', maxWidth: 600, textWrap: 'pretty'},

  tile: {display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 36, borderRadius: 10, color: '#FFFFFF'},
  tileBig: {width: 48, height: 48, borderRadius: 13},

  panel: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  h2: {fontSize: 15, lineHeight: '20px'},
  two: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 20},

  time: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10, marginBlockStart: 2},
  timeBig: {fontSize: 32, lineHeight: '40px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-family-heading)'},
  sliderBox: {position: 'relative', marginBlockStart: 14},
  overZone: {position: 'absolute', insetInlineEnd: 0, top: '50%', height: 12, marginBlockStart: -6, borderRadius: 6, backgroundImage: 'repeating-linear-gradient(135deg, var(--it-hatch) 0 3px, transparent 3px 7px)', pointerEvents: 'none'},
  ticks: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 6, fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  over: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 14, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-warning)', fontWeight: 500},

  facts: {display: 'flex', flexDirection: 'column', gap: 10, margin: 0, marginBlockStart: 12, padding: 0, listStyle: 'none'},
  fact: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', gap: 10, fontSize: 14, lineHeight: '20px'},
  factIcon: {display: 'grid', placeItems: 'center', width: 18, height: 18, marginBlockStart: 1, borderRadius: 9},
  pass: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  warn: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  fail: {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-text-error)'},
  no: {color: 'var(--color-text-secondary)'},
  noIcon: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},

  // ---- conflict ----
  clash: {display: 'grid', gridTemplateColumns: {default: '260px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, gap: 20, alignItems: 'center'},
  clashArt: {display: 'block', width: '100%', maxWidth: 280, height: 'auto', marginInline: 'auto'},
  clashText: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8},
  clashLine: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- answer bar ----
  bar: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', backgroundColor: 'var(--color-background-surface)'},
  barIn: {display: 'flex', alignItems: 'center', gap: 10, maxWidth: 720, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: 14},
  barNote: {flex: 1, minWidth: 0, display: {default: 'block', [NARROW]: 'none'}},
  grow: {flex: {default: 'none', [NARROW]: 1}},

  // ---- history ----
  past: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', gap: 12, padding: 12, paddingInline: 10},

  toast: {
    position: 'absolute',
    zIndex: 5,
    insetInlineStart: '50%',
    insetBlockEnd: 84,
    transform: 'translateX(-50%)',
  },
  toastIn: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: 'max-content',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: '16px 8px',
    borderRadius: 14,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.25s',
  },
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

function AppTile({app, isBig}: {app: AppId; isBig?: boolean}) {
  const {glyph: Glyph, color} = APPS[app];
  return (
    <span {...stylex.props(s.tile, isBig && s.tileBig)} style={{backgroundColor: color}}>
      <Glyph size={isBig ? 24 : 18} strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}

function CheckGlyph({state}: {state: CheckState}) {
  return (
    <span {...stylex.props(s.factIcon, state === 'pass' && s.pass, state === 'warn' && s.warn, state === 'fail' && s.fail)}>
      {state === 'pass' && <CheckIcon size={12} strokeWidth={3} aria-label="Passed" />}
      {state === 'warn' && <TriangleAlertIcon size={11} strokeWidth={2.5} aria-label="Take a look" />}
      {state === 'fail' && <XIcon size={12} strokeWidth={3} aria-label="Breaks a rule" />}
    </span>
  );
}

/** Two roles as overlapping circles. The overlap is the thing no one may have. */
function ClashArt({conflict, isFixed}: {conflict: Conflict; isFixed: boolean}) {
  const [holdA, holdB] = conflict.holds.split(' ');
  const [wantA, wantB] = conflict.wants.split(' ');
  return (
    <svg viewBox="0 0 260 132" role="img" aria-label={\`\${conflict.holds} and \${conflict.wants}\`} {...stylex.props(s.clashArt)}>
      <defs>
        <clipPath id="clash-left">
          <circle cx="92" cy="66" r="62" />
        </clipPath>
      </defs>
      <circle
        cx="92"
        cy="66"
        r="62"
        fill={isFixed ? 'none' : 'var(--color-background-muted)'}
        stroke="var(--color-border-emphasized)"
        strokeDasharray={isFixed ? '4 5' : undefined}
      />
      <circle cx="168" cy="66" r="62" fill="var(--it-soft)" stroke="var(--it-brand)" />
      {!isFixed && (
        <g clipPath="url(#clash-left)">
          <circle cx="168" cy="66" r="62" fill="var(--color-error-muted)" stroke="var(--color-error)" />
        </g>
      )}
      <g fontSize="12.5" fontWeight="600" textAnchor="middle" fill="var(--color-text-primary)" opacity={isFixed ? 0.5 : 1}>
        <text x="68" y="63">{holdA}</text>
        <text x="68" y="80">{holdB}</text>
      </g>
      <g fontSize="12.5" fontWeight="600" textAnchor="middle" fill="var(--color-text-primary)">
        <text x="191" y="63">{wantA}</text>
        <text x="191" y="80">{wantB}</text>
      </g>
      {!isFixed && (
        <path d="M124 60l12 12m0-12l-12 12" stroke="var(--color-text-error)" strokeWidth="3" strokeLinecap="round" />
      )}
    </svg>
  );
}

function Fact({icon, isNo, children}: {icon: ReactNode; isNo?: boolean; children: ReactNode}) {
  return (
    <li {...stylex.props(s.fact, isNo && s.no)}>
      {icon}
      <span>{children}</span>
    </li>
  );
}

function PastRow({item}: {item: Decision}) {
  const state: CheckState = item.verdict === 'approved' ? 'pass' : item.verdict === 'security' ? 'warn' : 'fail';
  return (
    <li {...stylex.props(s.past)}>
      <CheckGlyph state={state} />
      <div>
        <div {...stylex.props(s.rowTop)}>
          <span {...stylex.props(s.name)}>{item.person}</span>
          <span {...stylex.props(s.when)}>{item.when}</span>
        </div>
        <div {...stylex.props(s.rowWhat)}>{item.what}</div>
        <div {...stylex.props(s.quiet)}>
          {VERDICT[item.verdict]}. {item.note}
        </div>
      </div>
    </li>
  );
}

// ============= PAGE =============

type Tab = 'waiting' | 'active' | 'history';

export default function ItAccessRequests() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [tab, setTab] = useState<Tab>('waiting');
  const [openId, setOpenId] = useState('r1');
  const [isReading, setIsReading] = useState(false);
  const [stops, setStops] = useState<Record<string, number>>({});
  const [fixed, setFixed] = useState<string[]>([]);
  const [grants, setGrants] = useState(GRANTS);
  const [past, setPast] = useState(PAST);
  const [toast, setToast] = useState<{text: string; ids: string[]} | null>(null);

  const decided = past.map(item => item.requestId);
  const waiting = REQUESTS.filter(request => !decided.includes(request.id));
  const open = waiting.find(request => request.id === openId) ?? waiting[0];
  const stopOf = (request: AccessRequest) => stops[request.id] ?? request.want;
  const levelOf = (request: AccessRequest) => riskOf(request, fixed.includes(request.id), stopOf(request));
  const flagOf = (request: AccessRequest) => {
    if (levelOf(request) === 'look' && stopOf(request) > request.limit) return \`Over the \${lasts(STOPS[request.limit]).replace(/s$/, '')} limit\`;
    return fixed.includes(request.id) ? 'Invoice entry is paused' : request.flag;
  };
  const clear = waiting.filter(request => levelOf(request) === 'clear');

  const stop = open == null ? 0 : stopOf(open);
  const hours = STOPS[stop];
  const isFixed = open != null && fixed.includes(open.id);
  const risk = open == null ? 'clear' : levelOf(open);
  const isOver = open != null && stop > open.limit;

  const answer = (requests: AccessRequest[], verdict: Verdict, note: (request: AccessRequest) => string) => {
    const ids = requests.map(request => request.id);
    setPast(current => [
      ...requests.map(request => ({
        id: \`\${request.id}-done\`,
        requestId: request.id,
        person: request.person,
        what: request.what,
        verdict,
        note: note(request),
        when: 'Now',
      })),
      ...current,
    ]);
    if (verdict === 'approved') {
      setGrants(current => [
        ...requests.map(request => {
          const total = STOPS[stopOf(request)];
          return {id: \`\${request.id}-grant\`, person: request.person, app: request.app, what: request.what, total, left: total};
        }),
        ...current,
      ]);
    }
    const rest = waiting.filter(request => !ids.includes(request.id));
    const at = waiting.findIndex(request => request.id === ids[0]);
    setOpenId((rest[Math.min(at, rest.length - 1)] ?? rest[0])?.id ?? '');
    setIsReading(false);
    const who = requests.length === 1 ? requests[0].person.split(' ')[0] : \`\${requests.length} people\`;
    setToast({
      ids,
      text:
        verdict === 'approved'
          ? \`\${who} can get in now\`
          : verdict === 'security'
            ? \`Security will review \${who}’s request\`
            : \`\${who} was told no\`,
    });
  };

  const undo = () => {
    if (toast == null) return;
    setPast(current => current.filter(item => item.requestId == null || !toast.ids.includes(item.requestId)));
    setGrants(current => current.filter(grant => !toast.ids.some(id => grant.id === \`\${id}-grant\`)));
    setOpenId(toast.ids[0]);
    setTab('waiting');
    setToast(null);
  };

  const endGrant = (grant: Grant) => {
    setGrants(current => current.filter(item => item.id !== grant.id));
    setPast(current => [
      {
        id: \`\${grant.id}-ended\`,
        person: grant.person,
        what: grant.what,
        verdict: 'revoked',
        note: \`\${timeLeft(grant.left).replace(' left', '')} early\`,
        when: 'Now',
      },
      ...current,
    ]);
    setToast(null);
  };

  const queue = (
    <div {...stylex.props(s.queue)}>
      <div {...stylex.props(s.queueHead)}>
        <SegmentedControl label="Show" layout="fill" value={tab} onChange={value => setTab(value as Tab)}>
          <SegmentedControlItem value="waiting" label={\`Waiting \${waiting.length}\`} />
          <SegmentedControlItem value="active" label={\`Active \${grants.length}\`} />
          <SegmentedControlItem value="history" label="History" />
        </SegmentedControl>
      </div>

      {tab === 'waiting' && (
        <>
          <ul {...stylex.props(s.list)}>
            {waiting.map(request => {
              const level = levelOf(request);
              const isOn = !isNarrow && request.id === open?.id;
              return (
                <li key={request.id}>
                  <button
                    type="button"
                    aria-current={isOn ? 'true' : undefined}
                    onClick={() => {
                      setOpenId(request.id);
                      setIsReading(true);
                    }}
                    {...stylex.props(s.row, isOn && s.rowOn)}>
                    <AppTile app={request.app} />
                    <span>
                      <span {...stylex.props(s.rowTop)}>
                        <span {...stylex.props(s.name)}>{request.person}</span>
                        <span {...stylex.props(s.when, isOn && s.whenOn)}>{request.asked}</span>
                      </span>
                      <span {...stylex.props(s.rowWhat)}>
                        {request.what}
                      </span>
                      <br />
                      <span {...stylex.props(s.risk, level === 'clear' && s.clear, level === 'look' && s.look, level === 'blocked' && s.blocked)}>
                        {level === 'clear' ? (
                          <CheckIcon size={13} strokeWidth={2.5} aria-hidden="true" />
                        ) : level === 'look' ? (
                          <TriangleAlertIcon size={13} aria-hidden="true" />
                        ) : (
                          <ShieldAlertIcon size={13} aria-hidden="true" />
                        )}
                        {flagOf(request)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {waiting.length === 0 && (
              <EmptyState
                isCompact
                icon={<Icon icon={InboxIcon} size="lg" />}
                title="Everyone has an answer"
                description="New requests show up here."
              />
            )}
          </ul>
          {clear.length > 1 && (
            <div {...stylex.props(s.bulk)}>
              <Button
                label={\`Approve the \${clear.length} that passed\`}
                width="100%"
                icon={<Icon icon={CheckIcon} size="sm" />}
                onClick={() => answer(clear, 'approved', request => lasts(STOPS[stopOf(request)]))}
              />
            </div>
          )}
        </>
      )}

      {tab === 'active' && (
        <ul {...stylex.props(s.list)}>
          {grants.map(grant => (
            <li key={grant.id} {...stylex.props(s.grant)}>
              <div {...stylex.props(s.grantLine)}>
                <AppTile app={grant.app} />
                <div {...stylex.props(s.grantText)}>
                  <div {...stylex.props(s.rowTop)}>
                    <span {...stylex.props(s.name)}>{grant.person}</span>
                    <span {...stylex.props(s.when, grant.left < 1 && s.look)}>{timeLeft(grant.left)}</span>
                  </div>
                  <div {...stylex.props(s.rowWhat)}>
                    {grant.what}
                  </div>
                </div>
              </div>
              <div {...stylex.props(s.drain)}>
                <span {...stylex.props(s.drainFill, grant.left < 1 && s.drainLow)} style={{width: \`\${(grant.left / grant.total) * 100}%\`}} />
              </div>
              <div {...stylex.props(s.grantEnd)}>
                <Button
                  label="End now"
                  aria-label={\`End \${grant.person}’s access now\`}
                  size="sm"
                  variant="ghost"
                  onClick={() => endGrant(grant)}
                />
                <Button
                  label="Add an hour"
                  aria-label={\`Give \${grant.person} another hour\`}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setGrants(current =>
                      current.map(item => (item.id === grant.id ? {...item, left: item.left + 1, total: Math.max(item.total, item.left + 1)} : item)),
                    )
                  }
                />
              </div>
            </li>
          ))}
          {grants.length === 0 && (
            <EmptyState isCompact icon={<Icon icon={TimerIcon} size="lg" />} title="No one has extra access" />
          )}
        </ul>
      )}

      {tab === 'history' && (
        <ul {...stylex.props(s.list)}>
          {past.map(item => (
            <PastRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );

  const detail =
    open == null ? (
      <EmptyState
        icon={<Icon icon={InboxIcon} size="lg" />}
        title="Nothing is waiting"
        description="Access you approved is under Active."
        actions={<Button label="See active access" onClick={() => setTab('active')} />}
      />
    ) : (
      <div {...stylex.props(s.pane)}>
        <div key={open.id} {...stylex.props(s.scroll)}>
          <div {...stylex.props(s.page)}>
            {isNarrow && (
              <Button
                label="All requests"
                variant="ghost"
                xstyle={s.back}
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={() => setIsReading(false)}
              />
            )}
            <div {...stylex.props(s.who)}>
              <Avatar name={open.person} size={36} />
              <div>
                <div {...stylex.props(s.rowTop)}>
                  <span {...stylex.props(s.name)}>{open.person}</span>
                </div>
                <div {...stylex.props(s.quiet)}>{open.team}</div>
              </div>
            </div>
            <div {...stylex.props(s.askRow)}>
              <AppTile app={open.app} isBig />
              <Heading level={2} xstyle={s.ask}>
                {open.what}
              </Heading>
            </div>
            <p {...stylex.props(s.why)}>{open.why}</p>

            {open.conflict != null && (
              <section {...stylex.props(s.panel, s.clash)}>
                <ClashArt conflict={open.conflict} isFixed={isFixed} />
                <div {...stylex.props(s.clashText)}>
                  <Heading level={3} xstyle={s.h2}>
                    {isFixed ? 'The two jobs are now separate' : 'No one can do both'}
                  </Heading>
                  <p {...stylex.props(s.clashLine)}>
                    {isFixed ? \`\${open.person.split(' ')[0]} stops entering invoices while this access lasts.\` : open.conflict.why}
                  </p>
                  <Button
                    label={isFixed ? 'Give invoice entry back' : 'Pause invoice entry'}
                    size="sm"
                    onClick={() => setFixed(current => (isFixed ? current.filter(id => id !== open.id) : [...current, open.id]))}
                  />
                </div>
              </section>
            )}

            <section {...stylex.props(s.panel)}>
              <Heading level={3} xstyle={s.h2}>
                Access lasts
              </Heading>
              <div {...stylex.props(s.time)}>
                <span {...stylex.props(s.timeBig)}>{lasts(hours)}</span>
                <span {...stylex.props(s.quiet, s.num)}>Ends {endsAt(hours).replace(/^T(?=o)/, 't')}</span>
              </div>
              <div {...stylex.props(s.sliderBox)}>
                {open.limit < STOPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.overZone)}
                    style={{width: \`\${((STOPS.length - 1 - open.limit) / (STOPS.length - 1)) * 100}%\`}}
                  />
                )}
                <Slider
                  label="How long access lasts"
                  isLabelHidden
                  width="100%"
                  min={0}
                  max={STOPS.length - 1}
                  value={stop}
                  valueDisplay="none"
                  formatValue={value => lasts(STOPS[value])}
                  onChange={(value: number) => setStops(current => ({...current, [open.id]: value}))}
                />
              </div>
              <div {...stylex.props(s.ticks)}>
                <span>1 hour</span>
                <span>90 days</span>
              </div>
              {isOver && (
                <div role="status" {...stylex.props(s.over)}>
                  <TriangleAlertIcon size={16} aria-hidden="true" />
                  The limit here is {lasts(STOPS[open.limit])}. Longer needs security to agree.
                </div>
              )}
            </section>

            <div {...stylex.props(s.two)}>
              <section {...stylex.props(s.panel)}>
                <Heading level={3} xstyle={s.h2}>
                  Checks
                </Heading>
                <ul {...stylex.props(s.facts)}>
                  <Fact icon={<CheckGlyph state="pass" />}>{open.manager}, their manager, said yes</Fact>
                  {open.checks.map(check => {
                    const isSolved = isFixed && check.state === 'fail';
                    return (
                      <Fact key={check.text} icon={<CheckGlyph state={isSolved ? 'pass' : check.state} />}>
                        {isSolved ? 'Invoice entry is paused' : check.text}
                      </Fact>
                    );
                  })}
                </ul>
              </section>
              <section {...stylex.props(s.panel)}>
                <Heading level={3} xstyle={s.h2}>
                  What this opens
                </Heading>
                <ul {...stylex.props(s.facts)}>
                  {open.opens.map(text => (
                    <Fact
                      key={text}
                      icon={
                        <span {...stylex.props(s.factIcon, s.pass)}>
                          <CheckIcon size={12} strokeWidth={3} aria-label="Can" />
                        </span>
                      }>
                      {text}
                    </Fact>
                  ))}
                  {open.closed.map(text => (
                    <Fact
                      key={text}
                      isNo
                      icon={
                        <span {...stylex.props(s.factIcon, s.noIcon)}>
                          <XIcon size={12} strokeWidth={2.5} aria-label="Cannot" />
                        </span>
                      }>
                      {text}
                    </Fact>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>

        <div {...stylex.props(s.bar)}>
          <div {...stylex.props(s.barIn)}>
            <div {...stylex.props(s.barNote, s.quiet)}>{risk === 'blocked' ? 'This breaks a rule, so it can’t be approved.' : 'Access turns off by itself.'}</div>
            <div {...stylex.props(s.grow)}>
              <DropdownMenu
                button={{label: 'Deny', width: isNarrow ? '100%' : undefined, size: 'lg'}}
                placement="above"
                items={DENY_REASONS.map(reason => ({
                  label: reason,
                  onClick: () => answer([open], 'denied', () => reason),
                }))}
              />
            </div>
            <div {...stylex.props(s.grow)}>
              <Button
                label={isOver ? 'Send to security' : \`Approve for \${lasts(hours)}\`}
                variant="primary"
                size="lg"
                width={isNarrow ? '100%' : undefined}
                isDisabled={risk === 'blocked'}
                onClick={() =>
                  isOver ? answer([open], 'security', () => \`Asked for \${lasts(hours)}\`) : answer([open], 'approved', () => lasts(hours))
                }
              />
            </div>
          </div>
        </div>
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
                Access requests
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Avatar name="Tom Okonkwo" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={380} padding={0} isScrollable={false} label="Requests">
              {queue}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" isScrollable={false}>
            {isNarrow && !(isReading && tab === 'waiting') ? queue : detail}
          </LayoutContent>
        }
      />
      {toast != null && (
        <div role="status" {...stylex.props(s.toast)}>
          <div {...stylex.props(s.toastIn)}>
            {toast.text}
            <span>
              <Button label="Undo" size="sm" variant="ghost" onClick={undo} />
              <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setToast(null)} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};