var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Roster, a people directory profile.
 *
 * Frame: Layout height="fill". A 60px header holds the mark, the reporting
 * path as breadcrumbs, and a person finder. The page below is one scroll: a
 * cover photograph, identity, featured work, a year of work as 52 weekly bars, then tabs beside a 300px
 * column with the reporting line, shared working hours and contact facts.
 *
 * The directory is live. Six people are fully described, so every name in
 * the reporting line, on a project or in the finder opens a real profile.
 * Working hours are computed from both time zones, not typed in.
 *
 * Interaction contract:
 *   week bar   filters Activity to that week; arrow keys move between weeks
 *   legend     keeps one kind of work, in the bars and in the list
 *   follow     changes the button and the follower count
 *   featured   opens the photograph large, with what the work was
 *   skills     your endorsement adds one and can be taken back
 *
 * Responsive contract:
 *   >=1000px  tabs | 300px side column
 *   <1000px   side column moves under the tabs
 *   <640px    smaller portrait beside the name, actions on their own row,
 *             breadcrumbs leave the header; the bars keep all 52 weeks
 *
 * Fixture policy: fixed people and dates, "now" is Tuesday 30 June 2026 at
 * 14:20 UTC. Portraits, covers and featured work are local
 * photographs; four of the faces are cut from one team picture.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {StatusDot, type StatusDotVariant} from '@astryxdesign/core/StatusDot';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Token} from '@astryxdesign/core/Token';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CalendarOffIcon,
  CheckIcon,
  FileTextIcon,
  MapPinIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  PenToolIcon,
  PlusIcon,
  SearchIcon,
  UsersRoundIcon,
  XIcon,
} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'milo' | 'rosa' | 'nadia' | 'theo' | 'ana' | 'jonas';
type Kind = 'design' | 'review' | 'writing';

const KINDS: Record<Kind, {label: string; one: string; icon: IconType; color: string}> = {
  design: {label: 'Design', one: 'design file', icon: PenToolIcon, color: 'var(--pf-design)'},
  review: {label: 'Reviews', one: 'review', icon: MessagesSquareIcon, color: 'var(--pf-review)'},
  writing: {label: 'Writing', one: 'document', icon: FileTextIcon, color: 'var(--pf-writing)'},
};
const KIND_ORDER = Object.keys(KINDS) as Kind[];

interface Highlight {
  /** Weeks before the current one. */
  ago: number;
  /** Monday is 0. */
  day: number;
  kind: Kind;
  title: string;
  detail: string;
}

interface Project {
  name: string;
  role: string;
  status: string;
  tone: StatusDotVariant;
  updated: string;
  people: PersonId[];
}

interface Feature {
  title: string;
  detail: string;
  about: string;
  src: string;
  alt: string;
  focus: string;
}

