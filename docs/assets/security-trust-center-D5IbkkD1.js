var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Trust Center — where Vantage, which stores other companies' records,
 * explains how it keeps them.
 *
 * Frame: LayoutHeader (mark, links, report) | LayoutContent, one scrolling
 * page: the vault, ninety days, papers, other companies, answers, bounty.
 *
 * The hero is a wall of safe deposit boxes and one of them is yours. Write in
 * it, then see it as four different people would: you, someone who works
 * here, a thief with the disk, the customer next door. The thief's view is
 * the real thing. The note is locked with AES-256 in the browser and those
 * are its bytes.
 *
 * Responsive contract:
 * - >=1040px: words beside the wall (yours moves to its edge below 1280px), papers four across, answers beside their
 *   search.
 * - 641-1039px: words above the wall, papers two by two.
 * - <=640px: yours fills most of a five-box wall that sits above the choices,
 *   rows stack, links move to a menu.
 *
 * Container policy: no cards. The boxes and the papers are pictures, and
 * everything else is ruled rows.
 *
 * Fixture policy: ninety fixed days, six companies, twelve answers, one fixed
 * demo key. No network, clocks, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, CopyIcon, DownloadIcon, MenuIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Viewer = 'you' | 'us' | 'thief' | 'neighbor';
const VIEWERS: {id: Viewer; label: string; says: string}[] = [
  {id: 'you', label: 'You', says: 'Your key opens it. Change what it says and lock it again.'},
  {id: 'us', label: 'Someone who works here', says: 'We do not have your key. Even to fix a jammed lock, two of us must agree, it lasts 42 minutes, and you get an email.'},
  {id: 'thief', label: 'A thief with the disk', says: 'This is your note as it sits on our disk. Your browser just locked it with AES-256, the same way we do.'},
  {id: 'neighbor', label: 'The customer next door', says: 'Every customer has a different key. Theirs opens their box and does nothing to yours.'},
];
const FIRST_NOTE = 'March payroll is $418,200. Dana gets a raise and does not know yet.';
const NOTE_MAX = 90;

