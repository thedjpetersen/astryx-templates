var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Public Records Console: answer the public on time, and hide only what the law
 * says to hide.
 *
 * Frame: LayoutHeader (mark, city, open or sent) | LayoutPanel start 312: every
 * request with its days left as a ring | LayoutContent: the legal clock and the
 * documents themselves | LayoutPanel end 336: what goes out, the bill, send.
 *
 * The documents are real text. Yellow marks are suggestions; click one to black
 * it out, click again to show it. The packet, the page count, the bill and the
 * send button follow every click. Asking the requester a question stops the
 * clock; the law also allows ten more days once.
 *
 * Responsive contract:
 * - >=1200px: list, documents, packet.
 * - 900 to 1199px: the packet follows the documents.
 * - <900px: the list becomes a row of rings that scrolls sideways.
 *
 * Container policy: only the pages of a document are drawn as sheets.
 *
 * Color policy: navy is the accent. Black means hidden and is used for nothing
 * else. Ochre is due within three working days, red is past due.
 *
 * Fixture policy: invented city, people and documents. Today is July 7, 2026.
 */

import {useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';

// ============= WORKING DAYS, from Tuesday, July 7, 2026 =============

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS: [string, number][] = [['Jun', 30], ['Jul', 31], ['Aug', 31], ['Sep', 30]];

function workday(count: number): string {
  let left = Math.abs(count);
  const step = count < 0 ? -1 : 1;
  let weekday = 2;
  let day = 30 + 7;
  while (left > 0) {
    day += step;
    weekday = (weekday + step + 7) % 7;
    if (weekday !== 0 && weekday !== 6) left -= 1;
  }
  let month = 0;
  while (day > MONTHS[month][1]) {
    day -= MONTHS[month][1];
    month += 1;
  }
  return \`\${WEEK[weekday]}, \${MONTHS[month][0]} \${day}\`;
}

const plural = (count: number, one: string, many = \`\${one}s\`) => \`\${count} \${count === 1 ? one : many}\`;

// ============= DOCUMENTS =============

/**
 * In the text, {p:words} is a suggestion and {P:words} is already blacked out.
 * p privacy, m police methods, d draft advice, t trade secret.
 */
type Reason = 'p' | 'm' | 'd' | 't';

const REASONS: Record<Reason, {name: string; code: string}> = {
  p: {name: 'Private details', code: '(b)(6)'},
  m: {name: 'Police methods', code: '(b)(7)'},
  d: {name: 'Draft advice', code: '(b)(5)'},
  t: {name: 'Trade secrets', code: '(b)(4)'},
};

interface Page {
  from: string;
  title: string;
  fields: [string, string][];
  body: string[];
}

interface Doc {
  id: string;
  name: string;
  pages: Page[];
}

interface Request {
  id: string;
  title: string;
  short: string;
  who: string;
  asked: string;
  used: number;
  /** Days the clock stood still, and after which working day. */
  held: [after: number, days: number] | null;
  hours: [search: number, review: number];
  isFree: boolean;
  docs: Doc[];
}

const REQUESTS: Request[] = [
  {
    id: 'callowhill',
    title: 'The police stop on Callowhill Street',
    short: 'Callowhill',
    who: 'Dana Whitlock, Alder Bay Courier',
    asked: 'All reports and messages about the traffic stop on May 30.',
    used: 17,
    held: [6, 4],
    hours: [3.5, 2],
    isFree: true,
    docs: [
      {
        id: 'report',
        name: 'Stop report',
        pages: [
          {
            from: 'Alder Bay Police Department',
            title: 'Traffic stop report 26-04417',
            fields: [['Date', 'Saturday, May 30, 2026, 9:42 PM'], ['Place', 'Callowhill Street at Pier Road'], ['Officer', 'J. Marsh, badge 2207'], ['Driver', '{P:Anthony Reyes, born 3/14/1991}'], ['Lives at', '{P:118 Tern Lane, Apartment 4}'], ['Phone', '{p:555 0148}']],
            body: [
              'I saw a gray sedan pass through a red light at Pier Road and turned on my lights. The car pulled over at 210 Callowhill Street within one block.',
              'The driver gave me his license. He told me {P:he was driving to the hospital because his mother had been admitted that evening}. I called the hospital and a nurse, {p:Colleen Baird}, confirmed this.',
              'A second car arrived at 9:51 PM. {m:Unit 14 was parked at the Pier Road lot as part of the weekend plate reader detail}, and Sergeant Oduya joined me on foot.',
              'I gave the driver a written warning. The stop lasted 23 minutes. No search was made and nobody was hurt.',
            ],
          },
          {
            from: 'Alder Bay Police Department',
            title: 'Traffic stop report 26-04417, page 2',
            fields: [['Camera', 'On from 9:42 PM to 10:05 PM'], ['Passenger', '{p:Minor child, age 9}']],
            body: ['The passenger stayed in the car with the window open. I offered water and called no other agency.', 'Reviewed by Lieutenant Farrow on June 2. The length of the stop was longer than our 15 minute goal because of the call to the hospital.'],
          },
        ],
      },
      {
        id: 'memo',
        name: 'Memo to the chief',
        pages: [
          {
            from: 'Office of the City Attorney',
            title: 'Memo: the Callowhill stop',
            fields: [['To', 'Chief R. Lindqvist'], ['Date', 'June 4, 2026']],
            body: ['You asked if the length of the stop raises a problem for the city.', '{D:My first view is that 23 minutes is hard to defend, and we should think about settling before a claim is filed.} {D:This is a draft and I may change my mind after I see the video.}', 'The video and the report should be kept until this matter is closed.'],
          },
        ],
      },
    ],
  },
  {
    id: 'pool',
    title: 'Why the Harbor Street pool closed',
    short: 'Pool',
    who: 'Sunlight Neighbors, a residents’ group',
    asked: 'Water tests and complaints from April to June.',
    used: 23,
    held: null,
    hours: [2, 1.5],
    isFree: false,
    docs: [
      {
        id: 'tests',
        name: 'Water tests',
        pages: [
          {
            from: 'Parks and Recreation',
            title: 'Harbor Street pool, June water tests',
            fields: [['June 8', 'Chlorine 1.9, passed'], ['June 15', 'Chlorine 0.4, failed'], ['June 16', 'Pool closed at 7:00 AM'], ['Tested by', 'M. Castellanos, city lab']],
            body: ['The feed pump stopped some time after June 12. A new pump was ordered on June 17 for $6,240 and is due on July 14.', 'Two swimmers reported a rash. {P:Priya Raman, age 34, and her son} were seen at the Bayside clinic on June 15.'],
          },
        ],
      },
      {
        id: 'complaints',
        name: 'Complaints',
        pages: [
          {
            from: 'City help line',
            title: 'Calls about the pool',
            fields: [['Calls', '11 between June 13 and June 16']],
            body: ['June 13: Water looks cloudy at the deep end. Caller {p:Grace Tolliver, 555 0172}.', 'June 14: Eyes hurt after swim class. Caller {p:Sam Whitcomb}.', 'June 15: Asked when lessons will start again. Caller gave no name.'],
          },
        ],
      },
    ],
  },
  {
    id: 'snow',
    title: 'Bids for the snow plowing contract',
    short: 'Snow bids',
    who: 'Meridian Plowing Company',
    asked: 'All three bids and how they were scored.',
    used: 9,
    held: [9, 6],
    hours: [1, 2.5],
    isFree: false,
    docs: [
      {
        id: 'scores',
        name: 'Bid scores',
        pages: [
          {
            from: 'Purchasing Office',
            title: 'Snow plowing, bid scores',
            fields: [['Northway', '$412,000, score 88'], ['Meridian', '$398,500, score 81'], ['Coldiron', '$455,200, score 79']],
            body: ['Northway won on response time. Its plan puts nine trucks on the road within one hour of a call.', 'Northway’s price per truck hour is {t:$118.40 with fuel at $4.05 a gallon}. Its supplier for road salt is {t:Lakehead Minerals, at $61 a ton}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'trees',
    title: 'Trees cut down on Marsh Avenue',
    short: 'Trees',
    who: 'Owen Prather, resident',
    asked: 'The permit and who asked for it.',
    used: 12,
    held: null,
    hours: [0.5, 0.5],
    isFree: true,
    docs: [
      {
        id: 'permit',
        name: 'Tree permit',
        pages: [
          {
            from: 'Public Works',
            title: 'Permit to remove trees 26-118',
            fields: [['Place', '400 to 440 Marsh Avenue'], ['Trees', 'Six ash trees'], ['Cut on', 'June 9 and 10'], ['Asked by', 'Alder Bay Power']],
            body: ['All six trees had ash borer and two had dropped limbs on the power line. The city arborist looked at each one on May 21.', 'A neighbor, {p:Lorna Fisk of 412 Marsh Avenue}, asked to keep the tree by her porch. It could not be saved.', 'Twelve red oaks will be planted here in October.'],
          },
        ],
      },
    ],
  },
  {
    id: 'mayor',
    title: 'The mayor’s calendar for May',
    short: 'Calendar',
    who: 'Ruth Adeyemi, Bay Radio',
    asked: 'Every meeting with a developer.',
    used: 4,
    held: null,
    hours: [1.5, 1],
    isFree: true,
    docs: [
      {
        id: 'calendar',
        name: 'Calendar',
        pages: [
          {
            from: 'Office of the Mayor',
            title: 'Meetings with developers, May 2026',
            fields: [['May 6', 'Harborline Homes, 30 minutes'], ['May 14', 'Tidewater Partners, 1 hour'], ['May 27', 'Harborline Homes, 45 minutes']],
            body: ['May 14 was held at Tidewater’s office. The mayor, the planning director and two council members went.', 'The mayor left at 3:30 PM for {p:a medical appointment}. Driver’s cell phone: {p:555 0119}.'],
          },
        ],
      },
    ],
  },
  {
    id: 'buses',
    title: 'Late buses on route 12',
    short: 'Buses',
    who: 'Alder Bay High School, senior class',
    asked: 'How often the 12 was late this spring.',
    used: 2,
    held: null,
    hours: [0.5, 0.25],
    isFree: true,
    docs: [
      {
        id: 'late',
        name: 'Late buses',
        pages: [
          {
            from: 'Transit Department',
            title: 'Route 12, more than five minutes late',
            fields: [['March', '18 of 412 trips'], ['April', '31 of 398 trips'], ['May', '64 of 405 trips']],
            body: ['The May rise follows the lane closure on Pier Road, which began May 4 and ends in August.', 'A second bus was added on school mornings from May 18.'],
          },
        ],
      },
    ],
  },
];

interface Piece {
  text: string;
  reason: Reason | null;
  isHidden: boolean;
}

function piecesOf(line: string): Piece[] {
  return line
    .split(/(\\{[a-zA-Z]:[^}]*\\})/)
    .filter(Boolean)
    .map(part => {
      if (!part.startsWith('{')) return {text: part, reason: null, isHidden: false};
      const letter = part[1];
      return {text: part.slice(3, -1), reason: letter.toLowerCase() as Reason, isHidden: letter !== letter.toLowerCase()};
    });
}

interface Marked {
  id: string;
  doc: string;
  reason: Reason;
  isHidden: boolean;
}

/** Every marked phrase in a request, with an id that says where it sits. */
function marksOf(request: Request): Marked[] {
  const marks: Marked[] = [];
  for (const doc of request.docs) {
    doc.pages.forEach((page, pageAt) => {
      [...page.fields.map(field => field[1]), ...page.body].forEach((line, lineAt) => {
        piecesOf(line).forEach((piece, pieceAt) => {
          if (piece.reason) marks.push({id: \`\${request.id}/\${doc.id}/\${pageAt}/\${lineAt}/\${pieceAt}\`, doc: doc.id, reason: piece.reason, isHidden: piece.isHidden});
        });
      });
    });
  }
  return marks;
}

const ALL_MARKS = REQUESTS.flatMap(marksOf);

/** hide, show, or nothing yet for a suggestion nobody has looked at. */
type Call = 'hide' | 'show';
const FIRST_CALLS: Record<string, Call> = Object.fromEntries(ALL_MARKS.filter(mark => mark.isHidden).map(mark => [mark.id, 'hide' as const]));

interface Status {
  isPaused: boolean;
  isLonger: boolean;
  isSent: boolean;
  /** Documents held back whole. */
  heldBack: string[];
}

const FIRST_STATUS: Record<string, Status> = Object.fromEntries(REQUESTS.map(one => [one.id, {isPaused: one.id === 'snow', isLonger: false, isSent: false, heldBack: one.id === 'callowhill' ? ['memo'] : []}]));

const limitOf = (status: Status) => (status.isLonger ? 30 : 20);
const leftOf = (request: Request, status: Status) => limitOf(status) - request.used;

type Tone = 'calm' | 'near' | 'late' | 'paused';

function toneOf(request: Request, status: Status): Tone {
  if (status.isPaused) return 'paused';
  const left = leftOf(request, status);
  return left < 0 ? 'late' : left <= 3 ? 'near' : 'calm';
}

const TONE_INK: Record<Tone, string> = {calm: 'var(--color-accent)', near: 'var(--rec-near)', late: 'var(--rec-late)', paused: 'var(--rec-rest)'};
const TONE_TEXT: Record<Tone, string> = {calm: 'var(--color-text-secondary)', near: 'var(--rec-near-text)', late: 'var(--rec-late-text)', paused: 'var(--color-text-secondary)'};

function dueWords(request: Request, status: Status): string {
  if (status.isSent) return 'Sent Tue, Jul 7';
  if (status.isPaused) return 'Clock stopped';
  const left = leftOf(request, status);
  return left < 0 ? \`\${plural(-left, 'day')} late\` : \`Due \${workday(left)}\`;
}

const RATE = {search: 44, review: 60, copy: 0.25};
const money = (value: number) => \`$\${value.toFixed(2)}\`;

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#244A83, #9CBDF3)',
  '--color-text-accent': 'light-dark(#244A83, #A9C6F6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0D1D36)',
  '--color-accent-muted': 'light-dark(#EBF0F8, #1D2736)',
  '--color-background-body': 'light-dark(#FFFFFF, #131417)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131417)',
  '--color-text-secondary': 'light-dark(#5C626C, #A5ABB6)',
  '--rec-desk': 'light-dark(#ECEEF2, #0C0D0F)',
  '--rec-paper': 'light-dark(#FFFFFF, #25272C)',
  '--rec-paper-edge': 'light-dark(rgba(20, 30, 50, 0.10), rgba(255, 255, 255, 0.08))',
  '--rec-black': 'light-dark(#101114, #000000)',
  '--rec-black-text': 'light-dark(#FFFFFF, #B9BEC8)',
  '--rec-black-edge': 'light-dark(transparent, #4B505A)',
  '--rec-mark': 'light-dark(#FFE68A, #6A5312)',
  '--rec-mark-text': 'light-dark(#2B2300, #FFF0BE)',
  '--rec-near': 'light-dark(#D9950F, #EDB645)',
  '--rec-late': 'light-dark(#C93A2E, #F07F75)',
  '--rec-rest': 'light-dark(#9BA2AE, #6B7280)',
  '--rec-near-text': 'light-dark(#7F5800, #EDC05E)',
  '--rec-late-text': 'light-dark(#AE2B20, #F5938A)',
  '--rec-track': 'light-dark(#E3E6EB, #2B2E35)',
} as CSSProperties;

const NO_END = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 899px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, minHeight: 36},
  words: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginInlineEnd: 'auto', minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  noteWide: {display: {default: 'inline', [PHONE]: 'none'}},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  textInk: (color: string) => ({color}),

  // ---- requests ----
  list: {margin: 0, padding: 0, listStyle: 'none', display: {default: 'block', [PHONE]: 'flex'}, overflowX: {default: 'visible', [PHONE]: 'auto'}, scrollbarWidth: 'none', paddingInline: {default: 0, [PHONE]: 8}, borderBottomWidth: {default: 0, [PHONE]: 1}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  request: {
    display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, alignItems: 'center', columnGap: 14, rowGap: 4, width: {default: '100%', [PHONE]: 82}, paddingInline: {default: 18, [PHONE]: 4}, paddingBlock: {default: 13, [PHONE]: 10},
    borderWidth: 0, borderBottomWidth: {default: 1, [PHONE]: 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: {default: 'start', [PHONE]: 'center'}, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2,
  },
  requestOn: {backgroundColor: 'var(--color-accent-muted)'},
  requestWords: {display: {default: 'block', [PHONE]: 'none'}, minWidth: 0, flexGrow: 1},
  requestShort: {display: {default: 'none', [PHONE]: 'block'}, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap'},
  requestTitle: {display: 'block', fontWeight: 600, textWrap: 'pretty'},
  line: {display: 'block', fontSize: 13, lineHeight: '19px'},
  ring: {display: 'block', flexShrink: 0, fontFamily: 'inherit'},

  // ---- request ----
  main: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  top: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: {default: 20, [PHONE]: 16}, paddingBlockEnd: 16},
  hero: {fontSize: {default: 25, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, letterSpacing: '-0.015em', fontWeight: 650, textWrap: 'balance'},
  ask: {margin: 0, marginBlockStart: 3, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  clock: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'center', columnGap: 20, rowGap: 10, marginBlockStart: 14},
  clockWords: {display: 'flex', flexWrap: 'wrap', columnGap: 8, fontSize: 14, lineHeight: '20px', marginBlockEnd: 6},
  strong: {fontWeight: 600},
  dayRow: {display: 'flex', gap: 3},
  day: {flexGrow: 1, flexBasis: 0, height: 14, borderRadius: 3, backgroundColor: 'var(--rec-track)'},
  dayUsed: (color: string) => ({backgroundColor: color}),
  dayHeld: {backgroundColor: 'transparent', backgroundImage: 'repeating-linear-gradient(135deg, var(--rec-rest) 0 1.5px, transparent 1.5px 5px)'},
  clockButtons: {display: 'flex', flexWrap: 'wrap', gap: 8},

  // ---- pages ----
  desk: {flexGrow: 1, backgroundColor: 'var(--rec-desk)', paddingInline: {default: 28, [PHONE]: 12}, paddingBlockStart: 14, paddingBlockEnd: 32},
  bar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, maxWidth: 680, marginInline: 'auto', marginBlockEnd: 14},
  sheet: {position: 'relative', maxWidth: 680, boxSizing: 'border-box', marginInline: 'auto', marginBlockEnd: 16, paddingInline: {default: 44, [PHONE]: 18}, paddingBlock: {default: 34, [PHONE]: 22}, borderRadius: 4, backgroundColor: 'var(--rec-paper)', boxShadow: '0 0 0 1px var(--rec-paper-edge), 0 6px 18px -10px rgba(10, 20, 40, 0.35)', overflow: 'hidden'},
  sheetHeld: {opacity: 0.45},
  heldStamp: {position: 'sticky', insetBlockStart: 14, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, maxWidth: 680, boxSizing: 'border-box', marginInline: 'auto', marginBlockEnd: 12, paddingInline: 16, paddingBlock: 10, borderRadius: 10, backgroundColor: 'var(--rec-black)', color: 'var(--color-on-dark)', fontSize: 14, lineHeight: '20px'},
  from: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  sheetTitle: {fontSize: 19, lineHeight: '26px', marginBlockStart: 2, marginBlockEnd: 14},
  fields: {margin: 0, marginBlockEnd: 14, paddingBlock: 8, borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)'},
  field: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', columnGap: 12, fontSize: 14, lineHeight: '25px'},
  fieldName: {color: 'var(--color-text-secondary)'},
  zero: {margin: 0},
  para: {margin: 0, marginBlockEnd: 13, fontSize: 15, lineHeight: '25px', textWrap: 'pretty'},
  folio: {margin: 0, textAlign: 'end', fontSize: 13, color: 'var(--color-text-secondary)'},
  mark: {
    paddingBlock: 1, paddingInline: 3, marginInline: -1, borderRadius: 2, cursor: 'pointer', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 1,
  },
  markAsk: {backgroundColor: 'var(--rec-mark)', color: 'var(--rec-mark-text)', boxShadow: {default: 'none', ':hover': '0 0 0 2px var(--rec-black)'}},
  markHide: {backgroundColor: 'var(--rec-black)', color: 'var(--rec-black-text)', boxShadow: '0 0 0 1px var(--rec-black-edge)'},
  markShow: {backgroundColor: 'transparent', color: 'inherit', textDecorationLine: 'underline', textDecorationStyle: 'dotted', textUnderlineOffset: 4, textDecorationColor: 'var(--color-text-secondary)'},
  gone: {backgroundColor: 'var(--rec-black)', color: 'transparent', userSelect: 'none', borderRadius: 2, paddingBlock: 1, paddingInline: 3, marginInline: -1, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', boxShadow: '0 0 0 1px var(--rec-black-edge)'},
  code: {fontSize: 12, marginInlineStart: 5, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  // ---- packet ----
  side: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24, paddingInline: {default: 22, [NO_END]: 28, [PHONE]: 16}, paddingBlock: 22, maxWidth: {default: 'none', [NO_END]: 740}, marginInline: 'auto', boxSizing: 'border-box', width: '100%'},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  packetHead: {fontSize: 21, lineHeight: '27px', letterSpacing: '-0.01em'},
  send: {display: 'grid', gap: 8, marginBlockStart: 12},
  rows: {margin: 0, marginBlockStart: 4, padding: 0, listStyle: 'none'},
  row: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 40, paddingBlock: 6, boxSizing: 'border-box', borderBottomWidth: {default: 1, ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  figure: {margin: 0, textAlign: 'end', whiteSpace: 'nowrap'},
  docButton: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  swatchRow: {display: 'flex', alignItems: 'center', gap: 9},
  swatch: {width: 18, height: 11, borderRadius: 2, backgroundColor: 'var(--rec-black)', boxShadow: '0 0 0 1px var(--rec-black-edge)', flexShrink: 0},
});

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M8.500 5.500h8l4 4v13h-12z" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.900" strokeLinejoin="round" />
      <path d="M11 12h7M11 19h4" stroke="var(--color-on-accent)" strokeWidth="1.700" strokeLinecap="round" />
      <rect x="10.500" y="14" width="8" height="3" rx="0.600" fill="var(--color-on-accent)" />
    </svg>
  );
}

function Ring({request, status}: {request: Request; status: Status}) {
  const tone = toneOf(request, status);
  const share = Math.min(1, request.used / limitOf(status));
  const around = 2 * Math.PI * 19;
  const left = leftOf(request, status);
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" role="img" aria-label={status.isSent ? 'Sent' : status.isPaused ? 'Clock stopped' : left < 0 ? \`\${plural(-left, 'day')} late\` : \`\${plural(left, 'day')} left\`} {...stylex.props(s.ring)}>
      <circle cx="23" cy="23" r="19" fill="var(--color-background-body)" stroke="var(--rec-track)" strokeWidth="4.500" />
      <circle cx="23" cy="23" r="19" fill="none" stroke={status.isSent ? 'var(--color-accent)' : TONE_INK[tone]} strokeWidth="4.500" strokeDasharray={\`\${status.isSent ? around : around * share} \${around}\`} transform="rotate(-90 23 23)" strokeLinecap={share === 1 || status.isSent ? 'butt' : 'round'} />
      {status.isSent ? (
        <path d="m16 23.500 4.800 4.800 9.200-10" fill="none" stroke="var(--color-text-accent)" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
      ) : status.isPaused ? (
        <path d="M19.500 17.500v11M26.500 17.500v11" stroke="var(--color-text-secondary)" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <text x="23" y="28.500" textAnchor="middle" fontSize="15" fontWeight="650" fill={tone === 'calm' ? 'var(--color-text-primary)' : TONE_TEXT[tone]}>
          {left}
        </text>
      )}
    </svg>
  );
}

interface LineProps {
  line: string;
  /** Where this line sits, the start of each phrase's id. */
  at: string;
  calls: Record<string, Call>;
  isFinal: boolean;
  onMark: (id: string) => void;
}

/** Marks are inline text, not buttons, so a long one wraps with its sentence. */
function Line({line, at, calls, isFinal, onMark}: LineProps) {
  const onKey = (event: KeyboardEvent, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onMark(id);
  };
  return (
    <>
      {piecesOf(line).map((piece, index) => {
        if (!piece.reason) return <span key={index}>{piece.text}</span>;
        const id = \`\${at}/\${index}\`;
        const call = calls[id];
        const reason = REASONS[piece.reason];
        if (isFinal) {
          return call === 'hide' ? (
            <span key={index}>
              <span aria-label="Blacked out" role="img" {...stylex.props(s.gone)}>
                {piece.text.replace(/[^ ]/g, 'n')}
              </span>
              <span {...stylex.props(s.code)}>{reason.code}</span>
            </span>
          ) : (
            <span key={index}>{piece.text}</span>
          );
        }
        return (
          <span key={index} role="button" tabIndex={0} aria-pressed={call === 'hide'} onKeyDown={event => onKey(event, id)} title={\`\${reason.name}. \${call === 'hide' ? 'Click to show' : 'Click to black out'}\`} onClick={() => onMark(id)} {...stylex.props(s.mark, call === undefined && s.markAsk, call === 'hide' && s.markHide, call === 'show' && s.markShow)}>
            {piece.text}
          </span>
        );
      })}
    </>
  );
}

function ClockStrip({request, status}: {request: Request; status: Status}) {
  const tone = toneOf(request, status);
  const limit = limitOf(status);
  const total = Math.max(limit, request.used);
  const cells: ('used' | 'over' | 'left' | 'held')[] = [];
  for (let day = 1; day <= total; day += 1) {
    cells.push(day > limit ? 'over' : day <= request.used ? 'used' : 'left');
    if (request.held?.[0] === day) for (let held = 0; held < request.held[1]; held += 1) cells.push('held');
  }
  return (
    <div role="img" aria-label={\`\${request.used} of \${limit} working days used\`} {...stylex.props(s.dayRow)}>
      {cells.map((cell, index) => (
        <span key={index} {...stylex.props(s.day, cell === 'used' && s.dayUsed(tone === 'late' ? 'var(--color-accent)' : TONE_INK[tone]), cell === 'over' && s.dayUsed('var(--rec-late)'), cell === 'held' && s.dayHeld)} />
      ))}
    </div>
  );
}

// ============= PAGE =============

export default function PublicRecordsConsole() {
  const hasEnd = useMediaQuery('(min-width: 1200px)', true);
  const hasStart = useMediaQuery('(min-width: 900px)', true);
  const [tab, setTab] = useState('open');
  const [picked, setPicked] = useState('callowhill');
  const [docId, setDocId] = useState('report');
  const [view, setView] = useState('review');
  const [calls, setCalls] = useState(FIRST_CALLS);
  const [statuses, setStatuses] = useState(FIRST_STATUS);

  const inOrder = [...REQUESTS].sort((one, two) => Number(statuses[one.id].isPaused) - Number(statuses[two.id].isPaused) || leftOf(one, statuses[one.id]) - leftOf(two, statuses[two.id]));
  const open = inOrder.filter(one => !statuses[one.id].isSent);
  const sent = inOrder.filter(one => statuses[one.id].isSent);
  const shown = tab === 'open' ? open : sent;
  const request = shown.find(one => one.id === picked) ?? shown[0];

  const requestList = (
    <ul aria-label="Requests" {...stylex.props(s.list)}>
      {shown.map(one => {
        const status = statuses[one.id];
        return (
          <li key={one.id}>
            <button
              type="button"
              aria-pressed={one.id === request.id}
              aria-label={\`\${one.title}, \${dueWords(one, status)}\`}
              onClick={() => {
                setPicked(one.id);
                setDocId(one.docs[0].id);
              }}
              {...stylex.props(s.request, one.id === request.id && s.requestOn)}>
              <Ring request={one} status={status} />
              <span {...stylex.props(s.requestShort, one.id === request.id && s.strong)}>{one.short}</span>
              <span {...stylex.props(s.requestWords)}>
                <span {...stylex.props(s.requestTitle)}>{one.title}</span>
                <span {...stylex.props(s.line, s.textInk(status.isSent ? 'var(--color-text-secondary)' : TONE_TEXT[toneOf(one, status)]))}>{dueWords(one, status)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const header = (
    <LayoutHeader hasDivider>
      <div {...stylex.props(s.header)}>
        <Mark />
        <div {...stylex.props(s.words)}>
          <Heading level={1} xstyle={s.title}>
            Records requests
          </Heading>
          <span {...stylex.props(s.note, s.noteWide)}>City of Alder Bay, Tuesday, July 7</span>
        </div>
        <SegmentedControl label="Which requests" value={tab} onChange={setTab}>
          <SegmentedControlItem value="open" label={\`Open \${open.length}\`} />
          <SegmentedControlItem value="sent" label={\`Sent \${sent.length}\`} />
        </SegmentedControl>
      </div>
    </LayoutHeader>
  );

  if (!request) {
    return (
      <div {...stylex.props(s.page)} style={PALETTE}>
        <Layout
          height="fill"
          header={header}
          content={
            <LayoutContent role="main" label="Requests">
              <EmptyState title={tab === 'sent' ? 'Nothing sent yet today' : 'Every request is answered'} description={tab === 'sent' ? 'Packets you send will be listed here.' : 'New requests will show up here with their due dates.'} />
            </LayoutContent>
          }
        />
      </div>
    );
  }

  const status = statuses[request.id];
  const doc = request.docs.find(one => one.id === docId) ?? request.docs[0];
  const isHeldBack = status.heldBack.includes(doc.id);
  const marks = ALL_MARKS.filter(mark => mark.id.startsWith(\`\${request.id}/\`) && !status.heldBack.includes(mark.doc));
  const unsure = marks.filter(mark => calls[mark.id] === undefined);
  const unsureHere = unsure.filter(mark => mark.doc === doc.id);
  const hidden = marks.filter(mark => calls[mark.id] === 'hide');
  const going = request.docs.filter(one => !status.heldBack.includes(one.id));
  const pages = going.reduce((sum, one) => sum + one.pages.length, 0);
  const left = leftOf(request, status);
  const tone = toneOf(request, status);
  const [search, review] = request.hours;
  const copies = pages * RATE.copy;
  const bill = search * RATE.search + review * RATE.review + copies;

  const change = (next: Partial<Status>) => setStatuses({...statuses, [request.id]: {...status, ...next}});
  const flip = (id: string) => setCalls({...calls, [id]: calls[id] === 'hide' ? 'show' : 'hide'});

  const packet = (
    <div {...stylex.props(s.side)}>
      <section>
        <Heading level={2} xstyle={s.packetHead}>
          {status.isSent ? \`\${plural(pages, 'page')} sent\` : pages === 0 ? 'Nothing to send' : \`\${plural(pages, 'page')} to send\`}
        </Heading>
        <p {...stylex.props(s.ask)}>To {request.who}</p>
        <div {...stylex.props(s.send)}>
          {status.isSent ? (
            <Button label="Take it back" variant="secondary" size="lg" width="100%" onClick={() => { change({isSent: false}); setTab('open'); }} />
          ) : (
            <Button label="Send the packet" variant="primary" size="lg" width="100%" isDisabled={unsure.length > 0 || pages === 0} onClick={() => change({isSent: true, isPaused: false})} />
          )}
          {!status.isSent && unsure.length > 0 && <p {...stylex.props(s.small)}>{plural(unsure.length, 'yellow mark')} left to decide first.</p>}
        </div>
      </section>

      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Documents
        </Heading>
        <ul {...stylex.props(s.rows)}>
          {request.docs.map(one => {
            const isOut = status.heldBack.includes(one.id);
            const count = marks.filter(mark => mark.doc === one.id && calls[mark.id] === 'hide').length;
            return (
              <li key={one.id} {...stylex.props(s.row)}>
                <span>
                  <button type="button" onClick={() => setDocId(one.id)} {...stylex.props(s.docButton)}>
                    {one.name}
                  </button>
                  <span {...stylex.props(s.small)} style={{display: 'block'}}>
                    {plural(one.pages.length, 'page')}, {isOut ? 'held back' : count === 0 ? 'nothing hidden' : \`\${count} hidden\`}
                  </span>
                </span>
                <Switch label={\`Send \${one.name}\`} isLabelHidden value={!isOut} isDisabled={status.isSent} onChange={isOn => change({heldBack: isOn ? status.heldBack.filter(id => id !== one.id) : [...status.heldBack, one.id]})} />
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Why parts are hidden
        </Heading>
        {hidden.length + status.heldBack.length === 0 ? (
          <p {...stylex.props(s.ask)}>Nothing is hidden.</p>
        ) : (
          <ul {...stylex.props(s.rows)}>
            {(Object.keys(REASONS) as Reason[])
              .map(key => {
                const whole = request.docs.filter(one => status.heldBack.includes(one.id) && ALL_MARKS.some(mark => mark.reason === key && mark.id.startsWith(\`\${request.id}/\${one.id}/\`))).length;
                return {key, whole, count: hidden.filter(mark => mark.reason === key).length};
              })
              .filter(one => one.count + one.whole > 0)
              .map(one => (
                <li key={one.key} {...stylex.props(s.row)}>
                  <span {...stylex.props(s.swatchRow)}>
                    <span aria-hidden="true" {...stylex.props(s.swatch)} />
                    {REASONS[one.key].name}
                  </span>
                  <span {...stylex.props(s.figure, s.textInk('var(--color-text-secondary)'))}>{one.count > 0 ? plural(one.count, 'place') : 'whole document'}</span>
                </li>
              ))}
          </ul>
        )}
      </section>

      <section>
        <Heading level={3} xstyle={s.sideTitle}>
          Bill
        </Heading>
        <dl {...stylex.props(s.rows)}>
          {([[\`Finding, \${search} hr\`, search * RATE.search], [\`Reviewing, \${review} hr\`, review * RATE.review], [\`Copies, \${plural(pages, 'page')}\`, copies]] as const).map(([name, cost]) => (
            <div key={name} {...stylex.props(s.row)}>
              <dt>{name}</dt>
              <dd {...stylex.props(s.figure)}>{money(cost)}</dd>
            </div>
          ))}
          <div {...stylex.props(s.row, s.strong)}>
            <dt>{request.isFree ? 'No charge, public interest' : 'They pay'}</dt>
            <dd {...stylex.props(s.figure)}>{money(request.isFree ? 0 : bill)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={header}
        start={
          hasStart ? (
            <LayoutPanel hasDivider width={312} padding={0} label="Requests">
              {requestList}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={request.title}>
            <div {...stylex.props(s.main)}>
              {!hasStart && requestList}
              <section {...stylex.props(s.top)}>
                <Heading level={2} xstyle={s.hero}>
                  {request.title}
                </Heading>
                <p {...stylex.props(s.ask)}>
                  {request.who}. {request.asked}
                </p>
                <div {...stylex.props(s.clock)}>
                  <div>
                    <div aria-live="polite" {...stylex.props(s.clockWords)}>
                      <span {...stylex.props(s.strong, s.textInk(tone === 'calm' || tone === 'paused' || status.isSent ? 'var(--color-text-primary)' : TONE_TEXT[tone]))}>{status.isSent ? 'Answered today' : status.isPaused ? 'The clock is stopped until they reply' : left < 0 ? \`\${plural(-left, 'working day')} late\` : \`\${plural(left, 'working day')} left, answer by \${workday(left)}\`}</span>
                      {request.held !== null && <span {...stylex.props(s.note)}>Stripes are days it stood still</span>}
                    </div>
                    <ClockStrip request={request} status={status} />
                  </div>
                  {!status.isSent && (
                    <div {...stylex.props(s.clockButtons)}>
                      <Button label={status.isPaused ? 'They replied' : 'Ask them a question'} variant="secondary" onClick={() => change({isPaused: !status.isPaused})} />
                      <Button label={status.isLonger ? 'Give back 10 days' : 'Take 10 more days'} variant="ghost" onClick={() => change({isLonger: !status.isLonger})} />
                    </div>
                  )}
                </div>
              </section>

              <section {...stylex.props(s.desk)}>
                <div {...stylex.props(s.bar)}>
                  <SegmentedControl label="How to see the document" size="sm" value={view} onChange={setView}>
                    <SegmentedControlItem value="review" label="Mark it up" />
                    <SegmentedControlItem value="final" label="What they get" />
                  </SegmentedControl>
                  {request.docs.length > 1 && (
                    <SegmentedControl label="Document" size="sm" value={doc.id} onChange={setDocId}>
                      {request.docs.map(one => (
                        <SegmentedControlItem key={one.id} value={one.id} label={one.name} />
                      ))}
                    </SegmentedControl>
                  )}
                  {view === 'review' && !isHeldBack && unsureHere.length > 0 && (
                    <Button label={\`Black out \${plural(unsureHere.length, 'mark')}\`} variant="secondary" size="sm" onClick={() => setCalls({...calls, ...Object.fromEntries(unsureHere.map(mark => [mark.id, 'hide' as const]))})} />
                  )}
                </div>
                {isHeldBack && (
                  <div {...stylex.props(s.heldStamp)}>
                    All of this document is held back
                    {!status.isSent && <Button label="Send it" variant="secondary" size="sm" onClick={() => change({heldBack: status.heldBack.filter(id => id !== doc.id)})} />}
                  </div>
                )}
                {doc.pages.map((page, pageAt) => (
                  <article key={page.title} aria-label={page.title} {...stylex.props(s.sheet, isHeldBack && s.sheetHeld)}>
                    <p {...stylex.props(s.from)}>{page.from}</p>
                    <Heading level={3} xstyle={s.sheetTitle}>
                      {page.title}
                    </Heading>
                    <dl {...stylex.props(s.fields)}>
                      {page.fields.map(([name, value], fieldAt) => (
                        <div key={name} {...stylex.props(s.field)}>
                          <dt {...stylex.props(s.fieldName)}>{name}</dt>
                          <dd {...stylex.props(s.zero)}>
                            <Line line={value} at={\`\${request.id}/\${doc.id}/\${pageAt}/\${fieldAt}\`} calls={calls} isFinal={view === 'final' || status.isSent} onMark={flip} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {page.body.map((line, lineAt) => (
                      <p key={lineAt} {...stylex.props(s.para)}>
                        <Line line={line} at={\`\${request.id}/\${doc.id}/\${pageAt}/\${page.fields.length + lineAt}\`} calls={calls} isFinal={view === 'final' || status.isSent} onMark={flip} />
                      </p>
                    ))}
                    <p {...stylex.props(s.folio)}>
                      {pageAt + 1} of {doc.pages.length}
                    </p>
                  </article>
                ))}
              </section>
              {!hasEnd && packet}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={336} padding={0} label="Packet">
              {packet}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};