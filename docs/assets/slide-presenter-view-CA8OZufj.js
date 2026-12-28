var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Presenter View: what the speaker sees while the room sees one slide.
 *
 * Frame: LayoutHeader (deck, room) | LayoutContent:
 * the slide on screen with its notes under it | LayoutPanel end 404: time and
 * pace, the next slide, and the whole talk | LayoutFooter: back, pointer, black
 * screen, next.
 *
 * The clock runs, and pace is worked out from how long each slide was meant to
 * take, so "0:40 behind" is always about the slide on screen. The pointer draws
 * a red dot where the room will see it. Notes can be made as large as the
 * speaker needs from where they stand.
 *
 * Responsive contract:
 * - >=1040px: slide and notes on the left, time and next on the right. Only the
 *   notes and the talk scroll.
 * - <1040px: one column in the order a speaker needs it: time, slide, notes,
 *   next, talk. Back and next stay at the bottom, sized for a thumb.
 *
 * Color: the console follows the scheme, for a bright hall or a dark one. The
 * slides are the deck's own colors in both.
 *
 * Fixture policy: a 20-minute talk joined 7:42 in. A one-second timer moves the
 * clock; no wall clock, randomness, or network images.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MonitorOffIcon,
  PauseIcon,
  PlayIcon,
  PointerIcon,
  RotateCcwIcon,
} from 'lucide-react';

// ============= THE DECK =============

const NIGHT = '#101512';
const MOSS = '#1F2923';
const FERN = '#3B4C41';
const LIME = '#C9F24B';
const BONE = '#F1F4EA';
const SAGE = '#9DAFA2';
const EMBER = '#FF8A4C';
const SANS = 'Figtree, "Helvetica Neue", Arial, sans-serif';

function T({
  x,
  y,
  size,
  children,
  fill = BONE,
  weight = 400,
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
      letterSpacing={size > 36 ? -size * 0.025 : 0}
      textAnchor={anchor}>
      {children}
    </text>
  );
}

