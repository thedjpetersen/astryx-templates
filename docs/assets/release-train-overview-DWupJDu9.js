var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Release Train: a release leaves every Thursday, with whatever is on board.
 *
 * Frame: LayoutHeader | LayoutContent, one scroll: a departure board with one
 * row per release, then the release you picked: its train, one car per change,
 * and under it the rollout, the cherry-picks and the checks.
 *
 * The board is worked out from the trains, never typed in. A failing check
 * holds the train. Letting in the cherry-pick that fixes it adds a car, turns
 * the check green and frees the rollout. Cutting a branch closes the doors on
 * one train and opens the next. Moving a car puts that change on the next one.
 *
 * Responsive contract:
 * - >1000px: the full board; rollout, cherry-picks and checks in three columns.
 * - <=1000px: one column of sections. The train always scrolls sideways.
 * - <=640px: each board row takes two lines, with the stops under the name.
 *
 * Container policy: the board is one dark object, in light mode too, because it
 * is a sign and not a panel. Sections under it are rows on the page.
 *
 * Color policy: tokens, amber for the board, and one livery per release.
 *
 * Fixture policy: five fixed releases. It is Thursday, July 2.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {useToast} from '@astryxdesign/core/Toast';

// ============= FIXTURES =============

type PersonId = 'ana' | 'sam' | 'ravi' | 'priya' | 'dana' | 'marcus' | 'noor';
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
  ana: {name: 'Ana Duarte', src: portrait('#FBE7B2', '#E6B48E', '#3B2417', '#A86A00', 'bob')},
  sam: {name: 'Sam Ito', src: portrait('#D6E4FF', '#F1C9A5', '#23222B', '#2F55D4', 'short')},
  ravi: {name: 'Ravi Menon', src: portrait('#CFE6D8', '#A86B45', '#16110F', '#17603F', 'short')},
  priya: {name: 'Priya Raman', src: portrait('#FFD9C7', '#B97B4F', '#1F1714', '#B4402F', 'long')},
  dana: {name: 'Dana Whitfield', src: portrait('#F9D6E4', '#F6D5BE', '#B5622B', '#B0376C', 'bun')},
  marcus: {name: 'Marcus Webb', src: portrait('#E3E7D0', '#6F452C', '#120D0B', '#5B6B1E', 'short')},
  noor: {name: 'Noor Haddad', src: portrait('#D2EEF0', '#C08A62', '#1B1512', '#0F7480', 'curly')},
};

interface Car {
  id: string;
  name: string;
  who: PersonId;
  about: string;
  isPick?: boolean;
}

interface Pick {
  id: string;
  name: string;
  who: PersonId;
  why: string;
  lines: number;
  /** The check this change turns green. */
  fixes?: string;
  state: 'asked' | 'in' | 'out';
}

type CheckState = 'pass' | 'fail' | 'run' | 'wait';

interface Check {
  id: string;
  name: string;
  state: CheckState;
  note: string;
}

interface Train {
  id: string;
  version: string;
  name: string;
  livery: string;
  lead: PersonId;
  cutOn: string;
  leavesOn: string;
  /** Where it stands in STOPS. Zero means the branch is not cut. */
  stop: number;
  cars: Car[];
  picks: Pick[];
  checks: Check[];
}

const STOPS = ['Open', 'Cut', '1%', '10%', '50%', 'All'];
const LAST_STOP = STOPS.length - 1;

