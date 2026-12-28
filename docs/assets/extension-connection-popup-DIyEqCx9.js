var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Extension Connection Popup: the toolbar popup that joins a browser to an
 * agent, shown where people meet it, over a page the agent is working on.
 *
 * Frame: a browser window (tab strip, address row, web page) that fills the
 * viewport, with a 368px popup hanging from the extension's toolbar button.
 *
 * The popup and the page are one state. Switching tabs changes which site the
 * popup talks about; access decides whether the agent's cursor and frame are on
 * the page; approving a step presses the real button; the picker closes the
 * popup, outlines page elements, and brings the chosen one back.
 *
 * Responsive contract:
 * - >=760px: the popup floats over the page, under its button.
 * - <760px: the tab strip goes and the popup spans the page's width. It lists
 *   the tabs, so none are lost.
 *
 * Container policy: one popup, divided by hairlines. No cards inside it, except
 * a decision the agent is waiting on.
 *
 * Fixture policy: invented sites and a scripted task. Timers only pace it.
 */

import {createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CameraIcon,
  CheckIcon,
  LockIcon,
  RotateCwIcon,
  SendIcon,
  SquareDashedMousePointerIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Access = 'off' | 'read' | 'control';
type Power = 'on' | 'connecting' | 'off';
type TabId = 'deploys' | 'issue' | 'bank';
type TaskState = 'running' | 'asking' | 'done' | 'stopped';

interface SiteTab {
  id: TabId;
  title: string;
  host: string;
  path: string;
  ink: string;
  letter: string;
}

const TABS: SiteTab[] = [
  {id: 'deploys', title: 'Deploys', host: 'app.harborcloud.dev', path: '/checkout/deploys', ink: '#1E6FD9', letter: 'H'},
  {id: 'issue', title: 'Checkout is down', host: 'tracker.acme.dev', path: '/issues/412', ink: '#7A4FD0', letter: 'T'},
  {id: 'bank', title: 'Accounts', host: 'online.firthbank.com', path: '/accounts', ink: '#0E7A5F', letter: 'F'},
];

const MACHINE = 'mac-studio';
const TASK = 'Fix the failed deploy';

/** What the agent does on the deploys page, and the element it points at. */
const STEPS: {says: string; target: string}[] = [
  {says: 'Reading the deploy that failed', target: 'row-812'},
  {says: 'Found it: STRIPE_KEY is not set', target: 'log-error'},
  {says: 'Set STRIPE_KEY from the vault', target: 'env-stripe'},
];

const ACCESS_WORD: Record<Access, string> = {off: 'Off', read: 'Can read', control: 'Can control'};
const ACCESS_NOTE: Record<Access, string> = {
  off: 'Relay cannot see this site.',
  read: 'Relay can read this site, but not click or type.',
  control: 'Relay can click and type here. It asks before it sends or buys anything.',
};

const DEPLOYS = [
  {id: '812', what: 'Add Apple Pay to checkout', who: 'Lena', when: '4 min ago', took: '41s'},
  {id: '811', what: 'Fix rounding on shipping tax', who: 'Ravi', when: '2 hr ago', took: '1m 58s'},
  {id: '810', what: 'Bump node to 24', who: 'Dana', when: 'Yesterday', took: '2m 04s'},
];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#C01A73, #FF8AC4)',
  '--color-text-accent': 'light-dark(#C01A73, #FF8AC4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #430423)',
  '--color-accent-muted': 'light-dark(rgba(192, 26, 115, 0.08), rgba(255, 138, 196, 0.13))',
  '--color-background-popover': 'light-dark(#FFFFFF, #232226)',
  '--color-text-secondary': 'light-dark(#5D5C66, #A9A8B2)',
  '--ex-frame': 'light-dark(#DAD9E0, #0B0B0D)',
  '--ex-bar': 'light-dark(#F6F5F8, #1D1C20)',
  '--ex-field': 'light-dark(#E9E8ED, #121114)',
  '--ex-web': 'light-dark(#FFFFFF, #161519)',
  '--ex-web-soft': 'light-dark(#F5F5F7, #1F1E23)',
  '--ex-good': 'light-dark(#18794E, #6BD49C)',
  '--ex-bad': 'light-dark(#C8322B, #FF8B80)',
  '--ex-warn': 'light-dark(#9A6200, #F2BE4A)',
  '--ex-warn-wash': 'light-dark(#FFF5E0, #33291A)',
  '--ex-idle': 'light-dark(#B7B5C0, #55535E)',
  '--ex-edge': 'light-dark(rgba(20, 10, 30, 0.10), rgba(255, 255, 255, 0.13))',
} as CSSProperties;

