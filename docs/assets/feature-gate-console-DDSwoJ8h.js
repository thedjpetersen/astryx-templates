var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sluice: a runtime console for feature gates.
 *
 * Frame: Layout height="fill". 56px header | gate table grouped by area |
 * 420px panel for the selected gate.
 *
 * The table answers "is anything wrong?"; the panel answers "how bad, and what
 * do I do?". Turning a gate off is the safe move, so the switch acts at once.
 * Raising a rollout is not, so the slider only stages a change until Apply.
 *
 * Telemetry is generated from each gate's rollout history. Switch a gate off or
 * change its rollout, press Refresh, and the next five-minute bar reflects it:
 * the on share, the error rates and the status all follow.
 *
 * Interaction contract:
 *   row             opens the gate in the panel
 *   switch          turns a gate off, or back on at its last rollout
 *   area menu       turns a whole area on or off; off asks first
 *   slider, Apply   stages, then commits a rollout and logs who did it
 *   hover chart     reads one five-minute window in both charts
 *
 * Responsive contract:
 *   >=1180px  table | panel
 *   <1180px   panel opens in a Drawer
 *   <760px    table drops traffic and error columns; status moves under the name
 *
 * Fixture policy: the clock starts at 14:20 and moves only on Refresh.
 */

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CircleAlertIcon,
  PowerIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';

// ============= GATES =============

type Area = 'Streaming' | 'Feedback' | 'Editor';

interface LogEntry {
  at: string;
  who: string;
  what: string;
}

interface Gate {
  id: string;
  area: Area;
  summary: string;
  owner: string;
  /** Rollout in percent. Kept while the gate is off, so on means "resume". */
  rollout: number;
  isOn: boolean;
  /** Requests per five minutes that reach the gate. Zero: no telemetry. */
  traffic: number;
  /** Error rate in percent, with the gate off and on. */
  errorOff: number;
  errorOn: number;
  /** Share of traffic that got the gate in each window, oldest first. */
  served: number[];
  log: LogEntry[];
}

const WINDOWS = 24;
const WINDOW_MINUTES = 5;
const START_MINUTE = 14 * 60 + 20;
const steady = (percent: number) => new Array<number>(WINDOWS).fill(percent);
/** \`[windows ago, percent]\` steps, oldest first. */
const stepped = (first: number, ...steps: Array<[number, number]>) =>
  steady(first).map((_, i) =>
    steps.reduce((now, [ago, percent]) => (i >= WINDOWS - ago ? percent : now), first),
  );

const INITIAL_GATES: Gate[] = [
  {
    id: 'stream-resume',
    area: 'Streaming',
    summary: 'Pick up a dropped reply where it stopped',
    owner: 'Amara Diallo',
    rollout: 100,
    isOn: true,
    traffic: 11800,
    errorOff: 1.4,
    errorOn: 0.5,
    served: steady(100),
    log: [
      {at: 'Jun 24, 10:02', who: 'Amara Diallo', what: '50% to 100%'},
      {at: 'Jun 22, 09:40', who: 'Amara Diallo', what: '10% to 50%'},
    ],
  },
  {
    id: 'tool-retry-backoff',
    area: 'Streaming',
    summary: 'Wait longer between retries of a failed tool call',
    owner: 'Jonas Weil',
    rollout: 50,
    isOn: true,
    traffic: 6400,
    errorOff: 1.1,
    errorOn: 4.6,
    served: stepped(10, [9, 50]),
    log: [
      {at: 'Today, 13:35', who: 'Jonas Weil', what: '10% to 50%'},
      {at: 'Yesterday, 16:10', who: 'Jonas Weil', what: 'Turned on at 10%'},
    ],
  },
  {
    id: 'partial-json-repair',
    area: 'Streaming',
    summary: 'Close truncated tool arguments instead of failing',
    owner: 'Mei Santos',
    rollout: 25,
    isOn: true,
    traffic: 6400,
    errorOff: 1.2,
    errorOn: 0.7,
    served: stepped(5, [15, 25]),
    log: [{at: 'Today, 13:05', who: 'Mei Santos', what: '5% to 25%'}],
  },
  {
    id: 'chunk-dedupe',
    area: 'Streaming',
    summary: 'Drop repeated chunks after a reconnect',
    owner: 'Amara Diallo',
    rollout: 100,
    isOn: true,
    traffic: 11800,
    errorOff: 0.6,
    errorOn: 0.5,
    served: steady(100),
    log: [{at: 'May 30, 11:15', who: 'Amara Diallo', what: '50% to 100%'}],
  },
  {
    id: 'abort-cleanup',
    area: 'Streaming',
    summary: 'Free the worker when someone stops a reply',
    owner: 'Jonas Weil',
    rollout: 50,
    isOn: true,
    traffic: 0,
    errorOff: 0,
    errorOn: 0,
    served: steady(50),
    log: [{at: 'Jun 12, 15:20', who: 'Jonas Weil', what: 'Turned on at 50%'}],
  },
  {
    id: 'compaction-merge',
    area: 'Streaming',
    summary: 'Merge overlapping turns when history is compacted',
    owner: 'Mei Santos',
    rollout: 10,
    isOn: false,
    traffic: 2100,
    errorOff: 0.9,
    errorOn: 3.2,
    served: stepped(10, [20, 0]),
    log: [
      {at: 'Today, 12:40', who: 'Mei Santos', what: 'Turned off'},
      {at: 'Today, 11:55', who: 'Mei Santos', what: 'Turned on at 10%'},
    ],
  },
  {
    id: 'mention-rewrite',
    area: 'Feedback',
    summary: 'Turn bare @names into real mentions in threads',
    owner: 'Tom Alder',
    rollout: 100,
    isOn: true,
    traffic: 3300,
    errorOff: 0.8,
    errorOn: 0.4,
    served: steady(100),
    log: [{at: 'Jun 18, 14:00', who: 'Tom Alder', what: '25% to 100%'}],
  },
  {
    id: 'feedback-queue',
    area: 'Feedback',
    summary: 'Write ratings one at a time to stop lost votes',
    owner: 'Priya Nair',
    rollout: 5,
    isOn: false,
    traffic: 940,
    errorOff: 0.7,
    errorOn: 0.6,
    served: steady(0),
    log: [{at: 'Jun 28, 17:30', who: 'Priya Nair', what: 'Turned off'}],
  },
  {
    id: 'double-tap-guard',
    area: 'Feedback',
    summary: 'Count two quick taps on a rating once',
    owner: 'Priya Nair',
    rollout: 50,
    isOn: true,
    traffic: 940,
    errorOff: 0.5,
    errorOn: 0.5,
    served: steady(50),
    log: [{at: 'Jun 25, 10:45', who: 'Priya Nair', what: '10% to 50%'}],
  },
  {
    id: 'token-meter-v2',
    area: 'Editor',
    summary: 'Show context use from the server, not an estimate',
    owner: 'Tom Alder',
    rollout: 25,
    isOn: true,
    traffic: 5200,
    errorOff: 0.6,
    errorOn: 0.6,
    served: steady(25),
    log: [{at: 'Jun 27, 09:10', who: 'Tom Alder', what: '10% to 25%'}],
  },
  {
    id: 'scroll-anchor',
    area: 'Editor',
    summary: 'Hold the reading position while a reply streams',
    owner: 'Priya Nair',
    rollout: 100,
    isOn: true,
    traffic: 5200,
    errorOff: 0.4,
    errorOn: 0.3,
    served: steady(100),
    log: [{at: 'Jun 11, 13:25', who: 'Priya Nair', what: '50% to 100%'}],
  },
  {
    id: 'legacy-paste',
    area: 'Editor',
    summary: 'Old rich-text paste, kept as a way back',
    owner: 'Tom Alder',
    rollout: 100,
    isOn: false,
    traffic: 1700,
    errorOff: 0.3,
    errorOn: 1.1,
    served: steady(0),
    log: [{at: 'May 12, 16:05', who: 'Tom Alder', what: 'Turned off'}],
  },
];

