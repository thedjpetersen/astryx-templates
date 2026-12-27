var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel project page: one project, Launch readiness, on one screen.
 *
 * Frame: 56px header | main column (health, milestones, deliverables, health
 * history) | 336px side panel (people, risks, decisions).
 *
 * Deliverables are the only source of progress. The milestone
 * segments, the squares beside each person, and the total are counted from them, so checking
 * one item moves all three.
 *
 * Interaction contract:
 *   milestone row      shows only that milestone's deliverables
 *   person             shows only what they own; both filters combine
 *   check box          finishes an item
 *   deliverable name   opens a drawer with a preview, owner, and due date
 *   Post update        sets the project's health and adds to its history
 *   Follow             toggles
 *
 * Responsive contract:
 *   >=1120px  main | side panel
 *   <1120px   side panel content moves under the deliverables
 *   <640px    milestone names sit above their bars; due dates move to the drawer
 *
 * Fixture policy: fixed to Wednesday, July 15, 2026. No clock, no network.
 */

import {useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BellIcon, BellRingIcon, XIcon} from 'lucide-react';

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

const ROLES: Record<PersonId, string> = {
  marcus: 'Engineering',
  priya: 'Lead',
  sofia: 'Design',
  jonah: 'Launch',
  dana: 'Writing, out until Monday',
  tom: 'Payments',
  elena: 'Translation',
  grace: 'Engineering',
};

// ============= PROJECT =============

type MilestoneId = 'replies' | 'queue' | 'beta' | 'pricing' | 'launch';

/** Days are counted from Monday, July 6. The scale ends on Saturday, August 8. */
interface Milestone {
  name: string;
  from: number;
  to: number;
  due: string;
  /** Where it was meant to end, when it slipped. */
  was?: number;
  wasDue?: string;
}

const SPAN = 34;
const TODAY = 9.4;
const WEEKS: Array<[day: number, label: string]> = [[0, 'Jul 6'], [7, 'Jul 13'], [14, 'Jul 20'], [21, 'Jul 27'], [28, 'Aug 3']];

const MILESTONES: Record<MilestoneId, Milestone> = {
  replies: {name: 'Beta replies read', from: 0, to: 5, due: 'Jul 10'},
  queue: {name: 'Payment queue fixed', from: 2, to: 12, due: 'Jul 17', was: 5, wasDue: 'Jul 10'},
  beta: {name: 'Beta opens to 500', from: 7, to: 16, due: 'Jul 21'},
  pricing: {name: 'Pricing page frozen', from: 9, to: 23, due: 'Jul 28'},
  launch: {name: 'Launch', from: 14, to: 30, due: 'Aug 4'},
};
const MILESTONE_IDS = Object.keys(MILESTONES) as MilestoneId[];

type Kind = 'doc' | 'sheet' | 'design' | 'code' | 'board';

interface Deliverable {
  id: string;
  title: string;
  kind: Kind;
  milestone: MilestoneId;
  owner: PersonId;
  isDone: boolean;
  due: string;
  about: string;
}

