var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Terminal Command Overlays: the four boxes a terminal agent opens on top of
 * itself. A fuzzy command palette, a model switcher, a permission prompt, and a
 * help sheet.
 *
 * Frame: a themed page with an index of the four overlays, and one dark terminal
 * beside it. The overlays are real: picking a model changes the status line,
 * allowing the command runs it, and the palette can open the other three.
 *
 * Keys, once the terminal has focus: K palette, M model, P permission, ? help,
 * Esc closes. Arrows and Enter work inside every overlay.
 *
 * Responsive contract:
 * - >900px: index on the left, terminal on the right.
 * - <=900px: the index becomes a row of tabs above the terminal, and rows grow
 *   to touch size.
 *
 * Theme: the page follows the scheme. The terminal is dark in both.
 *
 * Fixture policy: fixed commands, models and timings. No clocks or randomness.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Kbd} from '@astryxdesign/core/Kbd';

// ============= FIXTURES =============

type Overlay = 'palette' | 'model' | 'permission' | 'help';

const OVERLAYS: {id: Overlay; key: string; name: string; what: string}[] = [
  {id: 'palette', key: 'K', name: 'Palette', what: 'Find any command by a few letters'},
  {id: 'model', key: 'M', name: 'Model', what: 'Weigh speed against depth and cost'},
  {id: 'permission', key: 'P', name: 'Permission', what: 'Read a command before it runs'},
  {id: 'help', key: '?', name: 'Help', what: 'Every key, with a filter'},
];

interface Command {
  name: string;
  hint: string;
  opens?: Overlay;
  /** The line it leaves in the transcript. */
  says?: string;
}

const COMMANDS: Command[] = [
  {name: 'Resume a session', hint: '7 saved', says: 'resumed “trim the icon set”'},
  {name: 'Review changes', hint: '2 files', says: 'opened 2 files for review'},
  {name: 'Restart the dev server', hint: 'port 5173', says: 'dev server is back on port 5173'},
  {name: 'Rename this session', hint: '', says: 'renamed to “half the build time”'},
  {name: 'Request a build', hint: 'asks first', opens: 'permission'},
  {name: 'Switch model', hint: 'm', opens: 'model'},
  {name: 'Show every key', hint: '?', opens: 'help'},
  {name: 'Compact the conversation', hint: '58% full', says: 'compacted, 58% to 11%'},
  {name: 'Copy the last reply', hint: '', says: 'copied the last reply'},
  {name: 'Undo the last edit', hint: 'icons/index.ts', says: 'put icons/index.ts back'},
  {name: 'Export as Markdown', hint: '', says: 'saved session.md'},
  {name: 'Open the project folder', hint: '~/orchard', says: 'opened ~/orchard'},
];

const MODELS = [
  {id: 'marten-1-max', what: 'Hard problems, long runs', speed: 2, depth: 5, price: '$15.00'},
  {id: 'marten-1', what: 'Everyday coding', speed: 3, depth: 4, price: '$3.00'},
  {id: 'marten-1-mini', what: 'Quick edits and questions', speed: 5, depth: 2, price: '$0.40'},
  {id: 'local-7b', what: 'Runs on this machine', speed: 4, depth: 1, price: 'free'},
];

const EFFORTS = ['low', 'medium', 'high', 'max'];

const CHOICES = [
  {id: 'once', name: 'Allow once'},
  {id: 'always', name: 'Always allow pnpm build in this folder'},
  {id: 'no', name: 'No, do this instead'},
] as const;

const KEYS: {group: string; rows: [string, string][]}[] = [
  {group: 'Open', rows: [['k', 'command palette'], ['m', 'switch model'], ['p', 'permission prompt'], ['?', 'this sheet']]},
  {group: 'Move', rows: [['↑ ↓', 'one row'], ['g', 'top of the transcript'], ['G', 'end of the transcript'], ['tab', 'next pane']]},
  {group: 'Write', rows: [['enter', 'send'], ['shift enter', 'new line'], ['@', 'add a file'], ['!', 'run a shell command']]},
  {group: 'Run', rows: [['esc', 'stop, or close a box'], ['r', 'try again'], ['u', 'undo the last edit'], ['b', 'send to the background']]},
];

