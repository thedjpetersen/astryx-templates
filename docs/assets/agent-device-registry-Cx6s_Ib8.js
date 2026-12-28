var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Agent Device Registry: the machines an agent session may use, what each one
 * lets it do, and whether each one is still answering.
 *
 * Frame: LayoutHeader (mark, add a device) | LayoutContent: heading, a board
 * of what the session can do right now, then devices grouped by state. Every
 * row carries its last five minutes of heartbeats; opening a row shows load,
 * pairing, and rename or forget.
 *
 * The board is worked out from the attached devices, so attaching the Mac
 * lights up Xcode and detaching the only GPU puts it out. Heartbeats roll once
 * a second from a fixed series; Pause and reduced motion both hold them still.
 *
 * Responsive contract:
 * - Column of up to 1160px, centered.
 * - <=980px: rows drop their capability words (they stay in the open row).
 * - <=720px: the board is two across, and the heartbeat strip moves under the
 *   device name at full width.
 *
 * Container policy: rows and one bordered board. No cards.
 *
 * Fixture policy: fixed devices and beat series. No clocks or randomness.
 */

import {useEffect, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ChevronDownIcon, PauseIcon, PlayIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'laptop' | 'gpu' | 'cloud' | 'desktop' | 'phone' | 'glasses' | 'rack';
type Place = 'attached' | 'ready' | 'busy' | 'silent';
type CapId = 'shell' | 'browser' | 'docker' | 'gpu' | 'xcode' | 'camera';

const CAPS: Array<{id: CapId; name: string; means: string}> = [
  {id: 'shell', name: 'Shell', means: 'Run commands and edit files'},
  {id: 'browser', name: 'Browser', means: 'Open and drive web pages'},
  {id: 'docker', name: 'Containers', means: 'Build and run images'},
  {id: 'gpu', name: 'GPU', means: 'Train and run models'},
  {id: 'xcode', name: 'Xcode', means: 'Build and test iOS apps'},
  {id: 'camera', name: 'Camera', means: 'See what you point it at'},
];
const capName = (id: CapId) => CAPS.find(cap => cap.id === id)?.name ?? id;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

interface Device {
  id: string;
  name: string;
  kind: Kind;
  os: string;
  place: Place;
  caps: CapId[];
  /** Typical round trip in milliseconds, and how much it wanders. */
  reply: number;
  wander: number;
  /** Beats missed at the end of the series. */
  missed: number;
  load: Array<[string, number]>;
  facts: Array<[string, string]>;
  /** The other session holding this device. */
  holder?: string;
}

const SESSION = 'Fix checkout flake';

const DEVICES: Device[] = [
  {
    id: 'mbp',
    name: 'ines-macbook',
    kind: 'laptop',
    os: 'macOS 26.1',
    place: 'attached',
    caps: ['shell', 'browser', 'docker'],
    reply: 18,
    wander: 14,
    missed: 0,
    load: [
      ['CPU', 34],
      ['Memory', 61],
      ['Disk', 48],
    ],
    facts: [
      ['Paired', 'June 30, for 90 days'],
      ['Fern agent', '3.8.1'],
      ['Folder', '~/code/harborline'],
    ],
  },
  {
    id: 'gpu',
    name: 'gpu-box-2',
    kind: 'gpu',
    os: 'Ubuntu 24.04',
    place: 'attached',
    caps: ['shell', 'docker', 'gpu'],
    reply: 8,
    wander: 6,
    missed: 0,
    load: [
      ['CPU', 46],
      ['Memory', 72],
      ['GPU', 91],
    ],
    facts: [
      ['Paired', 'May 12, no end date'],
      ['Fern agent', '3.8.1'],
      ['Hardware', '2 A100 cards, 80 GB each'],
    ],
  },
  {
    id: 'cloud',
    name: 'cloud-7f3a',
    kind: 'cloud',
    os: 'Debian 13',
    place: 'attached',
    caps: ['shell', 'browser'],
    reply: 26,
    wander: 20,
    missed: 0,
    load: [
      ['CPU', 12],
      ['Memory', 28],
      ['Disk', 9],
    ],
    facts: [
      ['Started', 'Today at 8:02 AM'],
      ['Fern agent', '3.8.1'],
      ['Shuts down', 'In 3 hours if idle'],
    ],
  },
  {
    id: 'studio',
    name: 'studio-mac',
    kind: 'desktop',
    os: 'macOS 26.1',
    place: 'ready',
    caps: ['shell', 'xcode'],
    reply: 22,
    wander: 12,
    missed: 0,
    load: [
      ['CPU', 5],
      ['Memory', 38],
      ['Disk', 67],
    ],
    facts: [
      ['Paired', 'July 8, for 90 days'],
      ['Fern agent', '3.8.0, one behind'],
      ['Xcode', '18.2 with iOS 20 simulators'],
    ],
  },
  {
    id: 'pixel',
    name: 'Ines’s Pixel',
    kind: 'phone',
    os: 'Android 17',
    place: 'ready',
    caps: ['camera', 'browser'],
    reply: 62,
    wander: 46,
    missed: 0,
    load: [
      ['CPU', 9],
      ['Memory', 54],
      ['Battery', 82],
    ],
    facts: [
      ['Paired', 'July 2, for 30 days'],
      ['Fern agent', '3.7.4 for Android'],
      ['Network', 'Home Wi-Fi'],
    ],
  },
  {
    id: 'linux',
    name: 'build-linux-1',
    kind: 'rack',
    os: 'Fedora 43',
    place: 'busy',
    caps: ['shell', 'docker'],
    reply: 11,
    wander: 8,
    missed: 0,
    load: [
      ['CPU', 88],
      ['Memory', 79],
      ['Disk', 41],
    ],
    facts: [
      ['Paired', 'March 3, no end date'],
      ['Fern agent', '3.8.1'],
      ['In use since', '9:20 AM'],
    ],
    holder: 'Nightly evals',
  },
  {
    id: 'specs',
    name: 'Ines’s glasses',
    kind: 'glasses',
    os: 'Fern for glasses 2.1',
    place: 'silent',
    caps: ['camera'],
    reply: 74,
    wander: 50,
    missed: 23,
    load: [
      ['CPU', 0],
      ['Memory', 0],
      ['Battery', 6],
    ],
    facts: [
      ['Paired', 'July 11, for 30 days'],
      ['Fern agent', '2.1.0 for glasses'],
      ['Last heard from', '2 minutes ago, battery at 6%'],
    ],
  },
];

const BEATS = 60;

/** A small seeded generator, so every device gets its own steady rhythm. */
function seriesFor(device: Device): number[] {
  let seed = 0;
  for (const letter of device.id) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  return Array.from({length: 180}, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const roll = seed / 4294967296;
    const spike = roll > 0.93 ? 4 : 1;
    return Math.round(device.reply + (roll - 0.4) * device.wander * spike);
  });
}

