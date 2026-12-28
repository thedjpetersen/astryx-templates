var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Emberline: the week's heating as one ring per day.
 *
 * Frame: header with the house switch | seven small rings, one per day | the day
 * as a 24-hour ring you can turn | the temperature for the part you picked | dock.
 *
 * Midnight is at the top and noon at the bottom. Every part of the day is an arc in
 * the color of its temperature, and the knobs between arcs are the times it
 * changes. Moving a knob moves one time and takes the minutes from its neighbor, so
 * a day is always 24 hours. Heating time and cost are worked out from the ring.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome. Temperature runs from cool teal to ember, and
 * nothing else on the screen uses those colors.
 *
 * Fixture policy: it is always Tuesday, 3:12 PM, 66 inside and 41 out. No clock is
 * read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {BriefcaseIcon, MinusIcon, MoonIcon, MoonStarIcon, PlusIcon, SofaIcon, SunriseIcon} from 'lucide-react';

// ============= DATA =============

type Part = {start: number; heat: number};
type Day = Part[];

const PARTS = [
  {name: 'Morning', icon: SunriseIcon},
  {name: 'Away', icon: BriefcaseIcon},
  {name: 'Evening', icon: SofaIcon},
  {name: 'Winding down', icon: MoonIcon},
  {name: 'Asleep', icon: MoonStarIcon},
];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const WORKDAY: Day = [
  {start: 360, heat: 70},
  {start: 510, heat: 63},
  {start: 1050, heat: 71},
  {start: 1320, heat: 66},
  {start: 1410, heat: 61},
];
const WEEKEND: Day = [
  {start: 480, heat: 70},
  {start: 720, heat: 67},
  {start: 990, heat: 72},
  {start: 1350, heat: 67},
  {start: 30, heat: 61},
];
const WEEK: Day[] = [
  WEEKEND,
  WORKDAY,
  WORKDAY,
  WORKDAY.map((part, index) => (index === 1 ? {...part, heat: 68} : part)),
  WORKDAY,
  WORKDAY.map((part, index) => (index === 3 ? {...part, start: 1365} : part)).map((part, index) =>
    index === 4 ? {...part, start: 45} : part,
  ),
  WEEKEND,
];

const DAY = 1440;
const STEP = 15;
const LEAST = 45;
const TODAY = 2;
const NOW = 15 * 60 + 12;
const INSIDE = 66;
const OUTSIDE = 41;
const COOLEST = 56;
const WARMEST = 78;

// ============= ARITHMETIC =============

const wrap = (minutes: number) => ((minutes % DAY) + DAY) % DAY;

