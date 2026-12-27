var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI meeting notes card: what was said, decided, and promised in one meeting.
 *
 * Frame: one card, 1080px at most. Title row, then the recording as a map with
 * one lane per speaker, then highlights and decisions beside a to-do column.
 * Everything the notes claim carries a time, and that time plays.
 *
 * Interaction contract:
 *   any time           jumps the recording there and marks the stretch of talk
 *                      the note came from; the caption shows the exact words
 *   unsure line        the notes offer the two things they may have heard;
 *                      choosing one rewrites the line and clears the warning
 *   to-do              owner and text are editable; Add makes a task, and an
 *                      item nobody took asks for an owner first
 *   length             short or full highlights
 *   share              names the channel and says what still needs checking
 *
 * Responsive contract:
 *   >=900px  highlights and to-dos side by side
 *   <900px   one column, to-dos after decisions
 *   <600px   card spans the screen and talk shares leave the map
 *
 * Fixture policy: one fixed transcript. Talk time, lanes, and captions all
 * come from it, so the numbers cannot disagree.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, PauseIcon, PlayIcon, PlusIcon, UserPlusIcon} from 'lucide-react';

// ============= PEOPLE =============

type PersonId = 'priya' | 'marcus' | 'sofia' | 'jonah' | 'nadia';

const PEOPLE: Record<PersonId, {name: string; fill: string; ink: string; bar: string}> = {
  priya: {name: 'Priya Raman', fill: 'light-dark(#FAD7E5, #6A2C48)', ink: 'light-dark(#7A1745, #FFD0E2)', bar: 'light-dark(#D4639A, #E58AB6)'},
  marcus: {name: 'Marcus Webb', fill: 'light-dark(#CDECE7, #1D4F4B)', ink: 'light-dark(#0B4A45, #B5EFE6)', bar: 'light-dark(#2F9C91, #5CC4B8)'},
  sofia: {name: 'Sofia Ortiz', fill: 'light-dark(#E4DAFB, #4B3B7C)', ink: 'light-dark(#46218C, #E2D7FF)', bar: 'light-dark(#8A68D6, #AE93EE)'},
  jonah: {name: 'Jonah Fields', fill: 'light-dark(#FBE3B5, #5C4313)', ink: 'light-dark(#6B4400, #FFE0A3)', bar: 'light-dark(#D3952B, #E9B559)'},
  nadia: {name: 'Nadia Haas', fill: 'light-dark(#D3E5FB, #234A78)', ink: 'light-dark(#0D3E78, #CDE3FF)', bar: 'light-dark(#4A87D0, #7DB0EC)'},
};
const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];

// ============= TRANSCRIPT =============

const LENGTH = 30 * 60;

const LINES: {at: number; who: PersonId; text: string}[] = [
  {at: 6, who: 'priya', text: 'Two weeks out. I want to leave with a yes or no on Bergen and Oslo.'},
  {at: 52, who: 'jonah', text: 'Sign-ups first. The pilot list is full and we have a queue behind it.'},
  {at: 118, who: 'nadia', text: 'The Bergen crews finished their third week. No lost edits, even in the tunnel.'},
  {at: 221, who: 'nadia', text: 'What did trip them up was the ring. It said 64% and they put the tablet away.'},
  {at: 288, who: 'marcus', text: 'That number is an average. The slowest pass is what people should see.'},
  {at: 352, who: 'sofia', text: 'So the ring stays open until the last tile. I can redraw it tomorrow.'},
  {at: 401, who: 'marcus', text: 'I need the new numbers on staging before that, call it Thursday.'},
  {at: 472, who: 'priya', text: 'Fine. Is the ring a reason to hold the launch?'},
  {at: 498, who: 'marcus', text: 'No. It is confusing, but nothing gets lost.'},
  {at: 536, who: 'jonah', text: 'Then we start in Bergen and Oslo on the 13th with (unclear) crews.'},
  {at: 604, who: 'priya', text: 'Agreed. Bergen and Oslo, the 13th.'},
  {at: 655, who: 'nadia', text: 'One more from the field. Two of five crews turned off hazards by accident.'},
  {at: 742, who: 'sofia', text: 'We could take it out of the layer list and leave it on for everyone.'},
  {at: 808, who: 'marcus', text: 'I would rather keep the switch and warn people. Some sites have hundreds.'},
  {at: 893, who: 'nadia', text: 'Hundreds of icons is still better than a crew that sees none.'},
  {at: 961, who: 'priya', text: 'Hazards stay on. If a site is too busy we group them.'},
  {at: 1024, who: 'sofia', text: 'I will draw the grouped version.'},
  {at: 1068, who: 'jonah', text: 'Pricing page. Legal wants the offline limit in the first paragraph.'},
  {at: 1176, who: 'marcus', text: 'The limit is sixteen gigabytes a tablet, which is about forty areas.'},
  {at: 1262, who: 'jonah', text: 'I will send them wording this week.'},
  {at: 1318, who: 'priya', text: 'Support. Who answers a crew that calls at six in the morning?'},
  {at: 1402, who: 'jonah', text: 'Nobody yet. The team starts at eight.'},
  {at: 1466, who: 'priya', text: 'That has to be somebody by the 13th. Let us not solve it here.'},
  {at: 1531, who: 'nadia', text: 'I am with the Oslo crew on Thursday, I can ask when they start.'},
  {at: 1622, who: 'priya', text: 'Good. Same time next week, and send me anything that slips.'},
];
const TALK_END = 1688;

