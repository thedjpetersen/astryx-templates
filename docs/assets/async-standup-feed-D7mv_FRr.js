var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Daybreak: a written standup for a team spread over five cities.
 *
 * Frame: 56px header | morning arc | main column (composer, check-ins) | 316px
 * side panel (the week as weather, who is still to post).
 *
 * The arc is the morning in your time zone, 4 AM to 1 PM. The sun sits at now,
 * and each person sits where they posted, or as an outline where they usually
 * do. Post yours and you join the arc, the count, and the week.
 *
 * Interaction contract:
 *   face on the arc     scrolls to that check-in
 *   composer            tick off yesterday's plan; what is left moves to today
 *   weather             how you feel, shown beside your name all week
 *   I can help          adds you to a blocker; Mark unblocked closes it
 *   Reply               adds to a check-in's thread
 *   Everyone / Blocked  filters the feed
 *   Remind              queues a reminder for that person's morning
 *
 * Responsive contract:
 *   >=1080px  main | side panel
 *   <1080px   side panel moves under the check-ins
 *   <720px    yesterday sits above today; arc labels hide
 *
 * Fixture policy: fixed to Wednesday, July 15, 2026, 9:41 AM. No clock.
 */

import {useRef, useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BellIcon, CheckIcon, HandHelpingIcon, PencilIcon} from 'lucide-react';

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

// ============= CHECK-INS =============

type Mood = 'sunny' | 'cloudy' | 'stormy';

const MOODS: Array<{id: Mood; label: string}> = [
  {id: 'sunny', label: 'Sunny'},
  {id: 'cloudy', label: 'Cloudy'},
  {id: 'stormy', label: 'Stormy'},
];

interface Task {
  text: string;
  isDone: boolean;
}

interface Reply {
  by: PersonId;
  text: string;
}

interface CheckIn {
  by: PersonId;
  /** Hours after midnight in New York. */
  hour: number;
  local: string;
  mood: Mood;
  yesterday: Task[];
  today: string[];
  blocker?: string;
  isCleared?: boolean;
  helpers: PersonId[];
  replies: Reply[];
}

const NOW = 9 + 41 / 60;

const CHECK_INS: CheckIn[] = [
  {
    by: 'priya', hour: 9.08, local: '9:05 AM', mood: 'cloudy',
    yesterday: [{text: 'Posted the project health update', isDone: true}, {text: 'Settled the beta size with Sofia', isDone: true}],
    today: ['Go through the invite list with Jonah at 2:00', 'Write to our contact at the card provider'],
    helpers: [], replies: [],
  },
  {
    by: 'jonah', hour: 8.42, local: '7:25 AM in Chicago', mood: 'cloudy',
    yesterday: [{text: 'Finished the status page template', isDone: true}, {text: 'Pick 500 people for the beta', isDone: false}],
    today: ['Finish the invite list, 180 names to go', 'Answer pricing questions while Dana is out'],
    helpers: [],
    replies: [{by: 'sofia', text: 'Please keep a few screen reader users on the list. I can send you names.'}],
  },
  {
    by: 'grace', hour: 7.67, local: '7:40 AM', mood: 'sunny',
    yesterday: [{text: 'Turned image loading on for everyone', isDone: true}, {text: 'Published the import help page', isDone: true}],
    today: ['Pair with Tom on the payment queue', 'Watch page load for a full day before I call it done'],
    helpers: [], replies: [],
  },
  {
    by: 'tom', hour: 5.17, local: '10:10 AM in London', mood: 'stormy',
    yesterday: [{text: 'Started payment worker six', isDone: true}, {text: 'Start workers seven and eight', isDone: false}],
    today: ['Pair with Grace on what we can do with six', 'Rehearse the billing dry run'],
    blocker: 'Our card provider caps us at six connections. I asked them to raise it, and support says two days. I need it by Friday.',
    helpers: ['priya'],
    replies: [{by: 'priya', text: 'I know someone on their team. I am writing to her this morning.'}, {by: 'tom', text: 'Thank you. The ticket is 48213.'}],
  },
  {
    by: 'sofia', hour: 4.08, local: '9:05 AM in Lisbon', mood: 'sunny',
    yesterday: [{text: 'Gave the sign up code field a label', isDone: true}, {text: 'Tried the settings page with a screen reader', isDone: true}],
    today: ['Draw the message people see when a payment is slow', 'Show the audit so far at 11:30'],
    helpers: [], replies: [],
  },
];

