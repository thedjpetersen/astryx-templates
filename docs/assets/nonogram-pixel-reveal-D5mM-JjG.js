var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Nonogram Pixel Reveal: a book of little hidden pictures you uncover by
 * counting.
 *
 * Frame: LayoutHeader (mark, name, undo, start again) | LayoutContent: the
 * board with its number ledges, then a side column with the help card, the two
 * pencils and a sheet of six stamps.
 *
 * Each picture is ten rows of letters; the numbers are counted from it, so
 * board, numbers and stamp can't disagree. Drag to paint: the first square
 * decides whether the stroke fills or rubs out. Numbers fade as their run is
 * finished and turn red when a line can't work any more.
 *
 * Help is worked out from the board as it stands. It tries every way the
 * numbers can sit in each line, picks the line that gives away the most, and
 * draws why: the runs pushed to one end, then to the other, and the squares
 * that stay filled the whole way. Every picture can be finished like this,
 * with no guessing.
 *
 * The last square opens the picture from the place you touched, and it is
 * added to the sheet as a stamp.
 *
 * Keys: arrows move, Enter fills, X marks blank, H asks for help, Ctrl or
 * Command Z takes back.
 *
 * Responsive contract:
 * - >=980px: board and side column sit next to each other.
 * - <980px: one column. Board, pencils, help, stamps. Squares size to the width.
 *
 * Fixture policy: six pictures, checked to have one answer each. No clocks, no
 * randomness, no network assets.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {RotateCcwIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

interface Puzzle {
  id: string;
  name: string;
  /** Capital letters are filled squares, small ones stay blank. Both have a color once the picture is done. */
  rows: string[];
  colors: Record<string, string>;
  /** Table color, light and dark. */
  desk: [string, string];
}

const PUZZLES: Puzzle[] = [
  {
    id: 'mushroom',
    name: 'a mushroom',
    rows: ['sssRRRRsss', 'ssRRwwRRss', 'sRRRwwRRRs', 'RwwRRRRRRR', 'RwwRRRRwwR', 'RRRRRRRwwR', 'ssCCCCCCss', 'ssCkCCkCss', 'ssCCCCCCss', 'GGCCCCCCGG'],
    colors: {s: '#BFE3D0', r: '#E5383B', w: '#FFF6E9', c: '#F3DDB8', k: '#3A2A26', g: '#4C9A6A'},
    desk: ['#D5EDE0', '#13211B'],
  },
  {
    id: 'whale',
    name: 'a whale',
    rows: ['ssssssWsWs', 'sssssssWss', 'BsBssssWss', 'BBBsBBBBBs', 'sBBBBBBBBB', 'ssBBBBBBkB', 'ssBBBBBBBB', 'ssBLLLLLLB', 'sssLLLLLLs', 'VVsVVVsVVV'],
    colors: {s: '#FFE3C2', b: '#2F6FDB', w: '#FFFFFF', l: '#BFD9FF', k: '#10204A', v: '#5AB3E8'},
    desk: ['#CFE3F7', '#111B2A'],
  },
  {
    id: 'fox',
    name: 'a fox',
    rows: ['OssssssssO', 'OOssssssOO', 'OOOOOOOOOO', 'OOOOOOOOOO', 'OOkOOOOkOO', 'WOOOOOOOOW', 'WWWOOOOWWW', 'sWWWkkWWWs', 'ssWWWWWWss', 'ssssWWssss'],
    colors: {s: '#BFE0DC', o: '#F26B21', w: '#FFF3E2', k: '#2B1B17'},
    desk: ['#FBE0CC', '#241812'],
  },
  {
    id: 'cactus',
    name: 'a cactus',
    rows: ['ssssGGssss', 'GGssGGssss', 'GGssGGssGG', 'GGGGGGssGG', 'sGGGGGGGGG', 'ssssGGGGGs', 'ssssGGssss', 'ssOOOOOOss', 'ssOOOOOOss', 'sssOOOOsss'],
    colors: {s: '#FFD98F', g: '#2F9E62', o: '#C8553D'},
    desk: ['#FBE9BE', '#221D10'],
  },
  {
    id: 'teapot',
    name: 'a teapot',
    rows: ['ssssGGssss', 'ssTTTTTTss', 'TTTTTTTTsT', 'TsTTTTTTsT', 'TsTwwwwTTT', 'TsTwwwwTTT', 'TTTTTTTTTs', 'sTTTTTTTTs', 'ssTTTTTTss', 'sGGGGGGGGs'],
    colors: {s: '#F9D7E3', t: '#0F8B8D', w: '#FFFFFF', g: '#F2B632'},
    desk: ['#F7DCE6', '#23141B'],
  },
  {
    id: 'snail',
    name: 'a snail',
    rows: ['ssPPPPsYsY', 'sPPPPPPYsY', 'PPPwwPPYYY', 'PPwPPwPYkY', 'PPwPwwPYYY', 'PPwPPPPYYs', 'PPPwwwPYYs', 'sPPPPPYYYs', 'YYYYYYYYss', 'GGGGGGGGGG'],
    colors: {s: '#CDEBF5', p: '#8B5BD6', w: '#E3D2FF', y: '#F6B93B', k: '#3B2412', g: '#58A55C'},
    desk: ['#E4DAF6', '#1C1628'],
  },
];

const N = 10;
const STEPS = Array.from({length: N}, (_, i) => i);
const SQUARES = Array.from({length: N * N}, (_, i) => i);

// ============= LOGIC =============

/** 0 not known, 1 filled, 2 blank. */
type Mark = 0 | 1 | 2;

const isFull = (puzzle: Puzzle, at: number) => /[A-Z]/.test(puzzle.rows[Math.floor(at / N)][at % N]);

interface Line {
  kind: 'row' | 'column';
  n: number;
  cells: number[];
}

const LINES: Line[] = [
  ...STEPS.map((n): Line => ({kind: 'row', n, cells: STEPS.map(i => n * N + i)})),
  ...STEPS.map((n): Line => ({kind: 'column', n, cells: STEPS.map(i => i * N + n)})),
];

/** The run lengths in a line, or a single 0 when it is all blank. */
function runs(cells: boolean[]): number[] {
  const found = cells
    .map(cell => (cell ? '1' : '0'))
    .join('')
    .split(/0+/)
    .filter(Boolean)
    .map(run => run.length);
  return found.length ? found : [0];
}

const cluesFor = (puzzle: Puzzle) => LINES.map(line => runs(line.cells.map(at => isFull(puzzle, at))));

/** Every way the runs can sit in a line without fighting what is already marked. Each way is a list of starts. */
function waysToFit(clue: number[], marks: Mark[]): number[][] {
  if (clue[0] === 0) return marks.includes(1) ? [] : [[]];
  const ways: number[][] = [];
  const place = (index: number, from: number, starts: number[]) => {
    if (index === clue.length) {
      if (!marks.slice(from).includes(1)) ways.push(starts);
      return;
    }
    const length = clue[index];
    for (let start = from; start + length <= N; start++) {
      if (marks.slice(from, start).includes(1)) return;
      if (marks.slice(start, start + length).includes(2) || marks[start + length] === 1) continue;
      place(index + 1, start + length + 1, [...starts, start]);
    }
  };
  place(0, 0, []);
  return ways;
}

const drawWay = (clue: number[], starts: number[]) => STEPS.map(i => starts.some((start, run) => i >= start && i < start + clue[run]));

interface Hint {
  line: number;
  why: string;
  fills: number[];
  blanks: number[];
  /** The runs pushed all the way to one end, then to the other. Only when sliding is the reason. */
  slide?: [boolean[], boolean[]];
  isSlip?: boolean;
}

const spell = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n];