interface Person {
  name: string;
  first: string;
  role: string;
  team: string;
  city: string;
  /** Hours from UTC, and the working day in local hours. */
  zone: number;
  hours: [number, number];
  manager?: PersonId;
  bio: string;
  more: string;
  handle: string;
  joined: string;
  followers: number;
  /** Typical week, in design, review, writing order. */
  pace: [number, number, number];
  /** First and last week away, counted back from the current one. */
  away?: {from: number; to: number; label: string};
  skills: Array<[string, number]>;
  tips: string[];
  projects: Project[];
  featured?: Feature[];
  highlights: Highlight[];
}

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const PEOPLE: Record<PersonId, Person> = {
  milo: {
    name: 'Milo Hartmann', first: 'Milo', role: 'Staff product designer', team: 'Design Systems', city: 'San Francisco',
    zone: -7, hours: [9, 17.5], manager: 'rosa', handle: 'milo.hartmann', joined: 'March 2019', followers: 1284, pace: [7, 8, 3],
    bio: 'I look after Meridian, our shared design system: component APIs, motion, and the token pipeline. Ask me about accessibility reviews, or why your spacing scale has too many steps.',
    more: 'Before this I redesigned checkout with the Payments team. That project taught me to test with a real card, on a real phone, on a train.',
    away: {from: 23, to: 18, label: 'Parental leave'},
    skills: [['Design systems', 64], ['Accessibility', 41], ['Motion', 28], ['Design tokens', 26], ['Prototyping', 17], ['Workshops', 9]],
    tips: ['Send a link, not a screenshot. I will open the file while we talk.', 'Mornings are for making things, so I answer messages after lunch.', 'If something blocks a release, call me.'],
    projects: [
      {name: 'Meridian 5', role: 'Design lead', status: 'On track', tone: 'success', updated: 'Yesterday', people: ['ana', 'theo']},
      {name: 'Motion guidelines', role: 'Author', status: 'Published', tone: 'neutral', updated: '29 Jun', people: ['jonas']},
      {name: 'Color contrast audit', role: 'Reviewer', status: 'Needs a decision', tone: 'warning', updated: '24 Jun', people: ['ana', 'rosa']},
      {name: 'Design office hours', role: 'Host', status: 'Every Thursday', tone: 'neutral', updated: '25 Jun', people: ['theo']},
    ],
    featured: [
      {title: 'The chair loads first', detail: 'Storefront, 2025', about: 'Product pages used to open on a price. We made the photograph the page, and let everything else arrive around it. The first picture now shows in under a second on a slow phone.', src: photo('catalog/ecom-chair-nordic.webp'), alt: 'A soft white armchair with oak arms in a sunlit plaster room', focus: '50% 70%'},
      {title: 'One dial, one screen', detail: 'Speaker setup, 2025', about: 'The box has a single brass dial, so the setup has a single screen. It took nine rounds to remove the second one. People now finish in 40 seconds, usually while standing up.', src: photo('catalog/life-hardware-speaker.webp'), alt: 'An aluminium speaker with a woven front and a brass dial on an oak cabinet', focus: '45% 60%'},
      {title: 'A city guide without a map', detail: 'Travel, 2024', about: 'We asked what people remember about a street, and nobody said the street name. The guide walks you from one lantern to the next instead, and works with no signal.', src: photo('catalog/life-kyoto-travel.webp'), alt: 'A stone street in Kyoto at sunset, under cherry blossom and lit paper lanterns', focus: '50% 60%'},
    ],
    highlights: [
      {ago: 0, day: 1, kind: 'review', title: 'Approved the new date picker', detail: 'Meridian 5, with 6 comments'},
      {ago: 0, day: 0, kind: 'writing', title: 'Published motion guidelines, version 2', detail: 'Design handbook, read by 212 people'},
      {ago: 1, day: 3, kind: 'design', title: 'Shared three directions for empty states', detail: 'Meridian 5'},
      {ago: 1, day: 2, kind: 'review', title: 'Asked for changes on the contrast audit', detail: 'Two reds still fail on dark surfaces'},
      {ago: 3, day: 1, kind: 'design', title: 'Finished the form field anatomy', detail: 'Used by 31 components'},
      {ago: 4, day: 4, kind: 'writing', title: 'Wrote up what we learned from spacing', detail: 'Eleven steps became six'},
      {ago: 6, day: 0, kind: 'review', title: 'Reviewed the checkout refresh', detail: 'Payments, with 14 comments'},
      {ago: 8, day: 2, kind: 'design', title: 'Moved every token to the new pipeline', detail: '418 tokens, no visual changes'},
    ],
  },
  rosa: {
    name: 'Rosa Delgado', first: 'Rosa', role: 'Director of design', team: 'Design', city: 'New York',
    zone: -4, hours: [8.5, 17], manager: 'nadia', handle: 'rosa.delgado', joined: 'August 2016', followers: 2107, pace: [1, 9, 6],
    bio: 'I run the design group: systems, brand and product. Most of my week goes to reviews and hiring, and I still draw something every Friday.',
    more: 'I started here as the fourth designer. If you wonder why something is the way it is, I may remember the meeting.',
    skills: [['Design leadership', 88], ['Hiring', 52], ['Critique', 47], ['Brand', 23]],
    tips: ['Tell me what kind of feedback you want before you start.', 'I read everything, but I answer in batches at noon and five.'],
    projects: [
      {name: 'Design hiring, second half', role: 'Owner', status: 'On track', tone: 'success', updated: 'Yesterday', people: ['milo', 'jonas']},
      {name: 'Color contrast audit', role: 'Sponsor', status: 'Needs a decision', tone: 'warning', updated: '24 Jun', people: ['milo', 'ana']},
    ],
    highlights: [
      {ago: 0, day: 0, kind: 'writing', title: 'Posted the design plan for the second half', detail: 'Three priorities, two things we stop'},
      {ago: 1, day: 1, kind: 'review', title: 'Ran the June portfolio review', detail: 'Nine projects in two hours'},
      {ago: 3, day: 3, kind: 'review', title: 'Signed off on the brand refresh', detail: 'With Jonas Weber'},
      {ago: 5, day: 2, kind: 'writing', title: 'Rewrote the designer interview guide', detail: 'Now one exercise, not three'},
    ],
  },
  nadia: {
    name: 'Nadia Okoro', first: 'Nadia', role: 'VP of product', team: 'Product', city: 'London',
    zone: 1, hours: [8, 17], handle: 'nadia.okoro', joined: 'January 2015', followers: 3942, pace: [0, 5, 7],
    bio: 'I lead product and design. My job is to keep the list of things we are doing short enough to finish.',
    more: 'I hold open office hours every Wednesday at 15:00 London time. No agenda needed.',
    skills: [['Strategy', 120], ['Pricing', 61], ['Writing', 44]],
    tips: ['Put the decision you need in the first line.', 'I would rather see a rough version on Monday than a polished one on Friday.'],
    projects: [
      {name: 'Plan for the second half', role: 'Owner', status: 'On track', tone: 'success', updated: 'Today', people: ['rosa']},
    ],
    highlights: [
      {ago: 0, day: 1, kind: 'writing', title: 'Shared the plan for the second half', detail: 'Product handbook'},
      {ago: 2, day: 2, kind: 'writing', title: 'Answered 40 questions from the all-hands', detail: 'Four still need an owner'},
      {ago: 4, day: 0, kind: 'review', title: 'Closed the pricing review', detail: 'One plan fewer from September'},
    ],
  },
  theo: {
    name: 'Theo Nakamura', first: 'Theo', role: 'Product designer', team: 'Design Systems', city: 'Tokyo',
    zone: 9, hours: [10, 18.5], manager: 'milo', handle: 'theo.nakamura', joined: 'September 2023', followers: 312, pace: [11, 4, 1],
    bio: 'I draw icons and data displays for Meridian. If a chart in our product is hard to read, please send it to me.',
    more: 'I studied type design first. It shows up in how I space things.',
    away: {from: 9, to: 8, label: 'Vacation'},
    skills: [['Iconography', 33], ['Data visualization', 29], ['Typography', 24]],
    tips: ['Tokyo is far from most of you. Record a short video and I will answer overnight.'],
    projects: [
      {name: 'Meridian 5', role: 'Icons and charts', status: 'On track', tone: 'success', updated: 'Yesterday', people: ['milo', 'ana']},
      {name: 'Icon library', role: 'Owner', status: '14 requests open', tone: 'accent', updated: '26 Jun', people: ['jonas']},
    ],
    highlights: [
      {ago: 0, day: 0, kind: 'design', title: 'Added 24 icons to the library', detail: 'Travel and logistics'},
      {ago: 1, day: 4, kind: 'design', title: 'Redrew the sparkline', detail: 'Readable at 48 pixels wide'},
      {ago: 3, day: 2, kind: 'review', title: 'Reviewed the billing charts', detail: 'Growth, with 5 comments'},
      {ago: 5, day: 1, kind: 'writing', title: 'Wrote a guide to choosing a chart', detail: 'Design handbook'},
    ],
  },
  ana: {
    name: 'Ana Ferreira', first: 'Ana', role: 'Design engineer', team: 'Design Systems', city: 'Lisbon',
    zone: 1, hours: [9, 17.5], manager: 'milo', handle: 'ana.ferreira', joined: 'May 2021', followers: 547, pace: [4, 12, 2],
    bio: 'I build Meridian components in React and keep the design files honest about what the code can do.',
    more: 'I care about keyboard support more than is reasonable, and I will fix yours if you ask.',
    skills: [['React', 58], ['Accessibility', 49], ['CSS', 45], ['Testing', 20]],
    tips: ['Open a pull request early. I enjoy half-finished work.', 'Pair with me on Tuesdays; the calendar is open.'],
    projects: [
      {name: 'Meridian 5', role: 'Engineering lead', status: 'On track', tone: 'success', updated: 'Yesterday', people: ['milo', 'theo']},
      {name: 'Color contrast audit', role: 'Author', status: 'Needs a decision', tone: 'warning', updated: '24 Jun', people: ['milo', 'rosa']},
    ],
    highlights: [
      {ago: 0, day: 1, kind: 'review', title: 'Merged the new date picker', detail: 'Works with a keyboard from the first day'},
      {ago: 1, day: 2, kind: 'writing', title: 'Shared the color contrast audit', detail: '412 pairs checked, 9 fail'},
      {ago: 2, day: 3, kind: 'review', title: 'Reviewed 18 pull requests in a week', detail: 'Meridian 5'},
      {ago: 6, day: 1, kind: 'design', title: 'Prototyped a menu that opens under your thumb', detail: 'Phones only'},
    ],
  },
  jonas: {
    name: 'Jonas Weber', first: 'Jonas', role: 'Brand design lead', team: 'Brand', city: 'Berlin',
    zone: 2, hours: [9, 18], manager: 'rosa', handle: 'jonas.weber', joined: 'November 2018', followers: 861, pace: [9, 3, 2],
    bio: 'I look after how we look outside the product: the site, events, and everything we print.',
    more: 'I keep the archive of every logo we have ever used. Visits by appointment.',
    skills: [['Brand', 71], ['Illustration', 38], ['Print', 16]],
    tips: ['Ask for assets a week ahead and you will get good ones.'],
    projects: [
      {name: 'Brand refresh', role: 'Lead', status: 'On track', tone: 'success', updated: '29 Jun', people: ['rosa']},
      {name: 'Icon library', role: 'Reviewer', status: '14 requests open', tone: 'accent', updated: '26 Jun', people: ['theo']},
    ],
    highlights: [
      {ago: 0, day: 0, kind: 'design', title: 'Delivered the autumn event kit', detail: 'Signs, slides and badges'},
      {ago: 2, day: 1, kind: 'design', title: 'Finished the brand refresh', detail: 'One typeface instead of three'},
      {ago: 4, day: 3, kind: 'writing', title: 'Explained our color names', detail: 'Design handbook'},
    ],
  },
};
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

