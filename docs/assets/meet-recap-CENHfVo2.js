var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons Meet: the page you open after a meeting you half remember.
 *
 * Frame: 56px header | recap document | 560px recording column (player on top,
 * transcript scrolling under it).
 *
 * The script is the only fixture. Turn times come from word counts, and the
 * chapter lengths, the scrubber, the speaker lanes, everyone's share of the
 * talking, and every time stamp in the recap are worked out from those turns.
 *
 * Interaction contract:
 *   any time stamp        plays the line the claim came from
 *   scrubber              drag, or arrow keys for 5 seconds; hover names the chapter
 *   Space                 play or pause
 *   speaker lane          click a block to jump; click a name to read only them
 *   hover a line          turn it into an action item for whoever said it
 *   Copy                  the recap as plain text, with current check marks
 *
 * Responsive contract:
 *   >=1024px  recap | recording
 *   <1024px   player pinned on top, then a switch between recap and transcript
 *   <640px    lanes drop the minutes column; due dates move under the item
 *
 * Fixture policy: fixed script and dates, no clock, no network.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  CopyIcon,
  ListPlusIcon,
  LocateFixedIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  RotateCwIcon,
  SearchIcon,
  Share2Icon,
  XIcon,
} from 'lucide-react';

// ============= PORTRAITS =============

type HairStyle = 'short' | 'bun' | 'long' | 'curly';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  style: HairStyle;
  hasGlasses?: boolean;
  hasBeard?: boolean;
  wall: string;
}

const CURLS: Array<[number, number, number]> = [
  [146, 118, 24], [152, 88, 26], [176, 68, 27], [206, 60, 28], [236, 70, 26], [254, 94, 25], [260, 122, 20],
];

