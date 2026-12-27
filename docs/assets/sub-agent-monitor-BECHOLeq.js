var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sub-Agent Monitor — one chat, several agents working under it ("Flock").
 *
 * Frame: top bar (56px) | conversation column (max 760px) | docked tray above
 * the composer. The tray is a bar of progress rings when shut and a list of
 * 56px rows when open. Any row opens that agent's transcript in a Dialog.
 *
 * A ring is cut into the agent's own steps, so it shows how much work there is
 * and not only how far along it is. One clock advances every running agent.
 * When one ends, it reports in the chat and frees anything waiting on it.
 *
 * Responsive contract:
 * - >=640px: rows show elapsed time and the transcript is a centered modal.
 * - <640px: rows drop elapsed time, controls grow to 40px, bulk actions wrap
 *   under the counts, and the transcript fills the screen.
 * - The tray list scrolls inside itself past 42% of the viewport height.
 *
 * Container policy: tray and composer are the only surfaces on the page. The
 * tray sits against the composer because it is part of what you are sending to.
 *
 * Fixture policy: fixed steps and durations in seconds. The clock counts ticks
 * and never reads the date.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {
  ArchiveRestoreIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Status = 'waiting' | 'running' | 'done' | 'failed' | 'stopped';

interface Beat {
  /** Seconds into the run when this shows up. */
  at: number;
  kind: 'say' | 'tool' | 'error' | 'compact';
  text: string;
  output?: string;
}

interface Run {
  steps: {label: string; took: number}[];
  beats: Beat[];
  outcome: 'done' | 'failed';
  /** One line for the tray row. */
  result: string;
  /** What the agent tells the chat when it ends. */
  report: string;
}

interface Agent {
  id: string;
  title: string;
  task: string;
  run: Run;
  retry?: Run;
  after?: string;
}

const AGENTS: Agent[] = [
  {
    id: 'pricing',
    title: 'Compare competitor pricing',
    task: 'Compare our seat pricing with the five closest competitors. Use their public pages only.',
    run: {
      steps: [
        {label: 'Reading our seat tiers', took: 8},
        {label: 'Reading Arclight pricing', took: 13},
        {label: 'Reading Benchwell pricing', took: 14},
        {label: 'Reading Cobalt Desk pricing', took: 12},
        {label: 'Reading two more pages', took: 14},
        {label: 'Writing the comparison', took: 12},
      ],
      beats: [
        {at: 2, kind: 'tool', text: 'grep "SEAT_TIERS" src/marketing', output: 'pricing.ts:12  export const SEAT_TIERS = [\\npricing.ts:41  // TODO: refresh competitor table'},
        {at: 8, kind: 'say', text: 'We have three tiers: $12, $20 and custom. I will compare on price per seat with annual billing.'},
        {at: 14, kind: 'tool', text: 'open arclight.example/pricing', output: 'Team      $18 per seat\\nBusiness  $29 per seat'},
        {at: 28, kind: 'tool', text: 'open benchwell.example/pricing', output: 'Standard  $16 per seat\\nPlus      $24 per seat, 5 seat minimum'},
        {at: 38, kind: 'say', text: 'Benchwell needs five seats, so its real starting price is $80 a month. I will note that beside the per-seat number.'},
        {at: 48, kind: 'tool', text: 'open cobaltdesk.example/pricing', output: 'Core      $21 per seat'},
        {at: 62, kind: 'say', text: 'All five are captured. Writing the table now.'},
      ],
      outcome: 'done',
      result: 'We are cheapest at 10 seats, third at 50',
      report: 'The pricing comparison is ready. We are the cheapest of six at 10 seats and third at 50, where Arclight discounts hard. The table is in notes/competitors.md.',
    },
  },
  {
    id: 'table',
    title: 'Update the pricing table',
    task: 'Move the pricing page to the new seat tiers. Keep the monthly and annual switch working.',
    run: {
      steps: [
        {label: 'Reading the pricing page', took: 6},
        {label: 'Editing src/marketing/pricing.ts', took: 11},
        {label: 'Running the page tests', took: 9},
        {label: 'Checking the annual switch', took: 6},
      ],
      beats: [
        {at: 2, kind: 'tool', text: 'read src/marketing/pricing.ts', output: '142 lines'},
        {at: 7, kind: 'say', text: 'Annual prices are computed from the monthly ones, so I only have to change three numbers and one label.'},
        {at: 12, kind: 'tool', text: 'edit src/marketing/pricing.ts', output: '4 lines changed'},
        {at: 24, kind: 'tool', text: 'pnpm test pricing', output: '18 passed'},
      ],
      outcome: 'done',
      result: '4 lines changed, 18 tests pass',
      report: 'The pricing page uses the new tiers. Four lines changed and its 18 tests pass.',
    },
  },
  {
    id: 'notes',
    title: 'Write the release notes',
    task: 'Write release notes for Q3 from the merged pull requests. Quote the new prices exactly.',
    after: 'table',
    run: {
      steps: [
        {label: 'Listing merged pull requests', took: 5},
        {label: 'Grouping changes', took: 7},
        {label: 'Writing the notes', took: 10},
      ],
      beats: [
        {at: 1, kind: 'tool', text: 'gh pr list --state merged --search "milestone:Q3"', output: '37 pull requests'},
        {at: 9, kind: 'say', text: 'I am leading with pricing and the new import flow. The other 31 changes go under fixes.'},
      ],
      outcome: 'done',
      result: 'Draft in docs/releases/q3.md',
      report: 'Release notes are drafted in docs/releases/q3.md. Pricing and the new import flow lead.',
    },
  },
  {
    id: 'deploy',
    title: 'Deploy the preview branch',
    task: 'Deploy pull request 482 to a preview and report the address.',
    run: {
      steps: [
        {label: 'Fetching the branch', took: 4},
        {label: 'Building', took: 38},
        {label: 'Deploying', took: 120},
      ],
      beats: [
        {at: 0, kind: 'say', text: 'I will check the branch first, then deploy it.'},
        {at: 1, kind: 'tool', text: 'git fetch origin pull/482/head', output: 'branch refs/pull/482/head fetched'},
        {at: 5, kind: 'tool', text: 'pnpm build', output: 'built in 37.4s'},
        {at: 40, kind: 'compact', text: '38 earlier messages were summarized'},
        {at: 43, kind: 'tool', text: 'preview deploy --prebuilt'},
        {at: 162, kind: 'error', text: 'Sandbox timed out after 120s', output: 'uploading 2,114 files\\nuploaded 1,871 of 2,114\\nerror: sandbox reached its 120s limit'},
        {at: 162, kind: 'say', text: 'The upload was 89% done when the sandbox closed. A longer limit should be enough.'},
      ],
      outcome: 'failed',
      result: 'Sandbox timed out after 120s',
      report: 'The preview deploy failed. Its sandbox closed at 120s with the upload 89% done, so a retry with a longer limit should work. Nothing else depends on it.',
    },
    retry: {
      steps: [
        {label: 'Reusing the build', took: 3},
        {label: 'Deploying with a 300s limit', took: 14},
        {label: 'Opening the preview', took: 4},
      ],
      beats: [
        {at: 0, kind: 'say', text: 'Trying again with a 300s limit. The build from last time is still good.'},
        {at: 4, kind: 'tool', text: 'preview deploy --prebuilt --timeout 300', output: 'uploaded 2,114 of 2,114'},
        {at: 18, kind: 'tool', text: 'open pr-482.preview.example', output: '200 OK'},
      ],
      outcome: 'done',
      result: 'pr-482.preview.example',
      report: 'The preview is up at pr-482.preview.example. The longer limit was enough.',
    },
  },
  {
    id: 'email',
    title: 'Draft the launch email',
    task: 'Draft the Q3 launch email for the marketing review.',
    run: {
      steps: [
        {label: 'Reading past launch emails', took: 21},
        {label: 'Drafting', took: 64},
        {label: 'Checking links', took: 27},
      ],
      beats: [
        {at: 3, kind: 'tool', text: 'read drafts/q2-launch.md', output: '61 lines'},
        {at: 88, kind: 'say', text: 'The draft is in drafts/q3-launch.md. I left two questions about tone at the top for marketing.'},
      ],
      outcome: 'done',
      result: 'Draft ready, 2 questions for marketing',
      report: 'The launch email is drafted in drafts/q3-launch.md, with two questions about tone for marketing.',
    },
  },
  {
    id: 'docs',
    title: 'Find stale docs pages',
    task: 'Crawl the docs and list pages that are out of date.',
    run: {
      steps: [
        {label: 'Reading the sitemap', took: 6},
        {label: 'Checking 412 pages', took: 42},
      ],
      beats: [
        {at: 2, kind: 'tool', text: 'node scripts/crawl.mjs docs.example', output: '412 pages read\\n9 older than 180 days'},
        {at: 46, kind: 'say', text: 'Nine pages are older than 180 days, and four of those still show the old prices.'},
      ],
      outcome: 'done',
      result: '9 pages, 4 with old prices',
      report: 'Nine docs pages are out of date, and four of them still show the old prices.',
    },
  },
  {
    id: 'churn',
    title: 'Summarize the churn report',
    task: 'Summarize the churn report for the growth sync.',
    run: {
      steps: [{label: 'Reading the report', took: 34}],
      beats: [{at: 30, kind: 'say', text: 'Churn is concentrated in the starter plan, mostly in the second month.'}],
      outcome: 'done',
      result: 'Mostly starter plan, month two',
      report: 'Churn is concentrated in the starter plan, mostly in the second month.',
    },
  },
];
const byId = (id: string) => AGENTS.find(agent => agent.id === id) as Agent;

interface Live {
  status: Status;
  elapsed: number;
  isRetry: boolean;
  isDismissed: boolean;
  notes: {at: number; text: string}[];
}

const lengthOf = (run: Run) => run.steps.reduce((sum, step) => sum + step.took, 0);
const fresh = (status: Status, elapsed: number, isDismissed = false): Live => ({status, elapsed, isRetry: false, isDismissed, notes: []});
const OPENING: Record<string, Live> = {
  pricing: fresh('running', 41),
  table: fresh('running', 14),
  notes: fresh('waiting', 0),
  deploy: fresh('failed', 162),
  email: fresh('done', 112),
  docs: fresh('done', 48),
  churn: fresh('done', 34, true),
};

type Turn = {id: string; from: 'you' | 'flock'; text: string; agent?: string; status?: Status};
const TURNS: Turn[] = [
  {id: 't1', from: 'you', text: 'Get the Q3 launch ready: pricing, docs, email, and a preview I can click.'},
  {id: 't2', from: 'flock', text: 'I split this into seven jobs. They do not share files, so they run side by side. The release notes wait for the new prices.'},
  {id: 't3', from: 'flock', agent: 'docs', status: 'done', text: byId('docs').run.report},
  {id: 't4', from: 'flock', agent: 'deploy', status: 'failed', text: byId('deploy').run.report},
];

const span = (n: number) => (n >= 60 ? \`\${Math.floor(n / 60)}m \${String(Math.floor(n % 60)).padStart(2, '0')}s\` : \`\${Math.floor(n)}s\`);
const runOf = (agent: Agent, live: Live) => (live.isRetry && agent.retry ? agent.retry : agent.run);

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Flock's violet marks work in progress. Green and red only ever mean an outcome. */
const theme = {
  '--color-accent': 'light-dark(#6B3FD1, #BCA3FF)',
  '--color-text-accent': 'light-dark(#5A32B5, #CBB8FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D0F42)',
  '--color-accent-muted': 'light-dark(rgba(107, 63, 209, 0.08), rgba(188, 163, 255, 0.13))',
  '--color-background-body': 'light-dark(#F6F5FA, #121116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1A22)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1A22)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1C1A22)',
  '--color-text-secondary': 'light-dark(#5E586C, #ADA7BA)',
  '--f-tray': 'light-dark(#ECE9F6, #25222E)',
  '--f-turn': 'light-dark(#E7E1FA, #2D2645)',
  '--f-inset': 'light-dark(#F6F5FA, #141319)',
  '--f-ring': 'light-dark(#D9D3EA, #3D384B)',
  '--f-good': 'light-dark(#1B7A3D, #7DDB9C)',
  '--f-bad': 'light-dark(#BD2540, #FF93A1)',
  '--f-bad-wash': 'light-dark(rgba(189, 37, 64, 0.08), rgba(255, 147, 161, 0.12))',
} as CSSProperties;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  good: {color: 'var(--f-good)'},
  bad: {color: 'var(--f-bad)'},
  busy: {color: 'var(--color-text-accent)'},

  // ---- frame ----
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, boxSizing: 'border-box', paddingInline: {default: 20, [PHONE]: 16}},
  mark: {width: 24, height: 24, flexShrink: 0},
  column: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 24, [PHONE]: 16}, paddingTop: 24, paddingBottom: 24, maskImage: 'linear-gradient(to bottom, transparent 0, black 24px)'},
  lane: {display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760, marginInline: 'auto'},
  turn: {animationName: {default: rise, [CALM]: 'none'}, animationDuration: '260ms', animationTimingFunction: EASE},
  you: {alignSelf: 'flex-end', maxWidth: '82%', paddingBlock: 10, paddingInline: 14, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--f-turn)', overflowWrap: 'anywhere'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty'},
  who: {display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, marginBottom: 4, marginInlineStart: -4, paddingInlineStart: 4, paddingInlineEnd: 8, borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, fontWeight: 600},

  // ---- tray ----
  foot: {flexShrink: 0, paddingInline: {default: 24, [PHONE]: 12}, paddingBottom: {default: 20, [PHONE]: 12}},
  footLane: {maxWidth: 760, marginInline: 'auto'},
  tray: {marginInline: {default: 12, [PHONE]: 8}, borderStartStartRadius: 'var(--radius-container)', borderStartEndRadius: 'var(--radius-container)', backgroundColor: 'var(--f-tray)', overflow: 'hidden'},
  trayHead: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', height: 48, paddingInline: 14, boxSizing: 'border-box', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  counts: {display: 'flex', alignItems: 'center', gap: 14, flexGrow: 1, minWidth: 0, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden'},
  rings: {display: 'flex', alignItems: 'center', gap: 5},
  chevron: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '180ms', [CALM]: '0ms'}},
  chevronShut: {transform: 'rotate(180deg)'},
  bulk: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, paddingInline: 8, paddingBottom: 6},
  rows: {margin: 0, paddingInline: 6, paddingBottom: 8, listStyle: 'none', maxHeight: '42dvh', overflowY: 'auto'},
  row: {display: 'flex', alignItems: 'center', gap: 2, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowMain: {display: 'grid', gridTemplateColumns: {default: '36px minmax(0, 1fr) auto', [PHONE]: '36px minmax(0, 1fr)'}, alignItems: 'center', columnGap: 12, flexGrow: 1, minWidth: 0, minHeight: 54, paddingInlineStart: 8, paddingInlineEnd: 6, borderRadius: 'var(--radius-element)'},
  desk: {display: {default: 'inline', [PHONE]: 'none'}},
  gone: {opacity: 0.6},
  groupLabel: {paddingInline: 8, paddingTop: 10, paddingBottom: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},
  clear: {paddingInline: 14, paddingBottom: 14, color: 'var(--color-text-secondary)'},
  ring: {display: 'block', flexShrink: 0},
  arc: {transitionProperty: 'stroke-dasharray', transitionDuration: {default: '200ms', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},

  // ---- composer ----
  box: {position: 'relative', borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 14px var(--color-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 14px var(--color-shadow)'}, display: 'flex', alignItems: 'flex-end', gap: 8, padding: 8},
  field: {display: 'block', flexGrow: 1, minWidth: 0, height: 36, boxSizing: 'border-box', paddingInline: 10, paddingTop: 7, paddingBottom: 5, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '22px', '::placeholder': {color: 'var(--color-text-secondary)'}},

  // ---- transcript ----
  dialog: {display: 'flex', flexDirection: 'column', minHeight: 0, height: {default: 'min(680px, 82dvh)', [PHONE]: '100%'}},
  dialogHead: {paddingInline: 20, paddingTop: 14, paddingBottom: 12},
  steps: {display: 'flex', gap: 4, paddingInline: 20, paddingBottom: 14, flexShrink: 0},
  step: {flexBasis: 0, minWidth: 6},
  weigh: (grow: number) => ({flexGrow: grow}),
  stepTrack: {height: 5, borderRadius: 3, backgroundColor: 'var(--f-ring)', overflow: 'hidden'},
  stepFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--color-accent)'},
  fillGood: {backgroundColor: 'var(--f-good)'},
  fillBad: {backgroundColor: 'var(--f-bad)'},
  fillQuiet: {backgroundColor: 'var(--color-text-secondary)'},
  wide: (width: string) => ({width}),
  script: {flexGrow: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, paddingInline: 20, paddingBlock: 18, borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: 'var(--color-border)'},
  tool: {borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--f-inset)', boxShadow: 'inset 0 0 0 1px var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '20px', overflow: 'hidden'},
  toolBad: {backgroundColor: 'var(--f-bad-wash)', boxShadow: 'inset 0 0 0 1px var(--f-bad)'},
  toolLine: {paddingInline: 12, paddingBlock: 8, overflowWrap: 'anywhere'},
  toolOut: {margin: 0, paddingInline: 12, paddingBottom: 10, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  compact: {display: 'flex', alignItems: 'center', gap: 12, color: 'var(--color-text-secondary)', fontSize: '0.75rem', '::before': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-border-emphasized)'}, '::after': {content: '""', flexGrow: 1, height: 1, backgroundColor: 'var(--color-border-emphasized)'}},
  dialogFoot: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, padding: 14},
  note: {flexGrow: 1, minWidth: 0, height: {default: 36, [PHONE]: 40}, boxSizing: 'border-box', paddingInline: 14, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--f-inset)', boxShadow: {default: 'inset 0 0 0 1px var(--color-border-emphasized)', ':focus': 'inset 0 0 0 1.5px var(--color-accent)'}, outline: 'none', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.875rem', [PHONE]: '1rem'}, '::placeholder': {color: 'var(--color-text-secondary)'}},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function FlockMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M12 3 16 11l-4-2-4 2z" style={{fill: 'var(--color-accent)'}} />
      <path d="M6 11.5 10 19.5l-4-2-4 2z" style={{fill: 'var(--color-accent)'}} opacity="0.62" />
      <path d="M18 11.5 22 19.5l-4-2-4 2z" style={{fill: 'var(--color-accent)'}} opacity="0.36" />
    </svg>
  );
}

const TONE: Record<Status, string> = {
  waiting: 'var(--color-text-secondary)',
  running: 'var(--color-accent)',
  done: 'var(--f-good)',
  failed: 'var(--f-bad)',
  stopped: 'var(--color-text-secondary)',
};

/** Progress ring cut into the run's steps, each arc as long as its step. */
function StepRing({run, live, size}: {run: Run; live: Live; size: number}) {
  const isTiny = size < 30;
  const stroke = isTiny ? 5 : 3.4;
  const radius = 18 - stroke / 2;
  const around = 2 * Math.PI * radius;
  const total = lengthOf(run);
  const gap = run.steps.length > 1 ? (isTiny ? 4.5 : 5) : 0;
  const tone = TONE[live.status];
  let at = 0;
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" {...stylex.props(s.ring)}>
      <g transform="rotate(-90 18 18)" fill="none" strokeWidth={stroke}>
        {run.steps.map((step, i) => {
          const start = (at / total) * around;
          const room = Math.max(1.5, (step.took / total) * around - gap);
          const filled = Math.min(1, Math.max(0, (live.elapsed - at) / step.took)) * room;
          at += step.took;
          return (
            <g key={i}>
              <circle cx="18" cy="18" r={radius} strokeDasharray={\`\${room} \${around}\`} strokeDashoffset={-start - gap / 2} style={{stroke: 'var(--f-ring)'}} />
              {filled > 0 && <circle cx="18" cy="18" r={radius} strokeDasharray={\`\${filled} \${around}\`} strokeDashoffset={-start - gap / 2} style={{stroke: tone}} {...stylex.props(s.arc)} />}
            </g>
          );
        })}
      </g>
      {!isTiny && live.status === 'running' && (
        <text x="18" y="22" textAnchor="middle" fontSize="11" fontWeight="600" style={{fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'}}>
          {Math.floor((live.elapsed / total) * 100)}
        </text>
      )}
      {!isTiny && live.status !== 'running' && (
        <g fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{stroke: tone}}>
          {live.status === 'done' && <path d="m13 18.5 3.5 3.5 6.5-7.5" />}
          {live.status === 'failed' && <path d="m14 14 8 8M22 14l-8 8" />}
          {live.status === 'waiting' && <path d="M18 13v5l3 2" />}
          {live.status === 'stopped' && <rect x="14" y="14" width="8" height="8" rx="1.5" />}
        </g>
      )}
    </svg>
  );
}

function activityOf(agent: Agent, live: Live) {
  const run = runOf(agent, live);
  if (live.status === 'waiting') {
    return agent.after ? \`Starts after “\${byId(agent.after).title}”\` : 'Waiting';
  }
  if (live.status === 'stopped') {
    return 'Stopped by you';
  }
  if (live.status !== 'running') {
    return run.result;
  }
  let at = 0;
  for (const step of run.steps) {
    at += step.took;
    if (live.elapsed < at) {
      return step.label;
    }
  }
  return 'Finishing';
}

const STATUS_WORD: Record<Status, string> = {waiting: 'Waiting', running: 'Running', done: 'Done', failed: 'Failed', stopped: 'Stopped'};

interface RowProps {
  agent: Agent;
  live: Live;
  onOpen: () => void;
  onStop: () => void;
  onRetry: () => void;
  onDismiss: (isDismissed: boolean) => void;
}

function AgentRow({agent, live, onOpen, onStop, onRetry, onDismiss}: RowProps) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const size = isPhone ? 'lg' : 'md';
  const isOver = live.status === 'failed' || live.status === 'stopped';
  return (
    <li {...stylex.props(s.row)}>
      <Tap xstyle={[s.rowMain, live.isDismissed && s.gone]} aria-label={\`\${agent.title}, \${STATUS_WORD[live.status]}. Open transcript\`} onClick={onOpen}>
        <StepRing run={runOf(agent, live)} live={live} size={36} />
        <span style={{minWidth: 0}}>
          <span {...stylex.props(s.strong, s.truncate)} style={{display: 'block'}}>
            {agent.title}
          </span>
          <span {...stylex.props(s.truncate, live.status === 'failed' ? s.bad : s.quiet)} style={{display: 'block', fontSize: '0.8125rem'}}>
            {activityOf(agent, live)}
          </span>
        </span>
        <span {...stylex.props(s.desk, s.num, s.quiet)}>{live.elapsed > 0 ? span(live.elapsed) : ''}</span>
      </Tap>
      {live.isDismissed ? (
        <IconButton size={size} variant="ghost" label={\`Restore \${agent.title}\`} tooltip="Restore" icon={<Icon icon={ArchiveRestoreIcon} size="sm" color="inherit" />} onClick={() => onDismiss(false)} />
      ) : live.status === 'running' ? (
        <IconButton size={size} variant="ghost" label={\`Stop \${agent.title}\`} tooltip="Stop" icon={<Icon icon={SquareIcon} size="xsm" color="secondary" fill="currentColor" />} onClick={onStop} />
      ) : (
        <>
          {isOver && <IconButton size={size} variant="ghost" label={\`Retry \${agent.title}\`} tooltip="Retry" icon={<Icon icon={RotateCcwIcon} size="sm" color="inherit" />} onClick={onRetry} />}
          <IconButton size={size} variant="ghost" label={\`Dismiss \${agent.title}\`} tooltip="Dismiss" icon={<Icon icon={XIcon} size="sm" color="inherit" />} onClick={() => onDismiss(true)} />
        </>
      )}
    </li>
  );
}

function BeatView({beat}: {beat: Beat}) {
  switch (beat.kind) {
    case 'say':
      return <p {...stylex.props(s.prose)}>{beat.text}</p>;
    case 'compact':
      return <div {...stylex.props(s.compact)}>{beat.text}</div>;
    default:
      return (
        <div {...stylex.props(s.tool, beat.kind === 'error' && s.toolBad)}>
          <div {...stylex.props(s.toolLine, beat.kind === 'error' && s.bad, beat.kind === 'error' && s.strong)}>{beat.text}</div>
          {beat.output && <pre {...stylex.props(s.toolOut)}>{beat.output}</pre>}
        </div>
      );
  }
}

interface TranscriptProps {
  agent: Agent;
  live: Live;
  onClose: () => void;
  onMove: (by: number) => void;
  onStop: () => void;
  onRetry: () => void;
  onNote: (text: string) => void;
}

function Transcript({agent, live, onClose, onMove, onStop, onRetry, onNote}: TranscriptProps) {
  const [note, setNote] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const run = runOf(agent, live);
  const beats = run.beats.filter(beat => beat.at <= live.elapsed && live.status !== 'waiting');
  const extras: (Beat | {at: number; kind: 'note'; text: string})[] = [...beats, ...live.notes.map(item => ({...item, kind: 'note' as const}))].sort((a, b) => a.at - b.at);
  const count = extras.length;
  useEffect(() => {
    const body = end.current?.parentElement;
    if (body) {
      body.scrollTop = body.scrollHeight;
    }
  }, [count, agent.id]);
  let at = 0;
  const send = () => {
    if (note.trim()) {
      onNote(note.trim());
      setNote('');
    }
  };
  return (
    <div {...stylex.props(s.dialog)}>
      <DialogHeader
        xstyle={s.dialogHead}
        title={agent.title}
        subtitle={\`\${STATUS_WORD[live.status]}\${live.elapsed > 0 ? \`, \${span(live.elapsed)}\` : ''}\`}
        startContent={<StepRing run={run} live={live} size={36} />}
        endContent={
          <span style={{display: 'flex'}}>
            <IconButton variant="ghost" label="Previous agent" tooltip="Previous agent" icon={<Icon icon={ChevronLeftIcon} size="sm" color="inherit" />} onClick={() => onMove(-1)} />
            <IconButton variant="ghost" label="Next agent" tooltip="Next agent" icon={<Icon icon={ChevronRightIcon} size="sm" color="inherit" />} onClick={() => onMove(1)} />
          </span>
        }
        onOpenChange={onClose}
      />
      <div {...stylex.props(s.steps)}>
        {run.steps.map(step => {
          const share = Math.min(1, Math.max(0, (live.elapsed - at) / step.took));
          at += step.took;
          return (
            <span key={step.label} title={\`\${step.label}, \${step.took}s\`} {...stylex.props(s.step, s.weigh(step.took))}>
              <span style={{display: 'block'}} {...stylex.props(s.stepTrack)}>
                <span {...stylex.props(s.stepFill, live.status === 'done' && s.fillGood, live.status === 'failed' && s.fillBad, live.status === 'stopped' && s.fillQuiet, s.wide(\`\${share * 100}%\`))} />
              </span>
            </span>
          );
        })}
      </div>
      <div {...stylex.props(s.script)} tabIndex={0} role="log" aria-label={\`Transcript of \${agent.title}\`}>
        <div {...stylex.props(s.you)}>{agent.task}</div>
        {live.isRetry && <div {...stylex.props(s.compact)}>Second try. The first ended with: {agent.run.result.toLowerCase()}</div>}
        {extras.map((beat, i) =>
          beat.kind === 'note' ? (
            <div key={i} {...stylex.props(s.you)}>
              {beat.text}
            </div>
          ) : (
            <BeatView key={i} beat={beat} />
          ),
        )}
        {(live.status === 'running' || live.status === 'waiting') && <div {...stylex.props(live.status === 'running' ? s.busy : s.quiet)}>{activityOf(agent, live)}{live.status === 'running' && '…'}</div>}
        {live.status === 'stopped' && <div {...stylex.props(s.compact)}>Stopped by you at {span(live.elapsed)}</div>}
        <div ref={end} />
      </div>
      <div {...stylex.props(s.dialogFoot)}>
        {live.status === 'running' ? (
          <>
            <input
              aria-label={\`Note to \${agent.title}\`}
              placeholder="Send this agent a note"
              value={note}
              onChange={event => setNote(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  send();
                }
              }}
              {...stylex.props(s.note)}
            />
            <Button label="Send" variant="primary" isDisabled={note.trim() === ''} onClick={send} />
            <Button label="Stop" variant="secondary" onClick={onStop} />
          </>
        ) : (
          <>
            <span {...stylex.props(s.grow, s.truncate, live.status === 'failed' ? s.bad : s.quiet)}>{activityOf(agent, live)}</span>
            {(live.status === 'failed' || live.status === 'stopped') && <Button label={agent.retry && live.status === 'failed' ? 'Retry with a 300s limit' : 'Start again'} variant="primary" onClick={onRetry} />}
          </>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function SubAgentMonitor() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [lives, setLives] = useState(OPENING);
  const [turns, setTurns] = useState(TURNS);
  const [isOpen, setIsOpen] = useState(true);
  const [showsDismissed, setShowsDismissed] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLUListElement>(null);
  const nextId = useRef(10);

  const patch = (id: string, change: Partial<Live>) => setLives(now => ({...now, [id]: {...now[id], ...change}}));

  const active = AGENTS.filter(agent => lives[agent.id].status === 'running');
  const isTicking = active.length > 0;
  useEffect(() => {
    if (!isTicking) {
      return undefined;
    }
    const timer = setInterval(
      () =>
        setLives(now =>
          Object.fromEntries(
            Object.entries(now).map(([id, live]) => {
              if (live.status !== 'running') return [id, live];
              return [id, {...live, elapsed: Math.min(lengthOf(runOf(byId(id), live)), live.elapsed + 0.2)}];
            }),
          ),
        ),
      200,
    );
    return () => clearInterval(timer);
  }, [isTicking]);

  // Close out finished runs: settle the row, report in chat, free what waited.
  useEffect(() => {
    const ended = AGENTS.filter(agent => lives[agent.id].status === 'running' && lives[agent.id].elapsed >= lengthOf(runOf(agent, lives[agent.id])));
    if (ended.length === 0) {
      return;
    }
    setLives(now => {
      const next = {...now};
      for (const agent of ended) {
        next[agent.id] = {...next[agent.id], status: runOf(agent, next[agent.id]).outcome};
      }
      for (const agent of AGENTS) {
        if (next[agent.id].status === 'waiting' && agent.after && next[agent.after].status === 'done') {
          next[agent.id] = {...next[agent.id], status: 'running'};
        }
      }
      return next;
    });
    setTurns(now => [...now, ...ended.map(agent => ({id: \`t\${nextId.current++}\`, from: 'flock' as const, agent: agent.id, status: runOf(agent, lives[agent.id]).outcome, text: runOf(agent, lives[agent.id]).report}))]);
  }, [lives]);

  const dismissedCount = AGENTS.filter(agent => lives[agent.id].isDismissed).length;
  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [turns, isOpen, showsDismissed, dismissedCount]);

  // Dismissed agents open below the fold, so bring them into view.
  useEffect(() => {
    if (showsDismissed && rows.current) {
      rows.current.scrollTop = rows.current.scrollHeight;
    }
  }, [showsDismissed]);

  const say = (from: Turn['from'], text: string) => setTurns(now => [...now, {id: \`t\${nextId.current++}\`, from, text}]);
  const retry = (id: string) => {
    const wasFailed = lives[id].status === 'failed';
    patch(id, {status: 'running', elapsed: 0, isRetry: wasFailed && byId(id).retry !== undefined, isDismissed: false, notes: []});
  };
  const note = (id: string, text: string) => patch(id, {notes: [...lives[id].notes, {at: lives[id].elapsed, text}]});

  const send = () => {
    const text = draft.trim();
    if (!text) {
      return;
    }
    setDraft('');
    say('you', text);
    active.forEach(agent => note(agent.id, text));
    say('flock', active.length > 0 ? \`I passed that to \${active.map(agent => \`“\${agent.title}”\`).join(' and ')}. They will pick it up at their next step.\` : 'Nothing is running right now. Retry a job or tell me what to start next.');
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  const shown = AGENTS.filter(agent => !lives[agent.id].isDismissed);
  const hidden = AGENTS.filter(agent => lives[agent.id].isDismissed);
  const count = (status: Status) => shown.filter(agent => lives[agent.id].status === status).length;
  const finished = shown.filter(agent => lives[agent.id].status === 'done');
  const open = viewing === null ? null : byId(viewing);

  const rowFor = (agent: Agent) => (
    <AgentRow
      key={agent.id}
      agent={agent}
      live={lives[agent.id]}
      onOpen={() => setViewing(agent.id)}
      onStop={() => patch(agent.id, {status: 'stopped'})}
      onRetry={() => retry(agent.id)}
      onDismiss={isDismissed => patch(agent.id, {isDismissed})}
    />
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <FlockMark />
              <Heading level={4} accessibilityLevel={1} maxLines={1} xstyle={s.grow}>
                Q3 launch prep
              </Heading>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.column)}>
              <div ref={log} {...stylex.props(s.log)}>
                <div {...stylex.props(s.lane)} role="log" aria-label="Conversation">
                  {turns.map(turn => (
                    <div key={turn.id} {...stylex.props(s.turn, turn.from === 'you' && s.you)}>
                      {turn.agent && (
                        <Tap xstyle={s.who} onClick={() => setViewing(turn.agent ?? null)}>
                          <StepRing run={byId(turn.agent).run} live={{...fresh(turn.status ?? 'done', 9999)}} size={18} />
                          {byId(turn.agent).title}
                        </Tap>
                      )}
                      {turn.from === 'you' ? turn.text : <p {...stylex.props(s.prose)}>{turn.text}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div {...stylex.props(s.foot)}>
                <div {...stylex.props(s.footLane)}>
                  <section aria-label="Agents" {...stylex.props(s.tray)}>
                    <Tap xstyle={s.trayHead} aria-expanded={isOpen} aria-label={\`\${isOpen ? 'Hide' : 'Show'} agents\`} onClick={() => setIsOpen(!isOpen)}>
                      {!isOpen && (
                        <span {...stylex.props(s.rings)}>
                          {shown.map(agent => (
                            <StepRing key={agent.id} run={runOf(agent, lives[agent.id])} live={lives[agent.id]} size={20} />
                          ))}
                        </span>
                      )}
                      <span {...stylex.props(s.counts)}>
                        {count('running') > 0 && <span {...stylex.props(s.busy, s.strong)}>{count('running')} running</span>}
                        {count('failed') > 0 && <span {...stylex.props(s.bad, s.strong)}>{count('failed')} failed</span>}
                        {count('waiting') > 0 && !(isPhone && !isOpen) && <span {...stylex.props(s.quiet)}>{count('waiting')} waiting</span>}
                        {count('stopped') > 0 && !isPhone && <span {...stylex.props(s.quiet)}>{count('stopped')} stopped</span>}
                        {count('done') > 0 && !(isPhone && !isOpen) && <span {...stylex.props(s.good)}>{count('done')} done</span>}
                        {shown.length === 0 && <span {...stylex.props(s.quiet)}>No agents to show</span>}
                      </span>
                      <span {...stylex.props(s.chevron, !isOpen && s.chevronShut)}>
                        <Icon icon={ChevronDownIcon} size="sm" color="inherit" />
                      </span>
                    </Tap>
                    {isOpen && (
                      <>
                        <ul ref={rows} {...stylex.props(s.rows)}>
                          {shown.map(rowFor)}
                          {shown.length === 0 && <li {...stylex.props(s.groupLabel)}>Every agent is dismissed. Show them again below.</li>}
                          {showsDismissed && hidden.length > 0 && (
                            <>
                              <li {...stylex.props(s.groupLabel)}>Dismissed</li>
                              {hidden.map(rowFor)}
                            </>
                          )}
                        </ul>
                        <div {...stylex.props(s.bulk)}>
                          {active.length > 0 && <Button size="sm" variant="ghost" label="Stop all" onClick={() => active.forEach(agent => patch(agent.id, {status: 'stopped'}))} />}
                          {finished.length > 0 && <Button size="sm" variant="ghost" label={\`Dismiss \${finished.length} done\`} onClick={() => finished.forEach(agent => patch(agent.id, {isDismissed: true}))} />}
                          {hidden.length > 0 && <Button size="sm" variant="ghost" label={showsDismissed ? 'Hide dismissed' : \`Show \${hidden.length} dismissed\`} onClick={() => setShowsDismissed(!showsDismissed)} />}
                          {showsDismissed && hidden.length > 1 && <Button size="sm" variant="ghost" label="Restore all" onClick={() => hidden.forEach(agent => patch(agent.id, {isDismissed: false}))} />}
                        </div>
                      </>
                    )}
                  </section>
                  <div {...stylex.props(s.box)}>
                    <textarea aria-label="Message Flock" placeholder={active.length > 0 ? \`Message Flock and \${active.length} running \${active.length === 1 ? 'agent' : 'agents'}\` : 'Message Flock'} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} {...stylex.props(s.field)} />
                    <IconButton label="Send" variant="primary" size="lg" icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} isDisabled={draft.trim() === ''} onClick={send} />
                  </div>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
      <Dialog isOpen={open !== null} onOpenChange={isShown => !isShown && setViewing(null)} width={720} padding={0} variant={isPhone ? 'fullscreen' : 'standard'} aria-label="Agent transcript">
        {open && (
          <Transcript
            key={open.id}
            agent={open}
            live={lives[open.id]}
            onClose={() => setViewing(null)}
            onMove={by => setViewing(AGENTS[(AGENTS.indexOf(open) + by + AGENTS.length) % AGENTS.length].id)}
            onStop={() => patch(open.id, {status: 'stopped'})}
            onRetry={() => retry(open.id)}
            onNote={text => note(open.id, text)}
          />
        )}
      </Dialog>
    </div>
  );
}
`;export{e as default};