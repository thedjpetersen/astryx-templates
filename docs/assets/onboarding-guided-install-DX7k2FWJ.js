var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Guided Install Wizard: connect a computer to an assistant with one CLI.
 *
 * Frame: LayoutHeader (mark, title, skip) | two columns, max 1080px: a
 * vertical step rail that expands the active step in place, and a sticky link
 * card that draws the machine, the workspace, and the state between them.
 *
 * Steps advance on what the machine does, not on form input. Copying the start
 * command is what makes the node call home here, "Check now" reports honestly
 * when nothing has arrived, and the last step runs its checks one at a time.
 * The link card fills in each fact at the moment it becomes known.
 *
 * Responsive contract:
 * - >=960px: rail and link card side by side; the card stays in view.
 * - <960px: the link card moves under the steps.
 * - <=560px: platform tiles go two-up, the copy button sits under its
 *   command, and every control is at least 40px tall.
 *
 * Container policy: the steps are one bordered panel; the link card is the
 * only other box. Commands sit on a muted inset inside the active step.
 *
 * Fixture policy: fixed host names, versions, and commands with example keys.
 * Timers only advance the demo. No real clocks, randomness, or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Code} from '@astryxdesign/core/Code';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, CopyIcon, MinusIcon, RotateCcwIcon} from 'lucide-react';

// ============= FIXTURES =============

type PlatformId = 'mac' | 'linux' | 'windows' | 'server';

interface Platform {
  id: PlatformId;
  name: string;
  note: string;
  host: string;
  system: string;
  prompt: string;
  /** Installer choices, most common first. */
  installers: {id: string; label: string; command: string}[];
}

const SCRIPT = 'curl -fsSL https://get.navi.example/install.sh | sh';
const NPM = 'npm install --global @navi/node';
const PLATFORMS: Platform[] = [
  {
    id: 'mac',
    name: 'macOS',
    note: '13 or later',
    host: 'jia-mbp.local',
    system: 'macOS 15.2, Apple silicon',
    prompt: '$',
    installers: [
      {id: 'brew', label: 'Homebrew', command: 'brew install navi/tap/navi-node'},
      {id: 'script', label: 'Script', command: SCRIPT},
      {id: 'npm', label: 'npm', command: NPM},
    ],
  },
  {
    id: 'linux',
    name: 'Linux',
    note: 'x64 or arm64',
    host: 'thinkpad-jia',
    system: 'Ubuntu 24.04, x64',
    prompt: '$',
    installers: [
      {id: 'script', label: 'Script', command: SCRIPT},
      {id: 'apt', label: 'apt', command: 'sudo apt install navi-node'},
      {id: 'npm', label: 'npm', command: NPM},
    ],
  },
  {
    id: 'windows',
    name: 'Windows',
    note: '11, or 10 22H2',
    host: 'DESKTOP-JIA',
    system: 'Windows 11, x64',
    prompt: '>',
    installers: [
      {id: 'winget', label: 'winget', command: 'winget install Navi.Node'},
      {
        id: 'powershell',
        label: 'PowerShell',
        command: 'irm https://get.navi.example/install.ps1 | iex',
      },
      {id: 'npm', label: 'npm', command: NPM},
    ],
  },
  {
    id: 'server',
    name: 'Server',
    note: 'Over SSH',
    host: 'build-04.acme.dev',
    system: 'Debian 12, x64',
    prompt: '$',
    installers: [
      {id: 'script', label: 'Script', command: SCRIPT},
      {id: 'apt', label: 'apt', command: 'sudo apt install navi-node'},
    ],
  },
];

const PROXY = 'export https_proxy=http://proxy.acme.dev:8080';
const START_COMMAND = 'navi-node start --key example-7Q2M-K9XT';

interface Check {
  id: string;
  label: string;
  result: string;
  isSkipped?: boolean;
}

const CHECKS: Check[] = [
  {id: 'beat', label: 'Heartbeat', result: '38 ms round trip'},
  {id: 'files', label: 'Read files', result: '~/code/acme'},
  {id: 'shell', label: 'Run a command', result: 'git status, exit 0'},
  {id: 'docker', label: 'Docker', result: 'Not installed, optional', isSkipped: true},
];

