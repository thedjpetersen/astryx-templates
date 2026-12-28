var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Mobile Cycle Phase Wheel: where you are this month, and how it usually feels.
 *
 * Frame, on a phone: a slim header, the wheel, what this day is like, how you
 * felt, and two tabs at the bottom. The wheel is the month as a flower: 28
 * petals, colored by phase, longer on days that felt worse. Drag around it or
 * use the arrow keys to look at another day. Tapping a feeling changes that
 * day's petal at once. Days to come use the average of the last three months.
 *
 * Responsive contract:
 * - <900px: one column up to 480px wide, bottom tabs for Today and Patterns.
 * - >=900px: the wheel stays put on the left; the day and the patterns scroll
 *   together on the right and the tabs are gone.
 *
 * Container policy: one drawing and a grid of feeling buttons. No cards.
 *
 * Color policy: berry is the accent and the days of bleeding. Apricot, green and
 * lavender are the other three phases, on the wheel and in the pattern grid.
 *
 * Fixture policy: invented person. Today is day 16, Tuesday, July 14, 2026.
 * Not medical advice and not for birth control.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {BedDoubleIcon, BrainIcon, ChartNoAxesColumnIcon, CloudRainIcon, DropletIcon, Flower2Icon, WavesIcon, WindIcon, type LucideIcon} from 'lucide-react';

// ============= THE MONTH =============

const LENGTH = 28;
const TODAY = 16;
const DAYS = Array.from({length: LENGTH}, (_, index) => index + 1);

type PhaseId = 'bleed' | 'rise' | 'fertile' | 'wane';

interface Phase {
  id: PhaseId;
  name: string;
  from: number;
  to: number;
  says: string;
  /** Chance of getting pregnant. */
  chance: string;
}

const PHASES: Phase[] = [
  {id: 'bleed', name: 'Period', from: 1, to: 5, says: 'Hormones are at their lowest.', chance: 'Low'},
  {id: 'rise', name: 'Building up', from: 6, to: 11, says: 'Estrogen climbs and energy tends to come back.', chance: 'Medium'},
  {id: 'fertile', name: 'Fertile days', from: 12, to: 17, says: 'An egg is released around day 14.', chance: 'High'},
  {id: 'wane', name: 'Winding down', from: 18, to: 28, says: 'Hormones rise, then drop just before your period.', chance: 'Low'},
];

