var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agency Portfolio Landing — the home page for Offcut, a studio of seven that
 * draws names, boxes, and signs.
 *
 * Frame: LayoutHeader (mark, links, start) | LayoutContent, one scrolling
 * page: an index of clients that repaints the page, the work, a brief you can
 * price, the people, footer.
 *
 * The work is the page. Every client is a cut-paper picture, and the first
 * screen takes that client's colour from edge to edge. Point at a name and the
 * whole thing changes hands.
 *
 * Responsive contract:
 * - >=1000px: client index left, picture right, bleeding off the edge.
 * - 641-999px: picture above the index, work in two columns.
 * - <=640px: one column, links move to a menu, the brief stacks.
 *
 * Container policy: pictures carry their own colour and need no frame. The
 * price list is rows. The only panel is the case, which opens over the page.
 *
 * Fixture policy: fixed clients, prices, and openings. The rough edge on the
 * paper is seeded noise. No clocks, randomness, or network images.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type ClientId = 'tern' | 'pomelo' | 'night' | 'tide' | 'kiln';
type Kind = 'names' | 'boxes' | 'signs';
interface Client {
  id: ClientId;
  name: string;
  what: string;
  kinds: Kind[];
  /** Page colour in light and dark. */
  day: string;
  dusk: string;
  ink: string;
  duskInk: string;
  /** Second paper, used behind the wordmark. */
  second: string;
  secondInk: string;
  word: string;
  asked: string;
  made: string;
  after: string;
}
const CLIENTS: Client[] = [
  {
    id: 'tern', name: 'Tern Ferries', what: 'Name, livery, and dock signs', kinds: ['names', 'signs'],
    day: '#2B62E3', dusk: '#173B96', ink: '#FFFFFF', duskInk: '#FFFFFF', second: '#F4583A', secondInk: '#FFFFFF', word: 'tern',
    asked: 'Six islands, three old ferry companies, and one new timetable nobody could find.',
    made: 'One bird, painted nine metres wide so it reads from the next island. Dock signs use the same three papers: sea, sun, and hull.',
    after: 'Missed boats fell by a third in the first summer. Children wave at the funnel.',
  },
  {
    id: 'pomelo', name: 'Pomelo Club', what: 'Cans, crates, and a shop front', kinds: ['boxes', 'signs'],
    day: '#FF9169', dusk: '#7E2C12', ink: '#2B0D04', duskInk: '#FFE9DF', second: '#1E6B49', secondInk: '#FFF0DC', word: 'pomelo',
    asked: 'A soda made from one fruit, sold beside forty others made from none.',
    made: 'The can is the fruit. Line up six and the segments join into a whole one, so shopkeepers stack them properly without being asked.',
    after: 'In 412 shops after a year, up from 30. The crate is now a common sight as a bedside table.',
  },
  {
    id: 'night', name: 'Night Bus Radio', what: 'Name, posters, and an on-air light', kinds: ['names', 'signs'],
    day: '#1D1A4B', dusk: '#141233', ink: '#FFFFFF', duskInk: '#FFFFFF', second: '#FFC93C', secondInk: '#1D1A4B', word: 'night bus',
    asked: 'A station that starts at midnight and wanted to sound like the last ride home.',
    made: 'A red bus with a mast on its roof. The windows light up in the order the presenters come on, so the poster is also the schedule.',
    after: 'Eighteen thousand people listen between one and four. Two of them drive buses.',
  },
  {
    id: 'tide', name: 'Low Tide', what: 'Name, menu, and oyster boxes', kinds: ['names', 'boxes'],
    day: '#A9D3C5', dusk: '#143F3A', ink: '#0B2A26', duskInk: '#DFF3EC', second: '#0F4A47', secondInk: '#E8F4EC', word: 'low tide',
    asked: 'An oyster bar that opens when the sea says so and closes when the oysters run out.',
    made: 'Shells torn, never cut, so no two boxes match. The hours are printed as a tide table on the lid.',
    after: 'Guests plan around the tide now. The owner has stopped answering the phone.',
  },
  {
    id: 'kiln', name: 'Kiln School', what: 'Clay boxes and signs for three rooms', kinds: ['boxes', 'signs'],
    day: '#F2B9CB', dusk: '#6B2340', ink: '#3A0C1E', duskInk: '#FFE6EE', second: '#C6432B', secondInk: '#FFF1EA', word: 'kiln',
    asked: 'An evening pottery school with a two-year waiting list and no sign on the door.',
    made: 'Four pots that behave like letters. They spell the room, the level, and the shelf where your work is drying.',
    after: 'Lost pots are down to one a term. It is always the same pot.',
  },
];
const KINDS: {id: Kind | 'all'; label: string}[] = [
  {id: 'all', label: 'All work'},
  {id: 'names', label: 'Names'},
  {id: 'boxes', label: 'Boxes'},
  {id: 'signs', label: 'Signs'},
];

