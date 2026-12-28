var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Identity & SSO: how people sign in to each app, and whether it would work right now.
 *
 * Test sign-in plays the real exchange as a person you choose. It walks person, Kestrel, app,
 * and stops where it breaks: no group rule lets them in, or the app expects replies at another
 * address. Each failure carries its own fix, and running the test again passes.
 *
 * Frame: LayoutHeader (mark, title) | connections, soonest to expire first (LayoutPanel start,
 * 340px) | one connection: test, certificate, group rules.
 *
 * Certificates change over without an outage: make the new one, both work side by side,
 * then switch.
 *
 * Responsive contract:
 * - >=900px: list and connection side by side.
 * - <900px: the list fills the screen; a connection opens over it with a back button.
 *
 * Container policy: rows in the list, one panel per job in the connection.
 * Fixture policy: fixed connections, dates counted from Fri, Jul 3 2026. No clocks, randomness,
 * or network assets.
 */

import {Fragment, useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CloudIcon,
  GitBranchIcon,
  HashIcon,
  LandmarkIcon,
  NotebookIcon,
  PenToolIcon,
  PlusIcon,
  ServerIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  VideoIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

/** Kestrel groups and how many people are in each. */
const GROUPS: Record<string, number> = {
  Engineering: 46,
  Sales: 24,
  Support: 22,
  Finance: 14,
  Design: 12,
  People: 9,
  Leadership: 6,
  Contractors: 7,
};
const GROUP_NAMES = Object.keys(GROUPS);

const TESTERS = [
  {name: 'Leo Fontaine', group: 'Sales'},
  {name: 'Priya Raman', group: 'Engineering'},
  {name: 'Dana Whitfield', group: 'Finance'},
  {name: 'Omar Haddad', group: 'Contractors'},
];

interface Rule {
  group: string;
  role: string;
}
interface Connection {
  id: string;
  name: string;
  glyph: LucideIcon;
  color: string;
  kind: 'SAML' | 'OIDC';
  /** Days until the certificate ends. */
  days: number;
  roles: string[];
  rules: Rule[];
  reply: string;
  /** What the app is really listening on, when that differs. */
  expects?: string;
}

const CONNECTIONS: Connection[] = [
  {
    id: 'salesforce',
    name: 'Salesforce',
    glyph: CloudIcon,
    color: '#0B79B8',
    kind: 'SAML',
    days: 23,
    roles: ['Admin', 'Edit', 'View only'],
    rules: [
      {group: 'Sales', role: 'Edit'},
      {group: 'Support', role: 'Edit'},
      {group: 'Leadership', role: 'View only'},
    ],
    reply: 'kestrel.my.salesforce.com/sso',
  },
  {
    id: 'zoom',
    name: 'Zoom',
    glyph: VideoIcon,
    color: '#2563C9',
    kind: 'SAML',
    days: 64,
    roles: ['Admin', 'Host', 'Guest'],
    rules: [
      {group: 'Sales', role: 'Host'},
      {group: 'Engineering', role: 'Host'},
      {group: 'Contractors', role: 'Guest'},
    ],
    reply: 'kestrel.zoom.us/saml/reply',
  },
  {
    id: 'aws',
    name: 'AWS',
    glyph: ServerIcon,
    color: '#B4580F',
    kind: 'SAML',
    days: 96,
    roles: ['Admin', 'Developer', 'Read logs'],
    rules: [{group: 'Engineering', role: 'Developer'}],
    reply: 'signin.aws.com/saml',
  },
  {
    id: 'notion',
    name: 'Notion',
    glyph: NotebookIcon,
    color: '#5B5147',
    kind: 'OIDC',
    days: 155,
    roles: ['Owner', 'Member', 'Guest'],
    rules: [
      {group: 'Engineering', role: 'Member'},
      {group: 'Sales', role: 'Member'},
      {group: 'Finance', role: 'Member'},
    ],
    reply: 'notion.so/kestrel/callback',
  },
  {
    id: 'figma',
    name: 'Figma',
    glyph: PenToolIcon,
    color: '#B23A6B',
    kind: 'SAML',
    days: 188,
    roles: ['Admin', 'Editor', 'Viewer'],
    rules: [
      {group: 'Design', role: 'Editor'},
      {group: 'Engineering', role: 'Viewer'},
    ],
    reply: 'figma.com/saml/kestrel',
  },
  {
    id: 'netsuite',
    name: 'NetSuite',
    glyph: LandmarkIcon,
    color: '#4C5B73',
    kind: 'SAML',
    days: 212,
    roles: ['Controller', 'Accountant', 'View only'],
    rules: [
      {group: 'Finance', role: 'Accountant'},
      {group: 'Leadership', role: 'View only'},
    ],
    reply: 'system.netsuite.com/saml/old',
    expects: 'kestrel.app.netsuite.com/saml',
  },
  {
    id: 'github',
    name: 'GitHub',
    glyph: GitBranchIcon,
    color: '#30363D',
    kind: 'SAML',
    days: 341,
    roles: ['Owner', 'Member', 'Read only'],
    rules: [{group: 'Engineering', role: 'Member'}],
    reply: 'github.com/orgs/kestrel/saml',
  },
  {
    id: 'slack',
    name: 'Slack',
    glyph: HashIcon,
    color: '#7A3B7C',
    kind: 'SAML',
    days: 402,
    roles: ['Admin', 'Member', 'Guest'],
    rules: [
      {group: 'Engineering', role: 'Member'},
      {group: 'Sales', role: 'Member'},
      {group: 'Finance', role: 'Member'},
      {group: 'Contractors', role: 'Guest'},
    ],
    reply: 'kestrel.slack.com/sso/saml',
  },
];

const NEW_DAYS = 730;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateIn(days: number): string {
  const date = new Date(Date.UTC(2026, 6, 3) + days * 86400000);
  const year = date.getUTCFullYear();
  return \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\${year === 2026 ? '' : \`, \${year}\`}\`;
}

type CertStage = 'old' | 'both' | 'new';

interface TestResult {
  /** The step that broke, 0 to 3, or 4 when all passed. */
  end: number;
  title: string;
  detail: string;
}

function testOf(connection: Connection, rules: Rule[], reply: string, tester: (typeof TESTERS)[number]): TestResult {
  const first = tester.name.split(' ')[0];
  const rule = rules.find(item => item.group === tester.group);
  if (rule == null) {
    return {end: 1, title: \`\${first} can’t get in\`, detail: \`\${first} is in \${tester.group}, and no rule lets \${tester.group} into \${connection.name}.\`};
  }
  if (connection.expects != null && connection.expects !== reply) {
    return {end: 3, title: \`\${connection.name} never got the answer\`, detail: \`We send it to \${reply}. \${connection.name} listens at \${connection.expects}.\`};
  }
  return {end: 4, title: \`\${first} gets in\`, detail: \`\${connection.name} opens with the \${rule.role} role.\`};
}

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
} as CSSProperties;

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 560px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const spin = stylex.keyframes({to: {strokeDashoffset: -18}});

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
  tile: {display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 36, borderRadius: 10, color: '#FFFFFF'},

  // ---- list ----
  list: {height: '100%', overflowY: 'auto', boxSizing: 'border-box', margin: 0, padding: 8, listStyle: 'none', backgroundColor: 'var(--color-background-surface)'},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 64,
    paddingInline: 12,
    paddingBlock: 8,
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
  rowName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  rowSub: {display: 'block'},
  left: {textAlign: 'end', fontSize: 14, lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  leftSub: {display: 'block', fontSize: 12, lineHeight: '16px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  soon: {color: 'var(--color-text-warning)'},
  broken: {color: 'var(--color-text-error)'},

  // ---- connection ----
  page: {
    maxWidth: 820,
    boxSizing: 'border-box',
    marginInline: 'auto',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlock: {default: '32px 56px', [NARROW]: '16px 40px'},
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  back: {marginInlineStart: -8, alignSelf: 'flex-start'},
  top: {display: 'flex', alignItems: 'center', gap: 14},
  tileBig: {width: 48, height: 48, borderRadius: 13},
  name: {fontSize: 26, lineHeight: '32px', letterSpacing: '-0.02em'},

  // ---- test ----
  testHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10},
  testTitle: {marginInlineEnd: 'auto'},
  who: {width: 196},
  flow: {display: 'grid', gridTemplateColumns: '76px minmax(20px, 1fr) 76px minmax(20px, 1fr) 76px', alignItems: 'start', marginBlock: '24px 20px', maxWidth: 620, marginInline: 'auto'},
  node: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', textAlign: 'center'},
  disc: {position: 'relative', display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: 18, backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)', transition: {default: 'box-shadow .25s', [CALM]: 'none'}},
  discBrand: {backgroundColor: 'var(--it-brand)', color: 'var(--it-on)'},
  discOk: {boxShadow: '0 0 0 3px var(--color-background-surface), 0 0 0 5px var(--color-success)'},
  discBad: {boxShadow: '0 0 0 3px var(--color-background-surface), 0 0 0 5px var(--color-error)'},
  wires: {display: 'flex', flexDirection: 'column', gap: 12, paddingBlockStart: 13},
  wire: {position: 'relative', height: 10},
  wireSvg: {display: 'block', width: '100%', height: 10, overflow: 'visible'},
  wireLine: {stroke: 'var(--color-border-emphasized)', strokeWidth: 2, strokeDasharray: '2 7', strokeLinecap: 'round'},
  wireOn: {stroke: 'var(--it-brand)', strokeDasharray: '9 9', animationName: {default: spin, [CALM]: 'none'}, animationDuration: '.5s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  wireOk: {stroke: 'var(--color-success)', strokeDasharray: 'none'},
  wireBad: {stroke: 'var(--color-error)', strokeDasharray: '2 7'},
  tip: {position: 'absolute', insetBlockStart: 1, width: 8, height: 8, boxSizing: 'border-box', borderBlockStartWidth: 2, borderInlineEndWidth: 2, borderBlockEndWidth: 0, borderInlineStartWidth: 0, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  tipEnd: {insetInlineEnd: 2, transform: 'rotate(45deg)'},
  tipStart: {insetInlineStart: 2, transform: 'rotate(-135deg)'},
  tipOn: {borderColor: 'var(--it-brand)'},
  tipOk: {borderColor: 'var(--color-success)'},
  tipBad: {borderColor: 'var(--color-error)'},
  wireMark: {position: 'absolute', insetInlineStart: '50%', insetBlockStart: '50%', display: 'grid', placeItems: 'center', width: 20, height: 20, marginInlineStart: -10, marginBlockStart: -10, borderRadius: 10},
  ok: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  bad: {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-text-error)'},
  back2: {backgroundColor: 'var(--color-background-surface)', borderRadius: 10},

  result: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 44, padding: 14, borderRadius: 12, backgroundColor: 'var(--color-background-muted)', fontSize: 14, lineHeight: '20px'},
  resultText: {flex: '1 1 260px', minWidth: 0, overflowWrap: 'anywhere'},
  strong: {fontWeight: 600},
  resultOk: {color: 'var(--color-text-success)'},

  // ---- certificate ----
  cert: {display: 'grid', gridTemplateColumns: {default: 'auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 28, rowGap: 16, alignItems: 'center'},
  dial: {position: 'relative', width: 112, height: 112},
  dialSvg: {display: 'block', width: '100%', height: '100%', transform: 'rotate(-90deg)'},
  dialArc: {transition: {default: 'stroke-dashoffset .6s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  dialText: {position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  dialBig: {fontSize: 30, lineHeight: '34px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-heading)'},
  certText: {display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start', minWidth: 0},
  lanes: {display: 'flex', flexDirection: 'column', gap: 6, alignSelf: 'stretch', marginBlock: '6px 8px'},
  lane: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 10, alignItems: 'center', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  laneTrack: {height: 10, borderRadius: 5, backgroundColor: 'var(--color-background-muted)'},
  laneFill: {display: 'block', height: '100%', minWidth: 10, borderRadius: 5, transition: {default: 'width .4s ease', [CALM]: 'none'}},

  // ---- rules ----
  rules: {margin: 0, marginBlockStart: 8, padding: 0, listStyle: 'none'},
  rule: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 20px 180px 36px', [PHONE]: 'minmax(0, 1fr) 16px 128px 32px'},
    columnGap: 12,
    alignItems: 'center',
    minHeight: 56,
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  ruleNew: {backgroundColor: 'var(--it-soft)', borderRadius: 10, marginInline: -10, paddingInline: 10},
  arrow: {color: 'var(--color-text-secondary)'},
  rulesEnd: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBlockStart: 12},
  add: {width: 200},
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

function AppTile({connection, isBig}: {connection: Connection; isBig?: boolean}) {
  const Glyph = connection.glyph;
  return (
    <span {...stylex.props(s.tile, isBig && s.tileBig)} style={{backgroundColor: connection.color}}>
      <Glyph size={isBig ? 24 : 18} strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}

type WireState = 'idle' | 'live' | 'ok' | 'bad';

function Wire({state, isReply}: {state: WireState; isReply?: boolean}) {
  return (
    <div {...stylex.props(s.wire)}>
      <svg aria-hidden="true" {...stylex.props(s.wireSvg)}>
        <line
          x1={isReply ? '96%' : '4%'}
          x2={isReply ? '4%' : '96%'}
          y1="5"
          y2="5"
          {...stylex.props(s.wireLine, state === 'live' && s.wireOn, state === 'ok' && s.wireOk, state === 'bad' && s.wireBad)}
        />
      </svg>
      <span
        aria-hidden="true"
        {...stylex.props(
          s.tip,
          isReply ? s.tipStart : s.tipEnd,
          state === 'live' && s.tipOn,
          state === 'ok' && s.tipOk,
          state === 'bad' && s.tipBad,
        )}
      />
      {(state === 'ok' || state === 'bad') && (
        <span {...stylex.props(s.wireMark, s.back2)}>
          <span {...stylex.props(s.wireMark, state === 'ok' ? s.ok : s.bad)}>
            {state === 'ok' ? <CheckIcon size={12} strokeWidth={3} aria-hidden="true" /> : <XIcon size={12} strokeWidth={3} aria-hidden="true" />}
          </span>
        </span>
      )}
    </div>
  );
}

/** Days left on a circle. A full circle is a year. */
function Dial({days, isSoon}: {days: number; isSoon: boolean}) {
  const length = 2 * Math.PI * 50;
  return (
    <div {...stylex.props(s.dial)}>
      <svg viewBox="0 0 112 112" fill="none" strokeWidth="8" aria-hidden="true" {...stylex.props(s.dialSvg)}>
        <circle cx="56" cy="56" r="50" stroke="var(--color-background-muted)" />
        <circle
          cx="56"
          cy="56"
          r="50"
          stroke={isSoon ? 'var(--color-warning)' : 'var(--it-brand)'}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(1, days / 365))}
          {...stylex.props(s.dialArc)}
        />
      </svg>
      <div {...stylex.props(s.dialText)}>
        <span {...stylex.props(s.dialBig)}>{days}</span>
        days left
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function ItIdentitySso() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [openId, setOpenId] = useState('salesforce');
  const [isReading, setIsReading] = useState(false);
  const [certs, setCerts] = useState<Record<string, CertStage>>({});
  const [rules, setRules] = useState<Record<string, Rule[]>>({});
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<string | null>(null);
  const [who, setWho] = useState(TESTERS[0].name);
  /** null before a test, 0 to 3 while it runs, 4 when it is over. */
  const [step, setStep] = useState<number | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => stop, []);

  const daysOf = (connection: Connection) => (certs[connection.id] === 'new' ? NEW_DAYS : connection.days);
  const list = [...CONNECTIONS].sort((a, b) => daysOf(a) - daysOf(b));
  const open = CONNECTIONS.find(connection => connection.id === openId) ?? CONNECTIONS[0];
  const openRules = rules[open.id] ?? open.rules;
  const reply = replies[open.id] ?? open.reply;
  const tester = TESTERS.find(item => item.name === who) ?? TESTERS[0];
  const stage = certs[open.id] ?? 'old';
  const days = daysOf(open);
  const isSoon = days < 60;
  const people = openRules.reduce((total, rule) => total + GROUPS[rule.group], 0);
  const unused = GROUP_NAMES.filter(group => !openRules.some(rule => rule.group === group));
  const word = open.kind === 'SAML' ? 'certificate' : 'key';

  const reset = () => {
    stop();
    setStep(null);
    setResult(null);
  };
  const runTest = (nextRules = openRules, nextReply = reply) => {
    stop();
    setResult(null);
    setStep(0);
    const outcome = testOf(open, nextRules, nextReply, tester);
    for (let i = 1; i <= Math.min(outcome.end, 3); i++) timers.current.push(setTimeout(() => setStep(i), i * 550));
    timers.current.push(
      setTimeout(
        () => {
          setStep(4);
          setResult(outcome);
        },
        (Math.min(outcome.end, 3) + 1) * 550,
      ),
    );
  };

  const wire = (at: number): WireState => {
    if (step == null) return 'idle';
    if (result != null) return at < result.end ? 'ok' : at === result.end ? 'bad' : 'idle';
    return at < step ? 'ok' : at === step ? 'live' : 'idle';
  };

  const changeRules = (next: Rule[]) => {
    setRules(current => ({...current, [open.id]: next}));
    reset();
  };
  const addRule = (group: string) => {
    const next = [...openRules, {group, role: open.roles[open.roles.length - 1]}];
    changeRules(next);
    setFresh(group);
    return next;
  };

  const connections = (
    <ul {...stylex.props(s.list)}>
      {list.map(connection => {
        const isOn = !isNarrow && connection.id === open.id;
        const left = daysOf(connection);
        const isBroken = connection.expects != null && (replies[connection.id] ?? connection.reply) !== connection.expects;
        return (
          <li key={connection.id}>
            <button
              type="button"
              aria-current={isOn ? 'true' : undefined}
              onClick={() => {
                reset();
                setFresh(null);
                setOpenId(connection.id);
                setIsReading(true);
              }}
              {...stylex.props(s.row, isOn && s.rowOn)}>
              <AppTile connection={connection} />
              <span>
                <span {...stylex.props(s.rowName)}>{connection.name}</span>
                <span {...stylex.props(s.rowSub, s.quiet, isBroken && s.broken)}>{isBroken ? 'Sign-in is failing' : connection.kind}</span>
              </span>
              <span {...stylex.props(s.left, left < 60 && s.soon)}>
                {left}
                <span {...stylex.props(s.leftSub)}>days left</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const detail = (
    <div {...stylex.props(s.page)}>
      {isNarrow && (
        <Button
          label="All apps"
          variant="ghost"
          xstyle={s.back}
          icon={<Icon icon={ArrowLeftIcon} size="sm" />}
          onClick={() => {
            reset();
            setIsReading(false);
          }}
        />
      )}
      <div {...stylex.props(s.top)}>
        <AppTile connection={open} isBig />
        <div>
          <Heading level={2} xstyle={s.name}>
            {open.name}
          </Heading>
          <span {...stylex.props(s.quiet, s.num)}>
            {people} people sign in with Kestrel
          </span>
        </div>
      </div>

      <section {...stylex.props(s.panel)}>
        <div {...stylex.props(s.testHead)}>
          <Heading level={3} xstyle={[s.h2, s.testTitle]}>
            Would it work right now?
          </Heading>
          <div {...stylex.props(s.who)}>
            <Selector
              label="Sign in as"
              isLabelHidden
              width="100%"
              options={TESTERS.map(item => ({value: item.name, label: item.name}))}
              value={who}
              onChange={value => {
                reset();
                setWho(value);
              }}
            />
          </div>
          <Button label={result == null ? 'Test sign-in' : 'Test again'} variant="primary" isLoading={step != null && result == null} onClick={() => runTest()} />
        </div>

        <div {...stylex.props(s.flow)}>
          <div {...stylex.props(s.node)}>
            <span {...stylex.props(s.disc, result?.end === 4 && s.discOk)}>
              <UserRoundIcon size={24} strokeWidth={1.8} aria-hidden="true" />
            </span>
            {tester.name.split(' ')[0]}
          </div>
          <div {...stylex.props(s.wires)}>
            <Wire state={wire(0)} />
            <Wire state={wire(1)} isReply />
          </div>
          <div {...stylex.props(s.node)}>
            <span {...stylex.props(s.disc, s.discBrand, result?.end === 1 && s.discBad)}>
              <svg viewBox="0 0 28 28" width="34" height="34" aria-hidden="true">
                <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="currentColor" />
              </svg>
            </span>
            Kestrel
          </div>
          <div {...stylex.props(s.wires)}>
            <Wire state={wire(2)} />
            <Wire state={wire(3)} isReply />
          </div>
          <div {...stylex.props(s.node)}>
            <span {...stylex.props(s.disc, result?.end === 3 && s.discBad, result?.end === 4 && s.discOk)} style={{backgroundColor: open.color, color: '#FFFFFF'}}>
              <open.glyph size={26} strokeWidth={1.8} aria-hidden="true" />
            </span>
            {open.name}
          </div>
        </div>

        <div role="status" {...stylex.props(s.result)}>
          {result == null ? (
            <span {...stylex.props(s.quiet)}>
              {step == null
                ? \`We sign in as \${tester.name.split(' ')[0]} from start to finish. They won’t notice.\`
                : ['Asking for a passkey', 'Checking their groups', \`Sending the signed answer to \${open.name}\`, \`Waiting for \${open.name}\`][Math.min(step, 3)]}
            </span>
          ) : (
            <>
              <span {...stylex.props(s.resultText)}>
                <span {...stylex.props(s.strong, result.end === 4 ? s.resultOk : s.broken)}>{result.title}.</span> {result.detail}
              </span>
              {result.end === 1 && (
                <Button
                  label={\`Let \${tester.group} in\`}
                  size="sm"
                  onClick={() => runTest(addRule(tester.group))}
                />
              )}
              {result.end === 3 && open.expects != null && (
                <Button
                  label="Use their address"
                  size="sm"
                  onClick={() => {
                    const next = open.expects ?? reply;
                    setReplies(current => ({...current, [open.id]: next}));
                    runTest(openRules, next);
                  }}
                />
              )}
            </>
          )}
        </div>
      </section>

      <section {...stylex.props(s.panel, s.cert)}>
        <Dial days={days} isSoon={isSoon} />
        <div {...stylex.props(s.certText)}>
          <Heading level={3} xstyle={s.h2}>
            {stage === 'both' ? \`Two \${word}s work right now\` : \`The \${word} ends \${dateIn(days)}\`}
          </Heading>
          {stage === 'both' ? (
            <>
              <div {...stylex.props(s.lanes)}>
                <div {...stylex.props(s.lane)}>
                  Old
                  <span {...stylex.props(s.laneTrack)}>
                    <span {...stylex.props(s.laneFill)} style={{width: \`\${(open.days / NEW_DAYS) * 100}%\`, backgroundColor: isSoon ? 'var(--color-warning)' : 'var(--color-text-secondary)'}} />
                  </span>
                </div>
                <div {...stylex.props(s.lane)}>
                  New
                  <span {...stylex.props(s.laneTrack)}>
                    <span {...stylex.props(s.laneFill)} style={{width: '100%', backgroundColor: 'var(--it-brand)'}} />
                  </span>
                </div>
              </div>
              <span {...stylex.props(s.quiet)}>
                Add the new one in {open.name}, then switch. The new one lasts until {dateIn(NEW_DAYS)}.
              </span>
              <Button
                label={\`Switch to the new \${word}\`}
                variant="primary"
                onClick={() => {
                  setCerts(current => ({...current, [open.id]: 'new'}));
                  reset();
                }}
              />
            </>
          ) : (
            <>
              <span {...stylex.props(s.quiet)}>
                {stage === 'new' ? 'The old one is retired. No one was signed out.' : \`After that, no one can sign in to \${open.name}.\`}
              </span>
              {stage === 'old' && (
                <Button
                  label={\`Make a new \${word}\`}
                  variant={isSoon ? 'primary' : 'secondary'}
                  onClick={() => setCerts(current => ({...current, [open.id]: 'both'}))}
                />
              )}
            </>
          )}
        </div>
      </section>

      <section {...stylex.props(s.panel)}>
        <Heading level={3} xstyle={s.h2}>
          Who gets in, and as what
        </Heading>
        <ul {...stylex.props(s.rules)}>
          {openRules.map(rule => (
            <li key={rule.group} {...stylex.props(s.rule, rule.group === fresh && s.ruleNew)}>
              <span>
                <span {...stylex.props(s.strong)}>{rule.group}</span>
                <br />
                <span {...stylex.props(s.quiet, s.num)}>{GROUPS[rule.group]} people</span>
              </span>
              <ArrowRightIcon size={16} aria-label="become" {...stylex.props(s.arrow)} />
              <Selector
                label={\`Role for \${rule.group}\`}
                isLabelHidden
                width="100%"
                options={open.roles}
                value={rule.role}
                onChange={role => changeRules(openRules.map(item => (item.group === rule.group ? {...item, role} : item)))}
              />
              <IconButton
                label={\`Remove \${rule.group}\`}
                tooltip="Remove"
                size="sm"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => changeRules(openRules.filter(item => item.group !== rule.group))}
              />
            </li>
          ))}
        </ul>
        {openRules.length === 0 && (
          <span {...stylex.props(s.testHead, s.soon, s.quiet)}>
            <TriangleAlertIcon size={16} aria-hidden="true" />
            No one can sign in until you add a group.
          </span>
        )}
        {unused.length > 0 && (
          <div {...stylex.props(s.rulesEnd)}>
            <div {...stylex.props(s.add)}>
              <Selector
                key={openRules.length}
                label="Add a group"
                isLabelHidden
                width="100%"
                placeholder="Add a group"
                startIcon={PlusIcon}
                options={unused}
                onChange={group => addRule(group)}
              />
            </div>
          </div>
        )}
      </section>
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
                Sign-in
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Avatar name="Tom Okonkwo" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={340} padding={0} isScrollable={false} label="Apps">
              {connections}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main">
            <Fragment key={isNarrow && !isReading ? 'list' : open.id}>{isNarrow && !isReading ? connections : detail}</Fragment>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};