function clock(minutes: number): string {
  if (minutes === 0) return 'Midnight';
  if (minutes === 720) return 'Noon';
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const text = \`\${hour % 12 === 0 ? 12 : hour % 12}\${minute === 0 ? '' : \`:\${String(minute).padStart(2, '0')}\`}\`;
  return \`\${text} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function lengthOf(day: Day, index: number): number {
  return wrap(day[(index + 1) % day.length].start - day[index].start);
}

function partAt(day: Day, time: number): number {
  return day.findIndex((part, index) => wrap(time - part.start) < lengthOf(day, index));
}

/** Holding a temperature costs heat in proportion to how much colder it is outside. */
function heatingMinutes(day: Day): number {
  return Math.round(day.reduce((all, part, index) => all + (lengthOf(day, index) * (part.heat - OUTSIDE)) / 111, 0));
}

const STOPS: [number, [number, number, number]][] = [
  [56, [38, 112, 150]],
  [63, [66, 155, 160]],
  [67, [235, 178, 84]],
  [72, [232, 104, 48]],
  [78, [196, 44, 40]],
];

function heatColor(heat: number): string {
  const index = Math.max(1, STOPS.findIndex(([stop]) => heat <= stop));
  const [low, from] = STOPS[index - 1];
  const [high, to] = STOPS[index];
  const share = (heat - low) / (high - low);
  return \`rgb(\${from.map((channel, i) => Math.round(channel + (to[i] - channel) * share)).join(' ')})\`;
}

// ============= RING =============

const SIZE = 340;
const CENTER = SIZE / 2;
const RADIUS = 138;

function onRing(minutes: number, radius: number, center = CENTER): [number, number] {
  const angle = (minutes / DAY) * 2 * Math.PI - Math.PI / 2;
  return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
}

function arc(start: number, length: number, radius: number, center = CENTER): string {
  const [x1, y1] = onRing(start, radius, center);
  const [x2, y2] = onRing(start + length, radius, center);
  return \`M\${x1} \${y1}A\${radius} \${radius} 0 \${length > DAY / 2 ? 1 : 0} 1 \${x2} \${y2}\`;
}

function MiniRing({day, isOn}: {day: Day; isOn: boolean}) {
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
      {day.map((part, index) => (
        <path
          key={index}
          d={arc(part.start, lengthOf(day, index), 15, 19)}
          fill="none"
          stroke={isOn ? heatColor(part.heat) : 'var(--off)'}
          strokeWidth="6.500"
        />
      ))}
    </svg>
  );
}

function Ring({
  day,
  picked,
  isToday,
  isOn,
  onPick,
  onMove,
}: {
  day: Day;
  picked: number;
  isToday: boolean;
  isOn: boolean;
  onPick: (index: number) => void;
  onMove: (index: number, time: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const timeAt = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return 0;
    const angle = Math.atan2(event.clientY - rect.top - rect.height / 2, event.clientX - rect.left - rect.width / 2);
    return wrap(Math.round((((angle + Math.PI / 2) / (2 * Math.PI)) * DAY) / STEP) * STEP);
  };
  const part = day[picked];
  const end = day[(picked + 1) % day.length].start;
  const [nowX, nowY] = onRing(NOW, RADIUS - 31);
  return (
    <div ref={box} {...stylex.props(s.ring)}>
      <svg viewBox={\`0 0 \${SIZE} \${SIZE}\`} aria-hidden="true" {...stylex.props(s.fill)}>
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--color-background-muted)" strokeWidth="40" />
        {day.map((each, index) => (
          <path
            key={index}
            d={arc(each.start, lengthOf(day, index), RADIUS)}
            fill="none"
            stroke={isOn ? heatColor(each.heat) : 'var(--off)'}
            strokeWidth={index === picked ? 42 : 30}
            onClick={() => onPick(index)}
            {...stylex.props(s.arc)}
          />
        ))}
        {day.map((each, index) => {
          const length = lengthOf(day, index);
          if (length < 100) return null;
          const [x, y] = onRing(each.start + length / 2, RADIUS);
          return (
            <text key={index} x={x} y={y + 6} textAnchor="middle" {...stylex.props(s.arcText)}>
              {each.heat}
            </text>
          );
        })}
        {Array.from({length: 24}, (_, hour) => {
          const [x1, y1] = onRing(hour * 60, RADIUS - 27);
          const [x2, y2] = onRing(hour * 60, RADIUS - (hour % 6 === 0 ? 35 : 31));
          return (
            <path
              key={hour}
              d={\`M\${x1} \${y1}L\${x2} \${y2}\`}
              stroke="var(--color-text-secondary)"
              strokeWidth={hour % 6 === 0 ? 2.4 : 1.2}
              strokeLinecap="round"
            />
          );
        })}
        {['12 AM', '6 AM', 'Noon', '6 PM'].map((label, index) => {
          const [x, y] = onRing(index * 360, RADIUS - 48);
          return (
            <text
              key={label}
              x={x + [0, 8, 0, -8][index]}
              y={y + 5}
              textAnchor={index === 1 ? 'end' : index === 3 ? 'start' : 'middle'}
              {...stylex.props(s.hourText)}>
              {label}
            </text>
          );
        })}
        {isToday && <circle cx={nowX} cy={nowY} r="7" fill="var(--color-text-primary)" stroke="var(--canvas)" strokeWidth="3" />}
      </svg>

      <div {...stylex.props(s.middle)}>
        <span {...stylex.props(shell.strong)}>{PARTS[picked].name}</span>
        <span aria-live="polite" {...stylex.props(s.degrees)}>
          {isOn ? part.heat : 'Off'}
          {isOn && <span {...stylex.props(s.degree)}>°</span>}
        </span>
        <span {...stylex.props(shell.body, shell.num)}>{clock(part.start)}</span>
        <span {...stylex.props(shell.note, shell.num)}>to {clock(end)}</span>
      </div>

      {day.map((each, index) => {
        const [x, y] = onRing(each.start, RADIUS);
        return (
          <div
            key={index}
            role="slider"
            tabIndex={0}
            aria-label={\`\${PARTS[index].name} starts\`}
            aria-valuemin={0}
            aria-valuemax={DAY - STEP}
            aria-valuenow={each.start}
            aria-valuetext={clock(each.start)}
            onKeyDown={event => {
              const by = {ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP}[event.key];
              if (by == null) return;
              event.preventDefault();
              onMove(index, wrap(each.start + by));
            }}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              onPick(index);
            }}
            onPointerMove={event => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) onMove(index, timeAt(event));
            }}
            {...stylex.props(shell.tap, s.knob)}
            style={{insetInlineStart: \`\${(x / SIZE) * 100}%\`, insetBlockStart: \`\${(y / SIZE) * 100}%\`}}>
            <span {...stylex.props(s.knobFace)} />
          </div>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #131110)',
  '--color-background-body': 'light-dark(#EEEAE5, #090807)',
  '--color-background-muted': 'light-dark(rgba(60,40,20,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(60,40,20,.09), rgba(255,255,255,.14))',
  '--color-accent': 'light-dark(#2B2320, #F3E9E0)',
  '--color-text-accent': 'light-dark(#2B2320, #F3E9E0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1C1512)',
  '--color-accent-muted': 'light-dark(#F0E9E1, #332C27)',
  '--off': 'light-dark(#CFC8C1, #46403B)',
} as unknown as CSSProperties;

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
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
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
  step: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
    opacity: {default: 1, ':disabled': 0.35},
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
});

const s = stylex.create({
  inside: {display: 'block'},
  week: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    paddingInline: '12px',
    paddingBlockStart: '4px',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlock: '8px',
    borderRadius: '16px',
    fontSize: '14px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  dayOn: {fontWeight: 700, color: 'var(--color-text-primary)', backgroundColor: 'var(--color-background-muted)'},
  ring: {
    position: 'relative',
    width: 'calc(100% - 40px)',
    maxWidth: '350px',
    aspectRatio: '1',
    marginInline: 'auto',
    marginBlockStart: '8px',
    userSelect: 'none',
  },
  fill: {display: 'block', width: '100%', height: '100%'},
  arc: {
    cursor: 'pointer',
    transitionProperty: 'stroke-width',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  arcText: {fontSize: '16px', fontWeight: 700, fill: '#FFFFFF', pointerEvents: 'none', paintOrder: 'stroke', stroke: 'rgba(40,20,10,.35)', strokeWidth: '3px'},
  hourText: {fontSize: '13px', fill: 'var(--color-text-secondary)'},
  middle: {
    position: 'absolute',
    inset: '27%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  degrees: {
    position: 'relative',
    marginBlockStart: '2px',
    fontSize: '70px',
    lineHeight: '70px',
    fontWeight: 700,
    letterSpacing: '-0.05em',
    fontVariantNumeric: 'tabular-nums',
  },
  degree: {position: 'absolute', insetInlineStart: '100%', insetBlockStart: '-6px', fontSize: '44px'},
  knob: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: '46px',
    height: '46px',
    marginInlineStart: '-23px',
    marginBlockStart: '-23px',
    borderRadius: '23px',
    touchAction: 'none',
    cursor: 'grab',
  },
  knobFace: {
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 1px 5px rgba(30,15,5,.45)',
  },
  control: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    paddingInline: '20px',
    paddingBlockStart: '14px',
  },
  gauge: {position: 'relative', flexGrow: 1, height: '44px', touchAction: 'none', cursor: 'ew-resize'},
  track: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: '14px',
    height: '16px',
    borderRadius: '8px',
    backgroundImage: 'linear-gradient(90deg, rgb(38 112 150), rgb(66 155 160) 32%, rgb(235 178 84) 50%, rgb(232 104 48) 73%, rgb(196 44 40))',
  },
  pointer: {
    position: 'absolute',
    insetBlockStart: '7px',
    width: '30px',
    height: '30px',
    marginInlineStart: '-15px',
    borderRadius: '15px',
    borderWidth: '4px',
    borderStyle: 'solid',
    borderColor: '#FFFFFF',
    boxSizing: 'border-box',
    boxShadow: '0 1px 5px rgba(30,15,5,.45)',
  },
  parts: {margin: 0, padding: 0, paddingInline: '20px', paddingBlockStart: '20px', paddingBlockEnd: '20px'},
  part: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '54px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: '16px',
  },
  partOn: {fontWeight: 700},
  partHeat: {width: '40px', textAlign: 'end', fontWeight: 700},
  cost: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: '12px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
  },
});

// ============= PAGE =============

export default function MobileThermostatSchedule() {
  const [week, setWeek] = useState(WEEK);
  const [dayIndex, setDayIndex] = useState(TODAY);
  const [picked, setPicked] = useState(2);
  const [isOn, setIsOn] = useState(true);
  const [undo, setUndo] = useState<{text: string; week: Day[]}>();
  const gauge = useRef<HTMLDivElement>(null);

  const day = week[dayIndex];
  const part = day[picked];
  const minutes = isOn ? heatingMinutes(day) : 0;
  const nowHeat = week[TODAY][partAt(week[TODAY], NOW)].heat;
  const isWeekend = dayIndex === 0 || dayIndex === 6;
  const group = isWeekend ? [0, 6] : [1, 2, 3, 4, 5];
  const isSame = group.every(index => JSON.stringify(week[index]) === JSON.stringify(day));

  const setDay = (next: Day) => {
    setUndo(undefined);
    setWeek(list => list.map((each, index) => (index === dayIndex ? next : each)));
  };
  const setHeat = (heat: number) => {
    const safe = Math.min(WARMEST, Math.max(COOLEST, heat));
    setDay(day.map((each, index) => (index === picked ? {...each, heat: safe} : each)));
  };
  const move = (index: number, time: number) => {
    // A knob stays between its neighbors and leaves each part some time.
    const before = day[(index + day.length - 1) % day.length].start;
    const after = day[(index + 1) % day.length].start;
    const room = wrap(after - before);
    const offset = wrap(time - before);
    if (offset < LEAST || offset > room - LEAST) return;
    setDay(day.map((each, i) => (i === index ? {...each, start: time} : each)));
  };
  const slide = (event: PointerEvent) => {
    const rect = gauge.current?.getBoundingClientRect();
    if (rect) setHeat(Math.round(COOLEST + ((event.clientX - rect.left) / rect.width) * (WARMEST - COOLEST)));
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow)}>
            <Heading level={1} xstyle={shell.brand}>
              {INSIDE}° at home
            </Heading>
            <span {...stylex.props(shell.note, s.inside)}>
              {isOn ? \`\${INSIDE > nowHeat ? 'Easing down' : 'Warming up'} to \${nowHeat}°, \${OUTSIDE}° outside\` : \`Heating is off, \${OUTSIDE}° outside\`}
            </span>
          </div>
          <span style={{paddingInlineEnd: 10}}>
            <Switch label="Heating" isLabelHidden value={isOn} onChange={setIsOn} />
          </span>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <div role="radiogroup" aria-label="Day" {...stylex.props(s.week)}>
            {DAY_NAMES.map((name, index) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={index === dayIndex}
                aria-label={name}
                onClick={() => setDayIndex(index)}
                {...stylex.props(shell.tap, s.day, index === dayIndex && s.dayOn)}>
                <MiniRing day={week[index]} isOn={isOn} />
                {name.slice(0, 3)}
              </button>
            ))}
          </div>

          <Ring day={day} picked={picked} isToday={dayIndex === TODAY} isOn={isOn} onPick={setPicked} onMove={move} />

          <div {...stylex.props(s.control)}>
            <button type="button" aria-label="Cooler" disabled={part.heat === COOLEST} onClick={() => setHeat(part.heat - 1)} {...stylex.props(shell.tap, shell.step)}>
              <Icon icon={MinusIcon} size="sm" />
            </button>
            <div
              ref={gauge}
              role="slider"
              tabIndex={0}
              aria-label={\`\${PARTS[picked].name} temperature\`}
              aria-valuemin={COOLEST}
              aria-valuemax={WARMEST}
              aria-valuenow={part.heat}
              aria-valuetext={\`\${part.heat} degrees\`}
              onKeyDown={event => {
                const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
                if (by == null) return;
                event.preventDefault();
                setHeat(part.heat + by);
              }}
              onPointerDown={event => {
                event.currentTarget.setPointerCapture(event.pointerId);
                slide(event);
              }}
              onPointerMove={event => {
                if (event.currentTarget.hasPointerCapture(event.pointerId)) slide(event);
              }}
              {...stylex.props(shell.tap, s.gauge)}>
              <span {...stylex.props(s.track)} />
              <span
                {...stylex.props(s.pointer)}
                style={{
                  insetInlineStart: \`\${((part.heat - COOLEST) / (WARMEST - COOLEST)) * 100}%\`,
                  backgroundColor: heatColor(part.heat),
                }}
              />
            </div>
            <button type="button" aria-label="Warmer" disabled={part.heat === WARMEST} onClick={() => setHeat(part.heat + 1)} {...stylex.props(shell.tap, shell.step)}>
              <Icon icon={PlusIcon} size="sm" />
            </button>
          </div>

          <div {...stylex.props(s.cost)}>
            <span {...stylex.props(shell.body)}>
              {isOn ? \`Heats for \${Math.floor(minutes / 60)} hr \${minutes % 60} min\` : 'The schedule waits until you turn it on'}
            </span>
            {isOn && <span {...stylex.props(shell.strong, shell.num)}>\${((minutes / 60) * 0.42).toFixed(2)} a day</span>}
          </div>

          <ul {...stylex.props(s.parts)}>
            {PARTS.map((each, index) => (
              <li key={each.name} style={{listStyle: 'none'}}>
                <button type="button" onClick={() => setPicked(index)} {...stylex.props(shell.tap, s.part, index === picked && s.partOn)}>
                  <Icon icon={each.icon} size="md" color="inherit" />
                  <span {...stylex.props(shell.grow)}>{each.name}</span>
                  <span {...stylex.props(shell.num)}>{clock(day[index].start)}</span>
                  <span {...stylex.props(s.partHeat, shell.num)}>{day[index].heat}°</span>
                </button>
              </li>
            ))}
          </ul>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {undo ? (
            <>
              <span role="status" {...stylex.props(shell.body, shell.grow)}>
                {undo.text}
              </span>
              <Button
                label="Undo"
                variant="secondary"
                xstyle={shell.cta}
                onClick={() => {
                  setWeek(undo.week);
                  setUndo(undefined);
                }}
              />
            </>
          ) : (
            <Button
              label={
                isSame
                  ? \`\${isWeekend ? 'Weekends match' : 'Weekdays match'}\`
                  : \`Use \${DAY_NAMES[dayIndex]} for \${isWeekend ? 'the weekend' : 'every weekday'}\`
              }
              variant="primary"
              width="100%"
              isDisabled={isSame}
              xstyle={shell.cta}
              onClick={() => {
                const before = week;
                setWeek(week.map((each, index) => (group.includes(index) ? day : each)));
                setUndo({text: \`\${isWeekend ? 'Both weekend days' : 'All five weekdays'} now match\`, week: before});
              }}
            />
          )}
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};