const TURNS = LINES.map((line, i) => ({...line, end: (LINES[i + 1]?.at ?? TALK_END) - 5}));

/** Break one turn into phrases with short breaths, the way speech looks. */
function phrases(from: number, to: number) {
  const out: [number, number][] = [];
  let t = from;
  let i = 0;
  while (t < to) {
    const length = 9 + 13 * Math.abs(Math.sin(from * 0.37 + i * 1.7));
    const stop = Math.min(to, t + length);
    if (stop - t > 3) out.push([t, stop]);
    t = stop + 2 + 5 * Math.abs(Math.cos(from * 0.21 + i * 2.3));
    i += 1;
  }
  return out;
}

const LANES = PERSON_IDS.map(id => {
  const parts = TURNS.filter(turn => turn.who === id).flatMap(turn => phrases(turn.at, turn.end));
  const talk = parts.reduce((sum, [a, b]) => sum + b - a, 0);
  return {id, parts, talk};
});
const ALL_TALK = LANES.reduce((sum, lane) => sum + lane.talk, 0);

// ============= NOTES =============

interface Note {
  id: string;
  at: number;
  to: number;
  text: string;
  isShort: boolean;
  /** Text with a gap, and the two readings the notes could not tell apart. */
  unsure?: {before: string; after: string; options: [string, string]; why: string};
}

const HIGHLIGHTS: Note[] = [
  {id: 'h1', at: 118, to: 215, isShort: true, text: 'Bergen crews finished week three without losing an edit, including in the tunnel.'},
  {id: 'h2', at: 221, to: 345, isShort: true, text: 'Crews stop at 64% because the ring shows an average. It should show the slowest pass.'},
  {
    id: 'h3',
    at: 536,
    to: 598,
    isShort: true,
    text: '',
    unsure: {
      before: 'The first stage covers ',
      after: ' crews in Bergen and Oslo.',
      options: ['40', '14'],
      why: 'Two people spoke at once here.',
    },
  },
  {id: 'h4', at: 655, to: 735, isShort: false, text: 'Two of five crews switched off hazards without noticing.'},
  {id: 'h5', at: 1068, to: 1255, isShort: false, text: 'Legal wants the 16 GB offline limit at the top of the pricing page.'},
  {id: 'h6', at: 1318, to: 1460, isShort: true, text: 'No one answers calls before 08:00, and crews start at 06:00.'},
];

const DECISIONS: {id: string; at: number; to: number; text: string; by: PersonId[]}[] = [
  {id: 'd1', at: 604, to: 650, text: 'Launch in Bergen and Oslo on Monday 13 July.', by: ['priya', 'jonah', 'marcus']},
  {id: 'd2', at: 961, to: 1019, text: 'Hazards are always on. Busy sites group the icons.', by: ['priya', 'nadia', 'sofia']},
];

