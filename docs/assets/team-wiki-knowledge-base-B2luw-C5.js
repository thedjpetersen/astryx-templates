var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fieldbook: a team wiki where every page says when someone last checked it.
 *
 * Frame: 56px header | 288px page tree | article | 236px contents.
 *
 * A check lasts 90 days. The dial beside each title runs down over those days,
 * the tree marks pages that ran out, and a section that changed after the last
 * check says so in place. Links between pages are read from the text, so
 * "Linked from" is always the real list.
 *
 * Interaction contract:
 *   tree, links          open a page; search filters titles and text
 *   Still right          records your check and refills the dial
 *   Looks right          clears one changed section
 *   Edit                 paragraphs become fields; saving marks that section
 *   steps                tick them off as the day goes
 *   contents             follows your scroll, and jumps
 *   New page             adds a page to the section you are in
 *
 * Responsive contract:
 *   >=1240px  tree | article | contents
 *   >=860px   tree | article, contents in the header menu
 *   <860px    article only, tree in a drawer
 *
 * Fixture policy: fixed to Wednesday, July 15, 2026. No clock, no network.
 */

import {useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TreeList, type TreeListItemData} from '@astryxdesign/core/TreeList';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  BellRingIcon,
  CheckIcon,
  FileTextIcon,
  FlaskConicalIcon,
  FootprintsIcon,
  GitPullRequestIcon,
  KeyRoundIcon,
  ListIcon,
  MegaphoneIcon,
  MenuIcon,
  PenLineIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RocketIcon,
  SearchIcon,
  ShipIcon,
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

const ME: PersonId = 'marcus';

function who(id: PersonId): string {
  return id === ME ? 'You' : PEOPLE[id].first;
}

function Face({id, size = 24}: {id: PersonId; size?: AvatarSize}) {
  return <Avatar name={PEOPLE[id].name} src={PEOPLE[id].src} size={size} />;
}

// ============= PAGES =============

type Tone = 'tip' | 'care' | 'stop';

/** Text may hold **bold** and [[page-id]] links. */
type Block =
  | {kind: 'h'; id: string; text: string; changed?: {by: PersonId; at: string}}
  | {kind: 'p'; text: string}
  | {kind: 'callout'; tone: Tone; text: string}
  | {kind: 'steps'; items: Array<[time: string, text: string, by: PersonId]>}
  | {kind: 'people'; rows: Array<[job: string, by: PersonId, backup: PersonId]>}
  | {kind: 'ramp'}
  | {kind: 'code'; title: string; code: string};

interface Page {
  id: string;
  title: string;
  icon: typeof RocketIcon;
  owner: PersonId;
  checkedBy: PersonId;
  /** Days since someone last said the page is right. */
  age: number;
  blocks: Block[];
}

const LIFE = 90;

