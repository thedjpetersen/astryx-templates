var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Read-Later Library: saved articles, sorted by the time you have, with a quiet
 * page to read them on and highlights that keep their notes in the margin.
 *
 * Frame: 212 shelves and tags | 376 list | the reader, a text column with a 204
 * margin. The list is filtered by minutes left, so a long piece you have mostly
 * read shows up when you only have ten minutes.
 *
 * One record per article holds its shelf, progress and tags, and one list holds
 * every highlight as a paragraph and two offsets into its text. Scrolling the
 * reader moves the progress bar in the list, and starting an unread piece moves
 * it to Reading. Selecting words opens the color picker right there.
 *
 * Responsive contract:
 * - >=1280px: shelves | list | reader with margin notes.
 * - 860-1279px: list | reader. Shelves become a menu over the list and notes sit
 *   under their paragraph.
 * - <860px: the list or the reader, with a way back.
 *
 * Container policy: hairlines between panes, no cards. A note is boxed only
 * while it is being edited.
 *
 * Color policy: tokens for chrome. The four marker colors belong to the reader.
 *
 * Fixture policy: nine short pieces written for this page, drawings as inline
 * SVG. No clocks, randomness, or network assets.
 */

import {Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type UIEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {Token} from '@astryxdesign/core/Token';
import {ArchiveIcon, ArchiveRestoreIcon, ArrowLeftIcon, BookmarkIcon, BookOpenIcon, CheckIcon, HighlighterIcon, MessageSquareIcon, SearchIcon, Trash2Icon, TypeIcon} from 'lucide-react';

// ============= ARTICLES =============

type Shelf = 'later' | 'reading' | 'archive';
type View = Shelf | 'highlights';
type Marker = 'yellow' | 'green' | 'blue' | 'pink';
type ArtId = 'light' | 'bread' | 'bus' | 'map' | 'knot' | 'tools' | 'bees' | 'color' | 'tide';

interface Article {
  id: string;
  title: string;
  author: string;
  site: string;
  minutes: number;
  saved: string;
  art: ArtId;
  shelf: Shelf;
  /** How far you have read, from 0 to 1. */
  progress: number;
  tags: string[];
  body: string[];
}

const START_ARTICLES: Article[] = [
  {
    id: 'lighthouse',
    title: 'The lighthouse that moved',
    author: 'Nora Fielding',
    site: 'Tidewater Review',
    minutes: 12,
    saved: 'Yesterday',
    art: 'light',
    shelf: 'reading',
    progress: 0.35,
    tags: ['engineering', 'coast'],
    body: [
      'When the Cape Hatteras lighthouse was finished in 1870, it stood about 1,500 feet from the sea. By the 1980s the waves were close enough to wet its foundation. The tower had not gone anywhere. The beach had.',
      'People argued for years about what to do. Some wanted a wall. Some wanted to pour more sand in front of it. A few said to let it fall, since everything on a barrier island falls in the end. The answer that won sounded like a joke. They would pick it up and move it.',
      'The tower is brick and stone, 200 feet tall, and it weighs about 4,800 tons. Nobody had ever moved anything quite like it. The plan was to cut it free from its base, lift it on a hundred jacks, and push it along steel rails to a new spot 2,900 feet away.',
      'It left on June 17, 1999. On a good day it covered the length of a football field. On a bad day it went ten feet. A crowd came every morning with folding chairs, and most of them said the same thing. You could not see it move. You looked away, and when you looked back it was somewhere else.',
      'The crew watched the lean of the tower more closely than its speed. Sensors at the top could feel a tilt too small to see. If one jack sank into the sand by the width of a coin, the others took up the load before the brick noticed.',
      'It took 23 days. When it stopped, the lighthouse was as far from the ocean as it had been when it was new, which is the part I keep coming back to. They did not save it from the sea. They gave it back its hundred years.',
      'That seems to me the honest way to think about anything we want to keep. You rarely get to fix it for good. You get to move it back from the edge, and then someone else will have to do it again.',
    ],
  },
  {
    id: 'bread',
    title: 'What bread taught me about waiting',
    author: 'Tomas Aguilar',
    site: 'Slow Table',
    minutes: 5,
    saved: 'Monday',
    art: 'bread',
    shelf: 'later',
    progress: 0,
    tags: ['food'],
    body: [
      'My first loaf was a brick because I kept checking on it. I opened the oven four times. Each time I let the steam out, and steam is what lets the crust stretch before it sets.',
      'Baking has very little work in it. Ten minutes of mixing, a few folds, then hours when nothing you do will help. The dough is busy. You are not.',
      'I started putting the bowl somewhere I could not see it. The bread got better at once, and so did my afternoons.',
      'The loaf I make now takes a day and a half. I touch it for maybe twenty minutes of that. People ask for the recipe, and I tell them the recipe is mostly a place to be while you wait.',
    ],
  },
  {
    id: 'buses',
    title: 'How a city learned to listen to its buses',
    author: 'Ifeoma Bright',
    site: 'Curbside',
    minutes: 9,
    saved: 'Monday',
    art: 'bus',
    shelf: 'later',
    progress: 0,
    tags: ['cities'],
    body: [
      'The number 9 was always late, and everybody had a theory. The drivers blamed the bridge. Riders blamed the drivers. The office blamed the riders, who paid in coins.',
      'So a planner named Ruth Akande rode it for two weeks with a stopwatch. She wrote down every second the bus was not moving, and why.',
      'The bridge cost it forty seconds. The coins cost it a minute. The thing that cost it nine minutes was one left turn, at a light that gave cars twenty-five seconds and gave the bus whatever was left.',
      'They moved the stop to the far side of the light. It took two people one morning and four cans of paint. The 9 has been on time ever since, and nobody has a theory about it any more.',
    ],
  },
  {
    id: 'maps',
    title: 'Why paper maps still win in the mountains',
    author: 'Lena Voss',
    site: 'High Ground',
    minutes: 7,
    saved: 'Last week',
    art: 'map',
    shelf: 'reading',
    progress: 0.6,
    tags: ['outdoors'],
    body: [
      'A phone shows you where you are. A map shows you where you are not, and in bad weather that is the more useful half.',
      'I have guided for nineteen years. The people who get lost are rarely the ones without a signal. They are the ones who have been following a dot, and look up when it stops to find they have no idea how they came.',
      'Unfold a map on a rock and you have to turn it until it agrees with the hills. That small act is the whole skill. You have looked at the land and at the drawing, and made them match.',
      'It also works when it is wet, folded wrong and eleven years old. I cannot say that about anything else I carry, me included.',
    ],
  },
  {
    id: 'knots',
    title: 'The quiet math of a good knot',
    author: 'Samir Haddad',
    site: 'Handwork',
    minutes: 4,
    saved: 'Last week',
    art: 'knot',
    shelf: 'later',
    progress: 0,
    tags: ['engineering'],
    body: [
      'A knot holds because the rope squeezes itself. Pull harder and it squeezes harder. There is no glue and no lock, only a line pressed against its own side.',
      'Every bend costs you something. Most knots leave a rope with a little over half its strength, because the outside of the curve is stretched while the inside does nothing.',
      'That is why climbers care so much about tidy knots. A crossed strand makes one tight corner instead of three wide ones, and rope always breaks at the tightest corner.',
      'Tie a figure eight slowly and you can watch it share the load. It is the closest thing I know to seeing arithmetic with your hands.',
    ],
  },
  {
    id: 'tools',
    title: 'The library that lends hammers',
    author: 'Grace Lindholm',
    site: 'Curbside',
    minutes: 8,
    saved: 'March 2',
    art: 'tools',
    shelf: 'archive',
    progress: 1,
    tags: ['cities'],
    body: [
      'The average power drill is used for a few minutes in its life. There are forty on the shelf behind me, and each of them goes out twice a week.',
      'It began with one retired carpenter and a garage he wanted empty. He wrote a number on every tool and a name in a notebook. Eleven years later we have the same notebook, and four thousand names.',
      'What surprised us was the questions. People came for a ladder and stayed to ask how to hang a door. So now there is a bench, a kettle, and usually someone who knows.',
      'Things do come back broken. We used to charge for that. Now we hand over a screwdriver and fix it together.',
    ],
  },
  {
    id: 'bees',
    title: 'Notes on keeping bees badly',
    author: 'Owen Marsh',
    site: 'Field Letters',
    minutes: 11,
    saved: 'March 2',
    art: 'bees',
    shelf: 'reading',
    progress: 0.15,
    tags: ['outdoors'],
    body: [
      'In my first spring I lost the queen, two gloves and the good opinion of my neighbor. The bees were fine about it. They made another queen.',
      'Every book says to open the hive once a week. Every old beekeeper says to open it when you have a reason. It took me three years to see that these were not the same advice.',
      'You can learn most of what you need from the front step. Are they carrying pollen? Is anyone dragging out the dead? Does it smell of wax, or of something else?',
      'I got nine jars last year. My neighbor got two of them, and has started asking about the bees by name, which they do not have.',
    ],
  },
  {
    id: 'colors',
    title: 'Every color has a supply chain',
    author: 'Marguerite Sato',
    site: 'Handwork',
    minutes: 22,
    saved: 'February 25',
    art: 'color',
    shelf: 'reading',
    progress: 0.5,
    tags: ['art'],
    body: [
      'For centuries the best blue in Europe came from one valley in Afghanistan. It was ground from lapis stone, and it could cost more than gold. Painters saved it for the robes of people who mattered.',
      'A color was a place, then. It was a road and a ship and a man with a mortar. When a war closed the road, the paintings changed.',
      'In the 1820s a French chemist worked out how to make the same blue in an oven. Within a few years it cost almost nothing, and it was on everything, doors included.',
      'We tell this as a story about progress, and it is. But go and stand in front of the old blue. It is not quite even. You can still see that somebody carried it.',
    ],
  },
  {
    id: 'tide',
    title: 'The night shift at the tide gauge',
    author: 'Per Aasen',
    site: 'Tidewater Review',
    minutes: 16,
    saved: 'February 25',
    art: 'tide',
    shelf: 'archive',
    progress: 1,
    tags: ['coast'],
    body: [
      'The gauge is a pipe, a float and a pen. The float goes up with the water and the pen goes up with the float. Somebody has changed the paper here every week since 1914.',
      'One night of it tells you nothing. You get a smooth line, two hills, two valleys, and the odd scratch where a ferry went by.',
      'But lay the years side by side and the line climbs. It is about as much as the thickness of a coin each year. You would never notice it from the dock.',
      'My job is to be bored here on behalf of people who are not born yet. I find I do not mind.',
    ],
  },
];

interface Highlight {
  id: number;
  article: string;
  para: number;
  start: number;
  end: number;
  marker: Marker;
  note: string;
}

function seed(id: number, article: string, para: number, words: string, marker: Marker, note: string): Highlight {
  const text = START_ARTICLES.find(entry => entry.id === article)?.body[para] ?? '';
  const start = text.indexOf(words);
  return {id, article, para, start, end: start + words.length, marker, note};
}

const START_HIGHLIGHTS: Highlight[] = [
  seed(1, 'lighthouse', 0, 'The tower had not gone anywhere. The beach had.', 'yellow', ''),
  seed(2, 'lighthouse', 1, 'They would pick it up and move it.', 'blue', 'Look up who else moved a building this big.'),
  seed(3, 'lighthouse', 3, 'You looked away, and when you looked back it was somewhere else.', 'green', 'Use this for the talk on slow projects.'),
  seed(4, 'lighthouse', 5, 'They gave it back its hundred years.', 'pink', ''),
  seed(5, 'maps', 0, 'A map shows you where you are not', 'yellow', ''),
  seed(6, 'tools', 3, 'Now we hand over a screwdriver and fix it together.', 'green', 'Good rule for code review too.'),
  seed(7, 'tide', 3, 'My job is to be bored here on behalf of people who are not born yet.', 'blue', ''),
];

const MARKERS: Marker[] = ['yellow', 'green', 'blue', 'pink'];
const VIEWS: {id: View; name: string; icon: typeof BookmarkIcon}[] = [
  {id: 'later', name: 'Later', icon: BookmarkIcon},
  {id: 'reading', name: 'Reading', icon: BookOpenIcon},
  {id: 'archive', name: 'Archive', icon: ArchiveIcon},
  {id: 'highlights', name: 'Highlights', icon: HighlighterIcon},
];
const TIMES: {value: string; label: string; minutes: number}[] = [
  {value: '5', label: '5 min', minutes: 5},
  {value: '10', label: '10 min', minutes: 10},
  {value: '20', label: '20 min', minutes: 20},
  {value: 'any', label: 'Any', minutes: Infinity},
];
const LONGEST = 24;

const minutesLeft = (article: Article) => (article.progress >= 0.99 ? 0 : Math.max(1, Math.ceil(article.minutes * (1 - article.progress))));

// ============= STYLES =============

const PALETTE = {
  '--rl-yellow': 'light-dark(#FFEB99, #5E4F12)',
  '--rl-green': 'light-dark(#C5EDCC, #1F4F31)',
  '--rl-blue': 'light-dark(#C9E1FF, #1F4470)',
  '--rl-pink': 'light-dark(#FFD3E0, #642C44)',
  '--rl-yellow-ink': 'light-dark(#C99700, #EFCB4B)',
  '--rl-green-ink': 'light-dark(#2F9150, #74D194)',
  '--rl-blue-ink': 'light-dark(#2D74CF, #82B6F7)',
  '--rl-pink-ink': 'light-dark(#D0487A, #F493B7)',
  '--rl-page': 'light-dark(#FFFFFF, #171715)',
  '--rl-text': 'light-dark(#24221E, #DCD9D1)',
  '--color-background-body': 'light-dark(#F7F6F3, #10100F)',
  '--color-background-surface': 'light-dark(#F7F6F3, #10100F)',
  '--color-text-secondary': 'light-dark(#6A665E, #A5A198)',
  '--color-border': 'light-dark(#E3E0D9, #2D2C29)',
  '--color-neutral': 'light-dark(rgba(72, 62, 40, 0.1), rgba(255, 248, 232, 0.14))',
  '--color-overlay-hover': 'light-dark(rgba(72, 62, 40, 0.05), rgba(255, 248, 232, 0.05))',
  '--color-overlay-pressed': 'light-dark(rgba(72, 62, 40, 0.1), rgba(255, 248, 232, 0.1))',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const NO_SHELVES = '@media (max-width: 1279px)';
const PHONE = '@media (max-width: 859px)';
const SERIF = '"Newsreader", "Source Serif 4", "Iowan Old Style", Charter, Georgia, "Noto Serif", serif';

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: '212px 376px minmax(0, 1fr)', [NO_SHELVES]: '348px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- shelves ----
  shelves: {display: {default: 'block', [NO_SHELVES]: 'none'}, overflowY: 'auto', paddingBlock: 18, paddingInline: 12},
  brand: {display: 'flex', alignItems: 'center', gap: 10, paddingInline: 8, marginBlockEnd: 22},
  brandName: {fontSize: 16, lineHeight: '22px'},
  shelf: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    width: '100%',
    height: 36,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  shelfOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}, fontWeight: 600},
  shelfName: {flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {fontSize: 14, lineHeight: '20px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  tagsTitle: {paddingInline: 10, marginBlockStart: 24, marginBlockEnd: 4, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- list ----
  listPane: {display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, borderInlineStartWidth: {default: '1px', [NO_SHELVES]: '0px'}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  listHead: {display: 'grid', rowGap: 12, paddingInline: 18, paddingBlockStart: 18, paddingBlockEnd: 14, borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  listTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 32},
  listTitle: {margin: 0, fontSize: 22, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.015em'},
  listPick: {display: {default: 'none', [NO_SHELVES]: 'block'}, width: 168},
  listTitleWide: {display: {default: 'block', [NO_SHELVES]: 'none'}},
  time: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  timePick: {flexGrow: 1, minWidth: 0},
  rows: {flexGrow: 1, overflowY: 'auto', paddingInline: 8, paddingBlock: 8},

  row: {
    display: 'grid',
    gridTemplateColumns: '56px minmax(0, 1fr)',
    columnGap: 14,
    width: '100%',
    paddingBlock: 12,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  art: {display: 'block', width: 56, height: 56, borderRadius: 11},
  rowTitle: {fontSize: 16, lineHeight: '22px', fontWeight: 600, textWrap: 'pretty'},
  rowSite: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  rowTime: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  bar: {position: 'relative', flexShrink: 1, height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--color-overlay-pressed)', boxShadow: 'inset 0 0 0 5px var(--color-overlay-pressed)'},
  barLength: (width: string) => ({width}),
  barFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3, backgroundColor: 'var(--color-text-primary)'},

  quote: {display: 'block', paddingInlineStart: 14, borderInlineStartWidth: '4px', borderInlineStartStyle: 'solid', fontFamily: SERIF, fontSize: 17, lineHeight: '25px'},
  quoteRow: {gridTemplateColumns: 'minmax(0, 1fr)', rowGap: 7},
  quoteNote: {fontSize: 14, lineHeight: '20px'},
  edgeYellow: {borderInlineStartColor: 'var(--rl-yellow-ink)'},
  edgeGreen: {borderInlineStartColor: 'var(--rl-green-ink)'},
  edgeBlue: {borderInlineStartColor: 'var(--rl-blue-ink)'},
  edgePink: {borderInlineStartColor: 'var(--rl-pink-ink)'},

  // ---- reader ----
  reader: {display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, backgroundColor: 'var(--rl-page)', borderInlineStartWidth: {default: '1px', [PHONE]: '0px'}, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  bar56: {position: 'relative', display: 'flex', alignItems: 'center', gap: 4, minHeight: 56, paddingInline: {default: 20, [PHONE]: 10}},
  barWords: {flexGrow: 1, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  readLine: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 2, backgroundColor: 'var(--color-border)'},
  readFill: {height: '100%', backgroundColor: 'var(--color-text-primary)', transformOrigin: 'left'},
  scroll: {flexGrow: 1, overflowY: 'auto', position: 'relative'},
  sheet: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 580px) 204px', [NO_SHELVES]: 'minmax(0, 620px)'},
    columnGap: 32,
    justifyContent: 'center',
    paddingInline: {default: 24, [PHONE]: 20},
    paddingBlockStart: {default: 44, [PHONE]: 24},
    paddingBlockEnd: 120,
  },
  text: {position: 'relative', minWidth: 0},
  title: {margin: 0, fontFamily: SERIF, fontSize: {default: 40, [PHONE]: 32}, lineHeight: {default: '47px', [PHONE]: '38px'}, fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  by: {marginBlockStart: 12, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  tags: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBlockStart: 14, marginBlockEnd: 30},
  p: {margin: 0, marginBlockEnd: '1.15em', fontFamily: SERIF, color: 'var(--rl-text)', textWrap: 'pretty'},
  pSize: (fontSize: number) => ({fontSize, lineHeight: \`\${Math.round(fontSize * 1.68)}px\`}),
  mark: {color: 'inherit', borderRadius: 3, paddingBlock: '0.14em', cursor: 'pointer', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  markYellow: {backgroundColor: 'var(--rl-yellow)'},
  markGreen: {backgroundColor: 'var(--rl-green)'},
  markBlue: {backgroundColor: 'var(--rl-blue)'},
  markPink: {backgroundColor: 'var(--rl-pink)'},
  markActive: {boxShadow: '0 2px 0 0 var(--color-text-primary)'},
  end: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBlockStart: 36, paddingBlockStart: 22, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  endWords: {flexGrow: 1, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- margin ----
  margin: {position: 'relative'},
  noteSlot: {position: 'absolute', insetInline: 0, transitionProperty: 'top', transitionDuration: {default: '0.2s', '@media (prefers-reduced-motion: reduce)': '0s'}},
  noteTop: (top: number) => ({top}),
  noteInline: {marginBlockStart: -8, marginBlockEnd: 24},
  note: {
    display: 'block',
    width: '100%',
    paddingBlock: 3,
    paddingInlineStart: 12,
    paddingInlineEnd: 4,
    borderWidth: 0,
    borderInlineStartWidth: '3px',
    borderInlineStartStyle: 'solid',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  edit: {display: 'grid', rowGap: 10, padding: 12, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', maxWidth: 340},
  editRow: {display: 'flex', alignItems: 'center', gap: 4},
  editGrow: {flexGrow: 1},

  // ---- picker ----
  picker: {position: 'absolute', zIndex: 2, display: 'flex', alignItems: 'center', gap: 2, padding: 5, borderRadius: 999, backgroundColor: 'var(--color-background-inverted)', boxShadow: 'var(--shadow-high)', transform: 'translate(-50%, -100%)'},
  pickerAt: (left: number, top: number) => ({left, top}),
  dotButton: {display: 'grid', placeItems: 'center', width: 32, height: 32, padding: 0, borderWidth: 0, borderRadius: 16, backgroundColor: 'transparent', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  dot: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 11, boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', color: 'var(--color-text-primary)'},
  textPop: {display: 'grid', rowGap: 16},
});

// ============= DRAWINGS =============

const ART: Record<ArtId, {back: string; art: ReactNode}> = {
  light: {
    back: '#20476B',
    art: (
      <>
        <path d="M34 15 56 8v16l-22-4Z" fill="#FFE08A" opacity="0.7" />
        <path d="M23 50l3-30h6l3 30Z" fill="#F4EFE6" />
        <path d="M24.8 32h8.400l.7 7h-9.800Z" fill="#1B1B1D" />
        <rect x="25" y="13" width="8" height="7" rx="1.5" fill="#FFE08A" />
        <path d="M23.5 13h11L29 8Z" fill="#1B1B1D" />
        <path d="M0 48h56v8H0Z" fill="#E7D3A6" />
      </>
    ),
  },
  bread: {
    back: '#F3DDB5',
    art: (
      <>
        <path d="M9 36c0-12 9-18 19-18s19 6 19 18c0 5-3 7-7 7H16c-4 0-7-2-7-7Z" fill="#B9692B" />
        <path d="M19 24l4 9M27 22l4 10M35 23l4 9" stroke="#F7E4C0" strokeWidth="2.8" strokeLinecap="round" />
      </>
    ),
  },
  bus: {
    back: '#C8DDEB',
    art: (
      <>
        <rect x="9" y="16" width="38" height="24" rx="5" fill="#D8432F" />
        <path d="M13 21h9v8h-9ZM24 21h9v8h-9ZM35 21h8v8h-8Z" fill="#FFF3DC" />
        <circle cx="18" cy="41" r="4.5" fill="#1E2227" />
        <circle cx="38" cy="41" r="4.5" fill="#1E2227" />
      </>
    ),
  },
  map: {
    back: '#DCE8D3',
    art: (
      <>
        <g fill="none" stroke="#7FA36D" strokeWidth="2">
          <path d="M6 44c10-22 34-30 46-22M10 52c10-18 28-26 44-20" />
          <circle cx="24" cy="21" r="6" />
          <circle cx="24" cy="21" r="12" />
        </g>
        <path d="M12 46c8-4 10-12 18-14s10-8 14-18" fill="none" stroke="#C93F2C" strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" />
        <path d="m41 10 6 6M47 10l-6 6" stroke="#C93F2C" strokeWidth="2.8" strokeLinecap="round" />
      </>
    ),
  },
  knot: {
    back: '#2F3A3B',
    art: (
      <g fill="none" strokeLinecap="round">
        <path d="M4 34c14 0 18-18 28-18 9 0 9 12 0 12-12 0-16 14-6 14 8 0 14-16 26-16" stroke="#E9C98C" strokeWidth="6.5" />
        <path d="M4 34c14 0 18-18 28-18 9 0 9 12 0 12-12 0-16 14-6 14 8 0 14-16 26-16" stroke="#B98E4C" strokeWidth="1.5" strokeDasharray="2 4" />
      </g>
    ),
  },
  tools: {
    back: '#F0C54A',
    art: (
      <>
        <path d="M26 20h6v28h-6Z" fill="#8A4B25" />
        <path d="M14 11h22c6 0 8 4 8 9h-6c0-2-1-3-3-3H14Z" fill="#26292E" />
      </>
    ),
  },
  bees: {
    back: '#FFE3A0',
    art: (
      <>
        <ellipse cx="22" cy="18" rx="8" ry="11" fill="#FFFFFF" opacity="0.9" transform="rotate(-28 22 18)" />
        <ellipse cx="34" cy="17" rx="8" ry="11" fill="#FFFFFF" opacity="0.9" transform="rotate(20 34 17)" />
        <ellipse cx="28" cy="34" rx="15" ry="10.5" fill="#F2A51E" />
        <path d="M22 24.500v19M29 23.500v21M36 25.500v17" stroke="#2A2016" strokeWidth="4" />
      </>
    ),
  },
  color: {
    back: '#F3F0EA',
    art: (
      <>
        <rect x="8" y="9" width="12" height="38" rx="3" fill="#1D4ED8" />
        <rect x="22" y="9" width="12" height="38" rx="3" fill="#D8432F" />
        <rect x="36" y="9" width="12" height="38" rx="3" fill="#F0B62E" />
        <path d="M8 36h12v8a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3Z" fill="#0B2F96" />
      </>
    ),
  },
  tide: {
    back: '#123440',
    art: (
      <g fill="none" stroke="#8FD6D8" strokeWidth="2.8" strokeLinecap="round">
        <path d="M4 40c6 0 6-18 12-18s6 18 12 18 6-20 12-20 6 14 12 14" />
        <path d="M4 48h48" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2 4" />
      </g>
    ),
  },
};

function Art({id}: {id: ArtId}) {
  const {back, art} = ART[id];
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" {...stylex.props(s.art)}>
      <rect width="56" height="56" fill={back} />
      {art}
    </svg>
  );
}

function Mark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--color-accent)" />
      <path d="M10 7.500h12V25l-6-4.500L10 25Z" fill="#FFD84D" />
    </svg>
  );
}

// ============= SHELVES =============

interface Counts {
  view: Record<View, number>;
  tags: {name: string; count: number}[];
}

interface ShelvesProps {
  view: View;
  tag: string | null;
  counts: Counts;
  onView: (view: View) => void;
  onTag: (tag: string | null) => void;
}

function Shelves({view, tag, counts, onView, onTag}: ShelvesProps) {
  return (
    <nav aria-label="Library" {...stylex.props(s.shelves)}>
      <div {...stylex.props(s.brand)}>
        <Mark />
        <Heading level={1} xstyle={s.brandName}>
          Sunday Shelf
        </Heading>
      </div>
      {VIEWS.map(entry => (
        <button key={entry.id} type="button" aria-current={view === entry.id && !tag} onClick={() => onView(entry.id)} {...stylex.props(s.shelf, view === entry.id && !tag && s.shelfOn)}>
          <Icon icon={entry.icon} size="sm" color="secondary" />
          <span {...stylex.props(s.shelfName)}>{entry.name}</span>
          <span {...stylex.props(s.quiet)}>{counts.view[entry.id]}</span>
        </button>
      ))}
      <div {...stylex.props(s.tagsTitle)}>Tags</div>
      {counts.tags.map(entry => (
        <button key={entry.name} type="button" aria-pressed={tag === entry.name} onClick={() => onTag(tag === entry.name ? null : entry.name)} {...stylex.props(s.shelf, tag === entry.name && s.shelfOn)}>
          <span {...stylex.props(s.shelfName)}>{entry.name}</span>
          <span {...stylex.props(s.quiet)}>{entry.count}</span>
        </button>
      ))}
    </nav>
  );
}

// ============= LIST =============

/** Longer pieces have longer bars. The dark part is what you have read. */
function TimeBar({minutes, progress}: {minutes: number; progress: number}) {
  const width = \`\${Math.max(8, Math.min(1, minutes / LONGEST) * 100)}%\`;
  return (
    <span aria-hidden="true" {...stylex.props(s.bar, s.barLength(width))}>
      <span {...stylex.props(s.barFill)} style={{width: \`\${progress * 100}%\`}} />
    </span>
  );
}

function ArticleRow({article, isOpen, onOpen}: {article: Article; isOpen: boolean; onOpen: () => void}) {
  const left = minutesLeft(article);
  return (
    <button type="button" aria-current={isOpen} onClick={onOpen} {...stylex.props(s.row, isOpen && s.rowOn)}>
      <Art id={article.art} />
      <span>
        <span {...stylex.props(s.rowTitle)}>{article.title}</span>
        <br />
        <span {...stylex.props(s.rowSite)}>{article.site}</span>
        <span {...stylex.props(s.rowTime)}>
          <TimeBar minutes={article.minutes} progress={article.progress} />
          {left === 0 ? 'Read' : article.progress > 0 ? \`\${left} min left\` : \`\${left} min\`}
        </span>
      </span>
    </button>
  );
}

function Quote({marker, children}: {marker: Marker; children: ReactNode}) {
  return <span {...stylex.props(s.quote, marker === 'yellow' && s.edgeYellow, marker === 'green' && s.edgeGreen, marker === 'blue' && s.edgeBlue, marker === 'pink' && s.edgePink)}>{children}</span>;
}

// ============= HIGHLIGHTS IN THE TEXT =============

function Marked({id, marker, isActive, onOpen, children}: {id: number; marker: Marker; isActive: boolean; onOpen: () => void; children: ReactNode}) {
  return (
    <mark
      id={\`rl-mark-\${id}\`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onOpen();
      }}
      {...stylex.props(s.mark, marker === 'yellow' && s.markYellow, marker === 'green' && s.markGreen, marker === 'blue' && s.markBlue, marker === 'pink' && s.markPink, isActive && s.markActive)}>
      {children}
    </mark>
  );
}

function Dot({marker, isOn}: {marker: Marker; isOn: boolean}) {
  return <span {...stylex.props(s.dot, marker === 'yellow' && s.markYellow, marker === 'green' && s.markGreen, marker === 'blue' && s.markBlue, marker === 'pink' && s.markPink)}>{isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>;
}

interface NoteProps {
  highlight: Highlight;
  isActive: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChange: (patch: Partial<Highlight>) => void;
  onDelete: () => void;
}

/** A line of margin text, or the little form for it while it is open. */
function Note({highlight, isActive, onOpen, onClose, onChange, onDelete}: NoteProps) {
  if (!isActive) return <NoteLine marker={highlight.marker} words={highlight.note} onOpen={onOpen} />;
  return (
    <div {...stylex.props(s.edit)}>
      <TextArea label="Note" isLabelHidden width="100%" rows={3} placeholder="Add a note" value={highlight.note} onChange={note => onChange({note})} />
      <div {...stylex.props(s.editRow)}>
        {MARKERS.map(marker => (
          <button key={marker} type="button" aria-label={\`Make it \${marker}\`} aria-pressed={highlight.marker === marker} onClick={() => onChange({marker})} {...stylex.props(s.dotButton)}>
            <Dot marker={marker} isOn={highlight.marker === marker} />
          </button>
        ))}
      </div>
      <div {...stylex.props(s.editRow)}>
        <Button label="Done" size="sm" variant="primary" onClick={onClose} />
        <span {...stylex.props(s.editGrow)} />
        <IconButton label="Remove highlight" size="sm" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={onDelete} />
      </div>
    </div>
  );
}

function NoteLine({marker, words, onOpen}: {marker: Marker; words: string; onOpen: () => void}) {
  return (
    <button type="button" onClick={onOpen} {...stylex.props(s.note, marker === 'yellow' && s.edgeYellow, marker === 'green' && s.edgeGreen, marker === 'blue' && s.edgeBlue, marker === 'pink' && s.edgePink)}>
      {words}
    </button>
  );
}

interface Picked {
  para: number;
  start: number;
  end: number;
  left: number;
  top: number;
}

/** Turns the browser's selection into one paragraph and two offsets. */
function readSelection(text: HTMLElement): Picked | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  const from = range.startContainer.parentElement?.closest<HTMLElement>('[data-para]');
  if (!from || !text.contains(from)) return null;
  const before = document.createRange();
  before.selectNodeContents(from);
  before.setEnd(range.startContainer, range.startOffset);
  const words = from.textContent ?? '';
  let start = before.toString().length;
  // A selection that runs on into the next paragraph stops at the end of this one.
  let end = from.contains(range.endContainer) ? start + range.toString().length : words.length;
  // Half a word grows to the whole word, and loose spaces are dropped.
  const isLetter = (at: number) => /[\\p{L}\\p{N}’']/u.test(words[at] ?? '');
  while (start < end && !words[start].trim()) start++;
  while (end > start && !words[end - 1].trim()) end--;
  while (start > 0 && isLetter(start) && isLetter(start - 1)) start--;
  while (end < words.length && isLetter(end - 1) && isLetter(end)) end++;
  if (end - start < 2) return null;
  const box = range.getBoundingClientRect();
  const base = text.getBoundingClientRect();
  return {para: Number(from.dataset.para), start, end, left: Math.min(base.width - 112, Math.max(112, box.left + box.width / 2 - base.left)), top: box.top - base.top - 8};
}

// ============= THE READER =============

interface ReaderProps {
  article: Article;
  highlights: Highlight[];
  active: number | null;
  size: number;
  onActive: (id: number | null) => void;
  onAdd: (picked: Picked, marker: Marker, withNote: boolean) => void;
  onChange: (id: number, patch: Partial<Highlight>) => void;
  onDelete: (id: number) => void;
  onProgress: (progress: number) => void;
  onTags: (tags: string[]) => void;
  onArchive: () => void;
}

function Reader({article, highlights, active, size, onActive, onAdd, onChange, onDelete, onProgress, onTags, onArchive}: ReaderProps) {
  const textRef = useRef<HTMLDivElement>(null);
  const marginRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [tops, setTops] = useState<Record<number, number>>({});
  const [tag, setTag] = useState<string | null>(null);
  const isInline = useMediaQuery('(max-width: 1279px)');

  const ordered = useMemo(() => [...highlights].sort((a, b) => a.para - b.para || a.start - b.start), [highlights]);
  const noted = useMemo(() => ordered.filter(entry => entry.note || entry.id === active), [ordered, active]);

  // Each note wants to sit level with its words. When two would touch, the
  // open one keeps its place and the others move out of its way.
  const place = useCallback(() => {
    const text = textRef.current;
    const margin = marginRef.current;
    if (!text || !margin) return;
    const base = text.getBoundingClientRect().top;
    const slots = noted.flatMap(entry => {
      const mark = document.getElementById(\`rl-mark-\${entry.id}\`);
      const slot = margin.querySelector<HTMLElement>(\`[data-note="\${entry.id}"]\`);
      return mark && slot ? [{id: entry.id, want: mark.getBoundingClientRect().top - base - 2, height: slot.offsetHeight}] : [];
    });
    const next: Record<number, number> = {};
    const pin = Math.max(0, slots.findIndex(slot => slot.id === active));
    if (slots[pin]) next[slots[pin].id] = slots[pin].want;
    for (let i = pin + 1; i < slots.length; i++) next[slots[i].id] = Math.max(slots[i].want, next[slots[i - 1].id] + slots[i - 1].height + 14);
    for (let i = pin - 1; i >= 0; i--) next[slots[i].id] = Math.min(slots[i].want, next[slots[i + 1].id] - slots[i].height - 14);
    setTops(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, [noted, active]);

  useLayoutEffect(() => {
    place();
    if (!textRef.current || !marginRef.current) return;
    const observer = new ResizeObserver(place);
    observer.observe(textRef.current);
    marginRef.current.querySelectorAll('[data-note]').forEach(slot => observer.observe(slot));
    return () => observer.disconnect();
  }, [place, size, isInline, article.id]);

  useEffect(() => {
    const onSelect = () => {
      if (window.getSelection()?.isCollapsed) setPicked(null);
    };
    document.addEventListener('selectionchange', onSelect);
    return () => document.removeEventListener('selectionchange', onSelect);
  }, []);

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const {scrollTop, scrollHeight, clientHeight} = event.currentTarget;
    const room = scrollHeight - clientHeight;
    if (room > 0 && scrollTop > 24) onProgress(Math.min(1, scrollTop / room));
  };

  const add = (marker: Marker, withNote: boolean) => {
    if (!picked) return;
    onAdd(picked, marker, withNote);
    window.getSelection()?.removeAllRanges();
    setPicked(null);
  };

  const noteFor = (entry: Highlight) => <Note highlight={entry} isActive={entry.id === active} onOpen={() => onActive(entry.id)} onClose={() => onActive(null)} onChange={patch => onChange(entry.id, patch)} onDelete={() => onDelete(entry.id)} />;

  const paragraph = (words: string, para: number) => {
    const here = ordered.filter(entry => entry.para === para);
    const out: ReactNode[] = [];
    let at = 0;
    for (const entry of here) {
      out.push(words.slice(at, entry.start));
      out.push(
        <Marked key={entry.id} id={entry.id} marker={entry.marker} isActive={entry.id === active} onOpen={() => onActive(entry.id === active ? null : entry.id)}>
          {words.slice(entry.start, entry.end)}
        </Marked>,
      );
      at = entry.end;
    }
    out.push(words.slice(at));
    return (
      <Fragment key={para}>
        <p data-para={para} {...stylex.props(s.p, s.pSize(size))}>
          {out}
        </p>
        {isInline &&
          here
            .filter(entry => noted.includes(entry))
            .map(entry => (
              <div key={entry.id} {...stylex.props(s.noteInline)}>
                {noteFor(entry)}
              </div>
            ))}
      </Fragment>
    );
  };

  return (
    <div id="rl-scroll" onScroll={onScroll} {...stylex.props(s.scroll)}>
      <article {...stylex.props(s.sheet)}>
        <div
          ref={textRef}
          onPointerUp={() => {
            // Wait a moment so the browser has settled the selection.
            setTimeout(() => setPicked(textRef.current ? readSelection(textRef.current) : null), 0);
          }}
          {...stylex.props(s.text)}>
          <Heading level={2} xstyle={s.title}>
            {article.title}
          </Heading>
          <div {...stylex.props(s.by)}>
            {article.author}, {article.site}
          </div>
          <div {...stylex.props(s.tags)}>
            {article.tags.map(entry => (
              <Token key={entry} label={entry} onRemove={() => onTags(article.tags.filter(name => name !== entry))} />
            ))}
            {tag === null ? (
              <Button label="Add tag" size="sm" variant="ghost" onClick={() => setTag('')} />
            ) : (
              <TextInput
                label="New tag"
                isLabelHidden
                size="sm"
                width={140}
                hasAutoFocus
                value={tag}
                placeholder="Tag name"
                onChange={setTag}
                onBlur={() => setTag(null)}
                onEnter={() => {
                  const name = tag.trim().toLowerCase();
                  if (name && !article.tags.includes(name)) onTags([...article.tags, name]);
                  setTag(null);
                }}
              />
            )}
          </div>
          {article.body.map(paragraph)}
          <div {...stylex.props(s.end)}>
            <span {...stylex.props(s.endWords)}>The rest of this piece is at {article.site}.</span>
            {article.shelf !== 'archive' && <Button label="Done, archive it" variant="primary" onClick={onArchive} />}
          </div>
          {picked && (
            <div role="toolbar" aria-label="Highlight" onPointerDown={event => event.preventDefault()} onPointerUp={event => event.stopPropagation()} {...stylex.props(s.picker, s.pickerAt(picked.left, picked.top))}>
              {MARKERS.map(marker => (
                <button key={marker} type="button" aria-label={\`Highlight in \${marker}\`} onClick={() => add(marker, false)} {...stylex.props(s.dotButton)}>
                  <Dot marker={marker} isOn={false} />
                </button>
              ))}
              <button type="button" aria-label="Highlight and add a note" onClick={() => add('yellow', true)} {...stylex.props(s.dotButton)} style={{color: 'var(--color-background-body)'}}>
                <Icon icon={MessageSquareIcon} size="sm" color="inherit" />
              </button>
            </div>
          )}
        </div>
        {!isInline && (
          <aside ref={marginRef} aria-label="Notes" {...stylex.props(s.margin)}>
            {noted.map(entry => (
              <NoteSlot key={entry.id} id={entry.id} top={tops[entry.id] ?? 0}>
                {noteFor(entry)}
              </NoteSlot>
            ))}
          </aside>
        )}
      </article>
    </div>
  );
}

function NoteSlot({id, top, children}: {id: number; top: number; children: ReactNode}) {
  return (
    <div data-note={id} {...stylex.props(s.noteSlot, s.noteTop(top))}>
      {children}
    </div>
  );
}

// ============= PAGE =============

export default function ReadLaterLibrary() {
  const [articles, setArticles] = useState(START_ARTICLES);
  const [highlights, setHighlights] = useState(START_HIGHLIGHTS);
  const [view, setView] = useState<View>('reading');
  const [tag, setTag] = useState<string | null>(null);
  const [time, setTime] = useState('any');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState('lighthouse');
  const [active, setActive] = useState<number | null>(null);
  const [size, setSize] = useState(19);
  const [isReading, setIsReading] = useState(false);
  const isPhone = useMediaQuery('(max-width: 859px)');
  const toast = useToast();

  const article = articles.find(entry => entry.id === openId) ?? articles[0];
  const limit = TIMES.find(entry => entry.value === time)?.minutes ?? Infinity;
  const needle = query.trim().toLowerCase();

  const counts = useMemo<Counts>(() => {
    const names = Array.from(new Set(articles.flatMap(entry => entry.tags))).sort();
    return {
      view: {
        later: articles.filter(entry => entry.shelf === 'later').length,
        reading: articles.filter(entry => entry.shelf === 'reading').length,
        archive: articles.filter(entry => entry.shelf === 'archive').length,
        highlights: highlights.length,
      },
      tags: names.map(name => ({name, count: articles.filter(entry => entry.tags.includes(name)).length})),
    };
  }, [articles, highlights]);

  const shown = articles
    .filter(entry => (tag ? entry.tags.includes(tag) : entry.shelf === view))
    .filter(entry => minutesLeft(entry) <= limit)
    .filter(entry => !needle || \`\${entry.title} \${entry.author} \${entry.site}\`.toLowerCase().includes(needle));
  const titleOf = (id: string) => articles.find(entry => entry.id === id)?.title ?? '';
  const wordsOf = (entry: Highlight) => articles.find(item => item.id === entry.article)?.body[entry.para].slice(entry.start, entry.end) ?? '';
  const quotes = highlights.filter(entry => !needle || \`\${wordsOf(entry)} \${entry.note} \${titleOf(entry.article)}\`.toLowerCase().includes(needle));
  const isQuotes = view === 'highlights' && !tag;

  const update = useCallback((id: string, patch: (entry: Article) => Partial<Article>) => {
    setArticles(list => list.map(entry => (entry.id === id ? {...entry, ...patch(entry)} : entry)));
  }, []);

  const open = useCallback((id: string) => {
    setOpenId(id);
    setActive(null);
    setIsReading(true);
    document.getElementById('rl-scroll')?.scrollTo({top: 0});
  }, []);

  const openQuote = (entry: Highlight) => {
    open(entry.article);
    setActive(entry.id);
    // The article has to be on the page before its mark can be found.
    setTimeout(() => document.getElementById(\`rl-mark-\${entry.id}\`)?.scrollIntoView({block: 'center'}), 60);
  };

  const file = useCallback(
    (target: Article) => {
      const isDone = target.shelf === 'archive';
      const from = {shelf: target.shelf, progress: target.progress};
      update(target.id, () => (isDone ? {shelf: 'later', progress: 0} : {shelf: 'archive', progress: 1}));
      toast({
        body: isDone ? 'Moved back to Later' : 'Archived',
        uniqueID: 'rl-file',
        collisionBehavior: 'overwrite',
        endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => update(target.id, () => from)} />,
      });
    },
    [toast, update],
  );

  const add = (picked: Picked, marker: Marker, withNote: boolean) => {
    const id = Math.max(0, ...highlights.map(entry => entry.id)) + 1;
    // A new highlight replaces any it overlaps and keeps the first note it finds.
    const covered = highlights.filter(entry => entry.article === article.id && entry.para === picked.para && entry.start < picked.end && entry.end > picked.start);
    const note = covered.find(entry => entry.note)?.note ?? '';
    setHighlights([...highlights.filter(entry => !covered.includes(entry)), {id, article: article.id, para: picked.para, start: picked.start, end: picked.end, marker, note}]);
    setActive(withNote ? id : null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea')) return;
      const at = shown.findIndex(entry => entry.id === openId);
      if (event.key === 'Escape') setActive(null);
      if (event.key === 'j' && shown[at + 1]) open(shown[at + 1].id);
      if (event.key === 'k' && shown[at - 1]) open(shown[at - 1].id);
      if (event.key === 'e') file(article);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const viewName = tag ?? VIEWS.find(entry => entry.id === view)?.name ?? '';
  const left = minutesLeft(article);

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Shelves
        view={view}
        tag={tag}
        counts={counts}
        onView={next => {
          setView(next);
          setTag(null);
        }}
        onTag={setTag}
      />

      {(!isPhone || !isReading) && (
        <section aria-label="Saved" {...stylex.props(s.listPane)}>
          <div {...stylex.props(s.listHead)}>
            <div {...stylex.props(s.listTop)}>
              <Heading level={2} xstyle={[s.listTitle, s.listTitleWide]}>
                {viewName}
              </Heading>
              <div {...stylex.props(s.listPick)}>
                <Selector
                  label="Show"
                  isLabelHidden
                  width="100%"
                  value={tag ? \`#\${tag}\` : view}
                  onChange={value => {
                    if (value.startsWith('#')) setTag(value.slice(1));
                    else {
                      setView(value as View);
                      setTag(null);
                    }
                  }}
                  options={[...VIEWS.map(entry => ({value: entry.id as string, label: \`\${entry.name} (\${counts.view[entry.id]})\`})), {type: 'section' as const, title: 'Tags', options: counts.tags.map(entry => ({value: \`#\${entry.name}\`, label: entry.name}))}]}
                />
              </div>
            </div>
            <TextInput label="Search" isLabelHidden width="100%" startIcon={SearchIcon} placeholder={isQuotes ? 'Search highlights' : 'Search titles'} value={query} onChange={setQuery} hasClear />
            {!isQuotes && (
              <div {...stylex.props(s.time)}>
                I have
                <div {...stylex.props(s.timePick)}>
                  <SegmentedControl label="Time you have" layout="fill" size="sm" value={time} onChange={setTime}>
                    {TIMES.map(entry => (
                      <SegmentedControlItem key={entry.value} value={entry.value} label={entry.value === 'any' ? 'Any' : entry.value} aria-label={entry.label} />
                    ))}
                  </SegmentedControl>
                </div>
                min
              </div>
            )}
          </div>
          <div {...stylex.props(s.rows)}>
            {isQuotes
              ? quotes.map(entry => (
                  <button key={entry.id} type="button" onClick={() => openQuote(entry)} {...stylex.props(s.row, s.quoteRow)}>
                    <Quote marker={entry.marker}>{wordsOf(entry)}</Quote>
                    {entry.note && <span {...stylex.props(s.quoteNote)}>{entry.note}</span>}
                    <span {...stylex.props(s.rowSite)}>{titleOf(entry.article)}</span>
                  </button>
                ))
              : shown.map(entry => <ArticleRow key={entry.id} article={entry} isOpen={entry.id === openId && !isPhone} onOpen={() => open(entry.id)} />)}
            {(isQuotes ? quotes : shown).length === 0 && (
              <EmptyState
                isCompact
                title={needle ? 'Nothing matches' : limit < Infinity ? 'Nothing this short' : 'Nothing here'}
                description={needle ? 'Try another word.' : limit < Infinity ? \`Every piece here takes longer than \${limit} minutes.\` : 'Articles you save show up in Later.'}
                actions={
                  needle || limit < Infinity ? (
                    <Button
                      label="Show everything"
                      onClick={() => {
                        setQuery('');
                        setTime('any');
                      }}
                    />
                  ) : undefined
                }
              />
            )}
          </div>
        </section>
      )}

      {(!isPhone || isReading) && (
        <section aria-label="Reader" {...stylex.props(s.reader)}>
          <div {...stylex.props(s.bar56)}>
            {isPhone && <IconButton label="Back to the list" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />}
            <span {...stylex.props(s.barWords)}>{left === 0 ? 'Read' : article.progress > 0 ? \`\${left} minutes left\` : \`\${left} minutes\`}</span>
            {article.progress > 0.05 && article.progress < 0.99 && (
              <Button
                label="Continue"
                tooltip={\`You are \${Math.round(article.progress * 100)}% through\`}
                size="sm"
                onClick={() => {
                  const box = document.getElementById('rl-scroll');
                  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  box?.scrollTo({top: (box.scrollHeight - box.clientHeight) * article.progress, behavior: isCalm ? 'auto' : 'smooth'});
                }}
              />
            )}
            <Popover
              label="Text"
              alignment="end"
              width={260}
              content={
                <div {...stylex.props(s.textPop)}>
                  <Slider label="Text size" min={16} max={24} step={1} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} value={size} onChange={(value: number) => setSize(value)} />
                </div>
              }>
              <IconButton label="Text size" variant="ghost" icon={<Icon icon={TypeIcon} size="sm" />} />
            </Popover>
            <IconButton label={article.shelf === 'archive' ? 'Move back to Later' : 'Archive'} tooltip={article.shelf === 'archive' ? 'Move back to Later (E)' : 'Archive (E)'} variant="ghost" icon={<Icon icon={article.shelf === 'archive' ? ArchiveRestoreIcon : ArchiveIcon} size="sm" />} onClick={() => file(article)} />
            <div aria-hidden="true" {...stylex.props(s.readLine)}>
              <div {...stylex.props(s.readFill)} style={{transform: \`scaleX(\${article.progress})\`}} />
            </div>
          </div>
          <Reader
            key={article.id}
            article={article}
            highlights={highlights.filter(entry => entry.article === article.id)}
            active={active}
            size={size}
            onActive={setActive}
            onAdd={add}
            onChange={(id, patch) => setHighlights(list => list.map(entry => (entry.id === id ? {...entry, ...patch} : entry)))}
            onDelete={id => {
              setHighlights(list => list.filter(entry => entry.id !== id));
              setActive(null);
            }}
            onProgress={progress => {
              // Progress only moves forward, and opening the text counts as starting.
              if (progress <= article.progress) return;
              update(article.id, entry => ({progress: Math.max(entry.progress, progress), shelf: entry.shelf === 'later' ? 'reading' : entry.shelf}));
            }}
            onTags={tags => update(article.id, () => ({tags}))}
            onArchive={() => file(article)}
          />
        </section>
      )}
    </div>
  );
}
`;export{e as default};