var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Legal Request Intake & Triage — the front door to an in-house legal team.
 * Colleagues ask in their own words. Casewright files the request, and a
 * person decides where it goes before the clock runs out.
 *
 * Frame: LayoutHeader (mark, open count, new request) | deadline line across
 * the page, one face per open request | LayoutPanel start 376: the queue in
 * deadline order | LayoutContent: the request, how it was filed, three routes,
 * and a pinned decision bar.
 *
 * Deadlines are worked out, not written down. Each priority carries a promise
 * in working hours, so changing a priority moves the face on the line, the row
 * in the queue, and the time left. Assigning work fills that lawyer’s week.
 *
 * Responsive contract:
 * - >=1000px: line, queue, and request together.
 * - 760 to 999px: the queue narrows to 300.
 * - <760px: the line is dropped, the queue fills the screen, and a request
 *   opens over it with a back button.
 *
 * Container policy: rows and one column of prose. Routes are the only boxes,
 * because one of them has to be chosen.
 *
 * Fixture policy: eight requests at Wednesday 10:20 AM. Time is counted in
 * working minutes from Monday 9:00 AM. No clocks or randomness.
 */

import {Fragment, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftIcon,
  CheckIcon,
  FileTextIcon,
  LandmarkIcon,
  PlusIcon,
  ScrollTextIcon,
  UserRoundIcon,
} from 'lucide-react';

// ============= TIME =============

const DAY = 540;
const NOW = 2 * DAY + 80;
const DAYS = [
  'Mon, Jul 13',
  'Tue, Jul 14',
  'Wed, Jul 15',
  'Thu, Jul 16',
  'Fri, Jul 17',
  'Mon, Jul 20',
  'Tue, Jul 21',
  'Wed, Jul 22',
];

type Priority = 'urgent' | 'high' | 'normal' | 'low';
const PRIORITY: Record<Priority, {label: string; promise: number; words: string}> = {
  urgent: {label: 'Urgent', promise: 240, words: '4 hours'},
  high: {label: 'High', promise: DAY, words: '1 day'},
  normal: {label: 'Normal', promise: 3 * DAY, words: '3 days'},
  low: {label: 'Low', promise: 5 * DAY, words: '5 days'},
};

