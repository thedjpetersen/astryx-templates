var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Device Fleet Inventory: every laptop and phone the company owns, in one sortable table.
 *
 * Two charts sit above the table and work as its filters. The first shows which systems are
 * behind. The second lines devices up by the quarter their warranty ends, one square per
 * device. Click a segment or a quarter to see just those devices; updating them moves the
 * chart.
 *
 * Frame: LayoutHeader (mark, title, search) | one scrolling column: charts, filter line,
 * table with a sticky header. A selection bar floats at the bottom. A row opens a Drawer.
 *
 * Responsive contract:
 * - >=900px: charts side by side, all seven table columns.
 * - <900px: charts stack.
 * - <=720px: the table keeps the checkbox, device with its owner, and status.
 *
 * Container policy: two chart panels and one table panel. Rows are hairlines.
 * Fixture policy: 142 devices built by fixed arithmetic, dates counted from Fri, Jul 3 2026.
 * No clocks, randomness, or network assets.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowUpIcon, CheckIcon, LockIcon, SearchIcon, SearchXIcon, TriangleAlertIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'mac' | 'windows' | 'phone';
/** How far behind the system is: 0 newest, 1 one behind, 2 too old to be allowed. */
type Behind = 0 | 1 | 2;

interface Device {
  id: string;
  tag: string;
  kind: Kind;
  model: string;
  person: string;
  team: string;
  behind: Behind;
  /** Minutes since the last check-in. */
  seen: number;
  /** Months until the warranty ends. Negative once it has ended. */
  cover: number;
  isEncrypted: boolean;
  serial: string;
}

const KINDS: Record<Kind, {name: string; one: string; versions: [string, string, string]; price: number}> = {
  mac: {name: 'Mac', one: 'Macs', versions: ['macOS 15.5', 'macOS 15.4', 'macOS 14.7'], price: 2400},
  windows: {name: 'Windows', one: 'Windows laptops', versions: ['Windows 25H2', 'Windows 24H2', 'Windows 23H2'], price: 1600},
  phone: {name: 'iPhone', one: 'iPhones', versions: ['iOS 26.5', 'iOS 26.4', 'iOS 18.7'], price: 800},
};
const BEHIND = ['Newest', 'One behind', 'Too old'];

const FIRST = 'Priya,Marcus,Leo,Hana,Omar,Grace,Elias,Nadia,Ken,Rosa,Ines,Dana,Sofia,Jonas,Mei,Aisha,Theo,Clara,Ravi,Ella,Mateo,Freya,Ivan,Lucia'.split(',');
const LAST = 'Raman,Webb,Fontaine,Watanabe,Haddad,Okafor,Berg,Petrova,Tanaka,Delgado,Ferreira,Whitfield,Marchetti,Weber,Chen,Bello,Laurent,Nguyen,Shah,Novak,Silva,Holm,Kozlov'.split(',');
const TEAMS = ['Engineering', 'Engineering', 'Sales', 'Support', 'Engineering', 'Design', 'Finance', 'Engineering', 'Sales', 'People'];
const MODELS: Record<Kind, string[]> = {
  mac: ['MacBook Pro 16', 'MacBook Pro 14', 'MacBook Air 13', 'MacBook Pro 14'],
  windows: ['ThinkPad X1', 'Dell XPS 15', 'ThinkPad T14'],
  phone: ['iPhone 17', 'iPhone 16'],
};

function code(n: number, length: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let state = n * 7919 + 104729;
  let text = '';
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    text += alphabet[(state >>> 16) % alphabet.length];
  }
  return text;
}

/** Devices per quarter by warranty end, starting with the ones already over. We buy in batches. */
const BATCHES = [9, 6, 19, 8, 5, 12, 7, 4, 15, 21, 11, 14, 11];
const COVER = BATCHES.flatMap((size, i) => Array.from({length: size}, (_, j) => (i - 1) * 3 + (j % 3)));

