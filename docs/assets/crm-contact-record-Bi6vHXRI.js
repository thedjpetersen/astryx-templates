var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * CRM Contact Record: one person, and how well we know them.
 *
 * Frame: LayoutHeader (where you are, star) | start 316: who they are, how warm
 * things are, their details | center: the open deal's stages, a composer and
 * everything that has happened | end 332: deals, to do, who else we know there.
 *
 * Every touch you log grows this week's bar and moves the word above it. Moving
 * a deal writes a line in the history. Finishing a to-do does too.
 *
 * Responsive contract:
 * - >1180px: three columns, each scrolls on its own.
 * - 761-1180px: the end column folds into the start one.
 * - <=760px: one column, switched between Activity, Deals and Details.
 *
 * Container policy: the composer and the open deal are cards. The rest is rows.
 *
 * Color policy: tokens, ink for the brand, coral for warmth, four small inks for
 * the kinds of touch.
 *
 * Fixture policy: fixed text and dates. "Today" is Tuesday, June 30.
 */

import {useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {ChevronRightIcon, ListChecksIcon, MailIcon, PencilIcon, PhoneIcon, StarIcon, StickyNoteIcon, UsersIcon} from 'lucide-react';

// ============= FIXTURES =============

type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

const PEOPLE = {
  elena: {name: 'Elena Marsh', src: portrait('#FFD8C9', '#E9B893', '#5B2E1C', '#23406B', 'long')},
  maya: {name: 'Maya Chen', src: portrait('#D5E3FF', '#F0C9A4', '#17181C', '#2F55D4', 'bob')},
  tom: {name: 'Tom Brennan', src: portrait('#DDE9D2', '#F2CDB0', '#B5622B', '#3C6B2F', 'short')},
  omar: {name: 'Omar Haddad', src: portrait('#D2EEF0', '#C08A62', '#1B1512', '#0F7480', 'curly')},
  ravi: {name: 'Ravi Menon', src: portrait('#FBE7B2', '#A66B42', '#16110F', '#A86A00', 'short')},
  greta: {name: 'Greta Olsen', src: portrait('#E9DFFB', '#F6D5BE', '#D9A94A', '#6B3FC4', 'bun')},
  sam: {name: 'Sam Whitlock', src: portrait('#F9D6E4', '#E6B48E', '#6E6A66', '#8C2F55', 'short')},
};
type PersonId = keyof typeof PEOPLE;

type Kind = 'email' | 'call' | 'meeting' | 'note';

const KINDS: {id: Kind; name: string; icon: typeof MailIcon}[] = [
  {id: 'email', name: 'Emails', icon: MailIcon},
  {id: 'call', name: 'Calls', icon: PhoneIcon},
  {id: 'meeting', name: 'Meetings', icon: UsersIcon},
  {id: 'note', name: 'Notes', icon: StickyNoteIcon},
];

interface Entry {
  id: string;
  /** "line" is something that happened on its own, like a stage change. */
  kind: Kind | 'line';
  who: PersonId;
  day: string;
  time?: string;
  title: string;
  body?: string;
  /** Calls: how long, and how much of a recorded one she did the talking. */
  minutes?: number;
  herShare?: number;
  /** Meetings: who else came. */
  others?: PersonId[];
}

const ENTRIES: Entry[] = [
  {id: 'e1', kind: 'email', who: 'elena', day: 'Today', time: '9:12 AM', title: 'Re: Dock hours for Tacoma', body: 'Our lawyers are fine with the new terms. The one thing left is weekend support. If you can put a phone number in the contract, I can sign this week.\\n\\nTacoma opens at 5, by the way, so the first trucks are gone before your team is awake.'},
  {id: 'e2', kind: 'line', who: 'maya', day: 'Yesterday', time: '4:40 PM', title: 'moved Northwind rollout to Legal'},
  {id: 'e3', kind: 'call', who: 'maya', day: 'Friday', time: '11:00 AM', title: 'Walked through the price with Elena', body: 'She likes paying per dock, not per truck. Finance wants one bill for all nine sites.', minutes: 26, herShare: 0.62},
  {id: 'e4', kind: 'note', who: 'tom', day: 'Jun 24', time: '2:15 PM', title: 'Ravi is the one to win over', body: 'He built the tool they use today and worries about losing his reports. Show him the export.'},
  {id: 'e5', kind: 'meeting', who: 'maya', day: 'Jun 18', time: '10:00 AM', title: 'Tacoma site visit', body: 'Watched the morning rush. Trucks wait 40 minutes for a door because the yard list is on paper.', minutes: 120, others: ['elena', 'ravi', 'tom']},
  {id: 'e6', kind: 'email', who: 'maya', day: 'Jun 16', time: '3:30 PM', title: 'What the first month looks like', body: 'Week one is Tacoma only. We bring two people, and your crew keeps the paper list until they stop looking at it.'},
  {id: 'e7', kind: 'call', who: 'elena', day: 'Jun 9', time: '8:45 AM', title: 'Elena called about the pilot', body: 'Wait times in Tacoma are down by a third. She wants to show her boss before the quarter ends.', minutes: 14, herShare: 0.74},
  {id: 'e8', kind: 'line', who: 'maya', day: 'May 28', time: '1:05 PM', title: 'moved Northwind rollout to Proposal'},
  {id: 'e9', kind: 'meeting', who: 'maya', day: 'May 12', time: '11:30 AM', title: 'First demo', body: 'Forty minutes on the yard map. She asked who else in cold storage uses it.', minutes: 45, others: ['elena', 'greta']},
];

/** Touches a week for half a year, oldest first: ours, then hers. */
const WEEKS: [number, number][] = [
  [0, 0], [0, 0], [1, 0], [0, 0], [1, 0], [0, 0], [1, 1], [0, 0], [0, 0], [1, 0], [1, 1], [0, 0], [1, 1],
  [2, 1], [1, 0], [1, 1], [2, 1], [2, 2], [1, 1], [2, 2], [3, 1], [2, 3], [3, 3], [2, 2], [3, 3], [1, 2],
];

const STAGES = ['Met', 'Trial', 'Proposal', 'Legal', 'Won'];

interface Deal {
  id: string;
  name: string;
  amount: number;
  closes: string;
  stage: number;
  /** Days spent in each stage so far. */
  days: number[];
}

const DEALS: Deal[] = [
  {id: 'd1', name: 'Northwind rollout', amount: 184000, closes: 'Closes July 10', stage: 3, days: [16, 21, 32, 1, 0]},
  {id: 'd2', name: 'Cold storage add-on', amount: 42000, closes: 'Closes in September', stage: 0, days: [12, 0, 0, 0, 0]},
];

interface Todo {
  id: string;
  title: string;
  due: string;
  isLate: boolean;
  isDone: boolean;
}

const TODOS: Todo[] = [
  {id: 't1', title: 'Add the weekend number to the contract', due: 'Today', isLate: false, isDone: false},
  {id: 't2', title: 'Send Ravi the export sample', due: 'Was due Friday', isLate: true, isDone: false},
  {id: 't3', title: 'Book the Spokane visit', due: 'July 8', isLate: false, isDone: false},
];

const COWORKERS: {id: PersonId; role: string; weeks: number[]}[] = [
  {id: 'ravi', role: 'Head of IT', weeks: [0, 0, 1, 0, 1, 1, 0, 1]},
  {id: 'greta', role: 'Finance director', weeks: [0, 1, 0, 0, 2, 1, 2, 3]},
  {id: 'sam', role: 'Tacoma yard lead', weeks: [0, 0, 0, 2, 3, 2, 1, 0]},
];

interface Field {
  id: string;
  name: string;
  value: string;
  options?: string[];
}

const FIELDS: Field[] = [
  {id: 'email', name: 'Email', value: 'elena@northwind.test'},
  {id: 'phone', name: 'Phone', value: '(253) 555-0148'},
  {id: 'title', name: 'Title', value: 'VP of Operations'},
  {id: 'city', name: 'City', value: 'Tacoma, WA'},
  {id: 'size', name: 'Staff', value: '1,000 to 5,000', options: ['Under 100', '100 to 1,000', '1,000 to 5,000', 'Over 5,000']},
  {id: 'source', name: 'Met at', value: 'Ports West, booth 14'},
  {id: 'owner', name: 'Owner', value: 'Maya Chen', options: ['Maya Chen', 'Tom Brennan', 'Omar Haddad']},
];

function money(amount: number): string {
  return \`$\${amount.toLocaleString('en-US')}\`;
}

/** Recent weeks count for more, and an answer counts for more than an attempt. */
function warmthOf(weeks: [number, number][]): number {
  const score = weeks.reduce((total, [ours, hers], i) => total + (ours + hers * 1.6) * 0.82 ** (weeks.length - 1 - i), 0);
  return Math.min(1, score / 34);
}
function warmthWord(warmth: number): string {
  if (warmth >= 0.85) return 'Very strong';
  if (warmth >= 0.6) return 'Strong';
  return warmth >= 0.3 ? 'Growing' : 'New';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1D1E24, #F0F0F3)',
  '--color-text-accent': 'light-dark(#1D1E24, #F0F0F3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16171B)',
  '--color-background-body': 'light-dark(#FFFFFF, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131417)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1C21)',
  '--color-background-popover': 'light-dark(#FFFFFF, #24262C)',
  '--color-text-primary': 'light-dark(#1D1E24, #ECECEF)',
  '--color-text-secondary': 'light-dark(#62656F, #A2A5B0)',
  '--color-border': 'light-dark(#E6E6EA, #2B2D34)',
  '--crm-warm': 'light-dark(#DE4F2B, #FF8259)',
  '--crm-warm-soft': 'light-dark(#F5BBA6, #83412C)',
  '--crm-side': 'light-dark(#FAFAFA, #17181C)',
  '--crm-track': 'light-dark(#ECECEF, #2B2D34)',
  '--crm-email': 'light-dark(#2A5FD0, #82AEFF)',
  '--crm-call': 'light-dark(#1C7A4C, #5CCB93)',
  '--crm-meeting': 'light-dark(#7A42B8, #C49BF5)',
  '--crm-note': 'light-dark(#9A6500, #EDB54A)',
  '--crm-late': 'light-dark(#C5322A, #FF8A80)',
} as CSSProperties;

const KIND_INK: Record<Kind, string> = {email: 'var(--crm-email)', call: 'var(--crm-call)', meeting: 'var(--crm-meeting)', note: 'var(--crm-note)'};

const NARROW = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 760px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  soft: {color: 'var(--color-text-secondary)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  crumb: {fontSize: 15, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  crumbNow: {fontSize: 15, lineHeight: '20px', marginInlineEnd: 'auto'},
  side: {backgroundColor: 'var(--crm-side)'},
  pad: {paddingBlock: {default: 28, [PHONE]: 20}, paddingInline: {default: 22, [PHONE]: 16}, boxSizing: 'border-box'},
  block: {marginBlockStart: 32},
  sub: {fontSize: 15, lineHeight: '20px'},
  subRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBlockEnd: 8},

  // ---- who ----
  who: {display: 'flex', alignItems: 'center', gap: 14},
  name: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em'},

  // ---- warmth ----
  warmth: {marginBlockStart: 26},
  warmthRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  warmthWord: {fontSize: 17, lineHeight: '24px', fontWeight: 650, color: 'var(--crm-warm)'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 60, marginBlockStart: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  bar: {flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 1, height: '100%'},
  barPart: (height: number, color: string) => ({height, backgroundColor: color}),
  barBase: {borderRadius: 2, transitionProperty: 'height', transitionDuration: {default: '0.25s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  key: {display: 'flex', gap: 16, marginBlockStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  keyItem: {display: 'flex', alignItems: 'center', gap: 6},
  keyDot: {width: 9, height: 9, borderRadius: 3},
  ink: (color: string) => ({backgroundColor: color}),

  // ---- fields ----
  field: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', alignItems: 'center', columnGap: 0, minHeight: 36, marginInlineEnd: -12},
  fieldName: {color: 'var(--color-text-secondary)', fontSize: 13.5},
  fieldValue: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'text',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  fieldText: {flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  fieldPencil: {position: 'absolute', insetInlineEnd: 10, display: 'grid', opacity: {default: 0, [stylex.when.ancestor(':hover')]: 0.7}},
  fieldInput: {
    boxSizing: 'border-box',
    width: '100%',
    height: 32,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    borderRadius: 16,
    backgroundColor: 'var(--color-background-card)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 16},
    outline: 'none',
  },
  fieldHint: {gridColumn: '2', fontSize: 12.5, lineHeight: '18px', color: 'var(--color-text-secondary)', paddingInline: 12},

  // ---- center ----
  center: {maxWidth: 720, marginInline: 'auto', boxSizing: 'border-box', paddingBlockStart: {default: 28, [PHONE]: 20}, paddingBlockEnd: 64, paddingInline: {default: 28, [PHONE]: 16}},
  dealHead: {display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBlockEnd: 12},
  dealName: {fontSize: 17, lineHeight: '24px'},
  dealSum: {marginInlineStart: 'auto', fontSize: 17, lineHeight: '24px', fontWeight: 650},
  rail: {display: 'flex', margin: 0, padding: 0, listStyle: 'none', filter: 'none'},
  railItem: {flex: 1, minWidth: 0, marginInlineStart: {default: -7, ':first-child': 0}},
  stage: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: 48,
    paddingInlineStart: 16,
    paddingInlineEnd: 10,
    borderWidth: 0,
    backgroundColor: {default: 'var(--crm-track)', ':hover': 'var(--color-border-emphasized)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 13},
    lineHeight: '18px',
    fontWeight: 550,
    cursor: 'pointer',
    clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%)',
    outline: {default: 'none', ':focus-visible': '3px solid var(--crm-warm)'},
    outlineOffset: -4,
  },
  stageFirst: {clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)', borderStartStartRadius: 10, borderEndStartRadius: 10, paddingInlineStart: 8},
  stageLast: {clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%)', borderStartEndRadius: 10, borderEndEndRadius: 10},
  stagePast: {backgroundColor: {default: 'var(--crm-warm-soft)', ':hover': 'var(--crm-warm-soft)'}, color: 'var(--color-text-primary)'},
  stageNow: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  stageDays: {fontSize: 12, lineHeight: '15px', fontWeight: 400, opacity: 0.85},

  // ---- composer ----
  composer: {marginBlockStart: 24, padding: 12, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 14, backgroundColor: 'var(--color-background-card)', boxShadow: 'var(--shadow-low)'},
  composerText: {marginBlock: 10},
  composerFoot: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32},
  push: {marginInlineStart: 'auto'},

  // ---- history ----
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 28, marginBlockEnd: 14},
  chip: {
    height: 30,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 15,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  chipOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  chipCount: {marginInlineStart: 6, opacity: 0.7},
  history: {margin: 0, padding: 0, listStyle: 'none'},
  entry: {position: 'relative', display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 14, paddingBlockEnd: 26},
  thread: {position: 'absolute', insetInlineStart: 15.5, insetBlockStart: 36, insetBlockEnd: 4, width: 1, backgroundColor: 'var(--color-border)'},
  bead: {display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 16, color: 'var(--color-background-body)'},
  beadLine: {display: 'grid', placeItems: 'center', width: 32, height: 20},
  beadDot: {width: 9, height: 9, borderRadius: 5, backgroundColor: 'var(--color-text-secondary)'},
  entryTop: {display: 'flex', alignItems: 'center', gap: 7, minHeight: 32, fontSize: 13.5, color: 'var(--color-text-secondary)'},
  entryWho: {color: 'var(--color-text-primary)', fontWeight: 600},
  entryWhen: {marginInlineStart: 'auto', whiteSpace: 'nowrap'},
  entryTitle: {fontSize: 15, lineHeight: '21px'},
  entryBody: {margin: 0, marginBlockStart: 4, fontSize: 14.5, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty', whiteSpace: 'pre-line', maxWidth: '62ch'},
  clamp: {display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'normal'},
  entryActs: {display: 'flex', gap: 14, marginBlockStart: 6},
  link: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  lineEntry: {display: 'flex', alignItems: 'baseline', minHeight: 20, gap: 7, fontSize: 13.5, color: 'var(--color-text-secondary)'},
  call: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', flexWrap: 'wrap'},
  faces: {display: 'flex', alignItems: 'center', marginBlockStart: 8, gap: 4},

  // ---- end column ----
  deal: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    rowGap: 2,
    width: '100%',
    marginBlockStart: 6,
    padding: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 12,
    backgroundColor: 'var(--color-background-card)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  dealOn: {borderColor: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  strong: {fontWeight: 600},
  end: {textAlign: 'end'},
  steps: {gridColumn: '1 / -1', display: 'flex', gap: 3, marginBlockStart: 8},
  step: {flex: 1, height: 5, borderRadius: 3, backgroundColor: 'var(--crm-track)'},
  stepOn: {backgroundColor: 'var(--crm-warm)'},
  todo: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 8, paddingBlock: 9, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  todoDone: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  late: {color: 'var(--crm-late)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  coworker: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 52, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  view: {display: 'flex', paddingBlock: 12, paddingInline: 16, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  grow: {flex: 1},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect width="26" height="26" rx="8" fill="var(--color-accent)" />
      <path d="M7 18V8l6 6 6-6v10" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="13" cy="18" r="1.7" fill="var(--crm-warm)" />
    </svg>
  );
}

function Face({who, size}: {who: PersonId; size: 20 | 24 | 32 | 64}) {
  return <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={size} />;
}

/** Half a year of weeks. Light is us reaching out, dark is Elena answering. */
function WarmthBars({weeks}: {weeks: [number, number][]}) {
  const most = Math.max(...weeks.map(([ours, hers]) => ours + hers));
  const unit = 56 / most;
  return (
    <div role="img" aria-label="Touches a week for the last 26 weeks, rising" {...stylex.props(s.bars)}>
      {weeks.map(([ours, hers], i) => (
        <span key={i} title={\`\${ours} from us, \${hers} from Elena\`} {...stylex.props(s.bar)}>
          {hers > 0 && <span {...stylex.props(s.barBase, s.barPart(hers * unit - 1, 'var(--crm-warm)'))} />}
          <span {...stylex.props(s.barBase, s.barPart(ours > 0 ? ours * unit - 1 : hers > 0 ? 0 : 2, ours > 0 ? 'var(--crm-warm-soft)' : 'var(--crm-track)'))} />
        </span>
      ))}
    </div>
  );
}

function Who({weeks}: {weeks: [number, number][]}) {
  return (
    <>
      <div {...stylex.props(s.who)}>
        <Face who="elena" size={64} />
        <div>
          <Heading level={1} xstyle={s.name}>
            Elena Marsh
          </Heading>
          <div {...stylex.props(s.soft)}>Northwind Logistics</div>
        </div>
      </div>
      <section aria-label="How warm things are" {...stylex.props(s.warmth)}>
        <div {...stylex.props(s.warmthRow)}>
          <span {...stylex.props(s.warmthWord)}>{warmthWord(warmthOf(weeks))}</span>
          <span {...stylex.props(s.small)}>Last 6 months</span>
        </div>
        <WarmthBars weeks={weeks} />
        <div {...stylex.props(s.key)}>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.keyDot, s.ink('var(--crm-warm)'))} />
            From Elena
          </span>
          <span {...stylex.props(s.keyItem)}>
            <span {...stylex.props(s.keyDot, s.ink('var(--crm-warm-soft)'))} />
            From us
          </span>
        </div>
      </section>
    </>
  );
}

/** Click the value, type, press Enter. Escape puts it back. */
function FieldRow({field, onSave}: {field: Field; onSave: (value: string) => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  const isWrong = field.id === 'email' && draft !== null && !/^\\S+@\\S+\\.\\S+$/.test(draft);
  const save = () => {
    if (draft === null) return;
    if (!isWrong && draft.trim() !== '') onSave(draft.trim());
    setDraft(null);
  };
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') setDraft(null);
    if (event.key === 'Enter' && !isWrong) save();
  };
  return (
    <div {...stylex.props(s.field)}>
      <span {...stylex.props(s.fieldName)}>{field.name}</span>
      {field.options ? (
        <Selector label={field.name} isLabelHidden variant="ghost" width="100%" options={field.options} value={field.value} onChange={onSave} />
      ) : draft === null ? (
        <button type="button" aria-label={\`Change \${field.name.toLowerCase()}, \${field.value}\`} onClick={() => setDraft(field.value)} {...stylex.props(s.fieldValue, stylex.defaultMarker())}>
          <span {...stylex.props(s.fieldText)}>{field.value}</span>
          <span {...stylex.props(s.fieldPencil)}>
            <Icon icon={PencilIcon} size="xsm" />
          </span>
        </button>
      ) : (
        <input autoFocus aria-label={field.name} aria-invalid={isWrong} value={draft} onFocus={event => event.currentTarget.select()} onChange={event => setDraft(event.target.value)} onKeyDown={press} onBlur={save} {...stylex.props(s.fieldInput)} />
      )}
      {isWrong && <span {...stylex.props(s.fieldHint)}>That is not an email address yet.</span>}
    </div>
  );
}

function StageRail({deal, onMove}: {deal: Deal; onMove: (stage: number) => void}) {
  return (
    <ol aria-label="Stage" {...stylex.props(s.rail)}>
      {STAGES.map((stage, i) => (
        <li key={stage} {...stylex.props(s.railItem)}>
          <button type="button" aria-current={i === deal.stage ? 'step' : undefined} onClick={() => i !== deal.stage && onMove(i)} {...stylex.props(s.stage, i === 0 && s.stageFirst, i === STAGES.length - 1 && s.stageLast, i < deal.stage && s.stagePast, i === deal.stage && s.stageNow)}>
            {stage}
            {i <= deal.stage && deal.days[i] > 0 && <span {...stylex.props(s.stageDays)}>{deal.days[i] === 1 ? '1 day' : \`\${deal.days[i]} days\`}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** A call drawn as its sound. Dark parts are Elena talking. */
function CallWave({herShare, minutes}: {herShare?: number; minutes: number}) {
  if (herShare === undefined) return <div {...stylex.props(s.call)}>{minutes} minutes</div>;
  const turns = Array.from({length: 52}, (_, i) => Math.sin(i * 0.42 + minutes) + Math.sin(i * 0.17));
  const cut = [...turns].sort((a, b) => a - b)[Math.min(51, Math.round(52 * herShare))];
  const bars = turns.map((turn, i) => ({height: 5 + Math.abs(Math.sin(i * 1.7) * 9 + Math.sin(i * 0.6 + minutes) * 7), isHers: turn < cut}));
  return (
    <div {...stylex.props(s.call)}>
      <svg width="208" height="24" viewBox="0 0 208 24" aria-hidden="true">
        {bars.map((bar, i) => (
          <rect key={i} x={i * 4} y={12 - bar.height / 2} width="2.4" height={bar.height} rx="1.2" fill={bar.isHers ? 'var(--crm-call)' : 'var(--color-border-emphasized)'} />
        ))}
      </svg>
      {minutes} minutes, Elena spoke for {Math.round(herShare * 100)}%
    </div>
  );
}

function EntryRow({entry, isLast, onReply}: {entry: Entry; isLast: boolean; onReply: () => void}) {
  const [isOpen, setIsOpen] = useState(false);
  const first = PEOPLE[entry.who].name.split(' ')[0];
  if (entry.kind === 'line') {
    return (
      <li {...stylex.props(s.entry)}>
        {!isLast && <span {...stylex.props(s.thread)} style={{insetBlockStart: 22}} />}
        <span {...stylex.props(s.beadLine)}>
          <span {...stylex.props(s.beadDot)} />
        </span>
        <div {...stylex.props(s.lineEntry)}>
          <span>
            <span {...stylex.props(s.entryWho)}>{first}</span> {entry.title}
          </span>
          <span {...stylex.props(s.entryWhen)}>{entry.day}</span>
        </div>
      </li>
    );
  }
  const kind = KINDS.find(item => item.id === entry.kind) ?? KINDS[0];
  const isLong = (entry.body?.length ?? 0) > 170;
  return (
    <li {...stylex.props(s.entry)}>
      {!isLast && <span {...stylex.props(s.thread)} />}
      <span {...stylex.props(s.bead, s.ink(KIND_INK[entry.kind]))}>
        <Icon icon={kind.icon} size="sm" color="inherit" />
      </span>
      <div>
        <div {...stylex.props(s.entryTop)}>
          <Face who={entry.who} size={20} />
          <span {...stylex.props(s.entryWho)}>{first}</span>
          <span {...stylex.props(s.entryWhen)}>
            {entry.day}
            {entry.time && \`, \${entry.time}\`}
          </span>
        </div>
        <Heading level={3} xstyle={s.entryTitle}>
          {entry.title}
        </Heading>
        {entry.body && <p {...stylex.props(s.entryBody, isLong && !isOpen && s.clamp)}>{entry.body}</p>}
        {entry.kind === 'call' && entry.minutes !== undefined && <CallWave herShare={entry.herShare} minutes={entry.minutes} />}
        {entry.others && (
          <div {...stylex.props(s.faces)}>
            {entry.others.map(id => (
              <Face key={id} who={id} size={24} />
            ))}
          </div>
        )}
        {entry.kind === 'email' && (
          <div {...stylex.props(s.entryActs)}>
            {isLong && (
              <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.link)}>
                {isOpen ? 'Show less' : 'Read it all'}
              </button>
            )}
            {entry.who === 'elena' && (
              <button type="button" onClick={onReply} {...stylex.props(s.link)}>
                Reply
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

type Mode = 'note' | 'email' | 'call' | 'task';

const MODES: {id: Mode; name: string; icon: typeof MailIcon; hint: string; action: string}[] = [
  {id: 'note', name: 'Note', icon: StickyNoteIcon, hint: 'What should the team know about Elena?', action: 'Save note'},
  {id: 'email', name: 'Email', icon: MailIcon, hint: 'Write to Elena', action: 'Send'},
  {id: 'call', name: 'Call', icon: PhoneIcon, hint: 'How did the call go?', action: 'Log call'},
  {id: 'task', name: 'To do', icon: ListChecksIcon, hint: 'What needs to happen next?', action: 'Add'},
];

interface Draft {
  mode: Mode;
  text: string;
  minutes: string;
  due: string;
}

function Composer({draft, isPhone, onChange, onSend}: {draft: Draft; isPhone: boolean; onChange: (patch: Partial<Draft>) => void; onSend: () => void}) {
  const mode = MODES.find(item => item.id === draft.mode) ?? MODES[0];
  return (
    <section aria-label="Add to the history" {...stylex.props(s.composer)}>
      <SegmentedControl label="What to add" value={draft.mode} onChange={id => onChange({mode: MODES.find(item => item.id === id)?.id ?? 'note'})} layout={isPhone ? 'fill' : 'hug'}>
        {MODES.map(item => (
          <SegmentedControlItem key={item.id} value={item.id} label={item.name} icon={isPhone ? undefined : <Icon icon={item.icon} size="sm" />} />
        ))}
      </SegmentedControl>
      <div {...stylex.props(s.composerText)}>
        <TextArea label={mode.hint} isLabelHidden placeholder={mode.hint} rows={2} width="100%" value={draft.text} onChange={text => onChange({text})} />
      </div>
      <div {...stylex.props(s.composerFoot)}>
        {draft.mode === 'call' && <Selector label="How long" isLabelHidden variant="ghost" options={['5 minutes', '15 minutes', '30 minutes', '60 minutes']} value={draft.minutes} onChange={minutes => onChange({minutes})} />}
        {draft.mode === 'task' && <Selector label="Due" isLabelHidden variant="ghost" options={['Today', 'Tomorrow', 'Friday', 'Next week']} value={draft.due} onChange={due => onChange({due})} />}
        <span {...stylex.props(s.push)}>
          <Button label={mode.action} variant="primary" isDisabled={draft.text.trim() === ''} onClick={onSend} />
        </span>
      </div>
    </section>
  );
}

/** Eight weeks of someone else at the company, small. */
function MiniBars({weeks, label}: {weeks: number[]; label: string}) {
  return (
    <svg width="52" height="22" viewBox="0 0 52 22" role="img" aria-label={label}>
      {weeks.map((touches, i) => (
        <rect key={i} x={i * 6.6} y={22 - Math.max(2, touches * 7)} width="4.6" height={Math.max(2, touches * 7)} rx="1.5" fill={touches > 0 ? 'var(--crm-warm)' : 'var(--crm-track)'} />
      ))}
    </svg>
  );
}

// ============= PAGE =============

type View = 'activity' | 'deals' | 'details';

export default function CrmContactRecord() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [view, setView] = useState<View>('activity');
  const [isStarred, setIsStarred] = useState(true);
  const [fields, setFields] = useState(FIELDS);
  const [entries, setEntries] = useState(ENTRIES);
  const [weeks, setWeeks] = useState(WEEKS);
  const [deals, setDeals] = useState(DEALS);
  const [dealId, setDealId] = useState('d1');
  const [todos, setTodos] = useState(TODOS);
  const [filter, setFilter] = useState<Kind | null>(null);
  const [draft, setDraft] = useState<Draft>({mode: 'note', text: '', minutes: '15 minutes', due: 'Tomorrow'});
  const [nextId, setNextId] = useState(1);

  const deal = deals.find(item => item.id === dealId) ?? deals[0];
  const openTodos = todos.filter(item => !item.isDone).length;
  const pipeline = deals.reduce((total, item) => total + (item.stage < STAGES.length - 1 ? item.amount : 0), 0);
  const shown = entries.filter(entry => filter === null || entry.kind === filter);

  const log = (entry: Omit<Entry, 'id' | 'day' | 'who'>) => {
    setEntries(list => [{...entry, id: \`n\${nextId}\`, who: 'maya', day: 'Today'}, ...list]);
    setNextId(nextId + 1);
  };
  const touch = () => setWeeks(list => list.map((week, i) => (i === list.length - 1 ? [week[0] + 1, week[1]] : week)));

  const send = () => {
    const text = draft.text.trim();
    if (draft.mode === 'task') {
      setTodos(list => [...list, {id: \`n\${nextId}\`, title: text, due: draft.due, isLate: false, isDone: false}]);
      setNextId(nextId + 1);
    } else {
      const [first, ...rest] = text.split('\\n');
      const minutes = draft.mode === 'call' ? parseInt(draft.minutes, 10) : undefined;
      log({kind: draft.mode, time: '9:41 AM', title: first, body: rest.join('\\n').trim() || undefined, minutes});
      if (draft.mode !== 'note') touch();
      if (filter !== null && filter !== draft.mode) setFilter(null);
    }
    setDraft({...draft, text: ''});
  };

  const move = (stage: number) => {
    setDeals(list => list.map(item => (item.id === deal.id ? {...item, stage, days: item.days.map((days, i) => (i > stage ? 0 : days))} : item)));
    log({kind: 'line', title: \`moved \${deal.name} to \${STAGES[stage]}\`});
  };

  const finish = (todo: Todo, isDone: boolean) => {
    setTodos(list => list.map(item => (item.id === todo.id ? {...item, isDone} : item)));
    if (isDone) log({kind: 'line', title: \`finished "\${todo.title}"\`});
  };

  const details = (
    <section aria-label="Details">
      {fields.map(field => (
        <FieldRow key={field.id} field={field} onSave={value => setFields(list => list.map(item => (item.id === field.id ? {...item, value} : item)))} />
      ))}
    </section>
  );

  const rail = (
    <>
      <section>
        <div {...stylex.props(s.subRow)}>
          <Heading level={2} xstyle={s.sub}>
            Deals
          </Heading>
          <span {...stylex.props(s.soft)}>{money(pipeline)} open</span>
        </div>
        {deals.map(item => (
          <button key={item.id} type="button" aria-pressed={item.id === deal.id} onClick={() => setDealId(item.id)} {...stylex.props(s.deal, item.id === deal.id && s.dealOn)}>
            <span {...stylex.props(s.strong)}>{item.name}</span>
            <span {...stylex.props(s.strong)}>{money(item.amount)}</span>
            <span {...stylex.props(s.small)}>{item.stage === STAGES.length - 1 ? 'Closed today' : item.closes}</span>
            <span {...stylex.props(s.small, s.end)}>{STAGES[item.stage]}</span>
            <span {...stylex.props(s.steps)}>
              {STAGES.map((stage, i) => (
                <span key={stage} {...stylex.props(s.step, i <= item.stage && s.stepOn)} />
              ))}
            </span>
          </button>
        ))}
      </section>
      <section {...stylex.props(s.block)}>
        <div {...stylex.props(s.subRow)}>
          <Heading level={2} xstyle={s.sub}>
            To do
          </Heading>
          <span {...stylex.props(s.soft)}>{openTodos === 0 ? 'All done' : \`\${openTodos} left\`}</span>
        </div>
        {todos.map(todo => (
          <div key={todo.id} {...stylex.props(s.todo)}>
            <CheckboxInput label={todo.title} isLabelHidden value={todo.isDone} onChange={isDone => finish(todo, isDone)} />
            <div>
              <div {...stylex.props(todo.isDone && s.todoDone)}>{todo.title}</div>
              <div {...stylex.props(s.small, todo.isLate && !todo.isDone && s.late)}>{todo.isDone ? 'Done today' : todo.due}</div>
            </div>
          </div>
        ))}
      </section>
      <section {...stylex.props(s.block)}>
        <div {...stylex.props(s.subRow)}>
          <Heading level={2} xstyle={s.sub}>
            Also at Northwind
          </Heading>
        </div>
        {COWORKERS.map(person => (
          <div key={person.id} {...stylex.props(s.coworker)}>
            <Face who={person.id} size={32} />
            <div>
              <div {...stylex.props(s.strong)}>{PEOPLE[person.id].name}</div>
              <div {...stylex.props(s.small)}>{person.role}</div>
            </div>
            <MiniBars weeks={person.weeks} label={\`\${person.weeks.reduce((total, week) => total + week, 0)} touches in 8 weeks\`} />
          </div>
        ))}
      </section>
    </>
  );

  const stages = (
    <section aria-label={deal.name}>
      <div {...stylex.props(s.dealHead)}>
        <Heading level={2} xstyle={s.dealName}>
          {deal.name}
        </Heading>
        <span {...stylex.props(s.soft)}>{deal.stage === STAGES.length - 1 ? 'Closed today' : deal.closes}</span>
        <span {...stylex.props(s.dealSum)}>{money(deal.amount)}</span>
      </div>
      <StageRail deal={deal} onMove={move} />
    </section>
  );

  const activity = (
    <>
      <Composer draft={draft} isPhone={isPhone} onChange={patch => setDraft({...draft, ...patch})} onSend={send} />
      <div role="group" aria-label="Show" {...stylex.props(s.chips)}>
        <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)} {...stylex.props(s.chip, filter === null && s.chipOn)}>
          All
        </button>
        {KINDS.map(kind => (
          <button key={kind.id} type="button" aria-pressed={filter === kind.id} onClick={() => setFilter(filter === kind.id ? null : kind.id)} {...stylex.props(s.chip, filter === kind.id && s.chipOn)}>
            {kind.name}
            <span {...stylex.props(s.chipCount)}>{entries.filter(entry => entry.kind === kind.id).length}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 && <EmptyState isCompact title="Nothing here yet" description="Log the first one above." />}
      <ol aria-label="History" {...stylex.props(s.history)}>
        {shown.map((entry, i) => (
          <EntryRow key={entry.id} entry={entry} isLast={i === shown.length - 1} onReply={() => setDraft({...draft, mode: 'email', text: \`\${entry.title}\\n\`})} />
        ))}
      </ol>
    </>
  );

  let content: ReactNode;
  if (isPhone) {
    content = (
      <>
        <div {...stylex.props(s.view)}>
          <SegmentedControl label="View" layout="fill" value={view} onChange={id => setView(id === 'deals' || id === 'details' ? id : 'activity')} xstyle={s.grow}>
            <SegmentedControlItem value="activity" label="Activity" />
            <SegmentedControlItem value="deals" label="Deals" />
            <SegmentedControlItem value="details" label="Details" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.center)}>
          {view === 'activity' && (
            <>
              <Who weeks={weeks} />
              {activity}
            </>
          )}
          {view === 'deals' && (
            <>
              {stages}
              <div {...stylex.props(s.block)}>{rail}</div>
            </>
          )}
          {view === 'details' && details}
        </div>
      </>
    );
  } else {
    content = (
      <div {...stylex.props(s.center)}>
        {stages}
        {activity}
      </div>
    );
  }

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <span {...stylex.props(s.crumb)}>People</span>
              <Icon icon={ChevronRightIcon} size="xsm" color="secondary" />
              <strong {...stylex.props(s.crumbNow)}>Elena Marsh</strong>
              <ToggleButton label={isStarred ? 'Starred' : 'Star'} isPressed={isStarred} onPressedChange={setIsStarred} icon={<Icon icon={StarIcon} size="sm" />} pressedIcon={<StarIcon size={16} fill="var(--crm-warm)" stroke="var(--crm-warm)" aria-hidden="true" />} />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel width={316} hasDivider padding={0} label="About Elena" xstyle={s.side}>
              <div {...stylex.props(s.pad)}>
                <Who weeks={weeks} />
                <div {...stylex.props(s.block)}>{details}</div>
                {isNarrow && <div {...stylex.props(s.block)}>{rail}</div>}
              </div>
            </LayoutPanel>
          )
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={332} hasDivider padding={0} label="Deals and to do" xstyle={s.side}>
              <div {...stylex.props(s.pad)}>{rail}</div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Elena Marsh">
            {content}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};