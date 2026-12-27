var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * The first screen of an AI workspace, before anything has been asked ("Marlow").
 *
 * Frame: top bar (60px) with the workspace switcher | one centered column:
 * greeting, composer, chats to pick up, skills to start from. Sending turns the
 * same page into the chat, with the composer moved to the bottom.
 *
 * Interaction contract:
 *   workspace  changes the chats, the skills and the project the work runs in
 *   machine    shows live load. A sleeping machine wakes when you pick it, and a
 *              message sent meanwhile waits for it
 *   skill      writes its prompt and selects the part to fill in. A skill that
 *              needs a Mac moves the work to one and says so
 *   card       answers or reopens a chat; ones that need you come first
 *
 * Responsive contract:
 * - >=760px: cards in three columns, skills in two.
 * - <760px: cards become rows with a small picture, skills become one list, and
 *   the model and machine buttons keep only their names.
 *
 * Container policy: the composer is the one raised surface. Cards are pictures
 * with a caption, not boxes.
 *
 * Fixture policy: fixed workspaces, machines and load. Waking and replies run on
 * short timers.
 */

import {useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {Spinner} from '@astryxdesign/core/Spinner';
import {ArrowUpIcon, BugIcon, ChartColumnIcon, CheckIcon, ChevronDownIcon, FileTextIcon, GitPullRequestIcon, ImageIcon, LanguagesIcon, LaptopIcon, MailIcon, MessageCircleQuestionIcon, PaperclipIcon, PlusIcon, ServerIcon, SmartphoneIcon, TableIcon, XIcon} from 'lucide-react';

// ============= WORKSPACES =============

type Picture = 'diff' | 'chart' | 'doc' | 'table' | 'phone' | 'mail';

interface Recent {
  id: string;
  title: string;
  picture: Picture;
  when: string;
  /** What the chat needs from you. */
  needs?: string;
  last: string;
}
interface Skill {
  id: string;
  name: string;
  note: string;
  icon: IconType;
  /** The part in [brackets] is selected, ready to type over. */
  prompt: string;
  needsMac?: boolean;
}
interface Workspace {
  id: string;
  name: string;
  people: string;
  project: string;
  tone: string;
  recents: Recent[];
  skills: Skill[];
}

const WORKSPACES: Workspace[] = [
  {
    id: 'storefront',
    name: 'Storefront',
    people: '12 people',
    project: 'northwind/storefront',
    tone: 'var(--m-sun)',
    recents: [
      {id: 'cart', title: 'Remove the old cart', picture: 'diff', when: '4 min ago', needs: 'Delete 14 files?', last: 'Nothing imports these 14 files, and all 212 tests pass without them. Shall I delete them?'},
      {id: 'numbers', title: 'Monday numbers', picture: 'chart', when: '1 h ago', last: 'Orders are up 6% on last week. Refunds are flat at 1.9%, and most of them are the blue travel mug.'},
      {id: 'offline', title: 'Lists that work offline', picture: 'phone', when: 'Yesterday', last: 'Lists open with no signal now. Next is the queue that sends changes once the phone is back online.'},
    ],
    skills: [
      {id: 'review', name: 'Review a branch', note: 'Problems first, style last', icon: GitPullRequestIcon, prompt: 'Review [fix/retry-key] against main. Tell me what would break for a shopper.'},
      {id: 'bug', name: 'Track down a bug', note: 'From a report to the line of code', icon: BugIcon, prompt: 'A shopper says [the coupon was applied twice]. Find out how, and show me the line.'},
      {id: 'phone', name: 'Try it on a phone', note: 'Taps through the app and films it', icon: SmartphoneIcon, prompt: 'Open the app on an iPhone and [buy one blue travel mug]. Film it, and note anything slow.', needsMac: true},
      {id: 'chart', name: 'Chart a number', note: 'Ask in words, get a chart', icon: ChartColumnIcon, prompt: 'Chart [refunds by product] for the last eight weeks. Point out anything odd.'},
      {id: 'notes', name: 'Write release notes', note: 'Only what people can see', icon: FileTextIcon, prompt: 'Write release notes for everything since [6.0]. The reader is a shopper.'},
      {id: 'translate', name: 'Translate the app', note: 'Keeps every line short enough', icon: LanguagesIcon, prompt: 'Translate the checkout screens into [Japanese]. Keep each line short enough to fit.'},
    ],
  },
  {
    id: 'support',
    name: 'Support',
    people: '5 people',
    project: 'northwind/help-center',
    tone: 'var(--m-leaf)',
    recents: [
      {id: 'chipped', title: 'Replies about chipped mugs', picture: 'mail', when: '20 min ago', needs: 'Send 31 replies?', last: 'I wrote 31 replies, each with the customer’s own order number and refund date. Shall I send them?'},
      {id: 'topics', title: 'What people asked in June', picture: 'table', when: 'Friday', last: 'Late parcels are first at 28%, then refunds at 19%. Questions about sizes halved after the new size guide.'},
      {id: 'guide', title: 'Rewrite the returns page', picture: 'doc', when: 'Thursday', last: 'The page is 180 words, down from 410. The first line now says how long a refund takes.'},
    ],
    skills: [
      {id: 'reply', name: 'Draft a reply', note: 'Answers in the first sentence', icon: MailIcon, prompt: 'Reply to the customer on order [81-2204]. They want to know when the refund arrives.'},
      {id: 'why', name: 'Find the common question', note: 'Groups tickets by what people need', icon: MessageCircleQuestionIcon, prompt: 'Group the tickets from [this week] by what people needed, with a count for each.'},
      {id: 'page', name: 'Update a help page', note: 'Shorter, and checked against the app', icon: FileTextIcon, prompt: 'Update the help page about [changing an address]. Check every step in the app.'},
      {id: 'sheet', name: 'Clean up a sheet', note: 'Fixes dates, names and doubles', icon: TableIcon, prompt: 'Clean up [refunds-june.csv]. Fix the dates and remove doubles. List what you changed.'},
    ],
  },
  {
    id: 'personal',
    name: 'Personal',
    people: 'Only you',
    project: 'nadia/notes',
    tone: 'var(--m-sky)',
    recents: [
      {id: 'lisbon', title: 'Four days in Lisbon', picture: 'doc', when: 'Sunday', last: 'I kept both mornings free. The tile museum is closed on Mondays, so it moved to Tuesday.'},
      {id: 'budget', title: 'Kitchen budget', picture: 'table', when: '3 July', last: 'You are $640 under. The largest item left to pay is the worktop, due on 22 July.'},
    ],
    skills: [
      {id: 'plan', name: 'Plan a trip', note: 'One page, with opening hours checked', icon: FileTextIcon, prompt: 'Plan [a weekend in Porto]. One page. Check that everything is open.'},
      {id: 'compare', name: 'Compare prices', note: 'A table with one clear pick', icon: TableIcon, prompt: 'Compare [three quiet dishwashers] in a table, and pick one.'},
      {id: 'photo', name: 'Fix a photo', note: 'Straighten, brighten, crop', icon: ImageIcon, prompt: 'Straighten and brighten [the photo I attach]. Keep it natural.'},
      {id: 'letter', name: 'Write a letter', note: 'Plain, polite and short', icon: MailIcon, prompt: 'Write to [my landlord] about the broken heating. Keep it short and polite.'},
    ],
  },
];

// ============= MODELS AND MACHINES =============

const MODELS = [
  {id: 'quick', name: 'Marlow Quick', note: 'Short answers in a second or two'},
  {id: 'main', name: 'Marlow', note: 'Right for most work'},
  {id: 'max', name: 'Marlow Max', note: 'Long, hard problems. Costs 4 times as much'},
];

interface Machine {
  id: string;
  name: string;
  spec: string;
  icon: IconType;
  isMac: boolean;
  isAsleep: boolean;
  /** Load over the last minute, 0 to 100. */
  load: number[];
}
const MACHINES: Machine[] = [
  {id: 'studio', name: 'Mac Studio', spec: 'macOS, 64 GB', icon: LaptopIcon, isMac: true, isAsleep: false, load: [18, 22, 20, 31, 44, 38, 27, 24, 21, 26, 33, 24]},
  {id: 'cloud', name: 'Cloud, small', spec: 'Linux, 16 GB', icon: ServerIcon, isMac: false, isAsleep: false, load: [62, 70, 74, 71, 80, 86, 83, 79, 88, 91, 84, 87]},
  {id: 'large', name: 'Cloud, large', spec: 'Linux, 128 GB', icon: ServerIcon, isMac: false, isAsleep: true, load: []},
];

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-text-primary)'};
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Ink does the work. Saffron is the sunrise, and marks what is waiting for you. */
const theme = {
  '--color-accent': 'light-dark(#23211C, #F3EFE4)',
  '--color-text-accent': 'light-dark(#23211C, #F3EFE4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B1A16)',
  '--color-accent-muted': 'light-dark(rgba(35, 33, 28, 0.07), rgba(243, 239, 228, 0.10))',
  '--color-background-body': 'light-dark(#FAF8F3, #131210)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E1C19)',
  '--color-background-card': 'light-dark(#FFFFFF, #1E1C19)',
  '--color-background-popover': 'light-dark(#FFFFFF, #27251F)',
  '--color-text-secondary': 'light-dark(#625D52, #AEA899)',
  '--color-icon-secondary': 'light-dark(#625D52, #AEA899)',
  '--color-border-emphasized': 'light-dark(#DED7C8, #47433A)',
  '--m-sun': 'light-dark(#EFA00B, #F6B73C)',
  '--m-sun-text': 'light-dark(#8A5600, #F6C667)',
  '--m-leaf': 'light-dark(#4F8A5B, #86C292)',
  '--m-sky': 'light-dark(#4C7FB0, #8DBBE6)',
  '--m-bad': 'light-dark(#C24A38, #F39580)',
  '--m-tile': 'light-dark(#EFEBE1, #211F1B)',
  '--m-sheet': 'light-dark(#FFFFFF, #302D27)',
  '--m-line': 'light-dark(#D9D3C5, #4A463D)',
  '--m-turn': 'light-dark(#EDE8DC, #2A2822)',
  '--m-shadow': 'light-dark(rgba(70, 52, 16, 0.10), rgba(0, 0, 0, 0.45))',
} as CSSProperties;

