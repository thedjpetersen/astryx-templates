var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Mobile App Landing — the home page for Stride, a habit app built on small
 * steps and one rest day a week.
 *
 * Frame: LayoutHeader (mark, links, get) | LayoutContent, one scrolling page:
 * headline beside a working phone, a month you can break, a habit builder,
 * what people say, get the app, footer.
 *
 * The phone runs the app. Tick a habit in it and a few more footprints appear
 * on the path that crosses the page behind it. A habit built further down the
 * page lands in the same phone.
 *
 * Responsive contract:
 * - >=960px: words left, phone right, footprints cross the full width.
 * - 641-959px: words above the phone.
 * - <=640px: the phone is as wide as a real one and the footprints walk under
 *   it, the month and its totals stack, links move to a menu.
 *
 * Container policy: the phone is the only object. The month is a bare grid
 * and the builder is a sentence.
 *
 * Fixture policy: a fixed Tuesday, five starting habits, a fixed month. The
 * path is worked out from one curve. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CalendarDaysIcon, CheckIcon, FootprintsIcon, MenuIcon, UsersIcon} from 'lucide-react';

// ============= FIXTURES =============

interface Habit {
  id: string;
  name: string;
  when: string;
  isDone: boolean;
}
const HABITS: Habit[] = [
  {id: 'water', name: 'Drink a glass of water', when: 'After I wake up', isDone: true},
  {id: 'walk', name: 'Walk around the block', when: 'After breakfast', isDone: true},
  {id: 'page', name: 'Read one page', when: 'After I make coffee', isDone: false},
  {id: 'desk', name: 'Clear my desk', when: 'Before I log off', isDone: false},
  {id: 'mum', name: 'Send Mum a photo', when: 'After dinner', isDone: false},
];

const FRIENDS = [
  {id: 'ada', name: 'Ada', done: 4, of: 5, note: 'Read one page'},
  {id: 'kofi', name: 'Kofi', done: 3, of: 3, note: 'Finished for today'},
  {id: 'lin', name: 'Lin', done: 1, of: 4, note: 'Stretched for a minute'},
  {id: 'rosa', name: 'Rosa', done: 0, of: 2, note: 'Rest day'},
];

/** Habits done on each of the last 28 days, out of five. */
const PAST = [3, 4, 5, 2, 4, 0, 3, 4, 4, 5, 3, 5, 0, 4, 5, 5, 3, 4, 4, 2, 5, 5, 4, 0, 5, 4, 3, 5];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const START_MISSED = [5, 12, 23];

const ANCHORS = ['I make coffee', 'I sit down on the train', 'I brush my teeth', 'I close my laptop'];
const STEPS = ['read one page', 'stretch for a minute', 'write one line', 'put my shoes by the door'];

