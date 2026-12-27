var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Automation Rule Builder: lifecycle hooks for an assistant, with a dry run.
 *
 * Frame: LayoutHeader (mark, title, publish state) | hook rail (LayoutPanel
 * start, 288px) | rule editor (sentence, settings, conditions, script) | dry
 * run (LayoutPanel end, 340px).
 *
 * Six condition types each keep one color everywhere they appear: the rail
 * fingerprint, the sentence, the condition row, the add chips, and the dry
 * run. The sentence, config.json, and every dry-run verdict are computed from
 * the conditions, so an edit shows its effect before it is published.
 *
 * Rule semantics: conditions that "activate" must all match to arm the rule.
 * Once armed, any condition that "invokes" runs the script. A rule with no
 * invoking condition runs as soon as it is armed.
 *
 * Responsive contract:
 * - >=1240px: dry run docked at the end edge.
 * - <1240px: dry run moves inline, right after the conditions.
 * - <=860px: the hook rail becomes a Selector above the editor.
 * - <=560px: condition rows wrap their values under the type.
 *
 * Container policy: settings, conditions, and script are one panel each with
 * hairline rows. An open condition expands in place, never in a dialog.
 *
 * Fixture policy: fixed hooks and sample events, no clocks or network assets.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  CpuIcon,
  FileJsonIcon,
  HashIcon,
  MinusIcon,
  OctagonXIcon,
  PlusIcon,
  RegexIcon,
  SearchIcon,
  SquareTerminalIcon,
  TerminalIcon,
  TextSearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
  ZapIcon,
} from 'lucide-react';

// ============= MODEL =============

type Glyph = typeof SearchIcon;
type ConditionType = 'event' | 'tool_call' | 'tool_pattern' | 'keyword' | 'channel' | 'node';
type Mode = 'activates' | 'invokes' | 'both';
type Action = 'block' | 'warn' | 'notify';

interface Condition {
  id: string;
  type: ConditionType;
  mode: Mode;
  values: string[];
}

interface Hook {
  id: string;
  name: string;
  description: string;
  action: Action;
  timeout: string;
  isOn: boolean;
  version: number;
  published: string;
  conditions: Condition[];
  script: string;
}

interface TypeMeta {
  label: string;
  /** Reads between "when" and the values in the sentence. */
  phrase: string;
  hint: string;
  placeholder: string;
  icon: Glyph;
  ink: string;
  soft: string;
  dot: string;
}