const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const BUILD_TICKS = 24;

// ============= LOGIC =============

/** Letters in order, scored for runs and word starts. Null when it does not fit. */
function fuzzy(query: string, text: string): {score: number; at: number[]} | null {
  const want = query.toLowerCase().replace(/\\s/g, '');
  const from = text.toLowerCase();
  const at: number[] = [];
  let score = 0;
  let cursor = 0;
  for (const letter of want) {
    const found = from.indexOf(letter, cursor);
    if (found < 0) return null;
    if (at.length > 0 && found === at[at.length - 1] + 1) score += 4;
    if (found === 0 || from[found - 1] === ' ') score += 3;
    score -= (found - cursor) * 0.2;
    at.push(found);
    cursor = found + 1;
  }
  return {score, at};
}

type Build = {state: 'none' | 'running' | 'done' | 'denied'; tick: number; note: string};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 900px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-background-body': 'light-dark(#F0EAF1, #231F27)',
  '--color-text-primary': 'light-dark(#2A2030, #EFE8F2)',
  '--color-text-secondary': 'light-dark(#6A5C70, #B3A6B9)',
  '--color-border': 'light-dark(#D9CEDC, #3D3643)',
  '--color-accent': 'light-dark(#8A2F6B, #F2A3D3)',
  '--to-index-on': 'light-dark(#FFFFFF, #332D39)',
  '--to-shadow': 'light-dark(0 24px 60px #3B1F4433, 0 24px 60px #00000070)',
} as CSSProperties;

