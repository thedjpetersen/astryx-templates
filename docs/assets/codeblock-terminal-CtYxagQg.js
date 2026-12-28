var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Code - Terminal: a short shell session that stays dark on any page.
 *
 * Pick a package manager and every command is rewritten for it. Click one
 * command to copy just that line, or copy them all. Neither ever includes the
 * prompt or the output. Replay types the session out again.
 *
 * The card sets \`color-scheme: dark\`, so Astryx tokens inside it resolve to
 * their dark values whatever the page around it does. Pass \`steps\` for your
 * own session: \`{add}\` is the install verb, \`{run}\` runs a package's command.
 *
 * Responsive contract: fills its column up to 680px. Long commands wrap under
 * themselves, never under the prompt, and nothing scrolls sideways.
 *
 * Fixture policy: fixed session, no clock and no network.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, CopyIcon, RotateCcwIcon} from 'lucide-react';

// ============= SESSION =============

export interface TerminalStep {
  command: string;
  output: string[];
}

const MANAGERS = [
  {id: 'pnpm', add: 'pnpm add', run: 'pnpm exec', ink: '#F9AD00'},
  {id: 'npm', add: 'npm install', run: 'npx', ink: '#E5534B'},
  {id: 'yarn', add: 'yarn add', run: 'yarn', ink: '#4FA9D6'},
  {id: 'bun', add: 'bun add', run: 'bunx', ink: '#F3E3C8'},
] as const;

type Manager = (typeof MANAGERS)[number];

const STEPS: TerminalStep[] = [
  {command: '{add} @astryxdesign/core @stylexjs/stylex', output: ['added 2 packages in 1.4s']},
  {
    command: '{run} astryx init --features agents',
    output: ['✓ Theme written to src/theme.css', '✓ Agent docs written to .claude/CLAUDE.md'],
  },
  {
    command: '{run} astryx template election-returns-desk --out src/pages',
    output: [
      '✓ src/pages/election-returns-desk.tsx',
      '  Uses Button, Layout, SegmentedControl and Slider',
    ],
  },
];

function wordsFor(command: string, manager: Manager): string {
  return command.replace('{add}', manager.add).replace('{run}', manager.run);
}

// ============= HIGHLIGHTING =============

type Ink = 'tool' | 'verb' | 'package' | 'flag' | 'value';

/** Enough shell grammar for an install guide: tool, verb, packages, flags and their values. */
function inkFor(word: string, index: number, words: string[]): Ink {
  if (index === 0) return 'tool';
  if (word.startsWith('-')) return 'flag';
  if (words[index - 1].startsWith('-')) return 'value';
  if (word.startsWith('@')) return 'package';
  if (word === 'astryx') return 'tool';
  if (index === 1 || words[index - 1] === 'astryx') return 'verb';
  return 'value';
}

// ============= STYLES =============

const DARK = {
  colorScheme: 'dark',
  '--term-ground': '#0F1218',
  '--term-edge': '#262C37',
  '--term-text': '#E4E8EF',
  '--term-faint': '#8C96A8',
  '--term-hover': '#191E28',
  '--term-prompt': '#5FD3A2',
  '--term-verb': '#8AB8FF',
  '--term-package': '#F2C27B',
  '--term-flag': '#C9A6FF',
} as CSSProperties;

const INKS: Record<Ink, string> = {
  tool: 'var(--term-text)',
  verb: 'var(--term-verb)',
  package: 'var(--term-package)',
  flag: 'var(--term-flag)',
  value: 'var(--term-package)',
};

const PHONE = '@media (max-width: 519px)';

const blink = stylex.keyframes({'0%, 55%': {opacity: 1}, '56%, 100%': {opacity: 0}});

const s = stylex.create({
  root: {
    display: 'grid',
    alignItems: 'center',
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    padding: {default: 32, [PHONE]: 16},
    backgroundColor: 'var(--color-background-body)',
  },
  card: {
    width: '100%',
    maxWidth: 680,
    marginInline: 'auto',
    boxSizing: 'border-box',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--term-edge)',
    borderRadius: 14,
    backgroundColor: 'var(--term-ground)',
    color: 'var(--term-text)',
    boxShadow: '0 1px 2px rgba(10, 14, 22, 0.2), 0 18px 48px -12px rgba(10, 14, 22, 0.35)',
    overflow: 'hidden',
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 8,
    paddingInlineStart: {default: 12, [PHONE]: 8},
    paddingInlineEnd: 8,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--term-edge)',
  },
  tabs: {display: 'flex', gap: 2, marginInlineEnd: 'auto', minWidth: 0},
  tab: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    height: 32,
    paddingInline: {default: 11, [PHONE]: 9},
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--term-hover)'},
    color: {default: 'var(--term-faint)', ':hover': 'var(--term-text)'},
    fontFamily: 'var(--font-family-code)',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--term-verb)'},
    outlineOffset: -2,
  },
  tabOn: {backgroundColor: '#222936', color: 'var(--term-text)'},
  mark: {width: 9, height: 9, borderRadius: 2.5, flexShrink: 0},
  markInk: (ink: string) => ({backgroundColor: ink}),
  markOff: {opacity: 0.45},

  body: {
    margin: 0,
    padding: {default: 12, [PHONE]: 8},
    paddingBlockEnd: {default: 18, [PHONE]: 14},
    listStyle: 'none',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 14, [PHONE]: 13},
    lineHeight: '24px',
    cursor: 'default',
  },
  step: {marginBlockStart: {default: 6, ':first-child': 0}},
  command: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) 18px',
    columnGap: 8,
    width: '100%',
    boxSizing: 'border-box',
    margin: 0,
    paddingBlock: 5,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--term-hover)',
      ':focus-visible': 'var(--term-hover)',
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    cursor: 'copy',
    outline: {default: 'none', ':focus-visible': '2px solid var(--term-verb)'},
    outlineOffset: -2,
    '--term-copy': {default: '0', ':hover': '1', ':focus-visible': '1'},
  },
  prompt: {color: 'var(--term-prompt)', userSelect: 'none'},
  words: {overflowWrap: 'anywhere'},
  word: (ink: string) => ({color: ink}),
  copyHint: {
    display: 'flex',
    alignItems: 'center',
    height: 24,
    color: 'var(--term-faint)',
    opacity: 'var(--term-copy)',
  },
  copyDone: {color: 'var(--term-prompt)', opacity: 1},
  caret: {
    display: 'inline-block',
    width: 8,
    height: 17,
    marginInlineStart: 1,
    verticalAlign: '-3px',
    borderRadius: 1,
    backgroundColor: 'var(--term-text)',
    animationName: blink,
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'step-end',
  },
  output: {
    display: 'block',
    paddingInlineStart: 32,
    paddingInlineEnd: 10,
    color: 'var(--term-faint)',
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  tick: {color: 'var(--term-prompt)'},
  outputHung: {paddingInlineStart: 'calc(32px + 2ch)', textIndent: '-2ch'},
  rest: {
    display: 'grid',
    gridTemplateColumns: '14px auto',
    columnGap: 8,
    justifyContent: 'start',
    alignItems: 'center',
    paddingInline: 10,
    paddingBlockStart: 5,
    color: 'var(--term-prompt)',
  },
  spoken: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

// ============= BLOCK =============

const ALL = Number.MAX_SAFE_INTEGER;

export default function CodeBlockTerminal({steps = STEPS}: {steps?: TerminalStep[]}) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)', false);
  const [managerId, setManagerId] = useState<Manager['id']>('pnpm');
  const [copied, setCopied] = useState<number | 'all' | null>(null);
  /** Characters typed so far in the replay. A finished command costs a pause for its output. */
  const [typed, setTyped] = useState(ALL);
  const tabs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const manager = MANAGERS.find(one => one.id === managerId)!;
  const commands = steps.map(step => wordsFor(step.command, manager));
  const PAUSE = 14;
  const length = commands.reduce((sum, command) => sum + command.length + PAUSE, 0);
  const isTyping = typed < length;

  useEffect(() => {
    if (!isTyping) return;
    const timer = setInterval(() => setTyped(count => count + 1), 24);
    return () => clearInterval(timer);
  }, [isTyping]);

  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = (what: number | 'all') => {
    void navigator.clipboard
      ?.writeText(what === 'all' ? commands.join('\\n') : commands[what])
      .catch(() => undefined);
    setCopied(what);
  };

  const pick = (id: Manager['id']) => {
    setManagerId(id);
    setTyped(ALL);
    setCopied(null);
  };

  const onTabKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const at = MANAGERS.findIndex(one => one.id === managerId);
    const next = MANAGERS[(at + step + MANAGERS.length) % MANAGERS.length];
    pick(next.id);
    tabs.current.get(next.id)?.focus();
  };

  let before = 0;

  return (
    <div {...stylex.props(s.root)}>
      <section aria-label="Terminal" {...stylex.props(s.card)} style={DARK}>
        <div {...stylex.props(s.bar)}>
          <div
            role="tablist"
            aria-label="Package manager"
            onKeyDown={onTabKey}
            {...stylex.props(s.tabs)}>
            {MANAGERS.map(one => {
              const isOn = one.id === managerId;
              return (
                <button
                  key={one.id}
                  ref={element => {
                    if (element) tabs.current.set(one.id, element);
                  }}
                  type="button"
                  role="tab"
                  id={\`terminal-tab-\${one.id}\`}
                  aria-selected={isOn}
                  aria-controls="terminal-session"
                  tabIndex={isOn ? 0 : -1}
                  onClick={() => pick(one.id)}
                  {...stylex.props(s.tab, isOn && s.tabOn)}>
                  <span {...stylex.props(s.mark, s.markInk(one.ink), !isOn && s.markOff)} />
                  {one.id}
                </button>
              );
            })}
          </div>
          {!isStill && (
            <IconButton
              label="Replay"
              tooltip="Replay"
              variant="ghost"
              isDisabled={isTyping}
              icon={<Icon icon={RotateCcwIcon} size="sm" />}
              onClick={() => setTyped(0)}
            />
          )}
          <IconButton
            label="Copy all commands"
            tooltip={copied === 'all' ? 'Copied' : 'Copy all commands'}
            variant="ghost"
            icon={<Icon icon={copied === 'all' ? CheckIcon : CopyIcon} size="sm" />}
            onClick={() => copy('all')}
          />
        </div>

        <ol
          id="terminal-session"
          role="tabpanel"
          aria-labelledby={\`terminal-tab-\${managerId}\`}
          {...stylex.props(s.body)}>
          {steps.map((step, i) => {
            const command = commands[i];
            const start = before;
            before += command.length + PAUSE;
            if (typed < start) return null;
            const count = Math.min(command.length, typed - start);
            const isRunning = typed < start + command.length + PAUSE;
            const isDone = typed >= start + command.length + PAUSE - 4;
            const words = command.split(' ');
            let at = 0;
            return (
              <li key={i} {...stylex.props(s.step)}>
                <button
                  type="button"
                  aria-label={\`Copy \${command}\`}
                  onClick={() => copy(i)}
                  {...stylex.props(s.command)}>
                  <span aria-hidden="true" {...stylex.props(s.prompt)}>
                    $
                  </span>
                  <span {...stylex.props(s.words)}>
                    {words.map((word, j) => {
                      const from = at;
                      at += word.length + 1;
                      return (
                        <span key={j} {...stylex.props(s.word(INKS[inkFor(word, j, words)]))}>
                          {\`\${word}\${j < words.length - 1 ? ' ' : ''}\`.slice(
                            0,
                            Math.max(0, count - from),
                          )}
                        </span>
                      );
                    })}
                    {isTyping && isRunning && (
                      <span aria-hidden="true" {...stylex.props(s.caret)} />
                    )}
                  </span>
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.copyHint, copied === i && s.copyDone)}>
                    <Icon icon={copied === i ? CheckIcon : CopyIcon} size="sm" color="inherit" />
                  </span>
                </button>
                {isDone &&
                  step.output.map(line => (
                    <span
                      key={line}
                      {...stylex.props(
                        s.output,
                        (line.startsWith('✓') || line.startsWith('  ')) && s.outputHung,
                      )}>
                      {line.startsWith('✓') && <span {...stylex.props(s.tick)}>✓</span>}
                      {line.startsWith('✓') ? line.slice(1) : line}
                    </span>
                  ))}
              </li>
            );
          })}
          {!isTyping && (
            <li aria-hidden="true" {...stylex.props(s.rest)}>
              <span>$</span>
              <span {...stylex.props(s.caret)} />
            </li>
          )}
        </ol>
        <span role="status" {...stylex.props(s.spoken)}>
          {copied === null ? '' : 'Copied'}
        </span>
      </section>
    </div>
  );
}
`;export{e as default};