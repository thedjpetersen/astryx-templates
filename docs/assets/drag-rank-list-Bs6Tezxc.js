var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Cutline: one ordered roadmap, and the line where the quarter runs out.
 *
 * Frame: header 64 | ranked list (fill) + outcome panel 360. The list is the
 * decision. The capacity line sits between rows and moves while you drag,
 * and the panel shows what the order you are holding would ship.
 *
 * Drag: the lifted row follows the pointer 1:1, its neighbors make room with
 * a short spring, and the list scrolls itself near its edges. The grip is
 * also a keyboard control: Space lifts, arrows move, Space drops, Escape puts
 * the row back. Every commit goes through one history, so Undo always works.
 *
 * Responsive contract:
 *   >=1024px  list beside the outcome panel, each scrolls alone
 *   <1024px   one scroll: outcome strip, list, then the rest of the panel
 *   <640px    revenue and effort move under the project name
 *
 * Fixture policy: ten fixed projects, no clocks, no randomness.
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowUpToLineIcon,
  ArrowDownToLineIcon,
  EllipsisIcon,
  MinusIcon,
  PlusIcon,
  ScissorsLineDashedIcon,
  TriangleAlertIcon,
  Undo2Icon,
} from 'lucide-react';

// ============= DATA =============

type TeamId = 'identity' | 'mobile' | 'collab' | 'payments' | 'platform';

const TEAMS: Record<TeamId, {name: string; color: string}> = {
  collab: {name: 'Collaboration', color: '#2F5FD9'},
  mobile: {name: 'Mobile', color: '#0B7A6E'},
  payments: {name: 'Payments', color: '#B4570F'},
  identity: {name: 'Identity', color: '#7446C4'},
  platform: {name: 'Platform', color: '#B32F62'},
};
const TEAM_IDS = Object.keys(TEAMS) as TeamId[];

interface Project {
  id: string;
  name: string;
  team: TeamId;
  owner: string;
  weeks: number;
  /** Expected new yearly revenue, in thousands of dollars. */
  revenue: number;
  needs?: string;
}

const PROJECTS: Project[] = [
  {id: 'spaces', name: 'Shared workspaces', team: 'collab', owner: 'Priya Nair', weeks: 10, revenue: 310},
  {id: 'coldstart', name: 'Faster cold start', team: 'mobile', owner: 'Andre Okafor', weeks: 8, revenue: 180},
  {id: 'billing', name: 'Usage-based billing', team: 'payments', owner: 'Ken Ito', weeks: 9, revenue: 260},
  {id: 'passkeys', name: 'Passkey sign-in', team: 'identity', owner: 'Maya Chen', weeks: 6, revenue: 120},
  {id: 'guests', name: 'Guest links', team: 'collab', owner: 'Sofia Ruiz', weeks: 4, revenue: 140, needs: 'spaces'},
  {id: 'search', name: 'Search inside files', team: 'platform', owner: 'Grace Kim', weeks: 8, revenue: 150},
  {id: 'audit', name: 'Admin audit log', team: 'identity', owner: 'Lena Fischer', weeks: 5, revenue: 110, needs: 'passkeys'},
  {id: 'offline', name: 'Offline drafts', team: 'mobile', owner: 'Jonas Weber', weeks: 7, revenue: 95},
  {id: 'invoices', name: 'Invoice exports', team: 'payments', owner: 'Omar Haddad', weeks: 3, revenue: 40, needs: 'billing'},
  {id: 'themes', name: 'Custom themes', team: 'platform', owner: 'Theo Martin', weeks: 3, revenue: 25},
];
const BY_ID = new Map(PROJECTS.map(project => [project.id, project]));
const MAX_REVENUE = Math.max(...PROJECTS.map(project => project.revenue));

const PUBLISHED = ['spaces', 'coldstart', 'passkeys', 'search', 'billing', 'offline', 'audit', 'guests', 'invoices', 'themes'];

const move = (order: string[], id: string, to: number) => {
  const next = order.filter(item => item !== id);
  next.splice(to, 0, id);
  return next;
};

interface Change {
  id: number;
  text: string;
  before: string[];
}

