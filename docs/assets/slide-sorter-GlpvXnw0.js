var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slide Sorter: a whole deck on a light table, to be put in order.
 *
 * Frame: LayoutHeader (mark, deck and its length, undo, size, present) and the
 * talk as one bar, each slide as wide as it is long | LayoutContent: sections,
 * each a grid of slides | a bar for whatever is selected, floating at the bottom.
 *
 * Slides drag anywhere, alone or together, and a line shows where they will
 * land. Click, shift-click, or draw a box to choose several. Skipping keeps a
 * slide but takes it out of the talk, so the length and the bar change and
 * Present walks past it. Everything can be undone.
 *
 * Responsive contract:
 * - The grid fits as many columns as the chosen size allows, at every width.
 * - <720px: size becomes one or two columns, the talk bar loses its names, and
 *   the selection bar shows icons. Earlier and Later stand in for dragging,
 *   since a drag scrolls on touch.
 *
 * Color: chrome is tokens with one red accent. Slides keep the deck's own colors
 * in both schemes.
 *
 * Fixture policy: one all-hands deck for a bakery. No clocks, randomness, or
 * network images; every slide is drawn here.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  Grid2x2Icon,
  Grid3x3Icon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';

// ============= SLIDE ART =============

const INK = '#241512';
const RED = '#E23A1E';
const PINK = '#FFB9CC';
const CREAM = '#FFF4DF';
const FOREST = '#17442F';
const SKY = '#AFD5F2';
const BUTTER = '#FFD54A';
const CRUST = '#B8652B';
const SANS = 'Figtree, "Helvetica Neue", Arial, sans-serif';

function T({
  x,
  y,
  size,
  children,
  fill = INK,
  weight = 750,
  anchor = 'start',
}: {
  x: number;
  y: number;
  size: number;
  children: ReactNode;
  fill?: string;
  weight?: number;
  anchor?: 'start' | 'middle' | 'end';
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      fontWeight={weight}
      fontFamily={SANS}
      letterSpacing={size > 40 ? -size * 0.03 : 0}
      textAnchor={anchor}>
      {children}
    </text>
  );
}

