var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Deck Review: one deck, the people reading it, and what they said about it,
 * pinned to the exact spot they meant.
 *
 * Frame: LayoutHeader (mark, deck, who has approved, approve) | LayoutPanel
 * start 188 (every slide, with its open comments) | LayoutContent: the slide
 * with its pins, and the author's note under it | LayoutPanel end 376: every
 * thread in the deck, in slide order.
 *
 * A pin and its thread are one thing. Choosing either opens both and outlines
 * the part of the slide it is about. Resolving a thread turns its pin into a
 * tick, and the counts on the slide, the filter, and the header follow. Press C
 * and click the slide to start a thread of your own.
 *
 * Responsive contract:
 * - >=1080px: slides, stage, and threads side by side.
 * - <1080px: slides become a strip above the stage and threads run below it,
 *   all in one scroll.
 *
 * Color: chrome is tokens with one evergreen accent. Slides keep the deck's own
 * colors in both schemes, because that is what the audience will see.
 *
 * Fixture policy: one deck in June 2026. No clocks, randomness, or network
 * images.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  MessageCirclePlusIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'priya' | 'maya' | 'jordan' | 'sam' | 'you';

const PEOPLE: Record<PersonId, {name: string; first: string; initials: string; color: string}> = {
  priya: {name: 'Priya Nair', first: 'Priya', initials: 'PN', color: '#1F6F5B'},
  maya: {name: 'Maya Chen', first: 'Maya', initials: 'MC', color: '#B4431C'},
  jordan: {name: 'Jordan Ellis', first: 'Jordan', initials: 'JE', color: '#2C5AA8'},
  sam: {name: 'Sam Okafor', first: 'Sam', initials: 'SO', color: '#7A4A12'},
  you: {name: 'You', first: 'You', initials: 'You', color: '#8A2E5C'},
};

const REVIEWERS: PersonId[] = ['maya', 'jordan', 'sam', 'you'];

interface Note {
  by: PersonId;
  at: string;
  text: string;
}

/** x, y, w, h are in slide units: every slide is 960 by 540. */
interface Thread {
  id: string;
  slide: number;
  x: number;
  y: number;
  about?: {x: number; y: number; w: number; h: number};
  isResolved: boolean;
  notes: Note[];
}

const THREADS: Thread[] = [
  {
    id: 't1',
    slide: 1,
    x: 654,
    y: 300,
    about: {x: 540, y: 294, w: 114, h: 40},
    isResolved: true,
    notes: [
      {by: 'jordan', at: 'Mon 10:20 AM', text: 'Pro has had 12 seats since May. This still says 10.'},
      {by: 'priya', at: 'Mon 11:02 AM', text: 'Fixed.'},
    ],
  },
  {
    id: 't2',
    slide: 2,
    x: 520,
    y: 200,
    about: {x: 362, y: 196, w: 158, h: 62},
    isResolved: false,
    notes: [
      {
        by: 'sam',
        at: 'Mon 2:36 PM',
        text: '$49 is a 26% jump for people already on Pro. @Jordan do we know how many would leave?',
      },
      {
        by: 'jordan',
        at: 'Mon 3:10 PM',
        text: 'Under 2% in the May test. I can put that number on the revenue slide.',
      },
    ],
  },
  {
    id: 't3',
    slide: 2,
    x: 424,
    y: 482,
    about: {x: 46, y: 472, w: 378, h: 34},
    isResolved: false,
    notes: [
      {
        by: 'maya',
        at: 'Tue 9:12 AM',
        text: '@Priya say which accounts keep the old price. “Existing” could mean everyone.',
      },
    ],
  },
  {
    id: 't4',
    slide: 3,
    x: 772,
    y: 342,
    about: {x: 566, y: 336, w: 206, h: 54},
    isResolved: false,
    notes: [
      {
        by: 'sam',
        at: 'Tue 9:30 AM',
        text: 'Annual moves in September, the same month as the new help center. Support cannot do both.',
      },
      {by: 'maya', at: 'Tue 9:41 AM', text: 'October works for me. It costs us about $300k this year.'},
    ],
  },
  {
    id: 't5',
    slide: 4,
    x: 880,
    y: 158,
    about: {x: 672, y: 130, w: 208, h: 68},
    isResolved: false,
    notes: [
      {
        by: 'jordan',
        at: 'Tue 10:04 AM',
        text: 'This line starts from the Q1 forecast. The June one is $1.1M lower at the end of the year.',
      },
    ],
  },
  {
    id: 't6',
    slide: 4,
    x: 640,
    y: 86,
    isResolved: true,
    notes: [
      {by: 'maya', at: 'Mon 4:25 PM', text: 'Lead with the number, not “Revenue impact”.'},
      {by: 'priya', at: 'Mon 5:40 PM', text: 'Done, the title is the number now.'},
    ],
  },
  {
    id: 't7',
    slide: 5,
    x: 700,
    y: 204,
    about: {x: 44, y: 116, w: 668, h: 172},
    isResolved: false,
    notes: [
      {
        by: 'maya',
        at: 'Tue 11:15 AM',
        text: '@Priya what happens if the council meets after July 10? Add a second date.',
      },
    ],
  },
];