// ============= TIME =============

const NOW = Date.UTC(2026, 5, 30, 14, 20);
/** Monday of the current week. */
const THIS_MONDAY = Date.UTC(2026, 5, 29);
const DAY = 86400000;
const WEEKS = 52;
/** You are in New York. */
const YOU = {zone: -4, hours: [9, 17.5] as [number, number]};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const dateOf = (ago: number, day = 0) => new Date(THIS_MONDAY + (day - ago * 7) * DAY);
const shortDate = (date: Date) => \`\${date.getUTCDate()} \${MONTHS[date.getUTCMonth()]}\`;

/** 9.5 reads as 9:30, and wraps past midnight. */
function clock(hour: number) {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60);
  return \`\${Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, '0')}\`;
}

/** Repeatable noise from a string and two numbers, between 0 and 1. */
function noise(seed: string, a: number, b: number) {
  let hash = 2166136261 ^ (a * 374761393) ^ (b * 668265263);
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489917);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

interface Week {
  ago: number;
  counts: Record<Kind, number>;
  isAway: boolean;
}

/** Oldest week first. The current week is two days old, so it runs short. */
function yearOf(id: PersonId): Week[] {
  const {pace, away, highlights} = PEOPLE[id];
  return Array.from({length: WEEKS}, (_, index) => {
    const ago = WEEKS - 1 - index;
    const isAway = Boolean(away && ago <= away.from && ago >= away.to);
    const isHoliday = ago === 27 || ago === 26;
    const counts = {} as Record<Kind, number>;
    KIND_ORDER.forEach((kind, k) => {
      const swell = 0.55 + noise(id, ago, k) * 0.9;
      const share = isAway ? 0 : isHoliday ? 0.15 : ago === 0 ? 0.35 : 1;
      const told = highlights.filter(item => item.ago === ago && item.kind === kind).length;
      counts[kind] = Math.max(told, Math.round(pace[k] * swell * share));
    });
    return {ago, counts, isAway};
  });
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0D6E67, #63D2C4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #03211E)',
  '--color-text-accent': 'light-dark(#0D6E67, #63D2C4)',
  '--pf-design': 'light-dark(#0D6E67, #45C2B2)',
  '--pf-review': 'light-dark(#8CC7BE, #2A756C)',
  '--pf-writing': 'light-dark(#E2A03B, #E8B45E)',
  '--pf-soft': 'light-dark(rgba(13, 110, 103, 0.09), rgba(99, 210, 196, 0.13))',
  '--pf-panel': 'light-dark(#F4F7F8, #18191A)',
  '--pf-away': 'light-dark(#D5DCE2, #3A3D42)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-5)', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 17, fontWeight: 600, whiteSpace: 'nowrap'},
  brandMark: {width: 28, height: 28},
  crumbs: {display: {default: 'block', [PHONE]: 'none'}, minWidth: 0},
  push: {marginInlineStart: 'auto'},
  scroller: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)'},
  column: {
    maxWidth: 1120,
    marginInline: 'auto',
    paddingBlockStart: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    paddingBlockEnd: 'var(--spacing-12)',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
  },
  // ---- identity ----
  identity: {
    display: 'grid',
    gridTemplateColumns: {default: '148px minmax(0, 1fr) auto', [PHONE]: '104px minmax(0, 1fr)'},
    columnGap: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    rowGap: 'var(--spacing-4)',
    alignItems: 'center',
  },
  cover: {position: 'relative', height: {default: 232, [PHONE]: 148}, overflow: 'hidden', backgroundColor: '#24322B'},
  coverImage: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  // The portrait sits half on the cover, ringed in the page colour.
  raised: {position: 'relative', alignSelf: 'end', marginBlockStart: {default: -84, [PHONE]: -48}, padding: 5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-background-surface)'},
  portrait: {position: 'relative', display: 'block', width: '100%', aspectRatio: '1', overflow: 'hidden', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--pf-away)'},
  portraitImage: {position: 'absolute', insetInlineStart: '50%', width: 'auto', maxWidth: 'none'},
  featured: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'none'}, gap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}, marginBlockStart: 'var(--spacing-6)', marginInline: {default: 0, [PHONE]: -16}, paddingInline: {default: 0, [PHONE]: 16}, gridAutoFlow: 'column', gridAutoColumns: {default: 'auto', [PHONE]: '68%'}, overflowX: {default: 'visible', [PHONE]: 'auto'}, scrollbarWidth: 'none'},
  feature: {display: 'grid', alignContent: 'start', padding: 0, borderWidth: 0, borderRadius: 'var(--radius-container)', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 14, lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: 3},
  featureShot: {display: 'block', overflow: 'hidden', borderRadius: 'var(--radius-container)', marginBlockEnd: 'var(--spacing-2)', backgroundColor: 'var(--pf-away)'},
  featureImage: {display: 'block', width: '100%', aspectRatio: '1.6', objectFit: 'cover', transitionProperty: 'transform', transitionDuration: {default: '320ms', [CALM]: '0ms'}, transform: {default: 'none', ':is(button:hover *)': 'scale(1.03)'}},
  featureTitle: {fontSize: 15, lineHeight: '21px', fontWeight: 600},
  largeImage: {display: 'block', width: '100%', aspectRatio: '1.6', objectFit: 'cover', borderRadius: 'var(--radius-container)'},
  name: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [PHONE]: 25},
    lineHeight: {default: '40px', [PHONE]: '30px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
  },
  role: {fontSize: {default: 16, [PHONE]: 15}, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  facts: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-4)',
    rowGap: 2,
    marginBlockStart: 'var(--spacing-2)',
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  fact: {display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap'},
  actions: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    alignSelf: {default: 'start', [PHONE]: 'auto'},
    paddingBlockStart: {default: 6, [PHONE]: 0},
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
  },
  bio: {
    margin: 0,
    marginBlockStart: 'var(--spacing-5)',
    maxWidth: 720,
    fontSize: {default: 17, [PHONE]: 16},
    lineHeight: {default: '27px', [PHONE]: '25px'},
    textWrap: 'pretty',
  },
  // ---- year ----
  year: {marginBlockStart: 'var(--spacing-8)'},
  yearHead: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-1)',
    minHeight: 32,
  },
  yearTitle: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  legend: {display: 'flex', gap: 2, marginInline: -8},
  legendItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: {default: 28, [PHONE]: 40},
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
    outline: RING,
  },
  legendOn: {backgroundColor: 'var(--pf-soft)', color: 'var(--color-text-primary)', fontWeight: 600},
  legendChip: {width: 10, height: 10, borderRadius: 3},
  bars: {
    display: 'flex',
    alignItems: 'flex-end',
    height: 108,
    marginBlockStart: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  week: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: 1,
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    paddingBlock: 0,
    paddingInline: {default: 2.5, [PHONE]: 1},
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: RING,
  },
  weekOn: {backgroundColor: 'var(--pf-soft)'},
  weekFaded: {opacity: 0.35},
  segment: {
    borderRadius: 2,
    transitionProperty: 'height',
    transitionDuration: {default: '240ms', [CALM]: '0ms'},
  },
  awayMark: {height: 3, borderRadius: 2, backgroundColor: 'var(--pf-away)'},
  months: {
    position: 'relative',
    height: 20,
    marginBlockStart: 6,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  month: {position: 'absolute', top: 0, whiteSpace: 'nowrap'},
  readout: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: {default: 32, [PHONE]: 44},
    marginBlockStart: 'var(--spacing-1)',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  // ---- body ----
  body: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 300px', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-10)',
    rowGap: 'var(--spacing-8)',
    alignItems: 'start',
    marginBlockStart: 'var(--spacing-5)',
  },
  panel: {paddingBlockStart: 'var(--spacing-4)', minHeight: {default: 320, [NARROW]: 0}},
  group: {marginBlockStart: {default: 'var(--spacing-5)', ':first-child': 0}},
  groupTitle: {
    margin: 0,
    paddingBlock: 'var(--spacing-1)',
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  item: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    paddingBlock: 'var(--spacing-3)',
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  itemIcon: {
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--pf-panel)',
  },
  itemTitle: {fontSize: 15, lineHeight: '21px', fontWeight: 500, textWrap: 'pretty'},
  itemSub: {fontSize: 13, color: 'var(--color-text-secondary)'},
  itemDate: {alignSelf: 'start', paddingBlockStart: 1, fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  project: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 148px 72px 56px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-1)',
    alignItems: 'center',
    minHeight: 64,
    paddingBlock: 'var(--spacing-3)',
    boxSizing: 'border-box',
    borderBlockEndWidth: {default: 1, ':last-child': 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  status: {display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)', whiteSpace: 'nowrap', order: {default: 0, [PHONE]: 3}},
  faces: {display: 'flex', justifyContent: {default: 'flex-start', [PHONE]: 'flex-end'}},
  updated: {display: {default: 'block', [PHONE]: 'none'}, textAlign: 'end', whiteSpace: 'nowrap', fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  face: {
    display: 'block',
    width: 30,
    height: 30,
    padding: 0,
    marginInlineStart: {default: -6, ':first-child': 0},
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-surface)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    boxSizing: 'content-box',
    cursor: 'pointer',
    outline: RING,
  },
  about: {display: 'grid', gap: 'var(--spacing-6)'},
  prose: {margin: 0, fontSize: 15, lineHeight: '24px', maxWidth: 620, textWrap: 'pretty'},
  sectionTitle: {margin: 0, marginBlockEnd: 'var(--spacing-3)', fontSize: 15, lineHeight: '22px', fontWeight: 600},
  skills: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)'},
  skill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: {default: 32, [PHONE]: 40},
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
  },
  skillOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--pf-soft)'},
  skillCount: {display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  skillCountOn: {color: 'var(--color-text-accent)', fontWeight: 600},
  tips: {listStyleType: 'disc', display: 'grid', gap: 'var(--spacing-2)', margin: 0, paddingInlineStart: 18, fontSize: 15, lineHeight: '23px', maxWidth: 620},
  // ---- side ----
  side: {display: 'grid', gap: 'var(--spacing-7)'},
  org: {position: 'relative', display: 'grid'},
  orgRow: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 56,
    paddingBlock: 'var(--spacing-1)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  orgSelf: {backgroundColor: 'var(--pf-soft)', cursor: 'default'},
  orgName: {display: 'block', fontWeight: 600},
  orgRole: {display: 'block', fontSize: 13, color: 'var(--color-text-secondary)'},
  orgLink: {
    position: 'absolute',
    width: 14,
    borderInlineStartWidth: 1.5,
    borderBlockEndWidth: 1.5,
    borderInlineStartStyle: 'solid',
    borderBlockEndStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderEndStartRadius: 8,
    pointerEvents: 'none',
  },
  hours: {padding: 'var(--spacing-4)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--pf-panel)'},
  hoursLead: {margin: 0, marginBlockEnd: 'var(--spacing-3)', textWrap: 'pretty'},
  hoursGrid: {position: 'relative', display: 'grid', rowGap: 'var(--spacing-2)'},
  hoursLabel: {display: 'flex', justifyContent: 'space-between', fontSize: 13, fontVariantNumeric: 'tabular-nums'},
  track: {position: 'relative', height: 10, marginBlockStart: 4, borderRadius: 5, backgroundColor: 'var(--color-overlay-pressed)', overflow: 'hidden'},
  span: {position: 'absolute', insetBlock: 0, backgroundColor: 'var(--pf-review)'},
  spanShared: {backgroundColor: 'var(--pf-design)'},
  axis: {display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  contact: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', rowGap: 'var(--spacing-2)', margin: 0},
  contactKey: {margin: 0, color: 'var(--color-text-secondary)'},
  contactValue: {margin: 0},
  // ---- message ----
  dialog: {display: 'grid', gap: 'var(--spacing-4)', padding: 'var(--spacing-5)'},
  dialogFoot: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
  sent: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', margin: 0},
});

// ============= PORTRAITS =============

interface Look {
  src: string;
  /** Middle of the face in the photograph, from 0 to 1. */
  x: number;
  y: number;
  /** Height of the photograph against the height of the circle. */
  zoom: number;
  cover: string;
  coverFocus: string;
}

const TEAM_PHOTO = photo('catalog/media-team-founders.webp');

const LOOKS: Record<PersonId, Look> = {
  milo: {src: photo('catalog/media-portrait-author.webp'), x: 0.45, y: 0.38, zoom: 1.75, cover: photo('catalog/scene-waterfall-hike.webp'), coverFocus: '50% 52%'},
  rosa: {src: photo('catalog/smb-portrait-editorial.webp'), x: 0.378, y: 0.25, zoom: 2.4, cover: photo('catalog/scene-modern-office.webp'), coverFocus: '50% 55%'},
  nadia: {src: TEAM_PHOTO, x: 0.215, y: 0.27, zoom: 2.7, cover: photo('catalog/media-river-forest.webp'), coverFocus: '50% 60%'},
  theo: {src: TEAM_PHOTO, x: 0.415, y: 0.23, zoom: 2.9, cover: photo('catalog/life-kyoto-travel.webp'), coverFocus: '50% 40%'},
  ana: {src: TEAM_PHOTO, x: 0.638, y: 0.28, zoom: 2.9, cover: photo('catalog/scene-ocean-surf.webp'), coverFocus: '50% 45%'},
  jonas: {src: TEAM_PHOTO, x: 0.845, y: 0.24, zoom: 2.7, cover: photo('catalog/life-studio-team.webp'), coverFocus: '50% 60%'},
};

/** The photograph is moved so the face lands in the middle of the circle. */
function Portrait({id}: {id: PersonId}) {
  const {src, x, y, zoom} = LOOKS[id];
  const top = Math.min(50, y * zoom * 100);
  return (
    <span {...stylex.props(s.portrait)}>
      <img src={src} alt="" style={{height: \`\${zoom * 100}%\`, top: \`\${top}%\`, transform: \`translate(\${-x * 100}%, \${-y * 100}%)\`}} {...stylex.props(s.portraitImage)} />
    </span>
  );
}

function FeatureDialog({feature, onClose}: {feature: Feature | null; onClose: () => void}) {
  return (
    <Dialog isOpen={feature !== null} onOpenChange={next => !next && onClose()} width="min(720px, calc(100vw - 24px))" padding={0}>
      {feature && (
        <div {...stylex.props(s.dialog)}>
          <DialogHeader title={feature.title} subtitle={feature.detail} onOpenChange={onClose} />
          <img src={feature.src} alt={feature.alt} style={{objectPosition: feature.focus}} {...stylex.props(s.largeImage)} />
          <p {...stylex.props(s.prose)}>{feature.about}</p>
        </div>
      )}
    </Dialog>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <circle cx="14" cy="8.500" r="3" /><circle cx="8" cy="19.500" r="3" /><circle cx="20" cy="19.500" r="3" />
      </g>
      <path d="M14 11.500V14m-6 2.500V14h12v2.500" stroke="var(--color-on-accent)" strokeWidth="1.500" fill="none" strokeLinejoin="round" />
    </svg>
  );
}

// ============= PIECES =============

function FaceButton({id, onOpen}: {id: PersonId; onOpen: (id: PersonId) => void}) {
  return (
    <button
      type="button"
      title={PEOPLE[id].name}
      aria-label={\`Open \${PEOPLE[id].name}\`}
      onClick={() => onOpen(id)}
      {...stylex.props(s.face)}>
      <Portrait id={id} />
    </button>
  );
}

function WeekBar({
  week,
  peak,
  kind,
  isOn,
  isFaded,
  isTabStop,
  onPick,
}: {
  week: Week;
  peak: number;
  kind: Kind | null;
  isOn: boolean;
  isFaded: boolean;
  isTabStop: boolean;
  onPick: () => void;
}) {
  const shown = KIND_ORDER.filter(id => (!kind || kind === id) && week.counts[id] > 0);
  const total = shown.reduce((sum, id) => sum + week.counts[id], 0);
  const label = \`Week of \${shortDate(dateOf(week.ago))}, \${week.isAway ? 'away' : \`\${total} contributions\`}\`;
  return (
    <button
      type="button"
      data-week={week.ago}
      aria-pressed={isOn}
      aria-label={label}
      title={label}
      tabIndex={isTabStop ? 0 : -1}
      onClick={onPick}
      {...stylex.props(s.week, isOn && s.weekOn, isFaded && s.weekFaded)}>
      {week.isAway && <span {...stylex.props(s.awayMark)} />}
      {shown.map(id => (
        <span
          key={id}
          {...stylex.props(s.segment)}
          style={{height: \`\${(week.counts[id] / peak) * 96}%\`, backgroundColor: KINDS[id].color}}
        />
      ))}
    </button>
  );
}

function OrgRow({
  id,
  depth,
  isSibling,
  isSelf,
  onOpen,
}: {
  id: PersonId;
  depth: number;
  /** Follows a row at the same depth, so its connector starts at that row. */
  isSibling?: boolean;
  isSelf?: boolean;
  onOpen: (id: PersonId) => void;
}) {
  const person = PEOPLE[id];
  const inset = depth * 24;
  return (
    <div style={{position: 'relative', paddingInlineStart: inset}}>
      {depth > 0 && <span {...stylex.props(s.orgLink)} style={{insetInlineStart: inset - 6, top: isSibling ? -36 : -10, height: isSibling ? 64 : 38}} />}
      <button
        type="button"
        disabled={isSelf}
        aria-current={isSelf ? 'true' : undefined}
        onClick={() => onOpen(id)}
        style={{paddingInlineStart: 10}}
        {...stylex.props(s.orgRow, isSelf && s.orgSelf)}>
        <Portrait id={id} />
        <span>
          <span {...stylex.props(s.orgName)}>{person.name}</span>
          <span {...stylex.props(s.orgRole)}>{person.role}</span>
        </span>
      </button>
    </div>
  );
}

/** Splits a span that runs past midnight into the parts one day can show. */
function dayParts([from, to]: [number, number]): Array<[number, number]> {
  const start = ((from % 24) + 24) % 24;
  const end = start + (to - from);
  return end <= 24 ? [[start, end]] : [[start, 24], [0, end - 24]];
}

function SharedHours({id}: {id: PersonId}) {
  const person = PEOPLE[id];
  const shift = YOU.zone - person.zone;
  const theirs = dayParts([person.hours[0] + shift, person.hours[1] + shift]);
  const mine = dayParts(YOU.hours);
  const shared = theirs.flatMap(([a, b]) =>
    mine
      .map(([c, d]): [number, number] => [Math.max(a, c), Math.min(b, d)])
      .filter(([from, to]) => to > from),
  );
  const length = shared.reduce((sum, [from, to]) => sum + to - from, 0);
  const rows = [
    {label: 'You', spans: mine, text: \`\${clock(YOU.hours[0])} to \${clock(YOU.hours[1])}\`},
    {
      label: person.first,
      spans: theirs,
      text: \`\${clock(person.hours[0] + shift)} to \${clock(person.hours[1] + shift)}\`,
    },
  ];
  return (
    <section>
      <h2 {...stylex.props(s.sectionTitle)}>Working hours</h2>
      <div {...stylex.props(s.hours)}>
        <p {...stylex.props(s.hoursLead)}>
          {length > 0 ? (
            <>
              You share{' '}
              <span {...stylex.props(s.strong)}>
                {length} {length === 1 ? 'hour' : 'hours'}
              </span>
              , from {clock(shared[0][0])} to {clock(shared[0][1])} your time.
            </>
          ) : (
            <>Your days do not overlap. A message sent now is read overnight.</>
          )}
        </p>
        <div {...stylex.props(s.hoursGrid)}>
          {rows.map(row => (
            <div key={row.label}>
              <div {...stylex.props(s.hoursLabel)}>
                <span>{row.label}</span>
                <span>{row.text}</span>
              </div>
              <div {...stylex.props(s.track)}>
                {row.spans.map(([from, to]) => (
                  <span
                    key={from}
                    {...stylex.props(s.span)}
                    style={{left: \`\${(from / 24) * 100}%\`, width: \`\${((to - from) / 24) * 100}%\`}}
                  />
                ))}
                {shared.map(([from, to]) => (
                  <span
                    key={\`shared-\${from}\`}
                    {...stylex.props(s.span, s.spanShared)}
                    style={{left: \`\${(from / 24) * 100}%\`, width: \`\${((to - from) / 24) * 100}%\`}}
                  />
                ))}
              </div>
            </div>
          ))}
          <div {...stylex.props(s.axis)}>
            <span>0:00</span>
            <span>6:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function groupOf(ago: number) {
  if (ago === 0) return 'This week';
  if (ago === 1) return 'Last week';
  return LONG_MONTHS[dateOf(ago, 3).getUTCMonth()];
}

function Activity({items}: {items: Highlight[]}) {
  const groups: Array<{title: string; items: Highlight[]}> = [];
  for (const item of items) {
    const title = groupOf(item.ago);
    const last = groups[groups.length - 1];
    if (last?.title === title) last.items.push(item);
    else groups.push({title, items: [item]});
  }
  return (
    <>
      {groups.map(group => (
        <section key={group.title} {...stylex.props(s.group)}>
          <h3 {...stylex.props(s.groupTitle)}>{group.title}</h3>
          {group.items.map(item => {
            const kind = KINDS[item.kind];
            return (
              <div key={item.title} {...stylex.props(s.item)}>
                <span title={kind.label} {...stylex.props(s.itemIcon)}>
                  <Icon icon={kind.icon} size="sm" color="secondary" />
                </span>
                <div>
                  <div {...stylex.props(s.itemTitle)}>{item.title}</div>
                  <div {...stylex.props(s.itemSub)}>{item.detail}</div>
                </div>
                <span {...stylex.props(s.itemDate)}>{shortDate(dateOf(item.ago, item.day))}</span>
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}

function Skill({name, count, isOn, onToggle}: {name: string; count: number; isOn: boolean; onToggle: () => void}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={\`\${name}, \${count + (isOn ? 1 : 0)} endorsements\`}
      onClick={onToggle}
      {...stylex.props(s.skill, isOn && s.skillOn)}>
      {name}
      <span {...stylex.props(s.skillCount, isOn && s.skillCountOn)}>
        {isOn ? <CheckIcon size={13} strokeWidth={2.5} /> : <PlusIcon size={13} />}
        {count + (isOn ? 1 : 0)}
      </span>
    </button>
  );
}

function MessageDialog({
  id,
  isOpen,
  onOpenChange,
}: {
  id: PersonId;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const person = PEOPLE[id];
  const [draft, setDraft] = useState('');
  const [isSent, setIsSent] = useState(false);
  const localHour = (((NOW / 3600000) % 24) + person.zone + 24) % 24;
  const isWorking = localHour >= person.hours[0] && localHour < person.hours[1];
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next && isSent) {
      setIsSent(false);
      setDraft('');
    }
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={close} width="min(480px, calc(100vw - 24px))" padding={0} purpose="form">
      <div {...stylex.props(s.dialog)}>
        <DialogHeader
          title={\`Message \${person.first}\`}
          subtitle={\`It is \${clock(localHour)} in \${person.city}\${isWorking ? '.' : ', outside working hours.'}\`}
          onOpenChange={close}
        />
        {isSent ? (
          <>
            <p role="status" {...stylex.props(s.sent)}>
              <Icon icon={CheckIcon} size="sm" color="accent" />
              Sent. {isWorking ? \`\${person.first} is online now.\` : \`\${person.first} starts at \${clock(person.hours[0])}.\`}
            </p>
            <div {...stylex.props(s.dialogFoot)}>
              <Button label="Done" variant="primary" onClick={() => close(false)} />
            </div>
          </>
        ) : (
          <>
            <TextArea
              label="Message"
              isLabelHidden
              rows={5}
              value={draft}
              onChange={setDraft}
              placeholder={\`What would you like to ask \${person.first}?\`}
              hasAutoFocus
            />
            <div {...stylex.props(s.dialogFoot)}>
              <Button label="Cancel" variant="ghost" onClick={() => close(false)} />
              <Button label="Send" variant="primary" isDisabled={!draft.trim()} onClick={() => setIsSent(true)} />
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

type TabId = 'activity' | 'projects' | 'about';

export default function ProfilePage() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [id, setId] = useState<PersonId>('milo');
  const [tab, setTab] = useState<TabId>('activity');
  const [kind, setKind] = useState<Kind | null>(null);
  const [weekAgo, setWeekAgo] = useState<number | null>(null);
  const [followed, setFollowed] = useState<PersonId[]>(['rosa']);
  const [endorsed, setEndorsed] = useState<string[]>(['milo:Accessibility']);
  const [isMessaging, setIsMessaging] = useState(false);
  const [feature, setFeature] = useState<Feature | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);

  const person = PEOPLE[id];
  const isFollowed = followed.includes(id);
  const weeks = useMemo(() => yearOf(id), [id]);
  const sum = (week: Week) =>
    KIND_ORDER.reduce((total, k) => total + (!kind || kind === k ? week.counts[k] : 0), 0);
  const peak = Math.max(1, ...weeks.map(sum));
  const total = weeks.reduce((all, week) => all + sum(week), 0);
  const picked = weekAgo === null ? null : weeks.find(week => week.ago === weekAgo)!;
  const items = person.highlights.filter(
    item => (!kind || item.kind === kind) && (weekAgo === null || item.ago === weekAgo),
  );
  const reports = PERSON_IDS.filter(other => PEOPLE[other].manager === id);
  const chain: PersonId[] = [];
  for (let up = person.manager; up; up = PEOPLE[up].manager) chain.unshift(up);

  const open = (next: PersonId) => {
    setId(next);
    setWeekAgo(null);
    setKind(null);
    scrollerRef.current?.scrollTo({top: 0});
  };
  const pickWeek = (ago: number) => {
    setWeekAgo(weekAgo === ago ? null : ago);
    setTab('activity');
  };
  const onBarsKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = Math.min(WEEKS - 1, Math.max(0, (weekAgo ?? 0) + (weekAgo === null ? 0 : step)));
    setWeekAgo(next);
    setTab('activity');
    barsRef.current?.querySelector<HTMLElement>(\`[data-week="\${next}"]\`)?.focus();
  };

  // Label a month where its first full week starts, and skip crowded ones.
  const months = weeks.flatMap((week, index) => {
    const date = dateOf(week.ago);
    const isFirst = date.getUTCDate() <= 7;
    const isKept = index < WEEKS - 2 && (!isPhone || date.getUTCMonth() % 2 === 0);
    return isFirst && isKept ? [{index, label: MONTHS[date.getUTCMonth()]}] : [];
  });

  const describe = (week: Week): ReactNode => {
    if (week.isAway) return person.away!.label;
    const parts = KIND_ORDER.filter(k => (!kind || kind === k) && week.counts[k] > 0).map(
      k => \`\${week.counts[k]} \${KINDS[k].one}\${week.counts[k] === 1 ? '' : 's'}\`,
    );
    return parts.length ? parts.join(', ') : 'Nothing recorded';
  };

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <span {...stylex.props(s.brand)}>
                <BrandMark />
                Roster
              </span>
              <div {...stylex.props(s.crumbs)}>
                <Breadcrumbs label="Reporting path">
                  {chain.map(up => (
                    <BreadcrumbItem key={up} onClick={() => open(up)}>
                      {PEOPLE[up].name}
                    </BreadcrumbItem>
                  ))}
                  <BreadcrumbItem isCurrent>{person.name}</BreadcrumbItem>
                </Breadcrumbs>
              </div>
              <span {...stylex.props(s.push)} />
              <Selector
                label="Find a person"
                isLabelHidden
                hasSearch
                searchPlaceholder="Name or role"
                startIcon={SearchIcon}
                width={isPhone ? 176 : 220}
                value={id}
                onChange={next => open(next as PersonId)}
                options={PERSON_IDS.map(other => ({
                  value: other,
                  label: PEOPLE[other].name,
                  description: PEOPLE[other].role,
                }))}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div ref={scrollerRef} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.cover)}>
                <img key={id} src={LOOKS[id].cover} alt="" style={{objectPosition: LOOKS[id].coverFocus}} {...stylex.props(s.coverImage)} />
              </div>
              <div {...stylex.props(s.column)}>
                <header {...stylex.props(s.identity)}>
                  <div {...stylex.props(s.raised)}>
                    <Portrait id={id} />
                  </div>
                  <div>
                    <h1 {...stylex.props(s.name)}>{person.name}</h1>
                    <div {...stylex.props(s.role)}>
                      {person.role}, {person.team}
                    </div>
                    {!isPhone && <Facts id={id} isFollowed={isFollowed} />}
                  </div>
                  {isPhone && <Facts id={id} isFollowed={isFollowed} />}
                  <div {...stylex.props(s.actions)}>
                    <Button
                      variant={isFollowed ? 'secondary' : 'primary'}
                      label={isFollowed ? 'Following' : 'Follow'}
                      icon={<Icon icon={isFollowed ? CheckIcon : PlusIcon} size="sm" color="inherit" />}
                      onClick={() =>
                        setFollowed(list => (isFollowed ? list.filter(other => other !== id) : [...list, id]))
                      }
                    />
                    <Button
                      variant="secondary"
                      label="Message"
                      icon={<Icon icon={MessageSquareIcon} size="sm" />}
                      onClick={() => setIsMessaging(true)}
                    />
                    <MoreMenu
                      label={\`More for \${person.name}\`}
                      items={[
                        {label: 'See projects', onClick: () => setTab('projects')},
                        ...(person.manager
                          ? [{label: \`Open \${PEOPLE[person.manager].name}\`, onClick: () => open(person.manager!)}]
                          : []),
                      ]}
                    />
                  </div>
                </header>
                <p {...stylex.props(s.bio)}>{person.bio}</p>
                {person.featured && (
                  <section aria-label="Featured work" {...stylex.props(s.featured)}>
                    {person.featured.map(item => (
                      <button key={item.title} type="button" onClick={() => setFeature(item)} {...stylex.props(s.feature)}>
                        <span {...stylex.props(s.featureShot)}>
                          <img src={item.src} alt={item.alt} style={{objectPosition: item.focus}} {...stylex.props(s.featureImage)} />
                        </span>
                        <span {...stylex.props(s.featureTitle)}>{item.title}</span>
                        <span {...stylex.props(s.itemSub)}>{item.detail}</span>
                      </button>
                    ))}
                  </section>
                )}

                <section aria-label="The past year" {...stylex.props(s.year)}>
                  <div {...stylex.props(s.yearHead)}>
                    <h2 {...stylex.props(s.yearTitle)}>
                      {total.toLocaleString('en-US')} contributions in the past year
                    </h2>
                    <div {...stylex.props(s.legend)}>
                      {KIND_ORDER.map(k => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={kind === k}
                          onClick={() => setKind(kind === k ? null : k)}
                          {...stylex.props(s.legendItem, kind === k && s.legendOn)}>
                          <span {...stylex.props(s.legendChip)} style={{backgroundColor: KINDS[k].color}} />
                          {KINDS[k].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div ref={barsRef} role="group" aria-label="Weeks" onKeyDown={onBarsKey} {...stylex.props(s.bars)}>
                    {weeks.map(week => (
                      <WeekBar
                        key={week.ago}
                        week={week}
                        peak={peak}
                        kind={kind}
                        isOn={week.ago === weekAgo}
                        isFaded={weekAgo !== null && week.ago !== weekAgo}
                        isTabStop={week.ago === (weekAgo ?? 0)}
                        onPick={() => pickWeek(week.ago)}
                      />
                    ))}
                  </div>
                  <div aria-hidden {...stylex.props(s.months)}>
                    {months.map(({index, label}) => (
                      <span key={index} {...stylex.props(s.month)} style={{left: \`\${(index / WEEKS) * 100}%\`}}>
                        {label}
                      </span>
                    ))}
                  </div>
                  <div aria-live="polite" {...stylex.props(s.readout)}>
                    {picked ? (
                      <>
                        <span>
                          <span {...stylex.props(s.strong)}>Week of {shortDate(dateOf(picked.ago))}</span>{' '}
                          {describe(picked)}
                        </span>
                        <IconButton
                          size="sm"
                          variant="ghost"
                          label="Show all weeks"
                          tooltip="Show all weeks"
                          icon={<Icon icon={XIcon} size="sm" />}
                          onClick={() => setWeekAgo(null)}
                        />
                      </>
                    ) : (
                      <span>Select a week to see what happened in it.</span>
                    )}
                  </div>
                </section>

                <div {...stylex.props(s.body)}>
                  <div>
                    <TabList value={tab} onChange={value => setTab(value as TabId)} hasDivider aria-label="Profile">
                      <Tab value="activity" label="Activity" />
                      <Tab value="projects" label="Projects" endContent={<Token size="sm" label={String(person.projects.length)} />} />
                      <Tab value="about" label="About" />
                    </TabList>
                    <div role="tabpanel" {...stylex.props(s.panel)}>
                      {tab === 'activity' &&
                        (items.length > 0 ? (
                          <Activity items={items} />
                        ) : (
                          <EmptyState
                            isCompact
                            icon={<Icon icon={picked?.isAway ? CalendarOffIcon : FileTextIcon} size="lg" color="secondary" />}
                            title={picked?.isAway ? person.away!.label : 'No highlights here'}
                            description={
                              picked?.isAway
                                ? \`\${person.first} was away this week.\`
                                : picked
                                  ? \`The count above is complete, but \${person.first} did not pin anything from this week.\`
                                  : 'Try another kind of work.'
                            }
                            actions={
                              <Button
                                variant="secondary"
                                size="sm"
                                label="Show all activity"
                                onClick={() => {
                                  setWeekAgo(null);
                                  setKind(null);
                                }}
                              />
                            }
                          />
                        ))}
                      {tab === 'projects' &&
                        person.projects.map(project => (
                          <div key={project.name} {...stylex.props(s.project)}>
                            <div>
                              <div {...stylex.props(s.itemTitle)}>{project.name}</div>
                              <div {...stylex.props(s.itemSub)}>{project.role}</div>
                            </div>
                            <span {...stylex.props(s.status)}>
                              <StatusDot variant={project.tone} label={project.status} />
                              {project.status}
                            </span>
                            <span {...stylex.props(s.faces)}>
                              {project.people.map(other => (
                                <FaceButton key={other} id={other} onOpen={open} />
                              ))}
                            </span>
                            <span {...stylex.props(s.updated)}>{project.updated}</span>
                          </div>
                        ))}
                      {tab === 'about' && (
                        <div {...stylex.props(s.about)}>
                          <p {...stylex.props(s.prose)}>{person.more}</p>
                          <section>
                            <h3 {...stylex.props(s.sectionTitle)}>Good at</h3>
                            <div {...stylex.props(s.skills)}>
                              {person.skills.map(([name, count]) => {
                                const key = \`\${id}:\${name}\`;
                                return (
                                  <Skill
                                    key={key}
                                    name={name}
                                    count={count}
                                    isOn={endorsed.includes(key)}
                                    onToggle={() =>
                                      setEndorsed(list =>
                                        list.includes(key) ? list.filter(other => other !== key) : [...list, key],
                                      )
                                    }
                                  />
                                );
                              })}
                            </div>
                          </section>
                          <section>
                            <h3 {...stylex.props(s.sectionTitle)}>Working with {person.first}</h3>
                            <ul {...stylex.props(s.tips)}>
                              {person.tips.map(tip => (
                                <li key={tip}>{tip}</li>
                              ))}
                            </ul>
                          </section>
                        </div>
                      )}
                    </div>
                  </div>

                  <aside {...stylex.props(s.side)}>
                    <section>
                      <h2 {...stylex.props(s.sectionTitle)}>Reporting line</h2>
                      <div {...stylex.props(s.org)}>
                        {person.manager && <OrgRow id={person.manager} depth={0} onOpen={open} />}
                        <OrgRow id={id} depth={person.manager ? 1 : 0} isSelf onOpen={open} />
                        {reports.map((report, index) => (
                          <OrgRow key={report} id={report} isSibling={index > 0} depth={person.manager ? 2 : 1} onOpen={open} />
                        ))}
                      </div>
                    </section>
                    <SharedHours id={id} />
                    <section>
                      <h2 {...stylex.props(s.sectionTitle)}>Contact</h2>
                      <dl {...stylex.props(s.contact)}>
                        <dt {...stylex.props(s.contactKey)}>Email</dt>
                        <dd {...stylex.props(s.contactValue)}>{person.handle}@roster.example</dd>
                        <dt {...stylex.props(s.contactKey)}>Joined</dt>
                        <dd {...stylex.props(s.contactValue)}>{person.joined}</dd>
                      </dl>
                    </section>
                  </aside>
                </div>
              </div>
            </div>
            <FeatureDialog feature={feature} onClose={() => setFeature(null)} />
            <MessageDialog key={id} id={id} isOpen={isMessaging} onOpenChange={setIsMessaging} />
          </LayoutContent>
        }
      />
    </div>
  );
}

function Facts({id, isFollowed}: {id: PersonId; isFollowed: boolean}) {
  const person = PEOPLE[id];
  const localHour = (((NOW / 3600000) % 24) + person.zone + 24) % 24;
  const followers = person.followers + (isFollowed ? 1 : 0);
  return (
    <div {...stylex.props(s.facts)}>
      <span {...stylex.props(s.fact)}>
        <Icon icon={MapPinIcon} size="sm" color="secondary" />
        {person.city}, {clock(localHour)} now
      </span>
      <span {...stylex.props(s.fact)}>
        <Icon icon={UsersRoundIcon} size="sm" color="secondary" />
        {followers.toLocaleString('en-US')} followers
      </span>
    </div>
  );
}
`;export{e as default};