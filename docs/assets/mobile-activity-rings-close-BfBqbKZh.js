var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Activity Rings Close: how far today's three rings are from closing, and the one
 * walk that would close them.
 *
 * Frame: header (day, replay) | week of small rings | the three rings | three
 * totals that pick a ring | that ring hour by hour | dock with the next step.
 *
 * The walk is worked out, not written: calories, minutes and stand hours left are
 * turned into the shortest walk that covers them. Logging it adds to all three
 * totals, the rings run on from where they were, and Undo runs them back.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, plus one hue per ring. Text uses a darker cut of the hue
 * in light mode so numbers stay readable.
 *
 * Fixture policy: fixed at 5:40 PM on Saturday, July 11. No clock is read.
 */

import {useEffect, useId, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {FootprintsIcon, RotateCcwIcon} from 'lucide-react';

// ============= DATA =============

type Ring = 'move' | 'exercise' | 'stand';
type Totals = Record<Ring, number>;

const RINGS: {id: Ring; name: string; unit: string; goal: number; radius: number}[] = [
  {id: 'move', name: 'Move', unit: 'cal', goal: 620, radius: 118},
  {id: 'exercise', name: 'Exercise', unit: 'min', goal: 30, radius: 91},
  {id: 'stand', name: 'Stand', unit: 'hr', goal: 12, radius: 64},
];

const DAYS = [
  {name: 'Sunday', date: 5, move: 655, exercise: 34, stand: 12, peak: 9},
  {name: 'Monday', date: 6, move: 590, exercise: 31, stand: 10, peak: 18},
  {name: 'Tuesday', date: 7, move: 806, exercise: 52, stand: 12, peak: 7},
  {name: 'Wednesday', date: 8, move: 210, exercise: 0, stand: 8, peak: 13},
  {name: 'Thursday', date: 9, move: 640, exercise: 30, stand: 11, peak: 18},
  {name: 'Friday', date: 10, move: 668, exercise: 38, stand: 12, peak: 12},
  {name: 'Saturday', date: 11, move: 486, exercise: 8, stand: 11, peak: 10},
];
const TODAY = 6;
/** The hour it is now. Nothing is drawn after it. */
const NOW_HOUR = 17;
const CAL_PER_MINUTE = 6.1;

function shareOf(totals: Totals): number[] {
  return RINGS.map(ring => totals[ring.id] / ring.goal);
}

function addWalk(totals: Totals, minutes: number): Totals {
  return {
    move: totals.move + Math.round(minutes * CAL_PER_MINUTE),
    exercise: totals.exercise + minutes,
    stand: totals.stand + 1,
  };
}

function closedBy(totals: Totals): string[] {
  return RINGS.filter(ring => totals[ring.id] >= ring.goal).map(ring => ring.name);
}

function join(words: string[]): string {
  if (words.length < 2) return words.join('');
  return \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}

/** Spread a day's total over its hours, with most of it around the busy hour. */
function hourly(ring: Ring, total: number, peak: number, walk: number, isToday: boolean) {
  const last = isToday ? NOW_HOUR : 22;
  const before = total - walk;
  if (ring === 'stand') {
    return Array.from({length: 24}, (_, hour) =>
      hour >= 6 && hour <= last && hour < 6 + before ? 1 : hour === last && walk > 0 ? 1 : 0,
    );
  }
  const weights = Array.from({length: 24}, (_, hour) => {
    if (hour < 6 || hour > last) return 0;
    const near = Math.max(0, 3 - Math.abs(hour - peak));
    return ring === 'exercise' ? near * near : 1.2 + ((hour * 7) % 5) * 0.35 + near * near;
  });
  const sum = weights.reduce((all, weight) => all + weight, 0);
  return weights.map(
    (weight, hour) => (before * weight) / sum + (hour === last && isToday ? walk : 0),
  );
}

// ============= MOTION =============

/** Follows \`target\` over \`duration\`, starting from wherever it is now. */
function useFollow(target: number[], runId: number, duration: number): number[] {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  const lastRun = useRef(runId);
  const key = target.join();
  useEffect(() => {
    const goal = key.split(',').map(Number);
    const from = lastRun.current === runId ? current.current : goal.map(() => 0);
    lastRun.current = runId;
    let frame = 0;
    let start = -1;
    const step = (time: number) => {
      if (start < 0) start = time;
      const next = goal.map((to, i) => {
        const t = Math.min(1, Math.max(0, (time - start - i * 140) / duration));
        return from[i] + (to - from[i]) * (1 - Math.pow(1 - t, 4));
      });
      const isOver = isStill || time - start > duration + goal.length * 140;
      current.current = isOver ? goal : next;
      setShown(current.current);
      if (!isOver) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, runId, duration, isStill]);
  return shown;
}

// ============= RINGS =============

function at(radius: number, degrees: number): [number, number] {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [150 + radius * Math.cos(angle), 150 + radius * Math.sin(angle)];
}

function arc(radius: number, from: number, to: number): string {
  const [x1, y1] = at(radius, from);
  const [x2, y2] = at(radius, to);
  return \`M\${x1.toFixed(2)} \${y1.toFixed(2)}A\${radius} \${radius} 0 \${to - from > 180 ? 1 : 0} 1 \${x2.toFixed(2)} \${y2.toFixed(2)}\`;
}

const GLYPHS: Record<Ring, string> = {
  move: 'M-5 0H5M1 -4L5 0L1 4',
  exercise: 'M-5 -4L-1 0L-5 4M1 -4L5 0L1 4',
  stand: 'M0 5V-5M-4 -1L0 -5L4 -1',
};

/** One ring. Past a full lap it keeps going over itself, with a shadow at the tip. */
function RingArc({
  id,
  radius,
  share,
  ghost,
  isDim,
}: {
  id: Ring;
  radius: number;
  share: number;
  ghost?: number;
  isDim?: boolean;
}) {
  const clip = useId();
  const width = 24;
  const end = share * 360;
  const start = Math.max(0, end - 360);
  const pieces = Math.max(1, Math.ceil((end - start) / 5));
  const size = (end - start) / pieces;
  const tone = (degrees: number) =>
    \`color-mix(in oklab, var(--\${id}-hi) \${Math.round((degrees / Math.max(end, 1)) * 100)}%, var(--\${id}))\`;
  const [tipX, tipY] = at(radius, end);
  const [shadeX, shadeY] = at(radius, end + 5);
  return (
    <g style={{opacity: isDim ? 0.35 : 1, transition: 'opacity 200ms'}}>
      <clipPath id={clip}>
        <path
          clipRule="evenodd"
          d={\`M150 \${150 - radius - width / 2}a\${radius + width / 2} \${radius + width / 2} 0 1 1 -0.01 0ZM150 \${150 - radius + width / 2}a\${radius - width / 2} \${radius - width / 2} 0 1 1 -0.01 0Z\`}
        />
      </clipPath>
      <circle
        cx="150"
        cy="150"
        r={radius}
        fill="none"
        strokeWidth={width}
        stroke={\`var(--\${id}-track)\`}
      />
      {ghost !== undefined && ghost > share && (
        <path
          d={arc(radius, end, Math.min(end + 359, ghost * 360))}
          fill="none"
          strokeWidth={width}
          strokeLinecap="round"
          stroke={\`color-mix(in oklab, var(--\${id}) 45%, transparent)\`}
        />
      )}
      {share > 0 && (
        <>
          {start === 0 && <circle cx="150" cy={150 - radius} r={width / 2} fill={tone(0)} />}
          {Array.from({length: pieces}, (_, i) => (
            <path
              key={i}
              d={arc(radius, start + i * size, start + (i + 1) * size + (i < pieces - 1 ? 0.8 : 0))}
              fill="none"
              strokeWidth={width}
              stroke={tone(start + (i + 0.5) * size)}
            />
          ))}
          {end > 330 && (
            <g clipPath={\`url(#\${clip})\`}>
              <circle
                cx={shadeX}
                cy={shadeY}
                r={width / 2 + 2}
                fill="#000"
                opacity="0.28"
                filter="blur(4px)"
              />
            </g>
          )}
          <circle cx={tipX} cy={tipY} r={width / 2} fill={tone(end)} />
        </>
      )}
      <path
        d={GLYPHS[id]}
        transform={\`translate(150 \${150 - radius})\`}
        fill="none"
        stroke={share > 0.02 ? 'var(--ring-glyph)' : \`var(--\${id}-text)\`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function SmallRings({shares}: {shares: number[]}) {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      {RINGS.map((ring, i) => {
        const radius = 17 - i * 5;
        const around = 2 * Math.PI * radius;
        return (
          <g key={ring.id} fill="none" strokeWidth="4" transform="rotate(-90 20 20)">
            <circle cx="20" cy="20" r={radius} stroke={\`var(--\${ring.id}-track)\`} />
            {shares[i] > 0 && (
              <circle
                cx="20"
                cy="20"
                r={radius}
                stroke={\`var(--\${ring.id})\`}
                strokeLinecap="round"
                strokeDasharray={\`\${Math.min(1, shares[i]) * around} \${around}\`}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #000000)',
  '--color-background-body': 'light-dark(#F3F3F5, #161618)',
  '--color-accent': 'light-dark(#C70A35, #FF4D74)',
  '--color-on-accent': 'light-dark(#FFFFFF, #26000A)',
  '--color-accent-muted': 'light-dark(#FDE7EC, #3A0F1B)',
  '--ring-glyph': 'light-dark(#FFFFFF, #000000)',
  '--move-track': 'light-dark(#FCE1E8, #3A0714)',
  '--move': 'light-dark(#E00F3F, #F2114A)',
  '--move-hi': 'light-dark(#FF5C86, #FF6A97)',
  '--move-text': 'light-dark(#C70A35, #FF4D74)',
  '--exercise-track': 'light-dark(#E6F4D9, #1B3105)',
  '--exercise': 'light-dark(#4FA80C, #7EDC12)',
  '--exercise-hi': 'light-dark(#8AD934, #C9FF5C)',
  '--exercise-text': 'light-dark(#38780A, #A4F03C)',
  '--stand-track': 'light-dark(#DDF3F7, #062C33)',
  '--stand': 'light-dark(#0AA5BF, #12C6DE)',
  '--stand-hi': 'light-dark(#4FD3E6, #86F3FF)',
  '--stand-text': 'light-dark(#08758A, #4FE0F2)',
} as CSSProperties;

const pop = stylex.keyframes({
  '0%': {transform: 'scale(1)'},
  '45%': {transform: 'scale(1.045)'},
  '100%': {transform: 'scale(1)'},
});

/** Sheets are as wide as the column, on a desktop too. */
const SHEET: CSSProperties = {maxWidth: 430};

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(6px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  dock: {
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  week: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    marginInline: '-6px',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlock: '6px',
    borderRadius: '14px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  dayOn: {
    backgroundColor: 'var(--color-overlay-pressed)',
    color: 'var(--color-text-primary)',
    fontWeight: 700,
  },
  rings: {
    display: 'block',
    width: 'min(100%, 290px)',
    marginInline: 'auto',
    marginBlockStart: '8px',
  },
  ringsClosed: {
    animationName: {default: pop, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '620ms',
    animationDelay: '900ms',
    animationTimingFunction: 'ease-in-out',
  },
  totals: {
    display: 'grid',
    gridTemplateColumns: '1.15fr 1fr 1fr',
    gap: '4px',
    marginInline: '-12px',
    marginBlockStart: '6px',
  },
  total: {
    paddingInline: '12px',
    paddingBlock: '8px',
    borderRadius: '14px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  totalOn: {backgroundColor: 'var(--color-overlay-hover)'},
  totalName: {display: 'block', fontSize: '14px', lineHeight: '20px', fontWeight: 600},
  value: {
    display: 'block',
    whiteSpace: 'nowrap',
    fontSize: '26px',
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  goal: {
    display: 'block',
    whiteSpace: 'nowrap',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  hours: {marginBlockStart: '18px'},
  bars: {
    display: 'grid',
    gridTemplateColumns: 'repeat(24, 1fr)',
    alignItems: 'end',
    gap: '3px',
    height: '88px',
    marginBlockStart: '10px',
  },
  bar: {borderRadius: '3px', minHeight: '3px', transition: 'height 300ms'},
  axis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    marginBlockStart: '6px',
    fontSize: '12px',
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  next: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600, textWrap: 'balance'},
  dockInner: {display: 'flex', flexDirection: 'column', gap: '12px'},
  preview: {display: 'flex', alignItems: 'center', gap: '18px'},
  previewRings: {width: '148px', flexShrink: 0},
  adds: {display: 'flex', flexDirection: 'column', gap: '8px'},
  minutes: {
    margin: 0,
    fontSize: '34px',
    lineHeight: '40px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= PAGE =============

export default function MobileActivityRingsClose() {
  const [day, setDay] = useState(TODAY);
  const [ring, setRing] = useState<Ring>('move');
  const [walk, setWalk] = useState(0);
  const [isPlanning, setIsPlanning] = useState(false);
  const [runId, setRunId] = useState(0);

  const base: Totals = DAYS[TODAY];
  const needed = Math.max(
    5,
    Math.ceil(Math.max((620 - base.move) / CAL_PER_MINUTE, 30 - base.exercise)),
  );
  const [minutes, setMinutes] = useState(needed);

  const today = walk > 0 ? addWalk(base, walk) : base;
  const isToday = day === TODAY;
  const totals: Totals = isToday ? today : DAYS[day];
  const shares = useFollow(shareOf(totals), runId, 1100);
  const closed = closedBy(totals);
  const picked = RINGS.find(each => each.id === ring)!;
  const walkPart =
    isToday && walk > 0
      ? {move: Math.round(walk * CAL_PER_MINUTE), exercise: walk, stand: 1}[ring]
      : 0;
  const bars = hourly(ring, totals[ring], DAYS[day].peak, walkPart, isToday);
  const tallest = Math.max(...bars, 0.001);
  const planned = addWalk(base, minutes);
  const plannedClosed = closedBy(planned);

  const short = RINGS.filter(each => totals[each.id] < each.goal);
  const sentence = isToday
    ? closed.length === 3
      ? 'All three rings are closed.'
      : walk > 0
        ? \`\${closed.length > 0 ? \`\${join(closed)} closed. \` : ''}\${short[0].goal - totals[short[0].id]} \${short[0].unit} left on \${short[0].name}.\`
        : \`One \${needed} minute walk closes all three rings.\`
    : closed.length === 3
      ? 'You closed all three rings.'
      : day === 3
        ? 'A rest day. You planned this one.'
        : \`You closed \${join(closed) || 'none'}. \${join(short.map(each => \`\${each.name} was \${each.goal - totals[each.id]} \${each.unit} short\`))}.\`;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={shell.title}>
              {DAYS[day].name}
            </Heading>
          </div>
          <span {...stylex.props(shell.note)}>July {DAYS[day].date}</span>
          <IconButton
            label="Play the rings again"
            variant="ghost"
            icon={<Icon icon={RotateCcwIcon} size="md" />}
            onClick={() => setRunId(id => id + 1)}
            xstyle={shell.round}
          />
        </header>

        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.week)}>
            {DAYS.map((each, i) => (
              <button
                key={each.name}
                type="button"
                aria-pressed={i === day}
                aria-label={\`\${each.name}, July \${each.date}\`}
                onClick={() => setDay(i)}
                {...stylex.props(shell.tap, s.day, i === day && s.dayOn)}>
                {each.name.slice(0, 3)}
                <SmallRings shares={shareOf(i === TODAY ? today : each)} />
              </button>
            ))}
          </div>

          <svg
            key={closed.length === 3 && isToday ? 'closed' : 'open'}
            viewBox="18 18 264 264"
            role="img"
            aria-label={RINGS.map(
              each => \`\${each.name} \${totals[each.id]} of \${each.goal} \${each.unit}\`,
            ).join(', ')}
            {...stylex.props(s.rings, closed.length === 3 && isToday && s.ringsClosed)}>
            {RINGS.map((each, i) => (
              <RingArc key={each.id} id={each.id} radius={each.radius} share={shares[i]} />
            ))}
          </svg>

          <div role="group" aria-label="Choose a ring" {...stylex.props(s.totals)}>
            {RINGS.map((each, i) => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each.id === ring}
                onClick={() => setRing(each.id)}
                {...stylex.props(shell.tap, s.total, each.id === ring && s.totalOn)}>
                <span {...stylex.props(s.totalName)}>{each.name}</span>
                <span {...stylex.props(s.value)} style={{color: \`var(--\${each.id}-text)\`}}>
                  {Math.round(shares[i] * each.goal)}
                </span>
                <span {...stylex.props(s.goal)}>
                  of {each.goal} {each.unit}
                </span>
              </button>
            ))}
          </div>

          <section {...stylex.props(s.hours)}>
            <Heading level={2} xstyle={shell.strong}>
              {picked.name} by hour
            </Heading>
            <div aria-hidden="true" {...stylex.props(s.bars)}>
              {bars.map((value, hour) => (
                <span
                  key={hour}
                  {...stylex.props(s.bar)}
                  style={{
                    height: \`\${(value / tallest) * 100}%\`,
                    backgroundColor: value > 0 ? \`var(--\${ring})\` : \`var(--\${ring}-track)\`,
                  }}
                />
              ))}
            </div>
            <div aria-hidden="true" {...stylex.props(s.axis)}>
              <span>12 AM</span>
              <span>6 AM</span>
              <span>12 PM</span>
              <span>6 PM</span>
            </div>
          </section>
        </main>

        <footer {...stylex.props(shell.dock, s.dockInner)}>
          <p aria-live="polite" {...stylex.props(s.next)}>
            {sentence}
          </p>
          {isToday ? (
            walk > 0 ? (
              <Button
                label={\`Undo the \${walk} minute walk\`}
                variant="secondary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => setWalk(0)}
              />
            ) : (
              <Button
                label="Plan the walk"
                variant="primary"
                width="100%"
                icon={<Icon icon={FootprintsIcon} size="sm" />}
                xstyle={shell.cta}
                onClick={() => setIsPlanning(true)}
              />
            )
          ) : (
            <Button
              label="Back to today"
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setDay(TODAY)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isPlanning}
        onOpenChange={setIsPlanning}
        label="Plan a walk"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.preview)}>
            <svg viewBox="18 18 264 264" aria-hidden="true" {...stylex.props(s.previewRings)}>
              {RINGS.map((each, i) => (
                <RingArc
                  key={each.id}
                  id={each.id}
                  radius={each.radius}
                  share={shareOf(base)[i]}
                  ghost={shareOf(planned)[i]}
                />
              ))}
            </svg>
            <div>
              <Heading level={2} xstyle={s.minutes}>
                {minutes} min
              </Heading>
              <p {...stylex.props(shell.note)}>
                Adds {Math.round(minutes * CAL_PER_MINUTE)} cal, {minutes} exercise minutes and a
                stand hour.
              </p>
            </div>
          </div>
          <Slider
            label="Walk length"
            isLabelHidden
            min={5}
            max={60}
            value={minutes}
            onChange={setMinutes}
            formatValue={value => \`\${value} minutes\`}
            valueDisplay="none"
          />
          <p aria-live="polite" {...stylex.props(shell.body)}>
            {plannedClosed.length === 3
              ? minutes === needed
                ? 'This is the shortest walk that closes all three.'
                : 'Closes all three, with some to spare.'
              : \`Closes \${join(plannedClosed)}. \${needed - minutes} more minutes would close all three.\`}
          </p>
          <Button
            label="I did this walk"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setWalk(minutes);
              setIsPlanning(false);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};