var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dailies — where a film crew's footage goes to become files people can play.
 *
 * Frame: folder rail 232 | assets (fill) | details 420.
 * Every asset has a grid of versions (size by codec). Six encoders work
 * through the queue across all assets: adding, retrying or removing a version
 * anywhere changes the grid, the asset row, the pipeline and the encoder strip
 * at once, because all four read the same list.
 *
 * Responsive contract:
 *   >=1280px  all three columns
 *   768-1279  details slide over the asset list
 *   <768px    folders move into a menu, rows keep picture, name and status,
 *             details open full screen, encoders scroll sideways
 *
 * Fixture policy: fixed files and sizes, a deterministic encoder clock, inline
 * SVG frames. The preview is a dark surface in both color schemes.
 */

import {useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {TreeList} from '@astryxdesign/core/TreeList';
import {
  ArchiveIcon,
  CheckIcon,
  FolderIcon,
  FolderOpenIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type Kind = 'video' | 'audio' | 'image';
type CellState = 'queued' | 'running' | 'ready' | 'failed';
type SceneId = 'coast' | 'diner' | 'portrait' | 'forest' | 'harbor' | 'poster';

interface Cell {
  key: string;
  state: CellState;
  /** 0 to 100. */
  done: number;
}

interface Asset {
  id: string;
  name: string;
  kind: Kind;
  folder: string;
  seconds: number;
  gigabytes: number;
  source: string;
  fps?: string;
  by: string;
  added: string;
  checksum: string;
  scene: SceneId;
  /** 0 to 100; encoding starts when the upload is complete. */
  upload: number;
  cells: Cell[];
  problem?: string;
}

interface Ladder {
  rows: string[];
  cols: string[];
  unit: string;
  /** Mbps, kbps or KB, matching \`unit\`. */
  values: number[][];
}

const LADDERS: Record<Kind, Ladder> = {
  video: {rows: ['2160p', '1080p', '720p', '480p'], cols: ['H.264', 'HEVC', 'AV1'], unit: 'Mbps', values: [[45, 25, 18], [12, 6.5, 4.5], [6.5, 3.5, 2.4], [2.5, 1.4, 0.9]]},
  audio: {rows: ['5.1', 'Stereo', 'Mono'], cols: ['AAC', 'Opus', 'FLAC'], unit: 'kbps', values: [[384, 256, 3200], [192, 128, 1100], [96, 48, 560]]},
  image: {rows: ['4096 px', '2048 px', '1024 px', '256 px'], cols: ['JPEG', 'WebP', 'AVIF'], unit: 'KB', values: [[2900, 1900, 1200], [820, 540, 350], [240, 160, 105], [28, 19, 13]]},
};

const keyOf = (row: string, col: string) => \`\${row}|\${col}\`;
const partsOf = (key: string) => key.split('|');
const valueOf = (kind: Kind, key: string) => {
  const ladder = LADDERS[kind];
  const [row, col] = partsOf(key);
  return ladder.values[ladder.rows.indexOf(row)][ladder.cols.indexOf(col)];
};

/** Shorthand for fixtures: a state, or a number for a running version. */
const cells = (kind: Kind, states: Array<Array<CellState | number | null>>): Cell[] =>
  LADDERS[kind].rows.flatMap((row, r) =>
    LADDERS[kind].cols.flatMap((col, c) => {
      const value = states[r]?.[c] ?? null;
      if (value === null) return [];
      if (typeof value === 'number') return [{key: keyOf(row, col), state: 'running' as const, done: value}];
      return [{key: keyOf(row, col), state: value, done: value === 'ready' ? 100 : 0}];
    }),
  );

const INITIAL_ASSETS: Asset[] = [
  {id: 'ast_9f27c1', name: 'A003_C014_coast_road.mov', kind: 'video', folder: 'day3', seconds: 412, gigabytes: 48.2, source: 'ProRes 422 HQ', fps: '23.976', by: 'Noor Haddad', added: 'Today, 14:05', checksum: 'sum_04d2aa', scene: 'coast', upload: 100, cells: cells('video', [['ready', 68, 24], ['ready', 'ready', 41], ['ready', 'ready', 'queued'], ['ready', null, null]])},
  {id: 'ast_7b10e4', name: 'A003_C021_diner_night_wide.mov', kind: 'video', folder: 'day3', seconds: 1096, gigabytes: 131.7, source: 'ProRes 4444', fps: '23.976', by: 'Noor Haddad', added: 'Today, 14:31', checksum: 'sum_91bf03', scene: 'diner', upload: 100, problem: 'Frame 14,302 is damaged, so the encoder stopped at 9:56.', cells: [
    ...cells('video', [['ready', null, null], ['ready', null, null], ['ready', null, null], ['ready', null, null]]),
    {key: '2160p|HEVC', state: 'failed', done: 54}, {key: '1080p|HEVC', state: 'failed', done: 54},
  ]},
  {id: 'ast_2ac8d0', name: 'A004_C002_harbor_drone.mov', kind: 'video', folder: 'day4', seconds: 268, gigabytes: 36.4, source: 'ProRes 422 HQ', fps: '59.94', by: 'Ilse Brandt', added: 'Today, 15:12', checksum: 'pending', scene: 'harbor', upload: 42, cells: cells('video', [['queued', 'queued', null], ['queued', 'queued', null], ['queued', null, null], ['queued', null, null]])},
  {id: 'ast_c4417e', name: 'A002_C008_interview_ada.mov', kind: 'video', folder: 'day2', seconds: 1874, gigabytes: 96.3, source: 'XAVC S-I', fps: '25', by: 'Tomas Rey', added: 'Yesterday, 18:40', checksum: 'sum_5520c9', scene: 'portrait', upload: 100, cells: cells('video', [['ready', 'ready', 'ready'], ['ready', 'ready', 'ready'], ['ready', 'ready', 'ready'], ['ready', 'ready', 'ready']])},
  {id: 'ast_e8831b', name: 'diner_roomtone_02.wav', kind: 'audio', folder: 'sound', seconds: 184, gigabytes: 0.4, source: 'PCM 24-bit, 96 kHz', by: 'Mika Sato', added: 'Today, 14:52', checksum: 'sum_7e01d4', scene: 'diner', upload: 100, cells: cells('audio', [[null, null, null], ['ready', 77, 'queued'], ['ready', null, null]])},
  {id: 'ast_1d90f6', name: 'A002_C015_forest_steadicam.mov', kind: 'video', folder: 'day2', seconds: 338, gigabytes: 40.9, source: 'ProRes 422 HQ', fps: '23.976', by: 'Tomas Rey', added: 'Yesterday, 17:22', checksum: 'sum_a3c7f8', scene: 'forest', upload: 100, cells: cells('video', [['ready', 'ready', null], ['ready', 'ready', null], ['ready', 'ready', null], ['ready', null, null]])},
  {id: 'ast_5506a2', name: 'saltwater_road_teaser_poster_v7_final_approved.tif', kind: 'image', folder: 'stills', seconds: 0, gigabytes: 0.3, source: 'TIFF 16-bit, 8192 px', by: 'Ilse Brandt', added: 'Yesterday, 11:03', checksum: 'sum_cc4b19', scene: 'poster', upload: 100, cells: cells('image', [['ready', 'ready', null], ['ready', 'ready', 'ready'], ['ready', 'ready', 'ready'], ['ready', 'ready', null]])},
  {id: 'ast_0be7d3', name: 'score_theme_strings_mix3.wav', kind: 'audio', folder: 'sound', seconds: 206, gigabytes: 0.9, source: 'PCM 24-bit, 48 kHz', by: 'Mika Sato', added: 'Yesterday, 20:15', checksum: 'sum_12de70', scene: 'coast', upload: 100, cells: cells('audio', [['ready', null, 'ready'], ['ready', 'ready', 'ready'], ['ready', null, null]])},
  {id: 'ast_ff3a58', name: 'A001_C003_harbor_dawn.mov', kind: 'video', folder: 'archive', seconds: 521, gigabytes: 61.5, source: 'ProRes 422 HQ', fps: '23.976', by: 'Noor Haddad', added: 'Monday, 07:48', checksum: 'sum_e09f45', scene: 'harbor', upload: 100, cells: cells('video', [['ready', null, null], ['ready', 'ready', null], ['ready', null, null], ['ready', null, null]])},
];

/** What the Upload button brings in, in order. */
const INCOMING: Asset[] = [
  {id: 'ast_61cd07', name: 'A004_C009_coast_golden_hour.mov', kind: 'video', folder: 'day4', seconds: 305, gigabytes: 37.8, source: 'ProRes 422 HQ', fps: '23.976', by: 'You', added: 'Just now', checksum: 'pending', scene: 'coast', upload: 0, cells: cells('video', [['queued', 'queued', null], ['queued', 'queued', null], ['queued', null, null], ['queued', null, null]])},
  {id: 'ast_83b2f9', name: 'gulls_and_surf_stereo.wav', kind: 'audio', folder: 'sound', seconds: 142, gigabytes: 0.3, source: 'PCM 24-bit, 96 kHz', by: 'You', added: 'Just now', checksum: 'pending', scene: 'coast', upload: 0, cells: cells('audio', [[null, null, null], ['queued', 'queued', 'queued'], ['queued', null, null]])},
  {id: 'ast_af5519', name: 'still_ada_window_light.tif', kind: 'image', folder: 'stills', seconds: 0, gigabytes: 0.2, source: 'TIFF 16-bit, 6000 px', by: 'You', added: 'Just now', checksum: 'pending', scene: 'portrait', upload: 0, cells: cells('image', [['queued', 'queued', null], ['queued', 'queued', null], ['queued', 'queued', null], ['queued', null, null]])},
];

const FOLDERS = [
  {id: 'all', name: 'All assets'},
  {id: 'day4', name: 'Day 4', parent: 'footage'},
  {id: 'day3', name: 'Day 3', parent: 'footage'},
  {id: 'day2', name: 'Day 2', parent: 'footage'},
  {id: 'sound', name: 'Sound'},
  {id: 'stills', name: 'Stills'},
  {id: 'archive', name: 'Archive'},
];
const folderName = (id: string) => FOLDERS.find(f => f.id === id)?.name ?? id;

const ENCODERS = 6;
const CAPACITY_TB = 2;
const OTHER_TB = 0.94;

type Status = 'uploading' | 'processing' | 'queued' | 'failed' | 'ready';

function statusOf(asset: Asset): Status {
  if (asset.upload < 100) return 'uploading';
  if (asset.cells.some(c => c.state === 'running')) return 'processing';
  if (asset.cells.some(c => c.state === 'queued')) return 'queued';
  if (asset.cells.some(c => c.state === 'failed')) return 'failed';
  return 'ready';
}
const progressOf = (asset: Asset) => (asset.cells.length === 0 ? 100 : asset.cells.reduce((sum, c) => sum + c.done, 0) / asset.cells.length);

/** How long a version takes to encode, in clock steps. */
function stepsFor(kind: Kind, key: string): number {
  if (kind !== 'video') return 12;
  const [row, col] = partsOf(key);
  const size = {'2160p': 80, '1080p': 40, '720p': 24, '480p': 16}[row] ?? 20;
  return size * (col === 'AV1' ? 1.8 : col === 'HEVC' ? 1.3 : 1);
}

/** One step of the whole farm: uploads move, encoders work, the queue drains. */
function step(assets: Asset[]): Asset[] {
  let free = ENCODERS - assets.reduce((n, a) => n + a.cells.filter(c => c.state === 'running').length, 0);
  let hasChanged = false;
  const next = assets.map(asset => {
    if (asset.upload < 100) {
      hasChanged = true;
      const upload = Math.min(100, asset.upload + (asset.gigabytes > 10 ? 1.2 : 6));
      return {...asset, upload, checksum: upload === 100 ? \`sum_\${asset.id.slice(4)}\` : asset.checksum};
    }
    if (!asset.cells.some(c => c.state === 'running' || c.state === 'queued')) return asset;
    let isTouched = false;
    const updated = asset.cells.map(cell => {
      if (cell.state === 'running') {
        isTouched = true;
        const done = Math.min(100, cell.done + 100 / stepsFor(asset.kind, cell.key));
        return {...cell, done, state: done >= 100 ? ('ready' as const) : ('running' as const)};
      }
      if (cell.state === 'queued' && free > 0) {
        free -= 1;
        isTouched = true;
        return {...cell, state: 'running' as const, done: 0};
      }
      return cell;
    });
    if (!isTouched) return asset;
    hasChanged = true;
    return {...asset, cells: updated};
  });
  return hasChanged ? next : assets;
}

const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const rest = String(Math.floor(seconds % 60)).padStart(2, '0');
  return h > 0 ? \`\${h}:\${String(m).padStart(2, '0')}:\${rest}\` : \`\${m}:\${rest}\`;
};
/** Reel and clip for camera files, the first word for the rest. */
const shortName = (name: string) => name.match(/^A\\d+_C\\d+/)?.[0] ?? name.split('_')[0];
const sizeLabel = (gb: number) => (gb >= 1 ? \`\${gb.toFixed(1)} GB\` : \`\${Math.max(1, Math.round(gb * 1000))} MB\`);
const valueLabel = (n: number) => (n >= 1000 ? \`\${(n / 1000).toFixed(1)}k\` : String(n));

function deliveredGb(asset: Asset): number {
  return asset.cells
    .filter(c => c.state === 'ready')
    .reduce((sum, c) => {
      const value = valueOf(asset.kind, c.key);
      if (asset.kind === 'video') return sum + (value * asset.seconds) / 8000;
      if (asset.kind === 'audio') return sum + (value * asset.seconds) / 8_000_000;
      return sum + value / 1_000_000;
    }, 0);
}

// ============= STYLES =============

/** Screening-room cyan. Inline because StyleX rewrites light-dark(). */
const BRAND_VARS = {
  '--da-ink': 'light-dark(#0A6480, #6CD0F2)',
  '--da-fill': 'light-dark(#0F7EA1, #4DB8DE)',
  '--da-on': 'light-dark(#FFFFFF, #04222E)',
  '--da-soft': 'light-dark(#E4F2F7, #1D3139)',
  '--da-heat': 'light-dark(#8CCBE0, #1F6E8C)',
  '--da-ok': 'light-dark(#0B7A34, #5ED08A)',
  '--da-bad': 'light-dark(#BF1A36, #FF8495)',
  '--da-bad-soft': 'light-dark(#FCE9EC, #3D2126)',
  '--da-idle': 'light-dark(#C3CCD5, #555A62)',
  '--da-audio': 'light-dark(#B8640B, #F0A24E)',
  '--da-image': 'light-dark(#7A4FC0, #B79AF0)',
} as CSSProperties;

const OVERLAY = '@media (max-width: 1279px)';
const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {
    position: 'relative',
    display: 'flex',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
  },
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: 8},
  ok: {color: 'var(--da-ok)'},
  bad: {color: 'var(--da-bad)'},
  ink: {color: 'var(--da-ink)'},

  // ---- folder rail ----
  rail: {display: {default: 'flex', [PHONE]: 'none'}, flexDirection: 'column', width: 232, flexShrink: 0, minHeight: 0, borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, height: 56, flexShrink: 0, paddingInline: 16, fontFamily: 'var(--font-family-heading)', fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-0.02em'},
  brandMark: {display: 'block', width: 28, height: 28, color: 'var(--da-ink)'},
  project: {paddingInline: 16, paddingBottom: 12, color: 'var(--color-text-secondary)'},
  tree: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 8},
  storage: {padding: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  storageBar: {display: 'flex', gap: 2, height: 8, marginBlock: 10, borderRadius: 4, overflow: 'hidden', backgroundColor: 'var(--color-border)'},
  storagePart: (share: number, color: string) => ({width: \`\${share}%\`, backgroundColor: color}),
  key: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  swatch: {width: 8, height: 8, borderRadius: 2, marginInlineEnd: 8, display: 'inline-block'},
  tint: (color: string) => ({backgroundColor: color}),

  // ---- main ----
  main: {display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, minHeight: 0},
  bar: {display: 'flex', alignItems: 'center', gap: 12, height: 56, flexShrink: 0, paddingInline: {default: 20, [PHONE]: 12}},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.125rem', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  phoneOnly: {display: {default: 'none', [PHONE]: 'block'}},
  offPhone: {display: {default: 'block', [PHONE]: 'none'}},
  search: {minWidth: 0, width: {default: 240, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, marginInlineStart: {default: 'auto', [PHONE]: 0}},
  upload: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 36,
    flexShrink: 0,
    paddingInline: {default: 16, [PHONE]: 10},
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--da-fill)',
    color: 'var(--da-on)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    filter: {default: 'none', ':hover': 'brightness(1.08)'},
  },

  // ---- encoder strip ----
  farm: {display: 'grid', gridTemplateColumns: {default: 'repeat(6, minmax(0, 1fr))', [PHONE]: 'repeat(6, 132px)'}, gap: 8, flexShrink: 0, paddingInline: {default: 20, [PHONE]: 12}, paddingBottom: 12, overflowX: {default: 'visible', [PHONE]: 'auto'}, scrollbarWidth: 'none'},
  encoder: {
    position: 'relative',
    display: 'block',
    minWidth: 0,
    height: 52,
    paddingInline: 10,
    paddingTop: 7,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    overflow: 'hidden',
    backgroundColor: 'var(--da-soft)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.8125rem',
    lineHeight: '18px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: RING,
    outlineOffset: 1,
  },
  encoderIdle: {backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border)', color: 'var(--color-text-secondary)'},
  encoderFoot: {display: 'flex', justifyContent: 'space-between', gap: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  encoderBar: {position: 'absolute', insetInlineStart: 0, bottom: 0, width: '100%', height: 3, backgroundColor: 'var(--da-fill)', transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},
  scaled: (n: number) => ({transform: \`scaleX(\${n})\`}),

  // ---- asset list ----
  filters: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, flexShrink: 0, paddingInline: {default: 12, [PHONE]: 4}, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  bulk: {backgroundColor: 'var(--da-soft)', paddingInline: {default: 20, [PHONE]: 12}},
  list: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: {default: 8, [PHONE]: 0}, paddingBlock: 4},
  asset: {
    display: 'grid',
    gridTemplateColumns: {default: '24px 84px minmax(0, 1fr) 178px 68px', [PHONE]: '84px minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 14,
    minHeight: 68,
    paddingInline: 12,
    borderRadius: {default: 'var(--radius-element)', [PHONE]: 0},
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  assetOn: {backgroundColor: {default: 'var(--da-soft)', ':hover': 'var(--da-soft)'}},
  frame: {position: 'relative', display: 'block', width: 84, height: 47, borderRadius: 6, overflow: 'hidden', backgroundColor: '#10151A'},
  frameLength: {position: 'absolute', insetInlineEnd: 3, bottom: 3, paddingInline: 4, borderRadius: 3, backgroundColor: 'rgba(5, 8, 11, 0.84)', color: '#FFFFFF', fontSize: '0.6875rem', lineHeight: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  assetName: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.875rem',
    lineHeight: '20px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
    borderRadius: 4,
  },
  state: {display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontVariantNumeric: 'tabular-nums'},
  strip: {display: 'flex', gap: 2, height: 6, marginTop: 6},
  stripCell: {position: 'relative', flexGrow: 1, borderRadius: 2, overflow: 'hidden', backgroundColor: 'var(--da-idle)'},
  stripReady: {backgroundColor: 'var(--da-ok)'},
  stripFailed: {backgroundColor: 'var(--da-bad)'},
  stripFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--da-fill)', transformOrigin: 'left center'},
  size: {textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', display: {default: 'block', [PHONE]: 'none'}},
  phoneState: {display: {default: 'none', [PHONE]: 'block'}, marginTop: 2},

  // ---- details ----
  details: {
    display: 'flex',
    flexDirection: 'column',
    width: {default: 420, [PHONE]: '100%'},
    flexShrink: 0,
    minHeight: 0,
    position: {default: 'relative', [OVERLAY]: 'absolute'},
    insetBlock: {default: 'auto', [OVERLAY]: 0},
    insetInlineEnd: {default: 'auto', [OVERLAY]: 0},
    zIndex: {default: 0, [OVERLAY]: 5},
    borderInlineStartWidth: {default: 1, [PHONE]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: {default: 'none', [OVERLAY]: 'var(--shadow-high)'},
  },
  detailsHead: {display: 'flex', alignItems: 'center', gap: 4, height: 56, flexShrink: 0, paddingInlineStart: 20, paddingInlineEnd: 12},
  detailsScroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 20, paddingBottom: 28},
  // Move the pointer across the picture to skim through the shot.
  preview: {position: 'relative', aspectRatio: '16 / 9', borderRadius: 'var(--radius-element)', overflow: 'hidden', backgroundColor: '#10151A', color: '#FFFFFF', cursor: 'ew-resize', touchAction: 'pan-y'},
  previewLine: {position: 'absolute', top: 0, bottom: 0, width: 2, marginInlineStart: -1, backgroundColor: '#FFFFFF', pointerEvents: 'none'},
  at: (pct: number) => ({left: \`\${pct}%\`}),
  timecode: {position: 'absolute', insetInlineStart: 10, bottom: 10, paddingInline: 8, borderRadius: 6, backgroundColor: 'rgba(5, 8, 11, 0.84)', fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', lineHeight: '24px', fontVariantNumeric: 'tabular-nums'},
  problem: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10, marginTop: 14, padding: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--da-bad-soft)'},
  section: {marginTop: 24},
  sectionHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 10},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1rem', lineHeight: '22px', fontWeight: 700},

  // ---- version matrix ----
  matrix: {display: 'grid', gridTemplateColumns: '58px repeat(3, minmax(0, 1fr))', gap: 6, alignItems: 'center'},
  colHead: {textAlign: 'center', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-secondary)'},
  rowHead: {fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  cell: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    height: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    boxShadow: {default: 'inset 0 0 0 1px var(--color-border)', ':hover': 'inset 0 0 0 1px var(--da-ink)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: '0.9375rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 1,
  },
  cellOff: {color: 'var(--color-text-secondary)', fontWeight: 500, backgroundColor: 'var(--color-background-muted)', boxShadow: {default: 'none', ':hover': 'inset 0 0 0 1px var(--da-ink)'}},
  cellFailed: {backgroundColor: 'var(--da-bad-soft)', color: 'var(--da-bad)', boxShadow: 'inset 0 0 0 1px var(--da-bad)'},
  heat: (n: number) => ({opacity: n}),
  heatFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--da-heat)'},
  cellFill: {position: 'absolute', inset: 0, backgroundColor: 'var(--da-heat)', opacity: 0.55, transformOrigin: 'left center', transitionProperty: 'transform', transitionDuration: {default: '500ms', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},
  above: {position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 5},
  matrixNote: {marginTop: 10, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- pipeline ----
  pipeRow: {display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center', minHeight: 36, position: 'relative'},
  pipeBranch: {gridTemplateColumns: '20px 20px minmax(0, 1fr) auto', columnGap: 12},
  pipeSvg: {position: 'absolute', insetInlineStart: 0, top: 0, width: 56, height: 36, overflow: 'visible', color: 'var(--da-idle)'},
  pipeNode: {position: 'relative', display: 'block', width: 20, height: 20},
  metaBlock: {marginTop: 8},
});

// ============= PICTURES =============

const WAVE = Array.from({length: 90}, (_, i) => {
  const seed = Math.abs(Math.sin(i * 12.9898 + 2) * 43758.5453) % 1;
  return 0.14 + 0.86 * seed * (0.4 + 0.6 * Math.abs(Math.sin(i / 9)));
});

/** One 16:9 frame. \`at\` runs 0 to 1 through the shot and moves the camera. */
function Frame({scene, kind, at = 0.4}: {scene: SceneId; kind: Kind; at?: number}) {
  const pan = (depth: number) => \`translate(\${((0.4 - at) * depth).toFixed(1)} 0)\`;
  if (kind === 'audio') {
    return (
      <svg viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{display: 'block'}}>
        <rect width="320" height="180" fill={scene === 'coast' ? '#3A2310' : '#2B1C2E'} />
        {WAVE.map((h, i) => (
          <rect key={i} x={7 + i * 3.4} y={90 - h * 62} width="2" height={h * 124} rx="1" fill={i / 90 < at ? '#F5B25E' : '#8A6A48'} />
        ))}
      </svg>
    );
  }
  const scenes: Record<SceneId, ReactNode> = {
    coast: (
      <>
        <rect x="-60" width="440" height="100" fill="#F3C9A0" />
        <circle cx={230 - at * 40} cy={62 + at * 16} r="20" fill="#FFF2DC" />
        <rect x="-60" y="84" width="440" height="100" fill="#3C7F95" />
        <g transform={pan(40)}>
          <path d="M-60 84L30 40L96 92L150 180H-60Z" fill="#5B4A3E" />
          <path d="M-60 104L20 72L84 116L120 180H-60Z" fill="#3E342E" />
        </g>
        <g transform={pan(80)}>
          <path d="M-60 180C40 120 150 130 250 150S360 170 400 180Z" fill="#2B2F33" />
          <path d="M-20 172C70 138 150 142 260 160" stroke="#F0D060" strokeWidth="2.5" strokeDasharray="14 10" fill="none" />
          <path d="M150 138L158 126H184L194 138L200 140V148H146V140Z" fill="#C8402F" />
          <circle cx="158" cy="149" r="5" fill="#0F1113" />
          <circle cx="188" cy="149" r="5" fill="#0F1113" />
        </g>
      </>
    ),
    diner: (
      <>
        <rect x="-60" width="440" height="180" fill="#101528" />
        <g transform={pan(60)}>
          <rect x="70" y="62" width="190" height="76" fill="#232A44" />
          <rect x="82" y="78" width="166" height="38" fill="#FFD98A" />
          <path d="M122 78V116M164 78V116M206 78V116" stroke="#232A44" strokeWidth="4" />
          <path d="M108 116V100a6 6 0 0 1 12 0V116M186 116V98a6 6 0 0 1 12 0V116" fill="#3A2A33" />
          <rect x="96" y="34" width="118" height="24" rx="4" fill="#2A0F22" stroke="#FF5C8A" strokeWidth="3" />
          <path d="M112 46H198" stroke="#FF9DBB" strokeWidth="4" strokeLinecap="round" strokeDasharray="12 7" />
        </g>
        <rect x="-60" y="138" width="440" height="44" fill="#1A1F33" />
        <path d="M90 142L70 180M160 142V180M236 142L262 180" stroke="#FFD98A" strokeWidth="5" opacity="0.32" />
      </>
    ),
    portrait: (
      <>
        <rect x="-60" width="440" height="180" fill="#3C4A44" />
        <g transform={pan(20)}>
          <rect x="190" y="14" width="96" height="112" fill="#DCE9E2" />
          <path d="M238 14V126M190 70H286" stroke="#3C4A44" strokeWidth="5" />
        </g>
        <g transform={pan(-16)}>
          <path d="M62 180C64 134 92 124 128 124S192 134 196 180Z" fill="#B5512F" />
          <path d="M114 100H144V130C138 138 120 138 114 130Z" fill="#C98A66" />
          <path d="M98 72C98 46 160 46 160 72C160 98 148 114 129 114S98 98 98 72Z" fill="#E0A27C" />
          <path d="M92 86C84 40 112 30 132 32C160 34 170 54 164 88C160 72 152 62 140 60C124 66 106 62 100 70C98 78 96 84 92 86Z" fill="#2A1D1A" />
          <path d="M112 80h8M140 80h8" stroke="#2A1D1A" strokeWidth="3" strokeLinecap="round" />
        </g>
      </>
    ),
    forest: (
      <>
        <rect x="-60" width="440" height="180" fill="#B9CDB4" />
        <g transform={pan(24)}>
          {[-30, 10, 52, 92, 136, 180, 222, 266, 310].map(x => (
            <rect key={x} x={x} y="0" width="9" height="150" fill="#86A183" />
          ))}
        </g>
        <path d="M-60 140C40 126 200 130 380 144V180H-60Z" fill="#5E7F58" />
        <g transform={pan(90)}>
          {[-20, 66, 196, 292].map((x, i) => (
            <rect key={x} x={x} y="0" width={20 + (i % 2) * 8} height="180" fill="#2E4032" />
          ))}
          <path d="M136 160V128l-6-10 6-14h10l6 14-6 10v32h-4v-20h-2v20Z" fill="#D9552E" />
        </g>
      </>
    ),
    harbor: (
      <>
        <rect x="-60" width="440" height="180" fill="#2C6E80" />
        <g transform={pan(60)}>
          <path d="M-60 0H110L86 60L120 104L70 180H-60Z" fill="#D9C7A2" />
          <path d="M92 66H210V80H92ZM106 112H240V126H106Z" fill="#8B6B4A" />
          {[[128, 48, '#F2EEE4'], [164, 46, '#E2583E'], [196, 92, '#F2EEE4'], [150, 134, '#F0B840'], [214, 136, '#F2EEE4']].map(([x, y, color]) => (
            <path key={\`\${x}\`} d={\`M\${x} \${y}l8-10 8 10v18h-16z\`} fill={color as string} />
          ))}
          <path d="M20 30h26v20H20ZM10 72h30v22H10ZM30 124h22v26H30Z" fill="#B8553A" />
        </g>
        <path d="M250 30q14-6 28 0M270 70q14-6 28 0M240 164q14-6 28 0" stroke="#7DB3C0" strokeWidth="3" fill="none" />
      </>
    ),
    poster: (
      <>
        <rect x="-60" width="440" height="180" fill="#E9E2D2" />
        <rect x="112" y="12" width="104" height="156" fill="#1F5668" />
        <circle cx="176" cy="58" r="20" fill="#F6C98A" />
        <path d="M112 110C140 92 180 96 216 108V168H112Z" fill="#12333F" />
        <path d="M156 168C160 138 176 126 168 104" stroke="#F0D060" strokeWidth="4" fill="none" />
        <rect x="122" y="24" width="46" height="6" fill="#F6EFE0" />
        <rect x="122" y="34" width="34" height="6" fill="#F6EFE0" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{display: 'block'}}>
      {scenes[scene]}
    </svg>
  );
}

function DailiesMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.brandMark)}>
      <path d="M3 11h22v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="currentColor" />
      <path d="M2.6 6.8l21-4.200.9 4.4-21 4.2z" fill="currentColor" />
      <path d="M7.2 5.9l3.4 3.7M13.6 4.6l3.4 3.7M20 3.3l3.4 3.7" stroke="var(--color-background-body)" strokeWidth="2" />
    </svg>
  );
}

/** Pie glyph: fills as the work gets done, then turns into a tick or a cross. */
function StepGlyph({state, done}: {state: CellState | 'waiting'; done: number}) {
  const around = 2 * Math.PI * 2.5;
  const color = state === 'ready' ? 'var(--da-ok)' : state === 'failed' ? 'var(--da-bad)' : state === 'running' ? 'var(--da-fill)' : 'var(--da-idle)';
  const isSolid = state === 'ready' || state === 'failed';
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" {...stylex.props(s.pipeNode)}>
      <circle cx="10" cy="10" r="8" fill={isSolid ? color : 'var(--color-background-surface)'} stroke={color} strokeWidth="2" />
      {state === 'running' && <circle cx="10" cy="10" r="2.5" fill="none" stroke={color} strokeWidth="5" strokeDasharray={\`\${(around * done) / 100} \${around}\`} transform="rotate(-90 10 10)" />}
      {state === 'ready' && <path d="M6.4 10.3l2.5 2.4 4.7-5.1" fill="none" stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      {state === 'failed' && <path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6" stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

// ============= ASSET LIST =============

const STATUS_TEXT: Record<Status, (a: Asset) => string> = {
  uploading: a => \`Uploading \${Math.round(a.upload)}%\`,
  processing: a => \`Encoding \${Math.round(progressOf(a))}%\`,
  queued: () => 'Waiting for an encoder',
  failed: a => \`\${a.cells.filter(c => c.state === 'failed').length} versions failed\`,
  ready: a => \`Ready, \${a.cells.length} versions\`,
};

function StatusCell({asset}: {asset: Asset}) {
  const status = statusOf(asset);
  return (
    <div>
      <div {...stylex.props(s.state, status === 'failed' && s.bad)}>
        {status === 'ready' && (
          <span {...stylex.props(s.ok)} style={{display: 'inline-flex'}}>
            <Icon icon={CheckIcon} size="sm" color="inherit" />
          </span>
        )}
        {status === 'failed' && <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />}
        <span {...stylex.props(s.truncate)}>{STATUS_TEXT[status](asset)}</span>
      </div>
      {status !== 'ready' && (
        <div aria-hidden="true" {...stylex.props(s.strip)}>
          {status === 'uploading' ? (
            <span {...stylex.props(s.stripCell)}>
              <span {...stylex.props(s.stripFill, s.scaled(asset.upload / 100))} />
            </span>
          ) : (
            asset.cells.map(c => (
              <span key={c.key} {...stylex.props(s.stripCell, c.state === 'ready' && s.stripReady, c.state === 'failed' && s.stripFailed)}>
                {c.state === 'running' && <span {...stylex.props(s.stripFill, s.scaled(c.done / 100))} />}
              </span>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function AssetRow({asset, isOpen, isChecked, onOpen, onCheck}: {asset: Asset; isOpen: boolean; isChecked: boolean; onOpen: () => void; onCheck: (value: boolean) => void}) {
  return (
    <div role="listitem" onClick={onOpen} {...stylex.props(s.asset, isOpen && s.assetOn)}>
      <span onClick={event => event.stopPropagation()} {...stylex.props(s.offPhone)}>
        <CheckboxInput label={\`Select \${asset.name}\`} isLabelHidden size="sm" value={isChecked} onChange={onCheck} />
      </span>
      <span {...stylex.props(s.frame)}>
        <Frame scene={asset.scene} kind={asset.kind} />
        {asset.seconds > 0 && <span {...stylex.props(s.frameLength)}>{clock(asset.seconds)}</span>}
      </span>
      <div style={{minWidth: 0}}>
        <button type="button" data-asset={asset.id} aria-current={isOpen ? 'true' : undefined} title={asset.name} {...stylex.props(s.assetName, s.truncate)}>
          {asset.name}
        </button>
        <div {...stylex.props(s.secondary, s.truncate, s.offPhone)}>
          {asset.source}, {asset.by}
        </div>
        <div {...stylex.props(s.phoneState)}>
          <StatusCell asset={asset} />
        </div>
      </div>
      <div {...stylex.props(s.offPhone)}>
        <StatusCell asset={asset} />
      </div>
      <span {...stylex.props(s.size)}>{sizeLabel(asset.gigabytes)}</span>
    </div>
  );
}

function EncoderStrip({assets, onOpen}: {assets: Asset[]; onOpen: (id: string) => void}) {
  const jobs = assets.flatMap(a => a.cells.filter(c => c.state === 'running').map(cell => ({asset: a, cell})));
  return (
    <div role="group" aria-label={\`Encoders, \${jobs.length} of \${ENCODERS} busy\`} {...stylex.props(s.farm)}>
      {Array.from({length: ENCODERS}, (_, i) => {
        const job = jobs[i];
        if (!job) {
          return (
            <div key={i} {...stylex.props(s.encoder, s.encoderIdle)}>
              <div {...stylex.props(s.strong)}>Encoder {i + 1}</div>
              Free
            </div>
          );
        }
        return (
          <button key={\`\${job.asset.id}-\${job.cell.key}\`} type="button" title={job.asset.name} onClick={() => onOpen(job.asset.id)} {...stylex.props(s.encoder)}>
            <span style={{display: 'block'}} {...stylex.props(s.strong, s.truncate)}>
              {partsOf(job.cell.key).join(' ')}
            </span>
            <span {...stylex.props(s.encoderFoot)}>
              <span {...stylex.props(s.truncate)}>{shortName(job.asset.name)}</span>
              <span>{Math.round(job.cell.done)}%</span>
            </span>
            <span {...stylex.props(s.encoderBar, s.scaled(job.cell.done / 100))} />
          </button>
        );
      })}
    </div>
  );
}

// ============= DETAILS =============

type CellAction = 'add' | 'retry' | 'remove';

function VersionMatrix({asset, onCell}: {asset: Asset; onCell: (key: string, action: CellAction) => void}) {
  const toast = useToast();
  const ladder = LADDERS[asset.kind];
  const top = Math.log(Math.max(...ladder.values.flat()) + 1);
  const readyCount = asset.cells.filter(c => c.state === 'ready').length;
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <h2 {...stylex.props(s.h2)}>Versions</h2>
        <span {...stylex.props(s.secondary)}>{ladder.unit}</span>
      </div>
      <div {...stylex.props(s.matrix)}>
        <span />
        {ladder.cols.map(col => (
          <span key={col} {...stylex.props(s.colHead)}>
            {col}
          </span>
        ))}
        {ladder.rows.map((row, r) => [
          <span key={row} {...stylex.props(s.rowHead)}>
            {row}
          </span>,
          ...ladder.cols.map((col, c) => {
            const key = keyOf(row, col);
            const cell = asset.cells.find(x => x.key === key);
            const value = ladder.values[r][c];
            if (!cell) {
              return (
                <button key={key} type="button" aria-label={\`Add \${row} \${col}, \${value} \${ladder.unit}\`} onClick={() => onCell(key, 'add')} {...stylex.props(s.cell, s.cellOff)}>
                  <Icon icon={PlusIcon} size="sm" color="inherit" />
                </button>
              );
            }
            const items = {
              ready: [
                {label: 'Download', onClick: () => toast({body: \`Downloading \${row} \${col}\`})},
                {label: 'Encode again', onClick: () => onCell(key, 'retry')},
                {label: 'Remove', onClick: () => onCell(key, 'remove')},
              ],
              failed: [{label: 'Try again', onClick: () => onCell(key, 'retry')}, {label: 'Remove', onClick: () => onCell(key, 'remove')}],
              running: [{label: 'Cancel', onClick: () => onCell(key, 'remove')}],
              queued: [{label: 'Cancel', onClick: () => onCell(key, 'remove')}],
            }[cell.state];
            const says = {ready: 'ready', failed: 'failed', running: \`encoding, \${Math.round(cell.done)}%\`, queued: 'waiting'}[cell.state];
            return (
              <DropdownMenu
                key={key}
                items={items}
                renderTrigger={trigger => (
                  <button type="button" aria-label={\`\${row} \${col}, \${value} \${ladder.unit}, \${says}\`} {...trigger} {...stylex.props(s.cell, cell.state === 'failed' && s.cellFailed)}>
                    {cell.state === 'ready' && <span {...stylex.props(s.heatFill, s.heat(0.2 + (0.7 * Math.log(value + 1)) / top))} />}
                    {cell.state === 'running' && <span {...stylex.props(s.cellFill, s.scaled(cell.done / 100))} />}
                    <span {...stylex.props(s.above)}>
                      {cell.state === 'failed' && <Icon icon={RotateCwIcon} size="xsm" color="inherit" />}
                      {cell.state === 'running' ? \`\${Math.round(cell.done)}%\` : cell.state === 'queued' ? <span {...stylex.props(s.secondary)}>Waiting</span> : valueLabel(value)}
                    </span>
                  </button>
                )}
              />
            );
          }),
        ])}
      </div>
      <div {...stylex.props(s.matrixNote)}>
        {readyCount} of {asset.cells.length} ready{readyCount > 0 && \`, \${sizeLabel(deliveredGb(asset))} in total\`}
      </div>
    </section>
  );
}

interface PipeStep {
  id: string;
  name: string;
  note: string;
  state: CellState | 'waiting';
  done: number;
  isBranch?: boolean;
}

function stepsOf(asset: Asset): PipeStep[] {
  const isUploaded = asset.upload >= 100;
  const branches = LADDERS[asset.kind].cols.flatMap(col => {
    const mine = asset.cells.filter(c => partsOf(c.key)[1] === col);
    if (mine.length === 0) return [];
    const done = mine.reduce((sum, c) => sum + c.done, 0) / mine.length;
    const state: PipeStep['state'] = !isUploaded ? 'waiting' : mine.some(c => c.state === 'running') ? 'running' : mine.some(c => c.state === 'failed') ? 'failed' : mine.every(c => c.state === 'ready') ? 'ready' : 'waiting';
    const failed = mine.filter(c => c.state === 'failed').length;
    return [{id: col, name: col, state, done, isBranch: true, note: state === 'failed' ? \`\${failed} failed\` : \`\${mine.filter(c => c.state === 'ready').length} of \${mine.length}\`}];
  });
  const isAllReady = isUploaded && asset.cells.every(c => c.state === 'ready');
  return [
    {id: 'upload', name: 'Upload', note: isUploaded ? sizeLabel(asset.gigabytes) : \`\${sizeLabel((asset.gigabytes * asset.upload) / 100)} of \${sizeLabel(asset.gigabytes)}\`, state: isUploaded ? 'ready' : 'running', done: asset.upload},
    {id: 'inspect', name: 'Check the file', note: isUploaded ? asset.source : '', state: isUploaded ? 'ready' : 'waiting', done: 0},
    ...branches,
    {id: 'publish', name: 'Share with the crew', note: isAllReady ? 'Done' : 'Waiting', state: isAllReady ? 'ready' : 'waiting', done: 0},
  ];
}

function Pipeline({asset}: {asset: Asset}) {
  const steps = stepsOf(asset);
  return (
    <section {...stylex.props(s.section)}>
      <div {...stylex.props(s.sectionHead)}>
        <h2 {...stylex.props(s.h2)}>Pipeline</h2>
      </div>
      <div role="list">
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          return (
            <div key={step.id} role="listitem" {...stylex.props(s.pipeRow, step.isBranch && s.pipeBranch)}>
              {/* Rows are 36px, so each draws its own piece of the line. */}
              <svg viewBox="0 0 56 36" aria-hidden="true" {...stylex.props(s.pipeSvg)}>
                <g fill="none" stroke="currentColor" strokeWidth="2">
                  {step.isBranch ? (
                    <>
                      <path d="M10 0V36" />
                      <path d="M10 4C10 14 16 18 32 18" />
                    </>
                  ) : (
                    <>
                      {i > 0 && <path d="M10 0V18" />}
                      {!isLast && <path d="M10 18V36" />}
                    </>
                  )}
                </g>
              </svg>
              {step.isBranch && <span />}
              <StepGlyph state={step.state} done={step.done} />
              <span {...stylex.props(s.truncate)}>{step.name}</span>
              <span {...stylex.props(s.secondary, s.tabular, s.truncate, step.state === 'failed' && s.bad)}>{step.note}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Details({asset, onClose, onCell, onRetryAll, onMove, onDelete}: {asset: Asset; onClose: () => void; onCell: (key: string, action: CellAction) => void; onRetryAll: () => void; onMove: () => void; onDelete: () => void}) {
  const toast = useToast();
  const [at, setAt] = useState(0.4);
  const status = statusOf(asset);
  const hasFailures = asset.cells.some(c => c.state === 'failed');
  return (
    <aside aria-label="Asset details" {...stylex.props(s.details)}>
      <div {...stylex.props(s.detailsHead)}>
        <h2 title={asset.name} {...stylex.props(s.h2, s.truncate, s.grow)}>
          {asset.name}
        </h2>
        <MoreMenu
          label="More actions"
          alignment="end"
          items={[
            {label: 'Copy asset ID', onClick: () => {
              void navigator.clipboard?.writeText(asset.id).catch(() => undefined);
              toast({body: \`Copied \${asset.id}\`});
            }},
            {label: asset.folder === 'archive' ? 'Move to Day 4' : 'Move to Archive', onClick: onMove},
            {label: 'Delete', onClick: onDelete},
          ]}
        />
        <IconButton label="Close details" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div {...stylex.props(s.detailsScroll)}>
        <div
          onPointerMove={event => {
            const box = event.currentTarget.getBoundingClientRect();
            setAt(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)));
          }}
          {...stylex.props(s.preview)}>
          <Frame scene={asset.scene} kind={asset.kind} at={asset.kind === 'image' ? 0.4 : at} />
          {asset.kind !== 'image' && (
            <>
              <span {...stylex.props(s.previewLine, s.at(at * 100))} />
              <span {...stylex.props(s.timecode)}>
                {clock(at * asset.seconds)} / {clock(asset.seconds)}
              </span>
            </>
          )}
        </div>

        {hasFailures && (
          <div role="alert" {...stylex.props(s.problem)}>
            <span {...stylex.props(s.bad)}>
              <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
            </span>
            <div>
              <div>{asset.problem ?? 'The encoder stopped before the end of the file.'}</div>
              <div style={{marginTop: 8}}>
                <Button label="Retry failed versions" size="sm" variant="secondary" icon={<Icon icon={RotateCwIcon} size="sm" />} onClick={onRetryAll}>
                  Skip the frame and retry
                </Button>
              </div>
            </div>
          </div>
        )}

        <VersionMatrix asset={asset} onCell={onCell} />
        <Pipeline asset={asset} />

        <section {...stylex.props(s.section)}>
          <h2 {...stylex.props(s.h2)}>File</h2>
          <div {...stylex.props(s.metaBlock)}>
            <MetadataList columns="single">
              <MetadataListItem label="Status">{STATUS_TEXT[status](asset)}</MetadataListItem>
              <MetadataListItem label="Source">{asset.source}</MetadataListItem>
              {asset.fps && <MetadataListItem label="Frame rate">{asset.fps} fps</MetadataListItem>}
              <MetadataListItem label="Folder">{folderName(asset.folder)}</MetadataListItem>
              <MetadataListItem label="Added">
                {asset.added} by {asset.by}
              </MetadataListItem>
              <MetadataListItem label="Asset ID">{asset.id}</MetadataListItem>
              <MetadataListItem label="Checksum">{asset.checksum}</MetadataListItem>
            </MetadataList>
          </div>
        </section>
      </div>
    </aside>
  );
}

// ============= PAGE =============

type Filter = 'all' | 'active' | 'failed' | 'ready';
const FILTERS: Array<{id: Filter; label: string; test: (status: Status) => boolean}> = [
  {id: 'all', label: 'All', test: () => true},
  {id: 'active', label: 'In progress', test: st => st === 'uploading' || st === 'processing' || st === 'queued'},
  {id: 'failed', label: 'Failed', test: st => st === 'failed'},
  {id: 'ready', label: 'Ready', test: st => st === 'ready'},
];

function PipelinePage() {
  const toast = useToast();
  const isWide = useMediaQuery('(min-width: 1280px)');
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [folder, setFolder] = useState('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  // Undefined until someone chooses, so small screens start on the list.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const [checked, setChecked] = useState<string[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setAssets(step), 500);
    return () => window.clearInterval(timer);
  }, []);

  const openId = chosen === undefined ? (isWide ? INITIAL_ASSETS[0].id : null) : chosen;
  const open = assets.find(a => a.id === openId);

  const inFolder = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter(a => (folder === 'all' ? a.folder !== 'archive' : a.folder === folder) && \`\${a.name} \${a.by} \${a.source}\`.toLowerCase().includes(q));
  }, [assets, folder, query]);
  const test = FILTERS.find(f => f.id === filter)?.test ?? (() => true);
  const visible = inFolder.filter(a => test(statusOf(a)));
  const picked = checked.filter(id => visible.some(a => a.id === id));
  const isAllPicked = visible.length > 0 && picked.length === visible.length;

  const update = (id: string, patch: (a: Asset) => Asset) => setAssets(list => list.map(a => (a.id === id ? patch(a) : a)));

  const onCell = (id: string, key: string, action: CellAction) =>
    update(id, a => {
      if (action === 'remove') return {...a, cells: a.cells.filter(c => c.key !== key)};
      if (action === 'add') return {...a, cells: [...a.cells, {key, state: 'queued' as const, done: 0}]};
      return {...a, cells: a.cells.map(c => (c.key === key ? {key, state: 'queued' as const, done: 0} : c))};
    });
  const retry = (ids: string[]) =>
    setAssets(list => list.map(a => (ids.includes(a.id) ? {...a, cells: a.cells.map(c => (c.state === 'failed' ? {key: c.key, state: 'queued' as const, done: 0} : c))} : a)));
  const withUndo = (body: string, change: (list: Asset[]) => Asset[]) => {
    const before = assets;
    setAssets(change);
    setChecked([]);
    toast({body, endContent: <Button label="Undo" variant="ghost" size="sm" onClick={() => setAssets(before)} />});
  };
  const countText = (n: number) => \`\${n} \${n === 1 ? 'asset' : 'assets'}\`;
  const move = (ids: string[], to: string) => withUndo(\`\${countText(ids.length)} moved to \${folderName(to)}\`, list => list.map(a => (ids.includes(a.id) ? {...a, folder: to} : a)));
  const remove = (ids: string[]) => withUndo(\`\${countText(ids.length)} deleted\`, list => list.filter(a => !ids.includes(a.id)));

  const upload = () => {
    const file = INCOMING.find(f => !assets.some(a => a.id === f.id));
    if (!file) {
      toast({body: 'That was the last sample file'});
      return;
    }
    setAssets(list => [file, ...list]);
    setFolder('all');
    setFilter('all');
    setQuery('');
    setChosen(file.id);
  };

  /** Up and Down walk the list and keep the details in step. */
  const onListKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (by === 0 || visible.length === 0) return;
    event.preventDefault();
    const index = visible.findIndex(a => a.id === openId);
    const next = visible[Math.min(visible.length - 1, Math.max(0, index + by))];
    if (isWide) setChosen(next.id);
    event.currentTarget.querySelector<HTMLElement>(\`[data-asset="\${next.id}"]\`)?.focus();
  };

  const countIn = (id: string) => assets.filter(a => (id === 'all' ? a.folder !== 'archive' : a.folder === id)).length;
  const treeItem = (id: string) => ({
    id,
    label: folderName(id),
    startContent: <Icon icon={folder === id ? FolderOpenIcon : FolderIcon} size="sm" />,
    endContent: <span {...stylex.props(s.secondary, s.tabular)}>{countIn(id)}</span>,
    isSelected: folder === id,
    onClick: () => {
      setFolder(id);
      setChecked([]);
    },
  });

  const terabytes = (kind: Kind) => assets.filter(a => a.kind === kind).reduce((sum, a) => sum + a.gigabytes + deliveredGb(a), 0) / 1000;
  const video = terabytes('video') + OTHER_TB;
  const sound = terabytes('audio') + 0.06;
  const stills = terabytes('image') + 0.03;
  const used = video + sound + stills;
  const storage: Array<[string, number, string]> = [
    ['Video', video, 'var(--da-fill)'],
    ['Sound', sound, 'var(--da-audio)'],
    ['Stills', stills, 'var(--da-image)'],
  ];
  const canRetry = picked.some(id => assets.find(a => a.id === id)?.cells.some(c => c.state === 'failed'));

  return (
    <div style={BRAND_VARS} {...stylex.props(s.root)}>
      <nav aria-label="Folders" {...stylex.props(s.rail)}>
        <div {...stylex.props(s.brand)}>
          <DailiesMark />
          Dailies
        </div>
        <div {...stylex.props(s.project)}>Saltwater Road</div>
        <div {...stylex.props(s.tree)}>
          <TreeList
            aria-label="Folders"
            items={[
              treeItem('all'),
              {id: 'footage', label: 'Footage', startContent: <Icon icon={FolderIcon} size="sm" />, isExpanded: true, children: [treeItem('day4'), treeItem('day3'), treeItem('day2')]},
              treeItem('sound'),
              treeItem('stills'),
              treeItem('archive'),
            ]}
          />
        </div>
        <div {...stylex.props(s.storage)}>
          <div {...stylex.props(s.tabular)}>
            <span {...stylex.props(s.strong)}>{used.toFixed(2)} TB</span> <span {...stylex.props(s.secondary)}>of {CAPACITY_TB} TB used</span>
          </div>
          <div aria-hidden="true" {...stylex.props(s.storageBar)}>
            {storage.map(([name, tb, color]) => (
              <span key={name} {...stylex.props(s.storagePart((tb / CAPACITY_TB) * 100, color))} />
            ))}
          </div>
          {storage.map(([name, tb, color]) => (
            <div key={name} {...stylex.props(s.key)}>
              <span>
                <span {...stylex.props(s.swatch, s.tint(color))} />
                {name}
              </span>
              <span>{tb >= 0.1 ? \`\${tb.toFixed(2)} TB\` : \`\${Math.round(tb * 1000)} GB\`}</span>
            </div>
          ))}
        </div>
      </nav>

      <main {...stylex.props(s.main)}>
        <div {...stylex.props(s.bar)}>
          <h1 {...stylex.props(s.h1, s.offPhone)}>{folderName(folder)}</h1>
          <div {...stylex.props(s.phoneOnly)}>
            <DropdownMenu
              button={{label: \`Folder, \${folderName(folder)}\`, variant: 'ghost', children: folderName(folder)}}
              items={FOLDERS.map(f => ({label: f.name, endContent: f.id === folder ? <Icon icon={CheckIcon} size="sm" /> : undefined, onClick: () => setFolder(f.id)}))}
            />
          </div>
          <div {...stylex.props(s.search)}>
            <TextInput label="Search assets" isLabelHidden placeholder="Search" startIcon={SearchIcon} hasClear value={query} onChange={setQuery} />
          </div>
          <button type="button" aria-label="Upload" onClick={upload} {...stylex.props(s.upload)}>
            <Icon icon={UploadIcon} size="sm" color="inherit" />
            <span {...stylex.props(s.offPhone)}>Upload</span>
          </button>
        </div>

        <EncoderStrip assets={assets} onOpen={setChosen} />

        {picked.length > 0 ? (
          <div role="toolbar" aria-label="Selected assets" {...stylex.props(s.filters, s.bulk)}>
            <CheckboxInput label="Select all" isLabelHidden size="sm" value={isAllPicked ? true : 'indeterminate'} onChange={() => setChecked(isAllPicked ? [] : visible.map(a => a.id))} />
            <span {...stylex.props(s.strong, s.tabular, s.grow)}>{picked.length} selected</span>
            <Button label="Retry" size="sm" variant="ghost" icon={<Icon icon={RotateCwIcon} size="sm" />} isDisabled={!canRetry} onClick={() => retry(picked)} />
            <Button label="Archive" size="sm" variant="ghost" icon={<Icon icon={ArchiveIcon} size="sm" />} onClick={() => move(picked, 'archive')} />
            <Button label="Delete" size="sm" variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" />} onClick={() => remove(picked)} />
            <IconButton label="Clear selection" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setChecked([])} />
          </div>
        ) : (
          <div {...stylex.props(s.filters)}>
            <TabList value={filter} onChange={value => setFilter(value as Filter)} aria-label="Filter by status">
              {FILTERS.map(f => (
                <Tab key={f.id} value={f.id} label={\`\${f.label} \${inFolder.filter(a => f.test(statusOf(a))).length}\`} />
              ))}
            </TabList>
          </div>
        )}

        <div role="list" aria-label="Assets" onKeyDown={onListKey} {...stylex.props(s.list)}>
          {visible.map(asset => (
            <AssetRow
              key={asset.id}
              asset={asset}
              isOpen={asset.id === openId}
              isChecked={checked.includes(asset.id)}
              onOpen={() => setChosen(asset.id)}
              onCheck={value => setChecked(list => (value ? [...list, asset.id] : list.filter(id => id !== asset.id)))}
            />
          ))}
          {visible.length === 0 && (
            <EmptyState
              icon={<Icon icon={filter === 'failed' ? CheckIcon : SearchIcon} />}
              title={filter === 'failed' && !query ? 'Nothing has failed' : 'No assets here'}
              description={filter === 'failed' && !query ? 'Every version in this folder encoded without a problem.' : 'Clear the search or pick another folder.'}
              actions={
                <Button
                  label="Show all assets"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                    setFolder('all');
                  }}
                />
              }
            />
          )}
        </div>
      </main>

      {open && (
        <Details
          key={open.id}
          asset={open}
          onClose={() => setChosen(null)}
          onCell={(key, action) => onCell(open.id, key, action)}
          onRetryAll={() => retry([open.id])}
          onMove={() => move([open.id], open.folder === 'archive' ? 'day4' : 'archive')}
          onDelete={() => remove([open.id])}
        />
      )}
    </div>
  );
}

export default function MediaAssetPipeline() {
  return (
    <ToastViewport position="bottomStart">
      <PipelinePage />
    </ToastViewport>
  );
}
`;export{e as default};