const FLEET: Device[] = Array.from({length: 142}, (_, i) => {
  const kind: Kind = i % 6 === 4 ? 'windows' : i % 6 === 5 ? 'phone' : 'mac';
  const roll = (i * 29 + 7) % 142;
  const team = TEAMS[(i * 3) % TEAMS.length];
  return {
    id: \`d\${i}\`,
    tag: \`KL-\${String(41 + i).padStart(4, '0')}\`,
    kind,
    model: MODELS[kind][i % MODELS[kind].length],
    person: \`\${FIRST[i % 24]} \${LAST[(i * 5 + Math.floor(i / 24) * 3) % 23]}\`,
    team,
    behind: roll < 11 ? 2 : roll < 39 ? 1 : 0,
    seen: roll % 23 === 9 ? 1440 * (8 + ((roll * 7) % 19)) : roll % 5 === 0 ? 60 * (2 + (i % 20)) : 2 + ((i * 13) % 56),
    cover: COVER[(i * 45 + 20) % 142],
    isEncrypted: i !== 20 && i !== 76,
    serial: code(i + 3, 10),
  };
});

const DAY = 1440;
type Problem = 'old' | 'open' | 'lost';
function problemOf(device: Device): Problem | null {
  if (!device.isEncrypted) return 'open';
  if (device.behind === 2) return 'old';
  if (device.seen >= 7 * DAY) return 'lost';
  return null;
}
const PROBLEM: Record<Problem, string> = {old: 'Old system', open: 'Not encrypted', lost: 'Gone quiet'};

function seenText(minutes: number): string {
  if (minutes < 60) return \`\${minutes}m ago\`;
  if (minutes < DAY) return \`\${Math.round(minutes / 60)}h ago\`;
  return \`\${Math.round(minutes / DAY)} days ago\`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function coverText(offset: number): string {
  const month = 6 + offset;
  return \`\${MONTHS[((month % 12) + 12) % 12]} \${2026 + Math.floor(month / 12)}\`;
}

/** Quarters from Jul 2026. -1 holds everything that has already ended. */
const quarterOf = (device: Device) => (device.cover < 0 ? -1 : Math.floor(device.cover / 3));
const QUARTERS = Array.from({length: 13}, (_, i) => i - 1);
function quarterName(quarter: number): string {
  if (quarter < 0) return 'Ended';
  return \`\${MONTHS[(6 + quarter * 3) % 12]}\`;
}
const quarterYear = (quarter: number) => 2026 + Math.floor((6 + quarter * 3) / 12);

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--dv-mid': 'light-dark(#8FBECB, #3A7484)',
  '--dv-old': 'light-dark(#DE8F2C, #E0A04A)',
  '--dv-old-ink': 'light-dark(#241300, #241300)',
  '--dv-mid-ink': 'light-dark(#06303B, #E6F6FA)',
} as CSSProperties;

const NARROW = '@media (max-width: 720px)';
const STACK = '@media (max-width: 899px)';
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
  search: {width: 280, flexShrink: 1, minWidth: 0},
  page: {
    maxWidth: 1240,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '28px 96px', [NARROW]: '20px 96px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },

  // ---- charts ----
  charts: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 6fr)', [STACK]: 'minmax(0, 1fr)'}, gap: 16},
  chart: {display: 'flex', flexDirection: 'column'},
  systems: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 16, rowGap: 14, alignItems: 'center', marginBlock: 'auto', paddingBlock: 14},
  sysName: {fontSize: 13, lineHeight: '18px'},
  sysBar: {display: 'flex', gap: 2, height: 32},
  sysPart: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 24,
    padding: 0,
    border: 'none',
    borderRadius: 6,
    font: 'inherit',
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    transition: {default: 'flex-grow .35s cubic-bezier(.2,.7,.2,1), opacity .15s', [CALM]: 'none'},
    opacity: {default: 1, [HOVER]: {default: 1, ':hover': 0.85}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  sysNew: {backgroundColor: 'var(--it-brand)', color: 'var(--it-on)'},
  sysMid: {backgroundColor: 'var(--dv-mid)', color: 'var(--dv-mid-ink)'},
  sysOld: {backgroundColor: 'var(--dv-old)', color: 'var(--dv-old-ink)'},
  faded: {opacity: 0.28},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 4},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  swatch: {width: 10, height: 10, borderRadius: 3},

  horizon: {display: 'grid', gridTemplateColumns: 'repeat(13, minmax(0, 1fr))', alignItems: 'end', marginBlockStart: 'auto', paddingBlockStart: 8, marginInline: -4},
  quarter: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    padding: 0,
    paddingBlock: 4,
    border: 'none',
    borderRadius: 10,
    font: 'inherit',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    transition: {default: 'opacity .15s', [CALM]: 'none'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  quarterOn: {backgroundColor: 'var(--it-soft)', color: 'var(--it-ink)'},
  count: {fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)'},
  stack: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, 10px)', [NARROW]: 'repeat(3, 6px)'}, gridAutoRows: {default: '10px', [NARROW]: '6px'}, gap: 2, direction: 'ltr', transform: 'scaleY(-1)'},
  unit: {borderRadius: {default: 3, [NARROW]: 2}},
  unitOld: {backgroundColor: 'var(--dv-old)'},
  unitSoon: {backgroundColor: 'var(--it-brand)'},
  unitLater: {backgroundColor: 'var(--dv-mid)'},

  // ---- filter line ----
  line: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 10, minHeight: 32},
  showing: {display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},

  // ---- table ----
  sheet: {overflow: 'clip', borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  table: {width: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed', fontSize: 14, lineHeight: '20px'},
  th: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    height: 44,
    padding: 0,
    paddingInlineEnd: 12,
    textAlign: 'start',
    fontWeight: 400,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 28,
    padding: 0,
    border: 'none',
    background: 'none',
    font: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    borderRadius: 6,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  sortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  colCheck: {width: 56},
  colStatus: {width: {default: 150, [NARROW]: 128}},
  wide: {display: {default: 'table-cell', [NARROW]: 'none'}},
  small: {display: {default: 'none', [NARROW]: 'block'}},
  tr: {cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  trOn: {backgroundColor: 'var(--it-soft)'},
  td: {
    height: 52,
    padding: 0,
    paddingInlineEnd: 12,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tdCheck: {paddingInlineStart: 16, overflow: 'visible'},
  device: {display: 'flex', alignItems: 'center', gap: 12, minWidth: 0},
  open: {
    display: 'block',
    maxWidth: '100%',
    padding: 0,
    border: 'none',
    background: 'none',
    font: 'inherit',
    fontWeight: 600,
    color: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  ink: {color: 'var(--color-text-secondary)'},
  shape: {flexShrink: 0, width: 30, height: 30, color: 'var(--color-text-secondary)'},
  status: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500},
  ok: {color: 'var(--color-text-success)'},
  bad: {color: 'var(--color-text-warning)'},
  worse: {color: 'var(--color-text-error)'},
  none: {padding: 48},

  // ---- selection ----
  tray: {position: 'absolute', zIndex: 4, insetInlineStart: '50%', insetBlockEnd: 24, transform: 'translateX(-50%)'},
  trayIn: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: 'max-content',
    maxWidth: 'calc(100vw - 24px)',
    boxSizing: 'border-box',
    padding: 8,
    paddingInlineStart: 18,
    borderRadius: 26,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high), 0 0 0 1px var(--color-border)',
    fontSize: 14,
    animationName: {default: arrive, [CALM]: 'none'},
    animationDuration: '.2s',
  },
  trayText: {marginInlineEnd: 8, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  // ---- drawer ----
  sideIn: {display: 'flex', flexDirection: 'column', gap: 24, padding: 24},
  sideHead: {display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12},
  sideName: {fontSize: 20, lineHeight: '28px'},
  art: {display: 'grid', placeItems: 'center', height: 180, borderRadius: 16, backgroundColor: 'var(--it-soft)', color: 'var(--it-ink)'},
  artShape: {width: 128, height: 128},
  owner: {display: 'flex', alignItems: 'center', gap: 12, fontSize: 14, lineHeight: '20px'},
  facts: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 24, rowGap: 12, margin: 0, fontSize: 14, lineHeight: '20px'},
  factValue: {margin: 0, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  acts: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8},
  strong: {fontWeight: 600},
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

/** Line drawings of the three things we own. */
function Shape({kind, isBig}: {kind: Kind; isBig?: boolean}) {
  return (
    <svg viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth={isBig ? 0.9 : 1.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" {...stylex.props(s.shape, isBig && s.artShape)}>
      {kind === 'phone' ? (
        <>
          <rect x="9" y="4" width="12" height="22" rx="3" />
          <path d="M13.5 6.5h3" />
        </>
      ) : (
        <>
          <rect x="6" y="6.5" width="18" height="12.5" rx={kind === 'mac' ? 2 : 0.8} />
          <path d={kind === 'mac' ? 'M3 21.5h24l-1 1.5H4Z' : 'M3 21h24v2.5H3Z'} />
          {kind === 'mac' ? <path d="M13.5 6.5v1h3v-1" /> : <path d="M15 9.5v6m-3-3h6" />}
        </>
      )}
    </svg>
  );
}

function Status({device, isLocked, isUpdating}: {device: Device; isLocked: boolean; isUpdating: boolean}) {
  const problem = problemOf(device);
  if (isUpdating) return <span {...stylex.props(s.status, s.ink)}>Updating…</span>;
  if (isLocked)
    return (
      <span {...stylex.props(s.status)}>
        <LockIcon size={14} aria-hidden="true" />
        Locked
      </span>
    );
  if (problem == null)
    return (
      <span {...stylex.props(s.status, s.ok)}>
        <CheckIcon size={14} strokeWidth={2.5} aria-hidden="true" />
        Good
      </span>
    );
  return (
    <span {...stylex.props(s.status, problem === 'open' ? s.worse : s.bad)}>
      <TriangleAlertIcon size={14} aria-hidden="true" />
      {PROBLEM[problem]}
    </span>
  );
}

// ============= PAGE =============

type SortKey = 'device' | 'person' | 'system' | 'seen' | 'cover' | 'status';
const SORTS: Record<SortKey, (device: Device) => string | number> = {
  device: device => device.model + device.tag,
  person: device => device.person,
  system: device => -device.behind,
  seen: device => device.seen,
  cover: device => device.cover,
  status: device => (problemOf(device) == null ? 1 : 0),
};
const COLUMNS: {key: SortKey; name: string; isWide: boolean}[] = [
  {key: 'device', name: 'Device', isWide: false},
  {key: 'person', name: 'Used by', isWide: true},
  {key: 'system', name: 'System', isWide: true},
  {key: 'seen', name: 'Last seen', isWide: true},
  {key: 'cover', name: 'Covered until', isWide: true},
  {key: 'status', name: 'Status', isWide: false},
];

type Only = 'all' | 'fix' | 'quiet';

export default function ItDeviceInventory() {
  const isNarrow = useMediaQuery('(max-width: 720px)');
  const [updated, setUpdated] = useState<string[]>([]);
  const [updating, setUpdating] = useState<string[]>([]);
  const [locked, setLocked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<Only>('all');
  const [system, setSystem] = useState<{kind: Kind; behind: Behind} | null>(null);
  const [quarter, setQuarter] = useState<number | null>(null);
  const [sort, setSort] = useState<{key: SortKey; isDown: boolean}>({key: 'status', isDown: false});
  const [picked, setPicked] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  const fleet = useMemo(() => FLEET.map(device => (updated.includes(device.id) ? {...device, behind: 0 as Behind, seen: 1} : device)), [updated]);

  const words = query.trim().toLowerCase();
  const rows = fleet
    .filter(device => {
      if (only === 'fix' && problemOf(device) == null) return false;
      if (only === 'quiet' && device.seen < 7 * DAY) return false;
      if (system != null && (device.kind !== system.kind || device.behind !== system.behind)) return false;
      if (quarter != null && quarterOf(device) !== quarter) return false;
      return words === '' || \`\${device.model} \${device.person} \${device.team} \${device.tag} \${device.serial}\`.toLowerCase().includes(words);
    })
    .sort((a, b) => {
      const x = SORTS[sort.key](a);
      const y = SORTS[sort.key](b);
      const order = x < y ? -1 : x > y ? 1 : a.tag < b.tag ? -1 : 1;
      return sort.isDown ? -order : order;
    });

  const fixCount = fleet.filter(device => problemOf(device) != null).length;
  const quietCount = fleet.filter(device => device.seen >= 7 * DAY).length;
  const soon = fleet.filter(device => device.cover < 6);
  const soonCost = soon.reduce((total, device) => total + KINDS[device.kind].price, 0);
  const isFiltered = system != null || quarter != null;
  const pickedRows = rows.filter(device => picked.includes(device.id));
  const canUpdate = pickedRows.filter(device => device.behind > 0);
  const open = fleet.find(device => device.id === openId);

  const update = (ids: string[]) => {
    setUpdating(ids);
    setPicked([]);
    setToast(null);
    setTimeout(() => {
      setUpdating([]);
      setSystem(null);
      setUpdated(current => [...current, ...ids]);
      setToast({
        text: ids.length === 1 ? '1 device is up to date' : \`\${ids.length} devices are up to date\`,
      });
    }, 1500);
  };
  const lock = (ids: string[]) => {
    setLocked(current => [...new Set([...current, ...ids])]);
    setPicked([]);
    setToast({
      text: ids.length === 1 ? '1 device locked' : \`\${ids.length} devices locked\`,
      undo: () => {
        setLocked(current => current.filter(id => !ids.includes(id)));
        setToast(null);
      },
    });
  };
  const pick = (id: string) => setPicked(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));

  const systemText = system == null ? '' : \`\${KINDS[system.kind].one} on \${KINDS[system.kind].versions[system.behind]}\`;
  const quarterText = quarter == null ? '' : quarter < 0 ? 'warranty ended' : \`warranty ends \${quarterName(quarter)} to \${MONTHS[(8 + quarter * 3) % 12]} \${quarterYear(quarter)}\`;

  return (
    <div {...stylex.props(s.root)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={1} xstyle={s.title}>
                Devices
              </Heading>
              <span {...stylex.props(s.gap)} />
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Find a person or device"
                  isLabelHidden
                  placeholder={isNarrow ? 'Find a device' : 'Find a person or device'}
                  width="100%"
                  startIcon={SearchIcon}
                  hasClear
                  value={query}
                  onChange={setQuery}
                />
              </div>
              {!isNarrow && <Avatar name="Tom Okonkwo" size={32} tooltip />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.charts)}>
                <section {...stylex.props(s.panel, s.chart)}>
                  <Heading level={2} xstyle={s.h2}>
                    {fleet.filter(device => device.behind === 2).length === 0
                      ? 'Every system is new enough'
                      : \`\${fleet.filter(device => device.behind === 2).length} devices are on a system that’s too old\`}
                  </Heading>
                  <div {...stylex.props(s.systems)}>
                    {(Object.keys(KINDS) as Kind[]).map(kind => (
                      <SystemRow key={kind} kind={kind} fleet={fleet} system={system} onPick={setSystem} />
                    ))}
                  </div>
                  <div {...stylex.props(s.keys)}>
                    {BEHIND.map((name, i) => (
                      <span key={name} {...stylex.props(s.key)}>
                        <span {...stylex.props(s.swatch, i === 0 && s.sysNew, i === 1 && s.sysMid, i === 2 && s.sysOld)} />
                        {name}
                      </span>
                    ))}
                  </div>
                </section>

                <section {...stylex.props(s.panel, s.chart)}>
                  <Heading level={2} xstyle={s.h2}>
                    {soon.length} warranties are over by the end of December
                  </Heading>
                  <span {...stylex.props(s.quiet, s.num)}>\${soonCost.toLocaleString('en-US')} to replace them all</span>
                  <div {...stylex.props(s.horizon)}>
                    {QUARTERS.map(q => {
                      const count = fleet.filter(device => quarterOf(device) === q).length;
                      const isYear = q < 0 || q === 0 || (6 + q * 3) % 12 === 0;
                      return (
                        <button
                          key={q}
                          type="button"
                          aria-pressed={quarter === q}
                          aria-label={\`\${count} devices, \${q < 0 ? 'warranty ended' : \`warranty ends from \${quarterName(q)} \${quarterYear(q)}\`}\`}
                          onClick={() => setQuarter(quarter === q ? null : q)}
                          {...stylex.props(s.quarter, quarter === q && s.quarterOn, quarter != null && quarter !== q && s.faded)}>
                          <span {...stylex.props(s.count)}>{count}</span>
                          <span {...stylex.props(s.stack)}>
                            {Array.from({length: count}, (_, i) => (
                              <span key={i} {...stylex.props(s.unit, q < 0 ? s.unitOld : q < 2 ? s.unitSoon : s.unitLater)} />
                            ))}
                          </span>
                          <span>
                            {!isNarrow ? quarterName(q) : q < 0 ? 'Past' : quarterName(q).slice(0, 1)}
                            <br />
                            {q < 0 ? '\\u00a0' : isYear ? (isNarrow ? \`’\${String(quarterYear(q)).slice(2)}\` : quarterYear(q)) : '\\u00a0'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div {...stylex.props(s.line)}>
                <SegmentedControl label="Show" value={only} onChange={value => setOnly(value as Only)}>
                  <SegmentedControlItem value="all" label={\`All \${fleet.length}\`} />
                  <SegmentedControlItem value="fix" label={\`Needs work \${fixCount}\`} />
                  <SegmentedControlItem value="quiet" label={\`Quiet \${quietCount}\`} />
                </SegmentedControl>
                {isFiltered && (
                  <span role="status" {...stylex.props(s.showing)}>
                    {rows.length} {rows.length === 1 ? 'device' : 'devices'}: {[systemText, quarterText].filter(Boolean).join(', ')}
                    <Button
                      label="Clear"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSystem(null);
                        setQuarter(null);
                      }}
                    />
                  </span>
                )}
              </div>

              <div {...stylex.props(s.sheet)}>
                {rows.length === 0 ? (
                  <div {...stylex.props(s.none)}>
                    <EmptyState
                      isCompact
                      icon={<Icon icon={SearchXIcon} size="lg" />}
                      title="No devices match"
                      actions={
                        <Button
                          label="Show all devices"
                          onClick={() => {
                            setSystem(null);
                            setQuarter(null);
                            setOnly('all');
                            setQuery('');
                          }}
                        />
                      }
                    />
                  </div>
                ) : (
                  <table {...stylex.props(s.table)}>
                    <thead>
                      <tr>
                        <th scope="col" {...stylex.props(s.th, s.colCheck, s.tdCheck)}>
                          <CheckboxInput
                            label="Pick every device shown"
                            isLabelHidden
                            size="sm"
                            value={pickedRows.length === 0 ? false : pickedRows.length === rows.length ? true : 'indeterminate'}
                            onChange={isOn => setPicked(isOn ? rows.map(device => device.id) : [])}
                          />
                        </th>
                        {COLUMNS.map(column => {
                          const isOn = sort.key === column.key;
                          return (
                            <th
                              key={column.key}
                              scope="col"
                              aria-sort={isOn ? (sort.isDown ? 'descending' : 'ascending') : 'none'}
                              {...stylex.props(s.th, column.isWide && s.wide, column.key === 'status' && s.colStatus)}>
                              <button type="button" onClick={() => setSort({key: column.key, isDown: isOn && !sort.isDown})} {...stylex.props(s.sort, isOn && s.sortOn)}>
                                {column.name}
                                {isOn && (sort.isDown ? <ArrowDownIcon size={13} aria-hidden="true" /> : <ArrowUpIcon size={13} aria-hidden="true" />)}
                              </button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(device => {
                        const isPicked = picked.includes(device.id);
                        return (
                          <tr key={device.id} onClick={() => setOpenId(device.id)} {...stylex.props(s.tr, isPicked && s.trOn)}>
                            <td onClick={event => event.stopPropagation()} {...stylex.props(s.td, s.tdCheck)}>
                              <CheckboxInput label={\`Pick \${device.tag}\`} isLabelHidden size="sm" value={isPicked} onChange={() => pick(device.id)} />
                            </td>
                            <td {...stylex.props(s.td)}>
                              <div {...stylex.props(s.device)}>
                                <Shape kind={device.kind} />
                                <div style={{minWidth: 0}}>
                                  <button type="button" {...stylex.props(s.open)}>
                                    {device.model}
                                  </button>
                                  <span {...stylex.props(s.small, s.quiet)}>{device.person}</span>
                                </div>
                              </div>
                            </td>
                            <td {...stylex.props(s.td, s.wide)}>{device.person}</td>
                            <td {...stylex.props(s.td, s.wide, device.behind === 2 && s.bad)}>{KINDS[device.kind].versions[device.behind]}</td>
                            <td {...stylex.props(s.td, s.wide, s.num, device.seen >= 7 * DAY ? s.bad : s.ink)}>{seenText(device.seen)}</td>
                            <td {...stylex.props(s.td, s.wide, s.num, device.cover < 0 ? s.bad : s.ink)}>
                              {device.cover < 0 ? \`Ended \${coverText(device.cover)}\` : coverText(device.cover)}
                            </td>
                            <td {...stylex.props(s.td)}>
                              <Status device={device} isLocked={locked.includes(device.id)} isUpdating={updating.includes(device.id)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />

      {pickedRows.length > 0 && (
        <div {...stylex.props(s.tray)}>
          <div role="toolbar" aria-label="Picked devices" {...stylex.props(s.trayIn)}>
            <span {...stylex.props(s.trayText)}>{pickedRows.length} picked</span>
            <Button label="Lock" variant="ghost" onClick={() => lock(pickedRows.map(device => device.id))} />
            <Button
              label={canUpdate.length === 0 ? 'Up to date' : \`Update \${canUpdate.length}\`}
              variant="primary"
              isDisabled={canUpdate.length === 0}
              onClick={() => update(canUpdate.map(device => device.id))}
            />
            <IconButton label="Clear picks" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPicked([])} />
          </div>
        </div>
      )}

      <Drawer isOpen={open != null} onOpenChange={isOpen => !isOpen && setOpenId(null)} width="min(400px, 100vw)" padding={0} label={open?.model ?? 'Device'}>
        {open != null && (
          <div {...stylex.props(s.sideIn)}>
            <div {...stylex.props(s.sideHead)}>
              <div>
                <Heading level={2} xstyle={s.sideName}>
                  {open.model}
                </Heading>
                <Status device={open} isLocked={locked.includes(open.id)} isUpdating={updating.includes(open.id)} />
              </div>
              <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setOpenId(null)} />
            </div>
            <div {...stylex.props(s.art)}>
              <Shape kind={open.kind} isBig />
            </div>
            <div {...stylex.props(s.owner)}>
              <Avatar name={open.person} size={40} />
              <div>
                <div {...stylex.props(s.strong)}>{open.person}</div>
                <div {...stylex.props(s.quiet)}>{open.team}</div>
              </div>
            </div>
            <dl {...stylex.props(s.facts)}>
              {[
                ['System', KINDS[open.kind].versions[open.behind]],
                ['Disk', open.isEncrypted ? 'Encrypted' : 'Not encrypted'],
                ['Last seen', seenText(open.seen)],
                [open.cover < 0 ? 'Warranty ended' : 'Covered until', coverText(open.cover)],
                ['Asset tag', open.tag],
                ['Serial number', open.serial],
              ].map(([name, value]) => (
                <Fact key={name} name={name} value={value} />
              ))}
            </dl>
            <div {...stylex.props(s.acts)}>
              {locked.includes(open.id) ? (
                <Button label="Unlock" size="lg" onClick={() => setLocked(current => current.filter(id => id !== open.id))} />
              ) : (
                <Button label="Lock" size="lg" onClick={() => lock([open.id])} />
              )}
              <Button
                label={open.behind === 0 ? 'Up to date' : 'Update'}
                size="lg"
                variant="primary"
                isDisabled={open.behind === 0}
                isLoading={updating.includes(open.id)}
                onClick={() => update([open.id])}
              />
            </div>
          </div>
        )}
      </Drawer>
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

function Fact({name, value}: {name: string; value: string}) {
  return (
    <>
      <dt {...stylex.props(s.ink)}>{name}</dt>
      <dd {...stylex.props(s.factValue)}>{value}</dd>
    </>
  );
}

function SystemRow({
  kind,
  fleet,
  system,
  onPick,
}: {
  kind: Kind;
  fleet: Device[];
  system: {kind: Kind; behind: Behind} | null;
  onPick: (system: {kind: Kind; behind: Behind} | null) => void;
}) {
  const counts = [0, 1, 2].map(behind => fleet.filter(device => device.kind === kind && device.behind === behind).length);
  return (
    <>
      <span {...stylex.props(s.sysName)}>{KINDS[kind].name}</span>
      <span {...stylex.props(s.sysBar)}>
        {([0, 1, 2] as Behind[]).map(behind => {
          const isOn = system?.kind === kind && system.behind === behind;
          if (counts[behind] === 0) return null;
          return (
            <button
              key={behind}
              type="button"
              title={KINDS[kind].versions[behind]}
              aria-label={\`\${counts[behind]} on \${KINDS[kind].versions[behind]}\`}
              aria-pressed={isOn}
              onClick={() => onPick(isOn ? null : {kind, behind})}
              style={{flexGrow: counts[behind], flexBasis: 0}}
              {...stylex.props(s.sysPart, behind === 0 && s.sysNew, behind === 1 && s.sysMid, behind === 2 && s.sysOld, system != null && !isOn && s.faded)}>
              {counts[behind]}
            </button>
          );
        })}
      </span>
    </>
  );
}
`;export{e as default};