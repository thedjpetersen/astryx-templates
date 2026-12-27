var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Composer State Gallery — one agent composer in all six of its states ("Quill").
 *
 * Frame: top bar (56px) | state switcher | stage (live composer beside its
 * spec) | gallery of the same six states at rest.
 *
 * There is one Composer component. The stage and the six specimens are
 * separate instances of it, so every specimen works. The state name is never
 * stored: it is read from what the composer holds, which is why typing "/" or
 * dropping a file on the stage moves the switcher by itself.
 *
 * Responsive contract:
 * - >=1040px: stage and spec side by side; specimens in two columns.
 * - <1040px: the spec moves under the stage and specimens stack.
 * - <640px: the switcher becomes three by two, composer controls grow, the
 *   token count shows as a ring only, and queued rows keep just Retry and
 *   Remove.
 *
 * Container policy: composers are the only surfaces. Menus, queue and notices
 * share one shelf that attaches to the top of the field.
 *
 * Fixture policy: fixed people, files and token counts. Timers only advance
 * simulated work.
 */

import {useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  ArrowUpIcon,
  AtSignIcon,
  FileTextIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SquareIcon,
  SquareSlashIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type StateId = 'idle' | 'command' | 'mention' | 'queue' | 'drop' | 'stop';

const COMMANDS = [
  {id: 'research', note: 'Read sources and report back', placeholder: 'What should I look into?', options: ['Web', 'Docs', 'Code']},
  {id: 'review', note: 'Check a change before it ships', placeholder: 'Which change should I review?', options: ['Bugs', 'Style', 'Tests']},
  {id: 'plan', note: 'Agree on steps before any edits', placeholder: 'What are we building?', options: ['Brief', 'Detailed']},
  {id: 'explain', note: 'Walk through how something works', placeholder: 'What should I explain?', options: ['Short', 'In depth']},
];
type Command = (typeof COMMANDS)[number];

const MENTIONS = [
  {id: 'dana', name: 'Dana Reyes', note: 'Release manager', isFile: false},
  {id: 'joey', name: 'Joey Yu', note: 'Payments', isFile: false},
  {id: 'priya', name: 'Priya Natarajan', note: 'Design systems', isFile: false},
  {id: 'deploy', name: 'deploy.yml', note: '.github/workflows', isFile: true},
  {id: 'data', name: 'daily-runs.csv', note: 'data/ci', isFile: true},
];

const SUGGESTIONS = ['Summarize the diff so far', 'Draft release notes', 'Explain the failing test'];
const SAMPLE_FILES = ['trace-0412.json', 'checkout.png', 'notes.md'];

type QueueStatus = 'queued' | 'sending' | 'steered' | 'failed';
interface Queued {
  id: string;
  text: string;
  status: QueueStatus;
}

const QUEUE: Queued[] = [
  {id: 'q1', text: 'Use the staging database, not production', status: 'steered'},
  {id: 'q2', text: 'Rerun the flaky suite', status: 'sending'},
  {id: 'q3', text: 'Update the README badges too', status: 'queued'},
  {id: 'q4', text: 'Move CI to Node 22', status: 'failed'},
];

interface ComposerState {
  text: string;
  command: Command | null;
  options: string[];
  files: string[];
  menu: 'command' | 'mention' | null;
  cursor: number;
  isWorking: boolean;
  isStopping: boolean;
  queue: Queued[];
  isDragging: boolean;
}

const EMPTY: ComposerState = {text: '', command: null, options: [], files: [], menu: null, cursor: 0, isWorking: false, isStopping: false, queue: [], isDragging: false};

const PRESETS: Record<StateId, ComposerState> = {
  idle: EMPTY,
  command: {...EMPTY, command: COMMANDS[0], options: ['Docs', 'Code']},
  mention: {...EMPTY, text: 'Ask @', menu: 'mention', cursor: 1},
  queue: {...EMPTY, isWorking: true, queue: QUEUE},
  drop: {...EMPTY, text: 'Compare these two runs', files: ['trace-0412.json'], isDragging: true},
  stop: {...EMPTY, isWorking: true, isStopping: true, queue: [{id: 's1', text: 'Then clean up the temp branches', status: 'queued'}]},
};

const SPECS: Record<StateId, {name: string; line: string; enter: string; leave: string; keys: [string, string][]}> = {
  idle: {
    name: 'Idle',
    line: 'Empty field with three starting points.',
    enter: 'Nothing is typed, attached or running.',
    leave: 'Type, attach a file or pick a suggestion.',
    keys: [['enter', 'Send'], ['shift+enter', 'New line']],
  },
  command: {
    name: 'Command',
    line: 'A command takes the front of the field and brings its own options.',
    enter: 'Type / at the start, or use the slash button.',
    leave: 'Send it, or press Backspace in an empty field.',
    keys: [['up', 'Previous'], ['down', 'Next'], ['enter', 'Choose'], ['backspace', 'Remove']],
  },
  mention: {
    name: 'Mention',
    line: 'People and files in one list, filtered as you type.',
    enter: 'Type @ after a space, or use the @ button.',
    leave: 'Choose someone, or press Escape to keep the text.',
    keys: [['up', 'Previous'], ['down', 'Next'], ['enter', 'Insert'], ['escape', 'Close']],
  },
  queue: {
    name: 'Queue',
    line: 'Messages sent during a run wait here, in order.',
    enter: 'Send while the agent is working.',
    leave: 'The run ends and the next message goes out.',
    keys: [['enter', 'Add to queue']],
  },
  drop: {
    name: 'Drop',
    line: 'The whole composer is the target, not a small box.',
    enter: 'Drag files over the composer.',
    leave: 'Drop them to attach, or drag away.',
    keys: [['escape', 'Cancel']],
  },
  stop: {
    name: 'Stop',
    line: 'Stop asks nicely first. Force stop asks you to confirm.',
    enter: 'Press Stop during a run.',
    leave: 'Keep running, or force stop.',
    keys: [['escape', 'Keep running']],
  },
};
const ORDER = Object.keys(SPECS) as StateId[];

const WINDOW = 200000;
const BASE_TOKENS = 84211;
const FILE_TOKENS = 1840;

/** The state is a reading of what the composer holds, never a stored value. */
function stateOf(state: ComposerState): StateId {
  if (state.isDragging) return 'drop';
  if (state.isStopping) return 'stop';
  if (state.menu === 'mention') return 'mention';
  if (state.menu === 'command' || state.command) return 'command';
  if (state.isWorking || state.queue.length > 0) return 'queue';
  return 'idle';
}

/** The word being typed after @, or after / at the very start. */
const wordAfter = (text: string, sign: '@' | '/') => (sign === '/' ? /^\\/(\\w*)$/ : /(?:^|\\s)@([\\w.-]*)$/).exec(text)?.[1];

function menuItems(state: ComposerState) {
  if (state.menu === 'command') {
    const word = (wordAfter(state.text, '/') ?? '').toLowerCase();
    return COMMANDS.filter(command => command.id.startsWith(word));
  }
  if (state.menu === 'mention') {
    const word = (wordAfter(state.text, '@') ?? '').toLowerCase();
    return MENTIONS.filter(item => item.name.toLowerCase().includes(word));
  }
  return [];
}

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const STACKED = '@media (max-width: 1039px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Quill's leaf green on a neutral page, so state color is the loudest thing here. */
const theme = {
  '--color-accent': 'light-dark(#3A7320, #A6DA83)',
  '--color-text-accent': 'light-dark(#2F611A, #B9E59B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14260A)',
  '--color-accent-muted': 'light-dark(rgba(58, 115, 32, 0.10), rgba(166, 218, 131, 0.14))',
  '--color-background-body': 'light-dark(#F5F6F2, #11130F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1E18)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1E18)',
  '--color-text-secondary': 'light-dark(#585F51, #A9B0A1)',
  '--q-shelf': 'light-dark(#E8EBE1, #262A21)',
  '--q-line': 'light-dark(#D3D8CA, #41473A)',
  '--q-bad': 'light-dark(#B4262F, #FF9A9C)',
  '--q-bad-wash': 'light-dark(rgba(180, 38, 47, 0.09), rgba(255, 154, 156, 0.13))',
  '--q-steer': 'light-dark(#7B4FB8, #C9A9F5)',
  '--q-busy': 'light-dark(#24699E, #8CC6F0)',
} as CSSProperties;

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const breathe = stylex.keyframes({'0%': {opacity: 0.4}, '50%': {opacity: 1}, '100%': {opacity: 0.4}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  bad: {color: 'var(--q-bad)'},
  keep: {flexShrink: 0},

  // ---- page ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, boxSizing: 'border-box', paddingInlineStart: {default: 24, [PHONE]: 16}, paddingInlineEnd: 14},
  mark: {width: 24, height: 24, flexShrink: 0},
  page: {maxWidth: 1160, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 24, [PHONE]: 16}, paddingBottom: 72},

  // ---- switcher ----
  switcher: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [PHONE]: 'repeat(3, minmax(0, 1fr))'}, gap: {default: 8, [PHONE]: 4}},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingTop: 12, paddingBottom: 9, borderRadius: 'var(--radius-element)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontWeight: 500, transitionProperty: 'background-color, color', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  tabOn: {backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-surface)'}, color: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  mini: {display: 'block', width: 92, height: 46},

  // ---- stage ----
  stage: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 720px) minmax(0, 1fr)', [STACKED]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, alignItems: 'end', paddingTop: 28, paddingBottom: {default: 40, [PHONE]: 28}},
  live: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', minHeight: {default: 312, [PHONE]: 296}},
  spec: {alignSelf: {default: 'end', [STACKED]: 'start'}, minWidth: 0, paddingBottom: 4},
  specName: {fontSize: '1.5rem', lineHeight: '30px', letterSpacing: '-0.015em'},
  specLine: {margin: 0, marginTop: 4, marginBottom: 16, fontSize: '0.9375rem', lineHeight: '23px', textWrap: 'pretty'},
  facts: {display: 'grid', gridTemplateColumns: {default: '1fr', [STACKED]: '1fr 1fr', [PHONE]: '1fr'}, gap: 12, margin: 0},
  dd: {margin: 0, textWrap: 'pretty'},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 8, marginTop: 4},
  keyPair: {display: 'inline-flex', alignItems: 'center', gap: 6},

  // ---- gallery ----
  gallery: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [STACKED]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 36, paddingTop: 28, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--q-line)'},
  specimen: {display: 'flex', flexDirection: 'column', minWidth: 0},
  specimenHead: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, marginBottom: 10},

  // ---- composer ----
  composer: {position: 'relative', minWidth: 0},
  pills: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10},
  pill: {height: {default: 32, [PHONE]: 40}, paddingInline: 14, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 0 0 0 1px var(--q-line)', fontSize: '0.8125rem', fontWeight: 500},
  shelf: {marginInline: 12, padding: 6, borderStartStartRadius: 'var(--radius-container)', borderStartEndRadius: 'var(--radius-container)', backgroundColor: 'var(--q-shelf)'},
  shelfBad: {backgroundColor: 'var(--color-background-body)', backgroundImage: 'linear-gradient(var(--q-bad-wash), var(--q-bad-wash))'},
  shelfText: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, paddingInlineStart: 10},
  box: {position: 'relative', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 14px var(--color-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 14px var(--color-shadow)'}, transitionProperty: 'box-shadow', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  boxLit: {boxShadow: '0 0 0 1.5px var(--color-accent), 0 0 0 5px var(--color-accent-muted)'},
  boxBad: {boxShadow: '0 0 0 1.5px var(--q-bad)'},
  files: {display: 'flex', flexWrap: 'wrap', gap: 6, paddingInline: 12, paddingTop: 12},
  file: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, maxWidth: '100%', paddingInlineStart: 10, paddingInlineEnd: 4, borderRadius: 'var(--radius-inner)', boxShadow: 'inset 0 0 0 1px var(--q-line)', fontSize: '0.8125rem'},
  x: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'}, color: 'var(--color-text-secondary)'},

  line: {display: 'flex', alignItems: 'flex-start', gap: 8, paddingInline: 16, paddingTop: 14, paddingBottom: 4},
  command: {display: 'inline-flex', alignItems: 'center', gap: 2, height: 24, flexShrink: 0, paddingInlineStart: 9, paddingInlineEnd: 2, borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontWeight: 600, fontSize: '0.8125rem'},
  commandX: {color: 'inherit', width: 20, height: 20},
  // The mirror sizes the field and paints mention highlights behind the text.
  field: {display: 'grid', flexGrow: 1, minWidth: 0, minHeight: 24, maxHeight: 168, overflowY: 'auto'},
  mirror: {gridArea: '1 / 1', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: 'transparent', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '24px', pointerEvents: 'none', userSelect: 'none'},
  mirrorMark: {backgroundColor: 'var(--color-accent-muted)', borderRadius: 5, boxShadow: '0 0 0 2px var(--color-accent-muted)'},
  input: {gridArea: '1 / 1', display: 'block', width: '100%', height: '100%', boxSizing: 'border-box', padding: 0, margin: 0, borderWidth: 0, outline: 'none', resize: 'none', overflow: 'hidden', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '24px', '::placeholder': {color: 'var(--color-text-secondary)'}},

  controls: {display: 'flex', alignItems: 'center', gap: 2, padding: 8},
  option: {height: {default: 28, [PHONE]: 36}, paddingInline: 10, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontSize: '0.8125rem', fontWeight: 500},
  optionOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-text-accent)'},
  divider: {width: 1, height: 18, marginInline: 6, backgroundColor: 'var(--q-line)'},
  meter: {display: 'inline-flex', alignItems: 'center', gap: 8, marginInlineEnd: 8, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  end: {display: 'flex', alignItems: 'center', gap: 6},
  drop: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', backgroundImage: 'linear-gradient(var(--color-accent-muted), var(--color-accent-muted))', color: 'var(--color-text-accent)', textAlign: 'center', pointerEvents: 'none'},
  dropEdge: {position: 'absolute', inset: 6, width: 'calc(100% - 12px)', height: 'calc(100% - 12px)', overflow: 'visible'},
  dropBody: {display: 'flex', alignItems: 'center', gap: 14, fontWeight: 600, fontSize: '0.9375rem'},

  // ---- menus and queue ----
  list: {listStyle: 'none', margin: 0, padding: 0},
  item: {display: 'flex', alignItems: 'center', gap: 10, minHeight: {default: 36, [PHONE]: 44}, paddingInline: 10, borderRadius: 'var(--radius-inner)', cursor: 'pointer'},
  itemOn: {backgroundColor: 'var(--color-background-surface)', boxShadow: '0 1px 2px var(--color-shadow)'},
  itemNote: {fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  glyph: {display: 'grid', placeItems: 'center', width: 24, height: 24, flexShrink: 0, borderRadius: 'var(--radius-inner)', color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-overlay-hover)'},
  queueRow: {display: 'flex', alignItems: 'center', gap: 8, minHeight: {default: 34, [PHONE]: 44}, paddingInlineStart: 10},
  status: {display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, width: 78, fontSize: '0.8125rem', fontWeight: 500},
  dot: {width: 8, height: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'currentColor', flexShrink: 0},
  dotOpen: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1.5px currentColor'},
  ring: {width: 12, height: 12, marginInline: -2, animationName: {default: spin, [CALM]: 'none'}, animationDuration: '900ms', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  tone: (color: string) => ({color}),
  working: {animationName: {default: breathe, [CALM]: 'none'}, animationDuration: '1800ms', animationIterationCount: 'infinite', animationTimingFunction: EASE},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function QuillMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M21 3C11 3 5 9 4.5 17.5L9 13c4.5.5 9.5-2 12-10z" style={{fill: 'var(--color-accent)'}} />
      <path d="M4.5 17.5 3 21" fill="none" strokeWidth="2.4" strokeLinecap="round" style={{stroke: 'var(--color-accent)'}} />
      <path d="M9 13c4 1.6 7 .8 8.6-2.2-2 .3-5 .4-8.6 2.2z" style={{fill: 'var(--color-accent)'}} opacity="0.45" />
    </svg>
  );
}

/** A schematic of each state, drawn on the same small composer. */
function MiniState({id}: {id: StateId}) {
  const line = {stroke: 'var(--q-line)'};
  const ink = {fill: 'var(--q-line)'};
  const accent = {fill: 'var(--color-accent)'};
  const tall = id === 'mention' || id === 'queue';
  return (
    <svg viewBox="0 0 92 46" aria-hidden="true" {...stylex.props(s.mini)}>
      {id === 'idle' && (
        <>
          <rect x="4" y="9" width="24" height="7" rx="3.5" style={ink} />
          <rect x="31" y="9" width="30" height="7" rx="3.5" style={ink} />
        </>
      )}
      {tall && <path d="M10 22V6a4 4 0 0 1 4-4h64a4 4 0 0 1 4 4v16z" style={{fill: 'var(--q-shelf)'}} />}
      {id === 'mention' && (
        <>
          <rect x="13" y="5" width="66" height="7" rx="2.5" style={accent} opacity="0.3" />
          <circle cx="18" cy="8.5" r="2" style={accent} />
          <circle cx="18" cy="16.5" r="2" style={ink} />
          <path d="M24 8.5h22M24 16.5h30" strokeWidth="2.4" strokeLinecap="round" style={line} />
        </>
      )}
      {id === 'queue' && (
        <>
          <circle cx="18" cy="8" r="2" style={{fill: 'var(--q-steer)'}} />
          <circle cx="18" cy="15.5" r="2" style={{fill: 'var(--q-busy)'}} />
          <path d="M24 8h34M24 15.5h26" strokeWidth="2.4" strokeLinecap="round" style={line} />
        </>
      )}
      {id === 'stop' && <path d="M10 22v-6a4 4 0 0 1 4-4h64a4 4 0 0 1 4 4v6z" style={{fill: 'var(--q-bad)'}} opacity="0.22" />}
      <rect x="4.75" y="20.75" width="82.5" height="24" rx="7" strokeWidth="1.5" strokeDasharray={id === 'drop' ? '4 3' : undefined} style={{fill: 'var(--color-background-surface)', stroke: id === 'drop' ? 'var(--color-accent)' : id === 'stop' ? 'var(--q-bad)' : 'var(--q-line)'}} />
      {id === 'drop' ? (
        <path d="M46 28v8M42.5 33l3.5 3.5 3.5-3.5M40 40h12" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{stroke: 'var(--color-accent)'}} />
      ) : (
        <>
          {id === 'command' ? <rect x="10" y="26" width="24" height="7" rx="2.5" style={accent} /> : <path d="M11 29.5h20" strokeWidth="2.4" strokeLinecap="round" style={line} />}
          {id === 'mention' && <path d="M36 29.5h6" strokeWidth="2.4" strokeLinecap="round" style={{stroke: 'var(--color-accent)'}} />}
          {id === 'stop' ? <rect x="58" y="34" width="24" height="7.5" rx="3.75" style={{fill: 'var(--q-bad)'}} /> : <circle cx="78.5" cy="37" r="4" style={accent} opacity={id === 'idle' ? 0.4 : 1} />}
        </>
      )}
    </svg>
  );
}

