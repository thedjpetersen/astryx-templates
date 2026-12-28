var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Newsletter Landing — the home page for Overshoot, Jude Kessler's Tuesday
 * letter about how interfaces move.
 *
 * Frame: LayoutHeader (mark, links, subscribe) | LayoutContent, one scrolling
 * page: the masthead, the writer and the sign-up, a letter to read, the
 * archive, the two plans and the yearly book, where it is written, footer.
 *
 * The masthead is the subject. Its nine letters sit on the response curve of a
 * real spring, and one slider changes how hard it bounces. The sample letter
 * is a whole essay with a working figure in it. The archive opens any letter
 * in that same reader. In the footer the word has settled flat.
 *
 * Responsive contract:
 * - >=1040px: portrait, sign-up and slider in one row, plans in two columns.
 * - 641-1039px: portrait beside the sign-up, the slider below them.
 * - <=640px: the word keeps full width, archive rows drop the minutes, links
 *   move to a menu.
 *
 * Container policy: no cards. The letter is a page of text, the archive is
 * ruled rows.
 *
 * Fixture policy: eight letters, fixed counts and dates. Three local
 * photographs. No network, clocks, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {MenuIcon, PlayIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

type Topic = 'Springs' | 'Timing' | 'Gesture' | 'Speed' | 'Taste';
type Figure = 'toggle' | 'order' | 'length';

interface Letter {
  no: number;
  date: string;
  title: string;
  dek: string;
  topic: Topic;
  minutes: number;
  body: string[];
  /** Shown after this many paragraphs. */
  figure?: {kind: Figure; after: number};
}
const LETTERS: Letter[] = [
  {
    no: 142,
    date: 'December 22',
    title: 'The physics of a good toggle',
    dek: 'Why the best switch on your phone goes a little too far.',
    topic: 'Springs',
    minutes: 6,
    body: [
      'Find a light switch and press it slowly. For the first few millimeters nothing happens. The spring inside loads up, and then all at once it lets go, and the switch arrives on the other side faster than your finger was moving. That snap is the whole reason it feels like a decision.',
      'Most toggles on screens have no snap. The knob slides from left to right at a pace somebody picked from a menu, slows down politely, and stops exactly where it should. It is correct, and it feels like pushing a drawer through syrup.',
      'Here are both. Press each one a few times and pay attention to the moment it stops.',
      'The second knob travels past its mark by about two pixels and comes back. You probably did not see it. Almost nobody does. But when I showed both to thirty people and asked which one was faster, twenty-six picked the spring. They take the same 260 milliseconds.',
      'I think the reason is weight. When something overshoots, your eye reads it as an object that had some speed and had to lose it. When something glides to a halt, your eye reads it as a picture being moved. We forgive objects for taking time. We do not forgive pictures.',
      'So the rule I use is small. If a person pushed it, let it go too far. If the computer moved it, let it arrive. A toggle was pushed. A loading bar was not.',
    ],
    figure: {kind: 'toggle', after: 3},
  },
  {
    no: 141,
    date: 'December 15',
    title: 'Things should arrive in order',
    dek: 'A list that lands all at once is a list nobody reads.',
    topic: 'Timing',
    minutes: 5,
    body: [
      'A good waiter does not put four plates down at the same moment. They go around the table. It takes three seconds longer and everybody knows which plate is theirs.',
      'Lists on screens usually land in one thump. Five rows fade in together, and your eye has to start over and find the top by itself. Give each row a small head start on the next one and the eye is led there.',
      'Forty milliseconds between rows is enough. At a hundred it turns into a performance. And stop after the sixth row, because by then the reader has already begun and you are standing in the way.',
    ],
    figure: {kind: 'order', after: 2},
  },
  {
    no: 140,
    date: 'December 8',
    title: 'How long is 200 milliseconds?',
    dek: 'Long enough to see, short enough not to wait.',
    topic: 'Timing',
    minutes: 7,
    body: [
      'A blink takes about 150 milliseconds. A finger leaving the glass takes about 80. Everything we do with motion happens in the space between a blink and a sigh.',
      'People argue about curves and forget about length, which matters more. The same box crosses the same distance below at three lengths. The first one teleports. The last one makes you wait for it. The middle one you simply believe.',
      'Length should follow distance. A checkbox can be done in 100. A sheet that covers the whole phone needs 300 or it looks like a mistake.',
    ],
    figure: {kind: 'length', after: 2},
  },
  {
    no: 139,
    date: 'December 1',
    title: 'The drawer that fights back',
    dek: 'What to do when a finger pulls past the end.',
    topic: 'Gesture',
    minutes: 8,
    body: [
      'Pull a real drawer to its end and it stops dead. Pull a sheet on your phone to its end and it keeps coming, more slowly, as if it were on elastic. The elastic is a kindness. It says you did it right, and there is no more.',
      'The trick is to divide. Every pixel past the end moves the sheet a little less than the one before it. After two hundred pixels of pulling you have earned about sixty.',
      'Then let go, and it has to come home at the speed your finger was going. Skip that part and the sheet feels like it forgot you were holding it.',
    ],
  },
  {
    no: 138,
    date: 'November 24',
    title: 'Nothing should move for no reason',
    dek: 'A letter against the thing I write about.',
    topic: 'Taste',
    minutes: 4,
    body: [
      'I counted the things that moved on a bank’s home page last week. There were nineteen. I wanted to know my balance.',
      'Motion should answer a question. Where did that go? Did it work? What is this attached to? If you cannot name the question, you are decorating, and the reader is paying for it with their attention.',
      'My test is to take it out. If nobody can tell you what went missing, leave it out.',
    ],
  },
  {
    no: 137,
    date: 'November 17',
    title: 'Why your blur drops frames',
    dek: 'The most expensive pixel on the page.',
    topic: 'Speed',
    minutes: 9,
    body: [
      'To blur one pixel you have to look at all of its neighbors. Double the radius and you look at four times as many. Now do it again sixty times a second while the page scrolls underneath.',
      'You can move a blurred picture cheaply. You cannot cheaply blur a moving one. Most of the slow pages I am asked to look at have those two the wrong way around.',
      'Blur it once, keep the result, and slide that. The reader sees the same thing and the phone stays cool.',
    ],
  },
  {
    no: 136,
    date: 'November 10',
    title: 'Reduced motion is still motion',
    dek: 'What to keep when someone asks for less.',
    topic: 'Taste',
    minutes: 6,
    body: [
      'Some people get dizzy when a page slides. When they turn motion down, a lot of sites turn it off, and things blink in and out of existence. That is its own kind of confusing.',
      'Keep the answer and drop the journey. A panel that used to fly in from the right can fade in on the right. It still says where it lives.',
      'I test this first now, before the full version. If the fade makes sense by itself, the slide on top of it is a gift. If it does not, the slide was hiding something.',
    ],
  },
  {
    no: 135,
    date: 'November 3',
    title: 'Catching a card in the air',
    dek: 'Let people change their mind halfway.',
    topic: 'Gesture',
    minutes: 7,
    body: [
      'Throw a card across a table and you can still put your hand on it. Throw one across a screen and, more often than not, you have to wait until it has finished.',
      'An animation you cannot interrupt is a locked door with a nice view. Every movement that starts with a finger should be able to end with one, from wherever it happens to be.',
      'Springs make this easy, because a spring never asks how long. It only asks where it is now, how fast, and where it should be. Change the last one and it turns around.',
    ],
  },
];
const TOPICS: Topic[] = ['Springs', 'Timing', 'Gesture', 'Speed', 'Taste'];

const NAME = 'Overshoot';
/** Radians a second, and how many seconds the word covers. */
const SPEED = 7.6;
const SPAN = 1.75;

function springAt(t: number, damping: number): number {
  const wobble = SPEED * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * SPEED * t) * (Math.cos(wobble * t) + ((damping * SPEED) / wobble) * Math.sin(wobble * t));
}
const dampingFor = (bounce: number) => 1 - 0.0091 * bounce - 0.001;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#00804A, #3BE291)',
  '--color-text-accent': 'light-dark(#007341, #4BE59B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #03210F)',
  '--color-accent-muted': 'light-dark(rgba(0, 128, 74, 0.1), rgba(59, 226, 145, 0.16))',
  '--color-background-body': 'light-dark(#FFFFFF, #0E1311)',
  '--color-background-surface': 'light-dark(#FFFFFF, #18201D)',
  '--color-background-card': 'light-dark(#FFFFFF, #18201D)',
  '--color-text-secondary': 'light-dark(#55605A, #A6B2AC)',
  '--os-green': 'light-dark(#00B463, #2CDD88)',
  '--os-rail': 'light-dark(#0B1A12, #E4EEE8)',
  '--os-read': 'Charter, "Iowan Old Style", Georgia, serif',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';