interface Action {
  id: string;
  at: number;
  to: number;
  text: string;
  who: PersonId | null;
  due: string;
  task: string | null;
}

const ACTIONS: Action[] = [
  {id: 'a1', at: 401, to: 467, text: 'Put slowest-pass progress on staging', who: 'marcus', due: 'Thursday', task: 'ATL-231'},
  {id: 'a2', at: 352, to: 396, text: 'Redraw the download ring', who: 'sofia', due: 'Friday', task: null},
  {id: 'a3', at: 1262, to: 1313, text: 'Send legal the offline limit wording', who: 'jonah', due: 'Friday', task: null},
  {id: 'a4', at: 1531, to: 1617, text: 'Ask the Oslo crew when their day starts', who: 'nadia', due: 'Thursday', task: null},
  {id: 'a5', at: 1466, to: 1526, text: 'Cover the phone from 06:00 to 08:00', who: null, due: '13 July', task: null},
];

const CHANNELS = ['atlas-pilot', 'atlas-leads', 'field-research'];
const RATES = [1, 1.5, 2];

function stamp(seconds: number) {
  const s = Math.floor(seconds);
  return \`\${String(Math.floor(s / 60)).padStart(2, '0')}:\${String(s % 60).padStart(2, '0')}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const STACKED = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 599px)';

const styles = stylex.create({
  root: {
    display: 'grid',
    alignContent: {default: 'center', [PHONE]: 'start'},
    justifyItems: 'center',
    boxSizing: 'border-box',
    minHeight: '100dvh',
    padding: {default: 32, [PHONE]: 0},
    backgroundColor: {default: 'var(--color-background-body)', [PHONE]: 'var(--color-background-surface)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  card: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 1080,
    minWidth: 0,
    borderRadius: {default: 28, [PHONE]: 0},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'var(--shadow-med)', [PHONE]: 'none'},
  },
  quiet: {color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},

  head: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    padding: {default: '28px 32px 20px', [PHONE]: '20px 16px 16px'},
  },
  headText: {flexGrow: 1, minWidth: 200},

  // Recording -----------------------------------------------------------------
  tape: {
    marginInline: {default: 16, [PHONE]: 0},
    padding: {default: '16px 16px 14px', [PHONE]: '14px 16px'},
    borderRadius: {default: 'var(--radius-container)', [PHONE]: 0},
    backgroundColor: 'var(--tape)',
  },
  caption: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 14,
    minHeight: 48,
    paddingBottom: 14,
  },
  play: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  words: {margin: 0},
  tapeClock: {textAlign: 'end', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  rate: {
    padding: '0 6px',
    marginInlineEnd: -6,
    borderWidth: 0,
    borderRadius: 6,
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  lanes: {
    display: 'grid',
    gridTemplateColumns: {default: '64px minmax(0, 1fr) 36px', [PHONE]: '48px minmax(0, 1fr)'},
    columnGap: 12,
  },
  laneNames: {display: 'grid', gridAutoRows: 20, fontSize: 13, alignItems: 'center'},
  laneShare: {
    display: {default: 'grid', [PHONE]: 'none'},
    gridAutoRows: 20,
    alignItems: 'center',
    textAlign: 'end',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  track: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: 100,
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    touchAction: 'pan-y',
  },
  source: {
    position: 'absolute',
    insetBlock: -4,
    borderRadius: 6,
    backgroundColor: 'var(--brand-wash)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-accent)',
    pointerEvents: 'none',
  },
  playhead: {
    position: 'absolute',
    insetBlock: -6,
    width: 2,
    marginInlineStart: -1,
    borderRadius: 2,
    backgroundColor: 'var(--color-text-primary)',
    pointerEvents: 'none',
  },
  bars: {position: 'absolute', inset: 0, width: '100%', height: '100%'},

  // Body ----------------------------------------------------------------------
  body: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 420px)', [STACKED]: 'minmax(0, 1fr)'},
    columnGap: 40,
    rowGap: 28,
    padding: {default: '24px 32px 20px', [PHONE]: '20px 16px'},
  },
  column: {display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, marginBottom: 6},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  note: {
    display: 'grid',
    gridTemplateColumns: '52px minmax(0, 1fr)',
    columnGap: 8,
    marginInline: -8,
    padding: '6px 8px',
    borderRadius: 'var(--radius-element)',
  },
  noteOn: {backgroundColor: 'var(--brand-wash)'},
  time: {
    alignSelf: 'start',
    justifySelf: 'start',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--brand-text)',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  noteText: {margin: 0, textWrap: 'pretty'},
  gap: {
    paddingInline: 5,
    borderRadius: 5,
    fontWeight: 600,
    color: 'var(--color-text-warning)',
    backgroundColor: 'var(--color-warning-muted)',
  },
  ask: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6},
  option: {
    minWidth: 40,
    height: 28,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 999,
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    color: 'inherit',
    backgroundColor: {default: 'var(--color-background-surface)', ':hover': {default: 'var(--color-background-surface)', [HOVER]: 'var(--color-overlay-hover)'}},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  decision: {gridTemplateColumns: '52px minmax(0, 1fr) auto'},
  faces: {display: 'flex', alignItems: 'center'},
  faceOver: {display: 'grid', marginInlineStart: -6, borderRadius: 999, boxShadow: '0 0 0 2px var(--color-background-surface)'},

  // To-dos --------------------------------------------------------------------
  action: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    minHeight: 60,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  owner: {
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  ownerEmpty: {boxShadow: 'inset 0 0 0 1.5px var(--color-warning)', color: 'var(--color-text-warning)', backgroundColor: 'var(--color-warning-muted)'},
  actionText: {
    boxSizing: 'border-box',
    width: 'calc(100% + 12px)',
    marginInlineStart: -6,
    padding: '1px 6px',
    borderWidth: 0,
    borderRadius: 6,
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '22px',
    color: 'inherit',
    resize: 'none',
    fieldSizing: 'content',
    display: 'block',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus': '2px solid var(--color-accent)'},
  },
  actionMeta: {display: 'flex', alignItems: 'center', gap: 10},
  task: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingInline: 10,
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--brand-text)',
    backgroundColor: 'var(--brand-wash)',
  },
  newItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
  },
  newIcon: {display: 'grid', placeItems: 'center', width: 32},
  newInput: {
    flexGrow: 1,
    minWidth: 0,
    height: 32,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: {default: 15, [PHONE]: 16},
    color: 'var(--color-text-primary)',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },

  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: {default: '16px 32px', [PHONE]: '14px 16px 20px'},
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  footActions: {display: 'flex', alignItems: 'center', gap: 8},
  fade: {transitionProperty: 'opacity', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
});

const rootVars = {
  '--color-accent': 'light-dark(#3B6B1E, #A9D882)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14260A)',
  '--brand-text': 'light-dark(#345E1A, #C0E6A0)',
  '--brand-wash': 'light-dark(rgba(59,107,30,0.10), rgba(169,216,130,0.14))',
  '--tape': 'light-dark(#F4F5EE, #26272A)',
} as CSSProperties;

// ============= PIECES =============

function Face({id, size = 24}: {id: PersonId; size?: 24 | 32}) {
  const {name, fill, ink} = PEOPLE[id];
  const tint = {'--color-neutral': fill, '--color-text-secondary': ink} as CSSProperties;
  return <Avatar name={name} size={size} style={tint} />;
}

function OwnerMenu({who, onPick}: {who: PersonId | null; onPick: (id: PersonId) => void}) {
  return (
    <DropdownMenu
      alignment="start"
      menuWidth={200}
      renderTrigger={props => (
        <button
          type="button"
          aria-label={who ? \`Owner: \${PEOPLE[who].name}. Change\` : 'Choose an owner'}
          {...props}
          {...stylex.props(styles.owner, !who && styles.ownerEmpty)}
        >
          {who ? <Face id={who} size={32} /> : <Icon icon={UserPlusIcon} size="sm" color="inherit" />}
        </button>
      )}
      items={PERSON_IDS.map(id => ({label: PEOPLE[id].name, icon: <Face id={id} />, onClick: () => onPick(id)}))}
    />
  );
}

function SpeakerMap({time, source, onSeek}: {time: number; source: [number, number] | null; onSeek: (time: number) => void}) {
  const onPointer = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onSeek(Math.min(LENGTH, Math.max(0, ((event.clientX - box.left) / box.width) * LENGTH)));
  };
  const onKey = (event: KeyboardEvent) => {
    const delta = event.key === 'ArrowRight' ? 10 : event.key === 'ArrowLeft' ? -10 : 0;
    if (!delta) return;
    event.preventDefault();
    onSeek(Math.min(LENGTH, Math.max(0, time + delta)));
  };
  return (
    <div {...stylex.props(styles.lanes)}>
      <div {...stylex.props(styles.laneNames)}>
        {LANES.map(lane => (
          <span key={lane.id} title={PEOPLE[lane.id].name}>
            {PEOPLE[lane.id].name.split(' ')[0]}
          </span>
        ))}
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Position in the recording"
        aria-valuemin={0}
        aria-valuemax={LENGTH}
        aria-valuenow={Math.round(time)}
        aria-valuetext={stamp(time)}
        {...stylex.props(styles.track)}
        onClick={onPointer}
        onKeyDown={onKey}
      >
        {source && (
          <span {...stylex.props(styles.source)} style={{left: \`\${(source[0] / LENGTH) * 100}%\`, width: \`\${((source[1] - source[0]) / LENGTH) * 100}%\`}} />
        )}
        <svg viewBox={\`0 0 \${LENGTH} 100\`} preserveAspectRatio="none" aria-hidden {...stylex.props(styles.bars)}>
          {LANES.map((lane, row) => (
            <g key={lane.id}>
              <rect x="0" y={row * 20 + 9.5} width={LENGTH} height="1" fill="var(--color-border-emphasized)" />
              {lane.parts.map(([from, to]) => (
                <rect key={from} x={from} y={row * 20 + 4.5} width={to - from} height="11" fill={PEOPLE[lane.id].bar} />
              ))}
            </g>
          ))}
        </svg>
        <span {...stylex.props(styles.playhead)} style={{left: \`\${(time / LENGTH) * 100}%\`}} />
      </div>
      <div {...stylex.props(styles.laneShare)}>
        {LANES.map(lane => <span key={lane.id}>{Math.round((lane.talk / ALL_TALK) * 100)}%</span>)}
      </div>
    </div>
  );
}

// ============= CARD =============

function NotesCard() {
  const toast = useToast();
  const [time, setTime] = useState(536);
  const [sourceId, setSourceId] = useState<string | null>('h3');
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [length, setLength] = useState<'short' | 'full'>('full');
  const [heard, setHeard] = useState<Record<string, string>>({});
  const [actions, setActions] = useState(ACTIONS);
  const [draft, setDraft] = useState('');
  const [sharedTo, setSharedTo] = useState<string | null>(null);
  const nextTask = useRef(232);
  const nextAction = useRef(1);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setTime(current => {
        const next = current + 0.2 * rate;
        if (next < TALK_END) return next;
        setIsPlaying(false);
        return TALK_END;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [isPlaying, rate]);

  const sources = useMemo(() => [...HIGHLIGHTS, ...DECISIONS, ...ACTIONS], []);
  const source = sources.find(item => item.id === sourceId) ?? null;
  const line = [...LINES].reverse().find(item => item.at <= time) ?? LINES[0];
  const shown = HIGHLIGHTS.filter(note => length === 'full' || note.isShort);
  const unsure = shown.filter(note => note.unsure && !heard[note.id]).length;
  const open = actions.filter(action => !action.task);
  const ready = open.filter(action => action.who);

  const cite = (item: {id: string; at: number}) => {
    setSourceId(item.id);
    setTime(item.at);
    setIsPlaying(true);
  };

  const patch = (id: string, change: Partial<Action>) =>
    setActions(all => all.map(action => (action.id === id ? {...action, ...change} : action)));

  const addTasks = (items: Action[]) => {
    const codes = new Map(items.map(item => {
      const code = \`ATL-\${nextTask.current}\`;
      nextTask.current += 1;
      return [item.id, code] as const;
    }));
    setActions(all => all.map(action => ({...action, task: codes.get(action.id) ?? action.task})));
    toast({body: items.length === 1 ? \`\${[...codes.values()][0]} created\` : \`\${items.length} tasks created\`});
  };

  const addAction = () => {
    if (!draft.trim()) return;
    const id = \`n\${nextAction.current}\`;
    nextAction.current += 1;
    setActions(all => [...all, {id, at: -1, to: -1, text: draft.trim(), who: null, due: 'no date', task: null}]);
    setDraft('');
  };

  const share = (channel: string) => {
    setSharedTo(channel);
    toast({
      body: \`Notes shared to #\${channel}\`,
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => setSharedTo(null)} />,
    });
  };

  const timeButton = (item: {id: string; at: number}) => (
    <button type="button" aria-label={\`Play from \${stamp(item.at)}\`} {...stylex.props(styles.time)} onClick={() => cite(item)}>
      {stamp(item.at)}
    </button>
  );

  return (
    <article {...stylex.props(styles.card)}>
      <header {...stylex.props(styles.head)}>
        <div {...stylex.props(styles.headText)}>
          <Heading level={1}>Launch sync</Heading>
          <span {...stylex.props(styles.quiet)}>Wednesday 8 July, 15:30 to 16:00</span>
        </div>
        <SegmentedControl label="Length of the notes" value={length} onChange={value => setLength(value as 'short' | 'full')} size="sm">
          <SegmentedControlItem value="short" label="Short" />
          <SegmentedControlItem value="full" label="Full" />
        </SegmentedControl>
      </header>

      <section aria-label="Recording" {...stylex.props(styles.tape)}>
        <div {...stylex.props(styles.caption)}>
          <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} {...stylex.props(styles.play)} onClick={() => setIsPlaying(value => !value)}>
            <Icon icon={isPlaying ? PauseIcon : PlayIcon} size="sm" color="inherit" style={{fill: 'currentColor'}} />
          </button>
          <p {...stylex.props(styles.words)}>
            <span {...stylex.props(styles.strong)}>{PEOPLE[line.who].name.split(' ')[0]}</span> {line.at === 536 && heard.h3 ? line.text.replace('(unclear)', heard.h3) : line.text}
          </p>
          <span {...stylex.props(styles.tapeClock, styles.quiet)}>
            <span style={{color: 'var(--color-text-primary)'}}>{stamp(time)}</span> / {stamp(LENGTH)}
            <br />
            <button
              type="button"
              aria-label={\`Speed \${rate}. Change\`}
              {...stylex.props(styles.rate)}
              onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
            >
              {rate}x
            </button>
          </span>
        </div>
        <SpeakerMap
          time={time}
          source={source ? [source.at, source.to] : null}
          onSeek={next => {
            setTime(next);
            setSourceId(null);
          }}
        />
      </section>

      <div {...stylex.props(styles.body)}>
        <div {...stylex.props(styles.column)}>
          <section>
            <div {...stylex.props(styles.sectionHead)}>
              <Heading level={3} accessibilityLevel={2}>Highlights</Heading>
            </div>
            <ul {...stylex.props(styles.list)}>
              {shown.map(note => {
                const answer = heard[note.id];
                return (
                  <li key={note.id} {...stylex.props(styles.note, note.id === sourceId && styles.noteOn)}>
                    {timeButton(note)}
                    <div>
                      <p {...stylex.props(styles.noteText)}>
                        {note.unsure ? (
                          <>
                            {note.unsure.before}
                            {answer ?? <span {...stylex.props(styles.gap)}>{note.unsure.options.join(' or ')}</span>}
                            {note.unsure.after}
                          </>
                        ) : (
                          note.text
                        )}
                      </p>
                      {note.unsure && !answer && (
                        <div {...stylex.props(styles.ask)}>
                          <span {...stylex.props(styles.quiet)}>{note.unsure.why} Which is right?</span>
                          {note.unsure.options.map(option => (
                            <button key={option} type="button" {...stylex.props(styles.option)} onClick={() => setHeard(all => ({...all, [note.id]: option}))}>
                              {option}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <div {...stylex.props(styles.sectionHead)}>
              <Heading level={3} accessibilityLevel={2}>Decided</Heading>
            </div>
            <ul {...stylex.props(styles.list)}>
              {DECISIONS.map(item => (
                <li key={item.id} {...stylex.props(styles.note, styles.decision, item.id === sourceId && styles.noteOn)}>
                  {timeButton(item)}
                  <p {...stylex.props(styles.noteText, styles.strong)}>{item.text}</p>
                  <span role="img" aria-label={\`Agreed by \${item.by.map(id => PEOPLE[id].name).join(', ')}\`} {...stylex.props(styles.faces)}>
                    {item.by.map(id => <span key={id} {...stylex.props(styles.faceOver)}><Face id={id} /></span>)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section>
          <div {...stylex.props(styles.sectionHead)}>
            <Heading level={3} accessibilityLevel={2}>To do</Heading>
            {ready.length > 1 && <Button label={\`Add \${ready.length} as tasks\`} size="sm" variant="secondary" onClick={() => addTasks(ready)} />}
          </div>
          <ul {...stylex.props(styles.list)}>
            {actions.map(action => (
              <li key={action.id} {...stylex.props(styles.action)}>
                <OwnerMenu who={action.who} onPick={who => patch(action.id, {who})} />
                <div style={{minWidth: 0, paddingBlock: 8}}>
                  <textarea
                    rows={1}
                    aria-label="To-do"
                    value={action.text}
                    {...stylex.props(styles.actionText)}
                    onChange={event => patch(action.id, {text: event.target.value.replace(/\\n/g, ' ')})}
                    onKeyDown={event => {
                      if (event.key === 'Enter') event.currentTarget.blur();
                    }}
                  />
                  <span {...stylex.props(styles.actionMeta, styles.quiet)}>
                    {action.at >= 0 && timeButton(action)}
                    {action.who ? action.due : \`Nobody took this, \${action.due}\`}
                  </span>
                </div>
                {action.task ? (
                  <span {...stylex.props(styles.task)}>
                    <Icon icon={CheckIcon} size="xsm" color="inherit" />
                    {action.task}
                  </span>
                ) : (
                  <IconButton
                    label={action.who ? 'Add as a task' : 'Choose an owner first'}
                    tooltip={action.who ? 'Add as a task' : 'Choose an owner first'}
                    variant="secondary"
                    size="sm"
                    isDisabled={!action.who}
                    icon={<Icon icon={PlusIcon} size="sm" />}
                    onClick={() => addTasks([action])}
                  />
                )}
              </li>
            ))}
            <li {...stylex.props(styles.newItem)}>
              <span {...stylex.props(styles.newIcon)}><Icon icon={PlusIcon} size="sm" color="inherit" /></span>
              <input
                value={draft}
                placeholder="Something we missed"
                aria-label="New to-do"
                {...stylex.props(styles.newInput)}
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') addAction();
                }}
              />
              {draft.trim() && <Button label="Add" size="sm" variant="ghost" onClick={addAction} />}
            </li>
          </ul>
        </section>
      </div>

      <footer {...stylex.props(styles.foot)}>
        <span {...stylex.props(styles.quiet)} aria-live="polite">
          {sharedTo
            ? \`Shared to #\${sharedTo}. Edits show up there too.\`
            : unsure > 0
              ? \`Written by Kestrel AI. \${unsure} line still needs a check.\`
              : 'Written by Kestrel AI. Every line has been checked.'}
        </span>
        <span {...stylex.props(styles.footActions)}>
          {sharedTo ? (
            <Button label="Stop sharing" variant="secondary" onClick={() => setSharedTo(null)} />
          ) : (
            <DropdownMenu
              alignment="end"
              placement="above"
              button={{label: unsure > 0 ? 'Share anyway' : 'Share', variant: unsure > 0 ? 'secondary' : 'primary'}}
              items={CHANNELS.map(channel => ({label: \`#\${channel}\`, onClick: () => share(channel)}))}
            />
          )}
        </span>
      </footer>
    </article>
  );
}

export default function MeetingNotesAiCard() {
  return (
    <ToastViewport position="bottomStart">
      <div {...stylex.props(styles.root)} style={rootVars}>
        <NotesCard />
      </div>
    </ToastViewport>
  );
}
`;export{e as default};