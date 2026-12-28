var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Security Incident War Room: one break-in, how far the attacker can still get,
 * and the switches that stop them.
 *
 * Frame: LayoutHeader (mark, incident, time running, severity, close) |
 * LayoutContent: the answer as a sentence, the attack drawn as a graph, the
 * chosen system, then every switch with its side effect | LayoutPanel end 400:
 * who does what, and updates to the team, leadership and customers.
 *
 * Reach is worked out, not stored. Each path in the graph belongs to a switch;
 * turning it on breaks the path, and whatever the attacker can no longer get to
 * turns calm. The sentence, the graph and the written update follow. When
 * nothing is in reach the incident can be closed.
 *
 * Responsive contract:
 * - >=1100px: graph and people side by side, each scrolling by itself.
 * - <1100px: one column: answer, graph, switches, people, updates.
 * - <=640px: the graph is redrawn upright, without the words on its paths.
 *
 * Container policy: hairline rows, no cards. The graph sits on the page.
 *
 * Color policy: tokens plus one indigo. Red is only what the attacker can reach
 * now, always with words beside it.
 *
 * Fixture policy: fixed at 2:05 PM, four hours in. Nothing reads the clock.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {PenLineIcon} from 'lucide-react';

// ============= THE ATTACK =============

type NodeId =
  'attacker' | 'laptop' | 'vpn' | 'account' | 'files' | 'domain' | 'database' | 'outside';

interface GraphNode {
  id: NodeId;
  name: string;
  story: string;
  wide: [number, number];
  tall: [number, number];
}

const NODES: GraphNode[] = [
  {
    id: 'attacker',
    name: 'Attacker',
    story: 'Signs in from three rented servers. Same tools as the February attempt.',
    wide: [70, 176],
    tall: [180, 44],
  },
  {
    id: 'laptop',
    name: 'Dana’s laptop',
    story: 'Dana opened a fake payroll email at 9:53 AM. The page saved the password they typed.',
    wide: [262, 48],
    tall: [60, 44],
  },
  {
    id: 'vpn',
    name: 'VPN',
    story: 'Signed in as Dana at 10:21 AM from an address in another country.',
    wide: [262, 176],
    tall: [180, 190],
  },
  {
    id: 'account',
    name: 'Backup account',
    story:
      'Runs the nightly backup, so it can open almost every server. Its password was eight letters.',
    wide: [462, 176],
    tall: [180, 336],
  },
  {
    id: 'files',
    name: 'File server',
    story:
      '14 GB were copied into one folder at 11:40 AM. A backdoor was left running at 12:31 PM.',
    wide: [462, 304],
    tall: [60, 336],
  },
  {
    id: 'domain',
    name: 'Sign-in server',
    story: 'Three failed attempts at 12:48 PM. Whoever gets in here can become anyone.',
    wide: [662, 176],
    tall: [300, 336],
  },
  {
    id: 'database',
    name: 'Customer data',
    story: 'No sign of anyone here yet. Holds 2.1 million customer records.',
    wide: [662, 48],
    tall: [300, 190],
  },
  {
    id: 'outside',
    name: 'Rented server',
    story: '3 GB of the copied files were sent here before uploads were blocked at 1:12 PM.',
    wide: [662, 304],
    tall: [60, 482],
  },
];

interface Control {
  id: string;
  name: string;
  effect: string;
  owner: string;
}

const CONTROLS: Control[] = [
  {
    id: 'laptop',
    name: 'Cut off Dana’s laptop',
    effect: 'Dana works from a spare until it’s rebuilt.',
    owner: 'Ravi',
  },
  {
    id: 'uploads',
    name: 'Block uploads to the rented server',
    effect: 'Nobody else will notice.',
    owner: 'Ravi',
  },
  {
    id: 'vpn',
    name: 'Sign everyone out of the VPN',
    effect: '312 people have to sign in again.',
    owner: 'Ravi',
  },
  {
    id: 'account',
    name: 'Turn off the backup account',
    effect: 'Tonight’s backup won’t run.',
    owner: 'Mei',
  },
  {
    id: 'files',
    name: 'Take the file server offline',
    effect: 'Shared folders stop for 90 people.',
    owner: 'Mei',
  },
  {
    id: 'database',
    name: 'Lock admin access to customer data',
    effect: 'Changes need a second person.',
    owner: 'Omar',
  },
];

