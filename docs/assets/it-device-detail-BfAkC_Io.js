var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Device Detail & Remote Actions: one person's laptop, what is wrong with it, and what IT can
 * do to it from here.
 *
 * The drawn laptop is the status display. Locking it puts your message on its screen,
 * restarting it goes dark and comes back, erasing it fills a bar and ends at the setup screen.
 * A laptop that is asleep queues the order instead, and says so.
 *
 * Frame: LayoutHeader (mark, title) | stage with the laptop and four remote actions |
 * details (LayoutPanel end, 460px): health checks, storage, about, history.
 *
 * Erasing asks for the asset tag. Locking asks what the screen should say.
 *
 * Responsive contract:
 * - >=1000px: stage and details side by side, details scroll on their own.
 * - <1000px: one scrolling column, laptop first, details below.
 *
 * Container policy: hairline rows under plain section headings, no cards.
 * Fixture policy: two fixed laptops, clock frozen at Fri, Jul 3 2026, 9:30 AM. The laptops are
 * drawn in SVG. No randomness or network assets.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  LockIcon,
  LockOpenIcon,
  RotateCwIcon,
  Trash2Icon,
  TriangleAlertIcon,
  Volume2Icon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type DeviceId = 'mac' | 'thinkpad';

interface Check {
  id: string;
  name: string;
  good: string;
  /** Present when the check fails right now. */
  bad?: string;
}
interface Slice {
  name: string;
  gb: number;
  color: string;
}
interface Event {
  when: string;
  text: string;
}
interface Device {
  id: DeviceId;
  name: string;
  tag: string;
  isAwake: boolean;
  seen: string;
  checks: Check[];
  disk: number;
  slices: Slice[];
  facts: [string, string][];
  warranty: {left: string; until: string; used: number};
  events: Event[];
}

const DEVICES: Record<DeviceId, Device> = {
  mac: {
    id: 'mac',
    name: 'MacBook Pro 16',
    tag: 'KL-0147',
    isAwake: true,
    seen: 'Online now, San Francisco office',
    checks: [
      {id: 'agent', name: 'Security agent', good: 'Version 25.1, up to date', bad: 'Version 24.2. The oldest we allow is 25.1.'},
      {id: 'disk', name: 'Disk encryption', good: 'On. We hold the recovery key.'},
      {id: 'os', name: 'macOS', good: '15.5, the newest version'},
      {id: 'mdm', name: 'Managed by Kestrel', good: 'Checked in 4 minutes ago'},
      {id: 'screen', name: 'Screen lock', good: 'After 5 minutes'},
      {id: 'wall', name: 'Firewall', good: 'On'},
    ],
    disk: 1000,
    slices: [
      {name: 'Code', gb: 284, color: 'var(--dd-a)'},
      {name: 'Apps', gb: 146, color: 'var(--dd-b)'},
      {name: 'Files', gb: 121, color: 'var(--dd-c)'},
      {name: 'System', gb: 61, color: 'var(--dd-d)'},
    ],
    facts: [
      ['Chip', 'Apple M4 Pro'],
      ['Memory', '48 GB'],
      ['Serial number', 'C02XK9AKMD6R'],
      ['Asset tag', 'KL-0147'],
      ['Battery', '96% health, 118 cycles'],
    ],
    warranty: {left: '2 years, 3 months left', until: 'October 20, 2028', used: 0.24},
    events: [
      {when: 'Jun 27', text: 'Security agent fell behind'},
      {when: 'May 14', text: 'Updated to macOS 15.5'},
      {when: 'Oct 20, 2025', text: 'Given to Marcus Webb'},
      {when: 'Oct 16, 2025', text: 'Arrived from Apple'},
    ],
  },
  thinkpad: {
    id: 'thinkpad',
    name: 'ThinkPad X1',
    tag: 'KL-0093',
    isAwake: false,
    seen: 'Asleep, last seen 9 days ago',
    checks: [
      {id: 'os', name: 'Windows', good: '11, version 25H2', bad: 'Two security updates behind'},
      {id: 'mdm', name: 'Managed by Kestrel', good: 'Checked in just now', bad: 'No check-in for 9 days'},
      {id: 'disk', name: 'Disk encryption', good: 'On. We hold the recovery key.'},
      {id: 'agent', name: 'Security agent', good: 'Version 25.1, up to date'},
      {id: 'screen', name: 'Screen lock', good: 'After 5 minutes'},
      {id: 'wall', name: 'Firewall', good: 'On'},
    ],
    disk: 512,
    slices: [
      {name: 'Code', gb: 92, color: 'var(--dd-a)'},
      {name: 'Apps', gb: 74, color: 'var(--dd-b)'},
      {name: 'Files', gb: 18, color: 'var(--dd-c)'},
      {name: 'System', gb: 48, color: 'var(--dd-d)'},
    ],
    facts: [
      ['Chip', 'Intel Core Ultra 7'],
      ['Memory', '32 GB'],
      ['Serial number', 'PF4K82QX'],
      ['Asset tag', 'KL-0093'],
      ['Battery', '81% health, 402 cycles'],
    ],
    warranty: {left: '2 months left', until: 'September 8, 2026', used: 0.94},
    events: [
      {when: 'Jun 24', text: 'Last seen on the office network'},
      {when: 'Mar 2', text: 'Battery health dropped below 85%'},
      {when: 'Sep 12, 2023', text: 'Given to Marcus Webb for Windows testing'},
      {when: 'Sep 8, 2023', text: 'Arrived from Lenovo'},
    ],
  },
};