const MONO = "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, 'DejaVu Sans Mono', Consolas, monospace";

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: '248px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [NARROW]: 'auto minmax(0, 1fr)'},
    gap: {default: 32, [NARROW]: 12},
    height: '100dvh',
    boxSizing: 'border-box',
    overflow: 'hidden',
    padding: {default: 32, [NARROW]: 12},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: 1.45,
  },

  // ---- index ----
  index: {minWidth: 0, alignSelf: {default: 'center', [NARROW]: 'start'}},
  h1: {
    margin: 0,
    paddingInline: {default: 12, [NARROW]: 4},
    fontSize: {default: 26, [NARROW]: 18},
    lineHeight: 1.2,
    fontWeight: 650,
    letterSpacing: '-0.02em',
  },
  picks: {
    display: 'grid',
    gridAutoFlow: {default: 'row', [NARROW]: 'column'},
    gridAutoColumns: {default: 'auto', [NARROW]: 'minmax(0, 1fr)'},
    gap: {default: 4, [NARROW]: 2},
    margin: 0,
    marginTop: {default: 20, [NARROW]: 8},
    padding: 0,
    listStyle: 'none',
  },
  pick: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [NARROW]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    gap: '2px 12px',
    width: '100%',
    minHeight: {default: 64, [NARROW]: 40},
    boxSizing: 'border-box',
    paddingInline: {default: 12, [NARROW]: 4},
    paddingBlock: {default: 10, [NARROW]: 0},
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: {default: 'start', [NARROW]: 'center'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  pickOn: {backgroundColor: 'var(--to-index-on)'},
  pickName: {display: 'block', fontWeight: 600},
  pickWhat: {display: {default: 'block', [NARROW]: 'none'}, color: 'var(--color-text-secondary)'},
  pickKey: {display: {default: 'inline-flex', [NARROW]: 'none'}},

  // ---- terminal: fixed dark in both themes ----
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignSelf: 'center',
    minWidth: 0,
    width: '100%',
    height: '100%',
    maxHeight: 800,
    maxWidth: 1180,
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#17131C',
    color: '#E2DAE8',
    colorScheme: 'dark',
    boxShadow: 'var(--to-shadow)',
    fontFamily: MONO,
    fontSize: {default: 14, [NARROW]: 13},
    lineHeight: '22px',
    fontVariantLigatures: 'none',
    outline: 'none',
  },
  back: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    paddingInline: {default: '3ch', [NARROW]: '1.5ch'},
    paddingBlock: 22,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    transitionProperty: 'opacity',
    transitionDuration: '120ms',
  },
  backDim: {opacity: 0.4},
  row: {display: 'grid', gridTemplateColumns: '2ch minmax(0, 74ch)'},
  gap: {marginTop: 22},
  wrap: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  toolRow: {display: 'flex', gap: '1ch', paddingInlineStart: '2ch'},
  toolName: {width: '5ch', fontWeight: 700, flexShrink: 0},
  toolTarget: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  grow: {flex: 1, minWidth: 0},
  timing: {
    display: 'grid',
    gridTemplateColumns: '8ch minmax(0, 40ch) auto',
    gap: '4px 1ch',
    alignItems: 'center',
    marginTop: 11,
    paddingInlineStart: '2ch',
  },
  timeBar: (pct: number) => ({width: \`\${pct}%\`}),
  timeInk: {display: 'block', height: 12, backgroundColor: '#5F5269'},
  timeNew: {backgroundColor: '#F2A3D3'},
  prompt: {
    display: 'flex',
    alignItems: 'center',
    gap: '1ch',
    height: 40,
    flexShrink: 0,
    marginInline: {default: '2ch', [NARROW]: '1ch'},
    paddingInline: '1ch',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#4A3F54',
    borderRadius: 5,
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: '2ch',
    height: 34,
    flexShrink: 0,
    paddingInline: {default: '3ch', [NARROW]: '2ch'},
    color: '#A092AA',
    whiteSpace: 'pre',
  },
  statusHint: {display: {default: 'inline', [NARROW]: 'none'}},
  dim: {color: '#A092AA'},
  bright: {color: '#FBF7FD', fontWeight: 700},
  rose: {color: '#F2A3D3'},
  gold: {color: '#EBC77A'},
  green: {color: '#A3D9A0'},
  red: {color: '#F79A94'},
  sky: {color: '#A6C5F7'},

  // ---- overlay box ----
  box: {
    position: 'absolute',
    left: '50%',
    top: {default: '10%', [NARROW]: 36},
    display: 'flex',
    flexDirection: 'column',
    width: '64ch',
    maxWidth: 'calc(100% - 3ch)',
    maxHeight: {default: 'calc(90% - 96px)', [NARROW]: 'calc(100% - 132px)'},
    boxSizing: 'border-box',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: '#F2A3D3',
    borderRadius: 5,
    backgroundColor: '#211A28',
    boxShadow: '1ch 11px 0 0 #0B080E',
    transform: 'translateX(-50%)',
  },
  boxWarn: {borderColor: '#EBC77A'},
  boxWide: {width: '76ch'},
  boxTitle: {
    position: 'absolute',
    top: -11,
    left: '2ch',
    paddingInline: '1ch',
    borderRadius: 3,
    backgroundColor: '#F2A3D3',
    color: '#211A28',
    fontWeight: 700,
    whiteSpace: 'pre',
  },
  boxTitleWarn: {backgroundColor: '#EBC77A'},
  boxBody: {
    minHeight: 0,
    overflowY: 'auto',
    paddingBlock: 6,
    scrollbarWidth: 'thin',
    scrollbarColor: '#4A3F54 transparent',
  },
  boxBodyTop: {paddingTop: 18},
  boxFoot: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0 2ch',
    flexShrink: 0,
    paddingInline: '2ch',
    paddingBlock: 6,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: '#3B3145',
    color: '#A092AA',
  },
  escape: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'inherit', ':hover': {default: null, [HOVER]: '#FBF7FD'}},
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    cursor: 'pointer',
    outline: 'none',
  },
  find: {
    display: 'flex',
    alignItems: 'center',
    gap: '1ch',
    height: 32,
    flexShrink: 0,
    marginTop: 12,
    paddingInline: '2ch',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: '#3B3145',
    paddingBottom: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 26,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: '#FBF7FD',
    caretColor: '#F2A3D3',
    fontFamily: 'inherit',
    fontSize: {default: 14, [NARROW]: 16},
    '::placeholder': {color: '#A092AA', opacity: 1},
  },
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: '1ch',
    width: '100%',
    minHeight: {default: 24, [NARROW]: 38},
    padding: 0,
    paddingInline: '2ch',
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: 'none',
  },
  optionOn: {backgroundColor: '#F2A3D3', color: '#211A28'},
  optionWarn: {backgroundColor: '#EBC77A', color: '#211A28'},
  hit: {color: '#F2A3D3', fontWeight: 700},
  hitOn: {color: 'inherit', fontWeight: 700, textDecorationLine: 'underline', textUnderlineOffset: 3},
  none: {paddingInline: '2ch', color: '#A092AA'},

  // ---- model ----
  model: {
    display: 'grid',
    gridTemplateColumns: {default: '1ch 15ch minmax(0, 1fr) 7ch 7ch 7ch', [NARROW]: '1ch minmax(0, 1fr) 6ch 6ch'},
    gap: '0 1ch',
  },
  modelHead: {color: '#A092AA', paddingInline: '2ch'},
  onlyWide: {display: {default: 'block', [NARROW]: 'none'}, minWidth: 0},
  end: {textAlign: 'end'},
  pips: {display: 'flex', gap: 2},
  pip: {width: 7, height: 11, backgroundColor: 'currentColor', opacity: 0.22},
  pipOn: {opacity: 1},
  effort: {
    display: 'grid',
    gridTemplateColumns: '8ch minmax(0, 1fr)',
    alignItems: 'center',
    marginTop: 10,
    paddingInline: '2ch',
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: '#3B3145',
  },
  steps: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 3},
  stepBtn: {
    height: {default: 24, [NARROW]: 38},
    padding: 0,
    borderWidth: 0,
    backgroundColor: '#352B3F',
    color: '#C9BED1',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    cursor: 'pointer',
    outline: 'none',
  },
  stepOn: {backgroundColor: '#A6C5F7', color: '#17131C', fontWeight: 700},

  // ---- permission ----
  ask: {paddingInline: '2ch'},
  shell: {
    marginBlock: 10,
    marginInline: '2ch',
    paddingInline: '2ch',
    paddingBlock: 8,
    backgroundColor: '#120E16',
    color: '#FBF7FD',
    overflowWrap: 'anywhere',
  },
  effects: {
    display: 'grid',
    gridTemplateColumns: {default: '14ch minmax(0, 1fr)', [NARROW]: '12ch minmax(0, 1fr)'},
    margin: 0,
    marginBottom: 12,
    paddingInline: '2ch',
  },
  dd: {margin: 0},

  // ---- help ----
  sheet: {
    display: 'grid',
    gridTemplateColumns: {default: '1fr 1fr', [NARROW]: '1fr'},
    gap: '16px 3ch',
    paddingInline: '2ch',
    paddingBlock: 8,
  },
  group: {margin: 0, fontSize: 'inherit', fontWeight: 700, color: '#EBC77A'},
  keyRow: {display: 'grid', gridTemplateColumns: '12ch minmax(0, 1fr)'},
});

// ============= PIECES =============

function Box({
  title,
  foot,
  escape,
  onEscape,
  isWarn = false,
  isWide = false,
  children,
}: {
  title: string;
  foot: string[];
  /** What Esc does here. It is also a button, for touch. */
  escape: string;
  onEscape: () => void;
  isWarn?: boolean;
  isWide?: boolean;
  children: ReactNode;
}) {
  return (
    <div role="dialog" aria-label={title} {...stylex.props(s.box, isWide && s.boxWide, isWarn && s.boxWarn)}>
      <span {...stylex.props(s.boxTitle, isWarn && s.boxTitleWarn)}>{title}</span>
      {children}
      <div {...stylex.props(s.boxFoot)}>
        {foot.map(item => (
          <span key={item}>{item}</span>
        ))}
        <button type="button" tabIndex={-1} onClick={onEscape} {...stylex.props(s.escape)}>
          {escape}
        </button>
      </div>
    </div>
  );
}

function Hits({text, at, isOn}: {text: string; at: number[]; isOn: boolean}) {
  return (
    <span>
      {[...text].map((letter, i) =>
        at.includes(i) ? (
          <span key={i} {...stylex.props(isOn ? s.hitOn : s.hit)}>
            {letter}
          </span>
        ) : (
          letter
        ),
      )}
    </span>
  );
}

function Pips({value}: {value: number}) {
  return (
    <span role="img" aria-label={\`\${value} of 5\`} {...stylex.props(s.pips)}>
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} {...stylex.props(s.pip, i <= value && s.pipOn)} />
      ))}
    </span>
  );
}

// ============= PAGE =============

export default function TuiCommandOverlays() {
  const [overlay, setOverlay] = useState<Overlay | null>('palette');
  const [query, setQuery] = useState('re');
  const [at, setAt] = useState(0);
  const [modelId, setModelId] = useState('marten-1');
  const [effort, setEffort] = useState(1);
  const [isSaying, setIsSaying] = useState(false);
  const [build, setBuild] = useState<Build>({state: 'none', tick: 0, note: ''});
  const [isTrusted, setIsTrusted] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const hasTouched = useRef(false);

  const found = useMemo(
    () =>
      COMMANDS.flatMap(command => {
        const match = fuzzy(query, command.name);
        return match ? [{command, ...match}] : [];
      }).sort((a, b) => b.score - a.score),
    [query],
  );
  const sheet = useMemo(() => {
    const want = query.trim().toLowerCase();
    return KEYS.map(item => ({
      ...item,
      rows: item.rows.filter(([key, what]) => \`\${key} \${what}\`.toLowerCase().includes(want)),
    })).filter(item => item.rows.length > 0);
  }, [query]);

  const isBuilding = build.state === 'running';
  useEffect(() => {
    if (!isBuilding) return undefined;
    const timer = window.setInterval(() => {
      setBuild(now =>
        now.tick + 1 >= BUILD_TICKS ? {...now, state: 'done', tick: BUILD_TICKS} : {...now, tick: now.tick + 1},
      );
    }, 90);
    return () => window.clearInterval(timer);
  }, [isBuilding]);

  // Only take focus after the reader has used the page, never on load.
  useEffect(() => {
    if (!hasTouched.current) return;
    if (input.current) input.current.focus({preventScroll: true});
    else stage.current?.focus({preventScroll: true});
  }, [overlay, isSaying]);

  function open(next: Overlay | null) {
    hasTouched.current = true;
    setOverlay(next);
    setQuery('');
    setIsSaying(false);
    setAt(next === 'model' ? MODELS.findIndex(item => item.id === modelId) : 0);
  }
  function startBuild() {
    setBuild({state: 'running', tick: 0, note: ''});
    open(null);
  }
  function runCommand(command: Command) {
    if (command.opens === 'permission' && isTrusted) startBuild();
    else if (command.opens) open(command.opens);
    else {
      if (command.says) setLog(all => [...all.slice(-2), command.says ?? '']);
      open(null);
    }
  }
  function chooseModel(index: number) {
    setModelId(MODELS[index].id);
    open(null);
  }
  function decide(index: number) {
    const choice = CHOICES[index].id;
    if (choice === 'no') {
      setAt(index);
      setQuery('');
      setIsSaying(true);
      return;
    }
    if (choice === 'always') setIsTrusted(true);
    startBuild();
  }
  function sayInstead() {
    setBuild({state: 'denied', tick: 0, note: query.trim()});
    open(null);
  }

  const count =
    overlay === 'palette' ? found.length : overlay === 'model' ? MODELS.length : overlay === 'permission' ? CHOICES.length : 0;

  function onKeyDown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const isTyping = event.target instanceof HTMLInputElement;
    const key = event.key;
    let didHandle = true;
    if (key === 'Escape') {
      if (isSaying) setIsSaying(false);
      else open(null);
    } else if (key === 'ArrowDown' && count > 0) setAt((at + 1) % count);
    else if (key === 'ArrowUp' && count > 0) setAt((at - 1 + count) % count);
    else if (overlay === 'model' && key === 'ArrowRight') setEffort(Math.min(effort + 1, EFFORTS.length - 1));
    else if (overlay === 'model' && key === 'ArrowLeft') setEffort(Math.max(effort - 1, 0));
    else if (key === 'Enter') {
      if (isSaying) sayInstead();
      else if (overlay === 'palette' && found[at]) runCommand(found[at].command);
      else if (overlay === 'model') chooseModel(at);
      else if (overlay === 'permission') decide(at);
      else didHandle = overlay !== null;
    } else if (overlay === 'permission' && !isTyping && ['1', '2', '3'].includes(key)) decide(Number(key) - 1);
    else if (!isTyping && key.toLowerCase() === 'k') open('palette');
    else if (!isTyping && key.toLowerCase() === 'm') open('model');
    else if (!isTyping && key.toLowerCase() === 'p') open('permission');
    else if (!isTyping && key === '?') open('help');
    else didHandle = false;
    if (didHandle) event.preventDefault();
  }

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <nav aria-label="Overlays" {...stylex.props(s.index)}>
        <h1 {...stylex.props(s.h1)}>Terminal overlays</h1>
        <ul {...stylex.props(s.picks)}>
          {OVERLAYS.map(item => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={overlay === item.id}
                onClick={() => open(item.id)}
                {...stylex.props(s.pick, overlay === item.id && s.pickOn)}>
                <span>
                  <span {...stylex.props(s.pickName)}>{item.name}</span>
                  <span {...stylex.props(s.pickWhat)}>{item.what}</span>
                </span>
                <span {...stylex.props(s.pickKey)}>
                  <Kbd keys={item.key} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div
        ref={stage}
        role="application"
        aria-label="Marten, a coding agent in the terminal"
        tabIndex={0}
        onKeyDown={onKeyDown}
        {...stylex.props(s.stage)}>
        <div {...stylex.props(s.back, overlay !== null && s.backDim)}>
          <div {...stylex.props(s.row)}>
            <span {...stylex.props(s.sky)}>›</span>
            <span {...stylex.props(s.wrap, s.bright)}>Cut the build time in half.</span>
          </div>
          <div {...stylex.props(s.row, s.gap)}>
            <span {...stylex.props(s.rose)}>▲</span>
            <span {...stylex.props(s.wrap)}>
              The build spends 40 seconds on icons nobody imports. I took them out. Next I’ll clear the old output and
              time it again.
            </span>
          </div>
          <div {...stylex.props(s.gap)}>
            <div {...stylex.props(s.toolRow)}>
              <span {...stylex.props(s.green)}>✓</span>
              <span {...stylex.props(s.toolName)}>Read</span>
              <span {...stylex.props(s.toolTarget)}>vite.config.ts</span>
              <span {...stylex.props(s.dim)}>88 lines</span>
            </div>
            <div {...stylex.props(s.toolRow)}>
              <span {...stylex.props(s.green)}>✓</span>
              <span {...stylex.props(s.toolName)}>Edit</span>
              <span {...stylex.props(s.toolTarget)}>icons/index.ts</span>
              <span {...stylex.props(s.green)}>+12</span>
              <span {...stylex.props(s.red)}>−418</span>
            </div>
            <div {...stylex.props(s.toolRow)}>
              <span
                {...stylex.props(
                  build.state === 'done' ? s.green : build.state === 'denied' ? s.red : s.gold,
                )}>
                {build.state === 'done' ? '✓' : build.state === 'denied' ? '✗' : isBuilding ? SPINNER[build.tick % SPINNER.length] : '?'}
              </span>
              <span {...stylex.props(s.toolName)}>Run</span>
              <span {...stylex.props(s.toolTarget)}>rm -rf dist && pnpm build</span>
              <span {...stylex.props(s.dim, s.statusHint)}>
                {build.state === 'none' ? 'needs you' : build.state === 'denied' ? 'you said no' : isBuilding ? 'building' : 'done'}
              </span>
            </div>
          </div>
          <div {...stylex.props(s.timing)}>
            <span {...stylex.props(s.dim)}>before</span>
            <span {...stylex.props(s.timeInk, s.timeBar(100))} />
            <span>71s</span>
            <span {...stylex.props(s.dim)}>after</span>
            <span
              {...stylex.props(
                s.timeInk,
                s.timeNew,
                s.timeBar(build.state === 'none' || build.state === 'denied' ? 0 : (build.tick / BUILD_TICKS) * 41),
              )}
            />
            <span>
              {build.state === 'done' ? '29s' : isBuilding ? \`\${Math.round((build.tick / BUILD_TICKS) * 29)}s\` : '?'}
            </span>
          </div>
          {build.state === 'done' && (
            <div {...stylex.props(s.row, s.gap)}>
              <span {...stylex.props(s.rose)}>▲</span>
              <span {...stylex.props(s.wrap)}>71 seconds down to 29. That is better than half.</span>
            </div>
          )}
          {build.state === 'denied' && (
            <>
              <div {...stylex.props(s.row, s.gap)}>
                <span {...stylex.props(s.sky)}>›</span>
                <span {...stylex.props(s.wrap, s.bright)}>
                  {build.note === '' ? 'No, leave dist alone.' : build.note}
                </span>
              </div>
              <div {...stylex.props(s.row, s.gap)}>
                <span {...stylex.props(s.rose)}>▲</span>
                <span {...stylex.props(s.wrap)}>All right. I won’t touch dist.</span>
              </div>
            </>
          )}
          {log.length > 0 && (
            <div {...stylex.props(s.gap)}>
              {log.map((line, i) => (
                <div key={\`\${i}-\${line}\`} {...stylex.props(s.row, s.dim)}>
                  <span>·</span>
                  <span {...stylex.props(s.wrap)}>{line}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div {...stylex.props(s.prompt, overlay !== null && s.backDim)}>
          <span {...stylex.props(s.rose)}>›</span>
          <span {...stylex.props(s.dim)}>Say what to do next</span>
        </div>
        <div role="status" {...stylex.props(s.status)}>
          <span {...stylex.props(s.rose)}>{modelId}</span>
          <span>{EFFORTS[effort]}</span>
          <span {...stylex.props(s.grow)} />
          <span {...stylex.props(s.statusHint)}>k palette   m model   p permission   ? help</span>
        </div>

        {overlay === 'palette' && (
          <Box title="Commands" foot={['↑ ↓ move', 'enter run']} escape="esc close" onEscape={() => open(null)}>
            <div {...stylex.props(s.find)}>
              <span {...stylex.props(s.rose)}>›</span>
              <input
                ref={input}
                aria-label="Find a command"
                autoComplete="off"
                spellCheck={false}
                placeholder="Type a few letters"
                value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  setAt(0);
                }}
                {...stylex.props(s.input)}
              />
              <span {...stylex.props(s.dim)}>
                {found.length} of {COMMANDS.length}
              </span>
            </div>
            <div role="listbox" aria-label="Commands" {...stylex.props(s.boxBody)}>
              {found.length === 0 && <div {...stylex.props(s.none)}>Nothing has those letters in that order.</div>}
              {found.map((item, i) => {
                const isOn = i === at;
                return (
                  <button
                    key={item.command.name}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isOn}
                    onPointerMove={() => setAt(i)}
                    onClick={() => runCommand(item.command)}
                    {...stylex.props(s.option, isOn && s.optionOn)}>
                    <Hits text={item.command.name} at={item.at} isOn={isOn} />
                    <span {...stylex.props(s.grow)} />
                    <span {...stylex.props(!isOn && s.dim)}>{item.command.hint}</span>
                  </button>
                );
              })}
            </div>
          </Box>
        )}

        {overlay === 'model' && (
          <Box title="Model" isWide foot={['↑ ↓ model', '← → effort', 'enter use it']} escape="esc close" onEscape={() => open(null)}>
            <div {...stylex.props(s.boxBody, s.boxBodyTop)}>
              <div {...stylex.props(s.model, s.modelHead)}>
                <span />
                <span>name</span>
                <span {...stylex.props(s.onlyWide)} />
                <span>speed</span>
                <span>depth</span>
                <span {...stylex.props(s.onlyWide, s.end)}>1M in</span>
              </div>
              {MODELS.map((model, i) => {
                const isOn = i === at;
                return (
                  <button
                    key={model.id}
                    type="button"
                    tabIndex={-1}
                    aria-pressed={model.id === modelId}
                    onPointerMove={() => setAt(i)}
                    onClick={() => chooseModel(i)}
                    {...stylex.props(s.option, s.model, isOn && s.optionOn)}>
                    <span>{model.id === modelId ? '●' : ' '}</span>
                    <span>{model.id}</span>
                    <span {...stylex.props(s.onlyWide, !isOn && s.dim)}>{model.what}</span>
                    <Pips value={model.speed} />
                    <Pips value={model.depth} />
                    <span {...stylex.props(s.onlyWide, s.end)}>{model.price}</span>
                  </button>
                );
              })}
              <div {...stylex.props(s.effort)}>
                <span {...stylex.props(s.dim)}>effort</span>
                <span role="group" aria-label="Effort" {...stylex.props(s.steps)}>
                  {EFFORTS.map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      tabIndex={-1}
                      aria-pressed={i === effort}
                      onClick={() => setEffort(i)}
                      {...stylex.props(s.stepBtn, i <= effort && s.stepOn)}>
                      {name}
                    </button>
                  ))}
                </span>
              </div>
            </div>
          </Box>
        )}

        {overlay === 'permission' && (
          <Box
            title="Run this command?"
            isWarn
            foot={isSaying ? ['enter send'] : ['1 2 3 choose', 'enter confirm']}
            escape={isSaying ? 'esc back' : 'esc decide later'}
            onEscape={() => (isSaying ? setIsSaying(false) : open(null))}>
            <div {...stylex.props(s.boxBody, s.boxBodyTop)}>
              <div {...stylex.props(s.ask)}>Marten wants to clear the old build and make a new one.</div>
              <div {...stylex.props(s.shell)}>
                <span {...stylex.props(s.dim)}>$ </span>
                <span {...stylex.props(s.red)}>rm -rf dist</span> && pnpm build
              </div>
              <dl {...stylex.props(s.effects)}>
                <dt {...stylex.props(s.red)}>rm -rf dist</dt>
                <dd {...stylex.props(s.dd)}>deletes 214 built files, not in git</dd>
                <dt {...stylex.props(s.green)}>pnpm build</dt>
                <dd {...stylex.props(s.dd)}>writes dist again, about 30s</dd>
              </dl>
              {isSaying ? (
                <div {...stylex.props(s.find)}>
                  <span {...stylex.props(s.gold)}>›</span>
                  <input
                    ref={input}
                    aria-label="What to do instead"
                    autoComplete="off"
                    placeholder="Build into a new folder"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    {...stylex.props(s.input)}
                  />
                </div>
              ) : (
                CHOICES.map((choice, i) => (
                  <button
                    key={choice.id}
                    type="button"
                    tabIndex={-1}
                    onPointerMove={() => setAt(i)}
                    onClick={() => decide(i)}
                    {...stylex.props(s.option, i === at && s.optionWarn)}>
                    <span>{i + 1}</span>
                    <span>{choice.name}</span>
                  </button>
                ))
              )}
            </div>
          </Box>
        )}

        {overlay === 'help' && (
          <Box title="Keys" isWide foot={['type to filter']} escape="esc close" onEscape={() => open(null)}>
            <div {...stylex.props(s.find)}>
              <span {...stylex.props(s.rose)}>›</span>
              <input
                ref={input}
                aria-label="Filter keys"
                autoComplete="off"
                spellCheck={false}
                placeholder="undo, send, file"
                value={query}
                onChange={event => setQuery(event.target.value)}
                {...stylex.props(s.input)}
              />
            </div>
            <div {...stylex.props(s.boxBody)}>
              {sheet.length === 0 && <div {...stylex.props(s.none)}>No key does that.</div>}
              <div {...stylex.props(s.sheet)}>
                {sheet.map(item => (
                  <section key={item.group}>
                    <h2 {...stylex.props(s.group)}>{item.group}</h2>
                    {item.rows.map(([key, what]) => (
                      <div key={key} {...stylex.props(s.keyRow)}>
                        <span {...stylex.props(s.sky)}>{key}</span>
                        <span>{what}</span>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            </div>
          </Box>
        )}
      </div>
    </div>
  );
}
`;export{e as default};