var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Firstlight, Morning Briefing: the news, cut to the minutes you have.
 *
 * Frame: masthead | a half-risen sun that is the control, one ray per minute |
 * the promise as a sentence (how long, done by when) | the paper, in sections,
 * where each story is a headline, a summary, or the whole piece | dock to read
 * the next one.
 *
 * Minutes are the only input. An editor's order decides who gets them: every
 * story gets a summary before any story gets its full length. Drag the sun and
 * the paper resets itself. Reading a story puts its rays out.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one ink per section, the same on the ray, the
 * section name, and the picture. Sections are always named.
 *
 * Fixture policy: fixed at 8:00 AM on Friday, July 4. No clock is read.
 */

import {useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon} from 'lucide-react';

// ============= MODEL =============

type Section = 'world' | 'town' | 'money' | 'read';
type Depth = 'headline' | 'summary' | 'full';

interface Story {
  id: string;
  section: Section;
  /** The editor's order. Lower goes first. */
  rank: number;
  title: string;
  dek: string;
  body: string[];
  brief: number;
  full: number;
}

const SECTIONS: {id: Section; name: string}[] = [
  {id: 'world', name: 'World'},
  {id: 'town', name: 'In town'},
  {id: 'money', name: 'Money'},
  {id: 'read', name: 'One good read'},
];

const STORIES: Story[] = [
  {
    id: 'monsoon',
    section: 'world',
    rank: 1,
    title: 'Nine countries sign a pact to share the monsoon',
    dek: 'After six years of talks, dams upstream must now warn towns downstream three days ahead.',
    body: [
      'The pact covers 1,400 miles of river and the 90 million people who live beside it. For the first time, every dam on the main stem has to publish what it plans to release, three days before it opens a gate.',
      'Farmers asked for five days. Power companies asked for one. The signing was held on a ferry, in the rain, which nobody had planned and everybody mentioned.',
    ],
    brief: 2,
    full: 5,
  },
  {
    id: 'grain',
    section: 'world',
    rank: 4,
    title: 'Grain ships move again after 11 days',
    dek: 'The first four ships cleared the strait at dawn. Bread prices may take weeks to follow.',
    body: [
      'Four ships carrying wheat and barley passed the strait at 5:20 this morning, ending an 11-day stop that had left 60 more at anchor.',
      'Traders expect the backlog to clear by the end of the month. Bakers are less hopeful: flour already on the way was bought at last week’s price.',
    ],
    brief: 1,
    full: 3,
  },
  {
    id: 'seabed',
    section: 'world',
    rank: 9,
    title: 'Seabed mining talks stall over who gets paid',
    dek: 'Island states want a share of every ton. The next round is in October.',
    body: [
      'Delegates went home without a deal on royalties, the one page of a 200-page rulebook still blank.',
      'Without it no company can start work. That suits the scientists in the room, who asked for ten more years.',
    ],
    brief: 1,
    full: 3,
  },
  {
    id: 'tram',
    section: 'town',
    rank: 3,
    title: 'The Ashford tram loop is happening',
    dek: 'Eight stops, a vote of 7 to 2, and two years of digging that starts on Mill Street.',
    body: [
      'The transit board approved the loop last night after four hours of comment, most of it about parking. Work starts on Mill Street in September.',
      'When it opens, the ride from the hospital to the station drops from 34 minutes to 12. The number 9 bus stays.',
    ],
    brief: 2,
    full: 4,
  },
  {
    id: 'library',
    section: 'town',
    rank: 7,
    title: 'Library fines end on Monday',
    dek: 'Everything owed is wiped clean. They would just like the books back.',
    body: [
      'From Monday the city’s nine branches will stop charging for late books and forgive what is already owed, about $41,000 across 6,200 cards.',
      'Other cities saw more books come back, not fewer. The oldest one out is a field guide to moths, due in 1988.',
    ],
    brief: 1,
    full: 2,
  },
  {
    id: 'chips',
    section: 'money',
    rank: 5,
    title: 'Chip stocks jump on a new plant',
    dek: 'A $12 billion factory is confirmed, and its suppliers rose more than it did.',
    body: [
      'The plant will make memory for data centers from 2029. Shares in the builder rose 4 percent; the companies that make its machines rose 9.',
      'Analysts note that three plants like it were announced last year, and one has broken ground.',
    ],
    brief: 2,
    full: 4,
  },
  {
    id: 'freight',
    section: 'money',
    rank: 8,
    title: 'Shipping gets cheaper for a fourth week',
    dek: 'A container across the Pacific now costs a third less than in May.',
    body: [
      'The average box from Shanghai to Oakland fell to $2,140, down a third since May, as new ships arrive faster than new orders.',
      'Shoppers tend to see the difference in about ten weeks, just in time for the holidays.',
    ],
    brief: 1,
    full: 2,
  },
  {
    id: 'map',
    section: 'read',
    rank: 2,
    title: 'The man who mapped a city that never existed',
    dek: 'For forty years Emil Dahl drew one street a week. Last spring, somebody found the key.',
    body: [
      'There are 2,080 sheets, and they fit together. The tram lines meet. The rivers run downhill. On sheet 611 there is a bakery, and on sheet 1,904, drawn thirty years later, the same bakery has closed.',
      'His daughter thought it was a hobby. The archivist who opened the last box thought so too, until she found the index, and a list of the people who lived there.',
    ],
    brief: 2,
    full: 6,
  },
];

