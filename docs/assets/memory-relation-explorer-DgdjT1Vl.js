var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Juno memory: what an assistant remembers about you, and how it connects.
 *
 * Frame: Layout height="fill". 56px header | 248px filter rail | graph over a
 * relations table | 360px detail for the selected memory.
 *
 * One set of filters drives everything: graph, table, counts and detail all
 * read the same visible memories and relations. Memory kind is carried by
 * shape as well as colour (circle, square, diamond) and relation kind by line
 * style (solid, dashed, dotted, arrowed), so neither depends on colour alone.
 *
 * Interaction contract:
 *   node, table name, neighbour   select that memory
 *   hover a table row             lights the relation in the graph
 *   subject chip                  filters to memories about that subject
 *   Trace                         finds the strongest route between two
 *                                 memories and draws it
 *   Forget                        removes a memory and its relations; undoable
 *
 * Responsive contract:
 *   >=1240px  rail | graph and table | detail
 *   >=900px   rail | graph and table; detail opens in a Drawer
 *   <900px    filters open in a Drawer too
 *   <640px    graph labels only the selected memory; the table becomes a
 *             list with each relation stacked
 *
 * Fixture policy: fixed memories, dates and layout.
 */

import {useLayoutEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  WaypointsIcon,
  XIcon,
} from 'lucide-react';

// ============= MEMORY =============

type Kind = 'fact' | 'event' | 'pattern';
type Relation = 'subject' | 'period' | 'similar' | 'led';

interface Memory {
  id: string;
  title: string;
  kind: Kind;
  /** ISO day the memory was last confirmed. */
  date: string;
  /** Conversations that support it. */
  sources: number;
  subjects: string[];
  body: string;
  /** Position in the graph, in percent. */
  x: number;
  y: number;
}

interface Edge {
  id: string;
  from: string;
  to: string;
  kind: Relation;
  weight: number;
  why: string;
}

const MEMORIES: Memory[] = [
  {
    id: 'trip',
    title: 'Portland trip, Sept 24 to 28',
    kind: 'event',
    date: '2026-08-03',
    sources: 6,
    subjects: ['Portland', 'Sarah'],
    body: 'You are going to Portland with Sarah in late September. You want one museum day and one hiking day. You have not decided whether to stay through the weekend.',
    x: 31,
    y: 47,
  },
  {
    id: 'sarah',
    title: 'Sarah flies in on the 24th',
    kind: 'fact',
    date: '2026-08-11',
    sources: 2,
    subjects: ['Sarah', 'Flights'],
    body: 'Sarah is travelling separately and lands at 4:20 PM on September 24. You offered to meet her at the airport.',
    x: 13,
    y: 21,
  },
  {
    id: 'birthday',
    title: 'Sarah’s birthday is March 14',
    kind: 'fact',
    date: '2026-02-27',
    sources: 3,
    subjects: ['Sarah'],
    body: 'You asked for gift ideas twice in late February and set a reminder for March 10. She likes ceramics and does not drink coffee.',
    x: 9,
    y: 57,
  },
  {
    id: 'hotel',
    title: 'Staying near Alberta Arts',
    kind: 'fact',
    date: '2026-08-05',
    sources: 2,
    subjects: ['Portland'],
    body: 'You booked four nights near the Alberta Arts District because it is walkable. Check-in is after 3 PM.',
    x: 32,
    y: 13,
  },
  {
    id: 'hike',
    title: 'Hiked the Wildwood Trail',
    kind: 'event',
    date: '2026-06-14',
    sources: 2,
    subjects: ['Portland', 'Hiking'],
    body: 'You walked nine miles of the Wildwood Trail in June and said you would take Sarah back to the same stretch.',
    x: 20,
    y: 84,
  },
  {
    id: 'rain',
    title: 'Always packs a rain shell',
    kind: 'pattern',
    date: '2026-07-19',
    sources: 4,
    subjects: ['Hiking', 'Travel'],
    body: 'A rain shell has been on every packing list you have made with me, whatever the forecast says.',
    x: 41,
    y: 82,
  },
  {
    id: 'lounges',
    title: 'Picks airports with lounges',
    kind: 'pattern',
    date: '2026-07-02',
    sources: 5,
    subjects: ['Flights', 'Travel'],
    body: 'You choose routes through airports with a lounge, even when the trip takes longer.',
    x: 51,
    y: 18,
  },
  {
    id: 'tuesday',
    title: 'Books flights on Tuesdays',
    kind: 'pattern',
    date: '2026-08-04',
    sources: 3,
    subjects: ['Flights'],
    body: 'Your last three flights were booked on a Tuesday evening, after about a week of comparing fares.',
    x: 52,
    y: 53,
  },
  {
    id: 'acme',
    title: 'Works at Acme, platform team',
    kind: 'fact',
    date: '2026-08-14',
    sources: 9,
    subjects: ['Acme', 'Portland'],
    body: 'You are a staff engineer on the platform team at Acme. The team is based in the Portland office and you visit about once a quarter.',
    x: 73,
    y: 44,
  },
  {
    id: 'migration',
    title: 'Leading the billing migration',
    kind: 'event',
    date: '2026-08-14',
    sources: 7,
    subjects: ['Acme', 'Billing'],
    body: 'You are moving billing off the old ledger service. The cutover is planned for October 12 and the dry run found two currency rounding bugs.',
    x: 71,
    y: 12,
  },
  {
    id: 'standup',
    title: 'Standup moved to 9:30',
    kind: 'event',
    date: '2026-07-28',
    sources: 1,
    subjects: ['Acme', 'Schedule'],
    body: 'Your team moved standup from 10:00 to 9:30 so the billing on-call could join from London.',
    x: 90,
    y: 24,
  },
  {
    id: 'typescript',
    title: 'Writes strict TypeScript',
    kind: 'pattern',
    date: '2026-07-30',
    sources: 6,
    subjects: ['TypeScript', 'Acme'],
    body: 'Every snippet you share compiles in strict mode. You ask for explicit return types and exhaustive switches.',
    x: 91,
    y: 58,
  },
  {
    id: 'offsite',
    title: 'Q3 offsite in Bend',
    kind: 'event',
    date: '2026-07-21',
    sources: 2,
    subjects: ['Acme', 'Travel'],
    body: 'You presented the platform roadmap at the offsite and drove back over the Cascades in heavy rain.',
    x: 62,
    y: 82,
  },
  {
    id: 'focus',
    title: 'Blocks mornings for focus',
    kind: 'pattern',
    date: '2026-08-10',
    sources: 4,
    subjects: ['Schedule'],
    body: 'You decline meetings between 10 and noon. Since standup moved you have started that block straight after it.',
    x: 83,
    y: 86,
  },
];

