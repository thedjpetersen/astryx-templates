var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Polls in a team channel: a composer and the live cards it posts.
 *
 * Frame: Layout with a 56px channel bar, the channel itself, and a 400px panel
 * that holds the poll being written. A poll is a message, so it sits in the
 * conversation, and each result row is also the button that votes for it.
 *
 * Interaction contract:
 *   result row        votes or moves your vote; bars, counts, and faces follow
 *   results / people  the same votes by option or by person (named polls only)
 *   remind            nudges the people who have not voted; their votes come in
 *   close             ends voting and marks the winner; can be opened again
 *   composer          Enter adds the next answer, a pasted list fills several,
 *                     and the grip (or arrow keys on it) changes the order
 *   post              puts the poll in the channel, where teammates vote on it
 *
 * Responsive contract:
 *   >=1000px  channel beside the composer
 *   <1000px   channel only; the composer opens in a bottom sheet
 *   <560px    faces leave the result rows, counts stay
 *
 * Fixture policy: fixed people, and a fixed order in which they vote.
 */

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, GripVerticalIcon, HashIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= PEOPLE =============

const TONES: [string, string][] = [
  ['light-dark(#D3E5FB, #234A78)', 'light-dark(#0D3E78, #CDE3FF)'],
  ['light-dark(#FAD7E5, #6A2C48)', 'light-dark(#7A1745, #FFD0E2)'],
  ['light-dark(#CDECE7, #1D4F4B)', 'light-dark(#0B4A45, #B5EFE6)'],
  ['light-dark(#E4DAFB, #4B3B7C)', 'light-dark(#46218C, #E2D7FF)'],
  ['light-dark(#FBE3B5, #5C4313)', 'light-dark(#6B4400, #FFE0A3)'],
  ['light-dark(#DCEBC8, #3C5320)', 'light-dark(#35520E, #D9F0B5)'],
];

const NAMES = {
  nadia: 'Nadia Haas',
  priya: 'Priya Raman',
  marcus: 'Marcus Webb',
  sofia: 'Sofia Ortiz',
  jonah: 'Jonah Fields',
  elena: 'Elena Voss',
  dana: 'Dana Whitfield',
  ravi: 'Ravi Menon',
  grace: 'Grace Park',
  noor: 'Noor Rahimi',
  oskar: 'Oskar Lind',
  mina: 'Mina Sato',
};
type PersonId = keyof typeof NAMES;
const TEAM = Object.keys(NAMES) as PersonId[];
const YOU: PersonId = 'nadia';

// ============= POLLS =============

interface Choice {
  id: string;
  emoji: string;
  text: string;
}

interface Poll {
  id: string;
  kind: 'choice' | 'scale';
  by: PersonId;
  at: string;
  question: string;
  choices: Choice[];
  votes: Partial<Record<PersonId, string[]>>;
  isAnonymous: boolean;
  isMulti: boolean;
  closes: string;
  isClosed: boolean;
  /** Votes on their way in, first one next. */
  incoming: [PersonId, string[]][];
}

