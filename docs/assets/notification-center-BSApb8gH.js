var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Navi — app chrome with a notification tray and a corner toast stack.
 *
 * Frame: AppShell with a TopNav whose bell opens a 408px tray (Astryx Popover)
 * over a runs page. The tray starts pinned open: while pinned it ignores
 * outside clicks and the page reserves room beside it; unpinned, it behaves as
 * an ordinary light-dismiss popover and the page takes the width back.
 *
 * Notifications, toasts and runs share state. Approving a run in the tray
 * starts it on the page, opening a notification points at its run, and a
 * dismissed toast is filed in the tray as unread, so the bell always counts
 * exactly the unread dots you can see.
 *
 * Responsive contract:
 *   >=1200px  page column | pinned tray, toasts below the tray
 *   <1200px   the tray floats over the page
 *   <768px    the tray fills the width above the toast stack; run rows drop
 *             branch and duration
 *
 * Fixture policy: fixed time labels; the refresh delay is the only timer.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AppShell} from '@astryxdesign/core/AppShell';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TopNav, TopNavHeading, TopNavItem} from '@astryxdesign/core/TopNav';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  BellIcon,
  CalendarClockIcon,
  CheckCheckIcon,
  CheckIcon,
  ClockIcon,
  GitForkIcon,
  HandIcon,
  MailOpenIcon,
  MailIcon,
  PinIcon,
  PinOffIcon,
  PlayIcon,
  RefreshCwIcon,
  RotateCwIcon,
  SparklesIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type RunState = 'running' | 'waiting' | 'done' | 'failed';

interface Run {
  id: number;
  title: string;
  startedBy: string;
  branch: string;
  duration: string;
  when: string;
  state: RunState;
  /** Steps finished, out of \`steps\`. */
  progress: number;
  steps: number;
}

const INITIAL_RUNS: Run[] = [
  {id: 91, title: 'Migrate billing jobs to the new queue', startedBy: 'Alicia Romero', branch: 'queue-migration', duration: '12 min', when: '2:06 PM', state: 'waiting', progress: 4, steps: 7},
  {id: 90, title: 'Fix flaky checkout tests', startedBy: 'Dana Whitfield', branch: 'checkout-flakes', duration: '6 min', when: '2:20 PM', state: 'running', progress: 3, steps: 5},
  {id: 89, title: 'Morning pull request digest', startedBy: 'Schedule', branch: 'main', duration: '1 min', when: '2:14 PM', state: 'done', progress: 3, steps: 3},
  {id: 88, title: 'Update the Ruby SDK to 3.4', startedBy: 'Ben Ashworth', branch: 'ruby-3-4', duration: '19 min', when: '1:32 PM', state: 'failed', progress: 5, steps: 8},
  {id: 87, title: 'Write release notes for 7.12', startedBy: 'Dana Whitfield', branch: 'main', duration: '3 min', when: '11:48 AM', state: 'done', progress: 4, steps: 4},
  {id: 86, title: 'Backfill order totals in batches of 50', startedBy: 'Dana Whitfield', branch: 'backfill-orders', duration: '41 min', when: '10:15 AM', state: 'done', progress: 6, steps: 6},
  {id: 85, title: 'Remove unused feature flags', startedBy: 'Alicia Romero', branch: 'flag-cleanup', duration: '8 min', when: '9:50 AM', state: 'done', progress: 5, steps: 5},
  {id: 84, title: 'Nightly repository scan', startedBy: 'Schedule', branch: 'main', duration: '14 min', when: '3:00 AM', state: 'done', progress: 3, steps: 3},
];

type NoticeKind = 'approval' | 'failed' | 'schedule' | 'person' | 'fork' | 'skill' | 'done';

interface Notice {
  id: string;
  kind: NoticeKind;
  title: string;
  body: string;
  when: string;
  day: 'Today' | 'Earlier';
  isUnread: boolean;
  person?: string;
  runId?: number;
  snoozedUntil?: string;
}

