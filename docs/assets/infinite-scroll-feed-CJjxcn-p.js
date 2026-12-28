var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons, a company updates feed.
 *
 * Frame: Layout height="fill". A 60px header holds the mark, search and the
 * compose action. Below it: 224px view and team rail | 680px reading column |
 * 300px discussion rail.
 *
 * The scroll is real. A sentinel under the last post asks for the next page
 * when it comes near the viewport, skeletons with the shape of a post hold
 * the space, and the feed says so when it runs out. Attachments suit their
 * subject: photographs, a latency chart, a focus-ring comparison, a poll, a
 * code change and confidence intervals.
 *
 * Interaction contract:
 *   reactions   toggle in place; the add button offers the ones not used yet
 *   comments    open under the post, and a reply lands in the thread
 *   save        feeds the Saved view and its count
 *   follow      feeds the Following view and its count
 *   discussed   loads far enough to reach the post, then scrolls to it
 *
 * Responsive contract:
 *   >=1240px  rail | feed | discussion rail
 *   >=900px   rail | feed
 *   <900px    feed only; view and team move into a second header row, search
 *             gives way to them, and touch targets grow to 40px
 *
 * Container policy: posts are separated by hairlines on one surface, not
 * wrapped in cards. Fixture policy: fixed posts and dates, local photographs,
 * "today" is Tuesday 30 June 2026.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  BookmarkIcon,
  CheckIcon,
  HeartIcon,
  InboxIcon,
  LightbulbIcon,
  MessageCircleIcon,
  NewspaperIcon,
  PartyPopperIcon,
  PlusIcon,
  SearchIcon,
  SendHorizontalIcon,
  SmilePlusIcon,
  SquarePenIcon,
  ThumbsUpIcon,
  UserRoundCheckIcon,
} from 'lucide-react';

// ============= PEOPLE AND TEAMS =============

type Tone = 'blue' | 'purple' | 'green' | 'orange' | 'teal' | 'pink' | 'red' | 'cyan';
type Team = 'Platform' | 'Design' | 'Growth' | 'Data' | 'Mobile';
type View = 'all' | 'following' | 'saved';

const TEAMS: Record<Team, Tone> = {
  Platform: 'purple',
  Design: 'pink',
  Growth: 'green',
  Data: 'orange',
  Mobile: 'blue',
};
const TEAM_ORDER = Object.keys(TEAMS) as Team[];

interface Person {
  name: string;
  role: string;
  tone: Tone;
}

const PEOPLE = {
  maya: {name: 'Maya Lindqvist', role: 'Head of Platform', tone: 'purple'},
  dev: {name: 'Dev Patel', role: 'Growth engineer', tone: 'green'},
  sana: {name: 'Sana Okafor', role: 'Product designer', tone: 'pink'},
  ines: {name: 'Inês Duarte', role: 'Data lead', tone: 'orange'},
  tomas: {name: 'Tomás Herrera', role: 'Mobile engineer', tone: 'blue'},
  priya: {name: 'Priya Raman', role: 'Accessibility lead', tone: 'teal'},
  noah: {name: 'Noah Kim', role: 'Site reliability', tone: 'cyan'},
  lena: {name: 'Lena Fischer', role: 'Research', tone: 'red'},
  you: {name: 'Alex Moreau', role: 'Product manager', tone: 'blue'},
} satisfies Record<string, Person>;

type PersonId = keyof typeof PEOPLE;

// ============= POSTS =============

type ReactionId = 'like' | 'celebrate' | 'insight' | 'love';

const REACTIONS: Record<ReactionId, {label: string; icon: IconType}> = {
  like: {label: 'Like', icon: ThumbsUpIcon},
  celebrate: {label: 'Celebrate', icon: PartyPopperIcon},
  insight: {label: 'Useful', icon: LightbulbIcon},
  love: {label: 'Love', icon: HeartIcon},
};
const REACTION_ORDER = Object.keys(REACTIONS) as ReactionId[];

interface Comment {
  id: string;
  author: PersonId;
  when: string;
  text: string;
}

type Media = 'latency' | 'focus' | 'poll' | 'code' | 'intervals';

interface Photo {
  src: string;
  alt: string;
  /** Width over height. */
  ratio: number;
  focus?: string;
}

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

interface Post {
  id: string;
  author: PersonId;
  team: Team;
  when: string;
  title: string;
  lead: string;
  more?: string[];
  media?: Media;
  photo?: Photo;
  reactions: Partial<Record<ReactionId, number>>;
  comments: Comment[];
}