const SCALE: Choice[] = [1, 2, 3, 4, 5].map(n => ({id: \`s\${n}\`, emoji: '', text: String(n)}));

const POLLS: Poll[] = [
  {
    id: 'ready',
    kind: 'scale',
    by: 'priya',
    at: '10:20',
    question: 'How ready do you feel for Monday?',
    choices: SCALE,
    votes: {
      priya: ['s4'], marcus: ['s4'], sofia: ['s5'], jonah: ['s3'], elena: ['s4'], dana: ['s5'],
      ravi: ['s3'], grace: ['s4'], noor: ['s4'], oskar: ['s2'], mina: ['s5'], nadia: ['s4'],
    },
    isAnonymous: true,
    isMulti: false,
    closes: 'Closed at 12:00',
    isClosed: true,
    incoming: [],
  },
  {
    id: 'lunch',
    kind: 'choice',
    by: 'nadia',
    at: '13:05',
    question: 'Where do we eat after the launch?',
    choices: [
      {id: 'l1', emoji: '🌮', text: 'Taco truck by the pier'},
      {id: 'l2', emoji: '🍜', text: 'Ramen at Mikawa'},
      {id: 'l3', emoji: '🧺', text: 'Picnic in the park'},
      {id: 'l4', emoji: '🍕', text: 'Pizza at the office'},
    ],
    votes: {
      sofia: ['l2'], marcus: ['l1'], jonah: ['l1'], priya: ['l2'], grace: ['l1'], nadia: ['l2'], ravi: ['l3'], mina: ['l1'],
    },
    isAnonymous: false,
    isMulti: false,
    closes: 'Closes today at 17:00',
    isClosed: false,
    incoming: [],
  },
];

/** Who answers, and which position they pick, when a poll asks for votes. */
const VOTE_ORDER: [PersonId, number][] = [
  ['sofia', 0], ['jonah', 1], ['marcus', 0], ['noor', 1], ['mina', 2], ['elena', 1],
  ['oskar', 0], ['ravi', 1], ['grace', 3], ['dana', 1], ['priya', 4],
];

function votesFor(poll: Poll, limit: number): [PersonId, string[]][] {
  return VOTE_ORDER.filter(([who]) => !poll.votes[who])
    .slice(0, limit)
    .map(([who, pick]) => {
      // On a scale most answers land on 3 to 5, so the order starts at the third step.
      const index = poll.kind === 'scale' ? 2 + (pick % 3) : pick % poll.choices.length;
      return [who, [poll.choices[index].id]];
    });
}

const EMOJI = ['🌮', '🍜', '🧺', '🍕', '☕', '🎉', '🚲', '⛵', '🗓️', '🌅', '🏠', '✅'];
const CLOSES = [
  {value: 'hour', label: 'In one hour', note: 'Closes at 14:30'},
  {value: 'today', label: 'Today at 17:00', note: 'Closes today at 17:00'},
  {value: 'tomorrow', label: 'Tomorrow at 12:00', note: 'Closes tomorrow at 12:00'},
  {value: 'never', label: 'When I close it', note: 'Open until closed'},
];
const MAX_CHOICES = 6;
const ROW = 48;

const DRAFT: Choice[] = [
  {id: 'c1', emoji: '🌅', text: 'Thursday before work'},
  {id: 'c2', emoji: '☕', text: 'Friday after standup'},
  {id: 'c3', emoji: '🗓️', text: ''},
];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const PHONE = '@media (max-width: 559px)';

const arrive = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});
const land = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.4)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  bar: {display: 'flex', alignItems: 'center', gap: 8, height: 56, paddingInline: {default: 24, [PHONE]: 16}},
  barEnd: {marginInlineStart: 'auto'},

  // Channel -------------------------------------------------------------------
  stream: {
    display: 'flex',
    flexDirection: 'column',
    gap: 28,
    maxWidth: 680,
    marginInline: 'auto',
    padding: {default: '24px 24px 40px', [PHONE]: '16px 16px 32px'},
  },
  message: {
    display: 'grid',
    gridTemplateColumns: {default: '40px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 12,
  },
  messageNew: {
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '320ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  messageFace: {display: {default: 'block', [PHONE]: 'none'}},
  byline: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 22},
  words: {margin: 0},

  // Card ----------------------------------------------------------------------
  card: {
    marginTop: 8,
    padding: {default: 20, [PHONE]: 16},
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 20,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
  },
  views: {flexShrink: 0},
  cardHead: {display: 'flex', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 14},
  question: {margin: 0, fontSize: 19, lineHeight: '26px', fontWeight: 600, textWrap: 'balance', overflowWrap: 'anywhere'},
  rows: {display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none'},
  choice: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 48,
    padding: '8px 14px',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    textAlign: 'start',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    color: 'inherit',
    backgroundColor: 'var(--rail)',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    isolation: 'isolate',
    boxShadow: {
      default: 'none',
      ':hover:not(:disabled)': {default: 'none', [HOVER]: 'inset 0 0 0 1.5px var(--color-border-emphasized)'},
    },
  },
  // Drawn over the fill, which would otherwise cover the left half of the ring.
  choiceMine: {
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'inherit',
      boxShadow: 'inset 0 0 0 1.5px var(--color-accent)',
      pointerEvents: 'none',
    },
  },
  fill: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    width: '100%',
    zIndex: -1,
    transformOrigin: '0 50%',
    backgroundColor: 'var(--fill)',
    transitionProperty: 'transform, background-color',
    transitionDuration: {default: '480ms', [CALM]: '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  fillLead: {backgroundColor: 'var(--fill-lead)'},
  emoji: {fontSize: 20, width: 24, textAlign: 'center', flexShrink: 0},
  choiceText: {flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'},
  tick: {
    display: 'inline-grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    animationName: {default: land, [CALM]: 'none'},
    animationDuration: '180ms',
  },
  faces: {display: {default: 'flex', [PHONE]: 'none'}, paddingInlineStart: 6},
  face: {
    display: 'grid',
    marginInlineStart: -6,
    borderRadius: 999,
    boxShadow: '0 0 0 2px var(--color-background-surface)',
    animationName: {default: land, [CALM]: 'none'},
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  count: {minWidth: 18, textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  won: {
    flexShrink: 0,
    paddingInline: 9,
    borderRadius: 999,
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 600,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    minHeight: 32,
    marginTop: 14,
  },
  footText: {flexGrow: 1},

  // Scale ---------------------------------------------------------------------
  scale: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8},
  step: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'stretch',
    gap: 6,
    height: 112,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    textAlign: 'center',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    color: 'inherit',
    backgroundColor: 'transparent',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    fontVariantNumeric: 'tabular-nums',
  },
  stepBar: {
    minHeight: 4,
    borderRadius: 8,
    backgroundColor: 'var(--fill-lead)',
    transitionProperty: 'height',
    transitionDuration: {default: '480ms', [CALM]: '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  stepMine: {backgroundColor: 'var(--color-accent)'},
  scaleEnds: {display: 'flex', justifyContent: 'space-between', marginTop: 4},
  average: {display: 'flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap'},
  averageNumber: {fontSize: 26, lineHeight: '26px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // People --------------------------------------------------------------------
  people: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 24},
  person: {display: 'flex', alignItems: 'center', gap: 10, height: 40, minWidth: 0},
  personPick: {marginInlineStart: 'auto', fontSize: 18},

  // Composer ------------------------------------------------------------------
  composer: {display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 24px 24px'},
  composerSheet: {padding: '24px 16px 24px'},
  composerHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32},
  ask: {
    boxSizing: 'border-box',
    display: 'block',
    width: '100%',
    minHeight: 80,
    padding: '12px 14px',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus': 'var(--color-accent)'},
    borderRadius: 'var(--radius-element)',
    outline: 'none',
    resize: 'none',
    fieldSizing: 'content',
    backgroundColor: 'var(--color-background-surface)',
    fontFamily: 'inherit',
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 600,
    color: 'inherit',
    '::placeholder': {color: 'var(--color-text-secondary)', fontWeight: 400},
  },
  answers: {position: 'relative', margin: 0, marginInlineStart: -8, padding: 0, listStyle: 'none'},
  answer: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    height: ROW,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-surface)',
  },
  answerHeld: {position: 'relative', zIndex: 1, boxShadow: 'var(--shadow-high)'},
  grip: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    cursor: 'grab',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  answerBox: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    minWidth: 0,
    height: 40,
    paddingInlineStart: 3,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--color-border-emphasized)', ':focus-within': 'var(--color-accent)'},
    borderRadius: 'var(--radius-element)',
  },
  emojiButton: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 34,
    height: 34,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    fontSize: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  emojiGrid: {display: 'grid', gridTemplateColumns: 'repeat(4, 40px)', gap: 2},
  answerInput: {
    flexGrow: 1,
    minWidth: 0,
    height: '100%',
    padding: '0 8px',
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: {default: 15, '@media (max-width: 999px)': 16},
    color: 'inherit',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  addRow: {marginTop: 4, marginInlineStart: 12},
  scaleHint: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8},
  scaleBox: {
    display: 'grid',
    placeItems: 'center',
    height: 44,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--fill)',
    fontWeight: 600,
  },
  settings: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  setting: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
});

const rootVars = {
  '--color-accent': 'light-dark(#0B716C, #6FD8CF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04302D)',
  '--rail': 'light-dark(#F4F6F6, #28292C)',
  '--fill': 'light-dark(#DCEDEB, #26423F)',
  '--fill-lead': 'light-dark(#A9DAD5, #2A6560)',
} as CSSProperties;

// ============= PIECES =============

function Face({id, size = 24}: {id: PersonId; size?: 24 | 40}) {
  const [fill, ink] = TONES[TEAM.indexOf(id) % TONES.length];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={NAMES[id]} size={size} style={tint} />;
}

function EmojiButton({value, label, onPick}: {value: string; label: string; onPick: (emoji: string) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      padding={2}
      alignment="start"
      label={label}
      content={
        <div {...stylex.props(styles.emojiGrid)}>
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              type="button"
              aria-label={emoji}
              {...stylex.props(styles.emojiButton)}
              style={{width: 40, height: 40}}
              onClick={() => {
                onPick(emoji);
                setIsOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      }
    >
      <button type="button" aria-label={label} {...stylex.props(styles.emojiButton)}>{value}</button>
    </Popover>
  );
}

function MessageShell({by, at, isNew = false, children}: {by: PersonId; at: string; isNew?: boolean; children: ReactNode}) {
  return (
    <article {...stylex.props(styles.message, isNew && styles.messageNew)}>
      <span {...stylex.props(styles.messageFace)}><Face id={by} size={40} /></span>
      <div style={{minWidth: 0}}>
        <div {...stylex.props(styles.byline)}>
          <span {...stylex.props(styles.strong)}>{by === YOU ? 'You' : NAMES[by]}</span>
          <span {...stylex.props(styles.quiet)}>{at}</span>
        </div>
        {children}
      </div>
    </article>
  );
}

interface PollCardProps {
  poll: Poll;
  onVote: (choiceId: string) => void;
  onRemind: () => void;
  onToggleClosed: () => void;
}

function PollCard({poll, onVote, onRemind, onToggleClosed}: PollCardProps) {
  const [view, setView] = useState<'results' | 'people'>('results');
  const voters = TEAM.filter(id => (poll.votes[id] ?? []).length > 0);
  const missing = TEAM.filter(id => !voters.includes(id));
  const tallies = poll.choices.map(choice => voters.filter(id => poll.votes[id]?.includes(choice.id)));
  const most = Math.max(1, ...tallies.map(list => list.length));
  const leaders = tallies.filter(list => list.length === most).length;
  const mine = poll.votes[YOU] ?? [];
  const isScale = poll.kind === 'scale';
  const average = voters.length
    ? poll.choices.reduce((sum, choice, i) => sum + Number(choice.text) * tallies[i].length, 0) / voters.length
    : 0;
  const canSeePeople = !poll.isAnonymous && !isScale;

  return (
    <div {...stylex.props(styles.card)}>
      <div {...stylex.props(styles.cardHead)}>
        <h2 {...stylex.props(styles.question)}>{poll.question}</h2>
        {canSeePeople && voters.length > 0 && (
          <span {...stylex.props(styles.views)}>
            <SegmentedControl label="Show votes by" value={view} onChange={value => setView(value as 'results' | 'people')} size="sm">
              <SegmentedControlItem value="results" label="Results" />
              <SegmentedControlItem value="people" label="People" />
            </SegmentedControl>
          </span>
        )}
        {isScale && voters.length > 0 && (
          <div {...stylex.props(styles.average)}>
            <span {...stylex.props(styles.averageNumber)}>{average.toFixed(1)}</span>
            <span {...stylex.props(styles.quiet)}>average</span>
          </div>
        )}
      </div>

      {isScale && (
        <>
          <div {...stylex.props(styles.scale)}>
            {poll.choices.map((choice, i) => {
              const isMine = mine.includes(choice.id);
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={poll.isClosed}
                  aria-pressed={isMine}
                  aria-label={\`\${choice.text} of 5, \${tallies[i].length} votes\`}
                  {...stylex.props(styles.step)}
                  onClick={() => onVote(choice.id)}
                >
                  <span {...stylex.props(styles.quiet)}>{tallies[i].length || ''}</span>
                  <span {...stylex.props(styles.stepBar, isMine && styles.stepMine)} style={{height: Math.max(4, (tallies[i].length / most) * 58)}} />
                  <span {...stylex.props(isMine && styles.strong)}>{choice.text}</span>
                </button>
              );
            })}
          </div>
          <div {...stylex.props(styles.scaleEnds, styles.quiet)}>
            <span>Not at all</span>
            <span>Completely</span>
          </div>
        </>
      )}

      {!isScale && (view === 'results' || !canSeePeople) && (
        <ul {...stylex.props(styles.rows)}>
          {poll.choices.map((choice, i) => {
            const count = tallies[i].length;
            const isMine = mine.includes(choice.id);
            const isLead = count === most && count > 0;
            return (
              <li key={choice.id}>
                <button
                  type="button"
                  disabled={poll.isClosed}
                  aria-pressed={isMine}
                  aria-label={\`\${choice.text}, \${count} of \${voters.length} votes\`}
                  {...stylex.props(styles.choice, isMine && styles.choiceMine)}
                  onClick={() => onVote(choice.id)}
                >
                  <span
                    aria-hidden
                    {...stylex.props(styles.fill, isLead && styles.fillLead)}
                    style={{transform: \`scaleX(\${voters.length ? count / voters.length : 0})\`}}
                  />
                  <span aria-hidden {...stylex.props(styles.emoji)}>{choice.emoji}</span>
                  <span {...stylex.props(styles.choiceText, isLead && styles.strong)}>{choice.text}</span>
                  {poll.isClosed && isLead && <span {...stylex.props(styles.won)}>{leaders > 1 ? 'Tied' : 'Winner'}</span>}
                  {isMine && <span {...stylex.props(styles.tick)}><Icon icon={CheckIcon} size="xsm" color="inherit" /></span>}
                  {!poll.isAnonymous && count > 0 && (
                    <span {...stylex.props(styles.faces)}>
                      {tallies[i].slice(0, 5).map(id => <span key={id} {...stylex.props(styles.face)}><Face id={id} /></span>)}
                    </span>
                  )}
                  <span {...stylex.props(styles.count)}>{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {canSeePeople && view === 'people' && (
        <div {...stylex.props(styles.people)}>
          {[...voters, ...missing].map(id => {
            const picks = poll.choices.filter(choice => poll.votes[id]?.includes(choice.id));
            return (
              <div key={id} {...stylex.props(styles.person)}>
                <Face id={id} />
                <span {...stylex.props(picks.length === 0 && styles.quiet)}>{id === YOU ? 'You' : NAMES[id]}</span>
                {picks.length > 0 ? (
                  <span role="img" aria-label={picks.map(pick => pick.text).join(', ')} title={picks.map(pick => pick.text).join(', ')} {...stylex.props(styles.personPick)}>
                    {picks.map(pick => pick.emoji).join(' ')}
                  </span>
                ) : (
                  <span {...stylex.props(styles.quiet)} style={{marginInlineStart: 'auto'}}>No vote</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div {...stylex.props(styles.foot)}>
        <span {...stylex.props(styles.quiet, styles.footText)} aria-live="polite">
          {voters.length} of {TEAM.length} voted{poll.isAnonymous && ', anonymous'}
          <br />
          {poll.closes}
        </span>
        {poll.by === YOU && !poll.isClosed && missing.length > 0 && !poll.isAnonymous && (
          <Button label={\`Remind \${missing.length}\`} variant="ghost" isDisabled={poll.incoming.length > 0} onClick={onRemind} />
        )}
        {poll.by === YOU && (
          <Button label={poll.isClosed ? 'Open again' : 'Close poll'} variant="secondary" onClick={onToggleClosed} />
        )}
      </div>
    </div>
  );
}

// ============= COMPOSER =============

type NewPoll = Pick<Poll, 'kind' | 'question' | 'choices' | 'isAnonymous' | 'isMulti' | 'closes'>;

function PollComposer({isSheet = false, onPost}: {isSheet?: boolean; onPost: (poll: NewPoll) => void}) {
  const [kind, setKind] = useState<Poll['kind']>('choice');
  const [question, setQuestion] = useState('When should we walk the Oslo site?');
  const [choices, setChoices] = useState(DRAFT);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isMulti, setIsMulti] = useState(true);
  const [closes, setCloses] = useState('today');
  const [held, setHeld] = useState<{id: string; dy: number} | null>(null);
  const nextId = useRef(4);
  const inputs = useRef(new Map<string, HTMLInputElement>());

  const filled = choices.filter(choice => choice.text.trim());
  const isReady = question.trim().length > 0 && (kind === 'scale' || filled.length >= 2);

  const blank = (text = ''): Choice => {
    const n = nextId.current;
    nextId.current += 1;
    return {id: \`c\${n}\`, emoji: EMOJI[(n * 5) % EMOJI.length], text};
  };

  const focus = (id: string) => window.setTimeout(() => inputs.current.get(id)?.focus(), 0);

  const addAfter = (index: number) => {
    const next = choices[index + 1];
    if (next && !next.text) {
      focus(next.id);
      return;
    }
    if (choices.length >= MAX_CHOICES) return;
    const choice = blank();
    setChoices(all => [...all.slice(0, index + 1), choice, ...all.slice(index + 1)]);
    focus(choice.id);
  };

  const removeAt = (index: number) => {
    if (choices.length <= 2) return;
    const near = choices[index - 1] ?? choices[index + 1];
    setChoices(all => all.filter((_, i) => i !== index));
    focus(near.id);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= choices.length || from === to) return;
    setChoices(all => {
      const next = [...all];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const lines = event.clipboardData.getData('text').split(/\\r?\\n/).map(line => line.replace(/^[-*•\\d.)\\s]+/, '').trim()).filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    setChoices(all => {
      const next = [...all];
      lines.forEach((line, i) => {
        const at = index + i;
        if (at < next.length) next[at] = {...next[at], text: line};
        else if (next.length < MAX_CHOICES) next.push(blank(line));
      });
      return next;
    });
  };

  // Dragging moves the row with the pointer and reorders each time it crosses
  // half of its neighbor, so the list always shows the order it will post.
  const onGrip = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const order = choices.map(choice => choice.id);
    const start = order.indexOf(id);
    const y0 = event.clientY;
    const onMove = (e: globalThis.PointerEvent) => {
      const dy = e.clientY - y0;
      const to = Math.max(0, Math.min(order.length - 1, start + Math.round(dy / ROW)));
      setChoices(all => {
        const from = all.findIndex(choice => choice.id === id);
        if (from === to) return all;
        const next = [...all];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
      });
      setHeld({id, dy: Math.max(-start * ROW, Math.min((order.length - 1 - start) * ROW, dy)) - (to - start) * ROW});
    };
    const onUp = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      setHeld(null);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  };

  const onGripKey = (event: KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    move(index, index + delta);
  };

  const post = () => {
    if (!isReady) return;
    onPost({
      kind,
      question: question.trim(),
      choices: kind === 'scale' ? SCALE : filled.map(choice => ({...choice, text: choice.text.trim()})),
      isAnonymous,
      isMulti: kind === 'choice' && isMulti,
      closes: CLOSES.find(option => option.value === closes)?.note ?? '',
    });
    setQuestion('');
    setChoices([blank(), blank()]);
  };

  return (
    <div {...stylex.props(styles.composer, isSheet && styles.composerSheet)}>
      <div {...stylex.props(styles.composerHead)}>
        <Heading level={3} accessibilityLevel={2}>New poll</Heading>
        <SegmentedControl label="Kind of poll" value={kind} onChange={value => setKind(value as Poll['kind'])} size="sm">
          <SegmentedControlItem value="choice" label="Answers" />
          <SegmentedControlItem value="scale" label="1 to 5" />
        </SegmentedControl>
      </div>

      <textarea
        value={question}
        rows={2}
        maxLength={140}
        aria-label="Question"
        placeholder="What do you want to ask?"
        {...stylex.props(styles.ask)}
        onChange={event => setQuestion(event.target.value.replace(/\\n/g, ''))}
      />

      {kind === 'choice' ? (
        <div>
          <ul aria-label="Answers" {...stylex.props(styles.answers)}>
            {choices.map((choice, i) => (
              <li
                key={choice.id}
                {...stylex.props(styles.answer, held?.id === choice.id && styles.answerHeld)}
                style={held?.id === choice.id ? {transform: \`translateY(\${held.dy}px)\`} : undefined}
              >
                <button
                  type="button"
                  aria-label={\`Move answer \${i + 1}. Use the up and down arrows\`}
                  {...stylex.props(styles.grip)}
                  onPointerDown={event => onGrip(event, choice.id)}
                  onKeyDown={event => onGripKey(event, i)}
                >
                  <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
                </button>
                <div {...stylex.props(styles.answerBox)}>
                  <EmojiButton
                    value={choice.emoji}
                    label={\`Emoji for answer \${i + 1}\`}
                    onPick={emoji => setChoices(all => all.map(item => (item.id === choice.id ? {...item, emoji} : item)))}
                  />
                  <input
                    ref={el => {
                      if (el) inputs.current.set(choice.id, el);
                      else inputs.current.delete(choice.id);
                    }}
                    value={choice.text}
                    maxLength={60}
                    aria-label={\`Answer \${i + 1}\`}
                    placeholder={i < 2 ? \`Answer \${i + 1}\` : 'Another answer'}
                    {...stylex.props(styles.answerInput)}
                    onChange={event => {
                      const text = event.target.value;
                      setChoices(all => all.map(item => (item.id === choice.id ? {...item, text} : item)));
                    }}
                    onPaste={event => onPaste(event, i)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addAfter(i);
                      }
                      if (event.key === 'Backspace' && choice.text === '' && choices.length > 2) {
                        event.preventDefault();
                        removeAt(i);
                      }
                    }}
                  />
                  {choices.length > 2 && (
                    <IconButton label={\`Remove answer \${i + 1}\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => removeAt(i)} />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div {...stylex.props(styles.addRow)}>
            <Button
              label={choices.length < MAX_CHOICES ? 'Add an answer' : 'Six answers is the limit'}
              variant="ghost"
              isDisabled={choices.length >= MAX_CHOICES}
              icon={<Icon icon={PlusIcon} size="sm" />}
              onClick={() => addAfter(choices.length - 1)}
            />
          </div>
        </div>
      ) : (
        <div>
          <div aria-hidden {...stylex.props(styles.scaleHint)}>
            {SCALE.map(step => <span key={step.id} {...stylex.props(styles.scaleBox)}>{step.text}</span>)}
          </div>
          <div {...stylex.props(styles.scaleEnds, styles.quiet)}>
            <span>Not at all</span>
            <span>Completely</span>
          </div>
        </div>
      )}

      <div {...stylex.props(styles.settings)}>
        <Switch label="Hide who voted for what" value={isAnonymous} onChange={setIsAnonymous} labelPosition="start" labelSpacing="spread" />
        {kind === 'choice' && (
          <Switch label="Allow more than one answer" value={isMulti} onChange={setIsMulti} labelPosition="start" labelSpacing="spread" />
        )}
        <div {...stylex.props(styles.setting)}>
          <span style={{color: 'var(--color-text-secondary)', fontSize: 14}}>Close</span>
          <Selector label="Close" isLabelHidden options={CLOSES.map(({value, label}) => ({value, label}))} value={closes} onChange={setCloses} width={184} />
        </div>
      </div>

      <Button
        label={isReady ? 'Post to #atlas-pilot' : question.trim() ? 'Add two answers' : 'Write a question'}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={!isReady}
        onClick={post}
      />
    </div>
  );
}

// ============= PAGE =============

function PollChannel() {
  const toast = useToast();
  const isNarrow = useMediaQuery('(max-width: 999px)');
  const [polls, setPolls] = useState(POLLS);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const nextId = useRef(1);
  const end = useRef<HTMLDivElement>(null);

  // One vote lands at a time, on whichever open poll is waiting for some.
  const waiting = polls.find(poll => poll.incoming.length > 0 && !poll.isClosed);
  const waitingKey = waiting ? \`\${waiting.id}-\${waiting.incoming.length}\` : null;
  useEffect(() => {
    if (!waitingKey) return;
    const timer = window.setTimeout(() => {
      setPolls(all => {
        const index = all.findIndex(poll => poll.incoming.length > 0 && !poll.isClosed);
        if (index < 0) return all;
        const poll = all[index];
        const [[who, picks], ...rest] = poll.incoming;
        return all.map((item, i) => (i === index ? {...poll, votes: {...poll.votes, [who]: picks}, incoming: rest} : item));
      });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [waitingKey]);

  const patch = (id: string, change: (poll: Poll) => Poll) => setPolls(all => all.map(poll => (poll.id === id ? change(poll) : poll)));

  const vote = (id: string, choiceId: string) =>
    patch(id, poll => {
      const mine = poll.votes[YOU] ?? [];
      const isOn = mine.includes(choiceId);
      const next = isOn ? mine.filter(item => item !== choiceId) : poll.isMulti ? [...mine, choiceId] : [choiceId];
      return {...poll, votes: {...poll.votes, [YOU]: next}};
    });

  const post = (draft: NewPoll) => {
    const id = \`p\${nextId.current}\`;
    nextId.current += 1;
    const poll: Poll = {...draft, id, by: YOU, at: 'Just now', votes: {}, isClosed: false, incoming: []};
    setPolls(all => [...all, {...poll, incoming: votesFor(poll, 7)}]);
    setIsSheetOpen(false);
    window.setTimeout(() => end.current?.scrollIntoView({behavior: 'smooth', block: 'end'}), 60);
  };

  const card = (poll: Poll) => (
    <PollCard
      poll={poll}
      onVote={choiceId => vote(poll.id, choiceId)}
      onRemind={() => {
        const missing = TEAM.filter(id => !(poll.votes[id] ?? []).length && id !== YOU).length;
        patch(poll.id, item => ({...item, incoming: votesFor(item, 3)}));
        toast({body: \`Reminder sent to \${missing} \${missing === 1 ? 'person' : 'people'}\`});
      }}
      onToggleClosed={() =>
        patch(poll.id, item => ({
          ...item,
          isClosed: !item.isClosed,
          closes: item.isClosed ? 'Open until closed' : 'Closed just now',
          incoming: [],
        }))
      }
    />
  );

  return (
    <div {...stylex.props(styles.root)} style={rootVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(styles.bar)}>
              <Icon icon={HashIcon} size="sm" color="secondary" />
              <Heading level={3} accessibilityLevel={1}>atlas-pilot</Heading>
              <span {...stylex.props(styles.quiet)}>{TEAM.length} people</span>
              {isNarrow && (
                <span {...stylex.props(styles.barEnd)}>
                  <Button label="New poll" variant="primary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setIsSheetOpen(true)} />
                </span>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(styles.stream)}>
              <MessageShell by={polls[0].by} at={polls[0].at}>{card(polls[0])}</MessageShell>
              <MessageShell by="jonah" at="13:02">
                <p {...stylex.props(styles.words)}>Monday is booked out for all of us from noon. Someone pick a lunch place?</p>
              </MessageShell>
              <MessageShell by={polls[1].by} at={polls[1].at}>{card(polls[1])}</MessageShell>
              {polls.slice(2).map(poll => (
                <MessageShell key={poll.id} by={poll.by} at={poll.at} isNew>{card(poll)}</MessageShell>
              ))}
              <div ref={end} />
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel width={400} padding={0} hasDivider label="New poll">
              <PollComposer onPost={post} />
            </LayoutPanel>
          )
        }
      />
      {isNarrow && (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label="New poll" padding={0}>
          <PollComposer isSheet onPost={post} />
        </BottomSheet>
      )}
    </div>
  );
}

export default function PollComposerCard() {
  return (
    <ToastViewport position="bottomStart">
      <PollChannel />
    </ToastViewport>
  );
}
`;export{e as default};