const TRAINS: Train[] = [
  {
    id: 't40',
    version: '2.40',
    name: 'Copper',
    livery: '#A4552B',
    lead: 'noor',
    cutOn: 'Jun 18',
    leavesOn: 'Jun 25',
    stop: 5,
    cars: [
      {id: 'c401', name: 'Audit log for admins', who: 'sam', about: 'Admins can see who changed roles and billing.'},
      {id: 'c402', name: 'Faster cold start', who: 'priya', about: 'The editor loads after the first screen, which saves 380 ms.'},
      {id: 'c403', name: 'Old theme removed', who: 'dana', about: 'Deletes the 2023 theme that nobody uses.'},
    ],
    picks: [],
    checks: [
      {id: 'k1', name: 'Regression tests', state: 'pass', note: '4,212 passed'},
      {id: 'k2', name: 'Load time', state: 'pass', note: '0.4 s faster'},
      {id: 'k3', name: 'Release notes', state: 'pass', note: 'Published Jun 25'},
    ],
  },
  {
    id: 't41',
    version: '2.41',
    name: 'Cobalt',
    livery: '#2456C7',
    lead: 'marcus',
    cutOn: 'Jun 25',
    leavesOn: 'Jul 2',
    stop: 3,
    cars: [
      {id: 'c411', name: 'Shared drafts', who: 'ana', about: 'Everyone on a team sees a draft before it is published.'},
      {id: 'c412', name: 'Retry failed cards', who: 'sam', about: 'Tries a failed card again after one, three and seven days.'},
      {id: 'c413', name: 'New welcome checklist', who: 'ravi', about: 'Replaces the tour with a short list on the home page.'},
      {id: 'c414', name: 'Better search order', who: 'priya', about: 'Built in but turned off until the index is ready.'},
      {id: 'c415', name: 'Rounding for yen and won', who: 'sam', about: 'Prices in currencies without cents are no longer off by one.'},
    ],
    picks: [
      {id: 'p1', name: 'Charge a retried card only once', who: 'sam', why: 'Fixes the checkout test', lines: 14, fixes: 'k3', state: 'asked'},
      {id: 'p2', name: 'Keep the checklist off the footer', who: 'ravi', why: 'It covers the footer on small phones', lines: 6, state: 'asked'},
      {id: 'p3', name: 'New icons in the sidebar', who: 'dana', why: 'Would be nice to have this week', lines: 920, state: 'asked'},
    ],
    checks: [
      {id: 'k1', name: 'Regression tests', state: 'pass', note: '4,318 passed'},
      {id: 'k2', name: 'Load time', state: 'pass', note: 'No change'},
      {id: 'k3', name: 'Checkout test', state: 'fail', note: 'Charges a retried card twice'},
      {id: 'k4', name: 'Support is briefed', state: 'wait', note: 'Waiting for you'},
    ],
  },
  {
    id: 't42',
    version: '2.42',
    name: 'Juniper',
    livery: '#22704F',
    lead: 'priya',
    cutOn: 'Jul 2',
    leavesOn: 'Jul 9',
    stop: 0,
    cars: [
      {id: 'c421', name: 'Calendar in the sidebar', who: 'dana', about: 'Shows the next three meetings beside your drafts.'},
      {id: 'c422', name: 'Paste a table from a sheet', who: 'ravi', about: 'Keeps columns and formats when you paste.'},
      {id: 'c423', name: 'Sign in with a passkey', who: 'noor', about: 'Works on every browser we support.'},
      {id: 'c424', name: 'Smaller iPhone download', who: 'ana', about: 'From 84 MB down to 51 MB.'},
    ],
    picks: [],
    checks: [
      {id: 'k1', name: 'Regression tests', state: 'wait', note: 'Starts after the cut'},
      {id: 'k2', name: 'Load time', state: 'wait', note: 'Starts after the cut'},
      {id: 'k4', name: 'Support is briefed', state: 'wait', note: 'Starts after the cut'},
    ],
  },
  {
    id: 't43',
    version: '2.43',
    name: 'Saffron',
    livery: '#9A6200',
    lead: 'dana',
    cutOn: 'Jul 9',
    leavesOn: 'Jul 16',
    stop: 0,
    cars: [
      {id: 'c431', name: 'Comments on images', who: 'ana', about: 'Pin a comment to a spot on a picture.'},
      {id: 'c432', name: 'Export to PDF', who: 'marcus', about: 'Keeps links, headings and page breaks.'},
    ],
    picks: [],
    checks: [{id: 'k1', name: 'Regression tests', state: 'wait', note: 'Starts after the cut'}],
  },
  {
    id: 't44',
    version: '2.44',
    name: 'Plum',
    livery: '#7D3A8C',
    lead: 'sam',
    cutOn: 'Jul 16',
    leavesOn: 'Jul 23',
    stop: 0,
    cars: [{id: 'c441', name: 'Offline reading', who: 'priya', about: 'Your last 50 documents open without a connection.'}],
    picks: [],
    checks: [{id: 'k1', name: 'Regression tests', state: 'wait', note: 'Starts after the cut'}],
  },
];

interface Reading {
  name: string;
  /** One value per stop, from 1% on. */
  values: number[];
  limit: number;
  range: [number, number];
  isHighGood: boolean;
  write: (value: number) => string;
}