const phaseOf = (day: number) => PHASES.find(phase => day <= phase.to) ?? PHASES[3];

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Day 1 is Monday, June 29. */
function dateOf(day: number): string {
  const month = day <= 2 ? \`Jun \${28 + day}\` : day <= 33 ? \`Jul \${day - 2}\` : \`Aug \${day - 33}\`;
  return \`\${WEEK[(day - 1) % 7]}, \${month}\`;
}

// ============= FEELINGS =============

type Level = 0 | 1 | 2;

interface Feeling {
  id: string;
  name: string;
  /** Fits "most months you ..." */
  often: string;
  icon: LucideIcon;
}

const FEELINGS: Feeling[] = [
  {id: 'blood', name: 'Bleeding', often: 'bleed', icon: DropletIcon},
  {id: 'cramps', name: 'Cramps', often: 'have cramps', icon: WavesIcon},
  {id: 'head', name: 'Headache', often: 'get headaches', icon: BrainIcon},
  {id: 'tired', name: 'Tired', often: 'feel tired', icon: BedDoubleIcon},
  {id: 'bloated', name: 'Bloated', often: 'feel bloated', icon: WindIcon},
  {id: 'low', name: 'Low mood', often: 'feel low', icon: CloudRainIcon},
];

const LEVEL_WORD = ['None', 'A little', 'A lot'];

/** One digit a day, 0 none, 1 a little, 2 a lot, in the order of the feelings. */
const PAST: string[][] = [
  ['1221100000000000000000000001', '2210000000000100000000001121', '0100000000000012100000011000', '1211000000000000001101111221', '0000000000000100000012122110', '1100000000000000000001121221'],
  ['2221000000000000000000000000', '1220000000000010000000000112', '0000000000000112000000001100', '2210000000000000000010112122', '0000000000000010000101112210', '0100000000000000000000112212'],
  ['1222110000000000000000000011', '2221000000000110000000001222', '1000000000001011000000010010', '1221100000000000010111112212', '1000000000000110000011221211', '1000000000000000000100112122'],
];

const NOW = ['1222100000000000', '2211000000000100', '0100000000000012', '1221000000000001', '0000000000000110', '1100000000000000'];

type Month = Level[][];

const toLevels = (digits: string): Level[] => DAYS.map((_, index) => Number(digits[index] ?? 0) as Level);
const FIRST_MONTH: Month = NOW.map(toLevels);
const PAST_LEVELS = PAST.map(month => month.map(toLevels));

/** How strong a feeling usually is on a day, 0 to 2. */
function usual(feeling: number, day: number): number {
  return PAST_LEVELS.reduce((sum, month) => sum + month[feeling][day - 1], 0) / PAST_LEVELS.length;
}

/** What this day felt like in all: what was logged, or what is likely. */
function loadOf(month: Month, day: number): number {
  return FEELINGS.reduce((sum, _, index) => sum + (day <= TODAY ? month[index][day - 1] : usual(index, day)), 0);
}

function joined(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : \`\${parts.slice(0, -1).join(', ')} and \${parts[parts.length - 1]}\`;
}

function oftenWords(day: number): string {
  const found = FEELINGS.map((feeling, index) => ({feeling, much: Math.max(usual(index, day), usual(index, Math.max(1, day - 1)), usual(index, Math.min(LENGTH, day + 1)))}))
    .filter(one => one.much >= 0.6)
    .sort((one, two) => two.much - one.much)
    .slice(0, 2)
    .map(one => one.feeling.often);
  return found.length === 0 ? 'Most months this is an easy stretch for you.' : \`Most months around now you \${joined(found)}.\`;
}

const LENGTHS: [month: string, days: number][] = [['April', 29], ['May', 27], ['June', 28]];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#A92F5C, #F4A0BD)',
  '--color-text-accent': 'light-dark(#A02B56, #F6AEC7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3E0A1F)',
  '--color-accent-muted': 'light-dark(#FAEBF0, #35202A)',
  '--color-background-body': 'light-dark(#FFFCFB, #171314)',
  '--color-background-surface': 'light-dark(#FFFCFB, #171314)',
  '--color-text-secondary': 'light-dark(#6B6164, #B0A6A9)',
  '--moon-bleed': 'light-dark(#C23F6D, #E77B9F)',
  '--moon-rise': 'light-dark(#EBA45D, #E9AB6C)',
  '--moon-fertile': 'light-dark(#4B9C84, #67B89F)',
  '--moon-wane': 'light-dark(#8F80C9, #A297DC)',
  '--moon-bleed-soft': 'light-dark(#F4D3DE, #4B2936)',
  '--moon-rise-soft': 'light-dark(#FBE5CD, #46331F)',
  '--moon-fertile-soft': 'light-dark(#D3EAE2, #213F36)',
  '--moon-wane-soft': 'light-dark(#E2DDF3, #35304C)',
  '--moon-bleed-text': 'light-dark(#8A1F48, #F6AEC7)',
  '--moon-rise-text': 'light-dark(#7C4708, #F3C592)',
  '--moon-fertile-text': 'light-dark(#1E6350, #92D5BF)',
  '--moon-wane-text': 'light-dark(#514096, #C6BDF1)',
  '--moon-on': 'light-dark(#FFFFFF, #1D1417)',
  '--moon-on-rise': 'light-dark(#3E2205, #1D1417)',
  '--moon-empty': 'light-dark(#F3ECEC, #262021)',
} as CSSProperties;

const WIDE = '@media (min-width: 900px)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},
  header: {display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, boxSizing: 'border-box', width: '100%', maxWidth: {default: 480, [WIDE]: 1120}, marginInline: 'auto', minHeight: 56, paddingInline: 20, paddingBlockStart: {default: 6, [WIDE]: 20}},
  title: {fontSize: 17, lineHeight: '22px', marginInlineEnd: 'auto'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none'},
  columns: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [WIDE]: 'minmax(0, 1fr) minmax(0, 480px)'}, columnGap: 72, boxSizing: 'border-box', maxWidth: {default: 480, [WIDE]: 1120}, marginInline: 'auto', paddingInline: 20, paddingBlockEnd: 28},
  stage: {position: {default: 'static', [WIDE]: 'sticky'}, insetBlockStart: 0, alignSelf: 'start', paddingBlockStart: {default: 0, [WIDE]: 24}},
  wheel: {display: 'block', width: '100%', maxWidth: {default: 338, [WIDE]: 540}, height: 'auto', marginInline: 'auto', fontFamily: 'inherit', userSelect: 'none', touchAction: 'none', cursor: 'grab', outline: 'none', '--moon-focus': {default: '0', ':focus-visible': '1'}},
  focusRing: {opacity: 'var(--moon-focus)'},
  petal: {transitionProperty: 'd, y, height, fill', transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  body: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22, paddingBlockStart: {default: 2, [WIDE]: 44}},

  phase: {fontSize: {default: 24, [WIDE]: 30}, lineHeight: {default: '30px', [WIDE]: '38px'}, letterSpacing: '-0.018em', fontWeight: 680},
  ink: (color: string) => ({color}),
  para: {margin: 0, marginBlockStart: 4, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  facts: {display: 'flex', gap: 26, margin: 0, marginBlockStart: 14},
  fact: {display: 'flex', flexDirection: 'column-reverse'},
  factValue: {margin: 0, fontSize: 17, lineHeight: '23px', fontWeight: 650},

  sideTitle: {fontSize: 16, lineHeight: '22px', marginBlockEnd: 10},
  feelings: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8},
  feeling: {
    display: 'grid', gap: 2, justifyItems: 'start', minHeight: 86, paddingInline: 12, paddingBlock: 11, borderWidth: 0, borderRadius: 18, backgroundColor: 'var(--moon-empty)', fontFamily: 'inherit', fontSize: 14, lineHeight: '19px', color: 'inherit', textAlign: 'start', cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2, transitionProperty: 'background-color, transform', transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transform: {default: 'none', ':active': 'scale(0.97)'},
  },
  feelingSome: {backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  feelingMuch: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  feelingName: {fontWeight: 600, marginBlockStart: 4, whiteSpace: 'nowrap'},
  feelingLevel: {fontSize: 13, lineHeight: '17px', opacity: 0.82},
  likely: {margin: 0, padding: 0, listStyle: 'none'},
  likelyRow: {display: 'grid', gridTemplateColumns: '20px 92px minmax(0, 1fr)', alignItems: 'center', columnGap: 10, minHeight: 38, fontSize: 14, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  meter: {position: 'relative', height: 8, borderRadius: 4, backgroundColor: 'var(--moon-empty)', overflow: 'hidden'},
  meterFill: (width: string, color: string) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width, backgroundColor: color, borderRadius: 4}),

  // ---- patterns ----
  grid: {display: 'grid', rowGap: 9},
  gridRow: {display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr)', columnGap: 8, alignItems: 'center', fontSize: 13, lineHeight: '18px'},
  cells: {display: 'grid', gridTemplateColumns: \`repeat(\${LENGTH}, minmax(0, 1fr))\`, columnGap: 1.5},
  cell: (color: string, much: number) => ({display: 'block', height: 24, borderRadius: 3, backgroundColor: color, opacity: much}),
  cellBase: {borderRadius: 3, backgroundColor: 'var(--moon-empty)'},
  cellOn: {boxShadow: '0 0 0 1.5px var(--color-text-primary)'},
  cellButton: {display: 'block', padding: 0, borderWidth: 0, borderRadius: 3, backgroundColor: 'transparent', cursor: 'pointer', height: 16, fontFamily: 'inherit', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', overflow: 'visible', whiteSpace: 'nowrap', textAlign: 'center', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  lengths: {margin: 0, marginBlockStart: 10, display: 'grid', rowGap: 8},
  length: {display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr) 58px', columnGap: 8, alignItems: 'center', fontSize: 14, lineHeight: '20px'},
  lengthBar: {display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', margin: 0},
  lengthPart: (share: number, color: string) => ({flexGrow: share, flexBasis: 0, backgroundColor: color}),
  figure: {margin: 0, textAlign: 'end'},

  // ---- tabs ----
  tabs: {display: {default: 'flex', [WIDE]: 'none'}, flexShrink: 0, justifyContent: 'center', gap: 8, paddingInline: 20, paddingBlockStart: 6, paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-surface)'},
  tab: {display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 2, width: 140, height: 50, borderWidth: 0, borderRadius: 14, backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  tabOn: {color: 'var(--color-text-accent)', fontWeight: 650},
});

// ============= WHEEL =============

const INNER = 96;
const SHORT = 38;
const PETAL = 17;

const paint = (phase: Phase, isSoft: boolean) => \`var(--moon-\${phase.id}\${isSoft ? '-soft' : ''})\`;

interface WheelProps {
  month: Month;
  day: number;
  onDay: (day: number) => void;
}

function Wheel({month, day, onDay}: WheelProps) {
  const ring = useRef<SVGSVGElement>(null);
  const isHeld = useRef(false);

  const follow = (event: PointerEvent) => {
    const box = ring.current?.getBoundingClientRect();
    if (!box) return;
    const across = event.clientX - box.left - box.width / 2;
    const down = event.clientY - box.top - box.height / 2;
    if (Math.hypot(across, down) < box.width * 0.12) return;
    const turn = (Math.atan2(across, -down) * 180) / Math.PI;
    onDay((((Math.round((turn / 360) * LENGTH) % LENGTH) + LENGTH) % LENGTH) + 1);
  };

  const onKey = (event: KeyboardEvent) => {
    const next: Record<string, number> = {ArrowRight: day + 1, ArrowUp: day + 1, ArrowLeft: day - 1, ArrowDown: day - 1, Home: 1, End: LENGTH};
    if (next[event.key] === undefined) return;
    event.preventDefault();
    onDay(((next[event.key] - 1 + LENGTH) % LENGTH) + 1);
  };

  const phase = phaseOf(day);
  return (
    <svg
      ref={ring}
      viewBox="-184 -184 368 368"
      role="slider"
      tabIndex={0}
      aria-label="Day of your cycle"
      aria-valuemin={1}
      aria-valuemax={LENGTH}
      aria-valuenow={day}
      aria-valuetext={\`Day \${day}, \${dateOf(day)}, \${phase.name}\`}
      onKeyDown={onKey}
      onPointerDown={event => {
        isHeld.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={event => {
        if (isHeld.current) follow(event);
      }}
      onPointerUp={() => {
        isHeld.current = false;
      }}
      onPointerCancel={() => {
        isHeld.current = false;
      }}
      {...stylex.props(s.wheel)}>
      <circle r="78" fill="none" stroke="var(--color-accent)" strokeWidth="2" {...stylex.props(s.focusRing)} />
      {DAYS.map(one => {
        const here = phaseOf(one);
        const isSoft = one > TODAY;
        const long = SHORT + Math.min(9, loadOf(month, one)) * 4.6;
        const isOn = one === day;
        const turn = ((one - 1) / LENGTH) * 360;
        const isUnder = turn > 90 && turn < 270;
        return (
          <g key={one} transform={\`rotate(\${turn.toFixed(2)})\`}>
            <rect x={-PETAL / 2} y={-(INNER + long)} width={PETAL} height={long} rx={PETAL / 2} fill={paint(here, isSoft)} {...stylex.props(s.petal)} />
            {isOn && <rect x={-PETAL / 2 - 3} y={-(INNER + long) - 3} width={PETAL + 6} height={long + 6} rx={PETAL / 2 + 3} fill="none" stroke="var(--color-text-primary)" strokeWidth="2.500" />}
            {one === TODAY && <circle cy={-(INNER - 11)} r="3.200" fill="var(--color-text-primary)" />}
            <text transform={\`translate(0 \${-(INNER + 13)}) rotate(\${isUnder ? 180 : 0})\`} y="4" textAnchor="middle" fontSize="11.500" fontWeight="650" fill={isSoft ? \`var(--moon-\${here.id}-text)\` : here.id === 'rise' ? 'var(--moon-on-rise)' : 'var(--moon-on)'}>
              {one}
            </text>
          </g>
        );
      })}
      <g textAnchor="middle">
        <text y="-32" fontSize="15" fill="var(--color-text-secondary)">
          {day === TODAY ? 'Today is day' : 'Day'}
        </text>
        <text y="22" fontSize="60" fontWeight="680" letterSpacing="-2.500" fill="var(--color-text-primary)">
          {day}
        </text>
        <text y="46" fontSize="15" fill="var(--color-text-secondary)">
          {dateOf(day)}
        </text>
      </g>
    </svg>
  );
}

// ============= PAGE =============

export default function MobileCyclePhaseWheel() {
  const isWide = useMediaQuery('(min-width: 900px)', false);
  const [month, setMonth] = useState(FIRST_MONTH);
  const [day, setDay] = useState(TODAY);
  const [tab, setTab] = useState<'today' | 'patterns'>('today');

  const phase = phaseOf(day);
  const isAhead = day > TODAY;
  const toNext = LENGTH + 1 - day;

  const cycle = (feeling: number) => setMonth(month.map((levels, index) => (index === feeling ? levels.map((level, at) => (at === day - 1 ? (((level + 1) % 3) as Level) : level)) : levels)));

  /** Average of the last three months, and this one for the days gone by. */
  const average = (feeling: number, one: number) => (one <= TODAY ? (usual(feeling, one) * PAST_LEVELS.length + month[feeling][one - 1]) / (PAST_LEVELS.length + 1) : usual(feeling, one));

  const likely = FEELINGS.map((feeling, index) => ({feeling, much: usual(index, day)}))
    .filter(one => one.much > 0)
    .sort((one, two) => two.much - one.much);

  const wheel = <Wheel month={month} day={day} onDay={setDay} />;

  const today = (
    <>
      <section aria-live="polite">
        <Heading level={2} xstyle={s.phase}>
          <span {...stylex.props(s.ink(\`var(--moon-\${phase.id}-text)\`))}>{phase.name}</span>
        </Heading>
        <p {...stylex.props(s.para)}>
          {phase.says} {oftenWords(day)}
        </p>
        <dl {...stylex.props(s.facts)}>
          {[
            ['Until next period', toNext === 1 ? '1 day' : \`\${toNext} days\`],
            ['Chance of pregnancy', phase.chance],
          ].map(([name, value]) => (
            <div key={name} {...stylex.props(s.fact)}>
              <dt {...stylex.props(s.small)}>{name}</dt>
              <dd {...stylex.props(s.factValue)}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          {isAhead ? 'How it may feel' : day === TODAY ? 'How do you feel?' : 'How you felt'}
        </Heading>
        {isAhead ? (
          likely.length === 0 ? (
            <p {...stylex.props(s.para)}>Nothing came up on this day in the last three months.</p>
          ) : (
            <ul {...stylex.props(s.likely)}>
              {likely.map(({feeling, much}) => (
                <li key={feeling.id} {...stylex.props(s.likelyRow)}>
                  <Icon icon={feeling.icon} size="sm" color="secondary" />
                  {feeling.name}
                  <span role="img" aria-label={much >= 1.3 ? 'Often a lot' : much >= 0.6 ? 'Often a little' : 'Now and then'} {...stylex.props(s.meter)}>
                    <span {...stylex.props(s.meterFill(\`\${(much / 2) * 100}%\`, paint(phase, false)))} />
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div {...stylex.props(s.feelings)}>
            {FEELINGS.map((feeling, index) => {
              const level = month[index][day - 1];
              return (
                <button key={feeling.id} type="button" aria-label={\`\${feeling.name}: \${LEVEL_WORD[level]}. Tap to change.\`} onClick={() => cycle(index)} {...stylex.props(s.feeling, level === 1 && s.feelingSome, level === 2 && s.feelingMuch)}>
                  <Icon icon={feeling.icon} size="sm" color="inherit" />
                  <span {...stylex.props(s.feelingName)}>{feeling.name}</span>
                  <span {...stylex.props(s.feelingLevel)}>{LEVEL_WORD[level]}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </>
  );

  const patterns = (
    <>
      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          When things usually show up
        </Heading>
        <div {...stylex.props(s.grid)}>
          {FEELINGS.map((feeling, index) => (
            <div key={feeling.id} {...stylex.props(s.gridRow)}>
              {feeling.name}
              <div role="img" aria-label={\`\${feeling.name} is strongest on day \${DAYS.reduce((best, one) => (average(index, one) > average(index, best) ? one : best), 1)}\`} {...stylex.props(s.cells)}>
                {DAYS.map(one => (
                  <span key={one} {...stylex.props(s.cellBase, one === day && s.cellOn)}>
                    <span {...stylex.props(s.cell(paint(phaseOf(one), false), average(index, one) === 0 ? 0 : 0.22 + (average(index, one) / 2) * 0.78))} />
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div {...stylex.props(s.gridRow)}>
            <span {...stylex.props(s.small)}>Day</span>
            <div {...stylex.props(s.cells)}>
              {DAYS.map(one => (
                <button key={one} type="button" tabIndex={-1} aria-label={\`Day \${one}\`} onClick={() => setDay(one)} {...stylex.props(s.cellButton)}>
                  {one === 1 || one % 7 === 0 ? one : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          Your last three months
        </Heading>
        <p {...stylex.props(s.para)} style={{marginTop: 0}}>
          They ran 28 days on average. Your next period should start around {dateOf(LENGTH + 1)}.
        </p>
        <dl {...stylex.props(s.lengths)}>
          {LENGTHS.map(([name, length]) => (
            <div key={name} {...stylex.props(s.length)}>
              <dt>{name}</dt>
              <dd aria-hidden="true" {...stylex.props(s.lengthBar)} style={{width: \`\${(length / 29) * 100}%\`}}>
                {PHASES.map(one => (
                  <span key={one.id} {...stylex.props(s.lengthPart(one.to - one.from + 1 + (one.id === 'rise' ? length - LENGTH : 0), paint(one, false)))} />
                ))}
              </dd>
              <dd {...stylex.props(s.figure)}>{length} days</dd>
            </div>
          ))}
        </dl>
      </section>
      <p {...stylex.props(s.small)}>These are guesses from your own notes. Do not use them as birth control.</p>
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <header {...stylex.props(s.header)}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
          {PHASES.flatMap((one, at) => [0, 1].map(half => <rect key={\`\${one.id}\${half}\`} x="11.500" y="0.500" width="5" height="9.500" rx="2.500" fill={paint(one, false)} transform={\`rotate(\${(at * 2 + half) * 45} 14 14)\`} />))}
        </svg>
        <Heading level={1} xstyle={s.title}>
          {tab === 'patterns' && !isWide ? 'Patterns' : 'My cycle'}
        </Heading>
        {day !== TODAY && <Button label="Back to today" variant="secondary" size="sm" onClick={() => setDay(TODAY)} />}
      </header>

      <main {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.columns)}>
          {(isWide || tab === 'today') && <div {...stylex.props(s.stage)}>{wheel}</div>}
          <div {...stylex.props(s.body)}>
            {(isWide || tab === 'today') && today}
            {(isWide || tab === 'patterns') && patterns}
          </div>
        </div>
      </main>

      <nav aria-label="Views" {...stylex.props(s.tabs)}>
        {([['today', 'Today', Flower2Icon], ['patterns', 'Patterns', ChartNoAxesColumnIcon]] as const).map(([id, name, icon]) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)} {...stylex.props(s.tab, tab === id && s.tabOn)}>
            <Icon icon={icon} size="md" color="inherit" />
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}
`;export{e as default};