const INITIAL_NOTICES: Notice[] = [
  {id: 'n1', kind: 'approval', title: 'Run 91 needs your approval', body: 'It wants to pause the old billing queue for about two minutes.', when: '2:18 PM', day: 'Today', isUnread: true, runId: 91},
  {id: 'n2', kind: 'schedule', title: 'Your pull request digest is ready', body: 'Four are waiting on you. The oldest has been open for three days.', when: '2:14 PM', day: 'Today', isUnread: true, runId: 89},
  {id: 'n3', kind: 'failed', title: 'Ruby SDK update stopped at step 6', body: 'Two specs fail on Ruby 3.4 because of a changed error message.', when: '1:51 PM', day: 'Today', isUnread: true, runId: 88},
  {id: 'n4', kind: 'person', title: 'Alicia Romero joined Growth', body: 'They accepted the invite you sent on Tuesday.', when: '11:02 AM', day: 'Today', isUnread: false, person: 'Alicia Romero'},
  {id: 'n5', kind: 'fork', title: 'Backfill copied with smaller batches', body: 'Run 86 started from step 3 with 50 orders at a time.', when: 'Yesterday', day: 'Earlier', isUnread: false, runId: 86},
  {id: 'n6', kind: 'skill', title: 'The review skill is now version 3', body: 'It leaves fewer style comments and understands Ruby.', when: 'Jun 28', day: 'Earlier', isUnread: false},
];

interface ToastItem {
  id: string;
  kind: NoticeKind;
  title: string;
  body: string;
  person?: string;
  runId?: number;
}

const INITIAL_TOASTS: ToastItem[] = [
  {id: 't1', kind: 'done', title: 'Repository scan finished', body: 'Three stale branches found.', runId: 84},
  {id: 't2', kind: 'person', title: 'Ben Ashworth mentioned you', person: 'Ben Ashworth', body: 'On the Ruby SDK update.', runId: 88},
];

const INITIAL_SCHEDULES = [
  {id: 's1', title: 'Morning pull request digest', cadence: 'Weekdays at 2:14 PM', isOn: true},
  {id: 's2', title: 'Nightly repository scan', cadence: 'Every day at 3:00 AM', isOn: true},
  {id: 's3', title: 'Dependency updates', cadence: 'Mondays at 6:00 AM', isOn: true},
  {id: 's4', title: 'Stale branch clean-up', cadence: 'First of the month', isOn: false},
];

const SNOOZE_OPTIONS = ['In an hour', 'Tomorrow', 'Next week'];

const KIND: Record<NoticeKind, {icon: typeof BellIcon; tone: string}> = {
  approval: {icon: HandIcon, tone: 'yellow'},
  failed: {icon: TriangleAlertIcon, tone: 'red'},
  schedule: {icon: CalendarClockIcon, tone: 'blue'},
  person: {icon: BellIcon, tone: 'purple'},
  fork: {icon: GitForkIcon, tone: 'teal'},
  skill: {icon: SparklesIcon, tone: 'purple'},
  done: {icon: CheckIcon, tone: 'green'},
};

const STATE_LABEL: Record<RunState, string> = {
  running: 'Running',
  waiting: 'Waiting for you',
  done: 'Done',
  failed: 'Failed',
};

// ============= STYLES =============

/**
 * Navi lime. Inline custom properties, because the StyleX build downlevels
 * light-dark() literals into an undefined polyfill.
 */
const BRAND_VARS = {
  '--navi-brand': 'light-dark(#4F7000, #C4F056)',
  '--navi-soft': 'light-dark(rgba(79, 112, 0, 0.10), rgba(196, 240, 86, 0.12))',
  '--navi-mark': 'light-dark(#1D2608, #C4F056)',
  '--navi-mark-ink': 'light-dark(#C4F056, #1D2608)',
} as CSSProperties;

const BRAND = 'var(--navi-brand)';
const PHONE = '@media (max-width: 767px)';
const FLOATING = '@media (max-width: 1199px)';
const TOUCH = '@media (hover: none)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const spin = stylex.keyframes({to: {transform: 'rotate(360deg)'}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(16px)'}});

