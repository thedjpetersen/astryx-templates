var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cutline: one night to move a food distributor onto a new system.
 *
 * Frame: LayoutHeader 56 (mark, plan name, clock) | LayoutContent (the way-back
 * chart, then the runbook, both on one 10 PM to 6 AM axis) | LayoutPanel end
 * 360 (go or no go, then the guarded switch that turns everything back).
 *
 * The chart answers the only question that matters at 2 AM. The orange steps
 * are how long going back would take; every finished task makes them taller.
 * The falling line is the time left. Where they cross, there is no way back.
 *
 * Responsive contract:
 * - >=1180px: runbook with the decision panel beside it.
 * - <1180px: the decision follows the runbook in the same scroll.
 * - <700px: the bars go away; each row keeps its name, owner and time.
 *
 * Fixture policy: one ledger in seconds after 10 PM. Finishing a task moves the
 * clock to the minute it was due to finish. No clocks are read.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, LockIcon, Undo2Icon} from 'lucide-react';

// ============= LEDGER =============

interface Task {
  id: string;
  phase: string;
  name: string;
  owner: string;
  /** Planned minutes. */
  plan: number;
  /** Minutes to reverse it once it is done. */
  back: number;
  backName?: string;
}

const TASKS: Task[] = [
  {id: 'stop', phase: 'Close the old system', name: 'Stop new orders', owner: 'Dana', plan: 10, back: 4, backName: 'Take orders again'},
  {id: 'ship', phase: 'Close the old system', name: 'Post the last 38 shipments', owner: 'Luis', plan: 25, back: 0},
  {id: 'backup', phase: 'Close the old system', name: 'Take the final backup', owner: 'Kofi', plan: 30, back: 0},
  {id: 'people', phase: 'Move the data', name: 'Copy customers and products', owner: 'Kofi', plan: 55, back: 3, backName: 'Drop customers and products'},
  {id: 'orders', phase: 'Move the data', name: 'Copy open orders', owner: 'Kofi', plan: 50, back: 6, backName: 'Drop open orders'},
  {id: 'stock', phase: 'Move the data', name: 'Copy stock counts', owner: 'Luis', plan: 70, back: 8, backName: 'Drop stock counts'},
  {id: 'money', phase: 'Check it', name: 'Match the money totals', owner: 'Ines', plan: 40, back: 0},
  {id: 'shelves', phase: 'Check it', name: 'Count ten shelves by hand', owner: 'Luis', plan: 35, back: 0},
  {id: 'labels', phase: 'Check it', name: 'Print a label at every dock', owner: 'Dana', plan: 20, back: 2, backName: 'Load the old label rolls'},
  {id: 'scan', phase: 'Switch over', name: 'Switch the scanners', owner: 'Dana', plan: 20, back: 22, backName: 'Switch the scanners back'},
  {id: 'bank', phase: 'Switch over', name: 'Send the new bank files', owner: 'Ines', plan: 15, back: 18, backName: 'Recall the bank files'},
  {id: 'open', phase: 'Switch over', name: 'Let customers order again', owner: 'Dana', plan: 10, back: 45, backName: 'Move new orders to the old system'},
];
const PHASES = [...new Set(TASKS.map(t => t.phase))];

/** Minutes after 10 PM. The trucks load at 6 AM no matter what. */
const TRUCKS = 480;
const RESTART = 15;
const FINISHED: number[] = [9, 41, 70, 121, 178, 240];
const NOW = 252 * 60 + 14;
const CHART_MAX = 150;