// ============= THE DECK =============

const EVERGREEN = '#0F3D33';
const CREAM = '#F7F1E3';
const CORAL = '#EF6A3A';
const INK = '#1B2A25';
const FADED = '#5F6F68';
const LEAF = '#8FC7A8';
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';
const SANS = 'Figtree, "Helvetica Neue", Arial, sans-serif';

function T({
  x,
  y,
  size,
  children,
  fill = INK,
  weight = 400,
  serif = false,
  anchor = 'start',
}: {
  x: number;
  y: number;
  size: number;
  children: ReactNode;
  fill?: string;
  weight?: number;
  serif?: boolean;
  anchor?: 'start' | 'middle' | 'end';
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      fontWeight={weight}
      fontFamily={serif ? SERIF : SANS}
      letterSpacing={serif && size > 40 ? -size * 0.02 : 0}
      textAnchor={anchor}>
      {children}
    </text>
  );
}

function CoverSlide() {
  return (
    <>
      <rect width="960" height="540" fill={EVERGREEN} />
      <g transform="translate(748 270)">
        <circle r="228" fill="#174C40" />
        <circle r="164" fill="#1F5F50" />
        <circle r="100" fill={LEAF} />
        <circle r="40" fill={CORAL} />
      </g>
      <T x={64} y={252} size={84} fill={CREAM} serif>
        Pricing
      </T>
      <T x={64} y={338} size={84} fill={CREAM} serif>
        refresh
      </T>
      <T x={66} y={388} size={22} fill={LEAF}>
        What we charge, and why it should change
      </T>
      <T x={66} y={480} size={16} fill={CREAM}>
        Priya Nair, June 2026
      </T>
    </>
  );
}