const EDGES: Edge[] = [
  {id: 'e1', from: 'sarah', to: 'trip', kind: 'subject', weight: 0.92, why: 'Both mention Sarah'},
  {id: 'e2', from: 'acme', to: 'migration', kind: 'subject', weight: 0.9, why: 'Both mention Acme'},
  {id: 'e3', from: 'hotel', to: 'trip', kind: 'subject', weight: 0.88, why: 'Both mention Portland'},
  {id: 'e4', from: 'acme', to: 'offsite', kind: 'subject', weight: 0.83, why: 'Both mention Acme'},
  {id: 'e5', from: 'birthday', to: 'sarah', kind: 'subject', weight: 0.81, why: 'Both mention Sarah'},
  {id: 'e6', from: 'hike', to: 'trip', kind: 'led', weight: 0.74, why: 'The hike put a trail day in the plan'},
  {id: 'e7', from: 'acme', to: 'standup', kind: 'subject', weight: 0.71, why: 'Both mention Acme'},
  {id: 'e8', from: 'standup', to: 'focus', kind: 'led', weight: 0.69, why: 'The earlier standup freed the morning'},
  {id: 'e9', from: 'lounges', to: 'tuesday', kind: 'subject', weight: 0.66, why: 'Both are about flights'},
  {id: 'e10', from: 'migration', to: 'standup', kind: 'led', weight: 0.63, why: 'London on-call needed an earlier slot'},
  {id: 'e11', from: 'lounges', to: 'trip', kind: 'led', weight: 0.58, why: 'You chose the connection for its lounge'},
  {id: 'e12', from: 'offsite', to: 'migration', kind: 'period', weight: 0.57, why: 'Discussed in the same week'},
  {id: 'e13', from: 'tuesday', to: 'trip', kind: 'period', weight: 0.52, why: 'Flights booked that Tuesday'},
  {id: 'e14', from: 'typescript', to: 'migration', kind: 'similar', weight: 0.49, why: 'Similar code discussions'},
  {id: 'e15', from: 'rain', to: 'hike', kind: 'similar', weight: 0.46, why: 'Similar packing lists'},
  {id: 'e16', from: 'typescript', to: 'acme', kind: 'subject', weight: 0.44, why: 'Both mention Acme'},
  {id: 'e17', from: 'acme', to: 'trip', kind: 'subject', weight: 0.41, why: 'Both mention Portland'},
  {id: 'e18', from: 'focus', to: 'acme', kind: 'period', weight: 0.36, why: 'Discussed in the same week'},
  {id: 'e19', from: 'offsite', to: 'rain', kind: 'period', weight: 0.33, why: 'Both from mid-July'},
  {id: 'e20', from: 'rain', to: 'trip', kind: 'similar', weight: 0.29, why: 'Similar travel plans'},
];

const KINDS: Record<Kind, {label: string; plural: string; color: string}> = {
  fact: {label: 'Fact', plural: 'Facts', color: 'var(--mr-fact)'},
  event: {label: 'Event', plural: 'Events', color: 'var(--mr-event)'},
  pattern: {label: 'Pattern', plural: 'Patterns', color: 'var(--mr-pattern)'},
};
const RELATIONS: Record<Relation, {label: string; color: string; dash?: string}> = {
  subject: {label: 'Same subject', color: 'var(--mr-subject)'},
  led: {label: 'Led to', color: 'var(--mr-led)'},
  period: {label: 'Same time', color: 'var(--mr-period)', dash: '7 5'},
  similar: {label: 'Similar', color: 'var(--mr-similar)', dash: '1.5 5'},
};
const KIND_ORDER = Object.keys(KINDS) as Kind[];
const RELATION_ORDER = Object.keys(RELATIONS) as Relation[];