interface Part {
  id: string;
  name: string;
  note: string;
  weeks: number;
  price: number;
  paper: string;
  ink: string;
}
const PARTS: Part[] = [
  {id: 'name', name: 'A name', note: 'Forty options, one we would fight for', weeks: 2, price: 9_000, paper: '#F4583A', ink: '#FFFFFF'},
  {id: 'mark', name: 'A mark and its letters', note: 'Drawn by hand, then tidied', weeks: 5, price: 28_000, paper: '#2B62E3', ink: '#FFFFFF'},
  {id: 'boxes', name: 'Boxes and labels', note: 'Printed samples you can drop', weeks: 4, price: 22_000, paper: '#FFC93C', ink: '#2B1D00'},
  {id: 'signs', name: 'Signs', note: 'We come and stand across the road', weeks: 3, price: 16_000, paper: '#1E6B49', ink: '#FFFFFF'},
  {id: 'site', name: 'A website', note: 'Built by us, handed over with notes', weeks: 6, price: 38_000, paper: '#F2B9CB', ink: '#3A0C1E'},
];
const STARTS = [
  {id: 'mar', label: 'March', note: 'One place left'},
  {id: 'may', label: 'May', note: 'Two places left'},
  {id: 'jul', label: 'July', note: 'Open'},
];
const PEOPLE = [
  ['Ada Brandt', 'Draws letters'],
  ['Teo Marsh', 'Cuts paper'],
  ['Noor Haddad', 'Names things'],
  ['Wen Zhao', 'Builds websites'],
  ['Pilar Costa', 'Prints boxes'],
  ['Joss Adeyemi', 'Hangs signs'],
  ['Biscuit', 'Shreds the rest'],
];
const usd = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#16150F, #F4F2EA)',
  '--color-text-accent': 'light-dark(#16150F, #F4F2EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16150F)',
  '--color-accent-muted': 'light-dark(rgba(22, 21, 15, 0.08), rgba(244, 242, 234, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #141411)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1C18)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1C18)',
  '--color-text-primary': 'light-dark(#16150F, #F4F2EA)',
  '--color-text-secondary': 'light-dark(#5C5A50, #ABA899)',
  '--color-neutral': 'light-dark(rgba(22, 21, 15, 0.09), rgba(244, 242, 234, 0.16))',
  '--text-label-size': '16px',
  '--text-supporting-size': '15px',
  '--color-border': 'light-dark(rgba(22, 21, 15, 0.16), rgba(244, 242, 234, 0.18))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const settle = stylex.keyframes({
  from: {transform: 'translate(var(--from-x), var(--from-y)) rotate(var(--from-r))', opacity: 0},
  to: {transform: 'translate(0, 0) rotate(0deg)', opacity: 1},
});
const drop = stylex.keyframes({
  from: {transform: 'translateY(-60px) rotate(-7deg)', opacity: 0},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1376, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 20}},

  // ---- header ----
  top: {backgroundColor: 'var(--of-page)', color: 'var(--of-ink)', borderBlockEndWidth: 0, transitionProperty: 'background-color, color', transitionDuration: '500ms'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1296, marginInline: 'auto', color: 'var(--of-ink)'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', fontSize: 21, fontWeight: 700, letterSpacing: '-0.04em'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--of-page)', color: 'var(--of-ink)', transitionProperty: 'background-color, color', transitionDuration: '500ms'},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, minHeight: {default: 'min(830px, calc(100dvh - 68px))', [STACK]: 0}, alignItems: 'stretch', columnGap: 24},
  heroWords: {position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: {default: 40, [PHONE]: 26}, paddingBlockStart: {default: 40, [PHONE]: 14}, paddingBlockEnd: {default: 52, [PHONE]: 36}},
  intro: {margin: 0, color: 'inherit', fontSize: {default: 30, [PHONE]: 25}, lineHeight: {default: '37px', [PHONE]: '31px'}, fontWeight: 500, letterSpacing: '-0.025em', maxWidth: 480, textWrap: 'balance'},
  index: {margin: 0, padding: 0, listStyle: 'none', marginInlineStart: {default: -5, [PHONE]: -2}},
  entry: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: {default: 'clamp(60px, 6.1vw, 88px)', [STACK]: 68, [PHONE]: 45},
    lineHeight: {default: 1.02, [PHONE]: 1.08},
    fontWeight: 620,
    letterSpacing: '-0.06em',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    opacity: 0.64,
    transitionProperty: 'opacity, transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    outlineStyle: 'solid',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineColor: 'var(--of-ink)',
    outlineOffset: 2,
  },
  entryOn: {opacity: 1, transform: {default: 'translateX(18px)', [PHONE]: 'translateX(0)'}},
  what: {display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', minHeight: 40},
  whatText: {maxWidth: {default: 'none', '@media (min-width: 1000px) and (max-width: 1279px)': 150}, textWrap: 'balance'},
  picture: {position: 'relative', order: {default: 0, [STACK]: -1}, minHeight: {default: 0, [STACK]: 520, [PHONE]: 366}},
  heroArt: {position: 'absolute', insetBlockStart: {default: '50%', [STACK]: 0}, insetInlineStart: {default: '55%', [STACK]: '50%'}, width: {default: 'clamp(620px, 58vw, 860px)', [STACK]: 540, [PHONE]: 390}, transform: {default: 'translate(-50%, -50%)', [STACK]: 'translate(-50%, 0)'}},
  art: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  paper: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {default: settle, [REDUCED]: 'none'},
    animationDuration: '720ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    animationFillMode: 'backwards',
  },

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 60, [PHONE]: 40}, lineHeight: {default: '60px', [PHONE]: '42px'}, fontWeight: 620, letterSpacing: '-0.055em', textWrap: 'balance'},
  sub: {margin: 0, color: 'var(--color-text-secondary)', maxWidth: 520, fontSize: 18, lineHeight: '27px', textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- work ----
  workHead: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: {default: 40, [PHONE]: 28}},
  work: {display: 'grid', gridTemplateColumns: {default: 'repeat(12, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 20, rowGap: {default: 52, [PHONE]: 36}},
  half: {gridColumn: {default: 'span 6', [PHONE]: 'auto'}},
  wide: {gridColumn: {default: 'span 7', [STACK]: 'span 6', [PHONE]: 'auto'}},
  slim: {gridColumn: {default: 'span 5', [STACK]: 'span 6', [PHONE]: 'auto'}},
  third: {gridColumn: {default: 'span 4', [STACK]: 'span 6', [PHONE]: 'auto'}},
  tile: {display: 'block', width: '100%', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 4, outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 3}, outlineColor: 'var(--color-accent)', outlineOffset: 5},
  reel: {position: 'relative', overflow: 'hidden', height: {default: 'clamp(320px, 36vw, 520px)', [PHONE]: 320}, borderRadius: 4},
  reelLow: {height: {default: 'clamp(300px, 28vw, 400px)', [PHONE]: 320}},
  frame: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: 0, transitionProperty: 'opacity, transform', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transform: 'scale(1.05)'},
  frameOn: {opacity: 1, transform: 'scale(1)'},
  fill: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  word: {fontWeight: 720, letterSpacing: '-0.075em', lineHeight: 0.9, whiteSpace: 'nowrap', transform: 'translateY(-4%)'},
  tileText: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlockStart: 14},
  ticks: {display: 'flex', alignItems: 'center', gap: 5, height: 26},
  tick: {width: 14, height: 3, borderRadius: 2, backgroundColor: 'var(--color-border)', transitionProperty: 'background-color', transitionDuration: '200ms'},
  tickOn: {backgroundColor: 'var(--color-text-primary)'},

  // ---- brief ----
  brief: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 480px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 48, marginBlockStart: 36, alignItems: 'start'},
  part: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 16, minHeight: 74, paddingBlock: 10, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  partCost: {textAlign: 'end', lineHeight: '22px'},
  total: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', paddingBlockStart: 20, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)'},
  totalBig: {fontSize: {default: 64, [PHONE]: 48}, lineHeight: 1, fontWeight: 620, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  pile: {position: 'relative', height: 272, marginBlockEnd: 32},
  sheet: {position: 'absolute', insetInline: '7%', height: 76, display: 'flex', alignItems: 'center', paddingInline: 22, fontSize: 25, fontWeight: 640, letterSpacing: '-0.035em', borderRadius: 2, boxShadow: '0 1px 1px rgba(20,16,4,0.22), 0 7px 14px -5px rgba(20,16,4,0.3)', transitionProperty: 'inset-block-end, transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 1.2, 0.3, 1)', animationName: {default: drop, [REDUCED]: 'none'}, animationDuration: '420ms', animationTimingFunction: 'cubic-bezier(0.2, 1.2, 0.3, 1)'},
  blank: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: 'var(--color-border)', borderRadius: 4, color: 'var(--color-text-secondary)', padding: 24},
  form: {display: 'grid', gap: 18},
  cta: {height: 48, paddingInline: 24, fontSize: 17},

  // ---- people ----
  people: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 28},
  names: {margin: 0, padding: 0, listStyle: 'none'},
  person: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingBlock: 9, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  personName: {fontSize: {default: 34, [PHONE]: 25}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.045em'},

  // ---- footer ----
  footer: {marginBlockStart: {default: 120, [PHONE]: 80}, overflow: 'hidden', backgroundColor: '#F4583A', color: '#2A0700'},
  footIn: {display: 'flex', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', paddingBlockStart: 36},
  footLink: {color: 'inherit', fontWeight: 600, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
  footLinks: {display: 'flex', columnGap: 22, rowGap: 2, flexWrap: 'wrap'},
  scraps: {display: 'block', width: '100%', height: {default: 230, [PHONE]: 150}},

  // ---- case ----
  caseBody: {paddingInline: 16, paddingBlockEnd: 8},
  caseHead: {position: 'relative', height: {default: 340, [PHONE]: 230}, borderRadius: 4, overflow: 'hidden', marginBlockStart: 12},
  caseText: {display: 'grid', gridTemplateColumns: {default: '132px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 16, rowGap: {default: 14, [PHONE]: 2}, margin: 0, marginBlock: 24},
  dt: {fontWeight: 650, marginBlockStart: {default: 0, [PHONE]: 12}},
  dd: {margin: 0, textWrap: 'pretty'},
  caseFoot: {display: 'flex', justifyContent: 'space-between', gap: 8, marginInline: -12},
});

// ============= CUT PAPER =============

interface PaperProps {
  children: ReactNode;
  /** Where the piece slides in from. */
  from?: [number, number, number];
  order?: number;
}

/** One piece of paper: a rough edge, a thin shadow, and a slide into place. */
function Paper({children, from = [0, 40, 0], order = 0}: PaperProps) {
  const [x, y, r] = from;
  const vars = {'--from-x': \`\${x}px\`, '--from-y': \`\${y}px\`, '--from-r': \`\${r}deg\`, animationDelay: \`\${order * 45}ms\`} as CSSProperties;
  return (
    <g style={vars} filter="url(#of-paper)" {...stylex.props(s.paper)}>
      {children}
    </g>
  );
}

function PaperFilter() {
  return (
    <svg width="0" height="0" aria-hidden style={{position: 'absolute'}}>
      <filter id="of-paper" x="-10%" y="-10%" width="120%" height="125%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="rough" />
        <feDisplacementMap in="SourceGraphic" in2="rough" scale="5" result="cut" />
        <feDropShadow in="cut" dx="1" dy="5" stdDeviation="4" floodColor="#140A00" floodOpacity="0.3" />
      </filter>
    </svg>
  );
}

function wave(y: number, amp: number, step: number, shift: number): string {
  // The near end curls up like a beach, so the sea never meets the page in a straight edge.
  const near = -60 + shift;
  let d = \`M\${near - 90} 2200 V 900 C \${near - 88} \${y + 120} \${near - 60} \${y + 8} \${near} \${y}\`;
  for (let x = near; x < 1500; x += step) d += \` q \${step / 4} \${-amp} \${step / 2} 0 t \${step / 2} 0\`;
  return \`\${d} V 2200 Z\`;
}

function TernArt() {
  return (
    <>
      <Paper from={[0, -60, 0]}>
        <circle cx="470" cy="300" r="176" fill="#F4583A" />
      </Paper>
      <Paper from={[0, 90, 0]} order={1}>
        <path d={wave(500, 26, 190, 0)} fill="#8DB4FF" />
      </Paper>
      <Paper from={[0, 90, 0]} order={2}>
        <path d={wave(568, 26, 190, 34)} fill="#F6F1E4" />
      </Paper>
      <Paper from={[0, 90, 0]} order={3}>
        <path d={wave(634, 24, 190, 72)} fill="#0E2C78" />
      </Paper>
      <Paper from={[-160, 60, -14]} order={4}>
        <path d="M356 372 C 300 250 170 150 -4 176 C 96 204 168 262 214 330 C 246 380 296 408 344 414 Z" fill="#FFFFFF" />
      </Paper>
      <Paper from={[160, -90, 16]} order={5}>
        <path d="M338 404 C 340 250 430 96 604 34 C 560 110 540 178 528 250 C 512 336 452 398 372 418 Z" fill="#FFFFFF" />
      </Paper>
      <Paper from={[60, 60, 0]} order={6}>
        <path d="M196 502 C 262 424 330 380 424 366 C 474 358 516 372 532 400 C 496 446 418 462 340 456 C 282 454 236 474 196 502 Z" fill="#F6F1E4" />
        <path d="M424 366 C 474 354 520 368 534 398 C 500 402 456 396 424 366 Z" fill="#12151F" />
        <path d="M530 392 L 610 420 L 526 412 Z" fill="#FFC93C" />
      </Paper>
      <Paper from={[90, 0, 0]} order={7}>
        <path d="M518 574 L 652 574 L 628 620 H 540 Z" fill="#F4583A" />
        <path d="M556 574 V 532 H 606 V 574 Z" fill="#12151F" />
      </Paper>
    </>
  );
}

function PomeloArt() {
  const cuts = Array.from({length: 9}, (_, i) => i * 40);
  return (
    <g transform="translate(24 56) scale(0.92)">
      <Paper from={[-120, -40, -30]}>
        <path d="M286 196 C 200 150 150 60 176 -30 C 268 -8 326 70 326 176 Z" fill="#1E6B49" />
      </Paper>
      <Paper from={[90, -80, 30]} order={1}>
        <path d="M322 180 C 330 80 408 6 512 6 C 510 104 444 178 350 200 Z" fill="#6FA83A" />
      </Paper>
      <Paper from={[0, 90, 0]} order={2}>
        <circle cx="330" cy="416" r="262" fill="#FFD25A" />
      </Paper>
      <Paper from={[0, 0, 90]} order={3}>
        <circle cx="330" cy="416" r="232" fill="#FFF3DF" />
      </Paper>
      {cuts.map((turn, i) => (
        <g key={turn} transform={\`rotate(\${turn} 330 416)\`}>
          <Paper from={[0, -70, 0]} order={4 + i}>
            <path d="M330 398 C 322 388 262 262 266 238 C 276 206 384 206 394 238 C 398 262 338 388 330 398 Z" fill={i % 3 === 1 ? '#E8364F' : '#F5566A'} />
          </Paper>
        </g>
      ))}
      <Paper from={[90, -160, 0]} order={12}>
        <path d="M514 20 L 562 34 L 452 440 L 404 426 Z" fill="#FFFFFF" />
        <path d="M500 74 L 548 88 L 538 126 L 490 112 Z M 478 154 L 526 168 L 516 206 L 468 192 Z M 456 234 L 504 248 L 494 286 L 446 272 Z M 434 314 L 482 328 L 472 366 L 424 352 Z" fill="#1E6B49" />
      </Paper>
    </g>
  );
}

function NightArt() {
  return (
    <>
      <Paper from={[0, -80, 0]}>
        <circle cx="510" cy="190" r="150" fill="#FFC93C" />
      </Paper>
      <Paper from={[-60, -40, 0]} order={1}>
        <path d="M44 60 l 12 26 28 4 -20 20 5 28 -25 -14 -25 14 5 -28 -20 -20 28 -4 Z" fill="#F6F1E4" />
        <path d="M344 10 l 8 18 19 3 -14 13 4 19 -17 -9 -17 9 4 -19 -14 -13 19 -3 Z" fill="#F6F1E4" />
      </Paper>
      <Paper from={[0, 90, 0]} order={2}>
        <path d="M-150 2200 V 700 C -146 560 -90 500 0 474 C 110 442 200 470 300 440 C 440 398 640 330 860 440 C 1060 540 1240 430 1500 470 V 2200 Z" fill="#4A3FA8" />
      </Paper>
      <Paper from={[0, 90, 0]} order={3}>
        <path d="M-110 2200 V 740 C -100 660 -40 630 60 622 C 300 600 600 606 1500 622 V 2200 Z" fill="#0C0A26" />
      </Paper>
      <Paper from={[-260, 0, 0]} order={4}>
        <path d="M66 300 C 66 276 82 262 106 262 H 560 C 604 262 624 290 632 330 L 652 440 V 588 H 66 Z" fill="#E8392B" />
      </Paper>
      <Paper from={[-260, 0, 0]} order={5}>
        <path d="M66 482 H 652 V 512 H 66 Z" fill="#F6F1E4" />
        {[98, 206, 314, 422].map(x => (
          <rect key={x} x={x} y="306" width="88" height="112" rx="8" fill={x === 314 ? '#8D7BE8' : '#FFC93C'} />
        ))}
        <path d="M532 306 H 570 C 588 306 596 318 602 340 L 620 418 H 532 Z" fill="#BFE3F2" />
      </Paper>
      <Paper from={[-260, 0, 0]} order={6}>
        <path d="M120 418 v -34 c 0 -10 8 -16 14 -20 a 17 17 0 1 1 18 0 c 8 4 14 10 14 20 v 34 Z" fill="#1D1A4B" />
        <path d="M444 418 v -34 c 0 -10 8 -16 14 -20 a 17 17 0 1 1 18 0 c 8 4 14 10 14 20 v 34 Z" fill="#1D1A4B" />
        <circle cx="180" cy="592" r="54" fill="#0C0A26" />
        <circle cx="528" cy="592" r="54" fill="#0C0A26" />
        <circle cx="180" cy="592" r="21" fill="#F6F1E4" />
        <circle cx="528" cy="592" r="21" fill="#F6F1E4" />
      </Paper>
      <Paper from={[0, -90, 0]} order={8}>
        <path d="M196 262 L 210 132 H 222 L 236 262 Z" fill="#F6F1E4" />
        <circle cx="216" cy="122" r="19" fill="#E8392B" />
        <path d="M172 158 a 58 58 0 0 1 0 -72 l 14 11 a 40 40 0 0 0 0 50 Z M 260 158 a 58 58 0 0 0 0 -72 l -14 11 a 40 40 0 0 1 0 50 Z M 142 182 a 97 97 0 0 1 0 -120 l 14 11 a 79 79 0 0 0 0 98 Z M 290 182 a 97 97 0 0 0 0 -120 l -14 11 a 79 79 0 0 1 0 98 Z" fill="#F6F1E4" />
      </Paper>
    </>
  );
}

function shell(cx: number, cy: number, rx: number, ry: number, rough: number, seed: number): string {
  const points = Array.from({length: 26}, (_, i) => {
    const a = (i / 26) * Math.PI * 2;
    const wobble = 1 + rough * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 + seed * 2.3) * 0.32 + Math.sin(a * 11 + seed) * 0.2);
    const taper = 1 - 0.22 * Math.sin(a);
    return \`\${(cx + Math.cos(a) * rx * wobble * taper).toFixed(0)} \${(cy + Math.sin(a) * ry * wobble).toFixed(0)}\`;
  });
  return \`M\${points.join('L')}Z\`;
}

function TideArt() {
  const shells = [
    {x: 196, y: 222, turn: -38, k: 1, order: 1},
    {x: 520, y: 220, turn: 34, k: 0.92, order: 4},
    {x: 330, y: 520, turn: 8, k: 1.18, order: 7},
  ];
  return (
    <>
      <Paper from={[0, 40, 40]}>
        <circle cx="350" cy="370" r="352" fill="#F6F1E4" />
      </Paper>
      <Paper from={[0, 40, -40]} order={1}>
        <circle cx="350" cy="370" r="306" fill="#DCEBE4" />
      </Paper>
      {shells.map(({x, y, turn, k, order}) => (
        <g key={x} transform={\`translate(\${x} \${y}) rotate(\${turn}) scale(\${k})\`}>
          <Paper from={[0, -90, 30]} order={order}>
            <path d={shell(0, 0, 118, 158, 0.13, x)} fill="#2C5A57" />
          </Paper>
          <Paper from={[0, -90, 30]} order={order + 1}>
            <path d={shell(0, 4, 102, 140, 0.1, x + 2)} fill="#86A9A0" />
            <path d={shell(2, 8, 84, 118, 0.07, x + 4)} fill="#FFFFFF" />
          </Paper>
          <Paper from={[0, -40, 0]} order={order + 2}>
            <path d={shell(2, 20, 54, 78, 0.12, x + 7)} fill="#D9CFC2" />
            <path d={shell(10, 34, 27, 38, 0.1, x + 9)} fill="#8E9A92" />
          </Paper>
        </g>
      ))}
      <Paper from={[120, 60, 50]} order={10}>
        <path d="M528 420 A 112 112 0 0 1 660 566 Z" fill="#F2B705" />
        <path d="M542 440 A 90 90 0 0 1 644 552 Z" fill="#FFF3B8" />
        <path d="M556 456 l 34 34 -18 -38 Z M 584 456 l 14 38 16 -26 Z M 622 478 l -16 22 28 2 Z M 606 508 l 34 28 -4 -28 Z" fill="#F2B705" />
      </Paper>
      <Paper from={[0, -60, 0]} order={11}>
        <circle cx="356" cy="592" r="20" fill="#FFFFFF" />
      </Paper>
    </>
  );
}

function KilnArt() {
  return (
    <g transform="translate(-14 40) scale(0.92)">
      <Paper from={[0, 120, 0]}>
        <path d="M96 640 C 40 440 130 360 150 220 C 220 270 232 340 226 392 C 292 320 296 180 262 40 C 404 110 452 240 446 356 C 480 324 494 288 492 244 C 612 352 640 500 600 640 Z" fill="#E8392B" />
      </Paper>
      <Paper from={[0, 90, 0]} order={1}>
        <path d="M190 640 C 160 520 220 470 240 390 C 290 430 300 480 296 520 C 350 470 366 400 356 320 C 450 400 540 500 500 640 Z" fill="#FFB238" />
      </Paper>
      <Paper from={[0, 60, 0]} order={2}>
        <rect x="-40" y="622" width="800" height="40" fill="#3A0C1E" />
      </Paper>
      <Paper from={[-120, 0, -10]} order={3}>
        <path d="M70 622 C 0 540 14 420 82 386 C 90 366 84 344 72 326 H 192 C 180 344 174 366 182 386 C 250 420 264 540 194 622 Z" fill="#2B62E3" />
        <path d="M24 470 C 90 448 174 448 240 470 L 244 510 C 174 486 90 486 20 510 Z" fill="#F6F1E4" />
      </Paper>
      <Paper from={[0, 90, 8]} order={4}>
        <path d="M282 484 H 470 C 470 560 438 622 376 622 C 314 622 282 560 282 484 Z" fill="#F6F1E4" />
        <path d="M282 484 H 470 L 468 512 H 284 Z" fill="#C6432B" />
      </Paper>
      <Paper from={[140, 0, 10]} order={5}>
        <path fillRule="evenodd" d="M514 398 H 640 V 430 C 706 424 732 462 726 510 C 720 560 688 582 640 578 V 622 H 514 Z M 640 466 V 542 C 668 544 686 532 688 506 C 690 478 668 464 640 466 Z" fill="#1E6B49" />
        <circle cx="577" cy="510" r="27" fill="#FFC93C" />
      </Paper>
      <Paper from={[0, -70, 0]} order={6}>
        <path d="M372 484 C 376 420 340 392 312 384 C 306 424 326 462 372 484 Z" fill="#1E6B49" />
        <path d="M376 484 C 366 400 400 340 448 312 C 466 384 432 448 376 484 Z" fill="#6FA83A" />
      </Paper>
    </g>
  );
}

const ART: Record<ClientId, () => ReactNode> = {tern: TernArt, pomelo: PomeloArt, night: NightArt, tide: TideArt, kiln: KilnArt};
/** A close crop for the second frame of each reel. */
const CROPS: Record<ClientId, string> = {tern: '300 210 330 330', pomelo: '170 90 330 330', night: '60 240 330 330', tide: '180 360 330 330', kiln: '240 330 330 330'};

function Art({id, viewBox = '0 0 720 720', isFill = false}: {id: ClientId; viewBox?: string; isFill?: boolean}) {
  const Picture = ART[id];
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(isFill ? s.fill : s.art)}>
      <Picture />
    </svg>
  );
}

const pageOf = (client: Client) => \`light-dark(\${client.day}, \${client.dusk})\`;
const inkOf = (client: Client) => \`light-dark(\${client.ink}, \${client.duskInk})\`;

function StudioMark() {
  return (
    <svg width="28" height="24" viewBox="0 0 28 24" fill="currentColor" aria-hidden>
      <path d="M0 0h17a11.5 11.5 0 0 0 0 24H0Z" />
      <path d="M20 3.2a9.2 9.2 0 0 1 0 17.6Z" />
    </svg>
  );
}

// ============= WORK =============

/** Three frames: the picture, a close crop, the wordmark. Runs while pointed at. */
function Reel({client, isLow, onOpen}: {client: Client; isLow: boolean; onOpen: () => void}) {
  const [frame, setFrame] = useState(0);
  const [isRunning, setRunning] = useState(false);
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => setFrame(now => (now + 1) % 3), 1100);
    return () => window.clearInterval(timer);
  }, [isRunning]);
  const start = () => {
    setRunning(true);
    setFrame(1);
  };
  const stop = () => {
    setRunning(false);
    setFrame(0);
  };
  const wordSize = client.word.length > 6 ? 'clamp(64px, 8.4vw, 124px)' : 'clamp(88px, 12vw, 180px)';
  return (
    <button type="button" onClick={onOpen} onPointerEnter={start} onPointerLeave={stop} onFocus={start} onBlur={stop} {...stylex.props(s.tile)}>
      <span style={{display: 'block', backgroundColor: pageOf(client)}} {...stylex.props(s.reel, isLow && s.reelLow)}>
        <span {...stylex.props(s.frame, frame === 0 && s.frameOn)}>
          <Art id={client.id} viewBox={client.id === 'tern' ? '-90 14 900 650' : '-60 -40 840 800'} isFill />
        </span>
        <span {...stylex.props(s.frame, frame === 1 && s.frameOn)}>
          <Art id={client.id} viewBox={CROPS[client.id]} isFill />
        </span>
        <span style={{backgroundColor: client.second, color: client.secondInk}} {...stylex.props(s.frame, frame === 2 && s.frameOn)}>
          <span style={{fontSize: wordSize}} {...stylex.props(s.word)}>
            {client.word}
          </span>
        </span>
      </span>
      <span {...stylex.props(s.tileText)}>
        <span>
          <span {...stylex.props(s.strong)}>{client.name}</span>
          <br />
          <span {...stylex.props(s.quiet)}>{client.what}</span>
        </span>
        <span aria-hidden {...stylex.props(s.ticks)}>
          {[0, 1, 2].map(i => (
            <span key={i} {...stylex.props(s.tick, frame === i && s.tickOn)} />
          ))}
        </span>
      </span>
    </button>
  );
}

function Work({onOpen}: {onOpen: (id: ClientId) => void}) {
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const shown = CLIENTS.filter(client => kind === 'all' || client.kinds.includes(kind));
  const isAll = kind === 'all';
  return (
    <>
      <div {...stylex.props(s.workHead)}>
        <h2 {...stylex.props(s.h2)}>Five we would do again</h2>
        <SegmentedControl label="Kind of work" size="lg" value={kind} onChange={value => setKind(value as Kind | 'all')}>
          {KINDS.map(item => (
            <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
          ))}
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.work)}>
        {shown.map((client, i) => {
          const isLow = !isAll || i > 1;
          const isWide = isAll && i === 0;
          const isSlim = isAll && i === 1;
          const isThird = isLow;
          return (
            <div key={client.id} {...stylex.props(isWide && s.wide, isSlim && s.slim, isThird && s.third)}>
              <Reel client={client} isLow={isLow} onOpen={() => onOpen(client.id)} />
            </div>
          );
        })}
      </div>
    </>
  );
}

function Case({id, onMove, onClose}: {id: ClientId; onMove: (id: ClientId) => void; onClose: () => void}) {
  const at = CLIENTS.findIndex(client => client.id === id);
  const client = CLIENTS[at];
  const before = CLIENTS[(at + CLIENTS.length - 1) % CLIENTS.length];
  const next = CLIENTS[(at + 1) % CLIENTS.length];
  return (
    <>
      <DialogHeader title={client.name} subtitle={client.what} onOpenChange={onClose} />
      <div {...stylex.props(s.caseBody)}>
      <div style={{backgroundColor: pageOf(client)}} {...stylex.props(s.caseHead)}>
        <Art key={id} id={id} viewBox="-60 20 840 640" isFill />
      </div>
      <dl {...stylex.props(s.caseText)}>
        <dt {...stylex.props(s.dt)}>What they had</dt>
        <dd {...stylex.props(s.dd)}>{client.asked}</dd>
        <dt {...stylex.props(s.dt)}>What we made</dt>
        <dd {...stylex.props(s.dd)}>{client.made}</dd>
        <dt {...stylex.props(s.dt)}>What happened</dt>
        <dd {...stylex.props(s.dd)}>{client.after}</dd>
      </dl>
      <div {...stylex.props(s.caseFoot)}>
        <Button size="lg" variant="ghost" label={before.name} icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => onMove(before.id)} />
        <Button size="lg" variant="ghost" label={next.name} endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => onMove(next.id)} />
      </div>
      </div>
    </>
  );
}

// ============= BRIEF =============

function Brief() {
  const [picked, setPicked] = useState<string[]>(['name', 'mark', 'boxes', 'signs']);
  const [start, setStart] = useState('may');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const parts = PARTS.filter(part => picked.includes(part.id));
  const price = parts.reduce((sum, part) => sum + part.price, 0);
  // Jobs overlap: the longest runs in full, the others run at half length beside it.
  const longest = Math.max(0, ...parts.map(part => part.weeks));
  const weeks = longest + Math.ceil((parts.reduce((sum, part) => sum + part.weeks, 0) - longest) / 2);
  const month = STARTS.find(item => item.id === start) ?? STARTS[0];
  const toggle = (id: string) => {
    setPicked(now => (now.includes(id) ? now.filter(item => item !== id) : [...now, id]));
    setSent(false);
  };
  const send = () => {
    if (parts.length === 0) setError('Choose at least one thing first');
    else if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setSent(true);
    else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
  };
  return (
    <div {...stylex.props(s.brief)}>
      <div>
        {PARTS.map(part => (
          <div key={part.id} {...stylex.props(s.part)}>
            <CheckboxInput label={part.name} description={part.note} value={picked.includes(part.id)} onChange={() => toggle(part.id)} />
            <div {...stylex.props(s.partCost, s.num)}>
              <div {...stylex.props(s.strong)}>{usd(part.price)}</div>
              <div {...stylex.props(s.quiet)}>{part.weeks} weeks</div>
            </div>
          </div>
        ))}
        <div aria-live="polite" {...stylex.props(s.total)}>
          <span {...stylex.props(s.totalBig)}>{usd(price)}</span>
          <span>{weeks > 0 ? \`\${weeks} weeks, because some of it overlaps\` : 'Nothing chosen yet'}</span>
        </div>
      </div>
      <div>
        <div {...stylex.props(s.pile)}>
          {parts.length === 0 && <div {...stylex.props(s.blank)}>Choose something and it lands here</div>}
          {parts.map((part, i) => {
            const lean = [-2.2, 1.6, -0.9, 2.4, -1.5][i];
            return (
              <div key={part.id} style={{backgroundColor: part.paper, color: part.ink, insetBlockEnd: i * 48, transform: \`translateX(\${lean * 4}px) rotate(\${lean}deg)\`}} {...stylex.props(s.sheet)}>
                {part.name}
              </div>
            );
          })}
        </div>
        {isSent ? (
          <p role="status" {...stylex.props(s.sub)}>
            Got it. Ada will write to {email.trim()} within two days with questions, and we will hold a place in {month.label}.
          </p>
        ) : (
          <div {...stylex.props(s.form)}>
            <div>
              <SegmentedControl label="Start in" size="lg" layout="fill" value={start} onChange={setStart}>
                {STARTS.map(item => (
                  <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                ))}
              </SegmentedControl>
              <div style={{marginBlockStart: 8}} {...stylex.props(s.quiet)}>
                {month.note} for a {month.label} start
              </div>
            </div>
            <TextInput
              type="email"
              size="lg"
              label="Your email"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              onEnter={send}
              status={error ? {type: 'error', message: error} : undefined}
              width="100%"
            />
            <Button variant="primary" label="Send this brief" onClick={send} xstyle={s.cta} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function AgencyPortfolioLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [shownId, setShownId] = useState<ClientId>('tern');
  const [openId, setOpenId] = useState<ClientId | null>(null);
  const workRef = useRef<HTMLElement>(null);
  const briefRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const client = CLIENTS.find(item => item.id === shownId) ?? CLIENTS[0];
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Work', onClick: () => go(workRef)},
    {label: 'Prices', onClick: () => go(briefRef)},
    {label: 'People', onClick: () => go(peopleRef)},
  ];
  const page = {...theme, '--of-page': pageOf(client), '--of-ink': inkOf(client)} as CSSProperties;
  // Buttons that sit on a client's colour borrow that client's ink.
  const onPage = {'--color-accent': 'var(--of-ink)', '--color-on-accent': 'var(--of-page)', '--color-text-primary': 'var(--of-ink)'} as CSSProperties;

  return (
    <div style={page} {...stylex.props(s.root)}>
      <PaperFilter />
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div style={onPage} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <StudioMark />
                Offcut
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Start a project" onClick={() => go(briefRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.heroWords)}>
                    <h1 {...stylex.props(s.intro)}>Offcut is a studio of seven. We draw names, boxes, and signs, and we start with scissors.</h1>
                    <ul {...stylex.props(s.index)}>
                      {CLIENTS.map(item => {
                        const isOn = item.id === shownId;
                        return (
                          <li key={item.id}>
                            <button type="button" onPointerEnter={event => event.pointerType === 'mouse' && setShownId(item.id)} onFocus={event => event.currentTarget.matches(':focus-visible') && setShownId(item.id)} onClick={() => (isOn ? setOpenId(item.id) : setShownId(item.id))} {...stylex.props(s.entry, isOn && s.entryOn)}>
                              {item.name}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div style={onPage} {...stylex.props(s.what)}>
                      <Button variant="primary" label="See the case" onClick={() => setOpenId(shownId)} xstyle={s.cta} />
                      <span {...stylex.props(s.whatText)}>{client.what}</span>
                    </div>
                  </div>
                  <div {...stylex.props(s.picture)}>
                    <div key={shownId} {...stylex.props(s.heroArt)}>
                      <Art id={shownId} />
                    </div>
                  </div>
                </div>
              </section>

              <section ref={workRef} {...stylex.props(s.wrap, s.section)}>
                <Work onOpen={setOpenId} />
              </section>

              <section ref={briefRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>What it costs</h2>
                <Brief />
              </section>

              <section ref={peopleRef} {...stylex.props(s.wrap, s.section, s.people)}>
                <div>
                  <h2 {...stylex.props(s.h2)}>Seven of us</h2>
                  <p style={{marginBlockStart: 16}} {...stylex.props(s.sub)}>
                    Everyone you meet does the work. There is no account manager, and one of us is a dog.
                  </p>
                </div>
                <ul {...stylex.props(s.names)}>
                  {PEOPLE.map(([name, role]) => (
                    <li key={name} {...stylex.props(s.person)}>
                      <span {...stylex.props(s.personName)}>{name}</span>
                      <span {...stylex.props(s.quiet)}>{role}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Offcut, 9 Papermill Yard, Bristol. Come by on a Thursday.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['hello@offcut.example', 'Shop', 'Prints', 'Privacy'].map(link => (
                    <a key={link} href="#agency-portfolio-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
              <svg viewBox="0 0 1440 230" preserveAspectRatio="xMidYMax slice" aria-hidden {...stylex.props(s.scraps)}>
                {SCRAPS.map(([d, fill], i) => (
                  <g key={i} filter="url(#of-paper)">
                    <path d={d} fill={fill} />
                  </g>
                ))}
              </svg>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog isOpen={openId !== null} onOpenChange={() => setOpenId(null)} width={760}>
        {openId && <Case id={openId} onMove={setOpenId} onClose={() => setOpenId(null)} />}
      </Dialog>
    </div>
  );
}

/** The floor of the studio: what is left when the shapes are cut out. */
const SCRAPS: [string, string][] = [
  ['M-20 240 C 60 60 180 90 250 150 C 300 190 300 210 330 240 Z', '#2B62E3'],
  ['M210 240 L 260 96 L 420 130 L 470 240 Z M 316 150 a 34 34 0 1 0 0.1 0 Z', '#FFC93C'],
  ['M400 240 C 400 130 500 90 560 140 C 610 60 720 90 730 240 Z', '#F6F1E4'],
  ['M650 240 L 700 120 L 760 170 L 820 70 L 880 180 L 930 130 L 980 240 Z', '#1E6B49'],
  ['M900 240 a 120 120 0 0 1 240 0 h -54 a 66 66 0 0 0 -132 0 Z', '#F2B9CB'],
  ['M1080 240 C 1120 110 1220 140 1240 60 C 1330 90 1350 170 1470 130 V 240 Z', '#1D1A4B'],
];
`;export{e as default};