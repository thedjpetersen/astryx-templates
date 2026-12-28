var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Blog & Content Sections — the front page of The Long Way, a magazine about
 * going places by train.
 *
 * Frame: LayoutHeader (name, sections, letter) | LayoutContent, one scrolling
 * page: the carriage with three stories in its windows, the index of every
 * story, a night panorama with a pull quote, the letter sign-up, footer.
 * Stories open in a reading Drawer.
 *
 * Every story is illustrated by the view from its own train. The views are
 * drawn from a few repeating layers that slide at different speeds. In the
 * reader the contents list is a line: headings are stops, and the train moves
 * along it as you read.
 *
 * Responsive contract:
 * - >=960px: one wide window beside two smaller ones.
 * - <960px: windows stack; the index drops the writer.
 * - <=640px: the index drops the section and small windows; the reader fills
 *   the screen.
 *
 * Container policy: windows and rows. The only boxed thing is the ticket.
 *
 * Fixture policy: eight fixed stories with full text and drawn views. No
 * clocks, randomness, or network images.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowRightIcon, BookmarkIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type ViewId = 'fjord' | 'prairie' | 'night' | 'vines' | 'city' | 'snow' | 'desert' | 'coast';
type Section = 'Journeys' | 'Food' | 'People' | 'How to';

interface Stop {
  title: string;
  text: string[];
}
interface Story {
  id: string;
  title: string;
  lede: string;
  section: Section;
  writer: string;
  minutes: number;
  view: ViewId;
  stops: Stop[];
}

const STORIES: Story[] = [
  {
    id: 'north',
    title: 'Ten hours north, and nobody looked at a phone',
    lede: 'The day train to Bodø crosses the Arctic Circle in the early evening. The driver slows down so you can see it.',
    section: 'Journeys',
    writer: 'Ingrid Solheim',
    minutes: 9,
    view: 'fjord',
    stops: [
      {title: 'Leaving', text: ['The seven o’clock train out of Trondheim is never full. A man in the next row had brought his own butter. He put it on the windowsill, where it stayed exactly as cold as he wanted until lunch.', 'For the first hour the line keeps to the water, close enough that you lean away from it on the bends.']},
      {title: 'The slow part', text: ['After Mosjøen the valley narrows and the phone signal goes. A few people held theirs up to the glass, then put them away. Somebody began a card game, and by the next stop there were six of them playing it.', 'I had packed two books. I read one page, four times, and gave up on it for the window.']},
      {title: 'The circle', text: ['There is a cairn on each side of the track where the circle runs. The driver came on and said, in three languages, that we would be going at walking pace for a minute, and that there was no need to rush to one side because there was one on both.', 'Everyone rushed to one side.']},
    ],
  },
  {
    id: 'dining',
    title: 'Soup at eighty miles an hour',
    lede: 'A cook, a coal stove, and a kitchen that never stops moving.',
    section: 'Food',
    writer: 'Bálint Rácz',
    minutes: 6,
    view: 'vines',
    stops: [
      {title: 'The galley', text: ['Zsuzsa’s kitchen is two steps long. She fills pots to a line she has scratched inside each one, because a full pot on the curve before Győr is a pot on the floor.']},
      {title: 'The rule about soup', text: ['Soup is served in the straight sections only. She knows them by heart, and so do the regulars, who order it late and wait.', 'In eleven years she has spilled it on two people. One of them was the line’s director, and she says that one was the track’s fault.']},
      {title: 'The last table', text: ['When the train empties she sits down at table four, on the side with the vineyards, and eats what is left. It is always the soup.']},
    ],
  },
  {
    id: 'porter',
    title: 'What the night porter knows',
    lede: 'Who sleeps, who paces, and who gets off at a stop they did not buy a ticket for.',
    section: 'People',
    writer: 'Amara Diallo',
    minutes: 11,
    view: 'night',
    stops: [
      {title: 'After ten', text: ['Emile walks the length of the train every ninety minutes. He can tell from the corridor who is asleep. “You can hear someone trying to sleep,” he says. “It is louder.”']},
      {title: 'Two in the morning', text: ['The quietest hour belongs to people who have decided something. They stand by the door with their bags an hour too soon. He brings them tea and does not ask.', 'Once, a woman handed him her ticket to Nice and got off in Dijon. She wrote to him a year later. He keeps the letter in his jacket.']},
      {title: 'Coffee', text: ['By six there is a line for the washroom, and everyone pretends they slept. Emile knocks twice on each door. He has never once had to knock three times.']},
    ],
  },
  {
    id: 'prairie',
    title: 'Wheat, wheat, wheat, grain elevator',
    lede: 'Two days across the flat middle, and why you should stay awake for it.',
    section: 'Journeys',
    writer: 'Cole Whitford',
    minutes: 8,
    view: 'prairie',
    stops: [
      {title: 'Day one', text: ['People tell you to sleep through this part. By noon I had counted fourteen grain elevators and could tell them apart, the way you can with cousins.']},
      {title: 'The weather', text: ['You see rain here an hour before it arrives. It stands on the horizon like a wall somebody is building, and then you are inside it, and then it is behind you.']},
      {title: 'Day two', text: ['On the second morning a hill appeared. The whole carriage stood up.']},
    ],
  },
  {
    id: 'sleep',
    title: 'How to sleep sitting up',
    lede: 'Pick the right seat, lose the neck pillow, and take your shoes off early.',
    section: 'How to',
    writer: 'Mina Okafor',
    minutes: 4,
    view: 'city',
    stops: [
      {title: 'Choose the seat', text: ['Middle of the carriage, away from the doors and the wheels. Take the window on the side that will be dark at sunrise.']},
      {title: 'Build the corner', text: ['A coat folded into the gap between seat and window beats any pillow you can buy at a station. Lean on it with your shoulder, not your head.']},
      {title: 'Give up properly', text: ['If you are awake after forty minutes, get up and walk to the far end. Come back and start again. Lying still and hoping has never worked for anyone.']},
    ],
  },
  {
    id: 'nine',
    title: 'The station with nine passengers',
    lede: 'It has a clock, a stove, and a stationmaster who knows all their birthdays.',
    section: 'People',
    writer: 'Hana Mori',
    minutes: 7,
    view: 'snow',
    stops: [
      {title: 'The 7:04', text: ['Nine people take the 7:04, and Mr. Endo lights the stove at six so the room is warm for them. If only eight arrive he looks up the road before he lets the train go.']},
      {title: 'The numbers', text: ['The railway worked out what it costs to keep the station open and sent him the figure. He framed it and hung it by the clock, where the nine of them can read it.']},
      {title: 'Snow', text: ['In February the line closed for two days. On the third morning all nine were on the platform with shovels.']},
    ],
  },
  {
    id: 'desert',
    title: 'The line that melts at noon',
    lede: 'In August the rails get too hot to use, so the timetable takes a siesta.',
    section: 'Journeys',
    writer: 'Yusuf Karaca',
    minutes: 6,
    view: 'desert',
    stops: [
      {title: 'Before dawn', text: ['We left at four with the windows open. The stationmaster had painted the rails white, which keeps them a few degrees cooler and makes them look like chalk marks on the sand.']},
      {title: 'Noon', text: ['At eleven we stopped in the shade of a water tower and did not move for five hours. A family unrolled a carpet between the tracks. I have never been so well fed by a delay.']},
      {title: 'Evening', text: ['The rails ticked as they cooled. When the ticking stopped, the driver stood up, folded his chair, and we went on.']},
    ],
  },
  {
    id: 'pack',
    title: 'Pack for the platform, not the trip',
    lede: 'One bag you can lift over your head, and five things that earn their place in it.',
    section: 'How to',
    writer: 'Mina Okafor',
    minutes: 5,
    view: 'coast',
    stops: [
      {title: 'The test', text: ['Pack, then carry the bag up two flights of stairs without stopping. Whatever you were cursing on the second flight stays at home.']},
      {title: 'The five', text: ['A knife that is legal where you are going. A cloth. A long cable. A mug with a lid. A paper map, because it is the only thing on the list that will start a conversation.']},
      {title: 'The empty third', text: ['Leave a third of the bag empty. You will buy cheese.']},
    ],
  },
];