const s = stylex.create({
  root: {display: 'contents', fontSize: '0.875rem', lineHeight: '20px'},
  mark: {width: 26, height: 26, display: 'block'},
  navItems: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, gap: 2, marginInlineStart: {default: 8, [PHONE]: 0}},
  bellWrap: {position: 'relative', display: 'inline-flex'},
  bell: {
    width: 36,
    height: 36,
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: FOCUS,
  },
  bellOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover': 'var(--color-overlay-pressed)'}},
  pill: {
    position: 'absolute',
    top: -7,
    insetInlineStart: 10,
    minWidth: 17,
    height: 17,
    boxSizing: 'border-box',
    paddingInline: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-error)',
    color: 'var(--color-on-error)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
    fontSize: '0.6875rem',
    lineHeight: '17px',
    fontWeight: 700,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},

  // ---- page ----
  page: {
    maxWidth: 1080,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingTop: {default: 32, [PHONE]: 20},
    paddingBottom: 48,
  },
  pageBeside: {
    maxWidth: {default: 'none', [FLOATING]: 1080},
    paddingInlineEnd: {default: 496, [FLOATING]: 32, [PHONE]: 16},
  },
  head: {display: 'flex', alignItems: 'flex-end', gap: 16, marginBottom: 20},
  title: {fontSize: '1.5rem', lineHeight: '30px', letterSpacing: '-0.015em'},
  run: {
    display: 'grid',
    gridTemplateColumns: {
      default: '20px minmax(0, 1fr) 128px 64px 104px',
      '@media (max-width: 1023px)': '20px minmax(0, 1fr) 64px 104px',
      [PHONE]: '20px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 14,
    minHeight: 68,
    paddingInline: 12,
    marginInline: -12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  },
  runLit: {backgroundColor: 'var(--navi-soft)', borderRadius: 'var(--radius-element)', borderBottomColor: 'transparent'},
  runTitle: {display: 'block', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  runSub: {display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  steps: {display: 'inline-flex', gap: 2, flexShrink: 0},
  step: {width: 10, height: 4, borderRadius: 2, backgroundColor: 'var(--color-overlay-pressed)'},
  stepDone: {backgroundColor: 'var(--color-icon-secondary)'},
  stepLive: {backgroundColor: BRAND},
  stepWait: {backgroundColor: 'var(--color-warning)'},
  stepBad: {backgroundColor: 'var(--color-error)'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums'},
  hideTablet: {display: {default: 'block', '@media (max-width: 1023px)': 'none'}},
  hidePhone: {display: {default: 'block', [PHONE]: 'none'}},
  end: {display: 'flex', justifyContent: 'flex-end', alignItems: 'center', textAlign: 'end'},
  spinner: {
    transformOrigin: '50% 50%',
    animationName: {default: spin, [CALM]: 'none'},
    animationDuration: '1.4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  glyph: {display: 'block', width: 18, height: 18},
  schedule: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 64, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},

  // ---- tray ----
  trayPopover: {marginTop: 8},
  tray: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxHeight: {default: 'calc(100dvh - 232px)', [PHONE]: 'calc(100dvh - 216px)'},
    minHeight: 280,
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  trayHead: {display: 'flex', alignItems: 'center', gap: 2, paddingTop: 12, paddingInlineStart: 16, paddingInlineEnd: 10},
  trayFilter: {display: 'grid', paddingInline: 16, paddingTop: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  trayScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: 6},
  day: {margin: 0, paddingTop: 10, paddingBottom: 4, paddingInline: 10, fontSize: '0.75rem', lineHeight: '16px', fontWeight: 500, color: 'var(--color-text-secondary)'},
  notice: {
    '--tools': {default: '0', ':hover': '1', ':has(:focus-visible)': '1', '@media (hover: none)': '1'},
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr)',
    columnGap: 12,
    padding: 10,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  tileWrap: {position: 'relative', width: 34, height: 34},
  tile: {width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 10},
  tint: (background: string, color: string) => ({backgroundColor: background, color}),
  dot: {
    position: 'absolute',
    top: -3,
    insetInlineStart: -3,
    width: 10,
    height: 10,
    borderRadius: 'var(--radius-full)',
    backgroundColor: BRAND,
    boxShadow: '0 0 0 2px var(--color-background-popover)',
    transitionProperty: 'transform',
    transitionDuration: {default: '180ms', [CALM]: '0ms'},
  },
  dotRead: {transform: 'scale(0)'},
  noticeOpen: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'var(--font-family-body)',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
    // Stretch the hit area over the whole row.
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'var(--radius-element)',
      outline: FOCUS,
    },
  },
  noticeTitleRow: {display: 'flex', alignItems: 'baseline', gap: 10},
  noticeTitle: {textWrap: 'pretty', flexGrow: 1, minWidth: 0, fontSize: '0.875rem', lineHeight: '19px', color: 'var(--color-text-primary)'},
  noticeUnread: {fontWeight: 600},
  noticeBody: {
    marginTop: 2,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  when: {flexShrink: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  choices: {position: 'relative', zIndex: 1, display: 'flex', gap: 6, marginTop: 8, gridColumnStart: 2},
  tools: {
    // Over the time label with a pointer; its own line where there is no hover.
    position: {default: 'absolute', [TOUCH]: 'static'},
    gridColumnStart: 2,
    justifySelf: 'start',
    top: 5,
    insetInlineEnd: 5,
    zIndex: 2,
    display: 'flex',
    gap: 1,
    padding: {default: 2, [TOUCH]: 0},
    marginTop: {default: 0, [TOUCH]: 4},
    marginInlineStart: {default: 0, [TOUCH]: -6},
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'var(--color-background-popover)', [TOUCH]: 'transparent'},
    boxShadow: {default: 'var(--shadow-low)', [TOUCH]: 'none'},
    opacity: 'var(--tools)',
  },
  loading: {display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr)', columnGap: 12, padding: 10},
  loadingLines: {display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 3},
  trayEmpty: {display: 'grid', placeItems: 'center', minHeight: 220, paddingInline: 24},
  spinning: {display: 'inline-flex', animationName: {default: spin, [CALM]: 'none'}, animationDuration: '0.9s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},

  // ---- toasts ----
  toasts: {
    position: 'fixed',
    zIndex: 40,
    insetInlineEnd: {default: 24, [PHONE]: 12},
    bottom: {default: 24, [PHONE]: 12},
    width: {default: 408, [PHONE]: 'calc(100vw - 24px)'},
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignItems: 'end',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  toastSlot: {
    gridArea: '1 / 1',
    transformOrigin: '50% 100%',
    transitionProperty: 'transform, opacity',
    transitionTimingFunction: 'var(--ease-standard)',
    transitionDuration: {default: '280ms', [CALM]: '0ms'},
  },
  toastAt: (transform: string, opacity: number, zIndex: number) => ({transform, opacity, zIndex}),
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 76,
    boxSizing: 'border-box',
    paddingInlineStart: 14,
    paddingInlineEnd: 8,
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, [CALM]: 'none'},
    animationDuration: '320ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  fixed: {flexShrink: 0},
  toastTitle: {display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  toastBody: {display: 'block', fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

/** A north needle: the lit half points where you are going. */
function NaviMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="13" style={{fill: 'var(--navi-mark)'}} />
      <path d="M13 5.2 18.4 20 13 16.6z" style={{fill: 'var(--navi-mark-ink)'}} />
      <path d="M13 5.2 7.6 20 13 16.6z" style={{fill: 'var(--navi-mark-ink)'}} opacity="0.55" />
    </svg>
  );
}

function RunGlyph({run}: {run: Run}) {
  const c = 2 * Math.PI * 7;
  const color =
    run.state === 'failed' ? 'var(--color-error)' : run.state === 'waiting' ? 'var(--color-icon-warning)' : run.state === 'running' ? BRAND : 'var(--color-icon-green)';
  return (
    <svg viewBox="0 0 18 18" role="img" aria-label={STATE_LABEL[run.state]} style={{color}} {...stylex.props(s.glyph)}>
      {run.state === 'running' && (
        <g {...stylex.props(s.spinner)}>
          <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={\`\${c * 0.3} \${c}\`} />
        </g>
      )}
      {run.state === 'waiting' && (
        <>
          <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 2.5" />
          <path d="M7.3 6.500v5M10.7 6.500v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {run.state === 'done' && (
        <>
          <circle cx="9" cy="9" r="8" fill="currentColor" opacity="0.18" />
          <path d="m5.6 9.3 2.3 2.3 4.5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {run.state === 'failed' && (
        <>
          <circle cx="9" cy="9" r="8" fill="currentColor" opacity="0.16" />
          <path d="m6.3 6.3 5.4 5.400M11.7 6.300l-5.4 5.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function RunRow({run, isLit, onApprove, onRetry}: {run: Run; isLit: boolean; onApprove: () => void; onRetry: () => void}) {
  return (
    <li id={\`run-\${run.id}\`} {...stylex.props(s.run, isLit && s.runLit)}>
      <RunGlyph run={run} />
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.runTitle)}>{run.title}</span>
        <span {...stylex.props(s.runSub)}>
          <span role="img" aria-label={\`Step \${run.progress} of \${run.steps}\`} {...stylex.props(s.steps)}>
            {Array.from({length: run.steps}, (_, i) => (
              <span
                key={i}
                {...stylex.props(
                  s.step,
                  i < run.progress && s.stepDone,
                  i === run.progress && run.state === 'running' && s.stepLive,
                  i === run.progress && run.state === 'waiting' && s.stepWait,
                  i === run.progress && run.state === 'failed' && s.stepBad,
                )}
              />
            ))}
          </span>
          <span {...stylex.props(s.runTitle)} style={{fontWeight: 400}}>
            {run.startedBy === 'Schedule' ? 'On schedule' : run.startedBy}
          </span>
        </span>
      </span>
      <span {...stylex.props(s.mono, s.quiet, s.hideTablet)}>{run.branch}</span>
      <span {...stylex.props(s.quiet, s.hidePhone)}>{run.duration}</span>
      <span {...stylex.props(s.end)}>
        {run.state === 'waiting' ? (
          <Button label="Approve" size="sm" variant="primary" onClick={onApprove} />
        ) : run.state === 'failed' ? (
          <Button label="Retry" size="sm" variant="secondary" icon={<Icon icon={RotateCwIcon} size="xsm" />} onClick={onRetry} />
        ) : (
          <span {...stylex.props(s.quiet)}>{run.when}</span>
        )}
      </span>
    </li>
  );
}

function KindTile({kind, person}: {kind: NoticeKind; person?: string}) {
  const {icon, tone} = KIND[kind];
  if (person) {
    return (
      <Avatar
        name={person}
        size={36}
        alt=""
        style={{'--color-neutral': \`var(--color-background-\${tone})\`, '--color-text-secondary': \`var(--color-text-\${tone})\`, width: 34, height: 34} as CSSProperties}
      />
    );
  }
  return (
    <span {...stylex.props(s.tile, s.tint(\`var(--color-background-\${tone})\`, \`var(--color-text-\${tone})\`))}>
      <Icon icon={icon} size="sm" color="inherit" />
    </span>
  );
}

interface NoticeRowProps {
  notice: Notice;
  onOpen: () => void;
  onToggleRead: () => void;
  onSnooze: (until: string | undefined) => void;
  onClear: () => void;
  choices?: ReactNode;
}

function NoticeRow({notice, onOpen, onToggleRead, onSnooze, onClear, choices}: NoticeRowProps) {
  return (
    <li {...stylex.props(s.notice)}>
      <span {...stylex.props(s.tileWrap)}>
        <KindTile kind={notice.kind} person={notice.person} />
        <span {...stylex.props(s.dot, !notice.isUnread && s.dotRead)} />
      </span>
      <button type="button" onClick={onOpen} {...stylex.props(s.noticeOpen)}>
        <span {...stylex.props(s.noticeTitleRow)}>
          <span {...stylex.props(s.noticeTitle, notice.isUnread && s.noticeUnread)}>
            {notice.title}
            {notice.isUnread && <span style={{position: 'absolute', clipPath: 'inset(50%)'}}>, unread</span>}
          </span>
          <span {...stylex.props(s.when)}>{notice.snoozedUntil ?? notice.when}</span>
        </span>
        <span {...stylex.props(s.noticeBody)}>{notice.body}</span>
      </button>
      {choices && <div {...stylex.props(s.choices)}>{choices}</div>}
      <div role="group" aria-label={\`Actions for \${notice.title}\`} {...stylex.props(s.tools)}>
        <IconButton
          label={notice.isUnread ? 'Mark as read' : 'Mark as unread'}
          tooltip={notice.isUnread ? 'Mark as read' : 'Mark as unread'}
          size="sm"
          variant="ghost"
          icon={<Icon icon={notice.isUnread ? MailOpenIcon : MailIcon} size="sm" />}
          onClick={onToggleRead}
        />
        {notice.snoozedUntil ? (
          <IconButton label="Bring back now" tooltip="Bring back now" size="sm" variant="ghost" icon={<Icon icon={BellIcon} size="sm" />} onClick={() => onSnooze(undefined)} />
        ) : (
          <DropdownMenu
            button={{label: 'Snooze', isIconOnly: true, size: 'sm', variant: 'ghost', icon: <Icon icon={ClockIcon} size="sm" />}}
            hasChevron={false}
            menuWidth={152}
            alignment="end"
            items={SNOOZE_OPTIONS.map(option => ({label: option, onClick: () => onSnooze(option)}))}
          />
        )}
        <IconButton label="Clear" tooltip="Clear" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClear} />
      </div>
    </li>
  );
}

/** Newest in front; hovering or focusing the stack fans it out. */
function ToastStack({toasts, onView, onDismiss}: {toasts: ToastItem[]; onView: (toast: ToastItem) => void; onDismiss: (toast: ToastItem) => void}) {
  const [isOpen, setIsOpen] = useState(false);
  if (toasts.length === 0) return null;
  return (
    <ol
      aria-label="Recent updates"
      aria-live="polite"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
      {...stylex.props(s.toasts)}>
      {toasts.map((toast, i) => {
        const depth = toasts.length - 1 - i;
        const transform = isOpen ? \`translateY(\${-depth * 84}px)\` : \`translateY(\${-depth * 10}px) scale(\${1 - depth * 0.05})\`;
        return (
          <li key={toast.id} {...stylex.props(s.toastSlot, s.toastAt(transform, depth > 2 && !isOpen ? 0 : 1, i))}>
            <div {...stylex.props(s.toast)}>
              <KindTile kind={toast.kind} person={toast.person} />
              <span {...stylex.props(s.grow)}>
                <span {...stylex.props(s.toastTitle)}>{toast.title}</span>
                <span {...stylex.props(s.toastBody)}>{toast.body}</span>
              </span>
              {toast.runId !== undefined && <Button label="View" size="sm" variant="secondary" xstyle={s.fixed} onClick={() => onView(toast)} />}
              <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => onDismiss(toast)} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ============= PAGE =============

export default function NotificationCenterTemplate() {
  const [page, setPage] = useState<'runs' | 'schedules'>('runs');
  const [runs, setRuns] = useState(INITIAL_RUNS);
  const [schedules, setSchedules] = useState(INITIAL_SCHEDULES);
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [toasts, setToasts] = useState(INITIAL_TOASTS);
  const [filter, setFilter] = useState('all');
  const [isOpen, setIsOpen] = useState(true);
  const [isPinned, setIsPinned] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [litRun, setLitRun] = useState<number | null>(null);
  const [serial, setSerial] = useState(1);
  const refreshTimer = useRef<number | undefined>(undefined);
  const isPhone = useMediaQuery('(max-width: 767px)');

  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);

  const active = notices.filter(notice => !notice.snoozedUntil);
  const unread = active.filter(notice => notice.isUnread).length;
  const snoozed = notices.filter(notice => notice.snoozedUntil);
  const shown = filter === 'snoozed' ? snoozed : filter === 'unread' ? active.filter(notice => notice.isUnread) : active;

  const patchNotice = (id: string, change: Partial<Notice>) =>
    setNotices(prev => prev.map(notice => (notice.id === id ? {...notice, ...change} : notice)));
  const patchRun = (id: number, change: Partial<Run>) =>
    setRuns(prev => prev.map(run => (run.id === id ? {...run, ...change} : run)));

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    setSerial(n => n + 1);
    setToasts(prev => [...prev, {...toast, id: \`new-\${serial}\`}]);
  };

  const reveal = (runId: number | undefined) => {
    if (runId === undefined) return;
    setPage('runs');
    setLitRun(runId);
    if (isPhone) setIsOpen(false);
    requestAnimationFrame(() => document.getElementById(\`run-\${runId}\`)?.scrollIntoView({block: 'nearest'}));
  };

  const approve = (runId: number) => {
    patchRun(runId, {state: 'running'});
    setNotices(prev => prev.filter(notice => !(notice.kind === 'approval' && notice.runId === runId)));
    pushToast({kind: 'done', title: \`Run \${runId} is moving again\`, body: 'You approved pausing the old queue.', runId});
  };
  const deny = (runId: number) => {
    patchRun(runId, {state: 'failed'});
    setNotices(prev => prev.filter(notice => !(notice.kind === 'approval' && notice.runId === runId)));
  };
  const retry = (runId: number) => {
    patchRun(runId, {state: 'running', progress: 0, when: 'Now'});
    pushToast({kind: 'schedule', title: \`Run \${runId} started again\`, body: 'From the first step, on the same branch.', runId});
  };
  const start = () => {
    const id = Math.max(...runs.map(run => run.id)) + 1;
    setPage('runs');
    setRuns(prev => [{id, title: 'Review open pull requests', startedBy: 'Dana Whitfield', branch: 'main', duration: '0 min', when: 'Now', state: 'running', progress: 0, steps: 4}, ...prev]);
    pushToast({kind: 'schedule', title: \`Run \${id} started\`, body: 'Reviewing open pull requests.', runId: id});
  };

  /** A dismissed toast is not lost: it lands in the tray as unread. */
  const fileToast = (toast: ToastItem, isUnread: boolean) => {
    setToasts(prev => prev.filter(item => item.id !== toast.id));
    setNotices(prev => [{...toast, id: \`from-\${toast.id}\`, when: 'Now', day: 'Today', isUnread}, ...prev]);
  };

  const refresh = () => {
    setIsLoading(true);
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => setIsLoading(false), 900);
  };

  const emptyCopy: Record<string, {title: string; description: string}> = {
    all: {title: 'All clear', description: 'New activity from your runs and team lands here.'},
    unread: {title: 'You have read everything', description: 'Switch to All to look back.'},
    snoozed: {title: 'Nothing snoozed', description: 'Snooze a notification and it waits here until it is due.'},
  };

  const tray = (
    <div {...stylex.props(s.tray)} style={BRAND_VARS}>
      <div {...stylex.props(s.trayHead)}>
        <span {...stylex.props(s.grow)}>
          <Heading level={2} style={{fontSize: '1rem'}}>Notifications</Heading>
        </span>
        <IconButton label="Mark all as read" tooltip="Mark all as read" size="sm" variant="ghost" isDisabled={unread === 0} icon={<Icon icon={CheckCheckIcon} size="sm" />} onClick={() => setNotices(prev => prev.map(notice => (notice.snoozedUntil ? notice : {...notice, isUnread: false})))} />
        <IconButton label="Refresh" tooltip="Refresh" size="sm" variant="ghost" icon={<span {...stylex.props(isLoading && s.spinning)}><Icon icon={RefreshCwIcon} size="sm" /></span>} onClick={refresh} />
        <IconButton label={isPinned ? 'Unpin' : 'Keep open'} tooltip={isPinned ? 'Unpin' : 'Keep open'} size="sm" variant="ghost" icon={<Icon icon={isPinned ? PinOffIcon : PinIcon} size="sm" />} onClick={() => setIsPinned(on => !on)} />
        <IconButton label="Close notifications" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsOpen(false)} />
      </div>
      <div {...stylex.props(s.trayFilter)}>
        <SegmentedControl label="Show" size="sm" layout="fill" value={filter} onChange={setFilter}>
          <SegmentedControlItem value="all" label="All" />
          <SegmentedControlItem value="unread" label={unread ? \`Unread \${unread}\` : 'Unread'} />
          <SegmentedControlItem value="snoozed" label={snoozed.length ? \`Snoozed \${snoozed.length}\` : 'Snoozed'} />
        </SegmentedControl>
      </div>
      <div aria-busy={isLoading} {...stylex.props(s.trayScroll)}>
        {isLoading ? (
          Array.from({length: 4}, (_, i) => (
            <div key={i} {...stylex.props(s.loading)}>
              <Skeleton width={34} height={34} index={i} />
              <span {...stylex.props(s.loadingLines)}>
                <Skeleton width="62%" height={12} index={i} />
                <Skeleton width="90%" height={10} index={i} />
              </span>
            </div>
          ))
        ) : shown.length === 0 ? (
          <div {...stylex.props(s.trayEmpty)}>
            <EmptyState isCompact icon={<Icon icon={BellIcon} size="lg" color="secondary" />} {...emptyCopy[filter]} />
          </div>
        ) : (
          (['Today', 'Earlier'] as const).map(day => {
            const own = shown.filter(notice => notice.day === day);
            if (own.length === 0) return null;
            return (
              <section key={day}>
                <h3 {...stylex.props(s.day)}>{filter === 'snoozed' ? \`From \${day.toLowerCase()}\` : day}</h3>
                <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
                  {own.map(notice => (
                    <NoticeRow
                      key={notice.id}
                      notice={notice}
                      onOpen={() => {
                        patchNotice(notice.id, {isUnread: false});
                        reveal(notice.runId);
                      }}
                      onToggleRead={() => patchNotice(notice.id, {isUnread: !notice.isUnread})}
                      onSnooze={snoozedUntil => patchNotice(notice.id, {snoozedUntil})}
                      onClear={() => setNotices(prev => prev.filter(item => item.id !== notice.id))}
                      choices={
                        notice.kind === 'approval' && notice.runId !== undefined ? (
                          <>
                            <Button label="Approve" size="sm" variant="primary" onClick={() => approve(notice.runId ?? 0)} />
                            <Button label="Stop the run" size="sm" variant="secondary" onClick={() => deny(notice.runId ?? 0)} />
                          </>
                        ) : undefined
                      }
                    />
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );

  const busy = runs.filter(run => run.state === 'running').length;
  const waiting = runs.filter(run => run.state === 'waiting').length;

  return (
    <div {...stylex.props(s.root)} style={BRAND_VARS}>
      <AppShell
        variant="section"
        contentPadding={0}
        topNav={
          <TopNav
            label="Navi"
            heading={<TopNavHeading logo={<NaviMark />} heading="Navi" />}
            startContent={
              <div {...stylex.props(s.navItems)}>
                {(['runs', 'schedules'] as const).map(id => (
                  <TopNavItem
                    key={id}
                    label={id === 'runs' ? 'Runs' : 'Schedules'}
                    href={\`#\${id}\`}
                    isSelected={page === id}
                    onClick={event => {
                      event.preventDefault();
                      setPage(id);
                    }}
                  />
                ))}
              </div>
            }
            endContent={
              <>
                <Popover
                  isOpen={isOpen}
                  onOpenChange={setIsOpen}
                  label="Notifications"
                  placement="below"
                  alignment="end"
                  presentation="popover"
                  width={isPhone ? 'calc(100vw - 16px)' : 408}
                  padding={0}
                  hasAutoFocus={false}
                  xstyle={s.trayPopover}
                  hasLightDismiss={!isPinned}
                  content={tray}>
                  <button type="button" aria-label={unread ? \`Notifications, \${unread} unread\` : 'Notifications'} {...stylex.props(s.bell, isOpen && s.bellOn)}>
                    <span {...stylex.props(s.bellWrap)}>
                      <Icon icon={BellIcon} size="md" color="inherit" />
                      {unread > 0 && <span aria-hidden="true" {...stylex.props(s.pill)}>{unread > 9 ? '9+' : unread}</span>}
                    </span>
                  </button>
                </Popover>
                <Avatar name="Dana Whitfield" size={32} tooltip />
              </>
            }
          />
        }>
        <div {...stylex.props(s.page, isOpen && isPinned && s.pageBeside)}>
          <header {...stylex.props(s.head)}>
            <div {...stylex.props(s.grow)}>
              <Heading level={1} xstyle={s.title}>{page === 'runs' ? 'Runs' : 'Schedules'}</Heading>
              <Text color="secondary">
                {page === 'runs'
                  ? \`\${busy} running\${waiting ? \`, \${waiting} waiting for you\` : ''}\`
                  : \`\${schedules.filter(item => item.isOn).length} of \${schedules.length} on\`}
              </Text>
            </div>
            <Button label="Start a run" variant="primary" icon={<Icon icon={PlayIcon} size="sm" color="inherit" />} onClick={start} />
          </header>
          {page === 'runs' ? (
            <ul style={{listStyle: 'none', margin: 0, padding: 0}}>
              {runs.map(run => (
                <RunRow key={run.id} run={run} isLit={run.id === litRun} onApprove={() => approve(run.id)} onRetry={() => retry(run.id)} />
              ))}
            </ul>
          ) : (
            schedules.map(item => (
              <div key={item.id} {...stylex.props(s.schedule)}>
                <span {...stylex.props(s.grow)}>
                  <Text weight="medium" display="block">{item.title}</Text>
                  <Text type="supporting" display="block">{item.cadence}</Text>
                </span>
                <HStack gap={2}>
                  <Switch label={\`Run \${item.title}\`} isLabelHidden value={item.isOn} onChange={isOn => setSchedules(prev => prev.map(other => (other.id === item.id ? {...other, isOn} : other)))} />
                </HStack>
              </div>
            ))
          )}
        </div>
      </AppShell>
      <ToastStack
        toasts={toasts}
        onDismiss={toast => fileToast(toast, true)}
        onView={toast => {
          fileToast(toast, false);
          reveal(toast.runId);
        }}
      />
    </div>
  );
}
`;export{e as default};