const PLACES: Array<{id: Place; name: string; note: string}> = [
  {id: 'attached', name: 'Attached', note: \`\${SESSION} is using these\`},
  {
    id: 'ready',
    name: 'Ready to attach',
    note: 'Answering, and no one is using them',
  },
  {id: 'busy', name: 'In use elsewhere', note: 'Another session has these'},
  {
    id: 'silent',
    name: 'Not answering',
    note: 'Turned off, asleep, or out of range',
  },
];

const PAIR_KINDS = {
  mac: {
    name: 'Mac or Linux',
    code: 'curl -fsSL https://fern.dev/pair | sh -s KF7-29M',
    tip: 'Run this in a terminal on the machine you want to add.',
    joins: 'spare-thinkpad',
    os: 'Ubuntu 24.04',
    kind: 'laptop' as Kind,
    caps: ['shell', 'docker', 'browser'] as CapId[],
  },
  windows: {
    name: 'Windows',
    code: 'irm https://fern.dev/pair.ps1 | iex; Fern-Pair KF7-29M',
    tip: 'Run this in PowerShell on the machine you want to add.',
    joins: 'front-desk-pc',
    os: 'Windows 11',
    kind: 'desktop' as Kind,
    caps: ['shell', 'browser'] as CapId[],
  },
  phone: {
    name: 'Phone',
    code: 'KF7-29M',
    tip: 'Open Fern on the phone, choose Pair, and enter this code.',
    joins: 'Test iPhone',
    os: 'iOS 20',
    kind: 'phone' as Kind,
    caps: ['camera', 'browser'] as CapId[],
  },
};
type PairKind = keyof typeof PAIR_KINDS;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 720px)';
const SNUG = '@media (min-width: 720.02px) and (max-width: 980px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#33691E, #A5D67B)',
  '--color-text-accent': 'light-dark(#33691E, #A5D67B)',
  '--color-icon-accent': 'light-dark(#33691E, #A5D67B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #16290B)',
  '--color-accent-muted': 'light-dark(rgba(51, 105, 30, 0.09), rgba(165, 214, 123, 0.13))',
  '--color-background-body': 'light-dark(#F6F7F2, #10120D)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171A13)',
  '--color-background-card': 'light-dark(#FFFFFF, #171A13)',
  '--color-text-secondary': 'light-dark(#5D6354, #A6AD9A)',
  '--color-border': 'light-dark(#E4E7DC, #2A2F23)',
  '--color-border-emphasized': 'light-dark(#C9CEBD, #474E3C)',
  '--fn-beat': 'light-dark(#5E9A3B, #8CC463)',
  '--fn-idle': 'light-dark(#A9B19B, #687159)',
  '--fn-bad': 'light-dark(#B3261E, #FF9C92)',
  '--fn-hot': 'light-dark(#A54A06, #F6B35A)',
  '--fn-track': 'light-dark(#E8EBE0, #2B3024)',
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
    backgroundColor: 'var(--color-background-surface)',
    minHeight: '100%',
  },
  column: {
    boxSizing: 'border-box',
    maxWidth: 1208,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: {default: 26, [PHONE]: 18},
    paddingBlockEnd: 48,
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 26},
    lineHeight: {default: '38px', [PHONE]: '32px'},
    fontWeight: 650,
    letterSpacing: '-0.02em',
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
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // ---- what the session can do ----
  board: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(6, minmax(0, 1fr))',
      [SNUG]: 'repeat(3, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: 1,
    marginBlockStart: 22,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'var(--color-border)',
  },
  cap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    minHeight: {default: 112, [PHONE]: 108},
    padding: 14,
    borderWidth: 0,
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': {
        default: 'var(--color-background-surface)',
        [HOVER]: 'var(--color-background-body)',
      },
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: -3,
  },
  capOut: {
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-secondary)',
  },
  capOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  capGlyph: {
    width: 30,
    height: 30,
    color: 'var(--color-accent)',
    marginBlockEnd: 12,
  },
  capGlyphOut: {color: 'var(--fn-idle)'},
  capName: {fontSize: 15, lineHeight: '20px', fontWeight: 650},
  capWho: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    maxWidth: '100%',
    overflowWrap: 'anywhere',
  },

  // ---- devices ----
  bar: {marginBlockStart: 18},
  ruler: {
    display: {default: 'flex', [PHONE]: 'none'},
    justifyContent: 'space-between',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  pause: {
    display: 'flex',
    justifyContent: 'flex-end',
    gridColumn: {default: '5', [SNUG]: '4', [PHONE]: '2'},
  },
  group: {marginBlockStart: 20},
  groupHead: {
    minHeight: 40,
    marginInline: 0,
    paddingInline: 0,
    paddingBlock: 0,
    borderRadius: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  groupName: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 10,
    gridColumn: {default: '1 / 3', [SNUG]: '1', [PHONE]: '1'},
  },
  groupNameAll: {gridColumn: '1 / -1'},
  h2: {margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 650},
  groupNote: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  list: {listStyle: 'none', margin: 0, padding: 0},
  item: {
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  row: {
    display: 'grid',
    alignItems: 'center',
    columnGap: 18,
    minHeight: 68,
    paddingBlock: {default: 0, [PHONE]: 12},
    rowGap: {default: 0, [PHONE]: 10},
    gridTemplateColumns: {
      default: 'minmax(180px, 1fr) minmax(120px, 0.8fr) minmax(220px, 1.5fr) 62px 104px',
      [SNUG]: 'minmax(170px, 1fr) minmax(180px, 1.3fr) 58px 104px',
      [PHONE]: 'minmax(0, 1fr) auto',
    },
  },
  who: {
    display: 'flex',
    alignItems: 'center',
    gap: 13,
    minWidth: 0,
    minHeight: 48,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {
      default: 'none',
      ':focus-visible': '2px solid var(--color-accent)',
    },
    outlineOffset: 2,
  },
  machine: {
    width: 38,
    height: 38,
    flexShrink: 0,
    color: 'var(--color-text-primary)',
  },
  machineOut: {color: 'var(--fn-idle)'},
  names: {minWidth: 0},
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
  },
  nameText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  chevron: {
    display: 'inline-flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '150ms', [REDUCED]: '0ms'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  sub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  words: {
    display: {default: 'block', [SNUG]: 'none', [PHONE]: 'none'},
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  wordOn: {color: 'var(--color-text-accent)', fontWeight: 600},
  strip: {
    gridColumn: {default: 'auto', [PHONE]: '1 / 2'},
    gridRow: {default: 'auto', [PHONE]: 2},
    minWidth: 0,
  },
  stripSvg: {
    display: 'block',
    width: '100%',
    height: {default: 34, [PHONE]: 28},
  },
  reply: {
    gridColumn: {default: 'auto', [PHONE]: '2 / 3'},
    gridRow: {default: 'auto', [PHONE]: 2},
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'end',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
  },
  replyBad: {color: 'var(--fn-bad)', fontWeight: 600},
  act: {display: 'flex', justifyContent: 'flex-end'},

  // ---- an open row ----
  open: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) minmax(0, 1.15fr) auto',
      [SNUG]: '1fr 1fr',
      [PHONE]: 'minmax(0, 1fr)',
    },
    alignItems: 'start',
    columnGap: 48,
    rowGap: 20,
    paddingBlock: 6,
    paddingBlockEnd: 22,
    paddingInlineStart: {default: 51, [PHONE]: 0},
  },
  meters: {display: 'flex', flexDirection: 'column', gap: 10},
  meter: {
    display: 'grid',
    gridTemplateColumns: '62px minmax(0, 1fr) 40px',
    alignItems: 'center',
    columnGap: 10,
    fontSize: 13,
    lineHeight: '19px',
  },
  meterName: {color: 'var(--color-text-secondary)'},
  meterCells: {
    display: 'grid',
    gridTemplateColumns: 'repeat(20, minmax(0, 1fr))',
    gap: 2,
  },
  cell: {height: 12, borderRadius: 2, backgroundColor: 'var(--fn-track)'},
  cellOn: {backgroundColor: 'var(--fn-beat)'},
  cellHot: {backgroundColor: 'var(--fn-hot)'},
  meterValue: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  facts: {margin: 0, display: 'grid', rowGap: 10},
  fact: {
    display: 'grid',
    gridTemplateColumns: '104px minmax(0, 1fr)',
    columnGap: 12,
    fontSize: 13,
    lineHeight: '19px',
  },
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, overflowWrap: 'anywhere'},
  openActs: {
    display: 'flex',
    gap: 8,
    gridColumn: {default: 'auto', [SNUG]: '1 / -1'},
  },
  rename: {display: 'flex', alignItems: 'center', gap: 6},

  // ---- pairing ----
  // The dialog already pads its edges; the header would pad them twice.
  dialogHead: {
    marginInline: 'calc(-1 * var(--spacing-4))',
    marginBlockStart: -8,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    marginBlockStart: 4,
  },
  tip: {
    margin: 0,
    fontSize: 14,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  wait: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingInline: 14,
    borderRadius: 10,
    backgroundColor: 'var(--color-background-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  bigCode: {
    margin: 0,
    paddingBlock: 18,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-body)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 30,
    lineHeight: '38px',
    letterSpacing: '0.12em',
    textAlign: 'center',
  },
});

// ============= GLYPHS =============

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const SOFT = {fill: 'currentColor', opacity: 0.14} as const;

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round">
        <path d="M14 22.5V7" />
        <path d="M14 18.5c-3.6 0-5.6-1.5-6-4.2 3.6 0 5.6 1.4 6 4.2ZM14 18.5c3.6 0 5.6-1.5 6-4.2-3.6 0-5.6 1.4-6 4.2Z" />
        <path d="M14 12c-2.5 0-3.9-1.1-4.2-3 2.5 0 3.9 1 4.2 3ZM14 12c2.5 0 3.9-1.1 4.2-3-2.5 0-3.9 1-4.2 3Z" />
      </g>
    </svg>
  );
}

/** The machine itself, drawn, so a rack never reads as a laptop. */
function MachineGlyph({kind, isOut}: {kind: Kind; isOut: boolean}) {
  return (
    <svg viewBox="0 0 38 38" aria-hidden="true" {...stylex.props(s.machine, isOut && s.machineOut)}>
      {kind === 'laptop' && (
        <>
          <rect x="7.5" y="8.5" width="23" height="15.5" rx="2" {...SOFT} />
          <rect x="7.5" y="8.5" width="23" height="15.5" rx="2" {...LINE} />
          <path d="M4 28.5h30l-1.4 1.6H5.4L4 28.5Z" {...LINE} />
        </>
      )}
      {kind === 'desktop' && (
        <>
          <rect x="5.5" y="7" width="27" height="17.5" rx="2" {...SOFT} />
          <rect x="5.5" y="7" width="27" height="17.5" rx="2" {...LINE} />
          <path d="M19 24.5v5.5M13 30.5h12" {...LINE} />
        </>
      )}
      {kind === 'gpu' && (
        <>
          <rect x="4.5" y="11" width="29" height="15.5" rx="2.2" {...SOFT} />
          <rect x="4.5" y="11" width="29" height="15.5" rx="2.2" {...LINE} />
          <circle cx="12.5" cy="18.75" r="4" {...LINE} />
          <circle cx="24.5" cy="18.75" r="4" {...LINE} />
          <path d="M12.5 14.75v8M24.5 14.75v8M8.5 26.5v3.5M13 26.5v3.5M17.5 26.5v3.5" {...LINE} />
        </>
      )}
      {kind === 'cloud' && (
        <>
          <path
            d="M11.5 27.5a6 6 0 0 1-.9-11.9 8.6 8.6 0 0 1 16.4-1.4 6.7 6.7 0 0 1-.6 13.3H11.5Z"
            {...SOFT}
          />
          <path
            d="M11.5 27.5a6 6 0 0 1-.9-11.9 8.6 8.6 0 0 1 16.4-1.4 6.7 6.7 0 0 1-.6 13.3H11.5Z"
            {...LINE}
          />
          <path d="m15.5 18.8 2.4 2.2-2.4 2.2M20.5 23.4h3" {...LINE} />
        </>
      )}
      {kind === 'phone' && (
        <>
          <rect x="12" y="4.5" width="14" height="29" rx="3" {...SOFT} />
          <rect x="12" y="4.5" width="14" height="29" rx="3" {...LINE} />
          <path d="M17.2 29.7h3.6" {...LINE} />
        </>
      )}
      {kind === 'glasses' && (
        <>
          <rect x="4" y="15" width="12.5" height="10" rx="4.4" {...SOFT} />
          <rect x="21.5" y="15" width="12.5" height="10" rx="4.4" {...SOFT} />
          <rect x="4" y="15" width="12.5" height="10" rx="4.4" {...LINE} />
          <rect x="21.5" y="15" width="12.5" height="10" rx="4.4" {...LINE} />
          <path d="M16.5 18.4c1.4-1.2 3.6-1.2 5 0M4.4 17l1-4M33.6 17l-1-4" {...LINE} />
        </>
      )}
      {kind === 'rack' && (
        <>
          <rect x="6.5" y="7" width="25" height="10.5" rx="2" {...SOFT} />
          <rect x="6.5" y="7" width="25" height="10.5" rx="2" {...LINE} />
          <rect x="6.5" y="20.5" width="25" height="10.5" rx="2" {...LINE} />
          <path
            d="M11 12.25h.01M15 12.25h.01M11 25.75h.01M15 25.75h.01M22 12.25h5M22 25.75h5"
            {...LINE}
          />
        </>
      )}
    </svg>
  );
}

function CapGlyph({id, isOut}: {id: CapId; isOut: boolean}) {
  return (
    <svg
      viewBox="0 0 30 30"
      aria-hidden="true"
      {...stylex.props(s.capGlyph, isOut && s.capGlyphOut)}>
      {id === 'shell' && (
        <>
          <rect x="3" y="5" width="24" height="20" rx="4" {...SOFT} />
          <rect x="3" y="5" width="24" height="20" rx="4" {...LINE} />
          <path d="m8.5 11.5 3.8 3.5-3.8 3.5M15.5 18.8h5.5" {...LINE} />
        </>
      )}
      {id === 'browser' && (
        <>
          <rect x="3" y="5" width="24" height="20" rx="4" {...SOFT} />
          <rect x="3" y="5" width="24" height="20" rx="4" {...LINE} />
          <path d="M3 11h24M7 8.1h.01M10 8.1h.01M12 14.8l6.4 2.6-2.8 1-1 2.8L12 14.8Z" {...LINE} />
        </>
      )}
      {id === 'docker' && (
        <>
          <path d="M15 3.5 25.5 9v12L15 26.5 4.5 21V9L15 3.5Z" {...SOFT} />
          <path
            d="M15 3.5 25.5 9v12L15 26.5 4.5 21V9L15 3.5ZM4.5 9 15 14.5 25.5 9M15 14.5v12"
            {...LINE}
          />
        </>
      )}
      {id === 'gpu' && (
        <>
          <rect x="7" y="7" width="16" height="16" rx="3" {...SOFT} />
          <rect x="7" y="7" width="16" height="16" rx="3" {...LINE} />
          <rect x="11.8" y="11.8" width="6.4" height="6.4" rx="1.2" {...LINE} />
          <path
            d="M11 3.5V7M15 3.5V7M19 3.5V7M11 23v3.5M15 23v3.5M19 23v3.5M3.5 11H7M3.5 15H7M3.5 19H7M23 11h3.5M23 15h3.5M23 19h3.5"
            {...LINE}
          />
        </>
      )}
      {id === 'xcode' && (
        <>
          <rect x="4" y="4" width="22" height="22" rx="6" {...SOFT} />
          <rect x="4" y="4" width="22" height="22" rx="6" {...LINE} />
          <path d="m10 20 6.3-10.8M13.7 9.2 20 20M8.5 17h7M18.6 17h3" {...LINE} />
        </>
      )}
      {id === 'camera' && (
        <>
          <path
            d="M3.5 11a2.5 2.5 0 0 1 2.5-2.5h3l1.8-3h8.4l1.8 3h3a2.5 2.5 0 0 1 2.5 2.5v11a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 22V11Z"
            {...SOFT}
          />
          <path
            d="M3.5 11a2.5 2.5 0 0 1 2.5-2.5h3l1.8-3h8.4l1.8 3h3a2.5 2.5 0 0 1 2.5 2.5v11a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 22V11Z"
            {...LINE}
          />
          <circle cx="15" cy="16" r="4.6" {...LINE} />
        </>
      )}
    </svg>
  );
}

// ============= PIECES =============

/** One bar per beat: taller is a slower reply, a red dash is no reply. */
function HeartStrip({device, beats}: {device: Device; beats: Array<number | null>}) {
  const color =
    device.place === 'attached' || device.place === 'busy' ? 'var(--fn-beat)' : 'var(--fn-idle)';
  const missed = beats.filter(beat => beat === null).length;
  return (
    <svg
      viewBox="0 0 240 34"
      preserveAspectRatio="none"
      role="img"
      aria-label={
        missed > 0
          ? \`Missed the last \${missed} heartbeats\`
          : \`Answered every heartbeat, about \${device.reply} ms each\`
      }
      {...stylex.props(s.stripSvg)}>
      {beats.map((beat, i) => {
        if (beat === null) {
          return (
            <rect
              key={i}
              x={i * 4}
              y={30.5}
              width={2.6}
              height={3}
              style={{fill: 'var(--fn-bad)'}}
            />
          );
        }
        const height = Math.min(34, 4 + beat * 0.3);
        return (
          <rect
            key={i}
            x={i * 4}
            y={34 - height}
            width={2.6}
            height={height}
            rx={0.8}
            style={{fill: color}}
          />
        );
      })}
    </svg>
  );
}

function Meter({name, value}: {name: string; value: number}) {
  const lit = Math.round(value / 5);
  const isHot = value >= 85 && name !== 'Battery';
  return (
    <div {...stylex.props(s.meter)}>
      <span {...stylex.props(s.meterName)}>{name}</span>
      <span aria-hidden="true" {...stylex.props(s.meterCells)}>
        {Array.from({length: 20}, (_, i) => (
          <span
            key={i}
            {...stylex.props(s.cell, i < lit && s.cellOn, i < lit && isHot && s.cellHot)}
          />
        ))}
      </span>
      <span {...stylex.props(s.meterValue)}>{value}%</span>
    </div>
  );
}

interface DeviceRowProps {
  device: Device;
  beats: Array<number | null>;
  lit: CapId | null;
  isOpen: boolean;
  onToggle: () => void;
  onMove: (place: Place) => void;
  onTake: () => void;
  onForget: () => void;
  onRename: (name: string) => void;
}

function DeviceRow({
  device,
  beats,
  lit,
  isOpen,
  onToggle,
  onMove,
  onTake,
  onForget,
  onRename,
}: DeviceRowProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isSilent = device.place === 'silent';
  const missed = beats.filter(beat => beat === null).length;
  const last = beats[beats.length - 1];
  const save = () => {
    const next = (draft ?? '').trim();
    if (next !== '') onRename(next);
    setDraft(null);
  };
  return (
    <li {...stylex.props(s.item)}>
      <div {...stylex.props(s.row)}>
        <button type="button" aria-expanded={isOpen} {...stylex.props(s.who)} onClick={onToggle}>
          <MachineGlyph kind={device.kind} isOut={isSilent} />
          <span {...stylex.props(s.names)}>
            <span {...stylex.props(s.name)}>
              <span {...stylex.props(s.nameText)}>{device.name}</span>
              <span aria-hidden="true" {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                <Icon icon={ChevronDownIcon} size="xsm" color="inherit" />
              </span>
            </span>
            <span {...stylex.props(s.sub)}>
              {device.holder && device.place === 'busy' ? \`Held by \${device.holder}\` : device.os}
            </span>
          </span>
        </button>
        <span {...stylex.props(s.words)}>
          {device.caps.map((cap, i) => (
            <span key={cap}>
              {i > 0 && ', '}
              <span {...stylex.props(lit === cap && s.wordOn)}>{capName(cap)}</span>
            </span>
          ))}
        </span>
        <span {...stylex.props(s.strip)}>
          <HeartStrip device={device} beats={beats} />
        </span>
        <span {...stylex.props(s.reply, missed > 0 && s.replyBad)}>
          {missed > 0 ? \`\${missed} missed\` : \`\${last} ms\`}
        </span>
        <span {...stylex.props(s.act)}>
          {device.place === 'attached' && (
            <Button label="Detach" size="sm" onClick={() => onMove('ready')} />
          )}
          {device.place === 'ready' && (
            <Button label="Attach" size="sm" variant="primary" onClick={() => onMove('attached')} />
          )}
          {device.place === 'busy' && <Button label="Take over" size="sm" onClick={onTake} />}
          {isSilent && (
            <Button label="Attach" size="sm" isDisabled tooltip="It has to answer first" />
          )}
        </span>
      </div>
      {isOpen && (
        <div {...stylex.props(s.open)}>
          <div {...stylex.props(s.meters)}>
            {device.load.map(([name, value]) => (
              <Meter key={name} name={name} value={value} />
            ))}
          </div>
          <dl {...stylex.props(s.facts)}>
            {device.facts.map(([name, value]) => (
              <div key={name} {...stylex.props(s.fact)}>
                <dt {...stylex.props(s.factName)}>{name}</dt>
                <dd {...stylex.props(s.factValue)}>{value}</dd>
              </div>
            ))}
            <div {...stylex.props(s.fact)}>
              <dt {...stylex.props(s.factName)}>Lets an agent</dt>
              <dd {...stylex.props(s.factValue)}>
                {device.caps
                  .map(cap => lowerFirst(CAPS.find(item => item.id === cap)?.means ?? ''))
                  .join(', ')}
              </dd>
            </div>
          </dl>
          {draft === null ? (
            <div {...stylex.props(s.openActs)}>
              <Button label="Rename" size="sm" onClick={() => setDraft(device.name)} />
              <Button label="Forget" size="sm" variant="ghost" onClick={onForget} />
            </div>
          ) : (
            <div {...stylex.props(s.rename)}>
              <TextInput
                label="Device name"
                isLabelHidden
                size="sm"
                width={150}
                hasAutoFocus
                value={draft}
                onChange={setDraft}
                onEnter={save}
              />
              <Button label="Save" size="sm" variant="primary" onClick={save} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

// ============= PAGE =============

export default function AgentDeviceRegistryTemplate() {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const toast = useToast();
  const [devices, setDevices] = useState(DEVICES);
  const [openId, setOpenId] = useState<string | null>('gpu');
  const [lit, setLit] = useState<CapId | null>(null);
  const [tick, setTick] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [forgetting, setForgetting] = useState<Device | null>(null);
  const [taking, setTaking] = useState<Device | null>(null);
  const [isPairing, setIsPairing] = useState(false);
  const [pairKind, setPairKind] = useState<PairKind>('mac');
  const isRunning = !isPaused && !isStill;

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => setTick(now => now + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const joining = PAIR_KINDS[pairKind];
  const isJoined = devices.some(device => device.id === \`new-\${pairKind}\`);
  useEffect(() => {
    if (!isPairing || isJoined) return undefined;
    // Stands in for the machine running the command and calling home.
    const timer = window.setTimeout(() => {
      const next = PAIR_KINDS[pairKind];
      setDevices(prev => [
        ...prev,
        {
          id: \`new-\${pairKind}\`,
          name: next.joins,
          kind: next.kind,
          os: next.os,
          place: 'ready',
          caps: next.caps,
          reply: 20,
          wander: 14,
          missed: 0,
          load: [
            ['CPU', 7],
            ['Memory', 31],
            ['Disk', 22],
          ],
          facts: [
            ['Paired', 'Just now, for 90 days'],
            ['Fern agent', '3.8.1'],
          ],
        },
      ]);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [isPairing, isJoined, pairKind]);

  const series = useMemo(
    () => new Map(devices.map(device => [device.id, seriesFor(device)])),
    [devices],
  );
  const beatsFor = (device: Device): Array<number | null> => {
    const all = series.get(device.id) ?? [];
    return Array.from({length: BEATS}, (_, i) =>
      device.place === 'silent' && i >= BEATS - device.missed
        ? null
        : device.place === 'silent'
          ? all[i]
          : all[(i + tick) % all.length],
    );
  };

  const attached = devices.filter(device => device.place === 'attached');
  const missing = CAPS.filter(cap => !attached.some(device => device.caps.includes(cap.id)));
  const canHelp = (cap: CapId) =>
    devices.find(device => device.place === 'ready' && device.caps.includes(cap));
  const fix = missing.map(cap => ({cap, device: canHelp(cap.id)})).find(item => item.device);
  const shown = devices.filter(device => lit === null || device.caps.includes(lit));

  const update = (id: string, patch: Partial<Device>) =>
    setDevices(prev => prev.map(item => (item.id === id ? {...item, ...patch} : item)));
  const move = (device: Device, place: Place) => {
    update(device.id, {place, holder: undefined});
    toast({
      body:
        place === 'attached'
          ? \`\${SESSION} can use \${device.name}\`
          : \`\${device.name} is detached and free for other sessions\`,
    });
  };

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
                  Fern
                </Heading>
              </div>
              <Button
                label="Add a device"
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsPairing(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Devices">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.column)}>
                <h1 {...stylex.props(s.h1)}>Devices</h1>
                <p {...stylex.props(s.lead)}>
                  <span {...stylex.props(s.strong)}>{SESSION}</span>
                  {attached.length === 0 ? (
                    ' has nothing attached, so it can only talk. '
                  ) : (
                    <>
                      {' '}
                      is using {attached.length} {attached.length === 1 ? 'device' : 'devices'}
                      .{' '}
                    </>
                  )}
                  {fix?.device
                    ? \`Attach \${fix.device.name} and it can \${lowerFirst(fix.cap.means)} too.\`
                    : missing.length === 0
                      ? 'It can do everything below.'
                      : ''}
                </p>
                <section aria-label="What this session can do" {...stylex.props(s.board)}>
                  {CAPS.map(cap => {
                    const from = attached.filter(device => device.caps.includes(cap.id));
                    const isOut = from.length === 0;
                    const helper = canHelp(cap.id);
                    let who = 'No device has this';
                    if (from.length === 1) who = from[0].name;
                    else if (from.length > 1) who = \`\${from.length} devices\`;
                    else if (helper) who = \`Off. \${helper.name} has it\`;
                    return (
                      <button
                        key={cap.id}
                        type="button"
                        aria-pressed={lit === cap.id}
                        {...stylex.props(s.cap, isOut && s.capOut, lit === cap.id && s.capOn)}
                        onClick={() => setLit(lit === cap.id ? null : cap.id)}>
                        <CapGlyph id={cap.id} isOut={isOut} />
                        <span {...stylex.props(s.capName)}>{cap.name}</span>
                        <span {...stylex.props(s.capWho)}>{who}</span>
                      </button>
                    );
                  })}
                </section>
                {lit !== null && (
                  <div {...stylex.props(s.bar)}>
                    <Button
                      label={\`Showing devices with \${capName(lit)}\`}
                      size="sm"
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={() => setLit(null)}
                    />
                  </div>
                )}
                {shown.length === 0 && (
                  <EmptyState
                    title={\`No device has \${lit ? capName(lit).toLowerCase() : 'this'}\`}
                    description="Pair a machine that does and it will show up here."
                    actions={<Button label="Add a device" onClick={() => setIsPairing(true)} />}
                  />
                )}
                {PLACES.filter(place => shown.some(device => device.place === place.id)).map(
                  (place, index) => {
                    const rows = shown.filter(device => device.place === place.id);
                    return (
                      <section key={place.id} aria-label={place.name} {...stylex.props(s.group)}>
                        <div {...stylex.props(s.row, s.groupHead)}>
                          <div {...stylex.props(s.groupName, index > 0 && s.groupNameAll)}>
                            <h2 {...stylex.props(s.h2)}>{place.name}</h2>
                            <span {...stylex.props(s.groupNote)}>{place.note}</span>
                          </div>
                          {index === 0 && (
                            <>
                              <span aria-hidden="true" {...stylex.props(s.ruler)}>
                                <span>5 minutes ago</span>
                                <span>Now</span>
                              </span>
                              {!isStill && (
                                <span {...stylex.props(s.pause)}>
                                  <IconButton
                                    label={isPaused ? 'Resume heartbeats' : 'Pause heartbeats'}
                                    tooltip={isPaused ? 'Resume heartbeats' : 'Pause heartbeats'}
                                    size="sm"
                                    variant="ghost"
                                    icon={<Icon icon={isPaused ? PlayIcon : PauseIcon} size="sm" />}
                                    onClick={() => setIsPaused(!isPaused)}
                                  />
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        <ul {...stylex.props(s.list)}>
                          {rows.map(device => (
                            <DeviceRow
                              key={device.id}
                              device={device}
                              beats={beatsFor(device)}
                              lit={lit}
                              isOpen={openId === device.id}
                              onToggle={() => setOpenId(openId === device.id ? null : device.id)}
                              onMove={next => move(device, next)}
                              onTake={() => setTaking(device)}
                              onForget={() => setForgetting(device)}
                              onRename={name => update(device.id, {name})}
                            />
                          ))}
                        </ul>
                      </section>
                    );
                  },
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <AlertDialog
        isOpen={taking !== null}
        onOpenChange={isOpen => {
          if (!isOpen) setTaking(null);
        }}
        title={\`Take \${taking?.name ?? ''} from \${taking?.holder ?? ''}?\`}
        description={\`\${taking?.holder ?? 'That session'} pauses at its next step and Tomás gets a note that you took it. Its files stay on the machine.\`}
        actionLabel="Take over"
        onAction={() => {
          if (taking) move(taking, 'attached');
          setTaking(null);
        }}
      />
      <AlertDialog
        isOpen={forgetting !== null}
        onOpenChange={isOpen => {
          if (!isOpen) setForgetting(null);
        }}
        title={\`Forget \${forgetting?.name ?? ''}?\`}
        description="It is signed out of Fern and no session can use it. To bring it back you will need to pair it again."
        actionLabel="Forget"
        actionVariant="destructive"
        onAction={() => {
          if (forgetting) {
            setDevices(prev => prev.filter(device => device.id !== forgetting.id));
            toast({body: \`\${forgetting.name} is signed out\`});
          }
          setForgetting(null);
        }}
      />
      <Dialog isOpen={isPairing} onOpenChange={setIsPairing} width={480}>
        <DialogHeader title="Add a device" xstyle={s.dialogHead} onOpenChange={setIsPairing} />
        <div {...stylex.props(s.form)}>
          <SegmentedControl
            label="Kind of device"
            layout="fill"
            value={pairKind}
            onChange={value => setPairKind(value as PairKind)}>
            {(Object.keys(PAIR_KINDS) as PairKind[]).map(kind => (
              <SegmentedControlItem key={kind} value={kind} label={PAIR_KINDS[kind].name} />
            ))}
          </SegmentedControl>
          <p {...stylex.props(s.tip)}>{joining.tip} The code works for 10 minutes.</p>
          {pairKind === 'phone' ? (
            <p {...stylex.props(s.bigCode)}>{joining.code}</p>
          ) : (
            <CodeBlock code={joining.code} language="bash" size="sm" width="100%" isWrapped />
          )}
          <div role="status" {...stylex.props(s.wait)}>
            {isJoined ? (
              <>
                <span {...stylex.props(s.grow)}>
                  <span {...stylex.props(s.strong)}>{joining.joins}</span> is paired and answering.
                </span>
                <Button
                  label="Attach"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    const device = devices.find(item => item.id === \`new-\${pairKind}\`);
                    if (device) move(device, 'attached');
                    setIsPairing(false);
                  }}
                />
              </>
            ) : (
              <>
                <Spinner size="sm" />
                <span>Waiting for it to call home</span>
              </>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};