const PAGES: Page[] = [
  {
    id: 'launch-day', title: 'Launch day', icon: RocketIcon, owner: 'priya', checkedBy: 'tom', age: 12,
    blocks: [
      {kind: 'p', text: 'Everything that happens on August 4, in order. If something looks wrong, stop reading and go to [[turn-off]].'},
      {kind: 'callout', tone: 'stop', text: 'Only Priya starts or stops the launch. If Priya is away, it is Marcus.'},
      {kind: 'h', id: 'who', text: 'Who does what'},
      {kind: 'people', rows: [['Runs the day', 'priya', 'marcus'], ['Turns it on and off', 'marcus', 'grace'], ['Watches payments', 'tom', 'grace'], ['Talks to customers', 'jonah', 'dana']]},
      {kind: 'h', id: 'morning', text: 'The morning'},
      {kind: 'p', text: 'Times are New York. Tick each step when it is done, not when you start it.'},
      {kind: 'steps', items: [['7:30', 'Stop every other release', 'marcus'], ['8:00', 'Join the launch call', 'priya'], ['8:15', 'Buy something with a real card, then refund it', 'tom'], ['9:00', 'Open to 5 percent', 'marcus'], ['10:00', 'Open to 25 percent', 'marcus'], ['11:30', 'Open to everyone', 'marcus'], ['12:00', 'Send the announcement', 'dana']]},
      {kind: 'h', id: 'opens', text: 'How it opens'},
      {kind: 'p', text: 'We open in three steps, so a mistake reaches a few people and not all of them. Before each step, errors must stay **under 1 in 500** for the whole wait.'},
      {kind: 'ramp'},
      {kind: 'h', id: 'wrong', text: 'If it goes wrong', changed: {by: 'marcus', at: 'yesterday'}},
      {kind: 'p', text: 'Turn it off first and ask why later. One command does it, and it takes about twenty seconds to reach everyone.'},
      {kind: 'code', title: 'Turn the release off', code: 'release off atlas --reason "errors above 1 in 500"\\nrelease status atlas --watch'},
      {kind: 'callout', tone: 'tip', text: 'Orders that are already paid stay paid. Nobody loses anything when you turn it off.'},
      {kind: 'p', text: 'Then post the “partly down” message from [[status-messages]], and call whoever is on [[on-call]].'},
      {kind: 'h', id: 'after', text: 'Afterwards'},
      {kind: 'p', text: 'Tom watches payments until 6 PM. On Wednesday we spend thirty minutes on what surprised us, and fix this page while we still remember.'},
    ],
  },
  {
    id: 'turn-off', title: 'Turn a release off', icon: PowerIcon, owner: 'marcus', checkedBy: 'grace', age: 5,
    blocks: [
      {kind: 'p', text: 'Anyone on the team may turn a release off, at any time, without asking. You will never be in trouble for it.'},
      {kind: 'h', id: 'do', text: 'Do this'},
      {kind: 'code', title: 'Turn it off', code: 'release off <name> --reason "what you saw"\\nrelease status <name> --watch'},
      {kind: 'p', text: 'Wait until the status says **0 percent**. That takes about twenty seconds.'},
      {kind: 'h', id: 'tell', text: 'Then tell people'},
      {kind: 'p', text: 'Say what you saw in the team channel. If customers noticed, use a message from [[status-messages]].'},
      {kind: 'callout', tone: 'care', text: 'Do not turn it back on yourself. Wait until the person who built it has looked.'},
    ],
  },
  {
    id: 'status-messages', title: 'Status page messages', icon: MegaphoneIcon, owner: 'jonah', checkedBy: 'jonah', age: 94,
    blocks: [
      {kind: 'p', text: 'Three messages, ready to paste. Change the part in capitals and nothing else.'},
      {kind: 'h', id: 'slow', text: 'Slow'},
      {kind: 'p', text: '“THING is slower than usual. Everything still works. We are looking into it, and will write again by TIME.”'},
      {kind: 'h', id: 'partly', text: 'Partly down'},
      {kind: 'p', text: '“Some people cannot use THING. Your data is safe. We will write again by TIME.”'},
      {kind: 'h', id: 'fixed', text: 'Fixed'},
      {kind: 'p', text: '“THING works again for everyone. It was down for MINUTES. We will say what happened within two days.”'},
      {kind: 'callout', tone: 'care', text: 'Always give a time for the next message, and keep it, even when there is nothing new. See [[how-we-write]].'},
    ],
  },
  {
    id: 'the-beta', title: 'Running the beta', icon: FlaskConicalIcon, owner: 'sofia', checkedBy: 'sofia', age: 1,
    blocks: [
      {kind: 'p', text: 'The beta opens to 500 people on July 21. Half of them have never seen the product before.'},
      {kind: 'h', id: 'replies', text: 'Reading replies'},
      {kind: 'p', text: 'Everyone reads ten replies a week. Put anything that comes up three times on the board, with the person’s own words.'},
      {kind: 'h', id: 'leaving', text: 'When someone wants to leave'},
      {kind: 'p', text: 'Let them. Say thank you, ask one question, and move their account back the same day. If the beta itself breaks, use [[turn-off]].'},
    ],
  },
  {
    id: 'on-call', title: 'On call', icon: BellRingIcon, owner: 'tom', checkedBy: 'marcus', age: 15,
    blocks: [
      {kind: 'p', text: 'One person is on call each week, Monday to Monday. This week it is Tom, and next week it is Grace. On August 4 it is all of us: see [[launch-day]].'},
      {kind: 'h', id: 'paged', text: 'When you are paged'},
      {kind: 'p', text: 'Answer within ten minutes. If a release went out in the last hour, turn it off before you do anything else: [[turn-off]].'},
      {kind: 'h', id: 'rest', text: 'After a bad night'},
      {kind: 'p', text: 'If you were woken after midnight, start late the next day. You do not need to ask.'},
      {kind: 'callout', tone: 'tip', text: 'Swap weeks freely. Change the calendar first, then tell the channel.'},
    ],
  },
  {
    id: 'how-we-ship', title: 'How we ship', icon: ShipIcon, owner: 'grace', checkedBy: 'grace', age: 7,
    blocks: [
      {kind: 'p', text: 'We ship small changes many times a day. A change goes out about twelve minutes after it is approved.'},
      {kind: 'h', id: 'path', text: 'From your branch to everyone'},
      {kind: 'p', text: 'Get one review ([[code-review]]), press Merge, and watch the first five minutes. Larger features go out behind a release that someone can switch off.'},
      {kind: 'h', id: 'friday', text: 'Fridays'},
      {kind: 'p', text: 'We ship on Fridays until 3 PM. After that, only fixes. A launch has its own plan, like [[launch-day]].'},
    ],
  },
  {
    id: 'code-review', title: 'Code review', icon: GitPullRequestIcon, owner: 'grace', checkedBy: 'priya', age: 121,
    blocks: [
      {kind: 'p', text: 'A review is a conversation about the change, not about the person who made it. Aim to answer the same day.'},
      {kind: 'h', id: 'look', text: 'What to look for'},
      {kind: 'p', text: 'Does it do what it says? Will someone understand it in a year? What happens when it fails? Leave spacing to the tools.'},
      {kind: 'h', id: 'words', text: 'How to say it'},
      {kind: 'p', text: 'Ask before you tell. Say when something is only a preference. The advice in [[how-we-write]] holds here too.'},
    ],
  },
  {
    id: 'how-we-write', title: 'How we write', icon: PenLineIcon, owner: 'dana', checkedBy: 'dana', age: 25,
    blocks: [
      {kind: 'p', text: 'Write the way you would explain it to a friend who is busy. Short words, short sentences, and the important part first.'},
      {kind: 'h', id: 'avoid', text: 'Leave these out'},
      {kind: 'p', text: '“Simply”, “just”, and “easy”. If it were easy, nobody would be reading the page.'},
      {kind: 'h', id: 'errors', text: 'Error messages'},
      {kind: 'p', text: 'Say what happened, then what to do. Never blame the reader, and never say “oops”.'},
    ],
  },
  {
    id: 'first-week', title: 'Your first week', icon: FootprintsIcon, owner: 'elena', checkedBy: 'elena', age: 9,
    blocks: [
      {kind: 'p', text: 'Nobody expects much from you this week. Meet people, break something small, and ask every question you have.'},
      {kind: 'h', id: 'first-day', text: 'Monday'},
      {kind: 'p', text: 'Set up your laptop and your keys ([[passwords]]). Have lunch with the team. Go home on time.'},
      {kind: 'h', id: 'rest-week', text: 'By Friday'},
      {kind: 'p', text: 'Ship one change, however small. [[how-we-ship]] shows the way, and your buddy sits next to you while you do it.'},
    ],
  },
  {
    id: 'passwords', title: 'Passwords and keys', icon: KeyRoundIcon, owner: 'tom', checkedBy: 'tom', age: 14,
    blocks: [
      {kind: 'p', text: 'Keep every password in the team vault. If you can remember a password, it is not a good one.'},
      {kind: 'h', id: 'lost', text: 'If you lose your key'},
      {kind: 'p', text: 'Tell Tom right away, at any hour. Losing one is fine. Waiting to say so is not.'},
      {kind: 'callout', tone: 'stop', text: 'Nobody here will ever ask for your password. If someone does, it is not one of us.'},
    ],
  },
];

