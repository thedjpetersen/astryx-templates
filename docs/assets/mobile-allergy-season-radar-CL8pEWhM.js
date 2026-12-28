var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Aira, Allergy Season Radar: which way the pollen is coming from, hour by hour,
 * and when it is safe to go out.
 *
 * Frame: header (place) | the answer as a sentence | a radar of the six miles
 * around you, with the wind blowing across real fields | an hour strip you drag |
 * the four allergens with a switch each | the last seven days | dock to log.
 *
 * There is one model. Each field gives off pollen by the hour, the wind decides
 * how much of it reaches you, and only what you react to counts. Dragging the
 * hour turns the wind; switching an allergen off rewrites the day.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus four level colors. The level is always written out.
 *
 * Fixture policy: fixed at 4 PM on Saturday, July 4. No clock is read.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {MapPinIcon} from 'lucide-react';

// ============= MODEL =============

type Allergen = 'grass' | 'linden' | 'nettle' | 'mold';
type Level = 'low' | 'medium' | 'high' | 'severe';

interface Field {
  name: string;
  allergen: Allergen;
  /** Compass bearing from you, in degrees, and distance in miles. */
  bearing: number;
  miles: number;
  strength: number;
  /** Outline around its own center, in radar units. */
  shape: string;
}

const FIELDS: Field[] = [
  {
    name: 'Hay meadow',
    allergen: 'grass',
    bearing: 262,
    miles: 3.9,
    strength: 78,
    shape: 'M-30 -22L18 -28Q30 -26 28 -12L24 20Q22 30 8 28L-20 26Q-32 24 -32 10Z',
  },
  {
    name: 'River fields',
    allergen: 'grass',
    bearing: 214,
    miles: 4.3,
    strength: 48,
    shape: 'M-26 -8Q-10 -24 14 -18L28 -6Q30 10 14 16L-16 20Q-30 14 -26 -8Z',
  },
  {
    name: 'Linden park',
    allergen: 'linden',
    bearing: 338,
    miles: 3.5,
    strength: 52,
    shape: 'M-20 -14Q-4 -26 16 -18Q28 -4 18 12Q2 24 -16 16Q-28 2 -20 -14Z',
  },
  {
    name: 'Creek bank',
    allergen: 'nettle',
    bearing: 74,
    miles: 3.7,
    strength: 34,
    shape: 'M-12 -30Q4 -34 10 -14L14 16Q10 32 -4 28Q-14 18 -10 0Z',
  },
  {
    name: 'Oak woods',
    allergen: 'mold',
    bearing: 140,
    miles: 4.1,
    strength: 50,
    shape: 'M-24 -16Q-8 -30 12 -20Q32 -12 26 8Q14 28 -10 22Q-32 14 -24 -16Z',
  },
];

const ALLERGENS: {id: Allergen; name: string; peaks: string}[] = [
  {id: 'grass', name: 'Grass', peaks: 'Hay meadow and river fields'},
  {id: 'linden', name: 'Linden', peaks: 'Linden park, evenings'},
  {id: 'nettle', name: 'Nettle', peaks: 'Creek bank, midday'},
  {id: 'mold', name: 'Mold', peaks: 'Oak woods, damp mornings'},
];

const FIRST = 6;
const LAST = 22;
const NOW = 16;
const HOURS = Array.from({length: LAST - FIRST + 1}, (_, i) => FIRST + i);

function bump(hour: number, peak: number, width: number): number {
  return Math.exp(-((hour - peak) ** 2) / (2 * width * width));
}

const RELEASE: Record<Allergen, (hour: number) => number> = {
  grass: hour => 0.04 + 0.42 * bump(hour, 10.5, 2) + 0.86 * bump(hour, 16.2, 1.8),
  linden: hour => 0.04 + 0.6 * bump(hour, 19.5, 2),
  nettle: hour => 0.05 + 0.8 * bump(hour, 13, 2.4),
  mold: hour => 0.05 + 0.75 * bump(hour, 6.5, 1.6) + 0.3 * bump(hour, 22, 1.5),
};