const listed = (clue: number[]) => clue.join(', ').replace(/, (\\d+)$/, ' and $1');

/** The line that gives away the most right now, and why. */
function findHint(clues: number[][], marks: Mark[]): Hint | null {
  let best: {hint: Hint; score: number} | null = null;
  LINES.forEach((line, index) => {
    const known = line.cells.map(at => marks[at]);
    if (!known.includes(0)) return;
    const clue = clues[index];
    const ways = waysToFit(clue, known).map(starts => drawWay(clue, starts));
    if (!ways.length) return;
    const fills = STEPS.filter(i => known[i] === 0 && ways.every(way => way[i]));
    const blanks = STEPS.filter(i => known[i] === 0 && ways.every(way => !way[i]));
    if (fills.length + blanks.length === 0) return;
    const total = clue.reduce((sum, run) => sum + run, 0);
    const done = known.filter(mark => mark === 1).length === total;
    const name = \`\${line.kind} \${line.n + 1}\`;
    const ends = line.kind === 'row' ? ['left', 'right'] : ['up', 'down'];
    let why = '';
    let slide: Hint['slide'];
    if (done) why = \`All \${total === 1 ? 'the' : spell(total)} filled squares in \${name} are there. The rest must be blank.\`;
    else if (ways.length === 1 && total + clue.length - 1 === N) why = clue.length === 1 ? \`The 10 takes up all of \${name}.\` : \`\${listed(clue)}, with a blank between \${clue.length > 2 ? 'each' : 'them'}, take up all ten squares of \${name}. There is only one way to do it.\`;
    else if (ways.length === 1) why = \`With what you have already marked, there is only one way left to fit \${clue.length === 1 ? \`the \${clue[0]}\` : listed(clue)} into \${name}.\`;
    else {
      slide = [ways[0], ways[ways.length - 1]];
      why = fills.length
        ? \`Push \${clue.length === 1 ? \`the \${clue[0]}\` : listed(clue)} as far \${ends[0]} as \${clue.length === 1 ? 'it goes' : 'they go'}, then as far \${ends[1]}. \${fills.length === 1 ? 'One square is' : \`\${spell(fills.length)[0].toUpperCase()}\${spell(fills.length).slice(1)} squares are\`} filled either way, so you can fill \${fills.length === 1 ? 'it' : 'them'} now.\`
        : \`However you slide \${clue.length === 1 ? \`the \${clue[0]}\` : listed(clue)} along \${name}, \${blanks.length === 1 ? 'one square never gets' : \`\${spell(blanks.length)} squares never get\`} used.\`;
    }
    const score = fills.length * 2 + blanks.length + (clue.length === 1 ? 2 : 0) + (slide ? 1 : 0);
    if (!best || score > best.score) best = {score, hint: {line: index, why, slide, fills: fills.map(i => line.cells[i]), blanks: blanks.map(i => line.cells[i])}};
  });
  return (best as {hint: Hint} | null)?.hint ?? null;
}

function applyHint(marks: Mark[], hint: Hint): Mark[] {
  return marks.map((mark, at) => (hint.fills.includes(at) ? 1 : hint.blanks.includes(at) ? 2 : mark));
}

/** Marked against the answer: anything filled that should be blank, or the other way round. */
function findSlip(puzzle: Puzzle, marks: Mark[]): Hint | null {
  const wrong = SQUARES.filter(at => marks[at] !== 0 && (marks[at] === 1) !== isFull(puzzle, at));
  if (!wrong.length) return null;
  const row = Math.floor(wrong[0] / N);
  const inRow = wrong.filter(at => Math.floor(at / N) === row);
  return {
    line: row,
    why: \`Something slipped in row \${row + 1}. \${inRow.length === 1 ? 'This square is' : 'These squares are'} the wrong way round.\`,
    fills: inRow.filter(at => isFull(puzzle, at)),
    blanks: inRow.filter(at => !isFull(puzzle, at)),
    isSlip: true,
  };
}

/** Which numbers can be ticked off: runs closed in from either end. */
function finished(clue: number[], known: Mark[]): boolean[] {
  const done = clue.map(() => false);
  const walk = (cells: Mark[], order: number[]) => {
    let run = 0;
    let next = 0;
    for (const cell of [...cells, 2 as Mark]) {
      if (cell === 0) return;
      if (cell === 1) run += 1;
      else if (run > 0) {
        if (clue[order[next]] !== run) return;
        done[order[next]] = true;
        next += 1;
        run = 0;
      }
    }
  };
  const order = clue.map((_, i) => i);
  walk(known, order);
  walk([...known].reverse(), [...order].reverse());
  return done;
}

const isLineDone = (clue: number[], known: Mark[]) => runs(known.map(mark => mark === 1)).join() === clue.join();

/** Cross out what is left of every line whose numbers all add up. */
function tidy(clues: number[][], marks: Mark[]): Mark[] {
  const next = [...marks];
  LINES.forEach((line, index) => {
    if (!isLineDone(clues[index], line.cells.map(at => marks[at]))) return;
    line.cells.forEach(at => {
      if (next[at] === 0) next[at] = 2;
    });
  });
  return next;
}

// ============= PICTURES =============

function Picture({puzzle}: {puzzle: Puzzle}) {
  return (
    <svg viewBox="0 0 10 10" {...stylex.props(s.picture)} shapeRendering="crispEdges" aria-hidden>
      {SQUARES.map(at => (
        <rect key={at} x={at % N} y={Math.floor(at / N)} width="1.020" height="1.020" fill={puzzle.colors[puzzle.rows[Math.floor(at / N)][at % N].toLowerCase()]} />
      ))}
    </svg>
  );
}

const HOLES = Array.from({length: 9}, (_, i) => 4 + i * 11.5);

/** A postage stamp once the picture is found, an empty place until then. */
function Stamp({puzzle, isFound, isOpen, onOpen}: {puzzle: Puzzle; isFound: boolean; isOpen: boolean; onOpen: () => void}) {
  return (
    <button type="button" aria-current={isOpen} aria-label={isFound ? \`\${puzzle.name}, found\` : 'Picture not found yet'} onClick={onOpen} {...stylex.props(s.stamp, isOpen && s.stampOpen)}>
      {isFound ? (
        <>
          <svg viewBox="0 0 100 100" {...stylex.props(s.stampPaper)} aria-hidden>
            <rect x="4" y="4" width="92" height="92" fill="#FFFFFF" />
            {HOLES.map(at => (
              <g key={at} fill="var(--desk)">
                <circle cx={at} cy="4" r="3.600" />
                <circle cx={at} cy="96" r="3.600" />
                <circle cx="4" cy={at} r="3.600" />
                <circle cx="96" cy={at} r="3.600" />
              </g>
            ))}
          </svg>
          <span {...stylex.props(s.stampArt)}>
            <Picture puzzle={puzzle} />
          </span>
        </>
      ) : (
        <span {...stylex.props(s.stampEmpty)}>?</span>
      )}
    </button>
  );
}

/** The reason, drawn: both ends of the slide, and what they share. */
function Slide({hint, known}: {hint: Hint; known: number[]}) {
  if (!hint.slide) return null;
  const words = LINES[hint.line].kind === 'row' ? ['Left', 'Right'] : ['Up', 'Down'];
  return (
    <div {...stylex.props(s.slide)} aria-hidden>
      {hint.slide.map((way, end) => (
        <div key={words[end]} {...stylex.props(s.slideRow)}>
          <span {...stylex.props(s.slideWord)}>{words[end]}</span>
          {way.map((isOn, i) => (
            <span key={i} {...stylex.props(s.slideCell, isOn && s.slideOn, known.includes(i) && s.slideKeep)} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ============= PAGE =============

type Pencil = 'fill' | 'blank';

/** The whale is begun: the spray, and the sea. */
const BEGUN = 'whale';
const BEGUN_ROWS = [0, 1, 2, 7, 8, 9];

function begin(id: string): Mark[] {
  const puzzle = PUZZLES.find(item => item.id === id) ?? PUZZLES[0];
  return SQUARES.map(at => (id === BEGUN && BEGUN_ROWS.includes(Math.floor(at / N)) ? (isFull(puzzle, at) ? 1 : 2) : 0));
}

const START = begin(BEGUN);

export default function NonogramPixelReveal() {
  const [openId, setOpenId] = useState(BEGUN);
  const [boards, setBoards] = useState<Record<string, Mark[]>>({[BEGUN]: START});
  const [found, setFound] = useState<string[]>(['mushroom', 'fox']);
  const [past, setPast] = useState<Mark[][]>([]);
  const [pencil, setPencil] = useState<Pencil>('fill');
  const [isTidy, setIsTidy] = useState(true);
  const [spot, setSpot] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const [origin, setOrigin] = useState(44);
  const [hint, setHint] = useState<Hint | null>(() => findHint(cluesFor(PUZZLES[1]), START));
  const stroke = useRef<{to: Mark; from: Mark} | null>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const puzzle = PUZZLES.find(item => item.id === openId) ?? PUZZLES[0];
  const clues = useMemo(() => cluesFor(puzzle), [puzzle]);
  const isFound = found.includes(openId);
  const marks = boards[openId] ?? begin(openId);
  const nextUp = PUZZLES.find(item => !found.includes(item.id));

  const put = (next: Mark[]) => setBoards(all => ({...all, [openId]: next}));

  /** After any change: cross out finished lines, and see if the picture is there. */
  const settle = (next: Mark[], at: number) => {
    const tidied = isTidy ? tidy(clues, next) : next;
    put(tidied);
    if (LINES.every((line, i) => isLineDone(clues[i], line.cells.map(cell => tidied[cell])))) {
      setOrigin(at);
      setFound(list => [...list, openId]);
    }
  };

  const strokeFrom = (at: number, tool: Pencil) => {
    const mark: Mark = tool === 'fill' ? 1 : 2;
    const from = marks[at];
    stroke.current = {from, to: from === mark ? 0 : mark};
    setPast(list => [...list.slice(-200), marks]);
    setHint(null);
    const next = marks.map((was, i) => (i === at ? (from === mark ? 0 : mark) : was));
    put(next);
    return next;
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    const at = squareAt(event.clientX, event.clientY);
    if (at === null || isFound) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setFocus(at);
    setSpot(at);
    strokeFrom(at, event.button === 2 ? 'blank' : pencil);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const at = squareAt(event.clientX, event.clientY);
    if (at !== spot) setSpot(at);
    const now = stroke.current;
    // A stroke only changes squares like the one it began on.
    if (at === null || !now || marks[at] !== now.from) return;
    put(marks.map((was, i) => (i === at ? now.to : was)));
  };

  const onUp = () => {
    if (!stroke.current) return;
    stroke.current = null;
    settle(marks, spot ?? focus);
  };

  const tap = (at: number, tool: Pencil) => {
    if (isFound) return;
    const next = strokeFrom(at, tool);
    stroke.current = null;
    settle(next, at);
  };

  const undo = () => {
    const last = past[past.length - 1];
    if (!last || isFound) return;
    put(last);
    setPast(past.slice(0, -1));
    setHint(null);
  };

  const open = (id: string) => {
    setOpenId(id);
    setPast([]);
    setHint(null);
    setSpot(null);
  };

  const restart = () => {
    setBoards(all => ({...all, [openId]: Array<Mark>(N * N).fill(0)}));
    setFound(list => list.filter(id => id !== openId));
    setPast([]);
    setHint(null);
  };

  const ask = () => setHint(findSlip(puzzle, marks) ?? findHint(clues, marks));

  const act = () => {
    if (!hint) return;
    setPast(list => [...list, marks]);
    setHint(null);
    settle(applyHint(marks, hint), hint.fills[0] ?? hint.blanks[0]);
  };

  const onKey = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (key === 'h' && !isFound) ask();
    const target = event.target as HTMLElement;
    if (target.dataset.at === undefined) return;
    if (key === 'x') tap(focus, 'blank');
    const by: Record<string, number> = {arrowleft: focus % N ? -1 : 0, arrowright: focus % N < N - 1 ? 1 : 0, arrowup: focus >= N ? -N : 0, arrowdown: focus < N * (N - 1) ? N : 0};
    if (key in by) {
      event.preventDefault();
      const next = focus + by[key];
      setFocus(next);
      setSpot(next);
      cellRefs.current[next]?.focus();
    }
  };

  const hintCells = hint ? LINES[hint.line].cells : [];
  const deduced = hint ? [...hint.fills, ...hint.blanks] : [];
  const kept = hint ? hint.fills.map(at => LINES[hint.line].cells.indexOf(at)) : [];

  const ledge = (index: number) => {
    const line = LINES[index];
    const known = line.cells.map(at => marks[at]);
    const clue = clues[index];
    const isDone = isFound || isLineDone(clue, known);
    const isStuck = !isDone && !waysToFit(clue, known).length;
    const done = finished(clue, known);
    const isLit = hint ? hint.line === index : spot !== null && line.cells.includes(spot);
    return (
      <div
        key={index}
        aria-label={\`\${line.kind} \${line.n + 1}: \${clue.join(', ')}\${isStuck ? ', can’t work' : isDone ? ', done' : ''}\`}
        role="note"
        {...stylex.props(s.clue, line.kind === 'row' ? s.clueRow(line.n + 2 + (line.n > 4 ? 1 : 0)) : s.clueColumn(line.n + 2 + (line.n > 4 ? 1 : 0)), isLit && s.clueLit, isStuck && s.clueStuck)}>
        {clue.map((run, i) => (
          <span key={i} {...stylex.props(s.clueRun, (isDone || done[i]) && s.clueDone)}>
            {run}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div {...stylex.props(s.page)} style={{...brandVars, '--desk': \`light-dark(\${puzzle.desk[0]}, \${puzzle.desk[1]})\`, '--color-background-surface': \`light-dark(\${puzzle.desk[0]}, \${puzzle.desk[1]})\`} as CSSProperties} onKeyDown={onKey}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" {...stylex.props(s.mark)} aria-hidden>
                <path d="M2 2h7v7H2zM10.500 10.500h7v7h-7zM19 2h7v7h-7zM2 19h7v7H2zM19 19h7v7h-7z" fill="var(--tile)" />
                <path d="M10.500 2h7v7h-7zM2 10.500h7v7H2zM19 10.500h7v7h-7zM10.500 19h7v7h-7z" fill="var(--pop)" />
              </svg>
              <h1 {...stylex.props(s.h1)}>Hidden pictures</h1>
              <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0 || isFound} onClick={undo} />
              <IconButton label="Start again" tooltip="Start again" variant="ghost" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={restart} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main {...stylex.props(s.table)}>
              <div {...stylex.props(s.board)}>
                {LINES.map((_, index) => ledge(index))}
                <div
                  role="grid"
                  aria-label={isFound ? \`The picture: \${puzzle.name}\` : 'Hidden picture'}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onPointerLeave={() => !stroke.current && setSpot(null)}
                  onContextMenu={event => event.preventDefault()}
                  {...stylex.props(s.grid)}>
                  {STEPS.map(row => (
                    <div key={row} role="row" {...stylex.props(s.flat)}>
                      {STEPS.map(column => {
                        const at = row * N + column;
                        const mark = marks[at];
                        const isShown = deduced.includes(at);
                        return (
                          <button
                            key={at}
                            ref={node => {
                              cellRefs.current[at] = node;
                            }}
                            type="button"
                            role="gridcell"
                            data-at={at}
                            tabIndex={at === focus ? 0 : -1}
                            aria-label={\`Row \${row + 1}, column \${column + 1}, \${['not marked', 'filled', 'blank'][mark]}\`}
                            onFocus={() => setFocus(at)}
                            onClick={event => event.detail === 0 && tap(at, pencil)}
                            {...stylex.props(
                              s.cell,
                              s.at(row + 1 + (row > 4 ? 1 : 0), column + 1 + (column > 4 ? 1 : 0)),
                              hintCells.includes(at) && s.cellLine,
                              mark === 1 && s.cellFull,
                              isShown && !hint?.isSlip && (hint?.fills.includes(at) ? s.cellNext : s.cellNextBlank),
                              isShown && hint?.isSlip && s.cellSlip,
                            )}>
                            {(mark === 2 || (isShown && hint?.blanks.includes(at) && !hint.isSlip)) && (
                              <svg viewBox="0 0 20 20" {...stylex.props(s.cross)} aria-hidden>
                                <path d="M6 6l8 8M14 6l-8 8" />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {isFound && (
                    <div
                      key={openId}
                      {...stylex.props(s.bloom)}
                      style={{'--x': \`\${(origin % N) * 10 + 5}%\`, '--y': \`\${Math.floor(origin / N) * 10 + 5}%\`} as CSSProperties}>
                      <Picture puzzle={puzzle} />
                    </div>
                  )}
                </div>
              </div>

              <aside {...stylex.props(s.side)}>
                <div {...stylex.props(s.pencils)} role="group" aria-label="Pencil">
                  <button type="button" aria-pressed={pencil === 'fill'} onClick={() => setPencil('fill')} {...stylex.props(s.pencil, pencil === 'fill' && s.pencilOn)}>
                    <span {...stylex.props(s.sample, s.sampleFull)} />
                    Fill
                  </button>
                  <button type="button" aria-pressed={pencil === 'blank'} onClick={() => setPencil('blank')} {...stylex.props(s.pencil, pencil === 'blank' && s.pencilOn)}>
                    <span {...stylex.props(s.sample)}>
                      <svg viewBox="0 0 20 20" {...stylex.props(s.cross, s.crossSample)} aria-hidden>
                        <path d="M5 5l10 10M15 5L5 15" />
                      </svg>
                    </span>
                    Leave blank
                  </button>
                </div>

                <section {...stylex.props(s.card)} aria-label="Help" aria-live="polite">
                  {isFound ? (
                    <>
                      <h2 {...stylex.props(s.h2, s.found)}>It’s {puzzle.name}!</h2>
                      <p {...stylex.props(s.why)}>{nextUp ? \`\${PUZZLES.length - found.length} more to find.\` : 'You found all six.'}</p>
                      <div {...stylex.props(s.acts)}>{nextUp && <Button label="Next picture" variant="primary" onClick={() => open(nextUp.id)} />}</div>
                    </>
                  ) : hint ? (
                    <>
                      <h2 {...stylex.props(s.h2)}>{hint.isSlip ? 'Wait a moment' : \`Look at \${LINES[hint.line].kind} \${LINES[hint.line].n + 1}\`}</h2>
                      <Slide hint={hint} known={kept} />
                      <p {...stylex.props(s.why)}>{hint.why}</p>
                      <div {...stylex.props(s.acts)}>
                        <Button label={hint.isSlip ? 'Put it right' : hint.fills.length ? 'Fill them in' : 'Cross them out'} variant="primary" onClick={act} />
                        <Button label="I’ll do it" variant="ghost" onClick={() => setHint(null)} />
                      </div>
                    </>
                  ) : (
                    <>
                      <p {...stylex.props(s.why)}>Each number is a run of filled squares, in order, with at least one blank between runs.</p>
                      <div {...stylex.props(s.acts)}>
                        <Button label="Where next?" variant="primary" onClick={ask} />
                      </div>
                    </>
                  )}
                </section>

                <div {...stylex.props(s.sheet)} role="group" aria-label="Pictures">
                  {PUZZLES.map(item => (
                    <Stamp key={item.id} puzzle={item} isFound={found.includes(item.id)} isOpen={item.id === openId} onOpen={() => open(item.id)} />
                  ))}
                </div>
                <Switch label="Cross out finished lines for me" value={isTidy} onChange={setIsTidy} size="sm" />
              </aside>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

function squareAt(x: number, y: number): number | null {
  const node = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-at]');
  return node?.dataset.at === undefined ? null : Number(node.dataset.at);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 979px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const open = stylex.keyframes({from: {clipPath: 'circle(0% at var(--x) var(--y))'}, to: {clipPath: 'circle(150% at var(--x) var(--y))'}});
const breathe = stylex.keyframes({'0%': {transform: 'scale(1)'}, '50%': {transform: 'scale(0.9)'}, '100%': {transform: 'scale(1)'}});

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--ink': 'light-dark(#22303A, #F4EEE4)',
  '--ink-soft': 'light-dark(#51626D, #B4B0AA)',
  '--paper': 'light-dark(#FFFFFF, rgba(255, 255, 255, 0.1))',
  '--cell': 'light-dark(#FFFFFF, rgba(255, 255, 255, 0.13))',
  '--cell-line': 'light-dark(#FFF3C9, rgba(255, 200, 61, 0.24))',
  '--tile': 'light-dark(#22303A, #F4EEE4)',
  '--pop': '#FF6B4A',
  '--next': '#FFC83D',
  '--ledge': 'light-dark(rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.07))',
  '--on-slip': 'light-dark(#FFFFFF, #22303A)',
  '--slip': 'light-dark(#C4213C, #FF8C9A)',
  '--color-accent': 'light-dark(#22303A, #F4EEE4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #22303A)',
  '--color-text-secondary': 'light-dark(#51626D, #B4B0AA)',
} as CSSProperties;

const s = stylex.create({
  page: {
    '--size': {default: 'clamp(38px, calc((100dvh - 256px) / 10), 62px)', [STACK]: 'min(calc((100vw - 114px) / 10), 52px)'},
    '--gap': {default: '3px', [STACK]: '2px'},
    '--ledge-size': {default: '92px', [STACK]: '62px'},
    '--ledge-tall': {default: '96px', [STACK]: '74px'},
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--desk)',
    color: 'var(--ink)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 24, [STACK]: 14}, backgroundColor: 'var(--desk)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  h1: {flexGrow: 1, margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--ink)'},

  table: {
    display: 'grid',
    gridTemplateColumns: {default: 'auto 372px', [STACK]: 'minmax(0, 1fr)'},
    justifyContent: 'center',
    justifyItems: {default: 'stretch', [STACK]: 'center'},
    alignItems: 'center',
    alignContent: {default: 'center', [STACK]: 'start'},
    columnGap: 60,
    rowGap: 14,
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [STACK]: 12},
    paddingBlockEnd: {default: 32, [STACK]: 24},
    backgroundColor: 'var(--desk)',
  },

  // ---- board ----
  board: {
    display: 'grid',
    gridTemplateColumns: 'var(--ledge-size) repeat(5, var(--size)) 1px repeat(5, var(--size))',
    gridTemplateRows: 'var(--ledge-tall) repeat(5, var(--size)) 1px repeat(5, var(--size))',
    gap: 'var(--gap)',
  },
  clue: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: 'var(--ledge)',
    color: 'var(--ink)',
    fontSize: {default: 19, [STACK]: 15},
    lineHeight: {default: '22px', [STACK]: '17px'},
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  clueRow: (row: number) => ({gridColumn: 1, gridRow: row, flexDirection: 'row', gap: 'clamp(5px, 1vw, 9px)', paddingInlineEnd: 'clamp(7px, 1.5vw, 13px)'}),
  clueColumn: (column: number) => ({gridColumn: column, gridRow: 1, flexDirection: 'column', paddingBlockEnd: 3}),
  clueRun: {display: 'block'},
  clueDone: {opacity: 0.32},
  clueLit: {backgroundColor: 'var(--next)', color: '#22303A'},
  clueStuck: {backgroundColor: 'var(--slip)', color: 'var(--on-slip)'},
  grid: {
    position: 'relative',
    gridColumn: '2 / -1',
    gridRow: '2 / -1',
    display: 'grid',
    gridTemplateColumns: 'repeat(5, var(--size)) 1px repeat(5, var(--size))',
    gridTemplateRows: 'repeat(5, var(--size)) 1px repeat(5, var(--size))',
    gap: 'var(--gap)',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  flat: {display: 'contents'},
  at: (row: number, column: number) => ({gridRow: row, gridColumn: column}),
  cell: {
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: {default: 7, [STACK]: 4},
    backgroundColor: 'var(--cell)',
    color: 'var(--ink-soft)',
    cursor: 'pointer',
    boxShadow: {default: 'none', ':hover': {default: 'none', [HOVER]: 'inset 0 0 0 2.5px var(--next)'}},
    outline: {default: 'none', ':focus-visible': '3px solid var(--pop)'},
    outlineOffset: 1,
    transitionProperty: 'background-color',
    transitionDuration: {default: '90ms', [REDUCED]: '0ms'},
    WebkitTapHighlightColor: 'transparent',
  },
  cellLine: {backgroundColor: 'var(--cell-line)'},
  cellFull: {backgroundColor: 'var(--tile)'},
  cellNext: {backgroundColor: 'var(--next)', animationName: {default: breathe, [REDUCED]: 'none'}, animationDuration: '1.4s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out'},
  cellNextBlank: {color: 'var(--ink)'},
  cellSlip: {boxShadow: 'inset 0 0 0 4px var(--slip)'},
  cross: {width: '62%', height: '62%', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', opacity: 0.42},
  bloom: {
    position: 'absolute',
    inset: 0,
    borderRadius: {default: 7, [STACK]: 4},
    overflow: 'hidden',
    animationName: {default: open, [REDUCED]: 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.2, 1)',
  },
  picture: {display: 'block', width: '100%', height: '100%'},

  // ---- side ----
  side: {display: 'flex', flexDirection: 'column', gap: {default: 22, [STACK]: 14}, width: '100%', maxWidth: 580},
  pencils: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, padding: 6, borderRadius: 22, backgroundColor: 'var(--ledge)'},
  pencil: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 50,
    padding: 0,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'transparent',
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 650,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid var(--pop)'},
  },
  pencilOn: {backgroundColor: 'var(--paper)', boxShadow: '0 2px 6px rgba(30, 40, 50, 0.16)'},
  sample: {display: 'grid', placeItems: 'center', width: 22, height: 22, boxSizing: 'border-box', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--ink)', borderRadius: 5},
  sampleFull: {backgroundColor: 'var(--tile)'},
  crossSample: {width: 16, height: 16, opacity: 1, strokeWidth: 2.6},

  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    boxSizing: 'border-box',
    minHeight: {default: 292, [STACK]: 0},
    padding: {default: 22, [STACK]: 16},
    borderRadius: 22,
    backgroundColor: 'var(--paper)',
  },
  h2: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--ink)'},
  found: {fontSize: 34, lineHeight: '40px', letterSpacing: '-0.025em'},
  why: {margin: 0, fontSize: 16, lineHeight: '23px', color: 'var(--ink)', textWrap: 'pretty'},
  acts: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 'auto'},
  slide: {display: 'flex', flexDirection: 'column', gap: 5, paddingBlock: 2},
  slideRow: {display: 'grid', gridTemplateColumns: '46px repeat(10, 1fr)', alignItems: 'center', gap: 3},
  slideWord: {fontSize: 14, lineHeight: '18px', fontWeight: 600, color: 'var(--ink-soft)'},
  slideCell: {height: 20, borderRadius: 4, backgroundColor: 'var(--desk)'},
  slideOn: {backgroundColor: 'var(--tile)'},
  slideKeep: {backgroundColor: 'var(--next)'},

  sheet: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, 1fr)', [STACK]: 'repeat(6, 1fr)'}, gap: {default: 12, [STACK]: 6}},
  stamp: {
    position: 'relative',
    display: 'block',
    aspectRatio: '1',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    color: 'var(--ink)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    outline: {default: 'none', ':focus-visible': '3px solid var(--pop)'},
    transform: {default: 'none', ':hover': {default: 'none', [HOVER]: 'rotate(-2deg) scale(1.03)'}},
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  stampOpen: {boxShadow: '0 0 0 3px var(--ink)'},
  stampPaper: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  stampArt: {position: 'absolute', inset: '14%'},
  stampEmpty: {
    position: 'absolute',
    inset: '4%',
    display: 'grid',
    placeItems: 'center',
    borderRadius: 10,
    backgroundColor: 'var(--ledge)',
    color: 'var(--ink-soft)',
    fontSize: {default: 30, [STACK]: 20},
    fontWeight: 700,
  },
});
`;export{e as default};