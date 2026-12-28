var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel Record: who changed what, and proof that nobody edited the list.
 *
 * Frame: LayoutHeader 56 (mark, check, export) | LayoutContent (a week drawn
 * hour by hour, filters, then the records on one sealed line) | LayoutPanel
 * end 420 (one record: what changed, from where, and its seal).
 *
 * Every record is stamped with a code worked out from its own contents and the
 * code before it. "Check every seal" really works them all out again. Showing
 * hidden pay or exporting the list adds a record of its own, by you.
 *
 * Responsive contract:
 * - >=1100px: records and detail side by side.
 * - <1100px: the detail opens in an end drawer.
 * - <700px: rows stack person over action; the week shows six-hour marks.
 *
 * Fixture policy: a week of records built from fixed lists, July 2 to 8, 2026.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {DownloadIcon, EyeIcon, SearchIcon, ShieldCheckIcon, XIcon} from 'lucide-react';

// ============= RECORDS =============

type System = 'People' | 'Payroll' | 'Access' | 'Devices' | 'Settings';
const SYSTEMS: System[] = ['People', 'Payroll', 'Access', 'Devices', 'Settings'];
const DAYS = ['Jul 2', 'Jul 3', 'Jul 4', 'Jul 5', 'Jul 6', 'Jul 7', 'Jul 8'];
const WEEKDAYS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];

type Value = string | number | boolean | null;
type Data = Record<string, Value>;

interface Entry {
  n: number;
  day: number;
  /** Minutes after midnight. */
  at: number;
  who: string;
  did: string;
  target: string;
  system: System;
  before: Data;
  after: Data;
  hidden: string[];
  isBad: boolean;
  ip: string;
  place: string;
  seal: string;
}
type Raw = Omit<Entry, 'n' | 'seal'>;

const PLACE: Record<string, [ip: string, place: string]> = {
  'Priya Raman': ['10.4.2.18', 'Reno office'],
  'Sam Whitlock': ['10.4.2.61', 'Reno office'],
  'Grace Okafor': ['73.92.14.8', 'Home, Oakland'],
  'Marcus Webb': ['10.4.3.7', 'Reno office'],
  'Payroll robot': ['10.0.0.12', 'Kestrel server'],
  You: ['10.4.2.90', 'Reno office'],
};
const STAFF = ['Leo Fontaine', 'Noor Haddad', 'Ava Lindqvist', 'Tess Young', 'Omar Haddad', 'Ines Reyes', 'Ken Tanaka', 'Mara Osei'];