function Loaf({x, y, scale, fill = CRUST}: {x: number; y: number; scale: number; fill?: string}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${scale})\`}>
      <path d="M-120 60 C-170 40 -160 -50 -90 -56 C-60 -96 60 -96 90 -56 C160 -50 170 40 120 60 Z" fill={fill} />
      <path d="M-62 -48 q14 34 -6 66 M0 -62 q14 38 -6 76 M62 -50 q14 34 -6 66" stroke={CREAM} strokeWidth="12" strokeLinecap="round" fill="none" />
    </g>
  );
}

type ArtId =
  | 'hello'
  | 'today'
  | 'march'
  | 'rye'
  | 'four'
  | 'ovens'
  | 'wait'
  | 'may'
  | 'loaf'
  | 'leeds'
  | 'bakers'
  | 'shops'
  | 'flour'
  | 'questions'
  | 'blank';

const ART: Record<ArtId, {paper: string; draw: ReactNode}> = {
  hello: {
    paper: RED,
    draw: (
      <>
        <circle cx="724" cy="270" r="190" fill={BUTTER} />
        <Loaf x={724} y={290} scale={1.05} />
        <T x={56} y={270} size={118} fill={CREAM}>
          Hello,
        </T>
        <T x={56} y={380} size={118} fill={CREAM}>
          June
        </T>
      </>
    ),
  },
  today: {
    paper: CREAM,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          Today
        </T>
        {[
          ['Bread', RED],
          ['Money', FOREST],
          ['Your questions', '#2E6FA8'],
        ].map(([name, color], i) => (
          <g key={name} transform={\`translate(56 \${180 + i * 108})\`}>
            <rect width="848" height="90" rx="20" fill={color} />
            <T x={32} y={59} size={40} fill={CREAM}>
              {name}
            </T>
          </g>
        ))}
      </>
    ),
  },
  march: {
    paper: SKY,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          What we said in March
        </T>
        {[
          ['Bring back the rye', true],
          ['Open one more shop', true],
          ['Fix the Sunday lines', false],
        ].map(([name, isDone], i) => (
          <g key={String(name)} transform={\`translate(56 \${226 + i * 96})\`}>
            <circle cx="30" cy="0" r="30" fill={isDone ? FOREST : 'none'} stroke={FOREST} strokeWidth="6" />
            {isDone && <path d="M16 0 l10 11 l19 -22" stroke={CREAM} strokeWidth="8" fill="none" />}
            <T x={88} y={14} size={42} weight={600}>
              {name}
            </T>
          </g>
        ))}
      </>
    ),
  },
  rye: {
    paper: BUTTER,
    draw: (
      <>
        <T x={56} y={150} size={100}>
          The rye is back
        </T>
        <ellipse cx="480" cy="452" rx="330" ry="26" fill={INK} opacity="0.16" />
        <Loaf x={480} y={348} scale={1.75} fill="#6B3A1E" />
      </>
    ),
  },
  four: {
    paper: FOREST,
    draw: (
      <>
        <T x={56} y={122} size={64} fill={CREAM}>
          Four new loaves
        </T>
        {[
          ['Seeded', CRUST],
          ['Olive', '#6F7A33'],
          ['Honey oat', '#D9962E'],
          ['Beetroot', '#A8325A'],
        ].map(([name, color], i) => (
          <g key={name} transform={\`translate(\${56 + i * 216} 190)\`}>
            <rect width="200" height="270" rx="22" fill={CREAM} />
            <Loaf x={100} y={116} scale={0.52} fill={color} />
            <T x={100} y={228} size={28} anchor="middle">
              {name}
            </T>
          </g>
        ))}
      </>
    ),
  },
  ovens: {
    paper: CREAM,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          Ovens use a third less gas
        </T>
        <path d="M56 236 C 220 240 300 260 420 326 S 700 414 904 420 V470 H56 Z" fill={PINK} />
        <path d="M56 236 C 220 240 300 260 420 326 S 700 414 904 420" stroke={RED} strokeWidth="12" fill="none" />
        <circle cx="904" cy="420" r="18" fill={RED} />
        <T x={56} y={208} size={30} weight={600}>
          January
        </T>
        <T x={904} y={386} size={30} weight={600} anchor="end">
          May
        </T>
      </>
    ),
  },
  wait: {
    paper: PINK,
    draw: (
      <>
        <T x={56} y={344} size={280} fill={RED}>
          5
        </T>
        <T x={256} y={270} size={64}>
          minutes is the most
        </T>
        <T x={256} y={342} size={64}>
          anyone should wait
        </T>
      </>
    ),
  },
  may: {
    paper: FOREST,
    draw: (
      <>
        <T x={56} y={310} size={210} fill={BUTTER}>
          $2.4M
        </T>
        <T x={62} y={388} size={44} fill={CREAM} weight={600}>
          Our best May so far
        </T>
      </>
    ),
  },
  loaf: {
    paper: CREAM,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          Where a $9 loaf goes
        </T>
        {[
          ['People', '$4.10', 386, RED, CREAM],
          ['Flour', '$1.90', 180, BUTTER, INK],
          ['Rent', '$1.80', 170, SKY, INK],
          ['Us', '$1.20', 112, FOREST, CREAM],
        ].reduce<{at: number; nodes: ReactNode[]}>(
          (all, [name, cost, width, fill, ink]) => ({
            at: all.at + Number(width),
            nodes: [
              ...all.nodes,
              <g key={String(name)} transform={\`translate(\${all.at} 210)\`}>
                <rect width={Number(width) - 6} height="210" rx="16" fill={String(fill)} />
                <T x={18} y={52} size={30} fill={String(ink)}>
                  {name}
                </T>
                <T x={18} y={186} size={30} fill={String(ink)} weight={600}>
                  {cost}
                </T>
              </g>,
            ],
          }),
          {at: 56, nodes: []},
        ).nodes}
      </>
    ),
  },
  leeds: {
    paper: RED,
    draw: (
      <>
        <path d="M560 540 V300 l70 -70 l70 70 V540 Z M700 540 V250 h110 V540 Z M810 540 V330 l60 -56 l60 56 V540 Z" fill="#B92A12" />
        {[590, 640, 726, 768, 838, 878].map((x, i) => (
          <rect key={x} x={x} y={i < 2 ? 330 : i < 4 ? 290 : 356} width="24" height="38" rx="4" fill={BUTTER} />
        ))}
        <rect x="590" y="440" width="84" height="100" rx="8" fill={CREAM} />
        <T x={56} y={190} size={92} fill={CREAM}>
          We open in
        </T>
        <T x={56} y={286} size={92} fill={BUTTER}>
          Leeds
        </T>
        <T x={60} y={352} size={40} fill={CREAM} weight={600}>
          September 5
        </T>
      </>
    ),
  },
  bakers: {
    paper: SKY,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          Eleven new bakers
        </T>
        {Array.from({length: 11}, (_, i) => (
          <g key={i} transform={\`translate(\${116 + (i % 6) * 146} \${i < 6 ? 254 : 420})\`}>
            <circle r="56" fill={[RED, FOREST, BUTTER, PINK, CREAM][i % 5]} />
            <circle cy="8" r="27" fill={['#EBC3A3', '#8F5B3C', '#C68B63', '#5E3A26'][i % 4]} />
            <path d="M-30 -6 q-10 -38 14 -36 q16 -18 32 0 q24 -2 14 36 z" fill="#FFFFFF" />
          </g>
        ))}
      </>
    ),
  },
  shops: {
    paper: CREAM,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          Every shop in May
        </T>
        {[0.98, 0.86, 0.8, 0.71, 0.64, 0.52, 0.47, 0.33].map((share, i) => (
          <g key={share} transform={\`translate(56 \${172 + i * 41})\`}>
            <rect width="848" height="28" rx="8" fill={INK} opacity="0.08" />
            <rect width={848 * share} height="28" rx="8" fill={i === 0 ? RED : CRUST} />
          </g>
        ))}
      </>
    ),
  },
  flour: {
    paper: BUTTER,
    draw: (
      <>
        <T x={56} y={122} size={64}>
          What flour costs us
        </T>
        <path d="M56 420 L200 380 L340 400 L480 300 L620 330 L760 236 L904 250" stroke={INK} strokeWidth="12" fill="none" strokeLinejoin="round" />
        <path d="M56 470 H904" stroke={INK} strokeWidth="4" opacity="0.3" />
        <T x={904} y={206} size={36} anchor="end">
          Up 14%
        </T>
      </>
    ),
  },
  questions: {
    paper: PINK,
    draw: (
      <>
        <T x={56} y={270} size={118} fill={RED}>
          Ask us
        </T>
        <T x={56} y={380} size={118} fill={RED}>
          anything
        </T>
        <path d="M640 150 h200 a50 50 0 0 1 50 50 v110 a50 50 0 0 1 -50 50 h-110 l-60 60 v-60 h-30 a50 50 0 0 1 -50 -50 v-110 a50 50 0 0 1 50 -50 z" fill={RED} />
        {[676, 740, 804].map(x => (
          <circle key={x} cx={x} cy="256" r="18" fill={PINK} />
        ))}
      </>
    ),
  },
  blank: {
    paper: '#FFFFFF',
    draw: (
      <T x={56} y={122} size={64} fill="#A79C94">
        New slide
      </T>
    ),
  },
};

// ============= DECK =============

interface Slide {
  id: string;
  section: string;
  art: ArtId;
  title: string;
  /** How long it takes to say, in seconds. */
  length: number;
  isSkipped: boolean;
}

interface Section {
  id: string;
  name: string;
}

interface Deck {
  sections: Section[];
  slides: Slide[];
}

function slideOf(id: string, section: string, title: string, length: number, isSkipped = false): Slide {
  return {id, section, art: id as ArtId, title, length, isSkipped};
}

const DECK: Deck = {
  sections: [
    {id: 'open', name: 'Opening'},
    {id: 'bread', name: 'Bread'},
    {id: 'money', name: 'Money'},
    {id: 'end', name: 'The end'},
  ],
  slides: [
    slideOf('hello', 'open', 'Hello, June', 30),
    slideOf('today', 'open', 'Today', 40),
    slideOf('march', 'open', 'Since March', 120),
    slideOf('rye', 'bread', 'The rye is back', 90),
    slideOf('four', 'bread', 'Four new loaves', 150),
    slideOf('ovens', 'bread', 'Ovens use less gas', 75),
    slideOf('wait', 'bread', 'Five minutes, tops', 120),
    slideOf('may', 'money', '$2.4M in May', 60),
    slideOf('loaf', 'money', 'Where a $9 loaf goes', 135),
    slideOf('leeds', 'money', 'We open in Leeds', 90),
    slideOf('bakers', 'money', 'Eleven new bakers', 105),
    slideOf('shops', 'end', 'Every shop in May', 60, true),
    slideOf('flour', 'end', 'Flour prices', 80, true),
    slideOf('questions', 'end', 'Ask us anything', 600),
  ],
};

/** Slides are kept in section order, so a slide's place is its number. */
function inOrder(sections: Section[], slides: Slide[]): Slide[] {
  return sections.flatMap(section => slides.filter(slide => slide.section === section.id));
}

function clock(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

function plural(count: number, one: string): string {
  return \`\${count} \${one}\${count === 1 ? '' : 's'}\`;
}

function lengthOf(slides: Slide[]): number {
  return slides.reduce((sum, slide) => sum + (slide.isSkipped ? 0 : slide.length), 0);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 719px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#CF2E14, #FF8268)',
  '--color-text-accent': 'light-dark(#C02A12, #FF927B)',
  '--color-icon-accent': 'light-dark(#C02A12, #FF927B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B0A04)',
  '--color-accent-muted': 'light-dark(#FBE4DF, #42231D)',
  '--color-background-body': 'light-dark(#F1EFEC, #131110)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1A19)',
  '--color-border': 'light-dark(#E3DFDA, #37312F)',
  '--color-text-secondary': 'light-dark(#6A605B, #B3A9A4)',
} as CSSProperties;

const rise = stylex.keyframes({
  from: {transform: 'translate(-50%, 16px)', opacity: 0},
  to: {transform: 'translate(-50%, 0)', opacity: 1},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- header ----
  top: {backgroundColor: 'var(--color-background-surface)'},
  header: {display: 'flex', alignItems: 'center', gap: 6, height: 60, paddingInline: {default: 20, [PHONE]: 12}},
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 6},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  sub: {
    margin: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  zoom: {display: 'flex', alignItems: 'center', gap: 10, width: 190, marginInline: 12, color: 'var(--color-text-secondary)'},
  zoomTrack: {flexGrow: 1},

  // ---- the talk as a bar ----
  talk: {
    display: 'flex',
    gap: 10,
    paddingInline: {default: 20, [PHONE]: 12},
    paddingBlockEnd: 12,
  },
  talkPart: {minWidth: 0, flexBasis: 0},
  share: (seconds: number) => ({flexGrow: seconds}),
  talkBars: {display: 'flex', gap: 2, height: 16, borderRadius: 5, overflow: 'hidden'},
  talkBar: {
    minWidth: 3,
    height: '100%',
    flexBasis: 0,
    padding: 0,
    borderWidth: 0,
    cursor: 'pointer',
    boxShadow: 'inset 0 0 0 1px rgba(40, 20, 10, 0.14)',
    opacity: {default: 1, ':hover': {default: 1, [HOVER]: 0.8}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  talkBarOn: {boxShadow: 'inset 0 0 0 3px var(--color-accent)'},
  paint: (color: string) => ({backgroundColor: color}),
  talkName: {
    display: {default: 'block', [PHONE]: 'none'},
    marginBlockStart: 4,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- table ----
  table: {
    position: 'relative',
    boxSizing: 'border-box',
    minHeight: '100%',
    paddingInline: {default: 20, [PHONE]: 12},
    paddingBlockStart: 12,
    paddingBlockEnd: 120,
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  section: {marginBlockEnd: 18, borderRadius: 'var(--radius-container)'},
  sectionOn: {boxShadow: '0 0 0 2px var(--color-accent)'},
  sectionTop: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 4,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 40,
    backgroundColor: 'var(--color-background-body)',
  },
  fold: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginInlineStart: -6,
    padding: 0,
    borderWidth: 0,
    borderRadius: 14,
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chevron: {
    display: 'grid',
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  chevronShut: {transform: 'rotate(-90deg)'},
  nameWrap: {display: 'inline-grid', fontSize: 17, lineHeight: '26px', fontWeight: 650},
  nameGhost: {gridArea: '1 / 1', visibility: 'hidden', whiteSpace: 'pre', paddingInline: 6, minWidth: 40},
  name: {
    gridArea: '1 / 1',
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    paddingInline: 6,
    paddingBlock: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 'inherit',
    lineHeight: 'inherit',
    outline: {default: 'none', ':focus': '2px solid var(--color-accent)'},
  },
  sectionEnd: {marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 2},
  grid: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    paddingBlockStart: 8,
    display: 'grid',
    columnGap: {default: 20, [PHONE]: 12},
    rowGap: 14,
  },
  columns: (size: number) => ({gridTemplateColumns: \`repeat(auto-fill, minmax(min(100%, \${size}px), 1fr))\`}),
  columnsPhone: (count: number) => ({gridTemplateColumns: \`repeat(\${count}, minmax(0, 1fr))\`}),
  folded: {display: 'flex', gap: 6, paddingInlineStart: 26, paddingBlockEnd: 6},
  foldedOne: {width: 64, aspectRatio: '16 / 9', borderRadius: 4, overflow: 'hidden', boxShadow: '0 0 0 1px var(--color-border)'},
  hollow: {
    display: 'grid',
    placeItems: 'center',
    height: 96,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    fontSize: 15,
  },

  // ---- tile ----
  tile: {
    position: 'relative',
    minWidth: 0,
    transitionProperty: 'opacity',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
  },
  tileLifted: {opacity: 0.3},
  open: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    outline: 'none',
  },
  shot: {
    position: 'relative',
    display: 'block',
    aspectRatio: '16 / 9',
    borderRadius: 8,
    overflow: 'hidden',
    boxShadow: {
      default: '0 1px 2px rgba(50, 25, 10, 0.12), 0 4px 14px rgba(50, 25, 10, 0.08)',
      ':hover': {
        default: '0 1px 2px rgba(50, 25, 10, 0.12), 0 4px 14px rgba(50, 25, 10, 0.08)',
        [HOVER]: '0 2px 4px rgba(50, 25, 10, 0.14), 0 10px 26px rgba(50, 25, 10, 0.18)',
      },
    },
  },
  shotOn: {boxShadow: '0 0 0 3px var(--color-background-body), 0 0 0 6px var(--color-accent)'},
  block: {display: 'block', height: '100%'},
  shotSkipped: {opacity: 0.38, filter: 'grayscale(0.7)'},
  foot: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    height: 24,
    marginBlockStart: 9,
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  no: {
    minWidth: 20,
    paddingInline: 4,
    boxSizing: 'border-box',
    borderRadius: 6,
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
  },
  noOn: {color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', fontWeight: 700},
  title: {flexGrow: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  faded: {color: 'var(--color-text-secondary)'},
  struck: {textDecoration: 'line-through'},
  time: {color: 'var(--color-text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4},
  caret: {
    position: 'absolute',
    insetBlockStart: -2,
    insetBlockEnd: 32,
    width: 4,
    borderRadius: 2,
    backgroundColor: 'var(--color-accent)',
    zIndex: 3,
  },
  caretBefore: {insetInlineStart: {default: -12, [PHONE]: -8}},
  caretAfter: {insetInlineEnd: {default: -12, [PHONE]: -8}},

  // ---- drag and marquee ----
  ghost: {position: 'fixed', insetInlineStart: 0, insetBlockStart: 0, zIndex: 60, width: 190, pointerEvents: 'none'},
  ghostAt: (x: number, y: number) => ({transform: \`translate(\${x - 95}px, \${y - 40}px) rotate(-2deg)\`}),
  ghostShot: {aspectRatio: '16 / 9', borderRadius: 8, overflow: 'hidden', boxShadow: '0 18px 44px rgba(40, 15, 5, 0.38)'},
  ghostUnder: {
    position: 'absolute',
    inset: 0,
    borderRadius: 8,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border), 0 8px 22px rgba(40, 15, 5, 0.2)',
    transform: 'rotate(5deg)',
    zIndex: -1,
  },
  ghostCount: {
    position: 'absolute',
    insetInlineEnd: -10,
    insetBlockStart: -10,
    minWidth: 26,
    height: 26,
    boxSizing: 'border-box',
    paddingInline: 7,
    borderRadius: 13,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: '26px',
    fontWeight: 700,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  lasso: {
    position: 'fixed',
    zIndex: 40,
    borderRadius: 4,
    pointerEvents: 'none',
    boxShadow: 'inset 0 0 0 1.5px var(--color-accent)',
    '::before': {content: '""', position: 'absolute', inset: 0, backgroundColor: 'var(--color-accent)', opacity: 0.12},
  },
  lassoAt: (x: number, y: number, w: number, h: number) => ({insetInlineStart: x, insetBlockStart: y, width: w, height: h}),

  // ---- selection bar ----
  bar: {
    position: 'fixed',
    insetBlockEnd: {default: 22, [PHONE]: 12},
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    zIndex: 30,
    display: 'flex',
    alignItems: 'center',
    gap: {default: 2, [PHONE]: 0},
    maxWidth: 'calc(100vw - 16px)',
    boxSizing: 'border-box',
    padding: 6,
    borderRadius: 24,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-high)',
    whiteSpace: 'nowrap',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '180ms',
    animationTimingFunction: 'ease-out',
  },
  barText: {
    paddingInlineStart: 12,
    paddingInlineEnd: {default: 10, [PHONE]: 4},
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- present ----
  show: {
    position: 'fixed',
    inset: 0,
    zIndex: 70,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: '#000000',
    color: '#FFFFFF',
    colorScheme: 'dark',
    outline: 'none',
  },
  showSlide: {width: 'min(100vw, calc(100dvh * 16 / 9))', aspectRatio: '16 / 9', cursor: 'pointer'},
  showBar: {
    position: 'absolute',
    insetBlockEnd: 16,
    insetInlineEnd: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    paddingInlineStart: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(24, 20, 18, 0.88)',
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill={RED} />
      <rect x="5" y="7" width="8" height="6" rx="1.5" fill={CREAM} />
      <rect x="15" y="7" width="8" height="6" rx="1.5" fill={BUTTER} />
      <rect x="5" y="15" width="8" height="6" rx="1.5" fill={PINK} />
      <rect x="15" y="15" width="8" height="6" rx="1.5" fill={CREAM} />
    </svg>
  );
}

function Art({slide}: {slide: Slide}) {
  const {paper, draw} = ART[slide.art];
  return (
    <svg viewBox="0 0 960 540" role="img" aria-label={slide.title} {...stylex.props(s.art)}>
      <rect width="960" height="540" fill={paper} />
      {draw}
    </svg>
  );
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, [role="slider"], [role="menu"]') !== null;
}

interface Drop {
  section: string;
  /** The slide it lands beside, or none when the section is empty. */
  id: string | null;
  side: 'before' | 'after';
}

/** The nearest place to a point where slides can be dropped. */
function findDrop(root: HTMLElement, x: number, y: number): Drop | null {
  let best: Drop | null = null;
  let least = Infinity;
  for (const section of root.querySelectorAll<HTMLElement>('[data-section]')) {
    const id = section.dataset.section ?? '';
    const tiles = section.querySelectorAll<HTMLElement>('[data-tile]');
    if (tiles.length === 0) {
      const rect = section.getBoundingClientRect();
      const far = Math.max(0, rect.top - y, y - rect.bottom);
      if (far < least) {
        least = far;
        best = {section: id, id: null, side: 'after'};
      }
    }
    for (const tile of tiles) {
      const rect = tile.getBoundingClientRect();
      const far = Math.hypot(x - (rect.left + rect.width / 2), (y - (rect.top + rect.height / 2)) * 1.6);
      if (far < least) {
        least = far;
        best = {section: id, id: tile.dataset.tile ?? null, side: x < rect.left + rect.width / 2 ? 'before' : 'after'};
      }
    }
  }
  return best;
}

// ============= PAGE =============

export default function SlideSorter() {
  const [deck, setDeck] = useState(DECK);
  const [past, setPast] = useState<Deck[]>([]);
  const [picked, setPicked] = useState<string[]>(['four', 'ovens']);
  const [anchor, setAnchor] = useState('ovens');
  const [shut, setShut] = useState<string[]>([]);
  const [size, setSize] = useState(290);
  const [columns, setColumns] = useState('2');
  const [drag, setDrag] = useState<{x: number; y: number; drop: Drop | null} | null>(null);
  const [lasso, setLasso] = useState<{x: number; y: number; w: number; h: number} | null>(null);
  const [showing, setShowing] = useState<string | null>(null);
  const isPhone = useMediaQuery('(max-width: 719px)');
  const tableRef = useRef<HTMLDivElement>(null);
  const press = useRef<{x: number; y: number; id: string | null; isDragging: boolean} | null>(null);
  const made = useRef(0);
  const lastKey = useRef('');

  const slides = inOrder(deck.sections, deck.slides);
  const chosen = slides.filter(slide => picked.includes(slide.id));
  const spoken = slides.filter(slide => !slide.isSkipped);
  const skipped = slides.length - spoken.length;
  const areSkipped = chosen.length > 0 && chosen.every(slide => slide.isSkipped);

  function edit(next: Deck, key = '') {
    if (!key || key !== lastKey.current) setPast(all => [...all, deck]);
    lastKey.current = key;
    setDeck(next);
  }

  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    setDeck(last);
    setPicked(ids => ids.filter(id => last.slides.some(slide => slide.id === id)));
    lastKey.current = '';
  }

  function pick(id: string, event?: {shiftKey: boolean; metaKey: boolean; ctrlKey: boolean}) {
    if (event?.shiftKey) {
      const from = slides.findIndex(slide => slide.id === anchor);
      const to = slides.findIndex(slide => slide.id === id);
      const [low, high] = [Math.min(from, to), Math.max(from, to)];
      setPicked(slides.slice(Math.max(0, low), high + 1).map(slide => slide.id));
      return;
    }
    setAnchor(id);
    if (event?.metaKey || event?.ctrlKey) {
      setPicked(all => (all.includes(id) ? all.filter(one => one !== id) : [...all, id]));
    } else {
      setPicked([id]);
    }
  }

  function toggleSkip(ids: string[], isSkipped: boolean) {
    edit({...deck, slides: slides.map(slide => (ids.includes(slide.id) ? {...slide, isSkipped} : slide))});
  }

  function remove() {
    if (chosen.length === 0) return;
    edit({...deck, slides: slides.filter(slide => !picked.includes(slide.id))});
    setPicked([]);
  }

  function duplicate() {
    if (chosen.length === 0) return;
    const copies: string[] = [];
    const next = slides.flatMap(slide => {
      if (!picked.includes(slide.id)) return [slide];
      made.current += 1;
      const id = \`copy\${made.current}\`;
      copies.push(id);
      return [slide, {...slide, id}];
    });
    edit({...deck, slides: next});
    setPicked(copies);
  }

  function addSlide(section: string) {
    made.current += 1;
    const id = \`new\${made.current}\`;
    edit({
      ...deck,
      slides: [...slides, {id, section, art: 'blank', title: 'New slide', length: 60, isSkipped: false}],
    });
    setShut(all => all.filter(one => one !== section));
    setPicked([id]);
    setAnchor(id);
  }

  function addSection() {
    made.current += 1;
    const id = \`section\${made.current}\`;
    edit({...deck, sections: [...deck.sections, {id, name: 'New section'}]});
  }

  function dropAt(ids: string[], drop: Drop) {
    const block = slides.filter(slide => ids.includes(slide.id)).map(slide => ({...slide, section: drop.section}));
    const rest = slides.filter(slide => !ids.includes(slide.id));
    // Landing beside a slide that is itself moving means its nearest neighbor.
    let beside = drop.id;
    let side = drop.side;
    if (beside && ids.includes(beside)) {
      const from = slides.findIndex(slide => slide.id === beside);
      const before = slides.slice(0, from).reverse().find(slide => !ids.includes(slide.id) && slide.section === drop.section);
      const after = slides.slice(from).find(slide => !ids.includes(slide.id) && slide.section === drop.section);
      beside = before?.id ?? after?.id ?? null;
      side = before ? 'after' : 'before';
    }
    const at = beside ? rest.findIndex(slide => slide.id === beside) + (side === 'after' ? 1 : 0) : rest.length;
    const next = inOrder(deck.sections, [...rest.slice(0, at), ...block, ...rest.slice(at)]);
    const isSame = next.every((slide, i) => slide.id === slides[i].id && slide.section === slides[i].section);
    if (!isSame) edit({...deck, slides: next});
  }

  /** One step along the deck, stepping into the next section at the edges. */
  function nudge(by: 1 | -1) {
    if (chosen.length === 0) return;
    const edge = by === 1 ? chosen[chosen.length - 1] : chosen[0];
    const near = slides[slides.findIndex(slide => slide.id === edge.id) + by];
    if (near && near.section === edge.section) {
      dropAt(picked, {section: edge.section, id: near.id, side: by === 1 ? 'after' : 'before'});
      return;
    }
    const section = deck.sections[deck.sections.findIndex(one => one.id === edge.section) + by];
    if (!section) return;
    const inside = slides.filter(slide => slide.section === section.id && !picked.includes(slide.id));
    const beside = by === 1 ? inside[0] : inside[inside.length - 1];
    dropAt(picked, {section: section.id, id: beside?.id ?? null, side: by === 1 ? 'before' : 'after'});
  }

  function focusTile(id: string) {
    setPicked([id]);
    setAnchor(id);
    const tile = tableRef.current?.querySelector<HTMLElement>(\`[data-tile="\${id}"] button\`);
    tile?.focus();
    tile?.scrollIntoView({block: 'nearest'});
  }

  function step(key: string) {
    const from = slides.findIndex(slide => slide.id === anchor);
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const next = slides[from + (key === 'ArrowRight' ? 1 : -1)];
      if (next) focusTile(next.id);
      return;
    }
    const here = tableRef.current?.querySelector(\`[data-tile="\${anchor}"]\`)?.getBoundingClientRect();
    if (!here) return;
    const isDown = key === 'ArrowDown';
    let best: {id: string; far: number} | null = null;
    for (const tile of tableRef.current?.querySelectorAll<HTMLElement>('[data-tile]') ?? []) {
      const rect = tile.getBoundingClientRect();
      const dy = isDown ? rect.top - here.top : here.top - rect.top;
      if (dy < 20) continue;
      const far = dy * 4 + Math.abs(rect.left - here.left);
      if (!best || far < best.far) best = {id: tile.dataset.tile ?? '', far};
    }
    if (best) focusTile(best.id);
  }

  function present(from?: string) {
    const start = spoken.find(slide => slide.id === from) ?? spoken[0];
    if (start) setShowing(start.id);
  }

  function showStep(by: 1 | -1) {
    const next = spoken[spoken.findIndex(slide => slide.id === showing) + by];
    if (next) setShowing(next.id);
    else if (by === 1) setShowing(null);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key;
      const isMod = event.metaKey || event.ctrlKey;
      if (showing) {
        if (key === 'Escape') setShowing(null);
        else if (key === 'ArrowRight' || key === ' ') showStep(1);
        else if (key === 'ArrowLeft') showStep(-1);
        else return;
        event.preventDefault();
        return;
      }
      if (isTyping(event.target)) return;
      if (isMod && key.toLowerCase() === 'z') undo();
      else if (isMod && key.toLowerCase() === 'a') setPicked(slides.map(slide => slide.id));
      else if (isMod && key.toLowerCase() === 'd') duplicate();
      else if (isMod) return;
      else if (event.altKey && key === 'ArrowRight') nudge(1);
      else if (event.altKey && key === 'ArrowLeft') nudge(-1);
      else if (key.startsWith('Arrow')) step(key);
      else if (key === 'Delete' || key === 'Backspace') remove();
      else if (key === 'Escape') setPicked([]);
      else if (key.toLowerCase() === 's' && chosen.length > 0) toggleSkip(picked, !areSkipped);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function onDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.pointerType === 'touch' || !(event.target instanceof HTMLElement || event.target instanceof SVGElement)) return;
    const id = event.target.closest<HTMLElement>('[data-tile]')?.dataset.tile ?? null;
    if (!id && event.target.closest('button, input')) return;
    press.current = {x: event.clientX, y: event.clientY, id, isDragging: false};
  }

  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = press.current;
    const root = tableRef.current;
    if (!start || !root) return;
    if (!start.isDragging) {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
      start.isDragging = true;
      root.setPointerCapture(event.pointerId);
      if (start.id && !picked.includes(start.id)) pick(start.id);
    }
    if (start.id) {
      setDrag({x: event.clientX, y: event.clientY, drop: findDrop(root, event.clientX, event.clientY)});
      return;
    }
    const box = {
      x: Math.min(start.x, event.clientX),
      y: Math.min(start.y, event.clientY),
      w: Math.abs(event.clientX - start.x),
      h: Math.abs(event.clientY - start.y),
    };
    setLasso(box);
    setPicked(
      [...root.querySelectorAll<HTMLElement>('[data-tile]')]
        .filter(tile => {
          const rect = tile.getBoundingClientRect();
          return rect.left < box.x + box.w && rect.right > box.x && rect.top < box.y + box.h && rect.bottom > box.y;
        })
        .map(tile => tile.dataset.tile ?? ''),
    );
  }

  function onUp() {
    const start = press.current;
    press.current = null;
    if (drag?.drop) dropAt(picked, drag.drop);
    else if (start && !start.id && !start.isDragging) setPicked([]);
    setDrag(null);
    setLasso(null);
  }

  function onCancel() {
    press.current = null;
    setDrag(null);
    setLasso(null);
  }

  /** A drag ends with a click on some browsers; that click is not a choice. */
  function onTileClick(event: ReactMouseEvent, id: string) {
    if (event.detail > 1) {
      present(id);
      return;
    }
    pick(id, event);
  }

  /** Small slides give their whole caption to the title. */
  const isSmall = isPhone ? columns === '2' : size < 210;
  const shown = slides.find(slide => slide.id === showing);

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.top)}>
              <div {...stylex.props(s.header)}>
                <Mark />
                <div {...stylex.props(s.titles)}>
                  <h1 {...stylex.props(s.h1)}>June all-hands</h1>
                  <p aria-live="polite" {...stylex.props(s.sub)}>
                    {isPhone
                      ? \`\${plural(spoken.length, 'slide')}, \${Math.round(lengthOf(slides) / 60)} min\`
                      : \`\${plural(spoken.length, 'slide')}, \${Math.round(lengthOf(slides) / 60)} minutes\${skipped > 0 ? \`, \${skipped} skipped\` : ''}\`}
                  </p>
                </div>
                <IconButton
                  label="Undo"
                  tooltip="Undo"
                  variant="ghost"
                  isDisabled={past.length === 0}
                  icon={<Icon icon={Undo2Icon} size="sm" />}
                  onClick={undo}
                />
                {isPhone ? (
                  <SegmentedControl label="Slides in a row" value={columns} onChange={setColumns}>
                    <SegmentedControlItem value="1" label="One" isLabelHidden icon={<Icon icon={SquareIcon} size="sm" />} />
                    <SegmentedControlItem value="2" label="Two" isLabelHidden icon={<Icon icon={Grid2x2Icon} size="sm" />} />
                  </SegmentedControl>
                ) : (
                  <span {...stylex.props(s.zoom)}>
                    <Icon icon={Grid3x3Icon} size="sm" color="inherit" />
                    <span {...stylex.props(s.zoomTrack)}>
                      <Slider
                        label="Slide size"
                        isLabelHidden
                        min={130}
                        max={450}
                        step={20}
                        value={size}
                        valueDisplay="none"
                        onChange={(value: number) => setSize(value)}
                      />
                    </span>
                    <Icon icon={SquareIcon} size="sm" color="inherit" />
                  </span>
                )}
                <Button
                  label="Present"
                  variant="primary"
                  isIconOnly={isPhone}
                  isDisabled={spoken.length === 0}
                  icon={<Icon icon={PlayIcon} size="sm" color="inherit" />}
                  onClick={() => present(chosen.length === 1 ? chosen[0].id : undefined)}
                />
              </div>
              <div role="group" aria-label="The talk, by length" {...stylex.props(s.talk)}>
                {deck.sections.map(section => {
                  const inside = spoken.filter(slide => slide.section === section.id);
                  if (inside.length === 0) return null;
                  return (
                    <div key={section.id} {...stylex.props(s.talkPart, s.share(lengthOf(inside)))}>
                      <div {...stylex.props(s.talkBars)}>
                        {inside.map(slide => (
                          <button
                            key={slide.id}
                            type="button"
                            title={\`\${slide.title}, \${clock(slide.length)}\`}
                            aria-label={\`\${slide.title}, \${clock(slide.length)}\`}
                            {...stylex.props(
                              s.talkBar,
                              s.share(slide.length),
                              s.paint(ART[slide.art].paper),
                              picked.includes(slide.id) && s.talkBarOn,
                            )}
                            onClick={() => focusTile(slide.id)}
                          />
                        ))}
                      </div>
                      <span {...stylex.props(s.talkName)}>
                        {section.name} {clock(lengthOf(inside))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Slides">
            <div
              ref={tableRef}
              {...stylex.props(s.table)}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}>
              {deck.sections.map(section => {
                const inside = slides.filter(slide => slide.section === section.id);
                const isShut = shut.includes(section.id);
                const isTarget = drag?.drop?.section === section.id && drag.drop.id === null;
                const areAllSkipped = inside.length > 0 && inside.every(slide => slide.isSkipped);
                return (
                  <section
                    key={section.id}
                    data-section={section.id}
                    aria-label={section.name}
                    {...stylex.props(s.section, isTarget && s.sectionOn)}>
                    <div {...stylex.props(s.sectionTop)}>
                      <button
                        type="button"
                        aria-expanded={!isShut}
                        aria-label={\`\${isShut ? 'Open' : 'Close'} \${section.name}\`}
                        {...stylex.props(s.fold)}
                        onClick={() =>
                          setShut(all => (isShut ? all.filter(id => id !== section.id) : [...all, section.id]))
                        }>
                        <span {...stylex.props(s.chevron, isShut && s.chevronShut)}>
                          <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
                        </span>
                      </button>
                      <span {...stylex.props(s.nameWrap)}>
                        <span aria-hidden="true" {...stylex.props(s.nameGhost)}>
                          {section.name}
                        </span>
                        <input
                          aria-label="Section name"
                          size={1}
                          value={section.name}
                          onChange={event =>
                            edit(
                              {
                                ...deck,
                                sections: deck.sections.map(one =>
                                  one.id === section.id ? {...one, name: event.target.value} : one,
                                ),
                              },
                              \`name-\${section.id}\`,
                            )
                          }
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
                          }}
                          {...stylex.props(s.name)}
                        />
                      </span>
                      <span {...stylex.props(s.sub)}>{plural(inside.length, 'slide')}</span>
                      <span {...stylex.props(s.sectionEnd)}>
                        <IconButton
                          label={\`Add a slide to \${section.name}\`}
                          tooltip="Add a slide"
                          variant="ghost"
                          icon={<Icon icon={PlusIcon} size="sm" />}
                          onClick={() => addSlide(section.id)}
                        />
                        <MoreMenu
                          label={\`\${section.name} actions\`}
                          items={[
                            {
                              label: 'Select all',
                              isDisabled: inside.length === 0,
                              onClick: () => setPicked(inside.map(slide => slide.id)),
                            },
                            {
                              label: areAllSkipped ? 'Put all back' : 'Skip all',
                              isDisabled: inside.length === 0,
                              onClick: () => toggleSkip(inside.map(slide => slide.id), !areAllSkipped),
                            },
                            {type: 'divider'},
                            {
                              label: 'Delete section',
                              isDisabled: deck.sections.length === 1,
                              onClick: () => {
                                edit({
                                  sections: deck.sections.filter(one => one.id !== section.id),
                                  slides: slides.filter(slide => slide.section !== section.id),
                                });
                                setPicked([]);
                              },
                            },
                          ]}
                        />
                      </span>
                    </div>
                    {isShut ? (
                      <div aria-hidden="true" {...stylex.props(s.folded)}>
                        {inside.slice(0, isPhone ? 4 : 12).map(slide => (
                          <span key={slide.id} {...stylex.props(s.foldedOne, slide.isSkipped && s.shotSkipped)}>
                            <Art slide={slide} />
                          </span>
                        ))}
                      </div>
                    ) : inside.length === 0 ? (
                      <div {...stylex.props(s.hollow)}>Drag slides here</div>
                    ) : (
                      <ul
                        {...stylex.props(
                          s.grid,
                          !isPhone && s.columns(size),
                          isPhone && s.columnsPhone(Number(columns)),
                        )}>
                        {inside.map(slide => {
                          const isOn = picked.includes(slide.id);
                          const no = slides.indexOf(slide) + 1;
                          const isBeside = drag?.drop?.id === slide.id;
                          const isBefore = isBeside && drag?.drop?.side === 'before';
                          return (
                            <li
                              key={slide.id}
                              data-tile={slide.id}
                              {...stylex.props(s.tile, drag !== null && isOn && s.tileLifted)}>
                              <button
                                type="button"
                                aria-pressed={isOn}
                                aria-label={\`Slide \${no}, \${slide.title}\${slide.isSkipped ? ', skipped' : ''}\`}
                                {...stylex.props(s.open)}
                                onClick={event => onTileClick(event, slide.id)}>
                                <span {...stylex.props(s.shot, isOn && s.shotOn)}>
                                  <span {...stylex.props(s.block, slide.isSkipped && s.shotSkipped)}>
                                    <Art slide={slide} />
                                  </span>
                                </span>
                                <span {...stylex.props(s.foot)}>
                                  <span {...stylex.props(s.no, isOn && s.noOn, slide.isSkipped && s.struck)}>{no}</span>
                                  <span {...stylex.props(s.title, slide.isSkipped && s.faded)}>{slide.title}</span>
                                  <span {...stylex.props(s.time)}>
                                    {isSmall && !slide.isSkipped ? null : slide.isSkipped ? (
                                      <Icon icon={EyeOffIcon} size="sm" color="inherit" label="Skipped" />
                                    ) : (
                                      clock(slide.length)
                                    )}
                                  </span>
                                </span>
                              </button>
                              {isBeside && (
                                <span {...stylex.props(s.caret, isBefore ? s.caretBefore : s.caretAfter)} />
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
              <Button
                label="Add section"
                variant="ghost"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={addSection}
              />
            </div>
          </LayoutContent>
        }
      />
      {chosen.length > 0 && !drag && !lasso && (
        <div role="toolbar" aria-label="Selected slides" {...stylex.props(s.bar)}>
          <span {...stylex.props(s.barText)}>
            {isPhone ? chosen.length : plural(chosen.length, 'slide')}
            {!isPhone && lengthOf(chosen) > 0 && \`, \${clock(lengthOf(chosen))}\`}
          </span>
          {[
            {label: 'Earlier', icon: ArrowLeftIcon, act: () => nudge(-1), isOff: chosen[0].id === slides[0].id && chosen[0].section === deck.sections[0].id},
            {label: 'Later', icon: ArrowRightIcon, act: () => nudge(1), isOff: false},
            {
              label: areSkipped ? 'Put back' : 'Skip',
              icon: areSkipped ? EyeIcon : EyeOffIcon,
              act: () => toggleSkip(picked, !areSkipped),
              isOff: false,
            },
            {label: 'Duplicate', icon: CopyIcon, act: duplicate, isOff: false},
            {label: 'Delete', icon: Trash2Icon, act: remove, isOff: false},
          ].map(item => (
            <Button
              key={item.label}
              label={item.label}
              variant="ghost"
              size="lg"
              isIconOnly={isPhone}
              isDisabled={item.isOff}
              icon={<Icon icon={item.icon} size="sm" />}
              onClick={item.act}
            />
          ))}
          <IconButton
            label="Clear selection"
            variant="ghost"
            size="lg"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={() => setPicked([])}
          />
        </div>
      )}
      {drag && chosen.length > 0 && (
        <div aria-hidden="true" {...stylex.props(s.ghost, s.ghostAt(drag.x, drag.y))}>
          {chosen.length > 1 && <span {...stylex.props(s.ghostUnder)} />}
          <div {...stylex.props(s.ghostShot)}>
            <Art slide={chosen[0]} />
          </div>
          {chosen.length > 1 && <span {...stylex.props(s.ghostCount)}>{chosen.length}</span>}
        </div>
      )}
      {lasso && <div {...stylex.props(s.lasso, s.lassoAt(lasso.x, lasso.y, lasso.w, lasso.h))} />}
      {shown && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Presenting"
          tabIndex={-1}
          ref={node => node?.focus()}
          {...stylex.props(s.show)}>
          <div {...stylex.props(s.showSlide)} onClick={() => showStep(1)}>
            <Art slide={shown} />
          </div>
          <div {...stylex.props(s.showBar)}>
            {spoken.indexOf(shown) + 1} of {spoken.length}
            <IconButton
              label="Previous slide"
              variant="ghost"
              isDisabled={spoken[0].id === shown.id}
              icon={<Icon icon={ChevronLeftIcon} size="sm" />}
              onClick={() => showStep(-1)}
            />
            <IconButton
              label="Next slide"
              variant="ghost"
              icon={<Icon icon={ChevronRightIcon} size="sm" />}
              onClick={() => showStep(1)}
            />
            <IconButton
              label="Stop presenting"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setShowing(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};