const POSTS: Post[] = [
  {
    id: 'biscuit',
    author: 'lena',
    team: 'Growth',
    when: '12 min ago',
    title: 'Biscuit starts on Monday',
    lead: 'She is eleven weeks old, she reports to me, and she will be in the Porto office three days a week. The second floor stays free of dogs for anyone who needs it to.',
    more: ['Please do not feed her at your desk. She has already worked out who does.'],
    photo: {src: photo('catalog/scene-golden-puppy.webp'), alt: 'A golden retriever puppy sitting in clover with her head on one side', ratio: 1.6, focus: '50% 40%'},
    reactions: {love: 64, celebrate: 12, like: 9},
    comments: [
      {id: 'c1', author: 'noah', when: '9 min ago', text: 'Can she be on call?'},
      {id: 'c2', author: 'priya', when: '6 min ago', text: 'Thank you for keeping the second floor clear. That helps.'},
    ],
  },
  {
    id: 'eu-cutover',
    author: 'maya',
    team: 'Platform',
    when: '35 min ago',
    title: 'All EU payments now run on the new service',
    lead: 'We moved the last 20% of traffic at 09:40 UTC and nothing failed. The median authorization went from 310 ms to 180 ms because we no longer cross the Atlantic to check a card.',
    more: [
      'The old service stays warm until Friday. If you see a payment with a pay_v1 prefix after that, it is a bug and we want to know.',
      'Next is the US, starting 13 July. We will use the same four steps: 1%, 10%, 50%, then the rest, with a full business day between each.',
    ],
    media: 'latency',
    reactions: {celebrate: 41, like: 18, insight: 6},
    comments: [
      {id: 'c1', author: 'noah', when: '28 min ago', text: 'Pager stayed quiet all morning. The dual-write check on Thursday paid for itself.'},
      {id: 'c2', author: 'dev', when: '21 min ago', text: 'Checkout completion in Germany is already up a little. I will wait for a full week before I say more.'},
      {id: 'c3', author: 'maya', when: '14 min ago', text: 'Good. Please send me the numbers either way.'},
    ],
  },
  {
    id: 'focus-rings',
    author: 'sana',
    team: 'Design',
    when: '2 hr ago',
    title: 'Focus rings you can see',
    lead: 'Our old ring had a contrast of 1.6 to 1 against white, so keyboard users lost their place. The new one is 4.8 to 1 and sits 2 px outside the control, which means it never blends into a filled button.',
    more: [
      'It ships in version 14 of the component library. You get it by upgrading. If you wrote your own :focus styles, delete them.',
    ],
    media: 'focus',
    reactions: {love: 23, like: 12},
    comments: [
      {id: 'c1', author: 'priya', when: '1 hr ago', text: 'This closes the oldest item on the accessibility list. Thank you.'},
      {id: 'c2', author: 'tomas', when: '52 min ago', text: 'Can we get the same values for iPad keyboards?'},
    ],
  },
  {
    id: 'offsite-week',
    author: 'lena',
    team: 'Growth',
    when: '4 hr ago',
    title: 'Pick a week for the autumn offsite',
    lead: 'Venues hold dates for us until Thursday. All three weeks avoid school holidays in the countries where we have people. Vote once; you can change your mind until then.',
    media: 'poll',
    reactions: {like: 9},
    comments: [
      {id: 'c1', author: 'ines', when: '3 hr ago', text: 'The second week overlaps with quarter close for my team. We can manage, but I voted for the first.'},
    ],
  },
  {
    id: 'image-decode',
    author: 'tomas',
    team: 'Mobile',
    when: 'Yesterday',
    title: 'One line made the Android home screen 400 ms faster',
    lead: 'We decoded product photos at full size and then shrank them. Asking for the size we draw cut memory by 61 MB on a mid-range phone and removed the stutter on first scroll.',
    media: 'code',
    reactions: {insight: 34, celebrate: 15, like: 11},
    comments: [
      {id: 'c1', author: 'maya', when: 'Yesterday', text: 'How did you find it?'},
      {id: 'c2', author: 'tomas', when: 'Yesterday', text: 'A memory trace from a customer on a four-year-old phone. I should test on that phone more often.'},
    ],
  },
  {
    id: 'saturday-walk',
    author: 'priya',
    team: 'Design',
    when: 'Yesterday',
    title: 'The Saturday walk went further than planned',
    lead: 'Fourteen of us set out for the car park loop and came back four hours later by way of a waterfall. The path is step free as far as the pool, and I have marked the benches on the map.',
    photo: {src: photo('catalog/scene-waterfall-hike.webp'), alt: 'A waterfall dropping into a green pool among ferns and mossy trees', ratio: 1.45, focus: '50% 55%'},
    reactions: {love: 31, like: 14},
    comments: [
      {id: 'c1', author: 'sana', when: 'Yesterday', text: 'My knees have filed a ticket. When is the next one?'},
    ],
  },
  {
    id: 'guest-checkout',
    author: 'dev',
    team: 'Growth',
    when: 'Fri 26 Jun',
    title: 'Guest checkout works, but only for new customers',
    lead: 'After three weeks and 212,000 sessions, guest checkout lifts orders from new visitors by 6.1%. Returning customers did not change, and wallet users did slightly worse.',
    more: [
      'We will ship it to new visitors only. For wallet users we think the extra choice slows people down, so the next test hides it when a wallet is present.',
    ],
    media: 'intervals',
    reactions: {insight: 19, like: 14},
    comments: [
      {id: 'c1', author: 'lena', when: 'Fri 26 Jun', text: 'That matches what people told us in interviews: a third way to pay reads as a trap.'},
      {id: 'c2', author: 'ines', when: 'Fri 26 Jun', text: 'Thanks for showing the groups separately. The average would have hidden the wallet result.'},
    ],
  },
  {
    id: 'kyoto',
    author: 'ines',
    team: 'Data',
    when: 'Thu 25 Jun',
    title: 'Notes from three days in Kyoto',
    lead: 'In April the data team met in person for the first time in a year. On the walk back from dinner we agreed on one definition of an active customer, wrote it down, and have now deleted the other four.',
    more: [
      'An active customer placed an order in the last 28 days. Refunded orders do not count. Every dashboard moves to this by 15 July, and the chart titles will say when they have.',
    ],
    photo: {src: photo('catalog/life-kyoto-travel.webp'), alt: 'A stone street in Kyoto at sunset, under cherry blossom and lit paper lanterns', ratio: 1.78},
    reactions: {love: 27, celebrate: 8},
    comments: [
      {id: 'c1', author: 'dev', when: 'Thu 25 Jun', text: 'Five definitions explains a lot of my spring.'},
    ],
  },
  {
    id: 'pager-week',
    author: 'noah',
    team: 'Platform',
    when: 'Wed 24 Jun',
    title: 'We were paged 9 times last week, down from 31',
    lead: 'Most of the old pages told us about things that fixed themselves. We now page only when a customer would notice within ten minutes. Everything else opens a ticket for the morning. I promised pancakes if we got under ten, so: Thursday, nine o’clock, third floor.',
    photo: {src: photo('catalog/scene-pancakes-morning.webp'), alt: 'A tall stack of pancakes with butter, blueberries and syrup', ratio: 1.5, focus: '50% 45%'},
    reactions: {celebrate: 30, like: 16},
    comments: [
      {id: 'c1', author: 'maya', when: 'Wed 24 Jun', text: 'Sleep is a feature.'},
    ],
  },
  {
    id: 'screen-reader',
    author: 'priya',
    team: 'Design',
    when: 'Tue 23 Jun',
    title: 'Come and use checkout with your eyes closed',
    lead: 'On Thursday at 14:00 I will run checkout with a screen reader and then hand you the keyboard. It takes 45 minutes. The last group found four bugs that no automated check had caught.',
    reactions: {like: 21, love: 9},
    comments: [],
  },
  {
    id: 'slow-coffee',
    author: 'sana',
    team: 'Design',
    when: 'Mon 22 Jun',
    title: 'The coffee machine is broken, and we should leave it',
    lead: 'We put a kettle and two filters on the counter while we wait for the part. It takes four minutes to make a cup, and in those four minutes I have now met everyone in Data.',
    photo: {src: photo('catalog/ecom-pourover.webp'), alt: 'A black kettle pouring steaming water over a stoneware coffee filter', ratio: 1.6, focus: '60% 45%'},
    reactions: {like: 38, insight: 11},
    comments: [
      {id: 'c1', author: 'ines', when: 'Mon 22 Jun', text: 'Can confirm. We were there the whole time.'},
    ],
  },
  {
    id: 'crash-free',
    author: 'tomas',
    team: 'Mobile',
    when: 'Mon 22 Jun',
    title: 'iOS 8.4 is out, and 99.93% of sessions are crash free',
    lead: 'That is our best release so far. The remaining crashes come mostly from one map view on iOS 17. We have a fix and will send it on Wednesday.',
    reactions: {celebrate: 24},
    comments: [
      {id: 'c1', author: 'noah', when: 'Mon 22 Jun', text: 'Nice. Is the map crash the one from the store locator?'},
      {id: 'c2', author: 'tomas', when: 'Mon 22 Jun', text: 'Yes, when you rotate the phone while it loads.'},
    ],
  },
  {
    id: 'retired-dashboards',
    author: 'ines',
    team: 'Data',
    when: 'Fri 19 Jun',
    title: 'We are retiring 118 dashboards on 1 July',
    lead: 'Nobody opened them in 90 days. If one of them is yours you already have a message with a link to keep it. One click is enough and we will not ask why.',
    reactions: {like: 17, insight: 5},
    comments: [
      {id: 'c1', author: 'lena', when: 'Fri 19 Jun', text: 'I kept two. The other eleven can go.'},
    ],
  },
  {
    id: 'early-swim',
    author: 'tomas',
    team: 'Mobile',
    when: 'Fri 19 Jun',
    title: 'Six of us swam before the planning meeting',
    lead: 'It was the shortest planning meeting we have had. Nobody wanted to argue about scope with salt in their hair. We meet at the slipway at 06:30 on the first Friday of the month.',
    photo: {src: photo('catalog/scene-ocean-surf.webp'), alt: 'A green wave breaking at sunrise, with cliffs behind it', ratio: 1.6, focus: '55% 50%'},
    reactions: {love: 18, like: 13},
    comments: [],
  },
  {
    id: 'interviews',
    author: 'lena',
    team: 'Growth',
    when: 'Thu 18 Jun',
    title: 'What twelve small shops told us about invoices',
    lead: 'They do not want more templates. They want to know when they will be paid. Nine of the twelve keep a separate spreadsheet for that one question.',
    more: ['The recordings and my notes are in the research library. Please watch at least one before the planning session.'],
    reactions: {insight: 28, like: 7},
    comments: [],
  },
];