const DELIVERABLES: Deliverable[] = [
  {id: 'd1', title: 'Reply themes', kind: 'sheet', milestone: 'replies', owner: 'sofia', isDone: true, due: 'Jul 8', about: 'All 214 replies, sorted into six themes. Pricing is the largest, then slow imports.'},
  {id: 'd2', title: 'Faster imports', kind: 'code', milestone: 'replies', owner: 'grace', isDone: true, due: 'Jul 10', about: 'Imports now take half as long. This was the most common complaint in June.'},
  {id: 'd3', title: 'Beta report', kind: 'doc', milestone: 'replies', owner: 'jonah', isDone: true, due: 'Jul 10', about: 'Two pages for everyone who was not in the beta: what people liked, what broke, and what we changed.'},
  {id: 'd4', title: 'Payment queue, eight workers', kind: 'code', milestone: 'queue', owner: 'tom', isDone: false, due: 'Jul 17', about: 'Splits the single payment worker into eight. Six are running. The last two wait on a card provider limit.'},
  {id: 'd5', title: 'Second load test plan', kind: 'doc', milestone: 'queue', owner: 'marcus', isDone: true, due: 'Jul 14', about: 'Double the expected traffic for thirty minutes on Monday, July 20, against the provider’s real sandbox.'},
  {id: 'd6', title: 'Payment delay message', kind: 'design', milestone: 'queue', owner: 'sofia', isDone: false, due: 'Jul 16', about: 'What a customer sees when a payment takes more than five seconds, with a receipt by email.'},
  {id: 'd7', title: 'Invite list of 500', kind: 'sheet', milestone: 'beta', owner: 'jonah', isDone: false, due: 'Jul 17', about: 'Picked from the 1,100 people waiting. 200 solo, 200 team, and 100 company accounts.'},
  {id: 'd8', title: 'Invitation email', kind: 'doc', milestone: 'beta', owner: 'elena', isDone: true, due: 'Jul 13', about: 'One short email in five languages. It says what is new and how to leave the beta.'},
  {id: 'd9', title: 'Import help page', kind: 'doc', milestone: 'beta', owner: 'grace', isDone: true, due: 'Jul 14', about: 'Step by step for the three file types people ask about most.'},
  {id: 'd10', title: 'Comparison table', kind: 'design', milestone: 'pricing', owner: 'sofia', isDone: true, due: 'Jul 13', about: 'Three plans side by side. In interviews, people picked the right plan nine times out of ten.'},
  {id: 'd11', title: 'Page headline', kind: 'doc', milestone: 'pricing', owner: 'dana', isDone: false, due: 'Jul 21', about: 'Two versions are left. Dana picks one on Monday, after time off.'},
  {id: 'd12', title: 'Translations', kind: 'doc', milestone: 'pricing', owner: 'elena', isDone: false, due: 'Jul 28', about: 'Starts once the headline is settled. Five languages, about two days of work.'},
  {id: 'd13', title: 'Sign up audit', kind: 'sheet', milestone: 'launch', owner: 'sofia', isDone: false, due: 'Jul 24', about: 'Eighteen checks for keyboard and screen reader use. Six are done.'},
  {id: 'd14', title: 'Billing dry run', kind: 'board', milestone: 'launch', owner: 'tom', isDone: false, due: 'Jul 24', about: 'Charges, refunds, and upgrades on fake accounts, from start to receipt.'},
  {id: 'd15', title: 'Rollback drill', kind: 'code', milestone: 'launch', owner: 'marcus', isDone: false, due: 'Jul 30', about: 'Turn the release off and back on in under five minutes, with someone who has never done it.'},
  {id: 'd16', title: 'Status page template', kind: 'design', milestone: 'launch', owner: 'jonah', isDone: true, due: 'Jul 15', about: 'Three ready messages: slow, partly down, and fixed.'},
  {id: 'd17', title: 'Press note', kind: 'doc', milestone: 'launch', owner: 'dana', isDone: true, due: 'Jul 9', about: 'Goes out under embargo on July 30.'},
];

const KIND_NAME: Record<Kind, string> = {doc: 'Document', sheet: 'Spreadsheet', design: 'Design', code: 'Pull request', board: 'Board'};

type Health = 'on' | 'risk' | 'off';

const HEALTH: Record<Health, {label: string; hint: string}> = {
  on: {label: 'On track', hint: 'The date holds'},
  risk: {label: 'At risk', hint: 'The date holds if something goes right'},
  off: {label: 'Off track', hint: 'The date will move'},
};
const HEALTH_IDS = Object.keys(HEALTH) as Health[];

interface HealthUpdate {
  id: string;
  by: PersonId;
  at: string;
  health: Health;
  text: string;
}

const HISTORY: HealthUpdate[] = [
  {id: 'h4', by: 'priya', at: 'Jul 14', health: 'risk', text: 'The payment queue slipped a week. August 4 still holds if Monday’s load test passes.'},
  {id: 'h3', by: 'priya', at: 'Jul 7', health: 'on', text: 'The private beta is open, and 24 people replied on the first day. Imports are slow, and Grace is on it.'},
  {id: 'h2', by: 'priya', at: 'Jun 30', health: 'on', text: 'The checklist is settled at 45 items. Every item has one owner.'},
  {id: 'h1', by: 'priya', at: 'Jun 23', health: 'on', text: 'We started. Launch day is August 4.'},
];

const RISKS: Array<{title: string; plan: string; owner: PersonId}> = [
  {title: 'Payments may still back up', plan: 'If Monday’s test fails, we let people in by groups of ten thousand.', owner: 'marcus'},
  {title: 'Copy and translation share a week', plan: 'Elena starts on the parts that will not change.', owner: 'elena'},
];

const DECISIONS: Array<{text: string; at: string}> = [
  {text: 'Open the beta to 500 people on July 21', at: 'Jul 15'},
  {text: 'Run payments on eight workers', at: 'Jul 13'},
  {text: 'Freeze pricing page copy on July 28', at: 'Jul 9'},
];

// ============= STYLES =============