const FRONT = [STORIES[0], STORIES[1], STORIES[3]];
const NIGHT = STORIES[2];
const SECTIONS: ('All' | Section)[] = ['All', 'Journeys', 'Food', 'People', 'How to'];

// ============= STYLES =============

const BLUE = 'var(--lw-blue)';
const GOLD = '#E9B44C';

const theme = {
  '--color-background-body': 'light-dark(#F8F9F7, #0E1013)',
  '--color-background-surface': 'light-dark(#F8F9F7, #0E1013)',
  '--color-accent': 'light-dark(#16315F, #E9B44C)',
  '--color-text-accent': 'light-dark(#16315F, #E9B44C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D1608)',
  '--color-text-primary': 'light-dark(#14181F, #EFF0EE)',
  '--color-text-secondary': 'light-dark(#5B626D, #A2A8B1)',
  '--lw-blue': 'light-dark(#16315F, #14294D)',
  '--lw-rim': 'light-dark(#0D2145, #0A1833)',
  '--lw-ticket': 'light-dark(#F2C98A, #E2B26B)',
} as CSSProperties;
const onBlue = {colorScheme: 'dark', '--color-text-primary': '#FFFFFF', '--color-accent': '#FFFFFF', '--color-on-accent': '#16315F'} as CSSProperties;
const onTicket = {colorScheme: 'light', '--color-text-primary': '#2B1D0A', '--color-text-secondary': '#5E4522', '--color-accent': '#2B1D0A', '--color-on-accent': '#FFFFFF', '--color-background-popover': '#FFFFFF'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const travel = stylex.keyframes({
  '0%': {transform: 'translateX(0)'},
  '100%': {transform: 'translateX(-800px)'},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {boxSizing: 'border-box', width: '100%', maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {fontSize: 22, fontWeight: 800, letterSpacing: '-0.045em', marginInlineEnd: 'auto', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [STACK]: 'none'}, gap: 2, marginInlineEnd: 8},

  // ---- carriage ----
  carriage: {backgroundColor: BLUE, color: '#FFFFFF', paddingBlockStart: {default: 32, [PHONE]: 16}, paddingBlockEnd: {default: 40, [PHONE]: 32}, borderBlockEndWidth: 6, borderBlockEndStyle: 'solid', borderBlockEndColor: GOLD},
  windows: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.72fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, gridTemplateRows: {default: 'auto auto', [STACK]: 'none'}, columnGap: 32, rowGap: {default: 24, [PHONE]: 32}},
  lead: {gridRow: {default: '1 / 3', [STACK]: 'auto'}},
  story: {position: 'relative'},
  // The button covers its whole story, so the window is part of the target.
  open: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    letterSpacing: 'inherit',
    textAlign: 'start',
    textWrap: 'inherit',
    cursor: 'pointer',
    borderRadius: 6,
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: GOLD,
    outlineOffset: 4,
    '::after': {content: '""', position: 'absolute', inset: 0, borderRadius: 34},
  },
  leadTitle: {margin: 0, color: 'inherit', marginBlockStart: 26, fontSize: {default: 46, [STACK]: 40, [PHONE]: 31}, lineHeight: {default: '48px', [STACK]: '42px', [PHONE]: '34px'}, fontWeight: 780, letterSpacing: '-0.042em', textWrap: 'balance'},
  sideTitle: {margin: 0, color: 'inherit', marginBlockStart: 17, fontSize: 22, lineHeight: '26px', fontWeight: 720, letterSpacing: '-0.025em', textWrap: 'balance'},
  standfirst: {margin: 0, marginBlockStart: 8, maxWidth: 620, fontSize: 17, lineHeight: '25px', color: 'rgba(255,255,255,0.8)', textWrap: 'pretty'},

  pane: {position: 'relative', overflow: 'hidden', width: '100%', borderRadius: 34, backgroundColor: '#0A1833', boxShadow: '0 0 0 7px var(--lw-rim), 0 0 0 9px rgba(255,255,255,0.18)'},
  paneSmall: {borderRadius: 12, boxShadow: '0 0 0 3px var(--lw-rim)'},
  paneTall: {height: {default: 412, [PHONE]: 232}},
  paneSide: {height: {default: 236, [STACK]: 280, [PHONE]: 180}},
  paneReader: {height: {default: 260, [PHONE]: 190}},
  view: {display: 'block', width: '100%', height: '100%'},
  hopper: {position: 'absolute', insetInline: 0, insetBlockStart: '20%', height: 5, backgroundColor: 'var(--lw-rim)'},
  layer: (time: string) => ({animationName: {default: travel, [REDUCED]: 'none'}, animationDuration: time, animationTimingFunction: 'linear', animationIterationCount: 'infinite'}),

  // ---- panorama ----
  panorama: {position: 'relative', overflow: 'hidden', height: {default: 520, [PHONE]: 460}, marginBlockStart: {default: 96, [PHONE]: 64}, color: '#FFFFFF', backgroundColor: '#0B1430'},
  panoramaView: {position: 'absolute', inset: 0},
  sky: {position: 'absolute', insetInline: 0, insetBlockStart: 0, width: '100%', height: 290, pointerEvents: 'none'},
  skyWide: {display: {default: 'inline', [STACK]: 'none'}},
  quoteIn: {position: 'relative', paddingBlockStart: {default: 64, [PHONE]: 40}},
  quote: {margin: 0, maxWidth: 760, fontSize: {default: 54, [PHONE]: 34}, lineHeight: {default: '57px', [PHONE]: '37px'}, fontWeight: 760, letterSpacing: '-0.042em', textWrap: 'balance'},
  quoteBy: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginBlockStart: 22, color: 'rgba(255,255,255,0.84)'},

  // ---- index ----
  section: {paddingBlockStart: {default: 88, [PHONE]: 60}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 48, [PHONE]: 34}, lineHeight: {default: '50px', [PHONE]: '37px'}, fontWeight: 780, letterSpacing: '-0.042em', textWrap: 'balance'},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBlockStart: 24, marginBlockEnd: 12},
  scroller: {boxSizing: 'border-box', maxWidth: {default: '100%', [PHONE]: 'none'}, width: {default: 'auto', [PHONE]: 'calc(100% + 32px)'}, marginInline: {default: 0, [PHONE]: -16}, paddingInline: {default: 0, [PHONE]: 16}, overflowX: 'auto', scrollbarWidth: 'none'},
  sections: {width: 'max-content', maxWidth: 'none'},
  search: {width: {default: 260, [PHONE]: '100%'}, marginInlineStart: {default: 'auto', [PHONE]: 0}},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  item: {display: 'flex', alignItems: 'center', gap: 4, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '112px minmax(0, 1fr) 90px 140px 64px', [STACK]: '112px minmax(0, 1fr) 90px 56px', [PHONE]: 'minmax(0, 1fr) auto'},
    columnGap: {default: 24, [PHONE]: 12},
    alignItems: 'center',
    flexGrow: 1,
    minWidth: 0,
    paddingBlock: 13,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  thumb: {display: {default: 'block', [PHONE]: 'none'}, height: 64},
  rowTitle: {display: 'block', fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '25px', [PHONE]: '23px'}, fontWeight: 680, letterSpacing: '-0.022em', textWrap: 'pretty'},
  rowLede: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  quiet: {color: 'var(--color-text-secondary)'},
  hidePhone: {display: {default: 'inline', [PHONE]: 'none'}},
  hideStack: {display: {default: 'inline', [STACK]: 'none'}},
  num: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  none: {paddingBlock: 40, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16},

  // ---- ticket ----
  letter: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1.15fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 28, alignItems: 'center'},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 440, fontSize: 18, lineHeight: '27px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  ticket: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 128px', [PHONE]: 'minmax(0, 1fr)'}, backgroundColor: 'var(--lw-ticket)', color: '#2B1D0A', borderRadius: 18},
  ticketMain: {padding: {default: 32, [PHONE]: 22}, minWidth: 0},
  ticketTitle: {fontSize: 28, lineHeight: '32px', fontWeight: 780, letterSpacing: '-0.035em'},
  ticketRow: {display: 'flex', gap: 32, marginBlock: 18},
  ticketLabel: {display: 'block', fontSize: 14, lineHeight: '18px', color: '#5E4522'},
  ticketValue: {fontWeight: 680},
  form: {display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8},
  grow: {flexGrow: 1, flexBasis: 180, minWidth: 0},
  tall: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  stub: {position: 'relative', display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', justifyContent: 'center', borderInlineStartWidth: 3, borderInlineStartStyle: 'dotted', borderInlineStartColor: 'rgba(43,29,10,0.45)'},
  punch: {width: 44, height: 44, borderRadius: '50%', borderWidth: 3, borderStyle: 'dashed', borderColor: 'rgba(43,29,10,0.4)', boxSizing: 'border-box'},
  punched: {borderStyle: 'none', backgroundColor: 'var(--color-background-body)'},
  serial: {position: 'absolute', insetBlockEnd: 18, fontSize: 14, fontWeight: 650, fontVariantNumeric: 'tabular-nums'},

  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBlockStart: {default: 104, [PHONE]: 64}, paddingBlock: 28, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},

  // ---- reader ----
  reader: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)'},
  readerBar: {display: 'flex', alignItems: 'center', gap: 4, paddingBlock: 10, paddingInline: {default: 24, [PHONE]: 12}},
  line: {position: 'relative', flexGrow: 1, height: 44, minWidth: 0, marginInlineEnd: {default: 28, [PHONE]: 16}},
  rail: {position: 'absolute', insetInline: 0, insetBlockStart: 13, height: 3, borderRadius: 2, backgroundColor: 'var(--color-border-emphasized)'},
  railDone: {position: 'absolute', insetInlineStart: 0, insetBlockStart: 13, height: 3, borderRadius: 2, backgroundColor: 'var(--color-accent)'},
  stop: {
    position: 'absolute',
    insetBlockStart: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    paddingBlockStart: 8,
    paddingInline: 0,
    paddingBlockEnd: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    font: 'inherit',
    fontSize: 14,
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    borderRadius: 4,
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  stopOn: {color: 'var(--color-text-primary)', fontWeight: 650},
  stopName: {display: {default: 'inline', [PHONE]: 'none'}},
  dot: {width: 13, height: 13, boxSizing: 'border-box', borderRadius: '50%', borderWidth: 3, borderStyle: 'solid', borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-background-body)'},
  train: {position: 'absolute', insetBlockStart: 1, width: 34, height: 18, marginInlineStart: -10, pointerEvents: 'none'},
  readerScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingBlockStart: 12, paddingBlockEnd: 48},
  readerTitle: {margin: 0, marginBlockStart: 28, color: 'inherit', fontSize: {default: 46, [PHONE]: 34}, lineHeight: {default: '48px', [PHONE]: '37px'}, fontWeight: 780, letterSpacing: '-0.042em', textWrap: 'balance'},
  readerLede: {margin: 0, marginBlockStart: 14, fontSize: 21, lineHeight: '30px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  readerBy: {marginBlockStart: 14, fontWeight: 600},
  readerH3: {margin: 0, marginBlockStart: 40, marginBlockEnd: 10, color: 'inherit', fontSize: 25, lineHeight: '30px', fontWeight: 740, letterSpacing: '-0.028em', scrollMarginTop: 16},
  readerP: {margin: 0, marginBlockEnd: 18, color: 'inherit', fontSize: 19, lineHeight: '31px', textWrap: 'pretty'},
  next: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBlockStart: 40, paddingBlockStart: 20, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  nextTitle: {fontSize: 19, lineHeight: '24px', fontWeight: 680, letterSpacing: '-0.02em'},
});

