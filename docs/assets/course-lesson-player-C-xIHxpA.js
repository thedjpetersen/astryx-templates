var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Course Lesson Player: a TypeScript course whose lesson is a machine you can
 * run. Three values fall through a function's checks, line by line, and you can
 * take a check away to see what breaks.
 *
 * Frame: LayoutHeader (course, progress, lessons on small screens) |
 * LayoutContent: a 304 lesson rail and one 880 reading column that holds the
 * stage, the exercise, notes and the way to the next lesson.
 *
 * On the stage one number, \`step\`, drives the lit line of code, where every
 * value is, what the variable can still be, and the sentence below. The steps
 * themselves are worked out from which checks are switched on. The exercise
 * runs real functions, so a wrong answer fails for its own real reason.
 *
 * Responsive contract:
 * - >=1080px: rail | lesson.
 * - <1080px: the rail moves into a Drawer.
 * - <=700px: the code sits above the machine instead of beside it.
 *
 * Container policy: the stage is the one drawn surface. The rest is text on the
 * page.
 *
 * Color policy: tokens for chrome. Blue is always text, amber is always a
 * number, and an empty ring is always null.
 *
 * Fixture policy: fixed lessons and progress. No clocks, randomness, or network
 * assets.
 */

import {useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon, ListIcon, LockIcon, PauseIcon, PlayIcon, RotateCcwIcon, SkipBackIcon, SkipForwardIcon, XIcon} from 'lucide-react';

// ============= THE COURSE =============

interface Lesson {
  id: string;
  name: string;
  minutes: number;
  idea: string;
  code: string;
}

interface Module {
  name: string;
  /** Lessons that must be done before this opens. */
  needs?: number;
  lessons: Lesson[];
}

const lesson = (id: string, name: string, minutes: number, idea: string, code: string): Lesson => ({id, name, minutes, idea, code});

const MODULES: Module[] = [
  {
    name: 'First steps',
    lessons: [
      lesson('why', 'Why types', 4, 'A type is a promise about a value. TypeScript checks the promise before your code ever runs.', 'let age: number = 31;\\nage = "thirty-one"; // error, that is a string'),
      lesson('basics', 'Text and numbers', 6, 'Most values are strings, numbers or booleans. You rarely have to write the type, because TypeScript reads it from the value.', 'const city = "Lisbon";  // string\\nconst trams = 6;        // number\\nconst isOpen = true;    // boolean'),
      lesson('arrays', 'Lists', 7, 'Put square brackets after a type to say there are many of them.', 'const stops: string[] = ["Rossio", "Graça"];\\nstops.push(28); // error, 28 is a number'),
      lesson('objects', 'Objects', 8, 'Describe an object by naming each part and saying what it holds.', 'const tram: { line: number; name: string } = {\\n  line: 28,\\n  name: "Graça",\\n};'),
      lesson('functions', 'Functions', 7, 'Say what goes in. TypeScript works out what comes back.', 'function minutes(stops: number) {\\n  return stops * 3;\\n}\\nminutes("four"); // error'),
    ],
  },
  {
    name: 'Putting types together',
    lessons: [
      lesson('unions', 'This or that', 8, 'A bar between two types means the value could be either one.', 'let seat: string | number;\\nseat = "4A";\\nseat = 12;'),
      lesson('literals', 'Exact values', 6, 'A type can be one exact word. Join a few and only those words are allowed.', 'type Size = "small" | "large";\\nconst cup: Size = "medium"; // error'),
      lesson('optional', 'Maybe there', 7, 'A question mark says a part can be missing.', 'type Trip = { to: string; note?: string };\\nconst trip: Trip = { to: "Porto" };'),
      lesson('aliases', 'Naming a type', 5, 'Give a type a name once you need it twice.', 'type Stop = { name: string; zone: number };\\nconst first: Stop = { name: "Rossio", zone: 1 };'),
      lesson('interfaces', 'Interfaces', 8, 'An interface names the shape of an object, and other interfaces can add to it.', 'interface Stop { name: string }\\ninterface Station extends Stop { platforms: number }'),
    ],
  },
  {
    name: 'Working out the type',
    lessons: [
      lesson('narrowing', 'Narrowing', 9, 'Every check rules something out, and TypeScript keeps track.', ''),
      lesson('in', 'Asking what it has', 6, 'Check whether an object has a part, and TypeScript knows which kind of object it is.', 'type Bus = { doors: number };\\ntype Boat = { decks: number };\\n\\nfunction size(it: Bus | Boat) {\\n  return "decks" in it ? it.decks : it.doors;\\n}'),
      lesson('guards', 'Your own checks', 8, 'A function can be the check. Its return type says what a yes means.', 'function isText(x: unknown): x is string {\\n  return typeof x === "string";\\n}'),
      lesson('never', 'Nothing left', 7, 'When every case is ruled out the type is never. Use that to catch a case you forgot.', 'type Light = "red" | "green";\\nfunction go(light: Light) {\\n  if (light === "red") return false;\\n  if (light === "green") return true;\\n  const missed: never = light;\\n  return missed;\\n}'),
    ],
  },
  {
    name: 'Types you can reuse',
    lessons: [
      lesson('generics', 'Generics', 10, 'Leave a blank for the type and let each call fill it in.', 'function first<T>(items: T[]) {\\n  return items[0];\\n}\\nconst stop = first(["Rossio"]); // string'),
      lesson('limits', 'Limits on the blank', 9, 'Say what the blank must have, so you can use it inside.', 'function longest<T extends { length: number }>(a: T, b: T) {\\n  return a.length > b.length ? a : b;\\n}'),
      lesson('keyof', 'The names of the parts', 7, 'keyof turns the parts of an object into a type of their names.', 'type Stop = { name: string; zone: number };\\ntype Part = keyof Stop; // "name" | "zone"'),
      lesson('mapped', 'Changing every part', 9, 'Go through each part of a type and build a new one.', 'type Draft<T> = {\\n  [K in keyof T]?: T[K];\\n};'),
      lesson('utility', 'Ready-made helpers', 8, 'TypeScript comes with the most common changes already written.', 'type Stop = { name: string; zone: number };\\ntype Draft = Partial<Stop>;\\ntype Label = Pick<Stop, "name">;'),
    ],
  },
  {
    name: 'In a real project',
    needs: 16,
    lessons: [
      lesson('errors', 'Reading the errors', 6, 'Read the last line first. It names the part that does not fit.', '// Type "string" is not assignable to type "number".'),
      lesson('config', 'Project settings', 8, 'Turn strict on at the start. It is much harder to add later.', '{\\n  "compilerOptions": { "strict": true }\\n}'),
      lesson('api', 'Data from a server', 11, 'Nobody checks data from outside for you, so start from unknown.', 'const data: unknown = await reply.json();'),
      lesson('moving', 'Moving from JavaScript', 9, 'Rename one file at a time and let the rest wait.', '{\\n  "compilerOptions": { "allowJs": true }\\n}'),
      lesson('final', 'Build a trip planner', 25, 'Everything so far, in one small app.', 'type Trip = { from: Stop; to: Stop; minutes: number };'),
    ],
  },
];

const LESSONS = MODULES.flatMap(module => module.lessons);
const START_DONE = LESSONS.slice(0, 10).map(entry => entry.id);

function lockedBy(lessonId: string, done: string[]): number {
  const module = MODULES.find(entry => entry.lessons.some(item => item.id === lessonId));
  return module?.needs && done.length < module.needs ? module.needs - done.length : 0;
}

// ============= THE MACHINE =============

type ValueId = 'text' | 'number' | 'nothing';
type LineId = 'sig' | 'ifnull' | 'retnull' | 'endnull' | 'iftext' | 'rettext' | 'endtext' | 'last' | 'close';

interface Checks {
  hasNull: boolean;
  hasText: boolean;
}

interface Stop {
  line: LineId;
  can: ValueId[];
  say: string;
}

const VALUE_TYPES: Record<ValueId, string> = {text: 'string', number: 'number', nothing: 'null'};
const VALUES: ValueId[] = ['nothing', 'text', 'number'];

/** The steps a run goes through, given which checks are in the function. */
function stopsFor({hasNull, hasText}: Checks): Stop[] {
  const stops: Stop[] = [{line: 'sig', can: ['text', 'number', 'nothing'], say: 'Anything can come in. id might be a string, a number or null.'}];
  if (hasNull) {
    stops.push({line: 'ifnull', can: ['text', 'number', 'nothing'], say: 'The first check asks one question. Is it null?'});
    stops.push({line: 'retnull', can: ['nothing'], say: 'In here the answer was yes, so id can only be null. The function ends.'});
  }
  if (hasText) {
    const can: ValueId[] = hasNull ? ['text', 'number'] : ['text', 'number', 'nothing'];
    stops.push({line: 'iftext', can, say: hasNull ? 'Past that check null is gone. Now we ask if it is a string.' : 'Nobody asked about null, so it is still possible. Now we ask if it is a string.'});
    stops.push({line: 'rettext', can: ['text'], say: 'In here id is a string, so trim() is safe.'});
  }
  const left: ValueId[] = VALUES.filter(value => !(value === 'nothing' && hasNull) && !(value === 'text' && hasText));
  const say =
    hasNull && hasText
      ? 'Only the number is left. TypeScript worked that out, so toFixed() is allowed.'
      : hasNull
        ? 'The string got this far too. Strings have no toFixed(), so this would crash.'
        : hasText
          ? 'null got this far too. It has no toFixed(), so this would crash.'
          : 'All three got this far. Only the number has toFixed(), so this would crash.';
  stops.push({line: 'last', can: left, say});
  return stops;
}

interface CodeLine {
  id: LineId;
  text: string;
  isWrong?: boolean;
}

function codeFor({hasNull, hasText}: Checks): CodeLine[] {
  const lines: CodeLine[] = [{id: 'sig', text: 'function label(id: string | number | null) {'}];
  if (hasNull) lines.push({id: 'ifnull', text: '  if (id === null) {'}, {id: 'retnull', text: '    return "No id";'}, {id: 'endnull', text: '  }'});
  if (hasText) lines.push({id: 'iftext', text: '  if (typeof id === "string") {'}, {id: 'rettext', text: '    return id.trim();'}, {id: 'endtext', text: '  }'});
  lines.push({id: 'last', text: '  return id.toFixed(0);', isWrong: !(hasNull && hasText)}, {id: 'close', text: '}'});
  return lines;
}

const PIPE_X = 118;
const EXIT_X = 316;
const GATE_NULL = 128;
const GATE_TEXT = 232;
const TRAY_Y = 342;

/** Where a value is at a given step. */
function placeOf(value: ValueId, stops: Stop[], step: number): {x: number; y: number} {
  const last = stops[stops.length - 1].can;
  const seen = stops.slice(0, step + 1).map(stop => stop.line);
  const now = stops[step].line;
  if (value === 'nothing' && seen.includes('retnull')) return {x: EXIT_X, y: GATE_NULL};
  if (value === 'text' && seen.includes('rettext')) return {x: EXIT_X, y: GATE_TEXT};
  const inTray = () => ({x: PIPE_X + (last.indexOf(value) - (last.length - 1) / 2) * 46, y: TRAY_Y});
  if (now === 'last') return inTray();
  if (now === 'sig') return {x: PIPE_X, y: value === 'nothing' ? 98 : value === 'text' ? 58 : 18};
  if (now === 'ifnull' || now === 'retnull') return {x: PIPE_X, y: value === 'nothing' ? GATE_NULL : value === 'text' ? GATE_NULL - 40 : GATE_NULL - 80};
  // At the second check. A null nobody asked about has already dropped through.
  if (value === 'nothing') return inTray();
  return {x: PIPE_X, y: value === 'text' ? GATE_TEXT : GATE_TEXT - 40};
}

// ============= STYLES =============

const PALETTE = {
  '--cl-text': 'light-dark(#2463EB, #7EA6FF)',
  '--cl-text-soft': 'light-dark(#DCE7FF, #22335E)',
  '--cl-number': 'light-dark(#B35A00, #FFB35C)',
  '--cl-number-fill': 'light-dark(#FFA32B, #F29A2E)',
  '--cl-number-soft': 'light-dark(#FFEBCF, #4A3214)',
  '--cl-null': 'light-dark(#5B6474, #A8B1C2)',
  '--cl-kw': 'light-dark(#7A2BC2, #CDA2FF)',
  '--cl-text-fill': 'light-dark(#2463EB, #4C82FF)',
  '--cl-stage': 'light-dark(#EEF1F8, #171A22)',
  '--cl-pipe': 'light-dark(#FFFFFF, #2A2F3C)',
  '--cl-edge': 'light-dark(#C9D1E2, #434B5E)',
  '--cl-lit': 'light-dark(#FFFFFF, #2B3140)',
  '--cl-good': 'light-dark(#14784A, #67D79B)',
  '--cl-bad': 'light-dark(#C5221F, #FF8F86)',
  '--cl-bad-soft': 'light-dark(#FCE3E1, #4A201D)',
  '--color-background-body': 'light-dark(#FFFFFF, #0F1116)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0F1116)',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const NO_RAIL = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 700px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 16, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, minWidth: 0},
  titleText: {fontSize: 16, lineHeight: '22px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  titleRest: {display: {default: 'inline', [PHONE]: 'none'}},
  progress: {display: {default: 'block', [PHONE]: 'none'}, width: 220},

  frame: {display: 'grid', height: '100%', gridTemplateColumns: {default: '304px minmax(0, 1fr)', [NO_RAIL]: 'minmax(0, 1fr)'}},
  railBox: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', paddingBlock: 20, paddingInline: 14, borderInlineEndWidth: '1px', borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)'},

  // ---- lesson rail ----
  module: {marginBlockEnd: 22},
  moduleName: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 10, paddingBlockEnd: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  moduleCount: {marginInlineStart: 'auto', fontWeight: 400, fontSize: 13, color: 'var(--color-text-secondary)'},
  moduleNote: {margin: 0, paddingInline: 10, paddingBlockEnd: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  lessonRow: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    width: '100%',
    minHeight: 34,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': 'var(--color-overlay-hover)'},
    color: {default: 'var(--color-text-primary)', ':disabled': 'var(--color-text-disabled)'},
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  lessonOn: {backgroundColor: {default: 'var(--color-overlay-pressed)', ':hover:not(:disabled)': 'var(--color-overlay-pressed)'}, fontWeight: 600},
  thread: {position: 'absolute', insetInlineStart: 19, insetBlockStart: -8, height: 16, width: 2, backgroundColor: 'var(--color-border-emphasized)'},
  threadDone: {backgroundColor: 'var(--cl-good)'},
  dot: {position: 'relative', display: 'grid', placeItems: 'center', width: 20, height: 20},
  lessonTime: {fontSize: 13, fontWeight: 400, color: 'var(--color-text-secondary)'},

  // ---- reading column ----
  scroller: {height: '100%', overflowY: 'auto', minWidth: 0},
  column: {maxWidth: 880, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: {default: 32, [PHONE]: 20}, paddingBlockEnd: 56},
  h1: {margin: 0, fontSize: {default: 34, [PHONE]: 28}, lineHeight: {default: '42px', [PHONE]: '34px'}, fontWeight: 600, letterSpacing: '-0.025em'},
  lede: {margin: 0, marginBlockStart: 4, fontSize: 18, lineHeight: '27px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- stage ----
  stage: {marginBlockStart: 24, borderRadius: {default: 22, [PHONE]: 16}, overflow: 'hidden', backgroundColor: 'var(--cl-stage)', marginInline: {default: 0, [PHONE]: -8}},
  stageTop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 380px', [PHONE]: 'minmax(0, 1fr)'}, alignItems: 'center'},
  code: {margin: 0, paddingBlock: {default: 24, [PHONE]: 18}, paddingInlineStart: {default: 18, [PHONE]: 8}, paddingInlineEnd: {default: 0, [PHONE]: 8}, fontFamily: 'var(--font-family-code)', fontSize: {default: 14, [PHONE]: 12.5}, lineHeight: {default: '30px', [PHONE]: '26px'}, whiteSpace: 'pre', overflowX: 'auto'},
  codeLine: {display: 'block', width: 'max-content', minWidth: '100%', boxSizing: 'border-box', paddingInline: 12, borderRadius: 9, transitionProperty: 'background-color', transitionDuration: {default: '0.25s', [REDUCED]: '0s'}},
  codeLit: {backgroundColor: 'var(--cl-lit)', boxShadow: 'var(--shadow-low)'},
  codeLitBad: {backgroundColor: 'var(--cl-bad-soft)'},
  squiggle: {textDecorationLine: 'underline', textDecorationStyle: 'wavy', textDecorationColor: 'var(--cl-bad)', textUnderlineOffset: '4px', textDecorationThickness: '1.5px'},
  tokenWord: {color: 'var(--cl-kw)'},
  tokenText: {color: 'var(--cl-text)'},
  tokenNumber: {color: 'var(--cl-number)'},
  tokenNull: {color: 'var(--cl-null)', fontWeight: 600},
  tokenNote: {color: 'var(--color-text-secondary)'},

  machine: {display: 'block', width: '100%', maxWidth: 420, marginInline: 'auto', height: 'auto'},
  value: {transitionProperty: 'transform', transitionDuration: {default: '0.7s', [REDUCED]: '0s'}, transitionTimingFunction: 'cubic-bezier(0.45, 0.05, 0.25, 1)'},
  valueAt: (x: number, y: number) => ({transform: \`translate(\${x}px, \${y}px)\`}),
  svgCode: {fontFamily: 'var(--font-family-code)', fontSize: 13, fontWeight: 600},
  svgWord: {fontFamily: 'var(--font-family-body)', fontSize: 13, fontWeight: 600},

  caption: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, rowGap: 10, paddingInline: {default: 30, [PHONE]: 20}, paddingBlockEnd: 18, minHeight: {default: 48, [PHONE]: 84}},
  say: {margin: 0, flexGrow: 1, flexBasis: {default: 380, [PHONE]: '100%'}, fontSize: 17, lineHeight: '25px', textWrap: 'pretty'},
  can: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: '24px', whiteSpace: 'nowrap'},
  chip: {paddingInline: 9, borderRadius: 7, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '24px', fontWeight: 600, transitionProperty: 'opacity', transitionDuration: '0.25s'},
  chipText: {backgroundColor: 'var(--cl-text-soft)', color: 'var(--cl-text)'},
  chipNumber: {backgroundColor: 'var(--cl-number-soft)', color: 'var(--cl-number)'},
  chipNull: {boxShadow: 'inset 0 0 0 1.5px var(--cl-null)', color: 'var(--cl-null)'},
  chipGone: {opacity: 0.32, textDecorationLine: 'line-through'},

  controls: {display: 'flex', alignItems: 'center', gap: 6, paddingInline: {default: 22, [PHONE]: 12}, paddingBlock: 10, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--cl-edge)'},
  track: {display: 'flex', flexGrow: 1, gap: 4, marginInline: 8},
  seg: {position: 'relative', flexGrow: 1, height: 28, padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  segBar: {position: 'absolute', insetInline: 0, insetBlockStart: 11, height: 6, borderRadius: 3, backgroundColor: 'var(--cl-edge)'},
  segOn: {backgroundColor: 'var(--color-accent)'},
  checks: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 26, rowGap: 10, marginBlockStart: 16},
  checksAsk: {flexGrow: 1, fontSize: 15, lineHeight: '22px'},

  // ---- plain lesson ----
  plain: {marginBlockStart: 24, paddingBlock: 22, paddingInline: {default: 26, [PHONE]: 16}, borderRadius: 18, backgroundColor: 'var(--cl-stage)'},
  plainCode: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: {default: 15, [PHONE]: 13}, lineHeight: {default: '28px', [PHONE]: '24px'}, whiteSpace: 'pre', overflowX: 'auto'},

  // ---- exercise ----
  section: {marginBlockStart: 48},
  h2: {margin: 0, fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.015em'},
  task: {margin: 0, marginBlockStart: 4, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  bench: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: 28, rowGap: 20, marginBlockStart: 18, alignItems: 'start'},
  slotCode: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: {default: 14, [PHONE]: 13}, lineHeight: '28px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  slot: {display: 'block', marginBlock: 4, marginInlineStart: '2ch', paddingInline: 10, borderRadius: 8, backgroundColor: 'var(--cl-stage)'},
  slotEmpty: {color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 1.5px var(--cl-edge)'},
  slotGood: {boxShadow: 'inset 0 0 0 2px var(--cl-good)'},
  slotBad: {boxShadow: 'inset 0 0 0 2px var(--cl-bad)'},
  choices: {display: 'grid', gap: 8},
  choice: {
    minHeight: 42,
    paddingInline: 13,
    paddingBlock: 9,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13.5,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  choiceOn: {borderColor: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  runRow: {display: 'flex', alignItems: 'center', gap: 14, marginBlockStart: 18, flexWrap: 'wrap'},
  verdict: {fontSize: 15, lineHeight: '22px', flexGrow: 1, flexBasis: 220},
  results: {marginBlockStart: 14, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  result: {display: 'grid', gridTemplateColumns: {default: '26px minmax(0, 1fr) minmax(0, 1.5fr)', [PHONE]: '26px minmax(0, 1fr)'}, columnGap: 10, alignItems: 'center', minHeight: 42, paddingBlock: 6, boxSizing: 'border-box', borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  resultCall: {fontFamily: 'var(--font-family-code)'},
  resultGot: {gridColumn: {default: 'auto', [PHONE]: 2}},
  good: {color: 'var(--cl-good)'},
  bad: {color: 'var(--cl-bad)'},
  mono: {fontFamily: 'var(--font-family-code)'},

  // ---- notes and end ----
  noteForm: {display: 'flex', alignItems: 'flex-end', gap: 8, marginBlockStart: 14, maxWidth: 620},
  noteInput: {flexGrow: 1, minWidth: 0},
  notes: {display: 'grid', gap: 2, margin: 0, marginBlockStart: 10, padding: 0, listStyle: 'none', maxWidth: 620},
  note: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 36, fontSize: 15, lineHeight: '22px'},
  noteAt: {flexShrink: 0, height: 24, paddingInline: 9, borderWidth: 0, borderRadius: 7, backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-overlay-pressed)'}, color: 'var(--color-text-primary)', fontFamily: 'inherit', fontSize: 13, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  noteWords: {flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'},
  end: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 48, paddingBlockStart: 20, borderBlockStartWidth: '1px', borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
});

// ============= CODE COLORING =============

const TOKEN = /(\\/\\/.*$)|("[^"]*")|\\b(\\d+)\\b|\\b(string)\\b|\\b(number)\\b|\\b(null|undefined)\\b|\\b(function|return|if|typeof|const|let|type|interface|extends|keyof|in|is|unknown|never|await|boolean)\\b/gm;

type WordKind = 'note' | 'text' | 'number' | 'null' | 'word';

function kindOf(match: RegExpMatchArray): WordKind {
  if (match[1]) return 'note';
  if (match[2] ?? match[4]) return 'text';
  if (match[3] ?? match[5]) return 'number';
  return match[6] ? 'null' : 'word';
}

function Word({kind, children}: {kind: WordKind; children: ReactNode}) {
  return <span {...stylex.props(s.tokenWord, kind === 'note' && s.tokenNote, kind === 'text' && s.tokenText, kind === 'number' && s.tokenNumber, kind === 'null' && s.tokenNull)}>{children}</span>;
}

/** Colors words by what they mean in this lesson: text blue, numbers amber. */
function colored(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const match of code.matchAll(TOKEN)) {
    const start = match.index;
    if (start > at) out.push(code.slice(at, start));
    out.push(
      <Word key={start} kind={kindOf(match)}>
        {match[0]}
      </Word>,
    );
    at = start + match[0].length;
  }
  out.push(code.slice(at));
  return out;
}

// ============= DRAWING THE MACHINE =============

function ValueShape({value, isStuck}: {value: ValueId; isStuck: boolean}) {
  return (
    <>
      {value === 'text' && <circle r="18" fill="var(--cl-text-fill)" />}
      {value === 'number' && <rect x="-17" y="-17" width="34" height="34" rx="9" fill="var(--cl-number-fill)" />}
      {value === 'nothing' && <circle r="17" fill="var(--cl-pipe)" stroke="var(--cl-null)" strokeWidth="2.5" strokeDasharray="5 4" />}
      <text y="4.5" textAnchor="middle" fill={value === 'text' ? '#FFFFFF' : value === 'number' ? '#2B1700' : 'var(--cl-null)'} {...stylex.props(s.svgWord)}>
        {value === 'text' ? '“a”' : value === 'number' ? '42' : 'null'}
      </text>
      {isStuck && (
        <g transform="translate(15 -16)">
          <circle r="9" fill="var(--cl-bad)" stroke="var(--cl-stage)" strokeWidth="2" />
          <path d="M0-4v4.6M0 3.7v.1" stroke="var(--cl-stage)" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </>
  );
}

function Travelling({x, y, children}: {x: number; y: number; children: ReactNode}) {
  return <g {...stylex.props(s.value, s.valueAt(x, y))}>{children}</g>;
}

function Machine({checks, stops, step}: {checks: Checks; stops: Stop[]; step: number}) {
  const {line} = stops[step];
  const isWrong = !(checks.hasNull && checks.hasText);
  const isLast = line === 'last';
  const branches = [
    {isOn: checks.hasNull, y: GATE_NULL, ask: 'null?', out: '"No id"', isLit: line === 'ifnull' || line === 'retnull'},
    {isOn: checks.hasText, y: GATE_TEXT, ask: 'string?', out: 'id.trim()', isLit: line === 'iftext' || line === 'rettext'},
  ];
  const lanes = branches.filter(branch => branch.isOn);
  return (
    <svg viewBox="0 0 380 404" role="img" aria-label={\`The values that can reach this line: \${stops[step].can.map(value => VALUE_TYPES[value]).join(', ')}\`} {...stylex.props(s.machine)}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[
          {width: 54, color: 'var(--cl-edge)'},
          {width: 50, color: 'var(--cl-pipe)'},
        ].map(pass => (
          <g key={pass.width} stroke={pass.color} strokeWidth={pass.width}>
            <path d={\`M\${PIPE_X} -40V\${TRAY_Y}\`} />
            {lanes.map(lane => (
              <path key={lane.y} d={\`M\${PIPE_X} \${lane.y}H\${EXIT_X}\`} />
            ))}
            <path d={\`M\${PIPE_X - 46} \${TRAY_Y}H\${PIPE_X + 46}\`} />
          </g>
        ))}
      </g>
      {isLast && <rect x={PIPE_X - 73} y={TRAY_Y - 27} width="146" height="54" rx="27" fill={isWrong ? 'var(--cl-bad-soft)' : 'none'} stroke={isWrong ? 'var(--cl-bad)' : 'var(--cl-good)'} strokeWidth="2.5" />}
      {lanes.map(lane => (
        <g key={lane.y}>
          <path d={\`M\${PIPE_X + 26} \${lane.y - 25}v50\`} stroke={lane.isLit ? 'var(--color-accent)' : 'var(--cl-edge)'} strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" />
          <text x={PIPE_X + 98} y={lane.y - 36} textAnchor="middle" fill={lane.isLit ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'} {...stylex.props(s.svgWord)}>
            {lane.ask}
          </text>
          <text x={EXIT_X} y={lane.y + 46} textAnchor="middle" fill="var(--color-text-secondary)" {...stylex.props(s.svgCode)}>
            {lane.out}
          </text>
        </g>
      ))}
      <text x={PIPE_X + 84} y={TRAY_Y + 5} fill={isLast && isWrong ? 'var(--cl-bad)' : 'var(--color-text-secondary)'} {...stylex.props(s.svgCode)}>
        id.toFixed(0)
      </text>
      {VALUES.map(value => (
        <Travelling key={value} {...placeOf(value, stops, step)}>
          <ValueShape value={value} isStuck={isLast && value !== 'number' && stops[step].can.includes(value)} />
        </Travelling>
      ))}
    </svg>
  );
}

// ============= THE STAGE =============

function Chip({value, isGone}: {value: ValueId; isGone: boolean}) {
  return <span {...stylex.props(s.chip, value === 'text' && s.chipText, value === 'number' && s.chipNumber, value === 'nothing' && s.chipNull, isGone && s.chipGone)}>{VALUE_TYPES[value]}</span>;
}

interface StageProps {
  step: number;
  onStep: (step: number) => void;
  checks: Checks;
  onChecks: (checks: Checks) => void;
}

function Stage({step: wanted, onStep, checks, onChecks}: StageProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const stops = useMemo(() => stopsFor(checks), [checks]);
  const lines = useMemo(() => codeFor(checks), [checks]);
  const step = Math.min(wanted, stops.length - 1);
  const stop = stops[step];
  const isAtEnd = step === stops.length - 1;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      if (isAtEnd) setIsPlaying(false);
      else onStep(step + 1);
    }, 2400);
    return () => clearTimeout(timer);
  }, [isPlaying, isAtEnd, step, onStep]);

  const go = (next: number) => {
    setIsPlaying(false);
    onStep(Math.max(0, Math.min(stops.length - 1, next)));
  };
  const change = (patch: Partial<Checks>) => {
    const next = {...checks, ...patch};
    onChecks(next);
    // Go straight to the last line, where the missing check shows.
    go(stopsFor(next).length - 1);
  };

  return (
    <>
      <div {...stylex.props(s.stage)}>
        <div {...stylex.props(s.stageTop)}>
          <pre {...stylex.props(s.code)}>
            {lines.map(entry => {
              const isLit = entry.id === stop.line;
              const lead = entry.text.length - entry.text.trimStart().length;
              return (
                <span key={entry.id} aria-current={isLit ? 'step' : undefined} {...stylex.props(s.codeLine, isLit && s.codeLit, isLit && entry.isWrong && s.codeLitBad)}>
                  {entry.text.slice(0, lead)}
                  <span {...stylex.props(entry.isWrong && s.squiggle)}>{colored(entry.text.slice(lead))}</span>
                </span>
              );
            })}
          </pre>
          <Machine checks={checks} stops={stops} step={step} />
        </div>
        <div {...stylex.props(s.caption)}>
          <p aria-live="polite" {...stylex.props(s.say)}>
            {stop.say}
          </p>
          <div {...stylex.props(s.can)}>
            {(['text', 'number', 'nothing'] as ValueId[]).map(value => (
              <Chip key={value} value={value} isGone={!stop.can.includes(value)} />
            ))}
          </div>
        </div>
        <div {...stylex.props(s.controls)}>
          <IconButton label="Step back" variant="ghost" icon={<Icon icon={SkipBackIcon} size="sm" />} isDisabled={step === 0} onClick={() => go(step - 1)} />
          <IconButton
            label={isPlaying ? 'Pause' : isAtEnd ? 'Play again' : 'Play'}
            variant="primary"
            size="lg"
            icon={<Icon icon={isPlaying ? PauseIcon : isAtEnd ? RotateCcwIcon : PlayIcon} size="sm" color="inherit" />}
            onClick={() => {
              if (!isPlaying && isAtEnd) onStep(0);
              setIsPlaying(!isPlaying);
            }}
          />
          <IconButton label="Step forward" variant="ghost" icon={<Icon icon={SkipForwardIcon} size="sm" />} isDisabled={isAtEnd} onClick={() => go(step + 1)} />
          <div role="group" aria-label="Steps" {...stylex.props(s.track)}>
            {stops.map((entry, index) => (
              <button key={entry.line} type="button" aria-label={\`Step \${index + 1}\`} aria-current={index === step ? 'step' : undefined} onClick={() => go(index)} {...stylex.props(s.seg)}>
                <span {...stylex.props(s.segBar, index <= step && s.segOn)} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div {...stylex.props(s.checks)}>
        <span {...stylex.props(s.checksAsk)}>Take a check away and see what gets through.</span>
        <Switch label="Check for null" value={checks.hasNull} onChange={hasNull => change({hasNull})} />
        <Switch label="Check for a string" value={checks.hasText} onChange={hasText => change({hasText})} />
      </div>
    </>
  );
}

// ============= THE EXERCISE =============

type Shout = (word: string | undefined) => unknown;

const CHOICES: {id: string; code: string; run: Shout; why: string}[] = [
  {
    id: 'log',
    code: 'if (word === undefined) console.log("none");',
    run: word => (word as string).toUpperCase() + '!',
    why: 'It notices the problem, then carries on into it. The check has to stop the function.',
  },
  {
    id: 'falsy',
    code: 'if (!word) return "";',
    run: word => (!word ? '' : word.toUpperCase() + '!'),
    why: 'Close. An empty string also counts as "not", so shout("") is caught too.',
  },
  {
    id: 'right',
    code: 'if (word === undefined) return "";',
    run: word => (word === undefined ? '' : word.toUpperCase() + '!'),
    why: 'That is it. After this line word can only be a string.',
  },
  {
    id: 'bang',
    code: 'word = word!;',
    run: word => (word as string).toUpperCase() + '!',
    why: 'The ! only tells TypeScript to be quiet. The value is still undefined.',
  },
];

const CASES: {input: string | undefined; expected: string}[] = [
  {input: 'hi', expected: 'HI!'},
  {input: '', expected: '!'},
  {input: undefined, expected: ''},
];

interface Outcome {
  call: string;
  got: string;
  expected: string;
  isRight: boolean;
}

function runCases(run: Shout): Outcome[] {
  return CASES.map(({input, expected}) => {
    const call = \`shout(\${JSON.stringify(input) ?? 'undefined'})\`;
    try {
      const got = run(input);
      return {call, got: JSON.stringify(got) ?? 'undefined', expected: JSON.stringify(expected), isRight: got === expected};
    } catch {
      return {call, got: 'crashed, undefined has no toUpperCase', expected: JSON.stringify(expected), isRight: false};
    }
  });
}

function allRight(outcomes: Outcome[] | null): boolean {
  return outcomes !== null && outcomes.every(outcome => outcome.isRight);
}

function Slot({state, children}: {state: 'empty' | 'picked' | 'good' | 'bad'; children: ReactNode}) {
  return <span {...stylex.props(s.slot, state === 'empty' && s.slotEmpty, state === 'good' && s.slotGood, state === 'bad' && s.slotBad)}>{children}</span>;
}

function Exercise({isDone, onDone}: {isDone: boolean; onDone: () => void}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [ran, setRan] = useState<string | null>(null);
  const choice = CHOICES.find(entry => entry.id === picked);
  const outcomes = useMemo(() => {
    const target = CHOICES.find(entry => entry.id === ran);
    return target ? runCases(target.run) : null;
  }, [ran]);
  const isShown = ran !== null && ran === picked;
  const isRight = isShown && allRight(outcomes);
  return (
    <section {...stylex.props(s.section)}>
      <Heading level={2} xstyle={s.h2}>
        Your turn
      </Heading>
      <p {...stylex.props(s.task)}>shout() should return an empty string when there is no word. Which line goes in the gap?</p>
      <div {...stylex.props(s.bench)}>
        <pre {...stylex.props(s.slotCode)}>
          {colored('function shout(word: string | undefined) {')}
          <Slot state={!choice ? 'empty' : !isShown ? 'picked' : isRight ? 'good' : 'bad'}>{choice ? colored(choice.code) : 'Pick a line'}</Slot>
          {'  '}
          {colored('return word.toUpperCase() + "!";')}
          {'\\n}'}
        </pre>
        <div role="radiogroup" aria-label="Lines to try" {...stylex.props(s.choices)}>
          {CHOICES.map(entry => (
            <button key={entry.id} type="button" role="radio" aria-checked={picked === entry.id} onClick={() => setPicked(entry.id)} {...stylex.props(s.choice, picked === entry.id && s.choiceOn)}>
              {entry.code}
            </button>
          ))}
        </div>
      </div>
      <div {...stylex.props(s.runRow)}>
        <Button
          label="Run it"
          variant={isDone ? 'secondary' : 'primary'}
          icon={<Icon icon={PlayIcon} size="sm" color="inherit" />}
          isDisabled={!picked}
          onClick={() => {
            setRan(picked);
            if (picked && allRight(runCases((choice ?? CHOICES[0]).run))) onDone();
          }}
        />
        <span role="status" {...stylex.props(s.verdict, isShown && (isRight ? s.good : s.bad))}>
          {isShown && choice?.why}
        </span>
      </div>
      {isShown && outcomes && (
        <div {...stylex.props(s.results)}>
          {outcomes.map(outcome => (
            <div key={outcome.call} {...stylex.props(s.result)}>
              <span {...stylex.props(outcome.isRight ? s.good : s.bad)}>
                <Icon icon={outcome.isRight ? CheckIcon : XIcon} size="sm" color="inherit" label={outcome.isRight ? 'Passed' : 'Failed'} />
              </span>
              <span {...stylex.props(s.resultCall)}>{outcome.call}</span>
              <span {...stylex.props(s.resultGot, !outcome.isRight && s.bad)}>
                <span {...stylex.props(outcome.got.startsWith('"') && s.mono)}>{outcome.got}</span>
                {!outcome.isRight && (
                  <>
                    , should be <span {...stylex.props(s.mono)}>{outcome.expected}</span>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ============= NOTES =============

interface Note {
  id: number;
  step: number;
  words: string;
}

function Notes({step, onGo}: {step: number; onGo: (step: number) => void}) {
  const [draft, setDraft] = useState('');
  const [notes, setNotes] = useState<Note[]>([{id: 1, step: 2, words: 'Returning early is what rules null out for the rest.'}]);
  return (
    <section {...stylex.props(s.section)}>
      <Heading level={2} xstyle={s.h2}>
        Notes
      </Heading>
      <form
        {...stylex.props(s.noteForm)}
        onSubmit={event => {
          event.preventDefault();
          if (!draft.trim()) return;
          setNotes([...notes, {id: Math.max(0, ...notes.map(note => note.id)) + 1, step, words: draft.trim()}]);
          setDraft('');
        }}>
        <div {...stylex.props(s.noteInput)}>
          <TextInput label={\`Note for step \${step + 1}\`} width="100%" value={draft} onChange={setDraft} />
        </div>
        <Button label="Add" type="submit" isDisabled={!draft.trim()} />
      </form>
      <ul {...stylex.props(s.notes)}>
        {notes.map(note => (
          <li key={note.id} {...stylex.props(s.note)}>
            <button type="button" onClick={() => onGo(note.step)} {...stylex.props(s.noteAt)}>
              Step {note.step + 1}
            </button>
            <span {...stylex.props(s.noteWords)}>{note.words}</span>
            <IconButton label="Delete note" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setNotes(notes.filter(entry => entry !== note))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ============= LESSON RAIL =============

function LessonDot({state}: {state: 'done' | 'now' | 'open' | 'locked'}) {
  return (
    <span {...stylex.props(s.dot)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        {state === 'done' && (
          <>
            <circle cx="10" cy="10" r="8" fill="var(--cl-good)" />
            <path d="m6.6 10.3 2.3 2.3 4.5-4.9" fill="none" stroke="var(--color-background-body)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {state === 'now' && (
          <>
            <circle cx="10" cy="10" r="7.2" fill="var(--color-background-body)" stroke="var(--color-accent)" strokeWidth="2" />
            <circle cx="10" cy="10" r="3.5" fill="var(--color-accent)" />
          </>
        )}
        {(state === 'open' || state === 'locked') && <circle cx="10" cy="10" r="7" fill="var(--color-background-body)" stroke="var(--color-border-emphasized)" strokeWidth="2" />}
      </svg>
    </span>
  );
}

interface RailProps {
  current: string;
  done: string[];
  onOpen: (id: string) => void;
}

function Rail({current, done, onOpen}: RailProps) {
  return (
    <nav aria-label="Lessons">
      {MODULES.map(module => {
        const left = module.needs ? Math.max(0, module.needs - done.length) : 0;
        const count = module.lessons.filter(entry => done.includes(entry.id)).length;
        return (
          <div key={module.name} {...stylex.props(s.module)}>
            <div {...stylex.props(s.moduleName)}>
              {module.name}
              <span {...stylex.props(s.moduleCount)}>{left > 0 ? <Icon icon={LockIcon} size="xsm" color="secondary" label="Locked" /> : \`\${count} of \${module.lessons.length}\`}</span>
            </div>
            {left > 0 && <p {...stylex.props(s.moduleNote)}>{left === 1 ? 'Finish 1 more lesson to open these.' : \`Finish \${left} more lessons to open these.\`}</p>}
            {module.lessons.map((entry, index) => {
              const isDone = done.includes(entry.id);
              const isNow = entry.id === current;
              const before = module.lessons[index - 1];
              return (
                <button key={entry.id} type="button" disabled={left > 0} aria-current={isNow ? 'page' : undefined} onClick={() => onOpen(entry.id)} {...stylex.props(s.lessonRow, isNow && s.lessonOn)}>
                  {before && <span {...stylex.props(s.thread, done.includes(before.id) && isDone && s.threadDone)} />}
                  <LessonDot state={isDone ? 'done' : isNow ? 'now' : left > 0 ? 'locked' : 'open'} />
                  <span>{entry.name}</span>
                  <span {...stylex.props(s.lessonTime)}>{entry.minutes} min</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

// ============= PAGE =============

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <path d="M12 7v20M12 17h12" stroke="var(--color-on-accent)" strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
      <circle cx="24" cy="17" r="3.5" fill="#4C82FF" />
      <rect x="8.5" y="23" width="7" height="7" rx="2" fill="#FFA32B" />
    </svg>
  );
}

export default function CourseLessonPlayer() {
  const [current, setCurrent] = useState('narrowing');
  const [done, setDone] = useState(START_DONE);
  const [step, setStep] = useState(3);
  const [checks, setChecks] = useState<Checks>({hasNull: true, hasText: true});
  const [isRailOpen, setIsRailOpen] = useState(false);
  const isNarrow = useMediaQuery('(max-width: 1079px)');

  const index = LESSONS.findIndex(entry => entry.id === current);
  const now = LESSONS[index];
  const before = LESSONS[index - 1];
  const after = LESSONS[index + 1];
  const isDone = done.includes(current);
  const afterLocked = after ? lockedBy(after.id, isDone ? done : [...done, current]) : 0;

  const finish = () => setDone(list => (list.includes(current) ? list : [...list, current]));
  const open = (id: string) => {
    setCurrent(id);
    setIsRailOpen(false);
    document.getElementById('cl-scroll')?.scrollTo({top: 0});
  };

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} accessibilityLevel={2} xstyle={s.titleText}>
                  TypeScript<span {...stylex.props(s.titleRest)}>, one idea at a time</span>
                </Heading>
              </div>
              <div {...stylex.props(s.progress)}>
                <ProgressBar label="Course" isLabelHidden value={done.length} max={LESSONS.length} hasValueLabel formatValueLabel={(value, max) => \`\${value} of \${max} lessons\`} />
              </div>
              {isNarrow && <Button label="Lessons" icon={<Icon icon={ListIcon} size="sm" color="inherit" />} onClick={() => setIsRailOpen(true)} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              {!isNarrow && (
                <div {...stylex.props(s.railBox)}>
                  <Rail current={current} done={done} onOpen={open} />
                </div>
              )}
              <div id="cl-scroll" {...stylex.props(s.scroller)}>
                <article {...stylex.props(s.column)}>
                  <Heading level={1} xstyle={s.h1}>
                    {now.name}
                  </Heading>
                  <p {...stylex.props(s.lede)}>{now.idea}</p>
                  {current === 'narrowing' ? (
                    <>
                      <Stage step={step} onStep={setStep} checks={checks} onChecks={setChecks} />
                      <Exercise isDone={isDone} onDone={finish} />
                      <Notes step={Math.min(step, stopsFor(checks).length - 1)} onGo={setStep} />
                    </>
                  ) : (
                    <div {...stylex.props(s.plain)}>
                      <pre {...stylex.props(s.plainCode)}>{colored(now.code)}</pre>
                    </div>
                  )}
                  <div {...stylex.props(s.end)}>
                    {before ? <Button label={before.name} variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => open(before.id)} /> : <span />}
                    {after && (
                      <Button
                        label={isDone ? after.name : current === 'narrowing' ? 'Skip the exercise' : 'Mark done'}
                        variant={isDone || current !== 'narrowing' ? 'primary' : 'secondary'}
                        endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />}
                        isDisabled={isDone && afterLocked > 0}
                        onClick={() => {
                          if (current !== 'narrowing') finish();
                          if (!lockedBy(after.id, isDone || current === 'narrowing' ? done : [...done, current])) open(after.id);
                        }}
                      />
                    )}
                    {!after && <Button label={isDone ? 'All done' : 'Finish the course'} variant="primary" isDisabled={isDone} onClick={finish} />}
                  </div>
                </article>
              </div>
            </div>
            <Drawer label="Lessons" isOpen={isRailOpen} onOpenChange={setIsRailOpen} side="start" width={320}>
              <DrawerHeader title="Lessons" subtitle={\`\${done.length} of \${LESSONS.length} done\`} onOpenChange={setIsRailOpen} />
              <Rail current={current} done={done} onOpen={open} />
            </Drawer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};