const PROMPTS = [
  'What changed in this repository last week?',
  'Find the slowest test and tell me why.',
  'Set up this project so it runs locally.',
];

const STEP_TITLES = ['Choose your system', 'Install the CLI', 'Start the node', 'Check the link'];
const FIRST_WAIT = 12;

// ============= STYLES =============

const PALETTE = {
  '--gi-brand': 'light-dark(#0B7FA8, #67D3F2)',
  '--gi-brand-soft': 'light-dark(#DDF1F8, #163540)',
  '--gi-brand-ink': 'light-dark(#075A78, #A6E6F8)',
  '--gi-live': 'light-dark(#168A48, #4CC47F)',
  '--gi-live-soft': 'light-dark(#DDF3E5, #173624)',
  '--gi-live-ink': 'light-dark(#0C5A2D, #9BE3B8)',
  '--gi-line': 'light-dark(#C5D0DB, #474C52)',
  '--gi-screen': 'light-dark(#12303D, #0C1A20)',
} as CSSProperties;

const STACKED = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const FOCUS = '2px solid var(--color-accent)';

const scroll = stylex.keyframes({
  from: {transform: 'translateX(0)'},
  to: {transform: 'translateX(-96px)'},
});
const listen = stylex.keyframes({
  '0%': {transform: 'scale(0.4)', opacity: 0.7},
  '100%': {transform: 'scale(1.7)', opacity: 0},
});
const travel = stylex.keyframes({
  '0%': {transform: 'translateX(0)', opacity: 0},
  '12%': {opacity: 1},
  '88%': {opacity: 1},
  '100%': {transform: 'translateX(100px)', opacity: 0},
});
const reveal = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(4px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  brandName: {
    fontSize: 16,
    fontWeight: 600,
    marginInlineEnd: 'auto',
    color: 'var(--color-text-primary)',
  },

  body: {
    maxWidth: 1080,
    marginInline: 'auto',
    paddingBlockStart: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'},
    paddingBlockEnd: 'var(--spacing-8)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  intro: {marginBlockEnd: 'var(--spacing-5)'},
  title: {
    fontSize: {default: 30, [PHONE]: 24},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 6,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  banner: {marginBlockEnd: 'var(--spacing-4)'},
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 344px', [STACKED]: 'minmax(0, 1fr)'},
    gap: 'var(--spacing-5)',
    alignItems: 'start',
  },
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },

  // ---- step rail ----
  steps: {
    listStyle: 'none',
    margin: 0,
    paddingBlock: 'var(--spacing-5)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  step: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'},
  },
  rail: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  bullet: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: '50%',
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--color-background-muted)',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'background-color, color',
    transitionDuration: {default: 'var(--duration-medium)', [REDUCED]: '0s'},
  },
  bulletActive: {backgroundColor: 'var(--gi-brand)', color: 'var(--color-background-surface)'},
  bulletDone: {backgroundColor: 'var(--gi-live)', color: 'var(--color-background-surface)'},
  connector: {
    position: 'relative',
    flexGrow: 1,
    width: 2,
    minHeight: 20,
    marginBlock: 4,
    borderRadius: 1,
    backgroundColor: 'var(--color-border-emphasized)',
    overflow: 'hidden',
  },
  connectorFill: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'var(--gi-live)',
    transform: 'scaleY(0)',
    transformOrigin: 'top',
    transitionProperty: 'transform',
    transitionDuration: {default: 'var(--duration-slow)', [REDUCED]: '0s'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  connectorDone: {transform: 'scaleY(1)'},
  stepBody: {minWidth: 0, paddingBlockEnd: 'var(--spacing-5)'},
  stepBodyLast: {paddingBlockEnd: 0},
  stepHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 28},
  stepNames: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'baseline', [PHONE]: 'flex-start'},
    columnGap: 'var(--spacing-3)',
    minWidth: 0,
    paddingBlockStart: {default: 0, [PHONE]: 4},
  },
  stepTitle: {fontSize: 15, lineHeight: '20px'},
  stepLater: {color: 'var(--color-text-secondary)', fontWeight: 500},
  stepSummary: {
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  end: {marginInlineStart: 'auto', flexShrink: 0},
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    paddingBlockStart: 'var(--spacing-2)',
    animationName: {default: reveal, [REDUCED]: 'none'},
    animationDuration: 'var(--duration-medium)',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  actions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)'},

  // ---- platform switcher ----
  platforms: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: 'var(--spacing-2)',
  },
  platform: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    padding: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  platformOn: {
    backgroundColor: {default: 'var(--gi-brand-soft)', ':hover': 'var(--gi-brand-soft)'},
    boxShadow: 'inset 0 0 0 2px var(--gi-brand)',
  },
  platformGlyph: {width: 32, height: 28, marginBlockEnd: 6, color: 'var(--color-text-secondary)'},
  platformGlyphOn: {color: 'var(--gi-brand)'},
  platformNote: {
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },

  // ---- command ----
  command: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: {default: 'center', [PHONE]: 'stretch'},
    gap: 'var(--spacing-3)',
    paddingBlock: 10,
    paddingInlineStart: 14,
    paddingInlineEnd: {default: 10, [PHONE]: 14},
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-muted)',
  },
  commandLines: {
    flexGrow: 1,
    minWidth: 0,
    margin: 0,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13.5,
    lineHeight: '22px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    color: 'var(--color-text-primary)',
  },
  commandLine: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)'},
  prompt: {color: 'var(--gi-brand)', userSelect: 'none'},
  copyButton: {minWidth: 92, height: {default: 32, [PHONE]: 40}},
  touch: {height: {default: 32, [PHONE]: 40}},

  // ---- live strip ----
  strip: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 56,
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    transitionProperty: 'background-color',
    transitionDuration: 'var(--duration-medium)',
  },
  stripLive: {backgroundColor: 'var(--gi-live-soft)', boxShadow: 'none'},
  radar: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    flexShrink: 0,
  },
  radarCore: {width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--gi-brand)'},
  radarRing: {
    position: 'absolute',
    inset: 4,
    borderRadius: '50%',
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--gi-brand)',
    animationName: {default: listen, [REDUCED]: 'none'},
    animationDuration: '2s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-out',
  },
  stripTitle: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
  },
  stripNote: {
    fontSize: 13,
    lineHeight: '18px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  liveInk: {color: 'var(--gi-live-ink)'},
  liveBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: '50%',
    backgroundColor: 'var(--gi-live)',
    color: 'var(--color-background-surface)',
  },

  help: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingBlockStart: 'var(--spacing-2)',
    display: 'flex',
    flexDirection: 'column',
  },
  helpTitle: {
    display: 'block',
    paddingBlock: 6,
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--color-text-primary)',
  },
  helpBody: {paddingBlockEnd: 'var(--spacing-2)'},

  checks: {listStyle: 'none', margin: 0, padding: 0},
  check: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    minHeight: 40,
    fontSize: 14,
    color: 'var(--color-text-primary)',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  checkLater: {color: 'var(--color-text-secondary)'},
  checkResult: {
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  live: {display: 'inline-flex', color: 'var(--gi-live)'},
  skipped: {display: 'inline-flex', color: 'var(--color-text-secondary)'},
  tryTitle: {fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)'},
  tryRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    minHeight: 40,
    paddingBlock: 6,
    paddingInlineStart: 12,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-background-muted)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  tries: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-1)'},

  // ---- link card ----
  link: {
    position: {default: 'sticky', [STACKED]: 'static'},
    insetBlockStart: 'var(--spacing-5)',
    overflow: 'hidden',
  },
  scene: {display: 'block', width: '100%', height: 'auto', backgroundColor: 'var(--gi-brand-soft)'},
  sceneLive: {backgroundColor: 'var(--gi-live-soft)'},
  packet: {
    animationName: {default: travel, [REDUCED]: 'none'},
    animationDuration: '1.8s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  packetLate: {animationDelay: '0.9s'},
  linkBody: {padding: 'var(--spacing-4)'},
  linkTitle: {fontSize: 16, lineHeight: '22px'},
  monitor: {
    position: 'relative',
    height: 44,
    marginBlock: 'var(--spacing-3)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--gi-screen)',
    overflow: 'hidden',
  },
  trace: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineStart: 0,
    width: 480,
    height: 44,
  },
  tracing: {
    animationName: {default: scroll, [REDUCED]: 'none'},
    animationDuration: '1.4s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
  },
  facts: {margin: 0},
  fact: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '26px',
    fontVariantNumeric: 'tabular-nums',
  },
  factLabel: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, textAlign: 'end', color: 'var(--color-text-primary)'},
  factUnknown: {color: 'var(--color-text-disabled)'},
});

