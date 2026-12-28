var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Customer Health and Renewals: what we stand to lose, and what to do about it.
 *
 * Frame: LayoutHeader (goal, undo) | center: six months of renewals as stacked
 * bricks, one brick for each customer, then the same customers as a list | end
 * 380: one customer, four signals, one thing to do next.
 *
 * A brick is as tall as the contract is big and as red as the customer is
 * unhappy. The dashed line is what we expect to keep. Doing something about a
 * weak signal lifts it, and the ring, the brick, the line and the total follow.
 *
 * Responsive contract:
 * - >1120px: center and panel.
 * - <=1120px: the panel becomes a drawer.
 * - <=700px: bricks lose their names, rows lose the date and the odds column.
 *
 * Container policy: the bricks are the only boxes. Everything else is rows.
 *
 * Color policy: tokens, deep teal for the brand, three inks for health.
 *
 * Fixture policy: sixteen fixed customers. Today is June 30.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, SearchIcon, Undo2Icon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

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

const OWNERS = {
  mira: {name: 'Mira Holt', src: portrait('#FFD8C9', '#E9B893', '#5B2E1C', '#B4402F', 'long')},
  jo: {name: 'Jo Park', src: portrait('#D6E4FF', '#F0C9A4', '#17181C', '#2F55D4', 'bob')},
  eli: {name: 'Eli Mensah', src: portrait('#FBE7B2', '#7A4E31', '#1B1512', '#A86A00', 'short')},
};
type OwnerId = keyof typeof OWNERS;

const MONTHS = ['July', 'August', 'September', 'October', 'November', 'December'];

type SignalId = 'use' | 'people' | 'help' | 'money';

const SIGNALS: {id: SignalId; name: string; play: string; what: string; lift: number}[] = [
  {id: 'use', name: 'Use', play: 'Run a training day', what: 'Two hours, on site, with the people who stopped logging in.', lift: 30},
  {id: 'people', name: 'People', play: 'Introduce our VP', what: 'A short call with whoever signs, before we need anything.', lift: 34},
  {id: 'help', name: 'Help', play: 'Fix their oldest ticket', what: 'Puts it at the top of the queue and tells them so today.', lift: 32},
  {id: 'money', name: 'Money', play: 'Offer two years', what: 'Same price as now, locked, if they sign by the renewal.', lift: 24},
];

interface Customer {
  id: string;
  name: string;
  /** 0 is July. */
  month: number;
  day: number;
  /** A year, in thousands of dollars. */
  worth: number;
  owner: OwnerId;
  /** Use, people, help, money: 0 to 100. */
  signals: [number, number, number, number];
  /** The same four, a quarter ago. */
  before: [number, number, number, number];
  /** One plain line for each signal. */
  says: [string, string, string, string];
  history: {when: string; what: string}[];
  mark: number;
  color: string;
}