const SPRING = 'linear(0, 0.33 12%, 0.86 26%, 1.14 38%, 1.2 45%, 1.13 55%, 1 68%, 0.96 78%, 1)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--color-background-body)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- masthead ----
  stage: {position: 'relative', width: '100%'},
  curve: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  word: {margin: 0, marginInlineStart: '-0.035em', position: 'absolute', insetInlineStart: 0, insetBlockStart: 0, display: 'flex', color: 'var(--os-green)', fontWeight: 780, lineHeight: 1, letterSpacing: '-0.055em', whiteSpace: 'nowrap'},
  glyph: {display: 'block', transitionProperty: 'transform', transitionDuration: {default: '420ms', [STILL]: '0ms'}, transitionTimingFunction: SPRING, willChange: 'transform'},
  under: {display: 'grid', gridTemplateColumns: {default: '236px minmax(0, 1fr) 300px', [STACK]: '200px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: {default: 48, [STACK]: 32}, rowGap: {default: 32, [PHONE]: 22}, alignItems: 'start', marginBlockStart: {default: 44, [PHONE]: 26}},
  lede: {margin: 0, color: 'inherit', fontSize: {default: 34, [PHONE]: 25}, lineHeight: {default: '41px', [PHONE]: '31px'}, fontWeight: 560, letterSpacing: '-0.036em', maxWidth: 700, textWrap: 'pretty'},
  form: {display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap', marginBlockStart: 24, maxWidth: 520},
  field: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  input: {height: 44, fontSize: 16},
  cta: {height: 44, paddingInline: 20, fontSize: 16, flexShrink: 0},
  note: {marginBlockStart: 10, color: 'var(--color-text-secondary)'},
  sent: {marginBlockStart: 24, minHeight: 78},
  sentHead: {fontSize: 20, lineHeight: '28px', fontWeight: 650, letterSpacing: '-0.02em', overflowWrap: 'anywhere'},
  textButton: {padding: 0, paddingBlock: 4, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-accent)', font: 'inherit', fontWeight: 600, cursor: 'pointer', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3, borderRadius: 4, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)'},
  dial: {display: 'grid', gap: 2, gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  shot: {position: 'relative', margin: 0, overflow: 'hidden', borderRadius: 16, backgroundColor: '#2A2622'},
  image: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', objectFit: 'cover'},
  portrait: {aspectRatio: {default: '0.84', [PHONE]: '1.7'}},
  portraitImage: {objectPosition: {default: '42% 50%', [PHONE]: '50% 34%'}},
  dialHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 800},

  // ---- letter ----
  reader: {display: 'grid', gridTemplateColumns: {default: '270px minmax(0, 660px)', [STACK]: 'minmax(0, 660px)'}, columnGap: 96, rowGap: 24, justifyContent: 'start'},
  stamp: {position: {default: 'sticky', [STACK]: 'static'}, insetBlockStart: 40, alignSelf: 'start', display: 'grid', gap: 2},
  stampNo: {fontSize: {default: 128, [STACK]: 64}, lineHeight: 0.9, fontWeight: 760, letterSpacing: '-0.07em', color: 'var(--os-green)', fontVariantNumeric: 'tabular-nums', marginInlineStart: -4, marginBlockEnd: 12},
  title: {margin: 0, color: 'inherit', fontFamily: 'var(--os-read)', fontSize: {default: 50, [PHONE]: 35}, lineHeight: {default: '54px', [PHONE]: '39px'}, fontWeight: 700, letterSpacing: '-0.022em', textWrap: 'balance'},
  dek: {margin: 0, marginBlockStart: 12, marginBlockEnd: 32, fontFamily: 'var(--os-read)', fontSize: {default: 23, [PHONE]: 20}, lineHeight: {default: '31px', [PHONE]: '28px'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  para: {margin: 0, marginBlockEnd: 24, color: 'inherit', fontFamily: 'var(--os-read)', fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '32px', [PHONE]: '29px'}, textWrap: 'pretty'},
  sign: {fontFamily: 'var(--os-read)', fontSize: 20, fontStyle: 'italic'},
  turn: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlockStart: 32, paddingBlockStart: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- figures ----
  figure: {margin: 0, marginBlockStart: 8, marginBlockEnd: 32, paddingBlock: {default: 36, [PHONE]: 24}, paddingInline: {default: 32, [PHONE]: 16}, borderRadius: 16, backgroundColor: 'var(--color-accent-muted)'},
  pair: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, justifyItems: 'center'},
  toggleCell: {display: 'grid', justifyItems: 'center', gap: 14},
  toggle: {position: 'relative', width: {default: 148, [PHONE]: 116}, height: {default: 80, [PHONE]: 64}, padding: 0, borderWidth: 0, borderRadius: 999, backgroundColor: 'var(--color-text-secondary)', cursor: 'pointer', transitionProperty: 'background-color', transitionDuration: '200ms', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 3},
  toggleOn: {backgroundColor: 'var(--os-green)'},
  knob: {position: 'absolute', insetBlockStart: 8, insetInlineStart: 8, width: {default: 64, [PHONE]: 48}, height: {default: 64, [PHONE]: 48}, borderRadius: '50%', backgroundColor: '#FFFFFF', boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)', transitionProperty: 'transform', transitionDuration: '260ms', transitionTimingFunction: 'ease-out'},
  knobSpring: {transitionTimingFunction: SPRING},
  knobOn: {transform: {default: 'translateX(68px)', [PHONE]: 'translateX(52px)'}},
  lanes: {display: 'grid', gap: 10, width: '100%'},
  lane: {height: 14, borderRadius: 7, backgroundColor: 'var(--os-green)', transitionProperty: 'opacity, transform', transitionTimingFunction: 'ease-out', transitionDuration: '260ms'},
  laneOff: {opacity: 0, transform: {default: 'translateY(14px)', [STILL]: 'none'}, transitionDuration: '0ms'},
  track: {position: 'relative', height: 34, borderRadius: 8, backgroundColor: 'var(--color-background-body)'},
  runner: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: 58, borderRadius: 8, backgroundColor: 'var(--os-green)', transitionProperty: 'inset-inline-start', transitionTimingFunction: 'ease-out'},
  runnerOn: {insetInlineStart: 'calc(100% - 58px)'},
  figureFoot: {display: 'flex', alignItems: 'center', justifyContent: 'center', marginBlockStart: 22},
  cellName: {fontSize: 16, fontWeight: 600, textAlign: 'center'},

  // ---- archive ----
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBlockStart: 28, marginBlockEnd: 18},
  topics: {display: 'flex', flexWrap: 'wrap', gap: 6},
  find: {width: {default: 280, [PHONE]: '100%'}},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '92px minmax(0, 1fr) 110px 130px', [STACK]: '72px minmax(0, 1fr) 96px', [PHONE]: '50px minmax(0, 1fr)'},
    columnGap: {default: 20, [PHONE]: 10},
    alignItems: 'baseline',
    width: '100%',
    paddingBlock: {default: 18, [PHONE]: 14},
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: {default: 'inherit', ':hover': {default: 'inherit', '@media (hover: hover)': 'var(--color-text-accent)'}},
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  rowNo: {fontSize: {default: 25, [PHONE]: 18}, fontWeight: 700, letterSpacing: '-0.04em', color: 'var(--color-text-accent)', fontVariantNumeric: 'tabular-nums'},
  rowTitle: {display: 'block', fontSize: {default: 25, [PHONE]: 19}, lineHeight: {default: '32px', [PHONE]: '25px'}, fontWeight: 640, letterSpacing: '-0.03em'},
  rowDek: {display: 'block', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  late: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)'},
  lateWide: {display: {default: 'block', [STACK]: 'none'}, color: 'var(--color-text-secondary)', textAlign: 'end'},
  rows: {minHeight: {default: 340, [PHONE]: 0}},
  none: {paddingBlock: 28, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- plans ----
  planHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20},
  plans: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 44, marginBlockStart: 40},
  plan: {display: 'grid', justifyItems: 'start', alignContent: 'start', gap: 8, paddingBlockStart: 20, borderBlockStartWidth: 4, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  planPaid: {borderBlockStartColor: 'var(--os-green)'},
  planDay: {fontSize: 26, lineHeight: '32px', fontWeight: 680, letterSpacing: '-0.035em'},
  planCost: {fontSize: {default: 72, [PHONE]: 56}, lineHeight: 1, fontWeight: 740, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  planText: {margin: 0, color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '26px', maxWidth: 430, textWrap: 'pretty', marginBlockEnd: 12},

  // ---- book ----
  book: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 22, alignItems: 'center', marginBlockStart: {default: 64, [PHONE]: 48}},
  bookShot: {aspectRatio: '1.5'},
  bookText: {display: 'grid', justifyItems: 'start', gap: 12},

  // ---- writer ----
  writer: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 24, alignItems: 'center'},
  cafe: {aspectRatio: {default: '1.6', [PHONE]: '1.3'}, order: {default: 1, [STACK]: 0}},

  // ---- footer ----
  foot: {marginBlockStart: {default: 128, [PHONE]: 80}, overflow: 'hidden'},
  footRow: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 6, paddingBlockEnd: 20},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
  settledWord: {display: 'inline-block', marginInlineStart: '-0.035em'},
  settled: {display: 'block', color: 'var(--os-green)', fontWeight: 780, lineHeight: 1, letterSpacing: '-0.055em', whiteSpace: 'nowrap', height: '0.88em', borderBlockEndWidth: {default: 4, [PHONE]: 2.5}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--os-rail)', marginBlockEnd: {default: 40, [PHONE]: 24}},
});

