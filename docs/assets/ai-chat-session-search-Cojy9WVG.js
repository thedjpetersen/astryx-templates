var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Search across every past AI chat ("Halden"), down to the exact message.
 *
 * Frame: search bar (64px) | filters (232px) | results (fluid, 420px or more) |
 * the chat itself (44%). A result is one message, grouped under its chat.
 * Picking one scrolls the chat to that message.
 *
 * Interaction contract:
 *   typing      searches as you type; "quotes" match a phrase, a leading minus leaves words out
 *   up, down    move through results from the search field
 *   enter       opens the chat at that message
 *   n, shift n  next and previous match inside the open chat
 *   timeline    click a week to search only that week
 *   escape      clears the search
 *
 * Responsive contract:
 * - >=1160px: three columns.
 * - >=760px: filters move into a sheet, results and chat stay side by side.
 * - <760px: one column. The chat opens over the results with a back button.
 *
 * Container policy: no cards. Results are rows, and the open chat is the one
 * raised surface.
 *
 * Fixture policy: ten fixed chats. "Today" is Tuesday 14 July 2026.
 */

import {Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, ChevronUpIcon, SearchIcon, SearchXIcon, SlidersHorizontalIcon, XIcon} from 'lucide-react';

// ============= CHATS =============

type ModelId = 'opal' | 'flint' | 'slate';
type Tag = 'incidents' | 'billing' | 'mobile' | 'docs' | 'data';

const MODELS: Record<ModelId, string> = {opal: 'Opal 4', flint: 'Flint Mini', slate: 'Slate Code'};
const TAGS: Record<Tag, string> = {incidents: 'Incidents', billing: 'Billing', mobile: 'Mobile', docs: 'Docs', data: 'Data'};

interface Turn {
  who: 'you' | 'ai';
  text: string;
}
interface Chat {
  id: string;
  title: string;
  /** Days before 14 July 2026. */
  ago: number;
  date: string;
  model: ModelId;
  tags: Tag[];
  turns: Turn[];
}

const you = (text: string): Turn => ({who: 'you', text});
const ai = (text: string): Turn => ({who: 'ai', text});

