var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agent Hooks Automation: rules that run around every tool call. Try a call
 * and watch it travel through the hooks; edit a hook and see the result change.
 *
 * Frame: LayoutHeader (mark, new hook) | LayoutContent: a call to try, the
 * path it takes (agent asks, hooks before, tool runs, hooks after, agent
 * reads), then the editor for the selected hook beside its recent matches.
 *
 * The path is a real evaluation. Hooks run in order, a stop ends the call, a
 * change rewrites what the next hook sees, and an ask waits for an answer.
 * Editing a condition or switching a hook off re-runs it at once.
 *
 * Responsive contract:
 * - >=1100px: the path runs left to right, editor and matches side by side.
 * - <1100px: the path turns and runs top to bottom along a rail.
 * - <=720px: condition rows stack their value under the field and test.
 *
 * Container policy: a rail with rows on it, and one editor. No cards.
 *
 * Fixture policy: fixed hooks, calls, and matches. No clocks or randomness.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {PlayIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Stage = 'before' | 'after';
type Field = 'tool' | 'input' | 'output';
type Test = 'is' | 'has' | 'starts' | 'ends' | 'matches';
type Act = 'stop' | 'ask' | 'change' | 'run' | 'hide';

interface Condition {
  id: number;
  field: Field;
  test: Test;
  value: string;
}
interface Hook {
  id: string;
  name: string;
  stage: Stage;
  isOn: boolean;
  needsAll: boolean;
  when: Condition[];
  act: Act;
  /** What the agent is told, the command to run, or the text to look for. */
  text: string;
  /** The replacement, for a change. */
  swap: string;
  week: number[];
  recent: Array<{when: string; tool: string; input: string}>;
}
interface Call {
  tool: string;
  input: string;
  output: string;
}

const FIELDS: Record<Field, string> = {tool: 'Tool', input: 'Input', output: 'Output'};
const TESTS: Record<Test, string> = {
  is: 'is',
  has: 'contains',
  starts: 'starts with',
  ends: 'ends with',
  matches: 'matches',
};
const ACTS: Record<Act, {name: string; stage: Stage; label: string; done: string}> = {
  stop: {name: 'Stop it', stage: 'before', label: 'Tell the agent', done: 'Stopped it'},
  ask: {name: 'Ask me', stage: 'before', label: 'Question to show', done: 'Asked you'},
  change: {name: 'Change it', stage: 'before', label: 'Replace', done: 'Changed it'},
  run: {name: 'Run a command', stage: 'after', label: 'Command', done: 'Ran a command'},
  hide: {name: 'Hide text', stage: 'after', label: 'Pattern to hide', done: 'Hid some text'},
};
const TOOLS = ['run_command', 'edit_file', 'read_file', 'open_page'];

const HOOKS: Hook[] = [
  {
    id: 'env',
    name: 'Keep secrets out',
    stage: 'before',
    isOn: true,
    needsAll: true,
    when: [{id: 1, field: 'input', test: 'has', value: '.env'}],
    act: 'stop',
    text: 'Env files stay out of the chat. Ask for the one value you need.',
    swap: '',
    week: [1, 2, 0, 0, 0, 0, 1],
    recent: [
      {when: 'Today, 9:12 AM', tool: 'read_file', input: '.env.local'},
      {when: 'Friday', tool: 'run_command', input: 'cat apps/web/.env'},
    ],
  },
  {
    id: 'pnpm',
    name: 'Use pnpm, not npm',
    stage: 'before',
    isOn: true,
    needsAll: true,
    when: [
      {id: 2, field: 'tool', test: 'is', value: 'run_command'},
      {id: 3, field: 'input', test: 'matches', value: '\\\\bnpm (install|run|test)\\\\b'},
    ],
    act: 'change',
    text: 'npm',
    swap: 'pnpm',
    week: [6, 9, 1, 0, 7, 4, 5],
    recent: [
      {when: 'Today, 9:31 AM', tool: 'run_command', input: 'npm install left-pad'},
      {when: 'Today, 8:50 AM', tool: 'run_command', input: 'npm run build'},
      {when: 'Yesterday', tool: 'run_command', input: 'npm test -- coupon'},
    ],
  },
  {
    id: 'main',
    name: 'No pushes to main',
    stage: 'before',
    isOn: true,
    needsAll: true,
    when: [
      {id: 4, field: 'input', test: 'has', value: 'git push'},
      {id: 5, field: 'input', test: 'has', value: 'main'},
    ],
    act: 'stop',
    text: 'Push a branch and open a pull request instead.',
    swap: '',
    week: [0, 1, 0, 0, 0, 0, 2],
    recent: [{when: 'Today, 8:04 AM', tool: 'run_command', input: 'git push origin main --force'}],
  },
  {
    id: 'delete',
    name: 'Ask before deleting',
    stage: 'before',
    isOn: true,
    needsAll: false,
    when: [
      {id: 6, field: 'input', test: 'matches', value: '\\\\brm -r'},
      {id: 7, field: 'input', test: 'has', value: 'drop table'},
    ],
    act: 'ask',
    text: 'The agent wants to delete something. Is that all right?',
    swap: '',
    week: [2, 3, 0, 1, 1, 2, 3],
    recent: [
      {when: 'Today, 9:02 AM', tool: 'run_command', input: 'rm -rf build && pnpm build'},
      {when: 'Yesterday', tool: 'run_command', input: 'rm -r tmp/uploads'},
    ],
  },
  {
    id: 'format',
    name: 'Format what changed',
    stage: 'after',
    isOn: true,
    needsAll: true,
    when: [
      {id: 8, field: 'tool', test: 'is', value: 'edit_file'},
      {id: 9, field: 'input', test: 'matches', value: '\\\\.(ts|tsx)$'},
    ],
    act: 'run',
    text: 'prettier --write {input}',
    swap: '',
    week: [41, 38, 6, 3, 52, 47, 35],
    recent: [
      {when: 'Today, 9:36 AM', tool: 'edit_file', input: 'services/checkout/coupon.ts'},
      {when: 'Today, 9:34 AM', tool: 'edit_file', input: 'apps/web/cart/CartRow.tsx'},
    ],
  },
  {
    id: 'tests',
    name: 'Run the nearby tests',
    stage: 'after',
    isOn: true,
    needsAll: true,
    when: [
      {id: 10, field: 'tool', test: 'is', value: 'edit_file'},
      {id: 11, field: 'input', test: 'starts', value: 'services/'},
    ],
    act: 'run',
    text: 'pnpm test --related {input}',
    swap: '',
    week: [18, 22, 2, 0, 25, 19, 16],
    recent: [{when: 'Today, 9:36 AM', tool: 'edit_file', input: 'services/checkout/coupon.ts'}],
  },
  {
    id: 'tokens',
    name: 'Hide keys in output',
    stage: 'after',
    isOn: false,
    needsAll: true,
    when: [{id: 12, field: 'output', test: 'matches', value: 'sk-[a-z0-9]+'}],
    act: 'hide',
    text: 'sk-[a-z0-9]+',
    swap: '',
    week: [0, 1, 0, 0, 0, 0, 0],
    recent: [{when: 'Friday', tool: 'run_command', input: 'printenv | grep KEY'}],
  },
];

const OUTPUTS: Array<[RegExp, string]> = [
  [/printenv/, 'BILLING_KEY=sk-9f27c1e4b0'],
  [/install/, 'Added 1 package in 2.1 s'],
  [/rm -r/, 'Removed 214 files. Built in 11 s'],
  [/push/, 'To github.com/harborline/shop'],
  [/\\.env/, 'STRIPE_KEY=…'],
  [/\\.(ts|tsx)$/, '14 lines added, 6 removed'],
];
const outputFor = (input: string) =>
  OUTPUTS.find(([pattern]) => pattern.test(input))?.[1] ?? 'Finished in 0.4 s';

const SAMPLES: Array<{name: string; tool: string; input: string}> = [
  {name: 'Add a package', tool: 'run_command', input: 'npm install left-pad'},
  {name: 'Clear a folder', tool: 'run_command', input: 'rm -rf build && npm run build'},
  {name: 'Edit a file', tool: 'edit_file', input: 'services/checkout/coupon.ts'},
  {name: 'Read a secret', tool: 'read_file', input: '.env.local'},
  {name: 'Push to main', tool: 'run_command', input: 'git push origin main --force'},
  {name: 'Print a key', tool: 'run_command', input: 'printenv | grep KEY'},
];

// ============= EVALUATION =============

function toPattern(value: string, flags = 'i'): RegExp | null {
  try {
    return new RegExp(value, flags);
  } catch {
    return null;
  }
}

function holds(condition: Condition, call: Call): boolean {
  const value = condition.value.trim().toLowerCase();
  if (value === '') return false;
  const actual = call[condition.field].toLowerCase();
  if (condition.test === 'is') return actual === value;
  if (condition.test === 'has') return actual.includes(value);
  if (condition.test === 'starts') return actual.startsWith(value);
  if (condition.test === 'ends') return actual.endsWith(value);
  return toPattern(condition.value.trim())?.test(call[condition.field]) ?? false;
}

const matches = (hook: Hook, call: Call) =>
  hook.when.length > 0 &&
  (hook.needsAll
    ? hook.when.every(condition => holds(condition, call))
    : hook.when.some(condition => holds(condition, call)));

type HookState = 'hit' | 'miss' | 'off' | 'unreached';
interface Trace {
  states: Map<string, {state: HookState; note: string}>;
  call: Call;
  end: 'ran' | 'stopped' | 'asking' | 'refused';
  by: Hook | null;
}

/** Sends a call through the hooks in order. */
function evaluate(hooks: Hook[], first: Call, answer: 'yes' | 'no' | null): Trace {
  const states: Trace['states'] = new Map();
  let call = first;
  let end: Trace['end'] = 'ran';
  let by: Hook | null = null;
  for (const hook of [
    ...hooks.filter(item => item.stage === 'before'),
    ...hooks.filter(item => item.stage === 'after'),
  ]) {
    if (!hook.isOn) {
      states.set(hook.id, {state: 'off', note: 'Off'});
      continue;
    }
    if (end !== 'ran') {
      states.set(hook.id, {state: 'unreached', note: 'Not reached'});
      continue;
    }
    if (!matches(hook, call)) {
      states.set(hook.id, {state: 'miss', note: 'No match'});
      continue;
    }
    let note = ACTS[hook.act].done;
    if (hook.act === 'stop') {
      end = 'stopped';
      by = hook;
    } else if (hook.act === 'ask') {
      if (answer === null) end = 'asking';
      if (answer === 'no') end = 'refused';
      if (answer === 'yes') note = 'You said yes';
      if (answer === 'no') note = 'You said no';
      by = hook;
    } else if (hook.act === 'change') {
      const find = hook.text.trim();
      const safe = find.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
      const pattern = toPattern(\`(^|\\\\s)\${safe}(?=\\\\s|$)\`, 'g');
      if (find !== '' && pattern) {
        call = {...call, input: call.input.replace(pattern, \`$1\${hook.swap}\`)};
      }
    } else if (hook.act === 'hide') {
      const pattern = toPattern(hook.text, 'gi');
      if (pattern && hook.text !== '') {
        call = {...call, output: call.output.replace(pattern, '••••••')};
      }
    }
    states.set(hook.id, {state: 'hit', note});
  }
  return {states, call, end, by};
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 720px)';
const TALL = '@media (max-width: 1099.98px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#7A4B00, #F3BE62)',
  '--color-text-accent': 'light-dark(#7A4B00, #F3BE62)',
  '--color-icon-accent': 'light-dark(#7A4B00, #F3BE62)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2C1B00)',
  '--color-accent-muted': 'light-dark(rgba(190, 122, 8, 0.12), rgba(243, 190, 98, 0.13))',
  '--color-background-body': 'light-dark(#F8F6F1, #12100C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191712)',
  '--color-background-card': 'light-dark(#FFFFFF, #191712)',
  '--color-text-secondary': 'light-dark(#68604F, #B9B09C)',
  '--color-border': 'light-dark(#E9E4D8, #302C22)',
  '--color-border-emphasized': 'light-dark(#D0C8B6, #50493A)',
  '--lt-rail': 'light-dark(#D0C8B6, #50493A)',
  '--lt-go': 'light-dark(#C27A00, #F3BE62)',
  '--lt-stop': 'light-dark(#B3261E, #FF9A8F)',
  '--lt-stop-soft': 'light-dark(#FCEAE7, #3F1E1A)',
  '--lt-ask': 'light-dark(#3C5DB8, #9CB6FF)',
  '--lt-ask-soft': 'light-dark(#E8EDFB, #1F2A49)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  main: {
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    minHeight: '100%',
    paddingBlockStart: {default: 24, [PHONE]: 18},
    paddingBlockEnd: 48,
  },
  pad: {paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  h2: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 650},

  // ---- a call to try ----
  tryRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginBlockStart: 20,
  },
  tryTool: {width: {default: 156, [PHONE]: '100%'}},
  tryInput: {flexGrow: 1, flexBasis: 220, minWidth: 0},
  samples: {display: 'flex', flexWrap: 'wrap', gap: 4, marginBlockStart: 6, marginInlineStart: -9},
  sample: {
    minHeight: 30,
    paddingInline: 9,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  sampleOn: {
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },

  // ---- the path ----
  flowWrap: {
    marginBlockStart: 14,
    paddingBlock: {default: 26, [TALL]: 20},
    backgroundColor: 'var(--color-background-body)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
  },
  flow: {
    display: 'grid',
    gridTemplateColumns: {
      default:
        'minmax(0, 0.8fr) minmax(0, 1.25fr) minmax(0, 0.8fr) minmax(0, 1.25fr) minmax(0, 0.8fr)',
      [TALL]: 'minmax(0, 1fr)',
    },
    listStyle: 'none',
    margin: 0,
    paddingBlock: 0,
  },
  stop: {
    position: 'relative',
    minWidth: 0,
    paddingInlineEnd: {default: 22, [TALL]: 0},
    paddingInlineStart: {default: 0, [TALL]: 42},
    paddingBlockEnd: {default: 0, [TALL]: 20},
  },
  stopLast: {paddingInlineEnd: 0, paddingBlockEnd: 0},
  rail: {
    position: 'absolute',
    insetBlockStart: {default: 12, [TALL]: 26},
    insetBlockEnd: {default: 'auto', [TALL]: 0},
    insetInlineStart: {default: 26, [TALL]: 12},
    insetInlineEnd: {default: 0, [TALL]: 'auto'},
    height: {default: 3, [TALL]: 'auto'},
    width: {default: 'auto', [TALL]: 3},
    backgroundColor: 'var(--lt-rail)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  railGo: {backgroundColor: 'var(--lt-go)'},
  knot: {
    position: {default: 'relative', [TALL]: 'absolute'},
    insetInlineStart: 0,
    insetBlockStart: 0,
    display: 'block',
    width: 27,
    height: 27,
    marginBlockEnd: 11,
    color: 'var(--lt-rail)',
    transitionProperty: 'color',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  knotGo: {color: 'var(--lt-go)'},
  knotStop: {color: 'var(--lt-stop)'},
  knotAsk: {color: 'var(--lt-ask)'},
  stopName: {
    margin: 0,
    paddingBlockStart: {default: 0, [TALL]: 3},
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
  },
  stopSaid: {
    margin: 0,
    marginBlockStart: 4,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '19px',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  stopNote: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },
  noteStop: {color: 'var(--lt-stop)', fontWeight: 600},
  noteAsk: {color: 'var(--lt-ask)', fontWeight: 600},
  answer: {display: 'flex', gap: 6, marginBlockStart: 10},
  gate: {listStyle: 'none', margin: 0, marginBlockStart: 6, padding: 0, display: 'grid', gap: 5},
  hook: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 9,
    width: '100%',
    minHeight: 38,
    paddingInline: 11,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border)',
      ':hover': {
        default: 'var(--color-border)',
        [HOVER]: 'var(--color-border-emphasized)',
      },
    },
    borderRadius: 10,
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    transitionProperty: 'background-color, border-color',
    transitionDuration: {default: '180ms', [REDUCED]: '0ms'},
  },
  hookOn: {boxShadow: '0 0 0 2px var(--color-accent)', borderColor: 'transparent'},
  hookOff: {borderStyle: 'dashed', backgroundColor: 'transparent'},
  hookHit: {backgroundColor: 'var(--color-accent-muted)'},
  hookStop: {backgroundColor: 'var(--lt-stop-soft)'},
  hookAsk: {backgroundColor: 'var(--lt-ask-soft)'},
  hookName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: 550,
  },
  hookQuiet: {color: 'var(--color-text-secondary)', fontWeight: 400},
  hookNote: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  hookHitNote: {color: 'var(--color-text-accent)', fontWeight: 600},
  glyph: {display: 'block', width: 16, height: 16, color: 'var(--color-border-emphasized)'},
  glyphGo: {color: 'var(--lt-go)'},
  glyphStop: {color: 'var(--lt-stop)'},
  glyphAsk: {color: 'var(--lt-ask)'},

  // ---- the editor ----
  edit: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 372px', [TALL]: 'minmax(0, 1fr)'},
    columnGap: 48,
    rowGap: 32,
    marginBlockStart: 26,
  },
  editHead: {display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'},
  editName: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
    margin: 0,
    marginInlineStart: -7,
    paddingInline: 6,
    paddingBlock: 3,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'transparent',
      ':hover': 'var(--color-border)',
      ':focus': 'var(--color-accent)',
    },
    borderRadius: 8,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 20,
    lineHeight: '27px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
  },
  rule: {
    display: 'grid',
    gridTemplateColumns: {default: '56px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 12,
    rowGap: 8,
    marginBlockStart: 18,
  },
  ruleWord: {
    paddingBlockStart: {default: 6, [PHONE]: 0},
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
  },
  whens: {display: 'grid', gap: 8, minWidth: 0},
  when: {
    display: 'grid',
    gridTemplateColumns: {
      default: '104px 156px minmax(0, 1fr) 32px',
      [PHONE]: 'minmax(0, 1fr) minmax(0, 1.2fr) 32px',
    },
    gap: 8,
    alignItems: 'start',
  },
  whenValue: {
    minWidth: 0,
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: 2},
  },
  whenEnd: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 20,
    rowGap: 2,
    minHeight: 32,
  },
  link: {
    minHeight: 28,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  then: {display: 'grid', gap: 12, minWidth: 0},
  thenActs: {maxWidth: 420},
  thenPair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  hint: {margin: 0, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},

  // ---- recent matches ----
  week: {display: 'flex', alignItems: 'flex-end', gap: 6, height: 74, marginBlockStart: 14},
  day: {flexGrow: 1, flexBasis: 0, textAlign: 'center', fontSize: 12, lineHeight: '16px'},
  dayBar: {
    display: 'block',
    marginBlockEnd: 5,
    borderRadius: 4,
    backgroundColor: 'var(--color-border)',
  },
  dayBarOn: {backgroundColor: 'var(--lt-go)'},
  dayName: {color: 'var(--color-text-secondary)'},
  recent: {listStyle: 'none', margin: 0, marginBlockStart: 14, padding: 0},
  recentItem: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    paddingBlock: 9,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  recentInput: {
    display: 'block',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '18px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  recentWhen: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M16.8 6.5v9.2a4.6 4.6 0 1 1-9.2 0v-1.4"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M16.8 11h4.4"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.3"
        strokeLinecap="round"
        opacity="0.62"
      />
    </svg>
  );
}

type KnotKind = 'asks' | 'gate' | 'tool' | 'reads' | 'shut' | 'wait';

/** One stop on the rail: a ring for people and tools, a gate for hooks. */
function Knot({kind, tone}: {kind: KnotKind; tone: 'idle' | 'go' | 'stop' | 'ask'}) {
  const line = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg
      viewBox="0 0 27 27"
      aria-hidden="true"
      {...stylex.props(
        s.knot,
        tone === 'go' && s.knotGo,
        tone === 'stop' && s.knotStop,
        tone === 'ask' && s.knotAsk,
      )}>
      <circle cx="13.5" cy="13.5" r="12" fill="var(--color-background-body)" />
      <circle cx="13.5" cy="13.5" r="12" {...line} />
      {kind === 'asks' && <path d="M9 10.5h9M9 14.5h6" {...line} />}
      {kind === 'gate' && <path d="M9.5 8v11M17.5 8v11M9.5 13.5h8" {...line} />}
      {kind === 'tool' && <path d="m9 9.5 4 4-4 4M15 17.5h3.5" {...line} />}
      {kind === 'reads' && <path d="m8.8 13.8 3.2 3.2 6.2-6.6" {...line} />}
      {kind === 'shut' && <path d="m9.6 9.6 7.8 7.8M17.4 9.6l-7.8 7.8" {...line} />}
      {kind === 'wait' && <path d="M11 9v9M16 9v9" {...line} />}
    </svg>
  );
}

function HookGlyph({state, act}: {state: HookState | 'waiting'; act: Act}) {
  const isHit = state === 'hit';
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      {...stylex.props(
        s.glyph,
        isHit && s.glyphGo,
        isHit && act === 'stop' && s.glyphStop,
        isHit && act === 'ask' && s.glyphAsk,
      )}>
      {isHit ? (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            d={
              act === 'stop'
                ? 'M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8'
                : act === 'ask'
                  ? 'M6.4 5.4v5.2M9.6 5.4v5.2'
                  : 'm5 8.2 2.1 2.1 4-4.3'
            }
            fill="none"
            stroke="var(--color-background-surface)"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <circle
          cx="8"
          cy="8"
          r="6.1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeDasharray={state === 'off' ? '2.4 2.4' : undefined}
        />
      )}
    </svg>
  );
}

interface GateProps {
  hooks: Hook[];
  selected: string;
  stateOf: (hook: Hook) => {state: HookState | 'waiting'; note: string};
  onSelect: (id: string) => void;
}

function Gate({hooks, selected, stateOf, onSelect}: GateProps) {
  if (hooks.length === 0) return <p {...stylex.props(s.stopNote)}>No hooks here yet</p>;
  return (
    <ul {...stylex.props(s.gate)}>
      {hooks.map(hook => {
        const {state, note} = stateOf(hook);
        const isHit = state === 'hit';
        const isQuiet = state === 'off' || state === 'unreached';
        return (
          <li key={hook.id}>
            <button
              type="button"
              aria-pressed={selected === hook.id}
              {...stylex.props(
                s.hook,
                state === 'off' && s.hookOff,
                isHit && s.hookHit,
                isHit && hook.act === 'stop' && s.hookStop,
                isHit && hook.act === 'ask' && s.hookAsk,
                selected === hook.id && s.hookOn,
              )}
              onClick={() => onSelect(hook.id)}>
              <HookGlyph state={state} act={hook.act} />
              <span {...stylex.props(s.hookName, isQuiet && s.hookQuiet)}>{hook.name}</span>
              <span
                {...stylex.props(
                  s.hookNote,
                  isHit && s.hookHitNote,
                  isHit && hook.act === 'stop' && s.noteStop,
                  isHit && hook.act === 'ask' && s.noteAsk,
                )}>
                {note}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface StopProps {
  name: string;
  kind: KnotKind;
  tone: 'idle' | 'go' | 'stop' | 'ask';
  isLast?: boolean;
  isPassed: boolean;
  children: ReactNode;
}

function Stop({name, kind, tone, isLast = false, isPassed, children}: StopProps) {
  return (
    <li {...stylex.props(s.stop, isLast && s.stopLast)}>
      {!isLast && <span aria-hidden="true" {...stylex.props(s.rail, isPassed && s.railGo)} />}
      <Knot kind={kind} tone={tone} />
      <h2 {...stylex.props(s.stopName)}>{name}</h2>
      {children}
    </li>
  );
}

const DAY_NAMES = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Today'];

interface EditorProps {
  hook: Hook;
  canUp: boolean;
  canDown: boolean;
  onChange: (patch: Partial<Hook>) => void;
  onMove: (by: number) => void;
  onDelete: () => void;
  onTry: (tool: string, input: string) => void;
}

function Editor({hook, canUp, canDown, onChange, onMove, onDelete, onTry}: EditorProps) {
  const total = hook.week.reduce((sum, count) => sum + count, 0);
  const most = Math.max(1, ...hook.week);
  const patchWhen = (id: number, patch: Partial<Condition>) =>
    onChange({
      when: hook.when.map(condition =>
        condition.id === id ? {...condition, ...patch} : condition,
      ),
    });
  const fields: Field[] = hook.stage === 'before' ? ['tool', 'input'] : ['tool', 'input', 'output'];
  const act = ACTS[hook.act];
  return (
    <div {...stylex.props(s.edit, s.pad)}>
      <section aria-label="Edit hook">
        <div {...stylex.props(s.editHead)}>
          <input
            aria-label="Hook name"
            value={hook.name}
            {...stylex.props(s.editName)}
            onChange={event => onChange({name: event.target.value})}
          />
          <Switch
            label="On"
            labelPosition="start"
            value={hook.isOn}
            onChange={isOn => onChange({isOn})}
          />
          <MoreMenu
            label="More for this hook"
            alignment="end"
            items={[
              {label: 'Run earlier', isDisabled: !canUp, onClick: () => onMove(-1)},
              {label: 'Run later', isDisabled: !canDown, onClick: () => onMove(1)},
              {type: 'divider'},
              {label: 'Delete', variant: 'destructive', onClick: onDelete},
            ]}
          />
        </div>
        <div {...stylex.props(s.rule)}>
          <span {...stylex.props(s.ruleWord)}>Runs</span>
          <div {...stylex.props(s.thenActs)}>
            <SegmentedControl
              label="When it runs"
              layout="fill"
              value={hook.stage}
              onChange={value => {
                const stage = value as Stage;
                onChange({
                  stage,
                  act: stage === 'before' ? 'stop' : 'run',
                  text: '',
                  swap: '',
                  when: hook.when.map(condition =>
                    stage === 'before' && condition.field === 'output'
                      ? {...condition, field: 'input'}
                      : condition,
                  ),
                });
              }}>
              <SegmentedControlItem value="before" label="Before the tool" />
              <SegmentedControlItem value="after" label="After the tool" />
            </SegmentedControl>
          </div>
          <span {...stylex.props(s.ruleWord)}>When</span>
          <div {...stylex.props(s.whens)}>
            {hook.when.map((condition, i) => {
              const isBroken =
                condition.test === 'matches' &&
                condition.value !== '' &&
                toPattern(condition.value) === null;
              return (
                <div key={condition.id} {...stylex.props(s.when)}>
                  <Selector
                    label={\`Condition \${i + 1} looks at\`}
                    isLabelHidden
                    width="100%"
                    value={condition.field}
                    options={fields.map(field => ({value: field, label: FIELDS[field]}))}
                    onChange={value => patchWhen(condition.id, {field: value as Field})}
                  />
                  <Selector
                    label={\`Condition \${i + 1} test\`}
                    isLabelHidden
                    width="100%"
                    value={condition.test}
                    options={(Object.keys(TESTS) as Test[]).map(test => ({
                      value: test,
                      label: TESTS[test],
                    }))}
                    onChange={value => patchWhen(condition.id, {test: value as Test})}
                  />
                  <div {...stylex.props(s.whenValue)}>
                    <TextInput
                      label={\`Condition \${i + 1} value\`}
                      isLabelHidden
                      width="100%"
                      placeholder={condition.field === 'tool' ? 'run_command' : 'git push'}
                      value={condition.value}
                      status={
                        isBroken
                          ? {type: 'error', message: 'This pattern is missing a bracket'}
                          : undefined
                      }
                      onChange={value => patchWhen(condition.id, {value})}
                    />
                  </div>
                  <IconButton
                    label={\`Remove condition \${i + 1}\`}
                    variant="ghost"
                    isDisabled={hook.when.length === 1}
                    icon={<Icon icon={XIcon} size="sm" />}
                    onClick={() =>
                      onChange({when: hook.when.filter(other => other.id !== condition.id)})
                    }
                  />
                </div>
              );
            })}
            <div {...stylex.props(s.whenEnd)}>
              <button
                type="button"
                {...stylex.props(s.link)}
                onClick={() =>
                  onChange({
                    when: [
                      ...hook.when,
                      {
                        id: Math.max(0, ...hook.when.map(condition => condition.id)) + 100,
                        field: 'input',
                        test: 'has',
                        value: '',
                      },
                    ],
                  })
                }>
                Add a condition
              </button>
              {hook.when.length > 1 && (
                <button
                  type="button"
                  {...stylex.props(s.link)}
                  onClick={() => onChange({needsAll: !hook.needsAll})}>
                  {hook.needsAll ? 'All of these must be true' : 'Any one of these is enough'}
                </button>
              )}
            </div>
          </div>
          <span {...stylex.props(s.ruleWord)}>Then</span>
          <div {...stylex.props(s.then)}>
            <div {...stylex.props(s.thenActs)}>
              <SegmentedControl
                label="What happens"
                layout="fill"
                value={hook.act}
                onChange={value => onChange({act: value as Act, text: '', swap: ''})}>
                {(Object.keys(ACTS) as Act[])
                  .filter(id => ACTS[id].stage === hook.stage)
                  .map(id => (
                    <SegmentedControlItem key={id} value={id} label={ACTS[id].name} />
                  ))}
              </SegmentedControl>
            </div>
            {hook.act === 'change' ? (
              <div {...stylex.props(s.thenPair)}>
                <TextInput
                  label="Replace"
                  width="100%"
                  value={hook.text}
                  onChange={text => onChange({text})}
                />
                <TextInput
                  label="With"
                  width="100%"
                  value={hook.swap}
                  onChange={swap => onChange({swap})}
                />
              </div>
            ) : (
              <TextInput
                label={act.label}
                width="100%"
                value={hook.text}
                onChange={text => onChange({text})}
              />
            )}
            {hook.act === 'run' && (
              <p {...stylex.props(s.hint)}>
                {'{input}'} is the file or command the tool was given.
              </p>
            )}
          </div>
        </div>
      </section>
      <section aria-label="Recent matches">
        <h2 {...stylex.props(s.h2)}>
          {total === 0 ? 'No matches yet' : \`Matched \${total} times this week\`}
        </h2>
        <div aria-hidden="true" {...stylex.props(s.week)}>
          {hook.week.map((count, i) => (
            <span key={DAY_NAMES[i]} {...stylex.props(s.day)}>
              <span
                {...stylex.props(s.dayBar, count > 0 && s.dayBarOn)}
                style={{height: count === 0 ? 3 : 6 + (count / most) * 44}}
              />
              <span {...stylex.props(s.dayName)}>{DAY_NAMES[i]}</span>
            </span>
          ))}
        </div>
        {hook.recent.length === 0 ? (
          <p {...stylex.props(s.hint)} style={{marginBlockStart: 14}}>
            Calls that match show up here, so you can try them again.
          </p>
        ) : (
          <ul {...stylex.props(s.recent)}>
            {hook.recent.map(item => (
              <li key={\`\${item.when}-\${item.input}\`} {...stylex.props(s.recentItem)}>
                <span style={{minWidth: 0}}>
                  <span {...stylex.props(s.recentInput)}>{item.input}</span>
                  <span {...stylex.props(s.recentWhen)}>{item.when}</span>
                </span>
                <Button label="Try it" size="sm" onClick={() => onTry(item.tool, item.input)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function AgentHooksAutomationTemplate() {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const toast = useToast();
  const [hooks, setHooks] = useState(HOOKS);
  const [selected, setSelected] = useState('pnpm');
  const [tool, setTool] = useState(SAMPLES[1].tool);
  const [input, setInput] = useState(SAMPLES[1].input);
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  /** How many stops and hooks have lit up. Infinity means the run is over. */
  const [lit, setLit] = useState(Infinity);
  const [made, setMade] = useState(0);

  const trace = useMemo(
    () => evaluate(hooks, {tool, input, output: outputFor(input)}, answer),
    [hooks, tool, input, answer],
  );
  const before = hooks.filter(hook => hook.stage === 'before');
  const after = hooks.filter(hook => hook.stage === 'after');
  const order = [
    'asks',
    ...before.map(hook => hook.id),
    'tool',
    ...after.map(hook => hook.id),
    'reads',
  ];
  const isLit = (id: string) => order.indexOf(id) < lit;

  useEffect(() => {
    if (lit === Infinity) return undefined;
    const timer = window.setTimeout(
      () => setLit(now => (now >= order.length ? Infinity : now + 1)),
      150,
    );
    return () => window.clearTimeout(timer);
  }, [lit, order.length]);

  const play = () => setLit(isStill ? Infinity : 0);
  const send = (nextTool: string, nextInput: string) => {
    setTool(nextTool);
    setInput(nextInput);
    setAnswer(null);
    play();
  };
  const stateOf = (hook: Hook): {state: HookState | 'waiting'; note: string} =>
    isLit(hook.id)
      ? (trace.states.get(hook.id) ?? {state: 'miss', note: 'No match'})
      : {state: 'waiting', note: ''};

  const current = hooks.find(hook => hook.id === selected);
  const siblings = hooks.filter(hook => hook.stage === current?.stage);
  const place = siblings.findIndex(hook => hook.id === selected);
  const patch = (change: Partial<Hook>) =>
    setHooks(prev => prev.map(hook => (hook.id === selected ? {...hook, ...change} : hook)));
  const move = (by: number) => {
    const other = siblings[place + by];
    if (!other) return;
    setHooks(prev => {
      const next = [...prev];
      const a = next.findIndex(hook => hook.id === selected);
      const b = next.findIndex(hook => hook.id === other.id);
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };
  const add = () => {
    const id = \`new-\${made + 1}\`;
    setMade(made + 1);
    setHooks(prev => [
      ...prev,
      {
        id,
        name: 'New hook',
        stage: 'before',
        isOn: true,
        needsAll: true,
        when: [{id: 1, field: 'input', test: 'has', value: ''}],
        act: 'stop',
        text: '',
        swap: '',
        week: [0, 0, 0, 0, 0, 0, 0],
        recent: [],
      },
    ]);
    setSelected(id);
  };
  const remove = () => {
    if (!current) return;
    const gone = current;
    const was = hooks;
    const rest = hooks.filter(hook => hook.id !== gone.id);
    setHooks(rest);
    setSelected(rest[0]?.id ?? '');
    toast({
      body: \`\${gone.name} is deleted\`,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setHooks(was);
            setSelected(gone.id);
          }}
        />
      ),
    });
  };

  const isDone = isLit('tool');
  const isRead = isLit('reads');
  const isChanged = trace.call.input !== input;
  const didRun = trace.end === 'ran';
  const on = hooks.filter(hook => hook.isOn).length;
  let toolKind: KnotKind = 'tool';
  let toolTone: 'idle' | 'go' | 'stop' | 'ask' = 'idle';
  if (isDone && didRun) toolTone = 'go';
  else if (isDone && trace.end === 'asking') {
    toolTone = 'ask';
    toolKind = 'wait';
  } else if (isDone) {
    toolTone = 'stop';
    toolKind = 'shut';
  }

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Latch
                </Heading>
              </div>
              <Button
                label="New hook"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={add}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Hooks">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.pad)}>
                <h1 {...stylex.props(s.h1)}>Hooks</h1>
                <p {...stylex.props(s.lead)}>
                  Rules that run around every tool call. {on} of {hooks.length} are on. Try a call
                  to see what they do to it.
                </p>
                <div {...stylex.props(s.tryRow)}>
                  <div {...stylex.props(s.tryTool)}>
                    <Selector
                      label="Tool"
                      isLabelHidden
                      width="100%"
                      value={tool}
                      options={TOOLS.map(name => ({value: name, label: name}))}
                      onChange={value => {
                        setTool(value);
                        setAnswer(null);
                      }}
                    />
                  </div>
                  <div {...stylex.props(s.tryInput)}>
                    <TextInput
                      label="What the tool is given"
                      isLabelHidden
                      width="100%"
                      placeholder="A command or a file"
                      value={input}
                      controlStyle={{fontFamily: 'var(--font-family-code)', fontSize: 13}}
                      onChange={value => {
                        setInput(value);
                        setAnswer(null);
                        setLit(Infinity);
                      }}
                      onEnter={play}
                    />
                  </div>
                  <Button
                    label="Send it"
                    icon={<Icon icon={PlayIcon} size="sm" />}
                    onClick={() => {
                      setAnswer(null);
                      play();
                    }}
                  />
                </div>
                <div role="group" aria-label="Calls to try" {...stylex.props(s.samples)}>
                  {SAMPLES.map(sample => {
                    const isOn = sample.input === input && sample.tool === tool;
                    return (
                      <button
                        key={sample.name}
                        type="button"
                        aria-pressed={isOn}
                        {...stylex.props(s.sample, isOn && s.sampleOn)}
                        onClick={() => send(sample.tool, sample.input)}>
                        {sample.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div {...stylex.props(s.flowWrap)}>
                <ol aria-label="What happens to this call" {...stylex.props(s.flow, s.pad)}>
                  <Stop
                    name="The agent asks"
                    kind="asks"
                    tone={isLit('asks') ? 'go' : 'idle'}
                    isPassed={isLit('asks')}>
                    <p {...stylex.props(s.stopSaid)}>{input === '' ? 'Nothing yet' : input}</p>
                    <p {...stylex.props(s.stopNote)}>{tool}</p>
                  </Stop>
                  <Stop
                    name="Before the tool"
                    kind="gate"
                    tone={before.length > 0 && isLit(before[0].id) ? 'go' : 'idle'}
                    isPassed={isDone && (didRun || trace.end === 'asking')}>
                    <Gate
                      hooks={before}
                      selected={selected}
                      stateOf={stateOf}
                      onSelect={setSelected}
                    />
                  </Stop>
                  <Stop
                    name="The tool runs"
                    kind={toolKind}
                    tone={toolTone}
                    isPassed={isDone && didRun}>
                    {!isDone && <p {...stylex.props(s.stopNote)}>Waiting</p>}
                    {isDone && didRun && (
                      <>
                        <p {...stylex.props(s.stopSaid)}>{trace.call.input}</p>
                        {isChanged && <p {...stylex.props(s.stopNote)}>Not what the agent typed</p>}
                      </>
                    )}
                    {isDone && trace.end === 'asking' && (
                      <>
                        <p {...stylex.props(s.stopNote, s.noteAsk)}>
                          {trace.by?.text === '' ? 'Is this all right?' : trace.by?.text}
                        </p>
                        <div {...stylex.props(s.answer)}>
                          <Button
                            label="Yes"
                            size="sm"
                            variant="primary"
                            onClick={() => setAnswer('yes')}
                          />
                          <Button label="No" size="sm" onClick={() => setAnswer('no')} />
                        </div>
                      </>
                    )}
                    {isDone && (trace.end === 'stopped' || trace.end === 'refused') && (
                      <p {...stylex.props(s.stopNote, s.noteStop)}>It never ran</p>
                    )}
                  </Stop>
                  <Stop
                    name="After the tool"
                    kind="gate"
                    tone={didRun && after.length > 0 && isLit(after[0].id) ? 'go' : 'idle'}
                    isPassed={isRead && didRun}>
                    <Gate
                      hooks={after}
                      selected={selected}
                      stateOf={stateOf}
                      onSelect={setSelected}
                    />
                  </Stop>
                  <Stop
                    name="The agent reads"
                    kind="reads"
                    tone={isRead && trace.end !== 'asking' ? 'go' : 'idle'}
                    isLast
                    isPassed={false}>
                    {(!isRead || trace.end === 'asking') && (
                      <p {...stylex.props(s.stopNote)}>
                        {trace.end === 'asking' && isRead ? 'Nothing until you answer' : 'Waiting'}
                      </p>
                    )}
                    {isRead && didRun && <p {...stylex.props(s.stopSaid)}>{trace.call.output}</p>}
                    {isRead && trace.end === 'stopped' && (
                      <p {...stylex.props(s.stopNote)}>
                        {trace.by?.text === '' ? 'A hook stopped this call.' : trace.by?.text}
                      </p>
                    )}
                    {isRead && trace.end === 'refused' && (
                      <p {...stylex.props(s.stopNote)}>You said no to this one.</p>
                    )}
                  </Stop>
                </ol>
              </div>
              {current ? (
                <Editor
                  key={current.id}
                  hook={current}
                  canUp={place > 0}
                  canDown={place < siblings.length - 1}
                  onChange={patch}
                  onMove={move}
                  onDelete={remove}
                  onTry={send}
                />
              ) : (
                <EmptyState
                  title="No hooks yet"
                  description="Add one to stop, change, or follow up on what an agent does."
                  actions={<Button label="New hook" onClick={add} />}
                />
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};