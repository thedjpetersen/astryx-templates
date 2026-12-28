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
 * Every story opens on one photograph from its own journey, seen through a
 * carriage window and drifting slowly past. In the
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
 * Fixture policy: eight fixed stories with full text and local photographs.
 * No clocks, randomness, or network images.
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

type Section = 'Journeys' | 'Food' | 'People' | 'How to';

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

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
  image: string;
  alt: string;
  /** What to keep when the window is narrower than the photograph. */
  focus: string;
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
    image: photo('catalog/media-river-forest.webp'),
    alt: 'A clear river running through mossy forest, with sun coming through the mist',
    focus: '50% 50%',
    stops: [
      {title: 'Leaving', text: ['The seven o’clock train out of Trondheim is never full. A man in the next row had brought his own butter. He put it on the windowsill, where it stayed exactly as cold as he wanted until lunch.', 'For the first hour the line keeps to the water, close enough that you lean away from it on the bends.']},
      {title: 'The slow part', text: ['After Mosjøen the valley narrows and the phone signal goes. A few people held theirs up to the glass, then put them away. Somebody began a card game, and by the next stop there were six of them playing it.', 'I had packed two books. I read one page, four times, and gave up on it for the window.']},
      {title: 'The circle', text: ['There is a cairn on each side of the track where the circle runs. The driver came on and said, in three languages, that we would be going at walking pace for a minute, and that there was no need to rush to one side because there was one on both.', 'Everyone rushed to one side.']},
    ],
  },
  {
    id: 'dining',
    title: 'Coffee at eighty miles an hour',
    lede: 'A cook, a black kettle, and a counter that never stops moving.',
    section: 'Food',
    writer: 'Bálint Rácz',
    minutes: 6,
    image: photo('catalog/ecom-pourover.webp'),
    alt: 'A black kettle pouring steaming water over a stoneware filter',
    focus: '60% 40%',
    stops: [
      {title: 'The galley', text: ['Zsuzsa’s kitchen is two steps long. She fills the kettle to a line she has scratched inside it, because a full kettle on the curve before Győr is a kettle on the floor.']},
      {title: 'The rule about pouring', text: ['She pours in the straight sections only. She knows them by heart, and so do the regulars, who order late and wait.', 'In eleven years she has spilled it on two people. One of them was the line’s director, and she says that one was the track’s fault.']},
      {title: 'The last table', text: ['When the train empties she sits down at table four, on the side with the vineyards, and drinks what is left. It is always cold, and she says it is the best cup of the day.']},
    ],
  },
  {
    id: 'porter',
    title: 'What the night porter knows',
    lede: 'Who sleeps, who paces, and who gets off at a stop they did not buy a ticket for.',
    section: 'People',
    writer: 'Amara Diallo',
    minutes: 11,
    image: photo('catalog/shop-night-sky.webp'),
    alt: 'The Milky Way arching over a dark lake',
    focus: '50% 40%',
    stops: [
      {title: 'After ten', text: ['Emile walks the length of the train every ninety minutes. He can tell from the corridor who is asleep. “You can hear someone trying to sleep,” he says. “It is louder.”']},
      {title: 'Two in the morning', text: ['The quietest hour belongs to people who have decided something. They stand by the door with their bags an hour too soon. He brings them tea and does not ask.', 'Once, a woman handed him her ticket to Nice and got off in Dijon. She wrote to him a year later. He keeps the letter in his jacket.']},
      {title: 'Coffee', text: ['By six there is a line for the washroom, and everyone pretends they slept. Emile knocks twice on each door. He has never once had to knock three times.']},
    ],
  },
  {
    id: 'flowers',
    title: 'The flower train leaves at four',
    lede: 'One carriage, nine hundred tulips, and a guard who opens the windows so they do not wilt.',
    section: 'Journeys',
    writer: 'Cole Whitford',
    minutes: 8,
    image: photo('smb/smb-plant-flower-shop.webp'),
    alt: 'Pots of tulips and ferns crowding a sunlit window',
    focus: '55% 60%',
    stops: [
      {title: 'Four in the morning', text: ['The growers arrive with their headlights off, so as not to wake the village. They load the last carriage by hand, tallest at the back, and nobody has ever written down who stands where.']},
      {title: 'The slow curve', text: ['Passengers may ride with the flowers if they ask, and if they keep their coats on. I sat on an upturned crate between the ferns and the hyacinths. At every bend the whole carriage leaned over and then thought better of it.']},
      {title: 'The market', text: ['By seven the carriage is empty and smells better than any room I have slept in. The guard sweeps up the petals and keeps one stem for his cap.']},
    ],
  },  {
    id: 'wait',
    title: 'How to miss a train properly',
    lede: 'Find the window, order the second coffee, and stop looking at the board.',
    section: 'How to',
    writer: 'Mina Okafor',
    minutes: 4,
    image: photo('catalog/scene-modern-office.webp'),
    alt: 'An old station hall with tall iron windows, long oak tables and olive trees',
    focus: '65% 50%',
    stops: [
      {title: 'Choose the room', text: ['Every good station has a second room that nobody mentions. It has the tall windows and the long tables, and it is always up one flight of stairs.']},
      {title: 'Sit down once', text: ['Put your bag on the floor and your ticket in your pocket. People who stand near the door have not missed a train yet. They are still chasing it.']},
      {title: 'Take the next one', text: ['The next one is never as full. I have now missed eleven trains on purpose, and I have liked the company better every time.']},
    ],
  },  {
    id: 'nine',
    title: 'The station with nine passengers',
    lede: 'It has a clock, a stove, and a stationmaster who knows all their birthdays.',
    section: 'People',
    writer: 'Hana Mori',
    minutes: 7,
    image: photo('catalog/life-kyoto-travel.webp'),
    alt: 'A stone street in Kyoto at sunset, under cherry blossom and lit paper lanterns',
    focus: '50% 60%',
    stops: [
      {title: 'The 7:04', text: ['Nine people take the 7:04, and Mr. Endo lights the stove at six so the room is warm for them. If only eight arrive he looks up the road before he lets the train go.']},
      {title: 'The numbers', text: ['The railway worked out what it costs to keep the station open and sent him the figure. He framed it and hung it by the clock, where the nine of them can read it.']},
      {title: 'April', text: ['For one week the blossom comes down over the street to the station, and visitors arrive with cameras. Mr. Endo sells them tickets and tells them, politely, that the 7:04 is full.']},
    ],
  },
  {
    id: 'tide',
    title: 'The line that waits for the tide',
    lede: 'Twice a day the sea covers the rails, so the timetable follows the moon.',
    section: 'Journeys',
    writer: 'Yusuf Karaca',
    minutes: 6,
    image: photo('catalog/scene-ocean-surf.webp'),
    alt: 'A green wave breaking at sunrise, with cliffs behind it',
    focus: '60% 50%',
    stops: [
      {title: 'Low water', text: ['We left at five with the windows open. The rails were still wet, and for the first mile the train threw up a small, neat wave on either side.']},
      {title: 'High water', text: ['At eleven we stopped on the headland and did not move for four hours. A family unrolled a blanket on the platform. I have never been so well fed by a delay.']},
      {title: 'The way back', text: ['The stationmaster walks down with a stick and measures. When the mark is dry he waves, the driver folds his chair, and we go on.']},
    ],
  },  {
    id: 'pack',
    title: 'Pack for the platform, not the trip',
    lede: 'One bag you can lift over your head, and five things that earn their place in it.',
    section: 'How to',
    writer: 'Mina Okafor',
    minutes: 5,
    image: photo('catalog/media-book-hardcover.webp'),
    alt: 'A cloth-bound book on a sunlit table, beside glasses and a cup of tea',
    focus: '40% 50%',
    stops: [
      {title: 'The test', text: ['Pack, then carry the bag up two flights of stairs without stopping. Whatever you were cursing on the second flight stays at home.']},
      {title: 'The five', text: ['A knife that is legal where you are going. A cloth. Your second-best glasses. A mug with a lid. One hardback book, because it is the only thing on the list that will start a conversation.']},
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

const drift = stylex.keyframes({
  '0%': {transform: 'scale(1.1) translateX(3.5%)'},
  '100%': {transform: 'scale(1.1) translateX(-3.5%)'},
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
  view: {display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  passing: {animationName: {default: drift, [REDUCED]: 'none'}, animationDuration: '46s', animationTimingFunction: 'ease-in-out', animationDirection: 'alternate', animationIterationCount: 'infinite'},
  hopper: {position: 'absolute', insetInline: 0, insetBlockStart: '20%', height: 5, backgroundColor: 'var(--lw-rim)'},

  // ---- panorama ----
  panorama: {position: 'relative', overflow: 'hidden', height: {default: 520, [PHONE]: 460}, marginBlockStart: {default: 96, [PHONE]: 64}, color: '#FFFFFF', backgroundColor: '#0B1430'},
  panoramaView: {position: 'absolute', inset: 0},
  panoramaShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(to right, rgba(6, 9, 26, 0.86) 0%, rgba(6, 9, 26, 0.7) 42%, rgba(6, 9, 26, 0.12) 78%, rgba(6, 9, 26, 0) 100%)', [STACK]: 'linear-gradient(to bottom, rgba(6, 9, 26, 0.82) 0%, rgba(6, 9, 26, 0.68) 58%, rgba(6, 9, 26, 0) 100%)'}},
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

/** The photograph for a story. In a window it drifts, as if the train were moving. */
function View({story, isStill = false}: {story: Story; isStill?: boolean}) {
  return <img src={story.image} alt={isStill ? '' : story.alt} style={{objectPosition: story.focus}} {...stylex.props(s.view, !isStill && s.passing)} />;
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
        <View story={story} />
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
          <View story={story} />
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
  const [saved, setSaved] = useState<string[]>(['wait']);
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
                                <View story={story} isStill />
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
                  <View story={NIGHT} />
                  <div {...stylex.props(s.panoramaShade)} />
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