var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel team home: the page the Atlas team opens every morning.
 *
 * Frame: 56px header | main column (ridge cover, pulse, pinned projects,
 * updates) | 340px side panel (today, channels, people).
 *
 * The cover is the plan. The ridge runs from kickoff to launch day on a real
 * date scale, and the walked part ends at today.
 *
 * Interaction contract:
 *   pulse tab          swaps the chart; move over the chart to read a day
 *   project row        opens the latest note, with unpin; Pin adds one back
 *   Share an update    posts to the top of the feed; tabs filter the feed
 *   reactions          toggle yours
 *   channel            opens the last messages and marks them read
 *   huddle / Join      puts a call bar at the bottom until you leave
 *
 * Responsive contract:
 *   >=1180px  main | side panel
 *   <1180px   today moves above the pulse; channels and people go last
 *   <640px    project rows drop the bar and date; cover keeps the next stop
 *
 * Fixture policy: fixed to Wednesday, July 15, 2026. No clock, no network.
 */

import {useState, type CSSProperties, type PointerEvent as ReactPointerEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ChevronRightIcon,
  EyeIcon,
  HeadphonesIcon,
  MicIcon,
  MicOffIcon,
  PartyPopperIcon,
  PinIcon,
  PinOffIcon,
  ThumbsUpIcon,
} from 'lucide-react';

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

const TEAM = Object.keys(PEOPLE) as PersonId[];
const ME: PersonId = 'marcus';

function who(id: PersonId): string {
  return id === ME ? 'You' : PEOPLE[id].first;
}

function Face({id, size = 24}: {id: PersonId; size?: AvatarSize}) {
  return <Avatar name={PEOPLE[id].name} src={PEOPLE[id].src} size={size} />;
}

// ============= PLAN =============

/** Days since kickoff on June 22. Launch is August 4. */
const TODAY = 23;
const LAUNCH = 43;

const STOPS: Array<{day: number; date: string; label: string}> = [
  {day: 15, date: 'Jul 7', label: 'Private beta'},
  {day: 29, date: 'Jul 21', label: 'Beta opens to 500'},
  {day: 36, date: 'Jul 28', label: 'Copy freeze'},
  {day: 43, date: 'Aug 4', label: 'Launch'},
];

/** Ridge line in a 1000 by 240 box. The x axis is days, so stops land true. */
const RIDGE: Array<[x: number, y: number]> = [
  [0, 214], [40, 206], [90, 210], [140, 190], [190, 196], [240, 176], [290, 182], [340, 160], [385, 166],
  [430, 142], [480, 150], [530, 126], [580, 134], [635, 104], [690, 112], [740, 84], [800, 94], [850, 60], [890, 66], [930, 34], [1000, 88],
];

const ROUTE_END = 930;

function dayX(day: number): number {
  return (day / LAUNCH) * ROUTE_END;
}

