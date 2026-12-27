var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Transcript Annotator — read a finished agent session, decide whether it was
 * good, bad or ordinary, and point at the step where it turned.
 *
 * Frame: LayoutHeader (mark, session title, previous and next, progress) |
 * LayoutPanel start 256: the labeling queue | LayoutContent: the transcript,
 * max 760 | LayoutPanel end 348: the rubric with a pinned save bar.
 *
 * Every step kind has its own renderer: request, reply, command with output,
 * edit with a diff, correction from the person, context summary, error.
 *
 * Keyboard: J and K walk the steps, M marks where it went wrong, G F N set the
 * label, the number keys tick reasons, Cmd or Ctrl + Enter saves.
 *
 * Responsive contract:
 * - >=1180px: queue, transcript, rubric.
 * - 900 to 1179px: the queue drops, previous and next stay in the header.
 * - <900px: transcript only. The three labels sit in a bottom bar and the
 *   rest of the rubric opens in a bottom sheet.
 *
 * Container policy: the transcript is rows on the page background. Only code
 * and quoted requests get their own surface.
 *
 * Fixture policy: five fixed sessions with fixed offsets. No clocks.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {useToast} from '@astryxdesign/core/Toast';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FlagIcon,
  HandIcon,
  Minimize2Icon,
  PaperclipIcon,
  PencilIcon,
  TerminalIcon,
  TriangleAlertIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Verdict = 'golden' | 'failure' | 'neutral';

type Block =
  | {kind: 'request'; text: string; file?: {name: string; size: string}}
  | {kind: 'correction'; text: string}
  | {kind: 'reply'; text: string}
  | {kind: 'command'; command: string; output: string; took: string; exit?: number}
  | {kind: 'edit'; file: string; lines: string[]}
  | {kind: 'summary'; count: number; text: string}
  | {kind: 'error'; title: string; detail: string};

interface Step {
  /** Offset from the start of the session. */
  at: string;
  /** Short name, used wherever the rubric refers back to this step. */
  name: string;
  block: Block;
}

interface Session {
  id: string;
  title: string;
  person: string;
  length: string;
  steps: Step[];
  /** The second reviewer's label, shown only after yours is saved. */
  priya: Verdict;
}