const QUOTES = [
  {text: 'I read eleven books this year. It started as one page while the kettle boiled.', who: 'Marta, Lisbon'},
  {text: 'The rest day is why I am still here. Every other app made me start again.', who: 'Dev, Leeds'},
  {text: 'My dad and I send each other footprints now. He is 71.', who: 'Jo, Austin'},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#A80F3D, #FF8FB0)',
  '--color-text-accent': 'light-dark(#A80F3D, #FF9DBA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0718)',
  '--color-accent-muted': 'light-dark(rgba(168, 15, 61, 0.1), rgba(255, 143, 176, 0.16))',
  '--color-background-body': 'light-dark(#FFF1F4, #16060B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #260D16)',
  '--color-background-card': 'light-dark(#FFFFFF, #260D16)',
  '--color-text-primary': 'light-dark(#3F0719, #FFE6EC)',
  '--color-text-secondary': 'light-dark(#84475A, #CE9FAE)',
  '--color-border': 'light-dark(rgba(63, 7, 25, 0.14), rgba(255, 230, 236, 0.15))',
  '--st-pink': 'light-dark(#FFB3C7, #4A0D22)',
  '--st-print': 'light-dark(#A80F3D, #FF8FB0)',
  '--st-on-print': 'light-dark(#FFFFFF, #3A0718)',
  '--st-soft': 'light-dark(#FFDCE5, #35101C)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1248, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  top: {backgroundColor: 'var(--st-pink)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1184, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 21, fontWeight: 750, letterSpacing: '-0.045em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--st-pink)'},
  heroIn: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 400px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 32, paddingBlockStart: {default: 36, [PHONE]: 18}, paddingBlockEnd: {default: 52, [PHONE]: 0}},
  words: {paddingBlockStart: {default: 28, [STACK]: 0}},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 108, [STACK]: 84, [PHONE]: 58}, lineHeight: {default: '98px', [STACK]: '78px', [PHONE]: '54px'}, fontWeight: 700, letterSpacing: '-0.066em', textWrap: 'balance', maxWidth: 660},
  lede: {margin: 0, marginBlockStart: {default: 24, [PHONE]: 16}, color: 'inherit', fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '29px', [PHONE]: '26px'}, maxWidth: 430, textWrap: 'pretty'},
  heroFoot: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBlockStart: 24},
  cta: {height: 48, paddingInline: 24, fontSize: 17, flexShrink: 0},
  trail: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: {default: 'block', [STACK]: 'none'}},
  strip: {display: {default: 'none', [STACK]: 'block'}, width: '100%', height: 132},
  print: {transitionProperty: 'opacity', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}},

  // ---- phone ----
  body: {position: 'relative', justifySelf: 'center', width: '100%', maxWidth: 344, height: 712, padding: 11, borderRadius: 58, backgroundColor: '#1C0A10', boxShadow: '0 0 0 2px #5B3A45, 0 34px 60px -18px rgba(63, 7, 25, 0.5)'},
  screen: {position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', borderRadius: 47, backgroundColor: 'var(--color-background-card)'},
  status: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 50, paddingInline: 28, fontSize: 15, fontWeight: 650, flexShrink: 0},
  island: {position: 'absolute', insetInlineStart: '50%', insetBlockStart: 12, width: 92, height: 27, borderRadius: 14, backgroundColor: '#000000', transform: 'translateX(-50%)'},
  view: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 18, paddingBlockStart: 8, scrollbarWidth: 'none'},
  viewTitle: {margin: 0, color: 'inherit', fontSize: 30, lineHeight: '34px', fontWeight: 700, letterSpacing: '-0.045em'},
  viewNote: {color: 'var(--color-text-secondary)', fontSize: 15, lineHeight: '21px'},
  dayTrail: {display: 'block', width: '100%', height: 92, marginBlock: 8},
  habit: {
    display: 'grid',
    gridTemplateColumns: '30px minmax(0, 1fr)',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 62,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineOffset: -2,
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  tick: {display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'transparent', transitionProperty: 'background-color, transform', transitionDuration: {default: '180ms', [REDUCED]: '0ms'}, transform: {default: 'none', ':is(button:active > *)': 'scale(0.86)'}},
  tickOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  habitName: {display: 'block', fontSize: 16, lineHeight: '20px', fontWeight: 600, letterSpacing: '-0.01em'},
  habitWhen: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', flexShrink: 0, paddingInline: 12, paddingBlockEnd: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  tab: {display: 'grid', justifyItems: 'center', gap: 2, minHeight: 56, alignContent: 'center', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', font: 'inherit', fontSize: 12, lineHeight: '15px', fontWeight: 600, cursor: 'pointer', borderRadius: 14, outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: -2},
  tabOn: {color: 'var(--color-accent)'},
  mini: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5, marginBlockStart: 18},
  miniDay: (level: string) => ({aspectRatio: '1', borderRadius: 9, backgroundColor: \`color-mix(in srgb, var(--color-accent) \${level}, var(--st-soft))\`}),
  figure: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  figureBig: {fontSize: 28, lineHeight: '32px', fontWeight: 700, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  friend: {display: 'grid', gridTemplateColumns: '42px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 68, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  face: {display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: '50%', backgroundColor: 'var(--st-pink)', fontWeight: 700},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 68, [PHONE]: 44}, lineHeight: {default: '64px', [PHONE]: '42px'}, fontWeight: 700, letterSpacing: '-0.06em', textWrap: 'balance', maxWidth: 760},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '27px', maxWidth: 480, textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- month ----
  month: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 560px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 36, alignItems: 'center'},
  grid: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: {default: 8, [PHONE]: 5}},
  dayName: {textAlign: 'center', fontSize: 14, color: 'var(--color-text-secondary)'},
  day: {display: 'grid', placeItems: 'center', aspectRatio: '1', padding: 0, borderWidth: 0, borderRadius: {default: 20, [PHONE]: 13}, backgroundColor: 'var(--st-pink)', color: 'var(--st-print)', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2, transitionProperty: 'background-color', transitionDuration: '160ms'},
  dayRest: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 2px var(--st-print)', color: 'var(--color-text-primary)', fontSize: {default: 15, [PHONE]: 13}, fontWeight: 600},
  dayGone: {backgroundColor: 'var(--st-soft)', color: 'var(--color-text-secondary)', fontSize: {default: 15, [PHONE]: 13}},
  soles: {width: '58%', height: '58%'},
  scores: {display: 'flex', gap: {default: 48, [PHONE]: 32}, marginBlockStart: 32},
  score: {fontSize: {default: 92, [PHONE]: 68}, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.065em', fontVariantNumeric: 'tabular-nums'},
  scoreOld: {color: 'var(--color-text-secondary)', fontWeight: 500},

  // ---- builder ----
  build: {marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 96, [PHONE]: 60}, backgroundColor: 'var(--st-print)', color: 'var(--st-on-print)'},
  sentence: {margin: 0, color: 'inherit', fontSize: {default: 76, [STACK]: 60, [PHONE]: 42}, lineHeight: {default: '78px', [STACK]: '62px', [PHONE]: '45px'}, fontWeight: 700, letterSpacing: '-0.058em', textWrap: 'balance', minHeight: {default: 156, [PHONE]: 135}},
  slot: {textDecorationLine: 'underline', textDecorationThickness: 5, textUnderlineOffset: 9},
  choices: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, alignItems: 'end', marginBlockStart: 40},
  choice: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 46,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'color-mix(in srgb, currentColor 32%, transparent)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: 17,
    textAlign: 'start',
    cursor: 'pointer',
    opacity: {default: 0.78, ':hover': 1},
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
  },
  choiceOn: {opacity: 1, fontWeight: 700},
  choiceMark: {marginInlineStart: 'auto', display: 'flex'},
  added: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 48, fontWeight: 650},

  // ---- quotes ----
  quotes: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 7fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 40},
  quoteBig: {margin: 0, color: 'inherit', fontSize: {default: 54, [PHONE]: 35}, lineHeight: {default: '56px', [PHONE]: '38px'}, fontWeight: 600, letterSpacing: '-0.05em', textWrap: 'balance'},
  quoteSmall: {margin: 0, color: 'inherit', fontSize: {default: 25, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '29px'}, fontWeight: 550, letterSpacing: '-0.028em', textWrap: 'pretty'},
  who: {marginBlockStart: 14, color: 'var(--color-text-secondary)'},
  quoteCol: {display: 'grid', gap: 36, alignContent: 'space-between'},

  // ---- get ----
  get: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 128, [PHONE]: 84}, backgroundColor: 'var(--st-pink)', paddingBlockStart: {default: 88, [PHONE]: 56}},
  getIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 420px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 28, alignItems: 'end'},
  getForm: {display: 'grid', gap: 12},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  onPink: {color: 'inherit'},
  walk: {display: 'block', width: '100%', height: {default: 150, [PHONE]: 110}, marginBlockStart: 28},
  foot: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 4, paddingBlockStart: 12, paddingBlockEnd: 28},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= FOOTPRINTS =============

type Point = [number, number];
interface Step {
  x: number;
  y: number;
  angle: number;
  isLeft: boolean;
}

/** Evenly spaced left and right prints along a chain of curves. */
function walkAlong(curves: [Point, Point, Point, Point][], gap: number, width: number): Step[] {
  const points: Point[] = curves.flatMap(([a, b, c, d]) =>
    Array.from({length: 80}, (_, i) => {
      const t = i / 80;
      const u = 1 - t;
      const mix = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
      return [mix(0), mix(1)] as Point;
    }),
  );
  const steps: Step[] = [];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    walked += Math.hypot(x - px, y - py);
    if (walked < gap) continue;
    walked = 0;
    const a = Math.atan2(y - py, x - px);
    const isLeft = steps.length % 2 === 0;
    const side = isLeft ? -width : width;
    steps.push({x: x - Math.sin(a) * side, y: y + Math.cos(a) * side, angle: (a * 180) / Math.PI + 90, isLeft});
  }
  return steps;
}

function Sole() {
  return (
    <>
      <path d="M-7 -12C-8 -23 -1 -27 4 -24C10 -20 10 -10 7 -2C6 1 6 3 6 6H-5C-5 1 -6 -4 -7 -12Z" />
      <path d="M-5 10H6V15A5.5 6 0 0 1 -5 15Z" />
    </>
  );
}

function Prints({steps, shown, scale}: {steps: Step[]; shown: number; scale: number}) {
  return (
    <g fill="var(--st-print)">
      {steps.map(({x, y, angle, isLeft}, i) => (
        <g key={i} opacity={i < shown ? 1 : 0.14} transform={\`translate(\${x.toFixed(1)} \${y.toFixed(1)}) rotate(\${angle.toFixed(1)}) scale(\${isLeft ? -scale : scale} \${scale})\`} {...stylex.props(s.print)}>
          <Sole />
        </g>
      ))}
    </g>
  );
}

const HERO_PATH: [Point, Point, Point, Point][] = [
  [[-60, 690], [160, 560], [330, 800], [560, 700]],
  [[560, 700], [760, 615], [840, 470], [1010, 430]],
  [[1010, 430], [1180, 395], [1200, 250], [1290, 190]],
  [[1290, 190], [1360, 140], [1430, 150], [1520, 90]],
];
const STRIP_PATH: [Point, Point, Point, Point][] = [[[-30, 84], [110, 20], [250, 118], [430, 40]]];
const WALK_PATH: [Point, Point, Point, Point][] = [
  [[-40, 90], [240, 20], [460, 130], [740, 74]],
  [[740, 74], [1000, 22], [1220, 124], [1500, 60]],
];

function StrideMark() {
  return (
    <svg width="26" height="28" viewBox="-13 -14 26 28" fill="var(--st-print)" aria-hidden>
      <g transform="translate(-6 3) rotate(8) scale(-0.5 0.5)">
        <Sole />
      </g>
      <g transform="translate(6 1) rotate(8) scale(0.5)">
        <Sole />
      </g>
    </svg>
  );
}

// ============= PHONE =============

type TabId = 'today' | 'month' | 'together';
const TABS: {id: TabId; label: string; icon: typeof CalendarDaysIcon}[] = [
  {id: 'today', label: 'Today', icon: FootprintsIcon},
  {id: 'month', label: 'Month', icon: CalendarDaysIcon},
  {id: 'together', label: 'Together', icon: UsersIcon},
];

function Today({habits, onToggle}: {habits: Habit[]; onToggle: (id: string) => void}) {
  const done = habits.filter(habit => habit.isDone).length;
  const steps = useMemo(() => walkAlong([[[8, 66], [90, 6], [180, 110], [292, 26]]], 292 / (habits.length * 2 + 0.4), 7), [habits.length]);
  const left = habits.length - done;
  return (
    <>
      <h2 {...stylex.props(s.viewTitle)}>Tuesday</h2>
      <div role="status" {...stylex.props(s.viewNote)}>
        {left === 0 ? 'All done. See you tomorrow.' : \`\${left} small \${left === 1 ? 'step' : 'steps'} left\`}
      </div>
      <svg viewBox="0 0 300 92" aria-hidden {...stylex.props(s.dayTrail)}>
        <Prints steps={steps} shown={done * 2} scale={0.62} />
      </svg>
      {habits.map(habit => (
        <button key={habit.id} type="button" role="checkbox" aria-checked={habit.isDone} onClick={() => onToggle(habit.id)} {...stylex.props(s.habit)}>
          <span {...stylex.props(s.tick, habit.isDone && s.tickOn)}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
          </span>
          <span>
            <span {...stylex.props(s.habitName)}>{habit.name}</span>
            <span {...stylex.props(s.habitWhen)}>{habit.when}</span>
          </span>
        </button>
      ))}
    </>
  );
}

function Month({done, of}: {done: number; of: number}) {
  const days = [...PAST.slice(1), Math.round((done / of) * 5)];
  return (
    <>
      <h2 {...stylex.props(s.viewTitle)}>Four weeks</h2>
      <div {...stylex.props(s.viewNote)}>Darker means more steps that day</div>
      <div aria-hidden {...stylex.props(s.mini)}>
        {days.map((value, i) => {
          const level = \`\${value * 20}%\`;
          return <span key={i} {...stylex.props(s.miniDay(level))} />;
        })}
      </div>
      <div style={{marginTop: 22}}>
        <div {...stylex.props(s.figure)}>
          <span>Steps taken</span>
          <span {...stylex.props(s.figureBig)}>{days.reduce((sum, value) => sum + value, 0)}</span>
        </div>
        <div {...stylex.props(s.figure)}>
          <span>Days with a step</span>
          <span {...stylex.props(s.figureBig)}>{days.filter(value => value > 0).length}</span>
        </div>
      </div>
    </>
  );
}

function Together({done, of}: {done: number; of: number}) {
  const people = [{id: 'you', name: 'You', done, of, note: done === of ? 'Finished for today' : 'Still walking'}, ...FRIENDS];
  return (
    <>
      <h2 {...stylex.props(s.viewTitle)}>Together</h2>
      <div style={{marginBottom: 14}} {...stylex.props(s.viewNote)}>
        Friends see your steps, not your habits
      </div>
      {people.map(person => (
        <div key={person.id} {...stylex.props(s.friend)}>
          <span aria-hidden {...stylex.props(s.face)}>
            {person.name[0]}
          </span>
          <span>
            <span {...stylex.props(s.habitName)}>{person.name}</span>
            <span {...stylex.props(s.habitWhen)}>{person.note}</span>
          </span>
          <span {...stylex.props(s.strong)}>
            {person.done}/{person.of}
          </span>
        </div>
      ))}
    </>
  );
}

function Phone({habits, onToggle}: {habits: Habit[]; onToggle: (id: string) => void}) {
  const [tab, setTab] = useState<TabId>('today');
  const done = habits.filter(habit => habit.isDone).length;
  return (
    <div role="group" aria-label="Stride on a phone. Try it" {...stylex.props(s.body)}>
      <div {...stylex.props(s.screen)}>
        <div {...stylex.props(s.status)}>
          <span>9:41</span>
          <span {...stylex.props(s.island)} />
          <svg width="26" height="13" viewBox="0 0 26 13" aria-hidden>
            <rect x="0.75" y="0.75" width="21.5" height="11.5" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="3" y="3" width="13" height="7" rx="1.5" fill="currentColor" />
            <path d="M24 4.5v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <div {...stylex.props(s.view)}>
          {tab === 'today' && <Today habits={habits} onToggle={onToggle} />}
          {tab === 'month' && <Month done={done} of={habits.length} />}
          {tab === 'together' && <Together done={done} of={habits.length} />}
        </div>
        <div role="tablist" aria-label="Stride" {...stylex.props(s.tabs)}>
          {TABS.map(item => {
            const isOn = item.id === tab;
            return (
              <button key={item.id} type="button" role="tab" aria-selected={isOn} onClick={() => setTab(item.id)} {...stylex.props(s.tab, isOn && s.tabOn)}>
                <Icon icon={item.icon} size="md" color="inherit" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============= SECTIONS =============

function RestDays() {
  const [missed, setMissed] = useState<number[]>(START_MISSED);
  const toggle = (day: number) => setMissed(now => (now.includes(day) ? now.filter(item => item !== day) : [...now, day]));
  // The first miss in each week is a rest day. A second one ends the streak.
  const isRest = (day: number) => missed.includes(day) && Math.min(...missed.filter(item => Math.floor(item / 7) === Math.floor(day / 7))) === day;
  let ours = 0;
  for (let day = 27; day >= 0; day--) {
    if (missed.includes(day) && !isRest(day)) break;
    ours++;
  }
  let theirs = 0;
  for (let day = 27; day >= 0 && !missed.includes(day); day--) theirs++;
  return (
    <div {...stylex.props(s.month)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Miss a day and keep your streak</h2>
        <p {...stylex.props(s.sub)}>Every week comes with one rest day. Take away some days and see what is left.</p>
        <div aria-live="polite" {...stylex.props(s.scores)}>
          <div>
            <div {...stylex.props(s.score)}>{ours}</div>
            <div>days with Stride</div>
          </div>
          <div>
            <div {...stylex.props(s.score, s.scoreOld)}>{theirs}</div>
            <div {...stylex.props(s.quiet)}>days if every miss counted</div>
          </div>
        </div>
      </div>
      <div role="group" aria-label="Four weeks" {...stylex.props(s.grid)}>
        {WEEKDAYS.map(name => (
          <span key={name} {...stylex.props(s.dayName)}>
            {name}
          </span>
        ))}
        {PAST.map((_, day) => {
          const isMissed = missed.includes(day);
          const isResting = isMissed && isRest(day);
          return (
            <button key={day} type="button" aria-pressed={!isMissed} aria-label={\`\${WEEKDAYS[day % 7]}, week \${Math.floor(day / 7) + 1}: \${isResting ? 'rest day' : isMissed ? 'missed' : 'walked'}\`} onClick={() => toggle(day)} {...stylex.props(s.day, isResting && s.dayRest, isMissed && !isResting && s.dayGone)}>
              {isResting ? (
                'Rest'
              ) : isMissed ? (
                'Missed'
              ) : (
                <svg viewBox="-24 -26 48 48" fill="currentColor" aria-hidden {...stylex.props(s.soles)}>
                  <g transform="translate(-11 4) scale(-0.8 0.8)">
                    <Sole />
                  </g>
                  <g transform="translate(11 -1) scale(0.8)">
                    <Sole />
                  </g>
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Builder({onAdd, onLook}: {onAdd: (name: string, when: string) => void; onLook: () => void}) {
  const [anchor, setAnchor] = useState(0);
  const [step, setStep] = useState(0);
  const [added, setAdded] = useState<string[]>([]);
  const key = \`\${anchor}-\${step}\`;
  const isAdded = added.includes(key);
  const list = (label: string, items: string[], picked: number, onPick: (index: number) => void) => (
    <div role="radiogroup" aria-label={label}>
      {items.map((item, i) => {
        const isOn = i === picked;
        return (
          <button key={item} type="button" role="radio" aria-checked={isOn} onClick={() => onPick(i)} {...stylex.props(s.choice, isOn && s.choiceOn)}>
            {item[0].toUpperCase() + item.slice(1)}
            {isOn && (
              <span {...stylex.props(s.choiceMark)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
  return (
    <div {...stylex.props(s.wrap)}>
      <h2 aria-live="polite" {...stylex.props(s.sentence)}>
        After <span {...stylex.props(s.slot)}>{ANCHORS[anchor]}</span>, I will <span {...stylex.props(s.slot)}>{STEPS[step]}</span>.
      </h2>
      <div {...stylex.props(s.choices)}>
        {list('After', ANCHORS, anchor, setAnchor)}
        {list('I will', STEPS, step, setStep)}
        <div style={{'--color-accent': 'light-dark(#FFFFFF, #3A0718)', '--color-on-accent': 'light-dark(#8E0B33, #FFB3C7)'} as CSSProperties}>
          {isAdded ? (
            <div role="status" {...stylex.props(s.added)}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              It is in the phone
              <Button variant="primary" label="Look" onClick={onLook} />
            </div>
          ) : (
            <Button
              variant="primary"
              label="Put it in the phone"
              onClick={() => {
                onAdd(STEPS[step][0].toUpperCase() + STEPS[step].slice(1), \`After \${ANCHORS[anchor]}\`);
                setAdded(now => [...now, key]);
              }}
              xstyle={s.cta}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function GetApp({inputRef}: {inputRef: RefObject<HTMLInputElement | null>}) {
  const [kind, setKind] = useState('iPhone');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  return (
    <div {...stylex.props(s.getForm)}>
      <SegmentedControl label="Your phone" layout="fill" value={kind} onChange={setKind}>
        <SegmentedControlItem value="iPhone" label="iPhone" />
        <SegmentedControlItem value="Android" label="Android" />
      </SegmentedControl>
      {isSent ? (
        <div role="status" {...stylex.props(s.added)}>
          <Icon icon={CheckIcon} size="sm" color="inherit" />
          The {kind} link is on its way to {email.trim()}
        </div>
      ) : (
        <form
          noValidate
          onSubmit={event => {
            event.preventDefault();
            if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setSent(true);
            else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
          }}
          {...stylex.props(s.form)}>
          <div {...stylex.props(s.grow)}>
            <TextInput
              ref={inputRef}
              type="email"
              label="Email"
              isLabelHidden
              placeholder="you@home.com"
              value={email}
              onChange={value => {
                setEmail(value);
                setError('');
              }}
              status={error ? {type: 'error', message: error} : undefined}
              controlStyle={{height: 48}}
              width="100%"
            />
          </div>
          <Button type="submit" variant="primary" label="Send the link" xstyle={s.cta} />
        </form>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function MobileAppLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [habits, setHabits] = useState(HABITS);
  const heroRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const restRef = useRef<HTMLElement>(null);
  const buildRef = useRef<HTMLElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const trail = useMemo(() => walkAlong(HERO_PATH, 46, 17), []);
  const strip = useMemo(() => walkAlong(STRIP_PATH, 30, 12), []);
  const walk = useMemo(() => walkAlong(WALK_PATH, 40, 14), []);
  const share = habits.filter(habit => habit.isDone).length / habits.length;
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Rest days', onClick: () => go(restRef)},
    {label: 'Build a habit', onClick: () => go(buildRef)},
  ];
  const get = () => {
    emailRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    emailRef.current?.focus({preventScroll: true});
  };
  const toggle = (id: string) => setHabits(now => now.map(habit => (habit.id === id ? {...habit, isDone: !habit.isDone} : habit)));
  const add = (name: string, when: string) => setHabits(now => [{id: \`\${name}-\${when}\`, name, when, isDone: false}, ...now]);

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <StrideMark />
                Stride
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Get the app" onClick={get} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={heroRef} {...stylex.props(s.hero)}>
                <svg viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.trail)}>
                  <Prints steps={trail} shown={Math.round(8 + share * (trail.length - 8))} scale={0.95} />
                </svg>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div {...stylex.props(s.words)}>
                    <h1 {...stylex.props(s.headline)}>Make it so small you can’t skip it</h1>
                    <p {...stylex.props(s.lede)}>One page. One lap of the block. Stride turns tiny habits into a long walk. Tick one off and see.</p>
                    <div {...stylex.props(s.heroFoot)}>
                      <Button variant="primary" label="Get the app" onClick={get} xstyle={s.cta} />
                      <span>Free for five habits</span>
                    </div>
                  </div>
                  <div ref={phoneRef} style={{display: 'grid'}}>
                    <Phone habits={habits} onToggle={toggle} />
                  </div>
                </div>
                <svg viewBox="0 0 390 132" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.strip)}>
                  <Prints steps={strip} shown={Math.round(1 + share * (strip.length - 1))} scale={0.74} />
                </svg>
              </section>

              <section ref={restRef} {...stylex.props(s.wrap, s.section)}>
                <RestDays />
              </section>

              <section ref={buildRef} aria-label="Build a habit" {...stylex.props(s.build)}>
                <Builder onAdd={add} onLook={() => phoneRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'})} />
              </section>

              <section aria-label="What people say" {...stylex.props(s.wrap, s.section, s.quotes)}>
                <figure style={{margin: 0}}>
                  <blockquote {...stylex.props(s.quoteBig)}>{QUOTES[0].text}</blockquote>
                  <figcaption {...stylex.props(s.who)}>{QUOTES[0].who}</figcaption>
                </figure>
                <div {...stylex.props(s.quoteCol)}>
                  {QUOTES.slice(1).map(quote => (
                    <figure key={quote.who} style={{margin: 0}}>
                      <blockquote {...stylex.props(s.quoteSmall)}>{quote.text}</blockquote>
                      <figcaption {...stylex.props(s.who)}>{quote.who}</figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            </main>

            <footer {...stylex.props(s.get)}>
              <div {...stylex.props(s.wrap, s.getIn)}>
                <div>
                  <h2 {...stylex.props(s.h2)}>Take the first step</h2>
                  <p {...stylex.props(s.sub, s.onPink)}>Free for five habits. $3 a month for as many as you like, and you can share that with one person.</p>
                </div>
                <GetApp inputRef={emailRef} />
              </div>
              <svg viewBox={isPhone ? '0 0 520 150' : '0 0 1440 150'} preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.walk)}>
                <Prints steps={walk} shown={walk.length} scale={0.8} />
              </svg>
              <div {...stylex.props(s.wrap, s.foot)}>
                <span>We never sell or share what you track.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Help', 'Privacy', 'Press', 'Jobs'].map(link => (
                    <a key={link} href="#mobile-app-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};