var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Context Window Manager — what fills an agent's memory, what survives, what it costs ("Ballast").
 *
 * Frame: top bar (52px) | budget bar across the page | item list beside a
 * forecast and cost column (340px).
 *
 * Every item is a block in the budget bar, drawn at its true size. Pointing at
 * a row lights its block and the other way round. Pinning decides what survives
 * compaction, evicting frees space now, and dragging the marker on the bar
 * moves the compaction point. The forecast and the cost per turn follow all three.
 *
 * Responsive contract:
 * - >=1040px: list and side column sit next to each other.
 * - <1040px: the side column moves below the list.
 * - <640px: rows drop their size bar and keep name, tokens, pin and evict.
 *   The budget bar keeps every block and loses its inner scale labels.
 *
 * Container policy: no cards. The budget bar is the one heavy object, and the
 * list is hairline rows on the page.
 *
 * Fixture policy: fixed token counts, turn numbers and prices. Totals, turns
 * left and cost per turn are computed from the items that are loaded.
 */

import {useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {LockIcon, PinIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

const WINDOW = 200000;
const TURN = 18;
/** Average growth over the last ten turns. */
const PER_TURN = 4900;
/** Dollars per million tokens reread from cache. */
const REREAD_PRICE = 0.3;
const STALE_AFTER = 10;

type Kind = 'base' | 'files' | 'skills' | 'tools' | 'messages';
const KINDS: {id: Kind; label: string; color: string}[] = [
  {id: 'base', label: 'Always loaded', color: 'var(--b-base)'},
  {id: 'files', label: 'Files', color: 'var(--b-files)'},
  {id: 'skills', label: 'Skills', color: 'var(--b-skills)'},
  {id: 'tools', label: 'Tool results', color: 'var(--b-tools)'},
  {id: 'messages', label: 'Messages', color: 'var(--b-messages)'},
];
const COLOR = Object.fromEntries(KINDS.map(kind => [kind.id, kind.color])) as Record<Kind, string>;

interface Item {
  id: string;
  kind: Kind;
  name: string;
  note: string;
  tokens: number;
  /** Turn it was last read. Zero means it was never used. */
  used: number;
}

const ITEMS: Item[] = [
  {id: 'prompt', kind: 'base', name: 'System prompt', note: 'Loaded on every turn', tokens: 3100, used: 18},
  {id: 'defs', kind: 'base', name: 'Tool definitions', note: '14 tools', tokens: 5800, used: 18},
  {id: 'rules', kind: 'base', name: 'Workspace rules', note: 'Loaded on every turn', tokens: 1100, used: 18},
  {id: 'routes', kind: 'files', name: 'checkout/routes.ts', note: 'Read by the agent', tokens: 14200, used: 17},
  {id: 'arch', kind: 'files', name: 'docs/architecture.md', note: 'Read by the agent', tokens: 11300, used: 4},
  {id: 'session', kind: 'files', name: 'checkout/session.ts', note: 'Read by the agent', tokens: 9800, used: 6},
  {id: 'runbook', kind: 'files', name: 'notes/latency-runbook.md', note: 'Added by you', tokens: 6400, used: 16},
  {id: 'pkg', kind: 'files', name: 'package.json', note: 'Read by the agent', tokens: 2100, used: 3},
  {id: 'load', kind: 'files', name: 'scripts/load-test.sh', note: 'Read by the agent', tokens: 1900, used: 11},
  {id: 'profiler', kind: 'skills', name: 'perf-profiler', note: 'Loaded by the agent', tokens: 4200, used: 15},
  {id: 'traces', kind: 'skills', name: 'trace-reader', note: 'Loaded by the agent', tokens: 3300, used: 15},
  {id: 'review', kind: 'skills', name: 'pr-review', note: 'Workspace default', tokens: 2700, used: 0},
  {id: 'trace', kind: 'tools', name: 'Trace export, 1,204 spans', note: 'trace get 8f21', tokens: 18600, used: 15},
  {id: 'test', kind: 'tools', name: 'Test output, 312 passed', note: 'npm test', tokens: 7400, used: 8},
  {id: 'explain', kind: 'tools', name: 'Query plan for carts', note: 'psql', tokens: 3200, used: 14},
  {id: 'git', kind: 'tools', name: 'Last 60 commits', note: 'git log', tokens: 2300, used: 2},
  {id: 'early', kind: 'messages', name: 'Turns 1 to 12', note: '24 messages', tokens: 16900, used: 18},
  {id: 'late', kind: 'messages', name: 'Turns 13 to 18', note: '11 messages', tokens: 11200, used: 18},
  {id: 'thought', kind: 'messages', name: 'Thinking', note: '6 blocks', tokens: 4800, used: 18},
];
const SUMMARY: Item = {id: 'summary', kind: 'messages', name: 'Summary of turns 1 to 18', note: 'Written by compaction', tokens: 3900, used: 18};

/** Tokens in the window at the end of each turn so far. */
const HISTORY = [16200, 24800, 33900, 47100, 52600, 63700, 66900, 75800, 79300, 84100, 88700, 92400, 97800, 103100, 119800, 122900, 126200, 130300];

const MODELS = [
  {name: 'Cascade Pro', tokens: '412K', cost: 1.86},
  {name: 'Cascade Reason', tokens: '58K', cost: 0.92},
  {name: 'Cascade Flash', tokens: '730K', cost: 0.44},
];

const full = (n: number) => n.toLocaleString('en-US');
const kilo = (n: number) => \`\${(n / 1000).toFixed(1)}K\`;
const total = (items: Item[]) => items.reduce((sum, item) => sum + item.tokens, 0);
const isStale = (item: Item) => item.kind !== 'base' && item.kind !== 'messages' && item.used > 0 && TURN - item.used >= STALE_AFTER;
const lastUsed = (item: Item) => (item.used === 0 ? 'Never used' : item.used >= TURN - 1 ? 'In use' : \`Last used \${TURN - item.used} turns ago\`);
/** Base items and skills reload on their own. Everything else needs a pin to survive. */
const survives = (item: Item, pins: string[]) => item.kind === 'base' || item.kind === 'skills' || pins.includes(item.id) || item.id === SUMMARY.id;

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const NARROW = '@media (max-width: 1039px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** The interface is ink on paper so the five sources own all of the color. */
const theme = {
  '--color-accent': 'light-dark(#1B1D21, #F1EFEA)',
  '--color-text-accent': 'light-dark(#1B1D21, #F1EFEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181A)',
  '--color-accent-muted': 'light-dark(rgba(27, 29, 33, 0.07), rgba(241, 239, 234, 0.10))',
  '--color-background-body': 'light-dark(#FFFFFF, #131416)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1F22)',
  '--color-text-secondary': 'light-dark(#5C6067, #A6A8AD)',
  '--b-base': 'light-dark(#6B7280, #8D95A3)',
  '--b-files': 'light-dark(#2F62C9, #7DA2F0)',
  '--b-skills': 'light-dark(#B47A0C, #E0B04E)',
  '--b-tools': 'light-dark(#CF4B35, #F08D78)',
  '--b-messages': 'light-dark(#1E8574, #5CC4B0)',
  '--b-empty': 'light-dark(#F0F0EE, #212327)',
  '--b-hatch': 'light-dark(#DADAD6, #33363B)',
  '--b-warn': 'light-dark(#8F5A00, #EDBB5C)',
  '--b-warn-wash': 'light-dark(rgba(180, 122, 12, 0.10), rgba(224, 176, 78, 0.12))',
} as CSSProperties;

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  block: {display: 'block'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textAlign: 'end'},
  warn: {color: 'var(--b-warn)'},

  bar: {maxWidth: 1440, marginInline: 'auto', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInlineStart: {default: 32, [PHONE]: 16}, paddingInlineEnd: {default: 28, [PHONE]: 12}},
  mark: {width: 24, height: 24, flexShrink: 0},
  page: {maxWidth: 1440, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBottom: 56},

  // ---- budget ----
  head: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 24, rowGap: 2, paddingTop: {default: 20, [PHONE]: 14}, marginBottom: 14},
  big: {fontSize: {default: '2.5rem', [PHONE]: '2rem'}, lineHeight: {default: '48px', [PHONE]: '40px'}, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', marginInlineStart: -2},
  budget: {position: 'relative', height: {default: 72, [PHONE]: 60}, borderRadius: 14, backgroundColor: 'var(--b-empty)', touchAction: 'pan-y'},
  clip: {position: 'absolute', inset: 0, borderRadius: 14, overflow: 'hidden'},
  beyond: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, backgroundImage: 'repeating-linear-gradient(135deg, var(--b-hatch) 0 1.5px, transparent 1.5px 8px)'},
  block_: {position: 'absolute', insetBlock: 0, boxSizing: 'border-box', borderInlineEndWidth: 1.5, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-background-body)', cursor: 'pointer', transitionProperty: 'inset-inline-start, width, opacity', transitionDuration: {default: '420ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  dim: {opacity: 0.26},
  pinned: {position: 'absolute', bottom: 8, insetInlineStart: '50%', width: 6, height: 6, marginInlineStart: -3, borderRadius: 3, backgroundColor: 'var(--color-background-body)'},
  at: (left: string, width: string) => ({insetInlineStart: left, width}),
  from: (left: string) => ({insetInlineStart: left}),
  wide: (width: string) => ({width}),
  fill: (color: string) => ({backgroundColor: color}),
  marker: {position: 'absolute', insetBlock: -8, width: 28, marginInlineStart: -14, cursor: 'ew-resize', touchAction: 'none', outline: 'none', zIndex: 1},
  markerLine: {position: 'absolute', insetBlock: 0, insetInlineStart: 12.75, width: 2.5, borderRadius: 2, backgroundColor: 'var(--color-accent)'},
  markerGrip: {position: 'absolute', top: '50%', insetInlineStart: 7, width: 14, height: 28, marginTop: -14, borderRadius: 7, backgroundColor: 'var(--color-accent)', boxShadow: '0 0 0 3px var(--color-background-body)'},
  markerFocus: {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2, borderRadius: 8},
  scale: {position: 'relative', height: 20, marginTop: 14},
  scaleLabel: {position: 'absolute', color: 'var(--color-text-primary)', transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontWeight: 500},
  scaleStart: {position: 'absolute', insetInlineStart: 0},
  scaleEnd: {position: 'absolute', insetInlineEnd: 0},

  after: {position: 'relative', height: 20, marginTop: 12},
  afterBar: {position: 'absolute', insetInline: 0, top: 4, height: 12, borderRadius: 4, overflow: 'hidden'},
  afterText: {position: 'absolute', top: 0, paddingInlineStart: 12},

  // ---- body ----
  cols: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 340px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 40, marginTop: 32},
  kinds: {display: 'flex', flexWrap: 'wrap', gap: 6},
  kind: {display: 'inline-flex', alignItems: 'center', gap: 7, height: {default: 32, [PHONE]: 36}, paddingInline: 11, borderRadius: 'var(--radius-full)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', fontVariantNumeric: 'tabular-nums', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  kindOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)', boxShadow: 'none'},
  swatch: {width: 10, height: 10, borderRadius: 3, flexShrink: 0},
  tools: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14},
  search: {flexGrow: 1, flexBasis: {default: 180, [PHONE]: 140}, maxWidth: {default: 300, [PHONE]: 'none'}},
  notice: {display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, minHeight: 44, boxSizing: 'border-box', paddingBlock: 6, paddingInlineStart: 14, paddingInlineEnd: 8, borderRadius: 12, backgroundColor: 'var(--b-warn-wash)', color: 'var(--b-warn)', fontWeight: 500},
  rows: {listStyle: 'none', margin: 0, marginTop: 10, padding: 0},
  row: {display: 'grid', gridTemplateColumns: {default: '10px minmax(0, 1fr) 128px 64px 72px', [PHONE]: '10px minmax(0, 1fr) 52px 72px'}, alignItems: 'center', columnGap: {default: 14, [PHONE]: 10}, minHeight: 52, marginInline: -12, paddingInline: 12, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  meter: {display: {default: 'block', [PHONE]: 'none'}, height: 6, borderRadius: 3, backgroundColor: 'var(--b-empty)', overflow: 'hidden'},
  meterFill: {display: 'block', height: '100%', borderRadius: 3, minWidth: 3},
  acts: {display: 'flex', justifyContent: 'flex-end', gap: 2},
  pin: {display: 'grid', placeItems: 'center', width: {default: 32, [PHONE]: 34}, height: {default: 32, [PHONE]: 36}, borderRadius: 'var(--radius-full)', color: 'var(--color-text-secondary)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  pinOn: {color: 'var(--color-on-accent)', backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}},
  lock: {display: 'grid', placeItems: 'center', width: 32, height: 32, color: 'var(--color-text-secondary)'},
  gone: {marginTop: 28},
  goneRow: {display: 'flex', alignItems: 'center', gap: 14, minHeight: 44, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- side ----
  side: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr)', [NARROW]: 'repeat(auto-fit, minmax(300px, 1fr))'}, gap: 36, alignContent: 'start'},
  lead: {fontSize: '1.125rem', lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em', textWrap: 'balance'},
  chart: {display: 'block', width: '100%', height: 'auto', marginTop: 12, overflow: 'visible'},
  axis: {fontSize: 11, fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'},
  model: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto 52px', alignItems: 'center', columnGap: 12, minHeight: 36, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  sum: {borderBottomWidth: 0, fontWeight: 600},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function BallastMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M2 5h20l-3.2 13.2A2.4 2.4 0 0 1 16.5 20h-9a2.4 2.4 0 0 1-2.3-1.8z" fill="none" style={{stroke: 'var(--color-accent)'}} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M4.6 12.2h14.8l-1.3 5.3a1 1 0 0 1-1 .8H6.9a1 1 0 0 1-1-.8z" style={{fill: 'var(--color-accent)'}} />
    </svg>
  );
}

/** Lays items end to end across the window, as percentages of it. */
function layOut(items: Item[]) {
  let at = 0;
  return items.map(item => {
    const slot = {item, left: (at / WINDOW) * 100, width: (item.tokens / WINDOW) * 100};
    at += item.tokens;
    return slot;
  });
}

function BudgetBar({items, pins, kind, hover, limit, onHover, onKind, onLimit}: {items: Item[]; pins: string[]; kind: Kind | null; hover: string | null; limit: number; onHover: (id: string | null) => void; onKind: (kind: Kind) => void; onLimit: (limit: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const share = ((event.clientX - rect.left) / rect.width) * 100;
    onLimit(Math.min(95, Math.max(30, Math.round(share))));
  };
  const onKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : event.key === 'PageUp' ? 10 : event.key === 'PageDown' ? -10 : 0;
    if (step === 0) return;
    event.preventDefault();
    onLimit(Math.min(95, Math.max(30, limit + step)));
  };
  return (
    <div ref={box} {...stylex.props(s.budget)}>
      <div {...stylex.props(s.clip)}>
        <div {...stylex.props(s.beyond, s.wide(\`\${100 - limit}%\`))} />
        {layOut(items).map(({item, left, width}) => (
          <div
            key={item.id}
            title={\`\${item.name}, \${full(item.tokens)} tokens\`}
            onMouseEnter={() => onHover(item.id)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onKind(item.kind)}
            {...stylex.props(s.block_, s.fill(COLOR[item.kind]), s.at(\`\${left}%\`, \`\${width}%\`), (hover !== null ? hover !== item.id : kind !== null && kind !== item.kind) && s.dim)}>
            {pins.includes(item.id) && <span {...stylex.props(s.pinned)} />}
          </div>
        ))}
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Compact when the window reaches"
        aria-valuemin={30}
        aria-valuemax={95}
        aria-valuenow={limit}
        aria-valuetext={\`\${limit}%, \${full(limit * 2000)} tokens\`}
        onKeyDown={onKey}
        onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={move}
        {...stylex.props(s.marker, s.markerFocus, s.from(\`\${limit}%\`))}>
        <span {...stylex.props(s.markerLine)} />
        <span {...stylex.props(s.markerGrip)} />
      </div>
    </div>
  );
}

function Forecast({used, after, limit, turnsLeft}: {used: number; after: number; limit: number; turnsLeft: number}) {
  const W = 340;
  const H = 172;
  const TURNS = 36;
  const top = 8;
  const base = H - 24;
  const x = (turn: number) => (turn / TURNS) * W;
  const ceiling = Math.max(limit * 2000, HISTORY[TURN - 1]) * 1.12;
  const y = (tokens: number) => base - (tokens / ceiling) * (base - top);
  const past = HISTORY.map((tokens, i) => \`L\${x(i + 1).toFixed(1)} \${y(tokens).toFixed(1)}\`).join(' ');
  // Climb to the limit, fall to what survives, and climb again until the chart ends.
  const points: [number, number][] = [[TURN, used]];
  let turn = TURN;
  let level = used;
  const cap = limit * 2000;
  while (turn < TURNS && points.length < 20) {
    const steps = Math.max(0, (cap - level) / PER_TURN);
    if (turn + steps >= TURNS || steps === 0) {
      if (steps > 0) {
        points.push([TURNS, level + (TURNS - turn) * PER_TURN]);
        break;
      }
      if (after >= cap) break;
    } else {
      turn += steps;
      points.push([turn, cap]);
    }
    points.push([turn, after]);
    level = after;
  }
  const future = points.map(([t, tokens], i) => \`\${i === 0 ? 'M' : 'L'}\${x(t).toFixed(1)} \${y(tokens).toFixed(1)}\`).join(' ');
  return (
    <section aria-label="Forecast">
      <div {...stylex.props(s.lead)} role="status">
        {turnsLeft <= 0 ? 'Compacts on the next turn' : \`About \${turnsLeft} \${turnsLeft === 1 ? 'turn' : 'turns'} until compaction\`}
      </div>
      <div {...stylex.props(s.small)}>This chat grows by {kilo(PER_TURN)} a turn</div>
      <svg viewBox={\`0 0 \${W} \${H}\`} role="img" aria-label={\`Tokens by turn. \${full(used)} now, compaction at \${full(cap)}, then about \${full(after)}.\`} {...stylex.props(s.chart)}>
        <line x1="0" x2={W} y1={base} y2={base} style={{stroke: 'var(--color-border-emphasized)'}} />
        <line x1="0" x2={W} y1={y(cap)} y2={y(cap)} style={{stroke: 'var(--color-text-secondary)'}} strokeDasharray="2 4" />
        <text x="0" y={y(cap) - 6} {...stylex.props(s.axis)}>
          {limit * 2}K
        </text>
        <path d={\`M0 \${base} \${past} L\${x(TURN)} \${base} Z\`} style={{fill: 'var(--b-empty)'}} />
        <path d={\`M0 \${base} \${past}\`} fill="none" style={{stroke: 'var(--color-accent)'}} strokeWidth="2" strokeLinejoin="round" />
        {used < HISTORY[TURN - 1] && <line x1={x(TURN)} x2={x(TURN)} y1={y(HISTORY[TURN - 1])} y2={y(used)} style={{stroke: 'var(--color-accent)'}} strokeWidth="2" />}
        <path d={future} fill="none" style={{stroke: 'var(--color-accent)'}} strokeWidth="1.75" strokeDasharray="5 4" strokeLinejoin="round" />
        <circle cx={x(TURN)} cy={y(used)} r="4.5" style={{fill: 'var(--color-accent)', stroke: 'var(--color-background-body)'}} strokeWidth="2.5" />
        <text x="0" y={H - 6} {...stylex.props(s.axis)}>
          Turn 1
        </text>
        <text x={x(TURN)} y={H - 6} textAnchor="middle" {...stylex.props(s.axis)}>
          Now
        </text>
        <text x={W} y={H - 6} textAnchor="end" {...stylex.props(s.axis)}>
          Turn {TURNS}
        </text>
      </svg>
    </section>
  );
}

function Costs({used}: {used: number}) {
  const spent = MODELS.reduce((sum, model) => sum + model.cost, 0);
  return (
    <section aria-label="Cost">
      <div {...stylex.props(s.lead)} role="status">
        \${((used / 1e6) * REREAD_PRICE).toFixed(3)} a turn to reread this
      </div>
      <div {...stylex.props(s.small)} style={{marginBottom: 8}}>
        Before the model writes anything new
      </div>
      {MODELS.map(model => (
        <div key={model.name} {...stylex.props(s.model)}>
          <span>{model.name}</span>
          <span {...stylex.props(s.small, s.num)}>{model.tokens}</span>
          <span {...stylex.props(s.num)}>\${model.cost.toFixed(2)}</span>
        </div>
      ))}
      <div {...stylex.props(s.model, s.sum)}>
        <span>This session so far</span>
        <span {...stylex.props(s.small, s.num)} style={{fontWeight: 400}}>
          1.2M
        </span>
        <span {...stylex.props(s.num)}>\${spent.toFixed(2)}</span>
      </div>
    </section>
  );
}

// ============= PAGE =============

interface State {
  items: Item[];
  gone: Item[];
  pins: string[];
}

export default function AiChatContextManager() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [state, setState] = useState<State>({items: ITEMS, gone: [], pins: ['runbook', 'routes']});
  const [limit, setLimit] = useState(80);
  const [kind, setKind] = useState<Kind | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('size');
  const toast = useToast();
  const {items, gone, pins} = state;

  const used = total(items);
  const kept = items.filter(item => survives(item, pins));
  const summarized = items.some(item => item.kind === 'messages' && item.id !== SUMMARY.id && !pins.includes(item.id));
  const after = summarized && !kept.some(item => item.id === SUMMARY.id) ? [...kept, SUMMARY] : kept;
  const afterTotal = total(after);
  const turnsLeft = Math.floor((limit * 2000 - used) / PER_TURN);
  const stale = items.filter(item => isStale(item) && !pins.includes(item.id));
  const largest = Math.max(...items.map(item => item.tokens));

  const shown = useMemo(
    () =>
      items
        .filter(item => (kind === null || item.kind === kind) && \`\${item.name} \${item.note}\`.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => (sort === 'size' ? b.tokens - a.tokens : a.used - b.used || b.tokens - a.tokens)),
    [items, kind, query, sort],
  );

  const undoable = (body: string, next: State) => {
    const previous = state;
    setState(next);
    setHover(null);
    const dismiss = toast({
      body,
      uniqueID: 'context',
      collisionBehavior: 'overwrite',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setState(previous);
            dismiss();
          }}
        />
      ),
    });
  };
  const evict = (out: Item[]) => {
    const ids = new Set(out.map(item => item.id));
    undoable(\`\${out.length === 1 ? out[0].name : \`\${out.length} items\`} evicted, \${kilo(total(out))} freed\`, {items: items.filter(item => !ids.has(item.id)), gone: [...out, ...gone], pins: pins.filter(id => !ids.has(id))});
  };
  const load = (item: Item) => {
    const order = [...ITEMS, SUMMARY].map(other => other.id);
    setState({...state, gone: gone.filter(other => other.id !== item.id), items: [...items, item].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))});
  };
  const compact = () => {
    const out = items.filter(item => !survives(item, pins));
    undoable(\`Compacted. \${kilo(used - afterTotal)} freed.\`, {items: after, gone: [...out.filter(item => item.kind !== 'messages'), ...gone], pins});
  };
  const togglePin = (id: string) => setState({...state, pins: pins.includes(id) ? pins.filter(other => other !== id) : [...pins, id]});

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <BallastMark />
              <span {...stylex.props(s.grow, s.truncate)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1} style={{display: 'inline'}}>
                  Checkout latency
                </Heading>
                {!isPhone && <span {...stylex.props(s.quiet)}>&ensp;Turn {TURN}</span>}
              </span>
              <Button label="Compact now" variant="primary" isDisabled={used === afterTotal} onClick={compact} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section aria-label="Budget">
                <div {...stylex.props(s.head)}>
                  <span {...stylex.props(s.big)} role="status">
                    {full(used)} tokens
                  </span>
                  <span {...stylex.props(s.quiet, s.num)}>{full(WINDOW - used)} free of 200K</span>
                </div>
                <BudgetBar items={items} pins={pins} kind={kind} hover={hover} limit={limit} onHover={setHover} onKind={next => setKind(kind === next ? null : next)} onLimit={setLimit} />
                <div {...stylex.props(s.scale, s.small)}>
                  <span {...stylex.props(s.scaleStart)}>0</span>
                  <span {...stylex.props(s.scaleLabel, s.from(\`\${Math.min(isPhone ? 72 : 90, Math.max(isPhone ? 28 : 10, limit))}%\`))}>
                    Compacts at {limit * 2}K
                  </span>
                  {(limit < 78 || !isPhone) && <span {...stylex.props(s.scaleEnd)}>200K</span>}
                </div>
                <div {...stylex.props(s.after)}>
                  <span {...stylex.props(s.afterBar)} role="img" aria-label={\`\${full(afterTotal)} tokens would remain after compaction\`}>
                    {layOut(after).map(({item, left, width}) => (
                      <span key={item.id} {...stylex.props(s.block_, s.fill(COLOR[item.kind]), s.at(\`\${left}%\`, \`\${width}%\`), hover !== null && hover !== item.id && s.dim)} />
                    ))}
                  </span>
                  <span {...stylex.props(s.small, s.afterText, s.from(\`\${(afterTotal / WINDOW) * 100}%\`))}>{kilo(afterTotal)} stays after compaction</span>
                </div>
              </section>

              <div {...stylex.props(s.cols)}>
                <section aria-label="Loaded items" style={{minWidth: 0}}>
                  <div role="group" aria-label="Show" {...stylex.props(s.kinds)}>
                    <Tap xstyle={[s.kind, kind === null && s.kindOn]} aria-pressed={kind === null} onClick={() => setKind(null)}>
                      All
                    </Tap>
                    {KINDS.map(option => {
                      const size = total(items.filter(item => item.kind === option.id));
                      return (
                        <Tap key={option.id} xstyle={[s.kind, kind === option.id && s.kindOn]} aria-pressed={kind === option.id} onClick={() => setKind(kind === option.id ? null : option.id)}>
                          <span {...stylex.props(s.swatch, s.fill(option.color))} />
                          {option.label}
                          <span style={{opacity: 0.72}}>{Math.round(size / 1000)}K</span>
                        </Tap>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.tools)}>
                    <div {...stylex.props(s.search)}>
                      <TextInput label="Find an item" isLabelHidden placeholder="Find an item" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
                    </div>
                    {!isPhone && <span {...stylex.props(s.grow)} />}
                    <SegmentedControl label="Order" value={sort} onChange={setSort}>
                      <SegmentedControlItem value="size" label="Largest" />
                      <SegmentedControlItem value="age" label={isPhone ? 'Oldest' : 'Least recent'} />
                    </SegmentedControl>
                  </div>
                  {stale.length > 0 && kind === null && query === '' && (
                    <div {...stylex.props(s.notice)}>
                      <span {...stylex.props(s.grow)}>
                        {stale.length} {stale.length === 1 ? 'item' : 'items'} unused for {STALE_AFTER} turns
                      </span>
                      <span style={{flexShrink: 0}}>
                        <Button label={\`Evict \${kilo(total(stale))}\`} size="sm" onClick={() => evict(stale)} />
                      </span>
                    </div>
                  )}
                  {shown.length === 0 ? (
                    <div style={{paddingBlock: 48}}>
                      <EmptyState
                        title="Nothing matches"
                        description={query === '' ? 'Nothing of this kind is loaded.' : 'Try a different name.'}
                        actions={
                          <Button
                            label="Show everything"
                            onClick={() => {
                              setKind(null);
                              setQuery('');
                            }}
                          />
                        }
                      />
                    </div>
                  ) : (
                    <ul {...stylex.props(s.rows)}>
                      {shown.map(item => {
                        const isPinned = pins.includes(item.id);
                        return (
                          <li key={item.id} onMouseEnter={() => setHover(item.id)} onMouseLeave={() => setHover(null)} {...stylex.props(s.row, hover === item.id && s.rowOn)}>
                            <span {...stylex.props(s.swatch, s.fill(COLOR[item.kind]))} />
                            <span style={{minWidth: 0}}>
                              <span {...stylex.props(s.block, s.truncate)} style={{fontWeight: 500}} title={item.name}>
                                {item.name}
                              </span>
                              <span {...stylex.props(s.block, s.truncate, s.small)}>
                                {isPhone ? '' : \`\${item.note}, \`}
                                <span {...stylex.props((isStale(item) || item.used === 0) && !isPinned && s.warn)}>{isPhone ? lastUsed(item) : lastUsed(item).replace(/^[A-Z]/, letter => letter.toLowerCase())}</span>
                              </span>
                            </span>
                            <span aria-hidden="true" {...stylex.props(s.meter)}>
                              <span {...stylex.props(s.meterFill, s.fill(COLOR[item.kind]), s.wide(\`\${(item.tokens / largest) * 100}%\`))} />
                            </span>
                            <span {...stylex.props(s.num)}>{kilo(item.tokens)}</span>
                            <span {...stylex.props(s.acts)}>
                              {item.kind === 'base' ? (
                                <span {...stylex.props(s.lock)} title="Loaded on every turn">
                                  <Icon icon={LockIcon} size="xsm" color="inherit" aria-label="Always loaded" />
                                </span>
                              ) : (
                                <>
                                  <Tap xstyle={[s.pin, isPinned && s.pinOn]} aria-pressed={isPinned} aria-label={\`Keep \${item.name} through compaction\`} title={isPinned ? 'Kept through compaction' : 'Keep through compaction'} onClick={() => togglePin(item.id)}>
                                    <Icon icon={PinIcon} size="sm" color="inherit" />
                                  </Tap>
                                  <IconButton label={\`Evict \${item.name}\`} tooltip="Evict" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => evict([item])} />
                                </>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {gone.length > 0 && (
                    <section aria-label="Evicted" {...stylex.props(s.gone)}>
                      <Heading level={4} accessibilityLevel={2} style={{marginBottom: 8}}>
                        Evicted
                      </Heading>
                      {gone.map(item => (
                        <div key={item.id} {...stylex.props(s.goneRow)}>
                          <span {...stylex.props(s.grow, s.truncate, s.quiet)}>{item.name}</span>
                          <span {...stylex.props(s.num, s.quiet)}>{kilo(item.tokens)}</span>
                          <Button label="Load again" aria-label={\`Load \${item.name} again\`} size="sm" variant="ghost" onClick={() => load(item)} />
                        </div>
                      ))}
                    </section>
                  )}
                </section>

                <div {...stylex.props(s.side)}>
                  <Forecast used={used} after={afterTotal} limit={limit} turnsLeft={turnsLeft} />
                  <Costs used={used} />
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};