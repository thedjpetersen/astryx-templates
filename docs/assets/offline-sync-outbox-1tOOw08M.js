var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Offline Sync Outbox — a field inspection app that keeps working without a
 * signal, and the queue of changes it still has to send.
 *
 * Frame: LayoutHeader (mark, signal switch) | LayoutContent: the wire between
 * phone and server, then the outbox and what was sent | LayoutPanel end 400:
 * the inspections on this phone, with the form that feeds the outbox.
 *
 * The sync is modeled, not scripted. A change remembers the values it started
 * from. When it reaches the server it is accepted, or it conflicts because a
 * field moved in the meantime, or it is refused because the record is closed.
 * Photos cannot get through a weak signal, so they back off and try again.
 * Later changes to a record wait behind an earlier one that is stuck.
 *
 * Responsive contract:
 * - >=1080px: outbox left, inspections docked right.
 * - <1080px: one column with a switch between Outbox and Inspections.
 * - <=640px: the two sides of a conflict stack, row actions move under the row.
 *
 * Container policy: one panel for the wire, one for the queue, rows inside.
 *
 * Fixture policy: fixed records and a fixed start time. The one-second timer
 * runs only while there is a signal and something left to do.
 */

import {useEffect, useReducer, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {CameraIcon, CheckIcon, PencilIcon} from 'lucide-react';

// ============= FIXTURES =============

type Condition = 'Good' | 'Fair' | 'Poor';

interface Fields {
  condition: Condition;
  note: string;
  visit: string;
}

type FieldName = keyof Fields;

const FIELD_LABEL: Record<FieldName, string> = {
  condition: 'Condition',
  note: 'Note',
  visit: 'Next visit',
};

interface Place {
  id: string;
  name: string;
  where: string;
}

const PLACES: Place[] = [
  {id: 'mill', name: 'Mill Creek Bridge', where: 'Route 9, mile 14'},
  {id: 'culvert', name: 'Culvert 14', where: 'Route 9, mile 17'},
  {id: 'harbor', name: 'Harbor Road Overpass', where: 'Harbor Road'},
  {id: 'quarry', name: 'Old Quarry Footbridge', where: 'Quarry Trail'},
  {id: 'depot', name: 'Depot Street Underpass', where: 'Depot Street'},
];

const VISITS = ['In 1 month', 'In 3 months', 'In 6 months', 'In 1 year'];

interface ServerRecord extends Fields {
  /** Who last changed it, and when, if it was not this phone. */
  by?: string;
  at?: string;
  isClosed?: boolean;
}

const SERVER: Record<string, ServerRecord> = {
  mill: {
    condition: 'Fair',
    note: 'Deck sealed in March. Hairline cracks near the east joint, about 1 mm wide.',
    visit: 'In 6 months',
    by: 'Dana',
    at: '7:55',
  },
  culvert: {condition: 'Fair', note: 'Inlet half blocked by branches.', visit: 'In 3 months'},
  harbor: {condition: 'Good', note: 'Railing repainted. No rust.', visit: 'In 1 year'},
  quarry: {
    condition: 'Good',
    note: 'Boards replaced last autumn.',
    visit: 'In 1 year',
    by: 'Dana',
    at: '7:58',
    isClosed: true,
  },
  depot: {condition: 'Good', note: 'Drains clear.', visit: 'In 6 months'},
};

type State = 'waiting' | 'sending' | 'retrying' | 'conflict' | 'refused';

interface Change {
  id: number;
  place: string;
  at: string;
  /** Only the fields this change sets, and what they were before. */
  fields: Partial<Fields>;
  base: Partial<Fields>;
  photos?: {count: number; size: string};
  state: State;
  attempts: number;
  retryIn: number;
}

const QUEUE: Change[] = [
  {
    id: 1,
    place: 'mill',
    at: '7:42',
    fields: {condition: 'Poor', note: 'Deck sealed in March. Crack at the east joint is 4 mm wide and wet.'},
    base: {condition: 'Good', note: 'Deck sealed in March.'},
    state: 'conflict',
    attempts: 1,
    retryIn: 0,
  },
  {
    id: 2,
    place: 'culvert',
    at: '7:51',
    fields: {},
    base: {},
    photos: {count: 3, size: '8.4 MB'},
    state: 'retrying',
    attempts: 3,
    retryIn: 6,
  },
  {
    id: 3,
    place: 'harbor',
    at: '8:03',
    fields: {condition: 'Fair', note: 'Railing repainted. Two bolts missing on the north side.'},
    base: {condition: 'Good', note: 'Railing repainted. No rust.'},
    state: 'waiting',
    attempts: 0,
    retryIn: 0,
  },
  {
    id: 4,
    place: 'mill',
    at: '8:06',
    fields: {visit: 'In 1 month'},
    base: {visit: 'In 6 months'},
    state: 'waiting',
    attempts: 0,
    retryIn: 0,
  },
  {
    id: 5,
    place: 'quarry',
    at: '8:10',
    fields: {condition: 'Fair'},
    base: {condition: 'Good'},
    state: 'waiting',
    attempts: 0,
    retryIn: 0,
  },
];

interface Sent {
  key: string;
  place: string;
  what: string;
  at: string;
}

const SENT: Sent[] = [
  {key: 'a', place: 'depot', what: 'Note', at: '7:36'},
  {key: 'b', place: 'culvert', what: 'Condition and note', at: '7:31'},
];

const START_MINUTES = 8 * 60 + 14;

// ============= MODEL =============

type Signal = 'none' | 'weak' | 'good';

interface Model {
  signal: Signal;
  /** When the server last answered. */
  reached: string;
  phone: Record<string, Fields>;
  server: Record<string, ServerRecord>;
  queue: Change[];
  sent: Sent[];
  seconds: number;
  nextId: number;
}

const FIELD_ORDER: FieldName[] = ['condition', 'note', 'visit'];

function setFields(change: Change): FieldName[] {
  return FIELD_ORDER.filter(field => change.fields[field] != null);
}

/** The phone shows the server's values with every queued change on top. */
function phoneFrom(server: Record<string, ServerRecord>, queue: Change[]): Record<string, Fields> {
  const phone: Record<string, Fields> = {};
  for (const place of PLACES) {
    const {condition, note, visit} = server[place.id];
    phone[place.id] = {condition, note, visit};
  }
  for (const change of queue) phone[change.place] = {...phone[change.place], ...change.fields};
  return phone;
}

const START: Model = {
  signal: 'none',
  reached: '8:12',
  phone: phoneFrom(SERVER, QUEUE),
  server: SERVER,
  queue: QUEUE,
  sent: SENT,
  seconds: 0,
  nextId: 6,
};

/** 2, 4, 8, 16 seconds, then every 30. */
function backoff(attempts: number): number {
  return Math.min(30, 2 ** Math.max(1, attempts));
}

function clock(seconds: number): string {
  const minutes = START_MINUTES + Math.floor(seconds / 60);
  return \`\${Math.floor(minutes / 60)}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function listWords(words: string[]): string {
  if (words.length < 2) return words.join('');
  return \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}

/** For the middle of a sentence. Units such as MB keep their case. */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function whatChanged(change: Change): string {
  if (change.photos != null) return \`\${change.photos.count} photos, \${change.photos.size}\`;
  const names = listWords(setFields(change).map(field => FIELD_LABEL[field].toLowerCase()));
  return names.charAt(0).toUpperCase() + names.slice(1);
}

function conflictsOf(change: Change, server: ServerRecord): FieldName[] {
  return setFields(change).filter(
    field => server[field] !== change.base[field] && server[field] !== change.fields[field],
  );
}

/** The earlier change to the same record that this one has to wait for. */
function blockerOf(change: Change, queue: Change[]): Change | undefined {
  return queue.slice(0, queue.indexOf(change)).find(other => other.place === change.place);
}

function nextToSend(queue: Change[]): Change | undefined {
  return queue.find(change => change.state === 'waiting' && blockerOf(change, queue) == null);
}

function isBusy(model: Model): boolean {
  return (
    model.signal !== 'none' &&
    (model.queue.some(change => change.state === 'sending' || change.state === 'retrying') ||
      nextToSend(model.queue) != null)
  );
}

type Action =
  | {type: 'signal'; signal: Signal}
  | {type: 'tick'}
  | {type: 'retry'; id: number}
  | {type: 'resolve'; id: number; fields: Partial<Fields>}
  | {type: 'reopen'; id: number}
  | {type: 'discard'; id: number}
  | {type: 'restore'; queue: Change[]}
  | {type: 'save'; place: string; fields: Fields};

function withQueue(model: Model, queue: Change[]): Model {
  return {...model, queue, phone: phoneFrom(model.server, queue)};
}

function patch(queue: Change[], id: number, next: Partial<Change>): Change[] {
  return queue.map(change => (change.id === id ? {...change, ...next} : change));
}

function arrive(model: Model, change: Change): Model {
  const record = model.server[change.place];
  if (change.photos != null && model.signal === 'weak') {
    const attempts = change.attempts + 1;
    return {
      ...model,
      queue: patch(model.queue, change.id, {state: 'retrying', attempts, retryIn: backoff(attempts)}),
    };
  }
  if (record.isClosed) return {...model, queue: patch(model.queue, change.id, {state: 'refused'})};
  if (conflictsOf(change, record).length > 0) {
    return {...model, queue: patch(model.queue, change.id, {state: 'conflict'})};
  }
  const server = {
    ...model.server,
    [change.place]: {...record, ...change.fields, by: undefined, at: undefined},
  };
  const queue = model.queue.filter(other => other.id !== change.id);
  return {
    ...model,
    server,
    queue,
    phone: phoneFrom(server, queue),
    sent: [
      {key: \`c\${change.id}\`, place: change.place, what: whatChanged(change), at: clock(model.seconds)},
      ...model.sent,
    ],
  };
}

function reduce(model: Model, action: Action): Model {
  switch (action.type) {
    case 'signal':
      return {
        ...model,
        signal: action.signal,
        reached: model.signal === 'none' ? model.reached : clock(model.seconds),
        queue:
          action.signal === 'none'
            ? model.queue.map(change =>
                change.state === 'sending' ? {...change, state: 'waiting' as const} : change,
              )
            : // A better signal is worth trying right away.
              model.queue.map(change =>
                change.state === 'retrying' ? {...change, retryIn: Math.min(change.retryIn, 2)} : change,
              ),
      };
    case 'tick': {
      let next: Model = {...model, seconds: model.seconds + 1};
      const sending = next.queue.find(change => change.state === 'sending');
      if (sending != null) next = arrive(next, sending);
      const queue = next.queue.map(change =>
        change.state === 'retrying' && change.id !== sending?.id
          ? change.retryIn <= 1
            ? {...change, state: 'waiting' as const, retryIn: 0}
            : {...change, retryIn: change.retryIn - 1}
          : change,
      );
      const upNext = nextToSend(queue);
      return {...next, queue: upNext == null ? queue : patch(queue, upNext.id, {state: 'sending'})};
    }
    case 'retry':
      return {...model, queue: patch(model.queue, action.id, {state: 'waiting', retryIn: 0})};
    case 'resolve': {
      const change = model.queue.find(other => other.id === action.id);
      if (change == null) return model;
      const record = model.server[change.place];
      // Fields that now match the server have nothing left to send.
      const fields: Partial<Fields> = {};
      const base: Partial<Fields> = {};
      for (const field of setFields({...change, fields: action.fields})) {
        if (action.fields[field] !== record[field]) Object.assign(fields, {[field]: action.fields[field]});
        Object.assign(base, {[field]: record[field]});
      }
      return withQueue(
        model,
        Object.keys(fields).length === 0
          ? model.queue.filter(other => other.id !== action.id)
          : patch(model.queue, action.id, {fields, base, state: 'waiting'}),
      );
    }
    case 'reopen': {
      const change = model.queue.find(other => other.id === action.id);
      if (change == null) return model;
      return {
        ...model,
        server: {...model.server, [change.place]: {...model.server[change.place], isClosed: false}},
        queue: patch(model.queue, action.id, {state: 'waiting'}),
      };
    }
    case 'discard':
      return withQueue(model, model.queue.filter(change => change.id !== action.id));
    case 'restore':
      return withQueue(model, action.queue);
    case 'save': {
      const before = model.phone[action.place];
      const changed = FIELD_ORDER.filter(field => before[field] !== action.fields[field]);
      if (changed.length === 0) return model;
      const fields: Partial<Fields> = {};
      const base: Partial<Fields> = {};
      for (const field of changed) {
        Object.assign(fields, {[field]: action.fields[field]});
        Object.assign(base, {[field]: before[field]});
      }
      // A change that has not left yet absorbs the new edit.
      const open = model.queue.find(
        change => change.place === action.place && change.state === 'waiting' && change.photos == null,
      );
      if (open != null) {
        return withQueue(
          model,
          patch(model.queue, open.id, {
            fields: {...open.fields, ...fields},
            base: {...base, ...open.base},
            at: clock(model.seconds),
          }),
        );
      }
      return {
        ...withQueue(model, [
          ...model.queue,
          {
            id: model.nextId,
            place: action.place,
            at: clock(model.seconds),
            fields,
            base,
            state: 'waiting',
            attempts: 0,
            retryIn: 0,
          },
        ]),
        nextId: model.nextId + 1,
      };
    }
  }
}

// ============= WORD DIFF =============

type Word = {text: string; kind: 'same' | 'added' | 'removed'};

/** Longest common run of words, so only the real edits are colored. */
function wordDiff(before: string, after: string): Word[] {
  const a = before.split(' ');
  const b = after.split(' ');
  const table = Array.from({length: a.length + 1}, () => Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const words: Word[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      words.push({text: a[i], kind: 'same'});
      i++;
      j++;
    } else if (j < b.length && (i === a.length || table[i][j + 1] >= table[i + 1][j])) {
      words.push({text: b[j++], kind: 'added'});
    } else {
      words.push({text: a[i++], kind: 'removed'});
    }
  }
  // Join neighbors of the same kind, so a run reads as one highlight.
  const runs: Word[] = [];
  for (const word of words) {
    const last = runs[runs.length - 1];
    if (last?.kind === word.kind) last.text += \` \${word.text}\`;
    else runs.push({...word});
  }
  return runs;
}

// ============= STYLES =============

const PALETTE = {
  '--os-brand': 'light-dark(#0B62C4, #74B4FF)',
  '--os-on-brand': 'light-dark(#FFFFFF, #06203F)',
  '--os-brand-soft': 'light-dark(#DDEBFC, #17304C)',
  '--os-wait': 'light-dark(#51616E, #B4BBC3)',
  '--os-wait-soft': 'light-dark(#E6ECF1, #303439)',
  '--os-retry': 'light-dark(#8A5200, #F3BE5C)',
  '--os-retry-soft': 'light-dark(#FFEFCF, #3B2D12)',
  '--os-stop': 'light-dark(#B0162F, #FF95A2)',
  '--os-stop-soft': 'light-dark(#FFE5E8, #42191F)',
  '--os-sent': 'light-dark(#0D6B2F, #7BDB9B)',
  '--os-sent-soft': 'light-dark(#DDF4E3, #17321F)',
  '--os-line': 'light-dark(#B9C5D0, #50565D)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const COMPACT = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {flex: 1, minWidth: 0},
  title: {fontSize: 16, lineHeight: '24px'},
  signalLabel: {display: {default: 'inline', [COMPACT]: 'none'}},

  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    maxWidth: 980,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  panelHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    paddingBlockStart: 'var(--spacing-4)',
    paddingBlockEnd: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },

  // ---- the wire ----
  wire: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto minmax(0, 1fr) auto', [COMPACT]: '48px minmax(0, 1fr) 48px'},
    gridTemplateAreas: {default: '"phone track server"', [COMPACT]: '"phone track server" "left left right"'},
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  end: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  endServer: {flexDirection: 'row-reverse', textAlign: 'end'},
  endGlyph: {width: 44, height: 44, flexShrink: 0},
  endText: {display: {default: 'block', [COMPACT]: 'none'}},
  endName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  track: {gridArea: 'track', position: 'relative', height: 48, minWidth: 0},
  line: {position: 'absolute', insetInline: 0, top: 23, height: 2, borderRadius: 1, backgroundColor: 'var(--os-line)'},
  lineGood: {backgroundColor: 'var(--os-brand)'},
  lineWeak: {
    backgroundColor: 'transparent',
    backgroundImage: 'repeating-linear-gradient(90deg, var(--os-retry) 0 5px, transparent 5px 11px)',
  },
  cut: {
    position: 'absolute',
    insetInlineStart: '70%',
    top: 12,
    width: 24,
    height: 24,
    marginInlineStart: -12,
    backgroundColor: 'var(--color-background-card)',
  },
  packet: {
    position: 'absolute',
    top: 10,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    marginInlineStart: -14,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    boxShadow: '0 0 0 3px var(--color-background-card)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 3,
    transitionProperty: 'inset-inline-start, background-color',
    transitionDuration: {default: '700ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.4, 0.1, 0.3, 1)',
  },
  waiting: {backgroundColor: 'var(--os-wait-soft)', color: 'var(--os-wait)'},
  sending: {backgroundColor: 'var(--os-brand)', color: 'var(--os-on-brand)'},
  retrying: {backgroundColor: 'var(--os-retry-soft)', color: 'var(--os-retry)'},
  conflict: {backgroundColor: 'var(--os-stop-soft)', color: 'var(--os-stop)'},
  refused: {backgroundColor: 'var(--os-stop-soft)', color: 'var(--os-stop)'},

  // ---- outbox ----
  list: {margin: 0, padding: 0, listStyle: 'none'},
  item: {
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    scrollMarginBlock: 16,
  },
  itemFirst: {borderBlockStartWidth: 0},
  row: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 'var(--spacing-3)', minHeight: 60, paddingBlock: 8},
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 10,
  },
  rowText: {flex: '1 1 160px', minWidth: 0},
  rowName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  // Under the name on a phone, lined up with it.
  rowState: {
    display: 'inline-flex',
    flex: {default: '0 1 auto', [COMPACT]: '1 0 60%'},
    marginInlineStart: {default: 0, [COMPACT]: 44},
  },
  discard: {fontSize: 13, color: 'var(--color-text-secondary)'},
  state: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  stateRetry: {color: 'var(--os-retry)'},
  stateStop: {color: 'var(--os-stop)', fontWeight: 600},
  stateSend: {color: 'var(--os-brand)', fontWeight: 600},
  ring: {width: 16, height: 16, flexShrink: 0, transform: 'rotate(-90deg)'},
  sweep: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '900ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'linear'},
  below: {
    paddingBlockEnd: 'var(--spacing-5)',
    paddingInlineStart: {default: 44, [COMPACT]: 0},
  },
  buttons: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 'var(--spacing-3)'},

  // ---- conflict ----
  field: {marginBlockStart: 'var(--spacing-4)'},
  fieldName: {fontSize: 13, lineHeight: '20px', fontWeight: 600, marginBlockEnd: 6},
  sides: {display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [COMPACT]: '1fr'}, gap: 8},
  side: {
    display: 'flex',
    gap: 10,
    alignItems: 'flex-start',
    padding: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  sideOn: {
    backgroundColor: 'var(--os-brand-soft)',
    boxShadow: 'inset 0 0 0 2px var(--os-brand)',
  },
  sideWide: {gridColumn: '1 / -1'},
  radio: {
    width: 18,
    height: 18,
    flexShrink: 0,
    marginBlockStart: 1,
    borderRadius: 9,
    boxShadow: 'inset 0 0 0 1.5px var(--os-line)',
  },
  radioOn: {boxShadow: 'inset 0 0 0 5.5px var(--os-brand)'},
  sideWho: {display: 'block', fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  added: {
    borderRadius: 3,
    backgroundColor: 'var(--os-sent-soft)',
    color: 'var(--os-sent)',
    boxDecorationBreak: 'clone',
  },
  removed: {color: 'var(--color-text-secondary)', textDecoration: 'line-through'},

  sentRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 40, fontSize: 14},
  sentCheck: {width: 32, display: 'inline-flex', justifyContent: 'center', color: 'var(--os-sent)', flexShrink: 0},

  // ---- inspections ----
  phone: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  places: {margin: 0, marginBlockStart: 8, marginInline: -8, padding: 0, listStyle: 'none'},
  place: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 48,
    paddingBlock: 6,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  placeOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-4)',
    padding: 'var(--spacing-4)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },
  formLabel: {fontSize: 14, lineHeight: '20px', fontWeight: 500, marginBlockEnd: 6, color: 'var(--color-text-secondary)'},
  serverSays: {margin: 0, marginBlockStart: 6, fontSize: 13, lineHeight: '20px', color: 'var(--os-retry)'},
});

// ============= GLYPHS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--os-brand)" />
      <g fill="none" stroke="var(--os-on-brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5.5 18.5h17" />
        <path d="M7.5 18.5c0-7.5 13-7.5 13 0" />
        <path d="M11 13.6v4.9M14 12.9v5.6M17 13.6v4.9" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

function PhoneGlyph() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(s.endGlyph)}>
      <rect width="44" height="44" rx="13" fill="var(--os-brand-soft)" />
      <rect x="14.5" y="9.5" width="15" height="25" rx="3.5" fill="none" stroke="var(--os-brand)" strokeWidth="2" />
      <path d="M20 30.5h4" stroke="var(--os-brand)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ServerGlyph({isLive}: {isLive: boolean}) {
  const color = isLive ? 'var(--os-brand)' : 'var(--os-wait)';
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(s.endGlyph)}>
      <rect width="44" height="44" rx="13" fill={isLive ? 'var(--os-brand-soft)' : 'var(--os-wait-soft)'} />
      <g fill="none" stroke={color} strokeWidth="2">
        <rect x="11" y="11" width="22" height="9.5" rx="2.5" />
        <rect x="11" y="23.5" width="22" height="9.5" rx="2.5" />
      </g>
      <circle cx="16" cy="15.8" r="1.5" fill={color} />
      <circle cx="16" cy="28.2" r="1.5" fill={color} />
    </svg>
  );
}

function CutGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.cut)}>
      <path d="M7 5l3.5 14M13.5 5L17 19" stroke="var(--os-stop)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The wait before the next try, draining clockwise. */
function RetryRing({change}: {change: Change}) {
  const length = 2 * Math.PI * 6;
  const left = change.retryIn / backoff(change.attempts);
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(s.ring)}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="var(--os-retry-soft)" strokeWidth="2.5" />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - left)}
        {...stylex.props(s.sweep)}
      />
    </svg>
  );
}

const STATE_STYLE = {
  waiting: s.waiting,
  sending: s.sending,
  retrying: s.retrying,
  conflict: s.conflict,
  refused: s.refused,
};

function kindIcon(change: Change) {
  return change.photos != null ? CameraIcon : PencilIcon;
}

function placeName(id: string): string {
  return PLACES.find(place => place.id === id)?.name ?? id;
}

// ============= WIRE =============

/** Where each change is right now, between the phone (0) and the server (100). */
function packetSpot(
  change: Change,
  waitingIndex: number,
  waitingCount: number,
  isCompact: boolean,
): number {
  if (change.state === 'sending') return 96;
  if (change.state === 'conflict' || change.state === 'refused') return isCompact ? 88 : 90;
  if (change.state === 'retrying') return isCompact ? 53 : 45;
  // The room between the phone and the retry spot, shared by everything waiting.
  const gap = Math.min(isCompact ? 14 : 7, (isCompact ? 28 : 34) / Math.max(1, waitingCount - 1));
  return (isCompact ? 7 : 4) + waitingIndex * gap;
}

function Wire({model, onPick}: {model: Model; onPick: (id: number) => void}) {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const isLive = model.signal !== 'none';
  const count = model.queue.length;
  const phoneText = count === 0 ? 'Everything is sent' : \`\${count} \${count === 1 ? 'change' : 'changes'} to send\`;
  const serverText = isLive ? 'Connected' : \`Last reached at \${model.reached}\`;
  // Two stopped changes would sit on top of each other, so they fan out.
  const stopped = model.queue.filter(change => change.state === 'conflict' || change.state === 'refused');
  const waiting = model.queue.filter(change => change.state === 'waiting');
  return (
    <section aria-label="Connection" {...stylex.props(s.panel, s.wire)}>
      <div style={{gridArea: 'phone'}} {...stylex.props(s.end)}>
        <PhoneGlyph />
        <div {...stylex.props(s.endText)}>
          <div {...stylex.props(s.endName)}>This phone</div>
          <div {...stylex.props(s.note, s.num)}>{phoneText}</div>
        </div>
      </div>
      <div {...stylex.props(s.track)}>
        <span
          {...stylex.props(
            s.line,
            model.signal === 'good' && s.lineGood,
            model.signal === 'weak' && s.lineWeak,
          )}
        />
        {!isLive && <CutGlyph />}
        {model.queue.map(change => {
          const fan = stopped.indexOf(change) > 0 ? stopped.indexOf(change) * (isCompact ? 17 : 7) : 0;
          return (
            <button
              key={change.id}
              type="button"
              aria-label={\`\${placeName(change.place)}, \${lowerFirst(whatChanged(change))}\`}
              onClick={() => onPick(change.id)}
              style={{insetInlineStart: \`\${packetSpot(change, waiting.indexOf(change), waiting.length, isCompact) - fan}%\`}}
              {...stylex.props(s.packet, STATE_STYLE[change.state])}>
              <Icon icon={kindIcon(change)} size="sm" color="inherit" />
            </button>
          );
        })}
      </div>
      <div style={{gridArea: 'server'}} {...stylex.props(s.end, s.endServer)}>
        <ServerGlyph isLive={isLive} />
        <div {...stylex.props(s.endText)}>
          <div {...stylex.props(s.endName)}>Server</div>
          <div {...stylex.props(s.note, s.num)}>{serverText}</div>
        </div>
      </div>
      {isCompact && (
        <>
          <div style={{gridArea: 'left', marginTop: 10}} {...stylex.props(s.note)}>
            {phoneText}
          </div>
          <div style={{gridArea: 'right', marginTop: 10, justifySelf: 'end', whiteSpace: 'nowrap'}} {...stylex.props(s.note)}>
            {isLive ? 'Connected' : \`Cut at \${model.reached}\`}
          </div>
        </>
      )}
    </section>
  );
}

// ============= CONFLICT =============

type Choice = 'mine' | 'theirs' | 'both';

function DiffText({before, after}: {before: string; after: string}) {
  return (
    <>
      {wordDiff(before, after).map((word, i) => (
        <span key={i}>
          <span {...stylex.props(word.kind === 'added' && s.added, word.kind === 'removed' && s.removed)}>
            {word.text}
          </span>{' '}
        </span>
      ))}
    </>
  );
}

/** Sentences from both notes, without repeating the ones they share. */
function mergeNotes(mine: string, theirs: string): string {
  const split = (text: string) => text.split(/(?<=\\.)\\s+/);
  const own = split(mine);
  return [...own, ...split(theirs).filter(sentence => !own.includes(sentence))].join(' ');
}

function ConflictResolver({
  change,
  server,
  onResolve,
}: {
  change: Change;
  server: ServerRecord;
  onResolve: (fields: Partial<Fields>) => void;
}) {
  const fields = conflictsOf(change, server);
  const [choices, setChoices] = useState<Partial<Record<FieldName, Choice>>>({
    condition: 'mine',
    note: 'both',
  });
  const who = server.by ?? 'Someone';

  const valueOf = (field: FieldName, choice: Choice): string => {
    const mine = change.fields[field] ?? '';
    const theirs = server[field];
    if (choice === 'mine') return mine;
    return choice === 'theirs' ? theirs : mergeNotes(mine, theirs);
  };
  const choiceFor = (field: FieldName): Choice => choices[field] ?? 'mine';

  const side = (field: FieldName, choice: Choice, name: string, body: ReactNode) => {
    const isOn = choiceFor(field) === choice;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={isOn}
        onClick={() => setChoices({...choices, [field]: choice})}
        {...stylex.props(s.side, choice === 'both' && s.sideWide, isOn && s.sideOn)}>
        <span {...stylex.props(s.radio, isOn && s.radioOn)} />
        <span style={{minWidth: 0}}>
          <span {...stylex.props(s.sideWho)}>{name}</span>
          {body}
        </span>
      </button>
    );
  };

  return (
    <div {...stylex.props(s.below)}>
      <p {...stylex.props(s.note)}>
        {who} changed the same {fields.length === 1 ? 'field' : 'fields'} at {server.at}, while you had no
        signal. Pick what to keep.
      </p>
      {fields.map(field => {
        const base = change.base[field] ?? '';
        const isText = field === 'note';
        const show = (value: string) => (isText ? <DiffText before={base} after={value} /> : value);
        return (
          <div key={field} role="radiogroup" aria-label={FIELD_LABEL[field]} {...stylex.props(s.field)}>
            <div {...stylex.props(s.fieldName)}>
              {FIELD_LABEL[field]}
              {!isText && <span style={{fontWeight: 400}} {...stylex.props(s.quiet)}> was {base}</span>}
            </div>
            <div {...stylex.props(s.sides)}>
              {side(field, 'mine', \`Yours, \${change.at}\`, show(valueOf(field, 'mine')))}
              {side(field, 'theirs', \`\${who}’s, \${server.at}\`, show(valueOf(field, 'theirs')))}
              {isText && side(field, 'both', 'Both together', show(valueOf(field, 'both')))}
            </div>
          </div>
        );
      })}
      <div {...stylex.props(s.buttons)}>
        <Button
          variant="primary"
          label="Keep these"
          onClick={() => {
            const next: Partial<Fields> = {...change.fields};
            for (const field of fields) Object.assign(next, {[field]: valueOf(field, choiceFor(field))});
            onResolve(next);
          }}
        />
      </div>
    </div>
  );
}

// ============= INSPECTIONS =============

const CONDITIONS: Condition[] = ['Good', 'Fair', 'Poor'];

function PlaceForm({
  phone,
  server,
  onSave,
}: {
  phone: Fields;
  server: ServerRecord;
  onSave: (fields: Fields) => void;
}) {
  const [draft, setDraft] = useState(phone);
  // Resolving a conflict or getting an answer changes the phone's copy.
  const [seen, setSeen] = useState(phone);
  if (FIELD_ORDER.some(field => seen[field] !== phone[field])) {
    setSeen(phone);
    setDraft(phone);
  }
  const isDirty = FIELD_ORDER.some(field => draft[field] !== phone[field]);
  const serverSays = (field: FieldName, text: string) =>
    phone[field] !== server[field] ? <p {...stylex.props(s.serverSays)}>{text}</p> : null;
  return (
    <div {...stylex.props(s.form)}>
      <div>
        <div {...stylex.props(s.formLabel)}>Condition</div>
        <SegmentedControl
          label="Condition"
          layout="fill"
          value={draft.condition}
          onChange={value => setDraft({...draft, condition: value as Condition})}>
          {CONDITIONS.map(condition => (
            <SegmentedControlItem key={condition} value={condition} label={condition} />
          ))}
        </SegmentedControl>
        {serverSays('condition', \`The server still says \${server.condition.toLowerCase()}\`)}
      </div>
      <div>
        <TextArea
          label="Note"
          width="100%"
          rows={3}
          value={draft.note}
          onChange={note => setDraft({...draft, note})}
        />
        {serverSays('note', 'The server has an older note')}
      </div>
      <div>
        <Selector
          label="Next visit"
          width="100%"
          options={VISITS}
          value={draft.visit}
          onChange={visit => setDraft({...draft, visit})}
        />
        {serverSays('visit', \`The server still says \${server.visit.toLowerCase()}\`)}
      </div>
      <Button
        variant={isDirty ? 'primary' : 'secondary'}
        width="100%"
        label={isDirty ? 'Save on this phone' : 'Saved on this phone'}
        isDisabled={!isDirty}
        onClick={() => onSave(draft)}
      />
    </div>
  );
}

// ============= PAGE =============

export default function OfflineSyncOutbox() {
  const isDocked = useMediaQuery('(min-width: 1080px)');
  const toast = useToast();
  const [model, dispatch] = useReducer(reduce, START);
  const [placeId, setPlaceId] = useState('harbor');
  const [tab, setTab] = useState('outbox');

  const isRunning = isBusy(model);
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => dispatch({type: 'tick'}), 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const isLive = model.signal !== 'none';
  const needsYou = model.queue.filter(change => change.state === 'conflict' || change.state === 'refused');

  const pick = (id: number) => {
    setTab('outbox');
    window.requestAnimationFrame(() =>
      document.getElementById(\`change-\${id}\`)?.scrollIntoView({block: 'nearest', behavior: 'smooth'}),
    );
  };
  const discard = (change: Change) => {
    const before = model.queue;
    dispatch({type: 'discard', id: change.id});
    const dismiss = toast({
      uniqueID: 'discard',
      body: \`Discarded your change to \${placeName(change.place)}.\`,
      endContent: (
        <Button
          size="sm"
          variant="secondary"
          label="Undo"
          onClick={() => {
            dispatch({type: 'restore', queue: before});
            dismiss();
          }}
        />
      ),
    });
  };

  const stateText = (change: Change): ReactNode => {
    const blocker = blockerOf(change, model.queue);
    switch (change.state) {
      case 'conflict':
        return <span {...stylex.props(s.state, s.stateStop)}>Changed by both of you</span>;
      case 'refused':
        return <span {...stylex.props(s.state, s.stateStop)}>Not accepted</span>;
      case 'sending':
        return <span {...stylex.props(s.state, s.stateSend)}>Sending</span>;
      case 'retrying':
        return (
          <span {...stylex.props(s.state, s.stateRetry)}>
            <RetryRing change={change} />
            {isLive
              ? \`Try \${change.attempts + 1} in \${change.retryIn} s\`
              : \`Failed \${change.attempts} times, paused\`}
          </span>
        );
      case 'waiting':
        return (
          <span {...stylex.props(s.state)}>
            {blocker != null ? 'Waits for the earlier change' : isLive ? 'Next in line' : 'Waits for a signal'}
          </span>
        );
    }
  };

  const outbox = (
    <>
      <section {...stylex.props(s.panel)}>
        <div {...stylex.props(s.panelHead)}>
          <h2 {...stylex.props(s.sectionTitle)}>Outbox</h2>
          {needsYou.length > 0 && (
            <span {...stylex.props(s.state, s.stateStop)}>
              {needsYou.length} {needsYou.length === 1 ? 'needs' : 'need'} you
            </span>
          )}
        </div>
        {model.queue.length === 0 && (
          <div style={{paddingBottom: 24}}>
            <EmptyState
              isCompact
              headingLevel={3}
              icon={<Icon icon={CheckIcon} size="lg" />}
              title="Nothing left to send"
              description="Edit an inspection and it shows up here first."
            />
          </div>
        )}
        <ul {...stylex.props(s.list)}>
          {model.queue.map((change, i) => {
            const record = model.server[change.place];
            return (
              <li key={change.id} id={\`change-\${change.id}\`} {...stylex.props(s.item, i === 0 && s.itemFirst)}>
                <div {...stylex.props(s.row)}>
                  <span {...stylex.props(s.tile, STATE_STYLE[change.state])}>
                    <Icon icon={kindIcon(change)} size="sm" color="inherit" />
                  </span>
                  <div {...stylex.props(s.rowText)}>
                    <div {...stylex.props(s.rowName, s.clip)}>{placeName(change.place)}</div>
                    <div {...stylex.props(s.note, s.clip)}>
                      {whatChanged(change)}, {change.at}
                    </div>
                  </div>
                  <span {...stylex.props(s.rowState)}>{stateText(change)}</span>
                  {change.state === 'retrying' && isLive && (
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Try now"
                      onClick={() => dispatch({type: 'retry', id: change.id})}
                    />
                  )}
                  {(change.state === 'waiting' || change.state === 'retrying') && !isLive && (
                    <Button
                      size="sm"
                      variant="ghost"
                      label="Discard"
                      xstyle={s.discard}
                      onClick={() => discard(change)}
                    />
                  )}
                </div>
                {change.state === 'conflict' && (
                  <ConflictResolver
                    change={change}
                    server={record}
                    onResolve={fields => dispatch({type: 'resolve', id: change.id, fields})}
                  />
                )}
                {change.state === 'refused' && (
                  <div {...stylex.props(s.below)}>
                    <p {...stylex.props(s.note)}>
                      {record.by} closed this inspection at {record.at}, so it no longer takes changes.
                    </p>
                    <div {...stylex.props(s.buttons)}>
                      <Button
                        size="sm"
                        variant="secondary"
                        label="Reopen it and send"
                        onClick={() => dispatch({type: 'reopen', id: change.id})}
                      />
                      <Button size="sm" variant="ghost" label="Discard my change" onClick={() => discard(change)} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section {...stylex.props(s.panel)} style={{paddingBottom: 12}}>
        <div {...stylex.props(s.panelHead)}>
          <h2 {...stylex.props(s.sectionTitle)}>Sent this morning</h2>
        </div>
        <ul aria-live="polite" {...stylex.props(s.list)}>
          {model.sent.map(item => (
            <li key={item.key} {...stylex.props(s.item, s.itemFirst)}>
              <div {...stylex.props(s.sentRow)}>
                <span {...stylex.props(s.sentCheck)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                </span>
                <span {...stylex.props(s.clip)} style={{flex: 1}}>
                  {placeName(item.place)} <span {...stylex.props(s.quiet)}>{lowerFirst(item.what)}</span>
                </span>
                <span {...stylex.props(s.note, s.num)}>{item.at}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );

  const inspections = (
    <div {...stylex.props(s.phone)}>
      <div>
        <h2 {...stylex.props(s.sectionTitle)}>Inspections on this phone</h2>
        <ul {...stylex.props(s.places)}>
          {PLACES.map(place => {
            const unsent = model.queue.filter(change => change.place === place.id).length;
            return (
              <li key={place.id}>
                <button
                  type="button"
                  aria-current={place.id === placeId ? 'true' : undefined}
                  onClick={() => setPlaceId(place.id)}
                  {...stylex.props(s.place, place.id === placeId && s.placeOn)}>
                  <span style={{flex: 1, minWidth: 0}}>
                    <span style={{display: 'block'}} {...stylex.props(s.clip)}>
                      {place.name}
                    </span>
                    <span style={{display: 'block'}} {...stylex.props(s.note, s.clip)}>
                      {place.where}
                    </span>
                  </span>
                  <span {...stylex.props(s.note, s.num)}>{unsent === 0 ? 'Sent' : \`\${unsent} to send\`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <h2 {...stylex.props(s.sectionTitle)} style={{marginBottom: 8}}>
          {placeName(placeId)}
        </h2>
        <PlaceForm
          key={placeId}
          phone={model.phone[placeId]}
          server={model.server[placeId]}
          onSave={fields => dispatch({type: 'save', place: placeId, fields})}
        />
      </div>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <div {...stylex.props(s.titles)}>
                <Heading level={1} xstyle={s.title}>
                  Fieldnotes
                </Heading>
              </div>
              <span {...stylex.props(s.note, s.signalLabel)}>Signal</span>
              <SegmentedControl
                label="Signal"
                size="sm"
                value={model.signal}
                onChange={value => dispatch({type: 'signal', signal: value as Signal})}>
                <SegmentedControlItem value="none" label="None" />
                <SegmentedControlItem value="weak" label="Weak" />
                <SegmentedControlItem value="good" label="Good" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <Wire model={model} onPick={pick} />
              {!isDocked && (
                <SegmentedControl label="View" layout="fill" value={tab} onChange={setTab}>
                  <SegmentedControlItem value="outbox" label="Outbox" />
                  <SegmentedControlItem value="places" label="Inspections" />
                </SegmentedControl>
              )}
              {isDocked || tab === 'outbox' ? outbox : inspections}
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={400} padding={5} hasDivider label="Inspections on this phone">
              {inspections}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};