// ============= DRAWINGS =============

/** Navi: a small light with two wings. */
function NaviMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--gi-brand)" />
      <g fill="var(--color-background-surface)">
        <path d="M11 12.5C7.5 6.8 4.8 7.2 5 10.6c.2 3 2.6 4.6 5.6 4.4Z" opacity="0.75" />
        <path d="M17 12.5c3.5-5.7 6.2-5.3 6-1.9-.2 3-2.6 4.6-5.6 4.4Z" opacity="0.75" />
        <circle cx="14" cy="15.5" r="4.75" />
      </g>
    </svg>
  );
}

function PlatformGlyph({id, isOn}: {id: PlatformId; isOn: boolean}) {
  return (
    <svg
      viewBox="0 0 32 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      {...stylex.props(s.platformGlyph, isOn && s.platformGlyphOn)}>
      {id === 'mac' && (
        <>
          <rect x="5" y="4" width="22" height="15" rx="2.5" />
          <path d="M2 23.5h28M5 8.5h22" />
          <path d="M8.2 6.3h.01M11 6.3h.01M13.8 6.3h.01" strokeWidth="2" />
        </>
      )}
      {id === 'linux' && (
        <>
          <rect x="3" y="4" width="26" height="20" rx="3" />
          <path d="m8 10 4 4-4 4M15 18h7" />
        </>
      )}
      {id === 'windows' && (
        <path d="M4 6.5 14 5v8.5H4ZM17 4.6 28 3v10.5H17ZM4 16.5h10V25L4 23.5ZM17 16.5h11V27l-11-1.6Z" />
      )}
      {id === 'server' && (
        <>
          <rect x="4" y="3" width="24" height="6.5" rx="2" />
          <rect x="4" y="11" width="24" height="6.5" rx="2" />
          <rect x="4" y="19" width="24" height="6.5" rx="2" />
          <path d="M8 6.25h.01M8 14.25h.01M8 22.25h.01" strokeWidth="2.25" />
          <path d="M18 6.25h6M18 14.25h6M18 22.25h6" />
        </>
      )}
    </svg>
  );
}