const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const flow = stylex.keyframes({from: {strokeDashoffset: 18}, to: {strokeDashoffset: 0}});
const drop = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-6px) scale(0.98)'}, to: {opacity: 1, transform: 'none'}});
const breathe = stylex.keyframes({'0%': {opacity: 1}, '50%': {opacity: 0.45}, '100%': {opacity: 1}});

const s = stylex.create({
  window: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--ex-frame)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- browser ----
  strip: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'flex-end',
    gap: 2,
    height: 42,
    flexShrink: 0,
    paddingInlineStart: 16,
    paddingInlineEnd: 16,
  },
  lights: {display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'center', marginInlineEnd: 16},
  light: (color: string) => ({width: 12, height: 12, borderRadius: '50%', backgroundColor: color}),
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: 212,
    height: 34,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: '10px 10px 0 0',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  tabOn: {backgroundColor: {default: 'var(--ex-bar)', ':hover': 'var(--ex-bar)'}, color: 'var(--color-text-primary)'},
  tabTitle: {flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tabLive: {width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--color-accent)', flexShrink: 0},
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    height: 48,
    flexShrink: 0,
    paddingInline: 12,
    backgroundColor: 'var(--ex-bar)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  nav: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2},
  address: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexGrow: 1,
    minWidth: 0,
    height: 32,
    marginInline: {default: 8, [PHONE]: 4},
    paddingInline: 14,
    borderRadius: 16,
    backgroundColor: 'var(--ex-field)',
    fontSize: 14,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  addressPath: {marginInlineStart: -8, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis'},
  extension: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  extensionOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  extensionDot: {
    position: 'absolute',
    insetInlineEnd: 3,
    bottom: 3,
    width: 10,
    height: 10,
    boxSizing: 'border-box',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--ex-bar)',
    borderRadius: '50%',
  },
  dotInk: (color: string) => ({backgroundColor: color}),
  favicon: (color: string) => ({backgroundColor: color}),
  faviconBase: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 18,
    borderRadius: 5,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 700,
    flexShrink: 0,
  },

  // ---- web page ----
  web: {position: 'relative', flexGrow: 1, minHeight: 0, backgroundColor: 'var(--ex-web)', overflow: 'hidden'},
  webScroll: {position: 'relative', height: '100%', overflowY: 'auto', overflowX: 'hidden'},
  webBody: {
    position: 'relative',
    maxWidth: 860,
    paddingBlock: {default: 44, [PHONE]: 28},
    paddingInline: {default: 56, [PHONE]: 20},
    fontSize: 15,
    lineHeight: '23px',
  },
  webTitle: {fontSize: {default: 30, [PHONE]: 25}, lineHeight: {default: '37px', [PHONE]: '31px'}, letterSpacing: '-0.02em'},
  webLead: {margin: 0, marginBlockStart: 6, color: 'var(--color-text-secondary)'},
  deploy: {
    display: 'grid',
    gridTemplateColumns: {default: '20px minmax(0, 1fr) 100px 72px', [PHONE]: '20px minmax(0, 1fr)'},
    columnGap: 14,
    alignItems: 'center',
    paddingBlock: 15,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  deployName: {fontWeight: 600},
  soft: {color: 'var(--color-text-secondary)', fontSize: 14},
  softEnd: {color: 'var(--color-text-secondary)', fontSize: 14, textAlign: 'end', display: {default: 'block', [PHONE]: 'none'}},
  log: {
    marginBlockStart: 28,
    paddingBlock: 18,
    paddingInline: 20,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ex-web-soft)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
    overflowWrap: 'anywhere',
  },
  logBad: {color: 'var(--ex-bad)', display: 'inline-block'},
  logGood: {color: 'var(--ex-good)'},
  envRow: {
    display: 'grid',
    gridTemplateColumns: {default: '180px minmax(0, 1fr)', [PHONE]: '130px minmax(0, 1fr)'},
    columnGap: 16,
    paddingBlock: 11,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  subhead: {fontSize: 17, lineHeight: '24px', marginBlockStart: 32, marginBlockEnd: 4},
  webAction: {display: 'inline-block', marginBlockStart: 24},
  comment: {display: 'flex', gap: 14, marginBlockStart: 24},
  commentFace: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 34,
    height: 34,
    borderRadius: '50%',
    backgroundColor: 'var(--ex-web-soft)',
    fontSize: 13,
    fontWeight: 700,
    flexShrink: 0,
  },
  commentText: {margin: 0},
  account: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 20,
    paddingBlock: 18,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  money: {fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  pickable: {
    borderRadius: 6,
    cursor: 'crosshair',
    outline: {default: '1px dashed var(--ex-idle)', ':hover': '2px solid var(--color-accent)', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: {default: 3, ':hover': 3},
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'},
  },
  pickBar: {
    position: 'absolute',
    insetInline: 0,
    bottom: 24,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  pickBarInner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInlineStart: 18,
    paddingInlineEnd: 6,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--ex-edge), 0 12px 32px rgba(0, 0, 0, 0.22)',
    fontSize: 14,
    pointerEvents: 'auto',
  },

  // ---- the agent on the page ----
  agentFrame: {
    position: 'absolute',
    inset: 0,
    boxShadow: 'inset 0 0 0 3px var(--color-accent)',
    pointerEvents: 'none',
  },
  cursor: (x: string, y: string) => ({transform: \`translate(\${x}, \${y})\`}),
  cursorBase: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'flex-start',
    pointerEvents: 'none',
    transitionProperty: {default: 'transform', [REDUCED]: 'none'},
    transitionDuration: '0.6s',
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.1, 1)',
  },
  cursorName: {
    marginBlockStart: 17,
    marginInlineStart: -4,
    paddingInline: 9,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 13,
    lineHeight: '24px',
    fontWeight: 600,
  },

  // ---- popup ----
  popup: {
    position: 'absolute',
    zIndex: 3,
    top: {default: 96, [PHONE]: 54},
    insetInlineEnd: {default: 14, [PHONE]: 8},
    width: {default: 368, [PHONE]: 'calc(100% - 16px)'},
    maxHeight: {default: 'calc(100dvh - 112px)', [PHONE]: 'calc(100dvh - 66px)'},
    overflowY: 'auto',
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--ex-edge), 0 4px 12px rgba(0, 0, 0, 0.10), 0 24px 60px rgba(0, 0, 0, 0.24)',
    transformOrigin: 'top right',
    animationName: {default: drop, [REDUCED]: 'none'},
    animationDuration: '0.16s',
    animationTimingFunction: 'ease-out',
  },
  part: {
    paddingBlock: 16,
    paddingInline: 18,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  head: {display: 'flex', alignItems: 'center', gap: 12, paddingBlockStart: 16, paddingInline: 18},
  headText: {flexGrow: 1, minWidth: 0},
  name: {fontSize: 16, lineHeight: '21px'},
  headNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  bridge: {display: 'block', width: '100%', height: 'auto', paddingInline: 18, boxSizing: 'border-box', marginBlockStart: 16, marginBlockEnd: 14},
  packets: {
    animationName: {default: flow, [REDUCED]: 'none'},
    animationDuration: '0.9s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  packetsBack: {animationDirection: 'reverse'},
  waiting: {
    animationName: {default: breathe, [REDUCED]: 'none'},
    animationDuration: '1s',
    animationIterationCount: 'infinite',
  },
  site: {display: 'flex', alignItems: 'center', gap: 9, marginBlockEnd: 12},
  siteHost: {fontSize: 15, lineHeight: '20px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  note: {margin: 0, marginBlockStart: 10, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  ask: {
    marginBlockStart: 14,
    paddingBlock: 14,
    paddingInline: 14,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--ex-warn-wash)',
  },
  askText: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  askWhy: {margin: 0, marginBlockStart: 2, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  askBar: {display: 'flex', gap: 8, marginBlockStart: 12},
  task: {display: 'flex', alignItems: 'center', gap: 10, marginBlockStart: 14},
  taskText: {flexGrow: 1, minWidth: 0, fontSize: 14, lineHeight: '20px'},
  taskName: {display: 'block', fontWeight: 600},
  taskStep: {display: 'block', color: 'var(--color-text-secondary)', fontSize: 13, lineHeight: '19px'},
  actions: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', paddingBlock: 6, paddingInline: 8},
  action: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 68,
    padding: 4,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': 'var(--color-overlay-hover)'},
    color: {default: 'var(--color-text-primary)', ':disabled': 'var(--color-text-disabled)'},
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  sent: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingBlock: 10,
    paddingInline: 18,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--ex-good)',
    fontWeight: 600,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  others: {margin: 0, paddingBlock: 6, paddingInline: 8, listStyle: 'none', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  other: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: '100%',
    minHeight: 38,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  otherState: {fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  otherAsks: {color: 'var(--ex-warn)', fontWeight: 600},
  offline: {paddingInline: 18, paddingBlockEnd: 18, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', margin: 0},
});

// ============= PIECES =============

function RelayMark({size, isLive}: {size: number; isLive: boolean}) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="36" height="36" rx="10" fill={isLive ? 'var(--color-accent)' : 'var(--ex-idle)'} />
      <g fill="none" stroke={isLive ? 'var(--color-on-accent)' : 'var(--color-background-popover)'} strokeWidth="3" strokeLinecap="round">
        <path d="M15.500 11.500H13a6.500 6.500 0 0 0 0 13h2.500" />
        <path d="M20.500 11.500H23a6.500 6.500 0 0 1 0 13h-2.500" />
        {isLive && <path d="M13.500 18h9" />}
      </g>
    </svg>
  );
}

function Favicon({tab}: {tab: SiteTab}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.faviconBase, s.favicon(tab.ink))}>
      {tab.letter}
    </span>
  );
}

/** The wire from this site, through the browser, to the machine. */
function Bridge({power, access, tab}: {power: Power; access: Access; tab: SiteTab}) {
  const isOn = power === 'on';
  const siteInk = !isOn || access === 'off' ? 'var(--ex-idle)' : 'var(--color-accent)';
  const nodeInk = isOn ? 'var(--color-accent)' : 'var(--ex-idle)';
  const label =
    power === 'off'
      ? \`Not connected to \${MACHINE}\`
      : \`\${tab.host} \${access === 'off' ? 'is blocked' : 'is shared'}, connected to \${MACHINE}\`;
  return (
    <svg viewBox="4 4 324 64" role="img" aria-label={label} {...stylex.props(s.bridge)}>
      <g fill="none" strokeWidth="2" strokeLinecap="round">
        <path d="M40 24H146" stroke={siteInk} opacity="0.3" strokeDasharray={isOn && access !== 'off' ? undefined : '2 7'} />
        <path d="M186 24H292" stroke={nodeInk} opacity="0.3" strokeDasharray={isOn ? undefined : '2 7'} />
        {isOn && access !== 'off' && <path d="M44 24H142" stroke="var(--color-accent)" strokeWidth="3" strokeDasharray="0.100 17.900" {...stylex.props(s.packets)} />}
        {isOn && <path d="M190 24H288" stroke="var(--color-accent)" strokeWidth="3" strokeDasharray="0.100 17.900" {...stylex.props(s.packets, access !== 'control' && s.packetsBack)} />}
      </g>
      {access === 'off' && isOn && (
        <g>
          <circle cx="93" cy="24" r="10" fill="var(--color-background-popover)" />
          <path d="m89 20 8 8m0-8-8 8" stroke="var(--color-text-secondary)" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {/* site */}
      <rect x="4" y="8" width="32" height="32" rx="9" fill={tab.ink} />
      <text x="20" y="30" textAnchor="middle" fontSize="17" fontWeight="700" fill="#FFFFFF">
        {tab.letter}
      </text>
      {/* browser */}
      <g {...stylex.props(power === 'connecting' && s.waiting)}>
        <rect x="150" y="8" width="32" height="32" rx="9" fill={nodeInk} />
        <g fill="none" stroke={isOn ? 'var(--color-on-accent)' : 'var(--color-background-popover)'} strokeWidth="2.600" strokeLinecap="round">
          <path d="M163.500 18.500h-2a5.500 5.500 0 0 0 0 11h2M168.500 18.500h2a5.500 5.500 0 0 1 0 11h-2" />
          {isOn && <path d="M162 24h8" />}
        </g>
      </g>
      {/* machine */}
      <rect x="296" y="8" width="32" height="32" rx="9" fill="var(--color-text-primary)" opacity={isOn ? 1 : 0.35} />
      <g fill="none" stroke="var(--color-background-popover)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">
        <rect x="304.500" y="16" width="15" height="10.500" rx="2" />
        <path d="M302.500 31h19" />
      </g>
      <g fontSize="13" fill="var(--color-text-secondary)">
        <text x="4" y="62">This site</text>
        <text x="166" y="62" textAnchor="middle">Chrome</text>
        <text x="328" y="62" textAnchor="end">{MACHINE}</text>
      </g>
    </svg>
  );
}

interface PickContextValue {
  isPicking: boolean;
  onPick: (name: string) => void;
}
const PickContext = createContext<PickContextValue>({isPicking: false, onPick: () => {}});

/** An element of the web page that the agent can point at and people can pick. */
function Part({id, name, isInline, children}: {id: string; name: string; isInline?: boolean; children: ReactNode}) {
  const {isPicking, onPick} = useContext(PickContext);
  const style: CSSProperties = {display: isInline ? 'inline-block' : 'block'};
  if (!isPicking) {
    return (
      <div data-part={id} style={style}>
        {children}
      </div>
    );
  }
  return (
    <div
      data-part={id}
      role="button"
      tabIndex={0}
      aria-label={\`Pick \${name}\`}
      style={style}
      onClickCapture={event => {
        event.stopPropagation();
        onPick(name);
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') onPick(name);
      }}
      {...stylex.props(s.pickable)}>
      {children}
    </div>
  );
}

function DeployGlyph({state}: {state: 'bad' | 'good' | 'busy'}) {
  if (state === 'busy') {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18" role="img" aria-label="Deploying" {...stylex.props(s.waiting)}>
        <circle cx="9" cy="9" r="6.500" fill="none" stroke="var(--ex-warn)" strokeWidth="3" />
      </svg>
    );
  }
  const isBad = state === 'bad';
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" role="img" aria-label={isBad ? 'Failed' : 'Live'}>
      <circle cx="9" cy="9" r="8" fill={isBad ? 'var(--ex-bad)' : 'var(--ex-good)'} />
      <path d={isBad ? 'm6.300 6.300 5.400 5.400m0-5.400-5.400 5.400' : 'm5.700 9.300 2.300 2.300 4.300-4.800'} fill="none" stroke="var(--ex-web)" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeploysPage({step, isRetried, onRetry}: {step: number; isRetried: boolean; onRetry: () => void}) {
  const hasKey = step >= 2 || isRetried;
  return (
    <div>
      <Heading level={1} xstyle={s.webTitle}>
        {isRetried ? 'Deploy 813 is on its way' : 'Deploy 812 failed'}
      </Heading>
      <p {...stylex.props(s.webLead)}>checkout, production</p>
      <div style={{marginTop: 20}}>
        {DEPLOYS.map(row => (
          <Part key={row.id} id={\`row-\${row.id}\`} name={\`Deploy \${row.id}\`}>
            <div {...stylex.props(s.deploy)}>
              <DeployGlyph state={row.id !== '812' ? 'good' : isRetried ? 'busy' : 'bad'} />
              <span>
                <span {...stylex.props(s.deployName)}>{row.what}</span>{' '}
                <span {...stylex.props(s.soft)}>{row.who}</span>
              </span>
              <span {...stylex.props(s.softEnd)}>{row.id === '812' && isRetried ? 'Now' : row.when}</span>
              <span {...stylex.props(s.softEnd)}>{row.id === '812' && isRetried ? '' : row.took}</span>
            </div>
          </Part>
        ))}
      </div>
      <div {...stylex.props(s.log)}>
        <div>Building checkout from 9f2c1ab</div>
        <div>Starting 4 instances</div>
        {isRetried ? (
          <div {...stylex.props(s.logGood)}>Instance 1 is healthy</div>
        ) : (
          <Part id="log-error" name="Error in the log" isInline>
            <span {...stylex.props(s.logBad)}>Error: STRIPE_KEY is required</span>
          </Part>
        )}
        <div>{isRetried ? 'Waiting for 3 more' : 'Rolled back to 811'}</div>
      </div>
      <Heading level={2} xstyle={s.subhead}>
        Variables
      </Heading>
      <Part id="env-region" name="REGION">
        <div {...stylex.props(s.envRow)}>
          <span>REGION</span>
          <span>us-west-2</span>
        </div>
      </Part>
      <Part id="env-stripe" name="STRIPE_KEY">
        <div {...stylex.props(s.envRow)}>
          <span>STRIPE_KEY</span>
          <span>{hasKey ? '••••••••••••' : <span {...stylex.props(s.logBad)}>not set</span>}</span>
        </div>
      </Part>
      <div {...stylex.props(s.webAction)}>
        <Part id="retry" name="Deploy again button" isInline>
          <Button label={isRetried ? 'Deploying' : 'Deploy again'} variant="secondary" size="lg" isDisabled={isRetried} onClick={onRetry} />
        </Part>
      </div>
    </div>
  );
}

function IssuePage() {
  const comments = [
    {who: 'Ravi', initial: 'R', text: 'Every card payment has failed since 3:38 PM. Orders with store credit still work.'},
    {who: 'Lena', initial: 'L', text: 'That is when my Apple Pay change went out. It rolled back, but the old version is missing the key too.'},
  ];
  return (
    <div>
      <Part id="issue-title" name="Issue title" isInline>
        <Heading level={1} xstyle={s.webTitle}>
          Checkout is down
        </Heading>
      </Part>
      <p {...stylex.props(s.webLead)}>Issue 412, opened by Ravi 9 minutes ago</p>
      {comments.map(comment => (
        <div key={comment.who} {...stylex.props(s.comment)}>
          <span {...stylex.props(s.commentFace)}>{comment.initial}</span>
          <Part id={\`comment-\${comment.who}\`} name={\`\${comment.who}'s comment\`}>
            <span {...stylex.props(s.deployName)}>{comment.who}</span>
            <p {...stylex.props(s.commentText)}>{comment.text}</p>
          </Part>
        </div>
      ))}
    </div>
  );
}

function BankPage() {
  const accounts = [
    ['Everyday', '•• 4410', '$6,204.18'],
    ['Savings', '•• 9923', '$31,870.00'],
    ['Business card', '•• 1077', '$1,412.65'],
  ];
  return (
    <div>
      <Heading level={1} xstyle={s.webTitle}>
        Good evening, Dana
      </Heading>
      <p {...stylex.props(s.webLead)}>You have three accounts with Firth Bank.</p>
      <div style={{marginTop: 20}}>
        {accounts.map(([name, digits, amount]) => (
          <Part key={name} id={\`account-\${name}\`} name={\`\${name} account\`}>
            <div {...stylex.props(s.account)}>
              <span>
                <span {...stylex.props(s.deployName)}>{name}</span> <span {...stylex.props(s.soft)}>{digits}</span>
              </span>
              <span {...stylex.props(s.money)}>{amount}</span>
            </div>
          </Part>
        ))}
      </div>
    </div>
  );
}

/** Follows the element the agent is working on. */
function AgentCursor({target}: {target: string}) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({x: 0, y: 0});
  useLayoutEffect(() => {
    const place = () => {
      const page = ref.current?.parentElement;
      const part = page?.querySelector(\`[data-part="\${target}"]\`);
      if (!page || !part) return;
      const from = page.getBoundingClientRect();
      const box = part.getBoundingClientRect();
      setSpot({
        x: Math.min(box.left - from.left + Math.min(box.width * 0.72, 540), from.width - 110),
        y: box.top - from.top + box.height * 0.62,
      });
    };
    place();
    const watcher = new ResizeObserver(place);
    if (ref.current?.parentElement) watcher.observe(ref.current.parentElement);
    return () => watcher.disconnect();
  }, [target]);
  return (
    <div ref={ref} aria-hidden="true" {...stylex.props(s.cursorBase, s.cursor(\`\${Math.round(spot.x)}px\`, \`\${Math.round(spot.y)}px\`))}>
      <svg width="24" height="26" viewBox="0 0 24 26">
        <path d="M3 2.500 20.500 11l-7.300 2.600L9.800 21z" fill="var(--color-accent)" stroke="var(--ex-web)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span {...stylex.props(s.cursorName)}>Relay</span>
    </div>
  );
}

// ============= PAGE =============

export default function ExtensionConnectionPopup() {
  const [power, setPower] = useState<Power>('on');
  const [tabId, setTabId] = useState<TabId>('deploys');
  const [access, setAccess] = useState<Record<TabId, Access>>({deploys: 'control', issue: 'read', bank: 'off'});
  const [isBankAsking, setIsBankAsking] = useState(true);
  const [step, setStep] = useState(0);
  const [task, setTask] = useState<TaskState>('running');
  const [isRetried, setIsRetried] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [isPicking, setIsPicking] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const tab = TABS.find(t => t.id === tabId)!;
  const isOn = power === 'on';
  const canControl = isOn && access.deploys === 'control';
  const isWorking = canControl && (task === 'running' || task === 'asking');
  const isAgentHere = isWorking && tabId === 'deploys' && !isPicking;

  useEffect(() => {
    if (power !== 'connecting') return undefined;
    const timer = window.setTimeout(() => setPower('on'), 1200);
    return () => window.clearTimeout(timer);
  }, [power]);

  useEffect(() => {
    if (!canControl || task !== 'running') return undefined;
    const timer = window.setTimeout(() => {
      if (step < STEPS.length - 1) setStep(step + 1);
      else setTask('asking');
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [canControl, task, step]);

  useEffect(() => {
    if (sent === null) return undefined;
    const timer = window.setTimeout(() => setSent(null), 3200);
    return () => window.clearTimeout(timer);
  }, [sent]);

  const openTab = (id: TabId) => {
    setTabId(id);
    setIsPicking(false);
    setSent(null);
  };

  const retry = () => {
    setIsRetried(true);
    setTask('done');
  };

  const dotInk = power === 'off' ? 'var(--ex-idle)' : power === 'connecting' ? 'var(--ex-warn)' : 'var(--ex-good)';
  const headNote = {
    on: 'Connected, 24 ms',
    connecting: \`Looking for \${MACHINE}\`,
    off: 'Turned off',
  }[power];

  const popup = (
    <div role="dialog" aria-label="Relay" {...stylex.props(s.popup)}>
      <div {...stylex.props(s.head)}>
        <RelayMark size={36} isLive={isOn} />
        <div {...stylex.props(s.headText)}>
          <Heading level={2} xstyle={s.name}>
            Relay
          </Heading>
          <span {...stylex.props(s.headNote)} aria-live="polite">
            {headNote}
          </span>
        </div>
        <Switch label="Relay is on" isLabelHidden value={power !== 'off'} onChange={isChecked => setPower(isChecked ? 'connecting' : 'off')} />
      </div>
      <Bridge power={power} access={access[tabId]} tab={tab} />

      {!isOn ? (
        <p {...stylex.props(s.offline)}>
          {power === 'off' ? 'No agent can see or touch your tabs. Your choices for each site are kept.' : 'This takes a second or two.'}
        </p>
      ) : (
        <>
          <div {...stylex.props(s.part)}>
            <div {...stylex.props(s.site)}>
              <Favicon tab={tab} />
              <Heading level={3} xstyle={s.siteHost}>
                {tab.host}
              </Heading>
            </div>
            <SegmentedControl
              label={\`What Relay can do on \${tab.host}\`}
              layout="fill"
              value={access[tabId]}
              onChange={value => {
                setAccess({...access, [tabId]: value as Access});
                if (tabId === 'bank') setIsBankAsking(false);
              }}>
              <SegmentedControlItem value="off" label="Off" />
              <SegmentedControlItem value="read" label="Read" />
              <SegmentedControlItem value="control" label="Control" />
            </SegmentedControl>

            {tabId === 'bank' && isBankAsking ? (
              <div {...stylex.props(s.ask)}>
                <p {...stylex.props(s.askText)}>Relay wants to read this site</p>
                <p {...stylex.props(s.askWhy)}>To match invoice 2207 with a payment.</p>
                <div {...stylex.props(s.askBar)}>
                  <Button
                    label="Allow once"
                    variant="primary"
                    onClick={() => {
                      setAccess({...access, bank: 'read'});
                      setIsBankAsking(false);
                    }}
                  />
                  <Button label="Not now" variant="ghost" onClick={() => setIsBankAsking(false)} />
                </div>
              </div>
            ) : isWorking && tabId === 'deploys' && task === 'asking' ? (
              <div {...stylex.props(s.ask)}>
                <p {...stylex.props(s.askText)}>Press “Deploy again”?</p>
                <p {...stylex.props(s.askWhy)}>STRIPE_KEY is set. This goes to production.</p>
                <div {...stylex.props(s.askBar)}>
                  <Button label="Go ahead" variant="primary" onClick={retry} />
                  <Button label="Stop" variant="ghost" onClick={() => setTask('stopped')} />
                </div>
              </div>
            ) : tabId === 'deploys' && access.deploys === 'control' && task !== 'asking' ? (
              <div {...stylex.props(s.task)}>
                <div {...stylex.props(s.taskText)} aria-live="polite">
                  <span {...stylex.props(s.taskName)}>{TASK}</span>
                  <span {...stylex.props(s.taskStep)}>
                    {task === 'running' && STEPS[step].says}
                    {task === 'done' && 'Done. Deploy 813 is going out.'}
                    {task === 'stopped' && 'You stopped it. The tab is yours.'}
                  </span>
                </div>
                {task === 'running' && <Button label="Stop" variant="secondary" onClick={() => setTask('stopped')} />}
                {task === 'stopped' && <Button label="Resume" variant="secondary" onClick={() => setTask('running')} />}
                {task === 'done' && <Icon icon={CheckIcon} size="md" color="success" />}
              </div>
            ) : (
              <p {...stylex.props(s.note)}>{ACCESS_NOTE[access[tabId]]}</p>
            )}
          </div>

          <div {...stylex.props(s.part, s.actions)}>
            {[
              {label: 'Send page', icon: SendIcon, run: () => setSent('Page sent to Relay')},
              {label: 'Pick element', icon: SquareDashedMousePointerIcon, run: () => {
                setIsPicking(true);
                setIsOpen(false);
              }},
              {label: 'Screenshot', icon: CameraIcon, run: () => setSent('Screenshot sent to Relay')},
            ].map(action => (
              <button key={action.label} type="button" disabled={access[tabId] === 'off'} onClick={action.run} {...stylex.props(s.action)}>
                <Icon icon={action.icon} size="md" color="inherit" />
                {action.label}
              </button>
            ))}
          </div>
          {sent !== null && (
            <div {...stylex.props(s.sent)} role="status">
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              {sent}
            </div>
          )}

          <ul {...stylex.props(s.others)} aria-label="Other tabs">
            {TABS.filter(t => t.id !== tabId).map(other => {
              const isAsking = other.id === 'bank' && isBankAsking;
              return (
                <li key={other.id}>
                  <button type="button" onClick={() => openTab(other.id)} {...stylex.props(s.other)}>
                    <Favicon tab={other} />
                    <span {...stylex.props(s.tabTitle)}>{other.title}</span>
                    <span {...stylex.props(s.otherState, isAsking && s.otherAsks)}>{isAsking ? 'Asking to read' : ACCESS_WORD[access[other.id]]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );

  const pick = {
    isPicking,
    onPick: (name: string) => {
      setIsPicking(false);
      setIsOpen(true);
      setSent(\`Sent to Relay: \${name}\`);
    },
  };

  return (
    <div {...stylex.props(s.window)} style={PALETTE}>
      <div {...stylex.props(s.strip)} role="tablist" aria-label="Browser tabs">
        <span aria-hidden="true" {...stylex.props(s.lights)}>
          <span {...stylex.props(s.light('#FF5F57'))} />
          <span {...stylex.props(s.light('#FEBC2E'))} />
          <span {...stylex.props(s.light('#28C840'))} />
        </span>
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tabId} onClick={() => openTab(t.id)} {...stylex.props(s.tab, t.id === tabId && s.tabOn)}>
            <Favicon tab={t} />
            <span {...stylex.props(s.tabTitle)}>{t.title}</span>
            {t.id === 'deploys' && isWorking && <span {...stylex.props(s.tabLive)} role="img" aria-label="Relay is using this tab" />}
          </button>
        ))}
      </div>
      <div {...stylex.props(s.bar)}>
        <div {...stylex.props(s.nav)}>
          <IconButton label="Back" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} isDisabled />
          <IconButton label="Forward" variant="ghost" icon={<Icon icon={ArrowRightIcon} size="sm" />} isDisabled />
          <IconButton
            label="Start the demo again"
            variant="ghost"
            icon={<Icon icon={RotateCwIcon} size="sm" />}
            onClick={() => {
              setStep(0);
              setTask('running');
              setIsRetried(false);
              setIsBankAsking(true);
              setIsPicking(false);
              setAccess({deploys: 'control', issue: 'read', bank: 'off'});
            }}
          />
        </div>
        <div {...stylex.props(s.address)}>
          <Icon icon={LockIcon} size="xsm" color="secondary" />
          <span>{tab.host}</span>
          <span {...stylex.props(s.addressPath)}>{tab.path}</span>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label="Relay extension"
          onClick={() => {
            setIsOpen(!isOpen);
            setIsPicking(false);
          }}
          {...stylex.props(s.extension, isOpen && s.extensionOn)}>
          <RelayMark size={24} isLive={isOn} />
          <span {...stylex.props(s.extensionDot, s.dotInk(isOn && (isBankAsking || (isWorking && task === 'asking')) ? 'var(--ex-warn)' : dotInk))} />
        </button>
      </div>

      <div {...stylex.props(s.web)}>
        <PickContext.Provider value={pick}>
          <div {...stylex.props(s.webScroll)}>
            <div {...stylex.props(s.webBody)}>
              {tabId === 'deploys' && <DeploysPage step={step} isRetried={isRetried} onRetry={retry} />}
              {tabId === 'issue' && <IssuePage />}
              {tabId === 'bank' && <BankPage />}
              {isAgentHere && <AgentCursor target={task === 'asking' ? 'retry' : STEPS[step].target} />}
            </div>
          </div>
        </PickContext.Provider>
        {isAgentHere && <div {...stylex.props(s.agentFrame)} />}
        {isPicking && (
          <div {...stylex.props(s.pickBar)}>
            <div {...stylex.props(s.pickBarInner)}>
              Pick something for Relay to look at
              <IconButton
                label="Cancel"
                variant="ghost"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => {
                  setIsPicking(false);
                  setIsOpen(true);
                }}
              />
            </div>
          </div>
        )}
      </div>
      {isOpen && popup}
    </div>
  );
}
`;export{e as default};