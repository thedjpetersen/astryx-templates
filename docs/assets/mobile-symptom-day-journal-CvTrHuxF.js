var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Selo: a pain diary you scrub. Drag through the day and the body shows where it
 * hurt, and how much, at that minute.
 *
 * Frame: day header | the body at the chosen time | the day as hills, one per
 * symptom, with a playhead | the symptom under the playhead | what was around |
 * dock.
 *
 * One color per place, everywhere: the glow, the hill, the label and the dots.
 * Height is how bad it was. Everything is worked out from the list of entries.
 * Tapping the body logs a symptom there, at the time you are looking at.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, five hues for five places, each with a light
 * and a dark value.
 *
 * Fixture policy: three fixed days in June. No clock is read.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronLeftIcon, ChevronRightIcon, Trash2Icon} from 'lucide-react';

// ============= DATA =============

type PlaceId = 'head' | 'chest' | 'gut' | 'joints' | 'skin';
type Entry = {
  id: string;
  place: PlaceId;
  start: number;
  minutes: number;
  severity: number;
  around: string[];
  note: string;
};
type Day = {name: string; entries: Entry[]};

const PLACES: {id: PlaceId; name: string; full: string; x: number; y: number; labelX: number; labelY: number}[] = [
  {id: 'head', name: 'Head', full: 'Headache', x: 195, y: 42, labelX: 262, labelY: 40},
  {id: 'chest', name: 'Chest', full: 'Tight chest', x: 195, y: 108, labelX: 128, labelY: 100},
  {id: 'gut', name: 'Gut', full: 'Stomach cramps', x: 195, y: 160, labelX: 122, labelY: 172},
  {id: 'joints', name: 'Knees', full: 'Sore knees', x: 195, y: 258, labelX: 142, labelY: 262},
  {id: 'skin', name: 'Skin', full: 'Itchy skin', x: 256, y: 158, labelX: 288, labelY: 176},
];

const AROUND = ['Coffee', 'Stress', 'Poor sleep', 'Screens'];

const at = (hour: number, minute = 0) => hour * 60 + minute;

const DAYS: Day[] = [
  {
    name: 'Monday, June 15',
    entries: [
      {id: 'm1', place: 'head', start: at(10, 15), minutes: 60, severity: 3, around: ['Screens'], note: 'Behind the eyes.'},
      {id: 'm2', place: 'gut', start: at(13, 20), minutes: 45, severity: 4, around: ['Coffee'], note: 'After lunch.'},
      {id: 'm3', place: 'head', start: at(19), minutes: 90, severity: 5, around: ['Stress'], note: 'Went to bed early.'},
    ],
  },
  {
    name: 'Tuesday, June 16',
    entries: [
      {id: 't1', place: 'head', start: at(6, 40), minutes: 50, severity: 3, around: ['Poor sleep'], note: 'Woke up with it.'},
      {id: 't2', place: 'gut', start: at(8, 25), minutes: 55, severity: 5, around: ['Coffee'], note: 'Twenty minutes after coffee.'},
      {id: 't3', place: 'head', start: at(9, 30), minutes: 125, severity: 6, around: ['Coffee', 'Screens'], note: 'Left side, moved behind the eye by ten.'},
      {id: 't4', place: 'joints', start: at(12, 10), minutes: 50, severity: 2, around: [], note: 'On the stairs.'},
      {id: 't5', place: 'gut', start: at(14, 5), minutes: 90, severity: 7, around: ['Coffee', 'Stress'], note: 'Had to leave the review.'},
      {id: 't6', place: 'skin', start: at(14, 35), minutes: 50, severity: 2, around: [], note: 'Inside of the arm.'},
      {id: 't7', place: 'chest', start: at(17), minutes: 40, severity: 4, around: ['Stress'], note: 'Eased off on the walk home.'},
      {id: 't8', place: 'head', start: at(20, 15), minutes: 100, severity: 5, around: ['Stress', 'Poor sleep'], note: 'Lights off helped.'},
    ],
  },
  {name: 'Wednesday, June 17', entries: []},
];