const PAGE = 4;
/** The reader last opened the feed on Friday evening; posts above this are new. */
const LAST_SEEN = 'guest-checkout';

const POLL = [
  {id: 'w38', label: '14 to 18 September', place: 'Porto', votes: 46},
  {id: 'w39', label: '21 to 25 September', place: 'Copenhagen', votes: 31},
  {id: 'w41', label: '5 to 9 October', place: 'Ghent', votes: 22},
];

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#A12465, #FF9CCB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #33061D)',
  '--color-text-accent': 'light-dark(#A12465, #FF9CCB)',
  '--cm-soft': 'light-dark(rgba(161, 36, 101, 0.08), rgba(255, 156, 203, 0.13))',
  '--cm-line': 'light-dark(rgba(161, 36, 101, 0.35), rgba(255, 156, 203, 0.4))',
  '--cm-panel': 'light-dark(#F6F8FA, #18181A)',
  '--cm-ghost': 'light-dark(#AEB9C4, #62676F)',
} as CSSProperties;

const PHONE = '@media (max-width: 899px)';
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
  // ---- header ----
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '208px minmax(0, 480px) 1fr', [PHONE]: '1fr auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  brandMark: {width: 28, height: 28, color: 'var(--color-accent)'},
  headerEnd: {display: 'flex', justifyContent: 'flex-end'},
  phoneFilters: {
    gridColumn: '1 / -1',
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
  },
  // ---- left rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)'},
  railTitle: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '24px',
    fontWeight: 600,
  },
  railRow: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    width: '100%',
    height: 34,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  railRowOn: {
    backgroundColor: 'var(--cm-soft)',
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },
  railCount: {fontSize: 12, fontWeight: 400, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  teamChip: {width: 10, height: 10, borderRadius: 3, justifySelf: 'center'},
  // ---- feed ----
  scroller: {
    height: '100%',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
    overflowAnchor: 'none',
  },
  column: {
    maxWidth: 680,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockEnd: 'var(--spacing-10)',
  },
  composer: {
    paddingBlock: 'var(--spacing-5)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  composerClosed: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: '100%',
    height: 44,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'text',
    outline: RING,
  },
  composerOpen: {display: 'grid', gap: 'var(--spacing-3)'},
  composerFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},
  push: {marginInlineStart: 'auto'},
  seen: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: -10,
    height: 20,
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--color-text-accent)',
  },
  seenLine: {flexGrow: 1, height: 1, backgroundColor: 'var(--cm-line)'},
  post: {
    paddingBlock: 'var(--spacing-6)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    scrollMarginBlockStart: 0,
  },
  byline: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  face: {
    display: 'inline-grid',
    placeItems: 'center',
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    fontWeight: 600,
    letterSpacing: '0.01em',
  },
  bylineText: {minWidth: 0, flexGrow: 1},
  bylineName: {display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600},
  follow: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-accent)', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 4,
    outline: RING,
    outlineOffset: 2,
  },
  bylineSub: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  dotSep: {width: 3, height: 3, borderRadius: 2, backgroundColor: 'currentColor', opacity: 0.6},
  title: {
    margin: 0,
    marginBlockStart: 'var(--spacing-4)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 22, [PHONE]: 20},
    lineHeight: {default: '29px', [PHONE]: '26px'},
    fontWeight: 650,
    letterSpacing: '-0.012em',
    textWrap: 'balance',
  },
  para: {
    margin: 0,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '24px',
    textWrap: 'pretty',
  },
  paraMore: {marginBlockStart: 'var(--spacing-3)'},
  moreButton: {
    marginBlockStart: 'var(--spacing-1)',
    paddingInline: 0,
    minHeight: {default: 28, [PHONE]: 40},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-accent)', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    borderRadius: 4,
    outline: RING,
  },
  // ---- attachments ----
  figure: {
    margin: 0,
    marginBlockStart: 'var(--spacing-4)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--cm-panel)',
    overflow: 'hidden',
  },
  figurePad: {padding: 'var(--spacing-4)'},
  figHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 'var(--spacing-3)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  figTitle: {fontWeight: 600, color: 'var(--color-text-primary)'},
  chart: {position: 'relative', height: 148, marginBlock: 'var(--spacing-3)'},
  chartSvg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  chartNote: {position: 'absolute', fontSize: 13, lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},
  chartNoteBig: {display: 'block', fontSize: 20, lineHeight: '26px', fontWeight: 650},
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  compare: {display: 'grid', gridTemplateColumns: '1fr 1fr'},
  compareSide: {
    display: 'grid',
    justifyItems: 'center',
    gap: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-8)',
    paddingBlockEnd: 'var(--spacing-4)',
  },
  compareSplit: {borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  demoButton: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 40,
    paddingInline: {default: 22, [PHONE]: 14},
    borderRadius: 10,
    backgroundColor: '#1D5FD0',
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 600,
  },
  ringOld: {boxShadow: '0 0 0 3px rgba(29, 95, 208, 0.22)'},
  ringNew: {outline: '3px solid var(--color-text-primary)', outlineOffset: 3},
  compareCap: {textAlign: 'center', fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  poll: {display: 'grid', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-4)'},
  pollRow: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 48,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    overflow: 'hidden',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  pollRowOn: {borderColor: 'var(--color-accent)'},
  pollFill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    backgroundColor: 'var(--cm-soft)',
    transitionProperty: 'width',
    transitionDuration: {default: '320ms', [CALM]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  pollRadio: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--cm-ghost)',
  },
  pollRadioOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  pollLabel: {position: 'relative', fontWeight: 500},
  pollPlace: {fontWeight: 400, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  pollVotes: {position: 'relative', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  hint: {margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  code: {
    margin: 0,
    paddingBlock: 'var(--spacing-2)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '22px',
    overflowX: 'auto',
  },
  codeBar: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  codeLine: {display: 'block', width: 'max-content', minWidth: '100%', boxSizing: 'border-box', paddingInline: 'var(--spacing-4)', whiteSpace: 'pre'},
  codeAdd: {backgroundColor: 'var(--color-success-muted)'},
  codeDel: {backgroundColor: 'var(--color-error-muted)'},
  codeSign: {display: 'inline-block', width: 18, color: 'var(--color-text-secondary)'},
  ciRow: {
    display: 'grid',
    gridTemplateColumns: {default: '148px minmax(0, 1fr) 56px', [PHONE]: '104px minmax(0, 1fr) 48px'},
    alignItems: 'center',
    height: 44,
    gap: 'var(--spacing-2)',
    fontSize: 14,
  },
  ciTrack: {position: 'relative', height: '100%'},
  ciZero: {position: 'absolute', insetBlock: 0, insetInlineStart: '40%', width: 1, backgroundColor: 'var(--cm-ghost)'},
  ciBar: {position: 'absolute', top: '50%', height: 6, marginTop: -3, borderRadius: 3, opacity: 0.32},
  ciDot: {position: 'absolute', top: '50%', width: 12, height: 12, marginTop: -6, marginInlineStart: -6, borderRadius: 6},
  ciValue: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  photo: {display: 'block', width: '100%', height: 'auto', objectFit: 'cover'},
  // ---- actions ----
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 'var(--spacing-4)',
    marginInlineStart: -2,
  },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: {default: 30, [PHONE]: 40},
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
    transform: {default: 'none', ':active': 'scale(0.96)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '120ms', [CALM]: '0ms'},
  },
  pillOn: {
    borderColor: 'var(--cm-line)',
    backgroundColor: 'var(--cm-soft)',
    color: 'var(--color-text-accent)',
  },
  pillQuiet: {borderColor: 'transparent', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  picker: {display: 'flex', gap: 2},
  // ---- comments ----
  thread: {
    marginBlockStart: 'var(--spacing-4)',
    display: 'grid',
    gap: 'var(--spacing-4)',
  },
  comment: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 'var(--spacing-3)'},
  commentName: {fontWeight: 600, marginInlineEnd: 'var(--spacing-2)'},
  commentWhen: {fontSize: 13, color: 'var(--color-text-secondary)'},
  commentText: {margin: 0, lineHeight: '21px', textWrap: 'pretty'},
  reply: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  // ---- loading ----
  loading: {paddingBlock: 'var(--spacing-6)', display: 'grid', gap: 'var(--spacing-3)'},
  loadingHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  loadingLines: {display: 'grid', gap: 6, flexGrow: 1},
  loadingFoot: {display: 'flex', gap: 'var(--spacing-2)'},
  end: {
    display: 'grid',
    justifyItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-8)',
    color: 'var(--color-text-secondary)',
    textAlign: 'center',
  },
  empty: {display: 'grid', placeItems: 'center', minHeight: 420},
  // ---- right rail ----
  topicRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  topicTitle: {textWrap: 'pretty', fontWeight: 500},
  topicSub: {fontSize: 13, color: 'var(--color-text-secondary)'},
  topicCount: {
    display: 'inline-flex',
    alignItems: 'center',
    alignSelf: 'start',
    gap: 4,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  person: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-2)',
  },
  personName: {fontWeight: 500},
});

