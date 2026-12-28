var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Admin Users Directory: who holds a seat on an agent platform, how each of
 * them signs in, and who will run out of tokens before the month resets.
 *
 * Frame: LayoutHeader (mark, workspace, invite) | LayoutContent: heading and
 * seat map, saved views, then one 56px row per person | LayoutPanel end 368:
 * the selected person, their limit, access, and recent activity.
 *
 * Counts, the seat map, and the "runs out" dates are computed from the people
 * array, so suspending someone or moving a limit updates all of them. Acting
 * as someone asks for a reason and leaves a banner up until you stop.
 *
 * Responsive contract:
 * - >=1360px: rows and the person panel side by side.
 * - <1360px: choosing a person opens the same panel in a drawer.
 * - <=1100px: rows drop the 14-day chart. <=760px: rows become two lines, the
 *   person over their token bar; role and sign-in move into the panel.
 *
 * Container policy: rows on the page. No cards.
 *
 * Fixture policy: fixed people on July 22, 2026. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {Token} from '@astryxdesign/core/Token';
import {
  BanIcon,
  EyeIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  UserPlusIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Role = 'Owner' | 'Admin' | 'Builder' | 'Viewer';
type SignIn = 'key' | 'app' | 'password';
type Status = 'active' | 'suspended' | 'invited';
type Tint = 'blue' | 'teal' | 'purple' | 'orange' | 'pink' | 'green' | 'cyan' | 'red' | 'yellow';

interface Person {
  id: string;
  name: string;
  email: string;
  tint: Tint;
  role: Role;
  signIn: SignIn;
  /** Set once an admin requires a second factor they have not added yet. */
  isAsked?: boolean;
  status: Status;
  /** Millions of tokens. */
  used: number;
  limit: number;
  /** Agent sessions per day, oldest first. */
  days: number[];
  seen: string;
  groups: string[];
  log: Array<[string, string]>;
}

const TODAY = 22;
const MONTH_DAYS = 31;
const SEATS = 20;
const ROLES: Role[] = ['Owner', 'Admin', 'Builder', 'Viewer'];
const ROLE_NOTE: Record<Role, string> = {
  Owner: 'Billing, people, and everything below',
  Admin: 'People, limits, and shared agents',
  Builder: 'Runs agents and edits shared ones',
  Viewer: 'Reads sessions, starts none',
};
const GROUPS = ['Platform', 'Checkout', 'Data', 'On call', 'Design', 'Contractors', 'Research'];
const SIGN_IN: Record<SignIn, string> = {
  key: 'Security key',
  app: 'Phone app',
  password: 'Password only',
};

const PEOPLE: Person[] = [
  {
    id: 'ines',
    name: 'Ines Okafor',
    email: 'ines@harborline.dev',
    tint: 'teal',
    role: 'Owner',
    signIn: 'key',
    status: 'active',
    used: 11.2,
    limit: 40,
    days: [3, 4, 0, 0, 2, 5, 4, 6, 5, 1, 1, 3, 5, 4],
    seen: 'Now',
    groups: ['Platform', 'On call'],
    log: [
      ['9:41 AM', 'Raised the Checkout group limit to 60M'],
      ['8:12 AM', 'Signed in with a security key'],
      ['Jul 21', 'Invited Bea Lindqvist'],
    ],
  },
  {
    id: 'priya',
    name: 'Priya Raman',
    email: 'priya@harborline.dev',
    tint: 'orange',
    role: 'Builder',
    signIn: 'app',
    status: 'active',
    used: 52.6,
    limit: 60,
    days: [8, 9, 4, 3, 11, 10, 12, 13, 15, 6, 1, 17, 16, 18],
    seen: '4 min ago',
    groups: ['Checkout', 'On call'],
    log: [
      ['9:38 AM', 'Started 6 agents on the refund queue'],
      ['9:05 AM', 'Token use passed 85% of the limit'],
      ['Jul 21', 'Ran a 4 hour migration session, 7.1M tokens'],
      ['Jul 20', 'Approved a write to the orders database'],
    ],
  },
  {
    id: 'tomas',
    name: 'Tomás Herrera',
    email: 'tomas@harborline.dev',
    tint: 'blue',
    role: 'Admin',
    signIn: 'key',
    status: 'active',
    used: 18.9,
    limit: 40,
    days: [5, 6, 1, 0, 4, 7, 6, 5, 6, 2, 1, 5, 7, 6],
    seen: '12 min ago',
    groups: ['Platform'],
    log: [
      ['9:29 AM', 'Rotated the shared GitHub key'],
      ['Jul 21', 'Signed in with a security key'],
    ],
  },
  {
    id: 'wen',
    name: 'Wen Zhao',
    email: 'wen@harborline.dev',
    tint: 'purple',
    role: 'Builder',
    signIn: 'password',
    status: 'active',
    used: 33.4,
    limit: 40,
    days: [6, 7, 2, 1, 8, 6, 9, 9, 10, 3, 1, 11, 9, 10],
    seen: '26 min ago',
    groups: ['Data', 'Research'],
    log: [
      ['9:15 AM', 'Queried the events warehouse, 1.2M tokens'],
      ['Jul 21', 'Signed in with a password from a new laptop'],
      ['Jul 19', 'Dismissed the second factor reminder'],
    ],
  },
  {
    id: 'marcus',
    name: 'Marcus Bell',
    email: 'marcus@harborline.dev',
    tint: 'green',
    role: 'Builder',
    signIn: 'app',
    status: 'active',
    used: 21.7,
    limit: 40,
    days: [4, 5, 0, 1, 6, 5, 4, 7, 6, 2, 1, 6, 8, 5],
    seen: '1 hr ago',
    groups: ['Checkout'],
    log: [
      ['8:40 AM', 'Merged 3 agent pull requests'],
      ['Jul 21', 'Signed in with a phone app'],
    ],
  },
  {
    id: 'saoirse',
    name: 'Saoirse Quinn',
    email: 'saoirse@harborline.dev',
    tint: 'pink',
    role: 'Viewer',
    signIn: 'app',
    status: 'active',
    used: 0.8,
    limit: 10,
    days: [0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1],
    seen: '2 hr ago',
    groups: ['Design'],
    log: [
      ['7:52 AM', 'Read the onboarding agent session'],
      ['Jul 18', 'Signed in with a phone app'],
    ],
  },
  {
    id: 'dmitri',
    name: 'Dmitri Volkov',
    email: 'dmitri@northpine.co',
    tint: 'red',
    role: 'Builder',
    signIn: 'password',
    status: 'active',
    used: 14.1,
    limit: 15,
    days: [2, 3, 1, 2, 5, 4, 3, 4, 6, 5, 1, 7, 6, 8],
    seen: '3 hr ago',
    groups: ['Contractors', 'Checkout'],
    log: [
      ['6:58 AM', 'Opened a session from Tbilisi, a new city'],
      ['Jul 21', 'Token use passed 90% of the limit'],
      ['Jul 14', 'Added to Contractors'],
    ],
  },
  {
    id: 'hana',
    name: 'Hana Sato',
    email: 'hana@harborline.dev',
    tint: 'cyan',
    role: 'Admin',
    signIn: 'key',
    status: 'active',
    used: 9.3,
    limit: 40,
    days: [2, 3, 0, 0, 3, 2, 4, 3, 2, 0, 0, 3, 2, 3],
    seen: 'Yesterday',
    groups: ['On call', 'Platform'],
    log: [
      ['Jul 21', 'Suspended Kofi Mensah'],
      ['Jul 21', 'Signed in with a security key'],
    ],
  },
  {
    id: 'lucia',
    name: 'Lucía Ferreira',
    email: 'lucia@harborline.dev',
    tint: 'yellow',
    role: 'Builder',
    signIn: 'app',
    status: 'active',
    used: 16.5,
    limit: 40,
    days: [3, 2, 1, 0, 4, 3, 5, 4, 3, 1, 1, 4, 3, 4],
    seen: 'Yesterday',
    groups: ['Data'],
    log: [
      ['Jul 21', 'Published the weekly numbers agent'],
      ['Jul 20', 'Signed in with a phone app'],
    ],
  },
  {
    id: 'amara',
    name: 'Amara Nwosu',
    email: 'amara@harborline.dev',
    tint: 'purple',
    role: 'Viewer',
    signIn: 'password',
    status: 'active',
    used: 0.3,
    limit: 10,
    days: [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    seen: 'Yesterday',
    groups: ['Design'],
    log: [
      ['Jul 21', 'Signed in with a password'],
      ['Jul 9', 'Joined from an invite'],
    ],
  },
  {
    id: 'kofi',
    name: 'Kofi Mensah',
    email: 'kofi@harborline.dev',
    tint: 'blue',
    role: 'Builder',
    signIn: 'app',
    status: 'suspended',
    used: 24.8,
    limit: 40,
    days: [6, 7, 2, 1, 6, 8, 7, 9, 7, 3, 0, 0, 0, 0],
    seen: '4 days ago',
    groups: ['Research'],
    log: [
      ['Jul 21', 'Suspended by Hana Sato: on leave until August 10'],
      ['Jul 18', 'Last session ended'],
    ],
  },
  {
    id: 'bea',
    name: 'Bea Lindqvist',
    email: 'bea@harborline.dev',
    tint: 'green',
    role: 'Builder',
    signIn: 'password',
    status: 'invited',
    used: 0,
    limit: 40,
    days: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seen: 'Not yet',
    groups: ['Platform'],
    log: [['Jul 21', 'Invited by Ines Okafor']],
  },
  {
    id: 'omar',
    name: 'Omar Haddad',
    email: 'omar@northpine.co',
    tint: 'orange',
    role: 'Viewer',
    signIn: 'password',
    status: 'invited',
    used: 0,
    limit: 10,
    days: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seen: 'Not yet',
    groups: ['Contractors'],
    log: [['Jul 19', 'Invited by Hana Sato']],
  },
];

// ============= HELPERS =============

type ViewId = 'all' | 'open' | 'limit' | 'suspended' | 'invited';

/** The July day this person hits their limit at the current pace, if they do. */
function runsOutOn(person: Person): number | null {
  if (person.status !== 'active' || person.used <= 0) return null;
  if (person.used >= person.limit) return TODAY;
  const day = Math.ceil((person.limit / person.used) * TODAY);
  return day <= MONTH_DAYS ? day : null;
}

const VIEWS: Array<{
  id: ViewId;
  label: string;
  has: (person: Person) => boolean;
}> = [
  {id: 'all', label: 'Everyone', has: () => true},
  {
    id: 'open',
    label: 'Password only',
    has: person => person.status === 'active' && person.signIn === 'password',
  },
  {
    id: 'limit',
    label: 'Running out',
    has: person => runsOutOn(person) !== null,
  },
  {
    id: 'suspended',
    label: 'Suspended',
    has: person => person.status === 'suspended',
  },
  {
    id: 'invited',
    label: 'Invited',
    has: person => person.status === 'invited',
  },
];

const initials = (name: string) =>
  name
    .split(' ')
    .map(part => part[0])
    .slice(0, 2)
    .join('');
const firstName = (person: Person) => person.name.split(' ')[0];
const millions = (value: number) => (value >= 10 ? \`\${Math.round(value)}M\` : \`\${value}M\`);
const people = (count: number) => (count === 1 ? '1 person' : \`\${count} people\`);

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 760px)';
const SNUG = '@media (min-width: 760.02px) and (max-width: 1100px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0B6B66, #6AD6CC)',
  '--color-text-accent': 'light-dark(#0B6B66, #6AD6CC)',
  '--color-icon-accent': 'light-dark(#0B6B66, #6AD6CC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06302D)',
  '--color-accent-muted': 'light-dark(rgba(11, 107, 102, 0.09), rgba(106, 214, 204, 0.14))',
  '--color-background-body': 'light-dark(#F4F6F6, #0D1212)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141A1A)',
  '--color-background-card': 'light-dark(#FFFFFF, #141A1A)',
  '--color-text-secondary': 'light-dark(#566264, #9FACAD)',
  '--color-border': 'light-dark(#E2E7E7, #273031)',
  '--color-border-emphasized': 'light-dark(#C5CECE, #435051)',
  '--ku-track': 'light-dark(#E4EAEA, #2A3435)',
  '--ku-warn': 'light-dark(#A54A06, #F6B35A)',
  '--ku-warn-soft': 'light-dark(#FDF1E0, #3A2A13)',
  '--ku-bad': 'light-dark(#B42318, #FF968C)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  frame: {flexGrow: 1, minHeight: 0},
  grow: {flexGrow: 1, minWidth: 0},
  acting: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 14,
    rowGap: 4,
    paddingBlock: 8,
    paddingInline: 16,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 550,
  },
  actingStop: {
    paddingInline: 10,
    minHeight: 28,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'currentColor',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-on-accent)',
    },
    outlineOffset: 2,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  main: {
    backgroundColor: 'var(--color-background-surface)',
    minHeight: '100%',
  },
  pad: {
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },

  // ---- heading and seats ----
  story: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 48,
    rowGap: 18,
    paddingBlockStart: {default: 24, [PHONE]: 18},
  },
  storyText: {flexGrow: 1, flexBasis: 320, maxWidth: 540},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  textLink: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    cursor: 'pointer',
    borderRadius: 3,
    textAlign: 'start',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: 2,
  },
  seats: {width: {default: 'auto', [PHONE]: '100%'}},
  seatGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(10, 30px)',
      [PHONE]: 'repeat(10, minmax(0, 1fr))',
    },
    gap: 5,
  },
  seat: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    fontFamily: 'inherit',
    fontSize: 11,
    fontWeight: 650,
    letterSpacing: '0.01em',
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: 2,
    transitionProperty: 'transform',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
    transform: {
      default: 'none',
      ':hover': {default: 'none', [HOVER]: 'translateY(-1px)'},
    },
  },
  seatOn: {
    boxShadow: '0 0 0 1.5px var(--color-background-surface), 0 0 0 3.5px var(--color-accent)',
  },
  seatFree: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
  },
  seatInvited: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
  },
  seatOff: {
    backgroundColor: 'var(--ku-track)',
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
  },
  tint: (bg: string, fg: string) => ({backgroundColor: bg, color: fg}),
  seatNote: {
    margin: 0,
    marginBlockStart: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- views and search ----
  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-3)',
  },
  views: {
    display: 'flex',
    gap: 2,
    marginInlineStart: -10,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    maxWidth: {default: 'none', [PHONE]: 'calc(100% + 26px)'},
    marginInlineEnd: {default: 0, [PHONE]: -16},
    paddingBlock: 2,
    scrollbarWidth: 'none',
  },
  view: {
    display: 'inline-flex',
    alignItems: 'baseline',
    paddingBlock: 6,
    gap: 7,
    minHeight: 32,
    paddingInline: 10,
    flexShrink: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {
        default: 'transparent',
        [HOVER]: 'var(--color-overlay-hover)',
      },
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: -2,
  },
  viewOn: {
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },
  viewCount: {
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  toolsEnd: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    marginInlineStart: {default: 'auto', [PHONE]: 0},
    width: {default: 'auto', [PHONE]: '100%'},
  },
  search: {
    width: {default: 216, [PHONE]: 'auto'},
    flexGrow: {default: 0, [PHONE]: 1},
  },
  bulk: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 32,
    fontSize: 14,
    fontWeight: 600,
  },

  // ---- rows ----
  cols: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 16,
    gridTemplateColumns: {
      default: '20px minmax(190px, 1.5fr) 96px 128px minmax(150px, 1fr) 92px 86px 28px',
      [SNUG]: '20px minmax(180px, 1.4fr) 92px 126px minmax(130px, 1fr) 86px 28px',
      [PHONE]: '20px minmax(0, 1fr) auto 28px',
    },
  },
  head: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    display: {default: 'grid', [PHONE]: 'none'},
    minHeight: 34,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  headTokens: {display: 'flex', justifyContent: 'space-between', gap: 8},
  headTick: {display: 'inline-flex', alignItems: 'center', gap: 6},
  tickKey: {
    width: 2,
    height: 10,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-secondary)',
  },
  list: {listStyle: 'none', margin: 0, padding: 0, paddingBlockEnd: 32},
  row: {
    minHeight: {default: 56, [PHONE]: 78},
    paddingBlock: {default: 0, [PHONE]: 10},
    rowGap: {default: 0, [PHONE]: 8},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {
        default: 'transparent',
        [HOVER]: 'var(--color-overlay-hover)',
      },
    },
    cursor: 'pointer',
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  wideOnly: {display: {default: 'block', [PHONE]: 'none'}},
  chartCell: {display: {default: 'block', [SNUG]: 'none', [PHONE]: 'none'}},
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: 3,
  },
  face: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 34,
    height: 34,
    borderRadius: 9,
    fontSize: 12.5,
    fontWeight: 650,
  },
  faceBig: {width: 48, height: 48, borderRadius: 13, fontSize: 17},
  names: {minWidth: 0},
  name: {
    display: 'block',
    fontSize: 14,
    lineHeight: '19px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  cell: {fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap'},
  quiet: {
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  signIn: {display: 'flex', alignItems: 'center', gap: 7},
  warnText: {color: 'var(--ku-warn)', fontWeight: 600},
  badText: {color: 'var(--ku-bad)', fontWeight: 600},
  quota: {
    gridColumn: {default: 'auto', [PHONE]: '2 / -1'},
    gridRow: {default: 'auto', [PHONE]: 2},
    minWidth: 0,
  },
  quotaText: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    marginBlockEnd: 5,
    fontSize: 12.5,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  bar: {
    position: 'relative',
    display: 'block',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'var(--ku-track)',
  },
  fill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    borderRadius: 3,
    transitionProperty: 'width',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  pace: {
    position: 'absolute',
    insetBlock: -2,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-secondary)',
    boxShadow: '0 0 0 1.5px var(--color-background-surface)',
  },
  spark: {display: 'block', width: 88, height: 26},
  sparkBar: {fill: 'var(--color-border-emphasized)'},
  sparkNow: {fill: 'var(--color-accent)'},

  // ---- the selected person ----
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: 26,
    padding: 'var(--spacing-5)',
  },
  who: {display: 'flex', alignItems: 'center', gap: 13},
  h2: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '26px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
  },
  whoSub: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },
  acts: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 8,
    marginBlockStart: 16,
  },
  h3: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 650},
  big: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    marginBlockStart: 2,
    marginBlockEnd: 10,
    fontSize: 26,
    lineHeight: '34px',
    fontWeight: 650,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigOf: {
    fontSize: 14,
    fontWeight: 400,
    letterSpacing: 0,
    color: 'var(--color-text-secondary)',
  },
  bigBar: {height: 10, borderRadius: 5},
  bigFill: {borderRadius: 5},
  note: {
    margin: 0,
    marginBlockStart: 9,
    marginBlockEnd: 14,
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
  },
  fields: {display: 'flex', flexDirection: 'column'},
  field: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 46,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  fieldName: {color: 'var(--color-text-secondary)'},
  tokens: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 8,
  },
  log: {listStyle: 'none', margin: 0, marginBlockStart: 6, padding: 0},
  logItem: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '58px minmax(0, 1fr)',
    columnGap: 22,
    paddingBlock: 6,
    fontSize: 13,
    lineHeight: '19px',
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 66,
      insetBlockStart: 12,
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: 'var(--color-border-emphasized)',
    },
  },
  logWhen: {
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  drawerTop: {
    display: 'flex',
    justifyContent: 'flex-end',
    padding: '12px 12px 0',
  },

  // ---- dialogs ----
  // The dialog already pads its edges; the header would pad them twice.
  dialogHead: {
    marginInline: 'calc(-1 * var(--spacing-4))',
    marginBlockStart: -8,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    marginBlockStart: 4,
  },
  formNote: {
    margin: 0,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 13.2h16c-.9 4.9-4 8-8 8s-7.1-3.1-8-8Z" fill="var(--color-on-accent)" />
      <path
        d="M13.1 5.8v5.9H8.2c.7-2.8 2.3-4.8 4.9-5.9Z"
        fill="var(--color-on-accent)"
        opacity="0.66"
      />
    </svg>
  );
}

function Face({person, isBig = false}: {person: Person; isBig?: boolean}) {
  const isInvited = person.status === 'invited';
  const isOff = person.status === 'suspended';
  const bg = \`var(--color-background-\${person.tint})\`;
  const fg = \`var(--color-text-\${person.tint})\`;
  return (
    <span
      aria-hidden="true"
      {...stylex.props(
        s.face,
        isBig && s.faceBig,
        s.tint(bg, fg),
        isInvited && s.seatInvited,
        isOff && s.seatOff,
      )}>
      {initials(person.name)}
    </span>
  );
}

/** Key, phone, or an open padlock: how strong this sign-in is, at a glance. */
function SignInGlyph({kind}: {kind: SignIn}) {
  const line = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {kind === 'key' && (
        <>
          <circle cx="5" cy="8" r="2.9" {...line} />
          <path d="M7.9 8H14M12 8v2.4M10 8v1.6" {...line} />
        </>
      )}
      {kind === 'app' && (
        <>
          <rect x="4.2" y="1.8" width="7.6" height="12.4" rx="1.8" {...line} />
          <path d="m6.4 8.2 1.2 1.2 2.2-2.4" {...line} />
        </>
      )}
      {kind === 'password' && (
        <>
          <rect x="3" y="7" width="10" height="7" rx="1.6" {...line} />
          <path d="M5.4 7V4.9a2.6 2.6 0 0 1 5-1" {...line} />
        </>
      )}
    </svg>
  );
}

/** Tokens used against the limit. The tick is how far into July today is. */
function TokenBar({person, isBig = false}: {person: Person; isBig?: boolean}) {
  const share = Math.min(1, person.used / person.limit);
  const day = runsOutOn(person);
  let color = 'var(--color-accent)';
  if (person.status !== 'active') color = 'var(--color-border-emphasized)';
  else if (share >= 1) color = 'var(--ku-bad)';
  else if (day !== null) color = 'var(--ku-warn)';
  return (
    <span aria-hidden="true" {...stylex.props(s.bar, isBig && s.bigBar)}>
      <span
        {...stylex.props(s.fill, isBig && s.bigFill)}
        style={{width: \`\${share * 100}%\`, backgroundColor: color}}
      />
      {person.status === 'active' && (
        <span
          {...stylex.props(s.pace)}
          style={{insetInlineStart: \`\${(TODAY / MONTH_DAYS) * 100}%\`}}
        />
      )}
    </span>
  );
}

function DaysChart({days}: {days: number[]}) {
  const top = 18;
  return (
    <svg
      viewBox="0 0 88 26"
      role="img"
      aria-label={\`\${days.reduce((sum, day) => sum + day, 0)} sessions in 14 days\`}
      {...stylex.props(s.spark)}>
      {days.map((count, i) => {
        const height = count === 0 ? 1.5 : 3 + (count / top) * 22;
        const isNow = i === days.length - 1 && count > 0;
        return (
          <rect
            key={i}
            x={i * 6.3}
            y={26 - height}
            width={4.4}
            height={height}
            rx={1}
            {...stylex.props(s.sparkBar, isNow && s.sparkNow)}
          />
        );
      })}
    </svg>
  );
}

function limitNote(person: Person): string {
  if (person.status === 'invited') return 'Counting starts when they accept the invite.';
  if (person.status === 'suspended') return 'Nothing is counted while they are suspended.';
  if (person.used >= person.limit) return 'Out of tokens. New sessions wait until August 1.';
  const day = runsOutOn(person);
  if (day !== null) return \`At this pace the limit is reached on July \${day}. It resets August 1.\`;
  const end = Math.round((person.used / TODAY) * MONTH_DAYS);
  return \`At this pace they end July at about \${end}M.\`;
}

interface PersonPanelProps {
  person: Person;
  onChange: (patch: Partial<Person>, line: string) => void;
  onActAs: () => void;
  onSuspend: () => void;
}

function PersonPanel({person, onChange, onActAs, onSuspend}: PersonPanelProps) {
  const isActive = person.status === 'active';
  const isInvited = person.status === 'invited';
  const spare = GROUPS.filter(group => !person.groups.includes(group));
  return (
    <div {...stylex.props(s.panel)}>
      <section aria-label="Person">
        <div {...stylex.props(s.who)}>
          <Face person={person} isBig />
          <div {...stylex.props(s.grow)}>
            <h2 {...stylex.props(s.h2)}>{person.name}</h2>
            <p {...stylex.props(s.whoSub)}>{person.email}</p>
          </div>
        </div>
        <div {...stylex.props(s.acts)}>
          {isInvited ? (
            <Button
              label="Send invite again"
              onClick={() => onChange({}, 'Invite sent again by Ines Okafor')}
            />
          ) : (
            <Button
              label={\`Act as \${firstName(person)}\`}
              icon={<Icon icon={EyeIcon} size="sm" />}
              isDisabled={!isActive}
              onClick={onActAs}
            />
          )}
          {person.status === 'suspended' ? (
            <Button
              label="Restore access"
              variant="primary"
              icon={<Icon icon={RotateCcwIcon} size="sm" />}
              onClick={() => onChange({status: 'active'}, 'Access restored by Ines Okafor')}
            />
          ) : (
            <Button
              label={isInvited ? 'Cancel invite' : 'Suspend'}
              icon={<Icon icon={BanIcon} size="sm" />}
              onClick={onSuspend}
            />
          )}
        </div>
      </section>

      <section aria-label="Tokens in July">
        <h3 {...stylex.props(s.h3)}>Tokens in July</h3>
        <div {...stylex.props(s.big)}>
          {person.used}M<span {...stylex.props(s.bigOf)}>of {person.limit}M</span>
        </div>
        <TokenBar person={person} isBig />
        <p {...stylex.props(s.note, runsOutOn(person) !== null && s.warnText)}>
          {limitNote(person)}
        </p>
        <Slider
          label="Monthly limit"
          min={5}
          max={120}
          step={5}
          value={person.limit}
          formatValue={(value: number) => \`\${value}M\`}
          valueDisplay="text"
          onChange={(value: number) => onChange({limit: value}, '')}
          onChangeEnd={(value: number) =>
            onChange({limit: value}, \`Limit set to \${value}M by Ines Okafor\`)
          }
        />
      </section>

      <section aria-label="Access">
        <div {...stylex.props(s.fields)}>
          <div {...stylex.props(s.field)}>
            <span {...stylex.props(s.fieldName)}>Role</span>
            <DropdownMenu
              button={{label: person.role, variant: 'ghost', size: 'sm'}}
              menuWidth={280}
              alignment="end"
              items={ROLES.map(role => ({
                label: role,
                description: ROLE_NOTE[role],
                onClick: () => onChange({role}, \`Role changed to \${role} by Ines Okafor\`),
              }))}
            />
          </div>
          <div {...stylex.props(s.field)}>
            <span {...stylex.props(s.fieldName)}>Signs in with</span>
            {isInvited ? (
              <span {...stylex.props(s.quiet)}>Not set up</span>
            ) : (
              <span
                {...stylex.props(s.signIn, person.signIn === 'password' && isActive && s.warnText)}>
                <SignInGlyph kind={person.signIn} />
                {SIGN_IN[person.signIn]}
              </span>
            )}
          </div>
          {person.signIn === 'password' && isActive && (
            <div {...stylex.props(s.field)}>
              <span {...stylex.props(s.fieldName)}>Second factor</span>
              {person.isAsked ? (
                <span>Required at next sign-in</span>
              ) : (
                <Button
                  label="Require one"
                  size="sm"
                  onClick={() => onChange({isAsked: true}, 'Second factor required by Ines Okafor')}
                />
              )}
            </div>
          )}
        </div>
      </section>

      <section aria-label="Groups">
        <h3 {...stylex.props(s.h3)}>Groups</h3>
        <div {...stylex.props(s.tokens)}>
          {person.groups.map(group => (
            <Token
              key={group}
              label={group}
              onRemove={() =>
                onChange(
                  {groups: person.groups.filter(other => other !== group)},
                  \`Removed from \${group} by Ines Okafor\`,
                )
              }
            />
          ))}
          <DropdownMenu
            button={{
              label: 'Add to a group',
              variant: 'ghost',
              size: 'sm',
              icon: <Icon icon={PlusIcon} size="sm" />,
            }}
            hasChevron={false}
            items={spare.map(group => ({
              label: group,
              onClick: () =>
                onChange({groups: [...person.groups, group]}, \`Added to \${group} by Ines Okafor\`),
            }))}
          />
        </div>
      </section>

      <section aria-label="Recent activity">
        <h3 {...stylex.props(s.h3)}>Recent activity</h3>
        <ol {...stylex.props(s.log)}>
          {person.log.map(([when, what], i) => (
            <li key={\`\${when}-\${what}-\${i}\`} {...stylex.props(s.logItem)}>
              <span {...stylex.props(s.logWhen)}>{when}</span>
              <span>{what}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

interface RowProps {
  person: Person;
  isOn: boolean;
  isChecked: boolean;
  onSelect: () => void;
  onCheck: (isChecked: boolean) => void;
  onActAs: () => void;
  onSuspend: () => void;
  onRestore: () => void;
}

function PersonRow({
  person,
  isOn,
  isChecked,
  onSelect,
  onCheck,
  onActAs,
  onSuspend,
  onRestore,
}: RowProps) {
  const isInvited = person.status === 'invited';
  const isOff = person.status === 'suspended';
  const isOpen = person.signIn === 'password' && person.status === 'active';
  const day = runsOutOn(person);
  const isOut = person.used >= person.limit && !isInvited;
  let right = \`of \${person.limit}M\`;
  if (isOff) right = 'Paused';
  else if (isOut) right = 'Used up';
  else if (day !== null) right = \`Out on Jul \${day}\`;
  return (
    <li
      {...stylex.props(s.cols, s.pad, s.row, isOn && s.rowOn)}
      onClick={event => {
        const target = event.target as HTMLElement;
        if (target.closest('button, input, label, a') === null) onSelect();
      }}>
      <CheckboxInput
        label={\`Select \${person.name}\`}
        isLabelHidden
        size="sm"
        value={isChecked}
        onChange={onCheck}
      />
      <button
        type="button"
        aria-current={isOn ? 'true' : undefined}
        {...stylex.props(s.person)}
        onClick={onSelect}>
        <Face person={person} />
        <span {...stylex.props(s.names)}>
          <span {...stylex.props(s.name, (isOff || isInvited) && s.quiet)}>{person.name}</span>
          <span {...stylex.props(s.sub)}>{person.email}</span>
        </span>
      </button>
      <span {...stylex.props(s.cell, s.wideOnly, isOff && s.quiet)}>{person.role}</span>
      <span {...stylex.props(s.cell, s.wideOnly)}>
        {isInvited ? (
          <span {...stylex.props(s.quiet)}>Invited</span>
        ) : isOff ? (
          <span {...stylex.props(s.badText)}>Suspended</span>
        ) : (
          <span {...stylex.props(s.signIn, isOpen && s.warnText)}>
            <SignInGlyph kind={person.signIn} />
            {SIGN_IN[person.signIn]}
          </span>
        )}
      </span>
      <span {...stylex.props(s.quota)}>
        <span {...stylex.props(s.quotaText)}>
          <span>{isInvited ? 'None used' : millions(person.used)}</span>
          <span
            {...stylex.props(s.quiet, day !== null && s.warnText, isOut && !isOff && s.badText)}>
            {right}
          </span>
        </span>
        <TokenBar person={person} />
      </span>
      <span {...stylex.props(s.chartCell)}>
        <DaysChart days={person.days} />
      </span>
      <span {...stylex.props(s.cell, s.quiet)}>{person.seen}</span>
      <MoreMenu
        label={\`Actions for \${person.name}\`}
        size="sm"
        alignment="end"
        items={[
          {label: 'Open', onClick: onSelect},
          {
            label: \`Act as \${firstName(person)}\`,
            onClick: onActAs,
            isDisabled: person.status !== 'active',
          },
          {type: 'divider'},
          isOff
            ? {label: 'Restore access', onClick: onRestore}
            : {
                label: isInvited ? 'Cancel invite' : 'Suspend',
                variant: 'destructive',
                onClick: onSuspend,
              },
        ]}
      />
    </li>
  );
}

// ============= PAGE =============

export default function AdminUsersDirectoryTemplate() {
  const isWide = useMediaQuery('(min-width: 1360px)');
  const toast = useToast();
  const [list, setList] = useState(PEOPLE);
  const [selected, setSelected] = useState('priya');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [view, setView] = useState<ViewId>('all');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<string>('any');
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [suspending, setSuspending] = useState<string[] | null>(null);
  const [actingFor, setActingFor] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const [actingAs, setActingAs] = useState<{
    id: string;
    reason: string;
  } | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<string>('Builder');
  const [inviteError, setInviteError] = useState('');

  const byId = (id: string) => list.find(person => person.id === id);
  const current = byId(selected) ?? list[0];
  const activeView = VIEWS.find(item => item.id === view) ?? VIEWS[0];
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\\s+/).filter(Boolean);
    return list.filter(person => {
      const text = [person.name, person.email, person.role, ...person.groups]
        .join(' ')
        .toLowerCase();
      return (
        activeView.has(person) &&
        (role === 'any' || person.role === role) &&
        words.every(word => text.includes(word))
      );
    });
  }, [list, query, role, activeView]);

  const open = list.filter(VIEWS[1].has).length;
  const soon = list
    .filter(VIEWS[2].has)
    .sort((a, b) => (runsOutOn(a) ?? 99) - (runsOutOn(b) ?? 99));
  const free = Math.max(0, SEATS - list.length);

  const patch = (ids: string[], change: Partial<Person>, line: string) =>
    setList(prev =>
      prev.map(person =>
        ids.includes(person.id)
          ? {
              ...person,
              ...change,
              log: line === '' ? person.log : [['Just now', line], ...person.log],
            }
          : person,
      ),
    );
  const select = (id: string) => {
    setSelected(id);
    if (!isWide) setIsDrawerOpen(true);
  };
  const check = (id: string, isChecked: boolean) =>
    setChecked(prev => {
      const next = new Set(prev);
      if (isChecked) next.add(id);
      else next.delete(id);
      return next;
    });
  const suspend = (ids: string[]) => {
    const invited = ids.filter(id => byId(id)?.status === 'invited');
    const members = ids.filter(id => !invited.includes(id));
    if (members.length > 0) {
      patch(members, {status: 'suspended'}, 'Suspended by Ines Okafor');
    }
    if (invited.length > 0) {
      setList(prev => prev.filter(person => !invited.includes(person.id)));
      if (invited.includes(selected)) setSelected('ines');
      setIsDrawerOpen(false);
    }
    setSuspending(null);
    setChecked(new Set());
    const one = byId(ids[0]);
    const who = ids.length === 1 && one ? one.name : people(ids.length);
    toast({
      body: members.length > 0 ? \`\${who} suspended\` : \`Invite for \${who} canceled\`,
    });
  };
  const restore = (id: string) => {
    patch([id], {status: 'active'}, 'Access restored by Ines Okafor');
    toast({body: \`\${byId(id)?.name} can sign in again\`});
  };
  const startActing = () => {
    if (actingFor === null) return;
    if (reason.trim().length < 6) {
      setIsReasonMissing(true);
      return;
    }
    patch([actingFor], {}, \`Ines Okafor acted as them: \${reason.trim()}\`);
    setActingAs({id: actingFor, reason: reason.trim()});
    setActingFor(null);
    setIsDrawerOpen(false);
  };
  const askToAct = (id: string) => {
    setReason('');
    setIsReasonMissing(false);
    setActingFor(id);
  };
  const invite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/.test(email)) {
      setInviteError('Enter a full email address, like sam@harborline.dev');
      return;
    }
    if (list.some(person => person.email === email)) {
      setInviteError('That person already has a seat');
      return;
    }
    const words = email.split('@')[0].split(/[._-]+/);
    const name = words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    const id = \`new-\${email}\`;
    setList(prev => [
      ...prev,
      {
        id,
        name,
        email,
        tint: 'cyan',
        role: inviteRole as Role,
        signIn: 'password',
        status: 'invited',
        used: 0,
        limit: inviteRole === 'Viewer' ? 10 : 40,
        days: Array.from({length: 14}, () => 0),
        seen: 'Not yet',
        groups: [],
        log: [['Just now', 'Invited by Ines Okafor']],
      },
    ]);
    setIsInviting(false);
    setInviteEmail('');
    setInviteError('');
    setView('invited');
    setSelected(id);
    toast({body: \`Invite sent to \${email}\`});
  };

  const checkedRows = rows.filter(person => checked.has(person.id));
  const actingPerson = actingAs ? byId(actingAs.id) : undefined;
  const askingPerson = actingFor ? byId(actingFor) : undefined;
  const suspendTarget = suspending?.length === 1 ? byId(suspending[0]) : undefined;
  const isCancel = suspendTarget?.status === 'invited';
  const allChecked = rows.length > 0 && checkedRows.length === rows.length;

  const panel = (
    <PersonPanel
      key={current.id}
      person={current}
      onChange={(change, line) => patch([current.id], change, line)}
      onActAs={() => askToAct(current.id)}
      onSuspend={() => setSuspending([current.id])}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      {actingPerson && (
        <div role="status" {...stylex.props(s.acting)}>
          <span>
            You are seeing Keel as {actingPerson.name}. Everything you do is logged under your name.
          </span>
          <button
            type="button"
            {...stylex.props(s.actingStop)}
            onClick={() => {
              setActingAs(null);
              toast({body: 'You are back to your own account'});
            }}>
            Stop
          </button>
        </div>
      )}
      <div {...stylex.props(s.frame)}>
        <Layout
          height="fill"
          header={
            <LayoutHeader hasDivider>
              <div {...stylex.props(s.header)}>
                <Mark />
                <div {...stylex.props(s.grow)}>
                  <Heading level={4} accessibilityLevel={2} maxLines={1}>
                    Keel
                  </Heading>
                </div>
                <Button
                  label="Invite someone"
                  variant="primary"
                  icon={<Icon icon={UserPlusIcon} size="sm" />}
                  isDisabled={free === 0}
                  onClick={() => setIsInviting(true)}
                />
              </div>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={0} role="main" label="Users">
              <div {...stylex.props(s.main)}>
                <div {...stylex.props(s.pad)}>
                  <div {...stylex.props(s.story)}>
                    <div {...stylex.props(s.storyText)}>
                      <h1 {...stylex.props(s.h1)}>Users</h1>
                      <p {...stylex.props(s.lead)}>
                        {soon.length > 0 ? (
                          <>
                            <button
                              type="button"
                              {...stylex.props(s.textLink)}
                              onClick={() => setView('limit')}>
                              {people(soon.length)}
                            </button>{' '}
                            will run out of tokens before August 1, starting with{' '}
                            {firstName(soon[0])} on July&nbsp;
                            {runsOutOn(soon[0])}.{' '}
                          </>
                        ) : (
                          'Everyone has enough tokens to reach August 1. '
                        )}
                        {open > 0 ? (
                          <>
                            <button
                              type="button"
                              {...stylex.props(s.textLink)}
                              onClick={() => setView('open')}>
                              {people(open)}
                            </button>{' '}
                            can sign in with just a password.
                          </>
                        ) : (
                          'Everyone signs in with a second factor.'
                        )}
                      </p>
                    </div>
                    <section aria-label="Seats" {...stylex.props(s.seats)}>
                      <div {...stylex.props(s.seatGrid)}>
                        {list.map(person => {
                          const isOn = isWide && person.id === current.id;
                          const bg = \`var(--color-background-\${person.tint})\`;
                          const fg = \`var(--color-text-\${person.tint})\`;
                          return (
                            <button
                              key={person.id}
                              type="button"
                              aria-label={\`\${person.name}, \${person.status}\`}
                              {...stylex.props(
                                s.seat,
                                s.tint(bg, fg),
                                person.status === 'invited' && s.seatInvited,
                                person.status === 'suspended' && s.seatOff,
                                isOn && s.seatOn,
                              )}
                              onClick={() => select(person.id)}>
                              {initials(person.name)}
                            </button>
                          );
                        })}
                        {Array.from({length: free}, (_, i) => (
                          <button
                            key={\`free-\${i}\`}
                            type="button"
                            aria-label="Free seat, invite someone"
                            {...stylex.props(s.seat, s.seatFree)}
                            onClick={() => setIsInviting(true)}>
                            <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                              <path
                                d="M5 1.5v7M1.5 5h7"
                                stroke="currentColor"
                                strokeWidth="1.2"
                                strokeLinecap="round"
                              />
                            </svg>
                          </button>
                        ))}
                      </div>
                      <p {...stylex.props(s.seatNote)}>
                        {list.length} of {SEATS} seats taken, {free} free
                      </p>
                    </section>
                  </div>
                  <div {...stylex.props(s.tools)}>
                    {checkedRows.length > 0 ? (
                      <div {...stylex.props(s.bulk)}>
                        <span {...stylex.props(s.grow)}>{people(checkedRows.length)} selected</span>
                        <DropdownMenu
                          button={{label: 'Change role', size: 'sm'}}
                          items={ROLES.slice(1).map(next => ({
                            label: next,
                            onClick: () => {
                              patch(
                                checkedRows.map(person => person.id),
                                {role: next},
                                \`Role changed to \${next} by Ines Okafor\`,
                              );
                              toast({
                                body: \`\${people(checkedRows.length)} moved to \${next}\`,
                              });
                              setChecked(new Set());
                            },
                          }))}
                        />
                        <Button
                          label="Suspend"
                          size="sm"
                          icon={<Icon icon={BanIcon} size="sm" />}
                          onClick={() => setSuspending(checkedRows.map(person => person.id))}
                        />
                        <Button
                          label="Clear"
                          size="sm"
                          variant="ghost"
                          onClick={() => setChecked(new Set())}
                        />
                      </div>
                    ) : (
                      <>
                        <div role="group" aria-label="Views" {...stylex.props(s.views)}>
                          {VIEWS.map(item => (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={view === item.id}
                              {...stylex.props(s.view, view === item.id && s.viewOn)}
                              onClick={() => setView(item.id)}>
                              {item.label}
                              <span {...stylex.props(s.viewCount)}>
                                {list.filter(item.has).length}
                              </span>
                            </button>
                          ))}
                        </div>
                        <div {...stylex.props(s.toolsEnd)}>
                          <div {...stylex.props(s.search)}>
                            <TextInput
                              label="Find a person"
                              isLabelHidden
                              width="100%"
                              placeholder="Find a person"
                              startIcon={SearchIcon}
                              hasClear
                              value={query}
                              onChange={setQuery}
                            />
                          </div>
                          <Selector
                            label="Role"
                            isLabelHidden
                            width={122}
                            value={role}
                            onChange={setRole}
                            options={[
                              {value: 'any', label: 'Any role'},
                              ...ROLES.map(item => ({
                                value: item,
                                label: item,
                              })),
                            ]}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div {...stylex.props(s.cols, s.pad, s.head)}>
                  <CheckboxInput
                    label="Select everyone shown"
                    isLabelHidden
                    size="sm"
                    value={allChecked ? true : checkedRows.length > 0 ? 'indeterminate' : false}
                    onChange={isOn =>
                      setChecked(isOn ? new Set(rows.map(person => person.id)) : new Set())
                    }
                  />
                  <span>Person</span>
                  <span>Role</span>
                  <span>Signs in with</span>
                  <span {...stylex.props(s.headTokens)}>
                    Tokens in July
                    <span {...stylex.props(s.headTick)}>
                      <span aria-hidden="true" {...stylex.props(s.tickKey)} />
                      Today
                    </span>
                  </span>
                  <span {...stylex.props(s.chartCell)}>Last 14 days</span>
                  <span>Last seen</span>
                  <span />
                </div>
                {rows.length === 0 ? (
                  <EmptyState
                    title="No one matches"
                    description="Try part of a name, an email, or a group."
                    actions={
                      <Button
                        label="Show everyone"
                        onClick={() => {
                          setQuery('');
                          setRole('any');
                          setView('all');
                        }}
                      />
                    }
                  />
                ) : (
                  <ul aria-label="People" {...stylex.props(s.list)}>
                    {rows.map(person => (
                      <PersonRow
                        key={person.id}
                        person={person}
                        isOn={person.id === current.id && isWide}
                        isChecked={checked.has(person.id)}
                        onSelect={() => select(person.id)}
                        onCheck={isChecked => check(person.id, isChecked)}
                        onActAs={() => askToAct(person.id)}
                        onSuspend={() => setSuspending([person.id])}
                        onRestore={() => restore(person.id)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </LayoutContent>
          }
          end={
            isWide ? (
              <LayoutPanel
                hasDivider
                width={368}
                padding={0}
                role="complementary"
                label="Selected person">
                {panel}
              </LayoutPanel>
            ) : undefined
          }
        />
      </div>
      {!isWide && (
        <Drawer
          isOpen={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          label="Selected person"
          width={400}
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
          {panel}
        </Drawer>
      )}
      <AlertDialog
        isOpen={suspending !== null}
        onOpenChange={isOpen => {
          if (!isOpen) setSuspending(null);
        }}
        title={
          isCancel
            ? \`Cancel the invite for \${suspendTarget?.name}?\`
            : \`Suspend \${suspendTarget ? suspendTarget.name : people(suspending?.length ?? 0)}?\`
        }
        description={
          isCancel
            ? 'The link in their email stops working and the seat is free again.'
            : 'Their running agents stop and they are signed out everywhere. Sessions and files are kept, and you can restore access at any time.'
        }
        cancelLabel={isCancel ? 'Keep invite' : 'Cancel'}
        actionLabel={isCancel ? 'Cancel invite' : 'Suspend'}
        actionVariant="destructive"
        onAction={() => suspending && suspend(suspending)}
      />
      <Dialog
        isOpen={askingPerson !== undefined}
        onOpenChange={isOpen => {
          if (!isOpen) setActingFor(null);
        }}
        purpose="form"
        width={440}>
        <DialogHeader
          xstyle={s.dialogHead}
          title={\`Act as \${askingPerson?.name ?? ''}\`}
          onOpenChange={() => setActingFor(null)}
        />
        <div {...stylex.props(s.form)}>
          <p {...stylex.props(s.formNote)}>
            You will see their sessions and settings as they do. They get an email with your name
            and this reason.
          </p>
          <TextInput
            label="Reason"
            width="100%"
            placeholder="Refund agent is stuck for them"
            hasAutoFocus
            value={reason}
            status={
              isReasonMissing
                ? {type: 'error', message: 'Say what you are looking into'}
                : undefined
            }
            onChange={value => {
              setReason(value);
              setIsReasonMissing(false);
            }}
            onEnter={startActing}
          />
          <div {...stylex.props(s.formEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setActingFor(null)} />
            <Button label="Start" variant="primary" onClick={startActing} />
          </div>
        </div>
      </Dialog>
      <Dialog isOpen={isInviting} onOpenChange={setIsInviting} purpose="form" width={440}>
        <DialogHeader
          xstyle={s.dialogHead}
          title="Invite someone"
          subtitle={\`\${free} seats are free\`}
          onOpenChange={setIsInviting}
        />
        <div {...stylex.props(s.form)}>
          <TextInput
            label="Email"
            type="email"
            width="100%"
            hasAutoFocus
            value={inviteEmail}
            status={inviteError ? {type: 'error', message: inviteError} : undefined}
            onChange={value => {
              setInviteEmail(value);
              setInviteError('');
            }}
            onEnter={invite}
          />
          <Selector
            label="Role"
            width="100%"
            value={inviteRole}
            onChange={setInviteRole}
            options={ROLES.slice(1).map(item => ({
              value: item,
              label: item,
            }))}
          />
          <p {...stylex.props(s.formNote)}>{ROLE_NOTE[inviteRole as Role]}.</p>
          <div {...stylex.props(s.formEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsInviting(false)} />
            <Button label="Send invite" variant="primary" onClick={invite} />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};