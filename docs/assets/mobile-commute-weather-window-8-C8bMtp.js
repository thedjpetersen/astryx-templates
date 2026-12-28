var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Nimbra: slide your trip along the rain and see how wet you'd get.
 *
 * Frame: one phone column. Weather scene with the answer | rain tape | the trip
 * leg by leg | what to bring | reminder button.
 *
 * One number drives the page: when you leave. The tape scrolls under a fixed
 * bracket that is exactly as long as the trip, solid where you are outside and
 * open where you are under a roof. Rain under the solid parts is what lands on
 * you. The scene, the answer, the legs and the packing list all come from it.
 * Changing how you travel changes the bracket.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px in the middle of the page.
 *
 * Container policy: the scene and the tape run edge to edge; the rest is rows.
 *
 * Fixture policy: one fixed forecast, Tuesday morning and evening, in ten-minute
 * steps. No clocks, randomness or network.
 */

import {useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {BellIcon, BellRingIcon, BikeIcon, BusIcon, FootprintsIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= FORECAST =============

type Way = 'work' | 'home';
type Mode = 'bus' | 'bike' | 'walk';

interface Forecast {
  /** Minutes after midnight for the first value. */
  start: number;
  /** Rain in mm an hour, one value every ten minutes. */
  rain: number[];
  usual: number;
  by: number;
  byText: string;
}

const FORECAST: Record<Way, Forecast> = {
  work: {
    start: 390,
    rain: [0, 0, 0.1, 0.3, 0.6, 1.2, 2, 2.8, 3.4, 3, 2.6, 1.8, 0.9, 0.3, 0, 0, 0, 0, 0.2, 0.8, 1.9, 3.2, 4.1, 3.6, 2.5, 1.6, 0.9, 0.4, 0.2, 0, 0],
    usual: 490,
    by: 570,
    byText: 'Standup',
  },
  home: {
    start: 930,
    rain: [0, 0, 0, 0.4, 1, 1.8, 2.6, 2, 1.1, 0.5, 0.1, 0, 0, 0, 0.3, 0.9, 1.4, 1, 0.6, 0.3, 0.1, 0, 0, 0, 0.5, 1.2, 2.4, 3, 2.2, 1, 0.4],
    usual: 1025,
    by: 1110,
    byText: 'Dinner',
  },
};

interface Leg {
  name: string;
  minutes: number;
  outside: boolean;
}

const TRIPS: Record<Mode, Record<Way, Leg[]>> = {
  bus: {
    work: [{name: 'Walk to Alberta & 15th', minutes: 8, outside: true}, {name: 'Bus 72 to Swan Island', minutes: 14, outside: false}, {name: 'Walk to the office', minutes: 4, outside: true}],
    home: [{name: 'Walk to the stop', minutes: 4, outside: true}, {name: 'Bus 72 to Alberta', minutes: 16, outside: false}, {name: 'Walk home', minutes: 8, outside: true}],
  },
  bike: {
    work: [{name: 'Ride along Going Street', minutes: 13, outside: true}, {name: 'Ride the river path', minutes: 6, outside: true}],
    home: [{name: 'Ride the river path', minutes: 6, outside: true}, {name: 'Ride up Going Street', minutes: 16, outside: true}],
  },
  walk: {
    work: [{name: 'Walk through Overlook', minutes: 24, outside: true}, {name: 'Covered bridge path', minutes: 5, outside: false}, {name: 'Walk along the yard', minutes: 9, outside: true}],
    home: [{name: 'Walk along the yard', minutes: 9, outside: true}, {name: 'Covered bridge path', minutes: 5, outside: false}, {name: 'Walk through Overlook', minutes: 26, outside: true}],
  },
};

const PX = 3.2;
const STEP = 10;
const MAX_RAIN = 4.4;

function clock(min: number) {
  const h = Math.floor(min / 60);
  return \`\${((h + 11) % 12) + 1}:\${String(min % 60).padStart(2, '0')}\`;
}

function rainAt(f: Forecast, min: number) {
  const i = Math.floor((min - f.start) / STEP);
  return f.rain[Math.max(0, Math.min(f.rain.length - 1, i))];
}

/** Water that lands on you, in mm. */
function soak(f: Forecast, legs: Leg[], leave: number) {
  let t = leave;
  let total = 0;
  const each = legs.map(leg => {
    let sum = 0;
    for (let m = 0; m < leg.minutes; m++) sum += rainAt(f, t + m) / 60;
    const from = t;
    t += leg.minutes;
    const lands = leg.outside ? sum : 0;
    total += lands;
    return {...leg, from, mm: lands, falling: (sum * 60) / leg.minutes};
  });
  return {total, each, arrive: t};
}

type Verdict = 'dry' | 'damp' | 'wet' | 'soaked';

function verdictOf(mm: number): Verdict {
  if (mm < 0.02) return 'dry';
  if (mm < 0.22) return 'damp';
  if (mm < 0.55) return 'wet';
  return 'soaked';
}

const SAYS: Record<Verdict, string> = {
  dry: 'You’ll stay dry',
  damp: 'A few drops',
  wet: 'You’ll get wet',
  soaked: 'You’ll get soaked',
};

function rainWord(mmh: number) {
  if (mmh < 0.05) return 'No rain';
  if (mmh < 1) return 'Light rain';
  if (mmh < 2.6) return 'Steady rain';
  return 'Heavy rain';
}

const TOKENS = {
  '--n': 'light-dark(#1C5F9E, #7CBCF2)',
  '--n-on': 'light-dark(#FFFFFF, #06192B)',
  '--n-tint': 'light-dark(#E4F0FA, #15293B)',
  '--sun': 'light-dark(#A05A00, #FFC65C)',
  '--sun-tint': 'light-dark(#FFF0D2, #372A10)',
  '--dry-a': 'light-dark(#2470B0, #0F3A62)',
  '--dry-b': 'light-dark(#9FD0EE, #3B7BAA)',
  '--damp-a': 'light-dark(#4B6D86, #1D3444)',
  '--damp-b': 'light-dark(#B7C9D2, #4F6E80)',
  '--wet-a': 'light-dark(#3C5262, #15242E)',
  '--wet-b': 'light-dark(#8EA1AD, #3C5361)',
  '--soaked-a': 'light-dark(#25323C, #0D151B)',
  '--soaked-b': 'light-dark(#63747F, #2C3B45)',
} as CSSProperties;

// ============= SCREEN =============

export default function MobileCommuteWeatherWindow() {
  const [way, setWay] = useState<Way>('work');
  const [mode, setMode] = useState<Mode>('bus');
  const [leave, setLeave] = useState(FORECAST.work.usual);
  const [remind, setRemind] = useState<number | null>(null);
  const tape = useRef<HTMLDivElement>(null);
  const settled = useRef(false);

  const f = FORECAST[way];
  const legs = TRIPS[mode][way];
  const length = legs.reduce((n, l) => n + l.minutes, 0);
  const last = f.start + f.rain.length * STEP - length;
  const trip = soak(f, legs, leave);
  const verdict = verdictOf(trip.total);
  const late = trip.arrive > f.by;

  // The best time that still gets there: least water first, then closest to the usual time.
  let best = f.usual;
  let bestScore = Infinity;
  for (let t = f.start; t <= Math.min(last, f.by - length); t += 5) {
    const score = soak(f, legs, t).total * 100 + Math.abs(t - f.usual) / 60;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  const bestTrip = soak(f, legs, best);

  const slideTo = (t: number, smooth = true) => {
    const next = Math.max(f.start, Math.min(last, t));
    setLeave(next);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tape.current?.scrollTo({left: (next - f.start) * PX, behavior: smooth && !calm ? 'smooth' : 'instant'});
  };

  useLayoutEffect(() => {
    const el = tape.current;
    if (!el || settled.current) return;
    settled.current = true;
    el.scrollLeft = (FORECAST.work.usual - FORECAST.work.start) * PX;
  }, []);

  const changeWay = (next: Way) => {
    setWay(next);
    setRemind(null);
    setLeave(FORECAST[next].usual);
    window.requestAnimationFrame(() => {
      if (tape.current) tape.current.scrollLeft = (FORECAST[next].usual - FORECAST[next].start) * PX;
    });
  };

  const bring = [
    verdict === 'dry' ? null : mode === 'bike' ? {id: 'jacket', name: 'Rain jacket', why: 'Hands stay free for the brakes'} : {id: 'umbrella', name: verdict === 'damp' ? 'Small umbrella' : 'Umbrella', why: \`\${rainWord(Math.max(...trip.each.filter(l => l.outside).map(l => l.falling)))} while you walk\`},
    verdict === 'soaked' ? {id: 'shoes', name: 'Dry socks', why: 'For when you get there'} : null,
    verdict !== 'dry' && mode === 'bike' ? {id: 'lights', name: 'Lights on', why: 'Drivers can’t see much in this'} : null,
  ].filter(b => b !== null);

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)}>
          <section aria-label="Answer" {...stylex.props(styles.scene, styles[verdict])}>
            <Scene verdict={verdict} mode={mode} />
            <div {...stylex.props(styles.answer)}>
              <h1 {...stylex.props(styles.leave)}><span {...stylex.props(styles.leaveSmall)}>Leave at</span>{clock(leave)}</h1>
              <p aria-live="polite" {...stylex.props(styles.says)}>{SAYS[verdict]}</p>
              <p {...stylex.props(styles.arrive)}>There by {clock(trip.arrive)}{late ? \`, late for \${f.byText.toLowerCase()}\` : ''}</p>
            </div>
          </section>

          <section aria-label="When to leave" {...stylex.props(styles.when)}>
            <div {...stylex.props(styles.bracketRow)} style={{'--trip': \`\${length * PX}px\`} as CSSProperties}>
              <span {...stylex.props(styles.bracket)} aria-hidden="true">
                {legs.map((l, i) => <span key={i} {...stylex.props(styles.bracketLeg, l.outside && styles.bracketOut)} style={{width: l.minutes * PX}} />)}
              </span>
              <span {...stylex.props(styles.window)} aria-hidden="true" />
            </div>
            <div
              ref={tape}
              role="slider"
              tabIndex={0}
              aria-label="Departure time"
              aria-valuemin={f.start}
              aria-valuemax={last}
              aria-valuenow={leave}
              aria-valuetext={\`\${clock(leave)}. \${SAYS[verdict]}\`}
              {...stylex.props(styles.tape)}
              onScroll={e => {
                const t = Math.round(e.currentTarget.scrollLeft / PX / 5) * 5 + f.start;
                setLeave(Math.max(f.start, Math.min(last, t)));
              }}
              onKeyDown={e => {
                const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
                if (step === 0) return;
                e.preventDefault();
                slideTo(leave + step, false);
              }}>
              <Tape forecast={f} length={length} />
            </div>
            <div {...stylex.props(styles.nudge)}>
              <button type="button" aria-label="Five minutes earlier" {...stylex.props(styles.round)} onClick={() => slideTo(leave - 5)}><Icon icon={MinusIcon} size="sm" /></button>
              {leave === best ? (
                <span {...stylex.props(styles.bestNote)}>Best time to go</span>
              ) : (
                <button type="button" {...stylex.props(styles.best)} onClick={() => slideTo(best)}>
                  {clock(best)} is {verdictOf(bestTrip.total) === 'dry' ? 'dry' : 'the best you’ll get'}
                </button>
              )}
              <button type="button" aria-label="Five minutes later" {...stylex.props(styles.round)} onClick={() => slideTo(leave + 5)}><Icon icon={PlusIcon} size="sm" /></button>
            </div>
          </section>

          <section aria-label="Trip" {...stylex.props(styles.trip)}>
            <div {...stylex.props(styles.choices)}>
              <SegmentedControl label="Direction" size="lg" layout="fill" value={way} onChange={v => changeWay(v as Way)} style={{flex: 1, height: 44}}>
                <SegmentedControlItem value="work" label="To work" style={{height: '100%'}} />
                <SegmentedControlItem value="home" label="Home" style={{height: '100%'}} />
              </SegmentedControl>
              <div role="radiogroup" aria-label="How you’re going" {...stylex.props(styles.modes)}>
                {([['bus', 'Bus', BusIcon], ['bike', 'Bike', BikeIcon], ['walk', 'Walk', FootprintsIcon]] as [Mode, string, typeof BusIcon][]).map(([id, name, icon]) => (
                  <button key={id} type="button" role="radio" aria-checked={mode === id} aria-label={name} {...stylex.props(styles.mode, mode === id && styles.modeOn)} onClick={() => setMode(id)}><Icon icon={icon} /></button>
                ))}
              </div>
            </div>
            <ol {...stylex.props(styles.legs)}>
              {trip.each.map((l, i) => (
                <li key={\`\${mode}\${way}\${i}\`} {...stylex.props(styles.leg)}>
                  <span {...stylex.props(styles.legTime)}>{clock(l.from)}</span>
                  <span aria-hidden="true" {...stylex.props(styles.legBar, l.outside && styles.legBarOut)} />
                  <span {...stylex.props(styles.legText)}>
                    <span {...stylex.props(styles.legName)}>{l.name}</span>
                    <span {...stylex.props(styles.quiet)}>{l.minutes} min{l.outside ? \`, \${rainWord(l.falling).toLowerCase()}\` : ', under a roof'}</span>
                  </span>
                  <Drops mm={l.mm} />
                </li>
              ))}
            </ol>
          </section>

          <section aria-label="Bring" {...stylex.props(styles.bring)}>
            <h2 {...stylex.props(styles.h2)}>{bring.length === 0 ? 'Leave the umbrella at home' : 'Bring'}</h2>
            {bring.map(b => (
              <div key={b.id} {...stylex.props(styles.item)}><Gear id={b.id} /><span {...stylex.props(styles.legText)}><span {...stylex.props(styles.legName)}>{b.name}</span><span {...stylex.props(styles.quiet)}>{b.why}</span></span></div>
            ))}
          </section>
        </div>

        <footer {...stylex.props(styles.foot)}>
          <button type="button" aria-pressed={remind === leave} {...stylex.props(styles.remind, remind === leave && styles.remindOn)} onClick={() => setRemind(remind === leave ? null : leave)}>
            <Icon icon={remind === leave ? BellRingIcon : BellIcon} size="sm" />
            {remind === leave ? \`We’ll tell you at \${clock(leave - 10)}\` : remind !== null ? \`Move reminder to \${clock(leave - 10)}\` : \`Remind me at \${clock(leave - 10)}\`}
          </button>
        </footer>
      </main>
    </div>
  );
}

/** Rain as a filled curve over time. Its left edge meets the bracket's left edge at the start time. */
function Tape({forecast: f, length}: {forecast: Forecast; length: number}) {
  const width = f.rain.length * STEP * PX;
  const h = 104;
  const y = (mm: number) => h - (mm / MAX_RAIN) * (h - 12);
  let area = \`M0 \${h}\`;
  f.rain.forEach((mm, i) => {
    const x = i * STEP * PX;
    area += \` L\${x} \${y(mm)} H\${x + STEP * PX}\`;
  });
  area += \` V\${h}z\`;
  const gaps: [number, number][] = [];
  f.rain.forEach((mm, i) => {
    if (mm > 0) return;
    const prev = gaps.at(-1);
    if (prev && prev[1] === i) prev[1] = i + 1;
    else gaps.push([i, i + 1]);
  });
  const hours = Array.from({length: Math.floor((f.rain.length * STEP) / 30) + 1}, (_, i) => f.start + i * 30);
  const by = (f.by - f.start) * PX;
  return (
    <svg width={width} height={h + 32} viewBox={\`0 0 \${width} \${h + 32}\`} aria-hidden="true" {...stylex.props(styles.tapeArt)} style={{marginInline: \`calc(50% - \${(length * PX) / 2}px)\`}}>
      {gaps.map(([a, b]) => (
        <g key={a}>
          <rect x={a * STEP * PX} width={(b - a) * STEP * PX} height={h} fill="var(--sun-tint)" />
          {(b - a) * STEP * PX > 44 ? <text x={((a + b) / 2) * STEP * PX} y={h - 12} textAnchor="middle" fontSize="14" fontWeight="650" fill="var(--sun)">Dry</text> : null}
        </g>
      ))}
      <path d={area} fill="var(--n)" />
      <path d={\`M0 \${h}H\${width}\`} stroke="var(--color-border-emphasized)" />
      {hours.map(t => {
        const x = (t - f.start) * PX;
        return <g key={t}><path d={\`M\${x} \${h}v\${t % 60 === 0 ? 7 : 4}\`} stroke="var(--color-text-secondary)" />{t % 30 === 0 ? <text x={x} y={h + 23} textAnchor={x === 0 ? 'start' : x >= width ? 'end' : 'middle'} fontSize="14" fontWeight={t % 60 === 0 ? 650 : 400} fill="var(--color-text-secondary)">{clock(t)}</text> : null}</g>;
      })}
      <path d={\`M\${by} 0V\${h}\`} stroke="var(--color-text-primary)" strokeWidth="2" strokeDasharray="4 4" />
      <text x={by + 7} y="14" fontSize="14" fontWeight="650" fill="var(--color-text-primary)">{f.byText}</text>
    </svg>
  );
}

function Drops({mm}: {mm: number}) {
  const n = mm < 0.02 ? 0 : mm < 0.12 ? 1 : mm < 0.35 ? 2 : 3;
  return (
    <svg width="54" height="22" viewBox="0 0 54 22" role="img" aria-label={['Stays dry', 'A few drops', 'Wet', 'Soaking'][n]} {...stylex.props(styles.drops)}>
      {[0, 1, 2].map(i => <path key={i} d={\`M\${9 + i * 18} 2q6.500 7.500 6.500 12a6.500 6.500 0 0 1-13 0q0-4.500 6.500-12z\`} fill={i < n ? 'var(--n)' : 'var(--color-border)'} />)}
    </svg>
  );
}

function Gear({id}: {id: string}) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" {...stylex.props(styles.gear)}>
      <rect width="48" height="48" rx="14" fill="var(--n-tint)" />
      {id === 'umbrella' ? <><path d="M9 26a15 15 0 0 1 30 0q-2.500-3-5-3t-5 3q-2.500-3-5-3t-5 3q-2.500-3-5-3t-5 3z" fill="var(--n)" /><path d="M24 11V8M24 24v11q0 4 3.500 4t3.500-3.500" stroke="var(--n)" strokeWidth="2.800" fill="none" strokeLinecap="round" /></> : null}
      {id === 'jacket' ? <><path d="M17 11q7 5 14 0l8 6-3 9-4-2v14H16V24l-4 2-3-9z" fill="var(--n)" /><path d="M24 15v23" stroke="var(--n-tint)" strokeWidth="2.200" /></> : null}
      {id === 'shoes' ? <path d="M21 9h11v15q0 3-3 5l-9 7q-4 3-8-1-3-4 1-7l8-6z" fill="var(--n)" /> : null}
      {id === 'lights' ? <><path d="M10 18h10a6 6 0 0 1 0 12H10z" fill="var(--n)" /><path d="M31 24h8M30 16l6-4M30 32l6 4" stroke="var(--sun)" strokeWidth="3" strokeLinecap="round" /></> : null}
    </svg>
  );
}

const RAIN = Array.from({length: 26}, (_, i) => ({x: (i * 67) % 430, y: (i * 43) % 190, d: ((i * 37) % 60) / 100}));

function Scene({verdict, mode}: {verdict: Verdict; mode: Mode}) {
  const drops = verdict === 'dry' ? 0 : verdict === 'damp' ? 7 : verdict === 'wet' ? 15 : 26;
  const cover = verdict !== 'dry';
  return (
    <svg viewBox="0 0 430 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" {...stylex.props(styles.sceneArt)}>
      <g {...stylex.props(styles.sunArt, verdict !== 'dry' && styles.sunDown)}><circle cx="348" cy="72" r="58" fill="#FFE9A8" opacity=".3" /><circle cx="348" cy="72" r="36" fill="#FFE08A" /></g>
      <g fill="#fff" opacity={verdict === 'dry' ? 0.75 : verdict === 'damp' ? 0.5 : 0.22}>
        <path d="M236 122a20 20 0 0 1 24-26 28 28 0 0 1 52-4 22 22 0 0 1 34 18 14 14 0 0 1-6 27h-88a18 18 0 0 1-16-15z" />
        {verdict === 'dry' ? null : <path d="M318 74a22 22 0 0 1 26-24 32 32 0 0 1 58-2 24 24 0 0 1 36 20v26H330a16 16 0 0 1-12-20z" />}
      </g>
      <g stroke="#fff" strokeWidth="2.200" strokeLinecap="round" opacity=".6">
        {RAIN.slice(0, drops).map((r, i) => <path key={i} d={\`M\${r.x} \${r.y + 40}l-5 17\`} {...stylex.props(styles.drop)} style={{animationDelay: \`\${-r.d}s\`}} />)}
      </g>
      <g fill="#0E2433" opacity=".34"><path d="M0 206h34v-22l18-14 18 14v22h30v-36h44v36h26v-26l22-16 22 16v26h40v-44h36v44h34v-20l20-14 20 14v20h36v-32h30v96H0z" /></g>
      <path d="M0 252h430v48H0z" fill="#0E2433" opacity=".82" />
      <path d="M12 276h46M96 276h46M180 276h46M264 276h46M348 276h46" stroke="#fff" strokeWidth="3" opacity=".35" strokeLinecap="round" />
      {mode === 'bus' || mode === 'walk' ? (
        <g transform="translate(300 156)">
          {cover ? <><path d="M-34 14a40 34 0 0 1 80 0z" fill="#F2B632" /><path d="M6 14v40" stroke="#0E2433" strokeWidth="3" /></> : null}
          <circle cx="-4" cy="28" r="10" fill="#8A5636" /><path d="M-14 27q0-12 11-12 9 0 9 7-10-1-11 7z" fill="#1C1210" />
          <path d="M-18 74q-2-32 14-34 16 2 14 34z" fill="#E4572E" /><path d="M2 50l6 6" stroke="#8A5636" strokeWidth="6" strokeLinecap="round" />
          <path d="M-10 74l-7 24h-6M4 74l8 24h6" stroke="#DCE6EC" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x="-28" y="46" width="11" height="20" rx="4" fill="#2F6B73" />
        </g>
      ) : (
        <g transform="translate(286 170)">
          <g fill="none" stroke="#DCE6EC" strokeWidth="4"><circle cx="-26" cy="66" r="21" /><circle cx="46" cy="66" r="21" /></g>
          <path d="M-26 66L-8 36H30L8 66zM-8 36L8 66M30 36L46 66M30 36l-4-12h12" stroke="#F2B632" strokeWidth="4.500" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M-8 32q-4-30 14-38 10 2 12 12l16 20" stroke={cover ? '#F2B632' : '#E4572E'} strokeWidth="14" strokeLinecap="round" fill="none" /><path d="M-6 34L10 46 4 68" stroke="#DCE6EC" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="14" cy="-18" r="10" fill="#8A5636" /><path d="M2 -20a12 12 0 0 1 24 -2z" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const calm = '@media (prefers-reduced-motion: reduce)';
const fall = stylex.keyframes({from: {transform: 'translate(12px, -44px)', opacity: 0}, '25%': {opacity: 1}, to: {transform: 'translate(-22px, 76px)', opacity: 0}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: '20px'},
  scene: {position: 'relative', height: '292px', overflow: 'hidden', color: '#fff'},
  dry: {backgroundImage: 'linear-gradient(var(--dry-a) 15%, var(--dry-b))'},
  damp: {backgroundImage: 'linear-gradient(var(--damp-a) 25%, var(--damp-b))'},
  wet: {backgroundImage: 'linear-gradient(var(--wet-a) 25%, var(--wet-b))'},
  soaked: {backgroundImage: 'linear-gradient(var(--soaked-a) 25%, var(--soaked-b))'},
  sceneArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  sunArt: {transitionProperty: 'transform, opacity', transitionDuration: {default: '500ms', [calm]: '1ms'}},
  sunDown: {transform: 'translateY(60px)', opacity: 0},
  drop: {animationName: {default: fall, [calm]: 'none'}, animationDuration: '620ms', animationIterationCount: 'infinite', animationTimingFunction: 'linear'},
  answer: {position: 'relative', paddingInline: '20px', paddingTop: '22px'},
  leave: {display: 'flex', flexDirection: 'column', margin: 0, color: '#fff', fontSize: '76px', lineHeight: '76px', fontWeight: 700, letterSpacing: '-0.045em'},
  leaveSmall: {fontSize: '17px', lineHeight: '22px', fontWeight: 600, letterSpacing: 0},
  says: {margin: 0, color: '#fff', paddingTop: '8px', fontSize: '22px', lineHeight: '28px', fontWeight: 650, letterSpacing: '-0.01em'},
  arrive: {margin: 0, maxWidth: '190px', color: '#fff', fontSize: '16px', lineHeight: '22px'},
  when: {paddingTop: '14px'},
  bracketRow: {position: 'relative', height: '26px'},
  bracket: {position: 'absolute', left: '50%', bottom: 0, display: 'flex', gap: '2px', width: 'var(--trip)', transform: 'translateX(-50%)'},
  bracketLeg: {boxSizing: 'border-box', height: '14px', flexShrink: 1, minWidth: 0, borderRadius: '4px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-primary)'},
  bracketOut: {backgroundColor: 'var(--color-text-primary)'},
  window: {position: 'absolute', left: '50%', top: '26px', zIndex: 1, width: 'var(--trip)', height: '110px', boxSizing: 'border-box', transform: 'translateX(-50%)', borderInlineWidth: '1px', borderInlineStyle: 'solid', borderInlineColor: 'var(--color-text-primary)', backgroundColor: 'var(--color-overlay-hover)', pointerEvents: 'none'},
  tape: {overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none', cursor: 'grab', touchAction: 'pan-x', marginTop: '6px', maskImage: 'linear-gradient(90deg, rgba(0,0,0,.28), #000 32%, #000 68%, rgba(0,0,0,.28))', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-2px'},
  tapeArt: {display: 'block', boxSizing: 'content-box'},
  nudge: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingInline: '16px', paddingTop: '10px'},
  round: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', padding: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--color-background-muted)', color: 'inherit', cursor: 'pointer', transform: {default: 'none', ':active': 'scale(.94)'}, ...focus},
  best: {flex: 1, height: '48px', borderWidth: 0, borderRadius: '24px', backgroundColor: 'var(--sun-tint)', color: 'var(--sun)', fontSize: '16px', fontWeight: 700, cursor: 'pointer', ...focus},
  bestNote: {flex: 1, textAlign: 'center', fontSize: '16px', fontWeight: 650, color: 'var(--sun)'},
  trip: {paddingTop: '20px'},
  choices: {display: 'flex', alignItems: 'center', gap: '12px', paddingInline: '16px'},
  modes: {display: 'flex'},
  mode: {display: 'grid', placeItems: 'center', width: '46px', height: '44px', padding: 0, borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer', ...focus},
  modeOn: {backgroundColor: 'var(--n-tint)', color: 'var(--n)'},
  legs: {margin: 0, padding: 0, paddingInline: '16px', paddingTop: '14px', listStyleType: 'none'},
  leg: {display: 'flex', alignItems: 'stretch', gap: '14px', minHeight: '56px'},
  legTime: {width: '42px', textAlign: 'end', fontSize: '15px', lineHeight: '22px', color: 'var(--color-text-secondary)'},
  legBar: {width: '10px', marginBottom: '3px', boxSizing: 'border-box', borderRadius: '4px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-primary)'},
  legBarOut: {backgroundColor: 'var(--color-text-primary)'},
  legText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  legName: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  quiet: {fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  drops: {flexShrink: 0, marginTop: '10px'},
  bring: {paddingInline: '16px', paddingTop: '12px'},
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.01em'},
  item: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '64px'},
  gear: {display: 'block', flexShrink: 0},
  foot: {flexShrink: 0, paddingInline: '16px', paddingTop: '10px', paddingBottom: '20px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  remind: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', width: '100%', height: '52px', borderWidth: 0, borderRadius: '26px', backgroundColor: 'var(--n)', color: 'var(--n-on)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(.98)'}, ...focus},
  remindOn: {backgroundColor: 'var(--n-tint)', color: 'var(--n)'},
});
`;export{e as default};