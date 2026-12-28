var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Seatsmith: see every seat you pay for, and stop paying for the empty ones.
 *
 * Frame: LayoutHeader 56 (mark, vendor, renewal date) | LayoutContent (one
 * square per seat, placed by when it was last used, then the people behind the
 * empty ones) | LayoutPanel end 352 (the bill today and after, spare seats).
 *
 * The 240 squares are the chart, the filter and the headline. Drag the line to
 * decide what counts as unused; the list, the count and the bill follow it.
 *
 * Responsive contract:
 * - >=1140px: seats with the bill beside them.
 * - <1140px: the bill follows the list.
 * - <700px: squares shrink to three across; rows drop the team and the price.
 *
 * Fixture policy: 240 people built from fixed name lists. No clocks, no chance.
 */

import {useCallback, useEffect, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {LockIcon, SearchIcon} from 'lucide-react';

// ============= SEATS =============

type Plan = 'edit' | 'view';
const PRICE: Record<Plan, number> = {edit: 540, view: 144};
const SAVE_DOWN = PRICE.edit - PRICE.view;
const TEAMS = ['Design', 'Product', 'Marketing', 'Sales', 'Engineering', 'Support'];
const NEVER = 13;

interface Seat {
  id: number;
  name: string;
  team: string;
  plan: Plan;
  /** Weeks since last opened. 13 means never. */
  weeks: number;
  days: number;
  /** Pays to edit but only ever looks. */
  onlyLooks: boolean;
  lock?: string;
}

const FIRST = ['Ada', 'Ben', 'Carla', 'Dev', 'Elif', 'Felix', 'Gita', 'Hugo', 'Ines', 'Jonah', 'Keiko', 'Liam', 'Mara', 'Nico', 'Opal', 'Pablo', 'Quinn', 'Rosa', 'Sami', 'Tess', 'Uma', 'Victor', 'Wren', 'Yusuf'];
const LAST = ['Moreno', 'Okafor', 'Lindqvist', 'Tanaka', 'Haddad', 'Novak', 'Reyes', 'Fontaine', 'Whitlock', 'Bae', 'Marchetti', 'Osei', 'Kaplan', 'Duarte', 'Singh', 'Petrov', 'Young', 'Abara', 'Costa'];
const PER_WEEK = [84, 31, 19, 12, 9, 7, 6, 8, 9, 7, 6, 8, 12, 22];

const SEATS: Seat[] = [];
PER_WEEK.forEach((count, weeks) => {
  for (let n = 0; n < count; n++) {
    const id = SEATS.length;
    const plan: Plan = (id * 7) % 5 === 0 ? 'view' : 'edit';
    SEATS.push({
      id,
      name: \`\${FIRST[(id * 5) % FIRST.length]} \${LAST[(id * 11) % LAST.length]}\`,
      team: TEAMS[(id * 13 + (weeks > 5 ? id % 3 : 0)) % TEAMS.length],
      plan,
      weeks,
      days: weeks * 7 + (id % 7),
      onlyLooks: plan === 'edit' && weeks < NEVER && (id * 17) % 23 < 4,
      lock: id === 192 || id === 221 ? 'On leave until September' : id === 176 || id === 207 ? 'Paid for by their agency' : undefined,
    });
  }
});

const INVITED = ['January', 'February', 'March', 'April', 'May'];

type Fate = 'taken' | 'moved';
const usd = (n: number) => \`$\${Math.round(n).toLocaleString('en-US')}\`;
const people = (n: number) => \`\${n} \${n === 1 ? 'person' : 'people'}\`;
const seats = (n: number) => \`\${n} \${n === 1 ? 'seat' : 'seats'}\`;
const seen = (seat: Seat) => (seat.weeks === NEVER ? \`Never, since \${INVITED[(seat.id * 3 + Math.floor(seat.id / 5)) % INVITED.length]}\` : seat.days === 0 ? 'Today' : seat.days === 1 ? 'Yesterday' : \`\${seat.days} days ago\`);

// ============= STYLES =============

const NARROW = '@media (max-width: 699px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const ROW = {default: 'minmax(0, 1.500fr) minmax(0, 1fr) 160px 72px 214px', [NARROW]: 'minmax(0, 1fr) auto'};

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600},
  vendor: {fontSize: 14, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  page: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: {default: '28px 48px', [NARROW]: '18px 32px'}},
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16, marginBlockEnd: 20},
  topWords: {flex: '1 1 320px'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 38, [NARROW]: 30}, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.035em', textWrap: 'balance', fontVariantNumeric: 'tabular-nums'},
  sub: {margin: 0, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- the seats ----
  map: {position: 'relative', touchAction: 'pan-y', userSelect: 'none'},
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  seat: {cursor: 'pointer', transition: {default: 'fill .18s, opacity .18s', [CALM]: 'none'}},
  line: {position: 'absolute', insetBlock: 0, width: 28, marginInlineStart: -14, display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'ew-resize', touchAction: 'none', borderRadius: 14, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  lineBar: {flex: 1, width: 2, backgroundColor: 'var(--color-text-primary)'},
  lineGrip: {position: 'absolute', insetBlockStart: 0, width: 24, height: 32, borderRadius: 12, backgroundColor: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3},
  lineGripBar: {width: 2, height: 12, borderRadius: 1, backgroundColor: 'var(--color-background-body)'},
  lineWord: {position: 'absolute', insetBlockStart: 6, whiteSpace: 'nowrap', fontSize: 14, lineHeight: '20px', fontWeight: 600, pointerEvents: 'none'},
  weeks: {position: 'relative', height: 26, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  week: {position: 'absolute', insetBlockStart: 8, transform: 'translateX(-50%)', whiteSpace: 'nowrap'},
  weekFirst: {transform: 'none'},
  weekLast: {transform: 'none', insetInlineEnd: 0},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, alignItems: 'center', minHeight: 44, marginBlockStart: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7},
  chip: {width: 11, height: 11, borderRadius: 3},
  chipEmpty: {borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--seat-gone)', boxSizing: 'border-box'},
  who: {marginInlineStart: 'auto', color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- the list ----
  bar: {display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBlockStart: 14, marginBlockEnd: 6},
  search: {width: {default: 200, [NARROW]: 'calc(50% - 5px)'}},
  team: {width: {default: 150, [NARROW]: 'calc(50% - 5px)'}},
  list: {listStyle: 'none', margin: 0, padding: 0},
  row: {display: 'grid', gridTemplateColumns: ROW, columnGap: 16, alignItems: 'center', minHeight: {default: 48, [NARROW]: 62}, fontSize: 14, lineHeight: '20px', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  rowPick: {backgroundColor: 'var(--seat-tint)', boxShadow: '-12px 0 0 var(--seat-tint), 12px 0 0 var(--seat-tint)'},
  name: {fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  nameSub: {display: {default: 'none', [NARROW]: 'block'}, fontWeight: 400, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  cell: {display: {default: 'block', [NARROW]: 'none'}, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  price: {color: 'var(--color-text-primary)', textAlign: 'end'},
  acts: {display: 'flex', justifyContent: 'flex-end', gap: 6},
  lock: {display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', textAlign: 'end'},
  more: {marginBlockStart: 14},

  // ---- the bill ----
  panel: {display: 'flex', flexDirection: 'column', gap: 24, padding: 24},
  panelIn: {maxWidth: 520, paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: '0 44px'},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 44, lineHeight: '50px', fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},
  towers: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14},
  tower: {display: 'flex', flexDirection: 'column'},
  well: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2, height: 300},
  block: {borderRadius: 6, display: 'flex', alignItems: 'flex-start', paddingInline: 10, paddingBlock: 6, fontSize: 12, lineHeight: '16px', fontWeight: 600, boxSizing: 'border-box', overflow: 'hidden', transition: {default: 'height .3s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  blockSaved: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'var(--color-accent)', color: 'var(--seat-hot-text)'},
  towerWord: {marginBlockStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  towerSum: {fontSize: 18, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em'},
  lines: {margin: 0},
  pair: {display: 'flex', justifyContent: 'space-between', gap: 12, minHeight: 32, alignItems: 'center', fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  pairName: {display: 'inline-flex', alignItems: 'center', gap: 8},
  dd: {margin: 0, fontWeight: 600},
  stack: {display: 'flex', flexDirection: 'column', gap: 8},
});

const ROOT = {
  '--color-accent': 'light-dark(#A81B5F, #FF93C3)',
  '--seat-used': 'light-dark(#AFC0D3, #56606E)',
  '--seat-looks': 'light-dark(#E2A21B, #E9B446)',
  '--seat-held': 'light-dark(#E3A6C4, #7A4560)',
  '--seat-gone': 'light-dark(#B9C5D3, #4A505A)',
  '--seat-hot-text': 'light-dark(#A81B5F, #FF93C3)',
  '--seat-tint': 'light-dark(#FBE4EF, #3A2230)',
  '--seat-edit': 'light-dark(#C9D5E3, #434B57)',
  '--seat-view': 'light-dark(#DFE7F0, #343A43)',
  '--seat-spare': 'light-dark(#BFE3D3, #2C5546)',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="var(--color-on-accent)">
        <rect x="6.500" y="6.500" width="6.500" height="6.500" rx="2" />
        <rect x="15" y="6.500" width="6.500" height="6.500" rx="2" opacity=".4" />
        <rect x="6.500" y="15" width="6.500" height="6.500" rx="2" />
        <rect x="15" y="15" width="6.500" height="6.500" rx="2" opacity=".4" />
      </g>
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

type Mode = 'take' | 'move';

interface MapProps {
  mode: Mode;
  cutoff: number;
  onCutoff: (weeks: number) => void;
  fates: Record<number, Fate>;
  kept: number[];
  picked: number | null;
  onPick: (id: number | null) => void;
}

function SeatMap({mode, cutoff, onCutoff, fates, kept, picked, onPick}: MapProps) {
  const [attach, width] = useWidth();
  const isTight = width < 560;
  const cols = PER_WEEK.length;
  const across = isTight ? 3 : 5;
  const colGap = isTight ? 4 : 12;
  const colWidth = (width - colGap * (cols - 1)) / cols;
  const gap = isTight ? 1.5 : 2.5;
  const size = Math.max(2, (colWidth - gap * (across - 1)) / across);
  const rows = Math.ceil(Math.max(...PER_WEEK) / across);
  const height = rows * (size + gap) + 4;
  const x = (week: number) => week * (colWidth + colGap);
  const lineAt = x(cutoff) - colGap / 2;

  const seatAt = (e: PointerEvent<SVGSVGElement>) => {
    const id = (e.target as Element).getAttribute('data-seat');
    return id === null ? null : Number(id);
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0) return;
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    const week = Math.round((e.clientX - box.left + colGap / 2) / (colWidth + colGap));
    onCutoff(Math.min(NEVER, Math.max(2, week)));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    onCutoff(Math.min(NEVER, Math.max(2, cutoff + step)));
  };

  let index = 0;
  return (
    <div>
      <div ref={attach} {...stylex.props(s.map)} style={{height}}>
        {width > 0 && (
          <>
            <svg height={height} role="img" aria-label={\`\${SEATS.length} seats by weeks since they were last used\`} {...stylex.props(s.svg)} onPointerMove={e => e.pointerType === 'mouse' && onPick(seatAt(e))} onPointerDown={e => onPick(seatAt(e))}>
              {PER_WEEK.map((count, week) =>
                Array.from({length: count}, (_, n) => {
                  const seat = SEATS[index++];
                  const fate = fates[seat.id];
                  const isHot = mode === 'take' ? week >= cutoff : seat.onlyLooks && week < cutoff;
                  const isKept = kept.includes(seat.id) || Boolean(seat.lock);
                  const isEmpty = fate === 'taken';
                  const fill = isEmpty ? 'none' : isHot && !fate ? (isKept ? 'var(--seat-held)' : mode === 'take' ? 'var(--color-accent)' : 'var(--seat-looks)') : 'var(--seat-used)';
                  return (
                    <rect
                      key={seat.id}
                      data-seat={seat.id}
                      x={x(week) + (n % across) * (size + gap)}
                      y={height - (Math.floor(n / across) + 1) * (size + gap)}
                      width={size}
                      height={size}
                      rx={Math.min(3.5, size / 3)}
                      fill={fill}
                      stroke={picked === seat.id ? 'var(--color-text-primary)' : isEmpty ? 'var(--seat-gone)' : 'none'}
                      strokeWidth={picked === seat.id ? 2.5 : 1.25}
                      pointerEvents="all"
                      {...stylex.props(s.seat)}
                    />
                  );
                }),
              )}
            </svg>
            <span {...stylex.props(s.lineWord)} style={lineAt > width * 0.6 ? {right: width - lineAt + 20} : {left: lineAt + 20}}>
              {cutoff === NEVER ? 'Never opened' : \`Unused for \${cutoff} weeks\`}
            </span>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Weeks without use"
              aria-valuemin={2}
              aria-valuemax={NEVER}
              aria-valuenow={cutoff}
              aria-valuetext={cutoff === NEVER ? 'Never opened' : \`\${cutoff} weeks\`}
              onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={drag}
              onKeyDown={key}
              {...stylex.props(s.line)}
              style={{left: lineAt}}>
              <span {...stylex.props(s.lineBar)} />
              <span {...stylex.props(s.lineGrip)}><span {...stylex.props(s.lineGripBar)} /><span {...stylex.props(s.lineGripBar)} /></span>
            </div>
          </>
        )}
      </div>
      <div aria-hidden {...stylex.props(s.weeks)}>
        <span {...stylex.props(s.week, s.weekFirst)} style={{left: 0}}>This week</span>
        {(isTight ? [4, 8] : [4, 8, 12]).map(w => <span key={w} {...stylex.props(s.week)} style={{left: x(w) + colWidth / 2}}>{isTight ? \`\${w} wk\` : \`\${w} weeks ago\`}</span>)}
        <span {...stylex.props(s.week, s.weekLast)}>Never</span>
      </div>
    </div>
  );
}

interface RowProps {
  seat: Seat;
  mode: Mode;
  isPicked: boolean;
  isKept: boolean;
  onAct: () => void;
  onKeep: () => void;
}

function PersonRow({seat, mode, isPicked, isKept, onAct, onKeep}: RowProps) {
  return (
    <li {...stylex.props(s.row, isPicked && s.rowPick)}>
      <span {...stylex.props(s.name)}>{seat.name}<span {...stylex.props(s.nameSub)}>{seen(seat)}</span></span>
      <span {...stylex.props(s.cell)}>{seat.team}</span>
      <span {...stylex.props(s.cell)}>{seen(seat)}</span>
      <span {...stylex.props(s.cell, s.price)}>{usd(mode === 'take' ? PRICE[seat.plan] : SAVE_DOWN)}</span>
      {seat.lock ? (
        <span {...stylex.props(s.lock)}><Icon icon={LockIcon} size="xsm" color="secondary" />{seat.lock}</span>
      ) : (
        <span {...stylex.props(s.acts)}>
          <Button label={isKept ? 'Kept' : 'Keep'} size="sm" variant="ghost" aria-pressed={isKept} onClick={onKeep} />
          <Button label={mode === 'take' ? 'Take back' : 'Downgrade'} size="sm" variant="secondary" isDisabled={isKept} onClick={onAct} />
        </span>
      )}
    </li>
  );
}

// ============= PAGE =============

const FULL_BILL = SEATS.reduce((sum, seat) => sum + PRICE[seat.plan], 0);
const PAGE_SIZE = 8;

export default function SaasSeatAudit() {
  const toast = useToast();
  const hasPanel = useMediaQuery('(min-width: 1140px)');
  const isPhone = useMediaQuery('(max-width: 699px)');
  const [mode, setMode] = useState<Mode>('take');
  const [cutoff, setCutoff] = useState(6);
  const [fates, setFates] = useState<Record<number, Fate>>({});
  const [kept, setKept] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [spare, setSpare] = useState(6);
  const [query, setQuery] = useState('');
  const [team, setTeam] = useState('all');
  const [isAll, setIsAll] = useState(false);
  const [isRenewed, setIsRenewed] = useState(false);

  const unused = SEATS.filter(x => x.weeks >= cutoff && !fates[x.id]);
  const lookers = SEATS.filter(x => x.onlyLooks && x.weeks < cutoff && !fates[x.id]);
  const isOpen = (x: Seat) => !x.lock && !kept.includes(x.id);
  const canTake = unused.filter(isOpen);
  const canMove = lookers.filter(isOpen);
  const group = mode === 'take' ? unused : lookers;
  const ready = mode === 'take' ? canTake : canMove;

  const taken = SEATS.filter(x => fates[x.id] === 'taken');
  const moved = SEATS.filter(x => fates[x.id] === 'moved');
  const takeSaves = [...taken, ...canTake].reduce((sum, x) => sum + PRICE[x.plan], 0);
  const moveSaves = (moved.length + canMove.length) * SAVE_DOWN;
  const spareCost = spare * PRICE.edit;
  const saves = takeSaves + moveSaves - spareCost;

  const editNow = SEATS.filter(x => x.plan === 'edit').length;
  const viewNow = SEATS.length - editNow;
  const gone = [...taken, ...canTake];
  const editAfter = editNow - gone.filter(x => x.plan === 'edit').length - moved.length - canMove.length;
  const viewAfter = viewNow - gone.filter(x => x.plan === 'view').length + moved.length + canMove.length;

  const words = query.trim().toLowerCase();
  const found = group.filter(x => (team === 'all' || x.team === team) && x.name.toLowerCase().includes(words)).sort((a, b) => Number(Boolean(a.lock)) - Number(Boolean(b.lock)) || b.weeks - a.weeks || PRICE[b.plan] - PRICE[a.plan] || a.id - b.id);
  const shown = isAll ? found : found.slice(0, PAGE_SIZE);
  const pickedSeat = picked === null ? null : SEATS[picked];

  const act = (list: Seat[]) => {
    const fate: Fate = mode === 'take' ? 'taken' : 'moved';
    const ids = new Set(list.map(x => x.id));
    const undo = () => setFates(now => Object.fromEntries(Object.entries(now).filter(([id]) => !ids.has(Number(id)))));
    setFates({...fates, ...Object.fromEntries(list.map(x => [x.id, fate]))});
    const what = list.length === 1 ? list[0].name : people(list.length);
    const dismiss = toast({
      body: mode === 'take' ? \`Took back \${list.length === 1 ? \`\${what}’s seat\` : seats(list.length)}\` : \`Moved \${what} to View\`,
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => { undo(); dismiss(); }} />,
    });
  };

  const H = 300;
  const scale = (n: number) => Math.max(0, (n / FULL_BILL) * H - 2);

  const bill = (
    <div {...stylex.props(s.panel, !hasPanel && s.panelIn)}>
      <div aria-live="polite">
        <h2 {...stylex.props(s.h2)}>You would save</h2>
        <div {...stylex.props(s.big)}>{usd(Math.max(0, saves))}</div>
        <p {...stylex.props(s.quiet)}>a year, from August 14</p>
      </div>
      <div {...stylex.props(s.towers)}>
        <div {...stylex.props(s.tower)}>
          <div {...stylex.props(s.well)}>
            <span {...stylex.props(s.block)} style={{height: scale(viewNow * PRICE.view), backgroundColor: 'var(--seat-view)', paddingBlock: 0, alignItems: 'center'}}>{viewNow} View</span>
            <span {...stylex.props(s.block)} style={{height: scale(editNow * PRICE.edit), backgroundColor: 'var(--seat-edit)'}}>{editNow} Edit</span>
          </div>
          <span {...stylex.props(s.towerWord)}>Now</span>
          <span {...stylex.props(s.towerSum)}>{usd(FULL_BILL)}</span>
        </div>
        <div {...stylex.props(s.tower)}>
          <div {...stylex.props(s.well)}>
            {saves > 0 && <span {...stylex.props(s.block, s.blockSaved)} style={{height: scale(saves)}}>{scale(saves) > 26 ? 'Saved' : ''}</span>}
            {spare > 0 && <span {...stylex.props(s.block)} style={{height: scale(spareCost), backgroundColor: 'var(--seat-spare)', paddingBlock: 0}} />}
            <span {...stylex.props(s.block)} style={{height: scale(viewAfter * PRICE.view), backgroundColor: 'var(--seat-view)', paddingBlock: 0, alignItems: 'center'}}>{viewAfter} View</span>
            <span {...stylex.props(s.block)} style={{height: scale(editAfter * PRICE.edit), backgroundColor: 'var(--seat-edit)'}}>{editAfter} Edit</span>
          </div>
          <span {...stylex.props(s.towerWord)}>After August 14</span>
          <span {...stylex.props(s.towerSum)}>{usd(FULL_BILL - saves)}</span>
        </div>
      </div>
      <dl {...stylex.props(s.lines)}>
        <div {...stylex.props(s.pair)}><dt {...stylex.props(s.pairName)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--color-accent)'}} />{seats(taken.length + canTake.length)} back</dt><dd {...stylex.props(s.dd)}>-{usd(takeSaves)}</dd></div>
        <div {...stylex.props(s.pair)}><dt {...stylex.props(s.pairName)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--seat-looks)'}} />{moved.length + canMove.length} down to View</dt><dd {...stylex.props(s.dd)}>-{usd(moveSaves)}</dd></div>
        <div {...stylex.props(s.pair)}><dt {...stylex.props(s.pairName)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--seat-spare)'}} />{seats(spare)} for new people</dt><dd {...stylex.props(s.dd)}>+{usd(spareCost)}</dd></div>
        <Slider label="Seats for new people" isLabelHidden min={0} max={20} step={1} value={spare} valueDisplay="none" onChange={(v: number) => setSpare(v)} />
      </dl>
      <div {...stylex.props(s.stack)}>
        <Button
          label={isRenewed ? 'Take the order back' : \`Renew at \${usd(FULL_BILL - saves)}\`}
          variant={isRenewed ? 'secondary' : 'primary'}
          size="lg"
          width="100%"
          isDisabled={!isRenewed && canTake.length + canMove.length > 0}
          onClick={() => { setIsRenewed(!isRenewed); if (!isRenewed) toast({body: 'Order sent to Loomworks. It starts August 14.'}); }}
        />
        <p {...stylex.props(s.quiet)} style={{textAlign: 'center', fontSize: 13}}>{isRenewed ? 'Sent to Loomworks' : canTake.length + canMove.length > 0 ? \`\${canTake.length + canMove.length} seats left to decide\` : 'Every seat is decided'}</p>
      </div>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={2} xstyle={s.brand}>Loomworks</Heading>
              <span {...stylex.props(s.vendor)}>{SEATS.length - taken.length} seats</span>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.vendor)}>{isPhone ? 'Renews Aug 14' : 'Renews August 14, in 32 days'}</span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.topWords)} aria-live="polite">
                  <h1 {...stylex.props(s.title)}>
                    {mode === 'take'
                      ? unused.length === 0 ? 'Nobody has an unused seat' : \`\${people(unused.length)} stopped using Loomworks\`
                      : lookers.length === 0 ? 'Everyone has the right plan' : \`\${people(lookers.length)} pay to edit but only look\`}
                  </h1>
                  <p {...stylex.props(s.sub)}>
                    {ready.length > 0 ? (mode === 'take' ? \`Their seats cost \${usd(unused.reduce((sum, x) => sum + PRICE[x.plan], 0))} a year.\` : \`View costs \${usd(SAVE_DOWN)} a year less, and they would not notice.\`) : group.length > 0 ? 'The rest are locked or kept.' : 'Nothing left to do here.'}
                  </p>
                </div>
                <SegmentedControl label="What to look for" value={mode} onChange={v => { setMode(v as Mode); setIsAll(false); }}>
                  <SegmentedControlItem value="take" label={\`Unused \${unused.length}\`} />
                  <SegmentedControlItem value="move" label={\`Only looking \${lookers.length}\`} />
                </SegmentedControl>
              </div>

              <SeatMap mode={mode} cutoff={cutoff} onCutoff={setCutoff} fates={fates} kept={kept} picked={picked} onPick={setPicked} />

              <div {...stylex.props(s.legend)}>
                <span {...stylex.props(s.key)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--seat-used)'}} />In use</span>
                {mode === 'take'
                  ? <span {...stylex.props(s.key)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--color-accent)'}} />Unused</span>
                  : <span {...stylex.props(s.key)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--seat-looks)'}} />Only looking</span>}
                {group.length > ready.length && <span {...stylex.props(s.key)}><span {...stylex.props(s.chip)} style={{backgroundColor: 'var(--seat-held)'}} />Locked or kept</span>}
                {taken.length > 0 && <span {...stylex.props(s.key)}><span {...stylex.props(s.chip, s.chipEmpty)} />Taken back</span>}
                {pickedSeat && <span {...stylex.props(s.who)}>{pickedSeat.name}, {pickedSeat.team}, {pickedSeat.weeks === NEVER ? 'never opened it' : seen(pickedSeat).toLowerCase()}</span>}
              </div>

              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.search)}><TextInput label="Find someone" isLabelHidden placeholder="Find someone" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear width="100%" /></div>
                <div {...stylex.props(s.team)}><Selector label="Team" isLabelHidden width="100%" value={team} onChange={setTeam} options={[{value: 'all', label: 'All teams'}, ...TEAMS.map(t => ({value: t, label: t}))]} /></div>
                {!isPhone && <span {...stylex.props(s.gap)} />}
                <Button width={isPhone ? '100%' : undefined} label={ready.length === 0 ? 'All done' : mode === 'take' ? \`Take back all \${ready.length}\` : \`Downgrade all \${ready.length}\`} variant="primary" isDisabled={ready.length === 0} onClick={() => act(ready)} />
              </div>

              {found.length === 0 ? (
                <EmptyState title={group.length === 0 ? 'All done here' : 'No one matches'} description={group.length === 0 ? (mode === 'take' ? 'Move the line to look at more recent weeks.' : 'Every Edit seat belongs to someone who edits.') : 'Try another name or team.'} actions={group.length > 0 ? <Button label="Show everyone" variant="secondary" onClick={() => { setQuery(''); setTeam('all'); }} /> : undefined} />
              ) : (
                <>
                  <ul {...stylex.props(s.list)} aria-label="People">
                    {shown.map(x => (
                      <PersonRow key={x.id} seat={x} mode={mode} isPicked={picked === x.id} isKept={kept.includes(x.id)} onAct={() => act([x])} onKeep={() => setKept(kept.includes(x.id) ? kept.filter(k => k !== x.id) : [...kept, x.id])} />
                    ))}
                  </ul>
                  {found.length > PAGE_SIZE && <div {...stylex.props(s.more)}><Button label={isAll ? 'Show fewer' : \`Show all \${found.length}\`} variant="ghost" onClick={() => setIsAll(!isAll)} /></div>}
                </>
              )}
            </div>
            {!hasPanel && bill}
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel hasDivider width={352} padding={0} label="The bill">{bill}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};