// ============= VIEWS =============

/** Everything repeats every 800 units so a layer can slide one length and loop. */
const SPAN = 800;
const COPIES = [0, 1, 2];

function ridge(points: number[], base: number, smooth: boolean): string {
  const step = SPAN / points.length;
  let d = \`M0 \${points[0]}\`;
  for (let i = 1; i <= points.length * COPIES.length; i++) {
    const y = points[i % points.length];
    const x = i * step;
    if (smooth) {
      const before = points[(i - 1) % points.length];
      d += \`C\${x - step / 2} \${before} \${x - step / 2} \${y} \${x} \${y}\`;
    } else d += \`L\${x} \${y}\`;
  }
  return \`\${d}V\${base}H0Z\`;
}

function Repeat({time, children}: {time: string; children: (key: number) => React.ReactNode}) {
  return (
    <g {...stylex.props(s.layer(time))}>
      {COPIES.map(i => (
        <g key={i} transform={\`translate(\${i * SPAN} 0)\`}>
          {children(i)}
        </g>
      ))}
    </g>
  );
}

function Pine({x, y, size, fill}: {x: number; y: number; size: number; fill: string}) {
  return <path transform={\`translate(\${x} \${y}) scale(\${size})\`} d="M0 -60L16 -34H9L22 -12H12L26 8H-26L-12 -12H-22L-9 -34H-16Z" fill={fill} />;
}

const PINES = [20, 66, 104, 168, 214, 250, 322, 388, 430, 492, 548, 596, 668, 706, 764];

/**
 * The sky behind the pull quote. Placed by share of the width, so the moon and
 * stars never land on the words: a thin band above them at every size, and the
 * whole right side once there is room beside them.
 */
function NightSky() {
  return (
    <svg aria-hidden {...stylex.props(s.sky)}>
      {Array.from({length: 26}, (_, i) => (
        <circle key={i} cx={\`\${(i * 37 + 3) % 100}%\`} cy={8 + ((i * 11) % 23)} r={i % 6 === 0 ? 2 : 1.300} fill="#FFFFFF" fillOpacity={i % 3 ? 0.4 : 0.85} />
      ))}
      <g {...stylex.props(s.skyWide)}>
        {Array.from({length: 26}, (_, i) => (
          <circle key={i} cx={\`\${68 + ((i * 17) % 32)}%\`} cy={40 + ((i * 61) % 236)} r={i % 6 === 0 ? 2.600 : 1.500} fill="#FFFFFF" fillOpacity={i % 3 ? 0.4 : 0.85} />
        ))}
        <svg x="84%" y="118" overflow="visible">
          <path d="M-2 -52A52 52 0 1 1 -50 18A46 46 0 1 0 -2 -52Z" fill="#FCEFC6" />
        </svg>
      </g>
    </svg>
  );
}

function View({id, hasSky = true}: {id: ViewId; hasSky?: boolean}) {
  let art: React.ReactNode;
  switch (id) {
    case 'fjord':
      art = (
        <>
          <rect width="800" height="450" fill="#F7B98C" />
          <circle cx="560" cy="180" r="54" fill="#FFF0D6" />
          <g {...stylex.props(s.layer('150s'))}>
            <path d={ridge([150, 96, 172, 60, 190, 120, 84, 200], 450, false)} fill="#D98482" />
          </g>
          <g {...stylex.props(s.layer('90s'))}>
            <path d={ridge([250, 150, 262, 196, 110, 240, 170, 268, 140, 236], 450, false)} fill="#8A4F72" />
            <path d="M320 110L298 146L314 140L322 156L338 138L352 152ZM1120 110L1098 146L1114 140L1122 156L1138 138L1152 152ZM1920 110L1898 146L1914 140L1922 156L1938 138L1952 152Z" fill="#FFE9DC" />
          </g>
          <rect y="286" width="800" height="164" fill="#3F3F74" />
          <path d="M470 300H650M500 316H620M526 332H600M440 348H640M536 366H590" stroke="#F7B98C" strokeWidth="5" strokeLinecap="round" />
          <Repeat time="16s">
            {() => (
              <>
                <path d="M0 402Q110 370 230 398T470 392T800 402V450H0Z" fill="#1E1D45" />
                {[40, 90, 330, 372, 420, 700].map((x, i) => (
                  <Pine key={x} x={x} y={400} size={i % 2 ? 0.9 : 1.25} fill="#1E1D45" />
                ))}
                <path d="M560 398V372H600V398ZM554 374L580 354L606 374Z" fill="#E5533D" />
              </>
            )}
          </Repeat>
        </>
      );
      break;
    case 'vines':
      art = (
        <>
          <rect width="800" height="450" fill="#BFE3E0" />
          <circle cx="180" cy="120" r="44" fill="#FFF6DA" />
          <g {...stylex.props(s.layer('120s'))}>
            <path d={ridge([220, 170, 210, 150, 226, 180], 450, true)} fill="#8CBFA0" />
          </g>
          <g {...stylex.props(s.layer('54s'))}>
            <path d={ridge([270, 230, 290, 246, 280], 450, true)} fill="#5E9A5C" />
          </g>
          <Repeat time="54s">
            {() => (
              <>
                <path d="M596 250V212H640V250ZM590 214L618 192L646 214ZM640 250V196H654V250ZM638 198L647 178L656 198Z" fill="#FFF6DA" />
                <path d="M590 214L618 192L646 214ZM638 198L647 178L656 198Z" fill="#D9633F" />
              </>
            )}
          </Repeat>
          <rect y="300" width="800" height="150" fill="#3C7541" />
          <Repeat time="18s">
            {() =>
              Array.from({length: 20}, (_, i) => (
                <g key={i} transform={\`translate(\${i * 40} 0)\`}>
                  <path d="M20 450V320" stroke="#5C3B22" strokeWidth="5" />
                  <path d="M0 336Q20 312 40 336V366Q20 384 0 366Z" fill="#A5C84B" />
                  {i % 2 === 0 && <path d="M12 366Q20 396 28 366Z" fill="#5B2A6B" />}
                </g>
              ))
            }
          </Repeat>
        </>
      );
      break;
    case 'prairie':
      art = (
        <>
          <rect width="800" height="450" fill="#7FC4E8" />
          <g {...stylex.props(s.layer('110s'))}>
            {COPIES.map(i => (
              <g key={i} transform={\`translate(\${i * SPAN} 0)\`} fill="#FFFFFF">
                <path d="M60 150H250Q258 122 226 122Q214 86 172 100Q142 76 120 112Q66 104 60 150Z" />
                <path d="M470 96H610Q612 74 588 76Q572 48 542 62Q512 50 506 78Q470 74 470 96Z" />
              </g>
            ))}
          </g>
          <rect y="280" width="800" height="170" fill="#F2BE3E" />
          <Repeat time="60s">
            {() => (
              <>
                <path d="M520 284V176H546V160H584V176H610V284Z" fill="#C93F2B" />
                <path d="M546 160L565 144L584 160Z" fill="#8F2818" />
                <rect x="554" y="196" width="22" height="30" fill="#FFFFFF" />
                <path d="M120 284V262H164V284ZM114 264L142 246L170 264Z" fill="#FFFFFF" />
              </>
            )}
          </Repeat>
          <path d="M0 312H800M0 338H800M0 372H800" stroke="#D99A1C" strokeWidth="7" />
          <Repeat time="9s">
            {() => (
              <>
                <path d="M200 450V150M160 176H240M170 200H230" stroke="#3B2A18" strokeWidth="9" strokeLinecap="round" />
                <path d="M600 450V150M560 176H640M570 200H630" stroke="#3B2A18" strokeWidth="9" strokeLinecap="round" />
                <path d="M-200 176Q0 232 200 176Q400 232 600 176Q800 232 1000 176" fill="none" stroke="#3B2A18" strokeWidth="3" />
              </>
            )}
          </Repeat>
        </>
      );
      break;
    case 'night':
      art = (
        <>
          <rect width="800" height="450" fill="#0B1430" />
          {hasSky && (
            <>
              {Array.from({length: 60}, (_, i) => (
                <circle key={i} cx={(i * 197) % 800} cy={(i * 83) % 260} r={i % 6 === 0 ? 1.8 : 1} fill="#FFFFFF" fillOpacity={i % 3 ? 0.4 : 0.85} />
              ))}
              <circle cx="640" cy="110" r="40" fill="#FCEFC6" />
              <circle cx="624" cy="100" r="36" fill="#0B1430" />
            </>
          )}
          <g {...stylex.props(s.layer('130s'))}>
            <path d={ridge([290, 250, 300, 262, 308, 270], 450, true)} fill="#18254D" />
          </g>
          <Repeat time="64s">
            {() => (
              <>
                <path d="M0 342Q200 310 400 338T800 342V450H0Z" fill="#101B3D" />
                {[90, 118, 150, 470, 496, 540, 566].map((x, i) => (
                  <g key={x}>
                    <path d={\`M\${x} 332V314L\${x + 11} 304L\${x + 22} 314V332Z\`} fill="#0B1430" />
                    <rect x={x + 7} y={318} width={7} height={8} fill={i % 3 === 1 ? '#0B1430' : '#FFC95C'} />
                  </g>
                ))}
              </>
            )}
          </Repeat>
          <Repeat time="12s">
            {() => (
              <>
                <rect y="400" width="800" height="50" fill="#060B1D" />
                {PINES.map((x, i) => (
                  <Pine key={x} x={x} y={410} size={0.8 + (i % 4) * 0.22} fill="#060B1D" />
                ))}
              </>
            )}
          </Repeat>
        </>
      );
      break;
    case 'city':
      art = (
        <>
          <rect width="800" height="450" fill="#5A3A8C" />
          <rect y="200" width="800" height="250" fill="#E0607E" />
          <rect y="120" width="800" height="90" fill="#9B4A8C" />
          <Repeat time="80s">
            {() => <path d="M0 450V230H60V190H120V240H170V160H226V210H300V250H350V130H372V110H390V130H412V240H470V200H540V170H600V250H660V210H730V180H800V450Z" fill="#4A2B70" />}
          </Repeat>
          <Repeat time="26s">
            {() => (
              <>
                <path d="M0 450V300H90V260H180V330H250V280H360V340H440V250H520V310H630V270H720V320H800V450Z" fill="#1D1236" />
                {Array.from({length: 40}, (_, i) => {
                  const x = 12 + (i % 20) * 39;
                  const y = 350 + Math.floor(i / 20) * 34;
                  return (i * 7) % 5 < 3 ? <rect key={i} x={x} y={y} width="15" height="18" fill={i % 4 ? '#FFC95C' : '#FFFFFF'} /> : null;
                })}
              </>
            )}
          </Repeat>
        </>
      );
      break;
    case 'snow':
      art = (
        <>
          <rect width="800" height="450" fill="#C9D8E8" />
          <g {...stylex.props(s.layer('130s'))}>
            <path d={ridge([200, 120, 210, 150, 90, 190], 450, false)} fill="#A3B9D1" />
          </g>
          <g {...stylex.props(s.layer('60s'))}>
            <path d={ridge([270, 240, 284, 250, 276], 450, true)} fill="#FFFFFF" />
          </g>
          <Repeat time="60s">{() => PINES.map((x, i) => <Pine key={x} x={x} y={286} size={0.5 + (i % 3) * 0.14} fill="#3F6374" />)}</Repeat>
          <Repeat time="18s">
            {() => (
              <>
                <path d="M0 372Q200 346 420 368T800 372V450H0Z" fill="#EDF3F9" />
                <path d="M330 372V316H470V372ZM312 320L400 280L488 320Z" fill="#B5432E" />
                <path d="M312 320L400 280L488 320L480 326L400 292L320 326Z" fill="#FFFFFF" />
                <rect x="350" y="332" width="24" height="24" fill="#FFD36B" />
                <rect x="426" y="332" width="24" height="24" fill="#FFD36B" />
                <Pine x={130} y={384} size={1.5} fill="#1F4152" />
                <Pine x={640} y={388} size={1.8} fill="#1F4152" />
              </>
            )}
          </Repeat>
          {Array.from({length: 44}, (_, i) => (
            <circle key={i} cx={(i * 173) % 800} cy={(i * 97) % 450} r={2 + (i % 3)} fill="#FFFFFF" />
          ))}
        </>
      );
      break;
    case 'desert':
      art = (
        <>
          <rect width="800" height="450" fill="#FFD9A0" />
          <circle cx="410" cy="130" r="62" fill="#FFFFFF" />
          <Repeat time="110s">{() => <path d="M0 450V250H90L104 190H230L246 250H380L392 212H470L482 250H590L606 170H700L720 250H800V450Z" fill="#E88A55" />}</Repeat>
          <g {...stylex.props(s.layer('44s'))}>
            <path d={ridge([310, 278, 322, 290], 450, true)} fill="#CF5F38" />
          </g>
          <Repeat time="15s">
            {() => (
              <>
                <path d="M0 392Q220 360 430 386T800 392V450H0Z" fill="#8E3524" />
                <path d="M180 392V312M180 356H156V326M180 344H206V318" fill="none" stroke="#2F5D4A" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M600 392V330M600 366H620V344" fill="none" stroke="#2F5D4A" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
          </Repeat>
        </>
      );
      break;
    case 'coast':
      art = (
        <>
          <rect width="800" height="450" fill="#F9E3C8" />
          <rect y="210" width="800" height="240" fill="#2A9BA8" />
          <path d="M0 236H800M0 270H800" stroke="#6CC5C9" strokeWidth="4" strokeDasharray="60 34" />
          <Repeat time="70s">
            {() => (
              <>
                <path d="M200 212L236 212L228 224H208ZM218 208V168L244 206Z" fill="#FFFFFF" />
                <path d="M520 212L556 212L548 224H528ZM538 208V172L516 206Z" fill="#E5533D" />
              </>
            )}
          </Repeat>
          <Repeat time="22s">
            {() => (
              <>
                <path d="M0 330Q120 300 260 340T520 330T800 330V450H0Z" fill="#F3C77B" />
                {[60, 170, 300, 420, 560, 690].map((x, i) => (
                  <g key={x}>
                    <path d={\`M\${x} 390V340\`} stroke="#5C3B22" strokeWidth="5" />
                    <path d={\`M\${x - 34} 346Q\${x} 296 \${x + 34} 346Z\`} fill={i % 2 ? '#FFFFFF' : '#E5533D'} />
                  </g>
                ))}
              </>
            )}
          </Repeat>
        </>
      );
      break;
  }
  return (
    <svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.view)}>
      {art}
    </svg>
  );
}

// ============= PIECES =============

function WindowStory({story, isLead, onOpen}: {story: Story; isLead?: boolean; onOpen: (story: Story) => void}) {
  const button = (
    <button type="button" onClick={() => onOpen(story)} {...stylex.props(s.open)}>
      {story.title}
    </button>
  );
  return (
    <article {...stylex.props(s.story, isLead && s.lead)}>
      <div {...stylex.props(s.pane, isLead ? s.paneTall : s.paneSide)}>
        <View id={story.view} />
        <span {...stylex.props(s.hopper)} />
      </div>
      {isLead ? (
        <h1 {...stylex.props(s.leadTitle)}>{button}</h1>
      ) : (
        <h2 {...stylex.props(s.sideTitle)}>{button}</h2>
      )}
      {isLead && <p {...stylex.props(s.standfirst)}>{story.lede}</p>}
    </article>
  );
}

function Reader({story, isSaved, onSave, onClose, onOpen}: {story: Story; isSaved: boolean; onSave: () => void; onClose: () => void; onOpen: (story: Story) => void}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
  const next = STORIES[(STORIES.findIndex(item => item.id === story.id) + 1) % STORIES.length];

  const measure = () => {
    const node = scrollRef.current;
    if (!node) return;
    const room = Math.max(1, node.scrollHeight - node.clientHeight);
    const heads = Array.from(node.querySelectorAll<HTMLElement>('h3'));
    setMarks(heads.map(head => Math.min(1, (head.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 24) / room)));
    setRead(Math.min(1, node.scrollTop / room));
  };
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTop = 0;
    // The drawer has no size until it opens, so measure when it gets one.
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [story.id]);

  // Stops sit at even spacing; the train is placed between the two it is
  // reading from, so it reaches a stop exactly when its heading reaches the top.
  const count = story.stops.length;
  const spots = story.stops.map((_, i) => i / count);
  let at = 0;
  if (marks.length === count) {
    const from = marks.map(mark => Math.max(0, mark));
    let i = 0;
    while (i < count - 1 && read >= from[i + 1]) i++;
    const end = i < count - 1 ? from[i + 1] : 1;
    const share = end > from[i] ? Math.min(1, Math.max(0, (read - from[i]) / (end - from[i]))) : 0;
    at = read >= 0.995 ? 1 : (i + share) / count;
  }
  const here = Math.min(count - 1, Math.floor(at * count + 0.001));
  const go = (i: number) => scrollRef.current?.querySelectorAll('h3')[i]?.scrollIntoView({behavior: 'smooth', block: 'start'});

  return (
    <div {...stylex.props(s.reader)}>
      <div {...stylex.props(s.readerBar)}>
        <nav aria-label="In this story" {...stylex.props(s.line)}>
          <span {...stylex.props(s.rail)} />
          <span style={{width: \`\${at * 100}%\`}} {...stylex.props(s.railDone)} />
          {story.stops.map((stop, i) => (
            <button key={stop.title} type="button" aria-current={i === here ? 'location' : undefined} onClick={() => go(i)} style={{left: \`\${spots[i] * 100}%\`}} {...stylex.props(s.stop, i === here && s.stopOn)}>
              <span {...stylex.props(s.dot)} />
              <span {...stylex.props(i !== here && s.stopName)}>{stop.title}</span>
            </button>
          ))}
          <svg viewBox="0 0 34 18" aria-hidden style={{left: \`\${at * 100}%\`}} {...stylex.props(s.train)}>
            <path d="M3 2H22Q32 2 33 13Q33 15 31 15H3Q1 15 1 13V4Q1 2 3 2Z" fill="var(--color-accent)" />
            <path d="M5 5H11V9H5ZM14 5H20V9H14ZM23 5Q28 5 29.500 9H23Z" fill="var(--color-on-accent)" />
          </svg>
        </nav>
        <IconButton variant="ghost" label={isSaved ? 'Remove from saved' : 'Save story'} aria-pressed={isSaved} icon={<Icon icon={BookmarkIcon} size="md" color={isSaved ? 'accent' : 'inherit'} fill={isSaved ? 'currentColor' : 'none'} />} onClick={onSave} />
        <IconButton variant="ghost" label="Close story" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={onClose} />
      </div>
      <div ref={scrollRef} onScroll={measure} tabIndex={0} role="region" aria-label="Story" {...stylex.props(s.readerScroll)}>
        <div {...stylex.props(s.pane, s.paneReader)}>
          <View id={story.view} />
          <span {...stylex.props(s.hopper)} />
        </div>
        <h2 {...stylex.props(s.readerTitle)}>{story.title}</h2>
        <p {...stylex.props(s.readerLede)}>{story.lede}</p>
        <div {...stylex.props(s.readerBy)}>By {story.writer}</div>
        {story.stops.map(stop => (
          <section key={stop.title}>
            <h3 {...stylex.props(s.readerH3)}>{stop.title}</h3>
            {stop.text.map(paragraph => (
              <p key={paragraph} {...stylex.props(s.readerP)}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <div {...stylex.props(s.next)}>
          <span {...stylex.props(s.nextTitle)}>{next.title}</span>
          <Button size="lg" label="Read next" endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />} onClick={() => onOpen(next)} />
        </div>
      </div>
    </div>
  );
}

function Ticket() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  return (
    <div style={onTicket} {...stylex.props(s.ticket)}>
      <div {...stylex.props(s.ticketMain)}>
        <div {...stylex.props(s.ticketTitle)}>One letter, every other Sunday</div>
        <div {...stylex.props(s.ticketRow)}>
          <span>
            <span {...stylex.props(s.ticketLabel)}>From</span>
            <span {...stylex.props(s.ticketValue)}>The Long Way</span>
          </span>
          <span>
            <span {...stylex.props(s.ticketLabel)}>To</span>
            <span style={{overflowWrap: 'anywhere'}} {...stylex.props(s.ticketValue)}>
              {sentTo || 'Your inbox'}
            </span>
          </span>
          <span>
            <span {...stylex.props(s.ticketLabel)}>Fare</span>
            <span {...stylex.props(s.ticketValue)}>Free</span>
          </span>
        </div>
        {sentTo ? (
          <div role="status" {...stylex.props(s.form)}>
            <span style={{alignSelf: 'center'}} {...stylex.props(s.grow)}>Stamped. The next one leaves Sunday.</span>
            <Button size="lg" label="Change address" onClick={() => setSentTo('')} xstyle={s.tall} />
          </div>
        ) : (
          <form
            noValidate
            onSubmit={event => {
              event.preventDefault();
              if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setSentTo(email.trim());
              else setError(email.trim() === '' ? 'Enter an email address' : 'That address is missing something');
            }}
            {...stylex.props(s.form)}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                type="email"
                label="Email"
                isLabelHidden
                placeholder="you@example.com"
                value={email}
                onChange={value => {
                  setEmail(value);
                  setError('');
                }}
                status={error ? {type: 'error', message: error} : undefined}
                controlStyle={{height: 44, fontSize: 16, backgroundColor: '#FFFFFF'}}
                width="100%"
              />
            </div>
            <Button type="submit" variant="primary" label="Send me the letter" xstyle={s.tall} />
          </form>
        )}
      </div>
      <div aria-hidden {...stylex.props(s.stub)}>
        <span {...stylex.props(s.punch, sentTo !== '' && s.punched)} />
        <span {...stylex.props(s.serial)}>No. 0417</span>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function MarketingBlogContentSections() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [open, setOpen] = useState<Story | null>(null);
  const [shown, setShown] = useState<Story>(STORIES[0]);
  const [section, setSection] = useState<'All' | 'Saved' | Section>('All');
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState<string[]>(['sleep']);
  const indexRef = useRef<HTMLElement>(null);
  const letterRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const read = (story: Story) => {
    setShown(story);
    setOpen(story);
  };
  const toggle = (id: string) => setSaved(now => (now.includes(id) ? now.filter(item => item !== id) : [...now, id]));
  const text = query.trim().toLowerCase();
  const rows = STORIES.filter(story => {
    if (section === 'Saved' ? !saved.includes(story.id) : section !== 'All' && story.section !== section) return false;
    return \`\${story.title} \${story.lede} \${story.writer}\`.toLowerCase().includes(text);
  });

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>The Long Way</div>
              <nav aria-label="Sections" {...stylex.props(s.links)}>
                {SECTIONS.slice(1).map(name => (
                  <Button
                    key={name}
                    variant="ghost"
                    label={name}
                    onClick={() => {
                      setSection(name);
                      go(indexRef);
                    }}
                  />
                ))}
              </nav>
              <Button variant="primary" label="Get the letter" onClick={() => go(letterRef)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section aria-label="This week" style={onBlue} {...stylex.props(s.carriage)}>
                <div {...stylex.props(s.wrap, s.windows)}>
                  {FRONT.map((story, i) => (
                    <WindowStory key={story.id} story={story} isLead={i === 0} onOpen={read} />
                  ))}
                </div>
              </section>

              <section ref={indexRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Every story, by how long it takes</h2>
                <div {...stylex.props(s.tools)}>
                  <div {...stylex.props(s.scroller)}>
                    <SegmentedControl label="Section" value={section} onChange={value => setSection(value as 'All' | 'Saved' | Section)} xstyle={s.sections}>
                      {SECTIONS.map(name => (
                        <SegmentedControlItem key={name} value={name} label={name} />
                      ))}
                      <SegmentedControlItem value="Saved" label={\`Saved \${saved.length}\`} />
                    </SegmentedControl>
                  </div>
                  <div {...stylex.props(s.search)}>
                    <TextInput label="Search stories" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} width="100%" />
                  </div>
                </div>
                <ul {...stylex.props(s.list)}>
                  {[...rows]
                    .sort((a, b) => a.minutes - b.minutes)
                    .map(story => {
                      const isSaved = saved.includes(story.id);
                      return (
                        <li key={story.id} {...stylex.props(s.item)}>
                          <button type="button" onClick={() => read(story)} {...stylex.props(s.row)}>
                            <span {...stylex.props(s.thumb)}>
                              <span style={{display: 'block', height: '100%'}} {...stylex.props(s.pane, s.paneSmall)}>
                                <View id={story.view} />
                              </span>
                            </span>
                            <span>
                              <span {...stylex.props(s.rowTitle)}>{story.title}</span>
                              <span {...stylex.props(s.rowLede)}>{story.lede}</span>
                            </span>
                            <span {...stylex.props(s.quiet, s.hidePhone)}>{story.section}</span>
                            <span {...stylex.props(s.quiet, s.hideStack)}>{story.writer}</span>
                            <span {...stylex.props(s.num)}>{story.minutes} min</span>
                          </button>
                          <IconButton variant="ghost" label={isSaved ? \`Remove \${story.title} from saved\` : \`Save \${story.title}\`} aria-pressed={isSaved} icon={<Icon icon={BookmarkIcon} size="md" color={isSaved ? 'accent' : 'secondary'} fill={isSaved ? 'currentColor' : 'none'} />} onClick={() => toggle(story.id)} />
                        </li>
                      );
                    })}
                </ul>
                {rows.length === 0 && (
                  <div role="status" {...stylex.props(s.none)}>
                    <span>{text ? \`No story mentions “\${query.trim()}”.\` : 'You have not saved any stories yet.'}</span>
                    <Button
                      label="Show every story"
                      onClick={() => {
                        setQuery('');
                        setSection('All');
                      }}
                    />
                  </div>
                )}
              </section>

              <section aria-label="From the night train" style={onBlue} {...stylex.props(s.panorama)}>
                <div {...stylex.props(s.panoramaView)}>
                  <View id="night" hasSky={false} />
                  <NightSky />
                </div>
                <div {...stylex.props(s.wrap, s.quoteIn)}>
                  <blockquote {...stylex.props(s.quote)}>“You can hear someone trying to sleep. It is louder.”</blockquote>
                  <div {...stylex.props(s.quoteBy)}>
                    <Button size="lg" variant="primary" label="Read the night porter" onClick={() => read(NIGHT)} xstyle={s.tall} />
                    <span>Emile, on nights since 1998</span>
                  </div>
                </div>
              </section>

              <section ref={letterRef} {...stylex.props(s.wrap, s.section, s.letter)}>
                <div>
                  <h2 {...stylex.props(s.h2)}>Something to read between stations</h2>
                  <p {...stylex.props(s.sub)}>One long story, one short route worth taking, and one thing to eat on the way.</p>
                </div>
                <Ticket />
              </section>

              <footer {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.footer)}>
                  <span>The Long Way is printed four times a year in Trondheim.</span>
                  <span>Write to us at hello@longway.example</span>
                </div>
              </footer>
            </main>
            <Drawer isOpen={open !== null} onOpenChange={isOpen => !isOpen && setOpen(null)} label={shown.title} width={isPhone ? '100%' : 720} padding={0} experimental={{isFullWidthOnMobile: true}} style={theme}>
              <Reader story={shown} isSaved={saved.includes(shown.id)} onSave={() => toggle(shown.id)} onClose={() => setOpen(null)} onOpen={read} />
            </Drawer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};