const VARS = {
  '--pw-ink': 'light-dark(#4338B8, #A9A2FA)',
  '--pw-on': 'light-dark(#FFFFFF, #17124A)',
  '--pw-soft': 'light-dark(#EDECFB, #2B2850)',
  '--pw-band': 'light-dark(#D3D0F6, #3D3872)',
  '--pw-fill': 'light-dark(#6A5FDB, #8A81EE)',
  '--h-on': 'light-dark(#1B7F47, #74D39A)',
  '--h-risk': 'light-dark(#B45F06, #F5B041)',
  '--h-off': 'light-dark(#C22F2F, #FF8A80)',
  '--today': 'light-dark(#D6336C, #FF7FA8)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 28, height: 28, color: 'var(--pw-ink)', flexShrink: 0},
  spacer: {flexGrow: 1},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  text: {marginBlock: 0, fontSize: 'inherit', lineHeight: 'inherit', textWrap: 'pretty'},

  body: {maxWidth: 1040, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingBlock: {default: 36, [PHONE]: 24}, display: 'flex', flexDirection: 'column', gap: {default: 44, [PHONE]: 36}},
  section: {display: 'flex', flexDirection: 'column'},
  sectionHead: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32, marginBottom: 8, flexWrap: 'wrap'},

  // ---- hero ----
  hero: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 132px', [PHONE]: 'minmax(0, 1fr) 84px'}, columnGap: {default: 40, [PHONE]: 16}, alignItems: 'start'},
  title: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.5rem', [PHONE]: '1.875rem'}, lineHeight: 1.08, letterSpacing: '-0.025em'},
  heroHealth: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, marginTop: 20, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  heroText: {marginBlock: 0, fontSize: {default: '1.1875rem', [PHONE]: '1.0625rem'}, lineHeight: 1.5, textWrap: 'pretty', maxWidth: 600},
  healthName: {fontWeight: 600, fontSize: '1.0625rem', lineHeight: '28px'},
  ink: (color: string) => ({color}),
  glyph: {display: 'block', flexShrink: 0},
  glyphSize: (size: number) => ({width: size, height: size}),
  ring: {display: 'grid', placeItems: 'center', position: 'relative'},
  ringArt: {display: 'block', width: '100%', height: 'auto'},
  ringText: {position: 'absolute', fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '1.75rem', [PHONE]: '1.1875rem'}, letterSpacing: '-0.02em'},
  ringArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '400ms', [CALM]: '0ms'}},

  // ---- milestones ----
  plan: {position: 'relative', display: 'flex', flexDirection: 'column', marginInline: {default: -12, [PHONE]: -8}},
  scale: {position: 'relative', height: 24, marginInlineStart: {default: 212, [PHONE]: 8}, marginInlineEnd: {default: 60, [PHONE]: 8}, fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  scaleTick: {position: 'absolute', top: 0},
  scaleTickNearToday: {display: {default: 'block', [PHONE]: 'none'}},
  milestone: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '188px minmax(0, 1fr) 36px', [PHONE]: 'minmax(0, 1fr) 36px'}, columnGap: 12, alignItems: 'center', minHeight: 48, paddingInline: {default: 12, [PHONE]: 8}, paddingBlock: {default: 0, [PHONE]: 8}, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  milestoneOn: {backgroundColor: 'var(--pw-soft)'},
  milestoneName: {display: 'flex', flexDirection: {default: 'column', [PHONE]: 'row'}, columnGap: 8, minWidth: 0},
  milestoneCount: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', gridRow: {default: 'auto', [PHONE]: 1}, gridColumn: {default: 'auto', [PHONE]: 2}},
  lane: {position: 'relative', height: 26, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, marginInlineEnd: {default: 12, [PHONE]: 0}},
  laneGrid: {position: 'absolute', top: {default: -11, [PHONE]: 0}, bottom: {default: -11, [PHONE]: 0}, width: 1, backgroundColor: 'var(--color-border)'},
  laneToday: {position: 'absolute', top: {default: -11, [PHONE]: 0}, bottom: {default: -11, [PHONE]: 0}, width: 2, marginInlineStart: -1, backgroundColor: 'var(--today)'},
  todayTag: {position: 'absolute', top: 0, transform: 'translateX(-50%)', color: 'var(--today)', fontWeight: 600, paddingInline: 4, backgroundColor: 'var(--color-background-surface)'},
  bar: {position: 'absolute', top: 3, height: 20, borderRadius: 6, overflow: 'hidden', display: 'flex', gap: 2},
  barPart: {flexGrow: 1, flexBasis: 0, backgroundColor: 'var(--pw-band)', transitionProperty: 'background-color', transitionDuration: {default: '300ms', [CALM]: '0ms'}},
  barPartDone: {backgroundColor: 'var(--pw-fill)'},
  span: (left: string, width: string) => ({insetInlineStart: left, width}),
  at: (left: string) => ({insetInlineStart: left}),
  diamond: {position: 'absolute', top: 6, width: 14, height: 14, marginInlineStart: -7, borderRadius: 3, transform: 'rotate(45deg)', backgroundColor: 'var(--pw-ink)', boxShadow: '0 0 0 2px var(--color-background-surface)'},

  diamondWas: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 2.5px var(--h-risk), 0 0 0 2px var(--color-background-surface)'},

  // ---- deliverables ----
  chip: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, paddingInlineStart: 10, paddingInlineEnd: 8, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--pw-soft)', color: 'var(--pw-ink)', fontFamily: 'inherit', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},
  chipFace: {paddingInlineStart: 4},
  item: {display: 'grid', gridTemplateColumns: {default: '24px 28px minmax(0, 1fr) 56px 24px', [PHONE]: '24px 28px minmax(0, 1fr) 24px'}, columnGap: 12, alignItems: 'center', minHeight: 44, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  itemName: {paddingBlock: 6, paddingInline: 6, marginInlineStart: -6, borderWidth: 0, borderRadius: 8, backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2, justifySelf: 'start', maxWidth: '100%'},
  itemDone: {color: 'var(--color-text-secondary)'},
  itemDue: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [PHONE]: 'none'}},
  group: {paddingTop: 20, paddingBottom: 6, fontWeight: 600},
  groupFirst: {paddingTop: 0},
  kind: {display: 'block', width: 28, height: 28},

  // ---- history ----
  entry: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, position: 'relative', paddingBottom: 24},
  entryLine: {position: 'absolute', insetInlineStart: 13, top: 30, bottom: 2, width: 2, backgroundColor: 'var(--color-border)'},
  entryHead: {display: 'flex', alignItems: 'baseline', gap: 8, lineHeight: '28px'},
  entryText: {maxWidth: 620},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: 36, paddingInline: 20, paddingBlock: 36},
  sideStacked: {paddingInline: 0, paddingBlock: 0},
  person: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', width: '100%', minHeight: 52, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  personOn: {backgroundColor: 'var(--pw-soft)'},
  stack: {display: 'flex', flexDirection: 'column', minWidth: 0},
  load: {display: 'flex', gap: 3},
  loadBox: {width: 10, height: 10, borderRadius: 3, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--pw-fill)', boxSizing: 'border-box'},
  loadDone: {backgroundColor: 'var(--pw-fill)'},
  risk: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 24px', columnGap: 12, paddingBlock: 12, borderBottomWidth: {default: 1, ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', alignItems: 'start'},
  decision: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 48px', columnGap: 12, paddingBlock: 10, borderBottomWidth: {default: 1, ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  end: {textAlign: 'end'},

  // ---- drawer and dialog ----
  sheet: {display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 16, paddingInline: 16, paddingBottom: 16},
  preview: {display: 'block', width: '100%', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--pw-soft)'},
  facts: {display: 'grid', gridTemplateColumns: '88px minmax(0, 1fr)', rowGap: 12, alignItems: 'center'},
  row: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  choices: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: '1fr'}, gap: 8},
  choice: {display: 'grid', gridTemplateColumns: {default: '1fr', [PHONE]: '28px 1fr'}, columnGap: 12, rowGap: {default: 6, [PHONE]: 0}, alignItems: 'center', alignContent: 'start', padding: 14, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: 2},
  choiceOn: {borderColor: 'var(--pw-ink)', boxShadow: 'inset 0 0 0 1px var(--pw-ink)', backgroundColor: 'var(--pw-soft)'},
  foot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= DRAWINGS =============

function ProjectMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="currentColor" />
      <path d="M11 24V8.5M11 9C15 6.5 18.5 12 23 9.5V17C18.5 19.5 15 14 11 16.5" fill="none" stroke="var(--pw-on)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Health reads by shape first: circle, triangle, octagon. */
function HealthGlyph({health, size}: {health: Health; size: number}) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.glyph, s.glyphSize(size))}>
      {health === 'on' && <circle cx="14" cy="14" r="12" fill="var(--h-on)" />}
      {health === 'risk' && <path d="M14 3.5L25.5 23.5H2.5Z" fill="var(--h-risk)" stroke="var(--h-risk)" strokeWidth="3" strokeLinejoin="round" />}
      {health === 'off' && <path d="M9 2H19L26 9V19L19 26H9L2 19V9Z" fill="var(--h-off)" />}
      <g fill="none" stroke="var(--color-background-surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {health === 'on' && <path d="M8.5 14.5L12.5 18.5L19.5 10.5" />}
        {health === 'risk' && <path d="M14 11V16M14 20V20.1" />}
        {health === 'off' && <path d="M10 10L18 18M18 10L10 18" />}
      </g>
    </svg>
  );
}

const KIND_INK: Record<Kind, string> = {doc: 'var(--color-icon-blue)', sheet: 'var(--color-icon-green)', design: 'var(--color-icon-pink)', code: 'var(--color-icon-purple)', board: 'var(--color-icon-orange)'};