interface Path {
  from: NodeId;
  to: NodeId;
  control: string;
  how: string;
  when: string;
  /** It already happened, rather than being the next thing they could do. */
  isSeen: boolean;
  wide: string;
  tall: string;
  /** Where the break is drawn, and where the words go. */
  wideMiddle: [number, number];
  tallMiddle: [number, number];
  words?: [number, number, 'middle' | 'start'];
}

const PATHS: Path[] = [
  {
    from: 'attacker',
    to: 'laptop',
    control: 'laptop',
    how: 'Fake email',
    when: '9:53 AM',
    isSeen: true,
    wide: 'M70 142V72Q70 48 94 48H224',
    tall: 'M146 44H96',
    wideMiddle: [150, 48],
    tallMiddle: [121, 44],
    words: [150, 30, 'middle'],
  },
  {
    from: 'attacker',
    to: 'vpn',
    control: 'vpn',
    how: 'Stolen password',
    when: '10:21 AM',
    isSeen: true,
    wide: 'M106 176H224',
    tall: 'M180 106V152',
    wideMiddle: [166, 176],
    tallMiddle: [180, 129],
    words: [166, 158, 'middle'],
  },
  {
    from: 'attacker',
    to: 'files',
    control: 'files',
    how: 'Backdoor',
    when: '12:31 PM',
    isSeen: true,
    wide: 'M70 240V280Q70 304 94 304H424',
    tall: 'M146 58C128 130 60 180 60 298',
    wideMiddle: [262, 304],
    tallMiddle: [96, 161],
    words: [262, 286, 'middle'],
  },
  {
    from: 'vpn',
    to: 'account',
    control: 'account',
    how: 'Weak password',
    when: '11:02 AM',
    isSeen: true,
    wide: 'M300 176H424',
    tall: 'M180 252V298',
    wideMiddle: [362, 176],
    tallMiddle: [180, 275],
    words: [362, 158, 'middle'],
  },
  {
    from: 'account',
    to: 'files',
    control: 'account',
    how: 'Copied 14 GB',
    when: '11:40 AM',
    isSeen: true,
    wide: 'M462 236V268',
    tall: 'M144 336H96',
    wideMiddle: [462, 252],
    tallMiddle: [120, 336],
    words: [480, 250, 'start'],
  },
  {
    from: 'account',
    to: 'domain',
    control: 'account',
    how: 'Tried 3 times',
    when: '12:48 PM',
    isSeen: false,
    wide: 'M500 176H624',
    tall: 'M216 336H264',
    wideMiddle: [562, 176],
    tallMiddle: [240, 336],
    words: [562, 158, 'middle'],
  },
  {
    from: 'domain',
    to: 'database',
    control: 'database',
    how: 'Not tried yet',
    when: '',
    isSeen: false,
    wide: 'M662 140V112',
    tall: 'M300 300V252',
    wideMiddle: [662, 126],
    tallMiddle: [300, 276],
    words: [680, 130, 'start'],
  },
  {
    from: 'files',
    to: 'outside',
    control: 'uploads',
    how: 'Sent 3 GB',
    when: '1:04 PM',
    isSeen: true,
    wide: 'M500 304H624',
    tall: 'M60 398V444',
    wideMiddle: [562, 304],
    tallMiddle: [60, 421],
    words: [562, 286, 'middle'],
  },
];

/** Everything the attacker can still get to, following paths no switch has cut. */
function reachOf(isOn: Record<string, boolean>): Set<NodeId> {
  const reach = new Set<NodeId>(['attacker']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const path of PATHS) {
      if (reach.has(path.from) && !reach.has(path.to) && !isOn[path.control]) {
        reach.add(path.to);
        grew = true;
      }
    }
  }
  return reach;
}

const SYSTEM_IDS: NodeId[] = ['laptop', 'vpn', 'account', 'files', 'domain', 'database'];

// ============= PEOPLE AND UPDATES =============

const PEOPLE = [
  'Jo Hartmann',
  'Mei Sato',
  'Omar Farouk',
  'Ravi Menon',
  'Tess Oduya',
  'Will Brandt',
];

interface Role {
  id: string;
  name: string;
  job: string;
}

const ROLES: Role[] = [
  {id: 'lead', name: 'Lead', job: 'Makes the calls'},
  {id: 'network', name: 'Network', job: 'VPN, laptops, firewall'},
  {id: 'evidence', name: 'Evidence', job: 'Logs and copies'},
  {id: 'words', name: 'Updates', job: 'Tells everyone else'},
];