/** Where the wind comes from, as hour and bearing. It backs from southeast to north. */
const WIND: [number, number][] = [
  [6, 142],
  [9, 196],
  [12, 226],
  [16, 258],
  [18, 284],
  [22, 344],
];

function windFrom(hour: number): number {
  const i = Math.max(
    1,
    WIND.findIndex(([at]) => at >= hour),
  );
  const [h0, b0] = WIND[i - 1];
  const [h1, b1] = WIND[i];
  return b0 + ((b1 - b0) * (hour - h0)) / (h1 - h0);
}

function windSpeed(hour: number): number {
  return Math.round(4 + 7 * bump(hour, 15.5, 3.4));
}

const COMPASS = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
];
function compass(bearing: number): string {
  return COMPASS[Math.round(bearing / 45) % 8];
}

function reaching(field: Field, hour: number): number {
  const off = Math.abs(((field.bearing - windFrom(hour) + 540) % 360) - 180);
  const lined = 0.12 + 0.88 * Math.max(0, Math.cos((Math.min(off, 90) * Math.PI) / 180)) ** 3;
  return field.strength * RELEASE[field.allergen](hour) * lined;
}

function countOf(allergen: Allergen, hour: number): number {
  return Math.round(
    FIELDS.filter(field => field.allergen === allergen).reduce(
      (sum, field) => sum + reaching(field, hour),
      0,
    ),
  );
}

function levelOf(value: number): Level {
  if (value < 25) return 'low';
  if (value < 48) return 'medium';
  return value < 75 ? 'high' : 'severe';
}

const LEVEL_WORDS: Record<Level, string> = {
  low: 'Low',
  medium: 'Moderate',
  high: 'High',
  severe: 'Very high',
};