const CUSTOMERS: Customer[] = [
  {id: 'harlow', name: 'Harlow Foods', month: 0, day: 18, worth: 310, owner: 'mira', signals: [31, 22, 58, 64], before: [66, 80, 60, 70], says: ['41 of 180 people logged in this month', 'Our champion left on June 4', '3 tickets open, oldest 9 days', 'Pays on time'], history: [{when: 'Jun 24', what: 'New head of operations asked for a price list'}, {when: 'Jun 4', what: 'Dana Ruiz, who bought us, left'}, {when: 'May 12', what: 'Quarterly review moved twice'}], mark: 0, color: '#C2543A'},
  {id: 'kestrel', name: 'Kestrel Air', month: 0, day: 9, worth: 240, owner: 'jo', signals: [88, 90, 82, 92], before: [80, 86, 84, 90], says: ['Used every day at all 12 airports', 'Their COO speaks at our event in May', '1 ticket this month', 'Paid for next year already'], history: [{when: 'Jun 22', what: 'Asked for 40 more seats'}, {when: 'May 30', what: 'Said yes to a case study'}], mark: 1, color: '#2B6CB0'},
  {id: 'sable', name: 'Sable Studio', month: 0, day: 27, worth: 72, owner: 'eli', signals: [70, 62, 40, 74], before: [72, 70, 66, 74], says: ['Steady, about 30 people a week', 'We talk every other month', '6 tickets open, oldest 21 days', 'Pays on time'], history: [{when: 'Jun 19', what: 'Wrote "still waiting" on the export ticket'}, {when: 'May 8', what: 'Added a second team'}], mark: 2, color: '#6B4BB8'},
  {id: 'mosaic', name: 'Mosaic Bank', month: 1, day: 14, worth: 480, owner: 'mira', signals: [76, 58, 70, 46], before: [70, 74, 72, 78], says: ['Up a little in every branch', 'New finance lead we have not met', '2 tickets open', 'Asked twice for a lower price'], history: [{when: 'Jun 26', what: 'Finance asked what 20% off would take'}, {when: 'Jun 11', what: 'Rolled out to the last branch'}], mark: 3, color: '#1F7A6B'},
  {id: 'juno', name: 'Juno Health', month: 1, day: 3, worth: 190, owner: 'eli', signals: [84, 78, 88, 80], before: [78, 78, 80, 82], says: ['Nurses use it on every shift', 'Weekly call with the project lead', 'No open tickets', 'Pays on time'], history: [{when: 'Jun 17', what: 'Second hospital went live'}], mark: 4, color: '#C2437B'},
  {id: 'fable', name: 'Fable Toys', month: 1, day: 22, worth: 58, owner: 'jo', signals: [52, 66, 72, 68], before: [60, 66, 70, 70], says: ['Quiet since the spring sale', 'We talk once a month', '1 ticket open', 'Pays on time'], history: [{when: 'Jun 2', what: 'Half the team moved to another project'}], mark: 5, color: '#B87A00'},
  {id: 'redwood', name: 'Redwood Rail', month: 2, day: 30, worth: 420, owner: 'jo', signals: [38, 55, 26, 60], before: [64, 62, 58, 66], says: ['Drivers went back to paper in May', 'We talk every month', '11 tickets open, oldest 34 days', 'Paid 12 days late'], history: [{when: 'Jun 25', what: 'Depot manager called it "not usable offline"'}, {when: 'May 19', what: 'Offline mode failed at two depots'}, {when: 'Apr 3', what: 'Signed up four more depots'}], mark: 6, color: '#8A3A2B'},
  {id: 'lumen', name: 'Lumen Schools', month: 2, day: 1, worth: 165, owner: 'eli', signals: [90, 82, 84, 70], before: [86, 80, 84, 72], says: ['Every teacher, every weekday', 'The superintendent writes to us', 'No open tickets', 'Waits for the new school budget'], history: [{when: 'Jun 12', what: 'Asked to renew early'}], mark: 7, color: '#2F55D4'},
  {id: 'oakline', name: 'Oakline', month: 2, day: 12, worth: 96, owner: 'mira', signals: [74, 80, 76, 82], before: [72, 78, 76, 80], says: ['Steady, about 50 people a week', 'We talk every two weeks', '1 ticket open', 'Pays on time'], history: [{when: 'May 21', what: 'Added the reporting pack'}], mark: 2, color: '#3C6B2F'},
  {id: 'palisade', name: 'Palisade', month: 3, day: 8, worth: 350, owner: 'eli', signals: [82, 74, 78, 84], before: [74, 72, 76, 84], says: ['Growing about 5% a month', 'We talk every month', '2 tickets open', 'Pays on time'], history: [{when: 'Jun 20', what: 'Asked about the yearly event'}], mark: 1, color: '#0F6E78'},
  {id: 'corvid', name: 'Corvid Labs', month: 3, day: 19, worth: 128, owner: 'jo', signals: [44, 40, 66, 58], before: [58, 60, 66, 62], says: ['Two of five teams stopped', 'No reply since May', '1 ticket open', 'Pays on time'], history: [{when: 'Jun 15', what: 'Third email with no answer'}, {when: 'May 6', what: 'Said they are "looking around"'}], mark: 0, color: '#33424F'},
  {id: 'marlow', name: 'Marlow Hotels', month: 3, day: 27, worth: 210, owner: 'mira', signals: [80, 86, 60, 78], before: [78, 82, 74, 78], says: ['All 31 hotels, every day', 'Their owner knows our owner', '5 tickets open, oldest 11 days', 'Pays on time'], history: [{when: 'Jun 9', what: 'Two hotels opened in Porto'}], mark: 4, color: '#A0522D'},
  {id: 'tandem', name: 'Tandem', month: 4, day: 5, worth: 270, owner: 'jo', signals: [66, 48, 72, 54], before: [70, 66, 74, 74], says: ['Down a little since April', 'Our main contact is on leave', '2 tickets open', 'Asked to pay monthly instead'], history: [{when: 'Jun 18', what: 'Asked to split the bill into months'}], mark: 5, color: '#5B6B1E'},
  {id: 'northgate', name: 'Northgate Clinic', month: 4, day: 21, worth: 145, owner: 'eli', signals: [86, 80, 90, 88], before: [84, 80, 86, 86], says: ['Used for every appointment', 'We talk every two weeks', 'No open tickets', 'Pays on time'], history: [{when: 'Jun 3', what: 'Sent two other clinics our way'}], mark: 7, color: '#B0376C'},
  {id: 'atlas', name: 'Atlas Freight', month: 5, day: 15, worth: 520, owner: 'mira', signals: [78, 70, 74, 80], before: [70, 68, 70, 80], says: ['Up in the two largest depots', 'We talk every month', '3 tickets open', 'Pays on time'], history: [{when: 'Jun 23', what: 'Asked for a plan for next year'}], mark: 3, color: '#1D5FA8'},
  {id: 'birch', name: 'Birch and Co', month: 5, day: 3, worth: 132, owner: 'jo', signals: [35, 60, 64, 50], before: [55, 62, 66, 64], says: ['9 of 40 people logged in this month', 'We talk once a quarter', '1 ticket open', 'Card failed in June'], history: [{when: 'Jun 8', what: 'Card payment failed, then went through'}], mark: 6, color: '#7C5A2A'},
];

