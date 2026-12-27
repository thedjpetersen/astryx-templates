var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons home: the page a work suite opens on.
 *
 * Frame: 60px header with one search field | main column (apps, new, files) |
 * 344px day rail (agenda on an hour grid, storage under it).
 *
 * The parts know about each other. Picking a meeting shows the files for that
 * meeting. A new file lands first in the list. An instant meeting takes the
 * next free half hour. Reading mail lowers the badge, and deleting a big file
 * lowers the storage bar.
 *
 * Interaction contract:
 *   Cmd+K or /          search apps, files, people and things to make
 *   up, down, Enter     move through results and open one
 *   app tile            opens its latest items with one action
 *   agenda block        filters the files to that meeting; again clears it
 *   file card           larger preview where you can rename it
 *
 * Responsive contract:
 *   >=1180px  main column | day rail
 *   <1180px   one column: next meeting, apps, new, files, day, storage
 *   <640px    "New" scrolls sideways; files show two across
 *
 * Fixture policy: fixed on Thursday, July 16 at 9:41 AM. No clock, no network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, PlusIcon, SearchIcon, StarIcon, Trash2Icon, UploadIcon, UserIcon, VideoIcon, XIcon} from 'lucide-react';

// ============= SUITE ART =============

type App = 'docs' | 'sheets' | 'slides' | 'meet' | 'mail' | 'drive';

/** App tiles keep one colour in both themes, like icons on a phone. */
const APP_TILE: Record<App, string> = {
  docs: '#2F6FDE',
  sheets: '#1F8757',
  slides: '#D9730D',
  meet: '#0B7C8B',
  mail: '#CF4038',
  drive: '#6558D3',
};

