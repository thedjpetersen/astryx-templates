var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Podium, running a pub quiz with one thumb while you talk.
 *
 * Frame: the question, big enough to read out | four answers, with each team's
 * beer mat landing on the one they picked | the teams as pints on a shelf, filled
 * to their score and standing in order | one button that is always the next thing
 * to do.
 *
 * Giving the answer pours two points into every team that got it, and the glasses
 * change places. Hosts slip, so anything can be taken back one step at a time.
 *
 * Responsive contract: one 430px column at every width, full height. The question
 * and the shelf scroll together; the shelf also scrolls sideways.
 *
 * Color policy: the question board is dark green in both modes. Beer is beer.
 * Everything else uses tokens and one bottle green.
 *
 * Fixture policy: one fixed night at The Dog and Duck. No clock, no chance.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, EyeOffIcon, GavelIcon, LockIcon, MinusIcon, PlusIcon, Undo2Icon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#FBF7EF, #15130F)',
  '--color-accent': 'light-dark(#1C5A41, #84D3AA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2419)',
  '--color-accent-muted': 'light-dark(#D9EBDF, #1E3B2D)',
  '--row': 'light-dark(#FFFFFF, #221F1A)',
  '--wood': 'light-dark(#B98655, #6B4A2D)',
  '--wood-low': 'light-dark(#96683C, #4B321D)',
  '--glass': 'light-dark(#8C7E66, #A99C86)',
  '--glass-fill': 'light-dark(rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0.07))',
} as CSSProperties;

// ============= PHONE =============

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
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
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
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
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
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= TONIGHT =============

interface Team {
  id: string;
  name: string;
  short: string;
  beer: string;
  beerDeep: string;
  start: number;
}

const TEAMS: Team[] = [
  {id: 'qa', name: 'Quiztina Aguilera', short: 'QA', beer: '#F0AE2E', beerDeep: '#A56400', start: 22},
  {id: 'lq', name: 'Les Quizerables', short: 'LQ', beer: '#B8472A', beerDeep: '#9A3218', start: 21},
  {id: 'aq', name: 'Agatha Quiztie', short: 'AQ', beer: '#3B2419', beerDeep: '#3B2419', start: 20},
  {id: 'bp', name: 'Beer Pressure', short: 'BP', beer: '#E07C24', beerDeep: '#A34C05', start: 19},
  {id: 'sp', name: 'The Smarty Pints', short: 'SP', beer: '#E3C44F', beerDeep: '#7A6100', start: 17},
  {id: 'tm', name: 'Tequila Mockingbird', short: 'TM', beer: '#D2527A', beerDeep: '#A82C55', start: 15},
  {id: 'lg', name: 'Let’s Get Quizzical', short: 'LG', beer: '#7A4A26', beerDeep: '#6B3D1C', start: 13},
  {id: 'uc', name: 'Universally Challenged', short: 'UC', beer: '#A8B53A', beerDeep: '#5C6600', start: 10},
];

/** An empty glass is 4 points, a full one 32. */
const EMPTY = 4;
const FULL = 32;

interface Question {
  round: number;
  number: number;
  ask: string;
  options: string[];
  right: number;
  /** What each team put, in TEAMS order. A dot is no answer. */
  picks: string;
  aside: string;
}

const QUESTIONS: Question[] = [
  {round: 3, number: 4, ask: 'Which planet has the most confirmed moons?', options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], right: 1, picks: 'BBABAB.B', aside: 'Saturn is on 274. Jupiter is a distant second.'},
  {round: 3, number: 5, ask: 'Which country grows the most coffee?', options: ['Colombia', 'Brazil', 'Vietnam', 'Ethiopia'], right: 1, picks: 'ABBBBCAB', aside: 'About a third of the world’s beans.'},
  {round: 4, number: 1, ask: 'How many hearts does an octopus have?', options: ['One', 'Two', 'Three', 'Eight'], right: 2, picks: 'CCDCCCAC', aside: 'Two for the gills, one for everything else.'},
  {round: 4, number: 2, ask: 'Which of these came first?', options: ['The fax machine', 'The telephone', 'The bicycle bell', 'The light bulb'], right: 0, picks: 'BABACBAB', aside: 'Patented in 1843, before the telephone.'},
  {round: 4, number: 3, ask: 'What is a group of flamingos called?', options: ['A blush', 'A flamboyance', 'A parade', 'A stand'], right: 1, picks: 'BBBAB.BB', aside: '“Stand” is allowed for a quiet group. Not tonight.'},
];