type Audience = 'team' | 'leaders' | 'customers';
const AUDIENCES: Record<Audience, string> = {
  team: 'Team',
  leaders: 'Leadership',
  customers: 'Customers',
};

interface Update {
  id: number;
  when: string;
  who: string;
  words: string;
  to?: Audience;
}

const NOW = '2:05 PM';

const UPDATES: Update[] = [
  {
    id: 7,
    when: '1:34 PM',
    who: 'Tess Oduya',
    to: 'leaders',
    words:
      'Someone used a stolen password to copy internal files. No customer data that we know of. Next update at 2:20 PM.',
  },
  {
    id: 6,
    when: '1:12 PM',
    who: 'Ravi Menon',
    words: 'Turned on “Block uploads to the rented server”.',
  },
  {
    id: 5,
    when: '12:58 PM',
    who: 'Omar Farouk',
    to: 'team',
    words: 'The sign-in server refused all three attempts. Copying its logs now.',
  },
  {
    id: 4,
    when: '12:40 PM',
    who: 'Mei Sato',
    to: 'team',
    words:
      'Found a backdoor on the file server. It starts again after a restart, so don’t just reboot it.',
  },
  {id: 3, when: '11:52 AM', who: 'Ravi Menon', words: 'Turned on “Cut off Dana’s laptop”.'},
  {
    id: 2,
    when: '10:06 AM',
    who: 'Jo Hartmann',
    to: 'team',
    words: 'Opened the incident after Dana reported the email.',
  },
];

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

function listOf(words: string[]): string {
  return words.length < 2
    ? words.join('')
    : \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#4A3CC9, #B2A9FF)',
  '--color-text-accent': 'light-dark(#4A3CC9, #B2A9FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17104F)',
  '--color-accent-muted': 'light-dark(#F0EEFC, #282542)',
  '--color-background-body': 'light-dark(#FFFFFF, #121217)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121217)',
  '--color-text-secondary': 'light-dark(#5E5F6C, #A6A7B4)',
  '--color-error': 'light-dark(#C81E3A, #FF7D8C)',
  '--wr-danger': 'light-dark(#C81E3A, #FF7D8C)',
  '--wr-danger-soft': 'light-dark(#FDECEE, #41191F)',
  '--wr-calm': 'light-dark(#F3F3F6, #23232B)',
  '--wr-calm-line': 'light-dark(#C9CAD3, #484953)',
  '--wr-calm-ink': 'light-dark(#565766, #B4B5C2)',
} as CSSProperties;

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';