function AppIcon({app, size}: {app: App; size: number}) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="48" height="48" rx="13" fill={APP_TILE[app]} />
      {app === 'docs' && (
        <g>
          <path d="M14 13 C14 11.3 15.3 10 17 10 L27 10 L34 17 L34 35 C34 36.7 32.7 38 31 38 L17 38 C15.3 38 14 36.7 14 35Z" fill="#FFFFFF" />
          <path d="M27 10 L34 17 L29 17 C27.9 17 27 16.1 27 15Z" fill={APP_TILE[app]} opacity="0.45" />
          <path d="M18.5 23 H29.5 M18.5 28 H29.5 M18.5 33 H25" stroke={APP_TILE[app]} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {app === 'sheets' && (
        <g>
          <rect x="11" y="12" width="26" height="24" rx="4" fill="#FFFFFF" />
          <path d="M11 20 H37 M11 28 H37 M20 12 V36" stroke={APP_TILE[app]} strokeWidth="2.2" />
          <rect x="21.2" y="21.2" width="15" height="5.6" fill={APP_TILE[app]} opacity="0.35" />
        </g>
      )}
      {app === 'slides' && (
        <g>
          <rect x="10" y="13" width="28" height="19" rx="4" fill="#FFFFFF" />
          <path d="M15 27 L21 20.5 L25 24.5 L28 21.5 L33 27Z" fill={APP_TILE[app]} />
          <path d="M20 37 H28" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}
      {app === 'meet' && (
        <g fill="#FFFFFF">
          <rect x="9" y="15" width="19" height="18" rx="5.5" />
          <path d="M30 22 L36.4 17.6 C37.5 16.9 39 17.6 39 19 L39 29 C39 30.4 37.5 31.1 36.4 30.4 L30 26Z" />
        </g>
      )}
      {app === 'mail' && (
        <g>
          <rect x="9.5" y="13.5" width="29" height="21" rx="4.5" fill="#FFFFFF" />
          <path d="M13 18 L22 25.4 C23.2 26.4 24.8 26.4 26 25.4 L35 18" fill="none" stroke={APP_TILE[app]} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {app === 'drive' && (
        <g>
          <path d="M10 17 C10 14.8 11.8 13 14 13 L20 13 L24 17 L34 17 C36.2 17 38 18.8 38 21 L38 24 L10 24Z" fill="#FFFFFF" opacity="0.55" />
          <rect x="10" y="21" width="28" height="15" rx="4" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}

function CommonsMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M3 9.5 C3 5.9 5.9 3 9.5 3 C13.1 3 15 5.4 15 9 L15 15 L9.5 15 C5.9 15 3 13.1 3 9.5Z" fill={APP_TILE.docs} />
      <path d="M29 9.5 C29 5.9 26.1 3 22.5 3 C18.9 3 17 5.4 17 9 L17 15 L22.5 15 C26.1 15 29 13.1 29 9.5Z" fill={APP_TILE.slides} />
      <path d="M3 22.5 C3 26.1 5.9 29 9.5 29 C13.1 29 15 26.6 15 23 L15 17 L9.5 17 C5.9 17 3 18.9 3 22.5Z" fill={APP_TILE.sheets} />
      <path d="M29 22.5 C29 26.1 26.1 29 22.5 29 C18.9 29 17 26.6 17 23 L17 17 L22.5 17 C26.1 17 29 18.9 29 22.5Z" fill={APP_TILE.drive} />
    </svg>
  );
}

type Cover = 'ridge' | 'bars' | 'rings' | 'steps';

type Art =
  | {kind: 'doc'; title: string; lines: string[]}
  | {kind: 'sheet'; rows: string[][]}
  | {kind: 'deck'; title: string; cover: Cover; tone: [back: string, front: string]}
  | {kind: 'pdf'; title: string; lines: string[]}
  | {kind: 'image'; tone: [back: string, front: string]}
  | {kind: 'video'; tone: [back: string, front: string]; length: string};

function CoverShape({cover, front}: {cover: Cover; front: string}) {
  if (cover === 'ridge') {
    return (
      <g fill={front}>
        <path d="M110 200 L200 92 L252 150 L286 118 L340 200Z" opacity="0.5" />
        <path d="M180 200 L268 122 L340 200Z" />
        <circle cx="272" cy="52" r="17" />
      </g>
    );
  }
  if (cover === 'bars') {
    return (
      <g fill={front}>
        {[34, 52, 46, 78, 104].map((h, i) => (
          <rect key={i} x={176 + i * 25} y={176 - h} width="17" height={h} rx="3" opacity={0.45 + i * 0.13} />
        ))}
      </g>
    );
  }
  if (cover === 'rings') {
    return (
      <g fill="none" stroke={front} strokeWidth="11">
        <circle cx="258" cy="120" r="24" />
        <circle cx="258" cy="120" r="50" opacity="0.6" />
        <circle cx="258" cy="120" r="76" opacity="0.3" />
      </g>
    );
  }
  return (
    <g fill={front}>
      {[0, 1, 2, 3].map(i => (
        <rect key={i} x={168 + i * 34} y={156 - i * 32} width="30" height={60 + i * 32} rx="3" opacity={0.4 + i * 0.2} />
      ))}
    </g>
  );
}

/** What the first page looks like. Drawn 320 by 200, cropped from the top. */
function FileArt({art}: {art: Art}) {
  const body = 'var(--font-family-body)';
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true" fontFamily={body} style={{display: 'block', width: '100%', height: '100%'}}>
      {(art.kind === 'doc' || art.kind === 'pdf') && (
        <g>
          <rect width="320" height="200" fill="var(--desk)" />
          <rect x="40" y="20" width="240" height="220" rx="4" fill="var(--paper)" stroke="var(--paper-line)" />
          {art.kind === 'pdf' && <rect x="40" y="20" width="240" height="7" rx="3" fill="#CF4038" />}
          <text x="60" y="52" fontSize="15" fontWeight="700" fill="var(--paper-ink)" fontFamily="var(--font-family-heading)">
            {art.title}
          </text>
          {art.lines.map((line, i) => (
            <text key={i} x="60" y={74 + i * 16} fontSize="10" fill="var(--paper-soft)">
              {line}
            </text>
          ))}
        </g>
      )}
      {art.kind === 'sheet' && (
        <g>
          <rect width="320" height="200" fill="var(--paper)" />
          <rect width="320" height="26" fill="var(--sheet-head)" />
          {[96, 170, 244].map(x => (
            <path key={x} d={\`M\${x} 0 V200\`} stroke="var(--paper-line)" />
          ))}
          {art.rows.map((row, r) => (
            <g key={r}>
              <path d={\`M0 \${26 + r * 25} H320\`} stroke="var(--paper-line)" />
              {row.map((cell, c) => (
                <text key={c} x={c === 0 ? 12 : 96 + c * 74 - 10} y={17 + r * 25} textAnchor={c === 0 ? 'start' : 'end'} fontSize="10.5" fontWeight={r === 0 ? 700 : 400} fill={r === 0 ? 'var(--sheet-ink)' : 'var(--paper-ink)'}>
                  {cell}
                </text>
              ))}
            </g>
          ))}
        </g>
      )}
      {art.kind === 'deck' && (
        <g>
          <rect width="320" height="200" fill={art.tone[0]} />
          <CoverShape cover={art.cover} front={art.tone[1]} />
          <text x="22" y="48" fontSize="22" fontWeight="700" fill="#FFFFFF" fontFamily="var(--font-family-heading)" letterSpacing="-0.4">
            {art.title.split('|').map((part, i) => (
              <tspan key={part} x="22" dy={i === 0 ? 0 : 25}>
                {part}
              </tspan>
            ))}
          </text>
        </g>
      )}
      {(art.kind === 'image' || art.kind === 'video') && (
        <g>
          <rect width="320" height="200" fill={art.tone[0]} />
          <circle cx="232" cy="62" r="24" fill="#FFF3D6" />
          <path d="M0 150 L70 96 L120 134 L190 78 L262 140 L320 104 L320 200 L0 200Z" fill={art.tone[1]} opacity="0.55" />
          <path d="M0 176 C60 146 130 168 190 156 C240 146 290 160 320 150 L320 200 L0 200Z" fill={art.tone[1]} />
        </g>
      )}
      {art.kind === 'video' && (
        <g>
          <circle cx="160" cy="100" r="25" fill="#12181B" opacity="0.78" />
          <path d="M153 88 L172 100 L153 112Z" fill="#FFFFFF" />
          <rect x="266" y="172" width="42" height="18" rx="5" fill="#12181B" opacity="0.78" />
          <text x="287" y="185" fontSize="10.5" fontWeight="600" textAnchor="middle" fill="#FFFFFF">
            {art.length}
          </text>
        </g>
      )}
    </svg>
  );
}

const PAPER = {
  '--paper': 'light-dark(#FFFFFF, #2A2C30)',
  '--paper-ink': 'light-dark(#22292E, #E3E6E9)',
  '--paper-soft': 'light-dark(#5E6C78, #A5ABB2)',
  '--paper-line': 'light-dark(#DFE5EA, #3B3E44)',
  '--desk': 'light-dark(#EAEFF4, #1B1C1F)',
  '--sheet-head': 'light-dark(#DDF1E6, #1F3A2D)',
  '--sheet-ink': 'light-dark(#17633F, #8FDDB4)',
} as CSSProperties;

// ============= FIXTURES =============

const NOW = 9 * 60 + 41;

type FileApp = 'docs' | 'sheets' | 'slides' | 'drive';

interface SuiteFile {
  id: string;
  name: string;
  app: FileApp;
  by: string;
  when: string;
  art: Art;
  isStarred: boolean;
}

const FILES: SuiteFile[] = [
  {
    id: 'brief', name: 'Atlas launch brief', app: 'docs', by: 'Priya', when: '12 min ago', isStarred: true,
    art: {kind: 'doc', title: 'Atlas launch brief', lines: ['Atlas opens to everyone on August 4.', 'Three things have to be true first:', 'payments hold at double traffic, the', 'pricing page is frozen, and the sign up', 'flow passes its accessibility audit.', '', 'Owner: Priya Raman']},
  },
  {
    id: 'load', name: 'Load test results', app: 'sheets', by: 'you', when: 'Yesterday', isStarred: false,
    art: {kind: 'sheet', rows: [['Traffic', 'Pages', 'Payments', 'Failed'], ['0.5×', '180 ms', '0.4 s', '0'], ['1.0×', '220 ms', '0.6 s', '0'], ['1.4×', '310 ms', '1.9 s', '12'], ['1.6×', '340 ms', '24 s', '870'], ['1.8×', '360 ms', '61 s', '4,210'], ['2.0×', '390 ms', '—', '9,600']]},
  },
  {
    id: 'pricing', name: 'Pricing page copy', app: 'docs', by: 'Dana', when: '1 hr ago', isStarred: false,
    art: {kind: 'doc', title: 'Pricing page copy', lines: ['Version 2, short', '', 'Start free. Pay when your team grows.', 'Every plan has every feature.', '', 'Version 1, long', 'Pick the plan that fits your team today']},
  },
  {
    id: 'kickoff', name: 'Atlas kickoff', app: 'slides', by: 'Jonah', when: 'Tuesday', isStarred: true,
    art: {kind: 'deck', title: 'Atlas|kickoff', cover: 'ridge', tone: ['#1F4E5F', '#F2B36B']},
  },
  {
    id: 'beta', name: 'Beta replies', app: 'sheets', by: 'Sofia', when: 'Yesterday', isStarred: false,
    art: {kind: 'sheet', rows: [['Theme', 'Jun', 'Jul', 'Change'], ['Which plan', '38', '61', '+23'], ['Slow imports', '71', '34', '−37'], ['Templates', '22', '28', '+6'], ['Team invites', '19', '17', '−2'], ['Dark mode', '14', '9', '−5'], ['Exports', '8', '11', '+3']]},
  },
  {
    id: 'audit', name: 'Sign up audit notes', app: 'docs', by: 'Sofia', when: 'Monday', isStarred: false,
    art: {kind: 'doc', title: 'Sign up audit notes', lines: ['1. The code field has no label.', '2. Focus jumps to the top after an error.', '3. The plan cards are not reachable', '    with a keyboard.', '', 'Fixed so far: 1 of 3']},
  },
  {
    id: 'team', name: 'Team update, July', app: 'slides', by: 'you', when: 'Monday', isStarred: false,
    art: {kind: 'deck', title: 'Team update|July', cover: 'bars', tone: ['#5A2E4F', '#F0A7A0']},
  },
  {
    id: 'demo', name: 'Import demo', app: 'drive', by: 'Tom', when: 'Jul 9', isStarred: false,
    art: {kind: 'video', tone: ['#9CC4CF', '#2B5866'], length: '2:14'},
  },
];

interface Event {
  id: string;
  title: string;
  start: number;
  end: number;
  /** Empty for time you blocked for yourself. */
  people: string[];
  files: string[];
  isMine?: boolean;
}

const EVENTS: Event[] = [
  {id: 'standup', title: 'Team standup', start: 540, end: 570, people: ['Tom Okafor', 'Jonah Fields'], files: []},
  {id: 'atlas', title: 'Atlas launch check', start: 630, end: 645, people: ['Priya Raman', 'Jonah Fields', 'Dana Whitfield'], files: ['brief', 'load', 'beta']},
  {id: 'copy', title: 'Pricing copy with Dana', start: 690, end: 720, people: ['Dana Whitfield'], files: ['pricing', 'beta']},
  {id: 'focus', title: 'Focus time', start: 780, end: 840, people: [], files: []},
  {id: 'audit', title: 'Sign up audit', start: 870, end: 915, people: ['Sofia Ortiz', 'Tom Okafor'], files: ['audit']},
  {id: 'priya', title: 'Priya and Marcus', start: 960, end: 990, people: ['Priya Raman'], files: ['team', 'brief']},
];

const PEOPLE = [
  {name: 'Priya Raman', role: 'Program lead'},
  {name: 'Sofia Ortiz', role: 'Research'},
  {name: 'Jonah Fields', role: 'Launch manager'},
  {name: 'Dana Whitfield', role: 'Marketing'},
  {name: 'Tom Okafor', role: 'Infrastructure'},
];

interface Mail {
  id: string;
  from: string;
  subject: string;
  isUnread: boolean;
}

const MAIL: Mail[] = [
  {id: 'm1', from: 'Dana Whitfield', subject: 'Two versions of the pricing copy', isUnread: true},
  {id: 'm2', from: 'Tom Okafor', subject: 'Eight workers instead of one', isUnread: true},
  {id: 'm3', from: 'Sofia Ortiz', subject: 'Audit moved to 2:30', isUnread: true},
];

const QUOTA_GB = 50;
const USED: Array<{app: App; label: string; gb: number}> = [
  {app: 'meet', label: 'Recordings', gb: 21.6},
  {app: 'drive', label: 'Uploads', gb: 11.2},
  {app: 'mail', label: 'Mail', gb: 6.4},
  {app: 'slides', label: 'Slides', gb: 3.1},
];

const BIG_FILES: Array<{id: string; name: string; app: App; gb: number}> = [
  {id: 'b1', name: 'All hands, May', app: 'meet', gb: 6.8},
  {id: 'b2', name: 'Customer interviews', app: 'meet', gb: 5.2},
  {id: 'b3', name: 'Raw demo footage', app: 'drive', gb: 4.6},
];

const APPS: Array<{id: App; name: string}> = [
  {id: 'docs', name: 'Docs'},
  {id: 'sheets', name: 'Sheets'},
  {id: 'slides', name: 'Slides'},
  {id: 'meet', name: 'Meet'},
  {id: 'mail', name: 'Mail'},
  {id: 'drive', name: 'Drive'},
];

type MakeId = 'docs' | 'sheets' | 'slides' | 'meet' | 'upload';

const MAKE: Array<{id: MakeId; label: string; search: string}> = [
  {id: 'docs', label: 'Document', search: 'New document'},
  {id: 'sheets', label: 'Spreadsheet', search: 'New spreadsheet'},
  {id: 'slides', label: 'Slides', search: 'New slides'},
  {id: 'meet', label: 'Meeting', search: 'New meeting'},
  {id: 'upload', label: 'Upload', search: 'Upload a file'},
];

const BLANK: Record<'docs' | 'sheets' | 'slides', {name: string; art: Art}> = {
  docs: {name: 'Untitled document', art: {kind: 'doc', title: 'Untitled document', lines: []}},
  sheets: {name: 'Untitled spreadsheet', art: {kind: 'sheet', rows: [['', '', '', '']]}},
  slides: {name: 'Untitled slides', art: {kind: 'deck', title: 'Untitled|slides', cover: 'steps', tone: ['#34495E', '#8FB3C9']}},
};

function timeLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${((hour + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function until(minutes: number): string {
  if (minutes < 60) return \`\${minutes} minutes\`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return \`\${hours} hr\${rest ? \` \${rest} min\` : ''}\`;
}

/** The next half hour on the grid that nothing else is using. */
function freeSlot(events: Event[]): number {
  for (let start = 600; start < 1020; start += 30) {
    if (!events.some(e => start < e.end && start + 30 > e.start)) return start;
  }
  return 1020;
}

// ============= STYLES =============

const VARS = {
  ...PAPER,
  '--home-ink': 'light-dark(#2257B8, #8DB5FF)',
  '--home-on': 'light-dark(#FFFFFF, #0A1B3A)',
  '--home-soft': 'light-dark(rgba(34, 87, 184, 0.1), rgba(141, 181, 255, 0.16))',
  '--home-event': 'light-dark(#E3ECFB, #26344E)',
  '--home-past': 'light-dark(#EEF1F4, #2A2C30)',
  '--home-now': 'light-dark(#D3322B, #FF7A72)',
  '--home-star': 'light-dark(#C98A00, #F5C64A)',
} as CSSProperties;

const HOUR = 58;
const DAY_START = 9;
const DAY_END = 17;

const STACKED = '@media (max-width: 1179px)';
const SNUG = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {
    height: '100dvh',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},

  // ---- header and search ----
  header: {display: 'grid', gridTemplateColumns: {default: '1fr minmax(0, 600px) 1fr', [PHONE]: 'auto minmax(0, 1fr) auto'}, alignItems: 'center', gap: {default: 24, [PHONE]: 12}, height: 60, width: '100%'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem'},
  brandName: {display: {default: 'inline', [PHONE]: 'none'}},
  headerEnd: {display: 'flex', justifyContent: 'flex-end'},
  search: {position: 'relative'},
  searchKey: {position: 'absolute', insetInlineEnd: 8, top: 0, height: 36, display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', pointerEvents: 'none'},
  results: {
    position: 'absolute',
    top: 'calc(100% + 8px)',
    insetInlineStart: {default: 0, [PHONE]: -52},
    insetInlineEnd: {default: 0, [PHONE]: -44},
    zIndex: 20,
    maxHeight: 'min(560px, 75dvh)',
    overflowY: 'auto',
    padding: 8,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  resultGroup: {paddingInline: 10, paddingTop: 10, paddingBottom: 4, fontSize: '0.8125rem', color: 'var(--color-text-secondary)'},
  result: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, paddingInline: 10, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: 'transparent', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', textAlign: 'start', cursor: 'pointer'},
  resultOn: {backgroundColor: 'var(--home-soft)'},
  resultIcon: {display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 8, backgroundColor: 'var(--color-background-muted)', flexShrink: 0},

  // ---- main column ----
  page: {maxWidth: 1080, marginInline: 'auto', paddingInline: {default: 40, [PHONE]: 16}, paddingTop: {default: 32, [PHONE]: 24}, paddingBottom: 48, display: 'flex', flexDirection: 'column', gap: {default: 32, [PHONE]: 28}},
  hero: {display: 'flex', alignItems: {default: 'center', [STACKED]: 'flex-start'}, flexDirection: {default: 'row', [STACKED]: 'column'}, justifyContent: 'space-between', gap: 24},
  day: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: {default: '2.125rem', [PHONE]: '1.75rem'}, lineHeight: 1.12, letterSpacing: '-0.022em'},
  next: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, marginTop: 8, fontSize: '1rem', lineHeight: '24px', color: 'var(--color-text-secondary)'},
  join: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: 12, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--home-ink)', color: 'var(--home-on)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2, flexShrink: 0},

  apps: {display: 'flex', gap: {default: 4, [PHONE]: 0}, justifyContent: {default: 'flex-start', [PHONE]: 'space-between'}, width: {default: 'auto', [PHONE]: '100%'}, marginInline: {default: -10, [PHONE]: -6}},
  app: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: {default: 72, [PHONE]: 58}, paddingBlock: 8, paddingInline: 0, borderWidth: 0, borderRadius: 16, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', lineHeight: '18px', cursor: 'pointer', outline: RING},
  badge: {position: 'absolute', top: 2, insetInlineEnd: {default: 8, [PHONE]: 2}, minWidth: 20, height: 20, paddingInline: 5, borderRadius: 10, backgroundColor: '#D3322B', color: '#FFFFFF', fontSize: '0.75rem', fontWeight: 700, lineHeight: '20px', textAlign: 'center', boxShadow: '0 0 0 2px var(--color-background-surface)', fontVariantNumeric: 'tabular-nums'},
  peek: {width: 300, padding: 8, display: 'flex', flexDirection: 'column'},
  peekRow: {display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44, paddingInline: 10, borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '19px', textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: -2},
  peekFoot: {padding: 6, paddingTop: 8},
  unread: {width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--home-ink)', flexShrink: 0},
  read: {backgroundColor: 'transparent'},

  sectionHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 14, minHeight: 32},
  makes: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [PHONE]: 'none'}, gridAutoFlow: {default: 'row', [PHONE]: 'column'}, gridAutoColumns: {default: 'auto', [PHONE]: '132px'}, gap: 12, overflowX: {default: 'visible', [PHONE]: 'auto'}, marginInline: {default: 0, [PHONE]: -16}, paddingInline: {default: 0, [PHONE]: 16}, scrollbarWidth: 'none'},
  make: {'--lift': {default: '0px', [HOVER]: {default: '0px', ':hover': '-3px'}}, position: 'relative', height: {default: 92, [SNUG]: 108}, padding: 14, overflow: 'hidden', display: 'flex', alignItems: 'flex-end', borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border)', [HOVER]: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}}, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.9375rem', fontWeight: 600, textAlign: 'start', cursor: 'pointer', outline: RING, outlineOffset: 2},
  makeArt: {position: 'absolute', insetInlineEnd: 0, top: 0, width: {default: 92, [SNUG]: 70}, height: {default: 92, [SNUG]: 70}, transitionProperty: 'transform', transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transform: 'translate(var(--lift), var(--lift))'},

  files: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [SNUG]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 16, [PHONE]: 12}, rowGap: 24},
  file: {'--reveal': {default: 0, ':hover': 1, '@media (hover: none)': 1}, position: 'relative', minWidth: 0},
  fileOpen: {display: 'block', width: '100%', aspectRatio: '16 / 10', padding: 0, overflow: 'hidden', borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border)', [HOVER]: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}}, borderRadius: 14, backgroundColor: 'var(--color-background-card)', cursor: 'pointer', outline: RING, outlineOffset: 2},
  fileFoot: {display: 'grid', gridTemplateColumns: {default: '24px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: {default: 10, [PHONE]: 4}, alignItems: 'center', marginTop: 10},
  fileIcon: {display: {default: 'block', [PHONE]: 'none'}},
  fileName: {fontWeight: 600, fontSize: '0.9375rem'},
  star: {position: 'absolute', top: 8, insetInlineEnd: 8, display: 'grid', placeItems: 'center', width: 32, height: 32, borderWidth: 0, borderRadius: '50%', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-secondary)', boxShadow: 'var(--shadow-low)', cursor: 'pointer', outline: RING, outlineOffset: 2, opacity: {default: 'var(--reveal)', ':focus-visible': 1}},
  starOn: {opacity: 1, color: 'var(--home-star)'},
  only: {display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, paddingInline: 12, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--home-soft)', color: 'var(--home-ink)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},

  // ---- day rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 24, padding: {default: 20, [STACKED]: 0}, paddingTop: {default: 28, [STACKED]: 0}},
  grid: {position: 'relative', marginTop: 14},
  gridHeight: (height: number) => ({height}),
  hour: {position: 'absolute', insetInline: 0, height: 1, display: 'flex', alignItems: 'center'},
  top: (top: number) => ({top}),
  hourLabel: {width: 40, flexShrink: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  hourLine: {flexGrow: 1, height: 1, backgroundColor: 'var(--color-border)'},
  event: {
    position: 'absolute',
    insetInlineStart: 48,
    insetInlineEnd: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: 'var(--home-event)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    boxShadow: {default: '0 0 0 2px var(--color-background-surface)', [HOVER]: {default: '0 0 0 2px var(--color-background-surface)', ':hover': '0 0 0 1px var(--home-ink)'}},
  },
  eventTall: {alignItems: 'flex-start', paddingTop: 8},
  eventPast: {backgroundColor: 'var(--home-past)', color: 'var(--color-text-secondary)'},
  eventQuiet: {backgroundColor: 'var(--color-background-surface)', backgroundImage: 'repeating-linear-gradient(135deg, var(--home-past) 0 6px, transparent 6px 12px)', boxShadow: '0 0 0 1px var(--color-border)'},
  eventOn: {backgroundColor: 'var(--home-ink)', color: 'var(--home-on)'},
  eventTime: {fontSize: '0.8125rem', opacity: 0.8, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  nowLine: {position: 'absolute', insetInlineStart: 40, insetInlineEnd: 0, height: 2, backgroundColor: 'var(--home-now)', zIndex: 2, pointerEvents: 'none'},
  nowDot: {position: 'absolute', insetInlineStart: 0, top: -4, width: 10, height: 10, borderRadius: '50%', backgroundColor: 'var(--home-now)'},
  meter: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)', marginBlock: 10},
  meterPart: (width: string, color: string) => ({width, backgroundColor: color}),
  meterAnim: {transitionProperty: 'width', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  legend: {display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 20, rowGap: 4},
  legendRow: {display: 'flex', alignItems: 'center', gap: 8},
  dot: (color: string) => ({backgroundColor: color}),
  dotBase: {width: 8, height: 8, borderRadius: 3, flexShrink: 0},
  spread: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12},
  big: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 40},

  // ---- file dialog ----
  look: {display: 'flex', flexDirection: 'column'},
  lookArt: {width: '100%', aspectRatio: '16 / 10', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  lookBody: {padding: 20, display: 'flex', flexDirection: 'column', gap: 16},
  lookRow: {display: 'flex', alignItems: 'center', gap: 12},
});

// ============= PIECES =============

/** The corner of the thing you are about to make. */
function MakeArt({id}: {id: MakeId}) {
  const tint = id === 'upload' ? APP_TILE.drive : APP_TILE[id];
  return (
    <svg viewBox="0 0 92 92" aria-hidden="true" {...stylex.props(s.makeArt)}>
      {id === 'docs' && (
        <g>
          <path d="M34 22 H70 L86 38 V100 H34Z" fill="var(--paper)" stroke={tint} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M70 22 V38 H86" fill="none" stroke={tint} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M44 50 H74 M44 60 H74 M44 70 H64" stroke={tint} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        </g>
      )}
      {id === 'sheets' && (
        <g>
          <rect x="32" y="22" width="80" height="80" rx="6" fill="var(--paper)" stroke={tint} strokeWidth="2.5" />
          <path d="M32 40 H92 M32 57 H92 M32 74 H92 M53 22 V92 M75 22 V92" stroke={tint} strokeWidth="2.5" />
          <rect x="54.5" y="41.5" width="19" height="14" fill={tint} opacity="0.4" />
        </g>
      )}
      {id === 'slides' && (
        <g>
          <rect x="26" y="28" width="80" height="46" rx="6" fill="var(--paper)" stroke={tint} strokeWidth="2.5" />
          <path d="M34 66 L50 48 L61 60 L70 51 L92 70" fill="none" stroke={tint} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="68" cy="39" r="4" fill={tint} opacity="0.5" />
        </g>
      )}
      {id === 'meet' && (
        <g>
          <rect x="30" y="28" width="44" height="40" rx="12" fill={tint} opacity="0.2" stroke={tint} strokeWidth="2.5" />
          <path d="M80 43 L100 30 V68 L80 54Z" fill={tint} stroke={tint} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M45 48 H59 M52 41 V55" stroke={tint} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {id === 'upload' && (
        <g>
          <path d="M30 56 V68 C30 73 33 76 38 76 H76 C81 76 84 73 84 68 V56" fill="none" stroke={tint} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M57 62 V28 M44 41 L57 28 L70 41" fill="none" stroke={tint} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

interface AppTileProps {
  app: App;
  name: string;
  badge: number;
  children: (close: () => void) => ReactNode;
}

function AppTile({app, name, badge, children}: AppTileProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover label={name} isOpen={isOpen} onOpenChange={setIsOpen} padding={0} placement="below" content={<div {...stylex.props(s.peek)}>{children(() => setIsOpen(false))}</div>}>
      {trigger => (
        <button type="button" {...trigger} aria-label={badge > 0 ? \`\${name}, \${badge} unread\` : name} {...stylex.props(s.app)}>
          <AppIcon app={app} size={44} />
          {name}
          {badge > 0 && <span {...stylex.props(s.badge)}>{badge}</span>}
        </button>
      )}
    </Popover>
  );
}

interface FileCardProps {
  file: SuiteFile;
  onOpen: () => void;
  onStar: () => void;
  onRemove: () => void;
}

function FileCard({file, onOpen, onStar, onRemove}: FileCardProps) {
  return (
    <div {...stylex.props(s.file)}>
      <button type="button" aria-label={\`Open \${file.name}\`} onClick={onOpen} {...stylex.props(s.fileOpen)}>
        <FileArt art={file.art} />
      </button>
      <button type="button" aria-label={file.isStarred ? \`Remove the star from \${file.name}\` : \`Star \${file.name}\`} aria-pressed={file.isStarred} onClick={onStar} {...stylex.props(s.star, file.isStarred && s.starOn)}>
        <Icon icon={StarIcon} size="sm" color="inherit" fill={file.isStarred ? 'currentColor' : 'none'} />
      </button>
      <div {...stylex.props(s.fileFoot)}>
        <span {...stylex.props(s.fileIcon)}>
          <AppIcon app={file.app} size={24} />
        </span>
        <div {...stylex.props(s.grow)}>
          <div title={file.name} {...stylex.props(s.fileName, s.clip)}>
            {file.name}
          </div>
          <div {...stylex.props(s.secondary, s.clip)}>
            {file.when}, {file.by}
          </div>
        </div>
        <MoreMenu
          label={\`More for \${file.name}\`}
          size="sm"
          alignment="end"
          items={[
            {label: 'Open', onClick: onOpen},
            {label: file.isStarred ? 'Remove star' : 'Add star', onClick: onStar},
            {type: 'divider'},
            {label: 'Remove from this list', onClick: onRemove},
          ]}
        />
      </div>
    </div>
  );
}

interface AgendaProps {
  events: Event[];
  picked: string | null;
  onPick: (id: string | null) => void;
}

function Agenda({events, picked, onPick}: AgendaProps) {
  const y = (minutes: number) => ((minutes - DAY_START * 60) / 60) * HOUR;
  const hours = Array.from({length: DAY_END - DAY_START + 1}, (_, i) => DAY_START + i);
  return (
    <div {...stylex.props(s.grid, s.gridHeight((DAY_END - DAY_START) * HOUR + 4))}>
      {hours.map(hour => (
        <div key={hour} aria-hidden="true" {...stylex.props(s.hour, s.top((hour - DAY_START) * HOUR))}>
          <span {...stylex.props(s.hourLabel)}>
            {((hour + 11) % 12) + 1} {hour < 12 ? 'AM' : 'PM'}
          </span>
          <span {...stylex.props(s.hourLine)} />
        </div>
      ))}
      {events.map(event => {
        const height = Math.max(27, y(event.end) - y(event.start) - 2);
        const isPast = event.end <= NOW;
        const isQuiet = event.people.length === 0 && !event.isMine;
        const isOn = picked === event.id;
        return (
          <button
            key={event.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => onPick(isOn ? null : event.id)}
            style={{top: y(event.start) + 1, height}}
            {...stylex.props(s.event, height > 40 && s.eventTall, isPast && s.eventPast, isQuiet && s.eventQuiet, isOn && s.eventOn)}>
            <span {...stylex.props(s.grow, s.clip, s.strong)}>{event.title}</span>
            <span {...stylex.props(s.eventTime)}>{timeLabel(event.start)}</span>
          </button>
        );
      })}
      <div aria-hidden="true" {...stylex.props(s.nowLine, s.top(y(NOW)))}>
        <span {...stylex.props(s.nowDot)} />
      </div>
    </div>
  );
}

interface FileLookProps {
  file: SuiteFile | null;
  onClose: () => void;
  onRename: (name: string) => void;
  onStar: () => void;
}

function FileLook({file, onClose, onRename, onStar}: FileLookProps) {
  return (
    <Dialog isOpen={file !== null} onOpenChange={isOpen => !isOpen && onClose()} width={680} padding={0} purpose="info" aria-label={file?.name ?? 'File'}>
      {file && (
        <div {...stylex.props(s.look)}>
          <div {...stylex.props(s.lookArt)}>
            <FileArt art={file.art} />
          </div>
          <div {...stylex.props(s.lookBody)}>
            <div {...stylex.props(s.lookRow)}>
              <AppIcon app={file.app} size={32} />
              <div {...stylex.props(s.grow)}>
                <TextInput label="File name" isLabelHidden size="lg" value={file.name} onChange={onRename} width="100%" />
              </div>
              <IconButton label={file.isStarred ? 'Remove star' : 'Add star'} variant="ghost" icon={<Icon icon={StarIcon} size="sm" fill={file.isStarred ? 'currentColor' : 'none'} />} onClick={onStar} />
            </div>
            <div {...stylex.props(s.spread)}>
              <span {...stylex.props(s.secondary)}>
                {file.when}, {file.by}
              </span>
              <Button label="Done" variant="primary" onClick={onClose} />
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

// ============= SEARCH =============

interface Result {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: ReactNode;
  run: () => void;
}

function SearchBox({buildResults}: {buildResults: (query: string) => Result[]}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = isOpen ? buildResults(query.trim().toLowerCase()) : [];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement;
      const isCommand = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const isSlash = event.key === '/' && !el.closest('input, textarea');
      if (!isCommand && !isSlash) return;
      event.preventDefault();
      input.current?.focus();
      setIsOpen(true);
    };
    const onDown = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, []);

  const run = (result: Result) => {
    setIsOpen(false);
    setQuery('');
    input.current?.blur();
    result.run();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      input.current?.blur();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setAt(i => (results.length === 0 ? 0 : (i + step + results.length) % results.length));
    } else if (event.key === 'Enter' && results[at]) {
      run(results[at]);
    }
  };

  return (
    <div ref={box} {...stylex.props(s.search)}>
      <TextInput
        ref={input}
        label="Search"
        isLabelHidden
        size="lg"
        width="100%"
        placeholder="Search or make something"
        startIcon={SearchIcon}
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls="home-results"
        aria-activedescendant={results[at] ? \`home-result-\${results[at].id}\` : undefined}
        value={query}
        onFocus={() => setIsOpen(true)}
        onKeyDown={onKeyDown}
        onChange={value => {
          setQuery(value);
          setAt(0);
          setIsOpen(true);
        }}
      />
      {!isOpen && (
        <span {...stylex.props(s.searchKey)}>
          <Kbd keys="mod+k" />
        </span>
      )}
      {isOpen && (
        <div id="home-results" role="listbox" aria-label="Results" {...stylex.props(s.results)}>
          {results.length === 0 && <EmptyState isCompact title={\`Nothing called “\${query.trim()}”\`} description="Try part of a name, or a person." />}
          {results.map((result, i) => (
            <div key={result.id}>
              {(i === 0 || results[i - 1].group !== result.group) && <div {...stylex.props(s.resultGroup)}>{result.group}</div>}
              <button type="button" id={\`home-result-\${result.id}\`} role="option" aria-selected={i === at} tabIndex={-1} onPointerMove={() => setAt(i)} onClick={() => run(result)} {...stylex.props(s.result, i === at && s.resultOn)}>
                {result.icon}
                <span {...stylex.props(s.grow, s.clip)}>{result.label}</span>
                <span {...stylex.props(s.secondary)}>{result.hint}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

function Home() {
  const toast = useToast();
  const isStacked = useMediaQuery('(max-width: 1179px)');
  const [files, setFiles] = useState(FILES);
  const [events, setEvents] = useState(EVENTS);
  const [mail, setMail] = useState(MAIL);
  const [filter, setFilter] = useState('all');
  const [picked, setPicked] = useState<string | null>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const [lookId, setLookId] = useState<string | null>(null);
  const [bigFiles, setBigFiles] = useState(BIG_FILES);
  const [isCleaning, setIsCleaning] = useState(false);
  const [uploadedGb, setUploadedGb] = useState(0);
  const nextId = useRef(1);

  const upcoming = events.filter(e => e.start > NOW && e.people.length > 0).sort((a, b) => a.start - b.start);
  const next = upcoming[0];
  const event = events.find(e => e.id === picked) ?? null;
  const look = files.find(f => f.id === lookId) ?? null;
  const unread = mail.filter(m => m.isUnread).length;

  const usage = useMemo(
    () =>
      USED.map(part => {
        const gone = BIG_FILES.filter(b => b.app === part.app && !bigFiles.includes(b)).reduce((sum, b) => sum + b.gb, 0);
        return {...part, gb: part.gb - gone + (part.app === 'drive' ? uploadedGb : 0)};
      }),
    [bigFiles, uploadedGb],
  );
  const total = usage.reduce((sum, part) => sum + part.gb, 0);

  const shown = files.filter(f => {
    if (event) return event.files.includes(f.id);
    if (filter === 'starred') return f.isStarred;
    return filter === 'all' || f.app === filter;
  });

  const patch = (id: string, change: Partial<SuiteFile>) => setFiles(list => list.map(f => (f.id === id ? {...f, ...change} : f)));
  // A document's heading is its name, so the page art follows a rename.
  const rename = (name: string) => {
    if (!look) return;
    const {art} = look;
    patch(look.id, {name, art: art.kind === 'doc' || (art.kind === 'deck' && look.when === 'Just now') ? {...art, title: name} : art});
  };
  const star = (file: SuiteFile) => patch(file.id, {isStarred: !file.isStarred});
  const remove = (file: SuiteFile) => {
    const before = files;
    setFiles(list => list.filter(f => f.id !== file.id));
    toast({body: \`\${file.name} is off this list\`, endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setFiles(before)} />});
  };

  const make = (id: MakeId) => {
    const key = \`new-\${nextId.current}\`;
    nextId.current += 1;
    if (id === 'meet') {
      const start = freeSlot(events);
      setEvents(list => [...list, {id: key, title: 'New meeting', start, end: start + 30, people: ['Marcus Webb'], files: [], isMine: true}]);
      setPicked(null);
      toast({body: \`Meeting added at \${timeLabel(start)}\`});
      return;
    }
    setPicked(null);
    setFilter('all');
    if (id === 'upload') {
      setFiles(list => [{id: key, name: 'Whiteboard photo', app: 'drive', by: 'you', when: 'Just now', isStarred: false, art: {kind: 'image', tone: ['#F0C9A8', '#8C4F3D']}}, ...list]);
      setUploadedGb(gb => gb + 0.1);
      toast({body: 'Whiteboard photo uploaded'});
      return;
    }
    const blank = BLANK[id];
    setFiles(list => [{id: key, name: blank.name, app: id, by: 'you', when: 'Just now', isStarred: false, art: blank.art}, ...list]);
    setLookId(key);
  };

  const pick = (id: string | null) => {
    setPicked(id);
    if (id) setFilter('all');
  };

  const buildResults = (query: string): Result[] => {
    const has = (text: string) => query === '' || text.toLowerCase().split(/\\s+/).some(word => word.startsWith(query)) || text.toLowerCase().includes(query);
    const fileResults: Result[] = files
      .filter(f => has(f.name) || (query !== '' && has(f.by)))
      .slice(0, query === '' ? 4 : 5)
      .map(f => ({id: f.id, group: query === '' ? 'Recent' : 'Files', label: f.name, hint: \`\${f.when}, \${f.by}\`, icon: <AppIcon app={f.app} size={28} />, run: () => setLookId(f.id)}));
    const makeResults: Result[] = MAKE.filter(m => has(m.search)).map(m => ({
      id: \`make-\${m.id}\`,
      group: 'New',
      label: m.search,
      hint: '',
      icon: (
        <span {...stylex.props(s.resultIcon)}>
          <Icon icon={m.id === 'upload' ? UploadIcon : m.id === 'meet' ? VideoIcon : PlusIcon} size="sm" />
        </span>
      ),
      run: () => make(m.id),
    }));
    const eventResults: Result[] = query === '' ? [] : events.filter(e => has(e.title)).map(e => ({
      id: \`event-\${e.id}\`, group: 'Today', label: e.title, hint: timeLabel(e.start), icon: <AppIcon app="meet" size={28} />, run: () => pick(e.id),
    }));
    const peopleResults: Result[] = query === '' ? [] : PEOPLE.filter(p => has(p.name)).map(p => ({
      id: \`person-\${p.name}\`,
      group: 'People',
      label: p.name,
      hint: p.role,
      icon: (
        <span {...stylex.props(s.resultIcon)}>
          <Icon icon={UserIcon} size="sm" />
        </span>
      ),
      run: () => {
        const theirs = events.find(e => e.people.includes(p.name) && e.start > NOW);
        if (theirs) pick(theirs.id);
      },
    }));
    return [...fileResults, ...eventResults, ...peopleResults, ...makeResults];
  };

  const peekFor = (app: App, close: () => void): ReactNode => {
    if (app === 'mail') {
      return (
        <>
          {mail.map(m => (
            <button key={m.id} type="button" onClick={() => setMail(list => list.map(x => (x.id === m.id ? {...x, isUnread: !x.isUnread} : x)))} {...stylex.props(s.peekRow)}>
              <span {...stylex.props(s.unread, !m.isUnread && s.read)} />
              <span {...stylex.props(s.grow)}>
                <span {...stylex.props(m.isUnread && s.strong)}>{m.from}</span>
                <br />
                <span {...stylex.props(s.secondary)}>{m.subject}</span>
              </span>
            </button>
          ))}
          <div {...stylex.props(s.peekFoot)}>
            <Button label="Mark all as read" variant="secondary" width="100%" isDisabled={unread === 0} onClick={() => setMail(list => list.map(m => ({...m, isUnread: false})))} />
          </div>
        </>
      );
    }
    if (app === 'meet') {
      return (
        <>
          {upcoming.slice(0, 3).map(e => (
            <button key={e.id} type="button" onClick={() => { pick(e.id); close(); }} {...stylex.props(s.peekRow)}>
              <span {...stylex.props(s.grow, s.clip)}>{e.title}</span>
              <span {...stylex.props(s.secondary, s.tabular)}>{timeLabel(e.start)}</span>
            </button>
          ))}
          <div {...stylex.props(s.peekFoot)}>
            <Button label="New meeting" variant="secondary" width="100%" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => { make('meet'); close(); }} />
          </div>
        </>
      );
    }
    const latest = files.filter(f => f.app === app).slice(0, 3);
    const makeId: MakeId = app === 'drive' ? 'upload' : app;
    const action = MAKE.find(m => m.id === makeId)?.search ?? 'New';
    return (
      <>
        {latest.map(f => (
          <button key={f.id} type="button" onClick={() => { close(); setLookId(f.id); }} {...stylex.props(s.peekRow)}>
            <span {...stylex.props(s.grow, s.clip)}>{f.name}</span>
            <span {...stylex.props(s.secondary)}>{f.when}</span>
          </button>
        ))}
        <div {...stylex.props(s.peekFoot)}>
          <Button label={action} variant="secondary" width="100%" icon={<Icon icon={app === 'drive' ? UploadIcon : PlusIcon} size="sm" />} onClick={() => { close(); make(makeId); }} />
        </div>
      </>
    );
  };

  const nextLine = joined ? (
    <>
      You are in {events.find(e => e.id === joined)?.title}.
      <Button label="Leave" variant="secondary" size="sm" onClick={() => setJoined(null)} />
    </>
  ) : next ? (
    <>
      {next.title} starts in {until(next.start - NOW)}
      <button type="button" onClick={() => setJoined(next.id)} {...stylex.props(s.join)}>
        <Icon icon={VideoIcon} size="sm" color="inherit" />
        Join early
      </button>
    </>
  ) : (
    'No more meetings today'
  );

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section aria-label="Today">
        <Heading level={2}>Today</Heading>
        <Agenda events={events} picked={picked} onPick={pick} />
      </section>
      <section aria-label="Storage">
        <div {...stylex.props(s.spread)}>
          <Heading level={2}>Storage</Heading>
          <Button label={isCleaning ? 'Done' : 'Free up space'} variant="ghost" size="sm" onClick={() => setIsCleaning(v => !v)} />
        </div>
        <div role="img" aria-label={\`\${total.toFixed(1)} of \${QUOTA_GB} GB used\`} {...stylex.props(s.meter)}>
          {usage.map(part => (
            <span key={part.app} {...stylex.props(s.meterAnim, s.meterPart(\`\${(part.gb / QUOTA_GB) * 100}%\`, APP_TILE[part.app]))} />
          ))}
        </div>
        <div aria-live="polite" {...stylex.props(s.tabular)} style={{marginBottom: 10}}>
          <span {...stylex.props(s.strong)}>{total.toFixed(1)} GB</span> <span {...stylex.props(s.secondary)}>of {QUOTA_GB} GB used</span>
        </div>
        {isCleaning ? (
          <div>
            {bigFiles.length === 0 && <span {...stylex.props(s.secondary)}>No large files left.</span>}
            {bigFiles.map(big => (
              <div key={big.id} {...stylex.props(s.big)}>
                <AppIcon app={big.app} size={24} />
                <span {...stylex.props(s.grow, s.clip)}>{big.name}</span>
                <span {...stylex.props(s.secondary, s.tabular)}>{big.gb} GB</span>
                <IconButton
                  label={\`Delete \${big.name}\`}
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={Trash2Icon} size="sm" />}
                  onClick={() => {
                    const before = bigFiles;
                    setBigFiles(list => list.filter(b => b.id !== big.id));
                    toast({body: \`\${big.gb} GB freed\`, endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setBigFiles(before)} />});
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <div {...stylex.props(s.legend)}>
            {usage.map(part => (
              <span key={part.app} {...stylex.props(s.legendRow)}>
                <span {...stylex.props(s.dotBase, s.dot(APP_TILE[part.app]))} />
                <span {...stylex.props(s.grow, s.clip)}>{part.label}</span>
                <span {...stylex.props(s.secondary, s.tabular)}>{part.gb.toFixed(1)}</span>
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={60} padding={0} style={{paddingInline: isStacked ? 16 : 20, position: 'relative', zIndex: 10}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <CommonsMark />
                <span {...stylex.props(s.brandName)}>Commons</span>
              </div>
              <SearchBox buildResults={buildResults} />
              <div {...stylex.props(s.headerEnd)}>
                <Avatar name="Marcus Webb" size={32} tooltip="Marcus Webb, marcus@kestrel.co" />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.hero)}>
                <div>
                  <h1 {...stylex.props(s.day)}>Thursday, July 16</h1>
                  <div aria-live="polite" {...stylex.props(s.next)}>
                    {nextLine}
                  </div>
                </div>
                <nav aria-label="Apps" {...stylex.props(s.apps)}>
                  {APPS.map(app => (
                    <AppTile key={app.id} app={app.id} name={app.name} badge={app.id === 'mail' ? unread : 0}>
                      {close => peekFor(app.id, close)}
                    </AppTile>
                  ))}
                </nav>
              </div>

              <section aria-label="New" {...stylex.props(s.makes)}>
                {MAKE.map(item => (
                  <button key={item.id} type="button" aria-label={item.search} onClick={() => make(item.id)} {...stylex.props(s.make)}>
                    <MakeArt id={item.id} />
                    {item.label}
                  </button>
                ))}
              </section>

              <section aria-label="Files">
                <div {...stylex.props(s.sectionHead)}>
                  <Heading level={2}>{event ? 'Files for' : 'Recent files'}</Heading>
                  {event ? (
                    <button type="button" aria-label={\`Stop filtering by \${event.title}\`} onClick={() => setPicked(null)} {...stylex.props(s.only)}>
                      {event.title}
                      <Icon icon={XIcon} size="xsm" color="inherit" />
                    </button>
                  ) : (
                    <>
                      <span {...stylex.props(s.grow)} />
                      <SegmentedControl label="Show" size="sm" value={filter} onChange={setFilter}>
                        <SegmentedControlItem value="all" label="All" />
                        <SegmentedControlItem value="docs" label="Docs" />
                        <SegmentedControlItem value="sheets" label="Sheets" />
                        <SegmentedControlItem value="slides" label="Slides" />
                        <SegmentedControlItem value="starred" label="Starred" />
                      </SegmentedControl>
                    </>
                  )}
                </div>
                {shown.length === 0 ? (
                  <EmptyState
                    title={event ? 'No files on this one' : 'Nothing here yet'}
                    description={event ? 'Nobody attached a file to this meeting.' : 'Files you open will show up here.'}
                    actions={<Button label="Show all files" variant="secondary" onClick={() => { setPicked(null); setFilter('all'); }} />}
                  />
                ) : (
                  <div {...stylex.props(s.files)}>
                    {shown.map(file => (
                      <FileCard key={file.id} file={file} onOpen={() => setLookId(file.id)} onStar={() => star(file)} onRemove={() => remove(file)} />
                    ))}
                  </div>
                )}
              </section>
              {isStacked && rail}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel hasDivider width={344} padding={0} role="complementary" label="Your day">
              {rail}
            </LayoutPanel>
          )
        }
      />
      <FileLook file={look} onClose={() => setLookId(null)} onRename={rename} onStar={() => look && star(look)} />
    </div>
  );
}

export default function OfficeHomeLauncher() {
  return (
    <ToastViewport position="bottomStart">
      <Home />
    </ToastViewport>
  );
}
`;export{e as default};