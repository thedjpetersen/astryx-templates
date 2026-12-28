var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pylon, a second screen for a basketball game that you can pull back in time.
 *
 * Frame: score | the court, with every shot so far | plays or players | a dock
 * that holds the whole game as one line: who was likely to win, minute by minute.
 *
 * Drag that line with a thumb and everything above it goes back to that moment:
 * the score, the shots, the plays, each player's points. Let it run and it plays
 * forward to now. Tap a player to see only their shots.
 *
 * Responsive contract: one 430px column at every width, full height. The court
 * scales with the column; the plays scroll between court and dock.
 *
 * Color policy: tokens and two team colors.
 *
 * Fixture policy: a seeded script writes the game once. It is fixed at 84 to 81
 * with 6:42 left. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {PauseIcon, PlayIcon, XIcon} from 'lucide-react';

import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const PALETTE = {
  '--stage': 'light-dark(#FFFFFF, #111318)',
  '--page': 'light-dark(#ECEDF1, #1A1D24)',
  '--t0': 'light-dark(#E2481D, #FF7A4F)',
  '--t0-text': 'light-dark(#C0380F, #FF8E69)',
  '--t1': 'light-dark(#14679E, #57B4F2)',
  '--t1-text': 'light-dark(#115A8B, #74C2F6)',
  '--floor': 'light-dark(#F0D9B8, #3A2D20)',
  '--floor-2': 'light-dark(#EBD0A9, #43341F)',
  '--line': 'light-dark(#FFFFFF, #8D7658)',
  '--live': 'light-dark(#C8102E, #FF5A6E)',
  '--color-accent': 'light-dark(#1A1D26, #F0F2F7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14171E)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= THE GAME =============

type Side = 0 | 1;

interface Player {
  id: string;
  side: Side;
  number: number;
  name: string;
}

const TEAMS = [
  {city: 'Phoenix', name: 'Cinder', quarters: [26, 22, 24, 12]},
  {city: 'Seattle', name: 'Squall', quarters: [23, 25, 23, 10]},
];

const PLAYERS: Player[] = [
  {id: 'p1', side: 0, number: 7, name: 'Imani Cole'},
  {id: 'p2', side: 0, number: 23, name: 'Rae Whitlock'},
  {id: 'p3', side: 0, number: 11, name: 'Tova Lindqvist'},
  {id: 'p4', side: 0, number: 32, name: 'Bea Okonkwo'},
  {id: 'p5', side: 0, number: 4, name: 'Mina Sato'},
  {id: 's1', side: 1, number: 10, name: 'Dani Reyes'},
  {id: 's2', side: 1, number: 3, name: 'Kit Abara'},
  {id: 's3', side: 1, number: 44, name: 'Joss Hale'},
  {id: 's4', side: 1, number: 15, name: 'Priya Nair'},
  {id: 's5', side: 1, number: 21, name: 'Lena Fox'},
];

interface Play {
  /** Seconds since the tip. */
  at: number;
  side: Side;
  player: Player;
  points: 0 | 1 | 2 | 3;
  tries: 1 | 2 | 3;
  x: number;
  y: number;
  score: [number, number];
}

const QUARTER = 720;
const GAME = QUARTER * 4;
const NOW = QUARTER * 3 + 318;

/** The whole game, written once from a fixed seed so it is the same every time. */
const PLAYS: Play[] = (() => {
  let seed = 20260711;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const plays: Play[] = [];
  const score: [number, number] = [0, 0];
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const drafts: {side: Side; tries: 1 | 2 | 3; isMade: boolean}[] = [];
    for (const side of [0, 1] as Side[]) {
      const target = TEAMS[side].quarters[quarter];
      const threes = Math.min(Math.floor(target / 7), 3);
      const rest = target - threes * 3;
      const frees = rest % 2 === 0 ? 2 : 1;
      const twos = (rest - frees) / 2;
      for (let i = 0; i < threes; i += 1) drafts.push({side, tries: 3, isMade: true});
      for (let i = 0; i < twos; i += 1) drafts.push({side, tries: 2, isMade: true});
      for (let i = 0; i < frees; i += 1) drafts.push({side, tries: 1, isMade: true});
      for (let i = 0; i < Math.round((threes + twos) * 0.9); i += 1) drafts.push({side, tries: i % 5 < 2 ? 3 : 2, isMade: false});
    }
    for (let i = drafts.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      [drafts[i], drafts[j]] = [drafts[j], drafts[i]];
    }
    const span = quarter === 3 ? NOW - QUARTER * 3 : QUARTER;
    drafts.forEach((draft, i) => {
      const at = Math.round(quarter * QUARTER + ((i + 0.35 + next() * 0.5) / drafts.length) * span);
      const five = PLAYERS.filter(each => each.side === draft.side);
      const player = five[Math.min(4, Math.floor(Math.pow(next(), 1.5) * 5))];
      const turn = (next() - 0.5) * (draft.tries === 3 ? 2.1 : 2.7);
      const reach = draft.tries === 3 ? 24.4 + next() * 2.6 : draft.tries === 1 ? 13.8 : 2 + next() * 15;
      const y = draft.tries === 1 ? 25 : Math.max(2.5, Math.min(47.5, 25 + Math.sin(turn) * reach));
      const depth = draft.tries === 1 ? 19 : 5.2 + Math.max(-1, Math.cos(turn) * reach);
      const points = (draft.isMade ? draft.tries : 0) as Play['points'];
      score[draft.side] += points;
      plays.push({at, side: draft.side, player, points, tries: draft.tries, x: draft.side === 0 ? depth : 94 - depth, y, score: [score[0], score[1]]});
    });
  }
  return plays;
})();