const AREAS: Area[] = ['Streaming', 'Feedback', 'Editor'];
const STAGES = [1, 5, 10, 25, 50, 100];

// ============= TELEMETRY =============

/** Fixed wobble so traffic and errors look measured. */
const TRAFFIC_WOBBLE = [
  42, 18, -25, 6, 31, 54, -12, -38, 9, 22, -6, 47, 61, 12, -29, -8, 35, 26, -17, 3, 40, -21, 14, 28,
];
const ERROR_WOBBLE = [
  -90, 60, 120, -40, 10, -130, 70, 150, -20, -80, 30, 110, -60, 90, -110, 40, 130, -30, 20, -70, 100, 50, -120, 80,
];

interface Bucket {
  label: string;
  on: number;
  off: number;
  /** Percent, or null when that side had no traffic. */
  errorOn: number | null;
  errorOff: number | null;
}

const clock = (minute: number) => {
  const m = minute % 1440;
  return \`\${String(Math.floor(m / 60)).padStart(2, '0')}:\${String(m % 60).padStart(2, '0')}\`;
};

function bucketsOf(gate: Gate, ticks: number): Bucket[] {
  return gate.served.map((percent, i) => {
    const n = (i + ticks + gate.id.length * 5) % WINDOWS;
    const total = Math.round(gate.traffic * (1 + TRAFFIC_WOBBLE[n] / 350));
    const on = Math.round((total * percent) / 100);
    const drift = 1 + ERROR_WOBBLE[n] / 1000;
    return {
      label: clock(START_MINUTE + (ticks - (WINDOWS - 1 - i)) * WINDOW_MINUTES),
      on,
      off: total - on,
      errorOn: on > 0 ? gate.errorOn * drift : null,
      errorOff: total - on > 0 ? gate.errorOff * (2 - drift) : null,
    };
  });
}

type Health = 'failing' | 'healthy' | 'silent' | 'off';
const HEALTH: Record<Health, {label: string}> = {
  failing: {label: 'Failing'},
  healthy: {label: 'Healthy'},
  silent: {label: 'No data'},
  off: {label: 'Off'},
};

/** Clearly more errors with the gate than without, whether or not it is on now. */
const isWorse = (gate: Gate) =>
  gate.errorOn > gate.errorOff * 1.5 && gate.errorOn - gate.errorOff > 0.5;

function healthOf(gate: Gate): Health {
  if (!gate.isOn) {
    return 'off';
  }
  if (gate.traffic === 0) {
    return 'silent';
  }
  return isWorse(gate) ? 'failing' : 'healthy';
}

const compact = (value: number) =>
  value >= 10_000 ? \`\${(value / 1000).toFixed(1)}K\` : value.toLocaleString('en-US');
const percent = (value: number | null) => (value === null ? 'none' : \`\${value.toFixed(1)}%\`);

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--fg-brand': 'light-dark(#0F7A5C, #4FD0A3)',
  '--fg-brand-wash': 'light-dark(rgba(15, 122, 92, 0.08), rgba(79, 208, 163, 0.1))',
  '--fg-on': 'light-dark(#1C9270, #3FBF93)',
  '--fg-off': 'light-dark(#C5D0DB, #4A4F57)',
  '--fg-bad': 'light-dark(#D0203C, #FF6B7D)',
  '--fg-bad-wash': 'light-dark(#FDECEE, #3A171D)',
  '--fg-bad-text': 'light-dark(#A3132B, #FFA3AE)',
  '--fg-hairline': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.07))',
  '--fg-track': 'light-dark(rgba(5, 54, 89, 0.1), rgba(242, 244, 246, 0.13))',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const NARROW = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', fontSize: 14},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minWidth: 0},
  brandMark: {width: 26, height: 26, flexShrink: 0, color: 'var(--fg-brand)'},
  title: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-2)', minWidth: 0, marginInlineEnd: 'auto'},
  env: {fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  updated: {
    display: {default: 'inline', [NARROW]: 'none'},
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  // ---- list ----
  scroller: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--color-background-surface)'},
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: {default: 'var(--spacing-10)', [NARROW]: 'var(--spacing-6)'},
    rowGap: 'var(--spacing-3)',
    paddingBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
  },
  stat: {display: 'flex', flexDirection: 'column'},
  statValue: {fontSize: 24, lineHeight: '30px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  statOf: {fontSize: 16, lineHeight: 1, fontWeight: 400, color: 'var(--color-text-secondary)'},
  statBad: {color: 'var(--fg-bad-text)'},
  statLabel: {fontSize: 13, color: 'var(--color-text-secondary)'},
  tools: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 3,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
  },
  toolSearch: {flexGrow: 1, flexBasis: 200, maxWidth: {default: 320, [NARROW]: 'none'}},
  columns: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    gridTemplateColumns: {
      default: 'minmax(180px, 1fr) 92px 132px 118px 104px 44px',
      [NARROW]: 'minmax(0, 1fr) 76px 44px',
    },
    paddingInline: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
  },
  columnHead: {
    display: {default: 'grid', [NARROW]: 'none'},
    height: 32,
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  areaHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 40,
    paddingInlineStart: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
    paddingInlineEnd: {default: 'var(--spacing-5)', [NARROW]: 'var(--spacing-4)'},
    backgroundColor: 'var(--color-background-muted)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--fg-hairline)',
  },
  areaName: {margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)'},
  areaCount: {fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', marginInlineEnd: 'auto'},
  row: {
    position: 'relative',
    minHeight: 60,
    paddingBlock: 'var(--spacing-2)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--fg-hairline)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  rowOn: {backgroundColor: 'var(--fg-brand-wash)'},
  nameCell: {minWidth: 0},
  name: {
    display: 'block',
    maxWidth: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
    textAlign: 'start',
    color: 'var(--color-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: 'none',
    // The name is the control; its hit area is the whole row.
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      outline: {default: 'none', ':focus-visible': FOCUS},
      outlineOffset: -2,
    },
  },
  gateSummary: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: {default: 'nowrap', [NARROW]: 'normal'},
  },
  onlyWide: {display: {default: 'block', [NARROW]: 'none'}},
  onlyNarrow: {display: {default: 'none', [NARROW]: 'inline-flex'}, marginBlockStart: 4},
  above: {position: 'relative', zIndex: 1, display: 'inline-flex', justifyContent: 'flex-end'},
  health: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)'},
  healthBad: {color: 'var(--fg-bad-text)', fontWeight: 600},
  meter: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  meterTrack: {flexGrow: 1, minWidth: 24, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--fg-track)'},
  meterFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: 'var(--fg-on)',
    transitionProperty: 'width',
    transitionDuration: {default: '240ms', [REDUCED]: '0s'},
  },
  meterValue: {width: 38, textAlign: 'end'},
  muted: {color: 'var(--color-text-secondary)'},
  errors: {display: 'grid', fontSize: 13, lineHeight: '18px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  errorsBase: {fontSize: 12, color: 'var(--color-text-secondary)'},
  empty: {display: 'grid', placeItems: 'center', minHeight: 320},
  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)', padding: 'var(--spacing-5)'},
  panelTop: {display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-2)'},
  panelName: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: 18, lineHeight: '26px', fontWeight: 600, color: 'var(--color-text-primary)', overflowWrap: 'anywhere'},
  panelMeta: {margin: 0, marginBlockStart: 2, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  alarm: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-4)',
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--fg-bad-wash)',
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-primary)',
  },
  alarmHead: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontWeight: 600, color: 'var(--fg-bad-text)'},
  power: {marginBlockStart: 'var(--spacing-4)'},
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--spacing-3)', marginBlockEnd: 'var(--spacing-2)'},
  sectionTitle: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  sectionNote: {fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  rolloutNow: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-2)', fontSize: 28, lineHeight: '34px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  rolloutWas: {fontSize: 13, fontWeight: 400, color: 'var(--color-text-secondary)'},
  stages: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6, marginBlockStart: 'var(--spacing-3)'},
  stage: {
    height: {default: 30, '@media (hover: none)': 40},
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  stageOn: {borderColor: 'var(--fg-brand)', backgroundColor: 'var(--fg-brand-wash)', color: 'var(--fg-brand)', fontWeight: 600},
  staged: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-3)'},
  stagedText: {flexBasis: '100%', margin: 0, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  // ---- charts ----
  readout: {display: 'flex', flexWrap: 'wrap', columnGap: 'var(--spacing-4)', fontSize: 13, lineHeight: '20px', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', marginBlockEnd: 'var(--spacing-1)'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 6},
  keyValue: {color: 'var(--color-text-primary)', fontWeight: 600},
  swatch: {width: 8, height: 8, borderRadius: 2},
  plot: {display: 'block', width: '100%', cursor: 'crosshair', touchAction: 'pan-y'},
  axisText: {fontSize: 11, fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  baseline: {stroke: 'var(--color-border-emphasized)'},
  gridline: {stroke: 'var(--fg-hairline)'},
  chartGap: {marginBlockStart: 'var(--spacing-5)'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  // ---- log ----
  log: {listStyle: 'none', margin: 0, padding: 0},
  logRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--fg-hairline)',
    fontSize: 13,
    lineHeight: '19px',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-primary)',
  },
});

// ============= PIECES =============

/** A channel with its gate half raised. */
function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" fill="none" aria-hidden {...stylex.props(s.brandMark)}>
      <path d="M3 3v20M23 3v20" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <rect x="6.500" y="3" width="13" height="9" rx="2" fill="currentColor" />
      <path d="M7 17.500c2 0 2 1.500 4 1.500s2-1.500 4-1.500 2 1.500 4 1.500" stroke="currentColor" strokeWidth={2} strokeLinecap="round" opacity={0.55} />
    </svg>
  );
}

/** Each state has its own shape, so the column reads without colour. */
function HealthLabel({health}: {health: Health}) {
  return (
    <span {...stylex.props(s.health, health === 'failing' && s.healthBad)}>
      <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
        {health === 'failing' ? (
          <path d="M6 .8 11.600 11H.4Z" style={{fill: 'var(--fg-bad)'}} />
        ) : health === 'healthy' ? (
          <circle cx={6} cy={6} r={4.500} style={{fill: 'var(--fg-on)'}} />
        ) : health === 'silent' ? (
          <circle cx={6} cy={6} r={4} fill="none" strokeWidth={1.500} strokeDasharray="2.200 2" style={{stroke: 'var(--color-text-secondary)'}} />
        ) : (
          <circle cx={6} cy={6} r={4} fill="none" strokeWidth={1.500} style={{stroke: 'var(--color-text-secondary)'}} />
        )}
      </svg>
      {HEALTH[health].label}
    </span>
  );
}

function RolloutMeter({gate}: {gate: Gate}) {
  return (
    <span {...stylex.props(s.meter, !gate.isOn && s.muted)}>
      <span {...stylex.props(s.meterTrack)}>
        <span style={{display: 'block', width: \`\${gate.isOn ? gate.rollout : 0}%\`}} {...stylex.props(s.meterFill)} />
      </span>
      <span {...stylex.props(s.meterValue)}>{gate.isOn ? \`\${gate.rollout}%\` : 'Off'}</span>
    </span>
  );
}

/** Two hours of traffic, five minutes a bar; the filled part got the gate. */
function TrafficSpark({buckets}: {buckets: Bucket[]}) {
  const top = Math.max(1, ...buckets.map(b => b.on + b.off));
  return (
    <svg width={118} height={28} aria-hidden>
      {buckets.map((bucket, i) => {
        const total = ((bucket.on + bucket.off) / top) * 27;
        const on = (bucket.on / top) * 27;
        return (
          <g key={i}>
            <rect x={i * 5} y={28 - total} width={3.500} height={Math.max(0, total)} rx={0.500} style={{fill: 'var(--fg-off)'}} />
            <rect x={i * 5} y={28 - on} width={3.500} height={on} rx={0.500} style={{fill: 'var(--fg-on)'}} />
          </g>
        );
      })}
    </svg>
  );
}

function useWidth(initial: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    setWidth(box.clientWidth);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceTop(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 0.1)));
  return ([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(x => x * power >= value) ?? 10) * power;
}

const LEFT = 38;
const TRAFFIC_HEIGHT = 124;
const ERROR_HEIGHT = 92;

/** Traffic split and error rates over one shared two-hour axis. */
function Telemetry({buckets, isWorse}: {buckets: Bucket[]; isWorse: boolean}) {
  const onColor = isWorse ? 'var(--fg-bad)' : 'var(--fg-on)';
  const [ref, width] = useWidth(378);
  const [hovered, setHovered] = useState<number | null>(null);
  const slot = Math.max(3, (width - LEFT) / buckets.length);
  const focus = hovered ?? buckets.length - 1;
  const bucket = buckets[focus];
  const total = bucket.on + bucket.off;

  const trafficTop = niceTop(Math.max(...buckets.map(b => b.on + b.off)));
  const errorTop = niceTop(Math.max(...buckets.flatMap(b => [b.errorOn ?? 0, b.errorOff ?? 0])));
  const ty = (value: number) => 6 + (TRAFFIC_HEIGHT - 6) * (1 - value / trafficTop);
  const ey = (value: number) => 6 + (ERROR_HEIGHT - 26) * (1 - value / errorTop);
  const x = (i: number) => LEFT + slot * i;
  const line = (key: 'errorOn' | 'errorOff') =>
    buckets
      .map((b, i) => {
        const value = b[key];
        return value === null
          ? ''
          : \`\${i === 0 || buckets[i - 1][key] === null ? 'M' : 'L'}\${x(i) + slot / 2} \${ey(value)}\`;
      })
      .join('');

  const plotProps = {
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const i = Math.floor((event.clientX - box.left - LEFT) / slot);
      setHovered(Math.max(0, Math.min(buckets.length - 1, i)));
    },
    onPointerLeave: () => setHovered(null),
  };
  const cursor = (height: number) => (
    <rect
      x={x(focus)}
      y={0}
      width={slot}
      height={height}
      style={{fill: 'var(--color-overlay-hover)', opacity: hovered === null ? 0 : 1}}
    />
  );

  return (
    <div ref={ref}>
      <div {...stylex.props(s.sectionHead)}>
        <h3 {...stylex.props(s.sectionTitle)}>Requests</h3>
        <span {...stylex.props(s.sectionNote)}>5 minutes to {bucket.label}</span>
      </div>
      <div {...stylex.props(s.readout)}>
        <span {...stylex.props(s.key)}>
          <span style={{backgroundColor: 'var(--fg-on)'}} {...stylex.props(s.swatch)} />
          On <span {...stylex.props(s.keyValue)}>{bucket.on.toLocaleString('en-US')}</span>
        </span>
        <span {...stylex.props(s.key)}>
          <span style={{backgroundColor: 'var(--fg-off)'}} {...stylex.props(s.swatch)} />
          Off <span {...stylex.props(s.keyValue)}>{bucket.off.toLocaleString('en-US')}</span>
        </span>
        <span>{Math.round((bucket.on / Math.max(1, total)) * 100)}% on</span>
      </div>
      <svg
        width={width}
        height={TRAFFIC_HEIGHT}
        role="img"
        aria-label={\`Requests per five minutes over two hours, \${bucket.on} of \${total} with the gate on in the latest window\`}
        {...plotProps}
        {...stylex.props(s.plot)}>
        {[trafficTop, trafficTop / 2].map(tick => (
          <g key={tick}>
            <line x1={LEFT} x2={width} y1={ty(tick)} y2={ty(tick)} {...stylex.props(s.gridline)} />
            <text x={LEFT - 8} y={ty(tick) + 4} textAnchor="end" {...stylex.props(s.axisText)}>
              {tick >= 1000 ? \`\${tick / 1000}K\` : tick}
            </text>
          </g>
        ))}
        {cursor(TRAFFIC_HEIGHT)}
        {buckets.map((b, i) => (
          <g key={i}>
            <rect
              x={x(i) + 1}
              y={ty(b.on + b.off)}
              width={Math.max(1, slot - 2)}
              height={TRAFFIC_HEIGHT - ty(b.on + b.off)}
              rx={1.5}
              style={{fill: 'var(--fg-off)'}}
            />
            <rect
              x={x(i) + 1}
              y={ty(b.on)}
              width={Math.max(1, slot - 2)}
              height={TRAFFIC_HEIGHT - ty(b.on)}
              rx={1.5}
              style={{fill: 'var(--fg-on)'}}
            />
          </g>
        ))}
        <line x1={LEFT} x2={width} y1={TRAFFIC_HEIGHT - 0.5} y2={TRAFFIC_HEIGHT - 0.5} {...stylex.props(s.baseline)} />
      </svg>

      <div {...stylex.props(s.sectionHead, s.chartGap)}>
        <h3 {...stylex.props(s.sectionTitle)}>Error rate</h3>
      </div>
      <div {...stylex.props(s.readout)}>
        <span {...stylex.props(s.key)}>
          <svg width={14} height={8} aria-hidden>
            <line x1={1} x2={13} y1={4} y2={4} strokeWidth={2.5} strokeLinecap="round" style={{stroke: onColor}} />
          </svg>
          On <span {...stylex.props(s.keyValue)}>{percent(bucket.errorOn)}</span>
        </span>
        <span {...stylex.props(s.key)}>
          <svg width={14} height={8} aria-hidden>
            <line x1={1} x2={13} y1={4} y2={4} strokeWidth={2} strokeDasharray="3 3" style={{stroke: 'var(--color-text-secondary)'}} />
          </svg>
          Off <span {...stylex.props(s.keyValue)}>{percent(bucket.errorOff)}</span>
        </span>
      </div>
      <svg
        width={width}
        height={ERROR_HEIGHT}
        role="img"
        aria-label={\`Error rate, \${percent(bucket.errorOn)} with the gate on and \${percent(bucket.errorOff)} with it off\`}
        {...plotProps}
        {...stylex.props(s.plot)}>
        {[errorTop, errorTop / 2].map(tick => (
          <g key={tick}>
            <line x1={LEFT} x2={width} y1={ey(tick)} y2={ey(tick)} {...stylex.props(s.gridline)} />
            <text x={LEFT - 8} y={ey(tick) + 4} textAnchor="end" {...stylex.props(s.axisText)}>
              {Number(tick.toFixed(2))}%
            </text>
          </g>
        ))}
        {cursor(ERROR_HEIGHT - 20)}
        <line x1={LEFT} x2={width} y1={ey(0)} y2={ey(0)} {...stylex.props(s.baseline)} />
        <path d={line('errorOff')} fill="none" strokeWidth={2} strokeDasharray="4 4" style={{stroke: 'var(--color-text-secondary)'}} />
        <path d={line('errorOn')} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" style={{stroke: onColor}} />
        {[0, 6, 12, 18, 23].map(i => (
          <text
            key={i}
            x={i === 23 ? width : x(i)}
            y={ERROR_HEIGHT - 4}
            textAnchor={i === 23 ? 'end' : 'start'}
            {...stylex.props(s.axisText)}>
            {buckets[i].label}
          </text>
        ))}
      </svg>
    </div>
  );
}

function GatePanel({
  gate,
  ticks,
  onPower,
  onRollout,
  onClose,
}: {
  gate: Gate;
  ticks: number;
  onPower: (isOn: boolean) => void;
  onRollout: (percent: number) => void;
  onClose?: () => void;
}) {
  const [draft, setDraft] = useState(gate.rollout);
  const buckets = useMemo(() => bucketsOf(gate, ticks), [gate, ticks]);
  const health = healthOf(gate);
  const change = draft - gate.rollout;
  const reach = Math.round((gate.traffic * Math.abs(change)) / 100);
  const times = gate.errorOn / Math.max(0.1, gate.errorOff);

  return (
    <div {...stylex.props(s.panel)}>
      <section>
        <div {...stylex.props(s.panelTop)}>
          <div style={{flexGrow: 1, minWidth: 0}}>
            <h2 {...stylex.props(s.panelName)}>{gate.id}</h2>
            <p {...stylex.props(s.panelMeta)}>{gate.summary}</p>
            <p {...stylex.props(s.panelMeta)}>Owned by {gate.owner}</p>
          </div>
          {onClose ? (
            <IconButton size="sm" variant="ghost" label="Close gate" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
          ) : (
            <HealthLabel health={health} />
          )}
        </div>
        {health === 'failing' ? (
          <div {...stylex.props(s.alarm)}>
            <span {...stylex.props(s.alarmHead)}>
              <Icon icon={CircleAlertIcon} size="sm" color="inherit" />
              {times.toFixed(1)}× the errors with this gate on
            </span>
            <span>
              About {Math.round((gate.traffic * gate.rollout * (gate.errorOn - gate.errorOff)) / 10_000)} extra failed
              requests every five minutes at {gate.rollout}%.
            </span>
            <Button
              variant="destructive"
              label="Turn off now"
              icon={<Icon icon={PowerIcon} size="sm" />}
              onClick={() => onPower(false)}
            />
          </div>
        ) : (
          <div {...stylex.props(s.power)}>
            <Button
              variant="secondary"
              label={gate.isOn ? 'Turn off' : \`Turn back on at \${gate.rollout}%\`}
              icon={<Icon icon={PowerIcon} size="sm" />}
              onClick={() => onPower(!gate.isOn)}
            />
          </div>
        )}
      </section>

      <section>
        <div {...stylex.props(s.sectionHead)}>
          <h3 {...stylex.props(s.sectionTitle)}>Rollout</h3>
        </div>
        <div {...stylex.props(s.rolloutNow)}>
          {draft}%
          <span {...stylex.props(s.rolloutWas)}>
            {change !== 0
              ? \`from \${gate.rollout}%, not applied yet\`
              : gate.isOn
                ? 'of requests'
                : 'of requests, once it is back on'}
          </span>
        </div>
        <Slider
          label={\`Rollout for \${gate.id}\`}
          isLabelHidden
          min={0}
          max={100}
          step={1}
          valueDisplay="none"
          formatValue={value => \`\${value}%\`}
          value={draft}
          onChange={(value: number) => setDraft(value)}
        />
        <div role="group" aria-label="Common rollout steps" {...stylex.props(s.stages)}>
          {STAGES.map(stage => (
            <button
              key={stage}
              type="button"
              aria-pressed={draft === stage}
              onClick={() => setDraft(stage)}
              {...stylex.props(s.stage, draft === stage && s.stageOn)}>
              {stage}%
            </button>
          ))}
        </div>
        {change !== 0 && (
          <div {...stylex.props(s.staged)}>
            <p aria-live="polite" {...stylex.props(s.stagedText)}>
              {gate.traffic === 0
                ? 'This gate reports no traffic, so its effect cannot be measured.'
                : \`\${change > 0 ? 'Adds' : 'Removes'} about \${compact(reach)} requests every five minutes.\`}
              {change > 0 && health === 'failing' && ' This gate is failing. Raising it will spread the errors.'}
            </p>
            <Button size="sm" variant="ghost" label="Discard" onClick={() => setDraft(gate.rollout)} />
            <Button size="sm" variant="primary" label={\`Apply \${draft}%\`} onClick={() => onRollout(draft)} />
          </div>
        )}
      </section>

      <section>
        {gate.traffic === 0 ? (
          <>
            <div {...stylex.props(s.sectionHead)}>
              <h3 {...stylex.props(s.sectionTitle)}>Requests</h3>
            </div>
            <p {...stylex.props(s.note)}>
              Nothing reported in the last two hours. Check that the service logs this gate before you rely on it.
            </p>
          </>
        ) : (
          <Telemetry buckets={buckets} isWorse={isWorse(gate)} />
        )}
      </section>

      <section>
        <div {...stylex.props(s.sectionHead)}>
          <h3 {...stylex.props(s.sectionTitle)}>Changes</h3>
        </div>
        <ol {...stylex.props(s.log)}>
          {gate.log.map((entry, i) => (
            <li key={gate.log.length - i} {...stylex.props(s.logRow)}>
              <span>{entry.what}</span>
              <span {...stylex.props(s.muted)}>{entry.at}</span>
              <span {...stylex.props(s.muted)}>{entry.who}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

// ============= PAGE =============

type Show = 'all' | 'on' | 'off' | 'failing';

export default function FeatureGateConsoleTemplate() {
  const hasPanel = useMediaQuery('(min-width: 1180px)');
  const [gates, setGates] = useState(INITIAL_GATES);
  const [ticks, setTicks] = useState(0);
  const [selectedId, setSelectedId] = useState('tool-retry-backoff');
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [closingArea, setClosingArea] = useState<Area | null>(null);

  const now = clock(START_MINUTE + ticks * WINDOW_MINUTES);
  const selected = gates.find(gate => gate.id === selectedId) ?? gates[0];
  const onCount = gates.filter(gate => gate.isOn).length;
  const failing = gates.filter(gate => healthOf(gate) === 'failing');
  const latest = gates.reduce((sum, gate) => {
    const last = bucketsOf(gate, ticks)[WINDOWS - 1];
    return sum + last.on + last.off;
  }, 0);

  const search = query.trim().toLowerCase();
  const visible = gates.filter(
    gate =>
      (show === 'all' ||
        (show === 'on' && gate.isOn) ||
        (show === 'off' && !gate.isOn) ||
        (show === 'failing' && healthOf(gate) === 'failing')) &&
      \`\${gate.id} \${gate.summary} \${gate.owner}\`.toLowerCase().includes(search),
  );

  const change = (test: (gate: Gate) => boolean, apply: (gate: Gate) => Partial<Gate>, what: (gate: Gate) => string) =>
    setGates(previous =>
      previous.map(gate =>
        test(gate)
          ? {...gate, ...apply(gate), log: [{at: \`Today, \${now}\`, who: 'You', what: what(gate)}, ...gate.log]}
          : gate,
      ),
    );
  const setPower = (id: string, isOn: boolean) =>
    change(
      gate => gate.id === id && gate.isOn !== isOn,
      () => ({isOn}),
      gate => (isOn ? \`Turned on at \${gate.rollout}%\` : 'Turned off'),
    );
  const setAreaPower = (area: Area, isOn: boolean) =>
    change(
      gate => gate.area === area && gate.isOn !== isOn,
      () => ({isOn}),
      gate => (isOn ? \`Turned on at \${gate.rollout}% with \${area}\` : \`Turned off with \${area}\`),
    );
  const setRollout = (id: string, rollout: number) =>
    change(
      gate => gate.id === id,
      () => ({rollout}),
      gate => \`\${gate.rollout}% to \${rollout}%\`,
    );
  const refresh = () => {
    setTicks(ticks + 1);
    setGates(previous =>
      previous.map(gate => ({
        ...gate,
        served: [...gate.served.slice(1), gate.isOn ? gate.rollout : 0],
      })),
    );
  };
  const open = (id: string) => {
    setSelectedId(id);
    if (!hasPanel) {
      setIsPanelOpen(true);
    }
  };

  const panel = (onClose?: () => void) => (
    <GatePanel
      // A committed rollout or a new gate starts a fresh draft.
      key={\`\${selected.id}:\${selected.rollout}\`}
      gate={selected}
      ticks={ticks}
      onPower={isOn => setPower(selected.id, isOn)}
      onRollout={percentage => setRollout(selected.id, percentage)}
      onClose={onClose}
    />
  );
  const closingCount = gates.filter(gate => gate.area === closingArea && gate.isOn).length;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <BrandMark />
              <div {...stylex.props(s.title)}>
                <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Sluice
                </Heading>
                <span {...stylex.props(s.env)}>navi-api, production</span>
              </div>
              <span role="status" {...stylex.props(s.updated)}>
                Updated {now}
              </span>
              <Button
                size="sm"
                variant="secondary"
                label="Refresh"
                icon={<Icon icon={RefreshCwIcon} size="sm" />}
                onClick={refresh}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.scroller)}>
              <div {...stylex.props(s.summary)}>
                <div {...stylex.props(s.stat)}>
                  <span {...stylex.props(s.statValue)}>
                    {onCount} <span {...stylex.props(s.statOf)}>of {gates.length}</span>
                  </span>
                  <span {...stylex.props(s.statLabel)}>gates on</span>
                </div>
                <div {...stylex.props(s.stat)}>
                  <span {...stylex.props(s.statValue, failing.length > 0 && s.statBad)}>{failing.length}</span>
                  <span {...stylex.props(s.statLabel)}>failing</span>
                </div>
                <div {...stylex.props(s.stat)}>
                  <span {...stylex.props(s.statValue)}>{compact(latest)}</span>
                  <span {...stylex.props(s.statLabel)}>checks in 5 minutes</span>
                </div>
              </div>
              <div {...stylex.props(s.tools)}>
                <div {...stylex.props(s.toolSearch)}>
                  <TextInput
                    label="Find a gate"
                    isLabelHidden
                    width="100%"
                    placeholder="Find a gate or owner"
                    startIcon={SearchIcon}
                    hasClear
                    value={query}
                    onChange={setQuery}
                  />
                </div>
                <SegmentedControl
                  size="sm"
                  label="Show"
                  style={{fontSize: 13}}
                  value={show}
                  onChange={value => setShow(value as Show)}>
                  <SegmentedControlItem value="all" label="All" />
                  <SegmentedControlItem value="on" label="On" />
                  <SegmentedControlItem value="off" label="Off" />
                  <SegmentedControlItem value="failing" label="Failing" />
                </SegmentedControl>
              </div>
              {visible.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    title={show === 'failing' && !search ? 'Nothing is failing' : 'No gates match'}
                    description={
                      show === 'failing' && !search
                        ? 'Every gate that is on has a normal error rate.'
                        : 'Try another name, or show all gates.'
                    }
                    actions={
                      <Button
                        variant="secondary"
                        label="Show all gates"
                        onClick={() => {
                          setShow('all');
                          setQuery('');
                        }}
                      />
                    }
                  />
                </div>
              ) : (
                <>
                  <div aria-hidden {...stylex.props(s.columns, s.columnHead)}>
                    <span>Gate</span>
                    <span>Status</span>
                    <span>Rollout</span>
                    <span>Last 2 hours</span>
                    <span>Average errors</span>
                    <span />
                  </div>
                  {AREAS.map(area => {
                    const rows = visible.filter(gate => gate.area === area);
                    const all = gates.filter(gate => gate.area === area);
                    const areaOn = all.filter(gate => gate.isOn).length;
                    if (rows.length === 0) {
                      return null;
                    }
                    return (
                      <section key={area} aria-label={area}>
                        <div {...stylex.props(s.areaHead)}>
                          <h2 {...stylex.props(s.areaName)}>{area}</h2>
                          <span {...stylex.props(s.areaCount)}>
                            {areaOn} of {all.length} on
                          </span>
                          <MoreMenu
                            size="sm"
                            variant="ghost"
                            label={\`\${area} options\`}
                            items={[
                              {
                                label: 'Turn all on',
                                isDisabled: areaOn === all.length,
                                onClick: () => setAreaPower(area, true),
                              },
                              {
                                label: 'Turn all off',
                                variant: 'destructive',
                                isDisabled: areaOn === 0,
                                onClick: () => setClosingArea(area),
                              },
                            ]}
                          />
                        </div>
                        {rows.map(gate => {
                          const health = healthOf(gate);
                          return (
                            <div
                              key={gate.id}
                              {...stylex.props(
                                s.columns,
                                s.row,
                                hasPanel && gate.id === selected.id && s.rowOn,
                              )}>
                              <div {...stylex.props(s.nameCell)}>
                                <button
                                  type="button"
                                  aria-current={hasPanel && gate.id === selected.id ? 'true' : undefined}
                                  onClick={() => open(gate.id)}
                                  {...stylex.props(s.name)}>
                                  {gate.id}
                                </button>
                                <div {...stylex.props(s.gateSummary)}>{gate.summary}</div>
                                <div {...stylex.props(s.onlyNarrow)}>
                                  <HealthLabel health={health} />
                                </div>
                              </div>
                              <div {...stylex.props(s.onlyWide)}>
                                <HealthLabel health={health} />
                              </div>
                              <RolloutMeter gate={gate} />
                              <div {...stylex.props(s.onlyWide)}>
                                {gate.traffic > 0 ? (
                                  <TrafficSpark buckets={bucketsOf(gate, ticks)} />
                                ) : (
                                  <span {...stylex.props(s.health)}>No traffic</span>
                                )}
                              </div>
                              <div {...stylex.props(s.onlyWide)}>
                                {gate.traffic > 0 && gate.isOn && (
                                  <span {...stylex.props(s.errors)}>
                                    <span {...stylex.props(health === 'failing' && s.healthBad)}>
                                      {gate.errorOn.toFixed(1)}%
                                    </span>
                                    <span {...stylex.props(s.errorsBase)}>
                                      {gate.errorOff.toFixed(1)}% {gate.rollout === 100 ? 'before' : 'off'}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <span {...stylex.props(s.above)}>
                                <Switch
                                  size="sm"
                                  label={gate.id}
                                  isLabelHidden
                                  value={gate.isOn}
                                  onChange={isOn => setPower(gate.id, isOn)}
                                />
                              </span>
                            </div>
                          );
                        })}
                      </section>
                    );
                  })}
                </>
              )}
            </div>
            {!hasPanel && (
              <Drawer
                isOpen={isPanelOpen}
                onOpenChange={setIsPanelOpen}
                side="end"
                width={440}
                experimental={{isFullWidthOnMobile: true}}
                padding={0}
                label={selected.id}>
                {isPanelOpen && panel(() => setIsPanelOpen(false))}
              </Drawer>
            )}
            <AlertDialog
              isOpen={closingArea !== null}
              onOpenChange={isOpen => {
                if (!isOpen) {
                  setClosingArea(null);
                }
              }}
              title={\`Turn off all of \${closingArea ?? ''}?\`}
              description={\`\${closingCount} \${closingCount === 1 ? 'gate goes' : 'gates go'} to 0% at once. Each keeps its rollout, so you can turn it back on where it was.\`}
              actionLabel="Turn off"
              actionVariant="destructive"
              onAction={() => {
                if (closingArea) {
                  setAreaPower(closingArea, false);
                }
                setClosingArea(null);
              }}
            />
          </LayoutContent>
        }
        end={
          hasPanel ? (
            <LayoutPanel hasDivider width={420} padding={0} role="complementary" label="Selected gate">
              {panel()}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};