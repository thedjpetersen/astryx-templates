var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Schema Designer (ERD): draw the tables, get the SQL.
 *
 * Frame: LayoutHeader (mark, undo, tidy, add table) | LayoutContent: a canvas
 * that pans, zooms and holds the tables | LayoutPanel end 392: the selected
 * table’s columns over the SQL for the whole schema.
 *
 * One list of tables drives everything. Dragging a table re-routes its lines;
 * dragging from the dot beside a column to another table makes a reference and
 * matches the type; each edit rewrites the SQL, re-runs the checks and can be
 * undone. Line ends follow crow’s foot rules: a fork is many, two bars are
 * exactly one, a ring means there may be none.
 *
 * Responsive contract:
 * - >=1000px: canvas and panel side by side.
 * - <1000px: the panel opens in an end Drawer from a bar under the canvas.
 * - On a canvas under 640px tables get narrower and start in two columns.
 *
 * Container policy: tables are boxes because the canvas is spatial. Nothing
 * else is.
 *
 * Color policy: tokens plus one berry for the selected table and its lines.
 * Problems use amber and name the fix.
 *
 * Fixture policy: a small film festival; ids for new items come from a counter.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, CopyIcon, LayoutGridIcon, MaximizeIcon, MinusIcon, PlusIcon, RedoIcon, Trash2Icon, UndoIcon, XIcon} from 'lucide-react';

// ============= SCHEMA =============

type ColumnType = 'uuid' | 'text' | 'integer' | 'numeric' | 'boolean' | 'date' | 'timestamp';

interface Column {
  id: string;
  name: string;
  type: ColumnType;
  isKey?: boolean;
  isOptional?: boolean;
  /** Id of the column this one points to. */
  ref?: string;
}

interface Table {
  id: string;
  name: string;
  x: number;
  y: number;
  columns: Column[];
}