type Screen = 'desktop' | 'locked' | 'restarting' | 'erasing' | 'erased';
type Order = 'lock' | 'restart' | 'ring' | 'erase';

const ORDER_TEXT: Record<Order, string> = {
  lock: 'It will lock',
  restart: 'It will restart',
  ring: 'It will play a sound',
  erase: 'It will be erased',
};

const DEFAULT_MESSAGE = 'Please call IT at 555-0142';

// ============= STYLES =============

const PALETTE = {
  '--it-brand': 'light-dark(#0F6E84, #5CC0D6)',
  '--it-soft': 'light-dark(#DCEEF2, #15363F)',
  '--it-ink': 'light-dark(#0A5263, #A4DEEB)',
  '--it-on': 'light-dark(#FFFFFF, #06242C)',
  '--dd-stage': 'light-dark(#DDE8EE, #16191B)',
  '--dd-floor': 'light-dark(#BFD0D9, #050607)',
  '--dd-a': 'light-dark(#0F6E84, #4FB3C9)',
  '--dd-b': 'light-dark(#5B8DD6, #6C9BE0)',
  '--dd-c': 'light-dark(#D79A3C, #D9A24C)',
  '--dd-d': 'light-dark(#98A5AE, #6F7B84)',
} as CSSProperties;

const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 560px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateY(8px)'}, to: {opacity: 1, transform: 'none'}});
const ring = stylex.keyframes({from: {opacity: 0.8, transform: 'scale(.9)'}, to: {opacity: 0, transform: 'scale(1.5)'}});

