var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live Activity Widgets: three apps reporting to one phone, and a clock you can
 * drag. A ramen delivery, the end of a close game, and a focus timer share the
 * same twenty-one minutes.
 *
 * Frame: a 392px phone beside a 380px timeline. One value, the minute, drives
 * the phone clock, all three widgets, the island, and the list of moments.
 * Switch to the home screen to see the same activity shrunk into the island;
 * tap the island to open it.
 *
 * Responsive contract:
 * - >900px: phone and timeline side by side, centered.
 * - <=900px: the phone loses its case and fills the width; the timeline follows.
 *
 * Fixture policy: fixed data. The clock is a number you move, never the real one.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {
  CalendarIcon,
  CameraIcon,
  CloudSunIcon,
  ImageIcon,
  MailIcon,
  MapIcon,
  MessageCircleIcon,
  MusicIcon,
  PhoneIcon,
  RotateCcwIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= STORY =============

type App = 'skillet' | 'courtside' | 'tidepool';

const START = 9 * 60 + 34;
const LENGTH = 21;
const FOCUS_ENDS = 16;

const PICKUP = 4;
const RAIN = 9;
const CORNER = 18;
const DOOR = 20;

/** Minute, game clock, Harbor, Pioneers, what just happened. */
const PLAYS: [number, string, number, number, string][] = [
  [0, '4:10', 91, 95, 'Pioneers timeout'],
  [1.5, '3:52', 93, 95, 'Okafor drives and scores'],
  [3, '3:20', 93, 97, 'Reyes from the elbow'],
  [4.5, '2:58', 96, 97, 'Vance hits a three'],
  [6, '2:36', 98, 97, 'Okafor puts Harbor ahead'],
  [8, '1:49', 98, 99, 'Lindholm tips it in'],
  [10, '1:12', 101, 99, 'Vance hits another three'],
  [12, '0:21', 101, 101, 'Reyes ties it at the line'],
  [13.5, '0:03', 104, 101, 'Okafor, from way out'],
  [14, 'Final', 104, 101, 'Harbor win at the buzzer'],
];

const APPS: Record<App, string> = {
  skillet: 'Skillet',
  courtside: 'Courtside',
  tidepool: 'Tidepool',
};

function clockAt(minute: number): string {
  const total = Math.floor(START + minute + 1e-6);
  return \`\${Math.floor(total / 60)}:\${String(total % 60).padStart(2, '0')}\`;
}

function countdown(minutes: number): string {
  const seconds = Math.max(0, Math.round(minutes * 60));
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

interface Delivery {
  title: string;
  line: string;
  short: string;
  along: number;
  isDone: boolean;
}
function deliveryAt(minute: number): Delivery {
  const eta = minute >= RAIN ? DOOR : DOOR - 2;
  const left = Math.max(1, Math.ceil(eta - minute));
  if (minute >= DOOR) {
    return {title: 'At your door', line: 'Left on the step by Noor', short: 'Here', along: 1, isDone: true};
  }
  const along = minute <= PICKUP ? 0 : (minute - PICKUP) / (DOOR - PICKUP);
  let line = 'Noor is riding over with the ramen';
  if (minute < PICKUP) line = 'Two ramen on the stove';
  else if (minute >= CORNER) line = 'Noor is one street away';
  else if (minute >= RAIN) line = 'Rain on Pike Street, 2 minutes later';
  return {title: \`Here at \${clockAt(eta)}\`, line, short: \`\${left} min\`, along, isDone: false};
}

function playAt(minute: number) {
  let current = PLAYS[0];
  for (const play of PLAYS) if (play[0] <= minute + 1e-6) current = play;
  const [, time, home, away, text] = current;
  return {time, home, away, text, isFinal: time === 'Final'};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 900px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1D1B22, #F2EFF6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A181F)',
  '--color-background-body': 'light-dark(#F3F1EE, #121116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #36333F)',
  '--color-text-primary': 'light-dark(#1D1B22, #F2EFF6)',
  '--color-text-secondary': 'light-dark(#66616E, #A9A4B3)',
  '--color-neutral': 'light-dark(#E6E3DF, #211F27)',
  '--color-track': 'light-dark(#DBD7D1, #35323D)',
  '--color-background-muted': 'light-dark(#E6E3DF, #2A2831)',
  '--la-glass': 'light-dark(rgba(255, 252, 249, 0.86), rgba(58, 53, 72, 0.84))',
  '--la-ink': 'light-dark(#1D1B22, #F6F3FA)',
  '--la-dim': 'light-dark(#5F5966, #C2BCCD)',
  '--la-line': 'light-dark(#DDD6D0, #5B5567)',
  '--la-orange': 'light-dark(#E2570F, #FF8A47)',
  '--la-on-orange': 'light-dark(#FFFFFF, #351300)',
  '--la-orange-ink': 'light-dark(#B23F04, #FFA06B)',
  '--la-indigo': 'light-dark(#4B45D1, #8F8BFF)',
  '--la-green': 'light-dark(#16705A, #5ED3AF)',
  '--la-teal': 'light-dark(#0E7C86, #55CBD4)',
  '--la-on-indigo': 'light-dark(#FFFFFF, #16133F)',
  '--la-on-green': 'light-dark(#FFFFFF, #06281F)',
  '--la-on-teal': 'light-dark(#FFFFFF, #062A2E)',
  '--la-water': 'light-dark(#BFE6E6, #174A52)',
  '--la-water-2': 'light-dark(#A5DADC, #1D5C65)',
  '--la-sky-1': 'light-dark(#8FB9DE, #0F1330)',
  '--la-sky-2': 'light-dark(#F6C9A8, #3A2A57)',
  '--la-sun': 'light-dark(#FFF1D6, #F1E7D2)',
  '--la-ridge-1': 'light-dark(#D89B8B, #3D2F5E)',
  '--la-ridge-2': 'light-dark(#A56A78, #2B2349)',
  '--la-ridge-3': 'light-dark(#5E4263, #1A1733)',
  '--la-clock': 'light-dark(#FFFFFF, #F4EFFA)',
  '--la-label': 'light-dark(#33243A, #F4EFFA)',
  '--la-town': 'light-dark(#E4DBD3, #504A5E)',
  '--la-case': 'light-dark(#1B1A1F, #060608)',
  '--la-case-edge': 'light-dark(#3E3B45, #3A3743)',
} as CSSProperties;

/** The island is black in both schemes, so its contents use one palette. */
const islandVars = {
  '--la-ink': '#FFFFFF',
  '--la-dim': '#B3AEBD',
  '--la-line': '#3B3743',
  '--la-orange': '#FF8A47',
  '--la-on-orange': '#351300',
  '--la-orange-ink': '#FFA06B',
  '--la-indigo': '#8F8BFF',
  '--la-green': '#5ED3AF',
  '--la-teal': '#55CBD4',
  '--la-on-indigo': '#16133F',
  '--la-on-green': '#06281F',
  '--la-on-teal': '#062A2E',
  '--la-water': '#123C43',
  '--la-water-2': '#174D55',
  '--la-town': '#322E3A',
  '--color-text-primary': '#FFFFFF',
  '--color-icon-primary': '#FFFFFF',
} as CSSProperties;

const open = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.86)'},
  to: {opacity: 1, transform: 'scale(1)'},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: {default: 'row', [STACK]: 'column'},
    alignItems: 'center',
    justifyContent: 'center',
    gap: {default: 96, [STACK]: 0},
    paddingBlock: {default: 32, [STACK]: 0},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- phone ----
  phone: {
    flexShrink: 0,
    boxSizing: 'border-box',
    width: {default: 392, [STACK]: '100%'},
    height: {default: 820, [STACK]: 690},
    padding: {default: 10, [STACK]: 0},
    borderRadius: {default: 62, [STACK]: 0},
    backgroundColor: {default: 'var(--la-case)', [STACK]: 'transparent'},
    boxShadow: {
      default: 'inset 0 0 0 2px var(--la-case-edge), 0 30px 60px rgba(20, 12, 24, 0.22)',
      [STACK]: 'none',
    },
  },
  screen: {
    position: 'relative',
    isolation: 'isolate',
    height: '100%',
    overflow: 'hidden',
    borderRadius: {default: 52, [STACK]: 0},
    borderEndStartRadius: {default: 52, [STACK]: 32},
    borderEndEndRadius: {default: 52, [STACK]: 32},
    backgroundColor: 'var(--la-sky-1)',
  },
  wall: {position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1},
  lock: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    paddingInline: 12,
    paddingBlockStart: 76,
    paddingBlockEnd: 28,
  },
  date: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: '24px',
    fontWeight: 600,
    color: 'var(--la-clock)',
    textShadow: '0 1px 12px rgba(40, 20, 50, 0.35)',
  },
  clock: {
    textAlign: 'center',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 88,
    lineHeight: '92px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--la-clock)',
    textShadow: '0 2px 24px rgba(40, 20, 50, 0.3)',
  },
  stack: {marginBlockStart: 'auto', display: 'grid', gap: 8},
  bar: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 9,
    marginInline: 'auto',
    width: 128,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'var(--la-clock)',
  },
  camera: {
    display: {default: 'block', [STACK]: 'none'},
    position: 'absolute',
    insetBlockStart: 14,
    insetInline: 0,
    marginInline: 'auto',
    width: 112,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#000',
  },

  // ---- widgets ----
  card: {
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    borderRadius: 26,
    paddingInline: 18,
    paddingBlock: 14,
    backgroundColor: 'var(--la-glass)',
    backdropFilter: 'blur(28px) saturate(1.4)',
    color: 'var(--la-ink)',
  },
  cardBare: {backgroundColor: 'transparent', backdropFilter: 'none', borderRadius: 30},
  row: {position: 'relative', display: 'flex', alignItems: 'center', gap: 12},
  grow: {flexGrow: 1, minWidth: 0},
  big: {
    fontSize: 21,
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
  },
  small: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--la-dim)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  mark: {display: 'block', flexShrink: 0, width: 36, height: 36},
  markSm: {width: 22, height: 22},
  markApp: {width: 60, height: 60},
  street: {display: 'block', width: '100%', height: 56, marginBlockStart: 6},
  rider: {
    transitionProperty: 'transform',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  score: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: 8,
  },
  side: {display: 'flex', alignItems: 'center', gap: 12},
  sideEnd: {justifyContent: 'flex-end'},
  points: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 38,
    lineHeight: '42px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  behind: {color: 'var(--la-dim)'},
  period: {
    textAlign: 'center',
    fontSize: 16,
    lineHeight: '20px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  play: {textAlign: 'center', marginBlockStart: 6},
  water: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    width: '100%',
    height: '100%',
    transitionProperty: 'transform',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'linear',
  },
  timer: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 34,
    lineHeight: '38px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  round: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: 48,
    height: 48,
    borderWidth: 0,
    borderRadius: 24,
    cursor: 'pointer',
    backgroundColor: 'var(--la-teal)',
    color: 'var(--la-on-teal)',
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--la-ink)'},
    transform: {default: 'none', ':active': 'scale(0.95)'},
  },

  // ---- home screen ----
  home: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    paddingInline: 24,
    paddingBlockStart: 92,
    paddingBlockEnd: 26,
  },
  statusTime: {
    position: 'absolute',
    insetBlockStart: 20,
    insetInlineStart: 30,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--la-label)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 60px)',
    justifyContent: 'space-between',
    rowGap: 20,
  },
  app: {
    display: 'grid',
    justifyItems: 'center',
    gap: 6,
    width: 60,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--la-label)',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
  },
  appTap: {
    cursor: 'pointer',
    borderRadius: 16,
    outlineOffset: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--la-clock)'},
    transform: {default: 'none', ':active': 'scale(0.94)'},
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: 60,
    height: 60,
    borderRadius: 15,
    color: '#FFFFFF',
  },
  tilePaint: (from: string, to: string) => ({backgroundImage: \`linear-gradient(170deg, \${from}, \${to})\`}),
  dock: {
    marginBlockStart: 'auto',
    marginInline: -12,
    display: 'flex',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    backdropFilter: 'blur(20px)',
  },
  island: {
    position: 'absolute',
    zIndex: 2,
    insetBlockStart: 14,
    insetInline: 0,
    marginInline: 'auto',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 218,
    height: 36,
    paddingInlineStart: 8,
    paddingInlineEnd: 14,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: '#000000',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outlineOffset: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--la-clock)'},
    transform: {default: 'none', [HOVER]: {default: 'none', ':hover': 'scale(1.03)'}},
    transitionProperty: 'transform',
    transitionDuration: '160ms',
  },
  opened: {
    position: 'absolute',
    zIndex: 2,
    insetBlockStart: 12,
    insetInline: 10,
    borderRadius: 38,
    backgroundColor: '#000000',
    paddingBlock: 6,
    transformOrigin: 'top center',
    animationName: {default: open, [REDUCED]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.2, 1, 0.3, 1)',
  },
  shade: {
    position: 'absolute',
    inset: 0,
    zIndex: 1,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'default',
  },

  // ---- timeline ----
  side2: {
    boxSizing: 'border-box',
    width: {default: 380, [STACK]: '100%'},
    maxWidth: {default: 380, [STACK]: 520},
    paddingInline: {default: 0, [STACK]: 20},
    paddingBlock: {default: 0, [STACK]: 28},
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 36, [STACK]: 28},
    lineHeight: {default: '42px', [STACK]: '34px'},
    fontWeight: 700,
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  view: {marginBlockStart: 24},
  scrub: {display: 'flex', alignItems: 'center', gap: 14, marginBlockStart: 24},
  scrubTime: {
    flexShrink: 0,
    width: 44,
    textAlign: 'end',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  moments: {listStyle: 'none', margin: 0, marginBlockStart: 20, padding: 0, marginInline: -12},
  moment: {
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: '100%',
    minHeight: 52,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    outlineOffset: -2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  momentPast: {color: 'var(--color-text-primary)'},
  momentOn: {backgroundColor: 'var(--color-background-surface)', fontWeight: 600},
  momentText: {flexGrow: 1, minWidth: 0},
  momentTime: {fontVariantNumeric: 'tabular-nums', fontWeight: 400, color: 'var(--color-text-secondary)'},
  faded: {opacity: 0.4},
});

// ============= MARKS =============

function Mark({app, xstyle}: {app: App; xstyle?: stylex.StyleXStyles}) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" {...stylex.props(s.mark, xstyle)}>
      {app === 'skillet' && (
        <>
          <rect width="36" height="36" rx="9.5" fill="var(--la-orange)" />
          <circle cx="15" cy="20" r="8.5" fill="var(--la-on-orange)" />
          <path d="m20.5 14.5 8-8" stroke="var(--la-on-orange)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="15" cy="20" r="3.4" fill="var(--la-orange)" />
        </>
      )}
      {app === 'courtside' && (
        <>
          <rect width="36" height="36" rx="9.5" fill="#4B45D1" />
          <path d="M6 36V26a12 12 0 0 1 24 0v10" fill="none" stroke="#fff" strokeWidth="2.6" />
          <circle cx="18" cy="13" r="5.4" fill="#FFB65C" />
        </>
      )}
      {app === 'tidepool' && (
        <>
          <rect width="36" height="36" rx="9.5" fill="#0E7C86" />
          <circle cx="18" cy="14" r="6" fill="#FFF3D9" />
          <path
            d="M0 22q4.5-4 9 0t9 0 9 0 9 0v4.5A9.5 9.5 0 0 1 26.5 36h-17A9.5 9.5 0 0 1 0 26.5z"
            fill="#8FE0DF"
          />
        </>
      )}
    </svg>
  );
}

function Team({team}: {team: 'harbor' | 'pioneers'}) {
  const isHarbor = team === 'harbor';
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label={isHarbor ? 'Harbor' : 'Pioneers'}
      {...stylex.props(s.mark)}>
      <circle cx="20" cy="20" r="20" fill={isHarbor ? 'var(--la-indigo)' : 'var(--la-green)'} />
      {isHarbor ? (
        <path
          d="M20 9v20M14.5 14h11M10 21c0 6 4.5 9 10 9s10-3 10-9"
          fill="none"
          stroke="var(--la-on-indigo)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path d="m7.5 28 9-15 5 8 3-4.5 8 11.5z" fill="var(--la-on-green)" />
      )}
    </svg>
  );
}

/** Solid transport glyphs; the outline set reads thin inside a filled button. */
function Transport({kind}: {kind: 'play' | 'pause'}) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path
        d={
          kind === 'play'
            ? 'M6 3.4v13.2a1 1 0 0 0 1.5.86l11-6.6a1 1 0 0 0 0-1.72l-11-6.6A1 1 0 0 0 6 3.4z'
            : 'M5 3h3.5v14H5zM11.5 3H15v14h-3.5z'
        }
      />
    </svg>
  );
}

// ============= WIDGETS =============

function DeliveryWidget({minute, isBare}: {minute: number; isBare?: boolean}) {
  const delivery = deliveryAt(minute);
  const x = 30 + delivery.along * 246;
  return (
    <div {...stylex.props(s.card, isBare && s.cardBare)}>
      <div {...stylex.props(s.row)}>
        <Mark app="skillet" />
        <div {...stylex.props(s.grow)}>
          <div {...stylex.props(s.big)}>{delivery.title}</div>
          <div {...stylex.props(s.small)}>{delivery.line}</div>
        </div>
      </div>
      <svg viewBox="0 0 320 56" aria-hidden="true" {...stylex.props(s.street)}>
        <path
          d="M0 44V26h16V14h20v30zM58 44V22l10-8 10 8v22zM92 44V8h22v36zM128 44V24h26v20zM168 44V16h14v-6h10v34zM206 44V26l12-9 12 9v18zM244 44V18h18v26z"
          fill="var(--la-town)"
        />
        <path d="M280 44V24l16-13 16 13v20z" fill="var(--la-orange)" />
        <path d="M291 44V31h10v13z" fill="var(--la-on-orange)" opacity={delivery.isDone ? 1 : 0.55} />
        <path d="M2 49h316" stroke="var(--la-line)" strokeWidth="5" strokeLinecap="round" />
        <path
          d={\`M2 49H\${delivery.isDone ? 318 : Math.max(3, x - 12)}\`}
          stroke="var(--la-orange)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {!delivery.isDone && (
          <g style={{transform: \`translateX(\${x}px)\`}} {...stylex.props(s.rider)}>
            <g
              fill="none"
              stroke="var(--la-ink)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round">
              <circle cx="-10" cy="40" r="6" fill="var(--la-line)" />
              <circle cx="10" cy="40" r="6" fill="var(--la-line)" />
              <path d="M-10 40-4 29H7l3 11M7 29l-6 10-5-10M7 29l-1-5h4" />
              <path d="M-4 26 0 16l6 8" />
            </g>
            <circle cx="2" cy="10.5" r="4.2" fill="var(--la-ink)" />
            <rect x="-17" y="13" width="13" height="12" rx="2.5" fill="var(--la-orange)" />
          </g>
        )}
      </svg>
    </div>
  );
}

function ScoreWidget({minute, isBare}: {minute: number; isBare?: boolean}) {
  const play = playAt(minute);
  const isHomeUp = play.home >= play.away;
  const isAwayUp = play.away >= play.home;
  return (
    <div {...stylex.props(s.card, isBare && s.cardBare)}>
      <div {...stylex.props(s.score)}>
        <div {...stylex.props(s.side)}>
          <Team team="harbor" />
          <span {...stylex.props(s.points, !isHomeUp && s.behind)}>{play.home}</span>
        </div>
        <div {...stylex.props(s.period)}>
          {play.isFinal ? (
            'Final'
          ) : (
            <>
              {play.time}
              <div {...stylex.props(s.small)}>4th</div>
            </>
          )}
        </div>
        <div {...stylex.props(s.side, s.sideEnd)}>
          <span {...stylex.props(s.points, !isAwayUp && s.behind)}>{play.away}</span>
          <Team team="pioneers" />
        </div>
      </div>
      <div {...stylex.props(s.small, s.play)}>{play.text}</div>
    </div>
  );
}

interface Focus {
  left: number;
  isPaused: boolean;
  toggle: () => void;
}
function FocusWidget({focus, isBare}: {focus: Focus; isBare?: boolean}) {
  const isDone = focus.left <= 0;
  const level = 1 - Math.min(1, focus.left / 25);
  return (
    <div {...stylex.props(s.card, isBare && s.cardBare)}>
      <svg
        viewBox="0 0 340 80"
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{transform: \`translateY(\${Math.round((1 - level) * 92)}%)\`}}
        {...stylex.props(s.water)}>
        <path d="M0 9q28-12 57 0t57 0 57 0 57 0 57 0 57 0V80H0z" fill="var(--la-water-2)" />
        <path d="M0 15q42 12 85 0t85 0 85 0 85 0V80H0z" fill="var(--la-water)" />
      </svg>
      <div {...stylex.props(s.row)}>
        <Mark app="tidepool" />
        <div {...stylex.props(s.grow)}>
          <div {...stylex.props(isDone ? s.big : s.timer)}>
            {isDone ? 'Come up for air' : countdown(focus.left)}
          </div>
          <div {...stylex.props(s.small)} style={{color: 'var(--la-ink)'}}>
            {isDone ? '25 minutes on the intro' : focus.isPaused ? 'Paused' : 'Write the intro'}
          </div>
        </div>
        {!isDone && (
          <button
            type="button"
            aria-label={focus.isPaused ? 'Resume focus timer' : 'Pause focus timer'}
            onClick={focus.toggle}
            {...stylex.props(s.round)}>
            <Transport kind={focus.isPaused ? 'play' : 'pause'} />
          </button>
        )}
      </div>
    </div>
  );
}

// ============= SCREENS =============

function Wallpaper() {
  return (
    <svg
      viewBox="0 0 372 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(s.wall)}>
      <defs>
        <linearGradient id="la-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--la-sky-1)" />
          <stop offset="0.62" stopColor="var(--la-sky-2)" />
        </linearGradient>
      </defs>
      <rect width="372" height="800" fill="url(#la-sky)" />
      <circle cx="286" cy="318" r="44" fill="var(--la-sun)" />
      <path d="M-60 430 40 340l70 62 82-96 96 104 60-48 110 92v400H-60z" fill="var(--la-ridge-1)" />
      <path d="M-60 520c80-70 130-20 190-64s120-20 170 18 90 0 150 24v320H-60z" fill="var(--la-ridge-2)" />
      <path d="M-60 640c100-60 190 10 280-30s130-20 230-60v280H-60z" fill="var(--la-ridge-3)" />
    </svg>
  );
}

interface HomeApp {
  label: string;
  icon: LucideIcon;
  from: string;
  to: string;
}
const HOME_APPS: HomeApp[] = [
  {label: 'Calendar', icon: CalendarIcon, from: '#F0625D', to: '#D43D43'},
  {label: 'Photos', icon: ImageIcon, from: '#B07BE0', to: '#7E4FC0'},
  {label: 'Camera', icon: CameraIcon, from: '#6C6975', to: '#45424D'},
  {label: 'Maps', icon: MapIcon, from: '#4FA873', to: '#2C7D51'},
  {label: 'Weather', icon: CloudSunIcon, from: '#5BA8E4', to: '#2F7CC0'},
];
const DOCK_APPS: HomeApp[] = [
  {label: 'Phone', icon: PhoneIcon, from: '#4DB56E', to: '#2C8A4C'},
  {label: 'Mail', icon: MailIcon, from: '#4E93EA', to: '#2B69C4'},
  {label: 'Messages', icon: MessageCircleIcon, from: '#4DB56E', to: '#2C8A4C'},
  {label: 'Music', icon: MusicIcon, from: '#EE6080', to: '#CB3459'},
];

function Tile({app}: {app: HomeApp}) {
  return (
    <span {...stylex.props(s.tile, s.tilePaint(app.from, app.to))}>
      <Icon icon={app.icon} size="lg" color="inherit" />
    </span>
  );
}

// ============= PAGE =============

export default function LiveActivityWidget() {
  const [minute, setMinute] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [view, setView] = useState('lock');
  const [shown, setShown] = useState<App>('skillet');
  const [isOpen, setIsOpen] = useState(false);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [lost, setLost] = useState(0);

  const isOver = minute >= LENGTH;

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setMinute(at => Math.min(LENGTH, at + 0.1)), 100);
    return () => window.clearInterval(id);
  }, [isPlaying]);
  useEffect(() => {
    if (isOver) setIsPlaying(false);
  }, [isOver]);

  const ran = pausedAt === null ? minute : Math.min(minute, pausedAt);
  const focus: Focus = {
    left: Math.max(0, Math.min(25, FOCUS_ENDS + lost - ran)),
    isPaused: pausedAt !== null,
    toggle: () => {
      if (pausedAt === null) setPausedAt(minute);
      else {
        setLost(was => was + Math.max(0, minute - pausedAt));
        setPausedAt(null);
      }
    },
  };

  const moments: {at: number; app: App; text: string}[] = [
    {at: PICKUP, app: 'skillet' as const, text: 'Noor picks up the ramen'},
    {at: 6, app: 'courtside' as const, text: 'Harbor take the lead'},
    {at: RAIN, app: 'skillet' as const, text: 'Rain adds two minutes'},
    {at: 14, app: 'courtside' as const, text: 'Harbor win, 104 to 101'},
    {at: FOCUS_ENDS + lost, app: 'tidepool' as const, text: 'Focus session ends'},
    {at: DOOR, app: 'skillet' as const, text: 'Dinner at the door'},
  ]
    .filter(item => item.at <= LENGTH)
    .sort((a, b) => a.at - b.at);
  const nowIndex = moments.reduce((found, item, i) => (item.at <= minute + 1e-6 ? i : found), -1);

  const short: Record<App, string> = {
    skillet: deliveryAt(minute).short,
    courtside: \`\${playAt(minute).home}\\u2013\${playAt(minute).away}\`,
    tidepool: focus.left <= 0 ? 'Done' : countdown(focus.left),
  };
  const tint: Record<App, string> = {
    skillet: 'var(--la-orange-ink)',
    courtside: 'var(--la-ink)',
    tidepool: 'var(--la-teal)',
  };
  const widget = (app: App, isBare?: boolean): ReactNode => {
    if (app === 'skillet') return <DeliveryWidget minute={minute} isBare={isBare} />;
    if (app === 'courtside') return <ScoreWidget minute={minute} isBare={isBare} />;
    return <FocusWidget focus={focus} isBare={isBare} />;
  };

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <section aria-label="Phone" {...stylex.props(s.phone)}>
        <div {...stylex.props(s.screen)}>
          <Wallpaper />
          {view === 'lock' ? (
            <div {...stylex.props(s.lock)}>
              <span aria-hidden="true" {...stylex.props(s.camera)} />
              <div {...stylex.props(s.date)}>Tuesday, June 9</div>
              <div {...stylex.props(s.clock)}>{clockAt(minute)}</div>
              <div {...stylex.props(s.stack)}>
                {widget('skillet')}
                {widget('courtside')}
                {widget('tidepool')}
              </div>
            </div>
          ) : (
            <div {...stylex.props(s.home)}>
              <span {...stylex.props(s.statusTime)}>{clockAt(minute)}</span>
              {isOpen ? (
                <>
                  <button
                    type="button"
                    aria-label="Close the island"
                    onClick={() => setIsOpen(false)}
                    {...stylex.props(s.shade)}
                  />
                  <div style={islandVars} {...stylex.props(s.opened)}>
                    {widget(shown, true)}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  aria-label={\`Open \${APPS[shown]}, \${short[shown]}\`}
                  onClick={() => setIsOpen(true)}
                  style={{...islandVars, color: tint[shown]}}
                  {...stylex.props(s.island)}>
                  <Mark app={shown} xstyle={s.markSm} />
                  {short[shown]}
                </button>
              )}
              <div {...stylex.props(s.grid)}>
                {(Object.keys(APPS) as App[]).map(app => (
                  <button
                    key={app}
                    type="button"
                    aria-pressed={shown === app}
                    onClick={() => setShown(app)}
                    {...stylex.props(s.app, s.appTap)}>
                    <Mark app={app} xstyle={s.markApp} />
                    {APPS[app]}
                  </button>
                ))}
                {HOME_APPS.map(app => (
                  <div key={app.label} {...stylex.props(s.app)}>
                    <Tile app={app} />
                    {app.label}
                  </div>
                ))}
              </div>
              <div aria-hidden="true" {...stylex.props(s.dock)}>
                {DOCK_APPS.map(app => (
                  <Tile key={app.label} app={app} />
                ))}
              </div>
            </div>
          )}
          <span aria-hidden="true" {...stylex.props(s.bar)} />
        </div>
      </section>

      <section aria-label="Timeline" {...stylex.props(s.side2)}>
        <h1 {...stylex.props(s.title)}>Dinner, a close game, and an intro to write</h1>
        <div {...stylex.props(s.view)}>
          <SegmentedControl label="Screen" value={view} onChange={setView} size="lg" layout="fill">
            <SegmentedControlItem value="lock" label="Lock screen" />
            <SegmentedControlItem value="home" label="Home screen" />
          </SegmentedControl>
        </div>
        <div {...stylex.props(s.scrub)}>
          <IconButton
            label={isPlaying ? 'Pause' : isOver ? 'Start over' : 'Play'}
            variant="primary"
            size="lg"
            icon={
              isOver ? (
                <Icon icon={RotateCcwIcon} size="sm" color="inherit" />
              ) : (
                <Transport kind={isPlaying ? 'pause' : 'play'} />
              )
            }
            onClick={() => {
              if (isOver) {
                setMinute(0);
                setLost(0);
                setPausedAt(null);
              }
              setIsPlaying(was => !was);
            }}
          />
          <Slider
            label="Time"
            isLabelHidden
            valueDisplay="none"
            width="100%"
            min={0}
            max={LENGTH}
            step={0.25}
            value={minute}
            formatValue={clockAt}
            onChange={(value: number) => {
              setIsPlaying(false);
              setMinute(value);
            }}
          />
          <span {...stylex.props(s.scrubTime)}>{clockAt(minute)}</span>
        </div>
        <ol {...stylex.props(s.moments)}>
          {moments.map((item, i) => (
            <li key={item.text}>
              <button
                type="button"
                aria-current={i === nowIndex ? 'step' : undefined}
                onClick={() => {
                  setIsPlaying(false);
                  setMinute(item.at);
                  setShown(item.app);
                }}
                {...stylex.props(s.moment, i <= nowIndex && s.momentPast, i === nowIndex && s.momentOn)}>
                <Mark app={item.app} xstyle={[s.markSm, i > nowIndex && s.faded]} />
                <span {...stylex.props(s.momentText)}>{item.text}</span>
                <span {...stylex.props(s.momentTime)}>{clockAt(item.at)}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
`;export{e as default};