type Phase = 'read' | 'open' | 'locked' | 'told' | 'scores';

interface Game {
  index: number;
  phase: Phase;
  scores: Record<string, number>;
  /** Teams that just scored. */
  gained: string[];
}

const START: Game = {
  index: 0,
  phase: 'read',
  scores: Object.fromEntries(TEAMS.map(team => [team.id, team.start])),
  gained: [],
};

interface Dispute {
  id: string;
  teamId: string;
  about: string;
  claim: string;
}

const DISPUTES: Dispute[] = [
  {id: 'd1', teamId: 'tm', about: 'Question 2, who narrated Planet Earth?', claim: 'We wrote “Attenburrow”. You knew who we meant.'},
  {id: 'd2', teamId: 'bp', about: 'Question 3, name a citrus fruit', claim: 'A pineapple is citrus if you think about it.'},
];

const LETTERS = 'ABCD';

// ============= PINTS =============

const p = stylex.create({
  pour: {
    transitionProperty: 'transform',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
});

/** One pint, filled to the score. */
function Pint({team, score, height}: {team: Team; score: number; height: number}) {
  const drop = (1 - Math.max(0, Math.min(1, (score - EMPTY) / (FULL - EMPTY)))) * 66;
  const clip = \`pint-\${team.id}-\${height}\`;
  return (
    <svg viewBox="0 0 60 84" height={height} width={(height * 60) / 84} aria-hidden="true" style={{display: 'block'}}>
      <defs>
        <clipPath id={clip}>
          <path d="M6 4H54L48 78a3 3 0 0 1-3 2.500H15A3 3 0 0 1 12 78Z" />
        </clipPath>
      </defs>
      <path d="M4 2H56L50 79a4 4 0 0 1-4 3.500H14A4 4 0 0 1 10 79Z" fill="var(--glass-fill)" />
      <g clipPath={\`url(#\${clip})\`}>
        <g {...stylex.props(p.pour)} style={{transform: \`translateY(\${drop}px)\`}}>
          <rect x="0" y="12" width="60" height="80" fill={team.beer} />
          <path d="M42 14L39 84H47L52 14Z" fill="#FFFFFF" opacity="0.18" />
          <path d="M0 6c4-4 9-4 12-1 4-4 10-4 13 0 4-4 9-3 12 0 4-3 9-3 12 0 4-3 8-2 11 1V16H0Z" fill="#FFEFC9" />
        </g>
      </g>
      <path d="M4 2H56L50 79a4 4 0 0 1-4 3.500H14A4 4 0 0 1 10 79Z" fill="none" stroke="var(--glass)" strokeWidth="2.500" strokeLinejoin="round" />
      <circle cx="30" cy="54" r="13" fill="#FFFFFF" stroke={team.beerDeep} strokeWidth="2" />
      <text x="30" y="58.500" textAnchor="middle" fontSize="12" fontWeight="800" fill={team.beerDeep}>
        {team.short}
      </text>
    </svg>
  );
}

const COLUMN = 86;

const sh = stylex.create({
  scroller: {overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none', marginBlockStart: '14px'},
  shelf: {position: 'relative', height: '214px', width: \`\${COLUMN * TEAMS.length + 24}px\`},
  plank: {position: 'absolute', insetInline: 0, top: '134px', height: '10px', backgroundColor: 'var(--wood)', boxShadow: '0 3px 0 var(--wood-low)'},
  spot: {
    position: 'absolute',
    insetInlineStart: '12px',
    top: 0,
    width: \`\${COLUMN}px\`,
    height: '214px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    borderRadius: '14px',
    textAlign: 'center',
    transitionProperty: 'transform',
    transitionDuration: {default: '700ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
    outlineOffset: '-2px',
  },
  glass: {marginBlockStart: '22px'},
  plus: {
    position: 'absolute',
    top: 0,
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 800,
    color: 'var(--color-accent)',
    opacity: 0,
    transform: 'translateY(8px)',
    transitionProperty: 'opacity, transform',
    transitionDuration: '400ms',
  },
  plusOn: {opacity: 1, transform: 'none'},
  score: {marginBlockStart: '16px', fontSize: '19px', lineHeight: '24px', fontWeight: 750, fontVariantNumeric: 'tabular-nums'},
  name: {fontSize: '13px', lineHeight: '16px', color: 'var(--color-text-secondary)', paddingInline: '4px'},
});

function ranked(scores: Record<string, number>): Team[] {
  return [...TEAMS].sort((a, b) => scores[b.id] - scores[a.id]);
}

function Shelf({game, onPick}: {game: Game; onPick: (team: Team) => void}) {
  const order = ranked(game.scores);
  return (
    <div {...stylex.props(sh.scroller)}>
      <div role="group" aria-label="Teams in order" {...stylex.props(sh.shelf)}>
        <span aria-hidden="true" {...stylex.props(sh.plank)} />
        {TEAMS.map(team => {
          const rank = order.indexOf(team);
          const hasGained = game.gained.includes(team.id);
          return (
            <button
              key={team.id}
              type="button"
              aria-label={\`\${rank + 1}. \${team.name}, \${game.scores[team.id]} points. Change score\`}
              {...stylex.props(shell.tap, sh.spot)}
              style={{transform: \`translateX(\${rank * COLUMN}px)\`}}
              onClick={() => onPick(team)}>
              <span {...stylex.props(sh.plus, hasGained && sh.plusOn)}>+2</span>
              <span {...stylex.props(sh.glass)}>
                <Pint team={team} score={game.scores[team.id]} height={112} />
              </span>
              <span {...stylex.props(sh.score)}>{game.scores[team.id]}</span>
              <span {...stylex.props(sh.name)}>{team.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============= QUESTION =============

const q = stylex.create({
  dots: {display: 'flex', alignItems: 'center', gap: '5px'},
  dot: {width: '8px', height: '8px', borderRadius: '4px', backgroundColor: 'var(--color-overlay-pressed)'},
  dotDone: {backgroundColor: 'var(--color-accent)'},
  dotNow: {width: '22px', backgroundColor: 'var(--color-accent)'},
  board: {
    marginInline: '16px',
    borderRadius: '22px',
    backgroundColor: '#173D2E',
    backgroundImage: 'radial-gradient(120% 90% at 20% 0%, #225541, transparent)',
    boxShadow: 'inset 0 0 0 5px #6B4A2D, inset 0 0 0 6px rgba(0, 0, 0, 0.35), var(--shadow-med)',
    paddingInline: '24px',
    paddingBlock: '22px',
    minHeight: '156px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '14px',
  },
  ask: {margin: 0, fontSize: '27px', lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.02em', textWrap: 'balance'},
  under: {margin: 0, fontSize: '15px', lineHeight: '20px', color: '#C9E2D4', display: 'flex', alignItems: 'center', gap: '8px', fontVariantNumeric: 'tabular-nums'},
  options: {display: 'flex', flexDirection: 'column', gap: '6px', paddingInline: '16px', paddingBlockStart: '12px'},
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '52px',
    paddingInline: '10px 12px',
    borderRadius: '16px',
    backgroundColor: 'var(--row)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    fontSize: '17px',
    lineHeight: '22px',
    fontWeight: 600,
    transitionProperty: 'opacity, background-color, color',
    transitionDuration: '300ms',
  },
  hidden: {opacity: 0.62, boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  wrong: {color: 'var(--color-text-secondary)', backgroundColor: 'transparent'},
  right: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  letter: {
    display: 'grid',
    placeItems: 'center',
    width: '32px',
    height: '32px',
    flexShrink: 0,
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: 750,
    backgroundColor: 'var(--color-overlay-hover)',
  },
  letterRight: {backgroundColor: 'rgba(255, 255, 255, 0.2)'},
  mats: {display: 'flex', marginInlineStart: 'auto', paddingInlineStart: '6px'},
  mat: {
    display: 'grid',
    placeItems: 'center',
    width: '28px',
    height: '28px',
    marginInlineStart: '-4px',
    borderRadius: '14px',
    backgroundColor: '#FFFFFF',
    borderWidth: '2px',
    borderStyle: 'solid',
    fontSize: '11px',
    fontWeight: 800,
    letterSpacing: '-0.02em',
    animationName: stylex.keyframes({from: {opacity: 0, transform: 'translateY(-14px) rotate(-30deg)'}}),
    animationDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationFillMode: 'backwards',
    animationTimingFunction: 'var(--ease-standard)',
  },
});

function QuestionView({question, phase, inCount}: {question: Question; phase: Phase; inCount: number}) {
  const missing = TEAMS.filter((_, i) => question.picks[i] === '.');
  const note =
    phase === 'read'
      ? 'The room can’t see the answers yet'
      : phase === 'open'
        ? \`\${inCount} of \${TEAMS.length} teams are in\`
        : phase === 'locked'
          ? missing.length > 0
            ? \`Nothing from \${missing[0].name}\`
            : 'Everyone answered'
          : question.aside;
  return (
    <>
      <section aria-label={\`Question \${question.number}\`} {...stylex.props(q.board)}>
        <Heading level={2} xstyle={q.ask} style={{color: '#FFFFFF'}}>
          {question.ask}
        </Heading>
        <p aria-live="polite" {...stylex.props(q.under)}>
          {phase === 'read' && <Icon icon={EyeOffIcon} size="sm" />}
          {phase === 'locked' && <Icon icon={LockIcon} size="sm" />}
          {note}
        </p>
      </section>
      <div {...stylex.props(q.options)}>
        {question.options.map((option, i) => {
          const isRight = i === question.right;
          const isTold = phase === 'told';
          const pickers = TEAMS.filter((_, t) => question.picks[t] === LETTERS[i]);
          return (
            <div key={option} {...stylex.props(q.option, phase === 'read' && q.hidden, isTold && !isRight && q.wrong, isTold && isRight && q.right)}>
              <span {...stylex.props(q.letter, isTold && isRight && q.letterRight)}>
                {isTold && isRight ? <Icon icon={CheckIcon} size="sm" strokeWidth={3} /> : LETTERS[i]}
              </span>
              <span>{option}</span>
              {(phase === 'locked' || isTold) && (
                <span role="img" aria-label={pickers.length ? pickers.map(team => team.name).join(', ') : 'Nobody'} {...stylex.props(q.mats)}>
                  {pickers.map((team, n) => (
                    <span key={team.id} {...stylex.props(q.mat)} style={{color: team.beerDeep, borderColor: team.beerDeep, animationDelay: \`\${n * 60 + i * 40}ms\`}}>
                      {team.short}
                    </span>
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ============= SCORES =============

const c = stylex.create({
  head: {paddingInline: '20px', paddingBlockStart: '4px', textAlign: 'center'},
  winner: {margin: 0, fontSize: '32px', lineHeight: '38px', fontWeight: 750, letterSpacing: '-0.03em', textWrap: 'balance'},
  podium: {display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '8px', paddingInline: '16px', paddingBlockStart: '26px'},
  step: {display: 'flex', flexDirection: 'column', alignItems: 'center', flexGrow: 1, flexBasis: 0, minWidth: 0},
  block: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '100%',
    marginBlockStart: '-2px',
    paddingBlockStart: '12px',
    borderStartStartRadius: '10px',
    borderStartEndRadius: '10px',
    backgroundColor: 'var(--wood-low)',
    boxShadow: 'inset 0 8px 0 var(--wood)',
    color: '#FFFFFF',
    fontVariantNumeric: 'tabular-nums',
  },
  place: {fontSize: '28px', lineHeight: '34px', fontWeight: 800, paddingBlockStart: '4px'},
  who: {fontSize: '14px', lineHeight: '18px', fontWeight: 650, textAlign: 'center', minHeight: '36px', display: 'flex', alignItems: 'flex-end', paddingBlockEnd: '8px', textWrap: 'balance'},
  floor: {height: '6px', backgroundColor: 'var(--wood-low)'},
  rest: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '20px', paddingBlock: '10px'},
  row: {
    display: 'grid',
    gridTemplateColumns: '28px 1fr auto',
    alignItems: 'center',
    minHeight: '46px',
    fontSize: '17px',
    fontVariantNumeric: 'tabular-nums',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  faint: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 700},
});

function Scores({scores, isOver, round}: {scores: Record<string, number>; isOver: boolean; round: number}) {
  const order = ranked(scores);
  const lead = scores[order[0].id] - scores[order[1].id];
  const steps = [
    {team: order[1], place: 2, tall: 74},
    {team: order[0], place: 1, tall: 108},
    {team: order[2], place: 3, tall: 52},
  ];
  return (
    <>
      <div {...stylex.props(c.head)}>
        <Heading level={2} xstyle={c.winner}>
          {isOver ? \`\${order[0].name} win it\` : \`\${order[0].name} lead\`}
        </Heading>
        <p {...stylex.props(shell.note)}>
          {lead === 0 ? \`Level on points with \${order[1].name}\` : \`By \${lead} \${lead === 1 ? 'point' : 'points'} after round \${round}\`}
        </p>
      </div>
      <div {...stylex.props(c.podium)}>
        {steps.map(({team, place, tall}) => (
          <div key={team.id} {...stylex.props(c.step)}>
            <span {...stylex.props(c.who)}>{team.name}</span>
            <Pint team={team} score={scores[team.id]} height={place === 1 ? 128 : 104} />
            <span {...stylex.props(c.block)} style={{height: tall}}>
              <span {...stylex.props(c.place)}>{scores[team.id]}</span>
            </span>
          </div>
        ))}
      </div>
      <div {...stylex.props(c.floor)} />
      <ol start={4} {...stylex.props(c.rest)}>
        {order.slice(3).map((team, i) => (
          <li key={team.id} {...stylex.props(c.row)}>
            <span {...stylex.props(c.faint)}>{i + 4}</span>
            <span>{team.name}</span>
            <span {...stylex.props(c.strong)}>{scores[team.id]}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

// ============= STYLES =============

const s = stylex.create({
  gavel: {position: 'relative'},
  count: {
    position: 'absolute',
    insetInlineEnd: '3px',
    top: '3px',
    minWidth: '18px',
    height: '18px',
    borderRadius: '9px',
    backgroundColor: 'var(--color-error)',
    color: '#FFFFFF',
    fontSize: '12px',
    lineHeight: '18px',
    fontWeight: 700,
    textAlign: 'center',
    pointerEvents: 'none',
  },
  dispute: {display: 'flex', flexDirection: 'column', gap: '10px'},
  claim: {margin: 0, fontSize: '20px', lineHeight: '27px', fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--color-text-primary)', textWrap: 'pretty'},
  who: {display: 'flex', alignItems: 'center', gap: '10px'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px'},
  choice: {
    height: '46px',
    borderRadius: '14px',
    textAlign: 'center',
    fontSize: '16px',
    fontWeight: 600,
    backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'},
  },
  choiceOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)'},
  adjust: {display: 'grid', gridTemplateColumns: '64px 1fr 64px', alignItems: 'center', paddingBlock: '6px'},
  step: {width: '64px', height: '64px', borderRadius: '32px', display: 'grid', placeItems: 'center', backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}},
  big: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px', fontSize: '60px', lineHeight: '64px', fontWeight: 750, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M9 13h10v12H9Z" fill="var(--color-accent)" />
      <path d="M1.500 18H8v7H1.500ZM20 20h6.500v5H20Z" fill="var(--color-accent)" opacity="0.5" />
      <path d="M10 2.500h8l-1 8.500h-6Z" fill="#F0AE2E" stroke="var(--color-accent)" strokeWidth="1.600" strokeLinejoin="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileTriviaHostConsole() {
  const [past, setPast] = useState<Game[]>([]);
  const [game, setGame] = useState<Game>(START);
  const [inCount, setInCount] = useState(3);
  const [isJudging, setIsJudging] = useState(false);
  const [rulings, setRulings] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Team | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const question = QUESTIONS[game.index];
  const answered = TEAMS.filter((_, i) => question.picks[i] !== '.').length;
  const nextQuestion = QUESTIONS[game.index + 1];
  const isRoundOver = !nextQuestion || nextQuestion.round !== question.round;
  const waiting = DISPUTES.filter(each => rulings[each.id] == null).length;

  useEffect(() => {
    if (game.phase !== 'open' || inCount >= answered) return undefined;
    const timer = window.setTimeout(() => setInCount(count => count + 1), 900);
    return () => window.clearTimeout(timer);
  }, [game.phase, inCount, answered]);

  const move = (next: Partial<Game>) => {
    setPast(all => [...all, game]);
    setGame({...game, gained: [], ...next});
  };

  const advance = () => {
    if (game.phase === 'read') {
      setInCount(3);
      move({phase: 'open'});
    } else if (game.phase === 'open') {
      move({phase: 'locked'});
    } else if (game.phase === 'locked') {
      const winners = TEAMS.filter((_, i) => question.picks[i] === LETTERS[question.right]).map(team => team.id);
      const scores = {...game.scores};
      for (const id of winners) scores[id] += 2;
      move({phase: 'told', scores, gained: winners});
    } else if (game.phase === 'told' && isRoundOver) {
      move({phase: 'scores'});
    } else if (nextQuestion) {
      move({index: game.index + 1, phase: 'read'});
    } else {
      setPast([]);
      setGame(START);
      setRulings({});
    }
  };

  const label: Record<Phase, string> = {
    read: 'Show the answers',
    open: 'Lock them in',
    locked: \`Give the answer, \${LETTERS[question.right]}\`,
    told: isRoundOver ? \`Read out round \${question.round}\` : \`Question \${question.number + 1}\`,
    scores: nextQuestion ? \`Start round \${nextQuestion.round}\` : 'Run it again',
  };

  const addTo = (id: string, points: number) =>
    setGame(now => ({...now, scores: {...now.scores, [id]: Math.max(0, now.scores[id] + points)}}));

  const rule = (dispute: Dispute, isAllowed: boolean) => {
    const was = rulings[dispute.id];
    if (was === isAllowed) return;
    if (isAllowed) addTo(dispute.teamId, 2);
    else if (was) addTo(dispute.teamId, -2);
    setRulings(all => ({...all, [dispute.id]: isAllowed}));
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Mark />
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={shell.brand}>
              Round {question.round}
            </Heading>
            <div role="img" aria-label={\`Question \${question.number} of 5\`} {...stylex.props(q.dots)}>
              {[1, 2, 3, 4, 5].map(n => (
                <span key={n} {...stylex.props(q.dot, n < question.number && q.dotDone, n === question.number && q.dotNow)} />
              ))}
            </div>
          </div>
          <IconButton
            label="Take back the last step"
            variant="ghost"
            isDisabled={past.length === 0}
            icon={<Icon icon={Undo2Icon} size="md" />}
            xstyle={shell.round}
            onClick={() => {
              setGame(past[past.length - 1]);
              setPast(all => all.slice(0, -1));
            }}
          />
          <span {...stylex.props(s.gavel)}>
            <IconButton
              label={waiting ? \`\${waiting} disputes to settle\` : 'Disputes'}
              variant="ghost"
              icon={<Icon icon={GavelIcon} size="md" />}
              xstyle={shell.round}
              onClick={() => setIsJudging(true)}
            />
            {waiting > 0 && (
              <span aria-hidden="true" {...stylex.props(s.count)}>
                {waiting}
              </span>
            )}
          </span>
        </header>

        <main {...stylex.props(shell.scroll)}>
          {game.phase === 'scores' ? (
            <Scores scores={game.scores} isOver={!nextQuestion} round={question.round} />
          ) : (
            <>
              <QuestionView question={question} phase={game.phase} inCount={inCount} />
              <Shelf
                game={game}
                onPick={team => {
                  setEditing(team);
                  setIsEditOpen(true);
                }}
              />
            </>
          )}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Button label={label[game.phase]} variant="primary" width="100%" xstyle={shell.cta} onClick={advance} />
        </footer>
      </div>

      <BottomSheet isOpen={isJudging} onOpenChange={setIsJudging} label="Disputes" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            {waiting === 0 ? 'All settled' : waiting === 1 ? 'One to settle' : 'Two to settle'}
          </Heading>
          {DISPUTES.map(dispute => {
            const team = TEAMS.find(each => each.id === dispute.teamId) ?? TEAMS[0];
            const ruling = rulings[dispute.id];
            return (
              <section key={dispute.id} aria-label={team.name} {...stylex.props(s.dispute)}>
                <p {...stylex.props(s.claim)}>{dispute.claim}</p>
                <div {...stylex.props(s.who)}>
                  <Pint team={team} score={game.scores[team.id]} height={40} />
                  <div>
                    <p {...stylex.props(shell.section)}>{team.name}</p>
                    <p {...stylex.props(shell.note)}>{dispute.about}</p>
                  </div>
                </div>
                <div {...stylex.props(s.pair)}>
                  <button type="button" aria-pressed={ruling === true} {...stylex.props(shell.tap, s.choice, ruling === true && s.choiceOn)} onClick={() => rule(dispute, true)}>
                    {ruling === true ? 'Allowed, +2' : 'Allow it, +2'}
                  </button>
                  <button type="button" aria-pressed={ruling === false} {...stylex.props(shell.tap, s.choice, ruling === false && s.choiceOn)} onClick={() => rule(dispute, false)}>
                    {ruling === false ? 'Turned down' : 'Not a chance'}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      </BottomSheet>

      <BottomSheet isOpen={isEditOpen} onOpenChange={setIsEditOpen} label="Change score" height="hug" padding={5} style={SHEET}>
        {editing && (
          <div {...stylex.props(shell.sheetBody)}>
            <Heading level={2} xstyle={shell.title}>
              {editing.name}
            </Heading>
            <div {...stylex.props(s.adjust)}>
              <button type="button" aria-label="One point less" {...stylex.props(shell.tap, s.step)} onClick={() => addTo(editing.id, -1)}>
                <Icon icon={MinusIcon} size="md" />
              </button>
              <span aria-live="polite" {...stylex.props(s.big)}>
                <Pint team={editing} score={game.scores[editing.id]} height={96} />
                {game.scores[editing.id]}
              </span>
              <button type="button" aria-label="One point more" {...stylex.props(shell.tap, s.step)} onClick={() => addTo(editing.id, 1)}>
                <Icon icon={PlusIcon} size="md" />
              </button>
            </div>
            <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsEditOpen(false)} />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};