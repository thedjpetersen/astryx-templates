var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ops Wall Display: the big screen at the end of the room.
 *
 * Frame: LayoutContent only, no chrome. Top to bottom: one sentence that says
 * how things are, four numbers with their last hour, a grid of seven services
 * in six cities, a ticker, and the hour itself.
 *
 * Meant to be read from thirty feet, so everything is sized in one unit that
 * grows with the screen (a hundredth of its width), color is kept for trouble,
 * and the top band is a sentence, not a code. Quiet squares are fine. Yellow is
 * slow. Red is failing, and says so in words.
 *
 * The evening is a pure function of the second. It runs live, and the bar at
 * the bottom is the last hour colored by how bad each minute was: drag it to
 * look back and every number, square and sentence goes with it. Someone can
 * take the problem, and a square can be opened for its own last hour.
 *
 * Responsive contract:
 * - >900px: fixed wall, no scrolling, scales from a laptop to a video wall.
 * - <=900px: one scrolling column, numbers two by two, short city names.
 *
 * Fixture policy: an authored hour with three problems in it. The only clock
 * is a one second tick. No randomness, no network assets.
 */

import {useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {PauseIcon, PlayIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

/** The hour runs from 20:45 to 21:45, in seconds from its start. */
const HOUR = 3600;
const DAY_START = 20 * 3600 + 45 * 60;
const at = (clock: string) => {
  const [hours, minutes] = clock.split(':').map(Number);
  return hours * 3600 + minutes * 60 - DAY_START;
};
const NOW = at('21:14') + 22;

const SERVICES = ['Sign in', 'Search', 'Basket', 'Checkout', 'Payments', 'Delivery', 'Messages'];
/** Usual answer time in milliseconds. */
const USUAL = [90, 140, 70, 210, 260, 120, 60];
const CITIES: {name: string; short: string; far: number}[] = [
  {name: 'London', short: 'Lon', far: 1},
  {name: 'Frankfurt', short: 'Fra', far: 1.05},
  {name: 'Virginia', short: 'Vir', far: 1.12},
  {name: 'Oregon', short: 'Ore', far: 1.24},
  {name: 'Tokyo', short: 'Tok', far: 1.18},
  {name: 'Sydney', short: 'Syd', far: 1.46},
];

type Level = 'fine' | 'slow' | 'failing';

interface Trouble {
  id: string;
  service: number;
  city: number;
  level: Level;
  from: number;
  /** When it starts to mend, and when it is over. */
  mends: number;
  to: number;
  effect: string;
}

const TROUBLES: Trouble[] = [
  {id: 'sydney', service: 1, city: 5, level: 'slow', from: at('20:52'), mends: at('20:56'), to: at('20:58'), effect: 'Pages take four seconds to load'},
  {id: 'frankfurt', service: 3, city: 1, level: 'failing', from: at('21:02'), mends: at('21:21'), to: at('21:31'), effect: 'One in nine orders is lost'},
  {id: 'cards', service: 4, city: 1, level: 'slow', from: at('21:05'), mends: at('21:21'), to: at('21:28'), effect: 'Cards take ten seconds to go through'},
  {id: 'oregon', service: 5, city: 3, level: 'slow', from: at('21:36'), mends: at('21:39'), to: at('21:41'), effect: 'Drivers see old addresses'},
];

const NEWS: {at: number; text: string}[] = [
  {at: at('20:45'), text: 'Evening shift started'},
  {at: at('20:52'), text: 'Search slowed down in Sydney'},
  {at: at('20:58'), text: 'Search is fine again. A cache was full'},
  {at: at('21:00'), text: 'New checkout went out'},
  {at: at('21:02'), text: 'Checkout started failing in Frankfurt'},
  {at: at('21:05'), text: 'Payments slowed down there too'},
  {at: at('21:09'), text: 'Sixty calls to the help desk in five minutes'},
  {at: at('21:13'), text: 'Half of Frankfurt now goes through London'},
  {at: at('21:20'), text: 'Old checkout put back'},
  {at: at('21:31'), text: 'Checkout is fine again'},
  {at: at('21:36'), text: 'Delivery slowed down in Oregon'},
  {at: at('21:41'), text: 'Delivery is fine again'},
];

// ============= THE HOUR =============

/** A wobble that is always the same for the same second. */
const wobble = (t: number, seed: number) => (Math.sin(t / 41 + seed) + Math.sin(t / 97 + seed * 2.3) + Math.sin(t / 17 + seed * 5.1) * 0.6) / 2.6;

/** 0 before and after, 1 at its worst, easing in and out. */
function force(trouble: Trouble, t: number): number {
  if (t < trouble.from || t >= trouble.to) return 0;
  const arriving = Math.min(1, (t - trouble.from + 20) / 90);
  const leaving = t < trouble.mends ? 1 : 1 - (t - trouble.mends) / (trouble.to - trouble.mends);
  return arriving * (0.25 + 0.75 * leaving);
}

const forceOf = (id: string, t: number) => {
  const trouble = TROUBLES.find(item => item.id === id);
  return trouble ? force(trouble, t) : 0;
};

const RANK: Record<Level, number> = {fine: 0, slow: 1, failing: 2};

const activeAt = (t: number) => TROUBLES.filter(({from, to}) => t >= from && t < to).sort((a, b) => RANK[b.level] - RANK[a.level]);

function squareAt(service: number, city: number, t: number): {level: Level; ms: number} {
  const calm = USUAL[service] * CITIES[city].far * (1 + 0.09 * wobble(t, service * 3.7 + city * 1.9));
  const trouble = TROUBLES.find(item => item.service === service && item.city === city && t >= item.from && t < item.to);
  if (!trouble) return {level: 'fine', ms: Math.round(calm)};
  return {level: trouble.level, ms: Math.round(calm * (1 + force(trouble, t) * (trouble.level === 'failing' ? 26 : 18)))};
}

interface Measure {
  name: string;
  unit?: string;
  value: (t: number) => number;
  /** The same hour a week ago. */
  usual: (t: number) => number;
  show: (value: number) => string;
  range: [number, number];
  judge: (value: number) => Level;
}

const MEASURES: Measure[] = [
  {
    name: 'Orders a minute',
    usual: t => 1310 - t * 0.028 + 34 * wobble(t, 8.4),
    value: t => (1322 - t * 0.027 + 30 * wobble(t, 1.2)) * (1 - 0.24 * forceOf('frankfurt', t)),
    show: value => Math.round(value).toLocaleString('en-US'),
    range: [800, 1420],
    judge: value => (value < 1080 ? 'slow' : 'fine'),
  },
  {
    name: 'Orders lost',
    unit: '%',
    usual: t => 0.3 + 0.1 * wobble(t, 4.2),
    value: t => 0.3 + 0.1 * wobble(t, 2.6) + 10.9 * forceOf('frankfurt', t) + 0.7 * forceOf('oregon', t),
    show: value => value.toFixed(1),
    range: [-0.4, 13],
    judge: value => (value > 5 ? 'failing' : value > 1.5 ? 'slow' : 'fine'),
  },
  {
    name: 'Page speed',
    unit: 's',
    usual: t => 0.82 + 0.05 * wobble(t, 9.1),
    value: t => 0.84 + 0.05 * wobble(t, 3.3) + 0.52 * forceOf('sydney', t) + 0.24 * forceOf('cards', t) + 0.4 * forceOf('oregon', t),
    show: value => value.toFixed(2),
    range: [0.5, 1.6],
    judge: value => (value > 1.2 ? 'slow' : 'fine'),
  },
  {
    name: 'People shopping',
    unit: 'k',
    usual: t => 50.4 - t * 0.0011 + 0.7 * wobble(t, 6.6),
    value: t => 51.6 - t * 0.001 + 0.7 * wobble(t, 5.5) + 1.8 * forceOf('frankfurt', t),
    show: value => value.toFixed(1),
    range: [40, 56],
    judge: () => 'fine',
  },
];

const pad = (n: number) => String(n).padStart(2, '0');
function clockAt(t: number): {time: string; seconds: string} {
  const all = DAY_START + t;
  return {time: \`\${pad(Math.floor(all / 3600))}:\${pad(Math.floor(all / 60) % 60)}\`, seconds: pad(all % 60)};
}

const MINUTES = Array.from({length: 60}, (_, i) => activeAt(i * 60 + 59)[0]?.level ?? 'fine');
const TREND = Array.from({length: 61}, (_, i) => i);

/** The sixty minutes up to t, as a line in a 60 by 100 box. */
function trace(read: (t: number) => number, t: number, [low, high]: [number, number]): string {
  return TREND.map(i => \`\${i === 0 ? 'M' : 'L'}\${i} \${(100 - ((read(t - (60 - i) * 60) - low) / (high - low)) * 100).toFixed(1)}\`).join('');
}

// ============= PIECES =============

function Trend({read, usual, t, range, level}: {read: (t: number) => number; usual?: (t: number) => number; t: number; range: [number, number]; level: Level}) {
  const line = trace(read, t, range);
  return (
    <svg viewBox="0 0 60 100" preserveAspectRatio="none" {...stylex.props(s.trend)} aria-hidden>
      <path d={\`\${line}L60 100L0 100Z\`} {...stylex.props(s.trendFill, level === 'fine' && s.trendFillFine)} />
      {usual && <path d={trace(usual, t, range)} vectorEffect="non-scaling-stroke" {...stylex.props(s.trendUsual)} />}
      <path d={line} vectorEffect="non-scaling-stroke" {...stylex.props(s.trendLine)} />
    </svg>
  );
}

/** The hour as a bar you can drag, one stripe a minute. */
function HourBar({t, isLive, onLook}: {t: number; isLive: boolean; onLook: (t: number) => void}) {
  const look = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onLook(Math.round(Math.min(0.9999, Math.max(0, (event.clientX - box.left) / box.width)) * HOUR));
  };
  const onKey = (event: KeyboardEvent) => {
    const by: Record<string, number> = {ArrowLeft: -60, ArrowRight: 60, PageDown: -300, PageUp: 300};
    if (!(event.key in by)) return;
    event.preventDefault();
    onLook(Math.min(HOUR - 1, Math.max(0, t + by[event.key])));
  };
  return (
    <div {...stylex.props(s.hour)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Look back over the hour"
        aria-valuemin={0}
        aria-valuemax={HOUR}
        aria-valuenow={t}
        aria-valuetext={clockAt(t).time}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          look(event);
        }}
        onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) look(event);
        }}
        onKeyDown={onKey}
        {...stylex.props(s.stripes)}>
        {MINUTES.map((level, i) => (
          <span key={i} {...stylex.props(s.stripe, level === 'slow' && s.stripeSlow, level === 'failing' && s.stripeFailing, i * 60 > t && s.stripeAhead)} />
        ))}
        <span {...stylex.props(s.needle, !isLive && s.needleBack, s.across(\`\${(t / HOUR) * 100}%\`))} />
      </div>
      <div {...stylex.props(s.hourMarks)} aria-hidden>
        {['20:45', '21:00', '21:15', '21:30', '21:45'].map((mark, i) => (
          <span key={mark} {...stylex.props(i % 2 === 1 && s.wide)}>
            {mark}
          </span>
        ))}
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function OpsWallDisplay() {
  const [live, setLive] = useState(NOW);
  const [back, setBack] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [taken, setTaken] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<{service: number; city: number} | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setLive(t => (t + 1) % HOUR), 1000);
    return () => clearInterval(timer);
  }, []);

  const isLive = back === null;
  const t = back ?? live;
  const active = activeAt(t);
  const worst = active[0];
  const level: Level = worst?.level ?? 'fine';
  const clock = clockAt(t);
  const isTaken = worst !== undefined && taken[worst.id] !== undefined && taken[worst.id] <= t;
  const lastOver = Math.max(0, ...TROUBLES.filter(({to}) => to <= t).map(({to}) => to));
  const minutes = Math.floor((t - (worst?.from ?? lastOver)) / 60);

  const news = useMemo(() => {
    const own = Object.entries(taken).map(([id, when]) => {
      const trouble = TROUBLES.find(item => item.id === id);
      return {at: when, text: \`You took \${trouble ? SERVICES[trouble.service].toLowerCase() : 'it'}\`};
    });
    return [...NEWS, ...own].sort((a, b) => b.at - a.at);
  }, [taken]);
  const known = news.filter(item => item.at <= t);

  let headline = 'Everything is working';
  if (worst) headline = \`\${SERVICES[worst.service]} is \${worst.level} in \${CITIES[worst.city].name}\`;
  let detail = lastOver ? \`Quiet since \${clockAt(lastOver).time}\` : 'A quiet evening so far';
  if (worst) detail = t >= worst.mends ? 'Getting better' : worst.effect;

  const opened = open && squareAt(open.service, open.city, t);

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        content={
          <LayoutContent padding={0}>
            <main {...stylex.props(s.wall)}>
              <section {...stylex.props(s.band, level === 'slow' && s.bandSlow, level === 'failing' && s.bandFailing)} aria-live="polite">
                {level === 'failing' && !isTaken && isLive && <span {...stylex.props(s.pulse)} />}
                <div {...stylex.props(s.bandText)}>
                  <h1 {...stylex.props(s.headline)}>{headline}</h1>
                  <p {...stylex.props(s.detail)}>{detail}</p>
                </div>
                <div {...stylex.props(s.bandSide)}>
                  <p {...stylex.props(s.minutes)}>
                    {minutes}
                    <span {...stylex.props(s.minutesUnit)}> min</span>
                  </p>
                  {worst &&
                    (isTaken ? (
                      <p {...stylex.props(s.owner)}>You have it</p>
                    ) : (
                      <button type="button" onClick={() => setTaken({...taken, [worst.id]: t})} {...stylex.props(s.take, level === 'slow' && s.takeSlow)}>
                        I’ve got it
                      </button>
                    ))}
                </div>
              </section>

              <section {...stylex.props(s.measures)} aria-label="The last hour">
                {MEASURES.map(measure => {
                  const value = measure.value(t);
                  const mood = measure.judge(value);
                  return (
                    <div key={measure.name} {...stylex.props(s.measure, mood === 'slow' && s.bandSlow, mood === 'failing' && s.bandFailing)}>
                      <h2 {...stylex.props(s.measureName)}>{measure.name}</h2>
                      <p {...stylex.props(s.value)}>
                        {measure.show(value)}
                        {measure.unit && <span {...stylex.props(s.unit)}>{measure.unit}</span>}
                      </p>
                      <Trend read={measure.value} usual={measure.usual} t={t} range={measure.range} level={mood} />
                    </div>
                  );
                })}
              </section>

              <section {...stylex.props(s.middle)}>
                <div {...stylex.props(s.grid)} role="grid" aria-label="Answer times by service and city, in milliseconds">
                  <div role="row" {...stylex.props(s.flat)}>
                    <span role="columnheader" aria-label="Service" />
                    {CITIES.map(({name, short}) => (
                      <span key={name} role="columnheader" aria-label={name} {...stylex.props(s.city)}>
                        <span {...stylex.props(s.wide)}>{name}</span>
                        <span {...stylex.props(s.narrow)}>{short}</span>
                      </span>
                    ))}
                  </div>
                  {SERVICES.map((service, row) => (
                    <div key={service} role="row" {...stylex.props(s.flat)}>
                      <span role="rowheader" {...stylex.props(s.service)}>
                        {service}
                      </span>
                      {CITIES.map(({name}, column) => {
                        const square = squareAt(row, column, t);
                        const isOpen = open?.service === row && open.city === column;
                        return (
                          <button
                            key={name}
                            type="button"
                            role="gridcell"
                            aria-selected={isOpen}
                            aria-label={\`\${service} in \${name}, \${square.level}, \${square.ms} milliseconds\`}
                            onClick={() => setOpen(isOpen ? null : {service: row, city: column})}
                            {...stylex.props(s.square, square.level === 'slow' && s.squareSlow, square.level === 'failing' && s.squareFailing, isOpen && s.squareOpen)}>
                            {square.level === 'failing' ? (
                              <span>
                                Fail<span {...stylex.props(s.wide)}>ing</span>
                              </span>
                            ) : square.ms >= 1000 ? \`\${(square.ms / 1000).toFixed(1)}s\` : (
                              square.ms
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {open && opened ? (
                  <section {...stylex.props(s.aside)} aria-label="Chosen square">
                    <div {...stylex.props(s.asideHead)}>
                      <h2 {...stylex.props(s.h2)}>
                        {SERVICES[open.service]}, {CITIES[open.city].name}
                      </h2>
                      <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="md" />} onClick={() => setOpen(null)} />
                    </div>
                    <p {...stylex.props(s.big)}>
                      {opened.ms.toLocaleString('en-US')}
                      <span {...stylex.props(s.unit)}>ms</span>
                    </p>
                    <p {...stylex.props(s.note)}>Usually {Math.round(USUAL[open.service] * CITIES[open.city].far)} ms</p>
                    <div {...stylex.props(s.asideTrend)}>
                      <Trend read={then => squareAt(open.service, open.city, then).ms} t={t} range={[0, Math.max(USUAL[open.service] * 2.4, opened.ms * 1.15, ...TREND.map(i => squareAt(open.service, open.city, t - i * 60).ms * 1.1))]} level="fine" />
                    </div>
                  </section>
                ) : (
                  <ol {...stylex.props(s.aside, s.news)} aria-label="What happened">
                    {known.slice(0, 5).map((item, i) => (
                      <li key={item.at + item.text} {...stylex.props(s.item, i === 0 && s.itemNew)}>
                        <span {...stylex.props(s.itemTime)}>{clockAt(item.at).time}</span>
                        {item.text}
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <div {...stylex.props(s.ticker)} role="marquee" aria-label="Notices">
                <div {...stylex.props(s.belt, isPaused && s.beltStill)}>
                  {[0, 1].map(copy => (
                    <span key={copy} aria-hidden={copy === 1} {...stylex.props(s.notices)}>
                      <span {...stylex.props(s.notice)}>Help desk: 14 waiting, about 6 minutes</span>
                      <span {...stylex.props(s.notice)}>Tomorrow 02:00, Tokyo moves to new machines</span>
                      <span {...stylex.props(s.notice)}>{active.length ? \`\${active.length === 1 ? 'One square needs' : \`\${active.length} squares need\`} someone\` : 'No squares need anyone'}</span>
                      <span {...stylex.props(s.notice)}>On tonight: Priya, Tomás, Wen</span>
                      <span {...stylex.props(s.notice)}>Whoever left soup in the server room, it is still warm</span>
                    </span>
                  ))}
                </div>
                <span {...stylex.props(s.tickerStop)}>
                  <IconButton label={isPaused ? 'Move the ticker' : 'Hold the ticker'} variant="ghost" icon={<Icon icon={isPaused ? PlayIcon : PauseIcon} size="sm" />} onClick={() => setIsPaused(!isPaused)} />
                </span>
              </div>

              <footer {...stylex.props(s.foot)}>
                <p {...stylex.props(s.clock)}>
                  {clock.time}
                  <span {...stylex.props(s.seconds)}>:{clock.seconds}</span>
                </p>
                <HourBar t={t} isLive={isLive} onLook={setBack} />
                <button type="button" disabled={isLive} onClick={() => setBack(null)} {...stylex.props(s.now, !isLive && s.nowBack)}>
                  {isLive ? 'Live' : 'Back to live'}
                </button>
              </footer>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const SMALL = '@media (max-width: 900px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const throb = stylex.keyframes({'0%': {opacity: 0}, '50%': {opacity: 0.22}, '100%': {opacity: 0}});
const slide = stylex.keyframes({from: {transform: 'translateX(0)'}, to: {transform: 'translateX(-50%)'}});

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--wall': 'light-dark(#ECEEF0, #08090A)',
  '--tile': 'light-dark(#FFFFFF, #17191C)',
  '--tile-lit': 'light-dark(#F5F7F8, #22252A)',
  '--ink': 'light-dark(#0C0E10, #F5F6F7)',
  '--ink-soft': 'light-dark(#58616A, #9BA3AB)',
  '--calm': 'light-dark(#0C0E10, #F5F6F7)',
  '--on-calm': 'light-dark(#FFFFFF, #0C0E10)',
  '--slow': '#FFC61A',
  '--on-slow': '#191300',
  '--failing': 'light-dark(#DE1F1F, #E8302C)',
  '--stripe': 'light-dark(#B9C0C6, #474D54)',
  '--stripe-ahead': 'light-dark(#DADEE1, #1D2024)',
  '--color-background-surface': 'light-dark(#ECEEF0, #08090A)',
} as CSSProperties;

const s = stylex.create({
  page: {
    // One unit for the whole wall: a hundredth of the width, or less if the screen is squat.
    '--u': {default: 'min(1vw, 1.62vh)', [SMALL]: '9.6px'},
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--wall)',
    color: 'var(--ink)',
    fontFamily: 'var(--font-family-body)',
    fontVariantNumeric: 'tabular-nums',
  },
  wall: {
    display: 'grid',
    gridTemplateRows: {default: 'auto minmax(0, 17fr) minmax(0, 25fr) auto auto', [SMALL]: 'none'},
    gap: 'calc(var(--u) * 0.7)',
    height: {default: '100%', [SMALL]: 'auto'},
    boxSizing: 'border-box',
    padding: {default: 'calc(var(--u) * 0.9)', [SMALL]: 8},
    backgroundColor: 'var(--wall)',
  },
  wide: {display: {default: 'inline', [SMALL]: 'none'}},
  narrow: {display: {default: 'none', [SMALL]: 'inline'}},

  // ---- band ----
  band: {
    position: 'relative',
    display: 'flex',
    flexDirection: {default: 'row', [SMALL]: 'column'},
    alignItems: {default: 'center', [SMALL]: 'stretch'},
    justifyContent: 'space-between',
    gap: 'calc(var(--u) * 2)',
    paddingBlock: 'calc(var(--u) * 1.7)',
    paddingInline: 'calc(var(--u) * 2.2)',
    borderRadius: 'calc(var(--u) * 1.5)',
    backgroundColor: 'var(--calm)',
    color: 'var(--on-calm)',
    overflow: 'hidden',
  },
  bandSlow: {backgroundColor: 'var(--slow)', color: 'var(--on-slow)'},
  bandFailing: {backgroundColor: 'var(--failing)', color: '#FFFFFF'},
  pulse: {position: 'absolute', inset: 0, backgroundColor: '#000000', opacity: 0, animationName: {default: throb, [REDUCED]: 'none'}, animationDuration: '2s', animationIterationCount: 'infinite', pointerEvents: 'none'},
  bandText: {position: 'relative', minWidth: 0},
  headline: {margin: 0, fontSize: 'calc(var(--u) * 4.5)', lineHeight: 1.08, fontWeight: 750, letterSpacing: '-0.035em', color: 'inherit', textWrap: 'balance'},
  detail: {margin: 0, marginBlockStart: 'calc(var(--u) * 0.5)', fontSize: 'calc(var(--u) * 2)', lineHeight: 1.3, fontWeight: 550, color: 'inherit'},
  bandSide: {position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'calc(var(--u) * 2)', flexShrink: 0},
  minutes: {margin: 0, fontSize: 'calc(var(--u) * 6.4)', lineHeight: 1, fontWeight: 750, letterSpacing: '-0.04em', color: 'inherit', whiteSpace: 'nowrap'},
  minutesUnit: {fontSize: 'calc(var(--u) * 2.4)', letterSpacing: '-0.01em'},
  owner: {margin: 0, minWidth: 'calc(var(--u) * 11)', textAlign: 'center', fontSize: 'calc(var(--u) * 1.9)', lineHeight: 1.2, fontWeight: 700, color: 'inherit'},
  take: {
    minWidth: 'calc(var(--u) * 11)',
    height: 'calc(var(--u) * 4.8)',
    paddingInline: 'calc(var(--u) * 1.8)',
    borderWidth: 0,
    borderRadius: 'calc(var(--u) * 2.4)',
    backgroundColor: '#FFFFFF',
    color: '#B00F0F',
    fontFamily: 'inherit',
    fontSize: 'calc(var(--u) * 1.9)',
    fontWeight: 750,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '4px solid var(--ink)'},
    outlineOffset: 3,
    transform: {default: 'none', ':active': 'scale(0.97)'},
  },
  takeSlow: {backgroundColor: '#191300', color: '#FFFFFF'},

  // ---- numbers ----
  measures: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [SMALL]: 'repeat(2, minmax(0, 1fr))'}, gap: 'calc(var(--u) * 0.7)', minHeight: 0},
  measure: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minHeight: {default: 0, [SMALL]: 168},
    boxSizing: 'border-box',
    paddingBlockStart: 'calc(var(--u) * 1.2)',
    borderRadius: 'calc(var(--u) * 1.5)',
    backgroundColor: 'var(--tile)',
    overflow: 'hidden',
  },
  measureName: {margin: 0, paddingInline: 'calc(var(--u) * 1.5)', fontSize: 'calc(var(--u) * 1.6)', lineHeight: 1.25, fontWeight: 600, color: 'inherit', whiteSpace: 'nowrap'},
  value: {margin: 0, paddingInline: 'calc(var(--u) * 1.4)', fontSize: 'calc(var(--u) * 6)', lineHeight: 1.06, fontWeight: 700, letterSpacing: '-0.045em', color: 'inherit', whiteSpace: 'nowrap'},
  unit: {fontSize: '0.42em', fontWeight: 650, letterSpacing: '-0.01em', marginInlineStart: '0.12em'},
  trend: {display: 'block', width: '100%', flexGrow: 1, minHeight: 0, height: 0, overflow: 'visible'},
  trendLine: {fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round'},
  trendUsual: {fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeDasharray: '2 6', strokeLinecap: 'round', opacity: 0.45},
  trendFill: {fill: 'currentColor', opacity: 0.18},
  trendFillFine: {opacity: 0.045},

  // ---- grid ----
  middle: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) calc(var(--u) * 28)', [SMALL]: 'minmax(0, 1fr)'}, gap: 'calc(var(--u) * 1.4)', minHeight: 0},
  grid: {
    display: 'grid',
    gridTemplateColumns: {default: 'calc(var(--u) * 11) repeat(6, minmax(0, 1fr))', [SMALL]: '84px repeat(6, minmax(0, 1fr))'},
    gridTemplateRows: {default: 'auto repeat(7, minmax(0, 1fr))', [SMALL]: 'auto repeat(7, 42px)'},
    gap: {default: 'calc(var(--u) * 0.35)', [SMALL]: 4},
    minHeight: 0,
  },
  flat: {display: 'contents'},
  city: {textAlign: 'center', paddingBlock: 'calc(var(--u) * 0.2)', fontSize: 'calc(var(--u) * 1.45)', lineHeight: 1.3, fontWeight: 600, color: 'var(--ink-soft)'},
  service: {display: 'flex', alignItems: 'center', paddingInlineStart: 'calc(var(--u) * 0.6)', fontSize: 'calc(var(--u) * 1.6)', lineHeight: 1.1, fontWeight: 650, whiteSpace: 'nowrap'},
  square: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'calc(var(--u) * 0.7)',
    backgroundColor: {default: 'var(--tile)', ':hover': {default: 'var(--tile)', [HOVER]: 'var(--tile-lit)'}},
    color: 'var(--ink-soft)',
    fontFamily: 'inherit',
    fontSize: {default: 'calc(var(--u) * 1.55)', [SMALL]: 14},
    lineHeight: 1,
    fontWeight: 550,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 2,
  },
  squareSlow: {backgroundColor: {default: 'var(--slow)', ':hover': 'var(--slow)'}, color: 'var(--on-slow)', fontWeight: 750},
  squareFailing: {backgroundColor: {default: 'var(--failing)', ':hover': 'var(--failing)'}, color: '#FFFFFF', fontWeight: 750, fontSize: {default: 'calc(var(--u) * 1.55)', [SMALL]: 14}, letterSpacing: '-0.02em'},
  squareOpen: {position: 'relative', zIndex: 1, boxShadow: '0 0 0 3px var(--wall), 0 0 0 7px var(--ink)'},

  aside: {display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, margin: 0, padding: 0, boxSizing: 'border-box'},
  news: {listStyle: 'none', gap: 'calc(var(--u) * 1.05)', justifyContent: 'flex-start', overflow: 'hidden', paddingBlockStart: 'calc(var(--u) * 0.4)', paddingInline: {default: 0, [SMALL]: 6}},
  item: {display: 'grid', gridTemplateColumns: 'calc(var(--u) * 5.2) minmax(0, 1fr)', fontSize: 'calc(var(--u) * 1.6)', lineHeight: 1.3, color: 'var(--ink-soft)', textWrap: 'pretty'},
  itemNew: {color: 'var(--ink)', fontWeight: 650},
  itemTime: {color: 'inherit'},
  asideHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  h2: {margin: 0, fontSize: 'calc(var(--u) * 1.8)', lineHeight: 1.3, fontWeight: 650, color: 'var(--ink)'},
  big: {margin: 0, fontSize: 'calc(var(--u) * 5.4)', lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.045em', color: 'var(--ink)'},
  note: {margin: 0, fontSize: 'calc(var(--u) * 1.6)', lineHeight: 1.3, color: 'var(--ink-soft)'},
  asideTrend: {display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: {default: 0, [SMALL]: 110}, marginBlockStart: 'calc(var(--u) * 1)', paddingBlockStart: 4, borderRadius: 'calc(var(--u) * 1)', backgroundColor: 'var(--tile)', overflow: 'hidden'},

  // ---- ticker ----
  ticker: {position: 'relative', display: 'flex', alignItems: 'center', height: {default: 'calc(var(--u) * 3.2)', [SMALL]: 44}, borderRadius: 'calc(var(--u) * 1)', backgroundColor: 'var(--tile)', overflow: 'hidden'},
  belt: {display: 'flex', flexShrink: 0, animationName: {default: slide, [REDUCED]: 'none'}, animationDuration: '70s', animationTimingFunction: 'linear', animationIterationCount: 'infinite', willChange: 'transform'},
  beltStill: {animationPlayState: 'paused'},
  notices: {display: 'flex', flexShrink: 0},
  notice: {paddingInline: 'calc(var(--u) * 2.4)', borderInlineEndWidth: 2, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--stripe)', fontSize: 'calc(var(--u) * 1.5)', lineHeight: 1.2, fontWeight: 550, whiteSpace: 'nowrap'},
  tickerStop: {position: 'absolute', insetInlineEnd: 0, insetBlock: 0, display: 'flex', alignItems: 'center', paddingInline: 8, backgroundColor: 'var(--tile)'},

  // ---- the hour ----
  foot: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [SMALL]: 'wrap'}, justifyContent: 'space-between', gap: 'calc(var(--u) * 1.8)', paddingInline: 'calc(var(--u) * 0.6)', paddingBlockEnd: {default: 0, [SMALL]: 10}},
  clock: {margin: 0, fontSize: 'calc(var(--u) * 4)', lineHeight: 1, fontWeight: 700, letterSpacing: '-0.04em', color: 'var(--ink)', whiteSpace: 'nowrap'},
  seconds: {color: 'var(--ink-soft)', fontWeight: 500},
  hour: {flexGrow: 1, minWidth: 0, order: {default: 0, [SMALL]: 3}, flexBasis: {default: 0, [SMALL]: '100%'}},
  stripes: {position: 'relative', display: 'flex', gap: {default: 3, [SMALL]: 2}, height: 'calc(var(--u) * 2.3)', cursor: 'ew-resize', touchAction: 'none', outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'}, outlineOffset: 5, borderRadius: 3},
  stripe: {flexGrow: 1, flexBasis: 0, borderRadius: 2, backgroundColor: 'var(--stripe)', pointerEvents: 'none'},
  stripeSlow: {backgroundColor: 'var(--slow)'},
  stripeFailing: {backgroundColor: 'var(--failing)'},
  stripeAhead: {backgroundColor: 'var(--stripe-ahead)'},
  needle: {position: 'absolute', insetBlock: -7, width: 5, marginInlineStart: -2.5, borderRadius: 3, backgroundColor: 'var(--ink)', boxShadow: '0 0 0 3px var(--wall)', pointerEvents: 'none'},
  needleBack: {width: 9, marginInlineStart: -4.5},
  across: (left: string) => ({insetInlineStart: left}),
  hourMarks: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 6, fontSize: {default: 'max(13px, calc(var(--u) * 0.95))', [SMALL]: 13}, lineHeight: 1.3, color: 'var(--ink-soft)'},
  now: {
    minWidth: 'calc(var(--u) * 9)',
    height: {default: 'calc(var(--u) * 3.2)', [SMALL]: 44},
    paddingInline: 'calc(var(--u) * 1.4)',
    borderWidth: 0,
    borderRadius: 'calc(var(--u) * 2.2)',
    backgroundColor: 'transparent',
    color: 'var(--ink-soft)',
    fontFamily: 'inherit',
    fontSize: 'calc(var(--u) * 1.5)',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
  },
  nowBack: {backgroundColor: 'var(--ink)', color: 'var(--wall)', cursor: 'pointer'},
});
`;export{e as default};