const CHATS: Chat[] = [
  {
    id: 'checkout',
    title: 'Checkout errors after the 2.31 release',
    ago: 1,
    date: 'Yesterday',
    model: 'slate',
    tags: ['incidents', 'billing'],
    turns: [
      you('Checkout has been throwing 502s since about 09:40. Can you find out why?'),
      ai('The errors start two minutes after release 2.31 went out. All of them come from payments-api, on the new retry path. Before the release the error rate was 0.02%, and it is now 3.8%.'),
      you('How risky is a rollback right now?'),
      ai('Low risk. The rollback only touches payments-api. 2.31 added one column to the orders table, and 2.30 ignores it, so you do not need to undo the migration. Expect about 40 seconds of mixed versions.'),
      you('Do it.'),
      ai('The rollback finished at 10:12. Errors were back under 0.05% by 10:14. I kept the 2.31 build so you can test the fix against it.'),
      you('Write that up for the incident channel, three lines.'),
      ai('09:40 to 10:14: about 4% of checkouts failed after release 2.31. We went back to 2.30 at 10:12 and errors stopped. The retry change in payments-api is the cause, and a fix is in review.'),
    ],
  },
  {
    id: 'runbook',
    title: 'Rollback runbook for new on-call engineers',
    ago: 5,
    date: '9 July',
    model: 'opal',
    tags: ['docs', 'incidents'],
    turns: [
      you('Draft a rollback runbook that someone in their first on-call week can follow at 3 a.m.'),
      ai('Here is a first draft. It has one decision at the top: did anything change in the last 30 minutes? If yes, start a rollback before you look for the cause. If no, skip to the page for that service.'),
      you('People freeze on whether they are allowed to roll back. Address that.'),
      ai('Added as the first line: “You do not need permission to roll back. A rollback you did not need costs four minutes. Waiting for approval cost us 31 minutes in March.”'),
      you('Good. What about database changes?'),
      ai('I added a short table of the three services where a rollback needs a second step, because their migrations drop columns. For every other service, the one command is enough.'),
    ],
  },
  {
    id: 'flags',
    title: 'Feature flags instead of rollbacks',
    ago: 12,
    date: '2 July',
    model: 'opal',
    tags: ['mobile'],
    turns: [
      you('We cannot roll back an app once it is on phones. What do other mobile teams do?'),
      ai('Most ship new code turned off, then turn it on with a flag for 1%, 10% and 100% of people. Turning the flag off is your rollback, and it takes effect the next time the app opens.'),
      you('What breaks with that approach?'),
      ai('Old flags pile up. Teams that do this well give each flag an owner and a removal date, and fail the build when a flag is 60 days past it.'),
    ],
  },
  {
    id: 'invoices',
    title: 'Duplicate invoices in June',
    ago: 13,
    date: '1 July',
    model: 'slate',
    tags: ['billing', 'data'],
    turns: [
      you('Eleven customers were invoiced twice on 1 June. Find what they have in common.'),
      ai('All eleven changed plan during the hour when billing-worker was restarted. The job ran again from the start and had no record of the invoices it had already sent.'),
      you('Would a transaction rollback have caught it?'),
      ai('No. Each invoice was saved in its own transaction, so there was nothing to roll back. You need a unique key on customer and billing period, so a second insert fails.'),
      you('Write the migration for that key.'),
      ai('Done, with one step first: it marks the 11 duplicates as void, since the key cannot be added while they exist.'),
    ],
  },
  {
    id: 'crash',
    title: 'Android crash on the photo screen',
    ago: 21,
    date: '23 June',
    model: 'slate',
    tags: ['mobile', 'incidents'],
    turns: [
      you('Crash reports from Android 12 tripled this week. They all point at the photo picker.'),
      ai('The picker library moved from 3.1 to 4.0 in the last release. Version 4.0 asks for a permission that Android 12 does not have, and the app closes when it is refused.'),
      you('Can we roll back just that library?'),
      ai('Yes. Pinning it to 3.1 is a one-line change and nothing else depends on 4.0. A rollback of the whole release would also remove the new sign-in screen, which is working.'),
    ],
  },
  {
    id: 'warehouse',
    title: 'Slow revenue dashboard',
    ago: 34,
    date: '10 June',
    model: 'slate',
    tags: ['data'],
    turns: [
      you('The revenue dashboard takes 48 seconds to load. It used to take 5.'),
      ai('One chart reads every order since 2019 to show the last 30 days. The date filter is applied after the join, so nothing is skipped.'),
      you('Fix the query.'),
      ai('Moved the filter before the join. It now reads 1.2 million rows where it read 340 million, and loads in 3 seconds.'),
    ],
  },
  {
    id: 'review',
    title: 'Notes for the March outage review',
    ago: 52,
    date: '23 May',
    model: 'opal',
    tags: ['incidents', 'docs'],
    turns: [
      you('Here is the chat log from the March outage. What should the review focus on?'),
      ai('The fault took 6 minutes to find. The rollback started 31 minutes later, because three people each thought someone else had approved it. I would spend the review on that gap.'),
      you('Suggest one change, not five.'),
      ai('Let the person on call start a rollback without asking. Everything else on the list matters less than those 31 minutes.'),
      you('Add a timeline.'),
      ai('Added, with the decision points in bold: alert at 14:02, cause found at 14:08, rollback approved at 14:39, recovered at 14:43.'),
    ],
  },
  {
    id: 'pricing',
    title: 'Copy for the new pricing page',
    ago: 66,
    date: '9 May',
    model: 'flint',
    tags: ['billing', 'docs'],
    turns: [
      you('Shorten the pricing page. People ask support what a seat is.'),
      ai('I replaced “seat” with “person” everywhere and cut the page from 410 words to 180. The first line now says what each plan costs per person per month.'),
      you('Add a line about changing plans.'),
      ai('“Change plans whenever you like. We charge or credit the difference on your next invoice.”'),
    ],
  },
  {
    id: 'migration',
    title: 'Moving orders to the new database',
    ago: 88,
    date: '17 April',
    model: 'slate',
    tags: ['data', 'billing'],
    turns: [
      you('We are moving the orders table next month. What is the safest order to do it in?'),
      ai('Write to both databases, copy the old rows, compare them, then move reads. Move writes last. Until that last step, a rollback is one setting.'),
      you('And after the last step?'),
      ai('Keep copying writes back to the old database for a week. That keeps the rollback open while real traffic runs on the new one.'),
      you('How do I compare the two?'),
      ai('Count rows and total the amounts for each day. I wrote a script that does this and lists the days that differ.'),
    ],
  },
  {
    id: 'onboarding',
    title: 'First-week plan for a new engineer',
    ago: 119,
    date: '17 March',
    model: 'flint',
    tags: ['docs'],
    turns: [
      you('Plan a first week for an engineer joining the payments team.'),
      ai('Monday is set-up and one small fix shipped by the afternoon. By Friday they should have joined an on-call handover and done a practice rollback on staging.'),
      you('Nice, include who they should meet.'),
      ai('Added three 25-minute chats: the billing lead, someone from support, and the engineer who last held the on-call phone.'),
    ],
  },
];

const RANGES = [
  {id: 'any', label: 'Any time', days: 999},
  {id: 'week', label: 'Past 7 days', days: 7},
  {id: 'month', label: 'Past 30 days', days: 30},
  {id: 'quarter', label: 'Past 90 days', days: 90},
];
const WEEKS = 18;
const MONTH_MARKS = [
  {week: 17, label: 'Mar'},
  {week: 13, label: 'Apr'},
  {week: 9, label: 'May'},
  {week: 4, label: 'Jun'},
  {week: 0, label: 'Jul'},
];

// ============= SEARCH =============

interface Query {
  want: string[];
  avoid: string[];
}