/** One person, drawn in a 400 by 400 box. \`mouth\` runs from closed to open. */
function Portrait({look, mouth = 0}: {look: Look; mouth?: number}) {
  const {skin, hair, shirt, style} = look;
  const drop = 201 + mouth * 20;
  return (
    <g>
      {style === 'long' && <path d="M124 160 C112 80 150 46 202 46 C258 46 290 84 277 166 C282 222 292 262 280 300 L122 300 C110 260 124 212 124 160Z" fill={hair} />}
      {style === 'bun' && <circle cx="204" cy="50" r="28" fill={hair} />}
      <path d="M22 400 C28 326 86 298 156 282 L244 282 C314 298 372 326 378 400Z" fill={shirt} />
      <path d="M156 282 C166 318 234 318 244 282 L236 274 L164 274Z" fill="#000000" opacity="0.18" />
      <path d="M168 210 L232 210 L236 280 C222 304 178 304 164 280Z" fill={skin} />
      <path d="M168 214 L232 214 L234 244 C214 260 186 260 167 244Z" fill="#000000" opacity="0.16" />
      <ellipse cx="139" cy="158" rx="11" ry="17" fill={skin} />
      <ellipse cx="261" cy="158" rx="11" ry="17" fill={skin} />
      <path d="M138 140 C138 92 164 72 200 72 C236 72 262 92 262 140 C262 198 236 236 200 236 C164 236 138 198 138 140Z" fill={skin} />
      <path d="M212 72 C242 76 262 96 262 140 C262 198 236 236 204 236 C238 206 246 160 236 116 C232 98 224 84 212 72Z" fill="#000000" opacity="0.08" />
      {look.hasBeard && <path d="M138 156 C138 206 164 243 200 243 C236 243 262 206 262 156 C256 180 246 188 232 184 C220 176 180 176 168 184 C154 188 144 180 138 156Z" fill={hair} opacity="0.92" />}
      {style === 'short' && <path d="M134 150 C122 82 156 50 206 52 C254 54 280 86 266 150 C262 124 254 112 242 104 C214 98 178 100 156 106 C144 116 138 130 134 150Z" fill={hair} />}
      {style === 'bun' && <path d="M135 146 C128 84 158 56 202 56 C248 56 274 86 265 146 C258 116 236 92 202 90 C166 92 142 116 135 146Z" fill={hair} />}
      {style === 'long' && <path d="M133 168 C126 98 156 62 186 62 C184 96 160 118 133 168Z M182 60 C236 52 272 92 267 170 C258 132 222 116 182 60Z" fill={hair} />}
      {style === 'curly' && CURLS.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={hair} />)}
      <g stroke={hair} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M160 134 Q172 126 185 132 M215 132 Q228 126 240 134" />
      </g>
      <ellipse cx="173" cy="152" rx="5" ry="6" fill="#1C1512" />
      <ellipse cx="227" cy="152" rx="5" ry="6" fill="#1C1512" />
      <path d="M200 156 C198 168 194 174 196 178 Q201 181 206 178" stroke="#000000" strokeOpacity="0.28" strokeWidth="3" fill="none" strokeLinecap="round" />
      {mouth > 0.12 ? (
        <path d={\`M181 199 Q200 203 219 199 Q200 \${drop + 8} 181 199Z\`} fill="#5B1F1C" />
      ) : (
        <path d="M181 199 Q200 211 219 199" stroke={look.hasBeard ? '#D79A85' : '#8A3B33'} strokeWidth="4" fill="none" strokeLinecap="round" />
      )}
      {look.hasGlasses && (
        <g stroke="#26201D" strokeWidth="4" fill="#FFFFFF" fillOpacity="0.1">
          <rect x="152" y="138" width="42" height="31" rx="12" />
          <rect x="206" y="138" width="42" height="31" rx="12" />
          <path d="M194 150 Q200 146 206 150 M152 150 L140 147 M248 150 L260 147" fill="none" />
        </g>
      )}
    </g>
  );
}

// ============= PEOPLE =============

type PersonId = 'priya' | 'marcus' | 'sofia' | 'jonah' | 'dana' | 'tom';

interface Person {
  name: string;
  /** CSS variable holding this person's colour. */
  ink: string;
  look: Look;
}

const PEOPLE: Record<PersonId, Person> = {
  priya: {name: 'Priya Raman', ink: 'var(--p-priya)', look: {skin: '#B98058', hair: '#231815', shirt: '#C2553D', style: 'long', wall: '#C9D9D2'}},
  marcus: {name: 'Marcus Webb', ink: 'var(--p-marcus)', look: {skin: '#9A6544', hair: '#1E1613', shirt: '#2D6F78', style: 'short', hasGlasses: true, hasBeard: true, wall: '#EBDCC4'}},
  sofia: {name: 'Sofia Ortiz', ink: 'var(--p-sofia)', look: {skin: '#E0AC85', hair: '#5A3420', shirt: '#E6B84C', style: 'bun', wall: '#C9D3E6'}},
  jonah: {name: 'Jonah Fields', ink: 'var(--p-jonah)', look: {skin: '#F0C6A4', hair: '#A65F2D', shirt: '#4B5B8C', style: 'curly', wall: '#E8D3CB'}},
  dana: {name: 'Dana Whitfield', ink: 'var(--p-dana)', look: {skin: '#EEC3A6', hair: '#C9A463', shirt: '#8A4A66', style: 'long', wall: '#D8E0D0'}},
  tom: {name: 'Tom Okafor', ink: 'var(--p-tom)', look: {skin: '#6E4530', hair: '#17110F', shirt: '#5E8A52', style: 'short', wall: '#E4DAEA'}},
};

const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
const ME: PersonId = 'marcus';
const ABSENT = ['Elena Vasquez', 'Grace Lin'];

// ============= RECORDING =============

type SlideId = 'checklist' | 'load' | 'beta' | 'date';

const CHAPTER_TITLES: Array<{title: string; slide: SlideId}> = [
  {title: 'Open items', slide: 'checklist'},
  {title: 'Load test', slide: 'load'},
  {title: 'Beta', slide: 'beta'},
  {title: 'Ship date', slide: 'date'},
];

/** Speaker, words, and a key when something on the page points at the line. */
type Line = [by: PersonId, text: string, key?: string];

const SCRIPT: Line[][] = [
  [
    ['priya', 'Morning. Three things today: open items, Monday’s load test, and whether August 4 still holds. Jonah, where is the checklist?'],
    ['jonah', 'We are at 41 of 45. The four left are the pricing page copy, the billing dry run, the accessibility audit, and the status page template.', 'checklist'],
    ['priya', 'Which of those worry you?'],
    ['jonah', 'Pricing copy and the dry run. The other two are a day of work each, and I can close the status page today.', 'status'],
    ['dana', 'Pricing copy is on me. I have two versions and I keep changing my mind. I would like to freeze it on July 28 and stop.'],
    ['marcus', 'The 28th works for engineering. Any later and translation lands in release week, and we said we would not do that again.'],
    ['priya', 'Then it freezes on July 28. Dana, that one is yours.', 'freeze'],
    ['tom', 'The billing dry run is booked for Friday morning. If it passes, that item is closed too.'],
    ['jonah', 'And the accessibility audit? Every new customer goes through that sign up flow.'],
    ['sofia', 'I can run it next week. I did the last two, so I know what to look for.'],
    ['priya', 'Thank you. Finish it by the 24th, please.', 'audit'],
  ],
  [
    ['priya', 'Marcus, the load test.'],
    ['marcus', 'Short version: we hold at 1.4 times the traffic we expect, and payments fall over after that. Pages stay fast. Even the slow ones load in about 300 milliseconds.', 'hold'],
    ['priya', 'What breaks?'],
    ['marcus', 'The queue that confirms payments. Above 1.4 times it backs up, and customers see a spinner for up to a minute.', 'queue'],
    ['tom', 'It runs on a single worker. I am splitting it into eight this week. On paper that takes us past two times.', 'split'],
    ['dana', 'What does a customer see while it is stuck? If they are paying, a minute is a long time.'],
    ['marcus', 'Just a spinner today. I would rather say the payment is processing and send a receipt by email.'],
    ['dana', 'I can write that message.', 'message'],
    ['priya', 'How sure are you about two times?'],
    ['tom', 'Eighty percent. The part I cannot test on paper is the card provider. They may slow us down before we slow ourselves down.'],
    ['marcus', 'So I will run the test again on Monday the 20th, at double traffic, against the provider’s real sandbox.', 'rerun'],
    ['priya', 'Good. And if it fails on Monday?'],
    ['marcus', 'Then we let people in by groups of ten thousand, so we never go above 1.4.', 'groups'],
    ['priya', 'I can live with that.'],
  ],
  [
    ['sofia', 'Beta feedback, quickly. We have 214 replies. The top complaint was slow imports, and it halved after last week’s fix. Now the top one is pricing. People cannot tell which plan they need.', 'pricing'],
    ['dana', 'That matches what I see. When we showed the comparison table in interviews, the confusion mostly went away.'],
    ['sofia', 'I would like to open the beta to 500 people on July 21, so the new pricing page gets a fair test before launch.'],
    ['jonah', 'Do we have that many waiting?'],
    ['sofia', 'Eleven hundred on the list.'],
    ['priya', 'Any objections? No? Go to 500 on the 21st.', 'beta'],
  ],
  [
    ['priya', 'So, August 4. Does anyone think we should move it?'],
    ['tom', 'I do not want to move it. I want to decide on Tuesday, after the second test.'],
    ['marcus', 'Agreed. If Monday passes, there is no reason to wait.'],
    ['dana', 'Press goes out under embargo on the 30th. After that, moving is expensive.'],
    ['priya', 'Then August 4 holds, and Tuesday the 21st is the last day we can change our minds.', 'ship'],
    ['jonah', 'I will put that on the launch page so nobody has to ask.', 'page'],
    ['priya', 'Great. Thanks everyone. You get ten minutes back.'],
  ],
];

interface Turn {
  id: number;
  by: PersonId;
  text: string;
  chapter: number;
  start: number;
  end: number;
}

const WORDS_PER_SECOND = 2.6;
const PAUSE = 0.7;

/** Lines become timed turns: long lines take longer, with a breath between. */
function layOut(): {turns: Turn[]; keys: Record<string, number>} {
  const turns: Turn[] = [];
  const keys: Record<string, number> = {};
  let at = 1.2;
  SCRIPT.forEach((lines, chapter) =>
    lines.forEach(([by, text, key]) => {
      const length = Math.max(1.4, text.split(' ').length / WORDS_PER_SECOND);
      if (key) keys[key] = turns.length;
      turns.push({id: turns.length, by, text, chapter, start: at, end: at + length});
      at += length + PAUSE;
    }),
  );
  return {turns, keys};
}

const {turns: TURNS, keys: KEYS} = layOut();
const DURATION = Math.ceil(TURNS[TURNS.length - 1].end + 0.6);

interface Chapter {
  title: string;
  slide: SlideId;
  start: number;
  end: number;
}

const CHAPTERS: Chapter[] = CHAPTER_TITLES.map((chapter, i) => {
  const next = TURNS.find(t => t.chapter === i + 1);
  const first = TURNS.find(t => t.chapter === i);
  return {...chapter, start: i === 0 ? 0 : (first?.start ?? 0), end: next?.start ?? DURATION};
});

const TALK: Array<{id: PersonId; seconds: number; share: number}> = (() => {
  const total = TURNS.reduce((sum, t) => sum + t.end - t.start, 0);
  return PERSON_IDS.map(id => {
    const seconds = TURNS.filter(t => t.by === id).reduce((sum, t) => sum + t.end - t.start, 0);
    return {id, seconds, share: seconds / total};
  }).sort((a, b) => b.seconds - a.seconds);
})();

function clock(seconds: number): string {
  const whole = Math.floor(seconds);
  return \`\${Math.floor(whole / 60)}:\${String(whole % 60).padStart(2, '0')}\`;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

// ============= RECAP =============

const SUMMARY: Array<{text: string; at?: string}> = [
  {text: 'The launch stays on August 4, and July 21 is the last day to change that.', at: 'ship'},
  {text: 'Payments are the one real risk. The site holds at 1.4 times expected traffic, then the payment queue backs up.', at: 'queue'},
  {text: 'Tom is fixing the queue this week, and Marcus tests it again on Monday at double traffic.', at: 'rerun'},
];

const DECISIONS: Array<{text: string; at: string}> = [
  {text: 'Ship on August 4', at: 'ship'},
  {text: 'Freeze pricing page copy on July 28', at: 'freeze'},
  {text: 'Open the beta to 500 people on July 21', at: 'beta'},
  {text: 'If Monday’s test fails, let people in by groups of 10,000', at: 'groups'},
];

interface Action {
  id: string;
  text: string;
  owner: PersonId;
  due: string | null;
  turn: number | null;
  isDone: boolean;
}

const ACTIONS: Action[] = [
  {id: 'a1', text: 'Close the status page template', owner: 'jonah', due: 'Today', turn: KEYS.status, isDone: true},
  {id: 'a2', text: 'Split the payment queue into eight workers', owner: 'tom', due: 'Jul 17', turn: KEYS.split, isDone: false},
  {id: 'a3', text: 'Run the load test again at double traffic', owner: 'marcus', due: 'Jul 20', turn: KEYS.rerun, isDone: false},
  {id: 'a4', text: 'Audit the sign up flow for accessibility', owner: 'sofia', due: 'Jul 24', turn: KEYS.audit, isDone: false},
  {id: 'a5', text: 'Settle the pricing page copy', owner: 'dana', due: 'Jul 28', turn: KEYS.freeze, isDone: false},
  {id: 'a6', text: 'Write the “payment is processing” message', owner: 'dana', due: null, turn: KEYS.message, isDone: false},
  {id: 'a7', text: 'Put the decision date on the launch page', owner: 'jonah', due: null, turn: KEYS.page, isDone: false},
];

function asPlainText(actions: Action[]): string {
  return [
    'Atlas launch check, July 16',
    '',
    ...SUMMARY.map(line => line.text),
    '',
    'Decisions',
    ...DECISIONS.map(d => \`- \${d.text}\`),
    '',
    'Action items',
    ...actions.map(a => \`- [\${a.isDone ? 'x' : ' '}] \${a.text} (\${PEOPLE[a.owner].name}\${a.due ? \`, \${a.due}\` : ''})\`),
  ].join('\\n');
}

// ============= STYLES =============

const VARS = {
  '--meet-ink': 'light-dark(#0B6B78, #6FD3DF)',
  '--meet-on': 'light-dark(#FFFFFF, #04252B)',
  '--meet-soft': 'light-dark(rgba(11, 107, 120, 0.1), rgba(111, 211, 223, 0.15))',
  '--meet-track': 'light-dark(#CBD5DB, #474C53)',
  '--meet-hit': 'light-dark(#FFE08A, #6B4F00)',
  '--p-priya': 'light-dark(#C2553D, #F08A70)',
  '--p-marcus': 'light-dark(#0B7583, #5CC5D2)',
  '--p-sofia': 'light-dark(#B47C08, #E9BC50)',
  '--p-jonah': 'light-dark(#4B5FA8, #93A6EE)',
  '--p-dana': 'light-dark(#A3406F, #E88BB4)',
  '--p-tom': 'light-dark(#4C7C3F, #8FC57E)',
} as CSSProperties;

const STACKED = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {
    height: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    lineHeight: '22px',
  },
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 28, height: 28, flexShrink: 0, color: 'var(--meet-ink)'},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  spacer: {flexGrow: 1},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  face: {display: 'block', borderRadius: '50%', overflow: 'hidden', flexShrink: 0},
  faceSize: (size: number) => ({width: size, height: size}),

  // ---- recap document ----
  doc: {maxWidth: 784, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingTop: {default: 40, [STACKED]: 24}, paddingBottom: 64, display: 'flex', flexDirection: 'column', gap: {default: 40, [PHONE]: 32}},
  title: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.25rem', [PHONE]: '1.75rem'}, lineHeight: 1.1, letterSpacing: '-0.022em'},
  meta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 8, marginTop: 12, color: 'var(--color-text-secondary)'},
  faces: {display: 'flex', paddingInlineStart: 6},
  stacked: {marginInlineStart: -6, borderRadius: '50%', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  summary: {marginBlock: 0, fontSize: {default: '1.1875rem', [PHONE]: '1.0625rem'}, lineHeight: 1.55, textWrap: 'pretty'},
  section: {display: 'flex', flexDirection: 'column'},
  sectionHead: {display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8},
  cite: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 22,
    paddingInline: 7,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--meet-soft)', [HOVER]: {default: 'var(--meet-soft)', ':hover': 'var(--meet-ink)'}},
    color: {default: 'var(--meet-ink)', [HOVER]: {default: 'var(--meet-ink)', ':hover': 'var(--meet-on)'}},
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '22px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    verticalAlign: '1px',
    flexShrink: 0,
  },
  citeOn: {backgroundColor: 'var(--meet-ink)', color: 'var(--meet-on)'},

  decision: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 44, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontWeight: 600, fontSize: '1rem', paddingBlock: 6},
  decisionMark: {display: 'block', width: 20, height: 20, color: 'var(--meet-ink)'},

  action: {
    display: 'grid',
    gridTemplateColumns: {default: '24px minmax(0, 1fr) 56px 148px auto', [PHONE]: '24px minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 12,
    minHeight: 44,
    paddingBlock: 4,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  actionDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', textDecorationColor: 'var(--color-text-secondary)'},
  due: {fontSize: '0.875rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [PHONE]: 'none'}, textAlign: 'end'},
  owner: {display: 'flex', alignItems: 'center', gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '2 / -1'}, marginInlineStart: {default: 0, [PHONE]: -8}, minWidth: 0},
  ownerName: {display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400},
  addRow: {display: 'flex', gap: 8, alignItems: 'center', paddingTop: 12},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- lanes ----
  lanes: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '116px minmax(0, 1fr) 88px', [PHONE]: '96px minmax(0, 1fr) 40px'}, columnGap: 12},
  laneHead: {position: 'relative', height: {default: 26, [PHONE]: 8}, gridColumn: 2, fontSize: {default: '0.8125rem', [PHONE]: 0}, color: 'var(--color-text-secondary)'},
  laneChapter: {position: 'absolute', top: 0, bottom: 0, paddingInlineStart: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  span: (left: string, width: string) => ({insetInlineStart: left, width}),
  laneName: {gridColumn: 1, display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, marginInlineStart: -8, paddingInline: 8, minWidth: 0, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  laneNameOn: {backgroundColor: 'var(--meet-soft)', fontWeight: 600},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  lane: {position: 'relative', height: 36},
  laneLine: {position: 'absolute', insetInline: 0, top: '50%', height: 1, backgroundColor: 'var(--color-border)'},
  laneBlock: {position: 'absolute', top: 9, height: 18, minWidth: 3, padding: 0, borderWidth: 0, borderRadius: 3, cursor: 'pointer', outline: RING, outlineOffset: 2, opacity: {default: 0.85, [HOVER]: {default: 0.85, ':hover': 1}}},
  laneDim: {opacity: 0.22},
  ink: (color: string) => ({backgroundColor: color}),
  laneShare: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, fontVariantNumeric: 'tabular-nums'},
  laneMinutes: {color: 'var(--color-text-secondary)', fontSize: '0.875rem', display: {default: 'inline', [PHONE]: 'none'}},
  laneHeadPosition: {position: 'relative', gridColumn: 2, height: 0},
  lanePlayhead: {position: 'absolute', bottom: 0, width: 2, marginInlineStart: -1, height: 216, backgroundColor: 'var(--color-text-primary)', borderRadius: 1, pointerEvents: 'none'},

  // ---- recording column ----
  recording: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-surface)'},
  player: {flexShrink: 0, padding: {default: 16, [STACKED]: 0}, paddingBottom: 0},
  screen: {position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: {default: 16, [STACKED]: 0}, overflow: 'hidden', backgroundColor: '#FAF6EC', borderWidth: 0, padding: 0, display: 'block', cursor: 'pointer', outline: RING, outlineOffset: 2},
  screenStacked: {maxWidth: 560, marginInline: 'auto'},
  slide: {display: 'block', width: '100%', height: '100%'},
  speaker: {position: 'absolute', insetInlineEnd: '2.4%', bottom: '4%', width: '25%', aspectRatio: '1', borderRadius: 14, overflow: 'hidden', boxShadow: '0 6px 20px rgba(20, 26, 30, 0.32)'},
  speakerName: {position: 'absolute', insetInlineStart: 8, bottom: 5, color: '#FFFFFF', fontWeight: 600, fontSize: '0.8125rem', lineHeight: '18px', textShadow: '0 1px 5px rgba(0, 0, 0, 0.85)'},
  bigPlay: {position: 'absolute', insetInlineStart: '50%', top: '50%', width: 64, height: 64, marginInlineStart: -32, marginTop: -32, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'rgba(18, 24, 27, 0.78)', color: '#FFFFFF'},

  scrub: {position: 'relative', height: 28, display: 'flex', alignItems: 'center', gap: 3, marginTop: 8, marginInline: {default: 0, [STACKED]: 16}, cursor: 'pointer', touchAction: 'none', outline: RING, outlineOffset: 2, borderRadius: 6},
  scrubPart: {position: 'relative', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--meet-track)', flexBasis: 0},
  scrubPartOn: {height: 9, borderRadius: 4.5},
  weight: (seconds: number) => ({flexGrow: seconds}),
  scrubFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: '100%', backgroundColor: 'var(--meet-ink)', transformOrigin: 'left center'},
  scale: (value: number) => ({transform: \`scaleX(\${value})\`}),
  thumb: {position: 'absolute', top: 6, width: 16, height: 16, marginInlineStart: -8, borderRadius: '50%', backgroundColor: 'var(--meet-ink)', boxShadow: '0 0 0 3px var(--color-background-surface)', pointerEvents: 'none'},
  at: (left: string) => ({insetInlineStart: left}),
  peek: {position: 'absolute', bottom: 28, transform: 'translateX(-50%)', paddingInline: 10, paddingBlock: 4, borderRadius: 8, backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '0.8125rem', lineHeight: '18px', fontWeight: 500, whiteSpace: 'nowrap', pointerEvents: 'none', fontVariantNumeric: 'tabular-nums', zIndex: 2},

  transport: {display: 'flex', alignItems: 'center', gap: 2, paddingInline: {default: 0, [STACKED]: 10}, paddingBottom: 10, marginInlineStart: {default: -6, [STACKED]: 0}},
  now: {flexGrow: 1, minWidth: 0, paddingInlineStart: 8, display: 'flex', gap: 10, fontSize: '0.875rem'},

  tools: {display: 'flex', alignItems: 'center', gap: 10, paddingInline: 16, paddingBlock: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  only: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, paddingInlineStart: 4, paddingInlineEnd: 10, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--meet-soft)', color: 'var(--meet-ink)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2, flexShrink: 0},
  count: {fontSize: '0.875rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', flexShrink: 0},

  transcriptBox: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column'},
  transcript: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8, paddingBottom: 48, position: 'relative'},
  transcriptFlow: {paddingInline: 8, paddingBottom: 48, position: 'relative'},
  chapterHead: {display: 'flex', alignItems: 'baseline', gap: 10, paddingInline: 8, paddingTop: 20, paddingBottom: 6, fontWeight: 600},
  turn: {'--reveal': {default: 0, ':hover': 1, '@media (hover: none)': 0.8}, position: 'relative', display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 12, paddingBlock: 8, paddingInline: 8, borderRadius: 'var(--radius-element)', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  turnOn: {backgroundColor: {default: 'var(--meet-soft)', [HOVER]: {default: 'var(--meet-soft)', ':hover': 'var(--meet-soft)'}}},
  turnHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 22, fontSize: '0.875rem'},
  turnTime: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', outline: RING, outlineOffset: 2, borderRadius: 4},
  turnTimeOn: {color: 'var(--meet-ink)', fontWeight: 600},
  turnText: {marginBlock: 0},
  turnAdd: {display: 'flex', marginInlineStart: 'auto', marginBlock: -4, opacity: {default: 'var(--reveal)', ':focus-within': 1}},
  hit: {backgroundColor: 'var(--meet-hit)', color: 'inherit', borderRadius: 3, paddingInline: 1, marginInline: -1},
  follow: {position: 'absolute', insetInline: 0, bottom: 14, display: 'flex', justifyContent: 'center', pointerEvents: 'none'},
  followButton: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, paddingInline: 14, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--meet-ink)', color: 'var(--meet-on)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 600, boxShadow: 'var(--shadow-med)', cursor: 'pointer', pointerEvents: 'auto', outline: RING, outlineOffset: 2},

  // ---- stacked layout ----
  stackedPage: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  switcher: {paddingInline: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', flexShrink: 0},
  stackedBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  stackedTranscript: {flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column'},

  // ---- share ----
  share: {padding: 24, display: 'flex', flexDirection: 'column', gap: 20},
  shareHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  shareList: {display: 'flex', flexDirection: 'column', gap: 4},
  shareRow: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 40},
  shareFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function MeetMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="2" y="7" width="19" height="18" rx="6" fill="currentColor" />
      <path d="M22.5 14.2 L28 10.2 C28.9 9.6 30 10.2 30 11.3 L30 20.7 C30 21.8 28.9 22.4 28 21.8 L22.5 17.8Z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

function Face({id, size}: {id: PersonId; size: number}) {
  const {look} = PEOPLE[id];
  return (
    <svg viewBox="70 26 260 260" aria-hidden="true" {...stylex.props(s.face, s.faceSize(size))}>
      <rect x="70" y="26" width="260" height="260" fill={look.wall} />
      <Portrait look={look} />
    </svg>
  );
}

const SLIDE_TITLES: Record<SlideId, string> = {
  checklist: '41 of 45 done',
  load: 'Payments fail above 1.4×',
  beta: '214 beta replies',
  date: 'August 4',
};

const OPEN_ITEMS = ['Pricing page copy', 'Billing dry run', 'Accessibility audit', 'Status page template'];
const THEMES: Array<[string, number]> = [['Which plan do I need', 61], ['Slow imports', 34], ['More templates', 28], ['Team invites', 17]];
const DATES: Array<[day: string, label: string]> = [['Jul 20', 'Second load test'], ['Jul 21', 'Last day to move'], ['Jul 28', 'Copy freezes'], ['Jul 30', 'Press goes out'], ['Aug 4', 'Launch']];

/** What was on screen. Recorded footage, so its colours do not follow the theme. */
function SlideArt({slide}: {slide: SlideId}) {
  const ink = '#1D2326';
  const soft = '#6E6A60';
  return (
    <svg viewBox="0 0 1120 630" aria-hidden="true" fontFamily="var(--font-family-heading)" {...stylex.props(s.slide)}>
      <rect width="1120" height="630" fill="#FAF6EC" />
      <text x="64" y="112" fontSize="54" fontWeight="700" fill={ink} letterSpacing="-1">
        {SLIDE_TITLES[slide]}
      </text>
      {slide === 'checklist' && (
        <g>
          {Array.from({length: 45}, (_, i) => (
            <rect key={i} x={64 + (i % 15) * 66} y={158 + Math.floor(i / 15) * 44} width="56" height="32" rx="6" fill={i < 41 ? '#2D7F72' : 'none'} stroke={i < 41 ? 'none' : '#C2553D'} strokeWidth="4" />
          ))}
          {OPEN_ITEMS.map((item, i) => (
            <g key={item}>
              <rect x="66" y={330 + i * 62} width="26" height="26" rx="6" fill="none" stroke="#C2553D" strokeWidth="4" />
              <text x="116" y={354 + i * 62} fontSize="30" fill={ink}>
                {item}
              </text>
            </g>
          ))}
        </g>
      )}
      {slide === 'load' && (
        <g>
          <path d="M64 540 H790 M64 380 H790 M64 220 H790" stroke="#DDD5C3" strokeWidth="2" />
          <rect x="558" y="160" width="232" height="380" fill="#F3D5CB" opacity="0.6" />
          <path d="M64 508 C240 502 420 494 520 480 C580 470 620 420 660 330 C690 262 730 210 790 178" fill="none" stroke="#C2553D" strokeWidth="8" strokeLinecap="round" />
          <path d="M64 520 C300 516 560 510 790 500" fill="none" stroke="#2D7F72" strokeWidth="8" strokeLinecap="round" />
          <path d="M558 160 V540" stroke={ink} strokeWidth="3" strokeDasharray="10 9" />
          <g fontSize="26" fill={soft}>
            <text x="64" y="580">0</text>
            <text x="400" y="580">1×</text>
            <text x="532" y="580" fill={ink} fontWeight="700">1.4×</text>
            <text x="760" y="580">2×</text>
          </g>
          <text x="814" y="190" fontSize="28" fontWeight="600" fill="#B0452E">Payments</text>
          <text x="700" y="482" fontSize="28" fontWeight="600" fill="#2D7F72">Pages</text>
        </g>
      )}
      {slide === 'beta' &&
        THEMES.map(([label, count], i) => (
          <g key={label}>
            <text x="64" y={196 + i * 104} fontSize="28" fill={ink}>
              {label}
            </text>
            <rect x="64" y={212 + i * 104} width={count * 10.4} height="34" rx="6" fill={i === 0 ? '#D08A1C' : '#D9CDB2'} />
            <text x={80 + count * 10.4} y={238 + i * 104} fontSize="26" fontWeight="700" fill={ink}>
              {count}
            </text>
          </g>
        ))}
      {slide === 'date' &&
        DATES.map(([day, label], i) => (
          <g key={day}>
            {i < DATES.length - 1 && <path d={\`M82 \${200 + i * 80} V\${264 + i * 80}\`} stroke="#D3C9B2" strokeWidth="4" />}
            <circle cx="82" cy={188 + i * 80} r={i === 4 ? 17 : 11} fill={i === 4 ? '#0B7583' : '#B9AE95'} />
            <text x="130" y={198 + i * 80} fontSize="30" fontWeight="700" fill={ink}>
              {day}
            </text>
            <text x="262" y={198 + i * 80} fontSize="30" fill={i === 4 ? ink : soft} fontWeight={i === 4 ? 700 : 400}>
              {label}
            </text>
          </g>
        ))}
    </svg>
  );
}

function Cite({turn, activeId, onPlay}: {turn: number; activeId: number; onPlay: (seconds: number) => void}) {
  const start = TURNS[turn].start;
  return (
    <button type="button" aria-label={\`Play from \${clock(start)}\`} onClick={() => onPlay(start)} {...stylex.props(s.cite, activeId === turn && s.citeOn)}>
      {clock(start)}
    </button>
  );
}

function percent(seconds: number): string {
  return \`\${(seconds / DURATION) * 100}%\`;
}

function marked(text: string, query: string): ReactNode {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return text;
  const parts: ReactNode[] = [];
  const haystack = text.toLowerCase();
  let from = 0;
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} {...stylex.props(s.hit)}>
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    from = at + needle.length;
    at = haystack.indexOf(needle, from);
  }
  parts.push(text.slice(from));
  return parts;
}

/** Chapters as separate bars. The gaps are drawn, so positions use the box. */
function Scrubber({pos, onSeek}: {pos: number; onSeek: (seconds: number) => void}) {
  const [hover, setHover] = useState<number | null>(null);
  const isDragging = useRef(false);

  const timeAt = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return clamp((event.clientX - box.left) / box.width, 0, 1) * DURATION;
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const steps: Record<string, number> = {ArrowLeft: pos - 5, ArrowRight: pos + 5, Home: 0, End: DURATION - 1};
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSeek(next);
  };
  const hoverChapter = hover === null ? null : CHAPTERS.find(c => hover < c.end);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Position"
      aria-valuemin={0}
      aria-valuemax={DURATION}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={\`\${clock(pos)} of \${clock(DURATION)}\`}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        isDragging.current = true;
        onSeek(timeAt(event));
      }}
      onPointerMove={event => {
        const time = timeAt(event);
        setHover(time);
        if (isDragging.current) onSeek(time);
      }}
      onPointerUp={() => {
        isDragging.current = false;
      }}
      onPointerLeave={() => setHover(null)}
      {...stylex.props(s.scrub)}>
      {CHAPTERS.map(chapter => (
        <div key={chapter.title} {...stylex.props(s.scrubPart, hoverChapter?.title === chapter.title && s.scrubPartOn, s.weight(chapter.end - chapter.start))}>
          <div {...stylex.props(s.scrubFill, s.scale(clamp((pos - chapter.start) / (chapter.end - chapter.start), 0, 1)))} />
        </div>
      ))}
      <span {...stylex.props(s.thumb, s.at(percent(pos)))} />
      {hover !== null && hoverChapter && (
        <span {...stylex.props(s.peek, s.at(\`\${clamp((hover / DURATION) * 100, 14, 86)}%\`))}>
          {hoverChapter.title}, {clock(hover)}
        </span>
      )}
    </div>
  );
}

interface LanesProps {
  pos: number;
  only: PersonId | null;
  onOnly: (id: PersonId | null) => void;
  onPlay: (seconds: number) => void;
}

/** Who spoke when. One lane per person on the same time axis as the scrubber. */
function SpeakerLanes({pos, only, onOnly, onPlay}: LanesProps) {
  return (
    <div {...stylex.props(s.lanes)}>
      <div aria-hidden="true" {...stylex.props(s.laneHead)}>
        {CHAPTERS.map(chapter => (
          <span key={chapter.title} {...stylex.props(s.laneChapter, s.span(percent(chapter.start), percent(chapter.end - chapter.start)))}>
            {chapter.title}
          </span>
        ))}
      </div>
      {TALK.map(({id, seconds, share}) => (
        <Lane key={id} id={id} seconds={seconds} share={share} only={only} onOnly={onOnly} onPlay={onPlay} />
      ))}
      <div aria-hidden="true" {...stylex.props(s.laneHeadPosition)}>
        <span {...stylex.props(s.lanePlayhead, s.at(percent(pos)))} />
      </div>
    </div>
  );
}

function Lane({id, seconds, share, only, onOnly, onPlay}: {id: PersonId; seconds: number; share: number; only: PersonId | null; onOnly: (id: PersonId | null) => void; onPlay: (seconds: number) => void}) {
  const person = PEOPLE[id];
  const isOnly = only === id;
  const isDimmed = only !== null && !isOnly;
  return (
    <>
      <button type="button" aria-pressed={isOnly} onClick={() => onOnly(isOnly ? null : id)} {...stylex.props(s.laneName, isOnly && s.laneNameOn)}>
        <Face id={id} size={24} />
        <span {...stylex.props(s.clip)}>{id === ME ? 'You' : person.name.split(' ')[0]}</span>
      </button>
      <div {...stylex.props(s.lane)}>
        <span {...stylex.props(s.laneLine)} />
        {TURNS.filter(t => t.by === id).map(turn => (
          <button
            key={turn.id}
            type="button"
            tabIndex={-1}
            aria-label={\`\${person.name} at \${clock(turn.start)}\`}
            title={\`\${clock(turn.start)}  \${turn.text}\`}
            onClick={() => onPlay(turn.start)}
            {...stylex.props(s.laneBlock, isDimmed && s.laneDim, s.ink(person.ink), s.span(percent(turn.start), percent(turn.end - turn.start)))}
          />
        ))}
      </div>
      <span {...stylex.props(s.laneShare)}>
        <span {...stylex.props(s.laneMinutes)}>{clock(seconds)}</span>
        <span {...stylex.props(s.strong)}>{Math.round(share * 100)}%</span>
      </span>
    </>
  );
}

interface TranscriptProps {
  pos: number;
  activeId: number;
  isPlaying: boolean;
  only: PersonId | null;
  onOnly: (id: PersonId | null) => void;
  onPlay: (seconds: number) => void;
  onAdd: (turn: Turn) => void;
}

function Transcript({pos, activeId, isPlaying, only, onOnly, onPlay, onAdd}: TranscriptProps) {
  const [query, setQuery] = useState('');
  const [isFollowing, setIsFollowing] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => TURNS.filter(t => (only === null || t.by === only) && (needle.length < 2 || t.text.toLowerCase().includes(needle))),
    [only, needle],
  );
  const isFiltered = needle.length >= 2 || only !== null;

  useEffect(() => {
    const box = scroller.current;
    // Keep the line before in view, so an answer never loses its question.
    const row = box?.querySelector<HTMLElement>(\`[data-turn="\${Math.max(0, activeId - 1)}"]\`);
    if (!box || !row || !isFollowing || isFiltered) return;
    box.scrollTo({top: activeId < 2 ? 0 : row.offsetTop - 6, behavior: isPlaying ? 'smooth' : 'auto'});
  }, [activeId, isFollowing, isFiltered, isPlaying]);

  return (
    <>
      <div {...stylex.props(s.tools)}>
        <div {...stylex.props(s.grow)}>
          <TextInput label="Search the transcript" isLabelHidden placeholder="Search the transcript" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
        </div>
        {only !== null && (
          <button type="button" aria-label={\`Stop showing only \${PEOPLE[only].name}\`} onClick={() => onOnly(null)} {...stylex.props(s.only)}>
            <Face id={only} size={24} />
            {PEOPLE[only].name.split(' ')[0]}
            <Icon icon={XIcon} size="xsm" color="inherit" />
          </button>
        )}
        {isFiltered && (
          <span aria-live="polite" {...stylex.props(s.count)}>
            {shown.length} of {TURNS.length}
          </span>
        )}
      </div>
      <div {...stylex.props(s.transcriptBox)}>
        <div ref={scroller} tabIndex={0} role="region" aria-label="Transcript" onWheel={() => setIsFollowing(false)} onTouchMove={() => setIsFollowing(false)} {...stylex.props(s.transcript)}>
          {shown.length === 0 && (
            <EmptyState title="No one said that" description="Try a shorter word, or show everyone again." actions={<Button label="Clear" variant="secondary" onClick={() => { setQuery(''); onOnly(null); }} />} />
          )}
          {shown.map((turn, i) => {
            const isOn = turn.id === activeId;
            const isChapterStart = i === 0 || shown[i - 1].chapter !== turn.chapter;
            return (
              <div key={turn.id}>
                {isChapterStart && (
                  <div {...stylex.props(s.chapterHead)}>
                    {CHAPTERS[turn.chapter].title}
                    <span {...stylex.props(s.count)}>{clock(CHAPTERS[turn.chapter].end - CHAPTERS[turn.chapter].start)}</span>
                  </div>
                )}
                <div data-turn={turn.id} onClick={() => onPlay(turn.start)} {...stylex.props(s.turn, isOn && s.turnOn)}>
                  <Face id={turn.by} size={32} />
                  <div>
                    <div {...stylex.props(s.turnHead)}>
                      <span {...stylex.props(s.strong)}>{turn.by === ME ? 'You' : PEOPLE[turn.by].name}</span>
                      <button type="button" aria-label={\`Play from \${clock(turn.start)}\`} onClick={event => { event.stopPropagation(); onPlay(turn.start); }} {...stylex.props(s.turnTime, isOn && s.turnTimeOn)}>
                        {clock(isOn ? Math.max(pos, turn.start) : turn.start)}
                      </button>
                      <span onClick={event => event.stopPropagation()} {...stylex.props(s.turnAdd)}>
                        <IconButton label="Make an action item" tooltip="Make an action item" size="sm" variant="ghost" icon={<Icon icon={ListPlusIcon} size="sm" />} onClick={() => onAdd(turn)} />
                      </span>
                    </div>
                    <p {...stylex.props(s.turnText)}>{marked(turn.text, query)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {!isFollowing && !isFiltered && (
          <div {...stylex.props(s.follow)}>
            <button type="button" onClick={() => setIsFollowing(true)} {...stylex.props(s.followButton)}>
              <Icon icon={LocateFixedIcon} size="sm" color="inherit" />
              Back to {clock(pos)}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

const SHARE_PARTS = [
  {id: 'recap', label: 'Summary and decisions'},
  {id: 'actions', label: 'Action items'},
  {id: 'video', label: 'Recording and transcript'},
];

function ShareDialog({isOpen, onOpenChange, onSend}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void; onSend: (people: string[]) => void}) {
  const [people, setPeople] = useState<string[]>(ABSENT);
  const [parts, setParts] = useState<string[]>(['recap', 'actions', 'video']);
  const flip = (list: string[], value: string) => (list.includes(value) ? list.filter(x => x !== value) : [...list, value]);
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={440} padding={0} purpose="info" aria-label="Share this recap">
      <div {...stylex.props(s.share)}>
        <div {...stylex.props(s.shareHead)}>
          <Heading level={3} accessibilityLevel={2}>
            Share this recap
          </Heading>
          <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onOpenChange(false)} />
        </div>
        <div>
          <span {...stylex.props(s.strong)}>Invited, but not there</span>
          <div {...stylex.props(s.shareList)}>
            {ABSENT.map(name => (
              <div key={name} {...stylex.props(s.shareRow)}>
                <Avatar name={name} size={32} />
                <span {...stylex.props(s.grow)}>{name}</span>
                <CheckboxInput label={\`Send to \${name}\`} isLabelHidden value={people.includes(name)} onChange={() => setPeople(list => flip(list, name))} />
              </div>
            ))}
          </div>
        </div>
        <div>
          <span {...stylex.props(s.strong)}>What they get</span>
          <div {...stylex.props(s.shareList)} style={{paddingTop: 8, gap: 10}}>
            {SHARE_PARTS.map(part => (
              <CheckboxInput key={part.id} label={part.label} value={parts.includes(part.id)} onChange={() => setParts(list => flip(list, part.id))} />
            ))}
          </div>
        </div>
        <div {...stylex.props(s.shareFoot)}>
          <Button label="Cancel" variant="ghost" onClick={() => onOpenChange(false)} />
          <Button
            label={people.length === 0 ? 'Send' : \`Send to \${people.length}\`}
            variant="primary"
            isDisabled={people.length === 0 || parts.length === 0}
            onClick={() => {
              onSend(people);
              onOpenChange(false);
            }}
          />
        </div>
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

const SPEEDS = [1, 1.25, 1.5, 2];

function Recap() {
  const toast = useToast();
  const isStacked = useMediaQuery('(max-width: 1023px)');
  const [pos, setPos] = useState(() => TURNS[KEYS.queue].start + 2.4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [only, setOnly] = useState<PersonId | null>(null);
  const [actions, setActions] = useState(ACTIONS);
  const [draft, setDraft] = useState('');
  const [isMineOnly, setIsMineOnly] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [view, setView] = useState('recap');
  const nextId = useRef(ACTIONS.length + 1);

  const seek = useCallback((seconds: number) => setPos(clamp(seconds, 0, DURATION - 0.05)), []);
  const playFrom = useCallback(
    (seconds: number) => {
      seek(seconds + 0.01);
      setIsPlaying(true);
    },
    [seek],
  );
  const toggle = useCallback(() => {
    setPos(p => (p >= DURATION - 0.1 ? 0 : p));
    setIsPlaying(v => !v);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => setPos(p => Math.min(DURATION - 0.05, p + 0.1 * speed)), 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed]);

  useEffect(() => {
    if (isPlaying && pos >= DURATION - 0.06) setIsPlaying(false);
  }, [isPlaying, pos]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      if (event.key !== ' ' || el.closest('input, textarea, button, a, [role="menu"], dialog')) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const active = [...TURNS].reverse().find(t => t.start <= pos) ?? TURNS[0];
  const chapter = CHAPTERS.find(c => pos < c.end) ?? CHAPTERS[CHAPTERS.length - 1];
  const isSpeaking = pos < active.end;
  const mouth = isPlaying && isSpeaking ? 0.25 + 0.6 * Math.abs(Math.sin(pos * 8.3)) : 0;

  const openCount = actions.filter(a => !a.isDone).length;
  const mineCount = actions.filter(a => a.owner === ME).length;
  const visible = isMineOnly ? actions.filter(a => a.owner === ME) : actions;

  const add = (text: string, owner: PersonId, turn: number | null) => {
    const id = \`a\${nextId.current}\`;
    nextId.current += 1;
    setActions(list => [...list, {id, text, owner, due: null, turn, isDone: false}]);
    if (owner !== ME) setIsMineOnly(false);
  };
  const update = (id: string, change: Partial<Action>) => setActions(list => list.map(a => (a.id === id ? {...a, ...change} : a)));

  const addFromTurn = (turn: Turn) => {
    const sentence = turn.text.split(/(?<=[.?!])\\s/).sort((a, b) => b.length - a.length)[0].replace(/[.?!]$/, '');
    add(sentence, turn.by, turn.id);
    toast({body: \`Added for \${turn.by === ME ? 'you' : PEOPLE[turn.by].name.split(' ')[0]}\`});
  };
  const addDraft = () => {
    if (!draft.trim()) return;
    add(draft.trim(), ME, null);
    setDraft('');
  };
  const copy = () => {
    void navigator.clipboard?.writeText(asPlainText(actions)).catch(() => undefined);
    toast({body: 'Recap copied as text'});
  };

  const player = (
    <div {...stylex.props(s.player)}>
      <button type="button" aria-label={isPlaying ? 'Pause the recording' : 'Play the recording'} onClick={toggle} {...stylex.props(s.screen, isStacked && s.screenStacked)}>
        <SlideArt slide={chapter.slide} />
        <span {...stylex.props(s.speaker)}>
          <svg viewBox="40 20 320 320" aria-hidden="true" {...stylex.props(s.slide)}>
            <rect x="40" y="20" width="320" height="320" fill={PEOPLE[active.by].look.wall} />
            <Portrait look={PEOPLE[active.by].look} mouth={mouth} />
          </svg>
          <span {...stylex.props(s.speakerName)}>{PEOPLE[active.by].name.split(' ')[0]}</span>
        </span>
        {!isPlaying && (
          <span {...stylex.props(s.bigPlay)}>
            <Icon icon={PlayIcon} size="lg" color="inherit" fill="currentColor" />
          </span>
        )}
      </button>
      <Scrubber pos={pos} onSeek={seek} />
      <div {...stylex.props(s.transport)}>
        <IconButton label={isPlaying ? 'Pause' : 'Play'} variant="ghost" icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" fill="currentColor" />} onClick={toggle} />
        <IconButton label="Back 10 seconds" tooltip="Back 10 seconds" variant="ghost" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={() => seek(pos - 10)} />
        <IconButton label="Forward 10 seconds" tooltip="Forward 10 seconds" variant="ghost" icon={<Icon icon={RotateCwIcon} size="sm" />} onClick={() => seek(pos + 10)} />
        <span {...stylex.props(s.now, s.tabular)}>
          <span>
            {clock(pos)} <span {...stylex.props(s.secondary)}>/ {clock(DURATION)}</span>
          </span>
          <span {...stylex.props(s.clip, s.strong)}>{chapter.title}</span>
        </span>
        <DropdownMenu
          button={{label: \`Speed, \${speed} times\`, variant: 'ghost', size: 'sm', children: \`\${speed}×\`}}
          hasChevron={false}
          alignment="end"
          items={SPEEDS.map(value => ({
            label: value === 1 ? '1× normal' : \`\${value}×\`,
            endContent: value === speed ? <Icon icon={CheckIcon} size="sm" /> : undefined,
            onClick: () => setSpeed(value),
          }))}
        />
      </div>
    </div>
  );

  const transcript = <Transcript pos={pos} activeId={active.id} isPlaying={isPlaying} only={only} onOnly={setOnly} onPlay={playFrom} onAdd={addFromTurn} />;

  const recap = (
    <article {...stylex.props(s.doc)}>
      <header>
        <h1 {...stylex.props(s.title)}>Atlas launch check</h1>
        <div {...stylex.props(s.meta, s.tabular)}>
          <span {...stylex.props(s.faces)}>
            {PERSON_IDS.map(id => (
              <span key={id} title={PEOPLE[id].name} {...stylex.props(s.stacked)}>
                <Face id={id} size={28} />
              </span>
            ))}
          </span>
          <span>Thursday, July 16 at 10:30 AM</span>
          <span>{PERSON_IDS.length} of {PERSON_IDS.length + ABSENT.length} came</span>
        </div>
      </header>

      <p {...stylex.props(s.summary)}>
        {SUMMARY.map(line => (
          <span key={line.text}>
            {line.text} {line.at && <Cite turn={KEYS[line.at]} activeId={active.id} onPlay={playFrom} />}{' '}
          </span>
        ))}
      </p>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2}>Decisions</Heading>
        </div>
        {DECISIONS.map(decision => (
          <div key={decision.text} {...stylex.props(s.decision)}>
            <svg viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(s.decisionMark)}>
              <path d="M10 1.5 L18.5 10 L10 18.5 L1.5 10Z" fill="currentColor" />
              <path d="M6.4 10.2 L9 12.7 L13.6 7.6" fill="none" stroke="var(--meet-on)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{decision.text}</span>
            <Cite turn={KEYS[decision.at]} activeId={active.id} onPlay={playFrom} />
          </div>
        ))}
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2}>Action items</Heading>
          <span aria-live="polite" {...stylex.props(s.secondary, s.tabular)}>
            {openCount === 0 ? 'all done' : \`\${openCount} open\`}
          </span>
          <span {...stylex.props(s.spacer)} />
          <SegmentedControl label="Whose items" size="sm" value={isMineOnly ? 'mine' : 'all'} onChange={value => setIsMineOnly(value === 'mine')}>
            <SegmentedControlItem value="all" label="Everyone" />
            <SegmentedControlItem value="mine" label={\`Mine \${mineCount}\`} />
          </SegmentedControl>
        </div>
        {visible.map(action => (
          <div key={action.id} {...stylex.props(s.action)}>
            <CheckboxInput label={action.text} isLabelHidden value={action.isDone} onChange={checked => update(action.id, {isDone: checked})} />
            <span {...stylex.props(action.isDone && s.actionDone)}>{action.text}</span>
            <span {...stylex.props(s.due)}>{action.due}</span>
            <span {...stylex.props(s.owner)}>
              <DropdownMenu
                button={{
                  label: \`Owner: \${PEOPLE[action.owner].name}\`,
                  variant: 'ghost',
                  size: 'sm',
                  children: (
                    <span {...stylex.props(s.ownerName)}>
                      <Face id={action.owner} size={20} />
                      {action.owner === ME ? 'You' : PEOPLE[action.owner].name.split(' ')[0]}
                    </span>
                  ),
                }}
                hasChevron={false}
                items={PERSON_IDS.map(id => ({
                  label: PEOPLE[id].name,
                  icon: <Face id={id} size={20} />,
                  endContent: id === action.owner ? <Icon icon={CheckIcon} size="sm" /> : undefined,
                  onClick: () => update(action.id, {owner: id}),
                }))}
              />
            </span>
            {action.turn !== null ? <Cite turn={action.turn} activeId={active.id} onPlay={playFrom} /> : <span />}
          </div>
        ))}
        {visible.length === 0 && <EmptyState isCompact title="Nothing for you" description="Change an owner, or add one below." />}
        <div {...stylex.props(s.addRow)}>
          <div {...stylex.props(s.grow)}>
            <TextInput label="New action item" isLabelHidden placeholder="Add an action item for yourself" startIcon={PlusIcon} value={draft} onChange={setDraft} onEnter={addDraft} width="100%" />
          </div>
          {draft.trim() !== '' && <Button label="Add" variant="secondary" onClick={addDraft} />}
        </div>
      </section>

      <section {...stylex.props(s.section)}>
        <div {...stylex.props(s.sectionHead)}>
          <Heading level={2}>Who spoke</Heading>
        </div>
        <SpeakerLanes pos={pos} only={only} onOnly={id => { setOnly(id); if (id && isStacked) setView('transcript'); }} onPlay={playFrom} />
      </section>
    </article>
  );

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isStacked ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <MeetMark />
              <span {...stylex.props(s.brand)}>Commons Meet</span>
              <div {...stylex.props(s.spacer)} />
              {isStacked ? (
                <IconButton label="Copy the recap" variant="ghost" icon={<Icon icon={CopyIcon} size="sm" />} onClick={copy} />
              ) : (
                <Button label="Copy" variant="ghost" icon={<Icon icon={CopyIcon} size="sm" />} onClick={copy} />
              )}
              <Button label="Share" variant="primary" icon={<Icon icon={Share2Icon} size="sm" color="inherit" />} onClick={() => setIsSharing(true)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" isScrollable={!isStacked}>
            {isStacked ? (
              <div {...stylex.props(s.stackedPage)}>
                {player}
                <div {...stylex.props(s.switcher)}>
                  <SegmentedControl label="View" layout="fill" value={view} onChange={setView}>
                    <SegmentedControlItem value="recap" label="Recap" />
                    <SegmentedControlItem value="transcript" label="Transcript" />
                  </SegmentedControl>
                </div>
                {view === 'recap' ? <div {...stylex.props(s.stackedBody)}>{recap}</div> : <div {...stylex.props(s.stackedTranscript)}>{transcript}</div>}
              </div>
            ) : (
              recap
            )}
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={560} padding={0} isScrollable={false} role="complementary" label="Recording">
              <div {...stylex.props(s.recording)}>
                {player}
                {transcript}
              </div>
            </LayoutPanel>
          )
        }
      />
      <ShareDialog
        isOpen={isSharing}
        onOpenChange={setIsSharing}
        onSend={people => toast({body: \`Sent to \${people.join(' and ')}\`})}
      />
    </div>
  );
}

export default function MeetRecap() {
  return (
    <ToastViewport position="bottomStart">
      <Recap />
    </ToastViewport>
  );
}
`;export{e as default};