const READINGS: Reading[] = [
  {name: 'Sessions without a crash', values: [99.94, 99.91, 99.92, 99.93], limit: 99.8, range: [99.6, 100], isHighGood: true, write: value => \`\${value.toFixed(2)}%\`},
  {name: 'Requests that fail', values: [0.31, 0.38, 0.34, 0.33], limit: 0.5, range: [0, 0.8], isHighGood: false, write: value => \`\${value.toFixed(2)}%\`},
  {name: 'Slowest 5% of pages', values: [1.42, 1.51, 1.55, 1.53], limit: 1.8, range: [1, 2.2], isHighGood: false, write: value => \`\${value.toFixed(2)} s\`},
];

type Status = 'left' | 'held' | 'rolling' | 'testing' | 'boarding' | 'later';

const SIGN: Record<Status, string> = {left: 'LEFT', held: 'HELD', rolling: 'ON TIME', testing: 'TESTING', boarding: 'BOARDING', later: 'LATER'};

const TEST_MS = 1600;

function statusOf(train: Train, trains: Train[]): Status {
  if (train.stop === LAST_STOP) return 'left';
  if (train.checks.some(check => check.state === 'fail')) return 'held';
  if (train.stop >= 2) return 'rolling';
  if (train.stop === 1) return 'testing';
  return trains.find(item => item.stop === 0)?.id === train.id ? 'boarding' : 'later';
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1D1E21, #F1F1EE)',
  '--color-text-accent': 'light-dark(#1D1E21, #F1F1EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #18191B)',
  '--color-background-body': 'light-dark(#F5F4F0, #0F1012)',
  '--color-background-surface': 'light-dark(#F5F4F0, #0F1012)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1C1F)',
  '--color-background-popover': 'light-dark(#FFFFFF, #25272B)',
  '--color-text-primary': 'light-dark(#1D1E21, #EDEDEA)',
  '--color-text-secondary': 'light-dark(#62625D, #A6A7A3)',
  '--color-border': 'light-dark(#DDDBD4, #2D2F33)',
  // The board keeps its own colors in both modes.
  '--rt-board': 'light-dark(#212328, #1C1E22)',
  '--rt-tile': '#0D0E10',
  '--rt-leaf': '#17181B',
  '--rt-seam': '#000000',
  '--rt-row': 'rgba(255, 255, 255, 0.05)',
  '--rt-row-on': 'rgba(255, 255, 255, 0.13)',
  '--rt-amber': '#FFC73B',
  '--rt-dim': '#A3A5AB',
  '--rt-red': '#FF7F70',
  '--rt-mint': '#6FDDA5',
  '--rt-off': '#5B5F67',
  '--rt-good': 'light-dark(#1F7F4F, #5BD197)',
  '--rt-bad': 'light-dark(#C2362B, #FF8A7C)',
  '--rt-track': 'light-dark(#E2E0D9, #33353A)',
  '--rt-rail': 'light-dark(#8B8980, #6B6D73)',
} as CSSProperties;

const SIGN_INK: Record<Status, string> = {left: 'var(--rt-dim)', held: 'var(--rt-red)', rolling: 'var(--rt-mint)', testing: 'var(--rt-amber)', boarding: 'var(--rt-amber)', later: 'var(--rt-dim)'};

const NARROW = '@media (max-width: 1000px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const flip = stylex.keyframes({from: {transform: 'rotateX(-88deg)', opacity: 0.2}, to: {transform: 'none', opacity: 1}});
const arrive = stylex.keyframes({from: {transform: 'translateX(-90px)', opacity: 0}, to: {transform: 'none', opacity: 1}});
const couple = stylex.keyframes({from: {transform: 'translateX(48px)', opacity: 0}, to: {transform: 'none', opacity: 1}});
const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});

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
  today: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  body: {boxSizing: 'border-box', maxWidth: 1480, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: 6, paddingBlockEnd: 56},
  soft: {color: 'var(--color-text-secondary)'},

  // ---- board ----
  board: {boxSizing: 'border-box', paddingBlock: {default: 14, [PHONE]: 8}, paddingInline: {default: 14, [PHONE]: 8}, borderRadius: 16, backgroundColor: 'var(--rt-board)', color: 'var(--color-on-dark)'},
  boardGrid: {
    display: 'grid',
    gridTemplateColumns: {default: '140px 98px 182px minmax(260px, 1fr) 184px', [NARROW]: '140px 98px minmax(200px, 1fr) 184px', [PHONE]: 'auto 1fr'},
    alignItems: 'center',
    columnGap: {default: 28, [PHONE]: 12},
    rowGap: 8,
    paddingInline: {default: 14, [PHONE]: 8},
  },
  boardHead: {display: {default: 'grid', [PHONE]: 'none'}, height: 30, fontSize: 13, lineHeight: '18px', color: 'var(--rt-dim)'},
  boardStops: {display: 'flex', justifyContent: 'space-between'},
  boardStop: {width: 36, textAlign: 'center', marginInline: -8},
  boardRow: {
    boxSizing: 'border-box',
    width: '100%',
    height: {default: 52, [PHONE]: 'auto'},
    paddingBlock: {default: 0, [PHONE]: 12},
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--rt-row)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--rt-amber)'},
    outlineOffset: -2,
  },
  boardOn: {backgroundColor: {default: 'var(--rt-row-on)', ':hover': 'var(--rt-row-on)'}},
  wideOnly: {display: {default: 'block', [NARROW]: 'none', [PHONE]: 'none'}},
  notPhone: {display: {default: 'block', [PHONE]: 'none'}},
  signEnd: {justifySelf: {default: 'start', [PHONE]: 'end'}},
  lineCell: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  phoneOnly: {display: {default: 'none', [PHONE]: 'flex'}, justifyContent: 'space-between', gridColumn: '1 / -1', fontSize: 13, lineHeight: '18px', color: 'var(--rt-dim)'},
  flaps: {display: 'flex', gap: 2, perspective: 200},
  flap: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: {default: 20, [PHONE]: 18},
    height: {default: 32, [PHONE]: 28},
    borderRadius: 4,
    backgroundColor: 'var(--rt-tile)',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 17, [PHONE]: 15},
    lineHeight: '20px',
    fontWeight: 600,
    transformOrigin: 'center',
  },
  flapMoves: {animationName: {default: flip, [REDUCED]: 'none'}, animationDuration: '0.32s', animationTimingFunction: 'ease-out', animationFillMode: 'backwards'},
  flapInk: (color: string, delay: string) => ({color, animationDelay: delay}),
  // The upper leaf is lighter and ends in the seam. It sits behind the letter, or it would strike it out.
  flapTop: {position: 'absolute', insetInline: 0, insetBlockStart: 0, height: '50%', boxSizing: 'border-box', borderStartStartRadius: 4, borderStartEndRadius: 4, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--rt-seam)', backgroundColor: 'var(--rt-leaf)'},
  flapLetter: {position: 'relative'},

  // ---- picked train ----
  picked: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 12, marginBlockStart: 28},
  pickedWords: {flexGrow: 1, flexBasis: 300, minWidth: 0},
  pickedName: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em'},
  pickedLine: {marginBlockStart: 2, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  bad: {color: 'var(--rt-bad)'},

  // ---- train ----
  yard: {position: 'relative', marginBlockStart: 14, marginInline: {default: -32, [PHONE]: -16}, overflowX: 'auto', scrollbarWidth: 'none'},
  train: {position: 'relative', display: 'flex', alignItems: 'flex-end', boxSizing: 'border-box', minWidth: '100%', width: 'max-content', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: 6, paddingBlockEnd: 20},
  rails: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 6,
    height: 14,
    backgroundImage: 'linear-gradient(to bottom, var(--rt-rail) 0 3px, transparent 3px), repeating-linear-gradient(to right, var(--rt-track) 0 12px, transparent 12px 26px)',
    backgroundPosition: '0 0, 0 5px',
    backgroundSize: '100% 100%, 100% 6px',
    backgroundRepeat: 'no-repeat',
  },
  engine: {position: 'relative', flexShrink: 0},
  engineArrives: {animationName: {default: arrive, [REDUCED]: 'none'}, animationDuration: '0.6s', animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)'},
  buffer: {position: 'relative', flexShrink: 0, marginInlineEnd: 14},
  carWrap: {position: 'relative', display: 'flex', alignItems: 'flex-end', flexShrink: 0},
  carCouples: {animationName: {default: couple, [REDUCED]: 'none'}, animationDuration: '0.4s', animationTimingFunction: 'ease-out', animationFillMode: 'backwards'},
  link: {width: 12, height: 5, marginBlockEnd: 17, borderRadius: 2, backgroundColor: 'var(--rt-rail)', flexShrink: 0},
  car: {display: 'block', padding: 0, borderWidth: 0, borderRadius: 12, backgroundColor: 'transparent', color: '#FFFFFF', fontFamily: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 3},
  carBody: {
    display: 'grid',
    gridTemplateRows: 'minmax(0, 1fr) auto',
    boxSizing: 'border-box',
    width: 178,
    height: 92,
    paddingBlock: 11,
    paddingInline: 13,
    borderStartStartRadius: 12,
    borderStartEndRadius: 12,
    borderEndStartRadius: 5,
    borderEndEndRadius: 5,
    transitionProperty: 'transform',
    transitionDuration: {default: '0.15s', [REDUCED]: '0s'},
    transform: {default: 'none', ':hover': 'translateY(-3px)'},
  },
  livery: (color: string) => ({backgroundColor: color}),
  carPick: {backgroundImage: 'repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.1) 0 6px, transparent 6px 14px)'},
  carName: {fontSize: 14.5, lineHeight: '19px', fontWeight: 600, textWrap: 'balance'},
  carWho: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px'},
  wheels: {display: 'block'},
  note: {fontSize: 14, lineHeight: '21px'},
  noteName: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  noteText: {margin: 0, marginBlockStart: 4, marginBlockEnd: 12, textWrap: 'pretty'},

  // ---- sections ----
  sections: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 44, rowGap: 32, marginBlockStart: 26},
  sectionHead: {display: 'flex', alignItems: 'baseline', gap: 9, marginBlockEnd: 6},
  sectionName: {fontSize: 16, lineHeight: '24px'},
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  row: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', columnGap: 11, alignItems: 'center', minHeight: 56, paddingBlock: 9, boxSizing: 'border-box', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14.5, lineHeight: '20px'},
  rowName: {fontWeight: 550, textWrap: 'pretty'},
  rowNote: {fontSize: 13.5, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  acts: {display: 'flex', gap: 4},
  none: {margin: 0, paddingBlock: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14.5, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  spinner: {transformOrigin: 'center', animationName: {default: spin, [REDUCED]: 'none'}, animationDuration: '1s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},

  // ---- rollout ----
  ramp: {display: 'grid', gridTemplateColumns: '1fr 1.6fr 2.2fr 2.8fr', gap: 4, paddingBlockStart: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  rampPart: {fontSize: 14, lineHeight: '20px', fontWeight: 550},
  rampBar: {height: 10, borderRadius: 5, marginBlockEnd: 6, backgroundColor: 'var(--rt-track)', transitionProperty: 'background-color', transitionDuration: '0.3s'},
  gauges: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, marginBlockStart: 20},
  gaugeName: {marginBlockStart: 4, fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)', textAlign: 'center', textWrap: 'balance'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8 18.5v-7A4.5 4.5 0 0 1 12.5 7h3A4.5 4.5 0 0 1 20 11.5v7z" fill="var(--color-on-accent)" />
      <path d="M10.5 11.8h7v2.7h-7z" fill="var(--color-accent)" />
      <path d="m10 19-2 3m10-3 2 3" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Split-flap letters. A letter flips only when it changes. */
function Flaps({text, length, ink}: {text: string; length: number; ink: string}) {
  const first = useRef(text.toUpperCase().padEnd(length));
  return (
    <span role="img" aria-label={text} {...stylex.props(s.flaps)}>
      {text
        .toUpperCase()
        .padEnd(length)
        .split('')
        .map((letter, i) => (
          <span key={\`\${i}\${letter}\`} aria-hidden="true" {...stylex.props(s.flap, letter !== first.current[i] && s.flapMoves, s.flapInk(ink, \`\${i * 28}ms\`))}>
            <span {...stylex.props(s.flapTop)} />
            <span {...stylex.props(s.flapLetter)}>{letter}</span>
          </span>
        ))}
    </span>
  );
}

/** The six stops, with the train on the one it has reached. */
function StopLine({train, status}: {train: Train; status: Status}) {
  const ink = SIGN_INK[status];
  const at = (stop: number) => \`\${2 + (stop / LAST_STOP) * 96}%\`;
  return (
    <svg width="100%" height="20" role="img" aria-label={\`At \${STOPS[train.stop]}\`} style={{display: 'block', overflow: 'visible'}}>
      <line x1={at(0)} x2={at(LAST_STOP)} y1="10" y2="10" stroke="var(--rt-off)" strokeWidth="2" />
      <line x1={at(0)} x2={at(train.stop)} y1="10" y2="10" stroke={ink} strokeWidth="3" />
      {STOPS.map((name, stop) => (
        <circle key={name} cx={at(stop)} cy="10" r={stop === train.stop ? 7.5 : 4.5} fill={stop <= train.stop ? ink : 'var(--rt-board)'} stroke={stop <= train.stop ? ink : 'var(--rt-off)'} strokeWidth="2" />
      ))}
    </svg>
  );
}

function Face({who}: {who: PersonId}) {
  return <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={20} />;
}

function Engine({livery, isNew}: {livery: string; isNew: boolean}) {
  return (
    <svg width="150" height="106" viewBox="0 0 150 106" aria-hidden="true" {...stylex.props(s.engine, isNew && s.engineArrives)}>
      <path d="M150 92H16C6 92 2 84 5 74l14-46C24 11 35 0 56 0h94z" fill={livery} />
      <path d="M33 34c5-15 13-21 27-21h12v26H31z" fill="#FFFFFF" opacity="0.92" />
      <path d="M83 13h24v26H83zM115 13h24v26h-24z" fill="#FFFFFF" opacity="0.28" />
      <path d="M8 64h142v6H6z" fill="#FFFFFF" opacity="0.5" />
      <circle cx="17" cy="80" r="4" fill="var(--rt-amber)" />
      <g fill="var(--color-text-primary)">
        <circle cx="38" cy="95" r="10" />
        <circle cx="64" cy="95" r="10" />
        <circle cx="126" cy="95" r="10" />
      </g>
      <g fill="var(--color-background-body)">
        <circle cx="38" cy="95" r="3.6" />
        <circle cx="64" cy="95" r="3.6" />
        <circle cx="126" cy="95" r="3.6" />
      </g>
    </svg>
  );
}

function Wheels() {
  return (
    <svg width="178" height="14" viewBox="0 0 178 14" aria-hidden="true" {...stylex.props(s.wheels)}>
      <g fill="var(--color-text-primary)">
        <circle cx="30" cy="5" r="8" />
        <circle cx="50" cy="5" r="8" />
        <circle cx="128" cy="5" r="8" />
        <circle cx="148" cy="5" r="8" />
      </g>
      <g fill="var(--color-background-body)">
        <circle cx="30" cy="5" r="2.8" />
        <circle cx="50" cy="5" r="2.8" />
        <circle cx="128" cy="5" r="2.8" />
        <circle cx="148" cy="5" r="2.8" />
      </g>
    </svg>
  );
}

/** An empty track shows a signal instead of an engine until the branch is cut. */
function Signal() {
  return (
    <svg width="44" height="106" viewBox="0 0 44 106" aria-hidden="true" {...stylex.props(s.buffer)}>
      <path d="M22 50v49" stroke="var(--rt-rail)" strokeWidth="5" />
      <path d="M10 101h24" stroke="var(--rt-rail)" strokeWidth="6" strokeLinecap="round" />
      <rect x="8" y="10" width="28" height="50" rx="14" fill="var(--rt-board)" />
      <circle cx="22" cy="24" r="8" fill="var(--rt-red)" />
      <circle cx="22" cy="46" r="8" fill="var(--rt-off)" />
    </svg>
  );
}

interface TrainPictureProps {
  train: Train;
  next?: Train;
  onMove: (car: Car) => void;
}

function TrainPicture({train, next, onMove}: TrainPictureProps) {
  // Only what joins while you watch moves. The train you open is already standing there.
  const first = useRef({ids: train.cars.map(car => car.id), stop: train.stop});
  const canMove = train.stop < LAST_STOP && next !== undefined && next.stop === 0;
  return (
    <div {...stylex.props(s.yard)}>
      <div {...stylex.props(s.train)}>
        <span {...stylex.props(s.rails)} aria-hidden="true" />
        {train.stop > 0 ? <Engine livery={train.livery} isNew={first.current.stop === 0} /> : <Signal />}
        {train.cars.map((car, i) => (
          <div key={car.id} {...stylex.props(s.carWrap, !first.current.ids.includes(car.id) && s.carCouples)}>
            {(train.stop > 0 || i > 0) && <span {...stylex.props(s.link)} />}
            <Popover
              width={280}
              padding={4}
              label={car.name}
              content={
                <div {...stylex.props(s.note)}>
                  <div {...stylex.props(s.noteName)}>{car.name}</div>
                  <p {...stylex.props(s.noteText)}>
                    {car.about} By {PEOPLE[car.who].name}.
                  </p>
                  {canMove ? <Button label={\`Move to \${next.version}\`} size="sm" variant="secondary" isDisabled={train.cars.length === 1} onClick={() => onMove(car)} /> : <span {...stylex.props(s.soft)}>{train.stop === LAST_STOP ? 'Everyone has it' : 'There is no later train to move it to'}</span>}
                </div>
              }>
              {trigger => (
                <button type="button" {...trigger} {...stylex.props(s.car)}>
                  <span {...stylex.props(s.carBody, s.livery(train.livery), car.isPick && s.carPick)}>
                    <span {...stylex.props(s.carName)}>{car.name}</span>
                    <span {...stylex.props(s.carWho)}>
                      <Face who={car.who} />
                      {PEOPLE[car.who].name.split(' ')[0]}
                    </span>
                  </span>
                  <Wheels />
                </button>
              )}
            </Popover>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A half dial. The notch is the limit; past it the needle turns red. */
function Gauge({reading, stop}: {reading: Reading; stop: number}) {
  const value = reading.values[Math.min(reading.values.length - 1, Math.max(0, stop - 2))];
  const [low, high] = reading.range;
  const part = (n: number) => Math.min(1, Math.max(0, (n - low) / (high - low)));
  const isGood = reading.isHighGood ? value >= reading.limit : value <= reading.limit;
  const spot = (share: number, radius: number) => {
    const angle = Math.PI * (1 - share);
    return \`\${(60 + radius * Math.cos(angle)).toFixed(2)} \${(60 - radius * Math.sin(angle)).toFixed(2)}\`;
  };
  const ink = isGood ? 'var(--rt-good)' : 'var(--rt-bad)';
  return (
    <div>
      <svg viewBox="0 0 120 68" role="img" aria-label={\`\${reading.name}: \${reading.write(value)}, limit \${reading.write(reading.limit)}\`} style={{display: 'block', width: '100%', maxWidth: 150, marginInline: 'auto', overflow: 'visible'}}>
        <path d={\`M\${spot(0, 50)}A50 50 0 0 1 \${spot(1, 50)}\`} fill="none" stroke="var(--rt-track)" strokeWidth="10" strokeLinecap="round" />
        <path d={\`M\${spot(0, 50)}A50 50 0 0 1 \${spot(part(value), 50)}\`} fill="none" stroke={ink} strokeWidth="10" strokeLinecap="round" />
        <path d={\`M\${spot(part(reading.limit), 42)}L\${spot(part(reading.limit), 59)}\`} stroke="var(--color-text-primary)" strokeWidth="2.5" strokeLinecap="round" />
        <text x="60" y="60" textAnchor="middle" fontSize="19" fontWeight="650" letterSpacing="-0.02em" fill="var(--color-text-primary)">
          {reading.write(value)}
        </text>
      </svg>
      <div {...stylex.props(s.gaugeName)}>{reading.name}</div>
    </div>
  );
}

function CheckGlyph({state}: {state: CheckState}) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(state === 'run' && s.spinner)}>
      {state === 'pass' && (
        <>
          <circle cx="10" cy="10" r="8" fill="var(--rt-good)" />
          <path d="m6.5 10.2 2.4 2.4 4.6-5" fill="none" stroke="var(--color-background-body)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === 'fail' && (
        <>
          <circle cx="10" cy="10" r="8" fill="var(--rt-bad)" />
          <path d="m7.3 7.3 5.4 5.4m0-5.4-5.4 5.4" stroke="var(--color-background-body)" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
      {state === 'run' && <path d="M10 3a7 7 0 1 1-7 7" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.2" strokeLinecap="round" />}
      {state === 'wait' && <circle cx="10" cy="10" r="7" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.8" strokeDasharray="2.6 2.9" />}
    </svg>
  );
}

function Section({name, note, children}: {name: string; note?: string; children: ReactNode}) {
  return (
    <section aria-label={name}>
      <div {...stylex.props(s.sectionHead)}>
        <Heading level={3} xstyle={s.sectionName}>
          {name}
        </Heading>
        {note && <span {...stylex.props(s.soft)}>{note}</span>}
      </div>
      {children}
    </section>
  );
}

// ============= PAGE =============

export default function ReleaseTrainOverview() {
  const toast = useToast();
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [trains, setTrains] = useState(TRAINS);
  const [pickedId, setPickedId] = useState('t41');
  const [testing, setTesting] = useState<{train: string; check: string | null} | null>(null);

  const train = trains.find(item => item.id === pickedId) ?? trains[0];
  const status = statusOf(train, trains);
  const next = trains[trains.indexOf(train) + 1];
  const failing = train.checks.find(check => check.state === 'fail');
  const pending = train.checks.find(check => check.state === 'wait' || check.state === 'run');
  const asked = train.picks.filter(pick => pick.state === 'asked');

  const change = (id: string, patch: (item: Train) => Train) => setTrains(list => list.map(item => (item.id === id ? patch(item) : item)));

  // Tests take a moment to come back. A null check means all the automatic ones.
  useEffect(() => {
    if (!testing) return;
    const timer = window.setTimeout(() => {
      setTrains(list =>
        list.map(item => (item.id === testing.train ? {...item, checks: item.checks.map(check => (check.state === 'run' && (testing.check === null || testing.check === check.id) ? {...check, state: 'pass' as const, note: 'Passed just now'} : check))} : item)),
      );
      setTesting(null);
    }, TEST_MS);
    return () => window.clearTimeout(timer);
  }, [testing]);

  const cut = () => {
    change(train.id, item => ({
      ...item,
      stop: 1,
      checks: item.checks.map(check => (check.id === 'k4' ? {...check, note: 'Waiting for you'} : {...check, state: 'run' as const, note: 'Running'})),
    }));
    setTesting({train: train.id, check: null});
    toast({body: \`Cut release/\${train.version}. New changes now board \${next ? next.version : 'the next train'}.\`});
  };

  const decide = (pick: Pick, isIn: boolean) => {
    change(train.id, item => ({
      ...item,
      picks: item.picks.map(other => (other.id === pick.id ? {...other, state: isIn ? 'in' : 'out'} : other)),
      cars: isIn ? [...item.cars, {id: \`car-\${pick.id}\`, name: pick.name, who: pick.who, about: \`\${pick.why}.\`, isPick: true}] : item.cars,
      checks: isIn && pick.fixes ? item.checks.map(check => (check.id === pick.fixes ? {...check, state: 'run' as const, note: 'Running again'} : check)) : item.checks,
    }));
    if (isIn && pick.fixes) setTesting({train: train.id, check: pick.fixes});
  };

  const move = (car: Car) => {
    setTrains(list =>
      list.map(item => {
        if (item.id === train.id) return {...item, cars: item.cars.filter(other => other.id !== car.id)};
        if (item.id === next?.id) return {...item, cars: [...item.cars, {...car, isPick: false}]};
        return item;
      }),
    );
    toast({body: \`\${car.name} now rides \${next?.version}.\`});
  };

  // The one thing to do next, and why you cannot do it yet.
  const target = STOPS[train.stop + 1];
  const canRoll = train.stop >= 1 && train.stop < LAST_STOP;
  const isLastStep = train.stop === LAST_STOP - 1;
  const reason = failing ? \`\${failing.name} fails. \${failing.note}.\` : pending && (isLastStep || train.stop === 1) ? (pending.state === 'run' ? \`\${pending.name} still running.\` : \`\${pending.name}: \${pending.note.toLowerCase()}.\`) : null;
  const line: Record<Status, string> = {
    left: \`Everyone has had it since \${train.leavesOn}. Led by \${PEOPLE[train.lead].name}.\`,
    held: reason ?? '',
    rolling: reason ?? \`\${STOPS[train.stop]} of people have it. Led by \${PEOPLE[train.lead].name}.\`,
    testing: reason ?? \`Ready for its first people. Led by \${PEOPLE[train.lead].name}.\`,
    boarding: \`The branch is cut \${train.cutOn === 'Jul 2' ? 'today at 4 PM' : \`on \${train.cutOn}\`}. Led by \${PEOPLE[train.lead].name}.\`,
    later: \`The branch is cut on \${train.cutOn}. Led by \${PEOPLE[train.lead].name}.\`,
  };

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
                  Releases
                </Heading>
              </div>
              <span {...stylex.props(s.today)}>Thursday, July 2</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Releases">
            <div {...stylex.props(s.body)}>
              <div {...stylex.props(s.board)} role="group" aria-label="Departures">
                <div {...stylex.props(s.boardGrid, s.boardHead)} aria-hidden="true">
                  <span>Leaves</span>
                  <span>Release</span>
                  <span {...stylex.props(s.wideOnly)}>Name</span>
                  <span {...stylex.props(s.boardStops)}>
                    {STOPS.map(name => (
                      <span key={name} {...stylex.props(s.boardStop)}>
                        {name}
                      </span>
                    ))}
                  </span>
                  <span>Status</span>
                </div>
                {trains.map(item => {
                  const itemStatus = statusOf(item, trains);
                  const ink = itemStatus === 'left' || itemStatus === 'later' ? 'var(--rt-dim)' : 'var(--rt-amber)';
                  const [month, day] = item.leavesOn.split(' ');
                  return (
                    <button key={item.id} type="button" aria-pressed={item.id === train.id} onClick={() => setPickedId(item.id)} {...stylex.props(s.boardGrid, s.boardRow, item.id === train.id && s.boardOn)}>
                      <span {...stylex.props(s.notPhone)}>
                        <Flaps text={\`\${month} \${day.padStart(2, '0')}\`} length={6} ink={ink} />
                      </span>
                      <Flaps text={item.version} length={4} ink={ink} />
                      <span {...stylex.props(s.wideOnly)}>
                        <Flaps text={item.name} length={8} ink={ink} />
                      </span>
                      {isPhone ? null : <StopLine train={item} status={itemStatus} />}
                      <span {...stylex.props(s.signEnd)}>
                        <Flaps text={SIGN[itemStatus]} length={8} ink={SIGN_INK[itemStatus]} />
                      </span>
                      {isPhone && (
                        <>
                          <span {...stylex.props(s.lineCell)}>
                            <StopLine train={item} status={itemStatus} />
                          </span>
                          <span {...stylex.props(s.phoneOnly)}>
                            <span>{item.name}</span>
                            <span>
                              {itemStatus === 'left' ? \`Left \${item.leavesOn}\` : \`\${STOPS[item.stop]}, leaves \${item.leavesOn}\`}
                            </span>
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              <div {...stylex.props(s.picked)}>
                <div {...stylex.props(s.pickedWords)}>
                  <Heading level={2} xstyle={s.pickedName}>
                    {train.version} {train.name}
                  </Heading>
                  <div {...stylex.props(s.pickedLine, status === 'held' && s.bad)} aria-live="polite">
                    {line[status]}
                  </div>
                </div>
                {status === 'boarding' && <Button label={\`Cut release/\${train.version}\`} size="lg" variant="primary" onClick={cut} />}
                {canRoll && (
                  <Button
                    label={target === 'All' ? 'Roll out to everyone' : \`Roll out to \${target}\`}
                    size="lg"
                    variant="primary"
                    isDisabled={reason !== null}
                    onClick={() => change(train.id, item => ({...item, stop: item.stop + 1}))}
                  />
                )}
              </div>

              <TrainPicture key={train.id} train={train} next={next} onMove={move} />

              <div {...stylex.props(s.sections)}>
                <Section name="Rollout" note={train.stop >= 2 ? (train.stop === LAST_STOP ? 'Everyone' : \`\${STOPS[train.stop]} of people\`) : undefined}>
                  <div {...stylex.props(s.ramp)}>
                    {STOPS.slice(2).map((name, i) => (
                      <div key={name} {...stylex.props(s.rampPart, train.stop < i + 2 && s.soft)}>
                        <div {...stylex.props(s.rampBar, train.stop >= i + 2 && s.livery(train.livery))} />
                        {name}
                      </div>
                    ))}
                  </div>
                  {train.stop >= 2 ? (
                    <div {...stylex.props(s.gauges)}>
                      {READINGS.map(reading => (
                        <Gauge key={reading.name} reading={reading} stop={train.stop} />
                      ))}
                    </div>
                  ) : (
                    <p {...stylex.props(s.rowNote)} style={{marginBlockStart: 16}}>
                      Crashes, errors and speed show up once 1% of people have it.
                    </p>
                  )}
                </Section>

                <Section name="Cherry-picks" note={asked.length > 0 && train.stop < LAST_STOP ? \`\${asked.length} waiting\` : undefined}>
                  {train.picks.length === 0 ? (
                    <p {...stylex.props(s.none)}>{train.stop === 0 ? 'The branch is open, so changes can still board the normal way.' : 'Nobody has asked to add anything after the cut.'}</p>
                  ) : (
                    <ul {...stylex.props(s.rows)}>
                      {train.picks.map(pick => (
                        <li key={pick.id} {...stylex.props(s.row)}>
                          <Face who={pick.who} />
                          <div>
                            <div {...stylex.props(s.rowName, pick.state === 'out' && s.soft)}>{pick.name}</div>
                            <div {...stylex.props(s.rowNote)}>
                              {pick.why}, {pick.lines} lines
                            </div>
                          </div>
                          {pick.state === 'asked' && train.stop < LAST_STOP ? (
                            <div {...stylex.props(s.acts)}>
                              <Button label="No" size="sm" variant="ghost" aria-label={\`Keep out \${pick.name}\`} onClick={() => decide(pick, false)} />
                              <Button label="Let in" size="sm" variant="secondary" aria-label={\`Let in \${pick.name}\`} onClick={() => decide(pick, true)} />
                            </div>
                          ) : (
                            <span {...stylex.props(s.rowNote)}>{pick.state === 'in' ? 'On board' : 'Not this time'}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>

                <Section name="Checks" note={\`\${train.checks.filter(check => check.state === 'pass').length} of \${train.checks.length}\`}>
                  <ul {...stylex.props(s.rows)}>
                    {train.checks.map(check => (
                      <li key={check.id} {...stylex.props(s.row)}>
                        <CheckGlyph state={check.state} />
                        <div>
                          <div {...stylex.props(s.rowName)}>{check.name}</div>
                          <div {...stylex.props(s.rowNote, check.state === 'fail' && s.bad)}>{check.note}</div>
                        </div>
                        {check.id === 'k4' && check.state === 'wait' && train.stop > 0 && (
                          <Button label="Sign off" size="sm" variant="secondary" onClick={() => change(train.id, item => ({...item, checks: item.checks.map(other => (other.id === check.id ? {...other, state: 'pass' as const, note: 'Signed off by you'} : other))}))} />
                        )}
                      </li>
                    ))}
                  </ul>
                </Section>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};