const FIRST = at(6);
const LAST = at(23);
const WORDS = ['', 'Barely there', 'Mild', 'Mild', 'Nagging', 'Hard to ignore', 'Hard to ignore', 'Bad', 'Very bad', 'Awful', 'The worst'];

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minutes % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function placeOf(id: PlaceId) {
  return PLACES.find(place => place.id === id) ?? PLACES[0];
}

function activeAt(entries: Entry[], time: number): Entry[] {
  return entries
    .filter(entry => time >= entry.start && time <= entry.start + entry.minutes)
    .sort((a, b) => b.severity - a.severity);
}

// ============= BODY =============

function Body({active, openId, onPlace}: {active: Entry[]; openId?: string; onPlace: (place: PlaceId) => void}) {
  return (
    <div {...stylex.props(s.stage)}>
      <svg viewBox="0 0 390 336" aria-hidden="true" {...stylex.props(s.fill)}>
        <defs>
          {PLACES.map(place => (
            <radialGradient key={place.id} id={\`sj-\${place.id}\`}>
              <stop offset="0" stopColor={\`var(--\${place.id})\`} stopOpacity="1" />
              <stop offset="0.45" stopColor={\`var(--\${place.id})\`} stopOpacity="0.72" />
              <stop offset="1" stopColor={\`var(--\${place.id})\`} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <ellipse cx="195" cy="326" rx="74" ry="7" fill="var(--floor)" />
        <g fill="none" stroke="var(--figure)" strokeLinecap="round" strokeLinejoin="round">
          <path d="M160 93Q146 118 142 148M230 93Q244 118 248 148" strokeWidth="20" />
          <path d="M142 146Q137 170 129 194M248 146Q253 170 261 194" strokeWidth="17" />
          <path d="M128 196L126 204M262 196L264 204" strokeWidth="16" />
          <path d="M179 200Q175 226 177 254M211 200Q215 226 213 254" strokeWidth="27" />
          <path d="M177 252Q174 282 179 314M213 252Q216 282 211 314" strokeWidth="23" />
          <path d="M178 320L168 323M212 320L222 323" strokeWidth="11" />
        </g>
        <path
          d="M184 58H206V70Q207 78 224 81Q243 84 242 100Q238 126 229 146Q225 164 227 182Q230 200 225 208Q210 214 195 206Q180 214 165 208Q160 200 163 182Q165 164 161 146Q152 126 148 100Q147 84 166 81Q183 78 184 70Z"
          fill="var(--figure)"
        />
        <ellipse cx="195" cy="40" rx="21.500" ry="27" fill="var(--figure)" />
        <path
          d="M184 65Q195 74 206 65M168 142Q178 149 190 147M222 142Q212 149 200 147"
          fill="none"
          stroke="var(--crease)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {active.map(entry => {
          const place = placeOf(entry.place);
          const size = 20 + entry.severity * 5;
          const spots = entry.place === 'joints' ? [177, 213] : [place.x];
          return (
            <g key={entry.id} {...stylex.props(s.glow)}>
              {spots.map(x => (
                <circle key={x} cx={x} cy={place.y} r={size} fill={\`url(#sj-\${place.id})\`} />
              ))}
              <circle cx={spots[0]} cy={place.y} r="4.500" fill="#FFF" />
              <path
                d={\`M\${spots[0]} \${place.y}L\${place.labelX} \${place.labelY}\`}
                stroke="var(--color-text-primary)"
                strokeWidth="1.500"
              />
            </g>
          );
        })}
      </svg>
      {PLACES.map(place => (
        <button
          key={place.id}
          type="button"
          aria-label={active.some(entry => entry.place === place.id) ? \`Show \${place.full}\` : \`Log \${place.full}\`}
          onClick={() => onPlace(place.id)}
          {...stylex.props(shell.tap, s.spot)}
          style={{insetInlineStart: \`\${(place.x / 390) * 100}%\`, insetBlockStart: \`\${(place.y / 336) * 100}%\`}}
        />
      ))}
      {active.map(entry => {
        const place = placeOf(entry.place);
        const isLeft = place.labelX < 195;
        return (
          <span
            key={entry.id}
            {...stylex.props(s.callout, isLeft && s.calloutLeft, entry.id === openId && s.calloutOpen)}
            style={{
              insetInlineStart: isLeft ? undefined : \`\${((place.labelX + 5) / 390) * 100}%\`,
              insetInlineEnd: isLeft ? \`\${((390 - place.labelX + 5) / 390) * 100}%\` : undefined,
              insetBlockStart: \`\${(place.labelY / 336) * 100}%\`,
            }}>
            {place.name} <b {...stylex.props(s.score)}>{entry.severity}</b>
          </span>
        );
      })}
    </div>
  );
}

// ============= DAY =============

const CHART = {width: 350, base: 104, unit: 9.6};

function timeX(time: number): number {
  return ((time - FIRST) / (LAST - FIRST)) * CHART.width;
}

function hill(entry: Entry): string {
  const y = CHART.base - entry.severity * CHART.unit;
  const a = timeX(entry.start - 8);
  const b = timeX(entry.start + entry.minutes * 0.42);
  const c = timeX(entry.start + entry.minutes * 0.6);
  const d = timeX(entry.start + entry.minutes + 12);
  const up = (a + b) / 2;
  const down = (c + d) / 2;
  return \`M\${a} \${CHART.base}C\${up} \${CHART.base} \${up} \${y} \${b} \${y}L\${c} \${y}C\${down} \${y} \${down} \${CHART.base} \${d} \${CHART.base}Z\`;
}

function DayHills({entries, time, setTime}: {entries: Entry[]; time: number; setTime: (time: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const share = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    setTime(Math.round((FIRST + share * (LAST - FIRST)) / 5) * 5);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = {ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60}[event.key];
    if (by == null) return;
    event.preventDefault();
    setTime(Math.min(LAST, Math.max(FIRST, time + by)));
  };
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Time of day"
      aria-valuemin={FIRST}
      aria-valuemax={LAST}
      aria-valuenow={time}
      aria-valuetext={clock(time)}
      onKeyDown={onKeyDown}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
      }}
      {...stylex.props(shell.tap, s.chart)}>
      <svg viewBox="0 0 350 128" aria-hidden="true" {...stylex.props(s.chartArt)}>
        {[...entries]
          .sort((a, b) => b.severity - a.severity)
          .map(entry => (
            <path
              key={entry.id}
              d={hill(entry)}
              fill={\`var(--\${entry.place})\`}
              stroke="var(--canvas)"
              strokeWidth="2"
              opacity={time >= entry.start && time <= entry.start + entry.minutes ? 1 : 0.62}
            />
          ))}
        <path d={\`M0 \${CHART.base}H350\`} stroke="var(--color-border-emphasized)" strokeWidth="1.500" />
        <path d={\`M\${timeX(time)} 2V\${CHART.base}\`} stroke="var(--color-text-primary)" strokeWidth="2.500" />
        <circle cx={timeX(time)} cy={CHART.base} r="10" fill="var(--canvas)" stroke="var(--color-text-primary)" strokeWidth="3.500" />
      </svg>
      <div aria-hidden="true" {...stylex.props(s.hours)}>
        {['6 AM', '10 AM', '2 PM', '6 PM', '11 PM'].map((label, index) => (
          <span
            key={label}
            {...stylex.props(s.hour, index === 0 && s.hourFirst, index === 4 && s.hourLast)}
            style={{insetInlineStart: \`\${([0, 4, 8, 12, 17][index] / 17) * 100}%\`}}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ten bars you slide across. Same shape as the hill it is changing. */
function Severity({entry, onChange}: {entry: Entry; onChange: (severity: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (rect) onChange(Math.min(10, Math.max(1, Math.ceil(((event.clientX - rect.left) / rect.width) * 10))));
  };
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="How bad"
      aria-valuemin={1}
      aria-valuemax={10}
      aria-valuenow={entry.severity}
      aria-valuetext={\`\${entry.severity}, \${WORDS[entry.severity]}\`}
      onKeyDown={event => {
        const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
        if (by == null) return;
        event.preventDefault();
        onChange(Math.min(10, Math.max(1, entry.severity + by)));
      }}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
      }}
      {...stylex.props(shell.tap, s.bars)}>
      {Array.from({length: 10}, (_, index) => (
        <span
          key={index}
          {...stylex.props(s.bar)}
          style={{
            height: 14 + index * 3.4,
            backgroundColor: index < entry.severity ? \`var(--\${entry.place})\` : undefined,
          }}
        />
      ))}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #121018)',
  '--color-background-body': 'light-dark(#ECE9F2, #08070B)',
  '--color-background-muted': 'light-dark(rgba(50,30,90,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(50,30,90,.07), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#4B2E83, #C6B0F5)',
  '--color-text-accent': 'light-dark(#4B2E83, #C6B0F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D0F3B)',
  '--color-accent-muted': 'light-dark(#E9E2F6, #322650)',
  '--stage': 'light-dark(#F1EDF8, #1C1828)',
  '--figure': 'light-dark(#CFC4E2, #463C60)',
  '--crease': 'light-dark(#B1A2CC, #5E5280)',
  '--floor': 'light-dark(#E1D9EF, #13101C)',
  '--head': 'light-dark(#7B4DE0, #A98BFF)',
  '--chest': 'light-dark(#D6336C, #FF7FA8)',
  '--gut': 'light-dark(#E8590C, #FF9150)',
  '--joints': 'light-dark(#1C7ED6, #69B4FA)',
  '--skin': 'light-dark(#17926B, #4FD3A5)',
  '--toast': 'light-dark(#2A1D45, #EDE6FB)',
  '--toast-ink': 'light-dark(#FFFFFF, #1D0F3B)',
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
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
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
  iconTap: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    opacity: {default: 1, ':disabled': 0.3},
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  undo: {
    position: 'absolute',
    zIndex: 5,
    insetInline: '16px',
    insetBlockEnd: 'calc(100% + 12px)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    fontSize: '15px',
    lineHeight: '20px',
    color: 'var(--toast-ink)',
    backgroundColor: 'var(--toast)',
    boxShadow: 'var(--shadow-high)',
  },
  undoTap: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
});

const s = stylex.create({
  dayName: {textAlign: 'center'},
  dayHeader: {paddingInlineStart: '10px'},
  stageWrap: {position: 'relative', backgroundColor: 'var(--stage)'},
  now: {
    position: 'absolute',
    zIndex: 1,
    insetInlineStart: '20px',
    insetBlockStart: '14px',
    margin: 0,
    fontSize: '26px',
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  stage: {position: 'relative', aspectRatio: '390 / 336', overflow: 'hidden'},
  fill: {display: 'block', width: '100%', height: '100%'},
  glow: {pointerEvents: 'none'},
  spot: {
    position: 'absolute',
    width: '56px',
    height: '50px',
    marginInlineStart: '-28px',
    marginBlockStart: '-25px',
    borderRadius: '25px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  callout: {
    position: 'absolute',
    transform: 'translateY(-50%)',
    display: 'flex',
    alignItems: 'baseline',
    gap: '7px',
    fontSize: '16px',
    lineHeight: '24px',
    fontWeight: 600,
    pointerEvents: 'none',
  },
  calloutLeft: {flexDirection: 'row'},
  calloutOpen: {fontWeight: 700},
  score: {fontSize: '24px', fontVariantNumeric: 'tabular-nums'},
  chart: {
    marginInline: '20px',
    marginBlockStart: '14px',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
    userSelect: 'none',
    borderRadius: '8px',
  },
  chartArt: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  hours: {position: 'relative', height: '18px', marginBlockStart: '-10px'},
  hour: {
    position: 'absolute',
    transform: 'translateX(-50%)',
    fontSize: '13px',
    lineHeight: '18px',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
  },
  hourFirst: {transform: 'none'},
  hourLast: {transform: 'translateX(-100%)'},
  detail: {paddingInline: '20px', paddingBlockStart: '20px', paddingBlockEnd: '8px'},
  detailTop: {display: 'flex', alignItems: 'flex-start', gap: '8px'},
  bin: {marginBlockStart: '-6px', marginInlineEnd: '-10px'},
  barsRow: {display: 'flex', alignItems: 'flex-end', gap: '16px', marginBlockStart: '12px'},
  bars: {
    display: 'flex',
    flexGrow: 1,
    alignItems: 'flex-end',
    gap: '5px',
    height: '48px',
    borderRadius: '8px',
    touchAction: 'pan-y',
    cursor: 'ew-resize',
  },
  bar: {flexGrow: 1, flexBasis: 0, borderRadius: '5px', backgroundColor: 'var(--color-background-muted)'},
  word: {width: '112px', textAlign: 'end', fontSize: '16px', lineHeight: '20px', fontWeight: 600},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px', marginBlockStart: '16px'},
  chip: {
    height: '44px',
    paddingInline: '12px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 500,
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
  chipOn: {fontWeight: 600, color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)'},
  quiet: {paddingBlockStart: '8px', paddingBlockEnd: '12px'},
  around: {paddingInline: '20px', paddingBlockStart: '26px', paddingBlockEnd: '24px'},
  aroundRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  aroundTitle: {marginBlockEnd: '8px'},
  dotTap: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '22px'},
  dot: {
    display: 'grid',
    placeItems: 'center',
    borderRadius: '50%',
    fontSize: '15px',
    fontWeight: 700,
    color: 'var(--canvas)',
  },
  places: {display: 'flex', flexDirection: 'column'},
  place: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    minHeight: '56px',
    marginInline: '-10px',
    paddingInline: '10px',
    borderRadius: '14px',
    fontSize: '17px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  swatch: {width: '22px', height: '22px', borderRadius: '11px'},
});

// ============= PAGE =============

type Undo = {text: string; days: Day[]};

export default function MobileSymptomDayJournal() {
  const [days, setDays] = useState(DAYS);
  const [dayIndex, setDayIndex] = useState(1);
  const [time, setTimeOnly] = useState(at(14, 45));
  const [pickedId, setPickedId] = useState<string>();
  const [isLogging, setIsLogging] = useState(false);
  const [undo, setUndo] = useState<Undo>();
  const [made, setMade] = useState(0);

  const day = days[dayIndex];
  const active = activeAt(day.entries, time);
  const open = active.find(entry => entry.id === pickedId) ?? active[0];
  const worst = day.entries.reduce((most, entry) => Math.max(most, entry.severity), 0);

  const setEntries = (entries: Entry[]) =>
    setDays(list => list.map((each, index) => (index === dayIndex ? {...each, entries} : each)));
  const patch = (id: string, change: Partial<Entry>) => {
    setUndo(undefined);
    setEntries(day.entries.map(entry => (entry.id === id ? {...entry, ...change} : entry)));
  };
  const setTime = (next: number) => {
    setTimeOnly(next);
    setPickedId(undefined);
    setUndo(undefined);
  };
  const goDay = (index: number) => {
    setDayIndex(index);
    setPickedId(undefined);
    setUndo(undefined);
  };
  const log = (place: PlaceId) => {
    const entry: Entry = {id: \`new\${made}\`, place, start: time, minutes: 30, severity: 4, around: [], note: ''};
    setMade(made + 1);
    setUndo({text: \`\${placeOf(place).full} logged at \${clock(time)}\`, days});
    setEntries([...day.entries, entry]);
    setPickedId(entry.id);
    setIsLogging(false);
  };
  const onPlace = (place: PlaceId) => {
    const here = active.find(entry => entry.place === place);
    if (here) setPickedId(here.id);
    else log(place);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.dayHeader)}>
          <button
            type="button"
            aria-label="Day before"
            disabled={dayIndex === 0}
            onClick={() => goDay(dayIndex - 1)}
            {...stylex.props(shell.tap, shell.iconTap)}>
            <Icon icon={ChevronLeftIcon} size="md" />
          </button>
          <Heading level={1} xstyle={[shell.brand, shell.grow, s.dayName]}>
            {day.name}
          </Heading>
          <button
            type="button"
            aria-label="Day after"
            disabled={dayIndex === days.length - 1}
            onClick={() => goDay(dayIndex + 1)}
            {...stylex.props(shell.tap, shell.iconTap)}>
            <Icon icon={ChevronRightIcon} size="md" />
          </button>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.stageWrap)}>
            <p aria-live="polite" {...stylex.props(s.now)}>
              {clock(time)}
            </p>
            <Body active={active} openId={open?.id} onPlace={onPlace} />
          </div>
          <DayHills entries={day.entries} time={time} setTime={setTime} />

          {open ? (
            <section {...stylex.props(s.detail)}>
              <div {...stylex.props(s.detailTop)}>
                <div {...stylex.props(shell.grow)}>
                  <Heading level={2} xstyle={shell.section}>
                    {placeOf(open.place).full}
                  </Heading>
                  <p {...stylex.props(shell.note)}>
                    {clock(open.start)} to {clock(open.start + open.minutes)}
                    {open.severity === worst && worst > 4 ? ', the worst today' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={\`Remove \${placeOf(open.place).full}\`}
                  onClick={() => {
                    setUndo({text: \`\${placeOf(open.place).full} removed\`, days});
                    setEntries(day.entries.filter(entry => entry.id !== open.id));
                  }}
                  {...stylex.props(shell.tap, shell.iconTap, s.bin)}>
                  <Icon icon={Trash2Icon} size="sm" color="secondary" />
                </button>
              </div>
              {open.note !== '' && <p {...stylex.props(shell.body)}>{open.note}</p>}
              <div {...stylex.props(s.barsRow)}>
                <Severity entry={open} onChange={severity => patch(open.id, {severity})} />
                <span {...stylex.props(s.word)}>{WORDS[open.severity]}</span>
              </div>
              <div {...stylex.props(s.chips)}>
                {AROUND.map(thing => {
                  const isOn = open.around.includes(thing);
                  return (
                    <button
                      key={thing}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() =>
                        patch(open.id, {
                          around: isOn ? open.around.filter(each => each !== thing) : [...open.around, thing],
                        })
                      }
                      {...stylex.props(shell.tap, s.chip, isOn && s.chipOn)}>
                      {thing}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section {...stylex.props(s.detail, s.quiet)}>
              <Heading level={2} xstyle={shell.section}>
                {day.entries.length === 0 ? 'Nothing logged today' : 'Nothing hurt right then'}
              </Heading>
              <p {...stylex.props(shell.body)}>
                {day.entries.length === 0
                  ? 'If something starts, tap where it hurts on the body.'
                  : 'Slide to a hill to see what it was, or tap the body to add something.'}
              </p>
            </section>
          )}

          {day.entries.length > 0 && (
            <section {...stylex.props(s.around)}>
              <Heading level={2} xstyle={[shell.section, s.aroundTitle]}>
                What was around
              </Heading>
              {AROUND.map(thing => {
                const seen = day.entries.filter(entry => entry.around.includes(thing));
                return seen.length === 0 ? null : (
                  <div key={thing} {...stylex.props(s.aroundRow)}>
                    <span {...stylex.props(shell.body, shell.grow)}>{thing}</span>
                    {seen.map(entry => (
                      <button
                        key={entry.id}
                        type="button"
                        aria-label={\`\${placeOf(entry.place).full}, \${entry.severity}, at \${clock(entry.start)}\`}
                        onClick={() => {
                          setTimeOnly(Math.min(LAST, entry.start + Math.round(entry.minutes / 10) * 5));
                          setPickedId(entry.id);
                        }}
                        {...stylex.props(shell.tap, s.dotTap)}>
                        <span
                          {...stylex.props(s.dot)}
                          style={{
                            width: 24 + entry.severity * 2,
                            height: 24 + entry.severity * 2,
                            backgroundColor: \`var(--\${entry.place})\`,
                          }}>
                          {entry.severity}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })}
            </section>
          )}
        </main>

        <footer {...stylex.props(shell.dock)}>
          {undo && (
            <div role="status" {...stylex.props(shell.undo)}>
              <span {...stylex.props(shell.grow)}>{undo.text}</span>
              <button
                type="button"
                onClick={() => {
                  setDays(undo.days);
                  setUndo(undefined);
                }}
                {...stylex.props(shell.tap, shell.undoTap)}>
                Undo
              </button>
            </div>
          )}
          <Button
            label={\`Log something at \${clock(time)}\`}
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setUndo(undefined);
              setIsLogging(true);
            }}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogging}
        onOpenChange={setIsLogging}
        label="Log a symptom"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            What hurt at {clock(time)}?
          </Heading>
          <div {...stylex.props(s.places)}>
            {PLACES.map(place => (
              <button key={place.id} type="button" onClick={() => log(place.id)} {...stylex.props(shell.tap, s.place)}>
                <span {...stylex.props(s.swatch)} style={{backgroundColor: \`var(--\${place.id})\`}} />
                {place.full}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};