const s = stylex.create({
  root: {height: '100dvh', overflow: 'hidden', position: 'relative'},
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInline: {default: 20, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  h2: {fontSize: 15, lineHeight: '20px'},

  // ---- stage ----
  frame: {height: {default: '100%', [NARROW]: 'auto'}},
  stage: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    minHeight: {default: '100%', [NARROW]: 0},
    boxSizing: 'border-box',
    padding: {default: 32, [NARROW]: 24, [PHONE]: 16},
    backgroundColor: 'var(--dd-stage)',
  },
  person: {display: 'flex', alignItems: 'center', gap: 12, alignSelf: 'stretch', flexWrap: 'wrap', rowGap: 14},
  personText: {minWidth: 0, flex: 1},
  personName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  shot: {flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 620, paddingBlock: {default: 24, [NARROW]: 28}},
  laptop: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  name: {margin: 0, marginBlockStart: 28, fontSize: {default: 28, [PHONE]: 24}, lineHeight: 1.2, letterSpacing: '-0.02em', textAlign: 'center'},
  seen: {display: 'flex', alignItems: 'center', gap: 7, marginBlockStart: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', textAlign: 'center'},
  dot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0, backgroundColor: 'var(--color-success)'},
  dotOff: {backgroundColor: 'var(--color-text-secondary)'},

  acts: {display: 'flex', gap: {default: 28, [PHONE]: 18}},
  act: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    width: 68,
    padding: 0,
    border: 'none',
    background: 'none',
    font: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-primary)',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    borderRadius: 14,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 4,
  },
  actIcon: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: {default: 'var(--color-background-surface)', [HOVER]: {default: 'var(--color-background-surface)', ':hover': 'var(--color-background-popover)'}},
    boxShadow: 'var(--shadow-low), 0 0 0 1px var(--color-border)',
  },
  actBad: {color: 'var(--color-text-error)'},
  actOn: {backgroundColor: 'var(--it-brand)', color: 'var(--it-on)'},
  wave: {position: 'absolute', inset: 0, borderRadius: 26, boxShadow: 'inset 0 0 0 2px var(--it-brand)', animationName: {default: ring, [CALM]: 'none'}, animationDuration: '1s', animationIterationCount: 'infinite'},

  queued: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBlockEnd: 20,
    paddingBlock: 6,
    paddingInline: '16px 6px',
    borderRadius: 20,
    fontSize: 13,
    lineHeight: '18px',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border)',
  },

  // ---- details ----
  side: {display: 'flex', flexDirection: 'column', gap: 32, padding: {default: 28, [PHONE]: 16}, paddingBlock: {default: 28, [PHONE]: 24}, minHeight: '100%', boxSizing: 'border-box', backgroundColor: 'var(--color-background-surface)'},
  verdict: {margin: 0, fontSize: 22, lineHeight: '28px', letterSpacing: '-0.01em'},
  checks: {margin: 0, marginBlockStart: 10, padding: 0, listStyle: 'none'},
  check: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 56,
    paddingBlock: 8,
    boxSizing: 'border-box',
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  checkName: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  badge: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 11},
  good: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)'},
  bad: {backgroundColor: 'var(--color-warning-muted)', color: 'var(--color-text-warning)'},
  badText: {color: 'var(--color-text-warning)'},

  lineHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12},
  track: {display: 'flex', gap: 2, height: 14, marginBlockStart: 12, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  part: {display: 'block', height: '100%'},
  keys: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 6, marginBlockStart: 10},
  key: {display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  swatch: {width: 10, height: 10, borderRadius: 3},

  facts: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 24, rowGap: 10, margin: 0, marginBlockStart: 12, fontSize: 14, lineHeight: '20px'},
  factKey: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  mono: {fontFamily: 'var(--font-family-code)', fontSize: 13},
  cover: {height: 6, marginBlockStart: 12, borderRadius: 3, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  coverLeft: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--it-brand)'},
  coverLow: {backgroundColor: 'var(--color-warning)'},

  events: {margin: 0, marginBlockStart: 12, padding: 0, listStyle: 'none'},
  event: {position: 'relative', display: 'grid', gridTemplateColumns: '9px minmax(0, 1fr)', columnGap: 14, paddingBlockEnd: 16, fontSize: 14, lineHeight: '20px'},
  eventDot: {width: 9, height: 9, marginBlockStart: 6, borderRadius: 5, backgroundColor: 'var(--color-border-emphasized)'},
  eventNew: {backgroundColor: 'var(--it-brand)'},
  eventLine: {position: 'absolute', insetInlineStart: 4, insetBlockStart: 19, insetBlockEnd: -2, width: 1, backgroundColor: 'var(--color-border)'},

  form: {display: 'flex', flexDirection: 'column', gap: 16},
  text: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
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

// ============= THE LAPTOP =============

const DECK = {top: 344, bottom: 408, inTop: 74, inBottom: 22};

