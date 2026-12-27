var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Composer Suite — one message box that decides what is sent, to which model, and where it runs ("Helm").
 *
 * Frame: top bar (52px) | short transcript | composer pinned to the bottom.
 * The composer stacks four parts: the queue tray, attachments, the editor and
 * a control row. Typing / or @ opens a finder that grows upward from it.
 *
 * Sending depends on the agent. While it works, Enter adds to the queue. When
 * it is idle, Enter sends. The hint under the box always says which one applies.
 *
 * Responsive contract:
 * - >=720px: the finder shows a list beside details for the highlighted row.
 * - <720px: the finder is one list. Model and machine buttons shorten to one
 *   word, and attachments scroll sideways.
 *
 * Container policy: the composer is the only raised surface. The queue tray is
 * tucked behind it, and the transcript is plain text.
 *
 * Fixture policy: fixed models, machines, prices and token counts. Uploads and
 * agent steps move on short timers, never on a clock.
 */

import {useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon, type IconType} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {
  AppWindowIcon,
  ArrowUpIcon,
  AtSignIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  FileTextIcon,
  ImageIcon,
  LockIcon,
  MicIcon,
  MonitorIcon,
  PencilIcon,
  PlusIcon,
  RotateCwIcon,
  ServerIcon,
  SlashIcon,
  TerminalIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Model {
  id: string;
  name: string;
  short: string;
  note: string;
  speed: number;
  cost: number;
}

const MODELS: Model[] = [
  {id: 'ultra', name: 'Relay Ultra', short: 'Ultra', note: 'Long tasks with many steps', speed: 1, cost: 4},
  {id: 'pro', name: 'Relay Pro', short: 'Pro', note: 'Everyday coding and review', speed: 3, cost: 2},
  {id: 'flash', name: 'Relay Flash', short: 'Flash', note: 'Quick edits and lookups', speed: 4, cost: 1},
  {id: 'labs', name: 'Relay Labs 1', short: 'Labs 1', note: 'Preview. Results may vary', speed: 2, cost: 3},
];

type Effort = 'low' | 'medium' | 'high';
const EFFORTS: {id: Effort; label: string; note: string}[] = [
  {id: 'low', label: 'Low', note: 'Answers sooner and checks less'},
  {id: 'medium', label: 'Medium', note: 'Checks its work once'},
  {id: 'high', label: 'High', note: 'Tries more than one approach'},
];

interface Machine {
  id: string;
  name: string;
  short: string;
  icon: IconType;
  specs: string;
  price: string;
  takenBy?: string;
}

const MACHINES: Machine[] = [
  {id: 'studio', name: 'Mac Studio', short: 'Studio', icon: TerminalIcon, specs: '12 cores, 64 GB', price: 'Included'},
  {id: 'devbox', name: 'devbox-02', short: 'devbox', icon: ServerIcon, specs: '8 cores, 32 GB', price: 'Included'},
  {id: 'chrome', name: 'Work Chrome', short: 'Chrome', icon: AppWindowIcon, specs: 'Your signed-in tabs', price: 'Included'},
  {id: 'cloud-m', name: 'Cloud medium', short: 'Cloud M', icon: MonitorIcon, specs: '8 cores, 32 GB', price: '$0.42 an hour'},
  {id: 'cloud-xl', name: 'Cloud extra large', short: 'Cloud XL', icon: MonitorIcon, specs: '16 cores, 128 GB', price: '$1.10 an hour', takenBy: 'perf triage'},
];

const WINDOW = 200000;
const CONTEXT: {label: string; tokens: number; compacts: boolean; color: string}[] = [
  {label: 'System and tools', tokens: 12400, compacts: false, color: 'var(--h-1)'},
  {label: 'Files', tokens: 28200, compacts: false, color: 'var(--h-2)'},
  {label: 'Command output', tokens: 51300, compacts: true, color: 'var(--h-3)'},
  {label: 'Messages', tokens: 36100, compacts: true, color: 'var(--color-accent)'},
];
const COMPACTED_TO = 0.18;

interface FinderItem {
  id: string;
  /** What lands in the text, without the trigger character. */
  token: string;
  label: string;
  group: string;
  note: string;
  detail: string;
  sample?: string;
}

const COMMANDS: FinderItem[] = [
  {id: 'compact', token: 'compact', label: 'compact', group: 'Commands', note: 'Free up context', detail: 'Replaces older messages and command output with a short summary. Files you attached stay loaded.', sample: '/compact keep the canary numbers'},
  {id: 'aside', token: 'aside', label: 'aside', group: 'Commands', note: 'Ask without interrupting', detail: 'Answers a side question with everything in this chat available, and leaves the task alone.', sample: '/aside what does the 4.12 config change do?'},
  {id: 'plan', token: 'plan', label: 'plan', group: 'Commands', note: 'Agree on steps first', detail: 'Helm writes its steps and waits for your approval before it changes anything.', sample: '/plan move staging to 50%'},
  {id: 'model', token: 'model', label: 'model', group: 'Commands', note: 'Switch model or effort', detail: 'Opens the model picker. The change applies from your next message.'},
  {id: 'smoke-test', token: 'smoke-test', label: 'smoke-test', group: 'Skills', note: 'Check the main routes', detail: 'Calls 24 gateway routes on staging and compares status, latency and body shape with production.', sample: '/smoke-test after the canary reaches 25%'},
  {id: 'rollback', token: 'rollback', label: 'rollback', group: 'Skills', note: 'Return to the last release', detail: 'Sends all staging traffic back to 4.11.3. Takes about 40 seconds.', sample: '/rollback'},
  {id: 'triage', token: 'triage', label: 'triage', group: 'Skills', note: 'Find the likely cause', detail: 'Reads errors, recent deploys and config changes, then ranks the causes it can support with evidence.', sample: '/triage the 503s since 2 PM'},
];

const MENTIONS: FinderItem[] = [
  {id: 'log', token: 'gateway-canary.log', label: 'gateway-canary.log', group: 'Attached', note: '4.8 MB', detail: 'Live log from the canary. Helm reads the newest lines each time it checks.', sample: '14:32:07  200  /v2/session   41 ms\\n14:32:07  200  /v2/orders    63 ms\\n14:32:08  503  /v2/quotes   900 ms'},
  {id: 'canary', token: 'deploy/canary.yaml', label: 'deploy/canary.yaml', group: 'Files', note: '38 lines', detail: 'Traffic steps and the error limit that stops the rollout.', sample: 'steps: [10, 25, 50, 100]\\npause: 5m\\nstop_when:\\n  error_rate: 0.5%'},
  {id: 'limits', token: 'src/gateway/limits.ts', label: 'src/gateway/limits.ts', group: 'Files', note: '212 lines', detail: 'Rate limits for each client tier. Changed in 4.12.', sample: 'export const LIMITS = {\\n  partner: perMinute(6000),\\n  standard: perMinute(1200),\\n};'},
  {id: 'notes', token: 'docs/release-4.12.md', label: 'docs/release-4.12.md', group: 'Files', note: '64 lines', detail: 'Release notes, known issues and the rollback contact.'},
  {id: 'load', token: 'load-test-0714', label: 'load-test-0714', group: 'Runs', note: 'Passed Jul 14', detail: 'Two hours at 9,000 requests a second. The p95 stayed at 118 ms.'},
];
const TOKENS = new Set([...COMMANDS.map(item => \`/\${item.token}\`), ...MENTIONS.map(item => \`@\${item.token}\`)]);

type FileKind = 'pdf' | 'image' | 'log';
interface Attachment {
  id: string;
  kind: FileKind;
  name: string;
  size: string;
  state: 'ready' | 'sending' | 'failed';
}

const ATTACHED: Attachment[] = [
  {id: 'f1', kind: 'image', name: 'latency-heatmap.png', size: '640 KB', state: 'ready'},
  {id: 'f2', kind: 'pdf', name: 'load-test-plan.pdf', size: '1.2 MB', state: 'ready'},
  {id: 'f3', kind: 'log', name: 'gateway-canary.log', size: '4.8 MB', state: 'failed'},
];
const MORE_FILES: Omit<Attachment, 'id' | 'state'>[] = [
  {kind: 'image', name: 'error-budget.png', size: '310 KB'},
  {kind: 'pdf', name: 'rollback-runbook.pdf', size: '88 KB'},
];

interface Queued {
  id: string;
  text: string;
  state: 'waiting' | 'failed';
}
const QUEUE: Queued[] = [
  {id: 'q1', text: 'When 4.12 is at 100%, post the release notes in #release-ops', state: 'waiting'},
  {id: 'q2', text: 'Attach the rollback runbook to this chat', state: 'failed'},
];

interface Turn {
  id: string;
  who: 'you' | 'agent';
  text: string;
  steps?: {label: string; result: string; isLive?: boolean}[];
}
const TURNS: Turn[] = [
  {id: 't1', who: 'you', text: 'Deploy gateway-api 4.12 to staging. Canary first, please.'},
  {
    id: 't2',
    who: 'agent',
    text: 'The canary is live on 10% of staging traffic. I am watching errors for five minutes before the next step.',
    steps: [
      {label: 'Built gateway-api 4.12.0', result: '2m 11s'},
      {label: 'Sent 10% of traffic to the canary', result: '0.02% errors'},
      {label: 'Watching the error rate', result: '3 of 5 min', isLive: true},
    ],
  },
];

const SPOKEN = 'If anything goes above half a percent, roll back and tell me.';
const START = 'Take the canary to 25% and watch @gateway-canary.log for 503s. Then run /';

const kilo = (n: number) => \`\${(n / 1000).toFixed(1)}K\`;

/** Reads the word under the caret. A leading / or @ makes it a search. */
function triggerAt(text: string, caret: number) {
  const word = /(^|\\s)([/@])([\\w./-]*)$/.exec(text.slice(0, caret));
  return word ? {kind: word[2] as '/' | '@', query: word[3], start: caret - word[3].length - 1} : null;
}

// ============= STYLES =============

const PHONE = '@media (max-width: 719px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Bottle green is Helm's voice: tokens in the text, the send button, the ring. */
const theme = {
  '--color-accent': 'light-dark(#17614A, #7FD1AF)',
  '--color-text-accent': 'light-dark(#125340, #9ADFC3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281D)',
  '--color-accent-muted': 'light-dark(rgba(23, 97, 74, 0.10), rgba(127, 209, 175, 0.15))',
  '--color-background-body': 'light-dark(#F5F6F1, #11130F)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1F1A)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1F1A)',
  '--color-background-popover': 'light-dark(#FFFFFF, #23271F)',
  '--color-text-secondary': 'light-dark(#5A6156, #A9B0A2)',
  '--h-tray': 'light-dark(#E8EBE1, #181B15)',
  '--h-turn': 'light-dark(#E6EAE0, #262A22)',
  '--h-bad': 'light-dark(#A83A22, #F29A82)',
  '--h-bad-wash': 'light-dark(rgba(168, 58, 34, 0.08), rgba(242, 154, 130, 0.12))',
  '--h-1': 'light-dark(#8B9484, #7C8575)',
  '--h-2': 'light-dark(#B98A2F, #D6AE5C)',
  '--h-3': 'light-dark(#4F7FA8, #7DB0DA)',
  '--h-shadow': 'light-dark(rgba(30, 40, 24, 0.10), rgba(0, 0, 0, 0.45))',
} as CSSProperties;

const lift = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});
const sway = stylex.keyframes({'0%': {transform: 'scaleY(0.35)'}, '50%': {transform: 'scaleY(1)'}, '100%': {transform: 'scaleY(0.35)'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  bad: {color: 'var(--h-bad)'},
  accent: {color: 'var(--color-text-accent)'},
  fill: (color: string) => ({backgroundColor: color}),
  wide: (width: string) => ({width}),

  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: {default: 20, [PHONE]: 16}},
  mark: {width: 24, height: 24, flexShrink: 0},
  column: {width: '100%', maxWidth: 808, marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 12}, boxSizing: 'border-box'},

  // ---- transcript ----
  log: {height: '100%', overflowY: 'auto', paddingBlock: 28, boxSizing: 'border-box'},
  turns: {display: 'flex', flexDirection: 'column', gap: 20, paddingInline: {default: 8, [PHONE]: 4}},
  you: {alignSelf: 'flex-end', maxWidth: '84%', paddingBlock: 10, paddingInline: 15, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--h-turn)', fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty', overflowWrap: 'anywhere'},
  agent: {maxWidth: 620, fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty'},
  steps: {listStyle: 'none', margin: 0, marginTop: 14, padding: 0, maxWidth: 460},
  step: {position: 'relative', display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 32, fontSize: '0.875rem', lineHeight: '20px'},
  stepLine: {position: 'absolute', insetInlineStart: 8.25, top: 25, height: 14, width: 1.5, backgroundColor: 'var(--color-border-emphasized)'},
  stepDot: {display: 'grid', placeItems: 'center', width: 18, height: 18, color: 'var(--color-accent)'},

  // ---- composer ----
  dock: {position: 'relative', paddingBottom: {default: 14, [PHONE]: 10}},
  tray: {marginInline: 14, paddingBlock: 4, paddingBottom: 22, marginBottom: -18, borderStartStartRadius: 16, borderStartEndRadius: 16, backgroundColor: 'var(--h-tray)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  trayRow: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, paddingInlineStart: 14, paddingInlineEnd: 4},
  trayDot: {width: 7, height: 7, borderRadius: 4, flexShrink: 0, boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)'},
  trayDotBad: {boxShadow: 'none', backgroundColor: 'var(--h-bad)'},
  trayTools: {display: 'flex', alignItems: 'center', flexShrink: 0},
  card: {position: 'relative', borderRadius: 22, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 8px 28px var(--h-shadow)', ':has(textarea:focus)': '0 0 0 1.5px var(--color-accent), 0 8px 28px var(--h-shadow)'}},

  files: {display: 'flex', gap: 8, paddingInline: 14, paddingTop: 14, overflowX: 'auto', scrollbarWidth: 'none'},
  file: {position: 'relative', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, height: 52, maxWidth: 236, paddingInlineStart: 6, paddingInlineEnd: 34, borderRadius: 12, boxShadow: 'inset 0 0 0 1px var(--color-border)', boxSizing: 'border-box'},
  fileBad: {backgroundColor: 'var(--h-bad-wash)', boxShadow: 'none'},
  thumb: {display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 8, overflow: 'hidden', flexShrink: 0, color: 'var(--color-text-secondary)', backgroundColor: 'var(--h-tray)'},
  fileX: {position: 'absolute', top: 6, insetInlineEnd: 6, display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  link: {color: 'var(--h-bad)', fontWeight: 600, fontSize: '0.8125rem', lineHeight: '18px', textDecorationLine: 'underline', textUnderlineOffset: 2},

  scroller: {maxHeight: 200, overflowY: 'auto', marginTop: 4},
  editor: {position: 'relative', fontSize: '1rem', lineHeight: '26px', fontFamily: 'var(--font-family-body)', letterSpacing: 'normal'},
  mirror: {minHeight: 52, paddingInline: 18, paddingBlock: 10, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', wordBreak: 'normal', boxSizing: 'content-box'},
  field: {position: 'absolute', inset: 0, width: '100%', height: '100%', boxSizing: 'border-box', paddingInline: 18, paddingBlock: 10, margin: 0, borderWidth: 0, outline: 'none', resize: 'none', overflow: 'hidden', backgroundColor: 'transparent', color: 'transparent', caretColor: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', letterSpacing: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', wordBreak: 'normal', '::placeholder': {color: 'var(--color-text-secondary)'}},
  token: {color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)', borderRadius: 5, boxShadow: '0 0 0 2px var(--color-accent-muted)'},
  typing: {color: 'var(--color-text-accent)'},

  controls: {display: 'flex', alignItems: 'center', gap: {default: 4, [PHONE]: 0}, paddingInline: 10, paddingBottom: 10, paddingTop: 4},
  pick: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, paddingInline: {default: 10, [PHONE]: 7}, borderRadius: 'var(--radius-full)', fontWeight: 500, whiteSpace: 'nowrap', minWidth: 0, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', '[aria-expanded=true]': 'var(--color-overlay-hover)'}},
  ringTap: {display: 'inline-flex', alignItems: 'center', gap: 7, height: 32, paddingInline: {default: 9, [PHONE]: 6}, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  send: {display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, marginInlineStart: 4, borderRadius: 'var(--radius-full)', color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', outlineOffset: 2, opacity: {default: 1, ':disabled': 0.4}, cursor: {default: 'pointer', ':disabled': 'default'}},
  hint: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 24, marginTop: 8, textAlign: 'center'},

  // ---- voice ----
  voice: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 72, paddingInlineStart: 18, paddingInlineEnd: 12},
  wave: {display: 'flex', alignItems: 'center', gap: 3, height: 36, flexGrow: 1, flexBasis: 0, minWidth: 0, overflow: 'hidden'},
  waveBar: {width: 3, flexShrink: 0, borderRadius: 2, backgroundColor: 'var(--color-accent)', animationName: {default: sway, [CALM]: 'none'}, animationDuration: '900ms', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  beat: (height: string, delay: string) => ({height, animationDelay: delay}),

  // ---- finder ----
  finder: {position: 'absolute', insetInline: {default: 24, [PHONE]: 12}, bottom: '100%', marginBottom: 8, zIndex: 2, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, height: {default: 306, [PHONE]: 'auto'}, maxHeight: {default: 306, [PHONE]: 272}, overflow: 'hidden', borderRadius: 18, backgroundColor: 'var(--color-background-popover)', boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 12px 36px var(--h-shadow)', animationName: {default: lift, [CALM]: 'none'}, animationDuration: '180ms', animationTimingFunction: EASE},
  list: {overflowY: 'auto', maxHeight: {default: 306, [PHONE]: 272}, padding: 6, boxSizing: 'border-box'},
  group: {paddingInline: 10, paddingTop: 8, paddingBottom: 4, fontSize: '0.75rem', lineHeight: '16px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  option: {display: 'flex', alignItems: 'baseline', gap: 10, minHeight: 34, paddingInline: 10, paddingBlock: 7, boxSizing: 'border-box', borderRadius: 10, cursor: 'pointer'},
  optionOn: {backgroundColor: 'var(--color-accent-muted)'},
  optionName: {fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1, minWidth: 0},
  optionNote: {marginInlineStart: 'auto', textAlign: 'end', flexShrink: 0},
  detail: {display: {default: 'flex', [PHONE]: 'none'}, flexDirection: 'column', gap: 10, padding: 20, borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)', overflow: 'hidden'},
  sample: {margin: 0, padding: 12, borderRadius: 10, backgroundColor: 'var(--h-tray)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '18px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  keys: {display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto'},
  none: {padding: 20, color: 'var(--color-text-secondary)'},

  // ---- pickers ----
  picker: {display: 'flex', flexDirection: 'column'},
  heads: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 40px 40px 18px', columnGap: 12, paddingInline: 10, paddingBottom: 4, fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)'},
  model: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 40px 40px 18px', alignItems: 'center', columnGap: 12, paddingInline: 10, paddingBlock: 7, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  machine: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto 18px', alignItems: 'center', columnGap: 12, width: '100%', paddingInline: 10, paddingBlock: 7, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)', ':disabled': 'transparent'}, cursor: {default: 'pointer', ':disabled': 'default'}},
  block: {display: 'block'},
  section: {marginTop: 10, paddingTop: 14, paddingInline: 10, paddingBottom: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 10},
  stack: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--h-tray)'},
  legend: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 26},
  swatch: {width: 10, height: 10, borderRadius: 3},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles; ref?: React.Ref<HTMLButtonElement>}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

/** Solid, so it reads as stop and not as an empty checkbox. */
const StopGlyph: IconType = props => (
  <svg viewBox="0 0 24 24" {...props}>
    <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
  </svg>
);

function HelmMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" style={{stroke: 'var(--color-accent)'}} strokeWidth="2" strokeLinecap="round" {...stylex.props(s.mark)}>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 1.8v20.4M1.8 12h20.4M4.8 4.8l14.4 14.4M19.2 4.8 4.8 19.2" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.2" style={{fill: 'var(--color-background-body)'}} />
    </svg>
  );
}

/** Four rising bars, filled to the level. Reads faster than a number for "slower, cheaper". */
function Level({value, label}: {value: number; label: string}) {
  return (
    <svg width="26" height="14" viewBox="0 0 26 14" role="img" aria-label={\`\${label} \${value} of 4\`}>
      {[1, 2, 3, 4].map(n => (
        <rect key={n} x={(n - 1) * 7} y={14 - (4 + n * 2.5)} width="5" height={4 + n * 2.5} rx="1.5" style={{fill: n <= value ? 'var(--color-accent)' : 'var(--color-border-emphasized)'}} />
      ))}
    </svg>
  );
}

function ContextRing({share}: {share: number}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{transform: 'rotate(-90deg)', flexShrink: 0}}>
      <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" style={{stroke: 'var(--color-border-emphasized)'}} />
      <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" strokeLinecap="round" pathLength="100" strokeDasharray={\`\${share} 100\`} style={{stroke: 'var(--color-accent)', transition: 'stroke-dasharray 500ms'}} />
    </svg>
  );
}

function Heatmap() {
  const rows = [
    [1, 1, 2, 2, 1, 1],
    [1, 2, 3, 4, 2, 1],
    [2, 3, 5, 5, 3, 2],
    [1, 2, 4, 5, 4, 2],
    [1, 1, 2, 3, 2, 1],
  ];
  return (
    <svg width="40" height="40" viewBox="0 0 42 40" aria-hidden="true">
      {rows.map((row, y) => row.map((heat, x) => <rect key={\`\${x}-\${y}\`} x={x * 7} y={y * 8} width="7" height="8" style={{fill: 'var(--h-2)'}} opacity={heat * 0.19} />))}
    </svg>
  );
}

function FileTile({file, onRemove, onRetry}: {file: Attachment; onRemove: () => void; onRetry: () => void}) {
  return (
    <li {...stylex.props(s.file, file.state === 'failed' && s.fileBad)}>
      <span {...stylex.props(s.thumb, file.state === 'failed' && s.bad)}>
        {file.state === 'sending' ? <Spinner size="sm" aria-label="Uploading" /> : file.kind === 'image' ? <Heatmap /> : <Icon icon={file.state === 'failed' ? CircleAlertIcon : FileTextIcon} size="md" color="inherit" />}
      </span>
      <span style={{minWidth: 0}}>
        <span {...stylex.props(s.block, s.truncate, s.strong)} style={{fontSize: '0.8125rem', lineHeight: '18px'}}>
          {file.name}
        </span>
        {file.state === 'failed' ? (
          <span {...stylex.props(s.small, s.bad)}>
            Upload failed.{' '}
            <Tap xstyle={s.link} onClick={onRetry} aria-label={\`Retry \${file.name}\`}>
              Retry
            </Tap>
          </span>
        ) : (
          <span {...stylex.props(s.small)}>{file.state === 'sending' ? 'Uploading' : file.size}</span>
        )}
      </span>
      <Tap xstyle={s.fileX} aria-label={\`Remove \${file.name}\`} onClick={onRemove}>
        <Icon icon={XIcon} size="xsm" color="inherit" />
      </Tap>
    </li>
  );
}

/** Repeats the draft behind a transparent textarea so commands and files can be colored in place. */
function Mirror({text, trigger}: {text: string; trigger: ReturnType<typeof triggerAt>}) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const part of text.split(/(\\s+)/)) {
    const bare = part.replace(/[.,!?]+$/, '');
    const isTyping = trigger !== null && at === trigger.start && !TOKENS.has(bare);
    parts.push(
      TOKENS.has(bare) ? (
        <span key={at}>
          <span {...stylex.props(s.token)}>{bare}</span>
          {part.slice(bare.length)}
        </span>
      ) : isTyping ? (
        <span key={at} {...stylex.props(s.typing)}>
          {part}
        </span>
      ) : (
        part
      ),
    );
    at += part.length;
  }
  return (
    <div aria-hidden="true" {...stylex.props(s.mirror)}>
      {parts}
      {'\\u200b'}
    </div>
  );
}

function Finder({kind, items, index, onIndex, onPick}: {kind: '/' | '@'; items: FinderItem[]; index: number; onIndex: (index: number) => void; onPick: (item: FinderItem) => void}) {
  const active = items[index];
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block: 'nearest'});
  }, [index]);
  return (
    <div {...stylex.props(s.finder)} onMouseDown={event => event.preventDefault()}>
      <div ref={list} id="finder" role="listbox" aria-label={kind === '/' ? 'Commands and skills' : 'Files and runs'} {...stylex.props(s.list)}>
        {items.length === 0 && <div {...stylex.props(s.none)}>{kind === '/' ? 'No command or skill matches' : 'No file or run matches'}</div>}
        {items.map((item, i) => (
          <div key={item.id} role="presentation">
            {item.group !== items[i - 1]?.group && (
              <div role="presentation" {...stylex.props(s.group)}>
                {item.group}
              </div>
            )}
            <div id={\`finder-\${item.id}\`} role="option" aria-selected={i === index} onMouseMove={() => i !== index && onIndex(i)} onClick={() => onPick(item)} {...stylex.props(s.option, i === index && s.optionOn)}>
              <span {...stylex.props(s.optionName)}>
                <span {...stylex.props(s.accent)}>{kind === '/' ? '/' : ''}</span>
                {item.label}
              </span>
              <span {...stylex.props(s.small, s.optionNote)}>{item.note}</span>
            </div>
          </div>
        ))}
      </div>
      {active && (
        <div {...stylex.props(s.detail)}>
          <Heading level={4} accessibilityLevel={3} maxLines={1}>
            {active.label}
          </Heading>
          <span style={{textWrap: 'pretty'}}>{active.detail}</span>
          {active.sample && <pre {...stylex.props(s.sample)}>{active.sample}</pre>}
          <span {...stylex.props(s.keys, s.small)}>
            <Kbd keys="enter" /> to insert
          </span>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function AiChatComposerSuite() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [turns, setTurns] = useState(TURNS);
  const [agent, setAgent] = useState<'working' | 'stopping' | 'idle'>('working');
  const [queue, setQueue] = useState(QUEUE);
  const [files, setFiles] = useState(ATTACHED);
  const [draft, setDraft] = useState(START);
  const [caret, setCaret] = useState(START.length);
  const [isShut, setShut] = useState(false);
  const [index, setIndex] = useState(0);
  const [isListening, setListening] = useState(false);
  const [modelId, setModelId] = useState('pro');
  const [effort, setEffort] = useState<Effort>('medium');
  const [isThinking, setThinking] = useState(true);
  const [machineId, setMachineId] = useState('studio');
  const [isCompacted, setCompacted] = useState(false);
  const [isModelOpen, setModelOpen] = useState(false);
  const [isMachineOpen, setMachineOpen] = useState(false);
  const [isContextOpen, setContextOpen] = useState(false);
  const [isForceOpen, setForceOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));
  const makeId = (prefix: string) => \`\${prefix}-\${nextId.current++}\`;

  const model = MODELS.find(item => item.id === modelId) ?? MODELS[0];
  const machine = MACHINES.find(item => item.id === machineId) ?? MACHINES[0];
  const context = CONTEXT.map(part => ({...part, tokens: isCompacted && part.compacts ? Math.round(part.tokens * COMPACTED_TO) : part.tokens}));
  const used = context.reduce((sum, part) => sum + part.tokens, 0);
  const share = Math.round((used / WINDOW) * 100);

  const trigger = triggerAt(draft, caret);
  const found = useMemo(() => {
    if (!trigger) return [];
    const query = trigger.query.toLowerCase();
    return (trigger.kind === '/' ? COMMANDS : MENTIONS).filter(item => \`\${item.label} \${item.note}\`.toLowerCase().includes(query));
  }, [trigger?.kind, trigger?.query]);
  const isExact = trigger !== null && TOKENS.has(\`\${trigger.kind}\${trigger.query}\`);
  const isFinderOpen = trigger !== null && !isShut && !isListening && !isExact && !isModelOpen && !isMachineOpen && !isContextOpen;

  useEffect(() => setIndex(0), [trigger?.kind, trigger?.query]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) {
        setShut(true);
      }
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  useEffect(() => {
    if (turns.length > TURNS.length) {
      log.current?.scrollTo({top: log.current.scrollHeight, behavior: 'smooth'});
    }
  }, [turns.length]);

  const write = (text: string, at = text.length) => {
    setDraft(text);
    setCaret(at);
    setShut(false);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, at);
    });
  };
  const insert = (text: string) => {
    const before = draft.slice(0, caret);
    const lead = before === '' || /\\s$/.test(before) ? '' : ' ';
    write(before + lead + text + draft.slice(caret), before.length + lead.length + text.length);
  };
  const pick = (item: FinderItem) => {
    if (!trigger) return;
    const before = draft.slice(0, trigger.start);
    if (item.id === 'model') {
      write(before + draft.slice(caret), before.length);
      setModelOpen(true);
      return;
    }
    const text = \`\${trigger.kind}\${item.token} \`;
    write(before + text + draft.slice(caret), before.length + text.length);
  };

  const post = (text: string) => {
    setTurns(now => [...now, {id: makeId('t'), who: 'you', text}]);
    if (text.startsWith('/compact')) {
      setCompacted(true);
    }
    setAgent('working');
    later(() => {
      setTurns(now => [...now, {id: makeId('t'), who: 'agent', text: text.startsWith('/compact') ? 'Older messages and command output are now a summary. The canary numbers are in it.' : \`On it, using \${model.name} on \${machine.name}.\`}]);
    }, 1000);
  };
  const clear = () => {
    write('');
    setFiles([]);
  };
  const text = draft.trim();
  const canSend = text !== '' && text !== '/' && !files.some(file => file.state !== 'ready');
  const submit = () => {
    if (!canSend) return;
    if (agent === 'idle') {
      post(text);
    } else {
      setQueue([...queue, {id: makeId('q'), text, state: 'waiting'}]);
    }
    clear();
  };
  const stop = () => {
    setAgent('stopping');
    later(() => {
      setForceOpen(false);
      setAgent(now => (now === 'stopping' ? 'idle' : now));
    }, 5000);
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (isFinderOpen && found.length > 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setIndex((index + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        pick(found[Math.min(index, found.length - 1)]);
        return;
      }
    }
    if (event.key === 'Escape' && isFinderOpen) {
      event.preventDefault();
      setShut(true);
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const upload = (file: Omit<Attachment, 'id' | 'state'>) => {
    const id = makeId('f');
    setFiles(now => [...now, {...file, id, state: 'sending'}]);
    later(() => setFiles(now => now.map(item => (item.id === id ? {...item, state: 'ready'} : item))), 1400);
  };
  const retryFile = (id: string) => {
    setFiles(now => now.map(item => (item.id === id ? {...item, state: 'sending'} : item)));
    later(() => setFiles(now => now.map(item => (item.id === id ? {...item, state: 'ready'} : item))), 1400);
  };
  const dropFromQueue = (id: string) => setQueue(now => now.filter(item => item.id !== id));

  const blocked = files.find(file => file.state === 'failed');
  const waitingFile = files.find(file => file.state === 'sending');
  const hint = isListening
    ? 'Listening. Done adds the words to your message.'
    : text !== '' && blocked
      ? \`Retry or remove \${blocked.name} before sending\`
      : text !== '' && waitingFile
        ? \`Waiting for \${waitingFile.name}\`
        : agent === 'idle'
          ? 'Enter sends'
          : 'Helm is working, so Enter adds to the queue';

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <HelmMark />
              <span {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Gateway 4.12 to staging
                </Heading>
              </span>
              <span {...stylex.props(s.small)} role="status">
                {agent === 'working' ? 'Working' : agent === 'stopping' ? 'Stopping' : 'Idle'}
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div ref={log} role="log" aria-label="Conversation" tabIndex={0} {...stylex.props(s.log)}>
              <div {...stylex.props(s.column)}>
                <div {...stylex.props(s.turns)}>
                  {turns.map(turn => (
                    <div key={turn.id} {...stylex.props(turn.who === 'you' ? s.you : s.agent)}>
                      {turn.text}
                      {turn.steps && (
                        <ul {...stylex.props(s.steps)}>
                          {turn.steps.map((step, i) => {
                            const isLive = step.isLive && agent !== 'idle';
                            return (
                              <li key={step.label} {...stylex.props(s.step)}>
                                <span {...stylex.props(s.stepDot, step.isLive && !isLive && s.quiet)}>{isLive ? <Spinner size="sm" aria-label="In progress" /> : <Icon icon={step.isLive ? StopGlyph : CheckIcon} size={step.isLive ? 'xsm' : 'sm'} color="inherit" />}</span>
                                {i < (turn.steps?.length ?? 0) - 1 && <span {...stylex.props(s.stepLine)} />}
                                <span>{step.label}</span>
                                <span {...stylex.props(s.small)}>{step.isLive && !isLive ? 'Stopped' : step.result}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={0} hasDivider={false}>
            <div ref={dock} {...stylex.props(s.column, s.dock)}>
              {isFinderOpen && trigger && <Finder kind={trigger.kind} items={found} index={Math.min(index, Math.max(0, found.length - 1))} onIndex={setIndex} onPick={pick} />}

              {queue.length > 0 && (
                <ul aria-label="Queued messages" {...stylex.props(s.tray)} style={{listStyle: 'none', marginTop: 0, paddingInline: 0}}>
                  {queue.map(item => (
                    <li key={item.id} {...stylex.props(s.trayRow)}>
                      <span {...stylex.props(s.trayDot, item.state === 'failed' && s.trayDotBad)} />
                      <span {...stylex.props(s.grow, s.truncate)} title={item.text}>
                        {item.text}
                      </span>
                      <span {...stylex.props(s.trayTools)}>
                        {item.state === 'failed' ? (
                          <Button
                            label="Not sent. Retry"
                            size="sm"
                            variant="ghost"
                            icon={<Icon icon={RotateCwIcon} size="xsm" color="error" />}
                            isIconOnly={isPhone}
                            onClick={() => setQueue(queue.map(other => (other.id === item.id ? {...other, state: 'waiting'} : other)))}
                          />
                        ) : (
                          !isPhone && (
                            <Button
                              label="Send now"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                dropFromQueue(item.id);
                                post(item.text);
                              }}
                            />
                          )
                        )}
                        <IconButton
                          label={\`Edit: \${item.text}\`}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={PencilIcon} size="xsm" />}
                          onClick={() => {
                            dropFromQueue(item.id);
                            write(item.text);
                          }}
                        />
                        <IconButton label={\`Remove: \${item.text}\`} size="sm" variant="ghost" icon={<Icon icon={XIcon} size="xsm" />} onClick={() => dropFromQueue(item.id)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div {...stylex.props(s.card)}>
                {files.length > 0 && (
                  <ul aria-label="Attachments" {...stylex.props(s.files)} style={{listStyle: 'none', margin: 0, paddingBlockEnd: 0}}>
                    {files.map(file => (
                      <FileTile key={file.id} file={file} onRemove={() => setFiles(files.filter(other => other.id !== file.id))} onRetry={() => retryFile(file.id)} />
                    ))}
                  </ul>
                )}

                {isListening ? (
                  <div {...stylex.props(s.voice)}>
                    <span {...stylex.props(s.wave)} role="img" aria-label="Listening">
                      {Array.from({length: isPhone ? 44 : 112}, (_, i) => (
                        <span key={i} {...stylex.props(s.waveBar, s.beat(\`\${22 + ((i * 37) % 71)}%\`, \`\${-((i * 83) % 900)}ms\`))} />
                      ))}
                    </span>
                    <Button label="Cancel" variant="ghost" onClick={() => setListening(false)} />
                    <Button
                      label="Done"
                      variant="primary"
                      onClick={() => {
                        setListening(false);
                        write(\`\${draft.replace(/\\s*\\/$/, '').trim()} \${SPOKEN}\`.trim());
                      }}
                    />
                  </div>
                ) : (
                  <div {...stylex.props(s.scroller)}>
                    <div {...stylex.props(s.editor)}>
                      <Mirror text={draft} trigger={trigger} />
                      <textarea
                        ref={field}
                        aria-label="Message Helm"
                        role="combobox"
                        aria-expanded={isFinderOpen}
                        aria-controls="finder"
                        aria-autocomplete="list"
                        aria-activedescendant={isFinderOpen && found[index] ? \`finder-\${found[index].id}\` : undefined}
                        placeholder="Ask Helm, or type / for commands and @ for files"
                        value={draft}
                        spellCheck={false}
                        onChange={event => {
                          setDraft(event.target.value);
                          setCaret(event.target.selectionStart);
                          setShut(false);
                        }}
                        onSelect={event => setCaret(event.currentTarget.selectionStart)}
                        onKeyDown={onKey}
                        {...stylex.props(s.field)}
                      />
                    </div>
                  </div>
                )}

                <div {...stylex.props(s.controls)}>
                  <DropdownMenu
                    button={{label: 'Add', variant: 'ghost', isIconOnly: true, icon: <Icon icon={PlusIcon} size="sm" />}}
                    hasChevron={false}
                    placement="above"
                    menuWidth={240}
                    items={[
                      {id: 'image', label: 'Image', icon: ImageIcon, onClick: () => upload(MORE_FILES[0])},
                      {id: 'file', label: 'Document', icon: FileTextIcon, onClick: () => upload(MORE_FILES[1])},
                      {type: 'divider'},
                      {id: 'mention', label: 'Mention a file', icon: AtSignIcon, onClick: () => insert('@')},
                      {id: 'command', label: 'Run a command', icon: SlashIcon, onClick: () => insert('/')},
                    ]}
                  />
                  <IconButton label="Dictate" tooltip="Dictate" variant="ghost" aria-pressed={isListening} icon={<Icon icon={MicIcon} size="sm" />} onClick={() => setListening(!isListening)} />

                  <Popover
                    isOpen={isModelOpen}
                    onOpenChange={setModelOpen}
                    placement="above"
                    alignment="start"
                    width={340}
                    padding={2}
                    label="Model"
                    content={
                      <div {...stylex.props(s.picker)}>
                        <div aria-hidden="true" {...stylex.props(s.heads)} style={{paddingTop: 6}}>
                          <span>Model</span>
                          <span>Speed</span>
                          <span>Cost</span>
                        </div>
                        {MODELS.map(item => (
                          <Tap key={item.id} xstyle={s.model} aria-pressed={item.id === modelId} onClick={() => setModelId(item.id)}>
                            <span>
                              <span {...stylex.props(s.block, s.strong)}>{item.name}</span>
                              <span {...stylex.props(s.block, s.small)}>{item.note}</span>
                            </span>
                            <Level value={item.speed} label="Speed" />
                            <Level value={item.cost} label="Cost" />
                            <span {...stylex.props(s.accent)}>{item.id === modelId && <Icon icon={CheckIcon} size="sm" color="inherit" />}</span>
                          </Tap>
                        ))}
                        <div {...stylex.props(s.section)}>
                          <SegmentedControl label="Effort" layout="fill" size="sm" value={effort} onChange={next => setEffort(next as Effort)}>
                            {EFFORTS.map(item => (
                              <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                            ))}
                          </SegmentedControl>
                          <span {...stylex.props(s.small)}>{EFFORTS.find(item => item.id === effort)?.note}</span>
                          <Switch label="Show its thinking" labelPosition="start" labelSpacing="spread" value={isThinking} onChange={setThinking} />
                        </div>
                      </div>
                    }>
                    <Tap xstyle={s.pick}>
                      <span>{isPhone ? model.short : model.name}</span>
                      {!isPhone && <span {...stylex.props(s.quiet)}>{EFFORTS.find(item => item.id === effort)?.label}</span>}
                      <Icon icon={ChevronDownIcon} size="xsm" color="secondary" />
                    </Tap>
                  </Popover>

                  <Popover
                    isOpen={isMachineOpen}
                    onOpenChange={setMachineOpen}
                    placement="above"
                    alignment="start"
                    width={340}
                    padding={2}
                    label="Runs on"
                    content={
                      <div {...stylex.props(s.picker)}>
                        <div {...stylex.props(s.heads)} style={{display: 'block', paddingTop: 6}}>
                          Runs on
                        </div>
                        {MACHINES.map(item => (
                          <Tap
                            key={item.id}
                            xstyle={[s.machine, item.takenBy !== undefined && s.quiet]}
                            disabled={item.takenBy !== undefined}
                            aria-pressed={item.id === machineId}
                            onClick={() => {
                              setMachineId(item.id);
                              setMachineOpen(false);
                            }}>
                            <Icon icon={item.icon} size="sm" color="secondary" />
                            <span style={{minWidth: 0}}>
                              <span {...stylex.props(s.block, s.strong)}>{item.name}</span>
                              <span {...stylex.props(s.block, s.small)}>{item.takenBy ? \`In use by \${item.takenBy}\` : item.specs}</span>
                            </span>
                            <span {...stylex.props(s.small, s.num)}>{item.price}</span>
                            <span {...stylex.props(s.accent)}>{item.takenBy ? <Icon icon={LockIcon} size="xsm" color="secondary" /> : item.id === machineId && <Icon icon={CheckIcon} size="sm" color="inherit" />}</span>
                          </Tap>
                        ))}
                      </div>
                    }>
                    <Tap xstyle={s.pick} aria-label={\`Runs on \${machine.name}\`}>
                      <Icon icon={machine.icon} size="sm" color="secondary" />
                      <span>{isPhone ? machine.short : machine.name}</span>
                      <Icon icon={ChevronDownIcon} size="xsm" color="secondary" />
                    </Tap>
                  </Popover>

                  <span {...stylex.props(s.grow)} />

                  <Popover
                    isOpen={isContextOpen}
                    onOpenChange={setContextOpen}
                    placement="above"
                    alignment="end"
                    width={296}
                    padding={4}
                    label="Context"
                    content={
                      <div>
                        <div {...stylex.props(s.strong, s.num)}>{kilo(used)} of 200K tokens</div>
                        <div {...stylex.props(s.stack)} style={{marginBlock: 12}}>
                          {context.map(part => (
                            <span key={part.label} {...stylex.props(s.fill(part.color), s.wide(\`\${(part.tokens / WINDOW) * 100}%\`))} />
                          ))}
                        </div>
                        {context.map(part => (
                          <div key={part.label} {...stylex.props(s.legend)}>
                            <span {...stylex.props(s.swatch, s.fill(part.color))} />
                            <span>{part.label}</span>
                            <span {...stylex.props(s.num, s.quiet)}>{kilo(part.tokens)}</span>
                          </div>
                        ))}
                        <div style={{marginTop: 14}}>
                          <Button label={isCompacted ? 'Compacted' : 'Compact now'} width="100%" isDisabled={isCompacted} onClick={() => setCompacted(true)} />
                        </div>
                      </div>
                    }>
                    <Tap xstyle={s.ringTap} aria-label={\`Context \${share}% full\`}>
                      <ContextRing share={share} />
                      {!isPhone && \`\${share}%\`}
                    </Tap>
                  </Popover>

                  {agent === 'working' && <IconButton label="Stop" tooltip="Stop" variant="ghost" icon={<Icon icon={StopGlyph} size="sm" />} onClick={stop} />}
                  {agent === 'stopping' && (isPhone ? <IconButton label="Force stop" variant="ghost" icon={<Icon icon={StopGlyph} size="sm" color="error" />} onClick={() => setForceOpen(true)} /> : <Button label="Force stop" variant="ghost" size="sm" onClick={() => setForceOpen(true)} />)}
                  <Tap xstyle={s.send} aria-label={agent === 'idle' ? 'Send' : 'Add to queue'} title={agent === 'idle' ? 'Send' : 'Add to queue'} disabled={!canSend} onClick={submit}>
                    <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
                  </Tap>
                </div>
              </div>
              <div {...stylex.props(s.hint, s.small, blocked && text !== '' && !isListening && s.bad)} role="status">
                {hint}
              </div>
            </div>
          </LayoutFooter>
        }
      />
      <AlertDialog
        isOpen={isForceOpen}
        onOpenChange={setForceOpen}
        title="Force stop the deploy?"
        description="Helm is finishing its current check. Stopping now leaves the canary on 10% of staging traffic, and nobody will be watching it."
        actionLabel="Force stop"
        cancelLabel="Keep waiting"
        actionVariant="destructive"
        onAction={() => {
          setForceOpen(false);
          setAgent('idle');
        }}
      />
    </div>
  );
}
`;export{e as default};