function KindGlyph({kind}: {kind: Kind}) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.kind)}>
      <g fill="none" stroke={KIND_INK[kind]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'doc' && <path d="M8 4.5H16L21 9.5V22C21 22.8 20.3 23.5 19.5 23.5H8C7.2 23.5 6.5 22.8 6.5 22V6C6.5 5.2 7.2 4.5 8 4.5ZM10.5 13H17M10.5 17.5H15" />}
        {kind === 'sheet' && <path d="M7 5H21C22.1 5 23 5.9 23 7V21C23 22.1 22.1 23 21 23H7C5.9 23 5 22.1 5 21V7C5 5.9 5.9 5 7 5ZM5 11H23M5 17H23M12 11V23" />}
        {kind === 'design' && <path d="M7 4.5V20.5H23.5M4.5 7.5H20.5V23.5M10.5 17L17.5 10.5" />}
        {kind === 'code' && <path d="M8 10V18M20 18V13C20 11 19 10 17 10H14M16.5 7L13.5 10L16.5 13M8 9.9A2.4 2.4 0 1 0 8 5.1A2.4 2.4 0 0 0 8 9.9ZM8 22.9A2.4 2.4 0 1 0 8 18.1A2.4 2.4 0 0 0 8 22.9ZM20 22.9A2.4 2.4 0 1 0 20 18.1A2.4 2.4 0 0 0 20 22.9Z" />}
        {kind === 'board' && <path d="M6 6H11V21H6ZM17 6H22V14H17Z" />}
      </g>
    </svg>
  );
}

const DOC_LINES = [250, 268, 231, 0, 262, 244, 270, 180];