/** What we told the company we would keep, in thousands. */
const GOAL = 3300;

type Mood = 'good' | 'watch' | 'risk';

const MOODS: {id: Mood; name: string}[] = [
  {id: 'risk', name: 'At risk'},
  {id: 'watch', name: 'Watch'},
  {id: 'good', name: 'Happy'},
];

const healthOf = (signals: readonly number[]): number => Math.round(signals.reduce((total, value) => total + value, 0) / signals.length);
function moodOf(value: number): Mood {
  if (value >= 68) return 'good';
  return value >= 55 ? 'watch' : 'risk';
}
/** How likely they are to stay. */
const oddsOf = (health: number): number => 1 / (1 + Math.exp(-(health - 44) / 10));

/** Done plays are the only thing stored; every number comes from them. */
type Done = Record<string, SignalId[]>;

function signalsOf(customer: Customer, done: Done): number[] {
  return customer.signals.map((value, i) => (done[customer.id]?.includes(SIGNALS[i].id) ? Math.min(94, value + SIGNALS[i].lift) : value));
}
interface Standing {
  customer: Customer;
  signals: number[];
  health: number;
  mood: Mood;
  odds: number;
}
function standingOf(customer: Customer, done: Done): Standing {
  const signals = signalsOf(customer, done);
  const health = healthOf(signals);
  return {customer, signals, health, mood: moodOf(health), odds: oddsOf(health)};
}
const weakest = (signals: number[]): number => signals.indexOf(Math.min(...signals));
function sayWeakest({customer, signals}: Standing, done: SignalId[]): string {
  const i = weakest(signals);
  return done.includes(SIGNALS[i].id) ? \`\${SIGNALS[i].play}, started today\` : customer.says[i];
}
const money = (thousands: number): string => (thousands >= 1000 ? \`$\${(thousands / 1000).toFixed(2)}M\` : \`$\${Math.round(thousands)}k\`);
const dateOf = (customer: Customer): string => \`\${MONTHS[customer.month].slice(0, 3)} \${customer.day}\`;

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#0C5A64, #7FD3DD)',
  '--color-text-accent': 'light-dark(#0C5A64, #7FD3DD)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06262B)',
  '--color-accent-muted': 'light-dark(#E0EEEF, #1C3234)',
  '--color-background-body': 'light-dark(#FFFFFF, #101516)',
  '--color-background-surface': 'light-dark(#FFFFFF, #101516)',
  '--color-background-card': 'light-dark(#FFFFFF, #192021)',
  '--color-background-popover': 'light-dark(#FFFFFF, #20292A)',
  '--color-text-primary': 'light-dark(#142123, #E8EEEF)',
  '--color-text-secondary': 'light-dark(#55676A, #9FAEB1)',
  '--color-border': 'light-dark(#DFE6E7, #2A3435)',
  '--ch-side': 'light-dark(#F8FAFA, #141A1B)',
  '--ch-track': 'light-dark(#E2E9EA, #2F3A3C)',
  '--ch-good': 'light-dark(#1F8455, #56CB94)',
  '--ch-watch': 'light-dark(#C98500, #F0B445)',
  '--ch-risk': 'light-dark(#CE3B2E, #FF8377)',
  '--ch-good-soft': 'light-dark(#C9E9D8, #1D4734)',
  '--ch-watch-soft': 'light-dark(#FCE1A3, #54400F)',
  '--ch-risk-soft': 'light-dark(#F9B9AE, #6B2A23)',
  '--ch-good-ink': 'light-dark(#0F4A30, #C3F0D9)',
  '--ch-watch-ink': 'light-dark(#5E4000, #FFE6AE)',
  '--ch-risk-ink': 'light-dark(#7A1A10, #FFD3CC)',
} as CSSProperties;

const INK: Record<Mood, string> = {good: 'var(--ch-good)', watch: 'var(--ch-watch)', risk: 'var(--ch-risk)'};
const SOFT: Record<Mood, string> = {good: 'var(--ch-good-soft)', watch: 'var(--ch-watch-soft)', risk: 'var(--ch-risk-soft)'};
const DEEP: Record<Mood, string> = {good: 'var(--ch-good-ink)', watch: 'var(--ch-watch-ink)', risk: 'var(--ch-risk-ink)'};

const NARROW = '@media (max-width: 1120px)';
const PHONE = '@media (max-width: 700px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

/** Pixels for each thousand dollars. */
const BRICK = 0.37;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums', fontSize: 14, lineHeight: '20px'},
  soft: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  header: {display: 'flex', alignItems: 'center', gap: 11, minHeight: 32},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto'},
  find: {width: {default: 260, [PHONE]: 170}},
  side: {backgroundColor: 'var(--ch-side)'},
  body: {boxSizing: 'border-box', maxWidth: 1180, marginInline: 'auto', paddingBlockStart: {default: 28, [PHONE]: 20}, paddingBlockEnd: 48, paddingInline: {default: 32, [PHONE]: 16}},

  // ---- total ----
  total: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20},
  sum: {fontSize: {default: 40, [PHONE]: 34}, lineHeight: {default: '46px', [PHONE]: '40px'}, fontWeight: 650, letterSpacing: '-0.03em'},
  sumNote: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  goal: {width: {default: 340, [PHONE]: '100%'}},
  goalBar: {position: 'relative', height: 14, borderRadius: 7, backgroundColor: 'var(--ch-track)', overflow: 'hidden', display: 'flex'},
  goalPart: (width: string, color: string) => ({width, backgroundColor: color}),
  goalPartBase: {height: '100%', transitionProperty: 'width', transitionDuration: {default: '0.35s', [STILL]: '0s'}},
  goalWrap: {position: 'relative', paddingBlockEnd: 26},
  goalTick: (left: string) => ({left}),
  goalTickBase: {position: 'absolute', insetBlockStart: -4, width: 2.5, height: 22, borderRadius: 2, backgroundColor: 'var(--color-text-primary)'},
  goalText: (left: string) => ({left}),
  goalTextBase: {position: 'absolute', insetBlockStart: 22, transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontSize: 13.5, lineHeight: '18px'},

  // ---- bricks ----
  chart: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: {default: 14, [PHONE]: 6}, marginBlockStart: 22},
  month: {position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: 0},
  monthSum: {textAlign: 'center', fontSize: {default: 14, [PHONE]: 12}, lineHeight: '20px', marginBlockEnd: 6, color: 'var(--color-text-secondary)'},
  stack: {position: 'relative', display: 'flex', flexDirection: 'column', gap: 3},
  tall: (height: number) => ({height}),
  brick: {
    display: 'flex',
    alignItems: 'flex-end',
    boxSizing: 'border-box',
    width: '100%',
    paddingBlock: 0,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 7,
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '18px',
    fontWeight: 600,
    textAlign: 'start',
    overflow: 'hidden',
    cursor: 'pointer',
    filter: {default: 'none', ':hover': 'brightness(0.96)'},
    transitionProperty: 'background-color, opacity',
    transitionDuration: {default: '0.3s', [STILL]: '0s'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  brickInk: (color: string, ink: string) => ({backgroundColor: color, color: ink}),
  brickOn: {boxShadow: 'inset 0 0 0 2.5px var(--color-text-primary)'},
  brickFar: {opacity: 0.3},
  brickName: {display: {default: 'block', [PHONE]: 'none'}, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingBlock: 3},
  keep: (bottom: number) => ({bottom}),
  keepBase: {position: 'absolute', insetInline: -5, height: 0, borderTopWidth: 2, borderTopStyle: 'dashed', borderTopColor: 'var(--color-text-primary)', pointerEvents: 'none', transitionProperty: 'bottom', transitionDuration: {default: '0.35s', [STILL]: '0s'}},
  monthName: {
    height: 32,
    marginBlockStart: 8,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 14.5, [PHONE]: 13},
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  monthOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  key: {display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, color: 'var(--color-text-secondary)', marginBlockStart: 10},

  // ---- list ----
  listHead: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBlockStart: 26, marginBlockEnd: 8},
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 16,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  chipOn: {borderColor: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 1px var(--color-text-primary)'},
  dot: {width: 10, height: 10, borderRadius: 5},
  ink: (color: string) => ({backgroundColor: color}),
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '44px minmax(0, 1fr) 72px 72px 118px 28px', [PHONE]: '44px minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 14,
    width: 'calc(100% + 20px)',
    minHeight: 64,
    marginInline: -10,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  rowName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  rowSays: {fontSize: 13.5, lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  hidePhone: {display: {default: 'block', [PHONE]: 'none'}},
  right: {textAlign: 'end'},

  // ---- panel ----
  panel: {boxSizing: 'border-box', paddingBlock: 26, paddingInline: 24},
  panelTop: {display: 'flex', alignItems: 'center', gap: 13},
  name: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  grow: {flex: 1, minWidth: 0},
  hero: {display: 'flex', justifyContent: 'center', marginBlockStart: 22, marginBlockEnd: 6},
  signal: {display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr) 64px 24px', alignItems: 'center', columnGap: 10, minHeight: 50, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  signalSays: {fontSize: 13.5, lineHeight: '18px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  play: {marginBlockStart: 16, padding: 16, borderRadius: 14, backgroundColor: 'var(--color-background-card)', boxShadow: 'var(--shadow-low)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  playName: {fontSize: 16, lineHeight: '22px'},
  playWhat: {margin: 0, marginBlockStart: 4, marginBlockEnd: 14, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  playFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  up: {color: 'var(--ch-good)', fontWeight: 600},
  sub: {fontSize: 15, lineHeight: '20px', marginBlockStart: 28, marginBlockEnd: 6},
  past: {display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', gap: 8, paddingBlock: 9, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M20 14a6 6 0 1 1-2.2-4.65" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M18.6 5.6v4.2h-4.2" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Eight simple shapes stand in for customer logos. */
const SHAPES = [
  <path key="0" d="M9 20c0-7 4-11 11-11 0 7-4 11-11 11z" />,
  <path key="1" d="M6 17L22 8l-6 13-3-4z" />,
  <path key="2" d="M14 7l7 7-7 7-7-7z" />,
  <path key="3" d="M7 7h6v6H7zM15 7h6v6h-6zM7 15h6v6H7zM18 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />,
  <path key="4" d="M11.5 7h5v4.5H21v5h-4.5V21h-5v-4.5H7v-5h4.5z" />,
  <path key="5" d="M10.5 8a3.5 3.5 0 1 0 0 7h7a3 3 0 1 1 0 6h-9v-3h9M17.5 8a3.5 3.5 0 1 1 0 7" fillRule="evenodd" />,
  <path key="6" d="M7 21l7-14 7 14h-3.5L14 14l-3.5 7z" />,
  <path key="7" d="M14 6.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zm0 4.5v6h4a4 4 0 0 0-4-6z" fillRule="evenodd" />,
];

function Logo({customer, size}: {customer: Customer; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill={customer.color} />
      <g fill="#FFFFFF">{SHAPES[customer.mark]}</g>
    </svg>
  );
}

/** Four arcs, one for each signal, around the number they add up to. */
function HealthRing({signals, health, size, hasNames = false}: {signals: number[]; health: number; size: number; hasNames?: boolean}) {
  const width = size > 80 ? 13 : 5;
  const radius = size / 2 - width / 2 - (hasNames ? 26 : 0);
  const gap = size > 80 ? 9 : 14;
  const mid = size / 2;
  const at = (degrees: number, reach: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [mid + reach * Math.sin(angle), mid - reach * Math.cos(angle)];
  };
  const arc = (from: number, to: number) => {
    const [x1, y1] = at(from, radius);
    const [x2, y2] = at(to, radius);
    return \`M\${x1.toFixed(2)} \${y1.toFixed(2)}A\${radius} \${radius} 0 0 1 \${x2.toFixed(2)} \${y2.toFixed(2)}\`;
  };
  return (
    <svg width={size} height={size} viewBox={\`0 0 \${size} \${size}\`} role="img" aria-label={\`Health \${health}. \${SIGNALS.map((signal, i) => \`\${signal.name} \${signals[i]}\`).join(', ')}\`} style={{display: 'block', overflow: 'visible'}}>
      {signals.map((value, i) => {
        const from = i * 90 + gap / 2;
        const reach = 90 - gap;
        return (
          <g key={SIGNALS[i].id} fill="none" strokeWidth={width} strokeLinecap="round">
            <path d={arc(from, from + reach)} stroke="var(--ch-track)" />
            <path d={arc(from, from + Math.max(2, (reach * value) / 100))} stroke={INK[moodOf(value)]} />
          </g>
        );
      })}
      <text x={mid} y={mid} dy="0.36em" textAnchor="middle" fontSize={size > 80 ? 38 : 14} fontWeight="650" letterSpacing={size > 80 ? '-0.03em' : '0'} fill="var(--color-text-primary)">
        {health}
      </text>
      {hasNames &&
        SIGNALS.map((signal, i) => {
          const [x, y] = at(i * 90 + 45, radius + 24);
          return (
            <text key={signal.id} x={x} y={y} dy="0.36em" textAnchor={i < 2 ? 'start' : 'end'} fontSize="13.5" fill="var(--color-text-secondary)">
              {signal.name}
            </text>
          );
        })}
    </svg>
  );
}

/** Where a signal was a quarter ago, and how it got here. */
function Trend({from, to, seed}: {from: number; to: number; seed: number}) {
  const points = Array.from({length: 9}, (_, i) => {
    const t = i / 8;
    const wobble = i === 0 || i === 8 ? 0 : Math.sin(i * 1.9 + seed) * 5;
    return [2 + t * 60, 22 - ((from + (to - from) * t * t + wobble) / 100) * 20];
  });
  const color = INK[moodOf(to)];
  return (
    <svg width="64" height="24" viewBox="0 0 64 24" role="img" aria-label={\`From \${from} to \${to}\`}>
      <path d={\`M\${points.map(([x, y]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`).join('L')}\`} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={points[8][0]} cy={points[8][1]} r="2.6" fill={color} />
    </svg>
  );
}

interface CustomerPanelProps {
  standing: Standing;
  done: SignalId[];
  onPlay: (id: SignalId) => void;
  onClose?: () => void;
}

function CustomerPanel({standing, done, onPlay, onClose}: CustomerPanelProps) {
  const {customer, signals, health, odds} = standing;
  const open = SIGNALS.map((signal, i) => ({signal, value: signals[i]}))
    .filter(item => !done.includes(item.signal.id) && item.value < 68)
    .sort((a, b) => a.value - b.value);
  const next = open[0]?.signal;
  const after = next ? oddsOf(healthOf(signals.map((value, i) => (SIGNALS[i].id === next.id ? Math.min(94, value + next.lift) : value)))) : odds;
  const history = [...[...done].reverse().map(id => ({when: 'Today', what: SIGNALS.find(signal => signal.id === id)?.play ?? '', isOurs: true})), ...customer.history.map(item => ({...item, isOurs: false}))];
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelTop)}>
        <Logo customer={customer} size={44} />
        <div {...stylex.props(s.grow)}>
          <Heading level={2} xstyle={s.name}>
            {customer.name}
          </Heading>
          <div {...stylex.props(s.soft)}>
            {money(customer.worth)} a year, renews {dateOf(customer)}
          </div>
        </div>
        {onClose && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />}
      </div>
      <div {...stylex.props(s.hero)}>
        <HealthRing signals={signals} health={health} size={212} hasNames />
      </div>
      <div>
        {SIGNALS.map((signal, i) => (
          <div key={signal.id} {...stylex.props(s.signal)}>
            <span {...stylex.props(s.strong)}>{signal.name}</span>
            <span {...stylex.props(s.signalSays)}>{done.includes(signal.id) ? \`\${signal.play}, started today\` : customer.says[i]}</span>
            <Trend from={customer.before[i]} to={signals[i]} seed={customer.day + i} />
            <span {...stylex.props(s.right, s.strong)}>{signals[i]}</span>
          </div>
        ))}
      </div>
      {next ? (
        <div {...stylex.props(s.play)}>
          <Heading level={3} xstyle={s.playName}>
            {next.play}
          </Heading>
          <p {...stylex.props(s.playWhat)}>{next.what}</p>
          <div {...stylex.props(s.playFoot)}>
            <span>
              {Math.round(odds * 100)}% to <span {...stylex.props(s.up)}>{Math.round(after * 100)}%</span> likely
            </span>
            <Button label="Start" variant="primary" onClick={() => onPlay(next.id)} />
          </div>
        </div>
      ) : (
        <div {...stylex.props(s.play)}>
          <Heading level={3} xstyle={s.playName}>
            {Math.round(odds * 100)}% likely to stay
          </Heading>
          <p {...stylex.props(s.playWhat)} style={{marginBlockEnd: 0}}>
            Nothing to fix. Say thank you.
          </p>
        </div>
      )}
      <Heading level={3} xstyle={s.sub}>
        Lately
      </Heading>
      {history.map((item, i) => (
        <div key={\`\${item.when}-\${i}\`} {...stylex.props(s.past)}>
          <span {...stylex.props(s.soft)}>{item.when}</span>
          <span>
            {item.isOurs && (
              <span style={{display: 'inline-block', verticalAlign: '-3px', marginInlineEnd: 5, color: 'var(--ch-good)'}}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
              </span>
            )}
            {item.what}
          </span>
        </div>
      ))}
    </div>
  );
}

// ============= PAGE =============

export default function CustomerHealthRenewals() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [plays, setPlays] = useState<{customerId: string; signal: SignalId}[]>([]);
  const [chosenId, setChosenId] = useState('harlow');
  const [isOpen, setIsOpen] = useState(false);
  const [month, setMonth] = useState<number | null>(null);
  const [mood, setMood] = useState<Mood | null>(null);
  const [text, setText] = useState('');

  const done: Done = {};
  for (const play of plays) done[play.customerId] = [...(done[play.customerId] ?? []), play.signal];
  const standings = CUSTOMERS.map(customer => standingOf(customer, done));
  const chosen = standings.find(item => item.customer.id === chosenId) ?? standings[0];

  const total = standings.reduce((sum, item) => sum + item.customer.worth, 0);
  const kept = standings.reduce((sum, item) => sum + item.customer.worth * item.odds, 0);
  const isShown = (item: Standing) => (month === null || item.customer.month === month) && (mood === null || item.mood === mood) && item.customer.name.toLowerCase().includes(text.trim().toLowerCase());
  const shown = standings.filter(isShown).sort((a, b) => a.customer.month * 40 + a.customer.day - (b.customer.month * 40 + b.customer.day));
  const isFiltered = month !== null || mood !== null || text.trim() !== '';

  const open = (id: string) => {
    setChosenId(id);
    if (isNarrow) setIsOpen(true);
  };
  const clear = () => {
    setMonth(null);
    setMood(null);
    setText('');
  };
  const scale = isPhone ? BRICK * 0.8 : BRICK;

  const panel = (onClose?: () => void) => <CustomerPanel standing={chosen} done={done[chosen.customer.id] ?? []} onPlay={signal => setPlays([...plays, {customerId: chosen.customer.id, signal}])} onClose={onClose} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Renewals
              </Heading>
              {plays.length > 0 && <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} onClick={() => setPlays(plays.slice(0, -1))} />}
              <div {...stylex.props(s.find)}>
                <TextInput label="Find a customer" isLabelHidden placeholder={isPhone ? 'Find' : 'Find a customer'} startIcon={SearchIcon} hasClear width="100%" value={text} onChange={setText} />
              </div>
            </div>
          </LayoutHeader>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={380} hasDivider padding={0} label="Customer" xstyle={s.side}>
              {panel()}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Renewals">
            <div {...stylex.props(s.body)}>
              <section aria-label="What we expect to keep" {...stylex.props(s.total)}>
                <div>
                  <div {...stylex.props(s.sum)}>{money(kept)}</div>
                  <div {...stylex.props(s.sumNote)}>likely to renew this year, of {money(total)}</div>
                </div>
                <div {...stylex.props(s.goal)}>
                  <div {...stylex.props(s.goalWrap)}>
                    <div role="img" aria-label={\`\${money(kept)} of \${money(total)}, goal \${money(GOAL)}\`} {...stylex.props(s.goalBar)}>
                      <span {...stylex.props(s.goalPartBase, s.goalPart(\`\${(kept / total) * 100}%\`, 'var(--color-accent)'))} />
                    </div>
                    <span {...stylex.props(s.goalTickBase, s.goalTick(\`\${(GOAL / total) * 100}%\`))} />
                    <span {...stylex.props(s.goalTextBase, s.goalText(\`\${(GOAL / total) * 100}%\`))}>{kept >= GOAL ? 'Past the goal' : \`\${money(GOAL - kept)} to go\`}</span>
                  </div>
                </div>
              </section>

              <section aria-label="By month" {...stylex.props(s.chart)}>
                {MONTHS.map((name, m) => {
                  const rows = standings.filter(item => item.customer.month === m).sort((a, b) => a.health - b.health);
                  const sum = rows.reduce((value, item) => value + item.customer.worth, 0);
                  const likely = rows.reduce((value, item) => value + item.customer.worth * item.odds, 0);
                  const gaps = (rows.length - 1) * 3;
                  return (
                    <div key={name} {...stylex.props(s.month)}>
                      <div {...stylex.props(s.monthSum)}>{money(sum)}</div>
                      <div {...stylex.props(s.stack)}>
                        {rows.map(item => (
                          <button key={item.customer.id} type="button" title={\`\${item.customer.name}, \${money(item.customer.worth)}\`} aria-label={\`\${item.customer.name}, \${money(item.customer.worth)}, health \${item.health}\`} aria-pressed={item.customer.id === chosen.customer.id} onClick={() => open(item.customer.id)} {...stylex.props(s.brick, s.tall(item.customer.worth * scale), s.brickInk(SOFT[item.mood], DEEP[item.mood]), item.customer.id === chosen.customer.id && s.brickOn, isFiltered && !isShown(item) && s.brickFar)}>
                            <span {...stylex.props(s.brickName)}>{item.customer.name}</span>
                          </button>
                        ))}
                        <span title={\`We expect to keep \${money(likely)}\`} {...stylex.props(s.keepBase, s.keep(likely * scale + gaps * (likely / sum)))} />
                      </div>
                      <button type="button" aria-pressed={month === m} onClick={() => setMonth(month === m ? null : m)} {...stylex.props(s.monthName, month === m && s.monthOn)}>
                        {isPhone ? name.slice(0, 3) : name}
                      </button>
                    </div>
                  );
                })}
              </section>
              <div {...stylex.props(s.key)}>
                <svg width="22" height="4" aria-hidden="true">
                  <path d="M0 2h22" stroke="var(--color-text-primary)" strokeWidth="2" strokeDasharray="5 3" />
                </svg>
                What we expect to keep
              </div>

              <section aria-label="Customers">
                <div {...stylex.props(s.listHead)}>
                  {MOODS.map(item => (
                    <button key={item.id} type="button" aria-pressed={mood === item.id} onClick={() => setMood(mood === item.id ? null : item.id)} {...stylex.props(s.chip, mood === item.id && s.chipOn)}>
                      <span {...stylex.props(s.dot, s.ink(INK[item.id]))} />
                      {item.name}
                      <span {...stylex.props(s.soft)}>{standings.filter(row => row.mood === item.id && (month === null || row.customer.month === month)).length}</span>
                    </button>
                  ))}
                  {isFiltered && <Button label="Show all" variant="ghost" onClick={clear} />}
                </div>
                {shown.length === 0 ? (
                  <EmptyState isCompact title="No one matches" actions={<Button label="Show all" variant="secondary" onClick={clear} />} />
                ) : (
                  <ul {...stylex.props(s.list)}>
                    {shown.map(item => (
                      <li key={item.customer.id}>
                        <button type="button" aria-pressed={item.customer.id === chosen.customer.id} onClick={() => open(item.customer.id)} {...stylex.props(s.row, item.customer.id === chosen.customer.id && s.rowOn)}>
                          <HealthRing signals={item.signals} health={item.health} size={44} />
                          <span style={{minWidth: 0}}>
                            <span style={{display: 'block'}} {...stylex.props(s.rowName)}>
                              {item.customer.name}
                            </span>
                            <span style={{display: 'block'}} {...stylex.props(s.rowSays)}>
                              {sayWeakest(item, done[item.customer.id] ?? [])}
                            </span>
                          </span>
                          <span {...stylex.props(s.hidePhone, s.soft)}>{dateOf(item.customer)}</span>
                          <span {...stylex.props(s.right, s.strong)}>{money(item.customer.worth)}</span>
                          <span {...stylex.props(s.hidePhone, s.right, s.soft)}>{Math.round(item.odds * 100)}% likely</span>
                          <span {...stylex.props(s.hidePhone)}>
                            <Avatar name={OWNERS[item.customer.owner].name} src={OWNERS[item.customer.owner].src} size={24} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </LayoutContent>
        }
      />
      <Drawer isOpen={isNarrow && isOpen} onOpenChange={setIsOpen} side="end" width={400} padding={0} label={chosen.customer.name}>
        <div style={PALETTE}>{panel(() => setIsOpen(false))}</div>
      </Drawer>
    </div>
  );
}
`;export{e as default};