/** A point on the keyboard deck, which leans toward the viewer. u and v run 0 to 1. */
function at(u: number, v: number): string {
  const inset = DECK.inTop + (DECK.inBottom - DECK.inTop) * v;
  const y = DECK.top + (DECK.bottom - DECK.top) * v ** 1.15;
  return \`\${(inset + u * (640 - inset * 2)).toFixed(1)},\${y.toFixed(1)}\`;
}
function patch(u0: number, v0: number, u1: number, v1: number): string {
  return \`M\${at(u0, v0)}L\${at(u1, v0)}L\${at(u1, v1)}L\${at(u0, v1)}Z\`;
}
function keyRows(cols: number): string {
  let d = '';
  for (let row = 0; row < 5; row++) {
    const v = 0.1 + row * 0.105;
    for (let col = 0; col < cols; col++) {
      if (row === 4 && col > 3 && col < 9) continue;
      const u = 0.09 + (col / cols) * 0.82;
      d += patch(u, v, u + 0.82 / cols - 0.007, v + 0.082);
    }
    if (row === 4) d += patch(0.09 + (4 / cols) * 0.82, v, 0.09 + (9 / cols) * 0.82 - 0.007, v + 0.082);
  }
  return d;
}

const SCREEN = {x: 84, y: 24, w: 472, h: 296};

function Wallpaper({id}: {id: DeviceId}) {
  return id === 'mac' ? (
    <>
      <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="url(#dd-sky)" />
      <circle cx="430" cy="120" r="34" fill="#FFE1A8" />
      <path d="M84 230c70-60 130-66 200-20s150 30 272-52v162H84Z" fill="#3F8FA3" />
      <path d="M84 270c90-50 170-30 240-4s150 10 232-34v88H84Z" fill="#22667C" />
      <path d="M84 300c110-32 200-18 300-6 70 8 120-4 172-20v46H84Z" fill="#123E52" />
    </>
  ) : (
    <>
      <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#0D2740" />
      <g fill="none" strokeWidth="26" strokeLinecap="round">
        <path d="M150 340C170 210 250 130 380 120" stroke="#1C5C94" />
        <path d="M196 340c18-96 84-158 200-172" stroke="#2F83C5" />
        <path d="M244 340c14-66 66-112 170-124" stroke="#6BB4E8" />
        <path d="M292 340c10-38 50-66 140-76" stroke="#B9DFF7" />
      </g>
    </>
  );
}

function DesktopChrome({id}: {id: DeviceId}) {
  const dock = ['#F3F6F8', '#3A7BD5', '#E2A03A', '#2BA36B', '#B23A6B', '#30363D', '#4A55B8'];
  return id === 'mac' ? (
    <>
      <rect x="84" y="24" width="472" height="14" fill="#0B2A38" opacity=".35" />
      <text x="548" y="34" textAnchor="end" fontSize="8.5" fill="#FFFFFF">9:30</text>
      <rect x="214" y="290" width="212" height="24" rx="8" fill="#FFFFFF" opacity=".28" />
      {dock.map((color, i) => (
        <rect key={color} x={223 + i * 28.5} y="294" width="16" height="16" rx="4" fill={color} />
      ))}
    </>
  ) : (
    <>
      <rect x="84" y="298" width="472" height="22" fill="#08182A" opacity=".8" />
      {dock.slice(0, 5).map((color, i) => (
        <rect key={color} x={269 + i * 21} y="302" width="14" height="14" rx="3" fill={color} />
      ))}
      <text x="546" y="312" textAnchor="end" fontSize="8.5" fill="#FFFFFF">9:30</text>
    </>
  );
}

function Laptop({id, screen, message, progress, isAwake}: {id: DeviceId; screen: Screen; message: string; progress: number; isAwake: boolean}) {
  const isMac = id === 'mac';
  const isLit = isAwake && (screen === 'desktop' || screen === 'locked');
  const label = !isAwake && screen === 'desktop' ? 'asleep' : screen === 'desktop' ? 'awake' : screen;
  return (
    <svg viewBox="0 0 640 432" role="img" aria-label={\`\${DEVICES[id].name}, \${label}\`} {...stylex.props(s.laptop)}>
      <defs>
        <linearGradient id="dd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7B98B" />
          <stop offset=".6" stopColor="#F3D3B4" />
          <stop offset="1" stopColor="#CFE3E2" />
        </linearGradient>
        <linearGradient id="dd-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={isMac ? '#9EA3A8' : '#26282B'} />
          <stop offset="1" stopColor={isMac ? '#D3D6D9' : '#3A3D41'} />
        </linearGradient>
        <radialGradient id="dd-shade">
          <stop offset="0" stopColor="var(--dd-floor)" />
          <stop offset="1" stopColor="var(--dd-floor)" stopOpacity="0" />
        </radialGradient>
        <clipPath id="dd-screen">
          <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} rx={isMac ? 8 : 2} />
        </clipPath>
      </defs>
      <ellipse cx="320" cy="414" rx="330" ry="18" fill="url(#dd-shade)" />

      <rect x="70" y="8" width="500" height="334" rx={isMac ? 20 : 9} fill={isMac ? '#C4C8CC' : '#3B3E42'} />
      <rect x="73" y="11" width="494" height="329" rx={isMac ? 17 : 7} fill="#0A0B0C" />
      <g clipPath="url(#dd-screen)">
        <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#050607" />
        {isLit && <Wallpaper id={id} />}
        {isLit && screen === 'desktop' && <DesktopChrome id={id} />}
        {isLit && screen === 'locked' && (
          <g fill="#FFFFFF" textAnchor="middle">
            <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#06141B" opacity=".55" />
            <text x="320" y="112" fontSize="52" fontWeight="600" letterSpacing="-2">9:30</text>
            <g transform="translate(300 150)" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round">
              <rect x="6" y="17" width="28" height="21" rx="5" />
              <path d="M12 17v-5a8 8 0 0116 0v5" />
            </g>
            <text x="320" y="220" fontSize="17" fontWeight="600">Locked by Kestrel IT</text>
            <text x="320" y="244" fontSize="15" opacity=".9">{message}</text>
          </g>
        )}
        {(screen === 'restarting' || screen === 'erasing') && (
          <g textAnchor="middle" fill="#FFFFFF">
            <path transform="translate(292 118) scale(2)" d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" />
            <rect x="240" y="206" width="160" height="5" rx="2.5" opacity=".25" />
            <rect x="240" y="206" width={Math.max(5, progress * 1.6)} height="5" rx="2.5" />
            <text x="320" y="238" fontSize="15" opacity=".85">{screen === 'erasing' ? 'Erasing everything' : 'Restarting'}</text>
          </g>
        )}
        {screen === 'erased' && (
          <g textAnchor="middle">
            <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#E9F1F3" />
            <text x="320" y="170" fontSize="46" fontWeight="600" letterSpacing="-1.5" fill="#0F6E84">Hello</text>
            <text x="320" y="200" fontSize="15" fill="#3C5058">Ready for its next owner</text>
          </g>
        )}
      </g>
      {isMac ? (
        <path d="M284 22h72v6a6 6 0 01-6 6h-60a6 6 0 01-6-6Z" fill="#0A0B0C" />
      ) : (
        <text x="540" y="334" textAnchor="end" fontSize="9" fontWeight="600" fill="#9BA0A5">ThinkPad</text>
      )}

      <path d={patch(0, 0, 1, 1)} fill="url(#dd-metal)" />
      <path d={keyRows(14)} fill={isMac ? '#17191B' : '#0C0D0E'} />
      <path d={isMac ? patch(0.32, 0.67, 0.68, 0.96) : patch(0.38, 0.74, 0.62, 0.96)} fill={isMac ? '#BCC0C4' : '#1B1D1F'} stroke={isMac ? '#A6ABB0' : '#4A4E53'} />
      {!isMac && (
        <>
          <path d={patch(0.38, 0.66, 0.62, 0.715)} fill="#1B1D1F" stroke="#C8102E" />
          <circle cx="314" cy="364" r="4" fill="#E0203C" />
        </>
      )}
      <path d="M22 408h596v5a8 8 0 01-8 7H30a8 8 0 01-8-7Z" fill={isMac ? '#A9AEB3' : '#1C1E20'} />
      <path d="M22 408h596v1.5H22Z" fill={isMac ? '#EEF0F1' : '#565B60'} />
    </svg>
  );
}

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--it-brand)" />
      <path d="M3.5 7.5c5.5-.4 9 1.6 10.5 5 1.5-3.4 5-5.4 10.5-5-.7 5.3-3.6 8.6-7.8 9.3L14 22.5l-2.7-5.7C7.1 16.1 4.2 12.8 3.5 7.5Z" fill="var(--it-on)" />
    </svg>
  );
}

function Act({icon: Glyph, label, isBad, isOn, isDisabled, children, onClick}: {icon: LucideIcon; label: string; isBad?: boolean; isOn?: boolean; isDisabled?: boolean; children?: ReactNode; onClick: () => void}) {
  return (
    <button type="button" disabled={isDisabled} onClick={onClick} {...stylex.props(s.act, isBad && s.actBad)}>
      <span {...stylex.props(s.actIcon, isOn && s.actOn)}>
        {children}
        <Glyph size={21} strokeWidth={1.9} aria-hidden="true" />
      </span>
      {label}
    </button>
  );
}

// ============= PAGE =============

interface Live {
  screen: Screen;
  progress: number;
  fixed: string[];
  fixing: string | null;
  queue: Order | null;
  extra: Event[];
}
const FRESH: Live = {screen: 'desktop', progress: 0, fixed: [], fixing: null, queue: null, extra: []};

export default function ItDeviceDetail() {
  const isWide = useMediaQuery('(min-width: 1000px)', true);
  const [id, setId] = useState<DeviceId>('mac');
  const [live, setLive] = useState<Record<DeviceId, Live>>({mac: FRESH, thinkpad: FRESH});
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [isRinging, setIsRinging] = useState(false);
  const [asking, setAsking] = useState<'lock' | 'erase' | null>(null);
  const [typed, setTyped] = useState('');
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  const later = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms));

  const device = DEVICES[id];
  const now = live[id];
  const patchLive = (target: DeviceId, change: (current: Live) => Partial<Live>) =>
    setLive(all => ({...all, [target]: {...all[target], ...change(all[target])}}));
  const note = (target: DeviceId, text: string) => patchLive(target, current => ({extra: [{when: 'Just now', text}, ...current.extra]}));

  const failing = device.checks.filter(check => check.bad != null && !now.fixed.includes(check.id));
  const isBusy = now.screen === 'restarting' || now.screen === 'erasing';
  const isErased = now.screen === 'erased';
  const used = device.slices.reduce((total, slice) => total + slice.gb, 0);
  const isLow = device.warranty.used > 0.9;

  const run = (target: DeviceId, screen: 'restarting' | 'erasing', end: Screen, done: string) => {
    patchLive(target, () => ({screen, progress: 0}));
    for (let step = 1; step <= 10; step++) later(step * 240, () => patchLive(target, () => ({progress: step * 10})));
    later(2700, () => {
      patchLive(target, () => ({screen: end}));
      note(target, done);
    });
  };

  const send = (order: Order) => {
    if (!device.isAwake) {
      patchLive(id, () => ({queue: order}));
      return;
    }
    if (order === 'lock') {
      patchLive(id, () => ({screen: 'locked'}));
      note(id, 'Locked by you');
    } else if (order === 'restart') {
      run(id, 'restarting', 'desktop', 'Restarted by you');
    } else if (order === 'erase') {
      run(id, 'erasing', 'erased', 'Erased by you');
    } else {
      setIsRinging(true);
      later(4000, () => setIsRinging(false));
    }
  };

  const fix = (check: Check) => {
    const target = id;
    patchLive(target, () => ({fixing: check.id}));
    later(1600, () => {
      patchLive(target, current => ({fixing: null, fixed: [...current.fixed, check.id]}));
      note(target, \`\${check.name} updated\`);
      setToast({text: \`\${check.name} is up to date\`});
    });
  };

  const verdict = isBusy
    ? now.screen === 'erasing'
      ? 'Erasing now'
      : 'Restarting now'
    : isErased
    ? 'Erased and ready to hand on'
    : now.screen === 'locked'
      ? 'Locked. No one can use it.'
      : failing.length === 0
        ? 'Nothing to fix'
        : failing.length === 1
          ? 'One thing to fix'
          : \`\${failing.length === 2 ? 'Two' : failing.length} things to fix\`;

  const stage = (
    <div {...stylex.props(s.stage)}>
      <div {...stylex.props(s.person)}>
        <Avatar name="Marcus Webb" size={40} />
        <div {...stylex.props(s.personText)}>
          <div {...stylex.props(s.personName)}>Marcus Webb</div>
          <div {...stylex.props(s.quiet)}>Platform engineering</div>
        </div>
        <SegmentedControl label="Laptop" value={id} onChange={value => setId(value as DeviceId)}>
          <SegmentedControlItem value="mac" label="MacBook" />
          <SegmentedControlItem value="thinkpad" label="ThinkPad" />
        </SegmentedControl>
      </div>

      <div {...stylex.props(s.shot)}>
        <Laptop id={id} screen={now.screen} message={message} progress={now.progress} isAwake={device.isAwake} />
        <Heading level={2} xstyle={s.name}>
          {device.name}
        </Heading>
        <div {...stylex.props(s.seen)}>
          <span {...stylex.props(s.dot, !device.isAwake && s.dotOff)} />
          {device.seen}
        </div>
      </div>

      {now.queue != null && (
        <div role="status" {...stylex.props(s.queued)}>
          {ORDER_TEXT[now.queue]} when it wakes up
          <Button label="Cancel" size="sm" variant="ghost" onClick={() => patchLive(id, () => ({queue: null}))} />
        </div>
      )}
      <div {...stylex.props(s.acts)}>
        {now.screen === 'locked' ? (
          <Act
            icon={LockOpenIcon}
            label="Unlock"
            isOn
            onClick={() => {
              patchLive(id, () => ({screen: 'desktop'}));
              note(id, 'Unlocked by you');
            }}
          />
        ) : (
          <Act icon={LockIcon} label="Lock" isDisabled={isBusy || isErased} onClick={() => setAsking('lock')} />
        )}
        <Act icon={RotateCwIcon} label="Restart" isDisabled={isBusy || isErased} onClick={() => send('restart')} />
        <Act icon={Volume2Icon} label={isRinging ? 'Ringing' : 'Ring'} isOn={isRinging} isDisabled={isBusy || isErased} onClick={() => send('ring')}>
          {isRinging && <span {...stylex.props(s.wave)} />}
        </Act>
        <Act
          icon={Trash2Icon}
          label="Erase"
          isBad
          isDisabled={isBusy || isErased}
          onClick={() => {
            setTyped('');
            setAsking('erase');
          }}
        />
      </div>
    </div>
  );

  const events = [...now.extra, ...device.events];
  const side = (
    <div {...stylex.props(s.side)}>
      <section>
        <Heading level={2} xstyle={s.verdict}>
          {verdict}
        </Heading>
        {!isErased && (
          <ul {...stylex.props(s.checks)}>
            {device.checks.map(check => {
              const isBad = failing.includes(check);
              return (
                <li key={check.id} {...stylex.props(s.check)}>
                  <span {...stylex.props(s.badge, isBad ? s.bad : s.good)}>
                    {isBad ? <TriangleAlertIcon size={13} strokeWidth={2.4} aria-label="Needs fixing" /> : <CheckIcon size={13} strokeWidth={3} aria-label="Good" />}
                  </span>
                  <div>
                    <div {...stylex.props(s.checkName)}>{check.name}</div>
                    <div {...stylex.props(s.quiet, s.num, isBad && s.badText)}>{isBad ? check.bad : check.good}</div>
                  </div>
                  {isBad && device.isAwake && (
                    <Button
                      label="Update"
                      aria-label={\`Update \${check.name}\`}
                      size="sm"
                      variant="primary"
                      isLoading={now.fixing === check.id}
                      isDisabled={now.screen !== 'desktop'}
                      onClick={() => fix(check)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <div {...stylex.props(s.lineHead)}>
          <Heading level={2} xstyle={s.h2}>
            Storage
          </Heading>
          <span {...stylex.props(s.quiet, s.num)}>
            {isErased ? 0 : used} of {device.disk === 1000 ? '1,000' : device.disk} GB
          </span>
        </div>
        <div {...stylex.props(s.track)}>
          {!isErased &&
            device.slices.map(slice => (
              <span key={slice.name} {...stylex.props(s.part)} style={{width: \`\${(slice.gb / device.disk) * 100}%\`, backgroundColor: slice.color}} />
            ))}
        </div>
        {!isErased && (
          <div {...stylex.props(s.keys)}>
            {device.slices.map(slice => (
              <span key={slice.name} {...stylex.props(s.key)}>
                <span {...stylex.props(s.swatch)} style={{backgroundColor: slice.color}} />
                {slice.name} {slice.gb}
              </span>
            ))}
          </div>
        )}
      </section>

      <section>
        <div {...stylex.props(s.lineHead)}>
          <Heading level={2} xstyle={s.h2}>
            Warranty
          </Heading>
          <span {...stylex.props(s.quiet, isLow && s.badText)}>{device.warranty.left}</span>
        </div>
        <div {...stylex.props(s.cover)}>
          <span {...stylex.props(s.coverLeft, isLow && s.coverLow)} style={{width: \`\${(1 - device.warranty.used) * 100}%\`}} />
        </div>
        <dl {...stylex.props(s.facts)}>
          <dt {...stylex.props(s.factKey)}>Covered until</dt>
          <dd {...stylex.props(s.factValue)}>{device.warranty.until}</dd>
          {device.facts.map(([key, value]) => (
            <Fact key={key} name={key} value={value} />
          ))}
        </dl>
      </section>

      <section>
        <Heading level={2} xstyle={s.h2}>
          History
        </Heading>
        <ol {...stylex.props(s.events)}>
          {events.map((event, i) => (
            <li key={\`\${events.length - i}\`} {...stylex.props(s.event)}>
              <span {...stylex.props(s.eventDot, event.when === 'Just now' && s.eventNew)} />
              {i < events.length - 1 && <span {...stylex.props(s.eventLine)} />}
              <div>
                {event.text}
                <div {...stylex.props(s.quiet, s.num)}>{event.when}</div>
              </div>
            </li>
          ))}
        </ol>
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
                Marcus’s laptops
              </Heading>
              <span {...stylex.props(s.gap)} />
              <Avatar name="Tom Okonkwo" size={32} tooltip />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.frame)}>
              {stage}
              {!isWide && side}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={460} padding={0} role="complementary" label="Details">
              {side}
            </LayoutPanel>
          ) : undefined
        }
      />

      <Dialog isOpen={asking === 'lock'} onOpenChange={isOpen => !isOpen && setAsking(null)} width="min(420px, 92vw)">
        <Layout
          height="auto"
          header={<DialogHeader title={\`Lock this \${id === 'mac' ? 'MacBook' : 'ThinkPad'}\`} onOpenChange={() => setAsking(null)} />}
          content={
            <LayoutContent>
              <div {...stylex.props(s.form)}>
                <p {...stylex.props(s.text)}>Marcus is signed out right away. Unsaved work stays on the laptop.</p>
                <TextInput label="Show on the screen" width="100%" value={message} onChange={value => setMessage(value.slice(0, 44))} />
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <div {...stylex.props(s.formEnd)}>
                <Button label="Cancel" variant="ghost" onClick={() => setAsking(null)} />
                <Button
                  label={device.isAwake ? 'Lock now' : 'Lock when it wakes up'}
                  variant="primary"
                  onClick={() => {
                    setAsking(null);
                    send('lock');
                  }}
                />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>

      <Dialog isOpen={asking === 'erase'} onOpenChange={isOpen => !isOpen && setAsking(null)} width="min(420px, 92vw)">
        <Layout
          height="auto"
          header={<DialogHeader title="Erase everything" onOpenChange={() => setAsking(null)} />}
          content={
            <LayoutContent>
              <div {...stylex.props(s.form)}>
                <p {...stylex.props(s.text)}>
                  This deletes {used} GB from Marcus’s {id === 'mac' ? 'MacBook' : 'ThinkPad'} and can’t be undone.
                </p>
                <TextInput label={\`Type \${device.tag} to confirm\`} width="100%" autoComplete="off" value={typed} onChange={setTyped} />
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <div {...stylex.props(s.formEnd)}>
                <Button label="Cancel" variant="ghost" onClick={() => setAsking(null)} />
                <Button
                  label="Erase"
                  variant="destructive"
                  isDisabled={typed.trim().toUpperCase() !== device.tag}
                  onClick={() => {
                    setAsking(null);
                    send('erase');
                  }}
                />
              </div>
            </LayoutFooter>
          }
        />
      </Dialog>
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
  const isCode = name === 'Serial number' || name === 'Asset tag';
  return (
    <>
      <dt {...stylex.props(s.factKey)}>{name}</dt>
      <dd {...stylex.props(s.factValue, isCode && s.mono)}>{value}</dd>
    </>
  );
}
`;export{e as default};