function make(kind: number, i: number, day: number, at: number): Raw {
  const person = STAFF[(i * 3) % STAFF.length];
  const base = (who: string, did: string, target: string, system: System, before: Data, after: Data, hidden: string[] = []): Raw => ({day, at, who, did, target, system, before, after, hidden, isBad: false, ip: PLACE[who][0], place: PLACE[who][1]});
  if (kind === 0) return base('Priya Raman', 'moved to a new team', person, 'People', {team: 'Platform', manager: 'Marcus Webb', desk: '3-14'}, {team: 'Payments', manager: 'Grace Okafor', desk: '3-14'});
  if (kind === 1) return base('Sam Whitlock', 'gave GitHub access to', person, 'Access', {app: 'GitHub', role: null, ends: null}, {app: 'GitHub', role: 'Can write', ends: null});
  if (kind === 2) return base('Sam Whitlock', 'sent a laptop to', person, 'Devices', {asset: \`KL-\${2040 + i}\`, model: 'MacBook Pro 14', holder: null, status: 'In storage'}, {asset: \`KL-\${2040 + i}\`, model: 'MacBook Pro 14', holder: person, status: 'Sent'});
  if (kind === 3) return base('Grace Okafor', 'approved time off for', person, 'People', {days: 2, status: 'Waiting', approved_by: null}, {days: 2, status: 'Approved', approved_by: 'Grace Okafor'});
  if (kind === 4) return base('Payroll robot', 'updated the tax form of', person, 'Payroll', {form: 'W-4', year: 2026, extra: 0}, {form: 'W-4', year: 2026, extra: 50}, ['extra']);
  if (kind === 5) return base('Sam Whitlock', 'took Figma access from', person, 'Access', {app: 'Figma', role: 'Can edit', ends: null}, {app: 'Figma', role: null, ends: null});
  return base('Marcus Webb', 'changed the title of', person, 'People', {title: 'Engineer', level: 3}, {title: 'Senior Engineer', level: 4});
}

function seal(text: string): string {
  let a = 2166136261;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619) >>> 0;
    b = (Math.imul(b, 33) ^ text.charCodeAt(i)) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0').slice(0, 4);
}
const stamp = (prev: string, x: Raw) => seal([prev, x.day, x.at, x.who, x.did, x.target, JSON.stringify(x.before), JSON.stringify(x.after), x.ip].join('|'));

function chain(raw: Raw[]): Entry[] {
  let prev = '000000000000';
  return raw.map((x, i) => {
    prev = stamp(prev, x);
    return {...x, n: 48201 + i, seal: prev};
  });
}

const HOURS: number[][] = [[8, 9, 9, 10, 10, 11, 13, 13, 14, 15, 15, 16, 17], [8, 9, 10, 10, 11, 11, 12, 14, 15], [], [19], [7, 8, 8, 9, 9, 9, 10, 10, 11, 12, 13, 13, 14, 14, 15, 16, 16, 17], [8, 9, 9, 10, 10, 11, 11, 13, 14, 14, 15, 15, 16, 18], [8, 8, 9]];
let made = 0;
const WEEK: Raw[] = HOURS.flatMap((hours, day) => hours.map((h, k) => make((made * 5 + day) % 7, made++, day, h * 60 + ((k * 17 + day * 11) % 55))));
const login = (at: number, did: string, isBad: boolean, after: Data): Raw => ({day: 6, at, who: 'Unknown', did, target: 'Sam Whitlock', system: 'Access', before: {signed_in: false, tries: 0}, after, hidden: [], isBad, ip: '185.220.101.4', place: 'Unknown, Bucharest'});
const SPECIAL: Raw[] = [
  login(134, 'typed a wrong password for', true, {signed_in: false, tries: 1}),
  login(135, 'typed a wrong password for', true, {signed_in: false, tries: 2}),
  login(137, 'typed a wrong password for', true, {signed_in: false, tries: 3}),
  {day: 6, at: 137, who: 'Payroll robot', did: 'locked the account of', target: 'Sam Whitlock', system: 'Settings', before: {account: 'Open', new_password: false}, after: {account: 'Locked', new_password: true}, hidden: [], isBad: false, ip: '10.0.0.12', place: 'Kestrel server'},
  {day: 6, at: 575, who: 'Priya Raman', did: 'changed the pay of', target: 'Leo Fontaine', system: 'Payroll', before: {base: 118000, bonus: 9000, currency: 'USD', starts: 'Jul 1', reason: null}, after: {base: 126000, bonus: 12600, currency: 'USD', starts: 'Jul 16', reason: 'Promotion'}, hidden: ['base', 'bonus'], isBad: false, ip: '10.4.2.18', place: 'Reno office'},
];
const START = chain([...WEEK, ...SPECIAL].sort((a, b) => a.day - b.day || a.at - b.at));
const NOW = 584;

const clock = (at: number) => \`\${Math.floor(at / 60) % 12 || 12}:\${String(at % 60).padStart(2, '0')} \${at < 720 ? 'AM' : 'PM'}\`;
const show = (v: Value) => (JSON.stringify(v));
const dayName = (day: number) => (day === 6 ? 'Today' : day === 5 ? 'Yesterday' : \`\${WEEKDAYS[day]}, \${DAYS[day]}\`);

// ============= STYLES =============

const PHONE = '@media (max-width: 699px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const ROW = {default: '34px 74px 158px minmax(0, 1fr) 84px', [PHONE]: '30px minmax(0, 1fr) auto'};

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)'},
  head: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, paddingInline: {default: 24, [PHONE]: 14}},
  brand: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  page: {boxSizing: 'border-box', maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlock: {default: '26px 48px', [PHONE]: '16px 32px'}},

  // ---- the alarm ----
  top: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 14, marginBlockEnd: 18},
  topWords: {flex: '1 1 300px'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 32, [PHONE]: 27}, lineHeight: 1.18, fontWeight: 600, letterSpacing: '-0.03em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 5, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- the week ----
  week: {display: 'grid', gridTemplateColumns: {default: '52px repeat(24, minmax(0, 1fr))', [PHONE]: '38px repeat(24, minmax(0, 1fr))'}, alignItems: 'center', rowGap: 2},
  weekDay: {gridColumn: '1', height: 24, padding: 0, borderWidth: 0, backgroundColor: 'transparent', font: 'inherit', fontSize: 13, lineHeight: '24px', textAlign: 'start', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  weekDayOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  hour: {position: 'relative', display: 'grid', placeItems: 'center', height: 24, padding: 0, borderWidth: 0, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, borderRadius: 6, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}},
  hourOn: {backgroundColor: 'var(--au-tint)', boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  hourNone: {width: 3, height: 3, borderRadius: '50%', backgroundColor: 'var(--au-line)', opacity: 0.6},
  blob: {borderRadius: '50%', backgroundColor: 'var(--au-dot)', transition: {default: 'opacity .2s', [CALM]: 'none'}},
  blobBad: {backgroundColor: 'var(--color-error)'},
  blobDim: {opacity: 0.25},
  hourNames: {display: 'grid', gridTemplateColumns: {default: '52px repeat(4, minmax(0, 1fr))', [PHONE]: '38px repeat(4, minmax(0, 1fr))'}, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', marginBlockStart: 4},

  // ---- filters ----
  bar: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockStart: 20, marginBlockEnd: 8},
  search: {width: {default: 220, [PHONE]: '100%'}},
  pick: {width: {default: 160, [PHONE]: 'calc(50% - 4px)'}},
  count: {marginInlineStart: 'auto', fontSize: 14, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- rows ----
  day: {margin: 0, paddingBlock: '14px 4px', paddingInlineStart: {default: 46, [PHONE]: 40}, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  list: {listStyle: 'none', margin: 0, padding: 0},
  row: {position: 'relative', display: 'grid', gridTemplateColumns: ROW, columnGap: 12, alignItems: 'center', width: '100%', minHeight: {default: 42, [PHONE]: 58}, padding: 0, paddingInlineEnd: 10, borderWidth: 0, borderRadius: 12, font: 'inherit', fontSize: 14, lineHeight: '20px', color: 'inherit', textAlign: 'start', cursor: 'pointer', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: -2},
  rowOn: {backgroundColor: {default: 'var(--au-tint)', ':hover': 'var(--au-tint)'}},
  link: {position: 'relative', display: 'grid', placeItems: 'center', alignSelf: 'stretch'},
  linkLine: {position: 'absolute', insetBlock: 0, insetInlineStart: '50%', width: 2, marginInlineStart: -1, backgroundColor: 'var(--au-line)'},
  linkLineOk: {backgroundColor: 'var(--color-success)'},
  stamp: {position: 'relative', width: 20, height: 20, borderRadius: 6, backgroundColor: 'var(--color-background-body)', boxShadow: '0 0 0 2px var(--color-background-body)'},
  time: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', gridColumn: {default: 'auto', [PHONE]: 3}, gridRow: {default: 'auto', [PHONE]: 1}, fontSize: {default: 14, [PHONE]: 13}},
  who: {display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', gridRow: {default: 'auto', [PHONE]: 1}, gridColumn: {default: 'auto', [PHONE]: 2}, alignSelf: {default: 'center', [PHONE]: 'end'}},
  whoFace: {display: {default: 'block', [PHONE]: 'none'}},
  did: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', gridRow: {default: 'auto', [PHONE]: 2}, gridColumn: {default: 'auto', [PHONE]: '2 / -1'}, alignSelf: {default: 'center', [PHONE]: 'start'}},
  didBad: {color: 'var(--color-text-error)'},
  sys: {color: 'var(--color-text-secondary)', textAlign: 'end', display: {default: 'block', [PHONE]: 'none'}},
  linkPhone: {gridRow: {default: 'auto', [PHONE]: '1 / 3'}},
  more: {display: 'flex', justifyContent: 'center', marginBlockStart: 14},

  // ---- one record ----
  detail: {display: 'flex', flexDirection: 'column', gap: 22, padding: 24},
  detailTop: {display: 'flex', alignItems: 'center', gap: 12},
  detailTitle: {margin: 0, fontSize: 22, lineHeight: '29px', fontWeight: 600, letterSpacing: '-0.02em', textWrap: 'balance'},
  h3: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  diff: {margin: 0, marginBlockStart: 8, paddingBlock: 10, borderRadius: 14, backgroundColor: 'var(--color-background-surface)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '24px', overflow: 'hidden'},
  line: {display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', columnGap: 8, paddingInline: 14, overflowWrap: 'anywhere'},
  lineSame: {color: 'var(--color-text-secondary)'},
  lineOld: {backgroundColor: 'var(--au-old)', color: 'var(--color-text-error)'},
  lineNew: {backgroundColor: 'var(--au-new)', color: 'var(--color-text-success)'},
  mask: {display: 'inline-block', width: 64, height: 12, borderRadius: 4, verticalAlign: '-1px', backgroundImage: 'repeating-linear-gradient(-45deg, currentColor 0 2px, transparent 2px 5px)', opacity: 0.6},
  reveal: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 10},
  facts: {margin: 0},
  fact: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', columnGap: 12, minHeight: 32, alignItems: 'center', fontSize: 14, lineHeight: '20px'},
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, fontVariantNumeric: 'tabular-nums'},
  bad: {color: 'var(--color-text-error)', fontWeight: 600},
  seals: {display: 'flex', flexDirection: 'column', gap: 0, marginBlockStart: 10},
  sealRow: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', height: 40, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sealOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  code: {fontFamily: 'var(--font-family-code)', fontSize: 13, fontWeight: 400},
});

const ROOT = {
  '--color-accent': 'light-dark(#7A4B12, #EDBB7A)',
  '--au-tint': 'light-dark(#F5E6D0, #3A2D1C)',
  '--au-dot': 'light-dark(#C08A45, #C8954F)',
  '--au-line': 'light-dark(#C5D0DC, #464A52)',
  '--au-old': 'light-dark(#FCE9EB, #3B2227)',
  '--au-new': 'light-dark(#E2F3E4, #1D3323)',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200"><rect x="6" y="10" width="10" height="8" rx="4" /><rect x="12" y="10" width="10" height="8" rx="4" /></g>
    </svg>
  );
}

/** A small stamp drawn from the code, so a changed code looks different. */
function Stamp({code, isOk, isBad, size = 20}: {code: string; isOk: boolean; isBad: boolean; size?: number}) {
  const bits = parseInt(code.slice(0, 6), 16);
  const ink = isOk ? 'var(--color-success)' : isBad ? 'var(--color-error)' : 'var(--color-accent)';
  const cells: [number, number][] = [];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) {
      if ((bits >> (y * 2 + x)) & 1) cells.push([x, y], [3 - x, y]);
    }
  }
  return (
    <svg viewBox="0 0 20 20" aria-hidden {...stylex.props(s.stamp)} style={{width: size, height: size}}>
      <rect width="20" height="20" rx="5.500" fill={ink} opacity=".18" />
      {cells.map(c => <rect key={\`\${c[0]}-\${c[1]}\`} x={3.2 + c[0] * 3.4} y={3.2 + c[1] * 3.4} width="3.400" height="3.400" fill={ink} />)}
    </svg>
  );
}

interface HourProps {
  label: string;
  count: number;
  isBad: boolean;
  isOn: boolean;
  isDim: boolean;
  onPick: () => void;
}
function Hour({label, count, isBad, isOn, isDim, onPick}: HourProps) {
  if (count === 0) return <span aria-hidden {...stylex.props(s.hour)} style={{cursor: 'default', background: 'none'}}><span {...stylex.props(s.hourNone)} /></span>;
  const size = 6 + Math.min(4, count) * 3;
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={isOn} onClick={onPick} {...stylex.props(s.hour, isOn && s.hourOn)}>
      <span {...stylex.props(s.blob, isBad && s.blobBad, isDim && s.blobDim)} style={{width: size, height: size}} />
    </button>
  );
}

function WeekDay({name, isOn, onPick}: {name: string; isOn: boolean; onPick: () => void}) {
  return <button type="button" aria-pressed={isOn} onClick={onPick} {...stylex.props(s.weekDay, isOn && s.weekDayOn)}>{name}</button>;
}

function Row({entry, isOn, isOk, onOpen}: {entry: Entry; isOn: boolean; isOk: boolean; onOpen: () => void}) {
  const {isBad} = entry;
  return (
    <li>
      <button type="button" aria-current={isOn || undefined} onClick={onOpen} {...stylex.props(s.row, isOn && s.rowOn)}>
        <span {...stylex.props(s.link, s.linkPhone)}><span {...stylex.props(s.linkLine, isOk && s.linkLineOk)} /><Stamp code={entry.seal} isOk={isOk} isBad={isBad} /></span>
        <span {...stylex.props(s.time)}>{clock(entry.at)}</span>
        <span {...stylex.props(s.who)}><span {...stylex.props(s.whoFace)}><Avatar name={entry.who} size={24} /></span>{entry.who}</span>
        <span {...stylex.props(s.did, isBad && s.didBad)}>{entry.did} {entry.target}</span>
        <span {...stylex.props(s.sys)}>{entry.system}</span>
      </button>
    </li>
  );
}

type LineKind = 'same' | 'old' | 'new';
function DiffLine({kind, name, value, isHidden}: {kind: LineKind; name: string; value: Value; isHidden: boolean}) {
  return (
    <span {...stylex.props(s.line, kind === 'same' && s.lineSame, kind === 'old' && s.lineOld, kind === 'new' && s.lineNew)}>
      <span>{kind === 'old' ? '-' : kind === 'new' ? '+' : ' '}</span>
      <span style={{paddingInlineStart: 14}}>&quot;{name}&quot;: {isHidden ? <span role="img" aria-label="Hidden" {...stylex.props(s.mask)} /> : show(value)},</span>
    </span>
  );
}

function SealRow({entry, word, isOn, isOk}: {entry: Entry | undefined; word: string; isOn: boolean; isOk: boolean}) {
  return (
    <div {...stylex.props(s.sealRow, isOn && s.sealOn)}>
      <span {...stylex.props(s.link)}><span {...stylex.props(s.linkLine, isOk && s.linkLineOk)} />{entry ? <Stamp code={entry.seal} isOk={isOk} isBad={false} /> : <span {...stylex.props(s.hourNone)} />}</span>
      <span>{entry ? \`\${word}, \${entry.n}\` : 'Nothing after it yet'}</span>
      <span {...stylex.props(s.code)}>{entry?.seal ?? ''}</span>
    </div>
  );
}

// ============= PAGE =============

const PAGE = 14;

export default function WorkforceAuditLog() {
  const hasPanel = useMediaQuery('(min-width: 1100px)');
  const isPhone = useMediaQuery('(max-width: 699px)');
  const [log, setLog] = useState(START);
  const [openN, setOpenN] = useState(START.find(e => e.did === 'changed the pay of')!.n);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [who, setWho] = useState('all');
  const [system, setSystem] = useState('all');
  const [day, setDay] = useState<number | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [checked, setChecked] = useState<number | null>(null);
  const [shown, setShown] = useState<number[]>([]);

  const words = query.trim().toLowerCase();
  const base = useMemo(() => log.filter(e => (who === 'all' || e.who === who) && (system === 'all' || e.system === system) && \`\${e.who} \${e.did} \${e.target} \${e.system} \${e.ip} \${e.place}\`.toLowerCase().includes(words)), [log, who, system, words]);
  const rows = useMemo(() => base.filter(e => (day === null || e.day === day) && (hour === null || Math.floor(e.at / 60) === hour)).reverse(), [base, day, hour]);
  const visible = rows.slice(0, limit);
  const days = [...new Set(visible.map(e => e.day))];
  const at = Math.max(0, log.findIndex(e => e.n === openN));
  const entry = log[at];
  const isFiltered = Boolean(words) || who !== 'all' || system !== 'all' || day !== null;

  // Work every seal out again, oldest first, a few at a time.
  const isChecking = checked !== null && checked < log.length;
  useEffect(() => {
    if (!isChecking) return;
    const timer = setTimeout(() => {
      const upTo = Math.min(log.length, (checked ?? 0) + 3);
      let isGood = true;
      for (let i = checked ?? 0; i < upTo; i++) isGood = isGood && stamp(log[i - 1]?.seal ?? '000000000000', log[i]) === log[i].seal;
      setChecked(isGood ? upTo : null);
    }, 40);
    return () => clearTimeout(timer);
  }, [isChecking, checked, log]);
  const isOk = (e: Entry) => checked !== null && e.n - log[0].n < checked;

  const append = (did: string, target: string, sys: System, after: Data) => {
    const last = log[log.length - 1];
    const raw: Raw = {day: 6, at: Math.max(NOW, last.at) + 1, who: 'You', did, target, system: sys, before: {}, after, hidden: [], isBad: false, ip: PLACE.You[0], place: PLACE.You[1]};
    setLog([...log, {...raw, n: last.n + 1, seal: stamp(last.seal, raw)}]);
    if (checked === log.length) setChecked(log.length + 1);
  };
  const exportCsv = () => {
    const cell = (v: string | number) => \`"\${String(v).replaceAll('"', '""')}"\`;
    const lines = [['Record', 'Date', 'Time', 'Person', 'Action', 'Target', 'System', 'Address', 'Place', 'Seal'], ...rows.map(e => [e.n, \`\${DAYS[e.day]}, 2026\`, clock(e.at), e.who, e.did, e.target, e.system, e.ip, e.place, e.seal])];
    const url = URL.createObjectURL(new Blob([lines.map(l => l.map(cell).join(',')).join('\\n')], {type: 'text/csv'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kestrel-record.csv';
    a.click();
    URL.revokeObjectURL(url);
    append('exported', \`\${rows.length} records\`, 'Settings', {file: 'kestrel-record.csv', records: rows.length});
  };
  const clear = () => {
    setQuery('');
    setWho('all');
    setSystem('all');
    setDay(null);
    setHour(null);
    setLimit(PAGE);
  };
  const pickHour = (d: number, h: number | null) => {
    const isSame = day === d && hour === h;
    setDay(isSame ? null : d);
    setHour(isSame ? null : h);
    setLimit(PAGE);
  };
  const open = (n: number) => {
    setOpenN(n);
    if (!hasPanel) setIsOpen(true);
  };
  const lookAtNight = () => {
    clear();
    setDay(6);
    setHour(2);
    setOpenN(log.find(e => e.isBad)!.n);
  };

  const keys = [...new Set([...Object.keys(entry.before), ...Object.keys(entry.after)])];
  const isRevealed = shown.includes(entry.n);
  const isMasked = entry.hidden.length > 0 && !isRevealed;
  const people = [...new Set(log.map(e => e.who))];

  const detail = (
    <div {...stylex.props(s.detail)}>
      <div {...stylex.props(s.detailTop)}>
        <Avatar name={entry.who} size={40} />
        <p {...stylex.props(s.quiet)}>Record {entry.n}<br />{dayName(entry.day)} at {clock(entry.at)}</p>
        <span {...stylex.props(s.gap)} />
        {!hasPanel && <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsOpen(false)} />}
      </div>
      <h2 {...stylex.props(s.detailTitle)}>{entry.who} {entry.did} {entry.target}</h2>
      <section>
        <h3 {...stylex.props(s.h3)}>What changed</h3>
        <code {...stylex.props(s.diff)} style={{display: 'block'}}>
          <span {...stylex.props(s.line, s.lineSame)}><span />{'{'}</span>
          {keys.map(k => {
            const old = entry.before[k];
            const next = entry.after[k];
            const isHidden = isMasked && entry.hidden.includes(k);
            if (old === next) return <DiffLine key={k} kind="same" name={k} value={old} isHidden={isHidden} />;
            return <span key={k}>{old !== undefined && <DiffLine kind="old" name={k} value={old} isHidden={isHidden} />}{next !== undefined && <DiffLine kind="new" name={k} value={next} isHidden={isHidden} />}</span>;
          })}
          <span {...stylex.props(s.line, s.lineSame)}><span />{'}'}</span>
        </code>
        {isMasked && (
          <div {...stylex.props(s.reveal)}>
            <p {...stylex.props(s.quiet)} style={{fontSize: 13}}>Looking adds a record with your name.</p>
            <span style={{flexShrink: 0}}><Button label="Show amounts" variant="secondary" size="sm" icon={<Icon icon={EyeIcon} size="sm" />} onClick={() => { setShown([...shown, entry.n]); append('looked at amounts in', \`record \${entry.n}\`, entry.system, {record: entry.n, about: entry.target}); }} /></span>
          </div>
        )}
      </section>
      <section>
        <h3 {...stylex.props(s.h3)}>From</h3>
        <dl {...stylex.props(s.facts)} style={{marginBlockStart: 4}}>
          <div {...stylex.props(s.fact)}><dt {...stylex.props(s.factName)}>Place</dt><Fact value={entry.place} isBad={entry.isBad} /></div>
          <div {...stylex.props(s.fact)}><dt {...stylex.props(s.factName)}>Address</dt><Fact value={entry.ip} isBad={entry.isBad} /></div>
          <div {...stylex.props(s.fact)}><dt {...stylex.props(s.factName)}>System</dt><Fact value={entry.system} isBad={false} /></div>
        </dl>
      </section>
      <section>
        <h3 {...stylex.props(s.h3)}>Its place in the line</h3>
        <div {...stylex.props(s.seals)}>
          <SealRow entry={log[at + 1]} word="Next" isOn={false} isOk={log[at + 1] ? isOk(log[at + 1]) : false} />
          <SealRow entry={entry} word="This one" isOn isOk={isOk(entry)} />
          {at > 0 && <SealRow entry={log[at - 1]} word="Before" isOn={false} isOk={isOk(log[at - 1])} />}
        </div>
        <p {...stylex.props(s.quiet)} style={{fontSize: 13, marginBlockStart: 8}}>Each code is made from the record and the code before it. Change one and every code after it stops matching.</p>
      </section>
    </div>
  );

  const checkWord = checked === null ? 'Check every seal' : isChecking ? \`Checking \${checked} of \${log.length}\` : \`All \${log.length} seals match\`;

  return (
    <div {...stylex.props(s.root)} style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <Heading level={2} xstyle={s.brand}>Audit log</Heading>
              <span {...stylex.props(s.gap)} />
              <Button label={checkWord} variant="ghost" isIconOnly={isPhone && checked === null} icon={<Icon icon={ShieldCheckIcon} size="sm" color={checked === log.length ? 'success' : 'inherit'} />} isDisabled={isChecking} onClick={() => setChecked(0)} />
              <Button label="Export" variant="secondary" isIconOnly={isPhone} icon={<Icon icon={DownloadIcon} size="sm" />} isDisabled={rows.length === 0} onClick={exportCsv} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <div {...stylex.props(s.topWords)}>
                  <h1 {...stylex.props(s.title)}>Someone tried Sam’s password at 2 AM</h1>
                  <p {...stylex.props(s.sub)}>Three wrong tries from Bucharest. Sam’s account locked itself and nobody got in.</p>
                </div>
                <Button label="Look at it" variant="primary" onClick={lookAtNight} />
              </div>

              <div {...stylex.props(s.week)} role="group" aria-label="Records by day and hour">
                {DAYS.map((name, d) => [
                  <WeekDay key={name} name={isPhone ? WEEKDAYS[d] : d === 6 ? 'Today' : name} isOn={day === d} onPick={() => pickHour(d, null)} />,
                  ...Array.from({length: 24}, (_, h) => {
                    const mine = base.filter(e => e.day === d && Math.floor(e.at / 60) === h);
                    const isOn = day === d && hour === h;
                    return <Hour key={\`\${name}-\${h}\`} label={\`\${name}, \${clock(h * 60)}: \${mine.length} \${mine.length === 1 ? 'record' : 'records'}\`} count={mine.length} isBad={mine.some(e => e.isBad)} isOn={isOn} isDim={day !== null && (day !== d || (hour !== null && hour !== h))} onPick={() => pickHour(d, h)} />;
                  }),
                ])}
              </div>
              <div {...stylex.props(s.hourNames)} aria-hidden><span /><span>Midnight</span><span>6 AM</span><span>Noon</span><span>6 PM</span></div>

              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.search)}><TextInput label="Search records" isLabelHidden placeholder="Search" startIcon={SearchIcon} value={query} onChange={v => { setQuery(v); setLimit(PAGE); }} hasClear width="100%" /></div>
                <div {...stylex.props(s.pick)}><Selector label="Person" isLabelHidden width="100%" value={who} onChange={setWho} options={[{value: 'all', label: 'Anyone'}, ...people.map(p => ({value: p, label: p}))]} /></div>
                <div {...stylex.props(s.pick)}><Selector label="System" isLabelHidden width="100%" value={system} onChange={setSystem} options={[{value: 'all', label: 'All systems'}, ...SYSTEMS.map(x => ({value: x, label: x}))]} /></div>
                {isFiltered && <Button label="Clear" variant="ghost" onClick={clear} />}
                <span {...stylex.props(s.count)} aria-live="polite">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span>
              </div>

              {rows.length === 0 ? (
                <EmptyState title="No records match" description="Try another person, system or day." actions={<Button label="Show everything" variant="secondary" onClick={clear} />} />
              ) : (
                days.map(d => (
                  <section key={d}>
                    <h2 {...stylex.props(s.day)}>{dayName(d)}</h2>
                    <ol {...stylex.props(s.list)}>{visible.filter(e => e.day === d).map(e => <Row key={e.n} entry={e} isOn={hasPanel && e.n === entry.n} isOk={isOk(e)} onOpen={() => open(e.n)} />)}</ol>
                  </section>
                ))
              )}
              {rows.length > limit && <div {...stylex.props(s.more)}><Button label={\`Show \${Math.min(PAGE, rows.length - limit)} more\`} variant="ghost" onClick={() => setLimit(limit + PAGE)} /></div>}
            </div>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel hasDivider width={420} padding={0} label="Record">{detail}</LayoutPanel> : undefined}
      />
      {!hasPanel && <Drawer isOpen={isOpen} onOpenChange={setIsOpen} side="end" width={isPhone ? '100%' : 420} experimental={{isFullWidthOnMobile: true}} padding={0} label={\`Record \${entry.n}\`}>{detail}</Drawer>}
    </div>
  );
}

function Fact({value, isBad}: {value: string; isBad: boolean}) {
  return <dd {...stylex.props(s.factValue, isBad && s.bad)}>{value}</dd>;
}
`;export{e as default};