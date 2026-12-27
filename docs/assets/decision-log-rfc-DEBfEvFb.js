var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Seal: the record of what an engineering team decided, and why.
 *
 * Frame: 56px header | 328px list of decisions | the proposal as a document |
 * 312px sign-off.
 *
 * A proposal needs three seals and no unanswered concern. Seals, open
 * concerns, and the Accept button are all worked out from the reviewers and
 * the comment threads, so answering a thread can be what unlocks a decision.
 *
 * Interaction contract:
 *   list                 search, or show only open or decided
 *   Compare / For and against   two readings of the same options
 *   number in the margin opens the comments on that paragraph
 *   Resolve              closes a thread, and the concern that came from it
 *   Approve / Concern    your own stance; press again to take it back
 *   Accept               settles the proposal and moves it in the list
 *   This replaced…       jumps along the chain of decisions
 *
 * Responsive contract:
 *   >=1200px  list | document | sign-off
 *   <1200px   sign-off moves under the document
 *   <820px    the list is the first screen; a proposal opens over it
 *   <640px    options stack, one card each
 *
 * Fixture policy: fixed to Wednesday, July 15, 2026. No clock, no network.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowLeftIcon, CheckIcon, MessageSquareIcon, PlusIcon, SearchIcon} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'marcus' | 'priya' | 'sofia' | 'jonah' | 'dana' | 'tom' | 'elena' | 'grace';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  wall: string;
  cut: 'short' | 'bun' | 'long' | 'curly';
  hasGlasses?: boolean;
  hasBeard?: boolean;
}

