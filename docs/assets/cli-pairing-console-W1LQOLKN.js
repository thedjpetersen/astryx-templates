var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * CLI Pairing Console: both ends of pairing a terminal with an account.
 *
 * Frame: LayoutHeader (mark, title, state switch) | split screen: the
 * terminal's own output (fills the width that is left) | the browser's
 * authorization panel (LayoutPanel end, 480px).
 *
 * One state drives both halves. Authorizing in the browser moves the terminal
 * from waiting to connected, prints its first commands, and wakes the mascot.
 * Letting the countdown run out, or declining, disconnects it. The header
 * switch jumps straight to any of the four states.
 *
 * Responsive contract:
 * - >=1000px: terminal and authorization panel side by side, both full height.
 * - <1000px: one scrolling column with the authorization panel first, because
 *   that is where the person has to act.
 * - <=560px: the state switch takes its own header row, and the mascot sits
 *   above its caption.
 *
 * Container policy: no cards. Two full-height surfaces share one edge.
 *
 * Color policy: the terminal reproduces stdout, so it stays dark in both
 * schemes and uses its own literal palette. Everything else uses tokens.
 *
 * Fixture policy: invented codes and host names. Timers only advance the demo;
 * no real clocks, randomness, or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {
  CheckIcon,
  FolderOpenIcon,
  LaptopIcon,
  MapPinIcon,
  RotateCcwIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Phase = 'waiting' | 'pairing' | 'paired' | 'failed';
type Failure = 'expired' | 'declined' | 'revoked';

const HOST = 'MacBook-Pro.local';
const FOLDER = '~/code/acme';
const CODES = ['KXTR-92FD', 'MPWH-47QZ', 'TVBC-63RN'];
const LIFETIME = 600;
const FIRST_LEFT = 581;
/** 3:42:07 PM, in seconds since noon. */
const FIRST_BEAT = 3 * 3600 + 42 * 60 + 7;

interface CommandLine {
  seq: number;
  text: string;
  result: string;
  isFailed?: boolean;
}

const COMMANDS: CommandLine[] = [
  {seq: 45, text: 'cat package.json', result: 'exit 0'},
  {seq: 46, text: 'npm test', result: 'exit 0'},
  {seq: 47, text: 'git status --short', result: 'exit 0'},
  {seq: 48, text: 'curl localhost:3000/health', result: 'timed out after 30s', isFailed: true},
  {seq: 49, text: 'npm run dev', result: 'exit 0'},
];

const FAILURES: Record<Failure, {title: string; detail: string; terminal: string}> = {
  expired: {
    title: 'This code has expired',
    detail: 'Codes work for 10 minutes. Get a new one and the terminal will show it too.',
    terminal: 'The code expired before anyone approved it.',
  },
  declined: {
    title: 'You declined this device',
    detail: 'Nothing was shared with it. If that was a mistake, get a new code.',
    terminal: 'Declined in the browser. Nothing was shared.',
  },
  revoked: {
    title: 'Access was removed',
    detail: 'The terminal stopped right away. To use it again, pair it with a new code.',
    terminal: 'Access was removed from the browser.',
  },
};

// ============= STYLES =============

const PALETTE = {
  '--cp-brand': 'light-dark(#0B7FA8, #67D3F2)',
  '--cp-brand-soft': 'light-dark(#DDF1F8, #163540)',
  '--cp-brand-ink': 'light-dark(#075A78, #A6E6F8)',
  '--cp-live': 'light-dark(#168A48, #4CC47F)',
  '--cp-fail': 'light-dark(#D91E3C, #FF5A70)',
} as CSSProperties;

/** Scheme-locked on purpose: this is a picture of someone's terminal. */
const TERM = {
  waiting: '#5FD0F0',
  pairing: '#F2B84B',
  paired: '#5BD68C',
  failed: '#FF7A86',
} satisfies Record<Phase, string>;

const STACKED = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const hover = stylex.keyframes({
  '0%': {transform: 'translateY(0)'},
  '50%': {transform: 'translateY(-6px)'},
  '100%': {transform: 'translateY(0)'},
});
const flap = stylex.keyframes({
  '0%': {transform: 'scaleX(1)'},
  '50%': {transform: 'scaleX(0.72)'},
  '100%': {transform: 'scaleX(1)'},
});
const blink = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0},
  '100%': {opacity: 1},
});
const print = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});
const cell = stylex.keyframes({
  '0%': {transform: 'translateY(0)'},
  '30%': {transform: 'translateY(-4px)'},
  '60%': {transform: 'translateY(0)'},
});
const draw = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 16, lineHeight: '20px', marginInlineEnd: 'auto'},
  states: {flexBasis: {default: 'auto', [PHONE]: '100%'}},

  // ---- terminal ----
  terminal: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: {default: '100%', [STACKED]: 560},
    colorScheme: 'dark',
    backgroundColor: '#0C1518',
    color: '#D5DEE0',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 14, [PHONE]: 13},
    lineHeight: {default: '24px', [PHONE]: '21px'},
    fontVariantNumeric: 'tabular-nums',
  },
  screen: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 760,
    boxSizing: 'border-box',
    paddingBlock: {default: 40, [PHONE]: 24},
    paddingInline: {default: 48, [PHONE]: 20},
  },
  hello: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'center', [PHONE]: 'flex-start'},
    columnGap: 36,
    rowGap: 16,
    marginBlockEnd: 32,
  },
  mascot: {
    display: 'block',
    flexShrink: 0,
    width: {default: 220, [PHONE]: 140},
    height: 'auto',
    overflow: 'visible',
    animationName: {default: hover, [REDUCED]: 'none'},
    animationDuration: '3.2s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  mascotDown: {animationName: 'none', opacity: 0.75},
  wing: {
    transformBox: 'fill-box',
    animationName: {default: flap, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationTimingFunction: 'steps(3, end)',
    animationIterationCount: 'infinite',
  },
  wingLeft: {transformOrigin: 'right center'},
  wingRight: {transformOrigin: 'left center'},
  wingFast: {animationDuration: '0.32s'},
  wingStill: {animationName: 'none'},
  helloName: {fontSize: 18, lineHeight: '26px', fontWeight: 600, color: '#FFFFFF'},
  dim: {color: '#8A9A9E'},
  says: {marginBlockStart: 4},
  line: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    overflowWrap: 'anywhere',
  },
  printed: {
    animationName: {default: print, [REDUCED]: 'none'},
    animationDuration: '0.12s',
  },
  commandLine: {
    display: 'grid',
    gridTemplateColumns: {
      default: '48px minmax(0, 1fr) auto',
      [PHONE]: '36px minmax(0, 1fr)',
    },
    columnGap: 8,
    overflowWrap: 'anywhere',
  },
  commandResult: {gridColumn: {default: 'auto', [PHONE]: 2}},
  codeBox: {
    display: 'inline-block',
    marginBlock: 14,
    marginInlineStart: 28,
    paddingBlock: 10,
    paddingInline: 22,
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: 4,
    fontSize: {default: 32, [PHONE]: 22},
    lineHeight: {default: '42px', [PHONE]: '34px'},
    fontWeight: 600,
    letterSpacing: '0.12em',
  },
  struck: {textDecoration: 'line-through', opacity: 0.6},
  gap: {height: 14},
  caret: {
    display: 'block',
    marginBlockStart: 6,
    width: 9,
    height: 17,
    marginInlineStart: 28,
    backgroundColor: '#D5DEE0',
    animationName: {default: blink, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationTimingFunction: 'steps(1, end)',
    animationIterationCount: 'infinite',
  },
  statusLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 20,
    minHeight: 40,
    boxSizing: 'border-box',
    paddingBlock: 6,
    paddingInline: {default: 48, [PHONE]: 20},
    backgroundColor: '#142126',
    color: '#A9B8BC',
    fontSize: 13,
    lineHeight: '22px',
    position: {default: 'sticky', [STACKED]: 'static'},
    insetBlockEnd: 0,
  },
  statusName: {display: 'inline-flex', alignItems: 'center', gap: 9, fontWeight: 600},
  statusDot: {width: 9, height: 9, borderRadius: '50%'},
  statusBusy: {
    animationName: {default: blink, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationIterationCount: 'infinite',
  },
  statusHollow: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderStyle: 'solid',
    boxSizing: 'border-box',
  },

  // ---- authorization ----
  auth: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minHeight: {default: '100%', [STACKED]: 'auto'},
    boxSizing: 'border-box',
    paddingBlock: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-6)'},
    paddingInline: {default: 48, [PHONE]: 'var(--spacing-4)'},
    backgroundColor: 'var(--color-background-surface)',
  },
  authInner: {width: '100%', maxWidth: 400, marginInline: 'auto'},
  authTitle: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.015em', textWrap: 'balance'},
  authText: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  cells: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 6, [PHONE]: 5},
    marginBlockStart: 'var(--spacing-5)',
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 52,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--cp-brand-soft)',
    color: 'var(--cp-brand-ink)',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 24, [PHONE]: 22},
    fontWeight: 600,
  },
  cellBusy: {
    animationName: {default: cell, [REDUCED]: 'none'},
    animationDuration: '1s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  dash: {
    flexShrink: 0,
    width: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'var(--color-text-secondary)',
  },
  expiry: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  expiryTrack: {
    flexGrow: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'var(--color-border)',
    overflow: 'hidden',
  },
  expiryFill: {
    display: 'block',
    height: '100%',
    borderRadius: 2,
    backgroundColor: 'var(--cp-brand)',
  },
  expiryLow: {color: 'var(--color-text-error)', fontWeight: 600},
  facts: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 'var(--spacing-5)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 0,
    borderBlockWidth: 1,
    borderInlineWidth: 0,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  fact: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'center',
    paddingBlock: 8,
  },
  factIcon: {display: 'inline-flex', color: 'var(--color-text-secondary)'},
  factMain: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  factNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  consent: {marginBlockStart: 'var(--spacing-4)'},
  buttons: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'var(--spacing-5)',
  },
  big: {height: 44},
  result: {display: 'block', width: 64, height: 64, marginBlockEnd: 'var(--spacing-4)'},
  stroke: {
    strokeDasharray: 1,
    animationName: {default: draw, [REDUCED]: 'none'},
    animationDuration: '0.45s',
    animationTimingFunction: 'var(--ease-standard)',
    animationFillMode: 'both',
    animationDelay: '0.1s',
  },
});