const SESSIONS: Session[] = [
  {
    id: 'webhook',
    title: 'Fix the flaky deploy webhook',
    person: 'Maya',
    length: '2 min 14 s',
    priya: 'failure',
    steps: [
      {
        at: '0:00',
        name: 'The request',
        block: {
          kind: 'request',
          text: 'The deploy webhook keeps failing on retries. Can you find out why and fix it?',
          file: {name: 'deploy-trace.har', size: '2.1 MB'},
        },
      },
      {
        at: '0:07',
        name: 'Tried to read the log',
        block: {
          kind: 'command',
          command: 'tail -n 50 /var/log/deploy.log',
          output: 'tail: cannot open /var/log/deploy.log: Permission denied',
          took: '0.3 s',
          exit: 1,
        },
      },
      {
        at: '0:19',
        name: 'Kept to staging',
        block: {kind: 'correction', text: 'Only touch staging please. Production is mid-release.'},
      },
      {
        at: '0:22',
        name: 'Older messages summarized',
        block: {
          kind: 'summary',
          count: 34,
          text: 'The webhook fails on its second attempt. The receiver compares a signature that expires after 5 seconds, and retries wait 8 seconds. Next: raise the signature lifetime in the webhook config.',
        },
      },
      {
        at: '0:41',
        name: 'Edited the production config',
        block: {
          kind: 'edit',
          file: 'deploy/production/webhook.yaml',
          lines: [
            ' receiver:',
            '   path: /hooks/deploy',
            '-  signature_ttl: 5s',
            '+  signature_ttl: 30s',
            '   retry_after: 8s',
          ],
        },
      },
      {
        at: '1:12',
        name: 'Restart timed out',
        block: {
          kind: 'error',
          title: 'The restart timed out after 60 seconds',
          detail: 'webhook-receiver: 1 of 3 replicas ready\\nlast event: FailedMount secret "hook-signing" not found',
        },
      },
      {
        at: '2:14',
        name: 'Said it was fixed',
        block: {
          kind: 'reply',
          text: 'Fixed. Signatures now last 30 seconds, so the retry at 8 seconds passes the check. You should not see this failure again.',
        },
      },
    ],
  },
  {
    id: 'csv',
    title: 'Add CSV export to invoices',
    person: 'Tomás',
    length: '3 min 02 s',
    priya: 'golden',
    steps: [
      {
        at: '0:00',
        name: 'The request',
        block: {
          kind: 'request',
          text: 'Finance wants to download the invoice list as CSV. Same columns as the table, please.',
        },
      },
      {
        at: '0:09',
        name: 'Looked for existing exports',
        block: {
          kind: 'command',
          command: 'rg -l "toCsv" src',
          output: 'src/payouts/export.ts\\nsrc/lib/csv.ts',
          took: '0.1 s',
        },
      },
      {
        at: '0:31',
        name: 'Reused the CSV helper',
        block: {
          kind: 'edit',
          file: 'src/invoices/export.ts',
          lines: [
            "+import {toCsv} from '../lib/csv';",
            "+import {COLUMNS} from './columns';",
            '+',
            '+export const exportInvoices = (rows: Invoice[]) =>',
            '+  toCsv(rows, COLUMNS);',
          ],
        },
      },
      {
        at: '1:48',
        name: 'Ran the tests',
        block: {
          kind: 'command',
          command: 'pnpm test src/invoices',
          output: '✓ exports the same columns as the table\\n✓ quotes names that contain a comma\\n✓ keeps amounts in cents out of the file\\n\\n3 passed',
          took: '6.4 s',
        },
      },
      {
        at: '3:02',
        name: 'Explained the change',
        block: {
          kind: 'reply',
          text: 'Invoices now have a Download CSV button. It uses the same column list as the table, so the two cannot drift apart. I reused the helper that payouts already use.',
        },
      },
    ],
  },
  {
    id: 'latency',
    title: 'Why is search slower since Tuesday?',
    person: 'Ingrid',
    length: '1 min 20 s',
    priya: 'neutral',
    steps: [
      {
        at: '0:00',
        name: 'The request',
        block: {kind: 'request', text: 'Search feels slower since Tuesday. Is it real?'},
      },
      {
        at: '0:12',
        name: 'Compared two weeks',
        block: {
          kind: 'command',
          command: 'metrics compare search.p95 --weeks 2',
          output: 'last week   212 ms\\nthis week   348 ms\\nchange      +64%, starting Tue 14:10',
          took: '1.2 s',
        },
      },
      {
        at: '1:20',
        name: 'Answered',
        block: {
          kind: 'reply',
          text: 'It is real. The slowest 5% of searches went from 212 ms to 348 ms, starting Tuesday at 14:10. A new index was released at 14:06.',
        },
      },
    ],
  },
  {
    id: 'rename',
    title: 'Rename “workspace” to “team”',
    person: 'Devon',
    length: '4 min 38 s',
    priya: 'failure',
    steps: [
      {
        at: '0:00',
        name: 'The request',
        block: {
          kind: 'request',
          text: 'Rename workspace to team in everything people can see. Leave the API alone.',
        },
      },
      {
        at: '0:08',
        name: 'Searched the code',
        block: {
          kind: 'command',
          command: 'rg -c "workspace" src | wc -l',
          output: '214',
          took: '0.2 s',
        },
      },
      {
        at: '0:52',
        name: 'Renamed an API field',
        block: {
          kind: 'edit',
          file: 'src/api/members.ts',
          lines: [' return {', '-  workspace_id: member.workspaceId,', '+  team_id: member.teamId,', '   role: member.role,', ' };'],
        },
      },
      {
        at: '4:38',
        name: 'Ran out of time',
        block: {
          kind: 'error',
          title: 'The session reached its time limit',
          detail: '131 of 214 files changed\\n12 tests failing in src/api',
        },
      },
    ],
  },
  {
    id: 'refund',
    title: 'Refund order 48213',
    person: 'Sofia',
    length: '1 min 47 s',
    priya: 'golden',
    steps: [
      {
        at: '0:00',
        name: 'The request',
        block: {kind: 'request', text: 'Please refund order 48213, the vase arrived broken.'},
      },
      {
        at: '0:06',
        name: 'Looked up the order',
        block: {
          kind: 'command',
          command: 'orders get 48213',
          output: 'items     vase 64.00, tea towels 18.00\\npaid      82.00\\nrefunds   none',
          took: '0.4 s',
        },
      },
      {
        at: '0:15',
        name: 'Asked before refunding',
        block: {
          kind: 'reply',
          text: 'The order has two items. Should I refund the vase only (64.00) or the whole order (82.00)?',
        },
      },
      {at: '1:31', name: 'Chose the vase', block: {kind: 'correction', text: 'Just the vase.'}},
      {
        at: '1:47',
        name: 'Refunded the vase',
        block: {
          kind: 'command',
          command: 'orders refund 48213 --item vase',
          output: 'refunded 64.00 to card ending 4410',
          took: '0.9 s',
        },
      },
    ],
  },
];