function Pylon({x, y, scale}: {x: number; y: number; scale: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${scale})\`} stroke={FERN} strokeWidth="5" fill="none" strokeLinejoin="round">
      <path d="M-46 0 L-12 -190 L0 -260 L12 -190 L46 0" />
      <path d="M-38 -44 L32 -80 M38 -44 L-32 -80 M-32 -80 L24 -122 M32 -80 L-24 -122 M-24 -122 L16 -166 M24 -122 L-16 -166" strokeWidth="3" />
      <path d="M-86 -190 H86 M-62 -226 H62" />
      <path d="M-86 -190 v18 M86 -190 v18 M-62 -226 v16 M62 -226 v16" stroke={SAGE} />
    </g>
  );
}

function Drone({x, y, scale}: {x: number; y: number; scale: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${scale})\`}>
      <path d="M-64 -12 H64" stroke={BONE} strokeWidth="8" strokeLinecap="round" />
      <path d="M-64 -12 v-14 M64 -12 v-14" stroke={BONE} strokeWidth="6" />
      <ellipse cx="-64" cy="-28" rx="40" ry="5" fill={LIME} />
      <ellipse cx="64" cy="-28" rx="40" ry="5" fill={LIME} />
      <rect x="-30" y="-26" width="60" height="32" rx="14" fill={BONE} />
      <circle cx="0" cy="12" r="13" fill={NIGHT} stroke={BONE} strokeWidth="5" />
      <circle cx="0" cy="12" r="4" fill={LIME} />
    </g>
  );
}

function CoverSlide() {
  return (
    <>
      <circle cx="780" cy="560" r="330" fill={MOSS} />
      <Pylon x={850} y={540} scale={1.35} />
      <Pylon x={610} y={540} scale={0.8} />
      <path d="M542 402 Q 640 420 734 308 M542 390 Q 630 400 766 254" stroke={SAGE} strokeWidth="2.5" fill="none" />
      <path d="M966 296 Q 900 330 966 330" stroke={SAGE} strokeWidth="2.5" fill="none" />
      <Drone x={650} y={236} scale={0.95} />
      <T x={60} y={250} size={70} weight={700}>
        Power lines,
      </T>
      <T x={60} y={326} size={70} weight={700}>
        checked by air
      </T>
      <T x={62} y={378} size={22} fill={SAGE}>
        Kestrel, Series B
      </T>
    </>
  );
}

function MilesSlide() {
  return (
    <>
      <T x={60} y={108} size={46} weight={700}>
        A crew checks 4 miles a day
      </T>
      <T x={60} y={212} size={20} fill={SAGE}>
        Crew of three
      </T>
      <rect x="60" y="230" width="37" height="60" rx="8" fill={SAGE} />
      <T x={114} y={271} size={30} weight={700}>
        4 miles
      </T>
      <T x={60} y={352} size={20} fill={SAGE}>
        One Kestrel
      </T>
      <rect x="60" y="370" width="840" height="60" rx="8" fill={LIME} />
      <T x={84} y={411} size={30} weight={700} fill={NIGHT}>
        90 miles
      </T>
    </>
  );
}

function CustomersSlide() {
  const years = [
    {year: '2023', count: 4},
    {year: '2024', count: 13},
    {year: '2025', count: 31},
    {year: '2026', count: 61},
  ];
  return (
    <>
      <T x={60} y={108} size={46} weight={700}>
        61 utilities fly with us
      </T>
      {years.map((item, i) => (
        <g key={item.year}>
          {Array.from({length: item.count}, (_, n) => (
            <rect
              key={n}
              x={60 + i * 220 + (n % 7) * 25}
              y={424 - Math.floor(n / 7) * 25}
              width="19"
              height="19"
              rx="5"
              fill={i === 3 ? LIME : FERN}
            />
          ))}
          <T x={60 + i * 220} y={486} size={20} fill={SAGE}>
            {item.year}
          </T>
          <T x={118 + i * 220} y={486} size={20} weight={700}>
            {item.count}
          </T>
        </g>
      ))}
    </>
  );
}

function SeesSlide() {
  return (
    <>
      <rect x="400" width="560" height="540" fill="#7E96A0" />
      <path d="M400 0 h560 v250 Q 760 190 400 300 Z" fill="#A9BCC2" />
      <path d="M680 0 V120" stroke="#3E4744" strokeWidth="16" />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <g key={i}>
          <ellipse cx="680" cy={140 + i * 44} rx={72} ry="17" fill="#6B4A36" />
          <ellipse cx="680" cy={134 + i * 44} rx={72} ry="15" fill="#A8714D" />
          <rect x="664" y={144 + i * 44} width="32" height="26" fill="#5A3D2C" />
        </g>
      ))}
      <path d="M400 446 Q 680 392 960 452" stroke="#262C2A" strokeWidth="12" fill="none" />
      <path d="M716 214 l12 14 l-8 10 l14 12" stroke="#1C110A" strokeWidth="5" fill="none" />
      <rect x="592" y="192" width="176" height="74" rx="8" fill="none" stroke={LIME} strokeWidth="5" />
      <rect x="592" y="152" width="208" height="36" rx="8" fill={LIME} />
      <T x={606} y={177} size={19} weight={700} fill={NIGHT}>
        Cracked, 96% sure
      </T>
      <T x={60} y={226} size={46} weight={700}>
        It sees
      </T>
      <T x={60} y={278} size={46} weight={700}>
        what a
      </T>
      <T x={60} y={330} size={46} weight={700}>
        climber sees
      </T>
    </>
  );
}

function MarginSlide() {
  const items = [
    {big: '$38', small: 'what a flight costs us'},
    {big: '$210', small: 'what a utility pays'},
    {big: '82%', small: 'what we keep'},
  ];
  return (
    <>
      <T x={60} y={108} size={46} weight={700}>
        Every flight pays for itself
      </T>
      {items.map((item, i) => (
        <g key={item.big} transform={\`translate(\${60 + i * 290} 190)\`}>
          <rect width="262" height="250" rx="22" fill={i === 2 ? LIME : MOSS} />
          <T x={26} y={150} size={82} weight={700} fill={i === 2 ? NIGHT : BONE}>
            {item.big}
          </T>
          <T x={28} y={200} size={20} fill={i === 2 ? NIGHT : SAGE}>
            {item.small}
          </T>
        </g>
      ))}
    </>
  );
}

function TeamSlide() {
  const people = [
    {name: 'Dana Whitlock', did: 'Lineworker, 11 years', skin: '#C68B63', hat: LIME},
    {name: 'Arjun Mehta', did: 'Built drones at sea', skin: '#8F5B3C', hat: EMBER},
    {name: 'Lena Fuchs', did: 'Ran a utility grid', skin: '#EBC3A3', hat: BONE},
  ];
  return (
    <>
      <T x={60} y={108} size={46} weight={700}>
        We used to climb these
      </T>
      {people.map((person, i) => (
        <g key={person.name} transform={\`translate(\${60 + i * 290} 160)\`}>
          <clipPath id={\`kv-team-\${i}\`}>
            <rect width="262" height="220" rx="22" />
          </clipPath>
          <g clipPath={\`url(#kv-team-\${i})\`}>
            <rect width="262" height="220" fill={MOSS} />
            <path d="M40 240 a91 82 0 0 1 182 0 z" fill={FERN} />
            <rect x="112" y="128" width="38" height="44" fill={person.skin} />
            <circle cx="131" cy="104" r="42" fill={person.skin} />
            <path d="M84 98 a47 47 0 0 1 94 0 z" fill={person.hat} />
            <rect x="74" y="92" width="114" height="11" rx="5.5" fill={person.hat} />
          </g>
          <T x={0} y={256} size={24} weight={700}>
            {person.name}
          </T>
          <T x={0} y={286} size={19} fill={SAGE}>
            {person.did}
          </T>
        </g>
      ))}
    </>
  );
}

function AskSlide() {
  const parts = [
    {name: 'Aircraft', share: 45, fill: LIME, ink: NIGHT},
    {name: 'Six new states', share: 35, fill: BONE, ink: NIGHT},
    {name: 'People', share: 20, fill: FERN, ink: BONE},
  ];
  let x = 60;
  return (
    <>
      <T x={60} y={196} size={118} weight={700}>
        $32M
      </T>
      <T x={62} y={244} size={24} fill={SAGE}>
        to fly every line in the west by 2029
      </T>
      {parts.map(part => {
        const width = part.share * 8.4;
        const at = x;
        x += width;
        return (
          <g key={part.name}>
            <rect x={at} y="320" width={width - 6} height="112" rx="14" fill={part.fill} />
            <T x={at + 20} y={372} size={32} weight={700} fill={part.ink}>
              {part.share}%
            </T>
            <T x={at + 20} y={404} size={18} fill={part.ink}>
              {part.name}
            </T>
          </g>
        );
      })}
    </>
  );
}

function EndSlide() {
  return (
    <>
      <rect width="960" height="540" fill={LIME} />
      <T x={60} y={270} size={92} weight={700} fill={NIGHT}>
        Come fly one
      </T>
      <T x={64} y={322} size={24} fill={NIGHT}>
        We are on the roof until four.
      </T>
      <g transform="translate(770 150)">
        <circle r="96" fill={NIGHT} />
        <Drone x={0} y={12} scale={0.95} />
      </g>
    </>
  );
}

/** plan is how many seconds this slide should take. */
const SLIDES: {title: string; plan: number; notes: string[]; Art: () => ReactNode}[] = [
  {
    title: 'Power lines, checked by air',
    plan: 60,
    notes: ['Wait for the lights.', 'Hello, I am Dana. I climbed power poles for eleven years, and I would like nobody to have to do it again.'],
    Art: CoverSlide,
  },
  {
    title: 'A crew checks 4 miles a day',
    plan: 150,
    notes: ['Ask who has ever seen a crew up a pole.', 'There are 450,000 miles of line in this country. At four miles a day, we never finish.'],
    Art: MilesSlide,
  },
  {
    title: '61 utilities fly with us',
    plan: 150,
    notes: ['Each square is a utility. Four in our first year, 61 now.', 'Nobody has left. Say that slowly.'],
    Art: CustomersSlide,
  },
  {
    title: 'It sees what a climber sees',
    plan: 180,
    notes: [
      'This is a real picture from Tuesday, outside Bend.',
      'I would have needed forty minutes and a harness to find this crack. It took the aircraft nine seconds.',
      'Use the pointer on the crack. Give people time to see it.',
      'If someone asks about rain: it flies in anything a crew would work in.',
    ],
    Art: SeesSlide,
  },
  {
    title: 'Every flight pays for itself',
    plan: 180,
    notes: ['$38 is battery, pilot time, and wear.', 'Mei will ask about insurance. It is inside the $38.'],
    Art: MarginSlide,
  },
  {
    title: 'We used to climb these',
    plan: 120,
    notes: ['Keep this short. Let Lena wave.', 'Between us we have spent 26 years on power lines.'],
    Art: TeamSlide,
  },
  {
    title: 'We are raising $32M',
    plan: 180,
    notes: ['Say the number, then stop.', 'Most of it is aircraft. We have orders for 140 and can build 60.'],
    Art: AskSlide,
  },
  {
    title: 'Come fly one',
    plan: 180,
    notes: ['Questions first, then the roof.', 'Arjun has the controller and six batteries.'],
    Art: EndSlide,
  },
];

const TOTAL = SLIDES.reduce((sum, slide) => sum + slide.plan, 0);
const STARTS = SLIDES.map((_, i) => SLIDES.slice(0, i).reduce((sum, slide) => sum + slide.plan, 0));

function Slide({index}: {index: number}) {
  const {Art, title} = SLIDES[index];
  return (
    <svg viewBox="0 0 960 540" role="img" aria-label={\`Slide \${index + 1}: \${title}\`} {...stylex.props(s.art)}>
      <rect width="960" height="540" fill={NIGHT} />
      <Art />
    </svg>
  );
}

function clock(seconds: number): string {
  const whole = Math.abs(Math.round(seconds));
  return \`\${Math.floor(whole / 60)}:\${String(whole % 60).padStart(2, '0')}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#2F5D1E, #C9F24B)',
  '--color-text-accent': 'light-dark(#2F5D1E, #C9F24B)',
  '--color-icon-accent': 'light-dark(#2F5D1E, #C9F24B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #101512)',
  '--color-accent-muted': 'light-dark(#E2EBD9, #28321F)',
  '--color-background-body': 'light-dark(#ECEEE9, #0B0D0C)',
  '--color-background-surface': 'light-dark(#FBFCF9, #151917)',
  '--color-border': 'light-dark(#DADED5, #2A312D)',
  '--color-text-secondary': 'light-dark(#5A655D, #A3AFA7)',
  '--pv-late': 'light-dark(#B23A0B, #FF9C68)',
  '--pv-late-soft': 'light-dark(#FBE3D7, #3B2216)',
} as CSSProperties;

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
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingInline: {default: 20, [PHONE]: 12},
    backgroundColor: 'var(--color-background-surface)',
  },
  mark: {width: 30, height: 30, flexShrink: 0},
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
  room: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},

  // ---- left ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    height: {default: '100%', [NARROW]: 'auto'},
    paddingInline: {default: 20, [PHONE]: 12},
    paddingBlockStart: {default: 20, [NARROW]: 12},
  },
  screen: {
    position: 'relative',
    flexShrink: 0,
    alignSelf: 'center',
    width: {default: 'min(100%, calc((100dvh - 412px) * 16 / 9))', [NARROW]: '100%'},
    aspectRatio: '16 / 9',
    borderRadius: 10,
    overflow: 'hidden',
    boxShadow: '0 0 0 1px var(--color-border), 0 14px 40px rgba(10, 20, 14, 0.20)',
  },
  pointing: {cursor: 'none', touchAction: 'none', boxShadow: '0 0 0 3px #FF3B30, 0 14px 40px rgba(10, 20, 14, 0.20)'},
  dot: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginInlineStart: -9,
    marginBlockStart: -9,
    borderRadius: 9,
    backgroundColor: '#FF3B30',
    boxShadow: '0 0 0 4px rgba(255, 59, 48, 0.35), 0 0 26px 10px rgba(255, 59, 48, 0.55)',
    pointerEvents: 'none',
  },
  trail: {backgroundColor: 'rgba(255, 59, 48, 0.55)', boxShadow: 'none', transform: 'scale(0.6)'},
  dotAt: (x: number, y: number) => ({insetInlineStart: \`\${x}%\`, insetBlockStart: \`\${y}%\`}),
  black: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: '#000000',
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: '26px',
    colorScheme: 'dark',
  },
  notes: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: {default: 'calc((100dvh - 412px) * 16 / 9)', [NARROW]: 'none'},
    minWidth: {default: 560, [NARROW]: 0},
    alignSelf: 'center',
    paddingBlockStart: 14,
  },
  notesTop: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 32},
  h2: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 650},
  sizer: {display: 'flex', alignItems: 'center', gap: 10, width: 190, marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: 1},
  large: {fontSize: 21, lineHeight: 1},
  sizeTrack: {flexGrow: 1},
  notesText: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    paddingBlockStart: 6,
    paddingBlockEnd: 24,
  },
  note: (size: number) => ({
    margin: 0,
    marginBlockEnd: '0.6em',
    fontSize: size,
    lineHeight: 1.42,
    maxWidth: '46em',
    textWrap: 'pretty',
  }),

  // ---- right ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    height: {default: '100%', [NARROW]: 'auto'},
    paddingBlock: {default: 18, [NARROW]: 12},
    paddingInline: {default: 20, [PHONE]: 12},
    gap: 20,
    backgroundColor: {default: 'var(--color-background-surface)', [NARROW]: 'transparent'},
  },
  time: {display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 12, alignItems: 'end'},
  timeNarrow: {paddingInline: {default: 20, [PHONE]: 12}, paddingBlockStart: 12},
  elapsed: {
    fontSize: {default: 68, [NARROW]: 44},
    lineHeight: 1,
    fontWeight: 650,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  paused: {color: 'var(--color-text-disabled)'},
  timeActs: {display: 'flex', gap: 4, alignSelf: 'center'},
  timeLine: {
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBlockStart: 10,
    fontSize: 15,
    lineHeight: '22px',
    fontVariantNumeric: 'tabular-nums',
  },
  pace: {
    paddingInline: 10,
    borderRadius: 12,
    lineHeight: '24px',
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    backgroundColor: 'var(--color-accent-muted)',
  },
  paceLate: {color: 'var(--pv-late)', backgroundColor: 'var(--pv-late-soft)'},
  track: {gridColumn: '1 / -1', position: 'relative', display: 'flex', gap: 5, height: 10, marginBlockStart: 10},
  part: {
    position: 'relative',
    flexBasis: 0,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-border)',
  },
  partOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 3.5px var(--color-accent)', overflow: 'visible'},
  grow: (share: number) => ({flexGrow: share}),
  partFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 3, backgroundColor: 'var(--color-accent)'},
  partLate: {backgroundColor: 'var(--pv-late)'},
  wide: (percent: number) => ({width: \`\${percent}%\`}),
  next: {display: 'flex', flexDirection: 'column', gap: 8},
  nextTop: {display: 'flex', alignItems: 'baseline', gap: 8},
  nextName: {
    minWidth: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  nextSlide: {
    display: 'block',
    width: '100%',
    aspectRatio: '16 / 9',
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    boxShadow: '0 0 0 1px var(--color-border)',
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  over: {
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '16 / 9',
    borderRadius: 8,
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-body)',
    fontSize: 15,
  },
  talk: {display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: {default: 0, [NARROW]: 'auto'}},
  list: {
    listStyle: 'none',
    margin: 0,
    marginInline: -8,
    marginBlockStart: 4,
    padding: 0,
    flexGrow: 1,
    minHeight: 0,
    overflowY: {default: 'auto', [NARROW]: 'visible'},
  },
  line: {
    display: 'grid',
    gridTemplateColumns: '22px 1fr auto',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 36,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  lineOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 650},
  lineDone: {color: 'var(--color-text-secondary)'},
  lineName: {minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  lineTime: {color: 'var(--color-text-secondary)', fontWeight: 400},

  // ---- footer ----
  foot: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr auto 1fr', [PHONE]: 'auto auto auto 1fr'},
    alignItems: 'center',
    gap: 10,
    height: 68,
    paddingInline: {default: 20, [PHONE]: 12},
    backgroundColor: 'var(--color-background-surface)',
  },
  footMid: {display: {default: 'flex', [PHONE]: 'contents'}, alignItems: 'center', gap: 8},
  footEnd: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 14},
  move: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 48,
    minWidth: {default: 128, [PHONE]: 48},
    width: {default: 'auto', [PHONE]: '100%'},
    paddingInline: {default: 20, [PHONE]: 14},
    borderWidth: 0,
    borderRadius: 24,
    backgroundColor: {
      default: 'var(--color-border)',
      ':hover': {default: 'var(--color-border)', [HOVER]: 'var(--color-border-emphasized)'},
    },
    color: {default: 'var(--color-text-primary)', ':disabled': 'var(--color-text-disabled)'},
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 650,
    cursor: {default: 'pointer', ':disabled': 'default'},
    transitionProperty: 'transform',
    transitionDuration: {default: '100ms', [REDUCED]: '0ms'},
    transform: {default: 'none', ':active': 'scale(0.97)'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  moveMain: {
    minWidth: {default: 188, [PHONE]: 0},
    color: {default: 'var(--color-on-accent)', ':disabled': 'var(--color-text-disabled)'},
    backgroundColor: {
      default: 'var(--color-accent)',
      ':hover': {default: 'var(--color-accent)', [HOVER]: 'var(--color-accent)'},
      ':disabled': 'var(--color-border)',
    },
  },
  moveBack: {width: 'auto', justifySelf: 'start'},
  count: {fontSize: 15, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill={NIGHT} />
      <path d="M5 11 Q11 9 15 15 Q19 9 25 11 Q20 13 15 22 Q10 13 5 11 Z" fill={LIME} />
    </svg>
  );
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, [role="slider"]') !== null;
}

// ============= PAGE =============

export default function SlidePresenterView() {
  const [at, setAt] = useState(3);
  const [elapsed, setElapsed] = useState(462);
  const [isRunning, setIsRunning] = useState(true);
  const [isPointing, setIsPointing] = useState(false);
  const [isBlack, setIsBlack] = useState(false);
  const [trail, setTrail] = useState<{x: number; y: number}[]>([]);
  const [size, setSize] = useState(22);
  const notesRef = useRef<HTMLDivElement>(null);
  const isWide = useMediaQuery('(min-width: 1040px)');
  const isPhone = useMediaQuery('(max-width: 639px)');

  const slide = SLIDES[at];
  const hasNext = at < SLIDES.length - 1;
  const late = elapsed - (STARTS[at] + slide.plan);
  const early = STARTS[at] - elapsed;
  const left = TOTAL - elapsed;
  const pace = late > 0 ? \`\${clock(late)} behind\` : early > 0 ? \`\${clock(early)} ahead\` : 'On time';

  function goTo(next: number) {
    if (next < 0 || next >= SLIDES.length) return;
    setAt(next);
    setTrail([]);
    setIsBlack(false);
    notesRef.current?.scrollTo({top: 0});
  }

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setElapsed(seconds => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey) return;
      const isOnButton = event.target instanceof HTMLButtonElement;
      const key = event.key.toLowerCase();
      if (key === 'arrowright' || key === 'pagedown' || (key === ' ' && !isOnButton)) goTo(at + 1);
      else if (key === 'arrowleft' || key === 'pageup') goTo(at - 1);
      else if (key === 'l') setIsPointing(value => !value);
      else if (key === 'b') setIsBlack(value => !value);
      else if (key === 'p') setIsRunning(value => !value);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function point(event: ReactPointerEvent<HTMLDivElement>) {
    if (!isPointing) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const spot = {
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    };
    setTrail(all => [...all.slice(-4), spot]);
  }

  const time = (
    <section aria-label="Time" {...stylex.props(s.time, !isWide && s.timeNarrow)}>
      <span role="timer" aria-label="Time so far" {...stylex.props(s.elapsed, !isRunning && s.paused)}>
        {clock(elapsed)}
      </span>
      <span {...stylex.props(s.timeActs)}>
        <IconButton
          label="Start over"
          tooltip="Start over"
          variant="ghost"
          size="lg"
          icon={<Icon icon={RotateCcwIcon} size="sm" />}
          onClick={() => {
            setElapsed(0);
            goTo(0);
          }}
        />
        <Button
          label={isRunning ? 'Pause' : 'Go'}
          size="lg"
          icon={<Icon icon={isRunning ? PauseIcon : PlayIcon} size="sm" color="inherit" />}
          onClick={() => setIsRunning(!isRunning)}
        />
      </span>
      <span {...stylex.props(s.track)} aria-hidden="true">
        {SLIDES.map((item, i) => {
          const share = Math.min(1, Math.max(0, (elapsed - STARTS[i]) / item.plan));
          return (
            <span key={item.title} {...stylex.props(s.part, s.grow(item.plan), i === at && s.partOn)}>
              <span {...stylex.props(s.partFill, s.wide(share * 100), late > 0 && i >= at && s.partLate)} />
            </span>
          );
        })}
      </span>
      <span {...stylex.props(s.timeLine)}>
        <span>{left >= 0 ? \`\${clock(left)} left of 20 minutes\` : \`\${clock(left)} over 20 minutes\`}</span>
        <span {...stylex.props(s.pace, late > 0 && s.paceLate)}>{pace}</span>
      </span>
    </section>
  );

  const screen = (
    <div
      {...stylex.props(s.screen, isPointing && s.pointing)}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setTrail([])}>
      <Slide index={at} />
      {isPointing &&
        !isBlack &&
        trail.map((spot, i) => (
          <span key={i} {...stylex.props(s.dot, s.dotAt(spot.x, spot.y), i < trail.length - 1 && s.trail)} />
        ))}
      {isBlack && (
        <div {...stylex.props(s.black)}>
          The room sees a black screen
          <Button label="Show the slide" onClick={() => setIsBlack(false)} />
        </div>
      )}
    </div>
  );

  const notes = (
    <section aria-label="Notes" {...stylex.props(s.notes)}>
      <div {...stylex.props(s.notesTop)}>
        <h2 {...stylex.props(s.h2)}>Notes</h2>
        <span {...stylex.props(s.sizer)}>
          <span aria-hidden="true" {...stylex.props(s.small)}>
            A
          </span>
          <span {...stylex.props(s.sizeTrack)}>
            <Slider
              label="Note size"
              isLabelHidden
              min={16}
              max={36}
              step={2}
              value={size}
              valueDisplay="none"
              onChange={(value: number) => setSize(value)}
            />
          </span>
          <span aria-hidden="true" {...stylex.props(s.large)}>
            A
          </span>
        </span>
      </div>
      <div ref={notesRef} tabIndex={-1} {...stylex.props(s.notesText)}>
        {slide.notes.map(note => (
          <p key={note} {...stylex.props(s.note(size))}>
            {note}
          </p>
        ))}
      </div>
    </section>
  );

  const next = (
    <section aria-label="Next slide" {...stylex.props(s.next)}>
      <div {...stylex.props(s.nextTop)}>
        <h2 {...stylex.props(s.h2)}>Next</h2>
        {hasNext && <span {...stylex.props(s.nextName)}>{SLIDES[at + 1].title}</span>}
      </div>
      {hasNext ? (
        <button
          type="button"
          aria-label={\`Go to \${SLIDES[at + 1].title}\`}
          {...stylex.props(s.nextSlide)}
          onClick={() => goTo(at + 1)}>
          <Slide index={at + 1} />
        </button>
      ) : (
        <div {...stylex.props(s.over)}>That was the last slide</div>
      )}
    </section>
  );

  const talk = (
    <section aria-label="The whole talk" {...stylex.props(s.talk)}>
      <h2 {...stylex.props(s.h2)}>The whole talk</h2>
      <ol {...stylex.props(s.list)}>
        {SLIDES.map((item, i) => (
          <li key={item.title}>
            <button
              type="button"
              aria-current={i === at ? 'true' : undefined}
              {...stylex.props(s.line, i < at && s.lineDone, i === at && s.lineOn)}
              onClick={() => goTo(i)}>
              <span>{i + 1}</span>
              <span {...stylex.props(s.lineName)}>{item.title}</span>
              <span {...stylex.props(s.lineTime)}>{clock(STARTS[i])}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>Kestrel Series B</h1>
              </div>
              <span {...stylex.props(s.room)}>{isBlack ? 'Black screen' : 'On screen in Room 4'}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="On screen" isScrollable={!isWide}>
            {!isWide && time}
            <div {...stylex.props(s.main)}>
              {screen}
              {notes}
            </div>
            {!isWide && (
              <div {...stylex.props(s.side)}>
                {next}
                {talk}
              </div>
            )}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={404} padding={0} isScrollable={false} role="complementary" label="Time and next slide">
              <div {...stylex.props(s.side)}>
                {time}
                {next}
                {talk}
              </div>
            </LayoutPanel>
          ) : undefined
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <div {...stylex.props(s.foot)}>
              <button
                type="button"
                aria-label="Previous slide"
                disabled={at === 0}
                {...stylex.props(s.move, s.moveBack)}
                onClick={() => goTo(at - 1)}>
                <Icon icon={ArrowLeftIcon} size="md" color="inherit" />
                {!isPhone && 'Back'}
              </button>
              <div {...stylex.props(s.footMid)}>
                <ToggleButton
                  label="Pointer"
                  size="lg"
                  tooltip="Pointer (L)"
                  isIconOnly={isPhone}
                  isPressed={isPointing}
                  icon={<Icon icon={PointerIcon} size="sm" color="inherit" />}
                  onPressedChange={value => {
                    setIsPointing(value);
                    setTrail([]);
                  }}
                />
                <ToggleButton
                  label="Black screen"
                  size="lg"
                  tooltip="Black screen (B)"
                  isIconOnly={isPhone}
                  isPressed={isBlack}
                  icon={<Icon icon={MonitorOffIcon} size="sm" color="inherit" />}
                  onPressedChange={setIsBlack}
                />
              </div>
              <div {...stylex.props(s.footEnd)}>
                {!isPhone && (
                  <span {...stylex.props(s.count)}>
                    {at + 1} of {SLIDES.length}
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Next slide"
                  disabled={!hasNext}
                  {...stylex.props(s.move, s.moveMain)}
                  onClick={() => goTo(at + 1)}>
                  Next
                  <Icon icon={ArrowRightIcon} size="md" color="inherit" />
                </button>
              </div>
            </div>
          </LayoutFooter>
        }
      />
    </div>
  );
}
`;export{e as default};