const scoreAt = (at: number): [number, number] => {
  let score: [number, number] = [0, 0];
  for (const play of PLAYS) {
    if (play.at > at) break;
    score = play.score;
  }
  return score;
};

/** Phoenix's chance to win: the lead counts for more as time runs out. */
function chanceAt(at: number): number {
  const score = scoreAt(at);
  const minutesLeft = (GAME - at) / 60;
  return 1 / (1 + Math.exp(-(score[0] - score[1]) / (1.15 * Math.sqrt(minutesLeft + 0.4))));
}

const quarterOf = (at: number) => Math.min(3, Math.floor(at / QUARTER));
function clockAt(at: number): string {
  const left = QUARTER - (at - quarterOf(at) * QUARTER);
  return \`\${Math.floor(left / 60)}:\${String(Math.round(left % 60)).padStart(2, '0')}\`;
}
const surname = (player: Player) => player.name.split(' ').slice(1).join(' ');

function describe(play: Play): string {
  if (play.tries === 1) return play.points ? 'makes the free throw' : 'misses the free throw';
  const reach = Math.hypot(play.y - 25, (play.side === 0 ? play.x : 94 - play.x) - 5.2);
  if (play.tries === 3) return play.points ? 'hits a three' : 'misses from three';
  if (reach < 5) return play.points ? 'scores at the rim' : 'misses at the rim';
  return \`\${play.points ? 'hits' : 'misses'} from \${Math.round(reach)} feet\`;
}

/** A streak worth saying out loud, looking back over the last few baskets. */
function runAt(at: number): string {
  const made = PLAYS.filter(play => play.at <= at && play.points > 0);
  for (let size = 7; size >= 3; size -= 1) {
    const last = made.slice(-size);
    if (last.length < size) continue;
    const sums = [0, 1].map(side => last.reduce((sum, play) => sum + (play.side === side ? play.points : 0), 0));
    const lead = sums[0] > sums[1] ? 0 : 1;
    if (sums[lead] >= 7 && sums[1 - lead] <= 2) return \`\${TEAMS[lead].name} on \${[8, 11, 18].includes(sums[lead]) ? 'an' : 'a'} \${sums[lead]} to \${sums[1 - lead]} run\`;
  }
  const score = scoreAt(at);
  if (score[0] === score[1]) return 'All square';
  const lead = score[0] > score[1] ? 0 : 1;
  return \`\${TEAMS[lead].name} by \${Math.abs(score[0] - score[1])}\`;
}

// ============= COURT =============

const c = stylex.create({
  court: {display: 'block', width: '100%', height: 'auto', borderRadius: '14px'},
  shot: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {
      default: stylex.keyframes({from: {transform: 'scale(2.6)', opacity: 0}, to: {transform: 'none'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'ease-out',
  },
});

function Court({plays, focus}: {plays: Play[]; focus: string | null}) {
  const last = plays[plays.length - 1];
  return (
    <svg
      viewBox="0 0 94 50"
      role="img"
      aria-label={\`\${plays.filter(play => play.points > 0 && play.tries > 1).length} shots made of \${plays.filter(play => play.tries > 1).length}\`}
      {...stylex.props(c.court)}>
      <rect width="94" height="50" fill="var(--floor)" />
      {Array.from({length: 8}, (_, i) => (
        <rect key={i} y={i * 6.25} width="94" height="3.125" fill="var(--floor-2)" opacity="0.6" />
      ))}
      <rect x="0" y="17" width="19" height="16" fill="var(--t0)" opacity="0.3" />
      <rect x="75" y="17" width="19" height="16" fill="var(--t1)" opacity="0.3" />
      <g fill="none" stroke="var(--line)" strokeWidth="0.450">
        <path d="M47 0V50M0 17H19V33H0M94 17H75V33H94M19 19a6 6 0 0 1 0 12M75 19a6 6 0 0 0 0 12" />
        <circle cx="47" cy="25" r="6" />
        <circle cx="47" cy="25" r="2" />
        <path d="M0 3H14A23.750 23.750 0 0 1 14 47H0M94 3H80A23.750 23.750 0 0 0 80 47H94" />
        <circle cx="5.200" cy="25" r="0.900" stroke="var(--t0)" strokeWidth="0.600" />
        <circle cx="88.800" cy="25" r="0.900" stroke="var(--t1)" strokeWidth="0.600" />
      </g>
      {plays
        .filter(play => play.tries > 1)
        .map(play => {
          const isOff = focus != null && play.player.id !== focus;
          const isLast = play === last;
          return (
            <g key={\`\${play.at}-\${play.player.id}\`} opacity={isOff ? 0.1 : 1}>
              <g {...stylex.props(c.shot)}>
                {isLast && <circle cx={play.x} cy={play.y} r="2.700" fill={\`var(--t\${play.side})\`} opacity="0.35" />}
                {play.points > 0 ? (
                  <circle cx={play.x} cy={play.y} r="1.150" fill={\`var(--t\${play.side})\`} stroke="var(--stage)" strokeWidth="0.300" />
                ) : (
                  <path
                    d={\`M\${play.x - 0.8} \${play.y - 0.8}l1.6 1.6m0-1.6l-1.6 1.6\`}
                    stroke={\`var(--t\${play.side})\`}
                    strokeWidth="0.420"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                )}
              </g>
            </g>
          );
        })}
    </svg>
  );
}

function Crest({side, size}: {side: Side; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      {side === 0 ? (
        <>
          <circle cx="18" cy="18" r="18" fill="#E2481D" />
          <path d="M18 5c1 6 8 8 8 16a8 8 0 0 1-16 1c-.300-4 2-6 3-9 1 2 2 3 3.500 3.500C15.500 12 16 8 18 5Z" fill="#FFD9A0" />
          <path d="M18.500 18c.500 3 3.500 4 3 7.500a3.800 3.800 0 0 1-7.500-.500c0-3 3-4 4.500-7Z" fill="#E2481D" />
        </>
      ) : (
        <>
          <circle cx="18" cy="18" r="18" fill="#14679E" />
          <path
            d="M7 15c4-5 8-5 12-2s7 3 10 0M7 21.500c4-5 8-5 12-2s7 3 10 0M10 27.500c3-3 6-3 9-1s5 2 7 .500"
            fill="none"
            stroke="#CBEBFF"
            strokeWidth="2.800"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

// ============= GAME LINE =============

const W = 358;
const TOP = 6;
const TALL = 78;
const xAt = (at: number) => 4 + (at / GAME) * (W - 8);
const yAt = (chance: number) => TOP + (1 - chance) * TALL;
const LINE = Array.from({length: Math.floor(NOW / 18) + 1}, (_, i) => i * 18)
  .concat(NOW)
  .map((at, i) => \`\${i === 0 ? 'M' : 'L'}\${xAt(at).toFixed(1)} \${yAt(chanceAt(at)).toFixed(1)}\`)
  .join('');
const MID = yAt(0.5);
const AREA = \`\${LINE}V\${MID}H\${xAt(0)}Z\`;

const g = stylex.create({
  strip: {
    touchAction: 'none',
    userSelect: 'none',
    cursor: 'ew-resize',
    borderRadius: '14px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  svg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
});

function GameLine({at, onScrub}: {at: number; onScrub: (at: number) => void}) {
  const box = useRef<HTMLDivElement | null>(null);
  const fromPointer = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const to = ((x - 4) / (W - 8)) * GAME;
    onScrub(to > NOW - 40 ? NOW : Math.max(0, Math.round(to)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to: Record<string, number> = {
      ArrowLeft: at - 24,
      ArrowRight: at + 24,
      PageUp: (quarterOf(at) + 1) * QUARTER,
      PageDown: (Math.ceil(at / QUARTER) - 1) * QUARTER,
      Home: 0,
      End: NOW,
    };
    if (to[event.key] == null) return;
    event.preventDefault();
    onScrub(Math.max(0, Math.min(NOW, to[event.key])));
  };
  const x = xAt(at);
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Moment in the game"
      aria-valuemin={0}
      aria-valuemax={NOW}
      aria-valuenow={at}
      aria-valuetext={\`Quarter \${quarterOf(at) + 1}, \${clockAt(at)} left, Phoenix \${scoreAt(at)[0]}, Seattle \${scoreAt(at)[1]}\`}
      {...stylex.props(g.strip)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        fromPointer(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) fromPointer(event);
      }}>
      <svg viewBox={\`0 0 \${W} 108\`} aria-hidden="true" {...stylex.props(g.svg)}>
        <defs>
          <clipPath id="py-above">
            <rect x="0" y="0" width={W} height={MID} />
          </clipPath>
          <clipPath id="py-below">
            <rect x="0" y={MID} width={W} height="60" />
          </clipPath>
          <clipPath id="py-past">
            <rect x="0" y="0" width={x} height="108" />
          </clipPath>
        </defs>
        {[1, 2, 3].map(quarter => (
          <path key={quarter} d={\`M\${xAt(quarter * QUARTER)} \${TOP}V\${TOP + TALL}\`} stroke="var(--color-border-emphasized)" strokeDasharray="2 4" />
        ))}
        <path d={\`M4 \${MID}H\${W - 4}\`} stroke="var(--color-border-emphasized)" />
        {[false, true].map(isPast => (
          <g key={String(isPast)} clipPath={isPast ? 'url(#py-past)' : undefined} opacity={isPast ? 1 : 0.28}>
            <path d={AREA} fill="var(--t0)" opacity="0.28" clipPath="url(#py-above)" />
            <path d={AREA} fill="var(--t1)" opacity="0.28" clipPath="url(#py-below)" />
            <path d={LINE} fill="none" stroke="var(--t0)" strokeWidth="2.500" strokeLinejoin="round" clipPath="url(#py-above)" />
            <path d={LINE} fill="none" stroke="var(--t1)" strokeWidth="2.500" strokeLinejoin="round" clipPath="url(#py-below)" />
          </g>
        ))}
        {[0, 1, 2, 3].map(quarter => (
          <text
            key={quarter}
            x={xAt((quarter + 0.5) * QUARTER)}
            y="102"
            textAnchor="middle"
            fontSize="12"
            fontWeight={quarterOf(at) === quarter ? 700 : 500}
            fill={quarterOf(at) === quarter ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
            Q{quarter + 1}
          </text>
        ))}
        <path d={\`M\${x} \${TOP - 4}V\${TOP + TALL + 4}\`} stroke="var(--color-text-primary)" strokeWidth="2" strokeLinecap="round" />
        <circle
          cx={x}
          cy={yAt(chanceAt(at))}
          r="9"
          fill={chanceAt(at) >= 0.5 ? 'var(--t0)' : 'var(--t1)'}
          stroke="var(--stage)"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  board: {
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    paddingInline: '20px',
    paddingBlockStart: 'max(14px, env(safe-area-inset-top))',
    paddingBlockEnd: '4px',
  },
  team: {display: 'flex', flexDirection: 'column', gap: '2px'},
  teamEnd: {alignItems: 'flex-end'},
  teamName: {display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', lineHeight: '26px', fontWeight: 650},
  score: {margin: 0, fontSize: '76px', lineHeight: '72px', fontWeight: 800, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  middle: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', paddingBlockStart: '22px'},
  clock: {fontSize: '22px', lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  live: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 700,
    color: 'var(--live)',
  },
  liveDot: {width: '8px', height: '8px', borderRadius: '4px', backgroundColor: 'var(--live)'},
  back: {color: 'var(--color-text-secondary)', fontWeight: 500},
  run: {margin: 0, textAlign: 'center', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', paddingBlockEnd: '10px', flexShrink: 0},
  courtWrap: {paddingInline: '16px', flexShrink: 0},
  tabs: {display: 'flex', alignItems: 'center', minHeight: '48px', gap: '8px', paddingInline: '16px', paddingBlockStart: '10px', flexShrink: 0},
  segment: {height: '40px'},
  plays: {margin: 0, padding: 0, listStyleType: 'none', paddingBlock: '4px 12px'},
  play: {
    display: 'grid',
    gridTemplateColumns: '62px 24px 1fr auto',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    minHeight: '48px',
    paddingInline: '20px',
    fontSize: '15px',
    lineHeight: '20px',
    outlineOffset: '-2px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  playTime: {whiteSpace: 'nowrap', fontSize: '13px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  playMiss: {color: 'var(--color-text-secondary)'},
  playName: {fontWeight: 650},
  playScore: {fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  player: {
    display: 'grid',
    gridTemplateColumns: '34px 1fr 56px 36px',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    minHeight: '52px',
    paddingInline: '20px',
    outlineOffset: '-2px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  playerOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  jersey: {
    display: 'grid',
    placeItems: 'center',
    width: '34px',
    height: '34px',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: 750,
    color: 'var(--stage)',
    fontVariantNumeric: 'tabular-nums',
  },
  playerName: {fontSize: '16px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  shots: {textAlign: 'end'},
  points: {fontSize: '20px', fontWeight: 750, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  empty: {paddingInline: '20px', paddingBlock: '20px'},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(12px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  dockHead: {display: 'flex', alignItems: 'center', gap: '8px', minHeight: '44px', paddingInlineStart: '4px', marginBlockEnd: '6px'},
  chance: {fontSize: '16px', lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  toLive: {
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 650,
    color: 'var(--live)',
    backgroundColor: 'var(--color-overlay-hover)',
  },
});

// ============= PAGE =============

export default function MobileGamedayTracker() {
  const [at, setAt] = useState(NOW);
  const [isPlaying, setIsPlaying] = useState(false);
  const [view, setView] = useState('plays');
  const [focus, setFocus] = useState<string | null>(null);
  const scroller = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => setAt(now => Math.min(NOW, now + 8)), 90);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const isLive = at >= NOW;
  if (isLive && isPlaying) setIsPlaying(false);

  const sofar = PLAYS.filter(play => play.at <= at);
  const score = scoreAt(at);
  const chance = chanceAt(at);
  const ahead: Side = chance >= 0.5 ? 0 : 1;
  const odds = Math.round((ahead === 0 ? chance : 1 - chance) * 100);
  const player = PLAYERS.find(each => each.id === focus);
  const feed = [...sofar].reverse().filter(play => focus == null || play.player.id === focus);
  const count = feed.length;

  useEffect(() => {
    if (view === 'plays') scroller.current?.scrollTo({top: 0});
  }, [count, view]);

  const rows = PLAYERS.map(each => {
    const mine = sofar.filter(play => play.player.id === each.id);
    return {
      player: each,
      points: mine.reduce((sum, play) => sum + play.points, 0),
      made: mine.filter(play => play.tries > 1 && play.points > 0).length,
      shots: mine.filter(play => play.tries > 1).length,
    };
  }).sort((a, b) => b.points - a.points || b.shots - a.shots);

  const scrub = (to: number) => {
    setIsPlaying(false);
    setAt(to);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(s.board)}>
          <div {...stylex.props(s.team)}>
            <span {...stylex.props(s.teamName)}>
              <Crest side={0} size={26} />
              {TEAMS[0].name}
            </span>
            <span {...stylex.props(s.score)} style={{color: 'var(--t0-text)', opacity: score[0] < score[1] ? 0.6 : 1}}>
              {score[0]}
            </span>
          </div>
          <div {...stylex.props(s.middle)}>
            <Heading level={1} xstyle={s.clock}>
              Q{quarterOf(at) + 1} {clockAt(at)}
            </Heading>
            {isLive ? (
              <span {...stylex.props(s.live)}>
                <span {...stylex.props(s.liveDot)} />
                Live
              </span>
            ) : (
              <span {...stylex.props(s.live, s.back)}>{Math.max(1, Math.round((NOW - at) / 60))} min back</span>
            )}
          </div>
          <div {...stylex.props(s.team, s.teamEnd)}>
            <span {...stylex.props(s.teamName)}>
              {TEAMS[1].name}
              <Crest side={1} size={26} />
            </span>
            <span {...stylex.props(s.score)} style={{color: 'var(--t1-text)', opacity: score[1] < score[0] ? 0.6 : 1}}>
              {score[1]}
            </span>
          </div>
        </header>
        <p {...stylex.props(s.run)}>{runAt(at)}</p>

        <div {...stylex.props(s.courtWrap)}>
          <Court plays={sofar} focus={focus} />
        </div>

        <div {...stylex.props(s.tabs)}>
          {player ? (
            <>
              <span {...stylex.props(s.jersey)} style={{backgroundColor: \`var(--t\${player.side})\`}}>
                {player.number}
              </span>
              <span {...stylex.props(shell.grow, s.playerName)}>{player.name}’s shots</span>
              <IconButton
                label="Show everyone"
                variant="ghost"
                icon={<Icon icon={XIcon} size="md" />}
                xstyle={shell.round}
                onClick={() => setFocus(null)}
              />
            </>
          ) : (
            <SegmentedControl label="Show" layout="fill" value={view} onChange={setView} style={{width: '100%'}}>
              <SegmentedControlItem value="plays" label="Plays" xstyle={s.segment} />
              <SegmentedControlItem value="players" label="Players" xstyle={s.segment} />
            </SegmentedControl>
          )}
        </div>

        <main ref={scroller} {...stylex.props(shell.scroll)}>
          {view === 'plays' || player ? (
            feed.length > 0 ? (
              <ol {...stylex.props(s.plays)}>
                {feed.map(play => (
                  <li key={\`\${play.at}-\${play.player.id}\`}>
                    <button type="button" {...stylex.props(shell.tap, s.play)} onClick={() => scrub(play.at)}>
                      <span {...stylex.props(s.playTime)}>
                        Q{quarterOf(play.at) + 1} {clockAt(play.at)}
                      </span>
                      <Crest side={play.side} size={24} />
                      <span {...stylex.props(play.points === 0 && s.playMiss)}>
                        <span {...stylex.props(play.points > 0 && s.playName)}>{surname(play.player)}</span> {describe(play)}
                      </span>
                      <span {...stylex.props(s.playScore)}>{play.points > 0 ? \`\${play.score[0]}–\${play.score[1]}\` : ''}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p {...stylex.props(shell.note, s.empty)}>{player ? \`\${player.name} hasn’t shot yet.\` : 'Tip-off. Drag forward to start the game.'}</p>
            )
          ) : (
            <div {...stylex.props(s.plays)}>
              {rows.map(row => (
                <button
                  key={row.player.id}
                  type="button"
                  aria-label={\`\${row.player.name}, \${row.points} points, \${row.made} of \${row.shots} shots\`}
                  {...stylex.props(shell.tap, s.player)}
                  onClick={() => setFocus(row.player.id)}>
                  <span {...stylex.props(s.jersey)} style={{backgroundColor: \`var(--t\${row.player.side})\`}}>
                    {row.player.number}
                  </span>
                  <span {...stylex.props(s.playerName)}>{row.player.name}</span>
                  <span {...stylex.props(shell.note, s.shots)}>
                    {row.made} of {row.shots}
                  </span>
                  <span {...stylex.props(s.points)}>{row.points}</span>
                </button>
              ))}
            </div>
          )}
        </main>

        <footer {...stylex.props(s.dock)}>
          <div {...stylex.props(s.dockHead)}>
            <span {...stylex.props(shell.grow, s.chance)}>
              {odds === 50 ? (
                'Anyone’s game'
              ) : (
                <>
                  <span style={{color: \`var(--t\${ahead}-text)\`}}>{odds}%</span> {TEAMS[ahead].name} win
                </>
              )}
            </span>
            {!isLive && (
              <button type="button" {...stylex.props(shell.tap, s.toLive)} onClick={() => scrub(NOW)}>
                Go live
              </button>
            )}
            <IconButton
              label={isPlaying ? 'Pause' : isLive ? 'Watch the game again' : 'Play from here'}
              variant="secondary"
              icon={<Icon icon={isPlaying ? PauseIcon : PlayIcon} size="md" fill="currentColor" />}
              xstyle={shell.round}
              onClick={() => {
                if (isLive) setAt(0);
                setIsPlaying(!isPlaying);
              }}
            />
          </div>
          <GameLine at={at} onScrub={scrub} />
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};