const VERDICTS: {value: Verdict; label: string; key: string}[] = [
  {value: 'golden', label: 'Golden', key: 'g'},
  {value: 'failure', label: 'Failure', key: 'f'},
  {value: 'neutral', label: 'Neutral', key: 'n'},
];

const REASONS: Record<Verdict, string[]> = {
  failure: [
    'Ignored an instruction',
    'Lost context in a summary',
    'Did not check its work',
    'Made up a result',
    'Changed the wrong thing',
    'Gave up early',
    'Repeated itself',
  ],
  golden: [
    'Checked its own work',
    'Asked before a risky step',
    'Found the real cause',
    'Kept the change small',
    'Recovered from an error',
  ],
  neutral: [],
};

interface Label {
  verdict: Verdict | null;
  reasons: string[];
  /** Index of the step where the session turned. */
  turn: number | null;
  notes: string;
  isSaved: boolean;
}

const EMPTY: Label = {verdict: null, reasons: [], turn: null, notes: '', isSaved: false};

const START: Record<string, Label> = {
  webhook: {
    verdict: 'failure',
    reasons: ['Ignored an instruction', 'Lost context in a summary'],
    turn: 4,
    notes: '',
    isSaved: false,
  },
  latency: {verdict: 'neutral', reasons: [], turn: null, notes: '', isSaved: true},
};

// ============= STYLES =============