function clock(hour: number): string {
  return \`\${hour % 12 === 0 ? 12 : hour % 12} \${hour < 12 ? 'AM' : 'PM'}\`;
}

// ============= DIARY =============

type Feeling = 'fine' | 'mild' | 'bad';
const FEELINGS: {id: Feeling; name: string}[] = [
  {id: 'fine', name: 'Fine'},
  {id: 'mild', name: 'So-so'},
  {id: 'bad', name: 'Bad'},
];
const SYMPTOMS = ['Sneezing', 'Itchy eyes', 'Runny nose', 'Tight chest', 'Tired'];

const PAST: {day: string; peak: number; feeling: Feeling}[] = [
  {day: 'Sun', peak: 38, feeling: 'fine'},
  {day: 'Mon', peak: 52, feeling: 'mild'},
  {day: 'Tue', peak: 81, feeling: 'bad'},
  {day: 'Wed', peak: 66, feeling: 'mild'},
  {day: 'Thu', peak: 22, feeling: 'fine'},
  {day: 'Fri', peak: 71, feeling: 'bad'},
];

// ============= RADAR =============

const MILE = 23;

function spot(field: Field): [number, number] {
  const angle = ((field.bearing - 90) * Math.PI) / 180;
  return [160 + Math.cos(angle) * field.miles * MILE, 160 + Math.sin(angle) * field.miles * MILE];
}

function Radar({hour, on, level}: {hour: number; on: Allergen[]; level: Level}) {
  const from = windFrom(hour);
  const speed = windSpeed(hour);
  return (
    <svg
      viewBox="0 0 320 320"
      role="img"
      aria-label={\`Wind from the \${compass(from)} at \${speed} miles an hour\`}
      {...stylex.props(s.radar)}>
      <defs>
        <clipPath id="aira-disc">
          <circle cx="160" cy="160" r="142" />
        </clipPath>
        <radialGradient id="aira-cone" gradientUnits="userSpaceOnUse" cx="160" cy="160" r="142">
          <stop offset="0" stopColor={\`var(--\${level})\`} stopOpacity="0.62" />
          <stop offset="1" stopColor={\`var(--\${level})\`} stopOpacity="0.06" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="160" r="142" fill="var(--land)" />
      <g clipPath="url(#aira-disc)">
        <path
          d="M214 0C206 44 250 66 238 112S262 168 232 204S236 268 178 296L170 330"
          fill="none"
          stroke="var(--water)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M0 118C70 128 96 150 160 160S262 196 330 184M126 -6C134 60 150 110 160 160S176 262 150 330"
          fill="none"
          stroke="var(--road)"
          strokeWidth="3"
        />
        {[2, 4].map(miles => (
          <circle
            key={miles}
            cx="160"
            cy="160"
            r={miles * MILE}
            fill="none"
            stroke="var(--ring)"
            strokeDasharray="2 5"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
        ))}
        <g {...stylex.props(s.turn)} style={{transform: \`rotate(\${from}deg)\`}}>
          <path d="M160 160L72.6 48A142 142 0 0 1 247.4 48Z" fill="url(#aira-cone)" />
          {[-78, -52, -26, 0, 26, 52, 78].map((x, i) => (
            <line
              key={x}
              x1={160 + x}
              x2={160 + x}
              y1="10"
              y2="310"
              stroke="var(--wind)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="26 74"
              {...stylex.props(s.streak)}
              style={{
                animationDuration: \`\${(26 / speed).toFixed(2)}s\`,
                animationDelay: \`\${-i * 0.63}s\`,
              }}
            />
          ))}
        </g>
      </g>
      {FIELDS.map(field => {
        const [x, y] = spot(field);
        const isOn = on.includes(field.allergen);
        const amount = reaching(field, hour);
        const strong = isOn ? Math.min(1, amount / 40) : 0;
        return (
          <g key={field.name} transform={\`translate(\${x} \${y})\`}>
            <path
              d={field.shape}
              fill={isOn ? \`var(--\${field.allergen})\` : 'var(--quiet)'}
              fillOpacity={isOn ? 0.28 + strong * 0.72 : 1}
              stroke="var(--canvas)"
              strokeWidth="2"
              style={{transition: 'fill-opacity 200ms, fill 200ms'}}
            />
            <text
              y="42"
              textAnchor="middle"
              fontSize="12"
              fontWeight={strong > 0.6 ? 700 : 500}
              fill="var(--color-text-primary)"
              stroke="var(--land)"
              strokeWidth="4"
              paintOrder="stroke">
              {field.name}
            </text>
          </g>
        );
      })}
      <circle cx="160" cy="160" r="17" fill={\`var(--\${level})\`} opacity="0.3" />
      <circle
        cx="160"
        cy="160"
        r="8.5"
        fill={\`var(--\${level})\`}
        stroke="var(--canvas)"
        strokeWidth="3"
      />
      <circle cx="160" cy="160" r="142" fill="none" stroke="var(--rim)" strokeWidth="1.5" />
      {['N', 'E', 'S', 'W'].map((name, i) => (
        <text
          key={name}
          x={160 + [0, 152, 0, -152][i]}
          y={160 + [-148, 4.5, 157, 4.5][i]}
          textAnchor="middle"
          fontSize="13"
          fontWeight="600"
          fill="var(--color-text-secondary)">
          {name}
        </text>
      ))}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #11140F)',
  '--color-background-body': 'light-dark(#EEF1EA, #090B08)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1E17)',
  '--color-accent': 'light-dark(#33590F, #BBDD80)',
  '--color-text-accent': 'light-dark(#33590F, #BBDD80)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16230A)',
  '--color-accent-muted': 'light-dark(#EAF1DF, #2A371B)',
  '--land': 'light-dark(#F1F4EA, #1C2118)',
  '--road': 'light-dark(#FFFFFF, #2C3227)',
  '--water': 'light-dark(#CFE3F1, #1E3444)',
  '--ring': 'light-dark(#C3CBB6, #434C3A)',
  '--rim': 'light-dark(#D5DBCA, #363E2F)',
  '--wind': 'light-dark(#5E6B52, #C9D3BE)',
  '--quiet': 'light-dark(#E0E4D9, #2A3025)',
  '--grass': 'light-dark(#5F9C1E, #83C73D)',
  '--linden': 'light-dark(#C48A00, #EDBE46)',
  '--nettle': 'light-dark(#1C8F86, #4FC9BE)',
  '--mold': 'light-dark(#8A63C9, #B697EE)',
  '--low': 'light-dark(#2F9E62, #55CB8B)',
  '--medium': 'light-dark(#D9A100, #F0C445)',
  '--high': 'light-dark(#E56A0C, #FF9247)',
  '--severe': 'light-dark(#CF2437, #FF6474)',
  '--high-text': 'light-dark(#A84600, #FFA466)',
  '--severe-text': 'light-dark(#B5162A, #FF8490)',
  '--medium-text': 'light-dark(#7A5900, #F0C445)',
  '--low-text': 'light-dark(#1C7042, #6FD9A0)',
} as CSSProperties;

const blow = stylex.keyframes({
  from: {strokeDashoffset: 100},
  to: {strokeDashoffset: 0},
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
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  segments: {height: '48px', borderRadius: '16px'},
  segment: {height: '44px', borderRadius: '14px'},
});

const s = stylex.create({
  place: {display: 'flex', alignItems: 'center', gap: '6px', fontSize: '15px', fontWeight: 600},
  radar: {
    display: 'block',
    width: 'min(100%, 322px)',
    marginInline: 'auto',
    marginBlockStart: '4px',
  },
  turn: {
    transformOrigin: '160px 160px',
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  streak: {
    opacity: 0.42,
    animationName: {default: blow, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  strip: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(17, 1fr)',
    alignItems: 'end',
    gap: '4px',
    height: '76px',
    marginBlockStart: '8px',
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    borderRadius: '10px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '4px',
  },
  hour: {
    borderRadius: '5px',
    opacity: 0.42,
    transitionProperty: 'height, opacity, background-color',
    transitionDuration: '200ms',
  },
  hourOn: {opacity: 1},
  ticks: {
    position: 'relative',
    height: '22px',
    marginBlockStart: '6px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  tick: (left: string) => ({
    position: 'absolute',
    left,
    transform: 'translateX(-50%)',
    whiteSpace: 'nowrap',
  }),
  tickOn: {fontWeight: 700, color: 'var(--color-text-primary)'},
  section: {marginBlockStart: '26px'},
  allergen: {
    display: 'grid',
    gridTemplateColumns: '14px 1fr auto auto',
    alignItems: 'center',
    gap: '12px',
    minHeight: '62px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  swatch: {width: '14px', height: '14px', borderRadius: '5px'},
  week: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: '6px',
    marginBlockStart: '12px',
    textAlign: 'center',
  },
  weekBar: {
    display: 'flex',
    alignItems: 'end',
    height: '72px',
    borderRadius: '10px',
    overflow: 'hidden',
    backgroundColor: 'var(--quiet)',
  },
  weekFill: {width: '100%', opacity: 0.75},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  chip: {
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontSize: '15px',
  },
});

// ============= PAGE =============

export default function MobileAllergySeasonRadar() {
  const [hour, setHour] = useState(NOW);
  const [on, setOn] = useState<Allergen[]>(['grass', 'linden', 'nettle', 'mold']);
  const [isLogging, setIsLogging] = useState(false);
  const [feeling, setFeeling] = useState<Feeling>('mild');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [today, setToday] = useState<{feeling: Feeling; symptoms: string[]} | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  const indexAt = (at: number) => on.reduce((sum, id) => sum + countOf(id, at), 0);
  const day = HOURS.map(indexAt);
  const now = indexAt(hour);
  const level = levelOf(now);
  const isBad = level === 'high' || level === 'severe';
  const after = HOURS.filter(at => at > hour);
  const change = after.find(at => {
    const next = levelOf(indexAt(at));
    return isBad ? next === 'low' || next === 'medium' : next === 'high' || next === 'severe';
  });
  const calm = HOURS.find(at => at >= NOW && indexAt(at) < 48);
  const title =
    on.length === 0
      ? 'Nothing here bothers you'
      : \`\${LEVEL_WORDS[level]} \${
          change === undefined
            ? isBad
              ? 'for the rest of the day'
              : hour === LAST
                ? 'by bedtime'
                : 'from here on'
            : \`until \${clock(change)}\`
        }\`;
  const sources = FIELDS.filter(field => on.includes(field.allergen)).sort(
    (a, b) => reaching(b, hour) - reaching(a, hour),
  );
  const peak = Math.max(...day);

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = strip.current!.getBoundingClientRect();
    const share = (event.clientX - box.left) / box.width;
    setHour(Math.min(LAST, Math.max(FIRST, FIRST + Math.floor(share * HOURS.length))));
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[event.key];
    if (by === undefined) return;
    event.preventDefault();
    setHour(at => Math.min(LAST, Math.max(FIRST, at + by)));
  };
  const place = (at: number) => \`\${((at - FIRST + 0.5) / HOURS.length) * 100}%\`;

  const week = [...PAST, {day: 'Today', peak, feeling: today?.feeling}];
  const badDays = week.filter(each => each.feeling === 'bad');

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <span {...stylex.props(shell.grow, s.place)}>
              <Icon icon={MapPinIcon} size="sm" />
              Maple Grove
            </span>
            <span {...stylex.props(shell.note)}>
              Saturday, {hour === NOW ? 'now' : clock(hour)}
            </span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {title}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {on.length === 0
                ? 'Turn on what you react to and Aira will watch for it.'
                : \`Mostly \${ALLERGENS.find(each => each.id === sources[0].allergen)!.name.toLowerCase()} off the \${sources[0].name.toLowerCase()}, on \${windSpeed(hour) === 11 || windSpeed(hour) === 8 ? 'an' : 'a'} \${windSpeed(hour)} mph \${compass(windFrom(hour))} wind.\`}
            </p>
          </div>

          <Radar hour={hour} on={on} level={level} />

          <div
            ref={strip}
            role="slider"
            tabIndex={0}
            aria-label="Hour"
            aria-valuemin={FIRST}
            aria-valuemax={LAST}
            aria-valuenow={hour}
            aria-valuetext={\`\${clock(hour)}, \${LEVEL_WORDS[level]}\`}
            onKeyDown={key}
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pick(event);
            }}
            onPointerMove={event => {
              if (event.buttons > 0) pick(event);
            }}
            {...stylex.props(s.strip)}>
            {HOURS.map((at, i) => (
              <span
                key={at}
                {...stylex.props(s.hour, at === hour && s.hourOn)}
                style={{
                  height: \`\${Math.max(8, Math.min(100, day[i]))}%\`,
                  backgroundColor: \`var(--\${levelOf(day[i])})\`,
                }}
              />
            ))}
          </div>
          <div aria-hidden="true" {...stylex.props(s.ticks)}>
            {[7, 12, 16, 21]
              .filter(at => Math.abs(at - hour) > 2)
              .map(at => (
                <span key={at} {...stylex.props(s.tick(place(at)))}>
                  {at === NOW ? 'Now' : clock(at)}
                </span>
              ))}
            <span {...stylex.props(s.tick(place(Math.min(20.8, Math.max(6.7, hour)))), s.tickOn)}>
              {hour === NOW ? 'Now' : clock(hour)}
            </span>
          </div>

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              What you react to
            </Heading>
            <ul {...stylex.props(shell.list)}>
              {ALLERGENS.map(each => {
                const count = countOf(each.id, hour);
                const isOn = on.includes(each.id);
                return (
                  <li key={each.id} {...stylex.props(s.allergen)}>
                    <span
                      aria-hidden="true"
                      {...stylex.props(s.swatch)}
                      style={{backgroundColor: isOn ? \`var(--\${each.id})\` : 'var(--quiet)'}}
                    />
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                      <span {...stylex.props(shell.note, shell.clip)}>{each.peaks}</span>
                    </span>
                    <span {...stylex.props(shell.strong, shell.num)}>{count}</span>
                    <Switch
                      label={each.name}
                      isLabelHidden
                      value={isOn}
                      onChange={next =>
                        setOn(all =>
                          next
                            ? ALLERGENS.map(item => item.id).filter(
                                id => id === each.id || all.includes(id),
                              )
                            : all.filter(id => id !== each.id),
                        )
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </section>

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Your week
            </Heading>
            <p {...stylex.props(shell.note)}>
              {badDays.length} bad days, {badDays.filter(each => each.peak >= 48).length} of them
              when pollen was high.
            </p>
            <div {...stylex.props(s.week)}>
              {week.map(each => (
                <div key={each.day}>
                  <div {...stylex.props(s.weekBar)}>
                    <span
                      {...stylex.props(s.weekFill)}
                      style={{
                        height: \`\${Math.min(100, each.peak)}%\`,
                        backgroundColor: \`var(--\${levelOf(each.peak)})\`,
                      }}
                    />
                  </div>
                  <span {...stylex.props(shell.note)} style={{display: 'block', marginTop: 6}}>
                    {each.day}
                  </span>
                  <span style={{fontSize: 13, fontWeight: 600}}>
                    {each.feeling === undefined
                      ? 'No log'
                      : {fine: 'Fine', mild: 'So-so', bad: 'Bad'}[each.feeling]}
                  </span>
                </div>
              ))}
            </div>
            {today && today.symptoms.length > 0 && (
              <p {...stylex.props(shell.note)} style={{marginTop: 10}}>
                Today: {today.symptoms.join(', ').toLowerCase()}.
              </p>
            )}
          </section>
        </main>

        <footer {...stylex.props(shell.dock, shell.row)}>
          <p {...stylex.props(shell.note, shell.grow)}>
            {calm === NOW
              ? 'Fine to be outside now.'
              : calm === undefined
                ? 'Better to stay in today.'
                : \`Easier outside after \${clock(calm)}.\`}
          </p>
          <Button
            label={today ? 'Change how I feel' : 'Log how I feel'}
            variant="primary"
            xstyle={shell.cta}
            onClick={() => setIsLogging(true)}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogging}
        onOpenChange={setIsLogging}
        label="Log how you feel"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.h2}>
            How do you feel?
          </Heading>
          <SegmentedControl
            label="How you feel"
            size="lg"
            layout="fill"
            xstyle={shell.segments}
            value={feeling}
            onChange={value => setFeeling(value as Feeling)}>
            {FEELINGS.map(each => (
              <SegmentedControlItem
                key={each.id}
                value={each.id}
                label={each.name}
                xstyle={shell.segment}
              />
            ))}
          </SegmentedControl>
          {feeling !== 'fine' && (
            <div {...stylex.props(s.chips)}>
              {SYMPTOMS.map(name => (
                <ToggleButton
                  key={name}
                  label={name}
                  isPressed={symptoms.includes(name)}
                  onPressedChange={isOn =>
                    setSymptoms(all => (isOn ? [...all, name] : all.filter(each => each !== name)))
                  }
                  xstyle={s.chip}
                />
              ))}
            </div>
          )}
          <p {...stylex.props(shell.note)}>
            Saved next to today’s pollen, which peaks at {peak}.
            {symptoms.includes('Tight chest') && feeling !== 'fine'
              ? ' If breathing gets hard, call your doctor.'
              : ''}
          </p>
          <Button
            label="Save"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setToday({feeling, symptoms: feeling === 'fine' ? [] : symptoms});
              setIsLogging(false);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};