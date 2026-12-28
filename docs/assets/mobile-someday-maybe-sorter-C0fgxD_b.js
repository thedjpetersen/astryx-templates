var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Driftwood: ideas you might do someday, sorted one at a time.
 *
 * Frame: header, three views. Sort is a card you throw with three buttons under
 *   it; Shelf is planks of stacked logs; Week is what you chose and what you let go.
 * Responsive contract: the card fills whatever height is left between the tabs
 *   and the buttons. From 480px up the column stays 430px wide and centered.
 * Container policy: only the thrown card is a card. Planks and lists are flat.
 * Fixture policy: today is July 4, 2026. Ages count from each idea's saved date,
 *   rings count from its age, and every tally counts the live arrays.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CalendarCheckIcon, CheckIcon, ChevronRightIcon, LayersIcon, WavesIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--color-accent': 'light-dark(#0B5E66, #7FD6D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04292D)',
  '--water': 'light-dark(#CFE6E6, #0E2427)',
  '--water-deep': 'light-dark(#B4D7D8, #153338)',
  '--bark': 'light-dark(#5E4433, #4A3628)',
  '--plank': 'light-dark(#9A7350, #6F5138)',
  '--plank-edge': 'light-dark(#7C5A3C, #553C28)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type WhenId = 'review' | 'kitchen' | 'frost' | 'thaw' | 'pile';
const WHENS: {id: WhenId; name: string; hint: string}[] = [
  {id: 'review', name: 'At the next weekly review', hint: 'Sunday'},
  {id: 'kitchen', name: 'After the kitchen is done', hint: 'Around September'},
  {id: 'frost', name: 'At first frost', hint: 'Usually late October'},
  {id: 'thaw', name: 'At spring thaw', hint: 'March'},
  {id: 'pile', name: 'When the pile drops under 8', hint: 'Whenever that happens'},
];

interface Idea {
  id: string;
  title: string;
  /** Days before July 4, 2026. */
  age: number;
}

const PILE: Idea[] = [
  {id: 'q1', title: 'Build a cold frame from the old windows', age: 37},
  {id: 'q2', title: 'Learn to throw a mug on a wheel', age: 12},
  {id: 'q3', title: 'Write the screenplay about the ferry line', age: 94},
  {id: 'q4', title: 'Host a soup night for the whole street', age: 21},
  {id: 'q5', title: 'Bike the canal path end to end', age: 58},
  {id: 'q6', title: 'Digitize Grandpa’s slides', age: 73},
  {id: 'q7', title: 'Try a month without the car', age: 9},
  {id: 'q8', title: 'Turn the garage into a print studio', age: 66},
  {id: 'q9', title: 'Record Mum telling the harbor story', age: 30},
  {id: 'q10', title: 'Plant a proper herb bed', age: 44},
  {id: 'q11', title: 'Read all of Le Guin, in order', age: 80},
  {id: 'q12', title: 'Swap a skill with someone every month', age: 4},
];

const SHELF: Record<WhenId, Idea[]> = {
  review: (
    [
      ['Redo the hallway lighting', 18],
      ['Sketch every morning for a week', 25],
      ['Try the pottery co-op', 31],
      ['Sell the second bike', 40],
      ['Map every bakery in walking distance', 47],
      ['Start a book swap at work', 52],
      ['Write to Tomas', 60],
      ['Make a proper photo wall', 71],
    ] as const
  ).map(([title, age], i) => ({id: \`r\${i}\`, title, age})),
  kitchen: (
    [
      ['Cook through one cookbook', 22],
      ['Bake sourdough again', 28],
      ['Hang the copper pans', 33],
      ['Learn hand-pulled noodles', 39],
      ['Host Friendsgiving', 45],
      ['Build a spice drawer', 49],
      ['Make vinegar from scraps', 55],
      ['Fix the wobbly stool', 61],
      ['Pickle something every season', 66],
      ['Tile the splashback', 72],
      ['Film Dad’s dumpling recipe', 77],
      ['Buy one very good knife', 84],
      ['Repaint the pantry door', 90],
    ] as const
  ).map(([title, age], i) => ({id: \`k\${i}\`, title, age})),
  frost: (
    [
      ['Knit the grey sweater', 35],
      ['Watch the whole Kurosawa box', 42],
      ['Winter-proof the shed', 53],
      ['Learn three card tricks', 59],
      ['Make candles', 68],
      ['Build the ship model', 79],
      ['Restring the guitar', 88],
    ] as const
  ).map(([title, age], i) => ({id: \`f\${i}\`, title, age})),
  thaw: (
    [
      ['Dig a small pond', 41],
      ['Put up a bat box', 57],
      ['Walk the coast for three days', 69],
      ['Grow tomatoes from seed', 83],
    ] as const
  ).map(([title, age], i) => ({id: \`t\${i}\`, title, age})),
  pile: [],
};

const WEEK: Idea[] = [
  {id: 'w1', title: 'Book the ferry to the island', age: 16},
  {id: 'w2', title: 'Ask Priya about choir', age: 27},
  {id: 'w3', title: 'Frame the lighthouse print', age: 48},
];
const LET_GO: Idea[] = [
  {id: 'g1', title: 'Learn to juggle fire', age: 91},
  {id: 'g2', title: 'Start a podcast about bridges', age: 85},
  {id: 'g3', title: 'Restore a jukebox', age: 78},
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July'];
function savedOn(age: number): string {
  const d = new Date(Date.UTC(2026, 6, 4) - age * 86400000);
  return \`\${MONTHS[d.getUTCMonth()]} \${d.getUTCDate()}\`;
}

// ---------------------------------------------------------------------------
// WOOD — a ring a week, and the color weathers as the idea ages.
// ---------------------------------------------------------------------------

function ring(radius: number, seed: number): string {
  let d = '';
  for (let i = 0; i <= 60; i += 1) {
    const t = (i / 60) * Math.PI * 2;
    const r = radius * (1 + 0.035 * Math.sin(2 * t + seed) + 0.022 * Math.sin(3 * t + seed * 1.7) + 0.012 * Math.sin(7 * t + seed));
    d += \`\${i === 0 ? 'M' : 'L'}\${(r * Math.cos(t)).toFixed(1)} \${(r * Math.sin(t)).toFixed(1)}\`;
  }
  return \`\${d}Z\`;
}
function wood(age: number): {face: string; grain: string} {
  if (age < 28) return {face: '#EDC587', grain: '#C08B45'};
  if (age < 56) return {face: '#DDB58A', grain: '#A67C52'};
  if (age < 84) return {face: '#CDB9A2', grain: '#91775E'};
  return {face: '#C3C2BD', grain: '#85837C'};
}
const weeks = (age: number) => Math.max(1, Math.floor(age / 7));
const seedOf = (id: string) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 13;

function Slice({idea, size}: {idea: Idea; size: number}) {
  const n = weeks(idea.age);
  const seed = seedOf(idea.id);
  const {face, grain} = wood(idea.age);
  return (
    <svg viewBox="-100 -100 200 200" width={size} height={size} aria-hidden {...stylex.props(styles.slice)}>
      <path d={ring(93, seed)} fill="var(--bark)" />
      <path d={ring(84, seed)} fill={face} />
      {Array.from({length: n}, (_, i) => (
        <path key={i} d={ring(8 + ((i + 0.5) / n) * 72, seed + i * 0.13)} fill="none" stroke={grain} strokeWidth={i % 4 === 3 ? 3.4 : 2} opacity="0.85" />
      ))}
      <circle r="3.500" fill={grain} />
      <path d={\`M\${30 + seed} \${-8 - seed}L\${80} \${-24 - seed}\`} stroke={grain} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Logs stacked on a plank: ten to a row, each row nested in the one below. */
function Stack({ideas}: {ideas: Idea[]}) {
  const place = (i: number) => {
    const row = i < 10 ? 0 : 1;
    return {x: 22 + (i - row * 10) * 34 + row * 17, y: 50 - row * 29};
  };
  const top = ideas.length > 10 ? 0 : 29;
  return (
    <svg viewBox={\`0 \${top} 350 \${92 - top}\`} aria-hidden {...stylex.props(styles.stack)}>
      {ideas.map((idea, i) => {
        const {x, y} = place(i);
        const {face, grain} = wood(idea.age);
        return (
          <g key={idea.id} transform={\`translate(\${x} \${y})\`}>
            <path d={ring(16.8, seedOf(idea.id))} fill="var(--bark)" />
            <path d={ring(14, seedOf(idea.id))} fill={face} />
            <path d={ring(9, seedOf(idea.id))} fill="none" stroke={grain} strokeWidth="1.400" />
            <path d={ring(4.500, seedOf(idea.id))} fill="none" stroke={grain} strokeWidth="1.400" />
          </g>
        );
      })}
      <path d="M0 68h350v10H0Z" fill="var(--plank)" />
      <path d="M0 78h350v5H0Z" fill="var(--plank-edge)" />
      <path d="M26 83h12v7l-12-3ZM312 83h12v4l-12 3Z" fill="var(--plank-edge)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'},
  },
  tabs: {flexShrink: 0, paddingInline: '16px', paddingBottom: '12px'},
  slice: {display: 'block', flexShrink: 0, maxWidth: '100%', maxHeight: '100%'},
  sea: {position: 'relative', flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: 'var(--water)'},
  swell: {position: 'absolute', insetInline: 0, bottom: 0, width: '100%', height: '210px'},
  deck: {position: 'relative', flexGrow: 1, minHeight: 0, marginTop: '20px', marginInline: '24px', marginBottom: '26px'},
  card: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '22px', borderRadius: '30px', backgroundColor: 'var(--color-background-card)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)', transitionProperty: 'transform, opacity', transitionDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  second: {transform: 'translateY(9px) rotate(2.4deg)'},
  third: {transform: 'translateY(14px) rotate(-2.8deg)'},
  live: {touchAction: 'none', cursor: 'grab', userSelect: 'none'},
  held: {transitionDuration: '0ms', cursor: 'grabbing'},
  art: {flexGrow: 1, minHeight: 0, width: '100%', display: 'grid', placeItems: 'center'},
  idea: {margin: 0, fontSize: '26px', lineHeight: '32px', fontWeight: 700, letterSpacing: '-0.025em', textAlign: 'center', textWrap: 'balance'},
  age: {margin: 0, fontSize: '15px', lineHeight: '21px', textAlign: 'center', color: 'var(--color-text-secondary)'},
  actions: {position: 'relative', flexShrink: 0, display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: '8px', paddingInline: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))'},
  action: {display: 'grid', justifyItems: 'center', alignContent: 'center', gap: '1px', height: '84px', borderRadius: '24px', fontSize: '16px', lineHeight: '20px', fontWeight: 650, textAlign: 'center', backgroundColor: 'var(--color-background-card)', transitionProperty: 'transform, background-color', transitionDuration: '160ms'},
  actionMain: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  actionAimed: {transform: 'translateY(-8px) scale(1.05)', boxShadow: '0 0 0 3px var(--color-accent)'},
  tally: {fontSize: '14px', fontWeight: 450, opacity: 0.8, fontVariantNumeric: 'tabular-nums'},
  shelfRow: {display: 'block', width: '100%', paddingInline: '20px', paddingTop: '16px', paddingBottom: '8px'},
  shelfHead: {display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px'},
  shelfCount: {fontSize: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  stack: {display: 'block', width: '100%', height: 'auto'},
  section: {paddingInline: '20px', paddingTop: '12px', paddingBottom: '20px'},
  item: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '68px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  check: {display: 'grid', placeItems: 'center', width: '30px', height: '30px', flexShrink: 0, borderRadius: '15px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'transparent'},
  checkOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  struck: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  when: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '64px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  middle: {flexGrow: 1, display: 'grid', placeItems: 'center', padding: '24px'},
});

// ---------------------------------------------------------------------------
// SORT
// ---------------------------------------------------------------------------

type Verdict = 'week' | 'shelf' | 'gone';
const OUT: Record<Verdict, string> = {
  week: 'translate(120%, -6%) rotate(16deg)',
  gone: 'translate(-120%, 4%) rotate(-16deg)',
  shelf: 'translate(0, 120%)',
};
function aimOf(dx: number, dy: number): Verdict | null {
  if (dy > 90 && dy > Math.abs(dx)) return 'shelf';
  if (dx > 80) return 'week';
  if (dx < -80) return 'gone';
  return null;
}

function Deck({pile, leaving, onAim, onVerdict}: {pile: Idea[]; leaving: Verdict | null; onAim: (aim: Verdict | null) => void; onVerdict: (verdict: Verdict) => void}) {
  const start = useRef<{x: number; y: number} | null>(null);
  const [drag, setDrag] = useState({x: 0, y: 0});
  const [isHeld, setHeld] = useState(false);
  const move = (event: PointerEvent) => {
    if (start.current === null) return;
    const next = {x: event.clientX - start.current.x, y: event.clientY - start.current.y};
    setDrag(next);
    onAim(aimOf(next.x, next.y));
  };
  const end = () => {
    if (start.current === null) return;
    const aim = aimOf(drag.x, drag.y);
    start.current = null;
    setHeld(false);
    setDrag({x: 0, y: 0});
    onAim(null);
    if (aim !== null) onVerdict(aim);
  };
  return (
    <div {...stylex.props(styles.deck)}>
      {pile
        .slice(0, 3)
        .map((idea, i) => {
          const isTop = i === 0;
          return (
            <article
              key={idea.id}
              aria-hidden={!isTop}
              {...stylex.props(styles.card, i === 1 && styles.second, i === 2 && styles.third, isTop && styles.live, isTop && isHeld && styles.held)}
              style={{
                zIndex: 3 - i,
                transform: isTop ? (leaving !== null ? OUT[leaving] : \`translate(\${drag.x}px, \${drag.y}px) rotate(\${drag.x / 22}deg)\`) : undefined,
                opacity: isTop && leaving !== null ? 0 : 1,
              }}
              onPointerDown={
                isTop
                  ? event => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      start.current = {x: event.clientX, y: event.clientY};
                      setHeld(true);
                    }
                  : undefined
              }
              onPointerMove={isTop ? move : undefined}
              onPointerUp={isTop ? end : undefined}
              onPointerCancel={isTop ? end : undefined}>
              <div {...stylex.props(styles.art)}>
                <Slice idea={idea} size={296} />
              </div>
              <h2 {...stylex.props(styles.idea)}>{idea.title}</h2>
              <p {...stylex.props(styles.age)}>
                Saved {savedOn(idea.age)}. {weeks(idea.age) === 1 ? 'One week, one ring.' : \`\${weeks(idea.age)} weeks, \${weeks(idea.age)} rings.\`}
              </p>
            </article>
          );
        })
        .reverse()}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

interface Board {
  pile: Idea[];
  shelf: Record<WhenId, Idea[]>;
  week: Idea[];
  gone: Idea[];
}
const START: Board = {pile: PILE, shelf: SHELF, week: WEEK, gone: LET_GO};

function DriftMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...stylex.props(styles.block)}>
      <circle cx="16" cy="12" r="10" fill="#DDB58A" stroke="var(--bark)" strokeWidth="3" />
      <circle cx="16" cy="12" r="4.500" fill="none" stroke="#A67C52" strokeWidth="2" />
      <path d="M0 19q4-4 8 0t8 0 8 0 8 0v4a16 9 0 0 1-32 0Z" fill="var(--color-accent)" />
    </svg>
  );
}

export default function MobileSomedayMaybeSorterTemplate() {
  const [board, setBoard] = useState(START);
  const [view, setView] = useState<'sort' | 'shelf' | 'week'>('sort');
  const [aim, setAim] = useState<Verdict | null>(null);
  const [leaving, setLeaving] = useState<{verdict: Verdict; when?: WhenId} | null>(null);
  const [isShelving, setShelving] = useState(false);
  const [open, setOpen] = useState<WhenId | null>(null);
  const [lastOpen, setLastOpen] = useState<WhenId>('review');
  const [done, setDone] = useState<string[]>([]);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const top = board.pile[0];
  const shelved = WHENS.reduce((sum, w) => sum + board.shelf[w.id].length, 0);

  const commit = (next: Board, text: string) => {
    const before = board;
    setBoard(next);
    setToast({text, undo: () => setBoard(before)});
  };

  // The card flies off first; the board changes once it is gone.
  useEffect(() => {
    if (leaving === null || top == null) return undefined;
    const timer = window.setTimeout(() => {
      const rest = board.pile.slice(1);
      if (leaving.verdict === 'week') commit({...board, pile: rest, week: [...board.week, top]}, \`Added to this week\`);
      else if (leaving.verdict === 'gone') commit({...board, pile: rest, gone: [top, ...board.gone]}, \`Let go\`);
      else {
        const when = leaving.when ?? 'review';
        commit({...board, pile: rest, shelf: {...board.shelf, [when]: [top, ...board.shelf[when]]}}, \`Back \${WHENS.find(w => w.id === when)?.name.toLowerCase()}\`);
      }
      setLeaving(null);
    }, 240);
    return () => window.clearTimeout(timer);
  });

  const decide = (verdict: Verdict) => {
    if (leaving !== null || top == null) return;
    if (verdict === 'shelf') setShelving(true);
    else setLeaving({verdict});
  };

  const openWhen = WHENS.find(w => w.id === lastOpen) ?? WHENS[0];

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <span {...stylex.props(styles.brand)}>
            <DriftMark />
            <Heading level={1}>Driftwood</Heading>
          </span>
        </header>
        <div {...stylex.props(styles.tabs)}>
          <SegmentedControl label="View" layout="fill" size="lg" style={{height: 48}} value={view} onChange={v => setView(v as typeof view)}>
            <SegmentedControlItem value="sort" label={\`Sort \${board.pile.length}\`} style={{height: 44}} />
            <SegmentedControlItem value="shelf" label={\`Shelf \${shelved}\`} style={{height: 44}} />
            <SegmentedControlItem value="week" label={\`Week \${board.week.length}\`} style={{height: 44}} />
          </SegmentedControl>
        </div>

        {view === 'sort' ? (
          <div {...stylex.props(styles.sea)}>
            <svg viewBox="0 0 390 210" preserveAspectRatio="none" aria-hidden {...stylex.props(styles.swell)}>
              <path d="M0 40q48-26 98 0t98 0 98 0 98 0v170H0Z" fill="var(--water-deep)" />
            </svg>
            {top == null ? (
              <div {...stylex.props(styles.middle)}>
                <EmptyState
                  title="All sorted"
                  description="Nothing left in the pile. New ideas will wait here for next Sunday."
                  actions={<Button label="See this week" variant="primary" style={{height: 48, paddingInline: 20}} onClick={() => setView('week')} />}
                />
              </div>
            ) : (
              <>
                <Deck pile={board.pile} leaving={leaving?.verdict ?? null} onAim={setAim} onVerdict={decide} />
                <div {...stylex.props(styles.actions)}>
                  <button type="button" {...stylex.props(styles.press, styles.action, aim === 'gone' && styles.actionAimed)} onClick={() => decide('gone')}>
                    <Icon icon={WavesIcon} size="md" />
                    Let go
                    <span {...stylex.props(styles.tally)}>{board.gone.length} so far</span>
                  </button>
                  <button type="button" {...stylex.props(styles.press, styles.action, aim === 'shelf' && styles.actionAimed)} onClick={() => decide('shelf')}>
                    <Icon icon={LayersIcon} size="md" />
                    Shelve
                    <span {...stylex.props(styles.tally)}>{shelved} waiting</span>
                  </button>
                  <button type="button" {...stylex.props(styles.press, styles.action, styles.actionMain, aim === 'week' && styles.actionAimed)} onClick={() => decide('week')}>
                    <Icon icon={CalendarCheckIcon} size="md" />
                    This week
                    <span {...stylex.props(styles.tally)}>{board.week.length} picked</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : view === 'shelf' ? (
          <div {...stylex.props(styles.scroll)}>
            {WHENS.map(w => (
              <button
                key={w.id}
                type="button"
                aria-label={\`\${w.name}, \${board.shelf[w.id].length} ideas\`}
                {...stylex.props(styles.press, styles.shelfRow)}
                onClick={() => {
                  setLastOpen(w.id);
                  setOpen(w.id);
                }}>
                <span {...stylex.props(styles.shelfHead)}>
                  <span {...stylex.props(styles.grow)}>
                    <p {...stylex.props(styles.title)}>{w.name}</p>
                    <p {...stylex.props(styles.sub)}>{board.shelf[w.id].length > 10 ? 'Getting crowded' : w.hint}</p>
                  </span>
                  <span {...stylex.props(styles.shelfCount)}>{board.shelf[w.id].length}</span>
                  <Icon icon={ChevronRightIcon} size="sm" />
                </span>
                <Stack ideas={board.shelf[w.id].slice(0, 19)} />
              </button>
            ))}
          </div>
        ) : (
          <div {...stylex.props(styles.scroll)}>
            <section aria-label="This week" {...stylex.props(styles.section)}>
              <Heading level={2}>Doing this week</Heading>
              {board.week.length === 0 ? <EmptyState title="Nothing picked yet" description="Throw a card to the right to put it here." /> : null}
              {board.week.map(idea => {
                const isDone = done.includes(idea.id);
                return (
                  <button
                    key={idea.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    {...stylex.props(styles.press, styles.item)}
                    onClick={() => setDone(isDone ? done.filter(id => id !== idea.id) : [...done, idea.id])}>
                    <span {...stylex.props(styles.check, isDone && styles.checkOn)}>
                      <Icon icon={CheckIcon} size="sm" color="inherit" />
                    </span>
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title, isDone && styles.struck)}>{idea.title}</p>
                      <p {...stylex.props(styles.sub)}>Saved {savedOn(idea.age)}</p>
                    </span>
                    <Slice idea={idea} size={40} />
                  </button>
                );
              })}
            </section>
            <section aria-label="Let go" {...stylex.props(styles.section)}>
              <Heading level={2}>Let go</Heading>
              {board.gone.map(idea => (
                <div key={idea.id} {...stylex.props(styles.item)}>
                  <Slice idea={idea} size={40} />
                  <span {...stylex.props(styles.grow)}>
                    <p {...stylex.props(styles.title)}>{idea.title}</p>
                    <p {...stylex.props(styles.sub)}>Kept {weeks(idea.age)} weeks</p>
                  </span>
                  <Button
                    label={\`Put back \${idea.title}\`}
                    variant="secondary"
                    style={{height: 44, paddingInline: 16, flexShrink: 0}}
                    onClick={() => commit({...board, gone: board.gone.filter(g => g.id !== idea.id), pile: [...board.pile, idea]}, 'Back in the pile')}>
                    Put back
                  </Button>
                </div>
              ))}
            </section>
          </div>
        )}
        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <BottomSheet label="Bring it back when" isOpen={isShelving} onOpenChange={setShelving} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>Bring it back when?</Heading>
          </div>
          {WHENS.map(w => (
            <button
              key={w.id}
              type="button"
              {...stylex.props(styles.press, styles.when)}
              onClick={() => {
                setShelving(false);
                setLeaving({verdict: 'shelf', when: w.id});
              }}>
              <span {...stylex.props(styles.grow)}>
                <p {...stylex.props(styles.title)}>{w.name}</p>
                <p {...stylex.props(styles.sub)}>{w.hint}</p>
              </span>
              <span {...stylex.props(styles.sub)}>{board.shelf[w.id].length === 0 ? 'Empty' : \`\${board.shelf[w.id].length} there\`}</span>
            </button>
          ))}
        </BottomSheet>

        <BottomSheet label={openWhen.name} isOpen={open !== null} onOpenChange={isOpen => setOpen(isOpen ? lastOpen : null)} height="capped" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheetHead)}>
            <Heading level={2}>{openWhen.name}</Heading>
          </div>
          {board.shelf[lastOpen].length === 0 ? <EmptyState title="This plank is empty" description="Shelve an idea here and it will wait." /> : null}
          {board.shelf[lastOpen].map(idea => (
            <div key={idea.id} {...stylex.props(styles.item)}>
              <Slice idea={idea} size={40} />
              <span {...stylex.props(styles.grow)}>
                <p {...stylex.props(styles.title)}>{idea.title}</p>
                <p {...stylex.props(styles.sub)}>Saved {savedOn(idea.age)}</p>
              </span>
              <Button
                label={\`Sort now: \${idea.title}\`}
                variant="secondary"
                style={{height: 44, paddingInline: 16, flexShrink: 0}}
                onClick={() => {
                  commit({...board, pile: [idea, ...board.pile], shelf: {...board.shelf, [lastOpen]: board.shelf[lastOpen].filter(s => s.id !== idea.id)}}, 'On top of the pile');
                  setOpen(null);
                  setView('sort');
                }}>
                Sort now
              </Button>
            </div>
          ))}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};