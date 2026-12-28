var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Data Catalog & Lineage Explorer: what a table is, and where each column came from.
 *
 * Frame: LayoutPanel start 288 (brand, search, tag filter, datasets by layer) |
 * LayoutContent: the dataset’s facts, then Lineage, Columns or Usage. No header
 * bar on wide screens, so the graph gets the height.
 *
 * Lineage is drawn column to column. Pointing at a column previews its path and
 * pressing it keeps the path, and the notes below the graph list each step with
 * the expression that made it. Pressing a table name moves the page to it.
 *
 * Responsive contract:
 * - >=1000px: dataset list beside the page. Under 960px of canvas the graph
 *   scrolls sideways inside its own area.
 * - <1000px: a header bar appears and the list opens in a start Drawer.
 * - <=640px: the graph becomes a single column of tables, top to bottom.
 *
 * Container policy: only the tables in the graph are boxes.
 *
 * Color policy: tokens plus one forest green, used for the traced path.
 * Lateness has an amber ink and always says how late.
 *
 * Fixture policy: fixed schema; edges come from each column’s \`from\` list.
 */

import {useCallback, useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {ArrowRightIcon, ListIcon, PencilIcon, PlusIcon, SearchIcon} from 'lucide-react';

// ============= CATALOG =============

type Layer = 'source' | 'staging' | 'mart' | 'dashboard';

interface Column {
  name: string;
  type: string;
  about: string;
  /** Share of empty values, in percent. */
  empty: number;
  /** Columns this one is made from, as \`dataset.column\`. */
  from?: string[];
  /** The expression that makes it. Missing means it is copied. */
  how?: string;
  check?: string;
}

interface Dataset {
  id: string;
  name: string;
  layer: Layer;
  /** Position in the graph, left to right. */
  stage: number;
  about: string;
  owner: string;
  updated: string;
  isLate?: boolean;
  size: string;
  checks: string;
  tags: string[];
  weekly: number[];
  readers: [string, number][];
  columns: Column[];
}

const DATASETS: Dataset[] = [
  {
    id: 'plays',
    name: 'app.plays',
    layer: 'source',
    stage: 0,
    about: 'One row each time somebody presses play, written by the apps as the video stops.',
    owner: 'Playback',
    updated: '4 min ago',
    size: '2.1B rows',
    checks: '6 of 6 pass',
    tags: ['viewing', 'raw'],
    weekly: [31, 28, 35, 30, 33, 29, 36, 34],
    readers: [['dbt build', 21], ['Priya Nair', 8], ['Tom Adeyemi', 5]],
    columns: [
      {name: 'play_id', type: 'uuid', about: 'Made on the device.', empty: 0, check: 'Unique'},
      {name: 'profile_id', type: 'uuid', about: 'Who was watching.', empty: 0, check: 'In app.profiles'},
      {name: 'title_id', type: 'uuid', about: 'What they watched.', empty: 0, check: 'In studio.titles'},
      {name: 'started_at', type: 'timestamp', about: 'Device clock, in UTC.', empty: 0},
      {name: 'seconds', type: 'integer', about: 'Time actually played, without pauses.', empty: 1.2, check: 'Zero or more'},
    ],
  },
  {
    id: 'titles',
    name: 'studio.titles',
    layer: 'source',
    stage: 0,
    about: 'Every film and episode, kept by the editorial team.',
    owner: 'Editorial',
    updated: '2 hr ago',
    size: '48,310 rows',
    checks: '4 of 4 pass',
    tags: ['titles', 'raw'],
    weekly: [9, 11, 8, 10, 12, 9, 10, 11],
    readers: [['dbt build', 7], ['Mina Castellanos', 4]],
    columns: [
      {name: 'title_id', type: 'uuid', about: 'Stays the same when a title is renamed.', empty: 0, check: 'Unique'},
      {name: 'name', type: 'text', about: 'English display name.', empty: 0},
      {name: 'genre', type: 'text', about: 'Main genre only.', empty: 3.4},
      {name: 'runtime_min', type: 'integer', about: 'Length without credits.', empty: 0.6, check: 'Above zero'},
    ],
  },
  {
    id: 'profiles',
    name: 'app.profiles',
    layer: 'source',
    stage: 0,
    about: 'People inside an account. A household usually has two or three.',
    owner: 'Accounts',
    updated: '9 min ago',
    size: '61M rows',
    checks: '5 of 5 pass',
    tags: ['members', 'raw'],
    weekly: [14, 15, 13, 16, 14, 17, 15, 16],
    readers: [['dbt build', 7], ['Tom Adeyemi', 6], ['Support tools', 3]],
    columns: [
      {name: 'profile_id', type: 'uuid', about: 'One per person.', empty: 0, check: 'Unique'},
      {name: 'account_id', type: 'uuid', about: 'The paying account.', empty: 0},
      {name: 'country', type: 'text', about: 'Two letter code from sign-up.', empty: 0.2},
    ],
  },
  {
    id: 'subscriptions',
    name: 'billing.subscriptions',
    layer: 'source',
    stage: 0,
    about: 'Current plan for each account, copied from the billing provider every hour.',
    owner: 'Billing',
    updated: '26 hr ago',
    isLate: true,
    size: '24M rows',
    checks: '3 of 4 pass',
    tags: ['members', 'finance', 'raw'],
    weekly: [22, 20, 24, 23, 21, 25, 26, 24],
    readers: [['dbt build', 7], ['Finance close', 12], ['Ana Ruiz', 5]],
    columns: [
      {name: 'account_id', type: 'uuid', about: 'One row per account.', empty: 0, check: 'Unique'},
      {name: 'plan', type: 'text', about: 'basic, standard or premium.', empty: 0, check: 'Known values'},
      {name: 'canceled_at', type: 'timestamp', about: 'Empty while the plan is active.', empty: 81.5},
    ],
  },
  {
    id: 'stg_plays',
    name: 'stg_plays',
    layer: 'staging',
    stage: 1,
    about: 'Plays without the ones shorter than five seconds, in minutes and local days.',
    owner: 'Analytics',
    updated: '38 min ago',
    size: '1.9B rows',
    checks: '5 of 5 pass',
    tags: ['viewing'],
    weekly: [12, 14, 11, 13, 15, 12, 14, 13],
    readers: [['dbt build', 7], ['Priya Nair', 6]],
    columns: [
      {name: 'profile_id', type: 'uuid', about: 'Who was watching.', empty: 0, from: ['plays.profile_id']},
      {name: 'title_id', type: 'uuid', about: 'What they watched.', empty: 0, from: ['plays.title_id']},
      {name: 'played_on', type: 'date', about: 'Day the play started.', empty: 0, from: ['plays.started_at'], how: 'started_at::date'},
      {name: 'minutes', type: 'numeric', about: 'Time played, in minutes.', empty: 0, from: ['plays.seconds'], how: 'coalesce(seconds, 0) / 60.0', check: 'Zero or more'},
    ],
  },
  {
    id: 'stg_titles',
    name: 'stg_titles',
    layer: 'staging',
    stage: 1,
    about: 'Titles that are, or once were, available to watch.',
    owner: 'Analytics',
    updated: '38 min ago',
    size: '31,904 rows',
    checks: '3 of 3 pass',
    tags: ['titles'],
    weekly: [6, 7, 5, 8, 6, 7, 7, 6],
    readers: [['dbt build', 7], ['Mina Castellanos', 2]],
    columns: [
      {name: 'title_id', type: 'uuid', about: 'Same as in the studio.', empty: 0, from: ['titles.title_id'], check: 'Unique'},
      {name: 'title', type: 'text', about: 'English display name.', empty: 0, from: ['titles.name']},
      {name: 'genre', type: 'text', about: 'Main genre, or “other”.', empty: 0, from: ['titles.genre'], how: "coalesce(genre, 'other')"},
      {name: 'runtime_min', type: 'integer', about: 'Length without credits.', empty: 0.6, from: ['titles.runtime_min']},
    ],
  },
  {
    id: 'stg_members',
    name: 'stg_members',
    layer: 'staging',
    stage: 1,
    about: 'Each person with the plan their account pays for.',
    owner: 'Analytics',
    updated: '38 min ago',
    size: '61M rows',
    checks: '4 of 4 pass',
    tags: ['members'],
    weekly: [8, 9, 9, 10, 8, 11, 10, 9],
    readers: [['dbt build', 7], ['Ana Ruiz', 3]],
    columns: [
      {name: 'profile_id', type: 'uuid', about: 'One per person.', empty: 0, from: ['profiles.profile_id'], check: 'Unique'},
      {name: 'country', type: 'text', about: 'Two letter code.', empty: 0.2, from: ['profiles.country'], how: 'upper(country)'},
      {name: 'plan', type: 'text', about: 'Plan of the account.', empty: 0, from: ['subscriptions.plan', 'subscriptions.account_id', 'profiles.account_id'], how: 'plan, joined on account_id'},
      {name: 'canceled_at', type: 'timestamp', about: 'When the account canceled.', empty: 81.5, from: ['subscriptions.canceled_at']},
    ],
  },
  {
    id: 'fct_watch_time',
    name: 'fct_watch_time',
    layer: 'mart',
    stage: 2,
    about: 'Minutes watched for each person, title and day. Start here for any question about viewing.',
    owner: 'Analytics',
    updated: '31 min ago',
    size: '1.4B rows',
    checks: '14 of 14 pass',
    tags: ['viewing', 'titles'],
    weekly: [64, 71, 68, 83, 79, 92, 88, 104],
    readers: [['Weekly viewing', 38], ['Priya Nair', 27], ['Mina Castellanos', 19], ['Tom Adeyemi', 12], ['Ana Ruiz', 8]],
    columns: [
      {name: 'watched_on', type: 'date', about: 'Day of the play.', empty: 0, from: ['stg_plays.played_on']},
      {name: 'profile_id', type: 'uuid', about: 'Who was watching.', empty: 0, from: ['stg_plays.profile_id'], check: 'In dim_members'},
      {name: 'title', type: 'text', about: 'What they watched.', empty: 0, from: ['stg_titles.title', 'stg_titles.title_id', 'stg_plays.title_id'], how: 'title, joined on title_id'},
      {name: 'genre', type: 'text', about: 'Main genre, or “other”.', empty: 0, from: ['stg_titles.genre']},
      {name: 'minutes', type: 'numeric', about: 'All plays that day, added up.', empty: 0, from: ['stg_plays.minutes'], how: 'sum(minutes)', check: 'Under 1,440'},
      {name: 'finished', type: 'boolean', about: 'True once 90% of the title was watched.', empty: 0.6, from: ['stg_plays.minutes', 'stg_titles.runtime_min'], how: 'sum(minutes) >= 0.9 * runtime_min'},
    ],
  },
  {
    id: 'dim_members',
    name: 'dim_members',
    layer: 'mart',
    stage: 3,
    about: 'One row per person, with their plan and when they last watched something.',
    owner: 'Analytics',
    updated: '31 min ago',
    size: '61M rows',
    checks: '9 of 9 pass',
    tags: ['members'],
    weekly: [41, 39, 45, 44, 48, 46, 51, 50],
    readers: [['Churn risk', 21], ['Ana Ruiz', 16], ['Priya Nair', 13]],
    columns: [
      {name: 'profile_id', type: 'uuid', about: 'One per person.', empty: 0, from: ['stg_members.profile_id'], check: 'Unique'},
      {name: 'country', type: 'text', about: 'Two letter code.', empty: 0.2, from: ['stg_members.country']},
      {name: 'plan', type: 'text', about: 'Plan of the account.', empty: 0, from: ['stg_members.plan']},
      {name: 'is_active', type: 'boolean', about: 'False from the day they cancel.', empty: 0, from: ['stg_members.canceled_at'], how: 'canceled_at is null'},
      {name: 'last_watched_on', type: 'date', about: 'Empty if they never pressed play.', empty: 7.1, from: ['fct_watch_time.watched_on', 'fct_watch_time.profile_id'], how: 'max(watched_on) for each profile_id'},
    ],
  },
  {
    id: 'weekly_viewing',
    name: 'Weekly viewing',
    layer: 'dashboard',
    stage: 4,
    about: 'The Monday report on how much people watched and what.',
    owner: 'Mina Castellanos',
    updated: '25 min ago',
    size: '3 charts',
    checks: 'None yet',
    tags: ['viewing'],
    weekly: [52, 58, 55, 61, 60, 66, 64, 71],
    readers: [['Leadership', 34], ['Editorial', 22], ['Playback', 15]],
    columns: [
      {name: 'Minutes watched', type: 'number', about: 'Total for the week.', empty: 0, from: ['fct_watch_time.minutes'], how: 'sum(minutes)'},
      {name: 'People watching', type: 'number', about: 'At least one play.', empty: 0, from: ['fct_watch_time.profile_id'], how: 'count(distinct profile_id)'},
      {name: 'Top genres', type: 'list', about: 'By minutes.', empty: 0, from: ['fct_watch_time.genre', 'fct_watch_time.minutes'], how: 'sum(minutes) by genre'},
    ],
  },
  {
    id: 'title_report',
    name: 'Title report',
    layer: 'dashboard',
    stage: 4,
    about: 'One page per title: who watched it and who finished.',
    owner: 'Mina Castellanos',
    updated: '25 min ago',
    size: '2 charts',
    checks: 'None yet',
    tags: ['titles'],
    weekly: [18, 21, 19, 24, 22, 28, 27, 30],
    readers: [['Editorial', 25], ['Studio partners', 5]],
    columns: [
      {name: 'Finish rate', type: 'number', about: 'Share of viewers who finished.', empty: 0, from: ['fct_watch_time.finished'], how: 'avg(finished::int)'},
      {name: 'Minutes by title', type: 'chart', about: 'Last 28 days.', empty: 0, from: ['fct_watch_time.title', 'fct_watch_time.minutes'], how: 'sum(minutes) by title'},
    ],
  },
  {
    id: 'churn_risk',
    name: 'Churn risk',
    layer: 'dashboard',
    stage: 4,
    about: 'Active members who haven’t watched anything for two weeks.',
    owner: 'Ana Ruiz',
    updated: '25 min ago',
    size: '2 charts',
    checks: 'None yet',
    tags: ['members', 'finance'],
    weekly: [11, 12, 10, 15, 14, 19, 18, 23],
    readers: [['Growth', 14], ['Leadership', 9]],
    columns: [
      {name: 'Idle members', type: 'number', about: 'Active, but nothing in 14 days.', empty: 0, from: ['dim_members.last_watched_on', 'dim_members.is_active'], how: 'is_active and last_watched_on < today - 14'},
      {name: 'Idle by plan', type: 'chart', about: 'Same, split by plan.', empty: 0, from: ['dim_members.plan', 'dim_members.last_watched_on'], how: 'count(*) by plan'},
    ],
  },
];

const BY_ID = new Map(DATASETS.map(dataset => [dataset.id, dataset]));
const LAYERS: {id: Layer; name: string}[] = [
  {id: 'mart', name: 'Marts'},
  {id: 'dashboard', name: 'Dashboards'},
  {id: 'staging', name: 'Staging'},
  {id: 'source', name: 'Sources'},
];

interface Edge {
  from: string;
  to: string;
}

const EDGES: Edge[] = DATASETS.flatMap(dataset =>
  dataset.columns.flatMap(column => (column.from ?? []).map(from => ({from, to: \`\${dataset.id}.\${column.name}\`}))),
);

function splitKey(key: string): {dataset: Dataset; column: Column} {
  const dot = key.indexOf('.');
  const dataset = BY_ID.get(key.slice(0, dot))!;
  return {dataset, column: dataset.columns.find(column => column.name === key.slice(dot + 1))!};
}

function reach(start: string, direction: 'up' | 'down'): string[] {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length > 0) {
    const key = queue.shift()!;
    for (const edge of EDGES) {
      const next = direction === 'up' ? (edge.to === key ? edge.from : null) : edge.from === key ? edge.to : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return [...seen];
}

/** Datasets joined to this one by any column, in either direction. */
function relatedTo(id: string): Dataset[] {
  const ids = new Set([id]);
  for (const direction of ['up', 'down'] as const) {
    const queue = [id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of EDGES) {
        const from = edge.from.split('.')[0];
        const to = edge.to.split('.')[0];
        const next = direction === 'up' ? (to === current ? from : null) : from === current ? to : null;
        if (next && !ids.has(next)) {
          ids.add(next);
          queue.push(next);
        }
      }
    }
  }
  return DATASETS.filter(dataset => ids.has(dataset.id));
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#14693F, #7CD3A2)',
  '--color-text-accent': 'light-dark(#14693F, #7CD3A2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281A)',
  '--color-accent-muted': 'light-dark(rgba(20, 105, 63, 0.09), rgba(124, 211, 162, 0.14))',
  '--color-background-body': 'light-dark(#FFFFFF, #121513)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121513)',
  '--color-text-secondary': 'light-dark(#5A635D, #A3ACA6)',
  '--dc-rail': 'light-dark(#F6F8F6, #0E110F)',
  '--dc-stage': 'light-dark(#F6F8F6, #0C0E0D)',
  '--dc-table': 'light-dark(#FFFFFF, #1A1E1B)',
  '--dc-line': 'light-dark(#CBD3CD, #3B443E)',
  '--dc-late': 'light-dark(#A65A00, #F2B45C)',
  '--dc-bar': 'light-dark(#C3D6CB, #33513F)',
} as CSSProperties;

const NO_RAIL = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';
const HEAD = 34;
const ROW = 24;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},

  // ---- dataset list ----
  rail: {backgroundColor: 'var(--dc-rail)', minHeight: '100%', boxSizing: 'border-box', paddingBlockEnd: 24},
  railTop: {display: 'flex', flexDirection: 'column', gap: 14, paddingInline: 16, paddingBlock: 16},
  tags: {display: 'flex', flexWrap: 'wrap', gap: 6},
  tag: {
    height: 26,
    paddingInline: 9,
    borderWidth: 0,
    borderRadius: 7,
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tagOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)', boxShadow: 'none'},
  tagCount: {opacity: 0.72, marginInlineStart: 5},
  layerName: {fontSize: 13, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)', paddingInline: 20, paddingBlockStart: 12, paddingBlockEnd: 4},
  list: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  entry: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr) auto',
    columnGap: 9,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 34,
    paddingInline: 12,
    paddingBlock: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  entryOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  entryName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  entryHit: {gridColumn: '2 / -1', fontSize: 13, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  late: {fontSize: 13, fontWeight: 400, color: 'var(--dc-late)', whiteSpace: 'nowrap'},

  // ---- facts ----
  intro: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: {default: 22, [PHONE]: 18}, paddingBlockEnd: 6},
  name: {fontSize: {default: 26, [PHONE]: 22}, lineHeight: '32px', letterSpacing: '-0.02em', overflowWrap: 'anywhere'},
  aboutRow: {display: 'flex', alignItems: 'flex-start', gap: 4, marginBlockStart: 4},
  about: {margin: 0, maxWidth: 680, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  aboutEdit: {marginBlockStart: -5, flexShrink: 0},
  form: {display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 620, marginBlockStart: 8},
  formActions: {display: 'flex', gap: 8},
  facts: {display: 'flex', flexWrap: 'wrap', columnGap: 30, rowGap: 10, margin: 0, marginBlockStart: 16},
  fact: {display: 'flex', flexDirection: 'column'},
  factValue: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  factLate: {color: 'var(--dc-late)'},
  factName: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  tagEdit: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 28, marginBlockStart: 2},
  tabs: {paddingInline: {default: 16, [PHONE]: 4}, marginBlockStart: 8, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},

  // ---- graph ----
  stage: {backgroundColor: 'var(--dc-stage)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', overflowX: 'auto'},
  stagePad: {paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: {default: 24, [PHONE]: 18}, minWidth: {default: 960, [PHONE]: 0}, boxSizing: 'border-box'},
  canvas: (height: number) => ({position: 'relative', height}),
  wires: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none'},
  place: (left: number, top: number, width: number) => ({position: 'absolute', left, top, width}),
  table: {borderRadius: 9, backgroundColor: 'var(--dc-table)', boxShadow: '0 0 0 1px var(--dc-line)', overflow: 'hidden'},
  tableOn: {boxShadow: '0 0 0 2px var(--color-accent)'},
  tableHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    width: '100%',
    height: HEAD,
    boxSizing: 'border-box',
    paddingInline: 10,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover:not(:disabled)': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13.5,
    fontWeight: 600,
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  tableName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexGrow: 1},
  lateDot: {width: 7, height: 7, borderRadius: '50%', backgroundColor: 'var(--dc-late)', flexShrink: 0},
  field: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    height: ROW,
    boxSizing: 'border-box',
    paddingInline: 10,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  fieldTraced: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)'},
  fieldOn: {backgroundColor: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'}, color: 'var(--color-on-accent)', fontWeight: 600},
  fieldName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  chain: {display: 'flex', flexDirection: 'column'},
  sibling: {display: 'block', height: 10},
  link: {display: 'block', width: 2, height: 16, marginInlineStart: 18, backgroundColor: 'var(--color-accent)'},

  // ---- steps ----
  steps: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.35fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 24, paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 20},
  stepsTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 6, overflowWrap: 'anywhere'},
  stepList: {margin: 0, padding: 0, listStyle: 'none'},
  step: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 210px) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 16,
    alignItems: 'baseline',
    paddingBlock: 7,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  stepWhere: {color: 'var(--color-text-secondary)'},
  stepColumn: {fontWeight: 600, color: 'var(--color-text-primary)', overflowWrap: 'anywhere'},
  code: {fontFamily: 'var(--font-family-code)', fontSize: 13, overflowWrap: 'anywhere'},
  soft: {color: 'var(--color-text-secondary)'},
  note: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- columns tab ----
  grid: {display: 'grid', gridTemplateColumns: {default: 'minmax(150px, 1.1fr) 100px minmax(0, 2fr) 150px 140px 24px', [PHONE]: 'minmax(0, 1fr) 72px'}, columnGap: 20, alignItems: 'center', paddingInline: {default: 28, [PHONE]: 16}},
  gridHead: {paddingBlock: 9, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  gridRow: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 46,
    paddingBlock: 9,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  strong: {fontWeight: 600, overflowWrap: 'anywhere'},
  desk: {display: {default: 'block', [PHONE]: 'none'}},
  phone: {display: {default: 'none', [PHONE]: 'block'}, fontSize: 13, lineHeight: '18px', fontWeight: 400, color: 'var(--color-text-secondary)'},
  sort: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: {default: 'inherit', ':hover': 'var(--color-text-primary)'},
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  meter: {display: 'flex', alignItems: 'center', gap: 10},
  meterTrack: {flexGrow: 1, height: 6, borderRadius: 3, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', display: {default: 'block', [PHONE]: 'none'}},
  meterFill: (width: string) => ({display: 'block', height: '100%', width, backgroundColor: 'var(--color-accent)'}),
  meterWord: {width: 42, textAlign: 'end', flexGrow: {default: 0, [PHONE]: 1}},

  // ---- usage tab ----
  usage: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.4fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, gap: {default: 56, [PHONE]: 32}, paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 24},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 8, height: 180, marginBlockStart: 12},
  barCell: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flexGrow: 1, flexBasis: 0, height: '100%', gap: 4, textAlign: 'center', fontSize: 13, lineHeight: '18px'},
  barFill: (height: string, ink: string) => ({height, backgroundColor: ink, borderRadius: '4px 4px 0 0'}),
  barAxis: {display: 'flex', gap: 8, marginBlockStart: 6, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)', textAlign: 'center'},
  barTick: {flexGrow: 1, flexBasis: 0},
  reader: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 32px', rowGap: 5, paddingBlock: 9, fontSize: 14, lineHeight: '20px'},
  readerCount: {textAlign: 'end', color: 'var(--color-text-secondary)'},
  readerTrack: {gridColumn: '1 / -1', height: 6, borderRadius: 3, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2.200" strokeLinecap="round">
        <path d="M7.500 8.500h3c4 0 3 11 7 11h3" />
        <path d="M7.500 19.500h3c4 0 3-11 7-11h3" opacity="0.5" />
      </g>
    </svg>
  );
}

function LayerGlyph({layer}: {layer: Layer}) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" style={{flexShrink: 0, opacity: 0.8}}>
      {layer === 'source' && (
        <>
          <ellipse cx="8" cy="4" rx="5" ry="2" />
          <path d="M3 4v8c0 1.100 2.200 2 5 2s5-.9 5-2V4M3 8c0 1.100 2.200 2 5 2s5-.9 5-2" />
        </>
      )}
      {layer === 'staging' && <path d="M2.500 3h11L9.500 8.200V13l-3-1.500V8.200z" />}
      {layer === 'mart' && (
        <>
          <rect x="2.500" y="2.500" width="11" height="11" rx="1.500" />
          <path d="M2.500 6.200h11M6.500 6.200v7.300" />
        </>
      )}
      {layer === 'dashboard' && <path d="M2.500 13.500h11M4.500 11V8M8 11V3.500M11.500 11V6" strokeWidth="1.800" />}
    </svg>
  );
}

function useWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const attach = useCallback((next: HTMLElement | null) => setElement(next), []);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [attach, width];
}

interface TableBoxProps {
  dataset: Dataset;
  isFocus: boolean;
  traced: Set<string>;
  activeKey: string;
  /** Leave out columns that are not on the path. */
  isBrief?: boolean;
  onOpen: () => void;
  onPick: (key: string) => void;
  onHover?: (key: string | null) => void;
}

function TableBox({dataset, isFocus, traced, activeKey, isBrief, onOpen, onPick, onHover}: TableBoxProps) {
  const columns = isBrief ? dataset.columns.filter(column => traced.has(\`\${dataset.id}.\${column.name}\`)) : dataset.columns;
  return (
    <div {...stylex.props(s.table, isFocus && s.tableOn)}>
      <button type="button" disabled={isFocus} onClick={onOpen} {...stylex.props(s.tableHead)}>
        <LayerGlyph layer={dataset.layer} />
        <span {...stylex.props(s.tableName)}>{dataset.name}</span>
        {dataset.isLate && <span {...stylex.props(s.lateDot)} role="img" aria-label={\`Late, updated \${dataset.updated}\`} title={\`Late, updated \${dataset.updated}\`} />}
      </button>
      {columns.map(column => {
        const key = \`\${dataset.id}.\${column.name}\`;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={key === activeKey}
            onClick={() => onPick(key)}
            onPointerEnter={event => event.pointerType === 'mouse' && onHover?.(key)}
            onPointerLeave={() => onHover?.(null)}
            {...stylex.props(s.field, traced.has(key) && s.fieldTraced, key === activeKey && s.fieldOn)}>
            <span {...stylex.props(s.fieldName)}>{column.name}</span>
          </button>
        );
      })}
    </div>
  );
}

interface LineageProps {
  focus: Dataset;
  picked: string;
  onPick: (key: string) => void;
  onOpen: (id: string) => void;
}

function LineageGraph({focus, picked, onPick, onOpen}: LineageProps) {
  const [attach, width] = useWidth();
  const [hovered, setHovered] = useState<string | null>(null);
  const activeKey = hovered ?? picked;
  const shown = relatedTo(focus.id);
  const traced = new Set([activeKey, ...reach(activeKey, 'up'), ...reach(activeKey, 'down')]);

  const stages = [...new Set(shown.map(dataset => dataset.stage))].sort((a, b) => a - b);
  const gapY = 20;
  const heightOf = (dataset: Dataset) => HEAD + dataset.columns.length * ROW;
  const stacks = stages.map(stage => shown.filter(dataset => dataset.stage === stage));
  const stackHeight = (stack: Dataset[]) => stack.reduce((total, dataset) => total + heightOf(dataset), 0) + gapY * (stack.length - 1);
  // Wires that skip the members stage pass above it, so it sits below them.
  const lane = 228;
  const hasSkips = [2, 3, 4].every(stage => stages.includes(stage));
  const memberStack = stacks[stages.indexOf(3)];
  const height = Math.max(300, ...stacks.map(stackHeight), hasSkips ? lane + stackHeight(memberStack) : 0);
  const boxWidth = Math.min(196, Math.floor((width - 44 * (stages.length - 1)) / stages.length));
  const gapX = stages.length > 1 ? Math.min(150, (width - boxWidth * stages.length) / (stages.length - 1)) : 0;
  const left0 = (width - boxWidth * stages.length - gapX * (stages.length - 1)) / 2;

  const spots = new Map<string, {x: number; y: number}>();
  stacks.forEach((stack, i) => {
    const x = left0 + i * (boxWidth + gapX);
    const stage = stages[i];
    const free = height - stackHeight(stack);
    const isPacked = hasSkips && (stage === 2 || stage === 4);
    let y = isPacked ? 0 : stage === 3 ? free : stack.length > 1 ? 0 : free / 2;
    const spread = !isPacked && stack.length > 1 ? Math.min(16, free / (stack.length - 1)) : 0;
    for (const dataset of stack) {
      // A dashboard fed by the members table sits level with it.
      const isLow = isPacked && dataset.columns.some(column => column.from?.some(from => splitKey(from).dataset.stage === 3));
      spots.set(dataset.id, {x, y: isLow ? height - heightOf(dataset) : y});
      y += heightOf(dataset) + gapY + spread;
    }
  });

  const portOf = (key: string, side: 'in' | 'out') => {
    const {dataset, column} = splitKey(key);
    const spot = spots.get(dataset.id)!;
    return {x: spot.x + (side === 'out' ? boxWidth : 0), y: spot.y + HEAD + dataset.columns.indexOf(column) * ROW + ROW / 2};
  };
  const wires = EDGES.filter(edge => spots.has(edge.from.split('.')[0]) && spots.has(edge.to.split('.')[0]))
    .map(edge => {
      const a = portOf(edge.from, 'out');
      const b = portOf(edge.to, 'in');
      const bend = Math.max(26, (b.x - a.x) * 0.5);
      return {id: \`\${edge.from}>\${edge.to}\`, a, b, d: \`M\${a.x} \${a.y}C\${a.x + bend} \${a.y} \${b.x - bend} \${b.y} \${b.x} \${b.y}\`, isTraced: traced.has(edge.from) && traced.has(edge.to)};
    })
    .sort((one, two) => Number(one.isTraced) - Number(two.isTraced));

  return (
    <div {...stylex.props(s.stage)} tabIndex={0} role="group" aria-label={\`Lineage of \${focus.name}\`}>
      <div {...stylex.props(s.stagePad)}>
        <div ref={attach} {...stylex.props(s.canvas(height))}>
          {width > 0 && (
            <>
              <svg {...stylex.props(s.wires)} aria-hidden="true">
                {wires.map(wire => (
                  <path key={wire.id} d={wire.d} fill="none" stroke={wire.isTraced ? 'var(--color-accent)' : 'var(--dc-line)'} strokeWidth={wire.isTraced ? 2 : 1.25} />
                ))}
              </svg>
              {shown.map(dataset => {
                const spot = spots.get(dataset.id)!;
                return (
                  <div key={dataset.id} {...stylex.props(s.place(spot.x, spot.y, boxWidth))}>
                    <TableBox dataset={dataset} isFocus={dataset.id === focus.id} traced={traced} activeKey={activeKey} onOpen={() => onOpen(dataset.id)} onPick={onPick} onHover={setHovered} />
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LineageChain({focus, picked, onPick, onOpen}: LineageProps) {
  const traced = new Set([picked, ...reach(picked, 'up'), ...reach(picked, 'down')]);
  const shown = relatedTo(focus.id).filter(dataset => dataset.id === focus.id || dataset.columns.some(column => traced.has(\`\${dataset.id}.\${column.name}\`)));
  return (
    <div {...stylex.props(s.stage)}>
      <div {...stylex.props(s.stagePad, s.chain)}>
        {shown.map((dataset, i) => (
          <div key={dataset.id}>
            {i > 0 && <span {...stylex.props(shown[i - 1].stage === dataset.stage ? s.sibling : s.link)} aria-hidden="true" />}
            <TableBox dataset={dataset} isFocus={dataset.id === focus.id} isBrief={dataset.id !== focus.id} traced={traced} activeKey={picked} onOpen={() => onOpen(dataset.id)} onPick={onPick} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Step({columnKey}: {columnKey: string}) {
  const {dataset, column} = splitKey(columnKey);
  return (
    <li {...stylex.props(s.step)}>
      <span>
        <span {...stylex.props(s.stepColumn)}>{column.name}</span> <span {...stylex.props(s.stepWhere)}>in {dataset.name}</span>
      </span>
      {column.how ? <span {...stylex.props(s.code)}>{column.how}</span> : <span {...stylex.props(s.soft)}>{column.from ? 'Copied as is' : column.about}</span>}
    </li>
  );
}

function PathNotes({picked}: {picked: string}) {
  const {dataset, column} = splitKey(picked);
  const byStage = (a: string, b: string) => splitKey(a).dataset.stage - splitKey(b).dataset.stage;
  const up = reach(picked, 'up').sort(byStage);
  const down = reach(picked, 'down').sort(byStage);
  const readers = new Set(down.map(key => splitKey(key).dataset.id)).size;
  return (
    <div {...stylex.props(s.steps)} aria-live="polite">
      <section>
        <Heading level={3} xstyle={s.stepsTitle}>
          {up.length > 0 ? \`How \${column.name} is made\` : \`\${column.name} starts here\`}
        </Heading>
        <ol {...stylex.props(s.stepList)}>
          {[...up, picked].map(key => (
            <Step key={key} columnKey={key} />
          ))}
        </ol>
      </section>
      <section>
        <Heading level={3} xstyle={s.stepsTitle}>
          If you change it
        </Heading>
        {down.length === 0 ? (
          <p {...stylex.props(s.note)}>Nothing in the catalog reads {column.name} from {dataset.name}.</p>
        ) : (
          <>
            <p {...stylex.props(s.note)}>
              {down.length} {down.length === 1 ? 'column' : 'columns'} in {readers} {readers === 1 ? 'place' : 'places'} would change too.
            </p>
            <ul {...stylex.props(s.stepList)}>
              {down.map(key => {
                const other = splitKey(key);
                return (
                  <li key={key} {...stylex.props(s.step)}>
                    <span {...stylex.props(s.stepColumn)}>{other.column.name}</span>
                    <span {...stylex.props(s.stepWhere)}>{other.dataset.name}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function ColumnsTab({dataset, onTrace}: {dataset: Dataset; onTrace: (key: string) => void}) {
  const [isByEmpty, setIsByEmpty] = useState(false);
  const columns = isByEmpty ? [...dataset.columns].sort((a, b) => b.empty - a.empty) : dataset.columns;
  return (
    <div>
      <div {...stylex.props(s.grid, s.gridHead)}>
        <span>Column</span>
        <span {...stylex.props(s.desk)}>Type</span>
        <span {...stylex.props(s.desk)}>What it means</span>
        <button type="button" aria-pressed={isByEmpty} onClick={() => setIsByEmpty(!isByEmpty)} {...stylex.props(s.sort)}>
          Empty {isByEmpty ? '↓' : '↕'}
        </button>
        <span {...stylex.props(s.desk)}>Check</span>
        <span {...stylex.props(s.desk)} />
      </div>
      {columns.map(column => (
        <button key={column.name} type="button" aria-label={\`Trace \${column.name}\`} onClick={() => onTrace(\`\${dataset.id}.\${column.name}\`)} {...stylex.props(s.grid, s.gridRow)}>
          <span {...stylex.props(s.strong)}>
            {column.name}
            <span {...stylex.props(s.phone)}>
              {column.type}. {column.about}
            </span>
          </span>
          <span {...stylex.props(s.desk, s.soft)}>{column.type}</span>
          <span {...stylex.props(s.desk)}>{column.about}</span>
          <span {...stylex.props(s.meter)}>
            <span {...stylex.props(s.meterTrack)}>
              <span {...stylex.props(s.meterFill(\`\${column.empty}%\`))} />
            </span>
            <span {...stylex.props(s.meterWord)}>{column.empty}%</span>
          </span>
          <span {...stylex.props(s.desk, !column.check && s.soft)}>{column.check ?? 'None'}</span>
          <span {...stylex.props(s.desk)}>
            <Icon icon={ArrowRightIcon} size="sm" color="secondary" />
          </span>
        </button>
      ))}
    </div>
  );
}

const WEEK_LABELS = ['Sep 21', 'Sep 28', 'Oct 5', 'Oct 12', 'Oct 19', 'Oct 26', 'Nov 2', 'Nov 9'];

function UsageTab({dataset}: {dataset: Dataset}) {
  const top = Math.max(...dataset.weekly);
  const last = dataset.weekly[dataset.weekly.length - 1];
  const most = Math.max(...dataset.readers.map(([, count]) => count));
  return (
    <div {...stylex.props(s.usage)}>
      <section>
        <Heading level={3} xstyle={s.stepsTitle}>
          {last} {dataset.layer === 'dashboard' ? 'views' : 'queries'} a day this week
        </Heading>
        <div {...stylex.props(s.bars)} role="img" aria-label={\`Daily average for eight weeks: \${dataset.weekly.join(', ')}\`}>
          {dataset.weekly.map((count, i) => (
            <div key={WEEK_LABELS[i]} {...stylex.props(s.barCell)}>
              <span>{count}</span>
              <span {...stylex.props(s.barFill(\`\${(count / top) * 86}%\`, i === dataset.weekly.length - 1 ? 'var(--color-accent)' : 'var(--dc-bar)'))} />
            </div>
          ))}
        </div>
        <div {...stylex.props(s.barAxis)} aria-hidden="true">
          {WEEK_LABELS.map((label, i) => (
            <span key={label} {...stylex.props(s.barTick)}>
              {i % 2 === 1 ? label : ''}
            </span>
          ))}
        </div>
      </section>
      <section>
        <Heading level={3} xstyle={s.stepsTitle}>
          Who reads it
        </Heading>
        <ul {...stylex.props(s.stepList)}>
          {[...dataset.readers].sort((a, b) => b[1] - a[1]).map(([name, count]) => (
            <li key={name} {...stylex.props(s.reader)}>
              <span>{name}</span>
              <span {...stylex.props(s.readerCount)}>{count}</span>
              <span {...stylex.props(s.readerTrack)} aria-hidden="true">
                <span {...stylex.props(s.meterFill(\`\${(count / most) * 100}%\`))} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

interface DatasetListProps {
  tagsOf: Record<string, string[]>;
  selectedId: string;
  onSelect: (id: string) => void;
}

function DatasetList({tagsOf, selectedId, onSelect}: DatasetListProps) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const allTags = [...new Set(DATASETS.flatMap(dataset => tagsOf[dataset.id]))].sort();
  const hitOf = (dataset: Dataset) => (needle === '' || dataset.name.toLowerCase().includes(needle) ? undefined : dataset.columns.find(column => column.name.toLowerCase().includes(needle)));
  const matching = DATASETS.filter(dataset => needle === '' || dataset.name.toLowerCase().includes(needle) || hitOf(dataset));
  const activeTag = tag !== null && allTags.includes(tag) ? tag : null;
  const visible = matching.filter(dataset => activeTag === null || tagsOf[dataset.id].includes(activeTag));
  return (
    <nav aria-label="Datasets">
      <div {...stylex.props(s.railTop)}>
        <TextInput label="Search tables and columns" isLabelHidden placeholder="Tables and columns" startIcon={SearchIcon} value={query} onChange={setQuery} hasClear />
        <div {...stylex.props(s.tags)} role="group" aria-label="Tags">
          {allTags.map(name => (
            <button key={name} type="button" aria-pressed={activeTag === name} onClick={() => setTag(activeTag === name ? null : name)} {...stylex.props(s.tag, activeTag === name && s.tagOn)}>
              {name}
              <span {...stylex.props(s.tagCount)}>{matching.filter(dataset => tagsOf[dataset.id].includes(name)).length}</span>
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 && (
        <EmptyState
          isCompact
          title="No tables match"
          description="Search looks at table and column names."
          actions={
            <Button
              label="Clear"
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setTag(null);
              }}
            />
          }
        />
      )}
      {LAYERS.map(layer => {
        const inLayer = visible.filter(dataset => dataset.layer === layer.id);
        if (inLayer.length === 0) return null;
        return (
          <div key={layer.id}>
            <Heading level={2} xstyle={s.layerName}>
              {layer.name}
            </Heading>
            <ul {...stylex.props(s.list)}>
              {inLayer.map(dataset => {
                const hit = hitOf(dataset);
                return (
                  <li key={dataset.id}>
                    <button type="button" aria-current={dataset.id === selectedId ? 'page' : undefined} onClick={() => onSelect(dataset.id)} {...stylex.props(s.entry, dataset.id === selectedId && s.entryOn)}>
                      <LayerGlyph layer={dataset.layer} />
                      <span {...stylex.props(s.entryName)}>{dataset.name}</span>
                      {dataset.isLate ? <span {...stylex.props(s.late)}>Late</span> : <span />}
                      {hit && <span {...stylex.props(s.entryHit)}>has {hit.name}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

interface TagEditorProps {
  tags: string[];
  onChange: (tags: string[]) => void;
}

function TagEditor({tags, onChange}: TagEditorProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const add = () => {
    const name = (draft ?? '').trim().toLowerCase();
    if (name !== '' && !tags.includes(name)) onChange([...tags, name]);
    setDraft(null);
  };
  return (
    <div {...stylex.props(s.tagEdit)}>
      {tags.map(tag => (
        <Token key={tag} label={tag} size="md" onRemove={() => onChange(tags.filter(other => other !== tag))} />
      ))}
      {draft === null ? (
        <IconButton label="Add tag" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setDraft('')} />
      ) : (
        <TextInput label="New tag" isLabelHidden size="sm" width={120} hasAutoFocus placeholder="New tag" value={draft} onChange={setDraft} onEnter={add} onBlur={add} onKeyDown={event => event.key === 'Escape' && setDraft(null)} />
      )}
    </div>
  );
}

// ============= PAGE =============

type TabId = 'lineage' | 'columns' | 'usage';

/** The column worth tracing first: the last one that is worked out, not copied. */
function firstPick(dataset: Dataset): string {
  const made = dataset.columns.filter(column => column.how);
  return \`\${dataset.id}.\${(made[made.length - 1] ?? dataset.columns[0]).name}\`;
}

export default function DataCatalogLineage() {
  const hasRail = !useMediaQuery(NO_RAIL.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [focusId, setFocusId] = useState('fct_watch_time');
  const [picked, setPicked] = useState('fct_watch_time.finished');
  const [tab, setTab] = useState<TabId>('lineage');
  const [isListOpen, setIsListOpen] = useState(false);
  const [abouts, setAbouts] = useState<Record<string, string>>(() => Object.fromEntries(DATASETS.map(dataset => [dataset.id, dataset.about])));
  const [tagsOf, setTagsOf] = useState<Record<string, string[]>>(() => Object.fromEntries(DATASETS.map(dataset => [dataset.id, dataset.tags])));
  const [draft, setDraft] = useState<string | null>(null);

  const focus = BY_ID.get(focusId)!;
  const open = (id: string) => {
    setFocusId(id);
    // Keep the path when it already runs through the table.
    const path = new Set([picked, ...reach(picked, 'up'), ...reach(picked, 'down')]);
    const kept = BY_ID.get(id)!.columns.find(column => path.has(\`\${id}.\${column.name}\`));
    setPicked(kept ? \`\${id}.\${kept.name}\` : firstPick(BY_ID.get(id)!));
    setDraft(null);
    setIsListOpen(false);
  };
  const saveAbout = () => {
    const text = (draft ?? '').trim();
    if (text !== '') setAbouts({...abouts, [focusId]: text});
    setDraft(null);
  };

  const list = <DatasetList tagsOf={tagsOf} selectedId={focusId} onSelect={open} />;
  const lineageProps: LineageProps = {focus, picked, onPick: setPicked, onOpen: open};

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          hasRail ? undefined : (
            <LayoutHeader hasDivider>
              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.brand)}>
                  <Mark />
                  <Heading level={1} xstyle={s.brandName}>
                    Data catalog
                  </Heading>
                </div>
                <Button label="All tables" variant="secondary" icon={<Icon icon={ListIcon} size="sm" />} onClick={() => setIsListOpen(true)} />
              </div>
            </LayoutHeader>
          )
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={288} padding={0} label="Catalog" style={{backgroundColor: 'var(--dc-rail)'}}>
              <div {...stylex.props(s.rail)}>
                <div {...stylex.props(s.brand)} style={{paddingInline: 18, paddingBlockStart: 20}}>
                  <Mark />
                  <Heading level={1} xstyle={s.brandName}>
                    Data catalog
                  </Heading>
                </div>
                {list}
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={focus.name}>
            <div {...stylex.props(s.intro)}>
              <Heading level={2} xstyle={s.name}>
                {focus.name}
              </Heading>
              {draft === null ? (
                <div {...stylex.props(s.aboutRow)}>
                  <p {...stylex.props(s.about)}>{abouts[focusId]}</p>
                  <span {...stylex.props(s.aboutEdit)}>
                    <IconButton label="Edit description" size="sm" variant="ghost" icon={<Icon icon={PencilIcon} size="sm" color="secondary" />} onClick={() => setDraft(abouts[focusId])} />
                  </span>
                </div>
              ) : (
                <div {...stylex.props(s.form)}>
                  <TextArea label="Description" isLabelHidden rows={2} hasAutoFocus value={draft} onChange={setDraft} />
                  <div {...stylex.props(s.formActions)}>
                    <Button label="Save" size="sm" variant="primary" isDisabled={draft.trim() === ''} onClick={saveAbout} />
                    <Button label="Cancel" size="sm" variant="ghost" onClick={() => setDraft(null)} />
                  </div>
                </div>
              )}
              <dl {...stylex.props(s.facts)}>
                {[
                  ['Owner', focus.owner],
                  ['Updated', focus.updated],
                  ['Size', focus.size],
                  ['Checks', focus.checks],
                ].map(([name, value]) => (
                  <div key={name} {...stylex.props(s.fact)}>
                    <dt {...stylex.props(s.factName)}>{name}</dt>
                    <dd {...stylex.props(s.factValue, name === 'Updated' && focus.isLate && s.factLate)}>{value}</dd>
                  </div>
                ))}
                <div>
                  <dt {...stylex.props(s.factName)}>Tags</dt>
                  <dd style={{margin: 0}}>
                    <TagEditor key={focusId} tags={tagsOf[focusId]} onChange={tags => setTagsOf({...tagsOf, [focusId]: tags})} />
                  </dd>
                </div>
              </dl>
            </div>
            <div {...stylex.props(s.tabs)}>
              <TabList value={tab} onChange={value => setTab(value as TabId)} aria-label="Dataset">
                <Tab value="lineage" label="Lineage" />
                <Tab value="columns" label="Columns" />
                <Tab value="usage" label="Usage" />
              </TabList>
            </div>
            {tab === 'lineage' && (
              <>
                {isPhone ? <LineageChain {...lineageProps} /> : <LineageGraph {...lineageProps} />}
                <PathNotes picked={picked} />
              </>
            )}
            {tab === 'columns' && (
              <ColumnsTab
                key={focusId}
                dataset={focus}
                onTrace={key => {
                  setPicked(key);
                  setTab('lineage');
                }}
              />
            )}
            {tab === 'usage' && <UsageTab dataset={focus} />}
          </LayoutContent>
        }
      />
      {!hasRail && (
        <Drawer isOpen={isListOpen} onOpenChange={setIsListOpen} side="start" width={320} padding={0} label="All tables">
          {list}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};