function ridgeY(x: number): number {
  const next = RIDGE.findIndex(([px]) => px >= x);
  if (next <= 0) return RIDGE[0][1];
  const [x0, y0] = RIDGE[next - 1];
  const [x1, y1] = RIDGE[next];
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

/** Pulls the ridge down to leave air above the summit for its label. */
function settle(y: number): number {
  return 240 - (240 - y) * 0.8;
}

function ridgePath(from: number, to: number): string {
  const inner = RIDGE.filter(([x]) => x > from && x < to);
  const points: Array<[number, number]> = [[from, ridgeY(from)], ...inner, [to, ridgeY(to)]];
  return points.map(([x, y], i) => \`\${i === 0 ? 'M' : 'L'}\${x.toFixed(1)} \${settle(y).toFixed(1)}\`).join(' ');
}

// ============= PULSE =============

type MetricId = 'checklist' | 'blockers' | 'replies' | 'load';

interface Metric {
  label: string;
  unit: string;
  /** One value per working day, June 22 to July 15. */
  values: number[];
  /** How to say one more and one less. */
  words: [up: string, down: string];
  /** Top of the chart. */
  top: number;
}

const METRICS: Record<MetricId, Metric> = {
  checklist: {label: 'Launch checklist', unit: 'of 45 done', values: [4, 6, 9, 9, 12, 14, 15, 18, 19, 21, 24, 27, 30, 33, 35, 38, 40, 41], words: ['more', 'fewer'], top: 45},
  blockers: {label: 'Open blockers', unit: 'open', values: [2, 3, 3, 5, 4, 6, 7, 7, 6, 8, 7, 6, 6, 5, 5, 4, 4, 3], words: ['more', 'fewer'], top: 8},
  replies: {label: 'Beta replies', unit: 'so far', values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 24, 61, 98, 131, 176, 199, 214], words: ['more', 'fewer'], top: 240},
  load: {label: 'Page load', unit: 'ms', values: [520, 515, 498, 505, 470, 462, 440, 448, 430, 412, 405, 380, 372, 366, 350, 341, 322, 310], words: ['slower', 'faster'], top: 600},
};
const METRIC_IDS = Object.keys(METRICS) as MetricId[];
const DAYS = ['Jun 22', 'Jun 23', 'Jun 24', 'Jun 25', 'Jun 26', 'Jun 29', 'Jun 30', 'Jul 1', 'Jul 2', 'Jul 3', 'Jul 6', 'Jul 7', 'Jul 8', 'Jul 9', 'Jul 10', 'Jul 13', 'Jul 14', 'Jul 15'];
/** Five working days back. */
const WEEK_AGO = DAYS.length - 6;

// ============= PROJECTS =============

type ProjectId = 'launch' | 'queue' | 'pricing' | 'audit' | 'imports' | 'mobile';
type Glyph = 'flag' | 'pipes' | 'tag' | 'person' | 'tray' | 'phone';

interface Project {
  name: string;
  glyph: Glyph;
  ink: string;
  lead: PersonId;
  done: number;
  total: number;
  due: string;
  isAtRisk?: boolean;
  note: string;
  noteBy: PersonId;
  noteAt: string;
}

const PROJECTS: Record<ProjectId, Project> = {
  launch: {name: 'Launch readiness', glyph: 'flag', ink: 'var(--c-green)', lead: 'priya', done: 41, total: 45, due: 'Aug 4', note: 'Four items left. Pricing copy and the billing dry run are the two that could move the date.', noteBy: 'jonah', noteAt: 'today'},
  queue: {name: 'Payment queue', glyph: 'pipes', ink: 'var(--c-orange)', lead: 'tom', done: 5, total: 9, due: 'Jul 17', isAtRisk: true, note: 'Six of eight workers are up. The last two wait on a card provider limit that I asked them to raise this morning.', noteBy: 'tom', noteAt: 'today'},
  pricing: {name: 'Pricing page', glyph: 'tag', ink: 'var(--c-purple)', lead: 'dana', done: 7, total: 12, due: 'Jul 28', note: 'The comparison table tested well. Two versions of the headline are left. I will pick one when I am back on Monday.', noteBy: 'dana', noteAt: 'Jul 10'},
  audit: {name: 'Accessibility audit', glyph: 'person', ink: 'var(--c-blue)', lead: 'sofia', done: 6, total: 18, due: 'Jul 24', note: 'Sign up is done. The code field had no label, and that fix is already live. Settings is next.', noteBy: 'sofia', noteAt: 'yesterday'},
  imports: {name: 'Faster imports', glyph: 'tray', ink: 'var(--c-teal)', lead: 'grace', done: 11, total: 11, due: 'Jul 10', note: 'Finished. Imports take half as long as they did in June.', noteBy: 'grace', noteAt: 'Jul 10'},
  mobile: {name: 'Phone app', glyph: 'phone', ink: 'var(--c-pink)', lead: 'elena', done: 3, total: 20, due: 'Sep 15', note: 'Designs are ready for the first three screens. Building starts after launch.', noteBy: 'elena', noteAt: 'Jul 9'},
};
const PROJECT_IDS = Object.keys(PROJECTS) as ProjectId[];

// ============= UPDATES =============

type Kind = 'decision' | 'shipped' | 'note';
type ReactionId = 'like' | 'cheer' | 'seen';

interface Update {
  id: string;
  by: PersonId;
  at: string;
  kind: Kind;
  text: string;
  exhibit?: 'load' | 'cohort' | 'label';
  reactions: Partial<Record<ReactionId, number>>;
}

const REACTIONS: Array<{id: ReactionId; label: string; icon: typeof ThumbsUpIcon}> = [
  {id: 'like', label: 'Like', icon: ThumbsUpIcon},
  {id: 'cheer', label: 'Celebrate', icon: PartyPopperIcon},
  {id: 'seen', label: 'Seen', icon: EyeIcon},
];

const UPDATES: Update[] = [
  {id: 'u1', by: 'grace', at: '9:12 AM', kind: 'shipped', text: 'Image loading is live for everyone. Pages went from 380 to 310 milliseconds in a week, and the slowest ones gained the most.', exhibit: 'load', reactions: {like: 4, cheer: 3}},
  {id: 'u2', by: 'priya', at: '8:40 AM', kind: 'decision', text: 'We will open the beta to 500 people on July 21. Eleven hundred are waiting, so we pick by plan size to get a fair mix.', exhibit: 'cohort', reactions: {like: 5, seen: 2}},
  {id: 'u3', by: 'sofia', at: 'Yesterday', kind: 'shipped', text: 'The sign up code field now has a label. Screen readers used to announce it as “edit text”, six times in a row.', exhibit: 'label', reactions: {like: 6}},
  {id: 'u4', by: 'jonah', at: 'Yesterday', kind: 'note', text: 'Dana is out until Monday, so I am answering pricing questions this week. Ask in the pricing channel.', reactions: {seen: 5}},
  {id: 'u5', by: 'tom', at: 'Monday', kind: 'decision', text: 'Payments move to eight workers instead of one bigger machine. It costs a little more and fails in smaller pieces.', reactions: {like: 3, seen: 1}},
];

const KIND_LABEL: Record<Kind, string> = {decision: 'decided', shipped: 'shipped', note: 'wrote'};

// ============= SIDE PANEL =============

interface Meeting {
  id: string;
  time: string;
  title: string;
  with: PersonId[];
  state: 'done' | 'live' | 'later';
}

const MEETINGS: Meeting[] = [
  {id: 'm1', time: '9:00', title: 'Queue pairing', with: ['tom', 'grace'], state: 'live'},
  {id: 'm2', time: '11:30', title: 'Audit walkthrough', with: ['sofia', 'marcus', 'elena'], state: 'later'},
  {id: 'm3', time: '2:00', title: 'Beta invite list', with: ['priya', 'jonah', 'marcus'], state: 'later'},
];

interface Channel {
  id: string;
  name: string;
  unread: number;
  messages: Array<{by: PersonId; text: string}>;
}

const CHANNELS: Channel[] = [
  {id: 'atlas', name: 'atlas', unread: 6, messages: [{by: 'priya', text: 'Checklist is at 41. Four to go.'}, {by: 'jonah', text: 'Status page template lands today.'}, {by: 'marcus', text: 'Load test is booked for Monday the 20th.'}]},
  {id: 'payments', name: 'payments', unread: 2, messages: [{by: 'tom', text: 'Worker six is up and taking traffic.'}, {by: 'grace', text: 'Queue depth is flat since then. Nice.'}]},
  {id: 'beta', name: 'beta-feedback', unread: 12, messages: [{by: 'sofia', text: 'Most asked today: which plan do I need?'}, {by: 'elena', text: 'Three people asked for a phone app.'}]},
  {id: 'random', name: 'random', unread: 0, messages: [{by: 'elena', text: 'Tomatoes from my balcony are in the kitchen.'}]},
];

const PRESENCE: Record<PersonId, {state: 'here' | 'busy' | 'away' | 'out'; line: string}> = {
  marcus: {state: 'here', line: 'New York, 9:41 AM'},
  priya: {state: 'here', line: 'New York, 9:41 AM'},
  tom: {state: 'busy', line: 'In queue pairing'},
  grace: {state: 'busy', line: 'In queue pairing'},
  sofia: {state: 'here', line: 'Lisbon, 2:41 PM'},
  jonah: {state: 'here', line: 'Chicago, 8:41 AM'},
  elena: {state: 'away', line: 'San Francisco, 6:41 AM'},
  dana: {state: 'out', line: 'Back Monday, Jonah covers'},
};

// ============= STYLES =============

const VARS = {
  '--hub-ink': 'light-dark(#1F6B4A, #7FD3A6)',
  '--hub-on': 'light-dark(#FFFFFF, #06281A)',
  '--hub-soft': 'light-dark(#E3F0E8, #1E3B2E)',
  '--sky': 'light-dark(#DCEBE6, #14241F)',
  '--sun': 'light-dark(#F6C77A, #C98F3C)',
  '--far': 'light-dark(#B7D3C7, #1D362D)',
  '--mid': 'light-dark(#86B49F, #27493C)',
  '--near': 'light-dark(#2F6B52, #35634F)',
  '--route': 'light-dark(#FFFFFF, #E8F6EE)',
  '--cover-text': 'light-dark(#12372A, #E6F4EC)',
  '--c-green': 'light-dark(#1F7A52, #7FD3A6)',
  '--c-orange': 'light-dark(#C2570C, #F5A15C)',
  '--c-purple': 'light-dark(#6B4BC4, #B7A2F5)',
  '--c-blue': 'light-dark(#2563C9, #86B4FA)',
  '--c-teal': 'light-dark(#0B7583, #5CC5D2)',
  '--c-pink': 'light-dark(#B83A78, #F093BE)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 28, height: 28, color: 'var(--hub-ink)', flexShrink: 0},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem', whiteSpace: 'nowrap'},
  spacer: {flexGrow: 1},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  // ---- cover ----
  cover: {position: 'relative', height: {default: 248, [PHONE]: 216}, overflow: 'hidden', backgroundColor: 'var(--sky)', color: 'var(--cover-text)'},
  scene: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  coverText: {position: 'relative', paddingInline: {default: 40, [PHONE]: 16}, paddingTop: {default: 32, [PHONE]: 20}, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start'},
  coverTitle: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '3rem', [PHONE]: '2.25rem'}, lineHeight: 1.05, letterSpacing: '-0.03em'},
  coverSub: {fontSize: '1.0625rem', lineHeight: '26px'},
  stop: {position: 'absolute', width: 14, height: 14, marginInlineStart: -7, marginTop: -7, borderRadius: '50%', backgroundColor: 'var(--near)', boxShadow: '0 0 0 3px var(--route)'},
  stopDone: {backgroundColor: 'var(--route)'},
  stopLabel: {position: 'absolute', transform: 'translate(-50%, -100%)', textAlign: 'center', fontSize: '0.8125rem', lineHeight: '17px', fontWeight: 600, whiteSpace: 'nowrap', display: {default: 'block', [PHONE]: 'none'}},
  stopLast: {transform: 'translate(-72%, -100%)', display: 'block'},
  stopDate: {display: 'block', fontWeight: 400},
  here: {position: 'absolute', marginInlineStart: -18, marginTop: -44, width: 36, height: 44, display: 'grid', justifyItems: 'center', alignItems: 'start'},
  herePin: {borderRadius: '50%', boxShadow: '0 0 0 3px var(--route)', lineHeight: 0},
  spot: (left: string, top: string) => ({insetInlineStart: left, top}),

  // ---- body ----
  body: {maxWidth: 1020, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingBlock: {default: 32, [PHONE]: 24}, display: 'flex', flexDirection: 'column', gap: 40},
  section: {display: 'flex', flexDirection: 'column'},
  sectionHead: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32, marginBottom: 12, flexWrap: 'wrap'},

  // ---- pulse ----
  tabs: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 8},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: 12, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  tabOn: {backgroundColor: 'var(--hub-soft)'},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: '1.75rem', lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.02em'},
  unit: {fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  delta: {fontSize: '0.875rem', color: 'var(--color-text-success)', fontVariantNumeric: 'tabular-nums'},
  chart: {position: 'relative', height: 176, marginTop: 16, touchAction: 'pan-y', cursor: 'crosshair'},
  plot: {position: 'absolute', insetInline: 0, top: 0, bottom: 24, width: '100%', height: 152, display: 'block', overflow: 'visible'},
  axis: {position: 'absolute', insetInline: 0, bottom: 0, height: 18, fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tick: {position: 'absolute', transform: 'translateX(-50%)'},
  tickFirst: {transform: 'none'},
  tickLast: {transform: 'translateX(-100%)'},
  dot: {position: 'absolute', width: 12, height: 12, marginInlineStart: -6, marginTop: -6, borderRadius: '50%', backgroundColor: 'var(--hub-ink)', boxShadow: '0 0 0 3px var(--color-background-surface)', pointerEvents: 'none'},
  readout: {position: 'absolute', transform: 'translate(-50%, -100%)', marginTop: -14, paddingInline: 10, paddingBlock: 4, borderRadius: 8, backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', pointerEvents: 'none', fontVariantNumeric: 'tabular-nums'},

  // ---- projects ----
  project: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  projectRow: {display: 'grid', gridTemplateColumns: {default: '36px minmax(0, 1fr) 24px 176px 56px 20px', [PHONE]: '36px minmax(0, 1fr) 24px 20px'}, alignItems: 'center', columnGap: {default: 16, [PHONE]: 12}, width: '100%', minHeight: 60, paddingBlock: 8, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  glyph: {display: 'block', width: 36, height: 36},
  projectName: {display: 'flex', flexDirection: 'column', minWidth: 0},
  wide: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 10, fontVariantNumeric: 'tabular-nums'},
  tally: {width: 42, textAlign: 'end'},
  bar: {position: 'relative', flexGrow: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--color-border-emphasized)'},
  barFill: (scale: number, ink: string) => ({position: 'absolute', inset: 0, borderRadius: 3, transformOrigin: 'left center', transform: \`scaleX(\${scale})\`, backgroundColor: ink}),
  chevron: {display: 'grid', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},
  risk: {color: 'var(--color-text-warning)'},
  projectOpen: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, paddingInlineStart: {default: 52, [PHONE]: 48}, paddingBottom: 16},
  note: {marginBlock: 0, fontSize: 'inherit', lineHeight: 'inherit', maxWidth: 620, textWrap: 'pretty'},
  row: {display: 'flex', alignItems: 'center', gap: 8},

  // ---- updates ----
  composer: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12, alignItems: 'start', marginBottom: 8},
  composerFoot: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingTop: 8, flexWrap: 'wrap'},
  update: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12, paddingBlock: 20, borderTopWidth: {default: 1, ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  updateBody: {display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0, alignItems: 'flex-start'},
  exhibit: {width: '100%', maxWidth: 440, borderRadius: 'var(--radius-element)', overflow: 'hidden', backgroundColor: 'var(--hub-soft)', display: 'block'},
  react: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, paddingInline: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-full)', backgroundColor: HOVER_FILL, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', outline: RING, outlineOffset: 2},
  reactOn: {backgroundColor: {default: 'var(--hub-soft)', [HOVER]: {default: 'var(--hub-soft)', ':hover': 'var(--hub-soft)'}}, borderColor: 'var(--hub-ink)', color: 'var(--hub-ink)', fontWeight: 600},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: 36, paddingInline: 20, paddingBlock: 28},
  sideStacked: {paddingInline: 0, paddingBlock: 0},
  meeting: {display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 56, fontVariantNumeric: 'tabular-nums'},
  live: {color: 'var(--hub-ink)', fontWeight: 600},
  channel: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, width: '100%', minHeight: 40, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  channelUnread: {color: 'var(--color-text-primary)', fontWeight: 600},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 22, height: 22, paddingInline: 6, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--hub-ink)', color: 'var(--hub-on)', fontSize: '0.8125rem', lineHeight: 1, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  messages: {display: 'flex', flexDirection: 'column', gap: 10, paddingBlock: 8, paddingBottom: 14},
  message: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10, fontSize: '0.875rem', lineHeight: '20px'},
  person: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12, alignItems: 'center', minHeight: 48},
  faded: {opacity: 0.45},
  presence: {position: 'relative', lineHeight: 0, width: 32},
  presenceDot: {position: 'absolute', insetInlineEnd: -2, bottom: -2, width: 14, height: 14},

  // ---- call bar ----
  call: {position: 'absolute', insetInlineStart: '50%', bottom: 20, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 12, maxWidth: 'calc(100% - 32px)', paddingBlock: 8, paddingInlineStart: 16, paddingInlineEnd: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-high)', zIndex: 5, whiteSpace: 'nowrap'},
});

// ============= DRAWINGS =============

function KestrelMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M2 11C9 9 13 11 16 16C19 11 23 9 30 11C25 13 22 17 20 23L16 29L12 23C10 17 7 13 2 11Z" fill="currentColor" />
      <circle cx="16" cy="8" r="3.4" fill="currentColor" />
    </svg>
  );
}

function RidgeScene() {
  return (
    <svg viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.scene)}>
      <path d="M0 150 L70 118 L130 136 L220 92 L300 128 L390 84 L470 116 L560 62 L640 98 L730 44 L810 84 L900 20 L1000 70 V240 H0Z" fill="var(--far)" />
      <path d="M0 196 L90 170 L160 182 L260 140 L350 164 L450 118 L540 146 L650 88 L720 112 L820 66 L880 80 L960 44 L1000 74 V240 H0Z" fill="var(--mid)" />
      <path d={\`\${ridgePath(0, 1000)} V240 H0Z\`} fill="var(--near)" />
      <path d={ridgePath(dayX(TODAY), ROUTE_END)} fill="none" stroke="var(--route)" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={ridgePath(0, dayX(TODAY))} fill="none" stroke="var(--route)" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function ProjectGlyph({glyph, ink}: {glyph: Glyph; ink: string}) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(s.glyph)}>
      <rect width="36" height="36" rx="10" fill={ink} opacity="0.16" />
      <g fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {glyph === 'flag' && <path d="M12 27V9.5M12 10C16 7.5 20 13 25 10.5V18.5C20 21 16 15.5 12 18" />}
        {glyph === 'pipes' && <path d="M8 12H14C18 12 18 24 22 24H28M8 24H14C15.5 24 16.4 22.4 17 20.6M22 12H28M22 12C20.5 12 19.6 13.6 19 15.4" />}
        {glyph === 'tag' && <path d="M9 10.5V17L19 27L27 19L17 9H10.5C9.7 9 9 9.7 9 10.5ZM14 14V14.1" />}
        {glyph === 'person' && <path d="M18 9.5V9.6M10 14.5L18 16L26 14.5M18 16V21M18 21L14 28M18 21L22 28" />}
        {glyph === 'tray' && <path d="M18 8V19M13.5 15L18 19.5L22.5 15M9 20V25C9 26.1 9.9 27 11 27H25C26.1 27 27 26.1 27 25V20" />}
        {glyph === 'phone' && <path d="M14 8H22C23.1 8 24 8.9 24 10V26C24 27.1 23.1 28 22 28H14C12.9 28 12 27.1 12 26V10C12 8.9 12.9 8 14 8ZM17 24.5H19" />}
      </g>
    </svg>
  );
}

/** Presence reads by shape as well as colour: filled, half, hollow, crossed. */
function PresenceDot({state}: {state: 'here' | 'busy' | 'away' | 'out'}) {
  const ink = {here: 'var(--color-success)', busy: 'var(--color-warning)', away: 'var(--color-text-secondary)', out: 'var(--color-text-secondary)'}[state];
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.presenceDot)}>
      <circle cx="7" cy="7" r="7" fill="var(--color-background-surface)" />
      <circle cx="7" cy="7" r="3.8" fill={state === 'here' ? ink : 'none'} stroke={ink} strokeWidth="2" />
      {state === 'busy' && <path d="M7 2.4A4.6 4.6 0 0 1 7 11.6Z" fill={ink} />}
      {state === 'out' && <path d="M4.4 9.6L9.6 4.4" stroke={ink} strokeWidth="2" />}
    </svg>
  );
}

const WAITLIST: Array<[plan: string, waiting: number, picked: number]> = [['Solo', 620, 200], ['Team', 340, 200], ['Company', 140, 100]];

function Exhibit({kind}: {kind: 'load' | 'cohort' | 'label'}) {
  const text = 'var(--color-text-primary)';
  const quiet = 'var(--color-text-secondary)';
  if (kind === 'load') {
    return (
      <svg viewBox="0 0 440 124" role="img" aria-label="Page load fell from 380 to 310 milliseconds" {...stylex.props(s.exhibit)}>
        <g fontSize="17" fill={quiet}>
          <text x="24" y="47">Jul 8</text>
          <text x="24" y="91">Jul 15</text>
        </g>
        <rect x="88" y="28" width="246" height="28" rx="6" fill="var(--hub-ink)" opacity="0.3" />
        <rect x="88" y="72" width="201" height="28" rx="6" fill="var(--hub-ink)" />
        <g fontSize="17" fontWeight="600" fill={text}>
          <text x="346" y="47">380 ms</text>
          <text x="301" y="91">310 ms</text>
        </g>
      </svg>
    );
  }
  if (kind === 'cohort') {
    return (
      <svg viewBox="0 0 440 148" role="img" aria-label="People picked per plan" {...stylex.props(s.exhibit)}>
        {WAITLIST.map(([plan, waiting, picked], i) => (
          <g key={plan} fontSize="17">
            <text x="24" y={43 + i * 38} fill={text}>{plan}</text>
            <rect x="110" y={27 + i * 38} width={waiting * 0.32} height="22" rx="5" fill="var(--hub-ink)" opacity="0.25" />
            <rect x="110" y={27 + i * 38} width={picked * 0.32} height="22" rx="5" fill="var(--hub-ink)" />
            <text x={122 + waiting * 0.32} y={43 + i * 38} fill={quiet}>
              {picked} of {waiting}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 440 124" role="img" aria-label="The code field, now with a visible label" {...stylex.props(s.exhibit)}>
      <text x="24" y="38" fontSize="17" fontWeight="600" fill={text}>Code from your email</text>
      {[4, 0, 7, 1].map((digit, i) => (
        <g key={i}>
          <rect x={24 + i * 52} y="52" width="44" height="50" rx="9" fill="var(--color-background-surface)" stroke="var(--color-border-emphasized)" />
          <text x={46 + i * 52} y="85" fontSize="22" fontWeight="600" textAnchor="middle" fill={text}>{digit}</text>
        </g>
      ))}
      {[4, 5].map(i => (
        <rect key={i} x={24 + i * 52} y="52" width="44" height="50" rx="9" fill="var(--color-background-surface)" stroke={i === 4 ? 'var(--hub-ink)' : 'var(--color-border-emphasized)'} strokeWidth={i === 4 ? 2.5 : 1} />
      ))}
      <path d="M254 66V88" stroke="var(--hub-ink)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// ============= SECTIONS =============

function Cover() {
  const hereX = dayX(TODAY);
  return (
    <header {...stylex.props(s.cover)}>
      <RidgeScene />
      <div {...stylex.props(s.coverText)}>
        <h1 {...stylex.props(s.coverTitle)}>Atlas</h1>
        <span {...stylex.props(s.coverSub)}>{LAUNCH - TODAY} days to launch</span>
      </div>
      {STOPS.map(stop => {
        const x = dayX(stop.day);
        const isDone = stop.day <= TODAY;
        const isLast = stop.day === LAUNCH;
        const left = \`\${x / 10}%\`;
        const y = settle(ridgeY(x)) / 2.4;
        return (
          <div key={stop.label}>
            <span {...stylex.props(s.stop, isDone && s.stopDone, s.spot(left, \`\${y}%\`))} />
            {!isDone && (
              <span {...stylex.props(s.stopLabel, isLast && s.stopLast, s.spot(left, \`calc(\${y}% - 16px)\`))}>
                {stop.label}
                <span {...stylex.props(s.stopDate)}>{stop.date}</span>
              </span>
            )}
          </div>
        );
      })}
      <span title="Today, July 15" {...stylex.props(s.here, s.spot(\`\${hereX / 10}%\`, \`\${settle(ridgeY(hereX)) / 2.4}%\`))}>
        <span {...stylex.props(s.herePin)}>
          <Face id={ME} size={32} />
        </span>
      </span>
    </header>
  );
}

function Pulse() {
  const [metricId, setMetricId] = useState<MetricId>('checklist');
  const [day, setDay] = useState<number | null>(null);
  const metric = METRICS[metricId];
  const count = metric.values.length;
  const shown = day ?? count - 1;
  const xOf = (i: number) => (i / (count - 1)) * 100;
  const yOf = (value: number) => 152 - (value / metric.top) * 140;
  const line = metric.values.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${xOf(i) * 10} \${yOf(value).toFixed(1)}\`).join(' ');
  const readoutX = Math.min(92, Math.max(8, xOf(shown)));

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setDay(Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1)))));
  };

  return (
    <section {...stylex.props(s.section)}>
      <div role="group" aria-label="Team pulse" {...stylex.props(s.tabs)}>
        {METRIC_IDS.map(id => {
          const item = METRICS[id];
          const now = item.values[item.values.length - 1];
          const change = now - item.values[WEEK_AGO];
          return (
            <button key={id} type="button" aria-pressed={id === metricId} onClick={() => setMetricId(id)} {...stylex.props(s.tab, id === metricId && s.tabOn)}>
              <span>{item.label}</span>
              <span {...stylex.props(s.big)}>
                {now} <span {...stylex.props(s.unit)}>{item.unit}</span>
              </span>
              <span {...stylex.props(s.delta)}>
                {Math.abs(change)} {item.words[change < 0 ? 1 : 0]} this week
              </span>
            </button>
          );
        })}
      </div>
      <div onPointerMove={onMove} onPointerLeave={() => setDay(null)} {...stylex.props(s.chart)}>
        <svg viewBox="0 0 1000 152" preserveAspectRatio="none" role="img" aria-label={\`\${metric.label}, June 22 to July 15\`} {...stylex.props(s.plot)}>
          {[12, 82, 152].map(y => (
            <path key={y} d={\`M0 \${y}H1000\`} stroke="var(--color-border)" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={\`\${line} V152 H0Z\`} fill="var(--hub-ink)" opacity="0.12" />
          <path d={line} fill="none" stroke="var(--hub-ink)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {day !== null && <path d={\`M\${xOf(day) * 10} 0V152\`} stroke="var(--color-border-emphasized)" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span {...stylex.props(s.dot, s.spot(\`\${xOf(shown)}%\`, \`\${yOf(metric.values[shown])}px\`))} />
        {day !== null && (
          <span {...stylex.props(s.readout, s.spot(\`\${readoutX}%\`, \`\${Math.max(40, yOf(metric.values[day]))}px\`))}>
            {DAYS[day]}: {metric.values[day]} {metric.unit}
          </span>
        )}
        <div aria-hidden="true" {...stylex.props(s.axis)}>
          {[0, 6, 12, 17].map(i => (
            <span key={i} {...stylex.props(s.tick, i === 0 && s.tickFirst, i === 17 && s.tickLast, s.spot(\`\${xOf(i)}%\`, '0'))}>
              {i === 17 ? 'Today' : DAYS[i]}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function PinnedProjects() {
  const [pinned, setPinned] = useState<ProjectId[]>(['launch', 'queue', 'pricing', 'audit']);
  const [openId, setOpenId] = useState<ProjectId | null>('queue');
  const loose = PROJECT_IDS.filter(id => !pinned.includes(id));
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2}>Pinned projects</Heading>
        <span {...stylex.props(s.spacer)} />
        {loose.length > 0 && (
          <DropdownMenu
            button={{label: 'Pin a project', variant: 'ghost', size: 'sm', icon: <Icon icon={PinIcon} size="sm" />}}
            hasChevron={false}
            alignment="end"
            items={loose.map(id => ({label: PROJECTS[id].name, onClick: () => setPinned(list => [...list, id])}))}
          />
        )}
      </div>
      {pinned.length === 0 && <EmptyState isCompact title="No pinned projects" description="Pin the ones you check every day." />}
      {pinned.map(id => {
        const project = PROJECTS[id];
        const isOpen = openId === id;
        return (
          <div key={id} {...stylex.props(s.project)}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : id)} {...stylex.props(s.projectRow)}>
              <ProjectGlyph glyph={project.glyph} ink={project.ink} />
              <span {...stylex.props(s.projectName)}>
                <span {...stylex.props(s.strong, s.clip)}>{project.name}</span>
                {project.isAtRisk && <span {...stylex.props(s.risk)}>At risk</span>}
              </span>
              <Face id={project.lead} size={24} />
              <span {...stylex.props(s.wide)}>
                <span {...stylex.props(s.bar)}>
                  <span {...stylex.props(s.barFill(project.done / project.total, project.ink))} />
                </span>
                <span {...stylex.props(s.tally)}>
                  {project.done}/{project.total}
                </span>
              </span>
              <span {...stylex.props(s.wide, s.quiet)}>{project.due}</span>
              <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
              </span>
            </button>
            {isOpen && (
              <div {...stylex.props(s.projectOpen)}>
                <p {...stylex.props(s.note)}>{project.note}</p>
                <div {...stylex.props(s.row)}>
                  <span {...stylex.props(s.quiet)}>
                    {who(project.noteBy)}, {project.noteAt}. Due {project.due}.
                  </span>
                  <Button label="Unpin" size="sm" variant="ghost" icon={<Icon icon={PinOffIcon} size="sm" />} onClick={() => setPinned(list => list.filter(item => item !== id))} />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Updates() {
  const [updates, setUpdates] = useState(UPDATES);
  const [mine, setMine] = useState<string[]>(['u1:cheer']);
  const [filter, setFilter] = useState('all');
  const [draft, setDraft] = useState('');
  const [draftKind, setDraftKind] = useState<Kind>('note');
  const visible = updates.filter(update => filter === 'all' || update.kind === filter);
  const isWriting = draft.trim() !== '';

  const post = () => {
    setUpdates(list => [{id: \`mine-\${list.length}\`, by: ME, at: 'Just now', kind: draftKind, text: draft.trim(), reactions: {}}, ...list]);
    setDraft('');
    setDraftKind('note');
    setFilter('all');
  };

  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={2}>Updates</Heading>
        <span {...stylex.props(s.spacer)} />
        <SegmentedControl label="Show" size="sm" value={filter} onChange={setFilter}>
          <SegmentedControlItem value="all" label="All" />
          <SegmentedControlItem value="decision" label="Decisions" />
          <SegmentedControlItem value="shipped" label="Shipped" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.composer)}>
        <Face id={ME} size={32} />
        <div>
          <TextArea label="Share an update" isLabelHidden placeholder="Share an update" rows={isWriting ? 3 : 1} value={draft} onChange={setDraft} width="100%" />
          {isWriting && (
            <div {...stylex.props(s.composerFoot)}>
              <SegmentedControl label="Kind of update" size="sm" value={draftKind} onChange={value => setDraftKind(value as Kind)}>
                <SegmentedControlItem value="note" label="Note" />
                <SegmentedControlItem value="decision" label="Decision" />
                <SegmentedControlItem value="shipped" label="Shipped" />
              </SegmentedControl>
              <span {...stylex.props(s.spacer)} />
              <Button label="Post" variant="primary" size="sm" onClick={post} />
            </div>
          )}
        </div>
      </div>
      <div>
        {visible.map(update => (
          <article key={update.id} {...stylex.props(s.update)}>
            <Face id={update.by} size={32} />
            <div {...stylex.props(s.updateBody)}>
              <span>
                <span {...stylex.props(s.strong)}>{who(update.by)}</span>{' '}
                <span {...stylex.props(s.quiet)}>
                  {KIND_LABEL[update.kind]}, {update.at}
                </span>
              </span>
              <p {...stylex.props(s.note)}>{update.text}</p>
              {update.exhibit && <Exhibit kind={update.exhibit} />}
              <div {...stylex.props(s.row)}>
                {REACTIONS.map(({id, label, icon}) => {
                  const key = \`\${update.id}:\${id}\`;
                  const isMine = mine.includes(key);
                  const total = (update.reactions[id] ?? 0) + (isMine ? 1 : 0);
                  return (
                    <button key={id} type="button" aria-label={\`\${label}, \${total}\`} aria-pressed={isMine} onClick={() => setMine(list => (isMine ? list.filter(item => item !== key) : [...list, key]))} {...stylex.props(s.react, isMine && s.reactOn)}>
                      <Icon icon={icon} size="sm" color="inherit" />
                      {total > 0 && total}
                    </button>
                  );
                })}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

type SidePart = 'today' | 'channels' | 'people';

function Side({parts, call, onJoin, isStacked}: {parts: SidePart[]; call: string | null; onJoin: (name: string) => void; isStacked: boolean}) {
  const [read, setRead] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const openChannel = (id: string) => {
    setOpenId(openId === id ? null : id);
    setRead(list => (list.includes(id) ? list : [...list, id]));
  };
  return (
    <div {...stylex.props(s.side, isStacked && s.sideStacked)}>
      {parts.includes('today') && <section>
        <Heading level={2}>Wednesday, July 15</Heading>
        {MEETINGS.map(meeting => (
          <div key={meeting.id} {...stylex.props(s.meeting)}>
            <span {...stylex.props(meeting.state === 'live' ? s.live : s.quiet)}>{meeting.time}</span>
            <span {...stylex.props(s.projectName)}>
              <span {...stylex.props(s.strong, s.clip)}>{meeting.title}</span>
              <span {...stylex.props(s.quiet, s.clip)}>{meeting.with.map(who).join(', ')}</span>
            </span>
            {meeting.state === 'live' && <Button label={call === meeting.title ? 'Joined' : 'Join'} size="sm" variant="secondary" isDisabled={call === meeting.title} onClick={() => onJoin(meeting.title)} />}
          </div>
        ))}
      </section>}
      {parts.includes('channels') && <section>
        <Heading level={2}>Channels</Heading>
        <div style={{height: 8}} />
        {CHANNELS.map(channel => {
          const unread = read.includes(channel.id) ? 0 : channel.unread;
          const isOpen = openId === channel.id;
          return (
            <div key={channel.id}>
              <button type="button" aria-expanded={isOpen} onClick={() => openChannel(channel.id)} {...stylex.props(s.channel, unread > 0 && s.channelUnread)}>
                <span {...stylex.props(s.clip)}># {channel.name}</span>
                {unread > 0 && (
                  <span aria-label={\`\${unread} unread\`} {...stylex.props(s.count)}>
                    {unread}
                  </span>
                )}
              </button>
              {isOpen && (
                <div {...stylex.props(s.messages)}>
                  {channel.messages.map(message => (
                    <div key={message.text} {...stylex.props(s.message)}>
                      <Face id={message.by} size={24} />
                      <span>
                        <span {...stylex.props(s.strong)}>{who(message.by)}</span> {message.text}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>}
      {parts.includes('people') && <section>
        <Heading level={2}>People</Heading>
        <div style={{height: 4}} />
        {(Object.keys(PRESENCE) as PersonId[]).map(id => (
          <div key={id} {...stylex.props(s.person)}>
            <span {...stylex.props(s.presence)}>
              <span {...stylex.props(PRESENCE[id].state === 'out' && s.faded)}>
                <Face id={id} size={32} />
              </span>
              <PresenceDot state={PRESENCE[id].state} />
            </span>
            <span {...stylex.props(s.projectName)}>
              <span {...stylex.props(s.clip)}>{id === ME ? 'You' : PEOPLE[id].name}</span>
              <span {...stylex.props(s.quiet, s.clip, s.tabular)}>{PRESENCE[id].line}</span>
            </span>
          </div>
        ))}
      </section>}
    </div>
  );
}

// ============= PAGE =============

export default function TeamHubHome() {
  const isStacked = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [call, setCall] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const meeting = MEETINGS.find(item => item.title === call);
  const others: PersonId[] = meeting ? meeting.with.filter(id => id !== ME) : [];
  const side = (parts: SidePart[]) => <Side parts={parts} call={call} onJoin={setCall} isStacked={isStacked} />;

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isPhone ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <KestrelMark />
              <span {...stylex.props(s.brand)}>Kestrel Labs</span>
              <span {...stylex.props(s.spacer)} />
              {!isPhone && (
                <AvatarGroup size={24} aria-label="Here now">
                  {TEAM.filter(id => PRESENCE[id].state === 'here').map(id => (
                    <Face key={id} id={id} size={24} />
                  ))}
                </AvatarGroup>
              )}
              <Button label="Start huddle" variant="primary" isDisabled={call !== null} icon={<Icon icon={HeadphonesIcon} size="sm" color="inherit" />} onClick={() => setCall('Atlas huddle')} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <Cover />
            <div {...stylex.props(s.body)}>
              {isStacked && side(['today'])}
              <Pulse />
              <PinnedProjects />
              <Updates />
              {isStacked && side(['channels', 'people'])}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={340} padding={0} role="complementary" label="Today">
              {side(['today', 'channels', 'people'])}
            </LayoutPanel>
          )
        }
      />
      {call !== null && (
        <div role="region" aria-label="Call" {...stylex.props(s.call)}>
          <span {...stylex.props(s.strong, s.clip)}>{call}</span>
          <AvatarGroup size={24} aria-label="In the call">
            {[...others, ME].map(id => (
              <Face key={id} id={id} size={24} />
            ))}
          </AvatarGroup>
          <IconButton label={isMuted ? 'Turn microphone on' : 'Mute'} variant="ghost" icon={<Icon icon={isMuted ? MicOffIcon : MicIcon} size="sm" />} onClick={() => setIsMuted(!isMuted)} />
          <Button label="Leave" variant="destructive" size="sm" onClick={() => setCall(null)} />
        </div>
      )}
    </div>
  );
}
`;export{e as default};