var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Browser Permissions Manager: what an agent may do on each website, and a way
 * to check any address before the agent gets there.
 *
 * Frame: LayoutHeader (mark, browsing switch) | LayoutContent: heading, then a
 * grid of sites by read, click, fill, and submit | LayoutPanel end 384: check
 * an address, and the times it had to ask.
 *
 * Every square is a control: press it to go from allow to ask to block. The
 * checker runs the same matching the agent uses. The most exact rule wins, its
 * row lights up, and rules that also matched are listed under it. Answering
 * "Always" on something it asked writes the rule.
 *
 * Responsive contract:
 * - >=1160px: grid and checker side by side.
 * - <1160px: the checker moves above the grid.
 * - <=640px: each site's name sits above its four squares.
 *
 * Container policy: one grid of rows. No cards.
 *
 * Fixture policy: fixed sites and requests. No clocks or randomness.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {PlusIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Deed = 'read' | 'click' | 'fill' | 'submit';
type Say = 'allow' | 'ask' | 'block';
type Tint = 'blue' | 'teal' | 'purple' | 'orange' | 'pink' | 'green' | 'cyan' | 'red' | 'yellow';

const DEEDS: Array<{id: Deed; name: string; means: string}> = [
  {id: 'read', name: 'Read', means: 'Open the page and read it'},
  {id: 'click', name: 'Click', means: 'Follow links and press buttons'},
  {id: 'fill', name: 'Fill', means: 'Type into boxes'},
  {id: 'submit', name: 'Submit', means: 'Send a form or pay'},
];
const SAYS: Record<Say, {name: string; next: Say}> = {
  allow: {name: 'Allow', next: 'ask'},
  ask: {name: 'Ask', next: 'block'},
  block: {name: 'Block', next: 'allow'},
};
type Rules = Record<Deed, Say>;

const PRESETS: Array<{id: string; name: string; rules: Rules}> = [
  {
    id: 'look',
    name: 'Look, but touch nothing',
    rules: {read: 'allow', click: 'block', fill: 'block', submit: 'block'},
  },
  {
    id: 'ask',
    name: 'Ask before changing anything',
    rules: {read: 'allow', click: 'allow', fill: 'ask', submit: 'ask'},
  },
  {
    id: 'all',
    name: 'Do anything',
    rules: {read: 'allow', click: 'allow', fill: 'allow', submit: 'allow'},
  },
  {
    id: 'never',
    name: 'Never go there',
    rules: {read: 'block', click: 'block', fill: 'block', submit: 'block'},
  },
];

interface Site {
  id: string;
  /** A host, with an optional *. in front and an optional path after. */
  pattern: string;
  letter: string;
  tint: Tint;
  visits: number;
  rules: Rules;
}

const SITES: Site[] = [
  {
    id: 'work',
    pattern: '*.harborline.dev',
    letter: 'H',
    tint: 'teal',
    visits: 212,
    rules: {read: 'allow', click: 'allow', fill: 'allow', submit: 'ask'},
  },
  {
    id: 'admin',
    pattern: 'admin.harborline.dev',
    letter: 'H',
    tint: 'red',
    visits: 9,
    rules: {read: 'allow', click: 'ask', fill: 'block', submit: 'block'},
  },
  {
    id: 'github',
    pattern: 'github.com/harborline',
    letter: 'G',
    tint: 'purple',
    visits: 148,
    rules: {read: 'allow', click: 'allow', fill: 'allow', submit: 'allow'},
  },
  {
    id: 'githubany',
    pattern: 'github.com',
    letter: 'G',
    tint: 'purple',
    visits: 61,
    rules: {read: 'allow', click: 'allow', fill: 'block', submit: 'block'},
  },
  {
    id: 'stripe',
    pattern: 'dashboard.stripe.com',
    letter: 'S',
    tint: 'blue',
    visits: 17,
    rules: {read: 'allow', click: 'ask', fill: 'ask', submit: 'block'},
  },
  {
    id: 'docs',
    pattern: 'docs.google.com',
    letter: 'D',
    tint: 'cyan',
    visits: 44,
    rules: {read: 'allow', click: 'allow', fill: 'ask', submit: 'ask'},
  },
  {
    id: 'air',
    pattern: '*.united.com',
    letter: 'U',
    tint: 'orange',
    visits: 6,
    rules: {read: 'allow', click: 'allow', fill: 'allow', submit: 'ask'},
  },
  {
    id: 'mail',
    pattern: 'mail.google.com',
    letter: 'M',
    tint: 'pink',
    visits: 3,
    rules: {read: 'ask', click: 'ask', fill: 'block', submit: 'block'},
  },
  {
    id: 'bank',
    pattern: '*.chase.com',
    letter: 'C',
    tint: 'yellow',
    visits: 0,
    rules: {read: 'block', click: 'block', fill: 'block', submit: 'block'},
  },
];

const ELSEWHERE: Rules = {read: 'allow', click: 'ask', fill: 'ask', submit: 'block'};

interface Asked {
  id: string;
  when: string;
  deed: Deed;
  host: string;
  why: string;
  answer: string;
}
const ASKED: Asked[] = [
  {
    id: 'a1',
    when: '9:31 AM',
    deed: 'fill',
    host: 'docs.google.com',
    why: 'Add three rows to the launch checklist',
    answer: 'You said yes',
  },
  {
    id: 'a2',
    when: '9:04 AM',
    deed: 'click',
    host: 'status.vercel.com',
    why: 'Open the incident from last night',
    answer: 'You said yes',
  },
  {
    id: 'a3',
    when: 'yesterday',
    deed: 'submit',
    host: 'shop.harborline.dev',
    why: 'Place a test order with card 4242',
    answer: 'You said no',
  },
];

const TRIES = [
  {name: 'Our pull requests', url: 'https://github.com/harborline/shop/pulls'},
  {name: 'Someone else’s repo', url: 'https://github.com/vercel/next.js'},
  {name: 'The admin page', url: 'https://admin.harborline.dev/refunds'},
  {name: 'A news site', url: 'https://apnews.com'},
];

// ============= MATCHING =============

interface Address {
  host: string;
  path: string;
}

function parse(text: string): Address | null {
  const bare = text
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\\/\\//, '')
    .replace(/[?#].*$/, '');
  const slash = bare.indexOf('/');
  const host = (slash === -1 ? bare : bare.slice(0, slash)).replace(/:\\d+$/, '');
  const path = slash === -1 ? '' : bare.slice(slash).replace(/\\/+$/, '');
  return /^(\\*\\.)?([a-z0-9-]+\\.)+[a-z]{2,}$/.test(host) ? {host, path} : null;
}

/** How exactly a pattern fits an address. Null when it does not fit at all. */
function fit(pattern: string, address: Address): number | null {
  const rule = parse(pattern);
  if (!rule) return null;
  const isWide = rule.host.startsWith('*.');
  const base = isWide ? rule.host.slice(2) : rule.host;
  const isHost = isWide
    ? address.host === base || address.host.endsWith(\`.\${base}\`)
    : address.host === base;
  if (!isHost) return null;
  if (rule.path !== '' && address.path !== rule.path && !address.path.startsWith(\`\${rule.path}/\`)) {
    return null;
  }
  return (isWide ? 0 : 1000) + base.length + rule.path.length * 10;
}

/** A page the agent cannot read is a page it cannot use. */
const effective = (rules: Rules, deed: Deed): Say =>
  rules.read === 'block' ? 'block' : rules[deed];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#0C5F80, #84CDEB)',
  '--color-text-accent': 'light-dark(#0C5F80, #84CDEB)',
  '--color-icon-accent': 'light-dark(#0C5F80, #84CDEB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06283A)',
  '--color-accent-muted': 'light-dark(rgba(12, 95, 128, 0.08), rgba(132, 205, 235, 0.13))',
  '--color-background-body': 'light-dark(#F4F6F7, #0E1214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151A1D)',
  '--color-background-card': 'light-dark(#FFFFFF, #151A1D)',
  '--color-text-secondary': 'light-dark(#58636A, #A3AFB6)',
  '--color-border': 'light-dark(#E2E7EA, #293136)',
  '--color-border-emphasized': 'light-dark(#C6CFD4, #455056)',
  '--pt-allow': 'light-dark(#1B7350, #7AD9AE)',
  '--pt-allow-soft': 'light-dark(#DFF3EA, #17372B)',
  '--pt-ask': 'light-dark(#8A5A00, #F4C66B)',
  '--pt-ask-soft': 'light-dark(#FCF0D6, #3A2D12)',
  '--pt-block': 'light-dark(#A93226, #FF9D91)',
  '--pt-block-soft': 'light-dark(#FBE7E4, #3C1F1C)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  main: {
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    minHeight: '100%',
    paddingBlockStart: {default: 24, [PHONE]: 18},
    paddingBlockEnd: 48,
  },
  pad: {paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 4,
    maxWidth: 620,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  h2: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 650},

  // ---- grid ----
  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBlockStart: 18,
    paddingBlockEnd: 12,
  },
  find: {
    width: {default: 240, [PHONE]: 'auto'},
    flexGrow: {default: 0, [PHONE]: 1},
    flexBasis: {default: 'auto', [PHONE]: 150},
    minWidth: 0,
  },
  key: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 16,
    marginInlineStart: 'auto',
    marginInlineEnd: 8,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  cols: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(180px, 1fr) repeat(4, 86px) 28px',
      [PHONE]: 'repeat(4, minmax(0, 1fr))',
    },
    alignItems: 'center',
    columnGap: 6,
  },
  head: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    minHeight: 36,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  headName: {textAlign: 'center'},
  notPhone: {display: {default: 'block', [PHONE]: 'none'}},
  list: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    minHeight: 54,
    paddingBlock: {default: 0, [PHONE]: 10},
    rowGap: 8,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  rowWon: {backgroundColor: 'var(--color-accent-muted)'},
  rowOther: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    marginBlockStart: 18,
  },
  off: {opacity: 0.55},
  site: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
    gridColumn: {default: 'auto', [PHONE]: '1 / 4'},
  },
  tile: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 30,
    height: 30,
    flexShrink: 0,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 650,
  },
  tint: (bg: string, fg: string) => ({backgroundColor: bg, color: fg}),
  tileOther: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    boxSizing: 'border-box',
    color: 'var(--color-text-secondary)',
  },
  siteText: {minWidth: 0},
  siteName: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 14,
    lineHeight: '19px',
    fontWeight: 600,
  },
  star: {color: 'var(--color-text-secondary)', fontWeight: 400},
  siteNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  won: {color: 'var(--color-text-accent)', fontWeight: 600},
  menu: {
    gridColumn: {default: 'auto', [PHONE]: '4'},
    gridRow: {default: 'auto', [PHONE]: 1},
    justifySelf: 'end',
  },
  square: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    height: 34,
    padding: 0,
    borderWidth: 0,
    borderRadius: 9,
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    boxShadow: {
      default: 'none',
      ':hover': {default: 'none', [HOVER]: 'inset 0 0 0 1.5px currentColor'},
    },
    transitionProperty: 'background-color, color',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  allow: {backgroundColor: 'var(--pt-allow-soft)', color: 'var(--pt-allow)'},
  ask: {backgroundColor: 'var(--pt-ask-soft)', color: 'var(--pt-ask)'},
  block: {backgroundColor: 'var(--pt-block-soft)', color: 'var(--pt-block)'},
  implied: {
    cursor: 'default',
    backgroundColor: 'transparent',
    boxShadow: 'none',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  glyph: {width: 14, height: 14, flexShrink: 0},

  // ---- checker ----
  check: {display: 'flex', flexDirection: 'column', gap: 26, padding: 'var(--spacing-5)'},
  checkFlat: {
    padding: 0,
    marginBlockStart: 20,
  },
  address: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 42,
    marginBlockStart: 10,
    paddingInline: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':focus-within': 'var(--color-accent)',
    },
    borderRadius: 21,
    backgroundColor: 'var(--color-background-surface)',
  },
  addressInput: {
    flexGrow: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textOverflow: 'ellipsis',
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  lock: {width: 14, height: 14, flexShrink: 0, color: 'var(--color-text-secondary)'},
  tries: {display: 'flex', flexWrap: 'wrap', gap: 2, marginBlockStart: 6, marginInline: -8},
  tryIt: {
    minHeight: 28,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  tryOn: {
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-primary)',
    fontWeight: 600,
  },
  results: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 14,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 6,
  },
  result: {
    display: 'grid',
    justifyItems: 'center',
    gap: 5,
    paddingBlock: 12,
    borderRadius: 12,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 650,
  },
  resultGlyph: {width: 22, height: 22},
  resultName: {fontWeight: 400, color: 'var(--color-text-primary)'},
  why: {
    margin: 0,
    marginBlockStart: 12,
    fontSize: 14,
    lineHeight: '21px',
    overflowWrap: 'anywhere',
  },
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  passed: {
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 6,
    padding: 0,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  checkEnd: {marginBlockStart: 12},

  // ---- asked ----
  below: {marginBlockStart: 32},
  asked: {listStyle: 'none', margin: 0, marginBlockStart: 4, padding: 0},
  askedItem: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    paddingBlock: 11,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  askedWhat: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 550,
    textWrap: 'pretty',
  },
  askedMeta: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },

  // ---- dialog ----
  // The dialog already pads its edges; the header would pad them twice.
  dialogHead: {marginInline: 'calc(-1 * var(--spacing-4))', marginBlockStart: -8},
  form: {display: 'flex', flexDirection: 'column', gap: 16, marginBlockStart: 4},
  preview: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6},
  previewCell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    borderRadius: 9,
    fontSize: 13,
    fontWeight: 600,
  },
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M7 21.500V13a7 7 0 0 1 14 0v8.500"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.300"
        strokeLinecap="round"
      />
      <path d="M11 21.500V13a3 3 0 0 1 6 0v8.500Z" fill="var(--color-on-accent)" opacity="0.6" />
    </svg>
  );
}

/** Check, raised hand, or bar: readable without its colour. */
function SayGlyph({say, isBig = false}: {say: Say; isBig?: boolean}) {
  const line = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(isBig ? s.resultGlyph : s.glyph)}>
      {say === 'allow' && <path d="m3 8.500 3.300 3.300L13 5" {...line} />}
      {say === 'ask' && (
        <>
          <path
            d="M5.300 5.700A2.800 2.800 0 0 1 8 3.300c1.600 0 2.800 1 2.800 2.500 0 1.900-2.800 2-2.800 3.900"
            {...line}
          />
          <circle cx="8" cy="12.900" r="1.250" fill="currentColor" />
        </>
      )}
      {say === 'block' && (
        <>
          <circle cx="8" cy="8" r="5.500" {...line} />
          <path d="m4.200 4.200 7.600 7.600" {...line} />
        </>
      )}
    </svg>
  );
}

function toneOf(say: Say) {
  if (say === 'allow') return s.allow;
  if (say === 'ask') return s.ask;
  return s.block;
}

interface SquareProps {
  say: Say;
  isImplied: boolean;
  label: string;
  onPress: () => void;
}

function Square({say, isImplied, label, onPress}: SquareProps) {
  const tone = toneOf(say);
  if (isImplied) {
    return (
      <span
        aria-label={\`\${label}: blocked, because reading is blocked\`}
        role="img"
        {...stylex.props(s.square, s.implied)}>
        Block
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={\`\${label}: \${SAYS[say].name}. Press to change to \${SAYS[SAYS[say].next].name}\`}
      {...stylex.props(s.square, tone)}
      onClick={onPress}>
      <SayGlyph say={say} />
      {SAYS[say].name}
    </button>
  );
}

function PatternName({pattern}: {pattern: string}) {
  const isWide = pattern.startsWith('*.');
  return (
    <span {...stylex.props(s.siteName)} title={pattern}>
      {isWide && <span {...stylex.props(s.star)}>*.</span>}
      {isWide ? pattern.slice(2) : pattern}
    </span>
  );
}

function timesNote(site: Site): string {
  if (site.pattern.startsWith('*.') && site.visits > 0)
    return \`And everything under it, \${site.visits} visits\`;
  if (site.visits === 0) return 'Never visited';
  return \`\${site.visits} \${site.visits === 1 ? 'visit' : 'visits'} this week\`;
}

function sentenceFor(rules: Rules): string {
  const of = (say: Say) =>
    DEEDS.filter(deed => effective(rules, deed.id) === say).map(deed => deed.name.toLowerCase());
  const can = of('allow');
  const asks = of('ask');
  const join = (words: string[], last: string) =>
    words.length > 1
      ? \`\${words.slice(0, -1).join(', ')} \${last} \${words[words.length - 1]}\`
      : words[0];
  if (can.length === 4) return 'it can do anything';
  if (can.length === 0 && asks.length === 0) return 'it does nothing at all';
  if (can.length === 0) return \`it asks before it can \${join(asks, 'or')}\`;
  if (asks.length === 0) return \`it can only \${join(can, 'and')}\`;
  return \`it can \${join(can, 'and')}, and asks before it can \${join(asks, 'or')}\`;
}

// ============= PAGE =============

export default function BrowserPermissionsManagerTemplate() {
  const isWide = useMediaQuery('(min-width: 1160px)');
  const toast = useToast();
  const [sites, setSites] = useState(SITES);
  const [elsewhere, setElsewhere] = useState(ELSEWHERE);
  const [isBrowsing, setIsBrowsing] = useState(true);
  const [query, setQuery] = useState('');
  const [url, setUrl] = useState(TRIES[2].url);
  const [asked, setAsked] = useState(ASKED);
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [preset, setPreset] = useState('ask');
  const [error, setError] = useState('');

  const address = parse(url);
  const matched = useMemo(() => {
    if (!address) return [];
    return sites
      .map(site => ({site, score: fit(site.pattern, address)}))
      .filter((item): item is {site: Site; score: number} => item.score !== null)
      .sort((a, b) => b.score - a.score)
      .map(item => item.site);
  }, [address, sites]);
  const winner = matched[0];
  const verdict = winner?.rules ?? elsewhere;
  const shown = sites.filter(site => site.pattern.includes(query.trim().toLowerCase()));

  const update = (id: string, rules: Partial<Rules>) =>
    setSites(prev =>
      prev.map(site => (site.id === id ? {...site, rules: {...site.rules, ...rules}} : site)),
    );
  const remove = (site: Site) => {
    const was = sites;
    setSites(prev => prev.filter(other => other.id !== site.id));
    toast({
      body: \`\${site.pattern} follows “Every other site” now\`,
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => setSites(was)} />,
    });
  };
  const insert = (pattern: string, rules: Rules) => {
    const host = pattern.replace('*.', '');
    setSites(prev => [
      {
        id: \`new-\${pattern}\`,
        pattern,
        letter: host.charAt(0).toUpperCase(),
        tint: 'green',
        visits: 0,
        rules,
      },
      ...prev,
    ]);
  };
  const openAdd = (pattern: string) => {
    setDraft(pattern);
    setError('');
    setPreset('ask');
    setIsAdding(true);
  };
  const add = () => {
    const parsed = parse(draft);
    if (!parsed) {
      setError('Enter a site, like shop.example.com');
      return;
    }
    const pattern = \`\${parsed.host}\${parsed.path}\`;
    if (sites.some(site => site.pattern === pattern)) {
      setError('That site already has a rule');
      return;
    }
    insert(pattern, PRESETS.find(item => item.id === preset)?.rules ?? ELSEWHERE);
    setIsAdding(false);
    setQuery('');
    setUrl(\`https://\${pattern.replace('*.', 'www.')}\`);
    toast({body: \`\${pattern} has its own rule\`});
  };
  const always = (item: Asked) => {
    const exact = sites.find(site => site.pattern === item.host);
    const target = parse(item.host);
    const nearest = target
      ? sites
          .map(site => ({site, score: fit(site.pattern, target) ?? -1}))
          .filter(entry => entry.score >= 0)
          .sort((a, b) => b.score - a.score)[0]?.site
      : undefined;
    if (exact) update(exact.id, {[item.deed]: 'allow'});
    else insert(item.host, {...(nearest?.rules ?? elsewhere), [item.deed]: 'allow'});
    setAsked(prev => prev.filter(other => other.id !== item.id));
    setUrl(\`https://\${item.host}\`);
    toast({body: \`It can always \${item.deed} on \${item.host}\`});
  };

  const squares = (rules: Rules, name: string, onSet: (deed: Deed, say: Say) => void) =>
    DEEDS.map(deed => (
      <Square
        key={deed.id}
        say={effective(rules, deed.id)}
        isImplied={deed.id !== 'read' && rules.read === 'block'}
        label={\`\${deed.name} on \${name}\`}
        onPress={() => onSet(deed.id, SAYS[rules[deed.id]].next)}
      />
    ));
  const presetItems = (onPick: (rules: Rules) => void) =>
    PRESETS.map(item => ({label: item.name, onClick: () => onPick(item.rules)}));

  const requests = (
    <section aria-label="Times it asked">
      <h2 {...stylex.props(s.h2)}>Times it asked you</h2>
      {asked.length === 0 ? (
        <p {...stylex.props(s.why, s.quiet)}>
          Nothing left to decide. New ones show up here as it works.
        </p>
      ) : (
        <ul {...stylex.props(s.asked)}>
          {asked.map(item => (
            <li key={item.id} {...stylex.props(s.askedItem)}>
              <span>
                <span {...stylex.props(s.askedWhat)}>{item.why}</span>
                <span {...stylex.props(s.askedMeta)}>
                  {DEEDS.find(deed => deed.id === item.deed)?.name} on {item.host}
                </span>
                <span {...stylex.props(s.askedMeta)}>
                  {item.answer}, {item.when}
                </span>
              </span>
              <Button
                label={\`Always let it \${item.deed} on \${item.host}\`}
                size="sm"
                onClick={() => always(item)}>
                Always
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  const checker = (
    <div {...stylex.props(s.check, !isWide && s.checkFlat)}>
      <section aria-label="Check an address">
        <h2 {...stylex.props(s.h2)}>Check an address</h2>
        <div {...stylex.props(s.address)}>
          <svg viewBox="0 0 14 14" aria-hidden="true" {...stylex.props(s.lock)}>
            <rect x="2.200" y="6" width="9.600" height="6.500" rx="1.600" fill="currentColor" />
            <path
              d="M4.500 6V4.200a2.500 2.500 0 0 1 5 0V6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.500"
            />
          </svg>
          <input
            aria-label="Address"
            placeholder="Paste any address"
            spellCheck={false}
            value={url}
            {...stylex.props(s.addressInput)}
            onChange={event => setUrl(event.target.value)}
          />
        </div>
        <div role="group" aria-label="Addresses to try" {...stylex.props(s.tries)}>
          {TRIES.map(item => (
            <button
              key={item.url}
              type="button"
              aria-pressed={url === item.url}
              {...stylex.props(s.tryIt, url === item.url && s.tryOn)}
              onClick={() => setUrl(item.url)}>
              {item.name}
            </button>
          ))}
        </div>
        {address === null ? (
          <p {...stylex.props(s.why, s.quiet)}>
            {url.trim() === ''
              ? 'Paste an address to see what the agent could do there.'
              : 'That is not a full address yet.'}
          </p>
        ) : (
          <div role="status">
            <ul {...stylex.props(s.results)}>
              {DEEDS.map(deed => {
                const say = isBrowsing ? effective(verdict, deed.id) : 'block';
                const tone = toneOf(say);
                return (
                  <li key={deed.id} {...stylex.props(s.result, tone)}>
                    <SayGlyph say={say} isBig />
                    <span {...stylex.props(s.resultName)}>{deed.name}</span>
                    {SAYS[say].name}
                  </li>
                );
              })}
            </ul>
            {!isBrowsing ? (
              <p {...stylex.props(s.why)}>Browsing is off, so it cannot go anywhere.</p>
            ) : winner ? (
              <p {...stylex.props(s.why)}>
                <span {...stylex.props(s.strong)}>{winner.pattern}</span> decides, because it is the
                {matched.length > 1 ? ' most exact match.' : ' only match.'}
              </p>
            ) : (
              <p {...stylex.props(s.why)}>
                No rule names this site, so{' '}
                <span {...stylex.props(s.strong)}>every other site</span> decides.
              </p>
            )}
            {isBrowsing && matched.length > 1 && (
              <ul {...stylex.props(s.passed)}>
                {matched.slice(1).map(site => (
                  <li key={site.id}>{site.pattern} matches too, but less exactly</li>
                ))}
              </ul>
            )}
            {isBrowsing && !winner && (
              <div {...stylex.props(s.checkEnd)}>
                <Button
                  label={\`Add \${address.host}\`}
                  size="sm"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={() => openAdd(address.host)}
                />
              </div>
            )}
          </div>
        )}
      </section>
      {isWide && requests}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Porter
                </Heading>
              </div>
              <Switch
                label="Browsing"
                labelPosition="start"
                value={isBrowsing}
                onChange={setIsBrowsing}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Site permissions">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.pad)}>
                <h1 {...stylex.props(s.h1)}>What your agent can do on the web</h1>
                <p {...stylex.props(s.lead)}>
                  {isBrowsing ? (
                    <>
                      {sites.length} sites have their own rules. Anywhere else,{' '}
                      {sentenceFor(elsewhere)}.
                    </>
                  ) : (
                    'Browsing is off. Your rules are kept for when you turn it back on.'
                  )}
                </p>
                {!isWide && checker}
                <div {...stylex.props(s.tools)}>
                  <div {...stylex.props(s.find)}>
                    <TextInput
                      label="Find a site"
                      isLabelHidden
                      width="100%"
                      placeholder="Find a site"
                      startIcon={SearchIcon}
                      hasClear
                      value={query}
                      onChange={setQuery}
                    />
                  </div>
                  <span {...stylex.props(s.key)}>Press a square to change it</span>
                  <Button
                    label="Add a site"
                    variant="primary"
                    icon={<Icon icon={PlusIcon} size="sm" />}
                    onClick={() => openAdd('')}
                  />
                </div>
              </div>
              <div {...stylex.props(s.cols, s.pad, s.head)}>
                <span {...stylex.props(s.notPhone)}>Site</span>
                {DEEDS.map(deed => (
                  <span key={deed.id} title={deed.means} {...stylex.props(s.headName)}>
                    {deed.name}
                  </span>
                ))}
                <span {...stylex.props(s.notPhone)} />
              </div>
              {shown.length === 0 ? (
                <EmptyState
                  title="No site matches"
                  description="It follows the rule for every other site."
                  actions={
                    <Button
                      label={parse(query) ? \`Add \${query.trim()}\` : 'Show every site'}
                      onClick={() => {
                        if (parse(query)) openAdd(query.trim());
                        else setQuery('');
                      }}
                    />
                  }
                />
              ) : (
                <ul aria-label="Sites" {...stylex.props(s.list, !isBrowsing && s.off)}>
                  {shown.map(site => {
                    const isWinner = isBrowsing && winner?.id === site.id;
                    const bg = \`var(--color-background-\${site.tint})\`;
                    const fg = \`var(--color-text-\${site.tint})\`;
                    return (
                      <li
                        key={site.id}
                        {...stylex.props(s.cols, s.pad, s.row, isWinner && s.rowWon)}>
                        <span {...stylex.props(s.site)}>
                          <span aria-hidden="true" {...stylex.props(s.tile, s.tint(bg, fg))}>
                            {site.letter}
                          </span>
                          <span {...stylex.props(s.siteText)}>
                            <PatternName pattern={site.pattern} />
                            <span {...stylex.props(s.siteNote, isWinner && s.won)}>
                              {isWinner ? 'Decides for this address' : timesNote(site)}
                            </span>
                          </span>
                        </span>
                        {squares(site.rules, site.pattern, (deed, say) =>
                          update(site.id, {[deed]: say}),
                        )}
                        <span {...stylex.props(s.menu)}>
                          <MoreMenu
                            label={\`More for \${site.pattern}\`}
                            size="sm"
                            alignment="end"
                            items={[
                              ...presetItems(rules => update(site.id, rules)),
                              {type: 'divider'},
                              {
                                label: 'Remove',
                                variant: 'destructive',
                                onClick: () => remove(site),
                              },
                            ]}
                          />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div
                {...stylex.props(
                  s.cols,
                  s.pad,
                  s.row,
                  s.rowOther,
                  isBrowsing && address !== null && !winner && s.rowWon,
                  !isBrowsing && s.off,
                )}>
                <span {...stylex.props(s.site)}>
                  <span aria-hidden="true" {...stylex.props(s.tile, s.tileOther)}>
                    *
                  </span>
                  <span {...stylex.props(s.siteText)}>
                    <span {...stylex.props(s.siteName)}>Every other site</span>
                    <span
                      {...stylex.props(
                        s.siteNote,
                        isBrowsing && address !== null && !winner && s.won,
                      )}>
                      {isBrowsing && address !== null && !winner
                        ? 'Decides for this address'
                        : 'When no rule above fits'}
                    </span>
                  </span>
                </span>
                {squares(elsewhere, 'every other site', (deed, say) =>
                  setElsewhere(prev => ({...prev, [deed]: say})),
                )}
                <span {...stylex.props(s.menu)}>
                  <MoreMenu
                    label="More for every other site"
                    size="sm"
                    alignment="end"
                    items={presetItems(setElsewhere)}
                  />
                </span>
              </div>
              {!isWide && <div {...stylex.props(s.pad, s.below)}>{requests}</div>}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={384} padding={0} role="complementary" label="Checker">
              {checker}
            </LayoutPanel>
          ) : undefined
        }
      />
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} purpose="form" width={440}>
        <DialogHeader title="Add a site" xstyle={s.dialogHead} onOpenChange={setIsAdding} />
        <div {...stylex.props(s.form)}>
          <TextInput
            label="Site"
            width="100%"
            hasAutoFocus
            placeholder="shop.example.com"
            description="Put *. in front to cover everything under it."
            value={draft}
            status={error ? {type: 'error', message: error} : undefined}
            onChange={value => {
              setDraft(value);
              setError('');
            }}
            onEnter={add}
          />
          <Selector
            label="Start with"
            width="100%"
            value={preset}
            onChange={setPreset}
            options={PRESETS.map(item => ({value: item.id, label: item.name}))}
          />
          <div aria-hidden="true" {...stylex.props(s.preview)}>
            {DEEDS.map(deed => {
              const say = PRESETS.find(item => item.id === preset)?.rules[deed.id] ?? 'ask';
              const tone = toneOf(say);
              return (
                <span key={deed.id} {...stylex.props(s.previewCell, tone)}>
                  <SayGlyph say={say} />
                  {deed.name}
                </span>
              );
            })}
          </div>
          <div {...stylex.props(s.formEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAdding(false)} />
            <Button label="Add site" variant="primary" onClick={add} />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};