const QUEUE_META: Record<QueueStatus, {label: string; color: string}> = {
  queued: {label: 'Queued', color: 'var(--color-text-secondary)'},
  sending: {label: 'Sending', color: 'var(--q-busy)'},
  steered: {label: 'Steered', color: 'var(--q-steer)'},
  failed: {label: 'Failed', color: 'var(--q-bad)'},
};

function QueueStatusLabel({status}: {status: QueueStatus}) {
  const {label, color} = QUEUE_META[status];
  return (
    <span {...stylex.props(s.status, s.tone(color))}>
      {status === 'sending' ? (
        <svg viewBox="0 0 12 12" aria-hidden="true" {...stylex.props(s.ring)}>
          <path d="M6 1.5A4.5 4.5 0 1 1 1.5 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        <span {...stylex.props(s.dot, status === 'queued' && s.dotOpen)} />
      )}
      {label}
    </span>
  );
}

function Meter({tokens}: {tokens: number}) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const around = 2 * Math.PI * 6;
  return (
    <span {...stylex.props(s.meter)} role="img" aria-label={\`\${tokens.toLocaleString('en-US')} of \${WINDOW.toLocaleString('en-US')} tokens used\`}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2.4" style={{stroke: 'var(--q-line)'}} />
        <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2.4" strokeDasharray={\`\${(tokens / WINDOW) * around} \${around}\`} transform="rotate(-90 8 8)" style={{stroke: 'var(--color-accent)'}} />
      </svg>
      {!isPhone && \`\${tokens.toLocaleString('en-US')} of 200K\`}
    </span>
  );
}

/** Text with chosen mentions marked, laid out exactly like the textarea above it. */
function Mirror({text}: {text: string}) {
  const names = MENTIONS.map(item => item.name.replace('.', '\\\\.')).join('|');
  const parts = text.split(new RegExp(\`(@(?:\${names}))\`, 'g'));
  return (
    <div aria-hidden="true" {...stylex.props(s.mirror)}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} {...stylex.props(s.mirrorMark)}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
      {'\\u200b'}
    </div>
  );
}

// ============= COMPOSER =============

interface ComposerProps {
  state: ComposerState;
  onChange: (update: (now: ComposerState) => ComposerState) => void;
  /** Names this instance for assistive technology. */
  name: string;
  /** Keep the state's emphasis even without focus, for specimens. */
  isPosed?: boolean;
}

function Composer({state, onChange, name, isPosed}: ComposerProps) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [isConfirming, setIsConfirming] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const depth = useRef(0);
  const nextId = useRef(1);
  const id = stateOf(state);
  const items = menuItems(state);
  const cursor = Math.min(state.cursor, Math.max(0, items.length - 1));
  const listId = \`menu-\${name.replace(/\\W+/g, '-')}\`;
  const size = isPhone ? 'lg' : 'md';
  const set = (patch: Partial<ComposerState>) => onChange(now => ({...now, ...patch}));
  const tokens = BASE_TOKENS + Math.ceil(state.text.length / 4) + state.files.length * FILE_TOKENS;

  // Anything marked as sending lands a moment later.
  const sending = state.queue.find(entry => entry.status === 'sending')?.id;
  useEffect(() => {
    if (!sending || isPosed) {
      return undefined;
    }
    const timer = setTimeout(() => onChange(now => ({...now, queue: now.queue.map(entry => (entry.id === sending ? {...entry, status: 'steered'} : entry))})), 1600);
    return () => clearTimeout(timer);
  }, [sending, isPosed, onChange]);

  const write = (text: string) => {
    const menu = !state.command && wordAfter(text, '/') !== undefined ? 'command' : wordAfter(text, '@') !== undefined ? 'mention' : null;
    set({text, menu, cursor: 0});
  };
  const choose = (index: number) => {
    const item = items[index];
    if (!item) {
      return;
    }
    if ('placeholder' in item) {
      set({command: item, options: [item.options[0]], text: '', menu: null});
    } else {
      set({text: state.text.replace(/@[\\w.-]*$/, \`@\${item.name} \`), menu: null});
    }
    input.current?.focus();
  };
  const openMenu = (menu: 'command' | 'mention') => {
    if (state.menu === menu) {
      set({menu: null});
    } else if (menu === 'command') {
      set({text: '/', command: null, menu, cursor: 0});
    } else {
      set({text: \`\${state.text}\${state.text === '' || state.text.endsWith(' ') ? '' : ' '}@\`, menu, cursor: 0});
    }
    input.current?.focus();
  };
  const send = () => {
    const text = [state.command && \`/\${state.command.id}\`, state.text.trim()].filter(Boolean).join(' ');
    if (!text && state.files.length === 0) {
      return;
    }
    if (state.isWorking) {
      const entry: Queued = {id: \`n\${name}\${nextId.current++}\`, text: text || state.files.join(', '), status: 'queued'};
      onChange(now => ({...now, text: '', command: null, options: [], files: [], menu: null, queue: [...now.queue, entry]}));
    } else {
      set({text: '', command: null, options: [], files: [], menu: null, isWorking: true, isStopping: false});
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    const hasMenu = state.menu !== null && items.length > 0;
    if (hasMenu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      set({cursor: (cursor + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length});
    } else if (hasMenu && (event.key === 'Enter' || event.key === 'Tab')) {
      event.preventDefault();
      choose(cursor);
    } else if (event.key === 'Escape') {
      set({menu: null, isDragging: false, isStopping: false});
    } else if (event.key === 'Backspace' && state.text === '' && state.command) {
      set({command: null, options: []});
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  // dragenter and dragleave fire for every child, so count them.
  const onDrag = (event: DragEvent, by: 1 | -1) => {
    event.preventDefault();
    depth.current += by;
    set({isDragging: depth.current > 0});
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    depth.current = 0;
    const names = Array.from(event.dataTransfer.files, file => file.name);
    set({isDragging: false, files: [...new Set([...state.files, ...names])]});
  };

  const attach = () => {
    const next = SAMPLE_FILES.find(file => !state.files.includes(file));
    if (next) {
      set({files: [...state.files, next]});
    }
  };
  const patchQueue = (entryId: string, status: QueueStatus) => set({queue: state.queue.map(entry => (entry.id === entryId ? {...entry, status} : entry))});
  const isEmpty = state.text.trim() === '' && state.files.length === 0 && !state.command;

  let shelf: ReactNode = null;
  if (state.menu) {
    shelf = (
      <ul role="listbox" id={listId} aria-label={state.menu === 'command' ? 'Commands' : 'People and files'} {...stylex.props(s.list)}>
        {items.length === 0 && <li {...stylex.props(s.shelfText, s.quiet)}>Nothing matches “{wordAfter(state.text, state.menu === 'command' ? '/' : '@')}”</li>}
        {items.map((item, i) => (
          <li
            key={item.id}
            id={\`\${listId}-\${i}\`}
            role="option"
            aria-selected={i === cursor}
            onPointerMove={() => i !== cursor && set({cursor: i})}
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose(i)}
            {...stylex.props(s.item, i === cursor && s.itemOn)}>
            {'placeholder' in item ? (
              <span {...stylex.props(s.strong)} style={{width: 76}}>
                /{item.id}
              </span>
            ) : (
              <>
                {item.isFile ? (
                  <span {...stylex.props(s.glyph)}>
                    <Icon icon={FileTextIcon} size="xsm" color="inherit" />
                  </span>
                ) : (
                  <Avatar name={item.name} size={24} alt="" />
                )}
                <span {...stylex.props(s.strong, s.truncate)}>{item.name}</span>
              </>
            )}
            <span {...stylex.props(s.itemNote, s.grow, s.truncate)}>{item.note}</span>
            {i === cursor && !isPhone && <Kbd keys="enter" />}
          </li>
        ))}
      </ul>
    );
  } else if (state.isStopping) {
    shelf = (
      <div {...stylex.props(s.shelfText, s.bad)} role="status">
        <span {...stylex.props(s.grow, s.truncate)}>{isPhone ? 'Stopping 2 sandboxes' : 'Stopping after 2 sandboxes finish this step'}</span>
        <Button size="sm" variant="ghost" label="Keep running" xstyle={s.keep} onClick={() => set({isStopping: false})} />
      </div>
    );
  } else if (state.queue.length > 0 || state.isWorking) {
    shelf = (
      <ul aria-label="Queued messages" {...stylex.props(s.list)}>
        {state.queue.length === 0 && (
          <li {...stylex.props(s.shelfText, s.quiet)}>
            <span {...stylex.props(s.working)}>Working</span>
          </li>
        )}
        {state.queue.map(entry => (
          <li key={entry.id} {...stylex.props(s.queueRow)}>
            <QueueStatusLabel status={entry.status} />
            <span {...stylex.props(s.grow, s.truncate)}>{entry.text}</span>
            {entry.status === 'queued' && !isPhone && (
              <>
                <Button size="sm" variant="ghost" label="Send now" xstyle={s.keep} onClick={() => patchQueue(entry.id, 'sending')} />
                <IconButton size="sm" variant="ghost" label={\`Edit \${entry.text}\`} tooltip="Edit" icon={<Icon icon={PencilIcon} size="xsm" color="inherit" />} onClick={() => set({text: entry.text, queue: state.queue.filter(other => other.id !== entry.id)})} />
              </>
            )}
            {entry.status === 'failed' && <Button size="sm" variant="ghost" label="Retry" xstyle={s.keep} onClick={() => patchQueue(entry.id, 'sending')} />}
            <IconButton size={isPhone ? 'md' : 'sm'} variant="ghost" label={\`Remove \${entry.text}\`} isDisabled={entry.status === 'sending'} icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => set({queue: state.queue.filter(other => other.id !== entry.id)})} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div role="group" aria-label={name} {...stylex.props(s.composer)} onDragEnter={event => onDrag(event, 1)} onDragLeave={event => onDrag(event, -1)} onDragOver={event => event.preventDefault()} onDrop={onDrop}>
      {id === 'idle' && isEmpty && (
        <div {...stylex.props(s.pills)}>
          {SUGGESTIONS.map(suggestion => (
            <Tap
              key={suggestion}
              xstyle={s.pill}
              onClick={() => {
                set({text: suggestion});
                input.current?.focus();
              }}>
              {suggestion}
            </Tap>
          ))}
        </div>
      )}
      {shelf && <div {...stylex.props(s.shelf, state.isStopping && !state.menu && s.shelfBad)}>{shelf}</div>}
      <div {...stylex.props(s.box, isPosed && (id === 'command' || id === 'mention') && s.boxLit, id === 'drop' && s.boxLit, id === 'stop' && s.boxBad)}>
        {state.files.length > 0 && (
          <div {...stylex.props(s.files)}>
            {state.files.map(file => (
              <span key={file} {...stylex.props(s.file)}>
                <Icon icon={FileTextIcon} size="xsm" color="secondary" />
                <span {...stylex.props(s.truncate)}>{file}</span>
                <Tap xstyle={s.x} aria-label={\`Remove \${file}\`} onClick={() => set({files: state.files.filter(other => other !== file)})}>
                  <Icon icon={XIcon} size="xsm" color="inherit" />
                </Tap>
              </span>
            ))}
          </div>
        )}
        <div {...stylex.props(s.line)}>
          {state.command && (
            <span {...stylex.props(s.command)}>
              /{state.command.id}
              <Tap xstyle={[s.x, s.commandX]} aria-label={\`Remove \${state.command.id} command\`} onClick={() => set({command: null, options: []})}>
                <Icon icon={XIcon} size="xsm" color="inherit" />
              </Tap>
            </span>
          )}
          <div {...stylex.props(s.field)}>
            <Mirror text={state.text} />
            <textarea
              ref={input}
              rows={1}
              aria-label={\`\${name}, message\`}
              role="combobox"
              aria-expanded={state.menu !== null}
              aria-controls={listId}
              aria-activedescendant={state.menu && items.length > 0 ? \`\${listId}-\${cursor}\` : undefined}
              placeholder={state.command ? state.command.placeholder : state.isWorking ? 'Add to the queue' : 'Ask for anything, / for commands'}
              value={state.text}
              onChange={event => write(event.target.value)}
              onKeyDown={onKeyDown}
              {...stylex.props(s.input)}
            />
          </div>
        </div>
        <div {...stylex.props(s.controls)}>
          <IconButton size={size} variant="ghost" label="Attach a file" tooltip="Attach a file" isDisabled={SAMPLE_FILES.every(file => state.files.includes(file))} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={attach} />
          <IconButton size={size} variant="ghost" label="Mention" tooltip="Mention" icon={<Icon icon={AtSignIcon} size="sm" color="inherit" />} onClick={() => openMenu('mention')} />
          {!state.command && <IconButton size={size} variant="ghost" label="Commands" tooltip="Commands" icon={<Icon icon={SquareSlashIcon} size="sm" color="inherit" />} onClick={() => openMenu('command')} />}
          {state.command && (
            <span role="group" aria-label={\`Options for \${state.command.id}\`} style={{display: 'flex', alignItems: 'center', gap: 2}}>
              <span {...stylex.props(s.divider)} />
              {state.command.options.map(option => {
                const isOn = state.options.includes(option);
                return (
                  <Tap key={option} xstyle={[s.option, isOn && s.optionOn]} aria-pressed={isOn} onClick={() => set({options: isOn ? state.options.filter(other => other !== option) : [...state.options, option]})}>
                    {option}
                  </Tap>
                );
              })}
            </span>
          )}
          <span {...stylex.props(s.grow)} />
          {!state.isStopping && <Meter tokens={tokens} />}
          <span {...stylex.props(s.end)}>
            {state.isWorking &&
              (state.isStopping ? (
                <Button size={size} variant="destructive" label="Force stop" onClick={() => setIsConfirming(true)} />
              ) : (
                <IconButton size={size} variant="secondary" label="Stop" tooltip="Stop" icon={<Icon icon={SquareIcon} size="xsm" color="inherit" fill="currentColor" />} onClick={() => set({isStopping: true, menu: null})} />
              ))}
            {!state.isStopping && <IconButton size={size} variant="primary" label={state.isWorking ? 'Add to queue' : 'Send'} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} isDisabled={isEmpty} onClick={send} />}
          </span>
        </div>
        {state.isDragging && (
          <div {...stylex.props(s.drop)}>
            <svg aria-hidden="true" {...stylex.props(s.dropEdge)}>
              <rect width="100%" height="100%" rx="15" fill="none" strokeWidth="1.5" strokeDasharray="7 6" style={{stroke: 'var(--color-accent)'}} />
            </svg>
            <span {...stylex.props(s.dropBody)}>
              <svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{stroke: 'var(--color-accent)'}}>
                <rect x="4" y="5" width="17" height="22" rx="3.5" transform="rotate(-9 12 16)" style={{fill: 'var(--color-background-surface)'}} />
                <rect x="17" y="6" width="17" height="22" rx="3.5" transform="rotate(7 25 17)" style={{fill: 'var(--color-background-surface)'}} />
                <path d="M25.5 12.5v8m-3.4-3 3.4 3.4 3.4-3.4" />
              </svg>
              Drop to attach
            </span>
          </div>
        )}
      </div>
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title="Force stop 2 sandboxes?"
        description="Work they have not saved is lost. Queued messages stay in the queue."
        cancelLabel="Keep waiting"
        actionLabel="Force stop"
        actionVariant="destructive"
        onAction={() => {
          setIsConfirming(false);
          set({isWorking: false, isStopping: false});
        }}
      />
    </div>
  );
}

// ============= PAGE =============

function Specimen({id, onTry}: {id: StateId; onTry: () => void}) {
  const [state, setState] = useState(PRESETS[id]);
  const isChanged = state !== PRESETS[id];
  return (
    <article aria-label={SPECS[id].name} {...stylex.props(s.specimen)}>
      <div {...stylex.props(s.specimenHead)}>
        <Heading level={3} style={{fontSize: '0.9375rem', lineHeight: '20px'}}>
          {SPECS[id].name}
        </Heading>
        <span {...stylex.props(s.grow)} />
        {isChanged && <Button size="sm" variant="ghost" label="Reset" onClick={() => setState(PRESETS[id])} />}
        <Button size="sm" variant="ghost" label="Open above" onClick={onTry} />
      </div>
      <Composer state={state} onChange={setState} name={\`\${SPECS[id].name} specimen\`} isPosed />
    </article>
  );
}

const RUN_MS = 14000;

export default function ComposerStateGallery() {
  const [state, setState] = useState(PRESETS.queue);
  const top = useRef<HTMLDivElement>(null);
  const id = stateOf(state);
  const spec = SPECS[id];

  // A run on the stage ends by itself, then the next queued message goes out.
  const isRunning = state.isWorking && !state.isStopping;
  const waiting = state.queue.length;
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const timer = setTimeout(
      () =>
        setState(now => {
          const next = now.queue.find(entry => entry.status === 'queued');
          // Steered messages were part of the run that just ended.
          const rest = now.queue.filter(entry => entry !== next && entry.status !== 'steered');
          return {...now, queue: rest, isWorking: next !== undefined};
        }),
      RUN_MS,
    );
    return () => clearTimeout(timer);
  }, [isRunning, waiting]);

  const show = (next: StateId) => setState({...PRESETS[next]});

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <QuillMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1} xstyle={s.grow}>
                Composer states
              </Heading>
              <Button label="Clear composer" variant="ghost" icon={<Icon icon={RotateCcwIcon} size="sm" color="inherit" />} onClick={() => show('idle')} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div ref={top} {...stylex.props(s.page)}>
              <div role="group" aria-label="State" {...stylex.props(s.switcher)}>
                {ORDER.map(option => (
                  <Tap key={option} xstyle={[s.tab, option === id && s.tabOn]} aria-pressed={option === id} onClick={() => show(option)}>
                    <MiniState id={option} />
                    {SPECS[option].name}
                  </Tap>
                ))}
              </div>

              <section aria-label="Live composer" {...stylex.props(s.stage)}>
                <div {...stylex.props(s.live)}>
                  <Composer state={state} onChange={setState} name="Live composer" />
                </div>
                <div {...stylex.props(s.spec)} aria-live="polite">
                  <Heading level={2} xstyle={s.specName}>
                    {spec.name}
                  </Heading>
                  <p {...stylex.props(s.specLine)}>{spec.line}</p>
                  <dl {...stylex.props(s.facts)}>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Enter</dt>
                      <dd {...stylex.props(s.dd)}>{spec.enter}</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Leave</dt>
                      <dd {...stylex.props(s.dd)}>{spec.leave}</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Keys</dt>
                      <dd {...stylex.props(s.dd, s.keys)}>
                        {spec.keys.map(([keys, does]) => (
                          <span key={keys} {...stylex.props(s.keyPair)}>
                            <Kbd keys={keys} />
                            {does}
                          </span>
                        ))}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              <section aria-label="All states" {...stylex.props(s.gallery)}>
                {ORDER.map(option => (
                  <Specimen
                    key={option}
                    id={option}
                    onTry={() => {
                      show(option);
                      top.current?.scrollIntoView({block: 'start'});
                    }}
                  />
                ))}
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};