// ============= MASTHEAD =============

/** Follows the width of an element. */
function useWidth(initial: number): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

function Masthead({bounce, shown}: {bounce: number; shown: number}) {
  const [ref, width] = useWidth(1248);
  const wordRef = useRef<HTMLHeadingElement>(null);
  const [fit, setFit] = useState({ratio: 4.9, centers: [0.42, 1, 1.52, 1.98, 2.4, 2.9, 3.48, 4.06, 4.54]});
  const damping = dampingFor(bounce);
  const size = width / fit.ratio;
  const isSmall = width < 640;
  const reach = size * (isSmall ? 0.95 : 0.6);
  const top = reach * 0.34;
  const height = top + reach + size * 0.98;

  // Glyph widths are read once, in ems, after the font is ready.
  useEffect(() => {
    let isLive = true;
    const measure = () => {
      const word = wordRef.current;
      if (!isLive || !word) return;
      const em = parseFloat(getComputedStyle(word).fontSize);
      const glyphs = Array.from(word.children) as HTMLElement[];
      const last = glyphs[glyphs.length - 1];
      setFit({ratio: (last.offsetLeft + last.offsetWidth) / em, centers: glyphs.map(glyph => (glyph.offsetLeft + glyph.offsetWidth / 2) / em)});
    };
    void document.fonts.ready.then(measure);
    return () => {
      isLive = false;
    };
  }, []);

  const first = fit.centers[0];
  const span = fit.centers[fit.centers.length - 1] - first;
  const valueAt = (em: number) => (em <= first ? 0 : springAt(((em - first) / span) * SPAN, damping));
  const floor = top + size * 0.87;
  const points = Array.from({length: 161}, (_, i) => {
    const em = (i / 160) * fit.ratio;
    return \`\${(em * size).toFixed(1)} \${(floor + (1 - valueAt(em)) * reach).toFixed(1)}\`;
  });

  return (
    <div ref={ref} style={{height}} {...stylex.props(s.stage)}>
      <svg aria-hidden {...stylex.props(s.curve)}>
        <path d={\`M0 \${floor} H\${width}\`} stroke="var(--color-border-emphasized)" strokeWidth={1.5} strokeDasharray="2 7" strokeLinecap="round" />
        <path d={\`M\${points.join(' L')}\`} fill="none" stroke="var(--os-rail)" strokeWidth={isSmall ? 2.5 : 4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h1 ref={wordRef} aria-label={NAME} style={{fontSize: size, top}} {...stylex.props(s.word)}>
        {Array.from(NAME).map((glyph, i) => {
          const value = i < shown ? valueAt(fit.centers[i]) : 0;
          return (
            <span key={i} aria-hidden style={{transform: \`translateY(\${((1 - value) * reach - size * 0.03).toFixed(1)}px)\`}} {...stylex.props(s.glyph)}>
              {glyph}
            </span>
          );
        })}
      </h1>
    </div>
  );
}

function BounceDial({bounce, onBounce, onPlay}: {bounce: number; onBounce: (value: number) => void; onPlay: () => void}) {
  const damping = dampingFor(bounce);
  const past = Math.round(Math.exp((-Math.PI * damping) / Math.sqrt(1 - damping * damping)) * 100);
  const rest = Math.min(9.9, 3.9 / (damping * SPEED));
  return (
    <div {...stylex.props(s.dial)}>
      <div {...stylex.props(s.dialHead)}>
        <span {...stylex.props(s.strong)}>Bounce</span>
        <Button variant="secondary" size="sm" label="Play it" icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} onClick={onPlay} />
      </div>
      <Slider label="Bounce" isLabelHidden valueDisplay="none" min={0} max={92} value={bounce} onChange={onBounce} formatValue={value => \`\${value}\`} />
      <div role="status" {...stylex.props(s.quiet, s.num)}>
        {past < 1 ? \`No overshoot. At rest after \${rest.toFixed(1)} seconds.\` : \`Goes \${past}% too far. At rest after \${rest.toFixed(1)} seconds.\`}
      </div>
    </div>
  );
}

type Plan = 'free' | 'paid';

function SignUp({plan, onPlan}: {plan: Plan; onPlan: (plan: Plan) => void}) {
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [isAgain, setIsAgain] = useState(false);
  const submit = () => {
    const value = email.trim();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) {
      setProblem(value ? 'That address is missing something' : 'Type your email first');
      return;
    }
    setProblem('');
    setIsAgain(false);
    setSentTo(value);
  };
  if (sentTo) {
    return (
      <div role="status" {...stylex.props(s.sent)}>
        <div {...stylex.props(s.sentHead)}>{isAgain ? 'Sent again' : 'Check your inbox'}</div>
        <div {...stylex.props(s.quiet)}>
          We wrote to {sentTo}. Press the link and you are in{plan === 'paid' ? ', then we ask for a card' : ''}.
        </div>
        <button type="button" onClick={() => setIsAgain(true)} {...stylex.props(s.textButton)}>
          Send it again
        </button>
        {'  or  '}
        <button type="button" onClick={() => setSentTo('')} {...stylex.props(s.textButton)}>
          use another address
        </button>
      </div>
    );
  }
  return (
    <>
      <form
        noValidate
        onSubmit={event => {
          event.preventDefault();
          submit();
        }}
        {...stylex.props(s.form)}>
        <div {...stylex.props(s.field)}>
          <TextInput label="Email" isLabelHidden type="email" placeholder="you@example.com" value={email} onChange={value => (setEmail(value), setProblem(''))} status={problem ? {type: 'error', message: problem} : undefined} autoComplete="email" size="lg" width="100%" controlStyle={{height: 44, fontSize: 16}} />
        </div>
        <Button type="submit" variant="primary" label={plan === 'paid' ? 'Get both letters' : 'Get the letter'} xstyle={s.cta} />
      </form>
      <div {...stylex.props(s.note)}>
        {plan === 'paid' ? (
          <>
            Tuesday and Friday.{' '}
            <button type="button" onClick={() => onPlan('free')} {...stylex.props(s.textButton)}>
              Just Tuesday, please
            </button>
          </>
        ) : (
          'Free, and read by 48,210 people. One press to leave.'
        )}
      </div>
    </>
  );
}

// ============= FIGURES =============

function BigToggle({isSpring}: {isSpring: boolean}) {
  const [isOn, setIsOn] = useState(false);
  const name = isSpring ? 'Goes too far' : 'Glides';
  return (
    <div {...stylex.props(s.toggleCell)}>
      <button type="button" role="switch" aria-checked={isOn} aria-label={name} onClick={() => setIsOn(!isOn)} {...stylex.props(s.toggle, isOn && s.toggleOn)}>
        <span {...stylex.props(s.knob, isSpring && s.knobSpring, isOn && s.knobOn)} />
      </button>
      <span {...stylex.props(s.cellName)}>{name}</span>
    </div>
  );
}

function OrderFigure() {
  const [isIn, setIsIn] = useState(true);
  const play = () => {
    setIsIn(false);
    window.setTimeout(() => setIsIn(true), 160);
  };
  const widths = [92, 74, 84, 60, 78];
  return (
    <>
      <div {...stylex.props(s.pair)}>
        {[0, 40].map(gap => (
          <div key={gap} {...stylex.props(s.lanes)}>
            {widths.map((width, i) => (
              <span key={width} style={{width: \`\${width}%\`, transitionDelay: isIn ? \`\${i * gap}ms\` : '0ms'}} {...stylex.props(s.lane, !isIn && s.laneOff)} />
            ))}
            <span {...stylex.props(s.cellName)}>{gap ? '40 ms apart' : 'All at once'}</span>
          </div>
        ))}
      </div>
      <div {...stylex.props(s.figureFoot)}>
        <Button variant="secondary" label="Bring them in" onClick={play} />
      </div>
    </>
  );
}

function LengthFigure() {
  const [isOver, setIsOver] = useState(false);
  return (
    <>
      <div {...stylex.props(s.lanes)}>
        {[60, 220, 900].map(ms => (
          <div key={ms}>
            <span {...stylex.props(s.strong, s.num)}>{ms} ms</span>
            <div {...stylex.props(s.track)}>
              <span style={{transitionDuration: \`\${ms}ms\`}} {...stylex.props(s.runner, isOver && s.runnerOn)} />
            </div>
          </div>
        ))}
      </div>
      <div {...stylex.props(s.figureFoot)}>
        <Button variant="secondary" label="Send them across" onClick={() => setIsOver(!isOver)} />
      </div>
    </>
  );
}

const FIGURES: Record<Figure, {label: string; node: ReactNode}> = {
  toggle: {
    label: 'Two switches to press',
    node: (
      <div {...stylex.props(s.pair)}>
        <BigToggle isSpring={false} />
        <BigToggle isSpring />
      </div>
    ),
  },
  order: {label: 'Two lists arriving', node: <OrderFigure />},
  length: {label: 'One movement at three lengths', node: <LengthFigure />},
};

// ============= READER AND ARCHIVE =============

function Reader({letter, onOpen}: {letter: Letter; onOpen: (no: number) => void}) {
  const at = LETTERS.indexOf(letter);
  const newer = LETTERS[at - 1];
  const older = LETTERS[at + 1];
  return (
    <div {...stylex.props(s.reader)}>
      <div {...stylex.props(s.stamp)}>
        <span {...stylex.props(s.stampNo)}>{letter.no}</span>
        <span {...stylex.props(s.strong)}>{at === 0 ? 'Last Tuesday’s letter' : letter.date}</span>
        <span {...stylex.props(s.quiet)}>{letter.minutes} minutes to read</span>
      </div>
      <article key={letter.no}>
        <h2 {...stylex.props(s.title)}>{letter.title}</h2>
        <p {...stylex.props(s.dek)}>{letter.dek}</p>
        {letter.body.map((para, i) => (
          <div key={i}>
            <p {...stylex.props(s.para)}>{para}</p>
            {letter.figure?.after === i + 1 && (
              <figure aria-label={FIGURES[letter.figure.kind].label} {...stylex.props(s.figure)}>
                {FIGURES[letter.figure.kind].node}
              </figure>
            )}
          </div>
        ))}
        <span {...stylex.props(s.sign)}>Jude</span>
        <div {...stylex.props(s.turn)}>
          <span>
            {older && (
              <button type="button" onClick={() => onOpen(older.no)} {...stylex.props(s.textButton)}>
                Older: {older.no}
              </button>
            )}
          </span>
          <span>
            {newer && (
              <button type="button" onClick={() => onOpen(newer.no)} {...stylex.props(s.textButton)}>
                Newer: {newer.no}
              </button>
            )}
          </span>
        </div>
      </article>
    </div>
  );
}

function Archive({onOpen}: {onOpen: (no: number) => void}) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase();
  const found = LETTERS.filter(letter => (!topic || letter.topic === topic) && (!words || [letter.title, letter.dek, ...letter.body].join(' ').toLowerCase().includes(words)));
  return (
    <>
      <div {...stylex.props(s.tools)}>
        <div role="group" aria-label="Topics" {...stylex.props(s.topics)}>
          <ToggleButton label="Everything" isPressed={!topic} onPressedChange={() => setTopic(null)} />
          {TOPICS.map(name => (
            <ToggleButton key={name} label={name} isPressed={topic === name} onPressedChange={isPressed => setTopic(isPressed ? name : null)} />
          ))}
        </div>
        <div {...stylex.props(s.find)}>
          <TextInput label="Search the letters" isLabelHidden placeholder="Search every word" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear width="100%" />
        </div>
      </div>
      <div {...stylex.props(s.rows)}>
        {found.map(letter => (
          <button key={letter.no} type="button" onClick={() => onOpen(letter.no)} {...stylex.props(s.row)}>
            <span {...stylex.props(s.rowNo)}>{letter.no}</span>
            <span>
              <span {...stylex.props(s.rowTitle)}>{letter.title}</span>
              <span {...stylex.props(s.rowDek)}>{letter.dek}</span>
            </span>
            <span {...stylex.props(s.late)}>{letter.topic}</span>
            <span {...stylex.props(s.lateWide, s.num)}>{letter.date}</span>
          </button>
        ))}
        {!found.length && (
          <div role="status" {...stylex.props(s.none)}>
            <div {...stylex.props(s.rowTitle)}>Jude has not written about that yet</div>
            <button
              type="button"
              onClick={() => {
                setTopic(null);
                setQuery('');
              }}
              {...stylex.props(s.textButton)}>
              Show every letter
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function OvershootMark() {
  return (
    <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden>
      <path d="M2 21 C6 21 7 3 12 3 C17 3 16 15 21 15 C25 15 25 9.5 32 9.5" fill="none" stroke="var(--os-green)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Settled() {
  const [ref, width] = useWidth(1248);
  const wordRef = useRef<HTMLSpanElement>(null);
  const [ratio, setRatio] = useState(4.9);

  // The width of the word in ems, read once the font is ready, so it always
  // ends where the line does.
  useEffect(() => {
    let isLive = true;
    void document.fonts.ready.then(() => {
      const word = wordRef.current;
      if (isLive && word) setRatio(word.offsetWidth / parseFloat(getComputedStyle(word).fontSize));
    });
    return () => {
      isLive = false;
    };
  }, []);

  return (
    <div ref={ref} aria-hidden>
      <div style={{fontSize: width / (ratio + 0.015)}} {...stylex.props(s.settled)}>
        <span ref={wordRef} {...stylex.props(s.settledWord)}>
          {NAME}
        </span>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function NewsletterCreatorLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [bounce, setBounce] = useState(72);
  const [shown, setShown] = useState(NAME.length);
  const [plan, setPlan] = useState<Plan>('free');
  const [term, setTerm] = useState<'month' | 'year'>('month');
  const [openNo, setOpenNo] = useState(LETTERS[0].no);
  const topRef = useRef<HTMLElement>(null);
  const readRef = useRef<HTMLElement>(null);
  const archiveRef = useRef<HTMLElement>(null);
  const planRef = useRef<HTMLElement>(null);
  const letter = LETTERS.find(item => item.no === openNo) ?? LETTERS[0];

  // Letters hop onto the curve one after another.
  useEffect(() => {
    if (shown >= NAME.length) return;
    const timer = window.setTimeout(() => setShown(shown + 1), shown === 0 ? 420 : 85);
    return () => window.clearTimeout(timer);
  }, [shown]);

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const open = (no: number) => {
    setOpenNo(no);
    go(readRef);
  };
  const choose = (next: Plan) => {
    setPlan(next);
    go(topRef);
  };
  const links = [
    {label: 'Read one', onClick: () => go(readRef)},
    {label: 'Archive', onClick: () => go(archiveRef)},
    {label: 'Price', onClick: () => go(planRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <OvershootMark />
                <span>by Jude Kessler</span>
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Subscribe" onClick={() => go(topRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={topRef} {...stylex.props(s.wrap)}>
                <Masthead bounce={bounce} shown={shown} />
                <div {...stylex.props(s.under)}>
                  <div {...stylex.props(s.shot, s.portrait)}>
                    <img src={photo('catalog/media-portrait-author.webp')} alt="Jude Kessler, in a dark wool sweater, looking out of a window" {...stylex.props(s.image, s.portraitImage)} />
                  </div>
                  <div>
                    <p {...stylex.props(s.lede)}>A letter every Tuesday about how interfaces move, and why some of them feel right.</p>
                    <SignUp plan={plan} onPlan={setPlan} />
                  </div>
                  <BounceDial bounce={bounce} onBounce={setBounce} onPlay={() => setShown(0)} />
                </div>
              </section>

              <section ref={readRef} {...stylex.props(s.wrap, s.section)}>
                <Reader letter={letter} onOpen={open} />
              </section>

              <section ref={archiveRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>The last eight letters</h2>
                <Archive onOpen={open} />
              </section>

              <section ref={planRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.planHead)}>
                  <h2 {...stylex.props(s.h2)}>Tuesday is free. Friday pays for it.</h2>
                  <SegmentedControl label="How to pay" value={term} onChange={value => setTerm(value as 'month' | 'year')}>
                    <SegmentedControlItem value="month" label="Monthly" />
                    <SegmentedControlItem value="year" label="Yearly" />
                  </SegmentedControl>
                </div>
                <div {...stylex.props(s.plans)}>
                  <div {...stylex.props(s.plan)}>
                    <div {...stylex.props(s.planDay)}>Tuesday</div>
                    <div {...stylex.props(s.planCost)}>$0</div>
                    <p {...stylex.props(s.planText)}>One essay with something in it you can press. Every letter since 2023 stays open to everyone.</p>
                    <Button variant="secondary" label="Get Tuesday" onClick={() => choose('free')} xstyle={s.cta} />
                  </div>
                  <div {...stylex.props(s.plan, s.planPaid)}>
                    <div {...stylex.props(s.planDay)}>Tuesday and Friday</div>
                    <div aria-live="polite" {...stylex.props(s.planCost)}>
                      {term === 'month' ? '$8' : '$80'}
                    </div>
                    <p {...stylex.props(s.planText)}>
                      {term === 'month' ? 'A month.' : 'A year, which is two months free.'} On Fridays Jude takes one real app apart frame by frame, and sends the code that puts it back together.
                    </p>
                    <Button variant="primary" label="Get both" onClick={() => choose('paid')} xstyle={s.cta} />
                  </div>
                </div>
                <div {...stylex.props(s.book)}>
                  <div {...stylex.props(s.shot, s.bookShot)}>
                    <img src={photo('catalog/media-book-hardcover.webp')} alt="A cloth-bound book on a sunlit table, beside reading glasses and a cup of tea" {...stylex.props(s.image)} />
                  </div>
                  <div {...stylex.props(s.bookText)}>
                    <div {...stylex.props(s.planDay)}>Pay for a year and it comes back as a book</div>
                    <p {...stylex.props(s.planText)}>Every Friday letter, sewn and bound in cloth, posted to you each January. The figures do not move, so Jude draws the curve instead.</p>
                    {term === 'year' ? (
                      <span role="status" {...stylex.props(s.strong)}>It is in your plan. $80 a year, posted anywhere.</span>
                    ) : (
                      <Button variant="secondary" label="Pay by the year" onClick={() => setTerm('year')} xstyle={s.cta} />
                    )}
                  </div>
                </div>
              </section>

              <section {...stylex.props(s.wrap, s.section, s.writer)}>
                <div {...stylex.props(s.shot, s.cafe)}>
                  <img src={photo('catalog/shop-artisan-cafe.webp')} alt="A cup of coffee and a pastry on the marble counter of a small café" {...stylex.props(s.image)} />
                </div>
                <div>
                  <p {...stylex.props(s.lede)}>Jude Kessler spent eleven years making things move at a phone company, and now writes about it from the end of a café counter in Lisbon.</p>
                  <div {...stylex.props(s.note)}>No sponsors. 2,940 people pay for Friday, and that is the whole business.</div>
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.wrap, s.foot)}>
              <div {...stylex.props(s.footRow)}>
                <span>Write back any time. Jude reads all of it.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['RSS', 'Privacy', 'Contact'].map(link => (
                    <a key={link} href="#newsletter-creator-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
              <Settled />
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};