function Preview({item}: {item: Deliverable}) {
  const ink = KIND_INK[item.kind];
  const paper = 'var(--color-background-surface)';
  const rule = 'var(--color-border-emphasized)';
  return (
    <svg viewBox="0 0 360 200" aria-hidden="true" {...stylex.props(s.preview)}>
      {item.kind === 'doc' && (
        <g>
          <path d="M30 28H330V200H30Z" fill={paper} />
          <text x="46" y="60" fontSize="17" fontWeight="700" fill="var(--color-text-primary)">{item.title}</text>
          {DOC_LINES.map((width, i) => (
            <rect key={i} x="46" y={78 + i * 15} width={width} height="5" rx="2.5" fill={rule} />
          ))}
        </g>
      )}
      {item.kind === 'sheet' && (
        <g>
          <path d="M30 28H330V200H30Z" fill={paper} />
          <path d="M30 28H330V56H30Z" fill={ink} opacity="0.25" />
          <path d="M30 56H330M30 84H330M30 112H330M30 140H330M30 168H330M150 28V200M240 28V200" stroke={rule} />
          {[0, 1, 2, 3, 4].map(i => (
            <g key={i} fill={rule}>
              <rect x="44" y={67 + i * 28} width={82 - i * 9} height="6" rx="3" />
              <rect x="190" y={67 + i * 28} width="36" height="6" rx="3" />
              <rect x="280" y={67 + i * 28} width="36" height="6" rx="3" />
            </g>
          ))}
        </g>
      )}
      {item.kind === 'design' && (
        <g>
          {[0, 1, 2].map(i => (
            <g key={i}>
              <rect x={38 + i * 100} y="32" width="84" height="146" rx="10" fill={paper} />
              <rect x={50 + i * 100} y="48" width={44 + i * 8} height="8" rx="4" fill={rule} />
              <rect x={50 + i * 100} y="68" width="60" height="52" rx="6" fill={ink} opacity={0.2 + i * 0.2} />
              <rect x={50 + i * 100} y="146" width="60" height="16" rx="8" fill={ink} opacity={i === 1 ? 1 : 0.35} />
            </g>
          ))}
        </g>
      )}
      {item.kind === 'code' && (
        <g>
          <path d="M30 28H330V200H30Z" fill={paper} />
          <path d="M30 88H330V126H30Z" fill="var(--color-success-muted)" />
          <path d="M30 69H330V88H30Z" fill="var(--color-error-muted)" />
          {[120, 176, 148, 208, 164, 96, 188].map((width, i) => (
            <g key={i}>
              <rect x="44" y={50 + i * 19 - 4} width="10" height="6" rx="3" fill={rule} />
              <rect x={70 + (i % 3) * 14} y={50 + i * 19 - 4} width={width} height="6" rx="3" fill={i % 3 === 1 ? ink : rule} />
            </g>
          ))}
        </g>
      )}
      {item.kind === 'board' && (
        <g>
          {[3, 2, 4].map((cards, i) => (
            <g key={i}>
              <rect x={38 + i * 100} y="30" width={40 + i * 6} height="7" rx="3.5" fill={ink} />
              {Array.from({length: cards}, (_, n) => (
                <rect key={n} x={38 + i * 100} y={48 + n * 36} width="84" height="28" rx="6" fill={paper} />
              ))}
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ============= SECTIONS =============

function percent(day: number): string {
  return \`\${(day / SPAN) * 100}%\`;
}

function MilestoneBars({items, active, onPick}: {items: Deliverable[]; active: MilestoneId | null; onPick: (id: MilestoneId | null) => void}) {
  return (
    <div {...stylex.props(s.plan)}>
      <div aria-hidden="true" {...stylex.props(s.scale)}>
        {WEEKS.map(([day, label]) => (
          <span key={label} {...stylex.props(s.scaleTick, day === 7 && s.scaleTickNearToday, s.at(percent(day)))}>
            {label}
          </span>
        ))}
        <span {...stylex.props(s.todayTag, s.at(percent(TODAY + 0.9)))}>Today</span>
      </div>
      {MILESTONE_IDS.map(id => {
        const milestone = MILESTONES[id];
        const own = items.filter(item => item.milestone === id);
        const done = own.filter(item => item.isDone).length;
        const isOn = active === id;
        return (
          <button key={id} type="button" aria-pressed={isOn} onClick={() => onPick(isOn ? null : id)} {...stylex.props(s.milestone, isOn && s.milestoneOn)}>
            <span {...stylex.props(s.milestoneName)}>
              <span {...stylex.props(s.strong, s.clip)}>{milestone.name}</span>
              <span {...stylex.props(s.quiet, s.tabular)}>
                {milestone.wasDue && <s>{milestone.wasDue}</s>} {milestone.due}
              </span>
            </span>
            <span aria-hidden="true" {...stylex.props(s.lane)}>
              {WEEKS.map(([day]) => (
                <span key={day} {...stylex.props(s.laneGrid, s.at(percent(day)))} />
              ))}
              <span {...stylex.props(s.bar, s.span(percent(milestone.from), percent(milestone.to - milestone.from)))}>
                {own.map((item, i) => (
                  <span key={item.id} {...stylex.props(s.barPart, i < done && s.barPartDone)} />
                ))}
              </span>
              <span {...stylex.props(s.laneToday, s.at(percent(TODAY)))} />
              {milestone.was !== undefined && <span {...stylex.props(s.diamond, s.diamondWas, s.at(percent(milestone.was)))} />}
              <span {...stylex.props(s.diamond, s.at(percent(milestone.to)))} />
            </span>
            <span {...stylex.props(s.milestoneCount)}>
              {done}/{own.length}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Side({items, owner, onOwner, isStacked}: {items: Deliverable[]; owner: PersonId | null; onOwner: (id: PersonId | null) => void; isStacked: boolean}) {
  const people = TEAM.filter(id => id === 'priya' || items.some(item => item.owner === id));
  return (
    <div {...stylex.props(s.side, isStacked && s.sideStacked)}>
      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2}>People</Heading>
        </div>
        {people.map(id => {
          const own = items.filter(item => item.owner === id);
          const left = own.filter(item => !item.isDone).length;
          const isOn = owner === id;
          return (
            <button key={id} type="button" aria-pressed={isOn} aria-label={\`\${PEOPLE[id].name}, \${left} of \${own.length} left\`} onClick={() => onOwner(isOn ? null : id)} {...stylex.props(s.person, isOn && s.personOn)}>
              <Face id={id} size={32} />
              <span {...stylex.props(s.stack)}>
                <span {...stylex.props(s.clip)}>{id === ME ? 'You' : PEOPLE[id].name}</span>
                <span {...stylex.props(s.quiet, s.clip)}>{ROLES[id]}</span>
              </span>
              <span {...stylex.props(s.load)}>
                {own.map(item => (
                  <span key={item.id} {...stylex.props(s.loadBox, item.isDone && s.loadDone)} />
                ))}
              </span>
            </button>
          );
        })}
      </section>
      <section {...stylex.props(s.section)}>
        <Heading level={2}>Risks</Heading>
        {RISKS.map(risk => (
          <div key={risk.title} {...stylex.props(s.risk)}>
            <div>
              <span {...stylex.props(s.strong)}>{risk.title}</span>
              <p {...stylex.props(s.text, s.quiet)}>{risk.plan}</p>
            </div>
            <Face id={risk.owner} size={24} />
          </div>
        ))}
      </section>
      <section {...stylex.props(s.section)}>
        <Heading level={2}>Decisions</Heading>
        {DECISIONS.map(decision => (
          <div key={decision.text} {...stylex.props(s.decision)}>
            <span>{decision.text}</span>
            <span {...stylex.props(s.quiet, s.tabular, s.end)}>{decision.at}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function UpdateDialog({isOpen, onOpenChange, current, onPost}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void; current: Health; onPost: (health: Health, text: string) => void}) {
  const [health, setHealth] = useState<Health>(current);
  const [text, setText] = useState('');
  const post = () => {
    onPost(health, text.trim());
    setText('');
    onOpenChange(false);
  };
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={560} purpose="form">
      <DialogHeader title="Post an update" onOpenChange={onOpenChange} />
      <div {...stylex.props(s.sheet)}>
        <div role="group" aria-label="Health" {...stylex.props(s.choices)}>
          {HEALTH_IDS.map(id => (
            <button key={id} type="button" aria-pressed={health === id} onClick={() => setHealth(id)} {...stylex.props(s.choice, health === id && s.choiceOn)}>
              <HealthGlyph health={id} size={28} />
              <span {...stylex.props(s.stack)}>
                <span {...stylex.props(s.strong)}>{HEALTH[id].label}</span>
                <span {...stylex.props(s.quiet)}>{HEALTH[id].hint}</span>
              </span>
            </button>
          ))}
        </div>
        <TextArea label="What changed" placeholder="One or two sentences the whole team can follow" rows={4} value={text} onChange={setText} width="100%" />
        <div {...stylex.props(s.foot)}>
          <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button label="Post" variant="primary" isDisabled={text.trim() === ''} onClick={post} />
        </div>
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

const ARC = 2 * Math.PI * 54;

export default function ProjectWorkspaceOverview() {
  const isStacked = useMediaQuery('(max-width: 1119px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [items, setItems] = useState(DELIVERABLES);
  const [history, setHistory] = useState(HISTORY);
  const [milestone, setMilestone] = useState<MilestoneId | null>(null);
  const [owner, setOwner] = useState<PersonId | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isFollowing, setIsFollowing] = useState(true);

  const latest = history[0];
  const doneCount = items.filter(item => item.isDone).length;
  const share = doneCount / items.length;
  const visible = items.filter(item => (milestone === null || item.milestone === milestone) && (owner === null || item.owner === owner));
  const groups = MILESTONE_IDS.filter(id => visible.some(item => item.milestone === id));
  const open = items.find(item => item.id === openId);

  const setDone = (id: string, isDone: boolean) => setItems(list => list.map(item => (item.id === id ? {...item, isDone} : item)));
  const post = (health: Health, text: string) => setHistory(list => [{id: \`h\${list.length + 1}\`, by: ME, at: 'Just now', health, text}, ...list]);
  const side = <Side items={items} owner={owner} onOwner={setOwner} isStacked={isStacked} />;

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isPhone ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <ProjectMark />
              <Breadcrumbs label="Location">
                {!isPhone && <BreadcrumbItem href="#project-workspace-overview">Kestrel Labs</BreadcrumbItem>}
                <BreadcrumbItem href="#project-workspace-overview">Atlas</BreadcrumbItem>
                {!isPhone && <BreadcrumbItem isCurrent>Launch readiness</BreadcrumbItem>}
              </Breadcrumbs>
              <span {...stylex.props(s.spacer)} />
              <ToggleButton label={isFollowing ? 'Following' : 'Follow'} isIconOnly={isPhone} isPressed={isFollowing} onPressedChange={setIsFollowing} icon={<Icon icon={isFollowing ? BellRingIcon : BellIcon} size="sm" />} />
              <Button label="Post update" variant="primary" onClick={() => setIsPosting(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.body)}>
              <header {...stylex.props(s.hero)}>
                <div>
                  <h1 {...stylex.props(s.title)}>Launch readiness</h1>
                  <div {...stylex.props(s.heroHealth)}>
                    <HealthGlyph health={latest.health} size={28} />
                    <div aria-live="polite">
                      <span {...stylex.props(s.healthName, s.ink(\`var(--h-\${latest.health})\`))}>{HEALTH[latest.health].label}</span>
                      <p {...stylex.props(s.heroText)}>{latest.text}</p>
                    </div>
                  </div>
                </div>
                <div role="img" aria-label={\`\${doneCount} of \${items.length} deliverables done\`} {...stylex.props(s.ring)}>
                  <svg viewBox="0 0 132 132" aria-hidden="true" {...stylex.props(s.ringArt)}>
                    <circle cx="66" cy="66" r="54" fill="none" stroke="var(--pw-band)" strokeWidth="13" />
                    <circle cx="66" cy="66" r="54" fill="none" stroke="var(--pw-fill)" strokeWidth="13" strokeLinecap="round" strokeDasharray={ARC} strokeDashoffset={ARC * (1 - share)} transform="rotate(-90 66 66)" {...stylex.props(s.ringArc)} />
                  </svg>
                  <span {...stylex.props(s.ringText)}>{Math.round(share * 100)}%</span>
                </div>
              </header>

              <section {...stylex.props(s.section)}>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2}>Milestones</Heading>
                </div>
                <MilestoneBars items={items} active={milestone} onPick={setMilestone} />
              </section>

              <section {...stylex.props(s.section)}>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2}>Deliverables</Heading>
                  <span aria-live="polite" {...stylex.props(s.quiet, s.tabular)}>
                    {visible.filter(item => !item.isDone).length} left
                  </span>
                  <span {...stylex.props(s.spacer)} />
                  {milestone && (
                    <button type="button" aria-label={\`Stop filtering by \${MILESTONES[milestone].name}\`} onClick={() => setMilestone(null)} {...stylex.props(s.chip)}>
                      {MILESTONES[milestone].name}
                      <Icon icon={XIcon} size="xsm" color="inherit" />
                    </button>
                  )}
                  {owner && (
                    <button type="button" aria-label={\`Stop filtering by \${PEOPLE[owner].name}\`} onClick={() => setOwner(null)} {...stylex.props(s.chip, s.chipFace)}>
                      <Face id={owner} size={20} />
                      {who(owner)}
                      <Icon icon={XIcon} size="xsm" color="inherit" />
                    </button>
                  )}
                </div>
                {visible.length === 0 && <EmptyState isCompact title="Nothing here" description={owner ? \`\${who(owner)} \${owner === ME ? 'own' : 'owns'} nothing that matches.\` : 'No deliverables match.'} />}
                {groups.map((id, i) => (
                  <div key={id}>
                    {milestone === null && <div {...stylex.props(s.group, i === 0 && s.groupFirst)}>{MILESTONES[id].name}</div>}
                    {visible
                      .filter(item => item.milestone === id)
                      .map(item => (
                        <div key={item.id} {...stylex.props(s.item)}>
                          <CheckboxInput label={item.title} isLabelHidden value={item.isDone} onChange={checked => setDone(item.id, checked)} />
                          <KindGlyph kind={item.kind} />
                          <button type="button" onClick={() => setOpenId(item.id)} {...stylex.props(s.itemName, s.clip, item.isDone && s.itemDone)}>
                            {item.title}
                          </button>
                          <span {...stylex.props(s.itemDue)}>{item.due}</span>
                          <Face id={item.owner} size={24} />
                        </div>
                      ))}
                  </div>
                ))}
              </section>

              {isStacked && side}

              <section {...stylex.props(s.section)}>
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2}>Health history</Heading>
                </div>
                {history.map((entry, i) => (
                  <div key={entry.id} {...stylex.props(s.entry)}>
                    {i < history.length - 1 && <span {...stylex.props(s.entryLine)} />}
                    <HealthGlyph health={entry.health} size={28} />
                    <div>
                      <div {...stylex.props(s.entryHead)}>
                        <span {...stylex.props(s.strong)}>{HEALTH[entry.health].label}</span>
                        <span {...stylex.props(s.quiet)}>
                          {who(entry.by)}, {entry.at}
                        </span>
                      </div>
                      <p {...stylex.props(s.text, s.entryText)}>{entry.text}</p>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={336} padding={0} role="complementary" label="Project details">
              {side}
            </LayoutPanel>
          )
        }
      />
      <UpdateDialog isOpen={isPosting} onOpenChange={setIsPosting} current={latest.health} onPost={post} />
      <Drawer isOpen={open !== undefined} onOpenChange={isOpen => !isOpen && setOpenId(null)} side="end" width={420} label="Deliverable" experimental={{isFullWidthOnMobile: true}}>
        {open && (
          <>
            <DrawerHeader title={open.title} onOpenChange={() => setOpenId(null)} />
            <div {...stylex.props(s.sheet)}>
              <Preview item={open} />
              <p {...stylex.props(s.text)}>{open.about}</p>
              <div {...stylex.props(s.facts)}>
                <span {...stylex.props(s.quiet)}>Type</span>
                <span>{KIND_NAME[open.kind]}</span>
                <span {...stylex.props(s.quiet)}>Owner</span>
                <span {...stylex.props(s.row)}>
                  <Face id={open.owner} size={24} />
                  {open.owner === ME ? 'You' : PEOPLE[open.owner].name}
                </span>
                <span {...stylex.props(s.quiet)}>Milestone</span>
                <span>{MILESTONES[open.milestone].name}</span>
                <span {...stylex.props(s.quiet)}>Due</span>
                <span {...stylex.props(s.tabular)}>{open.due}</span>
              </div>
              <Button label={open.isDone ? 'Mark as not done' : 'Mark as done'} variant={open.isDone ? 'secondary' : 'primary'} onClick={() => setDone(open.id, !open.isDone)} />
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}
`;export{e as default};