const MIN = 4;
const MAX = 20;

const costOf = (story: Story, depth: Depth) =>
  depth === 'full' ? story.full : depth === 'summary' ? story.brief : 0;

/** Summaries first, in the editor's order. Then full length, while minutes last. */
function setPaper(budget: number): Record<string, Depth> {
  const ranked = [...STORIES].sort((a, b) => a.rank - b.rank);
  const paper: Record<string, Depth> = Object.fromEntries(STORIES.map(story => [story.id, 'headline']));
  let left = budget;
  for (const story of ranked) {
    if (story.brief > left) continue;
    paper[story.id] = 'summary';
    left -= story.brief;
  }
  for (const story of ranked) {
    const more = story.full - story.brief;
    if (paper[story.id] !== 'summary' || more > left) continue;
    paper[story.id] = 'full';
    left -= more;
  }
  return paper;
}

const NEXT: Record<Depth, Depth> = {headline: 'summary', summary: 'full', full: 'headline'};

// ============= PICTURES =============

const PICTURES: Record<string, ReactNode> = {
  monsoon: (
    <>
      <path d="M12 38A28 28 0 0 1 68 38Q61 31 54 38Q47 31 40 38Q33 31 26 38Q19 31 12 38Z" fill="var(--ink)" />
      <path d="M40 38V58Q40 64 46 64T52 58" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      <path d="M18 48L14 58M28 50L24 60M62 46L58 56M70 50L66 60" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
    </>
  ),
  grain: (
    <>
      <path d="M10 48H70L62 62H18Z" fill="var(--ink)" />
      <path d="M20 46V36H34V46M37 46V30H51V46" fill="var(--ink)" opacity="0.5" />
      <path d="M56 46V22H64V46Z" fill="var(--ink)" />
      <path d="M8 69Q16 64 24 69T40 69T56 69T72 69" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
    </>
  ),
  seabed: (
    <>
      <path d="M8 60Q20 48 32 58T56 54T72 60V72H8Z" fill="var(--ink)" opacity="0.5" />
      <path d="M40 10V30" stroke="var(--ink)" strokeWidth="3" />
      <rect x="28" y="28" width="24" height="16" rx="6" fill="var(--ink)" />
      <path d="M32 44L26 54M48 44L54 54" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="40" cy="36" r="4" fill="var(--wash)" />
    </>
  ),
  tram: (
    <>
      <path d="M8 16H72" stroke="var(--ink)" strokeWidth="2.5" opacity="0.5" />
      <path d="M40 24L46 16" stroke="var(--ink)" strokeWidth="3" />
      <rect x="14" y="24" width="52" height="34" rx="9" fill="var(--ink)" />
      <path d="M21 31H34V43H21ZM38 31H51V43H38ZM55 31H61V43H55Z" fill="var(--wash)" />
      <circle cx="26" cy="61" r="4.5" fill="var(--ink)" />
      <circle cx="54" cy="61" r="4.5" fill="var(--ink)" />
      <path d="M8 69H72" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  library: (
    <>
      <path d="M40 24C32 16 20 16 10 19V60C20 57 32 57 40 65C48 57 60 57 70 60V19C60 16 48 16 40 24Z" fill="var(--ink)" />
      <path d="M40 26V62" stroke="var(--wash)" strokeWidth="2.5" />
      <path d="M17 29Q26 27 33 32M17 38Q26 36 33 41M47 32Q54 27 63 29" fill="none" stroke="var(--wash)" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  chips: (
    <>
      <path d="M28 10V70M40 10V70M52 10V70M10 28H70M10 40H70M10 52H70" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      <rect x="19" y="19" width="42" height="42" rx="7" fill="var(--ink)" />
      <path d="M30 46L37 38L42 43L51 32" fill="none" stroke="var(--wash)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  freight: (
    <>
      <path d="M40 8V22M22 34L40 20L58 34" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      <rect x="10" y="34" width="60" height="28" rx="3" fill="var(--ink)" />
      <path d="M18 39V57M26 39V57M34 39V57M46 39V57M54 39V57M62 39V57" stroke="var(--wash)" strokeWidth="2.5" />
    </>
  ),
  map: (
    <>
      <path d="M10 20L30 12L50 20L70 12V60L50 68L30 60L10 68Z" fill="var(--ink)" />
      <path d="M30 12V60M50 20V68" stroke="var(--wash)" strokeWidth="2" opacity="0.6" />
      <path d="M12 50C24 44 22 32 34 34S46 50 68 34M12 30L30 26M50 52L68 48" fill="none" stroke="var(--wash)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="42" cy="40" r="5" fill="var(--sun)" stroke="var(--wash)" strokeWidth="2" />
    </>
  ),
};

function Picture({story, size}: {story: Story; size: number}) {
  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      aria-hidden="true"
      style={{display: 'block', flexShrink: 0, '--ink': \`var(--\${story.section})\`, '--wash': \`var(--\${story.section}-wash)\`} as CSSProperties}>
      <rect width="80" height="80" rx="16" fill="var(--wash)" />
      {PICTURES[story.id]}
    </svg>
  );
}

// ============= SUN =============

const SUN: [number, number] = [195, 204];

function ray(i: number, from: number, to: number): string {
  const angle = Math.PI * (1 - (i + 0.5) / MAX);
  const point = (r: number) =>
    \`\${(SUN[0] + Math.cos(angle) * r).toFixed(1)} \${(SUN[1] - Math.sin(angle) * r).toFixed(1)}\`;
  return \`M\${point(from)}L\${point(to)}\`;
}

/** One ray a minute, inked by section. What you have read is out; what you did not spend is pale. */
function Sun({
  budget,
  minutes,
  onBudget,
}: {
  budget: number;
  minutes: {section: Section; isRead: boolean}[];
  onBudget: (budget: number) => void;
}) {
  const clamp = (value: number) => Math.min(MAX, Math.max(MIN, value));
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 390 - SUN[0];
    const y = SUN[1] - ((event.clientY - box.top) / box.height) * 208;
    onBudget(clamp(Math.round((1 - Math.atan2(Math.max(8, y), x) / Math.PI) * MAX)));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5}[event.key];
    if (by === undefined) return;
    event.preventDefault();
    onBudget(clamp(budget + by));
  };
  const last = Math.PI * (1 - (budget - 0.5) / MAX);
  const knob = [SUN[0] + Math.cos(last) * 178, SUN[1] - Math.sin(last) * 178];
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Minutes you have"
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      aria-valuenow={budget}
      aria-valuetext={\`\${budget} minutes\`}
      onKeyDown={key}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      {...stylex.props(s.sun)}>
      <svg viewBox="0 0 390 208" width="100%" aria-hidden="true" style={{display: 'block'}}>
        {Array.from({length: MAX}, (_, i) => {
          const minute = minutes[i];
          const isGiven = i < Math.max(budget, minutes.length);
          const color = minute ? \`var(--\${minute.section})\` : 'var(--pale)';
          return (
            <path
              key={i}
              d={isGiven ? ray(i, 100, minute?.isRead ? 114 : 158) : ray(i, 100, 106)}
              stroke={isGiven ? color : 'var(--pale)'}
              strokeWidth="14"
              strokeLinecap="round"
              opacity={minute?.isRead ? 0.4 : 1}
            />
          );
        })}
        <circle cx={SUN[0]} cy={SUN[1]} r="82" fill="var(--sun)" />
        <text x={SUN[0]} y="180" textAnchor="middle" {...stylex.props(s.minutes)}>
          {budget}
        </text>
        <text x={SUN[0]} y="199" textAnchor="middle" {...stylex.props(s.unit)}>
          minutes
        </text>
        <circle cx={knob[0]} cy={knob[1]} r="9" fill="var(--color-background-surface)" stroke="var(--color-text-primary)" strokeWidth="4" />
        <path d="M0 206.500H390" stroke="var(--color-text-primary)" strokeWidth="3" />
      </svg>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFBF1, #12141C)',
  '--color-background-body': 'light-dark(#F1EADA, #0A0B10)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D202B)',
  '--color-text-primary': 'light-dark(#17203A, #F4EFE2)',
  '--color-text-secondary': 'light-dark(#5A6074, #B0B1BC)',
  '--color-accent': 'light-dark(#17203A, #FFC94D)',
  '--color-text-accent': 'light-dark(#17203A, #FFC94D)',
  '--color-on-accent': 'light-dark(#FFFFFF, #251B00)',
  '--color-border': 'light-dark(#E5DCC8, #2D313F)',
  '--color-neutral': 'light-dark(#F1E9D6, #272B38)',
  '--sky': 'light-dark(#FFE7A6, #1E2540)',
  '--sun': 'light-dark(#FFB81F, #FFC94D)',
  '--on-sun': '#2B1D00',
  '--pale': 'light-dark(#F3CE72, #3C4668)',
  '--world': 'light-dark(#24509F, #8AB0FF)',
  '--world-wash': 'light-dark(#DDE8FA, #20304F)',
  '--town': 'light-dark(#1E7A5C, #6FD0AC)',
  '--town-wash': 'light-dark(#D7F0E4, #173A30)',
  '--money': 'light-dark(#8A3F8F, #DE9DE2)',
  '--money-wash': 'light-dark(#F5E0F3, #3E2342)',
  '--read': 'light-dark(#CC3B22, #FF9179)',
  '--read-wash': 'light-dark(#FFE1D6, #4A221A)',
} as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  list: {listStyleType: 'none', margin: 0, padding: 0},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  tap: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const PRESS = 'Charter, "Iowan Old Style", Georgia, var(--font-family-body)';

const s = stylex.create({
  sky: {marginInline: '-20px', backgroundColor: 'var(--sky)'},
  mast: {display: 'flex', alignItems: 'baseline', paddingInline: '20px', paddingBlockStart: '16px'},
  name: {
    flexGrow: 1,
    fontFamily: PRESS,
    fontSize: '30px',
    lineHeight: '36px',
    fontWeight: 800,
    letterSpacing: '-0.03em',
  },
  date: {fontSize: '15px', lineHeight: '20px'},
  sun: {
    cursor: 'grab',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '3px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
    outlineOffset: '-6px',
  },
  minutes: {
    fontSize: '48px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fill: 'var(--on-sun)',
    fontVariantNumeric: 'tabular-nums',
  },
  unit: {fontSize: '14px', fontWeight: 600, fill: 'var(--on-sun)'},
  promise: {marginBlockStart: '18px'},
  section: {marginBlockStart: '24px'},
  head: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBlockEnd: '6px',
    borderBlockEndWidth: '2px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-text-primary)',
  },
  sectionName: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 700},
  story: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '6px',
    paddingBlock: '10px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  open: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    justifyContent: 'center',
    minWidth: 0,
    minHeight: '44px',
  },
  under: {display: 'flex', alignItems: 'center', gap: '14px', marginBlockStart: '4px'},
  underFull: {marginBlockStart: '10px', marginInlineEnd: '-56px'},
  headline: {
    display: 'block',
    fontFamily: PRESS,
    fontSize: '17px',
    lineHeight: '23px',
    fontWeight: 600,
    textWrap: 'pretty',
  },
  lead: {fontSize: '22px', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em'},
  dek: {
    display: 'block',
    fontSize: '15px',
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  read: {color: 'var(--color-text-secondary)'},
  depth: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    minWidth: '60px',
    height: '44px',
    marginInlineEnd: '-10px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 600,
    textAlign: 'center',
  },
  scan: {color: 'var(--color-text-secondary)', fontWeight: 500},
  body: {margin: 0, fontFamily: PRESS, fontSize: '18px', lineHeight: '28px', textWrap: 'pretty'},
  over: {color: 'var(--read)'},
});

// ============= PAGE =============

export default function MobileMorningBriefing() {
  const [budget, setBudget] = useState(15);
  const [paper, setPaperState] = useState(() => setPaper(15));
  const [read, setRead] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  const setMinutes = (value: number) => {
    if (value === budget) return;
    setBudget(value);
    setPaperState(setPaper(value));
  };
  const cost = STORIES.reduce((sum, story) => sum + costOf(story, paper[story.id]), 0);
  const left = STORIES.filter(story => !read.includes(story.id)).reduce(
    (sum, story) => sum + costOf(story, paper[story.id]),
    0,
  );
  const minutes = SECTIONS.flatMap(section =>
    STORIES.filter(story => story.section === section.id).flatMap(story =>
      Array.from({length: costOf(story, paper[story.id])}, () => ({
        section: section.id,
        isRead: read.includes(story.id),
      })),
    ),
  );
  const order = SECTIONS.flatMap(section => STORIES.filter(story => story.section === section.id));
  const next = order.find(story => paper[story.id] !== 'headline' && !read.includes(story.id));
  const open = STORIES.find(story => story.id === openId);
  const isDone = next === undefined;
  const skipped = STORIES.filter(story => paper[story.id] === 'headline').length;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.sky)}>
            <div {...stylex.props(s.mast)}>
              <span {...stylex.props(s.name)}>Firstlight</span>
              <span {...stylex.props(s.date)}>Friday, July 4</span>
            </div>
            <Sun budget={budget} minutes={minutes.slice(0, MAX)} onBudget={setMinutes} />
          </div>

          <div aria-live="polite" {...stylex.props(s.promise)}>
            <Heading level={1} xstyle={shell.title}>
              {isDone
                ? 'You’re all caught up'
                : \`\${left} \${left === 1 ? 'minute' : 'minutes'}, done by 8:\${String(left).padStart(2, '0')}\`}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {cost > budget ? (
                <span {...stylex.props(s.over)}>
                  {cost - budget} more than the {budget} you set.
                </span>
              ) : skipped > 0 ? (
                \`\${STORIES.length - skipped} stories, and \${skipped} just as \${skipped === 1 ? 'a headline' : 'headlines'}.\`
              ) : (
                \`All \${STORIES.length} stories.\`
              )}
            </p>
          </div>

          {SECTIONS.map(section => {
            const stories = STORIES.filter(story => story.section === section.id);
            const spent = stories.reduce((sum, story) => sum + costOf(story, paper[story.id]), 0);
            return (
              <section key={section.id} {...stylex.props(s.section)}>
                <div {...stylex.props(s.head)}>
                  <h2 {...stylex.props(s.sectionName)} style={{color: \`var(--\${section.id})\`}}>
                    {section.name}
                  </h2>
                  <span {...stylex.props(shell.note, shell.num)}>{spent} min</span>
                </div>
                <ul {...stylex.props(shell.list)}>
                  {stories.map(story => {
                    const depth = paper[story.id];
                    const isRead = read.includes(story.id);
                    return (
                      <li key={story.id} {...stylex.props(s.story)}>
                        <button
                          type="button"
                          onClick={() => setOpenId(story.id)}
                          {...stylex.props(shell.tap, s.open)}>
                          <span {...stylex.props(s.headline, depth === 'full' && s.lead, isRead && s.read)}>
                            {story.title}
                          </span>
                          {depth !== 'headline' && !isRead && (
                            <span {...stylex.props(s.under, depth === 'full' && s.underFull)}>
                              {depth === 'full' && <Picture story={story} size={76} />}
                              <span {...stylex.props(s.dek)}>{story.dek}</span>
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={
                            isRead
                              ? \`\${story.title}, read. Mark as unread\`
                              : \`\${story.title}, \${depth}, \${costOf(story, depth)} minutes. Change length\`
                          }
                          onClick={() =>
                            isRead
                              ? setRead(read.filter(id => id !== story.id))
                              : setPaperState({...paper, [story.id]: NEXT[depth]})
                          }
                          {...stylex.props(shell.tap, s.depth, shell.num, depth === 'headline' && s.scan)}>
                          {isRead ? (
                            <Icon icon={CheckIcon} size="sm" />
                          ) : depth === 'headline' ? (
                            'Skim'
                          ) : (
                            \`\${costOf(story, depth)} min\`
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Button
            label={isDone ? 'Read it again' : read.length === 0 ? 'Start reading' : 'Next story'}
            variant={isDone ? 'secondary' : 'primary'}
            width="100%"
            xstyle={shell.cta}
            onClick={() => (next ? setOpenId(next.id) : setRead([]))}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={open !== undefined}
        onOpenChange={isOpen => {
          if (!isOpen) setOpenId(null);
        }}
        label={open?.title ?? 'Story'}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {open && (
          <div {...stylex.props(shell.sheetBody)}>
            <div {...stylex.props(shell.row)} style={{gap: 16}}>
              <Picture story={open} size={76} />
              <span>
                <span {...stylex.props(shell.note, shell.num)} style={{color: \`var(--\${open.section})\`, fontWeight: 600}}>
                  {SECTIONS.find(section => section.id === open.section)!.name}
                </span>
                <Heading level={2} xstyle={[s.headline, s.lead]}>
                  {open.title}
                </Heading>
              </span>
            </div>
            {(paper[open.id] === 'full' ? open.body : [open.dek, open.body[0]]).map(text => (
              <p key={text} {...stylex.props(s.body)}>
                {text}
              </p>
            ))}
            <Button
              label="Done"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                if (!read.includes(open.id)) setRead([...read, open.id]);
                setOpenId(null);
              }}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};