const AFTER_ONE = move(PUBLISHED, 'billing', 2);
const SEED_ORDER = move(AFTER_ONE, 'guests', 1);
const SEED_CHANGES: Change[] = [
  {id: 2, text: 'Guest links, 8 to 2', before: AFTER_ONE},
  {id: 1, text: 'Usage-based billing, 5 to 3', before: PUBLISHED},
];

/** Whole projects only: the line falls before the first one that won't fit. */
function plan(order: string[], capacity: number) {
  let used = 0;
  let cut = 0;
  let revenue = 0;
  for (const id of order) {
    const project = BY_ID.get(id)!;
    if (used + project.weeks > capacity) break;
    used += project.weeks;
    revenue += project.revenue;
    cut += 1;
  }
  return {used, cut, revenue};
}

const money = (thousands: number) => (thousands >= 1000 ? \`$\${Number((thousands / 1000).toFixed(2))}M\` : \`$\${thousands}K\`);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const PHONE = '@media (max-width: 639px)';
const NARROW = '@media (max-width: 1023px)';

const palette = {
  '--cut': 'light-dark(#C8321F, #FF8A73)',
  '--cut-soft': 'light-dark(#FBE7E2, #3A201B)',
  '--cut-on': 'light-dark(#FFFFFF, #2B0A05)',
  '--row-held': 'light-dark(#FFFFFF, #34363B)',
} as CSSProperties;

const SPRING = 'cubic-bezier(0.22, 1.18, 0.36, 1)';

const s = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
    minHeight: 64,
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    backgroundColor: 'var(--color-background-surface)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  mark: {display: 'block', width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 700, letterSpacing: '-0.01em'},
  secondary: {fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  headerActions: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0},

  main: {display: {default: 'grid', [NARROW]: 'flex'}, flexDirection: 'column', gridTemplateColumns: {default: 'minmax(0, 1fr) 360px', [NARROW]: 'minmax(0, 1fr)'}, flexGrow: 1, minHeight: 0, overflowY: {default: 'hidden', [NARROW]: 'auto'}},
  listPane: {minWidth: 0, minHeight: 0, flexShrink: 0, overflowY: {default: 'auto', [NARROW]: 'visible'}, order: {default: 0, [NARROW]: 1}},
  listInner: {maxWidth: 880, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 12}, paddingTop: {default: 24, [PHONE]: 8}, paddingBottom: {default: 40, [PHONE]: 16}},
  listHead: {display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, paddingInlineStart: {default: 0, [PHONE]: 4}},
  hint: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6, flexGrow: 1, fontSize: '0.875rem', color: 'var(--color-text-secondary)'},
  hintPhone: {display: {default: 'none', [PHONE]: 'block'}, flexGrow: 1, fontSize: '0.875rem', color: 'var(--color-text-secondary)'},

  // ---- ranked rows ----
  list: {position: 'relative', margin: 0, padding: 0, listStyle: 'none'},
  slot: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    transitionProperty: 'transform',
    transitionDuration: {default: '340ms', [CALM]: '0ms'},
    transitionTimingFunction: SPRING,
  },
  slotHeld: {transitionDuration: '0ms'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '44px 44px 52px minmax(0, 1fr) 148px 84px 40px', [PHONE]: '44px 32px minmax(0, 1fr) 44px'},
    alignItems: 'center',
    height: {default: 64, [PHONE]: 72},
    boxSizing: 'border-box',
    paddingInlineEnd: {default: 12, [PHONE]: 4},
    borderRadius: 16,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
    cursor: 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    transitionProperty: 'background-color, box-shadow, scale, rotate',
    transitionDuration: {default: '220ms', [CALM]: '0ms'},
    transitionTimingFunction: 'ease-out',
  },
  rowBelow: {backgroundColor: 'transparent'},
  rowHeld: {
    backgroundColor: 'var(--row-held)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    scale: {default: '1.025', [CALM]: '1'},
    cursor: 'grabbing',
  },
  rowKey: {boxShadow: 'var(--shadow-high), 0 0 0 2px var(--color-accent)'},
  grip: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-disabled)', [HOVER]: {default: 'var(--color-text-disabled)', ':hover': 'var(--color-text-secondary)'}},
    cursor: 'inherit',
    touchAction: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -4,
  },
  rank: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: '1.375rem',
    lineHeight: 1,
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  },
  dim: {color: 'var(--color-text-secondary)'},
  delta: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    justifySelf: 'center',
    height: 22,
    minWidth: 36,
    boxSizing: 'border-box',
    paddingInline: 6,
    borderRadius: 'var(--radius-full)',
    fontSize: '0.8125rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  deltaUp: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  deltaDown: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  deltaPhone: {display: {default: 'none', [PHONE]: 'inline-flex'}, flexShrink: 0, minWidth: 30, height: 20, paddingInline: 5},
  nameLine: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  hideOnPhone: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  phoneInline: {display: {default: 'none', [PHONE]: 'inline'}},
  deskInline: {display: {default: 'inline', [PHONE]: 'none'}},
  text: {minWidth: 0, paddingInlineStart: 8},
  name: {fontSize: '1rem', lineHeight: '22px', fontWeight: 600},
  warn: {display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-warning)', minWidth: 0},
  fix: {
    flexShrink: 0,
    paddingBlock: 0,
    paddingInline: 4,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 600,
    textDecorationLine: 'underline',
    textUnderlineOffset: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  revenue: {display: {default: 'grid', [PHONE]: 'none'}, gridTemplateColumns: '56px minmax(0, 1fr)', alignItems: 'center', columnGap: 8, fontSize: '0.9375rem', fontVariantNumeric: 'tabular-nums'},
  meter: {height: 6, borderRadius: 6, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  meterFill: {height: '100%', borderRadius: 6, transitionProperty: 'width', transitionDuration: {default: '340ms', [CALM]: '0ms'}},
  weeks: {display: {default: 'block', [PHONE]: 'none'}, fontSize: '0.9375rem', textAlign: 'end', paddingInlineEnd: 12, fontVariantNumeric: 'tabular-nums'},

  // ---- the line ----
  cut: {display: 'flex', alignItems: 'center', gap: 12, height: 44, paddingInline: 4, color: 'var(--cut)', fontSize: '0.875rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', pointerEvents: 'none'},
  cutRule: {flexGrow: 1, height: 0, borderTopWidth: 2, borderTopStyle: 'dashed', borderTopColor: 'var(--cut)', opacity: 0.55},

  // ---- outcome panel ----
  panel: {
    minWidth: 0,
    flexShrink: 0,
    boxSizing: 'border-box',
    padding: 24,
    backgroundColor: 'var(--color-background-surface)',
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    overflowY: {default: 'auto', [NARROW]: 'visible'},
    order: {default: 1, [NARROW]: 2},
    paddingInline: {default: 24, [PHONE]: 16},
  },
  strip: {
    display: {default: 'none', [NARROW]: 'block'},
    position: 'sticky',
    top: 0,
    zIndex: 5,
    flexShrink: 0,
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 12,
    backgroundColor: 'var(--color-background-surface)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  stripTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 8},
  stripBar: {display: 'flex', gap: 2, height: 10, borderRadius: 10, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  stripSeg: {height: '100%', transitionProperty: 'width', transitionDuration: {default: '260ms', [CALM]: '0ms'}},
  figure: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '2.625rem', lineHeight: '48px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  figureSmall: {fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  figureHead: {margin: 0, fontSize: '0.9375rem', lineHeight: '22px', fontWeight: 600},
  up: {color: 'var(--color-text-success)', fontWeight: 600},
  down: {color: 'var(--color-text-error)', fontWeight: 600},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 28, marginBottom: 12, minHeight: 32},
  stepper: {display: 'flex', alignItems: 'center', gap: 4},
  stepperValue: {minWidth: 76, textAlign: 'center', fontSize: '0.9375rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // The quarter, drawn as a column that projects are packed into.
  bin: {position: 'relative', borderRadius: 14, backgroundColor: 'var(--color-background-muted)', boxShadow: 'inset 0 0 0 1px var(--color-border)', transitionProperty: 'height', transitionDuration: {default: '260ms', [CALM]: '0ms'}},
  block: {
    position: 'absolute',
    insetInline: 3,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    boxSizing: 'border-box',
    paddingInline: 12,
    borderRadius: 10,
    color: '#FFFFFF',
    fontSize: '0.8125rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '340ms', [CALM]: '0ms'},
    transitionTimingFunction: SPRING,
  },
  blockGone: {opacity: 0},
  spill: {marginTop: 12, display: 'flex', gap: 8, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  teamRow: {display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr) 76px', alignItems: 'center', columnGap: 12, minHeight: 32, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums'},
  end: {textAlign: 'end'},
  changes: {listStyle: 'none', margin: 0, padding: 0},
  change: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 40, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  srOnly: {position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

function CutlineMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9" fill="var(--cut)" />
      <g stroke="var(--cut-on)" strokeLinecap="round" fill="none">
        <path d="M8 9h16M8 14.500h11" strokeWidth="3" />
        <path d="M5 19.500h22" strokeWidth="2" strokeDasharray="0.1 4" />
        <path d="M8 25h7" strokeWidth="3" opacity="0.55" />
      </g>
    </svg>
  );
}

function GripGlyph() {
  return (
    <svg viewBox="0 0 12 20" width="12" height="20" aria-hidden="true" fill="currentColor">
      {[4, 10, 16].map(y => (
        <g key={y}>
          <circle cx="3" cy={y} r="1.600" />
          <circle cx="9" cy={y} r="1.600" />
        </g>
      ))}
    </svg>
  );
}

function Delta({by, isWide}: {by: number; isWide: boolean}) {
  if (by === 0) return isWide ? <span {...stylex.props(s.hideOnPhone)} /> : null;
  return (
    <span
      aria-label={by > 0 ? \`Up \${by} since published\` : \`Down \${-by} since published\`}
      {...stylex.props(s.delta, by > 0 ? s.deltaUp : s.deltaDown, isWide ? s.hideOnPhone : s.deltaPhone)}>
      <Icon icon={by > 0 ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" strokeWidth={2.6} />
      {Math.abs(by)}
    </span>
  );
}

interface Held {
  id: string;
  to: number;
  /** Pixels from the top of the list. Null while held by the keyboard. */
  y: number | null;
}

// ============= PAGE =============

function CutlineBoard() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 639px)');
  const isNarrow = useMediaQuery('(max-width: 1023px)');
  const rowHeight = isPhone ? 72 : 64;
  const pitch = rowHeight + 8;
  const CUT_HEIGHT = 52;

  const [published, setPublished] = useState(PUBLISHED);
  const [order, setOrder] = useState(SEED_ORDER);
  const [domOrder, setDomOrder] = useState(SEED_ORDER);
  const [changes, setChanges] = useState<Change[]>(SEED_CHANGES);
  const [capacity, setCapacity] = useState(36);
  const [held, setHeld] = useState<Held | null>(null);
  const [settling, setSettling] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const mainRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const nextChange = useRef(3);

  // The order being shown: while a row is held, neighbors already make room.
  const shown = useMemo(() => (held ? move(order, held.id, held.to) : order), [order, held]);
  const now = useMemo(() => plan(shown, capacity), [shown, capacity]);
  const before = useMemo(() => plan(published, capacity), [published, capacity]);
  const gain = now.revenue - before.revenue;
  const moved = order.filter((id, i) => published[i] !== id).length;

  const slotTop = useCallback((index: number, cut: number) => index * pitch + (index >= cut ? CUT_HEIGHT : 0), [pitch]);

  // DOM order follows the ranking once the slide is over, so Tab and screen
  // readers walk the list top to bottom without breaking the animation.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSettling(null);
      setDomOrder(order);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [order]);
  const refocus = useRef<string | null>(null);
  if (typeof document !== 'undefined') {
    const active = document.activeElement?.getAttribute('data-grip');
    if (active) refocus.current = active;
  }
  useLayoutEffect(() => {
    if (refocus.current && !document.activeElement?.closest('button, input')) {
      listRef.current?.querySelector<HTMLElement>(\`[data-grip="\${refocus.current}"]\`)?.focus();
    }
  }, [domOrder]);

  const commit = useCallback(
    (next: string[], text: string) => {
      if (next.join() === order.join()) return;
      setChanges(list => [{id: nextChange.current++, text, before: order}, ...list]);
      setOrder(next);
    },
    [order],
  );
  const place = useCallback(
    (id: string, to: number) => {
      const from = order.indexOf(id);
      if (from === to) return;
      setSettling(id);
      commit(move(order, id, to), \`\${BY_ID.get(id)!.name}, \${from + 1} to \${to + 1}\`);
      setMessage(\`\${BY_ID.get(id)!.name} is now ranked \${to + 1} of \${order.length}.\`);
    },
    [commit, order],
  );
  const undo = () => {
    if (changes.length === 0) return;
    setOrder(changes[0].before);
    setMessage(\`Undid: \${changes[0].text}.\`);
    setChanges(changes.slice(1));
  };
  const publish = () => {
    setPublished(order);
    setChanges([]);
    toast({body: \`Published. \${now.cut} projects ship this quarter.\`});
  };

  // ---- pointer drag ----
  const pointer = useRef({y: 0, grab: 0});
  const heldRef = useRef(held);
  heldRef.current = held;
  const capacityRef = useRef(capacity);
  capacityRef.current = capacity;

  const lift = (id: string, clientY: number, startY: number) => {
    const list = listRef.current;
    if (!list) return;
    const cut = plan(order, capacity).cut;
    const index = order.indexOf(id);
    pointer.current = {y: clientY, grab: startY - list.getBoundingClientRect().top - slotTop(index, cut)};
    setHeld({id, to: index, y: slotTop(index, cut)});
    let frame = 0;
    const scroller = isNarrow ? mainRef.current : paneRef.current;
    const track = () => {
      const h = heldRef.current;
      if (scroller && h) {
        const box = scroller.getBoundingClientRect();
        const top = box.top + (isNarrow ? 72 : 0);
        const edge = 56;
        if (pointer.current.y < top + edge) scroller.scrollTop -= (top + edge - pointer.current.y) * 0.22;
        else if (pointer.current.y > box.bottom - edge) scroller.scrollTop += (pointer.current.y - box.bottom + edge) * 0.22;
      }
      const max = slotTop(order.length - 1, 0);
      const raw = pointer.current.y - list.getBoundingClientRect().top - pointer.current.grab;
      const y = raw < 0 ? raw * 0.3 : raw > max ? max + (raw - max) * 0.3 : raw;
      setHeld(prev => {
        if (!prev) return prev;
        const liveCut = plan(move(order, prev.id, prev.to), capacityRef.current).cut;
        let to = 0;
        for (let i = 1; i < order.length; i++) {
          if (Math.abs(slotTop(i, liveCut) - y) < Math.abs(slotTop(to, liveCut) - y)) to = i;
        }
        return prev.y === y && prev.to === to ? prev : {...prev, y, to};
      });
      frame = requestAnimationFrame(track);
    };
    frame = requestAnimationFrame(track);
    const onMove = (e: PointerEvent) => {
      pointer.current.y = e.clientY;
    };
    const finish = (isDrop: boolean) => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      const h = heldRef.current;
      setSettling(id);
      setHeld(null);
      if (isDrop && h) place(id, h.to);
      else window.setTimeout(() => setSettling(null), 360);
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
  };

  const onRowDown = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    const target = e.target as HTMLElement;
    const isGrip = target.closest('[data-grip]') !== null;
    if (e.button !== 0 || held || (!isGrip && target.closest('button'))) return;
    // On touch the row scrolls the page; only the grip lifts.
    if (e.pointerType !== 'mouse' && !isGrip) return;
    const startY = e.clientY;
    const watch = (ev: PointerEvent) => {
      if (Math.abs(ev.clientY - startY) < 4) return;
      stop();
      lift(id, ev.clientY, startY);
    };
    const stop = () => {
      window.removeEventListener('pointermove', watch);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', watch);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  // ---- keyboard ----
  const onGripKey = (e: ReactKeyboardEvent<HTMLButtonElement>, id: string) => {
    const name = BY_ID.get(id)!.name;
    const last = order.length - 1;
    const isHolding = held?.id === id && held.y === null;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (isHolding) {
        setHeld(null);
        place(id, held.to);
        if (held.to === order.indexOf(id)) setMessage(\`\${name} dropped where it was.\`);
      } else {
        setHeld({id, to: order.indexOf(id), y: null});
        setMessage(\`Holding \${name}, ranked \${order.indexOf(id) + 1}. Use the arrow keys to move it, Space to drop.\`);
      }
      return;
    }
    const step = {ArrowUp: -1, ArrowDown: 1, Home: -last, End: last}[e.key];
    if (step !== undefined && (isHolding || e.altKey)) {
      e.preventDefault();
      const to = clamp((isHolding ? held.to : order.indexOf(id)) + step, 0, last);
      if (isHolding) {
        setHeld({...held, to});
        setMessage(\`Ranked \${to + 1} of \${order.length}.\`);
      } else {
        place(id, to);
      }
    }
    if (e.key === 'Escape' && isHolding) {
      setHeld(null);
      setMessage(\`\${name} put back.\`);
    }
  };

  const sortBy = (text: string, score: (project: Project) => number) =>
    commit([...order].sort((a, b) => score(BY_ID.get(b)!) - score(BY_ID.get(a)!)), text);

  const spill = now.cut < shown.length ? BY_ID.get(shown[now.cut])! : null;
  const spare = capacity - now.used;
  const UNIT = 6.5;
  let stacked = 0;
  const blocks = shown.map((id, i) => {
    const project = BY_ID.get(id)!;
    const top = stacked;
    stacked += project.weeks;
    return {project, top, isIn: i < now.cut};
  });
  const outcome = (
    <>
      {gain === 0 ? 'Same as the published order' : <><span {...stylex.props(gain > 0 ? s.up : s.down)}>{gain > 0 ? \`\${money(gain)} more\` : \`\${money(-gain)} less\`}</span> than the published order</>}
    </>
  );

  return (
    <div style={palette} {...stylex.props(s.page)}>
      <header {...stylex.props(s.header)}>
        <CutlineMark />
        <div {...stylex.props(s.grow)}>
          <h1 {...stylex.props(s.title, s.truncate)}>Q3 roadmap</h1>
          <div {...stylex.props(s.secondary, s.truncate)}>{moved === 0 ? 'Published' : \`\${changes.length} \${changes.length === 1 ? 'change' : 'changes'} not published\`}</div>
        </div>
        <div {...stylex.props(s.headerActions)}>
          <IconButton label="Undo last change" tooltip="Undo" variant="ghost" size="lg" isDisabled={changes.length === 0} icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />
          <Button label={isPhone ? 'Publish' : 'Publish order'} variant="primary" size="lg" isDisabled={moved === 0} onClick={publish} />
        </div>
      </header>

      <main ref={mainRef} {...stylex.props(s.main)}>
        <div {...stylex.props(s.strip)}>
          <div {...stylex.props(s.stripTop)}>
            <span {...stylex.props(s.figureSmall)}>{money(now.revenue)}</span>
            <span {...stylex.props(s.secondary)}>{now.used} of {capacity} weeks</span>
          </div>
          <div aria-hidden="true" {...stylex.props(s.stripBar)}>
            {blocks.filter(block => block.isIn).map(({project}) => (
              <div key={project.id} style={{width: \`\${(project.weeks / capacity) * 100}%\`, backgroundColor: TEAMS[project.team].color}} {...stylex.props(s.stripSeg)} />
            ))}
          </div>
        </div>

        <div ref={paneRef} {...stylex.props(s.listPane)}>
          <div {...stylex.props(s.listInner)}>
            <div {...stylex.props(s.listHead)}>
              <span {...stylex.props(s.hint)}>
                Drag a row, or press <Kbd keys="space" /> on a grip
              </span>
              <span {...stylex.props(s.hintPhone)}>Drag the grips to rank</span>
              <DropdownMenu
                button={{label: 'Arrange', variant: 'secondary'}}
                alignment="end"
                menuWidth={248}
                items={[
                  {label: 'Most revenue per week first', onClick: () => sortBy('Arranged by revenue per week', p => p.revenue / p.weeks)},
                  {label: 'Most revenue first', onClick: () => sortBy('Arranged by revenue', p => p.revenue)},
                  {label: 'Smallest first', onClick: () => sortBy('Arranged by size', p => -p.weeks)},
                  {type: 'divider'},
                  {label: 'Back to the published order', isDisabled: moved === 0, onClick: () => commit(published, 'Went back to published')},
                ]}
              />
            </div>

            <ol ref={listRef} aria-label="Ranked projects" style={{height: shown.length * pitch + CUT_HEIGHT}} {...stylex.props(s.list)}>
              {domOrder.map(id => {
                const project = BY_ID.get(id)!;
                const index = shown.indexOf(id);
                const isIn = index < now.cut;
                const isHeld = held?.id === id;
                const isPointer = isHeld && held.y !== null;
                const y = isPointer ? held.y! : slotTop(index, now.cut);
                const delta = published.indexOf(id) - index;
                const needs = project.needs ? BY_ID.get(project.needs)! : null;
                const needsAt = needs ? shown.indexOf(needs.id) : -1;
                const isBlocked = needsAt > index;
                return (
                  <li
                    key={id}
                    aria-posinset={index + 1}
                    aria-setsize={shown.length}
                    style={{transform: \`translate3d(0, \${y}px, 0)\`, zIndex: isHeld ? 3 : settling === id ? 2 : 1}}
                    {...stylex.props(s.slot, isPointer && s.slotHeld)}>
                    <div onPointerDown={e => onRowDown(e, id)} {...stylex.props(s.row, !isIn && s.rowBelow, isHeld && s.rowHeld, isHeld && !isPointer && s.rowKey)}>
                      <button
                        type="button"
                        data-grip={id}
                        aria-label={\`Move \${project.name}, ranked \${index + 1}\`}
                        aria-pressed={isHeld}
                        onKeyDown={e => onGripKey(e, id)}
                        onBlur={() => {
                          if (held?.id === id && held.y === null) setHeld(null);
                        }}
                        {...stylex.props(s.grip)}>
                        <GripGlyph />
                      </button>
                      <span {...stylex.props(s.rank, !isIn && s.dim)}>{index + 1}</span>
                      <Delta by={delta} isWide />
                      <div {...stylex.props(s.text)}>
                        <div {...stylex.props(s.nameLine)}>
                          <span {...stylex.props(s.name, s.truncate, !isIn && s.dim)}>{project.name}</span>
                          <Delta by={delta} isWide={false} />
                        </div>
                        {isBlocked ? (
                          <div {...stylex.props(s.warn)}>
                            <Icon icon={TriangleAlertIcon} size="xsm" color="inherit" />
                            <span {...stylex.props(s.truncate)}>
                              <span {...stylex.props(s.deskInline)}>Needs {needs!.name} first, ranked {needsAt + 1}</span>
                              <span {...stylex.props(s.phoneInline)}>Needs number {needsAt + 1} first</span>
                            </span>
                            <button type="button" aria-label={\`Move \${project.name} below \${needs!.name}\`} onClick={() => place(id, needsAt)} {...stylex.props(s.fix)}>
                              Fix
                            </button>
                          </div>
                        ) : (
                          <div {...stylex.props(s.secondary, s.truncate)}>
                            <span {...stylex.props(s.deskInline)}>{TEAMS[project.team].name}, {project.owner}</span>
                            <span {...stylex.props(s.phoneInline)}>{money(project.revenue)}, {project.weeks} weeks</span>
                          </div>
                        )}
                      </div>
                      <div {...stylex.props(s.revenue, !isIn && s.dim)}>
                        <span {...stylex.props(s.end)}>{money(project.revenue)}</span>
                        <div {...stylex.props(s.meter)}>
                          <div style={{width: \`\${(project.revenue / MAX_REVENUE) * 100}%\`, backgroundColor: isIn ? TEAMS[project.team].color : 'var(--color-border-emphasized)'}} {...stylex.props(s.meterFill)} />
                        </div>
                      </div>
                      <span {...stylex.props(s.weeks, !isIn && s.dim)}>{project.weeks} weeks</span>
                      <DropdownMenu
                        button={{label: \`More for \${project.name}\`, variant: 'ghost', isIconOnly: true, icon: <Icon icon={EllipsisIcon} size="sm" />}}
                        hasChevron={false}
                        alignment="end"
                        items={[
                          {label: 'Move to the top', icon: ArrowUpToLineIcon, isDisabled: index === 0, onClick: () => place(id, 0)},
                          {label: isIn ? 'Move below the line' : 'Move above the line', icon: ScissorsLineDashedIcon, onClick: () => place(id, isIn ? Math.min(now.cut, order.length - 1) : Math.max(0, now.cut - 1))},
                          {label: 'Move to the bottom', icon: ArrowDownToLineIcon, isDisabled: index === order.length - 1, onClick: () => place(id, order.length - 1)},
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
              <li aria-hidden="true" style={{transform: \`translate3d(0, \${now.cut * pitch}px, 0)\`}} {...stylex.props(s.slot)}>
                <div {...stylex.props(s.cut)}>
                  <Icon icon={ScissorsLineDashedIcon} size="sm" color="inherit" />
                  <span>{now.cut === shown.length ? 'Everything fits' : \`Q3 ends here\`}</span>
                  <span {...stylex.props(s.cutRule)} />
                  <span>{spare === 0 ? 'No weeks left' : \`\${spare} \${spare === 1 ? 'week' : 'weeks'} left\`}</span>
                </div>
              </li>
            </ol>
          </div>
        </div>

        <aside aria-label="What this order ships" {...stylex.props(s.panel)}>
          <h2 {...stylex.props(s.figureHead)}>New revenue this order ships</h2>
          <p {...stylex.props(s.figure)}>{money(now.revenue)}</p>
          <div {...stylex.props(s.secondary)}>{outcome}</div>

          <div {...stylex.props(s.sectionHead)}>
            <h2 {...stylex.props(s.figureHead)}>Q3 capacity</h2>
            <div {...stylex.props(s.stepper)}>
              <IconButton label="One week less" variant="ghost" isDisabled={capacity <= 12} icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => setCapacity(c => c - 1)} />
              <span aria-live="polite" {...stylex.props(s.stepperValue)}>{capacity} weeks</span>
              <IconButton label="One week more" variant="ghost" isDisabled={capacity >= 48} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setCapacity(c => c + 1)} />
            </div>
          </div>
          <div role="img" aria-label={\`\${now.used} of \${capacity} weeks used by \${now.cut} projects\`} style={{height: capacity * UNIT + 4}} {...stylex.props(s.bin)}>
            {[...blocks].sort((a, b) => a.project.id.localeCompare(b.project.id)).map(({project, top, isIn}) => (
              <div
                key={project.id}
                style={{height: project.weeks * UNIT - 2, transform: \`translateY(\${Math.min(top, capacity) * UNIT + 3}px)\`, backgroundColor: TEAMS[project.team].color}}
                {...stylex.props(s.block, !isIn && s.blockGone)}>
                <span {...stylex.props(s.truncate)}>{project.name}</span>
                <span>{project.weeks}</span>
              </div>
            ))}
          </div>
          {spill && (
            <div {...stylex.props(s.spill)}>
              {spill.name} is next. It needs {spill.weeks} weeks and {spare === 0 ? 'none are' : spare === 1 ? '1 is' : \`\${spare} are\`} left.
            </div>
          )}

          <div {...stylex.props(s.sectionHead)}>
            <h2 {...stylex.props(s.figureHead)}>Weeks by team</h2>
          </div>
          {TEAM_IDS.map(team => {
            const all = PROJECTS.filter(p => p.team === team).reduce((sum, p) => sum + p.weeks, 0);
            const inside = blocks.filter(block => block.isIn && block.project.team === team).reduce((sum, block) => sum + block.project.weeks, 0);
            return (
              <div key={team} {...stylex.props(s.teamRow)}>
                <span>{TEAMS[team].name}</span>
                <div {...stylex.props(s.meter)}>
                  <div style={{width: \`\${(inside / all) * 100}%\`, backgroundColor: TEAMS[team].color}} {...stylex.props(s.meterFill)} />
                </div>
                <span {...stylex.props(s.end)}>{inside} of {all}</span>
              </div>
            );
          })}

          <div {...stylex.props(s.sectionHead)}>
            <h2 {...stylex.props(s.figureHead)}>Changes</h2>
          </div>
          {changes.length === 0 ? (
            <div {...stylex.props(s.secondary)}>None since you published.</div>
          ) : (
            <ul {...stylex.props(s.changes)}>
              {changes.map((change, i) => (
                <li key={change.id} {...stylex.props(s.change)}>
                  <span {...stylex.props(s.truncate)}>{change.text}</span>
                  {i === 0 && <Button label="Undo" variant="ghost" size="sm" onClick={undo} />}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </main>
      <div aria-live="assertive" {...stylex.props(s.srOnly)}>{message}</div>
    </div>
  );
}

export default function DragRankList() {
  return (
    <ToastViewport position="bottomStart">
      <CutlineBoard />
    </ToastViewport>
  );
}
`;export{e as default};