const land = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});
const dawn = stylex.keyframes({from: {transform: 'translateY(16px)'}, to: {transform: 'none'}});

const s = stylex.create({
  root: {display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: 2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  needs: {color: 'var(--m-sun-text)', fontWeight: 600},

  bar: {display: 'flex', alignItems: 'center', gap: 6, height: 60, flexShrink: 0, paddingInline: {default: 20, [PHONE]: 12}},
  mark: {width: 28, height: 28, flexShrink: 0},
  switcher: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, paddingInline: 10, borderRadius: 18, fontWeight: 600, minWidth: 0, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', '[aria-expanded=true]': 'var(--color-overlay-hover)'}},
  tone: (color: string) => ({backgroundColor: color}),
  toneDot: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  me: {display: 'grid', placeItems: 'center', width: 32, height: 32, marginInlineStart: 6, borderRadius: 16, backgroundColor: 'var(--m-turn)', fontSize: '0.8125rem', fontWeight: 600},

  // ---- landing ----
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  column: {width: '100%', maxWidth: 824, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, boxSizing: 'border-box'},
  hello: {display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingTop: {default: 'clamp(12px, 5vh, 72px)', [PHONE]: 12}, paddingBottom: {default: 28, [PHONE]: 20}},
  sunrise: {width: 64, height: 36, overflow: 'hidden', display: 'block'},
  sun: {animationName: {default: dawn, [CALM]: 'none'}, animationDuration: '900ms', animationTimingFunction: EASE},
  greeting: {margin: 0, marginTop: 14, fontSize: {default: '2.25rem', [PHONE]: '1.75rem'}, lineHeight: {default: '44px', [PHONE]: '36px'}, fontWeight: 600, letterSpacing: '-0.025em', textWrap: 'balance'},

  // ---- composer ----
  composer: {position: 'relative', borderRadius: 24, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 10px 36px var(--m-shadow)', ':has(textarea:focus)': '0 0 0 1.5px var(--color-text-primary), 0 10px 36px var(--m-shadow)'}},
  field: {display: 'block', width: '100%', boxSizing: 'border-box', margin: 0, paddingInline: 20, paddingTop: 18, paddingBottom: 6, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1.0625rem', lineHeight: '26px', '::placeholder': {color: 'var(--color-text-secondary)'}, '::selection': {backgroundColor: 'var(--m-sun)', color: '#1B1400'}},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingInline: 14, paddingTop: 14},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, paddingInlineStart: 10, paddingInlineEnd: 4, borderRadius: 10, backgroundColor: 'var(--color-accent-muted)', fontSize: '0.8125rem', fontWeight: 600, maxWidth: '100%'},
  chipX: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 7, color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  controls: {display: 'flex', alignItems: 'center', gap: 2, paddingInline: 10, paddingBottom: 10, paddingTop: 4},
  pick: {display: 'inline-flex', alignItems: 'center', gap: 7, height: 34, paddingInline: {default: 11, [PHONE]: 8}, borderRadius: 17, minWidth: 0, whiteSpace: 'nowrap', fontWeight: 500, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', '[aria-expanded=true]': 'var(--color-overlay-hover)'}},
  send: {display: 'grid', placeItems: 'center', width: 38, height: 38, marginInlineStart: 'auto', flexShrink: 0, borderRadius: 19, color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', opacity: {default: 1, ':disabled': 0.28}, cursor: {default: 'pointer', ':disabled': 'default'}},
  under: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 24, marginTop: 10, textAlign: 'center'},

  // ---- machines ----
  menu: {display: 'flex', flexDirection: 'column', gap: 2},
  machine: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) 76px 16px', alignItems: 'center', columnGap: 12, width: '100%', boxSizing: 'border-box', minHeight: 52, paddingInline: 10, paddingBlock: 6, borderRadius: 12, outlineOffset: -2, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  meter: {display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2},
  dot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0, backgroundColor: 'var(--m-leaf)'},
  dotBusy: {backgroundColor: 'var(--m-sun)'},
  space: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) 16px', alignItems: 'center', columnGap: 12, width: '100%', boxSizing: 'border-box', minHeight: 48, paddingInline: 10, borderRadius: 12, outlineOffset: -2, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},

  // ---- pick up ----
  section: {marginTop: {default: 36, [PHONE]: 28}},
  sectionName: {margin: 0, marginBottom: 12, fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},
  cards: {listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 20, [PHONE]: 6}},
  card: {'--rise': {default: '0px', ':hover': '-3px'}, display: {default: 'block', [PHONE]: 'grid'}, gridTemplateColumns: '104px minmax(0, 1fr)', columnGap: 14, alignItems: 'center', width: '100%', borderRadius: 16},
  picture: {position: 'relative', display: 'block', height: {default: 116, [PHONE]: 56}, borderRadius: {default: 14, [PHONE]: 10}, overflow: 'hidden', backgroundColor: 'var(--m-tile)', '::after': {content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: 'inset 0 0 0 1px var(--color-border)'}},
  drawing: {display: 'block', width: '100%', height: '100%', transform: 'translateY(var(--rise))', transitionProperty: 'transform', transitionDuration: {default: '240ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  caption: {display: 'block', marginTop: {default: 10, [PHONE]: 0}, minWidth: 0},

  // ---- skills ----
  skills: {listStyle: 'none', margin: 0, padding: 0, paddingBottom: 40, display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 44},
  skill: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center', width: 'calc(100% + 24px)', marginInline: -12, minHeight: 56, paddingInline: 12, borderRadius: 14, boxSizing: 'border-box', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  skillOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},

  // ---- chat ----
  log: {display: 'flex', flexDirection: 'column', gap: 18, paddingBlock: 28},
  you: {alignSelf: 'flex-end', maxWidth: '84%', paddingBlock: 10, paddingInline: 16, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--m-turn)', fontSize: '0.9375rem', lineHeight: '24px', whiteSpace: 'pre-wrap', textWrap: 'pretty', overflowWrap: 'anywhere', animationName: {default: land, [CALM]: 'none'}, animationDuration: '260ms', animationTimingFunction: EASE},
  ai: {maxWidth: 640, fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty', animationName: {default: land, [CALM]: 'none'}, animationDuration: '260ms', animationTimingFunction: EASE},
  steps: {listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column'},
  step: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 30},
  stepWait: {color: 'var(--color-text-secondary)'},
  stepMark: {display: 'grid', placeItems: 'center', width: 18, height: 18},
  answers: {display: 'flex', gap: 8, marginTop: 14},
  dock: {flexShrink: 0, paddingBottom: {default: 18, [PHONE]: 10}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function MarlowMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M5 17a9 9 0 0 1 18 0Z" style={{fill: 'var(--m-sun)'}} />
      <path d="M3 20.500h22M8 24.500h12" fill="none" strokeWidth="2.200" strokeLinecap="round" style={{stroke: 'var(--color-text-primary)'}} />
    </svg>
  );
}

/** The sun comes up once, when the page opens. */
function Sunrise() {
  return (
    <svg viewBox="0 0 64 36" aria-hidden="true" {...stylex.props(s.sunrise)}>
      <g {...stylex.props(s.sun)}>
        <path d="M16 33a16 16 0 0 1 32 0Z" style={{fill: 'var(--m-sun)'}} />
        <path d="M32 3v6M10.800 11.800l4.200 4.200M53.200 11.800 49 16M2.500 32h5M56.500 32h5" fill="none" strokeWidth="2.400" strokeLinecap="round" style={{stroke: 'var(--m-sun)'}} />
      </g>
    </svg>
  );
}

const sheet = {fill: 'var(--m-sheet)'};
const line = {fill: 'var(--m-line)'};

/** A small drawing of what the chat made. */
function Drawing(props: {kind: Picture; tone: string}) {
  const ink = {fill: props.tone};
  const drawings: Record<Picture, ReactNode> = {
    diff: (
      <>
        <rect x="42" y="22" width="156" height="110" rx="8" style={sheet} />
        {[0, 1, 2, 3, 4].map(i => (
          <rect key={i} x="56" y={36 + i * 15} width={[78, 112, 94, 120, 62][i]} height="7" rx="3.500" style={i === 1 || i === 2 ? {fill: 'var(--m-bad)', opacity: 0.55} : i === 3 ? {fill: 'var(--m-leaf)', opacity: 0.7} : line} />
        ))}
      </>
    ),
    chart: (
      <>
        <rect x="34" y="20" width="172" height="112" rx="8" style={sheet} />
        {[30, 38, 34, 46, 52, 48, 62].map((h, i) => (
          <rect key={i} x={50 + i * 20.500} y={100 - h} width="13" height={h} rx="3" style={i === 6 ? ink : line} />
        ))}
      </>
    ),
    doc: (
      <>
        <rect x="68" y="18" width="104" height="120" rx="8" style={sheet} />
        <rect x="82" y="33" width="52" height="9" rx="4.500" style={ink} />
        {[72, 76, 64, 74, 40].map((w, i) => (
          <rect key={i} x="82" y={54 + i * 13} width={w} height="5" rx="2.500" style={line} />
        ))}
      </>
    ),
    table: (
      <>
        <rect x="34" y="24" width="172" height="110" rx="8" style={sheet} />
        {[0, 1, 2, 3].map(row => (
          <g key={row}>
            <rect x="48" y={39 + row * 19} width={[56, 44, 62, 50][row]} height="7" rx="3.500" style={line} />
            <rect x="126" y={39 + row * 19} width={[66, 45, 30, 18][row]} height="7" rx="3.500" style={row === 0 ? ink : line} />
          </g>
        ))}
      </>
    ),
    phone: (
      <>
        <rect x="88" y="16" width="64" height="130" rx="13" style={sheet} />
        <rect x="108" y="22" width="24" height="5" rx="2.500" style={line} />
        {[0, 1, 2].map(i => (
          <g key={i}>
            <rect x="97" y={38 + i * 22} width="13" height="13" rx="4" style={i === 0 ? ink : line} />
            <rect x="116" y={41 + i * 22} width={[28, 22, 26][i]} height="6" rx="3" style={line} />
          </g>
        ))}
      </>
    ),
    mail: (
      <>
        <rect x="60" y="16" width="136" height="80" rx="8" style={{...sheet, opacity: 0.55}} />
        <rect x="50" y="27" width="136" height="80" rx="8" style={{...sheet, opacity: 0.75}} />
        <rect x="40" y="38" width="136" height="90" rx="8" style={sheet} />
        <circle cx="57" cy="55" r="7" style={ink} />
        {[84, 104, 96, 60].map((w, i) => (
          <rect key={i} x={i === 0 ? 72 : 50} y={52 + i * 14 + (i > 0 ? 4 : 0)} width={i === 0 ? 60 : w} height="6" rx="3" style={line} />
        ))}
      </>
    ),
  };
  return (
    <svg viewBox="0 0 240 116" preserveAspectRatio="xMidYMin slice" aria-hidden="true" {...stylex.props(s.drawing)}>
      {drawings[props.kind]}
    </svg>
  );
}

function Load(props: {values: number[]}) {
  const now = props.values[props.values.length - 1];
  const points = props.values.map((value, i) => \`\${(i / (props.values.length - 1)) * 72 + 2},\${20 - (value / 100) * 17}\`).join(' ');
  return (
    <svg width="76" height="22" viewBox="0 0 76 22" role="img" aria-label={\`Load \${now} percent\`}>
      <polyline points={points} fill="none" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" style={{stroke: now > 75 ? 'var(--m-sun)' : 'var(--m-leaf)'}} />
    </svg>
  );
}

function MachineRow(props: {machine: Machine; isOn: boolean; state: 'ready' | 'asleep' | 'waking'; onPick: () => void}) {
  const {machine} = props;
  const now = machine.load[machine.load.length - 1];
  return (
    <Tap role="radio" aria-checked={props.isOn} xstyle={s.machine} onClick={props.onPick}>
      <Icon icon={machine.icon} size="sm" color="secondary" />
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(props.isOn && s.strong)}>{machine.name}</span>
        <span {...stylex.props(s.small, s.truncate)}>{machine.spec}</span>
      </span>
      <span {...stylex.props(s.meter, s.small)}>
        {props.state === 'waking' ? (
          'Waking'
        ) : props.state === 'asleep' ? (
          'Asleep'
        ) : (
          <>
            {machine.load.length > 0 && <Load values={machine.load} />}
            {now === undefined ? 'Free' : now > 75 ? 'Busy' : 'Mostly free'}
          </>
        )}
      </span>
      {props.isOn && <Icon icon={CheckIcon} size="sm" />}
    </Tap>
  );
}

function RecentCard(props: {recent: Recent; tone: string; onOpen: () => void}) {
  const {recent} = props;
  return (
    <li>
      <Tap xstyle={s.card} onClick={props.onOpen}>
        <span {...stylex.props(s.picture)}>
          <Drawing kind={recent.picture} tone={props.tone} />
        </span>
        <span {...stylex.props(s.caption)}>
          <span {...stylex.props(s.strong, s.truncate)}>{recent.title}</span>
          <span {...stylex.props(s.small, s.truncate, recent.needs !== undefined && s.needs)}>{recent.needs ?? recent.when}</span>
        </span>
      </Tap>
    </li>
  );
}

function SkillRow(props: {skill: Skill; isOn: boolean; moves: boolean; onPick: () => void}) {
  return (
    <li>
      <Tap aria-pressed={props.isOn} xstyle={[s.skill, props.isOn && s.skillOn]} onClick={props.onPick}>
        <Icon icon={props.skill.icon} size="sm" color="secondary" />
        <span {...stylex.props(s.grow)}>
          <span {...stylex.props(s.strong, s.truncate)}>{props.skill.name}</span>
          <span {...stylex.props(s.small, s.truncate)}>{props.skill.note}</span>
        </span>
        {props.moves && <span {...stylex.props(s.small)}>Needs a Mac</span>}
      </Tap>
    </li>
  );
}

// ============= PAGE =============

interface Turn {
  id: number;
  who: 'you' | 'ai';
  text: string;
  asks?: boolean;
}

export default function AiChatWorkspaceLanding() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [workspaceId, setWorkspaceId] = useState('storefront');
  const [extra, setExtra] = useState<Record<string, Recent[]>>({});
  const [answered, setAnswered] = useState<string[]>([]);
  const [modelId, setModelId] = useState('main');
  const [machineId, setMachineId] = useState('studio');
  const [waking, setWaking] = useState<string | null>(null);
  const [awake, setAwake] = useState<string[]>(['studio', 'cloud']);
  const [isMachineOpen, setMachineOpen] = useState(false);
  const [isSpaceOpen, setSpaceOpen] = useState(false);
  const [text, setText] = useState('');
  const [skillId, setSkillId] = useState<string | null>(null);
  const [hasFile, setFile] = useState(false);
  const [moved, setMoved] = useState(false);
  const [chat, setChat] = useState<{title: string; recentId?: string} | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));
  const say = (turn: Omit<Turn, 'id'>) => setTurns(now => [...now, {...turn, id: nextId.current++}]);

  const workspace = WORKSPACES.find(item => item.id === workspaceId) ?? WORKSPACES[0];
  const model = MODELS.find(item => item.id === modelId) ?? MODELS[1];
  const machine = MACHINES.find(item => item.id === machineId) ?? MACHINES[0];
  const skill = workspace.skills.find(item => item.id === skillId);
  const recents = [...(extra[workspaceId] ?? []), ...workspace.recents].map(recent => (answered.includes(recent.id) ? {...recent, needs: undefined, when: 'Just now'} : recent)).sort((a, b) => Number(b.needs !== undefined) - Number(a.needs !== undefined)).slice(0, 3);
  const isReady = awake.includes(machineId);
  const load = machine.load[machine.load.length - 1] ?? 0;
  const stateOf = (id: string) => (awake.includes(id) ? 'ready' : waking === id ? 'waking' : 'asleep');

  const chooseMachine = (id: string) => {
    setMachineId(id);
    setMachineOpen(false);
    setMoved(false);
    if (!awake.includes(id) && waking !== id) {
      setWaking(id);
      later(() => {
        setAwake(now => [...now, id]);
        setWaking(null);
      }, 3200);
    }
  };
  const chooseSkill = (next: Skill) => {
    const at = next.prompt.indexOf('[');
    const end = next.prompt.indexOf(']') - 1;
    setSkillId(next.id);
    setText(next.prompt.replace(/[[\\]]/g, ''));
    setMoved(false);
    if (next.needsMac && !machine.isMac) {
      setMachineId('studio');
      setMoved(true);
    }
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, end);
      field.current?.scrollIntoView({block: 'center', behavior: 'smooth'});
    });
  };
  const chooseWorkspace = (id: string) => {
    setWorkspaceId(id);
    setSpaceOpen(false);
    setSkillId(null);
    if (skillId) setText('');
  };
  const home = () => {
    setChat(null);
    setTurns([]);
    setProgress(null);
    setText('');
    setSkillId(null);
    setFile(false);
  };
  const openRecent = (recent: Recent) => {
    setChat({title: recent.title, recentId: recent.id});
    setTurns([{id: nextId.current++, who: 'ai', text: recent.last, asks: recent.needs !== undefined}]);
    setProgress(null);
    setText('');
  };
  const send = () => {
    const message = text.trim();
    if (!message) return;
    say({who: 'you', text: message});
    setText('');
    setSkillId(null);
    setFile(false);
    setMoved(false);
    setProgress(0);
    if (!chat) {
      const title = skill?.name ?? (message.length > 40 ? \`\${message.slice(0, 38).trimEnd()}…\` : message);
      setChat({title});
      setExtra(now => ({...now, [workspaceId]: [{id: \`new-\${nextId.current++}\`, title, picture: 'doc', when: 'Just now', last: 'I read the project and I am ready to start.'}, ...(now[workspaceId] ?? [])]}));
    }
  };

  // Work starts once the machine is awake, one step at a time.
  useEffect(() => {
    if (progress === null || !isReady) return;
    const timer = window.setTimeout(() => {
      if (progress < 2) {
        setProgress(progress + 1);
      } else {
        setProgress(null);
        say({who: 'ai', text: 'I have what I need. I will start with the smallest change that could work, then show you the result before I go further.'});
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [progress, isReady]);
  useEffect(() => {
    log.current?.scrollTo({top: log.current.scrollHeight, behavior: 'smooth'});
  }, [turns.length, progress]);
  useEffect(() => {
    const node = field.current;
    if (node) {
      node.style.height = 'auto';
      node.style.height = \`\${Math.min(node.scrollHeight, 208)}px\`;
    }
  }, [text, isPhone, chat]);

  const under = moved ? (
    'This skill needs a Mac, so the work moved to Mac Studio'
  ) : !isReady ? (
    <>
      {machine.name} is waking. You can send now, and it starts in a few seconds
    </>
  ) : load > 75 ? (
    \`\${machine.name} is busy, so this may take longer\`
  ) : (
    \`Works in \${workspace.project}\`
  );

  const composer = (
    <>
      <form
        {...stylex.props(s.composer)}
        onSubmit={event => {
          event.preventDefault();
          send();
        }}>
        {(skill || hasFile) && (
          <div {...stylex.props(s.chips)}>
            {skill && (
              <span {...stylex.props(s.chip)}>
                <Icon icon={skill.icon} size="xsm" color="inherit" />
                <span {...stylex.props(s.truncate)}>{skill.name}</span>
                <Tap
                  aria-label={\`Remove skill: \${skill.name}\`}
                  xstyle={s.chipX}
                  onClick={() => {
                    setSkillId(null);
                    setMoved(false);
                    setText('');
                  }}>
                  <Icon icon={XIcon} size="xsm" color="inherit" />
                </Tap>
              </span>
            )}
            {hasFile && (
              <span {...stylex.props(s.chip)}>
                <Icon icon={ImageIcon} size="xsm" color="inherit" />
                <span {...stylex.props(s.truncate)}>checkout-screen.png</span>
                <Tap aria-label="Remove checkout-screen.png" xstyle={s.chipX} onClick={() => setFile(false)}>
                  <Icon icon={XIcon} size="xsm" color="inherit" />
                </Tap>
              </span>
            )}
          </div>
        )}
        <textarea
          ref={field}
          rows={chat ? 1 : 2}
          aria-label="Message Marlow"
          placeholder={chat ? 'Reply to Marlow' : 'What should we work on?'}
          value={text}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
          {...stylex.props(s.field)}
        />
        <div {...stylex.props(s.controls)}>
          <IconButton label="Attach a file" tooltip="Attach a file" variant="ghost" icon={<Icon icon={PaperclipIcon} size="sm" />} isDisabled={hasFile} onClick={() => setFile(true)} />
          <DropdownMenu
            placement={chat ? 'above' : 'below'}
            menuWidth={296}
            items={MODELS.map(item => ({id: item.id, label: item.name, description: item.note, endContent: item.id === modelId ? <Icon icon={CheckIcon} size="sm" label="Selected" /> : undefined, onClick: () => setModelId(item.id)}))}
            renderTrigger={trigger => (
              <Tap {...trigger} aria-label={\`Model: \${model.name}\`} xstyle={s.pick}>
                {isPhone ? model.name.replace('Marlow ', '') : model.name}
                <Icon icon={ChevronDownIcon} size="xsm" color="secondary" />
              </Tap>
            )}
          />
          <Popover
            label="Where the work runs"
            placement={chat ? 'above' : 'below'}
            width={336}
            padding={2}
            isOpen={isMachineOpen}
            onOpenChange={setMachineOpen}
            content={
              <div role="radiogroup" aria-label="Machine" {...stylex.props(s.menu)}>
                {MACHINES.map(item => (
                  <MachineRow key={item.id} machine={item} isOn={item.id === machineId} state={stateOf(item.id)} onPick={() => chooseMachine(item.id)} />
                ))}
              </div>
            }>
            {trigger => (
              <Tap {...trigger} aria-label={\`Machine: \${machine.name}\`} xstyle={s.pick}>
                {isReady ? <span {...stylex.props(s.dot, load > 75 && s.dotBusy)} /> : <Spinner size="sm" aria-label="Waking" />}
                <span {...stylex.props(s.truncate)}>{machine.name}</span>
                <Icon icon={ChevronDownIcon} size="xsm" color="secondary" />
              </Tap>
            )}
          </Popover>
          <button type="submit" aria-label="Send" disabled={text.trim() === ''} {...stylex.props(s.tap, s.send)}>
            <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
          </button>
        </div>
      </form>
      <div role="status" {...stylex.props(s.under, s.small)}>
        {under}
      </div>
    </>
  );

  const steps = [\`Opening \${workspace.project} on \${machine.name}\`, 'Reading the project', 'Planning the first step'];

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <header {...stylex.props(s.bar)}>
        <MarlowMark />
        <Popover
          label="Workspaces"
          width={280}
          padding={2}
          isOpen={isSpaceOpen}
          onOpenChange={setSpaceOpen}
          content={
            <div role="radiogroup" aria-label="Workspace" {...stylex.props(s.menu)}>
              {WORKSPACES.map(item => (
                <Tap
                  key={item.id}
                  role="radio"
                  aria-checked={item.id === workspaceId}
                  xstyle={s.space}
                  onClick={() => {
                    chooseWorkspace(item.id);
                    if (chat) home();
                  }}>
                  <span {...stylex.props(s.toneDot, s.tone(item.tone))} />
                  <span {...stylex.props(s.grow)}>
                    <span {...stylex.props(item.id === workspaceId && s.strong)}>{item.name}</span>
                    <span {...stylex.props(s.small, s.truncate)}>{item.people}</span>
                  </span>
                  {item.id === workspaceId && <Icon icon={CheckIcon} size="sm" />}
                </Tap>
              ))}
            </div>
          }>
          {trigger => (
            <Tap {...trigger} aria-label={\`Workspace: \${workspace.name}\`} xstyle={s.switcher}>
              <span {...stylex.props(s.toneDot, s.tone(workspace.tone))} />
              <span {...stylex.props(s.truncate)}>{workspace.name}</span>
              <Icon icon={ChevronDownIcon} size="xsm" color="secondary" />
            </Tap>
          )}
        </Popover>
        <span {...stylex.props(s.grow)}>
          {chat && !isPhone && (
            <Heading level={4} accessibilityLevel={1} maxLines={1}>
              {chat.title}
            </Heading>
          )}
        </span>
        {chat && <Button label="New chat" variant="ghost" isIconOnly={isPhone} icon={<Icon icon={PlusIcon} size="sm" />} onClick={home} />}
        <span role="img" aria-label="Nadia Haas" {...stylex.props(s.me)}>
          NH
        </span>
      </header>

      {chat ? (
        <>
          <div ref={log} role="log" aria-label="Conversation" tabIndex={0} {...stylex.props(s.scroll)}>
            <div {...stylex.props(s.column, s.log)}>
              {turns.map(turn => (
                <div key={turn.id} {...stylex.props(turn.who === 'you' ? s.you : s.ai)}>
                  {turn.text}
                  {turn.asks && !answered.includes(chat.recentId ?? '') && (
                    <div {...stylex.props(s.answers)}>
                      {['Yes, go ahead', 'Not yet'].map((label, i) => (
                        <Button
                          key={label}
                          label={label}
                          variant={i === 0 ? 'primary' : 'secondary'}
                          onClick={() => {
                            setAnswered([...answered, chat.recentId ?? '']);
                            say({who: 'you', text: label});
                            later(() => say({who: 'ai', text: i === 0 ? 'Done. Everything went through, and you can undo it for the next 30 days.' : 'I will leave it as it is. Ask me again when you are ready.'}), 1100);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {progress !== null && (
                <ol aria-label="Starting" {...stylex.props(s.steps)}>
                  {!isReady && (
                    <li {...stylex.props(s.step)}>
                      <span {...stylex.props(s.stepMark)}>
                        <Spinner size="sm" aria-label="In progress" />
                      </span>
                      Waking {machine.name}
                    </li>
                  )}
                  {steps.map((step, i) => {
                    if (!isReady || i > progress) {
                      return (
                        <li key={step} {...stylex.props(s.step, s.stepWait)}>
                          <span {...stylex.props(s.stepMark)} />
                          {step}
                        </li>
                      );
                    }
                    return (
                      <li key={step} {...stylex.props(s.step)}>
                        <span {...stylex.props(s.stepMark)}>{i < progress ? <Icon icon={CheckIcon} size="sm" label="Done" /> : <Spinner size="sm" aria-label="In progress" />}</span>
                        {step}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
          <div {...stylex.props(s.dock)}>
            <div {...stylex.props(s.column)}>{composer}</div>
          </div>
        </>
      ) : (
        <main {...stylex.props(s.scroll)}>
          <div {...stylex.props(s.column)}>
            <div {...stylex.props(s.hello)}>
              <Sunrise />
              <h1 {...stylex.props(s.greeting)}>Good morning, Nadia</h1>
            </div>
            {composer}

            <section aria-labelledby="pick-up" {...stylex.props(s.section)}>
              <h2 id="pick-up" {...stylex.props(s.sectionName)}>
                Pick up where you left off
              </h2>
              <ul {...stylex.props(s.cards)}>
                {recents.map(recent => (
                  <RecentCard key={recent.id} recent={recent} tone={workspace.tone} onOpen={() => openRecent(recent)} />
                ))}
              </ul>
            </section>

            <section aria-labelledby="skills" {...stylex.props(s.section)}>
              <h2 id="skills" {...stylex.props(s.sectionName)} style={{marginBottom: 4}}>
                Start with a skill
              </h2>
              <ul {...stylex.props(s.skills)}>
                {workspace.skills.map(item => (
                  <SkillRow key={item.id} skill={item} isOn={item.id === skillId} moves={item.needsMac === true && !machine.isMac} onPick={() => chooseSkill(item)} />
                ))}
              </ul>
            </section>
          </div>
        </main>
      )}
    </div>
  );
}
`;export{e as default};