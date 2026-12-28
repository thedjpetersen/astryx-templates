var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Endpoint Security Policies: what every laptop has to do, and who a stricter rule would hit.
 *
 * All 137 laptops are on the page, grouped by team, one small laptop each. Dragging a rule
 * recolors them as it moves, so the cost of a stricter setting is visible before it is
 * published. Publishing pushes the change out and the laptops fix themselves in waves.
 *
 * Frame: LayoutHeader (mark, title) | five rules with fleet bars (LayoutPanel start, 360px) |
 * one rule: setting and enforcement, the fleet, exceptions, over a pinned publish bar that
 * appears only when something changed.
 *
 * Responsive contract:
 * - >=900px: list and rule side by side.
 * - <900px: the list fills the screen; a rule opens over it with a back button.
 *
 * Container policy: rows in the list, one panel each for setting, fleet, and exceptions.
 * Fixture policy: laptops are built by fixed arithmetic, dates counted from Fri, Jul 3 2026.
 * No clocks, randomness, or network assets.
 */

import {Fragment, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {ArrowLeftIcon, HardDriveIcon, LockIcon, RefreshCwIcon, ShieldCheckIcon, UsbIcon, XIcon, type LucideIcon} from 'lucide-react';

// ============= FIXTURES =============

type RuleId = 'lock' | 'update' | 'disk' | 'agent' | 'usb';
type Mode = 'off' | 'warn' | 'block';

interface Laptop {
  id: string;
  person: string;
  team: string;
  /** What each rule sees on this laptop. Higher is looser. */
  reads: Record<RuleId, number>;
  isOffline: boolean;
}

const TEAMS: [string, number][] = [
  ['Engineering', 46],
  ['Sales', 24],
  ['Support', 22],
  ['Finance', 14],
  ['Design', 12],
  ['Leadership', 10],
  ['People', 9],
];
const FIRST = 'Priya,Marcus,Leo,Hana,Omar,Grace,Elias,Nadia,Ken,Rosa,Ines,Dana,Sofia,Jonas,Mei,Aisha,Theo,Clara,Ravi,Ella,Mateo,Freya,Ivan,Lucia'.split(',');
const LAST = 'Raman,Webb,Fontaine,Watanabe,Haddad,Okafor,Berg,Petrova,Tanaka,Delgado,Ferreira,Whitfield,Marchetti,Weber,Chen,Bello,Laurent,Nguyen,Shah,Novak,Silva,Holm,Kozlov'.split(',');

const LOCK_READS = [2, 5, 5, 5, 10, 5, 10, 2, 5, 15, 5, 10, 5, 1, 5, 10, 5, 30, 2, 5];
const UPDATE_READS = [3, 0, 11, 5, 0, 18, 2, 6, 0, 9, 1, 24, 4, 0, 6, 12, 2, 41, 0, 5, 7, 1, 3];

const FLEET: Laptop[] = TEAMS.flatMap(([team, count]) => Array.from({length: count}, () => team)).map((team, i) => ({
  id: \`p\${i}\`,
  team,
  person: \`\${FIRST[i % 24]} \${LAST[(i * 5 + Math.floor(i / 24) * 3) % 23]}\`,
  reads: {
    lock: LOCK_READS[(i * 7 + 3) % 20],
    update: UPDATE_READS[(i * 5 + 2) % 23],
    disk: i % 23 === 9 ? 1 : 0,
    agent: i % 15 === 6 ? 1 : 0,
    usb: i % 9 === 4 ? 2 : i % 7 === 2 ? 1 : 0,
  },
  isOffline: i % 13 === 5,
}));

interface Rule {
  id: RuleId;
  name: string;
  glyph: LucideIcon;
  /** Slider stops from strict to loose. A single stop means there is nothing to set. */
  stops: number[];
  title: (stop: number) => string;
  ends?: [string, string];
  /** What a laptop that fails looks like. */
  fail: (read: number) => string;
  live: {stop: number; mode: Mode};
  /** Whether laptops can fix this on their own once it is published. */
  isPushed: boolean;
}

const plural = (n: number, one: string) => (n === 1 ? \`1 \${one}\` : \`\${n} \${one}s\`);

const RULES: Rule[] = [
  {
    id: 'lock',
    name: 'Screen lock',
    glyph: LockIcon,
    stops: [1, 2, 5, 10, 15, 30],
    title: stop => \`Lock after \${plural(stop, 'minute')}\`,
    ends: ['1 minute', '30 minutes'],
    fail: read => \`locks after \${plural(read, 'minute')}\`,
    live: {stop: 3, mode: 'warn'},
    isPushed: true,
  },
  {
    id: 'update',
    name: 'System updates',
    glyph: RefreshCwIcon,
    stops: [3, 7, 14, 30, 60],
    title: stop => \`Update within \${plural(stop, 'day')}\`,
    ends: ['3 days', '60 days'],
    fail: read => \`is \${plural(read, 'day')} behind\`,
    live: {stop: 2, mode: 'block'},
    isPushed: true,
  },
  {
    id: 'disk',
    name: 'Disk encryption',
    glyph: HardDriveIcon,
    stops: [0],
    title: () => 'Encrypt every disk',
    fail: () => 'isn’t encrypted',
    live: {stop: 0, mode: 'block'},
    isPushed: false,
  },
  {
    id: 'agent',
    name: 'Security agent',
    glyph: ShieldCheckIcon,
    stops: [0],
    title: () => 'Run the security agent',
    fail: () => 'runs an old version',
    live: {stop: 0, mode: 'warn'},
    isPushed: true,
  },
  {
    id: 'usb',
    name: 'USB drives',
    glyph: UsbIcon,
    stops: [0, 1, 2],
    title: stop => ['No USB drives at all', 'Read USB drives, never copy to them', 'Use USB drives freely'][stop],
    ends: ['Blocked', 'Allowed'],
    fail: read => (read === 2 ? 'copied files to a drive last month' : 'opened a drive last month'),
    live: {stop: 2, mode: 'off'},
    isPushed: false,
  },
];

interface Exception {
  laptop: string;
  why: string;
  /** Days left. Negative once it has run out. */
  days: number;
}
const EXCEPTIONS: Record<RuleId, Exception[]> = {
  lock: [
    {laptop: 'p47', why: 'Runs the lobby demo screen', days: 58},
    {laptop: 'p2', why: 'Presents on stage in Berlin', days: -4},
  ],
  update: [{laptop: 'p13', why: 'Old build machine for the June release', days: 12}],
  disk: [],
  agent: [{laptop: 'p36', why: 'Agent crashes with the GPU driver', days: 21}],
  usb: [],
};

const MODES: Record<Mode, string> = {off: 'Off', warn: 'Remind', block: 'Block'};

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--sp-fine': 'light-dark(#9CC7D2, #2F6877)',
  '--sp-warn': 'light-dark(#DE8F2C, #E0A04A)',
  '--sp-block': 'light-dark(#D92D43, #FF6B7C)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 560px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  h2: {fontSize: 15, lineHeight: '20px'},
  panel: {padding: {default: 20, [NARROW]: 16}, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  strong: {fontWeight: 600},

  // ---- rules ----
  list: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', margin: 0, padding: 8, listStyle: 'none', backgroundColor: 'var(--color-background-surface)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    columnGap: 12,
    width: '100%',
    padding: 12,
    border: 'none',
    borderRadius: 12,
    font: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--it-soft)'},
  glyph: {display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  glyphOn: {backgroundColor: 'var(--it-brand)', color: 'var(--it-on)'},
  rowTop: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, fontSize: 14, lineHeight: '20px'},
  block: {display: 'block'},
  bar: {display: 'flex', gap: 2, height: 6, marginBlock: '10px 6px'},
  barPart: {display: 'block', borderRadius: 3, transition: {default: 'width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  fine: {backgroundColor: 'var(--sp-fine)'},
  warned: {backgroundColor: 'var(--sp-warn)'},
  blocked: {backgroundColor: 'var(--sp-block)'},
  unchecked: {backgroundColor: 'var(--color-border-emphasized)'},

  // ---- rule ----
  pane: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  page: {
    maxWidth: 900,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '28px 48px', [NARROW]: '16px 40px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  back: {marginInlineStart: -8, alignSelf: 'flex-start'},
  set: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 260px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 24, alignItems: 'start'},
  setTitle: {margin: 0, fontSize: {default: 26, [PHONE]: 24}, lineHeight: 1.2, letterSpacing: '-0.02em', textWrap: 'balance'},
  slide: {marginBlockStart: 18},
  ends: {display: 'flex', justifyContent: 'space-between', marginBlockStart: 4, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  mode: {display: 'flex', flexDirection: 'column', gap: 10},
  modeText: {margin: 0, fontSize: 14, lineHeight: '20px', textWrap: 'pretty', minHeight: {default: 60, [NARROW]: 0}},

  // ---- fleet ----
  fleetHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 20, rowGap: 6},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 14, rowGap: 4},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  keyArt: {display: 'block', width: 16, height: 12},
  teams: {display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 20, marginBlockStart: 18},
  team: {display: 'flex', flexDirection: 'column', gap: 8},
  teamName: {display: 'flex', gap: 6, fontSize: 13, lineHeight: '18px'},
  cells: {display: 'grid', gap: 5, justifyContent: 'start'},
  cell: {
    display: 'block',
    width: 24,
    height: 18,
    padding: 0,
    border: 'none',
    background: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  cellOn: {outline: '2px solid var(--color-text-primary)', outlineOffset: 2},
  art: {display: 'block', width: '100%', height: '100%', color: 'var(--sp-fine)', transition: {default: 'color .25s', [CALM]: 'none'}},
  artWarn: {color: 'var(--sp-warn)'},
  artBlock: {color: 'var(--sp-block)'},
  artOff: {color: 'var(--color-border-emphasized)'},
  about: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 56, boxSizing: 'border-box', marginBlockStart: 20, paddingBlock: 10, paddingInline: 14, borderRadius: 12, backgroundColor: 'var(--color-background-muted)', fontSize: 14, lineHeight: '20px'},
  aboutText: {flex: '1 1 200px', minWidth: 0},

  // ---- exceptions ----
  rows: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  pass: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 60,
    paddingBlock: 8,
    boxSizing: 'border-box',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  passEnd: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8, textAlign: 'end'},
  small: {display: {default: 'none', [PHONE]: 'block'}},
  wide: {display: {default: 'inline', [PHONE]: 'none'}},
  over: {color: 'var(--color-text-error)', fontWeight: 600},

  // ---- publish ----
  foot: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.2s',
  },
  footIn: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, maxWidth: 900, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 16}, paddingBlock: 14, fontSize: 14, lineHeight: '20px'},
  footText: {flex: {default: '1 1 200px', [PHONE]: '1 0 100%'}},
  footAct: {flex: {default: 'none', [PHONE]: 1}},
  toast: {position: 'absolute', zIndex: 5, insetInlineStart: '50%', insetBlockEnd: 24, transform: 'translateX(-50%)'},
  toastIn: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    width: 'max-content',
    maxWidth: 'calc(100vw - 32px)',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: '16px 8px',
    borderRadius: 14,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.25s',
  },
  toastEnd: {display: 'flex', flexShrink: 0},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--it-brand)" />
      <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="var(--it-on)" />
    </svg>
  );
}

type Look = 'fine' | 'fail' | 'pass' | 'off';

/** One laptop, 24 by 18. Hollow means it has an exception. */
function LaptopArt({look, mode}: {look: Look; mode: Mode}) {
  return (
    <svg viewBox="0 0 24 18" aria-hidden="true" {...stylex.props(s.art, look === 'fail' && mode === 'warn' && s.artWarn, look === 'fail' && mode === 'block' && s.artBlock, look === 'off' && s.artOff)}>
      {look === 'pass' ? (
        <rect x="4.75" y="1.75" width="14.5" height="10.5" rx="1.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
      ) : (
        <rect x="4" y="1" width="16" height="12" rx="2.5" fill="currentColor" />
      )}
      <path d="M1.5 14.5h21l-1 2h-19Z" fill="currentColor" />
    </svg>
  );
}

// ============= PAGE =============

export default function ItSecurityPolicies() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [openId, setOpenId] = useState<RuleId>('lock');
  const [isReading, setIsReading] = useState(false);
  const [live, setLive] = useState(() => Object.fromEntries(RULES.map(rule => [rule.id, rule.live])) as Record<RuleId, {stop: number; mode: Mode}>);
  const [drafts, setDrafts] = useState<Partial<Record<RuleId, {stop: number; mode: Mode}>>>({lock: {stop: 2, mode: 'warn'}});
  const [passes, setPasses] = useState(EXCEPTIONS);
  /** Laptops that already followed a rule after it was published. */
  const [fixed, setFixed] = useState<Record<RuleId, string[]>>({lock: [], update: [], disk: [], agent: [], usb: []});
  const [chosen, setChosen] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const rule = RULES.find(item => item.id === openId) ?? RULES[0];
  const now = drafts[openId] ?? live[openId];
  const limit = rule.stops[now.stop];

  const isFailing = (target: Rule, stop: number, laptop: Laptop) =>
    laptop.reads[target.id] > target.stops[stop] && !fixed[target.id].includes(laptop.id) && !passes[target.id].some(pass => pass.laptop === laptop.id && pass.days >= 0);
  const countOf = (target: Rule, stop: number) => FLEET.filter(laptop => isFailing(target, stop, laptop)).length;

  const looks = useMemo(() => {
    const map: Record<string, Look> = {};
    for (const laptop of FLEET) {
      const hasPass = passes[rule.id].some(pass => pass.laptop === laptop.id && pass.days >= 0);
      const isLoose = laptop.reads[rule.id] > limit && !fixed[rule.id].includes(laptop.id);
      map[laptop.id] = now.mode === 'off' ? 'off' : hasPass ? 'pass' : isLoose ? 'fail' : 'fine';
    }
    return map;
  }, [rule, limit, now.mode, passes, fixed]);

  const failing = countOf(rule, now.stop);
  const before = countOf(rule, live[openId].stop);
  const isChanged = now.stop !== live[openId].stop || now.mode !== live[openId].mode;
  const pick = FLEET.find(laptop => laptop.id === chosen);
  const pickLook = pick == null ? null : looks[pick.id];

  const change = (next: Partial<{stop: number; mode: Mode}>) => setDrafts(current => ({...current, [openId]: {...now, ...next}}));

  const publish = () => {
    const target = rule;
    const old = live[target.id];
    setLive(current => ({...current, [target.id]: now}));
    setDrafts(current => ({...current, [target.id]: undefined}));
    if (!target.isPushed || now.mode === 'off') {
      setToast({
        text: now.mode === 'off' ? \`\${target.name} is off\` : \`\${target.name} is on for everyone\`,
        undo: () => {
          setLive(current => ({...current, [target.id]: old}));
          setToast(null);
        },
      });
      return;
    }
    const loose = FLEET.filter(laptop => isFailing(target, now.stop, laptop));
    const ready = loose.filter(laptop => !laptop.isOffline).map(laptop => laptop.id);
    const waves = 6;
    setToast({text: 'Sending it to every laptop'});
    for (let wave = 1; wave <= waves; wave++) {
      timers.current.push(
        setTimeout(() => {
          const done = ready.slice(0, Math.ceil((ready.length * wave) / waves));
          setFixed(current => ({...current, [target.id]: [...new Set([...current[target.id], ...done])]}));
          if (wave === waves) {
            const rest = loose.length - ready.length;
            setToast({text: \`\${plural(ready.length, 'laptop')} fixed \${ready.length === 1 ? 'itself' : 'themselves'}\${rest > 0 ? \`. \${rest} will when they come online.\` : ''}\`});
          }
        }, wave * 320),
      );
    }
  };

  const give = (laptop: Laptop) => {
    setPasses(current => ({...current, [openId]: [{laptop: laptop.id, why: 'Given by you', days: 14}, ...current[openId].filter(pass => pass.laptop !== laptop.id)]}));
    setChosen(null);
  };

  const people = plural(failing, 'person').replace('persons', 'people');
  const modeText =
    now.mode === 'off'
      ? 'We don’t check this. Nothing happens to anyone.'
      : failing === 0
        ? 'Everyone already follows this.'
        : now.mode === 'warn'
          ? \`\${people} \${failing === 1 ? 'gets' : 'get'} a reminder each morning until their laptop is fixed.\`
          : \`\${people} can’t open company apps until their laptop is fixed.\`;

  const list = (
    <ul {...stylex.props(s.list)}>
      {RULES.map(item => {
        const state = live[item.id];
        const loose = countOf(item, state.stop);
        const fine = FLEET.length - loose;
        const isOn = !isNarrow && item.id === openId;
        const isDraft = drafts[item.id] != null && (drafts[item.id]?.stop !== state.stop || drafts[item.id]?.mode !== state.mode);
        const Glyph = item.glyph;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={isOn ? 'true' : undefined}
              onClick={() => {
                setOpenId(item.id);
                setChosen(null);
                setIsReading(true);
              }}
              {...stylex.props(s.row, isOn && s.rowOn)}>
              <span {...stylex.props(s.glyph, state.mode !== 'off' && s.glyphOn)}>
                <Glyph size={18} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span>
                <span {...stylex.props(s.rowTop)}>
                  <span {...stylex.props(s.strong)}>{item.name}</span>
                  <span {...stylex.props(s.quiet)}>{isDraft ? 'Not published' : MODES[state.mode]}</span>
                </span>
                <span {...stylex.props(s.bar)}>
                  {state.mode === 'off' ? (
                    <span {...stylex.props(s.barPart, s.unchecked)} style={{width: '100%'}} />
                  ) : (
                    <>
                      <span {...stylex.props(s.barPart, s.fine)} style={{width: \`\${(fine / FLEET.length) * 100}%\`}} />
                      {loose > 0 && <span {...stylex.props(s.barPart, state.mode === 'warn' ? s.warned : s.blocked)} style={{width: \`\${(loose / FLEET.length) * 100}%\`}} />}
                    </>
                  )}
                </span>
                <span {...stylex.props(s.quiet, s.num, s.block)}>{state.mode === 'off' ? 'Not checked' : loose === 0 ? 'Every laptop follows it' : \`\${fine} of \${FLEET.length} follow it\`}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const detail = (
    <div {...stylex.props(s.pane)}>
      <div {...stylex.props(s.scroll)}>
        <div {...stylex.props(s.page)}>
          {isNarrow && <Button label="All rules" variant="ghost" xstyle={s.back} icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsReading(false)} />}
          <section {...stylex.props(s.panel, s.set)}>
            <div>
              <span {...stylex.props(s.quiet)}>{rule.name}</span>
              <Heading level={2} xstyle={s.setTitle}>
                {rule.title(limit)}
              </Heading>
              {rule.ends != null && (
                <div {...stylex.props(s.slide)}>
                  <Slider
                    label={rule.name}
                    isLabelHidden
                    width="100%"
                    min={0}
                    max={rule.stops.length - 1}
                    value={now.stop}
                    valueDisplay="none"
                    formatValue={value => rule.title(rule.stops[value])}
                    onChange={(stop: number) => change({stop})}
                  />
                  <div {...stylex.props(s.ends)}>
                    <span>{rule.ends[0]}</span>
                    <span>{rule.ends[1]}</span>
                  </div>
                </div>
              )}
            </div>
            <div {...stylex.props(s.mode)}>
              <SegmentedControl label="When someone breaks it" layout="fill" value={now.mode} onChange={value => change({mode: value as Mode})}>
                {(Object.keys(MODES) as Mode[]).map(mode => (
                  <SegmentedControlItem key={mode} value={mode} label={MODES[mode]} />
                ))}
              </SegmentedControl>
              <p role="status" {...stylex.props(s.modeText)}>
                {modeText}
              </p>
            </div>
          </section>

          <section {...stylex.props(s.panel)}>
            <div {...stylex.props(s.fleetHead)}>
              <Heading level={3} xstyle={s.h2}>
                {now.mode === 'off' ? \`\${FLEET.length} laptops, not checked\` : failing === 0 ? 'Every laptop follows this' : \`\${plural(failing, 'laptop')} \${failing === 1 ? 'breaks' : 'break'} this\`}
              </Heading>
              {now.mode !== 'off' && (
                <div {...stylex.props(s.keys)}>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.keyArt)}>
                      <LaptopArt look="fine" mode={now.mode} />
                    </span>
                    Follows
                  </span>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.keyArt)}>
                      <LaptopArt look="fail" mode={now.mode} />
                    </span>
                    Breaks
                  </span>
                  <span {...stylex.props(s.key)}>
                    <span {...stylex.props(s.keyArt)}>
                      <LaptopArt look="pass" mode={now.mode} />
                    </span>
                    Exception
                  </span>
                </div>
              )}
            </div>
            <div {...stylex.props(s.teams)}>
              {TEAMS.map(([team, count]) => {
                const members = FLEET.filter(laptop => laptop.team === team);
                const loose = members.filter(laptop => looks[laptop.id] === 'fail').length;
                const columns = isNarrow ? Math.min(count, 11) : Math.ceil(count / 3);
                return (
                  <div key={team} {...stylex.props(s.team)}>
                    <span {...stylex.props(s.teamName)}>
                      {team}
                      <span {...stylex.props(s.quiet, s.num)}>{loose > 0 ? \`\${loose} of \${count}\` : count}</span>
                    </span>
                    <span {...stylex.props(s.cells)} style={{gridTemplateColumns: \`repeat(\${columns}, 24px)\`}}>
                      {members.map(laptop => (
                        <button
                          key={laptop.id}
                          type="button"
                          title={laptop.person}
                          aria-label={\`\${laptop.person}, \${looks[laptop.id] === 'fail' ? rule.fail(laptop.reads[rule.id]) : looks[laptop.id] === 'pass' ? 'has an exception' : 'fine'}\`}
                          aria-pressed={laptop.id === chosen}
                          onClick={() => setChosen(laptop.id === chosen ? null : laptop.id)}
                          {...stylex.props(s.cell, laptop.id === chosen && s.cellOn)}>
                          <LaptopArt look={looks[laptop.id]} mode={now.mode} />
                        </button>
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
            <div role="status" {...stylex.props(s.about)}>
              {pick == null ? (
                <span {...stylex.props(s.quiet)}>Pick a laptop to see whose it is.</span>
              ) : (
                <>
                  <Avatar name={pick.person} size={32} />
                  <span {...stylex.props(s.aboutText)}>
                    <span {...stylex.props(s.strong)}>{pick.person}</span>, {pick.team}.{' '}
                    {pickLook === 'fail'
                      ? \`The laptop \${rule.fail(pick.reads[rule.id])}\${pick.isOffline ? ', and is offline' : ''}.\`
                      : pickLook === 'pass'
                        ? 'Has an exception.'
                        : pickLook === 'off'
                          ? 'Not checked.'
                          : 'All good.'}
                  </span>
                  {pickLook === 'fail' && <Button label="Allow for 14 days" size="sm" onClick={() => give(pick)} />}
                </>
              )}
            </div>
          </section>

          <section {...stylex.props(s.panel)}>
            <Heading level={3} xstyle={s.h2}>
              {passes[openId].length === 0 ? 'No exceptions' : 'Exceptions'}
            </Heading>
            {passes[openId].length > 0 && (
              <ul {...stylex.props(s.rows)}>
                {passes[openId].map(pass => {
                  const person = FLEET.find(laptop => laptop.id === pass.laptop)?.person ?? '';
                  const isOver = pass.days < 0;
                  const left = isOver ? \`Ended \${-pass.days} days ago\` : \`\${pass.days} days left\`;
                  return (
                    <li key={pass.laptop} {...stylex.props(s.pass)}>
                      <Avatar name={person} size={32} />
                      <span>
                        <span {...stylex.props(s.strong)}>{person}</span>
                        <span {...stylex.props(s.quiet, s.block)}>{pass.why}</span>
                        <span {...stylex.props(s.quiet, s.num, s.small, isOver && s.over)}>{left}</span>
                      </span>
                      <span {...stylex.props(s.passEnd)}>
                        <span {...stylex.props(s.quiet, s.num, s.wide, isOver && s.over)}>{left}</span>
                        {isOver && (
                          <Button
                            label="Renew"
                            aria-label={\`Renew for \${person}\`}
                            size="sm"
                            onClick={() => setPasses(current => ({...current, [openId]: current[openId].map(item => (item.laptop === pass.laptop ? {...item, days: 14} : item))}))}
                          />
                        )}
                        <IconButton
                          label={\`Remove \${person}\`}
                          tooltip="Remove"
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={XIcon} size="sm" />}
                          onClick={() => setPasses(current => ({...current, [openId]: current[openId].filter(item => item.laptop !== pass.laptop)}))}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
      {isChanged && (
        <div {...stylex.props(s.foot)}>
          <div {...stylex.props(s.footIn)}>
            <span {...stylex.props(s.footText)}>
              {now.mode === 'off' || failing === before
                ? 'Not published yet'
                : failing > before
                  ? \`\${failing - before} more \${failing - before === 1 ? 'laptop breaks' : 'laptops break'} this than today\`
                  : \`\${before - failing} fewer \${before - failing === 1 ? 'laptop breaks' : 'laptops break'} this than today\`}
            </span>
            <div {...stylex.props(s.footAct)}>
              <Button label="Discard" width="100%" onClick={() => setDrafts(current => ({...current, [openId]: undefined}))} />
            </div>
            <div {...stylex.props(s.footAct)}>
              <Button label="Publish" variant="primary" width="100%" onClick={publish} />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Laptop rules
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Avatar name="Tom Okonkwo" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={340} padding={0} isScrollable={false} label="Rules">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" isScrollable={false}>
            <Fragment key={isNarrow && !isReading ? 'list' : openId}>{isNarrow && !isReading ? list : detail}</Fragment>
          </LayoutContent>
        }
      />
      {toast != null && (
        <div role="status" {...stylex.props(s.toast)}>
          <div {...stylex.props(s.toastIn)}>
            {toast.text}
            <span {...stylex.props(s.toastEnd)}>
              {toast.undo != null && <Button label="Undo" size="sm" variant="ghost" onClick={toast.undo} />}
              <IconButton label="Dismiss" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setToast(null)} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
`;export{e as default};