/** What you said you would do, on Tuesday. */
const MY_PLAN = ['Write the second load test plan', 'Book the provider’s sandbox for Monday', 'Review Grace’s image loading change'];

const WAITING: Array<{by: PersonId; hour: number; line: string}> = [{by: 'elena', hour: 12, line: '6:41 AM there'}];
const MY_USUAL_HOUR = 10.4;
const OUT: PersonId = 'dana';

/** Monday and Tuesday. A dash means the person was out. */
const WEEK: Record<PersonId, Array<Mood | null>> = {
  marcus: ['sunny', 'cloudy'],
  priya: ['sunny', 'cloudy'],
  sofia: ['cloudy', 'sunny'],
  jonah: ['sunny', 'sunny'],
  dana: [null, null],
  tom: ['cloudy', 'stormy'],
  elena: ['sunny', 'sunny'],
  grace: ['cloudy', 'sunny'],
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

// ============= ARC =============

const DAWN = 4;
const NOON = 13;
const HOURS: Array<[hour: number, label: string]> = [[4, '4 AM'], [6, '6 AM'], [8, '8 AM'], [10, '10 AM'], [12, 'Noon']];

/** Share of the way across, leaving room for a face at each edge. */
function arcX(hour: number): number {
  return 4 + ((hour - DAWN) / (NOON - DAWN)) * 92;
}

/** Height in percent. The sun climbs fast, then levels off toward midday. */
function arcY(hour: number): number {
  return 67 - 42 * Math.sin(((hour - DAWN) / (NOON - DAWN)) * (Math.PI / 2));
}

const ARC_PATH = Array.from({length: 37}, (_, i) => {
  const hour = DAWN + ((NOON - DAWN) * i) / 36;
  return \`\${i === 0 ? 'M' : 'L'}\${(arcX(hour) * 10).toFixed(1)} \${(arcY(hour) * 2).toFixed(1)}\`;
}).join(' ');

// ============= STYLES =============

const VARS = {
  '--day-ink': 'light-dark(#B4530A, #FFB866)',
  '--day-soft': 'light-dark(#FDEFDD, #352A1C)',
  '--sun': 'light-dark(#F9A826, #FFC04D)',
  '--sun-glow': 'light-dark(rgba(249, 168, 38, 0.28), rgba(255, 192, 77, 0.2))',
  '--sky-a': 'light-dark(#F6C9B4, #40222B)',
  '--sky-b': 'light-dark(#FCE8C6, #3B301D)',
  '--sky-c': 'light-dark(#CDE5F5, #17324A)',
  '--sky-text': 'light-dark(#3A2415, #F8EADB)',
  '--hill': 'light-dark(#E9B596, #2A1A1C)',
  '--arc': 'light-dark(#FFFFFF, #E9D9C4)',
  '--cloud': 'light-dark(#7F95A8, #A9BCCB)',
  '--rain': 'light-dark(#3F6FA8, #7FB0EA)',
  '--stop': 'light-dark(#B3261E, #FF9C92)',
  '--stop-soft': 'light-dark(#FCECEA, #40211F)',
  '--done': 'light-dark(#1B7F47, #74D39A)',
} as CSSProperties;

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const HOVER_FILL = {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', lineHeight: '22px'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, width: '100%'},
  mark: {display: 'block', width: 28, height: 28, flexShrink: 0},
  brand: {fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  spacer: {flexGrow: 1},
  spacerWide: {flexGrow: 1, display: {default: 'block', [NARROW]: 'none'}},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  text: {marginBlock: 0, fontSize: 'inherit', lineHeight: 'inherit', textWrap: 'pretty'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},

  // ---- sky ----
  sky: {position: 'relative', height: {default: 252, [NARROW]: 264}, overflow: 'hidden', color: 'var(--sky-text)', backgroundImage: 'linear-gradient(100deg, var(--sky-a) 0%, var(--sky-b) 42%, var(--sky-c) 100%)'},
  stage: {position: 'absolute', insetInline: 0, bottom: 0, top: {default: 0, [NARROW]: 60}},
  skyArt: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  skyText: {position: 'relative', paddingInline: {default: 40, [NARROW]: 16}, paddingTop: {default: 28, [NARROW]: 18}, pointerEvents: 'none'},
  title: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.5rem', [NARROW]: '1.75rem'}, lineHeight: 1.08, letterSpacing: '-0.025em'},
  skySub: {fontSize: '1.0625rem', lineHeight: '28px'},
  sun: {position: 'absolute', width: 64, height: 64, marginInlineStart: -32, marginTop: -32, borderRadius: '50%', backgroundColor: 'var(--sun)', boxShadow: '0 0 0 14px var(--sun-glow), 0 0 0 34px var(--sun-glow)'},
  sunSmall: {width: {default: 64, [NARROW]: 44}, height: {default: 64, [NARROW]: 44}, marginInlineStart: {default: -32, [NARROW]: -22}, marginTop: {default: -32, [NARROW]: -22}},
  spot: (left: string, top: string) => ({insetInlineStart: left, top}),
  stop: {position: 'absolute', display: 'grid', justifyItems: 'center', width: 96, marginInlineStart: -48, marginTop: {default: -18, [NARROW]: -12}, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '0.8125rem', lineHeight: '17px', cursor: 'pointer', outline: 'none', transitionProperty: 'left, top, inset-inline-start', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: 'var(--ease-standard)', pointerEvents: 'none'},
  stopFace: {display: 'block', borderRadius: '50%', lineHeight: 0, boxShadow: '0 0 0 3px var(--arc)', pointerEvents: 'auto', outline: RING},
  stopWaiting: {opacity: 0.6, boxShadow: 'none', outline: '2px dashed var(--sky-text)', outlineOffset: 2},
  stopLabel: {marginTop: 8, fontWeight: 600, display: {default: 'block', [NARROW]: 'none'}},
  hour: {position: 'absolute', bottom: 10, transform: 'translateX(-50%)', fontSize: '0.8125rem', lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},

  // ---- body ----
  body: {maxWidth: 940, marginInline: 'auto', paddingInline: {default: 40, [NARROW]: 16}, paddingBlock: {default: 28, [NARROW]: 24}, display: 'flex', flexDirection: 'column'},
  bar: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32, marginTop: 32, marginBottom: 4, flexWrap: 'wrap'},

  // ---- check-in ----
  entry: {display: 'grid', gridTemplateColumns: {default: '148px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 24, rowGap: 12, paddingBlock: 24, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', scrollMarginTop: 8},
  entryFirst: {borderTopWidth: 0},
  person: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row'}, alignItems: {default: 'flex-start', [NARROW]: 'center'}, columnGap: 12, rowGap: 6},
  personLines: {display: 'flex', flexDirection: 'column'},
  moodLine: {display: 'inline-flex', alignItems: 'center', gap: 6, marginInlineStart: {default: 0, [NARROW]: 'auto'}},
  weather: {display: 'block', flexShrink: 0},
  weatherSize: (size: number) => ({width: size, height: size}),
  main: {display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0},
  columns: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 16},
  columnHead: {fontWeight: 600, marginBottom: 6},
  list: {listStyle: 'none', marginBlock: 0, paddingInlineStart: 0, display: 'flex', flexDirection: 'column', gap: 8},
  task: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10, alignItems: 'start'},
  taskGlyph: {display: 'block', width: 18, height: 18, marginTop: 2},

  blocker: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 12, rowGap: 10, padding: 16, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--stop-soft)'},
  blockerCleared: {backgroundColor: 'var(--color-background-muted)'},
  knot: {display: 'block', width: 28, height: 28},
  blockerFoot: {gridColumn: 2, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  faces: {display: 'flex', gap: 4, alignItems: 'center', flexBasis: {default: 'auto', [NARROW]: '100%'}},

  thread: {display: 'flex', flexDirection: 'column', gap: 12},
  reply: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10},
  replyOpen: {alignSelf: 'flex-start', marginInlineStart: -10},
  replyBox: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center'},

  // ---- composer ----
  composer: {display: 'flex', flexDirection: 'column', gap: 20, padding: {default: 24, [NARROW]: 16}, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--day-soft)'},
  composerHead: {display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'},
  moods: {display: 'flex', gap: 4, marginInlineStart: {default: 'auto', [NARROW]: -8}},
  mood: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, paddingInlineStart: 8, paddingInlineEnd: 12, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: HOVER_FILL, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', cursor: 'pointer', outline: RING, outlineOffset: 2},
  moodOn: {backgroundColor: {default: 'var(--color-background-surface)', [HOVER]: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}}, fontWeight: 600, boxShadow: 'var(--shadow-low)'},
  checks: {display: 'flex', flexDirection: 'column', gap: 10},
  checkRow: {display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', columnGap: 10, alignItems: 'start', cursor: 'pointer'},
  moved: {marginBlock: 0, marginTop: 8, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  composerFoot: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center'},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: 36, paddingInline: 20, paddingBlock: 28},
  sideStacked: {paddingInline: 0, paddingTop: 36, paddingBottom: 0},
  week: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) repeat(5, 34px)', alignItems: 'center', rowGap: 2, marginTop: 8},
  weekHead: {textAlign: 'center', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', height: 28, lineHeight: '28px'},
  weekToday: {color: 'var(--color-text-primary)', fontWeight: 600},
  weekName: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 38, minWidth: 0},
  weekCell: {display: 'grid', placeItems: 'center', height: '100%'},
  weekCellToday: {backgroundColor: 'var(--day-soft)'},
  weekEdgeTop: {borderStartStartRadius: 10, borderStartEndRadius: 10},
  weekEdgeEnd: {borderEndStartRadius: 10, borderEndEndRadius: 10},
  pip: {width: 6, height: 6, borderRadius: '50%', backgroundColor: 'var(--color-border-emphasized)'},
  dash: {width: 12, height: 2, borderRadius: 1, backgroundColor: 'var(--color-text-secondary)'},
  waiting: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 52},
  sideList: {marginTop: 6},
});

// ============= DRAWINGS =============

function DaybreakMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M6 20A10 10 0 0 1 26 20Z" fill="var(--sun)" />
      <path d="M2 23.5H30M7 28H25" stroke="var(--day-ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 3V6.5M5 7.5L7.5 10M27 7.5L24.5 10" stroke="var(--sun)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function Weather({mood, size, label}: {mood: Mood; size: number; label?: string}) {
  return (
    <svg viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...stylex.props(s.weather, s.weatherSize(size))}>
      {mood === 'sunny' && (
        <g>
          <circle cx="12" cy="12" r="5.2" fill="var(--sun)" />
          <path d="M12 1.8V4.2M12 19.8V22.2M1.8 12H4.2M19.8 12H22.2M4.8 4.8L6.5 6.5M17.5 17.5L19.2 19.2M19.2 4.8L17.5 6.5M6.5 17.5L4.8 19.2" stroke="var(--sun)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {mood === 'cloudy' && (
        <g>
          <circle cx="15.5" cy="8" r="5" fill="var(--sun)" />
          <path d="M6.5 20A4.5 4.5 0 0 1 6.3 11A5.8 5.8 0 0 1 17.3 12A4 4 0 0 1 17.6 20Z" fill="var(--cloud)" />
        </g>
      )}
      {mood === 'stormy' && (
        <g>
          <path d="M6.5 15A4.5 4.5 0 0 1 6.3 6A5.8 5.8 0 0 1 17.3 7A4 4 0 0 1 17.6 15Z" fill="var(--cloud)" />
          <path d="M8 17.5L6.6 21.5M12.6 17.5L11.2 21.5M17.2 17.5L15.8 21.5" stroke="var(--rain)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** Finished, moved to today, or planned. */
function TaskGlyph({kind}: {kind: 'done' | 'moved' | 'plan'}) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" {...stylex.props(s.taskGlyph)}>
      {kind === 'done' && <path d="M3.5 9.5L7.3 13.2L14.5 5" fill="none" stroke="var(--done)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 'moved' && <path d="M3 9H14M10 4.8L14.2 9L10 13.2" fill="none" stroke="var(--day-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 'plan' && <circle cx="9" cy="9" r="5" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2" />}
    </svg>
  );
}

function Knot({isCleared}: {isCleared: boolean}) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.knot)}>
      <circle cx="14" cy="14" r="13" fill={isCleared ? 'var(--done)' : 'var(--stop)'} />
      {isCleared ? (
        <path d="M8.5 14.5L12.5 18.5L19.5 10.5" fill="none" stroke="var(--color-background-surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <rect x="7.5" y="12" width="13" height="4" rx="1.5" fill="var(--color-background-surface)" />
      )}
    </svg>
  );
}

// ============= SECTIONS =============

function MorningArc({checkIns, isNarrow, onPick}: {checkIns: CheckIn[]; isNarrow: boolean; onPick: (id: PersonId) => void}) {
  const face: AvatarSize = isNarrow ? 24 : 36;
  const hasMine = checkIns.some(item => item.by === ME);
  const total = checkIns.length + WAITING.length + (hasMine ? 0 : 1);
  const ghosts = [...WAITING, ...(hasMine ? [] : [{by: ME, hour: MY_USUAL_HOUR}])];
  return (
    <header {...stylex.props(s.sky)}>
      <div {...stylex.props(s.stage)}>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.skyArt)}>
        <path d="M0 158C120 128 260 176 420 158S760 138 1000 164V200H0Z" fill="var(--hill)" opacity="0.55" />
        <path d="M0 176C200 152 340 190 560 174S860 162 1000 178V200H0Z" fill="var(--hill)" />
        <path d={ARC_PATH} fill="none" stroke="var(--arc)" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      <span aria-hidden="true" {...stylex.props(s.sun, s.sunSmall, s.spot(\`\${arcX(NOW)}%\`, \`\${arcY(NOW)}%\`))} />
      {ghosts.map(({by, hour}) => (
        <span key={\`\${by}-ghost\`} {...stylex.props(s.stop, s.spot(\`\${arcX(hour)}%\`, \`\${arcY(hour)}%\`))}>
          <span title={\`\${who(by)}, not yet\`} {...stylex.props(s.stopFace, s.stopWaiting)}>
            <Face id={by} size={face} />
          </span>
          <span {...stylex.props(s.stopLabel)}>{who(by)}</span>
        </span>
      ))}
      {checkIns.map(({by, hour}) => (
        <button key={by} type="button" aria-label={\`Go to \${PEOPLE[by].name}’s check-in\`} onClick={() => onPick(by)} {...stylex.props(s.stop, s.spot(\`\${arcX(hour)}%\`, \`\${arcY(hour)}%\`))}>
          <span {...stylex.props(s.stopFace)}>
            <Face id={by} size={face} />
          </span>
          <span {...stylex.props(s.stopLabel)}>{who(by)}</span>
        </button>
      ))}
      {HOURS.map(([hour, label]) => (
        <span key={label} aria-hidden="true" {...stylex.props(s.hour, s.spot(\`\${arcX(hour)}%\`, 'auto'))}>
          {label}
        </span>
      ))}
      </div>
      <div {...stylex.props(s.skyText)}>
        <h1 {...stylex.props(s.title)}>Wednesday, July 15</h1>
        <span aria-live="polite" {...stylex.props(s.skySub)}>
          {checkIns.length} of {total} have posted
        </span>
      </div>
    </header>
  );
}

interface Draft {
  mood: Mood;
  done: boolean[];
  today: string;
  blocker: string;
}

const EMPTY_DRAFT: Draft = {mood: 'sunny', done: [true, false, true], today: '', blocker: ''};

function Composer({draft, onChange, onPost}: {draft: Draft; onChange: (draft: Draft) => void; onPost: () => void}) {
  const moving = MY_PLAN.filter((_, i) => !draft.done[i]);
  const canPost = draft.today.trim() !== '' || moving.length > 0;
  return (
    <section aria-label="Your check-in" {...stylex.props(s.composer)}>
      <div {...stylex.props(s.composerHead)}>
        <Face id={ME} size={36} />
        <Heading level={2}>Your check-in</Heading>
        <div role="group" aria-label="How is it going" {...stylex.props(s.moods)}>
          {MOODS.map(mood => (
            <button key={mood.id} type="button" aria-pressed={draft.mood === mood.id} onClick={() => onChange({...draft, mood: mood.id})} {...stylex.props(s.mood, draft.mood === mood.id && s.moodOn)}>
              <Weather mood={mood.id} size={22} />
              {mood.label}
            </button>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.columns)}>
        <div>
          <div {...stylex.props(s.columnHead)}>Yesterday you planned to</div>
          <div {...stylex.props(s.checks)}>
            {MY_PLAN.map((text, i) => (
              <label key={text} {...stylex.props(s.checkRow)}>
                <CheckboxInput label={text} isLabelHidden value={draft.done[i]} onChange={checked => onChange({...draft, done: draft.done.map((value, n) => (n === i ? checked : value))})} />
                <span>{text}</span>
              </label>
            ))}
          </div>
        </div>
        <div>
          <TextArea label="Today" placeholder="One thing per line" rows={3} value={draft.today} onChange={today => onChange({...draft, today})} width="100%" />
          {moving.length > 0 && (
            <p {...stylex.props(s.moved)}>
              {moving.length === 1 ? \`“\${moving[0]}” moves to today.\` : \`\${moving.length} unfinished things move to today.\`}
            </p>
          )}
        </div>
      </div>
      <div {...stylex.props(s.composerFoot)}>
        <TextInput label="Blocker" isLabelHidden placeholder="Is anything in your way?" value={draft.blocker} onChange={blocker => onChange({...draft, blocker})} width="100%" />
        <Button label="Post" variant="primary" isDisabled={!canPost} onClick={onPost} />
      </div>
    </section>
  );
}

function Entry({item, isFirst, onUpdate, onEdit}: {item: CheckIn; isFirst: boolean; onUpdate: (patch: Partial<CheckIn>) => void; onEdit?: () => void}) {
  const [isReplying, setIsReplying] = useState(false);
  const [text, setText] = useState('');
  const isHelping = item.helpers.includes(ME);
  const isCleared = item.isCleared === true;
  const mood = MOODS.find(option => option.id === item.mood);

  const send = () => {
    if (text.trim() === '') return;
    onUpdate({replies: [...item.replies, {by: ME, text: text.trim()}]});
    setText('');
    setIsReplying(false);
  };

  return (
    <article id={\`check-in-\${item.by}\`} {...stylex.props(s.entry, isFirst && s.entryFirst)}>
      <div {...stylex.props(s.person)}>
        <Face id={item.by} size={40} />
        <span {...stylex.props(s.personLines)}>
          <span {...stylex.props(s.strong)}>{item.by === ME ? 'You' : PEOPLE[item.by].name}</span>
          <span {...stylex.props(s.quiet, s.tabular)}>{item.local}</span>
        </span>
        <span {...stylex.props(s.moodLine)}>
          <Weather mood={item.mood} size={22} />
          {mood?.label}
        </span>
      </div>
      <div {...stylex.props(s.main)}>
        <div {...stylex.props(s.columns)}>
          <div>
            <div {...stylex.props(s.columnHead)}>Yesterday</div>
            <ul {...stylex.props(s.list)}>
              {item.yesterday.map(task => (
                <li key={task.text} {...stylex.props(s.task)}>
                  <TaskGlyph kind={task.isDone ? 'done' : 'moved'} />
                  <span>
                    {task.text}
                    {!task.isDone && <span {...stylex.props(s.quiet)}>, moved to today</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div {...stylex.props(s.columnHead)}>Today</div>
            <ul {...stylex.props(s.list)}>
              {item.today.map(task => (
                <li key={task} {...stylex.props(s.task)}>
                  <TaskGlyph kind="plan" />
                  <span>{task}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {item.blocker && (
          <div {...stylex.props(s.blocker, isCleared && s.blockerCleared)}>
            <Knot isCleared={isCleared} />
            <div>
              <span {...stylex.props(s.strong)}>{isCleared ? 'Unblocked' : 'Blocked'}</span>
              <p {...stylex.props(s.text)}>{item.blocker}</p>
            </div>
            <div {...stylex.props(s.blockerFoot)}>
              {item.helpers.length > 0 && (
                <span {...stylex.props(s.faces)}>
                  {item.helpers.map(id => (
                    <Face key={id} id={id} size={24} />
                  ))}
                  <span style={{paddingInlineStart: 4}}>
                    {item.helpers.map(who).join(' and ')} {item.helpers.length === 1 && !isHelping ? 'is' : 'are'} helping
                  </span>
                </span>
              )}
              <span {...stylex.props(s.spacerWide)} />
              {!isCleared && item.by !== ME && (
                <Button label={isHelping ? 'Step back' : 'I can help'} size="sm" variant="secondary" icon={isHelping ? undefined : <Icon icon={HandHelpingIcon} size="sm" />} onClick={() => onUpdate({helpers: isHelping ? item.helpers.filter(id => id !== ME) : [...item.helpers, ME]})} />
              )}
              <Button label={isCleared ? 'Still blocked' : 'Mark unblocked'} size="sm" variant="ghost" onClick={() => onUpdate({isCleared: !isCleared})} />
            </div>
          </div>
        )}
        {item.replies.length > 0 && (
          <div {...stylex.props(s.thread)}>
            {item.replies.map(reply => (
              <div key={reply.text} {...stylex.props(s.reply)}>
                <Face id={reply.by} size={24} />
                <span>
                  <span {...stylex.props(s.strong)}>{who(reply.by)}</span> {reply.text}
                </span>
              </div>
            ))}
          </div>
        )}
        {isReplying ? (
          <div {...stylex.props(s.replyBox)}>
            <Face id={ME} size={24} />
            <TextInput label={\`Reply to \${PEOPLE[item.by].first}\`} isLabelHidden hasAutoFocus placeholder={\`Reply to \${PEOPLE[item.by].first}\`} value={text} onChange={setText} onEnter={send} onKeyDown={event => event.key === 'Escape' && setIsReplying(false)} width="100%" />
            <Button label="Send" variant="secondary" isDisabled={text.trim() === ''} onClick={send} />
          </div>
        ) : onEdit ? (
          <div {...stylex.props(s.replyOpen)}>
            <Button label="Edit" size="sm" variant="ghost" icon={<Icon icon={PencilIcon} size="sm" />} onClick={onEdit} />
          </div>
        ) : (
          <div {...stylex.props(s.replyOpen)}>
            <Button label="Reply" size="sm" variant="ghost" onClick={() => setIsReplying(true)} />
          </div>
        )}
      </div>
    </article>
  );
}

function Side({checkIns, isStacked}: {checkIns: CheckIn[]; isStacked: boolean}) {
  const [reminded, setReminded] = useState<PersonId[]>([]);
  return (
    <div {...stylex.props(s.side, isStacked && s.sideStacked)}>
      <section>
        <Heading level={2}>This week</Heading>
        <div role="table" aria-label="Weather by person and day" {...stylex.props(s.week)}>
          <span />
          {WEEKDAYS.map((day, i) => (
            <span key={day} {...stylex.props(s.weekHead, i === 2 && s.weekToday, i === 2 && s.weekCellToday, i === 2 && s.weekEdgeTop)}>
              {day}
            </span>
          ))}
          {TEAM.map((id, row) => {
            const mine = checkIns.find(item => item.by === id);
            const days: Array<Mood | null> = [...WEEK[id], mine?.mood ?? null, null, null];
            return (
              <div key={id} role="row" style={{display: 'contents'}}>
                <span role="rowheader" {...stylex.props(s.weekName)}>
                  <Face id={id} size={24} />
                  <span {...stylex.props(s.clip)}>{who(id)}</span>
                </span>
                {days.map((mood, i) => (
                  <span key={WEEKDAYS[i]} role="cell" {...stylex.props(s.weekCell, i === 2 && s.weekCellToday, i === 2 && row === TEAM.length - 1 && s.weekEdgeEnd)}>
                    {mood ? <Weather mood={mood} size={22} label={\`\${WEEKDAYS[i]}, \${mood}\`} /> : <span {...stylex.props(id === OUT ? s.dash : s.pip)} />}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <Heading level={2}>Still to come</Heading>
        <div {...stylex.props(s.sideList)}>
          {WAITING.map(({by, line}) => {
            const isSet = reminded.includes(by);
            return (
              <div key={by} {...stylex.props(s.waiting)}>
                <Face id={by} size={32} />
                <span {...stylex.props(s.personLines)}>
                  <span>{PEOPLE[by].name}</span>
                  <span {...stylex.props(s.quiet, s.tabular)}>{isSet ? 'Reminder at 9 AM there' : line}</span>
                </span>
                <Button label={isSet ? 'Set' : 'Remind'} size="sm" variant={isSet ? 'ghost' : 'secondary'} icon={<Icon icon={isSet ? CheckIcon : BellIcon} size="sm" />} onClick={() => setReminded(list => (isSet ? list.filter(id => id !== by) : [...list, by]))} />
              </div>
            );
          })}
          <div {...stylex.props(s.waiting)}>
            <Face id={OUT} size={32} />
            <span {...stylex.props(s.personLines)}>
              <span>{PEOPLE[OUT].name}</span>
              <span {...stylex.props(s.quiet)}>Out until Monday</span>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function AsyncStandupFeed() {
  const isStacked = useMediaQuery('(max-width: 1079px)');
  const isNarrow = useMediaQuery('(max-width: 719px)');
  const feed = useRef<HTMLDivElement>(null);
  const [checkIns, setCheckIns] = useState(CHECK_INS);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [isEditing, setIsEditing] = useState(true);
  const [filter, setFilter] = useState('all');

  const blocked = checkIns.filter(item => item.blocker && !item.isCleared);
  const visible = filter === 'blocked' ? blocked : checkIns.filter(item => !(isEditing && item.by === ME));

  const update = (by: PersonId, patch: Partial<CheckIn>) => setCheckIns(list => list.map(item => (item.by === by ? {...item, ...patch} : item)));

  const post = () => {
    const written = draft.today.split('\\n').map(line => line.trim()).filter(Boolean);
    const moved = MY_PLAN.filter((_, i) => !draft.done[i]);
    const mine: CheckIn = {
      by: ME,
      hour: NOW,
      local: '9:41 AM',
      mood: draft.mood,
      yesterday: MY_PLAN.map((text, i) => ({text, isDone: draft.done[i]})),
      today: [...moved, ...written],
      blocker: draft.blocker.trim() || undefined,
      helpers: [],
      replies: [],
    };
    setCheckIns(list => [mine, ...list.filter(item => item.by !== ME)]);
    setIsEditing(false);
    setFilter('all');
  };

  const goTo = (id: PersonId) => {
    setFilter('all');
    window.requestAnimationFrame(() => {
      const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      feed.current?.querySelector(\`#check-in-\${id}\`)?.scrollIntoView({behavior: isCalm ? 'auto' : 'smooth', block: 'start'});
    });
  };

  const side = <Side checkIns={checkIns} isStacked={isStacked} />;

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={56} padding={0} style={{paddingInline: isNarrow ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <DaybreakMark />
              <span {...stylex.props(s.brand)}>Daybreak</span>
              <span {...stylex.props(s.spacer)} />
              <span {...stylex.props(s.quiet)}>Atlas team</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <MorningArc checkIns={checkIns} isNarrow={isNarrow} onPick={goTo} />
            <div ref={feed} {...stylex.props(s.body)}>
              {isEditing && <Composer draft={draft} onChange={setDraft} onPost={post} />}
              <div {...stylex.props(s.bar)}>
                <Heading level={2}>Check-ins</Heading>
                <span {...stylex.props(s.spacer)} />
                <SegmentedControl label="Show" size="sm" value={filter} onChange={setFilter}>
                  <SegmentedControlItem value="all" label="Everyone" />
                  <SegmentedControlItem value="blocked" label={\`Blocked \${blocked.length}\`} />
                </SegmentedControl>
              </div>
              {visible.map((item, i) => (
                <Entry key={item.by} item={item} isFirst={i === 0} onUpdate={patch => update(item.by, patch)} onEdit={item.by === ME ? () => setIsEditing(true) : undefined} />
              ))}
              {visible.length === 0 && <EmptyState isCompact title="Nobody is blocked" description="Everyone can get on with their day." />}
              {isStacked && side}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={316} padding={0} role="complementary" label="This week">
              {side}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};