const START: Table[] = [
  {
    id: 'films',
    name: 'films',
    x: 0,
    y: 0,
    columns: [
      {id: 'films.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'films.title', name: 'title', type: 'text'},
      {id: 'films.director', name: 'director', type: 'text'},
      {id: 'films.runtime', name: 'runtime_min', type: 'integer'},
      {id: 'films.released', name: 'released_on', type: 'date', isOptional: true},
    ],
  },
  {
    id: 'screenings',
    name: 'screenings',
    x: 0,
    y: 0,
    columns: [
      {id: 'screenings.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'screenings.film', name: 'film_id', type: 'uuid', ref: 'films.id'},
      {id: 'screenings.venue', name: 'venue_id', type: 'uuid', ref: 'venues.id'},
      {id: 'screenings.starts', name: 'starts_at', type: 'timestamp'},
      {id: 'screenings.price', name: 'price', type: 'numeric'},
    ],
  },
  {
    id: 'venues',
    name: 'venues',
    x: 0,
    y: 0,
    columns: [
      {id: 'venues.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'venues.name', name: 'name', type: 'text'},
      {id: 'venues.seats', name: 'seats', type: 'integer'},
      {id: 'venues.ramp', name: 'has_ramp', type: 'boolean'},
    ],
  },
  {
    id: 'reviews',
    name: 'reviews',
    x: 0,
    y: 0,
    columns: [
      {id: 'reviews.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'reviews.film', name: 'film_id', type: 'uuid', ref: 'films.id'},
      {id: 'reviews.guest', name: 'guest_id', type: 'uuid', isOptional: true, ref: 'guests.id'},
      {id: 'reviews.stars', name: 'stars', type: 'integer'},
      {id: 'reviews.body', name: 'body', type: 'text', isOptional: true},
    ],
  },
  {
    id: 'guests',
    name: 'guests',
    x: 0,
    y: 0,
    columns: [
      {id: 'guests.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'guests.email', name: 'email', type: 'text'},
      {id: 'guests.name', name: 'full_name', type: 'text', isOptional: true},
    ],
  },
  {
    id: 'tickets',
    name: 'tickets',
    x: 0,
    y: 0,
    columns: [
      {id: 'tickets.id', name: 'id', type: 'uuid', isKey: true},
      {id: 'tickets.screening', name: 'screening_id', type: 'uuid', ref: 'screenings.id'},
      {id: 'tickets.guest', name: 'guest_id', type: 'text', ref: 'guests.id'},
      {id: 'tickets.seat', name: 'seat', type: 'text', isOptional: true},
      {id: 'tickets.bought', name: 'bought_at', type: 'timestamp'},
    ],
  },
];

const WIDE: Record<string, [number, number]> = {films: [0, 0], screenings: [360, 44], venues: [720, 0], reviews: [0, 330], guests: [360, 396], tickets: [720, 306]};
const NARROW: Record<string, [number, number]> = {films: [0, 0], screenings: [220, 26], reviews: [0, 214], venues: [220, 240], guests: [0, 428], tickets: [220, 420]};

function tidy(tables: Table[], isTight: boolean): Table[] {
  const spots = isTight ? NARROW : WIDE;
  let extra = 0;
  return tables.map(table => {
    const spot = spots[table.id];
    if (spot) return {...table, x: spot[0], y: spot[1]};
    const place = extra++;
    const across = isTight ? 2 : 3;
    return {...table, x: (place % across) * (isTight ? 220 : 360), y: (isTight ? 640 : 560) + Math.floor(place / across) * 210};
  });
}

const HEAD = 36;
const ROW = 28;
const heightOf = (table: Table) => HEAD + table.columns.length * ROW + 5;

interface Found {
  table: Table;
  column: Column;
  index: number;
}

function findColumn(tables: Table[], id: string | undefined): Found | null {
  if (!id) return null;
  for (const table of tables) {
    const index = table.columns.findIndex(column => column.id === id);
    if (index >= 0) return {table, column: table.columns[index], index};
  }
  return null;
}

// ============= CHECKS =============

interface Problem {
  id: string;
  tableId: string;
  columnId?: string;
  text: string;
  fix?: {label: string; apply: (tables: Table[]) => Table[]};
}

function patchColumn(tables: Table[], id: string, change: Partial<Column>): Table[] {
  return tables.map(table => ({...table, columns: table.columns.map(column => (column.id === id ? {...column, ...change} : column))}));
}

function problemsOf(tables: Table[]): Problem[] {
  const found: Problem[] = [];
  const names = new Set<string>();
  for (const table of tables) {
    const title = table.name || 'A table';
    if (table.name.trim() === '') found.push({id: \`\${table.id}-name\`, tableId: table.id, text: 'A table has no name.'});
    else if (names.has(table.name)) found.push({id: \`\${table.id}-twice\`, tableId: table.id, text: \`Two tables are called \${table.name}.\`});
    names.add(table.name);
    if (!table.columns.some(column => column.isKey)) {
      found.push({id: \`\${table.id}-key\`, tableId: table.id, text: \`\${title} has no primary key.\`});
    }
    const seen = new Set<string>();
    for (const column of table.columns) {
      if (column.name.trim() === '') found.push({id: \`\${column.id}-name\`, tableId: table.id, columnId: column.id, text: \`A column in \${title} has no name.\`});
      else if (seen.has(column.name)) found.push({id: \`\${column.id}-twice\`, tableId: table.id, columnId: column.id, text: \`\${title} has two columns called \${column.name}.\`});
      seen.add(column.name);
      const target = findColumn(tables, column.ref);
      if (target && target.column.type !== column.type) {
        found.push({
          id: \`\${column.id}-type\`,
          tableId: table.id,
          columnId: column.id,
          text: \`\${title}.\${column.name} is \${column.type}, but \${target.table.name}.\${target.column.name} is \${target.column.type}.\`,
          fix: {label: \`Make it \${target.column.type}\`, apply: list => patchColumn(list, column.id, {type: target.column.type})},
        });
      }
    }
  }
  return found;
}

// ============= SQL =============

type Dialect = 'postgres' | 'mysql' | 'sqlite';

const TYPE_SQL: Record<Dialect, Record<ColumnType, string>> = {
  postgres: {uuid: 'uuid', text: 'text', integer: 'integer', numeric: 'numeric(10, 2)', boolean: 'boolean', date: 'date', timestamp: 'timestamptz'},
  mysql: {uuid: 'char(36)', text: 'varchar(255)', integer: 'int', numeric: 'decimal(10, 2)', boolean: 'boolean', date: 'date', timestamp: 'datetime'},
  sqlite: {uuid: 'text', text: 'text', integer: 'integer', numeric: 'numeric', boolean: 'integer', date: 'text', timestamp: 'text'},
};

interface SqlLine {
  tableId: string;
  text: string;
}

/** Tables that others point to come first; a loop is closed with alter table. */
function sqlOf(tables: Table[], dialect: Dialect): SqlLine[] {
  const ordered: Table[] = [];
  const visit = (table: Table, trail: string[]) => {
    if (ordered.includes(table) || trail.includes(table.id)) return;
    for (const column of table.columns) {
      const target = findColumn(tables, column.ref);
      if (target) visit(target.table, [...trail, table.id]);
    }
    ordered.push(table);
  };
  tables.forEach(table => visit(table, []));

  const lines: SqlLine[] = [];
  const later: SqlLine[] = [];
  const made = new Set<string>();
  for (const table of ordered) {
    const name = table.name || 'unnamed';
    made.add(table.id);
    const keys = table.columns.filter(column => column.isKey);
    const parts = table.columns.map(column => {
      const words = [column.name || 'unnamed', TYPE_SQL[dialect][column.type]];
      if (column.isKey && keys.length === 1) words.push('primary key');
      else if (!column.isOptional) words.push('not null');
      const target = findColumn(tables, column.ref);
      if (target) {
        const tail = \`references \${target.table.name} (\${target.column.name})\`;
        if (made.has(target.table.id) && dialect !== 'mysql') words.push(\`\\n    \${tail}\`);
        else later.push({tableId: table.id, text: \`alter table \${name}\`}, {tableId: table.id, text: \`  add foreign key (\${column.name})\`}, {tableId: table.id, text: \`  \${tail};\`});
      }
      return words.join(' ').replace(' \\n', '\\n');
    });
    if (keys.length > 1) parts.push(\`primary key (\${keys.map(key => key.name).join(', ')})\`);
    if (lines.length > 0) lines.push({tableId: '', text: ''});
    lines.push({tableId: table.id, text: \`create table \${name} (\`});
    parts.forEach((part, i) => \`  \${part}\${i < parts.length - 1 ? ',' : ''}\`.split('\\n').forEach(text => lines.push({tableId: table.id, text})));
    lines.push({tableId: table.id, text: ');'});
  }
  return later.length > 0 ? [...lines, {tableId: '', text: ''}, ...later] : lines;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#A61F62, #FF9DC7)',
  '--color-text-accent': 'light-dark(#A61F62, #FF9DC7)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3D0720)',
  '--color-accent-muted': 'light-dark(rgba(166, 31, 98, 0.08), rgba(255, 157, 199, 0.13))',
  '--color-background-body': 'light-dark(#FFFFFF, #151214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #151214)',
  '--color-text-secondary': 'light-dark(#655B61, #ADA3A9)',
  '--sd-canvas': 'light-dark(#F7F4F6, #0D0B0C)',
  '--sd-dot': 'light-dark(#DDD5DA, #2C2629)',
  '--sd-table': 'light-dark(#FFFFFF, #1D191B)',
  '--sd-edge': 'light-dark(#D3C9CF, #453C41)',
  '--sd-line': 'light-dark(#97898F, #7C7076)',
  '--sd-key': 'light-dark(#9A6A00, #EDC253)',
  '--sd-warn': 'light-dark(#96590A, #F0B55F)',
  '--sd-warn-wash': 'light-dark(#FFF6E6, #2E2415)',
  '--sd-code': 'light-dark(#FAF8F9, #100E0F)',
} as CSSProperties;

const NARROW_PAGE = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 640px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', gap: 6, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},

  // ---- canvas ----
  work: {display: 'flex', flexDirection: 'column', height: '100%'},
  stage: {position: 'relative', flexGrow: 1, minHeight: 0, overflow: 'hidden', backgroundColor: 'var(--sd-canvas)', cursor: 'grab', touchAction: 'none', userSelect: 'none'},
  stageBusy: {cursor: 'grabbing'},
  dots: (size: string, position: string) => ({
    position: 'absolute',
    inset: 0,
    backgroundImage: 'radial-gradient(circle, var(--sd-dot) 1px, transparent 1.2px)',
    backgroundSize: size,
    backgroundPosition: position,
    pointerEvents: 'none',
  }),
  world: (transform: string) => ({position: 'absolute', top: 0, left: 0, width: 0, height: 0, transform, transformOrigin: '0 0'}),
  lines: {position: 'absolute', top: 0, left: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none'},
  place: (left: number, top: number, width: number) => ({position: 'absolute', left, top, width}),
  table: {borderRadius: 10, backgroundColor: 'var(--sd-table)', boxShadow: '0 0 0 1px var(--sd-edge), 0 2px 6px rgba(0, 0, 0, 0.05)'},
  tableOn: {boxShadow: '0 0 0 2px var(--color-accent), 0 6px 20px rgba(0, 0, 0, 0.12)', zIndex: 2},
  tableHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    width: '100%',
    height: HEAD,
    boxSizing: 'border-box',
    paddingInline: 12,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    borderStartStartRadius: 10,
    borderStartEndRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'grab',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  grow: {flexGrow: 1},
  rowWrap: {position: 'relative'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    width: '100%',
    height: ROW,
    boxSizing: 'border-box',
    paddingInlineStart: 10,
    paddingInlineEnd: 12,
    borderWidth: 0,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}, fontWeight: 600},
  rowBad: {color: 'var(--sd-warn)'},
  rowType: {marginInlineStart: 'auto', fontSize: 12, fontWeight: 400, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  dot: {
    position: 'absolute',
    insetInlineEnd: -9,
    top: 5,
    width: 18,
    height: 18,
    borderRadius: '50%',
    cursor: 'crosshair',
    touchAction: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: {default: 0, ':hover': 1},
    zIndex: 3,
  },
  dotOn: {opacity: 1},
  dotInk: {width: 9, height: 9, borderRadius: '50%', boxSizing: 'border-box', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-accent)', backgroundColor: 'var(--sd-table)'},
  zoom: {
    position: 'absolute',
    insetInlineStart: 16,
    bottom: 16,
    display: 'flex',
    alignItems: 'center',
    padding: 3,
    borderRadius: 11,
    backgroundColor: 'var(--sd-table)',
    boxShadow: '0 0 0 1px var(--sd-edge)',
    cursor: 'default',
  },
  zoomWord: {width: 46, textAlign: 'center', fontSize: 13, lineHeight: '18px'},
  notice: {position: 'absolute', insetInlineEnd: 16, bottom: 16, maxWidth: 'calc(100% - 220px)', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', textAlign: 'end', pointerEvents: 'none', display: {default: 'block', [PHONE]: 'none'}},
  dock: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 16, paddingBlock: 10, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  dockWord: {flexGrow: 1, minWidth: 0, fontSize: 14, lineHeight: '20px', color: 'var(--sd-warn)'},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  editor: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflowY: 'auto', paddingBlock: 16},
  pad: {paddingInline: {default: 20, [PHONE]: 16}},
  problems: {margin: 0, padding: 0, marginBlockEnd: 16, listStyle: 'none', marginInline: {default: 20, [PHONE]: 16}, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--sd-warn-wash)'},
  problem: {display: 'flex', alignItems: 'center', gap: 10, paddingInlineStart: 14, paddingInlineEnd: 8, paddingBlock: 8},
  fixed: {flexShrink: 0},
  problemText: {
    flexGrow: 1,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--sd-warn)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    textWrap: 'pretty',
    cursor: 'pointer',
    borderRadius: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  panelTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: 12},
  panelTitle: {fontSize: 18, lineHeight: '26px', letterSpacing: '-0.01em'},
  nameRow: {display: 'flex', alignItems: 'flex-end', gap: 4, marginBlockEnd: 12},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  field: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  fieldOpen: {backgroundColor: 'var(--color-accent-muted)'},
  fieldHead: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 36,
    paddingInline: {default: 20, [PHONE]: 16},
    paddingBlock: 6,
    borderWidth: 0,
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
  soft: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 600},
  form: {display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 12, paddingInline: {default: 20, [PHONE]: 16}, paddingBlockStart: 4, paddingBlockEnd: 14},
  full: {gridColumn: '1 / -1'},
  switches: {gridColumn: '1 / -1', display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 18, rowGap: 8},
  push: {marginInlineStart: 'auto'},
  add: {paddingBlockStart: 8, paddingInline: {default: 10, [PHONE]: 6}, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sql: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, display: 'flex', flexDirection: 'column', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--sd-code)'},
  sqlBar: {display: 'flex', alignItems: 'center', gap: 4, paddingInlineStart: {default: 20, [PHONE]: 16}, paddingInlineEnd: 12, paddingBlock: 8},
  sqlTitle: {fontSize: 15, lineHeight: '20px', marginInlineEnd: 'auto'},
  code: {flexGrow: 1, minHeight: 0, overflow: 'auto', margin: 0, paddingBlockEnd: 16, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '20px'},
  codeInner: {width: 'max-content', minWidth: '100%'},
  codeLine: {display: 'block', minHeight: 20, paddingInline: {default: 20, [PHONE]: 16}, whiteSpace: 'pre'},
  codeOn: {backgroundColor: 'var(--color-accent-muted)'},
  keyword: {color: 'var(--color-text-accent)'},
  hint: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
});

// ============= GLYPHS =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="7" width="7" height="7" rx="1.800" />
        <path d="M13 10.500h2.500a2 2 0 0 1 2 2V15M17.500 15v6M17.500 16.500 14 21M17.500 16.500 21 21" />
      </g>
    </svg>
  );
}

function ColumnGlyph({column}: {column: Column}) {
  if (column.isKey) {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--sd-key)" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Primary key" style={{flexShrink: 0}}>
        <circle cx="4.500" cy="9.500" r="2.800" />
        <path d="M6.600 7.400 12 2M9.800 4.200l1.900 1.900" />
      </svg>
    );
  }
  if (column.ref) {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Reference" style={{flexShrink: 0}}>
        <path d="M2.500 3v4.500a2 2 0 0 0 2 2h7M8.800 6.500l3 3-3 3" />
      </svg>
    );
  }
  return <span style={{width: 14, flexShrink: 0}} />;
}

// ============= LINES =============

interface Wire {
  id: string;
  d: string;
  many: string;
  one: string;
  ring: [number, number] | null;
  isOn: boolean;
}

/** A path of right angles with rounded corners. */
function elbow(points: [number, number][]): string {
  const radius = 9;
  let d = \`M\${points[0][0]} \${points[0][1]}\`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1];
    const [x, y] = points[i];
    const [x1, y1] = points[i + 1];
    const before = Math.min(radius, Math.hypot(x - x0, y - y0) / 2);
    const after = Math.min(radius, Math.hypot(x1 - x, y1 - y) / 2);
    d += \`L\${x - Math.sign(x - x0) * before} \${y - Math.sign(y - y0) * before}Q\${x} \${y} \${x + Math.sign(x1 - x) * after} \${y + Math.sign(y1 - y) * after}\`;
  }
  const last = points[points.length - 1];
  return \`\${d}L\${last[0]} \${last[1]}\`;
}

function wiresOf(tables: Table[], width: number, selectedId: string | null): Wire[] {
  const middle = tables.reduce((sum, table) => sum + table.x + width / 2, 0) / Math.max(1, tables.length);
  const wires: Wire[] = [];
  // Lines that turn in the same corridor each get their own lane.
  const lanes = new Map<number, number>();
  for (const table of tables) {
    table.columns.forEach((column, index) => {
      const target = findColumn(tables, column.ref);
      if (!target) return;
      const y1 = table.y + HEAD + index * ROW + ROW / 2;
      const y2 = target.table.y + HEAD + target.index * ROW + ROW / 2;
      const gap = 26;
      const isLeftOf = table.x + width + 34 <= target.table.x;
      const isRightOf = target.table.x + width + 34 <= table.x;
      // Side of each table the line leaves from: 1 is right, -1 is left.
      const out = isLeftOf ? 1 : isRightOf ? -1 : table.x + width / 2 < middle ? -1 : 1;
      const into = isLeftOf || isRightOf ? -out : out;
      const x1 = table.x + (out === 1 ? width : 0);
      const x2 = target.table.x + (into === 1 ? width : 0);
      const isAcross = isLeftOf || isRightOf;
      const base = isAcross ? (x1 + x2) / 2 : out === 1 ? Math.max(x1, x2) + gap : Math.min(x1, x2) - gap;
      const corridor = Math.round(base / 60);
      const lane = lanes.get(corridor) ?? 0;
      lanes.set(corridor, lane + 1);
      const room = isAcross ? Math.max(0, Math.abs(x2 - x1) / 2 - 16) : 30;
      const shift = isAcross ? [0, 1, -1, 2, -2][lane % 5] * 12 : out * (lane % 3) * 11;
      const turn = base + Math.sign(shift) * Math.min(room, Math.abs(shift));
      const points: [number, number][] = [[x1, y1], [turn, y1], [turn, y2], [x2, y2]];
      wires.push({
        id: column.id,
        d: elbow(points),
        many: \`M\${x1} \${y1 - 6}L\${x1 + out * 11} \${y1}L\${x1} \${y1 + 6}\`,
        one: column.isOptional ? \`M\${x2 + into * 7} \${y2 - 6}v12\` : \`M\${x2 + into * 7} \${y2 - 6}v12M\${x2 + into * 11} \${y2 - 6}v12\`,
        ring: column.isOptional ? [x2 + into * 14, y2] : null,
        isOn: selectedId !== null && (table.id === selectedId || target.table.id === selectedId),
      });
    });
  }
  return wires.sort((a, b) => Number(a.isOn) - Number(b.isOn));
}

// ============= PANEL =============

const TYPES: ColumnType[] = ['uuid', 'text', 'integer', 'numeric', 'boolean', 'date', 'timestamp'];
const DIALECTS: {value: Dialect; label: string}[] = [
  {value: 'postgres', label: 'Postgres'},
  {value: 'mysql', label: 'MySQL'},
  {value: 'sqlite', label: 'SQLite'},
];
const SQL_WORDS = /\\b(create table|alter table|add foreign key|primary key|not null|references)\\b/;

function SqlView({tables, selectedId, isShown}: {tables: Table[]; selectedId: string | null; isShown: boolean}) {
  const [dialect, setDialect] = useState<Dialect>('postgres');
  const [copied, setCopied] = useState('');
  const scroller = useRef<HTMLPreElement>(null);
  const lines = sqlOf(tables, dialect);
  const text = lines.map(line => line.text).join('\\n');
  const firstLine = lines.findIndex(line => line.tableId === selectedId);

  useEffect(() => {
    if (firstLine >= 0 && scroller.current) scroller.current.scrollTop = Math.max(0, firstLine * 20 - 8);
  }, [firstLine, selectedId, isShown]);

  return (
    <section {...stylex.props(s.sql)}>
      <div {...stylex.props(s.sqlBar)}>
        <Heading level={3} xstyle={s.sqlTitle}>
          SQL
        </Heading>
        <Selector label="Database" isLabelHidden variant="ghost" size="sm" options={DIALECTS} value={dialect} onChange={value => setDialect(value as Dialect)} />
        <IconButton
          label={copied === text ? 'Copied' : 'Copy SQL'}
          size="sm"
          variant="ghost"
          icon={<Icon icon={copied === text ? CheckIcon : CopyIcon} size="sm" />}
          onClick={() => {
            void navigator.clipboard?.writeText(text).catch(() => undefined);
            setCopied(text);
          }}
        />
      </div>
      <pre ref={scroller} tabIndex={0} aria-label="SQL for the schema" {...stylex.props(s.code)}>
        <code {...stylex.props(s.codeInner)} style={{display: 'block'}}>
          {lines.map((line, i) => (
            <span key={i} {...stylex.props(s.codeLine, line.tableId !== '' && line.tableId === selectedId && s.codeOn)}>
              {line.text.split(SQL_WORDS).map((part, n) => (
                <span key={n} {...stylex.props(n % 2 === 1 && s.keyword)}>
                  {part}
                </span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}

interface TableEditorProps {
  tables: Table[];
  table: Table;
  columnId: string | null;
  onColumn: (id: string | null) => void;
  onTables: (tables: Table[]) => void;
  onAddColumn: () => void;
  onRemoveTable: () => void;
}

function TableEditor({tables, table, columnId, onColumn, onTables, onAddColumn, onRemoveTable}: TableEditorProps) {
  const patch = (id: string, change: Partial<Column>) => onTables(patchColumn(tables, id, change));
  const keys = tables.flatMap(other => (other.id === table.id ? [] : other.columns.filter(column => column.isKey).map(column => ({value: column.id, label: \`\${other.name}.\${column.name}\`}))));
  return (
    <>
      <div {...stylex.props(s.nameRow, s.pad)}>
        <TextInput label="Table name" width="100%" value={table.name} onChange={name => onTables(tables.map(other => (other.id === table.id ? {...other, name} : other)))} />
        <IconButton label={\`Delete \${table.name}\`} variant="ghost" icon={<Icon icon={Trash2Icon} size="sm" color="secondary" />} onClick={onRemoveTable} />
      </div>
      <ul {...stylex.props(s.list)}>
        {table.columns.map(column => {
          const isOpen = column.id === columnId;
          const target = findColumn(tables, column.ref);
          return (
            <li key={column.id} {...stylex.props(s.field, isOpen && s.fieldOpen)}>
              <button type="button" aria-expanded={isOpen} onClick={() => onColumn(isOpen ? null : column.id)} {...stylex.props(s.fieldHead)}>
                <ColumnGlyph column={column} />
                <span {...stylex.props(s.clip)}>
                  <span {...stylex.props(isOpen && s.strong)}>{column.name || 'unnamed'}</span>
                  {target && <span {...stylex.props(s.soft)}> to {target.table.name}</span>}
                </span>
                <span {...stylex.props(s.soft)}>
                  {column.type}
                  {column.isOptional && ', optional'}
                </span>
              </button>
              {isOpen && (
                <div {...stylex.props(s.form)}>
                  <TextInput label="Name" size="sm" value={column.name} onChange={name => patch(column.id, {name: name.toLowerCase().replace(/[^a-z0-9_]+/g, '_')})} />
                  <Selector label="Type" size="sm" value={column.type} options={TYPES} onChange={type => patch(column.id, {type: type as ColumnType})} />
                  <div {...stylex.props(s.full)}>
                    <Selector
                      label="Points to"
                      size="sm"
                      value={column.ref ?? 'none'}
                      options={[{value: 'none', label: 'Nothing'}, ...keys]}
                      onChange={value => {
                        const next = findColumn(tables, value);
                        patch(column.id, next ? {ref: next.column.id, type: next.column.type} : {ref: undefined});
                      }}
                    />
                  </div>
                  <div {...stylex.props(s.switches)}>
                    <Switch label="Primary key" size="sm" value={column.isKey === true} onChange={isKey => patch(column.id, {isKey, isOptional: isKey ? false : column.isOptional})} />
                    <Switch label="Optional" size="sm" value={column.isOptional === true} isDisabled={column.isKey === true} onChange={isOptional => patch(column.id, {isOptional})} />
                    <span {...stylex.props(s.push)}>
                      <IconButton
                        label={\`Delete \${column.name}\`}
                        size="sm"
                        variant="ghost"
                        icon={<Icon icon={Trash2Icon} size="sm" color="secondary" />}
                        onClick={() => {
                          onColumn(null);
                          onTables(
                            tables.map(other => ({
                              ...other,
                              columns: other.columns.filter(one => one.id !== column.id).map(one => (one.ref === column.id ? {...one, ref: undefined} : one)),
                            })),
                          );
                        }}
                      />
                    </span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div {...stylex.props(s.add)}>
        <Button label="Add column" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={onAddColumn} />
      </div>
    </>
  );
}

// ============= PAGE =============

interface View {
  x: number;
  y: number;
  zoom: number;
}

type Drag =
  | {kind: 'pan'; startX: number; startY: number; view: View}
  | {kind: 'table'; id: string; startX: number; startY: number; x: number; y: number; before: Table[]; hasMoved: boolean}
  | {kind: 'link'; from: string};

function fitView(tables: Table[], cardWidth: number, width: number, height: number): View {
  if (tables.length === 0) return {x: width / 2, y: height / 2, zoom: 1};
  // Lines that loop beside a table need the extra room.
  const side = cardWidth < 200 ? 46 : 62;
  const left = Math.min(...tables.map(table => table.x)) - side;
  const right = Math.max(...tables.map(table => table.x + cardWidth)) + side;
  const top = Math.min(...tables.map(table => table.y));
  const bottom = Math.max(...tables.map(table => table.y + heightOf(table)));
  const zoom = Math.min(1.1, Math.max(0.4, Math.min(width / (right - left), (height - 116) / (bottom - top))));
  return {zoom, x: (width - (left + right) * zoom) / 2, y: (height - 44 - (top + bottom) * zoom) / 2};
}

const START_TABLES = tidy(START, false);

export default function SchemaDesignerErd() {
  const isWide = !useMediaQuery(NARROW_PAGE.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [tables, setTables] = useState(START_TABLES);
  const [past, setPast] = useState<Table[][]>([]);
  const [future, setFuture] = useState<Table[][]>([]);
  const [tableId, setTableId] = useState<string | null>('tickets');
  const [columnId, setColumnId] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [serial, setSerial] = useState(1);
  const [view, setView] = useState<View>({x: 0, y: 0, zoom: 1});
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [linkEnd, setLinkEnd] = useState<{x: number; y: number} | null>(null);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const hasFitted = useRef(false);
  const attachStage = useCallback((element: HTMLDivElement | null) => setStage(element), []);

  const isTight = size !== null && size.width < 640;
  const cardWidth = isTight ? 180 : 216;
  const selected = tables.find(table => table.id === tableId) ?? null;
  const problems = problemsOf(tables);

  // The first measurement picks the starting layout and frames it.
  useEffect(() => {
    if (!stage) return;
    const observer = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      setSize({width, height});
      if (!hasFitted.current && width > 0) {
        hasFitted.current = true;
        const isSmall = width < 640;
        const next = tidy(START, isSmall);
        setTables(next);
        setView(fitView(next, isSmall ? 180 : 216, width, height));
      }
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stage]);

  // React listens to wheel passively, and this one has to stop the page zooming.
  useEffect(() => {
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = stage.getBoundingClientRect();
      const px = event.clientX - box.left;
      const py = event.clientY - box.top;
      setView(now => {
        if (!event.ctrlKey && !event.metaKey) return {...now, x: now.x - event.deltaX, y: now.y - event.deltaY};
        const zoom = Math.min(2, Math.max(0.3, now.zoom * Math.exp(-event.deltaY * 0.004)));
        return {zoom, x: px - ((px - now.x) * zoom) / now.zoom, y: py - ((py - now.y) * zoom) / now.zoom};
      });
    };
    stage.addEventListener('wheel', onWheel, {passive: false});
    return () => stage.removeEventListener('wheel', onWheel);
  }, [stage]);

  const commit = (next: Table[], before: Table[] = tables) => {
    setPast(list => [...list.slice(-39), before]);
    setFuture([]);
    setTables(next);
  };
  const undo = () => {
    if (past.length === 0) return;
    setFuture([tables, ...future]);
    setTables(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const redo = () => {
    if (future.length === 0) return;
    setPast([...past, tables]);
    setTables(future[0]);
    setFuture(future.slice(1));
  };

  const pick = (id: string | null, column: string | null = null) => {
    setTableId(id);
    setColumnId(column);
  };
  const zoomBy = (factor: number) => {
    if (!size) return;
    setView(now => {
      const zoom = Math.min(2, Math.max(0.3, now.zoom * factor));
      const cx = size.width / 2;
      const cy = size.height / 2;
      return {zoom, x: cx - ((cx - now.x) * zoom) / now.zoom, y: cy - ((cy - now.y) * zoom) / now.zoom};
    });
  };
  const toWorld = (event: PointerEvent) => {
    const box = stage!.getBoundingClientRect();
    return {x: (event.clientX - box.left - view.x) / view.zoom, y: (event.clientY - box.top - view.y) / view.zoom};
  };

  const beginDrag = (event: PointerEvent, next: Drag) => {
    if (event.button !== 0 || !stage) return;
    event.stopPropagation();
    stage.setPointerCapture(event.pointerId);
    setDrag(next);
  };
  const moveDrag = (event: PointerEvent) => {
    if (!drag) return;
    if (drag.kind === 'pan') setView({...drag.view, x: drag.view.x + event.clientX - drag.startX, y: drag.view.y + event.clientY - drag.startY});
    if (drag.kind === 'link') setLinkEnd(toWorld(event));
    if (drag.kind === 'table') {
      const dx = (event.clientX - drag.startX) / view.zoom;
      const dy = (event.clientY - drag.startY) / view.zoom;
      if (!drag.hasMoved && Math.hypot(dx, dy) < 3) return;
      if (!drag.hasMoved) setDrag({...drag, hasMoved: true});
      setTables(list => list.map(table => (table.id === drag.id ? {...table, x: Math.round((drag.x + dx) / 4) * 4, y: Math.round((drag.y + dy) / 4) * 4} : table)));
    }
  };
  const endDrag = (event: PointerEvent) => {
    if (!drag) return;
    if (drag.kind === 'pan' && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 3) pick(null);
    if (drag.kind === 'table' && drag.hasMoved) {
      setPast(list => [...list.slice(-39), drag.before]);
      setFuture([]);
    }
    if (drag.kind === 'link') {
      const point = toWorld(event);
      const over = tables.find(table => point.x >= table.x && point.x <= table.x + cardWidth && point.y >= table.y && point.y <= table.y + heightOf(table));
      const from = findColumn(tables, drag.from);
      const key = over?.columns.find(column => column.isKey);
      if (over && key && from && over.id !== from.table.id) {
        commit(patchColumn(tables, drag.from, {ref: key.id, type: key.type}));
        pick(from.table.id, drag.from);
      }
      setLinkEnd(null);
    }
    setDrag(null);
  };

  const addTable = () => {
    const id = \`table-\${serial}\`;
    const center = size ? {x: (size.width / 2 - view.x) / view.zoom, y: (size.height / 2 - view.y) / view.zoom} : {x: 0, y: 0};
    const names = new Set(tables.map(table => table.name));
    let name = 'new_table';
    for (let n = 2; names.has(name); n++) name = \`new_table_\${n}\`;
    commit([...tables, {id, name, x: Math.round(center.x - cardWidth / 2), y: Math.round(center.y - 50), columns: [{id: \`\${id}.id\`, name: 'id', type: 'uuid', isKey: true}]}]);
    setSerial(serial + 1);
    pick(id);
  };
  const addColumn = () => {
    if (!selected) return;
    const id = \`column-\${serial}\`;
    const names = new Set(selected.columns.map(column => column.name));
    let name = 'new_column';
    for (let n = 2; names.has(name); n++) name = \`new_column_\${n}\`;
    commit(tables.map(table => (table.id === selected.id ? {...table, columns: [...table.columns, {id, name, type: 'text' as const}]} : table)));
    setSerial(serial + 1);
    setColumnId(id);
  };
  const removeTable = () => {
    if (!selected) return;
    const gone = new Set(selected.columns.map(column => column.id));
    commit(tables.filter(table => table.id !== selected.id).map(table => ({...table, columns: table.columns.map(column => (column.ref && gone.has(column.ref) ? {...column, ref: undefined} : column))})));
    pick(null);
    setIsPanelOpen(false);
  };
  const nudgeTable = (event: KeyboardEvent, table: Table) => {
    const step = event.shiftKey ? 40 : 8;
    const move = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]}[event.key];
    if (!move) return;
    event.preventDefault();
    commit(tables.map(other => (other.id === table.id ? {...other, x: other.x + move[0], y: other.y + move[1]} : other)));
  };

  const wires = wiresOf(tables, cardWidth, tableId);
  const linkFrom = drag?.kind === 'link' ? findColumn(tables, drag.from) : null;
  const badColumns = new Set(problems.map(problem => problem.columnId));
  const badTables = new Set(problems.map(problem => problem.tableId));

  const panel = (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.editor)}>
        {!isWide && (
          <div {...stylex.props(s.panelTop, s.pad)}>
            <Heading level={2} xstyle={s.panelTitle}>
              {selected ? 'Edit table' : 'Schema'}
            </Heading>
            <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setIsPanelOpen(false)} />
          </div>
        )}
        {problems.length > 0 && (
          <ul {...stylex.props(s.problems)} aria-label="Problems">
            {problems.map(problem => (
              <li key={problem.id} {...stylex.props(s.problem)}>
                <button type="button" onClick={() => pick(problem.tableId, problem.columnId ?? null)} {...stylex.props(s.problemText)}>
                  {problem.text}
                </button>
                {problem.fix && (
                  <span {...stylex.props(s.fixed)}>
                    <Button label={problem.fix.label} size="sm" variant="secondary" onClick={() => commit(problem.fix!.apply(tables))} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {selected ? (
          <TableEditor tables={tables} table={selected} columnId={columnId} onColumn={setColumnId} onTables={next => commit(next)} onAddColumn={addColumn} onRemoveTable={removeTable} />
        ) : (
          <p {...stylex.props(s.hint, s.pad)}>Pick a table to edit its columns. To point one table at another, drag the dot beside a column onto the table it belongs to.</p>
        )}
      </div>
      <SqlView tables={tables} selectedId={tableId} isShown={isWide || isPanelOpen} />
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
                  Film festival
                </Heading>
              </div>
              <IconButton label="Undo" variant="ghost" isDisabled={past.length === 0} icon={<Icon icon={UndoIcon} size="sm" />} onClick={undo} />
              <IconButton label="Redo" variant="ghost" isDisabled={future.length === 0} icon={<Icon icon={RedoIcon} size="sm" />} onClick={redo} />
              <IconButton
                label="Tidy up"
                variant="ghost"
                icon={<Icon icon={LayoutGridIcon} size="sm" />}
                onClick={() => {
                  const next = tidy(tables, isTight);
                  commit(next);
                  if (size) setView(fitView(next, cardWidth, size.width, size.height));
                }}
              />
              {isPhone ? (
                <IconButton label="Add table" variant="primary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={addTable} />
              ) : (
                <Button label="Add table" variant="primary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={addTable} />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Diagram">
            <div {...stylex.props(s.work)}>
              <div
                ref={attachStage}
                {...stylex.props(s.stage, drag !== null && drag.kind !== 'link' && s.stageBusy)}
                onPointerDown={event => beginDrag(event, {kind: 'pan', startX: event.clientX, startY: event.clientY, view})}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={() => {
                  setDrag(null);
                  setLinkEnd(null);
                }}>
                <div {...stylex.props(s.dots(\`\${24 * view.zoom}px \${24 * view.zoom}px\`, \`\${view.x}px \${view.y}px\`))} />
                {size && (
                  <div {...stylex.props(s.world(\`translate(\${view.x}px, \${view.y}px) scale(\${view.zoom})\`))}>
                    <svg {...stylex.props(s.lines)} aria-hidden="true">
                      {wires.map(wire => (
                        <g key={wire.id} fill="none" stroke={wire.isOn ? 'var(--color-accent)' : 'var(--sd-line)'} strokeWidth={wire.isOn ? 1.9 : 1.4} strokeLinejoin="round" strokeLinecap="round">
                          <path d={wire.d} />
                          <path d={wire.many} />
                          <path d={wire.one} />
                          {wire.ring && <circle cx={wire.ring[0]} cy={wire.ring[1]} r="4" fill="var(--sd-canvas)" />}
                        </g>
                      ))}
                    </svg>
                    {tables.map(table => {
                      const isOn = table.id === tableId;
                      return (
                        <div key={table.id} role="group" aria-label={table.name} {...stylex.props(s.table, s.place(table.x, table.y, cardWidth), isOn && s.tableOn)} onPointerDown={event => event.stopPropagation()}>
                          <button
                            type="button"
                            aria-pressed={isOn}
                            onClick={() => pick(table.id)}
                            onKeyDown={event => nudgeTable(event, table)}
                            onPointerDown={event => {
                              if (!isOn) pick(table.id);
                              beginDrag(event, {kind: 'table', id: table.id, startX: event.clientX, startY: event.clientY, x: table.x, y: table.y, before: tables, hasMoved: false});
                            }}
                            {...stylex.props(s.tableHead)}>
                            <span {...stylex.props(s.clip, s.grow)}>{table.name || 'unnamed'}</span>
                            {badTables.has(table.id) && (
                              <svg width="14" height="14" viewBox="0 0 14 14" role="img" aria-label="Has a problem" style={{flexShrink: 0}}>
                                <path d="M7 1.500 13 12H1z" fill="none" stroke="var(--sd-warn)" strokeWidth="1.500" strokeLinejoin="round" />
                                <path d="M7 5.500v2.800M7 10.200v.1" stroke="var(--sd-warn)" strokeWidth="1.500" strokeLinecap="round" />
                              </svg>
                            )}
                          </button>
                          {table.columns.map(column => (
                            <div key={column.id} {...stylex.props(s.rowWrap)}>
                              <button type="button" onClick={() => pick(table.id, column.id)} {...stylex.props(s.row, column.id === columnId && s.rowOn)}>
                                <ColumnGlyph column={column} />
                                <span {...stylex.props(s.clip)}>{column.name || 'unnamed'}</span>
                                <span {...stylex.props(s.rowType, badColumns.has(column.id) && s.rowBad)}>
                                  {column.type}
                                  {column.isOptional && '?'}
                                </span>
                              </button>
                              {!column.isKey && (
                                <span
                                  title="Drag to a table to point at it"
                                  onPointerDown={event => {
                                    pick(table.id, column.id);
                                    beginDrag(event, {kind: 'link', from: column.id});
                                  }}
                                  {...stylex.props(s.dot, column.id === columnId && s.dotOn)}>
                                  <span {...stylex.props(s.dotInk)} />
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                    {linkFrom && linkEnd && (
                      <svg {...stylex.props(s.lines)} style={{zIndex: 4}} aria-hidden="true">
                        <path d={\`M\${linkFrom.table.x + cardWidth} \${linkFrom.table.y + HEAD + linkFrom.index * ROW + ROW / 2}L\${linkEnd.x} \${linkEnd.y}\`} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
                        <circle cx={linkEnd.x} cy={linkEnd.y} r="4.500" fill="var(--color-accent)" />
                      </svg>
                    )}
                  </div>
                )}
                <div {...stylex.props(s.zoom)} onPointerDown={event => event.stopPropagation()}>
                  <IconButton label="Zoom out" size="sm" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => zoomBy(1 / 1.2)} />
                  <span {...stylex.props(s.zoomWord)}>{Math.round(view.zoom * 100)}%</span>
                  <IconButton label="Zoom in" size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => zoomBy(1.2)} />
                  <IconButton label="Fit on screen" size="sm" variant="ghost" icon={<Icon icon={MaximizeIcon} size="sm" />} onClick={() => size && setView(fitView(tables, cardWidth, size.width, size.height))} />
                </div>
              </div>
              {!isWide && (
                <div {...stylex.props(s.dock)}>
                  <span {...stylex.props(s.dockWord)}>{problems.length > 0 && \`\${problems.length} \${problems.length === 1 ? 'problem' : 'problems'}\`}</span>
                  <Button label={selected ? \`Edit \${selected.name}\` : 'Show SQL'} variant="secondary" onClick={() => setIsPanelOpen(true)} />
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={392} padding={0} isScrollable={false} label="Table and SQL">
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isWide && (
        <Drawer isOpen={isPanelOpen} onOpenChange={setIsPanelOpen} side="end" width={isPhone ? '100%' : 420} experimental={{isFullWidthOnMobile: true}} padding={0} label="Table and SQL">
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};