// ============= MASCOT =============

/** W wing, G glow, B body, E eye. Drawn as pixels because it lives in a terminal. */
const PIXELS = [
  '..WW............WW..',
  '.WWWW..........WWWW.',
  '.WWWWW...GG...WWWWW.',
  '..WWWWW.GBBG.WWWWW..',
  '...WWWWGBBBBGWWWW...',
  '....WWGBBBBBBGWW....',
  '......GBEBBEBG......',
  '.....WGBBBBBBGW.....',
  '....WWWGBBBBGWWW....',
  '....WW..GBBG..WW....',
  '.........GG.........',
];

interface Pixel {
  x: number;
  y: number;
  kind: string;
}
const ALL_PIXELS: Pixel[] = PIXELS.flatMap((row, y) =>
  [...row].flatMap((kind, x) => (kind === '.' ? [] : [{x, y, kind}])),
);
const LEFT_WING = ALL_PIXELS.filter(pixel => pixel.kind === 'W' && pixel.x < 10);
const RIGHT_WING = ALL_PIXELS.filter(pixel => pixel.kind === 'W' && pixel.x >= 10);
const BODY = ALL_PIXELS.filter(pixel => pixel.kind !== 'W');

function Pixels({items, color}: {items: Pixel[]; color: (kind: string) => string}) {
  return items.map(({x, y, kind}) => (
    <rect key={\`\${x}-\${y}\`} x={x} y={y} width="1.02" height="1.02" fill={color(kind)} />
  ));
}

function Mascot({phase}: {phase: Phase}) {
  const tone = TERM[phase];
  const isDown = phase === 'failed';
  const wing = [s.wing, phase === 'pairing' && s.wingFast, isDown && s.wingStill] as const;
  const body = (kind: string) => (kind === 'E' ? '#0C1518' : kind === 'B' ? '#F4FCFF' : tone);
  return (
    <svg
      viewBox="0 0 20 11"
      role="img"
      aria-label={isDown ? 'Navi, resting' : 'Navi, hovering'}
      shapeRendering="crispEdges"
      {...stylex.props(s.mascot, isDown && s.mascotDown)}>
      <g opacity="0.55">
        <g {...stylex.props(wing[0], wing[1], wing[2], s.wingLeft)}>
          <Pixels items={LEFT_WING} color={() => tone} />
        </g>
        <g {...stylex.props(wing[0], wing[1], wing[2], s.wingRight)}>
          <Pixels items={RIGHT_WING} color={() => tone} />
        </g>
      </g>
      <Pixels items={BODY} color={body} />
    </svg>
  );
}

function NaviMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--cp-brand)" />
      <g fill="var(--color-background-surface)">
        <path d="M11 12.5C7.5 6.8 4.8 7.2 5 10.6c.2 3 2.6 4.6 5.6 4.4Z" opacity="0.75" />
        <path d="M17 12.5c3.5-5.7 6.2-5.3 6-1.9-.2 3-2.6 4.6-5.6 4.4Z" opacity="0.75" />
        <circle cx="14" cy="15.5" r="4.75" />
      </g>
    </svg>
  );
}

// ============= TERMINAL =============

const countdown = (seconds: number) =>
  \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

function beatTime(tick: number): string {
  const total = FIRST_BEAT + tick;
  const pad = (value: number) => String(value).padStart(2, '0');
  return \`\${Math.floor(total / 3600)}:\${pad(Math.floor(total / 60) % 60)}:\${pad(total % 60)} PM\`;
}

const SAYS: Record<Phase, string> = {
  waiting: 'Hey! Listen!',
  pairing: 'Someone is there!',
  paired: 'Ready when you are.',
  failed: 'Maybe next time.',
};

function Line({sign, color, children}: {sign?: string; color?: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.line, s.printed)}>
      <span aria-hidden="true" style={{color}}>
        {sign}
      </span>
      <span>{children}</span>
    </div>
  );
}

function Terminal({
  phase,
  failure,
  code,
  left,
  ran,
  tick,
}: {
  phase: Phase;
  failure: Failure;
  code: string;
  left: number;
  ran: number;
  tick: number;
}) {
  const tone = TERM[phase];
  const hasApproval = phase === 'pairing' || phase === 'paired';
  const status: Record<Phase, {name: string; parts: string[]}> = {
    waiting: {name: 'Waiting for approval', parts: [\`\${countdown(left)} left\`]},
    pairing: {name: 'Connecting', parts: ['exchanging keys']},
    paired: {
      name: 'Connected',
      parts: ['12 skills', \`\${44 + ran} commands\`, \`heartbeat \${beatTime(tick)}\`],
    },
    failed: {name: 'Disconnected', parts: ['press r for a new code']},
  };
  return (
    <section aria-label="Terminal" {...stylex.props(s.terminal)}>
      <div {...stylex.props(s.screen)}>
        <div {...stylex.props(s.hello)}>
          <Mascot phase={phase} />
          <div>
            <div {...stylex.props(s.helloName)}>navi 0.1.0</div>
            <div {...stylex.props(s.dim)}>
              {HOST}, {FOLDER}
            </div>
            <div {...stylex.props(s.says)} style={{color: tone}}>
              {SAYS[phase]}
            </div>
          </div>
        </div>
        <Line sign="$" color="#8A9A9E">
          navi-node start
        </Line>
        <Line>
          <span {...stylex.props(s.dim)}>Loaded 12 skills</span>
        </Line>
        <Line sign="↑" color="#F2B84B">
          <span {...stylex.props(s.dim)}>Update available: 0.2.0</span>
        </Line>
        <div {...stylex.props(s.gap)} />
        <Line>To pair this machine, approve this code in your browser.</Line>
        <div
          {...stylex.props(s.codeBox, phase === 'failed' && s.struck)}
          style={{color: tone, borderColor: tone}}>
          {code}
        </div>
        {hasApproval && (
          <Line sign="✓" color={TERM.paired}>
            Approved in the browser
          </Line>
        )}
        {phase === 'paired' && (
          <>
            <Line sign="✓" color={TERM.paired}>
              Paired with jia@acme.dev
            </Line>
            <div {...stylex.props(s.gap)} />
            {COMMANDS.slice(0, ran).map(command => (
              <div key={command.seq} {...stylex.props(s.commandLine, s.printed)}>
                <span {...stylex.props(s.dim)}>#{command.seq}</span>
                <span>{command.text}</span>
                <span
                  {...stylex.props(s.commandResult)}
                  style={{color: command.isFailed === true ? TERM.failed : TERM.paired}}>
                  {command.isFailed === true ? '✗' : '✓'} {command.result}
                </span>
              </div>
            ))}
          </>
        )}
        {phase === 'failed' && (
          <Line sign="✗" color={TERM.failed}>
            {FAILURES[failure].terminal}
          </Line>
        )}
        <span aria-hidden="true" {...stylex.props(s.caret)} />
      </div>
      <div role="status" aria-live="off" {...stylex.props(s.statusLine)}>
        <span {...stylex.props(s.statusName)} style={{color: tone}}>
          <span
            {...stylex.props(
              s.statusDot,
              phase === 'pairing' && s.statusBusy,
              phase === 'failed' && s.statusHollow,
            )}
            style={phase === 'failed' ? {borderColor: tone} : {backgroundColor: tone}}
          />
          {status[phase].name}
        </span>
        {status[phase].parts.map(part => (
          <span key={part.replace(/\\d/g, '')}>{part}</span>
        ))}
      </div>
    </section>
  );
}

// ============= AUTHORIZATION =============

function ResultMark({isGood}: {isGood: boolean}) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" {...stylex.props(s.result)}>
      <circle cx="32" cy="32" r="32" fill={isGood ? 'var(--cp-live)' : 'var(--cp-fail)'} />
      <path
        d={isGood ? 'm20 33 8.5 8.5L45 24' : 'M32 18v18M32 45v.5'}
        pathLength={isGood ? 1 : undefined}
        stroke="var(--color-background-surface)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...stylex.props(isGood && s.stroke)}
      />
    </svg>
  );
}

function Facts({isPaired}: {isPaired: boolean}) {
  const items = [
    {icon: LaptopIcon, main: HOST, note: 'macOS 15.2, navi 0.1.0'},
    {icon: FolderOpenIcon, main: FOLDER, note: 'It can read and edit files here'},
    {
      icon: MapPinIcon,
      main: 'Portland, Oregon',
      note: isPaired ? 'Paired just now' : 'Same network as this browser',
    },
  ];
  return (
    <ul {...stylex.props(s.facts)}>
      {items.map(item => (
        <li key={item.main} {...stylex.props(s.fact)}>
          <span {...stylex.props(s.factIcon)}>
            <item.icon size={18} aria-hidden="true" />
          </span>
          <div>
            <div {...stylex.props(s.factMain)}>{item.main}</div>
            <div {...stylex.props(s.factNote)}>{item.note}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Authorization({
  phase,
  failure,
  code,
  left,
  isCautious,
  onCautious,
  onAuthorize,
  onFail,
  onRetry,
}: {
  phase: Phase;
  failure: Failure;
  code: string;
  left: number;
  isCautious: boolean;
  onCautious: (next: boolean) => void;
  onAuthorize: () => void;
  onFail: (reason: Failure) => void;
  onRetry: () => void;
}) {
  const consent = (
    <div {...stylex.props(s.consent)}>
      <Switch
        label="Ask me before each command"
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
        value={isCautious}
        onChange={onCautious}
      />
    </div>
  );

  if (phase === 'paired')
    return (
      <>
        <ResultMark isGood />
        <Heading level={2} xstyle={s.authTitle}>
          Your terminal is paired
        </Heading>
        <p {...stylex.props(s.authText)}>You can close this tab.</p>
        <Facts isPaired />
        {consent}
        <div {...stylex.props(s.buttons)}>
          <Button
            label="Remove access"
            width="100%"
            xstyle={s.big}
            onClick={() => onFail('revoked')}
          />
        </div>
      </>
    );

  if (phase === 'failed')
    return (
      <>
        <ResultMark isGood={false} />
        <Heading level={2} xstyle={s.authTitle}>
          {FAILURES[failure].title}
        </Heading>
        <p {...stylex.props(s.authText)}>{FAILURES[failure].detail}</p>
        <div {...stylex.props(s.buttons)}>
          <Button
            label="Get a new code"
            variant="primary"
            width="100%"
            xstyle={s.big}
            icon={<Icon icon={RotateCcwIcon} size="sm" />}
            onClick={onRetry}
          />
        </div>
      </>
    );

  const isBusy = phase === 'pairing';
  const isLow = left <= 60;
  return (
    <>
      <Heading level={2} xstyle={s.authTitle}>
        Does this match your terminal?
      </Heading>
      <p {...stylex.props(s.authText)}>
        Only continue if the same code is on the machine in front of you.
      </p>
      <div role="img" aria-label={\`Code \${code}\`} {...stylex.props(s.cells)}>
        {[...code].map((character, i) =>
          character === '-' ? (
            <span key={i} {...stylex.props(s.dash)} />
          ) : (
            <span
              key={i}
              {...stylex.props(s.cell, isBusy && s.cellBusy)}
              style={isBusy ? {animationDelay: \`\${i * 70}ms\`} : undefined}>
              {character}
            </span>
          ),
        )}
      </div>
      <div {...stylex.props(s.expiry)}>
        <span aria-hidden="true" {...stylex.props(s.expiryTrack)}>
          <span {...stylex.props(s.expiryFill)} style={{width: \`\${(left / LIFETIME) * 100}%\`}} />
        </span>
        <span {...stylex.props(isLow && s.expiryLow)}>Expires in {countdown(left)}</span>
      </div>
      <Facts isPaired={false} />
      {consent}
      <div {...stylex.props(s.buttons)}>
        <Button
          label={isBusy ? 'Authorizing' : 'Authorize'}
          variant="primary"
          width="100%"
          xstyle={s.big}
          isLoading={isBusy}
          icon={<Icon icon={CheckIcon} size="sm" />}
          onClick={onAuthorize}
        />
        <Button
          label="This is not me"
          variant="ghost"
          width="100%"
          xstyle={s.big}
          isDisabled={isBusy}
          icon={<Icon icon={XIcon} size="sm" />}
          onClick={() => onFail('declined')}
        />
      </div>
    </>
  );
}

// ============= PAGE =============

export default function CliPairingConsole() {
  const isSplit = useMediaQuery('(min-width: 1000px)', true);
  const isPhone = useMediaQuery('(max-width: 560px)');

  const [phase, setPhase] = useState<Phase>('waiting');
  const [failure, setFailure] = useState<Failure>('expired');
  const [codeIndex, setCodeIndex] = useState(0);
  const [left, setLeft] = useState(FIRST_LEFT);
  const [ran, setRan] = useState(0);
  const [tick, setTick] = useState(0);
  const [isCautious, setIsCautious] = useState(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  // One second passes: the code gets older, or the heartbeat moves on.
  useEffect(() => {
    if (phase !== 'waiting' && phase !== 'paired') return undefined;
    const interval = setInterval(() => {
      if (phase === 'waiting') setLeft(current => Math.max(0, current - 1));
      else setTick(current => current + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const enter = (next: Phase, reason: Failure = 'expired') => {
    clearTimers();
    setPhase(next);
    setRan(0);
    if (next === 'waiting' && (phase === 'failed' || left === 0)) {
      setCodeIndex(current => (current + 1) % CODES.length);
      setLeft(LIFETIME);
    }
    if (next === 'failed') setFailure(reason);
    if (next === 'paired')
      timers.current = COMMANDS.map((_, i) => setTimeout(() => setRan(i + 1), 500 + i * 650));
  };
  const authorize = () => {
    enter('pairing');
    timers.current.push(setTimeout(() => enter('paired'), 2200));
  };

  useEffect(() => {
    if (left > 0 || phase !== 'waiting') return;
    setFailure('expired');
    setPhase('failed');
  }, [left, phase]);

  // The terminal offers "press r", so the key works anywhere on the page.
  useEffect(() => {
    if (phase !== 'failed') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'r' || event.metaKey || event.ctrlKey || event.altKey) return;
      setCodeIndex(current => (current + 1) % CODES.length);
      setLeft(LIFETIME);
      setPhase('waiting');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const terminal = (
    <Terminal
      phase={phase}
      failure={failure}
      code={CODES[codeIndex]}
      left={left}
      ran={ran}
      tick={tick}
    />
  );
  const authorization = (
    <section aria-label="Authorization" {...stylex.props(s.auth)}>
      <div {...stylex.props(s.authInner)}>
        <Authorization
          phase={phase}
          failure={failure}
          code={CODES[codeIndex]}
          left={left}
          isCautious={isCautious}
          onCautious={setIsCautious}
          onAuthorize={authorize}
          onFail={reason => enter('failed', reason)}
          onRetry={() => enter('waiting')}
        />
      </div>
    </section>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <NaviMark />
              <Heading level={1} xstyle={s.title}>
                Pair a device
              </Heading>
              <div {...stylex.props(s.states)}>
                <SegmentedControl
                  label="Pairing state"
                  layout={isPhone ? 'fill' : 'hug'}
                  value={phase}
                  onChange={value => enter(value as Phase)}>
                  <SegmentedControlItem value="waiting" label="Waiting" />
                  <SegmentedControlItem value="pairing" label="Pairing" />
                  <SegmentedControlItem value="paired" label="Paired" />
                  <SegmentedControlItem value="failed" label="Expired" />
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            {!isSplit && authorization}
            {terminal}
          </LayoutContent>
        }
        end={
          isSplit ? (
            <LayoutPanel width={480} padding={0} role="complementary" label="Browser">
              {authorization}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};