interface Filters {
  kinds: Kind[];
  relations: Relation[];
  subjects: string[];
  minWeight: number;
  query: string;
}
const NO_FILTERS: Filters = {
  kinds: KIND_ORDER,
  relations: RELATION_ORDER,
  subjects: [],
  minWeight: 0.2,
  query: '',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return \`\${MONTHS[month - 1]} \${day}, \${year}\`;
}
const count = (n: number, one: string, many = \`\${one}s\`) => \`\${n} \${n === 1 ? one : many}\`;
const byId = (id: string) => MEMORIES.find(memory => memory.id === id)!;
const otherEnd = (edge: Edge, id: string) => (edge.from === id ? edge.to : edge.from);

function matches(memory: Memory, filters: Filters, skip?: 'kinds' | 'subjects'): boolean {
  const query = filters.query.trim().toLowerCase();
  return (
    (skip === 'kinds' || filters.kinds.includes(memory.kind)) &&
    (skip === 'subjects' ||
      filters.subjects.length === 0 ||
      filters.subjects.some(subject => memory.subjects.includes(subject))) &&
    (query === '' ||
      [memory.title, memory.body, ...memory.subjects].some(text => text.toLowerCase().includes(query)))
  );
}

/**
 * Strongest route between two memories. A route is as strong as the product
 * of its weights, so the shortest path uses -log(weight) as distance.
 */
function trace(from: string, to: string, edges: Edge[]): Edge[] | null {
  const distance = new Map([[from, 0]]);
  const arrivedBy = new Map<string, Edge>();
  const queue = new Set([from]);
  const done = new Set<string>();
  while (queue.size > 0) {
    const here = [...queue].reduce((a, b) => (distance.get(a)! <= distance.get(b)! ? a : b));
    queue.delete(here);
    done.add(here);
    for (const edge of edges) {
      if (edge.from !== here && edge.to !== here) {
        continue;
      }
      const next = otherEnd(edge, here);
      const d = distance.get(here)! - Math.log(edge.weight);
      if (!done.has(next) && d < (distance.get(next) ?? Infinity)) {
        distance.set(next, d);
        arrivedBy.set(next, edge);
        queue.add(next);
      }
    }
  }
  if (!arrivedBy.has(to)) {
    return null;
  }
  const route: Edge[] = [];
  for (let at = to; at !== from; ) {
    const edge = arrivedBy.get(at)!;
    route.unshift(edge);
    at = otherEnd(edge, at);
  }
  return route;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--mr-brand': 'light-dark(#4353C9, #A3AEFF)',
  '--mr-brand-wash': 'light-dark(rgba(67, 83, 201, 0.08), rgba(163, 174, 255, 0.12))',
  '--mr-fact': 'light-dark(#2C6CB8, #7FB2F0)',
  '--mr-event': 'light-dark(#1F7A5A, #62CFA6)',
  '--mr-pattern': 'light-dark(#B8622A, #F0A06C)',
  '--mr-subject': 'light-dark(#5B6B7C, #9AA6B2)',
  '--mr-led': 'light-dark(#B0376B, #F08DB6)',
  '--mr-period': 'light-dark(#167C92, #5CC2D6)',
  '--mr-similar': 'light-dark(#7A6414, #D6B84E)',
  '--mr-canvas': 'light-dark(#F8FAFD, #18181B)',
  '--mr-dot': 'light-dark(rgba(5, 54, 89, 0.1), rgba(242, 244, 246, 0.08))',
  '--mr-hairline': 'light-dark(rgba(5, 54, 89, 0.07), rgba(242, 244, 246, 0.07))',
  '--mr-track': 'light-dark(rgba(5, 54, 89, 0.1), rgba(242, 244, 246, 0.13))',
  '--mr-mark': 'light-dark(#FFE3A3, #5F4508)',
} as CSSProperties;

const FOCUS = '2px solid var(--color-accent)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', fontSize: 14},
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '232px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minWidth: 0},
  brandMark: {width: 26, height: 26, flexShrink: 0, color: 'var(--mr-brand)'},
  sub: {fontSize: 13, color: 'var(--color-text-secondary)'},
  search: {maxWidth: 480, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}, gridRow: {default: 'auto', [PHONE]: 2}},
  tally: {
    display: {default: 'block', [PHONE]: 'none'},
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  headerEnd: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  // ---- rail ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)'},
  railHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28},
  railTitle: {margin: 0, fontSize: 13, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  facet: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: {default: 30, '@media (max-width: 899px)': 44},
  },
  facetKey: {display: 'inline-flex', width: 24, justifyContent: 'center', flexShrink: 0},
  facetCount: {fontSize: 12, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  facetEnd: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)'},
  histogram: {display: 'flex', alignItems: 'flex-end', gap: 2, height: 36, marginInline: 8, marginBlockEnd: 2},
  histogramBar: {flexGrow: 1, flexBasis: 0, minHeight: 2, borderRadius: 1, backgroundColor: 'var(--mr-brand)'},
  histogramOff: {backgroundColor: 'var(--mr-track)'},
  // ---- centre ----
  centre: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
  },
  graph: {
    position: 'relative',
    flexShrink: 0,
    height: {default: 'max(380px, 52%)', [PHONE]: 340},
    overflow: 'hidden',
    backgroundColor: 'var(--mr-canvas)',
    backgroundImage: 'radial-gradient(var(--mr-dot) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
    boxShadow: 'inset 0 -1px 0 var(--color-border)',
  },
  graphSvg: {position: 'absolute', inset: 0, pointerEvents: 'none'},
  node: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    width: 124,
    // Centre the glyph, not the label, on the node's position.
    marginInlineStart: -62,
    marginBlockStart: -22,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: '15px',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: 'none',
    transitionProperty: 'color',
    transitionDuration: {default: '160ms', [REDUCED]: '0s'},
  },
  nodeQuiet: {color: 'var(--color-text-secondary)'},
  nodeOn: {zIndex: 2, fontWeight: 600},
  glyphBox: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    borderRadius: 'var(--radius-full)',
    outline: {default: 'none', ':is(:focus-visible > *)': FOCUS},
    outlineOffset: -4,
  },
  nodeLabel: {
    maxWidth: 124,
    marginBlockStart: -6,
    paddingInline: 4,
    borderRadius: 4,
    backgroundColor: 'color-mix(in srgb, var(--mr-canvas) 86%, transparent)',
    textAlign: 'center',
    textWrap: 'balance',
  },
  clearRoute: {
    position: 'absolute',
    insetBlockStart: 'var(--spacing-3)',
    insetInlineEnd: 'var(--spacing-3)',
    zIndex: 3,
  },
  // ---- table ----
  table: {width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 13},
  th: {
    paddingBlock: 0,
    paddingInline: 'var(--spacing-4)',
    height: 32,
    textAlign: 'start',
    fontWeight: 500,
    fontSize: 12,
    color: 'var(--color-text-secondary)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sort: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    height: 26,
    marginInline: -6,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 12,
    fontWeight: 500,
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  tr: {backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  trOn: {backgroundColor: 'var(--mr-brand-wash)'},
  td: {
    height: 38,
    paddingBlock: 0,
    paddingInline: 'var(--spacing-4)',
    color: 'var(--color-text-primary)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--mr-hairline)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  tdQuiet: {color: 'var(--color-text-secondary)'},
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    color: 'inherit',
    textAlign: 'start',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0},
  relation: {display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-2)', whiteSpace: 'nowrap'},
  weight: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', fontVariantNumeric: 'tabular-nums'},
  weightTrack: {flexGrow: 1, minWidth: 32, height: 4, borderRadius: 2, backgroundColor: 'var(--mr-track)', overflow: 'hidden'},
  weightFill: {height: '100%', borderRadius: 2},
  weightValue: {width: 30, textAlign: 'end', color: 'var(--color-text-secondary)', fontSize: 12},
  stacked: {
    display: 'grid',
    gap: 'var(--spacing-1)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--mr-hairline)',
    fontSize: 14,
  },
  stackedEnds: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, minWidth: 0, lineHeight: '22px', color: 'var(--color-text-primary)'},
  stackedMeta: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 120px', alignItems: 'center', gap: 'var(--spacing-3)', fontSize: 13, color: 'var(--color-text-secondary)'},
  empty: {display: 'grid', placeItems: 'center', flexGrow: 1, padding: 'var(--spacing-6)'},
  // ---- detail ----
  detail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  detailKind: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)'},
  detailTitle: {
    margin: 0,
    marginBlockStart: 'var(--spacing-2)',
    fontSize: 20,
    lineHeight: '26px',
    fontWeight: 650,
    letterSpacing: '-0.005em',
    textWrap: 'balance',
    color: 'var(--color-text-primary)',
  },
  body: {margin: 0, marginBlockStart: 'var(--spacing-3)', fontSize: 14, lineHeight: '22px', textWrap: 'pretty', color: 'var(--color-text-primary)'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 'var(--spacing-3)'},
  chip: {
    height: {default: 26, [PHONE]: 34},
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13,
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  chipOn: {borderColor: 'var(--mr-brand)', backgroundColor: 'var(--mr-brand-wash)', color: 'var(--mr-brand)'},
  sectionTitle: {margin: 0, marginBlockEnd: 'var(--spacing-1)', fontSize: 13, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  list: {listStyle: 'none', margin: 0, marginInline: 'calc(-1 * var(--spacing-2))', padding: 0},
  neighbour: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) 84px',
    alignItems: 'center',
    columnGap: 'var(--spacing-2)',
    width: '100%',
    minHeight: 44,
    paddingBlock: 6,
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'start',
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  neighbourWhy: {display: 'block', fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  note: {margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  route: {listStyle: 'none', margin: 0, marginBlockStart: 'var(--spacing-3)', padding: 0},
  routeStop: {position: 'relative', display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: 'var(--spacing-2)', paddingBlockEnd: 'var(--spacing-3)', fontSize: 13, lineHeight: '20px'},
  routeRail: {position: 'absolute', insetInlineStart: 9, insetBlockStart: 20, insetBlockEnd: 0, width: 2, backgroundColor: 'var(--mr-brand)', opacity: 0.4},
  routeGlyph: {display: 'grid', placeItems: 'center', height: 20},
  drawerHead: {
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-4)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  drawerBody: {padding: 'var(--spacing-4)'},
  undo: {flexShrink: 0, padding: 'var(--spacing-3)'},
});

// ============= PIECES =============

/** Three memories, one of them recalled. */
function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" fill="none" aria-hidden {...stylex.props(s.brandMark)}>
      <path d="M7 7.500 18.500 11 9 19.500Z" stroke="currentColor" strokeWidth={2} opacity={0.45} strokeLinejoin="round" />
      <circle cx="7" cy="7.500" r="3.500" fill="currentColor" opacity={0.6} />
      <circle cx="9" cy="19.500" r="3.500" fill="currentColor" opacity={0.6} />
      <circle cx="18.500" cy="11" r="5.500" fill="currentColor" />
    </svg>
  );
}

/** Circle for facts, square for events, diamond for patterns. */
function KindGlyph({
  kind,
  size,
  isOn = false,
  isQuiet = false,
}: {
  kind: Kind;
  size: number;
  isOn?: boolean;
  isQuiet?: boolean;
}) {
  const {color} = KINDS[kind];
  const inner = size - 4;
  const shape =
    kind === 'fact' ? (
      <circle r={inner / 2} />
    ) : kind === 'event' ? (
      <rect x={-inner / 2 + 0.5} y={-inner / 2 + 0.5} width={inner - 1} height={inner - 1} rx={inner / 5} />
    ) : (
      <rect
        x={-inner * 0.38}
        y={-inner * 0.38}
        width={inner * 0.76}
        height={inner * 0.76}
        rx={inner / 9}
        transform="rotate(45)"
      />
    );
  const box = size + 10;
  return (
    <svg
      width={isOn ? box : size}
      height={isOn ? box : size}
      viewBox={isOn ? \`\${-box / 2} \${-box / 2} \${box} \${box}\` : \`\${-size / 2} \${-size / 2} \${size} \${size}\`}
      aria-hidden
      style={{
        flexShrink: 0,
        // Mixed, not translucent, so lines never show through a quiet node.
        color: isQuiet ? \`color-mix(in srgb, \${color} 42%, var(--mr-canvas))\` : color,
      }}>
      {isOn && (
        <g fill="none" stroke="currentColor" strokeWidth={2 / 1.35} transform="scale(1.35)" opacity={0.55}>
          {shape}
        </g>
      )}
      <g fill="currentColor">{shape}</g>
    </svg>
  );
}

/** A short sample of the line a relation draws. */
function LineKey({kind}: {kind: Relation}) {
  const {color, dash} = RELATIONS[kind];
  return (
    <svg width={24} height={10} viewBox="0 0 24 10" aria-hidden style={{color, flexShrink: 0}}>
      <line
        x1={1}
        x2={kind === 'led' ? 17 : 23}
        y1={5}
        y2={5}
        stroke="currentColor"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeDasharray={kind === 'similar' ? '0.5 5' : dash}
      />
      {kind === 'led' && <path d="M16 1 23 5 16 9Z" fill="currentColor" />}
    </svg>
  );
}

function Weight({edge}: {edge: Edge}) {
  return (
    <span {...stylex.props(s.weight)}>
      <span {...stylex.props(s.weightTrack)}>
        <span
          style={{display: 'block', width: \`\${edge.weight * 100}%\`, backgroundColor: RELATIONS[edge.kind].color}}
          {...stylex.props(s.weightFill)}
        />
      </span>
      <span {...stylex.props(s.weightValue)}>{edge.weight.toFixed(2)}</span>
    </span>
  );
}

function Graph({
  memories,
  edges,
  selectedId,
  hoveredEdge,
  route,
  isPhone,
  onSelect,
  onClearRoute,
}: {
  memories: Memory[];
  edges: Edge[];
  selectedId: string | null;
  hoveredEdge: string | null;
  route: Edge[] | null;
  isPhone: boolean;
  onSelect: (id: string) => void;
  onClearRoute: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({width: 820, height: 420});
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) {
      return;
    }
    const measure = () => setSize({width: box.clientWidth, height: box.clientHeight});
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, []);

  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const focus = hoveredNode ?? selectedId;
  const near = new Set(
    edges.filter(edge => edge.from === focus || edge.to === focus).flatMap(edge => [edge.from, edge.to]),
  );
  const onRoute = new Set(route?.map(edge => edge.id));
  const routeStops = new Set(route?.flatMap(edge => [edge.from, edge.to]));
  const at = (memory: Memory) => ({
    x: (size.width * memory.x) / 100,
    y: (size.height * memory.y) / 100,
  });

  const isLit = (edge: Edge) =>
    hoveredEdge
      ? edge.id === hoveredEdge
      : route
        ? onRoute.has(edge.id)
        : focus === null || edge.from === focus || edge.to === focus;

  return (
    <div ref={boxRef} role="group" aria-label="Memory graph" {...stylex.props(s.graph)}>
      <svg width={size.width} height={size.height} aria-hidden {...stylex.props(s.graphSvg)}>
        {[...edges]
          .sort((a, b) => Number(isLit(a)) - Number(isLit(b)))
          .map(edge => {
            const a = at(byId(edge.from));
            const b = at(byId(edge.to));
            // Bow each line a little so parallel routes stay apart.
            const cx = (a.x + b.x) / 2 - (b.y - a.y) * 0.12;
            const cy = (a.y + b.y) / 2 + (b.x - a.x) * 0.12;
            const mx = (a.x + 2 * cx + b.x) / 4;
            const my = (a.y + 2 * cy + b.y) / 4;
            const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
            const {color, dash} = RELATIONS[edge.kind];
            return (
              <g key={edge.id} style={{color}} opacity={isLit(edge) ? 1 : 0.28}>
                <path
                  d={\`M\${a.x} \${a.y}Q\${cx} \${cy} \${b.x} \${b.y}\`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={0.75 + edge.weight * 2.5}
                  strokeLinecap="round"
                  strokeDasharray={dash}
                />
                {edge.kind === 'led' && (
                  <path d="M-6 -6 7 0 -6 6Z" fill="currentColor" transform={\`translate(\${mx} \${my}) rotate(\${angle})\`} />
                )}
              </g>
            );
          })}
      </svg>
      {memories.map(memory => {
        const isOn = memory.id === selectedId;
        const isNear = route ? routeStops.has(memory.id) : near.has(memory.id);
        const isQuiet = !isOn && focus !== null && !isNear && memory.id !== focus;
        const {x, y} = at(memory);
        return (
          <button
            key={memory.id}
            type="button"
            aria-pressed={isOn}
            aria-label={\`\${KINDS[memory.kind].label}: \${memory.title}\`}
            onClick={() => onSelect(memory.id)}
            onPointerEnter={event => event.pointerType === 'mouse' && setHoveredNode(memory.id)}
            onPointerLeave={() => setHoveredNode(null)}
            style={{left: x, top: y}}
            {...stylex.props(s.node, isOn && s.nodeOn, isQuiet && s.nodeQuiet)}>
            <span {...stylex.props(s.glyphBox)}>
              <KindGlyph kind={memory.kind} size={15 + Math.min(memory.sources, 9) * 1.4} isOn={isOn} isQuiet={isQuiet} />
            </span>
            {(!isPhone || isOn) && <span {...stylex.props(s.nodeLabel)}>{memory.title}</span>}
          </button>
        );
      })}
      {route && (
        <div {...stylex.props(s.clearRoute)}>
          <Button
            size="sm"
            variant="secondary"
            label="Clear route"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClearRoute}
          />
        </div>
      )}
    </div>
  );
}

function Detail({
  memory,
  edges,
  visible,
  subjects,
  traceTo,
  route,
  onSelect,
  onSubject,
  onTrace,
  onForget,
}: {
  memory: Memory;
  edges: Edge[];
  visible: Memory[];
  subjects: string[];
  traceTo: string | null;
  route: Edge[] | null;
  onSelect: (id: string) => void;
  onSubject: (subject: string) => void;
  onTrace: (id: string | null) => void;
  onForget: () => void;
}) {
  const mine = edges.filter(edge => edge.from === memory.id || edge.to === memory.id);
  const stops: Array<{id: string; via: Edge | null}> = [];
  if (route) {
    let here = memory.id;
    for (const edge of route) {
      stops.push({id: here, via: edge});
      here = otherEnd(edge, here);
    }
    stops.push({id: here, via: null});
  }
  return (
    <div {...stylex.props(s.detail)}>
      <div>
        <div {...stylex.props(s.detailKind)}>
          <KindGlyph kind={memory.kind} size={16} />
          {KINDS[memory.kind].label}, confirmed {formatDay(memory.date)}
        </div>
        <h2 {...stylex.props(s.detailTitle)}>{memory.title}</h2>
        <p {...stylex.props(s.body)}>{memory.body}</p>
        <div {...stylex.props(s.chips)}>
          {memory.subjects.map(subject => (
            <button
              key={subject}
              type="button"
              aria-pressed={subjects.includes(subject)}
              onClick={() => onSubject(subject)}
              {...stylex.props(s.chip, subjects.includes(subject) && s.chipOn)}>
              {subject}
            </button>
          ))}
        </div>
      </div>

      <section>
        <h3 {...stylex.props(s.sectionTitle)}>Connected to</h3>
        {mine.length === 0 ? (
          <p {...stylex.props(s.note)}>Nothing, with the current filters.</p>
        ) : (
          <ul {...stylex.props(s.list)}>
            {mine.map(edge => {
              const other = byId(otherEnd(edge, memory.id));
              return (
                <li key={edge.id}>
                  <button type="button" onClick={() => onSelect(other.id)} {...stylex.props(s.neighbour)}>
                    <LineKey kind={edge.kind} />
                    <span style={{minWidth: 0}}>
                      {other.title}
                      <span {...stylex.props(s.neighbourWhy)}>{edge.why}</span>
                    </span>
                    <Weight edge={edge} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <Selector
          label="Trace a route to"
          placeholder="Pick another memory"
          width="100%"
          size="md"
          hasClear
          value={traceTo}
          options={visible
            .filter(other => other.id !== memory.id)
            .map(other => ({value: other.id, label: other.title}))}
          onChange={onTrace}
        />
        {traceTo && !route && (
          <p style={{marginBlockStart: 8}} {...stylex.props(s.note)}>
            No route with the current filters. Lower the minimum strength or turn a relation back on.
          </p>
        )}
        {route && (
          <ol {...stylex.props(s.route)}>
            {stops.map(({id, via}) => (
              <li key={id} {...stylex.props(s.routeStop)}>
                {via && <span {...stylex.props(s.routeRail)} />}
                <span {...stylex.props(s.routeGlyph)}>
                  <KindGlyph kind={byId(id).kind} size={16} />
                </span>
                <span>
                  {byId(id).title}
                  {via && <span {...stylex.props(s.neighbourWhy)}>{via.why}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div>
        <p {...stylex.props(s.note)}>Learned from {count(memory.sources, 'conversation')}.</p>
        <Button
          size="sm"
          variant="secondary"
          label="Forget this"
          icon={<Icon icon={Trash2Icon} size="sm" />}
          onClick={onForget}
          style={{marginBlockStart: 8}}
        />
      </div>
    </div>
  );
}

// ============= PAGE =============

type SortKey = 'kind' | 'weight';

export default function MemoryRelationExplorerTemplate() {
  const hasRail = useMediaQuery('(min-width: 900px)');
  const hasDetail = useMediaQuery('(min-width: 1240px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [forgotten, setForgotten] = useState<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>('trip');
  const [traceTo, setTraceTo] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [sort, setSort] = useState<{key: SortKey; isUp: boolean}>({key: 'weight', isUp: false});
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const kept = useMemo(() => MEMORIES.filter(memory => !forgotten.includes(memory.id)), [forgotten]);
  const visible = useMemo(() => kept.filter(memory => matches(memory, filters)), [kept, filters]);
  // Relations between visible memories, before their own two filters.
  const candidates = useMemo(() => {
    const ids = new Set(visible.map(memory => memory.id));
    return EDGES.filter(edge => ids.has(edge.from) && ids.has(edge.to));
  }, [visible]);
  const edges = useMemo(
    () =>
      candidates.filter(
        edge => filters.relations.includes(edge.kind) && edge.weight >= filters.minWeight - 0.001,
      ),
    [candidates, filters.relations, filters.minWeight],
  );

  const selected = visible.find(memory => memory.id === selectedId) ?? null;
  const target = visible.some(memory => memory.id === traceTo) ? traceTo : null;
  const route = useMemo(
    () => (selected && target ? trace(selected.id, target, edges) : null),
    [selected, target, edges],
  );

  const select = (id: string) => {
    setSelectedId(id);
    setTraceTo(null);
    if (!hasDetail) {
      setIsDetailOpen(true);
    }
  };
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter(x => x !== value) : [...list, value];
  const forget = (id: string) => {
    const strongest = edges.find(edge => edge.from === id || edge.to === id);
    setForgotten([...forgotten, id]);
    setCanUndo(true);
    setTraceTo(null);
    setSelectedId(strongest ? otherEnd(strongest, id) : null);
    setIsDetailOpen(false);
  };
  const undo = () => {
    const id = forgotten[forgotten.length - 1];
    setForgotten(forgotten.slice(0, -1));
    setSelectedId(id);
    setCanUndo(false);
  };

  const isFiltered =
    filters.kinds.length < KIND_ORDER.length ||
    filters.relations.length < RELATION_ORDER.length ||
    filters.subjects.length > 0 ||
    filters.minWeight > NO_FILTERS.minWeight ||
    filters.query !== '';
  const subjects = [...new Set(kept.flatMap(memory => memory.subjects))]
    .map(name => ({
      name,
      total: kept.filter(memory => matches(memory, filters, 'subjects') && memory.subjects.includes(name)).length,
      overall: kept.filter(memory => memory.subjects.includes(name)).length,
    }))
    .sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name));
  const bins = Array.from({length: 16}, (_, i) => {
    const low = 0.2 + i * 0.05;
    return {
      low,
      total: candidates.filter(
        edge => filters.relations.includes(edge.kind) && edge.weight >= low - 0.001 && edge.weight < low + 0.049,
      ).length,
    };
  });
  const tallest = Math.max(1, ...bins.map(bin => bin.total));

  const rows = [...edges].sort((a, b) => {
    const d =
      sort.key === 'weight'
        ? a.weight - b.weight
        : RELATION_ORDER.indexOf(a.kind) - RELATION_ORDER.indexOf(b.kind) || b.weight - a.weight;
    return sort.isUp ? d : -d;
  });

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section>
        <div {...stylex.props(s.railHead)}>
          <h2 {...stylex.props(s.railTitle)}>Memories</h2>
          {isFiltered && (
            <Button size="sm" variant="ghost" label="Reset" onClick={() => setFilters(NO_FILTERS)} />
          )}
        </div>
        {KIND_ORDER.map(kind => (
          <div key={kind} {...stylex.props(s.facet)}>
            <CheckboxInput
              size="sm"
              label={KINDS[kind].plural}
              value={filters.kinds.includes(kind)}
              onChange={() => setFilters({...filters, kinds: toggle(filters.kinds, kind)})}
            />
            <span {...stylex.props(s.facetEnd)}>
              <span {...stylex.props(s.facetCount)}>
                {kept.filter(memory => memory.kind === kind && matches(memory, filters, 'kinds')).length}
              </span>
              <span {...stylex.props(s.facetKey)}>
                <KindGlyph kind={kind} size={16} />
              </span>
            </span>
          </div>
        ))}
      </section>
      <section>
        <div {...stylex.props(s.railHead)}>
          <h2 {...stylex.props(s.railTitle)}>Relations</h2>
        </div>
        {RELATION_ORDER.map(kind => (
          <div key={kind} {...stylex.props(s.facet)}>
            <CheckboxInput
              size="sm"
              label={RELATIONS[kind].label}
              value={filters.relations.includes(kind)}
              onChange={() => setFilters({...filters, relations: toggle(filters.relations, kind)})}
            />
            <span {...stylex.props(s.facetEnd)}>
              <span {...stylex.props(s.facetCount)}>
                {candidates.filter(edge => edge.kind === kind && edge.weight >= filters.minWeight - 0.001).length}
              </span>
              <span {...stylex.props(s.facetKey)}>
                <LineKey kind={kind} />
              </span>
            </span>
          </div>
        ))}
      </section>
      <section>
        <div {...stylex.props(s.railHead)}>
          <h2 {...stylex.props(s.railTitle)}>Minimum strength</h2>
          <span {...stylex.props(s.facetCount)}>{filters.minWeight.toFixed(2)}</span>
        </div>
        <div aria-hidden {...stylex.props(s.histogram)}>
          {bins.map(bin => (
            <span
              key={bin.low}
              style={{height: \`\${(bin.total / tallest) * 100}%\`}}
              {...stylex.props(
                s.histogramBar,
                (bin.total === 0 || bin.low < filters.minWeight - 0.001) && s.histogramOff,
              )}
            />
          ))}
        </div>
        <Slider
          label="Minimum strength"
          isLabelHidden
          min={0.2}
          max={1}
          step={0.05}
          valueDisplay="none"
          formatValue={value => value.toFixed(2)}
          value={filters.minWeight}
          onChange={(value: number) => setFilters({...filters, minWeight: value})}
        />
      </section>
      <section>
        <div {...stylex.props(s.railHead)}>
          <h2 {...stylex.props(s.railTitle)}>Subjects</h2>
        </div>
        {subjects.map(({name, total}) => (
          <div key={name} {...stylex.props(s.facet)}>
            <CheckboxInput
              size="sm"
              label={name}
              value={filters.subjects.includes(name)}
              onChange={() => setFilters({...filters, subjects: toggle(filters.subjects, name)})}
            />
            <span {...stylex.props(s.facetCount)}>{total}</span>
          </div>
        ))}
      </section>
    </div>
  );

  const detail = selected && (
    <Detail
      memory={selected}
      edges={edges}
      visible={visible}
      subjects={filters.subjects}
      traceTo={target}
      route={route}
      onSelect={select}
      onSubject={subject => setFilters({...filters, subjects: toggle(filters.subjects, subject)})}
      onTrace={setTraceTo}
      onForget={() => forget(selected.id)}
    />
  );

  const name = (id: string) => (
    <button type="button" onClick={() => select(id)} {...stylex.props(s.link)}>
      <KindGlyph kind={byId(id).kind} size={13} />
      <span {...stylex.props(s.clip)}>{byId(id).title}</span>
    </button>
  );
  const isTouching = (edge: Edge) =>
    route ? route.includes(edge) : edge.from === selected?.id || edge.to === selected?.id;
  const sortButton = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => setSort({key, isUp: sort.key === key ? !sort.isUp : key === 'kind'})}
      {...stylex.props(s.sort)}>
      {label}
      {sort.key === key && <Icon icon={sort.isUp ? ArrowUpIcon : ArrowDownIcon} size="xsm" color="inherit" />}
    </button>
  );
  const ariaSort = (key: SortKey) =>
    sort.key === key ? (sort.isUp ? 'ascending' : 'descending') : undefined;

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BrandMark />
                <Heading level={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Juno
                </Heading>
                <span {...stylex.props(s.sub)}>Memory</span>
              </div>
              <div role="search" {...stylex.props(s.search)}>
                <TextInput
                  label="Search memories"
                  isLabelHidden
                  size={isPhone ? 'lg' : 'md'}
                  width="100%"
                  placeholder="Search memories"
                  startIcon={SearchIcon}
                  hasClear
                  value={filters.query}
                  onChange={query => setFilters({...filters, query})}
                />
              </div>
              <div {...stylex.props(s.headerEnd)}>
                <span aria-live="polite" {...stylex.props(s.tally)}>
                  {count(visible.length, 'memory', 'memories')}, {count(edges.length, 'relation')}
                </span>
                {!hasRail && (
                  <Button
                    size="md"
                    variant="secondary"
                    label="Filters"
                    icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                    onClick={() => setIsFiltersOpen(true)}
                  />
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={248} padding={4} role="complementary" label="Filters">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.centre)}>
              {canUndo && (
                <div {...stylex.props(s.undo)}>
                  <Banner
                    status="info"
                    title={\`Forgot “\${byId(forgotten[forgotten.length - 1]).title}”\`}
                    isDismissable
                    onDismiss={() => setCanUndo(false)}
                    endContent={<Button size="sm" variant="secondary" label="Undo" onClick={undo} />}
                  />
                </div>
              )}
              {visible.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <EmptyState
                    icon={<Icon icon={WaypointsIcon} size="lg" color="secondary" />}
                    title="No memories match"
                    description="Try a different search, or turn a filter back on."
                    actions={
                      <Button variant="secondary" label="Reset filters" onClick={() => setFilters(NO_FILTERS)} />
                    }
                  />
                </div>
              ) : (
                <>
                  <Graph
                    onClearRoute={() => setTraceTo(null)}
                    memories={visible}
                    edges={edges}
                    selectedId={selected?.id ?? null}
                    hoveredEdge={hoveredEdge}
                    route={route}
                    isPhone={isPhone}
                    onSelect={select}
                  />
                  {rows.length === 0 ? (
                    <div {...stylex.props(s.empty)}>
                      <EmptyState
                        isCompact
                        title="No relations to show"
                        description="Lower the minimum strength, or turn a relation back on."
                      />
                    </div>
                  ) : isPhone ? (
                    rows.map(edge => (
                      <div key={edge.id} {...stylex.props(s.stacked, isTouching(edge) && s.trOn)}>
                        <div {...stylex.props(s.stackedEnds)}>
                          {name(edge.from)}
                          {name(edge.to)}
                        </div>
                        <div {...stylex.props(s.stackedMeta)}>
                          <span {...stylex.props(s.relation)}>
                            <LineKey kind={edge.kind} />
                            {RELATIONS[edge.kind].label}
                          </span>
                          <Weight edge={edge} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <table aria-label="Relations" {...stylex.props(s.table)}>
                      <thead>
                        <tr>
                          <th scope="col" {...stylex.props(s.th)}>
                            Memory
                          </th>
                          <th scope="col" style={{width: 158}} aria-sort={ariaSort('kind')} {...stylex.props(s.th)}>
                            {sortButton('kind', 'Relation')}
                          </th>
                          <th scope="col" {...stylex.props(s.th)}>
                            Connected to
                          </th>
                          <th scope="col" style={{width: 156}} aria-sort={ariaSort('weight')} {...stylex.props(s.th)}>
                            {sortButton('weight', 'Strength')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(edge => (
                          <tr
                            key={edge.id}
                            title={edge.why}
                            onPointerEnter={() => setHoveredEdge(edge.id)}
                            onPointerLeave={() => setHoveredEdge(null)}
                            {...stylex.props(s.tr, isTouching(edge) && s.trOn)}>
                            <td {...stylex.props(s.td)}>{name(edge.from)}</td>
                            <td {...stylex.props(s.td, s.tdQuiet)}>
                              <span {...stylex.props(s.relation)}>
                                <LineKey kind={edge.kind} />
                                {RELATIONS[edge.kind].label}
                              </span>
                            </td>
                            <td {...stylex.props(s.td)}>{name(edge.to)}</td>
                            <td {...stylex.props(s.td)}>
                              <Weight edge={edge} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}
            </div>
            {!hasRail && (
              <Drawer
                isOpen={isFiltersOpen}
                onOpenChange={setIsFiltersOpen}
                side="end"
                width={320}
                padding={0}
                label="Filters">
                <div {...stylex.props(s.drawerHead)}>
                  <DrawerHeader
                    title="Filters"
                    subtitle={\`\${count(visible.length, 'memory', 'memories')}, \${count(edges.length, 'relation')}\`}
                    onOpenChange={setIsFiltersOpen}
                  />
                </div>
                <div {...stylex.props(s.drawerBody)}>{rail}</div>
              </Drawer>
            )}
            {!hasDetail && (
              <Drawer
                isOpen={isDetailOpen && selected !== null}
                onOpenChange={setIsDetailOpen}
                side="end"
                width={400}
                experimental={{isFullWidthOnMobile: true}}
                padding={0}
                label={selected?.title ?? 'Memory'}>
                <div {...stylex.props(s.drawerHead)}>
                  <DrawerHeader title="Memory" onOpenChange={setIsDetailOpen} />
                </div>
                {detail}
              </Drawer>
            )}
          </LayoutContent>
        }
        end={
          hasDetail ? (
            <LayoutPanel hasDivider width={360} padding={0} role="complementary" label="Selected memory">
              {detail ?? (
                <EmptyState
                  title="Nothing selected"
                  description="Pick a memory in the graph to read it and see what it connects to."
                />
              )}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};