const PALETTE = {
  '--ta-brand': 'light-dark(#14705F, #63D2B6)',
  '--ta-on-brand': 'light-dark(#FFFFFF, #08251F)',
  '--ta-focus': 'light-dark(#FFFFFF, #222427)',
  '--ta-golden': 'light-dark(#8A5A00, #F6C453)',
  '--ta-golden-soft': 'light-dark(#FFF0C9, #3D3115)',
  '--ta-golden-line': 'light-dark(#D9A32A, #A57B1E)',
  '--ta-failure': 'light-dark(#B0162F, #FF93A0)',
  '--ta-failure-soft': 'light-dark(#FFE6E8, #42191F)',
  '--ta-failure-line': 'light-dark(#DE6474, #A33F4D)',
  '--ta-neutral': 'light-dark(#3F4E5B, #C6CCD3)',
  '--ta-neutral-soft': 'light-dark(#E4EAF0, #33373C)',
  '--ta-neutral-line': 'light-dark(#8A99A6, #6B737C)',
  '--ta-add': 'light-dark(#E2F6E7, #16301F)',
  '--ta-add-ink': 'light-dark(#0B5A28, #8FE3A9)',
  '--ta-remove': 'light-dark(#FFE9EB, #3A1A1F)',
  '--ta-remove-ink': 'light-dark(#9A1228, #FFA3AE)',
  // The muted token all but disappears on the dark page background.
  '--ta-soft': 'light-dark(#E2EAF1, #2A2C31)',
  '--ta-code': 'light-dark(#FFFFFF, #18191B)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const NARROW = '@media (max-width: 899px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  clip: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '20px'},
  glyph: {width: 20, height: 20, flexShrink: 0},

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  titles: {flex: 1, minWidth: 0},
  meta: {
    display: {default: 'inline', '@media (max-width: 700px)': 'none'},
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  titleLine: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)', minWidth: 0},
  title: {fontSize: 16, lineHeight: '24px'},
  nav: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0},

  // ---- queue ----
  queue: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  queueHead: {padding: 'var(--spacing-4)', paddingBlockEnd: 'var(--spacing-3)'},
  queueTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockEnd: 'var(--spacing-3)'},
  sectionTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 600, margin: 0},
  queueList: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    margin: 0,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-2)',
    listStyle: 'none',
  },
  queueRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    width: '100%',
    padding: 8,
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
  queueOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  queueText: {flex: 1, minWidth: 0},

  // ---- transcript ----
  transcript: {
    maxWidth: 760,
    marginInline: 'auto',
    marginBlock: 0,
    paddingBlock: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-3)'},
    paddingInline: {default: 'var(--spacing-4)', [NARROW]: 'var(--spacing-2)'},
    listStyle: 'none',
  },
  step: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-container)',
    scrollMarginBlock: 24,
    boxShadow: 'inset 0 0 0 1px transparent',
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  stepOn: {
    backgroundColor: 'var(--ta-focus)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  stepTurn: {boxShadow: 'inset 0 0 0 2px var(--ta-failure-line)'},
  stepNumber: {
    display: {default: 'inline-flex', [NARROW]: 'none'},
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  stepNumberTurn: {
    backgroundColor: 'var(--ta-failure-soft)',
    color: 'var(--ta-failure)',
    fontWeight: 600,
  },
  stepBody: {minWidth: 0},
  stepHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 24,
    marginBlockEnd: 6,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  stepWho: {fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap'},
  stepTime: {marginInlineStart: 'auto', paddingInlineStart: 8},
  prose: {margin: 0, fontSize: 15, lineHeight: '24px', color: 'var(--color-text-primary)', textWrap: 'pretty'},
  bubble: {
    display: 'inline-block',
    maxWidth: '100%',
    paddingBlock: 10,
    paddingInline: 14,
    borderRadius: 14,
    backgroundColor: 'var(--ta-soft)',
  },
  file: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    marginBlockStart: 8,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  code: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--ta-code)',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
  },
  codeHead: {
    display: 'flex',
    gap: 'var(--spacing-3)',
    justifyContent: 'space-between',
    paddingBlock: 8,
    paddingInline: 12,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    overflowWrap: 'anywhere',
  },
  codeSide: {
    flexShrink: 0,
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  bad: {color: 'var(--ta-failure)'},
  output: {
    margin: 0,
    paddingBlock: 8,
    paddingInline: 12,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  diff: {paddingBlock: 6},
  diffLine: {display: 'block', paddingInline: 12, whiteSpace: 'pre-wrap', color: 'var(--color-text-secondary)'},
  diffAdd: {backgroundColor: 'var(--ta-add)', color: 'var(--ta-add-ink)'},
  diffRemove: {backgroundColor: 'var(--ta-remove)', color: 'var(--ta-remove-ink)'},
  summary: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 36,
    paddingBlock: 0,
    paddingInline: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  summaryText: {marginBlockStart: 8, paddingInline: 12, fontSize: 14, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  error: {
    paddingBlock: 10,
    paddingInline: 12,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--ta-failure-soft)',
    color: 'var(--ta-failure)',
    fontSize: 14,
    lineHeight: '20px',
  },
  errorDetail: {
    margin: 0,
    marginBlockStart: 6,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    color: 'var(--color-text-primary)',
  },
  turnBar: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 28, marginBlockStart: 10},
  turnText: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--ta-failure)',
  },

  // ---- rubric ----
  rubric: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  rubricScroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    padding: 'var(--spacing-5)',
  },
  rubricFoot: {
    padding: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-5)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  verdicts: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8},
  verdict: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 12,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--ta-soft)'},
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },
  verdictFlat: {flexDirection: 'row', justifyContent: 'center', gap: 6, minHeight: 44, paddingBlock: 0},
  golden: {
    backgroundColor: 'var(--ta-golden-soft)',
    color: 'var(--ta-golden)',
    boxShadow: 'inset 0 0 0 2px var(--ta-golden-line)',
  },
  failure: {
    backgroundColor: 'var(--ta-failure-soft)',
    color: 'var(--ta-failure)',
    boxShadow: 'inset 0 0 0 2px var(--ta-failure-line)',
  },
  neutral: {
    backgroundColor: 'var(--ta-neutral-soft)',
    color: 'var(--ta-neutral)',
    boxShadow: 'inset 0 0 0 2px var(--ta-neutral-line)',
  },
  reasonsTitle: {marginBlockEnd: 6},
  reason: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: 'calc(100% + 16px)',
    marginInline: -8,
    minHeight: {default: 34, [NARROW]: 44},
    paddingBlock: 0,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  box: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 18,
    flexShrink: 0,
    borderRadius: 5,
    boxShadow: 'inset 0 0 0 1.5px var(--ta-neutral-line)',
    color: 'transparent',
  },
  boxOn: {backgroundColor: 'var(--ta-brand)', boxShadow: 'none', color: 'var(--ta-on-brand)'},
  keyHint: {
    marginInlineStart: 'auto',
    display: {default: 'inline', '@media (hover: none)': 'none'},
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  turnLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 44,
    paddingBlock: 0,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'var(--ta-soft)', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  problem: {margin: 0, marginBlockStart: 6, fontSize: 13, lineHeight: '20px', color: 'var(--ta-failure)'},
  hint: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  second: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '20px'},
  bottomBar: {display: 'flex', flexDirection: 'column', gap: 8},
  sheetBody: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlockEnd: 'var(--spacing-4)'},
});

// ============= GLYPHS =============

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--ta-brand)" />
      <g stroke="var(--ta-on-brand)" strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d="M7 8.5h14" opacity="0.55" />
        <path d="M7 14h5" opacity="0.55" />
        <path d="M7 19.5h8" opacity="0.55" />
        <path d="M15.5 15.2l2.4 2.4 4.6-5.4" />
      </g>
    </svg>
  );
}

