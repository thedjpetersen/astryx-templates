var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Somnary: last night, drawn as a dive. Deeper sleep sits in deeper water.
 *
 * Frame: header, time asleep and score, full-bleed depth chart, the period
 *   under the cursor, time per stage, score breakdown, a morning-feel dock.
 * Responsive contract: the chart scales with the column. From 480px up the
 *   column stays 430px wide and centered.
 * Container policy: the depth bands are colored in both schemes; everything
 *   else is flat rows on Astryx surface tokens.
 * Fixture policy: one fixed night, 11:42 PM to 7:08 AM, in 14 periods. Every
 *   total, share and wake-up count is summed from those periods.
 */

import {useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChevronLeftIcon, ChevronRightIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--color-accent': 'light-dark(#3F3DA6, #B4B6FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14143A)',
  '--air': 'light-dark(#E6E8FC, #17172E)',
  '--awake': 'light-dark(#7074CE, #6B6FC4)',
  '--rem': 'light-dark(#5559B6, #5054A8)',
  '--core': 'light-dark(#4446A2, #393C86)',
  '--deep': 'light-dark(#29286F, #232360)',
  '--bar-awake': 'light-dark(#8387DD, #A9ACF5)',
  '--bar-rem': 'light-dark(#6266C6, #898DE6)',
  '--bar-core': 'light-dark(#4446A2, #6B6FD2)',
  '--bar-deep': 'light-dark(#29286F, #4F52B8)',
  '--sun': '#FFD778',
  '--usual': 'light-dark(#E08A00, #FFD778)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;

// ---------------------------------------------------------------------------
// THE NIGHT
// ---------------------------------------------------------------------------

type Stage = 'awake' | 'rem' | 'core' | 'deep';

const STAGES: Record<Stage, {name: string; lane: number; color: string; usual: number; about: string}> = {
  awake: {name: 'Awake', lane: 0, color: 'var(--awake)', usual: 24, about: 'Short wake-ups are normal, and most are forgotten by morning.'},
  rem: {name: 'REM', lane: 1, color: 'var(--rem)', usual: 94, about: 'The dreaming stage. It bunches up toward morning, so late nights cost you REM first.'},
  core: {name: 'Core', lane: 2, color: 'var(--core)', usual: 238, about: 'Lighter sleep that fills about half of most nights.'},
  deep: {name: 'Deep', lane: 3, color: 'var(--deep)', usual: 66, about: 'The most physically restoring stage. It arrives early, in the first few hours.'},
};
const ORDER: Stage[] = ['awake', 'rem', 'core', 'deep'];

const PERIODS: {stage: Stage; minutes: number; note: string}[] = [
  {stage: 'awake', minutes: 12, note: 'Falling asleep'},
  {stage: 'core', minutes: 42, note: 'Heart rate settling, 64 to 57'},
  {stage: 'deep', minutes: 36, note: 'Heart rate 52, no movement'},
  {stage: 'core', minutes: 38, note: 'Turned over twice'},
  {stage: 'rem', minutes: 14, note: 'First dream of the night'},
  {stage: 'core', minutes: 40, note: 'Heart rate 55'},
  {stage: 'deep', minutes: 30, note: 'Lowest heart rate, 49'},
  {stage: 'awake', minutes: 6, note: 'Up briefly, back down quickly'},
  {stage: 'core', minutes: 45, note: 'Heart rate 54'},
  {stage: 'rem', minutes: 24, note: 'Heart rate 58'},
  {stage: 'deep', minutes: 15, note: 'Last deep sleep'},
  {stage: 'core', minutes: 50, note: 'Turned over once'},
  {stage: 'rem', minutes: 64, note: 'Longest dream of the night'},
  {stage: 'core', minutes: 30, note: 'Surfacing before the alarm'},
];
const BEDTIME = 23 * 60 + 42;
const starts = PERIODS.map((_, i) => PERIODS.slice(0, i).reduce((sum, p) => sum + p.minutes, 0));
const IN_BED = PERIODS.reduce((sum, p) => sum + p.minutes, 0);

function totalFor(stage: Stage): number {
  return PERIODS.filter(p => p.stage === stage).reduce((sum, p) => sum + p.minutes, 0);
}
function clock(minute: number, withPeriod = true): string {
  const t = (BEDTIME + minute) % 1440;
  const h = Math.floor(t / 60);
  const text = \`\${h % 12 === 0 ? 12 : h % 12}:\${String(t % 60).padStart(2, '0')}\`;
  return withPeriod ? \`\${text} \${h < 12 ? 'AM' : 'PM'}\` : text;
}
function length(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return h === 0 ? \`\${minutes}m\` : \`\${h}h \${String(minutes % 60).padStart(2, '0')}m\`;
}

const FACTORS = [
  {name: 'Duration', points: 27, of: 30, why: '22 minutes under your 7h 30m goal'},
  {name: 'Restfulness', points: 21, of: 25, why: 'One wake-up, 6 minutes long'},
  {name: 'Consistency', points: 20, of: 25, why: 'In bed 18 minutes later than usual'},
  {name: 'Timing', points: 16, of: 20, why: 'Deep sleep came early, REM came late'},
];
const SCORE = FACTORS.reduce((sum, f) => sum + f.points, 0);

// ---------------------------------------------------------------------------
// DEPTH CHART
// ---------------------------------------------------------------------------

const CHART = {width: 390, lane: 62, left: 74, right: 376};
const px = (minute: number) => CHART.left + (minute / IN_BED) * (CHART.right - CHART.left);
const laneY = (stage: Stage) => STAGES[stage].lane * CHART.lane + CHART.lane / 2;
const TRACE = PERIODS.map((p, i) => \`\${i === 0 ? 'M' : 'L'}\${px(starts[i]).toFixed(1)} \${laneY(p.stage)}H\${px(starts[i] + p.minutes).toFixed(1)}\`).join('');
const HOURS = [18, 138, 258, 378];

function DepthChart({index, onChange}: {index: number; onChange: (index: number) => void}) {
  const current = PERIODS[index];
  const from = px(starts[index]);
  const to = px(starts[index] + current.minutes);
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * CHART.width;
    const minute = ((x - CHART.left) / (CHART.right - CHART.left)) * IN_BED;
    // The 6 minute wake-up is only 4px wide, so it gets a wider catch than it draws.
    const near = PERIODS.findIndex((p, i) => p.minutes < 12 && Math.abs(starts[i] + p.minutes / 2 - minute) < 11);
    const hit = PERIODS.findIndex((p, i) => minute < starts[i] + p.minutes);
    onChange(near >= 0 ? near : hit < 0 ? PERIODS.length - 1 : hit);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
    if (step == null) return;
    event.preventDefault();
    onChange(Math.min(PERIODS.length - 1, Math.max(0, index + step)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Sleep period"
      aria-valuemin={1}
      aria-valuemax={PERIODS.length}
      aria-valuenow={index + 1}
      aria-valuetext={\`\${STAGES[current.stage].name}, \${length(current.minutes)}, from \${clock(starts[index])}\`}
      {...stylex.props(styles.chart)}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      onKeyDown={onKeyDown}>
      <svg viewBox="0 0 390 248" aria-hidden {...stylex.props(styles.chartArt)}>
        {ORDER.map(stage => (
          <g key={stage}>
            <rect y={STAGES[stage].lane * CHART.lane} width="390" height={CHART.lane + 1} fill={STAGES[stage].color} />
            <text x="20" y={laneY(stage) + 5} fill="#fff" fontSize="14" fontWeight="600">
              {STAGES[stage].name}
            </text>
          </g>
        ))}
        <rect x={from - 5} width={to - from + 10} height="248" fill="#fff" opacity="0.13" />
        <path d={TRACE} fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" opacity="0.62" />
        <path d={\`M\${from} \${laneY(current.stage)}H\${to}\`} stroke="var(--sun)" strokeWidth="14" strokeLinecap="round" />
        {HOURS.map(minute => (
          <text key={minute} x={px(minute)} y="241" fill="#fff" opacity="0.86" fontSize="12" fontWeight="500" textAnchor="middle">
            {clock(minute, false).replace(':00', '')} AM
          </text>
        ))}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MORNING FEEL
// ---------------------------------------------------------------------------

type Feel = 'groggy' | 'okay' | 'rested';
const FEELS: {id: Feel; label: string; eyes: string; mouth: string}[] = [
  {id: 'groggy', label: 'Groggy', eyes: 'M9 14h6M21 14h6', mouth: 'M12 25q6-4 12 0'},
  {id: 'okay', label: 'Okay', eyes: 'M12 13v2M24 13v2', mouth: 'M12 24h12'},
  {id: 'rested', label: 'Rested', eyes: 'M9 15q3-4 6 0M21 15q3-4 6 0', mouth: 'M11 21q7 8 14 0'},
];
const REPLY: Record<Feel, string> = {
  groggy: 'You woke from core sleep. It should lift soon.',
  okay: 'That fits a night this close to your goal.',
  rested: 'Deep sleep came early, and that helps.',
};

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'},
  },
  air: {backgroundColor: 'var(--air)', paddingBottom: '22px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  night: {fontSize: '15px', color: 'var(--color-text-secondary)', paddingInlineEnd: '8px'},
  hero: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', paddingInline: '20px', paddingTop: '10px'},
  asleep: {margin: 0, fontSize: '54px', lineHeight: '56px', fontWeight: 700, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  score: {display: 'grid', justifyItems: 'center', flexShrink: 0},
  scoreValue: {fontSize: '28px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  chart: {position: 'relative', touchAction: 'pan-y', cursor: 'pointer', ...focus, outlineOffset: '-3px', outlineColor: 'var(--sun)'},
  chartArt: {display: 'block', width: '100%', height: 'auto', fontFamily: 'var(--font-family-body)', userSelect: 'none'},
  readout: {display: 'flex', alignItems: 'center', gap: '4px', minHeight: '80px', paddingInline: '8px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  readoutText: {flexGrow: 1, minWidth: 0, textAlign: 'center'},
  readoutTitle: {fontSize: '19px', lineHeight: '26px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  step: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', borderRadius: '24px', opacity: {default: 1, ':disabled': 0.28}, backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  section: {paddingInline: '20px', paddingTop: '22px', paddingBottom: '10px'},
  stageRow: {display: 'grid', gridTemplateColumns: '58px 1fr 68px', alignItems: 'center', gap: '12px', width: '100%', minHeight: '48px', fontSize: '16px', fontWeight: 550},
  track: {position: 'relative', height: '20px'},
  bar: {height: '20px', borderRadius: '6px'},
  tick: {position: 'absolute', top: '-4px', width: '3px', height: '28px', borderRadius: '2px', backgroundColor: 'var(--usual)'},
  end: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  legend: {display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', fontSize: '14px', color: 'var(--color-text-secondary)'},
  legendTick: {width: '3px', height: '16px', borderRadius: '2px', backgroundColor: 'var(--usual)'},
  factor: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '66px', borderTopWidth: {default: '1px', ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  points: {fontSize: '20px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  of: {fontSize: '15px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  dock: {flexShrink: 0, paddingInline: '16px', paddingTop: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  dockLabel: {margin: 0, minHeight: '22px', textAlign: 'center', fontSize: '15px', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  feels: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px'},
  feel: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', height: '52px', borderRadius: '26px', fontSize: '15px', fontWeight: 600, backgroundColor: 'var(--color-background-muted)', transitionProperty: 'background-color, color', transitionDuration: '160ms'},
  feelOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  period: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minHeight: '52px', fontSize: '16px', fontVariantNumeric: 'tabular-nums', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
});

function SomnaryMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden {...stylex.props(styles.block)}>
      <circle cx="15" cy="15" r="15" fill="var(--deep)" />
      <path d="M0 15h7v-4h8v9h8v-5h7a15 15 0 0 1-30 0Z" fill="var(--awake)" />
      <circle cx="21" cy="8" r="2.6" fill="var(--sun)" />
    </svg>
  );
}

export default function MobileSleepMorningReportTemplate() {
  const [index, setIndex] = useState(2);
  const [open, setOpen] = useState<Stage | null>(null);
  const [lastOpen, setLastOpen] = useState<Stage>('core');
  const [feel, setFeel] = useState<Feel | null>(null);
  const current = PERIODS[index];
  const asleep = IN_BED - totalFor('awake');
  const longest = Math.max(...ORDER.map(totalFor));
  const show = (stage: Stage) => {
    setLastOpen(stage);
    setOpen(stage);
  };
  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.air)}>
            <header {...stylex.props(styles.header)}>
              <span {...stylex.props(styles.brand)}>
                <SomnaryMark />
                <Heading level={1}>Last night</Heading>
              </span>
              <span {...stylex.props(styles.night)}>Friday, March 14</span>
            </header>
            <div {...stylex.props(styles.hero)}>
              <div>
                <p {...stylex.props(styles.asleep)}>{length(asleep)}</p>
                <p {...stylex.props(styles.sub)}>Asleep, out of {length(IN_BED)} in bed</p>
              </div>
              <div {...stylex.props(styles.score)}>
                <span {...stylex.props(styles.scoreValue)}>{SCORE}</span>
                <span {...stylex.props(styles.sub)}>Score</span>
              </div>
            </div>
          </div>

          <DepthChart index={index} onChange={setIndex} />

          <div {...stylex.props(styles.readout)}>
            <button type="button" aria-label="Earlier period" disabled={index === 0} {...stylex.props(styles.press, styles.step)} onClick={() => setIndex(index - 1)}>
              <Icon icon={ChevronLeftIcon} size="md" />
            </button>
            <div {...stylex.props(styles.readoutText)} aria-live="polite">
              <div {...stylex.props(styles.readoutTitle)}>
                {STAGES[current.stage].name}, {clock(starts[index], false)} to {clock(starts[index] + current.minutes)}
              </div>
              <div {...stylex.props(styles.sub)}>
                {length(current.minutes)}. {current.note}
              </div>
            </div>
            <button
              type="button"
              aria-label="Later period"
              disabled={index === PERIODS.length - 1}
              {...stylex.props(styles.press, styles.step)}
              onClick={() => setIndex(index + 1)}>
              <Icon icon={ChevronRightIcon} size="md" />
            </button>
          </div>

          <section aria-label="Time in each stage" {...stylex.props(styles.section)}>
            <Heading level={2}>Time in each stage</Heading>
            {ORDER.map(stage => (
              <button
                key={stage}
                type="button"
                aria-label={\`\${STAGES[stage].name}, \${length(totalFor(stage))}, usually \${length(STAGES[stage].usual)}\`}
                {...stylex.props(styles.press, styles.stageRow)}
                onClick={() => show(stage)}>
                <span>{STAGES[stage].name}</span>
                <span {...stylex.props(styles.track)}>
                  <div {...stylex.props(styles.bar)} style={{width: \`\${(totalFor(stage) / longest) * 100}%\`, backgroundColor: \`var(--bar-\${stage})\`}} />
                  <span {...stylex.props(styles.tick)} style={{left: \`\${(STAGES[stage].usual / longest) * 100}%\`}} />
                </span>
                <span {...stylex.props(styles.end)}>{length(totalFor(stage))}</span>
              </button>
            ))}
            <div {...stylex.props(styles.legend)}>
              <span {...stylex.props(styles.legendTick)} />
              Your usual over the last 30 nights
            </div>
          </section>

          <section aria-label="Score" {...stylex.props(styles.section)}>
            <Heading level={2}>What made {SCORE}</Heading>
            <ul {...stylex.props(styles.list)}>
              {FACTORS.map(f => (
                <li key={f.name} {...stylex.props(styles.factor)}>
                  <div {...stylex.props(styles.grow)}>
                    <p {...stylex.props(styles.title)}>{f.name}</p>
                    <p {...stylex.props(styles.sub)}>{f.why}</p>
                  </div>
                  <span {...stylex.props(styles.points)}>
                    {f.points}
                    <span {...stylex.props(styles.of)}> of {f.of}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer {...stylex.props(styles.dock)}>
          <p {...stylex.props(styles.dockLabel)} aria-live="polite">
            {feel === null ? 'How do you feel this morning?' : REPLY[feel]}
          </p>
          <div role="group" aria-label="How do you feel this morning?" {...stylex.props(styles.feels)}>
            {FEELS.map(f => (
              <button
                key={f.id}
                type="button"
                aria-pressed={feel === f.id}
                {...stylex.props(styles.press, styles.feel, feel === f.id && styles.feelOn)}
                onClick={() => setFeel(feel === f.id ? null : f.id)}>
                <svg width="28" height="28" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
                  <circle cx="18" cy="18" r="15" />
                  <path d={f.eyes} />
                  <path d={f.mouth} />
                </svg>
                {f.label}
              </button>
            ))}
          </div>
        </footer>

        <BottomSheet label={\`\${STAGES[lastOpen].name} sleep\`} isOpen={open !== null} onOpenChange={isOpen => setOpen(isOpen ? lastOpen : null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <div>
              <div {...stylex.props(styles.sheetHead)}>
                <Heading level={2}>
                  {STAGES[lastOpen].name}, {length(totalFor(lastOpen))}
                </Heading>
                <span {...stylex.props(styles.sub)}>{Math.round((totalFor(lastOpen) / IN_BED) * 100)}% of the night</span>
              </div>
              <p {...stylex.props(styles.sub)}>{STAGES[lastOpen].about}</p>
            </div>
            <div>
              {PERIODS.map((p, i) =>
                p.stage === lastOpen ? (
                  <button
                    key={starts[i]}
                    type="button"
                    {...stylex.props(styles.press, styles.period)}
                    onClick={() => {
                      setIndex(i);
                      setOpen(null);
                    }}>
                    <span>
                      {clock(starts[i], false)} to {clock(starts[i] + p.minutes)}
                    </span>
                    <span>{length(p.minutes)}</span>
                  </button>
                ) : null,
              )}
            </div>
            <Button label="Done" variant="secondary" width="100%" style={{height: 50, fontSize: 17}} onClick={() => setOpen(null)} />
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};