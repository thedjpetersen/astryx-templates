// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Code - Terminal — a short shell session that stays dark on any page. Copy
 * takes only the commands, never the prompt or the output, and the tabs switch
 * every command to the reader's package manager.
 *
 * The root sets `color-scheme: dark`, so Astryx tokens and components inside
 * it use their dark values whatever the page around it does. Pass `steps` for
 * your own session; `{run}` stands for the package manager's runner.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, CopyIcon} from 'lucide-react';

export interface TerminalStep {
  command: string;
  output?: string[];
}

const RUNNERS = [
  {id: 'pnpm', run: 'pnpm'},
  {id: 'npm', run: 'npx'},
  {id: 'yarn', run: 'yarn'},
  {id: 'bun', run: 'bunx'},
];

const STEPS: TerminalStep[] = [
  {
    command: '{run} astryx init --features agents',
    output: ['✓ Agent docs written to .claude/CLAUDE.md'],
  },
  {command: '{run} astryx component CodeBlock --dense'},
];

const SCREEN = {
  colorScheme: 'dark',
  '--term-screen': '#0E1318',
  '--term-bar': '#171D24',
  '--term-line': '#2A323B',
  '--term-text': '#E4E9EF',
  '--term-quiet': '#97A3B0',
  '--term-prompt': '#7FD6A0',
  '--term-flag': '#8FBFFF',
} as CSSProperties;

const s = stylex.create({
  root: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--term-line)',
    backgroundColor: 'var(--term-screen)',
    color: 'var(--term-text)',
    overflow: 'hidden',
  },
  bar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingInline: '8px 6px',
    backgroundColor: 'var(--term-bar)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--term-line)',
  },
  tabs: {display: 'flex', height: '100%'},
  tab: {
    position: 'relative',
    height: '100%',
    paddingInline: 10,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'var(--term-quiet)', ':hover': 'var(--term-text)'},
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
    borderRadius: 8,
  },
  tabOn: {
    color: 'var(--term-text)',
    fontWeight: 600,
    '::after': {
      content: '""',
      position: 'absolute',
      insetInline: 10,
      bottom: -1,
      height: 2,
      backgroundColor: 'var(--term-prompt)',
    },
  },
  session: {
    margin: 0,
    padding: 'var(--spacing-4)',
    overflowX: 'auto',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
    fontVariantLigatures: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  line: {display: 'block', whiteSpace: 'pre'},
  gap: {marginBlockStart: 'var(--spacing-2)'},
  prompt: {color: 'var(--term-prompt)', userSelect: 'none'},
  flag: {color: 'var(--term-flag)'},
  output: {color: 'var(--term-quiet)', userSelect: 'none'},
});

function Command({text}: {text: string}) {
  return text.split(' ').map((word, i) => (
    <span key={`${word}-${i}`} {...stylex.props(word.startsWith('--') && s.flag)}>
      {i === 0 ? word : ` ${word}`}
    </span>
  ));
}

export default function CodeBlockTerminal({steps = STEPS}: {steps?: TerminalStep[]}) {
  const [runnerId, setRunnerId] = useState('pnpm');
  const [isCopied, setIsCopied] = useState(false);
  const run = RUNNERS.find(runner => runner.id === runnerId)?.run ?? 'pnpm';
  const commands = steps.map(step => step.command.replace('{run}', run));

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => {
    navigator.clipboard?.writeText(commands.join('\n')).then(
      () => setIsCopied(true),
      () => setIsCopied(false),
    );
  };

  return (
    <div style={SCREEN} {...stylex.props(s.root)}>
      <div {...stylex.props(s.bar)}>
        <div role="group" aria-label="Package manager" {...stylex.props(s.tabs)}>
          {RUNNERS.map(runner => (
            <button
              key={runner.id}
              type="button"
              aria-pressed={runner.id === runnerId}
              onClick={() => {
                setRunnerId(runner.id);
                setIsCopied(false);
              }}
              {...stylex.props(s.tab, runner.id === runnerId && s.tabOn)}>
              {runner.id}
            </button>
          ))}
        </div>
        <IconButton
          variant="ghost"
          size="sm"
          label={isCopied ? 'Copied' : 'Copy commands'}
          tooltip={isCopied ? 'Copied' : 'Copy commands'}
          icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
          onClick={copy}
        />
      </div>
      <pre tabIndex={0} aria-label="Terminal session" {...stylex.props(s.session)}>
        {steps.map((step, i) => (
          <span key={step.command} {...stylex.props(s.line, i > 0 && s.gap)}>
            <span aria-hidden="true" {...stylex.props(s.prompt)}>$ </span>
            <Command text={commands[i]} />
            {step.output?.map(line => (
              <span key={line} {...stylex.props(s.line, s.output)}>{line}</span>
            ))}
          </span>
        ))}
      </pre>
    </div>
  );
}