function clock(min: number): string {
  const total = (22 * 60 + Math.round(min)) % 1440;
  const h = Math.floor(total / 60);
  return \`\${h % 12 === 0 ? 12 : h % 12}:\${String(total % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}

function span(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  if (h === 0) return \`\${m} min\`;
  return m % 60 === 0 ? \`\${h}h\` : \`\${h}h \${m % 60}m\`;
}

function countdown(sec: number): string {
  const t = Math.max(0, sec);
  return \`\${Math.floor(t / 3600)}:\${String(Math.floor(t / 60) % 60).padStart(2, '0')}:\${String(t % 60).padStart(2, '0')}\`;
}

interface Slot {
  task: Task;
  start: number;
  end: number;
  state: 'done' | 'now' | 'next';
}

/** Done tasks keep the minute they ended. The rest follow on from now. */
function schedule(finished: number[], now: number): Slot[] {
  let at = 0;
  return TASKS.map((task, i) => {
    const start = at;
    const isDone = i < finished.length;
    const isNow = i === finished.length;
    at = isDone ? finished[i] : isNow ? Math.max(start + task.plan, now) : start + task.plan;
    return {task, start, end: at, state: isDone ? 'done' : isNow ? 'now' : 'next'};
  });
}

const backAfter = (count: number) => RESTART + TASKS.slice(0, count).reduce((sum, t) => sum + t.back, 0);

type Vote = 'yes' | 'no' | 'wait';

interface Ask {
  id: string;
  name: string;
  owner: string;
}
const ASKS: Ask[] = [
  {id: 'docks', name: 'Docks are staffed until noon', owner: 'Luis'},
  {id: 'support', name: 'Support starts at 5 AM', owner: 'Mei'},
  {id: 'money', name: 'Finance accepts the totals', owner: 'Ines'},
];

// ============= STYLES =============

const NARROW = '@media (max-width: 699px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const COLS = {default: '272px minmax(0, 1fr) 92px', [NARROW]: 'minmax(0, 1fr) auto'};

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  sub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', display: {default: 'block', [NARROW]: 'none'}},
  gap: {flex: 1},
  clock: {fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  quiet: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  page: {boxSizing: 'border-box', paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '24px 28px', [NARROW]: '18px 32px'}, position: 'relative'},

  // ---- the way back ----
  hero: {display: 'grid', gridTemplateColumns: COLS, columnGap: 16, alignItems: 'end', rowGap: 18},
  heroWords: {alignSelf: 'start', gridColumn: {default: 'auto', [NARROW]: '1 / -1'}},
  heroLabel: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: {default: 50, [NARROW]: 52}, lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  bigBack: {color: 'var(--cut-back-text)'},
  heroNote: {margin: 0, marginBlockStart: 6, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  plot: {position: 'relative', height: {default: 188, [NARROW]: 164}, gridColumn: {default: '2 / 3', [NARROW]: '1 / -1'}},
  svg: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  tag: {position: 'absolute', fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  tagStrong: {fontWeight: 600},
  dot: {position: 'absolute', width: 11, height: 11, marginInlineStart: -5.5, marginBlockStart: -5.5, borderRadius: '50%', boxShadow: '0 0 0 3px var(--color-background-body)'},
  hours: {position: 'relative', height: 26, gridColumn: {default: '2 / 3', [NARROW]: '1 / -1'}, marginBlockStart: -12},
  hour: {position: 'absolute', insetBlockStart: 4, transform: 'translateX(-50%)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  hourFirst: {transform: 'none'},
  hourLast: {transform: 'translateX(-100%)', color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- runbook ----
  phase: {display: 'grid', gridTemplateColumns: COLS, columnGap: 16, alignItems: 'center', minHeight: 34, marginBlockStart: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  phaseNote: {fontWeight: 400, fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'end', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', gridColumn: '-2 / -1'},
  rows: {listStyle: 'none', margin: 0, padding: 0},
  row: {display: 'grid', gridTemplateColumns: COLS, columnGap: 16, alignItems: 'center', minHeight: {default: 36, [NARROW]: 52}, borderRadius: 10, fontSize: 14, lineHeight: '20px', marginInline: -10, paddingInline: 10},
  rowNow: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low)'},
  name: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10, alignItems: 'center'},
  nameText: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: {default: 'nowrap', [NARROW]: 'normal'}},
  nameNow: {fontWeight: 600},
  nameOff: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  owner: {display: {default: 'none', [NARROW]: 'block'}, gridColumn: 2, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tick: {width: 18, height: 18, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', borderRadius: '50%', display: 'grid', placeItems: 'center', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  tickLive: {cursor: 'pointer', opacity: {default: 1, [HOVER]: {default: 1, ':hover': 0.7}}},
  lane: {position: 'relative', height: 36, display: {default: 'block', [NARROW]: 'none'}},
  bar: {position: 'absolute', insetBlockStart: 10, height: 16, borderRadius: 5, minWidth: 4, transition: {default: 'left .4s cubic-bezier(.2,.7,.2,1), width .4s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  barOwner: {position: 'absolute', insetBlockStart: 8, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)', paddingInline: 8, backgroundColor: 'var(--color-background-body)', whiteSpace: 'nowrap', transition: {default: 'left .4s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  barOwnerNow: {backgroundColor: 'var(--color-background-surface)'},
  barOwnerBefore: {transform: 'translateX(-100%)'},
  time: {textAlign: 'end', fontSize: 14, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  nowLayer: {position: 'absolute', insetBlock: 0, insetInlineStart: 28 + 272 + 16, insetInlineEnd: 28 + 92 + 16, pointerEvents: 'none', display: {default: 'block', [NARROW]: 'none'}},
  nowLine: {position: 'absolute', insetBlockStart: 200, insetBlockEnd: 28, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-text-primary)', opacity: 0.16},
  cut: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 28, marginInlineStart: 28, color: 'var(--cut-back-text)', fontSize: 13, lineHeight: '18px', fontWeight: 600},
  cutRule: {flex: 1, height: 0, borderBlockStartWidth: 1.5, borderBlockStartStyle: 'dashed', borderBlockStartColor: 'var(--cut-back)'},

  // ---- decision ----
  panel: {display: 'flex', flexDirection: 'column', gap: 28, padding: 24},
  panelIn: {paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: '4px 40px', maxWidth: 560},
  verdict: {display: 'flex', alignItems: 'center', gap: 16},
  ring: {width: 76, height: 76, flexShrink: 0},
  verdictWord: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: 30, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.03em'},
  gates: {listStyle: 'none', margin: 0, padding: 0},
  gate: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 50, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  gateNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  stack: {display: 'flex', flexDirection: 'column', gap: 14},

  // ---- guarded switch ----
  back: {display: 'flex', flexDirection: 'column', gap: 14, padding: 18, borderRadius: 16, backgroundColor: 'var(--cut-tint)'},
  backTitle: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600},
  backNote: {margin: 0, marginBlockStart: 4, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textWrap: 'pretty', fontVariantNumeric: 'tabular-nums'},
  well: {position: 'relative', height: 64, borderRadius: 14, backgroundColor: 'var(--cut-well)', overflow: 'hidden'},
  lever: {position: 'absolute', inset: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 0, borderRadius: 10, backgroundColor: 'var(--cut-back-solid)', color: 'var(--cut-on-back)', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer', filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(1.08)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-text-primary)'}, outlineOffset: 2},
  cover: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: 14,
    padding: 0,
    font: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    backgroundImage: 'repeating-linear-gradient(-45deg, var(--cut-stripe) 0 12px, var(--cut-stripe-2) 12px 24px)',
    transformOrigin: 'top',
    transition: {default: 'transform .35s cubic-bezier(.3,.7,.2,1), opacity .3s', [CALM]: 'none'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  coverUp: {transform: 'perspective(400px) rotateX(82deg)', opacity: 0, pointerEvents: 'none'},
  coverWord: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 14, height: 34, borderRadius: 17, backgroundColor: 'var(--color-background-surface)'},
});

const ROOT = {
  '--color-accent': 'light-dark(#0B7350, #63D3A4)',
  '--cut-done': 'light-dark(#8CC7AE, #2F6E57)',
  '--cut-next': 'light-dark(#CBD3DE, #3E434C)',
  '--cut-line': 'light-dark(#8794A6, #79818D)',
  '--cut-grid': 'light-dark(#DCE3EC, #2A2B30)',
  '--cut-back': 'light-dark(#E8651F, #F58A4B)',
  '--cut-back-solid': 'light-dark(#C64A0B, #F58A4B)',
  '--cut-on-back': 'light-dark(#FFFFFF, #2B1204)',
  '--cut-back-text': 'light-dark(#A83C05, #FFA06B)',
  '--cut-soft': 'light-dark(#FBD9C4, #4B2D1D)',
  '--cut-tint': 'light-dark(#FCEDE3, #2B201A)',
  '--cut-well': 'light-dark(#F1CDB6, #17110E)',
  '--cut-stripe': 'light-dark(#F8C3A2, #4B2C1B)',
  '--cut-stripe-2': 'light-dark(#FBD9C4, #38231A)',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M6 18h6v-4h5V9" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m15 5.500 7.500 15" stroke="var(--cut-back)" strokeWidth="2.400" strokeLinecap="round" />
    </svg>
  );
}

type GlyphKind = 'yes' | 'no' | 'wait' | 'now';

function Glyph({kind, color}: {kind: GlyphKind; color?: string}) {
  const ink = color ?? 'var(--color-accent)';
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      {kind === 'yes' && <><circle cx="9" cy="9" r="8.500" fill={ink} /><path d="m5.500 9.300 2.300 2.300 4.700-5" fill="none" stroke="var(--color-background-surface)" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></>}
      {kind === 'no' && <><circle cx="9" cy="9" r="8.500" fill="var(--cut-back-solid)" /><path d="m6.200 6.200 5.600 5.600m0-5.600-5.600 5.600" stroke="var(--cut-on-back)" strokeWidth="1.900" strokeLinecap="round" /></>}
      {kind === 'wait' && <circle cx="9" cy="9" r="7.500" fill="none" stroke="var(--cut-line)" strokeWidth="1.600" />}
      {kind === 'now' && <><circle cx="9" cy="9" r="7.500" fill="none" stroke={ink} strokeWidth="1.800" /><circle cx="9" cy="9" r="3.800" fill={ink} /></>}
    </svg>
  );
}

const pct = (min: number) => \`\${(min / TRUCKS) * 100}%\`;

function WayBack({slots, now, isTurning, turnEnd}: {slots: Slot[]; now: number; isTurning: boolean; turnEnd: number}) {
  // Each task raises the steps when it ends.
  const points: [min: number, back: number][] = [[0, RESTART]];
  slots.forEach((slot, i) => {
    if (slot.task.back > 0) points.push([slot.end, backAfter(i + 1)]);
  });
  const y = (back: number) => 100 - (back / CHART_MAX) * 100;
  let line = \`M0 \${y(RESTART)}\`;
  for (const [min, back] of points.slice(1)) line += \`H\${min}V\${y(back)}\`;
  const area = \`\${line}H\${TRUCKS}V100H0Z\`;
  // What was built up so far, then down to nothing as it is undone.
  let undoing = \`M0 100V\${y(RESTART)}\`;
  for (const [min, back] of points.slice(1)) if (min <= now) undoing += \`H\${min}V\${y(back)}\`;
  const cross = points.find(([min, back]) => min + back > TRUCKS);
  const doneCount = slots.filter(x => x.state === 'done').length;
  const backNow = backAfter(doneCount);
  return (
    <div {...stylex.props(s.plot)} role="img" aria-label={cross ? \`Going back takes longer than the time left from \${clock(cross[0])}.\` : 'Going back is possible all night.'}>
      <svg viewBox={\`0 0 \${TRUCKS} 100\`} preserveAspectRatio="none" {...stylex.props(s.svg)}>
        <defs><clipPath id="cut-past"><rect x="0" y="-10" width={Math.min(now, TRUCKS)} height="120" /></clipPath></defs>
        {[0, 120, 240, 360, 480].map(m => <path key={m} d={\`M\${m} 0V100\`} stroke="var(--cut-grid)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        {isTurning ? (
          <path d={\`\${undoing}H\${turnEnd - backNow}L\${turnEnd} 100Z\`} fill="var(--cut-soft)" stroke="var(--cut-back)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        ) : (
          <>
            <path d={area} fill="var(--cut-soft)" opacity="0.450" />
            <path d={area} fill="var(--cut-soft)" clipPath="url(#cut-past)" />
            <path d={line + \`H\${TRUCKS}\`} fill="none" stroke="var(--cut-back)" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <path d={line + \`H\${TRUCKS}\`} fill="none" stroke="var(--cut-back)" strokeWidth="2.500" clipPath="url(#cut-past)" vectorEffect="non-scaling-stroke" />
          </>
        )}
        <path d={\`M\${TRUCKS - CHART_MAX} 0L\${TRUCKS} 100\`} stroke="var(--color-text-primary)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d="M0 100H480" stroke="var(--cut-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      <span {...stylex.props(s.tag, s.tagStrong)} style={{insetInlineEnd: \`calc(100% - \${pct(TRUCKS - CHART_MAX)} + 10px)\`, insetBlockStart: -4}}>Time left</span>
      <span {...stylex.props(s.tag, s.tagStrong)} style={{insetInlineStart: 0, insetBlockEnd: \`calc(\${100 - y(backNow)}% + 6px)\`, color: 'var(--cut-back-text)'}}>{isTurning ? 'Going back' : 'Time to go back'}</span>
      {cross && !isTurning && cross[0] <= TRUCKS && <span {...stylex.props(s.tag, s.tagStrong)} style={{insetInlineEnd: 0, insetBlockStart: \`calc(\${y(cross[1])}% - 24px)\`, color: 'var(--cut-back-text)'}}>No way back</span>}
      <span {...stylex.props(s.dot)} style={{insetInlineStart: pct(Math.min(now, TRUCKS)), insetBlockStart: \`\${y(backNow)}%\`, backgroundColor: 'var(--cut-back-solid)'}} />
    </div>
  );
}

function Switch({isOpen, isDisabled, onOpen, onPull, label}: {isOpen: boolean; isDisabled: boolean; onOpen: () => void; onPull: () => void; label: string}) {
  return (
    <div {...stylex.props(s.well)}>
      <button type="button" tabIndex={isOpen ? 0 : -1} aria-hidden={!isOpen} onClick={onPull} {...stylex.props(s.lever)}>
        <Icon icon={Undo2Icon} size="sm" color="inherit" />
        {label}
      </button>
      <button type="button" disabled={isDisabled} tabIndex={isOpen ? -1 : 0} aria-hidden={isOpen} onClick={onOpen} {...stylex.props(s.cover, isOpen && s.coverUp)}>
        <span {...stylex.props(s.coverWord)}><Icon icon={LockIcon} size="sm" />{isDisabled ? 'No way back now' : 'Lift the guard'}</span>
      </button>
    </div>
  );
}

function Ring({votes}: {votes: Vote[]}) {
  const size = 360 / votes.length;
  const yes = votes.filter(v => v === 'yes').length;
  const point = (deg: number) => \`\${(38 + 32 * Math.sin((deg * Math.PI) / 180)).toFixed(2)} \${(38 - 32 * Math.cos((deg * Math.PI) / 180)).toFixed(2)}\`;
  return (
    <svg viewBox="0 0 76 76" role="img" aria-label={\`\${yes} of \${votes.length} say yes\`} {...stylex.props(s.ring)}>
      {votes.map((vote, i) => (
        <path key={i} d={\`M\${point(i * size + 8)}A32 32 0 0 1 \${point((i + 1) * size - 8)}\`} fill="none" strokeLinecap="round" strokeWidth="8" stroke={vote === 'yes' ? 'var(--color-accent)' : vote === 'no' ? 'var(--cut-back)' : 'var(--cut-next)'} />
      ))}
      <text x="38" y="45" textAnchor="middle" fontSize="20" fontWeight="600" fill="currentColor">{yes}/{votes.length}</text>
    </svg>
  );
}

// ============= PAGE =============

export default function ImplementationCutoverPlan() {
  const hasPanel = useMediaQuery('(min-width: 1180px)');
  const [seconds, setSeconds] = useState(NOW);
  const [finished, setFinished] = useState(FINISHED);
  const [asks, setAsks] = useState<Record<string, Vote>>({docks: 'yes', support: 'wait', money: 'wait'});
  const [isGo, setIsGo] = useState(false);
  const [isGuardUp, setIsGuardUp] = useState(false);
  const [turnedAt, setTurnedAt] = useState<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setSeconds(n => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const now = seconds / 60;
  const count = finished.length;
  const slots = schedule(finished, now);
  const back = backAfter(count);
  const lastTurn = TRUCKS - back;
  const finish = slots[slots.length - 1].end;
  const isAllDone = count === TASKS.length;
  const isTurning = turnedAt !== null;
  const canTurn = now <= lastTurn;
  const cutIndex = slots.findIndex((slot, i) => slot.end + backAfter(i + 1) > TRUCKS);

  const isDone = (...ids: string[]) => ids.every(id => TASKS.findIndex(t => t.id === id) < count);
  const gates: {id: string; name: string; note: string; vote: Vote; isAsk?: boolean; isEarly?: boolean}[] = [
    {id: 'data', name: 'All the data is over', note: 'From the runbook', vote: isDone('people', 'orders', 'stock') ? 'yes' : 'wait'},
    {id: 'checks', name: 'Totals, shelves and labels match', note: \`\${TASKS.slice(6, 9).filter((_, i) => i + 6 < count).length} of 3 checked\`, vote: isDone('money', 'shelves', 'labels') ? 'yes' : 'wait'},
    {id: 'back', name: 'We can still go back', note: canTurn ? \`Until \${clock(lastTurn)}\` : \`Ended \${clock(lastTurn)}\`, vote: canTurn || isAllDone ? 'yes' : 'no'},
    ...ASKS.map(ask => ({id: ask.id, name: ask.name, note: ask.owner, vote: asks[ask.id], isAsk: true, isEarly: ask.id === 'money' && !isDone('money')})),
  ];
  const votes = gates.map(g => g.vote);
  const isReady = votes.every(v => v === 'yes');
  const isNo = votes.includes('no');
  const missing = votes.filter(v => v === 'wait').length;
  const verdict = isTurning ? 'Going back' : isAllDone ? 'Live' : isGo ? 'Go' : isNo ? 'No go' : isReady ? 'Ready' : 'Not yet';
  const verdictNote = isTurning ? \`Called at \${clock(turnedAt)}\` : isAllDone ? 'Customers can order' : isGo ? 'The switch-over is open' : isNo ? 'Someone said no' : isReady ? 'Every answer is yes' : \`Waiting on \${missing} \${missing === 1 ? 'answer' : 'answers'}\`;

  const finishTask = () => {
    const end = slots[count].end;
    setFinished([...finished, end]);
    setSeconds(Math.max(seconds, Math.round(end * 60)));
  };

  // Going back undoes finished work, newest first, then restarts the old system.
  let at = turnedAt ?? 0;
  const undo = isTurning
    ? [
        ...TASKS.slice(0, count).reverse().filter(t => t.back > 0).map(t => ({id: t.id, name: t.backName ?? t.name, owner: t.owner, min: t.back})),
        {id: 'restart', name: 'Start the old system', owner: 'Kofi', min: RESTART},
      ].map(step => {
        const start = at;
        at += step.min;
        return {...step, start, end: at, isDone: now >= at, isNow: now >= start && now < at};
      })
    : [];
  const turnEnd = isTurning ? turnedAt + back : 0;

  const row = (key: string, opts: {glyph: ReactNode; name: string; owner: string; start: number; end: number; color: string; isNow?: boolean; isOff?: boolean; aside: ReactNode}) => {
    const isLate = opts.end > TRUCKS * 0.86;
    return (
      <li key={key} {...stylex.props(s.row, opts.isNow && s.rowNow)}>
        <span {...stylex.props(s.name)}>
          {opts.glyph}
          <span {...stylex.props(s.nameText, opts.isNow && s.nameNow, opts.isOff && s.nameOff)}>{opts.name}</span>
          <span {...stylex.props(s.owner)}>{opts.owner}</span>
        </span>
        <span {...stylex.props(s.lane)}>
          {!opts.isOff && (
            <>
              <span {...stylex.props(s.bar)} style={{left: pct(opts.start), width: pct(opts.end - opts.start), backgroundColor: opts.color}} />
              <span {...stylex.props(s.barOwner, opts.isNow && s.barOwnerNow, isLate && s.barOwnerBefore)} style={{left: pct(isLate ? opts.start : opts.end)}}>{opts.owner}</span>
            </>
          )}
        </span>
        <span {...stylex.props(s.time)}>{opts.aside}</span>
      </li>
    );
  };

  const decision = (
    <div {...stylex.props(s.panel, !hasPanel && s.panelIn)}>
      <section {...stylex.props(s.stack)} aria-label="Go or no go">
        <div {...stylex.props(s.verdict)} aria-live="polite">
          <Ring votes={votes} />
          <div>
            <h2 {...stylex.props(s.verdictWord)}>{verdict}</h2>
            <p {...stylex.props(s.quiet)}>{verdictNote}</p>
          </div>
        </div>
        <ul {...stylex.props(s.gates)}>
          {gates.map(gate => (
            <li key={gate.id} {...stylex.props(s.gate)}>
              <Glyph kind={gate.vote} />
              <span>{gate.name}<span {...stylex.props(s.gateNote)}>{gate.isEarly ? \`\${gate.note}, after the totals\` : gate.note}</span></span>
              {gate.isAsk && (
                <SegmentedControl label={gate.name} size="sm" value={gate.vote} isDisabled={isGo || isTurning || gate.isEarly} onChange={v => setAsks({...asks, [gate.id]: v as Vote})}>
                  <SegmentedControlItem value="yes" label="Yes" />
                  <SegmentedControlItem value="no" label="No" />
                </SegmentedControl>
              )}
            </li>
          ))}
        </ul>
        {!isGo && !isTurning && <Button label="Call it a go" variant="primary" size="lg" width="100%" isDisabled={!isReady} onClick={() => setIsGo(true)} />}
      </section>

      <section {...stylex.props(s.back)} aria-label="Go back">
        <div>
          <h2 {...stylex.props(s.backTitle)}>{isTurning ? \`Old system is back at \${clock(turnEnd)}\` : \`Going back takes \${span(back)}\`}</h2>
          <p {...stylex.props(s.backNote)}>
            {isTurning
              ? \`That is \${span(TRUCKS - turnEnd)} before the trucks load.\`
              : canTurn
                ? \`The old system would be running at \${clock(now + back)}.\`
                : 'It would end after the trucks load.'}
          </p>
        </div>
        {isTurning ? (
          <Button label="Stop and carry on" variant="secondary" width="100%" onClick={() => { setTurnedAt(null); setIsGuardUp(false); }} />
        ) : (
          <>
            <Switch isOpen={isGuardUp && canTurn} isDisabled={!canTurn} onOpen={() => setIsGuardUp(true)} onPull={() => { setTurnedAt(now); setIsGo(false); }} label="Go back now" />
            {isGuardUp && canTurn && <Button label="Close the guard" variant="ghost" onClick={() => setIsGuardUp(false)} />}
          </>
        )}
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.brand}>Brightwater Foods</Heading>
              <span {...stylex.props(s.sub)}>Moving to the new system tonight</span>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.clock)}>Sunday, {clock(Math.floor(now))}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.nowLayer)}><span {...stylex.props(s.nowLine)} style={{left: pct(Math.min(now, TRUCKS))}} /></div>
              <section {...stylex.props(s.hero)}>
                <div {...stylex.props(s.heroWords)}>
                  <h2 {...stylex.props(s.heroLabel)}>{isTurning ? 'Until the old system is back' : isAllDone ? 'Live since' : 'Left to go back'}</h2>
                  <div {...stylex.props(s.big, isTurning && s.bigBack)}>{isAllDone && !isTurning ? clock(finish) : countdown(isTurning ? Math.round(turnEnd * 60) - seconds : lastTurn * 60 - seconds)}</div>
                  <p {...stylex.props(s.heroNote)}>
                    {isTurning
                      ? 'Tasks are being undone, newest first.'
                      : isAllDone
                        ? \`That is \${span(TRUCKS - finish)} before the trucks load.\`
                        : \`On track to finish at \${clock(finish)}, \${span(TRUCKS - finish)} before the trucks load.\`}
                  </p>
                </div>
                <WayBack slots={slots} now={now} isTurning={isTurning} turnEnd={turnEnd} />
                <div {...stylex.props(s.hours)} aria-hidden>
                  {[0, 120, 240, 360].map((m, i) => <span key={m} {...stylex.props(s.hour, i === 0 && s.hourFirst)} style={{left: pct(m)}}>{clock(m).replace(':00', '')}</span>)}
                  <span {...stylex.props(s.hour, s.hourLast)} style={{left: '100%'}}>{hasPanel ? 'Trucks 6 AM' : '6 AM'}</span>
                </div>
              </section>

              {isTurning && (
                <section>
                  <div {...stylex.props(s.phase)}><span>Going back</span><span {...stylex.props(s.phaseNote)}>{span(back)}</span></div>
                  <ol {...stylex.props(s.rows)}>
                    {undo.map(step => row(step.id, {glyph: <Glyph kind={step.isDone ? 'yes' : step.isNow ? 'now' : 'wait'} color="var(--cut-back-solid)" />, name: step.name, owner: step.owner, start: step.start, end: step.end, color: step.isDone || step.isNow ? 'var(--cut-back)' : 'var(--cut-stripe)', isNow: step.isNow, aside: clock(step.end)}))}
                  </ol>
                </section>
              )}

              {PHASES.map(phase => {
                const inside = slots.map((slot, i) => ({slot, i})).filter(x => x.slot.task.phase === phase);
                const isLocked = phase === 'Switch over' && !isGo && !isAllDone;
                return (
                  <section key={phase}>
                    <div {...stylex.props(s.phase)}><span>{phase}</span><span {...stylex.props(s.phaseNote)}>{isLocked && !isTurning ? 'Needs a go' : ''}</span></div>
                    <ol {...stylex.props(s.rows)}>
                      {inside.map(({slot, i}) => {
                        const isLast = i === count - 1;
                        const isNow = slot.state === 'now' && !isTurning;
                        const canUndo = isLast && !isTurning && i >= FINISHED.length;
                        const isOff = isTurning && slot.state !== 'done';
                        const glyph = canUndo ? (
                          <button type="button" aria-label={\`Mark \${slot.task.name} as not done\`} onClick={() => setFinished(finished.slice(0, -1))} {...stylex.props(s.tick, s.tickLive)}><Glyph kind="yes" /></button>
                        ) : (
                          <Glyph kind={slot.state === 'done' ? 'yes' : isNow ? 'now' : 'wait'} />
                        );
                        return [
                          i === cutIndex && !isTurning ? <li key="cut" {...stylex.props(s.cut)}><span>Last chance to go back</span><span {...stylex.props(s.cutRule)} /></li> : null,
                          row(slot.task.id, {
                            glyph,
                            name: slot.task.name,
                            owner: slot.task.owner,
                            start: slot.start,
                            end: slot.end,
                            color: slot.state === 'done' ? 'var(--cut-done)' : isNow ? 'var(--color-accent)' : 'var(--cut-next)',
                            isNow,
                            isOff,
                            aside: isOff ? 'Skipped' : isNow ? <Button label="Done" size="sm" variant={isLocked ? 'secondary' : 'primary'} isDisabled={isLocked} icon={<Icon icon={CheckIcon} size="sm" color="inherit" />} onClick={finishTask} /> : clock(slot.end),
                          }),
                        ];
                      })}
                    </ol>
                  </section>
                );
              })}
            </div>
            {!hasPanel && decision}
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel hasDivider width={360} padding={0} label="Decision">{decision}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};