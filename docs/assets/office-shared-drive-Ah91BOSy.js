var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Commons Drive: files a team shares, and who can open them.
 *
 * Frame: 60px header | 232px drives and folders | files | 328px inspector.
 *
 * One flat list of items with parent links is the whole model. Folder counts
 * and sizes, the drive totals, the breadcrumb, the tree, and the storage bar
 * are all added up from it, so a move or a delete shows everywhere at once.
 *
 * Interaction contract:
 *   click, Cmd+click, Shift+click   select one, toggle, extend
 *   double click or Enter           open a folder, or look at a file
 *   Space                           quick look; arrows step through the folder
 *   arrows, Cmd+A, Delete, Esc      move, select all, trash, clear
 *   drag                            onto a folder, a drive, or a breadcrumb
 *   inspector                       change who can open it; each change is logged
 *
 * Responsive contract:
 *   >=1180px  drives | files | inspector
 *   >=768px   drives | files; the inspector opens as a drawer
 *   <768px    files only, with a drive picker; two cards across; the list
 *             keeps name and size; one tap opens
 *
 * Fixture policy: fixed on July 16, 2026. No clock, no network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FolderInputIcon,
  FolderPlusIcon,
  InfoIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
  UploadIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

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

type Kind = Art['kind'] | 'folder';
type Role = 'view' | 'comment' | 'edit';
type Person = 'Priya Raman' | 'Marcus Webb' | 'Sofia Ortiz' | 'Jonah Fields' | 'Dana Whitfield' | 'Tom Okafor' | 'Elena Vasquez' | 'Grace Lin';

const ME: Person = 'Marcus Webb';

interface Activity {
  who: Person;
  did: string;
  /** Minutes before the fixed now. */
  ago: number;
}

interface Item {
  id: string;
  name: string;
  /** A folder id or a drive id. */
  parent: string;
  owner: Person;
  ago: number;
  kb: number;
  /** Folders have none. */
  art: Art | null;
  isStarred: boolean;
  isTrashed: boolean;
  /** People added to this item on top of everyone in the drive. */
  guests: Array<{name: Person; role: Role}>;
  log: Activity[];
}

interface Drive {
  id: string;
  name: string;
  members: Person[];
}

const DRIVES: Drive[] = [
  {id: 'atlas', name: 'Atlas', members: ['Priya Raman', 'Marcus Webb', 'Sofia Ortiz', 'Jonah Fields', 'Dana Whitfield', 'Tom Okafor']},
  {id: 'brand', name: 'Brand', members: ['Dana Whitfield', 'Elena Vasquez', 'Marcus Webb']},
  {id: 'mine', name: 'My files', members: ['Marcus Webb']},
];

const HOUR = 60;
const DAY = 24 * HOUR;

function folder(id: string, name: string, parent: string, owner: Person, ago: number): Item {
  return {id, name, parent, owner, ago, kb: 0, art: null, isStarred: false, isTrashed: false, guests: [], log: [{who: owner, did: 'made this folder', ago: ago + 20 * DAY}]};
}

function file(id: string, name: string, parent: string, owner: Person, ago: number, kb: number, art: Art, extra: Partial<Item> = {}): Item {
  return {id, name, parent, owner, ago, kb, art, isStarred: false, isTrashed: false, guests: [], log: [{who: owner, did: 'edited this', ago}, {who: owner, did: 'added this to the drive', ago: ago + 6 * DAY}], ...extra};
}

const ITEMS: Item[] = [
  folder('launch', 'Launch', 'atlas', 'Priya Raman', 12),
  folder('research', 'Research', 'atlas', 'Sofia Ortiz', DAY),
  folder('press', 'Press kit', 'atlas', 'Dana Whitfield', 2 * DAY),
  folder('interviews', 'Interviews', 'research', 'Sofia Ortiz', 6 * DAY),

  file('load', 'Load test results', 'atlas', 'Marcus Webb', DAY, 84, {kind: 'sheet', rows: [['Traffic', 'Pages', 'Payments', 'Failed'], ['0.5×', '180 ms', '0.4 s', '0'], ['1.0×', '220 ms', '0.6 s', '0'], ['1.4×', '310 ms', '1.9 s', '12'], ['1.6×', '340 ms', '24 s', '870'], ['1.8×', '360 ms', '61 s', '4,210'], ['2.0×', '390 ms', '—', '9,600']]}, {
    isStarred: true,
    guests: [{name: 'Grace Lin', role: 'comment'}],
    log: [{who: 'Marcus Webb', did: 'added the 2.0× row', ago: DAY}, {who: 'Tom Okafor', did: 'commented on Payments', ago: DAY + 3 * HOUR}, {who: 'Marcus Webb', did: 'let Grace Lin comment', ago: 2 * DAY}, {who: 'Marcus Webb', did: 'added this to the drive', ago: 3 * DAY}],
  }),
  file('pricing', 'Pricing page copy', 'atlas', 'Dana Whitfield', 62, 38, {kind: 'doc', title: 'Pricing page copy', lines: ['Version 2, short', '', 'Start free. Pay when your team grows.', 'Every plan has every feature.', '', 'Version 1, long', 'Pick the plan that fits your team today']}),
  file('kickoff', 'Atlas kickoff', 'atlas', 'Jonah Fields', 2 * DAY, 18_400, {kind: 'deck', title: 'Atlas|kickoff', cover: 'ridge', tone: ['#1F4E5F', '#F2B36B']}, {isStarred: true}),
  file('terms', 'Terms review.pdf', 'atlas', 'Priya Raman', 3 * DAY, 640, {kind: 'pdf', title: 'Terms review', lines: ['Prepared for Kestrel, July 2026', '', 'Section 4 now covers refunds during', 'the beta. Section 7 is unchanged.', '', 'Two questions remain open for legal.']}),
  file('demo', 'Import demo.mp4', 'atlas', 'Tom Okafor', 7 * DAY, 214_000, {kind: 'video', tone: ['#9CC4CF', '#2B5866'], length: '2:14'}),
  file('update', 'Team update, July', 'atlas', 'Marcus Webb', 3 * DAY, 9_200, {kind: 'deck', title: 'Team update|July', cover: 'bars', tone: ['#5A2E4F', '#F0A7A0']}),
  file('budget', 'Launch budget', 'atlas', 'Priya Raman', 5 * DAY, 112, {kind: 'sheet', rows: [['Line', 'Plan', 'Spent', 'Left'], ['Press', '40,000', '22,500', '17,500'], ['Events', '65,000', '31,000', '34,000'], ['Video', '18,000', '18,000', '0'], ['Support', '24,000', '6,000', '18,000'], ['Travel', '12,000', '9,400', '2,600'], ['Total', '159,000', '86,900', '72,100']]}),
  file('photo', 'Team photo.jpg', 'atlas', 'Elena Vasquez', 9 * DAY, 5_800, {kind: 'image', tone: ['#F0C9A8', '#8C4F3D']}),

  file('brief', 'Atlas launch brief', 'launch', 'Priya Raman', 12, 46, {kind: 'doc', title: 'Atlas launch brief', lines: ['Atlas opens to everyone on August 4.', 'Three things have to be true first:', 'payments hold at double traffic, the', 'pricing page is frozen, and the sign up', 'flow passes its accessibility audit.']}, {isStarred: true}),
  file('checklist', 'Launch checklist', 'launch', 'Jonah Fields', 4 * HOUR, 72, {kind: 'sheet', rows: [['Item', 'Owner', 'Due', 'State'], ['Pricing copy', 'Dana', 'Jul 28', 'Open'], ['Billing run', 'Tom', 'Jul 17', 'Open'], ['Audit', 'Sofia', 'Jul 24', 'Open'], ['Status page', 'Jonah', 'Jul 16', 'Open'], ['Macros', 'Grace', 'Jul 10', 'Done'], ['Backups', 'Tom', 'Jul 8', 'Done']]}),
  file('week', 'Launch week, hour by hour', 'launch', 'Jonah Fields', DAY, 4_100, {kind: 'deck', title: 'Launch week|hour by hour', cover: 'steps', tone: ['#2C4A3B', '#A9D3A0']}),

  file('beta', 'Beta replies', 'research', 'Sofia Ortiz', DAY, 330, {kind: 'sheet', rows: [['Theme', 'Jun', 'Jul', 'Change'], ['Which plan', '38', '61', '+23'], ['Slow imports', '71', '34', '−37'], ['Templates', '22', '28', '+6'], ['Team invites', '19', '17', '−2'], ['Dark mode', '14', '9', '−5'], ['Exports', '8', '11', '+3']]}),
  file('audit', 'Sign up audit notes', 'research', 'Sofia Ortiz', 3 * DAY, 28, {kind: 'doc', title: 'Sign up audit notes', lines: ['1. The code field has no label.', '2. Focus jumps to the top after an error.', '3. The plan cards are not reachable', '    with a keyboard.', '', 'Fixed so far: 1 of 3']}),
  file('int1', 'Interview 1.mp4', 'interviews', 'Sofia Ortiz', 8 * DAY, 486_000, {kind: 'video', tone: ['#D8C3B4', '#6A4A5A'], length: '31:08'}),
  file('int2', 'Interview 2.mp4', 'interviews', 'Sofia Ortiz', 6 * DAY, 512_000, {kind: 'video', tone: ['#B9C9B0', '#3F5B45'], length: '28:40'}),

  file('release', 'Press release', 'press', 'Dana Whitfield', 2 * DAY, 31, {kind: 'doc', title: 'Kestrel opens Atlas', lines: ['Under embargo until July 30', '', 'Kestrel today opened Atlas, a shared', 'workspace for teams that plan in public.', '', '“We built it for ourselves first.”']}),
  file('sky', 'Header image.jpg', 'press', 'Elena Vasquez', 4 * DAY, 7_400, {kind: 'image', tone: ['#7FA7C9', '#25425E']}),
  file('facts', 'Fact sheet.pdf', 'press', 'Dana Whitfield', 5 * DAY, 420, {kind: 'pdf', title: 'Atlas facts', lines: ['Founded 2021', '86 people in 4 cities', '1,100 teams on the waiting list', '500 teams in the beta from July 21']}),

  file('guide', 'Brand guide.pdf', 'brand', 'Elena Vasquez', 20 * DAY, 24_600, {kind: 'pdf', title: 'Kestrel brand guide', lines: ['Say what it does, then stop.', '', 'One accent colour per page.', 'Photos show work, not smiles.']}),
  file('cover', 'Deck template', 'brand', 'Elena Vasquez', 14 * DAY, 3_300, {kind: 'deck', title: 'Title goes|here', cover: 'rings', tone: ['#3A3563', '#C9B8F2']}),
  file('notes', 'Notes for Priya', 'mine', 'Marcus Webb', 5 * HOUR, 12, {kind: 'doc', title: 'Notes for Priya', lines: ['Ask about the second load test.', 'Tom needs a day without meetings.', 'Offer to write the payment message.']}),
  file('old', 'Kickoff, first draft', 'atlas', 'Jonah Fields', 30 * DAY, 12_100, {kind: 'deck', title: 'Atlas|draft 1', cover: 'steps', tone: ['#5B5B5B', '#C9C9C9']}, {isTrashed: true}),
];