function clock(at: number): string {
  const day = Math.min(Math.floor(at / DAY), DAYS.length - 1);
  const minutes = 540 + (at - day * DAY);
  const hour = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, '0');
  return \`\${DAYS[day]}, \${((hour + 11) % 12) + 1}:\${rest} \${hour < 12 ? 'AM' : 'PM'}\`;
}
function timeLeft(due: number): string {
  const gap = Math.abs(due - NOW);
  const size =
    gap < 60
      ? \`\${gap}m\`
      : gap < DAY
        ? \`\${Math.floor(gap / 60)}h \${gap % 60 === 0 ? '' : \`\${gap % 60}m\`}\`.trim()
        : \`\${Math.round(gap / DAY)}d\`;
  return due < NOW ? \`\${size} late\` : \`\${size} left\`;
}
const isLate = (due: number) => due < NOW;
const isSoon = (due: number) => due >= NOW && due - NOW < 240;

// ============= FIXTURES =============

type Kind =
  | 'NDA'
  | 'Vendor contract'
  | 'Marketing review'
  | 'Employment'
  | 'Brand'
  | 'Media release'
  | 'General question';
type Route = 'template' | 'person' | 'outside';
type Lawyer = 'bell' | 'whitfield' | 'ito';

const LAWYERS: Record<Lawyer, {name: string; does: string; booked: number}> = {
  bell: {name: 'Marcus Bell', does: 'Vendor and data contracts', booked: 27},
  whitfield: {name: 'Dana Whitfield', does: 'Marketing and brand', booked: 34},
  ito: {name: 'Keiko Ito', does: 'Employment and privacy', booked: 18},
};
const LAWYER_IDS = Object.keys(LAWYERS) as Lawyer[];
const WEEK = 40;

const MATTERS = [
  'Atlas launch',
  'Sales agreements',
  'Series C',
  'People',
  'Brand protection',
  'No matter',
];

interface RouteOption {
  title: string;
  why: string;
  takes: string;
  hours: number;
}
interface Finding {
  name: string;
  value: string;
  note: string;
  isOff: boolean;
}
interface Request {
  id: string;
  title: string;
  who: string;
  team: string;
  received: number;
  ask: string;
  file?: string;
  kind: Kind;
  priority: Priority;
  matter: string;
  matterWhy: string;
  best: Route;
  lawyer: Lawyer;
  routes: Partial<Record<Route, RouteOption>>;
  findings: Finding[];
  outcome?: string;
}

const REQUESTS: Request[] = [
  {
    id: 'fernbrook',
    title: 'Fernbrook order form and data addendum',
    who: 'Tomás Reyes',
    team: 'Product analytics',
    received: 6 * 60,
    ask: 'We want Fernbrook live before the Atlas launch on August 4. They sent an order form and a data addendum, $48,000 for the first year. Can I sign this week?',
    file: 'Fernbrook order form v2.pdf',
    kind: 'Vendor contract',
    priority: 'high',
    matter: 'Atlas launch',
    matterWhy: 'The message names the launch date.',
    best: 'person',
    lawyer: 'bell',
    routes: {
      person: {
        title: 'Give it to a lawyer',
        why: 'Two terms need negotiating, and no template covers them.',
        takes: 'About 3 hours',
        hours: 3,
      },
      template: {
        title: 'Send the vendor rider',
        why: 'The rider fixes the renewal terms but not the missing liability cap.',
        takes: 'Today',
        hours: 0,
      },
      outside: {
        title: 'Send to Marlow & Voss',
        why: 'More than a $48,000 contract calls for.',
        takes: '2 to 3 days',
        hours: 0,
      },
    },
    findings: [
      {
        name: 'Liability',
        value: 'No limit for data incidents',
        note: 'We ask for 2× yearly fees',
        isOff: true,
      },
      {
        name: 'Renewal',
        value: 'Every 12 months, 60 days to cancel',
        note: 'We ask for 90 days',
        isOff: true,
      },
      {name: 'Governing law', value: 'England', note: 'Fine under $100,000', isOff: false},
    ],
  },
  {
    id: 'atlas',
    title: '“3× faster deploys” on the launch page',
    who: 'Joon Bae',
    team: 'Marketing',
    received: 2 * DAY + 30,
    ask: 'The page goes to translation this afternoon. Can we say Atlas gives you 3× faster deploys? The number comes from our own benchmark with 14 beta customers.',
    file: 'Atlas landing page v3.pdf',
    kind: 'Marketing review',
    priority: 'urgent',
    matter: 'Atlas launch',
    matterWhy: 'The page is for Atlas.',
    best: 'person',
    lawyer: 'whitfield',
    routes: {
      person: {
        title: 'Give it to a lawyer',
        why: 'A speed claim needs someone to read the benchmark.',
        takes: 'About 1 hour',
        hours: 1,
      },
      template: {
        title: 'Send the claims checklist',
        why: 'Useful, but it will not answer whether 14 customers is enough.',
        takes: 'Now',
        hours: 0,
      },
    },
    findings: [
      {name: 'Claim', value: '3× faster deploys', note: 'Needs a source on the page', isOff: true},
      {name: 'Sample', value: '14 beta customers', note: 'Say so next to the claim', isOff: true},
    ],
  },
  {
    id: 'northgate',
    title: 'NDA for Northgate Systems',
    who: 'Ines Duarte',
    team: 'Sales',
    received: DAY + 300,
    ask: 'Northgate wants to see the roadmap before they commit. They sent their own NDA. Is it okay to sign, or should they sign ours?',
    file: 'Northgate mutual NDA.docx',
    kind: 'NDA',
    priority: 'high',
    matter: 'Sales agreements',
    matterWhy: 'Northgate is an open deal in Sales.',
    best: 'template',
    lawyer: 'bell',
    routes: {
      template: {
        title: 'Send our standard NDA',
        why: 'It covers the same ground and avoids their two unusual terms.',
        takes: 'Now',
        hours: 0,
      },
      person: {
        title: 'Give it to a lawyer',
        why: 'Only needed if Northgate insists on its own paper.',
        takes: 'About 1 hour',
        hours: 1,
      },
    },
    findings: [
      {name: 'Length', value: '3 years', note: 'We ask for 2 years', isOff: true},
      {name: 'Governing law', value: 'New York', note: 'We ask for Delaware', isOff: true},
      {name: 'Who is bound', value: 'Both sides', note: 'Matches our standard', isOff: false},
    ],
  },
  {
    id: 'skylark',
    title: 'Skylark security addendum',
    who: 'Sam Whitlock',
    team: 'Infrastructure',
    received: 2 * DAY + 10,
    ask: 'Skylark says the addendum is standard and wants it back tomorrow. It mentions liability in the main contract, which I thought was still being negotiated.',
    file: 'Skylark security addendum.docx',
    kind: 'Vendor contract',
    priority: 'high',
    matter: 'Atlas launch',
    matterWhy: 'Skylark hosting is part of the launch.',
    best: 'outside',
    lawyer: 'bell',
    routes: {
      outside: {
        title: 'Send to Marlow & Voss',
        why: 'They are already negotiating the Skylark contract this addendum points to.',
        takes: '1 to 2 days',
        hours: 0,
      },
      person: {
        title: 'Give it to a lawyer',
        why: 'Reviewing it here would split one negotiation in two.',
        takes: 'About 4 hours',
        hours: 4,
      },
    },
    findings: [
      {
        name: 'Liability',
        value: 'Refers to section 9.2 of the main contract',
        note: 'Still being negotiated',
        isOff: true,
      },
      {
        name: 'Audits',
        value: 'Yearly report and penetration test',
        note: 'Matches our standard',
        isOff: false,
      },
    ],
  },
  {
    id: 'berlin',
    title: 'Hiring a contractor in Berlin',
    who: 'Lena Fischer',
    team: 'People',
    received: DAY + 120,
    ask: 'We would like a designer in Berlin on a six month contract, four days a week, with a Kestrel laptop. Do we use the normal contractor agreement?',
    kind: 'Employment',
    priority: 'normal',
    matter: 'People',
    matterWhy: 'It is about hiring.',
    best: 'person',
    lawyer: 'ito',
    routes: {
      person: {
        title: 'Give it to a lawyer',
        why: 'Four days a week for one client can count as employment in Germany.',
        takes: 'About 2 hours',
        hours: 2,
      },
      template: {
        title: 'Send the contractor agreement',
        why: 'It is written for the United States.',
        takes: 'Now',
        hours: 0,
      },
    },
    findings: [
      {
        name: 'Place of work',
        value: 'Germany',
        note: 'Our template does not cover it',
        isOff: true,
      },
      {
        name: 'Schedule',
        value: '4 days a week for 6 months',
        note: 'Looks like employment',
        isOff: true,
      },
    ],
  },
  {
    id: 'tokyo',
    title: 'Is the name Atlas free in Japan?',
    who: 'Ana Sousa',
    team: 'Expansion',
    received: 60,
    ask: 'We may open in Tokyo next spring. Before we print anything, could someone check whether we can use the name Atlas there?',
    kind: 'Brand',
    priority: 'low',
    matter: 'Brand protection',
    matterWhy: 'It asks about a trademark.',
    best: 'outside',
    lawyer: 'whitfield',
    routes: {
      outside: {
        title: 'Send to Marlow & Voss',
        why: 'A search in Japan needs local counsel, which they arrange.',
        takes: '5 to 7 days',
        hours: 0,
      },
      person: {
        title: 'Give it to a lawyer',
        why: 'Dana can run a first search but not clear the name.',
        takes: 'About 2 hours',
        hours: 2,
      },
    },
    findings: [{name: 'Country', value: 'Japan', note: 'We have no filing there', isOff: true}],
  },
  {
    id: 'halbrook',
    title: 'NDA before the Halbrook pitch',
    who: 'Mateo Cruz',
    team: 'Marketing',
    received: 2 * DAY + 65,
    ask: 'Halbrook Media is pitching for the launch campaign next week and they will see unreleased screens. Do they need an NDA first?',
    kind: 'NDA',
    priority: 'normal',
    matter: 'Atlas launch',
    matterWhy: 'The pitch is for the launch campaign.',
    best: 'template',
    lawyer: 'whitfield',
    routes: {
      template: {
        title: 'Send our standard NDA',
        why: 'They have no paper of their own, so ours works as it is.',
        takes: 'Now',
        hours: 0,
      },
      person: {
        title: 'Give it to a lawyer',
        why: 'Nothing here needs one.',
        takes: 'About 1 hour',
        hours: 1,
      },
    },
    findings: [{name: 'Paper', value: 'None sent', note: 'Use ours', isOff: false}],
  },
  {
    id: 'podcast',
    title: 'Release form for podcast guests',
    who: 'Noor Haddad',
    team: 'Communications',
    received: DAY + 420,
    ask: 'We are recording two customers for the podcast on July 28. Is there something they should sign?',
    kind: 'Media release',
    priority: 'low',
    matter: 'No matter',
    matterWhy: 'Nothing open matches this.',
    best: 'template',
    lawyer: 'whitfield',
    routes: {
      template: {
        title: 'Send the media release',
        why: 'Our release covers audio, clips, and quotes.',
        takes: 'Now',
        hours: 0,
      },
      person: {
        title: 'Give it to a lawyer',
        why: 'Nothing here needs one.',
        takes: 'About 1 hour',
        hours: 1,
      },
    },
    findings: [
      {name: 'Use', value: 'Audio and short clips', note: 'Covered by the release', isOff: false},
    ],
  },
];

const dueOf = (request: Request) => request.received + PRIORITY[request.priority].promise;

/** How the form files a new request while it is being typed. */
const RULES: Array<{
  test: RegExp;
  kind: Kind;
  priority: Priority;
  matter: string;
  best: Route;
  lawyer: Lawyer;
  template: string;
}> = [
  {
    test: /hire|hiring|contractor|employee|visa|offer letter/i,
    kind: 'Employment',
    priority: 'normal',
    matter: 'People',
    best: 'person',
    lawyer: 'ito',
    template: 'Send the contractor agreement',
  },
  {
    test: /\\bnda\\b|confidential|non-disclosure/i,
    kind: 'NDA',
    priority: 'normal',
    matter: 'Sales agreements',
    best: 'template',
    lawyer: 'bell',
    template: 'Send our standard NDA',
  },
  {
    test: /vendor|order form|supplier|contract|msa|invoice/i,
    kind: 'Vendor contract',
    priority: 'high',
    matter: 'Atlas launch',
    best: 'person',
    lawyer: 'bell',
    template: 'Send the vendor rider',
  },
  {
    test: /claim|ad\\b|ads\\b|landing|campaign|press/i,
    kind: 'Marketing review',
    priority: 'high',
    matter: 'Atlas launch',
    best: 'person',
    lawyer: 'whitfield',
    template: 'Send the claims checklist',
  },
  {
    test: /trademark|logo|name\\b|brand/i,
    kind: 'Brand',
    priority: 'low',
    matter: 'Brand protection',
    best: 'person',
    lawyer: 'whitfield',
    template: 'Send the brand guide',
  },
];
function fileText(text: string) {
  const rule = RULES.find(item => item.test.test(text));
  const isUrgent = /today|urgent|asap|this afternoon/i.test(text);
  if (!rule) {
    return {
      kind: 'General question' as Kind,
      priority: (isUrgent ? 'urgent' : 'normal') as Priority,
      matter: 'No matter',
      best: 'person' as Route,
      lawyer: 'bell' as Lawyer,
      template: 'Send the help page',
    };
  }
  return {...rule, priority: isUrgent ? ('urgent' as Priority) : rule.priority};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-text-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-icon-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1027)',
  '--color-accent-muted': 'light-dark(rgba(90, 42, 84, 0.09), rgba(221, 179, 214, 0.14))',
  '--color-background-body': 'light-dark(#F6F4F1, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A191C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A191C)',
  '--color-text-secondary': 'light-dark(#625C61, #ADA7AE)',
  '--color-border': 'light-dark(#E5E1DC, #343138)',
  '--color-border-emphasized': 'light-dark(#CFC9C2, #4C4851)',
  '--color-neutral': 'light-dark(rgba(66, 48, 34, 0.085), rgba(238, 228, 238, 0.13))',
  '--color-overlay-hover': 'light-dark(rgba(66, 48, 34, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-overlay-pressed': 'light-dark(rgba(66, 48, 34, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-track': 'light-dark(#DBD5CE, #48444D)',
  '--ri-late': 'light-dark(#B3261E, #FF9F95)',
  '--ri-late-wash': 'light-dark(#FBE3DF, #42201D)',
  '--ri-soon': 'light-dark(#845000, #EFBC6E)',
  '--ri-soon-fill': 'light-dark(#D28A1C, #DDA548)',
  '--ri-ok': 'light-dark(#22683F, #88D5A5)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 30, height: 30, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  late: {color: 'var(--ri-late)', fontWeight: 600},
  soon: {color: 'var(--ri-soon)', fontWeight: 600},

  // ---- deadline line ----
  line: {
    position: 'relative',
    height: 102,
    marginBlockStart: 'var(--spacing-4)',
    marginInline: 'calc(var(--spacing-1) * -1)',
  },
  lateZone: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: 0,
    height: 76,
    width: '12%',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ri-late-wash)',
  },
  dayZone: {
    position: 'absolute',
    insetBlockStart: 0,
    height: 76,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-neutral)',
  },
  dayLabel: {
    position: 'absolute',
    insetBlockStart: 82,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  face: {
    position: 'absolute',
    display: 'inline-flex',
    width: 30,
    height: 30,
    marginInlineStart: -15,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    transitionProperty: 'inset-inline-start, inset-block-start',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  faceOn: {
    boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4.5px var(--color-accent)',
    zIndex: 2,
  },

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%'},
  queueTop: {flexShrink: 0, padding: 'var(--spacing-3)', paddingInline: 'var(--spacing-4)'},
  rows: {
    listStyle: 'none',
    margin: 0,
    paddingBlock: 0,
    paddingInline: 8,
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'thin',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 12,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowTitle: {display: 'block', fontSize: 15, fontWeight: 600, textWrap: 'pretty'},
  rowMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },

  // ---- request ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 760,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: {default: 28, [PHONE]: 16},
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 26, [PHONE]: 22},
    lineHeight: {default: '34px', [PHONE]: '29px'},
    fontWeight: 650,
    letterSpacing: '-0.015em',
    textWrap: 'balance',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
  },
  countdown: {
    flexShrink: 0,
    textAlign: 'end',
    paddingBlockStart: 4,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  asker: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-5)',
  },
  askerName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  bubble: {
    marginBlockStart: 6,
    marginBlockEnd: 0,
    fontSize: 16,
    lineHeight: '25px',
    textWrap: 'pretty',
  },
  file: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 10,
    paddingBlock: 7,
    paddingInline: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-neutral)',
    fontSize: 14,
    lineHeight: '20px',
  },
  section: {marginBlockStart: 32},
  sectionTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-3)',
    fontSize: 17,
    lineHeight: '24px',
    fontWeight: 650,
  },
  filing: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: 'var(--spacing-3)',
  },
  note: {
    margin: 0,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  findings: {margin: 0},
  finding: {
    display: 'grid',
    gridTemplateColumns: {
      default: '132px minmax(0, 1fr) minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-4)',
    paddingBlock: 10,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 15,
    lineHeight: '22px',
  },
  findingName: {color: 'var(--color-text-secondary)'},
  findingValue: {margin: 0, fontWeight: 600},
  findingNote: {margin: 0, color: 'var(--color-text-secondary)'},
  off: {color: 'var(--ri-soon)', fontWeight: 500},

  // ---- routes ----
  routes: {display: 'grid', gap: 'var(--spacing-2)'},
  route: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'start',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 14,
    paddingInline: 16,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':hover': {default: 'var(--color-border-emphasized)', [HOVER]: 'var(--color-accent)'},
    },
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  routeOn: {
    borderColor: 'var(--color-accent)',
    boxShadow: 'inset 0 0 0 1px var(--color-accent)',
    backgroundColor: 'var(--color-accent-muted)',
  },
  routeTitle: {display: 'block', fontSize: 15, lineHeight: '22px', fontWeight: 600},
  routeWhy: {
    display: 'block',
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  routeTakes: {
    fontSize: 14,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  routeIcon: {
    display: 'inline-flex',
    height: 22,
    alignItems: 'center',
    color: 'var(--color-text-accent)',
  },
  people: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(196px, 1fr))',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-1)',
  },
  person: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 10,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  personOn: {
    backgroundColor: 'var(--color-accent-muted)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-accent)',
  },
  personName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  load: {gridColumn: '1 / -1', marginBlockStart: 8},
  loadBar: {
    display: 'flex',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-track)',
  },
  loadFill: {backgroundColor: 'var(--color-text-secondary)'},
  loadAdd: {backgroundColor: 'var(--color-accent)'},
  loadText: {
    display: 'block',
    marginBlockStart: 5,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- decision bar ----
  bar: {
    flexShrink: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  barInner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    maxWidth: 760,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  barNote: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  outcome: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--ri-ok)',
  },
  reply: {
    display: 'grid',
    gap: 'var(--spacing-3)',
    maxWidth: 760,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-4)',
  },
  replyRow: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},

  // ---- form ----
  form: {
    display: 'grid',
    gap: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-4)',
  },
  preview: {
    paddingBlock: 14,
    paddingInline: 16,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-accent-muted)',
    fontSize: 14,
    lineHeight: '21px',
  },
  previewTitle: {display: 'block', fontSize: 15, lineHeight: '22px', fontWeight: 600},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path
        d="M20.6 10.4A7.3 7.3 0 1 0 20.6 19.6"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="15.2" cy="15" r="2" fill="var(--color-on-accent)" />
    </svg>
  );
}

const LATE_SHARE = 12;
const LINE_START = 2 * DAY;
const LINE_END = 7 * DAY;
const LINE_GAP = 0.6;
/** Working minutes to a percentage along the line. Late work sits in its own zone. */
const placeOf = (due: number) =>
  LATE_SHARE +
  LINE_GAP +
  ((due - LINE_START) / (LINE_END - LINE_START)) * (100 - LATE_SHARE - LINE_GAP);

function DeadlineLine({
  requests,
  selected,
  onPick,
}: {
  requests: Request[];
  selected: string | null;
  onPick: (id: string) => void;
}) {
  const late = requests.filter(request => isLate(dueOf(request)));
  const ahead = requests.filter(request => !isLate(dueOf(request)));
  const lanes: number[] = [];
  const spots = new Map<string, {left: number; lane: number}>();
  late.forEach((request, index) =>
    spots.set(request.id, {left: 3 + (index % 3) * 3, lane: Math.floor(index / 3) % 2}),
  );
  ahead.forEach(request => {
    const due = dueOf(request);
    // Keep the whole face inside its own day.
    const day = Math.min(Math.floor(due / DAY), 6);
    const left = Math.min(
      Math.max(placeOf(due), placeOf(day * DAY) + 1.5),
      placeOf((day + 1) * DAY) - 2,
    );
    // Faces closer than 3% of the line drop to the second lane.
    const lane = lanes[0] === undefined || left - lanes[0] >= 3 ? 0 : 1;
    lanes[lane] = left;
    spots.set(request.id, {left, lane});
  });
  return (
    <div role="group" aria-label="Deadlines this week" {...stylex.props(s.line)}>
      <div {...stylex.props(s.lateZone)} />
      <span {...stylex.props(s.dayLabel, late.length > 0 && s.late)} style={{insetInlineStart: 4}}>
        Late
      </span>
      {[2, 3, 4, 5, 6].map(day => {
        const from = placeOf(day * DAY);
        const to = placeOf((day + 1) * DAY);
        return (
          <span key={day}>
            <span
              {...stylex.props(s.dayZone)}
              style={{insetInlineStart: \`\${from}%\`, width: \`calc(\${to - from}% - 6px)\`}}
            />
            <span {...stylex.props(s.dayLabel)} style={{insetInlineStart: \`calc(\${from}% + 4px)\`}}>
              {day === 2 ? 'Today' : day === 3 ? 'Tomorrow' : DAYS[day]}
            </span>
          </span>
        );
      })}
      {requests.map(request => {
        const spot = spots.get(request.id) ?? {left: 0, lane: 0};
        return (
          <button
            key={request.id}
            type="button"
            aria-label={\`\${request.title}, \${timeLeft(dueOf(request))}\`}
            aria-pressed={selected === request.id}
            onClick={() => onPick(request.id)}
            style={{insetInlineStart: \`\${spot.left}%\`, insetBlockStart: spot.lane === 0 ? 6 : 40}}
            {...stylex.props(s.face, selected === request.id && s.faceOn)}>
            <Avatar name={request.who} size={32} style={{width: 30, height: 30}} />
          </button>
        );
      })}
    </div>
  );
}

function Due({request}: {request: Request}) {
  const due = dueOf(request);
  return (
    <span {...stylex.props(isLate(due) && s.late, isSoon(due) && s.soon)}>{timeLeft(due)}</span>
  );
}

const ROUTE_ICON = {template: ScrollTextIcon, person: UserRoundIcon, outside: LandmarkIcon};
const ROUTE_ORDER: Route[] = ['template', 'person', 'outside'];

function actionLabel(route: Route, option: RouteOption, lawyer: Lawyer): string {
  if (route === 'person') return \`Assign to \${LAWYERS[lawyer].name}\`;
  return option.title;
}
function outcomeLabel(route: Route, option: RouteOption, lawyer: Lawyer): string {
  if (route === 'person') return \`Assigned to \${LAWYERS[lawyer].name}\`;
  if (route === 'outside') return 'Sent to Marlow & Voss';
  return \`Sent: \${option.title.replace(/^Send (our |the )?/, '')}\`;
}

// ============= DETAIL =============

interface DetailProps {
  request: Request;
  booked: Record<Lawyer, number>;
  onChange: (patch: Partial<Request>) => void;
  onSettle: (route: Route, lawyer: Lawyer) => void;
  onAsk: () => void;
  onReopen: () => void;
  onBack?: () => void;
}

function Detail({request, booked, onChange, onSettle, onAsk, onReopen, onBack}: DetailProps) {
  const [route, setRoute] = useState<Route>(request.best);
  const [lawyer, setLawyer] = useState<Lawyer>(request.lawyer);
  const [isReplying, setIsReplying] = useState(false);
  const [reply, setReply] = useState('');
  const due = dueOf(request);
  const option = request.routes[route] as RouteOption;
  const first = request.who.split(' ')[0];
  const isOpen = request.outcome === undefined;
  return (
    <div {...stylex.props(s.main)}>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.column)}>
          {onBack && (
            <div style={{marginBlockEnd: 8, marginInlineStart: -10}}>
              <Button
                label="All requests"
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={onBack}
              />
            </div>
          )}
          <div {...stylex.props(s.titleRow)}>
            <h2 {...stylex.props(s.title)}>{request.title}</h2>
            {isOpen && (
              <div {...stylex.props(s.countdown)}>
                <Due request={request} />
              </div>
            )}
          </div>
          <div {...stylex.props(s.asker)}>
            <Avatar name={request.who} size={36} />
            <div>
              <span {...stylex.props(s.askerName)}>{request.who}</span>
              <span {...stylex.props(s.sub)}>
                {request.team}, {clock(request.received)}
              </span>
              <p {...stylex.props(s.bubble)}>{request.ask}</p>
              {request.file && (
                <span {...stylex.props(s.file)}>
                  <Icon icon={FileTextIcon} size="sm" />
                  {request.file}
                </span>
              )}
            </div>
          </div>

          {isOpen && (
            <section {...stylex.props(s.section)}>
              <h3 {...stylex.props(s.sectionTitle)}>Where should it go?</h3>
              <div role="radiogroup" aria-label="Route" {...stylex.props(s.routes)}>
                {ROUTE_ORDER.filter(id => request.routes[id]).map(id => {
                  const item = request.routes[id] as RouteOption;
                  const isOn = route === id;
                  return (
                    <Fragment key={id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isOn}
                        onClick={() => setRoute(id)}
                        {...stylex.props(s.route, isOn && s.routeOn)}>
                        <span {...stylex.props(s.routeIcon)}>
                          <Icon icon={ROUTE_ICON[id]} size="sm" />
                        </span>
                        <span>
                          <span {...stylex.props(s.routeTitle)}>{item.title}</span>
                          <span {...stylex.props(s.routeWhy)}>{item.why}</span>
                        </span>
                        <span {...stylex.props(s.routeTakes)}>{item.takes}</span>
                      </button>
                      {id === 'person' && isOn && (
                        <div role="radiogroup" aria-label="Lawyer" {...stylex.props(s.people)}>
                          {LAWYER_IDS.map(who => {
                            const hours = option.hours;
                            const isTheirs = lawyer === who;
                            return (
                              <button
                                key={who}
                                type="button"
                                role="radio"
                                aria-checked={isTheirs}
                                onClick={() => setLawyer(who)}
                                {...stylex.props(s.person, isTheirs && s.personOn)}>
                                <Avatar name={LAWYERS[who].name} size={24} />
                                <span style={{minWidth: 0}}>
                                  <span {...stylex.props(s.personName)}>{LAWYERS[who].name}</span>
                                  <span {...stylex.props(s.sub)}>{LAWYERS[who].does}</span>
                                </span>
                                <span {...stylex.props(s.load)}>
                                  <span aria-hidden="true" {...stylex.props(s.loadBar)}>
                                    <span
                                      {...stylex.props(s.loadFill)}
                                      style={{width: \`\${(booked[who] / WEEK) * 100}%\`}}
                                    />
                                    {isTheirs && (
                                      <span
                                        {...stylex.props(s.loadAdd)}
                                        style={{width: \`\${(hours / WEEK) * 100}%\`}}
                                      />
                                    )}
                                  </span>
                                  <span {...stylex.props(s.loadText)}>
                                    {WEEK - booked[who] - (isTheirs ? hours : 0)} hours free this
                                    week
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </Fragment>
                  );
                })}
              </div>
            </section>
          )}

          {request.findings.length > 0 && (
            <section {...stylex.props(s.section)}>
              <h3 {...stylex.props(s.sectionTitle)}>
                {request.file ? 'In the document' : 'In the message'}
              </h3>
              <dl {...stylex.props(s.findings)}>
                {request.findings.map(item => (
                  <div key={item.name} {...stylex.props(s.finding)}>
                    <dt {...stylex.props(s.findingName)}>{item.name}</dt>
                    <dd {...stylex.props(s.findingValue)}>{item.value}</dd>
                    <dd {...stylex.props(s.findingNote, item.isOff && s.off)}>{item.note}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>Filed as</h3>
            <div {...stylex.props(s.filing)}>
              <Selector
                label="Type"
                width="100%"
                value={request.kind}
                isDisabled={!isOpen}
                onChange={value => onChange({kind: value as Kind})}
                options={[
                  'NDA',
                  'Vendor contract',
                  'Marketing review',
                  'Employment',
                  'Brand',
                  'Media release',
                  'General question',
                ]}
              />
              <Selector
                label="Priority"
                width="100%"
                value={request.priority}
                isDisabled={!isOpen}
                onChange={value => onChange({priority: value as Priority})}
                options={(Object.keys(PRIORITY) as Priority[]).map(id => ({
                  value: id,
                  label: \`\${PRIORITY[id].label}, \${PRIORITY[id].words}\`,
                }))}
              />
              <Selector
                label="Matter"
                width="100%"
                value={request.matter}
                isDisabled={!isOpen}
                onChange={value => onChange({matter: value, matterWhy: 'You chose this matter.'})}
                options={MATTERS}
              />
            </div>
            <p {...stylex.props(s.note)}>
              {request.matterWhy} An answer {isLate(due) ? 'was' : 'is'} due {clock(due)}.
            </p>
          </section>
        </div>
      </div>
      <div {...stylex.props(s.bar)}>
        {isReplying && isOpen ? (
          <div {...stylex.props(s.reply)}>
            <TextArea
              label={\`Ask \${first} for more\`}
              rows={2}
              hasAutoFocus
              value={reply}
              onChange={setReply}
              placeholder="What do you need to know?"
            />
            <div {...stylex.props(s.replyRow)}>
              <Button label="Cancel" variant="ghost" onClick={() => setIsReplying(false)} />
              <Button
                label="Send and pause the clock"
                variant="primary"
                isDisabled={reply.trim() === ''}
                onClick={onAsk}
              />
            </div>
          </div>
        ) : (
          <div {...stylex.props(s.barInner)}>
            {isOpen ? (
              <>
                <Button
                  label={\`Ask \${first} for more\`}
                  variant="ghost"
                  onClick={() => setIsReplying(true)}
                />
                <Button
                  label={actionLabel(route, option, lawyer)}
                  variant="primary"
                  size="lg"
                  onClick={() => onSettle(route, lawyer)}
                />
              </>
            ) : (
              <>
                <span role="status" {...stylex.props(s.outcome)}>
                  <Icon icon={CheckIcon} size="sm" />
                  {request.outcome}
                </span>
                <Button label="Reopen" onClick={onReopen} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============= NEW REQUEST =============

function NewRequest({onAdd, onClose}: {onAdd: (request: Request) => void; onClose: () => void}) {
  const [who, setWho] = useState('');
  const [ask, setAsk] = useState('');
  const [wasSent, setWasSent] = useState(false);
  const filed = useMemo(() => fileText(ask), [ask]);
  const due = NOW + PRIORITY[filed.priority].promise;
  const submit = () => {
    setWasSent(true);
    if (who.trim() === '' || ask.trim() === '') return;
    const words = ask.trim().split(/\\s+/);
    onAdd({
      id: \`new-\${who.trim().toLowerCase().replace(/\\W+/g, '-')}-\${ask.length}\`,
      title: words.length > 8 ? \`\${words.slice(0, 8).join(' ')}…\` : ask.trim(),
      who: who.trim(),
      team: 'Added by you',
      received: NOW,
      ask: ask.trim(),
      kind: filed.kind,
      priority: filed.priority,
      matter: filed.matter,
      matterWhy:
        filed.matter === 'No matter' ? 'Nothing open matches this.' : 'Suggested from the wording.',
      best: filed.best,
      lawyer: filed.lawyer,
      routes: {
        template: {
          title: filed.template,
          why: 'The closest document we already have.',
          takes: 'Now',
          hours: 0,
        },
        person: {
          title: 'Give it to a lawyer',
          why: \`\${LAWYERS[filed.lawyer].name} handles most requests like this.\`,
          takes: 'About 1 hour',
          hours: 1,
        },
      },
      findings: [],
    });
  };
  return (
    <>
      <DialogHeader title="New request" onOpenChange={onClose} />
      <form
        {...stylex.props(s.form)}
        onSubmit={event => {
          event.preventDefault();
          submit();
        }}>
        <TextInput
          label="Who is asking?"
          width="100%"
          value={who}
          onChange={setWho}
          status={
            wasSent && who.trim() === ''
              ? {type: 'error', message: 'Add a name so we know who to answer.'}
              : undefined
          }
        />
        <TextArea
          label="What do they need?"
          rows={4}
          value={ask}
          onChange={setAsk}
          placeholder="A supplier sent us a contract and wants it back on Friday"
          status={
            wasSent && ask.trim() === ''
              ? {type: 'error', message: 'Add a sentence or two.'}
              : undefined
          }
        />
        {ask.trim().length > 8 && (
          <div aria-live="polite" {...stylex.props(s.preview)}>
            <span {...stylex.props(s.previewTitle)}>
              {filed.kind}, {PRIORITY[filed.priority].label.toLowerCase()} priority
            </span>
            {filed.best === 'template'
              ? 'A template probably covers this.'
              : \`This would go to \${LAWYERS[filed.lawyer].name}.\`}{' '}
            Answer due {clock(due)}.
          </div>
        )}
        <div {...stylex.props(s.replyRow)}>
          <Button label="Cancel" variant="ghost" onClick={onClose} />
          <Button label="Add to queue" variant="primary" type="submit" />
        </div>
      </form>
    </>
  );
}

// ============= PAGE =============

export default function LegalRequestIntake() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isMid = useMediaQuery('(max-width: 999px)');
  const [requests, setRequests] = useState(REQUESTS);
  const [selectedId, setSelectedId] = useState<string | null>('fernbrook');
  const [isReading, setIsReading] = useState(false);
  const [view, setView] = useState('open');
  const [booked, setBooked] = useState<Record<Lawyer, number>>({
    bell: LAWYERS.bell.booked,
    whitfield: LAWYERS.whitfield.booked,
    ito: LAWYERS.ito.booked,
  });
  const [given, setGiven] = useState<Record<string, {lawyer: Lawyer; hours: number}>>({});
  const [isAdding, setIsAdding] = useState(false);

  const byDue = [...requests].sort((a, b) => dueOf(a) - dueOf(b));
  const open = byDue.filter(request => request.outcome === undefined);
  const done = requests.filter(request => request.outcome !== undefined);
  const lateCount = open.filter(request => isLate(dueOf(request))).length;
  const list = view === 'open' ? open : done;
  const selected = requests.find(request => request.id === selectedId) ?? null;

  const update = (id: string, patch: Partial<Request>) =>
    setRequests(items => items.map(item => (item.id === id ? {...item, ...patch} : item)));

  const pick = (id: string) => {
    setSelectedId(id);
    setIsReading(true);
  };
  const next = (id: string) => {
    const at = open.findIndex(request => request.id === id);
    const following = open[at + 1] ?? open[at - 1];
    setSelectedId(following?.id ?? id);
    setIsReading(false);
  };

  const settle = (request: Request, route: Route, lawyer: Lawyer) => {
    const option = request.routes[route] as RouteOption;
    update(request.id, {outcome: outcomeLabel(route, option, lawyer)});
    if (route === 'person') {
      setBooked(map => ({...map, [lawyer]: map[lawyer] + option.hours}));
      setGiven(map => ({...map, [request.id]: {lawyer, hours: option.hours}}));
    }
    next(request.id);
  };

  const reopen = (request: Request) => {
    const work = given[request.id];
    if (work) {
      setBooked(map => ({...map, [work.lawyer]: map[work.lawyer] - work.hours}));
      setGiven(map => {
        const rest = {...map};
        delete rest[request.id];
        return rest;
      });
    }
    update(request.id, {outcome: undefined});
    setView('open');
  };

  let summary: ReactNode = 'Nothing waiting';
  if (open.length > 0) {
    summary = (
      <>
        {open.length} open
        {lateCount > 0 && <span {...stylex.props(s.late)}>, {lateCount} late</span>}
      </>
    );
  }

  const queue = (
    <div {...stylex.props(s.queue)}>
      <div {...stylex.props(s.queueTop)}>
        <SegmentedControl label="Requests" layout="fill" value={view} onChange={setView}>
          <SegmentedControlItem value="open" label={\`Open \${open.length}\`} />
          <SegmentedControlItem value="done" label={\`Done \${done.length}\`} />
        </SegmentedControl>
      </div>
      {list.length === 0 && (
        <EmptyState
          isCompact
          title={view === 'open' ? 'Every request has an owner' : 'Nothing done yet today'}
          description={
            view === 'open'
              ? 'New ones appear here in deadline order.'
              : 'Requests you route will show up here.'
          }
        />
      )}
      <ul {...stylex.props(s.rows)}>
        {list.map(request => (
          <li key={request.id}>
            <button
              type="button"
              aria-current={request.id === selectedId ? 'true' : undefined}
              onClick={() => pick(request.id)}
              {...stylex.props(s.row, !isPhone && request.id === selectedId && s.rowOn)}>
              <Avatar name={request.who} size={32} />
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.rowTitle)}>{request.title}</span>
                <span {...stylex.props(s.rowMeta)}>
                  <span style={{overflow: 'hidden', textOverflow: 'ellipsis'}}>
                    {request.outcome ?? request.kind}
                  </span>
                  {request.outcome === undefined && <Due request={request} />}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const detail = selected && (
    <Detail
      key={\`\${selected.id}-\${selected.outcome ?? 'open'}\`}
      request={selected}
      booked={booked}
      onChange={patch => update(selected.id, patch)}
      onSettle={(route, lawyer) => settle(selected, route, lawyer)}
      onAsk={() => {
        update(selected.id, {outcome: \`Waiting on \${selected.who}\`});
        next(selected.id);
      }}
      onReopen={() => reopen(selected)}
      onBack={isPhone ? () => setIsReading(false) : undefined}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Legal requests
                </Heading>
                <span {...stylex.props(s.sub)}>{summary}</span>
              </div>
              <Button
                label="New request"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsAdding(true)}
              />
            </div>
            {!isPhone && <DeadlineLine requests={open} selected={selectedId} onPick={pick} />}
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel
              hasDivider
              width={isMid ? 300 : 376}
              padding={0}
              isScrollable={false}
              role="navigation"
              label="Queue">
              {queue}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Request" isScrollable={false}>
            {isPhone && !isReading ? queue : detail}
          </LayoutContent>
        }
      />
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} width={520} purpose="form">
        <NewRequest
          onClose={() => setIsAdding(false)}
          onAdd={request => {
            setRequests(items => [...items, request]);
            setIsAdding(false);
            setView('open');
            pick(request.id);
          }}
        />
      </Dialog>
    </div>
  );
}
`;export{e as default};