/** A person drawn as an SVG data URI, so Astryx Avatar can show it at any size. */
function portrait({skin, hair, shirt, wall, cut, hasGlasses, hasBeard}: Look): string {
  const back = {
    short: '',
    curly: '',
    bun: \`<circle cx="204" cy="52" r="28" fill="\${hair}"/>\`,
    long: \`<path d="M124 160C112 80 150 46 202 46C258 46 290 84 277 166C282 222 292 262 280 300H122C110 260 124 212 124 160Z" fill="\${hair}"/>\`,
  }[cut];
  const front = {
    short: \`<path d="M134 150C122 82 156 50 206 52C254 54 280 86 266 150C262 124 254 112 242 104C214 98 178 100 156 106C144 116 138 130 134 150Z" fill="\${hair}"/>\`,
    bun: \`<path d="M135 146C128 84 158 56 202 56C248 56 274 86 265 146C258 116 236 92 202 90C166 92 142 116 135 146Z" fill="\${hair}"/>\`,
    long: \`<path d="M133 168C126 98 156 62 186 62C184 96 160 118 133 168ZM182 60C236 52 272 92 267 170C258 132 222 116 182 60Z" fill="\${hair}"/>\`,
    curly: \`<g fill="\${hair}"><circle cx="148" cy="112" r="24"/><circle cx="160" cy="82" r="27"/><circle cx="192" cy="64" r="28"/><circle cx="226" cy="68" r="27"/><circle cx="250" cy="92" r="25"/><circle cx="258" cy="120" r="19"/></g>\`,
  }[cut];
  const beard = hasBeard ? \`<path d="M138 156C138 206 164 243 200 243C236 243 262 206 262 156C256 180 246 188 232 184C220 176 180 176 168 184C154 188 144 180 138 156Z" fill="\${hair}" opacity=".92"/>\` : '';
  const glasses = hasGlasses ? '<g stroke="#26201D" stroke-width="5" fill="none"><rect x="151" y="138" width="43" height="31" rx="12"/><rect x="206" y="138" width="43" height="31" rx="12"/><path d="M194 150Q200 146 206 150"/></g>' : '';
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="70 26 260 260"><path d="M70 26h260v260H70z" fill="\${wall}"/>\${back}<path d="M22 400C28 326 86 298 156 282H244C314 298 372 326 378 400Z" fill="\${shirt}"/><path d="M168 210H232L236 280C222 304 178 304 164 280Z" fill="\${skin}"/><path d="M168 214H232L234 244C214 260 186 260 167 244Z" opacity=".16"/><path d="M138 140C138 92 164 72 200 72S262 92 262 140C262 198 236 236 200 236S138 198 138 140Z" fill="\${skin}"/>\${beard}\${front}<g fill="#1C1512"><ellipse cx="173" cy="152" rx="6" ry="7"/><ellipse cx="227" cy="152" rx="6" ry="7"/></g><path d="M180 199Q200 212 220 199" stroke="\${hasBeard ? '#D79A85' : '#8A3B33'}" stroke-width="5" fill="none" stroke-linecap="round"/>\${glasses}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

interface Person {
  name: string;
  first: string;
  src: string;
}

const PEOPLE: Record<PersonId, Person> = {
  marcus: {name: 'Marcus Webb', first: 'Marcus', src: portrait({skin: '#9A6544', hair: '#1E1613', shirt: '#2D6F78', wall: '#EBDCC4', cut: 'short', hasGlasses: true, hasBeard: true})},
  priya: {name: 'Priya Raman', first: 'Priya', src: portrait({skin: '#B98058', hair: '#231815', shirt: '#C2553D', wall: '#C9D9D2', cut: 'long'})},
  sofia: {name: 'Sofia Ortiz', first: 'Sofia', src: portrait({skin: '#E0AC85', hair: '#5A3420', shirt: '#E6B84C', wall: '#C9D3E6', cut: 'bun'})},
  jonah: {name: 'Jonah Fields', first: 'Jonah', src: portrait({skin: '#F0C6A4', hair: '#A65F2D', shirt: '#4B5B8C', wall: '#E8D3CB', cut: 'curly'})},
  dana: {name: 'Dana Whitfield', first: 'Dana', src: portrait({skin: '#EEC3A6', hair: '#C9A463', shirt: '#8A4A66', wall: '#D8E0D0', cut: 'long'})},
  tom: {name: 'Tom Okafor', first: 'Tom', src: portrait({skin: '#6E4530', hair: '#17110F', shirt: '#5E8A52', wall: '#E4DAEA', cut: 'short'})},
  elena: {name: 'Elena Vasquez', first: 'Elena', src: portrait({skin: '#D29C74', hair: '#38221A', shirt: '#6B6FB0', wall: '#F0D9C6', cut: 'curly', hasGlasses: true})},
  grace: {name: 'Grace Lin', first: 'Grace', src: portrait({skin: '#F1CDAA', hair: '#1B1719', shirt: '#3F8C7A', wall: '#DCE3EE', cut: 'bun'})},
};

const ME: PersonId = 'marcus';

function who(id: PersonId): string {
  return id === ME ? 'You' : PEOPLE[id].first;
}

function Face({id, size = 24}: {id: PersonId; size?: AvatarSize}) {
  return <Avatar name={PEOPLE[id].name} src={PEOPLE[id].src} size={size} />;
}

// ============= DECISIONS =============

type Status = 'open' | 'accepted' | 'declined' | 'replaced';
type Stance = 'approve' | 'concern' | 'waiting';
type Score = 1 | 2 | 3;

interface Option {
  name: string;
  /** One score and a few words per criterion, in the record's order. */
  marks: Array<[score: Score, words: string]>;
  pros: string[];
  cons: string[];
}

interface Reviewer {
  id: PersonId;
  stance: Stance;
  note?: string;
  /** The concern counts as answered once this thread is resolved. */
  thread?: string;
}

interface Comment {
  by: PersonId;
  text: string;
}

interface Thread {
  id: string;
  /** Which paragraph it hangs on. */
  at: string;
  comments: Comment[];
  isResolved: boolean;
}

interface Decision {
  id: string;
  title: string;
  status: Status;
  by: PersonId;
  date: string;
  problem: string[];
  hasChart?: boolean;
  criteria: string[];
  options: Option[];
  /** Index of the option being proposed. */
  pick: number;
  outcome: string[];
  reviewers: Reviewer[];
  threads: Thread[];
  replaces?: string;
  replacedBy?: string;
  lookBack?: string;
}

const NEEDED = 3;

function agreed(...ids: PersonId[]): Reviewer[] {
  return ids.map(id => ({id, stance: 'approve'}));
}

const DECISIONS: Decision[] = [
  {
    id: 'RFC-014', title: 'Confirm payments in the background', status: 'open', by: 'tom', date: 'Jul 17', lookBack: 'October 15',
    problem: [
      'When traffic passes 1.4 times what we expect, payments queue up and people watch a spinner for up to a minute. Some of them press Pay again. In Monday’s test, 61 people out of 4,210 paid twice.',
      'Eight workers instead of one will help, but the card provider can still slow us down, and we do not control that part.',
    ],
    hasChart: true,
    criteria: ['What people see', 'Double payments', 'Time to build', 'Easy to undo'],
    options: [
      {name: 'Show progress', marks: [[1, 'Up to a minute'], [2, 'Fewer'], [3, 'Two days'], [3, 'Yes']], pros: ['Ready before launch', 'Nothing new to run'], cons: ['People still wait', 'They can still press Pay twice']},
      {name: 'Thank first, confirm by email', marks: [[3, 'Two seconds'], [3, 'None'], [2, 'One week'], [2, 'With a switch']], pros: ['The wait is gone, whatever the provider does', 'Pay can only be pressed once'], cons: ['About 1 in 200 will hear later that a card failed', 'One more email to look after']},
      {name: 'Hold the order', marks: [[2, 'A clear wait'], [3, 'None'], [1, 'Three weeks'], [1, 'No']], pros: ['Nobody is ever told something untrue'], cons: ['Not ready by August 4', 'Changes how orders are stored']},
    ],
    pick: 1,
    outcome: [
      'Show the thank you page as soon as the card details arrive. Confirm the payment in the background, and send the receipt by email.',
      'If the card fails, keep the order for a day and ask for another one.',
    ],
    reviewers: [
      {id: 'sofia', stance: 'approve', note: 'The wording is clear about what happens next.'},
      {id: 'grace', stance: 'approve'},
      {id: 'elena', stance: 'concern', note: 'I want the wrong email case written down first.', thread: 't1'},
      {id: 'marcus', stance: 'waiting'},
      {id: 'jonah', stance: 'waiting'},
    ],
    threads: [
      {id: 't1', at: 'outcome-0', isResolved: false, comments: [{by: 'elena', text: 'Say I mistype my email and close the tab. I have paid and I have no receipt. Where do I find my order?'}, {by: 'tom', text: 'In your account, and support can look it up by card. I will add both here.'}]},
      {id: 't2', at: 'problem-0', isResolved: true, comments: [{by: 'grace', text: 'Were the 61 spread out, or all from one bank?'}, {by: 'tom', text: 'Spread out. I checked.'}]},
    ],
  },
  {
    id: 'RFC-013', title: 'One weekly email instead of four alerts', status: 'open', by: 'priya', date: 'Jul 24',
    problem: ['We send four kinds of alert, and most people have turned them all off. Those who keep them on open 1 in 30.'],
    criteria: ['People reached', 'Time to build', 'Easy to undo'],
    options: [
      {name: 'Weekly email', marks: [[3, 'Everyone'], [2, 'Four days'], [3, 'Yes']], pros: ['One thing to read, on Monday'], cons: ['Urgent news waits, unless we send it on its own']},
      {name: 'Better alerts', marks: [[1, 'One in ten'], [2, 'One week'], [3, 'Yes']], pros: ['News arrives right away'], cons: ['Most people already switched them off']},
    ],
    pick: 0,
    outcome: ['Send one email each Monday with the week’s numbers. Keep alerts only for a failed payment.'],
    reviewers: [{id: 'marcus', stance: 'approve', note: 'I would read this one.'}, {id: 'sofia', stance: 'waiting'}, {id: 'dana', stance: 'waiting'}],
    threads: [],
  },
  {
    id: 'RFC-012', title: 'Open the beta to 500 people', status: 'accepted', by: 'priya', date: 'Jul 15', lookBack: 'August 12',
    problem: ['The private beta is too small to test the new pricing page. Eleven hundred people are waiting to join.'],
    criteria: ['How much we learn', 'Support work', 'Risk'],
    options: [
      {name: 'Stay small', marks: [[1, 'Not enough'], [3, 'None'], [3, 'Low']], pros: ['No extra work before launch'], cons: ['We launch the pricing page untested']},
      {name: 'Open to 500', marks: [[3, 'Plenty'], [2, 'A few a day'], [2, 'Some']], pros: ['A fair mix of plans'], cons: ['Jonah spends a day on invites']},
      {name: 'Open to everyone', marks: [[3, 'Plenty'], [1, 'Too much'], [1, 'High']], pros: ['Nobody has to wait'], cons: ['Payments are not ready for it']},
    ],
    pick: 1,
    outcome: ['Invite 500 people on July 21: 200 solo, 200 team, and 100 company accounts.'],
    reviewers: agreed('sofia', 'jonah', 'marcus', 'tom'),
    threads: [],
  },
  {
    id: 'RFC-011', title: 'Run payments on eight workers', status: 'accepted', by: 'tom', date: 'Jul 13', lookBack: 'September 1',
    problem: ['One worker handles every payment. When it is busy, everyone waits. When it stops, everything stops.'],
    criteria: ['Room to grow', 'Cost', 'When one fails'],
    options: [
      {name: 'One bigger machine', marks: [[2, 'Twice'], [3, 'Same'], [1, 'All stop']], pros: ['One line to change'], cons: ['Still one thing that can break']},
      {name: 'Eight small workers', marks: [[3, 'Eight times'], [2, 'A little more'], [3, 'Seven carry on']], pros: ['Fails in small pieces'], cons: ['Payments can finish out of order']},
    ],
    pick: 1,
    outcome: ['Split payments across eight workers, by account, so one customer’s payments always stay in order.'],
    reviewers: agreed('grace', 'marcus', 'priya'),
    threads: [],
  },
  {
    id: 'RFC-010', title: 'Freeze pricing copy a week before launch', status: 'accepted', by: 'dana', date: 'Jul 9',
    problem: ['Last launch, the pricing page changed on the final day, and three translations went out wrong.'],
    criteria: ['Correct translations', 'Room to improve'],
    options: [
      {name: 'Freeze on July 28', marks: [[3, 'All five'], [2, 'Until then']], pros: ['Elena gets a full week'], cons: ['Late ideas wait for August']},
      {name: 'No freeze', marks: [[1, 'Not likely'], [3, 'Until launch']], pros: ['We can keep improving it'], cons: ['The same mistake again']},
    ],
    pick: 0,
    outcome: ['Pricing copy is final on July 28. After that, only a wrong fact can change it.'],
    reviewers: agreed('elena', 'priya', 'jonah'),
    threads: [],
  },
  {
    id: 'RFC-009', title: 'Store every image at three sizes', status: 'accepted', by: 'grace', date: 'Jul 2',
    problem: ['Phones download the same large images as desktops. Images are 70 percent of what a page weighs.'],
    criteria: ['Page speed', 'Storage'],
    options: [
      {name: 'Three sizes', marks: [[3, '70 ms faster'], [2, '18% more']], pros: ['Works everywhere today'], cons: ['Old images need a one time pass']},
      {name: 'Resize when asked', marks: [[2, '40 ms faster'], [3, 'Same']], pros: ['Nothing extra to store'], cons: ['The first visitor waits']},
    ],
    pick: 0,
    outcome: ['Keep a small, a medium, and a large copy of each image, made when it is uploaded.'],
    reviewers: agreed('tom', 'sofia', 'marcus'),
    threads: [],
  },
  {
    id: 'RFC-008', title: 'Build our own status page', status: 'declined', by: 'jonah', date: 'Jun 30',
    problem: ['Our status page looks like someone else’s product, and we cannot change the wording.'],
    criteria: ['Looks like us', 'Works when we are down'],
    options: [
      {name: 'Build it', marks: [[3, 'Fully'], [1, 'No']], pros: ['Our words and our colours'], cons: ['It would go down with us, which is when people need it']},
      {name: 'Keep the one we rent', marks: [[2, 'Close enough'], [3, 'Yes']], pros: ['Runs somewhere else'], cons: ['Fewer choices']},
    ],
    pick: 0,
    outcome: ['Declined. A status page has to work when we do not. Jonah will write better templates for the one we have.'],
    reviewers: [{id: 'tom', stance: 'concern', note: 'It has to live somewhere else.'}, {id: 'marcus', stance: 'concern'}, {id: 'priya', stance: 'approve'}],
    threads: [],
  },
  {
    id: 'RFC-007', title: 'Charge by the seat', status: 'accepted', by: 'elena', date: 'Jun 24', replaces: 'RFC-003', lookBack: 'December 1',
    problem: ['People could not guess their bill. Half of the questions to support in May were about it.'],
    criteria: ['Easy to predict', 'Fair to small teams'],
    options: [
      {name: 'By the seat', marks: [[3, 'Always'], [2, 'Mostly']], pros: ['You can work out the bill in your head'], cons: ['Quiet teams pay a little more']},
      {name: 'By usage, with a cap', marks: [[2, 'Up to a point'], [3, 'Yes']], pros: ['Light users pay less'], cons: ['Two numbers to explain']},
    ],
    pick: 0,
    outcome: ['Charge per person per month. Teams already on usage pricing can stay on it for a year.'],
    reviewers: agreed('dana', 'priya', 'jonah'),
    threads: [],
  },
  {
    id: 'RFC-003', title: 'Charge by usage', status: 'replaced', by: 'elena', date: 'Mar 11', replacedBy: 'RFC-007',
    problem: ['We need a price before the first paying customers arrive in April.'],
    criteria: ['Fair', 'Easy to predict'],
    options: [
      {name: 'By usage', marks: [[3, 'Very'], [1, 'No']], pros: ['You pay for what you use'], cons: ['The bill is a surprise']},
      {name: 'One flat price', marks: [[1, 'Not for small teams'], [3, 'Always']], pros: ['Simple'], cons: ['Too much for a team of two']},
    ],
    pick: 0,
    outcome: ['Charge for each thousand rows, once a month.'],
    reviewers: agreed('dana', 'priya', 'marcus'),
    threads: [],
  },
];

const STATUS: Record<Status, {label: string; ink: string}> = {
  open: {label: 'Open', ink: 'var(--s-open)'},
  accepted: {label: 'Accepted', ink: 'var(--s-accepted)'},
  declined: {label: 'Declined', ink: 'var(--s-declined)'},
  replaced: {label: 'Replaced', ink: 'var(--color-text-secondary)'},
};

// ============= STYLES =============

const VARS = {
  '--wax': 'light-dark(#A3213F, #F08BA0)',
  '--wax-deep': 'light-dark(#7C132C, #C95D76)',
  '--wax-on': 'light-dark(#FFFFFF, #3A0713)',
  '--wax-soft': 'light-dark(#FBECEF, #371F26)',
  '--s-open': 'light-dark(#8A5A00, #F2C14E)',
  '--s-accepted': 'light-dark(#1F7A4D, #7AD3A0)',
  '--s-declined': 'light-dark(#B3261E, #FF9C92)',
  '--mark-line': 'light-dark(#F3D9A4, #5A4620)',
  '--mark-soft': 'light-dark(#FFF7E4, #2D2517)',
} as CSSProperties;

const LIST_ONLY = '@media (max-width: 819px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 30, height: 30, flexShrink: 0},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  spacer: {flexGrow: 1},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  row: {display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  ink: (color: string) => ({color}),

  // ---- list ----
  list: {display: 'flex', flexDirection: 'column', gap: 12, paddingInline: {default: 12, [LIST_ONLY]: 16}, paddingBlock: 16},
  rows: {display: 'flex', flexDirection: 'column', gap: 2},
  item: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr)', columnGap: 12, alignItems: 'start', paddingInline: 10, paddingBlock: 10, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  itemOn: {backgroundColor: 'var(--wax-soft)'},
  itemReplaced: {color: 'var(--color-text-secondary)'},
  glyph: {display: 'block', flexShrink: 0},
  glyphSize: (size: number) => ({width: size, height: size}),

  // ---- document ----
  doc: {maxWidth: 812, marginInline: 'auto', paddingInline: {default: 48, [PHONE]: 16}, paddingTop: {default: 40, [PHONE]: 16}, paddingBottom: 72, display: 'flex', flexDirection: 'column'},
  back: {marginInlineStart: -10, marginBottom: 8},
  statusLine: {display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, flexWrap: 'wrap'},
  title: {marginBlock: 0, marginTop: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.375rem', [PHONE]: '1.75rem'}, lineHeight: 1.1, letterSpacing: '-0.025em', textWrap: 'balance'},
  byline: {display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, color: 'var(--color-text-secondary)'},
  notice: {display: 'flex', alignItems: 'center', gap: 12, marginTop: 24, paddingBlock: 12, paddingInline: 16, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-muted)', flexWrap: 'wrap'},
  section: {marginTop: 36},
  sectionHead: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32, marginBottom: 8, flexWrap: 'wrap'},

  para: {position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 44px', columnGap: 12, alignItems: 'start', marginBottom: 12},
  paraText: {marginBlock: 0, fontSize: '1.0625rem', lineHeight: '28px', textWrap: 'pretty', borderRadius: 4},
  paraOutcome: {fontSize: {default: '1.1875rem', [PHONE]: '1.0625rem'}, lineHeight: {default: '30px', [PHONE]: '28px'}},
  marked: {backgroundColor: 'var(--mark-soft)', boxShadow: '0 0 0 6px var(--mark-soft)'},
  margin: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, height: 28, minWidth: 40, paddingInline: 6, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: HOVER_FILL, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', outline: RING, outlineOffset: 1},
  marginLive: {backgroundColor: 'var(--mark-line)', color: 'var(--color-text-primary)', fontWeight: 600},
  thread: {display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20, marginInlineEnd: {default: 56, [PHONE]: 0}, padding: 16, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-med)'},
  comment: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12},
  replyRow: {display: 'flex', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  chart: {display: 'block', width: '100%', maxWidth: 560, marginTop: 8, marginBottom: 20, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-muted)'},

  // ---- options ----
  matrix: {display: 'grid', columnGap: 0},
  columnsFor: (count: number) => ({gridTemplateColumns: \`132px repeat(\${count}, minmax(0, 1fr))\`}),
  cell: {display: 'flex', flexDirection: 'column', gap: 6, paddingInline: 14, paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', minWidth: 0},
  cellHead: {borderTopWidth: 0, fontWeight: 600, justifyContent: 'flex-end', paddingTop: 14, lineHeight: '20px'},
  cellLabel: {paddingInlineStart: 0, color: 'var(--color-text-secondary)', justifyContent: 'center'},
  cellPick: {backgroundColor: 'var(--wax-soft)'},
  cellPickTop: {borderStartStartRadius: 16, borderStartEndRadius: 16},
  cellPickEnd: {borderEndStartRadius: 16, borderEndEndRadius: 16, paddingBottom: 16},
  pickTag: {color: 'var(--wax)', fontSize: '0.875rem', lineHeight: '18px'},
  score: {display: 'flex', gap: 3},
  scorePart: {width: 18, height: 6, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'},
  scoreFull: {backgroundColor: 'var(--color-text-secondary)'},
  scorePick: {backgroundColor: 'var(--wax)'},
  cards: {display: 'grid', gap: 12},
  cardsFor: (count: number) => ({gridTemplateColumns: {default: \`repeat(\${count}, minmax(0, 1fr))\`, [PHONE]: 'minmax(0, 1fr)'}}),
  option: {display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  optionPick: {borderColor: 'transparent', backgroundColor: 'var(--wax-soft)'},
  points: {listStyle: 'none', marginBlock: 0, paddingInlineStart: 0, display: 'flex', flexDirection: 'column', gap: 8},
  point: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 8},
  pointGlyph: {display: 'block', width: 18, height: 18, marginTop: 2},
  facts: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, columnGap: 12},

  // ---- sign-off ----
  side: {display: 'flex', flexDirection: 'column', gap: 32, paddingInline: 20, paddingBlock: 28},
  sideStacked: {paddingInline: 0, paddingBlock: 0, marginTop: 40},
  seals: {display: 'flex', gap: 8, marginBlock: 14},
  seal: {display: 'block', width: 60, height: 60},
  reviewer: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) 22px', columnGap: 12, paddingBlock: 9, alignItems: 'start'},
  reviewerLines: {display: 'flex', flexDirection: 'column', minHeight: 32, justifyContent: 'center'},
  stances: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12},
  stanceNote: {marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8},
  accept: {marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8},
  sideFacts: {display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr)', rowGap: 10, marginTop: 8},
  chain: {display: 'flex', flexDirection: 'column', marginTop: 6},
  chainRow: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 40, paddingInline: 8, marginInline: -8, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  chainNow: {fontWeight: 600},
  sheet: {display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 12, paddingInline: 16, paddingBottom: 16},
  foot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= DRAWINGS =============

/** A wax edge: a circle with a slow wobble, so it reads as pressed by hand. */
const WAX = Array.from({length: 72}, (_, i) => {
  const angle = (i / 72) * Math.PI * 2;
  const radius = 27 + Math.sin(angle * 7) * 1.5 + Math.sin(angle * 3 + 1) * 1.2;
  return \`\${i === 0 ? 'M' : 'L'}\${(30 + Math.cos(angle) * radius).toFixed(1)} \${(30 + Math.sin(angle) * radius).toFixed(1)}\`;
}).join('').concat('Z');

function SealMark() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d={WAX} fill="var(--wax)" />
      <path d="M19 31L27 39L42 22" fill="none" stroke="var(--wax-on)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WaxSeal({by}: {by: PersonId | null}) {
  if (!by) {
    return (
      <svg viewBox="0 0 60 60" aria-hidden="true" {...stylex.props(s.seal)}>
        <circle cx="30" cy="30" r="25" fill="none" stroke="var(--color-border-emphasized)" strokeWidth="2.5" strokeDasharray="5 6" strokeLinecap="round" />
      </svg>
    );
  }
  const initials = PEOPLE[by].name.split(' ').map(part => part[0]).join('');
  return (
    <svg viewBox="0 0 60 60" role="img" aria-label={\`Approved by \${PEOPLE[by].name}\`} {...stylex.props(s.seal)}>
      <path d={WAX} fill="var(--wax)" transform={\`rotate(\${by.length * 41} 30 30)\`} />
      <circle cx="30" cy="30" r="19" fill="var(--wax-deep)" opacity="0.55" />
      <circle cx="30" cy="30" r="19" fill="none" stroke="var(--wax-on)" strokeOpacity="0.35" strokeWidth="1.5" />
      <text x="30" y="36.4" textAnchor="middle" fontSize="18" fontWeight="700" fontFamily="var(--font-family-heading)" fill="var(--wax-on)">
        {initials}
      </text>
    </svg>
  );
}

/** Each status has its own shape, so the list reads without colour. */
function StatusGlyph({status, size}: {status: Status; size: number}) {
  const {ink} = STATUS[status];
  const paper = 'var(--color-background-surface)';
  return (
    <svg viewBox="0 0 22 22" aria-hidden="true" {...stylex.props(s.glyph, s.glyphSize(size))}>
      {status === 'open' && <circle cx="11" cy="11" r="8" fill="none" stroke={ink} strokeWidth="2.6" strokeDasharray="4.2 4.2" strokeLinecap="round" />}
      {status === 'accepted' && (
        <g>
          <circle cx="11" cy="11" r="9.6" fill={ink} />
          <path d="M6.8 11.4L9.8 14.3L15.3 8" fill="none" stroke={paper} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {status === 'declined' && (
        <g>
          <circle cx="11" cy="11" r="8.4" fill="none" stroke={ink} strokeWidth="2.4" />
          <path d="M8 8L14 14M14 8L8 14" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {status === 'replaced' && <path d="M3 7H15M11.4 3.2L15.4 7L11.4 10.8M7 15H19" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

function StanceGlyph({stance, isAnswered}: {stance: Stance; isAnswered: boolean}) {
  return (
    <svg viewBox="0 0 22 22" role="img" aria-label={stance === 'approve' ? 'Approved' : stance === 'concern' ? (isAnswered ? 'Concern answered' : 'Has a concern') : 'Not yet'} {...stylex.props(s.glyph, s.glyphSize(22))}>
      {stance === 'approve' && <path d="M4 11.5L9 16.5L18.5 6" fill="none" stroke="var(--s-accepted)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
      {stance === 'concern' && (
        <g>
          <path d="M11 2.5L20.5 19H1.5Z" fill={isAnswered ? 'none' : 'var(--s-open)'} stroke="var(--s-open)" strokeWidth="2" strokeLinejoin="round" />
          <path d="M11 9V13M11 16V16.1" stroke={isAnswered ? 'var(--s-open)' : 'var(--color-background-surface)'} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {stance === 'waiting' && <circle cx="11" cy="11" r="4" fill="var(--color-border-emphasized)" />}
    </svg>
  );
}

const WAITS: Array<[traffic: number, seconds: number]> = [[0.5, 1], [1, 2], [1.2, 3], [1.4, 6], [1.6, 24], [1.8, 44], [2, 61]];

function WaitChart() {
  const x = (traffic: number) => 60 + ((traffic - 0.5) / 1.5) * 400;
  const y = (seconds: number) => 176 - (seconds / 64) * 140;
  return (
    <svg viewBox="0 0 520 220" role="img" aria-label="Wait for a payment by traffic. It stays under six seconds up to 1.4 times, then climbs to 61." {...stylex.props(s.chart)}>
      <rect x={x(1.4)} y="24" width={x(2) - x(1.4)} height="152" fill="var(--wax-soft)" />
      <path d="M60 176H460" stroke="var(--color-border-emphasized)" strokeWidth="1.5" />
      <path d={WAITS.map(([a, b], i) => \`\${i === 0 ? 'M' : 'L'}\${x(a)} \${y(b)}\`).join('')} fill="none" stroke="var(--wax)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(1.4)} cy={y(6)} r="5.5" fill="var(--wax)" />
      <circle cx={x(2)} cy={y(61)} r="5.5" fill="var(--wax)" />
      <g fontSize="15" fill="var(--color-text-secondary)">
        <text x="60" y="201" textAnchor="middle">0.5×</text>
        <text x={x(1)} y="201" textAnchor="middle">1×</text>
        <text x={x(2)} y="201" textAnchor="middle">2×</text>
      </g>
      <g fontSize="15" fontWeight="600" fill="var(--color-text-primary)">
        <text x={x(1.4)} y="201" textAnchor="middle">1.4×</text>
        <text x={x(1.4) - 12} y={y(6) - 12} textAnchor="end">6 seconds</text>
        <text x={x(2) - 12} y={y(61) + 6} textAnchor="end">61 seconds</text>
      </g>
    </svg>
  );
}

// ============= DOCUMENT PARTS =============

interface ParagraphProps {
  text: string;
  thread: Thread | undefined;
  isOutcome?: boolean;
  onReply: (text: string) => void;
  onResolve: () => void;
}

function Paragraph({text, thread, isOutcome, onReply, onResolve}: ParagraphProps) {
  const isLive = thread !== undefined && !thread.isResolved;
  const [isOpen, setIsOpen] = useState(isLive);
  const [draft, setDraft] = useState('');
  const count = thread?.comments.length ?? 0;
  const send = () => {
    if (draft.trim() === '') return;
    onReply(draft.trim());
    setDraft('');
  };
  return (
    <>
      <div {...stylex.props(s.para)}>
        <p {...stylex.props(s.paraText, isOutcome && s.paraOutcome, isLive && s.marked)}>{text}</p>
        <button type="button" aria-expanded={isOpen} aria-label={count > 0 ? \`\${count} comments\${isLive ? '' : ', resolved'}\` : 'Comment'} onClick={() => setIsOpen(!isOpen)} {...stylex.props(s.margin, isLive && s.marginLive)}>
          <Icon icon={count > 0 && !isLive ? CheckIcon : MessageSquareIcon} size="sm" color="inherit" />
          {count > 0 && count}
        </button>
      </div>
      {isOpen && (
        <div {...stylex.props(s.thread)}>
          {thread?.comments.map(comment => (
            <div key={comment.text} {...stylex.props(s.comment)}>
              <Face id={comment.by} size={28 as AvatarSize} />
              <div>
                <span {...stylex.props(s.strong)}>{who(comment.by)}</span>
                <div>{comment.text}</div>
              </div>
            </div>
          ))}
          <div {...stylex.props(s.replyRow)}>
            <div {...stylex.props(s.grow)}>
              <TextInput label="Comment" isLabelHidden placeholder={count > 0 ? 'Reply' : 'Comment on this paragraph'} value={draft} onChange={setDraft} onEnter={send} width="100%" />
            </div>
            {draft.trim() !== '' && <Button label="Send" variant="primary" onClick={send} />}
            {count > 0 && draft.trim() === '' && <Button label={isLive ? 'Resolve' : 'Reopen'} variant="secondary" onClick={onResolve} />}
          </div>
        </div>
      )}
    </>
  );
}

function ScoreBar({score, isPick}: {score: Score; isPick: boolean}) {
  return (
    <span role="img" aria-label={\`\${score} of 3\`} {...stylex.props(s.score)}>
      {[1, 2, 3].map(part => (
        <span key={part} {...stylex.props(s.scorePart, part <= score && s.scoreFull, part <= score && isPick && s.scorePick)} />
      ))}
    </span>
  );
}

function PointGlyph({isFor}: {isFor: boolean}) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" {...stylex.props(s.pointGlyph)}>
      <path d={isFor ? 'M9 3.5V14.5M3.5 9H14.5' : 'M3.5 9H14.5'} stroke={isFor ? 'var(--s-accepted)' : 'var(--s-declined)'} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function Options({decision}: {decision: Decision}) {
  const [view, setView] = useState('compare');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const {options, criteria, pick} = decision;
  const pickWord = decision.status === 'open' ? 'Proposed' : decision.status === 'declined' ? 'Declined' : 'Chosen';
  const last = criteria.length - 1;

  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2}>Options</Heading>
        <span {...stylex.props(s.spacer)} />
        <SegmentedControl label="View" size="sm" value={view} onChange={setView}>
          <SegmentedControlItem value="compare" label="Compare" />
          <SegmentedControlItem value="points" label="For and against" />
        </SegmentedControl>
      </div>
      {view === 'compare' && !isPhone ? (
        <div role="table" aria-label="Options compared" {...stylex.props(s.matrix, s.columnsFor(options.length))}>
          <span {...stylex.props(s.cell, s.cellHead)} />
          {options.map((option, i) => (
            <span key={option.name} role="columnheader" {...stylex.props(s.cell, s.cellHead, i === pick && s.cellPick, i === pick && s.cellPickTop)}>
              {i === pick && <span {...stylex.props(s.pickTag)}>{pickWord}</span>}
              {option.name}
            </span>
          ))}
          {criteria.map((criterion, r) => (
            <div key={criterion} role="row" style={{display: 'contents'}}>
              <span role="rowheader" {...stylex.props(s.cell, s.cellLabel)}>
                {criterion}
              </span>
              {options.map((option, i) => (
                <span key={option.name} role="cell" {...stylex.props(s.cell, i === pick && s.cellPick, i === pick && r === last && s.cellPickEnd)}>
                  <ScoreBar score={option.marks[r][0]} isPick={i === pick} />
                  {option.marks[r][1]}
                </span>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div {...stylex.props(s.cards, s.cardsFor(options.length))}>
          {options.map((option, i) => (
            <div key={option.name} {...stylex.props(s.option, i === pick && s.optionPick)}>
              <div>
                {i === pick && <div {...stylex.props(s.pickTag, s.strong)}>{pickWord}</div>}
                <span {...stylex.props(s.strong)}>{option.name}</span>
              </div>
              {view === 'compare' ? (
                criteria.map((criterion, r) => (
                  <div key={criterion} {...stylex.props(s.facts)}>
                    <span {...stylex.props(s.quiet)}>{criterion}</span>
                    <span {...stylex.props(s.row)}>
                      {option.marks[r][1]} <ScoreBar score={option.marks[r][0]} isPick={i === pick} />
                    </span>
                  </div>
                ))
              ) : (
                <ul {...stylex.props(s.points)}>
                  {option.pros.map(text => (
                    <li key={text} {...stylex.props(s.point)}>
                      <PointGlyph isFor />
                      {text}
                    </li>
                  ))}
                  {option.cons.map(text => (
                    <li key={text} {...stylex.props(s.point)}>
                      <PointGlyph isFor={false} />
                      {text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ============= SIGN-OFF =============

interface SignOffProps {
  decision: Decision;
  all: Decision[];
  isStacked: boolean;
  onStance: (stance: Stance, note?: string) => void;
  onAccept: () => void;
  onOpen: (id: string) => void;
}

function isAnswered(decision: Decision, reviewer: Reviewer): boolean {
  return reviewer.thread !== undefined && decision.threads.some(thread => thread.id === reviewer.thread && thread.isResolved);
}

function SignOff({decision, all, isStacked, onStance, onAccept, onOpen}: SignOffProps) {
  const [isObjecting, setIsObjecting] = useState(false);
  const [note, setNote] = useState('');
  const mine = decision.reviewers.find(reviewer => reviewer.id === ME);
  const approvals = decision.reviewers.filter(reviewer => reviewer.stance === 'approve');
  const concerns = decision.reviewers.filter(reviewer => reviewer.stance === 'concern' && !isAnswered(decision, reviewer));
  const isOpen = decision.status === 'open';
  const missing = Math.max(0, NEEDED - approvals.length);
  const isReady = missing === 0 && concerns.length === 0;
  const other = all.find(item => item.id === (decision.replaces ?? decision.replacedBy));
  const chain = other ? (decision.replaces ? [other, decision] : [decision, other]) : [];
  const status = missing > 0 ? \`\${missing} more \${missing === 1 ? 'approval' : 'approvals'} to go\` : concerns.length > 0 ? \`\${concerns.map(reviewer => who(reviewer.id)).join(' and ')} still \${concerns.length === 1 && concerns[0].id !== ME ? 'has' : 'have'} a concern\` : 'Ready to accept';

  return (
    <div {...stylex.props(s.side, isStacked && s.sideStacked)}>
      <section>
        <Heading level={2}>Sign-off</Heading>
        <div {...stylex.props(s.seals)}>
          {Array.from({length: Math.max(NEEDED, Math.min(4, approvals.length))}, (_, i) => (
            <WaxSeal key={i} by={approvals[i]?.id ?? null} />
          ))}
        </div>
        {isOpen && (
          <div role="status" {...stylex.props(s.strong)}>
            {status}
          </div>
        )}
        <div style={{marginTop: 8}}>
          {decision.reviewers.map(reviewer => (
            <div key={reviewer.id} {...stylex.props(s.reviewer)}>
              <Face id={reviewer.id} size={32} />
              <span {...stylex.props(s.reviewerLines)}>
                <span>{reviewer.id === ME ? 'You' : PEOPLE[reviewer.id].name}</span>
                {reviewer.note && <span {...stylex.props(s.quiet)}>{reviewer.note}</span>}
              </span>
              <span style={{paddingTop: 5}}>
                <StanceGlyph stance={reviewer.stance} isAnswered={isAnswered(decision, reviewer)} />
              </span>
            </div>
          ))}
          {decision.reviewers.length === 0 && <EmptyState isCompact title="No reviewers yet" description="Approve it yourself to begin." />}
        </div>
        {isOpen && (
          <>
            <div {...stylex.props(s.stances)}>
              <Button label={mine?.stance === 'approve' ? 'Approved' : 'Approve'} variant={mine?.stance === 'approve' ? 'secondary' : 'primary'} icon={mine?.stance === 'approve' ? <Icon icon={CheckIcon} size="sm" /> : undefined} onClick={() => { setIsObjecting(false); onStance(mine?.stance === 'approve' ? 'waiting' : 'approve'); }} />
              <Button label={mine?.stance === 'concern' ? 'Withdraw' : 'Concern'} variant="secondary" onClick={() => (mine?.stance === 'concern' ? onStance('waiting') : setIsObjecting(!isObjecting))} />
            </div>
            {isObjecting && (
              <div {...stylex.props(s.stanceNote)}>
                <TextArea label="What would change your mind?" rows={3} hasAutoFocus value={note} onChange={setNote} width="100%" />
                <Button label="Raise concern" variant="secondary" isDisabled={note.trim() === ''} onClick={() => { onStance('concern', note.trim()); setNote(''); setIsObjecting(false); }} />
              </div>
            )}
            {isReady && (
              <div {...stylex.props(s.accept)}>
                <Button label="Accept this proposal" variant="primary" size="lg" onClick={onAccept} />
              </div>
            )}
          </>
        )}
      </section>
      <section>
        <Heading level={2}>Details</Heading>
        <div {...stylex.props(s.sideFacts)}>
          <span {...stylex.props(s.quiet)}>Number</span>
          <span {...stylex.props(s.tabular)}>{decision.id}</span>
          <span {...stylex.props(s.quiet)}>{isOpen ? 'Decide by' : 'Decided'}</span>
          <span {...stylex.props(s.tabular)}>{decision.date}</span>
          {decision.lookBack && (
            <>
              <span {...stylex.props(s.quiet)}>Look back</span>
              <span {...stylex.props(s.tabular)}>{decision.lookBack}</span>
            </>
          )}
        </div>
      </section>
      {chain.length > 0 && (
        <section>
          <Heading level={2}>How it changed</Heading>
          <div {...stylex.props(s.chain)}>
            {chain.map(item => (
              <button key={item.id} type="button" onClick={() => onOpen(item.id)} {...stylex.props(s.chainRow, item.id === decision.id && s.chainNow)}>
                <StatusGlyph status={item.status} size={22} />
                <span>
                  {item.title}, {item.date}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ============= PAGE =============

function NewDialog({isOpen, onOpenChange, onCreate}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void; onCreate: (title: string, problem: string) => void}) {
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const create = () => {
    onCreate(title.trim(), problem.trim());
    setTitle('');
    setProblem('');
    onOpenChange(false);
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={520} purpose="form">
      <DialogHeader title="New proposal" onOpenChange={onOpenChange} />
      <div {...stylex.props(s.sheet)}>
        <TextInput label="What do you propose?" value={title} onChange={setTitle} width="100%" />
        <TextArea label="What is the problem?" rows={4} value={problem} onChange={setProblem} width="100%" />
        <div {...stylex.props(s.foot)}>
          <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button label="Create" variant="primary" isDisabled={title.trim() === '' || problem.trim() === ''} onClick={create} />
        </div>
      </div>
    </Dialog>
  );
}

export default function DecisionLogRfc() {
  const isStacked = useMediaQuery('(max-width: 1199px)');
  const isListOnly = useMediaQuery('(max-width: 819px)');
  const [decisions, setDecisions] = useState(DECISIONS);
  const [openId, setOpenId] = useState('RFC-014');
  const [isReading, setIsReading] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const decision = decisions.find(item => item.id === openId) ?? decisions[0];
  const needle = query.trim().toLowerCase();
  const visible = decisions.filter(item => (filter === 'all' || (filter === 'open') === (item.status === 'open')) && (needle === '' || \`\${item.id} \${item.title} \${PEOPLE[item.by].name}\`.toLowerCase().includes(needle)));

  const patch = (next: Partial<Decision>) => setDecisions(list => list.map(item => (item.id === decision.id ? {...item, ...next} : item)));

  const open = (id: string) => {
    setOpenId(id);
    setIsReading(true);
  };

  const setStance = (stance: Stance, note?: string) => {
    const rest = decision.reviewers.some(reviewer => reviewer.id === ME) ? decision.reviewers : [...decision.reviewers, {id: ME, stance: 'waiting' as Stance}];
    patch({reviewers: rest.map(reviewer => (reviewer.id === ME ? {id: ME, stance, note} : reviewer))});
  };

  const reply = (at: string, text: string) => {
    const existing = decision.threads.find(thread => thread.at === at);
    if (existing) patch({threads: decision.threads.map(thread => (thread.at === at ? {...thread, isResolved: false, comments: [...thread.comments, {by: ME, text}]} : thread))});
    else patch({threads: [...decision.threads, {id: \`t-\${at}\`, at, isResolved: false, comments: [{by: ME, text}]}]});
  };

  const toggleResolved = (at: string) => patch({threads: decision.threads.map(thread => (thread.at === at ? {...thread, isResolved: !thread.isResolved} : thread))});

  const create = (title: string, problem: string) => {
    const id = \`RFC-0\${decisions.length + 6}\`;
    setDecisions(list => [{id, title, status: 'open', by: ME, date: 'Jul 29', problem: [problem], criteria: [], options: [], pick: 0, outcome: [], reviewers: [], threads: []}, ...list]);
    setFilter('all');
    setQuery('');
    open(id);
  };

  const paragraph = (text: string, at: string, isOutcome = false): ReactNode => (
    <Paragraph key={\`\${decision.id}-\${at}\`} text={text} isOutcome={isOutcome} thread={decision.threads.find(thread => thread.at === at)} onReply={value => reply(at, value)} onResolve={() => toggleResolved(at)} />
  );

  const list = (
    <div {...stylex.props(s.list)}>
      <TextInput label="Search decisions" isLabelHidden placeholder="Search decisions" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
      <SegmentedControl label="Show" size="sm" layout="fill" value={filter} onChange={setFilter}>
        <SegmentedControlItem value="all" label="All" />
        <SegmentedControlItem value="open" label={\`Open \${decisions.filter(item => item.status === 'open').length}\`} />
        <SegmentedControlItem value="decided" label="Decided" />
      </SegmentedControl>
      <nav aria-label="Decisions" {...stylex.props(s.rows)}>
        {visible.map(item => (
          <button key={item.id} type="button" aria-current={!isListOnly && item.id === decision.id} onClick={() => open(item.id)} {...stylex.props(s.item, !isListOnly && item.id === decision.id && s.itemOn, item.status === 'replaced' && s.itemReplaced)}>
            <StatusGlyph status={item.status} size={22} />
            <span>
              <span {...stylex.props(s.strong)}>{item.title}</span>
              <br />
              <span {...stylex.props(s.quiet, s.tabular)}>
                {who(item.by)}, {item.status === 'open' ? \`due \${item.date}\` : \`\${STATUS[item.status].label.toLowerCase()} \${decisions.find(next => next.id === item.replacedBy)?.date ?? item.date}\`}
              </span>
            </span>
          </button>
        ))}
        {visible.length === 0 && <EmptyState isCompact title="No matches" description="Try a number, a name, or fewer words." />}
      </nav>
    </div>
  );

  const signOff = <SignOff key={decision.id} decision={decision} all={decisions} isStacked={isStacked} onStance={setStance} onAccept={() => patch({status: 'accepted', date: 'Jul 15'})} onOpen={open} />;
  const newer = decisions.find(item => item.id === decision.replacedBy);

  const article = (
    <article key={decision.id} {...stylex.props(s.doc)}>
      {isListOnly && (
        <div {...stylex.props(s.back)}>
          <Button label="Decisions" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />
        </div>
      )}
      <div role="status" {...stylex.props(s.statusLine, s.ink(STATUS[decision.status].ink))}>
        <StatusGlyph status={decision.status} size={22} />
        {STATUS[decision.status].label}
      </div>
      <h1 {...stylex.props(s.title)}>{decision.title}</h1>
      <div {...stylex.props(s.byline)}>
        <Face id={decision.by} size={24} />
        <span {...stylex.props(s.tabular)}>
          {decision.by === ME ? 'You' : PEOPLE[decision.by].name}, {decision.status === 'open' ? \`to decide by \${decision.date}\` : decision.date}
        </span>
      </div>
      {newer && (
        <div {...stylex.props(s.notice)}>
          <StatusGlyph status="replaced" size={22} />
          <span>This no longer applies.</span>
          <Button label={\`Read “\${newer.title}”\`} size="sm" variant="secondary" onClick={() => open(newer.id)} />
        </div>
      )}
      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2}>Problem</Heading>
        </div>
        {paragraph(decision.problem[0], 'problem-0')}
        {decision.hasChart && <WaitChart />}
        {decision.problem.slice(1).map((text, i) => paragraph(text, \`problem-\${i + 1}\`))}
      </section>
      {decision.options.length > 0 ? (
        <Options decision={decision} />
      ) : (
        <section {...stylex.props(s.section)}>
          <EmptyState isCompact title="No options yet" description="Ask for ideas in a comment above." />
        </section>
      )}
      {decision.outcome.length > 0 && (
        <section {...stylex.props(s.section)}>
          <div {...stylex.props(s.sectionHead)}>
            <Heading level={2}>{decision.status === 'open' ? 'Proposal' : 'Decision'}</Heading>
          </div>
          {decision.outcome.map((text, i) => paragraph(text, \`outcome-\${i}\`, true))}
        </section>
      )}
      {isStacked && signOff}
    </article>
  );

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isListOnly ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <SealMark />
              <span {...stylex.props(s.brand)}>Seal</span>
              <span {...stylex.props(s.spacer)} />
              {isListOnly ? (
                <IconButton label="New proposal" variant="primary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsCreating(true)} />
              ) : (
                <Button label="New proposal" variant="primary" icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => setIsCreating(true)} />
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isListOnly ? undefined : (
            <LayoutPanel hasDivider width={328} padding={0} role="navigation" label="Decisions">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main">
            {isListOnly && !isReading ? list : article}
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={312} padding={0} role="complementary" label="Sign-off">
              {signOff}
            </LayoutPanel>
          )
        }
      />
      <NewDialog isOpen={isCreating} onOpenChange={setIsCreating} onCreate={create} />
    </div>
  );
}
`;export{e as default};