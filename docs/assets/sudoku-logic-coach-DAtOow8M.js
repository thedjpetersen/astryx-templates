var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sudoku Logic Coach: a sudoku you can play, with an owl who knows why.
 *
 * Frame: LayoutHeader (mark, name, level, undo, start again) | LayoutContent:
 * the board, then a side column with the owl, the number pad and three tools.
 *
 * The owl is a small working logic engine, not a script. Whatever is on the
 * board, it looks for the easiest next step in the order a person would: the
 * last square in a line, a number with one home left, a square with one number
 * left, a number stuck on one line of a box, two squares sharing two numbers.
 * A hint comes in two steps, first where to look, then why, so you can stop
 * after the first and find it yourself. The why is drawn on the board: circles
 * on the numbers that prove it, lines to every square they rule out.
 *
 * Keys: arrows move, 1 to 9 write, N switches notes, Backspace erases, H asks
 * the owl, Ctrl or Command Z takes back.
 *
 * Responsive contract:
 * - >=980px: board and side column sit next to each other.
 * - <980px: one column. The nine number keys become one row under the board,
 *   then the tools, then the owl.
 *
 * Fixture policy: three puzzles with one answer each. No clocks, no
 * randomness, no network assets.
 */

import {useCallback, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {EraserIcon, PencilIcon, RotateCcwIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type Level = 'easy' | 'medium' | 'hard';

/** Each puzzle has one answer and can be finished with only the steps the owl knows. */
const PUZZLES: Record<Level, {givens: string; answer: string; begun: number[]}> = {
  easy: {
    givens: '3.478.9.29..34..7..78..9...2...34.9...7.5.2...9.62...1...5..18..8..93..67.2.163.9',
    answer: '364785912925341678178269435256134897417958263893627541639572184581493726742816359',
    begun: [],
  },
  medium: {
    givens: '.4.8.3....6.7...1.2..6..745.9....87...5...1...74....5.912..6..7.5...7.9....1.9.2.',
    answer: '147853269569724318238691745391465872625978134874312956912536487453287691786149523',
    begun: [7, 15, 17, 26, 37, 43, 61, 71],
  },
  hard: {
    givens: '...8..46.2....45.1.....7...6.4...7..53.....42..1...6.3...1.....7.82....4.16..5...',
    answer: '195823467287694531463517829624931785539786142871452693342178956758269314916345278',
    begun: [],
  },
};
const LEVELS: Level[] = ['easy', 'medium', 'hard'];
const toDigits = (text: string) => [...text].map(mark => (mark === '.' ? 0 : Number(mark)));

// ============= LOGIC =============

const rowOf = (cell: number) => Math.floor(cell / 9);
const colOf = (cell: number) => cell % 9;
const boxOf = (cell: number) => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);
const bit = (digit: number) => 1 << digit;
const digitsIn = (mask: number) => DIGITS.filter(digit => (mask & bit(digit)) !== 0);

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const CELLS = Array.from({length: 81}, (_, i) => i);
const BOX_NAMES = ['top left box', 'top middle box', 'top right box', 'middle left box', 'middle box', 'middle right box', 'bottom left box', 'bottom middle box', 'bottom right box'];

interface Unit {
  kind: 'row' | 'column' | 'box';
  name: string;
  cells: number[];
}

const UNITS: Unit[] = [
  ...BOX_NAMES.map((name, i): Unit => ({kind: 'box', name: \`the \${name}\`, cells: CELLS.filter(cell => boxOf(cell) === i)})),
  ...DIGITS.map((n): Unit => ({kind: 'row', name: \`row \${n}\`, cells: CELLS.filter(cell => rowOf(cell) === n - 1)})),
  ...DIGITS.map((n): Unit => ({kind: 'column', name: \`column \${n}\`, cells: CELLS.filter(cell => colOf(cell) === n - 1)})),
];
const sees = (a: number, b: number) => a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b));
const PEERS = CELLS.map(cell => CELLS.filter(other => sees(cell, other)));

/** What each empty square could still be, less anything already crossed out. */
function possible(values: number[], crossed: number[]): number[] {
  return CELLS.map(cell => {
    if (values[cell]) return 0;
    const used = PEERS[cell].reduce((mask, peer) => mask | bit(values[peer]), 0);
    return DIGITS.reduce((mask, digit) => mask | bit(digit), 0) & ~used & ~crossed[cell];
  });
}

interface Hint {
  /** The first nudge: only where to look. */
  look: string;
  /** Why it has to be so. */
  why: string;
  /** The button that does it. */
  act: string;
  unit: number[];
  targets: number[];
  /** Filled squares that prove it. */
  proof: number[];
  /** Empty squares that are ruled out. */
  out: number[];
  /** Lines from a proof square to a ruled out square. */
  rays: [number, number][];
  /** Candidates to draw small, per cell. */
  marks: [number, number][];
  place?: {cell: number; digit: number};
  cross?: {cells: number[]; mask: number};
  erase?: number;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const spell = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n];
const EMPTY = {proof: [], out: [], rays: [], marks: []};

/** One empty square left in a row, column or box. */
function lastSquare(values: number[], can: number[]): Hint | null {
  for (const unit of UNITS) {
    const empty = unit.cells.filter(cell => !values[cell]);
    if (empty.length !== 1) continue;
    const digit = digitsIn(can[empty[0]])[0];
    if (!digit) continue;
    return {
      ...EMPTY,
      look: \`\${capital(unit.name)} is nearly full.\`,
      why: \`\${capital(unit.name)} has one empty square. The only number it is missing is \${digit}.\`,
      act: \`Put in the \${digit}\`,
      unit: unit.cells,
      targets: empty,
      proof: unit.cells.filter(cell => values[cell]),
      place: {cell: empty[0], digit},
    };
  }
  return null;
}

/** A number with only one home left in a row, column or box. */
function onlyHome(values: number[], can: number[], kinds: Unit['kind'][]): Hint | null {
  let best: Hint | null = null;
  for (const unit of UNITS) {
    if (!kinds.includes(unit.kind)) continue;
    for (const digit of DIGITS) {
      const homes = unit.cells.filter(cell => (can[cell] & bit(digit)) !== 0);
      if (homes.length !== 1 || unit.cells.some(cell => values[cell] === digit)) continue;
      const out = unit.cells.filter(cell => !values[cell] && cell !== homes[0]);
      const rays: [number, number][] = [];
      const proof = new Set<number>();
      for (const cell of out) {
        const blocker =
          PEERS[cell].find(peer => values[peer] === digit && (rowOf(peer) === rowOf(cell) || colOf(peer) === colOf(cell))) ??
          PEERS[cell].find(peer => values[peer] === digit);
        if (blocker === undefined) continue;
        proof.add(blocker);
        rays.push([blocker, cell]);
      }
      const count = proof.size;
      const isClean = rays.length === out.length;
      const hint: Hint = {
        ...EMPTY,
        look: \`Find a home for \${digit} in \${unit.name}.\`,
        why: !isClean
          ? \`In \${unit.name}, \${digit} is already crossed out everywhere but here.\`
          : \`\${capital(unit.name)} needs \${digit === 8 ? 'an' : 'a'} \${digit}. The \${count === 1 ? \`circled \${digit} rules\` : \`\${spell(count)} circled \${digit}s rule\`} out \${out.length === 1 ? 'the other empty square' : \`\${spell(out.length)} empty squares\`}, so this is the only place left.\`,
        act: \`Put in the \${digit}\`,
        unit: unit.cells,
        targets: homes,
        proof: [...proof],
        out,
        rays,
        place: {cell: homes[0], digit},
      };
      // The clearest proof crosses out the most squares with the fewest numbers.
      if (!best || hint.out.length - hint.proof.length > best.out.length - best.proof.length) best = hint;
    }
  }
  return best;
}

/** A square with only one number left. */
function onlyNumber(values: number[], can: number[]): Hint | null {
  for (const cell of CELLS) {
    const left = digitsIn(can[cell]);
    if (values[cell] || left.length !== 1) continue;
    const digit = left[0];
    const proof = DIGITS.filter(d => d !== digit).flatMap(d => PEERS[cell].find(peer => values[peer] === d) ?? []);
    const isClean = proof.length === 8;
    return {
      ...EMPTY,
      look: \`Look closely at row \${rowOf(cell) + 1}, column \${colOf(cell) + 1}.\`,
      why: isClean
        ? \`This square can see eight different numbers in its row, column and box. \${digit} is the only one it can’t see.\`
        : \`Everything but \${digit} is ruled out here, by its neighbours or by what you crossed out.\`,
      act: \`Put in the \${digit}\`,
      unit: [cell, ...PEERS[cell]],
      targets: [cell],
      proof,
      place: {cell, digit},
    };
  }
  return null;
}

/** Inside a box, a number is stuck on one line, so the rest of that line can't have it. */
function stuckOnLine(values: number[], can: number[]): Hint | null {
  for (const box of UNITS.slice(0, 9)) {
    for (const digit of DIGITS) {
      const homes = box.cells.filter(cell => (can[cell] & bit(digit)) !== 0);
      if (homes.length < 2) continue;
      for (const line of UNITS.slice(9)) {
        if (!homes.every(cell => line.cells.includes(cell))) continue;
        const out = line.cells.filter(cell => !homes.includes(cell) && (can[cell] & bit(digit)) !== 0);
        if (out.length === 0) continue;
        return {
          ...EMPTY,
          look: \`Where can \${digit} go in \${box.name}?\`,
          why: \`In \${box.name}, \${digit} can only go in \${line.name}. Wherever it lands, it uses up that \${line.kind}’s \${digit}, so \${out.length === 1 ? 'this other square' : \`these \${spell(out.length)} other squares\`} can’t be \${digit}.\`,
          act: \`Cross out the \${digit}\${out.length === 1 ? '' : 's'}\`,
          unit: [...new Set([...box.cells, ...line.cells])],
          targets: homes,
          out,
          marks: [...homes, ...out].map(cell => [cell, bit(digit)]),
          cross: {cells: out, mask: bit(digit)},
        };
      }
    }
  }
  return null;
}

/** Two squares that share the same two numbers use both of them up. */
function pair(values: number[], can: number[]): Hint | null {
  for (const unit of UNITS) {
    const twos = unit.cells.filter(cell => digitsIn(can[cell]).length === 2);
    for (const a of twos) {
      const b = twos.find(other => other > a && can[other] === can[a]);
      if (b === undefined) continue;
      const out = unit.cells.filter(cell => cell !== a && cell !== b && (can[cell] & can[a]) !== 0);
      if (out.length === 0) continue;
      const [x, y] = digitsIn(can[a]);
      return {
        ...EMPTY,
        look: \`Two squares in \${unit.name} have something in common.\`,
        why: \`Both of these squares can only be \${x} or \${y}. One takes the \${x}, the other takes the \${y}, so nothing else in \${unit.name} can be either.\`,
        act: \`Cross out \${x} and \${y}\`,
        unit: unit.cells,
        targets: [a, b],
        out,
        marks: [a, b, ...out].map(cell => [cell, can[cell]]),
        cross: {cells: out, mask: can[a]},
      };
    }
  }
  return null;
}

/** The easiest thing to see next, in the order a person would look. */
function findHint(values: number[], crossed: number[]): Hint | null {
  const can = possible(values, crossed);
  return (
    lastSquare(values, can) ??
    onlyHome(values, can, ['box']) ??
    onlyHome(values, can, ['row', 'column']) ??
    onlyNumber(values, can) ??
    stuckOnLine(values, can) ??
    pair(values, can)
  );
}

// ============= GAME =============

interface Board {
  values: number[];
  notes: number[];
  /** Candidates the player has reasoned away, so the owl does not repeat itself. */
  crossed: number[];
}

/** Writing a number also rubs its notes out of every square that can see it. */
function write(board: Board, cell: number, digit: number): Board {
  return {
    ...board,
    values: board.values.map((was, i) => (i === cell ? digit : was)),
    notes: board.notes.map((mask, i) => (i === cell ? 0 : digit && sees(i, cell) ? mask & ~bit(digit) : mask)),
  };
}

function begin(level: Level): Board {
  const {givens, answer, begun} = PUZZLES[level];
  const right = toDigits(answer);
  return {values: toDigits(givens).map((value, i) => (begun.includes(i) ? right[i] : value)), notes: Array<number>(81).fill(0), crossed: Array<number>(81).fill(0)};
}

/** A wrong number comes before any other advice. */
function advise(board: Board, answer: number[]): Hint | null {
  const slip = CELLS.find(cell => board.values[cell] !== 0 && board.values[cell] !== answer[cell]);
  if (slip === undefined) return findHint(board.values, board.crossed);
  const box = UNITS[boxOf(slip)];
  return {
    ...EMPTY,
    look: \`Before we go on, check \${box.name}. One of your numbers there is wrong.\`,
    why: \`It’s this \${board.values[slip]}. Take it out and the rest will work again.\`,
    act: \`Take out the \${board.values[slip]}\`,
    unit: box.cells,
    targets: [slip],
    erase: slip,
  };
}

// ============= OWL =============

type Mood = 'calm' | 'point' | 'happy' | 'worried';

function Owl({mood}: {mood: Mood}) {
  const look = mood === 'point' ? -3.5 : 0;
  return (
    <svg viewBox="0 0 96 96" {...stylex.props(s.owl)} aria-hidden>
      <path d="M14 20c2-7 4-10 6-12 6 1 10 4 13 8h30c3-4 7-7 13-8 2 2 4 5 6 12v38c0 20-14 32-34 32S14 78 14 58Z" fill="var(--owl)" />
      <path d="M30 60c0-9 8-14 18-14s18 5 18 14v14c0 9-8 16-18 16s-18-7-18-16Z" fill="var(--owl-belly)" />
      <path d="M38 64l4 4 4-4M50 64l4 4 4-4M44 74l4 4 4-4" fill="none" stroke="var(--owl)" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round" />
      <path d={mood === 'happy' ? 'M14 46C4 40 2 28 6 20c6 4 9 10 10 18ZM82 46c10-6 12-18 8-26-6 4-9 10-10 18Z' : 'M14 48c-6 8-6 20 2 28 4-6 5-14 4-22ZM82 48c6 8 6 20-2 28-4-6-5-14-4-22Z'} fill="var(--owl-wing)" />
      <circle cx="32" cy="34" r="16" fill="#FFFFFF" />
      <circle cx="64" cy="34" r="16" fill="#FFFFFF" />
      {mood === 'happy' ? (
        <path d="M23 37c4-8 14-8 18 0M55 37c4-8 14-8 18 0" fill="none" stroke="#1D1A2B" strokeWidth="4.500" strokeLinecap="round" />
      ) : (
        <>
          <circle cx={32 + look * 2} cy="34" r="8" fill="#1D1A2B" />
          <circle cx={64 + look * 2} cy="34" r="8" fill="#1D1A2B" />
          <circle cx={35 + look * 2} cy="31" r="2.600" fill="#FFFFFF" />
          <circle cx={67 + look * 2} cy="31" r="2.600" fill="#FFFFFF" />
        </>
      )}
      {mood === 'worried' && <path d="M17 24l17-7M79 24l-17-7" fill="none" stroke="#1D1A2B" strokeWidth="4" strokeLinecap="round" />}
      <path d="M42 44h12l-6 10Z" fill="#FFB020" stroke="#FFB020" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

// ============= BOARD =============

/** The proof, drawn over the grid in units of one square. */
function Proof({hint}: {hint: Hint}) {
  const at = (cell: number): [number, number] => [colOf(cell) + 0.5, rowOf(cell) + 0.5];
  return (
    <svg viewBox="0 0 9 9" {...stylex.props(s.proof)} aria-hidden>
      {hint.rays.map(([from, to]) => {
        const [x1, y1] = at(from);
        const [x2, y2] = at(to);
        const length = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ux = (x2 - x1) / length;
        const uy = (y2 - y1) / length;
        return <line key={\`\${from}-\${to}\`} x1={x1 + ux * 0.42} y1={y1 + uy * 0.42} x2={x2 - ux * 0.24} y2={y2 - uy * 0.24} pathLength={1} {...stylex.props(s.ray)} />;
      })}
      {hint.rays.length > 0 &&
        hint.out.map(cell => {
          const [x, y] = at(cell);
          return <path key={cell} d={\`M\${x - 0.13} \${y - 0.13}L\${x + 0.13} \${y + 0.13}M\${x + 0.13} \${y - 0.13}L\${x - 0.13} \${y + 0.13}\`} {...stylex.props(s.ruledOut)} />;
        })}
      {hint.proof.map(cell => {
        const [x, y] = at(cell);
        return <circle key={cell} cx={x} cy={y} r="0.4" {...stylex.props(s.ring)} />;
      })}
    </svg>
  );
}

function Notes({mask, faded}: {mask: number; faded: number}) {
  return (
    <span {...stylex.props(s.notes)} aria-hidden>
      {DIGITS.map(digit => (
        <span key={digit} {...stylex.props(s.note, (faded & bit(digit)) !== 0 && s.noteOut)}>
          {(mask & bit(digit)) !== 0 && digit}
        </span>
      ))}
    </span>
  );
}

// ============= PAGE =============

interface Coach {
  hint: Hint;
  step: 'look' | 'why';
}

const START = begin('medium');
const START_HINT = findHint(START.values, START.crossed);

export default function SudokuLogicCoach() {
  const [level, setLevel] = useState<Level>('medium');
  const [board, setBoard] = useState(START);
  const [past, setPast] = useState<Board[]>([]);
  const [chosen, setChosen] = useState(START_HINT?.targets[0] ?? 40);
  const [isNoting, setIsNoting] = useState(false);
  const [showsSlips, setShowsSlips] = useState(false);
  const [coach, setCoach] = useState<Coach | null>(START_HINT && {hint: START_HINT, step: 'why'});
  const [word, setWord] = useState('');
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const givens = useMemo(() => toDigits(PUZZLES[level].givens), [level]);
  const answer = useMemo(() => toDigits(PUZZLES[level].answer), [level]);
  const {values, notes} = board;
  const left = values.filter(value => value === 0).length;
  const isDone = values.every((value, i) => value === answer[i]);
  const hint = coach?.hint ?? null;
  const showsWhy = coach?.step === 'why';

  const commit = (next: Board, say = '') => {
    setPast(list => [...list.slice(-200), board]);
    setBoard(next);
    setCoach(null);
    setWord(say);
  };

  const type = (digit: number) => {
    if (givens[chosen] || isDone) return;
    if (isNoting) {
      if (!values[chosen]) commit({...board, notes: notes.map((mask, i) => (i === chosen ? mask ^ bit(digit) : mask))});
      return;
    }
    const next = values[chosen] === digit ? 0 : digit;
    const isHinted = hint?.place?.cell === chosen && hint.place.digit === next;
    commit(write(board, chosen, next), isHinted ? 'You got it.' : '');
  };

  const erase = () => {
    if (givens[chosen] || (!values[chosen] && !notes[chosen])) return;
    commit({...board, values: values.map((was, i) => (i === chosen ? 0 : was)), notes: notes.map((mask, i) => (i === chosen ? 0 : mask))});
  };

  const undo = useCallback(() => {
    const last = past[past.length - 1];
    if (!last) return;
    setBoard(last);
    setPast(past.slice(0, -1));
    setCoach(null);
    setWord('');
  }, [past]);

  const start = (next: Level) => {
    setLevel(next);
    setBoard({...begin(next), values: toDigits(PUZZLES[next].givens)});
    setPast([]);
    setCoach(null);
    setWord('');
    setChosen(toDigits(PUZZLES[next].givens).indexOf(0));
  };

  const ask = () => {
    const next = advise(board, answer);
    if (!next) return;
    setCoach({hint: next, step: 'look'});
    setWord('');
  };

  const act = () => {
    if (!hint) return;
    if (hint.place) {
      setChosen(hint.place.cell);
      commit(write(board, hint.place.cell, hint.place.digit), left === 1 ? '' : 'In it goes. What does that open up?');
    } else if (hint.erase !== undefined) {
      const slip = hint.erase;
      commit({...board, values: values.map((was, i) => (i === slip ? 0 : was))}, 'Good. Back on track.');
    } else if (hint.cross) {
      const {cells, mask} = hint.cross;
      const can = possible(values, board.crossed);
      const shown = [...cells, ...hint.targets];
      commit(
        {
          ...board,
          crossed: board.crossed.map((was, i) => (cells.includes(i) ? was | mask : was)),
          notes: notes.map((was, i) => (shown.includes(i) ? (cells.includes(i) ? can[i] & ~mask : can[i]) : was)),
        },
        'I left you notes there. Fewer choices now.',
      );
    }
  };

  const fillNotes = () => {
    const can = possible(values, board.crossed);
    commit({...board, notes: can}, 'Every number that could fit is noted.');
  };

  const move = (by: number, isAcross: boolean) => {
    const next = isAcross ? rowOf(chosen) * 9 + ((colOf(chosen) + by + 9) % 9) : (chosen + by * 9 + 81) % 81;
    setChosen(next);
    cellRefs.current[next]?.focus();
  };

  const onKey = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[1-9]$/.test(key)) type(Number(key));
    else if (key === 'backspace' || key === 'delete') erase();
    else if (key === 'n') setIsNoting(!isNoting);
    else if (key === 'h') ask();
    else if (key.startsWith('arrow') && (event.target as HTMLElement).dataset.cell !== undefined) {
      event.preventDefault();
      move(key === 'arrowleft' || key === 'arrowup' ? -1 : 1, key === 'arrowleft' || key === 'arrowright');
    }
  };

  const marks = useMemo(() => new Map(showsWhy && hint ? hint.marks : []), [showsWhy, hint]);
  const shownDigit = values[chosen];

  let mood: Mood = 'calm';
  let say = left === 81 ? '' : \`\${left} to go. If you get stuck, ask me. I’ll show you where to look first, and only then why.\`;
  if (word) {
    say = word;
    mood = 'happy';
  }
  if (coach) {
    say = showsWhy ? coach.hint.why : coach.hint.look;
    mood = coach.hint.erase === undefined ? 'point' : 'worried';
  }
  if (isDone) {
    say = 'That’s all 81. Every one of them for a reason.';
    mood = 'happy';
  }

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" {...stylex.props(s.mark)} aria-hidden>
                <rect width="28" height="28" rx="8" fill="var(--ink)" />
                <path d="M11 6v16M17 6v16M6 11h16M6 17h16" stroke="var(--paper)" strokeWidth="1.600" strokeLinecap="round" />
                <rect x="12" y="12" width="4" height="4" rx="1" fill="var(--marker)" />
              </svg>
              <h1 {...stylex.props(s.h1)}>Sudoku</h1>
              <div {...stylex.props(s.levels)}>
                <SegmentedControl label="Level" value={level} onChange={next => start(next as Level)} size="sm">
                  {LEVELS.map(name => (
                    <SegmentedControlItem key={name} value={name} label={capital(name)} />
                  ))}
                </SegmentedControl>
              </div>
              <IconButton label="Start again" tooltip="Start again" variant="ghost" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={() => start(level)} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main {...stylex.props(s.table)}>
              <div {...stylex.props(s.board)} role="grid" aria-label={\`Sudoku, \${level}\`}>
                {DIGITS.map((n, row) => (
                  <div key={n} role="row" {...stylex.props(s.rowFlat)}>
                    {CELLS.slice(row * 9, row * 9 + 9).map(cell => {
                      const value = values[cell];
                      const isGiven = givens[cell] !== 0;
                      const isClash = value !== 0 && PEERS[cell].some(peer => values[peer] === value);
                      const isWrong = !isGiven && value !== 0 && (isClash || (showsSlips && value !== answer[cell]));
                      const inUnit = hint?.unit.includes(cell) ?? false;
                      const isTarget = showsWhy && (hint?.targets.includes(cell) ?? false);
                      const isNear = !hint && sees(cell, chosen);
                      const isSame = !hint && shownDigit !== 0 && value === shownDigit;
                      const fadedMarks = showsWhy && hint?.cross?.cells.includes(cell) ? hint.cross.mask : 0;
                      return (
                        <button
                          key={cell}
                          ref={node => {
                            cellRefs.current[cell] = node;
                          }}
                          type="button"
                          role="gridcell"
                          data-cell={cell}
                          tabIndex={cell === chosen ? 0 : -1}
                          aria-selected={cell === chosen}
                          aria-label={\`Row \${rowOf(cell) + 1}, column \${colOf(cell) + 1}, \${value || (notes[cell] ? \`notes \${digitsIn(notes[cell]).join(' ')}\` : 'empty')}\${isWrong ? ', wrong' : ''}\`}
                          onClick={() => setChosen(cell)}
                          {...stylex.props(
                            s.cell,
                            colOf(cell) % 3 === 2 && colOf(cell) !== 8 && s.thickEnd,
                            rowOf(cell) % 3 === 2 && rowOf(cell) !== 8 && s.thickBottom,
                            colOf(cell) === 8 && s.noEnd,
                            rowOf(cell) === 8 && s.noBottom,
                            isNear && s.cellNear,
                            isSame && s.cellSame,
                            hint !== null && inUnit && s.cellUnit,
                            isWrong && s.cellWrong,
                            isTarget && s.cellTarget,
                            cell === chosen && s.cellChosen,
                            isDone && s.wave((rowOf(cell) + colOf(cell)) * 45),
                          )}>
                          {value !== 0 ? (
                            <span {...stylex.props(s.digit, !isGiven && s.digitMine, isWrong && s.digitWrong, isWrong && isTarget && s.digitSlip)}>{value}</span>
                          ) : isTarget && hint?.place ? (
                            <span {...stylex.props(s.digit, s.digitGhost)}>{hint.place.digit}</span>
                          ) : (
                            <Notes mask={marks.get(cell) ?? notes[cell]} faded={fadedMarks} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
                {showsWhy && hint && <Proof key={hint.why} hint={hint} />}
              </div>

              <aside {...stylex.props(s.side)}>
                <section {...stylex.props(s.coach)} aria-label="Coach">
                  <Owl mood={mood} />
                  <div {...stylex.props(s.bubble)}>
                    <p {...stylex.props(s.say)} aria-live="polite">
                      {say}
                    </p>
                    <div {...stylex.props(s.acts)}>
                      {isDone ? (
                        <Button label={level === 'hard' ? 'Play an easy one' : 'Play a harder one'} variant="primary" onClick={() => start(LEVELS[(LEVELS.indexOf(level) + 1) % 3])} />
                      ) : !coach ? (
                        <Button label="Where should I look?" variant="primary" onClick={ask} />
                      ) : showsWhy ? (
                        <>
                          <Button label={coach.hint.act} variant="primary" onClick={act} />
                          <Button label="I’ll do it" variant="ghost" onClick={() => setCoach(null)} />
                        </>
                      ) : (
                        <>
                          <Button label="Show me why" variant="primary" onClick={() => setCoach({...coach, step: 'why'})} />
                          <Button label="Let me try" variant="ghost" onClick={() => setCoach(null)} />
                        </>
                      )}
                    </div>
                  </div>
                </section>

                <div {...stylex.props(s.pad)} role="group" aria-label={isNoting ? 'Notes' : 'Numbers'}>
                  {DIGITS.map(digit => {
                    const remaining = 9 - values.filter(value => value === digit).length;
                    const isOn = isNoting ? (notes[chosen] & bit(digit)) !== 0 : values[chosen] === digit;
                    return (
                      <button
                        key={digit}
                        type="button"
                        aria-label={\`\${digit}, \${remaining > 0 ? \`\${remaining} left\` : 'all placed'}\`}
                        aria-pressed={isOn}
                        disabled={remaining <= 0 && !isOn}
                        onClick={() => type(digit)}
                        {...stylex.props(s.key, isNoting && s.keyNote, isOn && s.keyOn, remaining <= 0 && s.keySpent)}>
                        <span>{digit}</span>
                        <span {...stylex.props(s.pips)} aria-hidden>
                          {Array.from({length: Math.max(0, remaining)}, (_, i) => (
                            <span key={i} {...stylex.props(s.pip)} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div {...stylex.props(s.tools)}>
                  <button type="button" aria-pressed={isNoting} onClick={() => setIsNoting(!isNoting)} {...stylex.props(s.tool, isNoting && s.toolOn)}>
                    <Icon icon={PencilIcon} size="sm" color="inherit" />
                    Notes
                  </button>
                  <button type="button" onClick={erase} {...stylex.props(s.tool)}>
                    <Icon icon={EraserIcon} size="sm" color="inherit" />
                    Erase
                  </button>
                  <button type="button" onClick={undo} disabled={past.length === 0} {...stylex.props(s.tool)}>
                    <Icon icon={Undo2Icon} size="sm" color="inherit" />
                    Undo
                  </button>
                </div>

                <div {...stylex.props(s.extras)}>
                  <Switch label="Show my mistakes" value={showsSlips} onChange={setShowsSlips} size="sm" />
                  <Button label="Note everything" variant="ghost" size="sm" onClick={fillNotes} isDisabled={isDone} />
                </div>
              </aside>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 979px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const drawIn = stylex.keyframes({from: {strokeDashoffset: 1}, to: {strokeDashoffset: 0}});
const popIn = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});
const cheer = stylex.keyframes({'0%': {transform: 'none'}, '40%': {transform: 'translateY(-10%) scale(1.06)', backgroundColor: 'var(--marker)'}, '100%': {transform: 'none'}});

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--desk': 'light-dark(#E9E6F8, #15131F)',
  '--paper': 'light-dark(#FFFFFF, #211E2E)',
  '--ink': 'light-dark(#1D1A2B, #F0EEF8)',
  '--ink-soft': 'light-dark(#5A5570, #ABA5C2)',
  '--line': 'light-dark(#D4CFE6, #3B3650)',
  '--mine': 'light-dark(#5B3FD6, #B4A2FF)',
  '--near': 'light-dark(#F2EFFC, #2A2639)',
  '--same': 'light-dark(#DCD4FA, #433A6B)',
  '--marker': '#FFD84D',
  '--unit': 'light-dark(#ECE7FC, #2E2944)',
  '--ray': 'light-dark(#5B3FD6, #A38DFF)',
  '--slip': 'light-dark(#C4213C, #FF8C9A)',
  '--slip-wash': 'light-dark(#FFE3E6, #4A1F2B)',
  '--key': 'light-dark(#FFFFFF, #2C283D)',
  '--key-edge': 'light-dark(#C9C2E4, #0D0B14)',
  '--owl': 'light-dark(#5B3FD6, #7C63EE)',
  '--owl-wing': 'light-dark(#43299F, #5A41C9)',
  '--owl-belly': 'light-dark(#C9BCFA, #CFC4FB)',
  '--color-background-surface': 'light-dark(#E9E6F8, #15131F)',
  '--color-neutral': 'light-dark(#D6CFF0, #2C283D)',
  '--color-text-secondary': 'light-dark(#5A5570, #ABA5C2)',
  '--color-accent': 'light-dark(#1D1A2B, #F0EEF8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D1A2B)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--desk)', color: 'var(--ink)', fontFamily: 'var(--font-family-body)'},
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 24, [STACK]: 14}, backgroundColor: 'var(--desk)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  h1: {flexGrow: 1, margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--ink)'},
  levels: {flexShrink: 0},

  table: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto 384px', [STACK]: 'minmax(0, 1fr)'},
    justifyContent: 'center',
    justifyItems: {default: 'stretch', [STACK]: 'center'},
    alignItems: 'center',
    alignContent: {default: 'center', [STACK]: 'start'},
    columnGap: 56,
    rowGap: 12,
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [STACK]: 12},
    paddingBlockStart: {default: 4, [STACK]: 2},
    paddingBlockEnd: {default: 28, [STACK]: 20},
    backgroundColor: 'var(--desk)',
  },

  // ---- board ----
  board: {
    position: 'relative',
    display: 'grid',
    gridTemplateRows: 'repeat(9, 1fr)',
    width: {default: 'min(calc(100dvh - 116px), calc(100vw - 510px), 760px)', [STACK]: 'min(100%, 620px)'},
    aspectRatio: '1',
    boxSizing: 'border-box',
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'var(--ink)',
    borderRadius: {default: 18, [STACK]: 14},
    backgroundColor: 'var(--paper)',
    overflow: 'hidden',
    containerType: 'inline-size',
  },
  rowFlat: {display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', minHeight: 0},
  cell: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    minWidth: 0,
    minHeight: 0,
    padding: 0,
    margin: 0,
    borderWidth: 0,
    borderStyle: 'solid',
    borderInlineEndWidth: 1,
    borderBlockEndWidth: 1,
    borderColor: 'var(--line)',
    borderRadius: 0,
    backgroundColor: 'transparent',
    color: 'var(--ink)',
    fontFamily: 'inherit',
    cursor: 'pointer',
    outline: 'none',
    WebkitTapHighlightColor: 'transparent',
  },
  thickEnd: {borderInlineEndWidth: 2.5, borderInlineEndColor: 'var(--ink)'},
  thickBottom: {borderBlockEndWidth: 2.5, borderBlockEndColor: 'var(--ink)'},
  noEnd: {borderInlineEndWidth: 0},
  noBottom: {borderBlockEndWidth: 0},
  cellNear: {backgroundColor: 'var(--near)'},
  cellSame: {backgroundColor: 'var(--same)'},
  cellUnit: {backgroundColor: 'var(--unit)'},
  cellWrong: {backgroundColor: 'var(--slip-wash)'},
  cellTarget: {backgroundColor: 'var(--marker)', color: '#1D1A2B'},
  cellChosen: {boxShadow: 'inset 0 0 0 3.5px var(--mine)', zIndex: 2},
  wave: (delay: number) => ({
    animationName: {default: cheer, [REDUCED]: 'none'},
    animationDuration: '520ms',
    animationDelay: \`\${delay}ms\`,
    animationTimingFunction: 'ease-in-out',
  }),
  digit: {position: 'relative', zIndex: 4, fontSize: '6.6cqw', lineHeight: 1, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  digitMine: {color: 'var(--mine)', fontWeight: 500},
  digitWrong: {color: 'var(--slip)'},
  digitSlip: {color: '#A00F2A', fontWeight: 800},
  digitGhost: {color: 'rgba(29, 26, 43, 0.55)', fontWeight: 700, animationName: {default: popIn, [REDUCED]: 'none'}, animationDuration: '260ms', animationDelay: '480ms', animationFillMode: 'backwards'},
  notes: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', width: '86%', height: '86%'},
  note: {display: 'grid', placeItems: 'center', fontSize: '2.7cqw', lineHeight: 1, fontWeight: 600, color: 'inherit', fontVariantNumeric: 'tabular-nums'},
  noteOut: {color: 'var(--slip)', textDecorationLine: 'line-through', textDecorationThickness: 2, fontWeight: 800},

  proof: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 3, overflow: 'visible'},
  ray: {
    stroke: 'var(--ray)',
    strokeWidth: 0.055,
    strokeLinecap: 'round',
    strokeDasharray: 1,
    opacity: 0.75,
    animationName: {default: drawIn, [REDUCED]: 'none'},
    animationDuration: '420ms',
    animationTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)',
  },
  ring: {fill: 'none', stroke: 'var(--ray)', strokeWidth: 0.06},
  ruledOut: {fill: 'none', stroke: 'var(--ray)', strokeWidth: 0.07, strokeLinecap: 'round'},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: {default: 20, [STACK]: 12}, width: '100%', maxWidth: 620},
  coach: {display: 'flex', alignItems: 'flex-end', gap: 14, order: {default: 0, [STACK]: 3}},
  owl: {width: {default: 88, [STACK]: 68}, height: {default: 88, [STACK]: 68}, flexShrink: 0},
  bubble: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 14,
    flexGrow: 1,
    minWidth: 0,
    minHeight: {default: 214, [STACK]: 0},
    boxSizing: 'border-box',
    padding: {default: 20, [STACK]: 14},
    borderRadius: '22px 22px 22px 6px',
    backgroundColor: 'var(--paper)',
  },
  say: {margin: 0, fontSize: {default: 17, [STACK]: 16}, lineHeight: {default: '25px', [STACK]: '22px'}, fontWeight: 500, color: 'var(--ink)', textWrap: 'pretty'},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 6},

  pad: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, 1fr)', [STACK]: 'repeat(9, minmax(0, 1fr))'}, gap: {default: 10, [STACK]: 5}, order: {default: 1, [STACK]: 0}},
  key: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: {default: 5, [STACK]: 4},
    height: {default: 72, [STACK]: 54},
    padding: 0,
    borderWidth: 0,
    borderRadius: {default: 16, [STACK]: 11},
    backgroundColor: {default: 'var(--key)', ':hover': {default: 'var(--key)', [HOVER]: 'var(--same)'}},
    color: 'var(--mine)',
    boxShadow: '0 4px 0 var(--key-edge)',
    fontFamily: 'inherit',
    fontSize: {default: 30, [STACK]: 24},
    lineHeight: 1,
    fontWeight: 600,
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'translateY(3px)'},
    outline: {default: 'none', ':focus-visible': '3px solid var(--mine)'},
    outlineOffset: 2,
    WebkitTapHighlightColor: 'transparent',
  },
  keyNote: {fontSize: {default: 21, [STACK]: 18}, color: 'var(--ink-soft)'},
  keyOn: {backgroundColor: 'var(--same)'},
  keySpent: {backgroundColor: 'transparent', boxShadow: 'none', color: 'var(--ink-soft)', opacity: 0.55, cursor: 'default'},
  pips: {display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: {default: 3, [STACK]: 2}, height: 5, maxWidth: {default: 'none', [STACK]: 32}},
  pip: {width: {default: 5, [STACK]: 3}, height: {default: 5, [STACK]: 3}, borderRadius: 3, backgroundColor: 'var(--ink-soft)', opacity: 0.6},

  tools: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: {default: 10, [STACK]: 8}, order: {default: 2, [STACK]: 1}},
  tool: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    padding: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 22,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--near)'}},
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: 15,
    fontWeight: 600,
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    outline: {default: 'none', ':focus-visible': '3px solid var(--mine)'},
    outlineOffset: 2,
  },
  toolOn: {backgroundColor: {default: 'var(--ink)', ':hover': 'var(--ink)'}, borderColor: 'var(--ink)', color: 'var(--paper)'},
  extras: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, order: {default: 3, [STACK]: 4}},
});
`;export{e as default};