interface Shelf {
  id: string;
  title: string;
  pages: string[];
}

const SHELVES: Shelf[] = [
  {id: 'launch', title: 'Launch', pages: ['launch-day', 'turn-off', 'status-messages', 'the-beta']},
  {id: 'engineering', title: 'Engineering', pages: ['on-call', 'how-we-ship', 'code-review']},
  {id: 'here', title: 'Working here', pages: ['how-we-write', 'first-week', 'passwords']},
];

function textOf(page: Page): string {
  return page.blocks.map(block => ('text' in block ? block.text : '')).join(' ');
}

/** The sentence around a link, so a backlink says why it is there. */
function mention(page: Page, id: string, titles: Record<string, string>): string {
  const sentence = textOf(page).split(/(?<=[.?!”)]) /).find(part => part.includes(\`[[\${id}]]\`)) ?? '';
  return sentence.replaceAll('**', '').replace(/\\[\\[([^\\]]+)\\]\\]/g, (_, link: string) => titles[link] ?? link);
}

function checkedWhen(age: number): string {
  if (age === 0) return 'today';
  return age === 1 ? 'yesterday' : \`\${age} days ago\`;
}

// ============= STYLES =============

const VARS = {
  '--leaf': 'light-dark(#0C6B6B, #6ACFCB)',
  '--leaf-on': 'light-dark(#FFFFFF, #04292A)',
  '--leaf-soft': 'light-dark(#E2F2F1, #173334)',
  '--fresh': 'light-dark(#1F7A4D, #7AD3A0)',
  '--tired': 'light-dark(#B45F06, #F5B041)',
  '--tired-soft': 'light-dark(#FDF1DF, #33271A)',
  '--stop': 'light-dark(#B3261E, #FF9C92)',
  '--stop-soft': 'light-dark(#FCECEA, #3A201F)',
  '--tip-soft': 'light-dark(#E7F4EC, #1A2C22)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 30, height: 30, flexShrink: 0, color: 'var(--leaf)'},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  spacer: {flexGrow: 1},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  readers: {display: 'flex', gap: 4, marginInlineEnd: 4},

  // ---- tree ----
  tree: {display: 'flex', flexDirection: 'column', gap: 12, padding: 12, minHeight: '100%', boxSizing: 'border-box'},
  treeFoot: {marginTop: 'auto', paddingTop: 12},
  treeInDrawer: {padding: 0, minHeight: 0},
  tiredDot: {display: 'block', width: 16, height: 16},
  addRow: {display: 'flex', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- article ----
  article: {maxWidth: 808, marginInline: 'auto', paddingInline: {default: 48, [PHONE]: 16}, paddingTop: {default: 44, [PHONE]: 24}, paddingBottom: 96, display: 'flex', flexDirection: 'column'},
  shelf: {color: 'var(--color-text-secondary)'},
  title: {marginBlock: 0, marginTop: 4, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.75rem', [PHONE]: '2rem'}, lineHeight: 1.08, letterSpacing: '-0.028em'},
  check: {display: 'grid', gridTemplateColumns: {default: '52px minmax(0, 1fr) auto', [PHONE]: '52px minmax(0, 1fr)'}, columnGap: 14, rowGap: 12, alignItems: 'center', marginTop: 24, marginBottom: 28, padding: 14, paddingInlineEnd: 16, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--leaf-soft)'},
  checkTired: {backgroundColor: 'var(--tired-soft)'},
  checkActions: {display: 'flex', gap: 8, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  dial: {display: 'block', width: 52, height: 52},
  dialArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '500ms', [CALM]: '0ms'}},

  heading: {display: 'flex', alignItems: 'center', columnGap: 12, rowGap: 6, flexWrap: 'wrap', marginTop: 36, marginBottom: 10, scrollMarginTop: 24},
  headingText: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.5rem', lineHeight: '32px', letterSpacing: '-0.015em'},
  changed: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 32, paddingInlineStart: 8, paddingInlineEnd: 2, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--tired-soft)', fontSize: '0.875rem', whiteSpace: 'nowrap'},
  para: {marginTop: 0, marginBottom: 14, fontSize: '1.0625rem', lineHeight: '29px', textWrap: 'pretty'},
  editing: {marginBottom: 14},
  link: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--leaf)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', fontWeight: 600, textDecorationLine: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 3, textDecorationColor: {default: 'color-mix(in srgb, var(--leaf) 40%, transparent)', [HOVER]: {default: 'color-mix(in srgb, var(--leaf) 40%, transparent)', ':hover': 'var(--leaf)'}}, cursor: 'pointer', outline: RING, outlineOffset: 2, borderRadius: 3, textAlign: 'start'},

  callout: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, alignItems: 'start', marginBottom: 18, padding: 16, borderRadius: 'var(--radius-container)', fontSize: '1.0625rem', lineHeight: '28px'},
  tone_tip: {backgroundColor: 'var(--tip-soft)'},
  tone_care: {backgroundColor: 'var(--tired-soft)'},
  tone_stop: {backgroundColor: 'var(--stop-soft)'},
  calloutGlyph: {display: 'block', width: 28, height: 28},
  code: {marginBottom: 18},

  people: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 0.9fr)'}, marginBottom: 14},
  cell: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, paddingInlineEnd: 8, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', minWidth: 0},
  cellHead: {minHeight: 36, color: 'var(--color-text-secondary)'},

  steps: {display: 'flex', flexDirection: 'column', marginBottom: 18},
  step: {position: 'relative', display: 'grid', gridTemplateColumns: '48px 24px minmax(0, 1fr) 24px', columnGap: 14, alignItems: 'center', minHeight: 48, cursor: 'pointer'},
  stepTime: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  stepLine: {position: 'absolute', insetInlineStart: 73, top: 36, height: 24, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  stepLineDone: {backgroundColor: 'var(--leaf)'},
  stepDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  ramp: {display: 'block', width: '100%', maxWidth: 520, marginTop: 4, marginBottom: 18, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--leaf-soft)'},

  linked: {marginTop: 48, display: 'flex', flexDirection: 'column'},
  linkedHead: {display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6},
  linkedRow: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: 12, alignItems: 'start', paddingBlock: 12, paddingInline: 10, marginInline: -10, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '22px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  linkedIcon: {display: 'grid', height: 22, placeItems: 'center', color: 'var(--leaf)'},

  // ---- contents ----
  contents: {display: 'flex', flexDirection: 'column', gap: 28, paddingInline: 16, paddingBlock: 44},
  tocList: {display: 'flex', flexDirection: 'column', marginTop: 6},
  toc: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', columnGap: 8, alignItems: 'center', minHeight: 34, paddingInline: 8, marginInline: -8, borderWidth: 0, borderRadius: 10, backgroundColor: HOVER_FILL, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: '20px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  tocOn: {color: 'var(--leaf)', fontWeight: 600},
  tocMark: {width: 6, height: 6, borderRadius: '50%', justifySelf: 'center', backgroundColor: 'var(--color-border-emphasized)'},
  tocMarkOn: {width: 12, height: 12, borderRadius: '50%', backgroundColor: 'var(--leaf)'},
  owner: {display: 'flex', alignItems: 'center', gap: 10, marginTop: 10},
});

const TONES = {tip: s.tone_tip, care: s.tone_care, stop: s.tone_stop};

// ============= DRAWINGS =============

function FieldbookMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M16 8C12.5 5.2 7.6 4.8 3 6V25C7.6 23.8 12.5 24.2 16 27C19.5 24.2 24.4 23.8 29 25V6C24.4 4.8 19.5 5.2 16 8Z" fill="currentColor" />
      <path d="M16 8.5V26" stroke="var(--leaf-on)" strokeWidth="1.8" opacity="0.6" />
      <path d="M20.5 16.5C20.5 12.8 23 11 26 10.8C26 14.6 24 16.6 20.5 16.5ZM20.5 20V15" fill="var(--leaf-on)" stroke="var(--leaf-on)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const DIAL = 2 * Math.PI * 20;

/** Runs from full to empty over 90 days. */
function Dial({age}: {age: number}) {
  const left = Math.max(0, LIFE - age);
  const isTired = left === 0;
  const ink = isTired ? 'var(--tired)' : 'var(--fresh)';
  return (
    <svg viewBox="0 0 52 52" role="img" aria-label={isTired ? 'Needs a check' : \`Good for \${left} more days\`} {...stylex.props(s.dial)}>
      <circle cx="26" cy="26" r="20" fill="none" stroke={ink} strokeOpacity="0.24" strokeWidth="6" />
      <circle cx="26" cy="26" r="20" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" strokeDasharray={DIAL} strokeDashoffset={DIAL * (1 - left / LIFE)} opacity={isTired ? 0 : 1} transform="rotate(-90 26 26)" {...stylex.props(s.dialArc)} />
      {isTired ? <path d="M26 17V28M26 34V34.2" stroke={ink} strokeWidth="4" strokeLinecap="round" /> : <path d="M18.5 26.5L23.8 31.6L34 20.8" fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

function ToneGlyph({tone}: {tone: Tone}) {
  const paper = 'var(--color-background-surface)';
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.calloutGlyph)}>
      {tone === 'tip' && (
        <g>
          <circle cx="14" cy="14" r="12" fill="var(--fresh)" />
          <path d="M14 13V20M14 8.6V8.8" stroke={paper} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {tone === 'care' && (
        <g>
          <path d="M14 4L25 23.5H3Z" fill="var(--tired)" stroke="var(--tired)" strokeWidth="3" strokeLinejoin="round" />
          <path d="M14 11V16.4M14 20.4V20.6" stroke={paper} strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}
      {tone === 'stop' && (
        <g>
          <path d="M9 2H19L26 9V19L19 26H9L2 19V9Z" fill="var(--stop)" />
          <path d="M9 14H19" stroke={paper} strokeWidth="3.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

const RAMP: Array<{from: number; to: number; share: number; label: string; wait: string}> = [
  {from: 0, to: 1, share: 5, label: '5%', wait: 'Wait one hour'},
  {from: 1, to: 2.5, share: 25, label: '25%', wait: 'Wait 90 minutes'},
  {from: 2.5, to: 4, share: 100, label: 'Everyone', wait: ''},
];
const RAMP_TIMES: Array<[at: number, label: string]> = [[0, '9:00'], [1, '10:00'], [2.5, '11:30']];

/** Drawn at phone width, so its words stay readable everywhere. */
function Ramp() {
  const x = (at: number) => 24 + at * 78;
  const y = (share: number) => 172 - share * 1.24;
  return (
    <svg viewBox="0 0 360 206" role="img" aria-label="Five percent at 9:00, 25 percent at 10:00, everyone at 11:30" {...stylex.props(s.ramp)}>
      {RAMP.map((step, i) => (
        <g key={step.label}>
          <rect x={x(step.from)} y={y(step.share)} width={x(step.to) - x(step.from) - 3} height={172 - y(step.share)} rx="4" fill="var(--leaf)" opacity={0.4 + i * 0.3} />
          <text x={x(step.from)} y={y(step.share) - (step.wait ? 24 : 9)} fontSize="15" fontWeight="700" fill="var(--color-text-primary)">
            {step.label}
          </text>
          {step.wait && (
            <text x={x(step.from)} y={y(step.share) - 9} fontSize="11" fill="var(--color-text-secondary)">
              {step.wait}
            </text>
          )}
        </g>
      ))}
      <path d="M24 172.5H336" stroke="var(--leaf)" strokeWidth="1.5" />
      {RAMP_TIMES.map(([at, label]) => (
        <text key={label} x={x(at)} y="192" fontSize="12" fill="var(--color-text-secondary)">
          {label}
        </text>
      ))}
    </svg>
  );
}

// ============= ARTICLE =============

/** Turns **bold** and [[page-id]] into elements. */
function RichText({text, titles, onOpen}: {text: string; titles: Record<string, string>; onOpen: (id: string) => void}) {
  const parts = text.split(/(\\*\\*[^*]+\\*\\*|\\[\\[[^\\]]+\\]\\])/);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
        if (part.startsWith('[[')) {
          const id = part.slice(2, -2);
          return titles[id] ? (
            <button key={i} type="button" onClick={() => onOpen(id)} {...stylex.props(s.link)}>
              {titles[id]}
            </button>
          ) : (
            <span key={i}>{id}</span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

function People({rows}: {rows: Array<[job: string, by: PersonId, backup: PersonId]>}) {
  return (
    <div role="table" aria-label="Who does what" {...stylex.props(s.people)}>
      {['Job', 'Person', 'Backup'].map(head => (
        <span key={head} role="columnheader" {...stylex.props(s.cell, s.cellHead)}>
          {head}
        </span>
      ))}
      {rows.map(([job, by, backup]) => (
        <div key={job} role="row" style={{display: 'contents'}}>
          <span role="rowheader" {...stylex.props(s.cell, s.strong)}>
            {job}
          </span>
          <span role="cell" {...stylex.props(s.cell)}>
            <Face id={by} size={24} />
            {who(by)}
          </span>
          <span role="cell" {...stylex.props(s.cell, s.quiet)}>
            {who(backup)}
          </span>
        </div>
      ))}
    </div>
  );
}

function Steps({items}: {items: Array<[time: string, text: string, by: PersonId]>}) {
  const [done, setDone] = useState<string[]>([]);
  return (
    <div {...stylex.props(s.steps)}>
      {items.map(([time, text, by], i) => {
        const isDone = done.includes(text);
        return (
          <label key={text} {...stylex.props(s.step)}>
            <span {...stylex.props(s.stepTime)}>{time}</span>
            <CheckboxInput label={text} isLabelHidden value={isDone} onChange={checked => setDone(list => (checked ? [...list, text] : list.filter(item => item !== text)))} />
            <span {...stylex.props(isDone && s.stepDone)}>{text}</span>
            <Face id={by} size={24} />
            {i < items.length - 1 && <span aria-hidden="true" {...stylex.props(s.stepLine, isDone && s.stepLineDone)} />}
          </label>
        );
      })}
    </div>
  );
}

interface ArticleProps {
  page: Page;
  shelf: string;
  pages: Page[];
  isEditing: boolean;
  onOpen: (id: string) => void;
  onChange: (patch: Partial<Page>) => void;
}

function Article({page, shelf, pages, isEditing, onOpen, onChange}: ArticleProps) {
  const [asked, setAsked] = useState(false);
  const titles = useMemo(() => Object.fromEntries(pages.map(item => [item.id, item.title])), [pages]);
  const linked = pages.filter(item => item.id !== page.id && textOf(item).includes(\`[[\${page.id}]]\`));
  const isTired = page.age >= LIFE;

  const setBlock = (index: number, block: Block) => onChange({blocks: page.blocks.map((item, i) => (i === index ? block : item))});

  /** Marks the section a paragraph belongs to, since nobody has checked it yet. */
  const editText = (index: number, text: string) => {
    const head = page.blocks.slice(0, index).map(block => block.kind).lastIndexOf('h');
    onChange({
      blocks: page.blocks.map((block, i) => {
        if (i === index && block.kind === 'p') return {...block, text};
        if (i === head && block.kind === 'h') return {...block, changed: {by: ME, at: 'just now'}};
        return block;
      }),
    });
  };

  const renderBlock = (block: Block, i: number): ReactNode => {
    if (block.kind === 'h') {
      return (
        <div key={block.id} id={\`s-\${block.id}\`} data-heading={block.id} {...stylex.props(s.heading)}>
          <h2 {...stylex.props(s.headingText)}>{block.text}</h2>
          {block.changed && (
            <span {...stylex.props(s.changed)}>
              <Face id={block.changed.by} size={20} />
              Changed {block.changed.at}, not checked
              <Button label="Looks right" size="sm" variant="ghost" onClick={() => setBlock(i, {...block, changed: undefined})} />
            </span>
          )}
        </div>
      );
    }
    if (block.kind === 'p') {
      return isEditing ? (
        <div key={i} {...stylex.props(s.editing)}>
          <TextArea label="Paragraph" isLabelHidden placeholder="Start writing" rows={Math.max(2, Math.ceil(block.text.length / 80))} value={block.text} onChange={text => editText(i, text)} width="100%" />
        </div>
      ) : (
        <p key={i} {...stylex.props(s.para)}>
          <RichText text={block.text} titles={titles} onOpen={onOpen} />
        </p>
      );
    }
    if (block.kind === 'callout') {
      return (
        <div key={i} role="note" {...stylex.props(s.callout, TONES[block.tone])}>
          <ToneGlyph tone={block.tone} />
          <div>
            <RichText text={block.text} titles={titles} onOpen={onOpen} />
          </div>
        </div>
      );
    }
    if (block.kind === 'people') return <People key={i} rows={block.rows} />;
    if (block.kind === 'steps') return <Steps key={i} items={block.items} />;
    if (block.kind === 'ramp') return <Ramp key={i} />;
    return (
      <div key={i} {...stylex.props(s.code)}>
        <CodeBlock code={block.code} language="bash" title={block.title} hasCopyButton isWrapped width="100%" />
      </div>
    );
  };

  return (
    <article {...stylex.props(s.article)}>
      <span {...stylex.props(s.shelf)}>{shelf}</span>
      <h1 {...stylex.props(s.title)}>{page.title}</h1>
      <div {...stylex.props(s.check, isTired && s.checkTired)}>
        <Dial age={page.age} />
        <div role="status">
          <div {...stylex.props(s.strong)}>{isTired ? \`Nobody has checked this for \${page.age} days\` : \`\${who(page.checkedBy)} checked this \${checkedWhen(page.age)}\`}</div>
          <div {...stylex.props(s.quiet)}>{isTired ? (asked ? \`\${who(page.owner)} has been asked\` : 'It may be out of date') : \`Next check in \${LIFE - page.age} days\`}</div>
        </div>
        <div {...stylex.props(s.checkActions)}>
          {isTired && !asked && page.owner !== ME && <Button label={\`Ask \${PEOPLE[page.owner].first}\`} variant="ghost" onClick={() => setAsked(true)} />}
          {page.age > 0 && (
            <Button
              label="Still right"
              variant="secondary"
              icon={<Icon icon={CheckIcon} size="sm" />}
              onClick={() => onChange({age: 0, checkedBy: ME, blocks: page.blocks.map(block => (block.kind === 'h' ? {...block, changed: undefined} : block))})}
            />
          )}
        </div>
      </div>
      {page.blocks.map(renderBlock)}
      <section {...stylex.props(s.linked)}>
        <div {...stylex.props(s.linkedHead)}>
          <Heading level={2}>Linked from</Heading>
          {linked.length > 0 && <span {...stylex.props(s.quiet, s.tabular)}>{linked.length}</span>}
        </div>
        {linked.length === 0 && <span {...stylex.props(s.quiet)}>No page links here yet.</span>}
        {linked.map(item => (
          <button key={item.id} type="button" onClick={() => onOpen(item.id)} {...stylex.props(s.linkedRow)}>
            <span {...stylex.props(s.linkedIcon)}>
              <Icon icon={item.icon} size="sm" color="inherit" />
            </span>
            <span>
              <span {...stylex.props(s.strong)}>{item.title}</span>
              <br />
              <span {...stylex.props(s.quiet)}>{mention(item, page.id, titles)}</span>
            </span>
          </button>
        ))}
      </section>
    </article>
  );
}

// ============= PAGE =============

export default function TeamWikiKnowledgeBase() {
  const hasContents = useMediaQuery('(min-width: 1240px)');
  const isNarrow = useMediaQuery('(max-width: 859px)');
  const root = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(PAGES);
  const [shelves, setShelves] = useState(SHELVES);
  const [openId, setOpenId] = useState('launch-day');
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isTreeOpen, setIsTreeOpen] = useState(false);
  const [newTitle, setNewTitle] = useState<string | null>(null);

  const page = pages.find(item => item.id === openId) ?? pages[0];
  const shelf = shelves.find(item => item.pages.includes(page.id)) ?? shelves[0];
  const headings = page.blocks.flatMap(block => (block.kind === 'h' ? [block] : []));
  const active = headings.some(item => item.id === section) ? section : headings[0]?.id;

  const open = (id: string) => {
    setOpenId(id);
    setIsEditing(false);
    setIsTreeOpen(false);
    setSection('');
    root.current?.querySelector('article')?.scrollIntoView({block: 'start'});
  };

  const jump = (id: string) => {
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.current?.querySelector(\`#s-\${id}\`)?.scrollIntoView({behavior: isCalm ? 'auto' : 'smooth', block: 'start'});
  };

  const followScroll = (event: React.UIEvent) => {
    const box = event.target as HTMLElement;
    const marks = [...box.querySelectorAll<HTMLElement>('[data-heading]')];
    if (marks.length === 0) return;
    const top = box.getBoundingClientRect().top + 96;
    const isAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    const passed = marks.filter(mark => mark.getBoundingClientRect().top <= top);
    setSection((isAtEnd ? marks[marks.length - 1] : (passed[passed.length - 1] ?? marks[0])).dataset.heading ?? '');
  };

  const change = (patch: Partial<Page>) => setPages(list => list.map(item => (item.id === page.id ? {...item, ...patch} : item)));

  const create = () => {
    const title = newTitle?.trim();
    if (!title) return;
    const id = \`new-\${pages.length}\`;
    setPages(list => [...list, {id, title, icon: FileTextIcon, owner: ME, checkedBy: ME, age: 0, blocks: [{kind: 'p', text: ''}]}]);
    setShelves(list => list.map(item => (item.id === shelf.id ? {...item, pages: [...item.pages, id]} : item)));
    setNewTitle(null);
    setQuery('');
    open(id);
    setIsEditing(true);
  };

  const needle = query.trim().toLowerCase();
  const items: TreeListItemData[] = shelves
    .map(item => {
      const own = item.pages.flatMap(id => pages.filter(candidate => candidate.id === id)).filter(candidate => needle === '' || \`\${candidate.title} \${textOf(candidate)}\`.toLowerCase().includes(needle));
      return {
        id: item.id,
        label: item.title,
        isExpanded: true,
        children: own.map(candidate => ({
          id: candidate.id,
          label: candidate.title,
          isSelected: candidate.id === page.id,
          startContent: <Icon icon={candidate.icon} size="sm" color={candidate.id === page.id ? 'primary' : 'secondary'} />,
          endContent:
            candidate.age >= LIFE ? (
              <svg viewBox="0 0 16 16" role="img" aria-label="Needs a check" {...stylex.props(s.tiredDot)}>
                <circle cx="8" cy="8" r="5.5" fill="none" stroke="var(--tired)" strokeWidth="2.4" />
              </svg>
            ) : undefined,
          onClick: () => open(candidate.id),
        })),
      };
    })
    .filter(item => item.children.length > 0);

  const tree = (
    <div {...stylex.props(s.tree, isNarrow && s.treeInDrawer)}>
      <TextInput label="Search pages" isLabelHidden placeholder="Search pages" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
      {items.length > 0 ? <TreeList key={needle} items={items} density="balanced" aria-label="Pages" /> : <EmptyState isCompact title="Nothing found" description="Try another word." />}
      <div {...stylex.props(s.treeFoot)}>
        {newTitle === null ? (
          <Button label="New page" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setNewTitle('')} />
        ) : (
          <div {...stylex.props(s.addRow)}>
            <div {...stylex.props(s.grow)}>
              <TextInput label="Page title" isLabelHidden hasAutoFocus placeholder={\`New page in \${shelf.title}\`} value={newTitle} onChange={setNewTitle} onEnter={create} onKeyDown={event => event.key === 'Escape' && setNewTitle(null)} width="100%" />
            </div>
            <Button label="Add" variant="primary" isDisabled={newTitle.trim() === ''} onClick={create} />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div ref={root} style={VARS} onScrollCapture={followScroll} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isNarrow ? 12 : 20}}>
            <div {...stylex.props(s.header)}>
              {isNarrow && <IconButton label="Pages" variant="ghost" icon={<Icon icon={MenuIcon} size="sm" />} onClick={() => setIsTreeOpen(true)} />}
              <FieldbookMark />
              <span {...stylex.props(s.brand)}>Fieldbook</span>
              <span {...stylex.props(s.spacer)} />
              {!isNarrow && (
                <span role="group" aria-label="Also reading" {...stylex.props(s.readers)}>
                  <Face id="sofia" size={28 as AvatarSize} />
                  <Face id="tom" size={28 as AvatarSize} />
                </span>
              )}
              {!hasContents && headings.length > 0 && (
                <DropdownMenu button={{label: 'On this page', isIconOnly: true, variant: 'ghost', icon: <Icon icon={ListIcon} size="sm" />}} hasChevron={false} alignment="end" items={headings.map(item => ({label: item.text, onClick: () => jump(item.id)}))} />
              )}
              <Button label={isEditing ? 'Done' : 'Edit'} variant={isEditing ? 'primary' : 'secondary'} icon={<Icon icon={isEditing ? CheckIcon : PencilIcon} size="sm" color="inherit" />} onClick={() => setIsEditing(!isEditing)} />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={288} padding={0} role="navigation" label="Pages">
              {tree}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main">
            <Article key={page.id} page={page} shelf={shelf.title} pages={pages} isEditing={isEditing} onOpen={open} onChange={change} />
          </LayoutContent>
        }
        end={
          hasContents ? (
            <LayoutPanel width={236} padding={0} role="complementary" label="On this page">
              <div {...stylex.props(s.contents)}>
                {headings.length > 0 && (
                  <nav aria-label="On this page">
                    <span {...stylex.props(s.strong)}>On this page</span>
                    <div {...stylex.props(s.tocList)}>
                      {headings.map(item => (
                        <button key={item.id} type="button" aria-current={item.id === active ? 'location' : undefined} onClick={() => jump(item.id)} {...stylex.props(s.toc, item.id === active && s.tocOn)}>
                          <span {...stylex.props(s.tocMark, item.id === active && s.tocMarkOn)} />
                          {item.text}
                        </button>
                      ))}
                    </div>
                  </nav>
                )}
                <div>
                  <span {...stylex.props(s.strong)}>Owner</span>
                  <div {...stylex.props(s.owner)}>
                    <Face id={page.owner} size={32} />
                    {page.owner === ME ? 'You' : PEOPLE[page.owner].name}
                  </div>
                </div>
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
      <Drawer isOpen={isTreeOpen && isNarrow} onOpenChange={setIsTreeOpen} side="start" width={320} label="Pages">
        <DrawerHeader title="Pages" onOpenChange={setIsTreeOpen} />
        {isNarrow && tree}
      </Drawer>
    </div>
  );
}
`;export{e as default};