const flow = stylex.keyframes({from: {strokeDashoffset: 22}, to: {strokeDashoffset: 0}});

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  brandNote: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'inline', [PHONE]: 'none'},
  },
  severity: {
    width: {default: 176, [PHONE]: 'auto'},
    flexGrow: {default: 0, [PHONE]: 1},
    order: {default: 0, [PHONE]: 1},
  },

  // ---- answer ----
  main: {
    paddingInline: {default: 36, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 20},
    maxWidth: 980,
    marginInline: 'auto',
    boxSizing: 'border-box',
  },
  title: {
    fontSize: {default: 28, [PHONE]: 23},
    lineHeight: {default: '36px', [PHONE]: '30px'},
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  para: {
    margin: 0,
    marginBlockStart: 4,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  graph: {
    display: 'block',
    width: '100%',
    height: 'auto',
    marginBlockStart: {default: 18, [PHONE]: 24},
    marginInline: 'auto',
    overflow: 'visible',
    maxWidth: {default: 860, [PHONE]: 380},
  },
  path: {fill: 'none', strokeWidth: 2},
  pathLive: {
    stroke: 'var(--wr-danger)',
    strokeDasharray: '7 4',
    animationName: {default: flow, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '900ms',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  pathQuiet: {stroke: 'var(--wr-calm-line)', strokeDasharray: 'none'},
  pathMaybe: {strokeDasharray: '2 6', strokeLinecap: 'round'},
  how: {fontSize: 13, fontWeight: 600, fill: 'var(--color-text-primary)', fontFamily: 'inherit'},
  howQuiet: {fill: 'var(--color-text-secondary)', fontWeight: 400},
  when: {fontSize: 12, fill: 'var(--color-text-secondary)', fontFamily: 'inherit'},
  node: {cursor: 'pointer', outline: 'none'},
  box: {
    fill: {
      default: 'var(--wr-calm)',
      [HOVER]: {default: 'var(--wr-calm)', ':hover': 'var(--color-accent-muted)'},
    },
    stroke: 'var(--wr-calm-line)',
    strokeWidth: 1.5,
  },
  boxDanger: {
    fill: {
      default: 'var(--wr-danger-soft)',
      [HOVER]: {default: 'var(--wr-danger-soft)', ':hover': 'var(--wr-danger-soft)'},
    },
    stroke: 'var(--wr-danger)',
    strokeWidth: 2,
  },
  ring: {
    fill: 'none',
    stroke: {default: 'transparent', ':is(:focus-visible > *)': 'var(--color-accent)'},
    strokeWidth: 2.5,
  },
  ringOn: {stroke: 'var(--color-accent)'},
  nodeName: {
    fontSize: 14,
    fontWeight: 600,
    fill: 'var(--color-text-primary)',
    fontFamily: 'inherit',
  },

  // ---- chosen system ----
  chosen: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    marginBlockStart: {default: 14, [PHONE]: 24},
    paddingBlock: 14,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    minHeight: {default: 76, [PHONE]: 116},
    boxSizing: 'border-box',
    alignContent: 'start',
  },
  chosenTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 10,
    fontSize: 15,
    lineHeight: '22px',
  },
  strong: {fontWeight: 600},
  danger: {color: 'var(--wr-danger)', fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)'},

  // ---- switches ----
  sectionTitle: {fontSize: 16, lineHeight: '22px', marginBlockStart: 20, marginBlockEnd: 2},
  switches: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 40,
  },
  control: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 16,
    alignItems: 'center',
    minHeight: 64,
    paddingBlock: 10,
    boxSizing: 'border-box',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  controlNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // ---- people and updates ----
  side: {
    paddingInline: {default: 24, [NARROW]: 36, [PHONE]: 16},
    paddingBlock: {default: 24, [NARROW]: 8},
    maxWidth: {default: 'none', [NARROW]: 980},
    marginInline: 'auto',
    boxSizing: 'border-box',
  },
  sideTitle: {fontSize: 16, lineHeight: '22px', marginBlockEnd: 4},
  updatesTitle: {marginBlockStart: 32, marginBlockEnd: 10},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  role: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 52,
    fontSize: 14,
    lineHeight: '20px',
  },
  composer: {display: 'flex', flexDirection: 'column', gap: 10},
  composerEnd: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  update: {
    display: 'grid',
    gridTemplateColumns: '68px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 12,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  updates: {marginBlockStart: 12},
  updateWords: {margin: 0, overflowWrap: 'anywhere', textWrap: 'pretty'},
  updateTime: {fontSize: 13, color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <circle cx="8.500" cy="14" r="2.800" fill="var(--color-on-accent)" />
      <circle
        cx="19.500"
        cy="8.500"
        r="2.300"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
      />
      <circle
        cx="19.500"
        cy="19.500"
        r="2.300"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
      />
      <path
        d="m11 12.700 6-3M11 15.300l2 1M15.500 17.500l1.700.900"
        stroke="var(--color-on-accent)"
        strokeWidth="1.800"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** What each system is, drawn on a 24 by 24 grid. */
const GLYPHS: Record<NodeId, string> = {
  attacker:
    'M12 12.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.700-3.600 3.700-5.500 7.500-5.500s6.800 1.900 7.500 5.500M7.500 8h9',
  laptop: 'M5.500 5h13v10.500h-13zM3 19h18',
  vpn: 'M12 3.500l7.500 2.800v5.200c0 4.500-3 7.500-7.500 9-4.500-1.500-7.500-4.500-7.500-9V6.300zM12 10.500v4M12 8.500v.1',
  account:
    'M8 12.500a4 4 0 1 1 3.800-5.200L20.500 7.300v3.400h-2v2.500h-3v-2.500h-3.700A4 4 0 0 1 8 12.500zM7.500 8.500v.1M6 18.500h12',
  files: 'M3.500 6.500h6l2 2.300h9v10h-17zM3.500 12h17',
  domain:
    'M5 4h14v6.500H5zM5 13.500h14V20H5zM8.500 7.300v.1M8.500 16.800v.1M12 7.300h4M12 16.800h4',
  database:
    'M5 6.500c0-1.700 3-3 7-3s7 1.300 7 3-3 3-7 3-7-1.300-7-3zM5 6.500v11c0 1.700 3 3 7 3s7-1.300 7-3v-11M5 12c0 1.700 3 3 7 3s7-1.300 7-3',
  outside:
    'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM3.500 12h17M12 3.500c-5 5.500-5 11.500 0 17 5-5.500 5-11.500 0-17z',
};

interface GraphProps {
  isOn: Record<string, boolean>;
  reach: Set<NodeId>;
  chosen: NodeId;
  isTall: boolean;
  onChoose: (id: NodeId) => void;
}

function AttackGraph({isOn, reach, chosen, isTall, onChoose}: GraphProps) {
  return (
    <svg
      viewBox={isTall ? '4 0 352 556' : '16 6 740 364'}
      role="group"
      aria-label="How the attacker got in"
      {...stylex.props(s.graph)}>
      {PATHS.map(path => {
        const isCut = isOn[path.control];
        const isLive = reach.has(path.from) && !isCut;
        const [x, y] = isTall ? path.tallMiddle : path.wideMiddle;
        return (
          <g key={path.from + path.to}>
            <path
              d={isTall ? path.tall : path.wide}
              {...stylex.props(
                s.path,
                isLive ? s.pathLive : s.pathQuiet,
                !path.isSeen && s.pathMaybe,
              )}
            />
            {isCut && (
              <>
                <circle cx={x} cy={y} r="11" fill="var(--color-background-body)" />
                <path
                  d={\`M\${x - 5} \${y - 5}l10 10M\${x + 5} \${y - 5}l-10 10\`}
                  stroke="var(--color-accent)"
                  strokeWidth="2.600"
                  strokeLinecap="round"
                />
              </>
            )}
            {!isTall && path.words && (
              <g textAnchor={path.words[2]}>
                <text
                  x={path.words[0]}
                  y={path.words[1]}
                  {...stylex.props(s.how, !isLive && s.howQuiet)}>
                  {path.how}
                </text>
                <text
                  x={path.words[0]}
                  y={path.words[2] === 'start' ? path.words[1] + 16 : path.words[1] + 38}
                  {...stylex.props(s.when)}>
                  {path.when}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {NODES.map(node => {
        const [x, y] = isTall ? node.tall : node.wide;
        const isReached = reach.has(node.id);
        const isAttacker = node.id === 'attacker';
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-pressed={node.id === chosen}
            aria-label={\`\${node.name}\${isAttacker ? '' : isReached ? ', in reach' : ', out of reach'}\`}
            onClick={() => onChoose(node.id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onChoose(node.id);
              }
            }}
            {...stylex.props(s.node)}>
            <rect
              x={x - 34}
              y={y - 34}
              width="68"
              height="68"
              rx="20"
              {...stylex.props(s.ring, node.id === chosen && s.ringOn)}
            />
            {isAttacker ? (
              <rect
                x={x - 28}
                y={y - 28}
                width="56"
                height="56"
                rx="15"
                fill="var(--color-text-primary)"
              />
            ) : (
              <rect
                x={x - 28}
                y={y - 28}
                width="56"
                height="56"
                rx="15"
                {...stylex.props(s.box, isReached && s.boxDanger)}
              />
            )}
            <path
              d={GLYPHS[node.id]}
              transform={\`translate(\${x - 14.4} \${y - 14.4}) scale(1.2)\`}
              fill="none"
              stroke={
                isAttacker
                  ? 'var(--color-background-body)'
                  : isReached
                    ? 'var(--wr-danger)'
                    : 'var(--wr-calm-ink)'
              }
              strokeWidth="1.600"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x={x} y={y + 52} textAnchor="middle" {...stylex.props(s.nodeName)}>
              {node.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ============= PAGE =============

export default function SecurityIncidentWarRoom() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [isOn, setIsOn] = useState<Record<string, boolean>>({laptop: true, uploads: true});
  const [chosen, setChosen] = useState<NodeId>('account');
  const [severity, setSeverity] = useState('1');
  const [team, setTeam] = useState<Record<string, string>>({
    lead: 'Jo Hartmann',
    network: 'Ravi Menon',
    evidence: 'Omar Farouk',
    words: 'Tess Oduya',
  });
  const [updates, setUpdates] = useState(UPDATES);
  const [audience, setAudience] = useState<Audience>('leaders');
  const [draft, setDraft] = useState('');
  const [isClosing, setIsClosing] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  const reach = reachOf(isOn);
  const inReach = NODES.filter(node => SYSTEM_IDS.includes(node.id) && reach.has(node.id));
  const isContained = inReach.length === 0;
  const isLeaking = reach.has('outside');
  const node = NODES.find(item => item.id === chosen)!;
  const me = team.lead;

  const log = (words: string, who = me, to?: Audience) =>
    setUpdates(all => [{id: all[0].id + 1, when: NOW, who, words, to}, ...all]);

  const flip = (control: Control, next: boolean) => {
    setIsOn(all => ({...all, [control.id]: next}));
    log(\`Turned \${next ? 'on' : 'off'} “\${control.name}”.\`);
  };

  const write = () => {
    const cut = CONTROLS.filter(control => isOn[control.id]).length;
    const names = listOf(
      inReach.map(item => item.name.toLowerCase().replace('vpn', 'VPN').replace('dana', 'Dana')),
    );
    if (audience === 'customers') {
      setDraft(
        isContained
          ? 'We stopped someone who got into our internal systems today. We have no sign that customer data was opened. We’ll write again tomorrow.'
          : 'We’re looking into someone getting into our internal systems today. We have no sign that customer data was opened. We’ll write again this evening.',
      );
    } else {
      setDraft(
        isContained
          ? \`The attacker is cut off from every system. \${cut} blocks are in place and we’re checking what was copied.\`
          : \`The attacker can still reach the \${names}. \${cut} of \${CONTROLS.length} blocks are in place.\`,
      );
    }
  };

  const title = isClosed
    ? 'The incident is closed'
    : isContained
      ? 'The attacker is cut off'
      : \`The attacker can still reach \${NUMBER_WORDS[inReach.length]} \${inReach.length === 1 ? 'system' : 'systems'}\`;
  const nodeState =
    chosen === 'attacker'
      ? ''
      : chosen === 'outside'
        ? isLeaking
          ? 'Still receiving files'
          : 'No longer receiving files'
        : reach.has(chosen)
          ? 'In reach'
          : 'Out of reach';

  const main = (
    <div {...stylex.props(s.main)}>
      <Heading level={2} xstyle={s.title}>
        {title}
      </Heading>
      <p aria-live="polite" {...stylex.props(s.para)}>
        {isClosed
          ? \`Closed at \${NOW}. The switches stay on until you turn them off.\`
          : isContained
            ? 'Every path in is cut. Check that nothing was left behind, then close the incident.'
            : \`\${isLeaking ? 'Files are leaving now. ' : ''}Turn on switches below to break the red paths.\`}
      </p>
      <AttackGraph
        isOn={isOn}
        reach={reach}
        chosen={chosen}
        isTall={isPhone}
        onChoose={setChosen}
      />
      <div aria-live="polite" {...stylex.props(s.chosen)}>
        <div {...stylex.props(s.chosenTop)}>
          <span {...stylex.props(s.strong)}>{node.name}</span>
          {nodeState && (
            <span {...stylex.props(reach.has(chosen) ? s.danger : s.soft)}>{nodeState}</span>
          )}
        </div>
        <p
          {...stylex.props(s.para)}
          style={{fontSize: 14, lineHeight: '20px', marginBlockStart: 2}}>
          {node.story}
        </p>
      </div>
      <Heading level={3} xstyle={s.sectionTitle}>
        Switches
      </Heading>
      <ul {...stylex.props(s.switches)}>
        {CONTROLS.map(control => (
          <li key={control.id} {...stylex.props(s.control)}>
            <span>
              <span {...stylex.props(s.strong)}>{control.name}</span>
              <span {...stylex.props(s.controlNote)}>{control.effect}</span>
            </span>
            <Switch
              label={control.name}
              isLabelHidden
              value={Boolean(isOn[control.id])}
              onChange={next => flip(control, next)}
            />
          </li>
        ))}
      </ul>
    </div>
  );

  const side = (
    <div {...stylex.props(s.side)}>
      <section>
        <Heading level={2} xstyle={s.sideTitle}>
          Who does what
        </Heading>
        <ul {...stylex.props(s.list)}>
          {ROLES.map(role => (
            <li key={role.id} {...stylex.props(s.role)}>
              <Avatar name={team[role.id]} size={32} />
              <span>
                <span {...stylex.props(s.strong)}>{team[role.id]}</span>
                <span {...stylex.props(s.controlNote)}>
                  {role.name}. {role.job}
                </span>
              </span>
              <DropdownMenu
                button={{
                  label: 'Change',
                  variant: 'ghost',
                  size: 'sm',
                  'aria-label': \`Change \${role.name.toLowerCase()}\`,
                }}
                items={PEOPLE.filter(person => person !== team[role.id]).map(person => ({
                  label: person,
                  onClick: () => {
                    setTeam(all => ({...all, [role.id]: person}));
                    log(\`\${person} took over \${role.name.toLowerCase()} from \${team[role.id]}.\`);
                  },
                }))}
              />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <Heading level={2} xstyle={[s.sideTitle, s.updatesTitle]}>
          Updates
        </Heading>
        <div {...stylex.props(s.composer)}>
          <SegmentedControl
            label="Send to"
            layout="fill"
            value={audience}
            onChange={value => setAudience(value as Audience)}>
            {(Object.keys(AUDIENCES) as Audience[]).map(id => (
              <SegmentedControlItem key={id} value={id} label={AUDIENCES[id]} />
            ))}
          </SegmentedControl>
          <TextArea
            label="Update"
            isLabelHidden
            rows={3}
            value={draft}
            onChange={setDraft}
            placeholder={
              audience === 'leaders'
                ? 'Due at 2:20 PM'
                : \`Tell \${audience === 'team' ? 'the team' : 'customers'} what changed\`
            }
          />
          <div {...stylex.props(s.composerEnd)}>
            <Button
              label="Write from status"
              variant="ghost"
              size="sm"
              icon={<Icon icon={PenLineIcon} size="sm" />}
              onClick={write}
            />
            <Button
              label="Send"
              variant="primary"
              size="sm"
              isDisabled={draft.trim() === ''}
              onClick={() => {
                log(draft.trim(), team.words, audience);
                setDraft('');
              }}
            />
          </div>
        </div>
        <ul {...stylex.props(s.list, s.updates)}>
          {updates.map(update => (
            <li key={update.id} {...stylex.props(s.update)}>
              <span {...stylex.props(s.updateTime)}>{update.when}</span>
              <div>
                <p {...stylex.props(s.updateWords)}>{update.words}</p>
                <span {...stylex.props(s.controlNote)}>
                  {update.who}
                  {update.to && \` to \${AUDIENCES[update.to].toLowerCase()}\`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Stolen VPN password
                </Heading>
                <span {...stylex.props(s.brandNote)}>
                  Incident 2417, {isClosed ? 'closed after' : 'running for'} 3 hr 59 min
                </span>
              </div>
              <div {...stylex.props(s.severity)}>
                <Selector
                  label="Severity"
                  isLabelHidden
                  value={severity}
                  onChange={(value: string) => {
                    setSeverity(value);
                    log(\`Changed severity from \${severity} to \${value}.\`);
                  }}
                  options={[
                    {value: '1', label: 'Severity 1, highest'},
                    {value: '2', label: 'Severity 2'},
                    {value: '3', label: 'Severity 3'},
                  ]}
                />
              </div>
              {isClosed ? (
                <Button
                  label="Reopen"
                  variant="secondary"
                  onClick={() => {
                    setIsClosed(false);
                    log('Reopened the incident.');
                  }}
                />
              ) : (
                <Button
                  label={isPhone ? 'Close' : 'Close incident'}
                  variant={isContained ? 'primary' : 'secondary'}
                  onClick={() => setIsClosing(true)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Incident">
            {main}
            {isNarrow && side}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={400} padding={0} label="People and updates">
              {side}
            </LayoutPanel>
          )
        }
      />
      <AlertDialog
        isOpen={isClosing}
        onOpenChange={setIsClosing}
        title={isContained ? 'Close the incident?' : 'Close it while the attacker is in?'}
        description={
          isContained
            ? 'The team stops getting updates. You can reopen it at any time.'
            : \`They can still reach \${NUMBER_WORDS[inReach.length]} \${inReach.length === 1 ? 'system' : 'systems'}: \${listOf(inReach.map(item => item.name))}.\`
        }
        actionLabel={isContained ? 'Close incident' : 'Close anyway'}
        actionVariant={isContained ? 'primary' : 'destructive'}
        onAction={() => {
          setIsClosing(false);
          setIsClosed(true);
          log('Closed the incident.');
        }}
      />
    </div>
  );
}
`;export{e as default};