const hue = (name: string) => ({
  ink: \`var(--color-text-\${name})\`,
  soft: \`var(--color-background-\${name})\`,
  dot: \`var(--color-border-\${name})\`,
});

const TYPES: Record<ConditionType, TypeMeta> = {
  event: {
    label: 'event',
    phrase: 'on',
    hint: 'The moment in a session when the rule is checked.',
    placeholder: 'PreToolUse',
    icon: ZapIcon,
    ...hue('yellow'),
  },
  tool_call: {
    label: 'tool_call',
    phrase: 'the tool is',
    hint: 'Exact tool names.',
    placeholder: 'bash',
    icon: TerminalIcon,
    ...hue('blue'),
  },
  tool_pattern: {
    label: 'tool_pattern',
    phrase: 'the call matches',
    hint: 'A tool name, a tilde, and a regular expression for its input.',
    placeholder: 'bash ~ /curl .*\\\\| sh/',
    icon: RegexIcon,
    ...hue('purple'),
  },
  keyword: {
    label: 'keyword',
    phrase: 'the text mentions',
    hint: 'Words found in the prompt or in what the tool was given.',
    placeholder: 'production',
    icon: TextSearchIcon,
    ...hue('pink'),
  },
  channel: {
    label: 'channel',
    phrase: 'the chat is in',
    hint: 'Where the conversation is taking place.',
    placeholder: 'web',
    icon: HashIcon,
    ...hue('green'),
  },
  node: {
    label: 'node',
    phrase: 'it runs on',
    hint: 'The kind of machine doing the work.',
    placeholder: 'cli',
    icon: CpuIcon,
    ...hue('orange'),
  },
};
const TYPE_ORDER: ConditionType[] = [
  'event',
  'tool_call',
  'tool_pattern',
  'keyword',
  'channel',
  'node',
];

const ACTIONS: Record<
  Action,
  {verb: string; past: string; icon: Glyph; ink: string; soft: string}
> = {
  block: {
    verb: 'block it',
    past: 'Blocked',
    icon: OctagonXIcon,
    ink: 'var(--color-text-error)',
    soft: 'var(--color-error-muted)',
  },
  warn: {
    verb: 'warn first',
    past: 'Warned',
    icon: TriangleAlertIcon,
    ink: 'var(--color-text-warning)',
    soft: 'var(--color-warning-muted)',
  },
  notify: {
    verb: 'send a notice',
    past: 'Notified',
    icon: BellIcon,
    ink: 'var(--color-text-info)',
    soft: 'var(--color-info-muted)',
  },
};

const MODES: {value: Mode; label: string; hint: string}[] = [
  {value: 'activates', label: 'Activates', hint: 'Must match before anything else is checked.'},
  {value: 'invokes', label: 'Invokes', hint: 'Runs the script once the rule is armed.'},
  {value: 'both', label: 'Both', hint: 'Must match, and runs the script on its own.'},
];

// ============= FIXTURES =============

const cond = (id: string, type: ConditionType, mode: Mode, ...values: string[]): Condition => ({
  id,
  type,
  mode,
  values,
});

const INITIAL_HOOKS: Hook[] = [
  {
    id: 'destructive',
    name: 'Guard destructive commands',
    description: 'Stops deletes and force pushes that cannot be undone.',
    action: 'block',
    timeout: '5',
    isOn: true,
    version: 4,
    published: 'Dec 12',
    conditions: [
      cond('d1', 'event', 'activates', 'PreToolUse'),
      cond('d2', 'tool_call', 'activates', 'bash'),
      cond('d3', 'node', 'activates', 'cli', 'workspace'),
      cond('d4', 'tool_pattern', 'invokes', 'bash ~ /\\\\brm\\\\s+-rf?\\\\b/', 'bash ~ /push .*--force/'),
      cond('d5', 'keyword', 'invokes', 'drop table', 'truncate'),
    ],
    script: \`#!/usr/bin/env bash
set -euo pipefail

# The event arrives as JSON on stdin.
payload="$(cat)"
command="$(jq -r '.tool_input.command' <<<"$payload")"

# Paths that are safe to delete never block.
if [[ "$command" =~ ^rm\\\\ -rf\\\\ \\\\./(dist|build|tmp)$ ]]; then
  exit 0
fi

echo "Blocked: $command" >&2
echo "Ask for a narrower path, or run it yourself." >&2
exit 2\`,
  },
  {
    id: 'env-files',
    name: 'Check edits to env files',
    description: 'Reminds you before a secret ends up in a tracked file.',
    action: 'warn',
    timeout: '10',
    isOn: true,
    version: 2,
    published: 'Dec 4',
    conditions: [
      cond('e1', 'event', 'activates', 'PreToolUse'),
      cond('e2', 'tool_call', 'activates', 'edit_file', 'write_file'),
      cond('e3', 'tool_pattern', 'invokes', 'edit_file ~ /\\\\.env/', 'write_file ~ /\\\\.env/'),
    ],
    script: \`#!/usr/bin/env bash
set -euo pipefail

path="$(jq -r '.tool_input.path')"

if git check-ignore -q "$path"; then
  exit 0
fi

echo "$path is tracked by git. Keep secrets out of it." >&2
exit 1\`,
  },
  {
    id: 'deploys',
    name: 'Announce deploys',
    description: 'Tells the release channel when a deploy reaches production.',
    action: 'notify',
    timeout: '30',
    isOn: true,
    version: 7,
    published: 'Nov 20',
    conditions: [
      cond('p1', 'event', 'activates', 'PostToolUse'),
      cond('p2', 'keyword', 'both', 'production'),
      cond('p3', 'tool_call', 'activates', 'deploy'),
    ],
    script: \`#!/usr/bin/env bash
set -euo pipefail

summary="$(jq -r '.tool_output.summary')"
notify --channel releases --text "$summary"\`,
  },
  {
    id: 'paging',
    name: 'Hold pages in chat',
    description: 'Asks twice before anyone is paged from a group chat.',
    action: 'warn',
    timeout: '5',
    isOn: false,
    version: 1,
    published: 'Oct 31',
    conditions: [
      cond('q1', 'event', 'activates', 'UserPromptSubmit'),
      cond('q2', 'channel', 'activates', 'group-chat'),
      cond('q3', 'keyword', 'invokes', 'page', 'wake up'),
    ],
    script: \`#!/usr/bin/env bash
echo "This pages a person. Say who and why." >&2
exit 1\`,
  },
];

interface Sample {
  id: string;
  title: string;
  event: string;
  tool: string | null;
  input: string;
  channel: string;
  node: string;
}

const SAMPLES: Sample[] = [
  {
    id: 's1',
    title: 'Delete a folder',
    event: 'PreToolUse',
    tool: 'bash',
    input: 'rm -rf ./services/api',
    channel: 'web',
    node: 'cli',
  },
  {
    id: 's2',
    title: 'List files',
    event: 'PreToolUse',
    tool: 'bash',
    input: 'ls -la ./services',
    channel: 'web',
    node: 'cli',
  },
  {
    id: 's3',
    title: 'Force push',
    event: 'PreToolUse',
    tool: 'bash',
    input: 'git push origin main --force',
    channel: 'web',
    node: 'workspace',
  },
  {
    id: 's4',
    title: 'Edit an env file',
    event: 'PreToolUse',
    tool: 'edit_file',
    input: 'config/.env.production',
    channel: 'web',
    node: 'workspace',
  },
  {
    id: 's5',
    title: 'Finish a deploy',
    event: 'PostToolUse',
    tool: 'deploy',
    input: 'api 214 is live in production',
    channel: 'group-chat',
    node: 'workspace',
  },
  {
    id: 's6',
    title: 'Ask to page someone',
    event: 'UserPromptSubmit',
    tool: null,
    input: 'page the on-call for payments',
    channel: 'group-chat',
    node: 'cli',
  },
];

// ============= EVALUATION =============

/** "bash ~ /rm -rf/" becomes a tool name and a compiled expression. */
function parsePattern(value: string): {tool: string; test: RegExp} | null {
  const match = /^([\\w-]+)\\s*~\\s*\\/(.+)\\/$/.exec(value.trim());
  if (match == null) return null;
  try {
    return {tool: match[1], test: new RegExp(match[2], 'i')};
  } catch {
    return null;
  }
}

function matchedValue(condition: Condition, sample: Sample): string | undefined {
  return condition.values.find(value => {
    switch (condition.type) {
      case 'event':
        return value === sample.event;
      case 'tool_call':
        return value === sample.tool;
      case 'tool_pattern': {
        const pattern = parsePattern(value);
        return pattern != null && pattern.tool === sample.tool && pattern.test.test(sample.input);
      }
      case 'keyword':
        return sample.input.toLowerCase().includes(value.toLowerCase());
      case 'channel':
        return value === sample.channel;
      case 'node':
        return value === sample.node;
    }
  });
}

interface Verdict {
  isArmed: boolean;
  isFired: boolean;
  reason: string;
}

function evaluate(hook: Hook, sample: Sample): Verdict {
  if (!hook.isOn) return {isArmed: false, isFired: false, reason: 'The rule is off.'};
  const usable = hook.conditions.filter(condition => condition.values.length > 0);
  if (usable.length === 0)
    return {isArmed: false, isFired: false, reason: 'The rule has no conditions yet.'};
  const missing = usable.find(
    condition => condition.mode !== 'invokes' && matchedValue(condition, sample) == null,
  );
  if (missing != null)
    return {
      isArmed: false,
      isFired: false,
      reason: \`Not armed, because \${missing.type} did not match.\`,
    };
  const invoking = usable.filter(condition => condition.mode !== 'activates');
  const cause = invoking.find(condition => matchedValue(condition, sample) != null);
  if (invoking.length === 0)
    return {isArmed: true, isFired: true, reason: 'Armed, and nothing else is required.'};
  return cause == null
    ? {isArmed: true, isFired: false, reason: 'Armed, but nothing asked the script to run.'}
    : {isArmed: true, isFired: true, reason: \`Armed, then \${cause.type} ran the script.\`};
}

function configOf(hook: Hook): string {
  return JSON.stringify(
    {
      name: hook.id,
      enabled: hook.isOn,
      action: hook.action,
      timeout_seconds: Number(hook.timeout),
      run: './check.sh',
      triggers: hook.conditions.map(({type, mode, values}) => ({type, mode, values})),
    },
    null,
    2,
  );
}

// ============= STYLES =============

const PALETTE = {
  '--ar-brand': 'light-dark(#5B3FD0, #B3A1FF)',
  '--ar-rail': 'light-dark(rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.02))',
} as CSSProperties;

const COMPACT = '@media (max-width: 860px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  mark: {width: 28, height: 28, flexShrink: 0},
  titleBlock: {display: 'flex', flexDirection: 'column', minWidth: 0, marginInlineEnd: 'auto'},
  title: {fontSize: 16, lineHeight: '20px'},
  caption: {
    fontSize: 12,
    lineHeight: '16px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },

  // ---- rail ----
  railSearch: {padding: 'var(--spacing-3)'},
  hook: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    marginInline: 'var(--spacing-2)',
    padding: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  hookOn: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
  },
  hit: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 12,
      outlineWidth: 2,
      outlineStyle: 'solid',
      outlineColor: 'transparent',
    },
    ':focus-visible::after': {outlineColor: 'var(--color-accent)'},
  },
  hookText: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 12,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  hookEnd: {position: 'relative', zIndex: 1, paddingBlockStart: 1},
  print: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginBlockStart: 8,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  printDot: {width: 8, height: 8, borderRadius: 2.5},
  printAction: {marginInlineStart: 4},

  // ---- editor ----
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 820,
    marginInline: 'auto',
    paddingBlock: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  picker: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  grow: {flexGrow: 1, minWidth: 0},
  ruleName: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.01em', textWrap: 'balance'},
  sentence: {
    margin: 0,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '30px',
    color: 'var(--color-text-secondary)',
  },
  word: {
    display: 'inline',
    paddingBlock: 3,
    paddingInline: 7,
    borderWidth: 0,
    borderRadius: 7,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    cursor: 'pointer',
    boxDecorationBreak: 'clone',
    overflowWrap: 'anywhere',
    outline: {default: 'none', ':focus-visible': FOCUS},
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1px currentColor'},
  },
  verb: {fontWeight: 600, color: 'var(--color-text-primary)'},

  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  settings: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 148px 104px', [PHONE]: 'minmax(0, 1fr) 1fr'},
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
  },
  setting: {display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, alignItems: 'start'},
  settingWide: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  settingLabel: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  settingValue: {
    display: 'flex',
    alignItems: 'center',
    minHeight: 32,
    fontSize: 14,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
  sectionHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 12,
    color: 'var(--color-text-secondary)',
  },
  sectionTitle: {fontSize: 15, lineHeight: '22px'},

  condition: {
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  summary: {
    display: 'grid',
    gridTemplateColumns: {
      default: '136px minmax(0, 1fr) auto 16px',
      [PHONE]: 'minmax(0, 1fr) auto 16px',
    },
    columnGap: 'var(--spacing-3)',
    rowGap: 6,
    alignItems: 'center',
    width: '100%',
    minHeight: 48,
    paddingBlock: 8,
    paddingInline: 'var(--spacing-4)',
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  type: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    justifySelf: 'start',
    height: 24,
    paddingInline: 8,
    borderRadius: 7,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    whiteSpace: 'nowrap',
  },
  preview: {
    minWidth: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    gridRow: {default: 'auto', [PHONE]: 2},
  },
  previewEmpty: {fontFamily: 'var(--font-family-body)', color: 'var(--color-text-secondary)'},
  mode: {fontSize: 12, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  chevron: {
    display: 'inline-flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: 'var(--duration-fast)', [REDUCED]: '0s'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  detail: {
    display: 'grid',
    gridTemplateColumns: {default: '136px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-3)',
    alignItems: 'start',
    paddingBlockStart: 4,
    paddingBlockEnd: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
  },
  detailLabel: {
    paddingBlockStart: {default: 6, [PHONE]: 0},
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  detailBody: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)', minWidth: 0},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6},
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    maxWidth: '100%',
    paddingInlineStart: 9,
    paddingInlineEnd: 3,
    borderRadius: 8,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '28px',
    overflowWrap: 'anywhere',
  },
  chipRemove: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 22,
    height: 22,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  addValue: {display: 'flex', gap: 'var(--spacing-2)', alignItems: 'flex-start'},
  hint: {fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  modeLine: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-3)'},
  remove: {marginInlineStart: 'auto'},
  add: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-muted)',
  },
  addLabel: {
    width: {default: 142, [PHONE]: '100%'},
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  addChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: {default: 28, [COMPACT]: 36},
    paddingBlock: 0,
    paddingInline: 9,
    borderWidth: 0,
    borderRadius: 8,
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1px currentColor'},
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  scriptTabs: {
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },

  // ---- dry run ----
  dry: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)'},
  dryNote: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  samples: {marginInline: -8, display: 'flex', flexDirection: 'column', gap: 1},
  sample: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    minHeight: {default: 36, [COMPACT]: 44},
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  sampleOn: {
    backgroundColor: {
      default: 'var(--color-overlay-pressed)',
      ':hover': 'var(--color-overlay-pressed)',
    },
    fontWeight: 600,
  },
  verdict: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 20,
    paddingInline: 7,
    borderRadius: 'var(--radius-full)',
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  passed: {paddingInline: 7, fontWeight: 400, color: 'var(--color-text-secondary)'},
  payload: {
    margin: 0,
    padding: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 12.5,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  payloadMeta: {
    fontFamily: 'var(--font-family-body)',
    fontSize: 12,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  trace: {listStyle: 'none', margin: 0, padding: 0},
  traceRow: {
    display: 'grid',
    gridTemplateColumns: '18px 96px minmax(0, 1fr)',
    columnGap: 8,
    alignItems: 'baseline',
    paddingBlock: 5,
    fontSize: 12,
    lineHeight: '18px',
  },
  traceIcon: {display: 'inline-flex', transform: 'translateY(3px)'},
  traceType: {fontFamily: 'var(--font-family-code)'},
  traceValue: {
    fontFamily: 'var(--font-family-code)',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  traceMiss: {color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'},
  outcome: {
    display: 'flex',
    gap: 10,
    padding: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    fontSize: 13,
    lineHeight: '18px',
  },
  outcomeTitle: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  dryInline: {padding: 'var(--spacing-4)'},
});

// ============= PIECES =============

/** A hook: the line comes in, turns, and catches one point. */
function HookMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--ar-brand)" />
      <path
        d="M17 7v9.5a4.5 4.5 0 0 1-9 0V15"
        fill="none"
        stroke="var(--color-background-surface)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle cx="17" cy="7.5" r="2.5" fill="var(--color-background-surface)" />
      <path d="M5.6 16.4 8 13.2l2.4 3.2Z" fill="var(--color-background-surface)" />
    </svg>
  );
}

function VerdictPill({hook, verdict}: {hook: Hook; verdict: Verdict}) {
  const action = ACTIONS[hook.action];
  return verdict.isFired ? (
    <span {...stylex.props(s.verdict)} style={{color: action.ink, backgroundColor: action.soft}}>
      {action.past}
    </span>
  ) : (
    <span {...stylex.props(s.verdict, s.passed)}>Allowed</span>
  );
}

function Sentence({hook, onPick}: {hook: Hook; onPick: (id: string) => void}) {
  const usable = hook.conditions.filter(condition => condition.values.length > 0);
  const arming = usable
    .filter(condition => condition.mode !== 'invokes')
    .sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
  const invoking = usable.filter(condition => condition.mode === 'invokes');
  const words = (condition: Condition): ReactNode =>
    condition.values.map((value, i) => (
      <span key={value}>
        {i > 0 && ' or '}
        <button
          type="button"
          onClick={() => onPick(condition.id)}
          {...stylex.props(s.word)}
          style={{
            color: TYPES[condition.type].ink,
            backgroundColor: TYPES[condition.type].soft,
          }}>
          {value}
        </button>
      </span>
    ));
  if (usable.length === 0)
    return <p {...stylex.props(s.sentence)}>Add a condition to say when this rule applies.</p>;
  return (
    <p {...stylex.props(s.sentence)}>
      {arming.map((condition, i) => {
        const phrase = TYPES[condition.type].phrase;
        return (
          <span key={condition.id}>
            {i === 0
              ? condition.type === 'event'
                ? 'On '
                : \`When \${phrase} \`
              : \`\${i === 1 && arming[0].type === 'event' ? ', when ' : ' and '}\${phrase} \`}
            {words(condition)}
          </span>
        );
      })}
      {invoking.length > 0 && (arming.length > 0 ? ', if ' : 'If ')}
      {invoking.map((condition, i) => (
        <span key={condition.id}>
          {i > 0 && ', or '}
          {TYPES[condition.type].phrase} {words(condition)}
        </span>
      ))}
      , <span {...stylex.props(s.verb)}>{ACTIONS[hook.action].verb}</span>.
    </p>
  );
}

function ConditionRow({
  condition,
  isOpen,
  onToggle,
  onChange,
  onRemove,
}: {
  condition: Condition;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (change: Partial<Condition>) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const meta = TYPES[condition.type];
  const mode = MODES.find(item => item.value === condition.mode) ?? MODES[0];

  const commit = () => {
    // Patterns can contain commas, so only plain values split on them.
    const parts = (condition.type === 'tool_pattern' ? [draft] : draft.split(','))
      .map(part => part.trim())
      .filter(part => part !== '' && !condition.values.includes(part));
    if (parts.length === 0) return;
    if (condition.type === 'tool_pattern' && parsePattern(parts[0]) == null) {
      setError('Write it as tool ~ /expression/');
      return;
    }
    onChange({values: [...condition.values, ...parts]});
    setDraft('');
  };

  return (
    <div {...stylex.props(s.condition)}>
      <button type="button" aria-expanded={isOpen} onClick={onToggle} {...stylex.props(s.summary)}>
        <span {...stylex.props(s.type)} style={{color: meta.ink, backgroundColor: meta.soft}}>
          <meta.icon size={13} aria-hidden="true" />
          {meta.label}
        </span>
        <span {...stylex.props(s.preview, condition.values.length === 0 && s.previewEmpty)}>
          {isOpen
            ? ''
            : condition.values.length === 0
              ? 'No values yet, so it is ignored'
              : condition.values.join(', ')}
        </span>
        <span {...stylex.props(s.mode)}>{mode.label}</span>
        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
          <ChevronDownIcon size={16} aria-hidden="true" />
        </span>
      </button>
      {isOpen && (
        <div {...stylex.props(s.detail)}>
          <span {...stylex.props(s.detailLabel)}>Any of</span>
          <div {...stylex.props(s.detailBody)}>
            {condition.values.length > 0 && (
              <div {...stylex.props(s.chips)}>
                {condition.values.map(value => (
                  <span
                    key={value}
                    {...stylex.props(s.chip)}
                    style={{color: meta.ink, backgroundColor: meta.soft}}>
                    {value}
                    <button
                      type="button"
                      aria-label={\`Remove \${value}\`}
                      onClick={() =>
                        onChange({values: condition.values.filter(item => item !== value)})
                      }
                      {...stylex.props(s.chipRemove)}>
                      <XIcon size={13} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div {...stylex.props(s.addValue)}>
              <div {...stylex.props(s.grow)}>
                <TextInput
                  label={\`Add a value to \${meta.label}\`}
                  isLabelHidden
                  width="100%"
                  placeholder={meta.placeholder}
                  autoComplete="off"
                  value={draft}
                  onChange={text => {
                    setDraft(text);
                    setError(null);
                  }}
                  onEnter={commit}
                  status={error == null ? undefined : {type: 'error', message: error}}
                />
              </div>
              <Button label="Add" isDisabled={draft.trim() === ''} onClick={commit} />
            </div>
            <span {...stylex.props(s.hint)}>{meta.hint}</span>
          </div>
          <span {...stylex.props(s.detailLabel)}>This condition</span>
          <div {...stylex.props(s.detailBody)}>
            <div {...stylex.props(s.modeLine)}>
              <SegmentedControl
                label={\`What \${meta.label} does\`}
                value={condition.mode}
                onChange={value => onChange({mode: value as Mode})}>
                {MODES.map(item => (
                  <SegmentedControlItem key={item.value} value={item.value} label={item.label} />
                ))}
              </SegmentedControl>
              <span {...stylex.props(s.remove)}>
                <IconButton
                  label={\`Remove the \${meta.label} condition\`}
                  tooltip="Remove condition"
                  variant="ghost"
                  icon={<Icon icon={Trash2Icon} size="sm" />}
                  onClick={onRemove}
                />
              </span>
            </div>
            <span {...stylex.props(s.hint)}>{mode.hint}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function DryRun({
  hook,
  sampleId,
  onPick,
}: {
  hook: Hook;
  sampleId: string;
  onPick: (id: string) => void;
}) {
  const sample = SAMPLES.find(item => item.id === sampleId) ?? SAMPLES[0];
  const verdict = evaluate(hook, sample);
  const action = ACTIONS[hook.action];
  const Mark = verdict.isFired ? action.icon : CheckIcon;
  return (
    <div {...stylex.props(s.dry)}>
      <div>
        <Heading level={2} xstyle={s.sectionTitle}>
          Dry run
        </Heading>
        <p {...stylex.props(s.dryNote)}>What this rule would do to six recent events.</p>
      </div>
      <div role="group" aria-label="Sample events" {...stylex.props(s.samples)}>
        {SAMPLES.map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === sample.id}
            onClick={() => onPick(item.id)}
            {...stylex.props(s.sample, item.id === sample.id && s.sampleOn)}>
            {item.title}
            <VerdictPill hook={hook} verdict={evaluate(hook, item)} />
          </button>
        ))}
      </div>
      <div {...stylex.props(s.payload)}>
        {sample.input}
        <div {...stylex.props(s.payloadMeta)}>
          {sample.event}, {sample.tool ?? 'no tool'}, {sample.channel}, {sample.node}
        </div>
      </div>
      <ol aria-label="Conditions checked" {...stylex.props(s.trace)}>
        {hook.conditions
          .filter(condition => condition.values.length > 0)
          .map(condition => {
            const value = matchedValue(condition, sample);
            return (
              <li key={condition.id} {...stylex.props(s.traceRow)}>
                <span
                  {...stylex.props(s.traceIcon)}
                  style={{
                    color:
                      value == null ? 'var(--color-text-secondary)' : 'var(--color-text-success)',
                  }}>
                  {value == null ? (
                    <MinusIcon size={14} aria-label="No match" />
                  ) : (
                    <CheckIcon size={14} aria-label="Match" />
                  )}
                </span>
                <span
                  {...stylex.props(s.traceType)}
                  style={{
                    color:
                      value == null ? 'var(--color-text-secondary)' : TYPES[condition.type].ink,
                  }}>
                  {condition.type}
                </span>
                <span {...stylex.props(s.traceValue, value == null && s.traceMiss)}>
                  {value ?? 'no match'}
                </span>
              </li>
            );
          })}
      </ol>
      <div
        role="status"
        {...stylex.props(s.outcome)}
        style={
          verdict.isFired
            ? {color: action.ink, backgroundColor: action.soft}
            : {
                color: 'var(--color-text-secondary)',
                backgroundColor: 'var(--color-background-muted)',
              }
        }>
        <Mark size={18} aria-hidden="true" style={{flexShrink: 0, marginTop: 1}} />
        <span>
          <span {...stylex.props(s.outcomeTitle)}>{verdict.isFired ? action.past : 'Allowed'}</span>
          {verdict.reason}
        </span>
      </div>
    </div>
  );
}

// ============= PAGE =============

const TIMEOUTS = ['5', '10', '30', '60'].map(value => ({value, label: \`\${value} seconds\`}));

export default function AutomationRuleBuilder() {
  const isDocked = useMediaQuery('(min-width: 1240px)', true);
  const isCompact = useMediaQuery('(max-width: 860px)');

  const [published, setPublished] = useState(INITIAL_HOOKS);
  const [hooks, setHooks] = useState(INITIAL_HOOKS);
  const [pickedId, setPickedId] = useState(INITIAL_HOOKS[0].id);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('d4');
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [file, setFile] = useState('check.sh');

  const hook = hooks.find(item => item.id === pickedId) ?? hooks[0];
  const saved = published.find(item => item.id === hook.id);
  const isDirty = JSON.stringify(saved) !== JSON.stringify(hook);
  const wanted = query.trim().toLowerCase();
  const listed = hooks.filter(item =>
    \`\${item.name} \${item.description} \${item.conditions.map(c => \`\${c.type} \${c.values.join(' ')}\`).join(' ')}\`
      .toLowerCase()
      .includes(wanted),
  );

  const patch = (id: string, change: Partial<Hook>) =>
    setHooks(current => current.map(item => (item.id === id ? {...item, ...change} : item)));
  // The switch is an operational control, so it applies right away.
  const toggle = (id: string, isOn: boolean) => {
    patch(id, {isOn});
    setPublished(current => current.map(item => (item.id === id ? {...item, isOn} : item)));
  };
  const pick = (id: string) => {
    setPickedId(id);
    setOpenId(null);
  };
  const publish = () => {
    const next = {...hook, version: hook.version + 1, published: 'just now'};
    patch(hook.id, next);
    setPublished(current => current.map(item => (item.id === hook.id ? next : item)));
  };
  const addCondition = (type: ConditionType) => {
    const used = hook.conditions.map(item => Number(item.id.split('-')[1] ?? 0));
    const id = \`new-\${Math.max(0, ...used) + 1}\`;
    patch(hook.id, {conditions: [...hook.conditions, cond(id, type, 'invokes')]});
    setOpenId(id);
  };

  const dryRun = <DryRun hook={hook} sampleId={sampleId} onPick={setSampleId} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <HookMark />
              <div {...stylex.props(s.titleBlock)}>
                <Heading level={1} xstyle={s.title}>
                  Hooks
                </Heading>
                <span {...stylex.props(s.caption)}>
                  {hooks.filter(item => item.isOn).length} of {hooks.length} on
                </span>
              </div>
              {isDirty ? (
                <>
                  <Button
                    label="Discard"
                    variant="ghost"
                    onClick={() => {
                      if (saved != null) patch(hook.id, saved);
                      setOpenId(null);
                    }}
                  />
                  <Button
                    label={\`Publish v\${hook.version + 1}\`}
                    variant="primary"
                    onClick={publish}
                  />
                </>
              ) : (
                <span role="status" {...stylex.props(s.caption)}>
                  v{hook.version}, published {hook.published}
                </span>
              )}
            </div>
          </LayoutHeader>
        }
        start={
          isCompact ? undefined : (
            <LayoutPanel
              hasDivider
              width={288}
              padding={0}
              role="navigation"
              label="Hooks"
              style={{backgroundColor: 'var(--ar-rail)'}}>
              <div {...stylex.props(s.railSearch)}>
                <TextInput
                  label="Search hooks"
                  isLabelHidden
                  hasClear
                  width="100%"
                  startIcon={SearchIcon}
                  placeholder="Search hooks"
                  value={query}
                  onChange={setQuery}
                />
              </div>
              {listed.map(item => (
                <div key={item.id} {...stylex.props(s.hook, item.id === hook.id && s.hookOn)}>
                  <div>
                    <button
                      type="button"
                      aria-current={item.id === hook.id}
                      onClick={() => pick(item.id)}
                      {...stylex.props(s.hit)}>
                      {item.name}
                    </button>
                    <p {...stylex.props(s.hookText)}>{item.description}</p>
                    <div {...stylex.props(s.print)}>
                      {item.conditions.map(condition => (
                        <span
                          key={condition.id}
                          title={condition.type}
                          {...stylex.props(s.printDot)}
                          style={{backgroundColor: TYPES[condition.type].dot}}
                        />
                      ))}
                      <span {...stylex.props(s.printAction)}>
                        {item.action === 'block'
                          ? 'Blocks'
                          : item.action === 'warn'
                            ? 'Warns'
                            : 'Notifies'}
                      </span>
                    </div>
                  </div>
                  <div {...stylex.props(s.hookEnd)}>
                    <Switch
                      label={\`\${item.name} on\`}
                      isLabelHidden
                      size="sm"
                      value={item.isOn}
                      onChange={isOn => toggle(item.id, isOn)}
                    />
                  </div>
                </div>
              ))}
              {listed.length === 0 && (
                <EmptyState
                  isCompact
                  title="No hooks match"
                  description="Search by name, tool, or keyword."
                />
              )}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.column)}>
              {isCompact && (
                <div {...stylex.props(s.picker)}>
                  <div {...stylex.props(s.grow)}>
                    <Selector
                      label="Hook"
                      isLabelHidden
                      width="100%"
                      options={hooks.map(item => ({value: item.id, label: item.name}))}
                      value={hook.id}
                      onChange={pick}
                    />
                  </div>
                  <Switch
                    label={\`\${hook.name} on\`}
                    isLabelHidden
                    value={hook.isOn}
                    onChange={isOn => toggle(hook.id, isOn)}
                  />
                </div>
              )}
              <div>
                <Heading level={2} xstyle={s.ruleName}>
                  {hook.name}
                </Heading>
                <Sentence hook={hook} onPick={setOpenId} />
              </div>

              <div {...stylex.props(s.panel, s.settings)}>
                <div {...stylex.props(s.setting, s.settingWide)}>
                  <span {...stylex.props(s.settingLabel)}>When it fires</span>
                  <SegmentedControl
                    label="When it fires"
                    value={hook.action}
                    onChange={value => patch(hook.id, {action: value as Action})}>
                    <SegmentedControlItem
                      value="block"
                      label="Block"
                      icon={<Icon icon={OctagonXIcon} size="sm" />}
                    />
                    <SegmentedControlItem
                      value="warn"
                      label="Warn"
                      icon={<Icon icon={TriangleAlertIcon} size="sm" />}
                    />
                    <SegmentedControlItem
                      value="notify"
                      label="Notify"
                      icon={<Icon icon={BellIcon} size="sm" />}
                    />
                  </SegmentedControl>
                </div>
                <div {...stylex.props(s.setting)}>
                  <span {...stylex.props(s.settingLabel)}>Give up after</span>
                  <Selector
                    label="Give up after"
                    isLabelHidden
                    width="100%"
                    options={TIMEOUTS}
                    value={hook.timeout}
                    onChange={timeout => patch(hook.id, {timeout})}
                  />
                </div>
                <div {...stylex.props(s.setting)}>
                  <span {...stylex.props(s.settingLabel)}>Status</span>
                  <span {...stylex.props(s.settingValue)}>
                    {!hook.isOn ? 'Off' : isDirty ? 'On, with edits' : 'On'}
                  </span>
                </div>
              </div>

              <section aria-label="Conditions">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={3} xstyle={s.sectionTitle}>
                    Conditions
                  </Heading>
                  <span>{hook.conditions.length}</span>
                </div>
                <div {...stylex.props(s.panel)}>
                  {hook.conditions.map(condition => (
                    <ConditionRow
                      key={condition.id}
                      condition={condition}
                      isOpen={openId === condition.id}
                      onToggle={() => setOpenId(openId === condition.id ? null : condition.id)}
                      onChange={change =>
                        patch(hook.id, {
                          conditions: hook.conditions.map(item =>
                            item.id === condition.id ? {...item, ...change} : item,
                          ),
                        })
                      }
                      onRemove={() =>
                        patch(hook.id, {
                          conditions: hook.conditions.filter(item => item.id !== condition.id),
                        })
                      }
                    />
                  ))}
                  <div
                    {...stylex.props(s.add)}
                    style={hook.conditions.length === 0 ? {borderTopWidth: 0} : undefined}>
                    <span {...stylex.props(s.addLabel)}>Add a condition</span>
                    {TYPE_ORDER.map(type => {
                      const meta = TYPES[type];
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-label={\`Add a \${type} condition\`}
                          onClick={() => addCondition(type)}
                          {...stylex.props(s.addChip)}
                          style={{color: meta.ink, backgroundColor: meta.soft}}>
                          <PlusIcon size={12} aria-hidden="true" />
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {!isDocked && (
                <section aria-label="Dry run" {...stylex.props(s.panel, s.dryInline)}>
                  {dryRun}
                </section>
              )}

              <section aria-label="Script">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={3} xstyle={s.sectionTitle}>
                    Script
                  </Heading>
                </div>
                <div {...stylex.props(s.panel)}>
                  <div {...stylex.props(s.scriptTabs)}>
                    <TabList aria-label="Files" value={file} onChange={setFile}>
                      <Tab
                        value="check.sh"
                        label="check.sh"
                        icon={<Icon icon={SquareTerminalIcon} size="sm" />}
                      />
                      <Tab
                        value="config.json"
                        label="config.json"
                        icon={<Icon icon={FileJsonIcon} size="sm" />}
                      />
                    </TabList>
                  </div>
                  <CodeBlock
                    container="section"
                    code={file === 'check.sh' ? hook.script : configOf(hook)}
                    language={file === 'check.sh' ? 'bash' : 'json'}
                    hasLineNumbers
                    size="sm"
                    maxHeight={360}
                    width="100%"
                  />
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel
              hasDivider
              width={340}
              padding={5}
              role="complementary"
              label="Dry run"
              style={{backgroundColor: 'var(--color-background-surface)'}}>
              {dryRun}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};