// ============= SMALL PIECES =============

function initials(name: string) {
  const parts = name.split(' ');
  return parts[0][0] + parts[parts.length - 1][0];
}

function Face({id, size}: {id: PersonId; size: number}) {
  const person = PEOPLE[id];
  return (
    <span
      aria-hidden
      {...stylex.props(s.face)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        backgroundColor: \`var(--color-background-\${person.tone})\`,
        color: \`var(--color-text-\${person.tone})\`,
      }}>
      {initials(person.name)}
    </span>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.brandMark)}>
      <path d="M4 8a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-6l-6 5v-5.4A5 5 0 0 1 4 15z" fill="currentColor" />
      <g fill="var(--color-background-surface)">
        <circle cx="9.6" cy="11.5" r="1.7" />
        <circle cx="14" cy="11.5" r="1.7" />
        <circle cx="18.4" cy="11.5" r="1.7" />
      </g>
    </svg>
  );
}

// ============= ATTACHMENTS =============

const LATENCY = [
  312, 308, 315, 311, 306, 318, 312, 309, 314, 307, 311, 316, 310, 305, 298, 262, 214, 189, 183,
  180, 184, 178, 181, 179, 182, 177, 180, 179,
];

function LatencyChart() {
  const y = (v: number) => ((340 - v) / 240) * 100;
  const x = (i: number) => (i / (LATENCY.length - 1)) * 100;
  const line = LATENCY.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i).toFixed(2)} \${y(v).toFixed(2)}\`).join('');
  return (
    <figure {...stylex.props(s.figure, s.figurePad)}>
      <div {...stylex.props(s.figHead)}>
        <span {...stylex.props(s.figTitle)}>Median authorization, EU</span>
        <span>Today, UTC</span>
      </div>
      <div {...stylex.props(s.chart)}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="Median authorization time falls from 310 to 180 milliseconds at 09:40"
          {...stylex.props(s.chartSvg)}>
          <line x1="0" x2="100" y1="100" y2="100" stroke="var(--color-border)" vectorEffect="non-scaling-stroke" />
          <line
            x1={x(14)}
            x2={x(14)}
            y1="-2"
            y2="100"
            stroke="var(--cm-ghost)"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
          <path d={\`\${line}L100 100L0 100Z\`} fill="var(--cm-soft)" />
          <path
            d={line}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span {...stylex.props(s.chartNote)} style={{left: 0, top: '19%'}}>
          <b {...stylex.props(s.chartNoteBig)}>310 ms</b>
        </span>
        <span {...stylex.props(s.chartNote)} style={{right: 0, top: '38%', textAlign: 'end'}}>
          <b {...stylex.props(s.chartNoteBig)}>180 ms</b>
        </span>
      </div>
      <div {...stylex.props(s.axis)}>
        <span>08:00</span>
        <span>09:40 cutover</span>
        <span>11:20</span>
      </div>
    </figure>
  );
}

function FocusCompare() {
  return (
    <figure {...stylex.props(s.figure)}>
      <div {...stylex.props(s.compare)}>
        <div {...stylex.props(s.compareSide)}>
          <span {...stylex.props(s.demoButton, s.ringOld)}>Pay €48.00</span>
          <span {...stylex.props(s.compareCap)}>
            <span {...stylex.props(s.figTitle)}>Before</span> 1.6 to 1
          </span>
        </div>
        <div {...stylex.props(s.compareSide, s.compareSplit)}>
          <span {...stylex.props(s.demoButton, s.ringNew)}>Pay €48.00</span>
          <span {...stylex.props(s.compareCap)}>
            <span {...stylex.props(s.figTitle)}>After</span> 4.8 to 1
          </span>
        </div>
      </div>
    </figure>
  );
}

function Poll() {
  const [choice, setChoice] = useState<string | null>(null);
  const total = POLL.reduce((sum, option) => sum + option.votes, 0) + (choice ? 1 : 0);
  return (
    <div role="radiogroup" aria-label="Pick a week" {...stylex.props(s.poll)}>
      {POLL.map(option => {
        const isOn = choice === option.id;
        const share = Math.round(((option.votes + (isOn ? 1 : 0)) / total) * 100);
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isOn}
            onClick={() => setChoice(isOn ? null : option.id)}
            {...stylex.props(s.pollRow, isOn && s.pollRowOn)}>
            {choice && <span {...stylex.props(s.pollFill)} style={{width: \`\${share}%\`}} />}
            <span {...stylex.props(s.pollRadio, isOn && s.pollRadioOn)}>
              {isOn && <CheckIcon size={12} strokeWidth={3} />}
            </span>
            <span {...stylex.props(s.pollLabel)}>
              {option.label} <span {...stylex.props(s.pollPlace)}>{option.place}</span>
            </span>
            <span {...stylex.props(s.pollVotes)}>{choice ? \`\${share}%\` : ''}</span>
          </button>
        );
      })}
      <p {...stylex.props(s.hint)}>
        {total} votes, closes Thursday. {choice ? 'Select your answer again to remove it.' : 'Vote to see the results.'}
      </p>
    </div>
  );
}

const CODE: Array<[' ' | '+' | '-', string]> = [
  [' ', 'imageLoader.enqueue('],
  [' ', '  ImageRequest.Builder(context)'],
  [' ', '    .data(product.photoUrl)'],
  ['-', '    .size(Size.ORIGINAL)'],
  ['+', '    .size(tile.width, tile.height)'],
  [' ', '    .target(photoView)'],
  [' ', '    .build(),'],
  [' ', ')'],
];

function CodeChange() {
  return (
    <figure {...stylex.props(s.figure)}>
      <div {...stylex.props(s.codeBar)}>
        <span>ProductTile.kt</span>
        <span>+1 −1</span>
      </div>
      <pre tabIndex={0} {...stylex.props(s.code)}>
        {CODE.map(([sign, text]) => (
          <span key={text} {...stylex.props(s.codeLine, sign === '+' && s.codeAdd, sign === '-' && s.codeDel)}>
            <span {...stylex.props(s.codeSign)}>{sign === '-' ? '−' : sign}</span>
            {text}
          </span>
        ))}
      </pre>
    </figure>
  );
}

const INTERVALS = [
  {label: 'New visitors', low: 4.4, mid: 6.1, high: 7.8, color: 'var(--color-success)'},
  {label: 'Returning', low: -1.2, mid: 0.2, high: 1.6, color: 'var(--color-data-neutral)'},
  {label: 'Wallet users', low: -3.1, mid: -1.9, high: -0.7, color: 'var(--color-error)'},
];

function Intervals() {
  const at = (v: number) => \`\${40 + v * 7}%\`;
  return (
    <figure {...stylex.props(s.figure, s.figurePad)}>
      <div {...stylex.props(s.figHead)}>
        <span {...stylex.props(s.figTitle)}>Change in completed orders</span>
        <span>95% interval</span>
      </div>
      <div style={{marginBlockStart: 8}}>
        {INTERVALS.map(row => (
          <div key={row.label} {...stylex.props(s.ciRow)}>
            <span>{row.label}</span>
            <span {...stylex.props(s.ciTrack)}>
              <span {...stylex.props(s.ciZero)} />
              <span
                {...stylex.props(s.ciBar)}
                style={{left: at(row.low), width: \`\${(row.high - row.low) * 7}%\`, backgroundColor: row.color}}
              />
              <span {...stylex.props(s.ciDot)} style={{left: at(row.mid), backgroundColor: row.color}} />
            </span>
            <span {...stylex.props(s.ciValue)}>
              {row.mid > 0 ? '+' : '−'}
              {Math.abs(row.mid)}%
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}

function PhotoFigure({picture}: {picture: Photo}) {
  return (
    <figure {...stylex.props(s.figure)}>
      <img src={picture.src} alt={picture.alt} style={{aspectRatio: picture.ratio, objectPosition: picture.focus}} {...stylex.props(s.photo)} />
    </figure>
  );
}

const MEDIA: Record<Media, () => ReactNode> = {
  latency: LatencyChart,
  focus: FocusCompare,
  poll: Poll,
  code: CodeChange,
  intervals: Intervals,
};

// ============= POST =============

interface PostActions {
  isSaved: boolean;
  isFollowed: boolean;
  isThreadOpen: boolean;
  mine: ReactionId[];
  replies: Comment[];
  onSave: () => void;
  onFollow: () => void;
  onThread: () => void;
  onReact: (id: ReactionId) => void;
  onReply: (text: string) => void;
  onMute: () => void;
}

function PostArticle({post, ...on}: {post: Post} & PostActions) {
  const [isLong, setIsLong] = useState(false);
  const [draft, setDraft] = useState('');
  const [isPicking, setIsPicking] = useState(false);
  const person = PEOPLE[post.author];
  const Attachment = post.media ? MEDIA[post.media] : null;
  const comments = [...post.comments, ...on.replies];
  const count = (id: ReactionId) => (post.reactions[id] ?? 0) + (on.mine.includes(id) ? 1 : 0);
  const shown = REACTION_ORDER.filter(id => count(id) > 0).sort(
    (a, b) => (post.reactions[b] ?? 0) - (post.reactions[a] ?? 0),
  );
  const send = () => {
    if (!draft.trim()) return;
    on.onReply(draft.trim());
    setDraft('');
  };

  return (
    <article data-post={post.id} aria-labelledby={\`\${post.id}-title\`} {...stylex.props(s.post)}>
      <div {...stylex.props(s.byline)}>
        <Face id={post.author} size={40} />
        <div {...stylex.props(s.bylineText)}>
          <div {...stylex.props(s.bylineName)}>
            {person.name}
            {!on.isFollowed && post.author !== 'you' && (
              <button type="button" onClick={on.onFollow} {...stylex.props(s.follow)}>
                Follow
              </button>
            )}
          </div>
          <div {...stylex.props(s.bylineSub)}>
            <span {...stylex.props(s.teamChip)} style={{backgroundColor: \`var(--color-border-\${TEAMS[post.team]})\`}} />
            {post.team}
            <span {...stylex.props(s.dotSep)} />
            {post.when}
          </div>
        </div>
        <MoreMenu
          size="sm"
          label={\`More for \${post.title}\`}
          items={[
            {label: on.isSaved ? 'Remove from saved' : 'Save for later', onClick: on.onSave},
            {label: on.isFollowed ? \`Unfollow \${person.name}\` : \`Follow \${person.name}\`, onClick: on.onFollow},
            {type: 'divider'},
            {label: 'Hide this post', onClick: on.onMute},
          ]}
        />
      </div>

      <h2 id={\`\${post.id}-title\`} {...stylex.props(s.title)}>
        {post.title}
      </h2>
      <p {...stylex.props(s.para)}>{post.lead}</p>
      {isLong &&
        post.more?.map(text => (
          <p key={text} {...stylex.props(s.para, s.paraMore)}>
            {text}
          </p>
        ))}
      {post.more && (
        <button type="button" aria-expanded={isLong} onClick={() => setIsLong(!isLong)} {...stylex.props(s.moreButton)}>
          {isLong ? 'Show less' : 'Read more'}
        </button>
      )}
      {post.photo && <PhotoFigure picture={post.photo} />}
      {Attachment && <Attachment />}

      <div {...stylex.props(s.actions)}>
        {shown.map(id => (
          <button
            key={id}
            type="button"
            aria-pressed={on.mine.includes(id)}
            aria-label={\`\${REACTIONS[id].label}, \${count(id)}\`}
            onClick={() => on.onReact(id)}
            {...stylex.props(s.pill, on.mine.includes(id) && s.pillOn)}>
            <Icon icon={REACTIONS[id].icon} size="sm" color="inherit" />
            {count(id)}
          </button>
        ))}
        {shown.length < REACTION_ORDER.length && (
          <Popover
            isOpen={isPicking}
            onOpenChange={setIsPicking}
            placement="above"
            padding={1}
            label="Add a reaction"
            content={
              <div {...stylex.props(s.picker)}>
                {REACTION_ORDER.filter(id => !shown.includes(id)).map(id => (
                  <Button
                    key={id}
                    size="sm"
                    variant="ghost"
                    label={REACTIONS[id].label}
                    icon={<Icon icon={REACTIONS[id].icon} size="sm" />}
                    onClick={() => {
                      on.onReact(id);
                      setIsPicking(false);
                    }}
                  />
                ))}
              </div>
            }>
            <button type="button" aria-label="Add a reaction" {...stylex.props(s.pill, s.pillQuiet)}>
              <Icon icon={SmilePlusIcon} size="sm" color="inherit" />
            </button>
          </Popover>
        )}
        <button
          type="button"
          aria-expanded={on.isThreadOpen}
          aria-label={\`\${comments.length} comments\`}
          onClick={on.onThread}
          {...stylex.props(s.pill, s.pillQuiet, s.push)}>
          <Icon icon={MessageCircleIcon} size="sm" color="inherit" />
          {comments.length > 0 ? comments.length : 'Comment'}
        </button>
        <button
          type="button"
          aria-pressed={on.isSaved}
          aria-label={on.isSaved ? 'Remove from saved' : 'Save for later'}
          onClick={on.onSave}
          {...stylex.props(s.pill, s.pillQuiet, on.isSaved && s.pillOn)}>
          <BookmarkIcon size={16} fill={on.isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      {on.isThreadOpen && (
        <div {...stylex.props(s.thread)}>
          {comments.map(comment => (
            <div key={comment.id} {...stylex.props(s.comment)}>
              <Face id={comment.author} size={28} />
              <div>
                <span {...stylex.props(s.commentName)}>{PEOPLE[comment.author].name}</span>
                <span {...stylex.props(s.commentWhen)}>{comment.when}</span>
                <p {...stylex.props(s.commentText)}>{comment.text}</p>
              </div>
            </div>
          ))}
          <div {...stylex.props(s.reply)}>
            <Face id="you" size={28} />
            <TextInput
              label={\`Comment on \${post.title}\`}
              isLabelHidden
              value={draft}
              onChange={setDraft}
              onEnter={send}
              placeholder={comments.length ? 'Write a comment' : 'Write the first comment'}
              autoComplete="off"
            />
            <IconButton
              label="Send comment"
              variant="ghost"
              isDisabled={!draft.trim()}
              icon={<Icon icon={SendHorizontalIcon} size="sm" />}
              onClick={send}
            />
          </div>
        </div>
      )}
    </article>
  );
}

function PostSkeleton({hasMedia}: {hasMedia?: boolean}) {
  return (
    <div aria-hidden {...stylex.props(s.loading)}>
      <div {...stylex.props(s.loadingHead)}>
        <Skeleton width={40} height={40} radius="rounded" />
        <div {...stylex.props(s.loadingLines)}>
          <Skeleton width={132} height={12} index={1} />
          <Skeleton width={92} height={10} index={2} />
        </div>
      </div>
      <Skeleton width="72%" height={22} index={3} />
      <Skeleton width="100%" height={12} index={4} />
      <Skeleton width="94%" height={12} index={5} />
      <Skeleton width="58%" height={12} index={6} />
      {hasMedia && <Skeleton width="100%" height={168} index={7} />}
      <div {...stylex.props(s.loadingFoot)}>
        <Skeleton width={58} height={28} radius="rounded" index={8} />
        <Skeleton width={58} height={28} radius="rounded" index={9} />
      </div>
    </div>
  );
}

// ============= COMPOSER =============

function Composer({
  isOpen,
  onOpen,
  onClose,
  onPost,
}: {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onPost: (title: string, body: string, team: Team) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [team, setTeam] = useState<Team>('Growth');
  const isReady = title.trim().length > 0 && body.trim().length > 0;
  if (!isOpen) {
    return (
      <div {...stylex.props(s.composer)}>
        <button type="button" onClick={onOpen} {...stylex.props(s.composerClosed)}>
          <Face id="you" size={24} />
          Share an update with everyone
        </button>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.composer, s.composerOpen)}>
      <TextInput label="Title" value={title} onChange={setTitle} hasAutoFocus placeholder="What changed?" autoComplete="off" />
      <TextArea label="Update" value={body} onChange={setBody} rows={4} placeholder="Say what happened and who should care." />
      <div {...stylex.props(s.composerFoot)}>
        <Selector
          label="Team"
          isLabelHidden
          size="sm"
          value={team}
          onChange={value => setTeam(value as Team)}
          options={TEAM_ORDER}
        />
        <span {...stylex.props(s.push)} />
        <Button label="Cancel" size="sm" variant="ghost" onClick={onClose} />
        <Button
          label="Post"
          size="sm"
          variant="primary"
          isDisabled={!isReady}
          onClick={() => {
            onPost(title.trim(), body.trim(), team);
            setTitle('');
            setBody('');
          }}
        />
      </div>
    </div>
  );
}

// ============= PAGE =============

const flip = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter(other => other !== item) : [...list, item];

export default function InfiniteScrollFeed() {
  const hasRail = useMediaQuery('(min-width: 900px)');
  const hasDiscussion = useMediaQuery('(min-width: 1240px)');

  const [view, setView] = useState<View>('all');
  const [team, setTeam] = useState<Team | 'all'>('all');
  const [search, setSearch] = useState('');
  const [saved, setSaved] = useState<string[]>(['image-decode', 'interviews']);
  const [followed, setFollowed] = useState<PersonId[]>(['maya', 'dev', 'sana']);
  const [hidden, setHidden] = useState<string[]>([]);
  const [mine, setMine] = useState<Record<string, ReactionId[]>>({'focus-rings': ['love']});
  const [threads, setThreads] = useState<string[]>([]);
  const [replies, setReplies] = useState<Record<string, Comment[]>>({});
  const [written, setWritten] = useState<Post[]>([]);
  const [isComposing, setIsComposing] = useState(false);
  const [loaded, setLoaded] = useState(PAGE);
  const [target, setTarget] = useState<string | null>(null);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const everything = useMemo(
    () => [...written, ...POSTS].filter(post => !hidden.includes(post.id)),
    [written, hidden],
  );
  const inView = (post: Post, which: View) =>
    which === 'all' ||
    (which === 'saved' ? saved.includes(post.id) : followed.includes(post.author));
  const needle = search.trim().toLowerCase();
  const matching = everything.filter(
    post =>
      inView(post, view) &&
      (team === 'all' || post.team === team) &&
      (!needle ||
        \`\${post.title} \${post.lead} \${post.more?.join(' ') ?? ''} \${PEOPLE[post.author].name}\`
          .toLowerCase()
          .includes(needle)),
  );
  const visible = matching.slice(0, loaded);
  const hasMore = matching.length > visible.length;
  const isFiltered = view !== 'all' || team !== 'all' || needle.length > 0;

  const restart = () => {
    setLoaded(PAGE);
    scrollerRef.current?.scrollTo({top: 0});
  };

  // Ask for the next page when the sentinel comes within 300px of the view.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!hasMore || !sentinel) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (entry.isIntersecting) {
          timer = window.setTimeout(() => setLoaded(count => count + PAGE), 900);
        }
      },
      {root: scrollerRef.current, rootMargin: '0px 0px 300px 0px'},
    );
    observer.observe(sentinel);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [hasMore, loaded, view, team, needle]);

  // A discussion link can point past the loaded pages.
  useEffect(() => {
    if (!target) return;
    const element = scrollerRef.current?.querySelector(\`[data-post="\${target}"]\`);
    if (element) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({block: 'start', behavior: calm ? 'auto' : 'smooth'});
      setTarget(null);
    }
  }, [target, loaded]);

  const openDiscussion = (id: string) => {
    const index = everything.findIndex(post => post.id === id);
    setView('all');
    setTeam('all');
    setSearch('');
    setLoaded(count => Math.max(count, index + 1));
    setThreads(list => (list.includes(id) ? list : [...list, id]));
    setTarget(id);
  };

  const commentCount = (post: Post) => post.comments.length + (replies[post.id]?.length ?? 0);
  const discussed = [...everything]
    .filter(post => commentCount(post) > 1)
    .sort((a, b) => commentCount(b) - commentCount(a))
    .slice(0, 4);
  const strangers = (['ines', 'priya', 'tomas', 'noah', 'lena'] as PersonId[]).filter(
    id => !followed.includes(id),
  );

  const views: Array<{id: View; label: string; icon: IconType}> = [
    {id: 'all', label: 'Everything', icon: NewspaperIcon},
    {id: 'following', label: 'Following', icon: UserRoundCheckIcon},
    {id: 'saved', label: 'Saved', icon: BookmarkIcon},
  ];
  const pickView = (next: View) => {
    setView(next);
    restart();
  };
  const pickTeam = (next: Team | 'all') => {
    setTeam(next);
    restart();
  };
  const clear = () => {
    setView('all');
    setTeam('all');
    setSearch('');
    restart();
  };
  const compose = () => {
    setIsComposing(true);
    scrollerRef.current?.scrollTo({top: 0});
  };

  const seenIndex = visible.findIndex(post => post.id === LAST_SEEN);

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BrandMark />
                <Heading level={1} style={{fontSize: 17, lineHeight: '24px'}}>
                  Commons
                </Heading>
              </div>
              {hasRail && (
                <TextInput
                  label="Search updates"
                  isLabelHidden
                  width="100%"
                  value={search}
                  onChange={value => {
                    setSearch(value);
                    restart();
                  }}
                  placeholder="Search updates and people"
                  startIcon={SearchIcon}
                  hasClear
                  autoComplete="off"
                />
              )}
              <div {...stylex.props(s.headerEnd)}>
                <Button
                  variant="primary"
                  label="New post"
                  icon={<Icon icon={SquarePenIcon} size="sm" color="inherit" />}
                  onClick={compose}
                />
              </div>
              {!hasRail && (
                <div {...stylex.props(s.phoneFilters)}>
                  <SegmentedControl label="View" value={view} onChange={value => pickView(value as View)}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="following" label="Following" />
                    <SegmentedControlItem value="saved" label="Saved" />
                  </SegmentedControl>
                  <Selector
                    label="Team"
                    isLabelHidden
                    width={122}
                    value={team}
                    onChange={value => pickTeam(value as Team | 'all')}
                    options={[{value: 'all', label: 'All teams'}, ...TEAM_ORDER]}
                  />
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={224} padding={3} role="navigation" label="Views and teams">
              <div {...stylex.props(s.rail)}>
                <div>
                  {views.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={view === item.id ? 'true' : undefined}
                      onClick={() => pickView(item.id)}
                      {...stylex.props(s.railRow, view === item.id && s.railRowOn)}>
                      <Icon icon={item.icon} size="sm" color={view === item.id ? 'accent' : 'secondary'} />
                      {item.label}
                      <span {...stylex.props(s.railCount)}>
                        {everything.filter(post => inView(post, item.id)).length}
                      </span>
                    </button>
                  ))}
                </div>
                <div>
                  <h2 {...stylex.props(s.railTitle)}>Teams</h2>
                  {TEAM_ORDER.map(name => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={team === name}
                      onClick={() => pickTeam(team === name ? 'all' : name)}
                      {...stylex.props(s.railRow, team === name && s.railRowOn)}>
                      <span {...stylex.props(s.teamChip)} style={{backgroundColor: \`var(--color-border-\${TEAMS[name]})\`}} />
                      {name}
                      <span {...stylex.props(s.railCount)}>
                        {everything.filter(post => post.team === name && inView(post, view)).length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div ref={scrollerRef} {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.column)}>
                {(!isFiltered || isComposing) && (
                  <Composer
                    isOpen={isComposing}
                    onOpen={() => setIsComposing(true)}
                    onClose={() => setIsComposing(false)}
                    onPost={(title, body, postTeam) => {
                      setWritten(list => [
                        {
                          id: \`mine-\${list.length + 1}\`,
                          author: 'you',
                          team: postTeam,
                          when: 'Just now',
                          title,
                          lead: body,
                          reactions: {},
                          comments: [],
                        },
                        ...list,
                      ]);
                      setIsComposing(false);
                      clear();
                    }}
                  />
                )}
                {visible.map((post, index) => (
                  <div key={post.id}>
                    {index === seenIndex && index > 0 && (
                      <div {...stylex.props(s.seen)}>
                        <span {...stylex.props(s.seenLine)} />
                        You read this far on Friday
                        <span {...stylex.props(s.seenLine)} />
                      </div>
                    )}
                    <PostArticle
                      post={post}
                      isSaved={saved.includes(post.id)}
                      isFollowed={followed.includes(post.author)}
                      isThreadOpen={threads.includes(post.id)}
                      mine={mine[post.id] ?? []}
                      replies={replies[post.id] ?? []}
                      onSave={() => setSaved(list => flip(list, post.id))}
                      onFollow={() => setFollowed(list => flip(list, post.author))}
                      onThread={() => setThreads(list => flip(list, post.id))}
                      onMute={() => setHidden(list => [...list, post.id])}
                      onReact={id =>
                        setMine(all => ({...all, [post.id]: flip(all[post.id] ?? [], id)}))
                      }
                      onReply={text =>
                        setReplies(all => {
                          const list = all[post.id] ?? [];
                          return {
                            ...all,
                            [post.id]: [
                              ...list,
                              {id: \`mine-\${list.length + 1}\`, author: 'you', when: 'Just now', text},
                            ],
                          };
                        })
                      }
                    />
                  </div>
                ))}
                {hasMore && (
                  <div ref={sentinelRef} role="status" aria-label="Loading more updates">
                    <PostSkeleton hasMedia />
                    <PostSkeleton />
                  </div>
                )}
                {!hasMore && matching.length > 0 && (
                  <div {...stylex.props(s.end)}>
                    {isFiltered ? (
                      <>
                        <span>
                          {matching.length === 1 ? 'That is the only match.' : \`That is all \${matching.length}.\`}
                        </span>
                        <Button size="sm" variant="secondary" label="Show everything" onClick={clear} />
                      </>
                    ) : (
                      <>
                        <span>You have reached 18 June, the oldest update.</span>
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Back to top"
                          onClick={() => scrollerRef.current?.scrollTo({top: 0, behavior: 'smooth'})}
                        />
                      </>
                    )}
                  </div>
                )}
                {matching.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      icon={<Icon icon={view === 'saved' ? BookmarkIcon : InboxIcon} size="lg" color="secondary" />}
                      title={needle ? \`Nothing mentions “\${search.trim()}”\` : 'No updates here'}
                      description={
                        view === 'saved' && !needle
                          ? 'Save a post and it will wait for you here.'
                          : 'Try another team, or show everything.'
                      }
                      actions={<Button variant="secondary" label="Show everything" onClick={clear} />}
                    />
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
        end={
          hasDiscussion ? (
            <LayoutPanel hasDivider width={300} padding={3} role="complementary" label="Discussion">
              <div {...stylex.props(s.rail)}>
                <section>
                  <h2 {...stylex.props(s.railTitle)}>Most discussed</h2>
                  {discussed.map(post => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => openDiscussion(post.id)}
                      {...stylex.props(s.topicRow)}>
                      <span>
                        <span {...stylex.props(s.topicTitle)}>{post.title}</span>
                        <br />
                        <span {...stylex.props(s.topicSub)}>{PEOPLE[post.author].name}</span>
                      </span>
                      <span {...stylex.props(s.topicCount)}>
                        <MessageCircleIcon size={14} />
                        {commentCount(post)}
                      </span>
                    </button>
                  ))}
                </section>
                {strangers.length > 0 && (
                  <section>
                    <h2 {...stylex.props(s.railTitle)}>People you could follow</h2>
                    {strangers.slice(0, 3).map(id => (
                      <div key={id} {...stylex.props(s.person)}>
                        <Face id={id} size={32} />
                        <div>
                          <div {...stylex.props(s.personName)}>{PEOPLE[id].name}</div>
                          <div {...stylex.props(s.topicSub)}>{PEOPLE[id].role}</div>
                        </div>
                        <IconButton
                          size="sm"
                          variant="secondary"
                          label={\`Follow \${PEOPLE[id].name}\`}
                          icon={<Icon icon={PlusIcon} size="sm" />}
                          onClick={() => setFollowed(list => [...list, id])}
                        />
                      </div>
                    ))}
                  </section>
                )}
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};