const QUOTA_KB = 2_000_000;

const KIND_NAME: Record<Kind, string> = {folder: 'Folder', doc: 'Document', sheet: 'Spreadsheet', deck: 'Slides', pdf: 'PDF', image: 'Image', video: 'Video'};
const KIND_TINT: Record<Kind, string> = {
  folder: APP_TILE.drive,
  doc: APP_TILE.docs,
  sheet: APP_TILE.sheets,
  deck: APP_TILE.slides,
  pdf: APP_TILE.mail,
  image: '#B0568F',
  video: APP_TILE.meet,
};
const ROLE_NAME: Record<Role, string> = {view: 'Can view', comment: 'Can comment', edit: 'Can edit'};
const ROLE_LOG: Record<Role, string> = {view: 'view', comment: 'comment', edit: 'edit'};

const kindOf = (item: Item): Kind => item.art?.kind ?? 'folder';

function sizeLabel(kb: number): string {
  if (kb >= 1_000_000) return \`\${(kb / 1_000_000).toFixed(1)} GB\`;
  if (kb >= 1_000) return \`\${(kb / 1_000).toFixed(kb >= 100_000 ? 0 : 1)} MB\`;
  return \`\${Math.round(kb)} KB\`;
}

const WEEKDAY = new Intl.DateTimeFormat('en-US', {weekday: 'long', timeZone: 'UTC'});
const MONTH_DAY = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});

/** Labels count back from a fixed Thursday, July 16, 2026. */
function whenLabel(ago: number): string {
  if (ago < 1) return 'Just now';
  if (ago < HOUR) return \`\${ago} min ago\`;
  if (ago < 9 * HOUR) return \`\${Math.floor(ago / HOUR)} hr ago\`;
  const days = Math.max(1, Math.round(ago / DAY));
  if (days === 1) return 'Yesterday';
  const date = new Date(Date.UTC(2026, 6, 16) - days * 86_400_000);
  return days < 7 ? WEEKDAY.format(date) : MONTH_DAY.format(date);
}

function insideOf(items: Item[], id: string): Item[] {
  const direct = items.filter(i => i.parent === id && !i.isTrashed);
  return direct.flatMap(i => (i.art === null ? [i, ...insideOf(items, i.id)] : [i]));
}

function sizeOf(items: Item[], item: Item): number {
  return item.art === null ? insideOf(items, item.id).reduce((sum, i) => sum + i.kb, 0) : item.kb;
}

function pathTo(items: Item[], id: string): Item[] {
  const here = items.find(i => i.id === id);
  return here ? [...pathTo(items, here.parent), here] : [];
}

function driveOf(items: Item[], id: string): Drive {
  const top = pathTo(items, id)[0]?.parent ?? id;
  return DRIVES.find(d => d.id === top) ?? DRIVES[0];
}

function first(name: string): string {
  return name === ME ? 'You' : name.split(' ')[0];
}

// ============= STYLES =============

const VARS = {
  ...PAPER,
  '--drive-ink': 'light-dark(#5145B8, #B3A9FF)',
  '--drive-on': 'light-dark(#FFFFFF, #17123D)',
  '--drive-soft': 'light-dark(rgba(81, 69, 184, 0.1), rgba(179, 169, 255, 0.17))',
  '--drive-front': 'light-dark(#8F84E8, #6F63D6)',
  '--drive-back': 'light-dark(#6558D3, #4E43AE)',
  '--drive-star': 'light-dark(#C98A00, #F5C64A)',
} as CSSProperties;

const NARROW = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 767px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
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
  row: {display: 'flex', alignItems: 'center', gap: 10},

  header: {display: 'flex', alignItems: 'center', gap: {default: 16, [PHONE]: 10}, height: 60, width: '100%'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, width: {default: 212, [PHONE]: 'auto'}, flexShrink: 0, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.0625rem', whiteSpace: 'nowrap'},
  hideOnPhone: {display: {default: 'inline', [PHONE]: 'none'}},
  search: {flexGrow: 1, maxWidth: 520, minWidth: 0},
  spacer: {flexGrow: {default: 1, [PHONE]: 0}},

  // ---- drives and folders ----
  side: {display: 'flex', flexDirection: 'column', height: '100%', padding: 12, gap: 20},
  sideList: {display: 'flex', flexDirection: 'column', gap: 1},
  sideRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 36,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  sideOn: {backgroundColor: 'var(--drive-soft)', fontWeight: 600},
  sideDrop: {boxShadow: 'inset 0 0 0 2px var(--drive-ink)'},
  indent: (depth: number) => ({paddingInlineStart: 10 + depth * 22}),
  driveMark: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 7, backgroundColor: 'var(--drive-soft)', color: 'var(--drive-ink)', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0},
  sideCount: {color: 'var(--color-text-secondary)', fontWeight: 400, fontVariantNumeric: 'tabular-nums', fontSize: '0.8125rem'},
  sideFoot: {marginTop: 'auto', padding: 10},
  meter: {display: 'flex', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)', marginBottom: 8},
  meterPart: (width: string, color: string) => ({width, backgroundColor: color}),

  // ---- files ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  bar: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 56, paddingInline: {default: 20, [PHONE]: 16}, paddingBlock: 8, flexShrink: 0, flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}},
  crumbs: {flexGrow: 1, minWidth: 0, fontSize: '1rem'},
  picked: {display: 'flex', alignItems: 'center', gap: 4, minHeight: 40, marginInline: {default: 12, [PHONE]: 8}, marginBottom: 8, paddingInlineStart: 4, paddingInlineEnd: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--drive-soft)', flexShrink: 0},
  pickedText: {flexGrow: 1, minWidth: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 20, [PHONE]: 16}, paddingTop: 4, paddingBottom: 40, outline: 'none'},
  groupTitle: {marginTop: 0, marginBottom: 10, fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-secondary)'},

  folders: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 12, marginBottom: 28},
  folder: {position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border)', [HOVER]: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}}, cursor: 'pointer', userSelect: 'none'},
  on: {backgroundColor: 'var(--drive-soft)', borderColor: 'var(--drive-ink)', boxShadow: '0 0 0 1px var(--drive-ink)'},
  drop: {backgroundColor: 'var(--drive-soft)', borderColor: 'var(--drive-ink)', boxShadow: '0 0 0 2px var(--drive-ink)'},

  cards: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: 12},
  cardsWide: {gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [NARROW]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}},
  card: {'--reveal': {default: 0, [HOVER]: {default: 0, ':hover': 1}}, position: 'relative', display: 'flex', flexDirection: 'column', borderRadius: 14, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border)', [HOVER]: {default: 'var(--color-border)', ':hover': 'var(--color-border-emphasized)'}}, overflow: 'hidden', cursor: 'pointer', userSelect: 'none'},
  cardArt: {aspectRatio: '16 / 10', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', overflow: 'hidden'},
  cardKind: {display: {default: 'block', [PHONE]: 'none'}},
  cardFoot: {display: 'grid', gridTemplateColumns: {default: '22px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: {default: 10, [PHONE]: 6}, alignItems: 'center', padding: 10},
  tick: {position: 'absolute', top: 8, insetInlineStart: 8, display: 'grid', placeItems: 'center', width: 24, height: 24, padding: 0, borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: '50%', backgroundColor: 'var(--color-background-surface)', color: 'var(--drive-on)', cursor: 'pointer', opacity: 'var(--reveal)'},
  tickOn: {opacity: 1, backgroundColor: 'var(--drive-ink)', borderColor: 'var(--drive-ink)'},
  cursor: {outlineWidth: 2, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 2},

  // ---- list ----
  listHead: {position: 'sticky', top: -4, zIndex: 1, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 132px 112px 84px', [PHONE]: 'minmax(0, 1fr) 72px'}, columnGap: 12, alignItems: 'center', height: 36, paddingInline: 10, backgroundColor: 'var(--color-background-surface)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  sort: {display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: '0.8125rem', cursor: 'pointer', outline: RING, outlineOffset: 2, borderRadius: 4},
  sortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  end: {justifySelf: 'end', textAlign: 'end'},
  line: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 132px 112px 84px', [PHONE]: 'minmax(0, 1fr) 72px'}, columnGap: 12, alignItems: 'center', height: 44, paddingInline: 10, borderRadius: 10, cursor: 'pointer', userSelect: 'none', backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}},
  lineOn: {backgroundColor: {default: 'var(--drive-soft)', [HOVER]: {default: 'var(--drive-soft)', ':hover': 'var(--drive-soft)'}}},
  lineDrop: {boxShadow: 'inset 0 0 0 2px var(--drive-ink)'},
  wide: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 8, minWidth: 0},

  upload: {display: 'grid', gridTemplateColumns: '22px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, padding: 12, marginInline: {default: 20, [PHONE]: 16}, marginBottom: 16, borderRadius: 14, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', flexShrink: 0},
  uploadTrack: {height: 4, borderRadius: 2, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', marginTop: 6},
  uploadFill: {height: '100%', width: '100%', backgroundColor: 'var(--drive-ink)', transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '120ms', [CALM]: '0ms'}},
  scale: (value: number) => ({transform: \`scaleX(\${value})\`}),

  // ---- inspector ----
  about: {display: 'flex', flexDirection: 'column', gap: 20, padding: 20},
  aboutArt: {borderRadius: 14, overflow: 'hidden', aspectRatio: '16 / 10', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', padding: 0, width: '100%', backgroundColor: 'transparent', cursor: 'pointer', outline: RING, outlineOffset: 2},
  aboutFolder: {display: 'grid', placeItems: 'center', aspectRatio: '16 / 10', borderRadius: 14, backgroundColor: 'var(--drive-soft)'},
  aboutName: {marginBlock: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em', overflowWrap: 'anywhere'},
  people: {display: 'flex', flexDirection: 'column', gap: 4},
  person: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 40},
  facts: {display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', columnGap: 12, rowGap: 8, margin: 0},
  fact: {margin: 0},
  log: {display: 'flex', flexDirection: 'column', gap: 16},
  logRow: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 10},
  spread: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8},

  // ---- quick look ----
  look: {display: 'flex', flexDirection: 'column'},
  lookArt: {width: '100%', aspectRatio: '16 / 10', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  lookBar: {display: 'flex', alignItems: 'center', gap: 12, padding: 16},
});

// ============= GLYPHS =============

function FolderGlyph({size}: {size: number}) {
  return (
    <svg viewBox="0 0 48 40" width={size} height={(size * 40) / 48} aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M2 8 C2 4.7 4.7 2 8 2 H17 C18.6 2 20.1 2.6 21.2 3.8 L24 6.6 H40 C43.3 6.6 46 9.3 46 12.6 V20 H2Z" fill="var(--drive-back)" />
      <rect x="7" y="9" width="34" height="16" rx="2.5" fill="var(--paper)" />
      <rect x="2" y="14" width="44" height="24" rx="6" fill="var(--drive-front)" />
    </svg>
  );
}

/** A small page with a folded corner. The mark inside says what it is. */
function KindGlyph({kind, size}: {kind: Kind; size: number}) {
  if (kind === 'folder') return <FolderGlyph size={size} />;
  const tint = KIND_TINT[kind];
  return (
    <svg viewBox="0 0 22 24" width={size} height={(size * 24) / 22} aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M2 4.5 C2 2.6 3.6 1 5.5 1 H14 L20 7 V19.5 C20 21.4 18.4 23 16.5 23 H5.5 C3.6 23 2 21.4 2 19.5Z" fill={tint} />
      <path d="M14 1 L20 7 H16 C14.9 7 14 6.1 14 5Z" fill="#FFFFFF" opacity="0.5" />
      <g stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {kind === 'doc' && <path d="M6.5 11.5 H15.5 M6.5 15 H15.5 M6.5 18.5 H12" />}
        {kind === 'sheet' && <path d="M6 10.5 H16 V19 H6Z M6 14.7 H16 M10 10.5 V19" />}
        {kind === 'deck' && <path d="M6 11 H16 V17 H6Z M9 19.8 H13" />}
        {kind === 'pdf' && <path d="M7 19 C11 17 12.5 13 11 11 C9.5 10 9 13 15.5 16.5" />}
        {kind === 'image' && <path d="M6 18.5 L9.6 13.5 L12 16.5 L13.4 15 L16 18.5Z M13.8 11.4 V11.5" />}
        {kind === 'video' && <path d="M8.5 11 L15 15 L8.5 19Z" fill="#FFFFFF" />}
      </g>
    </svg>
  );
}

// ============= INSPECTOR =============

interface InspectorProps {
  item: Item | null;
  items: Item[];
  scope: string;
  onLook: () => void;
  onOpenFolder: (id: string) => void;
  onStar: (item: Item) => void;
  onRole: (item: Item, name: Person, role: Role | null) => void;
}

/** What sits inside a drive or folder, as one bar split by kind of file. */
function KindMeter({inside, whole}: {inside: Item[]; whole?: number}) {
  const files = inside.filter(i => i.art !== null);
  const total = files.reduce((sum, i) => sum + i.kb, 0);
  const kinds = [...new Set(files.map(kindOf))]
    .map(kind => ({kind, count: files.filter(i => kindOf(i) === kind).length, kb: files.filter(i => kindOf(i) === kind).reduce((sum, i) => sum + i.kb, 0)}))
    .sort((a, b) => b.kb - a.kb);
  if (files.length === 0) return <span {...stylex.props(s.secondary)}>Empty</span>;
  return (
    <div>
      <div aria-hidden="true" {...stylex.props(s.meter)}>
        {kinds.map(({kind, kb}) => (
          <span key={kind} {...stylex.props(s.meterPart(\`max(3px, \${(kb / (whole ?? total)) * 100}%)\`, KIND_TINT[kind]))} />
        ))}
      </div>
      {kinds.map(({kind, count, kb}) => (
        <div key={kind} {...stylex.props(s.row)} style={{minHeight: 32}}>
          <KindGlyph kind={kind} size={16} />
          <span {...stylex.props(s.grow)}>
            {KIND_NAME[kind]} <span {...stylex.props(s.secondary, s.tabular)}>{count}</span>
          </span>
          <span {...stylex.props(s.secondary, s.tabular)}>{sizeLabel(kb)}</span>
        </div>
      ))}
    </div>
  );
}

function Inspector({item, items, scope, onLook, onOpenFolder, onStar, onRole}: InspectorProps) {
  const [tab, setTab] = useState('details');
  const drive = driveOf(items, item?.id ?? scope);

  if (!item) {
    const inside = insideOf(items, scope);
    const here = items.find(i => i.id === scope);
    return (
      <div {...stylex.props(s.about)}>
        <div {...stylex.props(s.aboutFolder)}>
          <FolderGlyph size={96} />
        </div>
        <div>
          <h2 {...stylex.props(s.aboutName)}>{here?.name ?? drive.name}</h2>
          <span {...stylex.props(s.secondary, s.tabular)}>
            {inside.filter(i => i.art !== null).length} files, {sizeLabel(inside.reduce((sum, i) => sum + i.kb, 0))}
          </span>
        </div>
        <KindMeter inside={inside} />
        <div>
          <Heading level={3}>Who can open it</Heading>
          <div {...stylex.props(s.people)} style={{marginTop: 6}}>
            {drive.members.map(name => (
              <div key={name} {...stylex.props(s.person)}>
                <Avatar name={name} size={24} />
                <span {...stylex.props(s.grow)}>{name === ME ? \`\${name} (you)\` : name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const candidates = (['Grace Lin', 'Elena Vasquez', 'Priya Raman', 'Sofia Ortiz', 'Jonah Fields', 'Dana Whitfield', 'Tom Okafor'] as Person[]).filter(name => !drive.members.includes(name) && !item.guests.some(g => g.name === name));
  const place = pathTo(items, item.parent).map(i => i.name);

  return (
    <div {...stylex.props(s.about)}>
      {item.art ? (
        <button type="button" aria-label={\`Look at \${item.name}\`} onClick={onLook} {...stylex.props(s.aboutArt)}>
          <FileArt art={item.art} />
        </button>
      ) : (
        <div {...stylex.props(s.aboutFolder)}>
          <FolderGlyph size={96} />
        </div>
      )}
      <div {...stylex.props(s.spread)} style={{alignItems: 'flex-start'}}>
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.aboutName)}>{item.name}</h2>
          <span {...stylex.props(s.secondary, s.tabular)}>
            {KIND_NAME[kindOf(item)]}, {sizeLabel(sizeOf(items, item))}
          </span>
        </div>
        <IconButton label={item.isStarred ? 'Remove star' : 'Add star'} variant="ghost" icon={<Icon icon={StarIcon} size="sm" fill={item.isStarred ? 'currentColor' : 'none'} />} onClick={() => onStar(item)} />
      </div>
      {!item.art && (
        <>
          <KindMeter inside={insideOf(items, item.id)} />
          <Button label="Open folder" variant="secondary" width="100%" onClick={() => onOpenFolder(item.id)} />
        </>
      )}
      <TabList value={tab} onChange={setTab} aria-label="About this item" hasDivider>
        <Tab value="details" label="Details" />
        <Tab value="activity" label="Activity" />
      </TabList>
      {tab === 'details' ? (
        <>
          <div>
            <div {...stylex.props(s.spread)}>
              <Heading level={3}>Who can open it</Heading>
              {candidates.length > 0 && (
                <DropdownMenu
                  button={{label: 'Add someone', variant: 'ghost', isIconOnly: true, icon: <Icon icon={UserPlusIcon} size="sm" />}}
                  hasChevron={false}
                  alignment="end"
                  items={candidates.map(name => ({label: name, icon: <Avatar name={name} size={20} />, onClick: () => onRole(item, name, 'view')}))}
                />
              )}
            </div>
            <div {...stylex.props(s.people)}>
              <div {...stylex.props(s.person)}>
                <span {...stylex.props(s.driveMark)} style={{width: 24, height: 24, borderRadius: 12}}>
                  <Icon icon={UsersIcon} size="xsm" color="inherit" />
                </span>
                <span {...stylex.props(s.grow)}>{drive.members.length === 1 ? 'Only you' : \`Everyone in \${drive.name}\`}</span>
                <span {...stylex.props(s.secondary)}>{ROLE_NAME.edit}</span>
              </div>
              {item.guests.map(guest => (
                <div key={guest.name} {...stylex.props(s.person)}>
                  <Avatar name={guest.name} size={24} />
                  <span {...stylex.props(s.grow, s.clip)}>{guest.name}</span>
                  <DropdownMenu
                    button={{label: \`\${guest.name}: \${ROLE_NAME[guest.role]}\`, variant: 'ghost', size: 'sm', children: ROLE_NAME[guest.role]}}
                    alignment="end"
                    items={[
                      ...(['view', 'comment', 'edit'] as Role[]).map(role => ({label: ROLE_NAME[role], endContent: role === guest.role ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => onRole(item, guest.name, role)})),
                      {type: 'divider' as const},
                      {label: 'Remove', variant: 'destructive' as const, onClick: () => onRole(item, guest.name, null)},
                    ]}
                  />
                </div>
              ))}
            </div>
          </div>
          <dl {...stylex.props(s.facts)}>
            <dt {...stylex.props(s.secondary)}>Owner</dt>
            <dd {...stylex.props(s.fact)}>{item.owner === ME ? 'You' : item.owner}</dd>
            <dt {...stylex.props(s.secondary)}>Changed</dt>
            <dd {...stylex.props(s.fact, s.tabular)}>{whenLabel(item.ago)}</dd>
            <dt {...stylex.props(s.secondary)}>Where</dt>
            <dd {...stylex.props(s.fact)}>{[drive.name, ...place].join(' / ')}</dd>
          </dl>
        </>
      ) : (
        <div {...stylex.props(s.log)}>
          {item.log.map((entry, i) => (
            <div key={i} {...stylex.props(s.logRow)}>
              <Avatar name={entry.who} size={24} />
              <div>
                <span {...stylex.props(s.strong)}>{first(entry.who)}</span> {entry.did}
                <br />
                <span {...stylex.props(s.secondary, s.tabular)}>{whenLabel(entry.ago)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

type SortKey = 'name' | 'owner' | 'ago' | 'size';
const SCOPE_NAMES: Record<string, string> = {starred: 'Starred', trash: 'Trash'};
const DRAG_TYPE = 'text/plain';

function SharedDrive() {
  const toast = useToast();
  const hasInspector = useMediaQuery('(min-width: 1180px)');
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [items, setItems] = useState(ITEMS);
  const [scope, setScope] = useState('atlas');
  const [view, setView] = useState('grid');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>(['load']);
  const [cursor, setCursor] = useState<string | null>('load');
  const [hasFocus, setHasFocus] = useState(false);
  const [sort, setSort] = useState<{key: SortKey; isUp: boolean}>({key: 'ago', isUp: true});
  const [isInspecting, setIsInspecting] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [lookId, setLookId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  const [upload, setUpload] = useState<{parent: string; done: number} | null>(null);
  const nextId = useRef(1);
  const box = useRef<HTMLDivElement>(null);

  const isTrash = scope === 'trash';
  const isPlace = !(scope in SCOPE_NAMES);
  const needle = query.trim().toLowerCase();

  const shown = useMemo(() => {
    let list: Item[];
    if (needle) list = items.filter(i => !i.isTrashed && i.name.toLowerCase().includes(needle));
    else if (scope === 'trash') list = items.filter(i => i.isTrashed);
    else if (scope === 'starred') list = items.filter(i => i.isStarred && !i.isTrashed);
    else list = items.filter(i => i.parent === scope && !i.isTrashed);
    const compare: Record<SortKey, (a: Item, b: Item) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      owner: (a, b) => a.owner.localeCompare(b.owner),
      ago: (a, b) => a.ago - b.ago,
      size: (a, b) => sizeOf(items, a) - sizeOf(items, b),
    };
    return [...list].sort((a, b) => Number(a.art !== null) - Number(b.art !== null) || compare[sort.key](a, b) * (sort.isUp ? 1 : -1));
  }, [items, needle, scope, sort]);

  const folders = shown.filter(i => i.art === null);
  const files = shown.filter(i => i.art !== null);
  const chosen = items.filter(i => picked.includes(i.id));
  const single = chosen.length === 1 ? chosen[0] : null;
  const look = items.find(i => i.id === lookId) ?? null;

  const isUploading = upload !== null;
  useEffect(() => {
    if (!isUploading) return;
    const timer = window.setInterval(() => setUpload(u => (u ? {...u, done: Math.min(100, u.done + 4)} : u)), 110);
    return () => window.clearInterval(timer);
  }, [isUploading]);

  useEffect(() => {
    if (!upload || upload.done < 100) return;
    const id = \`up-\${nextId.current}\`;
    nextId.current += 1;
    setItems(list => [...list, file(id, 'Launch teaser.mp4', upload.parent, ME, 0, 96_000, {kind: 'video', tone: ['#E3B9A2', '#7A3B4B'], length: '0:30'}, {log: [{who: ME, did: 'uploaded this', ago: 0}]})]);
    setUpload(null);
    setPicked([id]);
    toast({body: 'Launch teaser.mp4 uploaded'});
  }, [upload, toast]);

  const go = (id: string) => {
    setScope(id);
    setQuery('');
    setPicked([]);
    setCursor(null);
    setIsDrawerOpen(false);
  };
  const open = (item: Item) => {
    if (isTrash) return;
    if (item.art === null) go(item.id);
    else setLookId(item.id);
  };

  const note = (item: Item, did: string): Activity[] => [{who: ME, did, ago: 0}, ...item.log];
  const change = (ids: string[], fn: (item: Item) => Item) => setItems(list => list.map(i => (ids.includes(i.id) ? fn(i) : i)));
  const undo = (before: Item[]) => <Button label="Undo" variant="ghost" size="sm" onClick={() => setItems(before)} />;
  const describe = (ids: string[]) => (ids.length === 1 ? (items.find(i => i.id === ids[0])?.name ?? '1 item') : \`\${ids.length} items\`);

  const star = (item: Item) => change([item.id], i => ({...i, isStarred: !i.isStarred}));
  const trash = (ids: string[]) => {
    if (ids.length === 0) return;
    const before = items;
    change(ids, i => ({...i, isTrashed: true}));
    setPicked([]);
    toast({body: \`\${describe(ids)} moved to trash\`, endContent: undo(before)});
  };
  const restore = (ids: string[]) => {
    change(ids, i => ({...i, isTrashed: false, log: note(i, 'took this out of the trash')}));
    setPicked([]);
    toast({body: \`\${describe(ids)} put back\`});
  };
  const placeName = (id: string) => items.find(i => i.id === id)?.name ?? DRIVES.find(d => d.id === id)?.name ?? '';
  const move = (ids: string[], to: string) => {
    // A folder cannot go into itself or anything inside it.
    const allowed = ids.filter(id => id !== to && !pathTo(items, to).some(p => p.id === id) && items.find(i => i.id === id)?.parent !== to);
    if (allowed.length === 0) return;
    const before = items;
    change(allowed, i => ({...i, parent: to, log: note(i, \`moved this to \${placeName(to)}\`)}));
    setPicked([]);
    toast({body: \`\${describe(allowed)} moved to \${placeName(to)}\`, endContent: undo(before)});
  };
  const setRole = (item: Item, name: Person, role: Role | null) =>
    change([item.id], i => {
      const others = i.guests.filter(g => g.name !== name);
      if (role === null) return {...i, guests: others, log: note(i, \`removed \${name}\`)};
      const isNew = others.length === i.guests.length;
      return {
        ...i,
        guests: isNew ? [...i.guests, {name, role}] : i.guests.map(g => (g.name === name ? {name, role} : g)),
        log: note(i, \`let \${name} \${ROLE_LOG[role]}\`),
      };
    });
  const home = isPlace ? scope : 'atlas';
  const makeFolder = () => {
    const id = \`dir-\${nextId.current}\`;
    nextId.current += 1;
    const taken = items.filter(i => i.parent === home && i.name.startsWith('New folder')).length;
    setItems(list => [...list, {...folder(id, taken === 0 ? 'New folder' : \`New folder \${taken + 1}\`, home, ME, 0), log: [{who: ME, did: 'made this folder', ago: 0}]}]);
    if (!isPlace) go(home);
    setPicked([id]);
    setCursor(id);
  };
  const startUpload = () => {
    if (!isPlace) go(home);
    setUpload({parent: home, done: 0});
  };

  const pick = (event: ReactMouseEvent, item: Item) => {
    setCursor(item.id);
    if (event.metaKey || event.ctrlKey) {
      setPicked(list => (list.includes(item.id) ? list.filter(id => id !== item.id) : [...list, item.id]));
      return;
    }
    if (event.shiftKey && cursor) {
      const from = shown.findIndex(i => i.id === cursor);
      const to = shown.findIndex(i => i.id === item.id);
      if (from !== -1) setPicked(shown.slice(Math.min(from, to), Math.max(from, to) + 1).map(i => i.id));
      return;
    }
    if (isPhone && item.art === null && !isTrash) {
      go(item.id);
      return;
    }
    setPicked([item.id]);
    if (isPhone && !isTrash) setIsDrawerOpen(true);
  };
  const toggle = (event: ReactMouseEvent, item: Item) => {
    event.stopPropagation();
    setCursor(item.id);
    setPicked(list => (list.includes(item.id) ? list.filter(id => id !== item.id) : [...list, item.id]));
  };

  /** How many cards share a row right now, read from the page. */
  const across = () => {
    if (view === 'list') return 1;
    const nodes = [...(box.current?.querySelectorAll<HTMLElement>('[data-file]') ?? [])];
    return Math.max(1, nodes.filter(n => n.offsetTop === nodes[0]?.offsetTop).length);
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const at = shown.findIndex(i => i.id === cursor);
    const steps: Record<string, number> = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: across(), ArrowUp: -across()};
    if (event.key in steps && shown.length > 0) {
      event.preventDefault();
      const next = shown[at === -1 ? 0 : Math.min(shown.length - 1, Math.max(0, at + steps[event.key]))];
      setCursor(next.id);
      setPicked(list => (event.shiftKey ? [...new Set([...list, next.id])] : [next.id]));
      box.current?.querySelector(\`[data-id="\${next.id}"]\`)?.scrollIntoView({block: 'nearest'});
    } else if (event.key === 'Enter' && shown[at]) {
      open(shown[at]);
    } else if (event.key === ' ' && shown[at]?.art) {
      event.preventDefault();
      setLookId(shown[at].id);
    } else if (event.key === 'a' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      setPicked(shown.map(i => i.id));
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!isTrash) trash(picked);
    } else if (event.key === 'Escape') {
      setPicked([]);
    }
  };

  const dragProps = (item: Item) => ({
    draggable: !isTrash && !isPhone,
    onDragStart: (event: DragEvent) => {
      const ids = picked.includes(item.id) ? picked : [item.id];
      if (!picked.includes(item.id)) setPicked([item.id]);
      event.dataTransfer.setData(DRAG_TYPE, ids.join(','));
      event.dataTransfer.effectAllowed = 'move';
    },
  });
  const dropProps = (id: string) => ({
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      if (dropId !== id) setDropId(id);
    },
    onDragLeave: () => setDropId(null),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      setDropId(null);
      move(event.dataTransfer.getData(DRAG_TYPE).split(','), id);
    },
  });

  const allFiles = items.filter(i => i.art !== null);
  const usedKb = allFiles.reduce((sum, i) => sum + i.kb, 0);
  const crumbPath = isPlace ? pathTo(items, scope) : [];
  const drive = driveOf(items, scope);
  const chosenKb = chosen.reduce((sum, i) => sum + sizeOf(items, i), 0);

  const places = DRIVES.flatMap(d => [{id: d.id, name: d.name, depth: 0}, ...items.filter(i => i.art === null && !i.isTrashed && driveOf(items, i.id).id === d.id).map(i => ({id: i.id, name: i.name, depth: pathTo(items, i.id).length}))]);

  const branch = (parent: string, depth: number): ReactNode =>
    items
      .filter(i => i.parent === parent && i.art === null && !i.isTrashed)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(i => {
        const isOpen = crumbPath.some(p => p.id === i.id);
        return (
          <div key={i.id}>
            <button type="button" aria-current={scope === i.id ? 'page' : undefined} onClick={() => go(i.id)} {...dropProps(i.id)} {...stylex.props(s.sideRow, scope === i.id && s.sideOn, dropId === i.id && s.sideDrop, s.indent(depth))}>
              <FolderGlyph size={18} />
              <span {...stylex.props(s.grow, s.clip)}>{i.name}</span>
            </button>
            {isOpen && branch(i.id, depth + 1)}
          </div>
        );
      });

  const side = (
    <nav aria-label="Drives" {...stylex.props(s.side)}>
      <div {...stylex.props(s.sideList)}>
        {DRIVES.map(d => (
          <div key={d.id}>
            <button type="button" aria-current={scope === d.id ? 'page' : undefined} onClick={() => go(d.id)} {...dropProps(d.id)} {...stylex.props(s.sideRow, scope === d.id && s.sideOn, dropId === d.id && s.sideDrop)}>
              <span {...stylex.props(s.driveMark)}>{d.name[0]}</span>
              <span {...stylex.props(s.grow, s.clip)}>{d.name}</span>
              <span {...stylex.props(s.sideCount)}>{sizeLabel(insideOf(items, d.id).reduce((sum, i) => sum + i.kb, 0))}</span>
            </button>
            {isPlace && drive.id === d.id && branch(d.id, 1)}
          </div>
        ))}
      </div>
      <div {...stylex.props(s.sideList)}>
        <button type="button" aria-current={scope === 'starred' ? 'page' : undefined} onClick={() => go('starred')} {...stylex.props(s.sideRow, scope === 'starred' && s.sideOn)}>
          <Icon icon={StarIcon} size="sm" />
          <span {...stylex.props(s.grow)}>Starred</span>
          <span {...stylex.props(s.sideCount)}>{items.filter(i => i.isStarred && !i.isTrashed).length}</span>
        </button>
        <button type="button" aria-current={isTrash ? 'page' : undefined} onClick={() => go('trash')} {...stylex.props(s.sideRow, isTrash && s.sideOn)}>
          <Icon icon={Trash2Icon} size="sm" />
          <span {...stylex.props(s.grow)}>Trash</span>
          <span {...stylex.props(s.sideCount)}>{items.filter(i => i.isTrashed).length}</span>
        </button>
      </div>
      <div {...stylex.props(s.sideFoot)}>
        <div aria-hidden="true" {...stylex.props(s.meter)}>
          {(['video', 'image', 'deck', 'pdf'] as Kind[]).map(kind => (
            <span key={kind} {...stylex.props(s.meterPart(\`\${(allFiles.filter(i => kindOf(i) === kind).reduce((sum, i) => sum + i.kb, 0) / QUOTA_KB) * 100}%\`, KIND_TINT[kind]))} />
          ))}
        </div>
        <span {...stylex.props(s.tabular)}>
          {sizeLabel(usedKb)} <span {...stylex.props(s.secondary)}>of 2 GB used</span>
        </span>
      </div>
    </nav>
  );

  const sortButton = (key: SortKey, label: string) => (
    <button type="button" onClick={() => setSort(v => ({key, isUp: v.key === key ? !v.isUp : true}))} {...stylex.props(s.sort, sort.key === key && s.sortOn)}>
      {label}
      {sort.key === key && <Icon icon={sort.isUp ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" />}
    </button>
  );

  const optionProps = (item: Item) => ({
    id: \`item-\${item.id}\`,
    'data-id': item.id,
    role: 'option',
    'aria-selected': picked.includes(item.id),
    onClick: (event: ReactMouseEvent) => pick(event, item),
    onDoubleClick: () => open(item),
    ...dragProps(item),
  });

  // On a phone one tap opens, so a single pick has nothing to show.
  const isMarked = (id: string) => picked.includes(id) && !(isPhone && picked.length === 1);

  const grid = (
    <>
      {folders.length > 0 && (
        <div {...stylex.props(s.folders)}>
          {folders.map(item => {
            const inside = insideOf(items, item.id).filter(i => i.art !== null).length;
            const isOn = isMarked(item.id);
            const isCursor = hasFocus && cursor === item.id;
            return (
              <div key={item.id} {...optionProps(item)} {...dropProps(item.id)} {...stylex.props(s.folder, isOn && s.on, dropId === item.id && s.drop, isCursor && s.cursor)}>
                <FolderGlyph size={40} />
                <div {...stylex.props(s.grow)}>
                  <div {...stylex.props(s.strong, s.clip)}>{item.name}</div>
                  <div {...stylex.props(s.secondary, s.tabular, s.clip)}>{inside === 0 ? 'Empty' : \`\${inside} files\`}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {files.length > 0 && (
        <div {...stylex.props(s.cards, !isInspecting && s.cardsWide)}>
          {files.map(item => {
            const isOn = isMarked(item.id);
            const isCursor = hasFocus && cursor === item.id;
            return (
              <div key={item.id} data-file="" {...optionProps(item)} {...stylex.props(s.card, isOn && s.on, isCursor && s.cursor)}>
                <div {...stylex.props(s.cardArt)}>{item.art && <FileArt art={item.art} />}</div>
                <button type="button" tabIndex={-1} aria-label={\`Select \${item.name}\`} aria-pressed={isOn} onClick={event => toggle(event, item)} {...stylex.props(s.tick, isOn && s.tickOn)}>
                  {isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
                </button>
                <div {...stylex.props(s.cardFoot)}>
                  <span {...stylex.props(s.cardKind)}>
                    <KindGlyph kind={kindOf(item)} size={22} />
                  </span>
                  <div {...stylex.props(s.grow)}>
                    <div title={item.name} {...stylex.props(s.strong, s.clip)}>
                      {item.name}
                    </div>
                    <div {...stylex.props(s.secondary, s.clip)}>
                      {whenLabel(item.ago)}, {item.owner === ME ? 'you' : first(item.owner)}
                    </div>
                  </div>
                  {item.isStarred && <Icon icon={StarIcon} size="xsm" fill="currentColor" style={{color: 'var(--drive-star)'}} label="Starred" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  const list = (
    <>
      <div {...stylex.props(s.listHead)}>
        {sortButton('name', 'Name')}
        <span {...stylex.props(s.wide)}>{sortButton('owner', 'Owner')}</span>
        <span {...stylex.props(s.wide)}>{sortButton('ago', 'Changed')}</span>
        <span {...stylex.props(s.end)}>{sortButton('size', 'Size')}</span>
      </div>
      {shown.map(item => {
        const isOn = isMarked(item.id);
        const isCursor = hasFocus && cursor === item.id;
        const drops = item.art === null ? dropProps(item.id) : {};
        return (
          <div key={item.id} {...optionProps(item)} {...drops} {...stylex.props(s.line, isOn && s.lineOn, dropId === item.id && s.lineDrop, isCursor && s.cursor)}>
            <span {...stylex.props(s.row)} style={{minWidth: 0}}>
              <KindGlyph kind={kindOf(item)} size={20} />
              <span {...stylex.props(s.clip, s.strong)}>{item.name}</span>
              {item.isStarred && <Icon icon={StarIcon} size="xsm" fill="currentColor" style={{color: 'var(--drive-star)', flexShrink: 0}} label="Starred" />}
            </span>
            <span {...stylex.props(s.wide)}>
              <Avatar name={item.owner} size={20} />
              <span {...stylex.props(s.clip)}>{first(item.owner)}</span>
            </span>
            <span {...stylex.props(s.wide, s.secondary, s.tabular)}>{whenLabel(item.ago)}</span>
            <span {...stylex.props(s.end, s.secondary, s.tabular)}>{sizeLabel(sizeOf(items, item))}</span>
          </div>
        );
      })}
    </>
  );

  const moveMenu = (
    <DropdownMenu
      button={{label: 'Move to', variant: 'ghost', size: 'sm', isIconOnly: true, icon: <Icon icon={FolderInputIcon} size="sm" />, tooltip: 'Move'}}
      hasChevron={false}
      alignment="end"
      items={places.filter(p => !picked.includes(p.id)).map(p => ({
        label: p.name,
        icon: p.depth === 0 ? <span {...stylex.props(s.driveMark)}>{p.name[0]}</span> : <FolderGlyph size={20} />,
        onClick: () => move(picked, p.id),
      }))}
    />
  );

  const isListEmpty = shown.length === 0;
  const lookList = files;
  const step = (by: number) => {
    const at = lookList.findIndex(i => i.id === lookId);
    const next = lookList[(at + by + lookList.length) % lookList.length];
    if (!next) return;
    setLookId(next.id);
    setPicked([next.id]);
    setCursor(next.id);
  };

  const inspector = <Inspector item={single} items={items} scope={isPlace ? scope : 'atlas'} onLook={() => single && setLookId(single.id)} onOpenFolder={go} onStar={star} onRole={setRole} />;
  const isPanelShown = hasInspector && isInspecting && !isTrash;

  return (
    <div style={VARS} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider height={60} padding={0} style={{paddingInline: isPhone ? 16 : 20}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <CommonsMark />
                <span {...stylex.props(s.hideOnPhone)}>Commons Drive</span>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput label="Search every drive" isLabelHidden placeholder="Search every drive" startIcon={SearchIcon} size="lg" hasClear value={query} onChange={value => { setQuery(value); setPicked([]); }} width="100%" />
              </div>
              <div {...stylex.props(s.spacer)} />
              <DropdownMenu
                button={{label: 'New', variant: 'primary', size: 'lg', icon: <Icon icon={PlusIcon} size="sm" color="inherit" />}}
                hasChevron={false}
                alignment="end"
                items={[
                  {label: 'Folder', icon: <Icon icon={FolderPlusIcon} size="sm" />, onClick: makeFolder},
                  {label: 'Upload a file', icon: <Icon icon={UploadIcon} size="sm" />, isDisabled: isUploading, onClick: startUpload},
                ]}
              />
              <span {...stylex.props(s.hideOnPhone)}>
                <Avatar name={ME} size={32} tooltip="Marcus Webb, marcus@kestrel.co" />
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={232} padding={0}>
              {side}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.bar)}>
                {isPhone && (
                  <Selector
                    label="Place"
                    isLabelHidden
                    width="100%"
                    size="lg"
                    value={isPlace ? drive.id : scope}
                    onChange={go}
                    options={[...DRIVES.map(d => ({value: d.id, label: d.name})), {value: 'starred', label: 'Starred'}, {value: 'trash', label: 'Trash'}]}
                  />
                )}
                <div {...stylex.props(s.crumbs)}>
                  {needle ? (
                    <span aria-live="polite" {...stylex.props(s.strong)}>
                      {shown.length === 1 ? '1 match' : \`\${shown.length} matches\`}
                    </span>
                  ) : isPhone && crumbPath.length === 0 ? (
                    <span {...stylex.props(s.secondary, s.tabular)}>{shown.length} items</span>
                  ) : isPlace ? (
                    <Breadcrumbs>
                      {[{id: drive.id, name: drive.name}, ...crumbPath].map((place, i, all) => (
                        <BreadcrumbItem key={place.id} isCurrent={i === all.length - 1} onClick={i === all.length - 1 ? undefined : () => go(place.id)} {...dropProps(place.id)}>
                          {place.name}
                        </BreadcrumbItem>
                      ))}
                    </Breadcrumbs>
                  ) : (
                    <span {...stylex.props(s.strong)}>{SCOPE_NAMES[scope]}</span>
                  )}
                </div>
                <SegmentedControl label="View" value={view} onChange={setView}>
                  <SegmentedControlItem value="grid" label="Grid" isLabelHidden icon={<Icon icon={LayoutGridIcon} size="sm" />} />
                  <SegmentedControlItem value="list" label="List" isLabelHidden icon={<Icon icon={ListIcon} size="sm" />} />
                </SegmentedControl>
                {!isTrash && (
                  <IconButton
                    label={isPanelShown ? 'Hide details' : 'Show details'}
                    tooltip={isPanelShown ? 'Hide details' : 'Show details'}
                    variant={isPanelShown ? 'secondary' : 'ghost'}
                    icon={<Icon icon={InfoIcon} size="sm" />}
                    onClick={() => (hasInspector ? setIsInspecting(v => !v) : setIsDrawerOpen(true))}
                  />
                )}
              </div>

              {(picked.length > 1 || (isTrash && picked.length > 0)) && (
                <div {...stylex.props(s.picked)}>
                  <IconButton label="Clear selection" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setPicked([])} />
                  <span aria-live="polite" {...stylex.props(s.pickedText)}>
                    {picked.length} selected, {sizeLabel(chosenKb)}
                  </span>
                  {isTrash ? (
                    <Button label="Put back" variant="ghost" size="sm" icon={<Icon icon={RotateCcwIcon} size="sm" />} onClick={() => restore(picked)} />
                  ) : (
                    <>
                      <IconButton label="Star" tooltip="Star" variant="ghost" size="sm" icon={<Icon icon={StarIcon} size="sm" />} onClick={() => change(picked, i => ({...i, isStarred: true}))} />
                      {moveMenu}
                      <IconButton label="Move to trash" tooltip="Trash" variant="ghost" size="sm" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => trash(picked)} />
                    </>
                  )}
                </div>
              )}

              <div
                ref={box}
                role="listbox"
                aria-label="Files"
                aria-multiselectable="true"
                aria-activedescendant={cursor ? \`item-\${cursor}\` : undefined}
                tabIndex={0}
                onKeyDown={onKeyDown}
                onFocus={event => setHasFocus(event.currentTarget.matches(':focus-visible'))}
                onBlur={() => setHasFocus(false)}
                onClick={event => event.target === event.currentTarget && setPicked([])}
                {...stylex.props(s.scroll)}>
                {isListEmpty ? (
                  <EmptyState
                    title={needle ? \`Nothing called “\${query.trim()}”\` : isTrash ? 'The trash is empty' : scope === 'starred' ? 'No starred files' : 'This folder is empty'}
                    description={needle ? 'Try part of the name.' : isTrash ? 'Deleted files wait here until you put them back.' : scope === 'starred' ? 'Star a file to keep it close.' : 'Drop files here, or add one.'}
                    actions={needle ? <Button label="Clear search" variant="secondary" onClick={() => setQuery('')} /> : isPlace ? <Button label="Upload a file" variant="secondary" isDisabled={isUploading} onClick={startUpload} /> : undefined}
                  />
                ) : view === 'grid' ? (
                  grid
                ) : (
                  list
                )}
              </div>

              {upload && (
                <div role="status" {...stylex.props(s.upload)}>
                  <KindGlyph kind="video" size={22} />
                  <div>
                    <div {...stylex.props(s.spread)}>
                      <span {...stylex.props(s.strong, s.clip)}>Launch teaser.mp4</span>
                      <span {...stylex.props(s.secondary, s.tabular)}>{sizeLabel(960 * upload.done)} of 96 MB</span>
                    </div>
                    <div {...stylex.props(s.uploadTrack)}>
                      <div {...stylex.props(s.uploadFill, s.scale(upload.done / 100))} />
                    </div>
                  </div>
                  <IconButton label="Cancel upload" variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setUpload(null)} />
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isPanelShown ? (
            <LayoutPanel hasDivider width={328} padding={0} role="complementary" label="Details">
              {inspector}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!hasInspector && (
        <Drawer isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen} label="Details" width="min(360px, 92vw)" padding={0}>
          <div style={{display: 'flex', justifyContent: 'flex-end', padding: '12px 12px 0'}}>
            <IconButton label="Close details" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsDrawerOpen(false)} />
          </div>
          {inspector}
        </Drawer>
      )}
      <Dialog
        isOpen={look !== null}
        onOpenChange={isOpen => !isOpen && setLookId(null)}
        onKeyDown={event => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
          if (event.key === ' ') {
            event.preventDefault();
            setLookId(null);
          }
        }}
        width={860}
        padding={0}
        purpose="info"
        aria-label={look?.name ?? 'File'}>
        {look?.art && (
          <div {...stylex.props(s.look)}>
            <div {...stylex.props(s.lookArt)}>
              <FileArt art={look.art} />
            </div>
            <div {...stylex.props(s.lookBar)}>
              <KindGlyph kind={kindOf(look)} size={28} />
              <div {...stylex.props(s.grow)}>
                <div {...stylex.props(s.strong, s.clip)}>{look.name}</div>
                <div {...stylex.props(s.secondary, s.tabular, s.clip)}>
                  {sizeLabel(look.kb)}, {whenLabel(look.ago).toLowerCase()} by {look.owner === ME ? 'you' : first(look.owner)}
                </div>
              </div>
              <IconButton label="Previous file" variant="ghost" isDisabled={lookList.length < 2} icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => step(-1)} />
              <IconButton label="Next file" variant="ghost" isDisabled={lookList.length < 2} icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => step(1)} />
              <Button label="Done" variant="primary" onClick={() => setLookId(null)} />
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

export default function OfficeSharedDrive() {
  return (
    <ToastViewport position="bottomStart">
      <SharedDrive />
    </ToastViewport>
  );
}
`;export{e as default};