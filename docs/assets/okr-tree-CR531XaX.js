var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * OKR Tree: how each key result adds up to the company's quarter.
 *
 * Frame: LayoutHeader (company, quarter, open or close all) | LayoutContent: a
 * tree read from left to right, company to objectives to key results, joined by
 * curved lines | Drawer end 440: one key result, its history and a check-in.
 *
 * Nothing but the key results is stored. Drag one and its objective's ring, the
 * company's ring and the tally move with it. Confidence is five dots; it colors
 * the key result, its line, and the worst of them colors the objective.
 *
 * Responsive contract:
 * - >1120px: the tree, on a fixed row grid so the lines land on their rows.
 * - <=1120px: the same tree as an indented list with elbow lines.
 * - <=640px: key results stack their slider under the title.
 *
 * Container policy: a card is one node of the tree. Nothing else has a box.
 *
 * Color policy: tokens, pine for the brand, and three inks for confidence.
 *
 * Fixture policy: two fixed quarters. "Today" is Jun 26, week 12 of 13.
 */

import {useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {XIcon} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'priya' | 'miguel' | 'aisha' | 'tom' | 'ines' | 'omar' | 'lena' | 'kofi';
type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

const PEOPLE: Record<PersonId, {name: string; src: string}> = {
  priya: {name: 'Priya Raman', src: portrait('#FFD9C7', '#B97B4F', '#1F1714', '#B4402F', 'long')},
  miguel: {name: 'Miguel Santos', src: portrait('#CFE6D8', '#D9A27A', '#2A1C14', '#17603F', 'short')},
  aisha: {name: 'Aisha Karim', src: portrait('#E4DAFB', '#A86B45', '#16110F', '#6B3FC4', 'bun')},
  tom: {name: 'Tom Brennan', src: portrait('#D6E4FF', '#F2CDB0', '#B5622B', '#2F55D4', 'short')},
  ines: {name: 'Ines Duarte', src: portrait('#FBE7B2', '#E6B48E', '#3B2417', '#A86A00', 'bob')},
  omar: {name: 'Omar Haddad', src: portrait('#D2EEF0', '#C08A62', '#1B1512', '#0F7480', 'curly')},
  lena: {name: 'Lena Fischer', src: portrait('#F9D6E4', '#F6D5BE', '#D9A94A', '#B0376C', 'long')},
  kofi: {name: 'Kofi Mensah', src: portrait('#E3E7D0', '#6F452C', '#120D0B', '#5B6B1E', 'short')},
};

interface CheckIn {
  date: string;
  value: number;
  confidence: number;
  note: string;
}

interface KeyResult {
  id: string;
  name: string;
  who: PersonId;
  from: number;
  to: number;
  now: number;
  step: number;
  /** Written around the number: "$", " min", "%". */
  before?: string;
  unit: string;
  /** One to five. */
  confidence: number;
  /** Newest first. */
  history: CheckIn[];
}

interface Objective {
  id: string;
  name: string;
  who: PersonId;
  results: KeyResult[];
}

interface Quarter {
  id: string;
  name: string;
  when: string;
  /** How much of the quarter is over, 0 to 1. */
  elapsed: number;
  isClosed: boolean;
  objectives: Objective[];
}

const QUARTERS: Quarter[] = [
  {
    id: 'q1',
    name: 'Q1',
    when: 'Closed March 31',
    elapsed: 1,
    isClosed: true,
    objectives: [
      {
        id: 'o11',
        name: 'Ship the new editor',
        who: 'lena',
        results: [
          {id: 'k111', name: 'Move every team to the new editor', who: 'lena', from: 0, to: 100, now: 100, step: 1, unit: '%', confidence: 5, history: [{date: 'Mar 31', value: 100, confidence: 5, note: 'The last four teams moved this week.'}, {date: 'Feb 27', value: 71, confidence: 4, note: 'Large teams go last.'}]},
          {id: 'k112', name: 'Open a document in under a second', who: 'tom', from: 2.4, to: 1, now: 1.1, step: 0.1, unit: ' s', confidence: 4, history: [{date: 'Mar 31', value: 1.1, confidence: 4, note: 'So close. Fonts are what is left.'}, {date: 'Feb 27', value: 1.6, confidence: 4, note: 'Loading images later helped most.'}]},
        ],
      },
      {
        id: 'o12',
        name: 'Win back customers who left',
        who: 'ines',
        results: [
          {id: 'k121', name: 'Bring back 60 accounts', who: 'ines', from: 0, to: 60, now: 24, step: 1, unit: '', confidence: 1, history: [{date: 'Mar 31', value: 24, confidence: 1, note: 'Email alone did not work. We should have called.'}, {date: 'Feb 27', value: 19, confidence: 2, note: 'Slow since the first week.'}]},
          {id: 'k122', name: 'Answer support tickets within 2 hours', who: 'kofi', from: 9, to: 2, now: 2.5, step: 0.5, unit: ' h', confidence: 4, history: [{date: 'Mar 31', value: 2.5, confidence: 4, note: 'Weekends still pull the average up.'}, {date: 'Feb 27', value: 4, confidence: 3, note: 'Two new people started.'}]},
        ],
      },
    ],
  },
  {
    id: 'q2',
    name: 'Q2',
    when: 'Week 12 of 13',
    elapsed: 12 / 13,
    isClosed: false,
    objectives: [
      {
        id: 'o1',
        name: 'Let customers set up on their own',
        who: 'priya',
        results: [
          {id: 'k11', name: 'Get new teams started in 3 minutes', who: 'miguel', from: 9, to: 3, now: 4.2, step: 0.1, unit: ' min', confidence: 4, history: [{date: 'Jun 19', value: 4.2, confidence: 4, note: 'Everyone has the new setup now.'}, {date: 'Jun 5', value: 5.1, confidence: 4, note: 'Templates removed two steps.'}, {date: 'May 22', value: 6.6, confidence: 3, note: 'We lost a week to single sign-on.'}]},
          {id: 'k12', name: 'Half of new teams invite a coworker', who: 'aisha', from: 34, to: 50, now: 43, step: 1, unit: '%', confidence: 3, history: [{date: 'Jun 19', value: 43, confidence: 3, note: 'Reminders did nothing. Trying a checklist next.'}, {date: 'Jun 5', value: 41, confidence: 3, note: 'The test needs one more week.'}, {date: 'May 22', value: 39, confidence: 4, note: 'Up since templates launched.'}]},
          {id: 'k13', name: 'Guided setup for our top 5 integrations', who: 'tom', from: 0, to: 5, now: 4, step: 1, unit: '', confidence: 5, history: [{date: 'Jun 19', value: 4, confidence: 5, note: 'Salesforce is out. Slack is in review.'}, {date: 'Jun 5', value: 3, confidence: 4, note: 'Jira and GitHub shipped together.'}, {date: 'May 22', value: 1, confidence: 3, note: 'The first one took longest.'}]},
        ],
      },
      {
        id: 'o2',
        name: 'Be steady enough for big companies',
        who: 'omar',
        results: [
          {id: 'k21', name: 'Stay up 99.99% of the time', who: 'omar', from: 99.9, to: 99.99, now: 99.97, step: 0.01, unit: '%', confidence: 4, history: [{date: 'Jun 19', value: 99.97, confidence: 4, note: 'No outage in five weeks.'}, {date: 'Jun 5', value: 99.96, confidence: 4, note: 'Failover worked when we tested it.'}, {date: 'May 22', value: 99.93, confidence: 3, note: 'One bad deploy cost us 40 minutes.'}]},
          {id: 'k22', name: 'Fix serious bugs within 12 hours', who: 'kofi', from: 48, to: 12, now: 31, step: 1, unit: ' h', confidence: 2, history: [{date: 'Jun 19', value: 31, confidence: 2, note: 'Two people are out. I do not think we get there.'}, {date: 'Jun 5', value: 30, confidence: 3, note: 'Triage every morning is helping.'}, {date: 'May 22', value: 37, confidence: 3, note: 'Better, not fast.'}]},
          {id: 'k23', name: 'Pass all 60 security checks', who: 'lena', from: 0, to: 60, now: 58, step: 1, unit: '', confidence: 5, history: [{date: 'Jun 19', value: 58, confidence: 5, note: 'The last two are paperwork.'}, {date: 'Jun 5', value: 51, confidence: 5, note: 'The auditor visits on June 29.'}, {date: 'May 22', value: 38, confidence: 4, note: 'Laptops are done.'}]},
        ],
      },
      {
        id: 'o3',
        name: 'Grow without a bigger sales team',
        who: 'ines',
        results: [
          {id: 'k31', name: 'Sell $200k a month without a call', who: 'ines', from: 120, to: 200, now: 138, step: 1, before: '$', unit: 'k', confidence: 1, history: [{date: 'Jun 19', value: 138, confidence: 1, note: 'Yearly plans slipped to July, and they were most of it.'}, {date: 'Jun 5', value: 135, confidence: 2, note: 'The price test hurt more than it helped.'}, {date: 'May 22', value: 129, confidence: 3, note: 'On pace if yearly plans ship.'}]},
          {id: 'k32', name: 'Turn 4.5% of free teams into customers', who: 'aisha', from: 3.1, to: 4.5, now: 3.9, step: 0.1, unit: '%', confidence: 3, history: [{date: 'Jun 19', value: 3.9, confidence: 3, note: 'The new limits page adds 0.3.'}, {date: 'Jun 5', value: 3.6, confidence: 3, note: 'Still waiting on the limits page.'}, {date: 'May 22', value: 3.4, confidence: 3, note: 'A slow start.'}]},
          {id: 'k33', name: 'Get 400 teams from referrals', who: 'miguel', from: 0, to: 400, now: 352, step: 1, unit: '', confidence: 5, history: [{date: 'Jun 19', value: 352, confidence: 5, note: 'About 30 a week. We will pass 400.'}, {date: 'Jun 5', value: 291, confidence: 5, note: 'The free month doubled it.'}, {date: 'May 22', value: 160, confidence: 4, note: 'Live for everyone since Monday.'}]},
        ],
      },
      {
        id: 'o4',
        name: 'Hire people who stay',
        who: 'kofi',
        results: [
          {id: 'k41', name: '8 in 10 people accept our offer', who: 'kofi', from: 62, to: 80, now: 77, step: 1, unit: '%', confidence: 4, history: [{date: 'Jun 19', value: 77, confidence: 4, note: 'Ten of the last thirteen said yes.'}, {date: 'Jun 5', value: 73, confidence: 4, note: 'We now make offers in two days.'}]},
          {id: 'k42', name: 'Lose no more than 2 people we want to keep', who: 'priya', from: 6, to: 2, now: 3, step: 1, unit: '', confidence: 3, history: [{date: 'Jun 19', value: 3, confidence: 3, note: 'One left for grad school.'}, {date: 'Jun 5', value: 2, confidence: 4, note: 'Quiet month.'}]},
        ],
      },
    ],
  },
];

type Mood = 'on' | 'risk' | 'off';

const MOODS: {id: Mood; name: string}[] = [
  {id: 'on', name: 'On track'},
  {id: 'risk', name: 'At risk'},
  {id: 'off', name: 'Off track'},
];

function moodOf(confidence: number): Mood {
  if (confidence >= 4) return 'on';
  return confidence === 3 ? 'risk' : 'off';
}
function shareOf(result: KeyResult): number {
  return Math.min(1, Math.max(0, (result.now - result.from) / (result.to - result.from)));
}
function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((total, value) => total + value, 0) / values.length;
}
function objectiveShare(objective: Objective): number {
  return average(objective.results.map(shareOf));
}
function worstMood(objective: Objective): Mood {
  return moodOf(Math.min(...objective.results.map(result => result.confidence)));
}
function write(result: KeyResult, value: number): string {
  const digits = result.step >= 1 ? 0 : result.step >= 0.1 ? 1 : 2;
  return \`\${result.before ?? ''}\${Number.isInteger(value) ? value : value.toFixed(digits)}\${result.unit}\`;
}
function percent(share: number): string {
  return \`\${Math.round(share * 100)}%\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#17603F, #6FD6A4)',
  '--color-text-accent': 'light-dark(#17603F, #7ADBAD)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2217)',
  '--color-background-body': 'light-dark(#F3F5F1, #101311)',
  '--color-background-surface': 'light-dark(#F3F5F1, #101311)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1E1B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #222723)',
  '--color-text-primary': 'light-dark(#18211C, #E9EDEA)',
  '--color-text-secondary': 'light-dark(#58645C, #A1ACA5)',
  '--color-border': 'light-dark(#DDE2DB, #2B312D)',
  '--ok-on': 'light-dark(#1F8455, #56CB94)',
  '--ok-risk': 'light-dark(#B87400, #F0B445)',
  '--ok-off': 'light-dark(#C7382F, #FF8377)',
  '--ok-track': 'light-dark(#E3E8E1, #313833)',
  '--ok-lift': 'light-dark(rgba(20, 40, 28, 0.08), rgba(0, 0, 0, 0.4))',
} as CSSProperties;

const INK: Record<Mood, string> = {on: 'var(--ok-on)', risk: 'var(--ok-risk)', off: 'var(--ok-off)'};

const LIST = '@media (max-width: 1120px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** The tree's grid. Lines are drawn from these numbers, so rows must keep to them. */
const COMPANY_W = 236;
const OBJECTIVE_W = 292;
const LINE_W = 72;
const RESULT_H = 62;
const RESULT_GAP = 10;
const OBJECTIVE_H = 116;
const GROUP_GAP = 26;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  body: {boxSizing: 'border-box', maxWidth: 1480, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: {default: 14, [PHONE]: 10}, paddingBlockEnd: 48},
  soft: {color: 'var(--color-text-secondary)'},

  // ---- tree ----
  tree: {position: 'relative'},
  lines: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, pointerEvents: 'none', overflow: 'visible'},
  place: (left: number, top: number, width: string, height: number) => ({left, top, width, height}),
  placed: {position: 'absolute', transitionProperty: 'top', transitionDuration: {default: '0.2s', [REDUCED]: '0s'}},
  card: {
    boxSizing: 'border-box',
    borderRadius: 14,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: '0 1px 2px var(--ok-lift)',
  },

  // ---- company ----
  company: {display: 'flex', flexDirection: {default: 'column', [LIST]: 'row'}, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: {default: 0, [LIST]: 24, [PHONE]: 18}, height: {default: '100%', [LIST]: 'auto'}, padding: 18},
  companyWords: {textAlign: {default: 'center', [LIST]: 'start'}, marginBlockStart: {default: 10, [LIST]: 0}},
  companyName: {fontSize: 17, lineHeight: '23px'},
  companyWhen: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  tally: {display: 'flex', flexDirection: 'column', gap: 2, width: {default: '100%', [LIST]: 200, [PHONE]: '100%'}, marginBlockStart: {default: 14, [LIST]: 0}, marginInlineStart: {default: 0, [LIST]: 'auto', [PHONE]: 0}},
  tallyRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    height: 34,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  tallyOn: {backgroundColor: {default: 'var(--ok-track)', ':hover': 'var(--ok-track)'}, fontWeight: 600},
  tallyCount: {marginInlineStart: 'auto'},
  ink: (color: string) => ({backgroundColor: color}),
  dotBase: {width: 10, height: 10, borderRadius: 5, flexShrink: 0},

  // ---- objective ----
  objective: {display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', alignItems: 'center', columnGap: 14, height: {default: '100%', [LIST]: 'auto'}, paddingBlock: 14, paddingInline: 16},
  objectiveName: {fontSize: 16, lineHeight: '21px', textWrap: 'balance'},
  objectiveWho: {display: 'flex', alignItems: 'center', gap: 7, marginBlockStart: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  fold: {
    display: 'grid',
    placeItems: 'center',
    height: 26,
    minWidth: 26,
    paddingInline: 6,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-body)',
    borderRadius: 13,
    color: 'var(--color-background-card)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontWeight: 700,
    lineHeight: '14px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  foldPlace: {position: 'absolute', insetInlineEnd: -14, insetBlockStart: 'calc(50% - 13px)'},

  // ---- key result ----
  result: {
    display: 'grid',
    gridTemplateColumns: {default: '28px minmax(0, 1fr) minmax(140px, 210px) 74px 92px', [PHONE]: '28px minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
    height: {default: '100%', [LIST]: 'auto'},
    minHeight: {default: 0, [LIST]: 62},
    paddingBlock: {default: 0, [PHONE]: 12},
    paddingInline: 14,
  },
  resultOpen: {
    display: 'block',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14.5,
    lineHeight: '20px',
    fontWeight: 550,
    textAlign: 'start',
    textWrap: 'pretty',
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    gridColumn: {default: 'auto', [PHONE]: '2 / -1'},
  },
  resultBar: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  resultValue: {fontSize: 14.5, lineHeight: '20px', fontWeight: 650, whiteSpace: 'nowrap', gridColumn: {default: 'auto', [PHONE]: '1 / 3'}},
  resultGoal: {fontSize: 12.5, lineHeight: '16px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', fontWeight: 400},

  // ---- slider ----
  slider: {position: 'relative', height: 28, cursor: 'grab', touchAction: 'pan-y', borderRadius: 8, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  sliderFixed: {cursor: 'default'},
  sliderTrack: {position: 'absolute', insetInline: 0, insetBlockStart: 11, height: 6, borderRadius: 3, backgroundColor: 'var(--ok-track)'},
  sliderFill: (width: string, color: string) => ({width, backgroundColor: color}),
  sliderFillBase: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 11, height: 6, borderRadius: 3},
  sliderThumb: (left: string, color: string) => ({left, borderColor: color}),
  sliderThumbBase: {position: 'absolute', insetBlockStart: 6, width: 16, height: 16, boxSizing: 'border-box', borderWidth: 4, borderStyle: 'solid', borderRadius: 8, backgroundColor: 'var(--color-background-card)', transform: 'translateX(-50%)'},
  sliderDue: (left: string) => ({left}),
  sliderDueBase: {position: 'absolute', insetBlockStart: 6, width: 2, height: 16, borderRadius: 1, backgroundColor: 'var(--color-text-primary)', opacity: 0.55},

  // ---- confidence ----
  dots: {display: 'flex', justifyContent: 'flex-end', gridColumn: {default: 'auto', [PHONE]: '3'}},
  dotButton: {
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  dotFixed: {cursor: 'default'},

  // ---- list form ----
  list: {margin: 0, padding: 0, listStyle: 'none', marginBlockStart: 14, display: 'flex', flexDirection: 'column', gap: 14},
  children: {margin: 0, padding: 0, paddingInlineStart: 34, listStyle: 'none'},
  child: {position: 'relative', paddingBlockStart: 10},
  elbow: (color: string) => ({borderColor: color}),
  elbowBase: {position: 'absolute', insetInlineStart: -16, insetBlockStart: 0, width: 16, height: 40, borderInlineStartWidth: 2, borderBlockEndWidth: 2, borderBlockStartWidth: 0, borderInlineEndWidth: 0, borderStyle: 'solid', borderEndStartRadius: 12, boxSizing: 'border-box'},
  spine: (color: string) => ({backgroundColor: color}),
  spineBase: {position: 'absolute', insetInlineStart: -16, insetBlockStart: 0, insetBlockEnd: 0, width: 2},
  objectiveList: {gridTemplateColumns: '56px minmax(0, 1fr) auto'},

  // ---- drawer ----
  drawer: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box', paddingBlockStart: 18, paddingBlockEnd: 28, paddingInline: 24, backgroundColor: 'var(--color-background-card)', fontVariantNumeric: 'tabular-nums'},
  drawerBar: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, marginInlineEnd: -8, fontSize: 14, lineHeight: '20px'},
  drawerWho: {marginInlineEnd: 'auto'},
  drawerName: {marginBlockStart: 10, fontSize: 22, lineHeight: '29px', letterSpacing: '-0.015em', textWrap: 'balance'},
  drawerNow: {display: 'flex', alignItems: 'baseline', gap: 10, marginBlockStart: 14, marginBlockEnd: 6},
  drawerValue: {fontSize: 34, lineHeight: '40px', fontWeight: 650, letterSpacing: '-0.03em'},
  drawerSub: {marginBlockStart: 28, marginBlockEnd: 8, fontSize: 15, lineHeight: '20px'},
  drawerRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, lineHeight: '20px', minHeight: 36},
  drawerSend: {display: 'flex', justifyContent: 'flex-end', marginBlockStart: 10},
  history: {margin: 0, padding: 0, listStyle: 'none'},
  past: {display: 'grid', gridTemplateColumns: '10px 58px minmax(0, 1fr)', columnGap: 12, alignItems: 'baseline', paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  pastNote: {margin: 0, marginBlockStart: 2, textWrap: 'pretty'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8 14h3c4 0 3-6 7-6h1M11 14h8M11 14c4 0 3 6 7 6h1" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="var(--color-on-accent)">
        <circle cx="7.5" cy="14" r="2.6" />
        <circle cx="20.5" cy="8" r="2" />
        <circle cx="20.5" cy="14" r="2" />
        <circle cx="20.5" cy="20" r="2" />
      </g>
    </svg>
  );
}

function Face({who, size = 28}: {who: PersonId; size?: 20 | 24 | 28}) {
  return <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={size === 28 ? 24 : size} />;
}

/** Progress as a ring. The notch marks where it should be by now. */
function Ring({share, ink, size, due}: {share: number; ink: string; size: number; due?: number}) {
  const width = size > 80 ? 11 : 6;
  const radius = (size - width) / 2;
  const around = Math.PI * 2 * radius;
  const mid = size / 2;
  const angle = (due ?? 0) * Math.PI * 2;
  const reach = (length: number) => \`\${(mid + length * Math.sin(angle)).toFixed(2)} \${(mid - length * Math.cos(angle)).toFixed(2)}\`;
  return (
    <svg width={size} height={size} viewBox={\`0 0 \${size} \${size}\`} role="img" aria-label={\`\${percent(share)} done\`} style={{display: 'block', flexShrink: 0, overflow: 'visible'}}>
      <circle cx={mid} cy={mid} r={radius} fill="none" stroke="var(--ok-track)" strokeWidth={width} />
      <circle cx={mid} cy={mid} r={radius} fill="none" stroke={ink} strokeWidth={width} strokeLinecap="round" strokeDasharray={\`\${(around * share).toFixed(1)} \${around.toFixed(1)}\`} transform={\`rotate(-90 \${mid} \${mid})\`} />
      {due !== undefined && due < 1 && <path d={\`M\${reach(radius - width / 2 - 2)}L\${reach(radius + width / 2 + 3)}\`} stroke="var(--color-text-primary)" strokeWidth="2" strokeLinecap="round" />}
      <text x={mid} y={mid} dy="0.36em" textAnchor="middle" fontSize={size > 80 ? 30 : 14} fontWeight="650" letterSpacing={size > 80 ? '-0.03em' : '0'} fill="var(--color-text-primary)">
        {percent(share)}
      </text>
    </svg>
  );
}

function ProgressSlider({result, due, isFixed, onChange}: {result: KeyResult; due: number; isFixed: boolean; onChange: (value: number) => void}) {
  const track = useRef<HTMLDivElement>(null);
  const share = shareOf(result);
  const ink = INK[moodOf(result.confidence)];
  const low = Math.min(result.from, result.to);
  const high = Math.max(result.from, result.to);
  const set = (value: number) => {
    const snapped = Math.round(value / result.step) * result.step;
    onChange(Number(Math.min(high, Math.max(low, snapped)).toFixed(2)));
  };
  const drag = (event: PointerEvent) => {
    const box = track.current?.getBoundingClientRect();
    if (!box) return;
    set(result.from + Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * (result.to - result.from));
  };
  // Right always means closer to the goal, even when the number goes down.
  const way = Math.sign(result.to - result.from) * result.step;
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={isFixed ? -1 : 0}
      aria-label={result.name}
      aria-disabled={isFixed}
      aria-valuemin={low}
      aria-valuemax={high}
      aria-valuenow={result.now}
      aria-valuetext={\`\${write(result, result.now)}, goal \${write(result, result.to)}\`}
      onPointerDown={event => {
        if (isFixed) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={event => {
        if (!isFixed && event.currentTarget.hasPointerCapture(event.pointerId)) drag(event);
      }}
      onKeyDown={event => {
        if (isFixed) return;
        const next = {ArrowRight: result.now + way, ArrowUp: result.now + way, ArrowLeft: result.now - way, ArrowDown: result.now - way, Home: result.from, End: result.to}[event.key];
        if (next === undefined) return;
        event.preventDefault();
        set(next);
      }}
      {...stylex.props(s.slider, isFixed && s.sliderFixed)}>
      <span {...stylex.props(s.sliderTrack)} />
      <span {...stylex.props(s.sliderFillBase, s.sliderFill(\`\${share * 100}%\`, ink))} />
      {due < 1 && <span title="Where it should be by now" {...stylex.props(s.sliderDueBase, s.sliderDue(\`\${due * 100}%\`))} />}
      {!isFixed && <span {...stylex.props(s.sliderThumbBase, s.sliderThumb(\`\${share * 100}%\`, ink))} />}
    </div>
  );
}

function ConfidenceDots({value, isFixed, onChange}: {value: number; isFixed: boolean; onChange: (value: number) => void}) {
  const ink = INK[moodOf(value)];
  return (
    <div role="radiogroup" aria-label="Confidence" {...stylex.props(s.dots)}>
      {[1, 2, 3, 4, 5].map(step => (
        <button key={step} type="button" role="radio" aria-checked={step === value} aria-label={\`\${step} of 5, \${MOODS.find(mood => mood.id === moodOf(step))?.name.toLowerCase()}\`} disabled={isFixed} onClick={() => onChange(step)} {...stylex.props(s.dotButton, isFixed && s.dotFixed)}>
          <span {...stylex.props(s.dotBase, s.ink(step <= value ? ink : 'var(--ok-track)'))} />
        </button>
      ))}
    </div>
  );
}

interface ResultCardProps {
  result: KeyResult;
  quarter: Quarter;
  onChange: (patch: Partial<KeyResult>) => void;
  onOpen: () => void;
}

function ResultCard({result, quarter, onChange, onOpen}: ResultCardProps) {
  return (
    <div {...stylex.props(s.card, s.result)}>
      <Face who={result.who} />
      <button type="button" aria-haspopup="dialog" onClick={onOpen} {...stylex.props(s.resultOpen)}>
        {result.name}
      </button>
      <div {...stylex.props(s.resultBar)}>
        <ProgressSlider result={result} due={quarter.elapsed} isFixed={quarter.isClosed} onChange={now => onChange({now})} />
      </div>
      <div {...stylex.props(s.resultValue)}>
        {write(result, result.now)}
        <div {...stylex.props(s.resultGoal)}>was {write(result, result.from)}</div>
      </div>
      <ConfidenceDots value={result.confidence} isFixed={quarter.isClosed} onChange={confidence => onChange({confidence})} />
    </div>
  );
}

function CompanyCard({quarter, tally, filter, onFilter}: {quarter: Quarter; tally: Record<Mood, number>; filter: Mood | null; onFilter: (mood: Mood | null) => void}) {
  const share = average(quarter.objectives.map(objectiveShare));
  return (
    <div {...stylex.props(s.card, s.company)}>
      <Ring share={share} ink="var(--color-accent)" size={116} due={quarter.elapsed} />
      <div {...stylex.props(s.companyWords)}>
        <Heading level={2} xstyle={s.companyName}>
          Atlas Labs, {quarter.name}
        </Heading>
        <div {...stylex.props(s.companyWhen)}>{quarter.when}</div>
      </div>
      <div {...stylex.props(s.tally)}>
        {MOODS.map(mood => (
          <button key={mood.id} type="button" aria-pressed={filter === mood.id} onClick={() => onFilter(filter === mood.id ? null : mood.id)} {...stylex.props(s.tallyRow, filter === mood.id && s.tallyOn)}>
            <span {...stylex.props(s.dotBase, s.ink(INK[mood.id]))} />
            {mood.name}
            <span {...stylex.props(s.tallyCount)}>{tally[mood.id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ObjectiveWords({objective}: {objective: Objective}) {
  return (
    <>
      <Ring share={objectiveShare(objective)} ink={INK[worstMood(objective)]} size={56} />
      <div>
        <Heading level={3} xstyle={s.objectiveName}>
          {objective.name}
        </Heading>
        <div {...stylex.props(s.objectiveWho)}>
          <Face who={objective.who} size={20} />
          {PEOPLE[objective.who].name}
        </div>
      </div>
    </>
  );
}

function FoldButton({objective, isOpen, onToggle}: {objective: Objective; isOpen: boolean; onToggle: () => void}) {
  return (
    <button type="button" aria-expanded={isOpen} aria-label={\`\${isOpen ? 'Close' : 'Open'} \${objective.name}\`} onClick={onToggle} {...stylex.props(s.fold, s.ink(INK[worstMood(objective)]))}>
      {isOpen ? (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1 5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        objective.results.length
      )}
    </button>
  );
}

/** Every check-in on one line, against the straight line to the goal. */
function HistoryChart({result, quarter}: {result: KeyResult; quarter: Quarter}) {
  const width = 392;
  const height = 132;
  const past = [...result.history].reverse();
  const share = (value: number) => Math.min(1, Math.max(0, (value - result.from) / (result.to - result.from)));
  const last = quarter.elapsed;
  const points = [{x: 0, value: result.from}, ...past.map((item, i) => ({x: last * (0.45 + (0.55 * (i + 1)) / (past.length + (quarter.isClosed ? 0 : 1))), value: item.value})), ...(quarter.isClosed ? [] : [{x: last, value: result.now}])];
  const x = (at: number) => 4 + at * (width - 8);
  const y = (at: number) => height - 24 - at * (height - 44);
  const ink = INK[moodOf(result.confidence)];
  return (
    <svg viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label={\`From \${write(result, result.from)} to \${write(result, result.now)}, goal \${write(result, result.to)}\`} style={{display: 'block', width: '100%', overflow: 'visible', marginBlockStart: 14}}>
      <path d={\`M4 \${y(0)}H\${width - 4}\`} stroke="var(--color-border)" />
      <path d={\`M\${x(0)} \${y(0)}L\${x(1)} \${y(1)}\`} stroke="var(--color-text-secondary)" strokeWidth="1.5" strokeDasharray="3 5" />
      <path d={\`M\${points.map(point => \`\${x(point.x).toFixed(1)} \${y(share(point.value)).toFixed(1)}\`).join('L')}L\${x(last)} \${y(0)}L\${x(0)} \${y(0)}Z\`} fill={ink} opacity="0.12" />
      <path d={\`M\${points.map(point => \`\${x(point.x).toFixed(1)} \${y(share(point.value)).toFixed(1)}\`).join('L')}\`} fill="none" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.slice(1).map((point, i) => (
        <circle key={i} cx={x(point.x)} cy={y(share(point.value))} r="4.5" fill={ink} stroke="var(--color-background-card)" strokeWidth="2" />
      ))}
      <g fontSize="13" fill="var(--color-text-secondary)">
        <text x="4" y={height - 4}>
          {write(result, result.from)}
        </text>
        <text x={width - 4} y={y(1) - 9} textAnchor="end">
          Goal {write(result, result.to)}
        </text>
      </g>
    </svg>
  );
}

function ResultPanel({result, quarter, onChange, onClose}: {result: KeyResult; quarter: Quarter; onChange: (patch: Partial<KeyResult>) => void; onClose: () => void}) {
  const [note, setNote] = useState('');
  return (
    <div {...stylex.props(s.drawer)} style={PALETTE}>
      <div {...stylex.props(s.drawerBar)}>
        <Face who={result.who} size={24} />
        <span {...stylex.props(s.drawerWho)}>{PEOPLE[result.who].name}</span>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <Heading level={2} xstyle={s.drawerName}>
        {result.name}
      </Heading>
      <div {...stylex.props(s.drawerNow)}>
        <span {...stylex.props(s.drawerValue)}>{write(result, result.now)}</span>
        <span {...stylex.props(s.soft)}>{percent(shareOf(result))} of the way</span>
      </div>
      <HistoryChart result={result} quarter={quarter} />
      {!quarter.isClosed && (
        <>
          <Heading level={3} xstyle={s.drawerSub}>
            Check in
          </Heading>
          <ProgressSlider result={result} due={quarter.elapsed} isFixed={false} onChange={now => onChange({now})} />
          <div {...stylex.props(s.drawerRow)}>
            Confidence
            <ConfidenceDots value={result.confidence} isFixed={false} onChange={confidence => onChange({confidence})} />
          </div>
          <TextArea label="Note" isLabelHidden placeholder="What changed since last time?" rows={2} value={note} onChange={setNote} />
          <div {...stylex.props(s.drawerSend)}>
            <Button
              label="Check in"
              variant="primary"
              isDisabled={note.trim() === ''}
              onClick={() => {
                onChange({history: [{date: 'Jun 26', value: result.now, confidence: result.confidence, note: note.trim()}, ...result.history]});
                setNote('');
              }}
            />
          </div>
        </>
      )}
      <Heading level={3} xstyle={s.drawerSub}>
        History
      </Heading>
      <ol {...stylex.props(s.history)}>
        {result.history.map((item, i) => (
          <li key={\`\${item.date}-\${result.history.length - i}\`} {...stylex.props(s.past)}>
            <span {...stylex.props(s.dotBase, s.ink(INK[moodOf(item.confidence)]))} />
            <span {...stylex.props(s.soft)}>{item.date}</span>
            <div>
              <strong>{write(result, item.value)}</strong>
              <p {...stylex.props(s.pastNote)}>{item.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ============= TREE =============

/** Leaves flat, arrives flat. */
function curve(x1: number, y1: number, x2: number, y2: number): string {
  const mid = (x1 + x2) / 2;
  return \`M\${x1} \${y1}C\${mid} \${y1} \${mid} \${y2} \${x2} \${y2}\`;
}

interface Group {
  objective: Objective;
  results: KeyResult[];
  isOpen: boolean;
}

interface FormProps {
  quarter: Quarter;
  groups: Group[];
  company: ReactNode;
  onToggle: (id: string) => void;
  onChange: (id: string, patch: Partial<KeyResult>) => void;
  onOpen: (id: string) => void;
}

function Tree({quarter, groups, company, onToggle, onChange, onOpen}: FormProps) {
  const objectiveX = COMPANY_W + LINE_W;
  const resultX = objectiveX + OBJECTIVE_W + LINE_W;
  let top = 0;
  const laid = groups.map(group => {
    const rows = group.isOpen ? group.results.length * (RESULT_H + RESULT_GAP) - RESULT_GAP : 0;
    const height = Math.max(OBJECTIVE_H, rows);
    const placed = {...group, top, mid: top + height / 2, rowsTop: top + (height - rows) / 2};
    top += height + GROUP_GAP;
    return placed;
  });
  const companyH = 330;
  const total = Math.max(companyH, top - GROUP_GAP);
  // The company sits level with the middle of its objectives.
  const middle = laid.length === 0 ? companyH / 2 : (laid[0].mid + laid[laid.length - 1].mid) / 2;
  const companyTop = Math.max(0, Math.min(total - companyH, middle - companyH / 2));
  const companyMid = companyTop + companyH / 2;
  return (
    <div {...stylex.props(s.tree)} style={{height: total}}>
      <svg width={resultX} height={total} aria-hidden="true" {...stylex.props(s.lines)}>
        {laid.map(group => {
          const ink = INK[worstMood(group.objective)];
          return (
            <g key={group.objective.id} fill="none">
              <path d={curve(COMPANY_W, companyMid, objectiveX, group.mid)} stroke={ink} strokeWidth="2.5" />
              {group.isOpen &&
                group.results.map((result, i) => (
                  <path key={result.id} d={curve(objectiveX + OBJECTIVE_W, group.mid, resultX, group.rowsTop + i * (RESULT_H + RESULT_GAP) + RESULT_H / 2)} stroke={INK[moodOf(result.confidence)]} strokeWidth="2" />
                ))}
            </g>
          );
        })}
      </svg>
      <div {...stylex.props(s.placed, s.place(0, companyTop, \`\${COMPANY_W}px\`, companyH))}>{company}</div>
      {laid.map(group => (
        <section key={group.objective.id} aria-label={group.objective.name}>
          <div {...stylex.props(s.placed, s.place(objectiveX, group.mid - OBJECTIVE_H / 2, \`\${OBJECTIVE_W}px\`, OBJECTIVE_H))}>
            <div {...stylex.props(s.card, s.objective)}>
              <ObjectiveWords objective={group.objective} />
            </div>
            <div {...stylex.props(s.foldPlace)}>
              <FoldButton objective={group.objective} isOpen={group.isOpen} onToggle={() => onToggle(group.objective.id)} />
            </div>
          </div>
          {group.isOpen &&
            group.results.map((result, i) => (
              <div key={result.id} {...stylex.props(s.placed, s.place(resultX, group.rowsTop + i * (RESULT_H + RESULT_GAP), \`calc(100% - \${resultX}px)\`, RESULT_H))}>
                <ResultCard result={result} quarter={quarter} onChange={patch => onChange(result.id, patch)} onOpen={() => onOpen(result.id)} />
              </div>
            ))}
        </section>
      ))}
    </div>
  );
}

function IndentedList({quarter, groups, company, onToggle, onChange, onOpen}: FormProps) {
  return (
    <>
      {company}
      <ul {...stylex.props(s.list)}>
        {groups.map(group => (
          <li key={group.objective.id}>
            <div {...stylex.props(s.card, s.objective, s.objectiveList)}>
              <ObjectiveWords objective={group.objective} />
              <FoldButton objective={group.objective} isOpen={group.isOpen} onToggle={() => onToggle(group.objective.id)} />
            </div>
            {group.isOpen && (
              <ul {...stylex.props(s.children)}>
                {group.results.map((result, i) => (
                  <li key={result.id} {...stylex.props(s.child)}>
                    {i < group.results.length - 1 && <span {...stylex.props(s.spineBase, s.spine(INK[moodOf(group.results[i + 1].confidence)]))} />}
                    <span {...stylex.props(s.elbowBase, s.elbow(INK[moodOf(result.confidence)]))} />
                    <ResultCard result={result} quarter={quarter} onChange={patch => onChange(result.id, patch)} onOpen={() => onOpen(result.id)} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

// ============= PAGE =============

export default function OkrTree() {
  const isList = useMediaQuery(LIST.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [quarters, setQuarters] = useState(QUARTERS);
  const [quarterId, setQuarterId] = useState('q2');
  const [closedIds, setClosedIds] = useState<string[]>(['o4']);
  const [filter, setFilter] = useState<Mood | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const quarter = quarters.find(item => item.id === quarterId) ?? quarters[0];
  const all = quarter.objectives.flatMap(objective => objective.results);
  const tally: Record<Mood, number> = {on: 0, risk: 0, off: 0};
  for (const result of all) tally[moodOf(result.confidence)] += 1;
  const open = all.find(result => result.id === openId);

  const change = (id: string, patch: Partial<KeyResult>) =>
    setQuarters(list =>
      list.map(item => ({
        ...item,
        objectives: item.objectives.map(objective => ({...objective, results: objective.results.map(result => (result.id === id ? {...result, ...patch} : result))})),
      })),
    );

  const groups: Group[] = quarter.objectives
    .map(objective => ({
      objective,
      results: objective.results.filter(result => filter === null || moodOf(result.confidence) === filter),
      isOpen: filter !== null || !closedIds.includes(objective.id),
    }))
    .filter(group => group.results.length > 0);
  const isAllOpen = quarter.objectives.every(objective => !closedIds.includes(objective.id));

  const Form = isList ? IndentedList : Tree;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  OKRs
                </Heading>
              </div>
              {filter === null && <Button label={isAllOpen ? 'Close all' : 'Open all'} variant="ghost" onClick={() => setClosedIds(isAllOpen ? quarter.objectives.map(objective => objective.id) : [])} />}
              {filter !== null && <Button label="Show all" variant="ghost" onClick={() => setFilter(null)} />}
              <SegmentedControl
                label="Quarter"
                value={quarterId}
                onChange={id => {
                  setQuarterId(id);
                  setFilter(null);
                }}>
                {quarters.map(item => (
                  <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                ))}
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="OKRs">
            <div {...stylex.props(s.body)}>
              <Form
                quarter={quarter}
                groups={groups}
                company={<CompanyCard quarter={quarter} tally={tally} filter={filter} onFilter={setFilter} />}
                onToggle={id => setClosedIds(list => (list.includes(id) ? list.filter(item => item !== id) : [...list, id]))}
                onChange={change}
                onOpen={setOpenId}
              />
              {groups.length === 0 && <EmptyState title={\`Nothing is \${MOODS.find(mood => mood.id === filter)?.name.toLowerCase()}\`} actions={<Button label="Show all" variant="secondary" onClick={() => setFilter(null)} />} />}
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={open !== undefined} onOpenChange={isOpen => !isOpen && setOpenId(null)} side="end" width={isPhone ? '100%' : 440} experimental={{isFullWidthOnMobile: true}} padding={0} label={open?.name ?? 'Key result'}>
        {open && <ResultPanel key={open.id} result={open} quarter={quarter} onChange={patch => change(open.id, patch)} onClose={() => setOpenId(null)} />}
      </Drawer>
    </div>
  );
}
`;export{e as default};