/** \`"payments api" rollback -staging\` gives two wanted terms and one to avoid. */
function readQuery(text: string): Query {
  const terms = text.toLowerCase().match(/-?"[^"]+"|\\S+/g) ?? [];
  const clean = (term: string) => term.replace(/^-/, '').replaceAll('"', '');
  return {
    want: terms.filter(term => !term.startsWith('-')).map(clean).filter(Boolean),
    avoid: terms.filter(term => term.startsWith('-') && term.length > 2).map(clean),
  };
}

const hits = (text: string, {want, avoid}: Query) => {
  const low = text.toLowerCase();
  return want.length > 0 && want.every(term => low.includes(term)) && !avoid.some(term => low.includes(term));
};

/** Cuts text into plain and matching pieces. */
function pieces(text: string, want: string[]) {
  if (want.length === 0) return [{text, isHit: false}];
  const safe = want.map(term => term.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'));
  return text
    .split(new RegExp(\`(\${safe.join('|')})\`, 'gi'))
    .filter(Boolean)
    .map(part => ({text: part, isHit: want.includes(part.toLowerCase())}));
}

/** A window of text that starts near the first match, cut at a word. */
function snippet(text: string, want: string[], room: number) {
  const at = Math.min(...want.map(term => text.toLowerCase().indexOf(term)).filter(i => i >= 0));
  if (text.length <= room || !Number.isFinite(at) || at < room * 0.6) return text;
  const start = text.indexOf(' ', Math.max(0, at - 44)) + 1;
  return \`… \${text.slice(start)}\`;
}

interface Match {
  chat: Chat;
  turn: number;
  key: string;
}

// ============= STYLES =============

const MID = '@media (max-width: 1159px)';
const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Ink on paper, with one highlighter. Yellow always means "this matched". */
const theme = {
  '--color-accent': 'light-dark(#26304A, #C9D3EE)',
  '--color-text-accent': 'light-dark(#26304A, #D5DDF3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #161B29)',
  '--color-accent-muted': 'light-dark(rgba(38, 48, 74, 0.08), rgba(201, 211, 238, 0.12))',
  '--color-background-body': 'light-dark(#F6F6F3, #111214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1B1F)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1B1F)',
  '--color-background-popover': 'light-dark(#FFFFFF, #212328)',
  '--color-text-secondary': 'light-dark(#5B5E66, #A6A9B2)',
  '--color-icon-secondary': 'light-dark(#5B5E66, #A6A9B2)',
  '--color-border-emphasized': 'light-dark(#D6D6D0, #3B3E45)',
  '--hl': 'light-dark(#FFE066, #6B5600)',
  '--hl-strong': 'light-dark(#FFC21A, #F2C230)',
  '--hl-ink': 'light-dark(#191500, #FFF3C4)',
  '--hl-strong-ink': 'light-dark(#191500, #1B1600)',
  '--s-turn': 'light-dark(#EFEFEA, #25272C)',
  '--s-idle': 'light-dark(#D9D9D2, #3A3D44)',
} as CSSProperties;

const push = stylex.keyframes({from: {transform: 'translateX(24px)', opacity: 0}, to: {transform: 'none', opacity: 1}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  mark: {backgroundColor: 'var(--hl)', color: 'var(--hl-ink)', borderRadius: 3, boxShadow: '0 0 0 1px var(--hl)'},
  markNow: {backgroundColor: 'var(--hl-strong)', color: 'var(--hl-strong-ink)', boxShadow: '0 0 0 1.5px var(--hl-strong)'},

  // ---- search bar ----
  bar: {display: 'flex', alignItems: 'center', gap: {default: 12, [PHONE]: 6}, height: 72, paddingInline: {default: 20, [PHONE]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, width: {default: 212, [MID]: 'auto'}, flexShrink: 0},
  brandName: {display: {default: 'block', [MID]: 'none'}, fontWeight: 650, fontSize: '1.0625rem', letterSpacing: '-0.01em'},
  brandMark: {width: 28, height: 28, flexShrink: 0},
  search: {display: 'flex', alignItems: 'center', gap: 10, flexGrow: 1, minWidth: 0, height: 48, paddingInlineStart: 16, paddingInlineEnd: 8, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized)', ':focus-within': '0 0 0 2px var(--color-accent)'}},
  field: {flexGrow: 1, minWidth: 0, height: 40, padding: 0, borderWidth: 0, outline: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1.125rem', '::placeholder': {color: 'var(--color-text-secondary)'}, '::-webkit-search-cancel-button': {display: 'none'}},
  tally: {display: {default: 'block', [PHONE]: 'none'}, whiteSpace: 'nowrap'},

  // ---- filters ----
  filters: {display: 'flex', flexDirection: 'column', gap: 24, paddingInline: {default: 20, [MID]: 4}, paddingTop: 12, paddingBottom: 24},
  facet: {display: 'flex', flexDirection: 'column', borderWidth: 0, padding: 0, margin: 0, minWidth: 0},
  facetName: {fontWeight: 600, marginBottom: 6, padding: 0},
  range: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginInline: -10, paddingInline: 10, borderRadius: 8, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rangeOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  check: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  chartWrap: {marginTop: 10},
  chart: {display: 'flex', alignItems: 'flex-end', gap: 2, height: 52},
  week: {flexGrow: 1, flexBasis: 0, height: '100%', display: 'flex', alignItems: 'flex-end', borderRadius: 3, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, cursor: {default: 'pointer', ':disabled': 'default'}},
  weekBar: {width: '100%', borderRadius: 2, backgroundColor: 'var(--s-idle)'},
  weekHit: {backgroundColor: 'var(--hl-strong)'},
  weekFar: {opacity: 0.35},
  months: {position: 'relative', height: 18, marginTop: 4},
  month: (left: string) => ({position: 'absolute', left}),

  // ---- results ----
  results: {height: '100%', overflowY: 'auto', paddingInline: {default: 12, [PHONE]: 4}, paddingBottom: 32, boxSizing: 'border-box', scrollPaddingBlock: 48},
  applied: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingInline: 12, paddingBottom: 12},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: 10, borderRadius: 14, backgroundColor: 'var(--color-accent-muted)', fontSize: '0.8125rem', outlineOffset: 2},
  group: {paddingBottom: 14},
  groupHead: {position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'baseline', gap: 8, paddingInline: 12, paddingBlock: 6, backgroundColor: 'var(--color-background-body)'},
  groupTitle: {margin: 0, marginInlineStart: -2, paddingInlineStart: 2, fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600, minWidth: 0},
  meta: {marginInlineStart: 'auto', whiteSpace: 'nowrap', flexShrink: 0},
  row: {display: 'grid', gridTemplateColumns: '52px minmax(0, 1fr)', columnGap: 8, width: '100%', boxSizing: 'border-box', paddingInline: 12, paddingBlock: 9, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowOn: {backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border-emphasized)'},
  clip: {display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere', lineHeight: '21px', textWrap: 'pretty'},
  none: {paddingTop: 72},
  tips: {listStyle: 'none', margin: 0, padding: 0, paddingInline: 12, paddingTop: 4, display: 'flex', flexDirection: 'column'},
  tip: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, marginInline: -10, paddingInline: 10, width: '100%', borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  recentHead: {paddingInline: 12, fontWeight: 600, paddingTop: 6},

  // ---- the open chat ----
  reader: {display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box', paddingInlineStart: {default: 1, [PHONE]: 0}, paddingInlineEnd: {default: 20, [PHONE]: 0}, paddingTop: {default: 1, [PHONE]: 0}, paddingBottom: {default: 16, [PHONE]: 0}},
  paper: {position: 'relative', display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, borderRadius: {default: 18, [PHONE]: 0}, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized)', [PHONE]: 'none'}, overflow: 'hidden'},
  overlay: {position: 'fixed', inset: 0, zIndex: 5, animationName: {default: push, [CALM]: 'none'}, animationDuration: '220ms', animationTimingFunction: EASE},
  head: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 64, paddingInlineStart: {default: 22, [PHONE]: 8}, paddingInlineEnd: 12, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  headMeta: {display: 'block'},
  finder: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0},
  body: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex'},
  turns: {flexGrow: 1, minWidth: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBlock: 20, paddingInlineStart: {default: 14, [PHONE]: 8}, paddingInlineEnd: 6, scrollPaddingBlock: 80, outline: 'none'},
  turn: {paddingInline: 10, paddingBlock: 8, borderRadius: 12, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty', overflowWrap: 'anywhere', maxWidth: 640},
  turnYou: {alignSelf: 'flex-end', maxWidth: '82%', paddingInline: 15, backgroundColor: 'var(--s-turn)', borderRadius: 18, borderEndEndRadius: 6},
  turnNow: {boxShadow: '0 0 0 2px var(--hl-strong)'},
  rail: {position: 'relative', width: 26, flexShrink: 0, display: 'flex', flexDirection: 'column', paddingBlock: 20, gap: 3},
  tick: {flexBasis: 0, minHeight: 10, display: 'grid', placeItems: 'center', borderRadius: 4, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  tickBar: {width: 4, height: '100%', borderRadius: 2, backgroundColor: 'var(--s-idle)'},
  tickHit: {backgroundColor: 'var(--hl-strong)'},
  tickNow: {width: 10},
  foot: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', flexShrink: 0},
  keys: {display: {default: 'inline-flex', [MID]: 'none'}, alignItems: 'center', gap: 6},
});

// ============= PIECES =============

function Tap({xstyle, ref, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button ref={ref} type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

/** Stacked messages with one line picked out by the highlighter. */
function HaldenMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <rect width="28" height="28" rx="8" style={{fill: 'var(--color-accent)'}} />
      <rect x="7" y="7" width="14" height="2.6" rx="1.3" style={{fill: 'var(--color-on-accent)'}} opacity="0.55" />
      <rect x="5.500" y="12" width="17" height="4.600" rx="1.500" style={{fill: 'var(--hl-strong)'}} />
      <rect x="7" y="19" width="9" height="2.600" rx="1.300" style={{fill: 'var(--color-on-accent)'}} opacity="0.55" />
    </svg>
  );
}

function Marked({text, want, isNow = false}: {text: string; want: string[]; isNow?: boolean}) {
  return pieces(text, want).map((piece, i) =>
    piece.isHit ? (
      <mark key={i} {...stylex.props(s.mark, isNow && s.markNow)}>
        {piece.text}
      </mark>
    ) : (
      <Fragment key={i}>{piece.text}</Fragment>
    ),
  );
}

interface FilterState {
  range: string;
  week: number | null;
  models: ModelId[];
  tags: Tag[];
}
const NO_FILTERS: FilterState = {range: 'any', week: null, models: [], tags: []};

function passes(chat: Chat, filters: FilterState, skip?: 'date' | 'model' | 'tag') {
  const days = RANGES.find(range => range.id === filters.range)?.days ?? 999;
  const inDate = filters.week === null ? chat.ago <= days : Math.floor(chat.ago / 7) === filters.week;
  return (
    (skip === 'date' || inDate) &&
    (skip === 'model' || filters.models.length === 0 || filters.models.includes(chat.model)) &&
    (skip === 'tag' || filters.tags.length === 0 || chat.tags.some(tag => filters.tags.includes(tag)))
  );
}

function WeekBar(props: {value: number; most: number; isIn: boolean}) {
  const height = props.value === 0 ? 3 : 10 + (props.value / props.most) * 40;
  return <span {...stylex.props(s.weekBar, props.value > 0 && s.weekHit, !props.isIn && s.weekFar)} style={{height}} />;
}

/** Each count answers "how many matches would I get if I picked this?" */
function Filters({matches, filters, onChange}: {matches: Match[]; filters: FilterState; onChange: (next: FilterState) => void}) {
  const count = (skip: 'date' | 'model' | 'tag', test: (chat: Chat) => boolean) => matches.filter(match => passes(match.chat, filters, skip) && test(match.chat)).length;
  const perWeek = Array.from({length: WEEKS}, (_, week) => count('date', chat => Math.floor(chat.ago / 7) === week));
  const most = Math.max(1, ...perWeek);
  const days = RANGES.find(range => range.id === filters.range)?.days ?? 999;
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(other => other !== item) : [...list, item]);
  return (
    <div {...stylex.props(s.filters)}>
      <div role="group" aria-label="Date" {...stylex.props(s.facet)}>
        <span {...stylex.props(s.facetName)}>Date</span>
        {RANGES.map(range => {
          const isOn = filters.week === null && filters.range === range.id;
          return (
            <Tap key={range.id} aria-pressed={isOn} xstyle={[s.range, isOn && s.rangeOn]} onClick={() => onChange({...filters, range: range.id, week: null})}>
              {range.label}
              <span {...stylex.props(s.small)}>{count('date', chat => chat.ago <= range.days)}</span>
            </Tap>
          );
        })}
        <div {...stylex.props(s.chartWrap)}>
          <div {...stylex.props(s.chart)}>
            {Array.from({length: WEEKS}, (_, i) => WEEKS - 1 - i).map(week => {
              const value = perWeek[week];
              const isIn = filters.week === null ? week * 7 <= days : filters.week === week;
              const label = \`\${value} \${value === 1 ? 'match' : 'matches'}, \${week === 0 ? 'this week' : week === 1 ? 'last week' : \`\${week} weeks ago\`}\`;
              return (
                <Tap key={week} title={label} aria-label={label} aria-pressed={filters.week === week} disabled={value === 0} xstyle={s.week} onClick={() => onChange({...filters, week: filters.week === week ? null : week})}>
                  <WeekBar value={value} most={most} isIn={isIn} />
                </Tap>
              );
            })}
          </div>
          <div {...stylex.props(s.months, s.small)} aria-hidden="true">
            {MONTH_MARKS.map(mark => (
              <span key={mark.label} {...stylex.props(s.month(\`\${((WEEKS - 1 - mark.week) / WEEKS) * 100 - (mark.week === 0 ? 5 : 0)}%\`))}>
                {mark.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div role="group" aria-label="Model" {...stylex.props(s.facet)}>
        <span {...stylex.props(s.facetName)}>Model</span>
        {(Object.keys(MODELS) as ModelId[]).map(id => (
          <div key={id} {...stylex.props(s.check)}>
            <CheckboxInput label={MODELS[id]} size="sm" value={filters.models.includes(id)} onChange={() => onChange({...filters, models: toggle(filters.models, id)})} />
            <span {...stylex.props(s.small)}>{count('model', chat => chat.model === id)}</span>
          </div>
        ))}
      </div>

      <div role="group" aria-label="Tag" {...stylex.props(s.facet)}>
        <span {...stylex.props(s.facetName)}>Tag</span>
        {(Object.keys(TAGS) as Tag[]).map(id => (
          <div key={id} {...stylex.props(s.check)}>
            <CheckboxInput label={TAGS[id]} size="sm" value={filters.tags.includes(id)} onChange={() => onChange({...filters, tags: toggle(filters.tags, id)})} />
            <span {...stylex.props(s.small)}>{count('tag', chat => chat.tags.includes(id))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Message(props: {index: number; turn: Turn; want: string[]; isNow: boolean; isHit: boolean}) {
  const isYou = props.turn.who === 'you';
  return (
    <div data-turn={props.index} {...stylex.props(s.turn, isYou && s.turnYou, props.isNow && props.isHit && s.turnNow)}>
      <Marked text={props.turn.text} want={props.want} isNow={props.isNow} />
    </div>
  );
}

/** One message on the map beside the chat. Longer messages take more room. */
function Tick(props: {index: number; length: number; isNow: boolean; isHit: boolean; onPick: (index: number) => void}) {
  return (
    <Tap aria-label={\`Message \${props.index + 1}\${props.isHit ? ', has a match' : ''}\`} aria-current={props.isNow || undefined} xstyle={s.tick} style={{flexGrow: props.length + 60}} onClick={() => props.onPick(props.index)}>
      <span {...stylex.props(s.tickBar, props.isHit && s.tickHit, props.isNow && s.tickNow)} />
    </Tap>
  );
}

/** The whole chat, scrolled to one message, with a map of every match. */
function Reader({chat, turn, query, onTurn, onBack}: {chat: Chat; turn: number; query: Query; onTurn: (turn: number) => void; onBack?: () => void}) {
  const box = useRef<HTMLDivElement>(null);
  const [isResumed, setResumed] = useState(false);
  const found = chat.turns.flatMap((item, i) => (hits(item.text, query) ? [i] : []));
  const place = found.indexOf(turn);
  const step = (by: number) => found.length > 0 && onTurn(found[(Math.max(0, place) + by + found.length) % found.length]);

  useEffect(() => setResumed(false), [chat.id]);
  useLayoutEffect(() => {
    const target = box.current?.querySelector<HTMLElement>(\`[data-turn="\${turn}"]\`);
    if (box.current && target) {
      box.current.scrollTop = target.offsetTop - box.current.clientHeight / 2 + target.offsetHeight / 2;
    }
  }, [chat.id, turn]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !(event.target instanceof HTMLInputElement)) {
        step(event.shiftKey ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <section aria-label={chat.title} {...stylex.props(s.paper)}>
      <header {...stylex.props(s.head)}>
        {onBack && <IconButton label="Back to results" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />}
        <span {...stylex.props(s.grow)}>
          <Heading level={4} accessibilityLevel={2} maxLines={1}>
            {chat.title}
          </Heading>
          <span {...stylex.props(s.small, s.headMeta, s.truncate)}>
            {chat.date}, {MODELS[chat.model]}, {chat.tags.map(tag => TAGS[tag]).join(' and ')}
          </span>
        </span>
        {found.length > 0 && (
          <span {...stylex.props(s.finder)}>
            <span {...stylex.props(s.small)} role="status">
              {place >= 0 ? place + 1 : '–'} of {found.length}
            </span>
            <IconButton label="Previous match" size="sm" variant="ghost" icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => step(-1)} />
            <IconButton label="Next match" size="sm" variant="ghost" icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => step(1)} />
          </span>
        )}
      </header>
      <div {...stylex.props(s.body)}>
        <div ref={box} tabIndex={0} role="log" aria-label="Messages" {...stylex.props(s.turns)}>
          {chat.turns.map((item, i) => (
            <Message key={i} index={i} turn={item} want={query.want} isNow={i === turn} isHit={found.includes(i)} />
          ))}
        </div>
        <nav aria-label="Jump to a message" {...stylex.props(s.rail)}>
          {chat.turns.map((item, i) => (
            <Tick key={i} index={i} length={item.text.length} isNow={i === turn} isHit={found.includes(i)} onPick={onTurn} />
          ))}
        </nav>
      </div>
      <footer {...stylex.props(s.foot)}>
        <span {...stylex.props(s.grow, s.small)} role="status">
          {isResumed ? 'Open in the chat window. The reply starts from this message.' : \`Message \${turn + 1} of \${chat.turns.length}\`}
        </span>
        <span {...stylex.props(s.keys, s.small)}>
          Next match <Kbd keys="N" />
        </span>
        <Button label="Continue from here" size="sm" variant="primary" isDisabled={isResumed} endContent={<Icon icon={ArrowRightIcon} size="xsm" color="inherit" />} onClick={() => setResumed(true)} />
      </footer>
    </section>
  );
}

// ============= PAGE =============

const TRIES = ['rollback', '"roll back" -release', 'migration -staging', 'invoice'];

export default function AiChatSessionSearch() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const isMid = useMediaQuery('(max-width: 1159px)');
  const [text, setText] = useState('rollback');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [open, setOpen] = useState<{id: string; turn: number}>({id: 'checkout', turn: 3});
  const [isReading, setReading] = useState(false);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const query = useMemo(() => readQuery(text), [text]);
  const isBlank = query.want.length === 0;
  const all = useMemo<Match[]>(
    () =>
      CHATS.flatMap(chat => {
        const inTurns = chat.turns.flatMap((turn, i) => (hits(turn.text, query) ? [{chat, turn: i, key: \`\${chat.id}-\${i}\`}] : []));
        return inTurns.length === 0 && hits(chat.title, query) ? [{chat, turn: 0, key: \`\${chat.id}-0\`}] : inTurns;
      }),
    [query],
  );
  const shown = useMemo(() => all.filter(match => passes(match.chat, filters)), [all, filters]);
  const groups = CHATS.filter(chat => shown.some(match => match.chat === chat)).map(chat => ({chat, rows: shown.filter(match => match.chat === chat)}));
  const recent = CHATS.filter(chat => passes(chat, filters));
  const openChat = CHATS.find(chat => chat.id === open.id) ?? CHATS[0];
  const isInResults = isBlank || shown.some(match => match.chat.id === open.id);
  const filterCount = (filters.week !== null || filters.range !== 'any' ? 1 : 0) + filters.models.length + filters.tags.length;

  // Keep the open chat inside the results: when it drops out, move to the first match.
  useEffect(() => {
    if (!isBlank && shown.length > 0 && !shown.some(match => match.chat.id === open.id && match.turn === open.turn)) {
      const same = shown.find(match => match.chat.id === open.id) ?? shown[0];
      setOpen({id: same.chat.id, turn: same.turn});
    }
    // Only a new result list moves the reader. Jumping around inside a chat does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, isBlank]);

  const pick = (id: string, turn: number) => {
    setOpen({id, turn});
    setReading(true);
  };
  const move = (by: number) => {
    if (shown.length === 0) return;
    const at = shown.findIndex(match => match.chat.id === open.id && match.turn === open.turn);
    const next = shown[(at + by + shown.length) % shown.length];
    setOpen({id: next.chat.id, turn: next.turn});
    requestAnimationFrame(() => list.current?.querySelector(\`[data-key="\${next.key}"]\`)?.scrollIntoView({block: 'nearest'}));
  };
  const onKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      setReading(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setText('');
    }
  };

  const total = \`\${shown.length} \${shown.length === 1 ? 'message' : 'messages'} in \${groups.length} \${groups.length === 1 ? 'chat' : 'chats'}\`;
  const chips: {id: string; label: string; clear: FilterState}[] = [
    ...(filters.week !== null
      ? [{id: 'week', label: filters.week === 0 ? 'This week' : filters.week === 1 ? 'Last week' : \`\${filters.week} weeks ago\`, clear: {...filters, week: null}}]
      : filters.range !== 'any'
        ? [{id: 'range', label: RANGES.find(range => range.id === filters.range)?.label ?? '', clear: {...filters, range: 'any'}}]
        : []),
    ...filters.models.map(id => ({id, label: MODELS[id], clear: {...filters, models: filters.models.filter(other => other !== id)}})),
    ...filters.tags.map(id => ({id, label: TAGS[id], clear: {...filters, tags: filters.tags.filter(other => other !== id)}})),
  ];
  const facets = <Filters matches={isBlank ? CHATS.map(chat => ({chat, turn: 0, key: chat.id})) : all} filters={filters} onChange={setFilters} />;

  let listing: ReactNode;
  if (isBlank) {
    listing = (
      <>
        <div {...stylex.props(s.recentHead)}>Try</div>
        <ul {...stylex.props(s.tips)}>
          {TRIES.map(sample => (
            <li key={sample}>
              <Tap
                xstyle={s.tip}
                onClick={() => {
                  setText(sample);
                  field.current?.focus();
                }}>
                <Icon icon={SearchIcon} size="sm" color="secondary" />
                {sample}
              </Tap>
            </li>
          ))}
        </ul>
        <div {...stylex.props(s.recentHead)} style={{paddingTop: 20, paddingBottom: 4}}>
          Recent chats
        </div>
        {recent.map(chat => (
          <Tap key={chat.id} xstyle={[s.row, chat.id === open.id && s.rowOn]} style={{gridTemplateColumns: 'minmax(0, 1fr) auto'}} onClick={() => pick(chat.id, 0)}>
            <span {...stylex.props(s.truncate)}>{chat.title}</span>
            <span {...stylex.props(s.small)}>{chat.date}</span>
          </Tap>
        ))}
      </>
    );
  } else if (shown.length === 0) {
    listing = (
      <div {...stylex.props(s.none)}>
        <EmptyState
          icon={<Icon icon={SearchXIcon} size="lg" color="secondary" />}
          title={\`Nothing matches “\${text.trim()}”\`}
          description={all.length > 0 ? \`Your filters hide \${all.length} \${all.length === 1 ? 'message' : 'messages'}.\` : 'Try fewer words, or one word from the reply you remember.'}
          actions={all.length > 0 ? <Button label="Clear filters" variant="secondary" onClick={() => setFilters(NO_FILTERS)} /> : <Button label="Clear search" variant="secondary" onClick={() => setText('')} />}
        />
      </div>
    );
  } else {
    listing = groups.map(({chat, rows}) => (
      <section key={chat.id} aria-label={chat.title} {...stylex.props(s.group)}>
        <div {...stylex.props(s.groupHead)}>
          <h2 {...stylex.props(s.groupTitle, s.truncate)}>
            <Marked text={chat.title} want={query.want} />
          </h2>
          <span {...stylex.props(s.small, s.meta)}>
            {chat.date}
            {!isPhone && \`, \${MODELS[chat.model]}\`}
          </span>
        </div>
        {rows.map(match => {
          const turn = chat.turns[match.turn];
          const isOn = chat.id === open.id && match.turn === open.turn && !isPhone;
          return (
            <Tap key={match.key} data-key={match.key} aria-current={isOn || undefined} xstyle={[s.row, isOn && s.rowOn]} onClick={() => pick(chat.id, match.turn)}>
              <span {...stylex.props(s.small)} style={{lineHeight: '21px'}}>
                {turn.who === 'you' ? 'You' : 'Halden'}
              </span>
              <span {...stylex.props(s.clip)}>
                <Marked text={snippet(turn.text, query.want, 150)} want={query.want} />
              </span>
            </Tap>
          );
        })}
      </section>
    ));
  }

  const reader = isInResults ? <Reader chat={openChat} turn={open.turn} query={query} onTurn={turn => setOpen({id: open.id, turn})} onBack={isPhone ? () => setReading(false) : undefined} /> : null;

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <h1 {...stylex.props(s.brand)} style={{margin: 0, fontSize: 'inherit'}} aria-label="Halden search">
                <HaldenMark />
                <span {...stylex.props(s.brandName)}>Halden</span>
              </h1>
              <label {...stylex.props(s.search)}>
                <Icon icon={SearchIcon} size="md" color="secondary" />
                <input ref={field} type="search" aria-label="Search every chat" placeholder={isPhone ? 'Search every chat' : 'Search every chat. Use "quotes" for a phrase'} value={text} onChange={event => setText(event.target.value)} onKeyDown={onKey} autoComplete="off" spellCheck={false} {...stylex.props(s.field)} />
                {!isBlank && (
                  <span {...stylex.props(s.small, s.tally)} role="status">
                    {total}
                  </span>
                )}
                {text !== '' && (
                  <IconButton
                    label="Clear search"
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={XIcon} size="sm" />}
                    onClick={() => {
                      setText('');
                      field.current?.focus();
                    }}
                  />
                )}
              </label>
              {isMid && <Button label={filterCount > 0 ? \`Filters, \${filterCount} on\` : 'Filters'} variant={filterCount > 0 ? 'secondary' : 'ghost'} isIconOnly={isPhone} icon={<Icon icon={SlidersHorizontalIcon} size="sm" />} onClick={() => setSheetOpen(true)} />}
            </div>
          </LayoutHeader>
        }
        start={
          isMid ? undefined : (
            <LayoutPanel width={232} padding={0} hasDivider={false} label="Filters">
              {facets}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={list} {...stylex.props(s.results)}>
              {(chips.length > 0 || (isPhone && !isBlank)) && (
                <div {...stylex.props(s.applied)}>
                  {isPhone && !isBlank && <span {...stylex.props(s.small)}>{total}</span>}
                  {chips.map(chip => (
                    <Tap key={chip.id} aria-label={\`Remove filter: \${chip.label}\`} xstyle={s.chip} onClick={() => setFilters(chip.clear)}>
                      {chip.label}
                      <Icon icon={XIcon} size="xsm" color="inherit" />
                    </Tap>
                  ))}
                  {chips.length > 1 && <Button label="Clear all" size="sm" variant="ghost" onClick={() => setFilters(NO_FILTERS)} />}
                </div>
              )}
              {listing}
            </div>
          </LayoutContent>
        }
        end={
          isPhone ? undefined : (
            <LayoutPanel width={isMid ? '50%' : '46%'} padding={0} hasDivider={false} isScrollable={false} label="Open chat">
              <div {...stylex.props(s.reader)}>{reader}</div>
            </LayoutPanel>
          )
        }
      />
      {isPhone && isReading && reader && <div {...stylex.props(s.reader, s.overlay)}>{reader}</div>}
      <BottomSheet label="Filters" isOpen={isSheetOpen && isMid} onOpenChange={setSheetOpen} padding={4}>
        {isMid && facets}
        <Button label={isBlank ? 'Done' : \`Show \${total}\`} variant="primary" width="100%" onClick={() => setSheetOpen(false)} />
      </BottomSheet>
    </div>
  );
}
`;export{e as default};