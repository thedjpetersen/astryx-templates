var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file table-tree.tsx
 * @input Deterministic fixtures only: the "Meridian launch" shared drive of a
 *   studio file manager (folders and files with sizes in KB, owners, ISO
 *   dates, and version notes). Folder sizes, counts, shares, and type
 *   composition are all derived from the leaves, never typed twice.
 * @output Hierarchical asset table: a treegrid with rounded guide lines, a
 *   highlighted branch down to the selected row, per-row usage micro-bars
 *   (folders show their type composition), tree-aware search and type
 *   filters, sibling sorting, and a file/folder inspector.
 * @position Page template; emitted by \`astryx template table-tree\`
 *
 * Frame: LayoutHeader (drive identity, search, New folder) over a filter
 * strip | LayoutContent (sticky column header + rows, one scroll region) |
 * LayoutPanel end 344px (inspector) | LayoutFooter (path + storage meter).
 *
 * Interaction contract:
 * - Rows are one flattened list, so every level shares one column grid.
 *   Arrow keys walk rows; Right/Left open, close, and step in or out.
 * - Search and type filters keep the ancestors of every match, force those
 *   branches open, and dim the rows that are only there for context.
 * - Rename, star, new folder, and trash edit the tree itself, so sizes,
 *   counts, shares, and the storage meter all follow. Trash has Undo.
 *
 * Responsive contract:
 * - > 1240px: all columns, inspector docked.
 * - 961-1240px: the Owner column drops; the inspector stays docked.
 * - <= 960px: the inspector becomes a BottomSheet opened by tapping a row.
 * - <= 640px: rows grow to 52px and fold size + date under the name; only
 *   the usage bar stays as a column. Filter chips scroll sideways.
 *
 * Styling: StyleX over Astryx tokens. light-dark() pairs live in SCHEME as
 * inline custom properties, because the StyleX CSS pass downlevels them.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  FolderPlusIcon,
  PencilIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
} from 'lucide-react';

// ============= SCHEME =============

const SCHEME = {
  '--tt-brand': 'light-dark(#4F46E5, #A5A0FF)',
  '--tt-brand-soft': 'light-dark(rgba(79, 70, 229, 0.09), rgba(165, 160, 255, 0.15))',
  '--tt-mark': 'light-dark(rgba(79, 70, 229, 0.2), rgba(165, 160, 255, 0.36))',
  '--tt-guide': 'light-dark(#C9D3DF, #4A4E56)',
  '--tt-folder': 'light-dark(#8FA2BC, #7C8DA6)',
  '--tt-folder-back': 'light-dark(#6F84A1, #5C6B82)',
  '--tt-design': 'light-dark(#D6409F, #F27DC4)',
  '--tt-doc': 'light-dark(#2F6FEB, #74A7FF)',
  '--tt-image': 'light-dark(#0E8F8A, #41CFC8)',
  '--tt-video': 'light-dark(#DD5B00, #FF9B57)',
  '--tt-data': 'light-dark(#2B8A3E, #63CF7C)',
  '--tt-code': 'light-dark(#7A5AF0, #B49CFF)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const NO_OWNER = '@media (max-width: 1240px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

// ============= DATA =============

type Kind = 'design' | 'doc' | 'image' | 'video' | 'data' | 'code';

const KINDS: {id: Kind; label: string; noun: string}[] = [
  {id: 'video', label: 'Video', noun: 'Video'},
  {id: 'design', label: 'Design', noun: 'Design file'},
  {id: 'image', label: 'Images', noun: 'Image'},
  {id: 'data', label: 'Data', noun: 'Dataset'},
  {id: 'doc', label: 'Docs', noun: 'Document'},
  {id: 'code', label: 'Code', noun: 'Source'},
];
const KIND_NOUN = Object.fromEntries(KINDS.map(k => [k.id, k.noun])) as Record<
  Kind,
  string
>;
const kindColor = (kind: Kind) => \`var(--tt-\${kind})\`;

interface Version {
  label: string;
  by: string;
  on: string;
  note: string;
}

interface DriveNode {
  id: string;
  name: string;
  owner: string;
  /** ISO date; formatted by hand so nothing touches a clock or time zone. */
  updated: string;
  isStarred?: boolean;
  /** Files only. */
  kind?: Kind;
  kb?: number;
  versions?: Version[];
  /** Folders only. */
  children?: DriveNode[];
}

const MB = 1024;
const GB = 1024 * 1024;
const QUOTA_KB = 12 * GB;
const TODAY = '2026-07-02';

const DANA = 'Dana Whitfield';
const MIGUEL = 'Miguel Santos';
const AISHA = 'Aisha Karim';
const LENA = 'Lena Fischer';
const TOM = 'Tom Brennan';
const PRIYA = 'Priya Raman';

const file = (
  id: string,
  name: string,
  kind: Kind,
  kb: number,
  owner: string,
  updated: string,
  extra?: Partial<DriveNode>,
): DriveNode => ({id, name, kind, kb: Math.round(kb), owner, updated, ...extra});

const folder = (
  id: string,
  name: string,
  owner: string,
  updated: string,
  children: DriveNode[],
  extra?: Partial<DriveNode>,
): DriveNode => ({id, name, owner, updated, children, ...extra});

const DRIVE: DriveNode[] = [
  folder('film', 'Launch film', DANA, '2026-07-01', [
    folder('film-cuts', 'Cuts', DANA, '2026-07-01', [
      file('film-07', 'hero-film-cut-07.mov', 'video', 1.84 * GB, DANA, '2026-07-01', {
        isStarred: true,
        versions: [
          {label: 'Cut 7', by: DANA, on: '2026-07-01', note: 'Tighter open, new end card'},
          {label: 'Cut 6', by: DANA, on: '2026-06-27', note: 'Swapped the harbor sequence'},
          {label: 'Cut 5', by: MIGUEL, on: '2026-06-22', note: 'Legal: removed the partner logo'},
        ],
      }),
      file('film-06', 'hero-film-cut-06.mov', 'video', 1.79 * GB, DANA, '2026-06-27'),
      file('film-social', 'social-teaser-15s.mp4', 'video', 214 * MB, LENA, '2026-06-30'),
    ]),
    folder('film-stills', 'Stills', AISHA, '2026-06-24', [
      file('still-harbor', 'harbor-dawn-01.tiff', 'image', 148 * MB, AISHA, '2026-06-24'),
      file('still-deck', 'deck-portrait-04.tiff', 'image', 131 * MB, AISHA, '2026-06-23'),
      file('still-contact', 'contact-sheet.pdf', 'doc', 22.4 * MB, AISHA, '2026-06-24'),
    ]),
    file('film-script', 'voiceover-script.md', 'doc', 18, LENA, '2026-06-18'),
  ]),
  folder('brand', 'Brand system', MIGUEL, '2026-06-29', [
    folder('brand-logos', 'Logos', MIGUEL, '2026-06-12', [
      file('logo-word', 'meridian-wordmark.svg', 'design', 84, MIGUEL, '2026-06-12'),
      file('logo-mark', 'meridian-mark.svg', 'design', 46, MIGUEL, '2026-06-12'),
    ]),
    file('brand-kit', 'meridian-ui-kit.fig', 'design', 386 * MB, MIGUEL, '2026-06-29', {
      isStarred: true,
      versions: [
        {label: 'v4.2', by: MIGUEL, on: '2026-06-29', note: 'Added dark-mode tokens'},
        {label: 'v4.1', by: AISHA, on: '2026-06-15', note: 'Button and input refresh'},
      ],
    }),
    file('brand-guide', 'brand-guidelines-v4.pdf', 'doc', 48.6 * MB, MIGUEL, '2026-06-27'),
  ]),
  folder('site', 'Launch site', PRIYA, '2026-07-02', [
    folder('site-src', 'src', PRIYA, '2026-07-02', [
      file('site-hero', 'hero-shader.glsl', 'code', 14, PRIYA, '2026-07-02'),
      file('site-page', 'launch-page.tsx', 'code', 31, PRIYA, '2026-07-01'),
      file('site-tokens', 'tokens.json', 'code', 9, MIGUEL, '2026-06-29'),
    ]),
    file('site-mock', 'launch-page-v3.fig', 'design', 172 * MB, AISHA, '2026-06-28'),
    file('site-og', 'og-card@2x.png', 'image', 3.2 * MB, AISHA, '2026-06-30'),
  ]),
  folder('research', 'Audience research', TOM, '2026-06-25', [
    folder('research-iv', 'Interviews', TOM, '2026-06-25', [
      file('iv-reel', 'interview-highlights.mp4', 'video', 742 * MB, TOM, '2026-06-25'),
      file('iv-notes', 'interview-notes.md', 'doc', 71, TOM, '2026-06-25'),
    ]),
    file('research-panel', 'panel-responses.parquet', 'data', 268 * MB, TOM, '2026-06-20'),
    file('research-nps', 'nps-by-segment.csv', 'data', 6.8 * MB, TOM, '2026-06-20'),
  ]),
  file('run-of-show', 'launch-run-of-show.pdf', 'doc', 4.1 * MB, LENA, '2026-07-02', {
    isStarred: true,
  }),
  file('metrics', 'launch-metrics-model.xlsx', 'data', 11.7 * MB, TOM, '2026-06-30'),
];

const INITIALLY_OPEN = ['film', 'film-cuts', 'film-stills', 'brand'];
const ROOT_ID = '__drive';

// ============= FORMAT =============

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatDate(iso: string) {
  if (iso === TODAY) {
    return 'Today';
  }
  const [, month, day] = iso.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}\`;
}

function formatSize(kb: number) {
  // Switch units a little early so 1017 MB reads as 0.99 GB.
  if (kb >= 1000 * MB) {
    return \`\${(kb / GB).toFixed(2)} GB\`;
  }
  if (kb >= 1000) {
    const mb = kb / MB;
    return \`\${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB\`;
  }
  return kb === 0 ? '—' : \`\${kb} KB\`;
}

function formatShare(share: number) {
  const percent = share * 100;
  if (percent === 0) {
    return '0%';
  }
  return percent < 1 ? '<1%' : \`\${Math.round(percent)}%\`;
}

const plural = (n: number, noun: string) => \`\${n} \${noun}\${n === 1 ? '' : 's'}\`;

// ============= TREE MATH =============

interface NodeStats {
  node: DriveNode;
  kb: number;
  files: number;
  folders: number;
  byKind: Partial<Record<Kind, number>>;
  parentId: string;
  /** Ids from the top-level ancestor down to this node. */
  path: string[];
}

/** One pass over the tree: every derived number in the page reads from here. */
function indexTree(tree: DriveNode[]) {
  const index = new Map<string, NodeStats>();
  const visit = (node: DriveNode, parentId: string, above: string[]) => {
    const path = parentId === '' ? [] : [...above, node.id];
    const stats: NodeStats = {
      node, kb: node.kb ?? 0, files: 0, folders: 0, byKind: {}, parentId, path,
    };
    if (node.kind) {
      stats.files = 1;
      stats.byKind[node.kind] = stats.kb;
    }
    for (const child of node.children ?? []) {
      const below = visit(child, node.id, path);
      stats.kb += below.kb;
      stats.files += below.files;
      stats.folders += below.folders + (child.children ? 1 : 0);
      for (const kind of KINDS) {
        const add = below.byKind[kind.id];
        if (add != null) {
          stats.byKind[kind.id] = (stats.byKind[kind.id] ?? 0) + add;
        }
      }
    }
    index.set(node.id, stats);
    return stats;
  };
  visit(
    {id: ROOT_ID, name: 'Meridian launch', owner: DANA, updated: TODAY, children: tree},
    '',
    [],
  );
  return index;
}

function mapNode(
  nodes: DriveNode[],
  id: string,
  update: (node: DriveNode) => DriveNode | null,
): DriveNode[] {
  return nodes.flatMap(node => {
    if (node.id === id) {
      const next = update(node);
      return next ? [next] : [];
    }
    return node.children
      ? [{...node, children: mapNode(node.children, id, update)}]
      : [node];
  });
}

type SortKey = 'name' | 'size' | 'owner' | 'updated';
interface Sort {
  key: SortKey;
  isDescending: boolean;
}

function sortSiblings(nodes: DriveNode[], sort: Sort, index: Map<string, NodeStats>) {
  const sign = sort.isDescending ? -1 : 1;
  return [...nodes].sort((a, b) => {
    // Folders lead only in name order; by size or date the big thing wins.
    if (sort.key === 'name' && Boolean(a.children) !== Boolean(b.children)) {
      return a.children ? -1 : 1;
    }
    const by =
      sort.key === 'size'
        ? (index.get(a.id)?.kb ?? 0) - (index.get(b.id)?.kb ?? 0)
        : sort.key === 'name'
          ? a.name.localeCompare(b.name, 'en')
          : a[sort.key].localeCompare(b[sort.key], 'en');
    return by === 0 ? a.name.localeCompare(b.name, 'en') : by * sign;
  });
}

interface Row {
  node: DriveNode;
  depth: number;
  path: string[];
  isOpen: boolean;
  isLast: boolean;
  /** rails[i]: does the ancestor at depth i still have siblings below? */
  rails: boolean[];
  isMatch: boolean;
  position: number;
  siblings: number;
}

interface FlattenOptions {
  query: string;
  kind: Kind | null;
  open: ReadonlySet<string>;
  /** Branches the person closed while a filter was forcing them open. */
  closedInFilter: ReadonlySet<string>;
  sort: Sort;
  index: Map<string, NodeStats>;
}

function flattenTree(tree: DriveNode[], options: FlattenOptions) {
  const {query, kind, open, closedInFilter, sort, index} = options;
  const isFiltering = query !== '' || kind !== null;
  const matches = (node: DriveNode) =>
    node.name.toLowerCase().includes(query) &&
    (node.children ? kind === null : kind === null || node.kind === kind);
  const hasMatchBelow = (node: DriveNode): boolean =>
    (node.children ?? []).some(child => matches(child) || hasMatchBelow(child));

  const rows: Row[] = [];
  let matchCount = 0;
  const walk = (nodes: DriveNode[], path: string[], rails: boolean[], inMatch: boolean) => {
    const kept = sortSiblings(nodes, sort, index).filter(
      node => !isFiltering || inMatch || matches(node) || hasMatchBelow(node),
    );
    kept.forEach((node, i) => {
      const isMatch = isFiltering && matches(node);
      const isForced = isFiltering && hasMatchBelow(node);
      const isOpen =
        node.children != null &&
        (isForced ? !closedInFilter.has(node.id) : open.has(node.id));
      const isLast = i === kept.length - 1;
      const nodePath = [...path, node.id];
      matchCount += isMatch ? 1 : 0;
      rows.push({
        node, depth: path.length, path: nodePath, isOpen, isLast, rails,
        isMatch, position: i + 1, siblings: kept.length,
      });
      if (isOpen) {
        walk(node.children ?? [], nodePath, [...rails, !isLast], inMatch || isMatch);
      }
    });
  };
  walk(tree, [], [], false);
  return {rows, matchCount, isFiltering};
}

/** Slice-and-dice treemap in percent units; plenty for a preview tile. */
interface Tile {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
function treemap(items: {id: string; kb: number}[], x: number, y: number, w: number, h: number): Tile[] {
  if (items.length === 0) {
    return [];
  }
  if (items.length === 1) {
    return [{id: items[0].id, x, y, w, h}];
  }
  const total = items.reduce((sum, item) => sum + item.kb, 0) || 1;
  let split = 1;
  let head = items[0].kb;
  while (split < items.length - 1 && head + items[split].kb / 2 < total / 2) {
    head += items[split].kb;
    split += 1;
  }
  const ratio = Math.min(0.9, Math.max(0.1, head / total));
  // The tile is about 2.4 times wider than tall, so compare real lengths.
  return w * 2.4 >= h
    ? [
        ...treemap(items.slice(0, split), x, y, w * ratio, h),
        ...treemap(items.slice(split), x + w * ratio, y, w * (1 - ratio), h),
      ]
    : [
        ...treemap(items.slice(0, split), x, y, w, h * ratio),
        ...treemap(items.slice(split), x, y + h * ratio, w, h * (1 - ratio)),
      ];
}

// ============= STYLES =============

const COLUMNS = 'minmax(0, 1fr) 172px 84px 160px 84px 36px';
const COLUMNS_NO_OWNER = 'minmax(0, 1fr) 160px 84px 84px 36px';
const COLUMNS_PHONE = 'minmax(0, 1fr) 84px';

const s = stylex.create({
  root: {
    // A definite height, so Layout height="fill" fills the viewport.
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  // ---- header ----
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
  },
  identity: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    flexGrow: 1,
    minWidth: 0,
  },
  identityText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  meta: {
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  search: {
    position: 'relative',
    width: {default: 300, [PHONE]: '100%'},
    order: {default: 0, [PHONE]: 3},
  },
  searchHint: {
    position: 'absolute',
    insetInlineEnd: 8,
    top: '50%',
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    display: {default: 'flex', [PHONE]: 'none'},
  },
  // ---- filter strip ----
  strip: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-4)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  chips: {
    display: 'flex',
    gap: 6,
    flexGrow: 1,
    minWidth: 0,
    overflowX: 'auto',
    scrollbarWidth: 'none',
    padding: 2,
    margin: -2,
    maskImage: {
      default: 'none',
      [PHONE]: 'linear-gradient(to right, black calc(100% - 28px), transparent)',
    },
    paddingInlineEnd: {default: 2, [PHONE]: 28},
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    height: {default: 28, [PHONE]: 34},
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border)',
      ':hover': 'var(--color-border-emphasized)',
    },
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  chipOn: {
    backgroundColor: 'var(--tt-brand-soft)',
    borderColor: 'var(--tt-brand)',
    color: 'var(--color-text-primary)',
  },
  chipDot: {width: 8, height: 8, borderRadius: 2.5},
  chipCount: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', fontWeight: 400},
  stripEnd: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-1)', flexShrink: 0},
  // ---- table ----
  scroller: {height: '100%', overflow: 'auto', position: 'relative'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: COLUMNS,
      [NO_OWNER]: COLUMNS_NO_OWNER,
      [PHONE]: COLUMNS_PHONE,
    },
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    paddingInline: 'var(--spacing-4)',
    fontSize: 13.5,
  },
  head: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    height: 34,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
  },
  sortButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingInline: 6,
    marginInline: -6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  sortOn: {color: 'var(--color-text-primary)'},
  headLabel: {fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)'},
  end: {textAlign: 'end', justifySelf: 'end'},
  ownerCell: {display: {default: 'flex', [NO_OWNER]: 'none'}},
  wideCell: {display: {default: 'block', [PHONE]: 'none'}},
  bodyRow: {
    height: {default: 36, [PHONE]: 52},
    cursor: 'pointer',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
    '--tt-star': {default: '0', ':hover': '1', ':focus-visible': '1'},
  },
  rowSelected: {
    backgroundColor: {
      default: 'var(--tt-brand-soft)',
      ':hover': {default: 'var(--tt-brand-soft)', [HOVER]: 'var(--tt-brand-soft)'},
    },
  },
  name: {display: 'flex', alignItems: 'stretch', height: '100%', minWidth: 0},
  nameInner: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  nameText: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  nameLine: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineHeight: '20px',
  },
  folderName: {fontWeight: 550},
  context: {color: 'var(--color-text-secondary)', fontWeight: 400},
  nameSub: {display: {default: 'none', [PHONE]: 'block'}},
  guides: {display: 'block', flexShrink: 0, overflow: 'visible'},
  chevron: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 20,
    height: 20,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    position: 'relative',
    // Larger tap target on phones without moving the glyph off its guide.
    '::after': {
      content: '""',
      position: 'absolute',
      inset: {default: -4, [PHONE]: -14},
    },
  },
  chevronIcon: {
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0s'},
  },
  chevronOpen: {transform: 'rotate(90deg)'},
  mark: {
    backgroundColor: 'var(--tt-mark)',
    color: 'var(--color-text-primary)',
    borderRadius: 3,
    boxShadow: '0 0 0 1px var(--tt-mark)',
  },
  muted: {
    color: 'var(--color-text-secondary)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  size: {fontVariantNumeric: 'tabular-nums', fontSize: 13, whiteSpace: 'nowrap'},
  owner: {alignItems: 'center', gap: 8, minWidth: 0},
  ellipsis: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  star: {
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    marginInline: 'auto',
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-pressed)'},
    color: 'var(--color-text-secondary)',
    opacity: {default: 'var(--tt-star)', ':focus-visible': 1},
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  starOn: {opacity: 1, color: 'var(--color-warning)'},
  // ---- usage bar ----
  usage: {display: 'flex', alignItems: 'center', gap: 10},
  track: {
    display: 'flex',
    flexGrow: 1,
    height: 6,
    minWidth: 40,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'var(--color-overlay-pressed)',
  },
  fill: {display: 'flex', height: '100%', minWidth: 2, gap: 1, borderRadius: 3, overflow: 'hidden'},
  segment: {height: '100%', minWidth: 1},
  usageLabel: {width: 32, textAlign: 'end', fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  // ---- undo bar ----
  undo: {
    position: 'absolute',
    insetInline: 0,
    bottom: 'var(--spacing-4)',
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
    zIndex: 3,
    paddingInline: 'var(--spacing-4)',
  },
  undoBar: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    maxWidth: '100%',
    paddingBlock: 6,
    paddingInlineStart: 16,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    fontSize: 13,
    minWidth: 0,
  },
  contentFrame: {position: 'relative', height: '100%'},
  // ---- footer ----
  footer: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    minWidth: 0,
    minHeight: 36,
    paddingInline: 'var(--spacing-4)',
  },
  path: {
    display: {default: 'flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 4,
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  crumb: {
    borderWidth: 0,
    padding: 0,
    backgroundColor: 'transparent',
    fontSize: 12,
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  crumbLast: {color: 'var(--color-text-primary)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis'},
  storage: {display: 'flex', alignItems: 'center', gap: 10, flexGrow: {default: 0, [PHONE]: 1}},
  storageTrack: {width: {default: 160, [PHONE]: 'auto'}},
  // ---- inspector ----
  inspector: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  stage: {
    position: 'relative',
    height: 148,
    borderRadius: 'var(--radius-element)',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  stageSvg: {display: 'block', width: '100%', height: '100%'},
  tile: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    padding: 8,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-background-surface)',
    borderRadius: 8,
    color: 'var(--color-text-primary)',
    textAlign: 'start',
    overflow: 'hidden',
    cursor: 'pointer',
    filter: {default: 'none', ':hover': 'brightness(1.06) saturate(1.2)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  tileName: {fontSize: 11.5, fontWeight: 550, lineHeight: '15px', maxWidth: '100%'},
  tileSize: {fontSize: 11, lineHeight: '14px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  titleRow: {display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0},
  title: {fontSize: 15, fontWeight: 600, lineHeight: '20px', overflowWrap: 'anywhere'},
  actions: {display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap'},
  renameRow: {display: 'flex', gap: 8, alignItems: 'center'},
  grow: {flexGrow: 1, minWidth: 0},
  facts: {display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr)', rowGap: 10, margin: 0, fontSize: 13},
  factLabel: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, fontVariantNumeric: 'tabular-nums'},
  section: {display: 'flex', flexDirection: 'column', gap: 10},
  sectionTitle: {display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, margin: 0},
  legend: {display: 'flex', flexWrap: 'wrap', columnGap: 14, rowGap: 6, fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 6},
  jump: {
    display: 'grid',
    gridTemplateColumns: '18px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    minHeight: 32,
    paddingInline: 8,
    marginInline: -8,
    boxSizing: 'content-box',
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  versions: {listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column'},
  version: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    paddingInlineStart: 20,
    paddingBlockEnd: 14,
    fontSize: 13,
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 3,
      top: 6,
      width: 8,
      height: 8,
      borderRadius: '50%',
      backgroundColor: 'var(--tt-guide)',
    },
    '::after': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 6.5,
      top: 18,
      bottom: -2,
      width: 1,
      backgroundColor: 'var(--tt-guide)',
    },
  },
  versionCurrent: {'::before': {backgroundColor: 'var(--tt-brand)'}},
  versionLast: {paddingBlockEnd: 0, '::after': {display: 'none'}},
  versionHead: {display: 'flex', justifyContent: 'space-between', fontWeight: 550},
  sheet: {paddingBlockEnd: 'var(--spacing-6)'},
  hidden: {
    position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
  },
});

// ============= GLYPHS =============

/** Brand mark: a halyard line run up a mast. */
function DriveMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="32" height="32" rx="9" fill="var(--tt-brand)" />
      <path d="M12 7v18" stroke="var(--color-background-surface)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15.5 8.5 24 20.5h-8.5z" fill="var(--color-background-surface)" />
      <path d="M8 25h15" stroke="var(--color-background-surface)" strokeWidth="2.4" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

const KIND_GLYPH: Record<Kind, ReactNode> = {
  design: <path d="M5.5 11.5 9 6.5l3.5 5z" />,
  doc: <path d="M5.8 7.6h6.4M5.8 9.8h6.4M5.8 12h4" fill="none" strokeWidth="1.2" />,
  image: <path d="M5 12.4 7.6 9l1.9 2.2 1.2-1.4 2.3 2.6z" />,
  video: <path d="M7.2 6.9v5l4.2-2.5z" />,
  data: <path d="M6.2 12.4V9.6M9 12.4V6.8M11.8 12.4V8.4" fill="none" strokeWidth="1.5" />,
  code: <path d="M7.4 7.4 5.4 9.6l2 2.2M10.6 7.4l2 2.2-2 2.2" fill="none" strokeWidth="1.2" />,
};

function NodeGlyph({node, isOpen}: {node: DriveNode; isOpen?: boolean}) {
  if (node.children) {
    return (
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{flexShrink: 0}}>
        <path d="M2 4.6A1.6 1.6 0 0 1 3.6 3h3l1.7 1.8h6.1A1.6 1.6 0 0 1 16 6.4V13a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 13z" fill="var(--tt-folder-back)" />
        <path
          d={
            isOpen
              ? 'M4.4 8.1A1.3 1.3 0 0 1 5.6 7.2h10.6c.8 0 1.3.7 1.1 1.4l-1.5 5A1.4 1.4 0 0 1 14.5 14.6H3.4c-.8 0-1.3-.7-1.1-1.4z'
              : 'M2 8a1.4 1.4 0 0 1 1.4-1.4h11.2A1.4 1.4 0 0 1 16 8v5a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 13z'
          }
          fill="var(--tt-folder)"
        />
      </svg>
    );
  }
  const color = kindColor(node.kind ?? 'doc');
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{flexShrink: 0}}>
      <path
        d="M3.5 3.2c0-.9.7-1.7 1.7-1.7h5.3l4 4v9.3c0 .9-.7 1.7-1.7 1.7H5.2c-1 0-1.7-.8-1.7-1.7z"
        fill={\`color-mix(in oklab, \${color} 14%, var(--color-background-surface))\`}
        stroke={color}
        strokeWidth="1.1"
      />
      <g fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth=".4">
        {KIND_GLYPH[node.kind ?? 'doc']}
      </g>
    </svg>
  );
}

// ============= GUIDES =============

/**
 * Tree guide lines for one row. \`active[i]\` says how the selected branch
 * crosses level i: passing straight through, or turning into this row.
 */
type ActiveRail = 'through' | 'turn' | null;

function TreeGuides({
  row,
  active,
  hasActiveStub,
  indent,
  height,
}: {
  row: Row;
  active: ActiveRail[];
  hasActiveStub: boolean;
  indent: number;
  height: number;
}) {
  const {depth, rails, isLast, isOpen, node} = row;
  const mid = height / 2;
  const width = depth * indent;
  const x = (level: number) => (level - 1) * indent + 10.5;
  // Folders stop short of their chevron; files run on to the glyph.
  const elbowEnd = width + (node.children ? 3 : 17);
  const elbow = (level: number) =>
    \`M\${x(level)} 0V\${mid - 6}Q\${x(level)} \${mid} \${x(level) + 6} \${mid}H\${elbowEnd}\`;
  const levels = Array.from({length: depth}, (_unused, i) => i + 1);
  const stub = \`M\${width + 10.5} \${mid + 9}V\${height}\`;
  return (
    <svg
      {...stylex.props(s.guides)}
      // A zero-width SVG never paints, and top-level rows still need a stub.
      width={width + 1}
      style={{marginInlineEnd: -1}}
      height={height} aria-hidden="true">
      <g fill="none" stroke="var(--tt-guide)">
        {levels.map(level =>
          level === depth ? (
            <path key={level} d={isLast ? elbow(level) : \`\${elbow(level)}M\${x(level)} 0V\${height}\`} />
          ) : rails[level] ? (
            <path key={level} d={\`M\${x(level)} 0V\${height}\`} />
          ) : null,
        )}
        {isOpen && node.children?.length ? <path d={stub} /> : null}
      </g>
      <g fill="none" stroke="var(--tt-brand)" strokeWidth="1.5">
        {levels.map(level =>
          active[level] === 'through' ? (
            <path key={level} d={\`M\${x(level)} 0V\${height}\`} />
          ) : active[level] === 'turn' ? (
            <path key={level} d={elbow(level)} />
          ) : null,
        )}
        {hasActiveStub ? <path d={stub} /> : null}
      </g>
    </svg>
  );
}

function Highlight({text, query}: {text: string; query: string}) {
  const at = query === '' ? -1 : text.toLowerCase().indexOf(query);
  if (at < 0) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, at)}
      <mark {...stylex.props(s.mark)}>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/** Usage micro-bar; a folder's fill is split by the file types inside it. */
function UsageBar({stats, share, xstyle}: {stats: NodeStats; share: number; xstyle?: stylex.StyleXStyles}) {
  return (
    <div {...stylex.props(s.track, xstyle)}>
      {stats.kb > 0 ? (
        <div {...stylex.props(s.fill)} style={{width: \`\${share * 100}%\`}}>
          {KINDS.map(({id}) => {
            const kb = stats.byKind[id];
            return kb ? (
              <span key={id} {...stylex.props(s.segment)} style={{flexGrow: kb / stats.kb, backgroundColor: kindColor(id)}} />
            ) : null;
          })}
        </div>
      ) : null}
    </div>
  );
}

// ============= INSPECTOR =============

/** Illustrated thumbnail per file type; drawn, never fetched. */
function FileStage({kind}: {kind: Kind}) {
  const color = kindColor(kind);
  const soft = \`color-mix(in oklab, \${color} 16%, var(--color-background-surface))\`;
  const mid = \`color-mix(in oklab, \${color} 45%, var(--color-background-surface))\`;
  const paper = 'var(--color-background-surface)';
  const line = 'var(--color-border-emphasized)';
  const art: Record<Kind, ReactNode> = {
    video: (
      <>
        <rect width="312" height="148" fill={soft} />
        <circle cx="214" cy="62" r="20" fill={mid} />
        <path d="M0 104c40-12 74-12 118 0s96 10 194-6v50H0z" fill={mid} />
        <path d="M0 122c60-10 110 6 168 2s96-14 144-8v32H0z" fill={color} opacity=".75" />
        <path d="M112 96V48l34 48zM106 96V60L84 96z" fill={paper} />
        <path d="M78 100h76l-10 12H88z" fill={color} />
        <circle cx="156" cy="74" r="21" fill="var(--color-background-popover)" />
        <path d="M150 64.5v19l15-9.5z" fill={color} />
        <rect x="14" y="132" width="284" height="3" rx="1.5" fill={paper} opacity=".55" />
        <rect x="14" y="132" width="96" height="3" rx="1.5" fill={paper} />
      </>
    ),
    design: (
      <>
        <rect x="26" y="24" width="112" height="100" rx="8" fill={paper} stroke={line} />
        <rect x="38" y="36" width="88" height="40" rx="5" fill={soft} />
        <rect x="38" y="86" width="60" height="6" rx="3" fill={line} />
        <rect x="38" y="100" width="34" height="12" rx="6" fill={color} />
        <rect x="158" y="24" width="60" height="100" rx="8" fill={paper} stroke={color} strokeWidth="1.5" />
        <circle cx="188" cy="54" r="14" fill={mid} />
        <rect x="170" y="80" width="36" height="6" rx="3" fill={line} />
        <rect x="170" y="94" width="24" height="6" rx="3" fill={line} />
        <g fill={paper} stroke={color} strokeWidth="1.5">
          <rect x="155" y="21" width="6" height="6" /><rect x="215" y="21" width="6" height="6" />
          <rect x="155" y="121" width="6" height="6" /><rect x="215" y="121" width="6" height="6" />
        </g>
        <g>
          <rect x="238" y="24" width="48" height="20" rx="6" fill={color} />
          <rect x="238" y="50" width="48" height="20" rx="6" fill={mid} />
          <rect x="238" y="76" width="48" height="20" rx="6" fill={soft} />
        </g>
      </>
    ),
    image: (
      <>
        <rect width="312" height="148" fill={soft} />
        <circle cx="86" cy="50" r="17" fill={paper} />
        <path d="M0 118 74 70l46 32 62-56 130 74v28H0z" fill={mid} />
        <path d="M0 134 96 98l70 28 60-24 86 30v16H0z" fill={color} opacity=".8" />
      </>
    ),
    doc: (
      <>
        <rect x="96" y="18" width="120" height="150" rx="6" fill={paper} stroke={line} />
        <rect x="112" y="34" width="54" height="8" rx="4" fill={color} />
        {[54, 66, 78, 96, 108, 120].map((y, i) => (
          <rect key={y} x="112" y={y} width={[88, 84, 60, 88, 78, 86][i]} height="5" rx="2.5" fill={line} />
        ))}
      </>
    ),
    data: (
      <>
        <path d="M24 36h264M24 66h264M24 96h264M24 126h264" stroke={line} strokeDasharray="2 4" />
        {[34, 52, 44, 68, 60, 82, 76, 94].map((h, i) => (
          <rect key={i} x={34 + i * 32} y={126 - h} width="18" height={h} rx="4" fill={i > 5 ? color : mid} />
        ))}
      </>
    ),
    code: (
      <>
        {[[24, 52, 90], [40, 78, 44], [40, 38, 110], [56, 96, 40], [40, 60, 0], [24, 20, 0]].map(([x, a, b], i) => (
          <g key={i} transform={\`translate(\${x} \${26 + i * 17})\`}>
            <rect width={a} height="7" rx="3.5" fill={i % 2 ? mid : color} />
            {b ? <rect x={a + 8} width={b} height="7" rx="3.5" fill={line} /> : null}
          </g>
        ))}
      </>
    ),
  };
  return (
    <svg {...stylex.props(s.stageSvg)} viewBox="0 0 312 148" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {art[kind]}
    </svg>
  );
}

interface InspectorProps {
  stats: NodeStats;
  index: Map<string, NodeStats>;
  driveKb: number;
  isRenaming: boolean;
  onRenameStart: () => void;
  onRename: (name: string) => void;
  onStar: () => void;
  onTrash: () => void;
  onJump: (id: string) => void;
}

function RenameField({initial, onCommit}: {initial: string; onCommit: (name: string) => void}) {
  const [draft, setDraft] = useState(initial);
  const commit = () => onCommit(draft.trim() || initial);
  return (
    <div {...stylex.props(s.renameRow)}>
      <div {...stylex.props(s.grow)}>
        <TextInput
          label="Name"
          isLabelHidden
          value={draft}
          onChange={setDraft}
          onEnter={commit}
          hasAutoFocus
          size="sm"
          width="100%"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              onCommit(initial);
            }
          }}
        />
      </div>
      <Button label="Save" size="sm" variant="primary" onClick={commit} />
    </div>
  );
}

function Inspector(props: InspectorProps) {
  const {stats, index, driveKb, isRenaming, onRenameStart, onRename, onStar, onTrash, onJump} = props;
  const {node} = stats;
  const [isCopied, setIsCopied] = useState(false);
  const isRoot = node.id === ROOT_ID;
  const pathText = \`/\${stats.path.map(id => index.get(id)?.node.name ?? '').join('/')}\`;
  const children = [...(node.children ?? [])]
    .map(child => ({id: child.id, kb: index.get(child.id)?.kb ?? 0, node: child}))
    .sort((a, b) => b.kb - a.kb);
  const tiles = treemap(children.filter(child => child.kb > 0).slice(0, 6), 0, 0, 100, 100);
  const versions = node.versions ?? [
    {label: 'v1', by: node.owner, on: node.updated, note: 'Uploaded'},
  ];

  const copyPath = () => {
    void navigator.clipboard?.writeText(pathText).catch(() => undefined);
    setIsCopied(true);
  };

  return (
    <div {...stylex.props(s.inspector)}>
      <div {...stylex.props(s.stage)}>
        {node.kind ? (
          <FileStage kind={node.kind} />
        ) : tiles.length === 0 ? (
          <EmptyState isCompact title="Empty folder" description="Nothing in here yet." />
        ) : (
          tiles.map(tile => {
            const child = index.get(tile.id);
            if (!child) {
              return null;
            }
            const lead = KINDS.reduce((best, kind) =>
              (child.byKind[kind.id] ?? 0) > (child.byKind[best.id] ?? 0) ? kind : best,
            );
            const isRoomy = tile.w > 26 && tile.h > 34;
            return (
              <button
                key={tile.id}
                type="button"
                aria-label={\`Go to \${child.node.name}, \${formatSize(child.kb)}\`}
                title={\`\${child.node.name} · \${formatSize(child.kb)}\`}
                onClick={() => onJump(tile.id)}
                {...stylex.props(s.tile)}
                style={{
                  left: \`\${tile.x}%\`,
                  top: \`\${tile.y}%\`,
                  width: \`\${tile.w}%\`,
                  height: \`\${tile.h}%\`,
                  backgroundColor: \`color-mix(in oklab, \${kindColor(lead.id)} 24%, var(--color-background-surface))\`,
                }}>
                {isRoomy ? (
                  <>
                    <span {...stylex.props(s.tileName, s.ellipsis)}>{child.node.name}</span>
                    <span {...stylex.props(s.tileSize)}>{formatSize(child.kb)}</span>
                  </>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      <div {...stylex.props(s.section)}>
        {isRenaming ? (
          <RenameField initial={node.name} onCommit={onRename} />
        ) : (
          <div {...stylex.props(s.titleRow)}>
            <NodeGlyph node={node} />
            <span {...stylex.props(s.title)}>{node.name}</span>
          </div>
        )}
        {isRoot ? null : (
          <div {...stylex.props(s.actions)}>
            <Button
              label={isCopied ? 'Copied' : 'Copy path'}
              size="sm"
              variant="secondary"
              icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
              onClick={copyPath}
            />
            <IconButton label="Rename" size="sm" variant="ghost" tooltip="Rename" icon={<Icon icon={PencilIcon} size="sm" />} onClick={onRenameStart} />
            <IconButton
              label={node.isStarred ? 'Remove star' : 'Star'}
              aria-pressed={Boolean(node.isStarred)}
              size="sm"
              variant="ghost"
              tooltip={node.isStarred ? 'Remove star' : 'Star'}
              icon={
                <Icon
                  icon={StarIcon}
                  size="sm"
                  style={node.isStarred ? {color: 'var(--color-warning)', fill: 'currentColor'} : undefined}
                />
              }
              onClick={onStar}
            />
            <IconButton label="Move to trash" size="sm" variant="ghost" tooltip="Move to trash" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={onTrash} />
          </div>
        )}
      </div>

      <dl {...stylex.props(s.facts)}>
        <dt {...stylex.props(s.factLabel)}>Kind</dt>
        <dd {...stylex.props(s.factValue)}>
          {isRoot ? 'Shared drive' : node.kind ? KIND_NOUN[node.kind] : 'Folder'}
        </dd>
        {node.children ? (
          <>
            <dt {...stylex.props(s.factLabel)}>Contains</dt>
            <dd {...stylex.props(s.factValue)}>
              {plural(stats.files, 'file')}
              {stats.folders ? \`, \${plural(stats.folders, 'folder')}\` : ''}
            </dd>
          </>
        ) : null}
        <dt {...stylex.props(s.factLabel)}>Size</dt>
        <dd {...stylex.props(s.factValue)}>
          {formatSize(stats.kb)}
          {isRoot || stats.kb === 0 ? null : (
            <span {...stylex.props(s.meta)}>
              {formatShare(stats.kb / driveKb)} of drive
            </span>
          )}
        </dd>
        <dt {...stylex.props(s.factLabel)}>Owner</dt>
        <dd {...stylex.props(s.factValue)}>
          <Avatar name={node.owner} size={20} />
          {node.owner}
        </dd>
        <dt {...stylex.props(s.factLabel)}>Modified</dt>
        <dd {...stylex.props(s.factValue)}>{formatDate(node.updated)}</dd>
      </dl>

      {node.children && stats.kb > 0 ? (
        <>
          <section {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>What takes the space</h3>
            <UsageBar stats={stats} share={1} />
            <div {...stylex.props(s.legend)}>
              {KINDS.filter(kind => stats.byKind[kind.id])
                .sort((a, b) => (stats.byKind[b.id] ?? 0) - (stats.byKind[a.id] ?? 0))
                .map(kind => (
                  <span key={kind.id} {...stylex.props(s.legendItem)}>
                    <span {...stylex.props(s.chipDot)} style={{backgroundColor: kindColor(kind.id)}} />
                    {kind.label} {formatShare((stats.byKind[kind.id] ?? 0) / stats.kb)}
                  </span>
                ))}
            </div>
          </section>
          <section {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>Largest inside</h3>
            <div>
              {children.slice(0, 4).map(child => (
                <button key={child.id} type="button" {...stylex.props(s.jump)} onClick={() => onJump(child.id)}>
                  <NodeGlyph node={child.node} />
                  <span {...stylex.props(s.ellipsis)}>{child.node.name}</span>
                  <span {...stylex.props(s.muted)}>{formatSize(child.kb)}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {node.kind ? (
        <section {...stylex.props(s.section)}>
          <h3 {...stylex.props(s.sectionTitle)}>Version history</h3>
          <ol {...stylex.props(s.versions)}>
            {versions.map((version, i) => (
              <li
                key={version.label}
                {...stylex.props(s.version, i === 0 && s.versionCurrent, i === versions.length - 1 && s.versionLast)}>
                <span {...stylex.props(s.versionHead)}>
                  {version.label}
                  <span {...stylex.props(s.meta)}>{formatDate(version.on)}</span>
                </span>
                <span>{version.note}</span>
                <span {...stylex.props(s.meta)}>{version.by}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

// ============= PAGE =============

const COLUMN_HEADS: {key: SortKey; label: string}[] = [
  {key: 'name', label: 'Name'},
  {key: 'size', label: 'Size'},
  {key: 'owner', label: 'Owner'},
  {key: 'updated', label: 'Modified'},
];

export default function TableTreeTemplate() {
  const [tree, setTree] = useState(DRIVE);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(INITIALLY_OPEN));
  const [closedInFilter, setClosedInFilter] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind | null>(null);
  const [sort, setSort] = useState<Sort>({key: 'name', isDescending: false});
  const [selectedId, setSelectedId] = useState('film-07');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [undo, setUndo] = useState<{tree: DriveNode[]; name: string; id: string} | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [scrollTo, setScrollTo] = useState<string | null>(null);

  const isStacked = useMediaQuery('(max-width: 960px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const searchRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  const index = useMemo(() => indexTree(tree), [tree]);
  const drive = index.get(ROOT_ID) as NodeStats;
  const selected = index.get(selectedId) ?? drive;
  const needle = query.trim().toLowerCase();

  const {rows, matchCount, isFiltering} = useMemo(
    () => flattenTree(tree, {query: needle, kind, open, closedInFilter, sort, index}),
    [tree, needle, kind, open, closedInFilter, sort, index],
  );

  const kindCounts = useMemo(() => {
    const counts = new Map<Kind, number>();
    for (const {node} of index.values()) {
      if (node.kind) {
        counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
      }
    }
    return counts;
  }, [index]);

  // Where the selected branch sits among the visible rows, level by level.
  const branch = useMemo(() => {
    const at = new Map(rows.map((row, i) => [row.node.id, i]));
    return selected.path
      .map(id => at.get(id))
      .filter((i): i is number => i !== undefined);
  }, [rows, selected]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key === '/' && !target?.closest('input, textarea, [contenteditable]')) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (scrollTo !== null) {
      rowRefs.current.get(scrollTo)?.scrollIntoView({block: 'nearest'});
      setScrollTo(null);
    }
  }, [scrollTo, rows]);

  const changeFilter = (nextQuery: string, nextKind: Kind | null) => {
    setQuery(nextQuery);
    setKind(nextKind);
    setClosedInFilter(new Set());
  };

  const setRowOpen = useCallback(
    (id: string, isOpen: boolean) => {
      const toggle = (add: boolean) => (prev: ReadonlySet<string>) => {
        const next = new Set(prev);
        if (add) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      };
      setOpen(toggle(isOpen));
      setClosedInFilter(toggle(!isOpen));
    },
    [],
  );

  const setAllOpen = (isOpen: boolean) => {
    const folders = [...index.values()].filter(({node}) => node.children).map(({node}) => node.id);
    setOpen(new Set(isOpen ? folders : []));
    setClosedInFilter(new Set(isOpen ? [] : folders));
  };

  const select = (id: string) => {
    setSelectedId(id);
    setRenamingId(null);
    if (isStacked) {
      setIsSheetOpen(true);
    }
  };

  /** Select a node that may be hidden: clear filters and open its ancestors. */
  const jumpTo = (id: string) => {
    const above = index.get(id)?.path.slice(0, -1) ?? [];
    changeFilter('', null);
    setOpen(prev => new Set([...prev, ...above]));
    setSelectedId(id);
    setRenamingId(null);
    setScrollTo(id);
  };

  // Undo restores a whole snapshot, so any later edit has to retire it.
  const toggleStar = (id: string) => {
    setUndo(null);
    setTree(prev => mapNode(prev, id, node => ({...node, isStarred: !node.isStarred})));
  };

  const rename = (id: string, name: string) => {
    setUndo(null);
    setTree(prev => mapNode(prev, id, node => ({...node, name})));
    setRenamingId(null);
    setScrollTo(id);
  };

  const trash = (stats: NodeStats) => {
    setUndo({tree, name: stats.node.name, id: stats.node.id});
    setTree(mapNode(tree, stats.node.id, () => null));
    setSelectedId(stats.parentId);
    setIsSheetOpen(false);
  };

  const addFolder = () => {
    const parentId = selected.node.children ? selected.node.id : selected.parentId;
    const id = \`new-folder-\${newCount + 1}\`;
    const created = folder(
      id,
      newCount === 0 ? 'Untitled folder' : \`Untitled folder \${newCount + 1}\`,
      DANA,
      TODAY,
      [],
    );
    changeFilter('', null);
    setNewCount(newCount + 1);
    setUndo(null);
    setTree(
      parentId === ROOT_ID
        ? [...tree, created]
        : mapNode(tree, parentId, node => ({...node, children: [...(node.children ?? []), created]})),
    );
    setOpen(prev => new Set([...prev, ...(index.get(parentId)?.path ?? [])]));
    setSelectedId(id);
    setRenamingId(id);
    setScrollTo(id);
    if (isStacked) {
      setIsSheetOpen(true);
    }
  };

  const focusRow = (row: Row | undefined) => {
    if (row) {
      setSelectedId(row.node.id);
      setRenamingId(null);
      rowRefs.current.get(row.node.id)?.focus();
    }
  };

  const onRowKeyDown = (event: KeyboardEvent, row: Row, i: number) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    const isFolder = row.node.children != null;
    const actions: Record<string, () => void> = {
      ArrowDown: () => focusRow(rows[i + 1]),
      ArrowUp: () => focusRow(rows[i - 1]),
      Home: () => focusRow(rows[0]),
      End: () => focusRow(rows[rows.length - 1]),
      ArrowRight: () => {
        if (isFolder && !row.isOpen) {
          setRowOpen(row.node.id, true);
        } else if (isFolder && rows[i + 1]?.depth === row.depth + 1) {
          focusRow(rows[i + 1]);
        }
      },
      ArrowLeft: () => {
        if (row.isOpen) {
          setRowOpen(row.node.id, false);
        } else {
          focusRow(rows.find(other => other.node.id === row.path[row.depth - 1]));
        }
      },
      Enter: () => select(row.node.id),
      ' ': () => select(row.node.id),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  };

  const activeRails = (row: Row, i: number): ActiveRail[] =>
    Array.from({length: row.depth + 1}, (_unused, level) => {
      if (level === 0 || branch.length <= level) {
        return null;
      }
      const [from, to] = [branch[level - 1], branch[level]];
      return i > from && i < to ? 'through' : i === to ? 'turn' : null;
    });

  const inspector = (
    <Inspector
      key={selected.node.id}
      stats={selected}
      index={index}
      driveKb={drive.kb}
      isRenaming={renamingId === selected.node.id}
      onRenameStart={() => setRenamingId(selected.node.id)}
      onRename={name => rename(selected.node.id, name)}
      onStar={() => toggleStar(selected.node.id)}
      onTrash={() => trash(selected)}
      onJump={jumpTo}
    />
  );

  const rowHeight = isPhone ? 52 : 36;
  const indent = isPhone ? 18 : 22;
  const firstTabStop = rows.some(row => row.node.id === selectedId)
    ? selectedId
    : rows[0]?.node.id;

  const sortHead = ({key, label}: {key: SortKey; label: string}, isEnd = false) => {
    const isOn = sort.key === key;
    return (
      <div
        key={key}
        role="columnheader"
        aria-sort={isOn ? (sort.isDescending ? 'descending' : 'ascending') : 'none'}
        {...stylex.props(isEnd && s.end, key === 'owner' && s.ownerCell, key !== 'name' && key !== 'owner' && s.wideCell)}>
        <button
          type="button"
          {...stylex.props(s.sortButton, isOn && s.sortOn)}
          onClick={() =>
            setSort({key, isDescending: isOn ? !sort.isDescending : key === 'size' || key === 'updated'})
          }>
          {label}
          {isOn ? <Icon icon={sort.isDescending ? ArrowDownIcon : ArrowUpIcon} size="xsm" color="inherit" /> : null}
        </button>
      </div>
    );
  };

  return (
    <div {...stylex.props(s.root)} style={SCHEME}>
      <Layout
        height="fill"
        header={
          <>
            <LayoutHeader hasDivider>
              <div {...stylex.props(s.header)}>
                <div {...stylex.props(s.identity)}>
                  <DriveMark />
                  <div {...stylex.props(s.identityText)}>
                    <Heading level={1} type="display-3" style={{fontSize: 17, lineHeight: '22px'}}>
                      Meridian launch
                    </Heading>
                    <span {...stylex.props(s.meta)}>
                      {plural(drive.files, 'file')} in {plural(drive.folders, 'folder')}
                    </span>
                  </div>
                </div>
                <div {...stylex.props(s.search)}>
                  <TextInput
                    ref={searchRef}
                    label="Search files and folders"
                    isLabelHidden
                    placeholder="Search files and folders"
                    value={query}
                    onChange={value => changeFilter(value, kind)}
                    hasClear
                    size={isPhone ? 'lg' : 'md'}
                    width="100%"
                    startIcon={<Icon icon={SearchIcon} size="sm" />}
                  />
                  {query === '' ? (
                    <span {...stylex.props(s.searchHint)} aria-hidden="true">
                      <Kbd keys="/" />
                    </span>
                  ) : null}
                </div>
                <Button
                  label="New folder"
                  variant="primary"
                  icon={<Icon icon={FolderPlusIcon} size="sm" color="inherit" />}
                  onClick={addFolder}
                />
              </div>
            </LayoutHeader>
            <div {...stylex.props(s.strip)}>
              <div {...stylex.props(s.chips)} role="group" aria-label="Filter by type">
                {KINDS.map(({id, label}) => {
                  const isOn = kind === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={isOn}
                      {...stylex.props(s.chip, isOn && s.chipOn)}
                      onClick={() => changeFilter(query, isOn ? null : id)}>
                      <span {...stylex.props(s.chipDot)} style={{backgroundColor: kindColor(id)}} />
                      {label}
                      <span {...stylex.props(s.chipCount)}>{kindCounts.get(id) ?? 0}</span>
                    </button>
                  );
                })}
              </div>
              <div {...stylex.props(s.stripEnd)}>
                <span role="status" {...stylex.props(s.meta, isPhone && s.hidden)}>
                  {isFiltering ? \`\${matchCount} \${matchCount === 1 ? 'match' : 'matches'}\` : ''}
                </span>
                <IconButton
                  label="Expand all"
                  tooltip="Expand all"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ChevronsUpDownIcon} size="sm" />}
                  onClick={() => setAllOpen(true)}
                />
                <IconButton
                  label="Collapse all"
                  tooltip="Collapse all"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ChevronsDownUpIcon} size="sm" />}
                  onClick={() => setAllOpen(false)}
                />
              </div>
            </div>
          </>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.contentFrame)}>
              <div {...stylex.props(s.scroller)}>
                {rows.length === 0 ? (
                  <div style={{paddingBlock: 72}}>
                    <EmptyState
                      icon={<Icon icon={SearchIcon} size="lg" />}
                      title={needle ? \`Nothing matches “\${query.trim()}”\` : 'No files of this type'}
                      description="Try another name, or clear the filters to see the whole drive."
                      actions={<Button label="Clear filters" variant="secondary" onClick={() => changeFilter('', null)} />}
                    />
                  </div>
                ) : (
                  <div role="treegrid" aria-label="Meridian launch files">
                    <div role="row" {...stylex.props(s.row, s.head)}>
                      {sortHead(COLUMN_HEADS[0])}
                      <div role="columnheader" {...stylex.props(s.headLabel)}>
                        {isPhone ? 'Share' : 'Share of folder'}
                      </div>
                      {sortHead(COLUMN_HEADS[1], true)}
                      {sortHead(COLUMN_HEADS[2])}
                      {sortHead(COLUMN_HEADS[3])}
                      <div role="columnheader" {...stylex.props(s.wideCell)}>
                        <span {...stylex.props(s.hidden)}>Starred</span>
                      </div>
                    </div>
                    {rows.map((row, i) => {
                      const {node} = row;
                      const stats = index.get(node.id) as NodeStats;
                      const parentKb = index.get(stats.parentId)?.kb ?? 0;
                      const share = parentKb > 0 ? stats.kb / parentKb : 0;
                      const isSelected = node.id === selected.node.id;
                      const isContext = isFiltering && !row.isMatch;
                      const level = row.depth + 1;
                      return (
                        <div
                          key={node.id}
                          ref={element => {
                            if (element) {
                              rowRefs.current.set(node.id, element);
                            } else {
                              rowRefs.current.delete(node.id);
                            }
                          }}
                          role="row"
                          aria-level={level}
                          aria-posinset={row.position}
                          aria-setsize={row.siblings}
                          aria-expanded={node.children ? row.isOpen : undefined}
                          aria-selected={isSelected}
                          tabIndex={node.id === firstTabStop ? 0 : -1}
                          {...stylex.props(s.row, s.bodyRow, isSelected && s.rowSelected)}
                          onClick={() => select(node.id)}
                          onDoubleClick={() => {
                            if (node.children) {
                              setRowOpen(node.id, !row.isOpen);
                            }
                          }}
                          onKeyDown={event => onRowKeyDown(event, row, i)}>
                          <div role="gridcell" {...stylex.props(s.name)}>
                            <TreeGuides
                              row={row}
                              active={activeRails(row, i)}
                              hasActiveStub={branch.length > level && branch[row.depth] === i}
                              indent={indent}
                              height={rowHeight}
                            />
                            <span {...stylex.props(s.nameInner)}>
                              {node.children ? (
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  aria-label={\`\${row.isOpen ? 'Collapse' : 'Expand'} \${node.name}\`}
                                  {...stylex.props(s.chevron)}
                                  style={{marginInlineEnd: -4}}
                                  onDoubleClick={event => event.stopPropagation()}
                                  onClick={event => {
                                    event.stopPropagation();
                                    setRowOpen(node.id, !row.isOpen);
                                  }}>
                                  <span {...stylex.props(s.chevronIcon, row.isOpen && s.chevronOpen)} style={{display: 'grid'}}>
                                    <Icon icon={ChevronRightIcon} size="xsm" color="inherit" strokeWidth={2.5} />
                                  </span>
                                </button>
                              ) : (
                                <span style={{width: 16, flexShrink: 0}} />
                              )}
                              <NodeGlyph node={node} isOpen={row.isOpen} />
                              <span {...stylex.props(s.nameText)}>
                                <span
                                  title={node.name}
                                  {...stylex.props(s.nameLine, node.children && s.folderName, isContext && s.context)}>
                                  <Highlight text={node.name} query={needle} />
                                </span>
                                <span {...stylex.props(s.meta, s.nameSub)}>
                                  {formatSize(stats.kb)} · {formatDate(node.updated)}
                                </span>
                              </span>
                            </span>
                          </div>
                          <div role="gridcell" {...stylex.props(s.usage)}>
                            <UsageBar stats={stats} share={share} />
                            <span {...stylex.props(s.usageLabel)}>{formatShare(share)}</span>
                          </div>
                          <div role="gridcell" {...stylex.props(s.wideCell, s.end, s.size)}>
                            {formatSize(stats.kb)}
                          </div>
                          <div role="gridcell" {...stylex.props(s.owner, s.ownerCell)}>
                            <Avatar name={node.owner} size={20} />
                            <span {...stylex.props(s.muted, s.ellipsis)}>{node.owner}</span>
                          </div>
                          <div role="gridcell" {...stylex.props(s.wideCell, s.muted)}>
                            {formatDate(node.updated)}
                          </div>
                          <div role="gridcell" {...stylex.props(s.wideCell)}>
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-pressed={Boolean(node.isStarred)}
                              aria-label={\`\${node.isStarred ? 'Remove star from' : 'Star'} \${node.name}\`}
                              {...stylex.props(s.star, node.isStarred && s.starOn)}
                              onClick={event => {
                                event.stopPropagation();
                                toggleStar(node.id);
                              }}>
                              <Icon
                                icon={StarIcon}
                                size="sm"
                                color="inherit"
                                style={node.isStarred ? {fill: 'currentColor'} : undefined}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {undo ? (
                <div {...stylex.props(s.undo)}>
                  <div role="status" {...stylex.props(s.undoBar)}>
                    <span {...stylex.props(s.ellipsis)}>{undo.name} moved to trash</span>
                    <Button
                      label="Undo"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setTree(undo.tree);
                        setSelectedId(undo.id);
                        setUndo(null);
                      }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </LayoutContent>
        }
        end={
          isStacked ? undefined : (
            <LayoutPanel width={344} hasDivider padding={4} label="Details">
              {inspector}
            </LayoutPanel>
          )
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <div {...stylex.props(s.footer)}>
              <nav aria-label="Location" {...stylex.props(s.path)}>
                {[ROOT_ID, ...selected.path].map((id, i, all) => (
                  <span key={id} style={{display: 'contents'}}>
                    {i > 0 ? <Icon icon={ChevronRightIcon} size="xsm" color="secondary" /> : null}
                    <button
                      type="button"
                      {...stylex.props(s.crumb, i === all.length - 1 && s.crumbLast)}
                      aria-current={i === all.length - 1 ? 'location' : undefined}
                      onClick={() => (id === ROOT_ID ? setSelectedId(ROOT_ID) : jumpTo(id))}>
                      {index.get(id)?.node.name}
                    </button>
                  </span>
                ))}
              </nav>
              <div {...stylex.props(s.storage)}>
                <UsageBar stats={drive} share={drive.kb / QUOTA_KB} xstyle={s.storageTrack} />
                <span {...stylex.props(s.meta)}>
                  {formatSize(drive.kb)} of {QUOTA_KB / GB} GB
                </span>
              </div>
            </div>
            <BottomSheet
              isOpen={isStacked && isSheetOpen}
              onOpenChange={setIsSheetOpen}
              label={\`Details for \${selected.node.name}\`}>
              <div style={SCHEME} {...stylex.props(s.sheet)}>
                {inspector}
              </div>
            </BottomSheet>
          </LayoutFooter>
        }
      />
    </div>
  );
}
`;export{e as default};