function TodaySlide() {
  const rows = [
    {plan: 'Starter', price: '$0', seats: '3 seats', share: 0.71},
    {plan: 'Pro', price: '$39', seats: '12 seats', share: 0.24},
    {plan: 'Team', price: '$99', seats: '50 seats', share: 0.05},
  ];
  return (
    <>
      <rect width="960" height="540" fill={CREAM} />
      <T x={56} y={96} size={42} serif>
        Most customers pay us nothing
      </T>
      {rows.map((row, i) => (
        <g key={row.plan} transform={\`translate(0 \${148 + i * 108})\`}>
          <line x1="56" x2="904" y1="0" y2="0" stroke={INK} strokeOpacity="0.18" />
          <T x={56} y={66} size={26} weight={600}>
            {row.plan}
          </T>
          <T x={256} y={70} size={42} serif>
            {row.price}
          </T>
          <T x={552} y={64} size={20} fill={FADED} anchor="start">
            {row.seats}
          </T>
          <rect x="700" y="46" width="140" height="18" rx="9" fill={INK} fillOpacity="0.1" />
          <rect x="700" y="46" width={Math.max(18, 140 * row.share)} height="18" rx="9" fill={EVERGREEN} />
          <T x={904} y={62} size={20} weight={600} anchor="end">
            {Math.round(row.share * 100)}%
          </T>
        </g>
      ))}
    </>
  );
}

function PlansSlide() {
  const plans = [
    {name: 'Starter', price: '$0', lines: ['3 seats', '1 workspace'], fill: '#FFFFFF', ink: INK},
    {name: 'Pro', price: '$49', lines: ['15 seats', 'Unlimited history'], fill: EVERGREEN, ink: CREAM},
    {name: 'Team', price: '$119', lines: ['60 seats', 'Single sign-on'], fill: '#FFFFFF', ink: INK},
  ];
  return (
    <>
      <rect width="960" height="540" fill={CREAM} />
      <T x={56} y={96} size={42} serif>
        Three plans, one clear middle
      </T>
      {plans.map((plan, i) => (
        <g key={plan.name} transform={\`translate(\${56 + i * 290} \${i === 1 ? 132 : 150})\`}>
          <rect width="268" height={i === 1 ? 316 : 280} rx="14" fill={plan.fill} />
          <T x={26} y={46} size={20} weight={600} fill={plan.ink}>
            {plan.name}
          </T>
          <T x={24} y={118} size={62} serif fill={plan.ink}>
            {plan.price}
          </T>
          <T x={26} y={146} size={15} fill={i === 1 ? LEAF : FADED}>
            per workspace, per month
          </T>
          {plan.lines.map((line, n) => (
            <g key={line} transform={\`translate(26 \${196 + n * 34})\`}>
              <path d="M1 -6 L6 -1 L15 -11" stroke={CORAL} strokeWidth="3" fill="none" />
              <T x={26} y={0} size={18} fill={plan.ink}>
                {line}
              </T>
            </g>
          ))}
        </g>
      ))}
      <T x={56} y={494} size={16} fill={FADED}>
        Existing accounts keep today’s price for a year.
      </T>
    </>
  );
}

function MoveSlide() {
  const rows = [
    {name: 'New sign-ups', from: 0, to: 4, color: CORAL, label: 'From July 15'},
    {name: 'Monthly', from: 1, to: 2.1, color: EVERGREEN, label: '6,100'},
    {name: 'Annual', from: 2, to: 3.2, color: EVERGREEN, label: '2,300 workspaces'},
    {name: 'Contracts', from: 3, to: 4, color: LEAF, label: 'By hand'},
  ];
  const months = ['July', 'August', 'September', 'October'];
  return (
    <>
      <rect width="960" height="540" fill={CREAM} />
      <T x={56} y={96} size={42} serif>
        Everyone moves by the end of October
      </T>
      {months.map((month, i) => (
        <g key={month}>
          <T x={240 + i * 168} y={160} size={17} fill={FADED}>
            {month}
          </T>
          <line x1={232 + i * 168} x2={232 + i * 168} y1="176" y2="480" stroke={INK} strokeOpacity="0.14" />
        </g>
      ))}
      {rows.map((row, i) => (
        <g key={row.name} transform={\`translate(0 \${190 + i * 72})\`}>
          <T x={56} y={35} size={20} weight={600}>
            {row.name}
          </T>
          <rect
            x={236 + row.from * 168}
            y="8"
            width={(row.to - row.from) * 168 - 8}
            height="42"
            rx="8"
            fill={row.color}
          />
          <T
            x={252 + row.from * 168}
            y={35}
            size={17}
            weight={600}
            fill={row.color === EVERGREEN ? CREAM : INK}>
            {row.label}
          </T>
        </g>
      ))}
    </>
  );
}

function RevenueSlide() {
  return (
    <>
      <rect width="960" height="540" fill={EVERGREEN} />
      <T x={56} y={100} size={46} fill={CREAM} serif>
        $7.4M more by next June
      </T>
      {[0, 1, 2, 3].map(i => (
        <line key={i} x1="56" x2="904" y1={170 + i * 92} y2={170 + i * 92} stroke={CREAM} strokeOpacity="0.14" />
      ))}
      <path d="M56 420 C 240 404 420 384 560 360 S 800 312 860 296 L860 446 L56 446 Z" fill={CREAM} fillOpacity="0.1" />
      <path d="M56 420 C 240 404 420 384 560 360 S 800 312 860 296" stroke={LEAF} strokeWidth="4" fill="none" />
      <path d="M56 420 C 240 398 400 352 540 290 S 780 206 860 180" stroke={CORAL} strokeWidth="6" fill="none" />
      <circle cx="860" cy="180" r="10" fill={CORAL} />
      <circle cx="860" cy="296" r="8" fill={LEAF} />
      <T x={842} y={160} size={24} fill={CREAM} weight={700} anchor="end">
        New, $48.6M
      </T>
      <T x={842} y={384} size={20} fill={LEAF} anchor="end">
        Today’s plans, $41.2M
      </T>
      {['Jul', 'Oct', 'Jan', 'Apr', 'Jun'].map((label, i) => (
        <T key={label} x={56 + i * 201} y={486} size={16} fill={LEAF} anchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>
          {label}
        </T>
      ))}
    </>
  );
}

function DecisionSlide() {
  return (
    <>
      <rect width="960" height="540" fill={CORAL} />
      <T x={56} y={186} size={68} fill="#2A0F05" serif>
        Say yes to the new
      </T>
      <T x={56} y={262} size={68} fill="#2A0F05" serif>
        plans by July 10
      </T>
      {['Pro at $49', 'Team at $119', 'A year of notice'].map((line, i) => (
        <g key={line} transform={\`translate(\${56 + i * 286} 372)\`}>
          <rect width="266" height="96" rx="14" fill="#FFFFFF" fillOpacity="0.32" />
          <T x={24} y={57} size={24} weight={650} fill="#2A0F05">
            {line}
          </T>
        </g>
      ))}
    </>
  );
}

const SLIDES: {title: string; note: string; Art: () => ReactNode}[] = [
  {title: 'Pricing refresh', note: 'Thirty seconds. Say who is in the room and what we want from them.', Art: CoverSlide},
  {
    title: 'Most customers pay us nothing',
    note: 'Seven in ten workspaces are on Starter. We are not trying to change that. The gap is between Starter and Pro.',
    Art: TodaySlide,
  },
  {
    title: 'Three plans, one clear middle',
    note: 'Spend most of the time here. Pro gets three more seats and history that never expires, and that is what the extra $10 pays for.',
    Art: PlansSlide,
  },
  {
    title: 'Everyone moves by the end of October',
    note: 'New sign-ups first, so we learn before anyone who already pays us sees a new bill.',
    Art: MoveSlide,
  },
  {
    title: '$7.4M more by next June',
    note: 'Two lines only. If they ask about people leaving, Jordan has the May test.',
    Art: RevenueSlide,
  },
  {
    title: 'Say yes to the new plans by July 10',
    note: 'Ask for the decision out loud and wait.',
    Art: DecisionSlide,
  },
];

function Slide({index}: {index: number}) {
  const {Art, title} = SLIDES[index];
  return (
    <svg viewBox="0 0 960 540" role="img" aria-label={\`Slide \${index + 1}: \${title}\`} {...stylex.props(s.art)}>
      <Art />
    </svg>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#12604D, #74D0AE)',
  '--color-text-accent': 'light-dark(#12604D, #83D9BA)',
  '--color-icon-accent': 'light-dark(#12604D, #83D9BA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06261D)',
  '--color-accent-muted': 'light-dark(#E2F0EA, #1C3A31)',
  '--color-background-body': 'light-dark(#ECEFED, #121514)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1F1D)',
  '--color-border': 'light-dark(#DDE2DF, #2F3633)',
} as CSSProperties;

const drop = stylex.keyframes({
  from: {transform: 'translateY(-10px)', opacity: 0},
  to: {transform: 'translateY(0)', opacity: 1},
});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  art: {display: 'block', width: '100%', height: '100%'},

  // ---- header ----
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 60,
    paddingInline: {default: 16, [PHONE]: 12},
  },
  mark: {width: 30, height: 30, flexShrink: 0},
  deck: {flexGrow: 1, minWidth: 0},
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
  },
  reviewers: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 12},
  faces: {display: 'flex', gap: 6, listStyle: 'none', margin: 0, padding: 0},
  faceWrap: {position: 'relative', display: 'block'},
  tick: {
    position: 'absolute',
    insetInlineEnd: -3,
    insetBlockEnd: -3,
    display: 'grid',
    placeItems: 'center',
    width: 14,
    height: 14,
    borderRadius: 7,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
  face: (color: string, size: number) => ({
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: size,
    height: size,
    borderRadius: size,
    backgroundColor: color,
    color: '#FFFFFF',
    fontSize: size > 26 ? 12 : 10,
    fontWeight: 700,
    lineHeight: 1,
  }),
  svgTick: {width: 9, height: 9},

  // ---- slides ----
  strip: {
    listStyle: 'none',
    margin: 0,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: {default: 'column', [NARROW]: 'row'},
    gap: {default: 14, [NARROW]: 10},
    padding: {default: 14, [NARROW]: 12},
    overflowX: {default: 'visible', [NARROW]: 'auto'},
    scrollbarWidth: 'none',
    backgroundColor: 'var(--color-background-surface)',
  },
  stripItem: {position: 'relative', flexShrink: 0, width: {default: 'auto', [NARROW]: 128}},
  thumb: {
    display: 'block',
    width: '100%',
    aspectRatio: '16 / 9',
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    overflow: 'hidden',
    cursor: 'pointer',
    backgroundColor: 'transparent',
    boxShadow: {
      default: '0 0 0 1px var(--color-border)',
      ':hover': {default: '0 0 0 1px var(--color-border)', [HOVER]: '0 0 0 2px var(--color-border-emphasized)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  thumbOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  thumbFoot: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 6,
    height: 18,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  thumbFootOn: {color: 'var(--color-text-primary)', fontWeight: 650},
  bubble: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginInlineStart: 'auto',
    minWidth: 18,
    height: 18,
    boxSizing: 'border-box',
    paddingInline: 5,
    borderRadius: '9px 9px 9px 2px',
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  bubbleDone: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', paddingInline: 0},

  // ---- stage ----
  stage: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: {default: '100%', [NARROW]: 0},
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 12},
    paddingBlock: {default: 16, [NARROW]: 12},
    backgroundColor: 'var(--color-background-body)',
  },
  tools: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 36},
  toolsEnd: {display: 'flex', alignItems: 'center', gap: 8, marginInlineStart: 'auto'},
  count: {fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  center: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    flexGrow: 1,
    width: '100%',
    maxWidth: 1040,
    marginInline: 'auto',
    paddingBlock: {default: 16, [NARROW]: 12},
  },
  paperWrap: {position: 'relative', width: '100%', aspectRatio: '16 / 9'},
  paper: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
    borderRadius: {default: 10, [PHONE]: 6},
    boxShadow: '0 1px 2px rgba(10, 30, 24, 0.10), 0 18px 48px rgba(10, 30, 24, 0.16)',
  },
  paperAdding: {cursor: 'crosshair', boxShadow: '0 0 0 3px var(--color-accent)'},
  at: (x: number, y: number) => ({insetInlineStart: \`\${(x / 960) * 100}%\`, insetBlockStart: \`\${(y / 540) * 100}%\`}),
  box: (w: number, h: number) => ({width: \`\${(w / 960) * 100}%\`, height: \`\${(h / 540) * 100}%\`}),
  about: {
    position: 'absolute',
    borderRadius: 6,
    boxShadow: '0 0 0 2px #FFFFFF, 0 0 0 4px #12604D',
    pointerEvents: 'none',
  },
  pinSpot: {position: 'absolute', width: 0, height: 0, zIndex: 1},
  pinSpotOn: {zIndex: 3},
  pin: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockEnd: 0,
    display: 'grid',
    placeItems: 'center',
    width: {default: 32, [PHONE]: 28},
    height: {default: 32, [PHONE]: 28},
    padding: 0,
    borderWidth: 0,
    borderRadius: '16px 16px 16px 3px',
    color: '#FFFFFF',
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    transformOrigin: '0 100%',
    transform: {default: 'scale(1)', ':hover': {default: 'scale(1)', [HOVER]: 'scale(1.12)'}},
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
    boxShadow: '0 0 0 2px #FFFFFF, 0 4px 12px rgba(0, 0, 0, 0.32)',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
    '::after': {content: '""', position: 'absolute', inset: -8},
  },
  pinOn: {transform: 'scale(1.2)'},
  pinDone: {backgroundColor: '#56655E'},
  paint: (color: string) => ({backgroundColor: color}),
  drop: {
    animationName: {default: drop, [REDUCED]: 'none'},
    animationDuration: '180ms',
    animationTimingFunction: 'ease-out',
  },
  draft: {
    position: 'absolute',
    insetBlockStart: 10,
    zIndex: 5,
    boxSizing: 'border-box',
    width: 288,
    padding: 12,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
  },
  draftRight: {insetInlineStart: 0},
  draftLeft: {insetInlineEnd: 0},
  draftUp: {insetBlockStart: 'auto', insetBlockEnd: 42},
  acts: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginBlockStart: 8},
  note: {
    marginBlockStart: 20,
    display: 'grid',
    gridTemplateColumns: {default: '108px 1fr', [PHONE]: '1fr'},
    gap: {default: 16, [PHONE]: 2},
  },
  noteLabel: {margin: 0, fontSize: 14, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  noteText: {margin: 0, fontSize: 15, lineHeight: '22px', maxWidth: '64ch', textWrap: 'pretty'},

  // ---- threads ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    height: {default: '100%', [NARROW]: 'auto'},
    backgroundColor: 'var(--color-background-surface)',
  },
  sideTop: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    paddingInline: 16,
    paddingBlock: 14,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  list: {flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}, paddingBlockEnd: 24},
  group: {paddingBlockStart: 14},
  groupName: {
    margin: 0,
    paddingInline: 16,
    paddingBlockEnd: 4,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  thread: {
    position: 'relative',
    marginInline: 8,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    scrollMarginBlock: 48,
  },
  threadOn: {backgroundColor: 'var(--color-accent-muted)'},
  open: {
    display: 'block',
    width: '100%',
    padding: 8,
    borderWidth: 0,
    borderRadius: 'inherit',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  say: {display: 'grid', gridTemplateColumns: '28px 1fr', gap: 10},
  sayBelow: {paddingInline: 8, paddingBlockEnd: 10},
  sayTop: {display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 14, lineHeight: '20px'},
  sayName: {fontWeight: 650},
  sayAt: {fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sayText: {display: 'block', fontSize: 15, lineHeight: '21px', textWrap: 'pretty'},
  faded: {color: 'var(--color-text-secondary)'},
  who: {color: 'var(--color-text-accent)', fontWeight: 600},
  more: {display: 'block', marginBlockStart: 4, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  reply: {paddingInlineStart: 46, paddingInlineEnd: 8, paddingBlockEnd: 10},
  replyActs: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBlockStart: 8},
  tail: {paddingBlock: 40, paddingInline: 16},
});

// ============= PIECES =============

const FILTERS = ['open', 'resolved', 'all'] as const;
type Filter = (typeof FILTERS)[number];

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect x="1" y="4" width="28" height="18" rx="4" fill="var(--color-accent)" />
      <path d="M10 14.5 a6 6 0 1 1 6 6 h-6 z" fill="#EF6A3A" transform="translate(4.5 6)" />
    </svg>
  );
}

function Face({id, size = 28}: {id: PersonId; size?: number}) {
  const person = PEOPLE[id];
  return (
    <span aria-hidden="true" {...stylex.props(s.face(person.color, size))}>
      {person.initials === 'You' ? 'Y' : person.initials}
    </span>
  );
}

/** Names after an @ are people, so they stand out from the sentence. */
function Said({text}: {text: string}) {
  return text.split(/(@[A-Z][a-z]+)/).map((part, i) =>
    part.startsWith('@') ? (
      <span key={i} {...stylex.props(s.who)}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function Say({note, isFaded = false}: {note: Note; isFaded?: boolean}) {
  return (
    <span {...stylex.props(s.say)}>
      <Face id={note.by} />
      <span>
        <span {...stylex.props(s.sayTop)}>
          <span {...stylex.props(s.sayName)}>{PEOPLE[note.by].name}</span>
          <span {...stylex.props(s.sayAt)}>{note.at}</span>
        </span>
        <span {...stylex.props(s.sayText, isFaded && s.faded)}>
          <Said text={note.text} />
        </span>
      </span>
    </span>
  );
}

function plural(count: number, one: string, many: string): string {
  return \`\${count} \${count === 1 ? one : many}\`;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, [role="radio"], dialog') !== null;
}

// ============= PAGE =============

export default function DeckReviewComments() {
  const [threads, setThreads] = useState(THREADS);
  const [slide, setSlide] = useState(2);
  const [active, setActive] = useState<string | null>('t2');
  const [filter, setFilter] = useState<Filter>('open');
  const [approved, setApproved] = useState<PersonId[]>(['jordan']);
  const [isAdding, setIsAdding] = useState(false);
  const [hasPins, setHasPins] = useState(true);
  const [draft, setDraft] = useState<{x: number; y: number; text: string} | null>(null);
  const [reply, setReply] = useState('');
  const isWide = useMediaQuery('(min-width: 1080px)');
  const listRef = useRef<HTMLDivElement>(null);

  const openCount = threads.filter(thread => !thread.isResolved).length;
  const counts: Record<Filter, number> = {
    open: openCount,
    resolved: threads.length - openCount,
    all: threads.length,
  };
  const shown = threads.filter(
    thread =>
      filter === 'all' || thread.id === active || (filter === 'open' ? !thread.isResolved : thread.isResolved),
  );
  const here = threads.filter(thread => thread.slide === slide);
  const activeHere = here.find(thread => thread.id === active);
  const hasApproved = approved.includes('you');

  function goTo(next: number) {
    if (next < 0 || next >= SLIDES.length) return;
    setSlide(next);
    setDraft(null);
    setActive(null);
    setReply('');
  }

  function choose(thread: Thread) {
    setReply('');
    setDraft(null);
    setSlide(thread.slide);
    setActive(current => (current === thread.id && thread.slide === slide ? null : thread.id));
  }

  function toggleResolved(thread: Thread) {
    setThreads(all =>
      all.map(item => (item.id === thread.id ? {...item, isResolved: !item.isResolved} : item)),
    );
    // Resolving is the end of a thread, so move on to the next open one here.
    if (!thread.isResolved) {
      const next = here.find(item => item.id !== thread.id && !item.isResolved);
      setActive(next?.id ?? null);
    }
  }

  function send(id: string) {
    const text = reply.trim();
    if (!text) return;
    setThreads(all =>
      all.map(item =>
        item.id === id
          ? {...item, isResolved: false, notes: [...item.notes, {by: 'you', at: 'Just now', text}]}
          : item,
      ),
    );
    setReply('');
  }

  function drawAt(event: ReactMouseEvent<HTMLDivElement>) {
    if (!isAdding) {
      setActive(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setActive(null);
    setIsAdding(false);
    setDraft({
      x: Math.round(((event.clientX - rect.left) / rect.width) * 960),
      y: Math.round(((event.clientY - rect.top) / rect.height) * 540),
      text: '',
    });
  }

  function post() {
    const text = draft?.text.trim();
    if (!draft || !text) return;
    const id = \`t\${threads.length + 1}\`;
    const thread: Thread = {
      id,
      slide,
      x: draft.x,
      y: draft.y,
      isResolved: false,
      notes: [{by: 'you', at: 'Just now', text}],
    };
    setThreads(all => [...all, thread].sort((a, b) => a.slide - b.slide));
    setDraft(null);
    setActive(id);
    if (filter === 'resolved') setFilter('open');
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsAdding(false);
        setDraft(null);
        return;
      }
      if (isTyping(event.target) || event.metaKey || event.ctrlKey) return;
      if (event.key === 'c') {
        setHasPins(true);
        setIsAdding(value => !value);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        goTo(slide + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        goTo(slide - 1);
      } else {
        return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!active || !isWide) return;
    listRef.current
      ?.querySelector(\`[data-thread="\${active}"]\`)
      ?.scrollIntoView({block: 'nearest'});
  }, [active, isWide]);

  const strip = (
    <ul aria-label="Slides" {...stylex.props(s.strip)}>
      {SLIDES.map((item, index) => {
        const all = threads.filter(thread => thread.slide === index);
        const open = all.filter(thread => !thread.isResolved).length;
        const isOn = index === slide;
        return (
          <li key={item.title} {...stylex.props(s.stripItem)}>
            <button
              type="button"
              aria-current={isOn ? 'true' : undefined}
              aria-label={\`Slide \${index + 1}, \${item.title}, \${open} open\`}
              {...stylex.props(s.thumb, isOn && s.thumbOn)}
              onClick={() => goTo(index)}>
              <Slide index={index} />
            </button>
            <div {...stylex.props(s.thumbFoot, isOn && s.thumbFootOn)}>
              {index + 1}
              {open > 0 && <span {...stylex.props(s.bubble)}>{open}</span>}
              {open === 0 && all.length > 0 && (
                <span {...stylex.props(s.bubble, s.bubbleDone)}>
                  <Icon icon={CheckIcon} size="xsm" color="inherit" label="All resolved" />
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  const threadsPanel = (
    <section aria-label="Comments" {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideTop)}>
        <h2 {...stylex.props(s.h2)}>Comments</h2>
        <SegmentedControl
          label="Show comments"
          layout="fill"
          value={filter}
          onChange={value => {
            setFilter(value as Filter);
            setActive(null);
          }}>
          <SegmentedControlItem value="open" label={\`Open \${counts.open}\`} />
          <SegmentedControlItem value="resolved" label={\`Resolved \${counts.resolved}\`} />
          <SegmentedControlItem value="all" label={\`All \${counts.all}\`} />
        </SegmentedControl>
      </div>
      <div ref={listRef} {...stylex.props(s.list)}>
        {shown.length === 0 && (
          <div {...stylex.props(s.tail)}>
            <EmptyState
              isCompact
              title={filter === 'open' ? 'Every comment is resolved' : 'Nothing resolved yet'}
              description={
                filter === 'open' ? 'The deck is ready for you to approve.' : 'Threads you resolve move here.'
              }
            />
          </div>
        )}
        {SLIDES.map((item, index) => {
          const group = shown.filter(thread => thread.slide === index);
          if (group.length === 0) return null;
          return (
            <div key={item.title} {...stylex.props(s.group)}>
              <h3 {...stylex.props(s.groupName)}>
                {index + 1}. {item.title}
              </h3>
              {group.map(thread => {
                const isOn = thread.id === active;
                const [first, ...rest] = thread.notes;
                return (
                  <article
                    key={thread.id}
                    data-thread={thread.id}
                    {...stylex.props(s.thread, isOn && s.threadOn)}>
                    <button
                      type="button"
                      aria-expanded={isOn}
                      {...stylex.props(s.open)}
                      onClick={() => choose(thread)}>
                      <Say note={first} isFaded={thread.isResolved && !isOn} />
                      {!isOn && (rest.length > 0 || thread.isResolved) && (
                        <span {...stylex.props(s.say)}>
                          <span />
                          <span {...stylex.props(s.more)}>
                            {[
                              thread.isResolved ? 'Resolved' : '',
                              rest.length > 0 ? plural(rest.length, 'reply', 'replies') : '',
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </span>
                      )}
                    </button>
                    {isOn && (
                      <>
                        {rest.map((note, i) => (
                          <div key={i} {...stylex.props(s.sayBelow)}>
                            <Say note={note} />
                          </div>
                        ))}
                        <div {...stylex.props(s.reply)}>
                          <TextArea
                            label={\`Reply to \${PEOPLE[first.by].first}\`}
                            isLabelHidden
                            placeholder={\`Reply to \${PEOPLE[first.by].first}\`}
                            rows={2}
                            value={reply}
                            onChange={setReply}
                          />
                          <div {...stylex.props(s.replyActs)}>
                            <Button
                              label={thread.isResolved ? 'Reopen' : 'Resolve'}
                              icon={
                                <Icon icon={thread.isResolved ? RotateCcwIcon : CheckIcon} size="sm" color="inherit" />
                              }
                              onClick={() => toggleResolved(thread)}
                            />
                            <Button
                              label="Reply"
                              variant="primary"
                              isDisabled={reply.trim() === ''}
                              onClick={() => send(thread.id)}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );

  const stage = (
    <div {...stylex.props(s.stage)}>
      <div {...stylex.props(s.tools)}>
        <IconButton
          label="Previous slide"
          variant="ghost"
          icon={<Icon icon={ChevronLeftIcon} size="sm" />}
          isDisabled={slide === 0}
          onClick={() => goTo(slide - 1)}
        />
        <span aria-live="polite" {...stylex.props(s.count)}>
          Slide {slide + 1} of {SLIDES.length}
        </span>
        <IconButton
          label="Next slide"
          variant="ghost"
          icon={<Icon icon={ChevronRightIcon} size="sm" />}
          isDisabled={slide === SLIDES.length - 1}
          onClick={() => goTo(slide + 1)}
        />
        <span {...stylex.props(s.toolsEnd)}>
          <IconButton
            label={hasPins ? 'Hide pins' : 'Show pins'}
            tooltip={hasPins ? 'Hide pins' : 'Show pins'}
            variant="ghost"
            icon={<Icon icon={hasPins ? EyeIcon : EyeOffIcon} size="sm" />}
            onClick={() => {
              setHasPins(!hasPins);
              setIsAdding(false);
            }}
          />
          <ToggleButton
            label="Add comment"
            isPressed={isAdding}
            icon={<Icon icon={MessageCirclePlusIcon} size="sm" color="inherit" />}
            onPressedChange={value => {
              setIsAdding(value);
              setDraft(null);
              setHasPins(true);
            }}>
            {isAdding ? 'Click the slide' : 'Add comment'}
          </ToggleButton>
          {isWide && <Kbd keys="c" />}
        </span>
      </div>
      <div {...stylex.props(s.center)}>
        <div {...stylex.props(s.paperWrap)}>
          <div {...stylex.props(s.paper, isAdding && s.paperAdding)} onClick={drawAt}>
            <Slide index={slide} />
          </div>
          {hasPins && activeHere?.about && (
            <span
              aria-hidden="true"
              {...stylex.props(
                s.about,
                s.at(activeHere.about.x, activeHere.about.y),
                s.box(activeHere.about.w, activeHere.about.h),
              )}
            />
          )}
          {hasPins &&
            here.map(thread => {
              const person = PEOPLE[thread.notes[0].by];
              const isOn = thread.id === active;
              return (
                <span
                  key={thread.id}
                  {...stylex.props(s.pinSpot, s.at(thread.x, thread.y), isOn && s.pinSpotOn)}>
                  <button
                    type="button"
                    aria-pressed={isOn}
                    aria-label={\`\${thread.isResolved ? 'Resolved comment' : 'Comment'} from \${person.name}: \${thread.notes[0].text}\`}
                    title={\`\${person.name}: \${thread.notes[0].text}\`}
                    {...stylex.props(
                      s.pin,
                      s.paint(person.color),
                      thread.isResolved && s.pinDone,
                      isOn && s.pinOn,
                    )}
                    onClick={() => choose(thread)}>
                    {thread.isResolved ? (
                      <Icon icon={CheckIcon} size="sm" color="inherit" />
                    ) : person.initials === 'You' ? (
                      'Y'
                    ) : (
                      person.initials
                    )}
                  </button>
                </span>
              );
            })}
          {draft && (
            <span {...stylex.props(s.pinSpot, s.pinSpotOn, s.at(draft.x, draft.y))}>
              <span {...stylex.props(s.pin, s.paint(PEOPLE.you.color), s.drop)}>Y</span>
              <span
                {...stylex.props(
                  s.draft,
                  draft.x > 520 ? s.draftLeft : s.draftRight,
                  draft.y > 330 && s.draftUp,
                  s.drop,
                )}>
                <TextArea
                  label="Your comment"
                  isLabelHidden
                  hasAutoFocus
                  placeholder="What should change here?"
                  rows={3}
                  value={draft.text}
                  onChange={text => setDraft({...draft, text})}
                />
                <span {...stylex.props(s.acts)}>
                  <Button label="Cancel" variant="ghost" onClick={() => setDraft(null)} />
                  <Button
                    label="Comment"
                    variant="primary"
                    isDisabled={draft.text.trim() === ''}
                    onClick={post}
                  />
                </span>
              </span>
            </span>
          )}
        </div>
        <div {...stylex.props(s.note)}>
          <p {...stylex.props(s.noteLabel)}>Priya’s note</p>
          <p {...stylex.props(s.noteText)}>{SLIDES[slide].note}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.deck)}>
                <h1 {...stylex.props(s.h1)}>Pricing refresh</h1>
                <p {...stylex.props(s.sub)}>
                  Version 14, {openCount === 0 ? 'nothing open' : plural(openCount, 'open comment', 'open comments')}
                </p>
              </div>
              <div {...stylex.props(s.reviewers)}>
                <span {...stylex.props(s.sub)}>
                  {approved.length} of {REVIEWERS.length} approved
                </span>
                <ul aria-label="Reviewers" {...stylex.props(s.faces)}>
                  {REVIEWERS.map(id => (
                    <li
                      key={id}
                      title={\`\${PEOPLE[id].name}\${approved.includes(id) ? ', approved' : ''}\`}
                      {...stylex.props(s.faceWrap)}>
                      <Face id={id} size={30} />
                      {approved.includes(id) && (
                        <span {...stylex.props(s.tick)}>
                          <svg viewBox="0 0 9 9" role="img" aria-label="Approved" {...stylex.props(s.svgTick)}>
                            <path d="M1.5 4.8 L3.6 7 L7.6 2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                          </svg>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                label={hasApproved ? 'Take back approval' : 'Approve'}
                variant={hasApproved ? 'secondary' : 'primary'}
                icon={<Icon icon={hasApproved ? XIcon : CheckIcon} size="sm" color="inherit" />}
                onClick={() =>
                  setApproved(all => (hasApproved ? all.filter(id => id !== 'you') : [...all, 'you']))
                }
              />
            </div>
          </LayoutHeader>
        }
        start={
          isWide ? (
            <LayoutPanel hasDivider width={188} padding={0} role="navigation" label="Slides">
              {strip}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Slide">
            {!isWide && strip}
            {stage}
            {!isWide && threadsPanel}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel
              hasDivider
              width={376}
              padding={0}
              isScrollable={false}
              role="complementary"
              label="Comments">
              {threadsPanel}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};