/** The machine, the workspace, and whatever is currently between them. */
function LinkScene({isLive}: {isLive: boolean}) {
  const tone = isLive ? 'var(--gi-live)' : 'var(--gi-brand)';
  return (
    <svg
      viewBox="0 0 344 148"
      role="img"
      aria-label={isLive ? 'Your machine is linked to Navi' : 'Your machine is not linked yet'}
      {...stylex.props(s.scene, isLive && s.sceneLive)}>
      {/* machine */}
      <rect x="28" y="42" width="88" height="58" rx="7" fill="var(--color-background-surface)" />
      <rect x="33" y="47" width="78" height="48" rx="3.5" fill="var(--gi-screen)" />
      <path
        d="M18 104h108l-5 7a4 4 0 0 1-3.3 1.7H26.3A4 4 0 0 1 23 111Z"
        fill="var(--color-background-surface)"
      />
      <g stroke={isLive ? '#7CE0A3' : '#7FD8F2'} strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="m41 57 4 4-4 4" />
        <path d="M50 65h22" opacity="0.8" />
        {isLive && <path d="M41 75h38M41 84h26" opacity="0.5" />}
      </g>
      {/* wire */}
      <path
        d="M132 74h84"
        stroke={isLive ? tone : 'var(--gi-line)'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={isLive ? undefined : '1 7'}
      />
      {isLive && (
        <>
          <circle cx="124" cy="74" r="4" fill={tone} {...stylex.props(s.packet)} />
          <circle cx="124" cy="74" r="4" fill={tone} {...stylex.props(s.packet, s.packetLate)} />
        </>
      )}
      {!isLive && (
        <g transform="translate(174 74)">
          <circle r="12" fill="var(--color-background-surface)" />
          <path
            d="M-4 0h8M0 -4v8"
            stroke={tone}
            strokeWidth="2"
            strokeLinecap="round"
            transform="rotate(45)"
          />
        </g>
      )}
      {/* workspace, with Navi in it */}
      <rect x="230" y="34" width="86" height="80" rx="10" fill="var(--color-background-surface)" />
      <g fill={tone}>
        <path d="M264 70c-10-17-19-15-18-5 .8 9 8 13.5 17 13Z" opacity="0.35" />
        <path d="M282 70c10-17 19-15 18-5-.8 9-8 13.5-17 13Z" opacity="0.35" />
        <circle cx="273" cy="77" r="13" />
      </g>
      <g fill="var(--color-background-surface)">
        <circle cx="268.5" cy="76" r="1.9" />
        <circle cx="277.5" cy="76" r="1.9" />
      </g>
      {isLive && (
        <path
          d="M269 81.5c2.4 2.2 5.6 2.2 8 0"
          stroke="var(--color-background-surface)"
          strokeWidth="1.75"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

const BEAT = 'h34l5-4 5 4h6l4 6 6-26 6 34 5-14h6l6-5 6 5h7';

function Monitor({isLive}: {isLive: boolean}) {
  return (
    <div
      role="img"
      aria-label={isLive ? 'Heartbeat, 38 milliseconds' : 'No heartbeat yet'}
      {...stylex.props(s.monitor)}>
      <svg viewBox="0 0 480 44" fill="none" {...stylex.props(s.trace, isLive && s.tracing)}>
        <path
          d={isLive ? \`M0 25\${BEAT.repeat(5)}\` : 'M0 25h480'}
          stroke={isLive ? '#6BDD98' : '#4E7C8E'}
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={isLive ? undefined : '2 6'}
        />
      </svg>
    </div>
  );
}

// ============= PIECES =============

function Command({lines, prompt, onCopy}: {lines: string[]; prompt: string; onCopy?: () => void}) {
  const {copy, isCopied} = useClipboard({announce: 'Command copied'});
  const [isMarked, setIsMarked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const isDone = isCopied || isMarked;
  return (
    <div {...stylex.props(s.command)}>
      <code {...stylex.props(s.commandLines)}>
        {lines.map(line => (
          <span key={line} {...stylex.props(s.commandLine)}>
            <span aria-hidden="true" {...stylex.props(s.prompt)}>
              {prompt}
            </span>
            <span>{line}</span>
          </span>
        ))}
      </code>
      <Button
        label={isDone ? 'Copied' : 'Copy'}
        xstyle={s.copyButton}
        icon={<Icon icon={isDone ? CheckIcon : CopyIcon} size="sm" />}
        onClick={() => {
          void copy(lines.join('\\n'));
          setIsMarked(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setIsMarked(false), 2000);
          onCopy?.();
        }}
      />
    </div>
  );
}

function Prompt({text}: {text: string}) {
  const {copy, isCopied} = useClipboard({announce: 'Copied'});
  return (
    <div {...stylex.props(s.tryRow)}>
      {text}
      <IconButton
        label={isCopied ? 'Copied' : \`Copy "\${text}"\`}
        size="sm"
        variant="ghost"
        icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
        onClick={() => void copy(text)}
      />
    </div>
  );
}

const elapsed = (seconds: number) =>
  \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

// ============= PAGE =============

type LinkState = 'waiting' | 'arriving' | 'live';

export default function OnboardingGuidedInstall() {
  const isPhone = useMediaQuery('(max-width: 560px)');

  const [step, setStep] = useState(2);
  const [platformId, setPlatformId] = useState<PlatformId>('mac');
  const [installerId, setInstallerId] = useState('brew');
  const [hasProxy, setHasProxy] = useState(false);
  const [link, setLink] = useState<LinkState>('waiting');
  const [waited, setWaited] = useState(FIRST_WAIT);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [passed, setPassed] = useState(0);
  const [isSkipped, setIsSkipped] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const platform = PLATFORMS.find(item => item.id === platformId) ?? PLATFORMS[0];
  const installer =
    platform.installers.find(item => item.id === installerId) ?? platform.installers[0];
  const isLive = link === 'live';
  const isFinished = passed === CHECKS.length;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  // Counts how long the page has been listening while the start step is open.
  useEffect(() => {
    if (step !== 2 || isLive) return undefined;
    const interval = setInterval(() => setWaited(current => current + 1), 1000);
    return () => clearInterval(interval);
  }, [step, isLive]);

  const connect = () => {
    if (link !== 'waiting') return;
    setLink('arriving');
    timers.current.push(
      setTimeout(() => setLink('live'), 2600),
      setTimeout(() => setStep(3), 4200),
      ...CHECKS.map((_, i) => setTimeout(() => setPassed(i + 1), 5000 + i * 750)),
    );
  };
  const goTo = (next: number) => {
    clearTimers();
    setStep(next);
    if (next < 3) {
      setLink('waiting');
      setPassed(0);
      setCheckedAt(null);
    }
  };
  const choose = (id: PlatformId) => {
    const next = PLATFORMS.find(item => item.id === id) ?? PLATFORMS[0];
    setPlatformId(id);
    setInstallerId(next.installers[0].id);
    setHasProxy(id === 'server');
  };
  const restart = () => {
    goTo(0);
    setWaited(0);
    choose('mac');
  };

  const summaries = [
    platform.name,
    \`\${installer.label}, version 1.8.2\`,
    isLive ? platform.host : '',
    '',
  ];

  const bodies: ReactNode[] = [
    <>
      <div role="radiogroup" aria-label="Your system" {...stylex.props(s.platforms)}>
        {PLATFORMS.map(item => {
          const isOn = item.id === platformId;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => choose(item.id)}
              {...stylex.props(s.platform, isOn && s.platformOn)}>
              <PlatformGlyph id={item.id} isOn={isOn} />
              {item.name}
              <span {...stylex.props(s.platformNote)}>{item.note}</span>
            </button>
          );
        })}
      </div>
      <Switch
        label="This machine needs a proxy to reach the internet"
        value={hasProxy}
        onChange={setHasProxy}
      />
      <div {...stylex.props(s.actions)}>
        <Button label="Continue" variant="primary" xstyle={s.touch} onClick={() => goTo(1)} />
      </div>
    </>,
    <>
      <SegmentedControl label="Installer" value={installer.id} onChange={setInstallerId}>
        {platform.installers.map(item => (
          <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
        ))}
      </SegmentedControl>
      <Command
        key={installer.id}
        prompt={platform.prompt}
        lines={hasProxy ? [PROXY, installer.command] : [installer.command]}
      />
      <p {...stylex.props(s.text)}>
        Run it in {platformId === 'windows' ? 'PowerShell' : 'a terminal'}. It takes about 20
        seconds
        {installer.command.startsWith('sudo') ? ' and asks for your password.' : '.'}
      </p>
      <div {...stylex.props(s.actions)}>
        <Button
          label="It is installed"
          variant="primary"
          xstyle={s.touch}
          onClick={() => {
            setWaited(0);
            goTo(2);
          }}
        />
        <Button label="Back" variant="ghost" xstyle={s.touch} onClick={() => goTo(0)} />
      </div>
    </>,
    <>
      <p {...stylex.props(s.text)}>
        Run this in the same {platformId === 'windows' ? 'window' : 'terminal'}, from the folder you
        want Navi to work in.
      </p>
      <Command prompt={platform.prompt} lines={[START_COMMAND]} onCopy={connect} />
      <div role="status" {...stylex.props(s.strip, isLive && s.stripLive)}>
        {isLive ? (
          <span {...stylex.props(s.liveBadge)}>
            <CheckIcon size={16} aria-hidden="true" />
          </span>
        ) : link === 'arriving' ? (
          <span {...stylex.props(s.radar)}>
            <Spinner size="md" aria-label="Connecting" />
          </span>
        ) : (
          <span aria-hidden="true" {...stylex.props(s.radar)}>
            <span {...stylex.props(s.radarRing)} />
            <span {...stylex.props(s.radarCore)} />
          </span>
        )}
        <div {...stylex.props(s.stepBodyLast)} style={{minWidth: 0}}>
          <div {...stylex.props(s.stripTitle, isLive && s.liveInk)}>
            {isLive
              ? \`\${platform.host} is connected\`
              : link === 'arriving'
                ? 'A machine is calling in'
                : isPhone
                  ? 'Listening'
                  : 'Listening for your machine'}
          </div>
          <div {...stylex.props(s.stripNote, isLive && s.liveInk)}>
            {isLive
              ? 'First heartbeat in 38 ms'
              : link === 'arriving'
                ? \`Exchanging keys with \${platform.host}\`
                : checkedAt != null
                  ? \`Nothing yet at \${elapsed(checkedAt)}\`
                  : \`\${elapsed(waited)} so far\`}
          </div>
        </div>
        {link === 'waiting' && (
          <span {...stylex.props(s.end)}>
            <Button
              label="Check now"
              variant="ghost"
              xstyle={s.touch}
              onClick={() => setCheckedAt(waited)}
            />
          </span>
        )}
      </div>
      <div {...stylex.props(s.help)}>
        <Collapsible
          defaultIsOpen={false}
          trigger={<span {...stylex.props(s.helpTitle)}>Command not found</span>}>
          <p {...stylex.props(s.text, s.helpBody)}>
            {platformId === 'windows' ? (
              <>Close PowerShell and open it again, so it picks up the new path.</>
            ) : (
              <>
                The installer adds <Code>navi-node</Code> to new terminals only. Open one, or run{' '}
                <Code>source ~/.zshrc</Code> in this one.
              </>
            )}
          </p>
        </Collapsible>
        <Collapsible
          defaultIsOpen={false}
          trigger={<span {...stylex.props(s.helpTitle)}>It runs, but never connects</span>}>
          <p {...stylex.props(s.text, s.helpBody)}>
            The node needs outbound access to <Code>relay.navi.example</Code> on port 443. If you
            are behind a proxy, go back to the first step and turn that on.
          </p>
        </Collapsible>
      </div>
    </>,
    <>
      <ul {...stylex.props(s.checks)}>
        {CHECKS.map((check, i) => {
          const isDone = i < passed;
          const isCurrent = i === passed;
          return (
            <li key={check.id} {...stylex.props(s.check, !isDone && !isCurrent && s.checkLater)}>
              {isDone ? (
                <span {...stylex.props(check.isSkipped === true ? s.skipped : s.live)}>
                  {check.isSkipped === true ? (
                    <MinusIcon size={18} aria-label="Skipped" />
                  ) : (
                    <CheckIcon size={18} aria-label="Passed" />
                  )}
                </span>
              ) : isCurrent ? (
                <Spinner size="sm" aria-label="Checking" />
              ) : (
                <span />
              )}
              {check.label}
              <span {...stylex.props(s.checkResult)}>{isDone ? check.result : ''}</span>
            </li>
          );
        })}
      </ul>
      {isFinished && (
        <>
          <span {...stylex.props(s.tryTitle)}>Try one of these first</span>
          <div {...stylex.props(s.tries)}>
            {PROMPTS.map(text => (
              <Prompt key={text} text={text} />
            ))}
          </div>
          <div {...stylex.props(s.actions)}>
            <Button
              label="Connect another machine"
              xstyle={s.touch}
              icon={<Icon icon={RotateCcwIcon} size="sm" />}
              onClick={restart}
            />
          </div>
        </>
      )}
    </>,
  ];

  const facts: [string, string | null][] = [
    ['System', step > 0 ? (isLive ? platform.system : platform.name) : null],
    ['CLI', step > 1 ? '1.8.2' : null],
    ['Machine', isLive ? platform.host : null],
    ['Region', isLive ? 'Oregon' : null],
    ['Round trip', isLive ? '38 ms' : null],
  ];

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <NaviMark />
              <span {...stylex.props(s.brandName)}>Navi</span>
              {!isFinished && !isSkipped && (
                <Button
                  label="Skip for now"
                  variant="ghost"
                  xstyle={s.touch}
                  onClick={() => setIsSkipped(true)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.body)}>
              <div {...stylex.props(s.intro)}>
                <Heading level={1} xstyle={s.title}>
                  {isFinished ? 'Your machine is connected' : 'Connect your machine'}
                </Heading>
                <p {...stylex.props(s.lead)}>
                  {isFinished
                    ? 'Navi can now read files and run commands there. You can stop it any time with Ctrl C.'
                    : 'Navi works on your own computer, with your files and your tools.'}
                </p>
              </div>
              {isSkipped && !isFinished && (
                <div {...stylex.props(s.banner)}>
                  <Banner
                    status="warning"
                    title="Setup is not finished"
                    description="Navi can chat, but it cannot read files or run commands until a machine is connected."
                    endContent={
                      <Button label="Keep going" size="sm" onClick={() => setIsSkipped(false)} />
                    }
                  />
                </div>
              )}
              <div {...stylex.props(s.columns)}>
                <ol {...stylex.props(s.panel, s.steps)}>
                  {STEP_TITLES.map((title, i) => {
                    const isActive = i === step;
                    const isDone = i < step || (i === 3 && isFinished);
                    const isLast = i === STEP_TITLES.length - 1;
                    return (
                      <li
                        key={title}
                        aria-current={isActive ? 'step' : undefined}
                        {...stylex.props(s.step)}>
                        <div {...stylex.props(s.rail)}>
                          <span
                            {...stylex.props(
                              s.bullet,
                              isActive && s.bulletActive,
                              isDone && s.bulletDone,
                            )}>
                            {isDone ? <CheckIcon size={16} aria-label="Done" /> : i + 1}
                          </span>
                          {!isLast && (
                            <span {...stylex.props(s.connector)}>
                              <span
                                {...stylex.props(s.connectorFill, i < step && s.connectorDone)}
                              />
                            </span>
                          )}
                        </div>
                        <div {...stylex.props(s.stepBody, isLast && s.stepBodyLast)}>
                          <div {...stylex.props(s.stepHead)}>
                            <div {...stylex.props(s.stepNames)}>
                              <Heading level={2} xstyle={[s.stepTitle, i > step && s.stepLater]}>
                                {title}
                              </Heading>
                              {i < step && (
                                <span {...stylex.props(s.stepSummary)}>{summaries[i]}</span>
                              )}
                            </div>
                            {!isFinished && i < step && i < 2 && (
                              <span {...stylex.props(s.end)}>
                                <Button
                                  label="Change"
                                  aria-label={\`Change: \${title}\`}
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => goTo(i)}
                                />
                              </span>
                            )}
                          </div>
                          {isActive && <div {...stylex.props(s.content)}>{bodies[i]}</div>}
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <aside aria-label="Link status" {...stylex.props(s.panel, s.link)}>
                  <LinkScene isLive={isLive} />
                  <div {...stylex.props(s.linkBody)}>
                    <Heading level={2} xstyle={s.linkTitle}>
                      {isLive ? 'Linked' : link === 'arriving' ? 'Linking' : 'Not linked yet'}
                    </Heading>
                    <Monitor isLive={isLive} />
                    <dl {...stylex.props(s.facts)}>
                      {facts.map(([label, value]) => (
                        <div key={label} {...stylex.props(s.fact)}>
                          <dt {...stylex.props(s.factLabel)}>{label}</dt>
                          <dd {...stylex.props(s.factValue, value == null && s.factUnknown)}>
                            {value ?? '–'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </aside>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};