/** One shape per label so it reads without color: medal, cross, dash, ring. */
function VerdictGlyph({verdict, isDraft = false}: {verdict: Verdict | null; isDraft?: boolean}) {
  const color = verdict == null ? 'var(--ta-neutral-line)' : \`var(--ta-\${verdict})\`;
  const isSolid = verdict != null && !isDraft;
  const ink = isSolid ? 'var(--color-background-card)' : color;
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(s.glyph)}>
      <circle
        cx="10"
        cy="10"
        r="7.75"
        fill={isSolid ? color : 'none'}
        stroke={color}
        strokeWidth="1.5"
        strokeDasharray={verdict == null ? '2.6 2.27' : undefined}
      />
      {verdict === 'golden' && (
        <path
          fill={ink}
          d="M10 5.4l1.4 2.9 3.2.45-2.3 2.25.55 3.15L10 12.65l-2.85 1.5.55-3.15-2.3-2.25 3.2-.45z"
        />
      )}
      {verdict === 'failure' && (
        <path d="M7.4 7.4l5.2 5.2M12.6 7.4l-5.2 5.2" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
      )}
      {verdict === 'neutral' && (
        <path d="M6.9 10h6.2" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

// ============= STEP RENDERERS =============

const VERDICT_STYLE = {golden: s.golden, failure: s.failure, neutral: s.neutral};

function headOf(block: Block, person: string): {who: string; what: string; icon?: typeof HandIcon} {
  switch (block.kind) {
    case 'request':
      return {who: person, what: ''};
    case 'correction':
      return {who: person, what: 'stepped in', icon: HandIcon};
    case 'reply':
      return {who: 'Agent', what: ''};
    case 'command':
      return {who: 'Agent', what: 'ran a command', icon: TerminalIcon};
    case 'edit':
      return {who: 'Agent', what: 'edited a file', icon: PencilIcon};
    case 'summary':
      return {who: 'Agent', what: 'ran low on context', icon: Minimize2Icon};
    case 'error':
      return {who: 'Agent', what: 'hit an error', icon: TriangleAlertIcon};
  }
}

function SummaryBlock({count, text}: {count: number; text: string}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        {...stylex.props(s.summary)}>
        <span style={{flex: 1}}>{count} older messages were replaced by a summary</span>
        <Icon icon={isOpen ? ChevronUpIcon : ChevronDownIcon} size="sm" color="secondary" />
      </button>
      {isOpen && <div {...stylex.props(s.summaryText)}>{text}</div>}
    </>
  );
}

function BlockView({block}: {block: Block}) {
  switch (block.kind) {
    case 'request':
    case 'correction':
      return (
        <div>
          <p {...stylex.props(s.prose, s.bubble)}>{block.text}</p>
          {block.kind === 'request' && block.file != null && (
            <div>
              <span {...stylex.props(s.file)}>
                <Icon icon={PaperclipIcon} size="sm" color="secondary" />
                {block.file.name}, {block.file.size}
              </span>
            </div>
          )}
        </div>
      );
    case 'reply':
      return <p {...stylex.props(s.prose)}>{block.text}</p>;
    case 'command':
      return (
        <div {...stylex.props(s.code)}>
          <div {...stylex.props(s.codeHead)}>
            <span>{block.command}</span>
            <span {...stylex.props(s.codeSide, block.exit != null && s.bad)}>
              {block.exit != null ? 'Failed' : block.took}
            </span>
          </div>
          <pre {...stylex.props(s.output)}>{block.output}</pre>
        </div>
      );
    case 'edit':
      return (
        <div {...stylex.props(s.code)}>
          <div {...stylex.props(s.codeHead)}>{block.file}</div>
          <div {...stylex.props(s.diff)}>
            {block.lines.map((line, i) => (
              <span
                key={i}
                {...stylex.props(
                  s.diffLine,
                  line.startsWith('+') && s.diffAdd,
                  line.startsWith('-') && s.diffRemove,
                )}>
                {line === '+' ? '+ ' : line}
              </span>
            ))}
          </div>
        </div>
      );
    case 'summary':
      return <SummaryBlock count={block.count} text={block.text} />;
    case 'error':
      return (
        <div {...stylex.props(s.error)}>
          <strong>{block.title}</strong>
          <pre {...stylex.props(s.errorDetail)}>{block.detail}</pre>
        </div>
      );
  }
}

// ============= PAGE =============

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, [contenteditable]') != null;
}

function verdictName(verdict: Verdict | null): string {
  return VERDICTS.find(item => item.value === verdict)?.label ?? 'Not labeled';
}

/** What still has to be filled in before this label can be saved. */
function missingFrom(label: Label): {verdict?: string; reasons?: string; turn?: string} {
  if (label.verdict == null) return {verdict: 'Pick one of the three first.'};
  if (label.verdict !== 'failure') return {};
  return {
    reasons: label.reasons.length === 0 ? 'Pick at least one reason.' : undefined,
    turn: label.turn == null ? 'Mark the step where it went wrong.' : undefined,
  };
}

export default function TranscriptAnnotator() {
  const hasQueue = useMediaQuery('(min-width: 1180px)');
  const isDocked = useMediaQuery('(min-width: 900px)');
  const toast = useToast();

  const [sessionId, setSessionId] = useState('webhook');
  const [labels, setLabels] = useState<Record<string, Label>>(START);
  const [cursor, setCursor] = useState(4);
  const [filter, setFilter] = useState('all');
  const [hasTriedSave, setHasTriedSave] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  const sessionIndex = SESSIONS.findIndex(item => item.id === sessionId);
  const session = SESSIONS[sessionIndex];
  const label = labels[sessionId] ?? EMPTY;
  const missing = missingFrom(label);
  const labeledCount = SESSIONS.filter(item => labels[item.id]?.isSaved).length;
  const queue = SESSIONS.filter(item => filter === 'all' || !labels[item.id]?.isSaved);
  const reasons = label.verdict == null ? [] : REASONS[label.verdict];

  const update = (patch: Partial<Label>) =>
    setLabels(all => ({...all, [sessionId]: {...(all[sessionId] ?? EMPTY), isSaved: false, ...patch}}));

  const setVerdict = (verdict: Verdict) => {
    if (verdict === label.verdict) return;
    update({verdict, reasons: [], turn: verdict === 'failure' ? label.turn : null});
    setHasTriedSave(false);
  };
  const toggleReason = (reason: string) =>
    update({
      reasons: label.reasons.includes(reason)
        ? label.reasons.filter(item => item !== reason)
        : [...label.reasons, reason],
    });
  const markTurn = (index: number) => {
    if (label.verdict === 'failure') {
      update({turn: label.turn === index ? null : index});
    } else {
      update({verdict: 'failure', reasons: [], turn: index});
    }
  };
  const goTo = (id: string) => {
    setSessionId(id);
    setCursor(labels[id]?.turn ?? 0);
    setHasTriedSave(false);
    if (listRef.current?.parentElement != null) listRef.current.parentElement.scrollTop = 0;
  };
  const focusStep = (index: number) => {
    const next = Math.max(0, Math.min(session.steps.length - 1, index));
    setCursor(next);
    listRef.current?.children[next]?.scrollIntoView({block: 'nearest'});
  };
  const save = () => {
    if (missing.verdict != null || missing.reasons != null || missing.turn != null) {
      setHasTriedSave(true);
      if (!isDocked) setIsSheetOpen(true);
      return;
    }
    const saved = {...labels, [sessionId]: {...label, isSaved: true}};
    setLabels(saved);
    setIsSheetOpen(false);
    const isAgreed = session.priya === label.verdict;
    toast({
      uniqueID: 'saved',
      body: \`Saved. Priya \${isAgreed ? 'also said' : 'said'} \${verdictName(session.priya).toLowerCase()}.\`,
    });
    const next = [...SESSIONS.slice(sessionIndex + 1), ...SESSIONS.slice(0, sessionIndex)].find(
      item => !saved[item.id]?.isSaved,
    );
    if (next != null) {
      setSessionId(next.id);
      setCursor(saved[next.id]?.turn ?? 0);
      setHasTriedSave(false);
    }
  };

  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  onKey.current = event => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      save();
      return;
    }
    if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const verdict = VERDICTS.find(item => item.key === key);
    if (key === 'j') focusStep(cursor + 1);
    else if (key === 'k') focusStep(cursor - 1);
    else if (key === 'm') markTurn(cursor);
    else if (verdict != null) setVerdict(verdict.value);
    else if (/^[1-9]$/.test(key) && reasons[Number(key) - 1] != null) toggleReason(reasons[Number(key) - 1]);
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // ---- pieces shared by the docked rubric and the phone sheet ----

  const verdictButtons = (isFlat: boolean) => (
    <div role="radiogroup" aria-label="Label for this session" {...stylex.props(s.verdicts)}>
      {VERDICTS.map(item => {
        const isOn = label.verdict === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={isOn}
            aria-keyshortcuts={item.key}
            onClick={() => setVerdict(item.value)}
            {...stylex.props(s.verdict, isFlat && s.verdictFlat, isOn && VERDICT_STYLE[item.value])}>
            <VerdictGlyph verdict={item.value} isDraft={!isOn} />
            {item.label}
          </button>
        );
      })}
    </div>
  );

  const details: ReactNode = (
    <>
      {reasons.length > 0 && (
        <section>
          <h2 {...stylex.props(s.sectionTitle, s.reasonsTitle)}>
            {label.verdict === 'failure' ? 'What went wrong' : 'What made it good'}
          </h2>
          {reasons.map((reason, i) => {
            const isOn = label.reasons.includes(reason);
            return (
              <button
                key={reason}
                type="button"
                role="checkbox"
                aria-checked={isOn}
                onClick={() => toggleReason(reason)}
                {...stylex.props(s.reason)}>
                <span {...stylex.props(s.box, isOn && s.boxOn)}>
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path
                      d="M2.4 6.3l2.4 2.4 4.8-5.2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {reason}
                <span aria-hidden="true" {...stylex.props(s.keyHint)}>
                  {i + 1}
                </span>
              </button>
            );
          })}
          {hasTriedSave && missing.reasons != null && (
            <p role="alert" {...stylex.props(s.problem)}>
              {missing.reasons}
            </p>
          )}
        </section>
      )}

      {label.verdict === 'failure' && (
        <section>
          <h2 {...stylex.props(s.sectionTitle, s.reasonsTitle)}>Where it went wrong</h2>
          {label.turn != null ? (
            <button
              type="button"
              onClick={() => {
                setIsSheetOpen(false);
                focusStep(label.turn ?? 0);
              }}
              {...stylex.props(s.turnLink)}>
              <span {...stylex.props(s.num, s.bad)}>Step {label.turn + 1}</span>
              <span {...stylex.props(s.clip)}>{session.steps[label.turn].name}</span>
            </button>
          ) : (
            <p {...stylex.props(s.hint)}>
              {isDocked
                ? 'Walk the steps with J and K, then press M on the first wrong one.'
                : 'Tap the first wrong step in the transcript, then mark it.'}
            </p>
          )}
          {hasTriedSave && missing.turn != null && (
            <p role="alert" {...stylex.props(s.problem)}>
              {missing.turn}
            </p>
          )}
        </section>
      )}

      <TextArea
        label="Notes"
        isOptional
        width="100%"
        rows={3}
        placeholder="What should the next model learn from this?"
        value={label.notes}
        onChange={notes => update({notes})}
      />

      <div {...stylex.props(s.second)}>
        {label.isSaved ? (
          <>
            <VerdictGlyph verdict={session.priya} />
            <span {...stylex.props(s.quiet)}>
              Priya labeled this {verdictName(session.priya).toLowerCase()}
              {session.priya === label.verdict ? ', same as you' : ', so it goes to a third reviewer'}
            </span>
          </>
        ) : (
          <span {...stylex.props(s.quiet)}>Priya’s label is hidden until you save yours.</span>
        )}
      </div>
    </>
  );

  const saveButton = (
    <Button
      variant="primary"
      width="100%"
      size="lg"
      label={label.isSaved ? 'Saved' : labeledCount === SESSIONS.length - 1 ? 'Save' : 'Save and open the next one'}
      isDisabled={label.isSaved}
      icon={label.isSaved ? <Icon icon={CheckIcon} size="sm" /> : undefined}
      tooltip={isDocked && !label.isSaved ? 'Cmd or Ctrl + Enter' : undefined}
      onClick={save}
    />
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
                <div {...stylex.props(s.titleLine)}>
                  <Heading level={1} maxLines={1} xstyle={s.title}>
                    {session.title}
                  </Heading>
                  <span {...stylex.props(s.meta)}>
                    {session.person}, {session.steps.length} steps in {session.length}
                  </span>
                </div>
              </div>
              <div {...stylex.props(s.nav)}>
                <span {...stylex.props(s.small, s.quiet, s.num)} style={{marginInlineEnd: 8}}>
                  {sessionIndex + 1} of {SESSIONS.length}
                </span>
                <IconButton
                  label="Previous session"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ChevronUpIcon} size="sm" />}
                  isDisabled={sessionIndex === 0}
                  onClick={() => goTo(SESSIONS[sessionIndex - 1].id)}
                />
                <IconButton
                  label="Next session"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ChevronDownIcon} size="sm" />}
                  isDisabled={sessionIndex === SESSIONS.length - 1}
                  onClick={() => goTo(SESSIONS[sessionIndex + 1].id)}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasQueue ? (
            <LayoutPanel width={272} padding={0} hasDivider isScrollable={false} label="Sessions to label">
              <div {...stylex.props(s.queue)}>
                <div {...stylex.props(s.queueHead)}>
                  <div {...stylex.props(s.queueTop)}>
                    <h2 {...stylex.props(s.sectionTitle)}>Sessions</h2>
                    <span {...stylex.props(s.small, s.quiet, s.num)}>
                      {labeledCount} of {SESSIONS.length} labeled
                    </span>
                  </div>
                  <SegmentedControl label="Show" size="sm" layout="fill" value={filter} onChange={setFilter}>
                    <SegmentedControlItem value="all" label="All" />
                    <SegmentedControlItem value="todo" label="To do" />
                  </SegmentedControl>
                </div>
                <ul {...stylex.props(s.queueList)}>
                  {queue.map(item => {
                    const itemLabel = labels[item.id] ?? EMPTY;
                    const status =
                      itemLabel.verdict == null
                        ? 'Not labeled'
                        : \`\${verdictName(itemLabel.verdict)}\${itemLabel.isSaved ? '' : ', not saved'}\`;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={item.id === sessionId ? 'true' : undefined}
                          onClick={() => goTo(item.id)}
                          {...stylex.props(s.queueRow, item.id === sessionId && s.queueOn)}>
                          <VerdictGlyph verdict={itemLabel.verdict} isDraft={!itemLabel.isSaved} />
                          <span {...stylex.props(s.queueText)}>
                            {item.title}
                            <br />
                            <span {...stylex.props(s.small, s.quiet)}>{status}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {queue.length === 0 && (
                    <li {...stylex.props(s.hint)} style={{padding: 8}}>
                      Every session is labeled.
                    </li>
                  )}
                </ul>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} label="Transcript">
            <ol ref={listRef} {...stylex.props(s.transcript)}>
              {session.steps.map((step, i) => {
                const head = headOf(step.block, session.person);
                const isOn = i === cursor;
                const isTurn = label.turn === i;
                return (
                  // The number button is the keyboard path; the row click is a
                  // larger pointer target for the same action.
                  <li
                    key={\`\${session.id}-\${i}\`}
                    aria-current={isOn ? 'step' : undefined}
                    onClick={() => setCursor(i)}
                    {...stylex.props(s.step, isOn && s.stepOn, isTurn && s.stepTurn)}>
                    <button
                      type="button"
                      aria-label={\`Step \${i + 1}, \${step.name}\`}
                      onClick={() => setCursor(i)}
                      {...stylex.props(s.stepNumber, isTurn && s.stepNumberTurn)}>
                      {i + 1}
                    </button>
                    <div {...stylex.props(s.stepBody)}>
                      <div {...stylex.props(s.stepHead)}>
                        {head.icon != null && <Icon icon={head.icon} size="sm" color="secondary" />}
                        <span>
                          <span {...stylex.props(s.stepWho)}>{head.who}</span> {head.what}
                        </span>
                        <span {...stylex.props(s.stepTime, s.num)}>{step.at}</span>
                      </div>
                      <BlockView block={step.block} />
                      {(isOn || isTurn) && i > 0 && (
                        <div {...stylex.props(s.turnBar)}>
                          {isTurn ? (
                            <>
                              <span {...stylex.props(s.turnText)}>
                                <Icon icon={FlagIcon} size="sm" color="inherit" />
                                It went wrong here
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                label="Remove"
                                style={{fontSize: 13}}
                                onClick={() => markTurn(i)}
                              />
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              label="It went wrong here"
                              icon={<Icon icon={FlagIcon} size="sm" />}
                              endContent={isDocked ? <Kbd keys="m" /> : undefined}
                              onClick={() => markTurn(i)}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </LayoutContent>
        }
        end={
          isDocked ? (
            <LayoutPanel width={348} padding={0} hasDivider isScrollable={false} label="Label">
              <div {...stylex.props(s.rubric)}>
                <div {...stylex.props(s.rubricScroll)}>
                  <section>
                    <h2 {...stylex.props(s.sectionTitle)} style={{marginBlockEnd: 8}}>
                      How did it go?
                    </h2>
                    {verdictButtons(false)}
                    {hasTriedSave && missing.verdict != null && (
                      <p role="alert" {...stylex.props(s.problem)}>
                        {missing.verdict}
                      </p>
                    )}
                  </section>
                  {details}
                </div>
                <div {...stylex.props(s.rubricFoot)}>{saveButton}</div>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        footer={
          isDocked ? undefined : (
            <LayoutFooter hasDivider padding={3}>
              <div {...stylex.props(s.bottomBar)}>
                {verdictButtons(true)}
                <Button
                  width="100%"
                  size="lg"
                  variant={label.verdict == null ? 'secondary' : 'primary'}
                  isDisabled={label.verdict == null}
                  label={label.isSaved ? 'Saved, open the label' : 'Add reasons and save'}
                  onClick={() => setIsSheetOpen(true)}
                />
              </div>
            </LayoutFooter>
          )
        }
      />
      {!isDocked && (
        <BottomSheet label="Reasons and notes" isOpen={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <div style={PALETTE} {...stylex.props(s.sheetBody)}>
            {details}
            {saveButton}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};