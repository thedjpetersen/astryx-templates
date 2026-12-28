var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Workspace Files Browser: the files a small team and its assistant both write.
 * A bakery is opening a second shop, and everything about it lives here.
 *
 * Frame: LayoutHeader (mark, search, upload), a 288px LayoutPanel with the file
 * tree, a fluid viewer, and a 288px history panel.
 *
 * Each kind of file opens as what it is: Markdown as a page, CSV as a table you
 * can sort, SVG as a picture you can zoom, a color list as swatches, code as
 * code. All of them have a source view, can be edited, and can be downloaded.
 * Picking a version shows what it changed, line by line, and can bring it back.
 * Search looks inside files. Uploading a name that exists adds a version.
 *
 * Responsive contract:
 * - >1180px: tree, viewer, history.
 * - 761-1180px: history moves into a Drawer behind a clock button.
 * - <=760px: the tree and the open file each take the whole screen, with a back
 *   button between them.
 *
 * Fixture policy: fixed files and dates around June 11, 2026. Every preview and
 * size is worked out from the file's own text. No network.
 */

import {useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {TreeList, type TreeListItemData} from '@astryxdesign/core/TreeList';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  DownloadIcon,
  HistoryIcon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Kind = 'page' | 'table' | 'picture' | 'colors' | 'code' | 'text' | 'other';
type Author = 'Crumb' | 'Nia' | 'Tomás' | 'You';

interface Version {
  id: string;
  by: Author;
  when: string;
  what: string;
  body: string;
}

interface WorkFile {
  path: string;
  /** Newest first. The first one is the file as it stands. */
  versions: Version[];
  /** Set for uploaded pictures the browser holds. */
  url?: string;
  /** Set when the file is not text. */
  bytes?: number;
}

const OPENING_1 = \`# Opening day

**Saturday, June 27.** Doors at 7:30 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:30 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes.
\`;

const OPENING_2 = \`# Opening day

**Saturday, June 27.** Doors at 7:30 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested
- [ ] Neighbors told about the early van

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:00 AM | Coffee machine warm | Sol |
| 7:30 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes.
\`;

const OPENING_3 = \`# Opening day

**Saturday, June 27.** Doors at 8:00 AM, 14 Tanner Street.

## The night before

- [x] Rye and country starters fed
- [x] Neighbors told about the early van
- [ ] 60 kg of dough shaped and in the cold room
- [ ] Card reader charged and tested

## The morning

| Time | What | Who |
| --- | --- | --- |
| 3:30 AM | Ovens on | Tomás |
| 4:15 AM | First loaves in | Tomás, Bea |
| 6:00 AM | Pastry in | Nia |
| 7:00 AM | Coffee machine warm | Sol |
| 8:00 AM | Doors open | Everyone |

## If something breaks

Call the old shop first. They can send 80 loaves in 25 minutes. If the power goes, the ovens hold their heat for about 40 minutes.
\`;

const PERMITS = \`# Permits

The city needs four things before we can sell bread at Tanner Street.

- [x] Food business registration, sent April 30
- [x] Fire inspection, passed May 28
- [ ] Sign permit, waiting on the drawing in design/sign.svg
- [ ] Outdoor tables, decided June 18

## Who to call

Ms. Adeyemi at the permit desk answers fastest before 10 AM.
\`;

const QUOTES = \`Oven,Supplier,Loaves per bake,Price,Weeks to arrive,Warranty years
Bassanina Leo 3,Forno Supply,96,18400,3,2
Revent 724,Nordic Bake,120,24950,7,5
Miwe Condo,Hartmann,84,16200,5,3
Used Bongard 2016,Ridley Auctions,110,8900,1,0
\`;

const BREAK_EVEN = \`// How many loaves a day until Tanner Street pays for itself?

const monthly = {
  rent: 4200,
  wages: 13800,
  power: 1150,
  oven: 18400 / 36, // three years of payments
};

const price = 6.5;
const ingredients = 1.4;
const openDays = 26;

const cost = Object.values(monthly).reduce((sum, item) => sum + item, 0);

export const loavesPerDay = Math.ceil(cost / (price - ingredients) / openDays);
// 149
\`;

const SIGN = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#EFE6D2"/>
  <rect x="70" y="16" width="8" height="52" fill="#23302A"/>
  <rect x="562" y="16" width="8" height="52" fill="#23302A"/>
  <rect x="40" y="60" width="560" height="240" rx="14" fill="#1F4D3A"/>
  <rect x="52" y="72" width="536" height="216" rx="8" fill="none" stroke="#F2C96D" stroke-width="3"/>
  <g fill="#F2C96D">
    <path d="M92 214c0-46 34-74 76-74s76 28 76 74c0 10-8 16-18 16H110c-10 0-18-6-18-16z"/>
    <g stroke="#1F4D3A" stroke-width="7" stroke-linecap="round">
      <path d="M132 166l14 34"/><path d="M162 156l14 40"/><path d="M194 162l12 34"/>
    </g>
  </g>
  <text x="276" y="186" fill="#F7EFDD" font-family="Georgia, 'Noto Serif', serif" font-size="64" font-weight="700" textLength="232" lengthAdjust="spacingAndGlyphs">Second</text>
  <text x="276" y="246" fill="#F7EFDD" font-family="Georgia, 'Noto Serif', serif" font-size="64" font-weight="700" textLength="136" lengthAdjust="spacingAndGlyphs">Rise</text>
  <text x="428" y="246" fill="#F2C96D" font-family="Georgia, 'Noto Serif', serif" font-size="26" textLength="80" lengthAdjust="spacingAndGlyphs">bakery</text>
</svg>
\`;

const FLOOR = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" font-family="Helvetica, Arial, sans-serif" font-size="15">
  <rect width="640" height="400" fill="#F4F6F2"/>
  <g fill="none" stroke="#23302A" stroke-width="6">
    <path d="M40 40H600V360H420M340 360H40V40"/>
    <path d="M330 40V200M330 260V360" stroke-width="4"/>
  </g>
  <path d="M340 360a80 80 0 0 1 80-80v80" fill="none" stroke="#7E8F86" stroke-width="2"/>
  <g fill="#CFE0D5" stroke="#1F6B4B" stroke-width="2">
    <rect x="60" y="60" width="120" height="70"/><rect x="60" y="150" width="70" height="120"/>
    <rect x="170" y="190" width="120" height="60"/><rect x="200" y="60" width="100" height="50"/>
  </g>
  <rect x="380" y="170" width="190" height="34" fill="#F2DDA6" stroke="#A9781C" stroke-width="2"/>
  <g fill="#FFFFFF" stroke="#7E8F86" stroke-width="2">
    <circle cx="470" cy="300" r="20"/><circle cx="550" cy="300" r="20"/><circle cx="550" cy="90" r="20"/>
  </g>
  <g fill="#23302A" text-anchor="middle">
    <text x="120" y="100">Oven</text><text x="95" y="215">Cold</text><text x="230" y="225">Bench</text>
    <text x="250" y="90">Sinks</text><text x="475" y="192">Counter</text>
    <text x="180" y="330" fill="#5B6B62">Kitchen, 38 m²</text><text x="440" y="110" fill="#5B6B62">Shop, 31 m²</text>
  </g>
</svg>
\`;

const COLORS = \`{
  "Bottle green": "#1F4D3A",
  "Butter": "#F2C96D",
  "Flour": "#F7EFDD",
  "Crust": "#A65E2E",
  "Rye": "#4A3527",
  "Morning": "#BFD9E6"
}
\`;

const START = \`# Start here

We are opening a second bakery at 14 Tanner Street on Saturday, June 27.

- **plan** is what has to happen and when
- **money** is what it costs
- **design** is how it looks

Crumb keeps these files up to date after each conversation. If it changes something, the history says why.
\`;

const FILES: WorkFile[] = [
  {
    path: 'plan/opening-day.md',
    versions: [
      {
        id: 'o3',
        by: 'Crumb',
        when: 'Today, 9:12 AM',
        what: 'Moved doors to 8:00 after the call with Sol',
        body: OPENING_3,
      },
      {
        id: 'o2',
        by: 'Nia',
        when: 'Tue, 4:40 PM',
        what: 'Added coffee and the neighbors',
        body: OPENING_2,
      },
      {
        id: 'o1',
        by: 'Crumb',
        when: 'June 4',
        what: 'First plan, from Monday’s meeting',
        body: OPENING_1,
      },
    ],
  },
  {
    path: 'plan/permits.md',
    versions: [
      {
        id: 'p2',
        by: 'Crumb',
        when: 'Yesterday',
        what: 'Marked the fire inspection as passed',
        body: PERMITS,
      },
      {
        id: 'p1',
        by: 'Tomás',
        when: 'May 12',
        what: 'Started the list',
        body: PERMITS.replace(
          '- [x] Fire inspection, passed May 28',
          '- [ ] Fire inspection, May 28',
        ),
      },
    ],
  },
  {
    path: 'money/oven-quotes.csv',
    versions: [
      {id: 'q2', by: 'Crumb', when: 'Today, 8:55 AM', what: 'Added the auction oven', body: QUOTES},
      {
        id: 'q1',
        by: 'Tomás',
        when: 'June 2',
        what: 'Three quotes by phone',
        body: QUOTES.replace('Used Bongard 2016,Ridley Auctions,110,8900,1,0\\n', ''),
      },
    ],
  },
  {
    path: 'money/break-even.ts',
    versions: [
      {
        id: 'b1',
        by: 'Crumb',
        when: 'June 8',
        what: 'Worked out when we break even',
        body: BREAK_EVEN,
      },
    ],
  },
  {
    path: 'design/sign.svg',
    versions: [
      {id: 's2', by: 'Nia', when: 'Mon, 6:20 PM', what: 'Made the green darker', body: SIGN},
      {
        id: 's1',
        by: 'Crumb',
        when: 'June 1',
        what: 'First drawing',
        body: SIGN.replaceAll('#1F4D3A', '#3E8E6B'),
      },
    ],
  },
  {
    path: 'design/floor-plan.svg',
    versions: [{id: 'f1', by: 'Tomás', when: 'May 20', what: 'Traced from the lease', body: FLOOR}],
  },
  {
    path: 'design/colors.json',
    versions: [
      {id: 'c1', by: 'Nia', when: 'May 18', what: 'Picked from the old shop', body: COLORS},
    ],
  },
  {
    path: 'start-here.md',
    versions: [{id: 'n1', by: 'Nia', when: 'May 11', what: 'Wrote it', body: START}],
  },
];

const FOLDERS = ['plan', 'money', 'design'];
const TEXT_ENDINGS = ['md', 'txt', 'csv', 'ts', 'js', 'json', 'svg', 'css', 'html', 'py', 'yml'];

// ============= LOGIC =============

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const folderOf = (path: string) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
const endingOf = (path: string) => path.slice(path.lastIndexOf('.') + 1).toLowerCase();

/** “Today” and “Just now” lose their capital after a comma. Weekdays keep it. */
const inSentence = (when: string) =>
  when.replace(/^(Today|Yesterday|Just)/, word => word.toLowerCase());

function hexColors(body: string): [string, string][] | null {
  try {
    const entries = Object.entries(JSON.parse(body) as Record<string, unknown>);
    const isColors = entries.every(
      ([, value]) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value),
    );
    return entries.length > 0 && isColors ? (entries as [string, string][]) : null;
  } catch {
    return null;
  }
}

function kindOf(file: WorkFile): Kind {
  const ending = endingOf(file.path);
  if (file.url !== undefined || ending === 'svg') return 'picture';
  if (file.bytes !== undefined) return 'other';
  if (ending === 'md') return 'page';
  if (ending === 'csv') return 'table';
  if (ending === 'json') return hexColors(file.versions[0].body) ? 'colors' : 'code';
  if (ending === 'txt') return 'text';
  return 'code';
}

function sizeOf(file: WorkFile): string {
  const bytes = file.bytes ?? new TextEncoder().encode(file.versions[0].body).length;
  if (bytes < 1000) return \`\${bytes} bytes\`;
  if (bytes < 1_000_000) return \`\${(bytes / 1000).toFixed(1)} KB\`;
  return \`\${(bytes / 1_000_000).toFixed(1)} MB\`;
}

type Change = {kind: 'same' | 'add' | 'cut'; text: string};

/** Longest common subsequence, line by line. The files here are short. */
function compare(before: string, after: string): Change[] {
  const a = before.split('\\n');
  const b = after.split('\\n');
  const best = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i][j] =
        a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    }
  }
  const out: Change[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({kind: 'same', text: a[i]});
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) {
      out.push({kind: 'cut', text: a[i]});
      i++;
    } else {
      out.push({kind: 'add', text: b[j]});
      j++;
    }
  }
  return out;
}

interface Hit {
  path: string;
  line: string;
}

function search(files: WorkFile[], query: string): Hit[] {
  const want = query.trim().toLowerCase();
  if (want === '') return [];
  return files.flatMap(file => {
    const isImage = kindOf(file) === 'picture' || file.bytes !== undefined;
    const line = isImage
      ? undefined
      : file.versions[0].body.split('\\n').find(text => text.toLowerCase().includes(want));
    if (line === undefined && !file.path.toLowerCase().includes(want)) return [];
    return [
      {path: file.path, line: (line ?? '').replace(/^[#\\-\\s|[\\]x*]+/, '').replaceAll('**', '')},
    ];
  });
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 1180px)';
const PHONE = '@media (max-width: 760px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F6B4B, #8FD3AE)',
  '--color-text-accent': 'light-dark(#1F6B4B, #8FD3AE)',
  '--color-icon-accent': 'light-dark(#1F6B4B, #8FD3AE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B2A1C)',
  '--color-accent-muted': 'light-dark(#1F6B4B1A, #8FD3AE22)',
  '--color-background-body': 'light-dark(#F3F6F2, #101412)',
  '--color-background-surface': 'light-dark(#FFFFFF, #181D1A)',
  '--color-background-card': 'light-dark(#FFFFFF, #181D1A)',
  '--color-text-secondary': 'light-dark(#55635B, #A6B3AB)',
  '--color-border': 'light-dark(#E0E7E1, #2B332E)',
  '--color-border-emphasized': 'light-dark(#C5D1C8, #47534C)',
  '--wf-page': 'light-dark(#2F7D5B, #7FCBA3)',
  '--wf-table': 'light-dark(#A9781C, #EBC163)',
  '--wf-picture': 'light-dark(#B4532A, #F0A27B)',
  '--wf-code': 'light-dark(#3E63B8, #9DB8F5)',
  '--wf-add': 'light-dark(#DDF2E4, #17382A)',
  '--wf-cut': 'light-dark(#FBE3DC, #43231A)',
  '--wf-add-ink': 'light-dark(#14532F, #A9E6C3)',
  '--wf-cut-ink': 'light-dark(#8C2F14, #F7B8A2)',
  '--wf-mat': 'light-dark(#E8EDE8, #0C0F0D)',
  '--wf-mark': 'light-dark(#FBE7B2, #5A4513)',
} as CSSProperties;

const s = stylex.create({
  page: {
    position: 'relative',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  header: {
    display: 'grid',
    gridTemplateColumns: {
      default: '264px minmax(0, 440px) 1fr',
      [NARROW]: 'auto minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: 16,
    minHeight: 36,
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  brandName: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650, whiteSpace: 'nowrap'},
  phoneHide: {display: {default: 'block', [PHONE]: 'none'}},
  end: {justifySelf: 'end'},

  tree: {
    display: {default: 'block', [PHONE]: 'block'},
    backgroundColor: 'var(--color-background-body)',
  },
  treeHiddenOnPhone: {display: {default: 'block', [PHONE]: 'none'}},
  treePad: {paddingInline: 10, paddingBlock: 12},
  treeName: {
    display: 'block',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 14,
  },
  fresh: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: 'var(--color-accent)',
    flexShrink: 0,
  },

  hits: {margin: 0, padding: 0, listStyle: 'none'},
  hit: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 10,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 10,
    paddingBlock: 9,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  hitOn: {backgroundColor: 'var(--color-accent-muted)'},
  hitLine: {
    gridColumn: 2,
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    lineHeight: '18px',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  },
  mark: {backgroundColor: 'var(--wf-mark)', color: 'inherit', borderRadius: 3},
  quiet: {color: 'var(--color-text-secondary)'},
  empty: {margin: 0, paddingInline: 10, paddingBlock: 8, color: 'var(--color-text-secondary)'},

  // ---- viewer ----
  viewer: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    flexGrow: 1,
    height: '100%',
    minWidth: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  viewerHiddenOnPhone: {display: {default: 'flex', [PHONE]: 'none'}},
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    minHeight: 56,
    boxSizing: 'border-box',
    paddingInlineStart: {default: 28, [PHONE]: 8},
    paddingInlineEnd: {default: 16, [PHONE]: 8},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  crumbs: {flexGrow: 1, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap'},
  phoneOnly: {display: {default: 'none', [PHONE]: 'block'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto'},
  sheet: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 760,
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 20},
    marginInline: 'auto',
  },
  wide: {
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlock: {default: 24, [PHONE]: 16},
  },

  // ---- table ----
  tableWrap: {overflowX: 'auto'},
  table: {width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums'},
  th: {
    padding: 0,
    textAlign: 'start',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border-emphasized)',
    fontWeight: 600,
  },
  sort: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    width: '100%',
    minHeight: 40,
    paddingInline: 12,
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  sortEnd: {justifyContent: 'flex-end'},
  td: {
    paddingInline: 12,
    paddingBlock: 12,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    whiteSpace: 'nowrap',
  },
  num: {textAlign: 'end'},
  strong: {fontWeight: 600},

  // ---- picture ----
  mat: {
    position: 'relative',
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    overflow: 'auto',
    padding: {default: 40, [PHONE]: 16},
    backgroundColor: 'var(--wf-mat)',
  },
  picture: (zoom: number) => ({
    display: 'block',
    width: \`\${zoom}%\`,
    maxWidth: \`\${zoom * 8.6}px\`,
    height: 'auto',
    margin: 'auto',
    flexShrink: 0,
  }),
  zoom: {
    position: 'absolute',
    insetBlockEnd: 20,
    insetInlineStart: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-med)',
    fontVariantNumeric: 'tabular-nums',
  },
  zoomText: {minWidth: 48, textAlign: 'center'},
  stage: {position: 'relative', flex: 1, minHeight: 0},

  // ---- colors ----
  colors: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(3, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: {default: '24px 20px', [PHONE]: '20px 12px'},
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  chip: (color: string) => ({
    height: 128,
    borderRadius: 14,
    backgroundColor: color,
    boxShadow: 'inset 0 0 0 1px #00000014',
  }),
  chipText: {marginTop: 8, fontWeight: 600},
  code: {fontFamily: 'var(--font-family-code)', fontSize: 13},

  // ---- editing and changes ----
  editor: {
    display: 'block',
    flex: 1,
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 0,
    padding: {default: 28, [PHONE]: 16},
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 14, [PHONE]: 16},
    lineHeight: 1.6,
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '8px 12px',
    flexShrink: 0,
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlock: 10,
    backgroundColor: 'var(--color-accent-muted)',
  },
  noteText: {flexGrow: 1, flexBasis: 200, minWidth: 0},
  lines: {
    margin: 0,
    paddingBlock: 16,
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    lineHeight: '22px',
  },
  line: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr)',
    paddingInline: {default: 28, [PHONE]: 16},
    minHeight: 22,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  lineAdd: {backgroundColor: 'var(--wf-add)', color: 'var(--wf-add-ink)'},
  lineCut: {backgroundColor: 'var(--wf-cut)', color: 'var(--wf-cut-ink)'},

  // ---- folder ----
  rows: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '24px minmax(0, 1fr) 150px 84px 16px',
      [PHONE]: '24px minmax(0, 1fr) 16px',
    },
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    minHeight: 52,
    boxSizing: 'border-box',
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  rowName: {fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  rowFact: {
    display: {default: 'block', [PHONE]: 'none'},
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },

  // ---- history ----
  history: {paddingInline: 12, paddingBlock: 18},
  h2: {margin: 0, paddingInline: 10, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  versions: {margin: 0, marginTop: 8, padding: 0, listStyle: 'none'},
  version: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    columnGap: 10,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 10,
    paddingBlock: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: null, [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  versionOn: {backgroundColor: 'var(--color-accent-muted)'},
  versionWhat: {display: 'block', textWrap: 'pretty'},
  versionBy: {
    display: 'block',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    lineHeight: '18px',
    marginTop: 2,
  },
  face: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    borderRadius: 99,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: 12,
    fontWeight: 650,
  },

  // ---- drop ----
  drop: {
    position: 'absolute',
    inset: 12,
    zIndex: 5,
    display: 'grid',
    placeItems: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'var(--color-accent)',
    borderRadius: 18,
    backgroundColor: 'var(--color-background-popover)',
    fontSize: 20,
    fontWeight: 650,
    pointerEvents: 'none',
  },
  srOnly: {position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)'},
  drawerHead: {display: 'flex', justifyContent: 'flex-end', padding: '12px 12px 0'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill="#1F4D3A" />
      <path
        d="M5.5 18.2c0-5.3 4.2-8.7 9.5-8.7s9.5 3.4 9.5 8.7c0 1.5-1 2.3-2.4 2.3H7.9c-1.4 0-2.4-.8-2.4-2.3z"
        fill="#F2C96D"
      />
      <path
        d="M10.6 12.8l1.7 4M14.4 11.8l1.7 4.4M18.3 12.4l1.5 3.8"
        stroke="#1F4D3A"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

const GLYPH: Record<Kind, {color: string; art: ReactNode}> = {
  page: {color: 'var(--wf-page)', art: <path d="M6.5 9.5h7M6.5 12h7M6.5 14.5h4" />},
  text: {color: 'var(--wf-page)', art: <path d="M6.5 9.5h7M6.5 12h7M6.5 14.5h4" />},
  table: {color: 'var(--wf-table)', art: <path d="M6 9.2h8v6H6zM6 12.2h8M9.2 9.2v6" />},
  picture: {
    color: 'var(--wf-picture)',
    art: <path d="M5.8 15.4l2.8-3.6 2 2.2 1.4-1.5 2.2 2.9M12.6 9.4h.01" />,
  },
  colors: {
    color: 'var(--wf-picture)',
    art: <path d="M7 10h.01M10 9h.01M13 10h.01M7.4 14h5.2" strokeWidth="2.2" />,
  },
  code: {color: 'var(--wf-code)', art: <path d="M8.2 9.6L6 12l2.2 2.4M11.8 9.6L14 12l-2.2 2.4" />},
  other: {color: 'var(--color-text-secondary)', art: <path d="M7 12h6" />},
};

function FileGlyph({kind}: {kind: Kind}) {
  const {color, art} = GLYPH[kind];
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d="M4.2 1.8h7.6l4 4v11.4a1 1 0 0 1-1 1H4.2a1 1 0 0 1-1-1V2.8a1 1 0 0 1 1-1z" />
      <path d="M11.6 2v4.1h4" />
      {art}
    </svg>
  );
}

function FolderGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M2 5.2c0-.8.6-1.4 1.4-1.4h3.9l1.8 2h7.5c.8 0 1.4.6 1.4 1.4v7.6c0 .8-.6 1.4-1.4 1.4H3.4c-.8 0-1.4-.6-1.4-1.4z"
        style={{fill: 'var(--color-accent-muted)', stroke: 'var(--color-accent)'}}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Face({by}: {by: Author}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.face)}>
      {by === 'Crumb' ? (
        <svg width="17" height="17" viewBox="0 0.6 14 14">
          <path
            d="M1 9.6C1 6 3.7 3.6 7 3.6S13 6 13 9.6c0 1-.6 1.4-1.5 1.4h-9C1.6 11 1 10.6 1 9.6z"
            fill="currentColor"
          />
        </svg>
      ) : (
        by[0]
      )}
    </span>
  );
}

function Highlight({text, query}: {text: string; query: string}) {
  const at = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (at < 0 || query.trim() === '') return <>{text}</>;
  const start = Math.max(0, at - 24);
  const end = at + query.trim().length;
  return (
    <>
      {start > 0 && '…'}
      {text.slice(start, at)}
      <mark {...stylex.props(s.mark)}>{text.slice(at, end)}</mark>
      {text.slice(end)}
    </>
  );
}

function CsvTable({body}: {body: string}) {
  const [sort, setSort] = useState<{column: number; isDown: boolean} | null>(null);
  const [head, ...rows] = body
    .trim()
    .split('\\n')
    .map(line => line.split(','));
  const isNumber = head.map((_, at) =>
    rows.every(row => row[at] !== '' && !Number.isNaN(Number(row[at]))),
  );
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const [x, y] = [a[sort.column] ?? '', b[sort.column] ?? ''];
        const order = isNumber[sort.column] ? Number(x) - Number(y) : x.localeCompare(y);
        return sort.isDown ? -order : order;
      })
    : rows;
  return (
    <div {...stylex.props(s.wide)}>
      <div {...stylex.props(s.tableWrap)}>
        <table {...stylex.props(s.table)}>
          <thead>
            <tr>
              {head.map((name, at) => {
                const isOn = sort?.column === at;
                return (
                  <th
                    key={name}
                    scope="col"
                    aria-sort={isOn ? (sort.isDown ? 'descending' : 'ascending') : 'none'}
                    {...stylex.props(s.th)}>
                    <button
                      type="button"
                      onClick={() => setSort({column: at, isDown: isOn ? !sort.isDown : false})}
                      {...stylex.props(s.sort, isNumber[at] && s.sortEnd)}>
                      {name}
                      {isOn && (
                        <Icon
                          icon={sort.isDown ? ArrowDownIcon : ArrowUpIcon}
                          size="xsm"
                          color="accent"
                        />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map(row => (
              <tr key={row.join()}>
                {row.map((cell, at) => (
                  <td key={at} {...stylex.props(s.td, isNumber[at] && s.num, at === 0 && s.strong)}>
                    {isNumber[at] ? Number(cell).toLocaleString('en-US') : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Picture({file, body}: {file: WorkFile; body: string}) {
  const [zoom, setZoom] = useState(100);
  const src = file.url ?? \`data:image/svg+xml;utf8,\${encodeURIComponent(body)}\`;
  return (
    <div {...stylex.props(s.stage)}>
      <div {...stylex.props(s.mat)}>
        <img src={src} alt={nameOf(file.path)} {...stylex.props(s.picture(zoom))} />
      </div>
      <div {...stylex.props(s.zoom)}>
        <IconButton
          label="Zoom out"
          size="sm"
          variant="ghost"
          icon={<Icon icon={MinusIcon} size="sm" />}
          isDisabled={zoom <= 50}
          onClick={() => setZoom(zoom - 25)}
        />
        <span aria-live="polite" {...stylex.props(s.zoomText)}>
          {zoom}%
        </span>
        <IconButton
          label="Zoom in"
          size="sm"
          variant="ghost"
          icon={<Icon icon={PlusIcon} size="sm" />}
          isDisabled={zoom >= 200}
          onClick={() => setZoom(zoom + 25)}
        />
      </div>
    </div>
  );
}

function Swatches({body}: {body: string}) {
  return (
    <div {...stylex.props(s.sheet)}>
      <ul {...stylex.props(s.colors)}>
        {(hexColors(body) ?? []).map(([name, color]) => (
          <li key={name}>
            <div {...stylex.props(s.chip(color))} />
            <div {...stylex.props(s.chipText)}>{name}</div>
            <div {...stylex.props(s.quiet, s.code)}>{color}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LANGUAGE: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  json: 'json',
  md: 'markdown',
  svg: 'html',
  html: 'html',
  css: 'css',
  py: 'python',
  yml: 'yaml',
};

function Source({path, body}: {path: string; body: string}) {
  return (
    <div {...stylex.props(s.scroll)}>
      <div {...stylex.props(s.wide)}>
        <CodeBlock
          code={body.trimEnd()}
          language={LANGUAGE[endingOf(path)] ?? 'plaintext'}
          hasLineNumbers
          isWrapped
          width="100%"
        />
      </div>
    </div>
  );
}

function Preview({file, body, isSource}: {file: WorkFile; body: string; isSource: boolean}) {
  const kind = kindOf(file);
  if (kind === 'other') {
    return (
      <div {...stylex.props(s.scroll)}>
        <EmptyState
          title="No preview for this kind of file"
          description="You can still download it."
          icon={<FileGlyph kind="other" />}
        />
      </div>
    );
  }
  if (isSource || kind === 'code') return <Source path={file.path} body={body} />;
  if (kind === 'picture') return <Picture key={file.path} file={file} body={body} />;
  return (
    <div {...stylex.props(s.scroll)}>
      {kind === 'table' && <CsvTable key={file.path} body={body} />}
      {kind === 'colors' && <Swatches body={body} />}
      {(kind === 'page' || kind === 'text') && (
        <div {...stylex.props(s.sheet)}>
          <Markdown>{body}</Markdown>
        </div>
      )}
    </div>
  );
}

function Changes({before, after}: {before: string; after: string}) {
  return (
    <div {...stylex.props(s.scroll)}>
      <div {...stylex.props(s.lines)}>
        {compare(before, after).map((change, at) => (
          <div
            key={at}
            {...stylex.props(
              s.line,
              change.kind === 'add' && s.lineAdd,
              change.kind === 'cut' && s.lineCut,
            )}>
            <span
              aria-label={
                change.kind === 'add' ? 'Added' : change.kind === 'cut' ? 'Removed' : undefined
              }>
              {change.kind === 'add' ? '+' : change.kind === 'cut' ? '−' : ''}
            </span>
            <span>{change.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function History({
  file,
  openVersion,
  onOpen,
}: {
  file: WorkFile;
  openVersion: string | null;
  onOpen: (id: string | null) => void;
}) {
  return (
    <div {...stylex.props(s.history)}>
      <h2 {...stylex.props(s.h2)}>History</h2>
      <ol {...stylex.props(s.versions)}>
        {file.versions.map(version => {
          const isOn = version.id === openVersion;
          return (
            <li key={version.id}>
              <button
                type="button"
                aria-pressed={isOn}
                onClick={() => onOpen(isOn ? null : version.id)}
                {...stylex.props(s.version, isOn && s.versionOn)}>
                <Face by={version.by} />
                <span>
                  <span {...stylex.props(s.versionWhat)}>{version.what}</span>
                  <span {...stylex.props(s.versionBy)}>
                    {version.by}, {inSentence(version.when)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ============= PAGE =============

export default function WorkspaceFilesBrowser() {
  const toast = useToast();
  const isPhone = useMediaQuery('(max-width: 760px)');
  const isNarrow = useMediaQuery('(max-width: 1180px)');
  const [files, setFiles] = useState(FILES);
  /** A file path, or a folder ending in a slash. */
  const [open, setOpen] = useState('plan/opening-day.md');
  const [isTreeOnPhone, setIsTreeOnPhone] = useState(true);
  const [fresh, setFresh] = useState<string[]>(['money/oven-quotes.csv', 'plan/permits.md']);
  const [query, setQuery] = useState('');
  const [isSource, setIsSource] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const file = files.find(item => item.path === open);
  const folder = file ? folderOf(file.path) : open.replace(/\\/$/, '');
  const kind = file ? kindOf(file) : null;
  const hits = useMemo(() => search(files, query), [files, query]);

  function show(path: string) {
    setOpen(path);
    setIsTreeOnPhone(false);
    setIsSource(false);
    setDraft(null);
    setVersion(null);
    setFresh(all => all.filter(item => item !== path));
  }

  function save(path: string, body: string, what: string) {
    setFiles(all =>
      all.map(item =>
        item.path === path
          ? {
              ...item,
              versions: [
                {
                  id: \`v\${item.versions.length + 1}-\${path}\`,
                  by: 'You',
                  when: 'Just now',
                  what,
                  body,
                },
                ...item.versions,
              ],
            }
          : item,
      ),
    );
  }

  function remove(gone: WorkFile) {
    const at = files.indexOf(gone);
    setFiles(all => all.filter(item => item !== gone));
    show(\`\${folderOf(gone.path)}/\`);
    const dismiss = toast({
      body: \`Deleted \${nameOf(gone.path)}\`,
      endContent: (
        <Button
          label="Undo"
          size="sm"
          variant="ghost"
          onClick={() => {
            setFiles(all => [...all.slice(0, at), gone, ...all.slice(at)]);
            show(gone.path);
            dismiss();
          }}
        />
      ),
    });
  }

  function duplicate(from: WorkFile) {
    const dot = from.path.lastIndexOf('.');
    let copy = \`\${from.path.slice(0, dot)}-copy\${from.path.slice(dot)}\`;
    while (files.some(item => item.path === copy)) copy = copy.replace('-copy', '-copy-copy');
    const first: Version = {
      ...from.versions[0],
      id: \`copy-\${copy}\`,
      by: 'You',
      when: 'Just now',
      what: \`Copied from \${nameOf(from.path)}\`,
    };
    setFiles(all => [...all, {...from, path: copy, versions: [first]}]);
    show(copy);
  }

  function download(from: WorkFile) {
    const url =
      from.url ?? URL.createObjectURL(new Blob([from.versions[0].body], {type: 'text/plain'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = nameOf(from.path);
    link.click();
    if (from.url === undefined) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function upload(list: FileList | null) {
    if (!list || list.length === 0) return;
    const added = await Promise.all(
      [...list].map(async (item): Promise<WorkFile> => {
        const path = folder === '' ? item.name : \`\${folder}/\${item.name}\`;
        const isText = TEXT_ENDINGS.includes(endingOf(item.name));
        const isPicture = !isText && item.type.startsWith('image/');
        return {
          path,
          url: isPicture ? URL.createObjectURL(item) : undefined,
          bytes: isText ? undefined : item.size,
          versions: [
            {
              id: \`up-\${path}-\${files.length}\`,
              by: 'You',
              when: 'Just now',
              what: 'Uploaded',
              body: isText ? await item.text() : '',
            },
          ],
        };
      }),
    );
    const known = files.filter(item => added.some(next => next.path === item.path));
    setFiles(all => {
      const kept = all.map(item => {
        const next = added.find(one => one.path === item.path);
        return next
          ? {
              ...next,
              versions: [
                {...next.versions[0], id: \`\${next.versions[0].id}-\${item.versions.length}\`},
                ...item.versions,
              ],
            }
          : item;
      });
      return [...kept, ...added.filter(next => !all.some(item => item.path === next.path))];
    });
    show(added[0].path);
    toast({
      body:
        added.length > 1
          ? \`Added \${added.length} files to \${folder || 'the workspace'}\`
          : known.length > 0
            ? \`\${nameOf(added[0].path)} has a new version\`
            : \`Added \${nameOf(added[0].path)}\`,
    });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setIsDropping(false);
    void upload(event.dataTransfer.files);
  }

  function fileItem(item: WorkFile): TreeListItemData {
    return {
      id: item.path,
      label: <span {...stylex.props(s.treeName)}>{nameOf(item.path)}</span>,
      startContent: <FileGlyph kind={kindOf(item)} />,
      endContent: fresh.includes(item.path) ? (
        <span role="img" aria-label="Changed since you looked" {...stylex.props(s.fresh)} />
      ) : undefined,
      isSelected: item.path === open,
      onClick: () => show(item.path),
    };
  }

  const tree: TreeListItemData[] = [
    ...FOLDERS.map(name => ({
      id: \`\${name}/\`,
      label: <span {...stylex.props(s.treeName)}>{name}</span>,
      startContent: <FolderGlyph />,
      isExpanded: true,
      isSelected: open === \`\${name}/\`,
      onClick: () => show(\`\${name}/\`),
      children: files.filter(item => folderOf(item.path) === name).map(fileItem),
    })),
    ...files.filter(item => folderOf(item.path) === '').map(fileItem),
  ];

  const at = file ? file.versions.findIndex(item => item.id === version) : -1;
  const looking = file && at >= 0 ? file.versions[at] : null;
  const canEdit = file !== undefined && file.url === undefined && file.bytes === undefined;
  const inFolder = files.filter(item => folderOf(item.path) === folder);

  const history = file && (
    <History
      file={file}
      openVersion={version}
      onOpen={id => {
        setVersion(id);
        setDraft(null);
        setIsHistoryOpen(false);
      }}
    />
  );

  return (
    <div
      style={brandVars}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setIsDropping(true);
      }}
      onDragLeave={event => {
        if (event.relatedTarget === null) setIsDropping(false);
      }}
      onDrop={onDrop}
      {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <h1 {...stylex.props(s.brandName, s.phoneHide)}>Second Rise</h1>
              </div>
              <TextInput
                label="Search files"
                isLabelHidden
                size="lg"
                width="100%"
                placeholder={isPhone ? 'Search' : 'Search names and contents'}
                startIcon={SearchIcon}
                hasClear
                value={query}
                onChange={text => {
                  setQuery(text);
                  setIsTreeOnPhone(true);
                }}
                onEnter={() => hits[0] && show(hits[0].path)}
              />
              <div {...stylex.props(s.end)}>
                <Button
                  label="Upload"
                  size="lg"
                  variant="primary"
                  icon={<Icon icon={UploadIcon} size="sm" color="inherit" />}
                  onClick={() => picker.current?.click()}
                />
                <input
                  ref={picker}
                  type="file"
                  multiple
                  tabIndex={-1}
                  aria-label="Choose files to upload"
                  {...stylex.props(s.srOnly)}
                  onChange={event => {
                    void upload(event.target.files).then(() => {
                      if (picker.current) picker.current.value = '';
                    });
                  }}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          <LayoutPanel
            label="Files"
            width={isPhone ? '100%' : 288}
            padding={0}
            hasDivider={!isPhone}
            isScrollable
            xstyle={[s.tree, !isTreeOnPhone && s.treeHiddenOnPhone]}>
            <div {...stylex.props(s.treePad)}>
              {query.trim() === '' ? (
                <TreeList items={tree} density="balanced" aria-label="Files" />
              ) : hits.length === 0 ? (
                <p {...stylex.props(s.empty)}>Nothing mentions “{query.trim()}”.</p>
              ) : (
                <ul {...stylex.props(s.hits)}>
                  {hits.map(hit => {
                    const found = files.find(item => item.path === hit.path);
                    return (
                      <li key={hit.path}>
                        <button
                          type="button"
                          onClick={() => show(hit.path)}
                          {...stylex.props(s.hit, hit.path === open && s.hitOn)}>
                          {found && <FileGlyph kind={kindOf(found)} />}
                          <span {...stylex.props(s.treeName)}>
                            <Highlight text={nameOf(hit.path)} query={query} />
                          </span>
                          {hit.line !== '' && (
                            <span {...stylex.props(s.hitLine)}>
                              <Highlight text={hit.line} query={query} />
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </LayoutPanel>
        }
        content={
          <LayoutContent
            padding={0}
            isScrollable={false}
            xstyle={isTreeOnPhone ? s.viewerHiddenOnPhone : undefined}>
            <section aria-label={file ? nameOf(file.path) : folder} {...stylex.props(s.viewer)}>
              <div {...stylex.props(s.bar)}>
                <span {...stylex.props(s.phoneOnly)}>
                  <IconButton
                    label="All files"
                    size="lg"
                    variant="ghost"
                    icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                    onClick={() => setIsTreeOnPhone(true)}
                  />
                </span>
                <div {...stylex.props(s.crumbs)}>
                  <Breadcrumbs>
                    {file && folder !== '' && (
                      <BreadcrumbItem onClick={() => show(\`\${folder}/\`)}>{folder}</BreadcrumbItem>
                    )}
                    <BreadcrumbItem isCurrent>{file ? nameOf(file.path) : folder}</BreadcrumbItem>
                  </Breadcrumbs>
                </div>
                {file && draft === null && !looking && (
                  <>
                    {canEdit && kind !== 'code' && kind !== 'text' && (
                      <span {...stylex.props(s.phoneHide)}>
                        <SegmentedControl
                          label="View"
                          size="sm"
                          value={isSource ? 'source' : 'preview'}
                          onChange={value => setIsSource(value === 'source')}>
                          <SegmentedControlItem value="preview" label="Preview" />
                          <SegmentedControlItem value="source" label="Source" />
                        </SegmentedControl>
                      </span>
                    )}
                    {canEdit && (
                      <Button
                        label="Edit"
                        variant="ghost"
                        icon={<Icon icon={PencilIcon} size="sm" />}
                        onClick={() => setDraft(file.versions[0].body)}
                      />
                    )}
                    {isNarrow && (
                      <IconButton
                        label="History"
                        variant="ghost"
                        icon={<Icon icon={HistoryIcon} size="sm" />}
                        onClick={() => setIsHistoryOpen(true)}
                      />
                    )}
                    <MoreMenu
                      label="More"
                      variant="ghost"
                      items={[
                        {
                          label: 'Download',
                          icon: <Icon icon={DownloadIcon} size="sm" />,
                          onClick: () => download(file),
                        },
                        {
                          label: isSource ? 'Show preview' : 'Show source',
                          isDisabled: !canEdit || kind === 'code' || kind === 'text',
                          onClick: () => setIsSource(!isSource),
                        },
                        {label: 'Make a copy', onClick: () => duplicate(file)},
                        {type: 'divider'},
                        {label: 'Delete', variant: 'destructive', onClick: () => remove(file)},
                      ]}
                    />
                  </>
                )}
                {file && draft !== null && (
                  <>
                    <Button label="Cancel" variant="ghost" onClick={() => setDraft(null)} />
                    <Button
                      label="Save"
                      variant="primary"
                      isDisabled={draft === file.versions[0].body}
                      onClick={() => {
                        save(file.path, draft, 'Edited by hand');
                        setDraft(null);
                      }}
                    />
                  </>
                )}
                {looking && (
                  <IconButton
                    label="Close version"
                    variant="ghost"
                    icon={<Icon icon={XIcon} size="sm" />}
                    onClick={() => setVersion(null)}
                  />
                )}
              </div>

              {file && looking && (
                <div {...stylex.props(s.note)}>
                  <span {...stylex.props(s.noteText)}>
                    What {looking.by} changed, {inSentence(looking.when)}
                  </span>
                  {at > 0 && (
                    <Button
                      label="Bring this version back"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        save(file.path, looking.body, \`Brought back \${looking.by}’s version\`);
                        setVersion(null);
                      }}
                    />
                  )}
                </div>
              )}

              {file &&
                (looking ? (
                  <Changes before={file.versions[at + 1]?.body ?? ''} after={looking.body} />
                ) : draft !== null ? (
                  <textarea
                    aria-label={\`Edit \${nameOf(file.path)}\`}
                    autoFocus
                    spellCheck={false}
                    value={draft}
                    onChange={event => setDraft(event.target.value)}
                    {...stylex.props(s.editor)}
                  />
                ) : (
                  <Preview file={file} body={file.versions[0].body} isSource={isSource} />
                ))}

              {!file && (
                <div {...stylex.props(s.scroll)}>
                  <div {...stylex.props(s.wide)}>
                    {inFolder.length === 0 ? (
                      <p {...stylex.props(s.empty)}>
                        This folder is empty. Drop files here to add them.
                      </p>
                    ) : (
                      <ul {...stylex.props(s.rows)}>
                        {inFolder.map(item => (
                          <li key={item.path}>
                            <button
                              type="button"
                              onClick={() => show(item.path)}
                              {...stylex.props(s.row)}>
                              <FileGlyph kind={kindOf(item)} />
                              <span {...stylex.props(s.rowName)}>{nameOf(item.path)}</span>
                              <span {...stylex.props(s.rowFact)}>
                                {item.versions[0].by}, {inSentence(item.versions[0].when)}
                              </span>
                              <span {...stylex.props(s.rowFact, s.num)}>{sizeOf(item)}</span>
                              <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          </LayoutContent>
        }
        end={
          !isNarrow && file ? (
            <LayoutPanel
              label="History"
              width={288}
              padding={0}
              hasDivider
              isScrollable
              xstyle={s.tree}>
              {history}
            </LayoutPanel>
          ) : undefined
        }
      />

      <Drawer
        label="History"
        isOpen={isNarrow && isHistoryOpen}
        onOpenChange={setIsHistoryOpen}
        width={340}
        padding={0}>
        <div {...stylex.props(s.drawerHead)}>
          <IconButton
            label="Close"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={() => setIsHistoryOpen(false)}
          />
        </div>
        {history}
      </Drawer>

      {isDropping && (
        <div {...stylex.props(s.drop)}>Drop to add to {folder || 'the workspace'}</div>
      )}
    </div>
  );
}
`;export{e as default};