/** Ninety days that end on December 22. */
const MONTHS = [
  {name: 'September', from: 24, days: 7},
  {name: 'October', from: 1, days: 31},
  {name: 'November', from: 1, days: 30},
  {name: 'December', from: 1, days: 22},
];
const DAYS = MONTHS.flatMap(month => Array.from({length: month.days}, (_, i) => \`\${month.name} \${month.from + i}\`));
interface Trouble {
  minutes: number;
  lead: string;
  log: {time: string; text: string}[];
}
const TROUBLE: Record<string, Trouble> = {
  'October 17': {
    minutes: 35,
    lead: 'We planned this one and told you two weeks before.',
    log: [
      {time: '2:00 am', text: 'We stopped new writes in Virginia to move to larger disks.'},
      {time: '2:21 am', text: 'Everything was copied and checked against the old disks.'},
      {time: '2:35 am', text: 'Writes were back. Reading never stopped.'},
    ],
  },
  'November 12': {
    minutes: 41,
    lead: 'We broke this. About one upload in nine failed and had to be sent again.',
    log: [
      {time: '2:06 pm', text: 'An update went out with a limit set too low.'},
      {time: '2:09 pm', text: 'Our own checks called the engineer on duty.'},
      {time: '2:47 pm', text: 'We put the old version back. No data was lost.'},
      {time: 'Next day', text: 'Updates now go to one box in a hundred first.'},
    ],
  },
};
const LOST = Object.values(TROUBLE).reduce((sum, item) => sum + item.minutes, 0);
const UPTIME = (100 - (LOST / (90 * 24 * 60)) * 100).toFixed(2);

interface Paper {
  id: string;
  code: string;
  name: string;
  about: string;
  /** Papers that name our weak spots go out by email. The rest are open. */
  isOpen: boolean;
  file: string;
  color: string;
  petals: number;
}
const PAPERS: Paper[] = [
  {id: 'soc2', code: 'SOC 2', name: 'SOC 2, Type II', about: 'Meridian Assurance watched us for a year, to October 2026, and wrote down no exceptions.', isOpen: false, file: 'SOC 2 report', color: 'var(--vt-c1)', petals: 12},
  {id: 'iso', code: '27001', name: 'ISO 27001', about: 'Nordcert has certified us since 2023 and came back to check in May.', isOpen: true, file: 'ISO 27001 certificate', color: 'var(--vt-c2)', petals: 9},
  {id: 'dpa', code: 'GDPR', name: 'Data agreement', about: 'Already signed by us. Add your name and it is in force.', isOpen: true, file: 'data agreement', color: 'var(--vt-c3)', petals: 16},
  {id: 'baa', code: 'HIPAA', name: 'Health records', about: 'For hospitals and clinics. Your boxes sit on their own machines, with your own key.', isOpen: false, file: 'health records agreement', color: 'var(--vt-c4)', petals: 7},
];

type Region = 'eu' | 'us';
const COMPANIES: {id: string; name: string; does: string; sees: string; where: Record<Region, string>; canStop: boolean}[] = [
  {id: 'helios', name: 'Helios Cloud', does: 'Owns the machines', sees: 'locked boxes, and no keys', where: {eu: 'Frankfurt', us: 'Virginia'}, canStop: false},
  {id: 'stackwatch', name: 'Stackwatch', does: 'Tells us when something breaks', sees: 'error messages with your data taken out', where: {eu: 'Dublin', us: 'Oregon'}, canStop: false},
  {id: 'bluepost', name: 'Bluepost', does: 'Sends our email', sees: 'your people’s email addresses', where: {eu: 'Dublin', us: 'Ohio'}, canStop: true},
  {id: 'brightpay', name: 'Brightpay', does: 'Takes cards', sees: 'the name and number on your card', where: {eu: 'Amsterdam', us: 'San Francisco'}, canStop: true},
  {id: 'lexicon', name: 'Lexicon', does: 'Runs search', sees: 'only the fields you make searchable', where: {eu: 'Frankfurt', us: 'Virginia'}, canStop: true},
  {id: 'answerdesk', name: 'Answerdesk', does: 'Runs support chat', sees: 'what you type to support', where: {eu: 'Amsterdam', us: 'Austin'}, canStop: true},
];
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

const ANSWERS = [
  {q: 'Is data encrypted on its way to you?', a: 'Yes, with TLS 1.3. Older versions are turned off. Our own services prove who they are to each other before they talk.'},
  {q: 'Is data encrypted where it is stored?', a: 'Yes, with AES-256-GCM, on every disk, queue, and backup. Each customer has a separate key, and it changes every 90 days.'},
  {q: 'Where are the keys kept?', a: 'In hardware modules validated to FIPS 140-2 Level 3. Two people are needed to use a root key. You can bring your own key and take it away again.'},
  {q: 'How do your employees sign in?', a: 'Single sign-on with a hardware security key, for everyone. There are no shared accounts and no text message codes.'},
  {q: 'Who can reach production?', a: 'Nobody by default. An engineer asks, a second one agrees, and access ends by itself. The usual visit lasts 42 minutes.'},
  {q: 'How fast do you remove access when someone leaves?', a: 'Within 15 minutes. Every remaining permission is also reviewed four times a year.'},
  {q: 'Are customers kept apart?', a: 'Yes. Each customer has their own storage and their own key, and storage only accepts traffic from our front door, never from the internet.'},
  {q: 'How quickly do you fix serious holes?', a: 'Within 48 hours, and usually within 11. We scan every week and pay an outside firm to break in once a year.'},
  {q: 'Do you have backups, and do you test them?', a: 'We keep three live copies and can go back to any minute of the last 35 days. We practice a full restore four times a year. The last one took 22 minutes.'},
  {q: 'Do you check people before hiring them?', a: 'Yes, wherever the law allows it. People with more access are checked again every two years.'},
  {q: 'Are employees trained?', a: 'All 312 of them, when they join and every year after. We send a fake phishing email every six weeks.'},
  {q: 'How soon will you tell us about a breach?', a: 'Within 24 hours of knowing, by phone and by email, even if we do not have all the facts yet.'},
];

const BOUNTY = [
  {pay: '$12,000', what: 'You opened someone else’s box'},
  {pay: '$5,000', what: 'You got past the front door'},
  {pay: '$1,500', what: 'You made us send something we should not'},
  {pay: '$250', what: 'It is small, but it worked'},
];
const MAIL = 'security@vantage.example';
const FINGERPRINT = '7A31 9C4E 02BD 55F1 8E60 4D2A C9F3 1B77 D480 62E5';

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#A8123D, #FF93AB)',
  '--color-text-accent': 'light-dark(#A8123D, #FFA3B7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #36081A)',
  '--color-accent-muted': 'light-dark(rgba(168, 18, 61, 0.1), rgba(255, 147, 171, 0.18))',
  '--color-background-body': 'light-dark(#FFFBFA, #150D10)',
  '--color-background-surface': 'light-dark(#FFFFFF, #26181D)',
  '--color-background-card': 'light-dark(#FFFFFF, #26181D)',
  '--color-text-secondary': 'light-dark(#6B5259, #BFA8AF)',
  '--vt-wall': 'light-dark(#F8BAC7, #3A1522)',
  '--vt-ink': 'light-dark(#47091F, #FFE4EA)',
  '--vt-door': 'light-dark(#F4A3B5, #6B2B40)',
  '--vt-lit': 'light-dark(#FCCBD5, #864057)',
  '--vt-edge': 'light-dark(#CF7189, #2A0D17)',
  '--vt-brass': 'light-dark(#EDB23C, #D9A03A)',
  '--vt-brass-edge': 'light-dark(#B77A12, #8A5E12)',
  '--vt-hole': '#3A0A1A',
  '--vt-deep': 'light-dark(#5C0F2A, #3A1522)',
  '--vt-calm': 'light-dark(#F0C3CD, #55303C)',
  '--vt-c1': 'light-dark(#A8123D, #FF93AB)',
  '--vt-c2': 'light-dark(#A56A00, #F0B848)',
  '--vt-c3': 'light-dark(#12686B, #66C9C4)',
  '--vt-c4': 'light-dark(#3E57A8, #9DB2F5)',
} as CSSProperties;

/** Controls that sit on the pink wall. */
const onWall = {'--color-text-primary': 'var(--vt-ink)', '--color-accent': 'var(--vt-ink)', '--color-on-accent': 'var(--vt-wall)'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--vt-wall)', color: 'var(--vt-ink)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 720, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- the vault ----
  vault: {position: 'relative', overflow: 'hidden', height: {default: 732, [STACK]: 'auto'}, backgroundColor: 'var(--vt-wall)', color: 'var(--vt-ink)'},
  say: {position: 'relative', paddingBlockStart: {default: 32, [PHONE]: 10}},
  sayIn: {maxWidth: {default: 432, [STACK]: 640}},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 84, [PHONE]: 53}, lineHeight: {default: '80px', [PHONE]: '51px'}, fontWeight: 740, letterSpacing: '-0.062em', textWrap: 'balance'},
  ask: {margin: 0, marginBlockStart: {default: 28, [PHONE]: 18}, marginBlockEnd: 8, color: 'inherit', fontSize: 18, lineHeight: '26px', fontWeight: 660, letterSpacing: '-0.015em'},
  viewers: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 4},
  viewer: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', '@media (hover: hover)': 'var(--vt-door)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 18,
    letterSpacing: '-0.01em',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--vt-ink)',
    outlineOffset: 2,
  },
  viewerOn: {backgroundColor: {default: 'var(--vt-ink)', ':hover': 'var(--vt-ink)'}, color: 'var(--vt-wall)', fontWeight: 620},
  says: {margin: 0, marginBlockStart: 18, color: 'inherit', fontSize: 17, lineHeight: '26px', textWrap: 'pretty', minHeight: {default: 104, [PHONE]: 104}},
  wall: {position: {default: 'absolute', [STACK]: 'relative'}, insetBlockStart: 0, insetInlineStart: {default: 'max(556px, calc(50% - 164px))', [STACK]: 0}, marginBlockStart: {default: 0, [STACK]: 20}, marginInline: {default: 0, [STACK]: 'auto', [PHONE]: 'calc(50% - 195px)'}},
  wallArt: {display: 'block', overflow: 'visible'},
  sheet: {position: 'absolute', boxSizing: 'border-box', backgroundColor: '#FFF8EA', color: '#47091F', colorScheme: 'light', boxShadow: '0 10px 18px rgba(0, 0, 0, 0.34)', overflow: 'hidden'},
  note: {display: 'block', width: '100%', height: '100%', boxSizing: 'border-box', padding: {default: 24, [PHONE]: 16}, margin: 0, borderWidth: 0, resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: 29, [PHONE]: 21}, lineHeight: {default: '38px', [PHONE]: '28px'}, fontWeight: 600, letterSpacing: '-0.03em', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: '#A8123D', outlineOffset: -3},
  cipher: {height: '100%', boxSizing: 'border-box', padding: {default: 24, [PHONE]: 16}, fontFamily: 'var(--font-family-code)', fontSize: {default: 17, [PHONE]: 13}, lineHeight: {default: '26px', [PHONE]: '19px'}, overflowWrap: 'anywhere', color: '#47091F'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 940},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 600, textWrap: 'pretty'},
  headRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- ninety days ----
  days: {display: 'flex', alignItems: 'flex-end', height: {default: 196, [PHONE]: 150}, marginBlockStart: 28, borderRadius: 4},
  day: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-end',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    padding: 0,
    paddingInline: {default: 1.5, [PHONE]: 0.5},
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
  },
  dayFill: {width: '100%', borderRadius: {default: 3, [PHONE]: 1.5}, backgroundColor: 'var(--vt-calm)'},
  dayBad: {backgroundColor: 'var(--color-accent)'},
  dayPlanned: {backgroundColor: 'var(--vt-brass)'},
  dayOn: {backgroundColor: 'var(--color-text-primary)'},
  axis: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 10, paddingBlockEnd: 24, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', color: 'var(--color-text-secondary)', fontSize: 15},
  story: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 392px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 16, marginBlockStart: 28, minHeight: {default: 176, [STACK]: 0}},
  storyDay: {margin: 0, color: 'inherit', fontSize: {default: 32, [PHONE]: 27}, lineHeight: 1.15, fontWeight: 700, letterSpacing: '-0.042em'},
  storyMinutes: {fontSize: 17, color: 'var(--color-text-secondary)', marginBlockStart: 4},
  storyLead: {margin: 0, marginBlockEnd: 12, color: 'inherit', fontSize: 20, lineHeight: '28px', fontWeight: 620, letterSpacing: '-0.02em', textWrap: 'pretty'},
  log: {margin: 0, padding: 0, listStyle: 'none'},
  logLine: {display: 'grid', gridTemplateColumns: {default: '112px minmax(0, 1fr)', [PHONE]: '84px minmax(0, 1fr)'}, gap: 12, paddingBlock: 5, fontSize: 17, lineHeight: '26px', fontVariantNumeric: 'tabular-nums'},

  // ---- papers ----
  papers: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [STACK]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 48, marginBlockStart: 44},
  paper: {display: {default: 'grid', [PHONE]: 'grid'}, gridTemplateColumns: {default: 'minmax(0, 1fr)', [PHONE]: '104px minmax(0, 1fr)'}, gridTemplateRows: {default: 'auto 1fr', [PHONE]: 'auto'}, columnGap: 18, rowGap: 18, alignItems: 'start'},
  seal: {display: 'block', width: {default: 'min(240px, 100%)', [PHONE]: 104}, height: 'auto', marginInlineStart: {default: -6, [PHONE]: -4}},
  sealText: {fontFamily: 'var(--font-family-body)', fontWeight: 760, letterSpacing: '-0.04em', textAnchor: 'middle'},
  paperText: {display: 'grid', gridTemplateRows: {default: 'auto 1fr auto', [PHONE]: 'auto'}, justifyItems: 'start', height: {default: '100%', [PHONE]: 'auto'}},
  paperName: {margin: 0, color: 'inherit', fontSize: 24, lineHeight: '30px', fontWeight: 690, letterSpacing: '-0.036em'},
  paperAbout: {margin: 0, marginBlockStart: 6, marginBlockEnd: 16, color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '25px', textWrap: 'pretty'},

  // ---- other companies ----
  companies: {margin: 0, marginBlockStart: 28, padding: 0, listStyle: 'none'},
  company: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1.3fr) minmax(0, 1.5fr) minmax(0, 0.7fr) 132px', [STACK]: 'minmax(0, 1fr) minmax(0, 1.2fr) 132px', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: {default: 32, [PHONE]: 16},
    rowGap: 4,
    minHeight: 76,
    paddingBlock: {default: 10, [PHONE]: 14},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  companyName: {fontSize: 21, lineHeight: '28px', fontWeight: 670, letterSpacing: '-0.03em'},
  companySees: {fontSize: 17, lineHeight: '25px', textWrap: 'pretty', gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  companyWhere: {fontSize: 17, display: {default: 'block', [STACK]: 'none'}},
  whereInline: {display: {default: 'none', [STACK]: 'block'}},
  companyOff: {opacity: 0.55},
  struck: {textDecorationLine: 'line-through'},
  companyEnd: {display: 'flex', justifyContent: 'flex-end'},

  // ---- answers ----
  answers: {display: 'grid', gridTemplateColumns: {default: '392px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28, alignItems: 'start'},
  tools: {display: 'grid', gap: 14, justifyItems: 'start', marginBlockStart: 24},
  answer: {borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', paddingBlock: 12},
  q: {fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '32px', [PHONE]: '26px'}, fontWeight: 620, letterSpacing: '-0.02em', textAlign: 'start'},
  a: {margin: 0, paddingBlockStart: 4, paddingBlockEnd: 12, maxWidth: 680, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  list: {minHeight: {default: 584, [STACK]: 0}},
  none: {display: 'grid', justifyItems: 'start', gap: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', paddingBlockStart: 20, fontSize: 18},

  // ---- bounty ----
  foot: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: 'var(--vt-deep)', color: '#FFDCE4', paddingBlockStart: {default: 80, [PHONE]: 52}, paddingBlockEnd: {default: 36, [PHONE]: 28}},
  footLead: {margin: 0, color: 'inherit', fontSize: {default: 84, [STACK]: 60, [PHONE]: 46}, lineHeight: 0.98, fontWeight: 740, letterSpacing: '-0.06em', textWrap: 'balance'},
  bounty: {margin: 0, marginBlockStart: {default: 44, [PHONE]: 28}, padding: 0, listStyle: 'none'},
  prize: {display: 'grid', gridTemplateColumns: {default: '392px minmax(0, 1fr)', [STACK]: '240px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'baseline', columnGap: 40, paddingBlock: {default: 12, [PHONE]: 12}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'rgba(255, 220, 228, 0.28)'},
  prizePay: {color: '#FFC75A', fontSize: {default: 46, [PHONE]: 36}, lineHeight: 1.1, fontWeight: 730, letterSpacing: '-0.055em'},
  prizeWhat: {fontSize: {default: 22, [PHONE]: 18}, lineHeight: {default: '30px', [PHONE]: '25px'}, letterSpacing: '-0.018em'},
  tell: {display: 'flex', flexWrap: 'wrap', gap: 10, marginBlockStart: 28},
  tellNote: {marginBlockStart: 16, fontSize: 17, lineHeight: '26px', maxWidth: 560, textWrap: 'pretty'},
  footEnd: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 8, marginBlockStart: {default: 64, [PHONE]: 40}},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},

  // ---- request ----
  form: {display: 'grid', gap: 18, paddingBlockStart: 4, paddingInline: 16, paddingBlockEnd: 8},
  formText: {margin: 0, color: 'inherit', fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  problem: {color: 'var(--color-text-error)', fontSize: 15, marginBlockStart: 4},
});

// ============= LOCKING =============

/** A demo key that never changes, so the same note always makes the same bytes. */
const DEMO_KEY = Uint8Array.from({length: 32}, (_, i) => (i * 73 + 41) % 256);
const DEMO_IV = Uint8Array.from({length: 12}, (_, i) => (i * 29 + 7) % 256);

async function lock(note: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', DEMO_KEY, 'AES-GCM', false, ['encrypt']);
  const bytes = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: DEMO_IV}, key, new TextEncoder().encode(note)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(' ');
}

function useLocked(note: string): string {
  const [locked, setLocked] = useState('');
  useEffect(() => {
    let isLive = true;
    // Browsers only offer this on secure pages.
    if (!window.crypto?.subtle) return;
    void lock(note || ' ').then(text => isLive && setLocked(text));
    return () => {
      isLive = false;
    };
  }, [note]);
  return locked;
}

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], {type: 'text/plain'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One clipboard, so only one thing is ever "Copied". */
function useCopy(): [string, (id: string, text: string) => void] {
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(''), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return [
    copied,
    (id, text) => {
      void navigator.clipboard?.writeText(text).catch(() => {});
      setCopied(id);
    },
  ];
}

// ============= THE VAULT =============

function Mark() {
  return (
    <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden>
      <rect width="26" height="28" rx="6" fill="var(--vt-ink)" />
      <path d="M13 6 a4.6 4.6 0 0 1 2.6 8.4 L17.4 22 H8.6 L10.4 14.4 A4.6 4.6 0 0 1 13 6 Z" fill="var(--vt-wall)" />
    </svg>
  );
}

interface Plan {
  /** One box. */
  w: number;
  h: number;
  cols: number;
  rows: number;
  /** Yours, in boxes: left, top, across, down. */
  yours: [number, number, number, number];
  next: [number, number];
}
const WIDE: Plan = {w: 152, h: 122, cols: 8, rows: 6, yours: [1, 1, 3, 3], next: [4, 2]};
/** Small laptops have no room for the column on the left. */
const MIDDLE: Plan = {w: 152, h: 122, cols: 6, rows: 6, yours: [0, 1, 3, 3], next: [1, 4]};
const NARROW: Plan = {w: 78, h: 70, cols: 5, rows: 5, yours: [0, 1, 4, 4], next: [4, 2]};

function Keyhole({x, y, r}: {x: number; y: number; r: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${r / 12})\`}>
      <circle r="12" fill="var(--vt-brass)" stroke="var(--vt-brass-edge)" strokeWidth="2" />
      <path d="M0 -6 a3.6 3.6 0 0 1 2 6.6 L3 7 H-3 L-2 0.6 A3.6 3.6 0 0 1 0 -6 Z" fill="var(--vt-hole)" />
    </g>
  );
}

function SmallBox({x, y, w, h, number, isOpen}: {x: number; y: number; w: number; h: number; number: number; isOpen: boolean}) {
  const k = w / 152;
  const inset = 4 * k;
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <rect x={inset} y={inset} width={w - inset * 2} height={h - inset * 2} rx={6 * k} fill={isOpen ? 'var(--vt-hole)' : 'var(--vt-door)'} stroke="var(--vt-edge)" strokeWidth={2 * k} />
      {isOpen ? (
        <g>
          <rect x={w * 0.17} y={h * 0.2} width={w * 0.66} height={h * 0.6} fill="#FFF8EA" />
          <path d={\`M\${w * 0.26} \${h * 0.36} H\${w * 0.74} M\${w * 0.26} \${h * 0.5} H\${w * 0.68} M\${w * 0.26} \${h * 0.64} H\${w * 0.5}\`} stroke="#CF7189" strokeWidth={5 * k} strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d={\`M\${12 * k} \${h - 12 * k} V\${12 * k} H\${w - 12 * k}\`} fill="none" stroke="var(--vt-lit)" strokeWidth={3 * k} strokeLinecap="round" strokeLinejoin="round" />
          <text x={w / 2} y={h * 0.36} textAnchor="middle" fontSize={Math.max(12, 17 * k)} fontWeight="680" fill="var(--vt-ink)" opacity="0.78">
            {number}
          </text>
          <Keyhole x={w / 2} y={h * 0.65} r={13 * Math.max(k, 0.68)} />
        </g>
      )}
    </g>
  );
}

function BigDoor({w, h, locks}: {w: number; h: number; locks: number}) {
  const spread = locks === 2 ? w * 0.17 : 0;
  return (
    <g>
      <rect x="5" y="5" width={w - 10} height={h - 10} rx="10" fill="var(--vt-door)" stroke="var(--vt-edge)" strokeWidth="3" />
      <rect x="24" y="24" width={w - 48} height={h - 48} rx="6" fill="none" stroke="var(--vt-edge)" strokeWidth="3" />
      <path d={\`M29 \${h - 30} V29 H\${w - 30}\`} fill="none" stroke="var(--vt-lit)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <text x={w / 2} y={h * 0.32} textAnchor="middle" fontSize={h * 0.15} fontWeight="730" letterSpacing="-0.04em" fill="var(--vt-ink)">
        1210
      </text>
      {locks === 2 && <Keyhole x={w / 2 - spread} y={h * 0.62} r={h * 0.105} />}
      <Keyhole x={w / 2 + spread} y={h * 0.62} r={h * 0.105} />
    </g>
  );
}

function Wall({viewer, note, locked, plan, onNote}: {viewer: Viewer; note: string; locked: string; plan: Plan; onNote: (note: string) => void}) {
  const {w, h, cols, rows, yours, next} = plan;
  const [left, top, across, down] = yours;
  const bigW = across * w;
  const bigH = down * h;
  const isOpen = viewer === 'you' || viewer === 'thief';
  const swing = Math.min(w * 0.82, 116);
  const boxes = Array.from({length: cols * rows}, (_, i) => ({col: i % cols, row: Math.floor(i / cols)})).filter(({col, row}) => col < left || col >= left + across || row < top || row >= top + down);
  const inset = w > 100 ? 26 : 16;
  return (
    <div style={{width: cols * w, height: rows * h}} {...stylex.props(s.wall)}>
      <svg aria-hidden width={cols * w} height={rows * h} viewBox={\`0 0 \${cols * w} \${rows * h}\`} {...stylex.props(s.wallArt)}>
        {boxes.map(({col, row}, i) => (
          <SmallBox key={\`\${col}-\${row}\`} x={col * w} y={row * h} w={w} h={h} number={i < 9 ? 1201 + i : 1202 + i} isOpen={viewer === 'neighbor' && col === next[0] && row === next[1]} />
        ))}
        <g transform={\`translate(\${left * w} \${top * h})\`}>
          {isOpen ? (
            <>
              <rect x="5" y="5" width={bigW - 10} height={bigH - 10} rx="8" fill="var(--vt-hole)" stroke="var(--vt-edge)" strokeWidth="3" />
              <g transform={viewer === 'thief' ? \`rotate(9 \${bigW} \${bigH})\` : undefined}>
                <path d={\`M\${bigW - 2} 6 L\${bigW + swing} 26 V\${bigH - 14} L\${bigW - 2} \${bigH - 6} Z\`} fill="var(--vt-door)" stroke="var(--vt-edge)" strokeWidth="3" strokeLinejoin="round" />
                <path d={\`M\${bigW + 9} 22 L\${bigW + swing - 13} 39 V\${bigH - 29} L\${bigW + 9} \${bigH - 21} Z\`} fill="none" stroke="var(--vt-lit)" strokeWidth="4" strokeLinejoin="round" />
                <Keyhole x={bigW + swing * 0.62} y={bigH * 0.53} r={w > 100 ? 17 : 12} />
              </g>
            </>
          ) : (
            <BigDoor w={bigW} h={bigH} locks={viewer === 'us' ? 2 : 1} />
          )}
        </g>
      </svg>
      {isOpen && (
        <div style={{left: left * w + inset, top: top * h + inset, width: bigW - inset * 2, height: bigH - inset * 2}} {...stylex.props(s.sheet)}>
          {viewer === 'you' ? (
            <textarea aria-label="Your note" value={note} maxLength={NOTE_MAX} spellCheck={false} onChange={event => onNote(event.target.value)} {...stylex.props(s.note)} />
          ) : (
            <div {...stylex.props(s.cipher)}>{locked || 'Your browser will not lock things on a page that is not secure.'}</div>
          )}
        </div>
      )}
    </div>
  );
}

function Vault({vaultRef}: {vaultRef: RefObject<HTMLElement | null>}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isMiddle = useMediaQuery('(min-width: 1040px) and (max-width: 1279px)');
  const [viewer, setViewer] = useState<Viewer>('you');
  const [note, setNote] = useState(FIRST_NOTE);
  const locked = useLocked(note);
  const says = VIEWERS.find(item => item.id === viewer)?.says;
  // On a phone the box sits above the choices, so a press changes something you can see.
  const wall = <Wall viewer={viewer} note={note} locked={locked} plan={isPhone ? NARROW : isMiddle ? MIDDLE : WIDE} onNote={setNote} />;
  return (
    <section ref={vaultRef} {...stylex.props(s.vault)}>
      <div {...stylex.props(s.wrap, s.say)}>
        <div {...stylex.props(s.sayIn)}>
          <h1 {...stylex.props(s.h1)}>Everyone gets their own lock</h1>
          {isPhone && wall}
          <p id="vault-who" {...stylex.props(s.ask)}>
            Who is trying to read your note?
          </p>
          <div role="group" aria-labelledby="vault-who" {...stylex.props(s.viewers)}>
            {VIEWERS.map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === viewer} onClick={() => setViewer(item.id)} {...stylex.props(s.viewer, item.id === viewer && s.viewerOn)}>
                {item.label}
              </button>
            ))}
          </div>
          <p role="status" {...stylex.props(s.says)}>
            {says}
          </p>
        </div>
      </div>
      {!isPhone && wall}
    </section>
  );
}

// ============= NINETY DAYS =============

function Ninety() {
  const [open, setOpen] = useState('November 12');
  const daysRef = useRef<HTMLDivElement>(null);
  const trouble = TROUBLE[open];
  const move = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = Math.max(0, Math.min(DAYS.length - 1, DAYS.indexOf(open) + step));
    setOpen(DAYS[at]);
    (daysRef.current?.children[at] as HTMLElement | undefined)?.focus();
  };
  return (
    <>
      <h2 {...stylex.props(s.h2)}>Ninety days, two of them bad</h2>
      <p {...stylex.props(s.sub)}>We were up {UPTIME}% of the time. Press any day.</p>
      <div ref={daysRef} role="group" aria-label="The last ninety days" onKeyDown={move} {...stylex.props(s.days)}>
        {DAYS.map(day => {
          const minutes = TROUBLE[day]?.minutes ?? 0;
          const isOn = day === open;
          return (
            <button key={day} type="button" title={day} aria-label={minutes ? \`\${day}, \${minutes} minutes lost\` : \`\${day}, no trouble\`} aria-pressed={isOn} tabIndex={isOn ? 0 : -1} onClick={() => setOpen(day)} {...stylex.props(s.day)}>
              <span style={{height: minutes ? \`\${(minutes / 41) * 100}%\` : '18%'}} {...stylex.props(s.dayFill, minutes > 0 && (day === 'October 17' ? s.dayPlanned : s.dayBad), isOn && !minutes && s.dayOn)} />
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.axis)}>
        <span>{DAYS[0]}</span>
        <span>{DAYS[DAYS.length - 1]}</span>
      </div>
      <div aria-live="polite" {...stylex.props(s.story)}>
        <div>
          <h3 {...stylex.props(s.storyDay)}>{open}</h3>
          <div {...stylex.props(s.storyMinutes)}>{trouble ? \`\${trouble.minutes} minutes\` : 'All 24 hours'}</div>
        </div>
        <div>
          <p {...stylex.props(s.storyLead)}>{trouble ? trouble.lead : 'Nothing went wrong.'}</p>
          {trouble && (
            <ul {...stylex.props(s.log)}>
              {trouble.log.map(line => (
                <li key={line.time} {...stylex.props(s.logLine)}>
                  <span {...stylex.props(s.quiet)}>{line.time}</span>
                  <span>{line.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

// ============= PAPERS =============

/** One closed line that waves around a circle, like the engraving on a banknote. */
function wave(radius: number, depth: number, petals: number, turn: number): string {
  const points = Array.from({length: 361}, (_, i) => {
    const angle = (i / 360) * Math.PI * 2;
    const r = radius + depth * Math.cos(petals * angle + turn);
    return \`\${(100 + r * Math.cos(angle)).toFixed(1)} \${(100 + r * Math.sin(angle)).toFixed(1)}\`;
  });
  return \`M\${points.join(' L')} Z\`;
}
const TURNS = [0, 1, 2, 3, 4, 5].map(i => (i / 6) * Math.PI * 2);

function Seal({paper}: {paper: Paper}) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={\`\${paper.code} seal\`} {...stylex.props(s.seal)}>
      <g fill="none" stroke={paper.color} strokeWidth="0.9">
        {TURNS.map(turn => (
          <path key={\`o\${turn}\`} d={wave(80, 14, paper.petals, turn)} />
        ))}
        {TURNS.map(turn => (
          <path key={\`i\${turn}\`} d={wave(55, 11, paper.petals * 2, turn)} />
        ))}
        <circle cx="100" cy="100" r="96" strokeWidth="1.8" />
      </g>
      <circle cx="100" cy="100" r="41" fill={paper.color} />
      <text x="100" y="107" fontSize="21" fill="var(--color-background-body)" {...stylex.props(s.sealText)}>
        {paper.code}
      </text>
    </svg>
  );
}

function Papers({sent, onAsk}: {sent: Record<string, string>; onAsk: (id: string) => void}) {
  const [saved, setSaved] = useState<string[]>([]);
  return (
    <div {...stylex.props(s.papers)}>
      {PAPERS.map(paper => {
        const isSaved = saved.includes(paper.id);
        return (
          <div key={paper.id} {...stylex.props(s.paper)}>
            <Seal paper={paper} />
            <div {...stylex.props(s.paperText)}>
              <h3 {...stylex.props(s.paperName)}>{paper.name}</h3>
              <p {...stylex.props(s.paperAbout)}>{paper.about}</p>
              {paper.isOpen ? (
                <Button
                  variant="secondary"
                  label={isSaved ? 'Saved' : 'Download'}
                  icon={<Icon icon={isSaved ? CheckIcon : DownloadIcon} size="sm" color="inherit" />}
                  onClick={() => {
                    save(\`vantage-\${paper.id}.txt\`, \`Vantage\\n\${paper.name}\\n\\n\${paper.about}\\n\`);
                    setSaved(now => [...now, paper.id]);
                  }}
                />
              ) : (
                <Button variant={sent[paper.id] ? 'secondary' : 'primary'} label={sent[paper.id] ? 'Sent' : 'Email it to me'} icon={sent[paper.id] ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} onClick={() => onAsk(paper.id)} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Request({paper, sentTo, onSent, onClose}: {paper: Paper; sentTo: string; onSent: (email: string) => void; onClose: () => void}) {
  const [email, setEmail] = useState('');
  const [isAgreed, setIsAgreed] = useState(false);
  const [problem, setProblem] = useState<'' | 'email' | 'agree'>('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setProblem('email');
    else if (!isAgreed) setProblem('agree');
    else onSent(email.trim());
  };
  return (
    <>
      <DialogHeader title={sentTo ? 'On its way' : \`Get the \${paper.file}\`} onOpenChange={onClose} />
      {sentTo ? (
        <div {...stylex.props(s.form)}>
          <p role="status" {...stylex.props(s.formText)}>
            We sent it to {sentTo}. The link works for seven days, and every page has your address on it.
          </p>
          <div {...stylex.props(s.formEnd)}>
            <Button variant="primary" label="Done" onClick={onClose} />
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={submit} {...stylex.props(s.form)}>
          <p {...stylex.props(s.formText)}>It describes how we could be attacked, so we like to know who has a copy.</p>
          <TextInput label="Work email" type="email" placeholder="you@company.com" value={email} onChange={value => (setEmail(value), setProblem(''))} status={problem === 'email' ? {type: 'error', message: 'We need a full email address.'} : undefined} autoComplete="email" size="lg" width="100%" />
          <div>
            <CheckboxInput label="I will not pass it on outside my company" value={isAgreed} onChange={value => (setIsAgreed(value), setProblem(''))} />
            {problem === 'agree' && (
              <div role="alert" {...stylex.props(s.problem)}>
                Tick this and we will send it.
              </div>
            )}
          </div>
          <div {...stylex.props(s.formEnd)}>
            <Button variant="ghost" label="Cancel" onClick={onClose} />
            <Button type="submit" variant="primary" label="Email it to me" />
          </div>
        </form>
      )}
    </>
  );
}

// ============= OTHER COMPANIES =============

function Companies() {
  const [region, setRegion] = useState<Region>('eu');
  const [off, setOff] = useState<string[]>([]);
  const count = COMPANIES.length - off.length;
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <div>
          <h2 {...stylex.props(s.h2)}>{COUNT[count]} other companies help us</h2>
          <p {...stylex.props(s.sub)}>Turn off what you do not use and they never see a thing.</p>
        </div>
        <SegmentedControl label="Where your data stays" value={region} onChange={value => setRegion(value as Region)}>
          <SegmentedControlItem value="eu" label="Europe" />
          <SegmentedControlItem value="us" label="United States" />
        </SegmentedControl>
      </div>
      <ul {...stylex.props(s.companies)}>
        {COMPANIES.map(company => {
          const isOff = off.includes(company.id);
          return (
            <li key={company.id} {...stylex.props(s.company)}>
              <div {...stylex.props(isOff && s.companyOff)}>
                <div {...stylex.props(s.companyName, isOff && s.struck)}>{company.name}</div>
                <div {...stylex.props(s.quiet)}>{company.does}</div>
              </div>
              <div {...stylex.props(s.companySees, isOff && s.companyOff)}>
                {isOff ? 'Sees nothing' : \`Sees \${company.sees}\`}
                {!isOff && <span {...stylex.props(s.whereInline, s.quiet)}>In {company.where[region]}</span>}
              </div>
              <div {...stylex.props(s.companyWhere, s.quiet)}>{isOff ? '' : company.where[region]}</div>
              <div {...stylex.props(s.companyEnd)}>
                {company.canStop ? (
                  <Switch label={\`Use \${company.name}\`} isLabelHidden value={!isOff} onChange={isOn => setOff(now => (isOn ? now.filter(id => id !== company.id) : [...now, company.id]))} />
                ) : (
                  <span {...stylex.props(s.quiet)}>Always on</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ============= ANSWERS =============

function Answers({copied, onCopy}: {copied: string; onCopy: (id: string, text: string) => void}) {
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const found = ANSWERS.filter(item => \`\${item.q} \${item.a}\`.toLowerCase().includes(words));
  return (
    <div {...stylex.props(s.answers)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Answers for your security form</h2>
        <div {...stylex.props(s.tools)}>
          <TextInput label="Search the answers" isLabelHidden placeholder="Try backups, or keys" startIcon={SearchIcon} size="lg" value={query} onChange={setQuery} hasClear width="100%" />
          <Button
            variant="primary"
            label={copied === 'answers' ? 'Copied' : found.length === ANSWERS.length ? 'Copy all twelve' : \`Copy \${found.length === 1 ? 'this one' : \`these \${found.length}\`}\`}
            icon={<Icon icon={copied === 'answers' ? CheckIcon : CopyIcon} size="sm" color="inherit" />}
            isDisabled={!found.length}
            onClick={() => onCopy('answers', found.map(item => \`\${item.q}\\n\${item.a}\`).join('\\n\\n'))}
          />
        </div>
      </div>
      <div {...stylex.props(s.list)}>
        {found.map((item, i) => (
          <div key={\`\${item.q}-\${words && 'found'}\`} {...stylex.props(s.answer)}>
            <Collapsible defaultIsOpen={i === 0 || (words.length > 0 && found.length < 4)} trigger={<span {...stylex.props(s.q)}>{item.q}</span>}>
              <p {...stylex.props(s.a)}>{item.a}</p>
            </Collapsible>
          </div>
        ))}
        {!found.length && (
          <div role="status" {...stylex.props(s.none)}>
            We have not written that one down yet. Ask us and we will answer today.
            <Button variant="secondary" label={copied === 'mail' ? 'Copied' : \`Copy \${MAIL}\`} icon={<Icon icon={copied === 'mail' ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => onCopy('mail', MAIL)} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function SecurityTrustCenter() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [asking, setAsking] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});
  const [copied, copy] = useCopy();
  const vaultRef = useRef<HTMLElement>(null);
  const daysRef = useRef<HTMLElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const companyRef = useRef<HTMLElement>(null);
  const answerRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Uptime', onClick: () => go(daysRef)},
    {label: 'Papers', onClick: () => go(paperRef)},
    {label: 'Who sees it', onClick: () => go(companyRef)},
    {label: 'Answers', onClick: () => go(answerRef)},
  ];
  const paper = PAPERS.find(item => item.id === asking);
  const onDeep = {colorScheme: 'dark', '--color-accent': '#FFC75A', '--color-on-accent': '#3A0A1A', '--color-text-primary': '#FFDCE4'} as CSSProperties;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div style={onWall} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                Vantage
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="SOC 2 report" onClick={() => setAsking('soc2')} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <Vault vaultRef={vaultRef} />

              <section ref={daysRef} {...stylex.props(s.wrap, s.section)}>
                <Ninety />
              </section>

              <section ref={paperRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Other people checked</h2>
                <Papers sent={sent} onAsk={setAsking} />
              </section>

              <section ref={companyRef} {...stylex.props(s.wrap, s.section)}>
                <Companies />
              </section>

              <section ref={answerRef} {...stylex.props(s.wrap, s.section)}>
                <Answers copied={copied} onCopy={copy} />
              </section>
            </main>

            <footer {...stylex.props(s.foot)}>
              <div style={onDeep} {...stylex.props(s.wrap)}>
                <h2 {...stylex.props(s.footLead)}>Break in and we pay you</h2>
                <ul {...stylex.props(s.bounty)}>
                  {BOUNTY.map(item => (
                    <li key={item.pay} {...stylex.props(s.prize)}>
                      <span {...stylex.props(s.prizePay)}>{item.pay}</span>
                      <span {...stylex.props(s.prizeWhat)}>{item.what}</span>
                    </li>
                  ))}
                </ul>
                <div {...stylex.props(s.tell)}>
                  <Button variant="primary" label={copied === 'mail' ? 'Copied' : MAIL} icon={<Icon icon={copied === 'mail' ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => copy('mail', MAIL)} />
                  <Button variant="secondary" label={copied === 'pgp' ? 'Copied' : 'PGP fingerprint'} icon={<Icon icon={copied === 'pgp' ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => copy('pgp', FINGERPRINT)} />
                </div>
                <p {...stylex.props(s.tellNote)}>We answer within a day. Use your own account, take only what you need to prove it, and we will thank you instead of calling a lawyer.</p>
                <div {...stylex.props(s.footEnd)}>
                  <span>Vantage keeps records for 2,300 companies.</span>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['Main site', 'Status', 'Privacy', 'Terms'].map(link => (
                      <a key={link} href="#security-trust-center" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog isOpen={Boolean(paper)} onOpenChange={() => setAsking(null)} width={480} purpose="form" aria-label="Get a copy">
        {paper && <Request key={paper.id} paper={paper} sentTo={sent[paper.id] ?? ''} onSent={email => setSent(now => ({...now, [paper.id]: email}))} onClose={() => setAsking(null)} />}
      </Dialog>
    </div>
  );
}
`;export{e as default};